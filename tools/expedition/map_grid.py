"""Lưới ô của bản đồ vùng: hình khối dựng bố cục, độ cao, vách đá, cầu, bậc thang và kiểm đường đi bằng loang.

Toạ độ của mọi điểm mốc đọc từ `shared/src/expedition/realms.ts` (nguồn duy nhất). File này chỉ lo hình dạng mặt đất.

Ví dụ (in bố cục một vùng, từ gốc repo):
    python3 tools/expedition/map_grid.py --only 01-dawn-meadow --preview server/tmp/a2
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import re
import subprocess
from collections import deque
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = ROOT / "database-astral-expedition"
TILE = 32

# vật liệu mặt ô (chi tiết hơn gid, để họa sĩ nền biết vẽ gì)
GROUND, TALL, ROAD, PLAZA, BRIDGE, STAIRS, PAD, ALTAR, FOREST, CLIFF, WATER, ROCK, VOID, SOLID, FIELD, ICE = range(16)
GID = {GROUND: 1, TALL: 2, ROAD: 3, PLAZA: 3, BRIDGE: 3, STAIRS: 3, PAD: 6, ALTAR: 8, FOREST: 4, CLIFF: 4, WATER: 5,
       ROCK: 4, VOID: 4, SOLID: 4, FIELD: 1, ICE: 1}
WALK = np.array([GID[m] in (1, 2, 3, 6, 8) for m in range(16)])
CLIFF_ROWS = 2  # số hàng ô của mặt vách phía nam


@lru_cache(maxsize=1)
def load_realms() -> dict:
    """Đọc realms.ts: bỏ phần kiểu (file chỉ có dữ liệu) rồi nhờ Node tính ra JSON."""
    path = Path(os.environ.get("EXPEDITION_REALMS_TS", ROOT / "shared/src/expedition/realms.ts"))
    ts = path.read_text(encoding="utf8").partition("export const EXPEDITION_REALMS_BY_ID")[0]
    js = re.sub(r"^import .*$", "", ts, flags=re.M)
    js = re.sub(r"export const (\w+): [^=]*? = ", r"const \1 = ", js)
    js += "\nprocess.stdout.write(JSON.stringify({realms:EXPEDITION_REALMS,gks:GATEKEEPER_SPOTS,wild:WILD_SPOTS}))"
    out = subprocess.run(["node", "-"], input=js, check=True, capture_output=True, text=True).stdout
    data = json.loads(out)
    return {r["mapId"]: {**r, "gk": {i: data["gks"][i] for i in r["gatekeeperIds"]}, "wild": data["wild"][r["mapId"]]}
            for r in data["realms"]}


@dataclass
class Prop:
    kind: str
    x: float  # tâm chân, đơn vị ô
    y: float  # mép dưới chân, đơn vị ô
    opts: dict = field(default_factory=dict)


@dataclass
class Span:
    """Cầu hoặc bậc thang: hình chữ nhật ô, hướng đi 'h' (ngang) hoặc 'v' (dọc)."""
    x0: int
    y0: int
    x1: int
    y1: int
    axis: str
    style: str = ""


def catmull(pts, step=0.25, closed=False):
    pts = [np.array(p, float) for p in pts]
    if len(pts) < 3 and not closed:
        n = max(2, int(np.hypot(*(pts[1] - pts[0])) / step))
        return np.array([pts[0] + (pts[1] - pts[0]) * t for t in np.linspace(0, 1, n)])
    p = [pts[-1], *pts, pts[0], pts[1]] if closed else [2 * pts[0] - pts[1], *pts, 2 * pts[-1] - pts[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        n = max(2, int(np.hypot(*(c - b)) / step))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-2])
    return np.array(out)


class Grid:
    def __init__(self, map_id: str):
        self.map_id = map_id
        self.realm = load_realms()[map_id]
        self.theme = self.realm["theme"]
        self.w, self.h = self.realm["width"], self.realm["height"]
        self.mat = np.zeros((self.h, self.w), np.uint8)
        self.lvl = np.zeros((self.h, self.w), np.int8)
        self.var = np.zeros((self.h, self.w), np.uint8)  # kiểu nền phụ (0 thường, 1.. tuỳ vùng)
        self.isle = np.zeros((self.h, self.w), np.uint8)  # số thứ tự đảo mây (chỉ vùng 7)
        self.bare = np.zeros((self.h, self.w), bool)      # ô chặn nhưng không dựng cây, đá
        self.low = np.zeros((self.h, self.w), bool)       # ô rừng chỉ mọc bụi thấp (trước cửa nhà)
        self.gate = np.zeros((self.h, self.w), bool)
        self.keep = np.zeros((self.h, self.w), bool)  # ô không được rải cây, đá
        self.roads: list[tuple[np.ndarray, float]] = []  # nét đường để vẽ mượt
        self.spans: list[Span] = []
        self.props: list[Prop] = []
        self.crossings: list[dict] = []
        self.rng = random.Random("layout:" + map_id)
        self.yy, self.xx = np.mgrid[0:self.h, 0:self.w].astype(float)
        self.ow, self.oh, self.sx, self.sy = self.w, self.h, 1.0, 1.0
        self.hazards: list[dict] = []
        self.vistas: list[dict] = []
        self.signs: list[dict] = []

    # ---- đơn vị bố cục: bố cục viết theo lưới cũ (ow×oh ô), tự giãn ra lưới mới (w×h ô)
    def layout_units(self, ow, oh):
        """Từ giờ tới `unscale()`, mọi toạ độ truyền vào là ô của lưới cũ ow×oh; hình được tính mượt ở lưới mới."""
        self.ow, self.oh = ow, oh
        self.sx, self.sy = self.w / ow, self.h / oh
        Y, X = np.mgrid[0:self.h, 0:self.w].astype(float)
        self.xx = (X + 0.5) / self.sx - 0.5
        self.yy = (Y + 0.5) / self.sy - 0.5

    @property
    def scaled(self):
        return self.sx != 1 or self.sy != 1

    def fx(self, u):
        """Toạ độ liên tục (ô cũ) → toạ độ liên tục (ô mới)."""
        return (np.asarray(u, float) + 0.5) * self.sx - 0.5

    def fy(self, v):
        return (np.asarray(v, float) + 0.5) * self.sy - 0.5

    def px(self, i):
        """Ô cũ → ô mới đứng giữa vùng ô cũ đó."""
        return int(math.floor((i + 0.5) * self.sx))

    def py(self, j):
        return int(math.floor((j + 0.5) * self.sy))

    def span_x(self, a, b):
        """Dải ô cũ a..b (gồm cả hai đầu) → dải ô mới."""
        return int(math.ceil(a * self.sx - 0.5)), int(math.ceil((b + 1) * self.sx - 0.5)) - 1

    def span_y(self, a, b):
        return int(math.ceil(a * self.sy - 0.5)), int(math.ceil((b + 1) * self.sy - 0.5)) - 1

    def cells(self, pts, mat, only=None):
        """Đặt vật liệu cho từng ô cũ (mọi ô mới thuộc ô cũ đó)."""
        for x, y in pts:
            x0, x1 = self.span_x(x, x)
            y0, y1 = self.span_y(y, y)
            for b in range(max(0, y0), min(self.h, y1 + 1)):
                for a in range(max(0, x0), min(self.w, x1 + 1)):
                    if only is None or self.mat[b, a] in only:
                        self.mat[b, a] = mat

    def unscale(self):
        """Hết phần bố cục: đổi các danh sách phụ sang ô mới, từ đây mọi toạ độ là ô mới."""
        if self.scaled:
            if hasattr(self, "trails"):
                self.trails = [[(float(self.fx(x)), float(self.fy(y))) for x, y in t] for t in self.trails]
            if hasattr(self, "pools"):
                self.pools = [(float(self.fx(x)), float(self.fy(y)), a * self.sx, b * self.sy) for x, y, a, b in self.pools]
            if hasattr(self, "homes"):
                self.homes = [(int(round((x + w / 2) * self.sx - w / 2)), int(round((y + 1) * self.sy)) - 1, w, h, i) for x, y, w, h, i in self.homes]
        self.ow, self.oh, self.sx, self.sy = self.w, self.h, 1.0, 1.0
        self.yy, self.xx = np.mgrid[0:self.h, 0:self.w].astype(float)

    def soft(self, width):
        """Bề rộng đường khi giãn lưới: rộng thêm nửa phần giãn (đường thấy thanh hơn so với đất)."""
        return width * (1 + ((self.sx + self.sy) / 2 - 1) * 0.5)

    # ---- điểm mốc
    def spot(self, key):
        o = self.realm[key]
        return o["x"], o["y"]

    def anchor(self, n):
        a = self.realm["restAnchors"][n - 1]
        return a["x"], a["y"]

    def chest(self, n):
        a = self.realm["chests"][n - 1]
        return a["x"], a["y"]

    def gk(self, n):
        g = self.realm["gk"][f"{self.map_id}_gk_{n}"]
        return g["x"], g["y"]

    # ---- mặt nạ
    def wobble(self, seed, cell=5.0):
        """Nhiễu mượt 0..1 theo ô."""
        r = np.random.default_rng(seed)
        sw, sh = int(self.ow / cell) + 3, int(self.oh / cell) + 3
        s = r.random((sh, sw))
        fx, fy = self.xx / cell, self.yy / cell
        ix, iy = fx.astype(int), fy.astype(int)
        tx, ty = fx - ix, fy - iy
        tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
        a = s[iy, ix] * (1 - tx) + s[iy, ix + 1] * tx
        b = s[iy + 1, ix] * (1 - tx) + s[iy + 1, ix + 1] * tx
        return a * (1 - ty) + b * ty

    def disc(self, cx, cy, rx, ry=None, jit=0.18, seed=0):
        ry = rx if ry is None else ry
        a = np.arctan2(self.yy - cy, self.xx - cx)
        ph = (seed * 2.399 + cx * 0.7 + cy * 1.3) % 6.283
        k = 1 + jit * (0.55 * np.sin(2 * a + ph) + 0.3 * np.sin(3 * a + ph * 1.7) + 0.25 * np.sin(5 * a + ph * 0.6))
        return ((self.xx - cx) / (rx * k)) ** 2 + ((self.yy - cy) / (ry * k)) ** 2 <= 1

    def rect(self, x0, y0, x1, y1):
        if self.scaled:   # cùng các ô cũ như lưới cũ: ceil(x0)..floor(x1)
            x0, x1, y0, y1 = math.ceil(x0) - .5, math.floor(x1) + .5, math.ceil(y0) - .5, math.floor(y1) + .5
            return (self.xx >= x0) & (self.xx < x1) & (self.yy >= y0) & (self.yy < y1)
        return (self.xx >= x0) & (self.xx <= x1) & (self.yy >= y0) & (self.yy <= y1)

    def poly(self, pts, smooth=True):
        p = catmull(pts, 0.5, closed=True) if smooth else np.array(pts, float)
        inside = np.zeros((self.h, self.w), bool)
        n = len(p)
        for i in range(n):
            x1, y1 = p[i]
            x2, y2 = p[(i + 1) % n]
            if y1 == y2:
                continue
            c = ((y1 <= self.yy) & (self.yy < y2)) | ((y2 <= self.yy) & (self.yy < y1))
            inside ^= c & (self.xx < (x2 - x1) * (self.yy - y1) / (y2 - y1) + x1)
        return inside

    def line(self, pts, width, smooth=True, jit=0.0, seed=0):
        p = catmull(pts) if smooth else np.concatenate([catmull([a, b]) for a, b in zip(pts, pts[1:])])
        out = np.zeros((self.h, self.w), bool)
        for i, (x, y) in enumerate(p):
            r = width / 2 * (1 + jit * math.sin(i * 0.21 + seed))
            x0, x1 = max(0, int(self.fx(x - r) - 2)), min(self.w, int(self.fx(x + r) + 3))
            y0, y1 = max(0, int(self.fy(y - r) - 2)), min(self.h, int(self.fy(y + r) + 3))
            if x0 < x1 and y0 < y1:
                out[y0:y1, x0:x1] |= np.hypot(self.xx[y0:y1, x0:x1] - x, self.yy[y0:y1, x0:x1] - y) <= r
        return out

    def border(self, base=2, amp=3.0, seed=1, cell=6.0):
        d = np.minimum(np.minimum(self.xx, self.ow - 1 - self.xx), np.minimum(self.yy, self.oh - 1 - self.yy))
        return d < base + self.wobble(seed, cell) * amp

    # ---- đặt vật liệu
    def put(self, mask, mat, only=None, skip=(BRIDGE, STAIRS, PAD, ALTAR)):
        m = mask & ~self.gate
        if only is not None:
            m &= np.isin(self.mat, only)
        if skip:
            m &= ~np.isin(self.mat, skip)
        self.mat[m] = mat

    def level(self, mask, n):
        self.lvl[mask] = n

    def road(self, pts, width=2.6, smooth=True, mat=ROAD):
        if self.scaled:   # đường không giãn hết cỡ: bề rộng tính lại theo ô cũ
            width = self.soft(width) / ((self.sx + self.sy) / 2)
        mask = self.line(pts, width, smooth)
        self.put(mask, mat, only=(GROUND, TALL, FOREST, ROCK, FIELD, ICE, ROAD, PLAZA))
        self.keep |= self.line(pts, width + 1.6, smooth)
        p = catmull(pts) if smooth else np.concatenate([catmull([a, b]) for a, b in zip(pts, pts[1:])])
        if self.scaled:
            p = np.stack([self.fx(p[:, 0]), self.fy(p[:, 1])], 1)
            width = width * (self.sx + self.sy) / 2
        self.roads.append((p, width, mat))

    def bridge(self, x0, y0, x1, y1, axis, style=""):
        if self.scaled:
            (x0, x1), (y0, y1) = self.span_x(x0, x1), self.span_y(y0, y1)
        self.mat[y0:y1 + 1, x0:x1 + 1] = BRIDGE
        self.spans.append(Span(x0, y0, x1, y1, axis, "bridge:" + style))
        self.keep[max(0, y0 - 1):y1 + 2, max(0, x0 - 1):x1 + 2] = True

    def stairs(self, x0, y0, x1, y1, axis="v", style=""):
        if self.scaled:
            (x0, x1), (y0, y1) = self.span_x(x0, x1), self.span_y(y0, y1)
        self.mat[y0:y1 + 1, x0:x1 + 1] = STAIRS
        self.spans.append(Span(x0, y0, x1, y1, axis, "stairs:" + style))
        self.keep[max(0, y0 - 1):y1 + 2, max(0, x0 - 1):x1 + 2] = True

    def prop(self, kind, tx, ty, fw=1, fh=1, block=True, **opts):
        """tx,ty = ô dưới cùng bên trái của chân; fw×fh = số ô chân bị chặn."""
        if self.scaled:
            if kind == "fence":   # hàng rào trải theo bờ ruộng nên giãn theo
                tx, x1 = self.span_x(tx, tx + fw - 1)
                fw = x1 - tx + 1
            else:
                tx = int(round((tx + fw / 2) * self.sx - fw / 2))
            ty = int(round((ty + 1) * self.sy)) - 1
        if block:
            for y in range(ty - fh + 1, ty + 1):
                for x in range(tx, tx + fw):
                    if 0 <= x < self.w and 0 <= y < self.h:
                        self.mat[y, x] = SOLID
                        self.keep[y, x] = True
        self.props.append(Prop(kind, tx + fw / 2, ty + 1, {**opts, "fw": fw, "fh": fh}))

    def crossing(self, kind, a, b, name):
        if self.scaled:
            a, b = (self.px(a[0]), self.py(a[1])), (self.px(b[0]), self.py(b[1]))
        self.crossings.append({"kind": kind, "from": a, "to": b, "name": name})
        for x, y in (a, b):
            if not WALK[self.mat[y, x]]:
                self.mat[y, x] = GROUND
            self.keep[y, x] = True

    # ---- thử thách và cảnh: bẫy (hợp đồng 4.2), điểm ngắm cảnh
    def hazard(self, kind, x0, y0, x1, y1, dx=0.0, dy=0.0, period=0, offset=0):
        """Bẫy hình chữ nhật ô x0..x1, y0..y1. kind: slow, push, ice, thorns, rockfall, geyser, dark, heat."""
        if self.scaled:
            (x0, x1), (y0, y1) = self.span_x(x0, x1), self.span_y(y0, y1)
        h = {"type": kind, "x0": x0, "y0": y0, "x1": x1, "y1": y1, "dx": dx, "dy": dy}
        if period:
            h["periodMs"], h["offsetMs"] = int(period), int(offset)
        self.hazards.append(h)

    def vista(self, x, y, zoom, name):
        """Điểm ngắm cảnh: đứng đây máy quay kéo ra (zoom 0.8–0.9)."""
        if self.scaled:
            x, y = self.px(x), self.py(y)
        self.vistas.append({"name": name, "x": int(x), "y": int(y), "zoom": float(zoom)})

    def near_mark(self, x, y, d):
        """Có điểm mốc nào trong d ô không (theo cạnh)."""
        R = self.realm
        pts = [(R[k]["x"], R[k]["y"]) for k in ("spawn", "bossAltar", "exitPortal", "backPortal") if k in R]
        for k in ("restAnchors", "chests", "npcSlots", "loreSpots", "resourceNodes"):
            pts += [(o["x"], o["y"]) for o in R.get(k, ())]
        for g in R["gk"].values():
            pts += [(g["x"], g["y"]), *map(tuple, g["patrol"]), *map(tuple, g["barrier"])]
        pts += [tuple(p) for p in R["wild"]]
        return any(max(abs(x - a), abs(y - b)) < d for a, b in pts)

    # ---- hoàn thiện
    def reserve(self):
        """Dọn chỗ quanh các điểm mốc và đánh dấu rào Gác Cổng."""
        R = self.realm
        def clear(x, y, r, mat=None):
            m = (np.hypot(self.xx - x, self.yy - y) <= r) & np.isin(self.mat, (GROUND, TALL, FOREST, ROCK, FIELD, ROAD, PLAZA, ICE, SOLID))
            if mat is None:
                self.mat[m & np.isin(self.mat, (FOREST, ROCK))] = GROUND
            else:
                self.mat[m] = mat
            self.keep |= np.hypot(self.xx - x, self.yy - y) <= r
        floor = PLAZA if self.theme in ("night", "aurora", "underwater") else ROAD
        for a in R["restAnchors"]:
            clear(a["x"], a["y"], 2.3, floor)
            self.mat[a["y"], a["x"]] = PAD
        for k, r in (("bossAltar", 3.4), ("exitPortal", 2.6)):
            if k in R:
                clear(R[k]["x"], R[k]["y"], r, PLAZA)
                self.mat[R[k]["y"], R[k]["x"]] = ALTAR
        for k in ("spawn", "backPortal"):
            if k in R:
                clear(R[k]["x"], R[k]["y"], 1.6, floor)
        for c in R["chests"]:
            clear(c["x"], c["y"], 1.1 if c.get("hidden") else 1.5)
        for g in R["gk"].values():
            clear(g["x"], g["y"], 2.3, floor)
            for x, y in g["patrol"]:
                clear(x, y, 1.2, floor)
            for x, y in g["barrier"]:
                if not WALK[self.mat[y, x]]:
                    self.mat[y, x] = floor
                self.gate[y, x] = True
                self.keep[y, x] = True
        for x, y in R["wild"]:
            clear(x, y, 2.0)
        for k in ("npcSlots", "loreSpots", "resourceNodes"):
            for o in R.get(k, ()):
                if k == "resourceNodes" and o["kind"] == "fish":
                    continue
                clear(o["x"], o["y"], 1.1)

    def smooth_ledges(self, span=5, rounds=3):
        """Mép vách phía nam: lấp hõm và cắt mỏm hẹp dưới `span` ô để không còn khía chữ V."""
        hold = self.keep | self.gate | np.isin(self.mat, (STAIRS, BRIDGE, SOLID, PAD, ALTAR, WATER, VOID))
        near = hold.copy()
        for k in range(1, CLIFF_ROWS + 2):
            near[:-k] |= hold[k:]

        def runs(row):
            out, x = [], 0
            while x < len(row):
                if row[x]:
                    a = x
                    while x < len(row) and row[x]:
                        x += 1
                    out.append((a, x))
                else:
                    x += 1
            return out

        for _ in range(rounds):
            for t in range(1, int(self.lvl.max()) + 1):
                for y in range(1, self.h - 1):
                    hi = self.lvl >= t
                    for a, b in runs(~hi[y] & hi[y - 1]):      # hõm: hai bên cao, phía trên cao
                        if 0 < a and b < self.w and b - a < span and hi[y, a - 1] and hi[y, b] and not near[y, a:b].any():
                            self.lvl[y, a:b] = t
                    hi = self.lvl >= t
                    for a, b in runs(hi[y] & ~hi[y + 1]):      # mỏm: hai bên thấp, phía dưới thấp
                        if 0 < a and b < self.w and b - a < span and not hi[y, a - 1] and not hi[y, b] and not near[y, a:b].any():
                            self.lvl[y, a:b] = t - 1

    def cliffs(self):
        """Ô thấp kề ô cao thành vách (hàng phía nam dày CLIFF_ROWS)."""
        self.smooth_ledges()
        fixed = np.isin(self.mat, (STAIRS, BRIDGE, SOLID, PAD, ALTAR, WATER))
        for t in range(int(self.lvl.max()), 0, -1):  # bỏ mỏm nhọn một ô
            hi = self.lvl >= t
            l, r = np.roll(hi, 1, 1), np.roll(hi, -1, 1)
            u, d = np.roll(hi, 1, 0), np.roll(hi, -1, 0)
            l[:, 0] = r[:, -1] = u[0] = d[-1] = True
            spike = hi & ((~l & ~r) | (~u & ~d)) & ~fixed & ~self.gate
            self.lvl[spike] = t - 1
        for t in range(int(self.lvl.max()) - 1, 0, -1):  # vách cao 2 tầng: tầng dưới nhô ra thêm
            hi = self.lvl > t
            low = np.zeros_like(hi)
            for k in range(1, CLIFF_ROWS + 1):
                low[k:] |= hi[:-k]
            self.lvl[low & (self.lvl < t)] = t
        ring = np.zeros((self.h, self.w), bool)
        L = self.lvl
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1), (-2, 0)):
            sh = np.full_like(L, -1)
            ys, xs = slice(max(0, dy), self.h + min(0, dy)), slice(max(0, dx), self.w + min(0, dx))
            yd, xd = slice(max(0, -dy), self.h + min(0, -dy)), slice(max(0, -dx), self.w + min(0, -dx))
            sh[yd, xd] = L[ys, xs]
            ring |= sh > L
        self.ring = ring
        for y, x in zip(*np.nonzero(ring & (self.mat == WATER))):  # nước ở chân vách chỉ giữ lại nếu là thác (phía trên cũng là nước)
            up = y
            while up > 0 and L[up, x] <= L[y, x]:
                up -= 1
            if self.theme == "volcano" or y - up > CLIFF_ROWS + 1 or self.mat[up, x] != WATER:
                if any(L[y - k, x] > L[y, x] for k in range(1, CLIFF_ROWS + 1) if y >= k):
                    self.mat[y, x] = CLIFF
        m = ring & ~np.isin(self.mat, (STAIRS, BRIDGE, WATER, SOLID, VOID))
        self.mat[m] = CLIFF

    def crossing_objects(self):
        return [_point(c["name"], c["kind"], *c["from"], toX=c["to"][0], toY=c["to"][1]) for c in self.crossings]

    def passable(self, opened=frozenset()):
        ok = WALK[self.mat].copy()
        for i, g in self.realm["gk"].items():
            if i not in opened:
                for x, y in g["barrier"]:
                    ok[y, x] = False
        return ok

    def flood(self, opened=frozenset(), use_crossings=True):
        ok = self.passable(opened)
        sx, sy = self.spot("spawn")
        seen = np.zeros_like(ok)
        links = {}
        if use_crossings:
            for c in self.crossings:
                links[tuple(c["from"])] = tuple(c["to"])
                links[tuple(c["to"])] = tuple(c["from"])
        q = deque()
        if ok[sy, sx]:
            q.append((sx, sy))
            seen[sy, sx] = True
        while q:
            x, y = q.popleft()
            nxt = [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
            if (x, y) in links:
                nxt.append(links[(x, y)])
            for a, b in nxt:
                if 0 <= a < self.w and 0 <= b < self.h and ok[b, a] and not seen[b, a]:
                    seen[b, a] = True
                    q.append((a, b))
        return seen

    def fill_unreachable(self):
        seen = self.flood(frozenset(self.realm["gk"]), use_crossings=False)
        lost = WALK[self.mat] & ~seen
        if lost.any():
            self.mat[lost] = ROCK if self.theme in ("desert", "volcano", "underwater") else FOREST
        return int(lost.sum())

    def verify(self):
        R, bad = self.realm, []
        ids = R["gatekeeperIds"]
        need = []
        for k in ("spawn", "bossAltar", "exitPortal", "backPortal"):
            if k in R:
                need.append((k, R[k]["x"], R[k]["y"], set(ids) if k in ("bossAltar", "exitPortal") else set()))
        for a in R["restAnchors"]:
            need.append((a["anchorId"], a["x"], a["y"], set(a.get("requiresGatekeepers", ()))))
        for c in R["chests"]:
            need.append((c["chestId"], c["x"], c["y"], set(c.get("requiresGatekeepers", ()))))
        for i, g in enumerate(ids):
            need.append((g, R["gk"][g]["x"], R["gk"][g]["y"], set(ids[:i])))
        full = self.flood(frozenset(ids))
        for name, x, y, req in need:
            if not self.flood(frozenset(req))[y, x]:
                bad.append(f"{name} ({x},{y}) không tới được khi hạ {sorted(req)}")
            last = max((ids.index(g) for g in req), default=-1)
            if last >= 0 and self.flood(frozenset(ids[:last]))[y, x]:
                bad.append(f"{name} ({x},{y}) vẫn tới được khi chưa hạ {ids[last]}")
            if req != set(ids[:last + 1]):
                bad.append(f"{name}: requiresGatekeepers phải là các Gác Cổng đầu liên tiếp")
        for i, g in enumerate(ids):
            beyond = full.sum() - self.flood(frozenset(ids[:i])).sum()
            if beyond < 60:
                bad.append(f"{g} không chặn gì ({beyond} ô)")
        for k in ("npcSlots", "loreSpots", "resourceNodes"):
            for o in R.get(k, ()):
                x, y = o["x"], o["y"]
                name = o.get("slotId") or o.get("loreId") or o.get("nodeId")
                if o.get("kind") == "fish":
                    near = any(0 <= x + a < self.w and 0 <= y + b < self.h and full[y + b, x + a]
                               for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                    if self.mat[y, x] != WATER or not near:
                        bad.append(f"{name} cá phải ở nước cạnh bờ")
                elif not full[y, x]:
                    bad.append(f"{name} ({x},{y}) không tới được")
        for x, y in R["wild"]:
            if not full[y, x] or GID[int(self.mat[y, x])] not in (1, 2, 3) or self.gate[y, x]:
                bad.append(f"đàn quái ({x},{y}) kẹt")
        for a in R["restAnchors"]:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if not full[a["y"] + dy, a["x"] + dx]:
                    bad.append(f"{a['anchorId']} bị vướng cạnh ({dx},{dy})")
            for g in R["gk"].values():
                if abs(a["x"] - g["x"]) + abs(a["y"] - g["y"]) < 9:
                    bad.append(f"{a['anchorId']} quá gần Gác Cổng")
        return bad

    def gids(self):
        out = np.array([[GID[int(v)] for v in row] for row in self.mat])
        out[self.gate] = 7
        return out


def _point(name, kind, x, y, **props):
    o = {"id": 0, "name": name, "type": kind, "point": True, "x": x * TILE + TILE // 2, "y": y * TILE + TILE // 2, "visible": True}
    if props:
        o["properties"] = [{"name": k, "type": "int" if isinstance(v, int) else "string", "value": v} for k, v in props.items()]
    return o


def build_objects(g: Grid) -> list[dict]:
    """Lớp landmarks: mọi điểm mốc của vùng (bản sao để xem trong Tiled; game đọc từ realms.ts)."""
    R, out = g.realm, []
    out.append(_point("spawn", "spawn", R["spawn"]["x"], R["spawn"]["y"]))
    out.append(_point(R["bossAltar"]["bossId"], "boss", R["bossAltar"]["x"], R["bossAltar"]["y"]))
    for k in ("exitPortal", "backPortal"):
        if k in R:
            out.append(_point(R[k]["toMapId"], k, R[k]["x"], R[k]["y"]))
    for key, kind, idk in (("restAnchors", "rest-anchor", "anchorId"), ("chests", "chest", "chestId"), ("npcSlots", "npc", "slotId"),
                           ("loreSpots", "lore", "loreId"), ("resourceNodes", "node", "nodeId")):
        out += [_point(o[idk], kind, o["x"], o["y"]) for o in R.get(key, ())]
    out += [_point(i, "gatekeeper", k["x"], k["y"]) for i, k in R["gk"].items()]
    out += vista_objects(g)
    out += fall_objects(g)
    return out


# thác băng (vùng tuyết) và thác dung nham (vùng lửa) không có bọt nước, nên không ghi object thác
FALL_THEMES = {"meadow", "desert", "underwater", "night", "aurora"}
# bản đồ có mép bắc là vách hay rìa đất: máy quay được nhìn vượt mép thấy trời (agent 6, thuộc tính cấp bản đồ horizon)
HORIZON_NORTH = {"07-aurora-zenith", "07-aurora-zenith-wilds"}


def fall_objects(g) -> list[dict]:
    """Thác: mỗi cụm ô nước nằm trên mặt vách là một hình chữ nhật type 'waterfall' (thân thác, bọt ở mép dưới)."""
    out = [{"id": 0, "name": f"{kind}_{i}", "type": kind, "x": x * TILE, "y": y * TILE, "width": w * TILE, "height": h * TILE, "visible": True}
           for i, (kind, x, y, w, h) in enumerate(getattr(g, "falls_extra", ()), 1)]   # thác vẽ tay (thác cát...)
    ring = getattr(g, "ring", None)
    if ring is None or g.theme not in FALL_THEMES:
        return out
    m = (g.mat == WATER) & ring
    seen = np.zeros_like(m)
    for y0, x0 in zip(*np.nonzero(m)):
        if seen[y0, x0]:
            continue
        todo, cells = [(x0, y0)], []
        seen[y0, x0] = True
        while todo:
            x, y = todo.pop()
            cells.append((x, y))
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                u, v = x + a, y + b
                if 0 <= u < g.w and 0 <= v < g.h and m[v, u] and not seen[v, u]:
                    seen[v, u] = True
                    todo.append((u, v))
        xs, ys = [int(c[0]) for c in cells], [int(c[1]) for c in cells]
        if len(cells) < 2:
            continue
        out.append({"id": 0, "name": f"waterfall_{len(out) + 1}", "type": "waterfall", "x": min(xs) * TILE, "y": min(ys) * TILE,
                    "width": (max(xs) - min(xs) + 1) * TILE, "height": (max(ys) - min(ys) + 2) * TILE, "visible": True})
    return out


def map_properties(g) -> list[dict]:
    return [{"name": "horizon", "type": "string", "value": "north"}] if g.map_id in HORIZON_NORTH else []


def vista_objects(g) -> list[dict]:
    """Điểm ngắm cảnh trong lớp landmarks: type 'vista', thuộc tính zoom (0.8–0.9) cho máy quay kéo ra."""
    out = []
    for v in getattr(g, "vistas", ()):
        o = _point(v["name"], "vista", v["x"], v["y"])
        o["properties"] = [{"name": "zoom", "type": "float", "value": v["zoom"]}]
        out.append(o)
    return out


def hazard_objects(g) -> list[dict]:
    """Lớp hazards: hình chữ nhật px, bội số 32 (hợp đồng 4.2)."""
    out = []
    for i, h in enumerate(getattr(g, "hazards", ()), 1):
        props = []
        if h["type"] == "push":
            props += [{"name": k, "type": "float", "value": float(h[k])} for k in ("dx", "dy")]
        if "periodMs" in h:
            props += [{"name": k, "type": "int", "value": int(h[k])} for k in ("periodMs", "offsetMs")]
        out.append({"id": 0, "name": f"hazard-{i}", "type": h["type"], "x": h["x0"] * TILE, "y": h["y0"] * TILE, "width": (h["x1"] - h["x0"] + 1) * TILE,
                    "height": (h["y1"] - h["y0"] + 1) * TILE, "visible": True, **({"properties": props} if props else {})})
    return out


FLAT = {GROUND: (120, 180, 90), TALL: (70, 130, 60), ROAD: (214, 184, 130), PLAZA: (190, 186, 178), BRIDGE: (150, 104, 60),
        STAIRS: (226, 214, 190), PAD: (255, 140, 60), ALTAR: (230, 60, 90), FOREST: (30, 80, 46), CLIFF: (104, 88, 78),
        WATER: (64, 130, 190), ROCK: (90, 84, 84), VOID: (24, 22, 44), SOLID: (70, 50, 40), FIELD: (170, 150, 70),
        ICE: (190, 220, 240)}


HAZARD_COL = {"slow": (150, 110, 60), "push": (220, 240, 255), "ice": (150, 220, 255), "thorns": (40, 110, 30), "rockfall": (120, 120, 120),
              "geyser": (255, 255, 255), "dark": (60, 30, 90), "heat": (255, 90, 30)}


def draw_extras(g, d, s):
    """Sơ đồ: khung bẫy theo loại, điểm ngắm cảnh (ngôi sao xanh)."""
    for h in getattr(g, "hazards", ()):
        c = HAZARD_COL.get(h["type"], (255, 0, 0))
        d.rectangle([h["x0"] * s, h["y0"] * s, (h["x1"] + 1) * s - 1, (h["y1"] + 1) * s - 1], outline=c, width=2)
        d.text((h["x0"] * s + 2, h["y0"] * s + 1), h["type"][:4], fill=c, stroke_width=1, stroke_fill=(0, 0, 0))
    for v in getattr(g, "vistas", ()):
        x, y = v["x"] * s + s // 2, v["y"] * s + s // 2
        d.polygon([(x, y - 9), (x + 3, y - 3), (x + 9, y), (x + 3, y + 3), (x, y + 9), (x - 3, y + 3), (x - 9, y), (x - 3, y - 3)], fill=(0, 255, 230), outline=(0, 0, 0))


def preview(g: Grid, path: Path, s: int = 10):
    from PIL import Image, ImageDraw
    img = np.array([[FLAT[int(v)] for v in row] for row in g.mat], np.float32)
    img *= (1 + 0.10 * g.lvl[..., None])
    img[g.gate] = (255, 40, 255)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((g.w * s, g.h * s), Image.Resampling.NEAREST)
    d = ImageDraw.Draw(im)
    def dot(x, y, col, txt):
        d.ellipse([x * s, y * s, x * s + s, y * s + s], fill=col, outline=(0, 0, 0))
        d.text((x * s + s, y * s - 2), txt, fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
    R = g.realm
    for k in ("spawn", "bossAltar", "exitPortal", "backPortal"):
        if k in R:
            dot(R[k]["x"], R[k]["y"], (255, 0, 0), k)
    for a in R["restAnchors"]:
        dot(a["x"], a["y"], (255, 150, 0), a["anchorId"][-8:])
    for c in R["chests"]:
        dot(c["x"], c["y"], (255, 240, 0), ("H" if c.get("hidden") else "C") + c["chestId"][-1])
    for i, k in R["gk"].items():
        dot(k["x"], k["y"], (255, 0, 255), i[-4:])
    for x, y in R["wild"]:
        dot(x, y, (160, 0, 0), "w")
    for k, col in (("npcSlots", (0, 255, 255)), ("loreSpots", (255, 255, 255))):
        for o in R.get(k, ()):
            dot(o["x"], o["y"], col, (o.get("slotId") or o.get("loreId"))[-1])
    for o in R.get("resourceNodes", ()):
        dot(o["x"], o["y"], (0, 255, 0), o["kind"][:2])
    for c in g.crossings:
        d.line([c["from"][0] * s + 5, c["from"][1] * s + 5, c["to"][0] * s + 5, c["to"][1] * s + 5], fill=(255, 255, 0), width=2)
    draw_extras(g, d, s)
    for x in range(0, g.w, 10):
        d.text((x * s, 0), str(x), fill=(255, 255, 255))
    for y in range(0, g.h, 10):
        d.text((0, y * s), str(y), fill=(255, 255, 255))
    im.save(path)


if __name__ == "__main__":
    import sys
    sys.modules.setdefault("map_grid", sys.modules[__name__])
    from map_layouts import LAYOUTS, build
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", default="")
    ap.add_argument("--preview", default="")
    a = ap.parse_args()
    for mid in LAYOUTS:
        if a.only and mid not in a.only.split(","):
            continue
        grid, lost = build(mid)
        bad = grid.verify()
        print(mid, f"{grid.w}x{grid.h}", "ô bỏ:", lost, "OK" if not bad else "")
        for b in bad:
            print("   -", b)
        if a.preview:
            preview(grid, Path(a.preview) / f"layout-{mid}.png")
