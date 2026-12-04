"""17 quái thường: dựng lại từ chính bộ khung 3D của sheet cũ (cùng máy quay, cùng cỡ) với 48 dáng mới, rồi ép về bảng màu cũ. Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import numpy as np

import anims
import battle2_foe_fx as X
import battle2_foe_paint as P
import build_units as B
from battle2_foe_core import POSE_ROWS_FOE, Source, Unit, despeck, dilate

TAU = 2 * math.pi
LEGS, ARMS, mix = anims.LEGS, anims.ARMS, anims.mix
DUST = [(98, 88, 78), (150, 138, 120), (196, 184, 160)]
STARS = [(150, 110, 30), (236, 190, 70), (255, 226, 140), (255, 250, 226)]


class Box:
    def __init__(self, a, pad):
        self.a, self.pad = a, pad
        ys, xs = np.nonzero(a)
        self.x0, self.x1, self.y0, self.y1 = xs.min() - pad, xs.max() - pad, ys.min() - pad, ys.max() - pad
        self.cx, self.cy = (self.x0 + self.x1) / 2, (self.y0 + self.y1) / 2
        band = ys < ys.min() + max(6, (ys.max() - ys.min()) * 0.22)
        self.hx, self.hy = xs[band].mean() - pad, ys[band].mean() - pad    # đỉnh đầu
        left = xs < xs.min() + 5
        self.lx, self.ly = xs[left].mean() - pad, ys[left].mean() - pad    # mép trước (trái)


class Monster(Unit):
    cell = 192
    foot = 160
    rows = POSE_ROWS_FOE
    fx = [(40, 40, 60), (90, 90, 140), (160, 160, 210), (240, 240, 255)]
    fx2 = None
    air = 0                                                  # quái bay lơ lửng thì không có bụi chân

    def __init__(self):
        self.u = B.UNITS_BY_ID[self.uid]
        rows, _ = B.battle_rows(self.u)
        fr = [(p, None, B.YAW_FRONT) for row in rows for p in row]
        self.sc, self.cx, self.by = B.fit(self.u, fr, 192, 1.0, B.BASE[192], 20.0, idle_safe=0.80)
        self.src = Source(f"units/monsters/{self.uid}-battle.png", 192, accents=[tuple(c) for c in [*self.fx, *(self.fx2 or []), *DUST, *STARS]])
        p = self.pal = self.src.pal
        self.c = [p.near(q) for q in self.fx]
        self.c2 = [p.near(q) for q in (self.fx2 or self.fx)]
        self.d = [p.near(q) for q in DUST]
        self.s = [p.near(q) for q in STARS]
        self.st = self.u.get("style")
        lum = [0.3 * r + 0.59 * g + 0.11 * b for r, g, b in p.rgb]
        base = list(range(1, self.src.n_base))
        hot = np.arange(256).astype(np.uint8)
        cut = sorted(lum[j] for j in base)
        for j in base:
            if lum[j] > cut[int(len(cut) * 0.80)]:
                hot[j] = self.c[3]
            elif lum[j] > cut[int(len(cut) * 0.55)]:
                hot[j] = self.c[2]
            elif lum[j] > cut[int(len(cut) * 0.30)]:
                hot[j] = p.near(tuple((a + b) // 2 for a, b in zip(p.rgb[j], self.fx[1])))
        self.hot = hot
        self.dark = p.near((16, 12, 24))

    # ---- một khung
    def raw(self, pose, dx=0.0, dy=0.0, k=1.0):
        f = self.fr()
        n, pd = f.a.shape[0], f.PAD
        cam = B.Camera(self.cx + pd + dx, self.by + pd + dy, B.YAW_FRONT, pitch=20.0, scale=self.sc * k)
        im = B._frame(self.u, {**pose, "fx": []}, None, cam, n)
        rgba = np.array(im)
        rgba[rgba[..., 3] < 128] = 0
        return self.pal_body(rgba)

    def pal_body(self, rgba):
        a = np.zeros(rgba.shape[:2], np.uint8)
        m = rgba[..., 3] > 0
        if not m.any():
            return a
        q = rgba[m][:, :3].astype(int)
        base = np.array(self.pal.rgb[1:self.src.n_base], int)
        a[m] = 1 + np.argmin(((q[:, None] - base[None]) ** 2 * [3, 4, 2]).sum(2), 1)
        return a

    def mon(self, pose, dx=0.0, dy=0.0, k=1.0, pre=None, post=None, lut=None, ghost=(), glow=0, i=0):
        f = self.fr()
        body = self.raw(pose, dx, dy, k)
        if lut is not None:
            body = lut[body]
        b = Box(body, f.PAD)
        if pre:
            pre(f, b)
        for j, g in enumerate(ghost):                        # bóng mờ kéo sau: lưới điểm thưa
            s = np.roll(body, int(g), 1)
            m = (s > 0) & ((f.X.astype(int) + f.Y.astype(int) * 2) % (3 + j) == 0)
            f.paint(m, self.c[1])
        if glow:
            t = self.fr()
            t.a = body.copy()
            X.glow(t, (self.c[3], self.c[2], self.c[1]), glow, i)
            t.a[body > 0] = 0
            f.put(t.a)
        ring = dilate(body > 0) & (body == 0) & (f.a > 0)
        f.a[ring] = self.dark
        f.put(body)
        if post:
            post(f, b)
        return self.done(f)

    def done(self, f):
        f.fit()
        self.cut = getattr(self, "cut", 0) + f.lost()
        return despeck(f.crop(), 3)

    def row(self, poses, dxs=None, dys=None, pre=None, post=None, ghosts=None, **kw):
        out = []
        for i, p in enumerate(poses):
            p = dict(p)
            p.setdefault("phase", TAU * i / 6)
            out.append(self.mon(p, dx=(dxs or [0] * 6)[i], dy=(dys or [0] * 6)[i],
                                pre=(lambda f, b, i=i: pre(f, b, i)) if pre else None,
                                post=(lambda f, b, i=i: post(f, b, i)) if post else None,
                                ghost=(ghosts or [()] * 6)[i], i=i, **kw))
        return out

    # ---- hàng dùng chung
    def feet(self, f, b, i, w=34, h=9):
        if not self.air:
            X.dust(f, b.cx, w, h, min(self.foot + 2, b.y1), self.d, i, 8)

    def row_stagger(self):
        def post(f, b, i):
            if i == 0:
                X.impact(f, b.lx + 8, b.cy, 18, self.s)
            if i in (0, 1):
                P.debris(f, b.cx, b.cy, 8, 40 + 12 * i, 0.9, self.s, self.dark, 3, 1, 2.4)
                self.feet(f, b, i, 30, 8)
            if i >= 2:
                X.dizzy(f, b.hx, max(10, b.y0 - 2), self.s, i, 3 if i < 5 else 2)
        return self.row(self.p_stagger(), dxs=[3, 9, 12, 10, 7, 3], post=post)

    def row_enraged(self):
        def pre(f, b, i):
            X.rings(f, b.cx, min(self.foot + 4, b.y1) if not self.air else self.foot + 2, 52, 9, self.c, i, 2, under=True)
        def post(f, b, i):
            X.sparks(f, b.cx, b.y1, (b.x1 - b.x0) * 0.6 + 10, (b.y1 - b.y0) + 14, 10, self.c, i, up=True)
            self.fx_rage(f, b, i)
        return self.row(self.p_enraged(), k=1.13, lut=self.hot, glow=17, pre=pre, post=post)

    def fx_rage(self, f, b, i):
        pass

    def row_move(self):
        return self.row(self.p_move(), dxs=[0] * 6, post=lambda f, b, i: self.fx_move(f, b, i))

    def fx_move(self, f, b, i):
        if i % 3 == 0:
            self.feet(f, b, i, 22, 6)

    def row_lunge(self):
        return self.row(self.p_lunge(), dxs=self.d_lunge, dys=getattr(self, "y_lunge", None), pre=self.pre_lunge, post=self.fx_lunge, ghosts=[(), (), (14,), (18, 34), (), ()])

    d_lunge = [8, 12, 0, -14, -12, 0]

    def pre_lunge(self, f, b, i):
        if i in (2, 3):
            X.speed(f, b.cx + 6, b.x1 + 46, b.y0 + 10, b.y1 - 8, self.c, i, 6)

    def fx_lunge(self, f, b, i):
        if i == 1:
            self.feet(f, b, i, 30, 8)
        if i in (3, 4):
            X.impact(f, b.lx - 2, b.ly, 16 if i == 3 else 10, self.c)

    def row_special(self):
        return self.row(self.p_special(), dxs=getattr(self, "d_special", None), pre=self.pre_special, post=self.fx_special)

    def pre_special(self, f, b, i):
        pass

    def row_special_b(self):
        return self.row(self.p_special_b(), dxs=getattr(self, "d_special_b", None), dys=getattr(self, "y_special_b", None), pre=self.pre_special_b, post=self.fx_special_b)

    def pre_special_b(self, f, b, i):
        pass

    def row_guard(self):
        def post(f, b, i):
            k = (0.5, 0.9, 1, 1, 1, 0.8)[i]
            X.dome(f, b.lx + 26, b.cy, 34, (b.y1 - b.y0) * 0.52, self.c, i, k)
            if i == 3:
                X.impact(f, b.lx - 6, b.cy - 4, 20, self.s)
                X.sparks(f, b.lx, b.cy, 18, 24, 8, self.s, i)
        return self.row(self.p_guard(), dxs=[0, 2, 3, 9, 6, 3], post=post)

    def row_taunt(self):
        return self.row(self.p_taunt(), post=self.fx_taunt)

    def fx_taunt(self, f, b, i):
        if i in (1, 2, 3, 4):
            X.waves(f, b.hx - 4, b.hy + 6, 200, 1 + (i > 1) + (i == 3), 22, 11, self.c, i)
        X.sparks(f, b.cx, b.y0 + 10, 30, 12, 4, self.c, i)


# ------------------------------------------------------------------ dáng người

class Human(Monster):
    arm = "ready"

    def A(self, k):
        a = anims._arms(self.st, k)
        if k == "raise" and self.st in ("caster", "polearm"):   # gậy/giáo dài: giơ chéo để không cụt đầu
            a.update(rs_p=118, w_p=142)
        if k == "raise" and self.uid == "yeti_brute":
            a.update(rs_p=146, ls_p=146, rs_r=30, ls_r=30)
        return a

    def run(self, i, **kw):
        return mix(anims.humanoid_walk(self.st, i, run=True), **kw)

    def p_move(self):
        return [self.run(i, lean=12, lift=0.03 * abs(math.sin(TAU * i / 6))) for i in range(6)]

    def p_lunge(self):
        A = self.A
        return [mix(LEGS["crouch"], A("windup")), mix(LEGS["crouch"], A("windup"), twist=-40, lean=26), mix(LEGS["dash"], A("strike"), lift=0.10, root_z=0.10, lean=26, wind=1),
                mix(LEGS["reach"], A("strike"), wind=1, lift=0.04), mix(LEGS["reach"], A("follow"), wind=0.8), mix(LEGS["land"], A("ready"))]

    def p_special(self):
        A = self.A
        return [mix(LEGS["wide"], A("windup")), mix(LEGS["wide"], A("raise"), lean=-8), mix(LEGS["wide"], A("raise"), lean=-14, lift=0.03), mix(LEGS["lunge"], A("release"), wind=0.9), mix(LEGS["lunge"], A("release"), lean=20, twist=10), mix(LEGS["wide"], A("ready"), lean=10)]

    def p_special_b(self):
        A = self.A
        return [mix(LEGS["crouch"], A("windup"), twist=-60), mix(LEGS["wide"], A("strike"), twist=-10, wind=0.8), mix(LEGS["wide"], A("strike"), twist=70, wind=1, lift=0.04), mix(LEGS["wide"], A("strike"), twist=160, wind=1, lift=0.06), mix(LEGS["wide"], A("follow"), twist=240, wind=1), mix(LEGS["crouch"], A("follow"), twist=30)]

    def p_guard(self):
        A = self.A
        G = lambda **k: mix(LEGS["crouch"], A("guard"), lk=48, rk=44, lh_p=26, rh_p=10, **k)
        return [mix(LEGS["wide"], A("guard"), lean=4), G(lean=10), G(lean=14, head_p=8), G(lean=-2, root_z=-0.06, twist=-12, head_p=-8), G(lean=8, root_z=-0.04), G(lean=12, twist=8)]

    def p_stagger(self):
        A = self.A
        return [mix(LEGS["flinch"], A("ready"), rs_p=-10, ls_p=40), mix(LEGS["knock"], _drop(self.st), tilt=14, rs_p=60, ls_p=80, ls_r=50, rs_r=50), mix(LEGS["stagger"], _drop(self.st), tilt=-12), mix(LEGS["stagger"], _drop(self.st), tilt=10, head_p=34, lean=30), mix(LEGS["kneel"], _drop(self.st), head_p=20, lean=14), mix(LEGS["stagger"], A("ready"), lean=8)]

    def p_taunt(self):
        A = self.A
        return [mix(LEGS["wide"], A("ready")), mix(LEGS["wide"], A("raise"), lean=-6, head_p=-12), mix(LEGS["wide"], A("raise"), lean=-12, head_p=-22, twist=12), mix(LEGS["wide"], A("raise"), lean=-10, head_p=-18, twist=-12), mix(LEGS["wide"], A("ready"), rs_p=70, ls_p=70, lean=6, twist=-20), mix(LEGS["wide"], A("ready"), lean=14, twist=14)]

    def p_enraged(self):
        out = []
        for i in range(6):
            s, c = math.sin(TAU * i / 6), math.cos(TAU * i / 6)
            arms = {"blade": dict(rs_p=118, rs_r=30, re=16, w_p=150, ls_p=30, ls_r=34, le=40)}.get(self.st) or self.A("windup" if self.st in ("dual", "heavy") else "ready")
            out.append(mix(LEGS["wide"], arms, lean=14 + 5 * s, lk=40 + 8 * c, rk=34 - 8 * c, head_p=-6 + 5 * c, twist=-14 + 12 * c, rs_r=22 + 6 * s, ls_r=34 - 6 * s, lift=0.01 * (1 + s), wind=0.9))
        return out


def _drop(st):
    return anims._drop(st)


class BriarGoblin(Human):
    uid = "briar_goblin"
    fx = [(28, 62, 24), (64, 128, 40), (140, 200, 72), (226, 246, 170)]
    y_lunge = [0, 4, -26, -16, 0, 0]

    def p_move(self):
        return [self.run(i, lean=22, lift=0.16 * abs(math.sin(TAU * i / 6)), rs_p=120 + 20 * math.sin(i), re=20) for i in range(6)]

    def p_lunge(self):                                       # nhảy chồm, đâm hai dao
        A = self.A
        return [mix(LEGS["crouch"], A("windup"), lean=34), mix(LEGS["crouch"], A("raise"), lean=10), mix(LEGS["dash"], A("raise"), lift=0.3, lean=10), mix(LEGS["dash"], A("release"), lift=0.2, lean=34, rs_p=70, ls_p=70), mix(LEGS["crouch"], A("follow"), lean=40), mix(LEGS["crouch"], A("ready"))]

    def fx_lunge(self, f, b, i):
        if i == 3:
            for s in (0, 14):
                X.slash(f, b.lx + 14, b.cy + s - 8, 34, 120, 230, 9, self.c)
        if i == 4:
            X.impact(f, b.lx, b.y1 - 22, 16, self.c)
            self.feet(f, b, i, 34, 10)

    def fx_special(self, f, b, i):                           # gieo dây gai
        if i in (1, 2):
            X.sparks(f, b.hx, b.y0, 16, 10, 6, self.c, i)
        if i >= 3:
            X.vines(f, (62, 158), 4, (40, 74, 56)[i - 3], self.c, i, -165, -60, 3.4, self.c)
            X.wall(f, 12, 96, (18, 34, 24)[i - 3], self.foot, self.c, 7, 2)
            self.feet(f, b, i, 50, 8)

    def fx_special_b(self, f, b, i):                         # lốc dao
        if 1 <= i <= 4:
            X.slash(f, b.cx, b.cy + 6, 50, 60 * i, 60 * i + 170, 10, self.c, 0.45)
            X.slash(f, b.cx, b.cy - 10, 42, 60 * i + 180, 60 * i + 320, 8, self.c, 0.45)
            X.orbit(f, b.cx, b.cy, 60, 24, 6, 6, self.c, i, 0.8, "leaf")


class HighwayBandit(Human):
    uid = "highway_bandit"
    fx = [(52, 48, 56), (110, 104, 112), (190, 186, 190), (246, 244, 240)]

    def p_move(self):
        return [self.run(i, lean=34, head_p=-20) for i in range(6)]

    def p_lunge(self):                                       # trượt thấp, rạch chéo
        A = self.A
        return [mix(LEGS["crouch"], A("ready"), lean=30), mix(LEGS["crouch"], A("windup"), lean=36, twist=-50), mix(LEGS["reach"], A("windup"), lean=46, root_z=0.1, wind=1), mix(LEGS["reach"], A("strike"), lean=40, twist=40, wind=1), mix(LEGS["reach"], A("follow"), lean=30, twist=60, wind=0.8), mix(LEGS["land"], A("ready"))]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.slash(f, b.lx + 26, b.cy, 46, 110 + 20 * (i - 3), 260, 12 - 5 * (i - 3), self.c)
        if i in (2, 3):
            self.feet(f, b, i, 46, 10)

    def fx_special(self, f, b, i):                           # phi dao hình quạt
        if i >= 3:
            for j in range(5):
                X.bolts(f, (b.lx + 10, b.cy - 14), (10, b.cy - 46 + 26 * j), 2, 4.5, self.c, i + j, 2, "shard")
        elif i:
            X.sparks(f, b.hx, b.y0 + 6, 20, 10, 5, self.c, i)

    def pre_special_b(self, f, b, i):                        # bom khói rồi hiện ra
        X.puffs(f, b.cx, b.y1 - 20, 20 + 8 * i, 14 + 4 * i, (4, 8, 12, 12, 8, 5)[i], self.c, i)

    def fx_special_b(self, f, b, i):
        if i in (1, 2, 3):
            X.puffs(f, b.cx - 6, b.y1 - 14, 34, 12, 6, self.c, i + 9)
        if i in (3, 4):
            X.slash(f, b.cx - 8, b.cy, 54, 130, 290, 13, self.c)


class YetiBrute(Human):
    uid = "yeti_brute"
    fx = [(36, 74, 120), (96, 160, 214), (180, 224, 250), (250, 254, 255)]
    y_lunge = [0, 4, 14, 0, 0, 0]

    def p_move(self):                                        # chống hai tay phi như khỉ đột
        return [self.run(i, lean=52, head_p=-40, rs_p=70 + 40 * math.sin(TAU * i / 6), re=6, ls_p=70 - 40 * math.sin(TAU * i / 6), le=6, lift=0.05 * abs(math.cos(TAU * i / 6))) for i in range(6)]

    def p_lunge(self):                                       # nhảy đè cả thân
        return [mix(LEGS["crouch"], self.A("ready"), lean=36), mix(LEGS["crouch"], self.A("raise"), lean=10), mix(LEGS["dash"], self.A("raise"), lift=0.3, lean=0, ls_r=40, rs_r=40), mix(LEGS["dash"], self.A("raise"), lift=0.2, lean=40, ls_r=50, rs_r=50), mix(LEGS["crouch"], self.A("release"), lean=48), mix(LEGS["crouch"], self.A("ready"), lean=30)]

    def fx_lunge(self, f, b, i):
        if i == 4:
            X.wall(f, 10, 110, 22, self.foot + 4, self.c, 9, 3)
            X.dust(f, b.cx - 10, 60, 14, self.foot + 4, self.c, i, 10)

    def p_special(self):                                     # đắp và ném quả tuyết
        A = self.A
        return [mix(LEGS["crouch"], rs_p=40, ls_p=40, re=10, le=10, lean=40), mix(LEGS["wide"], A("raise"), lean=-4), mix(LEGS["wide"], A("raise"), lean=-16), mix(LEGS["lunge"], A("release"), lean=22), mix(LEGS["reach"], A("release"), lean=30), mix(LEGS["wide"], A("ready"))]

    def fx_special(self, f, b, i):
        r = (9, 14, 19, 18, 16, 0)[i]
        x, y = [(b.lx + 8, 146), (b.hx - 8, b.y0 - 2), (b.hx - 4, b.y0 + 2), (44, 76), (24, 112), (0, 0)][i]
        if r:
            y = max(r + 3, y)
            P.rock(f, x, y, r, self.c[1:], self.c[0], 4)
            X.sparks(f, x, y, r + 6, r + 4, 5, self.c, i)
        else:
            X.spikes(f, 24, 140, 4, 30, 9, 5, self.c, 180, 360, 3)
            X.dust(f, 30, 30, 12, self.foot, self.c, i)

    def p_special_b(self):                                   # đấm đất, băng trồi
        A = self.A
        return [mix(LEGS["wide"], A("raise"), lean=-10), mix(LEGS["wide"], A("raise"), lean=-18, lift=0.06), mix(LEGS["crouch"], A("release"), lean=44), mix(LEGS["crouch"], A("release"), lean=48, head_p=-20), mix(LEGS["crouch"], A("release"), lean=44, head_p=-30), mix(LEGS["wide"], A("ready"), lean=16)]

    def fx_special_b(self, f, b, i):
        if i >= 2:
            k = (0.5, 1.0, 0.85, 0.5)[i - 2]
            X.wall(f, 8, 96, 70 * k, self.foot + 4, self.c, 8, 5, lean=-0.15)
            X.wall(f, 120, 186, 44 * k, self.foot + 2, self.c, 5, 6, lean=0.2)
            X.dust(f, 96, 80, 10, self.foot + 4, self.c, i, 12)

    def fx_taunt(self, f, b, i):                             # đấm ngực gầm
        X.waves(f, b.hx - 6, b.hy + 8, 190, 3, 20, 11, self.c, i)
        if i % 2:
            X.impact(f, b.cx, b.cy - 14, 12, self.c)

    def p_taunt(self):
        return [mix(LEGS["wide"], rs_p=50, re=110 if i % 2 else 70, ls_p=50, le=70 if i % 2 else 110, rs_r=20, ls_r=20, lean=-6 - 4 * (i % 3), head_p=-18, twist=10 * (-1) ** i) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.spikes(f, b.cx + 4, b.y0 + 30, 22, 44, 5, 5, self.c, 220, 330, 1)


class TombMummy(Human):
    uid = "tomb_mummy"
    fx = [(92, 70, 34), (180, 144, 74), (228, 204, 140), (252, 244, 214)]
    fx2 = [(24, 60, 84), (36, 120, 140), (96, 206, 204), (220, 255, 240)]

    def p_move(self):                                        # lê chân, hai tay chìa
        return [self.run(i, lean=4 + 6 * math.sin(TAU * i / 6), tilt=10 * math.sin(TAU * i / 6), rs_p=84, re=6, ls_p=78, le=12, head_p=14) for i in range(6)]

    def bandage(self, f, a, b, i, w=3.0):
        pts = [(a[0] + (b[0] - a[0]) * t / 7, a[1] + (b[1] - a[1]) * t / 7 + 8 * math.sin(t * 1.1 - i * 1.2) * (t / 7), w) for t in range(8)]
        P.tube(f, [(X.clampx(f, x), y, r) for x, y, r in pts], self.c[1:], self.c[0], tex="ring")

    def fx_lunge(self, f, b, i):                             # quăng băng vải kéo mình tới
        if i in (1, 2, 3):
            for j in (-1, 1):
                self.bandage(f, (b.lx + 10, b.cy - 12 + 8 * j), ((40, 14, 8)[i - 1], b.cy - 12 + 16 * j), i + j)
        if i in (3, 4):
            X.impact(f, b.lx, b.cy - 10, 14, self.c2)

    def fx_special(self, f, b, i):                           # roi băng quấn vòng
        n = (1, 2, 3, 4, 4, 2)[i]
        for j in range(n):
            a = -2.4 + 0.5 * j + 0.25 * math.sin(i + j)
            R = (30, 46, 60, 84, 80, 50)[i]
            self.bandage(f, (b.cx - 10, b.cy - 10), (b.cx - 10 - abs(math.cos(a)) * R, b.cy - 20 + math.sin(a * 1.4 + j) * R * 0.6), i + 2 * j, 2.6)
        X.sparks(f, b.cx - 30, b.cy, 40, 40, 6, self.c2, i)

    def pre_special_b(self, f, b, i):                        # trù ếm: vòng chữ mộ và bọ cát
        X.rings(f, b.cx, self.foot, 30 + 8 * i, 6 + 1.4 * i, self.c2, i, 3)
        for j in range((1, 2, 4, 5, 5, 3)[i]):
            x = 18 + 36 * j
            P.flame(f, x, self.foot, 9, 30 + 10 * float(X.noise(j, i, 1)), [self.c2[0], self.c2[1], self.c2[2]], ph=i + j)

    def fx_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 58, 46, 7, 4, self.c2, i, 0.5, "orb")
        X.sparks(f, b.cx, self.foot, 80, 50, 8, self.c, i, up=True)

    def p_special_b(self):
        return [mix(LEGS["wide"], rs_p=60 + 22 * i, ls_p=60 + 22 * i, re=20, le=20, rs_r=14, ls_r=14, lean=4 - 4 * i, head_p=-4 * i, lift=0.02 * i) for i in range(5)] + [mix(LEGS["wide"], rs_p=90, ls_p=90, lean=16)]

    def fx_rage(self, f, b, i):
        for j in range(3):
            self.bandage(f, (b.cx + 4, b.cy - 20 + 16 * j), (b.x1 + 34, b.cy - 40 + 26 * j), i + 2 * j, 2)


class DrownedCorsair(Human):
    uid = "drowned_corsair"
    fx = [(18, 50, 84), (36, 110, 150), (110, 198, 214), (232, 252, 250)]

    def p_move(self):                                        # bước loạng choạng trên boong
        return [self.run(i, lean=8, tilt=14 * math.sin(TAU * i / 6 + 0.6), rs_p=60 + 14 * math.sin(i), re=30) for i in range(6)]

    def fx_move(self, f, b, i):
        X.dust(f, b.cx + 4, 34, 8, self.foot + 6, self.c[1:], i, 8)

    def fx_lunge(self, f, b, i):
        if i in (2, 3):
            X.slash(f, b.lx + 26, b.cy - 4, 44, 130, 250, 12, self.c)
            X.sparks(f, b.lx + 10, b.cy, 26, 24, 8, self.c, i)
        if i == 4:
            X.impact(f, b.lx, b.ly, 14, self.c)

    def fx_special(self, f, b, i):                           # chém gọi sóng
        if i in (1, 2):
            X.sparks(f, b.hx - 8, b.y0, 14, 12, 6, self.c, i)
        if i >= 3:
            q = i - 3
            for j in range(3):
                x = 74 - 22 * q - 16 * j
                P.crescent(f, x + 18, self.foot - 4, 40 - 6 * j, 170, 300, 13, [self.c[0], self.c[1], self.c[2], self.c[3]])
            X.dust(f, 60 - 10 * q, 56, 16, self.foot, self.c[1:], i, 10)
            X.sparks(f, 40, 120, 40, 40, 9, self.c, i)

    def pre_special_b(self, f, b, i):                        # xoáy nước quanh chân
        for j in range(4):
            X.rings(f, b.cx, self.foot - 10 * j * (i / 5), 70 - 10 * j, 13 - 2 * j, self.c, i + j, 1, 50, 3)

    def fx_special_b(self, f, b, i):
        if 1 <= i <= 4:
            X.slash(f, b.cx, b.cy + 10, 60, 60 * i, 60 * i + 200, 12, self.c, 0.4)
        X.sparks(f, b.cx, self.foot, 76, 60, 10, self.c, i, up=True)

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 60, 30, 7, 5, self.c, i, 0.4)


class EmberImp(Human):
    uid = "ember_imp"
    fx = [(120, 24, 16), (224, 84, 24), (255, 170, 50), (255, 240, 160)]
    y_lunge = [0, -6, -36, -20, 0, 0]
    air = 1

    def p_move(self):                                        # vỗ cánh nhảy cóc
        return [self.run(i, lean=18, lift=0.16 + 0.1 * math.sin(TAU * i / 6), flap=math.sin(TAU * i / 6), tilt=6 * math.cos(i)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.flames(f, b.cx - 8, b.cx + 12, b.y1 + 8, 14, self.c, i, 2)

    def p_lunge(self):
        A = self.A
        return [mix(LEGS["crouch"], A("ready")), mix(LEGS["dash"], A("raise"), lift=0.3), mix(LEGS["dash"], A("raise"), lift=0.4, lean=20), mix(LEGS["reach"], A("strike"), lift=0.2, lean=40), mix(LEGS["reach"], A("follow"), lean=34), mix(LEGS["land"], A("ready"))]

    def pre_lunge(self, f, b, i):
        if i in (2, 3):
            X.jet(f, (b.cx + 10, b.cy), (b.x1 + 40, b.y0 - 10 if i == 3 else b.y1 + 10), 5, 12, self.c, i)

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.slash(f, b.lx + 16, b.cy, 34, 120, 250, 10, self.c)
        if i == 4:
            X.flames(f, b.lx - 10, b.cx, self.foot, 18, self.c, i, 4)

    def fx_special(self, f, b, i):                           # thổi lửa
        if i in (1, 2):
            X.orb(f, b.lx + 6, max(14, b.y0 + 8), 5 + 3 * i, self.c)
        if i >= 3:
            X.jet(f, (b.hx - 10, b.hy + 14), ((24, 10, 30)[i - 3], self.foot - (44, 24, 14)[i - 3]), 4, (14, 18, 12)[i - 3], self.c, i)
        X.sparks(f, b.cx, b.y0, 24, 14, 5, self.c, i)

    def fx_special_b(self, f, b, i):                         # vòng lửa xoay
        for j in range(5):
            a = TAU * j / 5 + i * 0.7
            x, y = b.cx + math.cos(a) * 54, b.cy + math.sin(a) * 26 + 10
            P.flame(f, x, y + 10, 8, 22, self.c, ph=i + j, lean=8 * math.sin(a))
        if 1 <= i <= 4:
            X.slash(f, b.cx, b.cy + 10, 58, 70 * i, 70 * i + 120, 8, self.c, 0.5)

    def fx_rage(self, f, b, i):
        X.flames(f, b.cx - 26, b.cx + 26, b.y1 + 4, 18, self.c, i, 5)


class CultAcolyte(Human):
    uid = "cult_acolyte"
    fx = [(48, 16, 80), (110, 46, 168), (190, 120, 236), (246, 220, 255)]

    def p_move(self):                                        # lướt, áo quét đất
        return [mix(LEGS["stance"], self.A("ready"), lean=12 + 3 * math.sin(i), lift=0.04 + 0.03 * math.sin(TAU * i / 6), wind=0.8, twist=8 * math.sin(TAU * i / 6), rh_p=-10 + 10 * math.sin(i), lh_p=14 - 10 * math.sin(i), ls_p=40 + 16 * math.cos(i)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.rings(f, b.cx, self.foot + 2, 34, 6, self.c, i, 1)

    def p_lunge(self):                                       # đâm gậy
        A = self.A
        return [mix(LEGS["crouch"], A("guard")), mix(LEGS["windup"], A("guard"), twist=-40), mix(LEGS["dash"], A("strike"), lean=24, wind=1), mix(LEGS["reach"], A("strike"), rs_p=92, w_p=96, wind=1), mix(LEGS["reach"], A("follow")), mix(LEGS["land"], A("ready"))]

    def fx_special(self, f, b, i):                           # cầu bóng tối
        r = (5, 9, 14, 16, 18, 10)[i]
        x, y = [(b.lx + 4, b.y0 + 10), (b.hx - 14, max(16, b.y0 - 2)), (b.hx - 14, max(20, b.y0)), (58, 78), (30, 94), (16, 106)][i]
        X.orb(f, x, y, r, self.c)
        X.orbit(f, x, y, r + 10, r * 0.6 + 4, 5, 3, self.c, i, 0.7)
        if i == 5:
            X.spikes(f, x + 4, y, 8, 34, 9, 5, self.c, 0, 360, 2)

    def pre_special_b(self, f, b, i):                        # vòng triệu hồi
        k = (0.3, 0.6, 1, 1, 1, 0.6)[i]
        X.rings(f, 96, self.foot, 84 * k, 14 * k, self.c, i, 3, 36, 3)
        q = [(96 + math.cos(TAU * z * 2 / 5 + i * 0.1) * 76 * k, self.foot + math.sin(TAU * z * 2 / 5 + i * 0.1) * 12 * k) for z in range(6)]
        P.web_line(f, q, self.c[2], 0.9)
        for j in range(4):
            x = 22 + 50 * j
            P.flame(f, x, self.foot, 8, 34 * k + 8 * math.sin(i + j), [self.c[0], self.c[1], self.c[2]], ph=i + j)

    def fx_special_b(self, f, b, i):
        X.vines(f, (96, self.foot + 4), 5, (10, 24, 46, 56, 48, 24)[i], self.c, i, -170, -10, 4)
        X.sparks(f, 96, self.foot, 84, 60, 8, self.c, i, up=True)

    def p_special_b(self):
        return [mix(LEGS["wide"], self.A("raise"), lean=-4 - 2 * i, ls_p=100 + 8 * i, twist=6 * math.sin(i), lift=0.015 * i, wind=0.7) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy - 8, 52, 34, 6, 4, self.c, i, 0.4)


class StarSentinel(Human):
    uid = "star_sentinel"
    fx = [(52, 48, 120), (110, 120, 220), (190, 206, 255), (255, 250, 224)]

    def p_move(self):                                        # bước hành quân, giáo ngang vai
        return [self.run(i, lean=2, rs_p=40, re=70, w_p=100) for i in range(6)]

    def p_lunge(self):
        A = self.A
        return [mix(LEGS["wide"], A("windup")), mix(LEGS["crouch"], A("windup"), lean=24), mix(LEGS["dash"], A("windup"), lean=28, wind=1), mix(LEGS["reach"], A("strike"), lean=28, wind=1), mix(LEGS["reach"], A("strike"), lean=30), mix(LEGS["land"], A("ready"))]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            P.spike(f, (b.lx + 40, b.ly), (max(4, b.lx - 14), b.ly), 8, self.c[1:], self.c[0], 1)
            X.impact(f, max(14, b.lx), b.ly, 18 - 6 * (i - 3), self.c)

    def fx_special(self, f, b, i):                           # gọi giáo sao rơi
        if i in (1, 2):
            X.impact(f, b.hx - 8, max(16, b.y0), 8 + 5 * i, self.c)
        if i >= 3:
            for j in range(5):
                x = 14 + 22 * j
                y = min(self.foot, (40, 110, 160)[i - 3] + 14 * (j % 3))
                P.spike(f, (x + 14, max(4, y - 46)), (x, y), 5, self.c[1:], self.c[0], j)
                P.star(f, x, y, 9, (self.c[1], self.c[2], self.c[3]))

    def pre_special_b(self, f, b, i):                        # vòng sao hộ thân bung ra
        X.rings(f, b.cx, b.cy, 44 + 8 * i, 44 + 6 * i, self.c, i, 2, 36, 3)
        X.orbit(f, b.cx, b.cy, 60, 20, 7, 7, self.c, i, 0.45, "star", front=False)

    def fx_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 60, 20, 7, 8, self.c, i, 0.45, "star", front=True)
        if i >= 3:
            X.spikes(f, b.cx, b.cy, 50, 78, 10, 5, self.c, i * 12, 360 + i * 12, 2)

    def p_special_b(self):
        return [mix(LEGS["wide"], self.A("guard"), twist=10 * math.sin(i * 1.3), lift=0.02 * i, lean=-2 * i, head_p=-2 * i) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.hx, b.hy + 2, 30, 14, 6, 5, self.c, i, 0.5, "star")


# ------------------------------------------------------------------ loài khác

class VerdantSlime(Monster):
    uid = "verdant_slime"
    fx = [(24, 84, 40), (66, 156, 70), (136, 214, 110), (230, 252, 200)]

    def p_move(self):                                        # nhún nhảy
        return [dict(squash=(0.5, 0.2, -0.4, -0.5, -0.2, 0.45)[i], lift=(0, 0.06, 0.26, 0.34, 0.2, 0)[i]) for i in range(6)]

    def p_lunge(self):                                       # cuộn người húc
        return [dict(squash=0.6), dict(squash=0.9), dict(squash=-0.6, lift=0.5, jaw=1), dict(squash=-0.3, lift=0.3, jaw=1), dict(squash=1.0), dict(squash=0.3)]

    def fx_lunge(self, f, b, i):
        if i == 4:
            X.spikes(f, b.cx, b.y1 - 4, 20, 50, 9, 4, self.c, 190, 350, 1)
        if i in (2, 3):
            X.bolts(f, (b.x1, b.cy), (b.x1 + 34, b.cy + 14), 3, 3, self.c, i, 8)

    def p_special(self):                                     # phun bọt nhớt
        return [dict(squash=0.38, jaw=0.4), dict(squash=-0.4, lift=0.04), dict(squash=-0.6, jaw=1), dict(squash=0.5, jaw=1), dict(squash=0.3, jaw=1), dict(squash=0.1)]

    def fx_special(self, f, b, i):
        if i >= 2:
            X.bolts(f, (b.lx + 10, b.cy), (12, self.foot - 8), (2, 5, 6, 3)[i - 2], 6, self.c, i, 26)
        if i >= 4:
            X.dust(f, 32, 34, 12, self.foot, self.c, i, 8)

    def p_special_b(self):                                   # tách thành ba
        return [dict(squash=0.9), dict(squash=0.5), dict(squash=0.2), dict(squash=-0.2), dict(squash=0.3), dict(squash=0.0)]

    def pre_special_b(self, f, b, i):
        k = (0, 14, 34, 52, 54, 40)[i]
        if i:
            for s in (-1, 1):
                a = self.raw(dict(squash=0.5 * math.sin(i * 2 + s), jaw=i % 2), s * k, (0, -6, -18, 0, -8, 0)[i], 0.62)
                f.put(a)

    def fx_special_b(self, f, b, i):
        X.sparks(f, b.cx, b.y1, 60, 40, 6, self.c, i, up=True)

    def p_guard(self):                                       # xẹp thành bánh đặc
        return [dict(squash=(0.3, 0.8, 1.1, 1.4, 1.0, 0.9)[i]) for i in range(6)]

    def p_stagger(self):
        return [dict(squash=0.8), dict(squash=-0.6, lift=0.1, roll=20), dict(squash=0.6, roll=-14), dict(squash=0.4, roll=12), dict(squash=0.7, roll=-6), dict(squash=0.2)]

    def p_taunt(self):
        return [dict(squash=(-0.2, -0.5, 0.2, -0.5, 0.2, -0.3)[i], roll=(-8, 10, -10, 10, -10, 6)[i], jaw=1) for i in range(6)]

    def p_enraged(self):
        return [dict(squash=0.35 * math.sin(TAU * i / 6), roll=6 * math.cos(TAU * i / 6), jaw=1) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.vines(f, (b.cx, b.y0 + 8), 5, 34, self.c, i, -160, -20, 3.2, self.c)


class FrostWisp(Monster):
    uid = "frost_wisp"
    air = 1
    fx = [(40, 78, 130), (96, 160, 220), (184, 226, 252), (252, 255, 255)]

    def p_move(self):
        return [dict(lean=24 + 12 * math.sin(i), bob=0.14 * math.sin(TAU * i / 6), pulse=math.cos(i)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.sparks(f, b.x1 + 12, b.cy, 22, 18, 7, self.c, i)

    def p_lunge(self):
        return [dict(lean=-30, bob=0.05), dict(lean=-44, bob=0.12), dict(lean=40, bob=0.02), dict(lean=56, bob=-0.1), dict(lean=40, bob=-0.1), dict(lean=10)]

    def fx_lunge(self, f, b, i):
        if i in (2, 3):
            X.orbit(f, b.cx, b.cy, 22, 18, 6, 7, self.c, i, 0.9, "shard")
        if i == 4:
            X.spikes(f, b.lx, b.cy, 4, 34, 9, 4, self.c, 0, 360, 1)

    def p_special(self):                                     # thổi hơi băng
        return [dict(lean=-10, bob=0.05), dict(lean=-26, bob=0.1), dict(lean=-34, bob=0.1), dict(lean=20, jaw=1), dict(lean=26, jaw=1), dict(lean=6)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orbit(f, b.cx, b.cy, 34 - 8 * i, 26 - 6 * i, 6, 4, self.c, i, 0.8)
        if i in (3, 4):
            X.jet(f, (b.lx + 6, b.cy - 6), (12, self.foot - 20), 3, 14, self.c, i)
        if i >= 4:
            X.wall(f, 8, 64, 24, self.foot, self.c, 6, 2)

    def p_special_b(self):                                   # bông tuyết xoay
        return [dict(lean=60 * math.sin(i * 1.05), bob=0.05 + 0.03 * i, roll=30 * math.sin(i * 1.4)) for i in range(6)]

    def pre_special_b(self, f, b, i):
        k = (0.3, 0.7, 1, 1, 1, 0.6)[i]
        for j in range(6):
            a = TAU * j / 6 + i * 0.18
            P.spike(f, (b.cx + math.cos(a) * 14, b.cy + math.sin(a) * 14), (X.clampx(f, b.cx + math.cos(a) * 66 * k), b.cy + math.sin(a) * 58 * k), 6, self.c[1:], self.c[0], j)
            for s in (-0.22, 0.22):
                P.spike(f, (b.cx + math.cos(a) * 36 * k, b.cy + math.sin(a) * 32 * k), (X.clampx(f, b.cx + math.cos(a + s) * 54 * k), b.cy + math.sin(a + s) * 48 * k), 3, self.c[1:], self.c[0], j)

    def fx_special_b(self, f, b, i):
        X.sparks(f, b.cx, b.cy, 66, 54, 12, self.c, i)

    def p_guard(self):
        return [dict(lean=-8 + 4 * math.sin(i), bob=-0.04, pulse=0.3 * i) for i in range(6)]

    def p_stagger(self):
        return [dict(lean=-40, bob=0.02), dict(lean=-60, bob=-0.06, roll=30), dict(lean=30, bob=-0.1, roll=-20), dict(lean=20, bob=-0.1, roll=20), dict(lean=10, bob=-0.06, roll=-10), dict(lean=4)]

    def p_taunt(self):
        return [dict(lean=20 * math.sin(i * 2.1), bob=0.12 * abs(math.sin(i * 1.05)), roll=20 * math.sin(i * 1.05), jaw=i % 2) for i in range(6)]

    def p_enraged(self):
        return [dict(lean=12 * math.sin(TAU * i / 6), bob=0.06 + 0.05 * math.cos(TAU * i / 6), roll=8 * math.sin(TAU * i / 6 + 1)) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 44, 34, 8, 10, self.c, i, 0.4, "shard")


class LanternJelly(Monster):
    uid = "lantern_jelly"
    air = 1
    fx = [(20, 70, 110), (40, 140, 180), (120, 214, 228), (240, 255, 220)]

    def p_move(self):                                        # bóp mũ bơi
        return [dict(pulse=2 * math.sin(TAU * i / 6), bob=0.1 * math.sin(TAU * i / 6 - 1), lean=8, reach=0.3 + 0.3 * math.cos(i)) for i in range(6)]

    def p_lunge(self):                                       # co lại rồi bật xúc tu
        return [dict(pulse=-1.6, bob=0.1), dict(pulse=-2.4, bob=0.14), dict(pulse=1.6, reach=0.8), dict(pulse=2.2, reach=1.6, bob=-0.04), dict(pulse=1, reach=1.2, bob=-0.04), dict(reach=0.3)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.vines(f, (b.lx + 18, b.cy + 10), 4, 48 - 14 * (i - 3), self.c, i, 150, 215, 3)
            X.impact(f, max(12, b.lx - 12), b.cy + 4, 14, self.c)

    def p_special(self):                                     # phóng điện
        return [dict(pulse=0.5 * i, bob=0.04, reach=0.2 * i) for i in range(4)] + [dict(pulse=2, reach=1, bob=0.02), dict(pulse=0, reach=0.3)]

    def fx_special(self, f, b, i):
        if i >= 2:
            for j in range((2, 4, 5, 2)[i - 2]):
                a = math.radians(120 + 34 * j)
                X.zigzag(f, (b.cx - 4, b.cy + 4), (b.cx + math.cos(a) * 86, b.cy + math.sin(a) * 60 + 10), self.c, i + j * 3, 10, 1.6)
        X.orb(f, b.cx, b.cy - 6, 6 + 2 * min(i, 4), self.c)

    def p_special_b(self):                                   # bung mưa bong bóng
        return [dict(pulse=1.5 * math.sin(i * 1.4), bob=0.03 * i, reach=0.5) for i in range(6)]

    def fx_special_b(self, f, b, i):
        for j in range(9):
            x = 16 + 20 * j + 5 * math.sin(i + j)
            y = self.foot - ((j * 31 + i * 26) % 130)
            r = 4 + 5 * float(X.noise(j, 2, 1))
            X.rings(f, x, y, r, r, self.c, i, 1, 0, 1.6)
            f.paint(f.ell(x - r * 0.4, y - r * 0.4, 1.2, 1.2), self.c[3])
        X.rings(f, b.cx, self.foot, 60, 8, self.c, i, 2)

    def p_guard(self):
        return [dict(pulse=-1.4 + 0.3 * math.sin(i), bob=-0.08, reach=-0.3) for i in range(6)]

    def p_stagger(self):
        return [dict(pulse=-2, bob=0.04, roll=14), dict(pulse=1.6, bob=-0.02, roll=34, reach=0.8), dict(pulse=-1, roll=-24, bob=-0.1), dict(roll=20, bob=-0.12, pulse=0.6), dict(roll=-10, bob=-0.08), dict(roll=4)]

    def p_taunt(self):
        return [dict(pulse=2 * math.sin(i * 2), bob=0.1 * abs(math.sin(i)), roll=14 * math.sin(i * 1.05), reach=0.6 + 0.4 * math.cos(i)) for i in range(6)]

    def p_enraged(self):
        return [dict(pulse=1.4 + math.sin(TAU * i / 6), bob=0.05 + 0.04 * math.cos(TAU * i / 6), reach=0.8 + 0.4 * math.sin(i)) for i in range(6)]

    def fx_rage(self, f, b, i):
        for j in range(3):
            a = TAU * j / 3 + i * 1.1
            X.zigzag(f, (b.cx + math.cos(a) * 16, b.cy + math.sin(a) * 12), (b.cx + math.cos(a) * 54, b.cy + math.sin(a) * 40), self.c, i + j, 7, 1.2)


class HollowWraith(Monster):
    uid = "hollow_wraith"
    air = 1
    fx = [(36, 18, 58), (92, 52, 130), (176, 130, 210), (246, 226, 255)]

    def p_move(self):
        return [dict(lean=26 + 8 * math.sin(i), bob=0.08 * math.sin(TAU * i / 6), reach=0.5 + 0.4 * math.sin(TAU * i / 6)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.puffs(f, b.x1 + 6, b.cy + 14, 16, 14, 4, self.c, i, under=True)

    def p_lunge(self):                                       # chìm xuống đất rồi vồ
        return [dict(lean=10, bob=-0.1), dict(lean=20, bob=-0.26), dict(lean=40, bob=-0.2, reach=0.6), dict(lean=40, bob=0.08, reach=1.6, jaw=1), dict(lean=30, reach=1.3, jaw=1), dict(lean=8)]

    def fx_lunge(self, f, b, i):
        if i in (1, 2):
            X.puffs(f, b.cx, self.foot - 4, 40, 8, 8, self.c, i)
        if i in (3, 4):
            for s in (-10, 0, 10):
                X.slash(f, b.lx + 22, b.cy + s, 34, 130, 225, 6, self.c)

    def p_special(self):                                     # hút linh hồn
        return [dict(lean=-6 - 4 * i, reach=0.3 * i, bob=0.02 * i, jaw=1) for i in range(6)]

    def fx_special(self, f, b, i):
        for j in range(3):
            y = 50 + 44 * j
            a, e = (8, y), (b.lx + 14, b.cy - 12)
            pts = [(a[0] + (e[0] - a[0]) * t / 6, a[1] + (e[1] - a[1]) * t / 6 + 9 * math.sin(t * 1.3 - i * 1.2 + j), 0.8 + 3.2 * (1 - t / 6)) for t in range(7)]
            P.tube(f, pts, self.c[1:], self.c[0], tex="glow")
            X.orb(f, a[0] + (e[0] - a[0]) * ((i * 0.2 + j * 0.3) % 1), a[1] + (e[1] - a[1]) * ((i * 0.2 + j * 0.3) % 1), 5, self.c)

    def p_special_b(self):                                   # vòng đầu lâu ma trơi
        return [dict(lean=8 * math.sin(i), bob=0.05 + 0.03 * i, reach=1 - 0.2 * i) for i in range(6)]

    def ghosts(self, f, b, i, front):
        for j in range(6):
            a = TAU * j / 6 + i * 0.5
            if (math.sin(a) > 0) != front:
                continue
            x, y = b.cx + math.cos(a) * 62, b.cy + math.sin(a) * 24
            P.flame(f, x, y + 10, 8, 26, [self.c[0], self.c[1], self.c[2]], ph=i + j)
            for s in (-2.4, 2.4):
                f.paint(f.ell(x + s, y + 4, 1.4, 1.8), self.dark)

    def pre_special_b(self, f, b, i):
        self.ghosts(f, b, i, False)

    def fx_special_b(self, f, b, i):
        self.ghosts(f, b, i, True)
        X.rings(f, b.cx, self.foot, 60, 8, self.c, i, 2)

    def p_guard(self):
        return [dict(lean=-10 + 4 * math.sin(i), bob=-0.06, reach=0.2) for i in range(6)]

    p_stagger = FrostWisp.p_stagger

    def p_taunt(self):
        return [dict(lean=14 * math.sin(i * 1.4), bob=0.08 * abs(math.sin(i)), reach=1 + 0.5 * math.cos(i * 1.4), jaw=1, roll=10 * math.sin(i)) for i in range(6)]

    def p_enraged(self):
        return [dict(lean=16 + 8 * math.sin(TAU * i / 6), bob=0.06 + 0.04 * math.cos(TAU * i / 6), reach=1.2 + 0.3 * math.sin(i), jaw=1) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.vines(f, (b.cx + 10, b.cy), 5, 52, self.c, i, -150, -10, 4)


class SandWyrm(Monster):
    uid = "sand_wyrm"
    fx = [(104, 72, 34), (176, 132, 66), (226, 190, 112), (252, 238, 190)]

    def p_move(self):                                        # trườn lượn
        return [dict(phase=TAU * i / 6, rise=-0.35 + 0.1 * math.sin(TAU * i / 6), strike=0.5 + 0.2 * math.cos(TAU * i / 6), head_p=14) for i in range(6)]

    def fx_move(self, f, b, i):
        X.dust(f, b.cx + 10, 50, 10, self.foot, self.d, i, 9)

    d_lunge = [8, 14, 4, -12, -10, 0]

    def p_lunge(self):                                       # vươn cắn
        return [dict(rise=0.1, strike=-0.4, head_p=0), dict(rise=0.3, strike=-0.7, head_p=-10, jaw=20), dict(rise=0.2, strike=0.4, jaw=50), dict(rise=-0.3, strike=1.5, head_p=16, jaw=60), dict(rise=-0.4, strike=1.4, head_p=24, jaw=10), dict(strike=0.3)]

    def p_special(self):                                     # phun cát
        return [dict(rise=0.1, head_p=-10), dict(rise=0.25, head_p=-30, strike=-0.3), dict(rise=0.3, head_p=-36, strike=-0.4, jaw=20), dict(strike=0.6, jaw=60, head_p=10), dict(strike=0.7, jaw=60, head_p=16), dict(strike=0.2, jaw=10)]

    def fx_special(self, f, b, i):
        if i in (3, 4):
            X.jet(f, (b.lx + 10, b.ly), (10, self.foot - 16), 5, 20, self.c, i)
        if i in (1, 2):
            X.orbit(f, b.lx + 4, b.ly, 18, 14, 5, 3, self.c, i, 0.8)
        if i == 5:
            X.dust(f, 30, 40, 16, self.foot, self.c, i, 9)

    def p_special_b(self):                                   # chui xuống cát rồi trồi lên
        return [dict(rise=-0.3), dict(rise=-0.6, strike=-0.2), dict(rise=-0.85, strike=-0.2), dict(rise=-0.5, head_p=-40, jaw=40), dict(rise=0.4, head_p=-50, jaw=60), dict(rise=0.2, head_p=0)]

    y_special_b = [4, 14, 34, 22, -2, 0]

    def fx_special_b(self, f, b, i):
        k = (0.4, 0.7, 1, 1, 0.8, 0.4)[i]
        f.a[f.Y > self.foot] = 0
        P.dust(f, b.cx, self.foot + 1, 70 * k, 26 * k, self.d, i, 14, floor=self.foot + 2)
        if i in (3, 4):
            P.debris(f, b.cx, self.foot - 20, 12, 80, 1.2, self.c, self.dark, i, 1.6, 5)
            X.spikes(f, b.cx, self.foot, 20, 60, 9, 5, self.c, 190, 350, 1)

    def p_guard(self):
        return [dict(rise=-0.5 - 0.06 * math.sin(i), strike=-0.4, head_p=30, phase=i * 0.4) for i in range(6)]

    def p_stagger(self):
        return [dict(rise=0.1, strike=-0.6, head_p=-30, jaw=40), dict(rise=0.2, strike=-0.9, head_p=-50, jaw=50, roll=14), dict(rise=-0.4, strike=-0.2, head_p=40, roll=-10), dict(rise=-0.5, head_p=44, roll=8), dict(rise=-0.4, head_p=30), dict(rise=-0.1, head_p=20)]

    def p_taunt(self):
        return [dict(rise=0.2 + 0.1 * math.sin(i * 2), head_p=-20 + 14 * math.cos(i * 2), jaw=40 if i % 2 else 10, roll=8 * math.sin(i * 1.05), phase=i) for i in range(6)]

    def p_enraged(self):
        return [dict(rise=0.15 + 0.1 * math.sin(TAU * i / 6), strike=0.15 * math.cos(TAU * i / 6), head_p=-4 + 8 * math.sin(i), jaw=40 + 14 * math.cos(i), phase=TAU * i / 6) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.dust(f, b.cx, 60, 18, self.foot, self.c, i, 10)


class LavaSalamander(Monster):
    uid = "lava_salamander"
    fx = [(112, 24, 12), (214, 76, 20), (255, 160, 48), (255, 238, 150)]
    y_lunge = [0, 2, -8, 0, 0, 0]

    def p_move(self):
        return [mix(anims.quad_walk(i, run=True), body_p=4 * math.sin(i), tail_wag=math.sin(TAU * i / 6)) for i in range(6)]

    def p_lunge(self):                                       # cuộn mình lao
        return [dict(bob=-0.08, body_p=-10, fl_k=50, fr_k=50, bl_k=60, br_k=60), dict(bob=-0.1, body_p=-14, tail_wag=1, bl_k=70, br_k=70), dict(body_p=20, lift=0.2, fl=60, fr=50, bl=-50, br=-40, jaw=40), dict(body_p=-8, lift=0.08, fl=50, fr=40, bl=-40, br=-40, jaw=55), dict(body_p=-12, jaw=20, fl=-10), dict(fl=10)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.impact(f, b.lx, b.ly, 16 - 4 * (i - 3), self.c)
        if i in (2, 3, 4):
            X.flames(f, b.cx, b.x1, self.foot, 16, self.c, i, 4)

    def p_special(self):                                     # phun dung nham
        return [dict(body_p=8, head_p=20, neck_p=20), dict(body_p=14, head_p=34, neck_p=30), dict(body_p=16, head_p=38, neck_p=34, jaw=10), dict(body_p=-6, head_p=-10, jaw=50, fl_k=30), dict(body_p=-6, head_p=-14, jaw=54, fl_k=30), dict(body_p=0, jaw=10)]

    def fx_special(self, f, b, i):
        if i in (3, 4):
            X.jet(f, (b.lx + 10, b.ly), (12, self.foot - 8), 5, 16, self.c, i)
            X.flames(f, 8, 60, self.foot, 20, self.c, i, 5)
        elif i:
            X.flames(f, b.cx - 14, b.cx + 26, b.y0 + 18, 8 + 5 * i, self.c, i, 4, True)

    def p_special_b(self):                                   # quật đuôi vòng lửa
        return [dict(body_p=4, tail_wag=-1.5), dict(body_p=-6, tail_wag=-3, roll=-8), dict(body_p=-8, tail_wag=3, roll=10, lift=0.06), dict(body_p=-4, tail_wag=4, roll=12), dict(tail_wag=2, roll=4), dict(tail_wag=0.5)]

    def fx_special_b(self, f, b, i):
        if 1 <= i <= 4:
            X.slash(f, b.cx, b.cy + 14, 74, 70 * i - 60, 70 * i + 110, 14, self.c, 0.4)
            for j in range(5):
                a = math.radians(70 * i - 40 + 30 * j)
                P.flame(f, b.cx + math.cos(a) * 70, b.cy + 18 + math.sin(a) * 28, 7, 20, self.c, ph=i + j)

    def p_guard(self):
        return [dict(bob=-0.08, body_p=-4 + 2 * math.sin(i), head_p=-30, neck_p=-24, fl_k=50, fr_k=50, bl_k=50, br_k=50, tail_wag=0.3 * math.sin(i)) for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=16, head_p=34, jaw=30, lift=0.02), dict(body_p=30, head_p=40, jaw=40, fl=50, fr=60, fl_k=40, roll=14), dict(body_p=-8, bob=-0.06, bl_k=50, br_k=50, roll=-10), dict(body_p=-6, head_p=-20, bob=-0.06, roll=8), dict(body_p=-4, head_p=-14), dict(head_p=-6)]

    def p_taunt(self):
        return [dict(body_p=26 + 6 * math.sin(i * 2), head_p=20 + 10 * math.cos(i * 2), fl=50, fr=40, fl_k=60, fr_k=50, jaw=30 + 20 * (i % 2), tail_wag=math.sin(i * 2)) for i in range(6)]

    def p_enraged(self):
        return [dict(body_p=6 + 4 * math.sin(TAU * i / 6), head_p=10 * math.cos(TAU * i / 6), jaw=36, tail_wag=1.6 * math.sin(TAU * i / 6), bob=-0.02, fl_k=16 + 10 * math.sin(i), bl_k=16) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.flames(f, b.cx - 16, b.x1 - 20, b.y0 + 24, 24, self.c, i, 5, True)


class Flyer(Monster):
    air = 1

    def p_move(self):
        return [dict(flap=math.sin(TAU * i / 6), bob=0.1 * math.cos(TAU * i / 6), body_p=-12 + 6 * math.sin(i), flap_on=True, roll=8 * math.sin(TAU * i / 6)) for i in range(6)]

    def p_lunge(self):
        return [dict(flap=0.8, bob=0.12, body_p=20, flap_on=True), dict(flap=1.2, bob=0.18, body_p=30, flap_on=True), dict(flap=-0.8, bob=0.04, body_p=-30, flap_on=True, jaw=1), dict(flap=-0.2, bob=-0.12, body_p=-44, flap_on=True, jaw=1), dict(flap=0.9, bob=-0.06, body_p=-10, flap_on=True), dict(flap=0.2, bob=0.04, flap_on=True)]

    def p_special(self):
        return [dict(flap=0.5, body_p=10, flap_on=True), dict(flap=1.0, body_p=24, bob=0.08, flap_on=True), dict(flap=1.2, body_p=30, bob=0.1, flap_on=True), dict(flap=-0.6, body_p=-14, bob=0.02, jaw=1, flap_on=True), dict(flap=0.7, body_p=-14, jaw=1, flap_on=True), dict(flap=-0.3, flap_on=True)]

    def p_special_b(self):
        return [dict(flap=math.sin(i * 2.2), bob=0.06 + 0.04 * i, roll=24 * math.sin(i * 1.05), flap_on=True, body_p=10 * math.cos(i)) for i in range(6)]

    def p_guard(self):
        return [dict(flap=-0.9 + 0.15 * math.sin(i), bob=-0.04 + 0.02 * math.cos(i), body_p=14, flap_on=True) for i in range(6)]

    def p_stagger(self):
        return [dict(flap=-0.8, body_p=30, bob=0.02, flap_on=True), dict(flap=1.2, body_p=50, roll=30, flap_on=True), dict(flap=-0.4, roll=-30, bob=-0.1, flap_on=True), dict(flap=0.6, roll=24, bob=-0.14, flap_on=True), dict(flap=-0.6, roll=-12, bob=-0.08, flap_on=True), dict(flap=0.4, flap_on=True)]

    def p_taunt(self):
        return [dict(flap=1 if i % 2 else -0.3, bob=0.1 * abs(math.sin(i)), body_p=20 * math.sin(i * 1.4), roll=14 * math.cos(i * 1.4), jaw=1, flap_on=True) for i in range(6)]

    def p_enraged(self):
        return [dict(flap=0.4 + 0.8 * math.sin(TAU * i / 6), bob=0.05 + 0.05 * math.cos(TAU * i / 6), body_p=8 * math.sin(i), jaw=1, flap_on=True) for i in range(6)]


class DuskBat(Flyer):
    uid = "dusk_bat"
    fx = [(44, 18, 66), (104, 44, 130), (190, 110, 206), (250, 216, 250)]

    def fx_lunge(self, f, b, i):                             # bổ nhào cắn
        if i in (3, 4):
            for s in (-5, 5):
                P.spike(f, (b.cx - 12 + s, b.cy - 12), (b.cx - 14 + s, b.cy + 8), 3, self.c[1:], self.c[0])
            X.impact(f, b.cx - 12, b.cy + 8, 14, self.c)

    def fx_special(self, f, b, i):                           # tiếng thét siêu âm
        if i >= 2:
            X.waves(f, b.cx - 6, b.cy - 6, 165, (2, 4, 5, 3)[i - 2], 16, 13, self.c, i, 30)

    def pre_special_b(self, f, b, i):                        # bầy dơi con
        for j in range(5):
            a = TAU * j / 5 + i * 0.5
            p = self.raw(dict(flap=math.sin(i * 2 + j), flap_on=True), math.cos(a) * 62 + (96 - b.cx), math.sin(a) * 40 - 34, 0.42)
            f.put(p)

    def fx_special_b(self, f, b, i):
        X.sparks(f, b.cx, b.cy, 60, 50, 8, self.c, i)

    def fx_rage(self, f, b, i):
        X.slash(f, b.cx, b.cy, 56, i * 60, i * 60 + 90, 6, self.c, 0.8)


class PrismMoth(Flyer):
    uid = "prism_moth"
    fx = [(84, 60, 150), (170, 120, 220), (240, 186, 236), (255, 250, 220)]
    fx2 = [(40, 110, 130), (80, 190, 196), (160, 236, 224), (250, 255, 236)]

    def fx_move(self, f, b, i):
        X.sparks(f, b.x1 - 10, b.cy + 10, 30, 22, 6, self.c2 if i % 2 else self.c, i)

    def fx_lunge(self, f, b, i):                             # xoáy phấn
        if i in (2, 3, 4):
            X.orbit(f, b.cx - 6, b.cy, 30, 20, 8, 4, self.c2, i, 0.9, "star")

    def fx_special(self, f, b, i):                           # tia lăng kính bảy sắc
        if i >= 3:
            for j in range(5):
                c = (self.c, self.c2)[j % 2]
                y = b.cy - 4
                e = (6, y - 50 + 28 * j)
                P.tube(f, [(b.cx - 10, y, 1.2), ((b.cx + e[0]) / 2, (y + e[1]) / 2, 3.6 - (i - 3)), (*e, 5 - (i - 3))], c[1:], 0, tex="plain")
        else:
            X.spikes(f, b.cx - 8, b.cy - 4, 5, 10 + 8 * i, 6, 3, self.c2, i * 14, 360 + i * 14, 1)

    def fx_special_b(self, f, b, i):                         # rắc phấn ru ngủ
        for j in range(14):
            x = 12 + 12.5 * j
            y = 30 + (j * 47 + i * 23) % 128
            P.star(f, x, y, 3 + 2 * ((i + j) % 2), ((self.c if j % 2 else self.c2)[2], self.c[3]))
        X.rings(f, b.cx, b.cy, 62, 46, self.c2, i, 2, 34, 2)

    def fx_rage(self, f, b, i):
        X.spikes(f, b.cx, b.cy, 30, 58, 10, 4, self.c2, i * 10, 360 + i * 10, 3)


class VenomSpider(Monster):
    uid = "venom_spider"
    fx = [(58, 28, 86), (122, 60, 160), (170, 220, 90), (236, 252, 180)]
    y_lunge = [0, 2, -26, -14, 0, 0]

    def p_move(self):
        return [dict(phase=TAU * i / 6, walk=1.3, bob=0.03 * abs(math.sin(i)), body_p=4 * math.sin(i)) for i in range(6)]

    def p_lunge(self):                                       # nhảy vồ
        return [dict(bob=-0.06, body_p=10, walk=0.3), dict(bob=-0.1, body_p=16, walk=0.5), dict(body_p=30, lift=0.26, walk=1, phase=2), dict(body_p=-6, lift=0.14, walk=1, phase=4), dict(body_p=-12, bob=-0.04, walk=0.4), dict(walk=0.2)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            for s in (-4, 5):
                P.spike(f, (b.lx + 18 + s, b.cy - 4), (b.lx + 12 + s, b.cy + 16), 3, self.c[1:], self.c[0])
            X.sparks(f, b.lx + 12, b.cy + 12, 16, 12, 6, self.c, i)

    def p_special(self):                                     # phun độc
        return [dict(body_p=8), dict(body_p=18, bob=0.02), dict(body_p=24, bob=0.04, walk=0.3), dict(body_p=-8, bob=-0.03), dict(body_p=-10, bob=-0.03, walk=0.3), dict(body_p=0)]

    def fx_special(self, f, b, i):
        if i >= 3:
            X.bolts(f, (b.lx + 22, b.cy + 4), (10, self.foot - 10), 5, 5, self.c, i, 18, "drop")
        if i >= 4:
            X.puffs(f, 34, self.foot - 12, 30, 12, 7, self.c, i)
        elif i:
            X.orb(f, b.lx + 22, b.cy + 8, 3 + 2 * i, self.c)

    def p_special_b(self):                                   # giăng lưới bẫy
        return [dict(body_p=-10 - 3 * i if i < 4 else -6, bob=0.03 * math.sin(i), walk=0.6, phase=i * 1.2) for i in range(6)]

    def pre_special_b(self, f, b, i):
        X.web(f, 70 - 4 * i, 92, (18, 40, 62, 72, 72, 60)[i], self.s if False else [self.c[0], self.d[1], self.d[2], self.s[3]], i, 9, 4, 0.9)

    def fx_special_b(self, f, b, i):
        for j in range(4):
            P.web_line(f, [(X.clampx(f, 24 + 34 * j), 160), (X.clampx(f, 10 + 44 * j), 110 - 8 * i)], self.d[2], 0.8)
        X.sparks(f, 70, 92, 60, 50, 5, self.c, i)

    def p_guard(self):
        return [dict(bob=-0.1, body_p=12 + 3 * math.sin(i), walk=0.15, phase=i) for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=24, bob=0.03), dict(body_p=34, roll=20, walk=1, phase=2), dict(body_p=-8, roll=-16, bob=-0.06, walk=0.6), dict(roll=12, bob=-0.08, walk=0.4, phase=3), dict(bob=-0.06, body_p=-6), dict(bob=-0.02)]

    def p_taunt(self):
        return [dict(body_p=28 + 6 * math.sin(i * 2.1), bob=0.06, walk=0.9, phase=i * 2.1) for i in range(6)]

    def p_enraged(self):
        return [dict(body_p=10 + 6 * math.sin(TAU * i / 6), bob=0.03 * math.cos(TAU * i / 6), walk=0.6, phase=TAU * i / 6 * 2) for i in range(6)]

    def fx_rage(self, f, b, i):
        for j in range(4):
            x = b.lx + 16 + 14 * j
            P.tube(f, [(x, b.cy + 10, 1.0), (x, b.cy + 18 + (i * 5 + j * 7) % 22, 2.2)], self.c[2:], self.c[0], tex="plain")


ALL = [VerdantSlime, BriarGoblin, HighwayBandit, FrostWisp, YetiBrute, SandWyrm, TombMummy, DrownedCorsair, LanternJelly, EmberImp, LavaSalamander, DuskBat, HollowWraith, CultAcolyte, VenomSpider, PrismMoth, StarSentinel]
