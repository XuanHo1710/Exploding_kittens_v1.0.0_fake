"""Nhánh phụ, lối tắt và công trình lớn làm tay cho vùng gốc 2–7 (đợt 013, lượt hai).

Khác `map_vistas.py` (viết theo ô cũ), file này viết theo **ô mới** của bản đồ đã giãn, chạy sau `unscale()`:
  - `HAND[mapId](g)`: chạy ngay sau khi giãn lưới, trước khi dựng vách: mở lối mòn, khoảng trống, đặt công trình, bẫy, điểm ngắm;
  - `LINKS[mapId](g)`: chạy sau khi dựng vách: thang, dây. Hai đầu tự dò theo đường thẳng tới ô đi được sát vách hoặc sát nước.

Rương mới nằm trong realms.ts (id thêm vào cuối). Đầu trên của lối tắt nối sang đoạn đường chính sau là một ô rào của Gác Cổng
tương ứng (cũng trong realms.ts), nên chỉ dùng được sau khi hạ Gác Cổng đó: đi lần đầu không ngắn hơn, quay lại thì đỡ xa.

Xem sơ đồ (từ gốc repo):
    python3 tools/expedition/map_grid.py --only 02-everfrost-peaks --preview server/tmp/agent8
"""

from __future__ import annotations

from map_grid import FOREST, GROUND, ROAD, ROCK, TALL, WALK, WATER
from map_vistas import glade, trail


def branch(g, pts, at, rx, ry, seed=0, width=2.0, sign=None, level=None):
    """Nhánh phụ: lối mòn `pts` từ đường lớn tới khoảng trống tâm `at`, bán kính rx×ry; biển chỉ đường ở đầu nhánh.
    `level`: khoét nhánh vào khối đất cao (hay lấp chỗ trũng) cho cùng tầng với đường lớn."""
    if level is not None:
        g.lvl[g.disc(at[0], at[1], rx, ry, 0.16, seed=seed) | g.line(pts, width + 1.4)] = level
    glade(g, at[0], at[1], rx, ry, seed=seed)
    trail(g, pts, width)
    if sign:
        g.prop("signpost", sign[0], sign[1], 1, 1, seed=sign[0] * 7 + sign[1])


def link(g, kind, a, b, name):
    """Thang/dây giữa a và b (cùng cột hoặc cùng hàng). Đầu a dời về ô đi được cuối cùng trước dải chặn, đầu b về ô đi được
    đầu tiên sau dải chặn. In ra toạ độ thật để ghi vào realms.ts nếu cần gắn rào Gác Cổng."""
    (ax, ay), (bx, by) = a, b
    assert ax == bx or ay == by, (name, a, b)
    step = (0 if ax == bx else (1 if bx > ax else -1), 0 if ay == by else (1 if by > ay else -1))
    cells = []
    x, y = ax, ay
    while (x, y) != (bx, by):
        cells.append((x, y))
        x, y = x + step[0], y + step[1]
    cells.append((bx, by))
    ok = [bool(WALK[g.mat[cy, cx]]) and not g.ring[cy, cx] for cx, cy in cells]
    i0 = ok.index(True)                                   # bỏ qua ô chặn ở đầu a (nếu a đặt hơi lệch)
    j0 = len(ok) - 1 - ok[::-1].index(True)               # bỏ qua ô chặn ở đầu b
    first_block = next(i for i in range(i0, j0 + 1) if not ok[i])
    last_block = max(i for i in range(i0, j0 + 1) if not ok[i])
    start, end = cells[first_block - 1], cells[last_block + 1]
    g.crossing(kind, start, end, name)
    print(f"   ~ {name}: {start} -> {end}")
    return start, end


# ---------------------------------------------------------------- 2. Everfrost Peaks (148×92)
def everfrost(g):
    # Cổng Hang Băng Cổ: nhánh tây từ lối dọc, cổng hang băng khổng lồ, rương, băng trơn trên lối
    branch(g, [(29, 63), (24, 62.5), (19, 61.5), (15, 61)], (12, 59), 8.5, 6.5, seed=21, sign=(31, 61))
    g.prop("ice_cave_gate", 5, 57, 9, 4, big=True, seed=4)
    g.hazard("ice", 18, 59, 22, 63)
    g.vista(16, 64, 0.86, "vista_everfrost_ice_gate")
    # Hang Băng Bắc: nhánh bắc từ đường đỉnh, hang băng, rương ẩn, đá rơi trên lối
    branch(g, [(104, 16), (104.5, 12), (104, 8)], (103, 6.5), 6.5, 3.6, seed=22, sign=(106, 17))
    g.prop("ice_cave", 99, 5, 3, 1, seed=2)
    g.hazard("rockfall", 102, 9, 106, 12, period=2600)
    g.vista(108, 7, 0.85, "vista_everfrost_north_cave")


def everfrost_links(g):
    # thang bên thác băng: từ bờ hồ lên đường đỉnh; đầu trên là ô rào của Gác Cổng 2
    link(g, "ladder", (92, 21), (92, 31), "snow_frozenfall_ladder")


# ---------------------------------------------------------------- 3. Sunken Dunes (152×92)
def sunken_dunes(g):
    # Nghĩa Địa Khổng Lồ: nhánh bắc từ đường ốc đảo, bộ xương khổng lồ, rương, hơi nóng trên lối
    branch(g, [(28, 31), (27.5, 25), (26.5, 18), (25, 13)], (24, 10.5), 8.5, 5.2, seed=31, sign=(30, 30))
    g.prop("titan_bones", 18, 9, 6, 1, big=True, seed=3)
    g.hazard("heat", 25, 19, 29, 23)
    g.vista(31, 13, 0.85, "vista_dunes_titan_bones")
    # Thác Cát Đáy Hẻm: nhánh nam từ đáy hẻm, đầu tượng vùi cát, thác cát đổ từ vách, rương ẩn, mạch phun trên lối
    branch(g, [(78, 68), (77.5, 72), (76.5, 76), (75, 79)], (74, 81), 7.5, 4.2, seed=32, sign=(80, 69), level=0)
    g.prop("colossus_head", 68, 81, 6, 3, big=True, seed=6)
    g.prop("sand_fall", 79, 84, 2, 1, seed=2)
    g.falls_extra = [("sandfall", 79, 82, 2, 3)]
    for i, (x, y) in enumerate(((75, 73), (78, 75))):
        g.hazard("geyser", x, y, x + 1, y + 1, period=3400, offset=i * 800)
    g.vista(79, 78, 0.86, "vista_dunes_sandfall")


def sunken_dunes_links(g):
    # chỗ bám qua sống đá giữa hẻm: nối hai đoạn đường chính; đầu đông là ô rào của Gác Cổng 2
    link(g, "grip", (75, 45), (90, 45), "desert_ridge_grip")


# ---------------------------------------------------------------- 4. Abyssal Sanctum (148×92)
def abyssal(g):
    # Bãi Xương Cá Voi: nhánh đông nam đảo đầu, bộ xương cá voi, rương, vùng tối trên lối
    branch(g, [(22, 72), (25.5, 76), (28.5, 79.5), (31, 82)], (33, 83), 7, 3.8, seed=41, sign=(20, 73))
    g.prop("whale_bones", 28, 84, 7, 1, big=True, seed=2)
    g.hazard("dark", 24, 75, 28, 78)
    g.vista(31, 80, 0.86, "vista_abyss_whale_bones")
    # Xác Tàu Khổng Lồ: lối rẽ từ đường vòng phía bắc xuống thân tàu đắm nằm nghiêng, rương ẩn sau thân tàu, mạch phun
    branch(g, [(98, 15), (98.5, 18), (99, 20)], (100, 22.5), 10, 4, seed=42, sign=(96, 13))
    g.prop("great_hull", 91, 25, 13, 5, big=True, seed=3)
    for i, (x, y) in enumerate(((103, 19), (106, 21))):
        g.hazard("geyser", x, y, x + 1, y + 1, period=3400, offset=i * 800)
    g.vista(88, 19, 0.84, "vista_abyss_great_hull")


def abyssal_links(g):
    # dây qua eo nước từ vòng san hô về đảo đầu; đầu phía vòng san hô là ô rào của Gác Cổng 1
    link(g, "rope", (66, 64), (36, 64), "abyss_strait_rope")


# ---------------------------------------------------------------- 5. Cinder Caldera (148×92)
def cinder(g):
    # Đền Bazan: nhánh bắc từ đường dưới, cổng bazan giữa hai tượng dung nham và hai ống khói, rương, đá rơi trên lối
    branch(g, [(46, 80), (46.5, 77.5), (48, 75.5)], (49, 74.5), 7.5, 3.2, seed=51, sign=(44, 78))
    g.prop("basalt_gate", 47, 73, 5, 1, block=False, big=True, seed=2)
    for x in (44, 54):
        g.prop("lava_statue", x, 73, 1, 1, seed=x)
    g.prop("forge_chimney", 41, 74, 2, 2, seed=5)
    g.prop("forge_chimney", 56, 74, 2, 2, seed=6)
    g.hazard("rockfall", 44, 76, 49, 79, period=2400)
    g.vista(52, 77, 0.86, "vista_cinder_basalt_shrine")
    # ---- Dải nam: Hồ Dung Nham chia đường thành hai lối.
    #   lối gần: Cầu Đá Hắc Diện thẳng qua hồ (hơi nóng + đá văng); lối xa: men bờ nam, an toàn.
    #   Hai lối gặp nhau ở hai đầu hồ, nên đi vòng hồ là quay về Trại Lò Tắt (đầu tây).
    g.put(g.disc(77, 81, 15.5, 4.6, 0.10, seed=53), WATER)
    g.put(g.disc(81, 74, 4, 4.2, 0.12, seed=54), WATER)              # eo hồ nối sông: bờ bắc không đi xuyên được
    shore = g.rect(60, 85, 94, 88)
    g.lvl[shore] = 0
    g.put(shore, GROUND, only=(ROCK,))                                # khoét bờ đá cho lối vòng nam
    g.road([(52, 81), (58, 81), (62, 81)], 2.4)
    g.road([(92, 81), (97, 81), (104, 81)], 2.4)
    g.road([(57, 82), (61, 86), (67, 87.4), (77, 87.2), (87, 87.4), (93, 86), (97, 82)], 2.0)
    g.bridge(60, 80, 94, 82, "h", "basalt")
    g.hazard("heat", 68, 80, 75, 82)
    g.hazard("rockfall", 81, 80, 87, 82, period=2200)
    g.prop("smoke_column", 80, 74, 2, 1, block=False, seed=11)
    g.vista(63, 76, 0.84, "vista_cinder_lava_lake")
    # ---- Dải giữa: Núi Lửa Mẹ chắn giữa, chia đường thành hai lối.
    #   lối gần: chân núi phía nam (đá rơi từ sườn, hơi nóng); lối xa: lối mỏ phía bắc, an toàn, có rương ẩn.
    #   Hai lối gặp nhau ở Trại Gờ Tro (tây) và Trại Cầu Đá Đen (đông): đi vòng núi là quay về trạm.
    mid = (g.yy >= 38) & (g.yy <= 60) & (g.xx >= 42) & (g.xx <= 84)
    g.lvl[mid & (g.lvl == 2)] = 1                                     # bỏ khối đá cũ, thay bằng núi lửa
    g.put(mid & (g.mat == ROCK) & (g.yy >= 42), GROUND)
    cone = g.disc(61, 50, 13, 5, 0.06, seed=55)
    g.lvl[cone] = 2
    g.put(cone, ROCK)
    g.put(g.disc(61, 49.8, 7.5, 2.4, 0.08, seed=56), WATER)          # miệng núi: hồ dung nham
    g.road([(80, 53), (76.5, 46.5), (71, 42.5), (60, 42), (50, 42.2), (45.5, 45.5), (44, 50), (43, 53)], 2.2)
    g.road([(81, 53), (77, 58.6), (68, 59), (56, 59), (47, 58.4), (43, 54)], 2.4)
    g.hazard("rockfall", 52, 58, 58, 60, period=2400)
    g.hazard("heat", 64, 58, 70, 60)
    for x, y, sd in ((53, 47, 21), (69, 47, 22), (61, 54, 23)):
        g.prop("smoke_column", x, y, 2, 1, block=False, seed=sd)
    g.prop("mine_crane", 51, 40, 4, 2, big=True, seed=4)
    g.prop("ore_cart", 63, 40, 2, 1, seed=2)
    g.prop("ore_cart", 47, 44, 2, 1, seed=5)
    g.vista(73, 44, 0.84, "vista_cinder_mother_volcano")


def cinder_links(g):
    # xích qua sông dung nham phía tây: từ dải giữa về đường dưới gần trại đầu; đầu dải giữa là ô rào của Gác Cổng 2
    link(g, "rope", (24, 54), (24, 76), "volcano_chain_west")


# ---------------------------------------------------------------- 6. Nocturne Veil (148×92)
def nocturne(g):
    # Tháp Đồng Hồ Cổ: nhánh tây từ phố dưới, tháp đồng hồ dưới vầng trăng treo, rương, vùng tối trên lối
    branch(g, [(19, 69), (16, 68), (13, 66.5)], (10, 63), 7, 5, seed=61, sign=(21, 70))
    g.prop("clock_tower", 7, 61, 3, 3, big=True, seed=3)
    g.prop("hanging_moon", 9, 65, 5, 2, block=False, big=True, seed=2)
    g.hazard("dark", 13, 66, 17, 69)
    g.vista(14, 59, 0.85, "vista_nocturne_clock_tower")
    # Sảnh Đêm Cổ: nhánh đông bắc từ lối rừng, sảnh đá lớn giữa rừng, rương ẩn, bụi gai trên lối
    branch(g, [(119, 18), (124, 16.5), (129, 14), (133, 12.5)], (136, 10), 8.5, 5, seed=62, sign=(121, 20))
    g.prop("night_hall", 132, 9, 7, 4, big=True, seed=4)
    g.hazard("thorns", 123, 14, 127, 18)
    g.vista(128, 9, 0.84, "vista_nocturne_night_hall")


def nocturne_links(g):
    # chỗ bám qua tường thành phía đông: từ rừng về phố dưới; đầu phía rừng là ô rào của Gác Cổng 2
    link(g, "grip", (117, 78), (98, 78), "night_wall_grip")


# ---------------------------------------------------------------- 7. Aurora Zenith (180×100)
def aurora(g):
    # Mỏm Thác Trời: nhánh nam từ đường giữa đảo xanh xuống mỏm đá cạnh thác, đàn gió, rương, gió giật trên lối;
    # từ mỏm có dây thả xuống đảo phế tích (lối tắt, xem aurora_links)
    branch(g, [(72, 49), (73, 51.5), (75.5, 54)], (76.5, 55), 4.5, 2.8, seed=71, sign=(70, 50))
    g.prop("wind_harp", 72, 54, 3, 2, seed=3)
    g.hazard("push", 72, 51, 75, 53, dx=0.5)
    g.vista(79, 57, 0.85, "vista_aurora_sky_falls")
    # Hố Sao Rơi: nhánh đông nam trên đảo băng, hố thiên thạch giữa rừng pha lê băng, rương ẩn, băng trơn trên lối
    # (lối rẽ phía trên trạm nghỉ 3, xuyên rừng pha lê, để bẫy không nằm trên lối vào trạm)
    branch(g, [(156, 51), (159.5, 52.5), (163, 54)], (166, 56.5), 6.5, 4, seed=72, sign=(157, 49))
    g.prop("star_crater", 162, 58, 8, 4, big=True, seed=5)
    g.hazard("ice", 158, 51, 161, 54)
    g.vista(163, 61, 0.84, "vista_aurora_star_crater")


def aurora_links(g):
    # dây thả từ mỏm thác xuống đảo phế tích, nối đoạn đường giữa (gần Gác Cổng 1) với đường nam về trại đầu;
    # đầu trên là ô rào của Gác Cổng 1
    link(g, "rope", (78, 52), (78, 80), "aurora_falls_rope")


HAND = {"07-aurora-zenith": aurora, "02-everfrost-peaks": everfrost, "03-sunken-dunes": sunken_dunes, "04-abyssal-sanctum": abyssal, "05-cinder-caldera": cinder,
        "06-nocturne-veil": nocturne}
LINKS = {"07-aurora-zenith": aurora_links, "02-everfrost-peaks": everfrost_links, "03-sunken-dunes": sunken_dunes_links, "04-abyssal-sanctum": abyssal_links,
         "05-cinder-caldera": cinder_links, "06-nocturne-veil": nocturne_links}

__all__ = ["HAND", "LINKS", "branch", "link"]
