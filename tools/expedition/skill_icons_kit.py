"""Bộ công cụ vẽ icon kỹ năng (ô 96×96, pixel art, không làm mờ).

Mỗi vật thể là một mặt nạ (mask) tô bằng một dải màu 5 tông: 0 sâu, 1 tối, 2 giữa, 3 sáng, 4 lóe.
Cách tô mặc định: sáng trên-trái, bóng dưới-phải, viền tối 1 px quanh từng vật (tách các lớp chồng nhau).
Quầng sáng nguyên tố vẽ thành bậc (không dùng blur), có chấm caro ở bậc ngoài cùng.
Khung theo loại ô: đánh thường tròn, chủ động vuông vát, tuyệt kỹ vàng chạm trổ có ngọc, nội tại lục giác.
"""

from __future__ import annotations

import math

import numpy as np
from PIL import Image, ImageDraw

CELL = 96
C = CELL / 2  # tâm ô
INK = (22, 16, 32)


def _r(*cols):
    return tuple(tuple(c) for c in cols)


# ------------------------------------------------------------------ bảng màu
ELEM = {
    "Verdant": _r((14, 50, 42), (26, 100, 68), (50, 166, 94), (128, 224, 126), (216, 255, 196)),
    "Solar": _r((96, 48, 14), (178, 104, 22), (238, 172, 44), (255, 222, 104), (255, 250, 214)),
    "Pyre": _r((78, 16, 22), (160, 38, 26), (234, 94, 34), (255, 170, 62), (255, 238, 160)),
    "Frost": _r((26, 46, 106), (46, 102, 178), (98, 172, 238), (178, 226, 255), (242, 252, 255)),
    "Tide": _r((10, 34, 88), (18, 80, 158), (30, 142, 214), (98, 208, 242), (210, 250, 255)),
    "Astral": _r((38, 18, 76), (84, 44, 148), (150, 98, 226), (208, 164, 255), (248, 232, 255)),
    "Dawn": _r((88, 22, 36), (178, 58, 42), (252, 126, 46), (255, 194, 106), (255, 242, 200)),
}
STEEL = _r((40, 44, 62), (88, 96, 120), (150, 160, 182), (208, 216, 230), (250, 252, 255))
GOLD = _r((92, 52, 18), (162, 104, 30), (224, 168, 52), (255, 218, 112), (255, 248, 204))
BRONZE = _r((62, 36, 30), (118, 72, 44), (178, 118, 64), (224, 170, 104), (250, 224, 162))
WOOD = _r((50, 28, 20), (94, 56, 34), (142, 90, 52), (186, 132, 78), (224, 180, 122))
LEATHER = _r((46, 24, 24), (90, 46, 38), (134, 74, 52), (178, 112, 74), (216, 158, 112))
STONE = _r((36, 34, 48), (70, 66, 86), (108, 104, 126), (152, 148, 168), (202, 200, 216))
IVORY = _r((92, 80, 72), (162, 148, 128), (214, 204, 182), (242, 236, 218), (255, 255, 250))
RED = _r((72, 10, 26), (142, 24, 42), (216, 50, 66), (250, 112, 122), (255, 204, 204))
SHADOW = _r((12, 8, 22), (28, 20, 44), (50, 38, 76), (80, 66, 112), (124, 108, 156))
WHITE = _r((112, 112, 134), (172, 176, 198), (222, 226, 240), (246, 248, 255), (255, 255, 255))
CORAL = _r((92, 24, 46), (172, 52, 74), (238, 106, 114), (255, 162, 150), (255, 222, 206))
HEAL = _r((16, 62, 32), (36, 122, 58), (72, 192, 92), (152, 242, 150), (232, 255, 222))
PINK = _r((82, 10, 52), (162, 30, 102), (242, 72, 162), (255, 142, 202), (255, 222, 242))
CYAN = _r((10, 52, 72), (20, 112, 142), (40, 202, 222), (142, 242, 250), (232, 255, 255))
VIOLET = _r((40, 12, 60), (92, 30, 120), (156, 64, 200), (210, 130, 250), (246, 214, 255))
RUNE = _r((34, 38, 58), (64, 72, 100), (106, 118, 150), (152, 166, 198), (212, 222, 242))
TEAL = _r((10, 50, 50), (18, 100, 96), (34, 160, 146), (110, 220, 196), (210, 255, 240))

_B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], float) / 16 - 0.47
BAYER = np.tile(_B4, (CELL // 4, CELL // 4))
YY, XX = np.mgrid[0:CELL, 0:CELL].astype(float)
CHECK = ((XX + YY) % 2 == 0)


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def lift(pal, k):
    """Dải màu sáng hơn (k>0) hoặc tối hơn (k<0)."""
    tgt = (255, 255, 255) if k > 0 else INK
    return tuple(mix(c, tgt, abs(k)) for c in pal)


# ------------------------------------------------------------------ phép trên mặt nạ
def shift(m, dx, dy):
    """out[y, x] = m[y - dy, x - dx]"""
    out = np.zeros_like(m)
    h, w = m.shape
    if abs(dx) >= w or abs(dy) >= h:
        return out
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = m[max(-dy, 0):h + min(-dy, 0), max(-dx, 0):w + min(-dx, 0)]
    return out


def dil4(m):
    return m | shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1)


def dil8(m):
    d = dil4(m)
    return d | shift(m, 1, 1) | shift(m, -1, -1) | shift(m, 1, -1) | shift(m, -1, 1)


def ero4(m):
    return m & shift(m, 1, 0) & shift(m, -1, 0) & shift(m, 0, 1) & shift(m, 0, -1)


def grow(m, n):
    for i in range(n):
        m = dil8(m) if i % 2 else dil4(m)
    return m


def run_len(m, dx, dy, k_max=40):
    run = m.copy()
    d = np.zeros(m.shape, int)
    for k in range(1, k_max + 1):
        run &= shift(m, k * dx, k * dy)
        if not run.any():
            break
        d += run
    return d


def inner_dist(m, k_max=8):
    d = np.zeros(m.shape, int)
    cur = m
    for _ in range(k_max):
        cur = ero4(cur)
        if not cur.any():
            break
        d += cur
    return d


def _mask(fn):
    im = Image.new("L", (CELL, CELL))
    fn(ImageDraw.Draw(im))
    return np.array(im) > 127


def _p(pts):
    return [(float(x), float(y)) for x, y in pts]


def m_poly(pts):
    return _mask(lambda d: d.polygon(_p(pts), fill=255))


def m_ellipse(cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    return _mask(lambda d: d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255))


def m_disc(cx, cy, r):
    return (XX + .5 - cx) ** 2 + (YY + .5 - cy) ** 2 <= r * r


def m_ring(cx, cy, r, w):
    d = np.hypot(XX + .5 - cx, YY + .5 - cy)
    return (d <= r) & (d > r - w)


def m_line(pts, w):
    """Nét dày w, đầu và khớp tròn."""
    def fn(d):
        p = _p(pts)
        d.line(p, fill=255, width=max(1, int(round(w))))
        if w >= 3:
            for x, y in p:
                d.ellipse([x - w / 2 + .5, y - w / 2 + .5, x + w / 2 - .5, y + w / 2 - .5], fill=255)
    return _mask(fn)


def m_rect(x0, y0, x1, y1):
    return (XX >= x0) & (XX <= x1) & (YY >= y0) & (YY <= y1)


def arc_pts(cx, cy, r, a0, a1, n=32, ry=None):
    ry = r if ry is None else ry
    return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * r, cy + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * ry) for i in range(n + 1)]


def m_crescent(cx, cy, r, a0, a1, w, taper=True, ry=None):
    """Dải cong (vệt chém) từ góc a0 tới a1, dày nhất ở giữa nếu taper."""
    ry = r if ry is None else ry
    out, inn = [], []
    n = 40
    for i in range(n + 1):
        t = i / n
        a = math.radians(a0 + (a1 - a0) * t)
        th = w * (math.sin(math.pi * t) ** .8 if taper else 1)
        out.append((cx + math.cos(a) * r, cy + math.sin(a) * ry))
        inn.append((cx + math.cos(a) * (r - th), cy + math.sin(a) * (ry - th * ry / r)))
    return m_poly(out + inn[::-1])


def m_star(cx, cy, r, ri, n, rot=-90):
    pts = []
    for i in range(n * 2):
        rr = r if i % 2 == 0 else ri
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    return m_poly(pts)


def m_taper(p0, p1, w0, w1):
    """Hình thang dọc đoạn p0→p1, rộng w0 ở đầu, w1 ở cuối."""
    (x0, y0), (x1, y1) = p0, p1
    n = math.hypot(x1 - x0, y1 - y0) or 1
    px, py = -(y1 - y0) / n, (x1 - x0) / n
    return m_poly([(x0 + px * w0 / 2, y0 + py * w0 / 2), (x1 + px * w1 / 2, y1 + py * w1 / 2),
                   (x1 - px * w1 / 2, y1 - py * w1 / 2), (x0 - px * w0 / 2, y0 - py * w0 / 2)])


def inset(pts, d):
    """Co một đa giác lồi (thứ tự theo chiều kim đồng hồ trên màn hình) vào trong d px."""
    n = len(pts)
    lines = []
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        ln = math.hypot(x1 - x0, y1 - y0)
        nx, ny = -(y1 - y0) / ln, (x1 - x0) / ln  # pháp tuyến hướng vào trong (chiều kim đồng hồ, trục y xuống)
        lines.append(((x0 + nx * d, y0 + ny * d), (x1 - x0, y1 - y0)))
    out = []
    for i in range(n):
        (p, r), (q, s) = lines[i - 1], lines[i]
        cross = r[0] * s[1] - r[1] * s[0]
        t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / cross
        out.append((p[0] + r[0] * t, p[1] + r[1] * t))
    return out


def chamfer_box(x0, y0, x1, y1, c):
    return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]


HEX = [(48, 3), (89, 26.5), (89, 69.5), (48, 93), (7, 69.5), (7, 26.5)]
ULT_BOX = chamfer_box(3, 3, 92.99, 92.99, 17)
ACT_BOX = chamfer_box(4, 4, 91.99, 91.99, 13)


# ------------------------------------------------------------------ icon
class Icon:
    def __init__(self, element: str, slot: str):
        self.el = element
        self.E = ELEM[element]
        self.slot = slot
        self.layers = {k: np.zeros((CELL, CELL, 4), np.uint8) for k in ("bg", "art", "over")}
        self.target = "art"

    # ---------------------------------------------- tô
    def _tone(self, m, shade, light, tones, center, hi):
        if shade == "flat":
            return np.full(m.shape, tones if isinstance(tones, int) else 2)
        if shade == "bevel":
            dx, dy = light
            a = run_len(m, dx, dy)
            b = run_len(m, -dx, -dy)
            t = (a + .5) / (a + b + 1)
            v = 1 - t + BAYER * .2
            tone = np.where(v > .68, 3, np.where(v > .36, 2, 1))
            tone[b == 0] = 1
            tone[a == 0] = 4 if hi else 3
            tone[(a == 0) & (b == 0)] = 3
            return tone
        if shade == "core":  # năng lượng: rìa giữa, lõi sáng lóe
            d = inner_dist(m, 6) + BAYER * .9
            return np.where(d >= 2.6, 4, np.where(d >= .9, 3, 2))
        if shade == "radial":
            cx, cy, r = center
            d = np.hypot(XX + .5 - cx, YY + .5 - cy) / r + BAYER * .16
            return np.where(d < .28, 4, np.where(d < .6, 3, np.where(d < .95, 2, 1)))
        if shade == "grad":  # theo trục: tones = (p0, p1) tông 4 → 1
            (x0, y0), (x1, y1) = tones
            vx, vy = x1 - x0, y1 - y0
            t = ((XX + .5 - x0) * vx + (YY + .5 - y0) * vy) / (vx * vx + vy * vy) + BAYER * .14
            return np.where(t < .2, 4, np.where(t < .45, 3, np.where(t < .78, 2, 1)))
        raise ValueError(shade)

    def _put(self, m, colour, alpha=255, layer=None):
        L = self.layers[layer or self.target]
        if alpha >= 255:
            L[m, :3] = colour
            L[m, 3] = 255
            return
        a = alpha / 255
        dst_a = L[m, 3:4] / 255
        out_a = a + dst_a * (1 - a)
        rgb = (np.array(colour, float) * a + L[m, :3] * dst_a * (1 - a)) / np.maximum(out_a, 1e-6)
        L[m, :3] = rgb.astype(np.uint8)
        L[m, 3] = (out_a[:, 0] * 255).astype(np.uint8)

    def glow(self, m, colour=None, size=1.0, strength=1.0):
        """Quầng sáng theo bậc quanh mặt nạ (không blur)."""
        colour = colour or self.E[3]
        r1, r2, r3 = (max(1, round(v * size)) for v in (2, 4, 7))
        g1, g2, g3 = grow(m, r1), grow(m, r2), grow(m, r3)
        self._put(g3 & ~g2 & CHECK, colour, int(90 * strength))
        self._put(g2 & ~g1, colour, int(95 * strength))
        self._put(g1 & ~m, colour, int(165 * strength))

    def paint(self, m, pal, shade="bevel", outline=INK, glow=None, light=(1, 1), tones=None, center=None, hi=True,
              out8=False, layer=None):
        if m is None or not m.any():
            return m
        prev = self.target
        if layer:
            self.target = layer
        if glow:
            self.glow(m, glow if isinstance(glow, tuple) else None)
        if outline is not None:
            o = (dil8(m) if out8 else dil4(m)) & ~m
            self._put(o, outline)
        tone = self._tone(m, shade, light, tones, center, hi)
        for t in range(5):
            sel = m & (tone == t)
            if sel.any():
                self._put(sel, pal[t])
        self.target = prev
        return m

    def px(self, x, y, colour, layer=None):
        x, y = int(x), int(y)
        if 0 <= x < CELL and 0 <= y < CELL:
            self.layers[layer or self.target][y, x] = (*colour, 255)

    # ---------------------------------------------- tiện dụng
    def poly(self, pts, pal, **kw):
        return self.paint(m_poly(pts), pal, **kw)

    def ellipse(self, cx, cy, rx, ry, pal, **kw):
        return self.paint(m_ellipse(cx, cy, rx, ry), pal, **kw)

    def disc(self, cx, cy, r, pal, **kw):
        return self.paint(m_disc(cx, cy, r), pal, **kw)

    def line(self, pts, w, pal, **kw):
        return self.paint(m_line(pts, w), pal, **kw)

    def energy(self, m, pal=None, glow=True, outline="dark", **kw):
        """Vật năng lượng: lõi sáng, viền màu tối của nguyên tố, có quầng."""
        pal = pal or self.E
        ol = pal[1] if outline == "dark" else outline
        return self.paint(m, pal, shade="core", outline=ol, glow=pal[3] if glow is True else glow, **kw)

    def slash(self, cx, cy, r, a0, a1, w, pal=None, ry=None, glow=True):
        return self.energy(m_crescent(cx, cy, r, a0, a1, w, ry=ry), pal, glow=glow)

    def sparkle(self, x, y, s=3, colour=(255, 255, 255), layer=None):
        """Lóe sáng 4 cánh."""
        for k in range(-s, s + 1):
            self.px(x + k, y, colour, layer)
            self.px(x, y + k, colour, layer)
        if s >= 3:
            for k in (-1, 1):
                self.px(x + k, y + k, colour, layer)
                self.px(x + k, y - k, colour, layer)

    # ---------------------------------------------- nền + khung
    def interior(self):
        if self.slot == "basic":
            return m_disc(C, C, 40.5)
        if self.slot == "ultimate":
            return m_poly(inset(ULT_BOX, 6))
        if self.slot == "passive":
            return m_poly(inset(HEX, 5))
        return m_poly(inset(ACT_BOX, 5))

    def background(self):
        m = self.interior()
        E = self.E
        d = np.hypot(XX + .5 - C, YY + .5 - (C - 3)) / 44 + BAYER * .14
        cols = [mix(E[2], INK, .44), mix(E[1], INK, .56), mix(E[0], INK, .6), mix(E[0], INK, .78)]
        if self.slot == "passive":
            cols = [mix(c, RUNE[1], .35) for c in cols]
        band = np.where(d < .32, 0, np.where(d < .6, 1, np.where(d < .86, 2, 3)))
        if self.slot == "ultimate":
            ang = np.arctan2(YY + .5 - C, XX + .5 - C)
            wedge = (np.floor((ang + math.pi) / (2 * math.pi) * 20) % 2 == 0)
            band = np.where(wedge & (band > 0), band - 1, band)
            cols = [mix(E[2], INK, .22)] + cols[:3]
        for i in range(4):
            self._put(m & (band == i), cols[i], layer="bg")
        if self.slot == "passive":  # vòng ấn khắc mờ
            ring = m_ring(C, C, 30, 1) & m
            self._put(ring & CHECK, mix(E[1], RUNE[2], .5), 160, layer="bg")

    def frame(self, f):
        """f: mảng RGBA để vẽ khung lên."""
        E = self.E
        put = lambda m, c: f.__setitem__(m, (*c, 255))
        if self.slot == "basic":
            dist = np.hypot(XX + .5 - C, YY + .5 - C)
            side = (XX + YY + BAYER * 9) < CELL - 1  # nửa trên-trái
            put((dist <= 46) & (dist > 45), INK)
            rim = (dist <= 45) & (dist > 41.5)
            outer = dist > 43.3
            put(rim & side & outer, STEEL[3])
            put(rim & side & ~outer, STEEL[2])
            put(rim & ~side & outer, STEEL[1])
            put(rim & ~side & ~outer, STEEL[2])
            put((dist <= 41.5) & (dist > 40.5), INK)
            put((dist <= 40.5) & (dist > 39.5) & side, mix(E[2], INK, .2))
            for a in (45, 135, 225, 315):
                x, y = C + math.cos(math.radians(a)) * 43.2, C + math.sin(math.radians(a)) * 43.2
                put(m_disc(x, y, 1.6), GOLD[3] if a == 225 else GOLD[2])
            return
        if self.slot == "passive":
            pts, rim_pal, width = HEX, RUNE, 4
        elif self.slot == "ultimate":
            pts, rim_pal, width = ULT_BOX, GOLD, 5
        else:
            pts, rim_pal, width = ACT_BOX, BRONZE, 4
        outer = m_poly(pts)
        ins = [m_poly(inset(pts, k)) for k in range(1, width + 3)]
        side = (XX + YY + BAYER * 9) < CELL - 1
        put(outer & ~ins[0], INK)
        for k in range(width):
            band = ins[k] & ~ins[k + 1]
            lit = rim_pal[3] if k < width // 2 else rim_pal[2]
            dark = rim_pal[1] if k < width // 2 else rim_pal[2]
            if k == 0:
                lit = rim_pal[4]
            put(band & side, lit)
            put(band & ~side, dark)
        put(ins[width] & ~ins[width + 1], INK)
        glow_line = ins[width + 1] & ~m_poly(inset(pts, width + 2))
        put(glow_line & side, mix(E[2], INK, .15))
        if self.slot == "ultimate":
            self._ult_ornaments(f, put)
        elif self.slot == "passive":
            for x, y in HEX:
                gx, gy = x + (C - x) * .1, y + (C - y) * .1
                put(m_poly([(gx, gy - 3), (gx + 3, gy), (gx, gy + 3), (gx - 3, gy)]), INK)
                put(m_poly([(gx, gy - 2), (gx + 2, gy), (gx, gy + 2), (gx - 2, gy)]), E[3])
                f[int(gy) - 1, int(gx) - 1 + 1] = (*E[4], 255)
        else:
            for x, y in ((14, 6), (81, 6), (14, 89), (81, 89), (6, 14), (89, 14), (6, 81), (89, 81)):
                f[y, x] = (*GOLD[3], 255)

    def _ult_ornaments(self, f, put):
        E = self.E
        # chạm trổ: chấm vàng sẫm dọc giữa viền
        mid = m_poly(inset(ULT_BOX, 2)) & ~m_poly(inset(ULT_BOX, 3))
        put(mid & ((XX + YY) % 4 == 0), GOLD[1])
        # bốn ngọc ở bốn góc vát
        for gx, gy in ((12.5, 12.5), (83.5, 12.5), (12.5, 83.5), (83.5, 83.5)):
            self._gem(f, gx, gy, 5, 5, E)
        # ngọc chóp trên + dưới, cánh hai bên
        self._gem(f, C, 6, 7, 5, E, big=True)
        self._gem(f, C, 90, 5, 4, E)
        for s in (-1, 1):
            x = C + s * 44
            wing = m_poly([(x, 36), (x + s * 2.5, 42), (x + s * 2.5, 54), (x, 60), (x - s * 3, 54), (x - s * 3, 42)])
            put(dil4(wing) & ~wing, INK)
            put(wing, GOLD[3] if s < 0 else GOLD[2])
            put(m_rect(min(x, x - s * 1), 44, max(x, x - s * 1), 52), E[3])

    def _gem(self, f, cx, cy, rw, rh, pal, big=False):
        put = lambda m, c: f.__setitem__(m, (*c, 255))
        d = np.abs(XX + .5 - cx) / rw + np.abs(YY + .5 - cy) / rh
        put((d <= 1.38) & (d > 1.0), INK)
        put((d <= 1.0) & (d > .72), GOLD[3])
        g = d <= .72
        left, up = XX + .5 <= cx, YY + .5 <= cy
        put(g & left & up, pal[4])
        put(g & ~left & up, pal[3])
        put(g & left & ~up, pal[2])
        put(g & ~left & ~up, pal[1])
        f[int(cy - rh * .35), int(cx - rw * .3)] = (255, 255, 255, 255)
        if big:
            f[int(cy - rh * .35) + 1, int(cx - rw * .3) + 1] = (255, 255, 255, 255)

    # ---------------------------------------------- xuất
    def render(self) -> Image.Image:
        self.background()
        inside = self.interior()
        out = self.layers["bg"].copy()
        art = self.layers["art"].copy()
        art[~inside] = 0
        # bóng đổ dưới-phải của hình lên nền
        solid = art[..., 3] > 200
        shadow = shift(solid, 2, 2) & ~solid & inside
        out[shadow, :3] = (out[shadow, :3] * .45 + np.array(INK) * .55).astype(np.uint8)
        out = _over(out, art)
        f = np.zeros_like(out)
        self.frame(f)
        out = _over(out, f)
        out = _over(out, self.layers["over"])
        return Image.fromarray(out, "RGBA")


def _over(dst, src):
    a = src[..., 3:4] / 255.0
    b = dst[..., 3:4] / 255.0
    oa = a + b * (1 - a)
    rgb = (src[..., :3] * a + dst[..., :3] * b * (1 - a)) / np.maximum(oa, 1e-6)
    out = np.zeros_like(dst)
    out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[..., 3] = (oa[..., 0] * 255).astype(np.uint8)
    return out
