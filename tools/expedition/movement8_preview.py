"""Ảnh xem trước sheet 8 hướng, phóng to, đặt bản cũ cạnh bản mới để so.

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/movement8_preview.py gustave_blade --new /tmp/m8 --states walk,run --out server/tmp/agent7/gustave.png
    python3 tools/expedition/movement8_preview.py gustave_blade celine_prism --dirs down,left,dl --states idle,walk,run
`--old` mặc định là bản sao lưu trước đợt 013, `--new` mặc định là bản đang dùng trong bundle.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
DIRS = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")
STATES = ("idle", "walk", "run")


def find(base: Path, uid: str) -> Path | None:
    for cat in ("heroes", "heroes/variants", "npcs", "gatekeepers", "animals", "monsters", "bosses"):
        p = base / cat / f"{uid}-movement8.png"
        if p.exists():
            return p
    return None


def strip(sheet: Image.Image, row: int, scale: int, cell: int) -> Image.Image:
    line = sheet.crop((0, row * cell, cell * 6, (row + 1) * cell))
    return line.resize((cell * 6 * scale, cell * scale), Image.Resampling.NEAREST)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--old", type=Path, default=ROOT / "server/tmp/backup-before-013/db/units")
    ap.add_argument("--new", type=Path, default=ROOT / "database-astral-expedition/units")
    ap.add_argument("--states", default="walk,run")
    ap.add_argument("--dirs", default=",".join(DIRS))
    ap.add_argument("--scale", type=int, default=3)
    ap.add_argument("--no-old", action="store_true")
    ap.add_argument("--out", type=Path, default=ROOT / "server/tmp/agent7/preview.png")
    a = ap.parse_args()
    states = [s for s in a.states.split(",") if s]
    dirs = [d for d in a.dirs.split(",") if d]
    tiles = []
    for uid in a.ids:
        new = find(a.new, uid)
        old = None if a.no_old else find(a.old, uid)
        if not new:
            raise SystemExit(f"không thấy {uid} trong {a.new}")
        sn = Image.open(new).convert("RGBA")
        so = Image.open(old).convert("RGBA") if old else None
        cell = sn.width // 6
        rows = sn.height // cell
        for st in states:
            for d in dirs:
                r = (STATES.index(st) * 8 if rows >= 24 else 0) + DIRS.index(d)
                if r >= rows:
                    continue
                tiles.append((f"{uid} {st} {d}", strip(so, r, a.scale, cell) if so and so.height >= (r + 1) * cell else None, strip(sn, r, a.scale, cell)))
    w = max(t[2].width for t in tiles)
    h = tiles[0][2].height
    gap, label = 8, 12
    cols = 1 if a.no_old else 2
    out = Image.new("RGBA", (w * cols + gap * (cols + 1), (h + label) * len(tiles) + gap), (78, 112, 82, 255))
    pen = ImageDraw.Draw(out)
    for i, (name, o, n) in enumerate(tiles):
        y = gap + i * (h + label)
        pen.text((gap, y), name + ("   (old | new)" if cols == 2 else ""), fill=(255, 255, 230, 255))
        for c, im in enumerate([o, n] if cols == 2 else [n]):
            if im is None:
                continue
            x = gap + c * (w + gap)
            for f in range(6):                     # vạch mốc chân cho dễ thấy nhún và nhấc chân
                pen.line((x + f * im.width // 6, y + label + im.height * 58 // 64, x + (f + 1) * im.width // 6 - 4, y + label + im.height * 58 // 64), fill=(60, 84, 62, 255))
            out.alpha_composite(im, (x, y + label))
    a.out.parent.mkdir(parents=True, exist_ok=True)
    out.save(a.out)
    print(a.out, out.size)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
