"""Dựng sheet tư thế thứ hai của 13 Anh Hùng và trang phục: units/heroes/<id>-battle2.png (6 cột × 16 hàng, ô 192).

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/battle2_hero.py                                # tất cả
    python3 tools/expedition/battle2_hero.py --only kestrel_dune            # một người
    python3 tools/expedition/battle2_hero.py --check                        # dựng lại và so với file đang có
    python3 tools/expedition/battle2_hero.py --only jung_afterglow --preview server/tmp/agent4 --rows dash,heavy
"""

from __future__ import annotations

import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from battle2_hero_build import VARIANTS, rig_for, sheet_path  # noqa: E402
from battle2_hero_core import CELL, ROOT, UNITS, png_bytes, to_rgba  # noqa: E402
from battle2_hero_moves import MOVES  # noqa: E402
from battle2_hero_pose import one, row  # noqa: E402

ROWS = ("run", "dash", "jump", "air_attack", "attack_b", "attack_c", "heavy", "cast_b",
        "guard", "parry", "dodge_side", "roll", "hurt_heavy", "get_up", "low_hp", "victory")
IDS = tuple(MOVES) + tuple(v for v in VARIANTS if VARIANTS[v] in MOVES)


def build(uid: str, only_rows=None):
    """-> (mảng chỉ số cả sheet, bảng màu, danh sách khung bị cắt mép)"""
    rig, sh = rig_for(uid)
    moves = MOVES[VARIANTS.get(uid, uid)]
    base = one(moves["base"], {})
    out = np.zeros((CELL * len(ROWS), CELL * 6), np.uint8)
    clipped = []
    for r, name in enumerate(ROWS):
        if only_rows and name not in only_rows or name not in moves:
            continue
        for c, pose in enumerate(row(base, moves[name])):
            img = rig.render(pose)
            edge = int(rig.over_top(img)) * 1, sum(rig.over_side(img))
            if sum(edge):
                clipped.append(f"{name}{c}" + ("^" if edge[0] else "") + ("<>" if edge[1] else ""))
            out[r * CELL : r * CELL + CELL, c * CELL : c * CELL + CELL] = img
    return out, sh.pal, clipped


def job(uid):
    idx, pal, clipped = build(uid)
    return uid, png_bytes(idx, pal), clipped


def preview(idx, pal, path, rows, scale=2):
    """ảnh xem thử trên nền xám, ghi ra ngoài kho."""
    sel = [r for r, n in enumerate(ROWS) if n in rows]
    big = np.concatenate([idx[r * CELL : r * CELL + CELL] for r in sel])
    im = Image.fromarray(to_rgba(big, pal))
    bg = Image.new("RGBA", im.size, (96, 104, 112, 255))
    bg.alpha_composite(im)
    bg = bg.resize((bg.width * scale, bg.height * scale), 0)
    d = ImageDraw.Draw(bg)
    for i, r in enumerate(sel):
        d.text((4, i * CELL * scale + 4), ROWS[r], fill=(255, 255, 0, 255))
        d.line([(0, (i * CELL + 165) * scale), (bg.width, (i * CELL + 165) * scale)], fill=(80, 86, 92, 255))
    bg.convert("RGB").save(path)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="các id, cách nhau bằng dấu phẩy")
    ap.add_argument("--check", action="store_true", help="không ghi, chỉ so từng byte với file đang có")
    ap.add_argument("--preview", help="thư mục ghi ảnh xem thử thay vì ghi vào kho")
    ap.add_argument("--rows", help="chỉ dựng các hàng này (dùng với --preview)")
    ap.add_argument("--scale", type=int, default=2)
    ap.add_argument("--jobs", type=int, default=2)
    a = ap.parse_args()
    ids = a.only.split(",") if a.only else list(IDS)
    bad = [i for i in ids if i not in IDS]
    if bad:
        ap.error(f"không có id: {bad}; có: {', '.join(IDS)}")
    if a.preview:
        rows = a.rows.split(",") if a.rows else list(ROWS)
        for uid in ids:
            idx, pal, clipped = build(uid, rows)
            preview(idx, pal, Path(a.preview) / f"b2_{uid}.png", rows, a.scale)
            print(uid, "chạm mép:", clipped)
        return 0
    wrong = 0
    with ProcessPoolExecutor(a.jobs) as pool:
        for uid, data, clipped in pool.map(job, ids):
            p = UNITS / sheet_path(uid, "battle2")
            if a.check:
                ok = p.exists() and p.read_bytes() == data
                wrong += not ok
                print(("khớp " if ok else "LỆCH ") + uid)
            else:
                p.write_bytes(data)
                print(f"{p.relative_to(ROOT)}  {len(data) // 1024} KB" + (f"  chạm mép: {clipped}" if clipped else ""))
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
