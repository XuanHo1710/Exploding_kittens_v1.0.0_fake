"""Phần thêm của đợt 013 cho bản đồ lớn: cảnh hùng vĩ (thác, tượng cổ, tháp đổ, cầu gãy), nhánh phụ có rương, khu tinh anh,
lối tắt mở sau, bẫy (hợp đồng 4.2), biển chỉ đường và điểm ngắm cảnh (`vista`, zoom 0.8–0.9).

Viết theo ô cũ của bố cục (xem BASE trong map_layouts.py và ZONE_SIZE trong map_zone_grid.py), giống hệt bố cục gốc; lưới
tự giãn ra cỡ mới. Điểm mốc của vùng gốc (trạm, rương...) vẫn nằm trong realms.ts.

Luật bẫy: bẫy nặng (thorns, rockfall, geyser, dark, heat, ice) chỉ ở đường phụ, lối tắt, rương ẩn, khu tinh anh; đường chính
chỉ bẫy nhẹ (slow, push yếu). Không bao giờ chặn lối duy nhất: `settle_extras` bỏ bẫy nào phủ ô bắt buộc phải đi qua.

Ví dụ (kiểm và xem sơ đồ, từ gốc repo):
    python3 tools/expedition/map_grid.py --only 01-dawn-meadow --preview server/tmp/agent8
"""

from __future__ import annotations

from collections import deque

import numpy as np

from map_grid import FOREST, GROUND, ROAD, ROCK, TALL, WALK, WATER

OPEN = (GROUND, TALL)
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def trail(g, pts, width=1.8, mat=ROAD):
    """Lối mòn nhánh phụ: khoét qua rừng, đá rồi vẽ đường."""
    g.put(g.line(pts, width + .6), GROUND, only=(FOREST, ROCK, TALL))
    g.road(pts, width, mat=mat)


def glade(g, x, y, rx, ry, seed=0):
    """Khoảng trống giữa rừng (giữ chỗ, không rải cây lại)."""
    m = g.disc(x, y, rx, ry, 0.16, seed=seed)
    g.put(m, GROUND, only=(FOREST, ROCK, TALL))
    g.keep |= m


def falls(g, pts, width=1.7):
    """Dòng suối chảy qua vách: ô nước đè lên mặt vách thành thác."""
    g.put(g.line(pts, width), WATER)


# ---------------------------------------------------------------- 1. Dawn Meadow (lưới cũ 120×76)
def dawn_meadow(g):
    # thác Đồi Gió: hồ nhỏ trên đồi, suối đổ qua vách xuống hồ Suối Hoa
    g.put(g.disc(12.5, 14.6, 2.3, 1.5, 0.2, seed=4), WATER)
    falls(g, [(12.5, 15.2), (12, 18), (11.4, 21), (10.8, 24), (10.4, 27.4)], 1.7)
    g.vista(15, 23, 0.86, "vista_meadow_falls")
    # tháp đổ trên Đồi Gió, gió thổi trên lối dốc
    g.prop("broken_tower", 5, 16, 4, 2, big=True)
    g.hazard("push", 13, 4, 18, 6, dx=0.45)
    g.vista(17, 6, 0.85, "vista_meadow_hill")
    # Bọng Gai: lối mòn rậm gai từ đường lớn xuống rừng nam, khoảng trống có tượng hiệp sĩ đá, rương và đàn quái mạnh
    trail(g, [(61, 49), (61.5, 53), (59, 57.5), (56, 61.5), (54.5, 64.5)], 1.7)
    glade(g, 54.5, 68, 7.2, 4.6, seed=3)
    g.prop("colossus_statue", 52, 68, 5, 2, big=True)
    g.hazard("thorns", 59, 54, 62, 57)
    g.hazard("thorns", 55, 59, 58, 62)
    g.prop("signpost", 63, 51, 1, 1)
    g.vista(55, 64, 0.88, "vista_meadow_colossus")
    # cầu đá cổ đã sập qua sông: còn sợi dây, hạ Gác Cổng cầu đá rồi mới đu qua được (lối tắt về trại Suối Hoa)
    g.crossing("rope", (33, 40), (43, 40), "meadow_old_bridge_rope")
    g.put(g.disc(33, 40, 1.4, 1.2, 0) | g.disc(43, 40, 1.4, 1.2, 0), GROUND, only=(FOREST, WATER, TALL))
    g.road([(28, 41), (33, 40)], 1.4)
    g.road([(43, 40), (48, 41), (54, 41)], 1.4)
    g.prop("fallen_bridge", 33, 42, 10, 2, block=False, big=True)
    g.vista(46, 42, 0.86, "vista_meadow_river")
    # cây đại thụ: điểm ngắm
    g.vista(57, 42, 0.84, "vista_meadow_great_tree")
    # đá rơi trên lối dốc lên rương Bìa Rừng Bắc
    g.hazard("rockfall", 66, 14, 70, 17, period=2600)
    # đầm sương: bùn lún trên lối vòng
    g.hazard("slow", 95, 58, 99, 60)
    # đỉnh Rừng Thiêng nhìn xuống cả đồng cỏ
    g.vista(99, 19, 0.82, "vista_meadow_summit")
    # biển chỉ đường ở các ngã rẽ
    for x, y in ((57, 45), (75, 53), (92, 33), (19, 48), (27, 40)):
        g.prop("signpost", x, y, 1, 1)
    # cỏ cao đường chính: đi chậm chút
    g.hazard("slow", 69, 50, 72, 52)


# ---------------------------------------------------------------- 3. Sunken Dunes (lưới cũ 108×64)
def sunken_dunes(g):
    # sau khi giãn, vách đá dưới cổng Gác Cổng 1 hở một khe hai ô sát chân vực: lấp lại
    g.cells([(x, y) for x in range(34, 37) for y in (25, 26)], ROCK)


REALM_EXTRAS = {"01-dawn-meadow": dawn_meadow, "03-sunken-dunes": sunken_dunes}


# ---------------------------------------------------------------- khu con: phần thêm tự động (sau khi đã đặt điểm mốc)
# Bẫy theo vùng, khớp bảng Chương của agent 10: (bẫy nặng ở đường phụ, bẫy nhẹ ở đường chính)
ZONE_TRAPS = {"meadow": (("thorns", "rockfall"), ("slow", "push")), "snow": (("ice", "rockfall"), ("slow", "push")),
              "desert": (("heat", "geyser"), ("slow", "push")), "underwater": (("geyser", "dark"), ("slow", "push")),
              "volcano": (("rockfall", "heat"), ("slow", "heat")), "night": (("dark", "thorns"), ("slow", "dark")),
              "aurora": (("ice", "push"), ("slow", "push"))}
# tên trại mới (thêm vào cuối danh sách, giữ nguyên id cũ)
REST_NAMES = {
    "meadow": ["Trại Bờ Rạ", "Trại Gốc Sung", "Trại Cối Gãy", "Trại Bến Cạn", "Trại Đống Rơm"],
    "snow": ["Trại Hang Tuyết", "Trại Mỏm Băng", "Trại Lều Da", "Trại Suối Đông", "Trại Vách Gió"],
    "desert": ["Trại Bóng Cột", "Trại Giếng Cạn", "Trại Sạp Cũ", "Trại Đụn Đỏ", "Trại Vòm Đá"],
    "underwater": ["Trại Bọt Ngọc", "Trại Mạn Tàu", "Trại Rạn Hồng", "Trại Neo Gãy", "Trại Vỏ Sò"],
    "volcano": ["Trại Đá Nguội", "Trại Lò Tắt", "Trại Gờ Tro", "Trại Xe Quặng", "Trại Ống Khói"],
    "night": ["Trại Đèn Đom Đóm", "Trại Gốc Kể Chuyện", "Trại Ghế Đá", "Trại Ngõ Trăng", "Trại Rễ Ngủ"],
    "aurora": ["Trại Chuông Gió", "Trại Đảo Mây", "Trại Cột Sao", "Trại Tinh Thể", "Trại Bậc Băng"],
}
REST_GAP = 24          # ô đường chính xa nhất tới chỗ nghỉ (trạm cách nhau khoảng 40–48 bước)
REST_MAX = {"wilds": 9, "dungeon": 6}


def _path(g):
    from map_measure import bfs, links_of, trace
    ok = g.passable()
    links = links_of(g)
    at, cells = g.spot("spawn"), []
    for m in g.main:
        d = bfs(ok, at, links)
        goal = (m["x"], m["y"])
        if d[goal[1], goal[0]] < 0:
            break
        cells += trace(d, goal, links)
        at = goal
    return cells


def _taken(g, extra=()):
    pts = [(o["x"], o["y"]) for _, o in g.all_points()] + list(extra)
    return pts


def _free(g, x, y, r=1, gap=4, extra=()):
    from map_grid import FIELD, ICE, PLAZA
    if not (r + 1 <= x < g.w - r - 1 and r + 1 <= y < g.h - r - 1):
        return False
    box = g.mat[y - r:y + r + 1, x - r:x + r + 1]
    if not np.isin(box, (GROUND, TALL, ROAD, PLAZA, FIELD, ICE)).all() or g.gate[y - r - 1:y + r + 2, x - r - 1:x + r + 2].any():
        return False
    if any(hz["x0"] - 1 <= x <= hz["x1"] + 1 and hz["y0"] - 1 <= y <= hz["y1"] + 1 for hz in g.hazards):
        return False
    return all(max(abs(x - a), abs(y - b)) >= gap for a, b in _taken(g, extra))


def zone_rests(g):
    """Thêm trại dọc đường chính tới khi không ô nào cách chỗ nghỉ quá REST_GAP bước.
    Mỗi lượt: lấy các ô đường chính xa chỗ nghỉ nhất, tìm chỗ trống 3×3 gần đó (tối đa 12 ô) mà chưa sát trại cũ."""
    from map_grid import PAD
    from map_measure import bfs, links_of
    cells = list(dict.fromkeys(_path(g)))
    names = list(REST_NAMES[g.theme])
    ok = g.passable()
    links = links_of(g)
    while len(g.realm["restAnchors"]) < REST_MAX[g.kind] and names:
        rests = [(a["x"], a["y"]) for a in g.realm["restAnchors"]] + [g.spot("spawn")]
        d = bfs(ok, rests, links)
        far = sorted((c for c in cells if d[c[1], c[0]] > REST_GAP), key=lambda c: -d[c[1], c[0]])
        best = None
        for fx, fy in far[::3]:
            for rad in range(0, 13):
                ring = [(fx + a, fy + b) for a in range(-rad, rad + 1) for b in range(-rad, rad + 1) if max(abs(a), abs(b)) == rad]
                ring = [c for c in ring if 0 <= c[0] < g.w and 0 <= c[1] < g.h and d[c[1], c[0]] > REST_GAP * .6 and _free(g, *c, r=1, gap=4)]
                if ring:
                    best = min(ring, key=lambda c: (c[0] - fx) ** 2 + (c[1] - fy) ** 2)
                    break
            if best:
                break
        if not best:
            break
        x, y = best
        g.realm["restAnchors"].append({"anchorId": f"{g.zone_id}_anchor_{len(g.realm['restAnchors']) + 1}", "nameVi": names.pop(0), "x": x, "y": y,
                                       "requiresGatekeepers": []})
        g.mat[y, x] = PAD
        g.keep[y - 2:y + 3, x - 2:x + 3] = True


def zone_signs(g):
    """Biển chỉ đường cạnh mỗi mốc đường chính (ô trống sát lối, không bịt lối)."""
    from map_grid import PLAZA
    cells = set(_path(g))
    done = []
    for m in g.main:
        best = None
        for rad in range(2, 5):
            for a in range(-rad, rad + 1):
                for b in range(-rad, rad + 1):
                    x, y = m["x"] + a, m["y"] + b
                    if max(abs(a), abs(b)) != rad or (x, y) in cells or not (2 <= x < g.w - 2 and 2 <= y < g.h - 2):
                        continue
                    if g.mat[y, x] not in (GROUND, TALL) or g.keep[y, x] or g.gate[y, x]:
                        continue
                    if not any((x + p, y + q) in cells for p, q in SIDES + ((1, 1), (-1, 1), (1, -1), (-1, -1))):
                        continue
                    if not np.isin(g.mat[y - 1:y + 2, x - 1:x + 2], (GROUND, TALL, ROAD, PLAZA)).all():
                        continue
                    if any(max(abs(x - p), abs(y - q)) < 3 for p, q in _taken(g, done)):
                        continue
                    best = (x, y)
                    break
                if best:
                    break
            if best:
                break
        if best:
            before = int(g.flood().sum())
            old = g.mat[best[1], best[0]]
            g.mat[best[1], best[0]] = ROCK
            ok = int(g.flood().sum()) == before - 1
            g.mat[best[1], best[0]] = old
            if ok:
                g.prop("signpost", best[0], best[1], 1, 1, seed=best[0] * 7 + best[1])
                done.append(best)
    g.signs = [{"x": x, "y": y} for x, y in done]


def zone_vistas(g, want=4):
    """Điểm ngắm cảnh: trước công trình lớn (vùng hoang) hoặc giữa sảnh rộng (hầm), cách nhau xa."""
    ok = g.flood() & WALK[g.mat] & ~g.gate
    cand = []
    for p in g.props:
        if p.opts.get("big"):
            x, y = int(p.x), int(p.y) + 3
            cand.append((x, y, p.kind))
    if g.kind == "dungeon":
        for x0, y0, x1, y1, _ in g.rooms:
            if (x1 - x0) * (y1 - y0) >= 160:
                cand.append(((x0 + x1) // 2, (y0 + y1) // 2 + 2, "hall"))
    out = list(g.vistas)
    for x, y, kind in sorted(cand, key=lambda c: -abs(hash(c[2])) % 7):
        if len(out) >= want:
            break
        spot = None
        for rad in range(0, 7):
            ring = [(x + a, y + b) for a in range(-rad, rad + 1) for b in range(-rad, rad + 1) if max(abs(a), abs(b)) == rad]
            ring = [c for c in ring if 0 <= c[0] < g.w and 0 <= c[1] < g.h and ok[c[1], c[0]]]
            if ring:
                spot = ring[0]
                break
        if spot and all(abs(spot[0] - v["x"]) + abs(spot[1] - v["y"]) > 30 for v in out):
            out.append({"name": f"vista_{g.zone_id[3:]}_{kind}", "x": spot[0], "y": spot[1], "zoom": 0.84 if g.kind == "wilds" else 0.88})
    g.vistas[:] = out


def geysers(g, x, y, w, h, rnd):
    """Mạch phun nhỏ 2×2 (agent 9: cỡ 1×1 tới 2×2), ba miệng xen kẽ nhịp 0 / 800 / 1600 ms trong khung w×h."""
    period = 3400 + rnd.randrange(0, 3) * 200
    spots = [(x, y), (x + w - 2, y + h - 2), (x + (w - 2) // 2, y)] if w >= 5 else [(x, y), (x + w - 2, y + h - 2)]
    for i, (a, b) in enumerate(spots):
        g.hazard("geyser", a, b, a + 1, b + 1, period=period, offset=i * 800)


def zone_traps(g, side=5, main=2):
    """Bẫy theo vùng: bẫy nặng ở khu xa đường chính (ưu tiên gần rương, đàn tinh anh), bẫy nhẹ ở chỗ rộng trên đường chính."""
    from map_grid import PLAZA
    from map_measure import bfs, links_of
    import random
    rnd = random.Random("traps013:" + g.zone_id)
    heavy, light = ZONE_TRAPS[g.theme]
    cells = _path(g)
    ok = g.flood() & WALK[g.mat] & ~g.gate
    dmain = bfs(ok, cells, links_of(g))
    marks = [(o["x"], o["y"]) for _, o in g.all_points()]
    lure = [(c["x"], c["y"]) for c in g.realm["chests"]] + [(p["x"], p["y"]) for p in g.packs if p.get("elite")]
    floor = np.isin(g.mat, (GROUND, TALL, ROAD, PLAZA))
    placed = [(h["x0"], h["y0"]) for h in g.hazards]

    def fits(x0, y0, w, h):
        if x0 < 2 or y0 < 3 or x0 + w >= g.w - 2 or y0 + h >= g.h - 2:
            return False
        box = ok[y0:y0 + h, x0:x0 + w] & floor[y0:y0 + h, x0:x0 + w]
        if box.mean() < .75 or g.gate[y0 - 1:y0 + h + 1, x0 - 1:x0 + w + 1].any():
            return False
        return not any(x0 - 2 <= a < x0 + w + 2 and y0 - 2 <= b < y0 + h + 2 for a, b in marks)

    spots = [(x, y) for y in range(3, g.h - 6, 2) for x in range(2, g.w - 7, 2)]
    rnd.shuffle(spots)
    got = 0
    for want_side, count, kinds in ((True, side, heavy), (False, main, light)):
        got = 0
        scored = []
        for x, y in spots:
            w, h = (6, 4) if want_side else (5, 3)
            if not fits(x, y, w, h):
                continue
            dm = dmain[y + h // 2, x + w // 2]
            if want_side and dm < 5:
                continue
            if not want_side and dm != 0:
                continue
            near = min((abs(x + w / 2 - a) + abs(y + h / 2 - b) for a, b in lure), default=99)
            scored.append(((near if want_side else rnd.random() * 10), x, y, w, h))
        scored.sort()
        for _, x, y, w, h in scored:
            if got >= count:
                break
            if any(abs(x - a) + abs(y - b) < 22 for a, b in placed):
                continue
            kind = kinds[got % len(kinds)]
            if kind == "push":
                dx, dy = rnd.choice(((0.5, 0), (-0.5, 0), (0, 0.4), (0, -0.4))) if want_side else rnd.choice(((0.3, 0), (-0.3, 0)))
                g.hazard("push", x, y, x + w - 1, y + h - 1, dx=dx, dy=dy)
            elif kind == "geyser":
                geysers(g, x, y, w, h, rnd)
            elif kind == "rockfall":
                g.hazard(kind, x, y, x + w - 1, y + h - 1, period=2400 + rnd.randrange(0, 4) * 200, offset=rnd.randrange(0, 8) * 150)
            else:
                g.hazard(kind, x, y, x + w - 1, y + h - 1)
            placed.append((x, y))
            got += 1


# câu đố mới của agent 9 (notes-puzzles.md): kind, mức, tên, gợi ý. Đặt thêm vào cuối, là câu phụ (không khoá cửa nào), có thưởng.
NEW_PUZZLES = {
    "01-dawn-meadow-dungeon": ("crystal_switch", 1, "Cột Pha Lê Rêu", "Giẫm cầu thì cột đổi màu."),
    "02-everfrost-peaks-dungeon": ("crystal_switch", 2, "Hành Lang Băng Tinh", "Nhìn ô trước cửa trước."),
    "03-sunken-dunes-wilds": ("statue_gaze", 2, "Tượng Canh Lăng", "Các tượng bị xích vào nhau."),
    "04-abyssal-sanctum-dungeon": ("rune_cube", 3, "Khối Ấn Đáy Biển", "Rune phải nằm dưới đáy."),
    "05-cinder-caldera-dungeon": ("crystal_switch", 3, "Cột Đá Nham", "Đếm số lần giẫm cầu."),
    "06-nocturne-veil-wilds": ("statue_gaze", 3, "Tượng Nhìn Trăng", "Xích vàng cùng chiều, xích xanh ngược chiều."),
    "07-aurora-zenith-dungeon": ("rune_cube", 5, "Khối Ấn Cực Quang", "Lăn bốn lần một hướng thì rune về chỗ cũ."),
}
# thưởng theo mức khi khu chưa có câu phụ cùng mức (dấu ấn, tinh thể)
PUZZLE_REWARD = {1: (40, 50), 2: (60, 70), 3: (80, 100), 4: (100, 140), 5: (120, 180)}


def zone_new_puzzle(g):
    """Đặt câu đố mới vào bãi trống cạnh đường chính (crystal_switch cần sàn trống 10×8 quanh bia, loại khác 5×5)."""
    from map_grid import FIELD, ICE, PLAZA
    from map_measure import bfs, links_of
    if g.zone_id not in NEW_PUZZLES:
        return
    kind, level, title, hint = NEW_PUZZLES[g.zone_id]
    ok = g.flood() & WALK[g.mat] & ~g.gate
    floor = ok & np.isin(g.mat, (GROUND, TALL, ROAD, PLAZA, FIELD, ICE))
    dmain = bfs(ok, list(dict.fromkeys(_path(g))), links_of(g))
    hw, hh = (5, 4) if kind == "crystal_switch" else (2, 2)
    marks = [(o["x"], o["y"]) for _, o in g.all_points()]
    best = None
    for y in range(hh + 3, g.h - hh - 3):
        for x in range(hw + 2, g.w - hw - 2):
            dm = dmain[y, x]
            if dm < 2 or dm > 14 or not floor[y - hh:y + hh + 1, x - hw:x + hw + 1].all():
                continue
            if any(max(abs(x - a), abs(y - b)) < 5 for a, b in marks):
                continue
            score = (abs(dm - 5), -min(abs(x - p["x"]) + abs(y - p["y"]) for p in g.puzzles))
            if best is None or score < best[0]:
                best = (score, x, y)
    if not best:
        print(f"   ~ {g.zone_id}: không có chỗ cho câu đố {kind}")
        return
    _, x, y = best
    same = [p for p in g.puzzles if p.get("optional") and p["level"] == level and p.get("rewardSeal")]
    seal, crystal = (same[0]["rewardSeal"], same[0]["rewardCrystal"]) if same else PUZZLE_REWARD[level]
    sx, sy, g.sx, g.sy = g.sx, g.sy, 1.0, 1.0   # toạ độ đã là ô mới
    g.puzzle(kind, x, y, level, title, hint, optional=True, seal=seal, crystal=crystal)
    g.sx, g.sy = sx, sy
    if g.kind == "wilds":
        m = (np.hypot(g.XI - x, g.YI - y) <= 2.3) & np.isin(g.mat, (GROUND, TALL))
        g.mat[m] = PLAZA
    g.keep[y - 2:y + 3, x - 2:x + 3] = True


def zone_extras(g):
    """Sau `settle`: câu đố mới, bẫy, trại dọc đường, biển chỉ đường, điểm ngắm. Gọi `_requirements` lại cho trại, câu đố mới."""
    zone_new_puzzle(g)
    zone_traps(g, side=5 if g.kind == "wilds" else 3, main=2 if g.kind == "wilds" else 1)
    zone_rests(g)
    zone_signs(g)
    zone_vistas(g, 5 if g.kind == "wilds" else 3)
    g._requirements()
    settle_extras(g, g.flood() & WALK[g.mat])


# bố cục thêm tay cho từng khu (ô cũ, gọi trước khi giãn lưới)
ZONE_EXTRAS: dict = {}


# ---------------------------------------------------------------- vùng gốc 2–7: phần thêm tự động
REALM_REST_NAMES = {
    "snow": ["Trại Lều Băng", "Trại Hang Gió", "Trại Mỏm Tuyết", "Trại Suối Nóng", "Trại Chân Sông Băng", "Trại Cột Đá Lạnh"],
    "desert": ["Trại Giếng Đá", "Trại Bóng Tháp", "Trại Đụn Cát Đỏ", "Trại Cột Vỡ", "Trại Lạc Đà", "Trại Cửa Mộ"],
    "underwater": ["Trại Bong Bóng", "Trại Rạn San Hô", "Trại Vỏ Ốc Lớn", "Trại Tàu Đắm", "Trại Cột Ngọc", "Trại Rong Biếc"],
    "volcano": ["Trại Đá Nguội", "Trại Mỏ Than", "Trại Gờ Tro", "Trại Cầu Đá Đen", "Trại Lò Tắt", "Trại Suối Khoáng"],
    "night": ["Trại Đom Đóm", "Trại Gốc Trăng", "Trại Ghế Đá Cũ", "Trại Chuông Đêm", "Trại Cầu Sương", "Trại Đèn Lồng"],
    "aurora": ["Trại Chuông Gió", "Trại Bậc Mây", "Trại Cột Sao", "Trại Tinh Thể", "Trại Đỉnh Lạnh", "Trại Cực Quang"],
}
REALM_REST_GAP = 26


def realm_marks(g):
    R = g.realm
    out = [(R["spawn"]["x"], R["spawn"]["y"]), (R["bossAltar"]["x"], R["bossAltar"]["y"])]
    for k in ("restAnchors", "chests", "npcSlots", "loreSpots", "resourceNodes"):
        out += [(o["x"], o["y"]) for o in R.get(k, ())]
    out += [(gk["x"], gk["y"]) for gk in R.get("gk", {}).values()]
    out += [tuple(w) for w in R.get("wild", ())]
    for c in g.crossings:
        out += [tuple(c["from"]), tuple(c["to"])]
    return out


def realm_path(g):
    from map_measure import realm_walk
    total, cells, _ = realm_walk(g)
    return list(dict.fromkeys(cells))


def place_traps(g, cells, ok, marks, lure, heavy, light, side, main, seed):
    """Bẫy nặng ở chỗ cách đường chính ≥ 5 bước (gần rương, đàn quái), bẫy nhẹ ngay trên đường chính, cách nhau ≥ 22 ô."""
    from map_grid import FIELD, ICE, PLAZA
    from map_measure import bfs, links_of
    import random
    rnd = random.Random(seed)
    dmain = bfs(ok, cells, links_of(g))
    floor = np.isin(g.mat, (GROUND, TALL, ROAD, PLAZA, FIELD, ICE))
    gate = getattr(g, "gate", np.zeros_like(ok))
    placed = [(h["x0"], h["y0"]) for h in g.hazards]

    def fits(x0, y0, w, h):
        if x0 < 2 or y0 < 3 or x0 + w >= g.w - 2 or y0 + h >= g.h - 2:
            return False
        box = ok[y0:y0 + h, x0:x0 + w] & floor[y0:y0 + h, x0:x0 + w]
        if box.mean() < .75 or gate[y0 - 1:y0 + h + 1, x0 - 1:x0 + w + 1].any():
            return False
        return not any(x0 - 2 <= a < x0 + w + 2 and y0 - 2 <= b < y0 + h + 2 for a, b in marks)

    spots = [(x, y) for y in range(3, g.h - 6, 2) for x in range(2, g.w - 7, 2)]
    rnd.shuffle(spots)
    for want_side, count, kinds in ((True, side, heavy), (False, main, light)):
        got, scored = 0, []
        w, h = (6, 4) if want_side else (5, 3)
        for x, y in spots:
            if not fits(x, y, w, h):
                continue
            dm = dmain[y + h // 2, x + w // 2]
            if (want_side and dm < 5) or (not want_side and dm != 0):
                continue
            near = min((abs(x + w / 2 - a) + abs(y + h / 2 - b) for a, b in lure), default=99)
            scored.append(((near if want_side else rnd.random() * 10), x, y))
        scored.sort()
        for _, x, y in scored:
            if got >= count:
                break
            if any(abs(x - a) + abs(y - b) < 22 for a, b in placed):
                continue
            kind = kinds[got % len(kinds)]
            if kind == "push":
                dx, dy = rnd.choice(((0.5, 0), (-0.5, 0), (0, 0.4), (0, -0.4))) if want_side else rnd.choice(((0.3, 0), (-0.3, 0)))
                g.hazard("push", x, y, x + w - 1, y + h - 1, dx=dx, dy=dy)
            elif kind == "geyser":
                geysers(g, x, y, w, h, rnd)
            elif kind == "rockfall":
                g.hazard(kind, x, y, x + w - 1, y + h - 1, period=2400 + rnd.randrange(0, 4) * 200, offset=rnd.randrange(0, 8) * 150)
            else:
                g.hazard(kind, x, y, x + w - 1, y + h - 1)
            placed.append((x, y))
            got += 1


def place_vistas(g, ok, want, zoom, prefix, extra=()):
    """Điểm ngắm: trước công trình lớn và chỗ cao (bậc 2+), cách nhau > 30 ô."""
    cand = list(extra)
    for p in g.props:
        if p.opts.get("big"):
            cand.append((int(p.x), int(p.y) + 2, p.kind))
    lv = getattr(g, "lvl", None)
    if lv is not None and lv.max() >= 2:
        ys, xs = np.nonzero((lv >= 2) & ok)
        if len(xs):
            i = len(xs) // 2
            cand.append((int(xs[i]), int(ys[i]), "height"))
    out = list(g.vistas)
    seen = set()
    for x, y, kind in cand:
        if len(out) >= want:
            break
        spot = None
        for rad in range(0, 7):
            ring = [(x + a, y + b) for a in range(-rad, rad + 1) for b in range(-rad, rad + 1) if max(abs(a), abs(b)) == rad]
            ring = [c for c in ring if 0 <= c[0] < g.w and 0 <= c[1] < g.h and ok[c[1], c[0]]]
            if ring:
                spot = ring[0]
                break
        name = f"vista_{prefix}_{kind}"
        while name in seen:
            name += "_2"
        if spot and all(abs(spot[0] - v["x"]) + abs(spot[1] - v["y"]) > 30 for v in out):
            seen.add(name)
            out.append({"name": name, "x": spot[0], "y": spot[1], "zoom": zoom})
    g.vistas[:] = out


def place_signs(g, cells, at, marks):
    """Biển chỉ đường sát đường chính, gần các điểm `at` (trạm, Gác Cổng, ngã rẽ); không bịt lối."""
    from map_grid import PLAZA
    cset = set(cells)
    done = []
    for mx, my in at:
        best = None
        for rad in range(2, 5):
            ring = [(mx + a, my + b) for a in range(-rad, rad + 1) for b in range(-rad, rad + 1) if max(abs(a), abs(b)) == rad]
            for x, y in ring:
                if (x, y) in cset or not (2 <= x < g.w - 2 and 2 <= y < g.h - 2):
                    continue
                if g.mat[y, x] not in (GROUND, TALL) or g.keep[y, x]:
                    continue
                if not any((x + p, y + q) in cset for p in (-1, 0, 1) for q in (-1, 0, 1)):
                    continue
                if not np.isin(g.mat[y - 1:y + 2, x - 1:x + 2], (GROUND, TALL, ROAD, PLAZA)).all():
                    continue
                if any(max(abs(x - p), abs(y - q)) < 3 for p, q in list(marks) + done):
                    continue
                best = (x, y)
                break
            if best:
                break
        if best:
            g.prop("signpost", best[0], best[1], 1, 1, seed=best[0] * 7 + best[1])
            done.append(best)
    g.signs = [{"x": x, "y": y} for x, y in done]


# công trình khổng lồ cho vùng 2–7 (đặt tự động ở bãi trống cạnh đường chính)
REALM_LANDMARKS = {"snow": [("colossus_statue", 5, 2), ("broken_tower", 4, 2)], "desert": [("broken_tower", 4, 2), ("colossus_statue", 5, 2)],
                   "underwater": [("colossus_statue", 5, 2), ("broken_tower", 4, 2)], "volcano": [("broken_tower", 4, 2), ("colossus_statue", 5, 2)],
                   "night": [("colossus_statue", 5, 2), ("broken_tower", 4, 2)], "aurora": [("summit_gate", 6, 2), ("colossus_statue", 5, 2)]}


def place_landmark(g, cells, ok, marks, kind, fw, fh, taken):
    """Tìm bãi trống đủ rộng (chân + 3 ô quanh, 5 ô phía trên cho hình) cách đường chính 3–14 bước; đặt và kiểm không bịt lối."""
    from map_measure import bfs, links_of
    dmain = bfs(ok, cells, links_of(g))
    from map_grid import FIELD, ICE, PLAZA
    floor = np.isin(g.mat, (GROUND, TALL, FIELD, ICE) + ((PLAZA,) if g.realm["theme"] == "aurora" else ()))
    best = None
    for ty in range(fh + 4, g.h - 4):
        for tx in range(3, g.w - fw - 3):
            y0, y1, x0, x1 = ty - fh - 2, ty + 2, tx - 2, tx + fw + 2
            if not floor[y0:y1 + 1, x0:x1].all() or not ok[ty - fh + 1:ty + 1, tx:tx + fw].all():
                continue
            dm = dmain[ty + 2, tx + fw // 2]
            if not 2 <= dm <= 16:
                continue
            cx, cy = tx + fw / 2, ty
            if any(abs(cx - a) < fw / 2 + 4 and abs(cy - b) < 6 for a, b in marks):
                continue
            if any(abs(cx - a) + abs(cy - b) < 40 for a, b in taken):
                continue
            score = abs(dm - 6)
            if best is None or score < best[0]:
                best = (score, tx, ty)
    if not best:
        return None
    _, tx, ty = best
    before = int(g.flood(frozenset(g.realm["gk"])).sum())
    old = g.mat[ty - fh + 1:ty + 1, tx:tx + fw].copy()
    g.mat[ty - fh + 1:ty + 1, tx:tx + fw] = ROCK
    if int(g.flood(frozenset(g.realm["gk"])).sum()) != before - fw * fh:
        g.mat[ty - fh + 1:ty + 1, tx:tx + fw] = old
        return None
    g.mat[ty - fh + 1:ty + 1, tx:tx + fw] = old
    g.prop(kind, tx, ty, fw, fh, big=True, seed=tx + ty)
    return (tx + fw / 2, ty)


def realm_auto(g):
    """Vùng gốc chưa có phần thêm tay: bẫy theo vùng, điểm ngắm, biển chỉ đường."""
    ok = g.passable(frozenset(g.realm["gk"]))
    cells = realm_path(g)
    marks = realm_marks(g)
    heavy, light = ZONE_TRAPS[g.realm["theme"]]
    lure = [(c["x"], c["y"]) for c in g.realm["chests"]] + [tuple(w) for w in g.realm.get("wild", ())]
    place_traps(g, cells, ok, marks, lure, heavy, light, 5, 2, "realm013:" + g.map_id)
    taken = []
    for kind, fw, fh in REALM_LANDMARKS[g.realm["theme"]]:
        at = place_landmark(g, cells, ok, marks + [(h["x0"], h["y0"]) for h in g.hazards], kind, fw, fh, taken)
        if at:
            taken.append(at)
    ok = g.passable(frozenset(g.realm["gk"]))
    place_vistas(g, ok, 5, 0.85, g.map_id[3:])
    gks = [(gk["x"], gk["y"]) for gk in g.realm["gk"].values()]
    rests = [(a["x"], a["y"]) for a in g.realm["restAnchors"]]
    place_signs(g, cells, gks + rests, marks)


def suggest_rests(g):
    """Gợi ý trại mới dọc đường chính vùng gốc: trả [(x, y, số Gác Cổng phải hạ)]."""
    from map_grid import FIELD, ICE, PLAZA
    from map_measure import bfs, links_of
    R = g.realm
    ids = R["gatekeeperIds"]
    links = links_of(g)
    cells = realm_path(g)
    ok_all = g.passable(frozenset(ids))
    stage_ok = [g.passable(frozenset(ids[:k])) for k in range(len(ids) + 1)]
    spawn = (R["spawn"]["x"], R["spawn"]["y"])
    reach = [bfs(o, spawn, links) >= 0 for o in stage_ok]
    marks = realm_marks(g)
    rests = [(a["x"], a["y"]) for a in R["restAnchors"]] + [spawn]
    out = []
    for _ in range(6):
        d = bfs(ok_all, rests, links)
        far = sorted((c for c in cells if d[c[1], c[0]] > REALM_REST_GAP), key=lambda c: -d[c[1], c[0]])
        best = None
        for fx, fy in far[::3]:
            for rad in range(0, 10):
                for a in range(-rad, rad + 1):
                    for b in range(-rad, rad + 1):
                        x, y = fx + a, fy + b
                        if max(abs(a), abs(b)) != rad or not (3 <= x < g.w - 3 and 3 <= y < g.h - 3):
                            continue
                        if d[y, x] <= REALM_REST_GAP * .6:
                            continue
                        if not np.isin(g.mat[y - 1:y + 2, x - 1:x + 2], (GROUND, TALL, ROAD, PLAZA, FIELD, ICE)).all():
                            continue
                        if any(max(abs(x - p), abs(y - q)) < 5 for p, q in marks + rests):
                            continue
                        gks = [gk for gk in R["gk"].values() if abs(gk["x"] - x) + abs(gk["y"] - y) < 10]
                        if gks or any(hz["x0"] - 1 <= x <= hz["x1"] + 1 and hz["y0"] - 1 <= y <= hz["y1"] + 1 for hz in g.hazards):
                            continue
                        stage = next((k for k in range(len(ids) + 1) if reach[k][y, x]), None)
                        if stage is None:
                            continue
                        best = (x, y, stage)
                        break
                    if best:
                        break
                if best:
                    break
            if best:
                break
        if not best:
            break
        out.append(best)
        rests.append(best[:2])
    return out


# ---------------------------------------------------------------- dọn sau cùng
def settle_extras(g, ok_full):
    """Dời điểm ngắm vào ô đi được gần nhất; bỏ bẫy đè điểm mốc hoặc quá ít ô đi được."""
    h, w = g.h, g.w
    for v in g.vistas:
        x, y = v["x"], v["y"]
        best = None
        for d in range(0, 8):
            ring = [(x + a, y + b) for a in range(-d, d + 1) for b in range(-d, d + 1) if max(abs(a), abs(b)) == d]
            ring = [(a, b) for a, b in ring if 0 <= a < w and 0 <= b < h and ok_full[b, a]]
            if ring:
                best = min(ring, key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2)
                break
        if best:
            v["x"], v["y"] = best
    marks = []
    R = g.realm
    for k in ("spawn", "bossAltar", "exitPortal", "backPortal"):
        if k in R:
            marks.append((R[k]["x"], R[k]["y"]))
    for k in ("restAnchors", "chests", "npcSlots", "loreSpots"):
        marks += [(o["x"], o["y"]) for o in R.get(k, ())]
    for gk in R.get("gk", {}).values():
        marks.append((gk["x"], gk["y"]))
    marks += [(p["x"], p["y"]) for p in getattr(g, "portals", ())]
    marks += [(p["x"], p["y"]) for p in getattr(g, "puzzles", ())]
    keep = []
    for hz in g.hazards:
        x0, y0, x1, y1 = hz["x0"], hz["y0"], hz["x1"], hz["y1"]
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w - 1, x1), min(h - 1, y1)
        if x1 < x0 or y1 < y0:
            continue
        hz.update(x0=x0, y0=y0, x1=x1, y1=y1)
        cells = ok_full[y0:y1 + 1, x0:x1 + 1]
        if cells.mean() < 0.4:
            continue
        if any(x0 <= a <= x1 and y0 <= b <= y1 for a, b in marks):
            continue
        keep.append(hz)
    g.hazards[:] = keep


def walk_dist(ok, start, links=None):
    h, w = ok.shape
    d = np.full((h, w), -1, np.int32)
    q = deque([start])
    d[start[1], start[0]] = 0
    while q:
        x, y = q.popleft()
        nxt = [(x + a, y + b) for a, b in SIDES]
        if links and (x, y) in links:
            nxt.append(links[(x, y)])
        for a, b in nxt:
            if 0 <= a < w and 0 <= b < h and ok[b, a] and d[b, a] < 0:
                d[b, a] = d[y, x] + 1
                q.append((a, b))
    return d


__all__ = ["REALM_EXTRAS", "settle_extras", "trail", "glade", "falls", "WALK"]
