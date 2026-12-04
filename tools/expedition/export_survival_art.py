"""Vẽ ảnh sinh tồn: điểm khai thác trên bản đồ, icon nguyên liệu / món ăn / dụng cụ / thanh đo, công trình trại.

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/export_survival_art.py
    python3 tools/expedition/export_survival_art.py --preview server/tmp/agent4/preview.png

Ghi ra `database-astral-expedition/`:
    overworld/nodes/<kind>.png   96×48, hai khung 48×48 (đầy, đã cạn), chân chạm đất ở y = 44
    ui/survival/icons.png + icons.json   lưới icon 32×32
    ui/survival/camp.png         lưới 4 × 6 ô 64×64: mỗi hàng một công trình, cột = cấp 0 (chưa dựng) tới 3

Nét vẽ: viền tối, sáng từ trên-trái, màu BGR555, alpha chỉ 0 hoặc 255. Chạy lần nào cũng ra đúng một kết quả.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "tools", "gen3"))
sys.path.insert(0, HERE)

import gen3  # noqa: E402
from pixel_rig import OUTLINE, _hash  # noqa: E402

BUNDLE = os.path.join(REPO, "database-astral-expedition")
LIGHT = (-0.55, -0.62, 0.56)


def ramp(*cols):
    return [gen3.snap(tuple(int(c[i : i + 2], 16) for i in (0, 2, 4))) for c in cols]


# sáng → tối
WOOD = ramp("d8a56a", "b07c46", "855a34", "5f3f2a", "40291f")
BARK = ramp("a8846a", "826250", "62483e", "463230", "2f2126")
CUT = ramp("f2d7a0", "dcb478", "b98a54")
LEAF = ramp("b8e070", "7cc04c", "4c9440", "2f6c3c", "1f4a34")
TEAL = ramp("a8ecc8", "64c8a4", "3a9484", "276a68", "1d464e")
GRASS = ramp("eae29a", "cfc068", "a39a4c", "73763c", "4a5230")
STONE = ramp("cfd0d4", "a3a5b0", "7b7d8c", "565868", "383a4a")
DARKROCK = ramp("938a98", "6e6678", "504a5e", "383346", "262234")
METAL = ramp("f4f6fa", "c4ccda", "8f99ae", "626c84", "404860")
GOLD = ramp("fff2b0", "f4cc60", "cf9838", "94642c", "5c3e26")
ORE = ramp("ffd89a", "f2a04e", "c86c34", "8c4430", "562c2c")
RED = ramp("ff9c88", "e8504c", "b82c40", "821f38", "521830")
PINK = ramp("ffd4e0", "f498b8", "cc6494", "8e4272", "5a2a50")
ORANGE = ramp("ffd890", "f8a448", "dc7030", "a04828", "683024")
YELLOW = ramp("fff8c0", "ffe068", "e8b038", "a87828", "6c4c24")
CREAM = ramp("fff8e4", "f4e4be", "d8bc8c", "a4845c", "6c523e")
BLUE = ramp("c8ecff", "7cc4f4", "4490d4", "2c62a4", "1f3f70")
CYAN = ramp("f0ffff", "a4f0f8", "58ccec", "3490c4", "245c90")
ICE = ramp("ffffff", "d8f4ff", "a0d8f4", "68a8d8", "40709c")
VIOLET = ramp("f0d4ff", "c894f4", "9460d0", "643c9c", "402868")
NIGHT = ramp("a8a0e0", "7468b8", "4c4490", "342e6a", "221f48")
BROWN = ramp("e0b088", "b07c58", "80543e", "583830", "382426")
SOUP = ramp("ffd48c", "eca450", "c87838", "90502c", "5c3424")
GREENSOUP = ramp("dcec98", "a8c860", "78983c", "506c30", "344a28")
CLAY = ramp("e8a884", "c47c5c", "945444", "683a38", "44282c")
IRON = ramp("8c90a0", "666a7c", "484c5e", "323544", "22242f")
CLOTH = ramp("f4e0b8", "d8b484", "ac8458", "785840", "4c382e")
REDCLOTH = ramp("f0947c", "cc5c50", "983c44", "682c3a", "44202e")
FLAME = ramp("fffbd0", "ffe070", "ffa838", "ec6028", "b03030")
SILKR = ramp("ffffff", "f0ecf4", "d0c8e0", "a098bc", "706890")
WHITE = gen3.snap((255, 255, 255))


class Art:
    """Khung vẽ pixel nhỏ: mỗi hình khối tự đổ bóng theo nguồn sáng trên-trái."""

    def __init__(self, w: int, h: int) -> None:
        self.w, self.h = w, h
        self.rgb = np.zeros((h, w, 3), np.uint8)
        self.a = np.zeros((h, w), bool)

    def put(self, x: int, y: int, c) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = c
            self.a[y, x] = True

    def dots(self, pts, c) -> None:
        for x, y in pts:
            self.put(int(x), int(y), c)

    def _fill(self, mask, shade, pal, edge) -> None:
        """mask: bool HxW; shade: float 0 (sáng) .. 1 (tối)."""
        n = len(pal)
        idx = np.clip((shade * n).astype(int), 0, n - 1)
        ys, xs = np.nonzero(mask)
        for y, x in zip(ys, xs):
            self.rgb[y, x] = pal[idx[y, x]]
            self.a[y, x] = True
        if edge:
            pad = np.pad(mask, 1)
            for y, x in zip(ys, xs):
                # mép dưới-phải tối hẳn để các khối tách nhau
                if not pad[y + 2, x + 1] or not pad[y + 1, x + 2]:
                    self.rgb[y, x] = pal[-1]

    def _grid(self):
        return np.mgrid[0 : self.h, 0 : self.w].astype(float) + 0.5

    def ball(self, cx, cy, rx, ry, pal, noise=0.0, seed=0, bias=0.0, edge=True) -> None:
        yy, xx = self._grid()
        dx, dy = (xx - cx) / rx, (yy - cy) / ry
        r2 = dx * dx + dy * dy
        mask = r2 <= 1.0
        nz = np.sqrt(np.clip(1 - r2, 0, 1))
        lam = dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]
        shade = 0.5 - 0.52 * lam + bias
        if noise:
            shade = shade + noise * (self._noise(seed) - 0.5)
        self._fill(mask, shade, pal, edge)

    def _noise(self, seed):
        return np.array([[_hash(x, y, seed) for x in range(self.w)] for y in range(self.h)])

    def poly(self, pts, pal, shade=0.45, grad=(0.0, 0.0), noise=0.0, seed=0, edge=True) -> None:
        """Đa giác phẳng; `grad` = độ tối thêm theo (x, y) tính từ tâm, chia cho kích thước hình."""
        yy, xx = self._grid()
        mask = np.zeros((self.h, self.w), bool)
        n = len(pts)
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
            if y0 == y1:
                continue
            cond = (yy >= min(y0, y1)) & (yy < max(y0, y1))
            xi = x0 + (yy - y0) * (x1 - x0) / (y1 - y0)
            mask ^= cond & (xx < xi)
        px, py = [p[0] for p in pts], [p[1] for p in pts]
        bw, bh = max(1, max(px) - min(px)), max(1, max(py) - min(py))
        mx, my = (max(px) + min(px)) / 2, (max(py) + min(py)) / 2
        s = shade + grad[0] * (xx - mx) / bw + grad[1] * (yy - my) / bh
        if noise:
            s = s + noise * (self._noise(seed) - 0.5)
        self._fill(mask, s, pal, edge)

    def rect(self, x0, y0, x1, y1, pal, **kw) -> None:
        self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], pal, **kw)

    def stroke(self, p0, p1, w, pal, w1=None, noise=0.0, seed=0, edge=True) -> None:
        """Thanh tròn: sáng phía trên-trái, tối phía dưới-phải."""
        w1 = w if w1 is None else w1
        yy, xx = self._grid()
        (x0, y0), (x1, y1) = p0, p1
        vx, vy = x1 - x0, y1 - y0
        ln = math.hypot(vx, vy) or 1
        t = np.clip(((xx - x0) * vx + (yy - y0) * vy) / (ln * ln), 0, 1)
        ox, oy = xx - (x0 + t * vx), yy - (y0 + t * vy)
        half = (w + (w1 - w) * t) / 2
        d = np.hypot(ox, oy)
        mask = d <= half
        nx, ny = vy / ln, -vx / ln
        if nx * LIGHT[0] + ny * LIGHT[1] < 0:
            nx, ny = -nx, -ny
        side = (ox * nx + oy * ny) / np.maximum(half, 0.5)
        shade = 0.42 - 0.42 * side
        if noise:
            shade = shade + noise * (self._noise(seed) - 0.5)
        self._fill(mask, shade, pal, edge)

    def curve(self, pts, w, pal, w1=None, edge=False) -> None:
        n = len(pts) - 1
        w1 = w if w1 is None else w1
        for i in range(n):
            a, b = w + (w1 - w) * i / n, w + (w1 - w) * (i + 1) / n
            self.stroke(pts[i], pts[i + 1], a, pal, b, edge=edge)

    def shadow(self, cx, cy, rx, ry) -> None:
        """Bóng đổ đặc màu, chỉ dùng cho vật trên bản đồ."""
        yy, xx = self._grid()
        m = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
        m &= ~self.a
        self.rgb[m] = gen3.snap((38, 52, 46))
        self.a |= m

    def outline(self, c=OUTLINE) -> None:
        pad = np.pad(self.a, 1)
        near = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
        m = near & ~self.a
        self.rgb[m] = c
        self.a |= m

    def rim(self, amount=0.35) -> None:
        """Viền sáng mảnh ở mép trên-trái của khối."""
        pad = np.pad(self.a, 1)
        top = self.a & (~pad[:-2, 1:-1])
        ys, xs = np.nonzero(top)
        for y, x in zip(ys, xs):
            c = self.rgb[y, x].astype(float)
            self.rgb[y, x] = gen3.snap(tuple(int(v + (255 - v) * amount) for v in c))

    def glint(self, x, y, size=1, c=WHITE) -> None:
        self.put(x, y, c)
        for k in range(1, size + 1):
            self.dots([(x - k, y), (x + k, y), (x, y - k), (x, y + k)], c)

    def image(self) -> Image.Image:
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[..., :3] = self.rgb
        out[..., 3] = np.where(self.a, 255, 0)
        out[~self.a] = 0
        return Image.fromarray(out, "RGBA")


# ---------------------------------------------------------------- mảnh ghép dùng lại


def leaf(a: Art, x, y, dx, dy, w, pal, vein=True):
    """Lá nhọn từ gốc (x, y) vươn theo (dx, dy)."""
    ln = math.hypot(dx, dy)
    nx, ny = -dy / ln * w, dx / ln * w
    mx, my = x + dx * 0.45, y + dy * 0.45
    up = nx * LIGHT[0] + ny * LIGHT[1] > 0
    a.poly([(x, y), (mx + nx, my + ny), (x + dx, y + dy)], pal, shade=0.2 if up else 0.55, edge=False)
    a.poly([(x, y), (mx - nx, my - ny), (x + dx, y + dy)], pal, shade=0.55 if up else 0.2, edge=False)
    if vein:
        n = int(ln)
        for k in range(n):
            a.put(int(x + dx * k / n), int(y + dy * k / n), pal[3])


def shard(a: Art, x, base, h, w, pal, lean=0.0):
    """Tinh thể đứng, hai mặt sáng tối."""
    tip = (x + lean, base - h)
    sh = base - h + w * 0.9
    l, r = x - w / 2 + lean * 0.8, x + w / 2 + lean * 0.8
    a.poly([(x - w / 2, base), (l, sh), tip, (x + lean * 0.3, base)], pal, shade=0.15, grad=(0.1, 0.35), edge=False)
    a.poly([(x + lean * 0.3, base), tip, (r, sh), (x + w / 2, base)], pal, shade=0.6, grad=(0.1, 0.3), edge=False)
    n = int(h)
    for k in range(2, n - 1):
        a.put(int(x + lean * (0.3 + 0.7 * k / n)), int(base - k), pal[1])


def flame(a: Art, cx, base, h, w):
    a.poly([(cx - w / 2, base), (cx - w * 0.55, base - h * 0.35), (cx - w * 0.2, base - h * 0.6), (cx, base - h), (cx + w * 0.25, base - h * 0.55), (cx + w * 0.55, base - h * 0.3), (cx + w / 2, base)], FLAME[3:], shade=0.2, grad=(0.6, 0), edge=False)
    a.poly([(cx - w * 0.36, base), (cx - w * 0.34, base - h * 0.28), (cx, base - h * 0.7), (cx + w * 0.34, base - h * 0.25), (cx + w * 0.34, base)], FLAME[2:3], shade=0, edge=False)
    a.poly([(cx - w * 0.2, base), (cx - w * 0.16, base - h * 0.2), (cx, base - h * 0.45), (cx + w * 0.18, base - h * 0.18), (cx + w * 0.2, base)], FLAME[0:2], shade=0.5, grad=(0, -0.9), edge=False)


def bowl(a: Art, liquid, pal=CLAY, cy=17):
    """Bát tròn nhìn nghiêng, miệng bát ở y = cy."""
    a.poly([(4, cy), (28, cy), (25, cy + 7), (21, cy + 11), (11, cy + 11), (7, cy + 7)], pal, shade=0.45, grad=(0.6, 0.3), edge=False)
    a.ball(16, cy, 13, 4.6, pal, bias=-0.1, edge=False)
    a.ball(16, cy + 0.4, 11, 3.4, liquid, bias=-0.05, edge=False)
    a.rect(11, cy + 10, 21, cy + 12, pal, shade=0.75, edge=False)


def steam(a: Art, xs, top=2, c=None):
    c = c or gen3.snap((232, 228, 236))
    for i, x in enumerate(xs):
        for k in range(6):
            a.put(x + [0, 1, 1, 0, -1, -1][(k + i * 2) % 6], top + k, c)


def plate(a: Art, cy=24, pal=SILKR):
    a.ball(16, cy, 14, 4.8, pal, bias=0.05, edge=True)
    a.ball(16, cy - 0.6, 10.5, 3, pal, bias=0.2, edge=False)


def fish_shape(a: Art, cx, cy, ln, ht, pal, belly, flip=1):
    a.poly([(cx - flip * ln * 0.42, cy), (cx - flip * ln * 0.75, cy - ht * 0.75), (cx - flip * ln * 0.62, cy), (cx - flip * ln * 0.75, cy + ht * 0.75)], pal, shade=0.6, edge=False)
    a.ball(cx, cy, ln / 2, ht / 2, pal, edge=False)
    a.poly([(cx - ln * 0.1 * flip, cy - ht * 0.45), (cx + ln * 0.1 * flip, cy - ht * 0.85), (cx + ln * 0.22 * flip, cy - ht * 0.4)], pal, shade=0.7, edge=False)
    for k in range(int(ln * 0.7)):
        x = int(cx - ln * 0.32 + k)
        a.put(x, int(cy + ht * 0.28), belly)
    ex = int(cx + flip * ln * 0.32)
    a.put(ex, int(cy - 1), WHITE)
    a.put(ex + (1 if flip > 0 else -1), int(cy - 1), OUTLINE)
    for k in (-1, 0, 1):
        a.put(int(cx + flip * ln * 0.18), int(cy + k), pal[3])


# ---------------------------------------------------------------- điểm khai thác 48×48


def node_wood(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        a.ball(24, 38, 9, 6, BARK, noise=0.15, seed=1)
        a.rect(15, 32, 33, 39, BARK, shade=0.4, grad=(0.8, 0.1), noise=0.25, seed=2)
        for x0, x1 in ((13, 18), (29, 35)):
            a.stroke((24, 40), (x0 if x0 < 20 else x1, 42.5), 4, BARK, 2)
        a.ball(24, 32, 9, 4, CUT, edge=False, bias=-0.1)
        for r in (6, 3):
            for t in range(0, 360, 12):
                a.put(int(24 + r * math.cos(math.radians(t))), int(32 + r * 0.42 * math.sin(math.radians(t))), CUT[2])
        a.put(24, 32, WOOD[2])
        a.dots([(33, 41), (36, 42), (12, 42), (38, 40)], CUT[1])
        leaf(a, 31, 33, 5, -5, 2, LEAF)
    else:
        for tx, ty in ((14, 43), (33, 43), (24, 44)):
            a.stroke((24, 38), (tx, ty), 5, BARK, 2)
        a.stroke((24, 40), (23, 22), 9, BARK, 6.5, noise=0.28, seed=3)
        a.stroke((23, 24), (14, 12), 5, BARK, 2.5, noise=0.2, seed=4)
        a.stroke((23, 25), (31, 13), 5, BARK, 2.5, noise=0.2, seed=5)
        a.stroke((23, 22), (23, 7), 4, BARK, 1.8)
        a.stroke((16, 15), (9, 13), 2.6, BARK, 1.2)
        a.stroke((15, 13), (14, 5), 2.2, BARK, 1.2)
        a.stroke((29, 16), (38, 13), 2.6, BARK, 1.2)
        a.stroke((31, 14), (33, 6), 2.2, BARK, 1.2)
        a.stroke((23, 12), (27, 7), 2, BARK, 1.1)
        a.ball(22, 29, 2.2, 3, [BARK[4], OUTLINE], edge=False)
        for x, y in ((9, 13), (14, 5), (38, 13), (33, 6)):
            leaf(a, x, y, 3, -3, 1.4, GRASS, vein=False)
        a.stroke((31, 42), (43, 40), 5, WOOD, noise=0.2, seed=6)
        a.ball(31.5, 42, 2.3, 2.6, CUT, edge=False)
        a.put(31, 42, WOOD[2])
        a.stroke((34, 37), (42, 35.5), 4.4, WOOD, noise=0.2, seed=7)
        a.ball(34.2, 37, 2, 2.3, CUT, edge=False)
    ground_cut(a)
    a.outline()
    a.shadow(26, 43, 17, 4)
    return a


def rocks(a: Art, parts, pal, seed=0):
    for i, (cx, cy, rx, ry) in enumerate(parts):
        a.poly([(cx - rx, cy + ry * 0.6), (cx - rx * 0.8, cy - ry * 0.4), (cx - rx * 0.2, cy - ry), (cx + rx * 0.5, cy - ry * 0.8), (cx + rx, cy), (cx + rx * 0.8, cy + ry * 0.8), (cx - rx * 0.6, cy + ry)], pal, shade=0.5, grad=(0.55, 0.45), noise=0.16, seed=seed + i)
        # mặt trên bắt sáng
        a.poly([(cx - rx * 0.75, cy - ry * 0.3), (cx - rx * 0.2, cy - ry * 0.92), (cx + rx * 0.42, cy - ry * 0.74), (cx - rx * 0.05, cy - ry * 0.28)], pal, shade=0.08, grad=(0.25, 0.1), edge=False)
        for k in range(4):
            a.put(int(cx - rx * 0.05 + k), int(cy - ry * 0.2 + k * 1.6), pal[4])


def node_stone(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        rocks(a, [(17, 40, 5, 3.5), (29, 41, 6, 3), (24, 37, 4, 3), (36, 40, 3, 2.4), (11, 42, 3, 2)], STONE, 30)
    else:
        rocks(a, [(17, 31, 10, 11), (31, 33, 10, 9), (24, 38, 8, 6), (38, 40, 5, 4), (11, 41, 5, 3.4)], STONE, 40)
        a.dots([(14, 40), (15, 39), (16, 40), (30, 41), (31, 40)], LEAF[1])
        a.dots([(14, 41), (30, 42), (33, 42)], LEAF[2])
    ground_cut(a)
    a.outline()
    a.shadow(26, 43, 18, 4)
    return a


def node_ore(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        rocks(a, [(18, 37, 8, 6), (31, 39, 7, 4.5), (24, 40, 5, 4)], DARKROCK, 50)
        for x, y in ((18, 36), (30, 39), (24, 40)):
            a.dots([(x, y), (x + 1, y + 1), (x - 1, y + 1)], OUTLINE)
    else:
        rocks(a, [(18, 29, 11, 14), (32, 33, 9, 10), (24, 38, 8, 6)], DARKROCK, 60)
        veins = [[(12, 25), (15, 28), (14, 33), (18, 36)], [(18, 18), (20, 23), (24, 25)], [(29, 28), (33, 31), (31, 36), (35, 38)], [(22, 36), (26, 38)]]
        for v in veins:
            a.curve(v, 2.6, ORE, 2.0)
        for x, y in ((14, 28), (20, 23), (33, 31), (25, 38), (16, 35)):
            a.ball(x + 0.5, y + 0.5, 2.2, 2.2, GOLD, edge=False)
            a.put(x, y, GOLD[0])
        a.glint(20, 21, 1)
    ground_cut(a)
    a.outline()
    a.shadow(26, 43, 17, 4)
    return a


def node_herb(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        for x, h, l in ((18, 7, -2), (23, 8, 0), (28, 6, 2), (32, 5, 2)):
            a.stroke((x, 43), (x + l, 43 - h), 2, LEAF[2:], 1.6)
            a.put(int(x + l), 43 - h, CREAM[0])
        leaf(a, 22, 43, -8, -3, 2, LEAF)
        leaf(a, 27, 43, 8, -2, 2, LEAF)
    else:
        for dx, dy, w in ((-14, -4, 3), (14, -5, 3), (-12, -11, 3.2), (12, -12, 3.2), (-6, -16, 3.2), (7, -17, 3.2)):
            leaf(a, 24, 43, dx, dy, w, TEAL)
        for dx, dy, w in ((-9, -3, 2.4), (9, -3, 2.4), (-5, -8, 2.6), (5, -8, 2.6)):
            leaf(a, 24, 43, dx, dy, w, LEAF)
        for x, top in ((19, 14), (25, 9), (31, 15)):
            a.stroke((24, 36), (x, top + 3), 1.6, TEAL[1:], 1.4, edge=False)
            for k, (ox, oy) in enumerate(((0, -3), (-3, 0), (3, 0), (-2, 3), (2, 3))):
                a.ball(x + ox + 0.5, top + oy + 0.5, 2.1, 2.1, SILKR, edge=False)
            a.ball(x + 0.5, top + 0.5, 1.6, 1.6, YELLOW, edge=False)
    ground_cut(a)
    a.outline()
    a.shadow(25, 43, 13, 3)
    return a


def bush(a: Art, pal, seed):
    for cx, cy, r in ((14, 34, 8), (34, 34, 8), (24, 28, 10), (19, 38, 7), (30, 38, 7), (24, 37, 7)):
        a.ball(cx, cy, r, r * 0.88, pal, noise=0.28, seed=seed + int(cx), bias=0.14)


def node_berry(empty: bool) -> Art:
    a = Art(48, 48)
    bush(a, LEAF, 80)
    for x, y in ((11, 31), (17, 26), (28, 22), (36, 31), (22, 33), (31, 37), (16, 39), (25, 41)):
        leaf(a, x, y, 3, -2, 1.4, LEAF[:4] + [LEAF[3]], vein=False)
    if not empty:
        for x, y in ((14, 30), (20, 23), (27, 27), (34, 30), (23, 35), (30, 34), (17, 37), (36, 37), (28, 41), (12, 36)):
            a.ball(x + 0.5, y + 0.5, 2.6, 2.6, RED)
            a.put(x - 1, y - 1, WHITE)
    else:
        for x, y in ((14, 30), (27, 27), (30, 34), (17, 37)):
            a.put(x, y, BROWN[2])
            a.put(x, y - 1, LEAF[4])
    ground_cut(a)
    a.outline()
    a.shadow(26, 43, 17, 4)
    return a


def shroom(a: Art, x, base, h, capw, caph, pal, spots=True):
    a.stroke((x, base), (x, base - h), capw * 0.42, CREAM, capw * 0.34)
    cy = base - h
    a.ball(x, cy + 1, capw / 2, caph * 0.45, CREAM[2:], edge=False)
    yy, xx = a._grid()
    dx, dy = (xx - x) / (capw / 2), (yy - cy) / caph
    mask = (dx * dx + dy * dy <= 1) & (yy <= cy + 0.6)
    nz = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0, 1))
    a._fill(mask, 0.6 - 0.5 * (dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]), pal, False)
    for k in range(int(capw)):
        a.put(int(x - capw / 2 + k + 0.5), int(cy), pal[3])
    if spots:
        for ox, oy in ((-0.22, -0.55), (0.2, -0.3), (-0.02, -0.82), (0.3, -0.62), (-0.36, -0.22)):
            sx, sy = int(x + ox * capw), int(cy + oy * caph)
            a.dots([(sx, sy), (sx + 1, sy)], CREAM[0])
            if capw >= 12:
                a.dots([(sx, sy + 1), (sx + 1, sy + 1)], CREAM[1])


def node_mushroom(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        for x, h in ((16, 4), (24, 5), (32, 3)):
            a.stroke((x, 43), (x, 43 - h), 3.6, CREAM, 3)
            a.dots([(x - 1, 42 - h), (x, 42 - h)], CREAM[3])
        shroom(a, 38, 43, 3, 5, 3, BROWN, False)
        a.dots([(12, 43), (13, 42), (27, 43), (28, 42), (20, 43)], LEAF[1])
    else:
        shroom(a, 14, 42, 9, 13, 8, ORANGE)
        shroom(a, 34, 42, 8, 12, 7, ORANGE)
        shroom(a, 24, 44, 17, 20, 12, RED)
        shroom(a, 39, 44, 4, 6, 4, ORANGE, False)
        shroom(a, 9, 44, 4, 6, 4, RED, False)
        a.dots([(18, 43), (19, 42), (29, 43), (30, 42), (33, 44), (17, 44)], LEAF[1])
    ground_cut(a)
    a.outline()
    a.shadow(25, 43, 16, 3)
    return a


def node_fiber(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        for i in range(11):
            x = 12 + i * 2.4
            a.stroke((x, 43), (x + (_hash(i, 1, 9) - 0.5) * 3, 38 - _hash(i, 2, 9) * 3), 1.7, GRASS[1:], 1.4, edge=False)
        a.stroke((31, 41), (41, 39), 3, GRASS, edge=True)
        a.stroke((35, 41.6), (35.5, 38), 1.5, BROWN)
    else:
        for i in range(19):
            k = (i - 9) / 9
            x = 24 + k * 7
            tx, top = 24 + k * 18 + (_hash(i, 3, 5) - 0.5) * 3, 12 + abs(k) * 14 + _hash(i, 4, 5) * 5
            mid = ((x + tx) / 2 - k * 1.5, (43 + top) / 2 - 2)
            a.curve([(x, 43), mid, (tx, top)], 2.2, (GRASS if i % 3 else LEAF), 1.4)
            if i % 2 == 0:
                a.ball(tx, top - 1.5, 1.8, 3, CREAM, edge=False)
    ground_cut(a)
    a.outline()
    a.shadow(25, 43, 15, 3)
    return a


def ground_cut(a: Art) -> None:
    """Không cho nét nào chọc xuống dưới mặt đất."""
    a.a[44:] = False


def ripple(a: Art, cx, cy, rx, ry, c, gap=0.0):
    for t in range(0, 360, 3):
        if gap and (t % 90) < gap:
            continue
        a.put(int(cx + rx * math.cos(math.radians(t))), int(cy + ry * math.sin(math.radians(t))), c)


def node_fish(empty: bool) -> Art:
    a = Art(48, 48)
    if empty:
        ripple(a, 24, 36, 11, 4.5, BLUE[1], 30)
        ripple(a, 24, 36, 5, 2, BLUE[0], 40)
        return a
    a.ball(24, 36, 18, 8, BLUE[1:4], bias=0.12, edge=False)
    ripple(a, 24, 36, 17, 7, BLUE[0], 24)
    ripple(a, 24, 36, 11, 4.4, ICE[1], 34)
    # bóng cá dưới nước
    for x, y, f in ((13, 38, 1), (35, 37, -1)):
        a.ball(x, y, 4, 1.6, BLUE[4:], edge=False)
        a.dots([(x - 5 * f, y - 1), (x - 5 * f, y), (x - 6 * f, y - 2), (x - 6 * f, y + 1)], BLUE[4])
    # cá quẫy lên khỏi mặt nước
    b = Art(48, 48)
    b.curve([(12, 27), (16, 20), (23, 16), (31, 18), (36, 24)], 4, BLUE, 9)
    b.curve([(15, 24), (19, 20), (25, 18), (32, 22), (35, 26)], 2, ICE, 4)
    b.poly([(13, 26), (6, 22), (9, 28), (7, 34), (14, 30)], BLUE, shade=0.5, grad=(0.4, 0.3), edge=False)
    b.poly([(19, 16), (21, 8), (27, 12), (30, 15)], BLUE, shade=0.35, grad=(0.5, 0.2), edge=False)
    b.poly([(22, 22), (21, 28), (26, 23)], BLUE, shade=0.55, edge=False)
    b.ball(35, 23, 4.6, 4.4, BLUE, edge=False)
    b.dots([(36, 21), (37, 21), (36, 22)], WHITE)
    b.put(37, 22, OUTLINE)
    b.dots([(31, 19), (32, 20), (32, 21), (31, 22), (30, 23)], BLUE[3])
    b.dots([(23, 8 + 4), (24, 13), (22, 11)], BLUE[3])
    b.dots([(38, 25), (37, 26)], BLUE[4])
    b.dots([(19, 18), (22, 16), (26, 15)], BLUE[0])
    b.outline()
    merge(a, b)
    a.dots([(4, 30), (6, 37), (11, 31), (17, 31), (40, 30), (43, 33), (39, 34), (33, 31), (41, 26), (3, 25)], ICE[0])
    a.dots([(5, 31), (12, 33), (18, 33), (36, 31), (41, 32), (14, 35), (34, 33), (28, 31)], ICE[1])
    return a


def node_crystal(empty: bool) -> Art:
    a = Art(48, 48)
    rocks(a, [(16, 41, 7, 3.2), (31, 41, 8, 3.2)], DARKROCK, 90)
    if empty:
        for x, h, w in ((17, 6, 5), (24, 8, 6), (31, 5, 5)):
            a.poly([(x - w / 2, 41), (x - w / 2, 41 - h * 0.6), (x, 41 - h), (x + w / 2, 41 - h * 0.4), (x + w / 2, 41)], CYAN, shade=0.55, grad=(0.5, 0.2))
        a.dots([(11, 42), (37, 42), (28, 43)], CYAN[1])
    else:
        shard(a, 13, 41, 17, 7, VIOLET, -4)
        shard(a, 35, 41, 18, 7, VIOLET, 4)
        shard(a, 29, 42, 24, 8, CYAN, 3)
        shard(a, 19, 42, 22, 7, CYAN, -2)
        shard(a, 24, 43, 34, 10, CYAN, 0)
        shard(a, 31, 43, 11, 5, VIOLET, 2)
        shard(a, 17, 43, 10, 5, VIOLET, -2)
        a.glint(22, 16, 2)
        a.glint(31, 24, 1)
    ground_cut(a)
    a.outline()
    a.shadow(25, 43, 16, 3)
    return a


def node_relic(empty: bool) -> Art:
    a = Art(48, 48)
    a.poly([(10, 43), (13, 38), (35, 38), (38, 43)], STONE, shade=0.6, grad=(0.5, 0.2), noise=0.15, seed=3)
    a.rect(16, 28, 32, 39, STONE, shade=0.5, grad=(0.8, 0.2), noise=0.18, seed=4)
    a.poly([(13, 28), (16, 24), (32, 24), (35, 28)], STONE, shade=0.12, grad=(0.3, 0))
    a.rect(13, 28, 35, 30, STONE, shade=0.6, grad=(0.6, 0))
    for x, y in ((20, 32), (24, 34), (28, 32), (22, 36), (26, 36)):
        a.put(x, y, STONE[4])
    a.dots([(14, 38), (15, 39), (34, 39), (33, 38), (16, 40)], LEAF[1])
    a.dots([(14, 39), (34, 40), (15, 40)], LEAF[2])
    if empty:
        a.ball(24, 26, 4, 1.3, STONE[3:], edge=False)
        a.dots([(19, 29), (20, 30), (20, 31)], STONE[4])
    else:
        a.poly([(24, 5), (31, 13), (24, 22), (17, 13)], GOLD, shade=0.35, grad=(0.5, 0.3), edge=False)
        a.poly([(24, 8), (24, 19), (19, 13)], CYAN, shade=0.1, grad=(0, 0.3), edge=False)
        a.poly([(24, 8), (29, 13), (24, 19)], CYAN, shade=0.5, grad=(0, 0.3), edge=False)
        a.glint(21, 11, 1)
        a.ball(24, 25, 4, 1.4, GOLD, edge=False)
    a.outline()
    if not empty:
        a.dots([(12, 9), (36, 8), (34, 18), (13, 18)], GOLD[0])
        a.dots([(12, 8), (12, 10), (11, 9), (13, 9), (36, 7), (36, 9), (35, 8), (37, 8)], GOLD[1])
    a.shadow(25, 43, 17, 3)
    return a


NODES = {
    "wood": node_wood, "stone": node_stone, "ore": node_ore, "herb": node_herb, "berry": node_berry,
    "mushroom": node_mushroom, "fiber": node_fiber, "fish": node_fish, "crystal": node_crystal, "relic": node_relic,
}

# ---------------------------------------------------------------- icon 32×32


def icon(fn):
    a = Art(32, 32)
    fn(a)
    a.outline()
    return a


def i_wood(a):
    for p0, p1, s in (((6, 23), (25, 17), 1), ((7, 27), (27, 24), 2), ((8, 16), (24, 11), 3)):
        a.stroke(p0, p1, 6, WOOD, noise=0.3, seed=s)
        a.ball(p0[0], p0[1], 2.8, 3.2, CUT, edge=False)
        a.put(int(p0[0]), int(p0[1]), WOOD[2])
    a.dots([(17, 20), (18, 20), (19, 25), (16, 13)], WOOD[3])


def i_stone(a):
    rocks(a, [(13, 17, 9, 9), (22, 21, 7, 6)], STONE, 5)


def i_ore(a):
    rocks(a, [(16, 17, 12, 11)], DARKROCK, 7)
    for x, y, r in ((11, 14, 2.6), (19, 11, 2.2), (20, 20, 3), (13, 22, 2.2)):
        a.ball(x, y, r, r, ORE, edge=False)
        a.put(int(x) - 1, int(y) - 1, GOLD[0])


def i_herb(a):
    a.stroke((16, 29), (16, 8), 1.8, LEAF[2:], edge=False)
    for y, d in ((25, 9), (19, 9), (13, 7)):
        leaf(a, 16, y, -d, -5, 2.8, TEAL)
        leaf(a, 16, y - 1, d, -5, 2.8, LEAF)
    leaf(a, 16, 11, 0, -9, 2.4, LEAF)


def i_berry(a):
    leaf(a, 16, 9, 9, -5, 3, LEAF)
    leaf(a, 16, 9, -7, -4, 2.6, LEAF)
    a.stroke((16, 9), (11, 16), 1.4, BROWN, edge=False)
    a.stroke((16, 9), (21, 15), 1.4, BROWN, edge=False)
    a.stroke((16, 9), (16, 20), 1.4, BROWN, edge=False)
    for x, y in ((10, 18), (22, 17), (16, 24)):
        a.ball(x, y, 5.2, 5.2, RED)
        a.dots([(x - 2, y - 3), (x - 3, y - 2)], WHITE)


def i_mushroom(a):
    shroom(a, 22, 28, 8, 12, 7, ORANGE)
    shroom(a, 13, 29, 13, 20, 12, RED)


def i_fiber(a):
    for i in range(9):
        k = (i - 4) / 4
        a.curve([(16 + k * 3, 29), (16 + k * 2, 19), (16 + k * 11, 5 + abs(k) * 4)], 2.4, GRASS if i % 2 else LEAF, 1.6)
    a.stroke((11, 19), (21, 18), 3.4, BROWN)
    a.stroke((12, 18.5), (20, 17.5), 1, CREAM, edge=False)


def i_fish(a):
    fish_shape(a, 17, 16, 21, 12, BLUE, ICE[0])


def i_crystal(a):
    shard(a, 10, 28, 15, 6, VIOLET, -3)
    shard(a, 23, 28, 16, 6, VIOLET, 3)
    shard(a, 16, 29, 26, 9, CYAN, 0)
    a.glint(14, 9, 1)


def i_resin(a):
    a.poly([(16, 4), (22, 15), (24, 21), (21, 27), (16, 29), (11, 27), (8, 21), (10, 15)], ORANGE, shade=0.35, grad=(0.6, 0.35), edge=False)
    a.ball(16, 21, 6, 6, YELLOW, bias=0.12, edge=False)
    a.dots([(12, 18), (12, 19), (13, 17), (12, 20)], WHITE)
    a.dots([(18, 23), (19, 22)], ORANGE[3])


def i_flint(a):
    a.poly([(7, 24), (9, 11), (17, 5), (25, 10), (26, 20), (18, 28)], DARKROCK, shade=0.5, grad=(0.6, 0.3))
    a.poly([(9, 12), (17, 6), (19, 14), (12, 18)], STONE, shade=0.25, edge=False)
    a.poly([(19, 14), (25, 11), (25, 19), (21, 21)], DARKROCK, shade=0.4, edge=False)
    a.dots([(27, 6), (29, 4), (28, 9)], YELLOW[1])
    a.dots([(28, 5), (27, 8)], ORANGE[1])


def i_silver(a):
    for x, y in ((3, 17), (14, 17), (8, 8)):
        a.poly([(x, y + 10), (x + 3, y + 3), (x + 13, y + 3), (x + 16, y + 10)], METAL, shade=0.45, grad=(0.5, 0.2))
        a.poly([(x + 3, y + 4), (x + 5, y), (x + 11, y), (x + 13, y + 4)], METAL, shade=0.1, grad=(0.2, 0), edge=False)
        a.dots([(x + 4, y + 6), (x + 5, y + 6), (x + 6, y + 6)], WHITE)
    a.glint(22, 6, 1)


def i_moonleaf(a):
    leaf(a, 8, 27, 17, -20, 7, TEAL)
    a.ball(19, 13, 4.6, 4.6, YELLOW, edge=False)
    a.ball(21, 12, 3.6, 3.6, TEAL[1:2], edge=False)


def i_honey(a):
    a.poly([(9, 12), (23, 12), (26, 18), (24, 27), (8, 27), (6, 18)], YELLOW, shade=0.35, grad=(0.7, 0.4), edge=False)
    a.rect(9, 8, 23, 12, CLOTH, shade=0.35, grad=(0.6, 0.2))
    a.stroke((9, 12), (23, 12), 1.6, REDCLOTH, edge=False)
    a.dots([(9, 17), (9, 18), (9, 19), (10, 16)], WHITE)
    a.poly([(13, 18), (19, 18), (21, 21), (19, 24), (13, 24), (11, 21)], ORANGE, shade=0.3, edge=False)
    a.poly([(14, 19), (18, 19), (19, 21), (18, 23), (14, 23), (13, 21)], YELLOW, shade=0.2, edge=False)


def i_glowcap(a):
    shroom(a, 16, 29, 13, 22, 14, CYAN)
    shroom(a, 25, 29, 5, 8, 5, TEAL, False)
    a.dots([(5, 8), (27, 7), (8, 4)], CYAN[1])


def i_silk(a):
    a.ball(16, 17, 11, 9.5, SILKR)
    for k in range(-3, 4):
        for t in range(22):
            x = 6 + t
            y = 17 + k * 2.6 + math.sin(t / 22 * math.pi) * (-2.2)
            if ((x - 16) / 10.5) ** 2 + ((y - 17) / 9) ** 2 < 0.9:
                a.put(int(x), int(y), SILKR[2] if k < 1 else SILKR[3])
    a.curve([(26, 20), (28, 24), (24, 28)], 1.6, SILKR, 1.2)


def i_pearl(a):
    a.poly([(4, 18), (10, 25), (16, 27), (22, 25), (28, 18)], PINK, shade=0.5, grad=(0.5, 0.2))
    a.poly([(4, 17), (8, 8), (16, 5), (24, 8), (28, 17)], PINK, shade=0.3, grad=(0.4, 0.1))
    for x in (9, 13, 16, 19, 23):
        a.stroke((16, 18), (x, 8), 1, PINK[2:3], edge=False)
    a.ball(16, 18, 5.4, 5.4, SILKR)
    a.dots([(14, 15), (13, 16)], WHITE)


def i_stardust(a):
    a.poly([(11, 14), (21, 14), (25, 22), (22, 28), (10, 28), (7, 22)], NIGHT, shade=0.4, grad=(0.6, 0.3))
    a.rect(12, 10, 20, 14, CLOTH, shade=0.4, grad=(0.6, 0))
    a.stroke((11, 14), (21, 14), 1.8, GOLD, edge=False)
    for x, y, s in ((16, 5, 2), (8, 9, 1), (25, 10, 1)):
        a.glint(x, y, s, YELLOW[1])
        a.put(x, y, WHITE)
    a.dots([(13, 20), (18, 18), (20, 23), (15, 25)], YELLOW[0])


def i_windseed(a):
    a.ball(16, 18, 6, 8, TEAL)
    a.curve([(16, 11), (12, 6), (6, 6), (5, 11), (9, 13)], 2.2, LEAF, 1.2)
    a.curve([(17, 11), (22, 5), (28, 8), (27, 14), (23, 14)], 2.2, TEAL, 1.2)
    a.dots([(13, 14), (13, 15), (14, 13)], WHITE)
    a.curve([(7, 26), (14, 29), (24, 27)], 1.4, TEAL[:2], 1)


def i_everice(a):
    a.poly([(8, 11), (17, 5), (26, 10), (25, 23), (15, 28), (7, 22)], ICE, shade=0.45, grad=(0.5, 0.4))
    a.poly([(8, 11), (17, 6), (25, 10), (16, 15)], ICE, shade=0.0, edge=False)
    a.poly([(8, 12), (16, 16), (15, 27), (8, 22)], ICE, shade=0.4, grad=(0.1, 0.3), edge=False)
    a.glint(12, 18, 1)
    a.dots([(20, 18), (21, 19), (20, 20), (22, 22), (19, 23)], ICE[0])


def i_sunamber(a):
    a.poly([(16, 4), (26, 12), (23, 25), (16, 29), (9, 25), (6, 12)], YELLOW, shade=0.4, grad=(0.6, 0.4), edge=False)
    a.poly([(16, 5), (21, 12), (16, 16), (11, 12)], YELLOW, shade=0.0, edge=False)
    a.ball(16, 19, 4, 4, ORANGE, edge=False)
    a.glint(16, 19, 2, YELLOW[0])


def i_coralheart(a):
    for pts in ([(16, 28), (16, 18), (10, 10)], [(16, 20), (22, 11)], [(13, 15), (7, 15)], [(19, 16), (25, 17)], [(16, 18), (16, 7)]):
        a.curve(pts, 5, PINK, 3.4)
    for x, y in ((10, 9), (22, 10), (7, 15), (25, 17), (16, 6)):
        a.ball(x, y, 2.4, 2.4, PINK, edge=False)
    a.ball(16, 20, 4, 4, RED)
    a.put(15, 18, WHITE)


def i_emberstone(a):
    rocks(a, [(16, 18, 12, 10)], DARKROCK, 11)
    for v in ([(8, 17), (13, 19), (12, 24)], [(13, 12), (17, 16), (23, 15)], [(17, 16), (19, 22), (24, 23)]):
        a.curve(v, 2.6, FLAME[1:4], 1.8)
    a.dots([(13, 19), (17, 16), (19, 21)], FLAME[0])
    a.dots([(9, 5), (21, 4), (25, 8)], FLAME[2])


def i_nightsilk(a):
    a.poly([(5, 9), (14, 6), (26, 10), (28, 18), (20, 27), (9, 24), (4, 16)], NIGHT, shade=0.4, grad=(0.6, 0.4))
    a.curve([(6, 12), (14, 14), (26, 11)], 1.6, NIGHT[:2], 1.2)
    a.curve([(6, 18), (15, 20), (26, 16)], 1.6, NIGHT[:2], 1.2)
    a.glint(11, 9, 1, SILKR[1])
    a.dots([(20, 19), (14, 23), (23, 13)], SILKR[0])


def i_auroraglass(a):
    a.poly([(10, 27), (7, 14), (15, 4), (20, 16), (17, 28)], TEAL, shade=0.2, grad=(0.5, 0.4))
    a.poly([(18, 28), (21, 15), (25, 9), (27, 20), (23, 28)], PINK, shade=0.25, grad=(0.4, 0.4))
    a.poly([(10, 24), (9, 15), (14, 8), (15, 18)], VIOLET, shade=0.2, grad=(0.2, 0.4), edge=False)
    a.glint(13, 12, 1)
    a.glint(24, 17, 1)


def i_ember(a):
    flame(a, 16, 28, 25, 18)
    a.dots([(7, 8), (25, 7), (23, 3)], FLAME[2])


# --- món ăn


def d_berry_porridge(a):
    bowl(a, CREAM)
    for x, y in ((11, 16), (16, 18), (21, 16), (17, 15)):
        a.ball(x, y, 2.2, 1.9, RED)
        a.put(x - 1, y - 1, WHITE)
    steam(a, (11, 20))


def d_grilled_fish(a):
    a.stroke((4, 25), (28, 8), 1.8, WOOD)
    b = Art(32, 32)
    fish_shape(b, 16, 17, 20, 11, SOUP, CREAM[0])
    for x in (11, 14, 17):
        b.stroke((x, 13), (x + 2, 20), 1.3, [SOUP[4]], edge=False)
    b.outline()
    merge(a, b)
    steam(a, (9, 23), 2)


def d_mushroom_soup(a):
    bowl(a, SOUP, BROWN)
    shroom(a, 12, 19, 2, 8, 4, ORANGE, False)
    shroom(a, 20, 18, 2, 7, 4, BROWN, False)
    a.dots([(15, 17), (17, 19), (23, 18), (9, 18)], LEAF[1])
    steam(a, (10, 22))


def d_herb_tea(a):
    a.ball(24, 18, 4.5, 5, SILKR, edge=False)
    a.ball(24, 18, 2.4, 3, [OUTLINE], edge=False)
    a.poly([(6, 12), (23, 12), (22, 24), (19, 28), (10, 28), (7, 24)], SILKR, shade=0.35, grad=(0.7, 0.2), edge=False)
    a.ball(14.5, 12, 8.6, 3, SILKR, edge=False)
    a.ball(14.5, 12.4, 7, 2, GREENSOUP, edge=False)
    leaf(a, 12, 13, 6, -2, 1.6, LEAF)
    steam(a, (11, 18), 2)


def d_honey_cake(a):
    a.poly([(5, 19), (18, 13), (28, 19), (15, 25)], ORANGE, shade=0.1, edge=False)
    a.poly([(5, 19), (15, 25), (15, 30), (5, 24)], CREAM, shade=0.4, grad=(0.1, 0.2), edge=False)
    a.poly([(15, 25), (28, 19), (28, 24), (15, 30)], BROWN, shade=0.3, grad=(0.4, 0.2), edge=False)
    for k in range(13):
        a.put(15 + k, int(27 - k * 0.46), CREAM[0])
    a.poly([(8, 19), (18, 14), (25, 19), (21, 21), (20, 24), (17, 21), (13, 23)], YELLOW, shade=0.25, grad=(0.3, 0.2), edge=False)
    a.ball(17, 15, 3, 2.8, RED)
    a.put(16, 13, WHITE)


def d_fisher_stew(a):
    a.poly([(5, 15), (27, 15), (25, 26), (21, 29), (11, 29), (7, 26)], IRON, shade=0.4, grad=(0.7, 0.3), edge=False)
    a.ball(16, 15, 12, 4, IRON, edge=False)
    a.ball(16, 15.4, 10, 2.9, SOUP, edge=False)
    a.ball(12, 15, 3, 1.7, METAL, edge=False)
    a.ball(20, 16, 2.4, 1.5, ORANGE, edge=False)
    a.dots([(16, 14), (17, 14), (15, 17), (22, 15)], LEAF[1])
    for x in (3, 28):
        a.ball(x + 0.5, 18, 2, 2.4, IRON, edge=False)
    steam(a, (11, 16, 21), 3)


def d_smoked_fish(a):
    a.stroke((5, 7), (27, 7), 2.4, WOOD)
    for x, s in ((9, 1), (16, 2), (23, 3)):
        a.stroke((x, 8), (x, 12), 1, CLOTH, edge=False)
        a.ball(x, 18, 3.2, 7, BROWN, noise=0.25, seed=s, edge=False)
        a.poly([(x - 3, 28), (x, 23), (x + 3, 28)], BROWN, shade=0.5, edge=False)
        a.dots([(x - 1, 14)], WHITE)
        a.dots([(x - 1, 18), (x, 20), (x - 1, 22)], BROWN[3])


def d_bitter_broth(a):
    bowl(a, GREENSOUP, STONE)
    leaf(a, 9, 18, 7, -2, 1.8, TEAL)
    leaf(a, 22, 18, -6, 1, 1.6, LEAF)
    a.dots([(16, 16), (13, 19), (21, 16)], GREENSOUP[0])
    steam(a, (12, 20))


def d_moon_congee(a):
    bowl(a, SILKR, NIGHT)
    a.ball(16, 17, 4.6, 2.2, YELLOW, edge=False)
    a.ball(18, 16.6, 3.4, 1.6, SILKR[1:2], edge=False)
    leaf(a, 8, 18, 5, -1, 1.4, TEAL)
    a.dots([(22, 18), (24, 17), (12, 15)], TEAL[1])
    steam(a, (10, 22))


def d_glow_skewer(a):
    for x0, x1, p in ((6, 22, 0), (12, 28, 1)):
        a.stroke((x0, 29 - p), (x1, 5 + p * 2), 1.5, WOOD)
    for i, (x, y) in enumerate(((9, 23), (13, 17), (17, 11), (16, 24), (20, 18), (24, 13))):
        pal = CYAN if i % 2 == 0 else TEAL
        a.ball(x, y, 3.6, 3.2, pal)
        a.put(x - 1, y - 2, WHITE)


def d_pearl_chowder(a):
    bowl(a, CREAM, BLUE)
    for x, y in ((11, 17), (20, 16), (16, 18)):
        a.ball(x, y, 2.3, 2, SILKR)
        a.put(x - 1, y - 1, WHITE)
    a.poly([(21, 15), (27, 8), (28, 13)], ORANGE, shade=0.3, edge=False)
    a.dots([(14, 15), (18, 19), (24, 18)], LEAF[1])
    steam(a, (10, 17))


def d_crystal_jelly(a):
    plate(a, 25)
    a.poly([(9, 24), (11, 11), (21, 11), (23, 24)], CYAN, shade=0.3, grad=(0.5, 0.35), edge=False)
    a.ball(16, 11, 5.2, 2.2, CYAN, bias=-0.15, edge=False)
    a.dots([(12, 14), (12, 15), (12, 16), (11, 18)], WHITE)
    a.ball(17, 18, 2, 2, RED, edge=False)
    a.ball(14, 21, 1.6, 1.6, RED, edge=False)
    a.ball(16, 8, 2.6, 2.4, RED)
    a.put(15, 7, WHITE)


def d_star_dumpling(a):
    plate(a, 25)
    for x, y in ((10, 20), (22, 20), (16, 16)):
        a.ball(x, y, 6, 4.6, CREAM)
        for k in (-3, -1, 1, 3):
            a.dots([(x + k, y - 3), (x + k, y - 2)], CREAM[2])
        a.put(x, y - 4, CREAM[3])
    a.glint(16, 7, 2, YELLOW[1])
    a.put(16, 7, WHITE)
    a.glint(7, 12, 1, YELLOW[1])
    a.glint(26, 11, 1, YELLOW[1])


def d_meadow_hotpot(a):
    a.poly([(4, 14), (28, 14), (26, 23), (21, 27), (11, 27), (6, 23)], CLAY, shade=0.4, grad=(0.7, 0.3), edge=False)
    a.ball(16, 14, 12.6, 4.4, CLAY, edge=False)
    a.ball(16, 14.4, 10.6, 3.2, GREENSOUP, edge=False)
    leaf(a, 8, 15, 7, -3, 1.8, LEAF)
    leaf(a, 24, 15, -6, -3, 1.8, TEAL)
    a.ball(16, 14, 2.2, 1.8, RED, edge=False)
    a.ball(12, 16, 1.8, 1.4, ORANGE, edge=False)
    a.ball(21, 16, 1.8, 1.4, YELLOW, edge=False)
    flame(a, 16, 31, 5, 9)
    steam(a, (10, 16, 22), 2)


def d_ember_roast(a):
    a.ball(16, 24, 13, 5, DARKROCK)
    for v in ([(6, 24), (12, 26), (18, 24)], [(18, 26), (25, 24)]):
        a.curve(v, 1.8, FLAME[1:4], 1.4)
    b = Art(32, 32)
    fish_shape(b, 16, 16, 20, 12, ORANGE, YELLOW[0])
    for x in (11, 14, 18):
        b.stroke((x, 12), (x + 2, 19), 1.3, [ORANGE[4]], edge=False)
    b.outline()
    merge(a, b)
    a.dots([(5, 7), (27, 8), (24, 4)], FLAME[2])
    steam(a, (12, 20), 2)


def d_homefire_feast(a):
    a.poly([(2, 22), (30, 22), (28, 29), (4, 29)], WOOD, shade=0.5, grad=(0.5, 0.3), noise=0.2, seed=4)
    a.ball(16, 21, 14, 4, WOOD, bias=-0.1, edge=False)
    a.ball(9, 18, 5, 3.6, CLAY, edge=False)
    a.ball(9, 16.6, 4, 1.8, SOUP, edge=False)
    a.ball(23, 18, 5, 3.4, SILKR, edge=False)
    a.ball(23, 16.6, 4, 1.8, RED, edge=False)
    a.ball(16, 20, 4.5, 2.4, CREAM, edge=False)
    flame(a, 16, 18, 16, 9)
    steam(a, (6, 25), 6)


# --- dụng cụ, đồ nhanh


def t_axe(a):
    a.stroke((8, 28), (21, 7), 3, WOOD)
    a.poly([(17, 5), (26, 3), (30, 11), (27, 17), (21, 12)], METAL, shade=0.35, grad=(0.6, 0.2), edge=False)
    a.curve([(26, 3), (30, 10), (27, 17)], 1.4, METAL[:1], edge=False)
    a.stroke((17, 12), (21, 14), 2, CLOTH, edge=False)


def t_pick(a):
    a.stroke((9, 28), (19, 9), 3, WOOD)
    a.curve([(4, 14), (11, 7), (19, 5), (28, 9)], 4.2, METAL, 3)
    a.dots([(5, 14), (4, 15), (28, 10), (29, 11)], METAL[2])
    a.stroke((17, 10), (21, 11), 2.4, CLOTH, edge=False)


def t_sickle(a):
    a.poly([(11, 19), (8, 12), (10, 6), (16, 2), (23, 3), (29, 9), (30, 15), (26, 11), (21, 8), (16, 8), (13, 12), (14, 18)], METAL, shade=0.4, grad=(0.5, 0.5), edge=False)
    a.curve([(10, 15), (10, 9), (14, 4), (21, 3), (27, 8)], 1.2, METAL[:1], edge=False)
    a.stroke((12.5, 18), (20, 28), 3.8, WOOD)
    a.stroke((12, 17.5), (14.5, 21), 4.6, CLOTH, edge=False)


def t_rod(a):
    a.curve([(5, 28), (15, 15), (26, 5)], 3, WOOD, 1.4)
    for t in range(16):
        a.put(26 + (1 if t > 10 else 0), 5 + t, SILKR[1])
    a.ball(27, 22, 2.4, 2.8, RED)
    a.put(26, 20, WHITE)
    a.curve([(27, 25), (27, 28), (24, 28)], 1.2, METAL, 1)
    a.ball(10, 23, 2.8, 2.8, IRON)


def t_coat(a):
    a.poly([(10, 6), (22, 6), (29, 13), (25, 18), (23, 16), (24, 29), (8, 29), (9, 16), (7, 18), (3, 13)], REDCLOTH, shade=0.4, grad=(0.6, 0.35))
    a.stroke((16, 10), (16, 28), 2, CREAM, edge=False)
    a.curve([(9, 8), (16, 12), (23, 8)], 4.4, CREAM)
    a.stroke((8, 28), (24, 28), 2.6, CREAM)
    for y in (16, 21):
        a.put(18, y, GOLD[1])


def t_lantern(a):
    a.curve([(10, 9), (12, 4), (20, 4), (22, 9)], 1.8, IRON)
    a.rect(9, 8, 23, 11, IRON, shade=0.3, grad=(0.6, 0.3))
    a.rect(10, 11, 22, 25, YELLOW, shade=0.35, grad=(0.5, 0))
    a.ball(16, 18, 4.6, 5.4, FLAME, bias=-0.1, edge=False)
    flame(a, 16, 23, 9, 5)
    for x in (10, 21):
        a.rect(x, 11, x + 2, 25, IRON, shade=0.5, edge=False)
    a.rect(8, 25, 24, 29, IRON, shade=0.45, grad=(0.6, 0.3))
    a.dots([(4, 14), (28, 14), (4, 21), (28, 21)], YELLOW[0])


def g_dried_ration(a):
    for x, y, s in ((11, 12, 1), (19, 15, 2), (14, 20, 3)):
        a.ball(x, y, 7, 4.4, BROWN, noise=0.35, seed=s)
        a.dots([(x - 3, y - 1), (x, y), (x + 3, y - 1)], BROWN[3])
    a.stroke((6, 23), (25, 10), 2, CLOTH)
    a.ball(23, 11, 2.6, 2, CLOTH)


def g_hand_warmer(a):
    a.poly([(9, 12), (23, 12), (27, 20), (24, 28), (8, 28), (5, 20)], REDCLOTH, shade=0.35, grad=(0.6, 0.35))
    a.rect(11, 8, 21, 12, CLOTH, shade=0.35, grad=(0.6, 0.2))
    a.stroke((9, 12), (23, 12), 2, GOLD, edge=False)
    flame(a, 16, 26, 11, 8)
    a.dots([(8, 5), (16, 3), (24, 5)], FLAME[2])


def g_trail_tea(a):
    a.ball(16, 19, 9.5, 9, LEAF)
    a.rect(13, 6, 19, 11, BROWN, shade=0.4, grad=(0.6, 0.2))
    a.rect(14, 3, 18, 6, WOOD, shade=0.3, grad=(0.6, 0))
    a.stroke((8, 20), (24, 20), 3, CLOTH, edge=False)
    leaf(a, 13, 22, 6, -4, 1.8, TEAL)
    a.curve([(8, 12), (4, 16), (6, 22)], 1.6, CLOTH, 1.2)


# --- thanh đo, giờ trong ngày


def s_satiety(a):
    b = [(6, 15), (26, 15), (24, 23), (20, 27), (12, 27), (8, 23)]
    a.poly(b, CLAY, shade=0.4, grad=(0.6, 0.3), edge=False)
    a.ball(16, 15, 10.5, 3.6, CLAY, edge=False)
    a.ball(16, 15.2, 8.6, 2.5, SOUP, edge=False)
    a.ball(13, 15, 2, 1.4, RED, edge=False)
    a.ball(19, 15, 2, 1.4, LEAF, edge=False)
    steam(a, (12, 16, 20), 5)


def s_warmth(a):
    for p0, p1 in (((6, 27), (25, 23)), ((7, 23), (26, 28))):
        a.stroke(p0, p1, 4.4, WOOD)
    flame(a, 16, 25, 22, 16)


def s_stamina(a):
    a.poly([(18, 2), (7, 18), (14, 18), (11, 30), (25, 13), (17, 13)], YELLOW, shade=0.3, grad=(0.6, 0.4), edge=False)
    a.dots([(17, 5), (16, 6), (15, 8), (14, 9)], WHITE)


def p_dawn(a):
    a.ball(16, 21, 8, 8, ORANGE, edge=False)
    for t in range(200, 341, 28):
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        a.stroke((16 + c * 11, 21 + s * 11), (16 + c * 15, 21 + s * 15), 2, YELLOW[:3], edge=False)
    a.rect(2, 21, 30, 26, TEAL, shade=0.5, grad=(0.4, 0.3), edge=False)
    a.dots([(6, 22), (14, 22), (22, 23)], TEAL[0])


def p_day(a):
    for t in range(0, 360, 45):
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        a.stroke((16 + c * 10.5, 16 + s * 10.5), (16 + c * 14, 16 + s * 14), 2.4, YELLOW[:3], edge=False)
    a.ball(16, 16, 8, 8, YELLOW, edge=False)


def p_dusk(a):
    a.ball(16, 18, 9, 9, RED, edge=False)
    a.ball(16, 16, 7, 7, ORANGE, bias=0.05, edge=False)
    a.rect(2, 19, 30, 26, VIOLET, shade=0.6, grad=(0.3, 0.3), edge=False)
    a.dots([(5, 21), (12, 20), (20, 21), (26, 23)], ORANGE[1])
    a.glint(26, 6, 1, YELLOW[0])


def p_night(a):
    a.ball(15, 16, 11, 11, YELLOW, edge=False)
    yy, xx = a._grid()
    cut = ((xx - 20) / 9.5) ** 2 + ((yy - 13) / 9.5) ** 2 <= 1
    a.a &= ~cut
    a.glint(23, 10, 1, SILKR[0])
    a.put(26, 18, SILKR[1])


def u_bag(a):
    a.poly([(7, 13), (25, 13), (28, 22), (25, 29), (7, 29), (4, 22)], CLOTH, shade=0.4, grad=(0.6, 0.35))
    a.curve([(11, 13), (12, 6), (20, 6), (21, 13)], 2.2, BROWN)
    a.poly([(7, 12), (25, 12), (23, 20), (9, 20)], BROWN, shade=0.35, grad=(0.6, 0.3))
    a.rect(14, 17, 18, 22, GOLD, shade=0.3, grad=(0.6, 0.2))


def u_camp(a):
    a.poly([(16, 4), (29, 27), (3, 27)], CLOTH, shade=0.3, grad=(0.7, 0.2))
    a.poly([(16, 5), (28, 27), (19, 27)], CLOTH, shade=0.65, edge=False)
    a.poly([(16, 12), (21, 27), (11, 27)], [OUTLINE, BARK[4]], shade=0.3, grad=(0.6, 0), edge=False)
    flame(a, 16, 27, 8, 6)


def u_hammer(a):
    a.stroke((7, 28), (19, 12), 3, WOOD)
    a.poly([(12, 8), (20, 3), (28, 12), (22, 17)], METAL, shade=0.35, grad=(0.6, 0.4))


ICONS = {
    "wood": i_wood, "stone": i_stone, "ore": i_ore, "herb": i_herb, "berry": i_berry, "mushroom": i_mushroom, "fiber": i_fiber, "fish": i_fish, "crystal": i_crystal,
    "resin": i_resin, "flint": i_flint, "silver": i_silver, "moonleaf": i_moonleaf, "honey": i_honey, "glowcap": i_glowcap, "silk": i_silk, "pearl": i_pearl, "stardust": i_stardust,
    "windseed": i_windseed, "everice": i_everice, "sunamber": i_sunamber, "coralheart": i_coralheart, "emberstone": i_emberstone, "nightsilk": i_nightsilk, "auroraglass": i_auroraglass, "ember": i_ember,
    "berry_porridge": d_berry_porridge, "grilled_fish": d_grilled_fish, "mushroom_soup": d_mushroom_soup, "herb_tea": d_herb_tea,
    "honey_cake": d_honey_cake, "fisher_stew": d_fisher_stew, "smoked_fish": d_smoked_fish, "bitter_broth": d_bitter_broth,
    "moon_congee": d_moon_congee, "glow_skewer": d_glow_skewer, "pearl_chowder": d_pearl_chowder, "crystal_jelly": d_crystal_jelly,
    "star_dumpling": d_star_dumpling, "meadow_hotpot": d_meadow_hotpot, "ember_roast": d_ember_roast, "homefire_feast": d_homefire_feast,
    "tool_axe": t_axe, "tool_pick": t_pick, "tool_sickle": t_sickle, "tool_rod": t_rod, "tool_coat": t_coat, "tool_lantern": t_lantern,
    "dried_ration": g_dried_ration, "hand_warmer": g_hand_warmer, "trail_tea": g_trail_tea,
    "satiety": s_satiety, "warmth": s_warmth, "stamina": s_stamina,
    "dawn": p_dawn, "day": p_day, "dusk": p_dusk, "night": p_night,
    "tab_bag": u_bag, "tab_camp": u_camp, "tab_craft": u_hammer,
}

# ---------------------------------------------------------------- công trình trại 64×64


def merge(dst: Art, src: Art) -> None:
    dst.rgb[src.a] = src.rgb[src.a]
    dst.a |= src.a


def plot(a: Art, seed=0):
    """Nền đất chờ dựng: bốn cọc và dây."""
    a.ball(32, 50, 24, 8, BROWN, noise=0.2, seed=seed, bias=0.1, edge=False)
    for x, y in ((12, 48), (52, 48), (20, 56), (44, 56)):
        a.stroke((x, y), (x, y - 9), 2.6, WOOD)
    for p0, p1 in (((12, 41), (52, 41)), ((12, 41), (20, 49)), ((52, 41), (44, 49)), ((20, 49), (44, 49))):
        n = 24
        for k in range(n):
            t = k / n
            a.put(int(p0[0] + (p1[0] - p0[0]) * t), int(p0[1] + (p1[1] - p0[1]) * t + math.sin(t * math.pi) * 1.5), CLOTH[1])


def ground(a: Art, pal=BROWN, seed=0):
    a.ball(32, 54, 27, 7, pal, noise=0.2, seed=seed, bias=0.12, edge=False)


def b_kitchen(a, lv):
    ground(a, STONE, 1)
    for x, y in ((20, 52), (27, 55), (36, 55), (44, 52), (17, 48), (47, 48)):
        a.ball(x, y, 5, 4, STONE, noise=0.2, seed=x)
    flame(a, 32, 53, 15, 18)
    if lv == 1:
        a.stroke((16, 52), (30, 22), 3, WOOD)
        a.stroke((48, 52), (34, 22), 3, WOOD)
        a.stroke((32, 24), (32, 30), 1.4, IRON)
    else:
        for x in (15, 49):
            a.rect(x - 4, 26, x + 4, 52, CLAY if lv == 2 else STONE, shade=0.45, grad=(0.7, 0.2), noise=0.3, seed=x)
        a.poly([(8, 26), (14, 18), (50, 18), (56, 26)], CLAY if lv == 2 else STONE, shade=0.3, grad=(0.4, 0.3), noise=0.2, seed=8)
        a.stroke((32, 24), (32, 30), 1.4, IRON)
        if lv == 3:
            a.rect(24, 3, 40, 18, STONE, shade=0.45, grad=(0.7, 0.2), noise=0.3, seed=12)
            a.rect(22, 2, 42, 5, STONE, shade=0.3, grad=(0.5, 0))
            for x, pal in ((13, RED), (51, YELLOW)):
                a.ball(x, 22, 2.6, 3, pal)
            a.stroke((12, 30), (12, 38), 1.4, METAL)
            a.ball(12, 40, 3, 3, METAL)
    a.poly([(22, 31), (42, 31), (40, 41), (36, 44), (28, 44), (24, 41)], IRON, shade=0.4, grad=(0.7, 0.3))
    a.ball(32, 31, 10.5, 3.2, IRON, edge=False)
    a.ball(32, 31.4, 8.6, 2.2, SOUP, edge=False)
    a.dots([(29, 31), (34, 32), (36, 31)], LEAF[1])


def b_tent(a, lv):
    ground(a, GRASS, 2)
    pal = (CLOTH, REDCLOTH, NIGHT)[lv - 1]
    w = (20, 24, 27)[lv - 1]
    top = (22, 16, 10)[lv - 1]
    a.poly([(32, top), (32 + w, 53), (32 - w, 53)], pal, shade=0.35, grad=(0.6, 0.25))
    a.poly([(32, top + 1), (32 + w - 1, 52), (38, 52)], pal, shade=0.62, grad=(0.2, 0.2), edge=False)
    for k in (0.35, 0.65):
        a.stroke((32 - w * k, top + (53 - top) * k), (32 + w * k, top + (53 - top) * k), 1.2, CREAM[1:3] if lv > 1 else CLOTH[3:4], edge=False)
    a.poly([(32, top + 11), (41, 53), (23, 53)], [BARK[4], OUTLINE], shade=0.3, grad=(0.5, 0), edge=False)
    a.poly([(32, top + 11), (28, 53), (22, 53)], pal, shade=0.2, edge=False)
    a.stroke((32, top + 2), (32, top - 4), 1.8, WOOD)
    if lv >= 2:
        a.poly([(33, top - 5), (43, top - 2), (33, top + 1)], GOLD if lv == 3 else RED, shade=0.35, grad=(0.5, 0), edge=False)
        a.ball(34, 49, 4, 2.4, CREAM, edge=False)
    if lv == 3:
        a.stroke((53, 53), (53, 36), 1.8, WOOD)
        a.rect(50, 33, 57, 41, YELLOW, shade=0.3, grad=(0.5, 0))
        a.put(53, 37, WHITE)
        for x, y in ((24, 30), (40, 34), (27, 40)):
            a.glint(x, y, 0, YELLOW[0])
    for x in (32 - w - 2, 32 + w + 2):
        a.stroke((x, 55), (x, 50), 1.8, WOOD)


def b_rack(a, lv):
    ground(a, GRASS, 3)
    top = (26, 22, 16)[lv - 1]
    x0, x1 = (16, 12, 9)[lv - 1], (48, 52, 55)[lv - 1]
    for x in (x0, x1):
        a.stroke((x - 3, 54), (x, top), 3, WOOD, noise=0.2, seed=x)
        a.stroke((x + 3, 54), (x, top), 3, WOOD, noise=0.2, seed=x + 1)
    rows = [top + 1] + ([top + 16] if lv >= 2 else [])
    for j, y in enumerate(rows):
        a.stroke((x0 - 2, y), (x1 + 2, y), 2.6, WOOD, noise=0.2, seed=y)
        n = (3, 4, 5)[lv - 1]
        for i in range(n):
            x = x0 + (x1 - x0) * (i + 0.5) / n
            a.stroke((x, y + 1), (x, y + 4), 1, CLOTH, edge=False)
            if (i + j) % 3 == 2:
                leaf(a, x, y + 4, 0, 9, 2.6, LEAF)
            else:
                a.ball(x, y + 8, 2.8, 5, BROWN if (i + j) % 2 else SOUP, noise=0.2, seed=i, edge=True)
                a.put(int(x) - 1, int(y + 5), WHITE)
    if lv == 3:
        a.poly([(4, 17), (32, 4), (60, 17), (56, 20), (32, 9), (8, 20)], GRASS, shade=0.35, grad=(0.5, 0.3), noise=0.25, seed=9)
    flame(a, 32, 55, 6 + lv, 8)


def b_workshop(a, lv):
    ground(a, BROWN, 4)
    if lv >= 2:
        for x in (10, 54):
            a.stroke((x, 53), (x, 20), 3.4, WOOD, noise=0.2, seed=x)
        pal = REDCLOTH if lv == 2 else NIGHT
        a.poly([(4, 24), (14, 10), (50, 10), (60, 24)], pal, shade=0.35, grad=(0.5, 0.4))
        for x in (14, 24, 34, 44):
            a.poly([(x - 2 + (x - 32) * 0.1, 24), (x + 4, 11), (x + 6, 11), (x + 4 + (x - 32) * 0.1, 24)], CREAM, shade=0.3, grad=(0.3, 0.2), edge=False)
    a.rect(13, 40, 51, 46, WOOD, shade=0.25, grad=(0.3, 0.2), noise=0.2, seed=5)
    for x in (17, 45):
        a.rect(x - 2, 46, x + 3, 55, WOOD, shade=0.6, grad=(0.4, 0.1))
    a.rect(13, 45, 51, 47, WOOD, shade=0.75, edge=False)
    # đe
    a.poly([(22, 33), (38, 33), (43, 35), (37, 37), (35, 40), (27, 40), (25, 37)], IRON, shade=0.35, grad=(0.5, 0.4))
    # búa
    a.stroke((40, 39), (48, 34), 2, WOOD)
    a.ball(48, 33, 3.2, 2.8, METAL)
    if lv >= 2:
        a.stroke((18, 39), (14, 28), 1.8, WOOD)
        a.poly([(11, 24), (18, 25), (17, 30), (12, 30)], METAL, shade=0.4, grad=(0.5, 0.2))
    if lv == 3:
        a.rect(38, 46, 50, 55, CLAY, shade=0.5, grad=(0.4, 0.2))
        flame(a, 44, 55, 8, 8)
        a.ball(32, 28, 3.4, 4, YELLOW, edge=False)
        a.stroke((32, 24), (32, 19), 1.2, IRON, edge=False)
        a.dots([(29, 30), (33, 31), (36, 30)], FLAME[1])


def b_garden(a, lv):
    ground(a, BROWN, 5)
    rows = ((51,), (44, 53), (38, 46, 54))[lv - 1]
    for j, y in enumerate(rows):
        a.ball(32, y, 25 - j * 1.5, 4, BROWN, noise=0.3, seed=j, bias=0.15)
        for i in range(5 if lv > 1 else 4):
            x = 14 + i * 9 + (2 if j % 2 else 0)
            pal = TEAL if (i + j) % 2 else LEAF
            h = 8 + lv * 2
            leaf(a, x, y, -5, -h * 0.6, 2, pal)
            leaf(a, x, y, 5, -h * 0.6, 2, pal)
            leaf(a, x, y, 0, -h, 2, pal)
            if lv == 3 and (i + j) % 3 == 0:
                a.ball(x + 0.5, y - h + 0.5, 2, 2, YELLOW, edge=False)
                a.put(int(x), int(y - h), WHITE)
            elif lv == 2 and (i + j) % 3 == 0:
                a.ball(x + 0.5, y - h + 0.5, 1.8, 1.8, SILKR, edge=False)
    if lv >= 2:
        for x in range(6, 60, 9):
            a.stroke((x, 59), (x, 52), 2.2, WOOD)
        a.stroke((5, 55), (59, 55), 1.8, WOOD)
    if lv == 3:
        a.stroke((50, 36), (50, 14), 2.2, WOOD)
        a.stroke((42, 20), (58, 20), 2.2, WOOD)
        a.ball(50, 12, 5, 5, CREAM)
        a.poly([(42, 9), (50, 2), (58, 9)], GRASS, shade=0.3, grad=(0.5, 0.2))
        a.poly([(45, 18), (55, 18), (57, 31), (43, 31)], REDCLOTH, shade=0.4, grad=(0.6, 0.2))


def b_hearth(a, lv):
    ground(a, STONE, 6)
    h = (10, 18, 24)[lv - 1]
    w = (16, 15, 14)[lv - 1]
    a.poly([(32 - w - 6, 56), (32 - w - 3, 50), (32 + w + 3, 50), (32 + w + 6, 56)], STONE, shade=0.6, grad=(0.5, 0.2), noise=0.15, seed=2)
    a.rect(32 - w, 50 - h, 32 + w, 51, STONE, shade=0.45, grad=(0.8, 0.2), noise=0.25, seed=3)
    for j, y in enumerate(range(50 - h + 6, 50, 6)):
        for x in range(32 - w + 1, 32 + w - 1):
            a.put(x, y, STONE[3])
        for x in range(32 - w + 4 + (4 if j % 2 else 0), 32 + w, 8):
            a.dots([(x, y - 1), (x, y - 2), (x, y - 3)], STONE[3])
    a.ball(32, 50 - h, w + 4, 4.6, IRON if lv < 3 else GOLD, edge=True)
    a.ball(32, 49.6 - h, w + 1, 3, FLAME[2:], edge=False)
    flame(a, 32, 51 - h, 14 + lv * 3, 18 + lv * 2)
    if lv >= 2:
        for x in (32 - w + 4, 32 + w - 5):
            flame(a, x, 50 - h, 10, 6)
    if lv == 3:
        a.poly([(32, 34), (37, 40), (32, 46), (27, 40)], GOLD, shade=0.3, grad=(0.5, 0.3))
        a.poly([(32, 36), (35, 40), (32, 44), (29, 40)], FLAME, shade=0.3, edge=False)
        for x in (12, 52):
            a.stroke((x, 55), (x, 42), 3, IRON)
            a.ball(x, 41, 4, 2, IRON)
            flame(a, x, 41, 9, 7)


BUILDINGS = {"kitchen": b_kitchen, "tent": b_tent, "rack": b_rack, "workshop": b_workshop, "garden": b_garden, "hearth": b_hearth}


def building(name, lv) -> Art:
    a = Art(64, 64)
    if lv == 0:
        plot(a, len(name))
    else:
        BUILDINGS[name](a, lv)
    a.outline()
    return a


# ---------------------------------------------------------------- xuất


def render():
    nodes = {}
    for kind, fn in NODES.items():
        strip = Image.new("RGBA", (96, 48))
        strip.paste(fn(False).image(), (0, 0))
        strip.paste(fn(True).image(), (48, 0))
        nodes[kind] = strip
    cols = 8
    rows = math.ceil(len(ICONS) / cols)
    icons = Image.new("RGBA", (cols * 32, rows * 32))
    pos = {}
    for i, (name, fn) in enumerate(ICONS.items()):
        c, r = i % cols, i // cols
        icons.paste(icon(fn).image(), (c * 32, r * 32))
        pos[name] = [c, r]
    camp = Image.new("RGBA", (4 * 64, len(BUILDINGS) * 64))
    for r, name in enumerate(BUILDINGS):
        for lv in range(4):
            camp.paste(building(name, lv).image(), (lv * 64, r * 64))
    return nodes, icons, {"columns": cols, "rows": rows, "cell": 32, "positions": pos}, camp


def check(img: Image.Image, name: str) -> None:
    alpha = set(np.unique(np.array(img)[..., 3]).tolist())
    if not alpha <= {0, 255}:
        raise ValueError(f"{name}: alpha phải là 0 hoặc 255, gặp {sorted(alpha)}")
    if not img.getbbox():
        raise ValueError(f"{name}: ảnh trống")


def preview(nodes, icons, camp, path):
    k = 3
    bg = (86, 140, 70, 255)
    w = 8 * 32 * k + 40 + 4 * 64 * 2
    out = Image.new("RGBA", (w, 5 * 48 * k // 1 + rows_px(icons, k) + 40), (52, 48, 60, 255))
    for i, (_, strip) in enumerate(nodes.items()):
        tile = Image.new("RGBA", (96, 48), bg)
        tile.alpha_composite(strip)
        out.paste(tile.resize((96 * 2, 48 * 2), 0), ((i % 5) * 200, (i // 5) * 104))
    ic = icons.resize((icons.width * k, icons.height * k), 0)
    out.alpha_composite(ic, (0, 220))
    out.alpha_composite(camp.resize((camp.width * 2, camp.height * 2), 0), (8 * 32 * k + 20, 220))
    out.save(path)


def rows_px(icons, k):
    return max(icons.height * k, 6 * 64 * 2)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", help="chỉ ghi một ảnh xem thử phóng to, không xuất asset")
    args = ap.parse_args()
    nodes, icons, meta, camp = render()
    for name, img in {**nodes, "icons": icons, "camp": camp}.items():
        check(img, name)
    if args.preview:
        preview(nodes, icons, camp, args.preview)
        return
    node_dir = os.path.join(BUNDLE, "overworld", "nodes")
    ui_dir = os.path.join(BUNDLE, "ui", "survival")
    os.makedirs(node_dir, exist_ok=True)
    os.makedirs(ui_dir, exist_ok=True)
    for kind, strip in nodes.items():
        strip.save(os.path.join(node_dir, f"{kind}.png"))
    icons.save(os.path.join(ui_dir, "icons.png"))
    camp.save(os.path.join(ui_dir, "camp.png"))
    with open(os.path.join(ui_dir, "icons.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(meta, indent=2) + "\n")
    print(f"{len(nodes)} điểm khai thác, {len(ICONS)} icon, {len(BUILDINGS)} công trình × 4 cấp")


if __name__ == "__main__":
    main()
