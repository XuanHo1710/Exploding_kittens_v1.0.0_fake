"""Nocturne Weaver: nữ chúa nhện. Nhả tơ, bám trần, phân thân. Tám chân vẽ lại bằng khớp. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Source, Tex, Unit, app, closing, dilate, erode, mat, mul, noise, polymask

UID = "nocturne_weaver"
GLOW = [(188, 92, 255), (236, 200, 255), (255, 70, 104), (255, 176, 150)]

# (gốc chân so với tâm thân, mũi chân mặc định, độ cao gối, xa?)
LEGS = [((-30, -2), (20, 208), 58, 1), ((-28, 8), (46, 219), 52, 0), ((-18, 14), (90, 212), 40, 1), ((-6, 20), (112, 219), 34, 0),
        ((20, 18), (166, 219), 44, 0), ((30, 10), (196, 212), 48, 1), ((34, 4), (220, 219), 54, 0), ((32, -4), (238, 208), 60, 1)]


class Nocturne(Unit):
    uid = UID
    foot = 219
    floor_cut = 4

    def __init__(self):
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=[(205, 49, 156)], accents=GLOW)
        p = self.pal = self.src.pal
        N = p.near
        self.dark = N((41, 16, 41))
        self.chit = p.ramp((41, 16, 41), (82, 41, 90), (106, 49, 139), (139, 57, 197), (156, 106, 205))
        self.far_ = p.ramp((41, 16, 41), (41, 16, 41), (57, 32, 131), (82, 41, 90))
        self.bone = p.ramp((148, 90, 106), (222, 156, 172), (246, 213, 222))
        self.skin = p.ramp((139, 65, 90), (148, 90, 106), (222, 156, 172), (246, 213, 222))
        self.silk = [N((156, 98, 148)), N((222, 156, 172)), N((246, 213, 222))]
        self.g = [N(c) for c in GLOW]
        a = self.src.get(0, 0)
        S = (256, 256)
        take = lambda img, poly: np.where(polymask(S, poly), img, 0).astype(np.uint8)
        # bụng: mảnh cũ, lấp các lỗ thủng thành gân sáng
        ab = take(a, [(150, 60), (190, 56), (222, 78), (222, 118), (196, 104), (184, 112), (168, 130), (152, 112), (150, 92)])
        yy, xx = np.mgrid[0:256, 0:256] + 0.5
        eg = ((xx - 182) / 38) ** 2 + ((yy - 102) / 45) ** 2
        base = np.where(eg < 0.22, N((106, 49, 139)), np.where(eg < 0.5, N((82, 41, 90)), N((41, 16, 41))))
        band = np.abs(np.sin((np.hypot(xx - 146, yy - 92)) * 0.17)) < 0.16
        base = np.where(band & (eg < 0.9), N((139, 57, 197)), base)
        full = np.where(eg <= 1, np.where((ab > 0) & (noise(xx // 2, yy // 2, 4) < 0.9), ab, base), 0).astype(np.uint8)
        edge = (eg <= 1) & ~erode(eg <= 1)
        full[edge] = self.dark
        self.abd = Tex(full)
        # thân nhện phía trước (váy giáp)
        sk = take(a, [(92, 98), (150, 98), (166, 118), (168, 150), (158, 166), (128, 172), (104, 166), (92, 150), (88, 118)])
        hole = closing(sk > 0, 5) & (sk == 0)
        sk[hole] = self.dark
        old = polymask(S, [(104, 106), (128, 106), (130, 134), (106, 136)])      # bàn tay cũ dính trên váy
        light = np.isin(sk, [N(c) for c in ((222, 156, 172), (246, 213, 222), (238, 197, 180), (172, 131, 123), (148, 90, 106))])
        sk[old & light] = np.where((xx + yy).astype(int)[old & light] % 9 < 2, N((82, 41, 90)), self.dark)
        self.skirt = Tex(sk)
        # thân người: xoá tay
        to = take(a, [(94, 50), (108, 46), (126, 44), (142, 52), (148, 66), (144, 80), (138, 100), (138, 116), (98, 116), (94, 96), (88, 82), (86, 66), (90, 54)])
        arm = polymask(S, [(130, 76), (150, 74), (150, 106), (130, 106)])
        to[arm & (to > 0) & (xx < 138)] = self.dark
        to[arm & (xx >= 138)] = 0
        hole = closing(to > 0, 4) & (to == 0)
        to[hole] = self.dark
        self.body = Tex(to)
        hd = take(a, [(80, 6), (128, 6), (128, 32), (152, 54), (138, 52), (124, 46), (114, 52), (100, 50), (90, 42), (80, 32)])
        self.head0 = Tex(hd)
        b = self.src.get(3, 3)
        self.head1 = Tex(take(b, [(106, 0), (148, 0), (150, 26), (144, 44), (134, 46), (112, 36), (106, 28)]))
        self.handT = Tex(take(b, [(16, 56), (44, 56), (44, 74), (16, 74)]))
        lum = lambda c: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
        dk = N((57, 32, 131))
        self.ghost = np.array([0] + [dk if lum(c) < 45 else self.chit[2] if lum(c) < 90 else self.chit[3] if lum(c) < 170 else self.g[1] for c in p.rgb[1:]] + [0] * (256 - len(p.rgb)), np.uint8)
        self.rage = p.lut(pairs=[(N((106, 49, 139)), self.g[0]), (N((139, 57, 197)), self.g[0]), (N((156, 106, 205)), self.g[1]), (N((156, 98, 148)), self.g[0]), (N((222, 156, 172)), N((246, 213, 222)))])
        self.cracked = False

    # ---- bộ phận
    def leg(self, f, hip, foot, H, far=0, lut=None, k=1.0, blade=1.0):
        dx, dy = foot[0] - hip[0], foot[1] - hip[1]
        s = 1 if dx >= 0 else -1
        knee = (hip[0] + dx * 0.5 + s * 4, min(hip[1], foot[1]) + abs(dy) * 0.12 - H * 0.62)
        ank = (foot[0] - dx * 0.10 + s * 2, foot[1] - (foot[1] - knee[1]) * 0.44)
        rp = [self.dark, self.dark, self.chit[1], self.chit[1]] if far else [self.dark, self.dark, self.chit[1], self.chit[2]]
        if lut is not None:
            rp = [int(lut[c]) for c in rp]
        w = (0.8 if far else 1.0) * k
        mid = ((ank[0] + foot[0]) / 2 + s * 4, (ank[1] + foot[1]) / 2)
        P.tube(f, [(*ank, 4.6 * w), (*mid, 3.6 * w * blade), (*foot, 0.6)], rp, self.dark, tex="plain")
        P.tube(f, [(*knee, 5.4 * w), ((knee[0] + ank[0]) / 2 + s * 2, (knee[1] + ank[1]) / 2, 5.6 * w), (*ank, 4.0 * w)], rp, self.dark, tex="plain")
        P.tube(f, [(*hip, 6.6 * w), ((hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2 - 3, 7.2 * w), (*knee, 5.2 * w)], rp, self.dark, tex="plain")
        c = self.bone if not far else [self.chit[1], self.bone[0], self.bone[0]]
        P.spike(f, (knee[0] - s * 2, knee[1] + 3), (knee[0] + s * 6, knee[1] - 7 * w), 6 * w, c, self.dark)
        P.spike(f, (knee[0] + s * 1, knee[1] + 8), (knee[0] - s * 5, knee[1] - 5 * w), 4 * w, c, self.dark)
        P.spike(f, (ank[0] - s * 1, ank[1] + 3), (ank[0] + s * 6, ank[1] - 5 * w), 4.6 * w, c, self.dark)
        if not far:                                          # vệt sáng dọc ống chân
            P.web_line(f, [(hip[0] * 0.7 + knee[0] * 0.3, hip[1] * 0.7 + knee[1] * 0.3 - 3), (hip[0] * 0.25 + knee[0] * 0.75, hip[1] * 0.25 + knee[1] * 0.75 - 2)], self.chit[4], 0.7)
            P.web_line(f, [(ank[0] * 0.3 + knee[0] * 0.7 + s * 2, ank[1] * 0.3 + knee[1] * 0.7), (ank[0] * 0.8 + knee[0] * 0.2 + s * 1, ank[1] * 0.8 + knee[1] * 0.2)], self.chit[3], 0.8)

    def arm(self, f, sh, hand, bend=1, far=0, L=(27, 28), hrot=0.0, lut=None):
        dx, dy = hand[0] - sh[0], hand[1] - sh[1]
        k = math.hypot(dx, dy) or 1
        d = max(6.0, min(k, sum(L) - 0.4))
        hand = (sh[0] + dx / k * d, sh[1] + dy / k * d)
        ca = (L[0] ** 2 + d * d - L[1] ** 2) / (2 * L[0] * d)
        b = math.atan2(dy, dx) + bend * math.acos(max(-1, min(1, ca)))
        el = (sh[0] + math.cos(b) * L[0], sh[1] + math.sin(b) * L[0])
        mp = (lambda c: [int(lut[q]) for q in c]) if lut is not None else (lambda c: c)
        sk = mp(self.skin if not far else self.skin[:3])
        P.tube(f, [(*sh, 5.4), ((sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, 5.0), (*el, 4.2)], sk, self.dark, tex="plain")
        P.tube(f, [(*el, 4.6), ((el[0] + hand[0]) / 2, (el[1] + hand[1]) / 2, 4.8), (*hand, 3.2)], mp([self.dark, self.dark, self.chit[1], self.chit[2]]), self.dark, tex="ring")
        P.tube(f, [(sh[0] - 4, sh[1] + 3, 3.4), (sh[0] + 4, sh[1] + 4, 3.4)], mp([self.dark, self.chit[1], self.chit[2]]), self.dark, tex="plain")
        an = math.degrees(math.atan2(hand[1] - el[1], hand[0] - el[0]))
        fl = hand[0] > el[0]
        f.draw(self.handT, mul(mat(dx=hand[0] - 40, dy=hand[1] - 69), mat((an if fl else an - 180) + hrot, sx=-1.15 if fl else 1.15, sy=1.15, ox=40, oy=69)), rim=self.dark, lut=lut)
        return hand

    def hair(self, f, m, ph, wind=0.0, lut=None):
        mp = (lambda c: [int(lut[q]) for q in c]) if lut is not None else (lambda c: c)
        for j in range(4):
            x, y = app(m, (124 + 2 * j, 34 + 4 * j))
            L = 34 + 8 * j
            a = 0.75 + 0.14 * j - wind * 0.02
            ex, ey = x + math.cos(a) * L + 3 * math.sin(ph + j), y + math.sin(a) * L + 2 * math.cos(ph + j)
            P.tube(f, [(x, y, 3.4), ((x + ex) / 2 + 3 * math.sin(ph + j + 1), (y + ey) / 2 - 4 - wind * 0.1, 3.0), (ex, ey, 0.8)], mp([self.skin[0], self.skin[1], self.skin[2]] if j % 2 else [self.skin[1], self.skin[2], self.skin[3]]), self.dark, tex="plain")

    def web(self, f, cx, cy, R, n=10, rings=4, rot=0.0, squash=1.0, col=None, under=False, w=0.7, tear=0.0, seed=0):
        col = col or self.silk[1]
        pt = lambda a, r: (cx + math.cos(a) * r, cy + math.sin(a) * r * squash)
        an = [2 * math.pi * j / n + rot + 0.14 * math.sin(j * 2.3 + seed) for j in range(n)]
        for j, a in enumerate(an):
            if float(noise(j, seed, 2)) >= tear * 0.4:
                P.web_line(f, [(cx, cy), pt(a, R)], self.silk[0] if j % 2 else col, w, under)
        for q in range(1, rings + 1):
            r = R * q / (rings + 0.3)
            for j in range(n):
                if float(noise(j, q + seed, 3)) < tear:
                    continue
                a, b = pt(an[j], r), pt(an[(j + 1) % n], r)
                c = ((a[0] + b[0]) / 2 * 0.88 + cx * 0.12, (a[1] + b[1]) / 2 * 0.88 + cy * 0.12)
                P.web_line(f, [a, c, b], col if q % 2 else self.silk[2], w, under)

    def strand(self, f, a, b, sag=6.0, w=1.3, col=None):
        c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag)
        P.tube(f, [(*a, w), (*c, w), (*b, w)], [self.silk[0], self.silk[1], self.silk[2]], 0, tex="plain")

    def eyes(self, f, m, col=2, extra=False):
        for p in ((94, 31), (104, 32)):
            x, y = app(m, p)
            f.paint(f.ell(x, y, 2.6, 1.5), self.g[col])
            f.paint(f.ell(x, y, 1.2, 0.9), self.g[1 if col < 2 else 3])
        if extra:
            for p, r in (((98, 22), 1.8), ((91, 24), 1.4), ((104, 23), 1.4), ((97, 16), 1.2)):
                x, y = app(m, p)
                f.paint(f.ell(x, y, r + 1, r + 1), self.dark)
                f.paint(f.ell(x, y, r, r), self.g[2])

    def hourglass(self, f, m, k=1.0):
        """Dấu đồng hồ cát đỏ trên bụng."""
        for s in (-1, 1):
            q = [app(m, (186 + x, 92 + y)) for x, y in ((0, 0), (-9 * k, s * 20 * k), (9 * k, s * 20 * k))]
            mm = f.poly(q)
            f.paint(mm, self.g[2])
            f.paint(erode(mm), self.g[3])
        x, y = app(m, (186, 92))
        f.paint(f.ell(x, y, 3 * k, 2 * k), self.g[3])

    def scythes(self, f, m, k, t, lut=None):
        """Bốn chân hái mọc từ lưng."""
        for j, (a, L) in enumerate(((-166, 124), (-130, 104), (-50, 104), (-14, 124))):
            x, y = app(m, (116 + 8 * j, 74))
            s = -1 if j < 2 else 1
            a = math.radians(a + 5 * math.sin(t + j * 1.3))
            kx, ky = x + math.cos(a) * L * 0.62 * k, max(12, y + math.sin(a) * L * 0.62 * k)
            tx, ty = min(250, max(5, kx + s * 40 * k)), min(200, ky + (40 + 16 * (j in (0, 3))) * k)
            rp = self.chit[:4] if lut is None else [int(lut[c]) for c in self.chit[:4]]
            P.tube(f, [(x, y, 6 * k), ((x + kx) / 2, (y + ky) / 2 - 4, 6.4 * k), (kx, ky, 4.6 * k)], rp, self.dark, tex="plain")
            P.spike(f, (kx, ky + 3), (kx + s * 2, ky - 9 * k), 6 * k, self.bone, self.dark)
            P.tube(f, [(kx, ky, 5 * k), (kx + s * 24 * k, ky + 4 * k, 5 * k), (tx, ty, 0.6)], [self.bone[0], self.bone[1], self.bone[2]], self.dark, tex="plain")

    def beast(self, f, dx=0.0, dy=0.0, r=0.0, tr=0.0, hd=0.0, ab=0.0, abs_=1.0, hl=(48, 100), hr=(118, 122), bl=1, br=1, feet=None, legs=True, up=False, ph=0.0, wind=0.0, lut=None, s=1.0, legk=1.0, glow=0, scy=0.0, hide_up=False, H=1.0, extra=False, mark=0.0, rhand_back=False):
        root = mul(mat(dx=dx, dy=dy), mat(r, ox=128, oy=130))
        if s != 1.0:
            root = mul(root, mat(0, sx=s, sy=s, ox=128, oy=150))
        mt = mul(root, mat(tr, ox=120, oy=110))
        mh = mul(mt, mat(hd, ox=112, oy=48))
        ma = mul(root, mat(ab, sx=abs_, sy=abs_, ox=158, oy=122))
        ft = feet or {}
        hips = [app(root, (128 + h[0], 134 + h[1])) for h, *_ in LEGS]
        tgt = [(q[1][0] + dx * 0.0 + ft.get(i, (0, 0))[0], q[1][1] + ft.get(i, (0, 0))[1]) for i, q in enumerate(LEGS)]

        def legs_(sel):
            for i in sel:
                self.leg(f, hips[i], tgt[i], LEGS[i][2] * H, LEGS[i][3], lut, legk)

        if legs:
            legs_([i for i in (0, 7, 5, 2) if LEGS[i][3]])
        if scy:
            self.scythes(f, mt, scy, ph, lut)
        self.hair(f, mh, ph, wind, lut)
        f.draw(self.abd, ma, rim=self.dark, lut=lut)
        if mark:
            self.hourglass(f, ma, mark)
        if rhand_back and hr:
            self.arm(f, app(mt, (142, 66)), hr, br, 1, lut=lut)
        f.draw(self.skirt, root, rim=self.dark, lut=lut)
        f.draw(self.body, mt, lut=lut)
        if legs:
            legs_([6, 1, 4, 3])
        if up:
            f.draw(self.head1, mul(mh, mat(dx=-16, dy=12)), rim=self.dark, lut=lut)
        else:
            f.draw(self.head0, mh, rim=self.dark, lut=lut)
            if glow:
                self.eyes(f, mh, 2 if glow > 1 else 0, extra)
        if hl:
            self.arm(f, app(mt, (93, 66)), hl, bl, 0, lut=lut)
        if hr and not rhand_back:
            self.arm(f, app(mt, (142, 66)), hr, br, 0, lut=lut)
        return dict(root=root, torso=mt, head=mh, ab=ma)

    def make(self, pre=None, post=None, flip=False, shadow=True, **kw):
        f = self.fr()
        if pre:
            pre(f)
        m = self.beast(f, **kw)
        if flip:
            f.a = f.a[::-1].copy()
        if post:
            post(f, m)
        return self.done(f)

    def step(self, t, amp=14, lift=14, rate=1.0):
        """Nhịp tám chân: hai nhóm chéo nhau."""
        out = {}
        for i in range(8):
            a = t + (0 if i in (0, 3, 4, 7) else math.pi) + 0.2 * i
            out[i] = (amp * math.cos(a), -lift * max(0, math.sin(a)))
        return out

    def spread(self, k, lift=0.0):
        """Xoè (k>0) hoặc khép (k<0) tám chân quanh thân."""
        return {i: ((LEGS[i][1][0] - 128) * k, -lift) for i in range(8)}

    def motes(self, f, cx, cy, w, h, n, seed):
        for j in range(n):
            z = 1 + 1.3 * float(noise(j, seed, 5))
            f.paint(f.ell(cx + (float(noise(j, seed, 3)) - 0.5) * 2 * w, cy - float(noise(j, seed, 4)) * h, z, z), self.g[j % 2])

    # ---- hàng
    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            out.append(self.make(dy=3 * math.cos(2 * t), r=2 * math.sin(t), tr=-2 * math.sin(t), hd=2 * math.cos(t), ab=3 * math.sin(t + 1), hl=(56 + 4 * math.cos(t), 98 + 5 * math.sin(t)), hr=(122 + 4 * math.cos(t), 118 - 4 * math.sin(t)), feet=self.step(t), ph=t))
        return out

    def row_dash(self):
        """Phóng thấp người, tám chân quạt nhanh, tơ kéo theo."""
        out = []
        for i in range(6):
            run = i in (1, 2, 3, 4)
            t = i * 2.3
            k = 1 if run else 0.3
            def pre(f, i=i, run=run):
                if run:
                    for j in range(6):
                        y = 74 + 22 * j
                        P.web_line(f, [(150 + 20 * float(noise(j, i, 1)), y), (212 + 36 * float(noise(j, i, 2)), y)], self.silk[j % 3], 0.8)
            def post(f, m, i=i, run=run):
                if run:
                    P.dust(f, 190, 218, 50, 9, [self.chit[0], self.chit[1], self.chit[2]], i, 9, under=True, floor=220)
            out.append(self.make(pre=pre, post=post, dy=10 + 14 * k + 2 * math.sin(t), dx=-4 * k, r=-5 * k, tr=-22 * k, hd=12 * k, ab=10 * k + 4 * math.sin(t), hl=(40, 108 + 6 * math.sin(t)) if run else (54, 108), hr=(172, 92 + 6 * math.cos(t)) if run else (124, 124), br=-1 if run else 1, feet=self.step(t, 22 * k + 4, 16 * k), ph=t, wind=16 * k, H=0.8, glow=1 if run else 0, rhand_back=run))
        return out

    def row_leap(self):
        """Bắn tơ lên trần, bám ngược, rồi rơi xuống."""
        out = []
        out.append(self.make(dy=18, tr=4, hd=-10, hl=(84, 40), hr=(132, 30), br=-1, feet=self.spread(-0.06), up=True, ph=0, post=lambda f, m: (self.strand(f, (84, 36), (96, 0), 0), self.strand(f, (132, 26), (124, 0), 0))))
        out.append(self.make(dy=0, tr=2, hd=-6, ab=14, hl=(100, 20), hr=(120, 16), bl=-1, br=-1, feet={i: ((128 - LEGS[i][1][0]) * 0.34, -20) for i in range(8)}, up=True, ph=1, H=1.1, post=lambda f, m: (self.strand(f, (110, 10), (112, 0), 0), self.motes(f, 128, 216, 60, 60, 8, 1))))
        for i in (2, 3):                                     # bám trần (lật ngược)
            t = i * 1.7
            def post(f, m, i=i):
                self.web(f, 128, 4, 120, 13, 4, 0.1 * i, 0.5, under=True)
                self.motes(f, 128, 180, 80, 120, 10, i)
            out.append(self.make(flip=True, post=post, dy=30 + 3 * math.sin(t), tr=9 * math.sin(t * 1.4) - 4, hd=-10, ab=6 * math.sin(t), hl=(52, 70 + 16 * (i == 3)), hr=(168, 62 + 22 * (i == 2)), bl=-1, br=1, feet={j: (5 * math.sin(t + j), 32 + 3 * (j % 2)) for j in range(8)}, ph=t, glow=2, wind=-10))
        def post4(f, m):
            self.strand(f, (128, 30), (128, 0), 0, 1.6)
            for j in range(6):
                P.web_line(f, [(60 + 28 * j, 4), (60 + 28 * j, 40 + 20 * float(noise(j, 1, 1)))], self.silk[j % 3], 0.8, under=True)
        out.append(self.make(post=post4, dy=-4, tr=-8, hd=6, ab=-14, hl=(50, 60), hr=(196, 56), br=-1, bl=-1, feet={i: ((LEGS[i][1][0] - 128) * 0.06, -30) for i in range(8)}, ph=4, H=1.3, glow=1, wind=-8))
        def post5(f, m):
            P.dust(f, 128, 218, 116, 18, [self.chit[0], self.chit[1], self.chit[2]], 3, 14, under=True, floor=220)
            P.ring(f, 128, 214, 112, 12, 3, (self.g[0], self.g[1]), under=True)
        out.append(self.make(post=post5, dy=34, tr=-14, hd=10, ab=10, hl=(58, 150), hr=(186, 148), br=-1, feet=self.spread(0.06), ph=5, H=1.35, glow=1))
        return out

    def row_slam(self):
        """Dựng hai chân trước thành đinh rồi cắm mạnh."""
        out = []
        seq = [(0, 0, 0, 0), (-4, 10, -60, 1), (-8, 16, -110, 1), (2, -6, -60, 1), (20, -20, 0, 0), (18, -17, 0, 0)]
        for i, (dy, tr, ly, upk) in enumerate(seq):
            ft = {0: (14 - 8 * upk, ly), 1: (6, ly * 0.9), 2: (-6, ly * 0.2 * upk)}
            if i >= 4:
                ft = {0: (6, 11), 1: (-10, 0), 2: (-14, 7), 3: (-20, 0)}
            def pre(f, i=i):
                if i == 3:
                    P.crescent(f, 100, 130, 92, 150, 250, 22, [self.chit[2], self.g[0], self.g[1]])
            def post(f, m, i=i):
                if i >= 4:
                    P.dust(f, 46, 218, 52, 16, [self.chit[0], self.chit[1], self.chit[2]], i, 9, under=True, floor=220)
                    for j in range(5):                       # gai tơ trồi lên
                        P.spike(f, (10 + 22 * j, 220), (4 + 22 * j + 5 * math.sin(j), 190 - 18 * float(noise(j, i, 1))), 9, [self.chit[1], self.chit[3], self.g[1]], self.dark, j)
                    P.star(f, 30, 206, 22 if i == 4 else 14, (self.g[0], self.g[1]))
            out.append(self.make(pre=pre, post=post, dx=10, dy=dy, tr=tr, hd=-tr * 0.5, r=tr * 0.3, ab=-tr * 0.6, hl=((56, 98), (62, 48), (70, 26), (44, 60), (44, 136), (46, 134))[i], bl=1 if i in (0, 4, 5) else -1, hr=((122, 118), (150, 40), (158, 24), (176, 60), (150, 138), (150, 136))[i], br=1 if i in (0, 4, 5) else -1, feet=ft, ph=i * 1.4, glow=int(i > 0), H=1.0 + 0.1 * (i > 3)))
        return out

    def row_roar(self):
        out = []
        for i in range(6):
            k = (0.3, 0.7, 1, 1, 1, 0.5)[i]
            s = 3 * math.sin(i * 2.2)
            def pre(f, i=i, k=k):
                self.web(f, 124, 96, 40 + 88 * k, 13, 5, 0.05 * i, col=self.silk[0] if i % 2 else self.silk[1])
            def post(f, m, i=i, k=k):
                if k == 1:
                    x, y = app(m["head"], (96, 40))
                    for j in range(3):
                        P.crescent(f, x + 12, y, 28 + 13 * j + 4 * (i % 3), 150, 212, 5 - j, [self.chit[3], self.g[0], self.g[1]], taper=0.5)
                self.motes(f, 128, 210, 110, 190, int(14 * k), i)
            out.append(self.make(pre=pre, post=post, dy=4 - 8 * k, tr=6 * k + s * 0.5, hd=-6 * k, ab=-8 * k + s, hl=(40 - 6 * k, 96 - 40 * k + s), hr=(150 + 46 * k, 110 - 56 * k - s), bl=-1 if k > 0.6 else 1, br=-1, feet={j: ((LEGS[j][1][0] - 128) * 0.04 * k, (-18 * k if j in (1, 6) else 0)) for j in range(8)}, up=k > 0.6, ph=i * 1.5, wind=6 * k, H=1 + 0.16 * k))
        return out

    def row_windup_a(self):
        """Kéo sợi tơ giữa hai tay thành dây quất."""
        out = []
        for i in range(6):
            k = (0.1, 0.35, 0.6, 0.85, 1, 1)[i]
            s = 5 * math.sin(i * 2.4) * k
            hl = (70 + 30 * k, 96 - 40 * k + s)
            hr = (126 + 64 * k, 112 - 58 * k - s)
            def post(f, m, i=i, k=k, hl=hl, hr=hr):
                for j in range(3):
                    self.strand(f, (hl[0] - 4, hl[1]), (hr[0] + 4, hr[1]), 8 + 10 * j + 4 * math.sin(i * 1.8 + j), 1.0 + 0.3 * k)
                P.star(f, hr[0] + 4, hr[1], 4 + 8 * k, (self.g[0], self.g[1]))
            out.append(self.make(post=post, dy=4 * k + (2 if i == 5 else 0), tr=12 * k + (3 if i == 5 else 0), hd=-10 * k, ab=8 * k + (5 if i == 5 else 0), r=2 * k, hl=hl, hr=hr, bl=-1 if k > 0.4 else 1, br=-1, feet={j: ((LEGS[j][1][0] - 128) * 0.05 * k, 0) for j in range(8)}, ph=i, glow=int(i > 2), wind=-4 * k))
        return out

    def row_swing_a(self):
        """Quất roi tơ."""
        out = []
        seq = [(10, (150, 46), (214, 40)), (-2, (96, 52), (170, 18)), (-14, (54, 76), (60, 26)), (-20, (46, 100), (6, 118)), (-14, (54, 110), (30, 196)), (-4, (62, 104), (96, 206))]
        for i, (tr, h, tip) in enumerate(seq):
            def post(f, m, i=i, h=h, tip=tip):
                c = ((h[0] + tip[0]) / 2 + (24 if i < 3 else -14), (h[1] + tip[1]) / 2 - 26)
                P.tube(f, [(*h, 2.4), (*c, 2.0), (*tip, 0.9)], [self.silk[0], self.silk[1], self.silk[2]], self.dark, tex="ring")
                if i in (2, 3, 4):
                    a0, a1 = [(220, 300), (160, 250), (120, 190)][i - 2]
                    P.crescent(f, 100, 110, 96, a0, a1, 18, [self.chit[2], self.g[0], self.g[1]], taper=0.9)
                if i in (3, 4):
                    P.star(f, max(14, tip[0] + 4), tip[1], 20, (self.g[0], self.g[1]))
                    self.motes(f, 30, tip[1] + 20, 26, 60, 8, i)
            out.append(self.make(post=post, dy=6, dx=10, tr=tr, hd=-tr * 0.5, ab=-tr * 0.5, hl=h, hr=(150 + 4 * i, 110), bl=-1 if i < 4 else 1, br=1, feet=self.step(i * 0.5, 4, 2), ph=i * 1.3, glow=1, wind=10 if i in (2, 3) else 0))
        return out

    def row_windup_b(self):
        """Chổng bụng qua đầu, tuyến tơ sáng dần."""
        out = []
        for i in range(6):
            k = (0.15, 0.4, 0.7, 0.9, 1, 1)[i]
            s = 6 * math.sin(i * 2.2) * k
            def post(f, m, i=i, k=k):
                x, y = app(m["ab"], (212, 82))
                f.paint(f.ell(x, y, 3 + 6 * k, 3 + 6 * k), self.chit[3])
                f.paint(f.ell(x, y, 2 + 4 * k, 2 + 4 * k), self.g[0])
                f.paint(f.ell(x, y, 1 + 2 * k, 1 + 2 * k), self.g[1])
                self.motes(f, x, y + 20, 30, 40, int(3 + 8 * k), i)
            out.append(self.make(post=post, dy=10 * k, dx=-2, tr=-10 * k, hd=8 * k, ab=-52 * k + s, r=-3 * k + s * 0.2, hl=(46, 108 + s), hr=(130, 126 - s), feet={j: (2 * math.sin(i * 2 + j) * k, -6 * (j == 1) * k * (i % 2)) for j in range(8)}, ph=i, glow=int(i > 1), H=1.0 + 0.1 * k))
        return out

    def row_swing_b(self):
        """Bắn lưới tơ từ bụng bay về phía trước."""
        out = []
        for i in range(6):
            k = (0, 0.25, 0.55, 0.85, 1.0, 1.0)[i]
            def post(f, m, i=i, k=k):
                x, y = app(m["ab"], (212, 82))
                if 0 < i < 5:
                    nx, ny = x + (52 - x) * k, y + (120 - y) * k - 30 * math.sin(math.pi * k)
                    for j in range(3):
                        self.strand(f, (x, y), (nx + 10, ny - 10 + 10 * j), -10, 1.0)
                    self.web(f, nx, ny, 14 + 44 * k, 10, 4, i * 0.4, col=self.silk[2], w=1.0)
                if i >= 4:
                    self.web(f, 54, 196, 62, 12, 4, 0.2, 0.34, col=self.silk[2], w=0.9, tear=0.1 * (i - 4))
                P.star(f, x, y, (16, 22, 12, 8, 5, 4)[i], (self.g[0], self.g[1]))
            out.append(self.make(post=post, dy=12 - 4 * k, dx=14, tr=-12 + 4 * k, hd=8, ab=-50 + 36 * max(0, k - 0.4), r=-3, hl=(48, 120 - 10 * k), hr=(134, 128), feet=self.step(i * 0.8, 3, 0), ph=i * 1.2, glow=1, wind=8, H=1.1))
        return out

    def row_special_a(self):
        """Giăng mạng nhện khổng lồ sau lưng, trăng đen hiện ra."""
        out = []
        for i in range(6):
            k = (i + 1) / 6
            s = 2.5 * math.sin(i * 2)
            def pre(f, i=i, k=k):
                r = 14 + 58 * k
                f.paint(f.ell(128, 82, r, r), self.chit[3])
                f.paint(f.ell(128, 82, r - 2, r - 2), self.chit[1])
                f.paint(f.ell(128, 82, r * 0.9, r * 0.9), self.dark)
                P.crescent(f, 128, 82, r, 150 - 20 * i, 290 - 20 * i, 6 * k + 2, [self.chit[3], self.g[0], self.g[1]], taper=0.5)
                self.web(f, 128, 92, 30 + 98 * k, 14, 6, 0.04 * i, col=self.silk[1])
            def post(f, m, i=i, k=k):
                self.motes(f, 128, 200, 112, 180, int(6 + 14 * k), i)
            out.append(self.make(pre=pre, post=post, dy=2 - 6 * k, tr=4 * k + s * 0.4, hd=-4 * k, ab=s, hl=(52 - 8 * k, 96 - 42 * k + s), hr=(130 + 62 * k, 116 - 64 * k - s), bl=-1 if k > 0.4 else 1, br=-1, feet={j: ((LEGS[j][1][0] - 128) * 0.05 * k, 0) for j in range(8)}, up=i > 2, ph=i, wind=4))
        return out

    def row_special_a2(self):
        """Mạng co sập xuống, tơ đâm thành chùm."""
        out = []
        for i in range(6):
            k = (1, 1, 1, 0.8, 0.5, 0.2)[i]
            def pre(f, i=i, k=k):
                r = 72 * (1 - 0.06 * i)
                f.paint(f.ell(128, 82, r, r), self.chit[1])
                f.paint(f.ell(128, 82, r * 0.94, r * 0.94), self.dark)
                f.paint(f.ell(128, 82, r * 0.5 * k, r * 0.5 * k), self.chit[1])
                f.paint(f.ell(128, 82, r * 0.3 * k, r * 0.3 * k), self.g[0])
                self.web(f, 128, 92, 126, 14, 6, 0.3 + 0.05 * i, col=self.silk[2], tear=0.12 * i)
            def post(f, m, i=i, k=k):
                if 1 <= i <= 4:
                    for j in range(9):                       # gai tơ lao xuống phía trước
                        x = 8 + 24 * j * (0.7 if i < 3 else 0.75)
                        t = min(1, 0.4 + 0.25 * i + 0.1 * float(noise(j, i, 1)))
                        y = 20 + 190 * t
                        P.spike(f, (x + 30, y - 64), (x, min(218, y)), 6, [self.silk[0], self.silk[1], self.silk[2]], self.dark, j)
                if i in (2, 3):
                    P.dust(f, 90, 218, 88, 14, [self.chit[0], self.chit[1], self.chit[2]], i, 12, under=True, floor=220)
                    P.star(f, 60, 208, 24, (self.g[0], self.g[1]))
                self.motes(f, 128, 210, 116, 190, 14, i)
            out.append(self.make(pre=pre, post=post, dy=(0, 8, 10, 8, 4, 2)[i], tr=(6, -12, -14, -11, -6, -1)[i], hd=(-4, 8, 8, 6, 4, 0)[i], ab=4 * math.sin(i * 2), hl=((40, 46), (44, 120), (42, 128), (46, 122), (50, 112), (54, 102))[i], hr=((196, 46), (176, 132), (174, 138), (170, 130), (150, 122), (130, 118))[i], bl=-1 if i == 0 else 1, br=-1, feet=self.step(i * 0.7, 3, 0), ph=i * 1.6, wind=8, glow=2))
        return out

    def ghosts(self, f, offs, **kw):
        for dx, dy in offs:
            self.beast(f, dx=dx, dy=dy + 8, s=0.82, legk=0.8, H=0.85, lut=self.ghost, feet={j: (dx - (LEGS[j][1][0] - 128) * 0.26, -8) for j in range(8)}, **kw)

    def row_special_b(self):
        """Phân thân: hai bóng tách ra hai bên."""
        out = []
        for i in range(6):
            k = i / 5
            s = 2 * math.sin(i * 2)
            def pre(f, i=i, k=k):
                if i:
                    self.ghosts(f, [(-36 * k, -14 * k), (36 * k, -14 * k)], tr=4 * k, ph=i, hl=(60 - 30 * k, 90 - 20 * k), hr=(150 + 30 * k, 90 - 20 * k), bl=-1, br=-1)
            def post(f, m, i=i, k=k):
                for j in range(3):
                    P.ring(f, 128, 214, 50 + 22 * j + 10 * k, 5 + 2 * j, 2.4, (self.chit[3], self.g[0]), under=True, gap=50, rot=i * 40 + j * 60)
                self.motes(f, 128, 200, 118, 180, int(6 + 14 * k), i)
            out.append(self.make(pre=pre, post=post, dy=8 - 4 * k, tr=-2, hd=2, ab=s, hl=(106 - 6 * k, 84), hr=(124 + 4 * k, 84), bl=1, br=1, feet=self.spread(-0.04 * (1 - k)), ph=i, glow=1, wind=2))
        return out

    def row_special_b2(self):
        """Ba bóng cùng lao cắn rồi nhập lại."""
        out = []
        for i in range(6):
            k = (0, 0.5, 1, 0.8, 0.4, 0.1)[i]
            def pre(f, i=i, k=k):
                self.ghosts(f, [(-34 + 8 * k, 14 * k - 24), (36 - 46 * k, -20 + 30 * k)], tr=-16 * k, r=-4 * k, hl=(20 + 10 * (1 - k), 110), hr=(60 + 60 * (1 - k), 120), ph=i, wind=14 * k)
            def post(f, m, i=i, k=k):
                if i in (1, 2, 3):
                    for j in range(3):
                        P.crescent(f, 76 + 16 * j, 120 + 14 * j, 62, 130 + 10 * j, 226, 9, [self.chit[3], self.g[0], self.g[1]], taper=0.9)
                if i == 2:
                    P.star(f, 26, 140, 30, (self.g[0], self.g[1]))
                self.motes(f, 100, 210, 100, 180, 14, i)
                if i in (2, 3):
                    P.dust(f, 80, 218, 80, 12, [self.chit[0], self.chit[1], self.chit[2]], i, 11, under=True, floor=220)
            ft = {0: (-4, -40 * (i == 1)), 1: (-14 * k, -54 * (i == 1))}
            out.append(self.make(pre=pre, post=post, dx=14 - 10 * k, dy=8 + 10 * k, tr=-6 - 16 * k, hd=4 + 8 * k, r=-4 * k, ab=8 * k, hl=(44 - 8 * k, 110), hr=(96, 112), feet=ft, ph=i * 1.6, wind=16 * k, glow=2, H=1.05))
        return out

    def row_guard(self):
        """Khép chân trước làm khiên, tơ bọc."""
        out = []
        for i in range(6):
            k = (0.4, 0.85, 1, 1, 1, 1)[i]
            hit = i == 3
            s = 2 * math.sin(i * 2.2)
            ft = {0: (34 * k, -6 * k), 1: (26 * k, 0), 2: (-16 * k, -20 * k), 3: (-34 * k, -24 * k)}
            def post(f, m, i=i, k=k, hit=hit):
                self.web(f, 52 + (6 if hit else 0), 128, 64 * k, 11, 5, 0.1 * i, 1.12, col=self.silk[2], w=0.9)
                P.ring(f, 52 + (6 if hit else 0), 128, 60 * k, 68 * k, 2, (self.g[0], self.g[1]), gap=60, rot=i * 24)
                if hit or i == 5:
                    P.star(f, 34, 120, 28 if hit else 16, (self.g[0], self.g[1]))
            out.append(self.make(post=post, dx=12 + (6 if hit else 0), dy=12 + s * 0.5, tr=8 * k, hd=-4, ab=10 * k + s, hl=(84, 70 + s), hr=(92, 92 - s), bl=-1, br=1, feet=ft, ph=i, glow=1, wind=-6 if hit else 0))
        return out

    def row_grab(self):
        """Quấn kén: bắn tơ ra trước rồi cuộn lại."""
        out = []
        for i in range(6):
            k = (0, 0.5, 1, 1, 1, 1)[i]
            wr = (0, 0, 0.3, 0.6, 0.9, 1.0)[i]
            hl = ((70, 84), (44, 100), (54, 108), (64, 104), (72, 100), (78, 96))[i]
            hr = ((128, 90), (92, 108), (96, 116), (104, 110), (112, 106), (116, 102))[i]
            def post(f, m, i=i, k=k, wr=wr, hl=hl, hr=hr):
                if k:
                    cx = 40
                    for h in (hl, hr):
                        for j in range(2):
                            self.strand(f, h, (cx + (1 - k) * 20, 150 + 20 * j), 6 + 8 * j, 1.2)
                    n = int(10 * wr)
                    if n:                                    # kén: các vòng tơ chồng nhau
                        P.tube(f, [(cx, 216, 10 * wr + 6), (cx, 170, 16 * wr + 8), (cx, 128, 8 * wr + 4)], [self.silk[0], self.silk[1], self.silk[2]], self.dark, tex="ring")
                        for j in range(n):
                            y = 128 + 88 * j / 10
                            r = 22 * math.sin(math.pi * (0.15 + 0.75 * j / 10)) * (0.5 + 0.5 * wr)
                            P.web_line(f, [(cx - r, y + 3 * math.sin(i + j)), (cx, y + 5), (cx + r, y - 3 * math.sin(i + j))], self.silk[j % 3], 1.0)
                    else:
                        self.web(f, cx + 10, 150, 26, 9, 3, 0.4, col=self.silk[2])
            ft = {0: (20, -10 * (i > 2) * (i % 2)), 1: (20, -14 * (i > 2) * ((i + 1) % 2))}
            out.append(self.make(post=post, dx=18, dy=6, tr=-6 + 8 * wr, hd=4, ab=4 * math.sin(i * 2), hl=hl, hr=hr, feet=ft, ph=i, glow=int(i > 1)))
        return out

    def row_stagger(self):
        out = []
        seq = [(0, 12, 10, (40, 70), (180, 60)), (-4, 22, 18, (46, 44), (196, 44)), (6, 12, 12, (50, 90), (184, 90)), (26, -10, 14, (64, 150), (150, 150)), (36, -20, 18, (72, 170), (136, 172)), (34, -17, 15, (72, 168), (138, 170))]
        for i, (dy, tr, hd, hl, hr) in enumerate(seq):
            ft = {j: ((6 if i < 3 else (LEGS[j][1][0] - 128) * 0.08), -10 * (j % 2) * (i == 1)) for j in range(8)}
            def post(f, m, i=i):
                if i < 3:
                    P.debris(f, 130, 110, 9, 60 + 20 * i, 0.8, self.chit, self.dark, 4, 1.4, 3.4)
                    self.web(f, 190, 60, 50, 9, 3, 0.2 * i, col=self.silk[0], under=True, tear=0.3 + 0.2 * i)
                if i == 0:
                    P.star(f, 100, 80, 28, (self.g[0], self.g[1]))
                if i >= 3:
                    for j in range(3):
                        b = i * 1.3 + 2.1 * j
                        x, y = app(m["head"], (104, 20))
                        P.star(f, x + 20 * math.cos(b), y - 4 + 7 * math.sin(b), 6, (self.silk[1], self.silk[2]))
            out.append(self.make(post=post, dx=8 if i < 3 else 4, dy=dy, tr=tr, hd=hd, r=4 if i < 3 else -2, ab=(-10, -18, -8, 8, 14, 12)[i], hl=hl, hr=hr, bl=-1 if i < 2 else 1, br=-1, feet=ft, ph=i * 1.5, wind=-10 if i < 3 else 0, H=1 if i < 3 else 1.25, up=i == 1))
        return out

    def row_get_up(self):
        out = []
        for i, (key, sy) in enumerate((((5, 5), 1.0), ((5, 4), 1.0), ((5, 2), 1.0))):
            f = self.fr()
            a = self.src.get(*key).copy()
            hole = closing(a > 0, 3) & (a == 0)
            a[hole] = self.chit[1]
            f.world = mat(dy=219 - np.nonzero(a.any(1))[0].max(), kx=0.05 * (i - 1), ox=128, oy=219)
            f.draw(Tex(a))
            f.world = mat()
            self.motes(f, 128, 210, 110, 80, 6 + 3 * i, i)
            out.append(self.done(f))
        for i, (dy, tr, hd, hl, hr) in enumerate(((28, -14, 10, (60, 150), (150, 150)), (14, -4, 2, (58, 120), (140, 130)), (0, 6, -6, (50, 84), (176, 84)))):
            out.append(self.make(dy=dy, tr=tr, hd=hd, ab=8 - 8 * i, hl=hl, hr=hr, br=-1 if i == 2 else 1, bl=-1 if i == 2 else 1, feet=self.spread(0.06 - 0.04 * i), ph=i * 1.5, glow=i, H=1.25 - 0.12 * i, post=lambda f, m, i=i: self.motes(f, 128, 210, 110, 130, 6 + 5 * i, i + 5)))
        return out

    # ---- lột xác
    def cocoon(self, f, k, i, open_=0.0):
        """Kén tơ bọc từ dưới lên theo k; open_ = vết nứt."""
        top = 214 - 196 * k
        yy = np.clip((f.Y - 122) / 102, -1, 1)
        half = 82 * np.sqrt(np.clip(1 - yy**2, 0, 1)) * (1 + 0.04 * np.sin(f.Y * 0.35))
        u = (f.X - 126) / np.maximum(half, 1)
        m = (np.abs(u) < 1) & (f.Y < 221)
        a1 = np.abs(np.sin(f.Y * 0.20 + u * 2.2 + 0.8 * np.sin(u * 5 + i * 0.4)))      # sợi quấn chéo
        a2 = np.abs(np.sin(f.Y * 0.17 - u * 2.6 + i * 0.3))
        a3 = np.abs(np.sin(f.Y * 0.42 + u * 1.2))
        v = 0.62 - 0.55 * (u + 0.25) ** 2 - 0.2 * np.abs(yy)
        v = v + np.where(a1 < 0.2, 0.34, 0) + np.where(a2 < 0.16, 0.24, 0) - np.where(a3 < 0.22, 0.16, 0)
        ramp = [self.dark, self.chit[1], self.silk[0], self.silk[1], self.silk[2]]
        col = P.tone(np.clip(v, 0, 0.999), ramp)
        solid = f.Y > top + 34 + 8 * np.sin(f.X * 0.12 + i)
        thread = (f.Y > top + 6 * np.sin(f.X * 0.2 + i)) & ((a1 < 0.3) | (a2 < 0.24))
        show = m & (solid | thread)
        if open_:
            show &= ~(np.abs(f.X - 128 - 10 * np.sin(f.Y * 0.11) - 5 * np.sin(f.Y * 0.31)) < 34 * open_ * np.clip(1 - np.abs(f.Y - 110) / 110, 0, 1))
        f.paint(show, col)
        f.paint(show & m & ~erode(m), self.dark)

    def row_transform(self):
        """Tự dệt kén bọc kín, mắt đỏ sáng bên trong."""
        out = []
        for i in range(6):
            k = (0.18, 0.38, 0.6, 0.82, 1, 1)[i]
            s = 2 * math.sin(i * 2)
            def post(f, m, i=i, k=k):
                self.cocoon(f, k, i, 0.0 if i < 5 else 0.22)
                for j in range(6):
                    a = math.radians(200 + 28 * j)
                    self.strand(f, (128 + math.cos(a) * 60, 110 + math.sin(a) * 80), (128 + math.cos(a) * 150, max(2, 110 + math.sin(a) * 150)), 4, 1.0)
                if i >= 4:
                    for x in (112, 124):
                        f.paint(f.ell(x + s, 70, 4.5, 3), self.g[2])
                        f.paint(f.ell(x + s, 70, 2, 1.6), self.g[3])
                if i == 5:
                    P.veins(f, mat(), [[(128, 20), (120, 60), (136, 100), (124, 150), (132, 200)], [(136, 100), (164, 120)], [(120, 60), (96, 80)]], 1.6, self.g[2], self.g[3], clip=False)
                self.motes(f, 128, 214, 112, 200, int(6 + 14 * k), i)
            out.append(self.make(post=post, dy=8 * k, tr=-2 + s, hd=4 * k, ab=-10 * k, hl=(112, 84 + s), hr=(122, 88 - s), feet=self.spread(-0.3 * k), ph=i, legk=1, glow=2 if i > 2 else 1, wind=2))
        return out

    def enr(self, f, t, k=1.0, **kw):
        base = dict(dy=2 + 3 * math.sin(t), dx=3 * math.cos(t), tr=4 * math.sin(t + 0.5), hd=-2 + 4 * math.sin(t + 1.2), ab=-16 * k + 5 * math.sin(t + 0.6), abs_=1 + 0.24 * k, hl=(42 + 7 * math.cos(t), 104 + 8 * math.sin(t)), hr=(184 + 7 * math.cos(t), 92 - 8 * math.sin(t)), br=-1, feet={j: ((LEGS[j][1][0] - 128) * 0.06 * k + 3 * math.cos(t + j), -8 * max(0, math.sin(t + j * 2.1)) * (j % 2)) for j in range(8)}, ph=t, legk=1 + 0.22 * k, glow=2, scy=k, extra=True, mark=k, H=1 + 0.14 * k, wind=5 * math.sin(t), lut=self.rage)
        base.update(kw)
        return self.beast(f, **base)

    def row_transform2(self):
        out = []
        for i in range(6):
            k = (0.2, 0.5, 0.85, 1, 1, 1)[i]
            f = self.fr()
            self.web(f, 124, 90, 126, 15, 6, 0.06 * i, col=self.silk[0] if i % 2 else self.silk[1])
            hl = ((90, 90), (60, 70), (44, 54), (40, 50), (42, 58), (44, 84))[i]
            hr = ((140, 90), (176, 70), (196, 54), (200, 50), (196, 58), (186, 80))[i]
            self.enr(f, i * 1.1, k, hl=hl, hr=hr, bl=-1, dy=(14, 6, 0, -2, 0, 2)[i], up=False)
            if i < 4:
                for j in range(10):                          # mảnh kén văng
                    a = 2 * math.pi * float(noise(j, i, 1))
                    R = 50 + 26 * i + 20 * float(noise(j, i, 2))
                    x, y = 128 + math.cos(a) * R, 116 + math.sin(a) * R * 0.8
                    P.tube(f, [(x - 7, y - 3, 1.4), (x, y, 3.4), (x + 8, y + 3, 1.2)], self.silk, self.dark, tex="plain")
            if i in (2, 3):
                for j in range(3):
                    P.crescent(f, 100, 50, 34 + 14 * j, 150, 212, 5 - j, [self.g[2], self.g[3], self.g[1]], taper=0.5)
            self.motes(f, 128, 214, 118, 200, 18, i)
            P.dust(f, 128, 218, 114, 8, [self.chit[0], self.chit[1], self.chit[2]], i, 13, under=True, floor=220)
            out.append(self.done(f))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            f = self.fr()
            self.enr(f, t)
            self.motes(f, 128, 214, 112, 200, 14, i)
            for j in range(3):
                P.ring(f, 128, 215, 70 + 22 * j, 5 + 2 * j, 2.2, (self.chit[3], self.g[0]), under=True, gap=60, rot=i * 60 + j * 40)
            out.append(self.done(f))
        return out
