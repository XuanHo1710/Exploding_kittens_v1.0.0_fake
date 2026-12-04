"""Bố cục 7 vùng hoang (144×96 ô): hình khối, đường, cầu, công trình, điểm mốc, câu đố. Dùng bởi map_zone_grid.py.

Ví dụ (xem sơ đồ, từ gốc repo):
    python3 tools/expedition/map_zone_grid.py --only 01-dawn-meadow-wilds --preview server/tmp/agent8
"""

from __future__ import annotations

from map_grid import BRIDGE, CLIFF, FIELD, FOREST, GROUND, ICE, PLAZA, ROAD, ROCK, TALL, VOID, WATER
from map_zone_grid import ZoneGrid

OPEN = (GROUND, TALL)


def fields(g, *rects, fence=True):
    for x0, y0, x1, y1 in rects:
        g.put(g.rect(x0, y0, x1, y1), FIELD, only=OPEN)
        g.keep |= g.rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1)
        if fence:
            g.prop("fence", x0, y0 - 1, x1 - x0 + 1, 1)


def nook(g, outer, inner, way):
    """Hốc kín sau cửa câu đố: khối chặn `outer`, lòng `inner`, lối vào `way` (mỗi cái x0,y0,x1,y1)."""
    wall = FOREST if g.theme not in ("desert", "volcano", "underwater") else ROCK
    g.put(g.rect(*outer), wall, only=(GROUND, TALL, ROAD, ICE))
    g.put(g.rect(*inner) | g.rect(*way), GROUND, only=(wall,))
    g.keep |= g.rect(outer[0] - 1, outer[1] - 1, outer[2] + 1, outer[3] + 1) | g.rect(*way)


def bank(g, *pts):
    for x, y, a, b in pts:
        g.put(g.disc(x, y, a, b, 0.28, seed=int(x + y)), FOREST if g.theme not in ("desert", "volcano", "underwater") else ROCK, only=OPEN)


# ---------------------------------------------------------------- I. Đồng Sau Gặt: ruộng bỏ hoang, mương thẳng, Cối Bà
def w1():
    g = ZoneGrid("01-dawn-meadow-wilds", 144, 96, "Đồng Sau Gặt", "Vùng I · Vùng hoang",
                 "Ruộng rạ vàng không ai gặt, mương nước cạn dòng và những cối xay đứng im. Gió vẫn thổi, cánh cối không quay.", "meadow_gold")
    g.put(g.border(2, 3.0, 3, 6), FOREST)
    g.level(g.poly([(6, 5), (20, 3), (34, 6), (39, 15), (35, 25), (22, 28), (10, 26), (5, 15)]), 1)
    g.level(g.rect(15, 22, 26, 27), 1)
    g.level(g.rect(13, 28, 28, 33), 0)
    g.level(g.poly([(53, 15), (64, 9), (80, 9), (91, 16), (92, 30), (86, 39), (72, 42), (58, 40), (51, 28)]), 1)
    g.level(g.rect(62, 34, 82, 41), 1)
    g.level(g.rect(62, 42, 82, 47), 0)
    g.level(g.poly([(60, 17), (70, 12), (82, 16), (84, 26), (76, 30), (66, 30), (58, 24)]), 2)
    g.level(g.rect(65, 24, 79, 29), 2)
    g.level(g.rect(65, 30, 79, 34), 1)
    g.level(g.poly([(102, -3), (101, 16), (106, 29), (118, 32), (132, 31), (147, 33), (147, -3)]), 1)
    g.level(g.rect(110, 27, 126, 31), 1)
    g.level(g.rect(110, 32, 126, 37), 0)
    g.level(g.poly([(114, -3), (113, 8), (118, 16), (130, 18), (139, 15), (147, 16), (147, -3)]), 2)
    g.level(g.rect(120, 12, 134, 17), 2)
    g.level(g.rect(120, 18, 134, 22), 1)
    # mương: ba nhánh thẳng, cửa cống
    g.put(g.rect(44, -1, 46, 62), WATER, skip=())
    g.put(g.rect(44, 60, 144, 62), WATER, skip=())
    g.put(g.rect(96, -1, 98, 60), WATER, skip=())
    g.put(g.disc(45, 51, 6.2, 4.4, 0.16, seed=3), WATER)
    g.put(g.disc(97, 16, 5, 3.4, 0.2, seed=8), WATER)
    g.put(g.disc(80, 82, 6.4, 3.4, 0.22, seed=6), WATER)
    g.put(g.disc(24, 84, 5, 2.8, 0.2, seed=2), WATER)
    g.put(g.line([(24, 84), (34, 88), (44, 86), (56, 90), (60, 97)], 2.0), WATER)
    # rừng chia khu
    bank(g, (36, 40, 4, 5), (10, 44, 4, 6), (58, 52, 5, 3), (88, 53, 5, 2.6), (110, 54, 3, 2.4), (138, 40, 4, 5), (104, 8, 3, 4), (54, 74, 4, 3), (116, 74, 4, 2.6),
         (96, 90, 6, 2.4), (34, 74, 3, 3), (132, 88, 6, 3), (12, 92, 5, 3), (70, 91, 5, 2), (56, 5, 5, 2.6), (86, 6, 4, 2))
    # đường
    g.road([(3, 70), (14, 68), (26, 66), (40, 69), (56, 70), (66, 67), (65, 60), (65, 52), (70, 46)], 2.8)
    g.road([(26, 66), (24, 54), (23, 44), (20, 34), (20, 26), (22, 15)], 2.2)
    g.road([(70, 42), (71, 36), (71, 31), (71, 24)], 2.4)
    g.road([(70, 46), (84, 47), (95, 47), (106, 47), (116, 42), (118, 34), (118, 28), (126, 24), (127, 16), (128, 12)], 2.6)
    g.road([(66, 67), (84, 72), (104, 72), (122, 70), (129, 66), (129, 60)], 2.2)
    g.road([(129, 56), (126, 50), (116, 46)], 1.8)
    g.road([(128, 50), (135, 46)], 1.6)
    g.road([(104, 72), (108, 80), (104, 86)], 1.8)
    g.road([(40, 69), (38, 78), (44, 82)], 1.8)
    g.road([(26, 64), (12, 56)], 1.6)
    fields(g, (6, 74, 16, 78), (18, 74, 28, 77), (8, 48, 18, 52), (26, 54, 36, 58), (88, 76, 98, 80), (110, 78, 121, 82), (124, 76, 134, 80), (66, 76, 73, 79), (102, 50, 112, 53), (52, 80, 60, 83),
           (126, 38, 134, 41))
    g.bridge(64, 59, 66, 63, "v", "wood")
    g.bridge(95, 46, 99, 48, "h", "stone")
    g.bridge(128, 59, 130, 63, "v", "wood")
    g.bridge(43, 10, 47, 12, "h", "wood")
    g.stairs(19, 28, 21, 29)
    g.stairs(70, 42, 72, 43)
    g.stairs(70, 30, 72, 31)
    g.stairs(117, 32, 119, 33)
    g.stairs(126, 18, 128, 19)
    # công trình
    g.prop("great_mill", 66, 22, 9, 5, big=True)
    g.prop("windmill", 12, 16, 4, 3, big=True)
    g.prop("broken_mill", 106, 78, 4, 3, big=True)
    g.prop("broken_mill", 30, 12, 4, 3, big=True)
    g.prop("root_barrow", 123, 10, 10, 4, big=True)
    g.prop("barn", 28, 63, 5, 3, seed=2)
    g.prop("barn", 134, 70, 5, 3, seed=5)
    g.prop("house", 8, 64, 4, 3, seed=3)
    g.prop("hip_house", 30, 50, 5, 3, seed=4)
    g.prop("ruin_wall", 100, 42, 3, 1)
    g.prop("ruin_wall", 62, 37, 3, 1)
    g.prop("great_tree", 48, 78, 6, 3, big=True)
    g.prop("well", 18, 60, 2, 1)
    g.prop("sluice", 47, 59, 2, 1)
    g.prop("sluice", 92, 59, 2, 1)
    g.prop("sluice", 100, 59, 2, 1)
    for x, y in ((20, 80), (32, 80), (90, 83), (116, 85), (128, 83), (70, 73), (60, 86), (14, 55), (108, 56), (130, 44)):
        g.prop("scarecrow", x, y, 1, 1)
    for x, y in ((10, 81), (24, 71), (36, 62), (84, 79), (100, 83), (123, 85), (76, 88), (57, 56), (112, 58), (16, 45), (136, 60)):
        g.prop("haystack", x, y, 2, 1, seed=x)
    for x, y in ((12, 32), (8, 34), (14, 36), (50, 90), (46, 91), (40, 92)):
        g.prop("fruit_tree", x, y, 1, 1)
    g.prop("cart", 43, 66, 2, 1)
    g.prop("cart", 88, 70, 2, 1)
    g.prop("shrine_stone", 34, 8, 1, 1)
    g.prop("obelisk", 120, 25, 1, 1)
    g.prop("signpost", 62, 65, 1, 1)
    g.prop("signpost", 112, 44, 1, 1)
    # điểm mốc
    g.spawn(8, 70)
    g.portal(5, 70, "01-dawn-meadow", 1, "Về Dawn Meadow")
    g.portal(128, 12, "01-dawn-meadow-dungeon", 1, "Xuống Kho Thóc Dưới Rễ")
    g.anchor(16, 65, "Trại Bờ Ruộng")
    g.anchor(60, 73, "Trại Gốc Đa")
    g.anchor(76, 50, "Trại Chân Cối Bà")
    g.anchor(109, 42, "Trại Bờ Mương Đông")
    g.anchor(121, 23, "Trại Trước Hầm")
    g.puzzle("wind_channels", 71, 26, 1, "Cối Bà không quay", "Chọn hướng gió, thổi các hạt thóc về đúng tổ cùng lúc.", g.door_h(117, 33, 3) + g.door_h(64, 61, 3))
    g.puzzle("push_blocks", 135, 46, 1, "Kho rạ bị chặn", "Đẩy các kiện rạ vào ô có dấu.", g.door_v(137, 53, 2) + g.door_v(45, 10, 3), optional=True, seal=60, crystal=40)
    nook(g, (136, 50, 142, 57), (138, 52, 140, 55), (133, 53, 137, 54))
    for x, y, t, h in ((22, 10, 2, 0), (8, 12, 1, 1), (52, 10, 2, 1), (86, 20, 1, 0), (64, 20, 1, 0), (36, 80, 1, 0), (44, 84, 1, 0), (104, 88, 2, 0), (139, 54, 3, 0), (136, 26, 2, 1), (108, 14, 2, 0), (90, 88, 1, 1),
                       (12, 55, 1, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(19, 67, 1)
    g.npc(79, 47, 0)
    g.npc(106, 43, 6)
    g.lore(24, 46)
    g.lore(75, 25)
    g.lore(56, 66)
    g.lore(123, 26)
    for x, y, e in ((34, 68, 0), (20, 46, 0), (46, 72, 0), (78, 74, 0), (100, 74, 0), (118, 72, 0), (60, 50, 0), (84, 34, 0), (106, 49, 0), (112, 24, 1), (136, 20, 0), (26, 18, 1), (88, 46, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "stone", "ore", "herb", "herb", "berry", "berry", "mushroom", "fiber", "fiber", "fish", "fish", "relic")
    g.step(16, 67, "Trại Bờ Ruộng")
    g.step(46, 70, "Đàn quái bờ ruộng")
    g.step(84, 72, "Đàn quái ruộng rạ")
    g.step(129, 61, "Cầu gỗ Đông")
    g.step(108, 46, "Đàn quái cầu Đông")
    g.step(97, 47, "Qua mương Cối Bà")
    g.step(71, 34, "Đồi Cối Bà")
    g.step(71, 28, "Câu đố: Cối Bà không quay")
    g.step(118, 34, "Cửa gờ Đông")
    g.step(112, 25, "Đàn quái gờ Đông")
    g.step(128, 14, "Cửa Kho Thóc Dưới Rễ")
    g.hazard("slow", 22, 86, 34, 90)
    return g


# ---------------------------------------------------------------- II. Sông Băng Nứt: sông băng chéo, khe nứt, cầu dây, trạm ngựa
def w2():
    g = ZoneGrid("02-everfrost-peaks-wilds", 144, 96, "Sông Băng Nứt", "Vùng II · Vùng hoang",
                 "Một dòng sông băng xanh lam bò qua thung lũng, nứt thành từng khe sâu. Cầu dây cũ đung đưa, tiếng băng rền dưới chân.", "snow_glacier")
    g.put(g.border(2, 2.8, 5, 6), FOREST)
    # bờ đông bắc, bờ tây
    g.level(g.poly([(112, -3), (110, 8), (104, 18), (108, 30), (122, 34), (147, 33), (147, -3)]), 1)
    g.level(g.rect(112, 27, 126, 32), 1)
    g.level(g.rect(112, 33, 126, 38), 0)
    g.level(g.poly([(124, -3), (122, 6), (126, 15), (147, 16), (147, -3)]), 2)
    g.level(g.rect(126, 10, 138, 15), 2)
    g.level(g.rect(126, 16, 138, 20), 1)
    g.level(g.poly([(-3, -3), (-3, 42), (8, 43), (22, 42), (32, 38), (38, 26), (42, 12), (46, -3)]), 1)
    g.level(g.rect(14, 36, 26, 41), 1)
    g.level(g.rect(14, 42, 26, 46), 0)
    g.level(g.poly([(-3, -3), (-3, 24), (10, 26), (24, 24), (32, 16), (34, 6), (36, -3)]), 2)
    g.level(g.rect(12, 20, 24, 24), 2)
    g.level(g.rect(12, 25, 24, 29), 1)
    # sông băng chéo
    river = [(84, -6), (80, 8), (72, 20), (76, 34), (70, 48), (58, 60), (50, 74), (44, 88), (40, 102)]
    g.put(g.line(river, 28, jit=0.10), ICE, only=(GROUND, FOREST))
    cracks = [([(86, -4), (79, 12), (76, 30), (73, 46), (64, 58), (55, 72), (47, 88), (42, 100)], 2.4), ([(66, 4), (74, 10), (84, 8), (92, 13)], 2.4), ([(60, 24), (70, 27), (80, 22), (90, 27)], 2.8), ([(62, 40), (72, 43), (82, 38), (92, 42)], 2.6),
              ([(48, 58), (58, 62), (68, 56), (76, 60)], 2.8), ([(38, 74), (48, 78), (58, 73), (66, 78)], 2.6), ([(30, 90), (40, 88), (50, 92), (58, 89)], 2.2)]
    for pts, w in cracks:
        g.put(g.line(pts, w, jit=0.2), WATER)
    g.put(g.disc(110, 60, 8, 4.6, 0.18, seed=4), ICE)
    g.put(g.disc(110, 60, 4, 2.2, 0.2, seed=5), WATER, only=(ICE,))
    g.put(g.disc(20, 66, 6, 3.6, 0.2, seed=7), ICE)
    bank(g, (98, 22, 3, 5), (94, 52, 3, 5), (100, 84, 6, 4), (126, 50, 6, 5), (136, 64, 4, 6), (120, 90, 7, 3), (88, 88, 4, 4), (30, 52, 4, 3), (8, 56, 4, 6), (14, 82, 6, 4), (28, 74, 3, 5),
         (50, 30, 3, 6), (54, 8, 4, 4), (44, 44, 3, 4), (118, 22, 4, 3), (134, 26, 4, 3), (104, 6, 4, 4))
    # dải rừng thông chắn bờ tây
    g.put(g.line([(56, -2), (52, 10), (50, 18), (46, 30), (42, 42), (38, 52), (34, 62), (30, 72), (22, 84), (18, 96)], 4.4), FOREST, only=(GROUND, TALL))
    g.road([(140, 84), (128, 82), (116, 76), (108, 72), (102, 62), (98, 48), (92, 46), (86, 46)], 2.6)
    g.road([(56, 52), (48, 50), (40, 48)], 2.2)
    g.road([(40, 48), (30, 48), (21, 47), (20, 40), (19, 32), (18, 26), (17, 18)], 2.4)
    g.road([(116, 76), (122, 68), (128, 60), (124, 46), (119, 38), (118, 28), (130, 22), (132, 12)], 2.0)
    g.road([(100, 40), (92, 32), (86, 32)], 1.6)
    g.road([(30, 48), (24, 58), (19, 70), (18, 80)], 2.0)
    g.road([(18, 80), (38, 80)], 2.0, smooth=False)
    g.put(g.rect(24, 70, 26, 78) | g.rect(24, 82, 26, 94), FOREST)
    g.road([(62, 82), (74, 84), (90, 82), (104, 78), (112, 75)], 2.0)
    g.road([(19, 32), (28, 31), (33, 31)], 1.6)
    for x0, y0, x1, y1, ax in ((67, 23, 69, 30, "v"), (83, 20, 85, 27, "v"), (83, 36, 85, 43, "v"), (65, 38, 67, 46, "v"), (55, 57, 57, 64, "v"), (43, 74, 45, 80, "v"), (75, 15, 82, 17, "h"), (51, 69, 59, 71, "h"),
                               (68, 4, 70, 11, "v"), (70, 56, 72, 61, "v")):
        g.bridge(x0, y0, x1, y1, ax, "wood")
    g.stairs(118, 33, 120, 34)
    g.stairs(131, 16, 133, 17)
    g.stairs(19, 42, 21, 43)
    g.stairs(17, 25, 19, 26)
    g.prop("ice_cave_gate", 13, 12, 9, 4, big=True)
    g.prop("relay_post", 104, 68, 6, 3, big=True)
    g.prop("stable_shed", 112, 70, 5, 2)
    g.prop("log_hut", 124, 79, 4, 3)
    g.prop("log_hut", 134, 10, 4, 3)
    g.prop("mammoth_bones", 66, 35, 8, 2, big=True)
    g.prop("mammoth_bones", 114, 48, 7, 1, big=True)
    g.prop("frozen_fall", 25, 25, 5, 1, block=False, big=True)
    g.prop("watch_tower", 128, 8, 2, 2)
    g.prop("frozen_boat", 106, 58, 3, 1)
    g.prop("frozen_boat", 18, 65, 3, 1)
    g.prop("rope_pylon", 67, 24, 1, 1)
    g.prop("rope_pylon", 73, 30, 1, 1)
    g.prop("rope_pylon", 77, 37, 1, 1)
    g.prop("rope_pylon", 54, 58, 1, 1)
    g.prop("rope_pylon", 60, 65, 1, 1)
    g.prop("shrine_stone", 44, 50, 1, 1)
    g.prop("obelisk", 96, 43, 1, 1)
    g.prop("signpost", 100, 58, 1, 1)
    g.prop("ruin_wall", 10, 30, 3, 1)
    g.prop("ruin_arch", 28, 34, 4, 1, big=True)
    g.prop("camp_tent", 24, 50, 2, 1)
    for x, y in ((62, 16), (86, 18), (64, 46), (52, 66), (60, 70), (42, 82), (54, 84), (74, 14), (88, 38), (66, 58), (84, 26)):
        g.prop("ice_shard", x, y, 1, 1)
    for x, y in ((76, 30), (62, 54), (50, 70), (88, 12)):
        g.prop("frost_spire", x, y, 2, 1, big=True)
    g.spawn(137, 83)
    g.portal(139, 83, "02-everfrost-peaks", 1, "Về Everfrost Peaks")
    g.portal(17, 14, "02-everfrost-peaks-dungeon", 1, "Vào Trạm Thư Đông")
    g.anchor(120, 80, "Trại Rừng Thông")
    g.anchor(102, 74, "Trạm Ngựa Cũ")
    g.anchor(94, 43, "Trại Bờ Sông Băng")
    g.anchor(27, 50, "Trại Bờ Tây")
    g.anchor(22, 21, "Trại Cửa Hang Băng")
    g.puzzle("ice_slide", 60, 50, 1, "Mặt băng trơn", "Trượt tới đích. Đã trượt là trượt tới khi gặp vật cản.", g.door_v(41, 47, 3))
    g.puzzle("light_beam", 32, 31, 1, "Gương băng", "Xoay gương, thắp sáng tinh thể băng.", g.door_v(25, 79, 3) + g.door_h(28, 8, 2), optional=True, seal=60, crystal=60)
    nook(g, (24, 1, 32, 8), (26, 3, 30, 7), (28, 8, 29, 11))
    for x, y, t, h in ((132, 5, 2, 0), (138, 24, 1, 1), (106, 24, 1, 0), (88, 32, 1, 0), (100, 12, 2, 1), (66, 12, 1, 0), (36, 34, 1, 0), (28, 5, 3, 0), (12, 34, 2, 0), (8, 72, 1, 0), (24, 90, 2, 1), (76, 90, 1, 0),
                       (134, 48, 1, 0), (52, 64, 1, 1)):
        g.chest(x, y, t, bool(h))
    g.npc(117, 81, 7)
    g.npc(100, 70, 0)
    g.npc(30, 51, 2)
    g.lore(98, 56)
    g.lore(82, 47)
    g.lore(128, 13)
    g.lore(14, 19)
    for x, y, e in ((130, 78, 0), (110, 84, 0), (118, 64, 0), (126, 40, 0), (88, 46, 0), (72, 48, 0), (84, 34, 0), (54, 56, 0), (22, 58, 0), (24, 36, 1), (8, 20, 0), (110, 14, 1), (70, 88, 0), (104, 34, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "wood", "stone", "stone", "ore", "ore", "crystal", "crystal", "herb", "berry", "fiber", "fish", "fish", "relic")
    g.step(120, 79, "Trại Rừng Thông")
    g.step(102, 62, "Đàn quái hồ băng")
    g.step(88, 46, "Đàn quái bờ sông")
    g.step(84, 32, "Cầu dây thứ nhất")
    g.step(86, 18, "Cầu dây thứ hai")
    g.step(72, 16, "Qua khe giữa")
    g.step(66, 34, "Xác voi băng")
    g.step(60, 52, "Câu đố: Mặt băng trơn")
    g.step(30, 48, "Bờ tây")
    g.step(20, 36, "Đàn quái dốc tuyết")
    g.step(17, 16, "Cửa Trạm Thư Đông")
    g.hazard("slow", 84, 20, 92, 24)
    g.hazard("push", 56, 66, 64, 70, -0.5, 0.6)
    return g


# ---------------------------------------------------------------- III. Chợ Cát: phố chợ bỏ hoang giữa cồn, tượng chìm, hẻm đá
def w3():
    g = ZoneGrid("03-sunken-dunes-wilds", 144, 96, "Chợ Cát", "Vùng III · Vùng hoang",
                 "Khu chợ từng đông nhất sa mạc, nay cát lấp tới mái lều. Giếng khô, tượng cổ vùi nửa mặt, gió đi qua các sạp như khách quen.", "desert_dusk")
    g.put(g.border(1, 2.4, 7, 6), ROCK)
    # cao nguyên: bắc, đông, nam có hẻm
    north = g.poly([(38, -3), (36, 10), (44, 18), (60, 16), (74, 20), (90, 15), (100, 17), (112, 12), (112, -3)])
    g.level(north, 2)
    east = g.poly([(112, 30), (106, 44), (110, 58), (102, 68), (108, 78), (118, 74), (130, 72), (147, 72), (147, 26), (126, 24)])
    g.level(east, 2)
    g.level(g.line([(98, 40), (110, 42), (120, 40), (130, 46), (132, 58), (126, 68), (126, 80)], 8.4), 0)
    g.level(g.rect(132, 26, 141, 50), 0)
    g.level(g.poly([(2, 60), (14, 58), (20, 66), (16, 78), (2, 80)]), 1)
    g.crossing("ladder", (13, 83), (12, 76), "chocat_mesa_ladder")
    g.put(g.poly([(46, 99), (50, 88), (60, 86), (70, 89), (84, 86), (94, 90), (96, 99)]), ROCK, only=(GROUND,))
    # lối leo bắc
    g.level(g.rect(60, -1, 82, 10), 1)
    g.level(g.rect(64, 11, 78, 20), 1)
    g.level(g.rect(64, 21, 78, 25), 0)
    # ốc đảo nhỏ, suối khô
    g.put(g.disc(24, 46, 6, 3.6, 0.2, seed=2), WATER)
    g.var[g.disc(24, 46, 10, 7, 0.2, seed=2)] = 1
    g.put(g.disc(94, 60, 3.2, 2, 0.2, seed=4), WATER)
    g.var[g.disc(94, 60, 5.6, 4, 0.2, seed=4)] = 1
    g.var[g.disc(44, 64, 12, 7, 0.25, seed=5)] = 2
    g.var[g.disc(80, 30, 12, 5, 0.25, seed=9)] = 2
    g.var[g.disc(120, 88, 10, 4, 0.25, seed=3)] = 2
    bank(g, (16, 10, 5, 3), (30, 20, 4, 4), (8, 36, 3, 5), (40, 34, 3, 3), (34, 88, 4, 3), (12, 92, 7, 2.4), (60, 72, 5, 2.4), (88, 72, 4, 2.6), (96, 30, 3, 3), (50, 46, 2.4, 2.4), (134, 14, 5, 4), (118, 18, 3, 3),
         (134, 90, 5, 3), (112, 92, 4, 2))
    # phố chợ: sân giữa và bốn dãy sạp
    g.put(g.disc(72, 46, 15, 10, 0.03), PLAZA, only=(GROUND, TALL, ROCK))
    g.keep |= g.disc(72, 46, 16, 11, 0)
    g.road([(4, 20), (14, 22), (22, 28), (32, 34), (44, 40), (56, 45), (72, 46)], 2.6)
    g.road([(72, 46), (86, 43), (98, 41), (110, 42), (120, 41), (130, 46), (132, 57), (127, 67), (126, 78), (126, 84)], 2.6)
    g.road([(72, 46), (72, 34), (71, 24), (71, 16), (71, 7)], 2.0)
    g.road([(72, 46), (70, 58), (58, 64), (44, 62), (30, 64), (24, 56)], 2.0)
    g.road([(70, 58), (84, 64), (94, 66)], 1.8)
    g.road([(84, 64), (82, 74), (72, 78)], 1.6)
    g.road([(30, 64), (28, 76), (20, 86)], 1.6)
    g.road([(126, 84), (112, 88), (104, 78), (96, 72)], 2.0)
    g.road([(22, 28), (26, 14), (32, 8)], 1.6)
    g.stairs(70, 21, 72, 22)
    for i, (x, y) in enumerate(((58, 38), (63, 36), (68, 35), (76, 35), (81, 36), (86, 39), (57, 52), (62, 55), (67, 57), (77, 57), (82, 55), (86, 52), (54, 48), (90, 47))):
        g.prop("market_stall", x, y, 3, 1, seed=i)
    g.prop("market_well", 71, 49, 3, 2, big=True)
    g.prop("colossus_head", 98, 25, 6, 3, big=True)
    g.prop("colossus_hand", 110, 22, 3, 1, big=True)
    g.prop("caravan_wreck", 40, 60, 5, 2, big=True)
    g.prop("caravan_wreck", 30, 30, 4, 2, big=True, seed=3)
    g.prop("royal_kitchen_gate", 121, 82, 11, 5, big=True)
    g.prop("wyrm_bones", 52, 70, 7, 1, big=True)
    g.prop("rock_arch", 108, 41, 3, 1, block=False, big=True)
    g.prop("nomad_tent", 14, 18, 3, 2)
    g.prop("nomad_tent", 20, 42, 3, 2)
    for x, y in ((66, 14), (76, 14), (66, 19), (76, 19), (100, 38), (100, 45), (122, 78), (130, 78), (64, 44), (80, 44), (64, 51), (80, 51)):
        g.prop("sun_column", x, y, 1, 1, seed=x)
    for x, y in ((18, 44), (30, 46), (20, 51), (28, 42), (16, 48), (31, 50), (91, 58), (97, 62)):
        g.prop("palm", x, y, 1, 1)
    g.prop("ruin_wall", 46, 36, 3, 1)
    g.prop("ruin_wall", 90, 68, 3, 1)
    g.prop("ruin_wall", 24, 76, 3, 1)
    g.prop("obelisk", 71, 4, 1, 1)
    g.prop("obelisk", 138, 40, 1, 1)
    g.prop("cart", 48, 42, 2, 1)
    for x, y in ((60, 41), (84, 41), (59, 56), (88, 55), (65, 38), (79, 38)):
        g.prop("jar", x, y, 1, 1, seed=x)
    g.spawn(8, 20)
    g.portal(5, 20, "03-sunken-dunes", 1, "Về Sunken Dunes")
    g.portal(126, 85, "03-sunken-dunes-dungeon", 1, "Vào Bếp Vua")
    g.anchor(18, 24, "Trại Đầu Chợ")
    g.anchor(28, 52, "Trại Ốc Đảo Con")
    g.anchor(66, 60, "Trại Sau Phố Sạp")
    g.anchor(122, 43, "Trại Trong Hẻm")
    g.anchor(116, 87, "Trại Trước Bếp Vua")
    g.puzzle("balance_weights", 71, 8, 1, "Cân của người buôn", "Treo quả nặng lên hai bên cho cân đứng yên.", g.door_v(103, 40, 4))
    g.put(g.rect(102, 33, 116, 38) | g.rect(102, 38, 104, 39) | g.rect(102, 44, 104, 68), ROCK, only=(GROUND, TALL))
    g.put(g.rect(103, 40, 103, 43), ROAD, only=(ROCK, GROUND, TALL))
    g.puzzle("light_beam", 137, 44, 2, "Gương mặt trời", "Xoay gương đưa nắng tới đủ các tinh thể.", g.door_v(99, 76, 3) + g.door_h(137, 35, 2), optional=True, seal=60, crystal=80)
    g.put(g.rect(98, 66, 100, 94) | g.rect(98, 64, 104, 70), ROCK, only=(GROUND, TALL, ROAD))
    g.put(g.rect(97, 76, 101, 78), GROUND, only=(ROCK,))
    nook(g, (131, 34, 142, 36), (137, 34, 138, 36), (137, 34, 138, 37))
    for x, y, t, h in ((33, 7, 2, 0), (10, 30, 1, 0), (71, 3, 2, 0), (46, 22, 1, 1), (88, 62, 1, 0), (20, 88, 2, 0), (8, 70, 1, 1), (50, 60, 1, 0), (76, 78, 1, 0), (137, 30, 3, 0), (104, 22, 1, 0), (138, 91, 1, 1), (40, 90, 2, 1), (120, 12, 1, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(21, 23, 1)
    g.npc(69, 63, 0)
    g.npc(118, 44, 6)
    g.lore(27, 36)
    g.lore(75, 49)
    g.lore(95, 27)
    g.lore(119, 85)
    for x, y, e in ((34, 36, 0), (14, 40, 0), (46, 52, 0), (36, 66, 0), (26, 80, 0), (80, 30, 0), (90, 52, 0), (78, 66, 0), (112, 42, 0), (131, 52, 0), (128, 66, 0), (72, 10, 1), (106, 84, 0), (40, 84, 1)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "stone", "stone", "ore", "ore", "crystal", "herb", "herb", "berry", "fiber", "fiber", "fish", "fish", "relic", "relic")
    g.step(18, 25, "Trại Đầu Chợ")
    g.step(34, 36, "Đàn quái đường chợ")
    g.step(72, 45, "Sân chợ")
    g.step(72, 12, "Đàn quái đài chợ")
    g.step(71, 10, "Câu đố: Cân của người buôn")
    g.step(112, 42, "Đàn quái cửa hẻm")
    g.step(131, 52, "Đàn quái trong hẻm")
    g.step(126, 86, "Cửa Bếp Vua")
    g.hazard("slow", 36, 60, 46, 68)
    g.hazard("slow", 74, 28, 88, 33)
    return g


# ---------------------------------------------------------------- IV. Nghĩa Địa Tàu: ba thềm cát, rãnh sâu, xác tàu, rừng tảo
def w4():
    g = ZoneGrid("04-abyssal-sanctum-wilds", 144, 96, "Nghĩa Địa Tàu", "Vùng IV · Vùng hoang",
                 "Hàng chục con tàu nằm nghiêng dưới đáy biển. Rừng tảo che mất cột buồm, đèn ngọc trai vẫn sáng cho những người không về.", "abyss_wreck")
    g.mat[:] = WATER
    south = g.poly([(6, 72), (24, 66), (48, 70), (72, 66), (96, 70), (122, 66), (139, 74), (138, 92), (100, 93), (60, 92), (20, 93), (6, 88)])
    west = g.poly([(4, 6), (20, 4), (40, 8), (50, 18), (48, 34), (52, 48), (44, 60), (26, 62), (8, 58), (4, 36)])
    mid = g.poly([(62, 22), (78, 18), (90, 24), (92, 38), (88, 52), (74, 56), (62, 50), (58, 36)])
    east = g.poly([(100, 6), (118, 3), (136, 8), (140, 26), (137, 46), (126, 56), (108, 54), (101, 40), (104, 24)])
    for m in (south, west, mid, east):
        g.put(m, GROUND)
    for i, (x, y, a, b) in enumerate(((54, 58, 3, 2), (96, 60, 4, 2.4), (72, 9, 6, 3.6), (88, 8, 4, 2.6))):
        g.put(g.disc(x, y, a, b, 0.14, seed=i), GROUND)
    g.put(g.border(1, 2.2, 11, 5), ROCK, only=(GROUND, TALL))
    # rừng tảo tây: các dải san hô so le thành mê lộ thoáng
    for pts, w in (([(10, 14), (18, 16), (24, 13)], 2.6), ([(30, 12), (34, 20), (30, 26)], 2.6), ([(8, 26), (16, 28), (22, 25)], 2.4), ([(26, 34), (34, 33), (42, 36)], 2.6), ([(10, 40), (16, 44), (14, 50)], 2.4),
                   ([(28, 44), (34, 48), (32, 54)], 2.4), ([(40, 24), (44, 28)], 2.4), ([(22, 54), (26, 58)], 2.2)):
        g.put(g.line(pts, w), ROCK, only=OPEN)
    bank(g, (18, 80, 4, 2.4), (40, 78, 3, 2), (60, 84, 5, 2.4), (86, 76, 4, 2.4), (106, 84, 5, 2.4), (128, 80, 4, 3), (68, 30, 2.4, 2), (84, 44, 2.4, 2.4), (112, 18, 3, 2.4), (130, 34, 3, 3), (108, 40, 2.4, 3), (122, 12, 3, 2),
         (74, 90, 5, 1.6), (34, 90, 5, 1.6))
    g.var[g.disc(28, 24, 16, 12, 0.3, seed=2)] = 1
    g.var[g.disc(30, 50, 10, 6, 0.3, seed=3)] = 1
    g.var[g.disc(110, 78, 12, 6, 0.3, seed=4)] = 2
    g.var[g.disc(120, 28, 10, 9, 0.3, seed=5)] = 2
    # đường, cầu san hô
    g.road([(72, 90), (72, 82), (56, 78), (40, 74), (32, 70), (30, 62), (28, 56), (22, 48), (24, 38), (20, 32), (28, 22), (36, 16), (28, 8)], 2.4)
    g.road([(36, 16), (42, 18), (46, 26), (48, 34)], 2.0)
    g.road([(48, 35), (60, 36), (74, 36), (86, 36), (92, 36)], 2.4)
    g.road([(72, 82), (92, 80), (112, 76), (124, 72)], 2.2)
    g.road([(100, 36), (110, 33), (118, 26), (124, 20), (126, 12)], 2.6)
    g.road([(118, 26), (116, 40), (118, 50), (118, 56)], 2.2)
    g.road([(74, 36), (75, 28), (74, 20)], 2.0)
    g.road([(20, 32), (12, 34), (8, 44)], 1.6)
    g.bridge(29, 60, 31, 68, "v", "coral")
    g.bridge(48, 35, 60, 37, "h", "coral")
    g.bridge(90, 35, 103, 37, "h", "marble")
    g.bridge(117, 54, 119, 69, "v", "coral")
    g.bridge(73, 12, 75, 20, "v", "coral")
    g.put(g.disc(72, 9, 6, 3.6, 0.05), GROUND, only=(WATER,))
    g.prop("shipwreck", 46, 82, 9, 4, big=True, seed=3)
    g.prop("shipwreck", 96, 76, 9, 4, big=True, seed=5)
    g.prop("shipwreck", 10, 22, 8, 3, big=True, seed=2)
    g.prop("shipwreck", 106, 14, 9, 4, big=True, seed=7)
    g.prop("broken_mast", 24, 84, 2, 1)
    g.prop("broken_mast", 116, 84, 2, 1)
    g.prop("broken_mast", 132, 20, 2, 1)
    g.prop("broken_mast", 40, 44, 2, 1)
    g.prop("pearl_light", 73, 30, 4, 3, big=True)
    g.prop("great_hull", 119, 10, 13, 5, big=True)
    g.prop("whale_bones", 14, 56, 7, 1, big=True)
    g.prop("giant_clam", 82, 90, 2, 1)
    g.prop("giant_clam", 44, 14, 2, 1)
    g.prop("giant_clam", 70, 10, 2, 1)
    g.prop("anchor_relic", 64, 76, 2, 1)
    g.prop("anchor_relic", 112, 48, 2, 1)
    g.prop("anchor_relic", 36, 60, 2, 1)
    for x, y in ((47, 33), (47, 39), (61, 33), (61, 39), (90, 33), (90, 39), (103, 33), (103, 39)):
        g.prop("sea_column", x, y, 1, 1)
    g.prop("ruin_wall", 66, 48, 3, 1)
    g.prop("ruin_wall", 126, 44, 3, 1)
    g.prop("ruin_arch", 76, 46, 4, 1, big=True)
    g.prop("obelisk", 84, 28, 1, 1)
    for x, y in ((30, 78), (88, 88), (132, 74), (14, 84), (128, 50), (36, 56), (66, 24)):
        g.prop("crate", x, y, 1, 1)
        g.prop("barrel", x + 1, y, 1, 1)
    g.spawn(72, 88)
    g.portal(72, 90, "04-abyssal-sanctum", 1, "Về Abyssal Sanctum")
    g.portal(125, 12, "04-abyssal-sanctum-dungeon", 1, "Vào Hầm Tàu Cả")
    g.anchor(66, 86, "Trại Vỏ Trai")
    g.anchor(25, 54, "Trại Rừng Tảo")
    g.anchor(80, 34, "Trại Đèn Ngọc")
    g.anchor(114, 30, "Trại Thềm Đông")
    g.puzzle("water_valves", 30, 9, 2, "Van dòng chảy", "Rót nước giữa các bể cho tới đúng vạch.", g.door_v(55, 35, 3))
    g.puzzle("echo_melody", 120, 48, 2, "Tiếng vọng vỏ ốc", "Gảy thử rồi nghe vách đáp: nốt nào đúng, nốt nào lạc chỗ.", g.door_h(117, 62, 3) + g.door_v(128, 88, 2), optional=True, seal=70, crystal=90)
    nook(g, (127, 85, 137, 91), (129, 87, 134, 89), (123, 88, 128, 89))
    for x, y, t, h in ((8, 45, 1, 0), (40, 52, 1, 0), (14, 10, 1, 1), (72, 8, 2, 0), (70, 46, 1, 0), (84, 24, 1, 0), (132, 88, 3, 0), (134, 14, 2, 0), (136, 40, 1, 1), (104, 46, 1, 0),
                       (12, 86, 1, 0), (90, 90, 1, 0), (46, 24, 1, 0), (134, 78, 2, 1)):
        g.chest(x, y, t, bool(h))
    g.npc(63, 88, 1)
    g.npc(79, 38, 0)
    g.npc(116, 33, 2)
    g.lore(54, 85)
    g.lore(17, 26)
    g.lore(78, 30)
    g.lore(112, 18)
    for x, y, e in ((52, 76, 0), (84, 82, 0), (108, 72, 0), (20, 74, 0), (24, 46, 0), (16, 36, 0), (38, 28, 0), (40, 12, 1), (68, 40, 0), (86, 48, 0), (108, 28, 0), (126, 34, 0), (130, 18, 1)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "stone", "stone", "ore", "ore", "crystal", "herb", "herb", "fiber", "fiber", "mushroom", "berry", "relic", "relic", "stone")
    g.step(66, 88, "Trại Vỏ Trai")
    g.step(52, 77, "Đàn quái thềm nam")
    g.step(25, 52, "Rừng tảo")
    g.step(40, 14, "Đàn quái bãi tàu tây")
    g.step(30, 11, "Câu đố: Van dòng chảy")
    g.step(74, 36, "Đèn Ngọc Trai")
    g.step(108, 33, "Đàn quái thềm đông")
    g.step(125, 14, "Cửa Hầm Tàu Cả")
    g.hazard("slow", 18, 18, 34, 24)
    return g


# ---------------------------------------------------------------- V. Đồng Tro: làng cháy, ruộng cháy, mỏ lộ thiên xoáy ốc
def w5():
    g = ZoneGrid("05-cinder-caldera-wilds", 144, 96, "Đồng Tro", "Vùng V · Vùng hoang",
                 "Ruộng và làng cháy từ lâu, tro vẫn ấm. Giữa đồng là mỏ lộ thiên đào xuống từng bậc, đáy mỏ còn đỏ lửa.", "volcano_ash")
    g.put(g.border(1, 2.4, 13, 5), ROCK)
    # mỏ xoáy: vành cao 2, thềm 1, đáy 0
    cx, cy = 74, 44
    g.level(g.poly([(30, -3), (32, 12), (28, 30), (34, 50), (44, 64), (62, 72), (86, 72), (104, 64), (114, 48), (112, 28), (106, 14), (104, -3)]), 2)
    g.level(g.disc(cx, cy, 32, 22, 0.05, seed=3), 1)
    g.level(g.disc(cx, cy, 19, 12, 0.06, seed=5), 0)
    # dốc vào mỏ từ nam, dốc từ thềm xuống đáy, dốc lên vành bắc, dốc tắt tây
    g.level(g.rect(40, 18, 56, 24), 2)
    g.level(g.rect(40, 25, 56, 32), 1)
    g.level(g.poly([(-3, -3), (-3, 30), (8, 34), (22, 36), (36, 34), (40, 20), (40, -3)]), 2)
    g.level(g.rect(14, 30, 30, 37), 2)
    g.level(g.rect(14, 38, 30, 44), 0)
    g.level(g.rect(64, 56, 84, 69), 1)
    g.level(g.rect(56, 70, 94, 78), 0)
    g.level(g.rect(85, 38, 98, 50), 1)
    g.level(g.rect(76, 40, 84, 49), 0)
    # dung nham
    g.put(g.disc(cx, cy + 1, 9, 5, 0.12, seed=2), WATER)
    g.put(g.disc(cx + 1, cy + 1, 2.2, 1.4, 0.1), GROUND, only=(WATER,))
    g.put(g.line([(120, 4), (124, 20), (120, 36), (126, 50), (122, 60), (128, 72), (146, 78)], 4.2, jit=0.14), WATER, only=(GROUND, ROCK))
    g.put(g.disc(20, 66, 5, 2.8, 0.2, seed=6), WATER)
    g.put(g.disc(48, 86, 5, 2.2, 0.2, seed=4), WATER)
    g.put(g.disc(12, 48, 3, 2, 0.2, seed=8), WATER)
    g.put(g.line([(20, 66), (8, 72), (-3, 72)], 2.4), WATER)
    bank(g, (100, 84, 5, 2.6), (62, 90, 5, 2), (30, 76, 4, 2.6), (10, 86, 4, 4), (136, 60, 4, 3), (134, 30, 4, 5), (114, 78, 3, 2.4), (28, 56, 3, 3), (14, 58, 3, 2), (134, 8, 5, 4), (88, 84, 2.4, 2), (116, 92, 5, 2),
         (54, 8, 4, 3), (84, 8, 5, 3), (98, 12, 3, 2), (46, 46, 2, 3), (100, 30, 2, 3))
    fields(g, (96, 78, 104, 81), (108, 82, 112, 88), (80, 86, 92, 89), (64, 80, 72, 83))
    g.road([(140, 88), (128, 86), (118, 84), (104, 76), (90, 78), (76, 78), (74, 72), (74, 64), (74, 60)], 2.6)
    g.road([(74, 60), (62, 60), (50, 52), (48, 40), (52, 34), (48, 28), (48, 22), (38, 16), (28, 14), (18, 14)], 2.4)
    g.road([(74, 60), (90, 58), (100, 48), (98, 38), (92, 30), (78, 26)], 2.0)
    g.road([(94, 44), (88, 45), (84, 45)], 2.2)
    g.road([(76, 78), (58, 80), (40, 82), (26, 82), (14, 76)], 2.0)
    g.road([(40, 82), (36, 70), (30, 62), (24, 52), (20, 44)], 2.0)
    g.road([(22, 34), (20, 24), (18, 16)], 2.0)
    g.road([(118, 84), (126, 90), (134, 91)], 1.4)
    g.road([(104, 76), (114, 68), (112, 58), (116, 48), (114, 36)], 1.8)
    g.stairs(73, 70, 75, 71)
    g.stairs(83, 43, 85, 45, "h")
    g.bridge(119, 55, 130, 57, "h", "basalt")
    g.stairs(47, 25, 49, 26)
    g.stairs(21, 38, 23, 41)
    g.prop("armory_gate", 13, 11, 10, 5, big=True)
    g.prop("mine_crane", 58, 38, 4, 2, big=True)
    g.prop("mine_crane", 96, 34, 4, 2, big=True, seed=4)
    g.prop("mine_gate", 84, 27, 4, 2)
    g.prop("mine_gate", 56, 62, 4, 2)
    g.prop("titan_bones", 98, 62, 6, 1, big=True)
    g.prop("burnt_house", 108, 76, 5, 3, seed=1)
    g.prop("burnt_house", 120, 80, 5, 3, seed=2)
    g.prop("burnt_house", 98, 90, 5, 3, seed=3)
    g.prop("burnt_house", 132, 85, 4, 3, seed=4)
    g.prop("burnt_house", 84, 82, 4, 2, seed=5)
    g.prop("burnt_mill", 68, 90, 4, 3, big=True)
    g.prop("forge_chimney", 30, 10, 2, 2)
    g.prop("forge_chimney", 8, 12, 2, 2)
    g.prop("lava_statue", 12, 17, 1, 1)
    g.prop("lava_statue", 23, 17, 1, 1)
    g.prop("ruin_wall", 54, 78, 3, 1)
    g.prop("ruin_wall", 34, 50, 3, 1)
    g.prop("magma_tube", 34, 62, 3, 1)
    g.prop("anvil", 102, 44, 2, 1)
    g.prop("cart", 66, 66, 2, 1)
    g.prop("ore_cart", 52, 44, 2, 1)
    g.prop("ore_cart", 88, 52, 2, 1)
    g.prop("ore_cart", 70, 30, 2, 1)
    g.prop("obelisk", 40, 14, 1, 1)
    g.prop("well", 112, 72, 2, 1)
    for x, y in ((104, 82), (92, 84), (74, 84), (116, 88)):
        g.prop("scarecrow", x, y, 1, 1)
    g.spawn(137, 88)
    g.portal(139, 88, "05-cinder-caldera", 1, "Về Cinder Caldera")
    g.portal(18, 14, "05-cinder-caldera-dungeon", 1, "Vào Kho Giáp")
    g.anchor(126, 88, "Trại Làng Cháy")
    g.anchor(82, 76, "Trại Cửa Mỏ")
    g.anchor(54, 50, "Trại Thềm Mỏ")
    g.anchor(30, 78, "Trại Ruộng Tro")
    g.anchor(26, 18, "Trại Trước Kho Giáp")
    g.puzzle("wind_channels", 68, 50, 3, "Ống bễ đáy mỏ", "Chọn hướng gió, thổi các hạt tro về đúng tổ cùng lúc.", g.door_h(47, 25, 3))
    g.puzzle("rotating_path", 30, 24, 3, "Đường ray xoay", "Xoay các khúc rãnh, dẫn lửa tới đủ mọi đèn.", g.door_h(21, 43, 3) + g.door_v(9, 24, 2), optional=True, seal=80, crystal=110)
    g.put(g.rect(13, 42, 31, 44), ROCK, only=(GROUND, TALL, ROAD))
    g.put(g.rect(21, 42, 23, 46), GROUND, only=(ROCK,))
    nook(g, (3, 20, 9, 28), (4, 23, 7, 26), (8, 24, 10, 25))
    for x, y, t, h in ((134, 91, 1, 1), (114, 35, 1, 0), (138, 70, 1, 0), (92, 90, 1, 0), (78, 28, 2, 0), (94, 54, 1, 0), (58, 30, 1, 1), (40, 60, 1, 0), (14, 74, 2, 0), (8, 92, 1, 1), (6, 25, 3, 0), (36, 8, 2, 0), (34, 28, 1, 0),
                       (138, 40, 2, 1)):
        g.chest(x, y, t, bool(h))
    g.npc(123, 86, 1)
    g.npc(85, 77, 0)
    g.npc(57, 52, 7)
    g.lore(110, 80)
    g.lore(62, 82)
    g.lore(64, 46)
    g.lore(22, 18)
    for x, y, e in ((112, 84, 0), (96, 76, 0), (66, 78, 0), (46, 80, 0), (20, 80, 0), (30, 64, 0), (86, 58, 0), (98, 42, 0), (78, 50, 1), (48, 46, 0), (60, 28, 0), (46, 18, 0), (28, 30, 1), (116, 52, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "stone", "stone", "ore", "ore", "ore", "crystal", "crystal", "herb", "fiber", "mushroom", "relic", "relic")
    g.step(126, 86, "Trại Làng Cháy")
    g.step(96, 77, "Đàn quái ruộng cháy")
    g.step(74, 74, "Cửa mỏ")
    g.step(94, 46, "Thềm mỏ")
    g.step(78, 50, "Đàn quái đáy mỏ")
    g.step(68, 52, "Câu đố: Ống bễ đáy mỏ")
    g.step(48, 30, "Lên vành bắc")
    g.step(40, 17, "Đàn quái vành bắc")
    g.step(18, 16, "Cửa Kho Giáp")
    g.hazard("slow", 60, 78, 76, 84)
    return g


# ---------------------------------------------------------------- VI. Dốc Đom Đóm: bốn bậc vườn đêm, thác nhỏ, cầu treo, gốc cây lớn
def w6():
    g = ZoneGrid("06-nocturne-veil-wilds", 144, 96, "Dốc Đom Đóm", "Vùng VI · Vùng hoang",
                 "Bốn bậc vườn đêm leo lên một gốc cây khổng lồ. Đom đóm đậu trên đèn đá, nhà nhỏ khoá cửa, võng trẻ con còn đung đưa.", "night_garden")
    g.put(g.border(2, 2.4, 17, 5), FOREST)
    yy = g.yy
    def below(pts):
        import numpy as np
        from map_grid import catmull
        c = catmull(pts)
        o = np.argsort(c[:, 0])
        return yy < np.interp(g.xx[0], c[o, 0], c[o, 1])[None, :]
    g.level(below([(-4, 70), (20, 69), (40, 71), (64, 68), (90, 71), (116, 69), (148, 71)]), 1)
    g.level(below([(-4, 47), (20, 45), (44, 48), (70, 45), (96, 47), (120, 44), (148, 46)]), 2)
    g.level(below([(-4, 24), (24, 26), (46, 22), (70, 25), (90, 22), (112, 26), (148, 24)]), 3)
    for x0, x1, y, t in ((24, 38, 69, 1), (98, 112, 69, 1), (12, 26, 45, 2), (40, 56, 23, 3), (116, 132, 24, 3)):
        g.level(g.rect(x0, y - 6, x1, y), t)
        g.level(g.rect(x0, y + 1, x1, y + 6), t - 1)
    # suối bậc thang và ao
    g.put(g.line([(78, -4), (76, 10), (78, 24), (74, 34), (70, 46), (74, 58), (70, 70), (64, 80), (60, 98)], 3.6, jit=0.1), WATER)
    g.put(g.disc(75, 14, 5, 3, 0.1, seed=2), WATER)
    g.put(g.disc(73, 37, 6, 3.4, 0.1, seed=3), WATER)
    g.put(g.disc(73, 61, 6, 3.4, 0.1, seed=4), WATER)
    g.put(g.disc(64, 82, 8, 4.2, 0.12, seed=5), WATER)
    g.put(g.disc(64, 82, 2.6, 1.6, 0.05), GROUND, only=(WATER,))
    g.put(g.disc(126, 84, 5, 2.8, 0.14, seed=6), WATER)
    g.put(g.disc(14, 34, 4, 2.4, 0.14, seed=7), WATER)
    g.pools = []
    # vườn cây: hàng rào xén thành mê cung nhẹ ở bậc 2
    for x0, y0, x1, y1 in ((86, 56, 96, 56), (86, 56, 86, 64), (96, 52, 96, 60), (90, 60, 90, 66), (92, 64, 100, 64), (104, 54, 104, 62), (100, 50, 108, 50)):
        g.put(g.rect(x0, y0, x1, y1), FOREST, only=OPEN)
    for x0, y0, x1, y1 in ((30, 52, 40, 52), (30, 52, 30, 58), (36, 56, 46, 56), (46, 50, 46, 56), (34, 60, 34, 64), (40, 62, 50, 62)):
        g.put(g.rect(x0, y0, x1, y1), FOREST, only=OPEN)
    bank(g, (14, 80, 4, 4), (40, 90, 6, 3), (90, 88, 5, 4), (108, 92, 6, 2), (138, 78, 4, 4), (8, 58, 4, 5), (60, 54, 3, 4), (120, 60, 4, 4), (138, 56, 3, 5), (54, 36, 4, 4), (36, 34, 3, 3), (94, 34, 4, 3), (138, 34, 3, 5), (6, 14, 4, 5),
         (28, 12, 4, 4), (60, 8, 4, 4), (92, 10, 4, 4), (84, 78, 3, 2))
    P = dict(mat=PLAZA)
    g.road([(4, 88), (14, 90), (24, 86), (30, 78), (31, 70), (31, 64), (22, 60), (18, 52), (19, 46), (20, 40), (30, 40), (40, 38), (48, 30), (48, 24), (46, 18)], 2.4, **P)
    g.road([(30, 78), (46, 76), (56, 76)], 2.0, **P)
    g.road([(72, 78), (86, 82), (100, 80), (105, 74), (105, 68), (102, 62), (90, 60), (80, 60)], 2.2, **P)
    g.road([(66, 60), (56, 58), (44, 66), (31, 64)], 2.0, **P)
    g.road([(112, 58), (102, 62)], 1.8, **P)
    g.road([(81, 37), (92, 40), (106, 38), (118, 38), (126, 33), (124, 28), (124, 20), (122, 15)], 2.2, **P)
    g.road([(46, 18), (58, 16), (64, 14)], 2.0, **P)
    g.road([(86, 14), (98, 16), (112, 14), (120, 14)], 2.2, **P)
    g.road([(18, 52), (10, 50)], 1.4, **P)
    g.road([(100, 80), (116, 84), (126, 78), (134, 80)], 1.8, **P)
    g.road([(40, 38), (56, 40), (64, 38)], 1.8, **P)
    g.bridge(69, 13, 81, 15, "h", "moon")
    g.bridge(65, 36, 81, 38, "h", "moon")
    g.bridge(57, 75, 72, 77, "h", "moon")
    g.bridge(66, 59, 80, 61, "h", "moon")
    for x, y in ((30, 70), (104, 70), (18, 46), (47, 24), (123, 25)):
        g.stairs(x, y, x + 2, y + 1)
    g.prop("firefly_tree", 115, 12, 13, 6, big=True)
    g.prop("root_house", 24, 81, 4, 3, seed=1)
    g.prop("root_house", 88, 78, 4, 3, seed=2)
    g.prop("root_house", 42, 34, 4, 3, seed=3)
    g.prop("root_house", 106, 33, 4, 3, seed=4)
    g.prop("root_house", 98, 14, 4, 3, seed=5)
    g.prop("root_house", 30, 18, 4, 3, seed=6)
    g.prop("gazebo", 13, 55, 3, 2, big=True)
    g.prop("gazebo", 110, 88, 3, 2, big=True)
    g.prop("gazebo", 54, 66, 3, 2, big=True)
    g.prop("swing_tree", 130, 62, 3, 1, big=True)
    g.prop("swing_tree", 12, 20, 3, 1, big=True)
    g.prop("fountain", 24, 58, 2, 1)
    g.prop("fountain", 98, 55, 2, 1)
    g.prop("moon_statue", 64, 82, 1, 1)
    g.prop("moon_statue", 38, 58, 1, 1)
    g.prop("shrine_stone", 130, 40, 1, 1)
    for x, y in ((12, 87), (22, 89), (28, 74), (34, 68), (22, 48), (16, 42), (30, 43), (46, 28), (50, 20), (58, 79), (74, 79), (94, 78), (108, 72), (102, 63), (112, 54), (122, 50), (117, 42), (128, 30), (120, 22), (62, 17), (88, 17),
                 (106, 17), (64, 41), (83, 41), (64, 63), (82, 62), (118, 80), (132, 77), (42, 74)):
        g.prop("stone_lantern", x, y, 1, 1, seed=x)
    for x, y in ((20, 92), (50, 84), (80, 86), (54, 46), (92, 44), (132, 18), (20, 14)):
        g.prop("bench", x, y, 2, 1, seed=x)
    g.spawn(8, 88)
    g.portal(5, 88, "06-nocturne-veil", 1, "Về Nocturne Veil")
    g.portal(121, 14, "06-nocturne-veil-dungeon", 1, "Vào Nhà Ngủ Dưới Gốc")
    g.anchor(18, 86, "Trại Chân Dốc")
    g.anchor(27, 62, "Trại Vườn Tây")
    g.anchor(110, 62, "Trại Vườn Đông")
    g.anchor(116, 37, "Trại Bậc Ba")
    g.anchor(114, 16, "Trại Dưới Gốc")
    g.puzzle("lights_out", 44, 40, 3, "Đèn đom đóm", "Gõ một đèn thì đèn bên cạnh cũng đổi. Thắp sáng hết.", g.door_h(123, 26, 3))
    g.puzzle("constellation", 98, 20, 3, "Chòm sao trong ao", "Nối các đốm sáng thành một chòm, mỗi đốm đủ số vạch của nó.", g.door_h(47, 25, 3) + g.door_h(30, 71, 3) + g.door_v(134, 12, 2), optional=True, seal=80, crystal=130)
    nook(g, (133, 8, 140, 18), (135, 11, 138, 15), (130, 12, 134, 13))
    for x, y, t, h in ((8, 50, 1, 0), (44, 60, 1, 0), (10, 74, 1, 1), (50, 88, 1, 0), (80, 90, 1, 1), (134, 81, 1, 0), (92, 62, 1, 0), (136, 48, 1, 0), (88, 34, 1, 0), (56, 30, 1, 0), (8, 30, 2, 0), (62, 5, 2, 1),
                       (137, 13, 3, 0), (102, 8, 1, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(21, 84, 1)
    g.npc(107, 60, 2)
    g.npc(119, 35, 0)
    g.lore(33, 80)
    g.lore(22, 56)
    g.lore(50, 17)
    g.lore(117, 18)
    for x, y, e in ((38, 80, 0), (16, 76, 0), (84, 84, 0), (118, 88, 0), (40, 66, 0), (12, 62, 0), (90, 54, 0), (126, 54, 0), (30, 36, 0), (58, 42, 0), (108, 40, 0), (36, 14, 1), (96, 18, 0), (128, 36, 1)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "ore", "herb", "herb", "berry", "berry", "mushroom", "mushroom", "fiber", "fiber", "fish", "fish", "relic")
    g.step(18, 87, "Trại Chân Dốc")
    g.step(38, 79, "Đàn quái chân dốc")
    g.step(64, 76, "Cầu ao")
    g.step(105, 66, "Bậc một")
    g.step(90, 56, "Đàn quái vườn xén")
    g.step(72, 60, "Cầu bậc một")
    g.step(19, 42, "Bậc hai")
    g.step(44, 42, "Câu đố: Đèn đom đóm")
    g.step(72, 37, "Cầu bậc hai")
    g.step(108, 39, "Đàn quái bậc hai")
    g.step(124, 22, "Bậc ba")
    g.step(121, 15, "Cửa Nhà Ngủ Dưới Gốc")
    g.hazard("slow", 50, 78, 58, 84)
    return g


# ---------------------------------------------------------------- VII. Dốc Tiếng Vọng: quần đảo treo, cột băng, đàn gió
def w7():
    g = ZoneGrid("07-aurora-zenith-wilds", 144, 96, "Dốc Tiếng Vọng", "Vùng VII · Vùng hoang",
                 "Những mảng đá treo leo dần lên trời, nối bằng cầu sáng. Cột băng giữ lại từng lời gọi, gió đi qua là vọng thành tiếng.", "aurora_echo")
    g.mat[:] = VOID
    isles = [(13, 82, 10, 8, 1), (36, 84, 9, 7, 9), (60, 80, 11, 8.4, 4), (86, 84, 10, 7, 12), (112, 82, 11, 8, 11), (133, 68, 8, 10, 9), (16, 56, 11, 9, 3), (42, 58, 9, 7.4, 8), (72, 54, 14, 10, 5), (104, 56, 10, 8, 6),
             (14, 28, 10, 9, 2), (38, 34, 9, 8, 9), (62, 28, 10, 7, 12), (92, 30, 12, 8, 7), (128, 38, 10, 9, 11), (72, 10, 16, 7.6, 8), (112, 12, 10, 7, 3), (26, 8, 9, 5, 10)]
    for x, y, a, b, s in isles:
        m = g.disc(x, y, a, b, 0.11, seed=s + x)
        g.put(m, GROUND)
        g.isle[m] = s
    for pts, s in (([(5, 88), (2, 92), (8, 91)], 1), ([(118, 88), (124, 92), (120, 85)], 11), ([(6, 50), (2, 46), (9, 49)], 3), ([(136, 32), (141, 28), (136, 36)], 11), ([(6, 22), (3, 17), (9, 21)], 2),
                   ([(136, 60), (141, 56), (138, 64)], 9), ([(66, 88), (70, 92), (60, 89)], 4), ([(100, 36), (106, 40), (96, 38)], 7)):
        m = g.poly(pts, False) & (g.mat == VOID)
        g.mat[m] = FOREST
        g.isle[m] = s
    g.level(g.poly([(60, 48), (72, 44), (84, 48), (84, 56), (72, 58), (60, 56)]), 1)
    g.level(g.rect(68, 50, 78, 57), 1)
    g.level(g.rect(66, 58, 80, 62), 0)
    g.level(g.poly([(60, 2), (72, 1), (86, 3), (86, 9), (72, 11), (60, 9)]), 1)
    g.level(g.rect(67, 4, 77, 10), 1)
    g.level(g.rect(66, 11, 78, 14), 0)
    g.put(g.disc(38, 85, 3, 2, 0.2, seed=2), WATER, only=(GROUND,))
    g.put(g.disc(12, 55, 3, 2, 0.2, seed=3), WATER, only=(GROUND,))
    g.put(g.disc(108, 58, 3, 1.8, 0.2, seed=4), WATER, only=(GROUND,))
    g.put(g.disc(40, 36, 3.2, 2, 0.2, seed=5), ICE, only=(GROUND,))
    g.put(g.disc(134, 70, 3.4, 4, 0.2, seed=6), ICE, only=(GROUND,))
    P = dict(mat=PLAZA)
    g.road([(8, 84), (14, 82), (26, 83), (36, 81), (48, 81), (60, 80), (72, 81), (86, 82), (100, 82), (112, 80), (122, 76), (132, 70)], 2.4, **P)
    g.road([(60, 80), (60, 70), (66, 62), (72, 60), (73, 52)], 2.4, **P)
    g.road([(15, 80), (15, 68), (16, 56), (28, 57), (42, 57), (52, 56), (62, 58)], 2.2, **P)
    g.road([(82, 56), (94, 56), (104, 56), (116, 50), (126, 42), (128, 36)], 2.2, **P)
    g.road([(16, 56), (15, 42), (14, 30), (24, 31), (38, 32), (50, 30), (62, 28)], 2.2, **P)
    g.road([(62, 28), (76, 29), (92, 30), (92, 22), (90, 14), (80, 13), (73, 12), (72, 7)], 2.4, **P)
    g.road([(128, 36), (122, 26), (116, 20), (112, 13), (102, 12), (90, 12)], 2.0, **P)
    g.road([(14, 28), (18, 18), (24, 10)], 1.6, **P)
    g.road([(132, 70), (131, 56), (130, 46)], 2.0, **P)
    for x0, y0, x1, y1, ax in ((21, 82, 29, 84, "h"), (43, 80, 51, 82, "h"), (69, 80, 78, 82, "h"), (94, 81, 103, 83, "h"), (121, 74, 127, 76, "h"), (59, 61, 61, 74, "v"), (14, 63, 16, 76, "v"), (25, 56, 35, 58, "h"), (49, 55, 60, 57, "h"),
                               (84, 55, 96, 57, "h"), (111, 49, 121, 51, "h"), (14, 35, 16, 49, "v"), (22, 30, 31, 32, "h"), (45, 29, 54, 31, "h"), (70, 28, 82, 30, "h"), (91, 15, 93, 24, "v"),
                               (117, 18, 119, 31, "v"), (85, 11, 104, 13, "h"), (19, 11, 21, 21, "v"), (130, 45, 132, 60, "v")):
        g.bridge(x0, y0, x1, y1, ax, "light")
    g.put(g.rect(88, 10, 96, 15), GROUND, only=(VOID,))
    g.isle[g.rect(88, 10, 96, 15) & (g.isle == 0)] = 8
    g.stairs(72, 58, 74, 59)
    g.stairs(71, 11, 73, 12)
    g.prop("bell_spire", 68, 7, 9, 5, big=True)
    g.prop("observatory", 69, 51, 8, 4, big=True)
    g.prop("wind_harp", 110, 76, 4, 1, big=True)
    g.prop("wind_harp", 14, 24, 4, 1, big=True)
    g.prop("wind_harp", 96, 27, 4, 1, big=True)
    g.prop("star_crater", 84, 86, 5, 2, big=True)
    g.prop("crystal_spire", 35, 30, 3, 2, big=True)
    g.prop("crystal_spire", 131, 63, 3, 2, big=True)
    g.prop("star_tree", 56, 77, 3, 1, big=True)
    g.prop("star_tree", 104, 53, 3, 1, big=True)
    g.prop("star_tree", 62, 25, 3, 1, big=True)
    for x, y in ((8, 78), (18, 87), (40, 79), (32, 88), (64, 84), (106, 86), (118, 80), (128, 74), (138, 66), (8, 60), (22, 52), (46, 62), (62, 50), (84, 50), (110, 62), (100, 50), (6, 30), (20, 24), (34, 40), (44, 28), (88, 36), (98, 34), (122, 42),
                 (134, 38), (106, 8), (118, 14), (60, 13), (86, 8), (30, 6)):
        g.prop("echo_pillar", x, y, 1, 1, seed=x)
    g.prop("bell_frame", 112, 10, 2, 1)
    g.prop("bell_frame", 16, 60, 2, 1)
    g.prop("ruin_arch", 40, 54, 4, 1, big=True)
    g.prop("camp_tent", 10, 78, 2, 1)
    g.prop("obelisk", 24, 7, 1, 1)
    g.spawn(9, 83)
    g.portal(6, 84, "07-aurora-zenith", 1, "Về Aurora Zenith")
    g.portal(72, 9, "07-aurora-zenith-dungeon", 1, "Vào Tháp Chuông Băng")
    g.anchor(16, 85, "Trại Mảng Đầu")
    g.anchor(66, 77, "Trại Đảo Cột")
    g.anchor(22, 55, "Trại Đảo Vọng")
    g.anchor(64, 31, "Trại Đảo Hồng")
    g.anchor(80, 14, "Trại Chân Chuông")
    g.puzzle("constellation", 73, 54, 4, "Đài sao cũ", "Nối các sao thành một chòm, mỗi sao đủ số vạch của nó.", g.door_h(14, 42, 3))
    g.puzzle("ice_slide", 112, 15, 4, "Sàn băng trên mây", "Trượt nhặt đủ các mảnh sáng rồi về đích.", g.door_v(116, 49, 3) + g.door_h(130, 52, 3), optional=True, seal=100, crystal=150)
    for x, y, t, h in ((8, 88, 1, 1), (34, 87, 1, 0), (56, 84, 1, 0), (92, 86, 1, 0), (118, 86, 1, 0), (136, 74, 2, 0), (8, 52, 1, 0), (44, 64, 1, 1), (104, 62, 1, 0), (134, 44, 1, 0), (26, 7, 3, 0), (8, 34, 1, 0), (90, 34, 2, 0),
                       (116, 8, 2, 1)):
        g.chest(x, y, t, bool(h))
    g.npc(13, 78, 1)
    g.npc(63, 76, 0)
    g.npc(25, 53, 2)
    g.lore(20, 79)
    g.lore(38, 60)
    g.lore(68, 53)
    g.lore(84, 12)
    for x, y, e in ((32, 81, 0), (58, 84, 0), (86, 80, 0), (108, 79, 0), (134, 62, 0), (44, 55, 0), (104, 59, 0), (132, 36, 0), (12, 25, 0), (36, 38, 0), (66, 26, 0), (92, 28, 1), (106, 14, 1), (64, 59, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "stone", "ore", "ore", "crystal", "crystal", "crystal", "herb", "berry", "fiber", "mushroom", "relic", "relic")
    # mỏm đất ở đầu đông cây cầu phụ, để cầu chạm bờ
    cape = g.disc(124, 48, 4.4, 4.4, 0.10, seed=21) & (g.mat == VOID)
    g.mat[cape] = GROUND
    g.isle[cape] = 11
    g.cells(((122, 50), (123, 50), (122, 49), (123, 49), (123, 48), (124, 48), (124, 47), (125, 47), (125, 46), (125, 45)), PLAZA, only=(GROUND,))
    g.step(16, 83, "Trại Mảng Đầu")
    g.step(58, 81, "Đàn quái Đảo Cột")
    g.step(73, 56, "Câu đố: Đài sao cũ")
    g.step(16, 56, "Đảo Vọng")
    g.step(36, 33, "Đàn quái Đảo Băng")
    g.step(64, 28, "Đảo Hồng")
    g.step(92, 28, "Đàn quái Đảo Đá")
    g.step(72, 10, "Cửa Tháp Chuông Băng")
    g.hazard("push", 88, 11, 95, 14, 0.4, 0.0)
    return g


WILDS = {"01-dawn-meadow": w1, "02-everfrost-peaks": w2, "03-sunken-dunes": w3, "04-abyssal-sanctum": w4, "05-cinder-caldera": w5, "06-nocturne-veil": w6,
         "07-aurora-zenith": w7}
