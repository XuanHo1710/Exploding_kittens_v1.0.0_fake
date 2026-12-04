"""Vẽ icon 9 tính chất quái (trait, đợt 014) cho huy hiệu trên tên địch và Sổ Quái Vật.

Danh sách id đọc từ `MONSTER_TRAIT_IDS` trong shared/src/expedition/monster-traits.ts (thiếu công thức vẽ thì dừng).
Phong cách như icon kiểu đòn và icon Bùa: vẽ pixel ở 32×32 rồi phóng ×2 thành ô 64×64, viền tối 1 điểm ảnh,
sáng trên-trái, bóng dưới-phải, quầng sáng 1 điểm ảnh màu riêng từng tính chất, nền trong suốt.
Hình co vào giữa (`FIT`) để quanh ô luôn chừa lề trong suốt 2 px: thu nhỏ atlas thì không lem sang ô bên.
Icon sẽ hiện rất nhỏ (khoảng 20 px) nên mỗi cái chỉ có một hình to, đậm, và một màu chủ đạo riêng:

    armored  khiên thép xanh xám      enraged  dấu gân giận đỏ        splitter  giọt nhớt tách đôi (xanh ngọc)
    volatile bom đen ngòi cháy        regen    chữ thập xanh lá        thorny    bụi gai nâu, gai trắng
    swift    mũi tên kép xanh trời    leader   vương miện vàng        vampiric  giọt máu có răng nanh

Ghi `ui/trait-icons.png` + `ui/trait-icons.json` ({cell, columns, rows, positions: {traitId: [cột, hàng]}})
rồi ghi manifest qua `manifest_patch.py`.

Chạy từ thư mục gốc repo:
    python3 tools/expedition/export_trait_icons.py                       # ghi atlas + manifest
    python3 tools/expedition/export_trait_icons.py --preview server/tmp/agentC   # thêm ảnh xem trước (cỡ 128, 64, 20 px)
    python3 tools/expedition/export_trait_icons.py --dry --preview server/tmp/agentC  # chỉ xem trước, không ghi kho
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_foe_move_icons import (  # noqa: E402
    BUNDLE, GOLD, HOT, INK, NATIVE, REPO, SCALE, STEEL, WHITE, WOOD, BONE, RED, FIRE, SHADE, Pix, grow4, hexc, ramp,
)

COLUMNS = 9
LEAF = ramp("#4fbe4a")
SLIME = ramp("#38c2b8")
SKY = ramp("#4cb8f2")
BLOOD = ramp("#b8203c")
BOMB = ramp("#3c3850")
BRIAR = ramp("#8a5a2c")
RAGE = ramp("#f03a28")

GLOW = {
    "armored": hexc("#8fb4e0"),
    "enraged": hexc("#ff4a2a"),
    "splitter": hexc("#5ee0c8"),
    "volatile": hexc("#ffb030"),
    "regen": hexc("#6aee6a"),
    "thorny": hexc("#d8a050"),
    "swift": hexc("#5ad8ff"),
    "leader": hexc("#ffd257"),
    "vampiric": hexc("#e8407a"),
}
LABEL_VI = {
    "armored": "Bọc Giáp", "enraged": "Cuồng Nộ", "splitter": "Phân Thân", "volatile": "Dễ Nổ", "regen": "Tự Hồi",
    "thorny": "Gai Phản", "swift": "Nhanh Nhẹn", "leader": "Đầu Đàn", "vampiric": "Hút Máu",
}


# ---------------------------------------------------------------- tấm vẽ co vào giữa


FIT = 0.87   # công thức vẽ theo toạ độ ô 32; hình co lại quanh tâm để chừa lề trong suốt quanh ô (ảnh thu nhỏ không lem sang ô bên)


class FitPix(Pix):
    """Như `Pix` nhưng mọi toạ độ của công thức được co về tâm theo `k` trước khi tô điểm ảnh, nên nét vẫn sắc."""

    def __init__(self, n: int = NATIVE, k: float = FIT):
        super().__init__(n)
        self.k, self.c = k, n / 2
        self.sx, self.sy = self.x, self.y                      # lưới điểm ảnh thật
        self.x = self.c + (self.sx - self.c) / k               # lưới theo toạ độ công thức
        self.y = self.c + (self.sy - self.c) / k

    def _pt(self, x, y):
        return self.c + (x - self.c) * self.k, self.c + (y - self.c) * self.k

    def poly(self, pts):
        return super().poly([self._pt(x, y) for x, y in pts])

    def line(self, pts, w: int = 1):
        return super().line([self._pt(x, y) for x, y in pts], w)

    def dot(self, x, y, color) -> None:
        X, Y = self._pt(x + 0.5, y + 0.5)
        super().dot(int(X), int(Y), color)

    def fill(self, m, tones, outline=INK, band: float = 0.66, rim: bool = True):
        self.x, self.y, gx, gy = self.sx, self.sy, self.x, self.y   # dải bóng tính theo điểm ảnh thật
        try:
            return super().fill(m, tones, outline, band, rim)
        finally:
            self.x, self.y = gx, gy


# ---------------------------------------------------------------- công thức từng icon


def draw_armored(p: Pix) -> None:
    """Khiên thép hình giọt ngược, gờ vàng, đinh tán giữa."""
    shield = p.poly([(5, 5), (27, 5), (27, 15), (24, 23), (16, 30), (8, 23), (5, 15)])
    p.fill(shield, STEEL, band=0.55)
    inner = p.poly([(9, 9), (23, 9), (23, 15), (21, 21), (16, 25.5), (11, 21), (9, 15)])
    p.paint(inner, STEEL[3])
    p.paint(p.poly([(16, 9), (23, 9), (23, 15), (21, 21), (16, 25.5)]) & inner, STEEL[2])
    p.fill(p.rect(15, 9, 16, 25) & inner, GOLD, band=1, rim=False)
    p.fill(p.rect(9, 14, 23, 15) & inner, GOLD, band=1, rim=False)
    p.fill(p.disc(16, 15, 2.6), GOLD)
    p.dot(15, 14, WHITE)


def draw_enraged(p: Pix) -> None:
    """Dấu gân giận to: bốn nét cong đỏ dày, lưng cong quay vào giữa, giữa chừa khe hình chữ thập."""
    for cx, cy, a0, a1 in ((2, 2, 6, 84), (30, 2, 96, 174), (30, 30, 186, 264), (2, 30, 276, 354)):
        p.fill(p.ring(cx, cy, 8.5, 13.5, a0, a1), RAGE, band=0.7)
    for cx, cy, a0, a1 in ((2, 2, 25, 65), (30, 2, 115, 155)):
        p.paint(p.ring(cx, cy, 11.0, 12.2, a0, a1), RAGE[4])


def draw_splitter(p: Pix) -> None:
    """Giọt nhớt tròn bị nứt răng cưa làm đôi, hai nửa bật ra hai bên, mỗi nửa một con mắt."""
    import numpy as np

    blob = p.disc(16, 18, 11.5) | p.poly([(16, 3), (20.5, 9), (11.5, 9)])
    zig = 16 + 2.5 * (np.abs(((p.y + 1.5) % 7) - 3.5) / 3.5 * 2 - 1)   # đường nứt răng cưa
    left = blob & (p.x < zig - 1.2)
    right = blob & (p.x > zig + 1.2)
    left = np.roll(left, (1, -2), axis=(0, 1))
    right = np.roll(right, (-1, 2), axis=(0, 1))
    p.fill(left, SLIME, band=0.6)
    p.fill(right, SLIME, band=0.6)
    p.paint(p.ring(12, 19, 6.5, 7.5, 200, 250) & left, SLIME[4])
    p.paint(p.ring(20, 17, 6.5, 7.5, 210, 250) & right, SLIME[4])
    p.fill(p.rect(6, 18, 7, 20), SHADE, band=1, rim=False)
    p.fill(p.rect(24, 16, 25, 18), SHADE, band=1, rim=False)


def draw_volatile(p: Pix) -> None:
    """Bom tròn đen, ngòi cháy toé lửa."""
    p.fill(p.disc(14, 19, 10.5), BOMB, band=0.55)
    p.paint(p.disc(10.5, 15.5, 3.2), BOMB[3])
    p.dot(9, 14, WHITE)
    p.fill(p.rect(19, 7, 23, 10), STEEL, band=1)
    p.fill(p.line([(22, 7), (24, 4.5)], 2), WOOD, band=1)
    flame = p.poly([(25.5, 0.5), (29, 4), (27, 7.5), (23.5, 7), (22.5, 4)])
    p.fill(flame, FIRE, band=0.8)
    p.paint(p.disc(25.6, 4.5, 1.4), HOT)
    for x, y in ((29, 9), (20.5, 1), (30, 1)):
        p.dot(x, y, HOT)


def draw_regen(p: Pix) -> None:
    """Chữ thập xanh lá to, mầm lá nhỏ và đốm sáng."""
    cross = p.rect(12, 4, 20, 28) | p.rect(4, 12, 28, 20)
    p.fill(cross, LEAF, band=0.6)
    p.paint(p.rect(13, 5, 14, 26) & cross, LEAF[3])
    p.paint(p.rect(5, 13, 26, 14) & cross, LEAF[3])
    p.paint(p.rect(15, 15, 17, 17), LEAF[4])
    p.sparkle(26, 5, HOT, arm=1)
    p.sparkle(6, 27, WHITE, arm=1)


def draw_thorny(p: Pix) -> None:
    """Bụi gai: lõi cành xoắn nâu, gai trắng nhọn chĩa ra tám phía."""
    import math

    for k in range(8):
        a = k * 45 + 22.5
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        tip = (16 + ca * 15, 16 + sa * 15)
        l = (16 + math.cos(math.radians(a - 16)) * 8, 16 + math.sin(math.radians(a - 16)) * 8)
        r = (16 + math.cos(math.radians(a + 16)) * 8, 16 + math.sin(math.radians(a + 16)) * 8)
        p.fill(p.poly([l, tip, r]), BONE, band=0.7)
    p.fill(p.disc(16, 16, 8.6), BRIAR, band=0.6)
    p.paint(p.ring(16, 16, 3.5, 5.0, 200, 340), BRIAR[3])
    p.paint(p.ring(16, 16, 3.5, 5.0, 20, 160), BRIAR[0])
    p.fill(p.disc(16, 16, 2.2), BRIAR, band=1)


def draw_swift(p: Pix) -> None:
    """Hai mũi tên kép chĩa sang phải, ba vệt gió phía sau."""
    for x, tones in ((6, SKY), (15, SKY)):
        p.fill(p.poly([(x, 5), (x + 6, 5), (x + 13, 16), (x + 6, 27), (x, 27), (x + 7, 16)]), tones, band=0.7)
    p.paint(p.line([(17, 7), (24, 16)]), SKY[4])
    p.paint(p.line([(8, 7), (15, 16)]), SKY[4])
    for y, x0 in ((9, 0), (16, 1), (23, 0)):
        p.paint(p.line([(x0, y), (x0 + 3, y)]), WHITE)


def draw_leader(p: Pix) -> None:
    """Vương miện vàng ba chóp, đá đỏ giữa."""
    crown = p.poly([(3, 26), (3, 9), (10, 17), (16, 5), (22, 17), (29, 9), (29, 26)])
    p.fill(crown, GOLD, band=0.6)
    p.fill(p.rect(3, 22, 29, 26), GOLD, band=0.5)
    p.paint(p.rect(4, 23, 28, 23), GOLD[4])
    for x, y in ((3, 8), (16, 4), (29, 8)):
        p.fill(p.disc(x, y, 2.0), GOLD, band=1)
    p.fill(p.disc(16, 17, 3.0), RED, band=0.6)
    p.dot(15, 16, WHITE)
    p.fill(p.disc(9, 24, 1.4), SKY, band=1, rim=False)
    p.fill(p.disc(23, 24, 1.4), SKY, band=1, rim=False)


def draw_vampiric(p: Pix) -> None:
    """Giọt máu to, hai răng nanh trắng cắm vào đỉnh giọt."""
    drop = p.poly([(16, 3), (19, 9), (25, 17)]) | p.disc(16, 21, 9.2) | p.poly([(16, 3), (13, 9), (7, 17)])
    p.fill(drop, BLOOD, band=0.55)
    p.paint(p.ellipse(12.5, 18, 2.0, 3.4) & drop, BLOOD[4])
    p.dot(12, 16, WHITE)
    for x in (11, 21):
        fang = p.poly([(x - 3, 2), (x + 3, 2), (x, 11)])
        p.fill(fang, BONE, band=0.8)
    p.paint(p.rect(7, 1, 25, 2), INK)


RECIPES = {
    "armored": draw_armored, "enraged": draw_enraged, "splitter": draw_splitter, "volatile": draw_volatile, "regen": draw_regen,
    "thorny": draw_thorny, "swift": draw_swift, "leader": draw_leader, "vampiric": draw_vampiric,
}


# ---------------------------------------------------------------- atlas


def trait_ids() -> list[str]:
    """Đọc MONSTER_TRAIT_IDS trong monster-traits.ts (agent R); thiếu file thì dùng đúng thứ tự trong hợp đồng."""
    path = REPO / "shared/src/expedition/monster-traits.ts"
    ids = list(RECIPES)
    if path.exists():
        m = re.search(r"export const MONSTER_TRAIT_IDS\s*=\s*\[(.*?)\]\s*as const", path.read_text(encoding="utf-8"), re.S)
        if m:
            ids = re.findall(r"'([a-z_]+)'", re.sub(r"//[^\n]*", "", m.group(1)))
    missing = [t for t in ids if t not in RECIPES]
    if missing:
        raise SystemExit(f"Chưa có công thức vẽ cho tính chất: {', '.join(missing)}")
    return ids


def draw_icon(trait: str) -> Image.Image:
    p = FitPix(NATIVE)
    RECIPES[trait](p)
    return p.image(GLOW[trait], halo=1)


def render(ids: list[str]) -> tuple[Image.Image, dict]:
    cell = NATIVE * SCALE
    rows = (len(ids) + COLUMNS - 1) // COLUMNS
    atlas = Image.new("RGBA", (COLUMNS * cell, rows * cell))
    positions: dict[str, list[int]] = {}
    seen: dict[bytes, str] = {}
    for i, trait in enumerate(ids):
        tile = draw_icon(trait)
        key = tile.tobytes()
        if key in seen:
            raise SystemExit(f"Icon {trait} trùng hệt {seen[key]}")
        seen[key] = trait
        col, row = i % COLUMNS, i // COLUMNS
        atlas.paste(tile, (col * cell, row * cell))
        positions[trait] = [col, row]
    return atlas, {"cell": cell, "columns": COLUMNS, "rows": rows, "positions": positions}


def small(tile: Image.Image, size: int, bg) -> np.ndarray:
    """Icon thu nhỏ (lọc trung bình, như trình duyệt) trên nền `bg` -> mảng RGB float."""
    base = Image.new("RGBA", tile.size, bg)
    base.alpha_composite(tile)
    return np.asarray(base.convert("RGB").resize((size, size), Image.Resampling.BOX), float)


def distinctness(atlas: Image.Image, meta: dict, size: int = 20) -> tuple[float, str]:
    """Hai icon giống nhau nhất khi thu còn `size` px trên nền tối: (độ khác trung bình 0..255, cặp)."""
    cell = meta["cell"]
    tiles = {t: atlas.crop((c * cell, r * cell, (c + 1) * cell, (r + 1) * cell)) for t, (c, r) in meta["positions"].items()}
    arr = {t: small(im, size, (30, 26, 40, 255)) for t, im in tiles.items()}
    best, pair = 1e9, ""
    names = list(arr)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            d = float(np.abs(arr[a] - arr[b]).mean())
            if d < best:
                best, pair = d, f"{a}/{b}"
    return best, pair


def preview(ids: list[str], atlas: Image.Image, meta: dict, path: Path) -> None:
    """Xem trước: hàng 1 phóng 128 px kèm tên; hàng 2 cỡ thật 64 px; hàng 3-4 cỡ 20 px trên nền tối và nền giấy, phóng lại ×3 để soi."""
    from PIL import ImageFont

    cell = meta["cell"]
    step = 150
    sheet = Image.new("RGBA", (len(ids) * step + 20, 128 + 30 + 80 + 2 * 80 + 20), (22, 18, 28, 255))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 12)
    except OSError:
        font = ImageFont.load_default()
    for i, trait in enumerate(ids):
        c, r = meta["positions"][trait]
        tile = atlas.crop((c * cell, r * cell, (c + 1) * cell, (r + 1) * cell))
        x = 10 + i * step
        sheet.alpha_composite(tile.resize((128, 128), Image.Resampling.NEAREST), (x, 8))
        d.text((x, 140), f"{trait} · {LABEL_VI.get(trait, '')}", fill=(240, 228, 200), font=font)
        sheet.alpha_composite(tile, (x + 32, 162))
        for k, bg in enumerate(((30, 26, 40, 255), (236, 222, 190, 255))):
            y = 240 + k * 80
            d.rectangle((x - 4, y - 4, x + 68, y + 64), fill=bg)
            s = Image.fromarray(small(tile, 20, bg).round().astype(np.uint8), "RGB").convert("RGBA")
            sheet.alpha_composite(s.resize((60, 60), Image.Resampling.NEAREST), (x + 2, y))
    sheet.save(path)


def write(atlas: Image.Image, meta: dict) -> None:
    png = BUNDLE / "ui" / "trait-icons.png"
    js = BUNDLE / "ui" / "trait-icons.json"
    atlas.save(png, optimize=True)
    rows = ",\n".join(f'    "{k}": [{c}, {r}]' for k, (c, r) in meta["positions"].items())
    js.write_text(f'{{\n  "cell": {meta["cell"]},\n  "columns": {meta["columns"]},\n  "rows": {meta["rows"]},\n  "positions": {{\n{rows}\n  }}\n}}\n', encoding="utf-8")
    assert json.loads(js.read_text(encoding="utf-8")) == meta
    subprocess.run([sys.executable, str(REPO / "tools/expedition/manifest_patch.py"), "ui/trait-icons.png", "ui/trait-icons.json"], check=True)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", type=Path, help="thư mục ghi ảnh xem trước trait-icons-preview.png")
    ap.add_argument("--dry", action="store_true", help="không ghi atlas vào kho")
    a = ap.parse_args()
    ids = trait_ids()
    atlas, meta = render(ids)
    score, pair = distinctness(atlas, meta)
    print(f"{len(ids)} icon, ô {meta['cell']} px; cặp giống nhau nhất ở 20 px: {pair} (khác trung bình {score:.1f}/255)")
    if not a.dry:
        write(atlas, meta)
        print("đã ghi ui/trait-icons.png + .json")
    if a.preview:
        a.preview.mkdir(parents=True, exist_ok=True)
        preview(ids, atlas, meta, a.preview / "trait-icons-preview.png")
        print(f"xem trước: {a.preview / 'trait-icons-preview.png'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
