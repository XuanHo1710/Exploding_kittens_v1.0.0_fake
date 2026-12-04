"""Họa sĩ nền bản đồ vùng: vẽ mặt đất, đường, nước, vách đá, cầu, bậc thang rồi đặt cây và công trình.

Mỗi điểm ảnh giữ (vật liệu, sắc độ); màu chỉ tra bảng ở bước cuối nên cả vùng dùng chung một bảng màu và một nguồn sáng.

Ví dụ (từ gốc repo, gọi qua công cụ chính):
    python3 tools/expedition/redraw_realm_maps.py --only 01-dawn-meadow --preview-dir server/tmp/a2
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np
from PIL import Image

from map_brush import BAYER, Sprite, bayer, blur, dist_from, noise, shift, snap, to555
from map_grid import (ALTAR, BRIDGE, CLIFF, FIELD, FOREST, GROUND, ICE, PAD, PLAZA, ROAD, ROCK, SOLID, STAIRS, TALL, TILE, VOID,
                      WALK, WATER, Grid)
from map_palettes import THEMES

T = TILE
MATS = ["ground", "ground1", "ground2", "floor", "path", "plaza", "shore", "water", "cliff", "field", "ice", "tall", "plank",
        "stone", "void", "under", "accent", "leaf", "moss", "rose", "dusk", "trunk"]
MI = {n: i for i, n in enumerate(MATS)}
LAND = ["ground", "ground1", "ground2", "moss", "rose", "dusk", "ice"]   # nền đi được, nhận cỏ, hoa, sỏi
LAND_S = " ".join(LAND)
# nền riêng của 12 đảo mây: (vật liệu, lệch sắc độ, kiểu đáy đảo)
ISLES = {1: ("ground", .3, "cloud"), 2: ("rose", .2, "vine"), 3: ("dusk", .2, "spike"), 4: ("ground1", 0, "rock"), 5: ("moss", .2, "vine"),
         6: ("ground2", 0, "rock"), 7: ("ground", 0, "spike"), 8: ("ground1", .4, "cloud"), 9: ("ice", -.2, "icicle"), 10: ("moss", -1.2, "vine"),
         11: ("dusk", .8, "spike"), 12: ("rose", -.7, "cloud")}
FACE_H = 56   # chiều cao mặt vách (px)
SIDE_W = 25   # bề rộng sườn vách hai bên


def big_parts(m, least):
    """Giữ các mảng ô liền nhau có từ `least` ô."""
    out, seen = np.zeros_like(m), np.zeros_like(m)
    for y, x in zip(*np.nonzero(m)):
        if seen[y, x]:
            continue
        part, q = [], [(y, x)]
        seen[y, x] = True
        while q:
            a, b = q.pop()
            part.append((a, b))
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < m.shape[0] and 0 <= d < m.shape[1] and m[c, d] and not seen[c, d]:
                    seen[c, d] = True
                    q.append((c, d))
        if len(part) >= least:
            for a, b in part:
                out[a, b] = True
    return out


class Painter:
    def __init__(self, g: Grid):
        self.g = g
        self.P = THEMES[g.theme]
        self.W, self.H = g.w * T, g.h * T
        self.seed = sum(g.map_id.encode())
        self.rng = np.random.default_rng(self.seed)
        self.mat = np.zeros((self.H, self.W), np.uint8)
        self.tone = np.zeros((self.H, self.W), np.float32)
        self.by = bayer(self.H, self.W)
        self.n_wob = noise(self.H, self.W, 15, self.seed + 1, 2) - 0.5
        self.n_big = noise(self.H, self.W, 170, self.seed + 2, 3) - 0.5
        self.n_mid = noise(self.H, self.W, 46, self.seed + 3, 2) - 0.5
        self.n_fine = noise(self.H, self.W, 9, self.seed + 4) - 0.5
        self.decals: list[tuple] = []
        self.ramps = np.zeros((len(MATS), 8, 3), np.uint8)
        for n, i in MI.items():
            r = self.P.get(n)
            if r is not None:
                idx = np.round(np.linspace(0, len(r) - 1, 8)).astype(int)
                self.ramps[i] = r[idx]

    # ---- mặt nạ
    def up(self, m, wob=0.34, thr=0.5):
        im = Image.fromarray(m.astype(np.float32), "F").resize((self.W, self.H), Image.Resampling.BILINEAR)
        return np.asarray(im) + self.n_wob * wob > thr

    def mask(self, *mats, **k):
        return self.up(np.isin(self.g.mat, mats), **k)

    def stroke(self, pts, width):
        """Nét đường mượt ở cỡ px."""
        m = np.zeros((self.H, self.W), bool)
        step = pts[::2] if len(pts) > 40 else pts
        for x, y in step:
            cx, cy, r = (x + .5) * T, (y + .5) * T, width * T / 2
            x0, x1 = max(0, int(cx - r - 8)), min(self.W, int(cx + r + 9))
            y0, y1 = max(0, int(cy - r - 8)), min(self.H, int(cy + r + 9))
            if x0 >= x1 or y0 >= y1:
                continue
            yy, xx = np.mgrid[y0:y1, x0:x1]
            m[y0:y1, x0:x1] |= np.hypot(xx - cx, yy - cy) + self.n_wob[y0:y1, x0:x1] * 14 < r
        return m

    def grid32(self):
        """Toạ độ điểm ảnh (hàng, cột) kiểu số nguyên 32 bit."""
        y = np.broadcast_to(np.arange(self.H, dtype=np.int32)[:, None], (self.H, self.W))
        x = np.broadcast_to(np.arange(self.W, dtype=np.int32)[None, :], (self.H, self.W))
        return y, x

    def set(self, m, mat, tone):
        self.mat[m] = MI[mat]
        self.tone[m] = tone[m] if isinstance(tone, np.ndarray) else tone

    def stamp(self, pos, pattern, only):
        """Dấu nhỏ làm lệch sắc độ: pos (N,2) y,x; pattern [(dx,dy,dt)]."""
        if not len(pos):
            return
        ok = np.isin(np.arange(len(MATS)), [MI[o] for o in only])
        for dx, dy, dt in pattern:
            y, x = pos[:, 0] + dy, pos[:, 1] + dx
            k = (y >= 0) & (y < self.H) & (x >= 0) & (x < self.W)
            y, x = y[k], x[k]
            k = ok[self.mat[y, x]]
            self.tone[y[k], x[k]] += dt

    def jitter(self, cell, mask=None, prob=1.0, seed=0):
        """Lưới rung: điểm cách đều nhau, lọc theo mặt nạ (và xác suất, có thể là mảng)."""
        r = np.random.default_rng(self.seed * 13 + seed)
        ys, xs = np.mgrid[0:self.H // cell, 0:self.W // cell]
        y = (ys * cell + r.integers(0, cell, ys.shape)).ravel()
        x = (xs * cell + (ys % 2) * (cell // 2) + r.integers(0, cell, xs.shape)).ravel()
        k = (x < self.W) & (y < self.H)
        y, x = y[k], x[k]
        k = r.random(len(y)) < (prob[y, x] if isinstance(prob, np.ndarray) else prob)
        if mask is not None:
            k &= mask[y, x]
        p = np.stack([y[k], x[k]], 1)
        return p[np.argsort(p[:, 0], kind="stable")]

    def dots(self, pos, pattern, cols, seed=0, on=LAND_S):
        """Chi tiết có màu riêng (hoa, sỏi): pattern [(dx,dy,i)] với i chọn trong bộ màu của từng điểm."""
        r = np.random.default_rng(self.seed + seed)
        pick = r.integers(0, len(cols), len(pos))
        self.decals.append((pos, pattern, cols, pick, on))

    # ---- mặt đất
    def base(self):
        g, t = self.g, 2.9 + self.n_big * 2.6 + self.n_mid * 1.5 + self.n_fine * 0.5 + self.by * 0.55
        lv = np.asarray(Image.fromarray(g.lvl.astype(np.float32), "F").resize((self.W, self.H), Image.Resampling.NEAREST))
        t = t + np.minimum(lv, 2) * 0.35
        self.set(np.ones_like(self.mat, bool), "ground", t)
        for v, n in ((1, "ground1"), (2, "ground2")):
            m = self.up(g.var == v, wob=0.9) if (g.var == v).any() else None
            if m is not None:
                soft = blur(m.astype(np.float32), 8)
                self.set(soft + self.by * 0.35 + self.n_fine * 0.2 > 0.5, n, t)
        v1 = noise(self.H, self.W, 150, self.seed + 5, 3) + self.by * 0.10
        v2 = noise(self.H, self.W, 190, self.seed + 6, 3) + self.by * 0.10
        if g.theme != "desert":
            self.set((v1 > 0.60) & (self.mat == MI["ground"]), "ground1", t + 0.3)
        self.set((v2 > 0.63) & (self.mat == MI["ground"]), "ground2", t)
        for k, (mat, dt, _) in ISLES.items():
            m = self.up(g.isle == k, wob=0.6) if (g.isle == k).any() else None
            if m is not None:
                self.set(m & np.isin(self.mat, [MI["ground"], MI["ground1"], MI["ground2"]]), mat, t + dt)
        fl = blur(self.mask(FOREST, ROCK, wob=0.5, thr=0.42).astype(np.float32), 5) > 0.5
        if g.isle.any():
            self.tone[fl] -= 0.9
        else:
            self.set(fl, "floor", 3.2 + self.n_mid * 2.2 + self.n_fine + self.by * 0.9)
        edge = blur(fl.astype(np.float32), 9)
        ring = ~fl & (edge > 0.10)
        self.tone[ring] -= (edge[ring] * 2.2 + self.by[ring] * 0.8)

    def grass_marks(self):
        th = self.g.theme
        land = LAND
        any_g = np.isin(self.mat, [MI[o] for o in land])
        if th in ("meadow", "night", "underwater"):
            dens = np.clip(0.28 + self.n_mid * 1.6, 0.03, 0.95)
            a = [(0, 0, -1.4), (0, -1, -1.1), (0, -2, -0.6), (0, -3, 0.7), (-1, 0, -1), (-2, -1, -1), (-2, -2, 0.4), (2, 0, -1), (2, -1, -1),
                 (3, -2, -0.4), (3, -3, 0.9), (1, 0, -1.2), (-3, -3, 0.8)]
            b = [(0, 0, -1.2), (1, -1, -0.9), (1, -2, -0.3), (2, -3, 0.9), (-1, -1, -0.9), (-2, -2, 0.5), (3, 0, -0.9), (4, -1, 0.5), (2, 0, -1)]
            c = [(0, 0, -0.9), (1, 0, -0.9), (0, -1, 0.6), (2, -1, 0.6), (3, 0, -0.7)]
            for i, pat in enumerate((a, b, c)):
                self.stamp(self.jitter((15, 13, 11)[i], any_g, dens, 20 + i), pat, land)
        elif th in ("snow", "aurora"):
            drift = [(x, 0, 0.9 if x < 9 else 0.5) for x in range(0, 12)] + [(x, 1, -0.8) for x in range(2, 14)] + [(x, -1, 0.5) for x in range(3, 8)]
            self.stamp(self.jitter(30, any_g, np.clip(0.4 + self.n_mid * 1.5, 0.05, 0.9), 21), drift, land)
            self.stamp(self.jitter(9, any_g, 0.25, 22), [(0, 0, 1.4)], land)
            self.stamp(self.jitter(13, any_g, 0.2, 23), [(0, 0, -1.0), (1, 0, -0.8)], land)
            if th == "snow":
                self.snow_drifts(any_g)
        elif th == "desert":
            # gợn cát: dải lượn theo nhiễu
            yy, xx = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
            ph = (yy + xx * 0.35 + self.n_big * 90 + self.n_mid * 22) / 11.0
            f = ph - np.floor(ph)
            amp = np.clip(self.n_big * 3 + 0.65, 0.1, 1.0)
            sand = self.mat == MI["ground"]
            self.tone[sand] += (np.where(f < 0.16, -0.9, np.where(f < 0.34, 0.65, 0)) * amp)[sand]
            self.stamp(self.jitter(13, any_g, 0.3, 22), [(0, 0, -1.0), (1, 0, 0.8)], land)
            gr = self.mat == MI["ground1"]
            a = [(0, 0, -1.4), (0, -1, -1.0), (0, -2, 0.6), (-1, -1, -0.9), (-2, -2, 0.5), (2, -1, -0.8), (3, -3, 0.8), (1, 0, -1)]
            self.stamp(self.jitter(12, gr, 0.6, 24), a, land)
        else:  # tro núi lửa
            crack = np.abs(noise(self.H, self.W, 40, self.seed + 60, 2) - 0.5) < 0.012
            m = crack & any_g
            self.tone[m] -= 1.8
            self.tone[shift(m, 1, 0) & any_g & ~m] += 0.8
            self.stamp(self.jitter(10, any_g, 0.3, 22), [(0, 0, -1.0), (1, 0, -0.6), (0, -1, 0.9)], land)
            self.stamp(self.jitter(22, any_g, 0.4, 23), [(0, 0, -1.4), (1, 0, -1.4), (2, 0, -1), (0, -1, 0.6), (1, -1, 1.1), (2, -1, 0.5), (3, 0, -0.8)], land)

    def snow_drifts(self, land):
        """Đụn tuyết thấp, vết gió và dấu chân cho bãi tuyết trống."""
        g, r = self.g, np.random.default_rng(self.seed + 211)
        open_ = blur(np.asarray(Image.fromarray((np.isin(g.mat, (GROUND,)) & ~g.keep & ~g.ring).astype(np.float32), "F").resize((self.W, self.H), Image.Resampling.BILINEAR)), 14) > .80
        taken = []
        for y, x in self.jitter(74, open_ & land, .85, 212):
            rx, ry = r.integers(30, 72), r.integers(11, 20)
            if any(abs(x - a) < (rx + c) * .85 and abs(y - b) < ry + d + 10 for a, b, c, d in taken):
                continue
            taken.append((x, y, rx, ry))
            x0, x1, y0, y1 = max(0, x - rx - 4), min(self.W, x + rx + 5), max(0, y - ry - 6), min(self.H, y + ry + 8)
            yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            u, v = (xx - x) / rx, (yy - y) / ry
            bend = v + .55 * u * u - .2 + self.n_wob[y0:y1, x0:x1] * .5
            m = (np.abs(u) < 1) & (bend > -.75) & (bend < .85 * np.sqrt(np.clip(1 - u * u, 0, 1)))
            m &= land[y0:y1, x0:x1]
            t = self.tone[y0:y1, x0:x1]
            k = np.clip((bend + .75) / 1.5, 0, 1)
            t[m] += (1.7 - k * 2.5 - u * .5)[m] * np.clip(1.2 - np.abs(u), .2, 1)[m]
            low = shift(m, 5, 4) & ~m & land[y0:y1, x0:x1]
            t[low] -= .9
            t[m & ~shift(m, 2, 0)] += .9
        for path in getattr(g, "trails", ()):    # dấu chân so le hai bên
            p = np.array([(a * T + 16, b * T + 16) for a, b in path], float)
            seg = np.hypot(*np.diff(p, axis=0).T)
            pos, side = 0.0, 1
            while pos < seg.sum():
                i, q = 0, pos
                while q > seg[i]:
                    q -= seg[i]
                    i += 1
                d = (p[i + 1] - p[i]) / seg[i]
                cx, cy = p[i] + d * q + np.array([-d[1], d[0]]) * 4 * side
                cx, cy = int(cx), int(cy)
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        if dx * dx + dy * dy * 1.6 <= 5 and 0 <= cy + dy < self.H and 0 <= cx + dx < self.W and land[cy + dy, cx + dx]:
                            self.tone[cy + dy, cx + dx] += -2.3 if dy < 2 else 1.2
                side, pos = -side, pos + 13

    def flower_marks(self):
        g, P = self.g, self.P
        gr = np.isin(self.mat, [MI[o] for o in LAND])
        patch = noise(self.H, self.W, 110, self.seed + 70, 2)
        dens = np.clip((patch - 0.56) * 5, 0, 1)
        fl = [(0, 0, 0), (-1, 0, 0), (1, 0, 0), (0, -1, 0), (0, 1, 0)]
        small = [(0, 0, 0), (1, 0, 0), (0, 1, -1)]
        if g.theme in ("meadow", "night", "aurora", "underwater"):
            if g.theme == "meadow":   # hoa to hơn: tròn 5 điểm ảnh có nhụy
                fl = [(a, b, 0) for a in (-1, 0, 1) for b in (-1, 0, 1)] + [(0, -2, 0), (-2, 0, 0), (2, 0, 0), (0, 2, -1), (1, 2, -1), (2, 1, -1)]
            p = self.jitter(13 if g.theme == "meadow" else 11, gr, dens * (0.72 if g.theme == "meadow" else 0.85), 31)
            self.stamp(p, [(0, 2, -1.5), (0, 3, -1.2), (1, 3, -1), (-1, 2, -0.8), (-1, 4, -.7)], LAND)
            hue = noise(self.H, self.W, 90, self.seed + 72)
            F = P["flowers"]
            kind = np.clip(((hue - .2) / .6 * len(F)).astype(int), 0, len(F) - 1)[p[:, 0], p[:, 1]]
            mix = np.random.default_rng(self.seed + 73).random(len(p)) < .18
            kind = np.where(mix, (kind + 1) % len(F), kind)
            for k in range(len(F)):
                q = p[kind == k]
                if len(q):
                    self.dots(q, fl, [F[k]], 31)
                    self.dots(q, [(1, 1, -1), (0, 1, -1)], [F[k]], 31)
                    self.dots(q, [(0, 0, -2)], [F[k]], 31)
            self.dots(self.jitter(48, gr, 0.22, 32), small, P["flowers"], 32)
        elif g.theme == "desert":
            self.dots(self.jitter(24, self.mat == MI["ground1"], 0.4, 31), fl, P["flowers"], 31)
            self.dots(self.jitter(46, gr, 0.25, 33), [(0, 0, 0), (1, 0, 0)], [tuple(c) for c in P["stone"][4:7]], 33)
        elif g.theme == "volcano":
            p = self.jitter(26, gr, 0.22, 31)
            self.dots(p, [(0, 0, 0)], P["flowers"][:3], 31)
        elif g.theme == "snow":
            p = self.jitter(19, gr, dens * 0.3, 31)
            self.dots(p, small, P["flowers"], 31)
        # sỏi nhỏ
        p = self.jitter(40, gr, 0.3, 35)
        s = P["stone"]
        self.dots(p, [(0, 0, 0), (1, 0, 0), (2, 0, 0), (3, 0, 0), (0, -1, 1), (1, -1, 2), (2, -1, 1), (1, -2, 2), (0, 1, 3), (1, 1, 3), (2, 1, 3), (3, 1, 3)],
                  [(tuple(s[3]), tuple(s[4]), tuple(s[6]), tuple(s[0]))], 35)

    def tall_grass(self):
        """Cỏ cao: từng khóm vẽ theo hàng từ sau ra trước nên nhìn ra lớp, không phải mảng nhiễu."""
        m = blur(self.up(self.g.mat == TALL, wob=1.0).astype(np.float32), 5) > 0.5
        block = ~np.isin(self.mat, [MI["ground"], MI["ground1"], MI["ground2"]])
        m &= ~block
        if not m.any():
            return
        self.set(m, "tall", 1.6 + self.n_mid * 1.0 + self.by * 0.8)
        edge = blur(m.astype(np.float32), 5)
        sh = ~m & ~block & (edge > 0.12)
        self.tone[sh] -= 1.0
        th = self.g.theme
        pats = []
        for k in range(4):
            r = random.Random(f"tall{th}{k}")
            pat = []
            for b in range(7):
                bx, hh, lean = -7 + b * 2 + r.randint(0, 1), r.randint(8, 14) - abs(b - 3), r.uniform(-0.35, 0.35) + (b - 3) * 0.10
                for i in range(hh):
                    x = round(bx + lean * i * (0.4 + i / hh))
                    tone = 1.2 + 4.2 * i / hh + (0.6 if b % 3 == 0 else 0)
                    pat.append((x, -i, tone))
                    if i < hh * 0.55:
                        pat.append((x + 1, -i, tone - 1.0))
            pats.append(pat)
        pos = self.jitter(9, m, 0.92, 41)
        r = np.random.default_rng(self.seed + 42)
        pick = r.integers(0, 4, len(pos))
        var = r.uniform(-0.7, 0.7, len(pos))
        ok = ~np.isin(self.mat, [MI[x] for x in ("water", "cliff", "plank", "stone", "path", "plaza")])
        rows = pos[:, 0] // 9
        for row in np.unique(rows):
            for k in range(4):
                s = (rows == row) & (pick == k)
                if not s.any():
                    continue
                p, v = pos[s], var[s]
                for dx, dy, tn in pats[k]:
                    y, x = p[:, 0] + dy, p[:, 1] + dx
                    q = (y >= 0) & (x >= 0) & (x < self.W)
                    y2, x2 = y[q], x[q]
                    q2 = ok[y2, x2]
                    self.mat[y2[q2], x2[q2]] = MI["tall"]
                    self.tone[y2[q2], x2[q2]] = tn + v[q][q2]

    def roads(self):
        g = self.g
        for mat, name in ((ROAD, "path"), (PLAZA, "plaza")):
            m = np.zeros((self.H, self.W), bool)
            cover = np.zeros((g.h, g.w), bool)
            for pts, width, rm in g.roads:
                if rm == mat:
                    m |= self.stroke(pts, width - 0.15)
                    cover |= self._cover(pts, width + 0.9)
            for sp in g.spans:
                horiz = sp.axis == "h"
                wd = (sp.y1 - sp.y0 + 1) if horiz else (sp.x1 - sp.x0 + 1)
                mx, my = (sp.x0 + sp.x1) / 2, (sp.y0 + sp.y1) / 2
                for k in (-1, 1):
                    ex, ey = (mx + k * ((sp.x1 - sp.x0 + 1) / 2 + .4), my) if horiz else (mx, my + k * ((sp.y1 - sp.y0 + 1) / 2 + .4))
                    tx, ty = int(round(ex)), int(round(ey))
                    if 0 <= tx < g.w and 0 <= ty < g.h and g.mat[ty, tx] == mat:
                        q = [(ex + (k * u if horiz else 0), ey + (0 if horiz else k * u)) for u in np.arange(0, 2.4, .3)]
                        m |= self.stroke(q, wd - .35)
                        cover |= self._cover(q, wd + 1)
            rest = np.isin(g.mat, (mat, PAD, ALTAR) if mat == ROAD or g.theme in ("night", "aurora", "underwater") else (mat, ALTAR)) & ~cover
            rest = big_parts(rest, 16)
            if rest.any():
                grow = rest.copy()
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                    grow |= shift(rest, dy, dx)
                m |= self.up(rest | (grow & (g.mat == mat)), wob=0.7, thr=0.46)
            solid = self.mask(WATER, VOID, CLIFF, wob=0.2, thr=0.62)
            m &= ~solid
            if not m.any():
                continue
            if name == "plaza":
                self.paving(m)
            else:
                self.dirt(m)

    def _cover(self, pts, width):
        g, out = self.g, np.zeros((self.g.h, self.g.w), bool)
        r = width / 2
        for x, y in pts:
            x0, x1, y0, y1 = max(0, int(x - r - 1)), min(g.w, int(x + r + 2)), max(0, int(y - r - 1)), min(g.h, int(y + r + 2))
            if x0 < x1 and y0 < y1:
                out[y0:y1, x0:x1] |= np.hypot(g.xx[y0:y1, x0:x1] - x, g.yy[y0:y1, x0:x1] - y) <= r
        return out

    def dirt(self, m):
        t = 4.1 + self.n_mid * 1.9 + self.n_fine * 0.9 + self.by * 0.8
        b = blur(m.astype(np.float32), 5)
        out = ~m & (b > 0.16) & np.isin(self.mat, [MI[x] for x in ("ground", "ground1", "ground2", "floor")])
        self.tone[out] -= 0.9
        self.set(m, "path", t)
        e = m & (b < 0.86)
        self.tone[e] -= (0.86 - b[e]) * 3.4
        up_edge = m & ~shift(m, 2, 0)        # mép trên khuất sáng
        self.tone[up_edge] -= 1.3
        lit = m & ~shift(m, -2, 0)           # mép dưới bắt sáng
        self.tone[lit] += 0.4
        inner = m & (b > 0.95)
        self.stamp(self.jitter(12, inner, 0.5, 51), [(0, 0, -1.0), (1, 0, -0.8)], ["path"])
        self.stamp(self.jitter(21, inner, 0.5, 52), [(0, 0, -1.3), (1, 0, -1.3), (2, 0, -1.3), (0, -1, 0.6), (1, -1, 1.1), (2, -1, 0.5)], ["path"])
        self.stamp(self.jitter(17, inner, 0.4, 53), [(x, 0, 0.6) for x in range(5)], ["path"])
        # cỏ lấn mép đường
        gm = ["path"]
        near = m & (b < 0.80)
        for i, (c, pr) in enumerate(((7, 0.55), (11, 0.6))):
            p = self.jitter(c, near, pr, 55 + i)
            src = self.mat.copy() if False else None
            for dx, dy, dt in [(0, 0, 2.0), (0, -1, 2.6), (1, -1, 3.2), (1, -2, 3.8), (-1, -1, 2.4), (-2, -2, 3.6), (2, 0, 2.0)]:
                y, x = p[:, 0] + dy, p[:, 1] + dx
                k = (y >= 0) & (y < self.H) & (x >= 0) & (x < self.W)
                y, x = y[k], x[k]
                k = self.mat[y, x] == MI["path"]
                self.mat[y[k], x[k]] = MI["ground"]
                self.tone[y[k], x[k]] = dt

    def paving(self, m):
        th = self.g.theme
        t = 4.0 + self.n_mid * 1.5 + self.by * 0.7
        f32 = np.float32
        yy, xx = self.grid32()
        bw, bh = {"night": (14, 10), "aurora": (22, 22), "desert": (26, 16), "volcano": (24, 24), "underwater": (22, 14), "snow": (20, 14)}.get(th, (18, 12))
        wx, wy = xx + (self.n_mid * 5).astype(np.int32), yy + (np.roll(self.n_mid, 40, 1) * 5).astype(np.int32)
        row = wy // bh
        ox = wx + (row % 2) * (bw // 2)
        col = ox // bw
        hsh = ((row * 73 + col * 151 + row * col * 7) % 13).astype(f32) / 13 - f32(0.5)
        fx, fy = ox % bw, wy % bh
        t = t + hsh * 1.6
        joint = (fx == 0) | (fy == 0)
        t = np.where(joint, t - f32(1.9), t)
        t = np.where((fy == 1) & (fx > 0) | (fx == 1) & (fy > 0), t + f32(0.7), t)
        t = np.where((fy == bh - 1) | (fx == bw - 1), t - f32(0.5), t)
        chip = noise(self.H, self.W, 26, self.seed + 81, 2)
        worn = chip > 0.67
        b = blur(m.astype(np.float32), 6)
        ragged = m & ((b > 0.62) | (hsh > -0.2)) & ~(worn & (b < 0.98) & (th not in ("night",)))
        out = ~m & (b > 0.16) & np.isin(self.mat, [MI[x] for x in ("ground", "ground1", "ground2", "floor")])
        self.tone[out] -= 0.8
        self.set(ragged, "plaza", t)
        e = ragged & ~shift(ragged, -2, 0)
        self.tone[e] -= 1.2
        e = ragged & ~shift(ragged, 2, 0)
        self.tone[e] += 0.6

    def fields(self):
        g = self.g
        m0 = g.mat == FIELD
        if not m0.any():
            return
        m = self.up(m0, wob=0.10, thr=0.42)
        yy, xx = self.grid32()
        f = yy % 16
        t = 3.0 + self.n_fine * 1.4 + np.where(f < 3, -1.8, np.where(f < 6, 1.0, np.where(f > 12, -0.8, 0))) + self.by * 0.5
        b = blur(m.astype(np.float32), 4)
        self.tone[~m & (b > 0.1)] -= 0.8
        self.set(m, "field", t)
        # cây trồng
        pos = []
        for y in range(12, self.H, 32):
            for x in range(8, self.W, 16):
                if y + 8 < self.H and m[y, x] and m[y + 6, x] and m[y - 8, x] and (x * 7 + y * 3) % 13 > 1:
                    pos.append((y + 4, x + (x * y) % 3 - 1))
        pos = np.array(pos).reshape(-1, 2)
        kind = (pos[:, 1] // 300 + pos[:, 0] // 150) % 3
        L, A = [tuple(c) for c in self.P["leaf2"]], [tuple(c) for c in self.P["accent"]]
        F, G = self.P["flowers"], [tuple(c) for c in self.P["leaf"]]
        wheat = [(dx, -y, (0 if y < 5 else 1)) for dx in (-4, -1, 2, 5) for y in range(0, 11)] + [(dx + o, -y, 2 + (y + o) % 2) for dx in (-4, -1, 2, 5) for y in range(9, 17) for o in (-1, 0, 1) if not (o and y % 3 == 0)]
        cab = [(x, -y, 2 if x * x + (y - 5) ** 2 < 14 and x < 1 and y > 4 else 1 if x * x + (y - 5) ** 2 < 26 else 0) for x in range(-7, 8) for y in range(0, 11) if (x / 7.0) ** 2 + ((y - 5) / 5.4) ** 2 <= 1] + [(0, -6, 3), (-1, -7, 3), (1, -5, 3), (2, -7, 3)]
        bean = [(0, -y, 0) for y in range(0, 12)] + [(dx, -dy, 1 + (dx < 0)) for dx, dy in ((-2, 4), (-3, 5), (-4, 5), (2, 4), (3, 5), (4, 6), (-2, 8), (-3, 9), (2, 9), (3, 10), (-1, 11), (1, 12), (0, 13), (-4, 6), (4, 5), (-3, 8), (3, 9))] + [(-3, -3, 3), (-3, -4, 3), (-2, -3, 3), (3, -7, 3), (4, -7, 3), (3, -6, 3), (-2, -10, 3), (-1, -10, 3)]
        sets = [((L[2], L[4], A[4], A[6]), wheat), ((G[1], G[3], G[5], G[6]), cab), ((G[1], G[3], G[5], F[1]), bean)]
        for k, (cols, pat) in enumerate(sets):
            p = pos[kind == k]
            if len(p):
                self.decals.append((p, pat, [cols], np.zeros(len(p), int), "field"))

    def ice(self):
        if not (self.g.mat == ICE).any():
            return
        m = self.mask(ICE, wob=0.5)
        t = 5.0 + self.n_big * 2.2 + self.n_mid * 1.2 + self.by * 0.8
        b = blur(m.astype(np.float32), 12)
        t = t + (1 - b) * 1.6
        self.set(m, "ice", t)
        cr = np.abs(noise(self.H, self.W, 70, self.seed + 61, 3) - 0.5) < 0.008
        c = cr & m
        self.tone[c] -= 2.4
        self.tone[shift(c, 1, 1) & m & ~c] += 1.6
        streak = [(i, -i, 0.9) for i in range(9)] + [(i + 1, -i, 0.9) for i in range(6)] + [(i + 7, -i, 0.7) for i in range(6)]
        self.stamp(self.jitter(46, m & (b > 0.97), 0.5, 62), streak, ["ice"])
        e = m & ~shift(m, 3, 0)
        e[:3] = False                       # băng chạy ra ngoài mép bản đồ thì không có bờ
        self.tone[e] = 1.6
        e2 = m & ~shift(m, 5, 0) & ~e
        e2[:5] = False
        self.tone[e2] = 3.0

    # ---- nước, dung nham, vực
    def liquid(self):
        g, th = self.g, self.g.theme
        if not (g.mat == WATER).any():
            return
        m = self.up(np.isin(g.mat, (WATER,)) | self._under_span(("bridge",), WATER), wob=0.42)
        pools = getattr(g, "pools", [])
        if th == "night":
            m = self.up(np.isin(g.mat, (WATER,)) | self._under_span(("bridge",), WATER), wob=0.07)
        yy0, xx0 = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        kerb = np.zeros_like(m)
        for cx, cy, rx, ry in pools:   # hồ xây: vẽ đúng hình elip
            px, py = (cx + .5) * T, (cy + .5) * T
            box = (np.abs(xx0 - px) < rx * T + 60) & (np.abs(yy0 - py) < ry * T + 60)
            e = np.hypot((xx0 - px) / (rx * T), (yy0 - py) / (ry * T))
            m = np.where(box, e <= 1, m)
            kerb |= box & (e > 1) & (e <= 1 + 13 / (ry * T))
        self.water_mask = m
        land = ~m
        lava, abyss = th == "volcano", th == "underwater"
        # bờ
        b_out = blur(m.astype(np.float32), 7)
        ring = land & (b_out > (0.20 if not abyss else 0.24)) & ~np.isin(self.mat, [MI["plank"]])
        ring &= b_out + self.n_fine * 0.25 > 0.22
        if th not in ("night",):
            self.set(ring, "shore", 3.6 + self.n_fine * 2 + self.by * 0.8 - (b_out - 0.2) * 3.2)
        else:
            self.tone[ring] -= 1.0
        # độ sâu
        wide = blur(m.astype(np.float32), 22)
        near = blur(m.astype(np.float32), 9)
        depth = np.clip((wide - 0.5) * 2, 0, 1) * 0.75 + np.clip((near - 0.5) * 2, 0, 1) * 0.25
        if lava:
            t = 2.6 + depth * 3.6 + self.n_big * 2.0 + self.n_mid * 1.6 + self.by * 0.9
            plates = noise(self.H, self.W, 34, self.seed + 91, 2)
            crust = (plates < 0.42) & (depth < 0.85)
            t = np.where(crust, t - 2.6, t)
            t = np.where(shift(crust, -1, 0) & ~crust, t + 1.4, t)
        elif abyss:
            t = 5.2 - depth * 4.6 + self.n_big * 1.0 + self.by * 0.9
        else:
            t = 5.4 - depth * 3.4 + self.n_big * 1.4 + self.n_mid * 0.6 + self.by * 0.6
        self.set(m, "water", t)
        # bờ bắc có mặt đất đứng (độ cao)
        d = dist_from(land, 0, 1, 99)
        bank_h = {"volcano": 16, "underwater": 22, "night": 18, "snow": 9}.get(th, 11)
        bank = m & (d <= bank_h + (self.n_wob * 6).astype(int))
        v = d / bank_h
        bt = 3.6 - v * 2.6 + np.where((np.mgrid[0:self.H, 0:self.W][1] + (self.n_wob * 18).astype(int)) % 13 < 2, -1.0, 0) + self.n_fine * 1.6
        bmat = "stone" if th == "night" else "cliff" if th in ("volcano", "underwater", "snow") else "shore"
        self.set(bank, bmat, bt)
        if bmat == "shore":
            self.tone[bank] -= 0.8
        if th == "night":
            yy, xx = np.mgrid[0:self.H, 0:self.W]
            self.tone[bank & ((d % 9 == 0) | ((xx + (d // 9) * 9) % 20 == 0))] -= 1.4
            self.tone[bank & (d == 1)] = 6.5
        self.tone[bank & (d <= 1)] += 1.4
        for cx, cy, rx, ry in pools:   # bờ đá quanh hồ: viên đá xếp vòng, mặt trên sáng
            px, py = (cx + .5) * T, (cy + .5) * T
            e = np.hypot((xx0 - px) / (rx * T), (yy0 - py) / (ry * T))
            k = kerb & (np.abs(xx0 - px) < rx * T + 60) & (np.abs(yy0 - py) < ry * T + 60)
            ang = np.arctan2((yy0 - py) / ry, (xx0 - px) / rx)
            seg = (ang + math.pi) / (2 * math.pi) * 34
            hs = ((np.floor(seg).astype(int) * 37) % 11) / 11 - .5
            kt = 5.2 + hs * 1.2 - (xx0 - px) / (rx * T) * .9 + self.by * .4
            kt = np.where(seg % 1 < .09, 1.6, kt)
            kt = np.where(e < 1 + 3 / (ry * T), 6.8, np.where(e > 1 + 11 / (ry * T), 2.0, kt))
            self.set(k, "stone", kt)
            self.tone[~m & ~kerb & (e < 1 + 22 / (ry * T)) & (e > 1)] -= 1.0
        water = m & ~bank
        under = water & shift(bank, 3, 0)
        self.tone[under] += -1.8 if not lava else 1.0
        # bọt sóng
        if lava:
            e = water & ~(shift(water, 3, 0) & shift(water, -3, 0) & shift(water, 0, 3) & shift(water, 0, -3))
            self.tone[e] = np.maximum(self.tone[e], 5.6 + self.n_fine[e] * 3)
            glow = land & (b_out > 0.06) & ~np.isin(self.mat, [MI["shore"]])
            self.tone[glow] += 0.3
        else:
            s = 2
            e = water & ~(shift(water, -s, 0) & shift(water, 0, s) & shift(water, 0, -s))
            e |= water & shift(bank, 1, 0)
            e &= self.n_mid + self.n_fine * 0.6 > (-0.22 if not abyss else 0.1)
            self.tone[e] = 7 if not abyss else 5.5
            e2 = water & ~(shift(water, -6, 0) & shift(water, 0, 6) & shift(water, 0, -6)) & ~(shift(water, -4, 0) & shift(water, 0, 4) & shift(water, 0, -4)) & ~e
            e2 = water & ~e & ~(shift(water, -5, 0) & shift(water, 0, 5) & shift(water, 0, -5))
            ring2 = e2 & (self.n_fine > 0.1) & (self.n_mid > -0.05)
            self.tone[ring2] += 1.2
        # gợn
        deep = water & (near > 0.97)
        if lava:
            self.stamp(self.jitter(30, deep, 0.6, 93), [(x, 0, 1.2) for x in range(8)] + [(x, 1, 0.7) for x in range(2, 11)], ["water"])
        elif abyss:
            self.stamp(self.jitter(34, deep, 0.4, 93), [(0, 0, 2.0), (1, 0, 1.2), (0, 1, 1.2)], ["water"])
            rays = noise(self.H, self.W, 60, self.seed + 94, 2)
            self.tone[water & (rays > 0.70)] += 0.8
        else:
            wave = [(x, 0, 1.3) for x in range(0, 7)] + [(x, 1, -0.5) for x in range(1, 9)] + [(x, -1, 0.7) for x in range(7, 11)]
            self.stamp(self.jitter(27, deep, 0.55, 93), wave, ["water"])
            self.stamp(self.jitter(23, deep, 0.35, 95), [(0, 0, 1.6), (1, 0, 1.6), (2, 0, 0.8)], ["water"])
            if th == "aurora" or th == "night":
                self.dots(self.jitter(19, deep, 0.25, 96), [(0, 0, 0)], self.P["flowers"], 96, "water")

    def _under_span(self, kinds, mat):
        """Ô dưới cầu tính là nước (để nước chảy liền dưới cầu)."""
        g, out = self.g, np.zeros((self.g.h, self.g.w), bool)
        for s in g.spans:
            if s.style.split(":")[0] in kinds:
                sub = (slice(s.y0, s.y1 + 1), slice(s.x0, s.x1 + 1))
                for y in range(s.y0, s.y1 + 1):
                    for x in range(s.x0, s.x1 + 1):
                        if s.axis == "h":
                            nb = [(s.y0 - 1, x), (s.y1 + 1, x)]
                        else:
                            nb = [(y, s.x0 - 1), (y, s.x1 + 1)]
                        if any(0 <= a < g.h and 0 <= b < g.w and g.mat[a, b] == mat for a, b in nb):
                            out[y, x] = True
        return out

    def voids(self):
        """Trời đêm dưới các đảo mây: sao, mây xa, mép đảo có đáy đá treo."""
        g = self.g
        if not (g.mat == VOID).any():
            return
        isle = ~self.up(np.isin(g.mat, (VOID,)) | self._under_span(("bridge",), VOID), wob=0.45)
        sky = ~isle
        cloud = noise(self.H, self.W, 230, self.seed + 101, 4)
        band = noise(self.H, self.W, 420, self.seed + 102, 2)
        yy, xx = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        wave = np.sin((xx * 0.45 + yy * 1.2 + band * 900) / 150.0)
        t = 1.4 + (cloud - 0.5) * 5.0 + wave * 0.8 + self.by * 1.0
        self.set(sky, "void", t)
        puff = sky & (cloud > 0.60) & (noise(self.H, self.W, 60, self.seed + 103, 3) > 0.46)
        self.tone[puff] += 1.2
        # đáy đá treo
        d = dist_from(isle, 0, 1, 400)
        depth = 34 + (noise(self.H, self.W, 40, self.seed + 104, 2) * 120) * np.clip(blur(isle.astype(np.float32), 30) * 1.4, 0.2, 1)
        und = sky & (d <= depth)
        v = np.clip(d / np.maximum(depth, 1), 0, 1)
        u = xx + self.n_wob * 26
        col = np.floor(u / 15).astype(int)
        hsh = ((col * 97) % 11) / 11.0
        ut = 5.2 - v * 4.6 + (hsh - 0.5) * 1.8 + self.n_fine * 1.4 + np.where(u % 15 < 2, -0.9, np.where(u % 15 < 4, 0.6, 0)) + self.by * 0.6
        self.set(und, "under", ut)
        und0, void_t, und = und, t, und.copy()
        lab = g.isle.copy()
        for _ in range(2):
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                q = np.roll(lab, (dy, dx), (0, 1))
                lab = np.where(lab == 0, q, lab)
        tid = lab[np.clip((yy.astype(int) - d.astype(int)) // T, 0, g.h - 1), np.clip(xx.astype(int) // T, 0, g.w - 1)]
        style = np.zeros(16, np.uint8)
        for k, v_ in ISLES.items():
            style[k] = ("rock", "cloud", "vine", "spike", "icicle").index(v_[2])
        sty = np.where(d < 400, style[tid], 0)
        lump = noise(self.H, self.W, 26, self.seed + 151, 2)
        for code, per, amp, mat in ((3, 38, 92, "under"), (4, 15, 58, "ice")):   # gai đá, băng nhọn treo ngược
            q = xx + self.n_wob * 10
            c = np.floor(q / per)
            f = np.abs(q / per - c - .5) * 2
            hh = ((c.astype(int) * 53) % 13) / 13.0
            dep = 12 + (1 - f) * amp * (.35 + .65 * hh)
            z = sky & (sty == code)
            und &= ~z | (d <= dep)
            m = z & (d <= dep)
            tt = 5.6 - d / np.maximum(dep, 1) * 3.0 + np.where(q / per - c < .5, .8, -1.3) + self.by * .5
            self.set(m, mat, tt)
            self.tone[m & (d > dep - 3)] = 1.4
        z = sky & (sty == 1)      # đảo nằm trên mây trắng: các búp tròn chồng nhau
        und &= ~z
        r_ = np.random.default_rng(self.seed + 152)
        bottom = np.argwhere(isle & ~shift(isle, -1, 0) & shift(z, -1, 0))
        for i, (py, px) in enumerate(sorted(map(tuple, bottom[::5].tolist()))):
            rr = int(r_.integers(12, 28))
            cy, cx = py + int(r_.integers(-2, 22)), px + int(r_.integers(-6, 7))
            a0, a1, b0, b1 = max(0, cy - rr), min(self.H, cy + rr + 1), max(0, cx - rr), min(self.W, cx + rr + 1)
            if a0 >= a1 or b0 >= b1:
                continue
            qx, qy = (xx[a0:a1, b0:b1] - cx) / rr, (yy[a0:a1, b0:b1] - cy) / (rr * .78)
            ball = (qx * qx + qy * qy < 1) & ~isle[a0:a1, b0:b1]
            self.mat[a0:a1, b0:b1][ball] = MI["shore"]
            self.tone[a0:a1, b0:b1][ball] = (5.6 - qx * 1.1 - qy * 2.2 + self.by[a0:a1, b0:b1] * .8)[ball]
            und[a0:a1, b0:b1] |= ball
        z = und & (sty == 2)      # rễ và dây leo rủ
        vc = np.floor((xx + self.n_wob * 5) / 4).astype(int)
        vh = ((vc * 71 + vc // 7 * 13) % 23) / 23.0
        long_v = 14 + vh * 70
        vine = sky & (sty == 2) & (vh > .55) & (d <= long_v) & ((xx + self.n_wob * 5) % 4 < 2.4)
        self.set(vine, "moss", 4.2 - d / long_v * 3.2 + ((yy + vc * 5) % 7 < 2) * 1.2)
        und |= vine
        self.tone[und & (d <= 2)] = 1.0
        wet = getattr(self, "water_mask", None)   # suối tràn mép đảo
        if wet is not None:
            wl = (self.mat == MI["water"]) & isle
            dw = dist_from(wl, 0, 1, 400)
            fall = sky & (dw == d) & (d < 150)
            if fall.any():
                st = np.floor((xx + self.n_wob * 3) / 4).astype(int)
                h2 = ((st * 71) % 13) / 13.0
                a = 1 - d / (96 + h2 * 54)
                m = fall & (a + self.by * .5 > .25)
                self.set(m, "water", 4.0 + h2 * 2.2 + np.where(((yy + (h2 * 60).astype(int)) % 26) < 8, 1.2, 0) + self.by * .5)
                und |= fall
        gone = und0 & ~und
        self.set(gone, "void", void_t)
        self.tone[und & (sty == 0) & (v > 0.88)] = 0.6
        rim = isle & ~shift(isle, -3, 0) & (self.mat != MI["water"])
        self.set(rim, "shore", 6.4)
        rim2 = isle & ~shift(isle, 2, 0) | isle & ~shift(isle, 0, 2) | isle & ~shift(isle, 0, -2)
        self.tone[rim2] += 0.9
        near = isle & (blur(isle.astype(np.float32), 8) < 0.86)
        self.tone[near] -= 0.5
        free = sky & ~und
        stars = [(230, 240, 255), (170, 210, 255), (210, 180, 255), (160, 255, 220)]
        self.dots(self.jitter(26, free, 0.5, 105), [(0, 0, 0)], [snap(c) for c in stars], 105, "void")
        self.dots(self.jitter(90, free, 0.5, 106), [(0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)], [snap(c) for c in stars], 106, "void")
        # dải cực quang rất nhẹ
        for i, off in enumerate((0.18, 0.46, 0.74)):
            y0 = self.H * off + 120 * np.sin(xx[0] / 310 + i * 2.1) + 46 * np.sin(xx[0] / 97 + i)
            long_ = 110 + 120 * noise(1, self.W, 60, self.seed + 120 + i)[0] + 40 * noise(1, self.W, 9, self.seed + 130 + i)[0]
            ray = .62 + .38 * noise(1, self.W, 7, self.seed + 140 + i)[0]
            k = (yy - y0[None, :]) / long_[None, :]
            a = np.clip((k + .10) / .10, 0, 1) * np.clip(1 - k, 0, 1) ** 1.5 * ray[None, :]
            m = free & (a + self.by * 0.45 > 0.50)
            self.mat[m] = MI["accent"]
            self.tone[m] = np.clip((a[m] - .4) * 3.0, 0, 2.2)
            m2 = free & ~m & (a > 0.05) & (a + self.by * 0.5 > 0.16)
            self.tone[m2] += 1.6
        self.isle = isle

    # ---- vách đá
    def cliffs(self):
        g = self.g
        self.face = np.zeros((self.H, self.W), bool)
        if g.lvl.max() == 0:
            return
        yy, xx = self.grid32()
        f32 = np.float32
        u = xx.astype(f32) + self.n_wob * 22 + self.n_mid * 10
        cw = 21
        col = np.floor(u / cw).astype(np.int32)
        fu = u - (col * cw).astype(f32)
        del u
        chsh = ((col * 137 + 11) % 17).astype(f32) / 17
        for t in range(1, int(g.lvl.max()) + 1):
            hole = np.isin(self.mat, [MI["void"], MI["under"]]) | ((self.mat == MI["accent"]) & hasattr(self, "isle"))
            top = self.up((g.lvl >= t) & (g.mat != VOID), wob=0.22) & ~hole
            d = dist_from(top, 0, 1, 300)
            face = ~top & (d <= FACE_H)
            dl = dist_from(top, 1, -1, 99)   # cao nguyên ở bên phải → sườn trái (hứng sáng)
            dr = dist_from(top, 1, 1, 99)    # cao nguyên ở bên trái → sườn phải (khuất sáng)
            dn = dist_from(top, 0, -1, 99)   # cao nguyên ở dưới → gờ bắc
            jag = (self.n_wob * 9).astype(np.int16)
            face &= ~hole
            sl = ~top & ~face & ~hole & (dl <= SIDE_W + jag)
            sr = ~top & ~face & ~hole & (dr <= SIDE_W + jag)
            nn = ~top & ~face & ~sl & ~sr & ~hole & (dn <= 15 + jag)
            # bóng đổ xuống đất thấp
            allr = face | sl | sr | nn | top
            sh = np.zeros_like(allr)
            for k in (6, 12, 18):
                sh |= shift(allr, k, k // 2 + 3)
            sh &= ~allr
            soft = blur(sh.astype(np.float32), 3)
            low = ~allr
            self.tone[low] -= (soft[low] * 2.0 + self.by[low] * 0.6 * (soft[low] > 0.05))
            fy = d.astype(f32) + chsh * 26
            row = np.floor(fy / 24).astype(np.int32)
            fr = fy - (row * 24).astype(f32)
            rh = ((col * 53 + row * 91) % 19).astype(f32) / 19
            del fy, row
            ft = 5.0 - d.astype(f32) / FACE_H * 2.5 + (chsh - 0.5) * 1.1 + (rh - 0.5) * 1.5 + self.n_fine * 1.1 + self.by * 0.6
            del rh
            ft = np.where(fu < 2, ft - f32(1.6), np.where(fu < 5, ft + f32(0.9), np.where(fu > cw - 3, ft - f32(0.9), ft)))
            ft = np.where(fr < 2, ft - f32(1.1), np.where(fr < 4, ft + f32(0.8), ft))
            self.set(face, "cliff", ft)
            del ft, fr
            foot = face & (d > FACE_H - 5)
            self.tone[foot] -= 1.0
            self.set(sl, "cliff", 4.8 - dl.astype(f32) / SIDE_W * 1.4 + self.n_fine * 1.8 + np.where((yy + jag * 2) % 17 < 2, f32(-1.1), f32(0)) + self.by * 0.5)
            self.set(sr, "cliff", 2.6 - dr.astype(f32) / SIDE_W * 1.2 + self.n_fine * 1.6 + np.where((yy + jag * 2) % 17 < 2, f32(-0.9), f32(0)) + self.by * 0.5)
            self.set(nn, "cliff", 3.4 - dn.astype(f32) / 15 * 1.8 + self.n_fine * 1.6)
            for e, dd in ((sl, dl), (sr, dr)):
                self.tone[e & (dd > SIDE_W + jag - 2)] -= 1.2
            # mép trên: lưỡi cỏ/tuyết rủ xuống mặt vách
            lipn = (noise(self.H, self.W, 7, self.seed + 111 + t) * 9 + noise(self.H, self.W, 30, self.seed + 112) * 8).astype(np.int16)
            lip = face & (d <= np.maximum(3, lipn))
            edge_top = top & (dist_from(~top, 0, -1, 99) <= 6)
            lipmat = "ground" if g.theme != "desert" else "ground"
            self.set(lip, lipmat, 2.0 + self.by * 0.6)
            self.tone[lip & (d <= 2)] = 3.4
            under = face & ~lip & (d <= np.maximum(3, lipn) + 3)
            self.tone[under] -= 1.8
            self.tone[edge_top] += 0.6
            rim = top & ~shift(top, 0, -3)
            self.tone[rim] -= 0.5
            self.tone[top & ~shift(top, 0, 3)] += 0.5
            self.face |= face | sl | sr | nn
            # đá vụn chân vách
            p = self.jitter(13, ~allr & shift(face, 9, 0), 0.5, 113 + t)
            s = self.P["cliff"]
            self.dots(p, [(0, 0, 1), (1, 0, 1), (2, 0, 1), (3, 0, 0), (0, -1, 2), (1, -1, 3), (2, -1, 2), (1, -2, 3), (0, 1, 0), (1, 1, 0), (2, 1, 0)],
                      [(tuple(s[1]), tuple(s[3]), tuple(s[4]), tuple(s[6]))], 113, "ground ground1 ground2 path floor")
        # thác: nước chảy qua mặt vách
        if hasattr(self, "water_mask"):
            w0 = self.up(g.mat == WATER, wob=0.1)
            fall = w0 & self.face & self.up((g.mat == WATER) & g.ring, wob=0.0, thr=0.35)
            if fall.any():
                st = np.floor((xx + self.n_wob * 4) / 5).astype(int)
                h2 = ((st * 71) % 13) / 13.0
                dash = ((yy + (h2 * 60).astype(int)) % 26) / 26.0
                if g.theme == "snow":
                    ft = 4.4 + h2 * 2.6 + np.where(xx % 5 == 0, -1.4, 0) + self.by * 0.6
                    self.set(fall, "ice", ft)
                else:
                    ft = 4.2 + h2 * 2.2 + np.where(dash < 0.3, 1.2, 0) + self.by * 0.5
                    self.set(fall, "water", ft)
                base = ~fall & shift(fall, 12, 0) & self.water_mask
                self.set(base, "water" if g.theme != "snow" else "ice", 6.2 + self.n_fine * 3)

    # ---- cầu, bậc thang
    def spans(self):
        for s in self.g.spans:
            kind, _, style = s.style.partition(":")
            x0, y0, x1, y1 = s.x0 * T, s.y0 * T, (s.x1 + 1) * T, (s.y1 + 1) * T
            (self._bridge if kind == "bridge" else self._stairs)(x0, y0, x1, y1, s.axis, style)

    def _block(self, x0, y0, x1, y1, mat, tone):
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(self.W, x1), min(self.H, y1)
        if x0 < x1 and y0 < y1:
            self.mat[y0:y1, x0:x1] = MI[mat]
            self.tone[y0:y1, x0:x1] = tone

    def _light_bridge(self, x0, y0, x1, y1, horiz):
        """Cầu ánh sáng: lưng cong, mép sáng, vân chảy dọc cầu, bụng cầu dày có ánh hắt xuống trời."""
        pad, deep = 22, 46
        X0, X1, Y0, Y1 = max(0, x0 - pad), min(self.W, x1 + pad), max(0, y0 - pad), min(self.H, y1 + deep)
        yy, xx = np.mgrid[Y0:Y1, X0:X1].astype(np.float32)
        by = self.by[Y0:Y1, X0:X1]
        mat, tone = self.mat[Y0:Y1, X0:X1], self.tone[Y0:Y1, X0:X1]
        sky = np.isin(mat, [MI["void"], MI["accent"]])

        def put(m, name, t):
            mat[m] = MI[name]
            tone[m] = (t[m] if isinstance(t, np.ndarray) else t)

        if horiz:
            u = np.clip((xx - x0) / max(1, x1 - x0), 0, 1)
            bow = np.sin(u * math.pi)
            lo = y0 - 3 - 7 * bow + 4 * bow      # mép bắc cong lên, thân hơi thon giữa nhịp
            hi = y1 + 2 - 7 * bow
            a, c, n0, n1 = xx - x0, yy - lo, 0, 0
            width = hi - lo
            on = (xx >= x0 - 5) & (xx < x1 + 5) & (yy >= lo) & (yy < hi)
            thick = 7 + 7 * (1 - bow)
            belly = (xx >= x0 - 2) & (xx < x1 + 2) & (yy >= hi) & (yy < hi + thick)
            put(belly, "plank", 2.8 - (yy - hi) / thick * 2.6 + ((xx - x0) % 24 < 3) * 1.2 + by * .5)
            put(belly & (yy < hi + 2), "accent", 2.4)
            put(belly & (yy > hi + thick - 2), "plank", 0.2)
            ray = (yy - hi - thick) / 30
            beam = sky & (xx >= x0) & (xx < x1) & (ray >= 0) & (ray < 1) & ((1 - ray) * (.45 + .35 * np.sin((xx + yy * .5) / 7.0)) > by * .9 + .12)
            put(beam, "void", 5.0 - ray * 2.2)
        else:
            u = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)
            bow = np.sin(u * math.pi)
            lo, hi = x0 - 3 + 7 * bow, x1 + 3 - 7 * bow
            a, c = yy - y0 + 10 * np.sin(u * math.pi * 2) / math.pi, xx - lo
            width = hi - lo
            on = (yy >= y0 - 5) & (yy < y1 + 5) & (xx >= lo) & (xx < hi)
            side = (yy >= y0) & (yy < y1) & (xx >= hi) & (xx < hi + 5)
            put(side & sky, "plank", 1.8 - (xx - hi) * .3)
        halo = sky & ~on & (np.minimum(np.abs(c), np.abs(c - width)) < 15) & (a >= 0) & (a < (x1 - x0 if horiz else y1 - y0))
        near = 1 - np.minimum(np.abs(c), np.abs(c - width)) / 15
        glow = halo & (mat == MI["void"]) & (near * .9 > by * .9 + .10)
        tone[glow] += 1.0 + near[glow] * 1.6
        k = np.clip(c / np.maximum(width, 1), 0, 1)
        mid = np.abs(k - .5) * 2
        t = 4.0 + mid * 1.0 + bow * .9 + by * .9 + (.5 - k if horiz else .5 - k) * .9
        for j, (amp, wl, off) in enumerate(((.17, 62, .30), (.13, 47, .52), (.15, 75, .72))):   # vân sáng chảy dọc cầu
            path = off + amp * np.sin(a / wl * 2 * math.pi + j * 2.1 + x0)
            e = np.abs(k - path) * width
            dash = ((a + j * 37) % 58) < 40
            t = np.where((e < 1.5) & dash, 7, np.where((e < 3.6) & dash, t + .9, t))
        seam = a % 32
        t = np.where(seam < 1.5, t - 1.5, np.where(seam < 3.2, t + .9, t))
        put(on, "plank", np.clip(t, 1.4, 7))
        edge = np.minimum(c, width - c)
        put(on & (edge < 6), "accent", np.where(edge < 2, 7.0, np.where(edge < 4, 4.4, 2.6)) + (by - .5) * .5)
        put(on & (edge >= 6) & (edge < 8), "plank", 1.8)
        knot = on & (edge < 7) & ((a % 32) < 5)
        put(knot, "accent", 7.0)
        # bậc đón hai đầu cầu
        for s in (0, 1):
            e = (xx - x0 if horiz else yy - y0) if s == 0 else ((x1 - 1 - xx) if horiz else (y1 - 1 - yy))
            z = on & (e < 9)
            put(z, "stone", np.where((e % 5) < 1.4, 6.8, np.where((e % 5) > 3.6, 2.2, 4.8)) - k * .9)

    def _bridge(self, x0, y0, x1, y1, axis, style):
        horiz = axis == "h"
        if style == "light":
            return self._light_bridge(x0, y0, x1, y1, horiz)
        deck = {"wood": "plank", "stone": "stone", "coral": "stone", "marble": "plaza", "basalt": "stone", "moon": "stone"}.get(style, "plank")
        h, w = y1 - y0, x1 - x0
        yy, xx = np.mgrid[0:h, 0:w]
        # bóng dưới cầu
        sy0, sy1, sx0, sx1 = (y1, min(self.H, y1 + 16), x0, x1) if horiz else (y0, y1, x1, min(self.W, x1 + 12))
        sub = np.isin(self.mat[sy0:sy1, sx0:sx1], [MI["water"], MI["void"]])
        self.tone[sy0:sy1, sx0:sx1][sub] -= 2.2 if self.g.theme != "volcano" else 1.4
        a = xx if horiz else yy
        c = yy if horiz else xx
        cmax = h if horiz else w
        r = np.random.default_rng(x0 * 7 + y0)
        if style in ("wood", "basalt"):
            pw = 8 if style == "wood" else 12
            tn = r.uniform(-0.7, 0.7, a.max() // pw + 2)[a // pw]
            t = 4.2 + tn + np.where(a % pw == 0, -2.2, np.where(a % pw == 1, 0.8, np.where(a % pw == pw - 1, -0.7, 0)))
            t = t + np.where(((c == 6) | (c == cmax - 7)) & (a % pw == pw // 2), -2, 0)
            t = t + (r.random((h, w)) < 0.05) * -0.9
        else:
            bw, bh = 16, 12
            row = c // bh
            o = a + (row % 2) * 8
            hh = ((row * 31 + (o // bw) * 57) % 11) / 11 - 0.5
            t = 4.6 + hh * 1.4 + np.where((o % bw == 0) | (c % bh == 0), -1.7, np.where((c % bh == 1) | (o % bw == 1), 0.6, 0)) + BAYER[yy % 4, xx % 4] * 0.5
        self.mat[y0:y1, x0:x1] = MI[deck]
        self.tone[y0:y1, x0:x1] = t
        if style == "stone" and self.g.theme == "meadow":  # lan can do lớp "landscape" vẽ để che được chân nhân vật
            self._block(x0, y1, x1, y1 + 10, "stone", 2.2)
            for cx in range(x0 + 32, x1, 64):
                yy2, xx2 = np.mgrid[y1:y1 + 10, cx - 22:cx + 22]
                arc = ((xx2 - cx) / 21.0) ** 2 + ((yy2 - (y1 + 10)) / 9.0) ** 2 <= 1
                self.tone[y1:y1 + 10, cx - 22:cx + 22][arc] = 0.3
            return
        # lan can
        rail = {"wood": "plank"}.get(style, "stone")
        if horiz:
            self._block(x0, y0 - 5, x1, y0 - 3, rail, 6.4)
            self._block(x0, y0 - 3, x1, y0 + 2, rail, 4.2)
            self._block(x0, y0 + 2, x1, y0 + 4, rail, 1.2)
            self._block(x0, y1 - 6, x1, y1 - 4, rail, 6.6)
            self._block(x0, y1 - 4, x1, y1 + 2, rail, 3.8)
            self._block(x0, y1 + 2, x1, y1 + 10, rail, 2.2)
            self._block(x0, y1 + 10, x1, y1 + 12, rail, 0.6)
            for px in range(x0, x1 + 1, 32):
                for yy0 in (y0 - 10, y1 - 12):
                    self._block(px - 4, yy0, px + 4, yy0 + 18, rail, 4.4)
                    self._block(px - 4, yy0, px - 2, yy0 + 18, rail, 5.8)
                    self._block(px + 2, yy0, px + 4, yy0 + 18, rail, 2.4)
                    self._block(px - 5, yy0 - 2, px + 5, yy0 + 2, rail, 6.6)
                    self._block(px - 4, yy0 + 17, px + 4, yy0 + 18, rail, 0.6)
            if rail == "stone":  # vòm cầu
                sp = 64
                for cx in range(x0 + sp // 2, x1, sp):
                    yy2, xx2 = np.mgrid[y1 + 2:y1 + 10, cx - 22:cx + 22]
                    arc = ((xx2 - cx) / 21.0) ** 2 + ((yy2 - (y1 + 11)) / 8.0) ** 2 <= 1
                    sub = self.mat[y1 + 2:y1 + 10, cx - 22:cx + 22]
                    ts = self.tone[y1 + 2:y1 + 10, cx - 22:cx + 22]
                    if sub.shape == arc.shape:
                        ts[arc] = 0.3
        else:
            for side, (a0, hi, mid, lo) in enumerate(((x0, 6.4, 4.6, 2.4), (x1 - 7, 5.4, 3.8, 1.6))):
                self._block(a0, y0, a0 + 2, y1, rail, hi)
                self._block(a0 + 2, y0, a0 + 5, y1, rail, mid)
                self._block(a0 + 5, y0, a0 + 7, y1, rail, lo)
                for py in range(y0, y1 + 1, 32):
                    self._block(a0 - 2, py - 12, a0 + 9, py + 4, rail, 4.2)
                    self._block(a0 - 2, py - 12, a0, py + 4, rail, 5.8)
                    self._block(a0 + 7, py - 12, a0 + 9, py + 4, rail, 2.2)
                    self._block(a0 - 3, py - 14, a0 + 10, py - 10, rail, 6.6)
                    self._block(a0 - 2, py + 3, a0 + 9, py + 5, rail, 0.6)

    def _stairs(self, x0, y0, x1, y1, axis, style):
        h, w = y1 - y0, x1 - x0
        yy, xx = np.mgrid[0:h, 0:w]
        a = yy if axis == "v" else xx
        n = 8
        f = a % n
        t = np.where(f < 2, 6.6, np.where(f < 5, 4.8, np.where(f < 7, 3.6, 1.4)))
        if axis == "h":
            t = np.where(f < 2, 5.8, np.where(f < 6, 4.4, 1.8))
        t = t + BAYER[yy % 4, xx % 4] * 0.6 + ((((a // n) * 37 + (xx if axis == 'v' else yy) // 19 * 23) % 7) / 7 - 0.5) * 0.9
        self.mat[y0:y1, x0:x1] = MI["stone"]
        self.tone[y0:y1, x0:x1] = t
        if axis == "v":
            for a0, hi, lo in ((x0 - 5, 6.0, 3.4), (x1 - 4, 5.2, 2.6)):
                self._block(a0, y0 - 8, a0 + 9, y1 + 3, "stone", (hi + lo) / 2)
                self._block(a0, y0 - 8, a0 + 2, y1 + 3, "stone", hi)
                self._block(a0 + 7, y0 - 8, a0 + 9, y1 + 3, "stone", 1.6)
                self._block(a0, y1 + 1, a0 + 9, y1 + 4, "stone", 0.6)
                self._block(a0 - 1, y0 - 11, a0 + 10, y0 - 7, "stone", 6.8)
        else:
            for a0 in (y0 - 5, y1 - 4):
                self._block(x0, a0, x1, a0 + 3, "stone", 6.2)
                self._block(x0, a0 + 3, x1, a0 + 8, "stone", 3.8)
                self._block(x0, a0 + 8, x1, a0 + 10, "stone", 1.0)

    # ---- dấu nền của điểm mốc
    def marks(self):
        R = self.g.realm
        for a in R["restAnchors"]:
            self._circle(a["x"], a["y"], 46, "stone", 3)
        if R["bossAltar"]["x"] >= 0:
            self._circle(R["bossAltar"]["x"], R["bossAltar"]["y"], 84, "plaza", 4, rune=True)
        for o in getattr(self.g, "portals", ()):   # khu con
            self._circle(o["x"], o["y"], 54, "plaza", 2, rune=True)
        for o in getattr(self.g, "puzzles", ()):
            self._circle(o["x"], o["y"], 50, "plaza", 3)
        if getattr(self.g, "champ", None):
            self._circle(self.g.champ["x"], self.g.champ["y"], 104, "plaza", 4, rune=True)
        for k in ("exitPortal", "backPortal"):
            if k in R:
                self._circle(R[k]["x"], R[k]["y"], 54, "plaza", 2, rune=True)

    def _circle(self, tx, ty, r, mat, rings, rune=False):
        cx, cy = (tx + .5) * T, (ty + .5) * T + 4
        x0, x1, y0, y1 = int(max(0, cx - r - 2)), int(min(self.W, cx + r + 3)), int(max(0, cy - r * .72 - 2)), int(min(self.H, cy + r * .72 + 3))
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        d = np.hypot(xx - cx, (yy - cy) / .72)
        ang = np.arctan2((yy - cy) / .72, xx - cx)
        m = d + self.n_wob[y0:y1, x0:x1] * 8 < r
        seg = np.floor((ang + math.pi) / (2 * math.pi) * 14 + np.floor(d / 16) * .5).astype(int)
        hsh = ((seg * 41 + np.floor(d / 16).astype(int) * 23) % 9) / 9 - 0.5
        t = 4.4 + hsh * 1.3 + self.by[y0:y1, x0:x1] * .6
        t = np.where(d % 16 < 1.6, t - 1.8, np.where(d % 16 < 3, t + .6, t))
        fs = ((ang + math.pi) / (2 * math.pi) * 14 + np.floor(d / 16) * .5) % 1
        t = np.where((fs * d * .45 < 1.2) & (d > 8), t - 1.4, t)
        t = np.where((d > r - 5), t - 1.2, t)
        sub = self.mat[y0:y1, x0:x1]
        ok = m & ~np.isin(sub, [MI["water"], MI["cliff"], MI["void"], MI["under"]])
        sub[ok] = MI[mat]
        self.tone[y0:y1, x0:x1][ok] = t[ok]
        if rune:
            for rr in (r * .62, r * .84):
                e = ok & (np.abs(d - rr) < 1.3)
                sub[e] = MI["accent"]
                self.tone[y0:y1, x0:x1][e] = 4.6
            e = ok & (d > r * .64) & (d < r * .82) & ((ang * 8 / math.pi + 8) % 1 < .16)
            sub[e] = MI["accent"]
            self.tone[y0:y1, x0:x1][e] = 5.4

    def shadow(self, cx, cy, rx, ry, k=2.0):
        x0, x1, y0, y1 = int(max(0, cx - rx - 1)), int(min(self.W, cx + rx + 2)), int(max(0, cy - ry - 1)), int(min(self.H, cy + ry + 2))
        if x0 >= x1 or y0 >= y1:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1]
        d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        m = d + self.by[y0:y1, x0:x1] * .5 < 1
        m &= ~np.isin(self.mat[y0:y1, x0:x1], [MI["void"]])
        self.tone[y0:y1, x0:x1][m] -= k

    # ---- ghép
    def ground(self):
        self.base()
        self.grass_marks()
        self.flower_marks()
        self.ice()
        self.roads()
        self.fields()
        self.tall_grass()
        self.liquid()
        self.voids()
        self.cliffs()
        self.spans()
        self.marks()

    def render(self):
        rgb = self.ramps[self.mat, np.clip(np.floor(self.tone + 0.5), 0, 7).astype(int)]
        return rgb


def draw_decals(p: Painter, rgb):
    sets = {o: np.isin(np.arange(len(MATS)), [MI[v] for v in o.split()]) for o in {d[4] for d in p.decals}}
    for pos, pat, cols, pick, on in p.decals:
        okm = sets[on]
        for dx, dy, i in pat:
            y, x = pos[:, 0] + dy, pos[:, 1] + dx
            k = (y >= 0) & (y < p.H) & (x >= 0) & (x < p.W)
            k &= okm[p.mat[np.clip(y, 0, p.H - 1), np.clip(x, 0, p.W - 1)]]
            ys, xs, pk = y[k], x[k], pick[k]
            first = cols[0]
            if isinstance(first[0], (tuple, list, np.ndarray)):
                arr = np.array([c[i] for c in cols], np.uint8)
                rgb[ys, xs] = arr[pk % len(cols)]
            elif i == -2:
                rgb[ys, xs] = snap((250, 236, 160))
            elif i == -1:
                rgb[ys, xs] = (np.array(cols, np.float32)[pk] * 0.62).astype(np.uint8) & 0xF8
            else:
                rgb[ys, xs] = np.array(cols, np.uint8)[pk]


def paint(g: Grid):
    from map_props import place_props
    from map_zone_rooms import paint_hazards
    p = Painter(g)
    p.ground()
    if getattr(g, "hazards", None):
        paint_hazards(p)
    items = place_props(p)
    rgb = p.render()
    draw_decals(p, rgb)
    return compose(p, rgb, items)


def compose(p: Painter, rgb, items):
    """Dán sprite theo thứ tự chân, rồi tách phần có thể che nhân vật thành lớp occluders."""
    g = p.g
    items.sort(key=lambda it: (not it[3], it[2], it[1]))
    owner = np.full((p.H, p.W), -1, np.int32)
    boxes = []
    for i, (spr, bx, by, flat) in enumerate(items):
        x, y = int(bx - spr.ax), int(by - spr.ay)
        h, w = spr.a.shape[:2]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(p.W, x + w), min(p.H, y + h)
        boxes.append((x0, y0, x1, y1))
        if x0 >= x1 or y0 >= y1:
            continue
        sub = spr.a[y0 - y:y1 - y, x0 - x:x1 - x]
        m = sub[..., 3] > 0
        rgb[y0:y1, x0:x1][m] = sub[..., :3][m]
        owner[y0:y1, x0:x1][m] = -1 if flat else i
    ok = p.g.passable(frozenset(g.realm["gk"]))
    out, shapes = [], {}
    for i, (spr, bx, by, flat) in enumerate(items):
        x0, y0, x1, y1 = boxes[i]
        if flat or x0 >= x1 or y0 >= y1:
            continue
        # có ô đi được nào mà nhân vật đứng đó sẽ nằm sau hình này?
        tx0, tx1 = max(0, (x0 - 28) // T), min(g.w - 1, (x1 + 28) // T)
        ty0, ty1 = max(0, (y0 - 20) // T), min(g.h - 1, int((by - 27) // T))
        if ty1 < ty0 or not ok[ty0:ty1 + 1, tx0:tx1 + 1].any():
            continue
        vis = owner[y0:y1, x0:x1] == i
        if vis.sum() < 12:
            continue
        ys, xs = np.nonzero(vis)
        a0, a1, b0, b1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        piece = np.zeros((a1 - a0, b1 - b0, 4), np.uint8)
        v = vis[a0:a1, b0:b1]
        piece[v, :3] = rgb[y0 + a0:y0 + a1, x0 + b0:x0 + b1][v]
        piece[v, 3] = 255
        key = (piece.shape, piece.tobytes())
        shapes.setdefault(key, len(shapes))
        out.append((int(x0 + b0), int(y0 + a0), piece, shapes[key], (by - 26) / T))
    # xếp kệ vào một ảnh
    uniq = {}
    for _, _, piece, k, _ in out:
        uniq.setdefault(k, piece)
    order = sorted(uniq, key=lambda k: (-uniq[k].shape[0], -uniq[k].shape[1], k))
    # kệ rộng 1024 px; bản đồ lớn nhiều cây quá thì nới 2048, 4096 để ảnh không cao quá 8192 px
    for aw in (1024, 2048, 4096):
        cx = cy = rowh = 0
        at = {}
        for k in order:
            ph, pw = uniq[k].shape[:2]
            if cx + pw > aw:
                cx, cy, rowh = 0, cy + rowh + 1, 0
            at[k] = (cx, cy)
            cx += pw + 1
            rowh = max(rowh, ph)
        if cy + rowh <= 8192:
            break
    atlas = np.zeros((max(1, cy + rowh), aw, 4), np.uint8)
    for k, (ax, ay) in at.items():
        ph, pw = uniq[k].shape[:2]
        atlas[ay:ay + ph, ax:ax + pw] = uniq[k]
    objs = []
    for n, (x, y, piece, k, sy) in enumerate(out, 1):
        objs.append({"name": f"occ-{n}", "type": "occluder", "x": x, "y": y, "width": piece.shape[1], "height": piece.shape[0], "visible": True,
                     "properties": [{"name": "sx", "type": "int", "value": at[k][0]}, {"name": "sy", "type": "int", "value": at[k][1]},
                                    {"name": "sortY", "type": "float", "value": round(float(sy), 3)}]})
    rgb, atlas = to555(rgb), to555(atlas)
    im = Image.fromarray(rgb, "RGB")
    cols = np.unique(rgb.reshape(-1, 3), axis=0)
    if len(cols) > 256:
        im = im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        pal = im.getpalette()
        im.putpalette([int(v) for v in to555(np.array(pal, np.uint8).reshape(-1, 3)).ravel()])
    else:
        lut = {tuple(c): n for n, c in enumerate(cols.tolist())}
        code = rgb[..., 0].astype(np.int32) << 16 | rgb[..., 1].astype(np.int32) << 8 | rgb[..., 2]
        keys = np.array([c[0] << 16 | c[1] << 8 | c[2] for c in cols.tolist()])
        idx = np.searchsorted(keys, code).astype(np.uint8)
        im = Image.fromarray(idx, "P")
        im.putpalette([int(v) for c in cols for v in c] + [0] * (768 - 3 * len(cols)))
    return im, Image.fromarray(atlas, "RGBA"), objs


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.parse_args()
    print("Dùng redraw_realm_maps.py để vẽ.")
