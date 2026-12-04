"""Chronos Khepri: pháp sư thời gian. Xoay gậy đồng hồ, tua ngược, lột xác thành bọ hung mặt trời. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Puppet, Source, Unit, app, erode, keys, mat, merge, mul, noise, w_wave

UID = "chronos_khepri"
SUN = [(255, 222, 115), (255, 250, 220)]
VIO = [(115, 57, 180), (172, 98, 238), (222, 180, 255)]

PARTS = [
    dict(name="foreL", poly=[(63, 82), (81, 82), (86, 89), (101, 87), (103, 105), (86, 108), (80, 106), (64, 106)], pivot=(98, 97), parent="upL", z=9, joint=7),
    dict(name="staff", poly=[(40, -2), (104, -2), (106, 62), (88, 66), (82, 80), (80, 104), (79, 140), (75, 180), (71, 224), (58, 224), (62, 190), (66, 140), (66, 104), (68, 66), (40, 62)], pivot=(74, 94), parent="foreL", z=-9),
    dict(name="foreR", poly=[(166, 93), (180, 85), (186, 100), (188, 112), (192, 128), (190, 142), (178, 140), (168, 132), (168, 112)], pivot=(173, 90), parent="upR", z=9, joint=7),
    dict(name="glass", poly=[(130, 99), (152, 98), (160, 131), (138, 136)], pivot=(142, 100), parent="body", z=6),
    dict(name="head", poly=[(114, 18), (124, 12), (142, 16), (148, 30), (160, 44), (162, 56), (152, 61), (142, 57), (124, 55), (114, 50), (117, 40), (112, 30)], pivot=(130, 56), parent="torso", z=6),
    dict(name="upL", poly=[(92, 88), (99, 72), (106, 60), (119, 68), (113, 90), (103, 106), (94, 104)], pivot=(108, 70), parent="torso", z=3, joint=6,
         patch=[(94, 104), (94, 86), (104, 62), (120, 66), (114, 92), (104, 106)]),
    dict(name="upR", poly=[(151, 60), (168, 55), (174, 72), (184, 84), (182, 92), (168, 97), (158, 84), (150, 72)], pivot=(159, 64), parent="torso", z=7, joint=6,
         patch=[(152, 78), (152, 58), (168, 54), (176, 74), (184, 88), (170, 97)]),
    dict(name="footL", poly=[(76, 204), (94, 194), (112, 194), (116, 218), (76, 218)], pivot=(106, 198), parent="shinL", z=-1, joint=4, cap=True),
    dict(name="shinL", poly=[(94, 162), (112, 160), (113, 197), (96, 199)], pivot=(104, 164), parent="thighL", z=-1, joint=6,
         patch=[(95, 198), (93, 160), (112, 156), (113, 197)]),
    dict(name="thighL", poly=[(94, 140), (112, 136), (112, 160), (94, 162)], pivot=(106, 138), parent="body", z=-2, joint=6, nohole=True,
         patch=[(92, 164), (94, 134), (114, 134), (114, 164)]),
    dict(name="footR", poly=[(152, 206), (164, 197), (178, 204), (178, 222), (152, 222)], pivot=(165, 202), parent="shinR", z=-1, joint=4, cap=True),
    dict(name="shinR", poly=[(152, 168), (170, 166), (174, 204), (154, 206)], pivot=(161, 170), parent="thighR", z=-1, joint=6,
         patch=[(153, 204), (152, 164), (170, 164), (174, 202)]),
    dict(name="thighR", poly=[(150, 144), (168, 144), (170, 166), (152, 168)], pivot=(158, 142), parent="body", z=-2, joint=6, nohole=True,
         patch=[(149, 168), (148, 138), (168, 138), (172, 168)]),
    dict(name="torso", poly=[(94, 50), (172, 50), (172, 90), (156, 102), (108, 106), (98, 104)], pivot=(130, 104), parent="body", z=4, joint=12, cap=True,
         patch=[(106, 60), (120, 48), (150, 50), (166, 60), (170, 84), (156, 102), (108, 104), (100, 88)]),
]
LIMBS = {
    "legL": ("thighL", "shinL", "footL", (106, 202)),
    "legR": ("thighR", "shinR", "footR", (165, 206)),
    "armL": ("upL", "foreL", None, (74, 94)),
    "armR": ("upR", "foreR", None, (181, 122)),
}


class Khepri(Unit):
    uid = UID
    foot = 218
    floor_cut = 5
    limbs = LIMBS

    def __init__(self):
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=[(156, 41, 82), (222, 106, 139), (230, 172, 205)], accents=SUN + VIO)
        p = self.pal = self.src.pal
        self.dark = p.near((32, 16, 24))
        self.gold = p.ramp((32, 16, 24), (90, 41, 32), (156, 90, 49), (222, 156, 90), (246, 205, 106), (246, 230, 222))
        self.robe = p.ramp((32, 16, 24), (82, 41, 98), (82, 41, 98), (148, 98, 148))
        self.sand = p.ramp((156, 90, 49), (222, 156, 90), (246, 205, 106), (246, 213, 156))
        self.sun = [p.near(c) for c in SUN]
        self.vio = [p.near(c) for c in VIO]
        self.clock = [self.gold[2], self.gold[3], self.gold[4], self.sun[0]]
        self.pup = Puppet(self.src.get(0, 0), PARTS, body_pivot=(130, 140), dark=self.dark, first=("foreL", "staff", "foreR", "glass"),
                          first_hull=[(96, 90), (106, 70), (164, 70), (172, 92), (172, 138), (134, 138), (104, 110)], body_also=[(104, 84), (158, 84), (166, 112), (98, 112)])
        g = lambda c: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
        dk = p.near((82, 41, 98))
        self.ghost = np.array([0] + [dk if g(c) < 50 else self.vio[0] if g(c) < 110 else self.vio[1] if g(c) < 190 else self.vio[2] for c in p.rgb[1:]] + [0] * (256 - len(p.rgb)), np.uint8)
        # nổi giận: áo tím hoá vàng cháy, da kim loại sáng lên
        self.flare = p.lut(pairs=[(p.near((82, 41, 98)), self.vio[0]), (p.near((148, 98, 148)), self.vio[1]), (p.near((246, 213, 156)), self.sun[1]), (p.near((246, 205, 106)), self.sun[0]), (p.near((172, 148, 156)), self.sun[1])])

    # ---- cọ riêng
    def staff(self, f, grip, ang, up=58, down=112, spin=0.0, glow=0.0, flip=0.0, r=23):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        at = lambda d, n=0: (grip[0] + ux * d - uy * n, grip[1] + uy * d + ux * n)
        P.tube(f, [(*at(-down), 1.2), (*at(-down + 10), 2.4), (*at(0), 2.6), (*at(up - r + 2), 2.6)], self.gold, self.dark, tex="ring", n=100)
        for d in (up - r - 4, up - r - 12):
            P.tube(f, [(*at(d, -7), 2.2), (*at(d, 7), 2.2)], self.gold, self.dark)
        c = at(up)
        P.gear(f, *c, r, 4.4, self.gold[2:], self.dark, rot=spin)
        P.gear(f, *c, r - 6, 2.6, self.gold[1:5], self.dark, rot=-spin)
        for j in range(4):
            b = math.radians(spin + ang + 90 * j)
            q = (c[0] + math.cos(b) * (r + 3), c[1] + math.sin(b) * (r + 3))
            f.paint(f.ell(*q, 4.4, 4.4), self.dark)
            f.paint(f.ell(*q, 3.4, 3.4), self.gold[3])
            f.paint(f.ell(q[0] - 1, q[1] - 1, 1.6, 1.6), self.gold[5])
        self.hourglass(f, *c, 9, ang + 90 + flip, 0.5)
        if glow:
            f.paint(f.ell(*c, 4 * glow, 4 * glow), self.sun[1])
        return c

    def hourglass(self, f, cx, cy, s, rot=0.0, fill=0.5, big=False):
        """Đồng hồ cát: hai chóp, cát còn ở trên theo fill."""
        ro = math.radians(rot)
        c, n = math.cos(ro), math.sin(ro)
        q = lambda x, y: (cx + x * c - y * n, cy + x * n + y * c)
        for y0 in (-1, 1):
            f.paint(f.poly([q(-s * 0.78, y0 * s), q(s * 0.78, y0 * s), q(s * 0.14, 0), q(-s * 0.14, 0)]), self.robe[1] if big else self.gold[1])
            if big:
                f.paint(f.poly([q(-s * 0.72, y0 * s), q(-s * 0.4, y0 * s), q(-s * 0.04, 0), q(-s * 0.12, 0)]), self.vio[0])
                f.paint(f.poly([q(-s * 0.62, y0 * s), q(-s * 0.54, y0 * s), q(-s * 0.07, 0), q(-s * 0.1, 0)]), self.vio[2])
        t = fill
        f.paint(f.poly([q(-s * 0.7 * t, -s * t), q(s * 0.7 * t, -s * t), q(0, 0)]), self.sand[2])
        b = 1 - fill * 0.8
        f.paint(f.poly([q(-s * 0.7, s * 0.96), q(s * 0.7, s * 0.96), q(s * 0.1, s * (1 - b)), q(-s * 0.1, s * (1 - b))]), self.sand[3])
        f.paint(f.poly([q(-s * 0.06, -s * 0.2), q(s * 0.06, -s * 0.2), q(s * 0.06, s * 0.8), q(-s * 0.06, s * 0.8)]), self.sun[1])
        w = max(1.0, s * 0.1)
        for y0 in (-1, 1):
            P.tube(f, [(*q(-s * 0.95, y0 * s), w * 1.3), (*q(s * 0.95, y0 * s), w * 1.3)], self.gold[1:], self.dark if big else 0)
        if big:
            for x0 in (-1, 1):
                P.tube(f, [(*q(x0 * s * 0.9, -s), w * 0.8), (*q(x0 * s * 0.9, s), w * 0.8)], self.gold[1:], self.dark)

    def dial(self, f, cx, cy, r, h, mn, k=1.0, under=False, cols=None):
        """Mặt đồng hồ lớn: vành, vạch, hai kim (độ)."""
        cols = cols or self.clock
        P.gear(f, cx, cy, r, 5.5, cols, 0, ticks=12, under=under)
        P.gear(f, cx, cy, r * 0.72, 2.2, cols[:3], 0, under=under)
        for j in range(12):
            a = math.radians(30 * j)
            P.web_line(f, [(cx + math.cos(a) * r * 0.76, cy + math.sin(a) * r * 0.76), (cx + math.cos(a) * r * 0.9, cy + math.sin(a) * r * 0.9)], cols[-1], 1.6 if j % 3 == 0 else 0.8, under)
        for an, L, w in ((h, 0.46, 2.6), (mn, 0.68, 1.6)):
            a = math.radians(an)
            P.spike(f, (cx - math.cos(a) * 6, cy - math.sin(a) * 6), (cx + math.cos(a) * r * L, cy + math.sin(a) * r * L), w * 1.6, self.gold[2:], 0, under=under)

    def swirl(self, f, cx, cy, r, n, ph, col=None, h=0.34, under=False):
        for j in range(n):
            a = ph + j * 2.4
            q = r * (0.5 + 0.5 * float(noise(j, 1, 3)))
            x, y = cx + math.cos(a) * q, cy + math.sin(a) * q * h
            f.paint(f.ell(x, y, 2.6 * (0.5 + float(noise(j, 2, 3))), 1.5, math.degrees(a) + 90), (col or self.sand)[j % len(col or self.sand)], under=under)

    def wings(self, f, m, k, beat=0.0, under=False):
        """Cánh bọ hung mở theo k: cánh màng tím xoè ngang, cánh cứng vàng úp phía trên."""
        t = m["torso"]
        for s in (-1, 1):
            x, y = app(t, (132 + s * 16, 72))
            for j in range(6):
                e = -34 + j * 19 + 7 * beat * (1 - j / 6)
                a = math.radians(-90 + s * (90 + e * (0.35 + 0.65 * k) - 40 * (1 - k)))
                L = (104 - abs(j - 2.4) * 9) * (0.35 + 0.65 * k)
                tx = min(250, max(6, x + math.cos(a) * L))
                ty = min(212, max(8, y + math.sin(a) * L))
                P.feather(f, (x, y), (tx, ty), 12 * (0.5 + 0.5 * k), [self.robe[1], self.vio[0], self.vio[0], self.vio[1]], self.dark, bend=-s * 5, under=under)
            a = math.radians(-90 + s * (18 + 42 * k + 5 * beat))
            L = 74 * (0.5 + 0.5 * k)
            tx, ty = x + math.cos(a) * L, max(8, y - 6 + math.sin(a) * L)
            P.feather(f, (x, y - 2), (tx, ty), 15 * (0.6 + 0.4 * k), self.gold[1:5], self.dark, bend=s * 9, under=under)
            for q in (0.34, 0.54, 0.74):
                px, py = x + (tx - x) * q + s * 3, y - 2 + (ty - y + 2) * q + 2
                f.paint(f.ell(px, py, 3.4, 3.4), self.dark)
                f.paint(f.ell(px, py, 2.2, 2.2), self.sun[0])

    def halo(self, f, m, r, ph=0.0, rays=12):
        x, y = app(m["head"], (132, 38))
        for j in range(rays):
            a = 2 * math.pi * j / rays + ph
            L = r * (1.42 if j % 2 else 1.22)
            P.spike(f, (x + math.cos(a) * r, y + math.sin(a) * r), (x + math.cos(a) * L, max(1, y + math.sin(a) * L)), 4, [self.gold[3], self.sun[0], self.sun[1]], 0, j)
        P.gear(f, x, y, r, 4, [self.gold[3], self.gold[4], self.sun[0], self.sun[1]], self.dark)
        P.gear(f, x, y, r - 6, 2, [self.gold[3], self.sun[0]], 0)

    def eyes(self, f, m, hot=False):
        a, b = (self.vio[2], self.sun[1]) if not hot else (self.sun[0], self.sun[1])
        for p in ((125, 35), (135, 36)):
            x, y = app(m["head"], p)
            f.paint(f.ell(x, y, 3.0, 1.8, 8), a)
            f.paint(f.ell(x, y, 1.4, 1.0), b)

    def cape(self, f, m, ph, wind, flap):
        """Áo choàng vẽ lại bằng mảnh vải, che chỗ hở sau lưng khi tay và thân đổi dáng."""
        a, b = app(m["torso"], (106, 74)), app(m["torso"], (164, 70))
        c, d = app(m["body"], (92, 186)), app(m["body"], (186, 184))
        w = wind * 0.9
        P.drape(f, a, b, (c[0] - w * 0.3, min(212, c[1])), (min(246, max(d[0] - w, d[0] - 6)), min(208, d[1] - abs(w) * 0.2)), self.robe[:3], self.dark, n=9, bend=(6 - w * 0.2, 8), ragged=10, ph=ph * 0.5, flap=flap * 0.7, seed=5, under=True)

    def go(self, p, st=None, pre=None, post=None, ph=0.0, flap=4.0, wind=0.0, **kw):
        """st = (tay cầm, góc gậy, từ khoá cho staff)."""
        inter = list(kw.pop("inter", []))
        if st:
            grip, ang, opt = st[0], st[1], (st[2] if len(st) > 2 else {})
            p = merge({"ik": {"armL": (*grip, opt.get("bend", 1))}}, p)
            o2 = {k: v for k, v in opt.items() if k != "bend"}
            inter.append((8.5, lambda f, m: self.staff(f, grip, ang, **o2)))
        wav = w_wave(flap, 0.05, ph, 120, 200)
        fns = {"body": (lambda x, y: (lambda a, b: (a + wind * np.clip((b - 120) / 80, 0, 1) ** 1.5, b))(*wav(x, y)))}
        p = merge({"glass": {"r": 10 * math.sin(ph) - wind * 0.4}}, p)
        inter.append((-8, lambda f, m: self.cape(f, m, ph, wind, flap)))
        return self.shot(p, pre=pre, post=post, fns=kw.pop("fns", fns), inter=inter, hide=("staff", *kw.pop("hide", ())), **kw)

    def ghosts(self, pose, offs, solve=True):
        """Tàn ảnh tím của chính dáng này, lệch theo offs."""
        def fn(f, m):
            q = self.pup.solve(merge({}, pose), self.limbs)
            keep = f.world
            for dx, dy in offs:
                f.world = mul(mat(dx=dx, dy=dy), keep)
                self.pup.draw(f, q, hide=("staff",), lut=self.ghost, rim=False)
            f.world = keep
        return fn

    ST = {"ik": {"legL": (106, 202), "legR": (165, 206)}}

    # ---- hàng
    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            lx, ly = 102 + 14 * math.cos(t), 202 - 10 * max(0, math.sin(t))
            rx, ry = 160 + 14 * math.cos(t + math.pi), 206 - 10 * max(0, math.sin(t + math.pi))
            p = {"body": {"dx": -3, "dy": 2 * abs(math.cos(t)), "r": -1.5}, "torso": -3 + 2 * math.sin(t), "head": 2 - 2 * math.sin(t), "upR": -10 * math.cos(t), "foreR": -8 * math.cos(t),
                 "ik": {"legL": (lx, ly, 1, -12 * max(0, math.sin(t))), "legR": (rx, ry, 1, -12 * max(0, math.sin(t + math.pi)))}}
            g = (72 + 8 * math.cos(t), 94 - 8 * max(0, math.sin(t)))
            out.append(self.go(p, (g, 272 + 8 * math.cos(t), {"spin": i * 10}), ph=t, flap=5, wind=-4, post=(lambda f, m, x=lx: P.dust(f, x - 8, 217, 22, 6, self.sand, 2, 6, under=True, floor=219)) if i == 0 else None))
        return out

    def row_dash(self):
        """Lướt trên cát, để lại tàn ảnh."""
        data = [(6, 8, 12, (84, 110), 300), (2, 12, -14, (66, 108), 236), (4, 10, -24, (58, 122), 200), (0, 4, -29, (54, 112), 190), (2, 8, -22, (60, 104), 206), (0, 8, 6, (62, 96), 256)]
        out = []
        for i, (dx, dy, lean, g, ang) in enumerate(data):
            fly = i in (2, 3, 4)
            p = {"body": {"dx": dx + (14 if fly else 0), "dy": dy - (10 if fly else 0)}, "torso": lean, "head": -lean * 0.5, "upR": -40 - 8 * (i % 2) if fly else 10, "foreR": -20 if fly else 0,
                 "ik": {"legL": (116, 198, 1, 20) if fly else (100, 202), "legR": (172, 196, 1, 30) if fly else (170, 206)}}
            g = (g[0] + (14 if fly else 0), g[1])
            p = merge(p, {"upR": -14 * (i == 3), "foreR": -26 * (i == 4)})
            def pre(f, m, i=i, p=p, fly=fly, g=g):
                if fly:
                    self.ghosts(merge(p, {"ik": {"armL": (*g, 1)}}), [(44, 0), (24, 0)])(f, m)
            def post(f, m, i=i):
                if i:
                    P.dust(f, (190, 176, 180, 184, 176)[i - 1], 218, 60, (10, 14, 18, 16, 12)[i - 1], self.sand, i, 11, under=True, floor=219)
                if i in (2, 3, 4):
                    self.swirl(f, 160, 206, 84, 16, i * 0.9, h=0.16)
            out.append(self.go(p, (g, ang, {"spin": i * 30, "up": 46 if fly else 54, "r": 20, "down": 90}), pre=pre, post=post, ph=i * 1.7, flap=7, wind=-26 if fly else 0))
        return out

    def row_leap(self):
        """Bay lên bằng cát xoáy, đáp xuống nện gậy."""
        out = []
        data = [(26, 0, -10, (72, 112), 268), (-2, 0, 4, (74, 84), 262), (-12, 0, 8, (84, 82), 282), (-14, 0, 4, (90, 84), 304), (-2, -6, -18, (58, 88), 220), (30, -4, -26, (62, 128), 190)]
        for i, (dy, dx, lean, g, ang) in enumerate(data):
            air = i in (1, 2, 3, 4)
            p = {"body": {"dy": dy, "dx": dx}, "torso": lean, "head": -lean * 0.4, "upR": (10, -40, -60, -66, -30, -20)[i], "foreR": (0, -30, -40, -44, -10, 0)[i],
                 "ik": {"legL": (112, 196 + dy * 0.4, 1, 30) if air else (94, 202), "legR": (150, 198 + dy * 0.4, 1, 40) if air else (174, 206)}}
            def pre(f, m, i=i, air=air):
                if air:
                    for j in range(5):                  # cột cát xoáy dưới chân
                        P.ring(f, 130 + 5 * math.sin(i + j), 216 - j * 8, 52 - j * 8, 9 - j, 4, (self.sand[0], self.sand[2]), gap=60, rot=i * 50 + j * 40)
            def post(f, m, i=i, air=air):
                if air:
                    self.swirl(f, 130, 190, 76, 18, i * 1.2, h=0.4)
                if i == 5:
                    P.dust(f, 120, 218, 108, 18, self.sand, 4, 14, under=True, floor=219)
                    P.debris(f, 90, 206, 8, 70, 0.8, self.sand, self.dark, 4, under=True)
            out.append(self.go(p, (g, ang, {"spin": i * 40, "glow": 0.8 if i > 2 else 0, "up": 54, "down": 100}), pre=pre, post=post, ph=i * 1.2, flap=8, wind=10 if i < 4 else -16))
        return out

    def row_slam(self):
        """Hai tay giơ gậy, bổ mặt đồng hồ xuống đất."""
        data = [(6, 2, 4, (84, 92), 290, (150, 100)), (12, 4, 10, (104, 66), 330, (150, 70)), (16, 6, 15, (122, 60), 348, (162, 58)), (12, -4, -14, (70, 84), 220, (112, 84)), (30, -8, -30, (70, 148), 148, (106, 132)), (28, -6, -26, (72, 146), 150, (108, 130))]
        out = []
        for i, (dy, dx, lean, g, ang, ra) in enumerate(data):
            p = {"body": {"dy": dy, "dx": dx}, "torso": lean, "head": -lean * 0.4, "ik": {"legL": (94, 202), "legR": (174, 206), "armR": (*ra, -1 if i < 3 else 1)}}
            def pre(f, m, i=i):
                if i == 3:
                    P.crescent(f, 120, 110, 100, -30, -150, 24, [self.gold[3], self.sun[0], self.sun[1]])
                if i >= 4:
                    P.ring(f, 46, 216, 46 + 16 * (i - 4), 9 + 3 * (i - 4), 4, (self.gold[3], self.sun[0]))
            def post(f, m, i=i):
                if i >= 4:
                    P.dust(f, 54, 218, 56, 18, self.sand, i, 10, under=True, floor=219)
                    P.debris(f, 50, 200, 9, 60, 1.0, self.sand, self.dark, i)
                    P.star(f, 34, 176, 20 if i == 4 else 12, (self.sun[0], self.sun[1]))
                    P.crack(f, [(10, 217), (26, 213), (44, 218), (62, 214), (84, 219), (104, 216)], 1.4, self.dark)
            out.append(self.go(p, (g, ang, {"spin": i * 25, "glow": (0, 0.6, 1, 1, 1, 0.5)[i], "up": 56, "down": 84}), pre=pre, post=post, ph=i, flap=6, wind=(-4, -8, -10, 18, 22, 12)[i]))
        return out

    def row_roar(self):
        data = [(10, -8, 8), (0, 4, -8), (-2, 8, -14), (-2, 9, -15), (-2, 8, -13), (4, 2, -4)]
        out = []
        for i, (dy, lean, hd) in enumerate(data):
            k = (0, 0.5, 1, 1, 1, 0.5)[i]
            p = {"body": {"dy": dy}, "torso": lean, "head": hd, "ik": {"legL": (98, 202), "legR": (172, 206), "armR": (180 + 26 * k, 124 - 54 * k, -1)}}
            g = (74 - 8 * k, 100 - 14 * k)
            def pre(f, m, i=i, k=k):
                if k:
                    self.dial(f, 132, 84, 46 + 34 * k, 40 * i, -90 + 30 * i, k)
            def post(f, m, i=i, k=k):
                x, y = app(m["head"], (124, 46))
                if k == 1:
                    f.paint(f.ell(x, y, 3.6, 4.4), self.dark)
                    f.paint(f.ell(x, y + 1, 2, 2.4), self.vio[2])
                    for j in range(3):
                        P.crescent(f, x, y, 26 + 13 * j + 4 * (i % 3), 150, 214, 4.4 - j, [self.gold[3], self.sun[0], self.sun[1]], taper=0.5)
                    self.eyes(f, m)
                    self.swirl(f, 132, 200, 104, 18, i, h=0.18)
                    P.dust(f, 132, 218, 92, 12, self.sand, i, 12, under=True, floor=219)
            out.append(self.go(p, (g, 270 - 6 * k, {"spin": i * 40, "glow": k}), pre=pre, post=post, ph=i * 1.3, flap=4 + 4 * k))
        return out

    def row_windup_a(self):
        data = [(2, 2, (78, 96), 284), (8, 10, (104, 96), 318), (12, 16, (128, 92), 340), (14, 20, (140, 90), 352), (15, 22, (146, 89), 358), (15, 23, (148, 88), 2)]
        out = []
        for i, (dy, lean, g, ang) in enumerate(data):
            p = {"body": {"dy": dy, "dx": -2 + i}, "torso": lean * 0.8, "head": -lean * 0.7, "ik": {"legL": (92, 202), "legR": (174, 206), "armR": (g[0] + 34, g[1] + 2, 1)}}
            def post(f, m, i=i, g=g, ang=ang):
                if i >= 2:
                    a = math.radians(ang)
                    x, y = g[0] + math.cos(a) * 56, g[1] + math.sin(a) * 56
                    self.swirl(f, x, y, 34, 5 + 2 * i, i * 1.1, col=self.vio, h=0.9)
                    self.eyes(f, m)
            out.append(self.go(p, (g, ang, {"spin": i * 45, "glow": i / 5, "up": 56, "down": 88, "bend": -1}), post=post, ph=-i * 0.8, flap=5, wind=-i * 2))
        return out

    def row_swing_a(self):
        """Vung gậy quét ngang."""
        data = [(14, 18, 4, (142, 92), 8, 0), (14, 4, -2, (112, 112), 62, 1), (16, -14, -8, (84, 124), 124, 1), (16, -24, -10, (66, 112), 176, 1), (12, -18, -8, (64, 96), 214, 1), (6, -4, -2, (72, 96), 250, 0)]
        out = []
        for i, (dy, lean, dx, g, ang, fx) in enumerate(data):
            p = {"body": {"dy": dy, "dx": dx}, "torso": lean * 0.8, "head": -lean * 0.5, "ik": {"legL": (88, 202), "legR": (178, 206), "armR": (g[0] + (34 if i < 3 else 60), g[1] + (0 if i < 3 else 20), 1)}}
            def pre(f, m, i=i):
                if i in (1, 2, 3, 4):
                    a0, a1 = [(0, 60), (14, 122), (50, 174), (110, 212)][i - 1]
                    P.crescent(f, 112, 112, 104, a0, a1, 24 if i < 4 else 14, [self.vio[0], self.vio[1], self.gold[4], self.sun[1]], squash=0.86)
            def post(f, m, i=i):
                if i in (2, 3):
                    P.dust(f, 70, 218, 60, 12, self.sand, i, 9, under=True, floor=219)
                    self.swirl(f, 90, 170, 70, 12, i, col=self.vio, h=0.5)
            out.append(self.go(p, (g, ang, {"spin": i * 60, "glow": 1 if 0 < i < 5 else 0.3, "up": 56, "down": 80}), pre=pre, post=post, ph=i * 1.4, flap=7, wind=(-8, 8, 20, 24, 14, 4)[i]))
        return out

    def row_windup_b(self):
        """Xoay gậy như cối xay trước ngực."""
        out = []
        for i in range(6):
            sp = (0, 50, 130, 230, 340, 470)[i]
            k = i / 5
            p = {"body": {"dy": 4 + 8 * k, "dx": 2 * k}, "torso": 2 + 5 * k, "head": -4 * k, "ik": {"legL": (96, 202), "legR": (174, 206), "armR": (112, 104 - 4 * k, 1)}}
            g = (88, 104)
            def pre(f, m, i=i):
                if i >= 2:
                    P.ring(f, 88, 104, 70, 70, 3 + i, (self.vio[0], self.vio[1], self.gold[4]), gap=72, rot=-i * 50)
            def post(f, m, i=i, sp=sp):
                if i >= 1:                              # vệt quay của hai đầu gậy
                    for o in (0, 180):
                        P.crescent(f, 88, 104, 66, 270 + sp + o - 74, 270 + sp + o, 9 + i, [self.gold[2], self.gold[4], self.sun[1]], taper=1.3)
                if i >= 3:
                    self.swirl(f, 88, 104, 66, 10, i, h=1.0)
                    P.dust(f, 110, 218, 80, 10, self.sand, i, 10, under=True, floor=219)
            out.append(self.go(p, (g, 270 + sp, {"spin": sp, "up": 48, "down": 64, "r": 19, "glow": k}), pre=pre, post=post, ph=i * 1.5, flap=5 + i * 0.5, wind=4))
        return out

    def row_swing_b(self):
        """Đâm mặt đồng hồ tới trước, vành đồng hồ bắn ra."""
        data = [(12, 10, 6, (112, 108), 196), (14, -16, -8, (58, 116), 182), (18, -28, -12, (40, 124), 180), (18, -28, -12, (42, 124), 180), (12, -16, -8, (58, 116), 190), (6, -2, -2, (74, 102), 238)]
        out = []
        for i, (dy, lean, dx, g, ang) in enumerate(data):
            shot = i in (1, 2, 3, 4)
            dx2 = dx + (30 if shot else 0)
            g = (g[0] + (30 if shot else 0), g[1])
            p = {"body": {"dy": dy, "dx": dx2}, "torso": lean, "head": -lean * 0.4, "ik": {"legL": (92 + (16 if shot else 0), 202), "legR": (184 if shot else 174, 206, 1, 14 if shot else 0), "armR": (g[0] + 44, g[1] - 2, 1)}}
            def pre(f, m, i=i, g=g):
                if shot:
                    q = (1, 2, 3, 4).index(i)
                    for j in range(3):
                        r = 20 + 11 * j + 7 * q
                        P.ring(f, g[0] - 46 - 5 * q + j * 6, g[1], r * 0.36, r, 4, (self.gold[3], self.sun[0], self.sun[1]) if j == q % 3 else (self.vio[0], self.vio[1]), gap=40, rot=i * 30 + j * 20)
            def post(f, m, i=i):
                if i in (2, 3):
                    P.dust(f, 190, 218, 44, 12, self.sand, i, 8, under=True, floor=219)
            out.append(self.go(p, (g, ang, {"spin": i * 70, "glow": 1.2 if shot else 0.2, "up": 42, "down": 66, "r": 19}), pre=pre, post=post, ph=i * 1.4, flap=6, wind=-18 if shot else 0))
        return out

    def row_special_a(self):
        """Dựng mặt đồng hồ khổng lồ, hai tay kéo kim."""
        out = []
        for i in range(6):
            k = (0.15, 0.4, 0.65, 0.85, 1.0, 1.0)[i]
            p = {"body": {"dy": 2 - 4 * k}, "torso": 6 * k, "head": -8 * k, "ik": {"legL": (100, 202), "legR": (170, 206), "armR": (184 + 24 * k, 122 - 72 * k, -1)}}
            g = (74 - 6 * k, 98 - 6 * k + 3 * math.sin(i * 2))
            p = merge(p, {"torso": 4 * math.sin(i * 1.9), "body": {"dy": 3 * math.cos(i * 1.6)}})
            def pre(f, m, i=i, k=k):
                self.dial(f, 132, 98, 28 + 62 * k, -90 + 60 * k * i * 0.4, -90 + 45 * i, k)
                if k > 0.6:
                    self.dial(f, 132, 96, 60, 90 - 20 * i, 30 * i, k, cols=[self.vio[0], self.vio[1], self.vio[2]])
            def post(f, m, i=i, k=k):
                self.swirl(f, 132, 212, 90 * k, 14, i * 0.8, h=0.12)
                if i > 1:
                    self.eyes(f, m)
                    x, y = app(m["foreR"], (182, 128))
                    P.star(f, x, y, 6 + 8 * k, (self.sun[0], self.sun[1]))
            out.append(self.go(p, (g, 268, {"spin": i * 40, "glow": k}), pre=pre, post=post, ph=i, flap=5))
        return out

    def row_special_a2(self):
        """Búng ngón tay: kim chập vào nhau, thời gian ngừng."""
        out = []
        for i in range(6):
            k = (1, 1, 1, 0.95, 0.7, 0.35)[i]
            hit = i in (1, 2)
            p = {"body": {"dy": (-2, 6, 4, 4, 2, 0)[i], "dx": (0, -6, -6, -4, -2, 0)[i]}, "torso": (8, -12, -14, -10, -4, 0)[i], "head": (-10, 4, 5, 4, 2, 0)[i],
                 "ik": {"legL": (94, 202), "legR": (174, 206), "armR": ((212, 52, -1), (96, 84, 1), (84, 96, 1), (92, 100, 1), (120, 116, 1), (164, 124, 1))[i]}}
            g = ((68, 92), (70, 100), (70, 104), (70, 102), (72, 98), (74, 94))[i]
            def pre(f, m, i=i, k=k, hit=hit):
                if i < 4:
                    self.dial(f, 132, 98, 92, (60, 182, 180, 180)[i], (140, 178, 180, 180)[i], k)
                else:                                   # mặt đồng hồ vỡ thành từng cung
                    for j in range(6):
                        a = 60 * j + 10 * i
                        o = 8 + 12 * (i - 3)
                        P.gear(f, 132 + math.cos(math.radians(a + 20)) * o, 96 + math.sin(math.radians(a + 20)) * o, 94, 5 * k + 1, self.clock, 0, rot=a, arc=34 * k)
            def post(f, m, i=i, k=k, hit=hit):
                x, y = (60, 96)
                if hit:
                    P.star(f, x, y, 40 if i == 1 else 28, (self.gold[4], self.sun[0], self.sun[1]), thin=0.16)
                    P.ring(f, x, y, 30 + 26 * i, 30 + 26 * i, 3, (self.vio[1], self.vio[2]), gap=30, rot=i * 12)
                if i in (2, 3):
                    for j in range(10):                 # hạt cát đứng khựng giữa không trung
                        f.paint(f.ell(16 + 230 * float(noise(j, 1, 3)), 40 + 150 * float(noise(j, 2, 3)), 2, 2), self.sand[j % 4])
                if i < 4:
                    self.eyes(f, m, hot=True)
            out.append(self.go(p, (g, (266, 252, 250, 252, 258, 266)[i], {"spin": 200 + i * 4, "glow": k}), pre=pre, post=post, ph=2 + i * 0.3, flap=5, wind=(0, 14, 14, 10, 4, 0)[i]))
        return out

    def row_special_b(self):
        """Tua ngược: bước lùi, tàn ảnh tím xếp hàng, kim quay ngược."""
        out = []
        for i in range(6):
            k = i / 5
            t = -2 * math.pi * i / 6
            p = {"body": {"dx": -14 + 30 * k, "dy": 4, "r": 2}, "torso": 8 + 6 * k, "head": -6, "ik": {"legL": (98 + 12 * math.cos(t) + 14 * k, 202 - 9 * max(0, math.sin(t))), "legR": (160 + 12 * math.cos(t + math.pi) + 14 * k, 206 - 9 * max(0, math.sin(t + math.pi))), "armR": (150 + 20 * k, 70 - 6 * k, -1)}}
            g = (66 + 26 * k, 88 - 6 * k)
            pose = merge(p, {"ik": {"armL": (*g, 1)}})
            def pre(f, m, i=i, k=k, pose=pose):
                n = min(3, 1 + i // 2)
                self.ghosts(pose, [(-24 * (j + 1), 0) for j in range(n)][::-1])(f, m)
                self.dial(f, 60 + 20 * k, 60, 34, -90 - 60 * i, -90 - 120 * i, 1, cols=[self.vio[0], self.vio[1], self.vio[2]])
            def post(f, m, i=i):
                self.eyes(f, m)
                for j in range(4):                      # mũi tên tua ngược
                    x = 24 + 22 * j + 4 * i
                    f.paint(f.poly([(x, 190), (x + 10, 183), (x + 10, 197)]), self.vio[1 + (j + i) % 2])
                self.swirl(f, 130, 212, 96, 12, -i, col=self.vio, h=0.1)
            out.append(self.go(p, (g, 270 + 10 * k, {"spin": -i * 70, "glow": 0.8, "flip": -60 * i}), pre=pre, post=post, ph=-i * 1.2, flap=5, wind=20))
        return out

    def row_special_b2(self):
        """Lật chiếc đồng hồ cát khổng lồ trên đầu."""
        out = []
        for i in range(6):
            rot = (0, 30, 90, 150, 180, 180)[i]
            fill = (0.15, 0.15, 0.4, 0.8, 1.0, 0.85)[i]
            p = {"body": {"dy": 34 + (0, 2, 4, 2, 0, 1)[i]}, "torso": (4, 2, -3, 2, 6, 5)[i], "head": (-10, -8, -4, -8, -14, -12)[i], "ik": {"legL": (90, 202), "legR": (178, 206), "armR": (174 + 6 * math.sin(i), 76, -1)}}
            g = (74, 112)
            def pre(f, m, i=i, rot=rot, fill=fill):
                P.gear(f, 140, 58, 52, 3, [self.vio[0], self.vio[1], self.vio[2]], 0, rot=rot, ticks=12)
                self.hourglass(f, 140, 50, 31, rot, fill, big=True)
                for j in range(8):
                    a = 2 * math.pi * j / 8 + math.radians(rot)
                    P.star(f, 140 + math.cos(a) * 64, 62 + math.sin(a) * 56, 6, (self.vio[1], self.sun[1]))
            def post(f, m, i=i):
                self.eyes(f, m, hot=True)
                if i >= 3:
                    for j in range(14):                 # cát đổ xuống quanh người
                        x = 20 + 220 * float(noise(j, i, 3))
                        y = 60 + 150 * float(noise(j, i, 4))
                        f.paint(f.ell(x, y, 1.4, 4.5), self.sand[j % 4])
                    P.dust(f, 130, 218, 108, 12, self.sand, i, 13, under=True, floor=219)
            out.append(self.go(p, (g, 262, {"spin": rot, "glow": 1, "up": 50, "down": 96, "flip": rot}), pre=pre, post=post, ph=i, flap=5))
        return out

    def row_guard(self):
        data = [(4, 0, (80, 100), 262), (10, 4, (84, 112), 250), (12, 6, (84, 114), 244), (16, 12, (92, 116), 248), (11, 5, (82, 112), 243), (13, 8, (86, 114), 246)]
        out = []
        for i, (dy, lean, g, ang) in enumerate(data):
            p = {"body": {"dy": dy, "dx": 4 + (6 if i == 3 else 0)}, "torso": lean, "head": 4, "ik": {"legL": (96, 202), "legR": (176, 206), "armR": (104, 96 if i else 110, 1)}}
            def post(f, m, i=i):
                if i >= 1:
                    k = (0.5, 1, 1, 0.94, 1)[i - 1]
                    self.dial(f, 58, 112, 48 * k, 30 * i, -60 * i, 1, cols=[self.vio[0], self.vio[1], self.vio[2]] if i != 3 else None)
                    P.gear(f, 58, 112, 54 * k, 2.4, [self.gold[3], self.sun[0]], 0, rot=i * 20, teeth=16)
                if i in (3, 5):
                    P.star(f, 36, 106, 26 if i == 3 else 16, (self.sun[0], self.sun[1]))
                    self.swirl(f, 40, 110, 34, 10, i, h=1)
            out.append(self.go(p, (g, ang, {"spin": -i * 30, "up": 54, "down": 92}), post=post, ph=i, flap=4, wind=-10 if i == 3 else -2))
        return out

    def row_grab(self):
        """Bàn tay cát khổng lồ trồi lên, khép lại."""
        data = [(6, 6, (176, 118)), (6, -6, (110, 110)), (10, -18, (92, 108)), (8, -14, (94, 104)), (4, -6, (98, 92)), (2, -2, (100, 86))]
        out = []
        for i, (dy, lean, ra) in enumerate(data):
            p = {"body": {"dy": dy, "dx": 22}, "torso": lean, "head": -lean * 0.4, "ik": {"legL": (110, 202), "legR": (186, 206), "armR": (*ra, 1), "armL": (150, 134, 1)}}
            def pre(f, m, i=i):
                if i >= 1:                              # cổ tay cát
                    h = (60, 110, 110, 118, 122)[i - 1]
                    P.tube(f, [(44, 222, 20), (46, 222 - h * 0.5, 15), (48, 222 - h, 16)], self.sand, self.gold[1], tex="stone", seed=i)
                    P.dust(f, 46, 218, 48, 16, self.sand, i, 9, floor=219)
            def post(f, m, i=i):
                if i >= 1:
                    h = (60, 110, 110, 118, 122)[i - 1]
                    cl = (0, 0, 0.5, 1, 1)[i - 1]
                    P.rock(f, 48, 222 - h, 20, self.sand, self.gold[1], 3)
                    for j in range(5):
                        s = (j - 2) / 2
                        b = -math.pi / 2 + s * 0.8
                        p1 = (48 + s * 14, 222 - h - 4)
                        p2 = (p1[0] + math.cos(b) * 26, p1[1] + math.sin(b) * 26)
                        c = -math.pi / 2 + s * (0.8 - 1.9 * cl) + 0.2 * cl
                        p3 = (p2[0] + math.cos(c) * (24 - 10 * cl), p2[1] + math.sin(c) * (20 - 8 * cl))
                        P.tube(f, [(*p1, 8), (*p2, 6.4), (*p3, 3.4)], self.sand, self.gold[1], tex="stone", seed=j)
                    self.swirl(f, 48, 222 - h, 40, 10, i, h=0.6)
            out.append(self.go(p, ((150, 134), 280, {"spin": i * 10, "up": 60, "down": 80}), pre=pre, post=post, ph=i, flap=4, wind=-6))
        return out

    def row_stagger(self):
        data = [(4, 14, 12, (90, 80), 310, (200, 88)), (6, 22, 18, (96, 64), 330, (212, 76)), (12, 12, 10, (90, 96), 300, (200, 110)), (34, -8, 14, (74, 128), 266, (176, 160)), (42, -16, 20, (74, 136), 264, (170, 168)), (40, -13, 16, (74, 134), 265, (172, 165))]
        out = []
        for i, (dy, lean, hd, g, ang, ra) in enumerate(data):
            p = {"body": {"dy": dy, "dx": 8 if i < 3 else 2, "r": 4 if i == 1 else 0}, "torso": lean, "head": hd, "ik": {"legL": (104, 202 - (8 if i == 1 else 0)), "legR": (182, 206, 1, 20 if i > 2 else 0), "armR": (*ra, -1)}}
            def post(f, m, i=i):
                P.veins(f, m["head"], [[(126, 24), (130, 34), (126, 44)], [(130, 32), (138, 40)]], 1.0, self.sun[0], self.sun[1])
                P.veins(f, m["torso"], [[(120, 66), (128, 80), (122, 92)], [(128, 78), (142, 84)]], 1.2, self.dark)
                if i < 3:
                    P.debris(f, 130, 80, 10, 56 + 26 * i, 0.9, self.gold, self.dark, 9, 1.4, 3.6)
                if i == 0:
                    P.star(f, 106, 78, 24, (self.sun[0], self.sun[1]))
                if i >= 3:
                    self.swirl(f, 130, 212, 70, 10, i, h=0.1)
                    for j in range(5):                  # cát rò từ đồng hồ ở hông
                        x, y = app(m["glass"], (148, 128))
                        f.paint(f.ell(x + j, y + 8 * j, 1.4, 3), self.sand[j % 4])
            out.append(self.go(p, (g, ang, {"spin": -i * 20, "up": 54, "down": 100}), post=post, ph=i * 1.3, flap=6 if i < 3 else 2, wind=-14 if i < 3 else 0))
        return out

    def row_get_up(self):
        out = []
        for i, (key, dy) in enumerate((((5, 4), 4), ((5, 3), -2))):
            f = self.fr()
            f.world = mat(dy=dy, sy=1.0 + 0.05 * i, kx=0.04 - 0.1 * i, ox=128, oy=216)
            f.draw(self.src.tex(*key), fn=w_wave(1.6, 0.09, i, 150, 216))
            self.swirl(f, 128, 212, 90, 12, i, h=0.1)
            P.dust(f, 128, 218, 90, 7, self.sand, i, 10, under=True, floor=219)
            out.append(self.done(f))
        data = [(44, -18, 12, (78, 132), 266), (28, -10, 6, (76, 116), 268), (10, -2, 0, (74, 100), 270), (0, 6, -8, (72, 92), 272)]
        for i, (dy, lean, hd, g, ang) in enumerate(data):
            p = {"body": {"dy": dy}, "torso": lean, "head": hd, "ik": {"legL": (100, 202), "legR": (178 - 3 * i, 206, 1, 22 if i == 0 else 0), "armR": ((104, 130, 1), (120, 124, 1), (176, 128, 1), (190, 112, -1))[i]}}
            out.append(self.go(p, (g, ang, {"spin": i * 30, "glow": 0.3 * i, "up": 54, "down": 108}), ph=i * 1.4, flap=3 + i, post=(lambda f, m: self.eyes(f, m)) if i == 3 else None))
        return out

    def row_transform(self):
        """Mặt nạ nứt, cát nuốt người, vành đồng hồ siết quanh thân."""
        out = []
        for i in range(6):
            k = i / 5
            p = {"body": {"dy": 30 - 30 * k * (i > 2)}, "torso": -14 + 18 * k, "head": 18 - 30 * k, "ik": {"legL": (112, 202 - 14 * max(0, k - 0.5)), "legR": (152, 206 - 14 * max(0, k - 0.5)), "armL": (104 - 10 * k, 118 + 6 * k, 1), "armR": (150 + 14 * k, 120 + 4 * k, -1)}}
            def pre(f, m, i=i, k=k):
                for j in range(3):
                    P.ring(f, 130, 190 - 48 * j, 70 - 8 * j, 18, 5, (self.gold[2], self.gold[4], self.sun[0]), gap=0)
                for j in range(int(9 * k)):             # cột cát xoáy, càng cao càng rộng
                    P.ring(f, 130 + 4 * math.sin(i + j), 214 - 20 * j, 56 + 6 * j, 10 + 1.2 * j, 5, (self.sand[0], self.sand[1], self.sand[2]), gap=46, rot=i * 60 + j * 47)
            def post(f, m, i=i, k=k):
                P.veins(f, m["head"], [[(126, 20), (130, 34), (124, 48)], [(130, 32), (140, 42)], [(128, 30), (119, 34)]], 0.7 + 1.1 * k, self.sun[0], self.sun[1])
                P.veins(f, m["torso"], [[(130, 60), (124, 78), (130, 98)], [(126, 74), (112, 84)], [(126, 78), (148, 88)]], 0.6 + 1.4 * k, self.sun[0], self.sun[1])
                for j in range(3):                      # nửa vành trước
                    y = 190 - 48 * j
                    R = np.hypot((f.X - 130) / (70 - 8 * j), (f.Y - y) / 18)
                    mm = (R <= 1) & (R >= 0.8) & (f.Y > y)
                    f.paint(mm, np.where((np.floor(f.X / 7 + i) % 2) == 0, self.gold[4], self.gold[2]))
                    f.paint(mm & ~erode(mm), self.dark)
                self.swirl(f, 130, 150, 100, int(8 + 24 * k), i * 0.9, h=0.8)
                self.eyes(f, m, hot=True)
                P.dust(f, 130, 218, 96, 12, self.sand, i, 12, under=True, floor=219)
            out.append(self.go(p, None, pre=pre, post=post, ph=i, flap=4 + 3 * k))
        return out

    def big(self, k):
        return {"torso": {"sx": 1 + 0.14 * k, "sy": 1 + 0.04 * k}, "upL": {"dx": -5 * k, "sx": 1 + 0.2 * k}, "upR": {"dx": 5 * k, "sx": 1 + 0.2 * k}, "foreL": {"s": 1 + 0.16 * k}, "foreR": {"s": 1 + 0.16 * k}, "head": {"s": 1 + 0.1 * k}}

    def row_transform2(self):
        """Nứt kén cát: bọ hung mặt trời mở cánh, vầng dương sau đầu."""
        out = []
        for i in range(6):
            k = (0.1, 0.4, 0.8, 1.0, 1.0, 1.0)[i]
            p = merge(self.big(k), {"body": {"dy": (2, 4, 8, 10, 9, 8)[i]}, "torso": {"r": (4, 2, 6, 8, 6, 2)[i]}, "head": {"r": (-6, -4, -10, -12, -8, -3)[i]},
                                    "ik": {"legL": (118, 198, 1, 24), "legR": (146, 202, 1, 30), "armL": ((94, 124, 1), (80, 116, 1), (60, 96, -1), (54, 84, -1), (58, 90, -1), (62, 104, -1))[i], "armR": ((164, 124, -1), (180, 116, -1), (202, 96, 1), (208, 84, 1), (204, 90, 1), (198, 108, 1))[i]}})
            def pre(f, m, i=i, k=k):
                self.halo(f, m, 18 + 13 * k, i * 0.2)
                self.wings(f, m, k, math.sin(i))
                if i in (1, 2):
                    P.debris(f, 130, 120, 18, 118, 1.1, self.sand, self.gold[1], i, 2, 6)
            def post(f, m, i=i, k=k):
                P.veins(f, m["torso"], [[(130, 60), (124, 78), (130, 98)], [(126, 74), (112, 84)], [(126, 78), (148, 88)]], 1.2, self.sun[0], self.sun[1])
                x, y = app(m["torso"], (124, 94))
                P.star(f, x, y, 10 + 10 * k, (self.sun[0], self.sun[1]))
                self.eyes(f, m, hot=True)
                for j in range(4):
                    P.ring(f, 132, 214 - j * 7, 64 - 11 * j, 8 - j, 3, (self.sand[1], self.sun[0]), gap=50, rot=i * 40 + j * 30, under=True)
                self.swirl(f, 130, 130, 118, 18, i, h=0.8)
            g = None
            out.append(self.go(p, g, pre=pre, post=post, ph=i, flap=6, lut=self.flare if i > 1 else None))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            p = merge(self.big(1.0), {"body": {"dy": 8 + 3 * math.sin(t), "dx": 3 * math.cos(t)}, "torso": {"r": 1 + 4 * math.sin(t + 0.7)}, "head": {"r": -3 + 4 * math.sin(t + 1.6)},
                                      "ik": {"legL": (118 + 2 * math.sin(t), 199 + 3 * math.sin(t), 1, 24), "legR": (146, 203 + 3 * math.sin(t), 1, 30), "armR": (200 + 6 * math.cos(t), 106 - 10 * math.sin(t), 1)}})
            g = (62 + 4 * math.cos(t), 108 + 6 * math.sin(t + 0.6))
            def pre(f, m, i=i, t=t):
                self.halo(f, m, 31, t / 6)
                self.wings(f, m, 0.96 + 0.06 * math.sin(t), 1.1 * math.sin(t))
            def post(f, m, i=i, t=t):
                P.veins(f, m["torso"], [[(130, 60), (124, 78), (130, 98)], [(126, 74), (112, 84)], [(126, 78), (148, 88)]], 1.1 + 0.4 * math.sin(t), self.sun[0], self.sun[1])
                self.eyes(f, m, hot=True)
                x, y = app(m["foreR"], (182, 126))
                self.hourglass(f, x + 4, y - 16, 10, 60 * i, 0.5)
                for j in range(4):
                    P.ring(f, 132, 214 - j * 7, 64 - 11 * j, 8 - j, 3, (self.sand[1], self.sun[0]), gap=50, rot=i * 60 + j * 30, under=True)
                self.swirl(f, 130, 150, 116, 14, t, h=0.5)
            out.append(self.go(p, (g, 264, {"spin": i * 60, "glow": 1.0, "up": 56, "down": 98, "bend": -1}), pre=pre, post=post, ph=t, flap=6, lut=self.flare))
        return out
