"""Vẽ icon cho mọi nút của Cây Kỹ Năng (208 nút = 16 nút × 13 Anh Hùng), phong cách pixel art như icon Bùa:
viền tối 1 px, sáng trên-trái, tối dưới-phải, quầng sáng cứng (không làm mờ). Ô 64×64, nền trong suốt.

Mỗi icon gồm:
  - khung kim loại đổi màu theo tầng (1 đồng, 2 bạc, 3 ngọc bích, 4 lam ngọc, 5 tử ngọc, 6 vàng), càng cao càng nhiều đinh, đá;
    gốc (t1R) khung tròn, nút đổi luật (kit_perk) khung lục giác;
  - nền ánh màu theo nhánh (R hổ phách, A đỏ, B lam, C tím) và một viên đá màu Anh Hùng ở đỉnh khung;
  - hình chính theo `mods`: chỉ số (kiếm, tim, khiên, giày…), sửa chiêu (uy lực, Phá Thế, AP, thêm nhịp) phủ màu nguyên tố của chiêu,
    hiệu ứng (lửa, máu, băng…), huy hiệu riêng của Anh Hùng cho nút đổi luật, vòng nạp cho nút nguồn lực.

Đọc cây thật từ shared/src (gói bằng esbuild của client rồi chạy node), nên đổi cây là chạy lại được ngay.
Ghi database-astral-expedition/ui/tree-icons.png + tree-icons.json ({cell, columns, rows, positions: {nodeId: [cột, hàng]}}).

  python3 tools/expedition/export_tree_icons.py [--preview server/tmp/agent2]
  python3 tools/expedition/manifest_patch.py ui/tree-icons.png ui/tree-icons.json
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = ROOT / "database-astral-expedition"
sys.path.insert(0, str(ROOT / "tools" / "gen3"))
import gen3  # noqa: E402

S = gen3.snap
N = 64  # ô atlas
SS = 4  # vẽ hình ở ×4 rồi gộp lại để cạnh cong sạch, không răng cưa lởm chởm
ORDER = ["t1R", "t2A", "t2B", "t2C", "t3A", "t3B", "t3C", "t4A", "t4B", "t4C", "t5A", "t5B", "t5C", "t6A", "t6B", "t6C"]

# ------------------------------------------------------------------ bảng màu (hi, light, mid, dark, deep)


def pal(*cols):
    return tuple(S(c) for c in cols)


OUTLINE = S((24, 20, 34))
ELEMENT = {
    "Verdant": pal((236, 255, 214), (150, 228, 120), (76, 176, 86), (36, 112, 66), (20, 60, 44)),
    "Frost": pal((246, 252, 255), (170, 226, 252), (96, 170, 230), (50, 104, 176), (28, 52, 106)),
    "Solar": pal((255, 250, 214), (255, 214, 104), (234, 158, 50), (170, 96, 34), (96, 52, 30)),
    "Tide": pal((228, 252, 255), (128, 226, 236), (50, 168, 204), (28, 102, 154), (18, 52, 96)),
    "Pyre": pal((255, 244, 190), (255, 178, 80), (234, 98, 42), (160, 44, 38), (82, 24, 32)),
    "Astral": pal((252, 236, 255), (222, 168, 255), (166, 102, 232), (98, 56, 164), (50, 28, 96)),
}
TIER = {
    1: pal((255, 226, 176), (224, 162, 100), (172, 110, 64), (114, 68, 46), (64, 38, 34)),  # đồng
    2: pal((244, 248, 252), (190, 198, 212), (136, 144, 164), (86, 92, 112), (46, 48, 66)),  # bạc
    3: pal((212, 255, 228), (118, 214, 162), (58, 160, 118), (30, 102, 82), (18, 56, 52)),  # ngọc bích
    4: pal((214, 238, 255), (112, 172, 242), (62, 112, 204), (36, 64, 140), (22, 34, 82)),  # lam ngọc
    5: pal((248, 224, 255), (200, 146, 242), (144, 88, 204), (90, 50, 142), (50, 28, 86)),  # tử ngọc
    6: pal((255, 248, 204), (255, 216, 98), (226, 160, 46), (158, 98, 32), (88, 52, 26)),  # vàng
}
BRANCH = {  # nền: tối, giữa, sáng + màu ánh của nhánh
    "R": pal((40, 32, 28), (64, 50, 36), (94, 74, 48), (255, 214, 140)),
    "A": pal((42, 20, 28), (72, 30, 38), (104, 44, 50), (255, 130, 120)),
    "B": pal((18, 28, 52), (28, 46, 82), (42, 70, 114), (130, 190, 255)),
    "C": pal((32, 22, 52), (52, 34, 84), (78, 52, 118), (206, 150, 255)),
}
STEEL = pal((248, 250, 255), (200, 210, 226), (142, 154, 176), (88, 96, 120), (48, 52, 72))
GOLDP = pal((255, 246, 196), (250, 210, 96), (214, 150, 44), (146, 90, 30), (80, 48, 26))
LEATHER = pal((236, 196, 150), (186, 128, 82), (138, 86, 52), (92, 56, 38), (54, 34, 28))
CREAM = pal((255, 255, 250), (255, 244, 210), (232, 214, 170), (164, 140, 108), (96, 80, 66))
BLOOD = pal((255, 204, 204), (242, 92, 98), (192, 34, 52), (120, 18, 38), (62, 12, 28))
HEART = pal((255, 214, 218), (255, 108, 118), (220, 44, 66), (140, 22, 44), (74, 14, 32))
DOWNRED = pal((255, 214, 200), (255, 120, 96), (222, 58, 50), (144, 28, 36), (76, 16, 28))
UPGREEN = pal((230, 255, 214), (150, 236, 120), (74, 186, 84), (34, 118, 64), (18, 62, 44))
FEATHER = pal((255, 255, 255), (230, 238, 250), (180, 192, 216), (118, 128, 160), (64, 70, 98))
STATUS_PAL = {"burn": ELEMENT["Pyre"], "bleed": BLOOD, "frostbite": ELEMENT["Frost"], "slow": ELEMENT["Tide"]}


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def hero_pal(accent):
    a = hex_rgb(accent)
    ink = (22, 18, 36)
    return pal(mix(a, (255, 255, 255), .62), mix(a, (255, 255, 255), .28), a, mix(a, ink, .42), mix(a, ink, .7))


# ------------------------------------------------------------------ mặt nạ hình (numpy bool 64×64)

Y, X = np.mgrid[0:N, 0:N]
XC, YC = X + .5, Y + .5


def _raster(fn):
    im = Image.new("L", (N * SS, N * SS), 0)
    fn(ImageDraw.Draw(im))
    return np.asarray(im.resize((N, N), Image.Resampling.BOX)) >= 128


def poly(pts):
    return _raster(lambda d: d.polygon([(x * SS, y * SS) for x, y in pts], fill=255))


def disc(cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    return _raster(lambda d: d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=255))


def stroke(pts, w):
    def f(d):
        p = [(x * SS, y * SS) for x, y in pts]
        d.line(p, fill=255, width=max(1, round(w * SS)), joint="curve")
        r = w * SS / 2
        for x, y in (p[0], p[-1]):
            d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return _raster(f)


def arc(cx, cy, r, w, a0, a1):
    """Cung tròn bán kính ngoài r, dày w; góc độ, 0 = hướng 3 giờ, tăng theo chiều kim đồng hồ."""
    return _raster(lambda d: d.arc([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], a0, a1, fill=255, width=max(1, round(w * SS))))


def shift(m, dx, dy):
    o = np.zeros_like(m)
    o[max(dy, 0):N + min(dy, 0), max(dx, 0):N + min(dx, 0)] = m[max(-dy, 0):N + min(-dy, 0), max(-dx, 0):N + min(-dx, 0)]
    return o


def dilate(m, r=1, diag=True):
    o = m.copy()
    steps = ((1, 0), (-1, 0), (0, 1), (0, -1)) + (((1, 1), (1, -1), (-1, 1), (-1, -1)) if diag else ())
    for _ in range(r):
        p = o.copy()
        for dx, dy in steps:
            p |= shift(o, dx, dy)
        o = p
    return o


class T:
    """Đổi toạ độ cục bộ (u, v ~ -20..20) của một hình sang toạ độ ô, có dời và co giãn."""

    def __init__(self, cx=32.0, cy=32.0, s=1.0, rot=0.0):
        self.cx, self.cy, self.s = cx, cy, s
        self.c, self.sn = math.cos(math.radians(rot)), math.sin(math.radians(rot))

    def __call__(self, u, v):
        u, v = u * self.c - v * self.sn, u * self.sn + v * self.c
        return (self.cx + u * self.s, self.cy + v * self.s)

    def pts(self, seq):
        return [self(u, v) for u, v in seq]

    def sub(self, u, v, s=1.0, rot=0.0):
        x, y = self(u, v)
        return T(x, y, self.s * s, math.degrees(math.atan2(self.sn, self.c)) + rot)


# ------------------------------------------------------------------ vẽ lên ô


class Cv:
    def __init__(self):
        self.a = np.zeros((N, N, 4), np.uint8)

    def put(self, m, c):
        self.a[m] = (*c, 255)

    def blend(self, m, c, t):
        px = self.a[m].astype(float)
        px[:, :3] = px[:, :3] * (1 - t) + np.array(c, float) * t
        px[:, 3] = 255
        self.a[m] = px.round().astype(np.uint8)

    @property
    def mask(self):
        return self.a[..., 3] > 0

    def over(self, other):
        m = other.mask
        self.a[m] = other.a[m]


def part(cv, m, p, outline=True, ol=OUTLINE, flat=False):
    """Tô một mảng: mặt sáng trên-trái, tối dưới-phải, mép trên-trái loé sáng, viền tối 1 px quanh mảng."""
    if not m.any():
        return
    ys, xs = np.nonzero(m)
    cx, cy = xs.mean(), ys.mean()
    span = max(np.ptp(xs), np.ptp(ys), 2) * .5
    t = ((X - cx) + (Y - cy)) / (span * 1.6)
    tone = np.where(t < -.32, 1, np.where(t < .3, 2, 3))
    if flat:
        tone = np.full_like(tone, 2)
    top = m & ~shift(m, 0, 1)
    left = m & ~shift(m, 1, 0)
    bot = m & ~shift(m, 0, -1)
    right = m & ~shift(m, -1, 0)
    tone = np.where((top | left) & (t < .45), 0, tone)
    tone = np.where((bot | right) & (t > -.2), 4 if not flat else 3, tone)
    for k in range(5):
        cv.put(m & (tone == k), p[k])
    if outline:
        cv.put(dilate(m, 1, diag=False) & ~m, ol)


def glint(cv, x, y, c=(255, 255, 255), size=1):
    """Đốm sáng nhỏ hình chữ thập."""
    x, y = int(round(x)), int(round(y))
    c = S(c)
    for dx, dy in [(0, 0)] + [(k, 0) for k in range(-size, size + 1)] + [(0, k) for k in range(-size, size + 1)]:
        if 0 <= x + dx < N and 0 <= y + dy < N:
            cv.a[y + dy, x + dx] = (*c, 255)


def sparkle(cv, t: T, u, v, r, p):
    """Sao 4 cánh có viền."""
    q = t.sub(u, v)
    m = poly(q.pts([(0, -r), (r * .28, -r * .28), (r, 0), (r * .28, r * .28), (0, r), (-r * .28, r * .28), (-r, 0), (-r * .28, -r * .28)]))
    part(cv, m, p)


# ------------------------------------------------------------------ hình: sửa chiêu (phủ màu nguyên tố)


def rays(cv, t: T, p, n=8, r0=8, r1=21, w=3.2):
    """Tia toả sau lưng hình chính: dấu hiệu nút gắn với Tuyệt Kỹ."""
    m = np.zeros((N, N), bool)
    for k in range(n):
        a = math.radians(k * 360 / n - 90 + 360 / n / 2)
        rr = r1 if k % 2 == 0 else r1 * .74
        ca, sa = math.cos(a), math.sin(a)
        m |= poly(t.pts([(ca * r0 - sa * w, sa * r0 + ca * w), (ca * rr, sa * rr), (ca * r0 + sa * w, sa * r0 - ca * w)]))
    part(cv, m, (p[0], p[1], p[1], p[2], p[2]), outline=False)


def rings(cv, t: T, p):
    """Vòng sóng dội: dấu hiệu Dư Chấn."""
    m = np.zeros((N, N), bool)
    for r, a0, a1 in ((21, 200, 340), (21, 20, 160), (17, 215, 325), (17, 35, 145)):
        cx, cy = t(0, 0)
        m |= arc(cx, cy, r * t.s, 2.2 * t.s, a0, a1)
    part(cv, m, (p[0], p[1], p[1], p[2], p[2]), outline=True)


def g_power(cv, t: T, p):
    """Uy lực: hai mũi tên ngược chồng lên nhau."""
    shape = [(-15, 2), (0, -13), (15, 2), (15, 9), (0, -5), (-15, 9)]
    low = poly(t.pts([(u, v + 11) for u, v in shape]))
    high = poly(t.pts([(u, v - 1) for u, v in shape]))
    part(cv, low, p)
    part(cv, high, p)
    sparkle(cv, t, 12, -13, 4.5, CREAM)


def g_bless(cv, t: T, p):
    """Hiệu quả hồi máu, giáp: chữ thập sáng có đốm lấp lánh."""
    a, b = 5.5, 16
    cross = poly(t.pts([(-a, -b), (a, -b), (a, -a), (b, -a), (b, a), (a, a), (a, b), (-a, b), (-a, a), (-b, a), (-b, -a), (-a, -a)]))
    part(cv, cross, p)
    core = poly(t.pts([(0, -5), (2, -2), (5, 0), (2, 2), (0, 5), (-2, 2), (-5, 0), (-2, -2)]))
    part(cv, core, (p[0], p[0], p[0], p[1], p[1]), outline=False)
    sparkle(cv, t, 13, -13, 4, CREAM)
    sparkle(cv, t, -13, 13, 3, CREAM)


def g_bless_ult(cv, t: T, p):
    """Hiệu quả Tuyệt Kỹ hồi máu, giáp: vầng hào quang tròn ôm chữ thập."""
    cx, cy = t(0, 0)
    part(cv, arc(cx, cy, 17 * t.s, 4.2 * t.s, 0, 360), p)
    a, b = 4, 11
    cross = poly(t.pts([(-a, -b), (a, -b), (a, -a), (b, -a), (b, a), (a, a), (a, b), (-a, b), (-a, a), (-b, a), (-b, -a), (-a, -a)]))
    part(cv, cross, (p[0], p[0], p[1], p[2], p[3]))
    for u, v in ((0, -17), (17, 0), (0, 17), (-17, 0)):
        sparkle(cv, t, u, v, 4.2, CREAM)


def g_break(cv, t: T, p):
    """Phá Thế: viên tinh thể thủ thế vỡ đôi, mảnh văng ra."""
    left = [(-1, -17), (-13, 0), (-1, 17), (-3, 8), (1, 2), (-4, -4), (0, -10)]
    right = [(1, -17), (2, -10), (-2, -4), (3, 2), (-1, 8), (1, 17), (13, 0)]
    part(cv, poly(t.pts([(u - 3, v + 1) for u, v in left])), p)
    part(cv, poly(t.pts([(u + 3, v - 1) for u, v in right])), p)
    for u, v, s in ((13, -13, 1), (-14, 12, .8), (15, 9, .6)):
        part(cv, poly(t.pts([(u, v - 3 * s), (u + 3 * s, v + 2 * s), (u - 2.5 * s, v + 2 * s)])), p)
    sparkle(cv, t, 0, 0, 6, CREAM)


def g_ap(cv, t: T, p):
    """Bớt AP: viên đá AP và mũi tên chỉ xuống."""
    gem = [(-6, -15), (4, -9), (4, 5), (-6, 11), (-16, 5), (-16, -9)]
    m = poly(t.pts(gem))
    part(cv, m, p)
    facet = poly(t.pts([(-6, -11), (0, -7), (-6, -3), (-12, -7)]))
    part(cv, facet & m, (p[0], p[0], p[0], p[1], p[1]), outline=False)
    arrow = poly(t.pts([(8, -10), (14, -10), (14, 2), (19, 2), (11, 13), (3, 2), (8, 2)]))
    part(cv, arrow, CREAM)


def g_power_break(cv, t: T, p):
    """Uy lực + Phá Thế: viên tinh thể vỡ đôi, mũi tên lên xuyên qua khe nứt."""
    left = [(-1, -18), (-15, -2), (-1, 15), (-3, 6), (1, 0), (-4, -6), (0, -12)]
    right = [(1, -18), (2, -12), (-2, -6), (3, 0), (-1, 6), (1, 15), (15, -2)]
    part(cv, poly(t.pts([(u - 4, v) for u, v in left])), p)
    part(cv, poly(t.pts([(u + 4, v) for u, v in right])), p)
    for u, v, s in ((15, -15, 1), (-16, -14, .8)):
        part(cv, poly(t.pts([(u, v - 3 * s), (u + 3 * s, v + 2 * s), (u - 2.5 * s, v + 2 * s)])), p)
    arrow = [(-12, 12), (0, 0), (12, 12), (12, 19), (0, 7), (-12, 19)]
    part(cv, poly(t.pts(arrow)), CREAM)


def g_impact(cv, t: T, p):
    """Dư Chấn: tâm chấn nổ tung, vòng sóng dội ra ngoài."""
    burst = []
    for k in range(16):
        a = math.radians(k * 22.5 - 90)
        r = 15 if k % 2 == 0 else 7.5
        burst.append((math.cos(a) * r, math.sin(a) * r))
    part(cv, poly(t.pts(burst)), p)
    part(cv, disc(*t(0, 0), 5 * t.s), CREAM, outline=False)


def slash_poly(t: T, p0, p1, bow, w, n=14):
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    ln = math.hypot(dx, dy)
    nx, ny = -dy / ln, dx / ln
    c_out = (mx + nx * bow, my + ny * bow)
    c_in = (mx + nx * (bow - w), my + ny * (bow - w))

    def bez(c, k):
        s = k / n
        return ((1 - s) ** 2 * p0[0] + 2 * (1 - s) * s * c[0] + s * s * p1[0], (1 - s) ** 2 * p0[1] + 2 * (1 - s) * s * c[1] + s * s * p1[1])

    pts = [bez(c_out, k) for k in range(n + 1)] + [bez(c_in, k) for k in range(n, -1, -1)]
    return poly(t.pts(pts))


def g_hit(cv, t: T, p):
    """Thêm nhịp đánh: ba vết chém song song và dấu cộng."""
    for k, off in enumerate((-9, 0, 9)):
        m = slash_poly(t, (9 + off, -18 + off * .2), (-13 + off, 16 + off * .2), 6, 7.5 if k == 1 else 6.5)
        part(cv, m, p)
        cv.put(slash_poly(t, (9 + off, -18 + off * .2), (-13 + off, 16 + off * .2), 4.5, 1.6) & m, p[0])
    a, b = 2, 6
    plus = poly(t.pts([(-14 - a, -14 - b), (-14 + a, -14 - b), (-14 + a, -14 - a), (-14 + b, -14 - a), (-14 + b, -14 + a), (-14 + a, -14 + a),
                       (-14 + a, -14 + b), (-14 - a, -14 + b), (-14 - a, -14 + a), (-14 - b, -14 + a), (-14 - b, -14 - a), (-14 - a, -14 - a)]))
    part(cv, plus, CREAM)


# ------------------------------------------------------------------ hình: chỉ số


def g_sword(cv, t: T, crit=True):
    """Tấn công: kiếm chéo, chí mạng thì có sao loé ở mũi."""
    blade = poly(t.pts([(-8, 9), (11, -11), (18, -18), (13, -9), (-5, 12)]))
    part(cv, blade, STEEL)
    edge = stroke(t.pts([(-6, 8), (13, -12)]), 1.4) & blade
    cv.put(edge, STEEL[0])
    guard = poly(t.pts([(-15, 4), (-12, 1), (-1, 12), (-4, 15)]))
    part(cv, guard, GOLDP)
    grip = poly(t.pts([(-10, 11), (-7.5, 13.5), (-14, 20), (-16.5, 17.5)]))
    part(cv, grip, LEATHER)
    part(cv, disc(*t(-17, 20), 3 * t.s), GOLDP)
    if crit:
        sparkle(cv, t, 14, -14, 8, pal((255, 255, 255), (255, 250, 200), (255, 220, 110), (220, 150, 60), (150, 90, 40)))


def heater(t: T, w=15, top=-16, bot=18):
    return poly(t.pts([(-w, top), (w, top), (w, 2), (w * .7, 10), (0, bot), (-w * .7, 10), (-w, 2)]))


def g_shield_heart(cv, t: T):
    """Máu + phòng thủ: khiên có trái tim."""
    outer = heater(t)
    part(cv, outer, STEEL)
    inner = heater(t, 11, -12, 13)
    part(cv, inner, pal((120, 160, 230), (70, 104, 180), (44, 70, 140), (28, 44, 96), (18, 26, 60)), outline=False)
    heart = disc(*t(-3.6, -3), 4.6 * t.s) | disc(*t(3.6, -3), 4.6 * t.s) | poly(t.pts([(-8.2, -1.5), (8.2, -1.5), (0, 9)]))
    part(cv, heart, HEART)
    glint(cv, *t(-4.5, -4.5), size=0)


def g_boot(cv, t: T):
    """Tốc độ + né: giày có cánh và vệt gió."""
    boot = poly(t.pts([(-6, -14), (5, -14), (5, 4), (15, 8), (17, 13), (15, 16), (-7, 16), (-8, 6)]))
    part(cv, boot, LEATHER)
    cuff = poly(t.pts([(-8, -17), (7, -17), (7, -11), (-8, -11)]))
    part(cv, cuff, GOLDP)
    sole = poly(t.pts([(-8, 14), (17, 14), (16, 17), (-8, 17)]))
    part(cv, sole, pal((120, 90, 70), (86, 62, 48), (62, 44, 36), (44, 30, 28), (30, 22, 22)), outline=False)
    wing = poly(t.pts([(-5, -6), (-14, -15), (-19, -13), (-15, -10), (-20, -7), (-16, -4), (-19, 0), (-12, 0)]))
    part(cv, wing, FEATHER)
    for v in (4, 9):
        part(cv, stroke(t.pts([(-19, v), (-11, v)]), 1.6), FEATHER, outline=False)


def g_heart(cv, t: T):
    heart = disc(*t(-6, -5), 8 * t.s) | disc(*t(6, -5), 8 * t.s) | poly(t.pts([(-13.5, -1), (13.5, -1), (0, 15)]))
    part(cv, heart, HEART)


def g_shield(cv, t: T):
    part(cv, heater(t), STEEL)
    part(cv, stroke(t.pts([(0, -12), (0, 12)]), 3) | stroke(t.pts([(-10, -4), (10, -4)]), 3), GOLDP, outline=False)


def g_feather(cv, t: T):
    vane = slash_poly(t, (12, -16), (-10, 14), 8, 14)
    part(cv, vane, FEATHER)
    part(cv, stroke(t.pts([(12, -16), (-13, 17)]), 1.5), CREAM, outline=False)


def g_star(cv, t: T):
    sparkle(cv, t, 0, 0, 16, GOLDP)


# ------------------------------------------------------------------ hình: hiệu ứng


def down_arrow(cv, t: T, u, v, p=DOWNRED, up=False):
    sgn = -1 if up else 1
    pts = [(-3, -6), (3, -6), (3, 1), (7, 1), (0, 8), (-7, 1), (-3, 1)]
    part(cv, poly(t.pts([(u + a, v + b * sgn) for a, b in pts])), p)


def g_flame(cv, t: T, p=ELEMENT["Pyre"]):
    outer = poly(t.pts([(0, -19), (5, -9), (10, -14), (12, -4), (15, 4), (11, 13), (0, 17), (-11, 13), (-15, 4), (-12, -6), (-8, -1), (-6, -12)]))
    part(cv, outer, (p[1], p[2], p[2], p[3], p[4]))
    inner = poly(t.pts([(0, -7), (4, 0), (8, 6), (5, 12), (0, 14), (-5, 12), (-8, 6), (-3, 1)]))
    part(cv, inner, (p[0], p[1], p[1], p[2], p[2]), outline=False)
    core = poly(t.pts([(0, 3), (3, 8), (0, 12), (-3, 8)]))
    cv.put(core, p[0])


def g_bleed(cv, t: T):
    big = disc(*t(2, 6), 9 * t.s) | poly(t.pts([(2, -15), (10.4, 3), (-6.4, 3)]))
    part(cv, big, BLOOD)
    small = disc(*t(-11, 11), 4 * t.s) | poly(t.pts([(-11, 2), (-7.2, 9.5), (-14.8, 9.5)]))
    part(cv, small, BLOOD)
    for k in range(3):
        part(cv, slash_poly(t, (-3 - k * 5, -19), (-9 - k * 5, -8), 1.2, 2.6, n=8), BLOOD)
    glint(cv, *t(-1, 2), size=0)


def g_snowflake(cv, t: T, p=ELEMENT["Frost"]):
    m = np.zeros((N, N), bool)
    for k in range(3):
        a = math.radians(90 + k * 60)
        ca, sa = math.cos(a), math.sin(a)
        m |= stroke(t.pts([(-ca * 17, -sa * 17), (ca * 17, sa * 17)]), 3.6)
        for sgn in (-1, 1):
            bx, by = ca * 10 * sgn, sa * 10 * sgn
            for side in (-1, 1):
                b = a + side * math.radians(50)
                m |= stroke(t.pts([(bx, by), (bx + math.cos(b) * 6 * sgn, by + math.sin(b) * 6 * sgn)]), 2.4)
    part(cv, m, p)
    hexm = poly(t.pts([(math.cos(math.radians(30 + 60 * k)) * 5, math.sin(math.radians(30 + 60 * k)) * 5) for k in range(6)]))
    part(cv, hexm, (p[0], p[0], p[1], p[1], p[2]))


def g_hourglass(cv, t: T, p=ELEMENT["Tide"]):
    glass = poly(t.pts([(-11, -14), (11, -14), (2, 0), (11, 14), (-11, 14), (-2, 0)]))
    part(cv, glass, pal((236, 248, 255), (190, 220, 240), (140, 180, 210), (90, 120, 160), (50, 70, 110)))
    sand_top = poly(t.pts([(-6, -7), (6, -7), (1, 0), (-1, 0)]))
    sand_bot = poly(t.pts([(0, 3), (8, 12), (-8, 12)]))
    part(cv, sand_top | sand_bot, p, outline=False)
    cv.put(stroke(t.pts([(0, 0), (0, 8)]), 1) & ~sand_bot, p[1])
    for v in (-17, 15):
        part(cv, poly(t.pts([(-15, v), (15, v), (15, v + 3), (-15, v + 3)])), GOLDP)


def g_shield_down(cv, t: T):
    part(cv, heater(t, 14, -15, 16), STEEL)
    crack = stroke(t.pts([(-2, -15), (2, -7), (-3, 0), (2, 7), (-1, 15)]), 2)
    cv.put(crack & heater(t, 14, -15, 16), OUTLINE)
    down_arrow(cv, t, 12, 9)


def g_sword_down(cv, t: T):
    blade = poly(t.pts([(-6, 8), (4, -2), (6, -6), (8, -2), (-8, 6)]))
    part(cv, blade, STEEL)
    tip = poly(t.pts([(9, -9), (14, -14), (16, -16), (11, -7)]))
    part(cv, tip, STEEL)
    part(cv, poly(t.pts([(-13, 3), (-11, 1), (-1, 11), (-3, 13)])), GOLDP)
    part(cv, poly(t.pts([(-9, 10), (-7, 12), (-13, 18), (-15, 16)])), LEATHER)
    down_arrow(cv, t, 12, 9)


def g_rally(cv, t: T):
    """Hiệu Triệu (Cường Lực cho cả đội): cờ hiệu và mũi tên lên."""
    part(cv, poly(t.pts([(-12, -17), (-9, -17), (-9, 18), (-12, 18)])), LEATHER)
    flag = poly(t.pts([(-9, -15), (13, -15), (8, -8), (13, -1), (-9, -1)]))
    part(cv, flag, HEART)
    part(cv, disc(*t(-10.5, -18), 2.5 * t.s), GOLDP)
    down_arrow(cv, t, 9, 10, UPGREEN, up=True)


def g_orb(cv, t: T, p):
    part(cv, disc(*t(0, 0), 13 * t.s), p)
    part(cv, arc(*t(0, 0), 9 * t.s, 2.5 * t.s, 200, 470), (p[0], p[0], p[1], p[1], p[2]), outline=False)


STATUS_GLYPH = {
    "burn": lambda cv, t: g_flame(cv, t),
    "bleed": g_bleed,
    "frostbite": lambda cv, t: g_snowflake(cv, t),
    "slow": lambda cv, t: g_hourglass(cv, t),
    "def_down": g_shield_down,
    "atk_down": g_sword_down,
    "atk_up": g_rally,
}


# ------------------------------------------------------------------ huy hiệu riêng của từng Anh Hùng


def m_wind(cv, t, p):
    pts = []
    for k in range(40):
        a = k / 39 * math.pi * 2.6
        r = 1.5 + 8.5 * k / 39
        pts.append((math.cos(a + 1.2) * r, math.sin(a + 1.2) * r))
    part(cv, stroke(t.pts(pts), 2.8), p)
    part(cv, stroke(t.pts([(-11, 6), (-4, 9.5), (6, 10)]), 2.2), p)


def m_brush(cv, t, p):
    part(cv, stroke(t.pts([(9, -10), (0, -1)]), 3.2), LEATHER)
    part(cv, poly(t.pts([(-1, -4), (3, 0), (-1, 3), (-4, 0)])), STEEL)
    part(cv, poly(t.pts([(-3, -1), (1, 3), (-5, 9), (-10, 10), (-9, 5)])), p)
    part(cv, disc(*t(7, 6), 3 * t.s) | poly(t.pts([(7, -1), (9.6, 5), (4.4, 5)])), p)


def m_coin(cv, t, p):
    part(cv, disc(*t(-4, 4), 7.5 * t.s), (p[1], p[2], p[3], p[3], p[4]))
    front = disc(*t(2, -2), 8.5 * t.s)
    hole = poly(t.pts([(-0.5, -4.5), (4.5, -4.5), (4.5, 0.5), (-0.5, 0.5)]))
    part(cv, front & ~hole, p)
    cv.put(dilate(hole, 1, diag=False) & ~hole & front, p[3])


def m_aim(cv, t, p):
    cx, cy = t(0, 0)
    ring_m = arc(cx, cy, 9 * t.s, 2.6 * t.s, 0, 360)
    ticks = stroke(t.pts([(0, -12), (0, -6)]), 2.2) | stroke(t.pts([(0, 6), (0, 12)]), 2.2) | stroke(t.pts([(-12, 0), (-6, 0)]), 2.2) | stroke(t.pts([(6, 0), (12, 0)]), 2.2)
    part(cv, ring_m | ticks, p)
    part(cv, disc(cx, cy, 2 * t.s), (p[0], p[0], p[0], p[1], p[1]))


def m_crescents(cv, t, p):
    for sgn in (-1, 1):
        blade = slash_poly(t, (sgn * 9, -11), (-sgn * 8, 8), -sgn * 5, 4.2, n=10)
        part(cv, blade, p)
        part(cv, stroke(t.pts([(-sgn * 8, 8), (-sgn * 11, 11)]), 2.6), LEATHER)


def m_wave(cv, t, p):
    curl = disc(*t(0, 0), 10 * t.s) & ~disc(*t(3.5, -2.5), 7 * t.s) & (Y < t(0, 6)[1])
    part(cv, curl, p)
    base = poly(t.pts([(-12, 5), (-6, 3), (0, 6), (6, 3), (12, 5), (12, 11), (-12, 11)]))
    part(cv, base, p)


def m_eye(cv, t, p):
    lens = disc(*t(0, 9), 13 * t.s) & disc(*t(0, -9), 13 * t.s) & (abs(X + .5 - t(0, 0)[0]) < 12 * t.s)
    part(cv, lens, (p[0], p[0], p[1], p[2], p[3]))
    iris = disc(*t(0, 0), 4.5 * t.s)
    part(cv, iris, p, outline=False)
    cv.put(poly(t.pts([(0, -4.5), (1.2, 0), (0, 4.5), (-1.2, 0)])), OUTLINE)


def m_heat(cv, t, p):
    tube = poly(t.pts([(-3, -12), (3, -12), (3, 4), (-3, 4)])) | disc(*t(0, -12), 3 * t.s)
    bulb = disc(*t(0, 7), 5.5 * t.s)
    part(cv, tube | bulb, CREAM)
    cv.put(poly(t.pts([(-1, -6), (1, -6), (1, 5), (-1, 5)])) | disc(*t(0, 7), 3.5 * t.s), p[2])
    cv.put(disc(*t(-1, 6), 1.2 * t.s), p[0])
    for v in (-9, -5, -1):
        cv.put(stroke(t.pts([(5, v), (8, v)]), 1.2), p[1])


def m_note(cv, t, p):
    heads = disc(*t(-7, 7), 4 * t.s, 3 * t.s) | disc(*t(5, 4), 4 * t.s, 3 * t.s)
    stems = poly(t.pts([(-4.5, 7), (-2.5, 7), (-2.5, -11), (-4.5, -11)])) | poly(t.pts([(7.5, 4), (9.5, 4), (9.5, -13), (7.5, -13)]))
    beam = poly(t.pts([(-4.5, -11), (9.5, -14), (9.5, -9), (-4.5, -6)]))
    part(cv, heads | stems | beam, p)


def m_eclipse(cv, t, p):
    rays(cv, t, p, n=8, r0=6, r1=13, w=2)
    part(cv, disc(*t(0, 0), 8.5 * t.s), (p[0], p[0], p[1], p[1], p[2]))
    cv.put(disc(*t(3, -2), 7 * t.s) & disc(*t(0, 0), 8.5 * t.s), p[4])


def m_plates(cv, t, p):
    for u, v in ((-5, 4), (5, 4), (0, -5)):
        h = poly(t.pts([(u + math.cos(math.radians(30 + 60 * k)) * 5.6, v + math.sin(math.radians(30 + 60 * k)) * 5.6) for k in range(6)]))
        part(cv, h, p)


def m_clock(cv, t, p):
    cx, cy = t(0, 0)
    part(cv, disc(cx, cy, 11 * t.s), (p[1], p[2], p[2], p[3], p[4]))
    part(cv, disc(cx, cy, 8 * t.s), CREAM, outline=False)
    for u, v in ((0, -6.5), (6.5, 0), (0, 6.5), (-6.5, 0)):
        cv.put(disc(*t(u, v), .9 * t.s), p[3])
    cv.put(stroke(t.pts([(0, 0), (0, -6)]), 1.6) | stroke(t.pts([(0, 0), (4.5, 1)]), 1.6), OUTLINE)


def m_afterimage(cv, t, p):
    def blade(du, dv):
        return slash_poly(t, (11 + du, -13 + dv), (-9 + du, 9 + dv), 2, 3.2, n=10) | stroke(t.pts([(-9 + du, 9 + dv), (-12 + du, 12 + dv)]), 2.6)
    for k, (du, dv) in enumerate(((-7, 4), (-3.5, 2))):
        part(cv, blade(du, dv), (p[3 - k], p[3 - k], p[3 - k], p[4], p[4]), outline=False)
    part(cv, blade(0, 0), (p[0], p[0], p[1], p[1], p[2]))
    part(cv, poly(t.pts([(-10, 5), (-5, 10), (-6, 11), (-11, 6)])), GOLDP)


MOTIF = {
    "gustave_blade": m_wind, "celine_prism": m_brush, "bastian_aegis": m_coin, "lyra_frostbow": m_aim,
    "kestrel_dune": m_crescents, "nereus_tide": m_wave, "corvus_night": m_eye, "ignis_valkyrie": m_heat,
    "marina_abyss": m_note, "aurelia_eclipse": m_eclipse, "seraph_glacier": m_plates, "lumina_chrono": m_clock,
    "jung_afterglow": m_afterimage,
}


def crest(cv, t: T, perk, hp, metal):
    """Huy hiệu đổi luật: p1 huy chương tròn, p2 khiên gia huy, p3 sao tám cánh."""
    field = (hp[2], hp[3], hp[3], hp[4], hp[4])
    if perk == "p1":
        outer = disc(*t(0, 0), 17 * t.s)
        part(cv, outer, metal)
        part(cv, disc(*t(0, 0), 13.5 * t.s), field)
    elif perk == "p2":
        part(cv, heater(t, 16, -17, 19), metal)
        part(cv, heater(t, 12.5, -13.5, 14.5), field)
    else:
        star = np.zeros((N, N), bool)
        for k in range(8):
            a = math.radians(k * 45 - 90)
            b1, b2 = a - math.radians(22.5), a + math.radians(22.5)
            star |= poly(t.pts([(0, 0), (math.cos(b1) * 9, math.sin(b1) * 9), (math.cos(a) * 19, math.sin(a) * 19), (math.cos(b2) * 9, math.sin(b2) * 9)]))
        part(cv, star, metal)
        part(cv, disc(*t(0, 0), 12.5 * t.s), field)
    return T(*t(0, 0 if perk != "p2" else -1), t.s * (1.0 if perk != "p3" else 0.92))


# ------------------------------------------------------------------ khung, nền, đá


def sd_shape(shape):
    """Khoảng cách có dấu tới mép khung (dương = bên trong)."""
    if shape == "circle":
        return 30.5 - np.hypot(XC - 32, YC - 32)
    if shape == "hex":
        a = 31 * math.cos(math.radians(30))
        d = np.full((N, N), -1e9)
        for k in range(6):
            ang = math.radians(k * 60)
            d = np.maximum(d, (XC - 32) * math.cos(ang) + (YC - 32) * math.sin(ang))
        return np.minimum(a - d, 31.5 - np.abs(YC - 32))
    x0, y0, x1, y1, ch = 1, 1, 63, 63, 12
    d = np.minimum.reduce([XC - x0, x1 - XC, YC - y0, y1 - YC])
    for cx, cy, sx, sy in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
        d = np.minimum(d, ((XC - cx) * sx + (YC - cy) * sy - ch) / math.sqrt(2))
    return d


RIM = 4


def stud(cv, x, y, metal, r=1.6):
    m = disc(x, y, r)
    part(cv, m, metal)


def gem(cv, x, y, p, r=3.2):
    m = poly([(x, y - r - .5), (x + r, y), (x, y + r + .5), (x - r, y)])
    part(cv, m, p)
    cv.put(poly([(x - .2, y - r + .6), (x - r + 1.2, y), (x - .2, y + .2)]) & m, p[0])


def frame(cv, shape, tier, branch, hp):
    metal = TIER[tier]
    bg = BRANCH[branch]
    sd = sd_shape(shape)
    tl = ((XC - 32) + (YC - 32)) < 0
    k = sd - 1
    cv.put((sd >= 0) & (sd < 1), OUTLINE)
    rim = (sd >= 1) & (sd < 1 + RIM)
    for lo, hi_, a, b in ((0, 1, 0, 3), (1, 2, 1, 2), (2, 3, 2, 2), (3, RIM, 3, 4)):
        band = rim & (k >= lo) & (k < hi_)
        cv.put(band & tl, metal[a])
        cv.put(band & ~tl, metal[b])
    lip = (sd >= 1 + RIM) & (sd < 2 + RIM)
    cv.put(lip, OUTLINE)
    plate = sd >= 2 + RIM
    # nền: sáng dần vào tâm, ranh giới các dải đan ô cờ, vài đốm sao rất nhạt
    r = np.hypot(XC - 32, YC - 31)
    checker = ((X + Y) & 1) == 0
    tone = np.where(r < 11, 2, np.where(r < 19, 1, 0))
    tone = np.where((np.abs(r - 11) < .9) & checker, 1, tone)
    tone = np.where((np.abs(r - 19) < .9) & checker, 0, tone)
    for i in range(3):
        cv.put(plate & (tone == i), bg[i])
    h = (X * 73856093 ^ Y * 19349663) % 97
    cv.blend(plate & (h == 0) & (r > 14), bg[3], .35)
    # mép trong của nền bắt chút ánh nhánh (dưới-phải) để nút trông lõm vào khung
    inner = plate & (sd < 3 + RIM) & ~tl
    cv.blend(inner, bg[3], .25)
    return plate, metal


def ornaments(cv, shape, tier, metal, hp):
    """Tầng càng cao, khung càng nhiều đinh và đá."""
    if shape == "circle":
        for x, y in ((32, 61), (3, 32), (61, 32)):
            stud(cv, x, y, metal)
    elif shape == "hex":
        for x, y in ((5.5, 18), (58.5, 18), (5.5, 46), (58.5, 46)):
            stud(cv, x, y, metal)
        if tier >= 5:
            gem(cv, 32, 60.5, hp, 2.6)
    else:
        corners = ((7.5, 7.5), (56.5, 7.5), (7.5, 56.5), (56.5, 56.5))
        if tier >= 3:
            for x, y in corners:
                stud(cv, x, y, metal)
        if tier >= 4:
            for x, y in ((3.5, 32), (60.5, 32)):
                stud(cv, x, y, metal, 1.3)
        if tier >= 5:
            for x, y in corners:
                gem(cv, x, y, hp if tier == 6 else metal, 2.4)
        if tier >= 6:
            gem(cv, 32, 60.5, hp, 2.6)
    # đá màu Anh Hùng ở đỉnh khung
    gem(cv, 32, 3.6, hp, 3.4)


def glow(cv, glyph, plate, color):
    m = glyph.mask
    r1 = dilate(m, 1) & ~m & plate
    r2 = dilate(m, 2) & ~dilate(m, 1) & plate
    r3 = dilate(m, 3) & ~dilate(m, 2) & plate & (((X + Y) & 1) == 0)
    cv.blend(r1, color, .55)
    cv.blend(r2, color, .3)
    cv.blend(r3, color, .18)


# ------------------------------------------------------------------ ghép một nút


def badge(cv, kind, p):
    """Dấu phụ ở góc dưới-phải (khi nút có hai tác dụng)."""
    cx, cy = 46, 46
    part(cv, disc(cx, cy, 10.5), (p[1], p[2], p[2], p[3], p[3]))
    part(cv, disc(cx, cy, 8), (p[4], p[4], p[4], p[4], p[4]), outline=False)
    t = T(cx, cy, .5)
    if kind == "break":
        m = poly(t.pts([(-2, -14), (-11, 0), (-2, 13), (-4, 5), (0, 0), (-4, -6)])) | poly(t.pts([(3, -14), (2, -7), (6, -1), (2, 5), (4, 13), (12, 0)]))
        part(cv, m, CREAM)
    elif kind == "crit":
        sparkle(cv, t, 0, 0, 13, GOLDP)


def classify(node):
    """Chọn hình cho nút: trả về (khung, hàm vẽ, màu quầng, dấu phụ)."""
    mods = node["mods"]
    kinds = [m["kind"] for m in mods]
    first = mods[0]
    sk = first.get("skill")
    el = ELEMENT.get((sk or {}).get("element") or node["element"], ELEMENT["Solar"])
    shape = "circle" if node["branch"] == "R" else "hex" if "kit_perk" in kinds else "square"
    if "kit_perk" in kinds:
        return shape, ("perk", first["perk"]), None, None
    if "charge_basic" in kinds or "start_charge" in kinds:
        return shape, ("charge",), None, None
    if kinds[0] == "stat_pct":
        stats = [m["stat"] for m in mods]
        if "atk" in stats:
            g = ("sword", any(s.startswith("crit") for s in stats))
        elif "hp" in stats and "def" in stats:
            g = ("shield_heart",)
        elif "spd" in stats:
            g = ("boot",)
        else:
            g = ({"hp": "heart", "def": "shield", "eva": "feather"}.get(stats[0], "star"),)
        return shape, g, (255, 236, 190), None
    if kinds[0] == "skill_effect":
        st = first["effect"].get("status", "")
        return shape, ("status", st), STATUS_PAL.get(st, el)[1], None
    ult = sk and sk.get("slot") == 3
    offensive = sk and sk.get("offensive")
    main = {"skill_power": "power" if offensive else "bless", "skill_break": "break", "skill_ap": "ap", "skill_hit": "hit"}[kinds[0]]
    extra = "break" if "skill_break" in kinds[1:] else None
    if main == "power" and extra:
        main, extra = "power_break", None
    aftershock = node["tier"] == 5 and node["branch"] == "C"
    if aftershock and main == "hit":
        main = "impact"
    if main == "bless" and ult and not aftershock:
        main = "bless_ult"
    return shape, ("skill", main, el, bool(ult), aftershock), el[1], extra


def draw_node(node, hero):
    hp = hero_pal(hero["accent"])
    shape, g, glow_col, extra = classify(node)
    cv = Cv()
    plate, metal = frame(cv, shape, node["tier"], node["branch"], hp)
    glyph = Cv()
    t = T(32, 32.5, 1.08) if not extra else T(29.5, 30, .98)
    kind = g[0]
    if kind == "perk":
        inner = crest(glyph, T(32, 32.5, 1.0), g[1], hp, TIER[node["tier"]])
        MOTIF[hero["heroId"]](glyph, inner, hp)
        glow_col = hp[1]
    elif kind == "charge":
        tt = T(32, 32.5, 1.0)
        cx, cy = tt(0, 0)
        ring_m = arc(cx, cy, 20, 4.5, 210, 330) | arc(cx, cy, 20, 4.5, 30, 150)
        heads = poly(tt.pts([(11, -21), (21, -12), (9, -10)])) | poly(tt.pts([(-11, 21), (-21, 12), (-9, 10)]))
        part(glyph, ring_m | heads, hp)
        part(glyph, disc(cx, cy, 12), (hp[1], hp[2], hp[3], hp[3], hp[4]))
        MOTIF[hero["heroId"]](glyph, T(cx, cy, .82), (hp[0], hp[0], hp[1], hp[2], hp[3]))
        glow_col = hp[1]
    elif kind == "sword":
        g_sword(glyph, t, g[1])
    elif kind == "shield_heart":
        g_shield_heart(glyph, t)
    elif kind == "boot":
        g_boot(glyph, t)
    elif kind in ("heart", "shield", "feather", "star"):
        {"heart": g_heart, "shield": g_shield, "feather": g_feather, "star": g_star}[kind](glyph, t)
    elif kind == "status":
        STATUS_GLYPH.get(g[1], lambda c, tt: g_orb(c, tt, ELEMENT.get(node["element"], ELEMENT["Solar"])))(glyph, t)
    else:
        _, main, el, ult, aftershock = g
        if aftershock:
            rings(glyph, t, el)
        elif ult:
            rays(glyph, t, el)
        {"power": g_power, "bless": g_bless, "break": g_break, "ap": g_ap, "hit": g_hit, "power_break": g_power_break, "impact": g_impact, "bless_ult": g_bless_ult}[main](glyph, t, el)
    glow(cv, glyph, plate, glow_col)
    cv.over(glyph)
    if extra:
        badge(cv, extra, g[2] if kind == "skill" else ELEMENT["Solar"])
    ornaments(cv, shape, node["tier"], metal, hp)
    return Image.fromarray(cv.a, "RGBA")


# ------------------------------------------------------------------ đọc cây thật từ shared/src

DUMP_JS = r"""
const S = require(process.argv[2]);
const out = S.EXPEDITION_HEROES.map((h) => ({
  heroId: h.heroId, element: h.element, accent: h.accentHex,
  nodes: S.EXPEDITION_SKILL_TREES[h.heroId].map((n) => ({
    nodeId: n.nodeId, tier: n.tier, branch: n.branch, element: h.element,
    mods: n.mods.map((m) => {
      const sk = m.skillId ? S.EXPEDITION_SKILLS_BY_ID[m.skillId] : null;
      return { ...m, skill: sk ? { element: sk.element, slot: h.skillIds.indexOf(m.skillId), offensive: sk.targetScope === 'single_enemy' || sk.targetScope === 'all_enemies' } : null };
    }),
  })),
}));
process.stdout.write(JSON.stringify(out));
"""


def load_tree():
    esbuild = ROOT / "client" / "node_modules" / ".bin" / "esbuild"
    if not esbuild.exists():
        raise SystemExit("Thiếu esbuild: chạy npm install trong client/ trước.")
    with tempfile.TemporaryDirectory() as tmp:
        bundle = Path(tmp) / "shared.cjs"
        subprocess.run([str(esbuild), str(ROOT / "shared" / "src" / "index.ts"), "--bundle", "--platform=node", "--format=cjs",
                        "--log-level=error", f"--outfile={bundle}"], check=True)
        js = Path(tmp) / "dump.cjs"
        js.write_text(DUMP_JS, encoding="utf-8")
        res = subprocess.run(["node", str(js), str(bundle)], check=True, capture_output=True, text=True)
    return json.loads(res.stdout)


def render(heroes):
    columns = len(ORDER)
    atlas = Image.new("RGBA", (columns * N, len(heroes) * N))
    positions = {}
    seen = {}
    for row, hero in enumerate(heroes):
        by_tail = {n["nodeId"].split(":")[1]: n for n in hero["nodes"]}
        extra = sorted(set(by_tail) - set(ORDER))
        if extra:
            raise SystemExit(f"{hero['heroId']}: nút lạ chưa có chỗ trong atlas: {extra}")
        for col, tail in enumerate(ORDER):
            node = by_tail.get(tail)
            if not node:
                continue
            tile = draw_node(node, hero)
            key = tile.tobytes()
            if key in seen:
                raise SystemExit(f"Icon trùng hệt nhau: {node['nodeId']} và {seen[key]}")
            seen[key] = node["nodeId"]
            atlas.paste(tile, (col * N, row * N))
            positions[node["nodeId"]] = [col, row]
    return atlas, {"cell": N, "columns": columns, "rows": len(heroes), "positions": positions}


def previews(atlas, heroes, out: Path):
    out.mkdir(parents=True, exist_ok=True)
    bg = (30, 27, 38, 255)

    def on_bg(im):
        b = Image.new("RGBA", im.size, bg)
        b.alpha_composite(im)
        return b

    # từng nhóm 4 Anh Hùng, 16 nút một hàng, phóng ×1 (ô 64)
    for i in range(0, len(heroes), 4):
        crop = atlas.crop((0, i * N, atlas.width, min(atlas.height, (i + 4) * N)))
        on_bg(crop).save(out / f"tree-icons-rows{i // 4 + 1}.png")
    # 8 nút đầu và 8 nút sau của một Anh Hùng, phóng ×2
    for row in (0, 5):
        for half in (0, 1):
            crop = atlas.crop((half * 8 * N, row * N, (half + 1) * 8 * N, (row + 1) * N))
            on_bg(crop).resize((crop.width * 2, crop.height * 2), Image.Resampling.NEAREST).save(out / f"tree-icons-{heroes[row]['heroId']}-{half + 1}.png")
    # cỡ 32 px (thu nhỏ như trên màn hình nhỏ) rồi phóng ×2 để soi
    small = atlas.resize((atlas.width // 2, atlas.height // 2), Image.Resampling.BOX)
    on_bg(small).resize((small.width * 2, small.height * 2), Image.Resampling.NEAREST).save(out / "tree-icons-at32.png")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", type=Path, help="thư mục ghi ảnh xem trước phóng to")
    ap.add_argument("--dry", action="store_true", help="không ghi vào bundle")
    args = ap.parse_args()
    heroes = load_tree()
    atlas, meta = render(heroes)
    if not args.dry:
        (BUNDLE / "ui").mkdir(parents=True, exist_ok=True)
        atlas.save(BUNDLE / "ui" / "tree-icons.png", optimize=True)
        (BUNDLE / "ui" / "tree-icons.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    if args.preview:
        previews(atlas, heroes, args.preview)
    print(f"{len(meta['positions'])} icon nút cây kỹ năng, atlas {atlas.width}×{atlas.height}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
