"""Khung rối khớp mềm cho Gác Cổng và thú: lấy khung vẽ tay của sheet cũ, gắn chốt (đầu, chân, đuôi, vũ khí...),
xoay/dời chốt rồi kéo cả vùng quanh chốt theo (biến dạng cứng MLS, lấy điểm gần nhất nên viền vẫn cứng). Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np
from PIL import Image

import battle2_foe_fx as X
import battle2_foe_paint as P
from battle2_foe_core import BUNDLE, Source, despeck, mat, mul, w_bend
from battle2_foe_monsters import DUST, STARS, TAU, Monster

HEAD = ("head", "horn", "ant", "ear", "crest", "snout", "tusk", "mane", "neck")
TAIL = ("tail", "tm", "tt")
WEAP = ("hl", "w")
WING = ("wing",)


def mls(src, dst, power=1.35):
    """Ánh xạ ngược: điểm đích -> điểm nguồn, theo các chốt nguồn/đích."""
    p = np.array([complex(*d) for d in dst])
    q = np.array([complex(*s) for s in src])

    def fn(x, y):
        v = x + 1j * y
        w = [1.0 / (np.abs(v - a) ** 2 + 1.0) ** power for a in p]
        W = sum(w)
        ps = sum(wi * a for wi, a in zip(w, p)) / W
        qs = sum(wi * a for wi, a in zip(w, q)) / W
        R = sum(wi * np.conj(a - ps) * (b - qs) for wi, a, b in zip(w, p, q))
        R = R / np.maximum(np.abs(R), 1e-9)
        o = qs + (v - ps) * R
        return o.real, o.imag

    return fn


def K(_row, _col, **kw):
    """Khung cũ (hàng, cột) kèm biến dạng."""
    return dict(key=(_row, _col), **kw)


class Soft(Monster):
    kind = "gatekeepers"
    h: dict = {}
    bad: tuple = ()
    face = 160.0                                             # mốc y bàn chân
    gait = "trot"
    crumb = 6                                                # mảnh rời nhỏ hơn số điểm này thì bỏ
    stride = 1.0                                             # hệ số bước: loài nào chân mảnh thì bước ngắn để chân không cong
    foot = 160

    def __init__(self):
        rel = f"units/{self.kind}/{self.uid}-battle.png"
        a = np.array(Image.open(BUNDLE / rel).convert("RGBA"))
        a = a[a[..., 3] > 0][:, :3]
        u, n = np.unique(a, axis=0, return_counts=True)
        bad = [tuple(int(v) for v in c) for c, k in zip(u, n) if c[1] < 0.5 * min(c[0], c[2]) and abs(int(c[0]) - int(c[2])) < 90 and max(c) > 90 and k < 0.004 * len(a)]
        self.src = Source(rel, 192, bad=bad + list(self.bad), accents=[tuple(c) for c in [*self.fx, *(self.fx2 or []), *DUST, *STARS]], keep_share=0.03)
        p = self.pal = self.src.pal
        N = p.near
        self.c = [N(q) for q in self.fx]
        self.c2 = [N(q) for q in (self.fx2 or self.fx)]
        self.d = [N(q) for q in DUST]
        self.s = [N(q) for q in STARS]
        self.make_hot()
        self.dark = N((16, 12, 24))

    def make_hot(self):
        """Bảng đổi màu khi nổi giận: mảng sáng ngả sang màu chiêu, mảng tối giữ nguyên."""
        p = self.pal
        lum = lambda c: 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
        hot = np.arange(256).astype(np.uint8)
        a = self.src.get(0, 0)
        v = a[a > 0]
        ls = np.sort(np.array([lum(p.rgb[j]) for j in v]))
        q = lambda f: ls[int(f * (len(ls) - 1))]
        lo, mi, hi = max(58, q(0.62)), max(80, q(0.80)), max(110, q(0.94))
        mix = lambda a, b, t: tuple(int(x * (1 - t) + y * t) for x, y in zip(a, b))
        for j in range(1, self.src.n_base):
            c = p.rgb[j]
            L = lum(c)
            if L >= hi:
                hot[j] = self.c[3]
            elif L >= mi:
                hot[j] = p.near(mix(c, self.fx[2], 0.72))
            elif L >= lo:
                hot[j] = p.near(mix(c, self.fx[1], 0.62))
        self.hot = hot

    # ---- dáng
    def joints(self, j):
        """{chốt: (dx, dy)} từ góc khớp: head, tail, weap, wing (độ), crouch (px), cùng chốt rời trong h."""
        H = self.h
        mv = {}

        def rot(names, piv, deg):
            a = math.radians(deg)
            for n, (x, y) in H.items():
                if n.startswith(names) and n not in ("wing2",) and n != piv[2]:
                    dx, dy = x - piv[0], y - piv[1]
                    ox, oy = mv.get(n, (0, 0))
                    mv[n] = (ox + dx * math.cos(a) - dy * math.sin(a) - dx, oy + dx * math.sin(a) + dy * math.cos(a) - dy)

        pick = lambda *ns: next(((*H[n], n) for n in ns if n in H), (96, 100, ""))
        if j.get("head"):
            rot(HEAD, pick("chest", "neck", "body", "shell"), j["head"])
        if j.get("tail"):
            rot(TAIL, pick("hip", "coil", "back", "body"), j["tail"])
        if j.get("weap"):
            rot(WEAP, pick("chest", "neck"), j["weap"])
        if j.get("wing"):
            rot(WING, pick("back", "chest"), j["wing"])
        c = j.get("crouch", 0)
        if c:
            for n in H:
                if not n.startswith(("f", "b", "l")) or n in ("body", "belly", "back"):
                    k = 0.45 if n.startswith("k") else 1.0
                    ox, oy = mv.get(n, (0, 0))
                    mv[n] = (ox, oy + c * k)
        for n, (x, y) in (j.get("h") or {}).items():
            if n in H:
                ox, oy = mv.get(n, (0, 0))
                mv[n] = (ox + x, oy + y)
        return mv

    def raw(self, pose, dx=0.0, dy=0.0, k=1.0):
        """Dựng dáng; nếu chân lún quá mốc hoặc đầu chạm mép trên thì dời cả thân cho vừa ô."""
        a = self.pose_at(pose, dx, dy, k)
        lim = min(self.face + 10, max(self.face, *(np.nonzero(self.src.get(*q))[0].max() for q in ((0, 0), pose.get("key", (0, 0))))) + 3)
        for _ in range(5):
            ys = np.nonzero(a)[0] - (a.shape[0] - 192) // 2
            if ys.max() > lim:
                dy -= ys.max() - lim
            elif ys.min() < 2 and ys.max() < lim - 1:
                dy += min(6, lim - ys.max())
            elif ys.min() < 0:
                k *= 0.95
            else:
                break
            a = self.pose_at(pose, dx, dy, k)
        return a

    def pose_at(self, pose, dx, dy, k):
        f = self.fr()
        key = pose.get("key", (0, 0))
        ft = self.face
        px, py = pose.get("o", (96, ft))
        m = mul(mat(dx=dx + pose.get("dx", 0), dy=dy + pose.get("dy", 0)), mat(pose.get("r", 0), sx=k * pose.get("sx", 1), sy=k * pose.get("sy", 1), ox=px, oy=py))
        if pose.get("kx"):
            m = mul(m, mat(kx=pose["kx"], ox=px, oy=py))
        if pose.get("bend"):
            f.warps = [w_bend(pose["bend"], ft + dy + pose.get("dy", 0), 120, 96 + dx)]
        fn = None
        if key == (0, 0):
            mv = self.joints(pose)
            if mv:
                src = list(self.h.values())
                fn = mls(src, [(x + mv.get(n, (0, 0))[0], y + mv.get(n, (0, 0))[1]) for n, (x, y) in self.h.items()])
        w = pose.get("wave")
        if w:
            g = fn
            amp, kk, ph = w

            def fn(x, y, g=g):
                if g:
                    x, y = g(x, y)
                t = np.clip((ft - 12 - y) / 80, 0, 1)
                return x + amp * t * np.sin(y * kk + ph), y + amp * 0.6 * t * np.sin(x * kk + ph * 1.3)
        f.draw(self.src.tex(*key), m, fn=fn)
        return despeck(f.a, self.crumb)

    def mon(self, pose, **kw):
        return super().mon({**pose}, **kw)

    # ---- bước đi
    def feet_names(self):
        return [n for n in ("fl", "fr", "bl", "br", "l0", "l1", "l2", "l3", "t1t", "t2", "t3", "t4", "t5") if n in self.h]

    def p_move(self):
        out = []
        G = self.gait
        four = "br" in self.h
        for i in range(6):
            t = TAU * i / 6
            amp, lift, bob = {"trot": (19, 17, 3.5), "gallop": (26, 18, 8), "hop": (20, 18, 16), "stalk": (16, 14, 2), "heavy": (16, 13, 3), "step": (19, 15, 4), "swag": (15, 12, 3)}.get(G, (10, 8, 2))
            amp, lift = amp * self.stride, lift * self.stride
            h = {}
            ph = {"fl": 0, "fr": math.pi, "bl": math.pi, "br": 0}
            if G in ("gallop", "hop"):
                ph = {"fl": 0, "fr": 0.6, "bl": math.pi - 0.4, "br": math.pi + 0.3}
            for n in self.feet_names():
                a = t + ph.get(n, self.feet_names().index(n) * 2.1)
                h[n] = (amp * math.cos(a), -lift * max(0.0, math.sin(a)))
            for n, f in (("kl", "fl"), ("kr", "fr")):
                if n in self.h and f in h:
                    h[n] = (h[f][0] * 0.55 - 2 * max(0, math.sin(t + ph.get(f, 0))), h[f][1] * 0.6)
            up = -bob * abs(math.sin(t)) if G != "hop" else -bob * max(0.0, math.sin(t))
            q = dict(h=h, head=5 * math.sin(t + 0.6) + (4 if four else 0), tail=11 * math.sin(t + 1), weap=5 + 5 * math.sin(t), wing=9 * math.sin(t), crouch=1 - up * 0.2, dy=up, bend=-2.5 + 1.5 * math.cos(t), r=(3 * math.cos(t) if G in ("gallop", "hop") else 0))
            out.append(q)
        return out

    def fx_move(self, f, b, i):
        if i % 3 == 0 and not self.air:
            X.dust(f, b.x1 - 30, 24, 7, self.face, self.d, i, 6)

    # ---- lao: kiểu riêng
    lunge = "charge"
    d_lunge = [0] * 6

    def p_lunge(self):
        L = self.lunge
        if L == "pounce":
            return [K(1, 1, dx=8, sy=0.95), K(1, 1, dx=12, sy=0.86, sx=1.06), K(1, 3, dx=8, dy=-20, r=13, o=(96, 100)), K(1, 3, dx=-6, dy=-6, r=-13, o=(96, 100)), K(1, 2, dx=-8, bend=-5), K(1, 4, dx=-2, bend=2)]
        if L == "dive":
            return [K(1, 1, dx=8, bend=6), K(1, 2, dx=12, dy=-10, r=10, o=(96, 100)), K(1, 2, dx=6, dy=-14, r=-8, o=(96, 100)), K(1, 3, dx=-6, r=-20, dy=4, o=(96, 100)), K(1, 3, dx=-8, dy=8, r=-10, o=(96, 100)), K(1, 4, bend=3)]
        if L == "slide":
            return [K(1, 1, dx=10, bend=4), K(1, 1, dx=14, sy=0.9), K(1, 2, dx=6, sy=0.92, sx=1.05, bend=-5), K(1, 3, dx=-4, sy=0.95, sx=1.05, bend=-4), K(1, 3, dx=-2, kx=-0.06), K(1, 4, dx=2, bend=3)]
        if L == "stomp":
            return [K(1, 1, dx=8), K(2, 2, dx=10, r=5, o=(130, 160)), K(1, 2, dx=2, dy=-8, bend=3), K(1, 3, dx=-2, bend=-6), K(1, 4, dx=-6, sy=0.94, bend=-6), K(1, 5, bend=-2)]
        if L == "spin":
            return [K(1, 1, dx=8, sy=0.93), K(3, 2, dx=8, sy=0.95), K(3, 3, dx=2, dy=-6, r=70, o=(96, 125)), K(3, 3, dx=-6, dy=-8, r=180, o=(96, 125)), K(3, 3, dx=-8, dy=-6, r=285, o=(96, 125)), K(1, 4, bend=-3)]
        if L == "lash":
            return [K(1, 0, dx=8, bend=5), K(1, 1, dx=10, bend=9), K(1, 2, dx=4, bend=2), K(1, 3, dx=-2, sx=1.05, bend=-5), K(1, 3, dx=-4, kx=-0.08, sy=0.97), K(1, 4, bend=-2)]
        return [K(1, 1, dx=10, bend=3), K(1, 1, dx=15, sy=0.92, bend=-4), K(1, 2, dx=4, bend=-5, r=-2), K(1, 3, dx=-6, sx=1.04, dy=4, r=-5, o=(96, 120)), K(1, 4, dx=-8, bend=-7), K(1, 5, dx=-2, bend=-2)]

    def pre_lunge(self, f, b, i):
        if i in (2, 3):
            X.speed(f, b.cx + 10, min(188, b.x1 + 30), b.y0 + 16, b.y1 - 8, self.c, i, 7)

    def fx_lunge(self, f, b, i):
        if i in (1, 4) and not self.air:
            X.dust(f, b.cx + 16, 44, 10, self.face, self.d, i, 9)
        if i in (3, 4):
            self.hit(f, b, i)

    def arc(self, f, x, y, r, *a):
        """Vệt chém, dời vào trong để không bị mép trái ô cắt."""
        X.slash(f, max(x, r + 5), y, r, *a)

    def hit(self, f, b, i):
        X.impact(f, max(12, b.lx - 2), b.ly, 18 - 6 * (i - 3), self.c)

    # ---- chiêu
    def p_special(self):
        return [dict(head=8, crouch=5, tail=-6, bend=2), K(2, 1, bend=3, dx=4), K(2, 2, bend=4, dx=5, sy=1.02), K(1, 2, bend=-5, dx=2), K(1, 2, bend=-8, dx=-1, sx=1.03), K(1, 4, bend=-2, dx=2)]

    def p_special_b(self):
        return [K(1, 1, bend=-3), K(3, 1, bend=-5, sy=0.97), K(2, 2, bend=5, dy=-4), K(2, 3, bend=-5, dx=-2), K(1, 1, bend=-8, sy=0.95), K(1, 5, bend=3)]

    def p_guard(self):
        return [dict(head=6, crouch=5, tail=8, weap=9), K(1, 1, dx=4, bend=4), K(3, 1, dx=4, bend=3), K(3, 1, dx=10, bend=7, sy=0.96), K(2, 5, dx=6, sy=0.95, bend=4), K(1, 1, dx=4, bend=1, sy=0.97)]

    def p_stagger(self):
        return [K(2, 1, r=4, o=(130, 160)), K(2, 2, r=10, dy=-2, o=(140, 160)), K(2, 3, bend=-6), K(3, 2, bend=-4, kx=0.05), K(3, 2, bend=5, kx=-0.05, sy=0.97), K(2, 4, bend=-3)]

    def row_stagger(self):
        def post(f, b, i):
            if i == 0:
                X.impact(f, b.lx + 10, b.cy - 6, 20, self.s)
            if i in (0, 1):
                P.debris(f, b.cx - 10, b.cy, 9, 46 + 14 * i, 0.9, self.s, self.dark, 3, 1, 2.6)
                X.dust(f, b.cx + 20, 44, 9, self.face, self.d, i, 8)
            if i >= 2:
                X.dizzy(f, *self.dizzy_at(b), self.s, i, 3 if i < 5 else 2)
        return self.row(self.p_stagger(), dxs=[0, 4, 4, 2, 2, 0], post=post)

    def dizzy_at(self, b):
        w = (b.x1 - b.x0) * (0.42 if "br" in self.h or "coil" in self.h else 0.6)
        ys, xs = np.nonzero(b.a[:, int(b.x0 + b.pad):int(b.x0 + b.pad + w)])
        top = ys.min() - b.pad
        return b.x0 + xs[ys < ys.min() + 14].mean(), max(9, top - 2)

    def p_taunt(self):
        lift = {"fl": (9, -15), "kl": (5, -9)}
        return [dict(head=8, crouch=5, tail=-12, weap=5), K(2, 1, bend=2), K(2, 1, bend=6, kx=0.04, sy=1.02), dict(head=-15, weap=17, tail=14, wing=14, crouch=-3, bend=3, h=lift), dict(head=11, weap=11, tail=-14, wing=-10, crouch=7, bend=-4, h={"fl": (-9, 0)}), dict(head=-7, weap=8, tail=8, crouch=1, bend=2)]

    def fx_taunt(self, f, b, i):
        if i in (1, 2, 3, 4):
            X.waves(f, b.lx + 14, min(b.ly, b.cy), 190, 2 + (i > 1), 16, 11, self.c, i, 30)
        if i == 3 and not self.air:
            X.dust(f, b.x0 + 30, 26, 7, self.face, self.d, i, 6)

    def p_enraged(self):
        out = []
        for i in range(6):
            s, c = math.sin(TAU * i / 6), math.cos(TAU * i / 6)
            out.append(dict(head=-5 + 7 * s, tail=10 * c, weap=8 + 5 * c, wing=-8 + 9 * s, crouch=3 * c, bend=-3 + 2.5 * s, h={"fl": (-4, 0), "fr": (3, 0), "br": (4, 0)}))
        return out

    def row_enraged(self):
        b0 = self.src.get(0, 0)
        ys, xs = np.nonzero(b0)
        k = min(1.12, (self.face - 14) / (self.face - ys.min()), 172 / (xs.max() - xs.min()))
        def pre(f, b, i):
            X.rings(f, b.cx, self.face + 2, min(90, (b.x1 - b.x0) * 0.56), 11, self.c, i, 2, under=True)
            self.pre_rage(f, b, i)
        def post(f, b, i):
            X.sparks(f, b.cx, b.y1, (b.x1 - b.x0) * 0.55, (b.y1 - b.y0) + 6, 12, self.c, i, up=True)
            self.fx_rage(f, b, i)
        return self.row(self.p_enraged(), k=k, lut=self.hot, glow=16, pre=pre, post=post)

    def pre_rage(self, f, b, i):
        pass
