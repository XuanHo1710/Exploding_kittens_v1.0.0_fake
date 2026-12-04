"""Sylvan Warden: khổng lồ vỏ cây. Đập cả hai tay, cắm rễ, gọi rừng. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Puppet, Source, Unit, app, keys, lerp_pose, mat, merge, mul, noise

UID = "sylvan_warden"
PINK = [(82, 0, 74), (98, 32, 65), (131, 41, 98), (180, 65, 156), (222, 98, 180), (255, 131, 222)]
GLOW = [(94, 122, 46), (150, 190, 62), (214, 246, 122), (246, 255, 214)]       # nhựa phát sáng lúc lột xác
RAGE = [(150, 46, 22), (222, 98, 33), (255, 180, 66)]

PARTS = [
    dict(name="head", poly=[(58, 6), (98, 4), (101, 44), (106, 39), (121, 39), (116, 12), (138, -2), (182, -2), (182, 42), (152, 43), (134, 50), (137, 62), (131, 78), (120, 87), (106, 86), (100, 74), (99, 57), (84, 53), (58, 48)], pivot=(118, 78), parent="torso", z=6),
    dict(name="fistL", poly=[(26, 156), (40, 149), (58, 148), (74, 156), (72, 190), (50, 198), (26, 186)], pivot=(58, 152), parent="foreL", z=9),
    dict(name="foreL", poly=[(57, 112), (70, 106), (84, 114), (92, 122), (91, 142), (78, 160), (60, 152), (40, 152), (42, 138), (50, 122)], pivot=(80, 116), parent="upL", z=9, joint=9),
    dict(name="padL", poly=[(62, 100), (62, 72), (78, 56), (92, 52), (90, 78), (82, 94)], pivot=(82, 76), parent="torso", z=8),
    dict(name="upL", poly=[(68, 92), (84, 92), (92, 84), (99, 100), (95, 114), (84, 122), (68, 112)], pivot=(86, 84), parent="torso", z=7,
         patch=[(70, 110), (68, 88), (78, 74), (94, 78), (97, 104), (84, 118)]),
    dict(name="fistR", poly=[(176, 162), (190, 158), (206, 157), (226, 164), (226, 202), (184, 202), (174, 184)], pivot=(202, 160), parent="foreR", z=9),
    dict(name="foreR", poly=[(184, 108), (196, 98), (214, 99), (228, 116), (228, 164), (206, 158), (184, 162), (176, 134)], pivot=(196, 112), parent="upR", z=9, joint=10),
    dict(name="padR", poly=[(146, 92), (144, 70), (150, 54), (166, 46), (188, 56), (203, 78), (200, 92), (172, 97)], pivot=(172, 72), parent="torso", z=8),
    dict(name="upR", poly=[(162, 94), (176, 96), (199, 90), (208, 100), (192, 116), (178, 116), (164, 106)], pivot=(180, 84), parent="torso", z=7,
         patch=[(164, 104), (166, 78), (190, 74), (204, 92), (204, 104), (192, 114), (178, 114)]),
    dict(name="footL", poly=[(64, 198), (90, 190), (116, 190), (118, 218), (64, 218)], pivot=(101, 196), parent="shinL", z=2, joint=6, cap=True),
    dict(name="shinL", poly=[(80, 172), (100, 178), (118, 172), (118, 194), (86, 194)], pivot=(101, 176), parent="thighL", z=2, joint=11, cap=True),
    dict(name="thighL", poly=[(82, 158), (92, 146), (106, 138), (122, 140), (130, 152), (124, 162), (118, 178), (82, 178)], pivot=(112, 150), parent="body", z=1, joint=10, cap=True),
    dict(name="footR", poly=[(158, 204), (174, 198), (194, 204), (194, 228), (158, 228)], pivot=(174, 204), parent="shinR", z=2, joint=6, cap=True),
    dict(name="shinR", poly=[(150, 182), (178, 178), (186, 190), (190, 206), (158, 206)], pivot=(168, 184), parent="thighR", z=2, joint=12, cap=True),
    dict(name="thighR", poly=[(140, 150), (148, 136), (166, 134), (176, 150), (182, 166), (180, 184), (152, 188), (144, 168)], pivot=(156, 150), parent="body", z=1, joint=11, cap=True),
    dict(name="torso", poly=[(60, 30), (205, 30), (205, 110), (164, 112), (166, 134), (104, 134), (100, 112), (80, 110)], pivot=(134, 132), parent="body", z=4, joint=16, cap=True,
         patch=[(92, 62), (104, 46), (146, 42), (162, 54), (178, 64), (176, 92), (164, 108), (164, 130), (108, 130), (100, 112), (88, 92)]),
]
LIMBS = {
    "legL": ("thighL", "shinL", "footL", (100, 205)),
    "legR": ("thighR", "shinR", "footR", (174, 213)),
    "armL": ("upL", "foreL", None, (52, 172)),
    "armR": ("upR", "foreR", None, (203, 180)),
}


PARTS_B = [                                            # khung ưỡn ngực (3,5): gân sáng hở, đầu ngửa
    dict(name="head", poly=[(94, -4), (130, -4), (124, 24), (146, 28), (150, -4), (210, -4), (206, 38), (154, 40), (160, 52), (150, 61), (122, 61), (118, 40), (94, 30)], pivot=(140, 60), parent="torso", z=6),
    dict(name="fistL", poly=[(18, 112), (40, 100), (55, 108), (62, 148), (30, 150), (18, 136)], pivot=(58, 124), parent="foreL", z=9, joint=10),
    dict(name="foreL", poly=[(55, 108), (80, 103), (92, 110), (101, 118), (94, 138), (62, 148)], pivot=(92, 108), parent="upL", z=9, joint=9),
    dict(name="padL", poly=[(74, 92), (76, 70), (90, 54), (106, 50), (104, 70), (97, 86)], pivot=(92, 72), parent="torso", z=8),
    dict(name="upL", poly=[(78, 88), (97, 86), (104, 74), (112, 96), (104, 120), (82, 114)], pivot=(98, 82), parent="torso", z=7,
         patch=[(80, 110), (80, 84), (90, 70), (106, 74), (110, 100), (100, 118)]),
    dict(name="foreR", poly=[(186, 116), (192, 99), (206, 96), (232, 114), (232, 160), (184, 160)], pivot=(198, 102), parent="upR", z=9, joint=8),
    dict(name="padR", poly=[(156, 84), (156, 62), (170, 46), (190, 50), (208, 66), (212, 84), (184, 91)], pivot=(182, 70), parent="torso", z=8),
    dict(name="upR", poly=[(170, 88), (206, 86), (208, 102), (196, 114), (176, 108)], pivot=(186, 80), parent="torso", z=7,
         patch=[(174, 104), (172, 72), (198, 70), (208, 92), (206, 104), (194, 112)]),
    dict(name="footL", poly=[(58, 200), (112, 197), (114, 234), (58, 234)], pivot=(94, 202), parent="shinL", z=2, joint=6, cap=True),
    dict(name="shinL", poly=[(72, 178), (96, 180), (114, 174), (114, 200), (76, 202)], pivot=(95, 178), parent="thighL", z=2, joint=11, cap=True),
    dict(name="thighL", poly=[(76, 162), (88, 146), (104, 136), (118, 140), (126, 150), (122, 164), (110, 180), (76, 180)], pivot=(110, 148), parent="body", z=1, joint=11, cap=True),
    dict(name="footR", poly=[(164, 207), (196, 203), (206, 236), (166, 236)], pivot=(182, 206), parent="shinR", z=2, joint=6, cap=True),
    dict(name="shinR", poly=[(152, 184), (182, 174), (196, 186), (196, 206), (166, 208)], pivot=(172, 184), parent="thighR", z=2, joint=12, cap=True),
    dict(name="thighR", poly=[(138, 152), (148, 140), (164, 136), (174, 152), (184, 172), (182, 188), (156, 188), (144, 168)], pivot=(154, 148), parent="body", z=1, joint=11, cap=True),
    dict(name="torso", poly=[(70, 20), (210, 20), (210, 110), (166, 112), (167, 138), (103, 138), (103, 112), (80, 112)], pivot=(134, 134), parent="body", z=4, joint=16, cap=True,
         patch=[(100, 60), (110, 48), (160, 48), (180, 66), (178, 92), (166, 106), (166, 134), (106, 134), (104, 112), (98, 92)]),
]
LIMBS_B = {
    "legL": ("thighL", "shinL", "footL", (94, 210)),
    "legR": ("thighR", "shinR", "footR", (184, 216)),
    "armL": ("upL", "foreL", None, (42, 126)),
    "armR": ("upR", "foreR", None, (210, 136)),
}
UPB = mat(dy=-8)
VEIN_B = {                                             # gân nhựa vẽ thêm trên khung B
    "torso": [[(123, 78), (122, 106), (123, 128)], [(122, 78), (104, 72), (98, 60)], [(124, 78), (150, 72), (166, 60)], [(122, 102), (104, 108), (102, 118)], [(124, 102), (148, 108), (160, 98)]],
    "padL": [[(84, 84), (90, 70), (100, 58)]],
    "padR": [[(162, 78), (182, 62), (200, 78)], [(182, 62), (180, 52)]],
    "thighL": [[(108, 146), (92, 160), (84, 176)]],
    "thighR": [[(154, 146), (164, 164), (170, 182)]],
    "foreL": [[(92, 112), (76, 122), (60, 124)]],
    "foreR": [[(198, 104), (208, 118), (206, 140)]],
}


class Sylvan(Unit):
    uid = UID
    foot = 221
    floor_cut = 6
    limbs = LIMBS

    def __init__(self):
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=PINK, accents=GLOW + RAGE)
        p = self.pal = self.src.pal
        self.dark = p.near((41, 24, 16))
        self.bark = p.ramp((41, 24, 16), (90, 57, 41), (90, 57, 41), (139, 98, 74), (164, 123, 98), (205, 172, 139))
        self.root = p.ramp((41, 24, 16), (90, 57, 41), (148, 82, 41), (164, 123, 98), (205, 172, 139))
        self.dust = p.ramp((139, 98, 74), (189, 148, 115), (230, 197, 164))
        self.sap = [p.near(c) for c in GLOW]
        self.hot = [p.near(c) for c in RAGE]
        self.cream = p.ramp((205, 172, 139), (230, 197, 164), (246, 222, 189))
        # lúc lột xác: gân kem thành nhựa xanh sáng
        self.green = p.lut(pairs=[(p.near((246, 222, 189)), self.sap[3]), (p.near((230, 197, 164)), self.sap[2]), (p.near((205, 172, 139)), self.sap[1])])
        # nổi giận: nhựa thành than đỏ, vỏ sẫm hẳn
        self.ember = p.lut(pairs=[(p.near((246, 222, 189)), self.hot[2]), (p.near((230, 197, 164)), self.hot[2]), (p.near((205, 172, 139)), self.hot[1]),
                                  (p.near((189, 148, 115)), p.near((148, 82, 41))), (p.near((164, 123, 98)), p.near((139, 98, 74))),
                                  (p.near((139, 98, 74)), p.near((90, 57, 41)))])
        self.pup = Puppet(self.src.get(0, 0), PARTS, body_pivot=(134, 150), dark=self.dark, body_also=[(100, 112), (168, 112), (172, 142), (100, 142)])
        self.pb = Puppet(self.src.get(3, 5), PARTS_B, body_pivot=(134, 150), dark=self.dark, body_also=[(100, 112), (168, 112), (172, 142), (100, 142)])

    # ---- cọ riêng
    def branch(self, f, m, base, ang, L, r, k, seed=0, under=False, leaf=0.0):
        """Cành mọc từ `base` (toạ độ khung gốc) theo ma trận m; k = độ dài 0..1."""
        if k <= 0.05:
            return
        x, y = app(m, base)
        a = math.radians(ang) + math.atan2(m[1, 0], m[0, 0])
        L *= k
        w = 0.25 * (1 if seed % 2 else -1)
        p1 = (x + math.cos(a) * L * 0.5 - math.sin(a) * L * w * 0.4, y + math.sin(a) * L * 0.5 + math.cos(a) * L * w * 0.4)
        p2 = (x + math.cos(a + w) * L, y + math.sin(a + w) * L)
        for s, t in ((-0.75, 0.55), (0.7, 0.72)):
            q = (x + (p1[0] - x) * 2 * t, y + (p1[1] - y) * 2 * t) if t < 0.5 else (p1[0] + (p2[0] - p1[0]) * (t - 0.5) * 2, p1[1] + (p2[1] - p1[1]) * (t - 0.5) * 2)
            b = a + s
            P.tube(f, [(*q, r * 0.6), (q[0] + math.cos(b) * L * 0.2, q[1] + math.sin(b) * L * 0.2, r * 0.4), (q[0] + math.cos(b - s * 0.4) * L * 0.38, q[1] + math.sin(b - s * 0.4) * L * 0.38, 0.7)], self.bark, self.dark, seed=seed + 5, under=under)
        P.tube(f, [(x, y, r * 1.15), (*p1, r * 0.8), (*p2, 0.8)], self.bark, self.dark, seed=seed, under=under)
        if leaf:
            for i in range(5):
                t = 0.35 + 0.16 * i
                lx, ly = p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t
                f.paint(f.ell(lx + (i % 2 * 2 - 1) * 3, ly - 2, 2.6, 1.8, 40 * i), self.sap[1 + i % 2], under=under)

    def roots(self, f, x, y, n, reach, up, k, seed=0, under=False, w=7.5):
        """Chùm rễ bò ra từ (x, y) dọc mặt đất."""
        for i in range(n):
            s = -1 if i % 2 else 1
            d = reach * (0.45 + 0.55 * float(noise(i, seed, 2))) * k
            h = up * (0.3 + 0.7 * float(noise(i, seed, 4))) * k
            r = w * (0.55 + 0.5 * float(noise(i, seed, 6)))
            P.tube(f, [(x + s * 3, y - 3, r), (x + s * d * 0.35, y - h, r * 0.8), (x + s * d * 0.72, y - h * 0.15, r * 0.55), (x + s * d, y + 1 - h * 0.28, 0.8)], self.root, self.dark, seed=seed + i, under=under)

    def spikes(self, f, xs, h, k, seed=0, under=False, lean=0.0):
        for i, x in enumerate(xs):
            hh = h * (0.6 + 0.5 * float(noise(i, seed, 8))) * k
            if hh < 4:
                continue
            P.spike(f, (x, self.foot + 2), (x + lean * hh + (float(noise(i, seed, 9)) - 0.5) * hh * 0.5, self.foot - hh), 4 + hh * 0.07, self.bark, self.dark, seed + i, under)

    def grown(self, f, m, k, leaf=1.0, under=True):
        """Cành mọc sau vai và gáy."""
        t, pl, pr = m["torso"], m["padL"], m["padR"]
        for mm, b, a, L, r, sd in ((t, (150, 56), -62, 74, 7, 1), (t, (112, 56), -118, 66, 6, 2), (pr, (190, 60), -50, 62, 7, 3), (pl, (88, 62), -134, 56, 6, 4), (pr, (202, 70), -24, 34, 5, 5), (pl, (80, 76), -158, 30, 5, 6)):
            self.branch(f, mm, b, a, L, r, k, sd, under=under, leaf=leaf)

    def glow(self, f, m, w=1.9, hot=False, keys_=None):
        a, b = (self.hot[1], self.hot[2]) if hot else (self.sap[2], self.sap[3])
        for n, paths in VEIN_B.items():
            if keys_ is None or n in keys_:
                P.veins(f, m[n], paths, w, a, b)

    def eyes(self, f, m, col):
        x, y = app(m["head"], (115, 62))
        f.paint(f.ell(x, y, 3.4, 1.9, -12), col[0])
        f.paint(f.ell(x, y, 1.8, 1.0, -12), col[1])
        x, y = app(m["head"], (106, 63))
        f.paint(f.ell(x, y, 2.0, 1.4), col[0])

    # ---- hàng
    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            lx, ly = 98 + 17 * math.cos(t), 205 - max(0, math.sin(t)) * 17
            rx, ry = 174 + 17 * math.cos(t + math.pi), 213 - max(0, math.sin(t + math.pi)) * 17
            pose = {"body": {"dy": 2 + 4 * abs(math.cos(t)), "dx": -3 * math.sin(t), "r": 2.5 * math.sin(t)}, "torso": -4 + 5 * math.sin(t), "head": 4 - 6 * math.sin(t + 0.6),
                    "upL": -20 * math.cos(t), "foreL": 8 + 12 * math.sin(t), "upR": 20 * math.cos(t), "foreR": -6 - 10 * math.sin(t), "padL": -6 * math.cos(t), "padR": 6 * math.cos(t),
                    "ik": {"legL": (lx, ly, 1, -14 * max(0, math.sin(t))), "legR": (rx, ry, 1, -14 * max(0, math.sin(t + math.pi)))}}
            land = (lx, 214) if i in (0,) else (rx, 221) if i == 3 else None
            post = (lambda f, m, L=land: P.dust(f, L[0] - 4, L[1] + 3, 30, 9, self.dust, 3, 7, under=True, floor=224)) if land else None
            out.append(self.shot(pose, post=post))
        return out

    def row_dash(self):
        low = {"body": {"dy": 26, "dx": 2}, "torso": -30, "head": -8, "padL": -12, "padR": 8}
        a = {"body": {"dy": 16, "dx": 12}, "torso": 14, "head": -10, "upL": -18, "foreL": 20, "upR": -22, "foreR": -16, "ik": {"legL": (92, 205), "legR": (186, 213)}}
        b = merge(low, {"upL": -40, "foreL": -18, "upR": -50, "foreR": -12, "ik": {"legL": (66, 205), "legR": (200, 208, 1, 24)}})
        c = merge(low, {"body": {"dy": 22, "dx": -10}, "torso": -38, "upL": -58, "foreL": -10, "upR": -64, "foreR": -10, "ik": {"legL": (120, 196, 1, 28), "legR": (150, 206)}})
        d = merge(low, {"body": {"dy": 24, "dx": -14}, "torso": -36, "upL": -50, "foreL": -14, "upR": -70, "foreR": 2, "ik": {"legL": (160, 200, 1, 30), "legR": (104, 212)}})
        e = merge(low, {"body": {"dy": 27, "dx": -12}, "torso": -32, "upL": -30, "foreL": 18, "upR": -52, "ik": {"legL": (76, 203), "legR": (188, 206, 1, 22)}})
        g = {"body": {"dy": 18, "dx": 0}, "torso": 8, "head": 6, "upL": 18, "foreL": 24, "upR": 10, "ik": {"legL": (66, 205), "legR": (182, 213)}}
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def post(f, m, i=i):
                if i in (1, 2, 3, 4, 5):
                    P.dust(f, (206, 200, 196, 204, 84)[i - 1], 223, (34, 44, 48, 40, 46)[i - 1], (12, 16, 18, 14, 16)[i - 1], self.dust, i, 9, under=True, floor=224)
                if i in (2, 3, 4):                     # đất đá văng sau gót
                    P.debris(f, 206, 214, 6, 40, 0.7, self.bark, self.dark, seed=i * 7, under=True)
            out.append(self.shot(p, post=post))
        return out

    def row_leap(self):
        out = []
        crouch = {"body": {"dy": 34}, "torso": -16, "head": -6, "upL": -34, "foreL": 10, "upR": -30, "foreR": -10, "ik": {"legL": (92, 205), "legR": (180, 213)}}
        push = {"body": {"dy": -6, "dx": -4}, "torso": -10, "head": 6, "ik": {"legL": (112, 209, 1, 34), "legR": (168, 216, 1, 34), "armL": (40, 62, -1), "armR": (206, 60, 1)}, "padL": 40, "padR": -34}
        tuck = {"body": {"dy": -14, "dx": -4}, "torso": -18, "head": -4, "ik": {"legL": (92, 176, 1, 18), "legR": (164, 184, 1, 22), "armL": (52, 36, -1), "armR": (214, 46, 1)}, "padL": 50, "padR": -44}
        apex = {"body": {"dy": -8, "dx": -4}, "torso": -26, "head": -10, "ik": {"legL": (84, 186, 1, -10), "legR": (176, 190, 1, 20), "armL": (44, 60, -1), "armR": (190, 22, 1)}, "padL": 46, "padR": -60}
        fall = {"body": {"dy": -2, "dx": -8}, "torso": -34, "head": -6, "ik": {"legL": (78, 198, 1, -8), "legR": (186, 200, 1, 10), "armL": (34, 130, 1), "armR": (120, 120, 1)}, "padL": 22, "padR": 10}
        land = {"body": {"dy": 40, "dx": -6}, "torso": -24, "head": 4, "ik": {"legL": (66, 205), "legR": (196, 213), "armL": (38, 196, 1), "armR": (122, 198, 1)}, "padL": 8, "padR": 14}
        for i, p in enumerate((crouch, push, tuck, apex, fall, land)):
            def post(f, m, i=i):
                if i == 1:
                    P.dust(f, 140, 223, 64, 13, self.dust, 5, 11, under=True, floor=224)
                if i == 5:
                    P.dust(f, 124, 224, 104, 20, self.dust, 8, 15, under=True, floor=225)
                    P.debris(f, 84, 214, 7, 74, 0.9, self.bark, self.dark, 4, under=True)
                    P.debris(f, 176, 214, 6, 64, 0.8, self.bark, self.dark, 9, under=True)
            out.append(self.shot(p, post=post))
        return out

    def row_slam(self):
        up0 = {"body": {"dy": 14, "dx": 4}, "torso": 8, "head": 4, "ik": {"legL": (84, 205), "legR": (186, 213), "armL": (36, 88, -1), "armR": (216, 84, 1)}, "padL": 30, "padR": -30}
        up1 = {"body": {"dy": 30, "dx": 10}, "torso": 15, "head": 12, "ik": {"legL": (78, 205), "legR": (190, 213), "armL": (90, 22, -1), "armR": (196, 24, 1)}, "padL": 58, "padR": -62}
        up2 = {"body": {"dy": 34, "dx": 14}, "torso": 21, "head": 14, "ik": {"legL": (76, 205), "legR": (192, 213), "armL": (112, 22, -1), "armR": (204, 26, 1)}, "padL": 66, "padR": -66}
        mid = {"body": {"dy": 20, "dx": -8}, "torso": -16, "head": -6, "ik": {"legL": (68, 205), "legR": (192, 213), "armL": (28, 110, -1), "armR": (96, 104, -1)}, "padL": 34, "padR": 6}
        hit = {"body": {"dy": 44, "dx": -14}, "torso": -34, "head": 6, "ik": {"legL": (70, 205), "legR": (198, 213), "armL": (40, 200, 1), "armR": (100, 204, 1)}, "padL": 6, "padR": 30}
        rec = {"body": {"dy": 38, "dx": -10}, "torso": -28, "head": 14, "ik": {"legL": (70, 205), "legR": (196, 213), "armL": (36, 190, 1), "armR": (108, 196, 1)}, "padL": 4, "padR": 24}
        out = []
        for i, p in enumerate((up0, up1, up2, mid, hit, rec)):
            def pre(f, m, i=i):
                if i == 3:
                    P.crescent(f, 108, 120, 112, -60, -168, 26, self.cream, under=False)
                if i >= 4:
                    self.spikes(f, (16, 62, 128, 150) if i == 4 else (10, 24, 66, 120, 140, 160), 60 if i == 4 else 46, 1.0 if i == 4 else 0.8, seed=i)
            def post(f, m, i=i):
                if i >= 4:
                    k = 1.0 if i == 4 else 0.7
                    self.roots(f, 70, 222, 7, 66, 20, k, seed=3)
                    P.dust(f, 70, 224, 70, 18 * k, self.dust, i, 11, under=True, floor=225)
                    P.debris(f, 70, 206, 11 if i == 4 else 7, 84 + 16 * (i - 4), 1.0, self.bark, self.dark, i, 2, 5, under=True)
            out.append(self.shot(p, pre=pre, post=post, z={"upR": 7, "foreR": 10, "fistR": 10}))
        return out

    def row_roar(self):
        base = {"ik": {"legL": (86, 210), "legR": (190, 216)}}
        a = merge(base, {"body": {"dy": 20}, "torso": -10, "head": 22, "ik": {"armL": (78, 150, 1), "armR": (186, 150, -1)}, "padL": -14, "padR": 14})
        b = merge(base, {"body": {"dy": 12}, "torso": -2, "head": 8, "ik": {"armL": (48, 128, 1), "armR": (212, 136, -1)}})
        c = merge(base, {"body": {"dy": 4}, "torso": 7, "head": -6, "ik": {"armL": (26, 112, 1), "armR": (226, 110, -1)}, "padL": 14, "padR": -14})
        d = merge(base, {"body": {"dy": 6}, "torso": 9, "head": -10, "ik": {"armL": (22, 102, 1), "armR": (226, 100, -1)}, "padL": 22, "padR": -22})
        e = merge(base, {"body": {"dy": 4}, "torso": 8, "head": -7, "ik": {"armL": (25, 110, 1), "armR": (226, 107, -1)}, "padL": 18, "padR": -18})
        g = merge(base, {"body": {"dy": 10}, "torso": 2, "head": 4, "ik": {"armL": (40, 130, 1), "armR": (220, 134, -1)}, "padL": 6, "padR": -6})
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def pre(f, m, i=i):
                if i in (2, 3, 4):
                    P.dust(f, 134, 224, 108, 15, self.dust, i, 13, floor=225)
            def post(f, m, i=i):
                x, y = app(m["head"], (128, 53))
                if i in (2, 3, 4):                     # họng mở, gió gầm quạt ra
                    f.paint(f.ell(x - 1, y + 1, 7, 5, -20), self.dark)
                    f.paint(f.ell(x - 1, y + 2, 4.5, 2.6, -20), self.hot[0])
                    for j in range(3):
                        r = 22 + 14 * j + 5 * (i - 2)
                        P.crescent(f, x, y, r, 196 + j * 4, 250 - j * 3, 4.2 - j * 0.8, self.cream, taper=0.4)
                        P.crescent(f, x, y, r, 340 - j * 4, 286 + j * 3, 4.2 - j * 0.8, self.cream, taper=0.4)
                if i in (3, 4):
                    P.debris(f, 134, 60, 9, 96, 0.7, self.bark, self.dark, i * 3, 1.5, 3.4, under=True)
            out.append(self.shot(p, pup=self.pb, limbs=LIMBS_B, world=UPB, pre=pre, post=post))
        return out

    def row_windup_a(self):
        base = {"ik": {"legL": (84, 205), "legR": (186, 213)}}
        a = merge(base, {"body": {"dy": 6}, "torso": 4, "upL": 14, "upR": -22, "foreR": -10})
        b = merge(base, {"body": {"dy": 14, "dx": 8}, "torso": 12, "head": -4, "upL": 46, "foreL": 24, "ik": {"armR": (220, 130, -1)}, "padR": -22})
        c = merge(base, {"body": {"dy": 20, "dx": 14}, "torso": 18, "head": -6, "upL": 62, "foreL": 34, "ik": {"armR": (218, 92, -1)}, "padR": -44, "padL": 16})
        d = merge(base, {"body": {"dy": 23, "dx": 16}, "torso": 21, "head": -9, "upL": 70, "foreL": 38, "ik": {"armR": (214, 66, -1)}, "padR": -58, "padL": 20})
        out = []
        for i, p in enumerate(keys([(0, a), (1, b), (3, c), (5, d)])):
            p = merge(p, {"head": {"dx": (0, 0, 0, 1, -1, 1)[i]}})
            def post(f, m, i=i):
                if i >= 2:                              # vỏ cây nứt sáng dọc cánh tay
                    P.veins(f, m["foreR"], [[(192, 104), (196, 126), (202, 150)], [(196, 126), (216, 138), (220, 154)], [(202, 150), (186, 158)]], 1.2 + 0.4 * (i - 2) % 1.4, self.sap[2], self.sap[3])
                    P.veins(f, m["fistR"], [[(202, 158), (200, 182), (190, 196)], [(200, 178), (218, 190)]], 1.6, self.sap[2], self.sap[3])
                    x, y = app(m["fistR"], (204, 180))
                    for j in range(3):
                        an = i * 1.1 + j * 2.1
                        P.debris(f, x + math.cos(an) * 30, y + math.sin(an) * 26, 2, 6, 1, self.bark, self.dark, i * 5 + j, 1.4, 2.8, under=True)
            out.append(self.shot(p, post=post))
        return out

    def row_swing_a(self):
        base = {"ik": {"legL": (70, 205), "legR": (192, 213)}}
        a = merge(base, {"body": {"dy": 20, "dx": 10}, "torso": 14, "upL": 40, "foreL": 20, "ik": {"armR": (216, 126, -1)}, "padR": -30})
        b = merge(base, {"body": {"dy": 22, "dx": 0}, "torso": -4, "head": -8, "upL": 0, "ik": {"armR": (196, 196, -1)}, "padR": 0})
        c = merge(base, {"body": {"dy": 24, "dx": -10}, "torso": -20, "head": -4, "upL": -40, "foreL": -10, "ik": {"armR": (96, 178, 1)}, "padR": 24, "padL": -10})
        d = merge(base, {"body": {"dy": 22, "dx": -14}, "torso": -26, "head": 2, "upL": -60, "foreL": -20, "ik": {"armR": (52, 128, 1)}, "padR": 40, "padL": -20})
        e = merge(base, {"body": {"dy": 18, "dx": -12}, "torso": -22, "head": 6, "upL": -48, "foreL": -10, "ik": {"armR": (64, 92, 1)}, "padR": 46})
        g = merge(base, {"body": {"dy": 12, "dx": -4}, "torso": -10, "head": 2, "upL": -16, "ik": {"armR": (124, 150, 1)}, "padR": 18})
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def pre(f, m, i=i):
                if i in (2, 3):
                    P.crescent(f, 140, 96, 116, 20 if i == 2 else 46, 128 if i == 2 else 172, 30, self.cream, squash=0.9)
                if i == 4:
                    P.crescent(f, 140, 96, 112, 110, 186, 16, self.cream, squash=0.9)
            def post(f, m, i=i):
                if i in (1, 2, 3):
                    P.dust(f, (190, 110, 60)[i - 1], 224, 46, 15, self.dust, i, 9, under=True, floor=225)
                    P.debris(f, (196, 100, 56)[i - 1], 206, 7, 50, 0.9, self.bark, self.dark, i * 3, under=True)
            out.append(self.shot(p, pre=pre, post=post, z={"upR": 9, "foreR": 11, "fistR": 12}))
        return out

    def row_windup_b(self):
        """Cắm tay trái xuống đất, giật một chùm rễ roi lên."""
        base = {"ik": {"legL": (84, 205), "legR": (186, 213)}}
        a = merge(base, {"body": {"dy": 18, "dx": -4}, "torso": -12, "head": 2, "ik": {"armL": (44, 186, 1)}})
        b = merge(base, {"body": {"dy": 34, "dx": -6}, "torso": -24, "head": 10, "ik": {"armL": (48, 212, 1)}, "upR": -14})
        c = merge(base, {"body": {"dy": 36, "dx": -4}, "torso": -22, "head": 12, "ik": {"armL": (50, 216, 1)}, "upR": -18})
        d = merge(base, {"body": {"dy": 24, "dx": 8}, "torso": 4, "head": 2, "ik": {"armL": (44, 168, 1)}, "upR": -14})
        e = merge(base, {"body": {"dy": 20, "dx": 16}, "torso": 18, "head": -4, "ik": {"armL": (40, 100, 1)}, "upR": -6, "padL": 26})
        g = merge(base, {"body": {"dy": 22, "dx": 18}, "torso": 22, "head": -8, "ik": {"armL": (58, 66, 1)}, "upR": -2, "padL": 40})
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def post(f, m, i=i):
                x, y = app(m["fistL"], (50, 178))
                if i in (1, 2, 3):
                    self.roots(f, 48, 223, 6, 44, 16, (0.6, 1.0, 0.8)[i - 1], 5)
                    P.dust(f, 48, 224, 40, 12, self.dust, i, 8, under=True, floor=225)
                if i >= 3:                              # roi rễ vắt ngược ra sau
                    k = (i - 2) / 3
                    ex = [(26, 205), (70, 150), (120, 26)][i - 3] if i == 3 else [(10, 60), (6, 34)][i - 4]
                    mid = [(22, 190), (12, 96), (18, 40)][i - 3]
                    tail = [(8, 221), (34, 132), (76, 20)][i - 3]
                    for j in range(3):
                        o = (j - 1) * 5
                        P.tube(f, [(x, y, 9 - j), (mid[0] + o, mid[1] + o, 7 - j * 0.5), (ex[0] + o * 1.6, ex[1] - o, 5), (tail[0] + o * 2.4, tail[1] + o, 1.2)], self.root, self.dark, seed=j, under=j == 0)
                    P.debris(f, 48, 214, 6, 46, 1.0, self.bark, self.dark, i, under=True)
            out.append(self.shot(p, post=post))
        return out

    def row_swing_b(self):
        base = {"ik": {"legL": (72, 205), "legR": (190, 213)}}
        a = merge(base, {"body": {"dy": 20, "dx": 12}, "torso": 16, "head": -4, "ik": {"armL": (84, 48, -1)}, "padL": 44})
        b = merge(base, {"body": {"dy": 18, "dx": 2}, "torso": 0, "head": -4, "ik": {"armL": (26, 84, -1)}, "padL": 30})
        c = merge(base, {"body": {"dy": 24, "dx": -8}, "torso": -20, "head": -2, "ik": {"armL": (18, 140, -1)}, "padL": 10})
        d = merge(base, {"body": {"dy": 32, "dx": -10}, "torso": -28, "head": 6, "ik": {"armL": (34, 190, 1)}, "upR": -30})
        e = merge(base, {"body": {"dy": 28, "dx": -8}, "torso": -22, "head": 6, "ik": {"armL": (60, 196, 1)}, "upR": -24})
        g = merge(base, {"body": {"dy": 12, "dx": -2}, "torso": -8, "head": 2, "ik": {"armL": (52, 178, 1)}, "upR": -10})
        tails = [[(60, 20), (120, 12), (176, 40)], [(8, 46), (4, 16), (70, 6)], [(8, 110), (3, 72), (18, 26)], [(14, 206), (6, 190), (4, 150)], [(40, 219), (16, 221), (4, 214)], [(44, 216), (30, 223), (16, 222)]]
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def post(f, m, i=i):
                x, y = app(m["fistL"], (50, 178))
                for j in range(3 if i < 5 else 2):
                    o = (j - 1) * 4
                    q = tails[i]
                    P.tube(f, [(x, y, 9 - j), (q[0][0] + o, q[0][1] + o, 7), (q[1][0] + o, q[1][1] - o, 5), (q[2][0] + o * 2, q[2][1] + o, 1.2)], self.root, self.dark, seed=j, under=j == 0)
                if i in (2, 3):
                    P.crescent(f, 86, 130, 84 if i == 2 else 92, -80 if i == 2 else -150, -190 if i == 2 else -262, 20, self.cream, under=True)
                if i in (3, 4):
                    self.spikes(f, (14, 34, 76) if i == 3 else (8, 22, 84, 104), 52 if i == 3 else 34, 1, i, under=True, lean=-0.2)
                    P.dust(f, 34, 224, 40, 15, self.dust, i, 8, under=True, floor=225)
            out.append(self.shot(p, post=post))
        return out

    def row_special_a(self):
        """Cắm rễ: hai tay hoá rễ, ghim xuống đất."""
        base = {"ik": {"legL": (74, 205), "legR": (190, 213)}}
        a = merge(base, {"body": {"dy": 14}, "torso": 4, "head": 4, "ik": {"armL": (34, 130, 1), "armR": (226, 132, -1)}, "padL": 12, "padR": -12})
        b = merge(base, {"body": {"dy": 22}, "torso": 0, "head": 8, "ik": {"armL": (34, 112, 1), "armR": (220, 112, -1)}, "padL": 22, "padR": -22})
        c = merge(base, {"body": {"dy": 36}, "torso": -6, "head": 6, "ik": {"armL": (36, 192, 1), "armR": (222, 194, -1)}, "padL": -4, "padR": 4})
        d = merge(base, {"body": {"dy": 46}, "torso": -6, "head": 12, "ik": {"armL": (36, 214, 1), "armR": (224, 214, -1)}, "padL": -8, "padR": 8})
        out = []
        for i, p in enumerate((a, b, c, d, merge(d, {"head": 4, "body": {"dy": 43}}), merge(d, {"head": -2, "body": {"dy": 40}}))):
            def pre(f, m, i=i):
                if i == 5:
                    self.spikes(f, (72, 110, 156, 186), 40, 1, 2)
            def post(f, m, i=i):
                for n, pt in (("fistL", (50, 180)), ("fistR", (203, 186))):
                    x, y = app(m[n], pt)
                    if i == 2:
                        for j in range(5):
                            P.tube(f, [(x + (j - 2) * 7, y, 6.5), (x + (j - 2) * 9, y + 14, 5), (x + (j - 2) * 12, y + 28 + (j % 2) * 4, 1)], self.root, self.dark, seed=j)
                    if i >= 3:
                        k = (0.6, 0.85, 1.0)[i - 3]
                        self.roots(f, x, 223, 8, 58, 18, k, seed=int(x) % 7, w=6)
                        P.dust(f, x, 224, 36, 12 * (1.2 - 0.3 * (i - 3)), self.dust, i, 8, under=True, floor=225)
                if i >= 4:                              # nhựa sáng chạy ngược lên hai tay
                    for n, pa in (("foreL", [[(72, 116), (66, 130), (58, 148)], [(66, 130), (82, 124)]]), ("foreR", [[(192, 104), (196, 126), (202, 154)], [(196, 130), (216, 146)]]), ("fistL", [[(56, 152), (48, 172), (40, 186)]]), ("fistR", [[(202, 158), (200, 180), (190, 198)]])):
                        P.veins(f, m[n], pa, 1.4 + 0.5 * (i - 4), self.sap[2], self.sap[3])
                    self.eyes(f, m, (self.sap[2], self.sap[3]))
            out.append(self.shot(p, pre=pre, post=post))
        return out

    def row_special_a2(self):
        base = {"body": {"dy": 42}, "torso": -6, "head": 0, "ik": {"legL": (74, 205), "legR": (190, 213), "armL": (36, 214, 1), "armR": (224, 214, -1)}, "padL": -8, "padR": 8}
        out = []
        for i in range(6):
            k = (0.3, 0.7, 1.0, 1.0, 0.75, 0.4)[i]
            p = merge(base, {"head": (6, -6, -14, -12, -4, 6)[i], "body": {"dy": (44, 40, 36, 37, 41, 44)[i]}, "torso": (-8, -4, 2, 1, -3, -6)[i]})
            def pre(f, m, i=i, k=k):
                self.spikes(f, (14, 66, 100, 134, 168, 246), 104, k, 3, lean=0.06 * math.sin(i))
                self.spikes(f, (40, 84, 118, 152, 186, 214), 72, min(1, k * 1.1), 11)
            def post(f, m, i=i, k=k):
                for n, pt in (("fistL", (50, 180)), ("fistR", (203, 186))):
                    x, y = app(m[n], pt)
                    self.roots(f, x, 223, 8, 60, 24, 0.75 + 0.25 * k, seed=int(x) % 7, w=6.5)
                for n, pa in (("foreL", [[(72, 116), (66, 130), (58, 148)], [(66, 130), (82, 124)]]), ("foreR", [[(192, 104), (196, 126), (202, 154)], [(196, 130), (216, 146)]]), ("fistL", [[(56, 152), (48, 172), (40, 186)]]), ("fistR", [[(202, 158), (200, 180), (190, 198)]]), ("torso", [[(116, 88), (118, 108)], [(118, 100), (132, 118), (142, 128)], [(116, 100), (106, 112)]])):
                    P.veins(f, m[n], pa, 1.2 + 1.0 * k, self.sap[2], self.sap[3])
                self.eyes(f, m, (self.sap[2], self.sap[3]))
                self.spikes(f, (6, 56, 200, 250) if i < 3 else (10, 60, 196, 244), 40, k, 21 + i)
                if i in (1, 2, 3):
                    P.debris(f, 130, 190, 10, 118, 1.1, self.bark, self.dark, i * 3, 1.6, 4, under=True)
                    P.dust(f, 128, 225, 118, 14, self.dust, i, 13, under=True, floor=225)
            out.append(self.shot(p, pre=pre, post=post))
        return out

    def row_special_b(self):
        """Gọi rừng: ngửa người, cành mọc tua tủa sau lưng."""
        base = {"ik": {"legL": (88, 210), "legR": (188, 216)}}
        a = merge(base, {"body": {"dy": 24}, "torso": -14, "head": 24, "ik": {"armL": (90, 150, 1), "armR": (176, 150, -1)}, "padL": -14, "padR": 14})
        b = merge(base, {"body": {"dy": 20}, "torso": -4, "head": 12, "ik": {"armL": (56, 128, 1), "armR": (206, 130, -1)}})
        c = merge(base, {"body": {"dy": 28}, "torso": 4, "head": 2, "ik": {"armL": (32, 96, -1), "armR": (226, 96, 1)}, "padL": 30, "padR": -30})
        d = merge(base, {"body": {"dy": 32}, "torso": 6, "head": -2, "ik": {"armL": (34, 76, -1), "armR": (228, 74, 1)}, "padL": 44, "padR": -44})
        out = []
        for i, p in enumerate(keys([(0, a), (1, b), (3, c), (5, d)])):
            k = i / 5
            def pre(f, m, i=i, k=k):
                self.grown(f, m, 0.2 + k, leaf=1 if i > 2 else 0, under=False)
            def post(f, m, i=i, k=k):
                P.veins(f, m["torso"], VEIN_B["torso"], 0.9 + k * 1.1, self.sap[2], self.sap[3])
                for j in range(int(2 + 8 * k)):          # lá và hạt sáng xoáy quanh
                    an = j * 2.4 + i * 0.7
                    r = 66 + 34 * float(noise(j, 1, 3))
                    x, y = 134 + math.cos(an) * r, 110 + math.sin(an) * r * 0.75
                    f.paint(f.ell(x, y, 4.2, 2.0, math.degrees(an) + 30), self.sap[j % 3])
            out.append(self.shot(p, pup=self.pb, limbs=LIMBS_B, world=UPB, pre=pre, post=post))
        return out

    def row_special_b2(self):
        base = {"ik": {"legL": (76, 210), "legR": (194, 216)}}
        a = merge(base, {"body": {"dy": 30, "dx": 10}, "torso": 14, "head": -4, "ik": {"armL": (46, 70, -1), "armR": (226, 80, 1)}, "padL": 44, "padR": -40})
        b = merge(base, {"body": {"dy": 22, "dx": -4}, "torso": -10, "head": 4, "ik": {"armL": (18, 108, -1), "armR": (84, 110, -1)}, "padL": 20, "padR": 20})
        c = merge(base, {"body": {"dy": 24, "dx": -10}, "torso": -18, "head": 10, "ik": {"armL": (12, 124, -1), "armR": (56, 138, -1)}, "padL": 14, "padR": 36})
        e = merge(base, {"body": {"dy": 20, "dx": -6}, "torso": -12, "head": 8, "ik": {"armL": (18, 132, -1), "armR": (76, 150, -1)}, "padL": 10, "padR": 28})
        g = merge(base, {"body": {"dy": 14}, "torso": -2, "head": 8, "ik": {"armL": (36, 134, 1), "armR": (190, 150, -1)}})
        out = []
        for i, p in enumerate((a, b, c, merge(c, {"body": {"dy": 26, "dx": -12}, "head": 4, "torso": -20}), e, g)):
            k = (1.0, 1.0, 0.95, 0.8, 0.5, 0.2)[i]
            def pre(f, m, k=k, i=i):
                self.grown(f, m, k + 0.2, leaf=1 if i < 4 else 0, under=False)
            def post(f, m, i=i, k=k):
                P.veins(f, m["torso"], VEIN_B["torso"], 0.9 + k * 1.1, self.sap[2], self.sap[3])
                if i in (1, 2, 3):                      # gai gỗ bắn chùm về phía trước
                    for j in range(7 + 2 * i):
                        x = 70 - 64 * float(noise(j, i, 5))
                        y = 70 + 130 * float(noise(j, i, 6))
                        L = 18 + 12 * float(noise(j, i, 7))
                        P.spike(f, (x + L, y - L * 0.12), (x, y + L * 0.1), 3.2, self.bark if j % 3 else self.sap, self.dark, j)
                if i == 4:
                    for j in range(7):
                        f.paint(f.ell(14 + 60 * float(noise(j, 2, 5)), 150 + 60 * float(noise(j, 2, 6)), 4, 2, 50 * j), self.sap[j % 3])
            out.append(self.shot(p, pup=self.pb, limbs=LIMBS_B, world=UPB, pre=pre, post=post))
        return out

    def row_guard(self):
        base = {"ik": {"legL": (80, 205), "legR": (188, 213)}}
        a = merge(base, {"body": {"dy": 10}, "torso": -2, "ik": {"armL": (66, 140, 1), "armR": (190, 140, -1)}})
        b = merge(base, {"body": {"dy": 20, "dx": 4}, "torso": 2, "head": 6, "ik": {"armL": (110, 104, 1), "armR": (126, 112, -1)}, "padL": 18, "padR": 10})
        c = merge(base, {"body": {"dy": 25, "dx": 6}, "torso": 4, "head": 9, "ik": {"armL": (124, 106, 1), "armR": (100, 112, -1)}, "padL": 26, "padR": 18})
        seq = (a, b, c, merge(c, {"body": {"dy": 27, "dx": 8}, "torso": 6}), merge(c, {"body": {"dy": 24, "dx": 4}, "torso": 2, "head": 12}), merge(c, {"body": {"dy": 28, "dx": 10}, "torso": 8, "head": 4}))
        out = []
        for i, p in enumerate(seq):
            def post(f, m, i=i):
                if i >= 2:                              # vỏ cây mọc dày thành khiên
                    k = (0.5, 1, 0.9, 1)[i - 2]
                    for j, (n, b) in enumerate((("foreR", (190, 116)), ("foreR", (216, 130)), ("foreL", (60, 128)), ("foreL", (74, 116)), ("foreR", (222, 152)), ("foreL", (50, 146)))):
                        x, y = app(m[n], b)
                        an = (-2.4, -1.9, -2.8, -1.5, -2.1, 2.7)[j]
                        P.spike(f, (x, y), (x + math.cos(an) * 24 * k, y + math.sin(an) * 24 * k), 5, self.bark, self.dark, j)
                if i in (3, 5):
                    P.debris(f, 96, 110, 6, 58, 1.0, self.bark, self.dark, i, 1.5, 3)
                    P.star(f, 92, 112, 16 if i == 3 else 11, (self.cream[1], self.cream[2]))
            out.append(self.shot(p, post=post, z={"upR": 8, "foreR": 10, "fistR": 11, "upL": 9, "foreL": 12, "fistL": 13}))
        return out

    def row_grab(self):
        base = {"ik": {"legL": (72, 205), "legR": (192, 213)}}
        a = merge(base, {"body": {"dy": 12, "dx": 10}, "torso": 12, "ik": {"armL": (92, 150, 1)}, "upR": 22})
        b = merge(base, {"body": {"dy": 18, "dx": 12}, "torso": -10, "head": -2, "ik": {"armL": (34, 122, -1)}, "upR": 14, "padL": 16})
        c = merge(base, {"body": {"dy": 26, "dx": 12}, "torso": -20, "head": -2, "ik": {"armL": (40, 142, -1)}, "upR": 22, "padL": 14})
        d = merge(base, {"body": {"dy": 20, "dx": 14}, "torso": -4, "head": 2, "ik": {"armL": (56, 130, -1)}, "upR": 6, "padL": 14})
        e = merge(base, {"body": {"dy": 18, "dx": 8}, "torso": 10, "head": -4, "ik": {"armL": (44, 78, -1)}, "upR": 14, "padL": 34})
        g = merge(base, {"body": {"dy": 22, "dx": 8}, "torso": 12, "head": -2, "ik": {"armL": (50, 70, -1)}, "upR": -10, "padL": 38})
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def post(f, m, i=i):
                x, y = app(m["fistL"], (46, 176))
                d = (0, 1, 2, 2, 2, 2)[i]
                if d == 1:                              # rễ xoè như ngón tay
                    for j in range(5):
                        an = math.pi + (j - 2) * 0.42
                        P.tube(f, [(x, y, 5), (x + math.cos(an) * 18, y + math.sin(an) * 20, 4), (x + math.cos(an + 0.2) * 34, y + math.sin(an + 0.2) * 34, 0.9)], self.root, self.dark, seed=j, under=True)
                if d == 2:                              # ngón rễ khép lại thành lồng
                    q = 1.0 if i != 5 else 0.82
                    for j in range(5):
                        s = (j - 2) / 2
                        P.tube(f, [(x, y + s * 8, 5), (x - 22 * q, y + s * 30 * q, 4.4), (x - 46 * q, y + s * 22 * q, 3.4), (x - 56 * q, y + s * 5, 0.9)] if i == 2 else
                               [(x, y + s * 8, 5), (x - 16 * q + 4, y + s * 24 * q - 6, 4.4), (x - 30 * q, y + s * 20 * q - 14, 3.4), (x - 22 * q, y + s * 6 - 22, 0.9)], self.root, self.dark, seed=j, under=j > 2)
                if i in (4, 5):
                    P.veins(f, m["foreL"], [[(80, 116), (66, 132), (56, 150)]], 1.6, self.sap[2], self.sap[3])
            out.append(self.shot(p, post=post))
        return out

    def row_stagger(self):
        base = {"ik": {"legL": (96, 205), "legR": (186, 213)}}
        a = merge(base, {"body": {"dy": 8, "dx": 10}, "torso": 14, "head": 16, "ik": {"armL": (34, 110, 1), "armR": (226, 118, -1)}, "padL": 18, "padR": -18})
        b = merge(base, {"body": {"dy": 14, "dx": 20, "r": 4}, "torso": 22, "head": 24, "ik": {"armL": (36, 84, 1), "armR": (216, 108, -1), "legL": (90, 196, 1, 22), "legR": (204, 213)}, "padL": 30, "padR": -26})
        c = merge(base, {"body": {"dy": 20, "dx": 18}, "torso": 14, "head": 14, "ik": {"armL": (40, 140, 1), "armR": (222, 154, -1), "legL": (92, 205), "legR": (212, 213)}})
        d = merge(base, {"body": {"dy": 34, "dx": 6}, "torso": -14, "head": 16, "ik": {"armL": (64, 190, 1), "armR": (200, 196, -1), "legL": (84, 205), "legR": (200, 213)}, "padL": -10, "padR": 12})
        e = merge(base, {"body": {"dy": 38, "dx": 4}, "torso": -20, "head": 20, "ik": {"armL": (66, 196, 1), "armR": (196, 198, -1), "legL": (84, 205), "legR": (198, 213)}, "padL": -10, "padR": 14})
        g = merge(base, {"body": {"dy": 35, "dx": 6}, "torso": -16, "head": 13, "ik": {"armL": (68, 192, 1), "armR": (200, 196, -1), "legL": (84, 205), "legR": (198, 213)}, "padL": -8, "padR": 12})
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            def post(f, m, i=i):
                for n, pa in (("torso", [[(96, 66), (106, 84), (100, 98), (112, 108)], [(150, 104), (140, 112), (146, 126)]]), ("padR", [[(158, 60), (170, 72), (166, 84)], [(170, 72), (186, 76)]]), ("foreR", [[(210, 106), (204, 126), (214, 142)]])):
                    P.veins(f, m[n], pa, 1.5, self.dark)
                if i in (0, 1, 2):
                    P.debris(f, 140, 96, 9, 70 + 24 * i, 0.9, self.bark, self.dark, 40, 1.8, 4.4)
                if i == 0:
                    P.star(f, 96, 92, 22, (self.cream[0], self.cream[2]))
                if i >= 3:
                    P.dust(f, 132, 224, 84, 9, self.dust, i, 10, under=True, floor=225)
            out.append(self.shot(p, post=post))
        return out

    def row_get_up(self):
        out = []
        t2, t1 = self.src.tex(5, 2), self.src.tex(5, 1)
        for i in range(2):                              # chống bốn chi, nhổm lên
            f = self.fr()
            f.world = mat(dy=10 - 4 * i, sy=0.93 + 0.07 * i, sx=1.03 - 0.02 * i, kx=0.05 * i, ox=128, oy=219)
            P.dust(f, 128, 224, 100, 8, self.dust, i, 10, floor=225)
            f.draw(t2)
            P.debris(f, 120, 150, 5, 70, 0.8, self.bark, self.dark, i, 1.4, 3, under=True)
            out.append(self.done(f))
        f = self.fr()
        f.world = mat(dy=9, sy=1.02, kx=-0.05, ox=128, oy=219)
        f.draw(t1)
        self.roots(f, 176, 223, 5, 34, 10, 0.8, 4)
        out.append(self.done(f))
        base = {"ik": {"legL": (84, 205), "legR": (184, 213)}}
        a = merge(base, {"body": {"dy": 36, "dx": 4}, "torso": -20, "head": 10, "ik": {"armL": (60, 190, 1), "armR": (188, 200, -1)}, "padR": 10})
        b = merge(base, {"body": {"dy": 18, "dx": 0}, "torso": -8, "head": 0, "ik": {"armL": (52, 160, 1), "armR": (214, 164, -1)}})
        c = merge(base, {"body": {"dy": 4, "dx": -2}, "torso": 6, "head": -8, "upL": 16, "foreL": 18, "upR": -14, "foreR": -10, "padL": 8, "padR": -8})
        for i, p in enumerate((a, b, c)):
            def post(f, m, i=i):
                if i == 0:
                    self.roots(f, 186, 223, 4, 30, 8, 0.6, 4)
                if i == 2:
                    self.eyes(f, m, (self.cream[1], self.cream[2]))
                    P.debris(f, 134, 70, 6, 90, 0.8, self.bark, self.dark, 7, 1.4, 2.8, under=True)
            out.append(self.shot(p, post=post))
        return out

    def big(self, k):
        """Dáng lột xác: vai, ngực, tay nở ra theo k."""
        return {"torso": {"sx": 1 + 0.10 * k, "sy": 1 + 0.04 * k, "dy": -2 * k}, "padL": {"s": 1 + 0.26 * k, "dx": -6 * k}, "padR": {"s": 1 + 0.22 * k, "dx": 6 * k}, "upL": {"dx": -7 * k, "sx": 1 + 0.2 * k, "sy": 1 + 0.06 * k},
                "upR": {"dx": 7 * k, "sx": 1 + 0.2 * k, "sy": 1 + 0.06 * k}, "foreL": {"s": 1 + 0.16 * k}, "foreR": {"s": 1 + 0.16 * k}, "thighL": {"sx": 1 + 0.16 * k}, "thighR": {"sx": 1 + 0.16 * k}}

    def row_transform(self):
        """Quỳ gục, rễ từ đất quấn kín, gân sáng rực lên."""
        base = {"ik": {"legL": (84, 205), "legR": (184, 213)}}
        a = merge(base, {"body": {"dy": 30}, "torso": -18, "head": 14, "ik": {"armL": (64, 190, 1), "armR": (196, 194, -1)}})
        b = merge(base, {"body": {"dy": 44}, "torso": -24, "head": 22, "ik": {"armL": (74, 200, 1), "armR": (186, 202, -1)}, "padL": -12, "padR": 16})
        c = merge(base, {"body": {"dy": 50}, "torso": -18, "head": 26, "ik": {"armL": (92, 184, 1), "armR": (166, 186, -1)}, "padL": -16, "padR": 18})
        out = []
        for i, p in enumerate((a, b, c, merge(c, {"body": {"dy": 52}, "torso": -16}), merge(c, {"body": {"dy": 50}, "torso": -12, "head": 20}), merge(c, {"body": {"dy": 46}, "torso": -6, "head": 10}))):
            k = i / 5
            def pre(f, m, i=i, k=k):
                for j in range(int(3 + 7 * k)):          # rễ dựng sau lưng
                    x = 34 + 188 * float(noise(j, 1, 5))
                    h = (40 + 110 * float(noise(j, 2, 5))) * (0.35 + 0.65 * k)
                    s = (x - 128) / 90
                    P.tube(f, [(x + s * 14, 222, 7), (x + s * 24, 222 - h * 0.5, 5.6), (x - s * 10, 222 - h * 0.92, 4), (x - s * 34, 222 - h, 0.9)], self.root, self.dark, seed=j)
            def post(f, m, i=i, k=k):
                if i >= 1:
                    for n, pa in (("torso", [[(116, 88), (118, 108)], [(118, 100), (132, 118), (142, 128)], [(116, 92), (100, 100), (96, 110)], [(120, 92), (140, 84), (156, 92)]]), ("padR", [[(152, 80), (170, 64), (190, 72)], [(170, 64), (172, 52)]]), ("padL", [[(72, 92), (80, 76), (90, 60)]]), ("foreL", [[(72, 116), (66, 130), (58, 148)]]), ("foreR", [[(192, 104), (196, 126), (202, 154)]])):
                        P.veins(f, m[n], pa, 0.8 + 1.5 * k, self.sap[2], self.sap[3])
                wrap = int(round(8 * k))
                for j in range(wrap):                   # rễ quấn trước thân, đan chéo
                    y = 212 - j * 15 + 6 * (float(noise(j, 4, 9)) - 0.5)
                    s = 1 if j % 2 else -1
                    h = 34 + 22 * float(noise(j, 5, 9))
                    P.tube(f, [(134 - s * (80 - j * 2), 224, 8), (134 - s * (64 - j), y + h * 0.55, 7.4), (134 - s * 10, y + 4, 6.6), (134 + s * 40, y - h * 0.5, 5.4), (134 + s * (58 + 4 * (j % 3)), y - h * 0.55 + 10, 3.4), (134 + s * (66 + 4 * (j % 3)), y - h * 0.3 + 14, 1)], self.root, self.dark, seed=j + 9)
                if i >= 3:
                    for j in range(6):
                        an = j * 1.05 + i
                        f.paint(f.ell(134 + math.cos(an) * 84, 140 + math.sin(an) * 70, 2.4, 2.4), self.sap[2 + j % 2])
                P.dust(f, 130, 225, 96, 8 + 6 * k, self.dust, i, 12, under=True, floor=225)
            out.append(self.shot(p, pre=pre, post=post))
        return out

    def row_transform2(self):
        """Vỡ kén rễ: đứng dậy to hơn hẳn, gạc và cành phủ kín trời."""
        base = {"ik": {"legL": (74, 210), "legR": (200, 216)}}
        a = merge(base, {"body": {"dy": 52}, "torso": -10, "head": 22, "ik": {"armL": (92, 168, 1), "armR": (176, 172, -1)}})
        b = merge(base, {"body": {"dy": 34}, "torso": 0, "head": 6, "ik": {"armL": (24, 130, 1), "armR": (240, 132, -1)}})
        c = merge(base, {"body": {"dy": 26}, "torso": 8, "head": -6, "ik": {"armL": (32, 98, -1), "armR": (224, 98, 1)}})
        d = merge(base, {"body": {"dy": 28}, "torso": 9, "head": -10, "ik": {"armL": (34, 84, -1), "armR": (222, 86, 1)}})
        e = merge(base, {"body": {"dy": 30}, "torso": 2, "head": 2, "ik": {"armL": (30, 140, 1), "armR": (224, 146, -1)}})
        g = merge(base, {"body": {"dy": 31}, "torso": -2, "head": 8, "ik": {"armL": (34, 164, 1), "armR": (220, 168, -1)}})
        out = []
        for i, p in enumerate((a, b, c, d, e, g)):
            k = (0.25, 0.7, 1.0, 1.0, 1.0, 1.0)[i]
            q = merge(self.big(k), p)
            def pre(f, m, i=i, k=k):
                self.grown(f, m, 0.35 + 0.75 * k, leaf=1 if i > 1 else 0, under=False)
                if i == 1:
                    P.debris(f, 134, 120, 16, 124, 1.0, self.bark, self.dark, 3, 2, 6)
            def post(f, m, i=i, k=k):
                self.glow(f, m, 1.2 + 1.0 * k)
                x, y = app(m["head"], (128, 53))
                if i in (2, 3):
                    f.paint(f.ell(x - 1, y + 1, 7, 5, -20), self.dark)
                    f.paint(f.ell(x - 1, y + 2, 4.5, 2.6, -20), self.sap[2])
                if i in (1, 2, 3):
                    P.debris(f, 134, 150, 12, 100 + 10 * i, 1.0, self.bark, self.dark, i * 7, 1.8, 5)
                    P.dust(f, 132, 225, 118, 16, self.dust, i, 13, under=True, floor=225)
                if i in (2, 3, 4):
                    for j in range(9):
                        an = j * 0.7 + i * 0.5
                        f.paint(f.ell(134 + math.cos(an) * 112, 116 + math.sin(an) * 92, 3.4, 1.8, j * 40), self.sap[1 + j % 3])
                self.roots(f, 74, 224, 4, 34, 8, k, 2)
                self.roots(f, 198, 224, 4, 34, 8, k, 5)
            out.append(self.shot(q, pup=self.pb, limbs=LIMBS_B, world=UPB, pre=pre, post=post, lut=self.green if i else None))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            p = merge(self.big(1.0), {"body": {"dy": 31 + 2.2 * math.sin(t)}, "torso": {"r": -3 + 2 * math.sin(t)}, "head": 6 + 4 * math.sin(t + 1), "padL": {"r": 5 * math.sin(t)}, "padR": {"r": -5 * math.sin(t)},
                                      "ik": {"legL": (74, 210), "legR": (194, 216), "armL": (30 + 6 * math.sin(t), 158 - 11 * math.sin(t + 0.5), 1), "armR": (222 - 6 * math.sin(t), 164 - 11 * math.sin(t + 1.2), -1)}})
            def pre(f, m, t=t):
                for j, (mm, b, h) in enumerate((("torso", (150, 50), 60), ("torso", (110, 52), 52), ("padR", (196, 58), 46), ("padL", (84, 62), 42), ("torso", (130, 44), 66))):
                    x, y = app(m[mm], b)
                    P.flame(f, x, y + 10, 16, h + 9 * math.sin(t + j * 2.1), self.hot, t + j, lean=(j % 2 * 2 - 1) * 5, seed=j)
                self.grown(f, m, 0.92 + 0.06 * math.sin(t), leaf=0, under=False)
                a = f.a > 0
                f.a[a] = self.ember[f.a[a]]
            def post(f, m, i=i, t=t):
                self.glow(f, m, 1.9 + 0.5 * math.sin(t), hot=True)
                for j in range(8):                      # tàn lửa bốc lên
                    h = ((j * 0.37 + i / 6) % 1)
                    x = 30 + 200 * float(noise(j, 3, 5)) + 5 * math.sin(h * 9 + j)
                    f.paint(f.ell(x, 214 - h * 200, 2.6 * (1 - h) + 0.8, 3.2 * (1 - h) + 0.8), self.hot[1 + j % 2], under=False)
                for pa in ([(40, 223), (66, 219), (84, 224), (104, 221)], [(160, 222), (186, 226), (214, 221), (236, 224)]):
                    P.crack(f, pa, 1.8 + 0.6 * math.sin(t), self.hot[0], self.hot[2])
            out.append(self.shot(p, pup=self.pb, limbs=LIMBS_B, world=UPB, pre=pre, post=post, lut=self.ember))
        return out
