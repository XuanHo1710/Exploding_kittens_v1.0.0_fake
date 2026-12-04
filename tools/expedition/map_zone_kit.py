"""Ảnh dùng chung của khu con: cổng dịch chuyển 5 khung (khung 0 = khoá) và cánh cửa khoá, mỗi vùng một kiểu.

Ghi vào database-astral-expedition/maps/zone-kit/: portal-<theme>.png (480×96), door-<theme>.png (32×56), door.png (32×56).

Ví dụ (từ gốc repo):
    python3 tools/expedition/map_zone_kit.py --preview server/tmp/agent8/kit.png
"""

from __future__ import annotations

import argparse
import math

import numpy as np
from PIL import Image

from map_brush import Cv, bayer, noise, shift, snap, tex_brick, tex_plank, to555
from map_flora import shard
from map_grid import BUNDLE
from map_palettes import THEMES
from map_zone_furniture import bez
from map_zone_sites import hoop, root, xy

S = 96
KIT = BUNDLE / "maps" / "zone-kit"


def portal_frame(theme, k):
    """Một khung: k = 0 khoá, 1..4 xoáy sáng quay dần."""
    P = THEMES[theme]
    cv = Cv(S, S, 5)
    cx, base = 48, 88
    y, x = xy(cv)
    cy, rx, ry = base - 42, 26, 35
    hole = (cv.ell(cx, cy, rx, ry) | cv.rect(cx - rx, cy, cx + rx, base - 8)) & (y < base - 7)
    if theme == "night":
        hole = cv.ell(cx, cy, 29, 33)
    if theme == "aurora":
        hole = cv.poly([(cx, 8), (cx + 26, 30), (cx + 26, base - 14), (cx, base - 4), (cx - 26, base - 14), (cx - 26, 30)])
    # nền trong cổng
    n = noise(S, S, 9, 3 + k, 2) - .5
    d = np.hypot((x - cx) / rx, (y - cy) / ry)
    if k == 0:
        cv.fill(hole, P["floor"], 1.0 + n * 1.4 + bayer(S, S) * .6 - d * .6)
        cv.fill(hole & (np.abs((x - cx) * .9 + (y - cy) * .4) % 19 < 1), P["floor"], 3)
    else:
        a = np.arctan2((y - cy) / ry, (x - cx) / rx)
        sw = np.sin(a * 3 + d * 9 - (k - 1) * math.pi / 2)
        t = 5.6 - d * 2.8 + sw * 1.25 + n * 1.2 + bayer(S, S) * .9
        cv.fill(hole, P["accent"], t)
        cv.fill(hole & (d < .20 + .05 * (k % 2)), P["accent"], 8)
        for q in range(7):
            aa = q * .9 + (k - 1) * .42
            rr = .3 + (q * 37 % 60) / 100
            px, py = cx + math.cos(aa) * rr * rx, cy + math.sin(aa) * rr * ry
            m = cv.poly([(px, py - 3), (px + 1, py), (px, py + 3), (px - 1, py)]) & hole
            cv.color(m, (255, 255, 255))
    ring = shift(hole, 0, 2) | shift(hole, 0, -2) | shift(hole, 2, 0) | shift(hole, -2, 0)
    ring &= ~hole & (y < base)
    if k:
        cv.fill(ring, P["accent"], 6.6)
    else:
        cv.fill(ring, P["stone"], 1.4)
    wide = np.zeros_like(hole)
    for r in range(2, 11):
        for dx, dy in ((r, 0), (-r, 0), (0, -r), (r * .7, -r * .7), (-r * .7, -r * .7)):
            wide |= shift(hole, round(dy), round(dx))
    frame = wide & ~hole & ~ring & (y < base - 2)
    light = 5.2 - (x - cx) / 40 * 1.9 - (y - 40) / 90
    if theme == "meadow":
        cv.fill(frame, P["stone"], light + tex_brick(S, S, 13, 9, 3, -1.6, .8))
        for s in (-1, 1):
            root(cv, bez((cx + s * 40, base), (cx + s * 46, base - 34), (cx + s * 34, 20), (cx + s * 6, 9)), 5, 3, P, 1, 6)
            for q in range(5):
                a, b = cx + s * (39 - q * 6), base - 20 - q * 15
                cv.fill(cv.ell(a, b, 6, 4), P["leaf"], cv.ball(a, b, 6, 5, 1.6, 6.6))
        for q, c in ((-20, 0), (2, 1), (20, 2)):
            cv.color(cv.ell(cx + q, 12 + abs(q) * .4, 2), tuple(P["flowers"][c % len(P["flowers"])]))
    elif theme == "snow":
        cv.fill(frame, P["stone"], light + tex_brick(S, S, 14, 10, 3, -1.4, .7))
        for s in (-1, 1):
            for q, (dx, h, w) in enumerate(((36, 40, 11), (28, 24, 8), (42, 26, 9))):
                a = shard(P, 4 + q, w, h, "ice", 2).a
                cv.paste(a, int(cx + s * dx - a.shape[1] / 2), base - a.shape[0] + 2)
        for q in range(-30, 32, 6):
            b = 12 + abs(q) ** 1.6 * .10
            cv.fill(cv.poly([(cx + q - 3, b), (cx + q + 3, b), (cx + q, b + 9)]) & (wide | ring), P["ice"], 6.4)
        cv.fill(frame & ~shift(frame, 4, 0) & (y < 50), P["ground"], 7)
    elif theme == "desert":
        cv.fill(frame, P["stone"], light + tex_brick(S, S, 16, 11, 3, -1.3, .6))
        cv.fill(cv.rect(cx - 40, 2, cx + 40, 12), P["stone"], cv.grad(cx - 40, 0, cx + 40, 0, 6.6, 3.2))
        cv.fill(cv.rect(cx - 40, 11, cx + 40, 13), P["accent"], 5)
        cv.fill(cv.ell(cx, 8, 7, 7), P["accent"], cv.ball(cx, 8, 7, None, 2, 7.4))
        for s in (-1, 1):
            cv.fill(cv.poly([(cx + s * 9, 7), (cx + s * 30, 3), (cx + s * 26, 10)]), P["accent"], 5 - s)
            for yy in (30, 50, 70):
                cv.fill(cv.poly([(cx + s * 33, yy - 4), (cx + s * 33 + 3, yy), (cx + s * 33, yy + 4), (cx + s * 33 - 3, yy)]), P["roof2"], 4.6)
    elif theme == "underwater":
        cv.fill(frame, P["stone"], light + n * 2.4)
        for s in (-1, 1):
            for q, (dx, b, r, c) in enumerate(((36, 78, 7, "leaf"), (38, 62, 5, "leaf2"), (37, 44, 6, "leaf3"), (28, 22, 5, "leaf"), (14, 10, 5, "leaf2"))):
                cv.fill(cv.ell(cx + s * dx, b, r, r), P[c], cv.ball(cx + s * dx, b, r + 1, None, 1.4, 6.6) + ((x + y) % 4 == 0) * -.8)
        cv.fill(cv.ell(cx, 7, 10, 7) & (y < 12), P["plaster"], cv.ball(cx, 8, 11, 9, 2.4, 7))
        cv.fill(cv.ell(cx, 9, 3), P["blossom"], 7)
    elif theme == "volcano":
        cv.fill(frame, P["cliff"], light - .4 + tex_brick(S, S, 12, 16, 3, -1.8, .9))
        cv.fill(frame & (np.abs(noise(S, S, 15, 8, 2) - .5) < .04), P["water"], 5 if k else 2)
        for s in (-1, 1):
            cv.fill(cv.poly([(cx + s * 24, 14), (cx + s * 40, 0), (cx + s * 36, 30)]), P["cliff"], 4.6 - s)
            cv.fill(cv.poly([(cx + s * 34, base), (cx + s * 46, base), (cx + s * 40, base - 30)]), P["cliff"], 4 - s)
        cv.fill(cv.poly([(cx, 2), (cx + 8, 10), (cx, 18), (cx - 8, 10)]), P["water"], 6 if k else 2)
    elif theme == "night":
        moon = cv.ell(cx, cy, 41, 44) & ~hole & ~ring & ~cv.ell(cx + 9, cy - 5, 35, 38)
        cv.fill(frame, P["stone"], light + tex_brick(S, S, 14, 10, 3, -1.2, .6))
        cv.fill(moon, P["accent"], cv.ball(cx, cy, 44, 48, 1.6, 7.4))
        for a, b in ((cx + 36, 18), (cx + 41, 46), (cx + 28, 4)):
            cv.fill(cv.poly([(a, b - 5), (a + 1, b - 1), (a + 5, b), (a + 1, b + 1), (a, b + 5), (a - 1, b + 1), (a - 5, b), (a - 1, b - 1)]), P["accent"], 7.6)
    else:
        cv.fill(frame, P["stone"], light + .6 + n * 1.2)
        for s in (-1, 1):
            for q, (dx, h, w, c) in enumerate(((34, 54, 12, "leaf2"), (42, 34, 9, "leaf3"), (26, 22, 7, "leaf3"))):
                a = shard(P, 7 + q, w, h, c, 3).a
                cv.paste(a, int(cx + s * dx - a.shape[1] / 2), base - a.shape[0] + 2)
        hoop(cv, cx, 12, 9, 9, P["accent"], 6.6, 2)
        cv.fill(cv.poly([(cx, 2), (cx + 4, 12), (cx, 22), (cx - 4, 12)]), P["accent"], 7.2)
    # bậc chân cổng
    cv.fill(cv.rect(cx - 42, base - 8, cx + 42, base), P["stone"], cv.grad(cx - 42, 0, cx + 42, 0, 6, 2.6))
    cv.fill(cv.rect(cx - 42, base - 8, cx + 42, base - 7), P["stone"], 7)
    cv.fill(cv.rect(cx - 36, base - 12, cx + 36, base - 8) & ~hole, P["stone"], 4.4)
    cv.fill(cv.rect(cx - 42, base - 2, cx + 42, base), P["stone"], 1.4)
    if k == 0:      # xích chéo và ổ khoá
        for s in (-1, 1):
            for q in range(11):
                hoop(cv, cx + s * (-27 + q * 5.4), 24 + q * 5.2, 3.6, 2.8, P["plaster"], 5.4 - (q % 2) * 2, 2)
        cv.fill(cv.rect(cx - 8, cy - 1, cx + 8, cy + 13), P["accent"], cv.grad(cx - 8, 0, cx + 8, 0, 6, 2.4))
        hoop(cv, cx, cy - 2, 6, 7, P["plaster"], 5.4, 2)
        cv.fill(cv.rect(cx - 1, cy + 4, cx + 1, cy + 9), P["floor"], 0)
    cv.outline(snap(np.array(P["stone"][0], float) * .6), sel=tuple(P["stone"][1]))
    return cv.a


def door(theme):
    """Một ô cánh cửa 32×56: lặp liền ngang được."""
    P = THEMES[theme]
    cv = Cv(32, 56, 3)
    y, x = xy(cv)
    full = cv.rect(0, 2, 31, 55)
    wood = theme in ("meadow", "snow", "underwater", "night")
    if wood:
        cv.fill(full, P["plank"], 4.4 + tex_plank(56, 32, 8, 4, True) * .8 - (y - 2) / 54 * .8)
    elif theme == "desert":
        cv.fill(full, P["stone"], 4.6 + tex_brick(56, 32, 16, 13, 3, -1.4, .7))
    elif theme == "volcano":
        cv.fill(full, P["cliff"], 4.4 + tex_brick(56, 32, 32, 18, 3, -1.8, .5))
    else:
        cv.fill(full, P["stone"], 5.2 - (y - 2) / 54 + np.where(x % 16 == 0, -1.6, 0) + (noise(56, 32, 8, 2) - .5) * 1.4)
    for b in (9, 42):
        cv.fill(cv.rect(0, b, 31, b + 4), P["accent" if theme in ("desert", "aurora") else "stone"], 5.4)
        cv.fill(cv.rect(0, b, 31, b), P["stone"], 7)
        cv.fill(cv.rect(0, b + 5, 31, b + 5), P["plank"], .6)
        for q in (4, 12, 20, 28):
            cv.fill(cv.rect(q - 1, b + 1, q, b + 2), P["stone"], 7)
    cv.fill(cv.rect(0, 0, 31, 1), P["stone"], 6.6)
    cv.fill(cv.rect(0, 2, 31, 2), P["stone"], 1.6)
    cv.fill(cv.rect(0, 53, 31, 55), P["plank"], .8)
    c = (16, 27)
    cv.fill(cv.ell(c[0], c[1], 9, 9), P["stone"], cv.ball(c[0], c[1], 10, None, 1.2, 6.2))
    if theme == "volcano":
        cv.fill(cv.poly([(16, 20), (22, 28), (16, 35), (10, 28)]), P["water"], 5.4)
    elif theme == "night":
        cv.fill(cv.ell(16, 27, 6) & ~cv.ell(18, 25, 5), P["accent"], 7)
    elif theme == "snow":
        for a in range(3):
            t = math.pi * a / 3
            cv.fill(cv.line([(16 - math.cos(t) * 6, 27 - math.sin(t) * 6), (16 + math.cos(t) * 6, 27 + math.sin(t) * 6)], 1), P["ice"], 7)
        for q in range(2, 32, 7):
            cv.fill(cv.poly([(q - 2, 2), (q + 3, 2), (q, 7 + q % 5)]), P["ice"], 6.4)
    elif theme == "underwater":
        cv.fill(cv.ell(16, 27, 6), P["leaf2"], cv.ball(16, 27, 6, None, 2, 7))
        cv.fill((noise(56, 32, 6, 4) > .64) & (y > 34), P["blossom"], 3.8)
    elif theme == "aurora":
        cv.fill(cv.poly([(16, 19), (18, 25), (24, 27), (18, 29), (16, 35), (14, 29), (8, 27), (14, 25)]), P["accent"], 7)
    elif theme == "desert":
        cv.fill(cv.ell(16, 27, 6), P["accent"], cv.ball(16, 27, 6, None, 2, 7.6))
    else:
        for q in range(4):
            cv.fill(cv.ell(16, 22 + q * 3.4, 3.6 - q * .4, 1.6), P["accent"], 6.6)
    cv.fill(cv.rect(0, 2, 0, 55), P["plank"], 1.4)
    cv.fill(cv.rect(31, 2, 31, 55), P["plank"], .4)
    return cv.a


def common_door():
    """Cửa dùng khi vùng không có kiểu riêng: chấn song sắt, ổ khoá."""
    P = THEMES["meadow"]
    cv = Cv(32, 56, 3)
    cv.fill(cv.rect(0, 0, 31, 4) | cv.rect(0, 50, 31, 55) | cv.rect(0, 26, 31, 29), P["stone"], 4.6)
    for q in (3, 11, 19, 27):
        cv.fill(cv.rect(q, 4, q + 2, 52), P["stone"], cv.grad(q, 0, q + 2, 0, 5.8, 1.8))
    cv.fill(cv.rect(0, 0, 31, 0) | cv.rect(0, 26, 31, 26), P["stone"], 6.8)
    cv.fill(cv.rect(0, 55, 31, 55) | cv.rect(0, 30, 31, 30), P["stone"], .8)
    cv.fill(cv.rect(12, 23, 20, 33), P["accent"], cv.grad(12, 0, 20, 0, 6, 3))
    cv.fill(cv.rect(15, 27, 16, 30), P["trunk"], 0)
    return cv.a


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", default="")
    a = ap.parse_args()
    from manifest_patch import patch
    KIT.mkdir(parents=True, exist_ok=True)
    rels, rows = [], []
    for theme in THEMES:
        strip = np.zeros((S, S * 5, 4), np.uint8)
        for k in range(5):
            strip[:, k * S:(k + 1) * S] = portal_frame(theme, k)
        d = door(theme)
        Image.fromarray(to555(strip), "RGBA").save(KIT / f"portal-{theme}.png", optimize=True)
        Image.fromarray(to555(d), "RGBA").save(KIT / f"door-{theme}.png", optimize=True)
        rels += [f"maps/zone-kit/portal-{theme}.png", f"maps/zone-kit/door-{theme}.png"]
        rows.append((theme, strip, d))
    Image.fromarray(to555(common_door()), "RGBA").save(KIT / "door.png", optimize=True)
    rels.append("maps/zone-kit/door.png")
    patch(rels)
    if a.preview:
        im = Image.new("RGB", (640, len(rows) * 104))
        for i, (theme, strip, d) in enumerate(rows):
            im.paste(tuple(int(v) for v in THEMES[theme]["ground"][3]), (0, i * 104, 640, (i + 1) * 104))
            q = Image.fromarray(strip, "RGBA")
            im.paste(q, (4, i * 104 + 4), q)
            q = Image.fromarray(d, "RGBA")
            for j in range(3):
                im.paste(q, (500 + j * 32, i * 104 + 30), q)
        im.resize((1280, len(rows) * 208), Image.Resampling.NEAREST).save(a.preview)
    print(len(rels), "ảnh")


if __name__ == "__main__":
    main()
