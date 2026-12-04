"""Lưới ô của 14 khu con (7 vùng hoang, 7 hầm): đặt điểm mốc, cửa câu đố, kiểm đường đi theo thứ tự mở khoá, xuất dữ liệu TypeScript.

Bố cục nằm ở `map_zone_wilds.py` và `map_zone_dungeons.py`. Nguồn toạ độ là hai file đó; `shared/src/expedition/zones-data-*.ts` do lệnh
dưới sinh ra, không sửa tay.

Ví dụ (từ gốc repo):
    python3 tools/expedition/map_zone_grid.py --only 01-dawn-meadow-wilds --preview server/tmp/agent8
    python3 tools/expedition/map_zone_grid.py --export
"""

from __future__ import annotations

import argparse
import json
import random
from collections import deque
from pathlib import Path

import numpy as np

import map_grid
from map_grid import (ALTAR, BRIDGE, BUNDLE, FIELD, FLAT, FOREST, GID, GROUND, ICE, PAD, PLAZA, ROAD, ROCK, ROOT, SOLID, STAIRS, TALL, TILE,
                      VOID, WALK, WATER, Grid, load_realms)

SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))
OPEN_MATS = (GROUND, TALL, ROAD, PLAZA, FIELD, ICE)


# Cỡ mới của khu con (ô). Bố cục trong map_zone_wilds/dungeons viết theo lưới cũ (144×96, 104×80) rồi tự giãn ra cỡ này.
ZONE_SIZE = {"wilds": (200, 136), "dungeon": (144, 112)}


class ZoneGrid(Grid):
    """Grid không đọc realms.ts: điểm mốc khai báo ngay trong bố cục, đánh số theo thứ tự khai báo.

    (w, h) truyền vào là lưới bố cục (ô cũ); lưới thật lấy từ ZONE_SIZE. Mọi toạ độ khai báo tới lúc `unscale()` tính theo ô cũ."""

    def __init__(self, zone_id: str, w: int, h: int, name: str, subtitle: str, ambient: str, skin: str = ""):
        self.map_id = self.zone_id = zone_id
        self.realm_id, _, self.kind = zone_id.rpartition("-")
        base = load_realms()[self.realm_id]
        self.base = base
        self.theme = base["theme"]
        self.skin = skin or self.theme
        lw, lh = w, h
        w, h = ZONE_SIZE[self.kind]
        self.w, self.h = w, h
        self.name, self.subtitle, self.ambient = name, subtitle, ambient
        self.realm = {"mapId": zone_id, "order": base["order"], "theme": self.theme, "width": w, "height": h, "gatekeeperIds": [], "gk": {}, "wild": [],
                      "spawn": {"x": 1, "y": 1}, "bossAltar": {"x": -60, "y": -60, "bossId": base["bossAltar"]["bossId"]}, "restAnchors": [], "chests": [],
                      "npcSlots": [], "loreSpots": [], "resourceNodes": [], "lights": []}
        self.mat = np.zeros((h, w), np.uint8)
        self.lvl = np.zeros((h, w), np.int8)
        self.var = np.zeros((h, w), np.uint8)
        self.isle = np.zeros((h, w), np.uint8)
        self.bare = np.zeros((h, w), bool)
        self.low = np.zeros((h, w), bool)
        self.gate = np.zeros((h, w), bool)
        self.keep = np.zeros((h, w), bool)
        self.ring = np.zeros((h, w), bool)
        self.roads, self.spans, self.props, self.crossings = [], [], [], []
        self.rng = random.Random("layout:" + zone_id)
        self.yy, self.xx = np.mgrid[0:h, 0:w].astype(float)
        self.portals: list[dict] = []
        self.packs: list[dict] = []
        self.puzzles: list[dict] = []
        self.champ: dict | None = None
        self.main: list[dict] = []
        self.hazards: list[dict] = []
        self.rooms: list[tuple] = []   # phòng chữ nhật (x0, y0, x1, y1, kiểu sàn)
        self.wallmarks: list[dict] = []   # đồ treo trên mặt tường hầm
        self.node_plan: list[str] = []
        self.moved: list[str] = []
        self.vistas: list[dict] = []
        self.signs: list[dict] = []
        self.ow, self.oh, self.sx, self.sy = w, h, 1.0, 1.0
        self.YI, self.XI = np.mgrid[0:h, 0:w]
        if self.kind == "dungeon":
            self.mat[:] = ROCK
        self.layout_units(lw, lh)

    def _p(self, x, y):
        return (self.px(x), self.py(y)) if self.scaled else (x, y)

    # ---- khai báo điểm mốc
    def spawn(self, x, y):
        x, y = self._p(x, y)
        self.realm["spawn"] = {"x": x, "y": y}

    def portal(self, x, y, to, to_n, label, **req):
        n = len(self.portals) + 1
        x, y = self._p(x, y)
        self.portals.append({"portalId": f"{self.zone_id}_portal_{n}", "x": x, "y": y, "to": to, "toPortalId": f"{to}_portal_{to_n}", "labelVi": label, **req})

    def anchor(self, x, y, name):  # type: ignore[override]
        n = len(self.realm["restAnchors"]) + 1
        x, y = self._p(x, y)
        self.realm["restAnchors"].append({"anchorId": f"{self.zone_id}_anchor_{n}", "nameVi": name, "x": x, "y": y, "requiresGatekeepers": []})

    def chest(self, x, y, tier=1, hidden=False):  # type: ignore[override]
        n = len(self.realm["chests"]) + 1
        x, y = self._p(x, y)
        o = self.base["order"]
        c = {"chestId": f"{self.zone_id}_chest_{n}", "x": x, "y": y, "astralSealReward": (40, 60, 100)[tier - 1], "expCrystalReward": (40, 60, 90)[tier - 1] + o * (6, 9, 14)[tier - 1],
             "requiresGatekeepers": []}
        if hidden:
            c["hidden"] = True
        self.realm["chests"].append(c)

    def npc(self, x, y, facing=0):
        x, y = self._p(x, y)
        self.realm["npcSlots"].append({"slotId": f"{self.zone_id}_npc_{len(self.realm['npcSlots']) + 1}", "x": x, "y": y, "facing": facing})

    def lore(self, x, y):
        x, y = self._p(x, y)
        self.realm["loreSpots"].append({"loreId": f"{self.zone_id}_lore_{len(self.realm['loreSpots']) + 1}", "x": x, "y": y})

    def node(self, kind, x, y):
        x, y = self._p(x, y)
        self.realm["resourceNodes"].append({"nodeId": "", "kind": kind, "x": x, "y": y})

    def nodes(self, *kinds):
        """Điểm khai thác tự rải vào chỗ trống hợp loại."""
        self.node_plan += kinds

    def pack(self, x, y, elite=False):
        x, y = self._p(x, y)
        self.packs.append({"x": x, "y": y, **({"elite": True} if elite else {})})
        self.realm["wild"].append([x, y])

    def light(self, x, y, color="", radius=64, bare=False):
        """bare = chỉ toả sáng (đồ vật đã vẽ sẵn); không có = game vẽ thêm một giá đuốc."""
        if self.scaled:
            x, y = round(float(self.fx(x)), 1), round(float(self.fy(y)), 1)
        self.realm["lights"].append({"x": x, "y": y, "color": color or self.glow(), "radius": radius, **({"bare": True} if bare else {})})

    def glow(self):
        return {"meadow": "#ffd28a", "snow": "#a8dcff", "desert": "#ffdc90", "underwater": "#7ef6ea", "volcano": "#ff9a3c", "night": "#ffe0a0", "aurora": "#8affd8"}[self.theme]

    def puzzle(self, kind, x, y, level, title, hint, doors=(), optional=False, needs=(), seal=0, crystal=0):
        """doors = các ô khoá mở khi giải xong; needs = số thứ tự câu phải giải trước."""
        n = len(self.puzzles) + 1
        x, y = self._p(x, y)
        pid = f"{self.zone_id}_puzzle_{n}"
        p = {"puzzleId": pid, "zoneId": self.zone_id, "kind": kind, "x": x, "y": y, "level": level, "titleVi": title, "hintVi": hint,
             "seed": sum((i + 1) * b for i, b in enumerate(pid.encode())) % 99991, "opensTiles": [list(d) for d in doors]}
        if needs:
            p["requiresPuzzles"] = [f"{self.zone_id}_puzzle_{k}" for k in needs]
        if seal:
            p["rewardSeal"] = seal
        if crystal:
            p["rewardCrystal"] = crystal
        if optional:
            p["optional"] = True
        self.puzzles.append(p)

    def champion(self, x, y):
        x, y = self._p(x, y)
        self.champ = {"championId": f"{self.zone_id}_champion", "x": x, "y": y}

    def step(self, x, y, label):
        x, y = self._p(x, y)
        self.main.append({"x": x, "y": y, "labelVi": label})

    # hazard(), vista() thừa hưởng từ Grid

    # ---- khối dựng hầm
    def carve(self, mask, mat=GROUND, var=None):
        m = mask & (self.XI >= 1) & (self.XI <= self.w - 2) & (self.YI >= 3) & (self.YI <= self.h - 2)
        self.mat[m] = mat
        if var is not None:
            self.var[m] = var

    def room(self, x0, y0, x1, y1, var=0, cut=0):
        """Phòng chữ nhật; cut = vát bốn góc."""
        m = self.rect(x0, y0, x1, y1)
        if cut:
            d = np.minimum(self.xx - x0, x1 - self.xx) + np.minimum(self.yy - y0, y1 - self.yy)
            m &= d >= cut
        self.carve(m, GROUND, var)
        if self.scaled:
            (x0, x1), (y0, y1) = self.span_x(x0, x1), self.span_y(y0, y1)
        self.rooms.append((x0, y0, x1, y1, var))

    def hall(self, pts, width=3, var=0, smooth=False):
        if smooth:
            m = self.line(pts, width)
        else:
            m = np.zeros((self.h, self.w), bool)
            k = (width - 1) // 2
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                x0, x1, y0, y1 = min(ax, bx), max(ax, bx), min(ay, by), max(ay, by)
                m |= self.rect(x0 - k, y0 - k, x1 + width - 1 - k, y1 + width - 1 - k)
        new = m & (self.mat == ROCK)
        self.carve(new, GROUND, var)

    def door_h(self, x, y, w=3):
        """Cửa chắn lối đi dọc: hàng ô ngang (x..x+w-1, y)."""
        if self.scaled:
            a, b = self.span_x(x, x + w - 1)
            return [(i, self.py(y)) for i in range(a, b + 1)]
        return [(x + i, y) for i in range(w)]

    def door_v(self, x, y, h=3):
        """Cửa chắn lối đi ngang: cột ô dọc."""
        if self.scaled:
            a, b = self.span_y(y, y + h - 1)
            return [(self.px(x), j) for j in range(a, b + 1)]
        return [(x, y + i) for i in range(h)]

    def wallmark(self, kind, x, y, w=1):
        if self.scaled:
            x, y = int(round((x + w / 2) * self.sx - w / 2)), self.py(y)
        self.wallmarks.append({"kind": kind, "x": x, "y": y, "w": w})

    # ---- hoàn thiện
    def all_points(self):
        R = self.realm
        out = [("spawn", R["spawn"])]
        out += [(p["portalId"], p) for p in self.portals]
        for k, i in (("restAnchors", "anchorId"), ("chests", "chestId"), ("npcSlots", "slotId"), ("loreSpots", "loreId"), ("resourceNodes", "nodeId")):
            out += [(o[i], o) for o in R[k]]
        out += [(p["puzzleId"], p) for p in self.puzzles]
        if self.champ:
            out.append((self.champ["championId"], self.champ))
        out += [(f"{self.zone_id}_pack_{i + 1}", p) for i, p in enumerate(self.packs)]
        return out

    def near_mark(self, x, y, d):
        return any(max(abs(x - o["x"]), abs(y - o["y"])) < d for _, o in self.all_points())

    def reserve(self):
        """Dọn chỗ quanh điểm mốc, đánh dấu ô cửa câu đố."""
        def clear(x, y, r, mat=None):
            m = (np.hypot(self.xx - x, self.yy - y) <= r) & np.isin(self.mat, (GROUND, TALL, FOREST, ROCK, FIELD, ROAD, PLAZA, ICE))
            if mat is None:
                self.mat[m & np.isin(self.mat, (FOREST, ROCK))] = GROUND
            else:
                self.mat[m] = mat
            self.keep |= np.hypot(self.xx - x, self.yy - y) <= r

        dungeon = self.kind == "dungeon"
        floor = None if dungeon else PLAZA if self.theme in ("night", "aurora", "underwater") else ROAD
        R = self.realm

        def around(x, y, r, mat=None):
            if dungeon:   # hầm: không đục tường, chỉ giữ chỗ
                self.keep |= np.hypot(self.xx - x, self.yy - y) <= r
            else:
                clear(x, y, r, mat)

        for p in self.portals:
            around(p["x"], p["y"], 2.4, floor)
        around(R["spawn"]["x"], R["spawn"]["y"], 1.6, floor)
        for a in R["restAnchors"]:
            around(a["x"], a["y"], 2.3, floor)
            self.mat[a["y"], a["x"]] = PAD
        for c in R["chests"]:
            around(c["x"], c["y"], 1.1 if c.get("hidden") else 1.5)
        for p in self.puzzles:
            around(p["x"], p["y"], 2.3, None if dungeon else PLAZA)
            for x, y in p["opensTiles"]:
                if not WALK[self.mat[y, x]] or self.mat[y, x] == TALL:
                    self.mat[y, x] = GROUND if dungeon else ROAD
                self.gate[y, x] = True
                self.keep[y, x] = True
        if self.champ:
            around(self.champ["x"], self.champ["y"], 4.0)
        for p in self.packs:
            around(p["x"], p["y"], 2.0)
        for k in ("npcSlots", "loreSpots"):
            for o in R[k]:
                around(o["x"], o["y"], 1.2)
        for o in R["resourceNodes"]:
            if o["kind"] != "fish":
                around(o["x"], o["y"], 1.1)

    def passable(self, opened=None):  # type: ignore[override]
        """Mọi cửa coi như đã mở."""
        return WALK[self.mat].copy()

    def open_with(self, solved):
        ok = WALK[self.mat].copy()
        ok[self.gate] = False
        for p in self.puzzles:
            if p["puzzleId"] in solved:
                for x, y in p["opensTiles"]:
                    ok[y, x] = True
        return ok

    def flood_ok(self, ok, start=None):
        sx, sy = start or self.spot("spawn")
        seen = np.zeros_like(ok)
        links = {}
        for c in self.crossings:
            links[tuple(c["from"])] = tuple(c["to"])
            links[tuple(c["to"])] = tuple(c["from"])
        q = deque()
        if ok[sy, sx]:
            q.append((sx, sy))
            seen[sy, sx] = True
        while q:
            x, y = q.popleft()
            nxt = [(x + a, y + b) for a, b in SIDES]
            if (x, y) in links:
                nxt.append(links[(x, y)])
            for a, b in nxt:
                if 0 <= a < self.w and 0 <= b < self.h and ok[b, a] and not seen[b, a]:
                    seen[b, a] = True
                    q.append((a, b))
        return seen

    def flood(self, opened=frozenset(), use_crossings=True):  # type: ignore[override]
        return self.flood_ok(self.passable())

    def solve(self, ban=None):
        """Giải mọi câu đố tới được (trừ `ban`), trả (ô tới được, câu đã giải)."""
        solved: set[str] = set()
        while True:
            seen = self.flood_ok(self.open_with(solved))
            new = {p["puzzleId"] for p in self.puzzles if p["puzzleId"] != ban and p["puzzleId"] not in solved and self.beside(seen, p["x"], p["y"])
                   and set(p.get("requiresPuzzles", ())) <= solved}
            if not new:
                return seen, solved
            solved |= new

    @staticmethod
    def beside(seen, x, y):
        return bool(seen[y, x])

    def fill_unreachable(self):
        seen, _ = self.solve()
        lost = WALK[self.mat] & ~seen & ~self.gate
        if lost.any():
            self.mat[lost] = ROCK if self.kind == "dungeon" or self.theme in ("desert", "volcano", "underwater") else FOREST
        return int(lost.sum())

    def settle(self):
        """Đẩy điểm mốc lệch sang ô trống gần nhất, lấp chỗ kẹt, rải điểm khai thác, rồi tính câu đố phải giải trước từng thứ."""
        seen = self.flood()
        ok = WALK[self.mat] & seen & ~self.gate
        free = ok & np.isin(self.mat, OPEN_MATS)
        taken: list[tuple[int, int]] = []
        big = {"portal": 3, "anchor": 4, "puzzle": 4, "champion": 5, "pack": 3, "chest": 2, "npc": 2, "lore": 2, "spawn": 1}

        def room_at(x, y, r=1):
            if x - r < 0 or y - r < 0 or x + r >= self.w or y + r >= self.h:
                return False
            return bool(ok[y - r:y + r + 1, x - r:x + r + 1].all())

        for name, o in self.all_points():
            kind = name.replace(self.zone_id + "_", "").split("_")[0]
            if kind not in big:
                continue
            x, y = o["x"], o["y"]
            gap = big[kind]
            need = 1 if kind in ("anchor", "puzzle", "portal", "champion") else 0
            best = None
            for d in range(0, 9):
                ring = [(x + a, y + b) for a in range(-d, d + 1) for b in range(-d, d + 1) if max(abs(a), abs(b)) == d]
                ring.sort(key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2)
                for a, b in ring:
                    if not (0 <= a < self.w and 0 <= b < self.h) or not ok[b, a]:
                        continue
                    if kind != "anchor" and not free[b, a]:
                        continue
                    if kind == "pack" and self.mat[b, a] not in (GROUND, TALL, ROAD, PLAZA, ICE, FIELD):
                        continue
                    if need and not room_at(a, b, need):
                        continue
                    if any(max(abs(a - p), abs(b - q)) < (gap if kind != "spawn" else 1) for p, q in taken):
                        continue
                    best = (a, b)
                    break
                if best:
                    break
            if best is None:
                self.moved.append(f"{name} ({x},{y}) KHÔNG có chỗ")
                best = (x, y)
            elif best != (x, y):
                if kind == "anchor":
                    self.mat[y, x] = GROUND if self.mat[y, x] == PAD else self.mat[y, x]
                    self.mat[best[1], best[0]] = PAD
                if max(abs(best[0] - x), abs(best[1] - y)) > 1:
                    self.moved.append(f"{name} ({x},{y}) -> {best}")
            o["x"], o["y"] = best
            taken.append(best)
        self.realm["wild"] = [[p["x"], p["y"]] for p in self.packs]
        self.lost = self.fill_unreachable()
        self._scatter_nodes(WALK[self.mat] & ~self.gate, taken)
        full = self.flood()
        for m in self.main:   # mốc đường chính đứng đúng ô đi được
            near = sorted((abs(a) + abs(b), m["x"] + a, m["y"] + b) for a in range(-4, 5) for b in range(-4, 5)
                          if 0 <= m["x"] + a < self.w and 0 <= m["y"] + b < self.h and full[m["y"] + b, m["x"] + a])
            if near:
                m["x"], m["y"] = near[0][1], near[0][2]
        self._requirements()

    def _scatter_nodes(self, ok, taken):
        R = self.realm
        rnd = random.Random("nodes:" + self.zone_id)
        blocked = ~WALK[self.mat]
        spots = [(x, y) for y in range(2, self.h - 2) for x in range(2, self.w - 2)]
        rnd.shuffle(spots)
        for o in R["resourceNodes"]:
            taken.append((o["x"], o["y"]))
        placed = [(o["x"], o["y"]) for o in R["resourceNodes"]]
        per: dict[str, list] = {}

        def edge(x, y):
            return blocked[y - 1:y + 2, x - 1:x + 2].sum()

        for kind in self.node_plan:
            best, score = None, -1e9
            tries = 0
            for x, y in spots:
                if kind == "fish":
                    if self.mat[y, x] != WATER or not any(ok[y + b, x + a] for a, b in SIDES):
                        continue
                else:
                    if not ok[y, x] or self.mat[y, x] not in (GROUND, TALL, FIELD, ICE) or self.keep[y, x]:
                        continue
                    e = edge(x, y)
                    if e > 4 or sum(ok[y + b, x + a] for a, b in SIDES) < 2:
                        continue
                if any(max(abs(x - a), abs(y - b)) < 3 for a, b in taken):
                    continue
                tries += 1
                d = min((abs(x - a) + abs(y - b) for a, b in placed), default=40)
                same = min((abs(x - a) + abs(y - b) for a, b in per.get(kind, ())), default=60)
                s = min(d, 30) + min(same, 60) * .5 + (0 if kind == "fish" else min(e, 3) * 2.5) + rnd.random() * 6
                if s > score:
                    best, score = (x, y), s
                if tries > 260:
                    break
            if best is None:
                self.moved.append(f"không có chỗ cho {kind}")
                continue
            R["resourceNodes"].append({"nodeId": "", "kind": kind, "x": best[0], "y": best[1]})
            taken.append(best)
            placed.append(best)
            per.setdefault(kind, []).append(best)
            if kind != "fish":
                self.keep[best[1], best[0]] = True
        for i, o in enumerate(R["resourceNodes"], 1):
            o["nodeId"] = f"{self.zone_id}_node_{i:02d}"

    def _requirements(self):
        """Câu đố nào phải giải trước mới tới được từng thứ (tính bằng loang, không khai tay)."""
        full, _ = self.solve()
        without = {p["puzzleId"]: self.solve(ban=p["puzzleId"])[0] for p in self.puzzles}

        def touch(seen, o):
            if o.get("kind") == "fish":
                return any(seen[o["y"] + b, o["x"] + a] for a, b in SIDES)
            return bool(seen[o["y"], o["x"]])

        self.req = {}
        for name, o in self.all_points():
            if name == "spawn":
                continue
            need = [q for q, seen in without.items() if not touch(seen, o) and q != o.get("puzzleId")]
            self.req[name] = need
            if "puzzleId" in o:
                need = sorted(set(need) | set(o.get("requiresPuzzles", ())), key=lambda q: int(q.rsplit("_", 1)[1]))
            if need:
                o["requiresPuzzles"] = need

    def verify(self):
        bad = list(m for m in self.moved if "KHÔNG" in m or "không có chỗ" in m)
        full, solved = self.solve()
        for p in self.puzzles:
            if p["puzzleId"] not in solved:
                bad.append(f"{p['puzzleId']} không giải được theo thứ tự")
            if not p.get("optional") and not p["opensTiles"]:
                bad.append(f"{p['puzzleId']} bắt buộc mà không mở gì")
            if p["opensTiles"]:
                got = full.sum() - self.solve(ban=p["puzzleId"])[0].sum()
                if got < 12:
                    bad.append(f"{p['puzzleId']} mở ra quá ít ({got} ô)")
        for name, o in self.all_points():
            ok = any(full[o["y"] + b, o["x"] + a] for a, b in SIDES) if o.get("kind") == "fish" else full[o["y"], o["x"]]
            if not ok:
                bad.append(f"{name} ({o['x']},{o['y']}) không tới được")
            if o.get("kind") != "fish" and self.gate[o["y"], o["x"]]:
                bad.append(f"{name} nằm trên cửa")
        if self.champ:
            need = [p["puzzleId"] for p in self.puzzles if not p.get("optional")]
            miss = [q for q in need if q not in self.req.get(self.champ["championId"], ())]
            if miss:
                bad.append(f"Quán Quân tới được khi chưa giải {miss}")
        R = self.realm
        wilds = self.kind == "wilds"
        for k, n, lo, hi in (("trạm", len(R["restAnchors"]), 4 if wilds else 2, 9 if wilds else 6), ("rương", len(R["chests"]), 10, 14),
                             ("bia", len(R["loreSpots"]), 3, 5), ("dân", len(R["npcSlots"]), 2, 3), ("khai thác", len(R["resourceNodes"]), 12, 16),
                             ("đàn", len(self.packs), 10 if wilds else 6, 14 if wilds else 8), ("câu đố", len(self.puzzles), 1 if wilds else 3, 3 if wilds else 6)):
            if not lo <= n <= hi:
                bad.append(f"{k}: {n} (cần {lo}–{hi})")
        if not any(c.get("hidden") for c in R["chests"]):
            bad.append("thiếu rương ẩn")
        for a in R["restAnchors"]:
            for dx, dy in SIDES:
                if not full[a["y"] + dy, a["x"] + dx]:
                    bad.append(f"{a['anchorId']} vướng cạnh")
        for m in self.main:
            if not full[m["y"], m["x"]]:
                bad.append(f"mốc đường chính '{m['labelVi']}' ({m['x']},{m['y']}) không tới được")
        if self.kind == "dungeon":
            bad += self.thin_report()
        bad += self.leaky_doors()
        return bad

    def thin_walls(self):
        """Tường dọc giữa hai sàn phải dày từ 3 ô để vẽ được mặt tường."""
        out = []
        wall = self.mat == ROCK
        for x in range(self.w):
            y = 0
            while y < self.h:
                if wall[y, x]:
                    a = y
                    while y < self.h and wall[y, x]:
                        y += 1
                    if a > 0 and y < self.h and y - a < 3:
                        out.append((x, a))
                else:
                    y += 1
        return out

    def heal_thin_walls(self):
        """Đục thông chỗ tường chỉ dày 1–2 ô giữa hai sàn (góc hành lang chéo)."""
        for _ in range(8):
            out = self.thin_walls()
            for x, a in out:
                y = a
                while y < self.h and self.mat[y, x] == ROCK:
                    self.mat[y, x] = GROUND
                    self.var[y, x] = self.var[a - 1, x]
                    y += 1
            if not out:
                return

    def door_groups(self, p):
        left, out = {tuple(t) for t in p["opensTiles"]}, []
        while left:
            group, todo = set(), [left.pop()]
            while todo:
                c = todo.pop()
                group.add(c)
                for a, b in SIDES:
                    n = (c[0] + a, c[1] + b)
                    if n in left:
                        left.discard(n)
                        todo.append(n)
            out.append(sorted(group))
        return out

    def fix_doors(self):
        """Sau khi giãn lưới, hàng cửa có thể lệch khỏi dải vách một ô: dời cả hàng lên/xuống (hoặc trái/phải) tới chỗ hai đầu bị chặn."""
        ok = WALK[self.mat]
        for p in self.puzzles:
            tiles = []
            for group in self.door_groups(p):
                xs, ys = [c[0] for c in group], [c[1] for c in group]
                flat = max(xs) - min(xs) >= max(ys) - min(ys)

                def sealed(dd):
                    cells = [(x, y + dd) if flat else (x + dd, y) for x, y in group]
                    if not all(0 < x < self.w - 1 and 0 < y < self.h - 1 and ok[y, x] for x, y in cells):
                        return False
                    cx, cy = [c[0] for c in cells], [c[1] for c in cells]
                    ends = [(min(cx) - 1, cy[0]), (max(cx) + 1, cy[0])] if flat else [(cx[0], min(cy) - 1), (cx[0], max(cy) + 1)]
                    return not any(ok[y, x] for x, y in ends)

                best = next((dd for dd in (0, -1, 1, -2, 2) if sealed(dd)), 0)
                for x, y in group:
                    self.gate[y, x] = False
                moved = [(x, y + best) if flat else (x + best, y) for x, y in group]
                for x, y in moved:
                    self.gate[y, x] = True
                    self.keep[y, x] = True
                tiles += moved
            p["opensTiles"] = [list(t) for t in tiles]

    def leaky_doors(self):
        """Cửa phải bịt kín lối: hai đầu mỗi hàng cửa không được đi vòng."""
        bad = []
        ok = WALK[self.mat]
        for p in self.puzzles:
            left = {tuple(t) for t in p["opensTiles"]}
            while left:
                group, todo = set(), [left.pop()]
                while todo:
                    c = todo.pop()
                    group.add(c)
                    for a, b in SIDES:
                        n = (c[0] + a, c[1] + b)
                        if n in left:
                            left.discard(n)
                            todo.append(n)
                xs, ys = [c[0] for c in group], [c[1] for c in group]
                flat = max(xs) - min(xs) >= max(ys) - min(ys)
                ends = [(min(xs) - 1, ys[0]), (max(xs) + 1, ys[0])] if flat else [(xs[0], min(ys) - 1), (xs[0], max(ys) + 1)]
                for x, y in ends:
                    if ok[y, x]:
                        bad.append(f"{p['puzzleId']} cửa {sorted(group)[0]} hở ở ({x},{y})")
        return bad

    def thin_report(self):
        out = self.thin_walls()
        return [f"tường mỏng {len(out)} cột, ví dụ {out[:6]}"] if out else []

    def walk_length(self):
        """Tổng số bước ngắn nhất qua các mốc đường chính (cửa coi như đã mở)."""
        ok = self.passable()
        total, at = 0, self.spot("spawn")
        for m in self.main:
            goal = (m["x"], m["y"])
            dist = {at: 0}
            q = deque([at])
            while q and goal not in dist:
                x, y = q.popleft()
                for a, b in SIDES:
                    p = (x + a, y + b)
                    if 0 <= p[0] < self.w and 0 <= p[1] < self.h and ok[p[1], p[0]] and p not in dist:
                        dist[p] = dist[(x, y)] + 1
                        q.append(p)
            total += dist.get(goal, 9999)
            at = goal
        return total


# ---------------------------------------------------------------- xem sơ đồ
def preview_zone(g: ZoneGrid, path: Path, s: int = 9):
    from PIL import Image, ImageDraw
    img = np.array([[FLAT[int(v)] for v in row] for row in g.mat], np.float32)
    img *= (1 + 0.12 * g.lvl[..., None])
    img[g.gate] = (255, 40, 255)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((g.w * s, g.h * s), Image.Resampling.NEAREST)
    d = ImageDraw.Draw(im)
    col = {"portal": (255, 0, 0), "anchor": (255, 140, 0), "chest": (255, 240, 0), "npc": (0, 255, 255), "lore": (255, 255, 255), "node": (0, 255, 0), "puzzle": (255, 0, 255),
           "champion": (255, 0, 0), "pack": (150, 0, 0), "spawn": (255, 255, 255)}
    for name, o in g.all_points():
        k = name.replace(g.zone_id + "_", "").split("_")[0]
        x, y = o["x"], o["y"]
        d.ellipse([x * s - 1, y * s - 1, x * s + s + 1, y * s + s + 1], fill=col[k], outline=(0, 0, 0))
        if k in ("portal", "puzzle", "anchor", "champion", "chest", "lore"):
            d.text((x * s + s + 1, y * s - 3), {"portal": "P", "puzzle": "Z", "anchor": "A", "champion": "CH", "chest": "c", "lore": "L"}[k] + name.rsplit("_", 1)[1][:2],
                   fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
    for c in g.crossings:
        d.line([c["from"][0] * s + 4, c["from"][1] * s + 4, c["to"][0] * s + 4, c["to"][1] * s + 4], fill=(255, 255, 0), width=2)
    map_grid.draw_extras(g, d, s)
    for x in range(0, g.w, 10):
        d.text((x * s, 0), str(x), fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
    for y in range(0, g.h, 10):
        d.text((0, y * s), str(y), fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
    im.save(path)


# ---------------------------------------------------------------- xuất TypeScript
def ts(v, ind=0):
    """JSON kiểu TypeScript gọn: object một dòng."""
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(round(v, 2)).rstrip("0").rstrip(".") if isinstance(v, float) else str(v)
    if isinstance(v, str):
        return "'" + v.replace("\\", "\\\\").replace("'", "\\'") + "'"
    if isinstance(v, (list, tuple)):
        return "[" + ", ".join(ts(x) for x in v) + "]"
    return "{ " + ", ".join(f"{k}: {ts(x)}" for k, x in v.items()) + " }"


def rows(items, ind="      "):
    return "".join(f"{ind}{ts(i)},\n" for i in items)


def zone_ts(g: ZoneGrid) -> str:
    R = g.realm
    far = R["bossAltar"]
    out = "  {\n"
    out += f"    zoneId: {ts(g.zone_id)}, kind: {ts(g.kind)}, mapId: {ts(g.realm_id)},\n"
    out += f"    nameVi: {ts(g.name)},\n    subtitleVi: {ts(g.subtitle)},\n"
    out += "    spec: {\n"
    out += f"      mapId: {ts(g.realm_id)}, zoneId: {ts(g.zone_id)}, order: {R['order']}, nameVi: {ts(g.name)}, subtitleVi: {ts(g.subtitle)}, theme: {ts(g.theme)},\n"
    out += f"      ambientDescVi: {ts(g.ambient)},\n"
    out += f"      width: {g.w}, height: {g.h}, spawn: {ts(R['spawn'])}, bossAltar: {ts(far)}, gatekeeperIds: [],\n"
    for k in ("restAnchors", "chests", "npcSlots", "loreSpots", "resourceNodes", "lights"):
        out += f"      {k}: [\n{rows(R[k], '        ')}      ],\n"
    out += "    },\n"
    out += f"    portals: [\n{rows(g.portals)}    ],\n"
    out += f"    wildSpots: [\n{rows(g.packs)}    ],\n"
    if g.champ:
        out += f"    champion: {ts({k: g.champ[k] for k in ("championId", "x", "y", "requiresPuzzles") if k in g.champ})},\n"
    out += f"    puzzles: [\n{rows(g.puzzles)}    ],\n"
    out += f"    mainPath: [\n{rows(g.main)}    ],\n"
    out += "  },\n"
    return out


def export(grids: dict[str, ZoneGrid], portals: dict[str, list]):
    folder = ROOT / "shared/src/expedition"
    head = ("/** Sinh bởi `python3 tools/expedition/map_zone_grid.py --export` từ map_zone_wilds.py và map_zone_dungeons.py. Không sửa tay. */\n"
            "import type { ZoneSpec } from './zone-types';\n\n")
    realms = sorted({g.realm_id for g in grids.values()})
    for mid in realms:
        n = mid[:2]
        body = "".join(zone_ts(g) for g in grids.values() if g.realm_id == mid)
        (folder / f"zones-data-{n}.ts").write_text(head + f"export const ZONES_{n}: readonly ZoneSpec[] = [\n{body}];\n", encoding="utf8", newline="\n")
    body = "".join(f"  {ts(mid)}: [\n{rows(ps, '    ')}  ],\n" for mid, ps in portals.items())
    (folder / "zones-portals.ts").write_text(
        "/** Cổng từ 7 vùng gốc sang khu con. Sinh bởi `python3 tools/expedition/map_zone_grid.py --export`. Không sửa tay. */\n"
        "import type { RealmMapId } from './types';\nimport type { ZonePortalSpec } from './zone-types';\n\n"
        f"export const EXPEDITION_REALM_PORTALS: Readonly<Record<RealmMapId, readonly ZonePortalSpec[]>> = {{\n{body}}};\n", encoding="utf8", newline="\n")


def all_zones(only=""):
    from map_zone_dungeons import DUNGEONS
    from map_zone_wilds import WILDS
    from map_zone_build import build_zone
    out = {}
    for mid in load_realms():
        for zid, fn in ((f"{mid}-wilds", WILDS.get(mid)), (f"{mid}-dungeon", DUNGEONS.get(mid))):
            if fn and (not only or zid in only.split(",")):
                out[zid] = build_zone(zid, fn)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", default="")
    ap.add_argument("--preview", default="")
    ap.add_argument("--export", action="store_true", help="ghi shared/src/expedition/zones-data-*.ts và zones-portals.ts")
    a = ap.parse_args()
    grids = all_zones(a.only)
    fail = False
    for zid, g in grids.items():
        bad = g.verify()
        fail |= bool(bad)
        kinds = [p["kind"] for p in g.puzzles]
        print(zid, f"{g.w}x{g.h}", "đường chính", g.walk_length(), "ô; câu đố", kinds, "OK" if not bad else "")
        for b in bad:
            print("   -", b)
        for m in g.moved:
            print("   ~", m)
        if a.preview:
            Path(a.preview).mkdir(parents=True, exist_ok=True)
            preview_zone(g, Path(a.preview) / f"layout-{zid}.png")
    if a.export:
        if a.only or fail:
            raise SystemExit("chỉ xuất khi đủ 14 khu và không còn lỗi")
        from map_zone_build import realm_portals
        export(grids, realm_portals(grids))
        print("đã ghi zones-data-*.ts, zones-portals.ts")


if __name__ == "__main__":
    import sys
    sys.modules.setdefault("map_zone_grid", sys.modules[__name__])
    main()
