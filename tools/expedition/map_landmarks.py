"""Công trình khổng lồ làm mốc cho bản đồ lớn (đợt 013): tượng cổ, tháp đổ, cầu đổ qua vực, cổng đá bậc thang.

Mọi hình dùng bảng màu của vùng (stone, accent, leaf, trunk...) nên đứng được ở cả 7 vùng; rêu đổi theo vùng
(tuyết ở vùng băng, tro ở vùng lửa).

Ví dụ (xem bảng, từ gốc repo):
    python3 tools/expedition/map_landmarks.py --theme meadow --out server/tmp/agent8/lm-meadow.png
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np
from PIL import Image

from map_brush import Cv, bayer, noise, shift, tex_brick
from map_flora import done
from map_structures import KINDS, column, finish, rubble, weather
from map_palettes import THEMES

T = 32
MOSS = {"meadow": "leaf", "snow": "ground", "desert": "ground", "underwater": "leaf2", "volcano": "stone", "night": "leaf", "aurora": "ground"}


def xy(cv):
    return np.mgrid[0:cv.h, 0:cv.w]


def _moss(cv, P, theme, seed, amt=.6):
    key = MOSS.get(theme, "leaf")
    return weather(cv, P, seed, key if key in P else "leaf", amt)


def _vines(cv, P, x0, x1, top, base, seed, n=5):
    r = random.Random(seed)
    for _ in range(n):
        x = r.uniform(x0, x1)
        y = top + r.uniform(0, (base - top) * .4)
        ln = r.uniform(30, (base - top) * .7)
        pts = [(x + math.sin(k * .5 + x) * 3, y + k * ln / 10) for k in range(11)]
        cv.fill(cv.line(pts, 2), P["leaf"], 3.4)
        for k in range(2, 11, 2):
            px, py = pts[k]
            cv.fill(cv.ell(px + r.choice((-2, 2)), py, 2.4, 1.6), P["leaf"], 5.4)


# ---------------------------------------------------------------- tượng cổ khổng lồ: hiệp sĩ đá chống kiếm
def colossus_statue(P, fw, fh, seed, theme="", **o):
    W, H = max(fw * T + 60, 170), 320
    cv = Cv(W, H, seed)
    y, x = xy(cv)
    cx, base = W // 2, H - 10
    tx = (noise(H, W, 6, seed + 1, 2) - .5) * 1.6
    # bệ ba bậc
    for k, (hw, hh) in enumerate(((W / 2 - 6, 18), (W / 2 - 18, 16), (W / 2 - 30, 14))):
        y1 = base - sum(v for _, v in ((0, 18), (0, 16), (0, 14))[:k])
        m = cv.rect(cx - hw, y1 - hh, cx + hw, y1)
        cv.fill(m, P["stone"], cv.grad(cx - hw, 0, cx + hw, 0, 5.6 - k * .2, 2.2) + tex_brick(H, W, 22, 9, seed + k, -1.3, .6))
        cv.fill(cv.rect(cx - hw, y1 - hh, cx + hw, y1 - hh + 2), P["stone"], 6.4)
    ped = base - 48
    # áo choàng (hình thang loe), thân
    robe = cv.poly([(cx - 44, ped), (cx - 34, ped - 120), (cx - 24, ped - 168), (cx + 24, ped - 168), (cx + 36, ped - 120), (cx + 46, ped)])
    cv.fill(robe, P["stone"], 3.9 - (x - cx) / 40 + tx + ((x - cx + 60) % 13 < 2) * -1.1)
    # nếp áo
    for dx in (-26, -12, 4, 18, 32):
        cv.fill(cv.line([(cx + dx * .7, ped - 150), (cx + dx, ped - 2)], 2), P["stone"], 2.4)
    # giáp ngực, vai
    chest = cv.poly([(cx - 30, ped - 170), (cx + 30, ped - 170), (cx + 26, ped - 118), (cx, ped - 104), (cx - 26, ped - 118)])
    cv.fill(chest, P["stone"], cv.grad(cx - 30, ped - 170, cx + 30, ped - 110, 6.4, 2.6) + tx * .6)
    cv.fill(cv.line([(cx, ped - 168), (cx, ped - 108)], 2), P["stone"], 2)
    for s in (-1, 1):
        cv.fill(cv.ell(cx + s * 34, ped - 166, 16, 11), P["stone"], cv.ball(cx + s * 34, ped - 168, 16, 11, 1.8, 6.6))
    # ngọc nguyên tố trên ngực
    cv.fill(cv.ell(cx, ped - 146, 7, 8), P["accent"], cv.ball(cx, ped - 147, 7, 8, 3, 7.4))
    # đầu đội mũ trụ
    cv.fill(cv.rect(cx - 8, ped - 186, cx + 8, ped - 170), P["stone"], 3.2)
    helm = cv.ell(cx, ped - 200, 18, 22) | cv.rect(cx - 18, ped - 200, cx + 18, ped - 184)
    cv.fill(helm, P["stone"], cv.ball(cx, ped - 206, 18, 22, 1.6, 6.8) + tx * .5)
    cv.fill(cv.rect(cx - 13, ped - 202, cx + 13, ped - 198), P["stone"], .8)
    cv.fill(cv.rect(cx - 1, ped - 206, cx + 1, ped - 186), P["stone"], 1.2)
    cv.fill(cv.poly([(cx - 3, ped - 220), (cx + 3, ped - 220), (cx + 1, ped - 246), (cx - 1, ped - 246)]), P["accent"], 5.4)
    # kiếm lớn mũi chạm bệ, hai tay đặt lên chuôi
    blade = cv.poly([(cx - 7, ped - 100), (cx + 7, ped - 100), (cx + 6, ped - 10), (cx, ped - 1), (cx - 6, ped - 10)])
    cv.fill(blade, P["stone"], 6.8 - (x - cx) / 4 + tx * .4)
    cv.fill(cv.line([(cx, ped - 98), (cx, ped - 8)], 1), P["stone"], 7)
    cv.fill(cv.rect(cx - 24, ped - 106, cx + 24, ped - 99), P["stone"], cv.grad(cx - 24, 0, cx + 24, 0, 6.6, 2.6))
    cv.fill(cv.rect(cx - 4, ped - 128, cx + 4, ped - 106), P["trunk"], 3.4)
    cv.fill(cv.ell(cx, ped - 131, 6, 6), P["accent"], cv.ball(cx, ped - 131, 6, 6, 2.4, 7))
    for s_ in (-1, 1):
        arm = cv.line([(cx + s_ * 36, ped - 160), (cx + s_ * 30, ped - 140), (cx + s_ * 12, ped - 118)], 13)
        cv.fill(shift(arm, 0, 2) | shift(arm, 0, -2), P["stone"], 1.4)
        cv.fill(arm, P["stone"], 6.0 - s_ * 1.0 + tx * .6)
        cv.fill(cv.ell(cx + s_ * 8, ped - 117, 9, 8), P["stone"], cv.ball(cx + s_ * 8, ped - 119, 9, 8, 2, 6.8))
    # vết nứt, mảng vỡ
    cr = np.abs(noise(H, W, 30, seed + 5, 2) - .5) < .012
    al = cv.a[..., 3] > 0
    cv.fill(cr & al & (y < ped), P["stone"], .8)
    _moss(cv, P, theme, seed, .58)
    _vines(cv, P, cx - 40, cx + 40, ped - 160, ped, seed, 6)
    rubble(cv, cx - W / 2 + 8, cx + W / 2 - 8, base, P["stone"], seed, 9)
    return finish(cv, P, cx, base, ("rect", fw * 15, 30), "stone")


# ---------------------------------------------------------------- tháp đổ: tháp tròn gãy ngọn, đá rơi quanh chân
def broken_tower(P, fw, fh, seed, theme="", **o):
    w, h = max(fw * T - 12, 60), 220
    W, H = w + 90, h + 40
    cv = Cv(W, H, seed)
    y, x = xy(cv)
    cx, base = W // 2 - 8, H - 10
    top = base - h
    u = (x - cx) / (w / 2)
    jag = top + 18 + noise(H, W, 9, seed + 2)[0] * 50 + np.clip(u[0], -1, 1) * 26
    body = cv.poly([(cx - w / 2, top), (cx + w / 2, top), (cx + w / 2 + 6, base), (cx - w / 2 - 6, base)]) & (y > jag[None, :])
    cv.fill(body, P["stone"], 4.8 - np.abs(u + .3) * 2.4 + tex_brick(H, W, 14, 9, seed, -1.3, .8) + .4)
    # ruột tháp lộ ra ở chỗ gãy (tối)
    inner = body & (y < jag[None, :] + 10) & (np.abs(u) < .8)
    cv.fill(inner, P["stone"], 1.2)
    # đai đá, cửa sổ
    for yy in (top + 80, top + 150):
        cv.fill(cv.rect(cx - w / 2 - 4, yy, cx + w / 2 + 4, yy + 5) & (y > jag[None, :] + 4), P["stone"], cv.grad(cx - w / 2, 0, cx + w / 2, 0, 6.2, 2.6))
    for k, (dx, yy) in enumerate(((-.3, top + 100), (.25, top + 60), (0, top + 170))):
        wx = cx + dx * w
        mm = cv.rect(wx - 5, yy, wx + 5, yy + 16) | cv.ell(wx, yy, 5, 6)
        if (mm & body).sum() > mm.sum() * .8:
            cv.fill(shift(mm, 0, 2) | shift(mm, -2, 0) | shift(mm, 0, -2), P["stone"], 6)
            cv.fill(mm, P["stone"], .4)
    # cửa vòm
    door = cv.rect(cx - 10, base - 34, cx + 10, base) | cv.ell(cx, base - 34, 10, 9)
    cv.fill(shift(door, 0, 3) | shift(door, 0, -3) | shift(door, -3, 0), P["stone"], 6)
    cv.fill(door, P["stone"], .3)
    # khối đá vỡ đổ nghiêng bên phải
    r = random.Random(seed)
    for k in range(5):
        bx, by = cx + w / 2 + 6 + k * 9 + r.uniform(-3, 3), base - 6 - r.uniform(0, 8)
        bw, bh = r.uniform(9, 16), r.uniform(7, 12)
        m = cv.poly([(bx - bw, by), (bx - bw * .6, by - bh), (bx + bw * .7, by - bh * 1.1), (bx + bw, by)])
        cv.fill(m, P["stone"], cv.grad(bx - bw, by - bh, bx + bw, by, 6, 2.4) + tex_brick(H, W, 14, 9, seed + k, -1, .6) * .5)
    cr = np.abs(noise(H, W, 26, seed + 6, 2) - .5) < .013
    cv.fill(cr & body, P["stone"], .9)
    _moss(cv, P, theme, seed + 1, .55)
    _vines(cv, P, cx - w / 2, cx + w / 2, top + 30, base, seed + 3, 5)
    rubble(cv, cx - w / 2 - 20, cx + w / 2 + 40, base, P["stone"], seed + 4, 10)
    return finish(cv, P, cx, base, ("rect", fw * 16, 22), "stone")


# ---------------------------------------------------------------- cầu đổ qua vực: hai trụ vòm gãy nhìn nhau
def fallen_bridge(P, fw, fh, seed, theme="", **o):
    W, H = fw * T + 40, 170
    cv = Cv(W, H, seed)
    y, x = xy(cv)
    base = H - 8
    deck = base - 110
    tx = tex_brick(H, W, 16, 9, seed, -1.2, .7)
    n = noise(H, W, 8, seed + 1)
    for s, x0 in ((-1, 20), (1, W - 20)):
        px = x0 + s * -18
        # trụ cầu
        cv.fill(cv.rect(px - 16, deck, px + 16, base), P["stone"], cv.grad(px - 16, 0, px + 16, 0, 5.6, 2.2) + tx)
        cv.fill(cv.rect(px - 20, base - 10, px + 20, base), P["stone"], 3.4 + tx * .5)
        # nhịp cầu vươn ra rồi gãy
        reach = W * .34
        far = px - s * reach
        m = cv.rect(min(px, far), deck - 14, max(px, far), deck + 8)
        m &= (np.abs(x - far) > n * 26) if True else m
        cv.fill(m, P["stone"], cv.grad(0, deck - 14, 0, deck + 8, 6.2, 3.0) + tx * .6)
        cv.fill(m & (y < deck - 11), P["stone"], 6.8)
        # vòm dưới nhịp
        mid = (px + far) / 2
        arch = cv.rect(min(px, far), deck + 8, max(px, far), deck + 40) & ~cv.ell(mid, deck + 48, abs(far - px) / 2 - 4, 34)
        arch &= np.abs(x - far) > n * 30
        cv.fill(arch, P["stone"], 4.2 + tx * .5)
        # lan can gãy
        for k in range(6):
            bx = px - s * k * reach / 6
            if abs(bx - far) < 18:
                break
            cv.fill(cv.rect(bx - 2, deck - 26 + (k % 2) * 3, bx + 2, deck - 14), P["stone"], 5.4)
        # đá rơi giữa vực
    r = random.Random(seed)
    for k in range(6):
        bx, by = W / 2 + r.uniform(-30, 30), deck + 40 + r.uniform(0, 50)
        cv.fill(cv.ell(bx, by, r.uniform(4, 8), r.uniform(3, 6)), P["stone"], cv.ball(bx, by, 7, 5, 1.4, 6))
    _moss(cv, P, theme, seed, .6)
    _vines(cv, P, 10, W - 10, deck, base, seed + 2, 6)
    return finish(cv, P, W // 2, base, None, "stone")


# ---------------------------------------------------------------- cổng đá trên đỉnh dốc (đánh dấu lối lên tầng cao)
def summit_gate(P, fw, fh, seed, theme="", **o):
    W, H = fw * T + 30, 190
    cv = Cv(W, H, seed)
    y, x = xy(cv)
    cx, base = W // 2, H - 8
    for s in (-1, 1):
        px = cx + s * (W / 2 - 24)
        column(cv, px, base - 130, base, 18, P["stone"], 5, broken=(s > 0 and seed % 2 == 1), seed=seed)
    lintel = cv.poly([(cx - W / 2 + 6, base - 140), (cx + W / 2 - 6, base - 140), (cx + W / 2 - 14, base - 124), (cx - W / 2 + 14, base - 124)])
    if seed % 2 == 0:
        cv.fill(lintel, P["stone"], cv.grad(0, base - 140, 0, base - 124, 6.4, 3) + tex_brick(H, W, 18, 8, seed, -1, .6))
        cv.fill(cv.ell(cx, base - 132, 7, 6), P["accent"], cv.ball(cx, base - 132, 7, 6, 3, 7.4))
    _moss(cv, P, theme, seed, .55)
    rubble(cv, cx - W / 2, cx + W / 2, base, P["stone"], seed, 6)
    return finish(cv, P, cx, base, ("rect", fw * 14, 16), "stone")


# ---------------------------------------------------------------- cột khói núi lửa: miệng phun nhỏ, khói cuộn bốc cao
def smoke_column(P, fw, fh, seed, theme="", **o):
    """Không chặn đường. Khói vẽ bằng các cụm tròn chồng nhau, lên cao thì thưa (chấm lưới) và lệch theo gió."""
    W, H = 150, 380
    cv = Cv(W, H, seed)
    y, x = xy(cv)
    cx, base = W // 2, H - 8
    r = random.Random(f"smoke{seed}")
    lean = r.choice((-1, 1)) * r.uniform(.10, .18)
    # cụm khói, vẽ từ trên xuống để cụm dưới (đặc hơn) đè lên
    puffs = []
    k, py = 0, base - 26
    while py > 20:
        rad = 12 + (base - py) * .1 + r.uniform(-2, 2)
        px = cx + (base - py) * lean + math.sin(k * 1.3 + seed) * 4
        puffs.append((px, py, rad, k))
        py -= rad * .9
        k += 1
    n = noise(H, W, 7, seed + 2) - .5
    for px, py, rad, k in reversed(puffs):
        m = cv.ell(px, py, rad, rad * .86)
        h = (base - py) / (base - 20)                       # 0 ở chân, 1 ở ngọn
        if h > .45:                                         # lên cao: thưa dần
            m &= (bayer(H, W) + n * .8) > (h - .45) * 1.9
        lit = cv.ball(px, py, rad, rad * .86, 2.2, 6.4) + n * 1.5 - h * 1.6
        cv.fill(m, P["stone"], lit)
        # mép dưới cụm thấp ửng đỏ ánh dung nham
        if h < .3:
            cv.fill(m & (y > py + rad * .35), P["water"], 2.6 + (1 - h) * 1.4)
    # miệng phun: gò đá đen, lòng đỏ rực
    cone = cv.poly([(cx - 26, base), (cx - 9, base - 22), (cx + 9, base - 22), (cx + 26, base)])
    cv.fill(cone, P["cliff"], cv.grad(cx - 26, 0, cx + 26, 0, 5.4, 1.6) + n * 1.2)
    cv.fill(cv.ell(cx, base - 22, 10, 4), P["water"], cv.ball(cx, base - 23, 10, 4, 4.2, 7.4))
    for s_ in (-1, 1):                                      # vệt dung nham chảy xuống sườn
        cv.fill(cv.line([(cx + s_ * 6, base - 20), (cx + s_ * 10, base - 11), (cx + s_ * 13, base - 3)], 2), P["water"], 5.2)
    rubble(cv, cx - 34, cx + 34, base, P["cliff"], seed, 5)
    return done(cv, cx, base, (40, 8))


LANDMARKS = {"colossus_statue": colossus_statue, "broken_tower": broken_tower, "fallen_bridge": fallen_bridge, "summit_gate": summit_gate,
             "smoke_column": smoke_column}
KINDS.update(LANDMARKS)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--theme", required=True, choices=list(THEMES))
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    P = THEMES[a.theme]
    im = Image.new("RGB", (1100, 380), tuple(int(v) for v in P["ground"][4]))
    xo = 6
    for kind, fw in (("colossus_statue", 5), ("broken_tower", 4), ("fallen_bridge", 9), ("summit_gate", 5), ("smoke_column", 2)):
        s = KINDS[kind](P, fw, 2, 3, theme=a.theme)
        h, w = s.a.shape[:2]
        p = Image.fromarray(s.a, "RGBA")
        im.paste(p, (xo, 370 - h), p)
        xo += w + 8
    im.save(a.out)
