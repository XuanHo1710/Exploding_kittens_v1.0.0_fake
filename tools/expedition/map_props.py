"""Đặt cây, đá, công trình và vật nhỏ lên nền: rừng dày có mép rõ, cây không che đường và điểm mốc.

Ví dụ (xem các vật nhỏ của một vùng, từ gốc repo):
    python3 tools/expedition/map_props.py --theme meadow --out server/tmp/a2/tiny-meadow.png
"""

from __future__ import annotations

import argparse
import random

import numpy as np
from PIL import Image

from map_brush import Sprite, snap
from map_flora import bare, broad, bush, cactus, cloud_bush, conifer, crystal_tree, fallen, flora, hoodoo, mushroom, rock, shard
from map_grid import BRIDGE, CLIFF, FIELD, FOREST, GROUND, ICE, ROAD, ROCK, STAIRS, TALL, TILE, VOID, WALK, WATER
from map_palettes import THEMES
from map_structures import KINDS

T = TILE


def tiny(P, rows, key):
    """Vật nhỏ từ hàng ký tự: key = {ký tự: (dải màu, sắc độ)} hoặc màu RGB."""
    h, w = len(rows), max(len(r) for r in rows)
    a = np.zeros((h, w, 4), np.uint8)
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in key:
                k = key[c]
                a[y, x, :3] = P[k[0]][k[1]] if isinstance(k[0], str) else snap(k)
                a[y, x, 3] = 255
    return Sprite(a, w // 2, h - 1, (w * .4, 2))


FERN = ["...b...b...", ".b..ab.ba..", "..b.aab.a.b", "b..baabab.b", ".bbaaaaabb.", "...aacaa...", "....aca...."]
CLUMP = ["..a...a...", ".aba.aba..", "..a.a.a.a.", ".dc.c.caba", "..dcdcd.a.", ".dcdcdcdd.", "..ddcdcd.."]
SHELL = ["...bbb...", "..babab..", ".bababab.", ".babcbab.", "..babab..", "...ccc..."]
STAR = ["....a....", "...aba...", ".aaabaaa.", "..abcba..", "..abaab..", ".aa...aa."]
BONE = [".aa.........", "aab.....aa..", ".abbaaaaabba", "..abbbbbbbb.", ".ba......bb.", "............"]
SKULL = ["..aaaaa..", ".aabbbaa.", "aabbbbbaa", "acdbbbdca", "addbbbdda", ".abbdbba.", "..bdbdb.."]
EMBER = ["..a..", ".aba.", "dbcbd", ".ddd."]
POT = ["..aaaa..", "...dd...", "..abbc..", ".abbbbc.", ".abbccc.", "..abcc.."]
PUFF = ["....aaaa.....", "..aabbbbaa...", ".abbbbbbbbaa.", "abbbbbbbbbbba", ".cbbccbbbccb.", "..cc...cc...."]
GLOWM = ["...aa...", "..abba..", ".abbbba.", "...dd.a.", "...d.aba", "..dd..d."]
TWIG = ["......aa....", "aa...ab.....", ".abaaab..aa.", "..bbbabaaab.", "....bb......"]
STARF = ["..a..", ".aba.", "abcba", ".aba.", "..a.."]
ICEC = ["...a....", "..ab..a.", "..abcab.", ".aabcabc", ".abbcabc", "dabccabd"]


def decor(theme):
    P = THEMES[theme]
    F = [tuple(int(v) for v in c) for c in P["flowers"]]
    lf = dict(c=("leaf", 4), d=("leaf", 2))
    clump = [tiny(P, CLUMP, {**lf, "a": F[i], "b": F[(i + 2) % len(F)]}) for i in range(min(4, len(F)))]
    fern = tiny(P, FERN, {"a": ("leaf", 3), "b": ("leaf", 5), "c": ("leaf", 1)})
    peb = [rock(P, 70 + i, 11 + i * 3, 8 + i * 2, "stone") for i in range(2)]
    if theme == "meadow":
        return clump + clump + [fern, fern, mushroom(P, 3, .42, "roof"), tiny(P, TWIG, {"a": ("trunk", 5), "b": ("trunk", 2)})] + peb
    if theme == "snow":
        return [tiny(P, ICEC, {"a": ("ice", 6), "b": ("ice", 4), "c": ("ice", 2), "d": ("ground", 3)}), tiny(P, TWIG, {"a": ("trunk", 5), "b": ("trunk", 2)}),
                clump[0], fern, fern, clump[1]] + peb[:1]
    if theme == "desert":
        return [tiny(P, BONE, {"a": ("plaster", 6), "b": ("plaster", 3)}), tiny(P, SKULL, {"a": ("plaster", 6), "b": ("plaster", 5), "c": ("plaster", 1), "d": ("trunk", 0)}),
                tiny(P, POT, {"a": ("roof", 5), "b": ("roof", 4), "c": ("roof", 2), "d": ("roof", 0)}), tiny(P, FERN, {"a": ("tall", 3), "b": ("tall", 5), "c": ("tall", 1)}), clump[3]] + peb
    if theme == "underwater":
        return [tiny(P, SHELL, {"a": ("leaf", 6), "b": ("leaf", 4), "c": ("leaf", 1)}), tiny(P, SHELL, {"a": ("leaf2", 6), "b": ("leaf2", 4), "c": ("leaf2", 1)}),
                tiny(P, STAR, {"a": ("leaf2", 3), "b": ("leaf2", 6), "c": ("leaf2", 7)}), tiny(P, STAR, {"a": ("leaf", 3), "b": ("leaf", 5), "c": ("leaf", 7)}),
                tiny(P, FERN, {"a": ("blossom", 3), "b": ("blossom", 6), "c": ("blossom", 1)}), clump[0], clump[1]] + peb
    if theme == "volcano":
        return [tiny(P, EMBER, {"a": ("water", 5), "b": ("water", 6), "c": ("water", 7), "d": ("cliff", 1)}), tiny(P, BONE, {"a": ("plaster", 6), "b": ("plaster", 3)}),
                tiny(P, SKULL, {"a": ("plaster", 6), "b": ("plaster", 5), "c": ("plaster", 1), "d": ("cliff", 0)}), tiny(P, TWIG, {"a": ("trunk", 4), "b": ("trunk", 1)}),
                tiny(P, PUFF, {"a": ("ground2", 4), "b": ("ground2", 6), "c": ("ground2", 2)})] + peb + peb
    if theme == "night":
        return clump + [tiny(P, GLOWM, {"a": ("accent", 4), "b": ("accent", 7), "d": ("plaster", 5)}), tiny(P, GLOWM, {"a": ("blossom", 3), "b": ("blossom", 6), "d": ("plaster", 5)}), fern,
                        tiny(P, FERN, {"a": ("leaf2", 3), "b": ("leaf2", 5), "c": ("leaf2", 1)})] + peb
    return [tiny(P, STARF, {"a": F[i], "b": F[0], "c": (255, 255, 255)}) for i in range(1, 4)] + \
        [tiny(P, PUFF, {"a": ("ground", 5), "b": ("ground", 7), "c": ("ground", 3)}), shard(P, 71, 5, 14, "leaf2", 3), shard(P, 72, 5, 13, "leaf3", 3), clump[1]] + peb


def lone_kit(theme, P, F):
    """Vật đứng lẻ giữa bãi trống (ô chặn một mình): đá tảng, cây đổ, bụi, cây nhỏ; mỗi vùng một bộ nhiều dáng."""
    cap = "ground" if theme in ("snow", "aurora") else "leaf" if theme in ("meadow", "night") else None
    if theme == "snow":
        return [rock(P, 300, 46, 38, "cliff", "ground"), rock(P, 301, 36, 34, "cliff", "ground"), rock(P, 302, 28, 22, "cliff", "ground"), rock(P, 303, 54, 32, "cliff", "ground"),
                rock(P, 304, 40, 46, "cliff", "ground"), rock(P, 305, 24, 18, "cliff", "ground"), fallen(P, 4, 1.0, "ground"), fallen(P, 5, .72, "ground"),
                conifer(P, 310, .62, "leaf2", True), conifer(P, 312, .5, "leaf3", True), bush(P, 311, .9, "leaf3"), F["edge"][0]]
    if theme in ("meadow", "night"):
        return F["edge"] + F["edge"] + [fallen(P, 4, .9, cap), fallen(P, 5, .8, cap), rock(P, 303, 42, 32, "cliff", moss="leaf"), F["small"][0]]
    if theme == "desert":
        return F["edge"] + [rock(P, 320, 52, 24, "cliff", strata=True), rock(P, 321, 22, 44, "cliff", strata=True), fallen(P, 6, .8), cactus(P, 322, .9), bush(P, 323, .8, "leaf2")]
    return F["edge"]


def dune_zones(P, F):
    """Bốn kiểu bãi đá của sa mạc, mỗi khu một kiểu để không lặp."""
    slab = [rock(P, 330 + i, 66 + i * 9, 30 + i * 5, "cliff", strata=True) for i in range(3)]
    chip = [rock(P, 340 + i, 18 + i * 5, 14 + i * 4, "cliff", strata=True) for i in range(4)]
    dry = [bare(P, 350 + i, .7 + i * .1) for i in range(3)]
    tuft = [bush(P, 360 + i, .6 + i * .12, "leaf2") for i in range(3)]
    cac = [cactus(P, 370 + i, .7 + (i % 4) * .18) for i in range(5)]
    hoo = [hoodoo(P, 380 + i, .72 + i * .12) for i in range(4)]
    return [F, dict(big=hoo + slab[:1], mid=hoo[:2] + slab[:1] + chip[2:], small=[hoodoo(P, 390, .55)] + chip, edge=chip + tuft[:1]),
            dict(big=cac + F["big"][:1], mid=cac + F["mid"][:1], small=cac[:2] + chip + tuft, edge=tuft + chip[:2] + [cactus(P, 12, .62)]),
            dict(big=slab + F["big"][2:4] + dry, mid=slab[:2] + dry, small=dry[:2] + chip + F["small"][:2], edge=chip + tuft)]


def isle_flora(P, F):
    """Mỗi đảo mây một bộ cây riêng."""
    def kit(b, m, s, e):
        return dict(big=b, mid=m, small=s, edge=e)
    sh = lambda i, w, h, r: shard(P, i, w, h, r, 3)
    cloud = [cloud_bush(P, 80 + i, .7 + i * .14) for i in range(4)]
    stone = [rock(P, 90 + i, 24 + i * 4, 20 + i * 3, "cliff", "ground") for i in range(4)]
    grey = [rock(P, 110 + i, 22 + i * 5, 18 + i * 4, "stone") for i in range(4)]
    ice = lambda h, w, n: [sh(200 + i, w + i, h + i * 8, "ice") for i in range(n)]
    pink = lambda a, n, sd: [broad(P, sd + i, a + i * .06, "blossom") for i in range(n)]
    green = lambda a, n, sd: [broad(P, sd + i, a + i * .06, ("leaf3", "leaf")[i % 2]) for i in range(n)]
    pine = lambda a, n, sd, snow=False: [conifer(P, sd + i, a + i * .07, "leaf", snow, 1.0 + .1 * (i % 2)) for i in range(n)]
    thin = lambda a, n, sd: [conifer(P, sd + i, a, "leaf3", False, .62) for i in range(n)]
    col = [KINDS["sky_column"](P, 1, 1, i * 4 + 1, theme="aurora") for i in range(3)]
    gem = lambda h, w, n, r: [sh(300 + i, w + i * 2, h + i * 9, r) for i in range(n)]
    return {
        1: kit(cloud + pine(.8, 1, 1, True), cloud + [crystal_tree(P, 61, .7, "leaf3")], cloud, cloud + stone[:1]),
        2: kit(pink(1.0, 3, 10), pink(.8, 3, 20), pink(.58, 3, 30), [bush(P, 90 + i, .8, "blossom", P["flowers"][:2]) for i in range(3)] + [bush(P, 94, .7, "leaf3")]),
        3: kit(gem(74, 16, 3, "leaf3") + gem(70, 16, 2, "leaf2"), gem(46, 12, 3, "leaf3") + gem(44, 12, 2, "leaf2"), gem(28, 9, 3, "leaf3"), gem(18, 8, 2, "leaf2") + grey[:2]),
        4: kit(col + grey, col + grey, col[:1] + grey, grey + [bush(P, 97, .7, "leaf3")]),
        5: kit(green(1.05, 4, 40) + pink(1.0, 1, 47), green(.82, 4, 50), green(.6, 3, 56), [bush(P, 100 + i, .8, ("leaf3", "leaf")[i % 2], P["flowers"][:3]) for i in range(4)]),
        6: kit(pine(1.05, 3, 60), pine(.8, 3, 66), pine(.55, 3, 70), stone[:2] + [bush(P, 106, .75, "leaf2", P["flowers"][:2])]),
        7: kit(grey + gem(60, 14, 2, "leaf"), grey, grey, grey + cloud[:1]),
        8: kit(thin(1.1, 3, 80), thin(.85, 3, 84), thin(.6, 2, 88), [bush(P, 110 + i, .8, "leaf3") for i in range(2)]),
        9: kit(ice(64, 15, 3), ice(40, 12, 3), ice(24, 9, 3), ice(16, 8, 2) + stone[:2]),
        10: kit(pine(1.25, 4, 120), pine(.95, 3, 126), pine(.64, 3, 130), [mushroom(P, 5 + i, .7 + i * .14, ("roof2", "blossom")[i % 2]) for i in range(3)] + [bush(P, 118, .8, "leaf")]),
        11: kit(gem(82, 17, 3, "leaf2") + [crystal_tree(P, 140, 1.1, "leaf2")], gem(50, 13, 3, "leaf2"), gem(30, 10, 3, "leaf2"), gem(20, 8, 2, "blossom") + grey[:2]),
        12: kit(pink(.95, 2, 150) + gem(60, 14, 2, "blossom"), pink(.75, 2, 156) + gem(40, 11, 2, "blossom"), gem(26, 9, 2, "blossom"), cloud[:2] + [bush(P, 121, .7, "blossom")]),
    }


def place_props(p):
    g, P = p.g, p.P
    rnd = random.Random("props:" + g.map_id)
    items = []

    def put(spr, bx, by, flat=False, shadow=True):
        s = spr.shadow
        if shadow and s:
            if s[0] == "rect":
                p.shadow(bx + 10, by - s[2] * .25, s[1] + 12, s[2] * .7, 1.6)
                p.shadow(bx + 16, by - 2, s[1] + 4, 9, 1.0)
            else:
                p.shadow(bx + s[0] * .22, by - 1, s[0] * 1.05, max(3, s[1]), 1.8)
        items.append((spr, round(bx), round(by), flat))

    for pr in g.props:
        o = dict(pr.opts)
        fw, fh, seed = o.pop("fw", 1), o.pop("fh", 1), o.pop("seed", int(pr.x * 3 + pr.y))
        for k in ("big", "hidden"):
            o.pop(k, None)
        spr = KINDS[pr.kind](P, fw, fh, seed, theme=g.theme, **o)
        put(spr, pr.x * T, pr.y * T - (4 if fh == 1 else 6))

    F = flora(g.theme)
    FI = isle_flora(P, F) if g.theme == "aurora" else {}
    DZ = dune_zones(P, F) if g.theme == "desert" else None
    zone = np.clip((g.wobble(91, 9.0) * 1.5 - .25) * 4, 0, 3.99).astype(int)
    ok = WALK[g.mat]
    wood = np.isin(g.mat, (FOREST, ROCK))
    H, W = g.h, g.w

    def walk(x, y):
        return 0 <= x < W and 0 <= y < H and bool(ok[y, x])

    crowd = {}
    LONE = lone_kit(g.theme, P, F)
    lump = g.wobble(77, 4.0)
    for y in range(H):
        for x in range(W):
            if not wood[y, x]:
                continue
            up = 0
            while up < 4 and not walk(x, y - 1 - up) and not (y - 1 - up >= 0 and g.mat[y - 1 - up, x] in (WATER, VOID) and up > 1):
                up += 1
            room = up * T + 30
            hid = [(x + a, y - 1 - up) for a in (-1, 0, 1)]
            if up < 4 and not any(0 <= a < W and 0 <= b < H and (g.keep[b, a] or g.gate[b, a]) for a, b in hid):
                room += 24
            s_, n_, e_, w_ = walk(x, y + 1), walk(x, y - 1), walk(x + 1, y), walk(x - 1, y)
            near = s_ or n_ or e_ or w_ or walk(x + 1, y + 1) or walk(x - 1, y + 1)
            hh = rnd.random()
            if g.bare[y, x]:
                continue
            if not near and g.theme == "aurora" and hh > .5:   # mỏm đá ngoài mép đảo: thưa
                continue
            if not near:
                if g.theme in ("desert", "volcano"):  # mặt cao nguyên: đá thưa, chừa nền trống
                    if hh > (.05 + .26 * lump[y, x] ** 2 if g.theme == "desert" else .08 + .34 * lump[y, x] ** 2):
                        continue
                elif (x + (y % 2)) % 2 and hh > .16:
                    continue
                pool = "big" if room >= 110 else "mid" if room >= 84 else "small" if room >= 58 else "edge"
                if g.theme == "volcano" and hh < .2:
                    pool = "mid" if room >= 84 else pool
                jx, jy = rnd.uniform(-10, 10), rnd.uniform(-9, 5)
            else:
                big_ok = room >= 112
                if s_ and not (e_ or w_):
                    pool = ("big" if big_ok and hh < .42 else "mid" if room >= 86 else "small" if room >= 60 else "edge") if (x + rnd.randint(0, 1)) % 2 == 0 else "edge"
                elif n_ and up < 1:
                    pool = "small" if room >= 78 and hh < .35 else "edge"
                else:
                    pool = "mid" if room >= 86 and hh < .40 else "small" if room >= 60 and hh < .65 else "edge"
                jx, jy = (rnd.uniform(-11, 11), rnd.uniform(-9, 3)) if g.theme == "underwater" else (rnd.uniform(-4, 4), rnd.uniform(-5, 1))
            bx, by = x * T + T / 2 + jx, (y + 1) * T - 4 + jy
            Q = DZ[zone[y, x]] if DZ else FI.get(int(g.isle[y, x]), F)
            spr = rnd.choice(Q[pool])
            if crowd.get((x - 1, y)) is spr or crowd.get((x, y - 1)) is spr:
                spr = rnd.choice(Q[pool])
            crowd[(x, y)] = spr
            y0_, y1_, x0_, x1_ = max(0, y - 1), y + 2, max(0, x - 1), x + 2
            if wood[y0_:y1_, x0_:x1_].sum() == 1 and ok[y0_:y1_, x0_:x1_].sum() >= 7 and g.theme != "aurora":
                spr, pool = rnd.choice(LONE), "lone"
                if spr.a.shape[0] > room + 20:
                    spr = F["edge"][0]
                bx, by = x * T + T / 2 + rnd.uniform(-3, 3), (y + 1) * T - 4
            if g.low[y, x]:   # trước cửa nhà: bụi thấp thay cho cây cao
                low = random.Random(x * 131 + y)
                spr = low.choice([e for e in Q["edge"] if e.a.shape[0] <= 34] or Q["edge"])
                if near and pool in ("big", "mid"):
                    rnd.random()   # giữ nguyên dãy ngẫu nhiên để phần còn lại của bản đồ không đổi
                    pool = "lone"
            put(spr, bx, by)
            if near and pool in ("big", "mid") and rnd.random() < .55:  # bụi lấp chân
                put(rnd.choice(Q["edge"]), bx + rnd.choice((-13, 13)), by + 1, shadow=False)

    # vật nhỏ đi qua được
    D = decor(g.theme)
    for cy in range(0, H, 2):
        for cx in range(0, W, 2):
            if rnd.random() > .42:
                continue
            x, y = min(W - 1, cx + rnd.randint(0, 1)), min(H - 1, cy + rnd.randint(0, 1))
            if g.mat[y, x] != GROUND or g.gate[y, x] or g.ring[y, x]:
                continue
            spr = rnd.choice(D)
            if spr.a.shape[0] > 24 and g.keep[y, x]:
                continue
            put(spr, x * T + rnd.randint(8, 24), y * T + rnd.randint(16, 28), flat=True)
    # đá nhô trên mặt nước, dung nham
    R = g.realm
    fish = [(o["x"], o["y"]) for o in R.get("resourceNodes", ()) if o["kind"] == "fish"]
    if g.theme not in ("night",):
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if g.mat[y, x] == WATER and rnd.random() < .022 and not g.ring[y, x] and not any(abs(x - a) + abs(y - b) < 3 for a, b in fish) \
                        and all(g.mat[y + a, x + b] == WATER for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    s = rock(P, x * 7 + y, rnd.choice((16, 22, 30)), rnd.choice((12, 16, 20)), "cliff", "ground" if g.theme == "snow" else None,
                             moss=None if g.theme in ("volcano", "snow", "desert") else "leaf")
                    if g.theme == "underwater":
                        continue
                    put(s, x * T + 16, y * T + 26, flat=True, shadow=False)
    return items


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--theme", required=True, choices=list(THEMES))
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    im = Image.new("RGB", (640, 60), tuple(int(v) for v in THEMES[a.theme]["ground"][4]))
    x = 4
    for s in decor(a.theme):
        q = Image.fromarray(s.a, "RGBA")
        im.paste(q, (x, 50 - s.a.shape[0]), q)
        x += s.a.shape[1] + 6
    im.resize((1280, 120), Image.Resampling.NEAREST).save(a.out)
