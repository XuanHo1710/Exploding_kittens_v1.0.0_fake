"""Bố cục 7 hầm (104×80 ô): phòng, hành lang, cửa khoá, vực, kênh nước, đồ đạc, câu đố, Quán Quân. Dùng bởi map_zone_grid.py.

Kiểu sàn (`var`): 0 chính, 1 trang trọng (thảm, gạch hoa), 2 thô (đất, vụn), 3 riêng của hầm (ván, băng, lưới sắt, mây).

Ví dụ (xem sơ đồ, từ gốc repo):
    python3 tools/expedition/map_zone_grid.py --only 01-dawn-meadow-dungeon --preview server/tmp/agent8
"""

from __future__ import annotations

from map_grid import GROUND, ICE, PLAZA, ROCK, VOID, WATER
from map_zone_grid import ZoneGrid

W, H = 104, 80


def zone(mid, name, sub, amb, skin):
    return ZoneGrid(f"{mid}-dungeon", W, H, name, sub, amb, skin)


def pit(g, mask, mat=VOID):
    """Khoét vực / kênh trong lòng phòng."""
    g.put(mask, mat, only=(GROUND, PLAZA, ICE))


def many(g, kind, *spots, fw=1, fh=1, **o):
    for i, (x, y) in enumerate(spots):
        g.prop(kind, x, y, fw, fh, seed=x * 3 + y + i, **o)


# ---------------------------------------------------------------- I. Kho Thóc Dưới Rễ
def d1():
    g = zone("01-dawn-meadow", "Kho Thóc Dưới Rễ", "Vùng I · Hầm",
             "Kho lúa của làng cũ, nay rễ cây khổng lồ đã ôm trọn. Bù nhìn rơm vẫn đi tuần giữa các vựa thóc.", "dg_root")
    g.room(43, 68, 61, 76, 2, 2)                       # 1 cửa hầm
    g.carve(g.disc(52, 50, 14, 9.4, 0.04), GROUND, 2)  # 2 sảnh rễ cái
    g.hall([(52, 68), (52, 56)], 3, 2)
    g.room(7, 42, 29, 58, 3)                           # 3 vựa tây
    g.hall([(29, 50), (40, 50)], 3)
    g.room(76, 42, 97, 58, 3)                          # 4 vựa đông
    g.hall([(64, 50), (76, 50)], 3)
    g.room(38, 25, 66, 35, 1)                          # 5 gian bắc
    g.hall([(52, 35), (52, 42)], 3)
    g.carve(g.disc(19, 25, 13, 8, 0.16, seed=3), GROUND, 2)   # 6 hang nấm
    g.hall([(30, 29), (39, 30)], 3, 2, True)
    g.room(76, 18, 98, 34, 0)                          # 7 hầm mộ
    g.hall([(66, 30), (76, 30)], 3)
    g.room(36, 5, 68, 18, 1, 3)                        # 8 điện rễ mẹ
    g.hall([(52, 18), (52, 25)], 3, 1)
    g.hall([(18, 32), (18, 42)], 3, 2)                 # lối tắt tây
    g.hall([(88, 34), (88, 42)], 3)                    # lối tắt đông
    g.room(5, 66, 18, 74, 2)                           # 9 phòng giấu
    g.hall([(10, 58), (10, 66)], 2, 2)
    g.room(78, 66, 95, 75, 3)                          # 10 phòng nghỉ
    g.hall([(86, 58), (86, 66)], 3)
    g.room(24, 66, 37, 75, 3)                          # 11 phòng rơm
    g.hall([(37, 71), (43, 71)], 3)
    pit(g, g.disc(88, 26, 4.6, 2.6, 0.1), WATER)
    pit(g, g.disc(14, 22, 4, 2.2, 0.2), WATER)
    pit(g, g.rect(38, 5, 41, 18) | g.rect(63, 5, 66, 18))
    g.prop("great_root", 48, 51, 9, 4, big=True)
    g.prop("mother_root", 47, 8, 11, 3, big=True)
    many(g, "grain_bin", (9, 46), (14, 46), (19, 46), (24, 46), (9, 56), (20, 56), (25, 56), fw=3, fh=2)
    many(g, "grain_bin", (79, 46), (84, 46), (91, 46), (79, 56), (92, 56), fw=3, fh=2)
    many(g, "straw_heap", (27, 70), (33, 73), (30, 69), (15, 53), (82, 52), (94, 50), (80, 73), (91, 70), fw=2)
    many(g, "root_pillar", (42, 47), (61, 47), (42, 54), (61, 54), (41, 30), (62, 30), (46, 15), (57, 15))
    many(g, "coffin", (79, 23), (95, 23), (79, 32), (95, 32), (83, 20), (91, 20), fw=2)
    many(g, "glow_mushroom", (10, 19), (27, 21), (24, 31), (12, 30), (46, 73), (59, 70), (7, 69), (16, 72))
    many(g, "straw_guard", (46, 28), (57, 28), (12, 50), (91, 53))
    many(g, "crate", (44, 70), (60, 75), (35, 68), (26, 74), (94, 74)), many(g, "barrel", (45, 70), (36, 68), (81, 68), (94, 68))
    g.spawn(52, 73)
    g.portal(52, 75, "01-dawn-meadow-wilds", 2, "Ra Đồng Sau Gặt")
    g.portal(61, 11, "01-dawn-meadow", 2, "Lối tắt về Dawn Meadow", requiresChampion="01-dawn-meadow-dungeon_champion")
    g.anchor(56, 71, "Trại Cửa Kho")
    g.anchor(86, 71, "Trại Phòng Rơm")
    g.anchor(58, 33, "Trại Gian Bắc")
    g.puzzle("pressure_plates", 18, 51, 1, "Sàn cân thóc", "Giẫm hết mọi bệ, bệ cửa giẫm sau cùng.", g.door_h(51, 38, 3))
    g.puzzle("push_blocks", 19, 26, 1, "Rễ chặn cống", "Đẩy các khối đá vào hõm rễ.", g.door_v(70, 29, 3) + g.door_h(17, 37, 3))
    g.puzzle("rune_memory", 88, 31, 1, "Dấu ấn trên nắp mộ", "Nhớ dãy dấu sáng rồi chạm lại đúng thứ tự.", g.door_h(51, 21, 3) + g.door_h(87, 38, 3))
    for x, y, t, h in ((9, 44, 1, 0), (28, 57, 1, 0), (96, 44, 1, 0), (96, 57, 1, 0), (8, 72, 2, 1), (16, 68, 1, 1), (93, 73, 1, 0), (26, 69, 1, 0), (12, 27, 2, 0), (97, 19, 2, 0), (40, 34, 1, 0), (65, 26, 1, 0), (56, 12, 3, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(47, 72, 1)
    g.npc(83, 70, 0)
    for x, y in ((57, 74), (43, 51), (78, 26), (45, 12)):
        g.lore(x, y)
    for x, y, e in ((52, 60, 0), (24, 52, 0), (90, 52, 0), (34, 28, 0), (46, 32, 0), (82, 28, 1), (14, 30, 0), (30, 72, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "stone", "ore", "herb", "herb", "mushroom", "mushroom", "mushroom", "fiber", "fiber", "relic")
    g.champion(52, 11)
    g.step(52, 60, "Đàn quái cửa hầm")
    g.step(40, 50, "Sảnh rễ cái")
    g.step(18, 53, "Câu đố: Sàn cân thóc")
    g.step(52, 36, "Cửa gian bắc")
    g.step(19, 28, "Câu đố: Rễ chặn cống")
    g.step(70, 30, "Cửa hầm mộ")
    g.step(88, 32, "Câu đố: Dấu ấn trên nắp mộ")
    g.step(52, 22, "Cửa điện rễ mẹ")
    g.step(52, 13, "Quán Quân")
    g.step(61, 12, "Lối tắt về Dawn Meadow")
    return g


# ---------------------------------------------------------------- II. Trạm Thư Đông
def d2():
    g = zone("02-everfrost-peaks", "Trạm Thư Đông", "Vùng II · Hầm",
             "Trạm chuyển thư bị băng nuốt. Hàng nghìn tủ thư chưa gửi nằm im sau lớp băng trong, mỗi lá giữ một lời hẹn.", "dg_post")
    g.room(3, 60, 21, 74, 3)                          # 1 cửa hang
    g.room(27, 58, 49, 74, 0)                         # 2 phòng chia thư
    g.hall([(21, 67), (27, 67)], 3, 3)
    g.carve(g.line([(49, 66), (58, 64), (64, 70), (72, 72), (80, 68)], 5), GROUND, 2)   # 3 hang băng ngoằn ngoèo
    g.room(80, 58, 100, 75, 0)                        # 4 kho đông
    g.room(60, 40, 100, 52, 0)                        # 5 dãy tủ thư
    g.hall([(90, 58), (90, 52)], 3)
    g.room(4, 38, 24, 52, 1)                          # 6 phòng trưởng trạm
    g.hall([(12, 60), (12, 52)], 3)
    g.room(30, 34, 54, 52, 3)                         # 7 vực băng
    g.hall([(24, 45), (30, 45)], 3)
    g.hall([(54, 46), (60, 46)], 3)
    g.room(4, 16, 26, 31, 3)                          # 8 mặt băng trượt
    g.hall([(14, 38), (14, 31)], 3)
    g.room(34, 16, 58, 28, 0)                         # 9 phòng gương
    g.hall([(26, 23), (34, 23)], 3)
    g.hall([(42, 34), (42, 28)], 3)
    g.room(66, 18, 98, 33, 1)                         # 10 sảnh dấu bưu
    g.hall([(58, 23), (66, 23)], 3)
    g.hall([(84, 40), (84, 33)], 3)
    g.room(64, 4, 100, 13, 1, 2)   # 11 phòng Quán Quân
    g.hall([(82, 18), (82, 13)], 3, 1)
    g.room(4, 4, 18, 11, 2)                           # 12 phòng giấu
    g.hall([(10, 16), (10, 11)], 2, 2)
    g.hall([(18, 8), (40, 8)], 3, 2)
    g.room(38, 4, 54, 11, 2)
    pit(g, g.rect(34, 37, 50, 49) & ~g.rect(40, 37, 44, 49) & ~g.rect(34, 44, 50, 46), VOID)
    g.put(g.rect(40, 37, 44, 49) | g.rect(34, 44, 50, 46), GROUND, only=(GROUND,))
    g.put(g.rect(7, 19, 23, 29), ICE, only=(GROUND,))
    g.put(g.rect(84, 62, 96, 71), ICE, only=(GROUND,))
    g.bridge(41, 36, 43, 43, "v", "wood")
    g.bridge(41, 47, 43, 50, "v", "wood")
    g.bridge(33, 44, 40, 46, "h", "wood")
    g.bridge(44, 44, 51, 46, "h", "wood")
    many(g, "mail_shelf", (30, 62), (35, 62), (40, 62), (30, 67), (40, 67), (30, 72), (35, 72), (40, 72), fw=4)
    many(g, "mail_shelf", (63, 44), (69, 44), (75, 44), (92, 44), (63, 49), (69, 49), (75, 49), (92, 49), fw=4)
    many(g, "mail_shelf", (69, 22), (74, 22), (88, 22), (93, 22), (69, 30), (93, 30), fw=4)
    many(g, "ice_pillar", (6, 63), (18, 72), (8, 41), (21, 50), (36, 19), (55, 19), (36, 26), (55, 26), (68, 8), (96, 8), (68, 12), (96, 12), (82, 61), (98, 73))
    many(g, "letter_pile", (46, 60), (46, 70), (28, 69), (98, 60), (82, 73), (62, 51), (98, 51), (20, 40), (42, 10), (50, 6), (16, 6), fw=2)
    many(g, "ice_shard", (10, 70), (64, 67), (74, 69), (6, 8), (14, 10), (24, 18), (5, 30), (52, 36), (32, 50))
    g.prop("post_counter", 10, 42, 8, 1, big=True)
    g.prop("sled", 5, 73, 3, 1)
    g.prop("ice_mirror", 46, 19, 2, 1)
    g.prop("post_bell", 81, 6, 3, 2, big=True)
    g.spawn(8, 66)
    g.portal(5, 67, "02-everfrost-peaks-wilds", 2, "Ra Sông Băng Nứt")
    g.portal(92, 8, "02-everfrost-peaks", 2, "Lối tắt về Everfrost Peaks", requiresChampion="02-everfrost-peaks-dungeon_champion")
    g.anchor(16, 65, "Trại Cửa Trạm")
    g.anchor(16, 47, "Trại Phòng Trưởng Trạm")
    g.anchor(78, 26, "Trại Sảnh Dấu Bưu")
    g.puzzle("ice_slide", 15, 24, 2, "Sàn chuyển thư", "Trượt qua sàn băng, dừng đúng ở khe nhận thư.", g.door_v(28, 22, 3))
    g.puzzle("light_beam", 46, 23, 2, "Phòng gương băng", "Xoay gương băng, thắp sáng đủ các tinh thể.", g.door_v(62, 22, 3) + g.door_h(41, 31, 3))
    g.puzzle("pressure_plates", 82, 46, 2, "Cân thư", "Giẫm hết các ô cân, ô cửa giẫm sau cùng.", g.door_h(81, 15, 3) + g.door_h(89, 55, 3), needs=(2,))
    g.puzzle("ice_slide", 90, 67, 2, "Kho trượt", "Trượt qua kho, dừng đúng ở bệ con dấu.", g.door_h(10, 13, 2), optional=True, seal=60, crystal=70)
    for x, y, t, h in ((19, 73, 1, 0), (48, 73, 1, 0), (28, 60, 1, 0), (98, 70, 2, 0), (99, 41, 1, 0), (5, 40, 1, 0), (52, 51, 1, 0), (31, 35, 1, 1), (24, 30, 1, 0), (57, 17, 1, 0), (96, 20, 2, 0), (5, 6, 2, 1), (52, 9, 3, 1), (72, 6, 2, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(8, 63, 1)
    g.npc(12, 46, 0)
    for x, y in ((12, 68), (45, 65), (20, 46), (80, 30)):
        g.lore(x, y)
    for x, y, e in ((24, 67, 0), (37, 69, 0), (70, 71, 0), (86, 48, 0), (12, 35, 0), (50, 25, 0), (84, 28, 1), (36, 47, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "stone", "ore", "ore", "crystal", "crystal", "crystal", "fiber", "herb", "relic", "relic")
    g.champion(82, 9)
    g.step(24, 67, "Đàn quái cửa trạm")
    g.step(12, 54, "Phòng trưởng trạm")
    g.step(12, 35, "Đàn quái hành lang băng")
    g.step(15, 26, "Câu đố: Sàn chuyển thư")
    g.step(28, 23, "Cửa phòng gương")
    g.step(46, 25, "Câu đố: Phòng gương băng")
    g.step(42, 40, "Vực băng")
    g.step(82, 48, "Câu đố: Cân thư")
    g.step(84, 30, "Đàn quái sảnh dấu bưu")
    g.step(82, 11, "Quán Quân")
    g.step(92, 9, "Lối tắt về Everfrost Peaks")
    return g


# ---------------------------------------------------------------- III. Bếp Vua
def d3():
    g = zone("03-sunken-dunes", "Bếp Vua", "Vùng III · Hầm",
             "Bếp của vị vua muốn bữa tiệc không bao giờ tàn. Lò đã nguội, nhưng đồng hồ cát trong kho giờ vẫn chảy.", "dg_royal")
    g.room(42, 67, 62, 76, 1)                         # 1 tiền sảnh
    g.room(36, 46, 68, 60, 1)                         # 2 đại sảnh
    g.hall([(52, 67), (52, 60)], 5, 1)
    g.room(8, 46, 28, 60, 0)                          # 3 bếp lò tây
    g.hall([(28, 53), (36, 53)], 3)
    g.room(76, 46, 96, 60, 0)                         # 4 bếp lò đông
    g.hall([(68, 53), (76, 53)], 3)
    g.room(8, 26, 30, 39, 2)                          # 5 hầm vò
    g.hall([(18, 46), (18, 39)], 3)
    g.room(74, 26, 96, 39, 2)                         # 6 hầm gia vị
    g.hall([(86, 46), (86, 39)], 3)
    g.room(38, 25, 66, 39, 0, 3)                      # 7 sân đồng hồ cát
    g.hall([(30, 32), (38, 32)], 3)
    g.hall([(66, 32), (74, 32)], 3)
    g.hall([(52, 46), (52, 39)], 3, 1)
    g.room(6, 5, 28, 18, 0)                           # 8 kho giờ tây
    g.hall([(16, 26), (16, 18)], 3)
    g.room(76, 5, 98, 18, 0)                          # 9 kho giờ đông
    g.hall([(88, 26), (88, 18)], 3)
    g.room(36, 4, 68, 18, 1, 2)                       # 10 phòng ngai
    g.hall([(52, 25), (52, 18)], 5, 1)
    g.room(8, 68, 30, 76, 2)                          # 11 hầm đá
    g.hall([(18, 60), (18, 68)], 2, 2)
    g.room(76, 68, 98, 76, 2)                         # 12 giếng ngầm
    g.hall([(88, 60), (88, 68)], 3, 2)
    pit(g, g.disc(84, 72, 4.6, 2.2, 0.1), WATER)
    pit(g, g.disc(42, 32, 2.6, 4, 0.05) | g.disc(62, 32, 2.6, 4, 0.05), VOID)
    pit(g, g.rect(12, 9, 22, 12), VOID)
    pit(g, g.rect(82, 8, 92, 12), VOID)
    g.bridge(16, 9, 18, 12, "v", "stone")
    g.bridge(86, 8, 88, 12, "v", "stone")
    g.prop("royal_hourglass", 50, 33, 5, 3, big=True)
    g.prop("sun_throne", 49, 8, 7, 2, big=True)
    g.prop("feast_table", 42, 54, 8, 2, big=True)
    g.prop("feast_table", 55, 54, 8, 2, big=True)
    many(g, "clay_oven", (10, 49), (16, 49), (22, 49), (79, 49), (85, 49), (91, 49), fw=4, fh=2)
    many(g, "kitchen_table", (12, 56), (20, 56), (80, 56), (88, 56), fw=4)
    many(g, "urn", (9, 29), (11, 29), (13, 29), (24, 29), (27, 29), (9, 36), (12, 38), (27, 37), (29, 34), (75, 29), (78, 29), (92, 29), (95, 30), (76, 37), (93, 38), (10, 70), (14, 70), (28, 75), (26, 69), (96, 70), (78, 70))
    many(g, "spice_sack", (80, 37), (95, 36), (77, 32), (9, 33), (22, 75), (92, 75), fw=2)
    many(g, "royal_column", (39, 49), (46, 49), (58, 49), (65, 49), (39, 58), (65, 58), (39, 8), (39, 14), (65, 8), (65, 14), (45, 69), (59, 69), (45, 74), (59, 74), (44, 28), (60, 28), (44, 37), (60, 37))
    many(g, "sand_fall", (8, 7), (26, 7), (78, 7), (96, 7), fw=2)
    many(g, "sarcophagus", (8, 16), (24, 16), (79, 16), (94, 16), fw=2)
    g.spawn(52, 73)
    g.portal(52, 75, "03-sunken-dunes-wilds", 2, "Ra Chợ Cát")
    g.portal(61, 10, "03-sunken-dunes", 2, "Lối tắt về Sunken Dunes", requiresChampion="03-sunken-dunes-dungeon_champion")
    g.anchor(48, 71, "Trại Tiền Sảnh")
    g.anchor(92, 73, "Trại Giếng Ngầm")
    g.anchor(58, 36, "Trại Sân Cát")
    g.puzzle("balance_weights", 18, 53, 2, "Cân bột của bếp trưởng", "Treo quả nặng lên hai bên cho cân đứng yên.", g.door_h(17, 42, 3))
    g.puzzle("rotating_path", 18, 33, 2, "Máng cát xoay", "Xoay các khúc máng, dẫn lửa lò tới đủ mọi đèn.", g.door_v(33, 31, 3) + g.door_h(51, 42, 3) + g.door_h(15, 21, 3))
    g.puzzle("rune_memory", 86, 33, 2, "Thứ tự món ăn", "Nhớ dãy dấu, rồi làm theo luật khắc trên bia.", g.door_h(50, 21, 5) + g.door_h(85, 42, 3), needs=(2,))
    g.puzzle("light_beam", 87, 15, 3, "Kho giờ ngừng", "Xoay gương đưa nắng tới đủ các tinh thể.", g.door_h(18, 64, 2), optional=True, seal=80, crystal=90)
    for x, y, t, h in ((27, 58, 1, 0), (95, 58, 1, 0), (9, 58, 1, 0), (29, 27, 1, 0), (95, 27, 1, 0), (25, 14, 2, 0), (8, 11, 1, 1), (97, 14, 2, 0), (78, 11, 1, 1), (12, 74, 3, 1), (27, 72, 2, 1), (97, 75, 1, 0), (64, 26, 1, 0), (42, 12, 2, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(57, 70, 7)
    g.npc(89, 71, 0)
    for x, y in ((46, 74), (52, 50), (80, 34), (44, 16)):
        g.lore(x, y)
    for x, y, e in ((52, 63, 0), (24, 54, 0), (82, 54, 0), (24, 34, 0), (52, 29, 0), (90, 34, 1), (20, 16, 0), (82, 16, 0)):
        g.pack(x, y, bool(e))
    g.nodes("stone", "stone", "stone", "ore", "ore", "crystal", "crystal", "herb", "herb", "fiber", "mushroom", "relic", "relic")
    g.champion(52, 11)
    g.step(52, 63, "Đàn quái hành lang tiệc")
    g.step(18, 55, "Câu đố: Cân bột của bếp trưởng")
    g.step(18, 40, "Cửa hầm vò")
    g.step(18, 35, "Câu đố: Máng cát xoay")
    g.step(52, 29, "Đàn quái sân đồng hồ cát")
    g.step(86, 35, "Câu đố: Thứ tự món ăn")
    g.step(52, 22, "Cửa phòng ngai")
    g.step(52, 13, "Quán Quân")
    g.step(61, 11, "Lối tắt về Sunken Dunes")
    return g


# ---------------------------------------------------------------- IV. Hầm Tàu Cả
def d4():
    g = zone("04-abyssal-sanctum", "Hầm Tàu Cả", "Vùng IV · Hầm",
             "Bụng con tàu lớn nhất nghĩa địa. Khoang nối khoang, nước chảy theo van, đèn khoang còn cháy dù không ai châm.", "dg_hull")
    # thân tàu nằm ngang: ba tầng khoang
    g.room(40, 66, 64, 76, 3)                         # 1 cửa thủng
    g.room(8, 50, 32, 61, 3)                          # 2 khoang đuôi dưới
    g.room(38, 48, 66, 60, 3)                         # 3 khoang giữa dưới
    g.hall([(52, 66), (52, 60)], 3, 3)
    g.hall([(32, 55), (38, 55)], 3, 3)
    g.room(73, 49, 96, 61, 3)                         # 4 khoang mũi dưới
    g.hall([(66, 55), (73, 55)], 3, 3)
    g.room(6, 28, 30, 42, 0)                          # 5 phòng bơm
    g.hall([(18, 50), (18, 42)], 3, 3)
    g.room(37, 27, 67, 41, 0)                         # 6 phòng máy
    g.hall([(30, 35), (37, 35)], 3)
    g.hall([(52, 48), (52, 41)], 3, 3)
    g.room(74, 27, 99, 42, 1)                         # 7 phòng tiệc chìm
    g.hall([(67, 35), (74, 35)], 3)
    g.hall([(86, 49), (86, 42)], 3, 3)
    g.room(8, 8, 32, 20, 1)                           # 8 phòng nhạc
    g.hall([(18, 28), (18, 20)], 3)
    g.room(40, 4, 70, 19, 1, 2)                       # 9 boong thuyền trưởng
    g.hall([(54, 27), (54, 19)], 3, 1)
    g.hall([(32, 14), (40, 14)], 3)
    g.room(78, 6, 98, 18, 2)                          # 10 kho báu
    g.hall([(88, 27), (88, 18)], 2, 2)
    g.room(8, 68, 30, 76, 2)                          # 11 khoang vỡ
    g.hall([(16, 61), (16, 68)], 2, 2)
    g.room(76, 68, 97, 76, 3)                         # 12 khoang ngủ
    g.hall([(86, 61), (86, 68)], 3, 3)
    # kênh nước
    pit(g, g.rect(8, 33, 30, 35) & ~g.rect(17, 33, 19, 35), WATER)
    pit(g, g.rect(42, 30, 47, 38) | g.rect(58, 30, 63, 38), WATER)
    pit(g, g.rect(73, 54, 96, 56) & ~g.rect(85, 54, 87, 56), WATER)
    pit(g, g.rect(38, 52, 48, 53), WATER)
    pit(g, g.disc(20, 72, 5, 2.2, 0.1), WATER)
    g.bridge(17, 33, 19, 35, "v", "wood")
    g.bridge(85, 54, 87, 56, "v", "wood")
    g.bridge(24, 33, 26, 35, "v", "wood")
    g.bridge(76, 54, 78, 56, "v", "wood")
    g.bridge(42, 34, 47, 36, "h", "wood")
    g.bridge(58, 34, 63, 36, "h", "wood")
    g.prop("ship_boiler", 49, 32, 7, 3, big=True)
    g.prop("captain_wheel", 52, 8, 5, 2, big=True)
    g.prop("shell_organ", 15, 12, 9, 2, big=True)
    many(g, "ship_pump", (8, 31), (12, 31), (22, 31), (27, 31), fw=2)
    many(g, "pipe_stack", (38, 30), (65, 30), (38, 39), (65, 39), (7, 40), (28, 40))
    many(g, "cargo_net", (10, 53), (27, 53), (41, 57), (62, 51), (92, 59), (75, 51), (42, 69), (60, 75), fw=2)
    many(g, "hammock", (78, 70), (84, 70), (90, 70), (78, 75), (91, 75), fw=3)
    many(g, "ship_column", (44, 50), (60, 50), (44, 59), (60, 59), (78, 31), (94, 31), (78, 40), (94, 40), (44, 8), (66, 8), (44, 16), (66, 16), (11, 18), (29, 18))
    many(g, "coral_lamp", (41, 74), (63, 69), (9, 70), (29, 75), (80, 8), (96, 8), (9, 60), (95, 51))
    many(g, "barrel", (11, 59), (12, 59), (31, 51), (64, 59), (94, 51), (44, 75), (90, 8), (83, 16)), many(g, "crate", (9, 51), (30, 60), (40, 49), (74, 60), (96, 60), (62, 67), (86, 8), (94, 16))
    g.spawn(52, 73)
    g.portal(52, 75, "04-abyssal-sanctum-wilds", 2, "Ra Nghĩa Địa Tàu")
    g.portal(64, 11, "04-abyssal-sanctum", 2, "Lối tắt về Abyssal Sanctum", requiresChampion="04-abyssal-sanctum-dungeon_champion")
    g.anchor(47, 72, "Trại Cửa Thủng")
    g.anchor(87, 73, "Trại Khoang Ngủ")
    g.anchor(58, 39, "Trại Phòng Máy")
    g.puzzle("water_valves", 18, 38, 3, "Phòng bơm", "Rót nước giữa các bể cho tới đúng vạch.", g.door_v(34, 34, 3) + g.door_h(51, 44, 3))
    g.puzzle("rotating_path", 53, 37, 3, "Ống hơi phòng máy", "Xoay các khúc ống, dẫn lửa tới đủ mọi đèn.", g.door_v(70, 34, 3) + g.door_h(17, 24, 3))
    g.puzzle("echo_melody", 20, 15, 2, "Đàn vỏ ốc", "Gảy thử rồi nghe vách đáp: nốt nào đúng, nốt nào lạc chỗ.", g.door_v(36, 13, 3) + g.door_h(53, 23, 3))
    g.puzzle("push_blocks", 86, 37, 3, "Hàng chèn khoang", "Đẩy các thùng vào vạch cân tàu.", g.door_h(88, 23, 2) + g.door_h(85, 46, 3), optional=True, seal=80, crystal=100)
    for x, y, t, h in ((9, 58, 1, 0), (95, 59, 1, 0), (39, 59, 1, 0), (64, 49, 1, 0), (28, 29, 1, 0), (75, 28, 1, 0), (98, 33, 1, 0), (31, 10, 2, 0), (80, 12, 2, 1), (96, 11, 3, 1), (10, 74, 2, 1), (27, 70, 1, 1), (95, 73, 1, 0), (46, 6, 2, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(57, 70, 7)
    g.npc(83, 73, 1)
    for x, y in ((60, 72), (22, 57), (90, 34), (48, 14)):
        g.lore(x, y)
    for x, y, e in ((52, 63, 0), (24, 56, 0), (72, 56, 0), (24, 38, 0), (62, 40, 0), (82, 34, 1), (26, 16, 0), (80, 51, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "stone", "ore", "ore", "fiber", "fiber", "mushroom", "herb", "fish", "relic", "relic")
    g.champion(54, 12)
    g.step(52, 63, "Đàn quái cửa thủng")
    g.step(24, 56, "Đàn quái khoang đuôi")
    g.step(18, 40, "Câu đố: Phòng bơm")
    g.step(53, 39, "Câu đố: Ống hơi phòng máy")
    g.step(18, 24, "Cửa phòng nhạc")
    g.step(20, 17, "Câu đố: Đàn vỏ ốc")
    g.step(36, 14, "Cửa boong thuyền trưởng")
    g.step(54, 14, "Quán Quân")
    g.step(64, 12, "Lối tắt về Abyssal Sanctum")
    return g


# ---------------------------------------------------------------- V. Kho Giáp
def d5():
    g = zone("05-cinder-caldera", "Kho Giáp", "Vùng V · Hầm",
             "Nơi cất giáp của những người không trở về. Lõi lò đỏ rực ở giữa, những bộ giáp rỗng vẫn đứng gác quanh.", "dg_forge")
    # lõi lửa giữa, bốn gian quanh vành
    g.carve(g.disc(52, 40, 24, 15, 0.02), GROUND, 0)   # 2 vành lõi
    pit(g, g.disc(52, 40, 17, 9.4, 0.02), WATER)
    g.carve(g.disc(52, 40, 6, 3.6, 0.02), GROUND, 1)
    g.room(42, 66, 62, 76, 0)                          # 1 cửa kho
    g.hall([(52, 66), (52, 54)], 3)
    g.room(4, 60, 28, 75, 0)                           # 3 xưởng khuôn
    g.hall([(42, 71), (28, 71)], 3)
    g.room(76, 60, 100, 75, 0)                         # 4 kho giáp nam
    g.hall([(62, 71), (76, 71)], 3)
    g.room(4, 32, 20, 48, 3)                           # 5 phòng bễ tây
    g.hall([(20, 40), (28, 40)], 3, 3)
    g.hall([(12, 60), (12, 48)], 3)
    g.room(84, 32, 100, 48, 3)                         # 6 phòng bễ đông
    g.hall([(76, 40), (84, 40)], 3, 3)
    g.hall([(90, 60), (90, 48)], 3)
    g.room(4, 6, 28, 21, 0)                            # 7 điện giáp rỗng
    g.hall([(12, 32), (12, 21)], 3)
    g.room(76, 6, 100, 21, 0)                          # 8 lò đúc
    g.hall([(90, 32), (90, 21)], 3)
    g.room(34, 4, 70, 18, 1, 2)                        # 9 đài Quán Quân
    g.hall([(52, 26), (52, 18)], 3, 1)
    g.hall([(28, 13), (34, 13)], 3)
    g.hall([(70, 13), (76, 13)], 3)
    g.bridge(51, 43, 53, 50, "v", "basalt")
    g.bridge(51, 30, 53, 37, "v", "basalt")
    g.bridge(34, 39, 46, 41, "h", "basalt")
    g.bridge(58, 39, 70, 41, "h", "basalt")
    pit(g, g.rect(8, 64, 24, 65) | g.rect(8, 64, 9, 72), WATER)
    pit(g, g.rect(80, 9, 96, 10) | g.rect(80, 9, 81, 17) | g.rect(95, 9, 96, 17), WATER)
    g.bridge(87, 8, 89, 11, "v", "basalt")
    pit(g, g.rect(36, 6, 38, 16) | g.rect(66, 6, 68, 16), WATER)
    pit(g, g.rect(6, 35, 8, 45) | g.rect(96, 35, 98, 45), VOID)
    g.prop("core_furnace", 49, 40, 7, 2, big=True)
    g.prop("armor_colossus", 48, 7, 9, 2, big=True)
    many(g, "hollow_armor", (8, 10), (12, 10), (16, 10), (20, 10), (24, 10), (8, 17), (24, 17), (80, 64), (85, 64), (90, 64), (95, 64), (80, 73), (95, 73), (42, 10), (62, 10), (42, 15), (62, 15))
    many(g, "weapon_rack", (78, 68), (84, 68), (96, 68), (6, 14), (25, 14), fw=3)
    many(g, "mold_block", (12, 68), (17, 68), (22, 68), (12, 73), (18, 73), fw=3)
    many(g, "big_bellows", (11, 36), (11, 44), (90, 36), (90, 44), fw=4, fh=2)
    many(g, "anvil", (26, 63), (6, 73), (84, 14), (92, 14), fw=2)
    many(g, "casting_pot", (86, 19), (77, 19), fw=3, fh=2)
    many(g, "chain_column", (36, 33), (68, 33), (36, 47), (68, 47), (44, 69), (60, 69), (44, 75), (60, 75), (78, 8), (98, 8))
    many(g, "coal_heap", (26, 73), (5, 62), (99, 62), (99, 20), (5, 20), (19, 47), (85, 47), fw=2)
    g.spawn(52, 73)
    g.portal(52, 75, "05-cinder-caldera-wilds", 2, "Ra Đồng Tro")
    g.portal(62, 12, "05-cinder-caldera", 2, "Lối tắt về Cinder Caldera", requiresChampion="05-cinder-caldera-dungeon_champion")
    g.anchor(56, 71, "Trại Cửa Kho")
    g.anchor(88, 69, "Trại Kho Giáp Nam")
    g.anchor(16, 18, "Trại Điện Giáp Rỗng")
    g.puzzle("lights_out", 16, 70, 3, "Lò khuôn", "Gõ một lò thì lò bên cạnh đổi lửa. Nhóm đủ các lò.", g.door_h(11, 54, 3))
    g.puzzle("pressure_plates", 14, 40, 3, "Bễ đạp chân", "Giẫm hết mọi bệ bễ, bệ hai chấm phải giẫm hai lần.", g.door_v(24, 39, 3) + g.door_h(11, 26, 3))
    g.puzzle("wind_channels", 90, 40, 4, "Ống bễ đông", "Chọn hướng gió, thổi các hạt về đúng chỗ cùng lúc.", g.door_h(89, 26, 3) + g.door_h(89, 54, 3), needs=(2,))
    g.puzzle("balance_weights", 88, 17, 3, "Cân giáp", "Treo các mảnh giáp lên hai bên cho cân đứng yên.", g.door_h(51, 22, 3), needs=(3,))
    g.put(g.rect(30, 12, 32, 14) | g.rect(72, 12, 74, 14), GROUND, only=(GROUND,))
    g.cells(((31, 12), (31, 13), (31, 14), (73, 12), (73, 13), (73, 14)), ROCK)
    g.puzzle("rotating_path", 52, 41, 4, "Bệ lõi lửa", "Xoay các khúc rãnh, dẫn lửa lõi tới đủ mọi đèn.", (), optional=True, seal=100, crystal=140)
    for x, y, t, h in ((5, 74, 1, 0), (27, 61, 1, 0), (99, 74, 1, 0), (77, 61, 1, 0), (19, 33, 1, 0), (5, 47, 1, 1), (85, 33, 1, 0), (99, 33, 1, 1), (27, 7, 2, 0), (5, 8, 1, 0), (99, 12, 2, 0), (77, 12, 1, 1), (35, 46, 1, 0), (57, 8, 3, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(47, 70, 1)
    g.npc(91, 71, 0)
    for x, y in ((59, 73), (22, 64), (20, 13), (46, 14)):
        g.lore(x, y)
    for x, y, e in ((52, 61, 0), (20, 63, 0), (84, 71, 0), (32, 40, 0), (72, 40, 0), (16, 13, 1), (86, 12, 0), (52, 52, 0)):
        g.pack(x, y, bool(e))
    g.nodes("stone", "stone", "stone", "ore", "ore", "ore", "ore", "crystal", "crystal", "fiber", "mushroom", "relic", "relic")
    g.champion(52, 12)
    g.step(16, 72, "Câu đố: Lò khuôn")
    g.step(12, 54, "Cửa phòng bễ tây")
    g.step(14, 42, "Câu đố: Bễ đạp chân")
    g.step(32, 41, "Đàn quái vành lõi")
    g.step(90, 42, "Câu đố: Ống bễ đông")
    g.step(90, 26, "Cửa lò đúc")
    g.step(88, 19, "Câu đố: Cân giáp")
    g.step(52, 28, "Cửa đài giáp")
    g.step(52, 14, "Quán Quân")
    g.step(62, 13, "Lối tắt về Cinder Caldera")
    return g


# ---------------------------------------------------------------- VI. Nhà Ngủ Dưới Gốc
def d6():
    g = zone("06-nocturne-veil", "Nhà Ngủ Dưới Gốc", "Vùng VI · Hầm",
             "Nhà ngủ của trẻ con, đào tròn dưới gốc cây lớn. Giường nhỏ xếp hàng, tơ giăng kín gương, ai đó vẫn hát ru.", "dg_burrow")
    c = lambda x, y, a, b, v, s=1: g.carve(g.disc(x, y, a, b, 0.05, seed=s), GROUND, v)
    c(52, 69, 11, 6, 3)                                # 1 phòng treo áo
    c(52, 47, 13, 8, 1, 2)                             # 2 sảnh thảm tròn
    g.hall([(52, 64), (51, 60), (52, 54)], 3, 3, True)
    c(19, 62, 13, 8, 3, 3)                             # 3 phòng ngủ tây
    g.hall([(42, 69), (36, 67), (30, 64)], 3, 3, True)
    c(86, 62, 12, 8, 3, 4)                             # 4 phòng ngủ đông
    g.hall([(62, 69), (68, 68), (76, 64)], 3, 3, True)
    c(15, 39, 10, 7, 0, 5)                             # 5 phòng đồ chơi
    g.hall([(17, 55), (16, 50), (15, 45)], 3, 0, True)
    g.hall([(25, 40), (33, 43), (40, 46)], 3, 0, True)
    c(88, 40, 11, 7, 0, 6)                             # 6 phòng học
    g.hall([(88, 56), (88, 45)], 3)
    g.hall([(77, 42), (71, 44), (64, 46)], 3, 0, True)
    g.room(38, 22, 66, 33, 1, 3)                       # 7 phòng gương
    g.hall([(52, 40), (52, 33)], 3, 1)
    c(17, 17, 12, 8, 2, 7)                             # 8 phòng tơ
    g.hall([(28, 20), (33, 23), (39, 27)], 3, 2, True)
    g.hall([(15, 33), (15, 23)], 3, 2)
    c(87, 18, 12, 8, 2, 8)                             # 9 phòng chăn
    g.hall([(66, 28), (71, 25), (76, 21)], 3, 2, True)
    g.hall([(89, 33), (90, 29), (88, 25)], 3, 2, True)
    c(52, 10, 14, 6.4, 1, 9)                           # 10 phòng nôi lớn
    g.hall([(52, 22), (52, 15)], 3, 1)
    c(52, 10, 14, 6.4, 1, 9)
    c(17, 75, 6, 2.6, 2, 10)                           # 11 hốc giấu
    pit(g, g.disc(88, 14, 3, 1.6, 0.1), WATER)
    g.prop("moon_cradle", 49, 8, 7, 2, big=True)
    g.prop("story_tree", 49, 46, 7, 3, big=True)
    many(g, "child_bed", (11, 59), (17, 59), (23, 59), (12, 65), (18, 65), (25, 65), (79, 59), (85, 59), (91, 59), (80, 65), (86, 65), (92, 65), fw=2, fh=2)
    many(g, "silk_cocoon", (9, 15), (23, 13), (27, 18), (12, 22), (80, 13), (96, 20), (40, 24), (64, 31), (40, 10), (64, 12))
    many(g, "tall_mirror", (42, 25), (48, 25), (55, 25), (61, 25), (42, 31), (61, 31), fw=2)
    many(g, "toy_chest", (10, 36), (20, 36), (9, 42), fw=2), many(g, "rocking_horse", (14, 37), (19, 43), fw=2)
    many(g, "desk_row", (82, 38), (88, 38), (82, 43), (90, 43), fw=3)
    many(g, "blanket_pile", (80, 19), (92, 23), (83, 23), (95, 15), fw=2)
    many(g, "coat_rack", (45, 67), (58, 67)), many(g, "night_lamp", (45, 72), (59, 72), (41, 45), (63, 45), (44, 51), (60, 51), (8, 62), (30, 60), (76, 62), (97, 62), (46, 13), (59, 13))
    g.prop("giant_web", 14, 12, 4, 1, big=True)
    g.spawn(52, 71)
    g.portal(52, 73, "06-nocturne-veil-wilds", 2, "Ra Dốc Đom Đóm")
    g.portal(62, 10, "06-nocturne-veil", 2, "Lối tắt về Nocturne Veil", requiresChampion="06-nocturne-veil-dungeon_champion")
    g.anchor(47, 70, "Trại Phòng Treo Áo")
    g.anchor(88, 63, "Trại Phòng Ngủ Đông")
    g.anchor(56, 30, "Trại Phòng Gương")
    g.puzzle("echo_melody", 18, 62, 4, "Bài hát ru", "Gảy thử khúc ru, nghe vách đáp rồi sửa từng nốt.", g.door_h(15, 51, 3))
    g.puzzle("lights_out", 15, 40, 4, "Đèn ngủ", "Gõ một đèn thì đèn quanh nó đổi. Thắp sáng hết.", g.door_v(33, 42, 4) + g.door_h(51, 36, 3) + g.door_h(87, 51, 3))
    g.puzzle("push_blocks", 88, 41, 4, "Bàn học xếp chồng", "Đẩy bàn về đúng chỗ của từng bạn.", g.door_h(14, 28, 3) + g.door_v(71, 43, 4), needs=(2,))
    g.puzzle("light_beam", 50, 28, 4, "Gương phủ tơ", "Xoay gương đưa ánh trăng tới đủ các tinh thể.", g.door_h(51, 19, 3), needs=(3,))
    g.puzzle("rune_memory", 88, 20, 4, "Hoa văn chăn bông", "Nhớ dãy ô vải, rồi làm theo luật khắc trên bia.", g.door_h(16, 71, 2), optional=True, seal=100, crystal=140)
    g.hall([(16, 69), (16, 74)], 2, 2)
    for x, y, t, h in ((8, 66, 1, 0), (28, 67, 1, 0), (95, 66, 1, 0), (77, 57, 1, 0), (7, 39, 1, 0), (23, 35, 1, 0), (97, 38, 1, 0), (80, 36, 1, 1), (8, 20, 2, 0), (26, 12, 1, 1), (97, 14, 2, 0), (14, 75, 3, 1), (41, 32, 1, 0), (44, 8, 2, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(57, 70, 7)
    g.npc(84, 62, 1)
    for x, y in ((55, 66), (24, 62), (84, 41), (46, 11)):
        g.lore(x, y)
    for x, y, e in ((52, 58, 0), (28, 57, 0), (44, 50, 0), (64, 48, 0), (93, 44, 0), (18, 19, 1), (80, 23, 0), (44, 28, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "wood", "stone", "herb", "herb", "berry", "mushroom", "mushroom", "mushroom", "fiber", "fiber", "fiber", "relic")
    g.champion(52, 12)
    g.step(52, 58, "Đàn quái hành lang gốc cây")
    g.step(18, 64, "Câu đố: Bài hát ru")
    g.step(15, 42, "Câu đố: Đèn ngủ")
    g.step(44, 48, "Sảnh thảm tròn")
    g.step(88, 43, "Câu đố: Bàn học xếp chồng")
    g.step(50, 30, "Câu đố: Gương phủ tơ")
    g.step(52, 18, "Cửa phòng nôi lớn")
    g.step(52, 14, "Quán Quân")
    g.step(62, 11, "Lối tắt về Nocturne Veil")
    return g


# ---------------------------------------------------------------- VII. Tháp Chuông Băng
def d7():
    g = zone("07-aurora-zenith", "Tháp Chuông Băng", "Vùng VII · Hầm",
             "Tháp chuông treo giữa trời. Mỗi tầng giữ một tiếng ngân cũ; giữa tháp là khoảng không, sao lọt qua kẽ băng.", "dg_bell")
    # giếng trời giữa tháp, sáu gian quanh, sàn ngoài trời
    g.carve(g.disc(52, 41, 22, 14, 0.0), GROUND, 1)     # 2 vành giữa
    pit(g, g.disc(52, 41, 15, 8.6, 0.0), VOID)
    g.carve(g.disc(52, 41, 6, 3.6, 0.0), GROUND, 1)
    g.room(42, 67, 62, 76, 0, 2)                        # 1 chân tháp
    g.hall([(52, 67), (52, 54)], 3, 1)
    g.room(6, 60, 30, 75, 3)                            # 3 sàn gió
    g.hall([(42, 72), (30, 72)], 3)
    g.room(74, 60, 98, 75, 0)                           # 4 phòng chuông vỡ
    g.hall([(62, 72), (74, 72)], 3)
    g.room(5, 34, 23, 50, 0)                            # 5 phòng nước treo
    g.hall([(23, 41), (31, 41)], 3)
    g.hall([(14, 60), (14, 50)], 3)
    g.room(81, 34, 99, 50, 0)                           # 6 đài chòm sao
    g.hall([(73, 41), (81, 41)], 3)
    g.hall([(90, 60), (90, 50)], 3)
    g.room(6, 7, 30, 23, 3)                             # 7 cầu ánh sáng tây
    g.hall([(14, 34), (14, 23)], 3)
    g.room(74, 7, 98, 23, 1)                            # 8 phòng quỹ đạo
    g.hall([(90, 34), (90, 23)], 3)
    g.room(36, 4, 68, 19, 1, 3)                         # 9 đỉnh tháp
    g.hall([(52, 28), (52, 19)], 3, 1)
    pit(g, g.rect(10, 11, 26, 19) & ~g.rect(16, 11, 20, 19), VOID)
    pit(g, g.disc(86, 15, 8, 4.4, 0.0) & ~g.disc(86, 15, 4, 2.2, 0.0), VOID)
    pit(g, g.rect(8, 38, 20, 40) & ~g.rect(13, 38, 15, 40), WATER)
    pit(g, g.rect(8, 45, 20, 46) & ~g.rect(13, 45, 15, 46), WATER)
    pit(g, g.rect(10, 64, 26, 66) & ~g.rect(17, 64, 19, 66), VOID)
    pit(g, g.rect(38, 6, 40, 16) | g.rect(64, 6, 66, 16), VOID)
    for x0, y0, x1, y1, ax in ((51, 45, 53, 50, "v"), (51, 32, 53, 37, "v"), (36, 40, 46, 42, "h"), (58, 40, 68, 42, "h"), (80, 14, 82, 16, "h"), (89, 14, 94, 16, "h"), (85, 18, 87, 20, "v"), (16, 10, 20, 20, "v"),
                               (17, 63, 19, 67, "v")):
        g.bridge(x0, y0, x1, y1, ax, "light")
    g.prop("great_bell", 49, 40, 7, 2, big=True)
    g.prop("crown_bell", 48, 8, 9, 2, big=True)
    g.prop("orrery", 85, 16, 3, 2, big=True)
    many(g, "frost_column", (44, 69), (60, 69), (44, 75), (60, 75), (36, 32), (68, 32), (36, 49), (68, 49), (44, 8), (60, 8), (44, 15), (60, 15), (8, 9), (28, 9), (8, 22), (28, 22), (76, 9), (96, 9), (76, 22), (96, 22), (7, 36), (21, 36),
                         (7, 49), (21, 49), (83, 36), (97, 36), (83, 49), (97, 49))
    many(g, "broken_bell", (78, 64), (92, 64), (80, 72), (94, 73), fw=2)
    many(g, "wind_chime", (9, 62), (27, 62), (9, 73), (28, 70))
    many(g, "crystal", (40, 36), (64, 46), (12, 48), (88, 47), (28, 16), (94, 20))
    many(g, "star_plinth", (86, 38), (94, 38), (86, 46), (94, 46))
    g.spawn(52, 73)
    g.portal(52, 75, "07-aurora-zenith-wilds", 2, "Ra Dốc Tiếng Vọng")
    g.portal(58, 12, "07-aurora-zenith", 2, "Lối tắt về Aurora Zenith", requiresChampion="07-aurora-zenith-dungeon_champion")
    g.anchor(56, 71, "Trại Chân Tháp")
    g.anchor(84, 70, "Trại Phòng Chuông Vỡ")
    g.anchor(20, 21, "Trại Cầu Ánh Sáng")
    g.puzzle("water_valves", 14, 43, 4, "Nước treo", "Rót nước qua lại cho mọi bể về đúng vạch.", g.door_v(27, 40, 3) + g.door_h(13, 28, 3))
    g.puzzle("light_beam", 18, 14, 5, "Cầu ánh sáng", "Xoay gương, thắp sáng đủ các tinh thể để dựng cầu.", g.door_h(89, 54, 3) + g.door_v(77, 40, 3))
    g.puzzle("constellation", 90, 42, 4, "Đài chòm sao", "Nối các sao thành một chòm, mỗi sao đủ số vạch của nó.", g.door_h(89, 28, 3), needs=(2,))
    g.puzzle("rotating_path", 78, 15, 5, "Quỹ đạo", "Xoay các khúc quỹ đạo, dẫn lửa tới đủ mọi đèn.", g.door_h(51, 23, 3), needs=(3,))
    g.puzzle("echo_melody", 80, 67, 5, "Chuông vỡ ngân lại", "Gõ thử các mảnh chuông, nghe vách đáp rồi sửa từng nốt.", (), optional=True, seal=120, crystal=180)
    for x, y, t, h in ((7, 74, 1, 0), (29, 61, 1, 0), (97, 61, 2, 0), (75, 74, 1, 0), (22, 35, 1, 0), (6, 42, 1, 1), (98, 35, 1, 0), (82, 43, 1, 0), (7, 15, 2, 1), (29, 12, 2, 0), (97, 15, 2, 0), (86, 14, 3, 1), (52, 42, 2, 1), (46, 12, 2, 0)):
        g.chest(x, y, t, bool(h))
    g.npc(47, 71, 1)
    g.npc(88, 72, 0)
    for x, y in ((59, 73), (20, 62), (94, 43), (47, 15)):
        g.lore(x, y)
    for x, y, e in ((52, 61, 0), (20, 70, 0), (86, 71, 0), (34, 41, 0), (70, 41, 0), (12, 21, 0), (82, 21, 1), (52, 52, 0)):
        g.pack(x, y, bool(e))
    g.nodes("wood", "stone", "stone", "ore", "ore", "crystal", "crystal", "crystal", "crystal", "fiber", "herb", "relic", "relic")
    g.champion(52, 12)
    g.step(20, 70, "Đàn quái sàn gió")
    g.step(14, 45, "Câu đố: Nước treo")
    g.step(18, 16, "Câu đố: Cầu ánh sáng")
    g.step(34, 41, "Đàn quái vành giữa")
    g.step(90, 44, "Câu đố: Đài chòm sao")
    g.step(90, 28, "Cửa phòng quỹ đạo")
    g.step(78, 17, "Câu đố: Quỹ đạo")
    g.step(52, 24, "Cửa đỉnh tháp")
    g.step(52, 14, "Quán Quân")
    g.step(58, 13, "Lối tắt về Aurora Zenith")
    return g


DUNGEONS = {"01-dawn-meadow": d1, "02-everfrost-peaks": d2, "03-sunken-dunes": d3, "04-abyssal-sanctum": d4, "05-cinder-caldera": d5, "06-nocturne-veil": d6,
            "07-aurora-zenith": d7}
