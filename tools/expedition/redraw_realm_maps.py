"""Dựng và vẽ lại bản đồ đi đường (overworld) cho 7 vùng Astral Expedition.

Đường đi của dữ liệu: toạ độ trong `shared/src/expedition/realms.ts` → bố cục (`map_layouts.py`, thêm cảnh ở `map_vistas.py`) → kiểm
đường bằng loang (`map_grid.py`) → ghi `maps/<id>/<id>.tmj` → vẽ nền 32 px mỗi ô và `maps/<id>/occluders.png` (phần cây, nhà, vòm
che nhân vật; lớp "occluders" trong .tmj ghi vị trí và thứ tự xếp lớp).

Nền: bản đồ cạnh tới 128 ô ghi `terrain.png` nguyên khối; rộng hơn thì ghi mảnh 1024 px `terrain-<cx>-<cy>.png` (hợp đồng 4.3).
Kèm `map-small.png` (6 px mỗi ô) cho bản đồ nhỏ.

Ví dụ (từ gốc repo):
    python3 tools/expedition/redraw_realm_maps.py --only 01-dawn-meadow --preview-dir server/tmp/a2
    python3 tools/expedition/redraw_realm_maps.py --layout-only
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from PIL import Image

from manifest_patch import patch
from map_grid import BUNDLE, TILE, Grid, build_objects, hazard_objects, map_properties
from map_layouts import LAYOUTS, build
from meadow_landscape import add_meadow_landscape


def write_tmj(g: Grid, occluders: list[dict]) -> Path:
    path = BUNDLE / "maps" / g.map_id / f"{g.map_id}.tmj"
    old = json.loads(path.read_text(encoding="utf8"))
    landscape = next((l for l in old["layers"] if l["name"] == "landscape"), None)
    oid = 1
    layers = [{"id": 1, "name": "ground", "type": "tilelayer", "x": 0, "y": 0, "width": g.w, "height": g.h, "opacity": 1,
               "visible": True, "data": [int(v) for v in g.gids().flatten()]}]
    for lid, (name, objs) in enumerate((("landmarks", build_objects(g)), ("traversal", g.crossing_objects()), ("structures", []),
                                        ("occluders", occluders), ("hazards", hazard_objects(g))), 2):
        for o in objs:
            o["id"] = oid
            oid += 1
        layers.append({"id": lid, "name": name, "type": "objectgroup", "visible": True, "opacity": 1, "objects": objs})
    tmj = {**old, "width": g.w, "height": g.h, "layers": layers, "nextlayerid": len(layers) + 1, "nextobjectid": oid}
    props = [p for p in tmj.get("properties", []) if p["name"] != "horizon"] + map_properties(g)
    if props:
        tmj["properties"] = props
    else:
        tmj.pop("properties", None)
    if g.theme == "meadow":
        add_meadow_landscape(tmj, landscape)
    path.write_text(json.dumps(tmj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
    return path


CHUNK = 1024
WHOLE = 4096
SMALL = 6   # px mỗi ô của ảnh thu nhỏ


def save_terrain(terrain: Image.Image, folder: Path, map_id: str) -> list[str]:
    """Ghi nền: nguyên khối nếu cạnh ≤ 4096 px, không thì mảnh 1024 px. Xoá file nền cũ không còn dùng; trả các đường dẫn đã đổi."""
    keep: list[Path] = []
    if max(terrain.size) > WHOLE:
        for cy in range((terrain.height + CHUNK - 1) // CHUNK):
            for cx in range((terrain.width + CHUNK - 1) // CHUNK):
                part = terrain.crop((cx * CHUNK, cy * CHUNK, min(terrain.width, (cx + 1) * CHUNK), min(terrain.height, (cy + 1) * CHUNK)))
                path = folder / f"terrain-{cx}-{cy}.png"
                part.save(path, optimize=True)
                keep.append(path)
    else:
        path = folder / "terrain.png"
        terrain.save(path, optimize=True)
        keep.append(path)
    gone = [p for p in folder.glob("terrain*.png") if p not in keep]
    for p in gone:
        p.unlink()
    return [f"maps/{map_id}/{p.name}" for p in keep + gone]


def run(map_id: str, layout_only: bool, preview_dir: str) -> None:
    g, lost = build(map_id)
    bad = g.verify()
    if bad:
        raise SystemExit(f"{map_id}: " + "; ".join(bad))
    rels, occluders = [], []
    folder = BUNDLE / "maps" / map_id
    if not layout_only:
        import map_landmarks  # noqa: F401  tượng cổ, tháp đổ, cầu gãy
        import map_zone_sites  # noqa: F401  thêm công trình của khu con vào KINDS
        from map_terrain import paint
        terrain, atlas, occluders = paint(g)
        rels += save_terrain(terrain, folder, map_id)
        atlas.save(folder / "occluders.png", optimize=True)
        rgb = terrain.convert("RGB")
        rgb.resize((g.w * SMALL, g.h * SMALL), Image.Resampling.BOX).quantize(128, dither=Image.Dither.NONE).save(folder / "map-small.png", optimize=True)
        rels += [f"maps/{map_id}/occluders.png", f"maps/{map_id}/map-small.png"]
        if preview_dir:
            out = Path(preview_dir)
            out.mkdir(parents=True, exist_ok=True)
            rgb.resize((rgb.width // 3, rgb.height // 3), Image.Resampling.BOX).save(out / f"map-{map_id}.png")
    else:
        path = folder / f"{map_id}.tmj"
        occluders = next((l["objects"] for l in json.loads(path.read_text(encoding="utf8"))["layers"] if l["name"] == "occluders"), [])
    write_tmj(g, occluders)
    patch([*rels, f"maps/{map_id}/{map_id}.tmj"])
    print(f"{map_id}: {g.w}x{g.h}, ô bỏ {lost}, lớp che {len(occluders)}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", default="", help="danh sách mapId, cách nhau bằng dấu phẩy")
    ap.add_argument("--layout-only", action="store_true", help="chỉ ghi .tmj, không vẽ")
    ap.add_argument("--preview-dir", default="")
    a = ap.parse_args()
    for mid in LAYOUTS:
        if not a.only or mid in a.only.split(","):
            run(mid, a.layout_only, a.preview_dir)


if __name__ == "__main__":
    main()
