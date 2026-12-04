"""12 thú: mỗi loài một cách lao và hai chiêu riêng hợp thân hình. Dựng từ khung vẽ tay cũ bằng khớp mềm (battle2_foe_soft). Gọi qua battle2_foe.py."""

from __future__ import annotations

import math

import battle2_foe_fx as X
import battle2_foe_paint as P
from battle2_foe_gate import FIRE, ICE, LEAF, SAND, STEEL, TIDE, VIOLET
from battle2_foe_soft import K, Soft

GOLD = [(120, 70, 20), (214, 150, 40), (255, 214, 110), (255, 250, 220)]
SMOKE = [(44, 40, 52), (92, 88, 104), (150, 148, 164), (224, 224, 236)]


class Beast(Soft):
    kind = "animals"

    def claws(self, f, x, y, r=34, gap=12, n=3, a0=130, a1=225):
        for j in range(n):
            X.slash(f, x, y + (j - (n - 1) / 2) * gap, r, a0, a1, 6, self.c)


class Chicken(Beast):
    uid = "chicken"                                          # gà rồng: mổ, phun độc, quạt cánh
    fx = [(58, 28, 92), (120, 60, 168), (164, 214, 92), (236, 252, 180)]
    gait = "hop"
    lunge = "lash"
    h = dict(head=(48, 45), crest=(80, 12), neck=(65, 70), chest=(75, 92), hip=(105, 102), fl=(60, 150), fr=(120, 150), wing=(118, 25), wing2=(146, 62), tail=(150, 92), tm=(166, 116))

    def hit(self, f, b, i):
        X.impact(f, b.lx + 2, b.ly, 16 - 5 * (i - 3), self.c)
        X.spikes(f, b.lx + 2, b.ly, 8, 26, 6, 3, self.c, 120, 250, i)

    def p_special(self):                                     # phun hơi hoá đá
        return [dict(head=8, crouch=3, wing=-8), K(2, 1), K(2, 2, bend=2), dict(head=-12, dx=14, bend=-4, wing=8), dict(head=-17, dx=12, bend=-6, wing=14), K(1, 4)]

    def fx_special(self, f, b, i):
        if i == 2:
            X.orb(f, b.lx + 6, b.y0 + 34, 9, self.c)
        if i in (3, 4):
            X.jet(f, (b.x0 + 10, 60), (8, 146), 5, 17, self.c, i)
        if i >= 4:
            P.rock(f, 24, 158, 9, self.d, self.dark, 2)
            P.rock(f, 48, 160, 7, self.d, self.dark, 5)

    def p_special_b(self):                                   # bay lên đạp hai chân
        return [dict(wing=-14, crouch=6), dict(wing=16, crouch=-3, dy=-8), K(2, 2, dy=-10), K(1, 3, dy=-12, r=-4, o=(96, 110)), K(1, 2, dy=-2, bend=-4), K(1, 5, bend=2)]

    def fx_special_b(self, f, b, i):
        if i in (1, 2, 3):
            X.dust(f, b.cx, 70, 11, 164, self.d, i, 11)
            for j in range(5):                               # lông rơi
                x, y = 20 + 34 * j, 40 + (j * 37 + i * 16) % 90
                P.feather(f, (x - 5, y - 4), (x + 5, y + 3 * math.sin(i + j)), 4, self.c[1:], self.c[0])
        if i in (3, 4):
            self.claws(f, 56, 120, 38)

    def pre_rage(self, f, b, i):
        X.spikes(f, 100, 74, 40, 66, 9, 5, self.c, 190, 350, 2)


class Cow(Beast):
    uid = "cow"                                              # bò giáp: húc sừng, dậm đất
    fx = GOLD
    gait = "heavy"
    lunge = "charge"
    h = dict(head=(50, 75), hornl=(25, 55), hornr=(70, 60), chest=(68, 102), back=(90, 35), hip=(145, 75), fl=(50, 155), fr=(95, 158), bl=(120, 148), br=(160, 155), tail=(172, 120))

    def p_lunge(self):
        return [K(1, 1, dx=6, bend=2), dict(dx=12, head=9, crouch=5, h=dict(fl=(8, -12))), K(1, 2, dx=2, bend=-5), K(1, 3, dx=-4, dy=2, r=-4, o=(96, 120)), K(1, 3, dx=-8, dy=-3, r=5, o=(130, 150)), K(1, 5, dx=-2)]

    def hit(self, f, b, i):
        X.spikes(f, b.lx + 10, b.cy, 10, 38, 8, 4, self.c, 110, 260, i)
        X.impact(f, b.lx + 4, b.cy, 18, self.c)

    def p_special(self):                                     # dậm hai chân nứt đất
        return [dict(head=6, crouch=4), K(2, 1, bend=2), K(2, 2, bend=3), K(1, 2, bend=-3), K(3, 1, bend=-5), K(1, 4, bend=-2)]

    def fx_special(self, f, b, i):
        if i >= 3:
            q = i - 3
            P.crack(f, [(96, 163), (70, 158), (44, 165), (20, 160), (5, 164)], 4 - q, self.c[1], self.c[3])
            P.debris(f, 48, 140, 11, 54, 1.1, self.d, self.dark, i, 2, 5)
            X.wall(f, 8, 90, (22, 38, 26)[q], 165, self.d, 7, 3)

    def p_special_b(self):                                   # khịt khói, xoay sừng
        return [dict(head=12, crouch=3), dict(head=16, crouch=5, dx=4), dict(head=-12, crouch=-2, bend=3), K(2, 1, bend=3), dict(head=-16, bend=5, crouch=-2), dict(head=5)]

    def fx_special_b(self, f, b, i):
        sm = [self.d[0], self.d[1], self.d[2], self.d[2]]
        if i in (0, 1, 5):
            X.puffs(f, b.lx, b.ly + 10, 22, 10, 6, sm, i)
        if i in (2, 3, 4):
            X.slash(f, 62, 74, 54, 120 + 24 * (i - 2), 260 + 24 * (i - 2), 13, self.c)
            X.slash(f, 62, 74, 40, 110 + 24 * (i - 2), 230 + 24 * (i - 2), 8, self.c)

    def fx_rage(self, f, b, i):
        X.flames(f, 86, 152, 50, 22, self.c, i, 5, True)


class DesertCamel(Beast):
    uid = "desert_camel"                                     # thú cổ dài sa mạc: quật cổ, phun cát
    fx = SAND
    gait = "trot"
    stride = 0.55
    lunge = "lash"
    h = dict(head=(40, 60), neck=(65, 52), chest=(72, 96), back=(105, 70), hip=(130, 90), fl=(48, 158), fr=(80, 158), bl=(108, 146), br=(135, 158), tail=(166, 130), tm=(150, 102))

    def hit(self, f, b, i):
        self.arc(f, b.lx + 34, b.ly + 8, 44, 130, 240, 11 - 4 * (i - 3), self.c)

    def p_special(self):                                     # phun cát
        return [dict(head=10, crouch=3), dict(head=16, crouch=4, dx=3), dict(head=-10, bend=2, dx=6), dict(head=-14, bend=-3, dx=18), dict(head=-17, bend=-5, dx=16), dict(head=4, dx=4)]

    def fx_special(self, f, b, i):
        if i in (3, 4):
            X.jet(f, (b.x0 + 8, 80), (8, 144), 5, 17, self.c, i)
            X.dust(f, 32, 34, 18, 164, self.c, i, 9)

    def p_special_b(self):                                   # lốc cát quanh mình
        return [dict(tail=12, head=-5), K(1, 1, bend=3), K(2, 2, bend=3), K(2, 1, bend=-4), K(1, 2, bend=4), dict(tail=-12, head=6)]

    def fx_special_b(self, f, b, i):
        for j in range(7):
            y = 160 - 22 * j
            X.rings(f, 98 + 6 * math.sin(i * 1.1 + j), y, 44 + 6 * j, 7 + j, self.c, i + j * 2, 1, 70, 3)
        X.dust(f, 98, 80, 14, 164, self.c, i, 12)

    def fx_rage(self, f, b, i):
        X.spikes(f, 108, 84, 24, 46, 7, 5, self.c, 205, 335, 2)


class Horse(Beast):
    uid = "horse"                                            # ngựa giáp đen: phi nước đại, đá hậu
    fx = VIOLET
    bad = ((139, 16, 139), (213, 24, 148))
    gait = "gallop"
    stride = 0.36
    lunge = "charge"
    h = dict(head=(48, 65), neck=(70, 36), chest=(78, 88), hip=(135, 75), fl=(55, 158), fr=(90, 158), bl=(112, 155), br=(142, 155), tail=(170, 116), mane=(100, 40))

    def hit(self, f, b, i):
        P.spike(f, (b.lx + 30, b.cy - 16), (max(4, b.lx - 12), b.cy - 10), 6, self.c[1:], self.c[0], 1)
        X.impact(f, max(12, b.lx), b.cy - 12, 16, self.c)

    def p_special(self):                                     # chồm lên dậm hai vó
        return [dict(head=8, crouch=4), K(2, 1, bend=2), K(2, 2, bend=3), K(2, 2, bend=4, dy=-4), K(1, 3, bend=-4), K(1, 4, bend=-2)]

    def fx_special(self, f, b, i):
        if i in (2, 3):
            self.claws(f, 50, 84, 30, 18, 2)
        if i >= 4:
            X.rings(f, 60, 162, 34 + 22 * (i - 4), 9, self.c, i, 3)
            X.wall(f, 8, 84, 34 - 10 * (i - 4), 164, self.c, 7, 2)
            X.dust(f, 60, 62, 12, 164, self.d, i, 9)

    def p_special_b(self):                                   # phi bóng đêm để lại vệt lửa tím
        return [K(1, 1, dx=8), K(1, 2, dx=6), K(1, 3, dx=2), K(1, 2, dx=4, dy=-5, r=4, o=(96, 130)), K(1, 3, dx=4, r=-4, o=(96, 130)), K(1, 5)]

    def pre_special_b(self, f, b, i):
        for j, o in enumerate((22, 42)):
            a = self.raw(K(1, (1, 2, 3, 2, 3, 5)[i]), o, -3 * j)
            f.paint((a > 0) & ((f.X.astype(int) + f.Y.astype(int)) % (2 + j) == 0), self.c[1 - j])
        X.speed(f, 70, 188, 40, 150, self.c, i, 8)

    def fx_special_b(self, f, b, i):
        X.flames(f, 80, 186, 164, 20, self.c, i, 8)

    def fx_rage(self, f, b, i):
        X.flames(f, 70, 110, 52, 20, self.c, i, 3, True)


class MountainGoat(Beast):
    uid = "mountain_goat"                                    # dê núi: nhảy vách, húc, lở đá
    fx = STEEL
    gait = "hop"
    stride = 0.7
    lunge = "pounce"
    h = dict(head=(45, 85), horn=(120, 20), horn2=(75, 35), chest=(72, 102), back=(125, 72), hip=(145, 92), fl=(55, 156), fr=(95, 158), bl=(125, 155), br=(168, 155), tail=(172, 97))

    def p_lunge(self):
        return [K(1, 1, dx=8, sy=0.95), K(1, 1, dx=12, sy=0.86), K(1, 2, dx=8, dy=-18, r=10, o=(96, 100)), K(1, 3, dx=-4, dy=-4, r=-9, o=(96, 100)), K(1, 3, dx=-8, bend=-5), K(1, 5, dx=-2)]

    def hit(self, f, b, i):
        X.impact(f, b.lx + 6, b.cy - 6, 20 - 6 * (i - 3), self.c)
        X.spikes(f, b.lx + 6, b.cy - 6, 12, 34, 7, 4, self.c, 110, 250, i)

    def p_special(self):                                     # gọi đá lở
        return [dict(head=9, crouch=4), K(2, 1), K(2, 2, bend=2), K(1, 2, bend=-3), K(1, 3, bend=-4), K(1, 4)]

    def fx_special(self, f, b, i):
        if i >= 2:
            for j in range(5):
                x = 16 + 20 * j
                y = 18 + (i - 2) * 46 + 14 * (j % 2)
                if y < 156:
                    P.rock(f, x, y, 9 + 2 * (j % 2), self.d, self.dark, j)
                else:
                    P.rock(f, x, 158, 8, self.d, self.dark, j)
                    X.impact(f, x, 156, 9, self.c)
        if i == 5:
            X.dust(f, 58, 60, 13, 164, self.d, i, 10)

    def p_special_b(self):                                   # chồng cây chuối xoay sừng
        return [K(1, 1), dict(head=14, crouch=5, dx=4), K(1, 2, r=-5, o=(96, 140)), dict(head=-16, bend=4), K(2, 2, bend=3), dict(head=8)]

    def fx_special_b(self, f, b, i):
        if i in (1, 2, 3, 4):
            X.slash(f, 78, 78, 60, 60 + 50 * i, 200 + 50 * i, 11, self.c, 0.8)
            X.slash(f, 78, 78, 44, 40 + 50 * i, 150 + 50 * i, 7, self.c, 0.8)

    def fx_rage(self, f, b, i):
        X.orbit(f, 96, 84, 80, 50, 8, 7, self.c, i, 0.4, "shard")


class Rabbit(Beast):
    uid = "rabbit"                                           # thỏ sừng: nhảy vọt, đào hang
    fx = GOLD
    gait = "hop"
    stride = 0.8
    lunge = "pounce"
    h = dict(head=(42, 78), ear=(80, 20), ear2=(112, 22), chest=(66, 97), back=(100, 65), hip=(125, 87), fl=(42, 156), fr=(78, 158), bl=(108, 148), br=(155, 150), tail=(165, 56))

    def hit(self, f, b, i):
        self.claws(f, b.lx + 26, b.ly - 4, 32)

    def p_special(self):                                     # nhảy cao, giáng sóng âm
        return [K(1, 0, sy=0.92), K(2, 1, dy=-8), K(2, 2, dy=-16), K(1, 2, dy=-10, r=-8, o=(96, 100)), K(1, 3, dy=2, bend=-4), K(1, 5, sy=0.95)]

    def fx_special(self, f, b, i):
        if i in (1, 2, 3):
            X.dust(f, 96, 40, 10, 164, self.d, i, 8)
        if i >= 4:
            X.rings(f, 60, 160, 40 + 20 * (i - 4), 11, self.c, i, 3)
            X.spikes(f, 44, 158, 14, 50, 9, 5, self.c, 190, 350, 1)

    def p_special_b(self):                                   # đào đất, ném đất ra sau
        return [dict(head=8, crouch=6), K(3, 1, bend=-3), K(3, 2, dy=2, bend=-5), K(3, 1, bend=4), K(3, 2, dy=2, bend=-3), dict(crouch=4, head=-6)]

    def fx_special_b(self, f, b, i):
        if i in (1, 2, 3, 4):
            P.dust(f, 40, 164, 34, 18, self.d, i, 9, floor=165)
            P.debris(f, 140, 130, 14, 60, 1.0, self.d, self.dark, i, 2, 5)
            P.debris(f, 46, 150, 8, 30, 1.0, self.d, self.dark, i + 2, 2, 4)

    def fx_rage(self, f, b, i):
        X.spikes(f, 96, 40, 18, 34, 8, 3, self.c, 180, 360, 2)


class RedFox(Beast):
    uid = "red_fox"                                          # cáo đỏ: vồ thấp, đuôi lửa
    fx = FIRE
    gait = "gallop"
    stride = 0.42
    lunge = "slide"
    h = dict(head=(38, 95), horn=(60, 45), chest=(66, 102), back=(95, 78), hip=(120, 92), fl=(42, 156), fr=(75, 160), bl=(98, 150), br=(142, 150), tail=(150, 26), tm=(166, 80))

    def p_lunge(self):
        return [K(1, 1, dx=10, bend=4), K(1, 1, dx=14, sy=0.9), K(1, 2, dx=6, sy=0.92, sx=1.05), K(1, 2, dx=-4, r=-6, o=(96, 120), sx=1.04), K(1, 4, dx=-8, kx=-0.06), K(1, 5, dx=-2, bend=3)]

    def hit(self, f, b, i):
        self.claws(f, b.lx + 26, b.ly - 6, 32)
        X.flames(f, b.lx, b.lx + 40, 164, 16, self.c, i, 4)

    def p_special(self):                                     # quạt đuôi lửa
        return [dict(tail=-10, crouch=3), dict(tail=-16, crouch=5, head=6), dict(tail=10, head=-6), dict(tail=18, head=-10, bend=3), dict(tail=12, head=-6, bend=-3), dict(tail=-6)]

    def fx_special(self, f, b, i):
        X.flames(f, 132, 160, 36, 14 + 2 * i, self.c, i, 3, True)
        if i in (3, 4):
            for j in range(4):
                X.orb(f, 120 - 34 * j + 6 * (i - 3), 46 + 30 * j, 8, self.c)
            X.slash(f, 100, 80, 76, 190, 290, 12, self.c)
        if i == 5:
            X.flames(f, 8, 60, 164, 24, self.c, i, 4)

    def p_special_b(self):                                   # xoay vòng thành bánh lửa
        return [K(1, 1), K(3, 2, sy=0.96), K(3, 2, dy=-10, r=80, o=(96, 130), sx=0.85, sy=0.85), K(3, 2, dy=-12, r=180, o=(96, 125), sx=0.85, sy=0.85), K(3, 2, dy=-10, r=275, o=(96, 130), sx=0.85, sy=0.85), K(1, 4)]

    def fx_special_b(self, f, b, i):
        if i in (2, 3, 4):
            X.slash(f, 96, 110, 60, 90 * i, 90 * i + 220, 16, self.c)
            X.slash(f, 96, 110, 42, 90 * i + 180, 90 * i + 330, 10, self.c)
        if i in (1, 5):
            X.flames(f, 20, 170, 164, 16, self.c, i, 8)

    def fx_rage(self, f, b, i):
        X.flames(f, 128, 164, 40, 26, self.c, i, 3, True)


class ReefCrab(Beast):
    uid = "reef_crab"                                        # cua rạn: càng kẹp, bọt nước
    fx = TIDE
    gait = "stalk"
    lunge = "slide"
    h = dict(cl=(45, 120), clt=(30, 155), cr=(95, 130), crt=(75, 160), shell=(110, 70), chest=(90, 108), hip=(130, 100), l0=(55, 146), l1=(133, 150), l2=(158, 145), l3=(170, 131))

    def p_move(self):
        out = []
        for i in range(6):
            t = math.tau * i / 6
            w = lambda p, a=8, l=9: (a * math.cos(t + p), -l * max(0, math.sin(t + p)))
            out.append(dict(h=dict(l0=w(0), l1=w(1.6), l2=w(3.2), l3=w(4.8), clt=(4 * math.sin(t), -8 * max(0, math.sin(t))), crt=(4 * math.cos(t), -7 * max(0, -math.sin(t)))), dx=7 * math.sin(t), dy=-2 * abs(math.sin(2 * t)), r=2 * math.sin(t)))
        return out

    def p_lunge(self):
        return [K(1, 1, dx=10), dict(dx=14, crouch=6, h=dict(clt=(6, -14), crt=(6, -10))), K(1, 2, dx=6, sx=1.04), K(1, 2, dx=-2, r=-5, o=(96, 120), sx=1.05), K(1, 2, dx=-6, sy=0.94), K(1, 5, dx=-2)]

    def hit(self, f, b, i):
        for s in (-1, 1):
            self.arc(f, b.lx + 16, b.ly, 24, 180 + s * 10, 180 + s * 80, 8, self.c)
        X.impact(f, b.lx + 4, b.ly, 13, self.c)

    def p_special(self):                                     # phun bọt
        return [dict(crouch=3), dict(crouch=6, h=dict(cl=(-4, 6), cr=(4, 4))), K(2, 1), K(2, 2, bend=2), K(2, 1, bend=-3), K(2, 4)]

    def fx_special(self, f, b, i):
        if i >= 1:
            n = (0, 3, 7, 11, 11, 6)[i]
            for j in range(n):
                t = (j * 0.618 + i * 0.17) % 1
                x, y = 84 - 78 * t + 6 * math.sin(i + j), 112 - 70 * t * t + 24 * math.sin(j * 2.1)
                r = 3 + 5 * ((j * 7) % 5) / 5
                x = X.clampx(f, x, r + 3)
                f.paint(f.ell(x, y, r, r), self.c[0])
                f.paint(f.ell(x, y, r - 1, r - 1), self.c[1])
                f.paint(f.ell(x - r * 0.1, y - r * 0.1, r * 0.72, r * 0.72), self.c[2])
                f.paint(f.ell(x - r * 0.35, y - r * 0.35, r * 0.3, r * 0.3), self.c[3])

    def p_special_b(self):                                   # thu mình xoay mai
        return [dict(crouch=8), K(3, 2), K(3, 3, dy=2), K(3, 3, dy=-2, kx=0.06), K(3, 3, dy=2, kx=-0.06), K(2, 4)]

    def fx_special_b(self, f, b, i):
        if i >= 1:
            X.slash(f, b.cx, 130, 80, 64 * i, 64 * i + 190, 12, self.c, 0.34)
            X.slash(f, b.cx, 118, 64, 64 * i + 180, 64 * i + 320, 8, self.c, 0.34)
            X.waves(f, 20, 120, 180, 2, 14, 10, self.c, i, 30)

    def fx_rage(self, f, b, i):
        X.spikes(f, 112, 84, 26, 52, 8, 6, self.c, 200, 340, 2)


class SeaTurtle(Beast):
    uid = "sea_turtle"                                       # rùa gai: lăn mai, sóng thần
    fx = TIDE
    gait = "heavy"
    stride = 0.7
    lunge = "spin"
    h = dict(head=(35, 85), neck=(60, 95), shell=(110, 60), chest=(82, 118), hip=(140, 108), fl=(30, 148), fr=(115, 152), bl=(95, 145), br=(165, 148))

    def p_lunge(self):
        return [K(1, 1, dx=10, sy=0.93), K(3, 3, dx=10), K(3, 3, dx=6, dy=-8, r=-70, o=(96, 125), sx=0.9, sy=0.9), K(3, 3, dx=-4, dy=-10, r=-170, o=(96, 125), sx=0.9, sy=0.9), K(3, 3, dx=-8, dy=-8, r=-280, o=(96, 125), sx=0.9, sy=0.9), K(1, 4, bend=-3)]

    def hit(self, f, b, i):
        X.slash(f, b.cx, b.cy, 66, 90 * i, 90 * i + 160, 11, self.c)
        X.impact(f, b.lx + 4, b.cy, 14, self.c)

    def p_special(self):                                     # phun nước
        return [dict(head=9, crouch=3), dict(head=14, crouch=5, dx=4), K(2, 1), dict(head=-8, dx=12, bend=-2), dict(head=-12, dx=12, bend=-4), K(1, 4)]

    def fx_special(self, f, b, i):
        if i == 2:
            X.orb(f, b.lx + 6, b.y0 + 30, 8, self.c)
        if i in (3, 4):
            X.jet(f, (b.x0 + 10, 92), (8, 150), 6, 17, self.c, i)
            X.dust(f, 26, 30, 13, 165, self.c[1:], i, 8)

    def p_special_b(self):                                   # rụt vào mai, gai bật sóng
        return [dict(crouch=4, head=14), K(3, 2), K(3, 3), K(3, 4, bend=-2), K(3, 3, bend=3, dy=-4), K(2, 4)]

    def fx_special_b(self, f, b, i):
        if i in (2, 3, 4):
            X.spikes(f, b.cx, b.cy, 46, 66 + 6 * (i - 2), 11, 5, self.c, 185, 355, i)
            X.rings(f, b.cx, 162, 60 + 12 * (i - 2), 9, self.c, i, 3)

    def fx_rage(self, f, b, i):
        X.spikes(f, 108, 90, 46, 66, 9, 5, self.c, 205, 335, 2)


class Sheep(Beast):
    uid = "sheep"                                            # cừu đực: húc đầu, lông điện
    fx = [(40, 60, 130), (96, 132, 226), (180, 214, 255), (252, 252, 255)]
    gait = "trot"
    stride = 0.6
    lunge = "charge"
    h = dict(head=(60, 95), horn=(85, 65), horn2=(35, 75), chest=(75, 102), back=(100, 50), hip=(140, 82), fl=(55, 155), fr=(92, 158), bl=(115, 145), br=(150, 150), tail=(168, 92))

    def hit(self, f, b, i):
        X.impact(f, b.lx + 8, b.cy + 4, 22 - 6 * (i - 3), self.c)
        X.waves(f, b.lx + 8, b.cy + 4, 180, 2, 14, 9, self.c, i, 40)

    def p_special(self):                                     # xù lông phóng điện
        return [dict(head=8, crouch=5), dict(head=12, crouch=7), K(2, 1, bend=2), K(2, 2, sx=1.03, sy=1.03), K(2, 2, bend=-3), K(2, 4)]

    def fx_special(self, f, b, i):
        if i >= 1:
            for j in range((0, 2, 4, 7, 7, 3)[i]):
                a = math.radians(160 + 34 * j + 13 * i)
                P0 = (b.cx + math.cos(a) * 34, b.cy - 10 + math.sin(a) * 26)
                P1 = (X.clampx(f, b.cx + math.cos(a) * 92), min(162, max(5, b.cy - 10 + math.sin(a) * 76)))
                X.zigzag(f, P0, P1, self.c, i + j, 7, 3)

    def p_special_b(self):                                   # cuộn tròn lăn
        return [K(1, 1, sy=0.93), K(3, 2, sy=0.95), K(3, 2, dy=-10, r=-80, o=(98, 125), sx=0.84, sy=0.84), K(3, 2, dy=-12, r=-180, o=(98, 125), sx=0.84, sy=0.84), K(3, 2, dy=-10, r=-275, o=(98, 125), sx=0.84, sy=0.84), K(1, 4)]

    def fx_special_b(self, f, b, i):
        if i in (2, 3, 4):
            X.slash(f, b.cx, b.cy, 62, -80 * i, -80 * i + 150, 10, self.c)
            X.dust(f, b.x1 - 10, 46, 13, 164, self.d, i, 9)

    def fx_rage(self, f, b, i):
        for j in range(3):
            a = math.radians(210 + 60 * j + 8 * i)
            X.zigzag(f, (100 + math.cos(a) * 40, 70 + math.sin(a) * 30), (100 + math.cos(a) * 84, 74 + math.sin(a) * 60), self.c, i + j, 6, 3)


class SnowOwl(Beast):
    uid = "snow_owl"                                         # cú tuyết: bổ nhào, lông băng
    fx = ICE
    gait = "hop"
    stride = 0.5
    lunge = "dive"
    h = dict(head=(50, 40), crest=(80, 15), chest=(60, 90), hip=(90, 110), fl=(60, 145), fr=(108, 148), wing=(105, 70), wing2=(150, 100), tail=(160, 130))

    def hit(self, f, b, i):
        self.claws(f, b.lx + 30, b.cy + 10, 36)

    def p_special(self):                                     # quạt cánh phóng lông băng
        return [dict(wing=-8, crouch=3), K(1, 1, dy=-4), K(2, 1, dy=-6), K(1, 2, dy=-6, bend=-3), K(1, 3, dy=-4, bend=-4), K(1, 5)]

    def fx_special(self, f, b, i):
        if i >= 2:
            for j in range(7):
                t = ((j * 0.37 + i * 0.22) % 1)
                x, y = 96 - 84 * t, 50 + 14 * j - 10 * t
                P.feather(f, (x + 14, y - 5), (max(4, x - 8), y + 5), 5, self.c[1:], self.c[0])
            X.slash(f, 80, 92, 64, 130, 235, 9, self.c)

    def p_special_b(self):                                   # rít lạnh, bão tuyết
        return [dict(head=-6), K(2, 1, dy=-2), K(2, 2, dy=-4, bend=2), K(2, 3, dy=-3, bend=-2), K(1, 1, dy=-4, bend=4), K(2, 4)]

    def fx_special_b(self, f, b, i):
        X.waves(f, b.lx + 14, b.y0 + 34, 190, (0, 2, 4, 4, 3, 1)[i], 18, 11, self.c, i, 34)
        X.orbit(f, 100, 100, 84, 56, 8, 6, self.c, i, 0.7, "shard")
        X.sparks(f, 98, 96, 90, 70, 14, self.c, i)

    def fx_rage(self, f, b, i):
        X.orbit(f, 96, 80, 80, 52, 10, 7, self.c, i, 0.4, "leaf")


class WildBoar(Beast):
    uid = "wild_boar"                                        # lợn rừng: ủi nanh, xới đất
    fx = FIRE
    gait = "heavy"
    stride = 0.8
    lunge = "charge"
    h = dict(head=(50, 115), snout=(40, 130), tusk=(20, 105), chest=(82, 102), back=(100, 50), hip=(140, 87), fl=(55, 155), fr=(105, 158), br=(155, 150), tail=(178, 102))

    def hit(self, f, b, i):
        self.arc(f, b.lx + 30, b.ly - 4, 40, 110, 215, 11 - 4 * (i - 3), self.c)
        P.debris(f, b.lx + 16, 150, 8, 40, 1, self.d, self.dark, i, 2, 4)

    def p_special(self):                                     # xới đất hất tung
        return [dict(head=8, crouch=5), dict(head=12, crouch=8, dx=5), K(1, 2, dx=4), dict(head=-12, crouch=-2, bend=4), K(2, 1, bend=4), dict(head=5)]

    def fx_special(self, f, b, i):
        if i in (1, 2):
            X.dust(f, 34, 34, 14, 165, self.d, i, 9)
        if i in (3, 4):
            X.slash(f, 60, 110, 52, 150, 290, 13, self.c)
            P.debris(f, 34, 110, 12, 56, 1.2, self.d, self.dark, i, 2, 6)
            P.rock(f, 24 + 8 * (i - 3), 70 - 22 * (i - 3), 10, self.d, self.dark, 2)

    def p_special_b(self):                                   # gầm dựng bờm, dậm liên tiếp
        return [dict(crouch=5, head=6), K(2, 1, bend=2), K(2, 2, bend=2), K(2, 1, bend=-4), K(2, 2, bend=-3, dy=-4), K(1, 4)]

    def fx_special_b(self, f, b, i):
        if i >= 1:
            X.waves(f, b.lx + 12, b.ly - 6, 190, 3, 18, 12, self.c, i, 34)
            X.spikes(f, 104, 74, 22, 34 + 6 * (i % 3), 8, 4, self.c, 200, 340, i)
        if i in (3, 5):
            X.wall(f, 8, 80, 26, 165, self.d, 6, 3)
            X.dust(f, 60, 70, 12, 165, self.d, i, 10)

    def fx_rage(self, f, b, i):
        X.flames(f, 70, 130, 60, 26, self.c, i, 5, True)


ALL = [Chicken, Cow, DesertCamel, Horse, MountainGoat, Rabbit, RedFox, ReefCrab, SeaTurtle, Sheep, SnowOwl, WildBoar]
