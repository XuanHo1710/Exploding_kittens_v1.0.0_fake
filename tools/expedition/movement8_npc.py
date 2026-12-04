"""Dựng 14 dân làng từ tranh Anh Hùng: bỏ vũ khí, đổi màu theo vùng, đổi dáng người, thêm mũ / tạp dề / gùi / gậy / râu.

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py smith
"""

from __future__ import annotations

import numpy as np
from PIL import Image

from movement8_core import BY, CX, K, REDRAW, WH, WW, dilate, erode, grid, label, over, sample, snap555, to_image
from movement8_human import body_of, build_human, core_of, flip, neck_of, ramp, row_map, solid

XX, YY = grid()
FACE = {"down": (0, 1), "dl": (-0.75, 0.66), "left": (-1, 0), "ul": (-0.75, -0.66), "up": (0, -1), "ur": (0.75, -0.66), "right": (1, 0), "dr": (0.75, 0.66)}


# ------------------------------------------------------------------ màu


def ramp_color(t, cols):
    """t 0..1 -> màu nội suy theo dải."""
    cols = np.array(cols, float) / 255
    x = np.clip(t, 0, 1) * (len(cols) - 1)
    i = np.minimum(x.astype(int), len(cols) - 2)
    f = (x - i)[..., None]
    return cols[i] * (1 - f) + cols[i + 1] * f


def hsv(c):
    mx, mn = c.max(-1), c.min(-1)
    d = mx - mn
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) * 60
    return np.where(d < 1e-6, 0, h), s, mx


def recolor(p, d, look):
    """Đổi màu theo vùng: tóc, áo, vạt, quần, giày. Giữ sáng tối và nét viền của tranh gốc; da mặt giữ nguyên."""
    m = solid(p)
    ax, top = core_of(m)
    h = BY - top
    ty = (YY - top) / h
    c = p[..., :3] / np.maximum(p[..., 3:4], 1e-6)
    H, S, V = hsv(c)
    lum = (c * [0.3, 0.59, 0.11]).sum(-1)
    fx = {0: 0, 1: -1, 2: 1, 3: 0}[d]
    neck = look.get("neck", 0.27)
    skin = (H > 5) & (H < 42) & (S > 0.16) & (S < 0.72) & (V > look.get("skin_v", 0.60)) & (lum > look.get("skin_l", 0.45))
    u = (XX - ax - fx * 2.2 * K) / K
    face = skin & (ty > 0.07) & (ty < neck + 0.015) & (np.abs(u) < look.get("face_w", 6.0)) & (d != 3)
    # mắt, miệng: điểm tối nằm gọn trong khuôn mặt
    face |= erode(dilate(face, 3), 3) & (ty > 0.12) & (ty < neck - 0.02) & (np.abs(u) < 5.0)
    hand = skin & (ty > 0.40) & (ty < 0.66) & look.get("hands", True) & (S < 0.6)
    zones = look["zones"]                              # [(tên, từ, đến)] theo tỉ lệ chiều cao
    out = p.copy()
    for name, a, b, dark, light in zones:
        z = m & (ty >= a) & (ty < b) & ~face & ~hand
        if name == "hair":
            z = m & ~face & (ty >= a) & (ty < b)
        if not z.any():
            continue
        lo, hi = np.percentile(lum[z], 4), np.percentile(lum[z], 97)
        t = np.clip((lum - lo) / max(hi - lo, 0.05), 0, 1)
        base = ramp_color(t, look["cols"][name])
        trim = look["cols"].get(name + "_trim")
        if trim is not None:
            gold = (S > 0.42) & (V > 0.62)
            base = np.where(gold[..., None], ramp_color(t, trim), base)
        line = np.clip((0.20 - lum) / 0.12, 0, 1)[..., None]        # giữ nét viền
        col = base * (1 - line * 0.85) + np.array([0.10, 0.085, 0.13]) * line * 0.85
        out[z, :3] = (col * p[..., 3:4])[z]
    sk = look.get("skin")
    if sk is not None:
        z = face | hand
        t = np.clip((lum - 0.25) / 0.62, 0, 1)
        out[z, :3] = (ramp_color(t, sk) * p[..., 3:4])[z]
    return out


# ------------------------------------------------------------------ bỏ vũ khí, đổi dáng


def strip(p, d, lf, ls):
    """Xoá vũ khí. lf = (trái, phải) ở mặt trước; ls = (trước mặt, sau lưng) ở mặt bên quay trái."""
    lim = {0: lf, 1: ls, 2: (ls[1], ls[0]) + tuple(ls[2:]), 3: (lf[1], lf[0]) + tuple(lf[2:])}[d]
    body, w = body_of(p, lim)
    q = p.copy()
    q[dilate(w, 2)] = 0
    lab, n = label(solid(q))
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 0
    if n:
        big = int(area.argmax())
        q[(lab != big) & (lab > 0)] = 0
    return q


def reshape(p, cfg):
    """Đổi tỉ lệ: đầu to/nhỏ, thân mập/gầy."""
    m = solid(p)
    ax, top = core_of(m)
    body, _ = body_of(p)
    nk = neck_of(body, top)
    h = BY - top
    nk = top + np.clip(nk - top, 0.24 * h, 0.33 * h)
    f0 = (nk - top) / h
    f1 = cfg.get("head_h", f0)
    ntop = BY - h * cfg.get("tall", 1.0)
    nneck = ntop + f1 * (BY - ntop)
    q = row_map(p, [top, nk, BY], [ntop, nneck, BY])
    y = np.arange(WH, dtype=float)
    head = 1 - ramp(y, nneck - 0.01 * h, nneck + 0.05 * h)
    t = (y - ntop) / (BY - ntop)
    belly = np.exp(-(((t - cfg.get("belly_at", 0.52)) / 0.2) ** 2)) * cfg.get("belly", 0.0)
    w = cfg.get("wide", 1.0) + belly
    w = head * cfg.get("head_w", 1.0) + (1 - head) * w
    return sample(q, ax + (XX - ax) / w[:, None], YY)


def clip_hair(p, d, cut, back=99.0):
    """Cắt tóc dài: bỏ phần tóc loe ra ngoài `cut` pixel ở vùng dưới đầu."""
    m = solid(p)
    ax, top = core_of(m)
    h = BY - top
    ty = (YY - top) / h
    u = (XX - ax) / K
    lim_l, lim_r = {0: (cut, cut), 1: (back, cut), 2: (cut, back), 3: (cut, cut)}[d]
    kill = (ty > 0.02) & (ty < 0.46) & ((u < -lim_l) | (u > lim_r))
    q = p.copy()
    q[kill] = 0
    return q


def trim(p, d, rules, walking=False):
    """Gọt mẩu vũ khí còn sót. rules: (từ, đến, nửa bề rộng mặt trước/sau, phía trước mặt, phía sau lưng), tính bằng pixel game."""
    m = solid(p)
    ax, top = core_of(m)
    ty, u = (YY - top) / (BY - top), (XX - ax) / K
    q = p.copy()
    for a, b, half, fwd, rear in rules:
        if walking:                                    # chân bước dài: không gọt phần chân
            b = min(b, 0.64)
            if a >= 0.6:
                continue
        l, r = {0: (half, half), 1: (fwd, rear), 2: (rear, fwd), 3: (half, half)}[d]
        q[(ty >= a) & (ty < b) & ((u < -l) | (u > r))] = 0
    lab, n = label(solid(q))
    if n:
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 0
        q[(lab != int(area.argmax())) & (lab > 0)] = 0
    return q


# ------------------------------------------------------------------ vẽ đồ


class Pen:
    """Vẽ lên một khung: biết đầu, thân, hướng nhìn."""

    def __init__(self, g, d, st, f):
        self.g, self.d, self.st, self.f = g, d, st, f
        m = solid(g)
        self.ax, self.top = core_of(m)
        self.h = BY - self.top
        self.fx, self.fy = FACE[d]
        self.m = m
        ys = slice(int(self.top + 0.3 * self.h), int(self.top + 0.55 * self.h))
        xs = np.nonzero(m[ys].sum(0) > 0.3 * (ys.stop - ys.start))[0]
        self.bx = float((xs[0] + xs[-1]) / 2) if len(xs) else self.ax
        self.bob = np.sin(2 * np.pi * f / 3) * (0.5 if st != "idle" else 0.0)

    def y(self, t):
        return self.top + t * self.h

    def layer(self, mask, cols, light=0.0, shade="round", under=False, rim=2):
        """Tô một mặt nạ theo dải màu (tối -> sáng), sáng từ trên-trái, viền tối."""
        ys, xs = np.nonzero(mask)
        if not len(ys):
            return
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        u, v = (XX - x0) / (x1 - x0), (YY - y0) / (y1 - y0)
        if shade == "round":
            t = 0.95 - 0.75 * np.hypot(u - 0.34, v - 0.22)
        elif shade == "flat":
            t = 0.72 - 0.35 * u * 0.6 - 0.25 * v
        elif shade == "weave":
            t = 0.62 + 0.22 * np.sign(np.sin(XX * 2.1 / K * np.pi / 2) * np.sin(YY * 2.1 / K * np.pi / 2)) - 0.35 * np.abs(u - 0.4)
        elif shade == "fold":
            t = 0.6 + 0.24 * np.sin(u * 13 + 2 * v) - 0.2 * (u - 0.4)
        else:                                          # wrap: khăn quấn
            t = 0.62 + 0.26 * np.sin(v * 15 + u * 5) - 0.25 * np.abs(u - 0.4)
        lay = np.zeros((WH, WW, 4))
        lay[..., :3] = ramp_color(t + light, cols)
        lay[..., 3] = 1
        edge = mask & ~erode(mask, rim) if rim else np.zeros_like(mask)
        lay[edge, :3] = np.array(cols[0], float) / 255 * 0.5
        lay *= mask[..., None]
        self.g = over(self.g, lay) if under else over(lay, self.g)

    def ell(self, x, y, rx, ry):
        return ((XX - x) / (rx * K)) ** 2 + ((YY - y) / (ry * K)) ** 2 <= 1

    def box(self, x0, y0, x1, y1, skew=0.0):
        s = skew * (YY - y0) / max(1, (y1 - y0))
        return (XX >= x0 + s) & (XX <= x1 - s) & (YY >= y0) & (YY <= y1)

    def line(self, x0, y0, x1, y1, w):
        dx, dy = x1 - x0, y1 - y0
        L = max(1e-6, dx * dx + dy * dy)
        t = np.clip(((XX - x0) * dx + (YY - y0) * dy) / L, 0, 1)
        return np.hypot(XX - x0 - t * dx, YY - y0 - t * dy) <= w * K / 2

    def poly(self, pts):
        inside = np.zeros((WH, WW), bool)
        j = len(pts) - 1
        for i in range(len(pts)):
            (xi, yi), (xj, yj) = pts[i], pts[j]
            cond = ((yi > YY) != (yj > YY)) & (XX < (xj - xi) * (YY - yi) / (yj - yi + 1e-9) + xi)
            inside ^= cond
            j = i
        return inside

    # --- mũ

    def straw(self, cols, r=12.5, drop=0.085):
        """nón lá / mũ rơm rộng vành"""
        y = self.y(drop)
        cx = self.ax + self.fx * 0.6 * K
        self.layer(self.poly([(cx - r * K, y + 1.2 * K), (cx - 0.8 * K, y - 7.4 * K), (cx + 0.8 * K, y - 7.4 * K), (cx + r * K, y + 1.2 * K), (cx + r * 0.72 * K, y + 3.2 * K), (cx, y + 4.2 * K), (cx - r * 0.72 * K, y + 3.2 * K)]), cols, 0.0, "weave")

    def brim(self, cols, crown_h=6.0, r=10.5, crown=6.2, drop=0.10, band=None):
        """mũ có vành"""
        y = self.y(drop)
        cx = self.ax + self.fx * 0.5 * K
        self.layer(self.ell(cx, y, r, 2.6), cols, -0.12, "round")
        self.layer(self.box(cx - crown * K, y - crown_h * K, cx + crown * K, y + 0.4 * K, 0.6 * K) | self.ell(cx, y - crown_h * K, crown - 0.4, 1.8), cols, 0.06, "flat")
        if band:
            self.layer(self.box(cx - crown * K, y - 2.0 * K, cx + crown * K, y + 0.2 * K), band, 0.0, "flat")

    def kettle(self, cols, drop=0.115):
        y = self.y(drop)
        cx = self.ax + self.fx * 0.4 * K
        self.layer(self.ell(cx, y - 1.4 * K, 7.0, 6.2) & (YY < y + 0.4 * K), cols, 0.04, "round")
        self.layer(self.ell(cx, y, 9.2, 2.2), cols, -0.05, "round")
        self.layer(self.ell(cx, y - 7.4 * K, 1.2, 1.2), cols, 0.1, "round")

    def turban(self, cols, jewel=None, r=8.6, drop=0.10, size=5.6):
        y = self.y(drop)
        cx = self.ax
        self.layer(self.ell(cx, y - 2.2 * K, r, size), cols, 0.05, "wrap")
        self.layer(self.ell(cx, y - size * K - 0.6 * K, r * 0.42, 2.4), cols, 0.15, "round")
        if jewel and self.fy >= 0:
            self.layer(self.ell(cx + self.fx * 5 * K, y - 1.2 * K, 1.7, 1.7), jewel, 0.2, "round")

    def toque(self, cols, drop=0.10):
        """mũ đầu bếp"""
        y = self.y(drop)
        cx = self.ax
        pu = [(-4.2, -6.4, 4.0), (0.2, -8.0, 4.4), (4.2, -6.2, 4.0)]
        mask = np.zeros((WH, WW), bool)
        for dx, dy, r in pu:
            mask |= self.ell(cx + dx * K, y + dy * K, r, r * 0.9)
        self.layer(mask | self.box(cx - 5.6 * K, y - 5.5 * K, cx + 5.6 * K, y), cols, 0.1, "fold")
        self.layer(self.box(cx - 6.4 * K, y - 2.6 * K, cx + 6.4 * K, y + 0.6 * K), cols, 0.0, "flat")

    def scarf_head(self, cols, r=7.3, drop=0.13, dots=None):
        """khăn trùm đầu, buộc sau gáy"""
        y = self.y(drop)
        cx = self.ax + (0.4 * self.fx * K)
        side = -self.fx
        face_cut = np.zeros((WH, WW), bool)
        if self.fy >= 0:
            face_cut = self.ell(self.ax + self.fx * 3.6 * K, self.y(0.205), 5.0, 5.6)
        m = (self.ell(cx, y + 0.4 * K, r, 7.4)) & (YY < self.y(0.29)) & ~face_cut
        self.layer(m, cols, 0.0, "round")
        if dots:
            gx, gy = np.floor((XX - round(cx / K) * K) / K), np.floor((YY - round(y / K) * K) / K)
            dot = erode(m, 4) & ((gx + 2 * (np.floor(gy / 3) % 2)) % 4 == 0) & (gy % 3 == 0)
            lay = np.zeros((WH, WW, 4))
            lay[dot, :3] = np.array(dots, float) / 255
            lay[dot, 3] = 1
            self.g = over(lay, self.g)
        if self.fy >= -0.1:
            self.layer(m & (np.abs(YY - self.y(0.075)) < 1.1 * K), cols, -0.35, "flat", rim=0)
        else:
            self.layer(self.ell(cx - self.fx * 4 * K, self.y(0.225), 2.6, 2.0), cols, -0.1, "round")
        if side or self.fy < 0:
            bx = cx + side * 7.0 * K
            self.layer(self.poly([(bx - 2 * K, self.y(0.24)), (bx + 2 * K, self.y(0.24)), (bx + (1.5 + side) * K, self.y(0.40)), (bx - (1.5 - side) * K, self.y(0.38))]), cols, -0.05, "fold")

    def cap(self, cols, drop=0.10):
        y = self.y(drop)
        cx = self.ax
        self.layer(self.ell(cx, y - 1.5 * K, 7.2, 4.4), cols, 0.05, "round")
        self.layer(self.ell(cx + self.fx * 6.5 * K, y + 1.4 * K + self.fy * 0.8 * K, 4.6, 1.5), cols, -0.1, "flat") if self.fy >= 0 else None

    # --- mặt

    def face(self, t=0.19, rx=4.4, ry=3.8, push=3.2, hair=None):
        """khuôn mặt rõ mắt (cho người có mặt gốc bị tóc / mũ che)"""
        if self.fy < -0.1:
            return
        cx = self.ax + self.fx * push * K
        self.layer(self.ell(cx, self.y(t), rx * (1 - 0.28 * abs(self.fx)), ry), self.skin, 0.18, "round", rim=1)
        eyes = [(-1.9, 1), (1.9, 1)] if abs(self.fx) < 0.3 else [(self.fx * 2.6, 1), (-self.fx * 0.6, 1)] if abs(self.fx) < 0.9 else [(self.fx * 1.6, 1)]
        y0 = round((self.y(t) - 0.6 * K) / K) * K
        for dx, _ in eyes:
            x0 = round((cx + dx * K) / K - 0.5) * K
            m = (XX >= x0) & (XX < x0 + K) & (YY >= y0) & (YY < y0 + 2 * K)
            lay = np.zeros((WH, WW, 4))
            lay[m] = (0.11, 0.08, 0.12, 1)
            self.g = over(lay, self.g)

    def beard(self, cols, long=0.40, w=5.2, stache=True):
        if self.fy < -0.1:
            return
        cx = self.ax + self.fx * 3.4 * K
        y0 = self.y(0.205)
        y1 = self.y(long)
        ww = w * (1 - 0.35 * abs(self.fx))
        self.layer(self.poly([(cx - ww * K, y0 - 0.5 * K), (cx - ww * 0.5 * K, y0 + 1.2 * K), (cx + ww * 0.5 * K, y0 + 1.2 * K), (cx + ww * K, y0 - 0.5 * K), (cx + (ww * 0.8 - self.fx * 0.6) * K, (y0 + y1) / 2), (cx - self.fx * 0.8 * K, y1), (cx - (ww * 0.8 + self.fx * 0.6) * K, (y0 + y1) / 2)]), cols, 0.0, "fold", rim=1)
        if stache:
            self.layer(self.ell(cx + self.fx * 0.8 * K, y0 + 0.2 * K, ww * 0.75, 1.3), cols, 0.1, "round")

    def glasses(self, cols):
        if self.fy < -0.1:
            return
        y = self.y(0.172)
        cx = self.ax + self.fx * 4.4 * K
        gap = 2.6 * (1 - 0.45 * abs(self.fx))
        for sx in (-1, 1) if abs(self.fx) < 0.9 else (0,):
            ring = self.ell(cx + sx * gap * K, y, 2.0, 1.8) & ~self.ell(cx + sx * gap * K, y, 1.0, 0.9)
            self.layer(ring, cols, 0.2, "flat")
        self.layer(self.line(cx - 5 * K if self.fx > 0 else cx, y, cx + 5 * K if self.fx < 0 else cx, y, 0.9), cols, 0.1, "flat") if abs(self.fx) > 0.5 else None

    # --- thân

    def apron(self, cols, w=6.4, t0=0.36, t1=0.80, strap=True):
        """tạp dề ở phía trước"""
        vis = {"down": 1.0, "dl": 0.82, "dr": 0.82, "left": 0.42, "right": 0.42}.get(self.d, 0)
        inner = erode(self.m, 2)
        if vis:
            cx = self.bx + self.fx * (3.6 if abs(self.fx) < 0.9 else 5.2) * K
            ww = w * vis
            top, mid, bot = self.y(t0), self.y(t0 + 0.14), self.y(t1)
            m = self.poly([(cx - ww * 0.62 * K, top), (cx + ww * 0.62 * K, top), (cx + ww * 0.8 * K, mid), (cx + ww * 1.06 * K, bot - 2 * K), (cx + ww * 0.8 * K, bot), (cx - ww * 0.8 * K, bot), (cx - ww * 1.06 * K, bot - 2 * K), (cx - ww * 0.8 * K, mid)])
            self.layer(m & inner, cols, 0.0, "fold")
            self.layer(self.box(cx - ww * K, mid + 1 * K, cx + ww * K, mid + 2.6 * K) & inner, cols, -0.28, "flat")
        elif strap:                                    # dây buộc sau lưng
            y = self.y(t0 + 0.15)
            self.layer(self.box(0, y, WW, y + 1.6 * K) & inner, cols, -0.1, "flat")
            c = self.bx - self.fx * 3 * K
            self.layer(self.poly([(c - 2.4 * K, y - 1.4 * K), (c + 2.4 * K, y - 1.4 * K), (c + 1.8 * K, y + 5 * K), (c, y + 2.4 * K), (c - 1.8 * K, y + 5 * K)]) & inner, cols, 0.05, "flat")

    def skirt(self, cols, t0=0.50, t1=0.92, w0=6.2, w1=9.4, hem=None, shoe=None):
        """váy dài tới cổ chân, gấu váy đưa theo bước"""
        walk = self.st != "idle"
        sway = (np.sin(2 * np.pi * self.f / 6) * 1.5 if walk else 0.0) * K
        drag = -self.fx * (3.2 if self.st == "run" else 1.4 if walk else 0.6) * K
        side = 1 - 0.14 * abs(self.fx)
        y0, y1 = self.y(t0), self.y(t1)
        t = np.clip((YY - y0) / (y1 - y0), 0, 1)
        cx = self.bx + (sway * (1 if self.fy >= 0 else -1) + drag) * t**1.4
        half = (w0 + (w1 - w0) * t**0.8) * side * K
        wave = 0.8 * K * np.sin((XX - cx) / K * 0.9 + self.f * (1.05 if walk else 0))
        m = (np.abs(XX - cx) <= half) & (YY >= y0) & (YY <= y1 + wave)
        # chân và vạt áo cũ thò ra ngoài váy thì bỏ; vẽ lại đôi giày bước dưới gấu
        out = ~m & ((YY > self.y(t0 + 0.11)) | ((YY > self.y(t0 - 0.02)) & (np.abs(XX - cx) > half + 2.4 * K)))
        self.g[out] = 0
        st = np.sin(2 * np.pi * self.f / 6) if walk else 0.0
        stride = (4.6 if self.st == "run" else 3.4) * st
        base = cx[int(min(y1, WH - 1)), 0]
        for k in (1, -1):
            x = base + k * (stride * self.fx + 2.6 * (1 - 0.75 * abs(self.fx)) * (1 if self.fy >= 0 else -1)) * K + self.fx * 1.2 * K
            lift = max(0.0, k * np.cos(2 * np.pi * self.f / 6)) * 1.6 if walk else 0.0
            self.layer(self.ell(x, BY - (1.9 + lift) * K, 3.0, 2.0) & (YY < BY), shoe or LEATHER, 0.0, "round", rim=1)
        self.layer(m, cols, 0.0, "fold")
        if hem:
            self.layer(m & (YY > y1 + wave - 2.6 * K) & (YY <= y1 + wave - 1.2 * K), hem, 0.2, "flat", rim=0)
        self.m = solid(self.g)

    def shawl(self, cols, fringe=None, t=0.275, deep=0.17):
        """khăn choàng vai: sau lưng xoè thành tam giác, phía trước hai vạt chéo"""
        y0 = self.y(t)
        side = 1 - 0.16 * abs(self.fx)
        v = (YY - y0) / (deep * self.h)
        u = (XX - self.bx) / (8.6 * side * K)
        shoulder = (v >= 0) & (v <= 0.62 - 0.10 * u**2) & (np.abs(u) <= np.clip(0.55 + 1.2 * v, 0, 1.0))
        if self.fy < -0.1:
            m = shoulder | ((v >= 0) & (v <= 1.5 - 1.25 * np.abs(u + 0.25 * self.fx)) & (np.abs(u) < 1.0))
        else:
            k = u - 0.40 * self.fx
            m = shoulder | ((v > 0.3) & (v < 1.3) & (np.abs(k) < 0.34 - 0.14 * (v - 0.3)))
        self.layer(m, cols, 0.0, "wrap")
        if fringe:
            low = m & ~np.roll(m, -2 * K, axis=0)
            self.layer(low & (np.floor(XX / K) % 2 == 0), fringe, 0.2, "flat", rim=0)
        if self.fy > -0.1:                              # ghim cài
            self.layer(self.ell(self.bx + self.fx * 3.6 * K, y0 + 0.46 * deep * self.h, 1.2, 1.2), STRAW, 0.2, "round", rim=0)

    def bun(self, cols, r=3.4, up=0.02, back=5.6):
        """búi tóc sau đầu"""
        cx = self.ax - self.fx * back * K
        cy = self.y(up + (0.10 if self.fy < -0.1 else 0.0) + 0.05 * abs(self.fx))
        self.layer(self.ell(cx, cy, r, r * 0.92), cols, 0.06, "round", under=self.fy > -0.1)

    def pack(self, cols, rx=8.0, ry=9.0, t=0.44, shade="weave", lid=None, top=None, off=8.2):
        """gùi / ba lô sau lưng"""
        cx = self.bx - self.fx * off * K
        cy = self.y(t) + self.bob * K
        under = self.fy >= -0.1
        if self.d == "down":
            cy -= 3.0 * K
        elif self.fy > 0:
            cy -= 1.2 * K
        wx = rx * (1.0 if abs(self.fx) < 0.5 else 0.82 if abs(self.fx) < 0.9 else 0.66)
        body = self.poly([(cx - wx * K, cy - ry * K), (cx + wx * K, cy - ry * K), (cx + wx * 0.92 * K, cy + ry * 0.7 * K), (cx + wx * 0.6 * K, cy + ry * K), (cx - wx * 0.6 * K, cy + ry * K), (cx - wx * 0.92 * K, cy + ry * 0.7 * K)])
        stuff = []
        if top:
            for i, (dx, dy, r, cc) in enumerate(top):
                stuff.append((self.ell(cx + dx * wx / rx * K, cy - ry * K + dy * K, r, r), cc))
        if under:
            self.layer(body, cols, 0.0, shade, under=True)
            for mm, cc in stuff:
                self.layer(mm, cc, 0.1, "round", under=True)
        else:
            for mm, cc in stuff:
                self.layer(mm, cc, 0.1, "round")
            self.layer(body, cols, 0.0, shade)
        if lid:
            self.layer(self.box(cx - (wx + 0.6) * K, cy - (ry + 0.8) * K, cx + (wx + 0.6) * K, cy - (ry - 1.8) * K), lid, 0.0, "flat", under=under)
        if self.fy > 0.3:                              # quai đeo
            inner = erode(self.m, 2)
            for sx in (-1, 1):
                x = self.bx + self.fx * 2 * K + sx * 4.6 * (1 - 0.3 * abs(self.fx)) * K
                self.layer(self.line(x, self.y(0.31), x - sx * 0.8 * K, self.y(0.46), 1.7) & inner, cols, -0.25, "flat")

    def hand(self, side=1, reach=9.0, t=0.50):
        """vị trí bàn tay phải (side=1) hoặc trái (-1); trả về (x, y, nằm trước thân?)"""
        if self.d == "ul" and side > 0:                # tay bên kia bị thân che: đổi tay cho thấy đồ
            side = -side
        rx, ry = -self.fy * side, self.fx * side
        sw = 0.0
        if self.st != "idle":
            sw = np.sin(2 * np.pi * self.f / 6) * 0.7 * K
        x = self.bx + rx * reach * K + self.fx * ((7.0 if abs(self.fx) > 0.9 else 5.0) + (2.6 if self.st == "run" else 0)) * K * (abs(self.fx) > 0.3)
        return x, self.y(t) + ry * 1.2 * K + self.bob * K, ry >= -0.05 and not (self.fy < -0.5 and abs(rx) < 0.3)

    def pole(self, cols, side=1, up=0.20, down=0.98, w=1.8, reach=9.0, tip=None, tilt=0.0):
        x, y, front = self.hand(side, reach)
        y0, y1 = self.y(up), min(self.y(down), BY - 1)
        dx = tilt * self.fx * K
        if self.fy < -0.5 and abs(self.fx) < 0.1:
            front = True
        c = round(x / K - 0.5) * K                     # gậy nằm đúng lưới pixel: 1 cột sáng, 1 cột tối
        x = c + K
        shaft = np.zeros((WH, WW, 4))
        run = (YY >= y0) & (YY <= y1)
        for k, tone in ((0, 2), (1, 0)):
            m = run & (XX >= c + k * K) & (XX < c + (k + 1) * K)
            shaft[m, :3] = np.array(cols[tone], float) / 255
            shaft[m, 3] = 1
        dx = 0.0
        self.g = over(shaft, self.g) if front else over(self.g, shaft)
        if tip:
            tip(self, x + dx, y0, not front)
        if front:
            self.layer(self.ell(x, y, 2.0, 1.9), self.skin, 0.1, "round")
        return x, y0

    skin = [(150, 92, 66), (206, 146, 108), (240, 192, 152)]


# ------------------------------------------------------------------ từng người

STEEL = [(44, 46, 62), (88, 92, 112), (138, 144, 162), (198, 204, 216)]
WOOD = [(58, 36, 22), (104, 68, 38), (150, 104, 60), (190, 144, 92)]
STRAW = [(110, 78, 34), (168, 128, 58), (214, 176, 92), (244, 216, 140)]
LINEN = [(120, 112, 100), (178, 170, 154), (222, 214, 198), (250, 246, 236)]
LEATHER = [(56, 34, 24), (96, 60, 38), (138, 90, 56), (176, 124, 82)]
WICKER = [(84, 54, 28), (132, 90, 46), (178, 130, 72), (212, 168, 104)]
WHITE = [(112, 112, 128), (172, 172, 186), (220, 220, 228), (250, 250, 252)]
LEAF = [(36, 66, 34), (62, 104, 46), (98, 148, 64), (150, 190, 94)]
BLACK = [(22, 20, 28), (40, 38, 48), (62, 60, 72), (96, 94, 108)]
SCARF = [(84, 28, 44), (132, 46, 62), (178, 76, 82), (212, 118, 108)]
FLAME = [(176, 72, 20), (240, 150, 40), (255, 214, 104), (255, 246, 196)]
RED = [(84, 22, 26), (134, 38, 38), (184, 66, 54), (222, 110, 84)]

# vùng thân: (tên, từ, đến, _, _) theo tỉ lệ chiều cao tính từ đỉnh đầu
ZONES = [("hair", -0.1, 0.27, 0, 0), ("coat", 0.27, 0.56, 0, 0), ("skirt", 0.56, 0.80, 0, 0), ("boot", 0.80, 1.1, 0, 0)]


def zones(neck=0.27, waist=0.56, hem=0.80):
    return [("hair", -0.1, neck, 0, 0), ("coat", neck, waist, 0, 0), ("skirt", waist, hem, 0, 0), ("boot", hem, 1.1, 0, 0)]


def wear_elder(a):
    a.beard(WHITE, 0.47, 5.6)
    a.pole(WOOD, 1, 0.44, 0.99, 2.0, 8.0, lambda s, x, y, u: s.layer(s.ell(x, y, 2.0, 1.8), WOOD, 0.15, "round", under=u))


def wear_smith(a):
    a.apron(LEATHER, 7.4, 0.34, 0.82)
    a.beard([(52, 26, 16), (92, 46, 26), (134, 72, 40), (170, 104, 62)], 0.335, 5.6)

    def head(s, x, y, u):
        s.layer(s.box(x - 4.2 * K, y - 2.4 * K, x + 4.2 * K, y + 2.4 * K), STEEL, 0.0, "flat", under=u)

    a.pole(WOOD, 1, 0.40, 0.66, 1.8, 10.0, head)


def wear_herbalist(a):
    a.pack(WICKER, 7.4, 8.0, 0.45, "weave", WOOD, [(-4, -1.5, 2.8, LEAF), (0, -3.0, 3.2, LEAF), (4, -1.5, 2.6, LEAF), (2.4, -4.0, 1.5, RED), (-2.4, -3.6, 1.4, [(120, 90, 30), (200, 160, 60), (240, 214, 110)])])
    a.scarf_head(SCARF, dots=(246, 226, 190))


def wear_hunter(a):
    o = -1 if a.fx > 0 else 1                           # miệng ống tên nghiêng ra sau lưng
    cx = a.bx - a.fx * 8.4 * K
    q = [(50, 30, 22), (88, 56, 36), (126, 84, 54), (160, 116, 80)]
    under = a.fy >= -0.1
    tube = (a.line(cx + o * 4 * K, a.y(0.27), cx - o * 3 * K, a.y(0.56), 5.4), q, 0.1, "flat", 2)
    band = (a.line(cx + o * 1.2 * K, a.y(0.345), cx + o * 5.2 * K, a.y(0.345), 1.2) & tube[0], q, 0.5, "flat", 0)
    plumes = [(a.line(cx + o * (dx + 4.4) * K, a.y(0.265), cx + o * (dx * 1.5 + 5.4) * K, a.y(0.185), 1.4), cc, 0.1, "flat", 0)
              for dx, cc in ((-1.8, WHITE), (0.2, RED), (2.0, WHITE))]
    parts = plumes + [tube, band]
    for mm, cc, li, sh, rim in parts[::-1] if under else parts:
        a.layer(mm, cc, li, sh, under=under, rim=rim)
    if a.fy > 0.3:                                      # quai đeo chéo ngực
        a.layer(a.line(a.bx - 5 * K + a.fx * 2 * K, a.y(0.31), a.bx + 5 * K + a.fx * 2 * K, a.y(0.52), 1.8) & erode(a.m, 2), q, -0.1, "flat", rim=0)


def coat_tail(a, cols):
    """Chéo lên: thay vạt áo rách mép bằng một vạt liền, gọt luôn mẩu chuôi kiếm còn sót ở hông trước."""
    r = -np.sign(a.fx)
    run = a.st == "run"
    w = 0.8 * np.sin(2 * np.pi * a.f / 6) if a.st != "idle" else 0.0
    far = 11.5 if run else 9.0 if a.st == "walk" else 8.0
    pt = lambda x, t: (a.bx + r * x * K, a.y(t))
    m = a.poly([pt(-4.6, 0.50), pt(6.2, 0.50), pt(7.6, 0.60), pt(far, 0.71 + 0.01 * w), pt(far - 0.6, 0.755 + 0.01 * w), pt(far - 4, 0.80 + 0.012 * w),
                pt(far - 7.5, 0.80), pt(1.5, 0.765), pt(-1.6, 0.70), pt(-3.8, 0.60)])
    c = a.g[..., :3] / np.maximum(a.g[..., 3:4], 1e-6)
    grey = solid(a.g) & (c[..., 2] > c[..., 0] - 0.02)
    u, t = (XX - a.bx) * r / K, (YY - a.top) / a.h
    old = ((u > 4.5) & (t > 0.48) & (t < 0.86)) | ((u < -5.5) & (t > 0.44) & (t < 0.66))
    rag = ((u > 6.4) & (t > 0.47) & (t < 0.80)) | ((u < -6.6) & (t > 0.50) & (t < 0.66))
    a.g[dilate(grey & old, 1) & (grey | rag) & ~m] = 0
    if a.st != "idle":                                 # chân cũ nằm khuất sau vạt áo: vẽ lại hai chân bước
        a.g[(t > 0.63) & ~m] = 0
        a.g[(t > 0.44) & (u < -5.2) & grey] = 0
        st = np.sin(2 * np.pi * a.f / 6)
        for k in (-1, 1):
            s, c = k * st, k * np.cos(2 * np.pi * a.f / 6)
            x = -s * (7.0 if run else 4.6) + (0.8 if run else 0.2) + 1.0 * k
            up = max(0.0, c) * (3.0 if run else 1.8) + max(0.0, -s) * (1.6 if run else 0.6) + (1.0 if k < 0 else 0.0)
            knee = -s * (2.6 if run else 2.0) - max(0.0, c) * 2.0 + 0.8 * k
            X, Y = lambda v: a.bx + r * v * K, lambda v: BY - v * K
            hy, ky, fy = (BY - a.y(0.64)) / K, 10.5 + 0.4 * up, 3.4 + up
            dark = -0.16 if k < 0 else 0.02
            for x0, y0, x1, y1, w0, w1, col in ((0.4 * k, hy, knee, ky, 3.3, 2.7, cols), (knee, ky, x, fy, 2.6, 2.1, LEATHER)):
                a.layer(a.poly([(X(x0 - w0), Y(y0)), (X(x0 + w0), Y(y0)), (X(x1 + w1), Y(y1 - 0.6)), (X(x1 - w1), Y(y1 - 0.6))]), col, dark, "flat")
            a.layer(a.ell(X(x - 1.0), Y(1.9 + up), 3.4, 2.1) & (YY < BY), LEATHER, dark, "round", rim=1)
    a.layer(m, cols, 0.04, "fold")
    a.m = solid(a.g)


def wear_cook(a):
    if a.fy < -0.1 and abs(a.fx) > 0.1 and a.d != 1:
        coat_tail(a, [(70, 78, 104), (104, 114, 142), (144, 154, 180)])
    a.apron(LINEN, 8.0, 0.36, 0.84)
    a.toque(WHITE)
    a.layer(a.ell(a.ax + a.fx * 4.6 * K, a.y(0.215), 3.6 * (1 - 0.3 * abs(a.fx)), 1.2), [(60, 36, 24), (100, 62, 38), (140, 92, 58)], 0.0, "round") if a.fy >= 0 else None

    def ladle(s, x, y, u):
        s.layer(s.ell(x, y, 2.4, 2.0), STEEL, 0.1, "round", under=u)

    a.pole(WOOD, 1, 0.38, 0.62, 1.5, 10.2, ladle)


def wear_scholar(a):
    a.face(0.185, 4.2, 4.0, 2.8)
    a.glasses([(120, 92, 40), (200, 160, 80), (240, 210, 130)])
    if a.fy >= -0.1:
        x, y = a.bx + a.fx * 6 * K, a.y(0.52)
        w = 4.6 * (1 - 0.35 * abs(a.fx))
        a.layer(a.box(x - w * K, y - 3.8 * K, x + w * K, y + 3.8 * K), [(70, 24, 30), (124, 42, 46), (170, 70, 66)], 0.0, "flat")
        a.layer(a.box(x + (w - 1.3) * K, y - 3.0 * K, x + (w - 0.2) * K, y + 3.0 * K), LINEN, 0.0, "flat")
    a.cap([(34, 40, 66), (52, 62, 98), (78, 92, 134), (112, 128, 168)])


def wear_child(a):
    a.face(0.265, 4.6, 3.6, 2.4)


def wear_merchant(a):
    a.face(0.185, 4.8, 4.2, 2.8)
    a.pack([(88, 52, 36), (136, 84, 54), (178, 120, 78), (212, 160, 112)], 10.0, 10.5, 0.44, "fold", LEATHER, [(-5.5, -1.0, 3.6, RED), (0.5, -2.2, 4.0, STRAW), (6, -0.6, 3.2, [(30, 70, 84), (50, 110, 124), (86, 154, 160)])], off=8.4)
    a.turban([(130, 72, 20), (190, 116, 34), (232, 164, 66), (252, 210, 120)], [(30, 110, 110), (70, 190, 180), (180, 250, 230)], drop=0.07, size=5.0)
    a.layer(a.ell(a.ax + a.fx * 4.4 * K, a.y(0.225), 3.4 * (1 - 0.3 * abs(a.fx)), 1.2), BLACK, 0.1, "round") if a.fy >= 0 else None


def wear_soldier(a):
    a.face(0.19, 4.2, 4.0, 2.8)
    a.kettle(STEEL)

    def tip(s, x, y, u):
        s.layer(s.poly([(x, y - 6.5 * K), (x + 2.4 * K, y - 1.5 * K), (x + 0.9 * K, y + 1.2 * K), (x - 0.9 * K, y + 1.2 * K), (x - 2.4 * K, y - 1.5 * K)]), STEEL, 0.15, "flat", under=u)

    a.pole(WOOD, 1, -0.04, 0.98, 1.8, 10.0, tip)


def wear_fisher(a):
    a.face(0.19, 4.4, 4.2, 2.8)
    x, y, front = a.hand(1, 8.4)
    back = -a.fx if abs(a.fx) > 0.3 else (-1 if a.d == "down" else 1)
    tx = x + back * (19 if abs(a.fx) > 0.3 else 2.5) * K
    if abs(a.fx) > 0.3:
        x -= a.fx * 1.5 * K
    a.layer(a.line(x - back * 2 * K, y + 4 * K, tx, a.y(-0.08), 1.7), WOOD, -0.1, "flat", under=not front, rim=0)
    if front:
        a.layer(a.ell(x, y, 2.0, 1.9), a.skin, 0.1, "round")
    a.straw(STRAW, 11.5)
    cx = a.bx - a.fx * 5 * K + {"down": 7, "up": -7}.get(a.d, 0) * K
    a.layer(a.ell(cx, a.y(0.60), 4.2, 4.0), WICKER, 0.0, "weave", under=a.fy > 0.1)


def wear_nomad(a):
    c = [(96, 64, 36), (150, 106, 60), (200, 154, 96), (236, 200, 144)]
    a.skirt([(120, 84, 50), (168, 128, 82), (206, 170, 118), (240, 214, 166)], 0.55, 0.92, 6.4, 8.6, [(120, 58, 34), (168, 88, 48), (208, 130, 78)])
    a.face(0.185, 4.8, 3.6, 2.8)
    a.turban(c, None, 8.4, 0.085, 5.2)
    if a.fy >= -0.1:                                    # khăn che nửa mặt
        cx = a.ax + a.fx * 3.4 * K
        a.layer(a.poly([(cx - 6.0 * K, a.y(0.215)), (cx + 6.0 * K, a.y(0.215)), (cx + 6.8 * K, a.y(0.31)), (cx, a.y(0.37)), (cx - 6.8 * K, a.y(0.31))]) & dilate(a.m, 2), c, -0.08, "fold")


def wear_lamplighter(a):
    a.brim(BLACK, 8.4, 9.4, 5.6, 0.095, [(96, 60, 20), (170, 112, 40), (216, 160, 70)])

    def lamp(s, x, y, u):
        side = {"down": -1, "up": 1}.get(s.d) or np.sign(s.fx)
        lx = round((x + side * 4.6 * K) / K) * K
        parts = [(s.line(x, y, lx, y + 0.4 * K, 1.4), BLACK, 0.2, "flat", 2), (s.box(lx - 3 * K, y + 1.0 * K, lx + 3 * K, y + 7.6 * K), BLACK, 0.1, "flat", 2),
                 (s.box(lx - 2 * K, y + 2.2 * K, lx + 2 * K, y + 6.4 * K), FLAME, 0.3, "round", 0)]
        for mm, cc, li, sh, rim in parts[::-1] if u else parts:
            s.layer(mm, cc, li, sh, under=u, rim=rim)

    a.pole(WOOD, 1, -0.06, 0.98, 1.6, 9.6, lamp)


def wear_granny(a):
    a.skirt(GRAPE, 0.46, 0.91, 6.4, 8.8, STRAW)
    a.face(0.20, 4.4, 3.8, 2.8)
    if a.fy >= -0.1:                                    # tóc mái rẽ ngôi
        cx = a.ax + a.fx * 2.8 * K
        a.layer(a.ell(cx, a.y(0.105), 5.6, 2.8) & ~a.ell(cx, a.y(0.175), 3.4, 2.6), WHITE, 0.0, "round", rim=1)
    a.bun(WHITE, 3.4, 0.02)
    a.shawl(SHAWL, LINEN)
    a.pole(WOOD, 1, 0.55, 0.99, 2.0, 8.0, lambda s, x, y, u: s.layer(s.ell(x - K * 0.5, y, 2.0, 1.6), WOOD, 0.2, "round", under=u, rim=1))


def wear_matron(a):
    a.skirt(RUSSET, 0.50, 0.93, 6.4, 9.6, LINEN)
    a.apron(LINEN, 6.6, 0.50, 0.86)
    a.face(0.19, 4.4, 4.2, 2.8)
    if a.fy >= -0.1:
        cx = a.ax + a.fx * 2.8 * K
        a.layer(a.ell(cx, a.y(0.10), 5.6, 2.9) & ~a.ell(cx, a.y(0.18), 3.6, 3.2), CHESTNUT, 0.0, "fold", rim=1)
    back = a.ax - a.fx * 6.0 * K                        # tóc buộc đuôi ngựa thấp, có dải ruy băng
    if abs(a.fx) > 0.3 or a.fy < 0:
        tail = a.poly([(back - 2.6 * K, a.y(0.17)), (back + 2.6 * K, a.y(0.17)), (back + (2.2 - a.fx * 1.0) * K, a.y(0.33)), (back - a.fx * 1.4 * K, a.y(0.41)), (back - (2.2 + a.fx * 1.0) * K, a.y(0.33))])
        a.layer(tail, CHESTNUT, 0.0, "fold", under=a.fy > -0.1, rim=1)
        a.layer(a.ell(back, a.y(0.185), 2.9, 1.3), RED, 0.25, "flat", rim=0, under=False)


GRAPE = [(52, 34, 62), (82, 54, 92), (116, 82, 124), (158, 122, 160)]
SHAWL = [(96, 52, 34), (150, 88, 48), (200, 134, 74), (234, 184, 116)]
RUSSET = [(84, 40, 36), (124, 62, 50), (162, 94, 70), (204, 142, 108)]
BLOUSE = [(44, 58, 92), (70, 92, 132), (110, 134, 170), (168, 188, 212)]
CHESTNUT = [(58, 30, 22), (96, 52, 34), (138, 82, 52), (182, 122, 82)]
SKIN_OLD = [(104, 62, 46), (176, 120, 92), (226, 178, 146)]
SKIN_TAN = [(84, 46, 32), (150, 92, 62), (206, 148, 106)]
SKIN_FAIR = [(112, 60, 50), (206, 142, 112), (250, 210, 176)]
SKIN_RUDDY = [(104, 46, 38), (196, 118, 90), (244, 184, 146)]

NPCS = {
    "elder": {
        "src": "nereus_tide", "trim": [(0.60, 0.92, 8.0, 7.0, 7.0)], "T": 47, "strip": ((8.5, 8.5), (7, 99)), "shape": {"wide": 0.95, "head_w": 0.98}, "lean": 3.4, "wear": wear_elder,
        "look": {"zones": zones(), "skin": SKIN_OLD, "cols": {
            "hair": WHITE, "coat": [(52, 42, 60), (86, 72, 94), (126, 108, 130), (170, 152, 168)], "coat_trim": [(96, 72, 40), (150, 118, 66), (200, 168, 104)],
            "skirt": [(46, 38, 54), (78, 66, 86), (116, 100, 120), (158, 142, 158)], "boot": LEATHER}},
    },
    "smith": {
        "src": "kestrel_dune", "trim": [(0.60, 0.88, 9.0, 7.0, 9.5)], "T": 52, "strip": ((8.5, 9.5), (8, 99)), "shape": {"wide": 1.12, "belly": 0.06, "belly_at": 0.38}, "wear": wear_smith,
        "look": {"zones": zones(0.26, 0.52, 0.78), "skin": SKIN_RUDDY, "cols": {
            "hair": [(50, 26, 18), (84, 44, 26), (124, 70, 40), (158, 98, 58)], "coat": [(58, 54, 60), (92, 88, 94), (134, 130, 134), (178, 174, 174)],
            "skirt": [(46, 34, 34), (72, 54, 50), (104, 80, 72), (140, 112, 100)], "boot": BLACK}},
    },
    "herbalist": {
        "src": "celine_prism", "trim": [(0.0, 0.30, 7.5, 7.0, 7.5), (0.70, 0.90, 8.5, 7.0, 8.0)], "T": 49, "strip": ((10, 8.5), (7, 99)), "shape": {"wide": 1.0}, "wear": wear_herbalist,
        "look": {"zones": zones(0.27, 0.54, 0.80), "skin": SKIN_FAIR, "cols": {
            "hair": [(44, 28, 22), (76, 48, 34), (112, 74, 50), (150, 104, 72)], "coat": [(34, 62, 44), (56, 98, 62), (88, 136, 84), (140, 180, 122)],
            "skirt": [(84, 74, 52), (130, 118, 82), (176, 164, 120), (216, 206, 164)], "boot": LEATHER}},
    },
    "hunter": {
        "src": "corvus_night", "purple": True, "T": 52, "strip": ((9.5, 9.0), (8, 99)), "shape": {"wide": 1.04}, "wear": wear_hunter,
        "look": {"zones": zones(0.30, 0.56, 0.80), "skin": SKIN_TAN, "cols": {
            "hair": [(34, 44, 24), (56, 72, 36), (86, 106, 54), (122, 142, 78)], "coat": [(66, 44, 28), (104, 72, 44), (146, 106, 66), (186, 146, 96)],
            "skirt": [(40, 48, 28), (64, 76, 42), (94, 108, 60), (130, 144, 86)], "boot": LEATHER}},
    },
    "cook": {
        "src": "gustave_blade", "trim": [(0.46, 0.90, 10.5, 6.0, 9.5)], "T": 48, "strip": ((8.8, 9.5), (8, 99)), "shape": {"wide": 1.16, "belly": 0.16, "belly_at": 0.5, "head_w": 1.06}, "wear": wear_cook,
        "look": {"zones": zones(0.27, 0.54, 0.82), "skin": SKIN_RUDDY, "cols": {
            "hair": [(60, 36, 24), (100, 62, 38), (140, 92, 58), (176, 126, 84)], "coat": [(128, 60, 52), (176, 92, 76), (214, 138, 112), (240, 188, 158)],
            "skirt": [(70, 78, 104), (104, 114, 142), (144, 154, 180), (190, 198, 216)], "boot": LEATHER}},
    },
    "scholar": {
        "src": "jung_afterglow", "trim": [(0.45, 0.60, 9.0, 5.5, 8.5), (0.60, 0.82, 9.0, 4.5, 8.5)], "T": 52, "strip": ((8.0, 8.0), (7.5, 99)), "shape": {"wide": 1.16, "head_w": 1.02, "head_h": 0.30}, "wear": wear_scholar, "hair_cut": (6.2, 8.0),
        "look": {"zones": zones(0.24, 0.50, 0.90), "skin": SKIN_FAIR, "cols": {
            "hair": [(74, 70, 84), (116, 112, 126), (160, 156, 168), (206, 202, 212)], "coat": [(26, 60, 74), (42, 94, 108), (72, 134, 142), (128, 186, 184)],
            "skirt": [(30, 54, 70), (46, 82, 98), (72, 114, 126), (118, 158, 164)], "boot": LEATHER}},
    },
    "child": {
        "src": "variants/gustave_blade-charcoal-watch", "trim": [(0.46, 0.80, 8.0, 4.4, 8.5)], "T": 38, "strip": ((8.5, 9.5), (8, 99)), "shape": {"wide": 0.98, "head_w": 1.16, "head_h": 0.42}, "wear": wear_child,
        "look": {"zones": zones(0.27, 0.54, 0.80), "skin": SKIN_FAIR, "cols": {
            "hair": [(150, 92, 34), (198, 138, 56), (236, 188, 92), (255, 228, 150)], "coat": [(40, 78, 120), (62, 116, 164), (104, 160, 200), (164, 206, 230)],
            "skirt": [(92, 66, 40), (136, 102, 62), (178, 142, 92), (212, 182, 132)], "boot": LEATHER}},
    },
    "merchant": {
        "src": "lumina_chrono", "purple": True, "trim": [(0.70, 0.93, 8.0, 7.0, 8.5)], "T": 50, "strip": ((8.5, 9.5), (7, 99)), "shape": {"wide": 1.12, "belly": 0.14, "belly_at": 0.5}, "wear": wear_merchant, "hair_cut": (9.0, 9.5),
        "look": {"zones": zones(0.27, 0.56, 0.86), "skin": SKIN_OLD, "cols": {
            "hair": [(96, 40, 34), (140, 62, 46), (184, 96, 64), (220, 142, 96)], "coat": [(28, 70, 78), (42, 108, 114), (74, 150, 150), (140, 200, 192)], "coat_trim": [(130, 86, 24), (198, 146, 50), (246, 206, 110)],
            "skirt": [(92, 34, 44), (138, 54, 60), (182, 88, 84), (220, 138, 124)], "skirt_trim": [(130, 86, 24), (198, 146, 50), (246, 206, 110)], "boot": LEATHER}},
    },
    "soldier": {
        "src": "aurelia_eclipse", "states": {"idle": [0, 2, 3, (7, [0] * 6)], "walk": [4, 5, 6, 7]}, "trim": [(0.45, 0.86, 9.0, 6.5, 9.0)], "T": 48, "strip": ((7.8, 9.0), (7, 99)), "shape": {"wide": 1.10}, "wear": wear_soldier, "hair_cut": (5.8, 6.4),
        "look": {"zones": zones(0.25, 0.54, 0.80), "skin": SKIN_FAIR, "cols": {
            "hair": [(48, 34, 26), (78, 56, 40), (112, 84, 60), (148, 116, 86)], "coat": [(50, 58, 78), (84, 94, 116), (128, 138, 158), (186, 194, 208)], "coat_trim": RED,
            "skirt": RED, "boot": BLACK}},
    },
    "fisher": {
        "src": "marina_abyss", "trim": [(0.30, 0.82, 9.5, 6.5, 9.0)], "T": 50, "strip": ((10, 10), (9, 99)), "shape": {"wide": 1.06}, "wear": wear_fisher, "hair_cut": (6.0, 6.4),
        "look": {"zones": zones(0.26, 0.52, 0.76), "skin": SKIN_TAN, "cols": {
            "hair": [(30, 26, 30), (52, 46, 50), (80, 72, 74), (114, 104, 104)], "coat": [(150, 140, 118), (190, 182, 158), (222, 216, 196), (246, 242, 228)],
            "skirt": [(34, 58, 84), (54, 88, 118), (86, 124, 152), (134, 168, 190)], "boot": SKIN_TAN + [(230, 180, 140)]}},
    },
    "nomad": {
        "src": "variants/lyra_frostbow-ivory-recon", "states": {"idle": [0, (5, [5] * 6), 2, 3], "walk": [4, 5, 6, 7]}, "trim": [(0.40, 0.62, 10.0, 8.0, 8.0), (0.76, 0.91, 8.0, 7.0, 6.5)], "T": 53, "strip": ((10, 10), (99, 10)), "shape": {"wide": 1.02}, "wear": wear_nomad, "hair_cut": (8.4, 9.0),
        "look": {"zones": zones(0.27, 0.56, 0.82), "skin": SKIN_TAN, "cols": {
            "hair": [(96, 64, 36), (150, 106, 60), (200, 154, 96), (236, 200, 144)], "coat": [(120, 58, 34), (168, 88, 48), (208, 130, 78), (238, 180, 126)],
            "skirt": [(134, 100, 60), (182, 146, 94), (218, 188, 136), (246, 226, 186)], "boot": LEATHER}},
    },
    "lamplighter": {
        "src": "variants/celine_prism-violet-atelier", "trim": [(0.0, 0.32, 8.0, 7.0, 8.0), (0.70, 0.90, 8.5, 7.0, 8.0)], "T": 49, "strip": ((10, 8.5), (7, 99)), "shape": {"wide": 0.98, "tall": 1.0}, "wear": wear_lamplighter,
        "look": {"zones": zones(0.27, 0.54, 0.80), "skin": SKIN_OLD, "cols": {
            "hair": [(74, 70, 78), (112, 108, 116), (156, 152, 158), (198, 194, 200)], "coat": [(34, 36, 62), (54, 58, 92), (84, 90, 128), (130, 138, 172)], "coat_trim": [(130, 86, 24), (198, 146, 50), (246, 206, 110)],
            "skirt": [(30, 32, 54), (46, 50, 80), (72, 78, 112), (112, 120, 154)], "boot": BLACK}},
    },
}


NPCS["granny"] = {
    "src": "celine_prism", "trim": [(0.0, 0.30, 7.0, 7.0, 7.0), (0.70, 0.90, 8.0, 7.0, 7.5)], "T": 44, "strip": ((10, 8.5), (7, 99)),
    "shape": {"wide": 1.06}, "lean": 2.4, "wear": wear_granny, "hair_cut": (6.2, 6.6),
    "look": {"zones": zones(0.27, 0.54, 0.80), "skin": SKIN_OLD, "cols": {
        "hair": WHITE, "coat": GRAPE, "skirt": GRAPE, "boot": LEATHER}},
}
NPCS["matron"] = {
    "src": "marina_abyss", "trim": [(0.30, 0.82, 9.0, 6.5, 8.0)], "T": 51, "strip": ((10, 10), (9, 99)),
    "shape": {"wide": 1.12, "belly": 0.04}, "wear": wear_matron, "hair_cut": (6.2, 6.4),
    "look": {"zones": zones(0.26, 0.52, 0.76), "skin": SKIN_FAIR, "cols": {
        "hair": CHESTNUT, "coat": BLOUSE, "skirt": RUSSET, "boot": LEATHER}},
}


def build_npc(uid: str):
    n = NPCS[uid]
    look = n["look"]

    def pre(p, key):
        st, d, f = key
        q = strip(p, d, *n["strip"])
        if n.get("hair_cut"):
            q = clip_hair(q, d, *n["hair_cut"])
        if n.get("trim"):
            q = trim(q, d, n["trim"], st != "idle")
        q = recolor(q, d, look)
        return reshape(q, n["shape"])

    def hook(g, d, st, f):
        if n.get("lean"):                              # lưng còng
            fx, fy = FACE[d]
            m = solid(g)
            top = core_of(m)[1]
            up = np.clip((BY - YY) / (BY - top), 0, 1.1)
            g = sample(g, XX - fx * n["lean"] * K * up**2, YY - fy * 0.6 * n["lean"] * K * np.clip(up - 0.5, 0, 1))
        a = Pen(g, d, st, f)
        if look.get("skin"):
            a.skin = look["skin"]
        n["wear"](a)
        return a.g

    cfg = {"T": n["T"], "pre": pre, "pull": 0, "purple": n.get("purple", False), "extra": EXTRA.get(uid, []),
           "all": {"far_arm": True}, "front": {}, "back": {"far_arm": True}}
    if n.get("states"):
        cfg["states"] = n["states"]
    if uid in OPTS:
        cfg.update(OPTS[uid])
    path = REDRAW / (n["src"] + "-movement-source.png")
    sheet, lost = build_human(Image.open(path), cfg, None, hook, colors=28)
    return to_image(sheet), lost


def _cols(*groups):
    return [c for g in groups for c in g]


EXTRA = {
    "granny": _cols(GRAPE, SHAWL, WHITE, LINEN[1:], WOOD, STRAW[1:]), "matron": _cols(RUSSET, LINEN, CHESTNUT, RED[1:], STRAW[2:3]),
    "elder": _cols(WHITE, WOOD), "smith": _cols(LEATHER, STEEL, [(52, 26, 16), (92, 46, 26), (134, 72, 40)]), "herbalist": _cols(WICKER, LEAF, RED[1:3], SCARF, [(246, 226, 190)]),
    "hunter": _cols(WHITE[1:], LEATHER, RED[1:]), "cook": _cols(LINEN, WHITE, STEEL[1:], WOOD[1:3]), "scholar": _cols([(52, 62, 98), (78, 92, 134), (112, 128, 168), (124, 42, 46), (170, 70, 66), (200, 160, 80), (222, 214, 198)]),
    "merchant": _cols(STRAW, RED, LEATHER, [(190, 116, 34), (232, 164, 66), (252, 210, 120), (70, 190, 180), (180, 250, 230), (178, 120, 78)]), "soldier": _cols(STEEL, WOOD),
    "fisher": _cols(STRAW, WICKER, WOOD), "nomad": _cols([(150, 106, 60), (200, 154, 96), (236, 200, 144)]), "lamplighter": _cols(BLACK, FLAME, WOOD, [(170, 112, 40), (216, 160, 70)]),
}
OPTS: dict = {}
