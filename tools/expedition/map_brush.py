"""Bút vẽ pixel dùng chung cho bản đồ vùng: dải màu, nhiễu mượt, rải hạt (dither), vân gạch/ngói/gỗ và khung vẽ sprite.

Ví dụ (xem các dải màu của một vùng, từ gốc repo):
    python3 tools/expedition/map_brush.py --out server/tmp/a2/ramps.png
"""

from __future__ import annotations

import argparse
import math

import numpy as np
from PIL import Image, ImageDraw

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 - 0.47


def snap(c):
    """Làm tròn về BGR555 (mọi ảnh trong gói đều theo chuẩn này)."""
    return tuple(int(min(31, max(0, round(v / 255 * 31)))) * 8 for v in c[:3])


def to555(a):
    """Đổi mức màu 5 bit sang cách ghi của gói (floor(c * 255 / 31)), giữ nguyên kênh alpha."""
    lut = np.array([(v >> 3) * 255 // 31 for v in range(256)], np.uint8)
    out = np.array(a, np.uint8)
    out[..., :3] = lut[out[..., :3]]
    if out.shape[-1] == 4:
        out[out[..., 3] == 0] = 0
    return out


def hexc(s: str):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def ramp(*stops, n=8):
    """Dải n màu nội suy qua các mốc hex, từ tối tới sáng."""
    cols = np.array([hexc(s) for s in stops], float)
    xs = np.linspace(0, len(cols) - 1, n)
    out = []
    for x in xs:
        i = min(int(x), len(cols) - 2) if len(cols) > 1 else 0
        f = x - i
        out.append(snap(cols[i] * (1 - f) + cols[min(i + 1, len(cols) - 1)] * f))
    return np.array(out, np.uint8)


def noise(h, w, cell, seed, octaves=1):
    """Nhiễu mượt 0..1 (float32), phóng từ lưới ngẫu nhiên."""
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        c = max(2.0, cell / 2 ** o)
        r = np.random.default_rng(seed * 101 + o)
        small = r.random((int(h / c) + 4, int(w / c) + 4)).astype(np.float32)
        im = Image.fromarray(small, "F").resize((int(small.shape[1] * c), int(small.shape[0] * c)), Image.Resampling.BICUBIC)
        out += np.asarray(im, np.float32)[:h, :w] * amp
        tot += amp
        amp *= 0.5
    out /= tot
    if octaves == 1:
        return np.clip(out, 0, 1)
    return np.clip((out - 0.5) * 1.25 + 0.5, 0, 1)


def bayer(h, w):
    return np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w].astype(np.float32)


def blur(a, r):
    """Làm mờ hộp 2 lượt (float) theo bán kính r, dùng để lấy khoảng cách mềm."""
    from PIL import ImageFilter
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, np.float32) / 255


def shift(m, dy, dx):
    out = np.zeros_like(m)
    h, w = m.shape
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[yd, xd] = m[ys, xs]
    return out


def dist_from(m, axis, sign, cap=255):
    """Khoảng cách (px) tới ô True gần nhất theo một hướng: axis 0 = dọc, 1 = ngang; sign +1 = đi xuống/phải từ ô True."""
    a = m if axis == 0 else m.T
    if sign < 0:
        a = a[::-1]
    out = np.empty(a.shape, np.int16)
    d = np.full(a.shape[1], cap, np.int16)
    for i in range(a.shape[0]):
        d = np.where(a[i], 0, np.minimum(d + 1, cap))
        out[i] = d
    if sign < 0:
        out = out[::-1]
    return out if axis == 0 else out.T


# ---------------------------------------------------------------- vân bề mặt (trả về lệch sắc độ)
def tex_brick(h, w, bw, bh, seed=0, mortar=-2, var=1.0):
    y, x = np.mgrid[0:h, 0:w]
    row = y // bh
    xo = x + (row % 2) * (bw // 2)
    col = xo // bw
    r = np.random.default_rng(seed).integers(-100, 100, (h // bh + 2, w // bw + 3))
    t = (r[row, col] / 100 * var).round().astype(int)
    fx, fy = xo % bw, y % bh
    t = np.where((fx == 0) | (fy == 0), t + mortar, t)
    t = np.where((fy == 1) & (fx > 0), t + 1, t)
    t = np.where((fy == bh - 1) & (fx > 0), t - 1, t)
    return t


def tex_plank(h, w, pw, seed=0, vertical=True):
    y, x = np.mgrid[0:h, 0:w]
    a, b = (x, y) if vertical else (y, x)
    r = np.random.default_rng(seed)
    n = (w if vertical else h) // pw + 2
    tone = r.integers(-1, 2, n)
    off = r.integers(0, 60, n)
    i = a // pw
    t = tone[i].copy()
    t = np.where(a % pw == 0, -3, t)
    t = np.where(a % pw == 1, t + 1, t)
    t = np.where(((b + off[i]) % 37 == 0) & (a % pw > 0), t - 2, t)
    grain = r.random((h, w)) < 0.05
    return np.where(grain & (a % pw > 1), t - 1, t)


def tex_shingle(h, w, sw=9, sh=7, seed=0):
    y, x = np.mgrid[0:h, 0:w]
    row = y // sh
    xo = x + (row % 2) * (sw // 2)
    col = xo // sw
    r = np.random.default_rng(seed).integers(-1, 2, (h // sh + 2, w // sw + 3))
    fx, fy = xo % sw, y % sh
    t = r[row, col] + 0
    cut = np.array([2, 1, 0, 0, 0, 0, 0, 1, 2, 3])[np.clip(fx, 0, 9)]
    t = np.where(fy >= sh - 1 - cut, -2, t)
    t = np.where((fy == sh - 2 - cut), t - 1, t)
    t = np.where(fy <= 1, t + 1 - (fy == 0) * 2, t)
    t = np.where(fx == 0, t - 1, t)
    return t


def tex_thatch(h, w, seed=0):
    r = np.random.default_rng(seed)
    n = r.integers(-1, 2, (h // 5 + 2, w))
    y, x = np.mgrid[0:h, 0:w]
    band = (y + (x * 7 % 5)) // 11
    t = n[y // 5, x]
    return np.where((y + (x * 7 % 5)) % 11 == 0, t - 2, np.where((y + (x * 7 % 5)) % 11 == 1, t + 1, t)) + (band % 2) * 0


def tex_rock(h, w, seed=0, cell=9):
    n = noise(h, w, cell, seed, 2) + 0.35 * noise(h, w, cell * 2.6, seed + 5)
    n = n / 1.35
    gx = n - np.roll(n, 2, 1)
    gy = n - np.roll(n, 2, 0)
    return np.clip(((n - 0.5) * 5 + (gx + gy) * 14), -3, 3).round().astype(int)


class Cv:
    """Khung vẽ một sprite: mặt nạ hình học không khử răng cưa + dải màu."""

    def __init__(self, w, h, seed=0):
        self.w, self.h = int(w), int(h)
        self.a = np.zeros((self.h, self.w, 4), np.uint8)
        self.rng = np.random.default_rng(seed + 7)
        self.seed = seed

    # ---- mặt nạ
    def _mask(self, fn):
        im = Image.new("1", (self.w, self.h))
        fn(ImageDraw.Draw(im))
        return np.asarray(im, bool).copy()

    def poly(self, pts):
        return self._mask(lambda d: d.polygon([(round(x), round(y)) for x, y in pts], fill=1))

    def rect(self, x0, y0, x1, y1):
        return self._mask(lambda d: d.rectangle([round(x0), round(y0), round(x1), round(y1)], fill=1))

    def ell(self, cx, cy, rx, ry=None):
        ry = rx if ry is None else ry
        y, x = np.mgrid[0:self.h, 0:self.w]
        return ((x - cx) / max(rx, .5)) ** 2 + ((y - cy) / max(ry, .5)) ** 2 <= 1

    def line(self, pts, width=1):
        return self._mask(lambda d: d.line([(round(x), round(y)) for x, y in pts], fill=1, width=width))

    # ---- tô
    def fill(self, mask, rmp, tone=4, tex=None):
        n = len(rmp)
        t = np.broadcast_to(np.asarray(tone, float), (self.h, self.w))
        if tex is not None:
            t = t + tex
        idx = np.clip(np.floor(t + 0.5), 0, n - 1).astype(int)
        self.a[mask, :3] = rmp[idx[mask]]
        self.a[mask, 3] = 255
        return self

    def color(self, mask, col):
        self.a[mask, :3] = snap(col if not isinstance(col, str) else hexc(col))
        self.a[mask, 3] = 255
        return self

    def grad(self, x0, y0, x1, y1, t0, t1):
        """Sắc độ chuyển tuyến tính có rải hạt."""
        y, x = np.mgrid[0:self.h, 0:self.w]
        dx, dy = x1 - x0, y1 - y0
        k = np.clip(((x - x0) * dx + (y - y0) * dy) / max(1, dx * dx + dy * dy), 0, 1)
        return t0 + (t1 - t0) * k + bayer(self.h, self.w) * 0.9

    def ball(self, cx, cy, rx, ry=None, t0=1.0, t1=6.6):
        """Sắc độ hình cầu, sáng từ trên-trái."""
        ry = rx if ry is None else ry
        y, x = np.mgrid[0:self.h, 0:self.w]
        nx, ny = (x - cx) / rx, (y - cy) / ry
        z = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
        l = np.clip(-0.52 * nx - 0.62 * ny + 0.58 * z, -0.3, 1)
        return t0 + (t1 - t0) * (l + 0.3) / 1.3 + bayer(self.h, self.w) * 0.7

    def clear(self, mask):
        self.a[mask] = 0
        return self

    def outline(self, col, inside=False, sel=None):
        """Viền tối 1 px quanh hình. sel = màu cho viền phía trên-trái (viền chọn lọc)."""
        al = self.a[..., 3] > 0
        if inside:
            edge = al & ~(shift(al, 1, 0) & shift(al, -1, 0) & shift(al, 0, 1) & shift(al, 0, -1))
        else:
            edge = ~al & (shift(al, 1, 0) | shift(al, -1, 0) | shift(al, 0, 1) | shift(al, 0, -1))
        self.color(edge, col)
        if sel is not None:
            lit = edge & (shift(al, -1, 0) | shift(al, 0, -1)) & ~(shift(al, 1, 0) | shift(al, 0, 1))
            self.color(lit, sel)
        return self

    def paste(self, other, x, y):
        o = other.a if isinstance(other, Cv) else other
        h, w = o.shape[:2]
        x0, y0 = max(0, x), max(0, y)
        x1, y1 = min(self.w, x + w), min(self.h, y + h)
        if x0 >= x1 or y0 >= y1:
            return self
        sub = o[y0 - y:y1 - y, x0 - x:x1 - x]
        m = sub[..., 3] > 0
        self.a[y0:y1, x0:x1][m] = sub[m]
        return self

    def crop(self):
        ys, xs = np.nonzero(self.a[..., 3])
        if not len(ys):
            return self.a
        return self.a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


class Sprite:
    """Ảnh RGBA + điểm chạm đất (ax, ay) + bóng đổ."""

    def __init__(self, a, ax, ay, shadow=None):
        self.a, self.ax, self.ay, self.shadow = a, int(ax), int(ay), shadow


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    from map_palettes import THEMES
    rows = [(t, k, v) for t, p in THEMES.items() for k, v in p.items() if isinstance(v, np.ndarray)]
    im = Image.new("RGB", (8 * 24 + 160, len(rows) * 14))
    d = ImageDraw.Draw(im)
    for i, (t, k, v) in enumerate(rows):
        d.text((2, i * 14 + 1), f"{t}.{k}", fill=(255, 255, 255))
        for j, c in enumerate(v):
            d.rectangle([160 + j * 24, i * 14, 183 + j * 24, i * 14 + 13], fill=tuple(int(q) for q in c))
    im.save(a.out)
    print(math.ceil(len(rows)), "dải")
