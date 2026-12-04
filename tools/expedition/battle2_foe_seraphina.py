"""Astral Painter Seraphina: nữ hoạ sĩ sao trời. Cất cánh, vung cọ, mưa sao, lột xác thành tinh tú. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Puppet, Source, Tex, Unit, app, erode, mat, merge, mul, noise, polymask, w_wave

UID = "astral_painter_seraphina"
STAR = [(60, 56, 150), (96, 150, 255), (176, 220, 255), (255, 222, 130), (255, 250, 232)]

PARTS = [
    dict(name="head", poly=[(116, 24), (136, 18), (152, 28), (166, 36), (164, 46), (150, 48), (142, 52), (137, 58), (128, 56), (121, 48), (118, 40)], pivot=(134, 54), parent="torso", z=6),
    dict(name="hair", poly=[(148, 46), (164, 44), (172, 56), (182, 78), (176, 106), (166, 98), (158, 92), (158, 70), (152, 58)], pivot=(152, 46), parent="head", z=-3),
    dict(name="footL", poly=[(84, 206), (98, 198), (120, 198), (122, 219), (84, 219)], pivot=(110, 200), parent="shinL", z=2, joint=4, cap=True),
    dict(name="shinL", poly=[(104, 158), (120, 158), (119, 202), (103, 204)], pivot=(112, 162), parent="thighL", z=2, joint=6, patch=[(104, 202), (103, 158), (121, 156), (119, 202)]),
    dict(name="thighL", poly=[(108, 118), (128, 118), (127, 152), (121, 166), (107, 166)], pivot=(119, 118), parent="body", z=1.6, joint=8, nohole=True, patch=[(108, 168), (107, 114), (130, 114), (128, 160), (121, 168)]),
    dict(name="footR", poly=[(158, 206), (164, 198), (178, 198), (184, 221), (158, 221)], pivot=(170, 200), parent="shinR", z=2, joint=4, cap=True),
    dict(name="shinR", poly=[(153, 160), (170, 156), (178, 202), (163, 204)], pivot=(160, 163), parent="thighR", z=2, joint=6, patch=[(162, 203), (152, 160), (168, 156), (178, 202)]),
    dict(name="thighR", poly=[(140, 118), (156, 118), (168, 162), (150, 168), (142, 148)], pivot=(148, 118), parent="body", z=1.6, joint=8, nohole=True, patch=[(150, 168), (140, 146), (138, 114), (158, 114), (169, 163)]),
    dict(name="torso", poly=[(110, 54), (136, 50), (158, 54), (162, 74), (158, 96), (152, 108), (116, 110), (112, 92)], pivot=(134, 108), parent="body", z=4, joint=8, cap=True,
         patch=[(116, 62), (134, 54), (154, 58), (157, 80), (147, 96), (150, 108), (118, 110), (121, 96), (114, 84)]),
]
LIMBS = {"legL": ("thighL", "shinL", "footL", (104, 208)), "legR": ("thighR", "shinR", "footR", (170, 208))}


class Seraphina(Unit):
    uid = UID
    foot = 219
    floor_cut = 4
    limbs = LIMBS

    def __init__(self):
        bad = [(156, 41, 139), (205, 41, 106), (213, 41, 148), (106, 49, 139)]
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=bad, accents=STAR)
        p = self.pal = self.src.pal
        N = p.near
        self.dark = N((32, 16, 32))
        self.plum = p.ramp((32, 16, 32), (90, 49, 82), (156, 90, 106), (205, 115, 106))
        self.gold = p.ramp((90, 49, 82), (156, 90, 106), (205, 115, 106), (246, 205, 172), (238, 230, 222))
        self.skin = p.ramp((205, 115, 106), (230, 164, 156), (246, 205, 172))
        self.white = p.ramp((115, 139, 156), (172, 180, 197), (238, 230, 222))
        self.s = [N(c) for c in STAR]
        a = self.src.get(0, 0).copy()
        S = (256, 256)
        yy, xx = np.mgrid[0:256, 0:256] + 0.5
        cut = lambda poly: Tex(np.where(polymask(S, poly), a, 0).astype(np.uint8))
        self.brushT = cut([(28, 218), (28, 206), (42, 172), (58, 160), (66, 154), (80, 140), (92, 142), (93, 158), (84, 176), (76, 192), (56, 208)])
        self.petal = [cut([(164, 60), (170, 46), (184, 36), (212, 28), (212, 36), (196, 56), (180, 60), (170, 58)]), cut([(168, 62), (194, 58), (218, 72), (214, 78), (182, 77), (170, 72)]), cut([(172, 82), (180, 76), (196, 84), (208, 100), (204, 106), (184, 98)])]
        self.pet0 = [((170, 56), -33), ((176, 68), 8), ((178, 82), 42)]
        b = a.copy()
        # bỏ cánh, sao, cọ, hai tay; vá eo bằng áo nịt vẽ lại
        b[polymask(S, [(158, 30), (222, 24), (222, 108), (176, 108), (176, 80), (166, 58)]) & (xx > 168)] = 0
        b[:24] = 0
        b[polymask(S, [(20, 222), (20, 120), (97, 120), (99, 150), (90, 178), (86, 200), (60, 222)]) & (xx < 88)] = 0
        b[polymask(S, [(84, 50), (112, 50), (113, 92), (112, 112), (108, 140), (90, 160), (84, 160)])] = 0
        waist = polymask(S, [(113, 78), (156, 76), (158, 92), (153, 110), (148, 120), (118, 120), (113, 110)])
        st = np.abs(np.sin((xx - 133) * 0.34 + (yy - 80) * 0.01)) < 0.3
        shade = np.where(xx > 146, N((32, 16, 32)), np.where(xx < 118, N((32, 16, 32)), N((90, 49, 82))))
        shade = np.where(st & (xx < 146), N((156, 90, 106)), shade)
        keep = (yy < 84) & ~((xx > 138) & (yy > 80))
        b[waist & ~keep] = shade[waist & ~keep]
        belt = waist & (np.abs(yy - 106 - 0.012 * (xx - 134) ** 2 * -1 - 3) < 3.4)
        b[belt] = np.where((yy - 106 + 0.012 * (xx - 134) ** 2)[belt] < 3, N((246, 205, 172)), N((205, 115, 106)))
        nip = np.exp(-(((yy - 97) / 9.5) ** 2))              # thắt eo
        b[(yy > 76) & (yy < 112) & ((xx < 113 + 8 * nip) | (xx > 157 - 12 * nip)) & (xx > 108) & (xx < 164)] = 0
        b[(np.hypot(xx - 133, yy - 109) < 4.2)] = N((205, 115, 106))
        b[(np.hypot(xx - 133, yy - 109) < 2.6)] = self.s[2]
        self.pup = Puppet(b, PARTS, body_pivot=(134, 116), dark=self.dark, hull=[(114, 108), (152, 106), (168, 124), (182, 160), (198, 190), (188, 202), (160, 198), (140, 207), (120, 196), (96, 198), (92, 186), (108, 140)], body_also=[(114, 100), (154, 100), (154, 118), (114, 118)])
        lum = lambda c: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
        # hoá tinh tú: vải thành trời đêm, da thành ánh sao
        self.night = p.lut(pairs=[(N((90, 49, 82)), self.s[0]), (N((156, 90, 106)), self.s[1]), (N((205, 115, 106)), self.s[1]), (N((230, 164, 156)), self.s[2]), (N((246, 205, 172)), N((238, 230, 222))), (N((172, 148, 164)), self.s[2])])
        self.ghost = np.array([0] + [self.s[0] if lum(c) < 90 else self.s[1] if lum(c) < 180 else self.s[2] for c in p.rgb[1:]] + [0] * (256 - len(p.rgb)), np.uint8)

    # ---- bộ phận
    def brush(self, f, grip, ang, up=111, down=56, s=1.0, lut=None, col=None):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        at = lambda d: (grip[0] + ux * d, grip[1] + uy * d)
        mp = (lambda c: [int(lut[q]) for q in c]) if lut is not None else (lambda c: c)
        k = up / 111
        P.tube(f, [(*at(-down), 2.0), (*at(0), 2.4), (*at(44 * k), 2.6)], mp(self.gold[1:]), self.dark, tex="ring", n=90)
        f.paint(f.ell(*at(-down), 3.6, 3.6), self.dark)
        f.paint(f.ell(*at(-down), 2.6, 2.6), mp(self.gold)[3])
        f.draw(self.brushT, mul(mat(dx=grip[0] - 102, dy=grip[1] - 128), mat(ang - 129, sx=s * k, sy=s * k, ox=102, oy=128)), rim=self.dark, lut=lut)
        if col is not None:                                  # đầu cọ nhúng màu sao
            t = at(up * 0.86)
            for j in range(3):
                q = at(up * (0.72 + 0.1 * j))
                f.paint(f.ell(q[0], q[1], 7 - 2 * j, 5 - 1.2 * j, ang) & (f.a > 0), self.s[col + (j > 1)])
            f.paint(f.ell(*t, 2.2, 2.2), self.s[4])
        return at(up)

    def arm(self, f, sh, hand, bend=1, L=(33, 32), lut=None, far=False):
        dx, dy = hand[0] - sh[0], hand[1] - sh[1]
        k = math.hypot(dx, dy) or 1
        d = max(8.0, min(k, sum(L) - 0.4))
        hand = (sh[0] + dx / k * d, sh[1] + dy / k * d)
        ca = (L[0] ** 2 + d * d - L[1] ** 2) / (2 * L[0] * d)
        b = math.atan2(dy, dx) + bend * math.acos(max(-1, min(1, ca)))
        el = (sh[0] + math.cos(b) * L[0], sh[1] + math.sin(b) * L[0])
        mp = (lambda c: [int(lut[q]) for q in c]) if lut is not None else (lambda c: c)
        mid = lambda t: (sh[0] + (el[0] - sh[0]) * t, sh[1] + (el[1] - sh[1]) * t)
        P.tube(f, [(*mid(0.35), 5.0), (*mid(0.7), 4.8), (*el, 4.2)], mp([self.skin[0], self.skin[0], self.skin[1]]), self.dark, tex="plain")
        P.tube(f, [(sh[0], sh[1] - 1, 8.4), (*mid(0.28), 8.0), (*mid(0.52), 6.0)], mp([self.plum[0], self.plum[0], self.plum[1], self.plum[2]]), self.dark, tex="plain")   # cầu vai
        P.tube(f, [(*mid(0.46), 6.4), (*mid(0.56), 6.4)], mp(self.gold[2:]), self.dark, tex="plain")
        P.tube(f, [(*el, 6.6), ((el[0] + hand[0]) / 2, (el[1] + hand[1]) / 2, 5.8), (*hand, 4.2)], mp([self.plum[0], self.plum[1], self.plum[1], self.plum[2]]), self.dark, tex="plain")
        ux, uy = (hand[0] - el[0]) / L[1], (hand[1] - el[1]) / L[1]
        P.tube(f, [(el[0] + ux * 3 - uy * 6, el[1] + uy * 3 + ux * 6, 2.4), (el[0] + ux * 3 + uy * 6, el[1] + uy * 3 - ux * 6, 2.4)], mp(self.gold[2:]), self.dark, tex="plain")
        P.web_line(f, [(el[0] + ux * 8 - uy, el[1] + uy * 8 + ux), (hand[0] - ux * 5, hand[1] - uy * 5)], mp(self.gold)[3], 0.8)
        P.tube(f, [(*hand, 5.0), (hand[0] + ux * 5, hand[1] + uy * 5, 4.0)], mp([self.plum[0], self.plum[1], self.plum[2]]), self.dark, tex="plain")
        for j in range(3):
            x, y = hand[0] + ux * 4 - uy * (j - 1) * 3, hand[1] + uy * 4 + ux * (j - 1) * 3
            f.paint(f.ell(x, y, 1.2, 1.2), mp(self.gold)[3])
        return hand

    def wings(self, f, m, k=1.0, beat=0.0, lut=None):
        """Ba cánh lá sau lưng (mảnh cắt từ sheet cũ), xoè theo k."""
        for j, (piv, a0) in enumerate(self.pet0):
            x, y = app(m["torso"], (160, 58 + 11 * j))
            rot = beat * (14 - 8 * j) + (k - 1) * (-22 + 12 * j)
            f.draw(self.petal[j], mul(mat(dx=x - piv[0], dy=y - piv[1]), mat(rot, sx=k, sy=k, ox=piv[0], oy=piv[1])), rim=self.dark, lut=lut)

    def bigwings(self, f, m, k, t, n=3, both=True):
        """Cánh sao lớn: lông dài hai bên, gốc xanh đêm, ngọn trắng."""
        for s in ((-1, 1) if both else (1,)):
            x, y = app(m["torso"], (134 + s * 18, 66))
            for j in range(n * 3):
                q = j / (n * 3 - 1)
                a = math.radians(-90 + s * (22 + 112 * q + 7 * math.sin(t + q * 2)))
                L = (112 - 40 * abs(q - 0.35)) * k
                tx, ty = min(250, max(5, x + math.cos(a) * L)), min(206, max(6, y + math.sin(a) * L))
                P.feather(f, (x, y), (tx, ty), 10 * (0.6 + 0.4 * k), [self.s[0], self.s[1], self.s[2], self.white[2]] if j % 2 else [self.s[0], self.s[0], self.s[1], self.s[2]], self.dark, bend=-s * 6)
            for j in range(3):
                a = math.radians(-90 + s * (30 + 34 * j + 6 * math.sin(t)))
                P.star(f, min(246, max(8, x + math.cos(a) * 70 * k)), y + math.sin(a) * 70 * k, 6 * k, (self.s[3], self.s[4]))

    def crown(self, f, m, i, k=1.0, big=False):
        x, y = app(m["head"], (134, 34))
        for j in range(5 if not big else 8):
            n = 5 if not big else 8
            a = math.radians(-90 + (j - (n - 1) / 2) * (30 if not big else 26) + 4 * math.sin(i * 1.3))
            R = (22 if not big else 30) * k
            sx, sy = x + math.cos(a) * R, max(6, y + math.sin(a) * R * 0.95 + 1.2 * math.sin(i * 1.7 + j))
            P.star(f, sx, sy, 5.4 if not big else 7, (self.gold[2], self.s[3], self.s[4]) if big else (self.gold[2], self.gold[3], self.gold[4]), thin=0.45)
        if big:
            P.ring(f, x, y - 4, 27 * k, 25 * k, 2, (self.s[1], self.s[2]), gap=24, rot=i * 10)

    def skirt(self, f, m, ph, wind, lut=None):
        a, b = app(m["body"], (112, 112)), app(m["body"], (156, 110))
        c, d = app(m["body"], (92, 196)), app(m["body"], (196, 192))
        mp = (lambda q: [int(lut[z]) for z in q]) if lut is not None else (lambda q: q)
        P.drape(f, a, b, (c[0] - wind * 0.3, min(213, c[1])), (min(247, max(d[0] - wind, d[0] - 20)), min(209, d[1] - abs(wind) * 0.35)), mp(self.plum[:3]), self.dark, n=11, bend=(8 - wind * 0.2, 8), ragged=12, ph=ph, flap=6, seed=2, under=True)

    def paintline(self, f, pts, w, cols=None):
        """Nét cọ sao: lõi sáng, mép xanh, có đốm."""
        cols = cols or (self.s[0], self.s[1], self.s[2], self.s[4])
        for k, c in enumerate(cols):
            q = 1 - k / len(cols)
            P.tube(f, [(x, y, max(0.8, w * r * q)) for x, y, r in pts], [c], 0, tex="plain")
        for j, (x, y, r) in enumerate(pts):
            P.star(f, x + 6 * math.sin(j * 2.1), y + 8 * math.cos(j * 1.7), 4, (self.s[3], self.s[4]))

    def dots(self, f, cx, cy, w, h, n, seed):
        for j in range(n):
            x, y = cx + (float(noise(j, seed, 3)) - 0.5) * 2 * w, cy - float(noise(j, seed, 4)) * h
            if j % 4 == 0:
                P.star(f, x, y, 3.5 + 2 * float(noise(j, seed, 5)), (self.s[3], self.s[4]))
            else:
                z = 0.8 + 1.1 * float(noise(j, seed, 5))
                f.paint(f.ell(x, y, z, z), self.s[1 + j % 3])

    def eyes(self, f, m):
        for p in ((126, 39), (134, 40)):
            x, y = app(m["head"], p)
            f.paint(f.ell(x, y, 2.4, 1.4), self.s[1])
            f.paint(f.ell(x, y, 1.2, 0.8), self.s[4])

    def go(self, p, br=None, rh=-34, lh=None, pre=None, post=None, mid=None, ph=0.0, wind=0.0, wk=1.0, beat=0.0, big=0.0, lut=None, bl=1, bR=-1, up=100, down=56, col=None, eyes=False, crown=True, ghost=None, night=False, brz=7, bs=1.0):
        lut = self.night if night else lut

        def pr(f, m):
            if ghost:
                q = self.pup.solve(merge({}, p), self.limbs)
                keep = f.world
                for dx, dy in ghost:
                    f.world = mul(mat(dx=dx, dy=dy), keep)
                    self.pup.draw(f, q, lut=self.ghost, rim=False)
                f.world = keep
            if pre:
                pre(f, m)
            if big:
                self.bigwings(f, m, big, ph, both=night or big > 0.6)
            else:
                self.wings(f, m, wk, beat, lut)
            if crown:
                self.crown(f, m, ph, big=night)

        def skirt(f, m):
            self.skirt(f, m, ph, wind, lut)

        def limbs(f, m):
            sl, sr = app(m["torso"], (115, 68)), app(m["torso"], (153, 68))
            hl = lh
            hr = rh
            if br:
                g, ang = br
                if hl is None:
                    hl = g
                if isinstance(rh, (int, float)):
                    a = math.radians(ang)
                    hr = (g[0] + math.cos(a) * rh, g[1] + math.sin(a) * rh)
            if hr is not None:
                self.arm(f, sr, hr, bR, lut=lut, far=False)
            if br:
                self.brush(f, br[0], br[1], up, down, bs, lut if night else None, col)
            if hl is not None:
                self.arm(f, sl, hl, bl, lut=lut)
            if mid:
                mid(f, m)

        def po(f, m):
            if eyes or night:
                self.eyes(f, m)
            if post:
                post(f, m)

        wav = w_wave(3.0, 0.05, ph, 130, 208)
        fns = {"body": lambda x, y: (lambda a, b: (a + wind * 0.5 * np.clip((b - 124) / 80, 0, 1) ** 1.5, b))(*wav(x, y)), "hair": lambda x, y: (x + (wind * 0.35) * np.clip((y - 50) / 50, 0, 1) + 2.5 * np.sin(y * 0.11 + ph) * np.clip((y - 50) / 40, 0, 1), y)}
        return self.shot(p, pre=pr, post=po, inter=[(-6, skirt), (7, limbs)], fns=fns, lut=lut)

    def st(self, dy=0.0, dx=0.0, lean=0.0, head=0.0, lx=104, rx=170, ly=208, ry=208, la=0, ra=0, **kw):
        return merge({"body": {"dy": dy, "dx": dx}, "torso": lean, "head": head, "ik": {"legL": (lx, ly, 1, la), "legR": (rx, ry, 1, ra)}}, kw)

    def air(self, dy, dx=0.0, lean=0.0, head=0.0, t=0.0, **kw):
        return merge({"body": {"dy": dy, "dx": dx}, "torso": lean, "head": head, "ik": {"legL": (118 + dx + 4 * math.sin(t), 200 + dy, 1, 34), "legR": (150 + dx + 4 * math.cos(t), 204 + dy, 1, 40)}}, kw)

    # ---- hàng
    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            lx, ly = 106 + 17 * math.cos(t), 208 - 11 * max(0, math.sin(t))
            rx, ry = 162 + 17 * math.cos(t + math.pi), 208 - 11 * max(0, math.sin(t + math.pi))
            p = self.st(2.5 * abs(math.cos(t)), -2, -3 + 2 * math.sin(t), 2 - 2 * math.sin(t), lx, rx, ly, ry, -14 * max(0, math.sin(t)), -14 * max(0, math.sin(t + math.pi)))
            g = (102 + 5 * math.cos(t), 126 + 3 * math.sin(t))
            def post(f, m, i=i):
                self.paintline(f, [(26 + 3 * math.sin(i), 214, 0.4), (44, 216, 0.8), (70 + 10 * math.cos(t), 217, 0.2)], 3)
            out.append(self.go(p, (g, 131 + 4 * math.sin(t)), ph=t, wind=-8, beat=0.6 * math.sin(t * 2), post=post))
        return out

    def row_dash(self):
        """Lướt sát đất bằng cánh, đầu cọ kéo vệt sao."""
        data = [(10, 8, 12, (104, 122), 120), (2, 4, -18, (92, 128), 150), (-2, 2, -28, (84, 126), 170), (-4, 0, -32, (82, 122), 176), (-2, 2, -26, (86, 126), 166), (4, 4, 2, (98, 122), 140)]
        out = []
        for i, (dy, dx, lean, g, ang) in enumerate(data):
            fly = i in (1, 2, 3, 4)
            t = i * 2.0
            g = (g[0] + (36 if fly else 0), g[1])
            p = merge({"body": {"dy": dy + (4 if fly else 0), "dx": dx + (26 if fly else 0)}, "torso": lean, "head": -lean * 0.6, "ik": {"legL": (168 + 4 * math.sin(t), 196, 1, 50), "legR": (206, 200 + 4 * math.cos(t), 1, 56)}}) if fly else self.st(dy, dx, lean, -lean * 0.4, 96, 178)
            def pre(f, m, i=i, fly=fly):
                if fly:
                    self.paintline(f, [(250, 150 + 6 * math.sin(i * 2), 0.3), (206, 160, 0.9), (160, 168 + 5 * math.sin(i), 1.1), (110, 160, 0.6)], 7)
            def post(f, m, i=i, fly=fly):
                if fly:
                    self.dots(f, 170, 218, 80, 60, 14, i)
                    for j in range(4):
                        P.web_line(f, [(150 + 10 * j, 70 + 30 * j), (214 + 8 * j, 70 + 30 * j)], self.s[1 + j % 2], 0.8, under=True)
            out.append(self.go(p, (g, ang), ph=t, wind=-30 if fly else 0, wk=1.15 if fly else 1, beat=(0.6 if i % 2 else -0.6), pre=pre, post=post, up=86 if fly else 100, col=2 if fly else None, ghost=[(36, 0), (18, 0)] if fly else None))
        return out

    def row_leap(self):
        """Cất cánh, treo trên không, sà xuống."""
        data = [(26, 0, -10, (92, 150), 140), (-14, 2, 6, (92, 112), 130), (-22, 4, 4, (98, 98), 150), (-24, 4, 8, (106, 88), 200), (-10, -6, -20, (80, 104), 160), (28, -6, -24, (76, 158), 168)]
        out = []
        for i, (dy, dx, lean, g, ang) in enumerate(data):
            air = i in (1, 2, 3, 4)
            p = self.air(dy, dx + 8, lean, -lean * 0.4, i) if air else self.st(dy, dx + 6, lean, -lean * 0.4, 92, 186)
            def pre(f, m, i=i, air=air):
                if air:
                    for j in range(3):
                        P.ring(f, 138, 210 - 7 * j, 52 - 10 * j, 8 - j, 3, (self.s[0], self.s[1]), gap=50, rot=i * 50 + j * 40)
            def post(f, m, i=i, air=air):
                if air:
                    self.dots(f, 140, 216, 70, 90, 14, i)
                if i == 5:
                    P.dust(f, 130, 218, 104, 14, [self.s[0], self.s[1], self.s[2]], 2, 13, under=True, floor=220)
                    self.paintline(f, [(8, 200, 0.2), (40, 212, 1.0), (100, 216, 0.8), (160, 214, 0.2)], 6)
            out.append(self.go(p, (g, ang), ph=i * 1.4, wind=12 if i in (1, 2) else -10, wk=1.25 if air else 1.0, beat=(0, 1, -1, 1, -0.4, 0)[i], big=0.55 if air else 0, pre=pre, post=post, up=92, col=2 if i > 2 else None))
        return out

    def row_slam(self):
        """Giơ cọ qua đầu rồi quật xuống, mực sao bắn tung."""
        data = [(4, 4, 6, (110, 104), 300), (6, 8, 12, (118, 66), 330), (8, 10, 15, (124, 58), 344), (8, -4, -14, (84, 78), 206), (26, -8, -32, (72, 154), 154), (24, -6, -28, (74, 152), 156)]
        out = []
        for i, (dy, dx, lean, g, ang) in enumerate(data):
            p = self.st(dy, dx + 6, lean, -lean * 0.4, 92, 184)
            def pre(f, m, i=i):
                if i == 3:
                    P.crescent(f, 120, 110, 98, 200, 330, 24, [self.s[0], self.s[1], self.s[2], self.s[4]])
            def post(f, m, i=i):
                if i >= 4:
                    P.star(f, 26, 190, 32 if i == 4 else 20, (self.s[1], self.s[3], self.s[4]))
                    P.dust(f, 46, 218, 50, 12, [self.s[0], self.s[1], self.s[2]], i, 9, under=True, floor=220)
                    for j in range(7):                       # tia mực
                        a = math.radians(200 + 23 * j)
                        L = (26 + 22 * float(noise(j, i, 1))) * (1 if i == 4 else 1.3)
                        P.spike(f, (34, 208), (max(4, 34 + math.cos(a) * L), 208 + math.sin(a) * L), 4, [self.s[0], self.s[1], self.s[2]], 0, j)
                    self.dots(f, 60, 214, 56, 100, 14, i)
            out.append(self.go(p, (g, ang), ph=i, wind=(-4, -8, -10, 18, 20, 10)[i], beat=(0, 0.5, 0.8, -0.6, -0.8, -0.4)[i], up=88, down=48, col=2 if i > 1 else None, pre=pre, post=post, eyes=i > 1))
        return out

    def row_roar(self):
        """Giơ cọ triệu vòng sao."""
        out = []
        for i in range(6):
            k = (0.25, 0.65, 1, 1, 1, 0.5)[i]
            s = 3 * math.sin(i * 2.1)
            p = self.st(4 - 6 * k + s * 0.4, 6, 4 * k, -8 * k, 98, 176)
            def pre(f, m, i=i, k=k):
                for j in range(3):
                    P.ring(f, 134, 96, (34 + 28 * j) * k, (34 + 28 * j) * k, 3, (self.s[0], self.s[1], self.s[2]), gap=40 - 6 * j, rot=(-1) ** j * i * 24)
                for j in range(8):
                    a = 2 * math.pi * j / 8 + i * 0.26
                    P.star(f, 134 + math.cos(a) * 90 * k, 98 + math.sin(a) * 84 * k, 8 * k, (self.s[1], self.s[3], self.s[4]))
            def post(f, m, i=i, k=k):
                self.dots(f, 130, 216, 110, 180, int(16 * k), i)
            out.append(self.go(p, ((86 - 4 * k, 110 - 34 * k + s), 128 + 98 * k), rh=(186 + 14 * k, 110 - 46 * k - s), pre=pre, post=post, ph=i * 1.4, wind=8 * k, wk=1 + 0.2 * k, beat=math.sin(i * 2), up=84, down=40, col=2, eyes=True))
        return out

    def row_windup_a(self):
        data = [(2, 4, (106, 118), 110), (6, 10, (122, 108), 70), (8, 16, (134, 100), 40), (10, 20, (140, 96), 22), (11, 22, (142, 94), 16), (11, 24, (143, 92), 10)]
        out = []
        for i, (dy, lean, g, ang) in enumerate(data):
            p = self.st(dy, 0, lean * 0.7, -lean * 0.6, 94, 178)
            def post(f, m, i=i, g=g, ang=ang):
                a = math.radians(ang)
                x, y = g[0] + math.cos(a) * 78, g[1] + math.sin(a) * 78
                self.dots(f, x, y + 18, 18 + 3 * i, 36, 3 + 2 * i, i)
                P.star(f, x, y, 4 + 2.4 * i, (self.s[1], self.s[3], self.s[4]))
                for j in range(2):
                    P.crescent(f, x, y, 16 + 6 * j + 2 * i, i * 60 + j * 180, i * 60 + j * 180 + 90, 3, [self.s[1], self.s[2]], taper=0.6)
            out.append(self.go(p, (g, ang), ph=-i * 0.8, wind=-3 * i, beat=0.15 * i + (0.3 if i == 5 else 0), up=78, down=40, rh=-28, col=2 if i > 1 else None, post=post, eyes=i > 2))
        return out

    def row_swing_a(self):
        """Nét cọ ngang lớn, để lại dải ngân hà."""
        data = [(12, 18, 4, (142, 104), 30), (14, 4, 0, (116, 118), 78), (16, -14, -6, (92, 124), 128), (16, -26, -10, (74, 112), 176), (10, -18, -8, (74, 98), 214), (4, -4, -2, (92, 110), 196)]
        out = []
        for i, (dy, lean, dx, g, ang) in enumerate(data):
            p = self.st(dy, dx + 10, lean * 0.8, -lean * 0.5, 88, 190)
            g = (g[0] + 10, g[1])
            def pre(f, m, i=i):
                if 0 < i < 5:
                    a0, a1 = [(10, 80), (24, 130), (66, 178), (120, 214)][i - 1]
                    P.crescent(f, 126, 116, 108, a0, a1, 30 if i < 4 else 18, [self.s[0], self.s[1], self.s[2], self.s[4]], squash=0.88)
            def post(f, m, i=i):
                if 0 < i < 5:
                    for j in range(5):
                        a = math.radians((60, 100, 140, 180)[i - 1] - 14 * j)
                        P.star(f, 126 + math.cos(a) * 100, 116 + math.sin(a) * 88, 8 - j, (self.s[3], self.s[4]))
                    self.dots(f, 80, 210, 70, 130, 12, i)
            out.append(self.go(p, (g, ang), ph=i * 1.4, wind=(-8, 10, 22, 26, 14, 4)[i], beat=(-0.5, 0.5, 1, 0.6, 0, -0.3)[i], up=84, down=44, col=2, pre=pre, post=post, eyes=True))
        return out

    def row_windup_b(self):
        """Vẽ một vòng sao trước mặt."""
        out = []
        for i in range(6):
            a = -90 - 66 * i
            ar = math.radians(a)
            c = (64, 104)
            tip = (c[0] + math.cos(ar) * 40, c[1] + math.sin(ar) * 46)
            g = (126 + 5 * math.cos(ar), 104 + 14 * math.sin(ar))
            ang = math.degrees(math.atan2(tip[1] - g[1], tip[0] - g[0]))
            p = self.st(6 + 2 * math.sin(i), 18, 2 + 4 * math.sin(ar), -4, 104, 190)
            def post(f, m, i=i, tip=tip):
                q = []
                for j in range(int(3 + 4 * i)):
                    b = math.radians(-90 - 66 * i * j / max(1, 2 + 4 * i))
                    q.append((c[0] + math.cos(b) * 40, c[1] + math.sin(b) * 46, 0.5 + 0.5 * j / (3 + 4 * i)))
                if i:
                    self.paintline(f, q, 5)
                P.star(f, *tip, 12, (self.s[1], self.s[3], self.s[4]))
                self.dots(f, 64, 150, 50, 90, 4 + 2 * i, i)
            up = max(50, min(100, math.hypot(tip[0] - g[0], tip[1] - g[1])))
            out.append(self.go(p, (g, ang), rh=-26, ph=i * 1.2, wind=-4, beat=0.6 * math.sin(i * 2), up=up, down=42, col=2, post=post, eyes=i > 2))
        return out

    def row_swing_b(self):
        """Đâm cọ xuyên vòng sao: chùm sao bắn tới."""
        data = [(8, 10, 24, (140, 108), 184), (12, -14, 12, (104, 112), 182), (16, -26, 8, (90, 112), 180), (16, -27, 8, (91, 113), 180), (10, -14, 12, (104, 112), 184), (4, 0, 16, (112, 116), 160)]
        out = []
        for i, (dy, lean, dx, g, ang) in enumerate(data):
            p = self.st(dy, dx, lean, -lean * 0.5, 94 + 6, 196)
            def pre(f, m, i=i):
                for j in range(2):
                    k = 1 if i < 4 else 0.6
                    P.ring(f, 60 - 4 * i, 110, (22 + 5 * i) * k, (46 + 4 * i) * k, 5 - j * 2, (self.s[0], self.s[1], self.s[2]) if j == 0 else (self.s[3], self.s[4]), gap=30 + 20 * j, rot=i * 30)
            def post(f, m, i=i, g=g):
                if i in (1, 2, 3):
                    for j in range(7):
                        x = 8 + 13 * j
                        P.star(f, x, 110 + (j % 3 - 1) * (10 + 5 * i) + 4 * math.sin(i * 2 + j), 10 - j, (self.s[1], self.s[3], self.s[4]))
                    P.star(f, 14, 111, 26, (self.s[1], self.s[3], self.s[4]))
                self.dots(f, 60, 160, 56, 100, 10, i)
            out.append(self.go(p, (g, ang), rh=-34, ph=i * 1.5, wind=-20 if i in (1, 2, 3) else -4, beat=(0.4, -0.8, -1, -0.6, 0, 0.4)[i], up=82, down=50, col=2, pre=pre, post=post, eyes=True))
        return out

    def row_special_a(self):
        """Bay lên vẽ bầu trời sao."""
        out = []
        for i in range(6):
            k = (i + 1) / 6
            t = i * 1.3
            p = self.air(-4 - 14 * k + 2 * math.sin(t), 4, 4 * k, -8 * k, t)
            def pre(f, m, i=i, k=k):
                r = 30 + 64 * k
                f.paint(f.ell(132, 92, r, r * 0.96), self.s[0])
                f.paint(f.ell(132, 92, r * 0.93, r * 0.89), self.dark)
                for j in range(int(26 * k)):
                    a, q = 2 * math.pi * float(noise(j, 1, 3)), math.sqrt(float(noise(j, 2, 3)))
                    x, y = 132 + math.cos(a) * r * 0.86 * q, 92 + math.sin(a) * r * 0.82 * q
                    if j % 4 == i % 4:
                        P.star(f, x, y, 5, (self.s[2], self.s[4]))
                    else:
                        f.paint(f.ell(x, y, 1.1, 1.1), self.s[2 + j % 3])
                P.ring(f, 132, 92, r, r * 0.96, 4, (self.s[1], self.s[2]), gap=36, rot=i * 18)
            def post(f, m, i=i, k=k):
                for j in range(3):
                    P.ring(f, 136, 213 - 5 * j, 50 - 11 * j, 6 - j, 2.4, (self.s[0], self.s[1]), gap=50, rot=i * 40 + j * 50, under=True)
                self.dots(f, 134, 216, 70, 100, 12, i)
            out.append(self.go(p, ((92 + 6 * math.cos(t), 90 - 12 * k), 160 + 50 * k + 8 * math.sin(t)), rh=(190 + 8 * k, 100 - 36 * k), ph=t, wind=6, big=0.5 + 0.45 * k, beat=math.sin(t), up=82, down=38, col=2, pre=pre, post=post, eyes=True))
        return out

    def row_special_a2(self):
        """Mưa sao."""
        out = []
        for i in range(6):
            t = i * 1.3
            p = self.air(-18 + 3 * math.sin(t), 8, (-6, -12, -12, -10, -8, -4)[i], 4, t)
            def pre(f, m, i=i):
                P.ring(f, 138, 88, 92, 88, 4, (self.s[0], self.s[1], self.s[2]), gap=36, rot=i * 22)
                for j in range(9):                           # sao băng chéo
                    z = ((j * 0.37 + i * 0.21) % 1)
                    x, y = 250 - 250 * z + 40 * float(noise(j, 1, 2)) - 30, -10 + 226 * z + 30 * float(noise(j, 2, 2)) - 10
                    x, y = min(244, max(8, x)), min(206, max(8, y))
                    L = 34
                    P.spike(f, (x, y), (min(252, x + L), max(2, y - L)), 4.5, [self.s[0], self.s[1], self.s[2]], 0, j)
                    P.star(f, x, y, 9, (self.s[1], self.s[3], self.s[4]))
            def post(f, m, i=i):
                for j in range(5):
                    z = ((j * 0.41 + i * 0.27) % 1)
                    x, y = min(246, max(8, 200 - 230 * z + 24 * j)), min(210, 30 + 190 * z)
                    P.spike(f, (x, y), (min(252, x + 22), y - 24), 4, [self.s[0], self.s[1], self.s[2]], 0, j)
                    P.star(f, x, y, 11, (self.s[1], self.s[3], self.s[4]))
                for j in range(4):
                    x = 18 + 60 * j + 14 * math.sin(i * 2 + j)
                    P.star(f, x, 208, 10 + 6 * ((i + j) % 2), (self.s[1], self.s[3], self.s[4]))
                P.dust(f, 128, 218, 116, 8, [self.s[0], self.s[1], self.s[2]], i, 13, under=True, floor=220)
            out.append(self.go(p, ((84, 96 + 6 * math.sin(t)), (196, 178, 164, 168, 180, 190)[i]), rh=(192, 66 + 5 * math.cos(t)), ph=t, wind=-6, big=0.95, beat=math.sin(t), up=80, down=38, col=2, pre=pre, post=post, eyes=True))
        return out

    def row_special_b(self):
        """Vẽ ba nét phép dưới đất thành trận đồ."""
        out = []
        for i in range(6):
            k = i / 5
            p = self.st(16 + 6 * math.sin(i), 12, -12 + 5 * math.sin(i * 1.9), 8, 96, 188)
            g = (92 + 22 * math.cos(i * 1.25), 146 + 4 * math.sin(i * 1.9))
            def pre(f, m, i=i, k=k):
                for j in range(3):
                    P.ring(f, 124, 212, (40 + 34 * j) * (0.3 + 0.7 * k), (5 + 3.4 * j) * (0.3 + 0.7 * k) + 2, 2.6, (self.s[0], self.s[1], self.s[2]), gap=(60, 40, 30)[j], rot=(-1) ** j * i * 26)
                q = [(124 + math.cos(2 * math.pi * z * 2 / 5 - 1.57) * 96 * k, 212 + math.sin(2 * math.pi * z * 2 / 5 - 1.57) * 10 * k) for z in range(6)]
                if i > 1:
                    P.web_line(f, q, self.s[3], 1.0)
            def post(f, m, i=i, k=k):
                for j in range(int(1 + 6 * k)):              # cột sáng mọc từ trận đồ
                    x = 24 + 35 * j
                    h = 30 + 80 * k * float(noise(j, i, 1))
                    P.spike(f, (x, 214), (x, 214 - h), 5, [self.s[0], self.s[1], self.s[2]], 0, j)
                self.dots(f, 124, 212, 110, 140, int(6 + 12 * k), i)
            out.append(self.go(p, (g, 128 - 12 * math.cos(i * 1.25)), rh=-30, ph=i, wind=8 * k, beat=0.5 * math.sin(i * 2), up=74, down=44, col=2, pre=pre, post=post, eyes=i > 1))
        return out

    def row_special_b2(self):
        """Trận đồ bật sáng: bông sao nở bùng."""
        out = []
        for i in range(6):
            k = (0.4, 0.8, 1, 1, 0.7, 0.35)[i]
            t = i * 1.4
            p = self.air(-10 - 8 * k, 4, 6, -12, t) if i < 5 else self.st(6, 4, 0, 0, 100, 176)
            def pre(f, m, i=i, k=k):
                for j in range(12):
                    a = 2 * math.pi * j / 12 + i * 0.16
                    R = (70 + 46 * (j % 2)) * k
                    P.feather(f, (132 + math.cos(a) * 14, 108 + math.sin(a) * 14), (min(250, max(5, 132 + math.cos(a) * R)), min(212, max(5, 108 + math.sin(a) * R))), 13 * k, [self.s[0], self.s[1], self.s[2], self.s[4]], self.dark, bend=5)
                P.ring(f, 132, 108, 66 * k, 64 * k, 4, (self.s[3], self.s[4]), gap=30, rot=i * 20)
            def post(f, m, i=i, k=k):
                P.ring(f, 128, 212, 118 * k, 9, 3, (self.s[1], self.s[2]), gap=40, rot=i * 40, under=True)
                for j in range(8):
                    a = 2 * math.pi * j / 8 + i * 0.4
                    P.star(f, min(246, max(8, 132 + math.cos(a) * (70 + 8 * i))), min(206, max(8, 108 + math.sin(a) * (66 + 6 * i))), 10 * k, (self.s[1], self.s[3], self.s[4]))
                self.dots(f, 128, 216, 112, 190, 16, i)
            out.append(self.go(p, ((88, 84 + 6 * math.sin(t)), 206 + 10 * math.sin(t)), rh=(194, 70 - 5 * math.sin(t)), ph=t, wind=8, big=0.7 * k + 0.1, beat=1, up=78, down=38, col=2, pre=pre, post=post, eyes=True))
        return out

    def row_guard(self):
        """Vẽ tấm khiên sao trước người."""
        data = [(4, 2, (100, 116), 250), (10, 6, (94, 118), 262), (12, 8, (92, 120), 268), (16, 14, (102, 120), 270), (11, 7, (92, 119), 266), (13, 10, (94, 120), 270)]
        out = []
        for i, (dy, lean, g, ang) in enumerate(data):
            p = self.st(dy, 12 + (8 if i == 3 else 0), lean, -4, 100, 190)
            def post(f, m, i=i):
                k = (0.4, 0.9, 1, 1, 1, 1)[i]
                dx = 6 if i == 3 else 0
                for j in range(3):
                    P.ring(f, 60 + dx, 116, (40 - 12 * j) * k, (68 - 20 * j) * k, 3, (self.s[0], self.s[1], self.s[2]), gap=30 + 14 * j, rot=(-1) ** j * i * 20)
                q = [(60 + dx + math.cos(2 * math.pi * z / 6 + i * 0.2) * 30 * k, 116 + math.sin(2 * math.pi * z / 6 + i * 0.2) * 52 * k) for z in range(7)]
                P.web_line(f, q, self.s[2], 1.0)
                for x, y in q[:6]:
                    P.star(f, x, y, 6 * k, (self.s[3], self.s[4]))
                if i in (3, 5):
                    P.star(f, 40, 112, 30 if i == 3 else 18, (self.s[1], self.s[3], self.s[4]))
                    self.dots(f, 46, 150, 36, 80, 10, i)
            out.append(self.go(p, (g, ang), rh=-30, ph=i, wind=-12 if i == 3 else -2, wk=0.9, beat=-0.8 + 0.2 * (i % 2), up=74, down=50, col=2, post=post, eyes=i == 3))
        return out

    def row_grab(self):
        """Dải lụa mực quấn lấy phía trước rồi kéo về."""
        data = [(6, 8, (120, 108), 60, 0), (10, -10, (96, 108), 170, 0.5), (12, -18, (88, 110), 180, 1), (10, -10, (100, 110), 176, 0.85), (8, 4, (112, 108), 150, 0.55), (6, 8, (120, 108), 130, 0.3)]
        out = []
        for i, (dy, lean, g, ang, k) in enumerate(data):
            p = self.st(dy, 20, lean, -lean * 0.4, 104, 196)
            g = (g[0] + 16, g[1])
            def post(f, m, i=i, g=g, ang=ang, k=k):
                if k:
                    a = math.radians(ang)
                    x, y = g[0] + math.cos(a) * 70, g[1] + math.sin(a) * 70
                    cx = 20 + (1 - k) * 50
                    pts = [(x, y, 0.6)]
                    for j in range(30):                      # xoắn ốc siết
                        b = j * 0.75 + i * 0.5
                        pts.append((cx + 18 + math.cos(b) * (18 + 0.5 * (1 - k) * j), 126 + 2.8 * j + math.sin(b) * 6, 0.9))
                    self.paintline(f, pts, 4.4)
                    P.star(f, cx + 16, 132, 12 + 4 * (i % 2), (self.s[1], self.s[3], self.s[4]))
                self.dots(f, 60, 190, 50, 110, 8, i)
            out.append(self.go(p, (g, ang), rh=(178, 112 - 10 * k), ph=i * 1.3, wind=-12 if i < 3 else 10, beat=0.5 * math.sin(i * 2), up=70, down=36, col=2, post=post, eyes=i > 1))
        return out

    def row_stagger(self):
        data = [(2, 14, 12, (80, 112), 150, (196, 88)), (4, 24, 20, (78, 88), 176, (204, 70)), (8, 14, 12, (84, 118), 150, (196, 104)), (34, -10, 16, (86, 158), 160, (152, 160)), (44, -20, 22, (86, 172), 166, (146, 176)), (42, -17, 19, (86, 170), 165, (148, 174))]
        out = []
        for i, (dy, lean, hd, g, ang, rh) in enumerate(data):
            p = self.st(dy, 8, lean, hd, 100, 186, la=0, ra=16 if i > 2 else 0)
            if i == 1:
                p = merge(p, {"ik": {"legL": (104, 198, 1, 10)}})
            def post(f, m, i=i):
                if i < 3:
                    P.debris(f, 130, 80, 9, 60 + 20 * i, 0.9, self.gold, self.dark, 5, 1.2, 3.0)
                    for j in range(5):                       # sao vương miện văng ra
                        a = math.radians(-150 + 30 * j)
                        x, y = app(m["head"], (134, 34))
                        P.star(f, min(248, max(6, x + math.cos(a) * (30 + 14 * i))), max(6, y + math.sin(a) * (26 + 8 * i)), 6, (self.gold[2], self.gold[4]))
                if i == 0:
                    P.star(f, 108, 84, 28, (self.s[1], self.s[3], self.s[4]))
                if i >= 3:
                    for j in range(3):
                        b = i * 1.3 + 2.1 * j
                        x, y = app(m["head"], (134, 24))
                        P.star(f, x + 18 * math.cos(b), y + 6 * math.sin(b), 5, (self.gold[3], self.gold[4]))
                    P.dust(f, 136, 218, 60, 7, self.plum, i, 8, under=True, floor=220)
            out.append(self.go(p, (g, ang), rh=rh, ph=i * 1.4, wind=-14 if i < 3 else 0, wk=(1, 1.1, 1, 0.8, 0.7, 0.72)[i], beat=(0.5, 1.2, 0.4, -1.6, -2.2, -2.0)[i], up=74, down=40, crown=False, post=post))
        return out

    def row_get_up(self):
        out = []
        for i, key in enumerate(((5, 5), (5, 2), (4, 5))):
            f = self.fr()
            a = self.src.get(*key)
            f.world = mat(dy=219 - np.nonzero(a.any(1))[0].max(), kx=0.06 * (i - 1), sy=1 + 0.03 * i, ox=128, oy=219)
            f.draw(self.src.tex(*key), fn=w_wave(1.4, 0.07, i * 1.7, 120, 219))
            f.world = mat()
            self.dots(f, 128, 214, 100, 90, 8 + 4 * i, i)
            out.append(self.done(f))
        for i, (dy, lean, hd, g, ang) in enumerate(((36, -16, 12, (86, 162), 160), (18, -6, 4, (92, 144), 146), (0, 4, -6, (100, 124), 132))):
            p = self.st(dy, 6, lean, hd, 100, 180, ra=18 if i == 0 else 0)
            out.append(self.go(p, (g, ang), ph=i * 1.5, wk=0.8 + 0.12 * i, beat=-1.4 + 0.9 * i, up=80 + 8 * i, col=2 if i == 2 else None, eyes=i == 2, post=lambda f, m, i=i: self.dots(f, 130, 214, 90, 150, 8 + 4 * i, i + 4)))
        return out

    # ---- lột xác
    def cosmos(self, f, i, k=1.0):
        """Đốm sao lấp lánh trên phần vải đêm."""
        m = (f.a == self.s[0]) | (f.a == self.dark)
        h = noise(f.X // 1, f.Y // 1, 11)
        f.a[m & (h > 0.988 - 0.004 * k) & (f.Y > 100)] = self.s[2 + (i % 2)]

    def row_transform(self):
        """Dải mực sao cuốn quanh, màu áo tan thành đêm từ dưới lên."""
        out = []
        for i in range(6):
            k = i / 5
            t = i * 1.2
            p = self.air(6 - 22 * k, 4, -8 + 12 * k, 10 - 20 * k, t)
            lv = 214 - 210 * k
            def pre(f, m, i=i, k=k):
                for j in range(int(2 + 5 * k)):
                    P.ring(f, 134, 206 - 30 * j, 60 + 8 * j, 12, 4, (self.s[0], self.s[1], self.s[2]), gap=60, rot=i * 50 + j * 40)
                r = 24 + 70 * k
                for j in range(10):
                    a = 2 * math.pi * j / 10 + i * 0.2
                    P.spike(f, (134 + math.cos(a) * r * 0.6, 100 + math.sin(a) * r * 0.6), (min(250, max(5, 134 + math.cos(a) * r * 1.3)), min(212, max(5, 100 + math.sin(a) * r * 1.25))), 5 + 3 * k, [self.s[1], self.s[2], self.s[4]], 0, j)
            def post(f, m, i=i, k=k):
                edge = f.Y + 7 * np.sin(f.X * 0.13 + i) + 4 * np.sin(f.X * 0.31 - i) > lv
                f.a = np.where(edge, self.night[f.a], f.a)
                self.cosmos(f, i, k)
                for j in range(int(2 + 5 * k)):              # nửa dải trước
                    y = 206 - 30 * j
                    R = np.hypot((f.X - 134) / (60 + 8 * j), (f.Y - y) / 12)
                    mm = (R <= 1) & (R >= 0.74) & (f.Y > y) & (((f.X * 0.8 + i * 26 + j * 33) % 70) < 46)
                    f.paint(mm, np.where(R > 0.9, self.s[2], self.s[1]))
                self.dots(f, 134, 216, 110, 200, int(8 + 18 * k), i)
            out.append(self.go(p, ((110 - 10 * k, 104 - 8 * k), 160 + 110 * k), rh=(158 + 30 * k, 100 - 34 * k), ph=t, wind=8 * k, wk=1 + 0.3 * k, beat=math.sin(t), up=70, down=34, col=2, pre=pre, post=post, eyes=True))
        return out

    def grow(self, k):
        return {"torso": {"sx": 1 + 0.06 * k}, "hair": {"s": 1 + 0.2 * k}}

    def row_transform2(self):
        out = []
        for i in range(6):
            k = (0.3, 0.6, 0.9, 1, 1, 1)[i]
            t = i * 1.2
            p = merge(self.grow(k), self.air(-8 + 3 * math.sin(t), 2, (-10, 2, 8, 8, 4, 0)[i], (12, -4, -14, -14, -8, -2)[i], t))
            def pre(f, m, i=i, k=k):
                if i < 4:
                    for j in range(14):
                        a = 2 * math.pi * j / 14 + i * 0.2
                        P.spike(f, (134, 100), (min(252, max(3, 134 + math.cos(a) * 124 * k)), min(214, max(3, 100 + math.sin(a) * 116 * k))), 8, [self.s[1], self.s[2], self.s[4]], 0, j)
            def post(f, m, i=i, k=k):
                self.cosmos(f, i)
                for j in range(3):
                    P.ring(f, 134, 212 - 5 * j, 70 - 14 * j, 8 - j, 3, (self.s[1], self.s[2]), gap=50, rot=i * 40 + j * 50, under=True)
                for j in range(10):
                    a = 2 * math.pi * j / 10 + i * 0.5
                    P.star(f, min(246, max(8, 134 + math.cos(a) * (60 + 14 * i))), min(206, max(8, 100 + math.sin(a) * (54 + 10 * i))), 7, (self.s[3], self.s[4]))
                self.dots(f, 134, 216, 110, 200, 18, i)
            hl = ((112, 100), (90, 92), (78, 84), (76, 82), (80, 88), (88, 98))[i]
            out.append(self.go(p, (hl, (200, 214, 230, 226, 210, 190)[i]), rh=(268 - hl[0], hl[1] - 4), ph=t, wind=8, big=0.5 + 0.5 * k, beat=1, night=True, up=80, down=40, col=2, bs=1.1, pre=pre, post=post))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            p = merge(self.grow(1), self.air(-6 + 4 * math.sin(t), 3 * math.cos(t), 3 * math.sin(t + 0.6), -3 + 4 * math.sin(t + 1.3), t))
            def pre(f, m, i=i, t=t):
                P.ring(f, 134, 92, 104, 84, 2.4, (self.s[0], self.s[1], self.s[2]), gap=30, rot=i * 10)
                for j in range(6):
                    a = 2 * math.pi * j / 6 + t / 6
                    P.star(f, 134 + math.cos(a) * 104, 92 + math.sin(a) * 82, 8, (self.s[1], self.s[3], self.s[4]))
            def post(f, m, i=i, t=t):
                self.cosmos(f, i)
                for j in range(3):
                    P.ring(f, 134, 212 - 5 * j, 70 - 14 * j, 8 - j, 3, (self.s[1], self.s[2]), gap=50, rot=i * 60 + j * 50, under=True)
                self.dots(f, 134, 216, 110, 190, 14, i)
            out.append(self.go(p, ((88 + 5 * math.cos(t), 110 + 6 * math.sin(t)), 146 + 8 * math.sin(t + 1)), rh=(192 + 5 * math.cos(t), 92 - 8 * math.sin(t)), ph=t, wind=6 * math.sin(t), big=1.0, beat=math.sin(t), night=True, up=88, down=44, col=2, bs=1.1, pre=pre, post=post))
        return out
