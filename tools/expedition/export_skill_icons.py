"""Vẽ bộ icon kỹ năng: 104 kỹ năng của 13 anh hùng (mỗi người 8), ô 96×96, pixel art.

Mỗi kỹ năng có hình riêng theo vũ khí và hành động (đọc từ shared/src/expedition/heroes.ts), màu theo nguyên tố.
Khung theo loại ô: đánh thường tròn, chủ động vuông vát, tuyệt kỹ vàng chạm trổ có ngọc, nội tại lục giác.
Công cụ vẽ ở skill_icons_kit.py, hình dùng lại ở skill_icons_motifs.py, công thức từng chiêu ở skill_icons_art_{a,b,c}.py.

Ghi `ui/skill-icons.png` + `ui/skill-icons.json` ({cell, columns, rows, positions: {skillId: [cột, hàng]}}).
Sau đó ghi manifest:  python3 tools/expedition/manifest_patch.py ui/skill-icons.png ui/skill-icons.json

Chạy từ thư mục gốc repo:
    python3 tools/expedition/export_skill_icons.py                  # xuất atlas
    python3 tools/expedition/export_skill_icons.py --preview DIR    # thêm ảnh xem trước phóng to và bản 32 px
    python3 tools/expedition/export_skill_icons.py --only gus_basic,lyr_basic --preview DIR --no-write
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from skill_icons_kit import CELL, Icon  # noqa: E402
import skill_icons_art_a  # noqa: E402
import skill_icons_art_b  # noqa: E402
import skill_icons_art_c  # noqa: E402

ROOT = HERE.parents[1]
BUNDLE = ROOT / "database-astral-expedition"
COLS = 10
SLOTS = ("basic", "active", "active", "ultimate", "passive", "active", "active", "active")
# Jung thuộc hệ Solar nhưng dùng sắc cam rạng đông để khác Karen, Kai, Aurelia
PALETTE_OF_HERO = {"jung_afterglow": "Dawn"}

RECIPES = {**skill_icons_art_a.RECIPES, **skill_icons_art_b.RECIPES, **skill_icons_art_c.RECIPES}


def read_skills():
    """Đọc thứ tự kỹ năng từ heroes.ts: [(skillId, heroId, element, slotKind, nameVi)]."""
    src = (ROOT / "shared/src/expedition/heroes.ts").read_text(encoding="utf-8")
    out = []
    for block in re.split(r"\n\s*heroSkills\(", src)[1:]:
        head = re.match(r"'([^']+)',\s*'([^']+)'", block)
        hero, element = head.group(1), head.group(2)
        body = block.split("]),", 1)[0]
        rows = re.findall(r"\{ id: '([^']+)', name: '([^']+)'", body)
        if len(rows) != len(SLOTS):
            raise ValueError(f"{hero}: cần {len(SLOTS)} kỹ năng, thấy {len(rows)}")
        for i, (sid, name) in enumerate(rows):
            out.append((sid, hero, element, SLOTS[i], name))
    return out


def render_icon(sid, hero, element, slot):
    ic = Icon(PALETTE_OF_HERO.get(hero, element), slot)
    RECIPES[sid](ic)
    return ic.render()


def preview(icons, out_dir: Path, names):
    out_dir.mkdir(parents=True, exist_ok=True)
    n = len(icons)
    cols = 8
    rows = math.ceil(n / cols)
    # 1) bản gốc ×2 có nhãn
    pad = 14
    big = Image.new("RGBA", (cols * (CELL * 2 + 4), rows * (CELL * 2 + pad + 4)), (34, 32, 44, 255))
    d = ImageDraw.Draw(big)
    for i, (sid, im) in enumerate(icons):
        x, y = (i % cols) * (CELL * 2 + 4), (i // cols) * (CELL * 2 + pad + 4)
        big.alpha_composite(im.resize((CELL * 2, CELL * 2), Image.NEAREST), (x, y))
        d.text((x + 2, y + CELL * 2 + 1), sid[:30], fill=(220, 220, 230))
    big.save(out_dir / "skill-icons-x2.png")
    # 2) bản 32 px (thu mượt như trình duyệt khi hiển thị nhỏ), phóng ×2 để soi
    small = Image.new("RGBA", (cols * 36, rows * 36), (34, 32, 44, 255))
    near = Image.new("RGBA", (cols * 36, rows * 36), (34, 32, 44, 255))
    for i, (sid, im) in enumerate(icons):
        x, y = (i % cols) * 36 + 2, (i // cols) * 36 + 2
        small.alpha_composite(im.resize((32, 32), Image.LANCZOS), (x, y))
        near.alpha_composite(im.resize((32, 32), Image.NEAREST), (x, y))
    small.resize((small.width * 2, small.height * 2), Image.NEAREST).save(out_dir / "skill-icons-32px-x2.png")
    near.resize((near.width * 2, near.height * 2), Image.NEAREST).save(out_dir / "skill-icons-32px-nearest-x2.png")
    (out_dir / "skill-icons-order.txt").write_text("\n".join(f"{i:3d} {sid} {names.get(sid, '')}" for i, (sid, _) in enumerate(icons)),
                                                  encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", type=Path, help="thư mục ghi ảnh xem trước")
    ap.add_argument("--only", help="danh sách skillId cách nhau dấu phẩy (chỉ để xem trước)")
    ap.add_argument("--hero", help="chỉ vẽ một anh hùng (heroId), để xem trước")
    ap.add_argument("--no-write", action="store_true", help="không ghi atlas vào bundle")
    args = ap.parse_args()
    skills = read_skills()
    missing = [s[0] for s in skills if s[0] not in RECIPES]
    preview_only = bool(args.no_write or args.only or args.hero)
    if missing and not preview_only:
        raise SystemExit(f"Thiếu công thức icon: {missing}")
    pick = [s for s in skills if s[0] in RECIPES]
    if args.only:
        want = set(args.only.split(","))
        pick = [s for s in skills if s[0] in want]
    if args.hero:
        pick = [s for s in pick if s[1] in args.hero.split(",")]
    icons = [(sid, render_icon(sid, hero, el, slot)) for sid, hero, el, slot, _ in pick]
    names = {s[0]: s[4] for s in skills}
    if args.preview:
        preview(icons, args.preview, names)
    if args.no_write or args.only or args.hero:
        print(f"rendered {len(icons)} icon(s), atlas not written")
        return
    seen = {}
    for sid, im in icons:
        key = im.tobytes()
        if key in seen:
            raise SystemExit(f"Hai icon giống hệt nhau: {seen[key]} và {sid}")
        seen[key] = sid
    rows = math.ceil(len(icons) / COLS)
    atlas = Image.new("RGBA", (COLS * CELL, rows * CELL))
    positions = {}
    for n, (sid, im) in enumerate(icons):
        atlas.alpha_composite(im, ((n % COLS) * CELL, (n // COLS) * CELL))
        positions[sid] = [n % COLS, n // COLS]
    atlas.save(BUNDLE / "ui" / "skill-icons.png", optimize=True)
    (BUNDLE / "ui" / "skill-icons.json").write_text(
        json.dumps({"cell": CELL, "columns": COLS, "rows": rows, "positions": positions}, indent=1) + "\n", encoding="utf-8")
    print(f"icons {len(icons)} -> ui/skill-icons.png ({atlas.width}x{atlas.height}); now run manifest_patch.py")


if __name__ == "__main__":
    main()
