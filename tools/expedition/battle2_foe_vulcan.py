"""Vulcan Titan: thợ rèn núi lửa. Búa vung xoay vòng, lồng ngực là lò rèn mở ra được. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Puppet, Source, Tex, Unit, app, erode, dilate, inv, mat, merge, mul, noise, polymask, w_wave

UID = "vulcan_titan"
FIRE = [(122, 30, 24), (214, 66, 30), (255, 142, 44), (255, 222, 120), (255, 250, 222)]
FOLD = [(46, 44, 64)]

PARTS = [
    dict(name="head", poly=[(114, 12), (178, 12), (174, 34), (162, 44), (159, 56), (150, 60), (138, 58), (131, 48), (126, 40), (116, 34)], pivot=(147, 54), parent="torso", z=8),
    dict(name="pauR", poly=[(159, 42), (197, 44), (202, 64), (200, 81), (178, 80), (164, 77), (158, 60)], pivot=(178, 62), parent="torso", z=7.5),
    dict(name="pauL", poly=[(100, 49), (121, 49), (121, 84), (101, 92)], pivot=(113, 64), parent="torso", z=7.5),
    dict(name="footL", poly=[(90, 206), (130, 200), (130, 222), (90, 222)], pivot=(118, 205), parent="shinL", z=-1, joint=4, cap=True),
    dict(name="shinL", poly=[(108, 176), (128, 176), (128, 208), (108, 208)], pivot=(118, 178), parent="thighL", z=-1, joint=8, patch=[(107, 207), (106, 172), (129, 172), (127, 207)]),
    dict(name="thighL", poly=[(106, 146), (130, 146), (130, 178), (108, 178)], pivot=(120, 148), parent="body", z=-2, joint=9, nohole=True, patch=[(106, 182), (104, 142), (134, 142), (130, 182)]),
    dict(name="footR", poly=[(170, 206), (198, 200), (200, 222), (170, 222)], pivot=(182, 205), parent="shinR", z=-1, joint=4, cap=True),
    dict(name="shinR", poly=[(172, 176), (192, 176), (192, 208), (174, 208)], pivot=(182, 178), parent="thighR", z=-1, joint=8, patch=[(173, 207), (171, 172), (193, 172), (191, 207)]),
    dict(name="thighR", poly=[(168, 146), (190, 146), (192, 178), (170, 178)], pivot=(178, 148), parent="body", z=-2, joint=9, nohole=True, patch=[(168, 182), (166, 142), (192, 142), (194, 182)]),
    dict(name="torso", poly=[(100, 44), (206, 44), (206, 104), (202, 124), (100, 124), (97, 110)], pivot=(148, 122), parent="body", z=4, joint=14, cap=True,
         patch=[(112, 52), (134, 46), (162, 46), (194, 56), (198, 92), (190, 124), (108, 124), (104, 92)]),
]
LIMBS = {"legL": ("thighL", "shinL", "footL", (118, 210)), "legR": ("thighR", "shinR", "footR", (182, 210))}


class Vulcan(Unit):
    uid = UID
    foot = 219
    floor_cut = 5
    limbs = LIMBS

    def __init__(self):
        bad = [(74, 0, 74), (115, 57, 115), (156, 74, 156), (189, 98, 131), (197, 139, 205), (230, 106, 172), (246, 139, 189), (255, 230, 238)]
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=bad, accents=FIRE + FOLD)
        p = self.pal = self.src.pal
        self.dark = p.near((24, 24, 41))
        self.fold = p.near(FOLD[0])
        self.fire = [p.near(c) for c in FIRE]
        self.steel = p.ramp((24, 24, 41), (90, 90, 98), (115, 115, 123), (180, 180, 189), (222, 205, 172))
        self.skin = p.ramp((123, 74, 57), (189, 148, 139), (222, 205, 172))
        self.coal = [self.dark, self.dark, self.fold, self.steel[1]]
        self.lava = [self.fire[0], self.fire[1], self.fire[2], self.fire[3]]
        a = self.src.get(0, 0).copy()
        self.hamT = Tex(np.where(polymask((256, 256), [(22, 138), (60, 138), (60, 152), (66, 166), (78, 182), (76, 192), (44, 202), (38, 198), (30, 184), (24, 156)]), a, 0).astype(np.uint8))
        fist = self.src.get(3, 4)
        self.fistT = Tex(np.where(polymask((256, 256), [(46, 88), (64, 84), (74, 92), (74, 112), (58, 118), (46, 110)]), fist, 0).astype(np.uint8))
        # thân trơn: xoá tay, cán búa khỏi áo choàng
        keep = polymask((256, 256), [(84, 12), (212, 12), (214, 224), (90, 224), (92, 200), (97, 160), (97, 108)])
        b = np.where(keep, a, 0).astype(np.uint8)
        wipe = polymask((256, 256), [(84, 134), (110, 134), (186, 100), (206, 84), (206, 116), (186, 126), (110, 156), (84, 162)])
        wipe |= polymask((256, 256), [(97, 92), (112, 92), (116, 136), (97, 136)])
        b[wipe & (b > 0)] = self.dark
        b[polymask((256, 256), [(98, 130), (212, 130), (212, 200), (98, 200)]) & (b > 0)] = self.dark
        self.pup = Puppet(b, PARTS, body_pivot=(148, 150), dark=self.dark, hull=[(104, 112), (196, 112), (204, 150), (209, 194), (190, 190), (168, 201), (140, 199), (112, 190), (97, 192), (98, 160)], body_also=[(106, 104), (194, 104), (198, 130), (102, 130)])
        g = lambda c: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
        self.hotl = p.lut(pairs=[(p.near((90, 90, 98)), self.fire[0]), (p.near((115, 115, 123)), self.fire[1]), (p.near((180, 180, 189)), self.fire[2]), (p.near((222, 205, 172)), self.fire[3]), (p.near((189, 148, 139)), self.fire[2])])
        self.emb = p.lut(pairs=[(p.near((90, 90, 98)), self.fire[0]), (p.near((115, 115, 123)), p.near((123, 74, 57))), (p.near((180, 180, 189)), self.fire[1]), (p.near((222, 205, 172)), self.fire[3])])

    # ---- cọ riêng
    def hammer(self, f, grip, ang, up=56, down=70, hot=0.0, s=1.0):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        at = lambda d: (grip[0] + ux * d, grip[1] + uy * d)
        P.tube(f, [(*at(-down), 2.6), (*at(0), 2.8), (*at(up - 8), 3.0)], self.steel[:4], self.dark, tex="ring", n=110)
        f.paint(f.ell(*at(-down), 3.6, 3.6), self.steel[2])
        c = at(up)
        f.draw(self.hamT, mul(mat(dx=c[0] - 50, dy=c[1] - 170), mat(ang - 151, sx=s, sy=s, ox=50, oy=170)), rim=self.dark, lut=self.hotl if hot > 0.55 else None)
        # vành sáng cho đầu búa khỏi chìm vào áo đen
        if hot:
            for j in range(3):
                b = a + math.pi / 2 * (j - 1) + 0.4
                f.paint(f.ell(c[0] + math.cos(b) * 10 * s, c[1] + math.sin(b) * 10 * s, 3.4 * hot * s, 2.2 * hot * s, 30 * j), self.fire[2])
            f.paint(f.ell(*c, 7 * hot * s, 6 * hot * s), self.fire[3])
            f.paint(f.ell(*c, 4 * hot * s, 3 * hot * s), self.fire[4])
        return c

    def arm(self, f, sh, hand, bend=1, w=1.0, hot=False, fist_rot=0.0, flip=False, L=(40, 42)):
        dx, dy = hand[0] - sh[0], hand[1] - sh[1]
        d = max(8.0, min(math.hypot(dx, dy), sum(L) - 0.5))
        k = math.hypot(dx, dy) or 1
        hand = (sh[0] + dx / k * d, sh[1] + dy / k * d)
        ca = (L[0] ** 2 + d * d - L[1] ** 2) / (2 * L[0] * d)
        b = math.atan2(dy, dx) + bend * math.acos(max(-1, min(1, ca)))
        el = (sh[0] + math.cos(b) * L[0], sh[1] + math.sin(b) * L[0])
        ramp = [self.dark, self.dark, self.fire[0], self.fire[1]] if hot else [self.dark, self.dark, self.fold, self.steel[1]]
        P.tube(f, [(*sh, 14 * w), ((sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, 14.5 * w), (*el, 11.5 * w)], ramp, self.dark, tex="plain")
        m, T, S = f.tube([(*el, 12 * w), ((el[0] * 0.5 + hand[0] * 0.5), (el[1] * 0.5 + hand[1] * 0.5), 11.5 * w), (*hand, 8 * w)])
        P.tube(f, [(*el, 12 * w), ((el[0] * 0.5 + hand[0] * 0.5), (el[1] * 0.5 + hand[1] * 0.5), 11.5 * w), (*hand, 8 * w)], ramp, self.dark, tex="plain")
        band = m & (((T * 5) % 1) < 0.28) & (np.abs(S + 0.15) < 0.72) & ~(m & ~erode(m))   # nẹp giáp cẳng tay
        f.paint(band, np.where(S < -0.1, self.steel[3] if not hot else self.fire[3], self.steel[1] if not hot else self.fire[2]))
        edge = m & ~erode(m) & (f.Y < (el[1] + hand[1]) / 2)
        f.paint(edge, self.steel[1] if not hot else self.fire[2])
        an = math.degrees(math.atan2(hand[1] - el[1], hand[0] - el[0]))
        sx = -w if flip else w
        base = 180.0 if not flip else 0.0
        f.draw(self.fistT, mul(mat(dx=hand[0] - 62, dy=hand[1] - 101), mat(an - base + fist_rot, sx=sx * 1.02, sy=w * 1.02, ox=62, oy=101)), rim=self.dark, lut=self.emb if hot else None)
        return el, hand

    def furnace(self, f, m, k, ph=0.0):
        """Cửa lò trên ngực: hai cánh sắt trượt sang hai bên, lửa bên trong."""
        t = m["torso"]
        c = app(t, (147, 92))
        rx, ry = 6 + 17 * k, 17 + 5 * k
        rot = math.degrees(math.atan2(t[1, 0], t[0, 0]))
        f.paint(f.ell(*c, rx + 4, ry + 4, rot), self.dark)
        f.paint(f.ell(*c, rx + 3, ry + 3, rot), self.steel[1])
        f.paint(f.ell(*c, rx + 1, ry + 1, rot), self.dark)
        f.paint(f.ell(*c, rx, ry, rot), self.fire[0])
        f.paint(f.ell(c[0], c[1] + 2, rx * 0.82, ry * 0.84, rot), self.fire[1])
        f.paint(f.ell(c[0], c[1] + 4, rx * 0.62, ry * 0.66, rot), self.fire[2])
        f.paint(f.ell(c[0], c[1] + 6, rx * 0.4, ry * 0.46, rot), self.fire[3])
        if k > 0.5:
            f.paint(f.ell(c[0], c[1] + 7, rx * 0.2, ry * 0.26, rot), self.fire[4])
            for j in range(3):
                P.flame(f, c[0] + (j - 1) * 8, c[1] + 14, 8, 26 + 4 * math.sin(ph + j * 2), self.lava[1:], ph + j)
        for s in (-1, 1):                                    # cánh cửa
            p0 = [(s * (rx - 1), -ry), (s * (rx + 11), -ry + 4), (s * (rx + 13), 0), (s * (rx + 11), ry - 4), (s * (rx - 1), ry)]
            q = []
            for x, y in p0:
                a = math.radians(rot)
                q.append((c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a)))
            mm = f.poly(q)
            f.paint(mm, np.where(f.Y < c[1] - 6, self.steel[2], self.steel[1]))
            f.paint(mm & ~erode(mm), self.dark)
            for y in (-9, 9):
                f.paint(f.ell(c[0] + s * (rx + 6), c[1] + y, 1.6, 1.6), self.steel[4])
        for j in range(-1, 2):                               # chấn song
            if k < 0.7:
                x = c[0] + j * rx * 0.5
                P.web_line(f, [(x, c[1] - ry * 0.9), (x, c[1] + ry * 0.9)], self.dark, 1.0)

    def eyes(self, f, m, k=1.0):
        for p in ((141, 40), (152, 40)):
            x, y = app(m["head"], p)
            f.paint(f.ell(x, y, 3.2 * k, 1.8 * k), self.fire[1])
            f.paint(f.ell(x, y, 1.8 * k, 1.1 * k), self.fire[3])

    def embers(self, f, cx, cy, w, h, n, seed, rise=0.0):
        for j in range(n):
            x = cx + (float(noise(j, 3, 1)) - 0.5) * 2 * w + 5 * math.sin(seed + j)
            y = cy - ((float(noise(j, 4, 1)) + seed * 0.13) % 1) * h
            z = 1.0 + 1.6 * float(noise(j, 5, 1))
            f.paint(f.ell(x, y, z, z), self.fire[1 + j % 4])

    def robe(self, f, m, ph=0.0):
        """Nếp gấp mờ trên áo choàng đen."""
        k = inv(m["body"])
        x = k[0, 0] * f.X + k[0, 1] * f.Y + k[0, 2]
        y = k[1, 0] * f.X + k[1, 1] * f.Y + k[1, 2]
        s = np.clip((y - 112) / 90, 0, 1)
        u = (x - 150) / (0.55 + 0.45 * s)
        w = np.sin(u * 0.21 + 1.2 * np.sin(y * 0.03 + ph * 0.5))
        mm = (f.a == self.dark) & (y > 126) & (y < 200) & (x > 98) & (x < 208) & (w > 0.86) & (noise(np.floor(u / 15), np.floor(y / 34), 5) < 0.75)
        mm &= (noise(f.X, f.Y, 2) < 0.2 + 1.2 * s)
        f.a[mm] = self.fold

    def rimlight(self, f, side=-1, cols=None, share=1.0):
        """Ánh lò hắt lên mép tối."""
        cols = cols or (self.fire[1], self.fire[0])
        m = f.a > 0
        d = (f.a == self.dark) | (f.a == self.fold)
        e1 = d & ~np.roll(m, -side, 1)
        e2 = d & ~np.roll(m, -2 * side, 1) & ~e1
        ok = noise(f.X // 4, f.Y // 4, 6) < share
        f.a[e1 & ok] = cols[0]
        f.a[e2 & ok] = cols[1]

    def cape(self, f, m, ph=0.0, wind=0.0, k=1.0):
        a, b = app(m["torso"], (114, 60)), app(m["torso"], (190, 58))
        c, d = app(m["body"], (98, 194)), app(m["body"], (212, 190))
        P.drape(f, a, b, (c[0] - wind * 0.2, min(212, c[1])), (min(246, max(d[0] - wind, d[0] - 8)), min(206, d[1] - abs(wind) * 0.25)), [self.dark, self.dark, self.fold], self.dark, n=8, bend=(6 - wind * 0.2, 10), ragged=12, ph=ph, flap=5, seed=7, under=True)

    def go(self, p, ham=None, rh=None, lh=None, pre=None, post=None, mid=None, ph=0.0, wind=0.0, hot=0.0, fur=0.0, bl=1, br=-1, hz=9, hs=1.0, armhot=False, w=1.0, light=None, eyes=False, lut=None, up=56, down=70, capes=True):
        """ham=(tay trái, góc búa); rh: số = khoảng cách dọc cán, hoặc toạ độ; lh: tay trái rời búa."""
        def pr(f, m):
            if pre:
                pre(f, m)
            if capes:
                self.cape(f, m, ph, wind)

        def back(f, m):                                      # tay phải sau thân khi với ra sau
            pass

        def limbs(f, m):
            self.robe(f, m, ph)
            if fur:
                self.furnace(f, m, fur, ph)
            sl, sr = app(m["torso"], (114, 70)), app(m["torso"], (184, 70))
            g = ham[0] if ham else None
            hl = lh or g
            hr = rh
            if isinstance(rh, (int, float)):
                a = math.radians(ham[1])
                hr = (g[0] + math.cos(a) * rh, g[1] + math.sin(a) * rh)
            if ham and hz < 8:
                self.hammer(f, g, ham[1], hot=hot, s=hs, up=up, down=down)
            if hr is not None:
                self.arm(f, sr, hr, br, w, armhot, flip=hr[0] > sr[0] - 10)
            if hl is not None:
                self.arm(f, sl, hl, bl, w, armhot, flip=hl[0] > sl[0] + 10)
            if ham and hz >= 8:
                self.hammer(f, g, ham[1], hot=hot, s=hs, up=up, down=down)
                P.tube(f, [(g[0] - 4, g[1] + 2, 5 * w), (g[0] + 4, g[1] - 2, 5 * w)], [self.skin[0], self.skin[1], self.skin[2]] if not armhot else self.lava, self.dark)
                if hr is not None and isinstance(rh, (int, float)):
                    P.tube(f, [(hr[0] - 4, hr[1] + 2, 5 * w), (hr[0] + 4, hr[1] - 2, 5 * w)], [self.skin[0], self.skin[1], self.skin[2]] if not armhot else self.lava, self.dark)
            if mid:
                mid(f, m)

        def po(f, m):
            if eyes:
                self.eyes(f, m)
            if light:
                self.rimlight(f, *light)
            if post:
                post(f, m)

        return self.shot(p, pre=pr, post=po, inter=[(7, limbs)], fns={"body": w_wave(2.0, 0.05, ph, 150, 204)}, lut=lut)

    def stance(self, dy=0.0, dx=0.0, lean=0.0, head=0.0, lx=118, rx=182, **kw):
        return merge({"body": {"dy": dy, "dx": dx}, "torso": lean, "head": head, "ik": {"legL": (lx, 210), "legR": (rx, 210)}}, kw)

    # ---- hàng
    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            lx, ly = 116 + 14 * math.cos(t), 210 - 11 * max(0, math.sin(t))
            rx, ry = 178 + 14 * math.cos(t + math.pi), 210 - 11 * max(0, math.sin(t + math.pi))
            p = {"body": {"dy": 3 * abs(math.cos(t)), "r": 2 * math.sin(t)}, "torso": -3 + 3 * math.sin(t), "head": 3 - 3 * math.sin(t),
                 "ik": {"legL": (lx, ly, 1, -12 * max(0, math.sin(t))), "legR": (rx, ry, 1, -12 * max(0, math.sin(t + math.pi)))}}
            g = (94 + 6 * math.cos(t), 138 + 4 * math.sin(t * 2))
            def post(f, m, i=i, x=lx if i < 3 else rx):
                if i in (0, 3):
                    P.dust(f, x - 4, 218, 26, 8, self.steel[1:4], i, 7, under=True, floor=220)
                self.embers(f, 70, 180, 40, 120, 5, i)
            out.append(self.go(p, (g, 152 + 7 * math.sin(t)), -74, ph=t, wind=-6, post=post))
        return out

    def row_dash(self):
        """Húc vai, kéo búa lết phía sau toé lửa."""
        data = [(12, 10, 8), (10, 0, -16), (12, -8, -26), (14, -10, -29), (12, -8, -25), (6, 2, -4)]
        out = []
        for i, (dy, dx, lean) in enumerate(data):
            run = i in (1, 2, 3, 4)
            t = i * 2.1
            p = {"body": {"dy": dy, "dx": dx + (6 if run else 0)}, "torso": lean, "head": -lean * 0.5 + (6 if run else 0),
                 "ik": {"legL": (104 + 18 * math.cos(t), 210 - 8 * max(0, math.sin(t)), 1, 14) if run else (112, 210), "legR": (190 + 14 * math.cos(t + 3), 210 - 10 * max(0, math.sin(t + 3)), 1, 26) if run else (188, 210)}}
            g = (196, 150) if run else (110, 140)
            def post(f, m, i=i, run=run):
                if run:
                    for j in range(10):
                        x = 206 + 40 * float(noise(j, i, 1))
                        f.paint(f.ell(x, 214 - 40 * float(noise(j, i, 2)) ** 2, 1.6, 1.2), self.fire[1 + j % 4])
                    P.flame(f, 232, 219, 30, 24 + 8 * (i % 2), self.lava, i)
                    P.dust(f, 160, 218, 70, 10, self.steel[1:4], i, 10, under=True, floor=220)
                    x, y = app(m["pauL"], (106, 66))
                    P.crescent(f, x + 20, y, 46, 130, 230, 9, [self.fire[1], self.fire[2], self.fire[3]], taper=0.8)
            if run:
                out.append(self.go(p, ((196, 146 + 2 * math.sin(t)), 52), (196, 146 + 2 * math.sin(t)), lh=(112 + dx, 112), post=post, ph=t, wind=-26, hz=7, up=44, down=24, hot=0.5, light=(-1, None, 0.6)))
            else:
                out.append(self.go(p, (g, 150 if i == 0 else 160), -60, post=post, ph=t, wind=-4))
        return out

    def row_leap(self):
        out = []
        data = [(30, 0, -12, (104, 160), 160, -50), (0, 2, 10, (142, 88), 308, -30), (-6, 0, 14, (152, 82), 318, -30), (-6, -2, 8, (142, 78), 300, -30), (0, -4, -16, (92, 84), 220, -30), (34, -6, -30, (76, 156), 164, -38)]
        for i, (dy, dx, lean, g, ang, rh) in enumerate(data):
            air = i in (1, 2, 3, 4)
            p = {"body": {"dy": dy, "dx": dx + 10}, "torso": lean, "head": -lean * 0.4,
                 "ik": {"legL": (126, 196 + dy, 1, 30), "legR": (170, 198 + dy, 1, 40)} if air else {"legL": (106, 210), "legR": (196, 210)}}
            def pre(f, m, i=i, air=air):
                if air:
                    for j in range(4):
                        P.flame(f, 122 + 24 * j, 219, 24, 46 - 8 * abs(i - 2) + 8 * math.sin(i + j * 2), self.lava, i + j)
            def post(f, m, i=i, air=air):
                if air:
                    self.embers(f, 150, 216, 70, 120, 12, i)
                if i == 4:
                    P.crescent(f, 130, 96, 92, 200, 330, 22, [self.fire[0], self.fire[1], self.fire[2], self.fire[3]])
                if i == 5:
                    P.dust(f, 120, 218, 110, 20, self.steel[1:4], 2, 14, under=True, floor=220)
                    P.debris(f, 60, 190, 10, 60, 1.0, self.steel, self.dark, 3)
                    for j in range(4):
                        P.flame(f, 14 + 26 * j, 219, 24, 34 + 14 * math.sin(j * 2.2), self.lava, j)
            out.append(self.go(p, (g, ang), rh, pre=pre, post=post, ph=i * 1.4, wind=14 if i in (1, 2) else -14, hot=0.7 if i > 0 else 0.3, up=66 if 0 < i < 4 else 50, down=40, light=(-1, None, 0.5) if i > 2 else None))
        return out

    def row_slam(self):
        """Bổ búa, đất nứt ra dung nham."""
        data = [(8, 4, 8, (112, 108), 230, -36), (12, 8, 14, (142, 92), 310, -30), (14, 10, 18, (154, 84), 322, -28), (12, -4, -14, (94, 84), 214, -34), (30, -10, -30, (78, 152), 152, -40), (28, -8, -27, (80, 150), 154, -40)]
        out = []
        for i, (dy, dx, lean, g, ang, rh) in enumerate(data):
            p = self.stance(dy, dx + 6, lean, -lean * 0.4, 104, 194)
            def pre(f, m, i=i):
                if i == 3:
                    P.crescent(f, 126, 108, 98, 196, 330, 24, [self.fire[0], self.fire[1], self.fire[2], self.fire[3]])
            def post(f, m, i=i):
                if i >= 4:
                    P.dust(f, 44, 218, 48, 16, self.steel[1:4], i, 9, under=True, floor=220)
                    P.crack(f, [(4, 218), (22, 212), (40, 218), (64, 212), (90, 219), (118, 214), (140, 219)], 2.4, self.fire[1], self.fire[3])
                    for j in range(5):
                        P.flame(f, 12 + 22 * j, 219, 18, (30 if i == 4 else 44) + 14 * math.sin(j * 2 + i), self.lava, i + j)
                    P.debris(f, 40, 196, 10, 60, 1.1, self.steel, self.dark, i)
                    self.embers(f, 60, 214, 56, 130, 12, i)
                if i == 4:
                    P.star(f, 30, 180, 30, (self.fire[2], self.fire[3], self.fire[4]))
            out.append(self.go(p, (g, ang), rh, pre=pre, post=post, ph=i, wind=(-4, -8, -8, 20, 22, 10)[i], hot=(0, 0.6, 0.7, 0.9, 1, 0.7)[i], up=64 if i in (1, 2) else 52, down=56, light=(-1, None, 0.6) if i > 2 else None, eyes=i > 1))
        return out

    def row_roar(self):
        out = []
        for i in range(6):
            k = (0.2, 0.6, 1, 1, 1, 0.5)[i]
            p = self.stance(6 - 6 * k, 4, 6 - 16 * k * 0.4, -10 * k, 108, 192)
            j0 = 3 * math.sin(i * 2)
            def pre(f, m, i=i, k=k):
                for j in range(int(8 * k)):
                    x = 34 + 27 * j
                    P.flame(f, x, 219, 24, (34 + 50 * math.sin(j * 1.7 + i * 1.2) ** 2) * k * (0.6 + 0.4 * math.sin(j * 0.45)), self.lava, i + j)
            def post(f, m, i=i, k=k):
                x, y = app(m["head"], (147, 52))
                if k == 1:
                    f.paint(f.ell(x, y, 5, 6), self.dark)
                    f.paint(f.ell(x, y + 1, 3.2, 4), self.fire[1])
                    f.paint(f.ell(x, y + 2, 1.8, 2.4), self.fire[3])
                    for j in range(3):
                        P.crescent(f, x, y, 28 + 13 * j + 4 * (i % 3), 152, 212, 5 - j, [self.fire[1], self.fire[2], self.fire[3]], taper=0.5)
                self.embers(f, 130, 216, 110, 200, int(18 * k), i)
            out.append(self.go(p, ((58 - 4 * k, 120 + j0), 96), (226 + j0, 108 - 10 * k), pre=pre, post=post, ph=i * 1.5, fur=k, hot=k, eyes=True, up=62, down=50, bl=1, br=-1, light=(-1, None, 0.8) if k > 0.5 else None))
        return out

    def row_windup_a(self):
        data = [(4, 6, (98, 130), 170, -56), (8, 12, (134, 104), 250, -40), (10, 18, (156, 94), 300, -36), (12, 22, (166, 92), 324, -34), (13, 24, (170, 92), 332, -34), (13, 25, (171, 93), 336, -34)]
        out = []
        for i, (dy, lean, g, ang, rh) in enumerate(data):
            p = self.stance(dy, 2, lean * 0.7, -lean * 0.6, 104, 194)
            def post(f, m, i=i, g=g, ang=ang):
                a = math.radians(ang)
                x, y = g[0] + math.cos(a) * 52, g[1] + math.sin(a) * 52
                if i >= 2:
                    for j in range(3):
                        P.flame(f, x + (j - 1) * 12, y - 8 + 3 * abs(j - 1), 11, 14 + 3 * i + 4 * math.sin(i * 2 + j), self.lava, i + j)
                    self.embers(f, x, y, 30, 50, 8, i)
            out.append(self.go(p, (g, ang), rh, post=post, ph=-i * 0.8, wind=-2 * i, hot=i / 5, up=52, down=58, eyes=i > 1, light=(1, None, 0.5) if i > 2 else None))
        return out

    def row_swing_a(self):
        """Quét búa ngang cả vòng tay."""
        data = [(16, 20, 4, (160, 112), 10, -36), (16, 6, -2, (128, 130), 70, -36), (18, -14, -8, (98, 136), 128, -36), (18, -26, -12, (72, 124), 178, -38), (12, -18, -8, (72, 110), 208, -40), (6, -4, 0, (90, 130), 166, -56)]
        out = []
        for i, (dy, lean, dx, g, ang, rh) in enumerate(data):
            p = self.stance(dy, dx + 8, lean * 0.8, -lean * 0.5, 98, 198)
            def pre(f, m, i=i):
                if 0 < i < 5:
                    a0, a1 = [(0, 66), (16, 126), (60, 178), (120, 210)][i - 1]
                    P.crescent(f, 122, 122, 104, a0, a1, 28 if i < 4 else 14, [self.fire[0], self.fire[1], self.fire[2], self.fire[3]], squash=0.84)
            def post(f, m, i=i):
                if i in (2, 3):
                    P.dust(f, 70, 218, 64, 12, self.steel[1:4], i, 10, under=True, floor=220)
                    self.embers(f, 60, 200, 60, 110, 14, i)
            out.append(self.go(p, (g, ang), rh, pre=pre, post=post, ph=i * 1.3, wind=(-8, 8, 20, 24, 12, 4)[i], hot=1 if 0 < i < 5 else 0.4, up=52, down=56, eyes=True, light=(-1, None, 0.6) if i in (2, 3) else None))
        return out

    def whirl(self, i, a, dy, k, ring):
        """Một khung xoay búa quanh mình: góc a trên mặt phẳng nằm ngang."""
        ar = math.radians(a)
        c = (150, 122)
        g = (c[0] + math.cos(ar) * 40, c[1] + math.sin(ar) * 13)
        tip = (c[0] + math.cos(ar) * 92, c[1] + math.sin(ar) * 30)
        ang = math.degrees(math.atan2(tip[1] - g[1], tip[0] - g[0]))
        L = math.hypot(tip[0] - g[0], tip[1] - g[1])
        front = math.sin(ar) > -0.1
        tw = 9 * math.cos(ar)
        p = self.stance(dy, 4 - 4 * math.cos(ar), tw, -tw * 0.6, 106, 194, body={"dy": dy, "sx": 1 - 0.05 * abs(math.sin(ar))})
        def pre(f, m):
            if ring:
                P.crescent(f, *c, 100, a + 180, a + 350, 18 * k, [self.fire[0], self.fire[1], self.fire[2]], squash=0.34)
            if not front:
                self.hammer(f, g, ang, up=L, down=10, hot=k)
        def mid(f, m):
            if front:
                sl, sr = app(m["torso"], (114, 70)), app(m["torso"], (184, 70))
                self.arm(f, sr, (g[0] * 0.75 + c[0] * 0.25, g[1]), -1, flip=g[0] > 170)
                self.arm(f, sl, g, 1, flip=g[0] > 140)
                self.hammer(f, g, ang, up=L, down=14, hot=k)
        def post(f, m):
            if ring:
                R = np.hypot((f.X - c[0]) / 104, (f.Y - c[1]) / 35)
                th = (np.degrees(np.arctan2((f.Y - c[1]) / 35, (f.X - c[0]) / 104)) - a) % 360
                mm = (R < 1) & (f.Y > c[1]) & (th > 150) & (R > 0.72 + 0.26 * (360 - th) / 210)
                f.paint(mm, np.where(R > 0.95, self.fire[3], np.where(R > 0.88, self.fire[2], np.where(R > 0.8, self.fire[1], self.fire[0]))))
            self.embers(f, 150, 190, 100, 120, int(16 * k), i)
            P.dust(f, 150, 218, 70 + 20 * k, 10, self.steel[1:4], i, 10, under=True, floor=220)
        return self.go(p, None, (c[0] + 30 * math.cos(ar), 112) if not front else None, lh=(c[0] - 20 + 24 * math.cos(ar), 112) if not front else None, pre=pre, post=post, mid=mid, ph=i * 2, wind=18 * math.cos(ar), eyes=True, light=(-1, None, 0.5) if k > 0.6 else None)

    def row_windup_b(self):
        return [self.whirl(i, a, 4 + 2 * i, 0.25 + 0.15 * i, i > 2) for i, a in enumerate((150, 60, -10, -100, -200, -300))]

    def row_swing_b(self):
        """Xoay tròn búa lửa."""
        out = []
        for i, a in enumerate((-20, -95, -170, -245, -320, -395)):
            out.append(self.whirl(i + 6, a, 14 + 2 * math.sin(i * 2), 1.0 if i < 5 else 0.6, True))
        return out

    def row_special_a(self):
        """Giật toang cửa lò ngực."""
        out = []
        for i in range(6):
            k = (0.05, 0.25, 0.5, 0.8, 1, 1)[i]
            p = self.stance(6 + 4 * k, 4, 4 + 8 * k, -4 - 8 * k, 104, 196)
            hl = (128 - 48 * k, 104 - 4 * k + 2 * math.sin(i * 2))
            hr = (168 + 50 * k, 104 - 4 * k - 2 * math.sin(i * 2))
            def pre(f, m, i=i, k=k):
                if k > 0.4:
                    x, y = app(m["torso"], (147, 92))
                    for j in range(10):
                        a = 2 * math.pi * j / 10 + i * 0.3
                        P.spike(f, (x + math.cos(a) * 40, y + math.sin(a) * 40), (x + math.cos(a) * (64 + 34 * k), y + math.sin(a) * (64 + 34 * k)), 7, self.lava[1:], 0, j)
                for j in range(int(5 * k)):                  # hơi nóng phả từ vai
                    P.flame(f, 108 + 20 * j, 66, 14, 34 + 8 * math.sin(i * 2 + j), self.lava, i + j)
            def post(f, m, i=i, k=k):
                x, y = app(m["torso"], (147, 92))
                self.embers(f, x, y + 40, 60, 120, int(8 + 14 * k), i)
            out.append(self.go(p, None, hr, lh=hl, pre=pre, post=post, ph=i * 1.2, fur=k, eyes=True, light=(-1, None, 0.3 + 0.6 * k)))
        return out

    def beam(self, f, a, b, w0, w1, ph):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy)
        ux, uy = dx / L, dy / L
        s = (f.X - a[0]) * ux + (f.Y - a[1]) * uy
        n = -(f.X - a[0]) * uy + (f.Y - a[1]) * ux
        t = np.clip(s / L, 0, 1)
        r = (w0 + (w1 - w0) * t) * (1 + 0.14 * np.sin(s * 0.16 - ph * 2.2) + 0.1 * np.sin(s * 0.37 + n * 0.2 + ph))
        e = np.abs(n + 2 * np.sin(s * 0.09 - ph)) / r
        m = (s >= 0) & (s <= L) & (e <= 1)
        f.paint(m, np.where(e > 0.84, self.fire[0], np.where(e > 0.62, self.fire[1], np.where(e > 0.38, self.fire[2], np.where(e > 0.18, self.fire[3], self.fire[4])))))

    def row_special_a2(self):
        """Lò ngực phun lửa."""
        out = []
        for i in range(6):
            k = (0.6, 1, 1, 1, 0.7, 0.2)[i]
            p = self.stance(10, 26, (4, -6, -8, -7, -4, 2)[i], (-6, 6, 8, 7, 4, 0)[i], 112, 206)
            def post(f, m, i=i, k=k):
                x, y = app(m["torso"], (140, 94))
                if i < 5:
                    self.beam(f, (x, y), (2, y + 36), 14 * k, 34 * k, i * 1.6)
                    f.paint(f.ell(x, y, 15 * k, 18 * k), self.fire[3])
                    f.paint(f.ell(x, y, 9 * k, 12 * k), self.fire[4])
                    for j in range(5):
                        P.flame(f, 10 + 20 * j, 219, 20, 30 + 14 * math.sin(i * 2 + j), self.lava, i + j)
                else:
                    for j in range(4):                       # khói sau khi phun
                        f.paint(f.ell(x - 14 - 12 * j, y - 12 - 10 * j, 5 + 2.4 * j, 4 + 2 * j), self.steel[1 + j % 2])
                self.embers(f, 80, 214, 80, 170, 18, i)
            out.append(self.go(p, None, (222 + 2 * math.sin(i * 2), 116 - 2 * i), lh=(98, 84 + 2 * math.sin(i * 2.4)), post=post, ph=i * 1.7, wind=-14 * k, fur=max(0.3, k), eyes=True, light=(-1, None, 0.95 * k)))
        return out

    def row_special_b(self):
        """Cắm búa xuống đất, dung nham sôi quanh chân."""
        out = []
        for i in range(6):
            k = i / 5
            p = self.stance(8 + 14 * min(1, k * 1.6), 10, -4 - 10 * k, 6 + 4 * k, 106, 196)
            g = (92, 128 + 10 * k)
            def pre(f, m, i=i, k=k):
                f.paint(f.ell(120, 215, 60 + 62 * k, 6 + 2 * k), self.fire[0], under=True)
                f.paint(f.ell(120, 215, 50 + 56 * k, 4 + 1.6 * k), self.fire[1])
                f.paint(f.ell(120, 215, 36 + 46 * k, 2.6 + k), self.fire[2])
                for j in range(int(2 + 6 * k)):
                    P.flame(f, 16 + 32 * j, 217, 20, (16 + 26 * k) * (0.7 + 0.3 * math.sin(i * 2 + j * 3)), self.lava, i + j)
            def post(f, m, i=i, k=k):
                for j in range(int(2 + 6 * k)):              # bong bóng dung nham
                    x = 20 + 210 * float(noise(j, i, 1))
                    f.paint(f.ell(x, 212, 5 * k + 2, 4 * k + 2), self.fire[1])
                    f.paint(f.ell(x - 1, 211, 2.4 * k + 1, 2 * k + 1), self.fire[3])
                self.embers(f, 130, 214, 110, 150, int(6 + 14 * k), i)
            out.append(self.go(p, (g, 96 - 2 * k), -24, pre=pre, post=post, ph=i, wind=6 * k, hot=k, up=66 - 2 * k, down=44, eyes=True, fur=0.3 * k, light=(-1, None, 0.3 + 0.5 * k)))
        return out

    def row_special_b2(self):
        """Cột dung nham phun lên khắp nơi."""
        out = []
        for i in range(6):
            k = (0.5, 1, 1, 1, 0.8, 0.4)[i]
            p = self.stance((26, 4, 2, 4, 6, 8)[i], 4, (-16, 4, 8, 8, 4, 0)[i], (12, -10, -14, -12, -8, 0)[i], 104, 198)
            def pre(f, m, i=i, k=k):
                f.paint(f.ell(128, 215, 124, 8), self.fire[0], under=True)
                f.paint(f.ell(128, 215, 112, 5), self.fire[1])
                for j, x in enumerate((20, 66, 190, 236)):
                    h = (90 + 100 * float(noise(j, i, 1))) * k
                    r = 9 + 4 * math.sin(i + j * 2)
                    P.tube(f, [(x, 222, r * 1.9), (x + 3 * math.sin(i + j), 219 - h * 0.5, r), (x - 2 * math.sin(i + j), 219 - h, r * 0.5)], [self.fire[0], self.fire[1], self.fire[2], self.fire[3]], self.fire[0], tex="plain")
                    P.tube(f, [(x - 1, 222, r * 0.9), (x + 3 * math.sin(i + j) - 1, 219 - h * 0.5, r * 0.4), (x - 2 * math.sin(i + j), 224 - h, 1)], [self.fire[2], self.fire[3], self.fire[4]], 0, tex="plain")
                    for q in range(5):                       # giọt văng ở ngọn
                        b = math.pi * (0.1 + 0.2 * q)
                        z = 2.2 + 1.6 * float(noise(q, i + j, 3))
                        f.paint(f.ell(x + math.cos(b) * (8 + 5 * z), 221 - h - math.sin(b) * 7 + 3 * abs(q - 2), z, z * 1.2), self.fire[1 + q % 3])
                    P.debris(f, x, 219 - h, 4, 26, 1.2, self.lava, self.fire[0], i * 4 + j)
            def post(f, m, i=i, k=k):
                for j, x in enumerate((44, 112, 168, 214)):
                    P.flame(f, x, 220, 22, (30 + 18 * math.sin(i * 2 + j)) * k, self.lava, i + j)
                self.embers(f, 128, 216, 122, 210, 24, i)
            if i == 0:
                out.append(self.go(p, ((88, 150), 98), -26, pre=pre, post=post, ph=i, hot=1, up=56, down=44, eyes=True, fur=0.6, light=(-1, None, 0.9)))
            else:
                out.append(self.go(p, ((70, 92 + 3 * math.sin(i * 2)), 300 - 6 * i), (222, 78 + 4 * math.sin(i * 2)), pre=pre, post=post, ph=i, hot=1, up=48, down=30, eyes=True, fur=k, light=(-1, None, 0.9)))
        return out

    def row_guard(self):
        """Dựng đầu búa làm khiên."""
        data = [(6, 2, (96, 130), 196), (12, 6, (86, 128), 238), (14, 8, (82, 130), 258), (18, 14, (92, 130), 262), (13, 7, (81, 128), 256), (15, 10, (84, 130), 260)]
        out = []
        for i, (dy, lean, g, ang) in enumerate(data):
            p = self.stance(dy, 6 + (8 if i == 3 else 0), lean, -2, 104, 198)
            def post(f, m, i=i, g=g, ang=ang):
                a = math.radians(ang)
                x, y = g[0] + math.cos(a) * 34, g[1] + math.sin(a) * 34
                if i in (3, 5):
                    P.star(f, x - 22, y, 30 if i == 3 else 18, (self.fire[2], self.fire[3], self.fire[4]))
                    P.debris(f, x - 20, y, 9, 46, 0.7, self.lava, self.fire[0], i, 1.2, 2.6)
                    P.crescent(f, x + 24, y, 58, 130, 230, 6, [self.steel[2], self.steel[4]], taper=0.6)
            out.append(self.go(p, (g, ang), -38, post=post, ph=i, wind=-10 if i == 3 else -2, hot=0.6 if i == 3 else 0.1, up=34, down=66, hs=1.16, eyes=True, light=(-1, None, 0.4) if i == 3 else None))
        return out

    def row_grab(self):
        """Phóng xích nung có móc, giật về."""
        data = [(8, 10, (150, 110), 0), (10, -12, (70, 112), 0.6), (14, -20, (58, 116), 1), (14, -14, (74, 112), 0.86), (12, 2, (100, 112), 0.5), (8, 10, (128, 112), 0.16)]
        out = []
        for i, (dy, lean, h, k) in enumerate(data):
            p = self.stance(dy, 24, lean, -lean * 0.4, 116, 206)
            h = (h[0] + 24, h[1])
            def post(f, m, i=i, h=h, k=k):
                if k:
                    x1 = h[0] - 6 - (h[0] - 26) * k
                    n = max(2, int((h[0] - x1) / 10))
                    for j in range(n):
                        t = j / n
                        x = h[0] + (x1 - h[0]) * t
                        y = h[1] + 4 + 10 * math.sin(math.pi * t) * (1.2 - k) + 2 * math.sin(i * 2 + j)
                        f.paint(f.ell(x, y, 7.2, 5.4 if j % 2 else 3.4), self.dark)
                        f.paint(f.ell(x, y, 6, 4.2 if j % 2 else 2.4), self.fire[1 + j % 2])
                        f.paint(f.ell(x, y, 3, 1.8 if j % 2 else 0.8), self.dark if j % 2 else self.fire[3])
                    for s in (-1, 1):                        # móc
                        P.tube(f, [(x1 + 8, h[1] + 4, 5), (x1 - 8, h[1] + 4 + s * 12, 4.6), (x1 - 14, h[1] + 4 + s * 24, 3), (x1 - 4, h[1] + 4 + s * 30, 1)], self.steel[1:], self.dark)
                    if i == 2:
                        P.star(f, max(16, x1 - 6), h[1] + 4, 20, (self.fire[2], self.fire[4]))
                self.embers(f, 80, 180, 70, 90, 8, i)
            out.append(self.go(p, None, (214, 136), lh=h, post=post, ph=i * 1.3, wind=-10 if i < 3 else 10, eyes=True, fur=0.2, light=(-1, None, 0.4)))
        return out

    def row_stagger(self):
        data = [(4, 12, 10, (64, 140), 130, (214, 110)), (8, 22, 18, (70, 128), 110, (222, 96)), (12, 12, 10, (72, 150), 130, (214, 130)), (34, -10, 16, (84, 160), 150, (196, 168)), (42, -18, 22, (84, 166), 152, (190, 176)), (40, -15, 18, (84, 165), 151, (192, 174))]
        out = []
        for i, (dy, lean, hd, g, ang, rh) in enumerate(data):
            p = self.stance(dy, 10 if i < 3 else 4, lean, hd, 108, 196)
            if i == 1:
                p = merge(p, {"ik": {"legL": (112, 200, 1, 10)}})
            def post(f, m, i=i):
                P.veins(f, m["torso"], [[(130, 60), (140, 76), (132, 92), (142, 110)], [(140, 76), (160, 84), (170, 100)], [(132, 92), (116, 100)]], 1.3, self.fire[1], self.fire[3])
                if i < 3:
                    P.debris(f, 140, 80, 10, 60 + 20 * i, 0.9, self.steel, self.dark, 5)
                if i == 0:
                    P.star(f, 112, 84, 28, (self.fire[2], self.fire[3], self.fire[4]))
                if i >= 3:
                    for j in range(4):                       # khói bốc
                        z = (i * 0.3 + j * 0.4) % 1.2
                        f.paint(f.ell(176 + 12 * j + 4 * math.sin(i + j), 110 - 70 * z, 2 + 4 * z, 2 + 4 * z), self.steel[1 + j % 2], under=True)
                    P.dust(f, 140, 218, 70, 8, self.steel[1:4], i, 9, under=True, floor=220)
            out.append(self.go(p, (g, ang), rh, post=post, ph=i * 1.4, wind=-12 if i < 3 else 0, up=46, down=26, br=-1))
        return out

    def row_get_up(self):
        out = []
        for i, (key, sy) in enumerate((((5, 4), 1.0), ((5, 3), 1.0), ((5, 2), 1.02))):
            f = self.fr()
            a = self.src.get(*key)
            dy = 219 - np.nonzero(a.any(1))[0].max()
            f.world = mat(dy=dy, sy=sy, kx=0.05 * (i - 1), ox=128, oy=219)
            f.draw(self.src.tex(*key), fn=w_wave(1.6, 0.06, i * 1.6, 150, 220))
            f.world = mat()
            self.rimlight(f, -1, None, 0.15 + 0.25 * i)
            P.dust(f, 128, 218, 100, 8, self.steel[1:4], i, 11, under=True, floor=220)
            self.embers(f, 128, 210, 90, 70, 6 + 4 * i, i)
            out.append(self.done(f))
        for i, (dy, lean, hd, g, ang) in enumerate(((30, -14, 8, (88, 160), 150), (14, -4, 0, (90, 146), 152), (2, 4, -6, (92, 138), 156))):
            p = self.stance(dy, 4, lean, hd, 110, 192)
            out.append(self.go(p, (g, ang), -40 - 10 * i, ph=i * 1.6, up=50, down=60, eyes=i > 0, hot=0.3 * i, post=lambda f, m, i=i: self.embers(f, 130, 214, 90, 120, 6 + 5 * i, i), light=(-1, None, 0.3)))
        return out

    # ---- lột xác
    def big(self, k):
        return {"torso": {"sx": 1 + 0.15 * k, "sy": 1 + 0.05 * k}, "pauL": {"dx": -9 * k, "s": 1 + 0.2 * k}, "pauR": {"dx": 9 * k, "s": 1 + 0.2 * k}, "head": {"s": 1 + 0.06 * k}}

    LAVA = [[(120, 56), (132, 74), (124, 92), (130, 116)], [(174, 54), (164, 74), (172, 94), (166, 118)], [(132, 74), (146, 70), (164, 74)], [(124, 92), (112, 104)], [(172, 94), (186, 106)]]

    def stacks(self, f, m, k, i):
        """Ống khói núi lửa mọc sau vai, phun lửa và khói."""
        for j, (x, y, a, L) in enumerate(((120, 62, -118, 40), (138, 52, -104, 48), (160, 52, -78, 48), (178, 60, -62, 42))):
            bx, by = app(m["torso"], (x, y))
            r = math.radians(a)
            tx, ty = bx + math.cos(r) * L * k, by + math.sin(r) * L * k
            for q in range(2):                               # khói
                z = ((i * 0.37 + j * 0.3 + q * 0.5) % 1)
                f.paint(f.ell(tx + 6 * math.sin(i + j + q), max(4, ty - 10 - 14 * z), 3 + 5 * z * k, 3 + 4 * z * k), self.steel[1])
            P.flame(f, tx, ty + 8, 15 * k, min(ty + 6, 24 * k + 5 * math.sin(i * 2 + j)), self.lava, i + j)
            P.tube(f, [(bx, by, 11 * k), ((bx + tx) / 2, (by + ty) / 2, 8.5 * k), (tx, ty, 7.4 * k)], [self.dark, self.fold, self.steel[1]], self.dark, tex="stone", seed=j)
            f.paint(f.ell(tx, ty, 6 * k, 3 * k), self.fire[1])
            f.paint(f.ell(tx, ty, 4 * k, 2 * k), self.fire[3])

    def spikes(self, f, m, k):
        for n, pts in (("pauL", [((104, 60), (84, 44)), ((106, 72), (82, 66)), ((112, 54), (98, 32))]), ("pauR", [((194, 58), (214, 40)), ((198, 70), (220, 62)), ((184, 48), (196, 28))])):
            for a, b in pts:
                A = app(m[n], a)
                B0 = app(m[n], b)
                B = (A[0] + (B0[0] - A[0]) * k, A[1] + (B0[1] - A[1]) * k)
                P.spike(f, A, B, 9, [self.dark, self.fold, self.steel[1], self.fire[1]], self.dark)

    def burn(self, f, m, k, i):
        """Áo choàng cháy thủng từ gấu lên, mép lửa."""
        q = inv(m["body"])
        x = q[0, 0] * f.X + q[0, 1] * f.Y + q[0, 2]
        y = q[1, 0] * f.X + q[1, 1] * f.Y + q[1, 2]
        edge = 206 - 66 * k + 7 * np.sin(x * 0.22 + i * 0.9) + 4 * np.sin(x * 0.57 - i * 1.3)
        cloth = ((f.a == self.dark) | (f.a == self.fold)) & (y > 126) & (y < 206)
        v = y - edge
        net = np.abs(np.sin(x * 0.15 + 1.6 * np.sin(y * 0.14 + i * 0.5) + y * 0.07))
        f.a[cloth & (v > 10) & (net < 0.22)] = self.fire[0]      # lớp vỏ dung nham dưới áo
        f.a[cloth & (v > 10) & (net < 0.13)] = self.fire[1]
        f.a[cloth & (v > 10) & (net < 0.05)] = self.fire[3]
        for lo, hi, c in ((-3, 0, 0), (0, 3, 1), (3, 6, 2), (6, 8, 3), (8, 10, 1)):
            f.a[cloth & (v > lo) & (v <= hi)] = self.fire[c]

    def row_transform(self):
        out = []
        for i in range(6):
            k = i / 5
            s = 2.5 * math.sin(i * 2.6)
            p = merge(self.big(0.5 * k), self.stance(26 - 8 * k, 4 + s, -12 + 14 * k, 14 - 24 * k, 106, 196))
            def pre(f, m, i=i, k=k):
                self.stacks(f, m, max(0.05, k * 0.7), i)
                for j in range(int(9 * k)):
                    P.flame(f, 14 + 28 * j, 219, 30, (24 + 50 * k) * (0.6 + 0.4 * math.sin(j * 1.7 + i * 1.3)), self.lava, i + j)
            def post(f, m, i=i, k=k):
                self.burn(f, m, k, i)
                P.veins(f, m["torso"], self.LAVA, 0.7 + 1.5 * k, self.fire[1], self.fire[3])
                P.veins(f, m["head"], [[(146, 24), (142, 36), (148, 48)]], 0.6 + k, self.fire[1], self.fire[3])
                self.embers(f, 128, 216, 120, 210, int(6 + 22 * k), i)
                P.debris(f, 148, 130, int(8 * k), 90, 0.9, self.coal, self.dark, i)
            out.append(self.go(p, None, (200 - 34 * k + 30 * max(0, k - 0.5) * 2, 130 - 10 * k), lh=(98 + 30 * k - 40 * max(0, k - 0.5) * 2, 132 - 12 * k), pre=pre, post=post, ph=i * 1.4, fur=0.1 + 0.6 * k, eyes=True, armhot=k > 0.6, w=1 + 0.1 * k, light=(-1, None, 0.3 + 0.6 * k)))
        return out

    def molten(self, f, m, i, t):
        P.veins(f, m["torso"], self.LAVA, 2.0 + 0.4 * math.sin(t), self.fire[1], self.fire[3])
        self.burn(f, m, 0.92 + 0.05 * math.sin(t), i)

    def row_transform2(self):
        out = []
        for i in range(6):
            k = (0.3, 0.6, 0.9, 1, 1, 1)[i]
            p = merge(self.big(k), self.stance((24, 10, 12, 14, 13, 13)[i], 2, (-8, 2, 8, 8, 5, 2)[i], (12, -4, -14, -14, -8, -2)[i], 102, 200))
            def pre(f, m, i=i, k=k):
                for j in range(9):
                    P.flame(f, 18 + 27 * j, 219, 24, (40 + 60 * math.sin(j * 1.9 + i * 1.4) ** 2) * (1.1 - 0.1 * i), self.lava, i + j)
                if i in (2, 3):
                    x, y = app(m["torso"], (147, 92))
                    for j in range(14):
                        a = 2 * math.pi * j / 14 + i * 0.22
                        P.spike(f, (x + math.cos(a) * 40, y + math.sin(a) * 40), (x + math.cos(a) * 112, max(3, y + math.sin(a) * 112)), 8, self.lava[1:], 0, j)
                self.stacks(f, m, 0.5 + 0.5 * k, i)
                self.spikes(f, m, k)
            def post(f, m, i=i, k=k):
                self.molten(f, m, i, i)
                self.embers(f, 128, 216, 122, 210, 26, i)
            hl = ((84, 150), (66, 122), (52, 100), (48, 92), (50, 98), (56, 112))[i]
            out.append(self.go(p, None, (296 - hl[0] - (i == 0) * 20, hl[1] + 2), lh=hl, pre=pre, post=post, ph=i * 1.6, fur=k, eyes=True, armhot=True, w=1.12 + 0.1 * k, light=(-1, (self.fire[2], self.fire[1]), 0.95)))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            p = merge(self.big(1), self.stance(13 + 3 * math.sin(t), 4 + 3 * math.cos(t), 2 + 4 * math.sin(t + 0.6), -2 + 4 * math.sin(t + 1.4), 102, 200))
            def pre(f, m, i=i, t=t):
                for j in range(7):
                    P.flame(f, 24 + 35 * j, 219, 22, 20 + 20 * math.sin(j * 1.9 + t) ** 2, self.lava, t + j)
                self.stacks(f, m, 1.0, i)
                self.spikes(f, m, 1.0)
            def post(f, m, i=i, t=t):
                self.molten(f, m, i, t)
                self.embers(f, 128, 216, 120, 200, 16, i)
            out.append(self.go(p, ((72 + 5 * math.cos(t), 136 + 6 * math.sin(t)), 138 + 6 * math.sin(t + 1)), (222 + 4 * math.cos(t), 130 - 8 * math.sin(t)), pre=pre, post=post, ph=t, fur=0.8 + 0.2 * math.sin(t), eyes=True, armhot=True, w=1.2, hot=1, hs=1.2, up=46, down=40, light=(-1, (self.fire[2], self.fire[1]), 0.95)))
        return out
