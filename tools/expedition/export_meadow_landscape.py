"""Vẽ bộ cảnh ven sông của Dawn Meadow (9 ô 128 px trong một ảnh) bằng cùng bảng màu với nền bản đồ.

Mỗi hình vẽ đúng cỡ game sẽ hiện (xem SCENERY trong overworldScenery.ts) rồi phóng kiểu lân cận lên ô 128 px,
nên khi game thu về cỡ cũ từng điểm ảnh vẫn nguyên.

Ví dụ (từ gốc repo):
    python3 tools/expedition/export_meadow_landscape.py --preview server/tmp/agent2/waterworks.png
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np
from PIL import Image

from manifest_patch import patch
from map_brush import Cv, shift, tex_brick, tex_plank, to555
from map_flora import rock
from map_grid import BUNDLE
from map_palettes import THEMES
from map_structures import KINDS, edges
from meadow_landscape import ASSETS

REL = "structures/meadow/waterworks.png"
CELL = 128
SIZE = dict(zip(ASSETS, (154, 81, 58, 57, 58, 108, 36, 67, 74)))
P = THEMES["meadow"]


def stone_bridge():
    """Lan can đá: game vẽ một lần cho mép trên, một lần cho mép dưới (rộng 154, cao 92)."""
    cv = Cv(CELL, 92, 1)
    cy = 46
    cv.fill(cv.rect(0, cy - 8, 127, cy - 6), P["stone"], 6.4)
    cv.fill(cv.rect(0, cy - 6, 127, cy + 5), P["stone"], 4.4 + tex_brick(92, CELL, 16, 6, 2, -1.3, .7))
    cv.fill(cv.rect(0, cy + 5, 127, cy + 9), P["stone"], 2.2)
    cv.fill(cv.rect(0, cy + 10, 127, cy + 10), P["stone"], 0)
    for x in (2, 40, 78, 116):
        cv.fill(cv.rect(x, cy - 16, x + 9, cy + 10), P["stone"], cv.grad(x, 0, x + 9, 0, 5.6, 2.6))
        edges(cv, x, cy - 16, x + 9, cy + 10, P["stone"], 6.4, 1.4)
        cv.fill(cv.rect(x - 1, cy - 19, x + 10, cy - 16), P["stone"], 6.8)
        cv.fill(cv.rect(x - 1, cy - 15, x + 10, cy - 15), P["stone"], 1.6)
    moss = np.zeros((92, CELL), bool)
    r = random.Random(4)
    for _ in range(9):
        moss |= cv.ell(r.randint(4, 122), cy - 7 + r.randint(-1, 6), r.randint(2, 5), 1.6)
    cv.fill(moss & (cv.a[..., 3] > 0), P["leaf"], 4.4)
    return cv.a


def wooden_landing(s):
    cv = Cv(s, s, 2)
    x0, y0, x1, y1 = 6, 22, s - 7, 58
    for x in (x0 + 1, x1 - 5):
        cv.fill(cv.rect(x, y1, x + 4, y1 + 9), P["trunk"], 1.6)
    cv.fill(cv.rect(x0, y0, x1, y1), P["plank"], 4.4 + tex_plank(s, s, 7, 3, False) * .9)
    cv.fill(cv.rect(x0, y1, x1, y1 + 3), P["plank"], 1.6)
    for x in (x0, x1 - 2):
        cv.fill(cv.rect(x, y0, x + 2, y1), P["plank"], 5.6 if x == x0 else 2.4)
    for x, y in ((x0 - 1, y0 - 7), (x1 - 4, y0 - 7), (x0 - 1, y1 - 8), (x1 - 4, y1 - 8)):
        cv.fill(cv.rect(x, y, x + 5, y + 15), P["trunk"], cv.grad(x, 0, x + 5, 0, 5.4, 1.8))
        cv.fill(cv.rect(x, y - 1, x + 5, y), P["plank"], 6.6)
    cv.fill(cv.line([(x0 + 4, y0 - 2), (s // 2, y0 + 2), (x1 - 4, y0 - 2)], 1), P["plaster"], 5)
    cv.outline(tuple(P["trunk"][0]))
    return cv.a


def blades(s, n, spread, lo, hi, ramp_name, heads=False, seed=0):
    cv = Cv(s, s, seed)
    r = random.Random(seed)
    cx, base = s / 2, s - 3
    items = sorted(((r.uniform(-spread, spread), r.uniform(lo, hi), r.uniform(-.25, .25)) for _ in range(n)), key=lambda b: -b[1])
    for x, h, lean in items:
        prev = (cx + x, base - abs(x) * .12)
        steps = max(4, int(h / 4))
        for i in range(1, steps + 1):
            f = i / steps
            px = cx + x + (lean * 22 + x * .28) * f * f
            py = prev[1] if i == 0 else base - abs(x) * .12 - h * f
            cv.fill(cv.line([prev, (px, py)], 2 if f < .6 else 1), P[ramp_name], 1.4 + f * 4.6 - x / spread * .6)
            prev = (px, py)
        if heads and h > lo + (hi - lo) * .35:
            hx, hy = prev
            cv.fill(cv.rect(hx - 1, hy - 1, hx + 2, hy + 9), P["trunk"], cv.grad(hx - 1, 0, hx + 2, 0, 5.2, 1.6))
            cv.fill(cv.line([(hx, hy - 6), (hx, hy - 2)], 1), P[ramp_name], 5)
        elif not heads and h > lo + (hi - lo) * .5:
            for k in range(4):
                cv.fill(cv.rect(prev[0] - 1 + (k % 2), prev[1] - 1 + k * 2, prev[0] + (k % 2), prev[1] + k * 2), P["ground1"], 6)
    cv.outline(tuple(P[ramp_name][0]))
    return cv.a


def river_stones(s):
    cv = Cv(s, s, 5)
    for seed, w, h, x, y in ((3, 22, 17, 16, 36), (7, 17, 12, 40, 34), (11, 25, 18, 30, 50)):
        a = rock(P, seed, w, h, "stone", moss="leaf").a
        cv.paste(a, int(x - a.shape[1] / 2), int(y - a.shape[0]))
    return cv.a


def ruin_wall(s):
    cv = Cv(s, s, 6)
    a = KINDS["ruin_wall"](P, 3, 1, 3, theme="meadow").a
    cv.paste(a, (s - a.shape[1]) // 2, s - a.shape[0] - 2)
    return cv.a


def lily_pads(s):
    cv = Cv(s, s, 7)
    for x, y, r_ in ((12, 13, 8), (25, 20, 7), (13, 26, 5)):
        e = cv.ell(x, y, r_, r_ * .68)
        notch = cv.poly([(x, y), (x + r_ + 2, y - 4), (x + r_ + 2, y + 1)])
        cv.fill(cv.ell(x + 1, y + 2, r_, r_ * .68), P["water"], 1)
        cv.fill(e & ~notch, P["leaf"], cv.ball(x, y, r_ + 2, r_, 3, 6.4))
        cv.fill(e & ~notch & ~shift(e, -1, -1), P["leaf"], 2)
    for dx, dy in ((-3, 0), (3, 0), (0, -3), (0, 2), (-2, -2), (2, -2)):
        cv.fill(cv.ell(25 + dx, 16 + dy, 2), P["blossom"], 6 - dy * .4)
    cv.fill(cv.ell(25, 15, 1.4), P["accent"], 6.6)
    return cv.a


def fallen_log(s):
    cv = Cv(s, s, 8)
    cy = s - 19
    cv.fill(cv.ell(s / 2, cy + 11, 29, 5), P["floor"], 2)
    body = cv.poly([(8, cy - 10), (s - 12, cy - 13), (s - 10, cy + 8), (9, cy + 11)])
    y, x = np.mgrid[0:s, 0:s]
    cv.fill(body, P["trunk"], 5.6 - (y - cy + 11) / 22 * 4.2 + ((x * 2 + y * 5) % 11 == 0) * -1.2 + ((x + y * 3) % 7 == 0) * .6)
    cv.fill(cv.ell(10, cy, 6, 10.5), P["plank"], 5.4)
    for q in (4.4, 2.6):
        e = cv.ell(10, cy, q, q * 1.75)
        cv.fill(e & ~shift(e, 0, 1), P["plank"], 2.6)
    cv.fill(cv.line([(40, cy - 11), (47, cy - 21)], 4), P["trunk"], 4)
    cv.fill(cv.ell(48, cy - 23, 5, 4), P["leaf"], 5)
    for mx, w in ((24, 8), (36, 6), (50, 5)):
        cv.fill(cv.ell(mx, cy - 10, w, 3.4) & body, P["leaf"], cv.ball(mx, cy - 10, w, 4, 3, 6.4))
    for mx, my in ((30, cy + 4), (34, cy + 6), (52, cy + 3)):
        cv.fill(cv.ell(mx, my, 3, 2), P["roof"], cv.ball(mx, my, 3, 2, 3, 6.8))
        cv.fill(cv.rect(mx, my + 2, mx, my + 3), P["plaster"], 6)
    cv.outline(tuple(P["trunk"][0]), sel=tuple(P["trunk"][1]))
    return cv.a


def cascade(s):
    """Bọt và hơi nước ở chân thác."""
    cv = Cv(s, s, 9)
    r = random.Random(9)
    for i in range(34):
        a = r.uniform(0, math.pi * 2)
        d = math.sqrt(r.random())
        x, y = s / 2 + math.cos(a) * d * 32, s / 2 + 8 + math.sin(a) * d * 13
        w = r.uniform(2.5, 6.5) * (1.1 - d * .5)
        cv.fill(cv.ell(x, y, w, w * .6), P["water"], cv.ball(x, y, w + 1, w, 4.8, 7.6))
    for i in range(9):
        x = s / 2 - 28 + i * 7
        cv.fill(cv.ell(x, s / 2 + 22 + (i % 3) * 2, 4, 1.2), P["water"], 6)
    return cv.a


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", default="", help="lưu thêm ảnh phóng to để xem")
    a = ap.parse_args()
    art = {"stone-bridge": stone_bridge(), "wooden-landing": wooden_landing(81), "tall-grass": blades(58, 26, 17, 18, 40, "tall", seed=3),
           "reeds": blades(57, 15, 14, 24, 48, "leaf", True, 5), "river-stones": river_stones(58), "ruin-wall": ruin_wall(108),
           "lily-pads": lily_pads(36), "fallen-log": fallen_log(67), "cascade": cascade(74)}
    atlas = Image.new("RGBA", (CELL * 3, CELL * 3))
    for i, kind in enumerate(ASSETS):
        assert kind == "stone-bridge" or art[kind].shape[0] == SIZE[kind], kind
        atlas.paste(Image.fromarray(to555(art[kind]), "RGBA").resize((CELL, CELL), Image.Resampling.NEAREST), (i % 3 * CELL, i // 3 * CELL))
    atlas.save(BUNDLE / REL, optimize=True)
    patch([REL])
    if a.preview:
        bg = Image.new("RGBA", atlas.size, (96, 152, 72, 255))
        bg.alpha_composite(atlas)
        bg.save(a.preview)
    print(f"{REL}: {len(ASSETS)} hình")


if __name__ == "__main__":
    main()
