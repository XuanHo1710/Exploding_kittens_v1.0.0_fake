"""Dựng một khu con: gọi bố cục, chừa chỗ, dựng vách, rải rừng và cỏ, đặt điểm mốc. Cũng giữ danh sách cổng ở 7 vùng gốc.

Ví dụ (từ gốc repo):
    python3 tools/expedition/map_zone_grid.py --preview server/tmp/agent8
"""

from __future__ import annotations

import numpy as np

from map_grid import FOREST, GROUND, ROCK, TALL, WALK, WATER  # noqa: F401
from map_layouts import SCATTER, scatter, singles, yards

# cổng ở vùng gốc: (cổng sang vùng hoang, cổng tắt từ hầm về). Mỗi mục: ô (theo lưới bố cục cũ, xem BASE), số Gác Cổng đầu tiên phải hạ.
REALM_GATES: dict[str, tuple[tuple[int, int, int], tuple[int, int, int]]] = {
    "01-dawn-meadow": ((114, 24, 2), (103, 23, 2)),
    "02-everfrost-peaks": ((98, 4, 2), (48, 8, 2)),
    "03-sunken-dunes": ((84, 3, 2), (101, 21, 2)),
    "04-abyssal-sanctum": ((98, 31, 2), (76, 47, 2)),
    "05-cinder-caldera": ((17, 3, 2), (71, 4, 2)),
    "06-nocturne-veil": ((95, 3, 2), (79, 3, 2)),
    "07-aurora-zenith": ((114, 55, 1), (115, 32, 1)),
}


# chỉnh tay vị trí cổng sau khi giãn lưới (ô mới): ((dx, dy) cổng vùng hoang, (dx, dy) cổng tắt hầm)
GATE_NUDGE: dict[str, tuple[tuple[int, int], tuple[int, int]]] = {"01-dawn-meadow": ((-2, 0), (0, 0))}


# vật phát sáng: (bán kính px, màu riêng hoặc "" = màu sáng của vùng, lệch dọc theo ô)
LIGHTS = {"great_mill": (150, "", -3), "house": (70, "", -.8), "hip_house": (70, "", -.8), "relay_post": (110, "", -1), "log_hut": (70, "", -.8), "frost_spire": (70, "#9fdcff", -1),
          "market_stall": (64, "", -1), "royal_kitchen_gate": (170, "", -2), "pearl_light": (190, "#fff0c8", -3), "great_hull": (150, "#7ef6ea", -2), "coral_lamp": (70, "#ff9ad0", -1),
          "armory_gate": (170, "", -2), "magma_tube": (90, "", -.5), "firefly_tree": (220, "#e8ff9a", -4), "stone_lantern": (58, "", -1), "root_house": (70, "", -.8), "gazebo": (60, "", -1),
          "bell_spire": (170, "", -3), "observatory": (130, "#b8a0ff", -2), "crystal_spire": (90, "", -1), "star_tree": (90, "", -2), "star_crater": (110, "", -.5), "echo_pillar": (44, "#9fe8ff", -1),
          "ice_cave_gate": (130, "#9fdcff", -1), "root_barrow": (120, "", -1),
          "glow_mushroom": (54, "#8affb0", -.5), "mother_root": (150, "#ffe08a", -2), "great_root": (110, "#d8ff9a", -1), "post_bell": (110, "", -1), "ice_mirror": (70, "#9fdcff", -1),
          "ice_shard": (36, "#9fdcff", -.4), "post_counter": (80, "", -1), "clay_oven": (72, "#ff9a3c", -.5), "royal_hourglass": (140, "", -2), "sun_throne": (150, "", -2), "sand_fall": (60, "", -1),
          "ship_boiler": (120, "#ff9a3c", -1), "captain_wheel": (110, "", -1), "shell_organ": (110, "#7ef6ea", -1), "core_furnace": (190, "#ff7a2c", -1), "armor_colossus": (130, "", -2),
          "casting_pot": (90, "#ff9a3c", -1), "mold_block": (44, "#ff9a3c", -.3), "moon_cradle": (150, "", -2), "story_tree": (130, "", -2), "night_lamp": (70, "", -1), "silk_cocoon": (36, "#c8b8ff", -1),
          "great_bell": (140, "", -2), "crown_bell": (150, "", -2), "orrery": (90, "#b8a0ff", -1), "star_plinth": (50, "#9fe8ff", -1), "crystal": (44, "", -.6), "wind_chime": (36, "", -1)}


def lights(g):
    """Đèn theo đồ vật phát sáng; hầm thêm đuốc trên mặt tường bắc của mỗi phòng."""
    spots = []
    for p in g.props:
        if p.kind in LIGHTS:
            r, c, dy = LIGHTS[p.kind]
            spots.append((round(p.x - .5, 1), round(p.y - 1 + dy, 1), c, r))
    if g.kind == "dungeon":
        wall, torches = g.mat == ROCK, []
        for y in range(2, g.h - 2):
            for x in range(2, g.w - 2):
                if g.mat[y, x] in (GROUND,) and wall[y - 2:y, x - 1:x + 2].all() and np.isin(g.mat[y, x - 1:x + 2], (GROUND,)).all() and not g.gate[y, x]:
                    if all(abs(x - a) + 1.6 * abs(y - b) > 8 for a, b in torches) and not any(abs(x - p.x) < 2 and abs(y - p.y) < 3 for p in g.props if p.opts.get("big")):
                        torches.append((x, y))
        for x, y in torches:
            g.light(x, round(y - .6, 1), "", 78)
    for x, y, c, r in spots:
        g.light(x, y, c, r, bare=True)


# đồ lặt vặt 1 ô xếp dọc chân tường của từng hầm (đặt sau cùng, không chạm điểm mốc)
CLUTTER = {"dg_root": ("crate", "barrel", "sack_pile", "sack_pile", "plank_stack", "glow_mushroom", "urn"), "dg_post": ("crate", "sack_pile", "book_pile", "barrel", "gem_cluster", "ice_shard", "plank_stack"),
           "dg_royal": ("urn", "urn", "sack_pile", "jar", "crate", "candle_stand", "urn"), "dg_hull": ("barrel", "crate", "rope_coil", "coral_lamp", "ingot_stack", "barrel", "urn"),
           "dg_forge": ("ingot_stack", "crate", "anvil", "ingot_stack", "barrel", "plank_stack", "hollow_armor"), "dg_burrow": ("book_pile", "coat_rack", "sack_pile", "candle_stand", "book_pile", "crate", "urn"),
           "dg_bell": ("gem_cluster", "wind_chime", "star_plinth", "gem_cluster", "book_pile", "ice_shard", "candle_stand")}


def clutter(g):
    """Xếp đồ vào góc và chân tường sao cho không chặn lối: ô đó phải có tường kề, vòng 8 ô đi được vẫn liền nhau."""
    import random
    rnd = random.Random("clutter:" + g.zone_id)
    ok = WALK[g.mat] & ~g.gate
    avoid = g.keep | g.gate
    for _, o in g.all_points():
        avoid[max(0, o["y"] - 2):o["y"] + 3, max(0, o["x"] - 2):o["x"] + 3] = True
    for m in g.main:
        avoid[max(0, m["y"] - 1):m["y"] + 2, max(0, m["x"] - 1):m["x"] + 2] = True
    lit = [(o["x"], o["y"]) for o in g.realm["lights"] if not o.get("bare")]
    rock = g.mat == ROCK
    lane = np.zeros_like(rock)          # hành lang: bề ngang hoặc bề dọc chỉ ≤ 5 ô
    for axis in (0, 1):
        a = rock if axis else rock.T
        out = lane if axis else lane.T
        for i in range(a.shape[0]):
            k = 0
            while k < a.shape[1]:
                if a[i, k]:
                    k += 1
                    continue
                j = k
                while j < a.shape[1] and not a[i, j]:
                    j += 1
                if j - k <= 5:
                    out[i, k:j] = True
                k = j
    near_lane = lane.copy()
    for _ in range(2):
        near_lane = near_lane | np.roll(near_lane, 1, 0) | np.roll(near_lane, -1, 0) | np.roll(near_lane, 1, 1) | np.roll(near_lane, -1, 1)
    avoid = avoid | near_lane
    kinds = CLUTTER[g.skin]
    spots = []
    for y in range(3, g.h - 3):
        for x in range(2, g.w - 2):
            if g.mat[y, x] != GROUND or avoid[y, x] or any(abs(x - a) < 1.6 and abs(y - b) < 2.4 for a, b in lit):
                continue
            wall = [bool(rock[y - 1, x]), bool(rock[y + 1, x]), bool(rock[y, x - 1]), bool(rock[y, x + 1])]
            if sum(wall) == 0 or wall[1] and not (wall[2] or wall[3]):
                continue
            ring = [bool(ok[y + b, x + a]) for a, b in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0))]
            if sum(ring[i] != ring[i - 1] for i in range(8)) != 2 or sum(ring) < 3:
                continue
            spots.append((x, y, wall))
    rnd.shuffle(spots)
    done, n = [], 0
    for x, y, wall in spots:
        corner = sum(wall) >= 2
        near = sum(1 for a, b in done if abs(x - a) <= 1 and abs(y - b) <= 1)
        wide = sum(1 for a, b in done if abs(x - a) + abs(y - b) < 7)
        if near > 1 or wide > 3 or (not corner and not near and rnd.random() > .30):
            continue
        ring = [bool(ok[y + b, x + a]) for a, b in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0))]
        if sum(ring[i] != ring[i - 1] for i in range(8)) != 2 or sum(ring) < 3:
            continue
        old = g.mat[y, x]
        before = int(g.flood().sum())
        g.mat[y, x] = ROCK
        after = int(g.flood().sum())
        g.mat[y, x] = old
        if after != before - 1:
            continue
        g.prop(kinds[(n * 3 + n // 7) % len(kinds)], x, y, 1, 1, seed=n * 5 + x)
        ok[y, x] = False
        done.append((x, y))
        n += 1
        if n >= 64:
            break


def traps(g):
    """Ba chỗ bẫy mỗi hầm (lún chân; hầm tàu và tháp chuông có thêm chỗ bị đẩy), nằm giữa phòng, không trùng điểm mốc."""
    import random
    rnd = random.Random("traps:" + g.zone_id)
    ok = WALK[g.mat] & ~g.gate
    spots = []
    for y in range(4, g.h - 8):
        for x in range(3, g.w - 10):
            if ok[y:y + 4, x:x + 7].all() and not g.keep[y:y + 4, x:x + 7].any() and (g.mat[y:y + 4, x:x + 7] == GROUND).all():
                spots.append((x, y))
    rnd.shuffle(spots)
    got = []
    for x, y in spots:
        if all(abs(x - a) + abs(y - b) > 26 for a, b in got):
            got.append((x, y))
    for i, (x, y) in enumerate(got[:3]):
        if g.skin in ("dg_hull", "dg_bell") and i == 1:
            g.hazard("push", x, y, x + 6, y + 3, 0.6 if rnd.random() < .5 else -0.6, 0.0)
        else:
            g.hazard("slow", x, y, x + 6, y + 3)


def build_zone(zone_id, fn):
    from map_vistas import ZONE_EXTRAS, zone_extras
    g = fn()
    assert g.zone_id == zone_id, (g.zone_id, zone_id)
    if zone_id in ZONE_EXTRAS:
        ZONE_EXTRAS[zone_id](g)
    g.unscale()
    if g.kind == "dungeon":
        g.heal_thin_walls()
    g.reserve()
    seed = sum(zone_id.encode())
    if g.kind == "wilds":
        g.cliffs()
        g.fix_doors()
        thr, cell, mat, tall = getattr(g, "scatter_rule", None) or SCATTER[g.theme]
        scatter(g, mat, seed + 1, cell, thr)
        scatter(g, TALL, seed + 2, 6, tall)
        for p in g.packs:
            m = g.disc(p["x"], p["y"], 4.2, 2.8, 0.3, seed=p["x"]) & (g.mat == GROUND) & (g.wobble(seed + 3, 2.5) > 0.35)
            if 0 <= p["y"] < g.h and 0 <= p["x"] < g.w:
                m[p["y"], p["x"]] = False
            g.mat[m] = TALL
        yards(g)
        singles(g, seed + 5, 0.032 if g.theme == "snow" else 0.020)
    g.settle()
    lights(g)
    if g.kind == "dungeon":
        clutter(g)
        traps(g)
    zone_extras(g)
    return g


def realm_portals(grids):
    """Hai cổng mỗi vùng gốc, khớp hai chiều với cổng 1 của vùng hoang và cổng cuối của hầm."""
    from map_grid import load_realms
    out = {}
    from map_layouts import BASE
    for mid, realm in load_realms().items():
        (ax, ay, ak), (bx, by, bk) = REALM_GATES[mid]
        sx, sy = realm["width"] / BASE[mid][0], realm["height"] / BASE[mid][1]
        ax, bx = int((ax + .5) * sx), int((bx + .5) * sx)
        ay, by = int((ay + .5) * sy), int((by + .5) * sy)
        (nax, nay), (nbx, nby) = GATE_NUDGE.get(mid, ((0, 0), (0, 0)))
        ax, ay, bx, by = ax + nax, ay + nay, bx + nbx, by + nby
        ids = realm["gatekeeperIds"]
        w, d = grids[f"{mid}-wilds"], grids[f"{mid}-dungeon"]
        back = d.portals[-1]
        out[mid] = [
            {"portalId": f"{mid}_portal_1", "x": ax, "y": ay, "to": w.zone_id, "toPortalId": w.portals[0]["portalId"], "labelVi": f"Sang {w.name}",
             "requiresGatekeepers": ids[:ak]},
            {"portalId": f"{mid}_portal_2", "x": bx, "y": by, "to": d.zone_id, "toPortalId": back["portalId"], "labelVi": f"Lối tắt xuống {d.name}",
             "requiresGatekeepers": ids[:bk], "requiresChampion": d.champ["championId"]},
        ]
    return out


__all__ = ["build_zone", "realm_portals", "np", "ROCK", "FOREST", "WATER"]
