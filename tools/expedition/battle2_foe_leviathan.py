"""Leviathan Sovereign: rồng biển. Thân vẽ lại bằng dải da lấy từ sheet cũ nên uốn được mọi đường cong.

Đầu, vây, đuôi, cuộn thân là mảnh cắt từ sheet cũ; cổ và thân dài là dải da mới. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import Source, Tex, Unit, mat, mul, noise, normals, polymask, spline, w_wave

UID = "leviathan_sovereign"
SEA = [(38, 140, 172), (96, 214, 222), (214, 255, 246)]

BELLY = [(104, 58), (114, 66), (119, 80), (117, 94), (106, 108), (91, 117), (80, 129), (75, 145), (75, 160), (80, 176), (90, 190), (106, 201), (122, 206)]
BACK = [(112, 40), (138, 42), (150, 54), (156, 70), (156, 86), (153, 100), (145, 114), (132, 124), (120, 134), (116, 150), (117, 164), (121, 176), (131, 186)]
HEADS = {                                                    # ô nguồn, đường cắt, chốt, hướng mõm (độ)
    "open": ((1, 3), [(4, 82), (20, 82), (40, 84), (58, 78), (100, 78), (99, 90), (90, 98), (99, 105), (100, 117), (94, 130), (84, 142), (70, 158), (54, 162), (44, 190), (24, 192), (4, 194)], (94, 126), 171),
    "shut": ((0, 0), [(34, 80), (50, 74), (70, 58), (90, 60), (101, 48), (103, 76), (112, 74), (109, 88), (101, 98), (110, 102), (108, 120), (98, 124), (84, 138), (74, 150), (62, 162), (46, 166), (36, 150), (34, 128), (38, 112), (34, 100)], (101, 99), 143),
    "up": ((4, 2), [(28, 78), (28, 56), (38, 46), (38, 26), (50, 10), (94, 10), (126, 34), (122, 48), (112, 56), (110, 72), (100, 84), (86, 74), (74, 66), (58, 82), (38, 82)], (106, 66), 206),
}


class Leviathan(Unit):
    uid = UID
    foot = 219
    floor_cut = 5

    def __init__(self):
        self.src = Source(f"units/bosses/{UID}-battle.png", 256, bad=[], accents=SEA)
        p = self.pal = self.src.pal
        self.dark = p.near((32, 24, 41))
        self.sea = [p.near(c) for c in SEA]
        self.water = [p.near((41, 49, 139)), p.near((82, 106, 148)), self.sea[0], p.near((148, 172, 205)), p.near((222, 222, 222))]
        self.foam = [p.near((106, 139, 172)), p.near((148, 172, 205)), p.near((222, 222, 222))]
        self.blue = p.ramp((41, 49, 82), (41, 49, 139), (82, 106, 148), (106, 139, 172), (148, 172, 205), (222, 222, 222))
        self.coral = p.ramp((156, 41, 82), (213, 98, 98), (222, 148, 115))
        self.rib = p.near((156, 41, 82))
        self.lit = p.lut(pairs=[(p.near((148, 106, 98)), self.sea[0]), (p.near((164, 156, 156)), self.sea[1]), (p.near((222, 148, 115)), self.sea[1]), (p.near((98, 82, 90)), p.near((41, 49, 139))), (p.near((213, 98, 98)), self.sea[1]), (p.near((156, 41, 82)), self.sea[0])])
        self.far = p.lut(fn=lambda c: (c[0] * 0.55, c[1] * 0.56, c[2] * 0.66))
        a = self.src.get(3, 4)
        # gỡ da cổ thành tấm phẳng [dọc, ngang]: ngang 0 = lưng, 1 = bụng
        nu, nv = 224, 48
        b, k = spline(BELLY, nu), spline(BACK, nu)
        v = np.linspace(0.05, 0.96, nv)[None, :]
        gx = (k[:, :1] * (1 - v) + b[:, :1] * v).astype(int)
        gy = (k[:, 1:2] * (1 - v) + b[:, 1:2] * v).astype(int)
        T = a[gy, gx]
        for i in range(nu):                                  # lấp điểm hở bằng màu cạnh bên
            z = np.flatnonzero(T[i])
            if len(z):
                T[i] = T[i][z[np.abs(np.arange(nv)[:, None] - z[None]).argmin(1)]]
            else:
                T[i] = T[i - 1]
        self.skinT = T
        self.head = {}
        for n, (cell, poly, piv, ang) in HEADS.items():
            c = self.src.get(*cell)
            self.head[n] = (Tex(np.where(polymask((256, 256), poly), c, 0).astype(np.uint8)), piv, ang)
        c0 = self.src.get(0, 0)
        cut = lambda c, poly: Tex(np.where(polymask((256, 256), poly), c, 0).astype(np.uint8))
        self.crest = cut(c0, [(100, 62), (110, 58), (121, 34), (148, 10), (192, 20), (194, 72), (184, 100), (177, 84), (168, 66), (150, 57), (126, 58), (106, 70)])
        self.tailfin = cut(c0, [(188, 92), (230, 92), (230, 112), (212, 122), (216, 144), (204, 152), (186, 142), (178, 130), (178, 112), (184, 106)])
        self.fan = cut(self.src.get(2, 3), [(118, 4), (240, 4), (240, 92), (214, 98), (198, 84), (196, 70), (150, 82), (118, 60)])
        self.side = cut(a, [(38, 116), (76, 114), (84, 120), (76, 140), (58, 160), (38, 166)])
        self.coil = cut(a, [(36, 230), (34, 182), (52, 168), (76, 166), (74, 158), (106, 158), (108, 140), (122, 130), (172, 130), (184, 162), (203, 180), (206, 206), (196, 226)])

    # ---- cọ riêng
    def skin(self, f, pts, u0=0.0, belly=-1, lut=None, rim=True, rate=1.0):
        """Dải da theo đường cong; điểm vẽ sau đè điểm trước nên thân tự bắt chéo được."""
        L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
        n = max(16, int(L * 5))
        c = spline(pts, n)
        _, nr = normals(c)
        s = np.linspace(0, L, n)
        T = self.skinT
        nu, nv = T.shape
        u = (u0 + (L - s) * rate) % (2 * nu)
        u = np.where(u >= nu, 2 * nu - 1e-6 - u, u).astype(int).clip(0, nu - 1)
        N = f.a.shape[0]
        blk = 30

        def splat(i0, i1, v, col=None):
            q = c[i0:i1]
            r = q[:, 2:3]
            w = v if col is None else v * (1 + 1.5 / np.maximum(r, 1))
            x = q[:, :1] + nr[i0:i1, :1] * w * r
            y = q[:, 1:2] + nr[i0:i1, 1:2] * w * r
            xi, yi = np.floor(x + f.PAD).astype(int), np.floor(y + f.PAD).astype(int)
            ok = (xi >= 0) & (yi >= 0) & (xi < N) & (yi < N)
            if col is None:
                k = ((belly * v + 1) / 2 * (nv - 1)).round().astype(int).clip(0, nv - 1)
                t = T[np.broadcast_to(u[i0:i1, None], x.shape), np.broadcast_to(k, x.shape)]
                if lut is not None:
                    t = lut[t]
            else:
                t = np.full(x.shape, col, np.uint8)
            f.a[yi[ok], xi[ok]] = t[ok]

        v = np.linspace(-1, 1, max(9, int(c[:, 2].max() * 5)))[None, :]
        if rim:                                              # viền tối quanh đầu dải
            splat(0, min(7, n), v, self.dark)
        for i in range(0, n, blk):
            j = min(n, i + blk)
            if rim:
                splat(i, j, np.array([[-1.0, -0.96, -0.9, 0.9, 0.96, 1.0]]), self.dark)
            splat(i, j, v)
        return c, nr

    def put(self, f, tex, piv, at, rot=0.0, s=1.0, lut=None, under=False, flip=False):
        f.draw(tex, mul(mat(dx=at[0] - piv[0], dy=at[1] - piv[1]), mat(rot, sx=-s if flip else s, sy=s, ox=piv[0], oy=piv[1])), rim=self.dark, lut=lut, under=under)

    def face(self, f, kind, at, ang, s=1.0, lut=None):
        tex, piv, a0 = self.head[kind]
        self.put(f, tex, piv, at, ang - a0, s, lut)
        a = math.radians(ang)
        R = math.radians(ang - a0)
        return lambda x, y: (at[0] + s * ((x - piv[0]) * math.cos(R) - (y - piv[1]) * math.sin(R)), at[1] + s * ((x - piv[0]) * math.sin(R) + (y - piv[1]) * math.cos(R)))

    def mouth(self, kind, q):
        return q(*{"open": (40, 150), "shut": (52, 146), "up": (52, 56)}[kind])

    def eye(self, f, kind, q, col=None):
        x, y = q(*{"open": (38, 132), "shut": (66, 122), "up": (62, 38)}[kind])
        f.paint(f.ell(x, y, 3.6, 2.4), col or self.sea[1])
        f.paint(f.ell(x, y, 1.6, 1.4), self.sea[2])

    def neck(self, f, pts, kind, ang, crest=1.0, lut=None, s=1.0, hlut=None, at=0.36, fins=True, glow=False, bulge=None):
        """Cổ + đầu. pts: gốc -> đầu, (x, y, r)."""
        if bulge is not None:                                # cục nước chạy dọc cổ
            pts = [(x, y, r * (1 + 0.55 * math.exp(-((i / (len(pts) - 1) - bulge) / 0.16) ** 2))) for i, (x, y, r) in enumerate(pts)]
        c = spline(pts, 200)
        d, nr = normals(c)
        if crest:
            i = int(len(c) * (1 - at))
            x, y, r = c[i]
            t = math.degrees(math.atan2(-d[i, 1], -d[i, 0]))     # hướng đi từ đầu về gốc
            self.put(f, self.crest, (142, 66), (x + nr[i, 0] * r * 0.5 * self.back, y + nr[i, 1] * r * 0.5 * self.back), t - 12, s * crest, lut)
        self.skin(f, pts, lut=lut)
        if fins:
            i = int(len(c) * 0.34)
            x, y, r = c[i]
            self.put(f, self.side, (80, 124), (x - nr[i, 0] * r * 0.7 * self.back, y - nr[i, 1] * r * 0.7 * self.back), self.finrot, s * 0.9, lut)
        q = self.face(f, kind, pts[-1][:2], ang, s, hlut if hlut is not None else lut)
        if glow:
            self.eye(f, kind, q)
        return q

    back = 1
    finrot = 0.0

    def tail(self, f, pts, rot, fan=False, s=1.0, lut=None):
        self.skin(f, pts, u0=40, lut=lut, belly=-1)
        x, y = pts[-1][:2]
        if fan:
            self.put(f, self.fan, (212, 92), (x, y), rot, s, lut)
        else:
            self.put(f, self.tailfin, (206, 146), (x, y), rot, s, lut)

    def base(self, f, dx=0.0, dy=0.0, sx=1.0, sy=1.0, ph=0.0, amp=0.0, lut=None):
        f.draw(self.coil, mat(dx=dx, dy=dy - 4, sx=sx, sy=sy, ox=128, oy=222), lut=lut, rim=self.dark, fn=w_wave(amp, 0.06, ph, 130, 222) if amp else None)

    def pool(self, f, x, w, ph=0.0, y=215, under=True):
        for j in range(3):
            k = (1, 0.7, 0.4)[j]
            P.ring(f, x, y, w * k, w * k * 0.13, 2, (self.water[2], self.foam[1 + (j % 2)]), under=under, gap=40, rot=ph * 57 + j * 50)
        f.paint(f.ell(x, y, w * 0.96, w * 0.12), self.water[1], under=True)

    def splash(self, f, x, y, w, h, seed=0, under=False, n=9):
        """Vương miện nước: tia cong bắn lên, giọt ở ngọn, bọt ở chân."""
        r0 = min(3.2, 1.6 + w * 0.05)
        for j in sorted(range(n), key=lambda j: (j * 7) % n):
            t = (j + 0.5) / n * 2 - 1
            q = float(noise(j, seed, 5))
            hh = h * (1 - 0.5 * t * t) * (0.5 + 0.5 * q)
            r = r0 * (0.8 + 0.5 * float(noise(j, seed, 9)))
            tx, ty = x + t * w * 1.04, y - hh
            P.tube(f, [(x + t * w * 0.6, y + 2, r * 1.3), (x + t * w * 0.72, y - hh * 0.6, r), (tx, ty, r * 0.5)], [self.water[1], self.sea[0], self.foam[1], self.foam[2]], 0, tex="plain", under=under)
            if hh > 10:
                f.paint(f.ell(tx + t * 3, ty - 2, min(2.6, r * 0.8), min(3.0, r * 0.95)), self.foam[2], under=under)
        for j in range(n):
            a = math.pi * float(noise(j, seed, 6))
            R = 0.6 + 0.6 * float(noise(j, seed, 7))
            z = 1.0 + 1.5 * float(noise(j, seed, 8))
            f.paint(f.ell(x + math.cos(a) * w * R, y - math.sin(a) * h * R * 1.05, z, z * 1.2), self.foam[j % 3], under=under)
        P.dust(f, x, y + 1, w * 1.05, 4 + h * 0.12, [self.sea[0], self.foam[1], self.foam[2]], seed, max(5, n), under=under, floor=self.foot + 2)

    def jet(self, f, a, b, w, ph=0.0):
        """Tia nước: ống có sọc chảy, đầu toé."""
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) + 1e-6
        ux, uy = dx / L, dy / L
        s = (f.X - a[0]) * ux + (f.Y - a[1]) * uy
        n = -(f.X - a[0]) * uy + (f.Y - a[1]) * ux
        r = w * (0.55 + 0.5 * np.clip(s / L, 0, 1)) + 1.6 * np.sin(s * 0.22 - ph * 2)
        m = (s >= 0) & (s <= L) & (np.abs(n) <= r)
        e = np.abs(n) / np.maximum(r, 0.1)
        st = np.sin(s * 0.16 + np.sign(n) * e * 3 - ph * 3)
        col = np.where(e > 0.82, self.water[1], np.where(e > 0.62, self.sea[0], np.where((st > 0.3) & (e < 0.5), self.sea[2], np.where(e < 0.36, self.foam[2], self.sea[1]))))
        f.paint(m, col)

    def spray(self, f, x, y, R, n, seed, up=0.5):
        for j in range(n):
            a = 2 * math.pi * float(noise(j, seed, 3))
            q = R * (0.3 + 0.7 * float(noise(j, seed, 4)))
            z = 1.0 + 2.0 * float(noise(j, seed, 5))
            f.paint(f.ell(x + math.cos(a) * q, y + math.sin(a) * q * 0.8 - up * q * 0.3, z, z * 1.15), self.foam[j % 3] if j % 4 else self.sea[1])

    def loop(self, f, cx, cy, R, h, r, front, lut=None, u0=0.0):
        """Nửa vòng thân (sau hoặc trước)."""
        a0, a1 = (180, 360) if not front else (0, 180)
        pts = []
        for k in range(9):
            a = math.radians(a0 + (a1 - a0) * k / 8)
            pts.append((cx + math.cos(a) * R, cy + math.sin(a) * h, r))
        self.skin(f, pts, u0=u0, belly=-1 if front else 1, lut=lut)

    B = [(128, 200, 20), (102, 192, 24)]
    IDLE = [(88, 164, 27), (97, 132, 24), (128, 112, 20), (138, 84, 18), (120, 64, 17), (106, 62, 15)]
    REAR = [(90, 162, 27), (100, 132, 25), (124, 108, 21), (134, 82, 18), (124, 60, 17), (108, 56, 15)]
    BACKN = [(94, 166, 27), (112, 142, 24), (148, 122, 21), (164, 92, 18), (150, 68, 17), (130, 66, 15)]
    FWD = [(90, 162, 27), (112, 134, 24), (160, 118, 20), (170, 86, 18), (138, 80, 17), (106, 102, 15)]
    LOW = [(92, 164, 27), (120, 140, 24), (168, 132, 20), (178, 104, 18), (148, 102, 17), (112, 138, 15)]
    DOWN = [(96, 168, 27), (126, 146, 24), (172, 146, 20), (184, 124, 18), (152, 122, 17), (114, 160, 15)]
    TAIL = [(186, 206, 18), (214, 196, 15), (222, 172, 12), (212, 150, 9), (200, 140, 7)]

    @staticmethod
    def mix(a, b, t):
        return [tuple(p + (q - p) * t for p, q in zip(x, y)) for x, y in zip(a, b)]

    @staticmethod
    def mv(a, dx=0.0, dy=0.0, w=0.0, ph=0.0):
        n = len(a) - 1
        return [(x + dx + w * math.sin(ph + 4.5 * i / n) * i / n, y + dy, r) for i, (x, y, r) in enumerate(a)]

    def go(self, neck, kind, ang, tail=None, trot=0.0, fan=False, pre=None, post=None, mid=None, dx=0.0, dy=0.0, sx=1.0, sy=1.0, amp=1.5, ph=0.0, lut=None, crest=1.0, glow=False, fins=True, base=True, bulge=None, extra=None, finrot=0.0, hs=1.0):
        f = self.fr()
        self.finrot = finrot
        if pre:
            pre(f)
        t = tail if tail is not None else self.TAIL
        if t:
            self.tail(f, self.mv(t, dx, dy), trot, fan, lut=lut)
        if base:
            self.base(f, dx, dy, sx, sy, ph, amp, lut)
        if extra:
            extra(f)
        n = self.mv(self.B, dx, dy) + self.mv(neck, dx, dy)
        q = self.neck(f, n, kind, ang, crest, lut, glow=glow, fins=fins, bulge=bulge, s=hs)
        if mid:
            mid(f, q)
        if post:
            post(f)
        return self.done(f)

    # ---- hàng
    def slither(self, i, n=6, amp=15, x0=216, x1=92, y=196, lut=None):
        """Thân bò thành sóng, các đoạn cong trồi lên rồi chìm."""
        t = 2 * math.pi * i / n
        pts = []
        for k in range(13):
            u = k / 12
            w = math.sin(2 * math.pi * 1.7 * u + t)
            pts.append((x0 + (x1 - x0) * u, y + 6 - amp * w * (0.6 + 0.4 * u), 5 + 18 * min(1, u * 1.7)))
        return pts

    def row_walk(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            b = self.slither(i)
            x, y = b[-1][:2]
            n = [b[-1], (x - 10, y - 26, 25), (x + 6, y - 58, 23), (x + 36, y - 82, 20), (x + 42 + 4 * math.cos(t), y - 112, 18), (x + 24 + 4 * math.cos(t), y - 132, 16), (x + 10 + 4 * math.cos(t), 62 + 4 * math.sin(t), 15)]
            f = self.fr()
            self.pool(f, 130, 118, t)
            self.put(f, self.tailfin, (206, 146), b[0][:2], 34 + 14 * math.cos(t), 0.86)
            self.skin(f, b, u0=30)
            self.put(f, self.crest, (142, 66), (b[6][0], b[6][1] - b[6][2] * 0.5), 10 * math.cos(t + 1), 0.6)
            self.skin(f, b[5:], u0=30)
            self.finrot = 12 * math.sin(t)
            self.neck(f, n, "shut" if i % 6 < 4 else "shut", 150 + 5 * math.sin(t))
            for j in range(3):
                self.splash(f, 70 + 62 * j + 8 * math.cos(t), 216, 14, 8, i * 3 + j, n=4)
            out.append(self.done(f))
        return out

    def row_dash(self):
        """Rạp mình lao trên mặt nước."""
        out = []
        out.append(self.go(self.mix(self.IDLE, self.BACKN, 1.0), "shut", 160, sy=0.92, amp=3, ph=1, post=lambda f: self.splash(f, 160, 217, 60, 10, 1, under=True)))
        for i in range(4):
            f = self.fr()
            t = 2 * math.pi * i / 4
            self.pool(f, 128, 122, t)
            for j in range(3):                               # tường nước hai bên
                self.splash(f, 130 + 40 * j, 214, 24, 34 + 12 * j + 6 * math.sin(t + j), i * 5 + j, under=False, n=6)
            b = [(226, 178 + 8 * math.sin(t), 5), (212, 196 - 8 * math.sin(t), 11), (186, 196 + 6 * math.sin(t + 1), 18), (162, 182 - 7 * math.sin(t + 1), 22), (140, 168 + 5 * math.sin(t + 2), 20), (116, 164 + 3 * math.sin(t + 2), 17)]
            self.put(f, self.tailfin, (206, 146), b[0][:2], 30 + 16 * math.sin(t), 0.8)
            self.finrot = 30
            self.neck(f, b, "open" if i in (1, 2) else "shut", 176 + 5 * math.sin(t), at=0.5, fins=False)
            self.splash(f, 60, 216, 46, 20, i + 20, n=8)
            for j in range(5):
                y = 120 + 17 * j
                P.web_line(f, [(150 + 12 * float(noise(j, i, 1)), y), (200 + 46 * float(noise(j, i, 2)), y)], self.foam[j % 3], 0.8, under=True)
            out.append(self.done(f))
        out.append(self.go(self.mix(self.IDLE, self.FWD, 0.6), "shut", 158, sx=1.05, sy=0.95, ph=3, amp=3, post=lambda f: self.splash(f, 120, 217, 100, 14, 9, under=True)))
        return out

    def row_leap(self):
        """Lặn mất, vây cắt nước, vọt lên, bổ xuống."""
        out = []
        out.append(self.go(self.LOW, "shut", 130, sy=0.86, amp=3, pre=lambda f: self.pool(f, 130, 112), post=lambda f: self.splash(f, 60, 217, 50, 26, 1)))
        f = self.fr()                                        # cắm đầu xuống, lưng cong nổi trên mặt
        self.pool(f, 130, 118, 1)
        self.skin(f, [(214, 226, 12), (204, 176, 17), (170, 150, 21), (130, 158, 22), (98, 226, 18)], u0=60, belly=-1)
        self.put(f, self.crest, (142, 66), (160, 136), -6, 1.0)
        self.skin(f, [(150, 150, 21), (130, 158, 22), (98, 226, 18)], u0=60, belly=-1)
        self.put(f, self.tailfin, (206, 146), (226, 190), 30)
        f.a[f.Y > 217] = 0
        self.splash(f, 98, 217, 36, 46, 2)
        self.splash(f, 212, 217, 22, 22, 3)
        out.append(self.done(f))
        f = self.fr()                                        # chỉ còn vây cắt nước
        self.pool(f, 128, 124, 2)
        self.put(f, self.crest, (142, 66), (120, 204), -14, 1.15)
        f.a[f.Y > 214] = 0
        self.splash(f, 80, 217, 34, 20, 5)
        self.splash(f, 150, 217, 60, 10, 6, n=12)
        out.append(self.done(f))
        f = self.fr()                                        # vọt lên
        self.pool(f, 140, 118, 3)
        n = [(188, 232, 22), (186, 190, 24), (170, 150, 23), (146, 116, 20), (124, 92, 18), (108, 80, 15)]
        self.neck(f, n, "up", 214, at=0.34)
        f.a[f.Y > 217] = 0
        self.splash(f, 186, 217, 50, 74, 7)
        self.spray(f, 160, 130, 80, 22, 3)
        out.append(self.done(f))
        f = self.fr()                                        # đỉnh cung
        self.pool(f, 150, 112, 4)
        n = [(236, 232, 16), (230, 180, 20), (208, 126, 22), (172, 92, 21), (136, 84, 18), (110, 100, 15)]
        self.neck(f, n, "open", 150, at=0.42)
        f.a[f.Y > 217] = 0
        self.splash(f, 226, 217, 26, 44, 8)
        self.spray(f, 150, 130, 100, 20, 4)
        out.append(self.done(f))
        out.append(self.go(self.DOWN, "open", 168, dx=6, sy=0.86, sx=1.04, amp=0, pre=lambda f: (self.splash(f, 130, 218, 118, 76, 11, n=15), self.pool(f, 128, 124)), post=lambda f: (self.splash(f, 60, 218, 54, 40, 10), self.spray(f, 80, 170, 80, 20, 6))))
        return out

    def row_slam(self):
        """Vươn cao rồi quật cả thân trước xuống."""
        hi = [(94, 162, 27), (112, 132, 25), (140, 106, 22), (150, 78, 19), (136, 60, 17), (116, 60, 15)]
        dn = self.DOWN
        steps = [(self.mix(self.IDLE, hi, 0.5), "shut", 170, 0), (hi, "open", 182, 0), (self.mix(hi, self.BACKN, 0.4), "up", 206, 2), (self.mix(hi, dn, 0.6), "open", 138, 4), (dn, "open", 166, 8), (self.mix(dn, self.IDLE, 0.12), "shut", 160, 6)]
        out = []
        for i, (n, k, a, dy) in enumerate(steps):
            def post(f, i=i):
                if i == 3:
                    P.crescent(f, 120, 150, 98, 190, 285, 20, [self.water[2], self.foam[1], self.foam[2]])
                if i >= 4:
                    self.splash(f, 62, 218, 60 + 8 * (i - 4), 64 - 24 * (i - 4), i, n=11)
                    P.ring(f, 70, 214, 68 + 14 * (i - 4), 11, 4, (self.sea[0], self.foam[2]))
                    P.debris(f, 60, 196, 8, 60, 0.9, self.blue, self.dark, i)
            out.append(self.go(n, k, a, dx=16, post=post, amp=3, ph=i * 1.1, sy=1 - dy * 0.014, sx=1 + dy * 0.005, trot=12 * math.sin(i), pre=lambda f, i=i: self.pool(f, 130, 110, i), finrot=-20 if i < 3 else 30))
        return out

    def row_roar(self):
        out = []
        for i in range(6):
            k = (0.3, 0.7, 1, 1, 1, 0.5)[i]
            n = self.mv(self.mix(self.IDLE, self.REAR, k), 12, 0, 5 * k, i * 2.1)
            def mid(f, q, i=i, k=k):
                if k >= 1:
                    x, y = self.mouth("open", q)
                    for j in range(3):
                        P.crescent(f, x + 14, y - 8, 30 + 13 * j + 4 * (i % 3), 150, 214, 5 - j, [self.sea[0], self.sea[1], self.foam[2]], taper=0.5)
                    self.eye(f, "open", q)
            def pre(f, i=i, k=k):
                self.pool(f, 130, 100 + 20 * k, i)
                if k >= 1:                                   # cột nước dựng sau lưng
                    for j in range(4):
                        x = (28, 70, 190, 232)[j]
                        self.splash(f, x, 217, 17, 46 + 22 * math.sin(i * 1.9 + j * 1.3) + 20, i * 4 + j, n=5)
            out.append(self.go(n, "open" if k > 0.6 else "shut", 178 + 4 * math.sin(i * 2), pre=pre, mid=mid, amp=2 + 2 * k, ph=i * 1.3, trot=-20 * k + 10 * math.sin(i * 2), fan=False, finrot=-28 * k, crest=1 + 0.12 * k))
        return out

    TAILUP = [(186, 206, 18), (214, 190, 16), (226, 156, 14), (222, 124, 11), (212, 102, 9)]

    def row_windup_a(self):
        out = []
        for i in range(6):
            k = (0.15, 0.45, 0.75, 0.95, 1, 1)[i]
            s = 3 * math.sin(i * 2.3)
            t = self.mix(self.TAIL, [(186, 206, 18), (206, 186, 16), (214, 156, 14), (206 + s, 126, 11), (196 + s, 106, 9)], k)
            n = self.mix(self.IDLE, self.mix(self.LOW, self.IDLE, 0.45), k)
            def post(f, i=i, k=k):
                self.spray(f, 190, 60, 60 * k, 4 + 2 * i, i)
            out.append(self.go(self.mv(n, 0, 0, 3, i), "shut", 150 - 8 * k, tail=t, trot=(-34 + 34 * k) if i < 2 else 6 + s * 2, fan=i >= 1, post=post, pre=lambda f, i=i: self.pool(f, 130, 112, i), amp=2, ph=i, finrot=10 * k))
        return out

    def row_swing_a(self):
        """Đuôi quạt quét từ sau lưng vòng tới trước."""
        ts = [[(186, 206, 18), (214, 186, 16), (222, 150, 14), (214, 124, 11), (206, 104, 9)],
              [(178, 204, 18), (196, 170, 17), (190, 130, 15), (166, 104, 12), (146, 92, 9)],
              [(170, 208, 18), (170, 176, 18), (150, 150, 16), (118, 140, 13), (96, 148, 10)],
              [(176, 212, 18), (170, 188, 18), (146, 176, 16), (120, 178, 13), (102, 190, 10)],
              [(186, 208, 18), (206, 190, 16), (204, 160, 14), (184, 146, 11), (168, 140, 9)],
              [(186, 206, 18), (212, 194, 15), (222, 170, 12), (214, 150, 9), (204, 140, 8)]]
        rot = [10, -34, -62, -74, -20, 0]
        out = []
        for i, t in enumerate(ts):
            front = i in (2, 3)
            n = self.mv(self.mix(self.IDLE, self.BACKN, (0.2, 0.6, 1, 1, 0.6, 0.2)[i]), 20 if front else 8, 0)
            def post(f, i=i, t=t, front=front):
                if front:
                    self.tail(f, t, rot[i], True)
                if i in (1, 2, 3):
                    a0, a1 = [(280, 340), (200, 300), (150, 240)][i - 1]
                    P.crescent(f, 128, 150, 104, a0, a1, 22, [self.water[2], self.sea[1], self.foam[2]], squash=0.86)
                if i in (2, 3):
                    self.splash(f, 46, 217, 44, 50 if i == 3 else 26, i, n=9)
                    self.spray(f, 50, 170, 60, 16, i)
            out.append(self.go(n, "shut", 156 + 6 * (i in (1, 2, 3)), tail=[] if front else t, trot=rot[i], fan=i < 5, post=post, pre=lambda f, i=i: self.pool(f, 130, 116, i), dx=14 if front else 0, amp=4, ph=i * 1.2, sx=1 + 0.03 * front, finrot=16))
        return out

    def row_windup_b(self):
        """Rụt cổ thành chữ S, há miệng dần, nước nhỏ xuống."""
        tight = [(100, 170, 27), (128, 146, 24), (168, 128, 21), (176, 96, 18), (156, 76, 17), (132, 82, 15)]
        out = []
        for i in range(6):
            k = (0.2, 0.5, 0.75, 0.92, 1, 1)[i]
            n = self.mv(self.mix(self.IDLE, tight, k), 0, (0, 0, 0, 1, -1, 1)[i], 4 if i > 2 else 0, i * 2.2)
            kd = "shut" if i < 3 else "open"
            def mid(f, q, i=i, k=k, kd=kd):
                if i >= 3:
                    x, y = self.mouth(kd, q)
                    for j in range(5):
                        f.paint(f.ell(x - 10 + 6 * j, y + 18 + 9 * ((i * 2 + j * 3) % 5), 1.3, 2.6), self.foam[j % 3])
                    self.eye(f, kd, q)
            out.append(self.go(n, kd, 156 + 10 * k + 2 * math.sin(i * 2), mid=mid, pre=lambda f, i=i: self.pool(f, 130, 108, i), sx=1 - 0.04 * k, sy=1 + 0.02 * k, amp=2, ph=i, trot=-14 * k, crest=1 + 0.14 * k, finrot=-12 * k))
        return out

    def row_swing_b(self):
        """Đớp ba nhát liên tiếp, mỗi nhát một độ cao."""
        hi = [(92, 164, 27), (100, 134, 24), (128, 108, 21), (134, 90, 18), (118, 82, 17), (102, 86, 15)]
        md = self.FWD
        lo = self.DOWN
        seq = [(hi, "open", 176, 10), (hi, "shut", 168, 4), (md, "open", 172, 12), (md, "shut", 160, 6), (lo, "open", 176, 14), (lo, "shut", 160, 8)]
        out = []
        for i, (n, k, a, dx) in enumerate(seq):
            n = self.mv(n, 0 if k == "open" else 6, 0)
            def mid(f, q, i=i, k=k):
                x, y = self.mouth(k, q)
                if k == "open":
                    P.crescent(f, x + 34, y, 62, 140, 214, 12, [self.water[2], self.sea[1], self.foam[2]], taper=0.8)
                else:
                    P.star(f, max(18, x - 6), y, 18, (self.foam[1], self.foam[2]))
                    self.spray(f, max(22, x - 4), y, 34, 12, i)
            out.append(self.go(n, k, a, dx=dx, mid=mid, pre=lambda f, i=i: self.pool(f, 130, 114, i), amp=4, ph=i * 1.5, sx=1.03, trot=14 * math.sin(i * 1.7), finrot=20))
        return out

    def row_special_a(self):
        """Hút nước: bầu nước lớn dần trước miệng, cục nước chạy dọc cổ."""
        out = []
        for i in range(6):
            k = (i + 1) / 6
            n = self.mv(self.mix(self.IDLE, self.BACKN, 0.5 * k), 18, 0, 3, i * 1.9)
            def mid(f, q, i=i, k=k):
                x, y = self.mouth("open", q)
                x -= 10 + 8 * k
                R = 5 + 17 * k
                for j in range(7):                           # dòng nước cuốn vào
                    a = j * 0.9 + i * 0.7
                    P.crescent(f, x, y, R + 8 + 4 * j, math.degrees(a), math.degrees(a) + 60, 3, [self.sea[0], self.foam[1]], taper=0.6)
                f.paint(f.ell(x, y, R + 1.5, R + 1.5), self.dark)
                f.paint(f.ell(x, y, R, R), self.water[1])
                f.paint(f.ell(x - R * 0.1, y - R * 0.1, R * 0.8, R * 0.8), self.sea[0])
                f.paint(f.ell(x - R * 0.2, y - R * 0.24, R * 0.52, R * 0.5), self.sea[1])
                f.paint(f.ell(x - R * 0.32, y - R * 0.4, R * 0.2, R * 0.17), self.sea[2])
                for j in range(3):
                    P.ring(f, x, y, R * 1.2, R * 0.4, 1.6, (self.foam[1], self.foam[2]), gap=120, rot=i * 60 + j * 120)
                self.eye(f, "open", q)
            out.append(self.go(n, "open", 170 + 2 * math.sin(i * 2), mid=mid, pre=lambda f, i=i: self.pool(f, 130, 112, -i), amp=2, ph=i, bulge=0.15 + 0.14 * i, trot=8 * math.sin(i), dx=6, crest=1 + 0.08 * k))
        return out

    def row_special_a2(self):
        """Phun tia nước."""
        out = []
        for i in range(6):
            k = (0.5, 1, 1, 1, 0.8, 0.3)[i]
            n = self.mv(self.mix(self.FWD, self.BACKN, (0.5, 0.2, 0.3, 0.18, 0.4, 0.5)[i]), 34 if i < 5 else 20, (0, -4, 4, -2, 0, 0)[i], 3, i * 2)
            a = (168, 176, 172, 178, 172, 166)[i]
            def mid(f, q, i=i, k=k):
                x, y = self.mouth("open", q)
                if i < 5:
                    self.jet(f, (x + 2, y), (1, y + 8 + 6 * math.sin(i * 2)), 13 * k, i * 1.4)
                    self.spray(f, 16, y + 8, 34, 14, i)
                    f.paint(f.ell(x, y, 9 * k, 9 * k), self.sea[1])
                    f.paint(f.ell(x, y, 6 * k, 6 * k), self.foam[2])
                    P.ring(f, x - 24, y + 2, 5 + 3 * (i % 3), 18 + 3 * (i % 3), 2.4, (self.foam[1], self.foam[2]), gap=30, rot=i * 40)
                else:
                    self.spray(f, x - 14, y + 8, 30, 14, i)
                self.eye(f, "open", q)
            out.append(self.go(n, "open", a, mid=mid, pre=lambda f, i=i: self.pool(f, 130, 118, i), amp=3, ph=i * 1.7, dx=8, sx=1.02, trot=10 * math.sin(i * 1.5), bulge=(0.95, 0.7, 0.9, 0.75, 0.95, None)[i], post=lambda f, i=i: self.splash(f, 214, 217, 26, 14, i, under=True), finrot=24))
        return out

    def row_special_b(self):
        """Quay xoáy rồi lặn xuống giữa vòng nước."""
        out = []
        for i in range(6):
            k = i / 5
            f = self.fr()
            R = 70 + 50 * k
            for j in range(5):
                P.ring(f, 128, 206, R * (1 - 0.17 * j), 14 * (1 - 0.15 * j) + 3, 4, (self.water[1 + j % 3], self.sea[0], self.foam[1 + j % 2]), gap=50, rot=i * 70 + j * 40)
            f.paint(f.ell(128, 206, R * 0.9, 13), self.water[1], under=True)
            sink = (0, 10, 34, 70, 110, 150)[i]
            if i < 5:
                a = -60 + 30 * i
                for j in (2, 1, 0):                          # thân cuộn ốc quanh tâm
                    cy = 198 + j * 4 - j * 22 + sink * 0.6
                    self.loop(f, 128, cy, 62 - 10 * j, 16, 19 - j, False, u0=40 * j + i * 20)
                n = [(128, 200 + sink, 22), (110 + 8 * math.sin(i), 176 + sink, 24), (112, 140 + sink, 23), (136, 112 + sink, 20), (134, 84 + sink, 18), (116, 72 + sink, 15)]
                self.neck(f, n, "up" if i < 3 else "shut", (206, 212, 220, 200, 180)[i], fins=False)
                for j in (0, 1, 2):
                    cy = 198 + j * 4 - j * 22 + sink * 0.6
                    self.loop(f, 128, cy, 62 - 10 * j, 16, 19 - j, True, u0=60 * j + i * 20)
            f.a[f.Y > 214] = 0
            mm = ((f.X - 128) / (R + 4)) ** 2 + ((f.Y - 206) / 15) ** 2 <= 1
            f.a[(f.Y > 206) & ~mm] = 0
            for j in range(3):
                P.ring(f, 128, 208, R * (1.0 - 0.1 * j), 11, 3, (self.sea[0], self.foam[2]), gap=70, rot=-i * 60 + j * 40)
            if i >= 3:
                self.splash(f, 128, 212, 36 + 10 * k, 30 + 10 * math.sin(i), i, n=9)
            self.spray(f, 128, 190, R, 14, i)
            out.append(self.done(f))
        return out

    def row_special_b2(self):
        """Trồi lên giữa vòi rồng nước."""
        out = []
        for i in range(6):
            up = (0.35, 0.7, 1, 1, 1, 0.85)[i]
            f = self.fr()
            self.pool(f, 128, 122, i)
            def funnel(front):
                for j in range(9):
                    y = 212 - 22 * j * up
                    r = 44 + 8 * j + 5 * math.sin(i * 1.4 + j)
                    R = np.hypot((f.X - 128 - 5 * math.sin(i + j * 0.6)) / r, (f.Y - y) / (9 + 0.8 * j))
                    m = (R <= 1) & (R >= 0.80) & ((f.Y > y) if front else (f.Y <= y))
                    ang = np.degrees(np.arctan2(f.Y - y, f.X - 128)) + i * 60 + j * 30
                    m &= (ang % 90) < (56 if front else 80)
                    f.paint(m, np.where(R > 0.92, self.foam[1 + j % 2], self.sea[0] if j % 2 else self.water[1]))
            funnel(False)
            d = (1 - up) * 150
            n = [(132, 232 + d, 24), (120, 196 + d, 26), (110 + 4 * math.sin(i * 2), 160 + d, 26), (126, 126 + d, 23), (142, 96 + d, 19), (134, 72 + d, 17), (116, 66 + d, 15)]
            q = self.neck(f, n, "open" if i > 1 else "up", (214, 206, 178, 172, 176, 170)[i], fins=up > 0.6, crest=1.1)
            self.eye(f, "open" if i > 1 else "up", q)
            f.a[f.Y > 217] = 0
            funnel(True)
            self.splash(f, 128, 218, 70, 30 + 10 * math.sin(i * 2), i, n=11)
            self.spray(f, 128, 110, 120, 26, i)
            out.append(self.done(f))
        return out

    def row_guard(self):
        """Cuộn thân thành khiên, đầu nấp sau vòng."""
        out = []
        for i in range(6):
            k = (0.3, 0.8, 1, 1.0, 1, 1)[i]
            hit = i == 3
            f = self.fr()
            self.pool(f, 130, 112, i)
            dx = 8 if hit else 0
            b = 2 * math.sin(i * 2.1)
            for j in (2, 1, 0):
                self.loop(f, 132 + dx, 200 - 34 * j * k, 74 - 5 * j, 18, 21, False, u0=70 * j)
            self.put(f, self.crest, (142, 66), (166 + dx, 120 - 8 * k + b), 22, 1.05)
            self.neck(f, [(160 + dx, 190, 20), (164 + dx, 150, 21), (156 + dx, 112 + b, 19), (136 + dx, 92 + b, 17), (120 + dx, 96 + b, 15)], "shut", 142 - 6 * k, crest=0, fins=False, glow=True)
            for j in (0, 1, 2):
                self.loop(f, 130 + dx + (3 if j == 1 else 0), 200 - 32 * j * k, 76 - 5 * j, 17, 22, True, u0=60 * j + 25 * i)
            self.put(f, self.fan, (212, 92), (70 + dx, 168), -28 + 6 * math.sin(i), 0.7)
            f.a[f.Y > 221] = 0
            if hit or i == 5:
                P.star(f, 36, 150, 30 if hit else 18, (self.sea[1], self.foam[2]))
                P.ring(f, 46, 150, 14, 44, 3, (self.sea[0], self.foam[2]), gap=40, rot=i * 20)
                self.spray(f, 40, 150, 40, 14, i)
            out.append(self.done(f))
        return out

    def row_grab(self):
        """Vòng thân siết: khép dần quanh khoảng trống phía trước."""
        out = []
        for i in range(6):
            k = (0, 0.35, 0.75, 1, 1, 1)[i]
            sq = (0, 0, 0, 0, 0.16, 0.08)[i]
            n = self.mv(self.IDLE, 46, 0, 3, i * 2)
            def extra(f, i=i, k=k, sq=sq):
                if k:
                    for j in (1, 0):
                        self.loop(f, 62, 196 - 40 * j, 46 * (1.25 - 0.25 * k) * (1 - sq), 13, 15, False, u0=50 * j)
            def post(f, i=i, k=k, sq=sq):
                R = 46 * (1.25 - 0.25 * k) * (1 - sq)
                if k:
                    for j in ((0, 1) if k > 0.6 else (0,)):
                        self.loop(f, 62, 196 - 40 * j, R, 13, 15, True, u0=50 * j + 30 * i)
                    self.skin(f, [(150, 206, 17), (124, 196, 17), (106, 180, 16), (62 + R, 158, 14)], u0=80)
                    self.put(f, self.tailfin, (206, 146), (62 - R + 4, 150 - 10 * k), -30 + 12 * math.sin(i * 2), 0.8)
                if i >= 4:
                    for s in (-1, 1):
                        P.crescent(f, 62, 172, 62 + 4 * (i - 4), 90 * (1 - s) - 30, 90 * (1 - s) + 30, 5, [self.sea[0], self.foam[2]], taper=0.6)
                    self.spray(f, 62, 150, 50, 14, i)
                f.a[f.Y > 221] = 0
            out.append(self.go(n, "open" if i in (2, 3) else "shut", 152 + 4 * math.sin(i), dx=20, extra=extra, post=post, tail=[], pre=lambda f, i=i: self.pool(f, 128, 122, i), amp=2, ph=i, fins=False, glow=i > 2))
        return out

    def row_stagger(self):
        up = [(94, 164, 27), (110, 138, 24), (144, 120, 21), (162, 96, 18), (154, 76, 17), (136, 72, 15)]
        dr = [(94, 168, 27), (122, 144, 24), (170, 140, 20), (182, 116, 18), (152, 112, 17), (118, 148, 14)]
        seq = [(self.mix(self.IDLE, up, 0.6), "open", 190, 1.0), (up, "up", 222, 1.0), (self.mix(up, dr, 0.5), "up", 200, 0.96), (self.mix(up, dr, 0.85), "shut", 130, 0.92), (dr, "shut", 148, 0.88), (self.mv(dr, 2, 1, 4, 1), "shut", 152, 0.89)]
        out = []
        for i, (n, k, a, sy) in enumerate(seq):
            def mid(f, q, i=i, k=k):
                x, y = q(*{"open": (60, 100), "shut": (70, 90), "up": (70, 24)}[k])
                if i < 2:
                    P.star(f, x + 4, y + 10, 26 - 6 * i, (self.foam[1], self.foam[2]))
                    P.debris(f, x, y, 9, 50 + 20 * i, 0.9, self.coral, self.dark, 3, 1.4, 3.4)
                else:
                    for j in range(3):                       # sao choáng
                        b = i * 1.4 + j * 2.1
                        P.star(f, x + math.cos(b) * 26, y - 14 + math.sin(b) * 8, 6, (self.coral[2], self.foam[2]))
            out.append(self.go(n, k, a, mid=mid, sy=sy, sx=2 - sy - 0.02, dx=8, amp=3 if i < 3 else 1, ph=i * 1.9, trot=(-30, -50, 10, 40, 52, 48)[i], pre=lambda f, i=i: self.pool(f, 130, 100, i), crest=(1, 1.05, 0.95, 0.86, 0.8, 0.82)[i], finrot=(-30, -40, 0, 20, 30, 28)[i], post=lambda f, i=i: self.spray(f, 150, 120, 90, 12 if i < 3 else 4, i)))
        return out

    def row_get_up(self):
        out = []
        for i, (key, dy, sy) in enumerate((((5, 4), 0, 1.0), ((5, 3), 0, 1.04), ((5, 2), 0, 1.03))):
            f = self.fr()
            dy = 220 - np.nonzero(self.src.get(*key).any(1))[0].max()
            f.world = mat(dy=dy, sy=sy, ox=128, oy=224)
            self.pool(f, 128, 108, i)
            f.draw(self.src.tex(*key), fn=w_wave(2.4, 0.08, i * 1.5, 120, 224))
            f.world = mat()
            self.splash(f, 60 + 60 * i, 217, 26, 14, i, n=6)
            out.append(self.done(f))
        dr = [(94, 168, 27), (122, 144, 24), (170, 140, 20), (182, 116, 18), (152, 112, 17), (118, 148, 14)]
        for i, (k, kd, a) in enumerate(((0.35, "shut", 140), (0.75, "shut", 150), (1.15, "open", 172))):
            n = self.mv(self.mix(dr, self.REAR, k), 4, 0, 4, i * 2)
            out.append(self.go(n, kd, a, sy=0.9 + 0.05 * i, amp=3, ph=i * 2, trot=40 - 24 * i, pre=lambda f, i=i: self.pool(f, 130, 106, i), post=lambda f, i=i: self.spray(f, 120, 120, 100, 14, i), glow=i == 2, finrot=20 - 20 * i))
        return out

    # ---- lột xác
    def hydra(self, f, i, t, k=1.0, dx=0.0, lut=None):
        """Hai cái đầu phụ mọc từ cổ: một sau lưng, một thấp phía trước (vẽ sau cổ chính)."""
        s = 0.72 + 0.06 * math.sin(t)
        back = [(118, 190, 20), (140, 160, 20), (172, 140, 17), (196 + 5 * math.sin(t), 112, 14), (196 + 6 * math.sin(t), 84, 13), (182 + 6 * math.sin(t), 74, 11)]
        b = [(118 + (x - 118) * k, 190 + (y - 190) * k, 4 + (r - 4) * k) for x, y, r in back]
        self.neck(f, self.mv(b, dx), "open" if int(i) % 3 else "shut", 172 + 8 * math.sin(t + 1), 0.6 * k, lut, s=max(0.2, s * k), at=0.4, fins=False, glow=True)

    def front(self, f, i, t, k=1.0, dx=0.0, lut=None):
        s = 0.74
        low = [(116, 204, 18), (98, 200, 20), (92, 180, 19), (116, 164, 16), (134 + 3 * math.sin(t + 2), 148, 14), (116, 138, 13), (90 + 4 * math.sin(t + 2), 152 + 3 * math.cos(t), 11)]
        b = [(112 + (x - 112) * k, 196 + (y - 196) * k, 4 + (r - 4) * k) for x, y, r in low]
        self.neck(f, self.mv(b, dx), "shut" if int(i) % 2 else "open", 168 + 6 * math.sin(t), 0.5 * k, lut, s=max(0.2, s * k), at=0.4, fins=False, glow=True)

    def runes(self, f, i, k):
        for j in range(int(5 * k)):
            P.ring(f, 128, 210 - 5 * j, 112 - 16 * j, 13 - 1.6 * j, 3, (self.sea[0], self.sea[1]), gap=56, rot=i * 50 + j * 36, under=True)

    def row_transform(self):
        """Da nứt, lớp vảy cũ bong ra, nước dâng thành kén."""
        out = []
        for i in range(6):
            k = i / 5
            n = self.mv(self.mix(self.LOW, self.IDLE, 0.3 + 0.5 * k), 18, 0, 5, i * 1.7)
            def mid(f, q, i=i, k=k):
                self.eye(f, "shut", q)
            def post(f, i=i, k=k):
                body = (f.a > 0) & (f.Y < 219)
                w = np.abs(np.sin(f.X * 0.11 + np.sin(f.Y * 0.13 + i) * 1.8 + f.Y * 0.09))
                f.a[body & (w < 0.05 + 0.13 * k) & (noise(f.X // 5, f.Y // 5, 4) < 0.3 + 0.5 * k)] = self.sea[1]
                f.a[body & (w < 0.02 + 0.05 * k) & (noise(f.X // 5, f.Y // 5, 4) < 0.3 + 0.5 * k)] = self.sea[2]
                P.debris(f, 130, 130, int(4 + 10 * k), 60 + 60 * k, 0.9, self.blue, self.dark, i, 1.8, 4.6)
                for j in range(int(1 + 5 * k)):              # vỏ nước cuốn phía trước
                    y = 210 - 26 * j
                    R = np.hypot((f.X - 130) / (92 + 4 * j), (f.Y - y) / 17)
                    m = (R <= 1) & (R >= 0.87) & (f.Y > y) & (((f.X * 0.6 + i * 22 + j * 30) % 60) < 38)
                    f.paint(m, np.where(R > 0.95, self.foam[2], self.sea[1]))
                self.splash(f, 130, 218, 104, 16 + 16 * k, i, n=13)
            out.append(self.go(n, "shut", 140 + 12 * k, mid=mid, post=post, pre=lambda f, i=i, k=k: self.runes(f, i, k), sx=1 + 0.06 * k, sy=1 + 0.04 * k, amp=3 + 3 * k, ph=i * 1.4, crest=1 + 0.1 * k, trot=10 * math.sin(i * 2)))
        return out

    def enr(self, f, i, t, k, wide=1.0):
        self.runes(f, i, 1.0)
        w = 5 * math.sin(t)                                  # đôi vây quạt lớn mọc hai bên
        self.put(f, self.fan, (212, 92), (104, 152), -20 + w, 0.3 + 0.56 * k * wide, self.lit)
        self.put(f, self.fan, (212, 92), (160, 150), 20 - w, 0.3 + 0.52 * k * wide, self.lit, flip=True)

    def row_transform2(self):
        out = []
        for i in range(6):
            k = (0.15, 0.45, 0.8, 1, 1, 1)[i]
            t = i * 1.2
            f = self.fr()
            self.enr(f, i, t, k)
            self.tail(f, self.mix(self.TAIL, self.TAILUP, k), -34 + 34 * k, i > 1, 0.75, self.lit)
            self.hydra(f, i, t, k, lut=self.lit)
            self.base(f, 0, 0, 1 + 0.07 * k, 1 + 0.03 * k, t, 3, self.lit)
            n = self.mv(self.B, 6) + self.mv(self.mix(self.IDLE, self.REAR, 0.6 * k), 12, 2, 4, t)
            q = self.neck(f, n, "open" if i in (2, 3, 4) else "shut", (150, 166, 176, 180, 176, 164)[i], 1.1, self.lit, glow=True)
            if i in (2, 3):
                x, y = self.mouth("open", q)
                for j in range(3):
                    P.crescent(f, x + 12, y - 8, 28 + 12 * j + 5 * (i % 2), 150, 214, 5 - j, [self.sea[0], self.sea[1], self.sea[2]], taper=0.5)
            self.front(f, i, t, k, lut=self.lit)
            if i < 3:
                P.debris(f, 130, 130, 16, 120, 1.1, self.blue, self.dark, i, 2, 5.5)
            f.a[f.Y > 221] = 0
            self.splash(f, 128, 218, 112, 34 - 4 * i, i, n=13)
            self.spray(f, 128, 110, 122, 24, i)
            out.append(self.done(f))
        return out

    def row_enraged(self):
        out = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            f = self.fr()
            self.enr(f, i, t, 1.0 + 0.04 * math.sin(t))
            self.tail(f, self.mv(self.TAILUP, 0, 0, 8, t), 8 * math.sin(t + 1), True, 0.75, self.lit)
            self.hydra(f, i, t, 1, lut=self.lit)
            self.base(f, 0, 0, 1.07, 1.03 + 0.02 * math.sin(t), t, 3, self.lit)
            n = self.mv(self.B, 6) + self.mv(self.mix(self.IDLE, self.REAR, 0.5 + 0.2 * math.sin(t)), 12, 2, 6, t)
            self.neck(f, n, "open" if i in (1, 2, 4) else "shut", 166 + 7 * math.sin(t), 1.1, self.lit, glow=True)
            self.front(f, i, t, 1, lut=self.lit)
            f.a[f.Y > 221] = 0
            self.splash(f, 128, 218, 110, 12 + 5 * math.sin(t * 2), i, n=13)
            self.spray(f, 128, 120, 118, 16, i)
            out.append(self.done(f))
        return out
