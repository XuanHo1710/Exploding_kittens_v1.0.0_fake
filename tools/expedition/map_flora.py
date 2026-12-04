"""Cây, bụi, đá, san hô, tinh thể của 7 vùng: mỗi loại sinh nhiều dáng, ánh sáng trên-trái, viền chọn lọc.

Ví dụ (xem bảng cây của một vùng, từ gốc repo):
    python3 tools/expedition/map_flora.py --theme meadow --out server/tmp/a2/flora-meadow.png
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np
from PIL import Image

from map_brush import Cv, Sprite, bayer, noise, shift, snap
from map_palettes import THEMES


def done(cv: Cv, ax, ay, sh=None):
    """Cắt sát hình và giữ điểm chân."""
    ys, xs = np.nonzero(cv.a[..., 3])
    if not len(ys):
        return Sprite(cv.a, ax, ay, sh)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return Sprite(cv.a[y0:y1, x0:x1].copy(), ax - x0, ay - y0, sh)


class Leaf:
    """Tán lá: nhiều khối chồng nhau trên một bộ đệm sắc độ."""

    def __init__(self, cv: Cv, seed=0, fine=3.4, coarse=9.0, emboss=6.0):
        self.cv = cv
        h, w = cv.h, cv.w
        self.t = np.zeros((h, w), np.float32)
        self.m = np.zeros((h, w), bool)
        a, b = noise(h, w, fine, seed + 1), noise(h, w, coarse, seed + 2)
        self.tex = (a - np.roll(np.roll(a, 1, 0), 1, 1)) * -emboss + (b - np.roll(np.roll(b, 2, 0), 2, 1)) * -emboss * 0.9
        self.edge = noise(h, w, 5.0, seed + 3) - 0.5
        self.y, self.x = np.mgrid[0:h, 0:w]

    def blob(self, cx, cy, rx, ry, t0=0.8, t1=6.6, rag=0.55, sh=1.2):
        d = ((self.x - cx) / rx) ** 2 + ((self.y - cy) / ry) ** 2 + self.edge * rag
        m = d <= 1
        under = shift(m, 3, 2) & self.m & ~m
        self.t[under] -= sh
        tone = self.cv.ball(cx, cy, rx * 1.06, ry * 1.06, t0, t1) + self.tex
        low = (d > 0.72) & (self.y > cy)
        tone = np.where(low, tone - 0.9, tone)
        self.t[m] = tone[m]
        self.m |= m
        return m

    def paint(self, rmp, rim=True):
        cv = self.cv
        if rim:
            inner = self.m & ~(shift(self.m, -1, 0) & shift(self.m, 0, -1))
            self.t[inner] -= 0.8
            lit = self.m & ~(shift(self.m, 1, 0) & shift(self.m, 0, 1)) & ~inner
            self.t[lit] += 0.5
        cv.fill(self.m, rmp, self.t)
        return self


def trunk(cv, cx, top, base, w, rmp, seed=0, lean=0.0, roots=True):
    r = random.Random(seed)
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    k = np.clip((y - top) / max(1, base - top), 0, 1)
    c = cx + lean * (1 - k) * 10 + np.sin(k * 3 + seed) * 1.2
    half = w / 2 * (0.82 + 0.3 * k ** 3) + (np.clip(k - 0.82, 0, 1) * (14 if roots else 4))
    m = (np.abs(x - c) <= half) & (y >= top) & (y <= base)
    u = (x - c) / np.maximum(half, 1)
    t = 4.2 - u * 2.6 + ((x * 3 + (y // 5) * 2 + seed) % 5 == 0) * -0.9 + ((x + (y // 7)) % 4 == 0) * 0.5
    t = np.where(y < top + 12, t - 1.5, t)
    cv.fill(m, rmp, t)
    if roots:
        for _ in range(3):
            dx = r.choice([-1, 1]) * r.uniform(w * .5, w * 1.1)
            cv.fill(cv.line([(cx, base - 5), (cx + dx, base + 1)], 2), rmp, 3 if dx < 0 else 1.6)
    return m


def broad(P, seed, size=1.0, leaf="leaf", fruit=None, pale=False, tall=1.0):
    """Cây lá rộng."""
    r = random.Random(f"broad{seed}")
    R = 30 * size
    W, H = int(R * 3.2), int(R * 3.2 * tall + 24)
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 6
    cy = base - 18 * size - R * 1.02 * tall
    tr = P["trunk"] if not pale else P.get("bark", P["plaster"])
    trunk(cv, cx, int(cy), base, max(6, 10 * size), tr, seed, r.uniform(-.4, .4))
    L = Leaf(cv, seed)
    n = r.randint(5, 7)
    blobs = []
    for i in range(n):
        a = math.pi * 2 * i / n + r.uniform(-.3, .3)
        rr = R * r.uniform(.50, .64)
        blobs.append((cx + math.cos(a) * R * .56, cy + math.sin(a) * R * .46, rr, rr * r.uniform(.80, .95)))
    L.blob(cx, cy, R * .98, R * .86, 0.4, 5.0)
    for b in sorted(blobs, key=lambda b: b[1]):
        k = (b[1] - cy) / R
        L.blob(*b, t0=0.8 - k * .6, t1=6.7 - k * 1.5 - (b[0] - cx) / R * .7)
    L.blob(cx - R * .22, cy - R * .22, R * .50, R * .42, 1.6, 7.2)
    L.paint(P[leaf])
    if fruit is not None:
        ys, xs = np.nonzero(L.m)
        for _ in range(int(9 * size)):
            i = r.randrange(len(ys))
            x, y = xs[i], ys[i]
            cv.color(cv.ell(x, y, 2.2), fruit)
            cv.color(cv.rect(x - 1, y - 1, x - 1, y - 1), (255, 240, 220))
            cv.fill(cv.rect(x - 1, y + 2, x + 1, y + 2), P[leaf], 0)
    cv.outline(tuple(P[leaf][0]), sel=tuple(P[leaf][1]))
    return done(cv, cx, base, (R * .82, R * .34))


def conifer(P, seed, size=1.0, leaf="leaf3", snow=False, thin=1.0):
    """Cây lá kim nhiều tầng."""
    r = random.Random(f"con{seed}")
    W, H = int(62 * size * thin + 20), int(104 * size + 14)
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 5
    trunk(cv, cx, base - 26, base, max(5, 8 * size), P["trunk"], seed, 0)
    n = 5 if size > .85 else 4
    top = 5
    bot = base - 11 * size
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    nz = noise(cv.h, cv.w, 4.0, seed + 5) - .5
    nz2 = noise(cv.h, cv.w, 2.4, seed + 6) - .5
    for i in range(n - 1, -1, -1):
        y0 = top + (bot - top) * (i / n) * .88 - (6 if i else 0)
        y1 = top + (bot - top) * ((i + 1.28) / (n + .28))
        hw = (9 + (28 * size * thin - 9) * ((i + 1) / n)) * r.uniform(.94, 1.06)
        k = np.clip((y - y0) / (y1 - y0), 0, 1)
        u = (x - cx) / hw
        sag = y1 - np.abs(u) ** 1.6 * 7 * size + np.abs(np.sin(u * 7 + i + seed)) * 4 + nz * 5
        m = (np.abs(u) <= k ** .85 + nz * .12) & (y >= y0) & (y <= sag)
        t = 4.0 - u * 2.1 - k * 1.4 + nz2 * 3.2 + np.where(sag - y < 3, -1.6, 0) + bayer(cv.h, cv.w) * .6
        cv.fill(m, P[leaf], t)
        if snow:
            cap = m & ((u < .30 + nz) & (k < .74 + nz * 1.0) | ((sag - y < 5) & (u < .5) & (nz2 > -.12)))
            cv.fill(cap, P["ground"], 6.0 - u * 1.0 - k * 2.2 + nz2 * 1.5)
        dark = m & (sag - y < 2)
        cv.fill(dark, P[leaf], 0.6)
    cv.outline(tuple(P[leaf][0]), sel=tuple(P[leaf][1]))
    return done(cv, cx, base, (24 * size, 9 * size))


def bare(P, seed, size=1.0, ramp_="trunk", tip=None):
    """Cây trụi lá."""
    r = random.Random(f"bare{seed}")
    W, H = int(84 * size), int(92 * size + 10)
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 5
    tips = []

    def br(x, y, a, ln, w, d):
        x2, y2 = x + math.cos(a) * ln, y - math.sin(a) * ln
        tone = 4.4 if w > 2 else 3.4
        cv.fill(cv.line([(x, y), (x2, y2)], max(1, round(w))), P[ramp_], tone)
        if w > 2.5:
            cv.fill(cv.line([(x + w * .3, y), (x2 + w * .3, y2)], max(1, round(w * .4))), P[ramp_], 1.8)
        if d == 0:
            tips.append((x2, y2))
            return
        for s in (-1, 1):
            br(x2, y2, a + s * r.uniform(.28, .62), ln * r.uniform(.62, .80), w * .66, d - 1)
    trunk(cv, cx, int(base - 24 * size), base, 8 * size, P[ramp_], seed)
    br(cx, base - 22 * size, math.pi / 2 + r.uniform(-.2, .2), 20 * size, 5.5 * size, 4)
    if tip is not None:
        for x, y in tips:
            if r.random() < .8:
                cv.fill(cv.ell(x, y, 2.4 * size + .6, 1.8 * size + .4), P[tip], r.uniform(4, 6.6))
    cv.outline(tuple(P[ramp_][0]))
    return done(cv, cx, base, (16 * size, 6 * size))


def bush(P, seed, size=1.0, leaf="leaf", dots=None, flat=1.0):
    r = random.Random(f"bush{seed}")
    R = 17 * size
    W, H = int(R * 3.2), int(R * 2.5)
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 4
    L = Leaf(cv, seed, 3.0, 7.0)
    L.blob(cx, base - R * .55, R * 1.08, R * .62 * flat, 0.6, 5.2)
    for i in range(4):
        dx = (-.62, .58, -.15, .28)[i] * R
        dy = (-.50, -.48, -.95, -.80)[i] * R * flat
        rr = R * r.uniform(.42, .56)
        L.blob(cx + dx, base + dy, rr, rr * .85, 0.8, 6.8 - dx / R * .7)
    L.paint(P[leaf])
    if dots:
        ys, xs = np.nonzero(L.m)
        for _ in range(int(8 * size) + 2):
            i = r.randrange(len(ys))
            c = r.choice(dots)
            cv.color(cv.ell(xs[i], ys[i], 1.4), c)
    cv.outline(tuple(P[leaf][0]), sel=tuple(P[leaf][1]))
    return done(cv, cx, base, (R * 1.05, R * .36))


def rock(P, seed, w=34, h=28, rmp="cliff", cap=None, glow=None, moss=None, strata=False):
    """Tảng đá: chân phẳng, mặt trên sáng, các mặt đứng chia khối; tảng lớn ghép từ nhiều khối."""
    r = random.Random(f"rock{seed}{rmp}")
    W, H = int(w + 18), int(h + 16)
    cv = Cv(W, H, seed)
    cx, base = W / 2, H - 5
    if w >= 44:
        parts = [(-.14, 0, .74, 1.0, -7), (.22, 0, .60, .70, -3), (-.30, 0, .44, .46, 0), (.10, 0, .40, .30, 1)]
    elif w >= 32:
        parts = [(-.06, 0, .86, 1.0, -3), (.26, 0, .48, .52, 0)]
    else:
        parts = [(0, 0, 1.0, 1.0, 0)]
    y, x = np.mgrid[0:H, 0:W]
    nz = noise(H, W, 7, seed + 3, 2) - .5
    nc = noise(H, W, 3, seed + 4) - .5
    for i, (ox, _, kw, kh, up) in enumerate(parts):
        ww, hh, b = w * kw * r.uniform(.94, 1.06), h * kh * r.uniform(.92, 1.04), base + up
        c = cx + ox * w
        tl, tr = r.uniform(.28, .44), r.uniform(.22, .40)
        pts = [(c - ww / 2, b), (c - ww * .52, b - hh * r.uniform(.28, .46)), (c - ww * tl, b - hh * r.uniform(.78, .92)), (c - ww * r.uniform(.02, .14), b - hh),
               (c + ww * tr, b - hh * r.uniform(.84, .97)), (c + ww * .49, b - hh * r.uniform(.40, .58)), (c + ww * .5, b - 2), (c + ww * .34, b + 1), (c - ww * .3, b + 1)]
        m = cv.poly(pts)
        lip = b - hh * (.66 + .10 * np.sin((x - c) / ww * 7 + seed + i)) + nz * hh * .16
        u = (x - c) / ww + nz * .10
        e1, e2 = r.uniform(-.14, -.02), r.uniform(.14, .26)
        side = np.where(u < e1, 4.5, np.where(u < e2, 3.1, 1.7)) - np.clip((y - (b - hh * .6)) / (hh * .6), 0, 1) * 1.1
        t = np.where(y < lip, 5.9 - (x - c) / ww * 1.5, side) + nz * 2.4 + nc * .9 + bayer(H, W) * .5
        t = np.where((y >= lip) & (y < lip + 2), t - .9, t)
        if strata:
            band = ((y + nz * 5 + (i * 3)) / 6.0) % 2
            t = t + np.where(band < .9, .75, -.65)
            t = np.where((band > .85) & (band < 1.05), t - .9, t)
        cv.fill(m, P[rmp], t)
        for e in (e1, e2):
            px = c + e * ww
            cv.fill(cv.line([(px, b - hh * .62), (px + r.uniform(-2, 2), b - hh * .35), (px + r.uniform(-3, 3), b - 1)], 1) & m, P[rmp], .8)
            cv.fill(cv.line([(px + 1, b - hh * .60), (px + 1 + r.uniform(-1, 1), b - hh * .35)], 1) & m, P[rmp], 4.8)
        if cap:
            cm = m & (y < lip - 1 + np.abs(nc) * 5)
            cv.fill(cm, P[cap], 6.2 - (x - c) / ww * 2.2 + nz * 1.5)
            cv.fill(shift(cm, 2, 0) & m & ~cm, P[cap], 2.6)
        if moss:
            cm = m & (nz > .06) & (y < b - hh * .42)
            cv.fill(cm, P[moss], 4.4 + nz * 5)
        rim = shift(m, -1, 0) & ~m
        edge = m & ~shift(m, 1, 0)
        cv.fill(edge, P[rmp] if not cap else P[cap], 6.6)
        if i < len(parts) - 1:
            cv.fill(rim & (cv.a[..., 3] > 0), P[rmp], .6)
        if glow and i < 2:
            l = [(c + r.uniform(-.2, .2) * ww, b - hh * .62)]
            while l[-1][1] < b - 4:
                l.append((l[-1][0] + r.uniform(-5, 5), l[-1][1] + r.uniform(4, 8)))
            cv.fill(cv.line(l, 2) & m, P[glow], 4.6)
            cv.fill(cv.line(l, 1) & m, P[glow], 6.4)
    cv.outline(tuple(P[rmp][0]), sel=tuple(P[rmp][1]))
    return done(cv, int(cx), base, (w * .55, max(4, h * .22)))


def shard(P, seed, w=14, h=40, rmp="ice", n=3):
    """Cụm tinh thể."""
    r = random.Random(f"shard{seed}")
    W, H = int(w * n * 1.3 + 22), int(h + 16)
    cv = Cv(W, H, seed)
    cx, base = W / 2, H - 5
    ks = sorted(range(n), key=lambda i: abs(i - (n - 1) / 2), reverse=True)
    for i in ks:
        off = (i - (n - 1) / 2)
        hh = h * (1 - abs(off) * .26) * r.uniform(.86, 1.0)
        ww = w * r.uniform(.8, 1.05)
        x0 = cx + off * w * .86
        ln = off * w * .55 + r.uniform(-2, 2)
        tip = (x0 + ln, base - hh)
        sl, sr = (x0 + ln * .72 - ww / 2, base - hh * .74), (x0 + ln * .72 + ww / 2, base - hh * .70)
        bl, br = (x0 - ww / 2, base), (x0 + ww / 2, base)
        mid = (x0 + ln * .7 - ww * .06, base - hh * .64)
        mb = (x0 - ww * .06, base)
        cv.fill(cv.poly([tip, sl, bl, mb, mid]), P[rmp], cv.grad(0, base - hh, 0, base, 6.2, 3.2))
        cv.fill(cv.poly([tip, mid, mb, br, sr]), P[rmp], cv.grad(0, base - hh, 0, base, 3.8, 1.2))
        cv.fill(cv.poly([tip, sl, mid]), P[rmp], 7)
        cv.fill(cv.poly([tip, mid, sr]), P[rmp], 4.6)
        cv.fill(cv.line([sl, bl], 1), P[rmp], 6.6)
    cv.outline(tuple(P[rmp][0]), sel=tuple(P[rmp][2]))
    return done(cv, int(cx), base, (w * n * .45, 6))


def palm(P, seed, size=1.0):
    r = random.Random(f"palm{seed}")
    W, H = int(110 * size), int(124 * size)
    cv = Cv(W, H, seed)
    base = H - 5
    bx = W / 2 + r.uniform(-5, 5)
    lean = r.choice([-1, 1]) * r.uniform(6, 16) * size
    top = base - 78 * size
    pts = []
    for i in range(24):
        k = i / 23
        pts.append((bx + lean * k ** 1.6, base - (base - top) * k))
    for i, (x, y) in enumerate(pts):
        w = (8.5 - 3.5 * i / 23) * size
        cv.fill(cv.ell(x, y, w * .62, 3.2 * size), P["trunk"], cv.grad(x - w, 0, x + w, 0, 5.6, 1.4))
        if i % 2:
            cv.fill(cv.line([(x - w * .6, y), (x + w * .5, y + 1)], 1), P["trunk"], 1.4)
    cx, cy = pts[-1]
    order = [(-2.75, 1), (-.35, 1), (-2.2, 1.02), (-.9, 1.05), (-1.6, .9), (2.75, .86), (.35, .86), (2.2, .6), (.85, .6)]
    for a, ln in order:
        ln = 44 * ln * size * r.uniform(.9, 1.08)
        a += r.uniform(-.12, .12)
        prev = (cx, cy)
        for k in range(1, 13):
            f = k / 12
            x = cx + math.cos(a) * ln * f
            y = cy + math.sin(a) * ln * f * .62 + f * f * 22 * size
            lit = 5.4 if math.cos(a) < .1 else 3.6
            lw = (7.5 * math.sin(min(1, f * 1.25 + .15) * math.pi * .86) + 1.2) * size
            for s in (-1, 1):
                dx, dy = -math.sin(a) * s * lw * .4 + math.cos(a) * 3, lw * (.9 if s > 0 else .30) + 1
                cv.fill(cv.line([(x, y), (x + dx, y + dy)], 2), P["leaf"], lit - (1.6 if s > 0 else 0) - f * .4)
            cv.fill(cv.line([prev, (x, y)], 2), P["leaf"], lit + 1.2)
            prev = (x, y)
    for k in range(3):
        cv.fill(cv.ell(cx - 5 + k * 5, cy + 6, 3.4 * size, 3.6 * size), P["trunk"], cv.ball(cx - 5 + k * 5, cy + 6, 4, 4, 1, 5))
    cv.outline(tuple(P["leaf"][0]), sel=tuple(P["leaf"][1]))
    return done(cv, int(bx), base, (18 * size, 7 * size))


def cactus(P, seed, size=1.0):
    r = random.Random(f"cac{seed}")
    cv = Cv(int(56 * size + 8), int(64 * size + 10), seed)
    cx, base = cv.w // 2, cv.h - 5

    def limb(x, y0, y1, w):
        m = cv.rect(x - w / 2, y0 + w / 2, x + w / 2, y1) | cv.ell(x, y0 + w / 2, w / 2 + .3)
        u = (np.mgrid[0:cv.h, 0:cv.w][1] - x) / (w / 2)
        cv.fill(m, P["leaf"], 4.4 - u * 2 + (np.abs(np.round(u * 2.4) - u * 2.4) < .22) * -1.3)
    h = 46 * size * r.uniform(.8, 1.1)
    for s in r.choice([(-1, 1), (1,), (-1,), (-1, 1)]):
        yy = base - h * r.uniform(.36, .55)
        x2 = cx + s * 14 * size
        cv.fill(cv.rect(min(cx, x2), yy - 4 * size, max(cx, x2), yy + 4 * size), P["leaf"], 3.4)
        limb(x2, yy - h * r.uniform(.28, .42), yy + 4 * size, 9 * size)
    limb(cx, base - h, base, 13 * size)
    if r.random() < .6:
        cv.color(cv.ell(cx, base - h, 3), P["flowers"][0])
        cv.color(cv.ell(cx - 1, base - h - 1, 1), (255, 240, 200))
    cv.outline(tuple(P["leaf"][0]), sel=tuple(P["leaf"][1]))
    return done(cv, cx, base, (11 * size, 5 * size))


def coral_branch(P, seed, size=1.0, rmp="leaf"):
    r = random.Random(f"cb{seed}")
    cv = Cv(int(76 * size + 10), int(72 * size + 10), seed)
    cx, base = cv.w // 2, cv.h - 5

    def br(x, y, a, ln, w, d):
        x2, y2 = x + math.cos(a) * ln, y - math.sin(a) * ln
        n = max(2, int(ln / 2))
        for i in range(n + 1):
            f = i / n
            px, py = x + (x2 - x) * f, y + (y2 - y) * f
            cv.fill(cv.ell(px, py, w * .5 + .4), P[rmp], cv.ball(px, py, w * .6 + .5, w * .6 + .5, 1.6, 6.2))
        if d == 0:
            cv.fill(cv.ell(x2, y2, w * .62 + .5), P[rmp], cv.ball(x2, y2, w * .75 + .5, w * .75 + .5, 3.6, 7.4))
            return
        k = 2 if d < 3 else 3
        for i in range(k):
            s = (i - (k - 1) / 2) * r.uniform(.55, .85)
            br(x2, y2, a + s + r.uniform(-.15, .15), ln * r.uniform(.66, .84), w * .80, d - 1)
    br(cx, base, math.pi / 2, 14 * size, 9 * size, 3)
    cv.outline(tuple(P[rmp][0]), sel=tuple(P[rmp][1]))
    return done(cv, cx, base, (20 * size, 7 * size))


def coral_brain(P, seed, size=1.0, rmp="leaf2"):
    r = random.Random(f"br{seed}")
    cv = Cv(int(64 * size + 10), int(46 * size + 10), seed)
    cx, base = cv.w // 2, cv.h - 5
    for dx, dy, rr in ((-13, -10, 15), (13, -9, 14), (0, -17, 18)):
        x, y = cx + dx * size, base + dy * size
        m = cv.ell(x, y, rr * size, rr * size * .86) & cv.rect(0, 0, cv.w, base)
        n = noise(cv.h, cv.w, 6, seed + int(dx) + 40, 1)
        g = np.abs(n - .5) < .07
        cv.fill(m, P[rmp], cv.ball(x, y, rr * size, rr * size * .9, 1.0, 6.8) - g * 1.8)
    cv.outline(tuple(P[rmp][0]), sel=tuple(P[rmp][1]))
    return done(cv, cx, base, (26 * size, 8 * size))


def coral_tube(P, seed, size=1.0, rmp="leaf3"):
    r = random.Random(f"tu{seed}")
    cv = Cv(int(60 * size + 10), int(66 * size + 10), seed)
    cx, base = cv.w // 2, cv.h - 5
    hs = [(dx, r.uniform(.5, 1.0)) for dx in (-19, 18, -10, 10, 0)]
    for dx, k in hs:
        w = r.uniform(7, 10) * size
        h = 54 * size * k
        x = cx + dx * size
        m = cv.rect(x - w / 2, base - h, x + w / 2, base)
        cv.fill(m, P[rmp], cv.grad(x - w / 2, 0, x + w / 2, 0, 6, 1.6))
        for yy in range(int(base - h + 6), int(base), 7):
            cv.fill(cv.line([(x - w / 2, yy), (x + w / 2, yy + 1)], 1), P[rmp], 2.0)
        cv.fill(cv.ell(x, base - h, w / 2 + 1.6, w * .32 + 1), P[rmp], 6.4)
        cv.fill(cv.ell(x, base - h, w / 2 - .6, w * .24), P[rmp], 0.4)
    cv.outline(tuple(P[rmp][0]), sel=tuple(P[rmp][1]))
    return done(cv, cx, base, (22 * size, 7 * size))


def coral_fan(P, seed, size=1.0, rmp="leaf"):
    cv = Cv(int(72 * size + 10), int(60 * size + 10), seed)
    cx, base = cv.w // 2, cv.h - 5
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    a = np.arctan2(base - y, x - cx)
    d = np.hypot(x - cx, (base - y) * 1.05)
    nz = noise(cv.h, cv.w, 6, seed + 3) - .5
    m = (d < 48 * size * (0.82 + .16 * np.sin(a * 5 + seed)) + nz * 8) & (a > .32) & (a < math.pi - .32) & (d > 4)
    rib = np.abs(((a * 8 + nz * 1.2) % 1) - .5) < .13
    ring = np.abs(((d / (7 * size) + nz) % 1) - .5) < .14
    hole = ~rib & ~ring & (((a * 17).astype(int) + (d / 5).astype(int)) % 3 == 0) & (d > 12)
    cv.fill(m & ~hole, P[rmp], 4.6 + np.cos(a - 2.2) * 1.8 - d / (48 * size) * .4 + np.where(rib | ring, -1.5, 0.3) + bayer(cv.h, cv.w) * .6)
    cv.fill(cv.rect(cx - 3, base - 8, cx + 3, base), P[rmp], 2)
    cv.outline(tuple(P[rmp][0]), sel=tuple(P[rmp][1]))
    return done(cv, cx, base, (14 * size, 6 * size))


def kelp(P, seed, size=1.0):
    """Rong biển: các dải lá lượn, mép sáng."""
    r = random.Random(f"ke{seed}")
    cv = Cv(int(66 * size + 10), int(98 * size + 8), seed)
    cx, base = cv.w // 2, cv.h - 4
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    ks = [(dx, r.uniform(.45, 1.0)) for dx in (-20, 19, -12, 11, -4, 4)]
    for k, (dx, f) in enumerate(ks):
        h, ph = f * 90 * size, r.uniform(0, 6)
        q = np.clip((base - y) / h, 0, 1)
        c = cx + dx * size * .55 + dx * .5 * size * q + np.sin(q * 9 + ph) * (1.5 + 4 * q)
        half = (4.6 * size) * np.sin(np.clip(q * .92 + .10, 0, 1) * math.pi) ** .6 * (1 + .22 * np.sin(q * 34 + ph)) + .4
        m = (np.abs(x - c) < half) & (base - y <= h) & (y <= base)
        u = (x - c) / np.maximum(half, .5)
        cv.fill(m, P["blossom"], 1.8 + q * 3.6 - u * 1.2 + (np.abs(u) < .18) * 1.4 - (np.sin(q * 34 + ph) < -.5) * .8 + (k % 2) * .4)
    cv.outline(tuple(P["blossom"][0]))
    return done(cv, cx, base, (16 * size, 5 * size))


def basalt(P, seed, size=1.0, hot=False):
    """Cụm cột bazan lục giác."""
    r = random.Random(f"bas{seed}")
    cv = Cv(int(74 * size + 12), int(84 * size + 12), seed)
    cx, base = cv.w // 2, cv.h - 5
    cols = [(dx, r.uniform(.45, 1) * (1 - abs(dx) / 46)) for dx in (-24, 24, -12, 13, 0)]
    cols = [(-22, r.uniform(.4, .62)), (21, r.uniform(.32, .6)), (-8, r.uniform(.75, 1)), (9, r.uniform(.6, .9)), (-16, r.uniform(.2, .34)), (3, r.uniform(.26, .42)), (17, r.uniform(.16, .3))]
    for i, (dx, k) in enumerate(cols):
        w = r.uniform(15, 19) * size
        h = 66 * size * k + 6
        x = cx + dx * size
        by = base - (6 if i < 2 else 4 if i < 4 else 0)
        l, rr = x - w / 2, x + w / 2
        a, b = l + w * .30, l + w * .74
        ty = by - h
        e = w * .16
        cv.fill(cv.poly([(l, ty), (a, ty + e), (a, by), (l, by)]), P["cliff"], cv.grad(0, ty, 0, by, 5.4, 3.0))
        cv.fill(cv.poly([(a, ty + e), (b, ty + e), (b, by), (a, by)]), P["cliff"], cv.grad(0, ty, 0, by, 4.0, 1.8))
        cv.fill(cv.poly([(b, ty + e), (rr, ty), (rr, by), (b, by)]), P["cliff"], cv.grad(0, ty, 0, by, 2.2, .6))
        cv.fill(cv.poly([(l, ty), (a, ty - e), (b, ty - e), (rr, ty), (b, ty + e), (a, ty + e)]), P["cliff"], 5.8 + r.uniform(-.4, .9))
        for yy in range(int(ty + 10), int(by), 13):
            cv.fill(cv.line([(l, yy), (a, yy + 2), (b, yy + 2), (rr, yy)], 1), P["cliff"], .8)
        cv.fill(cv.line([(l, ty), (l, by)], 1), P["cliff"], .4)
        cv.fill(cv.line([(a, ty + e), (b, ty + e)], 1), P["cliff"], 7)
        if hot and r.random() < .6:
            yy = ty + h * r.uniform(.4, .8)
            cv.fill(cv.line([(a, yy), (a + 2, yy + 6), (a, yy + 13)], 2), P["water"], 5.2)
    cv.outline(tuple(P["cliff"][0]))
    return done(cv, cx, base, (30 * size, 9 * size))


def willow(P, seed, size=1.0, leaf="leaf"):
    """Cây rủ."""
    r = random.Random(f"wil{seed}")
    R = 32 * size
    W, H = int(R * 3), int(R * 3.5)
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 6
    cy = base - R * 1.75
    trunk(cv, cx, int(cy), base, 10 * size, P["trunk"], seed, r.uniform(-.5, .5))
    L = Leaf(cv, seed)
    L.blob(cx, cy, R, R * .78, .6, 5.4)
    for dx, dy, k in ((-.6, .0, .55), (.6, .02, .52), (0, -.32, .62), (-.2, .25, .52), (.32, .28, .48)):
        L.blob(cx + dx * R, cy + dy * R, R * k, R * k * .86, .8, 6.8 - dx)
    y, x = np.mgrid[0:H, 0:W]
    for i in range(15):
        sx = cx + (i - 7) / 7 * R * .98
        ln = R * r.uniform(.55, 1.1) * (1.15 - abs(i - 7) / 18)
        y0 = cy + R * .35 * (1 - abs(i - 7) / 11)
        xs = sx + np.sin((y - y0) / 8 + i) * 1.4
        m = (np.abs(x - xs) < 2.3 * (1 - np.clip((y - y0) / ln, 0, 1) * .5)) & (y > y0) & (y < y0 + ln)
        L.t[m] = (4.6 - (i - 7) * .16 - (y - y0) / ln * 1.6 + ((x + y // 2) % 3 == 0) * .9)[m]
        L.m |= m
    L.paint(P[leaf])
    cv.outline(tuple(P[leaf][0]), sel=tuple(P[leaf][1]))
    return done(cv, cx, base, (R * .85, R * .3))


def crystal_tree(P, seed, size=1.0, leaf="leaf"):
    """Cây tinh thể: tán là các mảnh kim cương."""
    r = random.Random(f"ct{seed}{leaf}")
    R = 30 * size
    W, H = int(R * 3), int(R * 3.3)
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 6
    cy = base - R * 1.6
    trunk(cv, cx, int(cy), base, 8 * size, P["trunk"], seed, r.uniform(-.3, .3))
    for s in (-1, 1):
        cv.fill(cv.line([(cx, base - R * .7), (cx + s * R * .5, cy + 2)], 3), P["trunk"], 4 if s < 0 else 2)
    gems = []
    for i in range(26):
        a, d = r.uniform(0, 6.283), math.sqrt(r.random()) * R * .86
        gems.append((cx + math.cos(a) * d, cy + math.sin(a) * d * .80, r.uniform(8, 14) * size))
    for x, y, s in sorted(gems, key=lambda g: g[1]):
        k = 4.2 - (x - cx) / R * 1.3 - (y - cy) / R * 1.5
        w, h = s * .62, s
        cv.fill(cv.poly([(x, y - h), (x - w, y), (x, y + h * .9)]), P[leaf], k + 1.3)
        cv.fill(cv.poly([(x, y - h), (x + w, y), (x, y + h * .9)]), P[leaf], k - 1.0)
        cv.fill(cv.poly([(x, y - h), (x - w, y), (x, y - h * .1)]), P[leaf], k + 2.4)
        cv.fill(cv.line([(x - w, y), (x, y + h * .9), (x + w, y)], 1), P[leaf], max(0, k - 2.6))
    cv.outline(tuple(P[leaf][0]), sel=tuple(P[leaf][2]))
    return done(cv, cx, base, (R * .7, R * .28))


def cloud_bush(P, seed, size=1.0):
    cv = Cv(int(62 * size + 8), int(38 * size + 8), seed)
    cx, base = cv.w // 2, cv.h - 4
    L = Leaf(cv, seed, 7, 12, 2.0)
    for dx, dy, r_ in ((-16, -8, 12), (16, -8, 12), (-6, -15, 13), (8, -13, 12), (0, -8, 15)):
        L.blob(cx + dx * size, base + dy * size, r_ * size, r_ * size * .84, 2.0, 7.4, .18, .8)
    L.paint(P["ground"])
    cv.outline(tuple(P["ground"][1]), sel=tuple(P["ground"][3]))
    return done(cv, cx, base, (24 * size, 6 * size))


def mushroom(P, seed, size=1.0, cap="roof"):
    cv = Cv(int(40 * size + 8), int(40 * size + 8), seed)
    cx, base = cv.w // 2, cv.h - 4
    r = random.Random(seed)
    for dx, k in ((-9, .6), (9, .5), (0, 1)):
        x, h = cx + dx * size, 26 * size * k
        cv.fill(cv.rect(x - 3 * k * size - .5, base - h * .7, x + 3 * k * size + .5, base), P["plaster"], cv.grad(x - 4, 0, x + 4, 0, 6, 2.6))
        m = cv.ell(x, base - h * .68, 12 * k * size, 9 * k * size) & cv.rect(0, 0, cv.w, base - h * .62)
        cv.fill(m, P[cap], cv.ball(x, base - h * .75, 13 * k * size, 10 * k * size, 1.6, 6.8))
        for a in range(3):
            cv.color(cv.ell(x - 5 * k + a * 5 * k, base - h * .85 + (a % 2) * 3, 1.5 * k + .4) & m, tuple(P["plaster"][6]))
    cv.outline(tuple(P["trunk"][0]))
    return done(cv, cx, base, (14 * size, 5 * size))


def stump(P, seed, size=1.0):
    cv = Cv(44, 36, seed)
    cx, base = 22, 31
    cv.fill(cv.rect(cx - 11, base - 14, cx + 11, base) | cv.ell(cx, base, 13, 4), P["trunk"], cv.grad(cx - 12, 0, cx + 12, 0, 5, 1.4) + ((np.mgrid[0:36, 0:44][1]) % 4 == 0) * -1)
    cv.fill(cv.ell(cx, base - 14, 12, 5.4), P["plank"], 5.6)
    for q in (9, 6, 3):
        e = cv.ell(cx, base - 14, q, q * .42)
        cv.fill(e & ~shift(e, 0, 1), P["plank"], 3.4)
    cv.outline(tuple(P["trunk"][0]))
    return done(cv, cx, base, (14, 5))


def hoodoo(P, seed, size=1.0):
    """Cột đá mòn gió: nhiều tầng thắt eo, mũ đá rộng."""
    r = random.Random(f"hoo{seed}")
    w, h = int(46 * size) + 14, int(86 * size) + 14
    cv = Cv(w, h, seed)
    cx, base = w / 2, h - 6
    y, x = np.mgrid[0:h, 0:w]
    k = (base - y) / (80 * size)
    half = (13 + 6 * np.clip(.25 - k, 0, 1) * 4 + 1.3 * np.sin(k * 11 + seed) - 5 * k) * size + (noise(h, w, 9, seed + 7, 2) - .5) * 7 * size
    half = np.where((k > .80) & (k < 1.0), (14 - np.abs(k - .86) * 46) * size + (noise(h, w, 7, seed + 8) - .5) * 6 * size, half)
    off = cx + np.sin(k * 4 + seed) * 2.4 * size
    m = (np.abs(x - off) < half) & (k > 0) & (k < 1.0)
    t = 4.4 - (x - off) / np.maximum(half, 1) * 1.9 + (noise(h, w, 5, seed + 1) - .5) * 1.8 + np.where(((y + (x - off) * .12) / 7) % 2 < .9, .7, -.6)
    cv.fill(m, P["cliff"], t)
    cv.fill(m & ~shift(m, 2, 1), P["cliff"], 6.4)
    cv.fill((k > .76) & (k < .81) & m, P["cliff"], 1.2)
    for _ in range(3):
        a, s = cx + r.uniform(-18, 18) * size, r.uniform(3, 6) * size
        cv.fill(cv.ell(a, base - s * .5, s, s * .7), P["cliff"], cv.ball(a, base - s * .5, s, s, 1.4, 6))
    cv.outline(tuple(P["cliff"][0]), sel=tuple(P["cliff"][1]))
    return done(cv, int(cx), base, (18 * size, 6))


def fallen(P, seed, size=1.0, cap=None):
    """Cây đổ nằm ngang, có thể phủ tuyết hay rêu."""
    w, h = int(74 * size) + 12, int(34 * size) + 14
    cv = Cv(w, h, seed)
    r = random.Random(seed)
    cy, th = h - 14, 8.5 * size
    x0, x1 = 8, w - 10
    flip = seed % 2
    for k in range(3):
        bx = x0 + (x1 - x0) * (.35 + k * .22)
        cv.fill(cv.line([(bx, cy - th * .6), (bx + (8 if k % 2 else -7) * size, cy - th - 12 * size)], 3), P["trunk"], 3.6)
    body = cv.poly([(x0, cy - th), (x1, cy - th * .62), (x1 + 4, cy), (x1, cy + th * .5), (x0, cy + th * .8)])
    y, x = np.mgrid[0:h, 0:w]
    cv.fill(body, P["trunk"], 5.4 - (y - cy + th) / (2 * th) * 4 + ((x * 2 + y * 5) % 13 == 0) * -1.2 + ((x + y * 3) % 9 == 0) * .7)
    cv.fill(cv.ell(x0 + 1, cy - 1, 5 * size, th * .92), P["plank"], 5.2)
    for q in (.62, .3):
        e = cv.ell(x0 + 1, cy - 1, 5 * size * q, th * .92 * q)
        cv.fill(e & ~shift(e, 0, 1), P["plank"], 2.2)
    if cap:
        top = body & ~shift(body, int(4 * size) + 1, 0)
        n = np.random.default_rng(seed).random(w).repeat(1)
        n = np.convolve(n, np.ones(9) / 9, "same")
        cv.fill(top & (n[None, :] > .42) & (x > x0 + 7), P[cap], 5.8)
    if flip:
        cv.a[:] = cv.a[:, ::-1]
    cv.outline(tuple(P["trunk"][0]), sel=tuple(P["trunk"][1]))
    return done(cv, w // 2, h - 8, (w * .40, 5))


def flora(theme):
    """Bộ cây của vùng: big/mid/small = danh sách sprite theo cỡ, edge = bụi thấp sát mép, decor = vật nhỏ đi qua được."""
    P = THEMES[theme]
    B, M, S, E, D = [], [], [], [], []
    if theme == "meadow":
        B = [broad(P, i, 1.18 + (i % 3) * .10, ("leaf", "leaf", "leaf2", "leaf", "leaf3", "leaf", "leaf3", "leaf")[i]) for i in range(8)]
        B += [conifer(P, 40 + i, 1.12 + i * .08) for i in range(3)]
        M = [broad(P, 20 + i, .86 + (i % 3) * .06, ("leaf", "leaf2", "leaf3", "leaf")[i % 4], tall=1.0) for i in range(8)]
        M += [conifer(P, 50 + i, .84) for i in range(2)] + [broad(P, 33, .84, "blossom")]
        S = [broad(P, 60 + i, .60 + (i % 2) * .06, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(5)] + [conifer(P, 66, .58)]
        E = [bush(P, i, .78 + (i % 4) * .12, ("leaf", "leaf3", "leaf2", "leaf")[i % 4], P["flowers"][:3] if i % 3 == 0 else None) for i in range(9)] + [rock(P, 5, 30, 24, "cliff", moss="leaf")]
    elif theme == "snow":
        B = [conifer(P, i, 1.10 + (i % 3) * .12, ("leaf", "leaf2", "leaf3")[i % 3], True) for i in range(8)]
        M = [conifer(P, 20 + i, .80 + (i % 3) * .06, ("leaf", "leaf2", "leaf3")[i % 3], True, 1.1) for i in range(8)] + [bare(P, 7, .9, "trunk", "ground"), bare(P, 8, 1.0, "trunk", "ground")]
        S = [conifer(P, 40 + i, .55 + (i % 2) * .06, ("leaf", "leaf2", "leaf3")[i % 3], True, 1.1) for i in range(5)]
        E = [bush(P, i, .72 + (i % 3) * .12, "ground", None) for i in range(3)] + [bush(P, 9, .8, "leaf3")] + [rock(P, 10 + i, 30 + i * 4, 24 + i * 2, "cliff", "ground") for i in range(4)]
    elif theme == "desert":
        B = [rock(P, i, 62 + (i % 3) * 8, 66 + (i % 4) * 8, "cliff", strata=True) for i in range(6)]
        M = [rock(P, 20 + i, 46 + (i % 3) * 4, 42 + (i % 3) * 6, "cliff", strata=True) for i in range(6)] + [cactus(P, 1, 1.25)]
        S = [rock(P, 40 + i, 34 + i * 2, 28 + i * 2, "cliff", strata=True) for i in range(4)] + [hoodoo(P, 3, .6)] + [cactus(P, 5 + i, .95) for i in range(3)]
        E = [rock(P, 60 + i, 28 + i * 3, 20 + i * 2, "cliff", strata=True) for i in range(4)] + [cactus(P, 12, .62), cactus(P, 13, .7), bush(P, 3, .6, "leaf2"), bush(P, 4, .7, "leaf2")]
    elif theme == "underwater":
        B = [coral_branch(P, i, 1.25, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(3)] + [kelp(P, 4 + i, 1.2) for i in range(2)] + [rock(P, i, 60, 62, "cliff", moss="leaf3") for i in range(2)] + [coral_fan(P, 1, 1.3, "leaf"), coral_fan(P, 2, 1.3, "leaf3")]
        M = [coral_branch(P, 10 + i, .95, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(3)] + [coral_tube(P, i, 1.0, ("leaf3", "leaf2")[i % 2]) for i in range(2)] + [coral_fan(P, 3, 1.0, "leaf2"), coral_brain(P, 2, 1.1, "leaf2"), kelp(P, 8, .9), rock(P, 9, 44, 40, "cliff", moss="blossom")]
        S = [coral_branch(P, 20 + i, .68, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(3)] + [coral_tube(P, 5, .7, "leaf3"), coral_brain(P, 4, .8, "leaf"), coral_fan(P, 5, .72, "leaf")]
        E = [coral_brain(P, 20 + i, .62 + i * .06, ("leaf2", "leaf", "leaf3")[i % 3]) for i in range(3)] + [rock(P, 30 + i, 28 + i * 3, 22 + i * 2, "cliff", moss="leaf3") for i in range(3)] + [coral_tube(P, 9, .52, "leaf"), kelp(P, 20, .5), coral_fan(P, 9, .5, "leaf3")]
    elif theme == "volcano":
        B = [basalt(P, i, 1.15 + (i % 2) * .12, i % 3 == 0) for i in range(6)] + [rock(P, i, 60, 64, "cliff", glow="water") for i in range(2)]
        M = [basalt(P, 20 + i, .88, i % 3 == 1) for i in range(5)] + [rock(P, 30 + i, 46, 40, "cliff", glow="water" if i % 2 else None) for i in range(3)] + [bare(P, 3, 1.0, "trunk"), bare(P, 4, .9, "trunk", "leaf2")]
        S = [basalt(P, 40 + i, .62) for i in range(3)] + [rock(P, 50 + i, 32, 28, "cliff", glow="water" if i == 1 else None) for i in range(3)] + [bare(P, 9, .7, "trunk")]
        E = [rock(P, 60 + i, 26 + i * 3, 20 + i * 2, "cliff", glow="water" if i == 2 else None) for i in range(5)] + [shard(P, 4, 9, 24, "cliff", 3)]
    elif theme == "night":
        B = [broad(P, i, 1.14 + (i % 3) * .09, ("leaf", "leaf2", "leaf", "leaf3")[i % 4]) for i in range(5)] + [willow(P, i, 1.15, ("leaf", "leaf3", "leaf2")[i % 3]) for i in range(4)] + [conifer(P, 3, 1.15, "leaf")]
        M = [broad(P, 20 + i, .86, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(5)] + [willow(P, 20 + i, .85, ("leaf", "leaf2")[i % 2]) for i in range(3)] + [broad(P, 31, .84, "blossom")]
        S = [broad(P, 40 + i, .60, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(4)] + [conifer(P, 44, .6, "leaf3")]
        E = [bush(P, i, .74 + (i % 3) * .12, ("leaf", "leaf2", "leaf3")[i % 3], P["flowers"][:2] if i % 2 else None) for i in range(6)] + [mushroom(P, 3, .8, "roof2"), rock(P, 4, 28, 22, "stone")]
    else:
        B = [crystal_tree(P, i, 1.10 + (i % 3) * .10, ("leaf", "leaf3", "leaf2")[i % 3]) for i in range(6)] + [conifer(P, i, 1.12, "leaf", True) for i in range(2)] + [shard(P, 7, 18, 78, "leaf2", 3)]
        M = [crystal_tree(P, 20 + i, .84, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(6)] + [conifer(P, 25, .85, "leaf", True), shard(P, 8, 14, 50, "leaf3", 3)]
        S = [crystal_tree(P, 40 + i, .60, ("leaf", "leaf2", "leaf3")[i % 3]) for i in range(3)] + [shard(P, 50 + i, 10, 32, ("leaf2", "leaf3")[i % 2], 3) for i in range(3)]
        E = [cloud_bush(P, i, .7 + i * .12) for i in range(3)] + [shard(P, 60 + i, 8, 22, ("leaf2", "leaf3", "leaf")[i % 3], 3) for i in range(3)] + [rock(P, 3, 28, 22, "cliff", "ground"), bush(P, 4, .7, "leaf3")]
    return dict(big=B, mid=M, small=S, edge=E, decor=D)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--theme", required=True, choices=list(THEMES))
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    F = flora(a.theme)
    im = Image.new("RGB", (1088, 560), tuple(int(v) for v in THEMES[a.theme]["ground"][4]))
    x, y, row = 6, 6, 0
    for k in ("big", "mid", "small", "edge"):
        for s in F[k]:
            h, w = s.a.shape[:2]
            if x + w > 1082:
                x, y, row = 6, y + row + 6, 0
            p = Image.fromarray(s.a, "RGBA")
            im.paste(p, (x, y), p)
            x, row = x + w + 6, max(row, h)
    im.save(a.out)
    print({k: len(v) for k, v in F.items()}, snap((1, 2, 3)) and "ok")
