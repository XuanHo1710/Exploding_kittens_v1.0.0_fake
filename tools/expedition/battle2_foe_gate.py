"""20 Gác Cổng: mỗi loài một cách lao và hai chiêu riêng. Dựng từ khung vẽ tay cũ bằng khớp mềm (battle2_foe_soft). Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import battle2_foe_fx as X
import battle2_foe_paint as P
from battle2_foe_soft import K, Soft

ICE = [(34, 74, 138), (92, 160, 222), (180, 226, 250), (250, 254, 255)]
FIRE = [(120, 24, 14), (222, 82, 22), (255, 168, 48), (255, 240, 160)]
TIDE = [(18, 52, 92), (38, 116, 160), (112, 200, 218), (234, 252, 250)]
VIOLET = [(48, 18, 84), (112, 48, 172), (192, 124, 238), (246, 222, 255)]
LEAF = [(28, 60, 22), (72, 128, 40), (150, 200, 78), (232, 248, 176)]
SAND = [(104, 72, 34), (180, 136, 68), (230, 194, 116), (252, 240, 196)]
STEEL = [(52, 52, 70), (112, 116, 140), (188, 192, 212), (250, 250, 255)]
VENOM = [(58, 28, 92), (120, 60, 168), (164, 214, 92), (236, 252, 180)]


class AbyssSerpent(Soft):
    uid = "abyss_serpent"
    fx = TIDE
    air = 1
    lunge = "lash"
    h = dict(head=(45, 100), snout=(38, 112), crest=(75, 48), neck=(98, 66), chest=(92, 120), base=(105, 158), coil=(150, 148), tm=(168, 92), tail=(150, 28))

    def p_move(self):                                        # trườn: cổ và đuôi lượn ngược pha
        out = []
        for i in range(6):
            t = math.tau * i / 6
            out.append(dict(head=9 * math.sin(t), tail=-11 * math.sin(t + 0.8), h=dict(neck=(5 * math.cos(t), 4 * math.sin(t)), coil=(3 * math.sin(t), 0), tm=(6 * math.cos(t + 1), 0)), wave=(2, 0.07, t), dx=3 * math.cos(t)))
        return out

    def fx_move(self, f, b, i):
        X.rings(f, b.cx, 162, 56 + 3 * (i % 3), 7, self.c, i, 2, under=True)

    def hit(self, f, b, i):
        X.impact(f, b.lx + 4, b.ly, 20 - 8 * (i - 3), self.c)

    def p_special(self):                                     # nín hơi rồi phun nước
        return [dict(head=8, tail=8), K(1, 1, bend=4), K(1, 2, bend=5, dx=3), K(1, 3, dx=4), K(1, 3, dx=6, sx=0.97, bend=-2), K(1, 4)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orbit(f, b.x0 + 24, b.y0 + 40, 22, 18, 6, 4, self.c, i, 0.8)
        if i in (3, 4):
            X.jet(f, (34, 112), (8, 150), 6, 16, self.c, i)
            X.dust(f, 26, 40, 16, 164, self.c[1:], i, 10)

    def p_special_b(self):                                   # quật đuôi dựng xoáy nước
        return [dict(tail=-14, head=-5), dict(tail=-26, head=-8, bend=3), dict(tail=14, head=6, bend=-4), dict(tail=20, head=8, bend=-6), dict(tail=8, bend=-2), dict(tail=-8)]

    def fx_special_b(self, f, b, i):
        if i >= 1:
            k = (0, 0.4, 0.8, 1, 0.9, 0.5)[i]
            for j in range(6):                               # vòi rồng nước trước mặt
                y = 158 - 20 * j * k
                X.rings(f, 34 + 4 * math.sin(i + j), y, 12 + 4 * j, 5 + j * 0.6, self.c, i + j, 1, 40, 3)
            X.sparks(f, 34, 160, 34, 110 * k, 10, self.c, i, up=True)
        if i in (2, 3):
            X.slash(f, 120, 70, 70, 250 - 30 * i, 350, 12, self.c)

    def fx_rage(self, f, b, i):
        X.spikes(f, 96, 64, 26, 56, 7, 5, self.c, 200, 340, 2)
        X.sparks(f, 96, 160, 80, 120, 10, self.c, i, up=True)


class AuroraLeft(Soft):
    uid = "aurora_archon_left"
    fx = [(58, 28, 120), (116, 72, 210), (166, 200, 255), (240, 250, 255)]
    gait = "step"
    lunge = "charge"
    h = dict(head=(100, 42), chest=(104, 72), hip=(105, 104), hl=(84, 104), wtip=(28, 148), wr=(150, 72), fl=(76, 158), fr=(146, 148), kl=(88, 122), kr=(136, 120), wing=(78, 82), wing2=(160, 90))

    def hit(self, f, b, i):                                  # mũi thương thọc dài
        P.spike(f, (b.lx + 24, b.ly - 2), (max(3, b.lx - 16), b.ly), 7, self.c[1:], self.c[0], 1)
        X.impact(f, max(12, b.lx - 4), b.ly, 16 - 5 * (i - 3), self.c)

    def p_special(self):                                     # xoay thương gọi cực quang
        return [dict(weap=8, crouch=3), K(2, 1, dx=2, bend=2), K(2, 2, bend=3), K(2, 3, bend=-2), K(1, 4, bend=-4), K(1, 5, bend=2)]

    def pre_special(self, f, b, i):
        k = (0.2, 0.5, 0.9, 1, 1, 0.5)[i]
        X.aurora(f, 8, 12 + 92 * k, self.c, i)                # rèm cực quang

    def fx_special(self, f, b, i):
        X.sparks(f, 96, 110, 84, 60, 10, self.c, i)

    def p_special_b(self):                                   # ba nhát thương liên hoàn
        return [K(1, 1, dx=8, bend=4), K(1, 2, dx=4), K(1, 3, dx=2), K(1, 2, dx=6, bend=-5), K(1, 3, dx=0, dy=-4, r=6, o=(110, 130)), K(1, 4)]

    def fx_special_b(self, f, b, i):
        if i in (1, 2, 3, 4):
            for j in range(3):
                y = b.ly - 22 + 20 * j + 5 * math.sin(i * 2 + j)
                P.spike(f, (b.lx + 26, y), (max(4, b.lx - 14 + 5 * ((i + j) % 3)), y + 3), 4, self.c[1:], self.c[0], j)
        if i in (2, 4):
            X.impact(f, b.lx, b.ly, 18, self.c)

    def fx_rage(self, f, b, i):
        X.orbit(f, 108, 78, 74, 40, 8, 6, self.c, i, 0.4, "shard")


class AuroraRight(Soft):
    uid = "aurora_archon_right"
    fx = [(74, 40, 130), (150, 96, 214), (216, 178, 250), (255, 248, 255)]
    gait = "heavy"
    lunge = "slide"
    h = dict(head=(98, 42), chest=(100, 70), hip=(105, 105), hl=(68, 100), wtip=(20, 146), sh=(140, 95), fl=(68, 156), fr=(138, 160), kl=(82, 118), kr=(128, 130), wing=(150, 40), wing2=(178, 90))

    def hit(self, f, b, i):                                  # húc khiên rồi chém
        X.dome(f, b.lx + 34, b.cy, 38, 50, self.c, i)
        self.arc(f, b.lx + 30, b.cy, 44, 130, 235, 11 - 4 * (i - 3), self.c)

    def p_special(self):                                     # giơ kiếm gọi cột sáng
        return [dict(weap=8), K(2, 0, bend=2), K(2, 1, bend=3), K(2, 1, bend=5, dx=2), K(1, 2, bend=-4, dx=2), K(1, 4, bend=-2)]

    def pre_special(self, f, b, i):
        if i >= 2:
            for j in range(4):
                x = 20 + 30 * j
                w = (3, 6, 9, 5)[i - 2]
                for q, c in ((1, self.c[1]), (0.7, self.c[2]), (0.35, self.c[3])):
                    f.paint((abs(f.X - x) < w * q) & (f.Y < 162) & (f.Y > 4 + 10 * (j % 2)), c)

    def fx_special(self, f, b, i):
        if i >= 2:
            for j in range(4):
                X.impact(f, 20 + 30 * j, 158, 10 + 4 * (i % 2), self.c)
        else:
            X.impact(f, 24 + 4 * i, 140 - 20 * i, 10 + 6 * i, self.c)

    def p_special_b(self):                                   # dậm khiên sóng xung kích
        return [K(3, 1, dx=2), K(2, 2, bend=4, dy=-4), K(2, 1, dy=-8, bend=4), K(3, 2, bend=-3), K(3, 2, bend=-5, sy=0.96), K(3, 1, bend=2)]

    def fx_special_b(self, f, b, i):
        if i >= 3:
            q = i - 3
            X.rings(f, 100, 160, 50 + 18 * q, 10 + 3 * q, self.c, i, 3, 36, 4)
            X.wall(f, 8, 72, 40 - 8 * q, 162, self.c, 6, 3)
            X.dust(f, 96, 84, 11, 162, self.d, i, 12)

    def fx_rage(self, f, b, i):
        X.orbit(f, 100, 60, 70, 46, 10, 6, self.c, i, 0.35, "leaf")


class CinderDrake(Soft):
    uid = "cinder_drake"
    fx = FIRE
    gait = "heavy"
    lunge = "pounce"
    h = dict(head=(35, 90), neck=(60, 65), chest=(75, 105), hip=(130, 100), back=(100, 70), fl=(40, 145), fr=(85, 158), br=(140, 145), wing=(110, 34), wing2=(160, 80), tail=(170, 112), tm=(150, 128))

    def hit(self, f, b, i):
        X.flames(f, b.lx - 4, b.lx + 40, self.face, 22, self.c, i, 4)
        X.impact(f, b.lx + 4, b.ly, 16, self.c)

    def p_special(self):                                     # phun lửa
        return [dict(head=7, crouch=3), K(2, 1, bend=3), K(2, 2, bend=4), K(1, 3, dx=4), K(1, 3, dx=6, bend=-3), K(1, 4)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.orb(f, (34, 52, 40)[i], (50, 46, 44)[i], 5 + 3 * i, self.c)
        if i in (3, 4):
            X.jet(f, (34, 96), (8, 140), 6, 18, self.c, i)
            X.flames(f, 6, 62, 164, 24, self.c, i, 5)

    def p_special_b(self):                                   # quạt cánh bão lửa
        return [dict(wing=-16, crouch=5), dict(wing=-30, crouch=8, head=-4), dict(wing=24, crouch=-4, dy=-8, h=dict(wing2=(8, 22))), K(2, 2, dy=-6), dict(wing=-20, crouch=3, head=5), dict(wing=14, crouch=2)]

    def fx_special_b(self, f, b, i):
        if i >= 2:
            for j in range(3):
                X.slash(f, 120 - 24 * (i - 2) - 18 * j, 96, 52, 130, 235, 9, self.c)
            X.sparks(f, 70, 110, 70, 50, 14, self.c, i)
            X.flames(f, 8, 120 - 20 * (i - 2), 164, 18, self.c, i, 7)

    def fx_rage(self, f, b, i):
        X.flames(f, 66, 128, b.y0 + 50, 26, self.c, i, 6, True)
        X.flames(f, 10, 180, 164, 16, self.c, i + 3, 9)


class CoralWarden(Soft):
    uid = "coral_warden"
    fx = [(96, 28, 62), (190, 70, 106), (244, 156, 168), (255, 238, 232)]
    fx2 = TIDE
    gait = "step"
    lunge = "slide"
    h = dict(head=(96, 38), chest=(100, 65), hip=(105, 95), hl=(70, 85), wtip=(38, 112), sh=(148, 85), fl=(84, 142), fr=(154, 158), kl=(85, 112), kr=(135, 118))

    def hit(self, f, b, i):
        for s in (-7, 0, 7):
            P.spike(f, (b.lx + 22, b.ly + s), (max(3, b.lx - 12), b.ly + s * 1.4), 3.4, self.c2[1:], self.c2[0], 1)

    def p_special(self):                                     # mọc rặng san hô
        return [dict(weap=10, crouch=4), K(2, 1, bend=2), K(2, 3, bend=3), K(1, 2, bend=-6), K(1, 4, bend=-5), K(1, 0)]

    def fx_special(self, f, b, i):
        if i >= 2:
            k = (0.4, 0.8, 1, 0.7)[i - 2]
            X.vines(f, (30, 162), 4, 56 * k, self.c, 2, -150, -30, 5)
            X.vines(f, (66, 164), 3, 34 * k, self.c, 4, -140, -40, 4)
            X.sparks(f, 44, 130, 40, 40, 6, self.c2, i)

    def p_special_b(self):                                   # nước xoáy quanh vỏ sò
        return [K(3, 1), K(3, 2, bend=2), K(2, 2, dy=-6, r=8, o=(110, 110)), K(1, 2, r=-6, o=(110, 120)), K(1, 3, sx=0.96), K(1, 4, bend=3)]

    def fx_special_b(self, f, b, i):
        X.slash(f, 100, 112, 80, 60 * i, 60 * i + 200, 13, self.c2, 0.36)
        X.slash(f, 100, 84, 66, 60 * i + 180, 60 * i + 330, 9, self.c2, 0.36)
        X.sparks(f, 100, 110, 84, 50, 10, self.c2, i)

    def fx_rage(self, f, b, i):
        X.vines(f, (148, 66), 5, 40, self.c, i, -120, 20, 4)


class DuneScorpio(Soft):
    uid = "dune_scorpio"
    fx = VENOM
    fx2 = SAND
    gait = "stalk"
    lunge = "lash"
    h = dict(cl=(45, 112), clt=(30, 150), cr=(100, 125), crt=(76, 158), chest=(85, 95), back=(120, 75), hip=(142, 85), tm=(158, 42), tail=(122, 22), l1=(150, 145), l2=(178, 126), l3=(160, 132), l0=(72, 70))

    def p_move(self):
        out = []
        for i in range(6):
            t = math.tau * i / 6
            w = lambda p, a=6, l=8: (a * math.cos(t + p), -l * max(0, math.sin(t + p)))
            out.append(dict(tail=5 * math.sin(t), h=dict(l1=w(0), l2=w(2.1), l3=w(4.2), l0=w(1), clt=w(3, 4, 5), crt=w(0.5, 4, 5)), dy=-1.5 * abs(math.sin(t)), dx=2 * math.cos(t)))
        return out

    def hit(self, f, b, i):                                  # kẹp càng
        for s in (-12, 12):
            self.arc(f, b.lx + 12, b.ly - 4, 20, 180 + s * 4, 180 + s * 8, 6, self.c2)
        X.impact(f, b.lx, b.ly - 4, 14, self.c2)

    def p_special(self):                                     # chích đuôi qua đầu
        return [dict(tail=12), dict(tail=20, crouch=4, bend=2), dict(tail=-10, bend=-3), dict(tail=-15, bend=-9, head=4, h=dict(tail=(-8, 8))), dict(tail=-17, bend=-11, head=6, dx=-3, h=dict(tail=(-9, 11))), dict(tail=-6, bend=-4)]

    def fx_special(self, f, b, i):
        if i in (3, 4):
            x, y = (88, 46) if i == 3 else (80, 52)
            X.slash(f, 112, 78, 62, 200, 300, 9, self.c)
            X.bolts(f, (x, y), (12, 150), 4, 5, self.c, i, 12, "drop")
            X.impact(f, x - 6, y + 4, 16, self.c)
        elif i in (1, 2):
            X.orb(f, 120 + 12 * (2 - i), 22, 3 + 2 * i, self.c)
        if i == 5:
            X.puffs(f, 30, 150, 24, 10, 7, self.c, i)

    def p_special_b(self):                                   # đào cát hất tung
        return [dict(crouch=8, tail=6), K(3, 2, bend=2), K(3, 4), K(3, 3, dy=2, bend=-3), K(2, 3, dy=-8, bend=4), K(2, 4)]

    def fx_special_b(self, f, b, i):
        k = (0.5, 0.8, 1, 1, 0.9, 0.5)[i]
        P.dust(f, 96, 163, 86 * k, 30 * k, self.c2[1:], i, 15, floor=164)
        if i in (3, 4):
            P.debris(f, 70, 130, 16, 90, 1.1, self.c2, self.dark, i, 1.8, 5)
            X.spikes(f, 50, 160, 10, 60, 9, 5, self.c2, 190, 350, 1)

    def fx_rage(self, f, b, i):
        X.bolts(f, (118, 24), (90, 150), 5, 4, self.c, i, 30, "drop")


class EclipseJudge(Soft):
    uid = "eclipse_judge"
    fx = [(70, 12, 28), (160, 30, 40), (240, 130, 60), (255, 240, 190)]
    gait = "step"
    lunge = "slide"
    h = dict(head=(98, 30), chest=(105, 65), hip=(105, 110), hl=(62, 80), wtip=(52, 38), wb=(72, 115), hr=(130, 80), fl=(72, 155), fr=(134, 160), hem=(158, 135))

    def hit(self, f, b, i):
        self.arc(f, b.lx + 26, b.ly, 38, 130, 250, 10, self.c)

    def sun(self, f, x, y, r, i):
        """Mặt trời bị che: đĩa đen, viền lửa."""
        for j in range(14):
            a = math.tau * j / 14 + i * 0.2
            P.spike(f, (x + math.cos(a) * r * 0.8, y + math.sin(a) * r * 0.8), (X.clampx(f, x + math.cos(a) * r * (1.5 + 0.25 * (j % 2))), max(3, y + math.sin(a) * r * (1.5 + 0.25 * (j % 2)))), r * 0.2, self.c[1:], self.c[0], j)
        f.paint(f.ell(x, y, r * 1.06, r * 1.06), self.c[2])
        f.paint(f.ell(x, y, r * 0.94, r * 0.94), self.dark)
        f.paint(f.ell(x, y, r * 1.0, r * 1.0) & ~f.ell(x + r * 0.16, y + r * 0.1, r, r), self.c[3])

    def p_special(self):                                     # nhật thực giáng xuống
        return [dict(weap=8, head=-3), K(2, 1), K(2, 2, bend=2), K(2, 3, bend=1), K(1, 2, bend=-3), K(1, 3, dx=4)]

    def fx_special(self, f, b, i):
        r = (6, 11, 16, 19, 18, 14)[i]
        x, y = [(52, 34), (52, 32), (48, 32), (44, 34), (36, 76), (26, 132)][i]
        self.sun(f, max(r * 1.7 + 3, x), y, r, i)
        if i == 5:
            X.rings(f, 30, 160, 44, 8, self.c, i, 2)

    def p_special_b(self):                                   # xiềng xét xử mọc từ đất
        return [dict(weap=8, crouch=2), K(1, 1, bend=2), K(1, 4, bend=3), K(1, 2, bend=4), K(1, 1, bend=-4), K(1, 5, bend=-2)]

    def fx_special_b(self, f, b, i):
        if i >= 1:
            k = (0, 0.4, 0.8, 1, 1, 0.5)[i]
            for j in range(4):
                x0 = 14 + 22 * j
                for q in range(int(9 * k)):                  # mắt xích
                    x, y = x0 + 8 * math.sin(q * 0.6 + i * 0.5 + j), 160 - 13 * q
                    X.rings(f, x, y, 4.6 if q % 2 else 2.4, 6.4, self.c, 0, 1, 0, 2)
            X.rings(f, 50, 162, 50 * k, 8 * k, self.c, i, 2)

    def fx_rage(self, f, b, i):
        self.sun(f, 150, 34, 13, i)


class ForgeExecutioner(Soft):
    uid = "forge_executioner"
    fx = FIRE
    gait = "heavy"
    lunge = "stomp"
    h = dict(head=(97, 45), chest=(110, 70), hip=(108, 110), hl=(80, 100), waxe=(35, 130), wr=(120, 95), fl=(80, 148), fr=(150, 158), kl=(80, 126), kr=(145, 126), tail=(166, 112))

    def hit(self, f, b, i):                                  # rìu bổ xuống
        self.arc(f, b.lx + 40, 110, 52, 150, 290, 13, self.c)
        X.dust(f, b.lx + 20, 36, 12, self.face, self.d, i, 8)

    def p_special(self):                                     # quét rìu nung đỏ
        return [K(1, 1, bend=3), K(1, 2, bend=4, dx=6), K(1, 2, bend=8, dx=10), K(1, 3, bend=-3), K(1, 3, bend=-5, dx=-2), K(1, 4)]

    def fx_special(self, f, b, i):
        if i in (3, 4):
            X.slash(f, 96, 116, 86, 90 + 30 * (i - 3), 230, 18, self.c, 0.6)
            X.flames(f, 8, 100, 164, 26, self.c, i, 7)
        elif i:
            X.flames(f, b.lx, b.lx + 30, b.ly + 8, (0, 12, 16, 0, 0, 16)[i], self.c, i, 3, True)

    def p_special_b(self):                                   # nhảy bổ nứt đất
        return [K(1, 0, sy=0.94, bend=-3), K(2, 1, dy=-8), K(2, 2, dy=-14, r=6, o=(96, 100)), K(1, 3, dy=-2), K(1, 4, sy=0.95, bend=-4), K(1, 5, bend=-2)]

    def fx_special_b(self, f, b, i):
        if i >= 3:
            q = i - 3
            P.crack(f, [(40, 162), (64, 158), (92, 164), (130, 159), (176, 164)], 3 - q * 0.6, self.c[1], self.c[3])
            P.crack(f, [(40, 162), (20, 170), (8, 164)], 3 - q * 0.6, self.c[1], self.c[3])
            X.flames(f, 8, 180, 166, (22, 40, 24)[q], self.c, i, 8)
            P.debris(f, 60, 140, 10, 70, 1, self.d, self.dark, i, 2, 5)

    def fx_rage(self, f, b, i):
        X.flames(f, 18, 52, 118, 24, self.c, i, 3, True)


class FrostGolem(Soft):
    uid = "frost_golem"
    fx = ICE
    gait = "heavy"
    lunge = "stomp"
    h = dict(head=(105, 45), chest=(100, 60), hip=(95, 90), hl=(45, 95), fl=(70, 150), fr=(152, 158), tail=(155, 100), kl=(75, 108), kr=(140, 122), shl=(70, 35), shr=(140, 40))

    def hit(self, f, b, i):
        X.wall(f, b.lx - 10, b.lx + 60, 30, 164, self.c, 6, 2)
        X.impact(f, b.lx + 4, b.ly, 18, self.c)

    def p_special(self):                                     # đấm băng trồi hàng trụ
        return [dict(weap=10, crouch=4), K(2, 1, bend=3), K(2, 2, bend=2), K(1, 2, bend=-3), K(1, 3, dx=2), K(1, 4, bend=-4)]

    def fx_special(self, f, b, i):
        if i >= 3:
            k = (0.6, 1, 0.8)[i - 3]
            X.wall(f, 6, 110, 84 * k, 166, self.c, 8, 4, lean=-0.2)
            X.dust(f, 60, 66, 12, 166, self.c, i, 10)

    def p_special_b(self):                                   # bão tuyết quay
        return [K(1, 1), K(1, 2, r=3, o=(96, 120)), K(2, 3, r=-3, o=(96, 120)), K(2, 2, kx=0.05), K(1, 2, kx=-0.07), K(1, 1, bend=4)]

    def fx_special_b(self, f, b, i):
        X.slash(f, 98, 90, 84, 60 * i, 60 * i + 150, 10, self.c, 0.7)
        X.slash(f, 98, 90, 70, 60 * i + 180, 60 * i + 310, 8, self.c, 0.7)
        X.orbit(f, 98, 96, 86, 60, 9, 7, self.c, i, 0.6, "shard")
        X.sparks(f, 98, 96, 88, 70, 14, self.c, i)

    def fx_rage(self, f, b, i):
        X.wall(f, 8, 184, 26, 166, self.c, 10, 2)
        X.sparks(f, 98, 80, 88, 70, 10, self.c, i)


class GaleWolf(Soft):
    uid = "gale_wolf"
    stride = 0.5
    fx = [(40, 86, 84), (96, 168, 150), (178, 228, 206), (246, 255, 248)]
    gait = "gallop"
    lunge = "pounce"
    h = dict(head=(55, 110), neck=(80, 75), chest=(85, 95), hip=(140, 65), fl=(50, 158), fr=(112, 158), bl=(112, 132), br=(156, 138), tail=(175, 75), back=(110, 55))

    def hit(self, f, b, i):                                  # ba vết cào gió
        for s in (-12, 0, 12):
            self.arc(f, b.lx + 26, b.ly + s, 34, 135, 225, 6, self.c)

    def p_special(self):                                     # hú gọi lốc
        return [dict(head=10, crouch=4), K(2, 1), K(2, 0, bend=2), K(2, 0, bend=4, sy=1.02), K(2, 1, bend=3), K(1, 1, bend=-3)]

    def fx_special(self, f, b, i):
        if i >= 1:
            X.waves(f, 44, 60, 215, (0, 1, 3, 4, 3, 1)[i], 16, 11, self.c, i, 32)
            for j in range(5):
                X.rings(f, 34, 160 - 14 * j, 9 + 4 * j, 4 + 0.6 * j, self.c, i + j, 1, 44, 2.4)

    def p_special_b(self):                                   # lao xoáy ba bóng
        return [K(1, 0, bend=-3), K(1, 1, dx=8), K(1, 2, dx=2, dy=-6), K(1, 3, dx=0, r=-4, o=(96, 120)), K(1, 2, dx=4, r=6, o=(96, 120)), K(1, 4)]

    def pre_special_b(self, f, b, i):
        if i in (1, 2, 3, 4):
            for j, o in enumerate((26, 46)):                 # hai bóng gió
                a = self.raw(K(1, (1, 2, 3, 2)[i - 1]), o, -6 * j)
                m = (a > 0) & ((f.X.astype(int) + f.Y.astype(int)) % (2 + j) == 0)
                f.paint(m, self.c[1 + (1 - j)])
            X.speed(f, 90, 188, 70, 150, self.c, i, 8)

    def fx_special_b(self, f, b, i):
        if i in (2, 3, 4):
            X.slash(f, 60, 120, 54, 100 + 30 * i, 220 + 30 * i, 10, self.c)

    def fx_rage(self, f, b, i):
        X.slash(f, 100, 100, 84, 60 * i, 60 * i + 110, 7, self.c, 0.6)


class GlacierLancer(Soft):
    uid = "glacier_lancer"
    fx = ICE
    gait = "step"
    lunge = "charge"
    h = dict(head=(110, 35), chest=(115, 65), hip=(115, 95), hl=(92, 90), wtip=(20, 145), wm=(60, 115), fl=(88, 158), fr=(168, 148), kl=(95, 126), kr=(150, 126), tail=(140, 130))

    def p_lunge(self):                                       # quét thấp rồi vút
        return [K(1, 1, dx=6, bend=3), K(1, 1, dx=10, sy=0.94), K(2, 2, dx=8, bend=-3), K(2, 1, dx=2, bend=-8), K(2, 0, dx=0, bend=-6), K(1, 4)]

    def hit(self, f, b, i):
        self.arc(f, b.lx + 46, 110, 62, 120, 235, 12 - 4 * (i - 3), self.c)

    def p_special(self):                                     # đâm mọc gai băng dài
        return [dict(weap=8, crouch=3), K(1, 0, bend=5), K(2, 1, bend=6), K(1, 1, bend=-5), K(1, 4, bend=-7), K(1, 5)]

    def fx_special(self, f, b, i):
        if i >= 3:
            for j in range(5):
                h = (30, 52, 40)[i - 3] * (0.5 + 0.12 * j)
                x = 84 - 18 * j
                P.spike(f, (x, 164), (max(5, x - 12), 164 - h), 7, self.c[1:], self.c[0], j)
        else:
            X.orbit(f, 30, 130 - 8 * i, 16, 12, 5, 4, self.c, i, 0.8, "shard")

    def p_special_b(self):                                   # múa thương vòng tròn
        return [K(1, 0), K(2, 0, r=2), K(2, 2, r=-3, o=(110, 130)), K(2, 3, bend=3), K(2, 1, bend=-3), K(1, 4, bend=4)]

    def fx_special_b(self, f, b, i):
        X.slash(f, 104, 100, 84, 62 * i, 62 * i + 190, 13, self.c, 0.62)
        X.orbit(f, 104, 100, 84, 50, 7, 6, self.c, i, 1.0, "shard")

    def fx_rage(self, f, b, i):
        X.orbit(f, 108, 80, 72, 54, 8, 8, self.c, i, 0.4, "shard")


class KrakenSpawn(Soft):
    uid = "kraken_spawn"
    fx = TIDE
    fx2 = [(40, 18, 60), (96, 40, 96), (190, 80, 120), (255, 190, 200)]
    gait = "stalk"
    lunge = "lash"
    h = dict(head=(115, 45), chest=(100, 92), body=(112, 108), hip=(150, 80), tail=(160, 64), t1=(50, 104), t1t=(40, 145), t2=(75, 150), t3=(115, 158), t4=(145, 145), t5=(160, 120))

    def p_move(self):                                        # tám xúc tu bò
        out = []
        for i in range(6):
            t = math.tau * i / 6
            w = lambda p: (9 * math.cos(t + p), -10 * max(0, math.sin(t + p)))
            out.append(dict(head=4 * math.sin(t), tail=6 * math.cos(t), h=dict(t1=w(0.3), t1t=w(0), t2=w(1.4), t3=w(2.8), t4=w(4.2), t5=w(5.2)), dy=-3 * abs(math.sin(t)), wave=(1.2, 0.08, t)))
        return out

    def hit(self, f, b, i):
        X.vines(f, (b.lx + 30, b.ly), 3, 46, self.c2, i, 160, 215, 5)
        X.impact(f, max(10, b.lx - 6), b.ly, 14, self.c)

    def p_special(self):                                     # phun mực đen
        return [dict(head=8, crouch=4), K(1, 0, sy=0.95), K(1, 1, sy=0.92), K(2, 2, dx=2), K(2, 1, bend=-3), K(2, 4)]

    def fx_special(self, f, b, i):
        if i in (3, 4):
            X.jet(f, (72, 112), (14, 130), 5, 20, [self.dark, self.c2[0], self.c2[1], self.c2[2]], i)
        if i >= 4:
            X.puffs(f, 34, 132, 34, 24, 10, [self.dark, self.c2[0], self.c2[1], self.c2[2]], i)

    def p_special_b(self):                                   # xúc tu khổng lồ trồi lên
        return [dict(crouch=6), K(3, 2), K(3, 3), K(3, 4, bend=-2), K(3, 2, bend=4), K(3, 1)]

    def fx_special_b(self, f, b, i):
        k = (0.15, 0.4, 0.75, 1, 0.9, 0.5)[i]
        for j, x in enumerate((20, 52, 176)):
            pts = []
            for q in range(8):
                z = q / 7
                pts.append((X.clampx(f, x + 14 * math.sin(z * 3 + i * 0.9 + j * 2) * z), max(6, 166 - 118 * k * z * (0.8 + 0.2 * (j % 2))), 9 * (1 - 0.8 * z) + 1))
            P.tube(f, pts, self.c2[1:], self.c2[0], tex="plain")
            for q in range(1, 6):
                f.paint(f.ell(pts[q][0] - pts[q][2] * 0.4, pts[q][1], 1.8, 1.4), self.c2[3])
            X.rings(f, x, 166, 20, 5, self.c, i, 1)

    def fx_rage(self, f, b, i):
        X.vines(f, (106, 150), 7, 62, self.c2, i, -178, -2, 5)


class LunaKitsune(Soft):
    uid = "luna_kitsune"
    fx = VIOLET
    gait = "gallop"
    lunge = "pounce"
    h = dict(head=(45, 80), ear=(40, 50), ear2=(68, 52), chest=(60, 100), back=(90, 72), hip=(105, 92), fl=(40, 160), fr=(72, 160), br=(130, 140), tail1=(115, 25), tail2=(165, 45), tail3=(165, 95))

    def hit(self, f, b, i):
        self.arc(f, b.lx + 26, b.ly - 14, 38, 120, 240, 10, self.c)
        X.orbit(f, b.lx + 6, b.ly - 8, 18, 14, 4, 4, self.c, i, 0.8)

    def p_lunge(self):
        return [K(1, 1, dx=8, sy=0.95), K(1, 1, dx=12, sy=0.86, sx=1.06), K(1, 3, dx=6, dy=2, r=4, o=(96, 100)), K(1, 3, dx=-2, dy=6, r=-5, o=(96, 100), sy=0.94), K(1, 2, dx=-8, bend=-5), K(1, 4, dx=-2, bend=2)]

    def fox_fire(self, f, n, r, i, k=1.0):
        for j in range(n):
            a = math.radians(200 + 150 * j / max(1, n - 1)) + 0.1 * math.sin(i + j)
            x, y = 110 + math.cos(a) * r, 84 + math.sin(a) * r * 0.85
            P.flame(f, X.clampx(f, x, 8), max(26, y + 10), 7 * k, 22 * k, [self.c[0], self.c[1], self.c[2], self.c[3]], ph=i * 1.1 + j)

    def p_special(self):                                     # chín đốm lửa hồ ly rồi phóng
        return [dict(tail=-6, head=-4), dict(tail=10, head=-10, crouch=-2), K(2, 1, bend=3), K(1, 2, bend=-3), K(1, 1, bend=-6), K(1, 4)]

    def fx_special(self, f, b, i):
        if i < 3:
            self.fox_fire(f, 3 + 3 * i, 70, i, 0.8 + 0.1 * i)
        else:
            X.bolts(f, (84, 50), (10, 140), 7, 6, self.c, i, 30)

    def p_special_b(self):                                   # vầng trăng ảo ảnh
        return [dict(tail=8, head=3), dict(tail=16, head=-6, dy=-3), K(2, 2, dy=-6), K(2, 3, dy=-8, bend=3), K(2, 1, dy=-3, bend=-4), dict(tail=-12, head=5)]

    def pre_special_b(self, f, b, i):
        r = 30 + 8 * min(i, 4)
        f.paint(f.ell(98, 74, r, r), self.c[1])
        f.paint(f.ell(98, 74, r * 0.95, r * 0.95), self.c[2])
        f.paint(f.ell(95, 72, r * 0.86, r * 0.86), self.c[3])
        for x, y, q in ((84, 60, 7), (112, 88, 9), (116, 56, 5)):
            f.paint(f.ell(x, y, q, q * 0.8), self.c[2])

    def fx_special_b(self, f, b, i):
        X.orbit(f, 98, 100, 82, 44, 8, 5, self.c, i, 0.5, "star")

    def fx_rage(self, f, b, i):
        self.fox_fire(f, 9, 84, i, 1.1)


class MagmaAutomaton(Soft):
    uid = "magma_automaton"
    fx = FIRE
    gait = "heavy"
    lunge = "stomp"
    h = dict(head=(95, 28), chest=(98, 60), hip=(98, 90), hl=(35, 105), tail=(150, 100), fl=(65, 142), fr=(135, 158), kl=(72, 116), kr=(125, 112), shl=(70, 45), shr=(140, 45))

    def hit(self, f, b, i):                                  # nắm đấm tên lửa
        X.impact(f, b.lx + 10, b.ly - 6, 22, self.c)
        X.spikes(f, b.lx + 10, b.ly - 6, 12, 36, 8, 4, self.c, 100, 260, i)

    def p_special(self):                                     # mở lò ngực, bắn tia
        return [dict(crouch=3), K(2, 0, bend=2), K(2, 2, bend=1), K(2, 1, bend=-2), K(2, 2, bend=-3), K(2, 3)]

    def fx_special(self, f, b, i):
        x, y = [(96, 66), (104, 54), (108, 40), (106, 52), (108, 46), (100, 60)][i]
        if i in (3, 4):
            e = (8, 146 if i == 3 else 124)
            for q, c in ((1, self.c[0]), (0.78, self.c[1]), (0.52, self.c[2]), (0.26, self.c[3])):
                P.tube(f, [(x, y, 9 * q), ((x + e[0]) / 2, (y + e[1]) / 2, 11 * q), (*e, 15 * q)], [c], 0, tex="plain")
            X.flames(f, 4, 44, 166, 26, self.c, i, 4)
        X.impact(f, x, y, (5, 10, 18, 22, 22, 8)[i], self.c)

    def p_special_b(self):                                   # dậm đất phun dung nham
        return [K(1, 0, sy=0.96), K(2, 2, dy=-6), K(2, 1, dy=-12), K(3, 1, bend=-3), K(3, 1, bend=-5, sy=0.95), K(1, 5)]

    def fx_special_b(self, f, b, i):
        if i >= 3:
            for j, x in enumerate((18, 50, 150, 178)):
                h = (30, 60, 34)[i - 3] * (0.8 + 0.3 * (j % 2))
                P.flame(f, x, 166, 13, h, self.c, ph=i + j)
            P.crack(f, [(8, 164), (40, 160), (90, 166), (140, 161), (186, 165)], 2.4, self.c[1], self.c[3])
            P.debris(f, 96, 120, 12, 90, 1.1, self.c, self.dark, i, 2, 5)

    def fx_rage(self, f, b, i):
        X.flames(f, 46, 72, b.y0 + 36, 24, self.c, i, 2, True)
        X.flames(f, 124, 150, b.y0 + 36, 24, self.c, i + 1, 2, True)
        X.flames(f, 14, 180, 166, 14, self.c, i + 2, 9)


class MeadowStag(Soft):
    uid = "meadow_stag"
    fx = LEAF
    gait = "trot"
    lunge = "charge"
    h = dict(head=(65, 85), antl=(55, 40), antr=(115, 25), chest=(78, 102), back=(115, 75), hip=(135, 90), fl=(55, 156), fr=(100, 160), bl=(115, 148), br=(160, 155), tail=(152, 85))

    def hit(self, f, b, i):                                  # húc gạc
        X.spikes(f, b.lx + 10, b.ly, 8, 34, 7, 4, self.c, 120, 260, i)
        X.impact(f, b.lx, b.ly, 14, self.c)

    def p_special(self):                                     # dậm guốc, rễ trồi
        return [dict(head=12, crouch=3), K(2, 0), K(2, 1, bend=3), K(1, 1, bend=-3), K(3, 1, bend=-3), K(1, 4)]

    def fx_special(self, f, b, i):
        if i >= 3:
            k = (0.6, 1, 0.7)[i - 3]
            X.vines(f, (44, 164), 6, 70 * k, self.c, i, -170, -40, 4.4, self.c)
            X.wall(f, 8, 92, 28 * k, 164, self.c, 7, 3)
        elif i == 2:
            X.sparks(f, 70, 40, 40, 30, 10, self.c, i)

    def p_special_b(self):                                   # mưa lá chữa lành
        return [dict(head=-4), dict(head=-10, dy=-2, tail=8), K(2, 0, bend=3), K(2, 1, bend=1), dict(head=-12, tail=-8), dict(head=-3, tail=8)]

    def fx_special_b(self, f, b, i):
        X.rings(f, 104, 162, 70, 11, self.c, i, 3)
        for j in range(14):
            x = 8 + 12.5 * j + 5 * math.sin(i + j)
            y = 8 + (j * 41 + i * 26) % 150
            P.feather(f, (x - 5, y - 3), (x + 5, y + 3 * math.sin(i + j)), 4.5, self.c[1:], self.c[0])

    def fx_rage(self, f, b, i):
        X.vines(f, (112, 72), 5, 46, self.c, i, -160, -20, 3.6, self.c)


class MirageRaider(Soft):
    uid = "mirage_raider"
    stride = 0.55
    fx = SAND
    face = 171
    gait = "gallop"
    lunge = "charge"
    h = dict(head=(62, 92), neck=(85, 75), chest=(95, 110), hip=(145, 90), fl=(70, 166), fr=(92, 170), bl=(110, 143), br=(168, 156), rid=(110, 42), rh=(110, 12), wl=(65, 50), wr=(175, 60))

    def hit(self, f, b, i):
        P.spike(f, (b.lx + 30, 96), (max(4, b.lx - 12), 102), 5, self.c[1:], self.c[0], 1)
        X.impact(f, max(10, b.lx - 4), 102, 16, self.c)

    def p_special(self):                                     # ngựa chồm, ném lao
        return [dict(head=6, crouch=2), K(2, 1), K(2, 2, bend=2), K(2, 3, bend=1), K(1, 4, bend=-4), K(1, 5)]

    def fx_special(self, f, b, i):
        if i >= 3:
            x = (64, 34, 14)[i - 3]
            y = (60, 92, 134)[i - 3]
            P.spike(f, (x + 44, y - 30), (max(4, x - 6), y + 4), 4, self.c[1:], self.c[0], 1)
            X.speed(f, x + 40, x + 100, y - 46, y - 20, self.c, i, 4, under=False)
        if i == 5:
            X.spikes(f, 18, 150, 6, 34, 8, 4, self.c, 180, 360, 1)

    def p_special_b(self):                                   # ba ảo ảnh phi qua
        return [K(1, 1, dx=6), K(1, 2, dx=4), K(1, 3, dx=2), K(1, 2, dx=4, dy=-3, r=3, o=(96, 140)), K(1, 3, dx=6, r=-3, o=(96, 140)), K(1, 4)]

    def pre_special_b(self, f, b, i):
        for j, (ox, oy) in enumerate(((34, -14), (-30, -20))):
            a = self.raw(K(1, 1 + (i + j) % 4), ox, oy, 0.86)
            m = (a > 0) & ((f.X.astype(int) + 2 * f.Y.astype(int)) % 3 != 0)
            lit = m & ((a % 3) == 0)
            f.paint(m, self.c[1])
            f.paint(lit, self.c[2])
        X.dust(f, 96, 88, 18, 172, self.c[1:], i, 14)

    def fx_special_b(self, f, b, i):
        X.speed(f, 10, 186, 30, 160, self.c, i, 9)

    def fx_rage(self, f, b, i):
        P.dust(f, 96, 174, 90, 34, self.c[1:], i, 16, under=True, floor=175)


class MossSentinel(Soft):
    uid = "moss_sentinel"
    crumb = 900
    fx = LEAF
    fx2 = [(52, 36, 30), (104, 76, 62), (160, 128, 108), (214, 190, 168)]
    gait = "heavy"
    lunge = "stomp"
    h = dict(head=(90, 25), chest=(100, 55), hip=(100, 95), hl=(45, 100), tail=(140, 105), fl=(65, 150), fr=(145, 158), kl=(72, 112), kr=(125, 116), shr=(130, 45), shl=(70, 45))

    def p_lunge(self):
        return [K(1, 1, dx=8), K(2, 2, dx=10, r=5, o=(130, 160)), K(1, 2, dx=6, dy=-6, bend=3), K(1, 2, dx=2, bend=-6), K(1, 4, dx=-4, sy=0.94, bend=-7), K(1, 5, bend=-2)]

    def hit(self, f, b, i):
        P.debris(f, b.lx + 14, 120, 9, 46, 1, self.c2, self.dark, i, 2, 5)
        X.impact(f, b.lx + 6, b.ly, 18, self.c)

    def p_special(self):                                     # ném tảng đá rêu
        return [K(3, 1, bend=-2), K(2, 1, bend=2), K(2, 2, bend=3), K(1, 2, bend=-2), K(1, 2, bend=-6), K(1, 4)]

    def fx_special(self, f, b, i):
        x, y, r = [(40, 140, 10), (40, 60, 14), (44, 36, 17), (36, 66, 17), (22, 116, 16), (20, 150, 0)][i]
        if r:
            P.rock(f, max(r + 3, x), y, r, self.c2[1:], self.c2[0], 3)
            for j in range(4):
                f.paint(f.ell(max(r + 3, x) - 6 + 4 * j, y - r * 0.5, 3, 2) & (f.a > 0), self.c[1 + j % 2])
        else:
            P.debris(f, 24, 146, 14, 52, 1.1, self.c2, self.dark, 4, 2, 6)
            X.dust(f, 34, 40, 14, 164, self.d, i, 9)

    def p_special_b(self):                                   # nấm và rêu mọc chữa thân
        return [dict(crouch=4), K(3, 1, bend=1), K(3, 2), K(3, 2, bend=3), K(3, 1, bend=-3), dict(crouch=2, head=-5)]

    def fx_special_b(self, f, b, i):
        k = (0.2, 0.5, 0.9, 1, 1, 0.7)[i]
        for j in range(9):                                   # nấm
            x = 10 + 21 * j
            hh = (12 + 16 * float(X.noise(j, 3, 1))) * k
            P.tube(f, [(x, 165, 2.2), (x + 2 * math.sin(i + j), 165 - hh, 1.8)], self.c2[2:], self.c2[0], tex="plain")
            P.crescent(f, x + 2 * math.sin(i + j), 165 - hh + 3, 7 * k + 1, 180, 360, 6, [self.c[0], self.c[1], self.c[2]], taper=0.2)
        X.sparks(f, 98, 160, 80, 130, 14, self.c, i, up=True)

    def fx_rage(self, f, b, i):
        X.vines(f, (132, 42), 4, 38, self.c, i, -130, -10, 3.6, self.c)


class NightStalker(Soft):
    uid = "night_stalker"
    fx = VIOLET
    gait = "swag"
    lunge = "slide"
    h = dict(head=(105, 28), chest=(110, 55), hip=(110, 90), hl=(75, 92), wtip=(26, 138), tail=(170, 112), tail2=(158, 62), fl=(75, 148), fr=(138, 158), kl=(92, 112), kr=(128, 112), hr=(142, 92))

    def hit(self, f, b, i):
        self.arc(f, b.lx + 34, b.cy + 4, 54, 110, 250, 12 - 4 * (i - 3), self.c)

    def p_special(self):                                     # tan vào bóng rồi hiện sau
        return [K(1, 0), K(3, 1), K(3, 2), K(3, 3), K(1, 2), K(1, 3)]

    def fx_special(self, f, b, i):
        sh = [self.dark, self.c[0], self.c[1], self.c[2]]
        if i in (1, 2, 3):
            X.puffs(f, b.cx, 140, 50, 22, 12, sh, i)
            X.rings(f, b.cx, 162, 60, 9, self.c, i, 2)
        if i in (4, 5):
            self.arc(f, b.lx + 40, b.cy, 60, 100, 260, 14, self.c)
            self.arc(f, b.lx + 44, b.cy + 6, 48, 60, 180, 9, self.c)

    def p_special_b(self):                                   # mưa kiếm bóng
        return [dict(weap=8, head=-3), K(2, 1), K(2, 2, bend=2), K(2, 3, bend=-2), K(1, 4), K(1, 5)]

    def fx_special_b(self, f, b, i):
        for j in range(6):
            x = 14 + 17 * j
            y = (18, 26, 34, 90, 150, 160)[i] + 8 * math.sin(j * 2)
            if i == 0 and j > 2:
                continue
            P.spike(f, (x + 8, max(4, y - 34)), (x, min(164, y)), 4, self.c[1:], self.c[0], j)
            P.web_line(f, [(x + 1, max(6, y - 30)), (x + 13, max(6, y - 28))], self.c[2], 1.0)
        if i >= 4:
            X.dust(f, 56, 58, 10, 164, self.c, i, 9)

    def pre_rage(self, f, b, i):                             # xúc tu bóng tối mọc sau lưng
        X.vines(f, (112, 88), 6, 84, [self.dark, self.c[0], self.c[1], self.c[2]], i, -125, 10, 7)


class SnowProwler(Soft):
    uid = "snow_prowler"
    fx = ICE
    gait = "stalk"
    lunge = "pounce"
    h = dict(head=(55, 120), neck=(80, 92), chest=(88, 108), back=(105, 75), hip=(130, 92), fl=(45, 152), fr=(75, 156), bl=(115, 136), br=(142, 138), tail=(150, 45), tm=(176, 75))

    def hit(self, f, b, i):
        for s in (-14, -4, 6):
            self.arc(f, b.lx + 28, b.ly + s, 36, 130, 220, 5, self.c)

    def p_special(self):                                     # gầm băng
        return [dict(head=8, crouch=4, tail=8), K(2, 1), K(2, 2, bend=1), K(1, 2, dx=2), K(1, 2, dx=4, bend=-3), K(1, 4)]

    def fx_special(self, f, b, i):
        if i == 2:
            X.waves(f, 70, 50, 215, 3, 20, 12, self.c, i, 34)
        if i in (3, 4):
            X.jet(f, (44, 118), (8, 150), 5, 15, self.c, i)
            X.wall(f, 6, 74, 26, 164, self.c, 7, 2)

    def p_special_b(self):                                   # ẩn trong bão tuyết, vồ ba lần
        return [K(1, 0, sy=0.94), K(1, 1, dx=5), K(1, 3, dx=4, r=6, o=(96, 110)), K(1, 3, dx=2, dy=6, r=-9, o=(96, 110)), K(2, 3), K(1, 4)]

    def fx_special_b(self, f, b, i):
        X.dust(f, 96, 88, 18, 164, self.c[1:], i, 14)
        if i in (2, 3, 4):
            X.slash(f, 60 + 10 * i, 100, 48, 40 * i, 40 * i + 120, 8, self.c)
        X.sparks(f, 96, 96, 92, 70, 18, self.c, i)

    def fx_rage(self, f, b, i):
        X.spikes(f, 112, 84, 20, 46, 7, 5, self.c, 205, 335, 2)


class SunUshabti(Soft):
    uid = "sun_ushabti"
    fx = [(120, 70, 20), (214, 150, 40), (255, 214, 110), (255, 250, 220)]
    fx2 = VIOLET
    gait = "step"
    lunge = "slide"
    h = dict(head=(100, 30), chest=(105, 55), hip=(105, 85), hl=(68, 88), wtip=(25, 95), tail=(152, 95), el=(145, 50), fl=(90, 140), fr=(155, 158), kl=(85, 102), kr=(135, 116))

    def hit(self, f, b, i):
        self.arc(f, b.lx + 30, b.cy, 48, 120, 260, 12 - 4 * (i - 3), self.c)

    def p_special(self):                                     # giơ khopesh gọi tia nắng
        return [dict(weap=8), K(2, 1), K(2, 2, bend=1), K(2, 3, bend=-1), K(1, 2, bend=-3), K(1, 4)]

    def fx_special(self, f, b, i):
        x, y = (58, 30)
        if i in (1, 2, 3):
            X.spikes(f, x, y, 8, 14 + 7 * i, 10, 3.4, self.c, i * 12, 360 + i * 12, 2)
            X.orb(f, x, y, 4 + 2 * i, self.c)
        if i in (3, 4):
            for j in range(3):
                e = (10 + 26 * j, 160)
                for q, c in ((1, self.c[1]), (0.66, self.c[2]), (0.3, self.c[3])):
                    P.tube(f, [(x, y, 2 * q), (*e, 7 * q)], [c], 0, tex="plain")
                X.impact(f, *e, 12, self.c)
        if i == 5:
            X.flames(f, 8, 70, 164, 18, self.c, i, 5)

    def p_special_b(self):                                   # lốc lưỡi cong
        return [K(1, 0), K(1, 1, r=2), K(1, 2, r=-3, o=(96, 120)), K(1, 2, kx=0.1, dx=4), K(1, 1, kx=-0.08, bend=3), K(1, 5)]

    def fx_special_b(self, f, b, i):
        X.slash(f, 100, 106, 82, 64 * i, 64 * i + 180, 13, self.c, 0.42)
        X.slash(f, 100, 84, 64, 64 * i + 150, 64 * i + 290, 9, self.c, 0.42)
        X.dust(f, 98, 70, 12, 164, self.c[1:], i, 10)

    def fx_rage(self, f, b, i):
        X.spikes(f, 102, 46, 24, 40, 12, 4, self.c, 170, 370, 2)


ALL = [AbyssSerpent, AuroraLeft, AuroraRight, CinderDrake, CoralWarden, DuneScorpio, EclipseJudge, ForgeExecutioner, FrostGolem, GaleWolf, GlacierLancer, KrakenSpawn, LunaKitsune, MagmaAutomaton, MeadowStag, MirageRaider, MossSentinel, NightStalker, SnowProwler, SunUshabti]
