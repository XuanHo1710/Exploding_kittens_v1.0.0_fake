"""Công trình và điểm nhìn của 7 vùng hoang (cối xay lớn, gò rễ, hang băng, chợ cát, thân tàu, mỏ lộ thiên, cây đom đóm, tháp chuông…).

Ví dụ (xem bảng công trình, từ gốc repo):
    python3 tools/expedition/map_zone_sites.py --theme meadow --out server/tmp/agent8/sites.png great_mill:9x5 barn:5x3 haystack:2x1
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np
from PIL import Image

from map_brush import Cv, bayer, noise, shift, tex_brick, tex_plank, tex_rock, tex_shingle, tex_thatch
from map_flora import Leaf, done, shard
from map_palettes import THEMES
from map_structures import (KINDS, arch, bones, column, door, edges, finish, great_hall, lantern, rib, roof, rubble, wall, weather, web, window)

T = 32


# ---------------------------------------------------------------- khối dùng chung
def xy(cv):
    return np.mgrid[0:cv.h, 0:cv.w]


def box3(cv, x0, x1, yb, h, d, front, top=None, t=4.4, tex=None, lid=0):
    """Hộp nhìn từ trên chéo: mặt trước cao h, mặt trên sâu d."""
    top = front if top is None else top
    f, u = cv.rect(x0, yb - h, x1, yb), cv.rect(x0, yb - h - d, x1, yb - h - 1)
    y, x = xy(cv)
    cv.fill(f, front, t - 1.0 - (x - x0) / max(1, x1 - x0) * 1.1 - np.clip((y - yb + 6) / 6, 0, 1) * .8 + (0 if tex is None else tex) + bayer(cv.h, cv.w) * .4)
    cv.fill(u, top, t + 1.0 - (y - (yb - h - d)) / max(1, d) * .5 + (0 if tex is None else tex * .5) + bayer(cv.h, cv.w) * .4)
    cv.fill(cv.rect(x0, yb - h - 1, x1, yb - h), top, t + 2.2)
    cv.fill(cv.rect(x0, yb - h, x0 + 1, yb), front, t + .6)
    cv.fill(cv.rect(x1 - 1, yb - h, x1, yb), front, t - 2.6)
    if lid:
        cv.fill(cv.rect(x0, yb - h + lid, x1, yb - h + lid + 1), front, t - 2.8)
    return f | u


def cyl3(cv, cx, yb, rx, h, ry, rmp, t=4.8, tex=None, hollow=None):
    """Khối tròn đứng: thân + miệng elip."""
    y, x = xy(cv)
    body = (cv.rect(cx - rx, yb - h, cx + rx, yb)) | cv.ell(cx, yb, rx, ry)
    body &= ~((y < yb - h))
    u = (x - cx) / rx
    cv.fill(body, rmp, t + .5 - np.abs(u + .35) * 2.5 + (0 if tex is None else tex) + bayer(cv.h, cv.w) * .5)
    lid = cv.ell(cx, yb - h, rx, ry)
    cv.fill(lid, rmp, t + 1.4 - u * .5)
    if hollow is not None:
        cv.fill(cv.ell(cx, yb - h, rx - 3, max(1, ry - 2)), hollow, cv.grad(0, yb - h - ry, 0, yb - h + ry, 1.0, 4.6))
    return body | lid


def ropes(cv, pts, rmp, w=2, t=3.4):
    cv.fill(cv.line(pts, w), rmp, t)


def sag(x0, y0, x1, y1, dip, n=14):
    return [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n + math.sin(math.pi * i / n) * dip) for i in range(n + 1)]


def hoop(cv, cx, cy, rx, ry, rmp, t, w=2):
    m = cv.ell(cx, cy, rx, ry) & ~cv.ell(cx, cy, rx - w, ry - w)
    cv.fill(m, rmp, t)


def blades(cv, hx, hy, r, P, wide, broken=0, turn=.18):
    """Bốn cánh quạt gỗ căng vải."""
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2 + turn
        ux, uy = math.cos(a), math.sin(a)
        px, py = -uy, ux
        ln = r * (.46 if k < broken else 1)
        a0 = r * .2
        q = [(hx + ux * a0 + px * 2, hy + uy * a0 + py * 2), (hx + ux * ln + px * 2, hy + uy * ln + py * 2), (hx + ux * ln + px * wide, hy + uy * ln + py * wide),
             (hx + ux * a0 + px * wide * .9, hy + uy * a0 + py * wide * .9)]
        m = cv.poly(q)
        if k < broken:
            m &= noise(cv.h, cv.w, 8, cv.seed + k) > .46
        cv.fill(m, P["plaster"], 5.8 - k * .5 + (noise(cv.h, cv.w, 12, 4) - .5) * 1.4)
        n = max(3, int(ln / 15))
        for j in range(n):
            f = a0 + (ln - a0) * j / n
            cv.fill(cv.line([(hx + ux * f + px * 2, hy + uy * f + py * 2), (hx + ux * f + px * wide, hy + uy * f + py * wide)], 2 if r > 100 else 1), P["plank"], 2.4)
        cv.fill(cv.line([(hx + ux * ln + px * wide * .55, hy + uy * ln + py * wide * .55), (hx + ux * a0 + px * wide * .5, hy + uy * a0 + py * wide * .5)], 1), P["plank"], 2.4)
        cv.fill(cv.line([(hx, hy), (hx + ux * ln * 1.03, hy + uy * ln * 1.03)], max(3, int(r / 22))), P["plank"], 3.8)
    cv.fill(cv.ell(hx, hy, r * .09 + 2), P["plank"], cv.ball(hx, hy, r * .09 + 2, None, 2, 6.6))


def root(cv, pts, r0, r1, P, t0=1.0, t1=5.8):
    """Rễ cây: chuỗi khối tròn thuôn dần theo đường cong."""
    pts = [np.array(p, float) for p in pts]
    ln = [0.0]
    for a, b in zip(pts, pts[1:]):
        ln.append(ln[-1] + float(np.hypot(*(b - a))))
    n = max(6, int(ln[-1] / 3))
    for i in range(n + 1):
        d = ln[-1] * i / n
        k = next((j for j in range(1, len(ln)) if ln[j] >= d), len(ln) - 1)
        f = (d - ln[k - 1]) / max(1e-6, ln[k] - ln[k - 1])
        p = pts[k - 1] + (pts[k] - pts[k - 1]) * f
        r = r0 + (r1 - r0) * i / n
        cv.fill(cv.ell(p[0], p[1], r, r * .9), P["trunk"], cv.ball(p[0], p[1], r + 1, r + 1, t0, t1) + ((i % 5) == 0) * -.7)


# ---------------------------------------------------------------- I. Đồng Sau Gặt
def great_mill(P, fw, fh, seed, **o):
    """Cối Bà: cối xay khổng lồ xây trên chân đá, cánh rộng gần bốn lần nhà."""
    W, H = 470, 470
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    fw2 = fw * 16 - 8
    top = base - 258
    # hai chái nhà thấp
    for s in (-1, 1):
        a, b = cx + s * 66, cx + s * fw2
        x0, x1 = min(a, b), max(a, b)
        wall(cv, x0, base - 58, x1, base, P["plaster"], 4.4, 12, 8, 3, "soft")
        wall(cv, x0, base - 16, x1, base, P["stone"], 4.2, 14, 7, 4)
        for q in np.linspace(x0, x1 - 5, 4):
            cv.fill(cv.rect(q, base - 58, q + 4, base - 16), P["plank"], 3)
        roof(cv, [(x0 + (10 if s < 0 else -4), base - 108), (x1 + (4 if s < 0 else -10), base - 108), (x1 + 8, base - 50), (x0 - 8, base - 50)], P["roof"], "thatch", 6, 3, 5)
        cv.fill(cv.rect(x0 - 8, base - 50, x1 + 8, base - 46), P["plank"], 2)
        for q in (.3, .7):
            window(cv, x0 + (x1 - x0) * q, base - 34, 13, 14, P)
    body = cv.poly([(cx - 58, top), (cx + 58, top), (cx + 88, base), (cx - 88, base)])
    cv.fill(body, P["plaster"], cv.grad(cx - 80, 0, cx + 80, 0, 6.4, 2.8) + (noise(H, W, 14, 4, 3) - .5) * 2.0)
    chip = noise(H, W, 22, 6, 2) > .66
    wall(cv, cx - 90, top, cx + 90, base - 70, P["stone"], 3.8, 16, 8, 8, cut=body & chip)
    wall(cv, cx - 90, base - 70, cx + 90, base, P["stone"], 4.4, 20, 10, 2, cut=body)
    for yy in (base - 72, base - 150, top + 22):
        cv.fill(cv.rect(cx - 90, yy, cx + 90, yy + 6) & body, P["plank"], 3)
        cv.fill(cv.rect(cx - 90, yy, cx + 90, yy + 1) & body, P["plank"], 5.4)
    # ban công vòng
    by = base - 150
    cv.fill(cv.rect(cx - 92, by, cx + 92, by + 8), P["plank"], cv.grad(cx - 92, 0, cx + 92, 0, 5.4, 2.6))
    for q in range(-88, 92, 11):
        cv.fill(cv.rect(cx + q, by - 18, cx + q + 2, by), P["plank"], 4)
    cv.fill(cv.rect(cx - 92, by - 20, cx + 92, by - 17), P["plank"], 5.4)
    for q in range(-80, 90, 32):
        cv.fill(cv.poly([(cx + q, by + 8), (cx + q + 8, by + 8), (cx + q + 4, by + 22)]), P["plank"], 2.4)
    rf = cv.poly([(cx - 70, top + 6), (cx - 40, top - 46), (cx, top - 74), (cx + 40, top - 46), (cx + 70, top + 6)])
    cv.fill(rf, P["roof"], 5.0 - (x - cx) / 70 * 2.2 + tex_shingle(H, W, 11, 8, 3) * .9)
    cv.fill(cv.rect(cx - 72, top + 4, cx + 72, top + 10), P["plank"], 4)
    cv.fill(cv.rect(cx - 62, top + 11, cx + 62, top + 16), P["plaster"], 1.4)
    door(cv, cx, base, 46, 60, P)
    for q, yy in ((-48, base - 104), (48, base - 104), (-34, base - 196), (34, base - 196)):
        window(cv, cx + q, yy, 15, 19, P, True, frame="plank")
    blades(cv, cx, top + 10, 172, P, 46)
    weather(cv, P, seed, amt=.74)
    return finish(cv, P, cx, base, ("rect", fw2, 40), "trunk")


def broken_mill(P, fw, fh, seed, **o):
    """Cối xay đổ: mất chóp, cánh gãy, dây leo."""
    W, H = 190, 220
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    top = base - 112
    y, x = xy(cv)
    m = cv.poly([(cx - 32, top), (cx + 32, top), (cx + 52, base), (cx - 52, base)]) & (y > top + 10 + (noise(H, W, 14, seed) - .5) * 60 + (x - cx) * (.3 if seed % 2 else -.3))
    cv.fill(m, P["plaster"], cv.grad(cx - 48, 0, cx + 48, 0, 5.8, 2.6) + (noise(H, W, 9, seed, 2) - .5) * 2.4)
    wall(cv, cx - 54, top, cx + 54, base, P["stone"], 4, 14, 8, seed, cut=m & (noise(H, W, 18, seed + 3, 2) > .52))
    inner = m & ~shift(m, 9, 0)
    cv.fill(inner, P["stone"], 1.0)
    door(cv, cx, base, 22, 34, P)
    cv.fill(cv.rect(cx - 9, base - 30, cx + 9, base), P["trunk"], .3)
    cv.fill(cv.line([(cx - 9, base - 22), (cx + 10, base - 14)], 4), P["plank"], 3.6)
    cv.fill(cv.line([(cx - 10, base - 10), (cx + 9, base - 18)], 4), P["plank"], 4.4)
    blades(cv, cx + 4, top + 34, 74, P, 18, 2, .5 + seed % 5 * .12)
    rubble(cv, cx - 70, cx + 70, base + 2, P["stone"], seed, 12)
    weather(cv, P, seed, amt=.5)
    return finish(cv, P, cx, base, ("rect", 52, 22), "trunk")


def root_barrow(P, fw, fh, seed, **o):
    """Gò đất có cửa đá, rễ cây khổng lồ quấn quanh: lối xuống kho thóc ngầm."""
    W, H = fw * T + 60, 250
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    half = fw * 16 - 2
    dome = cv.ell(cx, base - 6, half, 150) & (y < base)
    n = noise(H, W, 18, 5, 3)
    cv.fill(dome, P["ground"], cv.grad(cx - half, base - 150, cx + half, base, 6.2, 2.0) + (n - .5) * 3)
    r = random.Random(4)
    for _ in range(260):
        gx, gy = r.uniform(cx - half, cx + half), r.uniform(base - 150, base - 10)
        if dome[int(min(H - 1, gy)), int(min(W - 1, gx))]:
            cv.fill(cv.line([(gx, gy), (gx + r.uniform(-3, 3), gy - r.uniform(4, 8))], 1), P["tall"], r.uniform(2, 6))
    # cửa đá
    arch_o = cv.rect(cx - 54, base - 76, cx + 54, base) | cv.ell(cx, base - 76, 54, 46)
    arch_i = cv.rect(cx - 34, base - 66, cx + 34, base) | cv.ell(cx, base - 66, 34, 32)
    cv.fill(arch_o, P["stone"], 4.4 + tex_brick(H, W, 18, 12, 3, -1.6, 1.0) - (x - cx) / 54)
    cv.fill(arch_i, P["trunk"], cv.grad(0, base - 100, 0, base, .1, .4))
    for k in range(4):
        cv.fill(cv.rect(cx - 33 + k * 3, base - 7 - k * 9, cx + 33 - k * 3, base - 1 - k * 9), P["stone"], 3.8 - k * .9)
    glow = np.clip(1 - np.hypot((x - cx) / 30, (y - base + 46) / 34), 0, 1)
    cv.fill(arch_i & (y < base - 34) & (glow > .12), P["accent"], glow * 4.2 + bayer(H, W) * .9 - .6)
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 44, base - 62, 5), P["accent"], 5)
        cv.fill(cv.ell(cx + s * 44, base - 62, 2), P["accent"], 7)
    # rễ
    for pts, a, b in (([(cx - 20, base - 168), (cx - 70, base - 130), (cx - 84, base - 60), (cx - 110, base + 2)], 17, 8),
                      ([(cx + 14, base - 168), (cx + 66, base - 126), (cx + 78, base - 60), (cx + 118, base + 2)], 18, 8),
                      ([(cx - 10, base - 160), (cx - 110, base - 110), (cx - 136, base - 30), (cx - 152, base + 2)], 12, 5),
                      ([(cx + 12, base - 160), (cx + 104, base - 104), (cx + 138, base - 40), (cx + 150, base + 2)], 12, 5),
                      ([(cx, base - 150), (cx - 34, base - 122), (cx - 62, base - 116)], 11, 5), ([(cx, base - 150), (cx + 40, base - 120), (cx + 60, base - 86)], 10, 4)):
        root(cv, pts, a, b, P)
    L = Leaf(cv, 5, 4, 12, 6)
    for bx, by, br in ((cx - 4, base - 186, 46), (cx - 52, base - 176, 34), (cx + 46, base - 178, 36), (cx + 4, base - 208, 34), (cx - 120, base - 120, 22), (cx + 118, base - 118, 24)):
        L.blob(bx, by, br, br * .8, .8, 6.6, .4, 1.4)
    L.paint(P["leaf"])
    return finish(cv, P, cx, base, ("rect", half, 40), "trunk")


def barn(P, fw, fh, seed, **o):
    """Kho thóc mái cong."""
    bw = fw * T - 4
    W, H = bw + 50, 190
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    x0, x1 = cx - bw / 2, cx + bw / 2
    wall(cv, x0, base - 64, x1, base, P["roof"], 3.8, 10, 8, seed, "plank")
    g = cv.poly([(x0, base - 62), (x0 + 12, base - 104), (cx, base - 146), (x1 - 12, base - 104), (x1, base - 62)])
    cv.fill(g, P["roof"], 3.9 - (x - cx) / bw * 2 + tex_plank(H, W, 10, seed) * .7)
    for a, b in (((x0 - 10, base - 58), (x0 + 6, base - 108)), ((x0 + 6, base - 108), (cx, base - 154)), ((cx, base - 154), (x1 - 6, base - 108)), ((x1 - 6, base - 108), (x1 + 10, base - 58))):
        cv.fill(cv.line([a, b], 11), P["roof2"], 4.6 if a[0] < cx else 2.8)
        cv.fill(cv.line([(a[0], a[1] - 4), (b[0], b[1] - 4)], 3), P["roof2"], 6.4 if a[0] < cx else 4)
    for q in (x0, x1 - 5, cx - 34, cx + 30):
        cv.fill(cv.rect(q, base - 64, q + 4, base), P["plaster"], 5)
    cv.fill(cv.rect(x0, base - 66, x1, base - 61), P["plaster"], 5.2)
    for s in (-1, 1):   # hai cánh cửa lớn
        dx0, dx1 = (cx - 30, cx - 1) if s < 0 else (cx + 1, cx + 29)
        cv.fill(cv.rect(dx0, base - 58, dx1, base), P["plank"], 3.6 + tex_plank(H, W, 6, seed + s) * .6)
        for a, b in (((dx0, base - 57), (dx1, base - 2)), ((dx0, base - 2), (dx1, base - 57))):
            cv.fill(cv.line([a, b], 3), P["plaster"], 4.6)
        hoopm = cv.rect(dx0, base - 58, dx1, base) & ~cv.rect(dx0 + 3, base - 55, dx1 - 3, base - 3)
        cv.fill(hoopm, P["plaster"], 5)
    cv.fill(cv.rect(cx - 12, base - 118, cx + 12, base - 92), P["trunk"], .6)
    cv.fill(cv.ell(cx, base - 96, 11, 7), P["accent"], 5 + (noise(H, W, 3, 2) - .5) * 3)
    cv.fill(cv.rect(cx - 2, base - 132, cx + 2, base - 116), P["plank"], 3)
    weather(cv, P, seed, amt=.8)
    return finish(cv, P, cx, base, ("rect", bw / 2, 26), "trunk")


def sluice(P, fw, fh, seed, **o):
    """Cửa cống gỗ."""
    cv = Cv(90, 84, seed)
    cx, base = 45, 76
    for s in (-1, 1):
        wall(cv, cx + s * 26 - 8, base - 30, cx + s * 26 + 8, base, P["stone"], 4.6, 9, 7, seed)
        cv.fill(cv.rect(cx + s * 26 - 3, base - 62, cx + s * 26 + 3, base - 28), P["plank"], 4.2 - s)
    cv.fill(cv.rect(cx - 34, base - 66, cx + 34, base - 58), P["plank"], cv.grad(cx - 34, 0, cx + 34, 0, 5.8, 3))
    cv.fill(cv.rect(cx - 18, base - 34, cx + 18, base - 2), P["plank"], 3.6 + tex_plank(84, 90, 7, 2) * .7)
    for yy in (base - 30, base - 8):
        cv.fill(cv.rect(cx - 18, yy, cx + 18, yy + 2), P["stone"], 3)
    cv.fill(cv.rect(cx - 2, base - 60, cx + 2, base - 34), P["stone"], 5)
    hoop(cv, cx, base - 48, 9, 9, P["accent"], 4.4, 3)
    cv.fill(cv.line([(cx - 8, base - 48), (cx + 8, base - 48)], 2) | cv.line([(cx, base - 56), (cx, base - 40)], 2), P["accent"], 4)
    return finish(cv, P, cx, base, (34, 6), "trunk")


def haystack(P, fw, fh, seed, **o):
    r = random.Random(seed)
    k = r.uniform(.85, 1.15)
    cv = Cv(90, 80, seed)
    cx, base = 45, 72
    rx, hh = 30 * k, 48 * k
    y, x = xy(cv)
    prof = np.sqrt(np.clip(1 - (np.clip(base - y, 0, None) / hh) ** 1.7, 0, 1))
    m = (np.abs(x - cx) < rx * prof + (noise(80, 90, 4, seed) - .5) * 4) & (y <= base) & (y > base - hh)
    cv.fill(m, P["accent"], 5.2 - (x - cx) / rx * 1.9 - (y - base + hh) / hh * 1.6 + tex_thatch(80, 90, seed) * .8)
    if seed % 2:
        cv.fill(cv.rect(cx - 1, base - hh - 10, cx + 1, base - hh + 6), P["plank"], 3)
    if seed % 3 == 0:
        cv.fill(cv.line([(cx + rx - 4, base), (cx + rx + 8, base - 46)], 2), P["plank"], 4)
        for q in (-3, 0, 3):
            cv.fill(cv.line([(cx + rx + 8 + q, base - 44), (cx + rx + 9 + q, base - 54)], 1), P["stone"], 5)
    return finish(cv, P, cx, base, (rx, 8), "trunk")


# ---------------------------------------------------------------- II. Sông Băng Nứt
def ice_cave_gate(P, fw, fh, seed, **o):
    """Cửa trạm thư nằm trong vách băng khổng lồ."""
    W, H = fw * T + 60, 270
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    half = fw * 16
    r = random.Random(7)
    for dx, h, w in ((-half + 10, 120, 26), (half - 12, 130, 26), (-half + 40, 180, 30), (half - 44, 190, 30), (-74, 224, 34), (70, 230, 34), (-30, 206, 30), (28, 214, 30), (-half + 24, 80, 18), (half - 24, 84, 18)):
        s = shard(P, int(dx) + 190, w, h, "ice", 3).a
        cv.paste(s, int(cx + dx - s.shape[1] / 2), base - s.shape[0])
    y, x = xy(cv)
    # mặt tiền gỗ đá bị đóng băng
    wall(cv, cx - 62, base - 96, cx + 62, base, P["stone"], 4.4, 18, 10, 2)
    g = cv.poly([(cx - 74, base - 92), (cx, base - 150), (cx + 74, base - 92)])
    cv.fill(g, P["plank"], 3.8 - (x - cx) / 80 + tex_plank(H, W, 9, 4) * .6)
    for s in (-1, 1):
        cv.fill(cv.line([(cx, base - 156), (cx + s * 80, base - 92)], 10), P["roof"], 5 if s < 0 else 3)
        cv.fill(cv.line([(cx, base - 160), (cx + s * 80, base - 96)], 4), P["ground"], 6.6 if s < 0 else 5)
    d = cv.rect(cx - 26, base - 52, cx + 26, base) | cv.ell(cx, base - 52, 26, 24)
    cv.fill(shift(d, -5, 0) | shift(d, 0, 5) | shift(d, 0, -5), P["stone"], 5.6)
    cv.fill(d, P["water"], cv.grad(0, base - 76, 0, base, .1, 1.8))
    cv.fill(d & (y > base - 20) & ((y - base) % 7 < 3), P["stone"], 3.4)
    # phong bì khắc trên đầu hồi
    cv.fill(cv.rect(cx - 17, base - 122, cx + 17, base - 100), P["plaster"], 5.4)
    cv.fill(cv.line([(cx - 17, base - 122), (cx, base - 110), (cx + 17, base - 122)], 2), P["plaster"], 1.8)
    cv.fill(cv.ell(cx, base - 109, 4), P["roof2"], 4)
    for s in (-1, 1):
        lantern(cv, cx + s * 44, base - 50, P)
    for q in range(-70, 74, 5):   # trụ băng rủ
        ln = r.randint(4, 20)
        yy = base - 92 + abs(q) * 0
        cv.fill(cv.poly([(cx + q, yy), (cx + q + 4, yy), (cx + q + 2, yy + ln)]), P["ice"], 5.5 + (q % 3) * .6)
    for s in (-1, 1):
        sh = shard(P, 60 + s, 22, 84, "ice", 3).a
        cv.paste(sh, int(cx + s * 72 - sh.shape[1] / 2), base - sh.shape[0] + 2)
    return finish(cv, P, cx, base, ("rect", half, 40), "ice")


def relay_post(P, fw, fh, seed, **o):
    """Trạm ngựa cũ: nhà gỗ dài, biển treo hình phong bì."""
    s = KINDS["log_hut"](P, fw, fh, seed)
    cv = Cv(s.a.shape[1] + 60, s.a.shape[0] + 30, seed)
    cv.paste(s.a, 10, 24)
    base = 24 + s.ay
    px = cv.w - 34
    cv.fill(cv.rect(px - 2, base - 88, px + 2, base), P["plank"], 4)
    cv.fill(cv.rect(px - 26, base - 88, px + 10, base - 84), P["plank"], 5)
    cv.fill(cv.rect(px - 26, base - 78, px - 4, base - 62), P["plaster"], 5.4)
    cv.fill(cv.line([(px - 26, base - 78), (px - 15, base - 70), (px - 4, base - 78)], 1), P["roof2"], 2)
    for q in (px - 24, px - 6):
        cv.fill(cv.rect(q, base - 84, q, base - 78), P["stone"], 2)
    return finish(cv, P, 10 + s.ax, base, ("rect", fw * 16, 24), "trunk")


def stable_shed(P, fw, fh, seed, **o):
    """Chuồng ngựa hở trước."""
    bw = fw * T - 6
    cv = Cv(bw + 40, 110, seed)
    cx, base = cv.w // 2, 102
    x0, x1 = cx - bw / 2, cx + bw / 2
    cv.fill(cv.rect(x0, base - 46, x1, base - 6), P["trunk"], cv.grad(0, base - 46, 0, base, .2, 1.8))
    for k in range(fw):
        a = x0 + bw * k / fw
        cv.fill(cv.rect(a, base - 48, a + 4, base), P["plank"], 4.4)
        cv.fill(cv.rect(a + 4, base - 20, a + bw / fw, base - 17), P["plank"], 5)
        cv.fill(cv.rect(a + 4, base - 11, a + bw / fw, base - 8), P["plank"], 4)
        cv.fill(cv.ell(a + bw / fw * .55, base - 24, 10, 5), P["accent"], 3.6 + (noise(110, cv.w, 3, k) - .5) * 3)
    cv.fill(cv.rect(x1 - 4, base - 48, x1, base), P["plank"], 3)
    roof(cv, [(x0 + 4, base - 84), (x1 - 4, base - 84), (x1 + 10, base - 42), (x0 - 10, base - 42)], P["plank"], "slate", 5, 2.6, seed)
    m = cv.poly([(x0 + 4, base - 86), (x1 - 4, base - 86), (x1 + 2, base - 66), (x0 - 4, base - 66)])
    cv.fill(m & (noise(110, cv.w, 12, seed) > .28), P["ground"], 6.4)
    cv.fill(cv.rect(x0 - 10, base - 42, x1 + 10, base - 39), P["plank"], 1.4)
    return finish(cv, P, cx, base, ("rect", bw / 2, 18), "trunk")


def mammoth_bones(P, fw, fh, seed, **o):
    """Xác voi băng: lồng sườn cong, sọ và đôi ngà phủ tuyết."""
    b = bones(P, fw, fh, seed, skull=False, hgt=104)
    W, H = b.a.shape[1] + 130, b.a.shape[0] + 30
    cv = Cv(W, H, seed)
    cv.paste(b.a, 6, 24)
    base = 24 + b.ay
    sx = 6 + b.a.shape[1] + 12
    cv.fill(cv.ell(sx, base - 44, 37, 42), P["plaster"], cv.ball(sx, base - 44, 38, 43, 1.4, 6.8) + (noise(H, W, 9, 3, 2) - .5) * 1.6)
    cv.fill(cv.ell(sx - 4, base - 78, 22, 12), P["plaster"], cv.ball(sx - 4, base - 78, 22, 14, 2.6, 6.8))
    cv.fill(cv.ell(sx + 10, base - 52, 8, 10), P["trunk"], .4)
    cv.fill(cv.ell(sx - 18, base - 50, 5, 8), P["trunk"], .6)
    cv.fill(cv.poly([(sx - 6, base - 26), (sx + 26, base - 26), (sx + 22, base), (sx + 2, base)]), P["plaster"], 4.2 + (xy(cv)[1] % 6 < 1) * -2)
    for k, off in ((1, 10), (0, 0)):
        q = np.array([(sx + 18 - off, base - 18), (sx + 46, base + 2 - off), (sx + 80, base - 14 - off), (sx + 70 - off, base - 64)], float)
        for i in range(48):
            f = i / 47
            c = ((1 - f) ** 3) * q[0] + 3 * f * (1 - f) ** 2 * q[1] + 3 * f * f * (1 - f) * q[2] + f ** 3 * q[3]
            rr = 8.5 * (1 - f) + 2
            cv.fill(cv.ell(c[0], c[1], rr), P["plaster"], cv.ball(c[0], c[1], rr + 1, None, 2.6 - k, 7.4 - k))
    al = cv.a[..., 3] > 0
    cv.fill(al & ~shift(al, 4, 0) & (noise(H, W, 12, 8) > .42), P["ground"], 6.4)
    return finish(cv, P, W // 2 - 20, base, ("rect", fw * 15, 14), "trunk")


def frozen_fall(P, fw, fh, seed, **o):
    """Thác đóng băng dựng đứng."""
    W, H = fw * T + 40, 190
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    half = fw * 15
    prof = half * (.62 + .38 * (np.clip(y - 10, 0, None) / (base - 10)) ** 1.5)
    m = (np.abs(x - cx) < prof + (noise(H, W, 10, 3) - .5) * 14) & (y > 12) & (y <= base)
    st = np.floor((x + (noise(H, W, 30, 5) - .5) * 14) / 7).astype(int)
    h2 = ((st * 71) % 13) / 13.0
    cv.fill(m, P["ice"], 4.0 + h2 * 2.8 - (y / H) * .8 + np.where((x % 7) == 0, -1.2, 0) + bayer(H, W) * .7)
    cv.fill(m & (h2 < .16), P["water"], 4.6)
    r = random.Random(3)
    for _ in range(16):
        s = shard(P, r.randint(1, 99), r.randint(7, 13), r.randint(16, 44), "ice", 2).a
        bx = cx + r.uniform(-half, half)
        cv.paste(s, int(bx - s.shape[1] / 2), base - s.shape[0] + 2)
    cv.fill(cv.rect(cx - half * .66, 8, cx + half * .66, 16) & (noise(H, W, 8, 4) > .25), P["ground"], 6.6)
    return finish(cv, P, cx, base, ("rect", half, 14), "ice")


def rope_pylon(P, fw, fh, seed, **o):
    """Trụ dây: cọc gỗ, dây và cờ nhỏ."""
    cv = Cv(64, 90, seed)
    cx, base = 32, 82
    cv.fill(cv.rect(cx - 4, base - 62, cx + 4, base), P["plank"], cv.grad(cx - 4, 0, cx + 4, 0, 5.8, 2.4))
    cv.fill(cv.poly([(cx - 8, base), (cx + 8, base), (cx + 5, base - 12), (cx - 5, base - 12)]), P["stone"], 4.4)
    cv.fill(cv.rect(cx - 6, base - 66, cx + 6, base - 60), P["plank"], 6)
    for k, c in enumerate(("roof2", "accent", "roof", "plaster")):
        a, b = sag(cx - 26, base - 48, cx + 26, base - 48, 9)[3 * k + 1], 8
        cv.fill(cv.poly([(a[0], a[1]), (a[0] + 7, a[1]), (a[0] + 3, a[1] + b)]), P[c], 4.8)
    ropes(cv, sag(cx - 26, base - 48, cx + 26, base - 48, 9), P["plaster"], 1, 3)
    for yy in (base - 40, base - 36, base - 32):
        cv.fill(cv.rect(cx - 5, yy, cx + 5, yy + 1), P["plaster"], 4.6)
    cv.fill(cv.ell(cx, base - 66, 7, 4), P["ground"], 6.4)
    return finish(cv, P, cx, base, (12, 5), "trunk")


# ---------------------------------------------------------------- III. Chợ Cát
def market_stall(P, fw, fh, seed, **o):
    """Sạp chợ có mái vải sọc, hàng hoá mỗi sạp một kiểu."""
    bw = fw * T - 4
    cv = Cv(bw + 34, 100, seed)
    cx, base = cv.w // 2, 92
    x0, x1 = cx - bw / 2, cx + bw / 2
    y, x = xy(cv)
    r = random.Random(seed)
    for a in (x0 + 2, x1 - 5):
        cv.fill(cv.rect(a, base - 66, a + 3, base), P["plank"], 4)
    cv.fill(cv.rect(x0 + 4, base - 58, x1 - 4, base - 22), P["trunk"], cv.grad(0, base - 58, 0, base - 22, .3, 1.6))
    box3(cv, x0, x1, base, 20, 12, P["plank"], P["plank"], 4.2, tex_plank(cv.h, cv.w, 9, seed) * .6)
    goods = seed % 5
    for i in range(7):
        gx, gy = x0 + 8 + (bw - 16) * i / 6, base - 24 - (i % 2) * 5
        if goods == 0:
            cv.fill(cv.ell(gx, gy, 5, 4.4), P[("roof", "leaf2", "accent")[i % 3]], cv.ball(gx, gy, 5, 5, 2, 7))
        elif goods == 1:
            cv.fill(cv.rect(gx - 4, gy - 8, gx + 4, gy), P[("roof", "roof2", "plaster")[i % 3]], cv.grad(gx - 4, 0, gx + 4, 0, 6, 2.6))
            cv.fill(cv.rect(gx - 2, gy - 11, gx + 2, gy - 8), P["plank"], 2)
        elif goods == 2:
            cv.fill(cv.poly([(gx - 6, gy), (gx + 6, gy), (gx, gy - 9)]), P[("roof", "accent", "roof2", "blossom")[i % 4] if "blossom" in P else "accent"], 5)
            cv.fill(cv.ell(gx, gy, 6, 2.4), P["plank"], 3)
        elif goods == 3:
            cv.fill(cv.rect(gx - 6, gy - 5, gx + 6, gy), P[("roof2", "roof", "plaster")[i % 3]], 4.6 + (x % 4 < 2) * 1.4)
        else:
            cv.fill(cv.ell(gx, gy - 3, 4, 6), P["accent"], cv.ball(gx, gy - 3, 4, 6, 2, 7))
    awn = cv.poly([(x0 + 6, base - 82), (x1 - 6, base - 82), (x1 + 12, base - 54), (x0 - 12, base - 54)])
    c1 = ("roof", "roof2", "accent", "leaf", "roof")[seed % 5]
    u = (x - cx) / (bw / 2 + 12 * (y - base + 82) / 28)
    stripe = np.floor((u + 1) * 5).astype(int) % 2 == 0
    sh = cv.grad(0, base - 82, 0, base - 54, 5.8, 3.6)
    cv.fill(awn & stripe, P[c1], sh)
    cv.fill(awn & ~stripe, P["plaster"], sh + .6)
    for k in range(10):
        a = x0 - 12 + (bw + 24) * k / 10
        m = cv.ell(a + (bw + 24) / 20, base - 54, (bw + 24) / 20, 7) & (y >= base - 54)
        cv.fill(m, P[c1] if k % 2 == 0 else P["plaster"], 4.0)
    cv.fill(cv.rect(x0 + 6, base - 84, x1 - 6, base - 82), P["plank"], 5)
    if r.random() < .6:
        lantern(cv, x1 - 12, base - 42, P)
    return finish(cv, P, cx, base, ("rect", bw / 2, 14), "trunk")


def market_well(P, fw, fh, seed, **o):
    """Đài nước giữa chợ: bể tròn lát men xanh, cột có bốn vòi."""
    cv = Cv(150, 140, seed)
    cx, base = 75, 130
    y, x = xy(cv)
    ring = cv.ell(cx, base - 18, 48, 22)
    cv.fill(shift(ring, 14, 0) | ring | cv.rect(cx - 48, base - 18, cx + 48, base - 4) & shift(ring, 14, 0), P["stone"], cv.grad(cx - 48, 0, cx + 48, 0, 5.6, 2.4) + tex_brick(140, 150, 13, 7, 2) * .7)
    cv.fill(ring, P["stone"], 6.2 - (x - cx) / 60)
    cv.fill(cv.ell(cx, base - 18, 41, 17), P["water"], cv.grad(0, base - 36, 0, base, 3, 5.6) + (noise(140, 150, 6, 4) - .5) * 1.6)
    u = np.arctan2((y - base + 18) / 22, (x - cx) / 48)
    cv.fill(ring & ~cv.ell(cx, base - 18, 44, 19) & (np.floor(u * 9) % 2 == 0), P["roof2"], 4.8)
    column(cv, cx, base - 84, base - 22, 18, P["stone"])
    cv.fill(cv.ell(cx, base - 88, 22, 8), P["stone"], cv.ball(cx, base - 88, 22, 10, 2, 7))
    cv.fill(cv.ell(cx, base - 90, 16, 5), P["water"], 5)
    cv.fill(cv.poly([(cx - 8, base - 92), (cx + 8, base - 92), (cx, base - 112)]), P["accent"], cv.grad(cx - 8, 0, cx + 8, 0, 6.6, 3))
    for s in (-1, 1):
        cv.fill(cv.line([(cx + s * 18, base - 86), (cx + s * 26, base - 66), (cx + s * 28, base - 26)], 2), P["water"], 6.4)
    return finish(cv, P, cx, base, (48, 14), "stone")


def colossus_head(P, fw, fh, seed, **o):
    """Đầu tượng vua khổng lồ nửa chìm trong cát."""
    W, H = fw * T + 40, 210
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    tx = tex_rock(H, W, 5, 11) * .5
    # khăn trùm
    m = cv.poly([(cx - 88, base), (cx - 92, base - 60), (cx - 70, base - 130), (cx - 34, base - 176), (cx + 30, base - 180), (cx + 70, base - 136), (cx + 92, base - 60), (cx + 88, base)])
    cv.fill(m, P["stone"], cv.grad(cx - 90, 0, cx + 90, 0, 5.4, 2.0) + tx + ((y + np.abs(x - cx) * .3).astype(int) % 14 < 3) * -1.3)
    cv.fill(m & ((y + np.abs(x - cx) * .3).astype(int) % 28 < 8), P["roof2"], cv.grad(cx - 90, 0, cx + 90, 0, 5, 2.4) + tx * .5)
    f = cv.ell(cx, base - 84, 56, 80) & (y < base)
    cv.fill(f, P["stone"], cv.grad(cx - 56, base - 160, cx + 60, base, 6.6, 2.6) + tx * .8)
    cv.fill(cv.rect(cx - 58, base - 146, cx + 58, base - 132) & m, P["accent"], cv.grad(cx - 58, 0, cx + 58, 0, 6.8, 3.4))
    cv.fill(cv.ell(cx, base - 150, 9, 13), P["accent"], cv.ball(cx, base - 150, 9, 13, 2, 7))
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 25, base - 100, 15, 8), P["stone"], 1.6)
        cv.fill(cv.ell(cx + s * 25, base - 98, 12, 5), P["stone"], 4.2)
        cv.fill(cv.line([(cx + s * 8, base - 116), (cx + s * 42, base - 112)], 4), P["stone"], 2)
    cv.fill(cv.poly([(cx - 4, base - 108), (cx + 6, base - 108), (cx + 14, base - 64), (cx - 12, base - 64)]), P["stone"], cv.grad(cx - 12, 0, cx + 14, 0, 6.8, 2.2))
    cv.fill(cv.ell(cx, base - 40, 24, 8), P["stone"], 2.2)
    cv.fill(cv.ell(cx, base - 36, 20, 5), P["stone"], 5)
    cr = np.abs(noise(H, W, 46, 9, 2) - .5) < .014
    cv.fill(cr & (f | m), P["stone"], .6)
    cv.clear(cv.poly([(cx + 40, base - 190), (cx + 100, base - 190), (cx + 100, base - 120), (cx + 62, base - 148)]) & (noise(H, W, 14, 2) > .3))
    d = cv.ell(cx, base + 6, 104, 24) & (y < base + 1)
    cv.fill(d, P["ground"], 5.2 - (x - cx) / 100 + (noise(H, W, 12, 3) - .5) * 2)
    return finish(cv, P, cx, base, ("rect", fw * 15, 26), "stone")


def colossus_hand(P, fw, fh, seed, **o):
    cv = Cv(120, 110, seed)
    cx, base = 60, 102
    y, x = xy(cv)
    tx = tex_rock(110, 120, 4, 9) * .5
    cv.fill(cv.poly([(cx - 34, base), (cx - 30, base - 42), (cx + 26, base - 46), (cx + 34, base)]), P["stone"], cv.grad(cx - 34, 0, cx + 34, 0, 6, 2.2) + tx)
    for k, (dx, h) in enumerate(((-27, 70), (-9, 88), (9, 84), (25, 66))):
        m = cv.rect(cx + dx - 8, base - h + 8, cx + dx + 8, base - 36) | cv.ell(cx + dx, base - h + 8, 8, 9)
        cv.fill(m, P["stone"], 5.8 - (x - cx - dx) / 8 * 1.8 + tx * .7)
        cv.fill(cv.rect(cx + dx - 8, base - h + 26, cx + dx + 8, base - h + 27), P["stone"], 2)
    cv.fill(cv.ell(cx + 40, base - 26, 12, 16), P["stone"], cv.ball(cx + 40, base - 26, 12, 16, 1.4, 5.8))
    cv.fill(cv.rect(cx - 16, base - 60, cx - 2, base - 55), P["accent"], 5)
    cv.fill(cv.ell(cx, base + 4, 52, 12) & (y < base + 1), P["ground"], 5 + (noise(110, 120, 9, 3) - .5) * 2)
    return finish(cv, P, cx, base, (44, 10), "stone")


def caravan_wreck(P, fw, fh, seed, **o):
    """Xe hàng lật, bạt rách, thùng vỡ."""
    W, H = fw * T + 40, 110
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    b = cv.poly([(cx - fw * 13, base - 8), (cx + fw * 11, base - 26), (cx + fw * 12, base - 52), (cx - fw * 12, base - 34)])
    cv.fill(b, P["plank"], cv.grad(0, base - 52, 0, base, 5.6, 2.6) + tex_plank(H, W, 8, seed, False) * .8)
    for i in range(4):
        ax = cx - fw * 9 + i * fw * 6.2
        pts = [(ax, base - 36 - i * 3)] + [(ax + math.cos(t) * 18 + 10, base - 44 - i * 3 - math.sin(t) * 42) for t in np.linspace(math.pi, 0.2, 10)]
        cv.fill(cv.line(pts, 3), P["plank"], 4.4)
    cloth = cv.poly([(cx - fw * 9, base - 40), (cx - fw * 7, base - 88), (cx + fw * 4, base - 92), (cx + fw * 8, base - 52)]) & (noise(H, W, 14, seed, 2) > .40)
    cv.fill(cloth, P["plaster"], cv.grad(cx - 60, 0, cx + 60, 0, 5.8, 3) + (noise(H, W, 8, 2) - .5) * 1.6)
    for wx, wy, r0 in ((cx - fw * 9, base - 14, 17), (cx + fw * 10, base - 18, 16)):
        hoop(cv, wx, wy, r0, r0, P["plank"], 3.6, 4)
        for k in range(4):
            a = k * math.pi / 4 + .3
            cv.fill(cv.line([(wx - math.cos(a) * r0, wy - math.sin(a) * r0), (wx + math.cos(a) * r0, wy + math.sin(a) * r0)], 2), P["plank"], 4.4)
        cv.fill(cv.ell(wx, wy, 4), P["stone"], 4)
    for k, (dx, dy) in enumerate(((-6, -2), (14, 0), (30, -1))):
        c = KINDS["jar" if k % 2 else "crate"](P, 1, 1, seed + k).a
        cv.paste(c, int(cx + dx * fw / 4 - 8), int(base + dy - c.shape[0]))
    cv.fill(cv.ell(cx, base + 4, fw * 15, 9) & (y < base + 1), P["ground"], 5 + (noise(H, W, 10, 4) - .5) * 2)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14), "trunk")


def royal_kitchen_gate(P, fw, fh, seed, **o):
    """Cửa Bếp Vua: sảnh cột có ba ống khói và lửa lò bên trong."""
    c0, cx0, b0, _ = great_hall(P, fw, fh, seed, rf="stone", tall=30, glow="accent")
    s = finish(c0, P, cx0, b0, ("rect", fw * 16, 40), "stone")
    h, w = s.a.shape[:2]
    cv = Cv(w + 20, h + 70, seed)
    cx, base = 10 + s.ax, 70 + s.ay
    for dx, hh in ((-w * .30, 60), (w * .28, 70), (0, 52)):
        wall(cv, cx + dx - 14, 70 - hh + 30, cx + dx + 14, 70 + 90, P["stone"], 4, 12, 8, int(dx) + 300)
        cv.fill(cv.rect(cx + dx - 17, 70 - hh + 24, cx + dx + 17, 70 - hh + 31), P["stone"], 5.8)
        cv.fill(cv.ell(cx + dx, 70 - hh + 25, 12, 3), P["roof"], 1)
        for k in range(5):
            cv.fill(cv.ell(cx + dx + math.sin(k) * 5, 70 - hh + 18 - k * 8, 8 + k, 6 + k * .5) & (bayer(cv.h, cv.w) > -.2 + k * .06), P["plaster"], 3.4 - k * .3)
    cv.paste(s.a, 10, 70)
    for s2 in (-1, 1):
        for k in range(2):
            ux = cx + s2 * (fw * 10 + k * 26)
            j = KINDS["jar"](P, 1, 1, 3 + k).a
            cv.paste(j, int(ux - 8), int(base - j.shape[0]))
    return finish(cv, P, cx, base, ("rect", fw * 16, 40), "stone")


# ---------------------------------------------------------------- IV. Nghĩa Địa Tàu
def broken_mast(P, fw, fh, seed, **o):
    cv = Cv(150, 190, seed)
    cx, base = 75, 180
    lean = 18 if seed % 2 else -18
    cv.fill(cv.poly([(cx - 7, base), (cx + 7, base), (cx + lean + 4, base - 150), (cx + lean - 3, base - 156)]), P["plank"], cv.grad(cx - 10, 0, cx + 14, 0, 5.6, 2.2))
    yy = base - 112
    cv.fill(cv.line([(cx + lean * .7 - 54, yy + 8), (cx + lean * .7 + 50, yy - 6)], 6), P["plank"], 4.2)
    sail = cv.poly([(cx + lean * .7 - 48, yy + 10), (cx + lean * .7 + 36, yy - 2), (cx + 30, yy + 62), (cx - 10, yy + 40), (cx - 40, yy + 72)]) & (noise(190, 150, 16, seed, 2) > .34)
    y, x = xy(cv)
    cv.fill(sail, P["plaster"], 4.6 - (x - cx) / 60 + np.sin(x / 9) * .8)
    for s in (-1, 1):
        ropes(cv, [(cx + lean, base - 148), (cx + s * 56, base - 4)], P["trunk"], 1, 3.4)
    hoop(cv, cx + lean * .9, base - 136, 12, 6, P["plank"], 4, 4)
    for k in range(8):
        cv.fill(cv.ell(cx + lean * k / 9 + (k % 3 - 1) * 4, base - 10 - k * 14, 3, 2.4), P["leaf"], 4 + k % 3)
    rubble(cv, cx - 30, cx + 30, base + 1, P["plank"], seed, 7)
    return finish(cv, P, cx, base, (34, 8), "trunk")


def pearl_light(P, fw, fh, seed, **o):
    """Đèn Ngọc: ngọc trai khổng lồ trên bệ vỏ sò, sáng cả biển."""
    W, H = 190, 220
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    for k in range(3):
        box3(cv, cx - 62 + k * 12, cx + 62 - k * 12, base - k * 15, 14, 9, P["stone"], P["stone"], 4.4 + k * .3, tex_brick(H, W, 18, 14, k + 1) * .5)
    for s in (-1, 1):
        for k in range(3):
            m = cv.poly([(cx, base - 56), (cx + s * (26 + k * 18), base - 120 + k * 22), (cx + s * (42 + k * 14), base - 92 + k * 20), (cx + s * 12, base - 48)])
            cv.fill(m, P["blossom"] if "blossom" in P else P["leaf2"], 5.8 - k * .9 - (s > 0) * .8 + (x % 5 == 0) * -1)
    cv.fill(cv.ell(cx, base - 106, 44), P["plaster"], cv.ball(cx, base - 106, 46, None, 2.2, 8.4))
    sh = cv.ell(cx - 12, base - 122, 16, 12)
    cv.fill(sh, P["plaster"], 7)
    cv.fill(cv.ell(cx + 16, base - 84, 16, 9) & (bayer(H, W) > -.1), P["blossom"] if "blossom" in P else P["leaf2"], 6)
    for k in range(8):
        a = k * math.pi / 4
        cv.fill(cv.ell(cx + math.cos(a) * 60, base - 106 + math.sin(a) * 60, 2), P["plaster"], 7)
    return finish(cv, P, cx, base, ("rect", 62, 24), "stone")


def great_hull(P, fw, fh, seed, **o):
    """Thân tàu cả nghiêng trên đáy biển, mạn vỡ làm cửa vào."""
    W, H = fw * T + 80, 300
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 12
    y, x = xy(cv)
    hw = fw * 16
    u = (x - cx) / hw
    top = base - 136 - 46 * np.abs(u) ** 2.2 - 16 * u
    bot = base - 2 - np.clip(np.abs(u) - .62, 0, 1) * 150
    hull = (np.abs(u) < 1) & (y > top) & (y < bot)
    v = (y - top) / np.maximum(1, bot - top)
    strake = ((v * 8) % 1)
    pl = ((x + (np.floor(v * 8) * 37)) % 74) < 2
    cv.fill(hull, P["plank"], 5.2 - v * 2.4 - u * 1.0 + np.where(strake < .12, -1.8, np.where(strake < .24, .7, 0)) + pl * -1.4 + (noise(H, W, 10, 6, 2) - .5) * 1.8)
    moss = hull & (noise(H, W, 26, 9, 2) > .60) & (v > .3)
    cv.fill(moss, P["leaf"], 3.6 + (noise(H, W, 5, 3) - .5) * 3)
    rail = (np.abs(u) < 1) & (y > top - 10) & (y < top)
    cv.fill(rail & ((x % 18 < 4) | (y < top - 6)), P["plank"], 5.2)
    # lỗ châu mai và cửa sổ đuôi
    for k in range(9):
        px = cx - hw * .74 + k * hw * .185
        if abs(px - cx) < 70:
            continue
        py = float(np.interp(px, x[0], (base - 136 - 46 * np.abs(u[0]) ** 2.2 - 16 * u[0]) * .66 + (base - 2) * .34))
        cv.fill(cv.rect(px - 9, py - 8, px + 9, py + 8), P["trunk"], .3)
        cv.fill(cv.rect(px - 11, py - 11, px + 11, py - 8), P["plank"], 6)
    # cabin đuôi phía phải
    wall(cv, cx + hw * .52, base - 222, cx + hw * .92, base - 168, P["plank"], 4.4, 9, 8, 3, "plank")
    roof(cv, [(cx + hw * .50, base - 242), (cx + hw * .94, base - 250), (cx + hw * .97, base - 218), (cx + hw * .48, base - 214)], P["roof"], "slate", 5, 3, 4)
    for q in (.60, .72, .84):
        window(cv, cx + hw * q, base - 192, 14, 18, P, True)
    # cột buồm
    for px, h in ((cx - hw * .42, 130), (cx + hw * .12, 110)):
        cv.fill(cv.poly([(px - 7, base - 130), (px + 7, base - 130), (px + 14, base - 130 - h), (px + 7, base - 136 - h)]), P["plank"], cv.grad(px - 8, 0, px + 14, 0, 5.4, 2.4))
        cv.fill(cv.line([(px - 42, base - 100 - h * .6), (px + 56, base - 112 - h * .6)], 5), P["plank"], 4)
        sl = cv.poly([(px - 38, base - 98 - h * .6), (px + 48, base - 108 - h * .6), (px + 34, base - 60 - h * .5), (px - 24, base - 46 - h * .4)]) & (noise(H, W, 15, abs(int(px)), 2) > .42)
        cv.fill(sl, P["plaster"], 4.4 + np.sin(x / 8) * .9)
    cv.fill(cv.poly([(cx - hw * .99, base - 150), (cx - hw * 1.16, base - 214), (cx - hw * 1.12, base - 218), (cx - hw * .90, base - 158)]), P["plank"], 4.8)
    # cửa vỡ ở giữa
    hole = cv.poly([(cx - 46, base), (cx - 54, base - 40), (cx - 34, base - 60), (cx - 24, base - 92), (cx + 4, base - 84), (cx + 22, base - 98), (cx + 46, base - 62), (cx + 56, base - 30), (cx + 48, base)])
    cv.fill(hole, P["trunk"], cv.grad(0, base - 98, 0, base, .1, .6))
    for k in range(5):
        cv.fill(cv.line([(cx - 40 + k * 20, base - 92 + abs(k - 2) * 8), (cx - 38 + k * 19, base - 4)], 4), P["plank"], 1.2)
    glow = np.clip(1 - np.hypot((x - cx) / 44, (y - base + 14) / 60), 0, 1)
    cv.fill(hole & (glow + bayer(H, W) * .3 > .22), P["accent"], glow * 4.6 - .4 + bayer(H, W))
    for a, b in (((cx - 54, base - 40), (cx - 30, base - 52)), ((cx + 22, base - 98), (cx + 12, base - 72)), ((cx + 56, base - 30), (cx + 34, base - 36)), ((cx - 24, base - 92), (cx - 16, base - 66))):
        cv.fill(cv.line([a, b], 6), P["plank"], 4.8)
    for s in (-1, 1):
        lantern(cv, cx + s * 70, base - 60, P)
    rubble(cv, cx - hw * .9, cx + hw * .9, base + 4, P["stone"], 5, 22)
    r = random.Random(2)
    for _ in range(26):
        bx = cx + r.uniform(-hw * .9, hw * .9)
        if abs(bx - cx) > 64:
            hh = r.uniform(14, 38)
            cv.fill(cv.line([(bx, base), (bx + r.uniform(-6, 6), base - hh * .5), (bx + r.uniform(-4, 4), base - hh)], 3), P[r.choice(["leaf", "leaf2", "leaf3"])], r.uniform(3, 5.6))
    return finish(cv, P, cx, base, ("rect", hw, 44), "trunk")


# ---------------------------------------------------------------- V. Đồng Tro
def armory_gate(P, fw, fh, seed, **o):
    """Cửa Kho Giáp: hai tượng giáp rỗng canh cổng sắt trong vách đá đen."""
    W, H = fw * T + 50, 270
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    half = fw * 16
    cl = cv.poly([(cx - half, base), (cx - half + 6, base - 120), (cx - half + 46, base - 188), (cx - 60, base - 226), (cx + 50, base - 232), (cx + half - 40, base - 192), (cx + half - 6, base - 116), (cx + half, base)])
    cv.fill(cl, P["cliff"], cv.grad(cx - half, 0, cx + half, 0, 4.6, 1.8) + tex_rock(H, W, 4, 15) * .8)
    wall(cv, cx - 82, base - 168, cx + 82, base, P["stone"], 3.6, 26, 16, 3)
    for s in (-1, 1):
        column(cv, cx + s * 66, base - 160, base - 4, 24, P["stone"], 4)
    cv.fill(cv.rect(cx - 90, base - 178, cx + 90, base - 164), P["stone"], cv.grad(cx - 90, 0, cx + 90, 0, 6, 3))
    for q in range(-84, 90, 14):
        cv.fill(cv.ell(cx + q, base - 171, 2.4), P["accent"], 5)
    d = cv.rect(cx - 42, base - 92, cx + 42, base) | cv.ell(cx, base - 92, 42, 36)
    cv.fill(shift(d, -6, 0) | shift(d, 0, 6) | shift(d, 0, -6), P["stone"], 5.4)
    cv.fill(d, P["cliff"], .2)
    cv.fill(d & (y > base - 70), P["water"], cv.grad(0, base - 70, 0, base, 0, 3.6))
    for q in range(-36, 40, 12):
        cv.fill(cv.rect(cx + q - 2, base - 124, cx + q + 2, base - 46) & d, P["stone"], cv.grad(cx + q - 2, 0, cx + q + 2, 0, 4.4, 1.4))
    cv.fill(cv.rect(cx - 42, base - 74, cx + 42, base - 68) & d, P["stone"], 2.6)
    for q in range(-36, 40, 12):
        cv.fill(cv.poly([(cx + q - 3, base - 46), (cx + q + 3, base - 46), (cx + q, base - 38)]), P["stone"], 4)
    # khiên lớn trên cổng
    sh = cv.poly([(cx - 26, base - 222), (cx + 26, base - 222), (cx + 24, base - 190), (cx, base - 164), (cx - 24, base - 190)])
    cv.fill(sh, P["roof"], cv.grad(cx - 26, 0, cx + 26, 0, 6, 2.6))
    cv.fill(cv.poly([(cx, base - 216), (cx + 13, base - 196), (cx, base - 174), (cx - 13, base - 196)]), P["accent"], 4.6)
    cv.fill(cv.poly([(cx, base - 208), (cx + 7, base - 194), (cx, base - 182), (cx - 7, base - 194)]), P["water"], 6.4)
    crk = np.abs(noise(H, W, 40, 8, 2) - .5) < .012
    cv.fill(crk & cl & (np.abs(x - cx) > 92), P["water"], 4.5)
    for s in (-1, 1):   # tượng giáp
        a = hollow_armor(P, 1, 1, 3 if s < 0 else 4).a
        a = np.repeat(np.repeat(a, 2, 0), 2, 1)
        cv.paste(a, int(cx + s * 116 - a.shape[1] / 2), base - a.shape[0])
        cv.fill(cv.ell(cx + s * 82, base - 108, 9, 6), P["stone"], 3)
        for k, (rr, t) in enumerate(((10, 3), (7, 5), (4, 7))):
            cv.fill(cv.ell(cx + s * 82, base - 114 - k * 3, rr, rr * 1.3), P["water"], t)
    return finish(cv, P, cx, base, ("rect", half, 40), "cliff")


def hollow_armor(P, fw, fh, seed, **o):
    """Bộ giáp rỗng đứng gác, khe mũ có đốm lửa."""
    cv = Cv(60, 84, seed)
    cx, base = 30, 76
    S = P["stone"]
    cv.fill(cv.rect(cx - 13, base - 6, cx + 13, base), S, cv.grad(cx - 13, 0, cx + 13, 0, 4, 1.6))
    for s in (-1, 1):
        cv.fill(cv.rect(cx + s * 6 - 4, base - 26, cx + s * 6 + 4, base - 5), S, 5.2 - s * 1.2)
        cv.fill(cv.ell(cx + s * 6, base - 18, 5, 4), S, 6 - s)
    cv.fill(cv.poly([(cx - 12, base - 46), (cx + 12, base - 46), (cx + 9, base - 22), (cx - 9, base - 22)]), S, cv.grad(cx - 12, 0, cx + 12, 0, 6.8, 2.2))
    cv.fill(cv.rect(cx - 1, base - 46, cx, base - 24), S, 2)
    cv.fill(cv.rect(cx - 10, base - 27, cx + 10, base - 24), P["accent"], 4)
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 14, base - 45, 7, 6), S, cv.ball(cx + s * 14, base - 45, 7, 6, 1.6, 6.8) - (s > 0))
        cv.fill(cv.rect(cx + s * 15 - 3, base - 42, cx + s * 15 + 3, base - 25), S, 4.6 - s)
    cv.fill(cv.ell(cx, base - 56, 8, 10) | cv.rect(cx - 8, base - 56, cx + 8, base - 48), S, cv.grad(cx - 8, 0, cx + 8, 0, 6.8, 2))
    cv.fill(cv.rect(cx - 6, base - 57, cx + 6, base - 54), P["cliff"], 0)
    for s in (-1, 1):
        cv.fill(cv.rect(cx + s * 3 - 1, base - 56, cx + s * 3 + 1, base - 55), P["water"] if o.get("theme") == "volcano" else P["accent"], 6.5)
    cv.fill(cv.poly([(cx - 1, base - 66), (cx + 1, base - 66), (cx + 6, base - 76), (cx - 2, base - 72)]), P["roof"], 4.6)
    if seed % 3 == 0:
        cv.fill(cv.rect(cx + 17, base - 64, cx + 18, base), P["plank"], 4)
        cv.fill(cv.poly([(cx + 14, base - 62), (cx + 21, base - 62), (cx + 17, base - 74)]), S, 6)
    elif seed % 3 == 1:
        m = cv.poly([(cx - 22, base - 34), (cx - 8, base - 34), (cx - 9, base - 18), (cx - 15, base - 10), (cx - 21, base - 18)])
        cv.fill(m, P["roof"], cv.grad(cx - 22, 0, cx - 8, 0, 6, 3))
        cv.fill(cv.ell(cx - 15, base - 25, 3), P["accent"], 6)
    else:
        cv.fill(cv.rect(cx - 1, base - 40, cx + 1, base), S, 6.4)
        cv.fill(cv.rect(cx - 7, base - 38, cx + 7, base - 36), P["accent"], 4)
    return finish(cv, P, cx, base, (15, 5), "cliff")


def mine_crane(P, fw, fh, seed, **o):
    """Cần trục gỗ ở mép mỏ."""
    W, H = 200, 190
    cv = Cv(W, H, seed)
    cx, base = 84, H - 10
    box3(cv, cx - 44, cx + 44, base, 14, 18, P["plank"], P["plank"], 3.8, tex_plank(H, W, 9, 3) * .6)
    for s in (-1, 1):
        cv.fill(cv.line([(cx + s * 30, base - 20), (cx + 4, base - 120)], 8), P["plank"], 4.4 - s)
    for k in range(3):
        w = 24 - k * 7
        cv.fill(cv.line([(cx - w, base - 44 - k * 28), (cx + w + 4, base - 44 - k * 28)], 4), P["plank"], 3.4)
    cv.fill(cv.line([(cx - 50, base - 86), (cx + 100, base - 150)], 9), P["plank"], 4.6)
    cv.fill(cv.line([(cx - 50, base - 89), (cx + 100, base - 153)], 2), P["plank"], 6.4)
    ropes(cv, [(cx + 4, base - 122), (cx + 98, base - 152)], P["plaster"], 2, 3)
    ropes(cv, [(cx + 96, base - 148), (cx + 96, base - 66)], P["plaster"], 2, 4)
    ropes(cv, [(cx - 48, base - 86), (cx - 46, base - 22)], P["plaster"], 2, 3)
    cv.fill(cv.rect(cx - 62, base - 70, cx - 34, base - 46), P["stone"], cv.grad(cx - 62, 0, cx - 34, 0, 5, 2) + tex_brick(H, W, 10, 8, 1) * .6)
    cv.fill(cv.poly([(cx + 80, base - 64), (cx + 112, base - 64), (cx + 107, base - 38), (cx + 85, base - 38)]), P["plank"], 4 + tex_plank(H, W, 6, 2) * .6)
    for k in range(5):
        cv.fill(cv.ell(cx + 86 + k * 5, base - 66 - (k % 2) * 3, 4), P["water"] if k == 2 else P["cliff"], 4.6)
    hoop(cv, cx - 4, base - 34, 13, 13, P["plank"], 4.4, 4)
    cv.fill(cv.ell(cx - 4, base - 34, 5), P["stone"], 4.4)
    return finish(cv, P, cx, base, ("rect", 46, 16), "trunk")


def burnt_house(P, fw, fh, seed, **o):
    """Nhà cháy: tường đen, kèo mái trơ, than hồng."""
    bw = fw * T - 4
    W, H = bw + 40, 150
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1 = cx - bw / 2 + 2, cx + bw / 2 - 2
    y, x = xy(cv)
    edge = base - 62 + (noise(H, W, 16, seed, 2) - .5) * 64 + np.abs(x - cx) * -.14
    cv.fill(cv.rect(x0, base - 74, x1, base) & (y > edge - 18), P["cliff"], cv.grad(0, base - 74, 0, base, .6, 1.6))
    cut = (y > edge)
    wall(cv, x0, base - 70, x1, base, P["plaster"], 2.6, 12, 8, seed, "soft", cut=cut)
    wall(cv, x0, base - 14, x1, base, P["stone"], 3.6, 13, 7, seed + 1)
    soot = noise(H, W, 20, seed + 4, 2)
    cv.fill(cv.rect(x0, base - 70, x1, base - 14) & cut & (soot > .46), P["cliff"], 1.4 + soot)
    for q in np.linspace(x0, x1 - 5, 4):
        hh = random.Random(int(q) + seed).randint(50, 92)
        cv.fill(cv.rect(q, base - hh, q + 5, base - 12), P["trunk"], cv.grad(q, 0, q + 5, 0, 2.8, .6))
    for k in range(3):
        a = x0 + bw * (k + .4) / 3
        cv.fill(cv.line([(a - 24, base - 62), (a + 6, base - 100 - k * 5)], 5), P["trunk"], 2.0)
        if (k + seed) % 2:
            cv.fill(cv.line([(a + 6, base - 100 - k * 5), (a + 34, base - 60)], 5), P["trunk"], 1.4)
    cv.fill(cv.rect(cx - 10, base - 32, cx + 8, base), P["cliff"], 0)
    for q in (.2, .8):
        wx = x0 + bw * q
        cv.fill(cv.rect(wx - 7, base - 44, wx + 7, base - 28), P["cliff"], 0)
        cv.fill(cv.rect(wx - 9, base - 27, wx + 9, base - 25), P["stone"], 4)
    chx = cx + bw * (.3 if seed % 2 else -.32)
    wall(cv, chx - 9, base - 112, chx + 9, base - 40, P["stone"], 3.8, 9, 6, seed)
    r = random.Random(seed)
    for _ in range(16):
        ex, ey = r.uniform(x0, x1), base - r.uniform(0, 8)
        cv.fill(cv.ell(ex, ey, r.uniform(2, 5), 2.6), P["cliff"], 1.2)
        if r.random() < .5:
            cv.fill(cv.rect(ex, ey - 1, ex + 1, ey), P["water"], 6)
    cv.fill(cv.line([(x0 - 4, base - 2), (x0 + 38, base - 24)], 6), P["trunk"], 1.8)
    return finish(cv, P, cx, base, ("rect", bw / 2, 18), "cliff")


def burnt_mill(P, fw, fh, seed, **o):
    s = broken_mill(P, fw, fh, seed)
    a = s.a.copy()
    m = a[..., 3] > 0
    h, w = m.shape
    n = noise(h, w, 24, 5, 2)
    dark = m & (n > .42)
    a[dark, :3] = (a[dark, :3].astype(float) * .5).astype(np.uint8) & 0xF8
    return type(s)(a, s.ax, s.ay, s.shadow)


def ore_cart(P, fw, fh, seed, **o):
    cv = Cv(80, 60, seed)
    cx, base = 40, 52
    cv.fill(cv.rect(cx - 36, base - 3, cx + 36, base - 1), P["stone"], 5)
    cv.fill(cv.poly([(cx - 28, base - 34), (cx + 28, base - 34), (cx + 22, base - 8), (cx - 22, base - 8)]), P["stone"], cv.grad(cx - 28, 0, cx + 28, 0, 5, 2) + tex_plank(60, 80, 9, 2) * .5)
    cv.fill(cv.rect(cx - 30, base - 37, cx + 30, base - 33), P["stone"], 6)
    for k in range(7):
        c = ("water", "cliff", "cliff", "accent")[(k + seed) % 4]
        cv.fill(cv.ell(cx - 22 + k * 7, base - 38 - (k % 3) * 3, 5, 4), P[c], cv.ball(cx - 22 + k * 7, base - 38, 5, 5, 2, 6.4))
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 15, base - 6, 6), P["cliff"], 1.4)
        cv.fill(cv.ell(cx + s * 15, base - 6, 3), P["stone"], 5)
    return finish(cv, P, cx, base, (32, 6), "cliff")


# ---------------------------------------------------------------- VI. Dốc Đom Đóm
def firefly_tree(P, fw, fh, seed, **o):
    """Cây đom đóm khổng lồ, cửa nhà ngủ nằm giữa hai rễ lớn."""
    W, H = 640, 500
    cv = Cv(W, H, 9)
    cx, base = W // 2, H - 14
    y, x = xy(cv)
    top = base - 214
    k = np.clip((y - top) / (base - top), 0, 1)
    c = cx + np.sin(k * 3.4) * 8
    half = np.minimum(62 + 10 * np.sin(k * 5) + np.clip(k - .6, 0, 1) ** 1.5 * 420, 168)
    m = (np.abs(x - c) < half + noise(H, W, 16, 3) * 7) & (y > top) & (y < base - 4 + np.sin(x / 11.0) * 6)
    u = (x - c) / half
    bark = np.sin((x - c) / (4.2 + k * 2.2) + noise(H, W, 30, 5) * 10)
    cv.fill(m, P["trunk"], 3.8 - u * 2.4 + bark * 1.1 + (noise(H, W, 9, 7) - .5) * 1.6)
    for s in (-1, 1):
        for ln, w in ((1.0, 22), (.62, 18), (.3, 13)):
            root(cv, [(cx + s * 60, base - 84), (cx + s * (60 + 70 * ln), base - 44), (cx + s * (70 + 120 * ln), base - 8 - (1 - ln) * 4)], w, 5, P, 1.0, 5.6 - (s > 0) * .6)
        for w, t in ((34, 1.8), (24, 3.4), (9, 5)):
            cv.fill(cv.line([(cx, top + 90), (cx + s * 90, top + 20), (cx + s * 170, top - 40)], w), P["trunk"], t - (s > 0) * .8)
    # cửa tròn có bậc, rèm, đèn
    cv.fill(cv.ell(cx, base - 56, 46, 58) & (y < base), P["trunk"], cv.grad(cx - 46, 0, cx + 46, 0, 6, 2.4))
    hole = cv.ell(cx, base - 50, 35, 47) & (y < base)
    cv.fill(hole, P["trunk"], .2)
    cv.fill(hole & (y > base - 70), P["accent"], cv.grad(0, base - 70, 0, base, 0, 4.2))
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 35, base - 88), (cx + s * 8, base - 92), (cx + s * 26, base - 50), (cx + s * 33, base - 14)]) & hole, P["blossom"], 4.4 - (x - cx) / 40)
        for q, yy in ((58, 70), (84, 48)):
            lantern(cv, cx + s * q, base - yy, P)
    for wx, wy in ((cx - 66, base - 140), (cx + 58, base - 154), (cx - 18, base - 186), (cx + 26, base - 122)):
        window(cv, wx, wy, 14, 18, P, True)
        cv.fill(cv.rect(wx - 12, wy + 12, wx + 12, wy + 16), P["plank"], 4)
        for q in range(-9, 12, 5):
            cv.fill(cv.ell(wx + q, wy + 10, 3), P["leaf3"], 5)
    L = Leaf(cv, 33, 4.0, 13, 6)
    r = random.Random(8)
    cy = top - 40
    L.blob(cx, cy, 262, 136, .2, 3.8, .35)
    bl = []
    for _ in range(46):
        a, d = r.uniform(0, 6.283), math.sqrt(r.random())
        bl.append((cx + math.cos(a) * d * 226, cy + math.sin(a) * d * 100, r.uniform(38, 62)))
    for bx, by, br in sorted(bl, key=lambda b: b[1]):
        kk = (by - cy) / 130
        L.blob(bx, by, br, br * .78, .8 - kk * .5, 6.6 - kk * 1.9 - (bx - cx) / 240 * 1.1, .45, 1.6)
    L.paint(P["leaf"])
    sel = np.nonzero(L.m)
    for _ in range(300):
        i = r.randrange(len(sel[0]))
        px, py = sel[1][i], sel[0][i]
        cv.fill(cv.ell(px, py, 2.4), P["accent"], 4)
        cv.color(cv.rect(px, py, px + 1, py + 1), (250, 255, 170))
    for dx, ln in ((-200, 60), (-150, 44), (-104, 34), (110, 40), (156, 56), (204, 48), (-30, 24), (60, 26)):
        yy = cy + 96 - abs(dx) * .24
        for j in range(ln):
            xx = cx + dx + math.sin(j / 6 + dx) * 2
            cv.fill(cv.rect(xx, yy + j, xx + 1, yy + j), P["leaf2"], 4.6 - j / ln * 2)
            if j % 9 == 0:
                cv.fill(cv.ell(xx, yy + j, 2.4), P["accent"], 5.4)
    cv.outline(tuple(P["leaf"][0]), sel=tuple(P["leaf"][1]))
    return done(cv, cx, base, (190, 40))


def root_house(P, fw, fh, seed, **o):
    """Nhà nhỏ dưới gốc cây, mái là tán lá."""
    W, H = fw * T + 50, 150
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    hw = fw * 14
    m = (cv.ell(cx, base - 34, hw, 46)) & (y < base)
    cv.fill(m, P["plaster"], cv.grad(cx - hw, 0, cx + hw, 0, 5.6, 2.8) + (noise(H, W, 9, seed, 2) - .5) * 1.8)
    for s in (-1, 1):
        root(cv, [(cx + s * hw * .6, base - 66), (cx + s * hw * .98, base - 34), (cx + s * (hw + 12), base - 2)], 9, 4, P)
    door(cv, cx + (12 if seed % 2 else -12), base, 18, 28, P)
    window(cv, cx - (24 if seed % 2 else -24), base - 24, 13, 13, P, True)
    L = Leaf(cv, seed, 4, 11, 6)
    r = random.Random(seed)
    for i in range(9):
        a = i / 8
        L.blob(cx - hw + a * 2 * hw, base - 64 - math.sin(a * math.pi) * 26, r.uniform(20, 28), r.uniform(15, 20), .8, 6.6 - a * 1.4, .4, 1.4)
    L.paint(P[("leaf", "leaf2", "leaf3", "blossom")[seed % 4]])
    sel = np.nonzero(L.m)
    for _ in range(18):
        i = r.randrange(len(sel[0]))
        cv.color(cv.ell(sel[1][i], sel[0][i], 1.4), P["flowers"][r.randrange(len(P["flowers"]))])
    chx = cx - hw * .3
    wall(cv, chx - 5, base - 112, chx + 5, base - 88, P["stone"], 4, 6, 5, seed)
    lantern(cv, cx + (30 if seed % 2 else -30), base - 30, P)
    return finish(cv, P, cx, base, ("rect", hw, 20), "trunk")


def gazebo(P, fw, fh, seed, **o):
    cv = Cv(150, 160, seed)
    cx, base = 75, 150
    y, x = xy(cv)
    cv.fill(cv.ell(cx, base - 14, 52, 16), P["stone"], cv.ball(cx, base - 14, 52, 16, 3, 6.4))
    for dx in (-44, -22, 22, 44):
        column(cv, cx + dx, base - 86, base - 10 + abs(dx) * -.12, 8, P["plaster"], 2)
    for a in (-33, 0, 33):
        cv.fill(cv.ell(cx + a, base - 82, 14, 9) & (y < base - 80), P["plaster"], 3.4)
    rf = cv.poly([(cx - 60, base - 84), (cx - 34, base - 112), (cx, base - 136), (cx + 34, base - 112), (cx + 60, base - 84)])
    cv.fill(rf, P["roof2"], 5.2 - (x - cx) / 60 * 1.8 + tex_shingle(160, 150, 9, 7, 2) * .8)
    cv.fill(cv.rect(cx - 62, base - 86, cx + 62, base - 81), P["plaster"], 5.4)
    cv.fill(cv.ell(cx, base - 139, 5), P["accent"], 6)
    for dx in (-30, 0, 30):
        lantern(cv, cx + dx, base - 70, P)
    for dx in range(-56, 60, 9):
        cv.fill(cv.ell(cx + dx, base - 78 + abs(math.sin(dx)) * 5, 4, 3), P["leaf2"], 4 + dx % 3)
    return finish(cv, P, cx, base, (54, 14), "trunk")


def swing_tree(P, fw, fh, seed, **o):
    """Cây có xích đu treo đèn."""
    cv = Cv(190, 200, seed)
    cx, base = 80, 190
    cv.fill(cv.poly([(cx - 16, base), (cx + 14, base), (cx + 10, base - 100), (cx - 10, base - 100)]), P["trunk"], cv.grad(cx - 16, 0, cx + 16, 0, 5.4, 1.8) + np.sin(xy(cv)[1] / 2.5) * .7)
    for w, t in ((14, 2), (8, 4.2)):
        cv.fill(cv.line([(cx, base - 92), (cx + 40, base - 116), (cx + 84, base - 118)], w), P["trunk"], t)
    for s in (-1, 1):
        root(cv, [(cx + s * 8, base - 20), (cx + s * 26, base - 4)], 8, 3, P)
    L = Leaf(cv, seed, 4, 12, 6)
    for bx, by, br in ((cx, base - 136, 52), (cx - 34, base - 118, 34), (cx + 46, base - 134, 38), (cx + 80, base - 126, 24), (cx - 10, base - 160, 34), (cx + 28, base - 160, 30)):
        L.blob(bx, by, br, br * .78, .8, 6.6, .4, 1.5)
    L.paint(P["leaf3" if seed % 2 else "blossom"])
    for dx in (56, 78):
        ropes(cv, [(cx + dx, base - 112), (cx + dx, base - 26)], P["plaster"], 1, 4.4)
    cv.fill(cv.rect(cx + 52, base - 28, cx + 82, base - 24), P["plank"], 5)
    for dx, dy in ((-30, 92), (20, 96), (44, 100)):
        lantern(cv, cx + dx, base - dy, P)
    return finish(cv, P, cx, base, (34, 8), "trunk")


def stone_lantern(P, fw, fh, seed, **o):
    cv = Cv(50, 76, seed)
    cx, base = 25, 68
    S = P["stone"]
    cv.fill(cv.rect(cx - 11, base - 6, cx + 11, base), S, cv.grad(cx - 11, 0, cx + 11, 0, 5.4, 2.4))
    cv.fill(cv.rect(cx - 5, base - 28, cx + 5, base - 6), S, cv.grad(cx - 5, 0, cx + 5, 0, 5.6, 2.2))
    cv.fill(cv.rect(cx - 11, base - 32, cx + 11, base - 27), S, 5)
    cv.fill(cv.rect(cx - 9, base - 46, cx + 9, base - 32), S, 3)
    cv.fill(cv.rect(cx - 6, base - 45, cx + 6, base - 33), P["accent"], cv.grad(0, base - 45, 0, base - 33, 7.4, 4.6))
    cv.fill(cv.rect(cx, base - 45, cx, base - 33), S, 2)
    cv.fill(cv.poly([(cx - 16, base - 45), (cx + 16, base - 45), (cx + 5, base - 56), (cx - 5, base - 56)]), S, cv.grad(cx - 16, 0, cx + 16, 0, 6.2, 2.6))
    cv.fill(cv.ell(cx, base - 58, 4), S, cv.ball(cx, base - 58, 4, None, 2, 7))
    weather(cv, P, seed, "leaf3" if "leaf3" in P else "leaf", .72)
    return finish(cv, P, cx, base, (13, 4))


# ---------------------------------------------------------------- VII. Dốc Tiếng Vọng
def bell_spire(P, fw, fh, seed, **o):
    """Tháp Chuông Băng: thân tháp băng, vòm treo chuông vàng, cửa sáng."""
    W, H = fw * T + 60, 300
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    S = P["stone"]
    for dx, h, w in ((-116, 110, 24), (118, 120, 24), (-92, 170, 28), (94, 180, 28)):
        s = shard(P, int(dx) + 200, w, h, "ice", 3).a
        cv.paste(s, int(cx + dx - s.shape[1] / 2), base - s.shape[0])
    wall(cv, cx - 92, base - 120, cx + 92, base, S, 4.6, 22, 12, 2)
    for dx in (-84, -46, 46, 84):
        column(cv, cx + dx, base - 116, base - 2, 14, P["plaster"], 3)
    cv.fill(cv.rect(cx - 100, base - 130, cx + 100, base - 116), S, cv.grad(cx - 100, 0, cx + 100, 0, 6.8, 3.4))
    # gác chuông hở
    cv.fill(cv.rect(cx - 58, base - 134, cx + 58, base - 120), S, cv.grad(cx - 58, 0, cx + 58, 0, 6.8, 3.4))
    for dx in (-48, 48):
        column(cv, cx + dx, base - 202, base - 132, 13, P["plaster"], 3)
    cv.fill(cv.rect(cx - 42, base - 202, cx + 42, base - 134), P["void"], cv.grad(0, base - 202, 0, base - 134, 1, 4.4))
    bell = cv.poly([(cx - 9, base - 194), (cx + 9, base - 194), (cx + 18, base - 162), (cx + 28, base - 146), (cx - 28, base - 146), (cx - 18, base - 162)])
    cv.fill(bell, P["accent"], cv.grad(cx - 28, 0, cx + 28, 0, 7.2, 2.6))
    cv.fill(cv.rect(cx - 30, base - 148, cx + 30, base - 143), P["accent"], 4.4)
    cv.fill(cv.ell(cx, base - 139, 5), P["accent"], 3)
    rf = cv.poly([(cx - 66, base - 200), (cx + 66, base - 200), (cx + 4, base - 276), (cx - 4, base - 276)])
    cv.fill(rf, P["roof"], 5.4 - (x - cx) / 66 * 2 + tex_shingle(H, W, 10, 8, 3) * .9)
    cv.fill(cv.rect(cx - 68, base - 204, cx + 68, base - 197), P["accent"], cv.grad(cx - 68, 0, cx + 68, 0, 6.6, 3))
    cv.fill(cv.ell(cx, base - 277, 6), P["accent"], cv.ball(cx, base - 277, 6, None, 2, 7))
    d = cv.rect(cx - 28, base - 62, cx + 28, base) | cv.ell(cx, base - 62, 28, 28)
    cv.fill(shift(d, -5, 0) | shift(d, 0, 5) | shift(d, 0, -5), P["plaster"], 6)
    cv.fill(d, P["void"], cv.grad(0, base - 90, 0, base, .4, 4.6))
    cv.fill(d & (np.abs(x - cx) < 12 - (base - y) * .1), P["accent"], 5)
    for s in (-1, 1):
        sh = shard(P, 30 + s, 18, 70, "ice", 3).a
        cv.paste(sh, int(cx + s * 112 - sh.shape[1] / 2), base - sh.shape[0] + 2)
    r = random.Random(6)
    for q in range(-96, 98, 7):
        ln = r.randint(4, 16)
        cv.fill(cv.poly([(cx + q, base - 117), (cx + q + 5, base - 117), (cx + q + 2, base - 117 + ln)]), P["ice"], 6)
    return finish(cv, P, cx, base, ("rect", fw * 15, 40), "stone")


def observatory(P, fw, fh, seed, **o):
    """Đài thiên văn cũ: mái vòm hé, ống nhòm lớn."""
    W, H = fw * T + 40, 230
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    hw = fw * 13
    wall(cv, cx - hw, base - 78, cx + hw, base, P["stone"], 4.5, 20, 11, 3)
    for dx in np.linspace(-hw + 12, hw - 12, 6):
        if abs(dx) > 24:
            column(cv, cx + dx, base - 74, base - 2, 11, P["plaster"], 3)
    cv.fill(cv.rect(cx - hw - 6, base - 90, cx + hw + 6, base - 76), P["stone"], cv.grad(cx - hw, 0, cx + hw, 0, 6.6, 3.2))
    dome = cv.ell(cx, base - 88, hw - 10, 92) & (y < base - 88)
    ribs = np.abs(((np.arccos(np.clip((x - cx) / (hw - 10), -1, 1)) * 9 / math.pi) % 1) - .5) > .43
    cv.fill(dome, P["roof2"], cv.grad(cx - hw, base - 180, cx + hw, base - 88, 6.6, 2.2) + ribs * 1.2)
    slit = cv.poly([(cx + 2, base - 182), (cx + 34, base - 174), (cx + 46, base - 90), (cx + 4, base - 90)]) & dome
    cv.fill(slit, P["void"], cv.grad(0, base - 180, 0, base - 90, .4, 3.6))
    for _ in range(9):
        cv.color(cv.rect(cx + 10 + _ * 3, base - 160 + (_ * 37) % 60, cx + 10 + _ * 3, base - 160 + (_ * 37) % 60), (220, 240, 255))
    cv.fill(cv.line([(cx + 14, base - 106), (cx + 66, base - 190)], 18), P["accent"], 3)
    cv.fill(cv.line([(cx + 11, base - 108), (cx + 62, base - 192)], 8), P["accent"], 5.4)
    cv.fill(cv.line([(cx + 60, base - 182), (cx + 70, base - 198)], 24), P["accent"], 4.4)
    cv.fill(cv.ell(cx + 70, base - 198, 8, 8), P["water"], 6.4)
    door(cv, cx - 4, base, 30, 46, P)
    for dx in (-58, 58):
        window(cv, cx + dx, base - 40, 14, 22, P, True)
    return finish(cv, P, cx, base, ("rect", hw, 32))


def wind_harp(P, fw, fh, seed, **o):
    """Đàn gió: khung đá cong căng dây bạc."""
    W, H = fw * T + 20, 150
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    hw = fw * 13
    for s in (-1, 1):
        pts = [(cx + s * hw, base), (cx + s * (hw + 4), base - 60), (cx + s * (hw - 12), base - 116), (cx, base - 132)]
        for i in range(60):
            f = i / 59
            q = np.array(pts, float)
            p = ((1 - f) ** 3) * q[0] + 3 * f * (1 - f) ** 2 * q[1] + 3 * f * f * (1 - f) * q[2] + f ** 3 * q[3]
            rr = 8 - 3 * f
            cv.fill(cv.ell(p[0], p[1], rr), P["plaster"], cv.ball(p[0], p[1], rr + 1, None, 1.6, 6.8) - (s > 0) * .5)
        box3(cv, cx + s * hw - 14, cx + s * hw + 14, base, 12, 6, P["stone"])
    for k in range(9):
        dx = -hw + 16 + k * (hw * 2 - 32) / 8
        ty = base - 124 + (abs(dx) / hw) ** 2 * 40
        cv.fill(cv.line([(cx + dx, ty), (cx + dx, base - 8)], 1), P["accent" if k % 2 else "ice"], 6.4)
        cv.fill(cv.ell(cx + dx, base - 10, 2.4), P["accent"], 5)
    cv.fill(cv.rect(cx - hw, base - 10, cx + hw, base - 5), P["stone"], 5)
    return finish(cv, P, cx, base, ("rect", hw, 10))


def star_crater(P, fw, fh, seed, **o):
    """Hố sao rơi: vành đá và lõi sao sáng."""
    W, H = fw * T + 30, 110
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    r = random.Random(4)
    for k in range(16):
        a = math.pi * 2 * k / 16
        bx, by = cx + math.cos(a) * fw * 13, base - 20 + math.sin(a) * 18
        s = r.uniform(9, 15)
        cv.fill(cv.ell(bx, by - s * .4, s, s * .8), P["cliff"], cv.ball(bx, by - s * .4, s, s, 1, 6))
    cv.fill(cv.ell(cx, base - 22, fw * 11, 15), P["void"], cv.ball(cx, base - 22, fw * 11, 15, 1, 5))
    for k, (dx, h) in enumerate(((-18, 34), (14, 44), (0, 60), (-34, 22), (32, 26))):
        s = shard(P, 70 + k, 10 + h // 8, h, ("leaf2", "leaf3", "blossom")[k % 3], 3).a
        cv.paste(s, int(cx + dx - s.shape[1] / 2), base - 18 - s.shape[0])
    for k in range(18):
        cv.color(cv.rect(cx - 60 + (k * 47) % 120, base - 70 + (k * 31) % 60, cx - 60 + (k * 47) % 120, base - 70 + (k * 31) % 60), (255, 255, 255))
    return finish(cv, P, cx, base, ("rect", fw * 13, 16))


def echo_pillar(P, fw, fh, seed, **o):
    """Trụ vọng: cột đá có vòng khắc sáng, cao thấp khác nhau."""
    h = 36 + (seed * 17) % 46
    cv = Cv(50, 110, seed)
    cx, base = 25, 102
    m = cv.poly([(cx - 10, base), (cx + 10, base), (cx + 8, base - h), (cx + 2, base - h - 8), (cx - 8, base - h + 2)])
    cv.fill(m, P["stone"], cv.grad(cx - 10, 0, cx + 10, 0, 6.2, 2.2) + (noise(110, 50, 6, seed, 2) - .5) * 1.8)
    for k in range(2 + seed % 2):
        yy = base - 12 - k * 14
        cv.fill(cv.rect(cx - 10, yy, cx + 10, yy + 2) & m, P["accent"], 6.2)
        cv.fill(cv.rect(cx - 10, yy + 3, cx + 10, yy + 3) & m, P["stone"], 1)
    cv.fill(cv.ell(cx, base - h - 2, 5, 3), P["ground"], 6.6)
    rubble(cv, cx - 14, cx + 14, base + 1, P["stone"], seed, 3)
    return finish(cv, P, cx, base, (12, 4))


SITES = {k: v for k, v in globals().items() if callable(v) and k in (
    "great_mill broken_mill root_barrow barn sluice haystack ice_cave_gate relay_post stable_shed mammoth_bones frozen_fall rope_pylon market_stall market_well colossus_head "
    "colossus_hand caravan_wreck royal_kitchen_gate broken_mast pearl_light great_hull armory_gate hollow_armor mine_crane burnt_house burnt_mill ore_cart firefly_tree root_house gazebo "
    "swing_tree stone_lantern bell_spire observatory wind_harp star_crater echo_pillar").split()}
KINDS.update(SITES)
_ = (arch, bones, edges, web)


def sheet(specs, theme, out, width=1400, height=1100, bg="ground"):
    P = THEMES[theme]
    im = Image.new("RGB", (width, height), tuple(int(v) for v in P[bg][4]))
    x, y, row = 6, 6, 0
    for spec in specs:
        kind, _, seed = spec.partition("@")
        kind, _, size = kind.partition(":")
        fw, fh = (int(v) for v in (size or "3x2").split("x"))
        s = KINDS[kind](P, fw, fh, int(seed or 1), theme=theme)
        h, w = s.a.shape[:2]
        if x + w > width - 6:
            x, y, row = 6, y + row + 6, 0
        p = Image.fromarray(s.a, "RGBA")
        im.paste(p, (x, y), p)
        x, row = x + w + 6, max(row, h)
    im.crop((0, 0, width, min(height, y + row + 6))).save(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--theme", required=True, choices=list(THEMES))
    ap.add_argument("--out", required=True)
    ap.add_argument("kinds", nargs="+", help="tên loại, có thể kèm :rộngxcao và @seed")
    a = ap.parse_args()
    sheet(a.kinds, a.theme, a.out)
    print(len(a.kinds), "công trình")
