"""Lõi dựng sheet tư thế thứ hai (`*-battle2.png`) cho địch: ảnh chỉ mục, tách bộ phận, khớp, dây uốn, vá lỗ, kiểm khung.

Mọi ảnh là mảng số thứ tự màu (0 = trong suốt) nên kết quả luôn đúng bảng màu và viền cứng. Phép xoay lấy mẫu từ bản
phóng 4 lần kiểu EPX để nét điểm ảnh không vỡ. Không chạy trực tiếp, gọi qua battle2_foe.py:
    python3 tools/expedition/battle2_foe.py --only sylvan_warden --preview server/tmp/agent5/v
"""

from __future__ import annotations

import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from movement8_core import label  # noqa: E402  nhãn vùng liền nhau

ROOT = HERE.parents[1]
BUNDLE = ROOT / "database-astral-expedition"

POSE_ROWS_BOSS = (
    "walk", "dash", "leap", "slam", "roar", "windup_a", "swing_a", "windup_b", "swing_b", "special_a", "special_a2",
    "special_b", "special_b2", "guard", "grab", "stagger", "get_up", "transform", "transform2", "enraged",
)
POSE_ROWS_FOE = ("move", "lunge", "special", "special_b", "guard", "stagger", "taunt", "enraged")


# ------------------------------------------------------------------ hình thái


def dilate(m, n=1):
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def erode(m, n=1):
    return ~dilate(~m, n)


def closing(m, n):
    p = np.pad(m, n + 1)
    return erode(dilate(p, n), n)[n + 1 : -n - 1, n + 1 : -n - 1]


def fill_holes(m):
    """Lấp mọi lỗ kín bên trong mặt nạ."""
    p = np.pad(~m, 1, constant_values=True)
    lab, _ = label4(p)
    return ~(lab == lab[0, 0])[1:-1, 1:-1]


def label4(mask):
    """Nhãn vùng (8-liền kề, đủ dùng để tìm nền ngoài)."""
    return label(mask)


def noise(x, y, seed=0):
    """Nhiễu băm 0..1, cùng kết quả mỗi lần chạy."""
    a = (np.asarray(x).astype(np.int64) * 374761393 + np.asarray(y).astype(np.int64) * 668265263 + seed * 2147483647) & 0xFFFFFFFF
    a = ((a ^ (a >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((a ^ (a >> 16)) & 0xFFFF) / 65535.0


# ------------------------------------------------------------------ bảng màu


class Palette:
    """Bảng màu của một con: màu sheet cũ + vài màu nhấn khai báo thêm."""

    def __init__(self, rgb):
        self.rgb = [tuple(int(v) for v in c) for c in rgb]          # chỉ mục 0 để trống

    @classmethod
    def of(cls, rgba):
        u = np.unique(rgba[rgba[..., 3] > 127][:, :3], axis=0)
        return cls([(0, 0, 0)] + [tuple(c) for c in u])

    def add(self, *cols):
        out = []
        for c in cols:
            c = tuple(c)
            if c not in self.rgb[1:]:
                self.rgb.append(c)
            out.append(self.rgb.index(c, 1))
        return out if len(out) > 1 else out[0]

    def near(self, c, skip=()):
        """Chỉ mục màu gần nhất."""
        a = np.array(self.rgb[1:], float)
        d = ((a - np.array(c, float)) ** 2 * [0.9, 1.2, 0.8]).sum(1)
        for s in skip:
            d[s - 1] = 1e12
        return int(d.argmin()) + 1

    def ramp(self, *cols):
        return [self.near(c) for c in cols]

    def index(self, rgba):
        out = np.zeros(rgba.shape[:2], np.uint8)
        key = {c: i for i, c in enumerate(self.rgb) if i}
        flat = rgba.reshape(-1, 4)
        u, inv = np.unique(flat, axis=0, return_inverse=True)
        lut = np.array([0 if c[3] < 128 else key.get(tuple(int(v) for v in c[:3]), 0) or self.near(c[:3]) for c in u], np.uint8)
        return lut[inv.ravel()].reshape(rgba.shape[:2])

    def image(self, idx):
        lut = np.zeros((256, 4), np.uint8)
        for i, c in enumerate(self.rgb):
            if i:
                lut[i] = (*c, 255)
        return Image.fromarray(lut[idx], "RGBA")

    def lut(self, fn=None, pairs=None):
        """Bảng đổi màu: fn(rgb) -> rgb (bắt về màu gần nhất trong bảng) hoặc danh sách cặp chỉ mục."""
        t = np.arange(256, dtype=np.uint8)
        if fn:
            for i in range(1, len(self.rgb)):
                t[i] = self.near(fn(self.rgb[i]))
        for a, b in pairs or []:
            t[a] = b
        return t


def despeck(idx, small=6, keep_near=0):
    """Bỏ các mảnh rời nhỏ."""
    lab, n = label(idx > 0)
    if n < 2:
        return idx
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 10**9
    out = idx.copy()
    out[(area < small)[lab]] = 0
    return out


def main_part(idx, share=0.02, gap=0):
    """Giữ vùng lớn nhất và các vùng đáng kể; bỏ mẩu thừa tràn từ ô bên."""
    lab, n = label(dilate(idx > 0, gap) if gap else idx > 0)
    if n < 2:
        return idx
    lab = np.where(idx > 0, lab, 0)
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 0
    out = idx.copy()
    out[~(area >= share * area.max())[lab]] = 0
    return out


def recolor_fringe(idx, bad, rounds=12):
    """Màu viền lỗi (`bad`): sát nền thì xoá, nằm trong thân thì thay bằng màu láng giềng hay gặp nhất."""
    out = idx.copy()
    isbad = np.zeros(256, bool)
    isbad[list(bad)] = True
    for _ in range(3):                                        # bóc từ ngoài vào
        m = isbad[out] & dilate(out == 0)
        if not m.any():
            break
        out[m] = 0
    for _ in range(rounds):
        m = isbad[out]
        if not m.any():
            break
        ys, xs = np.nonzero(m)
        best = np.zeros(len(ys), np.uint8)
        cnt = np.zeros((len(ys), 256), np.int16)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    y, x = np.clip(ys + dy, 0, out.shape[0] - 1), np.clip(xs + dx, 0, out.shape[1] - 1)
                    v = out[y, x]
                    ok = (v > 0) & ~isbad[v]
                    cnt[np.nonzero(ok)[0], v[ok]] += 1
        best = cnt.argmax(1)
        has = cnt.max(1) > 0
        out[ys[has], xs[has]] = best[has]
    out[isbad[out]] = 0
    return out


def inpaint(idx, hole):
    """Vá `hole` bằng cách soi gương điểm ảnh thân ở phía bên kia mép lỗ: giữ được vân, không thành vệt."""
    out = idx.copy()
    out[hole] = 0
    if not hole.any():
        return out
    ys, xs = np.nonzero(hole)
    good = (out > 0) & erode(out > 0, 2)
    if good.sum() < 20:
        good = out > 0
    if not good.any():
        return out
    edge = good & dilate(hole, 4)
    if not edge.any():
        edge = good
    ey, ex = np.nonzero(edge)
    if len(ey) > 1500:
        k = np.linspace(0, len(ey) - 1, 1500).astype(int)
        ey, ex = ey[k], ex[k]
    H, W = idx.shape
    for s in range(0, len(ys), 4000):
        y, x = ys[s : s + 4000], xs[s : s + 4000]
        d = (y[:, None] - ey[None]) ** 2 + (x[:, None] - ex[None]) ** 2
        j = d.argmin(1)
        by, bx = ey[j], ex[j]
        my, mx = np.clip(2 * by - y, 0, H - 1), np.clip(2 * bx - x, 0, W - 1)
        v = out[my, mx]
        bad = (v == 0) | hole[my, mx]
        v[bad] = out[by[bad], bx[bad]]
        out[y, x] = v
    return out


# ------------------------------------------------------------------ phóng EPX


def epx(a):
    """Scale2x trên ảnh chỉ mục."""
    p = np.pad(a, 1, mode="edge")
    c, u, d, l, r = p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    o = np.empty((a.shape[0] * 2, a.shape[1] * 2), a.dtype)
    diff = (u != d) & (l != r)
    o[::2, ::2] = np.where(diff & (l == u), l, c)
    o[::2, 1::2] = np.where(diff & (u == r), r, c)
    o[1::2, ::2] = np.where(diff & (d == l), l, c)
    o[1::2, 1::2] = np.where(diff & (d == r), r, c)
    return o


class Tex:
    """Ảnh chỉ mục kèm bản phóng 4 lần để xoay."""

    def __init__(self, idx):
        self.idx = idx
        self._big = None

    @property
    def big(self):
        if self._big is None:
            self._big = epx(epx(np.pad(self.idx, 2)))
        return self._big

    def at(self, x, y):
        """Lấy màu tại toạ độ thực (tâm điểm ảnh ở .5)."""
        h, w = self.idx.shape
        xi = np.floor((x + 2) * 4).astype(np.int32)
        yi = np.floor((y + 2) * 4).astype(np.int32)
        ok = (xi >= 0) & (yi >= 0) & (xi < (w + 4) * 4) & (yi < (h + 4) * 4)
        out = np.zeros(np.shape(x), np.uint8)
        out[ok] = self.big[yi[ok], xi[ok]]
        return out


# ------------------------------------------------------------------ ma trận 2x3


def mat(r=0.0, dx=0.0, dy=0.0, sx=1.0, sy=1.0, ox=0.0, oy=0.0, kx=0.0):
    """Xoay r độ (thuận chiều kim đồng hồ trên màn hình), co giãn, xô ngang kx quanh (ox, oy), rồi dời."""
    a = math.radians(r)
    c, s = math.cos(a), math.sin(a)
    m = np.array([[c, -s], [s, c]]) @ np.array([[1, kx], [0, 1]]) @ np.array([[sx, 0], [0, sy]])
    t = np.array([ox + dx, oy + dy]) - m @ np.array([ox, oy])
    return np.hstack([m, t[:, None]])


def mul(a, b):
    """a sau b"""
    m = a[:, :2] @ b[:, :2]
    return np.hstack([m, (a[:, :2] @ b[:, 2] + a[:, 2])[:, None]])


def inv(a):
    m = np.linalg.inv(a[:, :2])
    return np.hstack([m, (-m @ a[:, 2])[:, None]])


def app(a, p):
    return tuple(a[:, :2] @ np.array(p, float) + a[:, 2])


ID = mat()


# ------------------------------------------------------------------ đường cong


def spline(pts, n=96):
    """Catmull-Rom qua các điểm (x, y[, r]); trả về n điểm cách đều theo chiều dài."""
    p = np.array(pts, float)
    if len(p) == 2:
        p = np.vstack([p[0], (p[0] + p[1]) / 2, p[1]])
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    out = np.vstack(out + [p[-1:]])
    seg = np.hypot(*np.diff(out[:, :2], axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    u = np.linspace(0, s[-1], n)
    return np.column_stack([np.interp(u, s, out[:, k]) for k in range(out.shape[1])])


def normals(c):
    d = np.gradient(c[:, :2], axis=0)
    d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
    return d, np.column_stack([-d[:, 1], d[:, 0]])


# ------------------------------------------------------------------ bản vẽ một khung


class Frame:
    """Khung vẽ có lề rộng quanh ô; toạ độ luôn tính theo ô (0..cell)."""

    PAD = 56

    def __init__(self, cell, pal):
        self.cell, self.pal = cell, pal
        n = cell + 2 * self.PAD
        self.a = np.zeros((n, n), np.uint8)
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float64)
        self.X, self.Y = xx + 0.5 - self.PAD, yy + 0.5 - self.PAD
        self.ox = self.oy = 0                                # gốc cửa sổ (xem view)
        self.world = ID                                      # phép biến đổi chung cho cả khung
        self.warps = []                                      # hàm (x, y) -> (x, y) áp ở khổ đích, trước world

    def view(self, x0, y0, x1, y1, margin=4):
        """Cửa sổ nhỏ dùng chung vùng nhớ: cọ chỉ tính trong hộp bao nên nhanh hơn nhiều, kết quả y hệt."""
        n = self.a.shape
        c0 = min(n[1], max(0, int(math.floor(x0)) + self.PAD - margin - self.ox))
        r0 = min(n[0], max(0, int(math.floor(y0)) + self.PAD - margin - self.oy))
        c1 = min(n[1], max(c0, int(math.ceil(x1)) + self.PAD + margin + 1 - self.ox))
        r1 = min(n[0], max(r0, int(math.ceil(y1)) + self.PAD + margin + 1 - self.oy))
        v = object.__new__(Frame)
        v.cell, v.pal = self.cell, self.pal
        v.a, v.X, v.Y = self.a[r0:r1, c0:c1], self.X[r0:r1, c0:c1], self.Y[r0:r1, c0:c1]
        v.ox, v.oy = self.ox + c0, self.oy + r0
        v.world, v.warps = self.world, self.warps
        v.slot = (slice(r0, r1), slice(c0, c1))
        return v

    # ---- toạ độ nguồn cho mỗi điểm đích
    def grid(self, m=None, box=None):
        sl = box or (slice(None), slice(None))
        x, y = self.X[sl], self.Y[sl]
        for w in self.warps:
            x, y = w(x, y)
        k = inv(self.world if m is None else mul(self.world, m))
        return k[0, 0] * x + k[0, 1] * y + k[0, 2], k[1, 0] * x + k[1, 1] * y + k[1, 2]

    def draw(self, tex, m=None, rim=0, lut=None, fn=None, under=False, clip=None):
        """Dán `tex` (Tex toạ độ ô) qua ma trận m. rim = màu viền tách lớp, fn = uốn ở toạ độ nguồn."""
        x, y = self.grid(m)
        if fn:
            x, y = fn(x, y)
        v = tex.at(x, y)
        if lut is not None:
            v = lut[v]
        if clip is not None:
            v = np.where(clip, v, 0)
        self.put(v, rim, under)
        return v > 0

    def put(self, v, rim=0, under=False):
        s = v > 0
        if under:
            s = s & (self.a == 0)
            self.a[s] = v[s]
            return
        if rim:
            ring = dilate(s) & ~s & (self.a > 0)
            self.a[ring] = rim
        self.a[s] = v[s]

    def paint(self, mask, col, rim=0, under=False):
        v = np.where(mask, col, 0).astype(np.uint8) if np.ndim(col) == 0 else np.where(mask, col, 0).astype(np.uint8)
        self.put(v, rim, under)

    def poly(self, pts, scale=3):
        out = np.zeros(self.a.shape, bool)
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        w = self.view(min(xs), min(ys), max(xs), max(ys))
        h, k = w.a.shape
        if not h or not k:
            return out
        im = Image.new("L", (k * scale, h * scale), 0)
        ImageDraw.Draw(im).polygon([((x + self.PAD - w.ox) * scale, (y + self.PAD - w.oy) * scale) for x, y in pts], fill=255)
        out[w.slot] = np.array(im.resize((k, h), Image.Resampling.BOX)) > 127
        return out

    def ell(self, cx, cy, rx, ry, rot=0.0):
        a = math.radians(rot)
        dx, dy = self.X - cx, self.Y - cy
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        return (u / rx) ** 2 + (v / ry) ** 2 <= 1

    def tube(self, pts, n=None):
        """Dây tròn: trả về (trong?, t dọc 0..1, s ngang có dấu -1..1). pts = [(x, y, bán kính)]"""
        L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
        c = spline(pts, n or max(8, int(L / 1.5)))
        d, nr = normals(c)
        best = np.full(self.a.shape, 1e9)
        T = np.zeros(self.a.shape)
        S = np.zeros(self.a.shape)
        self.ux = np.zeros(self.a.shape)
        self.uy = np.zeros(self.a.shape)
        N = len(c)
        P = self.PAD
        for i, (x, y, r) in enumerate(c):
            q = int(math.ceil(r)) + 2
            x0, y0 = int(x) + P - q - self.ox, int(y) + P - q - self.oy
            x0c, y0c = max(0, x0), max(0, y0)
            sl = (slice(y0c, max(y0c, y0 + 2 * q + 1)), slice(x0c, max(x0c, x0 + 2 * q + 1)))
            if self.a[sl].size == 0:
                continue
            dx, dy = self.X[sl] - x, self.Y[sl] - y
            e = np.hypot(dx, dy) / max(r, 0.4)
            m = e < best[sl]
            best[sl] = np.where(m, e, best[sl])
            T[sl] = np.where(m, i / (N - 1), T[sl])
            S[sl] = np.where(m, (dx * nr[i, 0] + dy * nr[i, 1]) / max(r, 0.4), S[sl])
            self.ux[sl] = np.where(m, dx / max(r, 0.4), self.ux[sl])
            self.uy[sl] = np.where(m, dy / max(r, 0.4), self.uy[sl])
        return best <= 1.0, T, S

    # ---- tiện ích
    def lutall(self, lut, mask=None):
        self.a = np.where(mask, lut[self.a], self.a) if mask is not None else lut[self.a]

    def outline(self, col, outside=True):
        m = self.a > 0
        ring = dilate(m) & ~m if outside else m & ~erode(m)
        self.a[ring] = col

    def bbox(self):
        ys, xs = np.nonzero(self.a)
        P = self.PAD
        return xs.min() - P, ys.min() - P, xs.max() - P, ys.max() - P

    def lost(self):
        P = self.PAD
        m = self.a > 0
        return int(m.sum() - m[P:-P, P:-P].sum())

    def crop(self):
        P = self.PAD
        return self.a[P:-P, P:-P].copy()

    def shift(self, dx, dy):
        self.a = np.roll(self.a, (int(round(dy)), int(round(dx))), (0, 1))

    def fit(self, top=1, side=1):
        """Dời ngang để không bị cắt; trả về số điểm ảnh còn mất."""
        if not self.a.any():
            return 0
        x0, y0, x1, y1 = self.bbox()
        c = self.cell
        if x0 < side and x1 <= c - 1 - side:
            self.shift(min(side - x0, c - 1 - side - x1), 0)
        elif x1 > c - 1 - side and x0 >= side:
            self.shift(max(c - 1 - side - x1, side - x0), 0)
        if y0 < top:
            self.shift(0, min(top - y0, 0 if y1 >= c - 1 else c - 1 - y1) if False else 0)
        return self.lost()


# ------------------------------------------------------------------ uốn cả khung


def w_bend(deg, oy, span, ox=None):
    """Cúi/ngửa mềm: phần càng cao trên mốc oy càng xoay nhiều, tối đa deg ở độ cao span."""
    a = math.radians(deg)

    def f(x, y, ox=ox):
        cx = 128.0 if ox is None else ox
        for _ in range(1):
            pass
        t = np.clip((oy - y) / span, 0, 1.4)
        ang = a * t
        # nghịch đảo xấp xỉ: xoay ngược quanh (cx, oy)
        c, s = np.cos(-ang), np.sin(-ang)
        dx, dy = x - cx, y - oy
        return cx + c * dx - s * dy, oy + s * dx + c * dy

    return f


def w_wave(amp, k, ph, y0, y1, axis="x"):
    """Gợn sóng ngang, mạnh dần từ y0 tới y1 (vải, đuôi)."""

    def f(x, y):
        t = np.clip((y - y0) / (y1 - y0 + 1e-9), 0, 1)
        if axis == "x":
            return x - amp * t * np.sin(y * k + ph), y
        return x, y - amp * t * np.sin(x * k + ph)

    return f


# ------------------------------------------------------------------ con rối


class Part:
    def __init__(self, name, mask, pivot, parent=None, z=0):
        self.name, self.mask, self.pivot, self.parent, self.z = name, mask, pivot, parent, z
        self.tex = None


def capsules(shape, pts):
    """Mặt nạ ống nối các điểm (x, y, r)."""
    H, W = shape
    yy, xx = np.mgrid[0:H, 0:W] + 0.5
    out = np.zeros(shape, bool)
    for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        out |= np.hypot(xx - x0 - t * dx, yy - y0 - t * dy) <= r0 + (r1 - r0) * t
    if len(pts) == 1:
        x0, y0, r0 = pts[0]
        out |= np.hypot(xx - x0, yy - y0) <= r0
    return out


def polymask(shape, pts):
    im = Image.new("L", (shape[1] * 3, shape[0] * 3), 0)
    ImageDraw.Draw(im).polygon([(x * 3, y * 3) for x, y in pts], fill=255)
    return np.array(im.resize((shape[1], shape[0]), Image.Resampling.BOX)) > 127


class Puppet:
    """Con rối cắt từ một khung. `parts` = danh sách dict:
      name, pts (ống) hoặc poly (đa giác), pivot, parent, z, joint (bán kính chồng ở khớp, giữ ở cả cha lẫn con)
    Phần khai báo trước được lấy điểm ảnh trước. `hull` = đa giác thân cần vá kín sau khi tháo tay chân."""

    def __init__(self, idx, parts, hull=None, body_pivot=(128, 219), dark=0, body_also=None, first=(), first_hull=None):
        """`first` = các bộ phận (vũ khí, bàn tay che trước thân) tách trước; chỗ chúng che trong `first_hull` được vá kín rồi mới cắt phần còn lại."""
        self.src = idx
        self.dark = dark
        shape = idx.shape
        full = idx
        left = idx > 0
        solid = idx > 0
        self.parts = {}
        order = []
        taken = np.zeros(shape, bool)
        seen = 0
        for p in parts:
            if p["name"] not in first and not seen:
                seen = 1
                if first:
                    cov = taken.copy()
                    idx = inpaint(np.where(cov, 0, idx).astype(np.uint8), cov & polymask(shape, first_hull)) if first_hull else np.where(cov, 0, idx).astype(np.uint8)
                    left = (idx > 0)
                    solid = idx > 0
                    taken[:] = False

            m = np.zeros(shape, bool)
            if "poly" in p:
                m |= polymask(shape, p["poly"])
            if "pts" in p:
                m |= capsules(shape, p["pts"])
            for q in p.get("cut", []):
                m &= ~polymask(shape, q)
            own = m & left
            left = left & ~own
            q = Part(p["name"], own, p["pivot"], p.get("parent"), p.get("z", 1))
            q.keep = m & solid                               # kể cả phần chồng
            q.src_idx, q.solid = (full, full > 0) if p["name"] in first else (idx, solid)
            q.joint = p.get("joint", 0)
            q.spec = p
            self.parts[q.name] = q
            order.append(q)
            if not p.get("nohole"):
                taken |= own
        if body_also is not None:
            left = left | (polymask(shape, body_also) & solid)
        body = np.where(left, idx, 0).astype(np.uint8)
        # vá thân
        if hull is not None:
            hole = polymask(shape, hull) & ~left & taken
            body = inpaint(body, hole)
        body = despeck(body, 40)
        self.body = Part("body", body > 0, body_pivot, None, 0)
        self.body.tex = Tex(body)
        for q in order:
            own = q.mask.copy()
            if q.spec.get("also"):                           # lấy thêm điểm ảnh của bộ phận bên cạnh để chồng khớp
                own |= polymask(shape, q.spec["also"]) & q.solid
            if q.joint:
                own |= capsules(shape, [(*q.pivot, q.joint)]) & q.solid & q.keep
            own_idx = np.where(own, q.src_idx, 0).astype(np.uint8)
            if q.joint and q.spec.get("cap"):
                cap = capsules(shape, [(*q.pivot, q.joint)]) & q.solid & ~own
                own_idx = np.where(cap, q.src_idx, own_idx).astype(np.uint8)
            if q.spec.get("patch"):                          # phần bị che trong khung gốc, vá kín theo đa giác
                hole = polymask(shape, q.spec["patch"]) & (own_idx == 0)
                own_idx = inpaint(own_idx, hole)
            own_idx = despeck(own_idx, q.spec.get("crumb", 5))
            q.tex = Tex(own_idx)

    def state(self, pose):
        """Tư thế -> {tên: (ma trận vẽ, góc tích luỹ, cỡ tích luỹ)}. `s` truyền xuống con, sx/sy thì không."""
        out = {}

        def val(name):
            v = pose.get(name, {})
            return v if isinstance(v, dict) else {"r": v}

        def place(name, pivot, pos, rot, sc, v):
            r = rot + math.radians(v.get("r", 0))
            s = sc * v.get("s", 1)
            c, n = math.cos(r), math.sin(r)
            A = np.array([[c, -n], [n, c]]) @ np.array([[1, v.get("kx", 0)], [0, 1]]) @ np.diag([s * v.get("sx", 1), s * v.get("sy", 1)])
            t = np.array(pos) - A @ np.array(pivot, float)
            out[name] = (np.hstack([A, t[:, None]]), r, s)

        b = val("body")
        o = np.array(b.get("o", self.body.pivot), float)
        place("body", o, o + [b.get("dx", 0), b.get("dy", 0)], 0.0, 1.0, b)

        def get(name):
            if name in out:
                return out[name]
            q, v = self.parts[name], val(name)
            par = v.get("parent", q.parent) or "body"
            pv = np.array(v.get("o", q.pivot), float)
            if par == "world":
                place(name, pv, pv + [v.get("dx", 0), v.get("dy", 0)], 0.0, 1.0, v)
                return out[name]
            D, rot, sc = get(par)
            pos = np.array(app(D, pv))
            c, n = math.cos(rot), math.sin(rot)
            dx, dy = v.get("dx", 0) * sc, v.get("dy", 0) * sc
            place(name, pv, pos + [c * dx - n * dy, n * dx + c * dy], rot, sc, v)
            return out[name]

        for n in self.parts:
            get(n)
        return out

    def mats(self, pose):
        return {k: v[0] for k, v in self.state(pose).items()}

    # ---- khớp ngược: đặt bàn chân, nắm tay đúng chỗ
    def solve(self, pose, limbs):
        """`pose["ik"] = {tên chi: (x, y[, chiều gập[, góc bàn]])}`; limbs = {tên: (trên, dưới, bàn|None, điểm đầu mút)}."""
        pose = dict(pose)
        ik = pose.pop("ik", {}) or {}
        fold = pose.pop("fold", {}) or {}
        for name, t in ik.items():
            if t is None:
                continue
            up, lo, end, tip = limbs[name]
            tx, ty = t[0], t[1]
            bend = t[2] if len(t) > 2 and t[2] is not None else 1
            ang = t[3] if len(t) > 3 else None
            par = self.parts[up].parent or "body"
            D, rot, sc = self.state(pose)[par]
            p0, p1 = np.array(self.parts[up].pivot, float), np.array(self.parts[lo].pivot, float)
            e = np.array(tip, float)
            u = pose.get(up, {})
            u = u if isinstance(u, dict) else {"r": u}
            c, n = math.cos(rot), math.sin(rot)
            dx, dy = u.get("dx", 0) * sc, u.get("dy", 0) * sc
            q0 = np.array(app(D, p0)) + [c * dx - n * dy, n * dx + c * dy]
            L1, L2 = math.hypot(*(p1 - p0)) * sc, math.hypot(*(e - p1)) * sc
            dv = np.array([tx, ty], float) - q0
            d = max(1e-6, math.hypot(*dv))
            full = (L1 + L2) * 0.998
            st = 1.0
            if d > full:
                st = min(1.16, d / full)
            else:
                lim = full * (fold.get(name, 0.965 if name.startswith("leg") else 0.72))
                if d < lim:
                    st = max(0.55, d / lim)                  # gập quá sâu thì thu ngắn như nhìn chéo
            L1, L2 = L1 * st, L2 * st
            d = min(max(d, abs(L1 - L2) + 0.5), (L1 + L2) * 0.999)
            base = math.atan2(dv[1], dv[0])
            a = math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
            th1 = base + a * bend
            q1 = q0 + L1 * np.array([math.cos(th1), math.sin(th1)])
            tgt = q0 + dv / math.hypot(*dv) * d
            th2 = math.atan2(tgt[1] - q1[1], tgt[0] - q1[0])
            abs1 = th1 - math.atan2(*(p1 - p0)[::-1])
            abs2 = th2 - math.atan2(*(e - p1)[::-1])
            deg = lambda r: (math.degrees(r) + 180) % 360 - 180
            low = pose.get(lo, {})
            low = low if isinstance(low, dict) else {"r": low}
            wide = 1.0 + (1.0 - st) * 0.3 if st < 1 else 1.0
            if name.startswith("leg"):
                pose[up] = {**u, "r": deg(abs1 - rot), "sy": st, "sx": wide}
                pose[lo] = {**low, "r": deg(abs2 - abs1), "sy": st, "sx": wide}
            else:
                pose[up] = {**u, "r": deg(abs1 - rot), "sx": st, "sy": st}
                pose[lo] = {**low, "r": deg(abs2 - abs1), "sx": max(st, 0.85), "sy": max(st, 0.85)}
            if end:
                en = pose.get(end, {})
                en = en if isinstance(en, dict) else {"r": en}
                if ang is not None or name.startswith("leg"):
                    pose[end] = {**en, "r": deg(math.radians(ang or 0) - abs2)}
        return pose

    def draw(self, fr, pose, hide=(), lut=None, fns=None, z=None, rim=True, inter=()):
        """inter = [(z, hàm())] vẽ chen giữa các lớp (vũ khí nằm dưới bàn tay chẳng hạn)."""
        m = self.mats(pose)
        items = [("body", 0)] + [(n, q.z) for n, q in self.parts.items()] + [(g, k) for k, g in inter]
        zz = {**{n: k for n, k in items}, **(z or {})}
        for n, _ in sorted(items, key=lambda t: zz[t[0]]):
            if callable(n):
                n()
                continue
            if n in hide:
                continue
            tex = self.body.tex if n == "body" else self.parts[n].tex
            fr.draw(tex, m[n], rim=self.dark if rim and n != "body" and zz[n] > 0 else 0, lut=lut, fn=(fns or {}).get(n))
        return m

    def at(self, m, name, p):
        """Điểm p của khung gốc, sau khi tạo dáng, nằm ở đâu."""
        return app(m[name], p)


# ------------------------------------------------------------------ sheet nguồn


class Source:
    """Sheet trận cũ đã làm sạch, đọc theo ô."""

    def __init__(self, rel, cell, bad=(), accents=(), keep_share=0.02):
        self.path = BUNDLE / rel
        self.cell = cell
        rgba = np.array(Image.open(self.path).convert("RGBA"))
        self.pal = Palette.of(rgba)
        self.bad = [self.pal.rgb.index(tuple(c), 1) for c in bad if tuple(c) in self.pal.rgb]
        self.sheet = self.pal.index(rgba)
        self.n_base = len(self.pal.rgb)
        for c in accents:
            self.pal.add(c)
        self.share = keep_share
        self.cache = {}

    def get(self, r, c, clean=None):
        key = (r, c)
        if key not in self.cache:
            n = self.cell
            a = self.sheet[r * n : r * n + n, c * n : c * n + n].copy()
            if self.bad:
                a = recolor_fringe(a, self.bad)
            a = main_part(a, self.share)
            self.cache[key] = a
        return self.cache[key]

    def tex(self, r, c):
        k = ("t", r, c)
        if k not in self.cache:
            self.cache[k] = Tex(self.get(r, c))
        return self.cache[k]


# ------------------------------------------------------------------ nội suy


def ease(t):
    return t * t * (3 - 2 * t)


def lerp_pose(a, b, t):
    out = {}
    for k in sorted(set(a) | set(b)):
        u, v = a.get(k, {}), b.get(k, {})
        if k == "ik":
            out["ik"] = {}
            continue
        if k == "fold":
            out[k] = {**u, **v}
            continue
        u = u if isinstance(u, dict) else {"r": u}
        v = v if isinstance(v, dict) else {"r": v}
        o = {}
        for f in set(u) | set(v):
            if f in ("o", "parent"):
                o[f] = u.get(f, v.get(f))
                continue
            d = 1.0 if f in ("sx", "sy", "s") else 0.0
            o[f] = u.get(f, d) + (v.get(f, d) - u.get(f, d)) * t
        out[k] = o
    if "ik" in out:
        ia, ib = a.get("ik", {}), b.get("ik", {})
        ik = {}
        for n in set(ia) | set(ib):
            p, q = ia.get(n), ib.get(n)
            if p is None or q is None:
                ik[n] = p if q is None else q
                continue
            g = lambda v, i, d=0: v[i] if len(v) > i and v[i] is not None else d
            ik[n] = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, g(q, 2, 1) if t >= 0.5 else g(p, 2, 1),
                     *((g(p, 3) + (g(q, 3) - g(p, 3)) * t,) if len(p) > 3 or len(q) > 3 else ()))
        out["ik"] = ik
    return out


def keys(ks, n=6, how=ease):
    """Danh sách (khung, tư thế) -> n tư thế nội suy."""
    out = []
    for i in range(n):
        if i <= ks[0][0]:
            out.append(ks[0][1])
            continue
        for (f0, a), (f1, b) in zip(ks, ks[1:]):
            if i <= f1:
                out.append(lerp_pose(a, b, how((i - f0) / (f1 - f0))))
                break
        else:
            out.append(ks[-1][1])
    return out


def merge(*ps):
    out = {}
    for p in ps:
        for k, v in p.items():
            if k in ("ik", "fold"):
                out[k] = {**out.get(k, {}), **v}
                continue
            v = v if isinstance(v, dict) else {"r": v}
            u = out.get(k, {})
            u = u if isinstance(u, dict) else {"r": u}
            out[k] = {**u, **v}
    return out


# ------------------------------------------------------------------ một con địch


class Unit:
    """Khung chung: mỗi hàng là một hàm row_<tên>() trả về 6 ảnh chỉ mục."""

    cell = 256
    foot = 219
    limbs: dict = {}
    rows = POSE_ROWS_BOSS
    dark = 0

    def fr(self):
        return Frame(self.cell, self.pal)

    def shot(self, pose, pup=None, pre=None, post=None, lut=None, world=None, warps=(), hide=(), z=None, fns=None, limbs=None, inter=()):
        """Dựng một khung: pre(fr, m) vẽ trước con rối, post(fr, m) vẽ sau."""
        pup = pup or self.pup
        f = self.fr()
        if world is not None:
            f.world = world
        f.warps = list(warps)
        q = pup.solve(pose, limbs or self.limbs)
        m = pup.mats(q)
        mm = {k: mul(f.world, v) for k, v in m.items()}
        if pre:
            pre(f, mm)
        pup.draw(f, q, hide=hide, lut=lut, fns=fns, z=z, inter=[(k, (lambda g=g: g(f, mm))) for k, g in inter])
        if post:
            post(f, mm)
        return self.done(f)

    floor_cut = 0                                            # >0: xoá mọi thứ lọt sâu dưới mặt đất quá mức này

    def done(self, f):
        f.fit()
        if self.floor_cut:
            f.a[f.Y > self.foot + self.floor_cut] = 0
        self.cut = getattr(self, "cut", 0) + f.lost()
        return despeck(f.crop(), 4)

    def build(self, only=None):
        out = []
        self.lostmap = {}
        for r in self.rows:
            if only and r not in only:
                out.append([np.zeros((self.cell, self.cell), np.uint8)] * 6)
                continue
            self.cut = 0
            fr = getattr(self, "row_" + r)()
            assert len(fr) == 6, (r, len(fr))
            self.lostmap[r] = self.cut
            out.append(fr)
        return out
