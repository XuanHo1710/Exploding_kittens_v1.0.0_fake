"""Sheet tư thế thứ hai (battle2) của 6 loài quái mới vùng 5–7 đợt 014 (agent B). Gọi qua battle2_foe.py.

Mỗi sheet 8 hàng × 6 khung 192 px, theo POSE_ROWS_FOE:
    0 move       đi / bay / bò tới
    1 lunge      đánh thường (lao vào cắn, chém, quắp)
    2 special    chiêu A (đánh xa)
    3 special_b  chiêu B (diện rộng)
    4 guard      đỡ đòn
    5 stagger    trúng đòn, choáng
    6 taunt      khiêu khích
    7 enraged    nổi giận (thân sáng rực)
Khung dựng lại từ đúng rig của sheet battle (rig_species_b.py) rồi ép về bảng màu của `<id>-battle.png`, nên phải dựng
sheet battle trước. Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/battle2_foe.py --only magma_slug,ash_harpy --preview server/tmp/agentB
"""

from __future__ import annotations

import math

import anims
import battle2_foe_fx as X
import battle2_foe_paint as P
from battle2_foe_monsters import TAU, Flyer, Human, Monster, mix

EMBER = [(110, 22, 14), (220, 80, 24), (255, 160, 50), (255, 236, 150)]
STONE = [(40, 32, 36), (90, 78, 80), (150, 136, 130), (210, 200, 190)]
ASH = [(52, 48, 54), (110, 104, 108), (172, 166, 162), (232, 228, 222)]
SHADE = [(34, 20, 58), (100, 60, 168), (186, 140, 250), (246, 230, 255)]
SMOKE = [(24, 16, 40), (50, 38, 78), (80, 62, 112), (116, 94, 150)]
SOUL = [(44, 18, 66), (124, 60, 190), (214, 132, 255), (250, 226, 255)]
BONE = [(96, 86, 74), (170, 160, 140), (226, 218, 194), (252, 248, 236)]
AURORA_G = [(24, 70, 100), (60, 180, 180), (160, 246, 220), (240, 255, 250)]
AURORA_V = [(60, 40, 130), (140, 100, 230), (206, 170, 255), (250, 240, 255)]
GOLD = [(120, 70, 20), (214, 150, 40), (255, 214, 110), (255, 250, 220)]
CRYSTAL = [(120, 110, 80), (206, 198, 160), (246, 240, 210), (255, 255, 255)]


def _arc(t, x0, y0, x1, y1, h):
    """Điểm trên đường bay vồng: t 0..1 từ (x0, y0) tới (x1, y1), đỉnh cao hơn đường thẳng h px."""
    return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * h * t * (1 - t)


# ------------------------------------------------------------------ sên dung nham


class MagmaSlug(Monster):
    """Chiêu A phun dung nham, chiêu B vỏ nứt phun đá lửa; đỡ đòn rụt vào vỏ."""

    uid = "magma_slug"
    fx = EMBER
    fx2 = STONE
    d_lunge = [6, 10, -4, -18, -14, -2]

    def p_move(self):                                        # bò: thân co duỗi theo sóng
        return [dict(squash=0.22 + 0.42 * math.sin(TAU * i / 6), root_z=0.05 * math.sin(TAU * i / 6 - 0.9)) for i in range(6)]

    def fx_move(self, f, b, i):
        X.sparks(f, b.x1 - 10, self.foot - 8, 16, 8, 3, self.c, i, up=True)

    def p_lunge(self):                                       # co cụm rồi phóng thân dài ra cắn
        return [dict(squash=-0.5), dict(squash=-0.85, root_z=-0.04), dict(squash=1.1, root_z=0.10, jaw=1), dict(squash=1.3, root_z=0.12, jaw=1),
                dict(squash=0.6, jaw=0.4), dict(squash=0.1)]

    def fx_lunge(self, f, b, i):
        if i in (2, 3):
            X.flames(f, b.cx, b.x1 + 6, self.foot, 14, self.c, i, 5)
        if i in (3, 4):
            X.impact(f, b.lx, b.ly, 16 - 4 * (i - 3), self.c)

    def p_special(self):                                     # ngóc đầu, há miệng phun dung nham
        return [dict(squash=-0.3, jaw=0.3), dict(squash=-0.6, root_z=-0.04, jaw=0.5), dict(squash=0.2, jaw=1, lift=0.02), dict(squash=0.6, jaw=1),
                dict(squash=0.5, jaw=1), dict(squash=0.1, jaw=0.3)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orb(f, b.lx + 8, b.ly, 4 + 3 * i, self.c)
        if i >= 3:
            X.jet(f, (b.lx + 6, b.ly), (14, self.foot - 6), 5, (16, 14, 10)[i - 3], self.c, i, flame=True)
            X.flames(f, 6, 64, self.foot, (16, 24, 18)[i - 3], self.c, i, 6)

    def p_special_b(self):                                   # rụt mình, vỏ nứt phun đá lửa
        return [dict(squash=-0.4), dict(squash=-0.9, root_z=-0.03), dict(squash=-1.0, lift=0.04), dict(squash=-0.7, lift=0.02), dict(squash=-0.4), dict(squash=0.0)]

    def pre_special_b(self, f, b, i):
        if i >= 2:
            X.rings(f, b.cx, self.foot, 40 + 10 * (i - 2), 10 + 2 * (i - 2), self.c, i, 2, under=True)

    def fx_special_b(self, f, b, i):
        sx, sy = b.cx + 6, b.y0 + 10
        if i == 1:
            X.sparks(f, sx, sy, 16, 8, 5, self.c, i, up=True)
        if i >= 2:
            X.flames(f, sx - 16, sx + 16, sy + 8, 30 * (1.0, 1.0, 0.8, 0.5)[i - 2], self.c, i, 5)
            t = (i - 1) * 0.25
            for j, (ex, h) in enumerate(((-150, 40), (-90, 56), (60, 50), (90, 34))):
                x, y = _arc(t, sx, sy, sx + ex * 0.6, self.foot, h)
                x = X.clampx(f, x, 8)
                P.rock(f, x, y, 5, self.c2[1:], self.c2[0], j)
                X.orb(f, x, y, 2.4, self.c)

    def p_guard(self):                                       # rụt hẳn vào vỏ
        return [dict(squash=(-0.3, -0.8, -1.1, -1.2, -1.1, -0.9)[i]) for i in range(6)]

    def p_stagger(self):
        return [dict(squash=-0.6, jaw=0.6), dict(squash=0.6, roll=16, lift=0.06, jaw=1), dict(squash=-0.4, roll=-10), dict(squash=0.3, roll=8),
                dict(squash=-0.2, roll=-4), dict(squash=0.1)]

    def p_taunt(self):                                       # vươn cổ lắc râu mắt
        return [dict(squash=(-0.2, -0.6, 0.4, -0.6, 0.4, -0.2)[i], roll=(-6, 8, -8, 8, -8, 4)[i], jaw=1) for i in range(6)]

    def p_enraged(self):
        return [dict(squash=0.45 * math.sin(TAU * i / 6), root_z=0.04 * math.cos(TAU * i / 6), jaw=1) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.flames(f, b.cx - 20, b.cx + 26, b.y0 + 20, 22, self.c, i, 5, True)


# ------------------------------------------------------------------ chim tro than hồng


class AshHarpy(Flyer):
    """Đánh thường bổ nhào quắp móng; chiêu A quạt lông than; chiêu B lốc tro."""

    uid = "ash_harpy"
    fx = EMBER
    fx2 = ASH

    def fx_move(self, f, b, i):
        X.sparks(f, b.x1 - 8, b.cy + 6, 24, 18, 5, self.c, i)

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            for s in (-8, 0, 8):
                X.slash(f, b.lx + 16 + s, b.y1 - 12, 22, 100, 220, 4 - (i - 3), self.c, 0.8)
            X.impact(f, b.lx + 6, b.y1 - 6, 14 - 4 * (i - 3), self.c)

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.sparks(f, b.cx, b.cy, 40, 30, 6, self.c, i)
        if i >= 3:
            for j in range(4):
                x = X.clampx(f, b.lx - 10 - 34 * (i - 3) - 10 * j, 12)
                y = b.cy - 30 + 20 * j + 4 * math.sin(i + j)
                P.feather(f, (x + 14, y - 3), (x, y + 2), 4, self.c2[1:], self.c2[0])
                X.orb(f, x, y + 2, 2.6, self.c)

    def pre_special_b(self, f, b, i):
        X.puffs(f, b.cx, b.cy + 14, 50 + 4 * i, 22, (5, 7, 9, 9, 7, 5)[i], self.c2, i, under=True)

    def fx_special_b(self, f, b, i):
        X.orbit(f, b.cx, b.cy + 4, 58, 26, 6, 4, self.c, i, 0.8, "star", front=True)
        if 1 <= i <= 4:
            X.slash(f, b.cx, b.cy + 10, 62, 70 * i, 70 * i + 140, 6, self.c2, 0.35)

    def fx_rage(self, f, b, i):
        X.flames(f, b.cx - 30, b.cx + 30, b.y1 + 8, 16, self.c, i, 5)


# ------------------------------------------------------------------ sát thủ bóng đêm


class ShadeStalker(Human):
    """Đánh thường lướt bóng chém chéo hai dao; chiêu A phi dao lưỡi liềm; chiêu B phân thân bóng."""

    uid = "shade_stalker"
    fx = SHADE
    fx2 = SMOKE

    def p_move(self):                                        # khom người chạy rón
        return [self.run(i, lean=28, head_p=-12) for i in range(6)]

    def fx_move(self, f, b, i):
        X.puffs(f, b.x1 - 4, b.y1 - 6, 14, 6, 3, self.c2, i)

    def pre_lunge(self, f, b, i):
        if i in (2, 3):
            X.speed(f, b.cx + 6, b.x1 + 46, b.y0 + 10, b.y1 - 8, self.c, i, 6)
            X.puffs(f, b.x1 + 6, b.y1 - 12, 18, 8, 4, self.c2, i)

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.slash(f, b.lx + 20, b.cy - 6, 44, 120, 250, 10 - 4 * (i - 3), self.c)
            X.slash(f, b.lx + 24, b.cy + 6, 40, 290, 420, 8 - 3 * (i - 3), self.c)

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.sparks(f, b.hx, b.y0 + 4, 18, 10, 5, self.c, i)
        if i >= 3:
            for j, dy in enumerate((-16, 12)):
                x = X.clampx(f, b.lx - 14 - 36 * (i - 3) - 10 * j, 22)
                P.crescent(f, x, b.cy + dy, 14, 30 * i + 180 * j, 30 * i + 180 * j + 250, 5, [self.c[0], self.c[1], self.c[2], self.c[3]])

    def pre_special_b(self, f, b, i):                        # hai bóng phân thân đứng hai bên
        if 1 <= i <= 4:
            pose = self.p_lunge()[(2, 3, 3, 4)[i - 1]]
            for j, dx in enumerate((-48, 44)):
                a = self.raw({**pose, "phase": i + j}, dx * (0.5 + 0.17 * i), -2)
                m = a > 0
                odd = (f.X.astype(int) + f.Y.astype(int) + j) % 2 == 0
                f.paint(m & odd, self.c[1])
                f.paint(m & ~odd, self.c[0])

    def fx_special_b(self, f, b, i):
        if i in (3, 4):
            X.slash(f, b.cx, b.cy, 58, 140, 300, 11 - 4 * (i - 3), self.c, 0.6)
            X.slash(f, b.cx, b.cy - 6, 50, 320, 480, 9 - 3 * (i - 3), self.c, 0.6)
        if i in (0, 5):
            X.puffs(f, b.cx, b.y1 - 12, 36, 10, 6, self.c2, i)

    def fx_rage(self, f, b, i):
        X.puffs(f, b.cx, b.y1 - 6, 40, 10, 6, self.c2, i)
        X.orbit(f, b.cx, b.cy - 6, 40, 18, 4, 5, self.c, i, 0.6, "shard")


# ------------------------------------------------------------------ chó săn xương


class BoneHound(Monster):
    """Đánh thường vồ cắn; chiêu A tru gọi hồn (sọ ma bay); chiêu B đập chân cho gai xương trồi."""

    uid = "bone_hound"
    fx = SOUL
    fx2 = BONE
    y_lunge = [0, 2, -14, -4, 0, 0]

    def p_move(self):
        return [mix(anims.quad_walk(i, run=True), body_p=3 * math.sin(i), tail_wag=0.8 * math.sin(TAU * i / 6)) for i in range(6)]

    def p_lunge(self):                                       # chùng chân rồi vồ cắn
        return [dict(bob=-0.06, body_p=-8, fl_k=50, fr_k=50, bl_k=60, br_k=60, head_p=10), dict(bob=-0.10, body_p=-12, bl_k=70, br_k=70, head_p=14, jaw=20),
                dict(body_p=18, lift=0.22, fl=60, fr=50, bl=-50, br=-40, jaw=45, head_p=-10), dict(body_p=-6, lift=0.08, fl=50, fr=40, bl=-40, br=-40, jaw=55),
                dict(body_p=-12, jaw=10, fl=-10, head_p=16), dict(fl=10)]

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            for s in (-5, 5):
                P.spike(f, (b.lx + 12 + s, b.ly - 12), (b.lx + 9 + s, b.ly + 6), 3, self.c2[1:], self.c2[0])
            X.impact(f, b.lx, b.ly, 16 - 4 * (i - 3), self.c)

    def p_special(self):                                     # ngửa cổ tru
        return [dict(body_p=6, neck_p=10, head_p=-6), dict(body_p=14, neck_p=28, head_p=-24, jaw=20), dict(body_p=18, neck_p=36, head_p=-34, jaw=50, bl_k=30, br_k=30),
                dict(body_p=18, neck_p=36, head_p=-36, jaw=55, bl_k=30, br_k=30), dict(body_p=12, neck_p=26, head_p=-26, jaw=40), dict(body_p=4, neck_p=8, jaw=10)]

    def fx_special(self, f, b, i):
        if i >= 2:
            X.waves(f, b.hx, b.hy, 235, (2, 3, 3, 2)[i - 2], 14, 10, self.c, i, 30)
            for j in range(3):                               # sọ ma bay lên rồi lao tới
                t = min(1.0, (i - 2) * 0.3 + 0.12 * j)
                x, y = _arc(t, b.cx - 10 + 20 * j, b.y1 - 8, 14 + 18 * j, b.y0 + 4, 30)
                X.orb(f, X.clampx(f, x, 10), max(10, y), 6, self.c)
                f.paint(f.ell(X.clampx(f, x, 10) - 2, max(10, y) - 1, 1.2, 1.2), self.c[0])
                f.paint(f.ell(X.clampx(f, x, 10) + 2, max(10, y) - 1, 1.2, 1.2), self.c[0])

    def p_special_b(self):                                   # đứng hai chân sau rồi giáng xuống
        return [dict(body_p=10, fl=-20, fr=-20), dict(body_p=26, fl=-40, fr=-30, fl_k=60, fr_k=60, head_p=-10, lift=0.04), dict(body_p=-10, fl=30, fr=24, jaw=40),
                dict(body_p=-14, bob=-0.06, fl=30, fr=30, jaw=50), dict(body_p=-8, bob=-0.04, jaw=30), dict(body_p=-2)]

    def fx_special_b(self, f, b, i):
        if i >= 2:
            k = (0.6, 1.0, 0.9, 0.6)[i - 2]
            X.wall(f, 6, b.lx + 10, 46 * k, self.foot + 2, self.c2, 7, 4, lean=-0.2)
            X.dust(f, b.lx + 10, 60, 12, self.foot + 2, self.d, i, 10)
            X.sparks(f, 40, self.foot - 20, 40, 20, 5, self.c, i, up=True)

    def p_guard(self):                                       # cúi thấp, xù lưng
        return [dict(bob=-0.07, body_p=-5 + 2 * math.sin(i), head_p=-24, neck_p=-20, fl_k=50, fr_k=50, bl_k=50, br_k=50, jaw=10 + 8 * (i % 2), tail_wag=0.2 * math.sin(i))
                for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=16, head_p=30, jaw=30, lift=0.02), dict(body_p=28, head_p=36, jaw=40, fl=50, fr=60, fl_k=40, roll=14),
                dict(body_p=-8, bob=-0.06, bl_k=50, br_k=50, roll=-10), dict(body_p=-6, head_p=-20, bob=-0.06, roll=8), dict(body_p=-4, head_p=-14), dict(head_p=-6)]

    def p_taunt(self):                                       # gầm gừ, cắn đớp
        return [dict(body_p=-6 + 3 * math.sin(i * 2), head_p=-10 + 8 * math.cos(i * 2), neck_p=-6, jaw=(10, 45, 15, 50, 10, 40)[i], fl=10 * math.sin(i * 2),
                     tail_wag=0.3 * math.sin(i * 2)) for i in range(6)]

    def p_enraged(self):
        return [dict(body_p=6 + 4 * math.sin(TAU * i / 6), head_p=8 * math.cos(TAU * i / 6), jaw=36, tail_wag=1.2 * math.sin(TAU * i / 6), bob=-0.02,
                     fl_k=16 + 10 * math.sin(i), bl_k=16) for i in range(6)]

    def fx_rage(self, f, b, i):
        X.flames(f, b.cx - 20, b.x1 - 14, b.y0 + 22, 20, self.c, i, 5, True)


# ------------------------------------------------------------------ cá đuối cực quang


class AuroraRay(Flyer):
    """Đánh thường lướt sát cắt bằng mép cánh; chiêu A rèm cực quang bắn băng; chiêu B mưa kim băng."""

    uid = "aurora_ray"
    fx = AURORA_G
    fx2 = AURORA_V

    def fx_move(self, f, b, i):
        X.sparks(f, b.x1 - 6, b.cy, 26, 16, 5, self.c2 if i % 2 else self.c, i)

    def fx_lunge(self, f, b, i):
        if i in (3, 4):
            X.slash(f, b.cx, b.cy + 8, 64, 150, 300, 9 - 3 * (i - 3), self.c, 0.35)
            X.sparks(f, b.lx + 10, b.cy + 10, 26, 12, 6, self.c2, i)

    def pre_special(self, f, b, i):
        if i >= 1:
            X.aurora(f, 4, 4 + (0, 30, 44, 54, 48, 36)[i], self.c if i % 2 else self.c2, i)

    def fx_special(self, f, b, i):
        if i >= 3:
            X.bolts(f, (b.lx + 8, b.cy), (14, self.foot - 20), 3, 4, self.c, i, 20, "shard")

    def fx_special_b(self, f, b, i):
        for j in range(6):
            x = X.clampx(f, 16 + 30 * j + 6 * math.sin(i + j), 10)
            y = 14 + (i * 26 + j * 37) % 120
            P.spike(f, (x + 2, y - 14), (x, y), 3, self.c[1:], self.c[0], j)
        if i >= 3:
            X.wall(f, 10, 180, (26, 34, 22)[i - 3], self.foot + 2, self.c, 9, 6)

    def fx_rage(self, f, b, i):
        X.rings(f, b.cx, b.cy, 70, 30, self.c2, i, 2, 34, 2)


# ------------------------------------------------------------------ bọ ngựa pha lê


class CrystalMantis(Monster):
    """Đánh thường chém kéo hai lưỡi hái; chiêu A phóng lưỡi liềm sáng; chiêu B cắm lưỡi xuống đất, pha lê trồi."""

    uid = "crystal_mantis"
    fx = GOLD
    fx2 = CRYSTAL

    def p_move(self):
        return [dict(phase=TAU * i / 6, walk=1.6, bob=0.02 * abs(math.sin(TAU * i / 6)), reach=0.12 * math.sin(TAU * i / 6), body_p=3 * math.sin(TAU * i / 6))
                for i in range(6)]

    def p_lunge(self):                                       # giơ lưỡi hái ra sau rồi chém kéo
        return [dict(reach=-0.4, body_p=6), dict(reach=-0.6, body_p=10, walk=0.4), dict(reach=0.9, body_p=-8, root_z=0.06, walk=1, phase=2),
                dict(reach=1.25, pinch=0.5, body_p=-12, root_z=0.08), dict(reach=0.6, pinch=1.0, body_p=-6), dict(reach=0.1)]

    def fx_lunge(self, f, b, i):
        if i in (2, 3):
            X.slash(f, b.lx + 22, b.cy - 6, 40, 110, 240, 9 - 3 * (i - 2), self.c2)
            X.slash(f, b.lx + 26, b.cy + 6, 36, 130, 260, 7 - 2 * (i - 2), self.c2)
        if i == 3:
            X.impact(f, b.lx + 4, b.cy, 14, self.c)

    def p_special(self):                                     # vung chéo hai lưỡi, phóng vệt sáng
        return [dict(reach=-0.3, sting=0.3), dict(reach=-0.6, sting=0.6, body_p=10), dict(reach=1.2, sting=0.4, body_p=-6, root_z=0.05), dict(reach=1.0, pinch=0.3, body_p=-8),
                dict(reach=0.5, pinch=0.6, body_p=-4), dict(reach=0.0)]

    def fx_special(self, f, b, i):
        if i == 1:
            X.sparks(f, b.cx - 6, b.y0 + 10, 20, 10, 5, self.c, i)
        if i >= 2:
            for j in range(2):
                x = X.clampx(f, b.lx - 4 - 40 * (i - 2) - 14 * j, 22)
                P.crescent(f, x, b.cy - 4 + 12 * j, 20, 110, 250, 7 - j, [self.c[0], self.c[1], self.c2[2], self.c2[3]], squash=1.2)

    def p_special_b(self):                                   # cắm hai lưỡi xuống đất
        return [dict(reach=-0.5, body_p=12), dict(reach=-0.6, body_p=16, sting=0.5), dict(reach=1.3, body_p=-18, root_z=0.04), dict(reach=1.3, body_p=-20, pinch=0.2),
                dict(reach=1.1, body_p=-14), dict(reach=0.3, body_p=-2)]

    def fx_special_b(self, f, b, i):
        if i >= 2:
            k = (0.6, 1.0, 0.9, 0.6)[i - 2]
            X.wall(f, 6, b.lx + 20, 60 * k, self.foot + 2, self.c2, 7, 8, lean=-0.15)
            X.wall(f, b.cx + 10, 184, 34 * k, self.foot + 2, self.c2, 4, 9, lean=0.2)
            X.sparks(f, b.lx, self.foot - 30, 50, 24, 6, self.c, i, up=True)

    def p_guard(self):                                       # gập hai lưỡi bắt chéo trước ngực
        return [dict(reach=0.1 + 0.1 * (i == 0), pinch=1.0, body_p=8 + 2 * math.sin(i), bob=-0.02, walk=0.15, phase=i) for i in range(6)]

    def p_stagger(self):
        return [dict(body_p=20, reach=-0.3), dict(body_p=30, roll=18, reach=-0.5, walk=1, phase=2), dict(body_p=-8, roll=-14, bob=-0.05, walk=0.6),
                dict(roll=10, bob=-0.06, walk=0.4, phase=3), dict(bob=-0.04, body_p=-4, pinch=0.5), dict(bob=-0.02)]

    def p_taunt(self):                                       # dựng bụng, khua lưỡi hái
        return [dict(reach=(0.9, -0.3, 0.9, -0.3, 0.9, 0.2)[i], pinch=(0, 0.8, 0, 0.8, 0, 0.4)[i], sting=0.7, body_p=14 + 4 * math.sin(i)) for i in range(6)]

    def p_enraged(self):
        return [dict(reach=0.5 + 0.4 * math.sin(TAU * i / 6), pinch=0.5 + 0.5 * math.cos(TAU * i / 6), sting=0.5, body_p=8 + 4 * math.sin(i), walk=0.6, phase=TAU * i / 3)
                for i in range(6)]

    def fx_rage(self, f, b, i):
        X.orbit(f, b.cx, b.cy, 50, 22, 6, 6, self.c2, i, 0.6, "shard")


ALL = [MagmaSlug, AshHarpy, ShadeStalker, BoneHound, AuroraRay, CrystalMantis]
