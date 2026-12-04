"""Boreal Chevalier: hiệp sĩ băng. Phóng giáo, quét giáo, cưỡi ngựa băng rồi xuống ngựa. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Puppet, Source, Tex, Unit, app, closing, despeck, inpaint, keys, lerp_pose, mat, merge, mul, noise, recolor_fringe, w_wave

UID = "boreal_chevalier"
FROST = [(74, 148, 197), (115, 205, 238), (197, 246, 255)]

PARTS = [
    dict(name="foreL", poly=[(116, 98), (142, 100), (148, 110), (147, 128), (150, 142), (138, 149), (122, 146), (112, 122)], pivot=(132, 104), parent="upL", z=9, joint=8),
    dict(name="foreR", poly=[(176, 104), (184, 95), (198, 84), (206, 74), (222, 70), (232, 86), (222, 100), (206, 103), (198, 113), (182, 113)], pivot=(212, 82), parent="upR", z=9, joint=8),
    dict(name="spear", poly=[(44, 202), (80, 158), (92, 154), (120, 136), (142, 122), (184, 97), (188, 105), (142, 134), (122, 148), (104, 162), (94, 178), (80, 188), (56, 206)], pivot=(134, 133), parent="foreL", z=-9),
    dict(name="head", poly=[(139, 20), (150, 10), (162, 8), (172, 22), (173, 40), (170, 52), (160, 60), (148, 58), (142, 47), (138, 34)], pivot=(156, 58), parent="torso", z=6),
    dict(name="padL", poly=[(111, 72), (117, 57), (130, 46), (139, 50), (151, 70), (151, 79), (140, 80), (130, 86), (113, 92)], pivot=(136, 62), parent="torso", z=8),
    dict(name="upL", poly=[(117, 84), (146, 78), (149, 98), (143, 108), (119, 106), (120, 94)], pivot=(135, 74), parent="torso", z=7,
         patch=[(120, 104), (118, 82), (126, 66), (146, 66), (150, 84), (146, 106)]),
    dict(name="padR", poly=[(171, 42), (177, 32), (186, 25), (200, 32), (216, 44), (218, 62), (200, 64), (190, 62), (181, 69), (174, 64)], pivot=(194, 48), parent="torso", z=8),
    dict(name="upR", poly=[(190, 62), (218, 60), (220, 74), (208, 86), (194, 86)], pivot=(202, 58), parent="torso", z=7,
         patch=[(192, 84), (190, 56), (204, 46), (220, 58), (222, 76), (208, 88)]),
    dict(name="footL", poly=[(94, 205), (116, 200), (136, 202), (136, 224), (94, 224)], pivot=(123, 204), parent="shinL", z=2, joint=5, cap=True),
    dict(name="shinL", poly=[(112, 180), (124, 178), (138, 183), (138, 203), (114, 206)], pivot=(127, 181), parent="thighL", z=2, joint=7, cap=True),
    dict(name="thighL", poly=[(110, 152), (124, 143), (142, 148), (148, 178), (137, 185), (112, 181)], pivot=(134, 146), parent="body", z=1, joint=9, cap=True,
         patch=[(112, 180), (112, 152), (124, 140), (146, 138), (148, 178), (137, 184)]),
    dict(name="footR", poly=[(194, 206), (214, 200), (236, 206), (236, 222), (194, 222)], pivot=(207, 204), parent="shinR", z=2, joint=5, cap=True),
    dict(name="shinR", poly=[(192, 184), (206, 180), (218, 184), (218, 202), (194, 208)], pivot=(205, 183), parent="thighR", z=2, joint=7, cap=True),
    dict(name="thighR", poly=[(190, 162), (200, 152), (214, 160), (220, 180), (206, 188), (190, 186)], pivot=(198, 152), parent="body", z=1, joint=9, cap=True,
         patch=[(190, 184), (186, 150), (200, 140), (214, 152), (220, 182), (204, 188)]),
    dict(name="cape", poly=[(206, 106), (216, 114), (238, 178), (238, 196), (222, 192), (214, 150)], pivot=(206, 108), parent="torso", z=-2),
    dict(name="torso", poly=[(108, 20), (226, 20), (226, 104), (206, 116), (146, 118), (128, 112), (116, 90)], pivot=(172, 118), parent="body", z=4, joint=16, cap=True,
         patch=[(138, 50), (150, 42), (172, 38), (196, 42), (208, 66), (207, 112), (148, 117), (134, 92), (132, 66)]),
]
LIMBS = {
    "legL": ("thighL", "shinL", "footL", (122, 207)),
    "legR": ("thighR", "shinR", "footR", (208, 207)),
    "armL": ("upL", "foreL", None, (134, 133)),
    "armR": ("upR", "foreR", None, (187, 101)),
}
ST = {"ik": {"legL": (122, 207), "legR": (208, 207)}}


class Boreal(Unit):
    uid = UID
    foot = 219
    floor_cut = 4
    limbs = LIMBS

    def __init__(self):
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=[(139, 49, 90), (49, 74, 57)], accents=FROST)
        p = self.pal = self.src.pal
        self.dark = p.near((32, 16, 32))
        self.steel = p.ramp((32, 16, 32), (49, 41, 82), (98, 82, 98), (156, 148, 164), (172, 164, 205), (230, 222, 238))
        self.cloth = p.ramp((32, 16, 32), (49, 41, 82), (82, 49, 148), (106, 98, 148), (106, 98, 205))
        self.ice = p.ramp((49, 41, 82), (106, 98, 205), (172, 164, 205), (180, 197, 222), (230, 222, 238))
        self.fr3 = [p.near(c) for c in FROST]
        self.cold = [self.fr3[0], self.fr3[1], p.near((180, 197, 222)), p.near((230, 222, 238)), self.fr3[2]]
        self.snow = p.ramp((172, 164, 205), (180, 197, 222), (230, 222, 238))
        self.pup = Puppet(self.src.get(0, 0), PARTS, body_pivot=(172, 150), dark=self.dark, body_also=[(136, 96), (206, 96), (212, 130), (134, 130)],
                          first=("foreL", "foreR", "spear"), first_hull=[(138, 60), (206, 60), (214, 108), (218, 188), (192, 190), (172, 206), (150, 208), (132, 186), (114, 182), (116, 154), (137, 146), (138, 100)],
                          hull=[(138, 106), (207, 104), (214, 150), (216, 186), (192, 190), (172, 206), (150, 208), (132, 186), (120, 160), (136, 142)])
        # ngựa băng: lấy sprite ngựa chiến của kho, đổi sang dải băng
        hs = Source("units/animals/horse-battle.png", 192, bad=[(139, 16, 139), (156, 16, 148)])
        self.horse = {}
        lum = lambda c: (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255
        ramp = [self.dark, p.near((49, 41, 82)), p.near((106, 98, 148)), self.fr3[0], self.fr3[1], p.near((180, 197, 222)), p.near((230, 222, 238))]
        lut = np.zeros(256, np.uint8)
        for i, c in enumerate(hs.pal.rgb):
            if i:
                hot = c[0] > 110 and c[2] > 110 and c[1] < 40
                lut[i] = 0 if hot else ramp[min(6, int(lum(c) ** 0.72 * 8.2))]
        for key in ((1, 0), (1, 1), (1, 2), (1, 3), (1, 4), (2, 1), (2, 2), (2, 3), (3, 2), (3, 3)):
            a = lut[hs.get(*key)]
            a[178:] = 0
            q = np.zeros((256, 256), np.uint8)
            q[20:212, 32:224] = despeck(a, 30)
            self.horse[key] = Tex(q)
        # bóng băng khi lột xác: thép ngả xanh lạnh
        self.blue = p.lut(pairs=[(p.near((106, 98, 148)), self.fr3[0]), (p.near((156, 148, 164)), self.fr3[0]), (p.near((172, 164, 205)), self.fr3[1]), (p.near((180, 197, 222)), self.fr3[1]),
                                 (p.near((139, 106, 115)), p.near((106, 98, 205))), (p.near((205, 164, 172)), self.fr3[2]), (p.near((98, 82, 98)), p.near((82, 49, 148)))])

    # ---- cọ riêng
    def spear(self, f, grip, ang, tail=46, reach=112, cold=0.0, w=2.4):
        """Giáo dài: cán, khâu, lưỡi. grip = chỗ tay sau cầm, ang = hướng mũi (độ)."""
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        # mũi chạm mép ô thì tay trượt lên dọc cán (giáo tụt xuống), không để cụt mũi
        ends = [grip[k] + (ux, uy)[k] * (reach + 8 + 16 * cold) for k in (0, 1)]
        over = max([0.0] + [((4 - e) / -u) if e < 4 else ((e - 251) / u) if e > 251 and k == 0 else 0.0 for k, (e, u) in enumerate(zip(ends, (ux, uy))) if abs(u) > 0.05])
        if over:
            over = min(over, reach - 44)
            reach -= over
            room = [((250 - grip[k]) / -u if u < 0 else (grip[k] - 5) / u) for k, u in enumerate((ux, uy)) if abs(u) > 0.05]
            tail = min(tail + over * 0.8, max(tail, min(room) - 12))
        at = lambda d, n=0: (grip[0] + ux * d - uy * n, grip[1] + uy * d + ux * n)
        P.tube(f, [(*at(-tail), 1.4), (*at(0), w), (*at(reach - 34), w)], self.steel[1:], self.dark, tex="ring", n=90)
        if cold:
            P.tube(f, [(*at(reach - 60), w + 2), (*at(reach - 34), w + 3)], self.cold, self.dark, tex="ice")
        f.paint(f.poly([at(-tail - 9), at(-tail, 3.4), at(-tail + 5, 0), at(-tail, -3.4)]), self.steel[4])
        # lưỡi
        blade = [at(reach - 36, 2), at(reach - 30, 7.5 + 2 * cold), at(reach - 18, 5.4 + 2 * cold), at(reach + 8 + 16 * cold), at(reach - 18, -5.4 - 2 * cold), at(reach - 30, -7.5 - 2 * cold), at(reach - 36, -2)]
        m = f.poly(blade)
        n = (f.X - grip[0]) * -uy + (f.Y - grip[1]) * ux
        lit = n * (-uy * P.LX + ux * P.LY) > 0
        r = self.cold if cold else self.steel
        col = np.where(lit, r[-1], r[-2])
        col = np.where(np.abs(n) < 0.8, r[1], col)
        from battle2_foe_core import erode
        col = np.where(m & ~erode(m), self.dark, col)
        f.paint(m, col)
        for s in (1, -1):
            f.paint(f.poly([at(reach - 34, 2 * s), at(reach - 40, 9 * s), at(reach - 28, 4 * s)]), self.steel[3])

    def held(self, pose, hand, ang, lead=58, tail=46, reach=112, cold=0.0, two=True):
        """Tư thế cầm giáo hai tay: hand = tay sau (phải), tay trước cách `lead` dọc cán. -> (tư thế, hàm vẽ giáo)"""
        a = math.radians(ang)
        ik = {"armR": (hand[0], hand[1], 1)}
        if two:
            ik["armL"] = (hand[0] + math.cos(a) * lead, hand[1] + math.sin(a) * lead, 1)
        return merge(pose, {"ik": ik}), (lambda f, m: self.spear(f, hand, ang, tail, reach, cold))

    def shard_wall(self, f, x0, x1, h, k, seed=0, under=False, lean=0.0, n=8):
        for i in range(n):
            x = x0 + (x1 - x0) * (i + 0.5) / n + (float(noise(i, seed, 1)) - 0.5) * 8
            hh = h * (0.45 + 0.6 * float(noise(i, seed, 2))) * k
            if hh > 5:
                P.spike(f, (min(246, max(9, x)), self.foot + 2), (min(251, max(4, x + lean * hh + (float(noise(i, seed, 3)) - 0.5) * hh * 0.5)), max(4, self.foot - hh)), 3.5 + hh * 0.09, self.cold, self.fr3[0], seed + i, under)

    def flakes(self, f, n, cx, cy, rx, ry, seed=0):
        for j in range(n):
            x, y = cx + (float(noise(j, seed, 5)) - 0.5) * 2 * rx, cy + (float(noise(j, seed, 6)) - 0.5) * 2 * ry
            r = 1.2 + 2.2 * float(noise(j, seed, 7))
            P.star(f, x, y, r * 1.8, (self.fr3[1], self.fr3[2]), 0.34, rot=45 * (j % 2))

    def breath(self, f, m, k, i=0):
        """Hơi thở lạnh: vài cụm tròn nhỏ trôi ra trước miệng mũ."""
        x, y = app(m["head"], (150, 50))
        for j in range(6):
            d = 4 + j * 4.2 * k
            r = (1.2 + 0.5 * j) * k * (0.8 + 0.5 * float(noise(j, i, 3)))
            f.paint(f.ell(x - d, y + 1 + (float(noise(j, i, 4)) - 0.5) * (2 + j * 1.8) - j * 0.5, r, r * 0.85), self.snow[2 if j % 2 else 1])

    def go(self, p, sp=None, pre=None, post=None, **kw):
        fns = kw.pop("fns", None)
        if fns is None:
            ph = kw.pop("ph", 0.0)
            amp = kw.pop("flap", 3.0)
            fns = {"body": w_wave(amp, 0.045, ph, 146, 214), "cape": w_wave(amp * 1.8, 0.06, ph + 0.8, 120, 190)}
        inter = list(kw.pop("inter", []))
        if sp:
            inter.append((8.5, sp))
        wind = kw.pop("wind", None)
        ph, amp = kw.pop("ph2", 0.0), 4.0

        def pre2(f, m):
            if pre:
                pre(f, m)
            c = p.get("cape", 0)
            self.cape(f, m, (c if not isinstance(c, dict) else c.get("r", 0)) if wind is None else wind)
        return self.shot(p, pre=pre2, post=post, fns=fns, inter=inter, hide=("spear", "cape", *kw.pop("hide", ())), **kw)

    def cape(self, f, m, w):
        """Áo choàng vẽ bằng nếp vải; w = độ gió (độ, âm thì bay ra sau bên phải)."""
        a, b = app(m["torso"], (150, 52)), app(m["torso"], (206, 56))
        base = math.atan2(m["torso"][1, 0], m["torso"][0, 0])
        an = math.radians(78 + w * 1.25) + base * 0.3
        L = 130
        hx, hy = math.cos(an) * L, math.sin(an) * L
        ha, hb = (min(228, a[0] + hx * 0.92 + 6), min(208, a[1] + hy)), (min(246, b[0] + hx * 0.96 + 8), min(204, b[1] + hy * 0.96))
        P.drape(f, a, b, ha, hb, self.cloth[:4], self.dark, n=12, bend=(8 - w * 0.25, 4 + abs(w) * 0.35), ragged=24, ph=w * 0.16, flap=6, seed=3, under=True)

    # ---- hàng
    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            lx, ly = 120 + 17 * math.cos(t), 207 - 15 * max(0, math.sin(t))
            rx, ry = 206 + 17 * math.cos(t + math.pi), 207 - 15 * max(0, math.sin(t + math.pi))
            p = {"body": {"dy": 3 * abs(math.cos(t)), "dx": -6 - 2 * math.sin(t), "r": 1.5 * math.sin(t)}, "torso": -5 + 3 * math.sin(t), "head": 3 - 3 * math.sin(t + 0.6), "cape": -8 + 8 * math.sin(t + 1),
                 "ik": {"legL": (lx, ly, 1, -16 * max(0, math.sin(t))), "legR": (rx, ry, 1, -16 * max(0, math.sin(t + math.pi)))}}
            p, sp = self.held(p, (180 + 6 * math.sin(t), 103 + 3 * abs(math.cos(t))), 150 + 4 * math.sin(t))
            out.append(self.go(p, sp, ph=t, flap=5, post=(lambda f, m, x=(lx if i == 0 else rx): P.dust(f, x, 220, 24, 8, self.snow, 2, 6, under=True, floor=222)) if i in (0, 3) else None))
        return out

    def ride(self, key, i, p, spear, dx=0.0, dy=0.0, rot=0.0, scale=1.24, seat=(150, 84), post=None, pre=None, rs=0.74):
        """Cưỡi ngựa băng: ngựa dưới, nửa thân trên kỵ sĩ (thu nhỏ theo ngựa) ngồi yên. spear = (tay sau, góc, cách tay trước)."""
        hm = mul(mat(dx=dx, dy=dy + 219 - 182), mat(r=rot, sx=scale, sy=scale, ox=128, oy=182))
        sx, sy = app(hm, seat)
        hx, hy, ang, lead = spear
        q = merge({"body": {"dx": sx - 172, "dy": sy - 150, "r": rot * 0.4, "s": rs}, "thighR": {"dx": -20, "dy": -10, "r": 34}, "shinR": {"r": -42}, "footR": {"r": 20}}, p)
        hand = (sx + hx, sy + hy)
        q, _ = self.held(q, hand, ang, lead=lead, two=lead > 0)
        sp = lambda f, m: self.spear(f, hand, ang, 46, 100, 0.8, 2.0)

        def pre2(f, m):
            if pre:
                pre(f, m)
            keep = f.world
            f.world = hm
            f.draw(self.horse[key])
            f.world = keep
            c = p.get("cape", 0)
            a, b = app(m["torso"], (156, 54)), app(m["torso"], (204, 58))
            P.drape(f, a, b, (a[0] + 62 + c, a[1] + 62), (b[0] + 70 + c, b[1] + 40), self.cloth[:4], self.dark, n=8, bend=(12, -6), ragged=10, ph=i * 1.1, flap=4, seed=3)

        fns = {"body": lambda x, y: (x, np.where(y > 172 + 4 * np.sin(x * 0.4), 1e6, y))}
        return self.shot(q, pre=pre2, post=post, fns=fns, hide=("spear", "cape", "thighL", "footL", "shinL"), inter=[(8.5, sp)], z={"thighR": 3, "shinR": 3, "footR": 3, "body": 0.5})

    def row_dash(self):
        """Gọi ngựa băng, kẹp giáo lao thẳng."""
        out = []
        seq = [((2, 1), 4, 4, 0, 4, 0), ((1, 0), 2, 4, 0, -6, 1), ((1, 1), 0, 0, 0, -14, 2), ((1, 2), -4, -4, 0, -20, 3), ((1, 3), -6, -2, 3, -22, 4), ((1, 4), -2, 0, 0, -10, 5)]
        sp = [(20, -40, 160, 30), (18, -38, 168, 30), (14, -40, 176, 32), (10, -42, 179, 32), (10, -42, 180, 32), (16, -40, 172, 30)]
        for (key, dx, dy, rot, lean, i) in seq:
            def post(f, m, i=i):
                if i == 0:
                    self.flakes(f, 16, 128, 130, 110, 90, 3)
                if i >= 2:
                    P.dust(f, 180, 221, 64, 15, self.snow, i, 10, under=True, floor=222)
                    self.shard_wall(f, 176, 250, 34, 1, i, under=True, lean=0.5, n=7)
            out.append(self.ride(key, i, {"torso": lean, "head": -lean * 0.7, "cape": 6 * (i % 2)}, sp[i], dx, dy, rot, post=post))
        return out

    def row_leap(self):
        out = []
        data = [({"body": {"dy": 26}, "torso": -18, "head": 4, "ik": {"legL": (112, 207), "legR": (214, 207)}}, (186, 138), 160),
                ({"body": {"dy": -8, "dx": -2}, "torso": 4, "head": -8, "ik": {"legL": (136, 206, 1, 34), "legR": (200, 208, 1, 40)}}, (198, 76), 222),
                ({"body": {"dy": -8, "dx": -4, "r": -6}, "torso": 8, "head": -10, "ik": {"legL": (116, 180, 1, 20), "legR": (204, 186, 1, 34)}}, (206, 56), 226),
                ({"body": {"dy": -4, "dx": -8, "r": -10}, "torso": -8, "head": -4, "ik": {"legL": (110, 178, 1, 10), "legR": (214, 180, 1, 40)}}, (200, 60), 150),
                ({"body": {"dy": 4, "dx": -10, "r": -8}, "torso": -30, "head": 8, "ik": {"legL": (118, 190, 1, 10), "legR": (222, 190, 1, 40)}}, (176, 96), 116),
                ({"body": {"dy": 34, "dx": -6}, "torso": -36, "head": 16, "ik": {"legL": (100, 207), "legR": (222, 207)}}, (150, 138), 112)]
        for i, (p, hand, ang) in enumerate(data):
            p, sp = self.held(p, hand, ang, lead=46, reach=104, cold=0.6 if i > 1 else 0)
            def pre(f, m, i=i):
                if i == 5:
                    self.shard_wall(f, 20, 220, 70, 1, 3, n=13)
            def post(f, m, i=i):
                if i == 1:
                    P.dust(f, 168, 221, 60, 12, self.snow, 4, 10, under=True, floor=222)
                if i == 5:
                    self.shard_wall(f, 40, 160, 34, 1, 8, n=8)
                    P.dust(f, 120, 222, 100, 15, self.snow, 4, 12, under=True, floor=222)
                if i in (2, 3, 4):
                    self.flakes(f, 8, 150, 120, 90, 80, i)
            out.append(self.go({**p}, sp, pre=pre, post=post, ph=i, flap=7))
        return out

    def row_slam(self):
        """Dựng giáo cao rồi nện chuôi, băng trồi quanh người."""
        data = [({"body": {"dy": 8}, "torso": 4, "head": -2}, (186, 104), 244), ({"body": {"dy": 12}, "torso": 8, "head": -8}, (196, 92), 258), ({"body": {"dy": 14}, "torso": 10, "head": -10}, (198, 84), 264),
                ({"body": {"dy": 16, "dx": -2}, "torso": -8, "head": 6}, (158, 112), 272), ({"body": {"dy": 30, "dx": -4}, "torso": -16, "head": 14}, (148, 146), 272), ({"body": {"dy": 27, "dx": -4}, "torso": -12, "head": 8}, (148, 142), 272)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (112, 207), "legR": (214, 207)}})
            p, sp = self.held(p, hand, ang, lead=34, tail=(60, 60, 60, 70, 72, 72)[i], reach=(86, 76, 70, 92, 112, 108)[i], cold=(0, 0.3, 0.6, 0.6, 1, 1)[i])
            def pre(f, m, i=i):
                if i >= 4:
                    self.shard_wall(f, 8, 248, 92 if i == 4 else 108, 1, 5, n=15)
            def post(f, m, i=i):
                if i in (1, 2):
                    self.flakes(f, 6 + 5 * i, 172, 60, 70, 50, i)
                if i >= 4:
                    P.ring(f, 146, 219, 104, 13, 4, (self.fr3[1], self.fr3[2]), under=True)
                    self.shard_wall(f, 30, 230, 30, 1, 9 + i, n=12)
                    P.star(f, 146, 214, 24 if i == 4 else 15, (self.fr3[1], self.fr3[2]))
            out.append(self.go(p, sp, pre=pre, post=post, ph=i, flap=4 + 2 * (i > 2)))
        return out

    def row_roar(self):
        data = [({"body": {"dy": 8}, "torso": -10, "head": 12}, (176, 116), 152), ({"body": {"dy": 0}, "torso": 4, "head": -10}, (206, 84), 250), ({"body": {"dy": -2}, "torso": 9, "head": -18}, (214, 70), 262),
                ({"body": {"dy": 0}, "torso": 10, "head": -20}, (215, 72), 264), ({"body": {"dy": -1}, "torso": 9, "head": -17}, (214, 70), 261), ({"body": {"dy": 4}, "torso": 2, "head": -4}, (206, 92), 250)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            arm = [(120, 150, 1), (98, 104, -1), (88, 92, -1), (86, 90, -1), (89, 94, -1), (104, 120, -1)][i]
            p = merge(p, {"ik": {"legL": (112, 207), "legR": (216, 207), "armL": arm}})
            p, sp = self.held(p, hand, ang, tail=70, reach=92 if i else 108, two=i == 0)
            def pre(f, m, i=i):
                if i in (2, 3, 4):
                    P.aura(f, self.cold, 1)
            def post(f, m, i=i):
                if i in (2, 3, 4):
                    x, y = app(m["head"], (150, 50))
                    for j in range(3):
                        P.crescent(f, x, y, 24 + 14 * j + 4 * (i - 2), 150 - j * 3, 222 + j * 3, 5 - j, self.cold, taper=0.5)
                    self.flakes(f, 12, 160, 110, 100, 100, i)
                    P.dust(f, 168, 222, 90, 14, self.snow, i, 12, under=True, floor=222)
                    self.breath(f, m, 1.0, i)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i * 1.3, flap=8 if i in (2, 3, 4) else 4))
        return out

    def row_windup_a(self):
        """Lấy đà phóng giáo: kéo giáo ra sau vai."""
        data = [({"body": {"dy": 2}, "torso": 0}, (190, 94), 168, (124, 120)), ({"body": {"dy": 8, "dx": 4}, "torso": 10, "head": -6}, (210, 74), 178, (100, 100)), ({"body": {"dy": 14, "dx": 10}, "torso": 18, "head": -10}, (222, 58), 182, (90, 84)),
                ({"body": {"dy": 18, "dx": 12}, "torso": 22, "head": -13}, (226, 54), 184, (88, 78)), ({"body": {"dy": 20, "dx": 13}, "torso": 24, "head": -14}, (228, 53), 184, (86, 76)), ({"body": {"dy": 19, "dx": 14}, "torso": 25, "head": -15}, (230, 52), 185, (84, 74))]
        out = []
        for i, (p, hand, ang, la) in enumerate(data):
            p = merge(p, {"ik": {"legL": (104 - 2 * i, 207), "legR": (216, 207), "armL": (*la, -1)}, "cape": -4 * i})
            p, sp = self.held(p, hand, ang, tail=34, reach=118, cold=i / 5, two=False)
            def post(f, m, i=i, hand=hand, ang=ang):
                if i >= 2:
                    a = math.radians(ang)
                    x, y = hand[0] + math.cos(a) * 112, hand[1] + math.sin(a) * 112
                    for j in range(3 + i):
                        b = j * 1.3 + i * 0.6
                        r = 22 - 2 * (i % 3) + 6 * float(noise(j, i, 4))
                        P.star(f, x + math.cos(b) * r, y + math.sin(b) * r, 4 + j % 3, (self.fr3[1], self.fr3[2]))
                    self.breath(f, m, 0.6 + 0.1 * i, i)
            out.append(self.go(p, sp, post=post, ph=i, flap=3 + i * 0.5))
        return out

    def row_swing_a(self):
        """Phóng giáo."""
        data = [({"body": {"dy": 16, "dx": 8}, "torso": 14, "head": -8}, (214, 60), 182, (92, 92), 1), ({"body": {"dy": 14, "dx": -4}, "torso": -10, "head": 2}, (128, 66), 176, (112, 130), 1),
                ({"body": {"dy": 22, "dx": -12}, "torso": -30, "head": 12}, (72, 104), 168, (130, 150), 2), ({"body": {"dy": 26, "dx": -14}, "torso": -36, "head": 16}, (62, 124), 168, (140, 160), 0),
                ({"body": {"dy": 22, "dx": -12}, "torso": -30, "head": 12}, (70, 130), 168, (138, 156), 0), ({"body": {"dy": 10, "dx": -4}, "torso": -12, "head": 4}, (128, 132), 160, (126, 144), 3)]
        out = []
        for i, (p, hand, ang, la, st) in enumerate(data):
            p = merge(p, {"ik": {"legL": (96, 207), "legR": (222, 207), "armL": (*la, 1), "armR": (*hand, 1)}, "cape": -10 - 8 * (i in (1, 2, 3))})
            sp = None
            if st == 1:
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 34, 110, 1.0)
            elif st == 2:                                # giáo vừa rời tay, kéo theo vệt băng
                def sp(f, m):
                    P.crescent(f, 150, 190, 138, 250, 222, 10, self.cold)
                    self.spear(f, (64, 96), 168, 20, 62, 1.0)
                    for j in range(5):
                        P.spike(f, (110 + j * 14, 92 - j * 3), (84 + j * 14, 97 - j * 3 + (j % 2) * 6), 3, self.cold, 0, j)
            elif st == 3:                                # giáo băng mới đông lại trong tay
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 40, 96, 1.0)
            def post(f, m, i=i, hand=hand):
                if i in (2, 3):
                    x, y = hand
                    self.flakes(f, 8, x - 20, y, 40, 26, i)
                    P.dust(f, 200, 222, 46, 12, self.snow, i, 8, under=True, floor=222)
                if i == 4:
                    for j in range(5):
                        P.star(f, 60 - j * 5, 128 + (j % 2) * 10 - 5, 6, (self.fr3[1], self.fr3[2]))
                if i == 5:
                    self.flakes(f, 8, 90, 144, 56, 24, 3)
            out.append(self.go(p, sp, post=post, ph=i * 1.2, flap=6))
        return out

    def row_windup_b(self):
        """Xoay người lấy đà quét: giáo vòng ra sau lưng."""
        data = [({"body": {"dy": 4}, "torso": 4}, (186, 104), 140), ({"body": {"dy": 12, "dx": 4}, "torso": 12, "head": -6}, (176, 106), 96), ({"body": {"dy": 18, "dx": 8}, "torso": 18, "head": -10}, (160, 112), 48),
                ({"body": {"dy": 22, "dx": 10}, "torso": 22, "head": -14}, (150, 116), 22), ({"body": {"dy": 25, "dx": 11}, "torso": 25, "head": -16}, (144, 118), 12), ({"body": {"dy": 24, "dx": 12}, "torso": 26, "head": -17}, (143, 117), 8)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (100, 207), "legR": (216, 207)}, "cape": 6 * i, "padL": -4 * i})
            lead = (54, 40, 40, 44, 48, 48)[i]
            p, sp = self.held(p, hand, ang, lead=lead, tail=40, reach=100, cold=i / 6)
            if i >= 2:                                   # giáo nằm sau lưng: tay phải đẩy, tay trái kéo
                a = math.radians(ang)
                p = merge(p, {"ik": {"armL": (hand[0], hand[1], 1), "armR": (hand[0] + math.cos(a) * 46, hand[1] + math.sin(a) * 46, 1)}})
            def post(f, m, i=i, hand=hand, ang=ang):
                if i >= 3:
                    a = math.radians(ang)
                    x, y = hand[0] + math.cos(a) * 96, hand[1] + math.sin(a) * 96
                    self.flakes(f, 7, min(x, 236), y, 18, 24, i)
                    self.breath(f, m, 0.8, i)
            out.append(self.go(p, sp, post=post, ph=-i, flap=3 + i * 0.5))
        return out

    def row_swing_b(self):
        """Quét giáo sát đất từ phải qua trái."""
        data = [({"body": {"dy": 24, "dx": 8}, "torso": 16, "head": -8}, (160, 126), 30), ({"body": {"dy": 26, "dx": 2}, "torso": -2, "head": 0}, (164, 138), 76), ({"body": {"dy": 28, "dx": -6}, "torso": -20, "head": 8}, (146, 142), 124),
                ({"body": {"dy": 28, "dx": -10}, "torso": -28, "head": 12}, (136, 132), 168), ({"body": {"dy": 22, "dx": -8}, "torso": -22, "head": 8}, (140, 110), 200), ({"body": {"dy": 10, "dx": -2}, "torso": -8, "head": 2}, (166, 104), 168)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (94, 207), "legR": (222, 207)}, "cape": -8 * i})
            p, sp = self.held(p, hand, ang, lead=42, tail=40, reach=(88, 84, 96, 108, 96, 100)[i], cold=1 if 0 < i < 5 else 0.4)
            def pre(f, m, i=i):
                if i in (1, 2, 3):
                    a0, a1 = [(10, 80), (30, 128), (70, 172)][i - 1]
                    P.crescent(f, 150, 132, 118, a0, a1, 26, self.cold, squash=0.74)
                if i in (3, 4):
                    self.shard_wall(f, 20, 220, 46 if i == 3 else 60, 1, 4, n=12, under=True, lean=-0.2)
            def post(f, m, i=i):
                if i in (2, 3, 4):
                    self.shard_wall(f, 26, 190, 20, 1, i, n=9)
                    P.dust(f, (150, 90, 60)[i - 2], 222, 70, 13, self.snow, i, 10, under=True, floor=222)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i * 1.4, flap=8))
        return out

    def row_special_a(self):
        """Mưa thương: nâng giáo, các ngọn thương băng kết thành vòng sau lưng."""
        data = [({"body": {"dy": 6}, "torso": -4, "head": 4}, (182, 110), 160), ({"body": {"dy": 2}, "torso": 2, "head": -4}, (196, 84), 230), ({"body": {"dy": 2}, "torso": 6, "head": -10}, (200, 62), 256),
                ({"body": {"dy": 2}, "torso": 7, "head": -12}, (200, 56), 262), ({"body": {"dy": 2}, "torso": 8, "head": -13}, (200, 54), 264), ({"body": {"dy": 2}, "torso": 8, "head": -14}, (200, 53), 266)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (112, 207), "legR": (214, 207), "armL": [(124, 130, 1), (110, 120, -1), (96, 100, -1), (90, 88, -1), (88, 84, -1), (86, 82, -1)][i]}})
            p, sp = self.held(p, hand, ang, tail=66, reach=78 if i else 104, cold=i / 5, two=False)
            def pre(f, m, i=i):
                n = (0, 3, 5, 7, 9, 9)[i]
                for j in range(n):                       # quạt thương băng
                    a = math.radians(196 + j * (148 / max(1, n - 1)) if n > 1 else 270)
                    r0, r1 = 62, 62 + (30, 44, 56, 62, 66, 70)[i] * (1 - 0.34 * abs(math.sin(a)))
                    cx, cy = 150, 116
                    P.spike(f, (cx + math.cos(a) * r0, cy + math.sin(a) * r0 * 0.9), (min(250, max(6, cx + math.cos(a) * r1)), max(5, cy + math.sin(a) * r1 * 0.9)), 5.5, self.cold, self.fr3[0], j)
                if i >= 3:
                    P.gear(f, 160, 112, 60, 5, self.cold, 0, rot=i * 14, ticks=12)
            def post(f, m, i=i):
                if i >= 2:
                    self.flakes(f, 4 + 2 * i, 160, 80, 96, 70, i)
                    P.dust(f, 166, 222, 70, 9, self.snow, i, 9, under=True, floor=222)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i, flap=3 + i))
        return out

    def row_special_a2(self):
        """Hạ giáo: cả quạt thương bổ xuống."""
        data = [({"body": {"dy": 0}, "torso": 9, "head": -14}, (204, 54), 262), ({"body": {"dy": 8, "dx": -2}, "torso": -4, "head": -2}, (184, 70), 214), ({"body": {"dy": 18, "dx": -8}, "torso": -22, "head": 8}, (150, 104), 172),
                ({"body": {"dy": 20, "dx": -8}, "torso": -25, "head": 10}, (146, 108), 170), ({"body": {"dy": 16, "dx": -6}, "torso": -18, "head": 8}, (152, 110), 168), ({"body": {"dy": 8, "dx": -2}, "torso": -8, "head": 4}, (172, 106), 160)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (98, 207), "legR": (220, 207)}})
            p, sp = self.held(p, hand, ang, lead=46, reach=98, cold=1, two=i > 0)
            if i == 0:
                p = merge(p, {"ik": {"armL": (84, 84, -1)}})
            def pre(f, m, i=i):
                k = (0, 0.3, 0.65, 1, 1, 1)[i]
                for j in range(9):
                    a = math.radians(196 + j * 18.5)
                    x, y = 160 + math.cos(a) * 86, 132 + math.sin(a) * 82
                    tx, ty = 14 + j * 19, 214 - (j % 2) * 8
                    if i >= 4:
                        P.spike(f, (tx, 221), (tx + 16, 221 - (44 - 12 * (i - 4))), 5, self.cold, self.fr3[0], j)
                        continue
                    bx, by = x + (tx - x) * k, y + (ty - y) * k
                    dx, dy = tx - x, ty - y
                    L = math.hypot(dx, dy) or 1
                    P.spike(f, (bx - dx / L * 46, by - dy / L * 46), (bx, by), 5.5, self.cold, self.fr3[0], j)
            def post(f, m, i=i):
                if i in (3, 4):
                    P.dust(f, 80, 222, 84, 16, self.snow, i, 12, under=True, floor=222)
                    P.debris(f, 84, 206, 12, 78, 0.9, self.cold, self.fr3[0], i, 1.6, 4)
                    self.shard_wall(f, 10, 170, 24, 1, i, n=10)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i, flap=7))
        return out

    def row_special_b(self):
        """Dựng thành băng: cắm giáo, quỳ một gối."""
        data = [({"body": {"dy": 4}, "torso": 2}, (180, 92), 92, 0), ({"body": {"dy": 16}, "torso": -6, "head": 6}, (148, 112), 92, 0.2), ({"body": {"dy": 34, "dx": -4}, "torso": -14, "head": 12}, (132, 130), 92, 0.5),
                ({"body": {"dy": 42, "dx": -4}, "torso": -18, "head": 16}, (128, 136), 92, 0.7), ({"body": {"dy": 43, "dx": -4}, "torso": -19, "head": 18}, (128, 137), 92, 0.9), ({"body": {"dy": 42, "dx": -4}, "torso": -17, "head": 15}, (128, 136), 92, 1.0)]
        out = []
        for i, (p, hand, ang, k) in enumerate(data):
            p = merge(p, {"ik": {"legL": (104, 207), "legR": (224, 207, 1, 20 if i > 1 else 0), "armL": (hand[0] - 4, hand[1] + 22, 1), "armR": (hand[0] + 2, hand[1], 1)}})
            sp = lambda f, m, h=hand, a=ang, k=k: self.spear(f, h, a, 88, 92, k)
            def pre(f, m, i=i, k=k):
                if i >= 2:
                    self.shard_wall(f, 60, 250, 150, k, 5, n=9)
            def post(f, m, i=i, k=k):
                if i >= 2:
                    P.ring(f, 130, 219, 60 + 50 * k, 8 + 5 * k, 3, (self.fr3[1], self.fr3[2]), under=True)
                    self.shard_wall(f, 14, 112, 60, k, 2, n=6, lean=-0.1)
                    P.dust(f, 130, 222, 100, 9, self.snow, i, 11, under=True, floor=222)
                    self.breath(f, m, k, i)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i, flap=3))
        return out

    def row_special_b2(self):
        data = [({"body": {"dy": 43, "dx": -4}, "torso": -20, "head": 18}, 1.0), ({"body": {"dy": 36, "dx": -4}, "torso": -10, "head": 6}, 1.1), ({"body": {"dy": 30, "dx": -2}, "torso": 0, "head": -8}, 1.2),
                ({"body": {"dy": 28, "dx": 0}, "torso": 2, "head": -10}, 0.9), ({"body": {"dy": 30, "dx": 0}, "torso": -2, "head": -4}, 0.55), ({"body": {"dy": 34, "dx": -2}, "torso": -8, "head": 4}, 0.25)]
        out = []
        for i, (p, k) in enumerate(data):
            hand = (128, 134 - (43 - p["body"]["dy"]) * 0.9)
            p = merge(p, {"ik": {"legL": (102, 207), "legR": (224, 207, 1, 14), "armL": (hand[0] - 4, hand[1] + 22, 1), "armR": (hand[0] + 2, hand[1], 1)}})
            sp = lambda f, m, h=hand: self.spear(f, h, 92, 88, 94, 1.0)
            def pre(f, m, i=i, k=k):
                if i < 3:
                    self.shard_wall(f, 6, 252, 176, min(1.0, k), 5 + (i == 2), n=12)
                else:                                    # thành băng vỡ tung ra ngoài
                    for j in range(13):
                        a = math.radians(188 + j * 13.4)
                        r = 70 + 22 * (i - 3) + 20 * float(noise(j, 2, 3))
                        x, y = 130 + math.cos(a) * r, 160 + math.sin(a) * r * 0.9
                        P.spike(f, (x, y), (x + math.cos(a) * 34 * k, y + math.sin(a) * 34 * k), 7 * k + 1, self.cold, self.fr3[0], j)
            def post(f, m, i=i, k=k):
                if i in (1, 2, 3):
                    P.ring(f, 130, 219, 70 + 18 * i, 11 + 2 * i, 4, (self.fr3[1], self.fr3[2]), under=True)
                    P.star(f, 127, 60 + 10 * i, 10 + 6 * i, (self.fr3[1], self.fr3[2]))
                if i < 3:
                    self.shard_wall(f, 10, 250, 46, min(1, k), 8 + i, n=14)
                else:
                    P.debris(f, 130, 200, 12, 110, 1.0, self.cold, self.fr3[0], i, 1.6, 4)
                P.dust(f, 130, 222, 112, 13, self.snow, i, 12, under=True, floor=222)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i, flap=4))
        return out

    def row_guard(self):
        data = [({"body": {"dy": 4}, "torso": 0}, (190, 92), 140), ({"body": {"dy": 12, "dx": 4}, "torso": 4, "head": 6}, (166, 130), 246), ({"body": {"dy": 16, "dx": 6}, "torso": 6, "head": 8}, (150, 136), 256),
                ({"body": {"dy": 20, "dx": 11}, "torso": 12, "head": 10}, (158, 138), 252), ({"body": {"dy": 15, "dx": 5}, "torso": 4, "head": 6}, (148, 134), 258), ({"body": {"dy": 17, "dx": 8}, "torso": 9, "head": 9}, (152, 137), 255)]
        out = []
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (106, 207), "legR": (218, 207)}})
            p, sp = self.held(p, hand, ang, lead=48, tail=52, reach=110)
            def post(f, m, i=i):
                if i >= 2:                               # khiên băng sáu cạnh trước mặt
                    k = (0.7, 1, 0.92, 1)[i - 2]
                    cx, cy = 104, 128
                    pts = [(cx + math.cos(math.radians(a)) * 34 * k, cy + math.sin(math.radians(a)) * 62 * k) for a in range(-90, 270, 60)]
                    mk = f.poly(pts)
                    from battle2_foe_core import erode
                    edge = mk & ~erode(mk, 3)
                    f.paint(edge, self.fr3[1])
                    f.paint(mk & ~erode(mk, 1), self.fr3[2])
                    for a in range(6):
                        P.crack(f, [(cx, cy), pts[a]], 0.8, self.fr3[2 if a % 2 else 1])
                    dth = mk & ~edge & ((np.floor(f.X) + np.floor(f.Y)) % 3 == 0)
                    f.paint(dth, self.fr3[0 if i != 3 else 2])
                if i in (3, 5):
                    P.star(f, 90, 120, 22, (self.fr3[1], self.fr3[2]))
                    P.debris(f, 92, 126, 7, 44, 1.0, self.cold, self.fr3[0], i, 1.4, 3)
            out.append(self.go(p, sp, post=post, ph=i, flap=3))
        return out

    def row_grab(self):
        """Vươn tay trái, bàn tay băng khổng lồ khép lại."""
        data = [({"body": {"dy": 6, "dx": 8}, "torso": 12, "head": -4}, (140, 130), 0), ({"body": {"dy": 10, "dx": 0}, "torso": -10, "head": 2}, (88, 112), 0.6), ({"body": {"dy": 18, "dx": 2}, "torso": -24, "head": 8}, (74, 118), 1),
                ({"body": {"dy": 14, "dx": 6}, "torso": -12, "head": 4}, (84, 110), 1), ({"body": {"dy": 8, "dx": 8}, "torso": 2, "head": -6}, (88, 86), 1), ({"body": {"dy": 8, "dx": 10}, "torso": 4, "head": -8}, (88, 80), 1)]
        out = []
        for i, (p, la, k) in enumerate(data):
            p = merge(p, {"ik": {"legL": (100, 207), "legR": (220, 207), "armL": (*la, -1)}})
            p, sp = self.held(p, (212, 112), 52 + 4 * i, tail=74, reach=86, two=False)
            def post(f, m, i=i, k=k):
                x, y = app(m["foreL"], (134, 138))
                if k:
                    cl = (0, 0.1, 0.35, 0.9, 1, 1.1)[i]   # độ khép
                    for j in range(5):
                        s = (j - 2) / 2
                        b = math.pi + s * 0.95
                        p1 = (x + math.cos(b) * 24 * k, y + math.sin(b) * 26 * k)
                        c = math.pi + s * (0.95 - 1.0 * cl)
                        p2 = (p1[0] + math.cos(c) * 22 * k, p1[1] + math.sin(c) * 22 * k)
                        e = math.pi - s * 1.6 * cl
                        p3 = (p2[0] + math.cos(e) * 16 * k, p2[1] + math.sin(e) * 16 * k)
                        P.tube(f, [(x - 4, y + s * 6, 6), (*p1, 5.4), (*p2, 4.4), (*p3, 0.8)], self.cold, self.fr3[0], tex="ice", seed=j, under=abs(s) > 0.6)
                    self.flakes(f, 8, x - 30, y, 34, 34, i)
                if i in (4, 5):
                    self.breath(f, m, 0.9, i)
            out.append(self.go(p, sp, post=post, ph=i, flap=4))
        return out

    def row_stagger(self):
        data = [({"body": {"dy": 4, "dx": 8, "r": 3}, "torso": 14, "head": 14}, (100, 86), (214, 92), 118), ({"body": {"dy": 8, "dx": 16, "r": 6}, "torso": 22, "head": 20}, (102, 64), (228, 96), 80), ({"body": {"dy": 14, "dx": 12}, "torso": 12, "head": 14}, (110, 120), (220, 120), 74),
                ({"body": {"dy": 36, "dx": 4}, "torso": -10, "head": 18}, (112, 164), (190, 150), 100), ({"body": {"dy": 44, "dx": 2}, "torso": -18, "head": 24}, (116, 178), (186, 158), 98), ({"body": {"dy": 42, "dx": 2}, "torso": -14, "head": 20}, (116, 174), (186, 155), 97)]
        out = []
        for i, (p, la, ra, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (116 - 4 * (i > 2), 207 if i != 1 else 198, 1, 20 if i == 1 else 0), "legR": (224, 207, 1, 24 if i > 2 else 0), "armL": (*la, -1 if i < 3 else 1), "armR": (*ra, 1)}})
            sp = lambda f, m, h=ra, a=ang, i=i: self.spear(f, h, a, 80 if i > 2 else 50, 74 if i > 2 else 96)
            def post(f, m, i=i):
                P.veins(f, m["torso"], [[(160, 70), (168, 84), (160, 100)], [(168, 84), (182, 92)]], 1.2, self.fr3[2], self.fr3[2])
                P.veins(f, m["padR"], [[(182, 40), (192, 52), (204, 56)]], 1.2, self.dark)
                if i < 3:
                    P.debris(f, 160, 80, 10, 60 + 26 * i, 0.9, self.cold if i % 2 else self.steel, self.dark, 7, 1.6, 4)
                if i == 0:
                    P.star(f, 132, 84, 24, (self.fr3[1], self.fr3[2]))
                if i > 3:
                    self.breath(f, m, 0.9, i)
            out.append(self.go(p, sp, post=post, ph=i, flap=6 if i < 3 else 2))
        return out

    def row_get_up(self):
        out = []
        shift = {(5, 1): 71, (5, 0): 70}
        for i, (key, sy) in enumerate((((5, 1), 0.96), ((5, 0), 1.06))):
            f = self.fr()
            f.world = mat(dy=shift[key], sy=sy, kx=-0.06 * i, ox=128, oy=149)
            f.draw(self.src.tex(*key), fn=w_wave(2, 0.07, i, 80, 148, "y"))
            P.dust(f, 140, 222, 90, 6, self.snow, i, 10, under=True, floor=221)
            out.append(self.done(f))
        data = [({"body": {"dy": 46, "dx": -6}, "torso": -26, "head": 18}, (122, 150), 92), ({"body": {"dy": 36, "dx": -4}, "torso": -18, "head": 8}, (126, 132), 92), ({"body": {"dy": 18, "dx": -2}, "torso": -8, "head": 2}, (140, 116), 98), ({"body": {"dy": 2}, "torso": 4, "head": -6}, (176, 96), 150)]
        for i, (p, hand, ang) in enumerate(data):
            p = merge(p, {"ik": {"legL": (108, 207), "legR": (222 - 3 * i, 207, 1, 22 if i < 2 else 0)}})
            if i < 3:
                p = merge(p, {"ik": {"armL": (hand[0] - 2, hand[1] + 24, 1), "armR": (*hand, 1)}})
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 84, 88)
            else:
                p, sp = self.held(p, hand, ang)
            out.append(self.go(p, sp, ph=i * 1.5, flap=3 + i, post=(lambda f, m: self.breath(f, m, 1.0, 2)) if i == 3 else None))
        return out

    def row_transform(self):
        """Ngựa băng chồm lên, hiệp sĩ nhảy xuống, ngựa vỡ thành mảnh băng."""
        out = []
        for i, (key, lean, hx, hy, ang) in enumerate((((2, 1), 6, 26, -52, 214), ((2, 2), 12, 34, -58, 232))):
            out.append(self.ride(key, i, {"torso": lean, "head": -lean, "cape": 4 * i}, (hx, hy, ang, 0), 4 + 4 * i, 2, 0, seat=(150, 86 - 2 * i), post=lambda f, m, i=i: self.flakes(f, 12, 128, 120, 110, 90, i)))
        # nhảy khỏi yên
        data = [({"body": {"dy": -2, "dx": -10, "r": -6}, "torso": -10, "head": 4, "ik": {"legL": (112, 186, 1, 10), "legR": (204, 180, 1, 30)}}, (184, 74), 150),
                ({"body": {"dy": 40, "dx": -10}, "torso": -26, "head": 18, "ik": {"legL": (98, 207), "legR": (218, 207, 1, 20)}}, (136, 140), 100),
                ({"body": {"dy": 44, "dx": -6}, "torso": -24, "head": 24, "ik": {"legL": (102, 207), "legR": (220, 207, 1, 20)}}, (132, 142), 94),
                ({"body": {"dy": 40, "dx": -4}, "torso": -18, "head": 14, "ik": {"legL": (102, 207), "legR": (220, 207, 1, 20)}}, (132, 138), 92)]
        for j, (p, hand, ang) in enumerate(data):
            i = j + 2
            if j == 0:
                p, sp = self.held(p, hand, ang, lead=40, reach=96, cold=0.6)
            else:
                p = merge(p, {"ik": {"armL": (hand[0] - 4, hand[1] + 22, 1), "armR": (*hand, 1)}})
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 86, 90, 0.8)
            def pre(f, m, j=j):
                if j < 2:                                # ngựa rạn rồi gục
                    keep, f.world = f.world, mul(mat(dx=16, dy=37), mat(sx=1.24, sy=1.24, ox=128, oy=182))
                    f.draw(self.horse[(3, 2) if j else (2, 3)])
                    f.world = keep
                    a = f.a > 0
                    vor = (np.abs(np.sin(f.X * 0.21 + np.sin(f.Y * 0.13) * 2) * np.sin(f.Y * 0.19 + np.sin(f.X * 0.11) * 2)) < 0.08 + 0.06 * j) & a
                    f.a[vor] = self.fr3[2]
                else:                                    # mảnh băng xoáy quanh người
                    for q in range(18):
                        b = q * 0.74 + j * 0.5
                        r = 60 + 46 * float(noise(q, 1, 3)) - 14 * (j - 2)
                        x, y = 160 + math.cos(b) * r, 132 + math.sin(b) * r * 0.8
                        P.spike(f, (x, y), (x - math.sin(b) * 20, y + math.cos(b) * 16), 4.5, self.cold, self.fr3[0], q)
            def post(f, m, j=j):
                if j >= 1:
                    P.debris(f, 170, 190, 9, 80, 0.9, self.cold, self.fr3[0], j, 2, 5)
                    P.dust(f, 150, 222, 100, 11, self.snow, j, 12, under=True, floor=222)
                if j >= 2:
                    for q in range(8):
                        b = q * 0.9 + j
                        x, y = 160 + math.cos(b) * 70, 140 + math.sin(b) * 60
                        P.spike(f, (x, y), (x - math.sin(b) * 18, y + math.cos(b) * 14), 4, self.cold, self.fr3[0], q)
                    self.breath(f, m, 1.0, j)
            out.append(self.go(p, sp, pre=pre, post=post, ph=j, flap=6))
        return out

    def big(self, k):
        return {"torso": {"sx": 1 + 0.12 * k, "sy": 1 + 0.02 * k}, "padL": {"s": 1 + 0.38 * k, "dx": -7 * k}, "padR": {"s": 1 + 0.34 * k, "dx": 7 * k}, "upL": {"dx": -6 * k}, "upR": {"dx": 6 * k}, "foreL": {"s": 1 + 0.18 * k}, "foreR": {"s": 1 + 0.18 * k},
                "shinL": {"sx": 1 + 0.2 * k}, "shinR": {"sx": 1 + 0.2 * k}, "head": {"s": 1 + 0.06 * k}}

    def armor(self, f, m, k, t=0.0, back=True):
        """Giáp băng mọc: cánh gai sau lưng, sừng mũ, gai vai."""
        if back:
            for j, (b, a, L) in enumerate((((196, 66), -24, 84), ((192, 58), -46, 100), ((186, 52), -66, 92), ((140, 62), -156, 74), ((146, 56), -134, 88), ((152, 52), -114, 80), ((198, 78), -2, 62), ((136, 76), -178, 54))):
                x, y = app(m["torso"], b)
                an = math.radians(a + 3 * math.sin(t + j)) + math.atan2(m["torso"][1, 0], m["torso"][0, 0])
                P.spike(f, (x, y), (x + math.cos(an) * L * k, y + math.sin(an) * L * k), 10 * k + 1, self.cold, self.fr3[0], j)
        else:
            for n, b, a, L, w in (("padL", (124, 58), -130, 30, 6), ("padL", (116, 70), -160, 26, 5), ("padR", (200, 40), -50, 32, 6), ("padR", (212, 52), -20, 28, 5), ("head", (146, 22), -140, 26, 4.5), ("head", (166, 20), -44, 26, 4.5), ("head", (156, 14), -92, 18, 4),
                                  ("foreL", (120, 112), -160, 20, 4), ("foreR", (222, 88), 20, 20, 4)):
                x, y = app(m[n], b)
                an = math.radians(a) + math.atan2(m[n][1, 0], m[n][0, 0])
                P.spike(f, (x, y), (x + math.cos(an) * L * k, y + math.sin(an) * L * k), w * k + 0.6, self.cold, self.fr3[0], int(b[0]))
            x, y = app(m["head"], (153, 44))             # mắt băng trong khe mũ
            f.paint(f.ell(x, y, 3.2, 2.2, 10), self.fr3[1])
            f.paint(f.ell(x, y, 1.6, 1.1), self.fr3[2])
            P.veins(f, m["torso"], [[(160, 66), (166, 84), (160, 104)], [(166, 78), (182, 70)], [(164, 80), (150, 72)]], 1.3 * k + 0.2, self.fr3[1], self.fr3[2])

    def row_transform2(self):
        data = [({"body": {"dy": 40, "dx": -4}, "torso": -18, "head": 14}, (136, 138), 92, 0.2), ({"body": {"dy": 30, "dx": -2}, "torso": -6, "head": 0}, (150, 118), 92, 0.55), ({"body": {"dy": 20}, "torso": 4, "head": -10}, (206, 92), 250, 0.9),
                ({"body": {"dy": 18}, "torso": 8, "head": -14}, (214, 84), 262, 1.0), ({"body": {"dy": 20}, "torso": 4, "head": -8}, (210, 96), 236, 1.0), ({"body": {"dy": 22}, "torso": -2, "head": 0}, (194, 112), 168, 1.0)]
        out = []
        for i, (p, hand, ang, k) in enumerate(data):
            p = merge(self.big(k), p, {"ik": {"legL": (104, 207), "legR": (222, 207)}})
            if i < 2:
                p = merge(p, {"ik": {"armL": (hand[0] - 4, hand[1] + 22, 1), "armR": (*hand, 1)}})
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 80, 90, 1.0, 3.2)
            elif i < 5:
                p = merge(p, {"ik": {"armL": ((84, 96, -1), (74, 84, -1), (84, 112, -1))[i - 2], "armR": (*hand, 1)}})
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 70, 84, 1.0, 3.2)
            else:
                p, sp0 = self.held(p, hand, ang)
                sp = lambda f, m, h=hand, a=ang: self.spear(f, h, a, 50, 112, 1.0, 3.2)
            def pre(f, m, i=i, k=k):
                self.armor(f, m, k, i)
                if i in (1, 2, 3):
                    P.debris(f, 164, 130, 14, 90 + 12 * i, 1.1, self.cold, self.fr3[0], i, 2, 6)
            def post(f, m, i=i, k=k):
                self.armor(f, m, k, i, back=False)
                if i in (2, 3):
                    self.flakes(f, 16, 160, 110, 112, 100, i)
                    x, y = app(m["head"], (150, 50))
                    P.crescent(f, x, y, 34 + 8 * i, 150, 222, 5, self.cold, taper=0.5)
                if i in (1, 2, 3, 4):
                    self.shard_wall(f, 40, 250, 30, 1, i, n=12)
                    P.dust(f, 164, 222, 100, 12, self.snow, i, 12, under=True, floor=222)
            out.append(self.go(p, sp, pre=pre, post=post, ph=i, flap=7, lut=self.blue if i else None))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            p = merge(self.big(1.0), {"body": {"dy": 23 + 2.4 * math.sin(t)}, "torso": {"r": -6 + 2 * math.sin(t)}, "head": {"r": 3 + 3 * math.sin(t + 1)}, "padL": {"r": 4 * math.sin(t)}, "padR": {"r": -4 * math.sin(t)}, "cape": -14 + 8 * math.sin(t),
                                      "ik": {"legL": (102, 207), "legR": (222, 207)}})
            hand = (190, 118 + 3 * math.sin(t))
            p, _ = self.held(p, hand, 160 + 3 * math.sin(t + 0.5))
            sp = lambda f, m, h=hand, a=160 + 3 * math.sin(t + 0.5): self.spear(f, h, a, 48, 112, 1.0, 3.2)
            def pre(f, m, t=t):
                self.armor(f, m, 1.0, t)
            def post(f, m, t=t, i=i):
                self.armor(f, m, 1.0, t, back=False)
                self.breath(f, m, 0.8 + 0.3 * math.sin(t), i)
                for j in range(9):                       # tuyết xoáy quanh
                    b = t + j * 0.7
                    x, y = 164 + math.cos(b) * (92 + 10 * (j % 3)), 150 + math.sin(b) * 30 - j * 9 + 30
                    P.star(f, x, y, 4 + j % 3, (self.fr3[1], self.fr3[2]))
                self.shard_wall(f, 60, 250, 16 + 4 * math.sin(t), 1, 3, n=12, under=True)
            out.append(self.go(p, sp, pre=pre, post=post, ph=t, flap=6, lut=self.blue))
        return out
