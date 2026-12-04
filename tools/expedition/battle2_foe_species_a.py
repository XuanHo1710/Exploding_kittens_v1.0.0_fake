"""Sheet tư thế thứ hai (battle2) của 8 loài quái mới đợt 014 ở vùng 1–4 (agent A). Gọi qua battle2_foe.py.

Dựng từ chính khung 3D của loài (rig_species_a.py, cùng máy quay và cỡ với sheet battle), rồi ép về bảng màu của
sheet battle đã có, nên phải dựng sheet battle (build_units.py) trước. 8 hàng giống mọi quái thường:
đi, lao, chiêu A, chiêu B, đỡ, choáng, khiêu khích, nổi giận. Hàng nào ứng với chiêu nào trong monster-moves.ts
ghi ở specs/014-expedition-bestiary/requests.md.

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/battle2_foe.py --only thorn_beetle,puffer_mine --preview server/tmp/agentA
"""

from __future__ import annotations

import math

import anims
import battle2_foe_fx as X
import battle2_foe_paint as P
from battle2_foe_monsters import TAU, Human, Monster

LEGS, mix = anims.LEGS, anims.mix

LEAF = [(28, 70, 36), (70, 150, 70), (150, 214, 110), (236, 252, 200)]
THORN = [(90, 30, 24), (184, 80, 60), (236, 150, 110), (255, 226, 200)]
POLLEN = [(120, 90, 20), (220, 180, 50), (255, 232, 120), (255, 252, 220)]
PETAL = [(130, 50, 90), (230, 130, 180), (252, 196, 224), (255, 240, 248)]
ICE = [(40, 78, 130), (96, 160, 220), (184, 226, 252), (252, 255, 255)]
AMBER = [(104, 60, 20), (200, 130, 50), (255, 196, 74), (255, 240, 190)]
VENOM = [(60, 70, 20), (130, 160, 40), (200, 230, 90), (246, 255, 200)]
SAND = [(150, 90, 30), (226, 170, 70), (255, 222, 130), (255, 250, 220)]
LAPIS = [(30, 50, 110), (60, 100, 190), (130, 170, 240), (230, 240, 255)]
VOLT = [(20, 60, 90), (40, 150, 190), (150, 240, 230), (240, 255, 220)]
SPARK = [(120, 100, 20), (230, 210, 60), (255, 250, 150), (255, 255, 235)]
SEA = [(20, 80, 90), (60, 170, 180), (150, 240, 228), (240, 255, 240)]
SPINE = [(140, 90, 30), (238, 190, 90), (255, 230, 150), (255, 252, 230)]


def _w(i):
    return TAU * i / 6


# ------------------------------------------------------------------ vùng 1 · bọ giáp gai


class ThornBeetle(Monster):
    uid = "thorn_beetle"
    fx = LEAF
    fx2 = THORN
    d_lunge = [6, 10, -2, -16, -12, -2]

    def p_move(self):                                        # bò sáu chân, mai nhún
        return [dict(phase=_w(i), walk=1.4, bob=0.02 * abs(math.sin(_w(i))), body_p=3 * math.sin(_w(i))) for i in range(6)]

    def p_lunge(self):                                       # horn_pry: cúi sừng xúc dưới rồi hất ngược lên
        return [dict(reach=0.6, bob=-0.03, body_p=-6), dict(reach=1.0, bob=-0.05, body_p=-10, walk=0.4, phase=1),
                dict(reach=0.4, sting=0.6, body_p=10, root_z=0.10, walk=1, phase=2), dict(sting=1.2, body_p=24, root_z=0.16, walk=1, phase=3.5),
                dict(sting=0.8, body_p=12, root_z=0.08, walk=0.5, phase=4.5), dict(sting=0.1, body_p=2)]

    def fx_lunge(self, f, b, i):
        if i == 1:
            self.feet(f, b, i, 26, 7)
        if i in (3, 4):
            X.slash(f, b.lx + 10, b.y0 + 30, 34, 120, 250, 7 - 2 * (i - 3), self.c, 0.8)
            P.debris(f, b.lx + 4, b.y0 + 24, 6, 26, 1.1, self.d, self.dark, i, 1.4, 2.6)

    def p_special(self):                                     # Bánh Xe Gai (curl_roll): cuộn tròn rồi lăn tới
        return [dict(curl=0.4, bob=-0.02), dict(curl=1.0, body_p=-30), dict(curl=1.0, body_p=-120, root_z=0.06),
                dict(curl=1.0, body_p=-210, root_z=0.12), dict(curl=1.0, body_p=-300, root_z=0.08), dict(curl=0.5, body_p=-10)]

    d_special = [0, 0, -10, -24, -14, 0]
    y_special = [0, 0, 0, 0, 0, 0]

    def pre_special(self, f, b, i):
        if i in (2, 3, 4):
            X.speed(f, b.cx + 10, b.x1 + 50, b.y0 + 8, b.y1 - 4, self.c, i, 6)

    def fx_special(self, f, b, i):
        if i in (2, 3, 4):
            X.dust(f, b.cx + 18, 40, 10, self.foot, self.d, i, 9)
            X.spikes(f, b.cx, b.cy, 18, 30, 6, 3, self.c2, i * 40, 360 + i * 40, i)
        if i == 4:
            X.impact(f, b.lx + 2, b.cy, 16, self.c2)

    def p_special_b(self):                                   # Mưa Gai Giáp: mở cánh cứng, bắn gai lên trời, gai rơi xuống
        return [dict(open=0.3, body_p=4), dict(open=1.0, body_p=10, bob=0.02), dict(open=1.0, body_p=14, bob=0.03, phase=1),
                dict(open=1.0, body_p=8, bob=0.01, phase=2), dict(open=0.6, body_p=4), dict(open=0.1)]

    def fx_special_b(self, f, b, i):
        if i in (1, 2):
            for j in range(4):
                x = b.cx - 12 + 8 * j
                P.spike(f, (x, b.y0 + 12), (x + 3 * (j - 1.5), b.y0 - 18 - 10 * i), 3, self.c2[1:], self.c2[0], j)
        if i >= 3:
            for j in range(7):
                x = 12 + 15 * j + 4 * math.sin(i + j)
                y = 30 + ((j * 37 + i * 29) % 110)
                P.spike(f, (x + 2, y - 12), (x, y + 6), 3, self.c2[1:], self.c2[0], j)
            X.dust(f, 54, 60, 10, self.foot, self.d, i, 8)

    def p_guard(self):                                       # cuộn nửa người, giấu đầu dưới mai
        return [dict(curl=0.5 + 0.08 * i if i < 4 else 0.75, bob=-0.05, body_p=-4, walk=0.15, phase=i) for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=22, bob=0.03, sting=0.6), dict(body_p=32, roll=18, walk=1, phase=2), dict(body_p=-6, roll=-14, bob=-0.05, walk=0.6),
                dict(roll=10, bob=-0.06, walk=0.4, phase=3), dict(bob=-0.04, body_p=-4), dict(bob=-0.01)]

    def p_taunt(self):                                       # shell_drop: chồm cao rồi dập mai xuống đất
        return [dict(body_p=12, walk=0.6, phase=1), dict(body_p=26, sting=0.8, bob=0.04, walk=1, phase=2), dict(body_p=34, sting=1.0, bob=0.06, walk=1, phase=3),
                dict(body_p=-10, bob=-0.05, reach=0.4), dict(body_p=-6, bob=-0.04, reach=0.3), dict(body_p=0)]

    def fx_taunt(self, f, b, i):
        if i == 3:
            X.impact(f, b.lx + 4, self.foot - 6, 18, self.c)
        if i in (3, 4):
            X.dust(f, b.cx, 70, 12, self.foot, self.d, i, 10)
            P.debris(f, b.cx, self.foot - 10, 8, 60, 1.0, self.d, self.dark, i, 1.6, 3)

    def p_enraged(self):
        return [dict(body_p=8 + 5 * math.sin(_w(i)), walk=0.6, phase=_w(i) * 2, sting=0.3 + 0.3 * math.sin(_w(i)), bob=0.02 * math.cos(_w(i))) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy - 6, 44, 20, 6, 6, self.c2, i, 0.5, "shard")


# ------------------------------------------------------------------ vùng 1 · tiên phấn hoa


class PollenSprite(Monster):
    uid = "pollen_sprite"
    air = 1
    fx = POLLEN
    fx2 = PETAL
    d_lunge = [6, 10, -6, -20, -14, -2]

    def p_move(self):                                        # bay lượn, cánh đập nhanh
        return [dict(flap=math.sin(_w(i) * 2), lean=12, lift=0.05 * math.sin(_w(i)), reach=0.2 * math.sin(_w(i)), phase=_w(i)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.sparks(f, b.x1 + 8, b.cy + 10, 20, 18, 5, self.c, i)

    def p_lunge(self):                                       # petal_darts: lùi lấy đà, phóng tới vung tay toả cánh hoa
        return [dict(flap=0.9, lean=-12, reach=-0.4, lift=0.04), dict(flap=-0.8, lean=-18, up=0.6, lift=0.06),
                dict(flap=0.6, lean=24, reach=1.2, lift=0.02), dict(flap=-0.4, lean=30, reach=1.6, jaw=1),
                dict(flap=0.8, lean=18, reach=1.0), dict(flap=0.2, lean=6)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.bolts(f, (b.lx + 8, b.cy - 4), (8, b.cy - 30 + 24 * (i - 3)), 5, 5, self.c2, i, 18, "leaf")
            X.impact(f, b.lx - 2, b.cy, 12, self.c)

    def p_special(self):                                     # drowse_puff: gom phấn thành quả cầu rồi thổi
        return [dict(flap=0.4, up=0.4, lean=-4), dict(flap=-0.6, up=1.0, lean=-10), dict(flap=0.8, up=1.0, lean=-14, lift=0.03),
                dict(flap=-0.2, reach=1.4, lean=16, jaw=1), dict(flap=0.6, reach=1.2, lean=18, jaw=1), dict(flap=0.0, lean=4)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orbit(f, b.hx, b.y0 - 6, 18 - 4 * i, 8, 6, 2, self.c, i, 0.8, "star")
            X.orb(f, b.hx, b.y0 - 8, 4 + 3 * i, self.c)
        if i >= 3:
            X.puffs(f, b.lx - 20 - 14 * (i - 3), b.cy, 22 + 6 * (i - 3), 16, 8, self.c, i)
            X.sparks(f, b.lx - 30, b.cy, 34, 24, 8, self.c2, i)

    def p_special_b(self):                                   # pollen_drift: xoay tròn, phấn hoa toả vòng
        return [dict(flap=math.sin(i * 2.2), up=0.3 + 0.12 * i if i < 5 else 0.5, roll=24 * math.sin(i * 1.05), lean=6 * math.cos(i), lift=0.02 + 0.015 * i) for i in range(6)]

    def pre_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 56, 22, 8, 4, self.c, i, 0.45, "star", front=False)

    def fx_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 56, 22, 8, 4, self.c, i, 0.45, "star", front=True)
        X.rings(f, b.cx, self.foot - 4, 58, 9, self.c2, i, 2)

    def p_guard(self):                                       # khép cánh che người
        return [dict(flap=-1.0 + 0.1 * math.sin(i), lean=-10, reach=-0.6, lift=-0.02, phase=i * 0.3) for i in range(6)]

    def p_stagger(self):
        return [dict(flap=-0.8, lean=-30, lift=0.02), dict(flap=1.0, lean=-46, roll=26), dict(flap=-0.4, lean=24, roll=-22, lift=-0.04),
                dict(flap=0.6, lean=16, roll=18, lift=-0.06), dict(flap=-0.4, lean=8, roll=-8, lift=-0.03), dict(flap=0.3, lean=4)]

    def p_taunt(self):                                       # xoay một vòng, giơ tay cười khúc khích
        return [dict(flap=1 if i % 2 else -0.4, up=0.8 if i in (1, 2, 3) else 0.2, roll=14 * math.sin(i * 1.4), lean=-6, jaw=i % 2, lift=0.05 * abs(math.sin(i))) for i in range(6)]

    def fx_taunt(self, f, b, i):
        X.sparks(f, b.cx, b.y0 + 4, 30, 14, 5, self.c2, i)

    def p_enraged(self):
        return [dict(flap=math.sin(_w(i) * 3), lean=10 * math.sin(_w(i)), up=0.5 + 0.3 * math.cos(_w(i)), jaw=1, lift=0.04 + 0.03 * math.cos(_w(i))) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 44, 32, 7, 4, self.c2, i, 0.5, "leaf")


# ------------------------------------------------------------------ vùng 2 · linh miêu băng


class FrostLynx(Monster):
    uid = "frost_lynx"
    fx = ICE
    y_lunge = [0, 2, -14, -6, 0, 0]
    d_lunge = [8, 12, -4, -18, -14, -2]

    def p_move(self):                                        # chạy nước kiệu, đuôi vẫy
        return [mix(anims.quad_walk(i, run=True), body_p=4 * math.sin(i), tail_wag=math.sin(_w(i))) for i in range(6)]

    def p_lunge(self):                                       # claw_trio: chồm tới cào ba nhát
        return [dict(bob=-0.06, body_p=-8, fl_k=40, fr_k=40, bl_k=60, br_k=60), dict(body_p=18, lift=0.10, fl=70, fr=60, bl=-40, br=-40, jaw=30),
                dict(body_p=22, lift=0.06, fl=90, fr=20, fl_k=30, jaw=40), dict(body_p=14, fl=20, fr=90, fr_k=30, jaw=40),
                dict(body_p=6, fl=80, fr=40, fl_k=20, jaw=20), dict(body_p=0, fl=10)]

    def fx_lunge(self, f, b, i):
        if i in (2, 3, 4):
            for s in (-8, 0, 8):
                X.slash(f, b.lx + 14, b.cy - 6 + s + 4 * (i - 3), 26, 150 + 20 * (i % 2), 250, 3.2, self.c, 0.7)
        if i == 3:
            X.impact(f, b.lx - 4, b.cy, 14, self.c)

    def p_special(self):                                     # snow_ambush: lủi xuống tuyết rồi phóng lên vồ
        return [dict(bob=-0.06, body_p=-6, head_p=-20), dict(bob=-0.16, body_p=-10, head_p=-30, fl_k=60, fr_k=60, bl_k=70, br_k=70),
                dict(bob=-0.28, body_p=-6, head_p=-30, fl_k=70, fr_k=70, bl_k=80, br_k=80), dict(body_p=30, lift=0.16, fl=80, fr=70, bl=-50, br=-40, jaw=50),
                dict(body_p=8, lift=0.04, fl=70, fr=60, jaw=40), dict(body_p=0, jaw=10)]

    y_special = [2, 10, 22, -8, 0, 0]

    def row_special(self):
        return self.row(self.p_special(), dxs=[0, 0, 0, -10, -16, -4], dys=self.y_special, pre=self.pre_special, post=self.fx_special)

    def fx_special(self, f, b, i):
        if i in (1, 2):
            f.a[f.Y > self.foot] = 0
            P.dust(f, b.cx, self.foot + 1, 50 + 10 * i, 14 + 4 * i, [self.c[1], self.c[2], self.c[3]], i, 12, floor=self.foot + 2)
        if i in (3, 4):
            P.debris(f, b.cx + 10, self.foot - 14, 10, 70, 1.3, self.c, self.dark, i, 1.6, 4)
            X.slash(f, b.lx + 10, b.cy, 30, 140, 250, 4, self.c, 0.8)

    def p_special_b(self):                                   # vồ đè (grab): nhảy cao, hai chân trước ghì xuống
        return [dict(bob=-0.08, body_p=-6, bl_k=70, br_k=70), dict(body_p=34, lift=0.20, fl=90, fr=80, bl=-50, br=-50, jaw=40),
                dict(body_p=10, lift=0.10, fl=60, fr=60, fl_k=50, fr_k=50, jaw=50), dict(body_p=-14, bob=-0.04, fl=40, fr=40, fl_k=70, fr_k=70, jaw=60, head_p=-20),
                dict(body_p=-16, bob=-0.05, fl=40, fr=40, fl_k=70, fr_k=70, jaw=50, head_p=-24), dict(body_p=-4, jaw=10)]

    d_special_b = [4, -4, -16, -22, -22, -8]
    y_special_b = [0, -20, -8, 0, 0, 0]

    def fx_special_b(self, f, b, i):
        if i in (3, 4):
            X.impact(f, b.lx + 6, self.foot - 8, 16 - 4 * (i - 3), self.c)
            X.wall(f, b.lx - 10, b.lx + 30, 22, self.foot, self.c, 5, i, 1.0 - 0.2 * (i - 3))

    def p_guard(self):                                       # rạp mình, tai cụp, gầm gừ
        return [dict(bob=-0.08, body_p=-4 + 2 * math.sin(i), head_p=-24, fl_k=50, fr_k=50, bl_k=50, br_k=50, jaw=20 + 10 * (i % 2), tail_wag=0.3 * math.sin(i)) for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=16, head_p=30, jaw=30, lift=0.02), dict(body_p=28, head_p=36, jaw=40, fl=50, fr=60, roll=14), dict(body_p=-8, bob=-0.06, bl_k=50, br_k=50, roll=-10),
                dict(body_p=-6, head_p=-20, bob=-0.06, roll=8), dict(body_p=-4, head_p=-14), dict(head_p=-6)]

    def p_taunt(self):                                       # crouch_feint: rạp thấp, vẫy đuôi, nhổm giả vồ rồi lùi
        return [dict(bob=-0.10, body_p=-8, head_p=-14, bl_k=70, br_k=70, tail_wag=1.2), dict(bob=-0.12, body_p=-10, head_p=-16, bl_k=74, br_k=74, tail_wag=-1.2),
                dict(body_p=16, lift=0.04, fl=40, fr=30, jaw=40), dict(body_p=4, bob=-0.02, jaw=40, tail_wag=1),
                dict(bob=-0.08, body_p=-8, head_p=-10, tail_wag=-1), dict(body_p=0, tail_wag=0.4)]

    d_taunt = [0, 0, -12, -4, 4, 0]

    def row_taunt(self):
        return self.row(self.p_taunt(), dxs=self.d_taunt, post=self.fx_taunt, ghosts=[(), (), (12,), (), (), ()])

    def fx_taunt(self, f, b, i):
        if i == 2:
            X.speed(f, b.cx + 8, b.x1 + 30, b.y0 + 10, b.y1 - 10, self.c, i, 5)
        if i in (0, 1):
            X.sparks(f, b.cx, b.y0 + 6, 26, 10, 4, self.c, i)

    def p_enraged(self):
        return [dict(body_p=6 + 4 * math.sin(_w(i)), head_p=10 * math.cos(_w(i)), jaw=36, tail_wag=1.6 * math.sin(_w(i)), bob=-0.02, fl_k=16 + 10 * math.sin(i), bl_k=16) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy - 8, 50, 22, 6, 6, self.c, i, 0.4, "shard")


# ------------------------------------------------------------------ vùng 2 · người đá băng hà


class GlacierGolem(Human):
    uid = "glacier_golem"
    fx = ICE
    y_lunge = [0, 2, 6, 0, 0, 0]

    def A(self, k):
        a = anims._arms(self.st, k)
        if k == "raise":                                     # giơ cả hai nắm đấm băng lên cao, dang chữ V
            a.update(rs_p=156, ls_p=156, rs_r=40, ls_r=40, re=10, le=10)
        return a

    def row_lunge(self):                                     # đấm chậm: không vạch tốc độ, không bóng kéo sau
        return self.row(self.p_lunge(), dxs=self.d_lunge, dys=self.y_lunge, post=self.fx_lunge)

    def p_move(self):                                        # bước nặng, thân lắc
        return [self.run(i, lean=6, lift=0.0) for i in range(6)]

    def fx_move(self, f, b, i):
        if i in (0, 3):
            self.feet(f, b, i, 30, 7)

    def p_lunge(self):                                       # slow_jabs: hai cú đấm thẳng chậm
        A = self.A
        return [mix(LEGS["wide"], A("windup"), twist=-30), mix(LEGS["lunge"], A("strike"), twist=10, lean=16, wind=1),
                mix(LEGS["lunge"], A("follow"), lean=12), mix(LEGS["wide"], A("windup"), twist=30, rs_p=60, ls_p=-10),
                mix(LEGS["lunge"], A("strike"), twist=-24, lean=18, ls_p=90, rs_p=10, wind=1), mix(LEGS["wide"], A("ready"))]

    d_lunge = [4, -6, -4, 2, -8, 0]

    def fx_lunge(self, f, b, i):
        if i in (1, 4):
            X.impact(f, b.lx - 2, b.ly, 16, self.c)
            P.debris(f, b.lx, b.ly, 6, 22, 0.8, self.c, self.dark, i, 1.4, 3)

    def p_special(self):                                     # glacier_smash: giơ hai tay thật lâu rồi nện xuống
        A = self.A
        return [mix(LEGS["wide"], A("windup")), mix(LEGS["wide"], A("raise"), lean=-8), mix(LEGS["wide"], A("raise"), lean=-14, lift=0.02),
                mix(LEGS["crouch"], A("strike"), lean=34, rs_p=40, ls_p=40, wind=1), mix(LEGS["crouch"], A("follow"), lean=30, rs_p=20, ls_p=20),
                mix(LEGS["wide"], A("ready"), lean=10)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.sparks(f, b.cx, b.y0 + 4, 26, 12, 5 + i, self.c, i)
        if i in (3, 4):
            k = 1.0 if i == 3 else 0.7
            X.impact(f, b.lx + 10, self.foot - 6, 20, self.c)
            X.wall(f, 8, b.lx + 30, 30 * k, self.foot, self.c, 6, i, 1.0)
            P.debris(f, b.lx + 10, self.foot - 16, 10, 70, 1.2, self.c, self.dark, i, 1.6, 4)

    def p_special_b(self):                                   # spike_row: dậm chân, hàng gai băng trồi về phía trước
        A = self.A
        return [mix(LEGS["wide"], A("guard"), lean=-4), mix(LEGS["lunge"], A("windup"), lean=-10, lift=0.04, rh_p=60, rk=70),
                mix(LEGS["wide"], A("strike"), lean=12, wind=0.6), mix(LEGS["wide"], A("follow"), lean=10),
                mix(LEGS["wide"], A("follow"), lean=8), mix(LEGS["wide"], A("ready"))]

    def fx_special_b(self, f, b, i):
        if i >= 2:
            reach = (0, 0, 0.35, 0.7, 1.0, 1.0)[i]
            x1 = b.cx - (b.cx - 8) * reach
            X.wall(f, x1, b.cx - 10, 34, self.foot, self.c, 3 + 2 * (i - 2), 7, (1.0, 1.0, 0.6)[min(2, i - 3)] if i > 2 else 0.8, lean=-0.3)
        if i == 2:
            X.dust(f, b.cx, 50, 12, self.foot, self.d, i, 10)

    def fx_taunt(self, f, b, i):                             # đấm ngực, băng vụn bắn ra
        if i in (2, 3):
            X.sparks(f, b.cx, b.cy - 10, 30, 20, 6, self.c, i)
        if i in (1, 2, 3, 4):
            X.waves(f, b.hx - 4, b.hy + 6, 200, 1 + (i > 1), 22, 11, self.c, i)

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 50, 30, 6, 7, self.c, i, 0.4, "shard")


# ------------------------------------------------------------------ vùng 3 · bọ cạp cồn cát


class DuneScorpion(Monster):
    uid = "dune_scorpion"
    fx = AMBER
    fx2 = VENOM
    d_lunge = [6, 8, -6, -16, -12, -2]

    def p_move(self):
        return [dict(phase=_w(i), walk=1.5, bob=0.02 * abs(math.sin(_w(i))), sting=0.2 * math.sin(_w(i))) for i in range(6)]

    def fx_move(self, f, b, i):
        if i % 3 == 0:
            self.feet(f, b, i, 26, 6)

    def p_lunge(self):                                       # claw_scissor: há hai càng rồi kẹp chéo
        return [dict(reach=0.2, pinch=1.0, body_p=-4), dict(reach=0.4, pinch=1.4, body_p=-8, walk=0.5, phase=1), dict(reach=1.2, pinch=1.2, body_p=6, walk=1, phase=2),
                dict(reach=1.4, pinch=-0.2, body_p=8, phase=3), dict(reach=1.0, pinch=0.0, body_p=2), dict(reach=0.2, pinch=0.4)]

    def fx_lunge(self, f, b, i):
        if i == 3:
            X.slash(f, b.lx + 8, b.cy - 6, 22, 200, 320, 4, self.c, 0.8)
            X.slash(f, b.lx + 8, b.cy + 10, 22, 40, 160, 4, self.c, 0.8)
            X.impact(f, b.lx + 2, b.cy + 2, 14, self.c)

    def p_special(self):                                     # pinch_sting: kẹp giữ bằng càng, đuôi chích qua đầu
        return [dict(reach=1.2, pinch=1.2), dict(reach=1.3, pinch=0.0, body_p=-4), dict(reach=1.0, pinch=0.0, sting=-0.6, body_p=-6),
                dict(reach=1.0, pinch=0.0, sting=1.4, body_p=-10), dict(reach=0.9, pinch=0.0, sting=1.2, body_p=-8), dict(reach=0.3, pinch=0.5, sting=0.2)]

    def fx_special(self, f, b, i):
        if i == 1:
            X.impact(f, b.lx + 4, b.cy + 4, 10, self.c)
        if i in (3, 4):
            X.impact(f, b.lx + 14, b.cy - 4, 14, self.c2)
            X.bolts(f, (b.lx + 14, b.cy), (b.lx, self.foot - 6), 4, 3, self.c2, i, 6, "drop")

    def p_special_b(self):                                   # chích liên hồi: đuôi mổ xuống ba lần, nọc văng
        return [dict(sting=-0.6, body_p=-4, pinch=0.6), dict(sting=1.3, body_p=-8), dict(sting=-0.3, body_p=-2, walk=0.3, phase=1),
                dict(sting=1.4, body_p=-10, walk=0.3, phase=2), dict(sting=-0.2, body_p=-2), dict(sting=1.2, body_p=-8)]

    def fx_special_b(self, f, b, i):
        if i in (1, 3, 5):
            X.impact(f, b.lx + 14, b.cy - 2, 12, self.c2)
            X.puffs(f, b.lx + 10, b.cy + 4, 14, 8, 3, self.c2, i)
        if i >= 2:
            X.bolts(f, (b.lx + 14, b.cy), (14, self.foot - 4), 3 + i // 2, 3, self.c2, i, 10, "drop")

    def p_guard(self):                                       # càng khép che mặt, đuôi giương
        return [dict(reach=0.6, pinch=-0.2, bob=-0.05, sting=0.4 + 0.1 * math.sin(i), walk=0.1, phase=i) for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=20, bob=0.03, sting=-0.4), dict(body_p=30, roll=18, walk=1, phase=2, pinch=1), dict(body_p=-8, roll=-14, bob=-0.05, walk=0.6),
                dict(roll=10, bob=-0.06, walk=0.4, phase=3, sting=-0.6), dict(bob=-0.04, body_p=-4), dict(bob=-0.01)]

    def p_taunt(self):                                       # tail_bluff: giương đuôi lắc, giả chích rồi thu
        return [dict(sting=0.6 * math.sin(i * 1.9), pinch=1.0 if i % 2 else 0.2, reach=0.4, body_p=10 + 4 * math.sin(i), walk=0.4, phase=i * 1.3) for i in range(6)]

    def fx_taunt(self, f, b, i):
        X.sparks(f, b.cx + 10, b.y0 + 8, 20, 10, 4, self.c, i)

    def p_enraged(self):
        return [dict(body_p=6 + 4 * math.sin(_w(i)), sting=0.6 * math.sin(_w(i) * 2), pinch=0.6 + 0.6 * math.cos(_w(i)), reach=0.5, walk=0.5, phase=_w(i) * 2) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.dust(f, b.cx, 60, 16, self.foot, self.c, i, 10)


# ------------------------------------------------------------------ vùng 3 · thần đèn cát


class SandDjinn(Monster):
    uid = "sand_djinn"
    air = 1
    fx = SAND
    fx2 = LAPIS
    d_lunge = [6, 10, -8, -20, -14, -2]

    def p_move(self):                                        # lướt, lốc cát xoáy
        return [dict(lean=10 + 4 * math.sin(i), lift=0.05 * math.sin(_w(i)), pulse=math.sin(_w(i)), phase=_w(i)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.puffs(f, b.x1 + 4, b.y1 - 10, 14, 10, 3, self.d, i, under=True)

    def p_lunge(self):                                       # lướt tới đấm thẳng
        return [dict(lean=-8, reach=0.0, lift=0.03), dict(lean=-14, reach=0.3, lift=0.05, pulse=0.6), dict(lean=24, reach=1.4, pulse=1),
                dict(lean=30, reach=1.6, pulse=1, jaw=1), dict(lean=20, reach=1.0), dict(lean=6)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.impact(f, b.lx - 2, b.cy - 6, 16 if i == 3 else 10, self.c)
            X.puffs(f, b.lx + 10, b.cy, 14, 10, 4, self.d, i)

    def p_special(self):                                     # dust_devil: giơ tay gọi lốc, ném lốc về phía trước
        return [dict(up=0.4, lean=-4, pulse=0.5), dict(up=1.0, lean=-10, pulse=1), dict(up=1.0, lean=-12, pulse=1.4),
                dict(reach=1.4, lean=18, pulse=1), dict(reach=1.2, lean=16), dict(lean=4)]

    def tornado(self, f, x, h, i, k=1.0):
        for j in range(6):
            y = self.foot - 4 - j * h / 6
            r = (8 + 4.5 * j) * k
            P.ring(f, x + 3 * math.sin(i * 1.3 + j), y, r, r * 0.28, 2.4, (self.c[0], self.c[1], self.c[2]), gap=40, rot=i * 40 + j * 50)
        X.puffs(f, x, self.foot - 6, 14 * k, 6, 4, self.d, i)

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orbit(f, b.cx, b.y0 - 4, 22, 7, 6, 3, self.c, i, 0.9)
        if i >= 3:
            self.tornado(f, max(26, b.lx - 22 - 16 * (i - 3)), 70 + 8 * (i - 3), i, 0.9)

    def p_special_b(self):                                   # sand_halo: dang tay xoay, vòng cát quanh người
        return [dict(reach=0.6 + 0.2 * math.sin(i), up=0.3, lean=4 * math.sin(i), pulse=1.0 + 0.4 * math.sin(i * 2), phase=i * 1.2, lift=0.02 * i) for i in range(6)]

    def pre_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 60, 20, 10, 4, self.c, i, 0.4, "orb", front=False)

    def fx_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 60, 20, 10, 4, self.c, i, 0.4, "orb", front=True)
        X.rings(f, b.cx, self.foot - 2, 62, 10, self.c, i, 2)

    def p_guard(self):                                       # khoanh tay, màn cát chắn trước
        return [dict(reach=0.0, lean=-8 + 3 * math.sin(i), pulse=0.3, phase=i * 0.4) for i in range(6)]

    def p_stagger(self):
        return [dict(lean=-30, lift=0.02), dict(lean=-44, roll=24, reach=0.6), dict(lean=24, roll=-18, lift=-0.04),
                dict(lean=16, roll=14, lift=-0.06), dict(lean=8, roll=-8, lift=-0.03), dict(lean=4)]

    def p_taunt(self):                                       # mirage_twin: cười lớn, hai bóng ảo hiện hai bên
        return [dict(lean=-6 - 2 * i if i < 4 else -4, jaw=i % 2, pulse=0.5 * math.sin(i), phase=i, lift=0.02) for i in range(6)]

    def pre_taunt(self, f, b, i):
        k = (0, 16, 34, 46, 46, 30)[i]
        if k:
            for s in (-1, 1):
                a = self.raw(dict(lean=-6, phase=i + s, pulse=0.5), s * k, 0, 0.9)
                m = (a > 0) & (f.Y.astype(int) % 3 == 0)                # sọc ngang như ảo ảnh hơi nóng
                f.paint(m, self.c[2])

    def row_taunt(self):
        return self.row(self.p_taunt(), pre=self.pre_taunt, post=self.fx_taunt)

    def fx_taunt(self, f, b, i):
        X.sparks(f, b.cx, b.y0 + 6, 34, 12, 4, self.c, i)

    def p_enraged(self):
        return [dict(lean=12 * math.sin(_w(i)), up=0.5 + 0.4 * math.cos(_w(i)), pulse=1.2 + 0.4 * math.sin(_w(i)), jaw=1, lift=0.04 + 0.03 * math.cos(_w(i)), phase=_w(i)) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 50, 32, 7, 4, self.c2, i, 0.5, "star")


# ------------------------------------------------------------------ vùng 4 · lươn điện vực sâu


class AbyssEel(Monster):
    uid = "abyss_eel"
    fx = VOLT
    fx2 = SPARK
    d_lunge = [8, 12, -4, -14, -10, 0]

    def p_move(self):                                        # trườn sóng
        return [dict(phase=_w(i), rise=-0.25 + 0.08 * math.sin(_w(i)), wave=0.10, head_p=12) for i in range(6)]

    def fx_move(self, f, b, i):
        if i % 2 == 0:
            X.sparks(f, b.cx + 10, b.cy + 8, 30, 10, 3, self.c, i)

    def p_lunge(self):                                       # coil_bite: rướn rồi đớp hai lần
        return [dict(rise=0.1, strike=-0.4, head_p=0, coil=0.4), dict(rise=0.3, strike=0.6, jaw=50, head_p=14), dict(rise=0.0, strike=1.1, jaw=5, head_p=20),
                dict(rise=0.2, strike=0.4, jaw=55, head_p=6), dict(rise=-0.1, strike=1.2, jaw=5, head_p=22), dict(strike=0.3, coil=0.2)]

    def fx_lunge(self, f, b, i):
        if i in (2, 4):
            X.impact(f, b.lx - 2, b.ly, 14, self.c)
            X.zigzag(f, (b.lx + 4, b.ly), (b.lx - 18, b.ly + 10), self.c2, i, 5, 1.4)

    def p_special(self):                                     # volt_line: cuộn tụ điện rồi phóng tia thẳng
        return [dict(coil=0.6, rise=0.0), dict(coil=1.0, rise=0.2, head_p=-6), dict(coil=1.0, rise=0.3, head_p=-10, jaw=20),
                dict(coil=0.6, rise=0.2, strike=0.4, jaw=60, head_p=8), dict(coil=0.6, rise=0.2, strike=0.4, jaw=60, head_p=8), dict(coil=0.3, jaw=10)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orbit(f, b.cx, b.cy, 40 - 8 * i, 20 - 4 * i, 5, 3, self.c2, i, 0.9, "star")
            X.zigzag(f, (b.cx - 20, b.cy), (b.cx + 20, b.cy - 10), self.c, i, 6, 1.2)
        if i in (3, 4):
            y = b.ly
            P.tube(f, [(b.lx + 2, y, 5.5 - (i - 3)), (8, y, 6.5 - (i - 3))], [self.c[1], self.c[2], self.c[3]], 0, tex="plain")
            X.zigzag(f, (b.lx, y), (8, y + 2), self.c2, i, 7, 1.4)
            X.impact(f, 12, y, 14, self.c2)

    def p_special_b(self):                                   # eel_wrap: quấn mục tiêu, điện giật
        return [dict(strike=0.6, rise=0.0, jaw=40), dict(strike=1.2, coil=0.4, rise=-0.2, jaw=50), dict(strike=1.2, coil=1.0, rise=-0.3, jaw=10),
                dict(strike=1.0, coil=1.0, rise=-0.3, jaw=10, phase=1), dict(strike=1.0, coil=1.0, rise=-0.3, jaw=30, phase=2), dict(strike=0.4, coil=0.4)]

    d_special_b = [0, -8, -14, -14, -14, -4]

    def fx_special_b(self, f, b, i):
        if i >= 2:
            X.rings(f, b.lx + 16, b.cy + 4, 24, 16, self.c, i, 2)
            for j in range(3):
                a = i * 1.7 + j * 2.1
                X.zigzag(f, (b.lx + 16, b.cy), (b.lx + 16 + 26 * math.cos(a), b.cy + 20 * math.sin(a)), self.c2, i + j, 4, 1.2)

    def p_guard(self):                                       # cuộn tròn, điện chạy quanh thân
        return [dict(coil=1.0, rise=-0.3, head_p=24, phase=i * 0.4, wave=0.03) for i in range(6)]

    def p_stagger(self):
        return [dict(rise=0.1, strike=-0.6, head_p=-30, jaw=40), dict(rise=0.2, strike=-0.9, head_p=-50, jaw=50, roll=14), dict(rise=-0.4, strike=-0.2, head_p=40, roll=-10),
                dict(rise=-0.5, head_p=44, roll=8), dict(rise=-0.4, head_p=30), dict(rise=-0.1, head_p=20)]

    def p_taunt(self):                                       # rướn cao, há miệng rít, điện lách tách
        return [dict(rise=0.4 + 0.1 * math.sin(i * 2), head_p=-14 + 10 * math.cos(i * 2), jaw=50 if i % 2 else 10, roll=6 * math.sin(i * 1.05), phase=i) for i in range(6)]

    def fx_taunt(self, f, b, i):
        if i % 2:
            X.zigzag(f, (b.hx, b.hy), (b.hx - 20, b.hy - 14), self.c2, i, 5, 1.2)
        X.sparks(f, b.cx, b.cy, 30, 20, 5, self.c, i)

    def p_enraged(self):
        return [dict(rise=0.15 + 0.1 * math.sin(_w(i)), strike=0.15 * math.cos(_w(i)), head_p=-4 + 8 * math.sin(i), jaw=40 + 14 * math.cos(i), phase=_w(i)) for i in range(6)]

    def fx_rage(self, f, b, i):
        for j in range(3):
            a = TAU * j / 3 + i * 1.1
            X.zigzag(f, (b.cx + math.cos(a) * 16, b.cy + math.sin(a) * 10), (b.cx + math.cos(a) * 54, b.cy + math.sin(a) * 36), self.c2, i + j, 7, 1.2)


# ------------------------------------------------------------------ vùng 4 · cá nóc thủy lôi


class PufferMine(Monster):
    uid = "puffer_mine"
    air = 1
    fx = SEA
    fx2 = SPINE
    d_lunge = [8, 12, -6, -20, -14, -2]

    def p_move(self):                                        # bơi nhấp nhô, phồng xẹp nhẹ
        return [dict(phase=_w(i), puff=0.5 + 0.12 * math.cos(_w(i)), squash=0.10 * math.cos(_w(i)), lift=0.04 * math.sin(_w(i))) for i in range(6)]

    def fx_move(self, f, b, i):
        if i % 2 == 0:
            X.orb(f, b.x1 + 8, b.y0 + 10 - 4 * i, 3, self.c)

    def p_lunge(self):                                       # puff_bump: phồng gai rồi húc
        return [dict(puff=0.7, squash=0.3), dict(puff=1.0, squash=0.5, phase=1), dict(puff=1.0, squash=-0.4, phase=2, jaw=1),
                dict(puff=1.1, squash=-0.2, phase=3, jaw=1), dict(puff=0.8, squash=0.4), dict(puff=0.55)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.impact(f, b.lx - 2, b.cy, 16 if i == 3 else 10, self.c2)

    def p_special(self):                                     # spine_burst: phồng căng hết cỡ rồi nổ gai ra mọi phía
        return [dict(puff=0.6), dict(puff=0.9, squash=0.1), dict(puff=1.25, squash=-0.1), dict(puff=1.3, jaw=1), dict(puff=0.4, squash=0.3, jaw=1), dict(puff=0.45)]

    def fx_special(self, f, b, i):
        if i == 2:
            X.sparks(f, b.cx, b.cy, 34, 30, 6, self.c, i)
        if i in (3, 4):
            X.spikes(f, b.cx, b.cy, 30 + 18 * (i - 3), 60 + 24 * (i - 3), 10, 3, self.c2, i * 18, 360 + i * 18, i)
            X.impact(f, b.cx, b.cy, 18, self.c2)

    def p_special_b(self):                                   # spine_rain: ngửa lên phun gai, gai rơi như mưa
        return [dict(puff=0.7, roll=-10), dict(puff=1.0, roll=-20, jaw=1, lift=0.04), dict(puff=0.9, roll=-24, jaw=1, lift=0.06),
                dict(puff=0.8, roll=-14, lift=0.04), dict(puff=0.7, roll=-6, lift=0.02), dict(puff=0.6)]

    def fx_special_b(self, f, b, i):
        if i in (1, 2):
            for j in range(4):
                x = b.cx - 9 + 6 * j
                P.spike(f, (x, b.y0 + 6), (x + 4 * (j - 1.5), b.y0 - 16 - 10 * i), 2.6, self.c2[1:], self.c2[0], j)
        if i >= 3:
            for j in range(7):
                x = 12 + 14 * j + 4 * math.sin(i + j)
                y = 26 + ((j * 41 + i * 31) % 118)
                P.spike(f, (x + 2, y - 10), (x, y + 6), 2.6, self.c2[1:], self.c2[0], j)
            X.rings(f, 54, self.foot - 2, 44, 8, self.c, i, 2)

    def p_guard(self):                                       # phồng tròn giữ nguyên, gai dựng
        return [dict(puff=1.0 + 0.06 * math.sin(i), squash=0.05 * math.cos(i), phase=i * 0.3) for i in range(6)]

    def p_stagger(self):
        return [dict(puff=0.9, roll=14), dict(puff=0.3, squash=0.5, roll=34), dict(puff=0.2, squash=0.6, roll=-24, lift=-0.04),
                dict(puff=0.3, roll=20, lift=-0.06), dict(puff=0.4, roll=-10, lift=-0.03), dict(puff=0.5)]

    def p_taunt(self):                                       # phồng xẹp liên tục, phun bong bóng
        return [dict(puff=(0.4, 1.1, 0.5, 1.2, 0.5, 0.8)[i], squash=(0.2, -0.1, 0.3, -0.1, 0.2, 0)[i], jaw=i % 2, roll=8 * math.sin(i * 1.05)) for i in range(6)]

    def fx_taunt(self, f, b, i):
        for j in range(3):
            X.rings(f, b.lx - 4 - 8 * j, b.cy - 6 - 10 * j - 3 * i % 9, 3 + j, 3 + j, self.c, i, 1, 0, 1.4)

    def p_enraged(self):
        return [dict(puff=1.0 + 0.2 * math.sin(_w(i)), squash=0.1 * math.cos(_w(i)), roll=6 * math.sin(_w(i)), jaw=1, phase=_w(i)) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.spikes(f, b.cx, b.cy, 34, 50, 8, 2.6, self.c2, i * 20, 360 + i * 20, i)


ALL = [ThornBeetle, PollenSprite, FrostLynx, GlacierGolem, DuneScorpion, SandDjinn, AbyssEel, PufferMine]
