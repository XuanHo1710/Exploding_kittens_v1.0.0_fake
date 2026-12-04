"""Đồ đạc và điểm nhìn trong 7 hầm (rễ cái, tủ thư, đồng hồ cát, lò hơi, lò lõi, nôi trăng, chuông lớn…).

Ví dụ (xem bảng đồ vật, từ gốc repo):
    python3 tools/expedition/map_zone_furniture.py --skin dg_root --out server/tmp/agent8/f1.png great_root:9x4 grain_bin:3x2 coffin:2x1
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np

from map_brush import Cv, bayer, noise, shift, tex_brick, tex_plank
from map_flora import mushroom, rock, shard
from map_structures import KINDS, arch, column, finish, lantern, rubble, wall, window
from map_zone_sites import SITES, box3, cyl3, hoop, root, ropes, sag, sheet, xy

T = 32


def bez(a, b, c, d, n=24):
    out = []
    for i in range(n + 1):
        f = i / n
        g = 1 - f
        out.append((g ** 3 * a[0] + 3 * f * g * g * b[0] + 3 * f * f * g * c[0] + f ** 3 * d[0], g ** 3 * a[1] + 3 * f * g * g * b[1] + 3 * f * f * g * c[1] + f ** 3 * d[1]))
    return out


def legs(cv, x0, x1, yb, h, rmp, w=3):
    for x in (x0, x1 - w):
        cv.fill(cv.rect(x, yb - h, x + w, yb), rmp, cv.grad(x, 0, x + w, 0, 4.6, 1.4))


def glow(cv, cx, cy, r, rmp, k=1.0):
    """Quầng sáng rải hạt quanh một điểm, chỉ phủ lên chỗ đã vẽ."""
    y, x = xy(cv)
    d = np.hypot(x - cx, y - cy) / r
    m = (d + bayer(cv.h, cv.w) * .5 < .55) & (cv.a[..., 3] > 0)
    cv.fill(m, rmp, 6.5 - d * 4 * k)


# ---------------------------------------------------------------- I. Rễ
def great_root(P, fw, fh, seed, **o):
    """Rễ cái: cột rễ khổng lồ từ trần đâm xuống, xoè ra sàn."""
    W, H = fw * T + 80, 250
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 12
    for s in (-1, 1):
        for k, (dx, r0, dy) in enumerate(((150, 13, -6), (118, 15, 2), (76, 16, 6), (40, 15, 4))):
            root(cv, bez((cx + s * 20, base - 120), (cx + s * (30 + k * 4), base - 70), (cx + s * dx * .55, base - 40 + k * 4), (cx + s * dx, base + dy)), r0 + 4, 3.4, P, .8, 5.4 - (s > 0) * .8)
    y, x = xy(cv)
    half = 34 + np.abs((base - 110 - y) / 150.) ** 1.5 * 30 + np.clip((y - base + 90) / 90, 0, 1) ** 2 * 34
    n = noise(H, W, 9, 5, 2) - .5
    u = (x - cx + n * 8) / half
    body = (np.abs(u) < 1) & (y < base - 14) & (y > 6 + n * 14)
    strands = np.sin(u * 13 + y * .035 + n * 5)
    cv.fill(body, P["trunk"], 4.6 - np.abs(u + .4) * 2.8 + strands * 1.3 + n * 1.4 + bayer(H, W) * .5)
    for k, dx in enumerate((-22, 4, 25)):
        root(cv, bez((cx + dx, 4), (cx + dx - 30 + k * 26, 70), (cx - dx, 130), (cx + dx * 1.6, base - 10)), 8, 10, P, 1.0, 6.4)
    r = random.Random(3)
    for _ in range(26):
        a, b = r.uniform(-60, 60), r.uniform(30, 200)
        m = cv.ell(cx + a, b, r.uniform(4, 10), r.uniform(2, 5)) & body
        cv.fill(m, P["moss"], 4.6)
    for dx, dy in ((-30, 150), (34, 120), (12, 176), (-48, 190), (52, 186)):
        s = mushroom(P, int(dx + 60), .5, "accent").a
        cv.paste(s, cx + dx, dy)
    return finish(cv, P, cx, base, ("rect", fw * 15, 26), "trunk")


def mother_root(P, fw, fh, seed, **o):
    """Rễ mẹ: vách rễ bện thành vòm, giữa có hạt giống sáng."""
    W, H = fw * T + 60, 220
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    n = noise(H, W, 10, 8, 2) - .5
    dome = ((x - cx) / (W * .44)) ** 2 + ((y - base) / 178) ** 2 + n * .16 < 1
    cv.fill(dome & (y < base), P["trunk"], 2.2 + np.sin((x - cx) * .12 + n * 8) * 1.0 + n * 1.2 - (x - cx) / W * 1.6)
    for s in (-1, 1):
        for k in range(6):
            a = 24 + k * 30
            root(cv, bez((cx + s * (12 + k * 8), 26 + k * 10), (cx + s * (a + 30), 30 + k * 12), (cx + s * (a + 46), base - 90), (cx + s * (a + 4 - k * 2 + 12), base - 2)), 7.5, 10 - k * .7, P, .8, 6.0 - (s > 0) * 1.0)
    inner = cv.ell(cx, base - 62, 40, 54)
    cv.fill(inner, P["under"], 1.6)
    for k in range(5):
        root(cv, bez((cx - 40 + k * 20, base - 100), (cx - 20 + k * 10, base - 70), (cx + (k - 2) * 18, base - 40), (cx + (k - 2) * 22, base - 6)), 3, 4, P, .6, 4.2)
    seed_ = cv.ell(cx, base - 64, 18, 24) | cv.poly([(cx - 8, base - 84), (cx + 8, base - 84), (cx + 1, base - 100)])
    cv.fill(seed_, P["accent"], cv.ball(cx, base - 64, 20, 28, 2.4, 8))
    glow(cv, cx, base - 62, 54, P["accent"], 1.4)
    cv.fill(cv.ell(cx - 5, base - 72, 4, 7), P["accent"], 8)
    r = random.Random(5)
    for _ in range(30):
        a, b = r.uniform(-W * .42, W * .42), r.uniform(20, 150)
        cv.fill(cv.ell(cx + a, b + 20, r.uniform(4, 11), r.uniform(2, 4)) & dome, P["moss"], 4.4)
    return finish(cv, P, cx, base, ("rect", fw * 15, 16), "trunk")


def grain_bin(P, fw, fh, seed, **o):
    """Vựa thóc: thùng ván đầy lúa, mỗi thùng một mức."""
    W, H = fw * T + 8, 78
    cv = Cv(W, H, seed)
    x0, x1, yb = 6, W - 6, H - 5
    full = (seed % 3)
    tx = tex_plank(H, W, 11, seed, False) * .8
    back, d = 16, 24
    cv.fill(cv.rect(x0, yb - 34 - d, x1, yb - 34), P["plank"], 2.0 + tx * .5)
    g = cv.rect(x0 + 5, yb - 34 - d + 5, x1 - 5, yb - 34)
    nz = noise(H, W, 5, seed, 2) - .5
    y, x = xy(cv)
    hump = np.cos((x - W / 2) / (W * .36)) * (8 if full else 2)
    cv.fill(g, P["trunk"], 1.4)
    cv.fill(g & (y > yb - 34 - d + 9 - hump), P["field"], 5.2 + nz * 4 + hump * .12)
    cv.fill(cv.rect(x0, yb - 34, x1, yb), P["plank"], 4.4 + tx - (x - x0) / W * 1.2)
    cv.fill(cv.rect(x0, yb - 36, x1, yb - 33), P["plank"], 6.2)
    cv.fill(cv.rect(x0, yb - 34 - d, x1, yb - 34 - d + 3), P["plank"], 5.6)
    for q in (x0, (x0 + x1) / 2 - 3, x1 - 6):
        cv.fill(cv.rect(q, yb - 36, q + 6, yb), P["trunk"], cv.grad(q, 0, q + 6, 0, 5, 2))
        cv.fill(cv.rect(q + 2, yb - 30, q + 3, yb - 29) | cv.rect(q + 2, yb - 8, q + 3, yb - 7), P["stone"], 6)
    if seed % 2:   # tràn thóc ra chân
        s = cv.poly([(x0 + 18, yb - 12), (x0 + 30, yb - 12), (x0 + 40, yb + 3), (x0 + 8, yb + 3)])
        cv.fill(s, P["field"], 5 + nz * 4)
    return finish(cv, P, W // 2, yb + 2, ("rect", fw * 15, 14), "trunk")


def straw_heap(P, fw, fh, seed, **o):
    W, H = fw * T + 18, 50
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 5
    y, x = xy(cv)
    n = noise(H, W, 6, seed, 2) - .5
    m = ((x - cx) / (W * .44)) ** 2 + ((y - base) / (26 + seed % 9)) ** 2 + n * .5 < 1
    m &= y <= base
    cv.fill(m, P["field"], 5.4 - (y - base + 26) / 14 + np.sin(x * .9 + y * .6 + n * 9) * .9 + n * 2)
    r = random.Random(seed)
    for _ in range(26):
        a, b = cx + r.uniform(-W * .4, W * .4), base - r.uniform(0, 22)
        cv.fill(cv.line([(a, b), (a + r.uniform(-9, 9), b - r.uniform(2, 8))], 1) & (m | shift(m, -3, 0)), P["field"], r.choice((2, 7)))
    return finish(cv, P, cx, base, (W * .4, 6), "trunk")


def root_pillar(P, fw, fh, seed, **o):
    """Trụ rễ xoắn chống trần."""
    W, H = 64, 124
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    for s, k in ((-1, 0), (1, 1), (-1, 2), (1, 3)):
        root(cv, bez((cx + s * 4, base - 40), (cx + s * 6, base - 20), (cx + s * (12 + k * 2), base - 8), (cx + s * (20 + k * 2), base + (k % 2) * 3)), 6, 2.4, P, .8, 5.2)
    for k, (a, b) in enumerate(((-1, 1), (1, -1))):
        root(cv, bez((cx + a * 12, 6), (cx + b * 16, 40), (cx + a * 16, 76), (cx + b * 6, base - 4)), 8, 10, P, 1.0 + k * .4, 5.2 + k)
    y, x = xy(cv)
    cv.fill(cv.rect(cx - 15, base - 66, cx + 15, base - 60) & (cv.a[..., 3] > 0), P["field"], 5 + ((x + y) % 4 < 2) * -1.6)
    cv.fill((noise(H, W, 8, seed) > .64) & (cv.a[..., 3] > 0) & (y < base - 70), P["moss"], 4.4)
    return finish(cv, P, cx, base, (18, 6), "trunk")


def coffin(P, fw, fh, seed, **o):
    """Quan tài gỗ; có cái hé nắp."""
    W, H = fw * T + 10, 50
    cv = Cv(W, H, seed)
    yb = H - 6
    x0, x1 = 7, W - 7
    cv.fill(cv.poly([(x0, yb - 14), (x1, yb - 14), (x1 - 3, yb), (x0 + 3, yb)]), P["plank"], 2.8 + tex_plank(H, W, 7, seed, False) * .6)
    top = cv.poly([(x0, yb - 14), (x0 + 5, yb - 30), (x1 - 10, yb - 30), (x1, yb - 22), (x1, yb - 14)])
    cv.fill(top, P["plank"], 4.8 + tex_plank(H, W, 8, seed, False) * .6)
    if seed % 3 == 0:
        cv.fill(cv.poly([(x0 + 6, yb - 28), (x0 + 20, yb - 28), (x0 + 17, yb - 16), (x0 + 3, yb - 16)]), P["under"], .8)
        cv.fill(cv.ell(x0 + 12, yb - 22, 5, 4), P["plaster"], 5)
        cv.fill(cv.rect(x0 + 10, yb - 23, x0 + 11, yb - 22) | cv.rect(x0 + 13, yb - 23, x0 + 14, yb - 22), P["trunk"], 0)
    else:
        mid = (x0 + x1) // 2
        cv.fill(cv.rect(x0 + 12, yb - 23, x1 - 14, yb - 21) | cv.rect(mid + 4, yb - 28, mid + 6, yb - 16), P["accent"], 3.6)
    cv.fill(cv.rect(x0, yb - 15, x1, yb - 14), P["plank"], 6.4)
    return finish(cv, P, W // 2, yb, ("rect", fw * 14, 8), "trunk")


def glow_mushroom(P, fw, fh, seed, **o):
    cv = Cv(50, 52, seed)
    for dx, s, c in ((2, .62, "accent"), (22, .86, "accent"), (14, .46, "leaf2")):
        a = mushroom(P, seed + dx, s, c).a
        cv.paste(a, dx, 46 - a.shape[0])
    cv.fill(cv.rect(8, 45, 40, 47) & ~cv.rect(20, 46, 24, 47), P["moss"], 3.6)
    return finish(cv, P, 24, 47, (16, 4), "trunk")


def straw_guard(P, fw, fh, seed, **o):
    """Bù nhìn rơm mặc giáp gỗ, cầm đinh ba."""
    cv = Cv(56, 84, seed)
    cx, base = 26, 78
    cv.fill(cv.rect(cx - 2, base - 30, cx + 1, base), P["plank"], 3.4)
    cv.fill(cv.poly([(cx - 12, base - 46), (cx + 12, base - 46), (cx + 9, base - 18), (cx - 9, base - 18)]), P["field"], cv.grad(cx - 12, 0, cx + 12, 0, 6, 2.6) + (xy(cv)[1] % 3 == 0) * -1)
    cv.fill(cv.rect(cx - 11, base - 34, cx + 11, base - 29), P["roof"], 3.6)
    cv.fill(cv.line([(cx - 22, base - 40), (cx + 22, base - 42)], 4), P["plank"], 4.4)
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 12, base - 48), (cx + s * 20, base - 44), (cx + s * 20, base - 36), (cx + s * 12, base - 38)]), P["roof2"], 4.2 - s)
        cv.fill(cv.poly([(cx + s * 19, base - 44), (cx + s * 26, base - 46), (cx + s * 25, base - 36)]), P["field"], 5.6)
    cv.fill(cv.ell(cx, base - 56, 10, 11), P["field"], cv.ball(cx, base - 56, 10, 11, 2, 6.8))
    cv.fill(cv.rect(cx - 5, base - 58, cx - 3, base - 55) | cv.rect(cx + 3, base - 58, cx + 5, base - 55), P["trunk"], 0)
    cv.fill(cv.rect(cx - 4, base - 50, cx + 4, base - 50), P["trunk"], .6)
    cv.fill(cv.poly([(cx - 17, base - 62), (cx + 17, base - 62), (cx + 4, base - 72), (cx + 1, base - 80), (cx - 6, base - 70)]), P["roof"], cv.grad(cx - 17, 0, cx + 17, 0, 5.6, 2.2))
    cv.fill(cv.line([(cx + 25, base), (cx + 25, base - 74)], 2), P["plank"], 4.6)
    for k in (-4, 0, 4):
        cv.fill(cv.line([(cx + 25 + k, base - 70), (cx + 25 + k, base - 80)], 1), P["stone"], 6.4)
    cv.fill(cv.rect(cx + 21, base - 70, cx + 29, base - 69), P["stone"], 5)
    return finish(cv, P, cx, base, (14, 4), "trunk")


# ---------------------------------------------------------------- II. Trạm thư
def mail_shelf(P, fw, fh, seed, **o):
    """Tủ thư nhiều ngăn; có cái đóng băng."""
    W, H = fw * T + 4, 92
    cv = Cv(W, H, seed)
    r = random.Random(seed)
    x0, x1, yb = 4, W - 4, H - 5
    top = yb - 70
    cv.fill(cv.rect(x0, top - 10, x1, top), P["plank"], 5.8 + tex_plank(H, W, 5, 1, False) * .4)
    cv.fill(cv.rect(x0, top, x1, yb), P["plank"], 3.4 + tex_plank(H, W, 9, seed, True) * .4)
    nx = fw * 2
    cw = (x1 - x0 - 6) / nx
    for j in range(4):
        for i in range(nx):
            a, b = x0 + 4 + i * cw, top + 5 + j * 15
            cv.fill(cv.rect(a, b, a + cw - 4, b + 11), P["under"], 1.0)
            k = r.random()
            if k < .62:
                for q in range(r.randint(1, 3)):
                    h = r.randint(5, 10)
                    c = r.choice(("plaster", "plaster", "field", "roof"))
                    cv.fill(cv.rect(a + 1 + q * 3, b + 11 - h, a + 3 + q * 3, b + 11), P[c], 6 - q)
            elif k < .74:
                cv.fill(cv.rect(a + 1, b + 4, a + cw - 6, b + 11), P["plaster"], 5.4)
                cv.fill(cv.rect(a + cw / 2 - 3, b + 7, a + cw / 2 - 2, b + 8), P["roof"], 5)
            cv.fill(cv.rect(a, b + 12, a + cw - 4, b + 12), P["plank"], 5.6)
    cv.fill(cv.rect(x0, yb - 5, x1, yb), P["plank"], 2.2)
    if seed % 3 != 1:
        n = noise(H, W, 12, seed, 2)
        y, x = xy(cv)
        side = x - x0 if seed % 2 else x1 - x
        m = (cv.a[..., 3] > 0) & (side < 24 + n * 30) & (n > .35)
        cv.fill(m, P["ice"], 4.4 + (n - .5) * 5 + ((x + y) % 13 < 2) * 1.6)
        for q in range(0, 24, 5):
            px = (x0 + q) if seed % 2 else (x1 - q)
            cv.fill(cv.poly([(px - 2, top - 2), (px + 2, top - 2), (px, top + 4 + (q * 7) % 11)]), P["ice"], 6.4)
    cv.fill(cv.rect(x0, top - 11, x1, top - 9) & (noise(H, W, 9, seed + 4) > .42), P["field"], 7)
    return finish(cv, P, W // 2, yb, ("rect", fw * 15, 10))


def ice_pillar(P, fw, fh, seed, **o):
    """Trụ đá bọc băng."""
    W, H = 56, 120
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    column(cv, cx, 14, base, 20, P["stone"], 5)
    y, x = xy(cv)
    n = noise(H, W, 9, seed, 2) - .5
    ice = (np.abs(x - cx) < 14 + n * 10) & (y > base - 34 + n * 30) & (y < base + 1)
    cv.fill(ice, P["ice"], 5 - (x - cx) / 14 * 1.6 + n * 3)
    for k, dx in enumerate((-18, 16, -10, 20)):
        s = shard(P, seed + k, 9, 18 + (k * 7 + seed) % 14, "ice", 2).a
        cv.paste(s, cx + dx - s.shape[1] // 2, base + 2 - s.shape[0])
    for q in range(-10, 12, 4):
        cv.fill(cv.poly([(cx + q - 2, 20), (cx + q + 2, 20), (cx + q, 28 + (q * 5) % 9)]), P["ice"], 6.4)
    cv.fill(cv.rect(cx - 15, 8, cx + 15, 10) & (n > -.2), P["field"], 7)
    return finish(cv, P, cx, base, (18, 6))


def letter_pile(P, fw, fh, seed, **o):
    W, H = fw * T + 8, 44
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 5
    r = random.Random(seed)
    for k in range(34):
        f = r.random()
        hgt = (1 - abs(f - .5) * 2) ** .8 * 24
        x, y = 6 + f * (W - 22), base - 4 - r.random() * hgt
        w, h = r.randint(9, 13), r.randint(6, 8)
        sl = r.uniform(-3, 3)
        cv.fill(cv.poly([(x, y), (x + w, y + sl), (x + w, y + sl + h), (x, y + h)]), P["plaster"], 4.6 + r.uniform(-1, 1.6))
        cv.fill(cv.line([(x, y), (x + w / 2, y + sl / 2 + h * .55), (x + w, y + sl)], 1), P["plaster"], 2)
        cv.fill(cv.rect(x, y + h, x + w, y + h), P["trunk"], 1.6)
        if k % 3 == 0:
            cv.fill(cv.rect(x + w / 2 - 1, y + h * .55, x + w / 2, y + h * .55 + 1), P["rose"], 5)
    return finish(cv, P, cx, base, (W * .4, 5), "trunk")


def post_counter(P, fw, fh, seed, **o):
    """Quầy nhận thư: chấn song gỗ, chuông bàn, cân."""
    W, H = fw * T + 4, 88
    cv = Cv(W, H, seed)
    x0, x1, yb = 4, W - 4, H - 5
    box3(cv, x0, x1, yb, 30, 12, P["plank"], P["roof2"], 4.4, tex_plank(H, W, 16, 3, True) * .7)
    for q in np.linspace(x0 + 10, x1 - 34, 6):
        cv.fill(cv.rect(q, yb - 24, q + 24, yb - 6) & ~cv.rect(q + 2, yb - 22, q + 22, yb - 8), P["plank"], 2)
    for q in (x0, x0 + 86, x1 - 92, x1 - 6):
        cv.fill(cv.rect(q, yb - 78, q + 6, yb - 36), P["plank"], cv.grad(q, 0, q + 6, 0, 5.4, 2))
    cv.fill(cv.rect(x0, yb - 80, x1, yb - 73), P["plank"], 5.2)
    for q in list(np.arange(x0 + 12, x0 + 84, 8)) + list(np.arange(x1 - 82, x1 - 8, 8)):
        cv.fill(cv.rect(q, yb - 73, q + 1, yb - 43), P["accent"], 3.4)
    cx = W // 2
    cv.fill(cv.poly([(cx - 30, yb - 72), (cx + 30, yb - 72), (cx + 30, yb - 60), (cx - 30, yb - 60)]), P["plaster"], 5)
    cv.fill(cv.line([(cx - 10, yb - 69), (cx, yb - 64), (cx + 10, yb - 69)], 1), P["rose"], 4)
    cv.fill(cv.ell(cx - 20, yb - 40, 5, 5) & (xy(cv)[0] < yb - 38), P["accent"], 6)
    letter = [(cx + 8, 0), (cx + 22, -2), (cx + 14, 3)]
    for a, b in letter:
        cv.fill(cv.rect(a, yb - 42 + b, a + 9, yb - 37 + b), P["plaster"], 6)
    return finish(cv, P, W // 2, yb, ("rect", fw * 15, 12))


def sled(P, fw, fh, seed, **o):
    W, H = fw * T + 12, 54
    cv = Cv(W, H, seed)
    yb = H - 6
    cv.fill(cv.line([(6, yb - 4), (14, yb), (W - 14, yb), (W - 6, yb - 10), (W - 9, yb - 18)], 3), P["trunk"], 3.4)
    for q in (22, W // 2, W - 28):
        cv.fill(cv.rect(q, yb - 12, q + 3, yb), P["trunk"], 3)
    cv.fill(cv.rect(8, yb - 18, W - 18, yb - 12), P["plank"], 4.6 + tex_plank(H, W, 5, 2, False) * .6)
    for k, (x, w, h) in enumerate(((14, 22, 18), (38, 26, 24), (66, 20, 14))):
        box3(cv, x, x + w, yb - 18, h - 5, 6, P[("roof", "plaster", "roof2")[k]], None, 4.4)
        cv.fill(cv.rect(x + w / 2 - 1, yb - 18 - h + 5, x + w / 2 + 1, yb - 18), P["field"], 3)
    cv.fill(cv.line(sag(12, yb - 30, W - 24, yb - 22, -12), 1), P["trunk"], 1.6)
    return finish(cv, P, W // 2, yb, ("rect", fw * 14, 8), "trunk")


def ice_mirror(P, fw, fh, seed, **o):
    cv = Cv(80, 104, seed)
    cx, base = 40, 97
    m = cv.ell(cx, base - 52, 27, 40)
    cv.fill(m, P["accent"], cv.ball(cx, base - 52, 28, 41, 1.4, 6.4))
    g = cv.ell(cx, base - 52, 22, 35)
    cv.fill(g, P["ice"], cv.grad(cx - 20, base - 86, cx + 20, base - 18, 7.4, 2.4))
    for k in (-10, 2, 8):
        cv.fill(cv.line([(cx - 22 + k, base - 30), (cx + 10 + k, base - 84)], 3) & g, P["ice"], 7.6)
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 12, base - 20), (cx + s * 24, base), (cx + s * 12, base)]), P["accent"], 4)
    cv.fill(cv.rect(cx - 22, base - 5, cx + 22, base), P["stone"], 5)
    cv.fill(cv.poly([(cx - 5, base - 90), (cx, base - 102), (cx + 5, base - 90)]), P["ice"], 6.4)
    return finish(cv, P, cx, base, (24, 6))


def _bell(cv, cx, top, w, h, rmp, band, t0=1.4, t1=6.8):
    y, x = xy(cv)
    f = np.clip((y - top) / h, 0, 1)
    half = w * (.34 + .10 * f + .56 * np.clip((f - .55) / .45, 0, 1) ** 2) * .5 * 1.0 + w * .12 * np.sqrt(np.clip(f * 2, 0, 1))
    m = (np.abs(x - cx) < half) & (y >= top) & (y <= top + h)
    u = (x - cx) / np.maximum(half, 1)
    cv.fill(m, rmp, t1 - 1.4 - np.abs(u + .42) * (t1 - t0) * .62 + (np.abs(u + .5) < .1) * 1.6 + bayer(cv.h, cv.w) * .5)
    for q in (.16, .62, .86):
        cv.fill(m & (np.abs(f - q) < 1.6 / h), band, 5.6 - np.abs(u) * 2)
    cv.fill(cv.ell(cx, top + h, w * .56, max(3, w * .06)), rmp, 1.6)
    cv.fill(cv.ell(cx, top + h - 1, w * .56, max(2, w * .05)) & (y < top + h), rmp, 4.4)
    cv.fill(cv.ell(cx, top + h + 4, w * .07 + 2), rmp, cv.ball(cx, top + h + 4, w * .07 + 2, None, 1, 6))
    hoop(cv, cx, top - 4, 6, 6, rmp, 5)
    return m


def post_bell(P, fw, fh, seed, **o):
    """Chuông báo thư đến treo trên giá gỗ."""
    W, H = fw * T + 10, 128
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 7
    for s in (-1, 1):
        a = cx + s * 40
        cv.fill(cv.rect(a - 4, base - 106, a + 4, base), P["plank"], cv.grad(a - 4, 0, a + 4, 0, 5.4, 2))
        cv.fill(cv.poly([(a - 12, base), (a + 12, base), (a + 6, base - 10), (a - 6, base - 10)]), P["stone"], 4.4)
        cv.fill(cv.line([(a, base - 84), (a - s * 20, base - 104)], 4), P["plank"], 3)
    cv.fill(cv.rect(cx - 50, base - 112, cx + 50, base - 103), P["plank"], 5)
    cv.fill(cv.rect(cx - 50, base - 114, cx + 50, base - 112), P["field"], 7)
    _bell(cv, cx, base - 96, 60, 62, P["accent"], P["roof"])
    cv.fill(cv.line([(cx, base - 28), (cx + 2, base - 8)], 2), P["roof"], 4)
    return finish(cv, P, cx, base, ("rect", fw * 14, 12))


# ---------------------------------------------------------------- III. Bếp vua
def royal_hourglass(P, fw, fh, seed, **o):
    """Đồng hồ cát khổng lồ, cát vẫn chảy."""
    W, H = fw * T + 10, 214
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    for k in range(3):
        cv.fill(cv.rect(cx - 76 + k * 6, base - 10 - k * 8, cx + 76 - k * 6, base - k * 8), P["stone"], cv.grad(cx - 70, 0, cx + 70, 0, 6, 3) - (xy(cv)[0] % 8 == 7) * 1.4)
    y, x = xy(cv)
    top, bot = base - 190, base - 26
    mid = (top + bot) / 2
    f = (y - mid) / ((bot - top) / 2)
    half = 5 + 47 * np.clip(np.abs(f), 0, 1) ** .62
    gl = (np.abs(x - cx) < half) & (y > top + 8) & (y < bot - 4)
    u = (x - cx) / half
    cv.fill(gl, P["water"], 4.4 - np.abs(u + .2) * 2.4 + bayer(H, W) * .6)
    cv.fill(gl & (f < -.35 + np.abs(u) * .12) & (np.abs(u) < .9) & (f > -.72), P["field"], 5.2 - u * 1.2 + (noise(H, W, 4, 2) - .5) * 2)
    cv.fill(gl & (f > .95 - .62 * (1 - np.abs(u) ** 1.5)) & (np.abs(u) < .92), P["field"], 5.4 - u * 1.4 + (noise(H, W, 4, 3) - .5) * 2)
    cv.fill(cv.rect(cx - 1, mid - 30, cx + 1, bot - 20) & gl, P["field"], 6.6)
    cv.fill(gl & (np.abs(u + .62) < .07), P["water"], 7.6)
    for yy, hh in ((top - 8, 16), (bot - 6, 12)):
        cv.fill(cv.rect(cx - 62, yy, cx + 62, yy + hh), P["accent"], cv.grad(cx - 62, 0, cx + 62, 0, 6.6, 2.2))
        cv.fill(cv.rect(cx - 62, yy + hh - 2, cx + 62, yy + hh), P["accent"], 1)
        for q in range(-54, 60, 18):
            cv.fill(cv.ell(cx + q, yy + hh / 2, 4, 4), P["water"], cv.ball(cx + q, yy + hh / 2, 4, None, 2, 7))
    for s in (-1, 1):
        a = cx + s * 56
        cv.fill(cv.rect(a - 4, top + 8, a + 4, bot - 6), P["accent"], cv.grad(a - 4, 0, a + 4, 0, 6, 1.6))
        for q in range(int(top) + 20, int(bot) - 10, 22):
            cv.fill(cv.rect(a - 6, q, a + 6, q + 4), P["accent"], 5.4)
    cv.fill(cv.ell(cx, top - 16, 18, 14) & (y < top - 8), P["accent"], cv.ball(cx, top - 14, 18, 16, 2, 7))
    return finish(cv, P, cx, base, ("rect", fw * 15, 22))


def sun_throne(P, fw, fh, seed, **o):
    """Ngai mặt trời: lưng ngai toả tia vàng, hai sư tử đá."""
    W, H = fw * T + 10, 190
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    for k in range(17):
        a = math.pi * (k / 16)
        ln = 88 if k % 2 == 0 else 70
        ux, uy = math.cos(a), -math.sin(a)
        c = (cx, base - 92)
        cv.fill(cv.poly([(c[0] + ux * 34 - uy * 7, c[1] + uy * 34 + ux * 7), (c[0] + ux * ln, c[1] + uy * ln), (c[0] + ux * 34 + uy * 7, c[1] + uy * 34 - ux * 7)]), P["accent"], 5.4 - k * .16)
    cv.fill(cv.ell(cx, base - 92, 48, 46), P["accent"], cv.ball(cx, base - 92, 50, 48, 1.6, 7))
    cv.fill(cv.ell(cx, base - 92, 38, 37), P["rose"], cv.ball(cx, base - 92, 40, 40, 1.4, 5))
    cv.fill(cv.poly([(cx - 34, base - 94), (cx + 34, base - 94), (cx + 38, base - 20), (cx - 38, base - 20)]), P["rose"], cv.grad(cx - 38, 0, cx + 38, 0, 5, 2.4))
    for k in range(5):
        cv.fill(cv.ell(cx - 24 + k * 12, base - 70 + (k % 2) * 14, 2), P["accent"], 6)
    for s in (-1, 1):
        a = cx + s * 46
        box3(cv, a - 10, a + 10, base - 10, 44, 8, P["stone"], P["accent"], 4.6)
        cv.fill(cv.ell(a, base - 64, 9, 8), P["accent"], cv.ball(a, base - 64, 9, 8, 2, 7))
        # sư tử đá
        b = cx + s * 86
        cv.fill(cv.rect(b - 18, base - 14, b + 18, base), P["stone"], 4.4)
        cv.fill(cv.ell(b, base - 30, 14, 18), P["stone"], cv.ball(b, base - 30, 14, 18, 1.4, 6.4))
        cv.fill(cv.ell(b - s * 5, base - 50, 13, 13), P["accent"], cv.ball(b - s * 5, base - 50, 13, None, 1, 5.6))
        cv.fill(cv.ell(b - s * 6, base - 49, 8, 8), P["stone"], cv.ball(b - s * 6, base - 49, 8, None, 2, 6.6))
        cv.fill(cv.rect(b - s * 6 - 4, base - 51, b - s * 6 - 3, base - 50) | cv.rect(b - s * 6 + 3, base - 51, b - s * 6 + 4, base - 50), P["trunk"], 0)
        cv.fill(cv.rect(b - 12, base - 20, b - 6, base - 12) | cv.rect(b + 6, base - 20, b + 12, base - 12), P["stone"], 5.6)
    box3(cv, cx - 38, cx + 38, base - 10, 20, 12, P["stone"], P["rose"], 4.6)
    cv.fill(cv.rect(cx - 50, base - 10, cx + 50, base), P["stone"], cv.grad(cx - 50, 0, cx + 50, 0, 6, 3.4))
    cv.fill(cv.rect(cx - 50, base - 10, cx + 50, base - 8), P["accent"], 5.4)
    return finish(cv, P, cx, base, ("rect", fw * 15, 16))


def feast_table(P, fw, fh, seed, **o):
    """Bàn tiệc dài phủ khăn, đầy món đã hoá cát."""
    W, H = fw * T + 4, 84
    cv = Cv(W, H, seed)
    x0, x1, yb = 4, W - 4, H - 6
    r = random.Random(seed)
    legs(cv, x0 + 4, x1 - 4, yb, 20, P["plank"], 5)
    cv.fill(cv.rect(x0, yb - 42, x1, yb - 14), P["plank"], 5 + tex_plank(H, W, 10, 2, False) * .5)
    cloth = cv.rect(x0 + 8, yb - 42, x1 - 8, yb - 8)
    y, x = xy(cv)
    cloth &= ~((y > yb - 12) & ((x // 9) % 2 == 0))
    cv.fill(cloth, P["rose"], np.where(y > yb - 16, 2.6, 4.6) + (noise(H, W, 14, 3) - .5) * 1.4)
    cv.fill(cv.rect(x0 + 8, yb - 17, x1 - 8, yb - 16) | cv.rect(x0 + 8, yb - 40, x1 - 8, yb - 39), P["accent"], 5.4)
    for k in range(int((x1 - x0 - 30) / 20)):
        a = x0 + 20 + k * 20 + r.randint(-2, 2)
        b = yb - 26 - (k % 2) * 7
        kind = r.randint(0, 4)
        if kind == 0:
            cv.fill(cv.ell(a, b, 9, 4), P["accent"], 5)
            cv.fill(cv.ell(a, b - 5, 7, 6), P["trunk"], cv.ball(a, b - 5, 7, 6, 2, 6.8))
        elif kind == 1:
            cv.fill(cv.poly([(a - 3, b), (a + 3, b), (a + 2, b - 5), (a + 5, b - 14), (a - 5, b - 14), (a - 2, b - 5)]), P["accent"], cv.grad(a - 5, 0, a + 5, 0, 6.6, 2))
        elif kind == 2:
            cv.fill(cv.ell(a, b, 8, 4), P["plaster"], 5.6)
            for q in range(4):
                cv.fill(cv.ell(a - 5 + q * 3.4, b - 3 - (q % 2) * 2, 3, 3), P[("leaf2", "blossom", "leaf", "roof")[q]], 4.8)
        elif kind == 3:
            cv.fill(cv.rect(a - 1, b - 12, a + 1, b), P["plaster"], 5)
            cv.fill(cv.ell(a, b - 14, 2, 3), P["accent"], 7)
            cv.fill(cv.ell(a, b, 5, 2), P["accent"], 4)
        else:
            cv.fill(cv.poly([(a - 8, b + 2), (a + 8, b + 2), (a, b - 8)]), P["field"], cv.ball(a, b - 2, 9, 8, 3, 7))
    return finish(cv, P, W // 2, yb, ("rect", fw * 15, 12))


def clay_oven(P, fw, fh, seed, **o):
    """Lò đất vòm: miệng lửa, ống khói, khay bánh."""
    W, H = fw * T + 4, 116
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 6
    y, x = xy(cv)
    box3(cv, 6, W - 6, base, 24, 10, P["stone"], None, 4.4, tex_brick(H, W, 16, 8, seed + 1, -1.2, .7))
    dome = ((x - cx) / 50) ** 2 + ((y - base + 24) / 58) ** 2 < 1
    dome &= y < base - 24
    tx = tex_brick(H, W, 13, 8, seed + 2, -1, .7)
    cv.fill(dome, P["cliff"], cv.ball(cx, base - 24, 52, 60, 1.6, 6.4) + tx * .7)
    cv.fill(cv.rect(cx - 9, base - 110, cx + 9, base - 76), P["cliff"], cv.grad(cx - 9, 0, cx + 9, 0, 5.6, 2) + tx * .6)
    cv.fill(cv.rect(cx - 12, base - 111, cx + 12, base - 106), P["stone"], 5.6)
    hot = seed % 3 != 0
    mouth = (cv.ell(cx, base - 34, 22, 24) | cv.rect(cx - 22, base - 36, cx + 22, base - 24)) & (y < base - 23)
    rim = (cv.ell(cx, base - 34, 28, 30) | cv.rect(cx - 28, base - 36, cx + 28, base - 24)) & (y < base - 23)
    cv.fill(rim, P["stone"], cv.ball(cx, base - 36, 30, 32, 2, 6.8))
    cv.fill(mouth, P["under"], 1)
    if hot:
        g = np.clip(1 - np.hypot((x - cx) / 22, (y - base + 24) / 24), 0, 1)
        cv.fill(mouth & (g > .12), P["accent"], g * 7 + bayer(H, W) - .4)
    for k in range(3):
        a = 16 + k * 10
        cv.fill(cv.ell(a, base - 30, 6, 4), P["field"], cv.ball(a, base - 30, 6, 4, 2, 6.6))
    cv.fill(cv.line([(W - 18, base - 28), (W - 10, base - 80)], 2), P["plank"], 4.4)
    cv.fill(cv.poly([(W - 24, base - 26), (W - 12, base - 26), (W - 14, base - 38), (W - 22, base - 38)]), P["plank"], 5.4)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14))


def kitchen_table(P, fw, fh, seed, **o):
    W, H = fw * T + 4, 62
    cv = Cv(W, H, seed)
    x0, x1, yb = 4, W - 4, H - 6
    r = random.Random(seed)
    legs(cv, x0 + 4, x1 - 4, yb, 22, P["plank"], 5)
    cv.fill(cv.rect(x0 + 8, yb - 9, x1 - 8, yb - 6), P["plank"], 2.6)
    cv.fill(cv.rect(x0, yb - 34, x1, yb - 20), P["plank"], 5.4 + tex_plank(H, W, 6, 3, False) * .6)
    cv.fill(cv.rect(x0, yb - 20, x1, yb - 16), P["plank"], 2.8)
    for k in range(5):
        a, b = x0 + 14 + k * 22, yb - 24 - (k % 2) * 4
        q = r.randint(0, 3)
        if q == 0:
            cyl3(cv, a, b, 7, 14, 3, P["roof"], 4.4, None, P["trunk"])
        elif q == 1:
            cv.fill(cv.ell(a, b - 2, 9, 5), P["plaster"], cv.ball(a, b - 2, 9, 6, 2, 6.6))
            cv.fill(cv.ell(a, b - 3, 6, 3), P["field"], 6)
        elif q == 2:
            cv.fill(cv.rect(a - 8, b - 3, a + 8, b), P["plank"], 6.6)
            cv.fill(cv.poly([(a - 3, b - 4), (a + 11, b - 8), (a + 11, b - 5)]), P["stone"], 6.6)
        else:
            for s in range(3):
                cv.fill(cv.ell(a - 5 + s * 5, b - 3, 4, 4), P[("leaf2", "blossom", "leaf3")[s]], cv.ball(a - 5 + s * 5, b - 3, 4, None, 1.6, 6.4))
    return finish(cv, P, W // 2, yb, ("rect", fw * 15, 8))


def urn(P, fw, fh, seed, **o):
    """Vò sành, mỗi cái một dáng và hoa văn."""
    cv = Cv(44, 60, seed)
    cx, base = 22, 54
    rx, h = 10 + seed % 4, 28 + (seed * 5) % 13
    rmp = P[("roof", "plaster", "roof2", "cliff")[seed % 4]]
    y, x = xy(cv)
    f = np.clip((base - y) / h, 0, 1)
    half = rx * (.5 + .62 * np.sin(np.clip(f * 1.08 + .12, 0, 1) * math.pi) ** .8)
    m = (np.abs(x - cx) < half) & (y <= base) & (y > base - h)
    u = (x - cx) / half
    cv.fill(m, rmp, 5 - np.abs(u + .4) * 2.8 + bayer(60, 44) * .5)
    cv.fill(m & (np.abs(f - .62) < .06), P["accent"], 5 - u * 1.6)
    cv.fill(m & (np.abs(f - .42) < .07) & ((x // 3) % 2 == 0), P["trunk"], 2)
    cv.fill(cv.ell(cx, base - h, rx * .62 + 1, 3), rmp, 5.8)
    if seed % 5 == 0:
        cv.clear(cv.poly([(cx + 2, base - h - 5), (cx + 20, base - h - 5), (cx + 20, base - h + 10)]))
    else:
        cv.fill(cv.ell(cx, base - h, rx * .4, 2), P["trunk"], .6)
    return finish(cv, P, cx, base, (rx + 2, 4), "trunk")


def spice_sack(P, fw, fh, seed, **o):
    W, H = fw * T + 4, 46
    cv = Cv(W, H, seed)
    base = H - 5
    for k in range(3):
        a = 14 + k * 20
        c = ("roof", "accent", "leaf", "blossom", "leaf2")[(seed + k) % 5]
        m = cv.ell(a, base - 12, 12, 13) & (xy(cv)[0] <= base)
        cv.fill(m, P["plaster"], cv.ball(a, base - 12, 13, 14, 1.2, 5.6) + ((xy(cv)[0] + xy(cv)[1]) % 3 == 0) * -.5)
        cv.fill(cv.ell(a, base - 23, 10, 5), P["plaster"], 4.6)
        cv.fill(cv.ell(a, base - 24, 8, 4) | cv.poly([(a - 7, base - 24), (a + 7, base - 24), (a, base - 32)]), P[c], cv.ball(a, base - 26, 8, 6, 2.4, 6.8))
    return finish(cv, P, W // 2, base, ("rect", fw * 14, 8), "trunk")


def royal_column(P, fw, fh, seed, **o):
    cv = Cv(56, 136, seed)
    cx, base = 28, 128
    column(cv, cx, 18, base, 22, P["stone"], 6)
    y, x = xy(cv)
    for yy in (24, base - 22, base - 16):
        cv.fill(cv.rect(cx - 11, yy, cx + 11, yy + 3), P["accent"], cv.grad(cx - 11, 0, cx + 11, 0, 6.4, 2))
    for k in range(3):
        yy = 44 + k * 20
        cv.fill(cv.poly([(cx, yy - 5), (cx + 6, yy), (cx, yy + 5), (cx - 6, yy)]), P["roof2"], 4.2)
        cv.fill(cv.ell(cx, yy, 2), P["accent"], 7)
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 6, 14), (cx + s * 20, 4), (cx + s * 16, 16)]), P["accent"], 5 - s)
    cv.fill(cv.poly([(cx - 9, 14), (cx, 0), (cx + 9, 14)]), P["accent"], 5.6)
    cv.fill(cv.rect(cx - 17, base - 8, cx + 17, base), P["stone"], cv.grad(cx - 17, 0, cx + 17, 0, 6, 2.4))
    return finish(cv, P, cx, base, (20, 7))


def sand_fall(P, fw, fh, seed, **o):
    """Cát chảy từ khe trần thành đụn."""
    W, H = fw * T + 16, 130
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 6
    y, x = xy(cv)
    n = noise(H, W, 6, seed, 2) - .5
    fall = (np.abs(x - cx + n * 4) < 6 + np.clip(y - 90, 0, 40) * .2) & (y < base - 16)
    cv.fill(fall & ((noise(H, W, 5, seed + 3) > .22) | (np.abs(x - cx) < 4)), P["field"], 5.6 + np.sin(x * 1.7) * 1.2 - (y / H) * .8)
    heap = ((x - cx) / (W * .46)) ** 2 + ((y - base) / 34) ** 2 + n * .22 < 1
    cv.fill(heap & (y <= base), P["field"], 5.6 - (x - cx) / W * 3 + n * 2 + bayer(H, W) * .6)
    return finish(cv, P, cx, base, (W * .42, 7), "trunk")


def sarcophagus(P, fw, fh, seed, **o):
    W, H = fw * T + 8, 58
    cv = Cv(W, H, seed)
    x0, x1, yb = 6, W - 6, H - 6
    box3(cv, x0, x1, yb, 18, 2, P["stone"], None, 4.2, tex_brick(H, W, 20, 9, seed + 1, -.9, .5))
    lid = cv.poly([(x0 + 1, yb - 19), (x0 + 8, yb - 40), (x1 - 8, yb - 40), (x1 - 1, yb - 19)])
    cv.fill(lid, P["accent"], cv.grad(x0, yb - 40, x1, yb - 19, 6, 2.4))
    cv.fill(cv.ell(x0 + 18, yb - 30, 8, 7), P["field"], cv.ball(x0 + 18, yb - 30, 8, 7, 2, 6.6))
    cv.fill(cv.rect(x0 + 15, yb - 32, x0 + 16, yb - 31) | cv.rect(x0 + 20, yb - 32, x0 + 21, yb - 31), P["trunk"], 0)
    for k in range(4):
        a = x0 + 30 + k * 7
        cv.fill(cv.line([(a, yb - 39), (a - 2, yb - 20)], 2) & lid, P["roof2"], 4)
    cv.fill(cv.rect(x0, yb - 20, x1, yb - 18), P["stone"], 6.4)
    return finish(cv, P, W // 2, yb, ("rect", fw * 14, 10))


# ---------------------------------------------------------------- IV. Hầm tàu
def pipe(cv, pts, w, rmp, t=4.4):
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        if abs(ax - bx) < abs(ay - by):
            cv.fill(cv.rect(ax - w / 2, min(ay, by), ax + w / 2, max(ay, by)), rmp, cv.grad(ax - w / 2, 0, ax + w / 2, 0, t + 2, t - 2.6))
        else:
            cv.fill(cv.rect(min(ax, bx), ay - w / 2, max(ax, bx), ay + w / 2), rmp, cv.grad(0, ay - w / 2, 0, ay + w / 2, t + 2, t - 2.6))
    for x, y in pts:
        cv.fill(cv.ell(x, y, w / 2 + 2), rmp, cv.ball(x, y, w / 2 + 2, None, t - 2.4, t + 2.4))


def ship_boiler(P, fw, fh, seed, **o):
    """Lò hơi tàu: thân trụ nằm, đồng hồ, cửa lửa xanh."""
    W, H = fw * T + 10, 170
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    cv.fill(cv.rect(cx - 96, base - 22, cx + 96, base), P["stone"], cv.grad(cx - 96, 0, cx + 96, 0, 5.2, 2.6) + tex_brick(H, W, 18, 9, 4, -1.2, .6))
    for s in (-1, 1):
        pipe(cv, [(cx + s * 70, base - 110), (cx + s * 70, base - 150), (cx + s * 100, base - 150), (cx + s * 100, base - 30)], 12, P["roof2"])
    body = cv.ell(cx, base - 72, 88, 56)
    cv.fill(body, P["roof"], cv.ball(cx, base - 72, 90, 60, .8, 6.6))
    for k in range(-3, 4):
        a = cx + k * 24
        m = body & (np.abs(x - a - (x - cx) * 0) < 2)
        cv.fill(m, P["roof"], 1.8)
    for k in range(40):
        a = 2 * math.pi * k / 40
        cv.fill(cv.ell(cx + math.cos(a) * 82, base - 72 + math.sin(a) * 51, 1.6), P["accent"], 5)
    cv.fill(cv.ell(cx, base - 66, 38, 38), P["plank"], cv.ball(cx, base - 66, 40, 40, 1.4, 6.4))
    cv.fill(cv.ell(cx, base - 66, 30, 30), P["under"], .8)
    g = np.clip(1 - np.hypot((x - cx) / 30, (y - base + 56) / 30), 0, 1)
    cv.fill(cv.ell(cx, base - 66, 30, 30) & (g > .1), P["accent"], g * 7 + bayer(H, W))
    for q in range(-24, 28, 8):
        cv.fill(cv.rect(cx + q, base - 96, cx + q + 1, base - 36) & cv.ell(cx, base - 66, 30, 30), P["plank"], 1)
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 58, base - 88, 13, 13), P["accent"], cv.ball(cx + s * 58, base - 88, 13, None, 1.6, 6.8))
        cv.fill(cv.ell(cx + s * 58, base - 88, 9, 9), P["plaster"], 6)
        cv.fill(cv.line([(cx + s * 58, base - 88), (cx + s * 58 + 5, base - 94)], 1), P["rose"], 4)
    cyl3(cv, cx, base - 118, 20, 34, 6, P["roof2"], 4.4, None, P["under"])
    cv.fill((noise(H, W, 12, seed + 2, 2) > .66) & (cv.a[..., 3] > 0) & (y < base - 60), P["moss"], 3.8)
    return finish(cv, P, cx, base, ("rect", fw * 15, 20))


def captain_wheel(P, fw, fh, seed, **o):
    W, H = fw * T + 10, 150
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    box3(cv, cx - 66, cx + 66, base, 12, 14, P["plank"], None, 4.6, tex_plank(H, W, 10, 3, True) * .6)
    cv.fill(cv.poly([(cx - 12, base - 22), (cx + 12, base - 22), (cx + 8, base - 72), (cx - 8, base - 72)]), P["plank"], cv.grad(cx - 12, 0, cx + 12, 0, 5.6, 2.2))
    c = (cx, base - 84)
    for k in range(8):
        a = math.pi * k / 4
        cv.fill(cv.line([(c[0] + math.cos(a) * 6, c[1] + math.sin(a) * 6), (c[0] + math.cos(a) * 54, c[1] + math.sin(a) * 54)], 4), P["plank"], 5 - (k % 4) * .5)
        cv.fill(cv.ell(c[0] + math.cos(a) * 54, c[1] + math.sin(a) * 54, 4), P["accent"], 5.6)
    hoop(cv, c[0], c[1], 44, 44, P["plank"], cv.ball(c[0], c[1], 46, None, 2, 6.4), 7)
    hoop(cv, c[0], c[1], 40, 40, P["accent"], 4.6, 2)
    cv.fill(cv.ell(c[0], c[1], 11), P["accent"], cv.ball(c[0], c[1], 11, None, 2, 7))
    for s in (-1, 1):
        a = cx + s * 56
        cv.fill(cv.rect(a - 2, base - 60, a + 2, base - 24), P["plank"], 3.6)
        cv.fill(cv.ell(a, base - 66, 8, 9), P["accent"], cv.ball(a, base - 66, 8, 9, 3, 8))
        cv.fill(cv.rect(a - 6, base - 76, a + 6, base - 73), P["plank"], 2)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14))


def shell_organ(P, fw, fh, seed, **o):
    """Đàn ống vỏ ốc."""
    W, H = fw * T + 10, 178
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    box3(cv, 10, W - 10, base, 40, 14, P["plank"], None, 4.2, tex_plank(H, W, 14, 3, True) * .6)
    for k in range(13):
        a = cx - 120 + k * 20
        h = 56 + int(48 * abs(math.cos((k - 6) * .36)))
        rx = 8
        y, x = xy(cv)
        u = (x - a) / rx
        m = (np.abs(u) < 1) & (y < base - 54) & (y > base - 54 - h)
        cv.fill(m, P["plaster"], 4.8 - np.abs(u + .35) * 2.6 + ((y + (x - a) * .5) % 9 < 2) * -1.2)
        cv.fill(cv.ell(a, base - 54 - h, rx + 2, 6), P[("leaf", "leaf2", "blossom")[k % 3]], cv.ball(a, base - 54 - h, rx + 3, 7, 1.6, 6.4))
        cv.fill(cv.ell(a, base - 54 - h, rx - 3, 3), P["under"], .8)
    cv.fill(cv.rect(22, base - 40, W - 22, base - 30), P["plank"], 2)
    for k in range(30):
        a = 26 + k * (W - 54) / 30
        cv.fill(cv.rect(a, base - 38, a + 6, base - 31), P["plaster"], 6.6)
        if k % 7 in (0, 1, 3, 4, 5):
            cv.fill(cv.rect(a + 6, base - 38, a + 8, base - 34), P["under"], .5)
    for s in (-1, 1):
        a = cx + s * (W // 2 - 24)
        cv.fill(cv.ell(a, base - 70, 18, 18), P["leaf2"], cv.ball(a, base - 70, 19, None, 1.4, 6.6))
        for q in range(3):
            hoop(cv, a, base - 70, 14 - q * 5, 14 - q * 5, P["leaf2"], 2, 2)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14))


def ship_pump(P, fw, fh, seed, **o):
    cv = Cv(76, 84, seed)
    cx, base = 38, 78
    box3(cv, 10, 66, base, 12, 8, P["plank"], None, 4.2)
    cyl3(cv, cx - 8, base - 14, 12, 34, 4, P["roof"], 4.6, None, P["under"])
    cv.fill(cv.rect(cx - 22, base - 36, cx + 6, base - 33), P["accent"], 5)
    pipe(cv, [(cx + 4, base - 30), (cx + 22, base - 30), (cx + 22, base - 10)], 8, P["roof2"])
    cv.fill(cv.line([(cx - 8, base - 50), (cx - 8, base - 64)], 3), P["stone"], 5)
    cv.fill(cv.line([(cx - 28, base - 70), (cx + 20, base - 58)], 4), P["plank"], 4.8)
    hoop(cv, cx + 22, base - 46, 10, 10, P["rose"], 4.8, 3)
    cv.fill(cv.line([(cx + 12, base - 46), (cx + 32, base - 46)], 2) | cv.line([(cx + 22, base - 56), (cx + 22, base - 36)], 2), P["rose"], 4)
    return finish(cv, P, cx, base, ("rect", 28, 8))


def pipe_stack(P, fw, fh, seed, **o):
    cv = Cv(60, 124, seed)
    cx, base = 30, 117
    pipe(cv, [(cx - 10, 6), (cx - 10, base - 6)], 11, P["roof2"])
    pipe(cv, [(cx + 8, 6), (cx + 8, 50), (cx + 20, 50), (cx + 20, base - 4)], 8, P["roof"])
    for yy in (30, 70, 98):
        cv.fill(cv.rect(cx - 18, yy, cx - 2, yy + 4), P["accent"], cv.grad(cx - 18, 0, cx - 2, 0, 6, 2))
    hoop(cv, cx - 10, 84, 11, 11, P["rose"], 4.6, 3)
    cv.fill(cv.ell(cx - 10, 84, 3), P["accent"], 6)
    cv.fill(cv.rect(cx - 22, base - 8, cx + 28, base), P["stone"], 4.4)
    return finish(cv, P, cx, base, (22, 6))


def cargo_net(P, fw, fh, seed, **o):
    W, H = fw * T + 10, 60
    cv = Cv(W, H, seed)
    base = H - 6
    box3(cv, 6, 34, base, 20, 8, P["plank"], None, 4.4, tex_plank(H, W, 7, 2, True) * .6)
    cyl3(cv, 52, base - 2, 13, 26, 5, P["plank"], 4.4)
    box3(cv, 18, 46, base - 26, 12, 7, P["plank"], None, 4.8)
    al = cv.a[..., 3] > 0
    y, x = xy(cv)
    net = al & (((x + y) % 9 == 0) | ((x - y) % 9 == 0))
    cv.fill(net, P["field"], 5.4)
    cv.fill(al & (((x + y) % 9 == 1)) & shift(net, 0, 1), P["trunk"], 1)
    return finish(cv, P, W // 2, base, ("rect", fw * 14, 10), "trunk")


def hammock(P, fw, fh, seed, **o):
    W, H = fw * T + 6, 66
    cv = Cv(W, H, seed)
    base = H - 6
    for a in (9, W - 9):
        cv.fill(cv.rect(a - 4, base - 52, a + 3, base), P["plank"], cv.grad(a - 4, 0, a + 3, 0, 5.4, 2))
    c = P[("roof", "roof2", "rose", "leaf")[seed % 4]]
    pts = sag(10, base - 44, W - 10, base - 44, 26)
    low = sag(10, base - 42, W - 10, base - 42, 40)
    cv.fill(cv.poly(pts + low[::-1]), c, cv.grad(0, base - 44, 0, base - 4, 5.6, 2.2) + ((xy(cv)[1] // 7) % 2) * .9)
    cv.fill(cv.ell(28, base - 30, 11, 5), P["plaster"], 5.6)
    cv.fill(cv.line(pts, 2), P["field"], 4.4)
    return finish(cv, P, W // 2, base, ("rect", fw * 14, 6), "trunk")


def ship_column(P, fw, fh, seed, **o):
    cv = Cv(60, 132, seed)
    cx, base = 30, 124
    y, x = xy(cv)
    cv.fill(cv.rect(cx - 9, 8, cx + 9, base), P["plank"], cv.grad(cx - 9, 0, cx + 9, 0, 5.6, 1.8) + tex_plank(132, 60, 6, seed, True) * .6)
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 9, 10), (cx + s * 24, 10), (cx + s * 9, 38)]), P["plank"], 4 - s)
    for yy in (44, 92):
        cv.fill(cv.rect(cx - 11, yy, cx + 11, yy + 6), P["stone"], cv.grad(cx - 11, 0, cx + 11, 0, 6, 2))
        cv.fill(cv.ell(cx - 6, yy + 3, 1.5) | cv.ell(cx + 6, yy + 3, 1.5), P["accent"], 5)
    cv.fill(cv.rect(cx - 13, base - 8, cx + 13, base), P["plank"], 2.6)
    n = noise(132, 60, 7, seed, 2)
    cv.fill((cv.a[..., 3] > 0) & (n > .6) & (y > base - 50), P[("leaf", "moss", "leaf2")[seed % 3]], 4.6 + (n - .6) * 10)
    cv.fill(cv.line(sag(cx - 12, 60, cx + 12, 62, 8), 2), P["field"], 4)
    return finish(cv, P, cx, base, (14, 5), "trunk")


def coral_lamp(P, fw, fh, seed, **o):
    cv = Cv(48, 70, seed)
    cx, base = 24, 64
    c = P[("leaf", "leaf2", "leaf3")[seed % 3]]
    for k, (dx, dy) in enumerate(((-14, 30), (-6, 40), (8, 38), (15, 26))):
        cv.fill(cv.line([(cx, base), (cx + dx * .5, base - dy * .5), (cx + dx, base - dy)], 5), c, 4.6 - k * .5)
        cv.fill(cv.ell(cx + dx, base - dy, 4), c, 6.2)
    cv.fill(cv.ell(cx, base - 46, 11, 12), P["accent"], cv.ball(cx, base - 46, 11, 12, 3, 8.6))
    cv.fill(cv.ell(cx - 3, base - 50, 3, 4), P["accent"], 8)
    rubble(cv, cx - 14, cx + 14, base + 1, P["stone"], seed, 5)
    return finish(cv, P, cx, base, (14, 4))


# ---------------------------------------------------------------- V. Lò rèn
def core_furnace(P, fw, fh, seed, **o):
    """Lò lõi: tháp sắt có tim lửa."""
    W, H = fw * T + 10, 206
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    tx = tex_brick(H, W, 22, 14, 3, -1.4, .7)
    m = cv.poly([(cx - 104, base), (cx + 104, base), (cx + 78, base - 130), (cx + 44, base - 168), (cx - 44, base - 168), (cx - 78, base - 130)])
    cv.fill(m, P["cliff"], cv.grad(cx - 104, 0, cx + 104, 0, 5.6, 2.2) + tx * .8)
    for yy, hw in ((base - 14, 102), (base - 72, 92), (base - 130, 80)):
        cv.fill(cv.rect(cx - hw, yy, cx + hw, yy + 8), P["stone"], cv.grad(cx - hw, 0, cx + hw, 0, 6.2, 2.6))
        for q in range(-hw + 8, hw, 16):
            cv.fill(cv.ell(cx + q, yy + 4, 2), P["stone"], 6.6)
    ring = cv.ell(cx, base - 84, 50, 48)
    cv.fill(ring, P["stone"], cv.ball(cx, base - 84, 52, 50, 1.2, 6.6))
    hole = cv.ell(cx, base - 84, 40, 38)
    cv.fill(hole, P["under"], .6)
    d = np.hypot((x - cx) / 40, (y - base + 84) / 38)
    n = noise(H, W, 8, 5, 2)
    cv.fill(hole & (d < .98), P["water"], 6.8 - d * 4.4 + (n - .5) * 3 + bayer(H, W))
    cv.fill(cv.poly([(cx, base - 110), (cx + 22, base - 90), (cx, base - 58), (cx - 22, base - 90)]), P["accent"], cv.ball(cx, base - 86, 24, 28, 3.4, 8.4))
    for k in range(8):
        a = math.pi * k / 4 + .4
        cv.fill(cv.line([(cx + math.cos(a) * 40, base - 84 + math.sin(a) * 38), (cx + math.cos(a) * 28, base - 84 + math.sin(a) * 27)], 5), P["stone"], 3)
    for s in (-1, 1):
        pipe(cv, [(cx + s * 70, base - 120), (cx + s * 96, base - 120), (cx + s * 96, base - 20)], 13, P["stone"], 4)
        cyl3(cv, cx + s * 26, base - 168, 12, 22, 4, P["cliff"], 4.2, None, P["water"])
    crk = (np.abs(noise(H, W, 26, 9, 2) - .5) < .02) & m & ~ring & (y > base - 120)
    cv.fill(crk, P["water"], 5)
    return finish(cv, P, cx, base, ("rect", fw * 15, 18))


def armor_colossus(P, fw, fh, seed, **o):
    """Bộ giáp khổng lồ rỗng ruột quỳ gối, kiếm cắm đất."""
    W, H = fw * T + 10, 250
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    S = P["stone"]
    cv.fill(cv.rect(cx - 130, base - 16, cx + 130, base), P["cliff"], cv.grad(cx - 130, 0, cx + 130, 0, 5.4, 2.4) + tex_brick(H, W, 24, 8, 3, -1.2, .6))
    cape = cv.poly([(cx - 60, base - 176), (cx + 60, base - 176), (cx + 106, base - 18), (cx - 106, base - 18)])
    cv.fill(cape, P["rose"], 3.0 + np.sin((x - cx) * .12) * 1.2 - (y - base + 176) / 176 * .6 + bayer(H, W) * .5)
    for s in (-1, 1):
        # chân quỳ
        cv.fill(cv.ell(cx + s * 52, base - 46, 40, 30), S, cv.ball(cx + s * 52, base - 46, 42, 32, 1, 6))
        cv.fill(cv.rect(cx + s * 52 - 24, base - 42, cx + s * 52 + 24, base - 16), S, cv.grad(cx + s * 52 - 24, 0, cx + s * 52 + 24, 0, 5.4, 2))
        cv.fill(cv.poly([(cx + s * 52 - 18, base - 60), (cx + s * 52 + 18, base - 60), (cx + s * 52, base - 34)]), P["accent"], 4)
    cv.fill(cv.poly([(cx - 62, base - 170), (cx + 62, base - 170), (cx + 46, base - 74), (cx - 46, base - 74)]), S, cv.grad(cx - 62, base - 170, cx + 62, base - 74, 6.2, 2))
    cv.fill(cv.poly([(cx - 14, base - 168), (cx + 14, base - 168), (cx + 10, base - 76), (cx - 10, base - 76)]), S, 5.4)
    for yy in (base - 100, base - 86):
        cv.fill(cv.rect(cx - 50, yy, cx + 50, yy + 4), P["cliff"], 2)
    cv.fill(cv.poly([(cx, base - 156), (cx + 20, base - 138), (cx, base - 112), (cx - 20, base - 138)]), P["accent"], cv.ball(cx, base - 136, 22, 26, 2, 8))
    glow(cv, cx, base - 136, 44, P["water"], 1.6)
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 72, base - 160, 32, 26), S, cv.ball(cx + s * 72, base - 160, 34, 28, 1, 6.8))
        hoop(cv, cx + s * 72, base - 160, 30, 24, P["accent"], 4.4, 3)
        cv.fill(cv.poly([(cx + s * 72, base - 188), (cx + s * 82, base - 210), (cx + s * 92, base - 178)]), S, 5 - s)
        cv.fill(cv.poly([(cx + s * 56, base - 144), (cx + s * 92, base - 144), (cx + s * 50, base - 92), (cx + s * 22, base - 100)]), S, 4.6 - s * .8)
    # mũ
    cv.fill(cv.ell(cx, base - 196, 28, 32), S, cv.ball(cx, base - 196, 30, 34, 1.2, 6.8))
    cv.fill(cv.poly([(cx - 22, base - 202), (cx + 22, base - 202), (cx + 15, base - 190), (cx, base - 186), (cx - 15, base - 190)]), P["under"], .4)
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 5, base - 199), (cx + s * 16, base - 198), (cx + s * 8, base - 193)]), P["water"], 6.6)
        cv.fill(cv.poly([(cx + s * 20, base - 214), (cx + s * 46, base - 240), (cx + s * 28, base - 202)]), P["accent"], 4.6 - s)
    cv.fill(cv.rect(cx - 2, base - 190, cx + 2, base - 168), S, 2)
    # kiếm
    cv.fill(cv.poly([(cx - 9, base - 88), (cx + 9, base - 88), (cx + 7, base - 8), (cx, base + 2), (cx - 7, base - 8)]), P["plaster"], cv.grad(cx - 9, 0, cx + 9, 0, 7, 3))
    cv.fill(cv.rect(cx - 30, base - 94, cx + 30, base - 86), P["accent"], cv.grad(cx - 30, 0, cx + 30, 0, 6, 2.6))
    cv.fill(cv.rect(cx - 4, base - 116, cx + 4, base - 94), P["trunk"], 3)
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 8, base - 104, 14, 11), S, cv.ball(cx + s * 8, base - 104, 14, 11, 1.4, 6.4))
    return finish(cv, P, cx, base, ("rect", fw * 15, 18))


def weapon_rack(P, fw, fh, seed, **o):
    W, H = fw * T + 4, 84
    cv = Cv(W, H, seed)
    base = H - 6
    r = random.Random(seed)
    for a in (8, W - 8):
        cv.fill(cv.rect(a - 3, base - 58, a + 3, base), P["plank"], cv.grad(a - 3, 0, a + 3, 0, 5.4, 2))
    for k in range(5):
        a = 22 + k * 13
        q = r.randint(0, 3)
        cv.fill(cv.rect(a - 1, base - 66, a + 1, base - 6), P["trunk"], 4)
        if q == 0:
            cv.fill(cv.poly([(a - 4, base - 62), (a, base - 78), (a + 4, base - 62)]), P["plaster"], 6)
        elif q == 1:
            cv.fill(cv.poly([(a, base - 74), (a + 11, base - 70), (a + 9, base - 54), (a, base - 58)]), P["plaster"], 5.4)
        elif q == 2:
            cv.fill(cv.rect(a - 3, base - 56, a + 3, base - 8), P["plaster"], cv.grad(a - 3, 0, a + 3, 0, 6.8, 3))
            cv.fill(cv.rect(a - 7, base - 58, a + 7, base - 55), P["accent"], 4.6)
        else:
            cv.fill(cv.ell(a, base - 68, 7, 7), P["stone"], cv.ball(a, base - 68, 7, None, 1.4, 6.6))
    for yy in (base - 48, base - 18):
        cv.fill(cv.rect(6, yy, W - 6, yy + 4), P["plank"], 5)
        cv.fill(cv.rect(6, yy + 4, W - 6, yy + 5), P["plank"], 1.4)
    return finish(cv, P, W // 2, base, ("rect", fw * 14, 8))


def mold_block(P, fw, fh, seed, **o):
    """Khuôn đúc: khối đá có lòng hình vũ khí, vài khuôn còn nóng."""
    W, H = fw * T + 4, 56
    cv = Cv(W, H, seed)
    x0, x1, yb = 4, W - 4, H - 6
    box3(cv, x0, x1, yb, 18, 24, P["cliff"], P["stone"], 4.0, tex_brick(H, W, 26, 10, seed + 1, -1, .5))
    hot = P["water"] if seed % 2 else P["under"]
    tone = 5.4 if seed % 2 else 1
    cy = yb - 31
    cx = W // 2
    if seed % 3 == 0:
        m = cv.poly([(cx - 34, cy), (cx - 26, cy - 5), (cx + 20, cy - 5), (cx + 20, cy + 5), (cx - 26, cy + 5)]) | cv.rect(cx + 18, cy - 9, cx + 22, cy + 9) | cv.rect(cx + 22, cy - 2, cx + 36, cy + 2)
    elif seed % 3 == 1:
        m = cv.ell(cx, cy, 20, 10)
    else:
        m = cv.poly([(cx - 30, cy - 8), (cx + 30, cy - 8), (cx + 14, cy + 8), (cx - 14, cy + 8)])
    cv.fill(m, hot, tone + (noise(H, W, 5, seed) - .5) * 2)
    return finish(cv, P, W // 2, yb, ("rect", fw * 14, 10))


def big_bellows(P, fw, fh, seed, **o):
    W, H = fw * T + 4, 90
    cv = Cv(W, H, seed)
    base = H - 6
    y, x = xy(cv)
    box3(cv, 8, W - 8, base, 10, 6, P["plank"], None, 4)
    m = cv.poly([(14, base - 18), (W - 34, base - 34), (W - 34, base - 46), (14, base - 72)])
    cv.fill(m, P["trunk"], 4.2 + np.sin((x - 14) * .5) * 1.4 - (y - base + 72) / 60 * 1.6)
    cv.fill(cv.poly([(10, base - 74), (W - 32, base - 48), (W - 32, base - 42), (10, base - 66)]), P["plank"], 5.4)
    cv.fill(cv.poly([(10, base - 12), (W - 32, base - 30), (W - 32, base - 36), (10, base - 20)]), P["plank"], 3)
    cv.fill(cv.poly([(W - 34, base - 48), (W - 10, base - 42), (W - 10, base - 36), (W - 34, base - 30)]), P["stone"], cv.grad(0, base - 48, 0, base - 30, 6.4, 2))
    cv.fill(cv.rect(W - 11, base - 43, W - 6, base - 35), P["water"], 5.6)
    cv.fill(cv.line([(16, base - 70), (4, base - 84)], 4), P["plank"], 4.4)
    for k in range(4):
        cv.fill(cv.ell(22 + k * 16, base - 68 + k * 4, 2), P["accent"], 6)
    return finish(cv, P, W // 2, base, ("rect", fw * 14, 12))


def casting_pot(P, fw, fh, seed, **o):
    W, H = fw * T + 8, 120
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    for s in (-1, 1):
        a = cx + s * 40
        cv.fill(cv.rect(a - 4, base - 98, a + 4, base), P["stone"], cv.grad(a - 4, 0, a + 4, 0, 5.6, 1.8))
        cv.fill(cv.rect(a - 9, base - 6, a + 9, base), P["stone"], 3.6)
    cv.fill(cv.rect(cx - 48, base - 104, cx + 48, base - 96), P["stone"], 4.6)
    for q in range(base - 96, base - 70, 6):
        cv.fill(cv.ell(cx - 24, q, 3) | cv.ell(cx + 24, q, 3), P["stone"], 5)
    y, x = xy(cv)
    u = (x - cx) / 32
    body = cv.poly([(cx - 34, base - 66), (cx + 34, base - 66), (cx + 24, base - 18), (cx - 24, base - 18)])
    cv.fill(body, P["cliff"], 5 - np.abs(u + .4) * 2.6 + bayer(H, W) * .5)
    cv.fill(cv.rect(cx - 34, base - 52, cx + 34, base - 47) & body, P["stone"], 5 - u * 1.4)
    cv.fill(cv.ell(cx, base - 66, 34, 9), P["stone"], 5.4)
    cv.fill(cv.ell(cx, base - 66, 29, 7), P["water"], 5.4 + (noise(H, W, 6, 2) - .5) * 4)
    cv.fill(cv.rect(cx + 20, base - 66, cx + 24, base - 40), P["water"], 6)
    return finish(cv, P, cx, base, ("rect", fw * 14, 14))


def chain_column(P, fw, fh, seed, **o):
    cv = Cv(60, 136, seed)
    cx, base = 30, 128
    y, x = xy(cv)
    cv.fill(cv.rect(cx - 12, 8, cx + 12, base), P["stone"], cv.grad(cx - 12, 0, cx + 12, 0, 5.8, 1.6) + tex_brick(136, 60, 24, 18, seed + 1, -1.4, .4))
    for yy in (10, 56, base - 14):
        cv.fill(cv.rect(cx - 15, yy, cx + 15, yy + 8), P["cliff"], cv.grad(cx - 15, 0, cx + 15, 0, 6, 2))
        for q in (-11, 0, 11):
            cv.fill(cv.ell(cx + q, yy + 4, 1.8), P["stone"], 7)
    for k in range(15):
        a = cx + (-1) ** seed * (-14 + k * 2)
        hoop(cv, a, 24 + k * 6, 4, 3, P["stone"], 6 - (k % 2) * 2, 2)
    cv.fill((np.abs(noise(136, 60, 14, seed) - .5) < .03) & (np.abs(x - cx) < 11) & (y > 70) & (y < base - 14), P["water"], 5)
    return finish(cv, P, cx, base, (18, 6))


def coal_heap(P, fw, fh, seed, **o):
    W, H = fw * T + 10, 46
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 5
    r = random.Random(seed)
    for k in range(40):
        f = r.uniform(-1, 1)
        b = base - r.random() * (1 - abs(f)) * 26 - 3
        s = r.uniform(3, 6.4)
        a = cx + f * W * .42
        hot = r.random() < .16
        cv.fill(cv.ell(a, b, s, s * .8), P["water" if hot else "under"], cv.ball(a, b, s, s * .8, 1.6, 6.4 if hot else 5.2))
    return finish(cv, P, cx, base, (W * .4, 6))


# ---------------------------------------------------------------- VI. Hang ru
def moon_cradle(P, fw, fh, seed, **o):
    """Nôi trăng lưỡi liềm treo dưới mái rễ, màn sao."""
    W, H = fw * T + 10, 210
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    y, x = xy(cv)
    for s in (-1, 1):
        root(cv, bez((cx + s * 104, base), (cx + s * 112, base - 90), (cx + s * 80, base - 180), (cx + s * 6, base - 186)), 12, 7, P, 1, 6)
        pts = sag(cx + s * 20, base - 180, cx + s * 92, base - 60, 24)
        cv.fill(cv.poly([(cx + s * 4, base - 182)] + pts + [(cx + s * 98, base - 6), (cx + s * 66, base - 6), (cx + s * 58, base - 80)]), P["rose"], 4 + np.sin((x - cx) * .32) * 1.2 - (y - base + 180) / 200 * 1.4)
    cv.fill(cv.line([(cx - 50, base - 84), (cx - 10, base - 176)], 2) | cv.line([(cx + 50, base - 84), (cx + 10, base - 176)], 2), P["accent"], 4)
    moon = cv.ell(cx, base - 70, 66, 50) & ~cv.ell(cx, base - 100, 60, 46)
    cv.fill(moon, P["accent"], cv.ball(cx, base - 64, 68, 54, 2, 8))
    cv.fill(cv.ell(cx, base - 64, 44, 13), P["plaster"], 5.6 + (noise(H, W, 9, 2) - .5) * 2)
    cv.fill(cv.ell(cx - 22, base - 70, 14, 8), P["field"], 6.6)
    cv.fill(cv.poly([(cx - 40, base - 62), (cx + 44, base - 62), (cx + 38, base - 46), (cx - 34, base - 46)]), P["roof2"], cv.grad(0, base - 62, 0, base - 46, 5.4, 3) + (((x // 10) + (y // 8)) % 2) * .9)
    for k, (dx, dy) in enumerate(((-70, 150), (70, 146), (-34, 168), (36, 170), (0, 150))):
        a, b = cx + dx, base - dy + 18
        cv.fill(cv.line([(a, b - 22), (a, b)], 1), P["accent"], 3)
        cv.fill(cv.poly([(a, b - 6), (a + 2, b - 2), (a + 6, b), (a + 2, b + 2), (a, b + 6), (a - 2, b + 2), (a - 6, b), (a - 2, b - 2)]), P["accent"], 7.4)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14), "trunk")


def story_tree(P, fw, fh, seed, **o):
    """Cây kể chuyện: thân rỗng thành giá sách, tán lá trong hang."""
    W, H = fw * T + 90, 250
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = xy(cv)
    for s in (-1, 1):
        for k, dx in enumerate((104, 70, 40)):
            root(cv, bez((cx + s * 26, base - 90), (cx + s * 34, base - 40), (cx + s * dx * .6, base - 16), (cx + s * dx, base + k * 2 - 2)), 13, 4, P, .8, 5.4)
    n = noise(H, W, 9, 4, 2) - .5
    half = 46 + np.clip((y - base + 60) / 60, 0, 1) ** 2 * 26
    body = (np.abs(x - cx) < half + n * 6) & (y < base - 4) & (y > base - 160)
    cv.fill(body, P["trunk"], 4.6 - np.abs((x - cx) / half + .35) * 2.6 + np.sin((x - cx) * .4 + n * 7) * .9)
    hole = (cv.ell(cx, base - 60, 32, 46) | cv.rect(cx - 32, base - 60, cx + 32, base - 14)) & (y < base - 12)
    cv.fill(hole, P["under"], 1.2)
    r = random.Random(4)
    for j in range(4):
        yy = base - 84 + j * 22
        cv.fill(cv.rect(cx - 34, yy + 10, cx + 34, yy + 13) & hole, P["plank"], 5.2)
        a = cx - 30
        while a < cx + 28:
            w, h = r.randint(3, 6), r.randint(10, 15)
            cv.fill(cv.rect(a, yy + 10 - h, a + w - 1, yy + 9) & hole, P[r.choice(("roof", "roof2", "leaf2", "accent", "rose", "plaster"))], r.uniform(3.4, 6))
            a += w + (r.random() < .2) * 4
    tops = sorted(((cx + r.uniform(-112, 112), 24 + r.uniform(0, 66)) for _ in range(52)), key=lambda q: q[1])
    for k, (a, b) in enumerate(tops):
        s = r.uniform(18, 30)
        cv.fill(cv.ell(a, b + 22, s, s * .72), P["leaf"], cv.ball(a, b + 22, s + 1, s * .76, 1.2, 6.4) + (noise(H, W, 5, k) - .5) * 2.6)
    for k in range(26):
        a, b = cx + r.uniform(-112, 112), 36 + r.uniform(0, 80)
        cv.fill(cv.ell(a, b, 2) & (cv.a[..., 3] > 0), P["accent"], 7.6)
    return finish(cv, P, cx, base, ("rect", fw * 14, 20), "trunk")


def child_bed(P, fw, fh, seed, **o):
    cv = Cv(76, 92, seed)
    x0, x1, yb = 8, 68, 86
    y, x = xy(cv)
    cv.fill(cv.rect(x0, yb - 78, x1, yb - 44), P["plank"], cv.grad(x0, 0, x1, 0, 5.4, 2.8) + tex_plank(92, 76, 9, seed, True) * .5)
    cv.fill(cv.ell((x0 + x1) / 2, yb - 78, 30, 8), P["plank"], 5.6)
    cv.fill(cv.rect(x0, yb - 52, x1, yb - 14), P["plaster"], 5.4)
    cv.fill(cv.ell((x0 + x1) / 2, yb - 48, 20, 8), P["field"], cv.ball((x0 + x1) / 2, yb - 48, 20, 8, 3, 7.4))
    c = P[("rose", "roof2", "leaf2", "blossom")[seed % 4]]
    q = cv.rect(x0, yb - 38, x1, yb - 12)
    cv.fill(q, c, cv.grad(0, yb - 38, 0, yb - 12, 5.6, 3.4) + ((((x - x0) // 10) + ((y - yb) // 9)) % 2) * 1.1)
    cv.fill(cv.rect(x0, yb - 40, x1, yb - 36), P["plaster"], 6.4)
    cv.fill(cv.rect(x0, yb - 14, x1, yb - 2), P["plank"], cv.grad(x0, 0, x1, 0, 5, 2.6))
    cv.fill(cv.rect(x0, yb - 15, x1, yb - 13), P["plank"], 6.4)
    for a in (x0, x1 - 4):
        cv.fill(cv.rect(a, yb - 22, a + 4, yb), P["plank"], 4.4)
        cv.fill(cv.ell(a + 2, yb - 23, 3), P["plank"], 6)
    if seed % 2:
        cv.fill(cv.ell(x0 + 14, yb - 34, 6, 6), P["plank"], cv.ball(x0 + 14, yb - 34, 6, None, 2.4, 6.4))
        cv.fill(cv.ell(x0 + 9, yb - 40, 2.5) | cv.ell(x0 + 19, yb - 40, 2.5), P["plank"], 4.6)
    return finish(cv, P, 38, yb, ("rect", 30, 12), "trunk")


def tall_mirror(P, fw, fh, seed, **o):
    cv = Cv(72, 108, seed)
    cx, base = 36, 101
    m = cv.ell(cx, base - 56, 26, 42)
    cv.fill(m, P["plank"], cv.ball(cx, base - 56, 27, 43, 1.6, 6.4))
    g = cv.ell(cx, base - 56, 20, 36)
    cv.fill(g, P["roof2"], cv.grad(cx - 18, base - 90, cx + 18, base - 24, 6.8, 2.2))
    cv.fill(cv.line([(cx - 20, base - 40), (cx + 8, base - 88)], 4) & g, P["plaster"], 6.6)
    for s in (-1, 1):
        cv.fill(cv.line([(cx + s * 27, base - 70), (cx + s * 30, base - 6)], 4), P["plank"], 4.6 - s)
        cv.fill(cv.rect(cx + s * 30 - 8, base - 5, cx + s * 30 + 8, base), P["plank"], 3.4)
    cv.fill(cv.rect(cx - 30, base - 16, cx + 30, base - 12), P["plank"], 3.6)
    cv.fill(cv.ell(cx, base - 98, 6, 5), P["accent"], 5.6)
    return finish(cv, P, cx, base, (26, 6), "trunk")


def toy_chest(P, fw, fh, seed, **o):
    cv = Cv(76, 64, seed)
    x0, x1, yb = 8, 68, 58
    cv.fill(cv.rect(x0, yb - 36, x1, yb - 24), P["under"], 1.2)
    for k, (a, c) in enumerate(((18, "rose"), (30, "leaf2"), (43, "accent"), (56, "roof2"))):
        cv.fill(cv.ell(a, yb - 32, 8, 8), P[c], cv.ball(a, yb - 32, 8, None, 1.8, 6.8))
    cv.fill(cv.poly([(34, yb - 34), (40, yb - 54), (46, yb - 34)]), P["leaf"], 4.6)
    cv.fill(cv.rect(x0, yb - 26, x1, yb), P["plank"], cv.grad(x0, 0, x1, 0, 5.2, 2.6) + tex_plank(64, 76, 9, seed, False) * .6)
    cv.fill(cv.rect(x0, yb - 27, x1, yb - 25), P["plank"], 6.4)
    for a in (x0, x1 - 5, 35):
        cv.fill(cv.rect(a, yb - 26, a + 5, yb), P["accent"], 3.6)
    for a, b in ((14, 2), (62, 0)):
        box3(cv, a - 5, a + 5, yb + b, 8, 3, P[("blossom", "leaf3")[b // 2]], None, 4.4)
    return finish(cv, P, 38, yb + 1, ("rect", 30, 8), "trunk")


def rocking_horse(P, fw, fh, seed, **o):
    cv = Cv(76, 76, seed)
    cx, base = 38, 70
    c = P[("plank", "plaster", "roof2")[seed % 3]]
    cv.fill(cv.ell(cx, base - 20, 34, 20) & ~cv.ell(cx, base - 24, 34, 20) & (xy(cv)[0] > base - 12), P["roof"], 4.2)
    for a in (cx - 18, cx - 10, cx + 8, cx + 16):
        cv.fill(cv.line([(a, base - 28), (a + (4 if a > cx else -4), base - 5)], 4), c, 3.6)
    cv.fill(cv.ell(cx, base - 32, 22, 11), c, cv.ball(cx, base - 32, 22, 12, 1.6, 6.4))
    cv.fill(cv.poly([(cx + 10, base - 36), (cx + 22, base - 60), (cx + 30, base - 58), (cx + 22, base - 28)]), c, cv.grad(cx + 10, 0, cx + 30, 0, 5.6, 3))
    cv.fill(cv.ell(cx + 28, base - 56, 10, 6), c, cv.ball(cx + 28, base - 56, 10, 6, 2, 6.6))
    cv.fill(cv.poly([(cx + 20, base - 60), (cx + 22, base - 70), (cx + 26, base - 61)]), c, 5)
    cv.fill(cv.line([(cx + 18, base - 62), (cx + 10, base - 38)], 4), P["roof"], 4.6)
    cv.fill(cv.line([(cx - 21, base - 36), (cx - 30, base - 22)], 4), P["roof"], 4.4)
    cv.fill(cv.rect(cx - 8, base - 44, cx + 8, base - 34), P["rose"], 4.8)
    cv.fill(cv.rect(cx + 28, base - 58, cx + 29, base - 57), P["under"], 0)
    return finish(cv, P, cx, base, (28, 6), "trunk")


def desk_row(P, fw, fh, seed, **o):
    W, H = fw * T + 4, 56
    cv = Cv(W, H, seed)
    yb = H - 6
    for k in range(2):
        x0 = 5 + k * (W // 2)
        x1 = x0 + W // 2 - 10
        legs(cv, x0 + 2, x1 - 2, yb, 18, P["plank"], 3)
        cv.fill(cv.poly([(x0 + 3, yb - 36), (x1 - 3, yb - 36), (x1, yb - 18), (x0, yb - 18)]), P["plank"], cv.grad(x0, yb - 36, x1, yb - 18, 6, 4) + tex_plank(H, W, 7, seed, False) * .4)
        cv.fill(cv.rect(x0, yb - 18, x1, yb - 14), P["plank"], 2.6)
        if (seed + k) % 2:
            cv.fill(cv.poly([(x0 + 10, yb - 32), (x0 + 20, yb - 30), (x0 + 30, yb - 32), (x0 + 31, yb - 23), (x0 + 20, yb - 21), (x0 + 9, yb - 23)]), P["plaster"], 6)
            cv.fill(cv.rect(x0 + 20, yb - 30, x0 + 20, yb - 22), P["trunk"], 2)
        else:
            cv.fill(cv.rect(x0 + 8, yb - 30, x0 + 20, yb - 22), P["rose"], 4.6)
            cv.fill(cv.rect(x0 + 27, yb - 33, x0 + 31, yb - 27), P["roof2"], 4)
            cv.fill(cv.line([(x0 + 29, yb - 33), (x0 + 34, yb - 43)], 1), P["plaster"], 7)
    return finish(cv, P, W // 2, yb, ("rect", fw * 14, 8), "trunk")


def blanket_pile(P, fw, fh, seed, **o):
    W, H = fw * T + 8, 48
    cv = Cv(W, H, seed)
    base = H - 5
    y, x = xy(cv)
    for k in range(4):
        c = P[("rose", "roof2", "leaf2", "plaster", "blossom")[(seed + k) % 5]]
        a0, a1 = 6 + k * 3 + (k % 2) * 4, W - 6 - k * 4
        b = base - k * 8
        m = cv.rect(a0 + 3, b - 10, a1 - 3, b) | cv.ell(a0 + 4, b - 5, 5, 5) | cv.ell(a1 - 4, b - 5, 5, 5)
        cv.fill(m, c, cv.grad(0, b - 10, 0, b, 6, 2.6) + ((x // 8) % 2) * .6)
    cv.fill(cv.ell(W // 2 + 6, base - 38, 15, 6), P["field"], cv.ball(W // 2 + 6, base - 38, 15, 6, 3, 7.2))
    return finish(cv, P, W // 2, base, (W * .42, 6), "trunk")


def coat_rack(P, fw, fh, seed, **o):
    cv = Cv(52, 92, seed)
    cx, base = 26, 86
    cv.fill(cv.rect(cx - 2, base - 78, cx + 2, base), P["plank"], cv.grad(cx - 2, 0, cx + 2, 0, 5.4, 2.4))
    for s in (-1, 1):
        cv.fill(cv.line([(cx, base - 6), (cx + s * 14, base)], 4), P["plank"], 3.4)
        cv.fill(cv.line([(cx, base - 70), (cx + s * 14, base - 78)], 3), P["plank"], 4.6)
        c = P[("rose", "roof2", "leaf2", "blossom")[(seed + (s > 0)) % 4]]
        cv.fill(cv.poly([(cx + s * 6, base - 74), (cx + s * 16, base - 74), (cx + s * 20, base - 34), (cx + s * 4, base - 34)]), c, cv.grad(cx - 20, 0, cx + 20, 0, 5.4, 2.6))
    cv.fill(cv.ell(cx, base - 82, 8, 5) | cv.rect(cx - 12, base - 80, cx + 12, base - 78), P["roof"], 4.6)
    return finish(cv, P, cx, base, (14, 4), "trunk")


def night_lamp(P, fw, fh, seed, **o):
    cv = Cv(44, 72, seed)
    cx, base = 22, 66
    legs(cv, cx - 12, cx + 12, base, 20, P["plank"], 3)
    cv.fill(cv.rect(cx - 14, base - 26, cx + 14, base - 18), P["plank"], 5)
    cv.fill(cv.rect(cx - 2, base - 36, cx + 2, base - 26), P["accent"], 4)
    cv.fill(cv.poly([(cx - 7, base - 58), (cx + 7, base - 58), (cx + 13, base - 36), (cx - 13, base - 36)]), P["accent"], cv.grad(0, base - 58, 0, base - 36, 5.6, 8))
    for k in (-5, 2):
        cv.fill(cv.poly([(cx + k, base - 52), (cx + k + 3, base - 48), (cx + k, base - 44), (cx + k - 3, base - 48)]), P["rose"], 4.6)
    return finish(cv, P, cx, base, (14, 4), "trunk")


# ---------------------------------------------------------------- VII. Tháp chuông
def great_bell(P, fw, fh, seed, **o):
    """Quả chuông lớn treo trên khung đá sao."""
    W, H = fw * T + 10, 220
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    for s in (-1, 1):
        a = cx + s * 92
        column(cv, a, base - 176, base - 8, 24, P["stone"], 6)
        cv.fill(cv.rect(a - 20, base - 10, a + 20, base), P["stone"], cv.grad(a - 20, 0, a + 20, 0, 6, 2.8))
        cv.fill(cv.rect(a - 12, base - 130, a + 12, base - 126) | cv.rect(a - 12, base - 60, a + 12, base - 56), P["accent"], 5)
    cv.fill(cv.poly([(cx - 116, base - 180), (cx + 116, base - 180), (cx + 96, base - 202), (cx - 96, base - 202)]), P["stone"], cv.grad(0, base - 202, 0, base - 180, 6.4, 3))
    cv.fill(cv.rect(cx - 116, base - 182, cx + 116, base - 178), P["accent"], 5.6)
    _bell(cv, cx, base - 164, 118, 112, P["plank"], P["accent"], 1.2, 7)
    y, x = xy(cv)
    for k in range(5):
        a, b = cx - 34 + k * 17, base - 104 + (k % 2) * 8
        cv.fill(cv.poly([(a, b - 6), (a + 2, b - 2), (a + 6, b), (a + 2, b + 2), (a, b + 6), (a - 2, b + 2), (a - 6, b), (a - 2, b - 2)]), P["accent"], 7.4)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14))


def crown_bell(P, fw, fh, seed, **o):
    """Chuông vua: chuông vàng giữa hai cánh pha lê, vầng sao."""
    W, H = fw * T + 10, 250
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    for k in range(13):
        a = math.pi * k / 12
        ln = 118 if k % 2 == 0 else 98
        c = (cx, base - 112)
        ux, uy = math.cos(a), -math.sin(a)
        cv.fill(cv.poly([(c[0] + ux * 60 - uy * 8, c[1] + uy * 60 + ux * 8), (c[0] + ux * ln, c[1] + uy * ln), (c[0] + ux * 60 + uy * 8, c[1] + uy * 60 - ux * 8)]), P["accent"], 5 - k * .18)
    for s in (-1, 1):
        for k, (dx, h, w) in enumerate(((130, 60, 18), (112, 96, 22), (92, 140, 26))):
            sp = shard(P, 40 + k, w, h, ("leaf3", "leaf2", "ground1")[k], 3).a
            cv.paste(sp, int(cx + s * dx - sp.shape[1] / 2), base - 4 - sp.shape[0])
        column(cv, cx + s * 66, base - 150, base - 12, 18, P["stone"], 5)
    cv.fill(cv.rect(cx - 84, base - 164, cx + 84, base - 152), P["stone"], cv.grad(cx - 84, 0, cx + 84, 0, 6.6, 3.6))
    _bell(cv, cx, base - 146, 104, 108, P["accent"], P["plank"], 1.4, 7.4)
    cv.fill(cv.rect(cx - 90, base - 14, cx + 90, base), P["stone"], cv.grad(cx - 90, 0, cx + 90, 0, 6.4, 3))
    cv.fill(cv.rect(cx - 90, base - 14, cx + 90, base - 12), P["accent"], 6)
    for k in range(3):
        a = cx - 30 + k * 30
        cv.fill(cv.poly([(a - 12, base - 164), (a, base - 188 - (k == 1) * 10), (a + 12, base - 164)]), P["accent"], 5.4)
        cv.fill(cv.ell(a, base - 190 - (k == 1) * 10, 4), P["plank"], 6)
    return finish(cv, P, cx, base, ("rect", fw * 15, 16))


def orrery(P, fw, fh, seed, **o):
    """Mô hình sao quay: vòng đồng và các hành tinh."""
    W, H = fw * T + 30, 130
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    cv.fill(cv.poly([(cx - 34, base), (cx + 34, base), (cx + 24, base - 14), (cx - 24, base - 14)]), P["stone"], cv.grad(cx - 34, 0, cx + 34, 0, 6, 2.6))
    cv.fill(cv.rect(cx - 4, base - 60, cx + 4, base - 14), P["accent"], cv.grad(cx - 4, 0, cx + 4, 0, 6, 2))
    c = (cx, base - 70)
    y, x = xy(cv)
    for k, (rx, ry, t) in enumerate(((56, 18, .0), (46, 40, .3), (30, 46, -.3))):
        u = (x - c[0]) * math.cos(t) + (y - c[1]) * math.sin(t)
        v = -(x - c[0]) * math.sin(t) + (y - c[1]) * math.cos(t)
        d = np.sqrt((u / rx) ** 2 + (v / ry) ** 2)
        cv.fill(np.abs(d - 1) < 2.2 / min(rx, ry), P["accent"], 5.4 - v / ry * 1.4)
        a = k * 2.1 + seed
        px, py = c[0] + math.cos(a) * rx * math.cos(t), c[1] + math.sin(a) * ry
        cv.fill(cv.ell(px, py, 6 + k), P[("leaf2", "leaf3", "blossom")[k]], cv.ball(px, py, 7 + k, None, 1.6, 7))
    cv.fill(cv.ell(c[0], c[1], 14), P["accent"], cv.ball(c[0], c[1], 14, None, 3, 8.4))
    return finish(cv, P, cx, base, ("rect", fw * 13, 12))


def frost_column(P, fw, fh, seed, **o):
    cv = Cv(58, 140, seed)
    cx, base = 29, 132
    column(cv, cx, 16, base, 20, P["stone"], 6)
    for yy in (22, base - 20):
        cv.fill(cv.rect(cx - 10, yy, cx + 10, yy + 3), P["accent"], cv.grad(cx - 10, 0, cx + 10, 0, 6.4, 2.4))
    y, x = xy(cv)
    u = (x - cx) / 10
    v = ((y + u * 8) % 34) < 4
    cv.fill(v & (np.abs(u) < 1) & (y > 30) & (y < base - 24), P["plank"], 5.4 - u * 1.4)
    for q in range(-12, 14, 5):
        cv.fill(cv.poly([(cx + q - 2, 18), (cx + q + 2, 18), (cx + q, 26 + (q * 7) % 9)]), P["ground1"], 6.6)
    for k, dx in enumerate((-19, 18)):
        s = shard(P, seed + k, 9, 20 + (seed * 3 + k * 5) % 12, "ground1", 2).a
        cv.paste(s, cx + dx - s.shape[1] // 2, base + 2 - s.shape[0])
    return finish(cv, P, cx, base, (20, 6))


def broken_bell(P, fw, fh, seed, **o):
    cv = Cv(84, 70, seed)
    cx, base = 40, 63
    y, x = xy(cv)
    a = .5 if seed % 2 else -.4
    u = (x - cx) * math.cos(a) + (y - base + 24) * math.sin(a)
    v = -(x - cx) * math.sin(a) + (y - base + 24) * math.cos(a)
    f = np.clip((u + 28) / 56, 0, 1)
    half = 13 + 16 * f ** 2.2
    m = (np.abs(v) < half) & (np.abs(u) < 28) & (y <= base)
    cv.fill(m, P["plank"], 4.8 - np.abs(v / half + .4) * 2.6 + bayer(70, 84) * .5)
    cv.fill(m & (np.abs(u - 14) < 2), P["accent"], 5)
    cv.fill(m & (u > 22), P["plank"], 6.2)
    crk = np.abs(v + np.sin(u * .4) * 4) < 1.2
    cv.fill(m & crk & (u > -4), P["under"], .4)
    rubble(cv, 12, 72, base + 1, P["plank"], seed, 5)
    return finish(cv, P, cx, base, (34, 7))


def wind_chime(P, fw, fh, seed, **o):
    cv = Cv(52, 96, seed)
    cx, base = 26, 89
    cv.fill(cv.rect(cx - 2, base - 82, cx + 2, base), P["stone"], cv.grad(cx - 2, 0, cx + 2, 0, 6, 2.4))
    cv.fill(cv.rect(cx - 10, base - 5, cx + 10, base), P["stone"], 4.4)
    cv.fill(cv.line([(cx - 20, base - 78), (cx, base - 84), (cx + 20, base - 78)], 3), P["stone"], 5.4)
    for k in range(5):
        a = cx - 18 + k * 9
        h = 18 + (k * 13 + seed * 5) % 20
        cv.fill(cv.line([(a, base - 78), (a, base - 70)], 1), P["accent"], 4)
        cv.fill(cv.rect(a - 1, base - 70, a + 2, base - 70 + h), P[("plank", "leaf2", "ground1")[k % 3]], cv.grad(a - 1, 0, a + 2, 0, 6.6, 3.2))
    cv.fill(cv.ell(cx, base - 85, 4), P["accent"], 6)
    return finish(cv, P, cx, base, (12, 4))


def star_plinth(P, fw, fh, seed, **o):
    cv = Cv(52, 76, seed)
    cx, base = 26, 69
    box3(cv, cx - 16, cx + 16, base, 8, 4, P["stone"], None, 4.6)
    box3(cv, cx - 11, cx + 11, base - 11, 20, 4, P["stone"], None, 5)
    cv.fill(cv.rect(cx - 11, base - 26, cx + 11, base - 24), P["accent"], 5)
    c = (cx, base - 48)
    pts = []
    for k in range(10):
        a = -math.pi / 2 + math.pi * k / 5
        r = 14 if k % 2 == 0 else 6
        pts.append((c[0] + math.cos(a) * r, c[1] + math.sin(a) * r))
    cv.fill(cv.poly(pts), P["accent"], cv.ball(c[0], c[1], 15, None, 2.6, 8))
    return finish(cv, P, cx, base, (17, 5))


# ---------------------------------------------------------------- đồ lặt vặt 1 ô dùng chung, xếp dọc tường
def sack_pile(P, fw, fh, seed, **o):
    cv = Cv(48, 50, seed)
    base = 44
    r = random.Random(seed)
    for a, b, w in ((14, 0, 12), (33, 0, 12), (23, 13, 12)):
        if b and seed % 3 == 0:
            continue
        m = cv.ell(a, base - 10 - b, w, 11) & (xy(cv)[0] <= base - b)
        cv.fill(m, P["field"], cv.ball(a, base - 10 - b, w + 1, 12, 1, 5.4) + ((xy(cv)[0] + xy(cv)[1]) % 3 == 0) * -.4)
        cv.fill(cv.poly([(a - 4, base - 19 - b), (a + 4, base - 19 - b), (a + 6, base - 24 - b), (a - 6, base - 24 - b)]), P["field"], 4.6)
        cv.fill(cv.rect(a - 4, base - 20 - b, a + 4, base - 19 - b), P[r.choice(("rose", "roof2", "leaf"))], 4)
    return finish(cv, P, 24, base, (18, 5), "trunk")


def book_pile(P, fw, fh, seed, **o):
    cv = Cv(44, 48, seed)
    base, r = 42, random.Random(seed)
    for a0, n in ((6, 5), (23, 3 + seed % 2)):
        for k in range(n):
            w, dx = r.randint(13, 17), r.randint(-2, 2)
            b = base - k * 6
            cv.fill(cv.rect(a0 + dx, b - 6, a0 + dx + w, b - 1), P[r.choice(("rose", "roof2", "leaf", "accent", "leaf2", "plank"))], cv.grad(a0, 0, a0 + w, 0, 5.4, 2.6))
            cv.fill(cv.rect(a0 + dx + w - 2, b - 5, a0 + dx + w, b - 2), P["plaster"], 6)
    return finish(cv, P, 22, base, (16, 4), "trunk")


def ingot_stack(P, fw, fh, seed, **o):
    cv = Cv(46, 42, seed)
    base = 36
    c = P[("accent", "stone", "plaster")[seed % 3]]
    for k, (n, y0) in enumerate(((3, 0), (2, 9), (1, 18))):
        for i in range(n):
            a = 23 + (i - (n - 1) / 2) * 13
            cv.fill(cv.poly([(a - 6, base - y0), (a + 6, base - y0), (a + 4, base - y0 - 8), (a - 4, base - y0 - 8)]), c, cv.grad(a - 6, 0, a + 6, 0, 6.4, 2.4))
            cv.fill(cv.rect(a - 4, base - y0 - 9, a + 4, base - y0 - 8), c, 7)
    return finish(cv, P, 23, base, (18, 5))


def rope_coil(P, fw, fh, seed, **o):
    cv = Cv(44, 34, seed)
    cx, base = 22, 28
    for k in range(4):
        hoop(cv, cx, base - 5 - k * 4, 16 - k * 1.4, 7, P["field"], 5.4 - k * .2, 4)
        hoop(cv, cx, base - 4 - k * 4, 16 - k * 1.4, 7, P["trunk"], 2.4, 1)
    cv.fill(cv.line([(cx + 12, base - 2), (cx + 20, base + 1)], 3), P["field"], 4.6)
    return finish(cv, P, cx, base, (16, 5), "trunk")


def candle_stand(P, fw, fh, seed, **o):
    cv = Cv(36, 66, seed)
    cx, base = 18, 60
    cv.fill(cv.rect(cx - 1, base - 40, cx + 1, base), P["accent"], cv.grad(cx - 1, 0, cx + 1, 0, 6, 2.4))
    cv.fill(cv.poly([(cx - 10, base), (cx + 10, base), (cx + 2, base - 6), (cx - 2, base - 6)]), P["accent"], 3.6)
    for dx, h in ((-10, 10), (0, 15), (10, 8)):
        cv.fill(cv.line([(cx, base - 34), (cx + dx, base - 38)], 2), P["accent"], 4.4)
        cv.fill(cv.rect(cx + dx - 2, base - 38 - h, cx + dx + 2, base - 38), P["plaster"], cv.grad(cx + dx - 2, 0, cx + dx + 2, 0, 7, 4))
        cv.fill(cv.ell(cx + dx, base - 41 - h, 2, 3.4), P["accent"], 8)
    return finish(cv, P, cx, base, (11, 4), "trunk")


def plank_stack(P, fw, fh, seed, **o):
    cv = Cv(54, 44, seed)
    base = 38
    for k in range(3):
        for j in range(2):
            a, b = 5 + j * 4 + k * 2, base - k * 7 - j * 3
            cv.fill(cv.rect(a, b - 6, a + 38 - k * 3, b), P["plank"], 4.8 - j * .6 + tex_plank(44, 54, 6, seed + k, False) * .6)
            cv.fill(cv.ell(a + 38 - k * 3, b - 3, 2, 3), P["plank"], 6.4)
    return finish(cv, P, 26, base, (22, 5), "trunk")


def gem_cluster(P, fw, fh, seed, **o):
    cv = Cv(46, 54, seed)
    base = 48
    c = ("ice", "leaf3", "leaf2", "accent")[seed % 4]
    c = c if c in P else "leaf3"
    for k, (dx, h, w) in enumerate(((-11, 20, 9), (10, 24, 9), (0, 38, 12), (-4, 14, 7), (15, 13, 7))):
        a = shard(P, seed + k, w, h + (seed * 7 + k * 3) % 8, c, 2).a
        cv.paste(a, 23 + dx - a.shape[1] // 2, base + (k > 2) - a.shape[0])
    rubble(cv, 8, 38, base + 1, P["stone"], seed, 4)
    return finish(cv, P, 23, base, (17, 5))


# ---------------------------------------------------------------- khung cửa vòm (game không vẽ; vẽ sẵn vào nền + lớp che)
def door_arch(P, fw, fh, seed, skin="", **o):
    """Khung cửa của lối đi qua tường bắc: hai trụ, đà ngang; lòng để trống cho nhân vật đi qua."""
    W, H = fw * T + 44, 104
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 4
    hw = fw * 16
    y, x = xy(cv)
    top = base - 72
    jamb = cv.rect(cx - hw - 14, top, cx - hw, base) | cv.rect(cx + hw, top, cx + hw + 14, base)
    lint = cv.rect(cx - hw - 18, top - 18, cx + hw + 18, top)
    gap = cv.rect(cx - hw + 1, top, cx + hw - 1, base)
    if skin == "dg_root":
        cv.fill(jamb | lint, P["trunk"], 3.6 + tex_plank(H, W, 7, 2, True) * .6)
        for s in (-1, 1):
            root(cv, bez((cx + s * (hw + 10), base), (cx + s * (hw + 14), base - 40), (cx + s * (hw + 2), top - 4), (cx + s * hw * .2, top - 12)), 9, 5, P, 1, 6)
        cv.fill(cv.ell(cx, top - 10, 12, 10), P["moss"], cv.ball(cx, top - 10, 12, 10, 2, 6.6))
    elif skin == "dg_post":
        cv.fill(jamb | lint, P["stone"], 5 - (x - cx) / W * 2 + tex_brick(H, W, 14, 12, 3, -1.6, .7))
        for q in np.arange(cx - hw, cx + hw, 7):
            cv.fill(cv.poly([(q, top), (q + 5, top), (q + 2, top + 5 + (int(q) * 7) % 11)]), P["ice"], 6.4)
        cv.fill(cv.rect(cx - hw - 18, top - 20, cx + hw + 18, top - 17) & (noise(H, W, 8, seed + 1) > .3), P["field"], 7)
        cv.fill(cv.rect(cx - 12, top - 16, cx + 12, top - 2), P["plaster"], 5)
        cv.fill(cv.line([(cx - 12, top - 16), (cx, top - 7), (cx + 12, top - 16)], 1), P["rose"], 4)
    elif skin == "dg_royal":
        cv.fill(jamb | lint, P["stone"], 5 - (x - cx) / W * 2 + tex_brick(H, W, 16, 12, 3, -1.3, .6))
        cv.fill(cv.rect(cx - hw - 18, top - 4, cx + hw + 18, top - 1) | cv.rect(cx - hw - 18, top - 18, cx + hw + 18, top - 16), P["accent"], 5.6)
        cv.fill(cv.ell(cx, top - 10, 9, 9), P["accent"], cv.ball(cx, top - 10, 9, None, 2, 7.4))
        for s in (-1, 1):
            cv.fill(cv.poly([(cx + s * 12, top - 10), (cx + s * 34, top - 15), (cx + s * 30, top - 6)]), P["accent"], 5 - s)
            cv.fill(cv.rect(cx + s * (hw + 7) - 7, base - 8, cx + s * (hw + 7) + 7, base), P["accent"], 3.6)
    elif skin == "dg_hull":
        cv.fill(jamb | lint, P["plank"], 4.8 - (x - cx) / W * 2 + tex_plank(H, W, 9, 3, True) * .6)
        cv.fill(cv.rect(cx - hw - 18, top - 2, cx + hw + 18, top), P["plank"], 1.4)
        for q in np.arange(cx - hw - 12, cx + hw + 14, 14):
            cv.fill(cv.ell(q, top - 10, 2), P["accent"], 5.6)
        for s in (-1, 1):
            cv.fill(cv.poly([(cx + s * hw, top), (cx + s * (hw - 18), top), (cx + s * hw, top + 20)]), P["plank"], 4 - s)
    elif skin == "dg_forge":
        cv.fill(jamb | lint, P["stone"], 4.8 - (x - cx) / W * 2 + tex_brick(H, W, 22, 18, 3, -1.6, .5))
        for yy in (top - 14, top - 4):
            for q in np.arange(cx - hw - 12, cx + hw + 14, 12):
                cv.fill(cv.ell(q, yy, 1.8), P["stone"], 6.8)
        cv.fill(cv.poly([(cx - 8, top - 9), (cx, top - 17), (cx + 8, top - 9), (cx, top - 1)]), P["water"], 5.6)
        for s in (-1, 1):
            for yy in range(top + 8, base, 14):
                cv.fill(cv.ell(cx + s * (hw + 7), yy, 1.8), P["stone"], 6.8)
    elif skin == "dg_burrow":
        cv.fill(jamb | lint, P["plank"], 4.8 - (x - cx) / W * 2 + tex_plank(H, W, 8, 3, True) * .6)
        for s in (-1, 1):
            root(cv, bez((cx + s * (hw + 8), base), (cx + s * (hw + 16), base - 50), (cx + s * (hw - 4), top - 8), (cx, top - 14)), 7, 6, P, 1, 6)
        for q in np.arange(cx - hw, cx + hw, 18):
            lantern(cv, q + 6, top + 4, P)
    else:
        cv.fill(jamb | lint, P["stone"], 5.4 - (x - cx) / W * 2 + tex_brick(H, W, 18, 14, 3, -1.2, .5))
        cv.fill(cv.poly([(cx - hw - 18, top - 18), (cx + hw + 18, top - 18), (cx, top - 30)]), P["stone"], 5.8)
        cv.fill(cv.rect(cx - hw - 18, top - 3, cx + hw + 18, top - 1), P["accent"], 6)
        for q in (-1, 0, 1):
            a, b = cx + q * 22, top - 10
            cv.fill(cv.poly([(a, b - 6), (a + 2, b - 2), (a + 6, b), (a + 2, b + 2), (a, b + 6), (a - 2, b + 2), (a - 6, b), (a - 2, b - 2)]), P["accent"], 7)
    cv.clear(gap & (y > top + 22))
    s = finish(cv, P, cx, base, None, "trunk" if skin in ("dg_root", "dg_hull", "dg_burrow") else "stone")
    return s


FURNITURE = {k: v for k, v in globals().items() if callable(v) and k in (
    "great_root mother_root grain_bin straw_heap root_pillar coffin glow_mushroom straw_guard mail_shelf ice_pillar letter_pile post_counter sled ice_mirror post_bell "
    "royal_hourglass sun_throne feast_table clay_oven kitchen_table urn spice_sack royal_column sand_fall sarcophagus ship_boiler captain_wheel shell_organ ship_pump pipe_stack "
    "cargo_net hammock ship_column coral_lamp core_furnace armor_colossus weapon_rack mold_block big_bellows casting_pot chain_column coal_heap moon_cradle story_tree child_bed "
    "tall_mirror toy_chest rocking_horse desk_row blanket_pile coat_rack night_lamp great_bell crown_bell orrery frost_column broken_bell wind_chime star_plinth door_arch sack_pile book_pile ingot_stack "
    "rope_coil candle_stand plank_stack gem_cluster").split()}
KINDS.update(FURNITURE)
_ = (SITES, arch, rock, wall, window, ropes)

if __name__ == "__main__":
    from map_zone_skins import SKINS, THEME_OF, wear
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--skin", required=True, choices=list(SKINS))
    ap.add_argument("--out", required=True)
    ap.add_argument("kinds", nargs="+", help="kind:RộngxSâu@hạt")
    a = ap.parse_args()
    wear(a.skin)
    sheet(a.kinds, THEME_OF[a.skin], a.out)
