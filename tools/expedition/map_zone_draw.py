"""Vẽ 14 khu con: ghi maps/<zoneId>/<zoneId>.tmj, nền (terrain.png nếu cạnh ≤ 128 ô, không thì mảnh 1024 px terrain-<cx>-<cy>.png), occluders.png, map-small.png.

Mỗi khu chạy trong một tiến trình riêng (bảng màu bị thay tại chỗ, và để trả bộ nhớ).

Ví dụ (từ gốc repo):
    nice -n 10 python3 tools/expedition/map_zone_draw.py --only 01-dawn-meadow-wilds --preview-dir server/tmp/agent8
    nice -n 10 python3 tools/expedition/map_zone_draw.py --all --preview-dir server/tmp/agent8
    python3 tools/expedition/map_zone_draw.py --all --tmj-only
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

from map_grid import BUNDLE, TILE, build_objects, hazard_objects, load_realms, map_properties
from map_zone_grid import ZoneGrid, all_zones

CHUNK = 1024
WHOLE = 4096
SMALL = 6   # px mỗi ô của ảnh thu nhỏ


def zone_objects(g: ZoneGrid) -> list[dict]:
    objs = [o for o in build_objects(g) if o["type"] != "boss"]

    def point(name, kind, x, y):
        objs.append({"id": 0, "name": name, "type": kind, "point": True, "x": x * TILE + TILE // 2, "y": y * TILE + TILE // 2, "visible": True})

    for p in g.portals:
        point(p["portalId"], "portal", p["x"], p["y"])
    for i, p in enumerate(g.packs, 1):
        point(f"{g.zone_id}_pack_{i}", "wild", p["x"], p["y"])
    for p in g.puzzles:
        point(p["puzzleId"], "puzzle", p["x"], p["y"])
    if g.champ:
        point(g.champ["championId"], "champion", g.champ["x"], g.champ["y"])
    return objs




def write_tmj(g: ZoneGrid, occluders: list[dict]) -> Path:
    base = json.loads((BUNDLE / "maps" / g.realm_id / f"{g.realm_id}.tmj").read_text(encoding="utf8"))
    path = BUNDLE / "maps" / g.zone_id / f"{g.zone_id}.tmj"
    path.parent.mkdir(parents=True, exist_ok=True)
    layers = [{"id": 1, "name": "ground", "type": "tilelayer", "x": 0, "y": 0, "width": g.w, "height": g.h, "opacity": 1, "visible": True,
               "data": [int(v) for v in g.gids().flatten()]}]
    oid = 1
    for lid, (name, objs) in enumerate((("landmarks", zone_objects(g)), ("traversal", g.crossing_objects()), ("structures", []), ("occluders", occluders),
                                        ("hazards", hazard_objects(g))), 2):
        for o in objs:
            o["id"] = oid
            oid += 1
        layers.append({"id": lid, "name": name, "type": "objectgroup", "visible": True, "opacity": 1, "objects": objs})
    tmj = {**base, "width": g.w, "height": g.h, "layers": layers, "nextlayerid": len(layers) + 1, "nextobjectid": oid,
           "properties": [{"name": "mapId", "type": "string", "value": g.zone_id}, {"name": "theme", "type": "string", "value": g.theme}] + map_properties(g)}
    path.write_text(json.dumps(tmj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
    return path


def draw(zone_id: str, preview_dir: str, tmj_only: bool) -> None:
    from manifest_patch import patch
    g = all_zones(zone_id)[zone_id]
    bad = g.verify()
    if bad:
        raise SystemExit(f"{zone_id}: " + "; ".join(bad))
    folder = BUNDLE / "maps" / zone_id
    folder.mkdir(parents=True, exist_ok=True)
    rels = []
    if tmj_only:
        path = folder / f"{zone_id}.tmj"
        occ = next((l["objects"] for l in json.loads(path.read_text(encoding="utf8"))["layers"] if l["name"] == "occluders"), []) if path.exists() else []
        write_tmj(g, occ)
    else:
        import map_landmarks  # noqa: F401  tượng cổ, tháp đổ, cầu gãy
        import map_zone_sites  # noqa: F401  thêm công trình vào KINDS
        from map_zone_skins import wear
        wear(g.skin)
        if g.kind == "dungeon":
            from map_zone_rooms import paint
        else:
            from map_zone_rooms import paint_wilds as paint
        terrain, atlas, occ = paint(g)
        from redraw_realm_maps import save_terrain
        rels += save_terrain(terrain, folder, zone_id)
        atlas.save(folder / "occluders.png", optimize=True)
        rgb = terrain.convert("RGB")
        rgb.resize((g.w * SMALL, g.h * SMALL), Image.Resampling.BOX).quantize(128, dither=Image.Dither.NONE).save(folder / "map-small.png", optimize=True)
        rels += [f"maps/{zone_id}/occluders.png", f"maps/{zone_id}/map-small.png"]
        if preview_dir:
            out = Path(preview_dir)
            out.mkdir(parents=True, exist_ok=True)
            rgb.resize((rgb.width // 3, rgb.height // 3), Image.Resampling.BOX).save(out / f"map-{zone_id}.png")
            rgb.save(out / f"full-{zone_id}.png")
        write_tmj(g, occ)
    patch([*rels, f"maps/{zone_id}/{zone_id}.tmj"])
    print(f"{zone_id}: {g.w}x{g.h}, lớp che {len(occ)}, bẫy {len(g.hazards)}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", default="", help="một hoặc nhiều zoneId, cách nhau bằng dấu phẩy")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--tmj-only", action="store_true", help="chỉ ghi lại .tmj, giữ ảnh và lớp che cũ")
    ap.add_argument("--preview-dir", default="")
    a = ap.parse_args()
    ids = [f"{m}-{k}" for m in load_realms() for k in ("wilds", "dungeon")] if a.all else [z for z in a.only.split(",") if z]
    if len(ids) == 1:
        draw(ids[0], a.preview_dir, a.tmj_only)
        return
    for z in ids:
        cmd = [sys.executable, __file__, "--only", z] + (["--tmj-only"] if a.tmj_only else []) + (["--preview-dir", a.preview_dir] if a.preview_dir else [])
        if subprocess.run(cmd).returncode:
            raise SystemExit(f"lỗi ở {z}")


if __name__ == "__main__":
    main()
