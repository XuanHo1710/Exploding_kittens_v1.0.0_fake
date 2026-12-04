"""Vẽ icon trạng thái trận đấu (ui/status-icons.png) cùng phong cách icon đòn quái và icon Bùa.

Bố cục giữ nguyên như code đang đọc (battle-status.tsx, test assets): 5 cột, ô 48×48, thứ tự theo `STATUS_IDS`
trong shared/src/expedition/combat-rules.ts (ô mới luôn thêm ở cuối). Mỗi icon vẽ ở 24×24 rồi phóng ×2 để vẫn rõ khi HUD thu nhỏ còn 17–20 px.
Có lợi: mũi tên xanh đi lên; bất lợi: mũi tên đỏ đi xuống, để nhìn là biết ngay.

Chạy từ thư mục gốc repo:  python3 tools/expedition/export_status_icons.py [--preview]
"""

from __future__ import annotations

import argparse
import math
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_foe_move_icons import (  # noqa: E402
    BONE, EARTH, FIRE, FROST, GOLD, HOT, INK, LEATHER, PINK, RED, SHADE, SKY, STEEL, STONE, TEAL, VIOLET, WHITE, WOOD,
    Pix, grow4, hexc, ramp,
)

REPO = Path(__file__).resolve().parents[2]
BUNDLE = REPO / "database-astral-expedition"
PREVIEW_DIR = REPO / "server" / "tmp" / "agent3"
NATIVE = 24
SCALE = 2
COLUMNS = 5
LEAF = ramp("#4cc874")
UP = ramp("#5ee06a")
DOWN = ramp("#f0504a")
ORANGE = ramp("#f4a040")
MAGENTA = ramp("#d860e8")
ICE = ramp("#9ee4ff")
SNAIL = ramp("#8fa0c4")


def up_arrow(p: Pix) -> None:
    p.fill(p.poly([(19, 13), (23.5, 18), (21, 18), (21, 23), (17, 23), (17, 18), (14.5, 18)]), UP, band=1)


def down_arrow(p: Pix) -> None:
    p.fill(p.poly([(19, 23.5), (23.5, 18.5), (21, 18.5), (21, 13), (17, 13), (17, 18.5), (14.5, 18.5)]), DOWN, band=1)


def sword(p: Pix, broken: bool = False, tones=STEEL) -> None:
    if broken:
        p.fill(p.poly([(8, 12), (11, 15), (16, 10), (16, 7.5), (13, 7)]), tones, band=1)
        p.fill(p.poly([(16.5, 5.5), (20, 1), (23, 1), (23, 4), (19, 8)]), tones, band=1)  # mảnh gãy văng ra
    else:
        p.fill(p.poly([(20, 1), (22, 1), (22, 3), (11, 14), (9, 12)]), tones, band=1)
        p.paint(p.line([(11, 12), (20, 3)]), tones[4])
    p.fill(p.line([(6, 10), (12, 16)], 2), GOLD, band=1)
    p.fill(p.line([(8, 15), (4, 19)], 2), WOOD, band=1)
    p.fill(p.disc(3, 20.5, 1.5), GOLD, band=1)


def shield(p: Pix, face, broken: bool = False) -> None:
    rim = p.poly([(2, 4), (11, 1), (20, 4), (19, 13), (11, 22), (3, 13)])
    p.fill(rim, GOLD, band=0.7)
    inner = p.poly([(4.5, 5.5), (11, 3.5), (17.5, 5.5), (17, 12.5), (11, 19.5), (5, 12.5)])
    p.fill(inner, face, outline=None, band=0.6)
    if broken:
        crack = p.line([(13, 3), (9, 9), (13, 12), (8, 20)], 2)
        p.paint(crack & rim, INK)
    else:
        p.paint(p.rect(10, 5, 11, 17) & inner, face[4])
        p.paint(p.rect(6, 9, 16, 10) & inner, face[4])


def g_atk_up(p):
    sword(p)
    up_arrow(p)


def g_def_up(p):
    shield(p, SKY)
    up_arrow(p)


def g_crit_up(p):
    star = []
    for i in range(8):
        a = math.radians(-90 + i * 45)
        r = 10.5 if i % 2 == 0 else 4.6
        star.append((11 + math.cos(a) * r, 11 + math.sin(a) * r))
    p.fill(p.poly(star), GOLD, band=0.7)
    p.paint(p.disc(10.5, 10.5, 2.2), HOT)
    p.dot(10, 10, WHITE)
    p.sparkle(3, 3, HOT, arm=1)
    up_arrow(p)


def g_haste(p):
    for x, tones in ((3, TEAL), (10, TEAL)):
        p.fill(p.poly([(x, 4), (x + 4, 4), (x + 10, 12), (x + 4, 20), (x, 20), (x + 6, 12)]), tones, band=0.7)
    p.paint(p.line([(14, 6), (18, 11)]), WHITE)
    p.paint(p.line([(0, 12), (2, 12)]), TEAL[3])


def g_regen(p):
    heart = p.disc(7, 8, 4.6) | p.disc(15, 8, 4.6) | p.poly([(2.6, 9.5), (19.4, 9.5), (11, 20)])
    p.fill(heart, LEAF, band=0.65)
    plus = p.rect(10, 6, 12, 14) | p.rect(7, 9, 15, 11)
    p.outline(plus, LEAF[0])
    p.paint(plus, WHITE)
    p.dot(5, 6, LEAF[4])


def g_taunt(p):
    # dấu gân giận: kéo địch đánh vào mình
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        cx, cy = 11 + sx * 5, 11 + sy * 5
        arm = p.poly([(cx - sx * 1, cy - sy * 4.5), (cx + sx * 3.5, cy - sy * 1), (cx + sx * 3.5, cy + sy * 3.5), (cx - sx * 4.5, cy + sy * 3.5), (cx - sx * 4.5, cy + sy * 1)])
        bite = p.disc(cx - sx * 3, cy - sy * 3, 3.4)
        p.fill(arm & ~bite, RED, band=0.8)
    p.dot(5, 5, RED[4])


def g_atk_down(p):
    sword(p, broken=True, tones=ramp("#b49ad8"))
    down_arrow(p)


def g_def_down(p):
    shield(p, PINK, broken=True)
    down_arrow(p)


def g_vuln(p):
    # bia ngắm bị nứt: chịu thêm sát thương
    p.fill(p.disc(11, 11, 9.5), ORANGE, band=0.75)
    p.paint(p.disc(11, 11, 6.5), ORANGE[0])
    p.paint(p.disc(11, 11, 4.5), ORANGE[3])
    p.paint(p.disc(11, 11, 2), ORANGE[0])
    crack = p.line([(4, 3), (8, 8), (6, 11), (11, 11)])
    p.paint(crack & p.disc(11, 11, 9.5), INK)
    down_arrow(p)


def g_slow(p):
    # ốc sên: chậm lượt
    body = p.poly([(1, 20), (4, 16), (19, 16), (22, 18), (22, 21), (2, 21)])
    p.fill(body, ramp("#c8b48c"), band=0.6)
    p.fill(p.line([(3, 16), (2, 10)]), ramp("#c8b48c"), band=1)
    p.fill(p.line([(6, 16), (6, 11)]), ramp("#c8b48c"), band=1)
    p.dots([(2, 9), (6, 10)], INK)
    shell = p.disc(13, 11, 7)
    p.fill(shell, SNAIL, band=0.6)
    swirl = p.ring(13, 11, 2.6, 3.6, 200, 520) | p.ring(13, 11, 4.8, 5.8, 20, 300)
    p.paint(swirl & shell, SNAIL[0])
    p.dot(11, 7, SNAIL[4])


def g_burn(p):
    outer = p.poly([(11, 1), (14, 7), (16, 5), (19, 11), (19, 17), (16, 21), (6, 21), (3, 17), (3, 12), (6, 7), (7, 11)])
    p.fill(outer, RED, band=0.8)
    mid = p.poly([(11, 7), (13, 12), (16, 13), (16, 18), (13, 20), (8, 20), (6, 17), (8, 13)])
    p.paint(mid, FIRE[2])
    core = p.poly([(11, 11), (14, 16), (13, 19), (9, 19), (8, 16)])
    p.paint(core, HOT)


def g_bleed(p):
    for cx, cy, r in ((9, 13, 5.5), (17.5, 17, 3.2)):
        drop = p.disc(cx, cy, r) | p.poly([(cx - r * 0.85, cy - r * 0.4), (cx + r * 0.85, cy - r * 0.4), (cx, cy - r * 2.2)])
        p.fill(drop, RED, band=0.65)
        p.dot(int(cx - r * 0.4), int(cy - r * 0.2), ramp("#ffc0b8")[2])


def g_poison(p):
    # bình nọc xanh sủi bọt, nút đầu lâu: khác hẳn hai giọt máu đỏ của Xuất Huyết
    tox = ramp("#86d038")
    glass = ramp("#a6b4cc")
    body = p.disc(11, 15, 7.2) | p.rect(8, 4, 13, 9)
    p.fill(body, glass, band=0.7)
    liquid = p.disc(11, 15, 5.8) & p.rect(0, 12, 23, 23)
    p.fill(liquid, tox, outline=None, band=0.6)
    p.paint(p.rect(7, 2, 14, 4), ramp("#7a5a9a")[1])  # nút bình tím
    p.dots([(9, 3), (12, 3)], WHITE)
    for cx, cy, r in ((8.5, 13.5, 1.2), (13, 16.5, 1.5), (10.5, 18.5, 0.9)):
        p.paint(p.ring(cx, cy, r - 0.6, r + 0.4), tox[4])
    p.fill(p.disc(19, 7, 1.8), tox, band=1)  # bọt bay lên
    p.paint(p.disc(17, 2, 0.9), tox[3])
    p.dot(7, 11, WHITE)


def g_frostbite(p):
    crystal = p.poly([(11, 1), (15, 6), (15, 16), (11, 22), (7, 16), (7, 6)])
    p.fill(crystal, ICE, band=0.62)
    p.paint(p.line([(11, 3), (11, 19)]), WHITE)
    for side in (-1, 1):
        shard = p.poly([(11 + side * 4, 9), (11 + side * 10, 6), (11 + side * 9, 12), (11 + side * 4, 14)])
        p.fill(shard, FROST, band=0.7)


def g_mark(p):
    # con mắt trong khung kim cương: bị địch nhắm
    frame = p.poly([(11, 1), (21, 11), (11, 21), (1, 11)])
    p.fill(frame, MAGENTA, band=0.75)
    eye = p.ellipse(11, 11, 7, 3.6)
    p.outline(eye, MAGENTA[0])
    p.paint(eye, WHITE)
    p.paint(p.disc(11, 11, 2.6), MAGENTA[0])
    p.dot(10, 10, WHITE)


def g_stun(p):
    p.paint(p.ring(11, 14, 6.5, 8, ry_scale=0.4), SHADE[3])
    for cx, cy, r in ((4, 13, 3.4), (12, 6, 4.6), (19, 13, 3.4)):
        star = []
        for i in range(10):
            a = math.radians(-90 + i * 36)
            rr = r if i % 2 == 0 else r * 0.45
            star.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
        p.fill(p.poly(star), GOLD, band=0.8)
    p.dot(11, 5, WHITE)


GLYPHS = {
    "atk_up": g_atk_up, "def_up": g_def_up, "crit_up": g_crit_up, "haste": g_haste, "regen": g_regen, "taunt": g_taunt,
    "atk_down": g_atk_down, "def_down": g_def_down, "vuln": g_vuln, "slow": g_slow, "burn": g_burn, "bleed": g_bleed,
    "frostbite": g_frostbite, "mark": g_mark, "stun": g_stun, "poison": g_poison,
}


def glyph(status: str) -> Image.Image:
    if status not in GLYPHS:
        raise ValueError(f"Missing battle status glyph for {status}")
    p = Pix(NATIVE)
    GLYPHS[status](p)
    return p.image(None, halo=0, scale=SCALE)


def status_ids() -> list[str]:
    rules = (REPO / "shared/src/expedition/combat-rules.ts").read_text(encoding="utf-8")
    return re.findall(r"'([a-z_]+)'", rules.split("export const STATUS_IDS = [", 1)[1].split("]", 1)[0])


def render() -> Image.Image:
    statuses = status_ids()
    cell = NATIVE * SCALE
    atlas = Image.new("RGBA", (COLUMNS * cell, ((len(statuses) + COLUMNS - 1) // COLUMNS) * cell))
    seen = set()
    for i, status in enumerate(statuses):
        tile = glyph(status)
        if tile.tobytes() in seen:
            raise ValueError(f"Duplicate status icon: {status}")
        seen.add(tile.tobytes())
        atlas.paste(tile, ((i % COLUMNS) * cell, (i // COLUMNS) * cell))
    return atlas


def preview(atlas: Image.Image, path: Path) -> None:
    """Phóng ×3 trên nền tối, kèm hàng cỡ HUD (20 px) như ô trạng thái trong trận."""
    big = atlas.resize((atlas.width * 3, atlas.height * 3), Image.Resampling.NEAREST)
    statuses = status_ids()
    small_h = 40
    sheet = Image.new("RGBA", (big.width, big.height + small_h * 2), (22, 18, 28, 255))
    sheet.alpha_composite(big)
    d = ImageDraw.Draw(sheet)
    cell = atlas.width // COLUMNS
    for k, bg in enumerate(((16, 36, 31, 255), (44, 20, 29, 255))):
        y = big.height + k * small_h
        d.rectangle((0, y, sheet.width, y + small_h), fill=bg)
        for i, _ in enumerate(statuses):
            col, row = i % COLUMNS, i // COLUMNS
            tile = atlas.crop((col * cell, row * cell, (col + 1) * cell, (row + 1) * cell)).resize((20, 20), Image.Resampling.BOX)
            sheet.alpha_composite(tile, (8 + i * 28, y + 10))
    sheet.save(path)


def publish(write_preview: bool) -> None:
    atlas = render()
    path = BUNDLE / "ui/status-icons.png"
    atlas.save(path, optimize=True)
    subprocess.run([sys.executable, str(REPO / "tools/expedition/manifest_patch.py"), "ui/status-icons.png"], check=True)
    print(f"Published {len(status_ids())} combat status icons")
    if write_preview:
        PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
        preview(atlas, PREVIEW_DIR / "preview-status-icons.png")
        print(f"Preview: {PREVIEW_DIR / 'preview-status-icons.png'}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--dry", action="store_true", help="chỉ xem trước, không ghi atlas")
    args = ap.parse_args()
    if args.dry:
        PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
        preview(render(), PREVIEW_DIR / "preview-status-icons.png")
        print("Preview only")
    else:
        publish(args.preview)
