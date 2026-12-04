"""Bố cục riêng của 7 vùng (hình khối mặt đất, độ cao, đường, cầu, công trình). Dùng bởi redraw_realm_maps.py.

Ví dụ (kiểm đường đi và xem sơ đồ, từ gốc repo):
    python3 tools/expedition/map_grid.py --preview server/tmp/a2
"""

from __future__ import annotations

import numpy as np

from map_grid import (ALTAR, BRIDGE, CLIFF, FIELD, FOREST, GROUND, ICE, PAD, PLAZA, ROAD, ROCK, SOLID, STAIRS, TALL, VOID,
                      WATER, Grid, catmull)

OPEN = (GROUND, TALL)


def scatter(g, mat, seed, cell, thr, only=(GROUND,), mask=None):
    """Mảng rừng / cỏ cao theo nhiễu mượt, chừa các ô giữ chỗ."""
    m = (g.wobble(seed, cell) > thr) & ~g.keep & np.isin(g.mat, only)
    if mask is not None:
        m &= mask
    g.mat[m] = mat


# ---------------------------------------------------------------- 1. Dawn Meadow: làng cũ + sông uốn + đồi
def dawn_meadow(g: Grid):
    g.put(g.border(2, 3.4, 3, 6), FOREST)
    # đồi tây bắc, dải núi đông bắc, gò Trùm
    hill = g.poly([(8, 4), (20, 3), (31, 6), (34, 13), (29, 20), (18, 19), (9, 18), (5, 11)])
    g.level(hill, 1)
    g.level(g.rect(16, 14, 24, 19), 1)
    g.level(g.rect(14, 20, 26, 24), 0)
    ridge = g.poly([(82, -3), (80, 8), (84, 18), (79, 28), (83, 37), (79, 42), (90, 45), (100, 43), (110, 45), (123, 43), (123, -3)])
    g.level(ridge, 1)
    g.level(g.rect(79, 38, 89, 44), 1)
    g.level(g.rect(79, 45, 89, 52), 0)
    g.level(g.rect(107, 38, 117, 44), 1)
    g.level(g.rect(107, 45, 117, 50), 0)
    grove = g.poly([(90, -3), (87, 8), (89, 17), (94, 21), (103, 19), (114, 21), (123, 18), (123, -3)])
    g.level(grove, 2)
    g.level(g.rect(89, 15, 99, 20), 2)
    g.level(g.rect(89, 21, 99, 28), 1)
    g.level(g.rect(46, -1, 66, 2), 1)
    # sông: thác bắc → hồ đảo → uốn quanh làng → ra nam
    river = [(55, -3), (55, 6), (51, 13), (47, 21), (39, 27), (35, 35), (40, 43), (41, 50), (36, 57), (39, 65), (47, 72), (48, 80)]
    g.put(g.line(river, 4.2, jit=0.12), WATER)
    g.put(g.disc(49, 16, 6.5, 4.6, seed=2), WATER)
    g.put(g.disc(50, 16, 2.6, 1.9, 0.05), GROUND, only=(WATER,))
    g.put(g.disc(10, 29, 5.2, 3.2, seed=5), WATER)                      # suối hoa
    g.put(g.line([(14, 30), (21, 33), (28, 34), (36, 35)], 1.9), WATER)  # rạch nối suối ra sông
    g.put(g.disc(92.2, 54.6, 2.9, 2.3, 0.1) | g.disc(96, 56, 2.6, 1.8, 0.1), WATER)                     # ao hạt đậu
    g.put(g.line([(98.6, 62), (101, 64.6), (104.5, 64.6), (107, 63)], 2.8), WATER)                         # ao lưỡi liềm
    g.put(g.disc(84, 66, 4.6, 2.9, 0.05) & ~g.disc(85, 66, 1.5, 1.0, 0), WATER)                            # ao tròn có cù lao
    g.put(g.line([(93.6, 70), (95.4, 68.6), (97.4, 69.4), (99.4, 68.4), (101, 69.6)], 2.3), WATER)         # lạch chữ S
    g.put(g.disc(75.6, 61.4, 2.3, 2.1, 0.06) | g.disc(78, 63.4, 2.0, 1.2, 0.1), WATER)                     # ao giọt nước
    # rừng bao quanh và bìa rừng chia khu
    g.put(g.poly([(44, 60), (54, 64), (66, 61), (70, 67), (64, 76), (44, 76)]), FOREST, only=OPEN)
    g.put(g.poly([(58, 2), (80, 2), (79, 7), (66, 6), (57, 9)]), FOREST, only=OPEN)
    g.put(g.disc(74, 32, 4, 7, 0.3, seed=1), FOREST, only=OPEN)
    g.put(g.disc(51, 30, 5, 3.6, 0.3, seed=7), FOREST, only=OPEN)
    g.put(g.line([(2, 21), (12, 24), (12, 21)], 4), FOREST, only=OPEN)
    g.put(g.line([(27, 25), (30, 20), (40, 20), (44, 10), (40, 4)], 4.4), FOREST, only=OPEN)
    g.put(g.line([(2, 36), (7, 37), (8, 43), (3, 45)], 3.4), FOREST, only=OPEN)
    g.put(g.line([(13, 35), (9, 34.5), (5, 32)], 2.0), GROUND, only=(FOREST, WATER))
    g.put(g.disc(4.6, 30.6, 2.2, 2.4, 0.1), GROUND, only=(FOREST, WATER))  # khoảng trống bí mật sau suối
    g.keep |= g.line([(13, 35), (9, 34.5), (5, 32)], 2.4) | g.disc(4.6, 30.6, 2.2, 2.4, 0.1)
    # đường
    g.road([(3, 51), (9, 51), (18, 50), (28, 48), (36, 49), (44, 49), (54, 47), (66, 47), (76, 51), (84, 50)], 3.0)
    g.road([(17, 50), (16, 42), (18, 37), (15, 34)], 2.2)
    g.road([(28, 48), (28, 42), (25, 37), (23, 30), (20, 25), (20, 19)], 2.0)
    g.road([(20, 19), (19, 15), (20, 11), (12, 10)], 1.8)
    g.road([(24, 50), (25, 58), (30, 66)], 2.0)
    g.road([(58, 47), (61, 41), (62, 30), (65, 20), (70, 11)], 2.2)
    g.road([(64, 24), (58, 18), (54, 16)], 1.6)
    g.road([(76, 51), (81, 57), (90, 62), (98, 60), (105, 58.5), (110, 62), (111, 67)], 2.2)
    g.road([(108, 60), (111, 55), (112, 48)], 1.6)
    g.road([(84, 45), (86, 38), (94, 34), (101, 37), (112, 38)], 2.4)
    g.road([(94, 34), (95, 28), (94, 24)], 2.4)
    g.road([(112, 42), (112, 38)], 1.6)
    g.road([(101, 36), (107, 33)], 1.8)
    g.road([(94, 20), (96, 14), (104, 12), (112, 12)], 2.8)
    # ruộng, làng
    for x0, y0, x1, y1 in ((8, 60, 15, 63), (17, 61, 22, 64), (8, 66, 15, 69), (18, 67, 23, 69)):
        g.put(g.rect(x0, y0, x1, y1), FIELD, only=OPEN)
        g.keep |= g.rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1)
        g.prop("fence", x0, y0 - 1, x1 - x0 + 1, 1)
    g.prop("scarecrow", 16, 65, 1, 1)
    g.prop("signpost", 30, 46, 1, 1)
    g.prop("signpost", 78, 50, 1, 1)
    g.put(g.disc(18, 51, 5.5, 3.4, 0.1), PLAZA, only=(GROUND, TALL, ROAD))
    g.keep |= g.disc(18, 51, 12, 8, 0)
    g.bridge(39, 47, 43, 51, "h", "stone")
    g.bridge(53, 15, 56, 16, "h", "wood")
    g.bridge(24, 32, 26, 35, "v", "wood")
    g.cells([(x, 47) for x in range(39, 44)] + [(x, 51) for x in range(39, 44)], WATER)
    g.spans = [s for s in g.spans if s.style != "bridge:stone"]
    g.bridge(39, 48, 43, 50, "h", "stone")
    g.stairs(19, 20, 21, 21)
    g.stairs(83, 45, 85, 46)
    g.stairs(93, 21, 95, 22)
    g.crossing("ladder", (112, 47), (112, 43), "meadow_mine_ladder")
    # công trình
    for kind, x, y, w, h in (("hip_house", 8, 46, 5, 3), ("house", 22, 46, 5, 3), ("house", 26, 54, 4, 3), ("house", 6, 57, 4, 3),
                             ("house", 14, 57, 5, 3)):
        g.prop(kind, x, y, w, h, seed=x)
    g.prop("well", 15, 53, 2, 1)
    g.prop("shrine_stone", 17, 45, 1, 1)
    g.prop("windmill", 5, 41, 4, 3, big=True)
    g.prop("great_tree", 54, 37, 6, 3, big=True)
    g.prop("mine_gate", 106, 31, 4, 2)
    g.prop("ruin_arch", 100, 8, 5, 2, big=True)
    g.prop("ruin_wall", 110, 8, 3, 1)
    g.prop("ruin_wall", 10, 8, 3, 1)
    g.prop("obelisk", 13, 9, 1, 1)
    g.prop("cart", 29, 51, 2, 1)
    for x, y in ((31, 70), (34, 64), (27, 69), (33, 68)):
        g.prop("fruit_tree", x, y, 1, 1)
    g.prop("camp_tent", 63, 38, 2, 1)
    g.prop("boat", 33, 59, 1, 1, block=False)


# ---------------------------------------------------------------- 2. Everfrost Peaks: leo bậc quanh hồ băng
def everfrost(g: Grid):
    g.put(g.border(1, 2.6, 5, 6), FOREST)
    # bậc: đông (1), bắc (2), đỉnh tây bắc (3)
    g.level(g.poly([(79, 14), (77, 24), (80, 34), (77, 44), (82, 48), (98, 48), (106, 48), (106, 14)]), 1)
    g.level(g.rect(82, 44, 96, 48), 1)
    g.level(g.rect(82, 49, 96, 54), 0)
    g.level(g.poly([(37, -3), (36, 8), (38, 15), (50, 17), (64, 16), (76, 18), (88, 17), (106, 17), (106, -3)]), 2)
    g.level(g.rect(86, 12, 98, 17), 2)
    g.level(g.rect(86, 18, 98, 22), 1)
    g.level(g.poly([(-3, -3), (-3, 25), (8, 28), (20, 27), (31, 28), (37, 22), (38, 10), (38, -3)]), 3)
    g.level(g.rect(33, 6, 38, 14), 3)
    g.level(g.rect(39, 6, 48, 14), 2)
    g.level(g.rect(17, 22, 24, 27), 3)
    # hồ băng giữa
    g.put(g.disc(52, 34, 23, 12, 0.10, seed=3), ICE)
    g.put(g.disc(50, 32, 8, 4.4, 0.22, seed=1), WATER, only=(ICE,))
    g.put(g.disc(66, 37, 4, 2.2, 0.3, seed=4), WATER, only=(ICE,))
    g.put(g.disc(36, 37, 3.6, 2, 0.3, seed=6), WATER, only=(ICE,))
    g.put(g.disc(54.4, 13.8, 2.6, 1.3, 0.25, seed=2) | g.line([(54, 13.8), (55.2, 14.8), (56.2, 16.4), (56, 19)], 2.6, jit=0.18), WATER)  # hồ nguồn
    g.put(g.line([(56, 17), (56, 20.6)], 3.2), WATER)                                   # thác đóng băng
    g.put(g.disc(55.6, 22.2, 3.0, 1.5, 0.22, seed=5) | g.line([(55, 22), (53.4, 23.4), (53.8, 24.8)], 2.0), WATER)   # vũng chân thác
    g.put(g.disc(58, 24.4, 3.2, 1.6, 0.1), ICE)
    # dấu chân: người dân, thú rừng
    g.trails = [[(20, 41), (22, 45), (25, 47), (28, 50)], [(60, 24), (64, 26), (67, 30), (71, 37), (74, 41)], [(33, 21), (29, 23), (25, 20), (21, 18)],
                [(97, 27), (99, 30), (97, 36), (97, 40)], [(62, 11), (66, 13.5), (72, 14), (80, 13)], [(10, 47), (14, 49), (18, 47), (25, 43)],
                [(44, 47), (40, 45), (37, 43)], [(66, 57), (72, 59), (79, 58), (85, 59)], [(85, 25), (83, 30), (86, 36)], [(5, 14), (8, 18), (14, 20), (19, 21)]]
    # thung lũng thông phía tây
    g.put(g.line([(28, 30), (27, 38), (29, 44), (33, 47)], 3.2), FOREST, only=OPEN)
    g.put(g.disc(9, 37, 4, 5, 0.3, seed=2), FOREST, only=OPEN)
    g.put(g.disc(76, 47.5, 4.4, 2.4, 0.2, seed=2), FOREST, only=OPEN)
    g.put(g.disc(47, 60, 8, 2.4, 0.2, seed=5), FOREST, only=OPEN)
    g.put(g.line([(34, 47.5), (40, 47.5)], 2.0), FOREST, only=OPEN)
    g.put(g.disc(101, 33, 3, 6, 0.2, seed=9), FOREST, only=OPEN)
    g.put(g.disc(84, 5, 5, 2.4, 0.2), FOREST, only=OPEN)
    g.put(g.disc(47, 4.5, 5, 2.0, 0.2), FOREST, only=OPEN)
    # đường
    g.road([(3, 55), (9, 55), (22, 54), (34, 53), (48, 51), (62, 53), (76, 55), (88, 54), (97, 57)], 2.8)
    g.road([(22, 53), (20, 46), (20, 36)], 1.8)
    g.road([(50, 51), (50, 46), (48, 42)], 1.8)
    g.road([(88, 48), (87, 42), (91, 34), (90, 27), (92, 21)], 2.4)
    g.road([(90, 28), (97, 27)], 1.6)
    g.road([(91, 36), (97, 43)], 1.6)
    g.road([(92, 17), (90, 11), (76, 10), (62, 10), (52, 11), (44, 10), (38, 10)], 2.6)
    g.road([(38, 10), (30, 10), (24, 14), (19, 13), (10, 11)], 2.6)
    g.road([(28, 13), (31, 21)], 1.6)
    g.road([(22, 15), (20, 25)], 1.6)
    g.stairs(87, 49, 89, 50)
    g.stairs(91, 18, 93, 19)
    g.stairs(38, 9, 40, 11, "h")
    g.crossing("ladder", (20, 35), (20, 26), "snow_summit_ladder")
    # công trình
    g.prop("ice_temple", 57, 7, 9, 4, big=True)
    g.prop("frost_spire", 46, 33, 3, 2, big=True)
    g.prop("log_hut", 16, 40, 4, 3)
    g.prop("ruin_wall", 99, 25, 2, 1)
    g.prop("obelisk", 97, 41, 1, 1)
    g.prop("watch_tower", 33, 19, 2, 2)
    g.prop("frozen_boat", 72, 40, 3, 1)
    g.prop("throne_arch", 16, 8, 6, 2, big=True)
    g.prop("shrine_stone", 45, 47, 1, 1)
    g.prop("ice_cave", 60, 22, 3, 1)
    for x, y in ((40, 31), (62, 29), (58, 41), (70, 33)):
        g.prop("ice_shard", x, y, 1, 1)


# ---------------------------------------------------------------- 3. Sunken Dunes: ốc đảo + hẻm đá + đền chìm cát + đồng hồ cát
def sunken_dunes(g: Grid):
    g.put(g.border(1, 2.2, 7, 6), ROCK)
    # cao nguyên đá
    mesa = g.poly([(34, -3), (33, 10), (36, 24), (33, 36), (36, 48), (32, 58), (36, 67), (60, 67), (62, 58), (60, 40), (62, 30), (60, 16), (62, -3)])
    g.level(mesa, 2)
    gorge = g.line([(28, 22), (38, 22), (44, 16), (50, 13), (55, 20), (50, 28), (45, 36), (49, 45), (57, 48), (66, 46)], 9)
    gorge |= g.line([(49, 30), (55, 33.5)], 7.6) | g.line([(47, 15), (43, 11), (42, 6)], 6.6) | g.line([(54, 20), (58, 21)], 5.6)
    g.level(gorge, 0)
    g.level(g.rect(28, 18, 37, 25), 0)
    g.put(g.rect(33, 18, 35, 20) | g.rect(33, 24, 35, 25), ROCK)
    # thềm đền bắc
    terrace = g.poly([(63, -3), (62, 12), (63, 24), (70, 27), (84, 26), (98, 27), (111, 26), (111, -3)])
    g.level(terrace, 1)
    g.level(g.rect(74, 20, 82, 26), 1)
    g.level(g.rect(74, 27, 82, 31), 0)
    g.level(g.rect(91, 20, 101, 26), 1)
    # tường đá quanh sân đồng hồ cát
    court = g.rect(81, 27, 111, 67)
    g.level(court, 2)
    glass = g.disc(96, 36, 9.5, 6.2, 0.05) | g.rect(94, 40, 98, 48) | g.disc(96, 53, 10, 6.6, 0.05) | g.rect(92, 27, 100, 34)
    g.level(glass, 0)
    g.level(g.rect(91, 20, 101, 26), 1)
    # ốc đảo
    g.put(g.disc(19, 29, 7, 4.6, 0.2, seed=2), WATER)
    g.put(g.line([(19, 33), (16, 40), (10, 48), (12, 56)], 1.8), WATER)
    g.put(g.disc(19, 29, 9.5, 6.6, 0.2, seed=2), GROUND, only=(ROCK,))
    g.var[g.disc(19, 29, 10.5, 7.4, 0.2, seed=2)] = 1
    g.var[g.line([(19, 33), (16, 40), (10, 48), (12, 56)], 5)] = 1
    g.put(g.disc(27, 11, 4, 5, 0.3, seed=1), ROCK, only=OPEN)
    g.put(g.disc(6, 33, 3, 5, 0.3, seed=2), ROCK, only=OPEN)
    g.put(g.disc(67, 60, 4, 3, 0.3, seed=2), ROCK, only=OPEN)
    g.put(g.disc(76, 37, 3, 2, 0.3, seed=3), ROCK, only=OPEN)
    g.put(g.disc(101, 16, 4, 3, 0.3, seed=3), ROCK, only=OPEN)
    g.var[g.disc(70, 53, 8, 5, 0.25, seed=4)] = 2  # cát lún
    # đường
    g.road([(3, 44), (9, 44), (16, 43), (22, 38), (28, 30), (30, 22), (38, 22), (44, 16), (50, 13), (55, 20), (50, 28), (45, 36), (49, 45), (57, 48), (64, 46), (68, 40), (74, 34), (78, 30)], 2.2)
    g.road([(50, 29), (55, 33)], 1.6)
    g.road([(8, 44), (8, 38), (9.5, 32), (9.5, 26), (12, 20)], 1.6)
    g.road([(20, 40), (24, 47), (20, 52)], 1.6)
    g.road([(66, 44), (70, 54)], 1.6)
    g.road([(78, 26), (78, 21), (88, 18), (96, 20), (96, 26)], 2.6, mat=PLAZA)
    g.road([(78, 21), (70, 18), (64, 21)], 2.0, mat=PLAZA)
    g.road([(92, 18), (100, 9)], 1.8, mat=PLAZA)
    g.road([(96, 27), (96, 36), (96, 44), (96, 57)], 3.0, mat=PLAZA)
    g.put(g.disc(96, 52, 6, 4, 0), PLAZA, only=(GROUND, ROAD, TALL))
    g.bridge(10, 43, 14, 44, "h", "wood")
    g.stairs(77, 27, 79, 28)
    g.stairs(95, 27, 97, 28)
    g.crossing("rope", (57, 21), (64, 21), "desert_gorge_rope")
    # công trình
    g.prop("sunken_temple", 71, 15, 14, 8, big=True)
    g.prop("wyrm_bones", 14, 55, 6, 1, big=True)
    g.prop("rock_arch", 42, 13, 3, 1, block=False, big=True)
    g.prop("nomad_tent", 27, 37, 3, 2)
    g.prop("nomad_tent", 10, 38, 3, 2)
    for x, y in ((67, 23), (73, 23), (83, 23), (88, 22)):
        g.prop("sun_column", x, y, 1, 1)
    for x, y in ((90, 34), (102, 34), (88, 51), (104, 51), (88, 56), (104, 56)):
        g.prop("sun_column", x, y, 1, 1)
    g.prop("hourglass", 95, 38, 3, 2, big=True)
    g.prop("ruin_wall", 65, 52, 3, 1)
    g.prop("ruin_wall", 100, 7, 3, 1)
    g.prop("obelisk", 70, 57, 1, 1)
    g.prop("cart", 30, 45, 2, 1)
    g.prop("well", 73, 41, 2, 1)
    for x, y in ((12, 26), (27, 27), (14, 33), (26, 32), (24, 24), (11, 31)):
        g.prop("palm", x, y, 1, 1)


# ---------------------------------------------------------------- 4. Abyssal Sanctum: rãnh sâu + rạn san hô hình vòng
def abyssal(g: Grid):
    g.put(g.rect(0, 0, 103, 63), WATER)
    outer = g.disc(68, 32, 32, 27, 0.05, seed=2)
    inner = g.disc(68, 32, 19, 14, 0.05, seed=3)
    isle = g.disc(67, 32, 12, 8.4, 0.06, seed=1)
    g.put(outer, GROUND)
    g.put(inner, WATER)
    g.put(isle, GROUND)
    west = g.poly([(-3, 4), (14, 3), (25, 8), (29, 18), (27, 28), (30, 34), (28, 44), (30, 54), (24, 61), (8, 62), (-3, 62)])
    g.put(west, GROUND)
    # tường san hô
    g.put(g.border(1, 2.4, 11, 5), ROCK, only=(GROUND, TALL))
    g.put(g.disc(20, 62, 10, 3, 0.2), ROCK, only=OPEN)
    g.put(g.line([(9, 2), (11, 12), (8, 17), (3, 18)], 2.4), ROCK, only=OPEN)
    g.put(g.line([(2, 28), (9, 30)], 2.6), ROCK, only=OPEN)
    g.put(g.line([(21, 38), (26, 40), (30, 40)], 2.4), ROCK, only=OPEN)
    for x0, y0, x1, y1 in ((69, 42, 71, 62), (82, 0, 84, 22)):
        g.put(g.rect(x0, y0, x1, y1), ROCK, only=OPEN)
    # cụm san hô mọc so le hai bên để các tường trên không thành hàng thẳng
    for x, y, a, b in ((22.5, 37, 1.6, 1.2), (26.5, 41.6, 2.2, 1.3), (29.5, 38.6, 1.2, 1.2), (4.5, 30.6, 1.8, 1.3), (8.6, 28.4, 1.3, 1.0),
                       (68, 44.4, 1.6, 1.2), (72.4, 47.2, 1.7, 1.4), (67.6, 49, 1.3, 1.1), (72.2, 57.4, 1.6, 1.2), (67.4, 59, 1.5, 1.1),
                       (81, 3.6, 1.6, 1.2), (85.4, 6.4, 1.5, 1.2), (80.8, 15.6, 1.5, 1.2), (85.6, 18, 1.8, 1.4), (81.4, 20.6, 1.4, 1.1), (12.6, 8, 1.5, 1.8), (9, 15, 1.4, 1.2)):
        g.put(g.disc(x, y, a, b, 0.25, seed=int(x)), ROCK, only=OPEN)
    g.put(g.disc(52, 9, 3, 2, 0.3, seed=1), ROCK, only=OPEN)
    g.put(g.disc(44, 40, 2, 3.4, 0.3, seed=2), ROCK, only=OPEN)
    g.put(g.disc(58, 55, 4, 2, 0.3, seed=2), ROCK, only=OPEN)
    g.put(g.disc(80, 56, 4, 2, 0.3, seed=3), ROCK, only=OPEN)
    g.put(g.disc(96, 36, 2, 3, 0.3, seed=3), ROCK, only=OPEN)
    # đường
    g.road([(3, 56), (9, 56), (14, 50), (15, 46), (20, 40), (24, 35), (28, 34), (38, 34), (42, 34)], 2.6)
    g.road([(18, 42), (17, 34), (18, 28), (22, 25), (22, 20), (24, 17), (27, 15)], 2.0)   # tới dân biển rồi lối tắt dây
    g.road([(18, 28), (14, 26)], 1.6)                                                   # bia đá trước mũi tàu
    g.road([(22, 19), (18, 16), (14, 12), (8, 12), (6, 11)], 1.6)                        # vòng sau tàu tới rương ẩn
    g.road([(42, 34), (40, 24), (46, 14), (54, 10), (60, 10), (70, 9), (80, 11), (90, 16)], 2.4)
    g.road([(42, 34), (42, 43), (50, 51), (58, 51), (66, 53), (78, 52), (87, 49), (92, 46), (94, 38), (91, 32)], 2.6)
    g.road([(90, 16), (95, 24), (91, 32)], 2.2)
    g.road([(91, 32), (76, 32), (70, 32), (62, 32)], 2.8, mat=PLAZA)
    g.put(g.disc(67, 32, 9, 5.4, 0), PLAZA, only=(GROUND,))
    for x, y0, y1 in ((70, 52, 54),):
        g.put(g.rect(69, y0, 71, y1), ROAD, only=(ROCK,))
    g.put(g.rect(82, 11, 84, 12), ROAD, only=(ROCK,))
    g.put(g.rect(82, 9, 84, 10), ROCK)
    g.put(g.rect(82, 13, 84, 14), ROCK)
    g.put(g.rect(69, 50, 71, 51), ROCK)
    g.put(g.rect(69, 55, 71, 56), ROCK)
    g.bridge(30, 33, 38, 35, "h", "coral")
    g.bridge(78, 31, 88, 33, "h", "marble")
    g.crossing("rope", (27, 15), (42, 16), "abyss_wreck_rope")
    g.put(g.disc(42, 16, 1.6, 1.4, 0), GROUND)
    g.put(g.disc(26, 15, 1.8, 1.4, 0), GROUND, only=(ROCK, WATER))
    g.keep |= g.rect(76, 13, 76, 19)
    # cồn cỏ, kiểu nền
    g.var[g.disc(20, 50, 8, 5, 0.3)] = 1
    g.var[g.disc(52, 48, 8, 4, 0.3)] = 1
    g.var[g.disc(90, 22, 6, 5, 0.3)] = 1
    g.prop("shipwreck", 11, 22, 9, 4, big=True)
    g.prop("sea_dome", 64, 28, 6, 3, big=True)
    g.prop("whale_bones", 52, 48, 7, 1, big=True)
    g.prop("giant_clam", 57, 13, 2, 1)
    g.prop("sea_column", 77, 29, 1, 1)
    g.prop("sea_column", 77, 35, 1, 1)
    g.prop("sea_column", 90, 29, 1, 1)
    g.prop("sea_column", 90, 35, 1, 1)
    g.prop("sea_column", 37, 31, 1, 1)
    g.prop("sea_column", 37, 37, 1, 1)
    g.prop("ruin_wall", 84, 46, 3, 1)
    g.prop("ruin_wall", 11, 41, 3, 1)
    g.prop("obelisk", 53, 12, 1, 1)
    g.prop("anchor_relic", 24, 21, 2, 1)
    g.prop("ruin_arch", 88, 42, 4, 1, big=True)


# ---------------------------------------------------------------- 5. Cinder Caldera: hẻm dung nham + xưởng rèn cổ
def caldera(g: Grid):
    g.put(g.border(1, 2.4, 13, 5), ROCK)
    l1 = [(107, 47), (92, 46), (85, 47), (72, 50), (54, 46), (36, 50), (20, 45), (-3, 47)]
    l2 = [(-3, 22), (8, 24), (14, 24), (30, 20), (48, 25), (66, 22), (84, 26), (107, 22)]
    g.put(g.line(l1, 5.4, jit=0.12), WATER)
    g.put(g.line(l2, 5.4, jit=0.12, seed=2), WATER)
    g.put(g.disc(30, 48, 5, 2.4, 0.2), WATER)
    g.put(g.disc(57, 32, 4.5, 2.2, 0.3, seed=2), WATER)
    g.put(g.disc(26, 33, 3.2, 2, 0.3, seed=1), WATER)
    g.put(g.disc(82, 35, 3.6, 2.2, 0.3, seed=4), WATER)
    # hai bậc cao dần về bắc, sông dung nham chảy dưới chân vách
    def north_of(pts, off):
        c = catmull(pts)
        return g.yy < np.interp(g.xx[0], c[:, 0], c[:, 1])[None, :] - off
    g.level(north_of(l1, 5.2), 1)
    g.level(g.rect(81, 36, 89, 42), 1)
    g.level(g.rect(81, 43, 89, 46), 0)
    g.level(north_of(l2, 5.2), 2)
    g.level(g.rect(10, 16, 18, 19), 2)
    g.level(g.rect(10, 20, 18, 23), 1)
    g.level(g.poly([(39, 29), (47, 29), (49, 32), (42, 34), (37, 32)]), 2)
    # xưởng rèn: nền đá lát + tường
    forge = g.rect(34, 4, 66, 17)
    g.put(forge, PLAZA, only=(GROUND, ROCK, TALL))
    for m in (g.rect(34, 3, 66, 3), g.rect(33, 4, 33, 8), g.rect(33, 13, 33, 17), g.rect(66, 4, 66, 7), g.rect(66, 13, 66, 17)):
        g.put(m, ROCK, only=(PLAZA, GROUND))
    for x0, y0, x1, y1 in ((37, 15, 45, 15), (55, 15, 61, 15), (45, 12, 45, 15)):
        g.put(g.rect(x0, y0, x1, y1), WATER, only=(PLAZA,))          # máng kim loại nóng chảy
    g.put(g.rect(73, 1, 75, 21), ROCK, only=(GROUND, TALL, PLAZA))
    g.put(g.rect(73, 9, 75, 11), PLAZA)
    # miệng núi lửa: hào dung nham quanh đấu trường
    g.put(g.disc(91, 11, 14, 9.2, 0.05), WATER, only=(GROUND, TALL, ROCK))
    g.put(g.disc(91, 11, 10.4, 6.4, 0.05), GROUND)
    g.put(g.disc(91, 11, 8, 4.8, 0.02), PLAZA)
    # đường
    g.road([(3, 57), (9, 57), (22, 57), (36, 56), (50, 57), (64, 55), (76, 57), (85, 55), (97, 57)], 2.8)
    g.road([(85, 42), (80, 39), (72, 35), (66, 35), (54, 37), (42, 37), (30, 37), (20, 36), (14, 32), (14, 29)], 2.6)
    g.road([(85, 52), (85, 56)], 2.6)
    g.road([(85, 41), (95, 36)], 1.8)
    g.road([(22, 38), (12, 39), (5, 39)], 1.4)
    g.road([(50, 52), (50, 57)], 1.6)
    g.road([(50, 40), (50, 38)], 1.6)
    g.road([(64, 29), (66, 36)], 1.6)
    g.road([(14, 20), (16, 13), (24, 10), (34, 10), (50, 10), (66, 10), (74, 10), (84, 11)], 2.8)
    g.bridge(84, 45, 86, 51, "v", "basalt")
    g.stairs(84, 43, 86, 44)
    g.bridge(13, 22, 15, 28, "v", "basalt")
    g.stairs(13, 20, 15, 21)
    g.bridge(77, 10, 81, 12, "h", "basalt")
    g.put(g.rect(76, 9, 77, 12), PLAZA, skip=())
    g.crossing("rope", (50, 52), (50, 40), "volcano_chain_south")
    g.crossing("rope", (64, 27), (64, 16), "volcano_chain_north")
    # công trình
    g.prop("great_forge", 46, 9, 9, 5, big=True)
    g.prop("anvil", 42, 13, 2, 1)
    g.prop("anvil", 58, 12, 2, 1)
    g.prop("forge_chimney", 38, 8, 2, 2)
    g.prop("forge_chimney", 61, 8, 2, 2)
    g.bare |= g.rect(73, 7, 75, 8)
    g.prop("basalt_gate", 73, 8, 3, 1, block=False, big=True)
    g.prop("titan_bones", 70, 34, 5, 1, big=True)
    g.prop("ruin_wall", 46, 60, 3, 1)
    g.prop("obelisk", 79, 14, 1, 1)
    g.prop("obelisk", 79, 8, 1, 1)
    g.prop("log_hut", 62, 53, 4, 2, style="stone")
    g.prop("cart", 28, 60, 2, 1)
    g.prop("lava_statue", 84, 6, 1, 1)
    g.prop("lava_statue", 97, 6, 1, 1)
    g.prop("magma_tube", 4, 36, 3, 1)


# ---------------------------------------------------------------- 6. Nocturne Veil: khu phố cổ trăng treo + rừng tơ
def nocturne(g: Grid):
    g.put(g.border(1, 1.8, 17, 5), FOREST)
    g.level(g.poly([(26, -3), (26, 8), (30, 11), (52, 11), (66, 11), (74, 11), (78, 10), (78, -3)], smooth=False), 1)
    g.level(g.rect(27, 0, 75, 11), 1)
    g.level(g.rect(76, 0, 103, 11), 1)
    g.level(g.poly([(76, 11), (90, 11), (107, 12), (107, 15), (88, 14), (76, 12)]), 1)
    g.level(g.rect(80, 12, 90, 22), 0)
    # kênh đào
    g.put(g.rect(2, 37, 73, 39), WATER, skip=())
    g.put(g.rect(26, 14, 28, 37), WATER, only=(GROUND, FOREST))
    g.put(g.rect(26, 30, 28, 32), GROUND, skip=())
    g.put(g.disc(50, 27, 5.4, 3.2, 0.0), WATER)                        # ao trăng
    g.pools = [(50, 27, 5.5, 3.35)]
    g.put(g.rect(26, 12, 28, 13), WATER, only=(GROUND, CLIFF))
    # tường thành đông
    g.put(g.rect(74, 12, 76, 62), ROCK)
    g.put(g.rect(74, 25, 76, 27), PLAZA, skip=())
    g.put(g.rect(74, 0, 76, 11), ROCK)
    g.put(g.rect(74, 7, 76, 9), PLAZA, skip=())
    # rừng tơ
    g.put(g.rect(77, 13, 103, 63), FOREST, only=(GROUND, TALL))
    g.put(g.line([(77, 26), (82, 24), (85, 20), (92, 21), (96, 26), (93, 32), (87, 35), (86, 40), (90, 44), (88, 50), (86, 55), (92, 58), (96, 55)], 4.2), GROUND, only=(FOREST,))
    g.put(g.line([(85, 20), (84, 15), (84, 11)], 3.6), GROUND, only=(FOREST,))
    g.put(g.line([(96, 26), (99, 34), (97, 40), (91, 43)], 3.0), GROUND, only=(FOREST,))
    g.put(g.line([(95, 24), (98, 18)], 3), GROUND, only=(FOREST,))
    g.put(g.disc(90, 44, 5, 3.6, 0.15), GROUND, only=(FOREST,))
    g.put(g.disc(86, 55, 4, 2.8, 0.2), GROUND, only=(FOREST,))
    g.put(g.disc(85, 20, 4, 3, 0.2), GROUND, only=(FOREST,))
    g.put(g.disc(95, 34, 3.4, 2.6, 0.2), GROUND, only=(FOREST,))
    g.put(g.disc(99, 47, 3.4, 2.6, 0.2, seed=1), WATER, only=(FOREST,))
    g.put(g.line([(99, 45), (94, 44)], 2), GROUND, only=(FOREST,))
    # đường phố lát đá (ô bàn cờ lệch)
    P = dict(mat=PLAZA, smooth=False)
    g.road([(50, 62), (50, 57), (50, 46), (50, 33)], 3.2, **P)
    g.road([(14, 48), (72, 48)], 2.6, **P)
    g.road([(20, 48), (20, 56), (34, 56), (34, 48)], 2.0, **P)
    g.road([(62, 48), (62, 57), (70, 57)], 2.0, **P)
    g.road([(38, 48), (38, 51)], 2.0, **P)
    g.road([(50, 34), (32, 34), (32, 18), (44, 18)], 2.4, **P)
    g.road([(50, 20), (50, 18), (58, 18), (58, 13)], 2.4, **P)
    g.road([(44, 18), (68, 18), (68, 26), (74, 26)], 2.4, **P)
    g.road([(50, 34), (64, 34), (64, 26)], 2.4, **P)
    g.put(g.disc(50, 27, 9.4, 6.6, 0), PLAZA, only=(GROUND,))
    g.road([(77, 8), (64, 8), (46, 7), (36, 7)], 3.0, mat=PLAZA)
    g.road([(16, 31), (29, 31)], 1.6, **P)
    g.road([(77, 26), (82, 24), (85, 20), (92, 21), (96, 26), (93, 32), (87, 35), (86, 40), (90, 44)], 1.8)
    g.road([(85, 20), (84, 15), (84, 11), (80, 8)], 1.8)
    g.road([(90, 44), (88, 50), (86, 55), (92, 58), (96, 55)], 1.6)
    g.bridge(49, 36, 51, 40, "v", "moon")
    g.bridge(26, 30, 28, 32, "h", "moon")
    g.stairs(57, 12, 58, 13)
    g.stairs(83, 12, 85, 14)
    # nhà phố (khối nhà quay mặt ra đường)
    for i, (x, y, w, h) in enumerate(((14, 45, 5, 3), (21, 45, 5, 3), (28, 45, 5, 3), (36, 45, 5, 3), (54, 45, 5, 3), (62, 45, 5, 3), (68, 45, 4, 3),
                                      (22, 53, 5, 3), (28, 53, 4, 3), (42, 55, 5, 3), (54, 54, 5, 3), (64, 54, 5, 3), (13, 60, 5, 3), (22, 60, 5, 3), (30, 60, 5, 3), (41, 60, 5, 2), (55, 60, 5, 2), (64, 61, 5, 2),
                                      (34, 23, 5, 3), (34, 30, 5, 3), (60, 23, 5, 3), (54, 16, 3, 2), (62, 16, 4, 3), (44, 16, 5, 2), (35, 16, 5, 3), (67, 33, 4, 4),
                                      (12, 22, 5, 3), (19, 22, 5, 3), (12, 35, 5, 3), (20, 35, 4, 2), (11, 28, 3, 3), (21, 28, 4, 3))):
        kinds = ("townhouse", "hip_house", "tall_house", "shop_house", "turret_house")
        kind = kinds[(i * 2 + (x + y) // 7) % 5]
        if h < 3 and kind in ("turret_house", "tall_house"):
            kind = "hip_house"
        g.prop(kind, x, y, w, h, seed=i * 3 + x)
        g.homes = getattr(g, "homes", []) + [(x, y, w, h, i)]
        g.low |= g.rect(x - 1, y + 1, x + w, y + 3)
    g.put(g.rect(16, 29, 20, 32), PLAZA, only=(GROUND, TALL))
    g.put(g.rect(2, 2, 25, 19), FOREST, only=(GROUND, TALL))
    g.prop("hanging_moon", 48, 28, 5, 2, block=False, big=True)
    g.prop("clock_tower", 63, 6, 3, 3, big=True)
    g.prop("moon_arch", 49, 11, 1, 1, block=False, hidden=True)
    g.prop("web_gate", 77, 9, 3, 1, block=False, big=True)
    g.prop("silk_cocoon", 88, 18, 1, 1)
    g.prop("silk_cocoon", 99, 30, 1, 1)
    g.prop("silk_cocoon", 84, 52, 1, 1)
    g.prop("silk_cocoon", 93, 47, 1, 1)
    g.prop("giant_web", 92, 18, 4, 1, big=True)
    g.prop("giant_web", 88, 32, 3, 1, big=True)
    for x, y in ((18, 49), (36, 49), (40, 50), (30, 33), (66, 35), (46, 62), (54, 62), (46, 47), (54, 49), (29, 50), (42, 22), (58, 22), (42, 33), (58, 33), (33, 26), (66, 20), (30, 9), (40, 5), (52, 5), (60, 10), (70, 10)):
        g.prop("lamp_post", x, y, 1, 1)
    g.prop("throne_arch", 43, 4, 7, 2, big=True)
    g.prop("fountain", 34, 51, 2, 1)
    g.prop("shrine_stone", 56, 46, 1, 1)
    g.prop("cart", 67, 50, 2, 1)
    g.prop("moon_statue", 56, 23, 1, 1)


# ---------------------------------------------------------------- 7. Aurora Zenith: đảo mây nối cầu sáng
def aurora(g: Grid):
    g.mat[:] = VOID
    isles = [(11, 60, 9.5, 7.2, 1), (32, 56, 10, 8, 2), (32, 34, 11, 9.6, 3), (56, 58, 10, 7.4, 4), (58, 32, 12, 9.6, 5), (82, 56, 11, 7.6, 6),
             (84, 32, 10, 8.6, 7), (82, 12, 11, 8.2, 8), (108, 38, 11, 9.6, 9), (110, 60, 10, 6.6, 10), (110, 15, 15, 9.6, 11), (31, 12, 7, 5, 12)]
    for x, y, a, b, s in isles:
        m = g.disc(x, y, a, b, 0.10, seed=s)
        g.put(m, GROUND)
        g.isle[m] = s
    # mỏm đá, bãi nhô ra ngoài mép (ô chặn): mỗi đảo một dáng riêng, không lấy mất ô đi được nào
    horn = lambda *p, w=3.4: g.line(list(p), w)
    tips = {
        1: [g.disc(3.5, 53.5, 3, 2.2, 0.2), g.disc(8, 67, 4, 1.8, 0.2), g.disc(17, 66.5, 2.6, 1.6, 0.2)],
        2: [g.disc(23.5, 63, 3.4, 2.4, 0.2), g.disc(40.5, 63, 3.6, 2.6, 0.2), g.disc(41.5, 50.5, 2.4, 2, 0.2)],
        3: [g.poly([(21, 27), (15.5, 23), (19.5, 31)], False), g.poly([(20, 33), (13.5, 37), (21, 39)], False), g.poly([(40, 27), (46, 22.5), (43, 30)], False)],
        4: [g.rect(46, 50.5, 66, 65.5)],
        5: [g.poly([(49, 39), (67, 39), (62, 45), (58, 49), (54, 45)], False)],
        6: [horn((91, 60), (96, 58), (99, 54), (99, 50), (96, 47.5), w=3.8)],
        7: [g.poly([(90, 24), (97, 20), (94, 28)], False), g.poly([(78, 24), (71, 20), (74, 28)], False), g.poly([(74, 37), (71, 44), (78, 40)], False),
            g.poly([(94, 37), (97, 44), (90, 40)], False)],
        8: [g.rect(72, 4, 92, 8), g.rect(75, 1.5, 78, 5), g.rect(86, 1.5, 89, 5)],
        9: [g.poly([(116, 30), (124, 26.5), (119, 35)], False), g.poly([(118, 37), (126, 40), (117, 42)], False), g.poly([(100, 45), (97, 51), (104, 47)], False)],
        10: [g.disc(101, 64, 4.4, 3.4, 0.2), g.disc(121, 58.5, 3.8, 4.4, 0.2), g.disc(116, 67, 4.4, 2.4, 0.2)],
        11: [horn((97, 10), (94, 6), (95, 1), w=3.2), horn((123, 10), (126, 5), (125, 1), w=3.2)],
        12: [horn((24.6, 14), (22.4, 10), (23.6, 5.5), (27.5, 2.6), w=3.4)],
    }
    for s, ms in tips.items():
        for m in ms:
            m = m & (g.mat == VOID)
            g.mat[m] = FOREST
            g.isle[m] = s
    g.put(g.disc(58, 44, 2.6, 2.2, 0.06) | g.rect(57, 44, 59, 50), WATER, only=(FOREST,))   # suối đổ xuống trời ở đảo vườn
    g.put(g.disc(101, 65, 1.9, 1.5, 0.06) | g.rect(100, 65, 101, 68), WATER, only=(FOREST,))
    # gò cao trên các đảo lớn
    g.level(g.poly([(102, 4), (112, 4), (124, 7), (124, 18), (114, 20), (104, 18), (101, 11)]), 1)
    g.level(g.rect(106, 12, 112, 18), 1)
    g.level(g.rect(105, 19, 112, 23), 0)
    g.level(g.poly([(50, 24), (60, 23), (66, 26), (64, 29), (52, 29)]), 1)
    g.level(g.rect(57, 25, 61, 29), 1)
    # ao sao
    g.put(g.disc(28, 33, 3.4, 2.4, 0.2), WATER, only=(GROUND,))
    g.put(g.disc(58, 37, 3.4, 1.8, 0.2, seed=2), WATER, only=(GROUND,))
    g.put(g.disc(104, 36, 2.8, 2, 0.2, seed=3), WATER, only=(GROUND,))
    g.put(g.disc(77, 57, 2.6, 1.8, 0.2, seed=4), WATER, only=(GROUND,))
    # đường
    P = dict(mat=PLAZA)
    g.road([(3, 62), (8, 62), (15, 57), (20, 58), (32, 57), (44, 57), (56, 57), (68, 57), (83, 56), (83, 50), (83, 44), (83, 33)], 2.4, **P)
    g.road([(32, 56), (32, 45), (32, 34), (44, 33), (58, 33), (72, 32), (83, 33), (95, 34), (108, 36), (112, 42)], 2.4, **P)
    g.road([(33, 34), (34, 26), (34, 17), (31, 11)], 1.6, **P)
    g.road([(83, 32), (83, 22), (82, 13), (90, 14), (100, 14)], 2.4, **P)
    g.road([(108, 36), (108, 26), (108, 20), (109, 14), (116, 13)], 2.6, **P)
    g.road([(110, 40), (110, 50), (110, 58), (112, 62)], 2.0, **P)
    g.road([(59, 33), (59, 29), (59, 27)], 2.0, **P)
    g.road([(32, 34), (26, 37)], 1.6, **P)
    for x0, y0, x1, y1, ax in ((19, 57, 24, 59, "h"), (31, 42, 33, 49, "v"), (40, 56, 48, 58, "h"), (41, 32, 48, 34, "h"), (64, 56, 73, 58, "h"),
                               (68, 31, 76, 33, "h"), (82, 39, 84, 50, "v"), (82, 19, 84, 25, "v"), (92, 33, 99, 35, "h"), (109, 46, 111, 55, "v"),
                               (107, 23, 109, 30, "v"), (91, 13, 97, 15, "h"), (34, 16, 34, 25, "v")):
        g.bridge(x0, y0, x1, y1, ax, "light")
    g.stairs(107, 19, 109, 20)
    g.stairs(58, 30, 60, 31)
    g.prop("crystal_spire", 33, 31, 3, 2, big=True)
    g.prop("night_hall", 78, 8, 7, 4, big=True)
    g.prop("aurora_gate", 113, 8, 7, 2, big=True)
    g.prop("star_tree", 61, 28, 3, 1, big=True)
    g.prop("star_tree", 38, 54, 3, 1, big=True)
    g.prop("sky_column", 104, 22, 1, 1)
    g.prop("sky_column", 112, 22, 1, 1)
    g.prop("sky_column", 63, 30, 1, 1)
    g.prop("sky_column", 63, 35, 1, 1)
    g.prop("sky_column", 107, 10, 1, 1)
    g.prop("sky_column", 122, 13, 1, 1)
    g.prop("ruin_arch", 54, 53, 4, 1, big=True)
    g.prop("obelisk", 25, 34, 1, 1)
    g.prop("obelisk", 106, 9, 1, 1)
    g.prop("crystal", 88, 57, 1, 1)
    g.prop("crystal", 116, 58, 1, 1)
    g.prop("crystal", 28, 13, 1, 1)
    g.prop("crystal", 103, 33, 1, 1)
    g.prop("crystal", 8, 57, 1, 1)
    g.prop("crystal", 38, 59, 1, 1)
    g.prop("crystal", 90, 27, 1, 1)
    g.prop("bell_frame", 83, 59, 2, 1)
    g.prop("camp_tent", 64, 55, 2, 1)


LAYOUTS = {
    "01-dawn-meadow": dawn_meadow, "02-everfrost-peaks": everfrost, "03-sunken-dunes": sunken_dunes, "04-abyssal-sanctum": abyssal,
    "05-cinder-caldera": caldera, "06-nocturne-veil": nocturne, "07-aurora-zenith": aurora,
}

# mảng rừng thưa / cỏ cao rải thêm: (ngưỡng rừng, cỡ nhiễu, vật liệu chặn, ngưỡng cỏ cao)
SCATTER = {
    "meadow": (0.80, 5, FOREST, 0.70), "snow": (0.78, 5, FOREST, 0.80), "desert": (0.86, 4, ROCK, 0.84), "underwater": (0.84, 4, ROCK, 0.72),
    "volcano": (0.84, 4, ROCK, 0.82), "night": (0.90, 5, FOREST, 0.76), "aurora": (0.76, 4, FOREST, 0.74),
}


YARD = {"meadow": ("barrel", "crate", "hay"), "snow": ("woodpile", "barrel", "crate"), "desert": ("jar", "crate", "jar"), "underwater": ("crate", "barrel"),
        "volcano": ("crate", "barrel"), "night": ("barrel", "crate"), "aurora": ("jar", "crate")}


def town_yards(g):
    """Sân phố: thềm đá trước cửa, dây phơi và bồn cây ở khoảng trống giữa hai nhà, ghế dài."""
    def free(x, y, w):
        return all(0 < a < g.w - 1 and 0 < y < g.h - 1 and g.mat[y, a] in (GROUND, TALL) and not g.keep[y, a] and not g.near_mark(a, y, 3)
                   for a in range(x, x + w))

    for x, y, w, h, i in getattr(g, "homes", ()):
        g.put(g.rect(x, y + 1, x + w - 1, y + 1), PLAZA, only=(GROUND, TALL))
        spots = [("clothesline", x + w + 1, y - 1, 3), ("clothesline", x + w, y - 1, 2), ("clothesline", x - 3, y - 1, 2), ("clothesline", x + 1, y - h - 1, 3)]
        for kind, a, b, n in spots[i % 2:] if i % 3 != 2 else ():
            if free(a, b, n) and free(a, b + 1, n):
                g.prop(kind, a, b, n, 1, seed=i)
                break
        for a in (x - 1, x + w):
            if free(a, y, 1) and (i + a) % 2:
                g.prop("planter", a, y, 1, 1, seed=i + a)
        if i % 4 == 1 and free(x + 1, y + 2, 2):
            g.prop("bench", x + 1, y + 2, 2, 1, seed=i)


def yards(g):
    """Đồ đạc đứng sát nhà: thùng, rương gỗ, rơm, vò gốm."""
    town_yards(g)
    kinds = YARD[g.theme]
    for i, p in enumerate(list(g.props)):
        if p.kind not in ("house", "townhouse", "hip_house", "tall_house", "shop_house", "turret_house", "log_hut", "nomad_tent", "camp_tent"):
            continue
        fw = p.opts["fw"]
        x0, y = int(p.x - fw / 2), int(p.y) - 1
        for k, x in enumerate((x0 - 1, x0 + fw)):
            if (i + k) % 3 == 2 or not (0 < x < g.w - 1) or g.mat[y, x] != GROUND or g.near_mark(x, y, 2):
                continue
            g.prop(kinds[(i * 2 + k) % len(kinds)], x, y, 1, 1, seed=i + k)


def singles(g, seed, rate=0.020):
    """Bụi và đá lẻ cho bãi trống đỡ trơ; tránh đường và điểm mốc."""
    r = np.random.default_rng(seed)
    wood = ROCK if g.theme in ("desert", "volcano", "underwater") else FOREST
    cand = (g.mat == GROUND) & ~g.keep & ~g.gate
    pick = cand & (r.random(g.mat.shape) < rate)
    for y, x in zip(*np.nonzero(pick)):
        if 1 < x < g.w - 2 and 1 < y < g.h - 2 and np.isin(g.mat[y - 1:y + 2, x - 1:x + 2], (GROUND, TALL)).all():
            g.mat[y, x] = wood


# Lưới bố cục (ô cũ) của từng vùng. Bố cục trên viết theo lưới này; cỡ thật lấy từ realms.ts, mọi hình tự giãn ra cho vừa.
BASE = {"01-dawn-meadow": (120, 76), "02-everfrost-peaks": (104, 64), "03-sunken-dunes": (108, 64), "04-abyssal-sanctum": (104, 64),
        "05-cinder-caldera": (104, 64), "06-nocturne-veil": (104, 64), "07-aurora-zenith": (128, 72)}


def build(map_id: str):
    from map_vistas import REALM_EXTRAS   # phần thêm của đợt 013 (cảnh lớn, nhánh phụ, bẫy, điểm ngắm), viết theo ô cũ
    g = Grid(map_id)
    g.layout_units(*BASE[map_id])
    LAYOUTS[map_id](g)
    if map_id in REALM_EXTRAS:
        REALM_EXTRAS[map_id](g)
    g.unscale()
    from map_branches import HAND, LINKS   # nhánh phụ, lối tắt làm tay cho vùng 2–7, viết theo ô mới
    if map_id in HAND:
        HAND[map_id](g)
    g.reserve()
    g.cliffs()
    if map_id in LINKS:
        LINKS[map_id](g)
    thr, cell, mat, tall = SCATTER[g.theme]
    seed = sum(map_id.encode())
    scatter(g, mat, seed + 1, cell, thr)
    scatter(g, TALL, seed + 2, 6, tall)
    for x, y in g.realm["wild"]:  # quái nấp trong cỏ cao
        m = g.disc(x, y, 4.2, 2.8, 0.3, seed=x) & (g.mat == GROUND) & (g.wobble(seed + 3, 2.5) > 0.35)
        m[y, x] = False
        g.mat[m] = TALL
    yards(g)
    singles(g, seed + 5, 0.032 if g.theme == "snow" else 0.020)
    lost = g.fill_unreachable()
    from map_vistas import REALM_EXTRAS, realm_auto, settle_extras
    if map_id != "01-dawn-meadow":   # vùng 1 đặt tay hết; vùng 2–7: bẫy, điểm ngắm, biển chỉ đường tự động
        realm_auto(g)
    settle_extras(g, g.flood(frozenset(g.realm["gk"])))
    return g, lost
