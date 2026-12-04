"""Sheet tư thế thứ hai (battle2) của 14 biến thể quái đợt 014. Gọi qua battle2_foe.py.

Mỗi biến thể kế thừa đúng lớp của loài gốc, nên 8 hàng (đi, lao, chiêu A, chiêu B, đỡ, choáng, khiêu khích, nổi giận)
giống hệt loài gốc và vũ đạo của loài gốc dùng lại được. Chỉ đổi uid, màu hiệu ứng, và vài hiệu ứng hợp nguyên tố mới.
Biến thể của thú vẽ tay (thỏ, heo, cáo) đọc sheet battle của chính nó trong units/monsters (đã đổi màu, cùng bố cục).

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/battle2_foe.py --only frost_slime,golden_hare --preview server/tmp/agentC
"""

from __future__ import annotations

import math

import battle2_foe_fx as X
from battle2_foe_animals import Rabbit, RedFox, WildBoar
from battle2_foe_gate import FIRE, ICE, SAND, TIDE, VIOLET
from battle2_foe_monsters import TAU, BriarGoblin, DuskBat, FrostWisp, HighwayBandit, PrismMoth, VenomSpider, VerdantSlime, YetiBrute

GOLD = [(120, 70, 20), (214, 150, 40), (255, 214, 110), (255, 250, 220)]
SUN = [(150, 60, 20), (236, 130, 40), (255, 210, 90), (255, 250, 214)]
ABYSS = [(16, 60, 56), (40, 140, 120), (120, 230, 170), (230, 255, 210)]
EMBER = [(110, 22, 14), (220, 80, 24), (255, 160, 50), (255, 236, 150)]
CRYSTAL = [(40, 90, 160), (120, 190, 240), (210, 240, 255), (255, 255, 255)]
AURORA = [(60, 40, 130), (140, 100, 230), (150, 236, 250), (250, 240, 255)]
GHOST = [(40, 30, 90), (110, 96, 190), (190, 196, 246), (246, 248, 255)]
STARRY = [(40, 22, 80), (120, 70, 200), (210, 170, 255), (255, 244, 200)]


# ------------------------------------------------------------------ slime


class FrostSlime(VerdantSlime):
    uid = "frost_slime"
    fx = ICE

    def fx_rage(self, f, b, i):                              # mảnh băng xoay quanh thay cho dây leo
        X.orbit(f, b.cx, b.cy - 4, 40, 26, 7, 5, self.c, i, 0.5, "shard")


class TideSlime(VerdantSlime):
    uid = "tide_slime"
    fx = TIDE

    def fx_rage(self, f, b, i):                              # bọt nước sủi quanh thân
        X.puffs(f, b.cx, b.y0 + 6, 34, 14, 6, self.c, i)
        X.sparks(f, b.cx, b.y1, 44, 30, 6, self.c, i, up=True)


class VoidSlime(VerdantSlime):
    uid = "void_slime"
    fx = STARRY

    def fx_rage(self, f, b, i):                              # sao rơi quanh thân
        X.orbit(f, b.cx, b.cy - 6, 42, 26, 6, 5, self.c, i, 0.5, "star")


# ------------------------------------------------------------------ người


class BriarChieftain(BriarGoblin):
    uid = "briar_chieftain"
    fx = [(70, 30, 20), (190, 70, 40), (250, 200, 80), (255, 246, 200)]
    fx2 = [(28, 62, 24), (64, 128, 40), (140, 200, 72), (226, 246, 170)]

    def fx_rage(self, f, b, i):                              # tiếng hô đầu đàn: vòng sóng vàng quanh đầu
        X.waves(f, b.hx, b.hy + 4, 270, 2, 18, 10, self.c, i, 60)


class SandBandit(HighwayBandit):
    uid = "sand_bandit"
    fx = SAND
    fx2 = [(90, 10, 20), (180, 30, 40), (240, 90, 90), (255, 200, 200)]

    def fx_rage(self, f, b, i):                              # hút máu: giọt đỏ bay về người
        for j in range(4):
            a = TAU * j / 4 + i * 0.8
            X.orb(f, b.cx + math.cos(a) * 40, b.cy + math.sin(a) * 26, 3, self.c2)


class StormYeti(YetiBrute):
    uid = "storm_yeti"
    fx = AURORA

    def A(self, k):                                          # cùng tư thế giơ tay như người tuyết gốc
        a = super().A(k)
        if k == "raise":
            a.update(rs_p=146, ls_p=146, rs_r=30, ls_r=30)
        return a

    def fx_rage(self, f, b, i):                              # cực quang toé quanh vai
        super().fx_rage(f, b, i)
        for j in range(2):
            a = TAU * j / 2 + i * 0.9
            X.zigzag(f, (b.cx + math.cos(a) * 14, b.y0 + 20), (b.cx + math.cos(a) * 52, b.y0 - 4 + math.sin(a) * 10), self.c, i + j, 6, 1.2)


# ------------------------------------------------------------------ bay, lơ lửng, nhện


class DeepWisp(FrostWisp):
    uid = "deep_wisp"
    fx = ABYSS


class EmberBat(DuskBat):
    uid = "ember_bat"
    fx = EMBER

    def fx_rage(self, f, b, i):                              # cánh rắc than hồng
        super().fx_rage(f, b, i)
        X.flames(f, b.cx - 20, b.cx + 20, b.y1 + 4, 18, self.c, i, 4, True)


class SunMoth(PrismMoth):
    uid = "sun_moth"
    fx = SUN
    fx2 = GOLD


class AshSpider(VenomSpider):
    uid = "ash_spider"
    fx = FIRE


class CrystalSpider(VenomSpider):
    uid = "crystal_spider"
    fx = CRYSTAL


# ------------------------------------------------------------------ thú vẽ tay: đọc sheet đã đổi màu trong units/monsters


class GoldenHare(Rabbit):
    uid = "golden_hare"
    kind = "monsters"
    fx = GOLD


class SnowBoar(WildBoar):
    uid = "snow_boar"
    kind = "monsters"
    fx = ICE

    def fx_rage(self, f, b, i):                              # sương lạnh bốc lên thay cho lửa
        X.puffs(f, 96, 120, 60, 22, 6, self.c, i)
        X.orbit(f, 96, 96, 70, 40, 6, 5, self.c, i, 0.4, "shard")


class PhantomFox(RedFox):
    uid = "phantom_fox"
    kind = "monsters"
    fx = GHOST

    def hit(self, f, b, i):                                  # vuốt hồn, không có lửa
        self.claws(f, b.lx + 26, b.ly - 6, 32)

    def fx_rage(self, f, b, i):
        X.puffs(f, 128, 150, 44, 18, 6, self.c, i)


ALL = [FrostSlime, TideSlime, VoidSlime, BriarChieftain, SandBandit, StormYeti, DeepWisp, EmberBat, SunMoth, AshSpider, CrystalSpider,
       GoldenHare, SnowBoar, PhantomFox]
