"""Công trình, tàn tích và điểm mốc lớn của 7 vùng (nhà, đền, tàu đắm, lò rèn, tháp, cổng…).

Ví dụ (xem bảng công trình, từ gốc repo):
    python3 tools/expedition/map_structures.py --theme meadow --out server/tmp/a2/st-meadow.png house well windmill
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np
from PIL import Image

from map_brush import Cv, bayer, noise, shift, snap, tex_brick, tex_plank, tex_shingle, tex_thatch
from map_flora import Leaf, broad, bush, done, rock, shard
from map_palettes import THEMES

T = 32


# ---------------------------------------------------------------- khối dùng chung
def wall(cv, x0, y0, x1, y1, rmp, tone=4.4, bw=14, bh=8, seed=0, tex="brick", cut=None):
    """Mảng tường đứng: sáng dần về trái, chân tối."""
    m = cv.rect(x0, y0, x1, y1)
    if cut is not None:
        m &= cut
    h, w = cv.h, cv.w
    if tex == "brick":
        tx = tex_brick(h, w, bw, bh, seed, -1.5, .8)
    elif tex == "plank":
        tx = tex_plank(h, w, bw, seed, True) * .8
    elif tex == "log":
        tx = tex_plank(h, w, bh, seed, False) * .8
    else:
        tx = (noise(h, w, 10, seed, 2) - .5) * 2.2
    t = cv.grad(x0, 0, x1, 0, tone + .7, tone - .9) + tx
    y = np.mgrid[0:h, 0:w][0]
    t = t - np.clip((y - y1 + 8) / 8, 0, 1) * 1.3
    cv.fill(m, rmp, t)
    return m


def edges(cv, x0, y0, x1, y1, rmp, hi=6, lo=1.2):
    cv.fill(cv.rect(x0, y0, x0 + 1, y1), rmp, hi)
    cv.fill(cv.rect(x1 - 1, y0, x1, y1), rmp, lo)


def column(cv, cx, y0, y1, w, rmp, capw=4, broken=False, seed=0):
    m = cv.rect(cx - w / 2, y0, cx + w / 2, y1)
    x = np.mgrid[0:cv.h, 0:cv.w][1]
    u = (x - cx) / (w / 2)
    t = 5.0 - np.abs(u + .35) * 2.9 + (np.abs((u * 3) % 1) < .22) * -.8 + bayer(cv.h, cv.w) * .5
    if broken:
        n = noise(cv.h, cv.w, 5, seed + 3)
        m &= np.mgrid[0:cv.h, 0:cv.w][0] > y0 + n * 12 + u * 3
    cv.fill(m, rmp, t)
    if not broken:
        cv.fill(cv.rect(cx - w / 2 - capw, y0 - 5, cx + w / 2 + capw, y0), rmp, cv.grad(cx - w, 0, cx + w, 0, 6.2, 3.2))
        cv.fill(cv.rect(cx - w / 2 - capw + 1, y0 + 1, cx + w / 2 + capw - 1, y0 + 2), rmp, 1.6)
    cv.fill(cv.rect(cx - w / 2 - capw, y1 - 5, cx + w / 2 + capw, y1), rmp, cv.grad(cx - w, 0, cx + w, 0, 5.8, 2.6))
    cv.fill(cv.rect(cx - w / 2 - capw + 1, y1 - 7, cx + w / 2 + capw - 1, y1 - 6), rmp, 2.2)


def roof(cv, pts, rmp, style="shingle", t0=5.6, t1=2.8, seed=0):
    m = cv.poly(pts)
    ys = [p[1] for p in pts]
    tx = {"shingle": lambda: tex_shingle(cv.h, cv.w, 10, 7, seed), "thatch": lambda: tex_thatch(cv.h, cv.w, seed),
          "slate": lambda: tex_shingle(cv.h, cv.w, 13, 9, seed), "snow": lambda: (noise(cv.h, cv.w, 12, seed, 2) - .5) * 2.4}[style]()
    cv.fill(m, rmp, cv.grad(0, min(ys), 0, max(ys), t0, t1) + tx * .85)
    return m


def window(cv, cx, cy, w, h, P, lit=True, arch=False, frame="plank"):
    m = cv.rect(cx - w / 2 - 2, cy - h / 2 - 2, cx + w / 2 + 2, cy + h / 2 + 2)
    cv.fill(m, P[frame], 1.6)
    cv.fill(cv.rect(cx - w / 2 - 2, cy - h / 2 - 2, cx + w / 2 + 2, cy - h / 2 - 2), P[frame], 4.6)
    g = cv.rect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
    if lit:
        cv.fill(g, P["accent"], cv.grad(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 7.4, 4.2))
    else:
        cv.fill(g, P["water"], cv.grad(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 5.4, 1.4))
    cv.fill(cv.rect(cx, cy - h / 2, cx, cy + h / 2) | cv.rect(cx - w / 2, cy, cx + w / 2, cy), P[frame], 1.2)
    cv.fill(cv.rect(cx - w / 2 - 3, cy + h / 2 + 3, cx + w / 2 + 3, cy + h / 2 + 4), P["stone"], 6)


def door(cv, cx, base, w, h, P, arch=True):
    m = cv.rect(cx - w / 2, base - h, cx + w / 2, base)
    if arch:
        m = cv.rect(cx - w / 2, base - h + w * .4, cx + w / 2, base) | cv.ell(cx, base - h + w * .45, w / 2, w * .45)
    big = shift(m, 0, 2) | shift(m, 0, -2) | shift(m, -2, 0) | m
    cv.fill(big, P["stone"], 4.8)
    cv.fill(m, P["plank"], 3.6 + tex_plank(cv.h, cv.w, 5, 3) * .7)
    cv.fill(cv.rect(cx + w * .25, base - h * .42, cx + w * .25 + 1, base - h * .42 + 1), P["accent"], 7)
    cv.fill(cv.rect(cx - w / 2 - 3, base - 2, cx + w / 2 + 3, base), P["stone"], 5.6)


def lantern(cv, x, y, P):
    cv.fill(cv.rect(x - 2, y - 3, x + 2, y + 3), P["plank"], .6)
    cv.fill(cv.rect(x - 1, y - 2, x + 1, y + 2), P["accent"], 7)


def rubble(cv, x0, x1, base, rmp, seed=0, n=6):
    r = random.Random(seed)
    for _ in range(n):
        x, s = r.uniform(x0, x1), r.uniform(2.5, 5)
        cv.fill(cv.ell(x, base - s * .6, s, s * .75), rmp, cv.ball(x, base - s * .6, s, s * .8, 1.2, 6.2))


def finish(cv, P, ax, base, sh=None, dark="stone"):
    c = np.array(P[dark][0], float) * .62
    cv.outline(snap(c), sel=tuple(P[dark][1]))
    return done(cv, ax, base, sh)


def weather(cv, P, seed, moss="leaf", amt=.66):
    """Rêu hoặc tuyết bám lên mặt trên của đá."""
    al = cv.a[..., 3] > 0
    top = al & ~shift(al, 4, 0)
    n = noise(cv.h, cv.w, 7, seed + 9)
    m = top & (n > amt)
    cv.fill(m, P[moss], 4.6 + (n - .5) * 4)
    return cv


# ---------------------------------------------------------------- nhà
def house(P, fw, fh, seed, style="", **o):
    r = random.Random(f"house{seed}")
    bw, wh = fw * T + 2, 46
    rh = min(88, fh * 22 + 20)
    W, H = bw + 44, wh + rh + 46
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1 = cx - bw // 2 + 6, cx + bw // 2 - 6
    snow = P is THEMES["snow"]
    rf = P[("roof", "roof2", "roof")[(seed // 2) % 3]] if style != "stone" else P["roof"]
    if style == "stone":
        wall(cv, x0, base - wh, x1, base, P["stone"], 4.4, 16, 9, seed)
    else:
        wall(cv, x0, base - wh, x1, base, P["plaster"], 4.6, 12, 8, seed, "soft")
        wall(cv, x0, base - 12, x1, base, P["stone"], 4.2, 12, 6, seed + 1)
        for xx in (x0, x1 - 4, x0 + (x1 - x0) * .33, x0 + (x1 - x0) * .66):
            cv.fill(cv.rect(xx, base - wh, xx + 4, base - 12), P["plank"], 3.2)
            cv.fill(cv.rect(xx, base - wh, xx, base - 12), P["plank"], 5)
        cv.fill(cv.rect(x0, base - 15, x1, base - 12), P["plank"], 2.6)
        for a, b in ((x0 + 5, x0 + (x1 - x0) * .33 - 1), (x1 - 5, x0 + (x1 - x0) * .66 + 5)):
            cv.fill(cv.line([(a, base - 16), (b, base - wh + 4)], 3), P["plank"], 2.8)
    # mái: ống khói sau, mái chính, bóng mái
    chx = cx + (bw * .26 if seed % 2 else -bw * .28)
    rt = base - wh - rh + 10
    wall(cv, chx - 7, rt - 8, chx + 7, rt + 34, P["stone"], 4.2, 8, 5, seed)
    cv.fill(cv.rect(chx - 9, rt - 12, chx + 9, rt - 8), P["stone"], 5.8)
    ev = base - wh + 10
    k = bw * .11
    main = roof(cv, [(x0 + k, rt), (x1 - k, rt), (x1 + 13, ev), (x0 - 13, ev)], rf, o.get("roof", "shingle"), 6.2, 2.9, seed)
    cv.fill(cv.poly([(x0 + k - 2, rt - 3), (x1 - k + 2, rt - 3), (x1 - k + 3, rt + 2), (x0 + k - 3, rt + 2)]), rf, 6.8)
    x = np.mgrid[0:H, 0:W][1]
    cv.fill(main & (x > x1 - k * .4), rf, cv.grad(0, rt, 0, ev, 3.6, 1.2) + tex_shingle(H, W, 10, 7, seed) * .8)
    cv.fill(cv.poly([(x0 - 14, ev), (x1 + 14, ev), (x1 + 13, ev + 4), (x0 - 13, ev + 4)]), P["plank"], 4.4)
    cv.fill(cv.rect(x0, ev + 5, x1, ev + 10), P["plank"], .8)
    # đầu hồi phía trước
    gx = cx + (-.20 if seed % 3 == 0 else .18 if seed % 3 == 1 else 0) * bw
    gw, gh = min(54, bw * .42), 46
    gy = ev - 6
    body = cv.poly([(gx - gw / 2, gy - gh * .18), (gx, gy - gh), (gx + gw / 2, gy - gh * .18), (gx + gw / 2, base), (gx - gw / 2, base)])
    if style == "stone":
        wall(cv, gx - gw / 2, gy - gh, gx + gw / 2, base, P["stone"], 5.0, 16, 9, seed + 2, cut=body)
    else:
        wall(cv, gx - gw / 2, gy - gh, gx + gw / 2, base, P["plaster"], 5.2, 12, 8, seed + 2, "soft", cut=body)
        for xx in (gx - gw / 2, gx + gw / 2 - 3):
            cv.fill(cv.rect(xx, gy - gh * .18, xx + 3, base), P["plank"], 3.4)
        cv.fill(cv.rect(gx - gw / 2, gy - 4, gx + gw / 2, gy), P["plank"], 3.6)
    for s in (-1, 1):
        th = 9
        cv.fill(cv.poly([(gx, gy - gh - 9), (gx + s * (gw / 2 + 9), gy - gh * .16 + 1), (gx + s * (gw / 2 + 9), gy - gh * .16 + th), (gx, gy - gh + 3)]), rf, 5.8 if s < 0 else 3.0, tex_shingle(H, W, 8, 6, seed) * .6)
        cv.fill(cv.line([(gx, gy - gh + 4), (gx + s * (gw / 2 + 8), gy - gh * .16 + th)], 2), P["plank"], 2.2)
    window(cv, gx, gy - gh * .42, 9, 10, P, True)
    door(cv, gx, base, 17, 29, P)
    for wx in (x0 + (x1 - x0) * .14, x1 - (x1 - x0) * .14):
        if abs(wx - gx) > gw / 2 + 9:
            window(cv, wx, base - wh * .50, 13, 14, P, r.random() < .75)
            fy = base - wh * .50 + 12
            cv.fill(cv.rect(wx - 9, fy, wx + 9, fy + 3), P["plank"], 3)
            for q in range(-8, 9, 3):
                cv.fill(cv.ell(wx + q, fy - 1, 2), P["leaf"], 4 + (q % 2))
                cv.color(cv.rect(wx + q, fy - 2, wx + q, fy - 2), P["flowers"][(q + seed) % len(P["flowers"])])
    lantern(cv, gx + 14, base - 24, P)
    if snow:
        n = noise(H, W, 9, seed + 2) * 10
        y = np.mgrid[0:H, 0:W][0]
        cap = main & (y < rt + rh * .55 + n + np.sin(x / 7) * 4)
        cv.fill(cap, P["ground"], 6.2 + (noise(H, W, 12, seed) - .5) * 2 - (x - cx) / bw * 1.5)
        cv.fill(shift(cap, 2, 0) & main & ~cap, P["ground"], 1.6)
    return finish(cv, P, cx, base, ("rect", bw * .5, 20), "trunk")


def townhouse(P, fw, fh, seed, **o):
    """Nhà phố nhiều tầng, đầu hồi nhọn."""
    r = random.Random(f"town{seed}")
    bw = fw * T - 2
    wh = (66, 78, 90, 72, 84)[seed % 5]
    gh = 54
    W, H = bw + 34, wh + gh + fh * 10 + 24
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1 = cx - bw / 2 + 3, cx + bw / 2 - 3
    rf = P[("roof", "roof2")[seed % 2]]
    ty = base - wh
    # mái lùi ra sau
    back = fh * 10
    roof(cv, [(x0 - 8, ty + 6), (x1 + 8, ty + 6), (x1 - bw * .10, ty - gh - back + 14), (x0 + bw * .10, ty - gh - back + 14)], rf, "slate", 5.8, 2.6, seed)
    cv.fill(cv.rect(x0 + bw * .10 - 2, ty - gh - back + 11, x1 - bw * .10 + 2, ty - gh - back + 15), rf, 6.8)
    wall(cv, x0, ty, x1, base, P["plaster"], 4.0, 12, 8, seed, "soft")
    wall(cv, x0, base - 30, x1, base, P["stone"], 4.2, 13, 7, seed + 1)
    n = max(1, round(bw / 84))
    gw = bw / n
    for i in range(n):
        gx = x0 + gw * (i + .5) - 3 * (i - (n - 1) / 2) / max(1, n)
        g = cv.poly([(gx - gw / 2 + 2, ty + 3), (gx, ty - gh + 6), (gx + gw / 2 - 2, ty + 3)])
        cv.fill(g, P["plaster"], cv.grad(gx - gw / 2, 0, gx + gw / 2, 0, 5.4, 3.4))
        for s in (-1, 1):
            cv.fill(cv.poly([(gx, ty - gh - 4), (gx + s * (gw / 2 + 4), ty + 2), (gx + s * (gw / 2 + 4), ty + 11), (gx, ty - gh + 7)]), rf, 5.8 if s < 0 else 2.8, tex_shingle(H, W, 8, 6, seed + i) * .7)
            cv.fill(cv.line([(gx, ty - gh + 8), (gx + s * (gw / 2 + 2), ty + 12)], 2), P["plank"], 1.8)
        cv.fill(cv.line([(gx, ty - gh + 10), (gx, ty + 8)], 3), P["plank"], 3)
        for s in (-1, 1):
            cv.fill(cv.line([(gx, ty - 12), (gx + s * gw * .26, ty + 4)], 2), P["plank"], 2.6)
        window(cv, gx, ty - gh * .30, 9, 11, P, True)
    cv.fill(cv.rect(x0, ty + 8, x1, ty + 11), P["plank"], 3.4)
    cv.fill(cv.rect(x0, base - 33, x1, base - 30), P["plank"], 3.8)
    for xx in np.linspace(x0, x1 - 3, 2 + n * 2):
        cv.fill(cv.rect(xx, ty + 8, xx + 3, base - 31), P["plank"], 2.8)
        cv.fill(cv.rect(xx, ty + 8, xx, base - 31), P["plank"], 4.8)
    k = max(2, int(bw // 34))
    dr = r.randrange(k)
    for i in range(k):
        wx = x0 + (x1 - x0) * (i + .5) / k
        window(cv, wx, ty + 28, 12, 15, P, r.random() < .7)
        if i == dr:
            door(cv, wx, base, 16, 26, P)
            cv.fill(cv.poly([(wx - 14, base - 30), (wx + 14, base - 30), (wx + 18, base - 24), (wx - 18, base - 24)]), P["roof2"], 5 + ((np.mgrid[0:H, 0:W][1] // 4) % 2) * -2)
        else:
            window(cv, wx, base - 15, 11, 11, P, r.random() < .5)
    chx = cx + bw * .30 * (1 if seed % 2 else -1)
    wall(cv, chx - 6, ty - gh - back, chx + 6, ty - gh + 6, P["stone"], 4, 8, 5, seed)
    cv.fill(cv.rect(chx - 8, ty - gh - back - 4, chx + 8, ty - gh - back), P["stone"], 5.6)
    lantern(cv, x0 + (x1 - x0) * (dr + .5) / k + 14, base - 20, P)
    return finish(cv, P, cx, base, ("rect", bw * .5, 22), "trunk")


def log_hut(P, fw, fh, seed, style="", **o):
    if style == "stone":
        return house(P, fw, fh, seed, "stone")
    bw, wh, rh = fw * T, 40, 66
    W, H = bw + 44, wh + rh + 40
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1 = cx - bw / 2 + 6, cx + bw / 2 - 6
    wall(cv, x0, base - wh, x1, base, P["plank"], 3.8, 10, 8, seed, "log")
    for xx in (x0 - 3, x1 - 5):
        for yy in range(int(base - wh + 4), int(base), 8):
            cv.fill(cv.ell(xx + 4, yy, 5, 4), P["plank"], cv.ball(xx + 4, yy, 5, 4, 2.4, 6.4))
            cv.fill(cv.ell(xx + 4, yy, 2, 1.6), P["plank"], 2)
    chx = x1 - 26
    rt = base - wh - rh + 12
    wall(cv, chx - 8, rt - 8, chx + 8, rt + 30, P["stone"], 4.2, 8, 6, seed)
    ev = base - wh + 10
    m = roof(cv, [(x0 + 18, rt), (x1 - 18, rt), (x1 + 13, ev), (x0 - 13, ev)], P["ground"], "snow", 7, 4.4, seed)
    n = noise(H, W, 8, seed)
    y, x = np.mgrid[0:H, 0:W]
    low = m & (y > ev - 13 + n * 8 + np.sin(x / 6) * 2)
    cv.fill(low, P["roof2"], 3 + tex_shingle(H, W, 10, 7, seed) * .8)
    cv.fill(m & (y > ev - 15 + n * 8 + np.sin(x / 6) * 2) & ~low, P["ground"], 2)
    cv.fill(cv.rect(x0 - 13, ev, x1 + 13, ev + 3), P["plank"], 4)
    for q in range(int(x0 - 10), int(x1 + 12), 9):
        L = 4 + (q * 7) % 8
        cv.fill(cv.poly([(q, ev + 3), (q + 4, ev + 3), (q + 2, ev + 3 + L)]), P["ice"], 6)
    cv.fill(cv.rect(x0, ev + 4, x1, ev + 8), P["plank"], .6)
    door(cv, cx - 6, base, 18, 28, P)
    window(cv, cx + 34, base - 20, 15, 13, P)
    window(cv, cx - 40, base - 20, 13, 13, P)
    lantern(cv, cx + 10, base - 22, P)
    return finish(cv, P, cx, base, ("rect", bw * .5, 20), "trunk")


def great_hall(P, fw, fh, seed, rf="roof", col="stone", body="stone", steps=True, pediment=True, tall=0, glow="accent", **o):
    """Đền, điện: hàng cột trước, mái tam giác, bậc thềm."""
    bw = fw * T
    rows = min(fh * T, 150)
    ch = 62 + tall
    W, H = bw + 40, rows + ch + 56
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1 = cx - bw / 2 + 4, cx + bw / 2 - 4
    st = 14 if steps else 0
    fy = base - st
    ty = fy - ch
    # mái dài lùi sau
    rt = ty - min(74, rows * .52)
    roof(cv, [(x0 - 6, ty + 4), (x1 + 6, ty + 4), (x1 - bw * .06, rt), (x0 + bw * .06, rt)], P[rf], "slate", 6.0, 3.2, seed)
    cv.fill(cv.rect(x0 + bw * .06 - 2, rt - 4, x1 - bw * .06 + 2, rt), P[rf], 6.8)
    wall(cv, x0 + 8, ty, x1 - 8, fy, P[body], 2.2, 18, 10, seed)
    dw = min(40, bw * .18)
    m = cv.rect(cx - dw / 2, fy - ch * .74, cx + dw / 2, fy) | cv.ell(cx, fy - ch * .74, dw / 2, dw * .4)
    cv.fill(m, P[body], .4)
    inner = cv.rect(cx - dw / 2 + 5, fy - ch * .66, cx + dw / 2 - 5, fy) | cv.ell(cx, fy - ch * .66, dw / 2 - 5, dw * .28)
    cv.fill(inner, P[glow], cv.grad(0, fy - ch, 0, fy, 1.0, 4.0))
    n = max(4, int(bw // 46)) // 2 * 2
    for i in range(n):
        xx = x0 + 10 + (x1 - x0 - 20) * i / (n - 1)
        column(cv, xx, ty + 8, fy, 13, P[col], 3)
    # dầm ngang và đầu hồi
    cv.fill(cv.rect(x0 - 5, ty - 4, x1 + 5, ty + 5), P[col], cv.grad(x0, 0, x1, 0, 6.4, 4.2))
    cv.fill(cv.rect(x0 - 5, ty + 6, x1 + 5, ty + 8), P[col], 1.4)
    for q in range(int(x0), int(x1), 12):
        cv.fill(cv.rect(q + 3, ty - 2, q + 8, ty + 3), P[col], 3.4)
    if pediment:
        ph = min(44, bw * .17)
        cv.fill(cv.poly([(x0 - 8, ty - 4), (cx, ty - 4 - ph), (x1 + 8, ty - 4)]), P[col], cv.grad(x0, 0, x1, 0, 6.4, 3.6) + tex_brick(H, W, 16, 8, seed, -.6, .5))
        cv.fill(cv.poly([(x0 + 16, ty - 8), (cx, ty - ph + 4), (x1 - 16, ty - 8)]), P[col], 2.4)
        cv.fill(cv.line([(x0 - 9, ty - 4), (cx, ty - 6 - ph)], 3), P[col], 7)
        cv.fill(cv.line([(cx, ty - 6 - ph), (x1 + 9, ty - 4)], 3), P[col], 3)
        cv.fill(cv.ell(cx, ty - ph * .38 - 4, ph * .24), P[glow], cv.ball(cx, ty - ph * .38 - 4, ph * .24, ph * .24, 2, 7.2))
    if steps:
        for k in range(3):
            y0 = fy + k * st / 3
            e = 2 + k * 5
            cv.fill(cv.rect(x0 - e, y0, x1 + e, y0 + 2), P[col], 6.4)
            cv.fill(cv.rect(x0 - e, y0 + 2, x1 + e, y0 + st / 3), P[col], 3.2 + tex_brick(H, W, 22, 30, k, -1, .5))
    return cv, cx, base, (x0, x1, ty, fy, rt)


def ice_temple(P, fw, fh, seed, **o):
    cv, cx, base, (x0, x1, ty, fy, rt) = great_hall(P, fw, fh, seed, "ice", "ice", "stone", tall=8)
    for xx in (x0 + 6, x1 - 6, cx):
        s = shard(P, int(xx), 11, 44, "ice", 3).a
        cv.paste(s, int(xx - s.shape[1] / 2), int((rt if xx != cx else rt - 4) - s.shape[0] + 10))
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    for q in range(int(x0), int(x1), 8):
        L = 5 + (q * 13) % 12
        cv.fill(cv.poly([(q, ty + 8), (q + 4, ty + 8), (q + 2, ty + 8 + L)]), P["ice"], 6.6)
    weather(cv, P, seed, "ground", .42)
    return finish(cv, P, cx, base, ("rect", fw * 16, 26), "ice")


def night_hall(P, fw, fh, seed, **o):
    cv, cx, base, (x0, x1, ty, fy, rt) = great_hall(P, fw, fh, seed, "roof", "stone", "stone", tall=10)
    for xx in (x0 + 8, x1 - 8):
        column(cv, xx, rt - 30, rt + 24, 16, P["stone"], 2)
        cv.fill(cv.poly([(xx - 14, rt - 32), (xx, rt - 66), (xx + 14, rt - 32)]), P["roof"], cv.grad(xx - 12, 0, xx + 12, 0, 6, 2))
        cv.fill(cv.ell(xx, rt - 68, 3.4), P["accent"], 6.4)
    s = shard(P, 3, 14, 58, "leaf3", 3).a
    cv.paste(s, int(cx - s.shape[1] / 2), int(rt - s.shape[0] + 12))
    return finish(cv, P, cx, base, ("rect", fw * 16, 26), "cliff")


def sunken_temple(P, fw, fh, seed, **o):
    """Đền chìm cát: ba tầng bậc, cổng lớn, cát phủ một góc."""
    W, H = fw * T + 60, fh * T + 130
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    tiers = [(1.0, 0, 92), (.76, 84, 74), (.50, 152, 60), (.26, 206, 40)]
    for k, (f, up, h) in enumerate(tiers):
        w = fw * T * f
        x0, x1 = cx - w / 2 + 4, cx + w / 2 - 4
        y1 = base - up
        y0 = y1 - h
        sl = 10
        m = cv.poly([(x0 + sl, y0), (x1 - sl, y0), (x1, y1), (x0, y1)])
        x = np.mgrid[0:H, 0:W][1]
        cv.fill(m, P["stone"], cv.grad(x0, 0, x1, 0, 5.6, 3.0) + tex_brick(H, W, 26, 13, seed + k, -1.3, .8) - np.clip((np.mgrid[0:H, 0:W][0] - y1 + 16) / 16, 0, 1) * 1.4)
        cv.fill(m & (x > x1 - sl - 14), P["stone"], 2.0 + tex_brick(H, W, 26, 13, seed + k, -.8, .6))
        # mặt thềm
        cv.fill(cv.poly([(x0 + sl - 4, y0 - 9), (x1 - sl + 4, y0 - 9), (x1 - sl + 6, y0), (x0 + sl - 6, y0)]), P["stone"], 6.2)
        cv.fill(cv.poly([(x0 + sl - 6, y0), (x1 - sl + 6, y0), (x1 - sl + 6, y0 + 7), (x0 + sl - 6, y0 + 7)]), P["stone"], cv.grad(x0, 0, x1, 0, 5.4, 3.2))
        cv.fill(cv.rect(x0 + sl - 4, y0 + 8, x1 - sl + 4, y0 + 10), P["stone"], 1.0)
        for q in range(int(x0 + sl), int(x1 - sl) - 10, 20):  # phù điêu
            cv.fill(cv.rect(q + 4, y0 + 1, q + 10, y0 + 5), P["roof2"], 3.4)
            cv.fill(cv.rect(q + 4, y0 + 1, q + 10, y0 + 1), P["accent"], 5)
        if k in (0, 1):
            for s in (-1, 1):
                for j in range(2 - k):
                    xx = cx + s * (w * (.24 + .15 * j))
                    cv.fill(cv.rect(xx - 12, y1 - h * .72, xx + 12, y1), P["stone"], .8)
                    column(cv, xx, y1 - h * .64, y1, 13, P["plaster"], 3)
                    cv.fill(cv.ell(xx, y1 - h * .86, 6), P["accent"], cv.ball(xx, y1 - h * .86, 6, 6, 1.5, 7))
    # cầu thang giữa và cổng
    for k in range(13):
        y0 = base - k * 7
        w = 92 - k * 2.2
        cv.fill(cv.rect(cx - w / 2, y0 - 7, cx + w / 2, y0 - 5), P["plaster"], 6.4)
        cv.fill(cv.rect(cx - w / 2, y0 - 5, cx + w / 2, y0), P["plaster"], 3.4)
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 47, base), (cx + s * 33, base - 92), (cx + s * 45, base - 92), (cx + s * 61, base)]), P["stone"], 5.4 if s < 0 else 2.6)
    gy = base - 91
    cv.fill(cv.rect(cx - 40, gy - 78, cx + 40, gy), P["stone"], cv.grad(cx - 40, 0, cx + 40, 0, 6.2, 3.8) + tex_brick(H, W, 20, 12, 5, -1.2, .6))
    m = cv.rect(cx - 23, gy - 46, cx + 23, gy) | cv.ell(cx, gy - 46, 23, 20)
    cv.fill(m, P["stone"], 0)
    m2 = cv.rect(cx - 16, gy - 40, cx + 16, gy) | cv.ell(cx, gy - 40, 16, 14)
    cv.fill(m2, P["accent"], cv.grad(0, gy - 54, 0, gy, .2, 3.2))
    cv.fill(cv.rect(cx - 46, gy - 88, cx + 46, gy - 78), P["stone"], 6.4)
    cv.fill(cv.ell(cx, gy - 66, 11), P["accent"], cv.ball(cx, gy - 66, 11, 11, 1.4, 7.2))
    for a in range(12):
        an = a * math.pi / 6
        cv.fill(cv.line([(cx + math.cos(an) * 13, gy - 66 + math.sin(an) * 13), (cx + math.cos(an) * 18, gy - 66 + math.sin(an) * 18)], 2), P["accent"], 5)
    top = base - 246
    cv.fill(cv.poly([(cx - 20, top + 2), (cx, top - 34), (cx + 20, top + 2)]), P["accent"], cv.grad(cx - 18, 0, cx + 18, 0, 6.6, 2.4))
    # cát vùi góc phải và nứt vỡ
    y, x = np.mgrid[0:H, 0:W]
    al = cv.a[..., 3] > 0
    n = noise(H, W, 30, seed, 2) - .5
    def ss(v):
        v = np.clip(v, 0, 1)
        return v * v * (3 - 2 * v)
    hr = 128 * ss((x - (cx + 56)) / 110) * ss((W - 8 - x) / 74)
    hl = 54 * ss((cx - 66 - x) / 90) * ss((x - 8) / 60)
    sand = (y > base - hr - hl + n * 22 * (np.maximum(hr, hl) > 14)) & (np.maximum(hr, hl) > 3) & (y <= base + 1)
    finish_dark = np.array(P["cliff"][0], float) * .62
    al = cv.a[..., 3] > 0
    chip = al & ~sand & (noise(H, W, 8, seed + 3) > .84) & (noise(H, W, 46, seed + 4) > .52)
    cv.fill(chip, P["stone"], 2.4)
    cv.fill(shift(chip, 1, 1) & al & ~chip & ~sand, P["stone"], 5.6)
    cv.outline(snap(finish_dark), sel=tuple(P["cliff"][1]))
    cv.fill(sand, P["ground"], 5.6 - np.clip((y - base + 120) / 120, 0, 1) * 1.5 + np.sin((y + x * .5 + n * 40) / 4.0) * .6 + bayer(H, W) * .7)
    return done(cv, cx, base, ("rect", fw * 16 - 20, 30))


def great_forge(P, fw, fh, seed, **o):
    """Lò rèn lớn: miệng lò rực lửa, ống khói, giàn sắt."""
    W, H = fw * T + 50, fh * T + 120
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    bw = fw * T
    x0, x1 = cx - bw / 2 + 4, cx + bw / 2 - 4
    for s in (-1, 1):
        xx = cx + s * bw * .33
        m = cv.poly([(xx - 24, base - 250), (xx + 24, base - 250), (xx + 34, base - 110), (xx - 34, base - 110)])
        cv.fill(m, P["stone"], cv.grad(xx - 30, 0, xx + 30, 0, 5.6, 1.8) + tex_brick(H, W, 14, 9, seed + s, -1.1, .7))
        cv.fill(cv.rect(xx - 29, base - 258, xx + 29, base - 248), P["stone"], cv.grad(xx - 29, 0, xx + 29, 0, 6.6, 3))
        cv.fill(cv.rect(xx - 20, base - 258, xx + 20, base - 255), P["water"], 3)
        for k in range(2):
            yy = base - 214 + k * 46
            cv.fill(cv.rect(xx - 29 - k * 2, yy, xx + 29 + k * 2, yy + 5), P["plank"], cv.grad(xx - 30, 0, xx + 30, 0, 5, 1))
    wall(cv, x0, base - 132, x1, base, P["stone"], 3.8, 24, 13, seed)
    m = cv.poly([(x0 - 8, base - 128), (x0 + 46, base - 178), (x1 - 46, base - 178), (x1 + 8, base - 128)])
    cv.fill(m, P["roof"], cv.grad(0, base - 178, 0, base - 128, 6.0, 3.0) + tex_shingle(H, W, 15, 10, seed) * .9)
    cv.fill(cv.rect(x0 - 8, base - 128, x1 + 8, base - 120), P["plank"], cv.grad(x0, 0, x1, 0, 6, 2.6))
    cv.fill(cv.rect(x0, base - 119, x1, base - 115), P["stone"], .6)
    # miệng lò
    for dx, w, h in ((0, 92, 84), (-bw * .34, 44, 46), (bw * .34, 44, 46)):
        xx = cx + dx
        big = cv.rect(xx - w / 2 - 9, base - h * .62, xx + w / 2 + 9, base) | cv.ell(xx, base - h * .62, w / 2 + 9, h * .42 + 8)
        cv.fill(big, P["stone"], cv.grad(xx - w / 2, 0, xx + w / 2, 0, 6.2, 2.8) + tex_brick(H, W, 10, 12, 3, -1.3, .6))
        mm = cv.rect(xx - w / 2, base - h * .60, xx + w / 2, base) | cv.ell(xx, base - h * .60, w / 2, h * .40)
        y, x = np.mgrid[0:H, 0:W]
        d = np.clip(1 - np.hypot((x - xx) / (w * .55), (y - base) / (h * .95)), 0, 1)
        fl = noise(H, W, 7, seed + int(dx) + 900) - .5
        cv.fill(mm, P["water"], .2 + d * 8.4 + fl * 2.6)
        if dx:
            for q in range(int(xx - w / 2 + 5), int(xx + w / 2), 9):
                cv.fill(cv.rect(q, base - h, q + 2, base) & mm, P["stone"], .6)
    for s in (-1, 1):  # tượng trụ
        xx = cx + s * 72
        column(cv, xx, base - 112, base, 20, P["stone"], 4)
        cv.fill(cv.ell(xx, base - 60, 6), P["water"], cv.ball(xx, base - 60, 6, 6, 2, 7))
        cv.fill(cv.poly([(xx - 9, base - 118), (xx, base - 136), (xx + 9, base - 118)]), P["water"], cv.grad(0, base - 136, 0, base - 118, 4, 7))
    cv.fill(cv.poly([(cx - 34, base - 146), (cx + 34, base - 146), (cx + 22, base - 132), (cx - 22, base - 132)]), P["plank"], 5)  # phù hiệu búa
    cv.fill(cv.rect(cx - 4, base - 168, cx + 4, base - 140), P["plank"], 5.6)
    cv.fill(cv.rect(cx - 18, base - 174, cx + 18, base - 160), P["plank"], cv.grad(cx - 18, 0, cx + 18, 0, 7, 3))
    return finish(cv, P, cx, base, ("rect", bw * .5, 30), "cliff")


# ---------------------------------------------------------------- tháp, cổng, cột
def tower(P, w, h, seed, rmp="stone", rf="roof", spire=44, win=3, crown=False, snow=False):
    W, H = w + 46, h + spire + 26
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    top = base - h
    m = cv.poly([(cx - w / 2 + 3, top), (cx + w / 2 - 3, top), (cx + w / 2 + 2, base), (cx - w / 2 - 2, base)])
    x = np.mgrid[0:H, 0:W][1]
    u = (x - cx) / (w / 2)
    cv.fill(m, P[rmp], 4.6 - np.abs(u + .3) * 2.6 + tex_brick(H, W, 13, 8, seed, -1.2, .8) + .6)
    cv.fill(cv.rect(cx - w / 2 - 6, top - 4, cx + w / 2 + 6, top + 5), P[rmp], cv.grad(cx - w / 2, 0, cx + w / 2, 0, 6.4, 3))
    cv.fill(cv.rect(cx - w / 2 - 3, top + 6, cx + w / 2 + 3, top + 9), P[rmp], 1.2)
    for i in range(win):
        yy = top + 24 + i * (h - 60) / max(1, win)
        mm = cv.rect(cx - 5, yy, cx + 5, yy + 14) | cv.ell(cx, yy, 5, 6)
        cv.fill(shift(mm, 0, 2) | shift(mm, 0, -2) | shift(mm, -2, 0), P[rmp], 5.8)
        cv.fill(mm, P["accent"], cv.grad(0, yy - 6, 0, yy + 14, 7, 4.4))
    door(cv, cx, base, 18, 28, P)
    if crown:
        for q in range(-2, 3):
            xx = cx + q * (w / 2 + 4) / 2
            cv.fill(cv.rect(xx - 5, top - 14, xx + 4, top - 4), P[rmp], 5.4 - q * .6)
    else:
        rm = cv.poly([(cx - w / 2 - 11, top - 2), (cx, top - spire - 4), (cx + w / 2 + 11, top - 2)])
        cv.fill(rm, P[rf], 4.6 - u * 2.0 + tex_shingle(H, W, 9, 7, seed) * .8)
        if snow:
            y = np.mgrid[0:H, 0:W][0]
            c = rm & ((u < .1) | (y < top - spire * .5)) & (noise(H, W, 8, seed) > .34)
            cv.fill(c, P["ground"], 6.4 - u * 2)
        cv.fill(cv.ell(cx, top - spire - 6, 3.2), P["accent"], 6.6)
    return cv, cx, base, top


def watch_tower(P, fw, fh, seed, **o):
    cv, cx, base, top = tower(P, 50, 104, seed, "stone", "roof", 46, 2, False, True)
    return finish(cv, P, cx, base, ("rect", 30, 16))


def clock_tower(P, fw, fh, seed, **o):
    cv, cx, base, top = tower(P, 82, 136, seed, "stone", "roof", 56, 1)
    cy = top + 46
    cv.fill(cv.ell(cx, cy, 25), P["stone"], cv.ball(cx, cy, 26, 26, 2, 6.8))
    cv.fill(cv.ell(cx, cy, 21), P["accent"], cv.ball(cx, cy, 22, 22, 4.4, 7.4))
    for k in range(12):
        a = k * math.pi / 6
        cv.fill(cv.ell(cx + math.cos(a) * 17, cy + math.sin(a) * 17, 1.4), P["stone"], 1)
    cv.fill(cv.line([(cx, cy), (cx - 8, cy - 9)], 3) | cv.line([(cx, cy), (cx + 3, cy + 14)], 2), P["stone"], .6)
    for yy in (top + 84,):
        cv.fill(cv.rect(cx - 45, yy, cx + 45, yy + 5), P["stone"], cv.grad(cx - 45, 0, cx + 45, 0, 6, 2.6))
        cv.fill(cv.rect(cx - 43, yy + 6, cx + 43, yy + 7), P["stone"], 1)
        for s in (-1, 1):
            window(cv, cx + s * 22, yy + 20, 9, 13, P)
    return finish(cv, P, cx, base, ("rect", 46, 22))


def windmill(P, fw, fh, seed, **o):
    W, H = 190, 208
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    top = base - 108
    m = cv.poly([(cx - 30, top), (cx + 30, top), (cx + 48, base), (cx - 48, base)])
    x = np.mgrid[0:H, 0:W][1]
    cv.fill(m, P["plaster"], cv.grad(cx - 44, 0, cx + 44, 0, 6.2, 3.0) + (noise(H, W, 10, 4, 2) - .5) * 1.8)
    wall(cv, cx - 48, base - 22, cx + 48, base, P["stone"], 4.4, 14, 7, 2, cut=m)
    for yy in (base - 66,):
        cv.fill(cv.rect(cx - 44, yy, cx + 44, yy + 4) & m, P["plank"], 3)
    rf = cv.poly([(cx - 38, top + 4), (cx, top - 42), (cx + 38, top + 4)])
    cv.fill(rf, P["roof"], 4.8 - (x - cx) / 38 * 2 + tex_shingle(H, W, 9, 7, 3) * .8)
    cv.fill(cv.rect(cx - 40, top + 3, cx + 40, top + 7), P["plank"], 4)
    cv.fill(cv.rect(cx - 34, top + 8, cx + 34, top + 11), P["plaster"], 1.4)
    door(cv, cx, base, 22, 34, P)
    window(cv, cx - 24, base - 48, 11, 13, P)
    window(cv, cx + 24, base - 48, 11, 13, P)
    window(cv, cx, top + 44, 10, 12, P)
    hx, hy = cx, top + 8
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2 + .18
        ux, uy = math.cos(a), math.sin(a)
        px, py = -uy, ux
        q = [(hx + ux * 16 + px * 2, hy + uy * 16 + py * 2), (hx + ux * 80 + px * 2, hy + uy * 80 + py * 2), (hx + ux * 80 + px * 20, hy + uy * 80 + py * 20), (hx + ux * 16 + px * 18, hy + uy * 16 + py * 18)]
        cv.fill(cv.poly(q), P["plaster"], 5.8 - k * .5)
        for j in range(5):
            f = 16 + j * 16
            cv.fill(cv.line([(hx + ux * f + px * 2, hy + uy * f + py * 2), (hx + ux * f + px * 19, hy + uy * f + py * 19)], 1), P["plank"], 2.4)
        cv.fill(cv.line([(hx + ux * 80 + px * 11, hy + uy * 80 + py * 11), (hx + ux * 16 + px * 10, hy + uy * 16 + py * 10)], 1), P["plank"], 2.4)
        cv.fill(cv.line([(hx, hy), (hx + ux * 82, hy + uy * 82)], 3), P["plank"], 3.8)
    cv.fill(cv.ell(hx, hy, 7), P["plank"], cv.ball(hx, hy, 7, 7, 2, 6.6))
    return finish(cv, P, cx, base, ("rect", 50, 24), "trunk")


def arch(P, w, h, seed, rmp="stone", th=16, broken=False, inner=None, rune=None, moss=None, depth=8):
    """Cổng vòm hai trụ, có bề dày."""
    W, H = w + 34, h + 30
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    ri = w / 2 - th
    cy = base - h + w * .42
    y, x = np.mgrid[0:H, 0:W]
    out = cv.rect(cx - w / 2, cy, cx + w / 2, base) | (cv.ell(cx, cy, w / 2, w * .42) & (y <= cy))
    hole = cv.rect(cx - ri, cy, cx + ri, base) | (cv.ell(cx, cy, ri, w * .42 - th) & (y <= cy))
    m = out & ~hole
    if broken:
        n = noise(H, W, 9, seed + 2) - .5
        m &= ~((x > cx + w * .06) & (y < base - h * .52 + n * 22 + (x - cx) * .2) & (x < cx + w * .5))
        m &= ~((x > cx + w * .3) & (y < base - h * .34 + n * 16))
    back = shift(m, 0, depth) & hole
    if inner is not None:
        cv.fill(hole, P[inner], cv.grad(0, cy - w * .3, 0, base, 1.5, 4.8) + (noise(H, W, 12, seed, 2) - .5) * 3)
    cv.fill(back, P[rmp], 1.0 + tex_brick(H, W, 12, 10, seed, -.6, .4))
    a = np.arctan2(cy - y, x - cx)
    seg = np.where(y < cy, (np.floor(a * 7)).astype(int), (y // 13) + 40)
    hs = ((seg * 37) % 7) / 7 - .5
    t = 4.6 + hs * 1.3 - (x - cx) / w * 2.0 + bayer(H, W) * .4
    joint = np.where(y < cy, (a * 7 % 1) < .10, (y % 13) == 0)
    t = np.where(joint, t - 1.8, t)
    cv.fill(m, P[rmp], t)
    cv.fill(m & ~shift(m, 2, 2), P[rmp], 6.6)
    cv.fill(m & ~shift(m, -2, -2) & ~(m & ~shift(m, 2, 2)), P[rmp], 1.8)
    for s in (-1, 1):
        xx = cx + s * (w / 2 - th / 2)
        cv.fill(cv.rect(xx - th / 2 - 4, base - 9, xx + th / 2 + 4, base), P[rmp], cv.grad(xx - th, 0, xx + th, 0, 6, 2.6))
        if not (broken and s > 0):
            cv.fill(cv.rect(xx - th / 2 - 3, cy - 4, xx + th / 2 + 3, cy + 2), P[rmp], cv.grad(xx - th, 0, xx + th, 0, 6.4, 3))
    if rune:
        for k in range(5):
            an = math.pi * (.18 + .16 * k)
            px, py = cx + math.cos(an) * (w / 2 - th / 2), cy - math.sin(an) * (w * .42 - th / 2)
            if m[int(py), int(px)]:
                cv.fill(cv.ell(px, py, 3), P[rune], cv.ball(px, py, 3, 3, 3, 7.2))
        for s in (-1, 1):
            for k in range(3):
                yy = cy + 16 + k * 14
                if yy < base - 12 and m[int(yy), int(cx + s * (w / 2 - th / 2))]:
                    cv.fill(cv.rect(cx + s * (w / 2 - th / 2) - 2, yy, cx + s * (w / 2 - th / 2) + 2, yy + 6), P[rune], 5.6)
    if broken:
        rubble(cv, cx + ri * .2, cx + w / 2 + 6, base, P[rmp], seed, 8)
    if moss:
        weather(cv, P, seed, moss)
    return cv, cx, base


def obelisk(P, fw, fh, seed, **o):
    cv = Cv(48, 96, seed)
    cx, base = 24, 89
    cv.fill(cv.rect(cx - 16, base - 9, cx + 16, base), P["stone"], cv.grad(8, 0, 40, 0, 6, 2.4))
    cv.fill(cv.rect(cx - 12, base - 15, cx + 12, base - 9), P["stone"], cv.grad(8, 0, 40, 0, 5.4, 2))
    cv.fill(cv.poly([(cx - 10, base - 15), (cx - 7, base - 70), (cx, base - 82), (cx, base - 15)]), P["stone"], 5.2 + tex_brick(96, 48, 40, 14, 1, -1, .5))
    cv.fill(cv.poly([(cx, base - 15), (cx, base - 82), (cx + 7, base - 70), (cx + 10, base - 15)]), P["stone"], 2.6 + tex_brick(96, 48, 40, 14, 1, -.8, .5))
    cv.fill(cv.poly([(cx - 7, base - 70), (cx, base - 82), (cx + 7, base - 70), (cx, base - 66)]), P["accent"], 5.8)
    for k in range(4):
        yy = base - 26 - k * 11
        cv.fill(cv.rect(cx - 5, yy, cx - 2, yy + 5) | cv.rect(cx - 5, yy + 2, cx + 3, yy + 3), P["accent"], 5.6 - k * .3)
    if P is THEMES["meadow"] or P is THEMES["snow"]:
        weather(cv, P, 5, "leaf" if P is THEMES["meadow"] else "ground")
    return finish(cv, P, cx, base, (18, 6))


def ruin_wall(P, fw, fh, seed, **o):
    w = fw * T
    cv = Cv(w + 24, 76, seed)
    cx, base = cv.w // 2, 69
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    n = noise(cv.h, cv.w, 15, seed + 4, 2) - .5
    prof = base - 34 - np.sin((x + seed * 9) / 17.0) * 10 - n * 30
    m = (np.abs(x - cx) < w / 2 - 2) & (y > prof) & (y <= base)
    stepy = (y // 8) * 8
    m &= stepy + 4 > prof
    cv.fill(shift(m, -6, 5) & ~m & (y < base - 3), P["stone"], 5.8)
    cv.fill(m, P["stone"], cv.grad(cx - w / 2, 0, cx + w / 2, 0, 5.0, 3.2) + tex_brick(cv.h, cv.w, 15, 8, seed, -1.6, .9))
    cv.fill(m & ~shift(m, 2, 0), P["stone"], 6.6)
    mm = cv.rect(cx - 7, base - 26, cx + 5, base) | cv.ell(cx - 1, base - 26, 6, 6)
    if fw >= 3:
        cv.fill(mm & m, P["stone"], .4)
    rubble(cv, cx - w / 2, cx + w / 2, base + 2, P["stone"], seed, 7)
    weather(cv, P, seed, {"snow": "ground", "desert": "ground", "volcano": "cliff", "underwater": "blossom", "aurora": "ground"}.get(o.get("theme"), "leaf"), .55)
    return finish(cv, P, cx, base, ("rect", w * .46, 10))


def ruin_arch(P, fw, fh, seed, theme="", **o):
    cv, cx, base = arch(P, fw * T - 6, 96 + fw * 4, seed, "stone", 22, True, None, None, {"underwater": "blossom", "aurora": "ground"}.get(theme, "leaf"), 12)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14))


def throne_arch(P, fw, fh, seed, theme="", **o):
    cv, cx, base = arch(P, fw * T - 8, 130, seed, "stone", 26, False, "water" if theme == "snow" else "leaf2", "accent", "ground" if theme == "snow" else None, 12)
    for s in (-1, 1):
        a = shard(P, 3 + s, 12, 54, "ice" if theme == "snow" else "leaf2", 3).a
        cv.paste(a, int(cx + s * (fw * 16 - 20) - a.shape[1] / 2), base - a.shape[0])
    return finish(cv, P, cx, base, ("rect", fw * 16, 18))


def mine_gate(P, fw, fh, seed, **o):
    W, H = fw * T + 26, 118
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    s = rock(P, 91, fw * T - 4, 92, "cliff").a
    cv.paste(s, cx - s.shape[1] // 2, base - s.shape[0] + 4)
    m = cv.rect(cx - 27, base - 50, cx + 27, base) | cv.ell(cx, base - 50, 27, 10)
    cv.fill(m, P["cliff"], cv.grad(0, base - 60, 0, base, .2, 1.8))
    for x in (cx - 30, cx + 24):
        cv.fill(cv.rect(x, base - 58, x + 7, base), P["plank"], 4 + tex_plank(H, W, 4, 1) * .6)
        edges(cv, x, base - 58, x + 7, base, P["plank"], 5.6, 1.4)
    cv.fill(cv.rect(cx - 37, base - 67, cx + 37, base - 57), P["plank"], 4.6 + tex_plank(H, W, 5, 1, False) * .7)
    cv.fill(cv.rect(cx - 37, base - 67, cx + 37, base - 66), P["plank"], 6.4)
    for k in range(4):
        cv.fill(cv.rect(cx - 18, base - 3 - k * 7, cx + 18, base - 1 - k * 7), P["plank"], 3 - k * .5)
    for s2 in (-1, 1):
        cv.fill(cv.line([(cx + s2 * 13, base), (cx + s2 * 7, base - 34)], 2), P["stone"], 5)
        lantern(cv, cx + s2 * 33, base - 40, P)
    return finish(cv, P, cx, base, ("rect", fw * 15, 14), "cliff")


def sun_column(P, fw, fh, seed, rmp="stone", **o):
    broken = seed % 3 == 0
    h = 92 if not broken else 54
    cv = Cv(52, h + 24, seed)
    cx, base = 26, h + 16
    column(cv, cx, base - h, base, 20, P[rmp], 5, broken, seed)
    if not broken:
        cv.fill(cv.ell(cx, base - h - 3, 7, 4), P["accent"], cv.ball(cx, base - h - 3, 8, 5, 2, 7))
        for k in (22, 24, 58, 60):
            cv.fill(cv.rect(cx - 10, base - k, cx + 10, base - k), P["accent"], 4)
    else:
        rubble(cv, cx - 20, cx + 20, base + 1, P[rmp], seed, 5)
    return finish(cv, P, cx, base, (18, 6))


# ---------------------------------------------------------------- vật nhỏ
def well(P, fw, fh, seed, **o):
    cv = Cv(80, 84, seed)
    cx, base = 40, 77
    cv.fill(cv.rect(cx - 25, base - 20, cx + 25, base - 2) | cv.ell(cx, base - 3, 25, 7), P["stone"], cv.grad(cx - 25, 0, cx + 25, 0, 5.6, 2.2) + tex_brick(84, 80, 12, 7, 2, -1.2, .7))
    cv.fill(cv.ell(cx, base - 21, 26, 9), P["stone"], 6)
    cv.fill(cv.ell(cx, base - 21, 19, 6), P["water"], cv.grad(0, base - 27, 0, base - 15, .4, 4))
    for x in (cx - 23, cx + 19):
        cv.fill(cv.rect(x, base - 56, x + 4, base - 18), P["plank"], 4)
        edges(cv, x, base - 56, x + 4, base - 18, P["plank"], 5.6, 1.6)
    cv.fill(cv.rect(cx - 20, base - 48, cx + 20, base - 45), P["plank"], 3)
    cv.fill(cv.line([(cx, base - 45), (cx, base - 30)], 1), P["plaster"], 5)
    cv.fill(cv.rect(cx - 5, base - 31, cx + 5, base - 23), P["plank"], cv.grad(cx - 5, 0, cx + 5, 0, 6, 2))
    roof(cv, [(cx - 18, base - 72), (cx + 18, base - 72), (cx + 33, base - 52), (cx - 33, base - 52)], P["roof"], "shingle", 6, 3, 1)
    cv.fill(cv.rect(cx - 33, base - 52, cx + 33, base - 50), P["plank"], 3.4)
    return finish(cv, P, cx, base, (28, 9))


def shrine_stone(P, fw, fh, seed, **o):
    cv = Cv(60, 70, seed)
    cx, base = 30, 63
    cv.fill(cv.rect(cx - 22, base - 9, cx + 22, base), P["stone"], cv.grad(8, 0, 52, 0, 6, 2.6) + tex_brick(70, 60, 11, 9, 1, -1.2, .5))
    m = cv.poly([(cx - 15, base - 9), (cx - 17, base - 36), (cx - 8, base - 52), (cx + 7, base - 54), (cx + 16, base - 38), (cx + 14, base - 9)])
    cv.fill(m, P["stone"], cv.grad(cx - 15, base - 54, cx + 15, base, 6.2, 2.2) + (noise(70, 60, 9, 3, 2) - .5) * 2)
    cv.fill(cv.ell(cx, base - 32, 8) & ~cv.ell(cx, base - 32, 6), P["accent"], 5.6)
    cv.fill(cv.rect(cx, base - 42, cx + 1, base - 18) | cv.rect(cx - 5, base - 25, cx + 6, base - 24), P["accent"], 5)
    weather(cv, P, 4, {"snow": "ground", "night": "leaf3"}.get(o.get("theme"), "leaf"), .5)
    return finish(cv, P, cx, base, (22, 7))


def cart(P, fw, fh, seed, **o):
    cv = Cv(88, 60, seed)
    cx, base = 42, 53
    cv.fill(cv.poly([(cx - 30, base - 28), (cx + 26, base - 28), (cx + 22, base - 11), (cx - 26, base - 11)]), P["plank"], 4.2 + tex_plank(60, 88, 6, 2, False) * .7)
    cv.fill(cv.rect(cx - 31, base - 30, cx + 27, base - 27), P["plank"], 6)
    cv.fill(cv.line([(cx + 24, base - 20), (cx + 42, base - 5)], 3), P["plank"], 3)
    cargo = {"volcano": ("cliff", "water"), "snow": ("ice", "ice"), "night": ("leaf2", "accent")}.get(o.get("theme"), ("leaf2", "accent"))
    for k in range(6):
        x = cx - 22 + k * 8
        cv.fill(cv.ell(x, base - 32 - (k % 2) * 4, 7, 6), P[cargo[k % 2]], cv.ball(x, base - 32 - (k % 2) * 4, 7, 6, 1.6, 6.6))
    cv.fill(cv.ell(cx - 4, base - 9, 11), P["plank"], 2)
    cv.fill(cv.ell(cx - 4, base - 9, 8), P["plank"], 4.4)
    for k in range(4):
        a = k * math.pi / 4
        cv.fill(cv.line([(cx - 4 - math.cos(a) * 9, base - 9 - math.sin(a) * 9), (cx - 4 + math.cos(a) * 9, base - 9 + math.sin(a) * 9)], 1), P["plank"], 1.2)
    cv.fill(cv.ell(cx - 4, base - 9, 2.6), P["stone"], 5)
    return finish(cv, P, cx, base, (34, 9), "trunk")


def camp_tent(P, fw, fh, seed, **o):
    cv = Cv(96, 78, seed)
    cx, base = 46, 71
    cv.fill(cv.poly([(cx - 8, base - 58), (cx + 10, base - 58), (cx + 42, base - 4), (cx + 12, base)]), P["roof"], 2.6 + ((np.mgrid[0:78, 0:96][1] // 8) % 2) * .6)
    cv.fill(cv.poly([(cx - 8, base - 58), (cx - 40, base - 2), (cx + 14, base)]), P["roof"], cv.grad(cx - 40, 0, cx + 14, 0, 6.2, 4.2) + ((np.mgrid[0:78, 0:96][1] // 8) % 2) * .7)
    cv.fill(cv.poly([(cx - 8, base - 44), (cx - 22, base - 1), (cx + 4, base)]), P["trunk"], .6)
    cv.fill(cv.poly([(cx - 8, base - 44), (cx - 22, base - 1), (cx - 15, base - 1)]), P["plaster"], 5.4)
    cv.fill(cv.line([(cx - 8, base - 64), (cx - 8, base - 54)], 2), P["plank"], 4)
    cv.fill(cv.line([(cx + 10, base - 64), (cx + 10, base - 55)], 2), P["plank"], 3)
    return finish(cv, P, cx, base, (40, 10), "trunk")


def nomad_tent(P, fw, fh, seed, **o):
    cv = Cv(128, 104, seed)
    cx, base = 64, 96
    x = np.mgrid[0:104, 0:128][1]
    stripe = ((x - cx) // 12) % 2
    rf = P["roof" if seed % 2 else "roof2"]
    m = cv.poly([(cx - 48, base), (cx - 44, base - 38), (cx + 44, base - 38), (cx + 48, base)])
    cv.fill(m, P["plaster"], cv.grad(cx - 48, 0, cx + 48, 0, 6, 2.8))
    cv.fill(m & (stripe == 1), rf, cv.grad(cx - 48, 0, cx + 48, 0, 5.4, 2.2))
    top = cv.poly([(cx - 54, base - 34), (cx, base - 84), (cx + 54, base - 34), (cx + 30, base - 40), (cx, base - 44), (cx - 30, base - 40)])
    cv.fill(top, rf, cv.grad(cx - 50, 0, cx + 50, 0, 6, 2))
    cv.fill(top & ((((x - cx) / np.maximum(1, np.mgrid[0:104, 0:128][0] - (base - 90) + 1)) * 4).astype(int) % 2 == 1), P["plaster"], cv.grad(cx - 50, 0, cx + 50, 0, 6.4, 2.6))
    for q in range(-5, 6):
        cv.fill(cv.poly([(cx + q * 10 - 5, base - 37 - (5 - abs(q)) * .9), (cx + q * 10 + 5, base - 37 - (5 - abs(q)) * .9), (cx + q * 10, base - 29)]), P["accent"], 5 - q * .2)
    cv.fill(cv.poly([(cx - 16, base), (cx, base - 36), (cx + 16, base)]), P["trunk"], .6)
    cv.fill(cv.poly([(cx - 16, base), (cx - 1, base - 36), (cx - 7, base)]), P["plaster"], 5)
    cv.fill(cv.line([(cx, base - 96), (cx, base - 82)], 2), P["plank"], 3)
    cv.fill(cv.poly([(cx + 1, base - 96), (cx + 16, base - 92), (cx + 1, base - 87)]), P["roof"], 5)
    return finish(cv, P, cx, base, ("rect", 48, 16), "trunk")


def boat(P, fw, fh, seed, snow=False, **o):
    cv = Cv(96, 56, seed)
    cx, base = 48, 46
    cv.fill(cv.poly([(cx - 42, base - 24), (cx + 42, base - 24), (cx + 28, base), (cx - 28, base)]), P["plank"], 4 + tex_plank(56, 96, 7, 2, False) * .8)
    cv.fill(cv.ell(cx, base - 24, 42, 9), P["plank"], 6)
    cv.fill(cv.ell(cx, base - 23, 36, 6), P["plank"], 1.2)
    for x in (cx - 14, cx + 12):
        cv.fill(cv.rect(x - 4, base - 29, x + 3, base - 18), P["plank"], 5)
    cv.fill(cv.line([(cx - 26, base - 34), (cx + 30, base - 14)], 2), P["plank"], 5.6)
    if snow:
        weather(cv, P, 3, "ground", .35)
        cv.fill(cv.ell(cx, base, 40, 5), P["ice"], 6)
    return finish(cv, P, cx, base, (38, 6), "trunk")


def frozen_boat(P, fw, fh, seed, **o):
    return boat(P, fw, fh, seed, True)


def fruit_tree(P, fw, fh, seed, **o):
    return broad(P, 300 + seed % 5, .82, "leaf", P["flowers"][1 + seed % 2])


def great_tree(P, fw, fh, seed, **o):
    """Cây cổ thụ khổng lồ."""
    W, H = 420, 400
    cv = Cv(W, H, 9)
    cx, base = W // 2, H - 14
    y, x = np.mgrid[0:H, 0:W]
    top = base - 200
    k = np.clip((y - top) / (base - top), 0, 1)
    c = cx + np.sin(k * 4) * 6
    half = 30 + 8 * np.sin(k * 5) + np.clip(k - .66, 0, 1) ** 1.6 * 300
    half = np.minimum(half, 92)
    m = (np.abs(x - c) < half + noise(H, W, 14, 3) * 5) & (y > top) & (y < base - 4 + np.sin(x / 9.0) * 5 - np.abs(x - cx) * .05)
    u = (x - c) / half
    bark = np.sin((x - c) / (3.2 + k * 1.6) + noise(H, W, 26, 5) * 9)
    cv.fill(m, P["trunk"], 3.9 - u * 2.4 + bark * 1.1 + (noise(H, W, 8, 7) - .5) * 1.4)
    for s, ln in ((-1, 1), (1, 1), (-1, .55), (1, .5), (-1, .2), (1, .24)):  # rễ
        n = 26
        for i in range(n):
            f = i / (n - 1)
            rx = cx + s * (34 + (30 + 74 * ln) * f)
            ry = base - 40 + 44 * f ** .55 - 12 * (1 - ln) * (1 - f) + (1 - ln) * 4 * f
            rr = 15 * (1 - f) ** .8 + 2.2
            cv.fill(cv.ell(rx, ry, rr, rr * .72), P["trunk"], cv.ball(rx, ry, rr + 1, rr * .8 + 1, 1.2, 5.6) - (s > 0) * .5)
    for s in (-1, 1):
        for w, t in ((20, 1.8), (14, 3.6), (6, 5)):
            cv.fill(cv.line([(cx, top + 60), (cx + s * 56, top + 10), (cx + s * 100, top - 30)], w), P["trunk"], t - (s > 0) * .8)
    hm = cv.ell(cx - 2, base - 46, 17, 24)
    cv.fill(hm, P["trunk"], 0)
    cv.fill(cv.ell(cx - 1, base - 42, 12, 18), P["accent"], cv.grad(0, base - 66, 0, base - 24, .4, 4.4))
    e = cv.ell(cx - 2, base - 46, 21, 28) & ~hm
    cv.fill(e & m, P["trunk"], cv.grad(cx - 20, 0, cx + 20, 0, 6, 2.6))
    L = Leaf(cv, 33, 4.0, 13, 6)
    r = random.Random(8)
    cy = top - 34
    L.blob(cx, cy, 168, 106, .2, 4.0, .35)
    bl = []
    for i in range(26):
        a = r.uniform(0, 6.283)
        d = math.sqrt(r.random())
        bl.append((cx + math.cos(a) * d * 142, cy + math.sin(a) * d * 80, r.uniform(34, 52)))
    for bx, by, br in sorted(bl, key=lambda b: b[1]):
        kk = (by - cy) / 100
        L.blob(bx, by, br, br * .80, .8 - kk * .5, 6.8 - kk * 1.9 - (bx - cx) / 150 * 1.1, .45, 1.6)
    L.paint(P["leaf"])
    sel = np.nonzero(L.m)
    for _ in range(90):
        i = r.randrange(len(sel[0]))
        cv.color(cv.ell(sel[1][i], sel[0][i], 1.5), P["flowers"][r.choice([0, 2, 2])])
    for dx, ln in ((-120, 52), (-86, 34), (94, 44), (128, 58), (-30, 22), (44, 26)):  # dây leo
        yy = cy + 60 - abs(dx) * .22
        for j in range(ln):
            xx = cx + dx + math.sin(j / 6 + dx) * 2
            cv.fill(cv.rect(xx, yy + j, xx + 1, yy + j), P["leaf"], 4 - j / ln * 2)
            if j % 6 == 0:
                cv.fill(cv.ell(xx + (2 if j % 12 else -2), yy + j, 2.4, 1.6), P["leaf"], 5)
    cv.outline(tuple(P["leaf"][0]), sel=tuple(P["leaf"][1]))
    return done(cv, cx, base, (118, 30))


# ---------------------------------------------------------------- băng, biển, cát
def frost_spire(P, fw, fh, seed, **o):
    s = shard(P, 17, 34, 190, "ice", 3)
    return s


def ice_shard(P, fw, fh, seed, **o):
    return shard(P, seed + 5, 12, 46, "ice", 3)


def ice_cave(P, fw, fh, seed, **o):
    cv = Cv(fw * T + 24, 96, seed)
    cx, base = cv.w // 2, 88
    for dx, h in ((-44, 70), (40, 64), (-24, 82), (22, 78)):
        s = shard(P, int(dx) + 90, 13, h, "ice", 2).a
        cv.paste(s, int(cx + dx - s.shape[1] / 2), base - s.shape[0])
    m = cv.rect(cx - 20, base - 32, cx + 20, base) | cv.ell(cx, base - 32, 20, 18)
    cv.fill(shift(m, -4, 0) | shift(m, 0, 4) | shift(m, 0, -4), P["ice"], 5.8)
    cv.fill(m, P["water"], cv.grad(0, base - 50, 0, base, .2, 3.4))
    return finish(cv, P, cx, base, (44, 10), "ice")


def rib(cv, x, base, h, w, lean, P, th=7, rmp="plaster", front=True):
    pts = []
    for i in range(22):
        k = i / 21
        a = k * math.pi * .86
        pts.append((x + lean * k * 16 + math.sin(a) * w, base - k * h))
    for i in range(len(pts) - 1):
        t = th * (1 - i / 26) + 1
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        cv.fill(cv.line([(x0, y0), (x1, y1)], int(t)), P[rmp], (5.4 if front else 3.2) - i * .02)
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        cv.fill(cv.line([(x0 - 1, y0 - 1), (x1 - 1, y1 - 1)], 1), P[rmp], 7 if front else 4.6)
        cv.fill(cv.line([(x0 + 2, y0 + 1), (x1 + 2, y1 + 1)], 1), P[rmp], 2.4 if front else 1.6)


def bones(P, fw, fh, seed, rmp="plaster", skull=True, hgt=84, **o):
    """Bộ xương khổng lồ: hàng sườn cong và sọ."""
    W, H = fw * T + 70, hgt + 30
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    n = fw + 2
    x0, x1 = cx - fw * 16 + 10, cx + fw * 16 - (46 if skull else 8)
    for i in range(n):
        f = i / (n - 1)
        x = x0 + (x1 - x0) * f
        h = hgt * (.50 + .50 * math.sin(math.pi * (.16 + .70 * f)))
        rib(cv, x + 12, base - 10, h * .74, 11, .5, P, 5, rmp, False)
    for i in range(int((x1 - x0) / 9)):
        x = x0 + i * 9
        yy = base - 7 - math.sin(i / max(1, (x1 - x0) / 9) * math.pi) * 3
        cv.fill(cv.ell(x, yy, 6, 5), P[rmp], cv.ball(x, yy, 6, 5, 1.6, 6.6))
    for i in range(n):
        f = i / (n - 1)
        x = x0 + (x1 - x0) * f
        h = hgt * (.50 + .50 * math.sin(math.pi * (.16 + .70 * f)))
        rib(cv, x, base, h, 14, .5, P, 8, rmp, True)
    if skull:
        sx, sy = x1 + 28, base - 20
        cv.fill(cv.ell(sx, sy - 4, 24, 20) | cv.poly([(sx + 4, sy - 12), (sx + 36, sy + 2), (sx + 36, sy + 13), (sx, sy + 14)]), P[rmp], cv.ball(sx - 2, sy - 4, 32, 26, 1.4, 6.8))
        cv.fill(cv.poly([(sx, sy + 12), (sx + 34, sy + 14), (sx + 28, sy + 20), (sx - 4, sy + 19)]), P[rmp], 3.2)
        cv.fill(cv.ell(sx + 4, sy - 4, 7, 6), P["trunk"], 0)
        cv.fill(cv.ell(sx + 27, sy + 3, 3, 2), P["trunk"], 0)
        for q in range(5):
            xx = sx + 4 + q * 7
            cv.fill(cv.poly([(xx, sy + 11), (xx + 5, sy + 11), (xx + 2, sy + 18)]), P[rmp], 7)
        for s in (0, 1):
            cv.fill(cv.poly([(sx - 10, sy - 18 + s * 3), (sx - 2, sy - 21), (sx - 22, sy - 38 + s * 8)]), P[rmp], 5.4 - s * 2)
    return finish(cv, P, cx, base, ("rect", fw * 15, 12), "trunk")


def wyrm_bones(P, fw, fh, seed, **o):
    return bones(P, fw, fh, seed, "plaster", True, 88)


def whale_bones(P, fw, fh, seed, **o):
    return bones(P, fw, fh, seed, "plaster", True, 104)


def titan_bones(P, fw, fh, seed, **o):
    return bones(P, fw, fh, seed, "plaster", True, 78)


def rock_arch(P, fw, fh, seed, **o):
    """Cầu đá tự nhiên bắc qua hẻm."""
    W, H = fw * T + 110, 170
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = np.mgrid[0:H, 0:W]
    n = noise(H, W, 18, seed, 2) - .5
    out = ((x - cx) / (W * .46)) ** 2 + ((y - (base)) / 150) ** 2 + n * .12 < 1
    hole = ((x - cx) / (fw * 16 + 4)) ** 2 + ((y - base) / 104) ** 2 + n * .10 < 1
    m = out & ~hole & (y <= base)
    band = ((y + n * 16) / 9) % 2
    t = 4.6 - (x - cx) / W * 3.6 + np.where(band < 1, .8, -.6) + n * 3 + bayer(H, W) * .5
    inner = hole & shift(m, 0, 13) & (y <= base)
    cv.fill(inner, P["cliff"], 1.0 + n * 2)
    cv.fill(m, P["cliff"], t)
    cv.fill(m & ~shift(m, 5, 2), P["cliff"], 6.8)
    cv.fill(m & shift(hole, 4, 0) & ~hole, P["cliff"], 1.2)
    return finish(cv, P, cx, base, None, "cliff")


def hourglass(P, fw, fh, seed, **o):
    W, H = 128, 168
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 9
    for y0 in (base - 13, base - 148):
        cv.fill(cv.rect(cx - 46, y0, cx + 46, y0 + 13), P["accent"], cv.grad(cx - 46, 0, cx + 46, 0, 6.4, 1.6))
        cv.fill(cv.rect(cx - 46, y0, cx + 46, y0 + 1), P["accent"], 7)
        cv.fill(cv.rect(cx - 40, y0 + 5, cx + 40, y0 + 7), P["accent"], 1.2)
    for s in (-1, 1):
        column(cv, cx + s * 40, base - 134, base - 13, 9, P["accent"], 2)
    y, x = np.mgrid[0:H, 0:W]
    mid = base - 74
    half = 6 + np.abs(y - mid) ** 1.18 * .155
    half = np.minimum(half, 31)
    m = (np.abs(x - cx) < half) & (y > base - 135) & (y < base - 13)
    cv.fill(m, P["water"], 5.6 - (x - cx) / 31 * 1.8 + bayer(H, W) * .6)
    up = m & (y < mid) & (y > mid - 34 + np.abs(x - cx) * .15) & (np.abs(x - cx) < half - 3)
    dn = m & (y > base - 18 - (30 - np.abs(x - cx)) * .9) & (np.abs(x - cx) < half - 2)
    st = cv.rect(cx - 1, mid, cx + 1, base - 14) & m
    cv.fill(up | dn | st, P["accent"], 5.6 - (x - cx) / 31 * 1.8 + bayer(H, W) * .8)
    hl = m & (np.abs(x - cx + half * .66) < 2)
    cv.fill(hl, P["water"], 7)
    for s in (-1, 1):
        rubble(cv, cx + s * 44 - 10, cx + s * 44 + 10, base, P["stone"], 3 + s, 4)
    return finish(cv, P, cx, base, ("rect", 46, 16), "cliff")


def palm_(P, fw, fh, seed, **o):
    from map_flora import palm
    return palm(P, seed, 1.0 + (seed % 3) * .10)


def shipwreck(P, fw, fh, seed, **o):
    W, H = fw * T + 60, fh * T + 150
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    y, x = np.mgrid[0:H, 0:W]
    hull = cv.poly([(cx - 150, base - 92), (cx - 118, base - 108), (cx - 60, base - 84), (cx + 60, base - 78), (cx + 108, base - 100), (cx + 152, base - 130), (cx + 138, base - 60), (cx + 96, base - 8), (cx - 92, base), (cx - 132, base - 30)])
    t = 3.6 + tex_plank(H, W, 9, 3, False) * .9 - np.clip((y - base + 70) / 70, 0, 1) * 1.6 - (x - cx) / W * 1.2
    cv.fill(hull, P["plank"], t)
    # sàn
    cv.fill(cv.poly([(cx - 118, base - 108), (cx - 60, base - 86), (cx + 60, base - 80), (cx + 108, base - 101), (cx + 84, base - 118), (cx + 40, base - 104), (cx - 44, base - 108), (cx - 92, base - 122)]), P["plank"], 5.0 + tex_plank(H, W, 8, 4) * .7)
    for pts in ([(cx - 150, base - 94), (cx - 118, base - 110), (cx - 60, base - 86), (cx + 60, base - 80), (cx + 108, base - 102), (cx + 152, base - 132)],):
        cv.fill(cv.line(pts, 6), P["plank"], 5.8)
        cv.fill(cv.line([(a, b + 4) for a, b in pts], 2), P["plank"], 1)
    # lỗ thủng thấy sườn tàu
    hole = cv.poly([(cx - 20, base - 62), (cx + 16, base - 70), (cx + 58, base - 56), (cx + 62, base - 26), (cx + 22, base - 12), (cx - 24, base - 26)])
    cv.fill(hole, P["plank"], .2)
    for k in range(4):
        xx = cx - 12 + k * 18
        cv.fill(cv.line([(xx, base - 64), (xx + 4, base - 40), (xx + 1, base - 16)], 4) & hole, P["plank"], 3)
    for k in range(3):
        xx = cx - 100 + k * 34
        cv.fill(cv.ell(xx, base - 56, 7), P["plank"], 1)
        cv.fill(cv.ell(xx, base - 56, 4), P["accent"], cv.ball(xx, base - 56, 5, 5, .5, 4.4))
    # cột buồm gãy
    for (xa, ya, xb, yb, w) in ((cx - 40, base - 96, cx - 66, base - 228, 9), (cx + 42, base - 92, cx + 60, base - 160, 8)):
        cv.fill(cv.line([(xa, ya), (xb, yb)], w), P["plank"], 3.8)
        cv.fill(cv.line([(xa - 2, ya), (xb - 2, yb)], 2), P["plank"], 6)
        cv.fill(cv.line([(xa + 3, ya), (xb + 3, yb)], 2), P["plank"], 1.4)
    cv.fill(cv.line([(cx - 112, base - 178), (cx - 8, base - 194)], 5), P["plank"], 4.4)
    n = noise(H, W, 14, 8, 2) - .5
    sail = cv.poly([(cx - 108, base - 176), (cx - 12, base - 191), (cx - 22, base - 128), (cx - 60, base - 116), (cx - 98, base - 130)]) & (n > -.17) & (y < base - 116 + n * 60)
    cv.fill(sail, P["plaster"], 4.8 + np.sin((x + y * .3) / 9) * 1.3 - (x - cx + 60) / 60 + n * 2)
    cv.fill(cv.line([(cx - 64, base - 222), (cx - 140, base - 98)], 1) | cv.line([(cx - 64, base - 222), (cx + 40, base - 96)], 1), P["plank"], 2)
    # mũi tàu
    cv.fill(cv.line([(cx + 148, base - 126), (cx + 174, base - 152)], 6), P["plank"], 4.6)
    cv.fill(cv.ell(cx + 150, base - 122, 10), P["accent"], cv.ball(cx + 150, base - 122, 10, 10, 1, 6))
    moss = hull & (noise(H, W, 11, 4, 2) > .60)
    cv.fill(moss, P["blossom"], 2.8 + n * 4)
    for dx, kk in ((-110, 0), (-70, 1), (80, 2), (112, 1)):
        from map_flora import coral_branch, coral_brain
        s = (coral_branch(P, dx + 300, .62, ("leaf", "leaf2", "leaf3")[kk]) if dx % 4 else coral_brain(P, 3, .6, "leaf2")).a
        cv.paste(s, int(cx + dx - s.shape[1] / 2), base - s.shape[0] + 2)
    return finish(cv, P, cx, base, ("rect", 140, 24), "trunk")


def sea_dome(P, fw, fh, seed, **o):
    W, H = fw * T + 60, 210
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 10
    r = fw * 15
    for k in range(3):
        cv.fill(cv.rect(cx - r - 14 + k * 5, base - 6 - k * 6, cx + r + 14 - k * 5, base - k * 6), P["stone"], cv.grad(cx - r, 0, cx + r, 0, 6.4, 2.6))
        cv.fill(cv.rect(cx - r - 14 + k * 5, base - 1 - k * 6, cx + r + 14 - k * 5, base - k * 6), P["stone"], 1.4)
    fy = base - 18
    wall(cv, cx - r + 4, fy - 64, cx + r - 4, fy, P["stone"], 2.2, 18, 11, 2)
    for i in range(6):
        column(cv, cx - r + 10 + (2 * r - 20) * i / 5, fy - 62, fy, 12, P["stone"], 3)
    m = cv.rect(cx - 17, fy - 40, cx + 17, fy) | cv.ell(cx, fy - 40, 17, 14)
    cv.fill(m, P["accent"], cv.grad(0, fy - 54, 0, fy, .4, 4))
    cv.fill(cv.rect(cx - r - 5, fy - 74, cx + r + 5, fy - 64), P["stone"], cv.grad(cx - r, 0, cx + r, 0, 6.6, 3))
    cv.fill(cv.rect(cx - r, fy - 63, cx + r, fy - 61), P["stone"], 1)
    y, x = np.mgrid[0:H, 0:W]
    dm = ((x - cx) / (r - 4)) ** 2 + ((y - (fy - 74)) / (r * .92)) ** 2 <= 1
    dm &= y < fy - 73
    u = (x - cx) / np.sqrt(np.maximum(1, (r - 4) ** 2 - ((y - fy + 74) / .92) ** 2))
    cv.fill(dm, P["roof"], cv.ball(cx, fy - 74, r, r, .6, 6.8) + (np.abs((u * 4) % 1) < .08) * -1.6 + (((fy - y) % 18) == 0) * -.9)
    crack = dm & (np.abs(noise(H, W, 20, 5, 2) - .5) < .02) & (x > cx)
    cv.fill(crack, P["roof"], .4)
    cv.fill(cv.rect(cx - 3, fy - 74 - r * .92 - 14, cx + 3, fy - 70 - r * .92), P["accent"], 5)
    cv.fill(cv.ell(cx, fy - 78 - r * .92 - 14, 8), P["accent"], cv.ball(cx, fy - 78 - r * .92 - 14, 8, 8, 2, 7.4))
    weather(cv, P, 5, "blossom", .58)
    return finish(cv, P, cx, base, ("rect", r + 12, 20))


def giant_clam(P, fw, fh, seed, **o):
    cv = Cv(92, 74, seed)
    cx, base = 46, 66
    y, x = np.mgrid[0:74, 0:92]
    a = np.arctan2(base - 18 - y, x - cx)
    wav = np.sin(a * 11) * 3
    up = (((x - cx) / (38 + wav)) ** 2 + ((y - (base - 22)) / (40 + wav)) ** 2 <= 1) & (y < base - 18)
    cv.fill(up, P["leaf3"], cv.ball(cx, base - 22, 40, 42, 1.6, 6.6) + (np.sin(a * 11) < -.3) * -1.4)
    inn = (((x - cx) / 31) ** 2 + ((y - (base - 20)) / 29) ** 2 <= 1) & (y < base - 18)
    cv.fill(inn, P["leaf"], 3 + (np.hypot(x - cx, y - base + 20) / 31) * 3)
    lo = (((x - cx) / (40 + wav)) ** 2 + ((y - (base - 18)) / (17 + wav * .6)) ** 2 <= 1) & (y >= base - 19)
    cv.fill(lo, P["leaf3"], cv.grad(cx - 40, 0, cx + 40, 0, 5.6, 2.2) + (np.sin(a * 11) < -.3) * -1.2)
    cv.fill(cv.ell(cx, base - 22, 10), P["plaster"], cv.ball(cx, base - 22, 10, 10, 3, 7.8))
    return finish(cv, P, cx, base, (38, 10), "leaf3")


def anchor_relic(P, fw, fh, seed, **o):
    cv = Cv(86, 92, seed)
    cx, base = 43, 84
    for w, t in ((12, 1.2), (8, 3.6), (3, 5.6)):
        o_ = (12 - w) * .2
        cv.fill(cv.line([(cx - o_, base - 10), (cx + 8 - o_, base - 72)], w), P["stone"], t)
        cv.fill(cv.line([(cx - 34, base - 26 - o_), (cx - 24, base - 8 - o_), (cx, base - 3 - o_), (cx + 24, base - 10 - o_), (cx + 32, base - 30 - o_)], w), P["stone"], t)
        cv.fill(cv.line([(cx - 14, base - 60 - o_), (cx + 28, base - 54 - o_)], w - 2), P["plank"], t)
    e = cv.ell(cx + 9, base - 78, 8) & ~cv.ell(cx + 9, base - 78, 4)
    cv.fill(e, P["stone"], 4.6)
    weather(cv, P, 4, "blossom", .56)
    return finish(cv, P, cx, base, (34, 8))


def sea_column(P, fw, fh, seed, **o):
    s = sun_column(P, fw, fh, seed)
    return s


# ---------------------------------------------------------------- lửa
def anvil(P, fw, fh, seed, **o):
    cv = Cv(80, 60, seed)
    cx, base = 40, 52
    cv.fill(cv.rect(cx - 16, base - 16, cx + 16, base), P["plank"], cv.grad(cx - 16, 0, cx + 16, 0, 5, 1.6))
    cv.fill(cv.poly([(cx - 10, base - 16), (cx + 10, base - 16), (cx + 7, base - 25), (cx - 7, base - 25)]), P["stone"], cv.grad(cx - 10, 0, cx + 10, 0, 6, 2))
    cv.fill(cv.poly([(cx - 36, base - 36), (cx + 22, base - 40), (cx + 22, base - 25), (cx - 14, base - 25)]), P["stone"], cv.grad(0, base - 40, 0, base - 25, 7, 2.6))
    cv.fill(cv.rect(cx - 10, base - 43, cx + 12, base - 40), P["water"], 5.6)
    return finish(cv, P, cx, base, (22, 7), "cliff")


def forge_chimney(P, fw, fh, seed, **o):
    cv = Cv(86, 150, seed)
    cx, base = 43, 142
    m = cv.poly([(cx - 20, base - 120), (cx + 20, base - 120), (cx + 31, base), (cx - 31, base)])
    cv.fill(m, P["stone"], cv.grad(cx - 28, 0, cx + 28, 0, 5.8, 1.8) + tex_brick(150, 86, 13, 8, seed, -1.2, .8))
    cv.fill(cv.rect(cx - 25, base - 128, cx + 25, base - 118), P["stone"], cv.grad(cx - 25, 0, cx + 25, 0, 6.6, 2.8))
    cv.fill(cv.rect(cx - 17, base - 128, cx + 17, base - 126), P["water"], 3.6)
    for yy in (base - 84, base - 44):
        cv.fill(cv.rect(cx - 29, yy, cx + 29, yy + 5), P["plank"], cv.grad(cx - 29, 0, cx + 29, 0, 5.4, 1.2))
    mm = cv.rect(cx - 12, base - 18, cx + 12, base) | cv.ell(cx, base - 18, 12, 10)
    cv.fill(shift(mm, -3, 0) | shift(mm, 0, 3) | shift(mm, 0, -3), P["stone"], 5.6)
    cv.fill(mm, P["water"], cv.grad(0, base - 28, 0, base, 2, 7.4))
    return finish(cv, P, cx, base, ("rect", 30, 14), "cliff")


def basalt_gate(P, fw, fh, seed, **o):
    w, th = fw * T + 46, 26
    cv, cx, base = arch(P, w, 138, seed, "stone", th, False, "cliff", "water", None, 14)
    ri, cy = w / 2 - th, base - 138 + w * .42
    y, x = np.mgrid[0:cv.h, 0:cv.w]
    leaf = (cv.rect(cx - ri, cy, cx + ri, base) | (cv.ell(cx, cy, ri, w * .42 - th) & (y <= cy))) & ~cv.rect(cx - ri, 0, cx - ri + 4, cv.h)
    cv.fill(leaf, P["plank"], 3.2 - (x - cx) / ri * .9 + tex_plank(cv.h, cv.w, 12, 3) * .7)
    for yy in (cy - 4, cy + 24, cy + 54):
        cv.fill(cv.rect(cx - ri, yy, cx + ri, yy + 5) & leaf, P["stone"], 4.6)
        cv.fill(cv.rect(cx - ri, yy + 5, cx + ri, yy + 6) & leaf, P["stone"], 1)
        for q in np.arange(cx - ri + 8, cx + ri, 14):
            cv.fill(cv.ell(q, yy + 2, 2) & leaf, P["stone"], 6.6)
    cv.fill(cv.rect(cx - 2, 0, cx + 1, base) & leaf, P["water"], 5.6)
    cv.fill(cv.rect(cx - 5, 0, cx - 3, base) & leaf | cv.rect(cx + 2, 0, cx + 4, base) & leaf, P["water"], 2.0)
    cv.fill(cv.ell(cx, cy + 30, 13), P["stone"], cv.ball(cx, cy + 30, 14, 14, 1.4, 6))
    cv.fill(cv.ell(cx, cy + 30, 8), P["water"], cv.ball(cx, cy + 30, 9, 9, 3, 7.4))
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 50, base - 122), (cx + s * 72, base - 158), (cx + s * 66, base - 104)]), P["stone"], 5.4 if s < 0 else 2.2)
    return finish(cv, P, cx, base, None, "cliff")


def lava_statue(P, fw, fh, seed, **o):
    cv = Cv(64, 96, seed)
    cx, base = 32, 88
    cv.fill(cv.rect(cx - 20, base - 14, cx + 20, base), P["stone"], cv.grad(cx - 20, 0, cx + 20, 0, 6, 2))
    cv.fill(cv.poly([(cx - 15, base - 14), (cx - 18, base - 46), (cx - 9, base - 62), (cx + 9, base - 62), (cx + 18, base - 46), (cx + 15, base - 14)]), P["stone"], cv.grad(cx - 18, 0, cx + 18, 0, 5.6, 1.6) + (noise(96, 64, 8, 2, 2) - .5) * 2)
    cv.fill(cv.ell(cx, base - 66, 13, 14), P["stone"], cv.ball(cx, base - 66, 14, 15, 1, 6.2))
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 9, base - 74), (cx + s * 22, base - 86), (cx + s * 12, base - 64)]), P["stone"], 5 if s < 0 else 2)
        cv.fill(cv.ell(cx + s * 5, base - 66, 2.6, 2), P["water"], 6.6)
    cv.fill(cv.poly([(cx - 4, base - 46), (cx + 4, base - 46), (cx + 2, base - 22), (cx - 2, base - 22)]), P["water"], cv.grad(0, base - 46, 0, base - 22, 7, 3.6))
    return finish(cv, P, cx, base, (22, 7), "cliff")


def magma_tube(P, fw, fh, seed, **o):
    cv = Cv(fw * T + 24, 88, seed)
    cx, base = cv.w // 2, 80
    s = rock(P, 44, fw * T, 72, "cliff", glow="water").a
    cv.paste(s, cx - s.shape[1] // 2, base - s.shape[0] + 4)
    m = cv.ell(cx, base - 22, 24, 22) & cv.rect(0, 0, cv.w, base)
    cv.fill(m, P["water"], cv.grad(0, base - 44, 0, base, .2, 4.6))
    e = cv.ell(cx, base - 22, 28, 26) & ~m & cv.rect(0, 0, cv.w, base)
    cv.fill(e, P["cliff"], cv.grad(cx - 28, 0, cx + 28, 0, 6.6, 2))
    return finish(cv, P, cx, base, (44, 10), "cliff")


# ---------------------------------------------------------------- đêm, cực quang
def _lit_row(cv, x0, x1, y, n, P, r, w=12, h=15, lit=.65, arch=False):
    for i in range(n):
        window(cv, x0 + (x1 - x0) * (i + .5) / n, y, w, h, P, r.random() < lit, arch)


def _rf(P, seed):
    return P[("roof", "roof2", "leaf3", "leaf2", "plank")[seed % 5]]


def _awning(cv, cx, y, w, P, a="roof2"):
    x = np.mgrid[0:cv.h, 0:cv.w][1]
    cv.fill(cv.poly([(cx - w / 2, y), (cx + w / 2, y), (cx + w / 2 + 5, y + 9), (cx - w / 2 - 5, y + 9)]), P[a], 5.2 - ((x // 5) % 2) * 2.4)
    cv.fill(cv.rect(cx - w / 2 - 5, y + 9, cx + w / 2 + 5, y + 10), P[a], 1.2)


def turret_house(P, fw, fh, seed, **o):
    """Nhà góc phố có tháp tròn mái nón."""
    r = random.Random(f"tur{seed}")
    bw, wh = fw * T - 4, 62 + seed % 3 * 8
    W, H = bw + 40, wh + 150
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1, ty, rf = cx - bw / 2 + 2, cx + bw / 2 - 4, base - wh, _rf(P, seed)
    side = 1 if seed % 2 else -1
    roof(cv, [(x0 - 7, ty + 8), (x1 + 7, ty + 8), (x1 - 14, ty - 40), (x0 + 14, ty - 40)], rf, "slate", 5.8, 2.4, seed)
    cv.fill(cv.rect(x0 + 13, ty - 42, x1 - 13, ty - 39), rf, 6.8)
    wall(cv, x0, ty + 4, x1, base, P["plaster"], 4.2, 12, 8, seed, "soft")
    wall(cv, x0, base - 26, x1, base, P["stone"], 4.2, 13, 7, seed + 1)
    cv.fill(cv.rect(x0, ty + 4, x1, ty + 7) | cv.rect(x0, base - 29, x1, base - 26), P["plank"], 3.2)
    n = max(2, int(bw // 40))
    _lit_row(cv, x0, x1, ty + 22, n, P, r)
    tx, tw = cx + side * (bw / 2 - 20), 21
    top = ty - 34
    u = (np.mgrid[0:H, 0:W][1] - tx) / tw
    cv.fill(cv.rect(tx - tw, top, tx + tw, base), P["stone"], 5.0 - np.abs(u + .35) * 2.6 + tex_brick(H, W, 12, 7, seed, -1.2, .6))
    for y in (top + 14, top + 40, top + 66):
        if y < base - 34:
            window(cv, tx - 2, y, 9, 13, P, r.random() < .8)
    cv.fill(cv.rect(tx - tw - 3, top - 2, tx + tw + 3, top + 2), P["stone"], 5.8)
    roof(cv, [(tx - tw - 7, top), (tx + tw + 7, top), (tx, top - 66)], rf, "slate", 6.4, 2.2, seed + 2)
    cv.fill(cv.poly([(tx + 2, top - 60), (tx + tw + 7, top), (tx + 4, top)]), rf, 2.0)
    cv.fill(cv.rect(tx, top - 76, tx + 1, top - 62), P["accent"], 5)
    cv.fill(cv.poly([(tx + 1, top - 76), (tx + 12, top - 72), (tx + 1, top - 68)]), P["blossom"], 4.6)
    door(cv, cx - side * bw * .22, base, 17, 27, P)
    _awning(cv, cx - side * bw * .22, base - 37, 26, P, "roof2" if seed % 5 != 1 else "roof")
    lantern(cv, cx - side * bw * .22 + 16, base - 22, P)
    return finish(cv, P, cx, base, ("rect", bw * .5, 22), "trunk")


def shop_house(P, fw, fh, seed, **o):
    """Tiệm phố: mặt tiền bậc thang, mái hiên sọc và bảng hiệu."""
    r = random.Random(f"shop{seed}")
    bw, wh = fw * T - 6, 84
    W, H = bw + 34, wh + 92
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1, ty, rf = cx - bw / 2 + 2, cx + bw / 2 - 2, base - wh, _rf(P, seed)
    roof(cv, [(x0 - 3, ty + 6), (x1 + 3, ty + 6), (x1 - 6, ty - 46), (x0 + 6, ty - 46)], rf, "shingle", 5.2, 2.2, seed)
    body = cv.rect(x0, ty, x1, base)
    steps = 4
    for i in range(steps):   # đầu hồi bậc thang
        q = bw * (.10 + i * .10)
        body |= cv.rect(x0 + q, ty - 10 * (i + 1), x1 - q, ty)
    brick = P["roof2"] if seed % 2 else P["stone"]
    cv.fill(body, brick, cv.grad(x0, 0, x1, 0, 3.6, 2.0) + tex_brick(H, W, 11, 6, seed, -1.2, .7))
    cap = body & ~shift(body, 3, 0)
    cv.fill(cap, P["stone"], 6.4)
    cv.fill(shift(cap, 3, 0) & body & ~cap, brick, 1.2)
    cv.fill(cv.ell(cx, ty - 20, 10), P["stone"], 5.4)
    cv.fill(cv.ell(cx, ty - 20, 7), P["accent"], cv.ball(cx, ty - 20, 8, 8, 4, 7.4))
    cv.fill(cv.line([(cx, ty - 26), (cx, ty - 14)], 1) | cv.line([(cx - 6, ty - 20), (cx + 6, ty - 20)], 1), P["plank"], 1)
    _lit_row(cv, x0 + 4, x1 - 4, ty + 18, max(2, int(bw // 36)), P, r, 13, 18, .75)
    for i in range(max(2, int(bw // 36))):   # bồn hoa dưới cửa sổ
        wx = x0 + 4 + (x1 - x0 - 8) * (i + .5) / max(2, int(bw // 36))
        cv.fill(cv.rect(wx - 9, ty + 30, wx + 9, ty + 34), P["plank"], 3)
        for k in range(-8, 9, 4):
            cv.fill(cv.ell(wx + k, ty + 29, 2.4), P[("leaf", "blossom", "leaf2")[(k // 4 + i) % 3]], 5.4)
    glass = cv.rect(x0 + 6, base - 34, x1 - 6, base - 8)
    cv.fill(glass, P["plank"], 1.4)
    k = max(2, int(bw // 34))
    dr = seed % k
    for i in range(k):
        wx = x0 + 6 + (x1 - x0 - 12) * (i + .5) / k
        if i == dr:
            door(cv, wx, base, 17, 29, P, False)
        else:
            cv.fill(cv.rect(wx - 12, base - 31, wx + 12, base - 11), P["accent"], cv.grad(0, base - 31, 0, base - 11, 7, 3.4))
            cv.fill(cv.rect(wx - 12, base - 14, wx + 12, base - 11), P["plank"], 3)
            for q in (-7, 0, 7):
                cv.fill(cv.ell(wx + q, base - 16, 2.6), P[("blossom", "leaf", "roof")[(q // 7) % 3]], 5)
    cv.fill(cv.rect(x0, base - 8, x1, base), P["stone"], 3.8)
    _awning(cv, cx, base - 45, bw - 10, P, ("roof", "roof2", "leaf2")[seed % 3])
    sx = x1 + 6
    cv.fill(cv.rect(x1, ty + 38, sx + 5, ty + 39), P["plank"], 1.4)
    cv.fill(cv.ell(sx + 1, ty + 48, 8), P["plank"], cv.ball(sx + 1, ty + 48, 9, 9, 2.4, 6))
    cv.fill(cv.ell(sx + 1, ty + 48, 4), P["accent"], 6)
    return finish(cv, P, cx, base, ("rect", bw * .5, 22), "trunk")


def tall_house(P, fw, fh, seed, **o):
    """Nhà ống cao, tầng trên nhô ra, mái gãy khúc."""
    r = random.Random(f"tall{seed}")
    bw = min(fw * T - 4, 112)
    g1, g2, g3 = 34, 34, 32
    W, H = fw * T + 40, g1 + g2 + g3 + 88
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    rf = _rf(P, seed)
    lean = 3 if seed % 2 else -3
    a0, a1 = cx - bw / 2 + 8, cx + bw / 2 - 8
    y1, y2, y3 = base - g1, base - g1 - g2, base - g1 - g2 - g3
    roof(cv, [(a0 - 12 + lean * 2, y3 + 6), (a1 + 12 + lean * 2, y3 + 6), (a1 - 2 + lean * 2, y3 - 26), (a0 + 2 + lean * 2, y3 - 26)], rf, "slate", 5.0, 2.2, seed)
    roof(cv, [(a0 - 1 + lean * 2, y3 - 24), (a1 + 1 + lean * 2, y3 - 24), (a1 - 24 + lean * 2, y3 - 50), (a0 + 24 + lean * 2, y3 - 50)], rf, "slate", 6.4, 4.2, seed + 1)
    wall(cv, a0, y1, a1, base, P["stone"], 4.2, 13, 7, seed)
    wall(cv, a0 - 4 + lean, y2, a1 + 4 + lean, y1, P["plaster"], 4.4, 12, 8, seed, "soft")
    wall(cv, a0 - 8 + lean * 2, y3, a1 + 8 + lean * 2, y2, P["plaster"], 4.0, 12, 8, seed + 1, "soft")
    for y, e, l in ((y1, 4, 1), (y2, 8, 2)):
        cv.fill(cv.rect(a0 - e + lean * l, y - 2, a1 + e + lean * l, y + 1), P["plank"], 4.4)
        cv.fill(cv.rect(a0 - e + lean * l, y + 2, a1 + e + lean * l, y + 4), P["plank"], 1.2)
    for e, l, t, b in ((4, 1, y2, y1), (8, 2, y3, y2)):
        for s in np.linspace(a0 - e + lean * l, a1 + e + lean * l - 3, 4):
            cv.fill(cv.rect(s, t + 3, s + 3, b - 3), P["plank"], 2.8)
        cv.fill(cv.line([(a0 - e + lean * l, b - 3), (a0 - e + 22 + lean * l, t + 4)], 2) | cv.line([(a1 + e + lean * l, b - 3), (a1 + e - 22 + lean * l, t + 4)], 2), P["plank"], 3)
    _lit_row(cv, a0 + lean, a1 + lean, (y1 + y2) / 2 + 1, 2, P, r, 12, 15, .8)
    _lit_row(cv, a0 + lean * 2, a1 + lean * 2, (y2 + y3) / 2 + 2, 2, P, r, 12, 14, .6)
    for s in (-1, 1):     # cửa sổ mái
        dx = cx + lean * 2 + s * bw * .2
        cv.fill(cv.poly([(dx - 11, y3 - 4), (dx, y3 - 20), (dx + 11, y3 - 4)]), rf, 6 if s < 0 else 4.6)
        cv.fill(cv.rect(dx - 7, y3 - 8, dx + 7, y3 + 4), P["plaster"], 4.2)
        window(cv, dx, y3 - 2, 7, 7, P, r.random() < .7)
    # ban công
    bx = cx + lean
    cv.fill(cv.rect(bx - 20, y1 - 12, bx + 20, y1 - 10), P["plank"], 5.2)
    for k in range(-19, 21, 5):
        cv.fill(cv.rect(bx + k, y1 - 10, bx + k + 1, y1 - 1), P["plank"], 3)
    for k in (-14, 12):
        cv.fill(cv.ell(bx + k, y1 - 13, 4, 3), P["leaf"], cv.ball(bx + k, y1 - 13, 4, 3, 3, 6))
        cv.fill(cv.rect(bx + k, y1 - 15, bx + k + 1, y1 - 14), P["blossom"], 5.6)
    door(cv, cx - 14 * (1 if seed % 2 else -1), base, 16, 27, P)
    window(cv, cx + 18 * (1 if seed % 2 else -1), base - 15, 14, 13, P, True)
    ch = cx + lean * 2 + (bw * .32 if seed % 2 else -bw * .32)
    wall(cv, ch - 6, y3 - 56, ch + 6, y3 - 24, P["stone"], 4, 8, 5, seed)
    cv.fill(cv.rect(ch - 8, y3 - 59, ch + 8, y3 - 55), P["stone"], 5.8)
    lantern(cv, cx, base - 24, P)
    return finish(cv, P, cx, base, ("rect", bw * .45, 22), "trunk")


def hip_house(P, fw, fh, seed, **o):
    """Nhà thấp mái bốn mặt, hiên cột và giàn hoa."""
    r = random.Random(f"hip{seed}")
    bw, wh = fw * T - 4, 48
    W, H = bw + 40, wh + 88
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 8
    x0, x1, ty, rf = cx - bw / 2 + 4, cx + bw / 2 - 4, base - wh, _rf(P, seed)
    wall(cv, x0, ty, x1, base, P["plaster"], 4.4, 12, 8, seed, "soft")
    wall(cv, x0, base - 14, x1, base, P["stone"], 4.2, 13, 7, seed + 1)
    k = max(3, int(bw // 36))
    dr = k // 2
    for i in range(k):
        wx = x0 + (x1 - x0) * (i + .5) / k
        if i == dr:
            door(cv, wx, base, 18, 30, P)
        else:
            window(cv, wx, base - 24, 15, 16, P, r.random() < .75)
    roof(cv, [(x0 - 13, ty + 12), (x1 + 13, ty + 12), (x1 - 26, ty - 46), (x0 + 26, ty - 46)], rf, "slate", 6.0, 2.4, seed)
    cv.fill(cv.poly([(x1 + 13, ty + 12), (x1 - 26, ty - 46), (x1 - 34, ty + 12)]), rf, 2.2, tex_shingle(H, W, 11, 8, seed) * .7)
    cv.fill(cv.rect(x0 + 25, ty - 49, x1 - 25, ty - 45), rf, 7)
    cv.fill(cv.rect(x0 - 13, ty + 12, x1 + 13, ty + 15), P["plank"], 1.8)
    for i in range(2):      # cửa mái tròn
        dx = cx + (-1 if i == 0 else .7) * bw * .22
        cv.fill(cv.ell(dx, ty - 16, 12, 11), rf, 6.2 if i == 0 else 5)
        cv.fill(cv.ell(dx, ty - 14, 8, 8), P["plaster"], 4.6)
        cv.fill(cv.ell(dx, ty - 14, 5.4), P["accent"], cv.ball(dx, ty - 14, 6, 6, 4, 7.4))
        cv.fill(cv.line([(dx, ty - 19), (dx, ty - 9)], 1) | cv.line([(dx - 5, ty - 14), (dx + 5, ty - 14)], 1), P["plank"], 1.4)
    for x in np.linspace(x0 - 6, x1 + 6, 4):      # cột hiên có dây hoa
        cv.fill(cv.rect(x - 2, ty + 15, x + 2, base + 3), P["plank"], cv.grad(x - 2, 0, x + 2, 0, 5.4, 2))
    vs = random.Random(seed + 5)
    for x in np.arange(x0 - 8, x1 + 9, 6):
        cv.fill(cv.ell(x, ty + 17 + vs.uniform(-1, 3), 4.4, 3.4), P["leaf"], 3 + vs.random() * 3)
        if vs.random() < .5:
            cv.fill(cv.ell(x + 1, ty + 18, 1.8), P["blossom"], 5.6)
    ch = cx - bw * .30
    wall(cv, ch - 7, ty - 62, ch + 7, ty - 34, P["stone"], 4, 8, 5, seed)
    cv.fill(cv.rect(ch - 9, ty - 65, ch + 9, ty - 61), P["stone"], 5.8)
    return finish(cv, P, cx, base, ("rect", bw * .5, 22), "trunk")


def clothesline(P, fw, fh, seed, **o):
    """Dây phơi giữa hai cọc."""
    w = fw * T
    cv = Cv(w + 14, 62, seed)
    r = random.Random(seed)
    cx, base = cv.w // 2, 54
    x0, x1 = cx - w / 2 + 5, cx + w / 2 - 5
    for x in (x0, x1):
        cv.fill(cv.rect(x - 2, base - 44, x + 1, base), P["plank"], cv.grad(x - 2, 0, x + 2, 0, 5.4, 1.8))
        cv.fill(cv.rect(x - 6, base - 43, x + 5, base - 41), P["plank"], 4.6)
    cv.fill(cv.line([(x0, base - 42), (cx, base - 37), (x1, base - 42)], 1), P["plaster"], 5.4)
    x = x0 + 7
    while x < x1 - 14:
        ww, hh = r.randint(10, 16), r.randint(14, 23)
        rp = P[r.choice(("plaster", "blossom", "roof", "leaf2", "roof2"))]
        y = base - 41 + 5 * (1 - abs((x + ww / 2 - cx) / (w / 2)))
        m = cv.poly([(x, y), (x + ww, y), (x + ww + 1, y + hh), (x - 1, y + hh - 2)])
        cv.fill(m, rp, cv.grad(x, 0, x + ww, 0, 6.2, 3.8) + ((np.mgrid[0:cv.h, 0:cv.w][1] % 6) == 0) * -1.0)
        cv.fill(cv.rect(x, y - 1, x + 1, y + 2) | cv.rect(x + ww - 1, y - 1, x + ww, y + 2), P["plank"], 2)
        x += ww + r.randint(4, 8)
    return finish(cv, P, cx, base, ("rect", w * .45, 4), "trunk")


def planter(P, fw, fh, seed, **o):
    """Bồn cây xén tròn."""
    cv = Cv(40, 52, seed)
    cx, base = 20, 45
    cv.fill(cv.rect(cx - 10, base - 13, cx + 10, base), P["stone"], cv.grad(cx - 10, 0, cx + 10, 0, 6, 2.4))
    cv.fill(cv.rect(cx - 12, base - 15, cx + 12, base - 12), P["stone"], 6)
    rp = P[("leaf", "leaf3", "blossom")[seed % 3]]
    cv.fill(cv.ell(cx, base - 25, 13, 12), rp, cv.ball(cx, base - 25, 14, 13, 1.4, 6.6) + (noise(52, 40, 5, seed) - .5) * 2)
    return finish(cv, P, cx, base, (12, 5), "leaf")


def bench(P, fw, fh, seed, **o):
    cv = Cv(54, 36, seed)
    cx, base = 27, 29
    cv.fill(cv.rect(cx - 21, base - 20, cx + 21, base - 12), P["plank"], 4.6 + tex_plank(36, 54, 4, seed, False) * .6)
    cv.fill(cv.rect(cx - 22, base - 10, cx + 22, base - 5), P["plank"], 5.6)
    cv.fill(cv.rect(cx - 22, base - 5, cx + 22, base - 4), P["plank"], 1.6)
    for x in (cx - 19, cx + 17):
        cv.fill(cv.rect(x, base - 20, x + 2, base), P["stone"], 3)
    return finish(cv, P, cx, base, (20, 4), "trunk")


def lamp_post(P, fw, fh, seed, **o):
    cv = Cv(40, 84, seed)
    cx, base = 20, 77
    cv.fill(cv.rect(cx - 2, base - 56, cx + 1, base), P["plank"], cv.grad(cx - 2, 0, cx + 2, 0, 5, 1))
    cv.fill(cv.rect(cx - 6, base - 5, cx + 5, base), P["stone"], 4.4)
    cv.fill(cv.poly([(cx - 8, base - 58), (cx + 7, base - 58), (cx + 5, base - 44), (cx - 6, base - 44)]), P["plank"], .8)
    cv.fill(cv.poly([(cx - 5, base - 56), (cx + 4, base - 56), (cx + 3, base - 46), (cx - 4, base - 46)]), P["accent"], cv.ball(cx, base - 51, 7, 7, 4.4, 7.6))
    cv.fill(cv.poly([(cx - 10, base - 58), (cx, base - 68), (cx + 9, base - 58)]), P["plank"], cv.grad(cx - 10, 0, cx + 9, 0, 5.4, 1.4))
    return finish(cv, P, cx, base, (9, 4))


def fountain(P, fw, fh, seed, **o):
    cv = Cv(104, 92, seed)
    cx, base = 52, 84
    cv.fill(cv.rect(cx - 42, base - 14, cx + 42, base - 4) | cv.ell(cx, base - 6, 42, 11), P["stone"], cv.grad(cx - 42, 0, cx + 42, 0, 5.8, 2.2) + tex_brick(92, 104, 14, 7, 2, -1, .5))
    cv.fill(cv.ell(cx, base - 16, 43, 13), P["stone"], 6.4)
    cv.fill(cv.ell(cx, base - 16, 36, 9.5), P["water"], cv.grad(cx - 36, 0, cx + 36, 0, 5.6, 3))
    column(cv, cx, base - 52, base - 14, 11, P["stone"], 3)
    cv.fill(cv.ell(cx, base - 52, 20, 7), P["stone"], 6.2)
    cv.fill(cv.ell(cx, base - 53, 15, 4.4), P["water"], 5.4)
    for s in (-1, 1):
        for k in range(14):
            xx = cx + s * (14 + k * .9)
            yy = base - 52 + k * k * .19
            cv.fill(cv.rect(xx, yy, xx + 1, yy + 2), P["water"], 7 - k * .12)
    cv.fill(cv.ell(cx, base - 64, 8), P["accent"], cv.ball(cx, base - 64, 8, 8, 2.4, 7.6))
    return finish(cv, P, cx, base, (42, 12))


def moon_statue(P, fw, fh, seed, **o):
    cv = Cv(56, 92, seed)
    cx, base = 28, 84
    cv.fill(cv.rect(cx - 20, base - 13, cx + 20, base), P["stone"], cv.grad(cx - 20, 0, cx + 20, 0, 6.2, 2.4))
    cv.fill(cv.rect(cx - 15, base - 19, cx + 15, base - 13), P["stone"], cv.grad(cx - 15, 0, cx + 15, 0, 5.6, 2.2))
    cv.fill(cv.poly([(cx - 13, base - 19), (cx - 6, base - 56), (cx + 6, base - 56), (cx + 13, base - 19)]), P["plaster"], cv.grad(cx - 12, 0, cx + 12, 0, 6.6, 2.6) + ((np.mgrid[0:92, 0:56][1] % 5) == 0) * -1)
    cv.fill(cv.ell(cx, base - 60, 6.6, 7.6), P["plaster"], cv.ball(cx, base - 60, 7, 8, 2, 7))
    c = cv.ell(cx, base - 74, 10) & ~cv.ell(cx + 4, base - 76, 8.4)
    cv.fill(c, P["accent"], cv.ball(cx - 3, base - 74, 11, 11, 3, 7.6))
    return finish(cv, P, cx, base, (21, 7))


def hanging_moon(P, fw, fh, seed, **o):
    """Vầng trăng đá treo trên khung xích khổng lồ."""
    W, H = 330, 270
    cv = Cv(W, H, seed)
    cx, base = W // 2, H - 12
    for s in (-1, 1):
        xx = cx + s * 128
        cv.fill(cv.rect(xx - 17, base - 14, xx + 17, base), P["stone"], cv.grad(xx - 17, 0, xx + 17, 0, 6.2, 2.2))
        for w, t in ((20, 1.8), (14, 3.8), (5, 5.8)):
            pts = [(xx - (20 - w) * .22, base - 12), (xx - (20 - w) * .22, base - 120), (xx - s * 24 - (20 - w) * .22, base - 190), (cx + s * 38 - (20 - w) * .2, base - 236), (cx - (20 - w) * .2, base - 246)]
            cv.fill(cv.line(pts, w), P["stone"], t - (s > 0) * .5)
        for yy in (base - 60, base - 112):
            cv.fill(cv.rect(xx - 14, yy, xx + 14, yy + 6), P["accent"], cv.grad(xx - 14, 0, xx + 14, 0, 6, 2))
        for k in range(9):
            f = k / 8
            px, py = cx + s * (70 - 34 * f), base - 222 + 46 * f
            cv.fill(cv.ell(px, py, 3.4, 4.4) & ~cv.ell(px, py, 1.4, 2.2), P["plank"], 5)
    mx, my = cx, base - 138
    y, x = np.mgrid[0:H, 0:W]
    disc = cv.ell(mx, my, 68)
    cut = cv.ell(mx + 34, my - 18, 56)
    m = disc & ~cut
    n = noise(H, W, 15, 5, 2) - .5
    t = cv.ball(mx - 8, my, 74, 74, 2.6, 7.6) + n * 1.6
    for qx, qy, qr in ((-46, 8, 9), (-30, 38, 12), (-2, 54, 8), (-52, -22, 6), (20, 50, 6), (-20, 16, 5)):
        e = cv.ell(mx + qx, my + qy, qr)
        t = np.where(e, t - 1.4, t)
        t = np.where(e & ~shift(e, -2, -2), t + 2.2, t)
    cv.fill(m, P["accent"], t)
    cv.fill(m & ~shift(m, 2, 1), P["accent"], 7.4)
    cv.fill(cv.line([(cx, base - 246), (cx - 20, base - 204)], 3), P["plank"], 4)
    for k in range(5):
        a = -.6 + k * .4
        px, py = mx + 26 + math.cos(a) * 30, my - 8 + math.sin(a) * 34
        q = 2.6 + (k % 2)
        cv.fill(cv.poly([(px, py - q * 2), (px + q, py), (px, py + q * 2), (px - q, py)]), P["accent"], 7)
        cv.fill(cv.line([(px, py - q * 2), (px, py - q * 2 - 18 - k * 5)], 1), P["plank"], 4)
    return finish(cv, P, cx, base, None)


def moon_arch(P, fw, fh, seed, **o):
    cv, cx, base = arch(P, 58, 66, seed, "stone", 11, False, None, "accent", None, 5)
    return finish(cv, P, cx, base, None)


def web(cv, pts, cx, cy, P, rings=5, rmp="plaster"):
    for (x, y) in pts:
        cv.fill(cv.line([(cx, cy), (x, y)], 1), P[rmp], 6)
    for k in range(1, rings + 1):
        f = k / (rings + .4)
        ring = [(cx + (x - cx) * f, cy + (y - cy) * f) for x, y in pts]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            mid = ((a[0] + b[0]) / 2 + (cx - (a[0] + b[0]) / 2) * .14, (a[1] + b[1]) / 2 + (cy - (a[1] + b[1]) / 2) * .14)
            cv.fill(cv.line([a, mid, b], 1), P[rmp], 5 - (k % 2))


def web_gate(P, fw, fh, seed, **o):
    cv, cx, base = arch(P, fw * T + 36, 124, seed, "stone", 22, False, None, "leaf2", None, 12)
    for s in (-1, 1):
        web(cv, [(cx + s * 44, base - 92), (cx + s * 12, base - 96), (cx + s * 44, base - 46), (cx + s * 30, base - 66)], cx + s * 42, base - 88, P, 4)
    return finish(cv, P, cx, base, None)


def silk_cocoon(P, fw, fh, seed, **o):
    cv = Cv(50, 70, seed)
    cx, base = 25, 63
    m = cv.ell(cx, base - 26, 17, 27)
    y, x = np.mgrid[0:70, 0:50]
    cv.fill(m, P["plaster"], cv.ball(cx, base - 26, 18, 28, 2, 7) + (((x + y * 2) % 7) == 0) * -1.2 + (((x * 2 - y) % 9) == 0) * -1)
    cv.fill(cv.ell(cx + 2, base - 24, 6, 9), P["leaf2"], cv.ball(cx, base - 26, 7, 10, 2, 6))
    for s in (-1, 1):
        cv.fill(cv.line([(cx + s * 12, base - 8), (cx + s * 22, base)], 1) | cv.line([(cx, base - 52), (cx + s * 9, base - 62)], 1), P["plaster"], 5)
    return finish(cv, P, cx, base, (17, 6))


def giant_web(P, fw, fh, seed, **o):
    w = fw * T
    cv = Cv(w + 50, 140, seed)
    cx, base = cv.w // 2, 132
    for s in (-1, 1):
        x = cx + s * (w / 2 - 2)
        for q, t in ((13, 1.6), (9, 3.4), (3, 5.2)):
            cv.fill(cv.line([(x - (13 - q) * .2, base), (x + s * 5 - (13 - q) * .2, base - 60), (x - s * 8, base - 118)], q), P["trunk"], t)
            cv.fill(cv.line([(x + s * 3, base - 66), (x + s * 18, base - 98)], max(2, q - 6)), P["trunk"], t)
    pts = [(cx - w / 2 + 2, base - 110), (cx, base - 122), (cx + w / 2 - 4, base - 108), (cx + w / 2, base - 56), (cx + w / 2 - 8, base - 14), (cx, base - 8), (cx - w / 2 + 8, base - 16), (cx - w / 2, base - 60)]
    web(cv, pts, cx + 3, base - 64, P, 6)
    for k in range(7):
        a = k * .9
        cv.fill(cv.ell(cx + math.cos(a) * 24, base - 62 + math.sin(a) * 26, 1.6), P["accent"], 7)
    return finish(cv, P, cx, base, None, "trunk")


def crystal_spire(P, fw, fh, seed, **o):
    return shard(P, 23, 32, 196, "leaf3", 3)


def crystal(P, fw, fh, seed, **o):
    return shard(P, seed + 30, 13, 52, ("leaf2", "leaf3")[seed % 2], 3)


def aurora_gate(P, fw, fh, seed, **o):
    cv, cx, base = arch(P, fw * T - 4, 172, seed, "stone", 28, False, "accent", "accent", None, 12)
    for s in (-1, 1):
        a = shard(P, 40 + s, 13, 74, "leaf2", 3).a
        cv.paste(a, int(cx + s * (fw * 16 - 12) - a.shape[1] / 2), base - a.shape[0])
    q = 11
    yy = base - 166
    cv.fill(cv.poly([(cx, yy - q * 2), (cx + q, yy), (cx, yy + q * 2), (cx - q, yy)]), P["leaf3"], cv.grad(cx - q, 0, cx + q, 0, 7.4, 2.8))
    return finish(cv, P, cx, base, ("rect", fw * 16, 18), "cliff")


def star_tree(P, fw, fh, seed, **o):
    W, H = 220, 218
    cv = Cv(W, H, 5)
    cx, base = W // 2, H - 10
    y, x = np.mgrid[0:H, 0:W]
    k = np.clip((y - (base - 110)) / 110, 0, 1)
    c = cx + np.sin(k * 5) * 5
    half = 9 + np.clip(k - .7, 0, 1) * 70
    m = (np.abs(x - c) < half) & (y > base - 112) & (y < base)
    cv.fill(m, P["trunk"], 4.4 - (x - c) / half * 2.4 + np.sin((x - c) / 2.4 + y / 13) * .8)
    for s in (-1, 1):
        for w, t in ((8, 2), (4, 5)):
            cv.fill(cv.line([(cx, base - 74), (cx + s * 30, base - 112), (cx + s * 52, base - 128)], w), P["trunk"], t)
    L = Leaf(cv, 21, 4, 11, 5)
    L.blob(cx, base - 140, 88, 52, .6, 4.4, .4)
    for dx, dy, rr in ((-56, -136, 34), (54, -134, 34), (-26, -164, 36), (28, -166, 34), (0, -138, 38), (-72, -120, 22), (70, -118, 22), (0, -182, 26)):
        L.blob(cx + dx, base + dy, rr, rr * .78, 1.0, 7 - dx / 80, .4)
    L.paint(P["blossom"])
    r = random.Random(4)
    ys, xs = np.nonzero(L.m)
    for _ in range(26):
        i = r.randrange(len(ys))
        px, py = xs[i], ys[i]
        cv.color(cv.rect(px - 2, py, px + 2, py) | cv.rect(px, py - 2, px, py + 2), (200, 255, 232))
        cv.color(cv.rect(px, py, px, py), (255, 255, 255))
    cv.outline(tuple(P["blossom"][0]), sel=tuple(P["blossom"][1]))
    return done(cv, cx, base, (64, 18))


def sky_column(P, fw, fh, seed, **o):
    return sun_column(P, fw, fh, seed * 3 + 1 if seed % 4 else 3)


def bell_frame(P, fw, fh, seed, **o):
    cv = Cv(92, 104, seed)
    cx, base = 46, 96
    for s in (-1, 1):
        column(cv, cx + s * 30, base - 72, base, 10, P["stone"], 3)
    cv.fill(cv.rect(cx - 42, base - 84, cx + 42, base - 75), P["stone"], cv.grad(cx - 42, 0, cx + 42, 0, 6.4, 3))
    cv.fill(cv.poly([(cx - 46, base - 84), (cx, base - 98), (cx + 46, base - 84)]), P["roof"], cv.grad(cx - 46, 0, cx + 46, 0, 6, 2.4))
    cv.fill(cv.rect(cx - 2, base - 75, cx + 2, base - 66), P["plank"], 4)
    y, x = np.mgrid[0:104, 0:92]
    h = 9 + np.clip((y - (base - 66)) / 34, 0, 1) ** 2 * 11
    m = (np.abs(x - cx) < h) & (y > base - 66) & (y < base - 32)
    cv.fill(m, P["accent"], 5.2 - (x - cx) / 18 * 2.4)
    cv.fill(cv.rect(cx - 21, base - 35, cx + 21, base - 32), P["accent"], 6.6)
    cv.fill(cv.ell(cx, base - 29, 4), P["plank"], 4)
    return finish(cv, P, cx, base, (36, 9))


def barrel(P, fw, fh, seed, **o):
    cv = Cv(40, 44, seed)
    cx, base = 20, 37
    for dx, dy in ((-7, -3), (7, 0)):
        x, b = cx + dx, base + dy
        y, xx = np.mgrid[0:44, 0:40]
        half = 7 + 1.6 * np.sin(np.clip((b - y) / 20, 0, 1) * math.pi)
        m = (np.abs(xx - x) < half) & (y > b - 20) & (y <= b)
        cv.fill(m, P["plank"], 4.8 - (xx - x) / 7 * 2 + ((xx % 4) == 0) * -.8)
        for k in (4, 15):
            cv.fill(m & (np.abs(y - (b - k)) < 1), P["stone"], 3.6)
        cv.fill(cv.ell(x, b - 20, 7, 3), P["plank"], 5.6)
        cv.fill(cv.ell(x, b - 20, 5, 2), P["plank"], 2.4)
    return finish(cv, P, cx, base, (15, 5), "trunk")


def crate(P, fw, fh, seed, **o):
    cv = Cv(44, 46, seed)
    cx, base = 22, 39
    for dx, dy, w in ((-6, 0, 22), (9, -2, 16)) if seed % 2 else ((0, 0, 24), (2, -19, 16)):
        x, b = cx + dx, base + dy
        cv.fill(cv.rect(x - w / 2, b - w * .78, x + w / 2, b), P["plank"], 4 + tex_plank(46, 44, 5, seed, False) * .6)
        cv.fill(cv.rect(x - w / 2, b - w, x + w / 2, b - w * .78), P["plank"], 5.8)
        for a in (cv.rect(x - w / 2, b - w * .78, x - w / 2 + 2, b), cv.rect(x - w / 2, b - 2, x + w / 2, b), cv.line([(x - w / 2, b), (x + w / 2, b - w * .78)], 2)):
            cv.fill(a, P["plank"], 5)
        cv.fill(cv.rect(x + w / 2 - 2, b - w * .78, x + w / 2, b), P["plank"], 1.8)
    return finish(cv, P, cx, base, (16, 5), "trunk")


def hay(P, fw, fh, seed, **o):
    cv = Cv(48, 44, seed)
    cx, base = 24, 37
    m = cv.ell(cx, base - 13, 19, 16) & cv.rect(0, 0, 48, base)
    cv.fill(m, P["accent"], cv.ball(cx, base - 13, 20, 18, 1.6, 6.6) + tex_thatch(44, 48, seed) * .8)
    cv.fill(m & cv.rect(0, base - 12, 48, base - 11), P["plank"], 2)
    return finish(cv, P, cx, base, (19, 6), "trunk")


def woodpile(P, fw, fh, seed, **o):
    cv = Cv(50, 40, seed)
    cx, base = 25, 33
    for row, n in ((0, 4), (1, 3), (2, 2)):
        for i in range(n):
            x, y = cx - (n - 1) * 5 + i * 10, base - 5 - row * 8
            cv.fill(cv.ell(x, y, 5.4, 5), P["trunk"], 2)
            cv.fill(cv.ell(x - .4, y - .4, 4, 3.8), P["plank"], 5.6)
            cv.fill(cv.ell(x, y, 1.6), P["plank"], 3)
    return finish(cv, P, cx, base, (20, 5), "trunk")


def jar(P, fw, fh, seed, **o):
    cv = Cv(42, 44, seed)
    cx, base = 21, 37
    for dx, k, rmp in ((-8, 1.0, "roof"), (7, .8, "roof2"), (1, .55, "roof")):
        x, h = cx + dx, 24 * k
        m = cv.ell(x, base - h * .42, 8 * k, h * .42) | cv.rect(x - 3 * k, base - h, x + 3 * k, base - h * .6)
        cv.fill(m, P[rmp], cv.ball(x, base - h * .5, 9 * k, h * .6, 1.4, 6.8))
        cv.fill(cv.rect(x - 4.4 * k, base - h - 1, x + 4.4 * k, base - h + 1), P[rmp], 6)
        cv.fill(cv.rect(x - 6 * k, base - h * .42, x + 5 * k, base - h * .42 + 1) & m, P["accent"], 5)
    return finish(cv, P, cx, base, (16, 5), "trunk")


def signpost(P, fw, fh, seed, **o):
    cv = Cv(46, 56, seed)
    cx, base = 23, 49
    cv.fill(cv.rect(cx - 2, base - 38, cx + 2, base), P["plank"], cv.grad(cx - 2, 0, cx + 2, 0, 5, 1.6))
    cv.fill(cv.poly([(cx - 17, base - 36), (cx + 10, base - 36), (cx + 18, base - 30), (cx + 10, base - 24), (cx - 17, base - 24)]), P["plank"], 4.8 + tex_plank(56, 46, 5, 2, False) * .6)
    for k in (0, 1):
        cv.fill(cv.rect(cx - 12, base - 33 + k * 4, cx + 6 - k * 4, base - 33 + k * 4), P["plank"], 1.4)
    return finish(cv, P, cx, base, (9, 4), "trunk")


def fence(P, fw, fh, seed, **o):
    w = fw * T
    cv = Cv(w + 8, 34, seed)
    cx, base = cv.w // 2, 27
    for y in (base - 16, base - 8):
        cv.fill(cv.rect(cx - w / 2, y, cx + w / 2, y + 3), P["plank"], 5)
        cv.fill(cv.rect(cx - w / 2, y + 3, cx + w / 2, y + 3), P["plank"], 2)
    for x in range(int(cx - w / 2 + 5), int(cx + w / 2), 16):
        cv.fill(cv.rect(x - 2, base - 21, x + 2, base), P["plank"], cv.grad(x - 2, 0, x + 2, 0, 6, 2.4))
    return finish(cv, P, cx, base, ("rect", w * .5, 4), "trunk")


def scarecrow(P, fw, fh, seed, **o):
    cv = Cv(50, 66, seed)
    cx, base = 25, 59
    cv.fill(cv.rect(cx - 1, base - 40, cx + 1, base), P["plank"], 3)
    cv.fill(cv.rect(cx - 19, base - 36, cx + 19, base - 34), P["plank"], 4)
    cv.fill(cv.poly([(cx - 15, base - 38), (cx + 15, base - 38), (cx + 9, base - 12), (cx - 9, base - 12)]), P["roof2"], cv.grad(cx - 14, 0, cx + 14, 0, 5.6, 2.2))
    cv.fill(cv.ell(cx, base - 45, 7), P["plaster"], cv.ball(cx, base - 45, 8, 8, 2, 6.6))
    cv.fill(cv.poly([(cx - 13, base - 48), (cx, base - 60), (cx + 13, base - 48)]), P["accent"], cv.grad(cx - 12, 0, cx + 12, 0, 6, 2.6))
    for s in (-1, 1):
        cv.fill(cv.poly([(cx + s * 17, base - 38), (cx + s * 23, base - 30), (cx + s * 16, base - 30)]), P["accent"], 5)
    return finish(cv, P, cx, base, (10, 4), "trunk")


KINDS = {k: v for k, v in globals().items() if callable(v) and k in (
    "house townhouse log_hut well shrine_stone windmill great_tree mine_gate ruin_arch ruin_wall obelisk cart fruit_tree camp_tent boat ice_temple "
    "frost_spire watch_tower frozen_boat throne_arch ice_cave ice_shard sunken_temple wyrm_bones rock_arch nomad_tent sun_column hourglass shipwreck "
    "sea_dome whale_bones giant_clam sea_column anchor_relic great_forge anvil forge_chimney basalt_gate titan_bones lava_statue magma_tube "
    "hanging_moon clock_tower moon_arch web_gate silk_cocoon giant_web lamp_post fountain moon_statue crystal_spire night_hall aurora_gate star_tree "
    "sky_column crystal bell_frame barrel crate hay woodpile jar signpost fence scarecrow turret_house shop_house tall_house hip_house clothesline planter bench").split()}
KINDS["palm"] = palm_


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--theme", required=True, choices=list(THEMES))
    ap.add_argument("--out", required=True)
    ap.add_argument("kinds", nargs="+", help="tên loại, có thể kèm :rộngxcao và @seed")
    a = ap.parse_args()
    P = THEMES[a.theme]
    im = Image.new("RGB", (1088, 900), tuple(int(v) for v in P["ground"][4]))
    x, y, row = 6, 6, 0
    for spec in a.kinds:
        kind, _, seed = spec.partition("@")
        kind, _, size = kind.partition(":")
        fw, fh = (int(v) for v in (size or "3x2").split("x"))
        s = KINDS[kind](P, fw, fh, int(seed or 1), theme=a.theme)
        h, w = s.a.shape[:2]
        if x + w > 1082:
            x, y, row = 6, y + row + 6, 0
        p = Image.fromarray(s.a, "RGBA")
        im.paste(p, (x, y), p)
        x, row = x + w + 6, max(row, h)
    im.save(a.out)
    print(len(a.kinds), "công trình")
