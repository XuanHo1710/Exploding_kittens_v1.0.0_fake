"""Họa sĩ hầm: sàn, mặt tường, chóp tường, trần tối, vực, kênh nước, thảm, đồ treo tường, khung cửa, bẫy; mỗi hầm một bộ hoạ tiết.

Ví dụ (từ gốc repo, gọi qua công cụ chính):
    nice -n 10 python3 tools/expedition/map_zone_draw.py --only 01-dawn-meadow-dungeon --preview-dir server/tmp/agent8
"""

from __future__ import annotations

import argparse
import math
import random

import numpy as np

import map_zone_furniture  # noqa: F401  thêm đồ đạc vào KINDS
from map_brush import Cv, Sprite, bayer, blur, dist_from, noise, shift
from map_flora import rock, shard
from map_grid import FOREST, GROUND, ICE, PAD, PLAZA, ROCK, SOLID, TILE, VOID, WALK, WATER
from map_props import BONE, EMBER, GLOWM, ICEC, POT, SHELL, SKULL, STARF, TWIG, place_props, tiny
from map_structures import KINDS, finish, rubble
from map_terrain import MI, Painter, compose, draw_decals
from map_zone_sites import hoop, xy

T = TILE
WALL = 64     # chiều cao mặt tường (px)
RIM = 11      # bề rộng chóp tường nhìn từ trên
F32 = np.float32


# ---------------------------------------------------------------- vân sàn: trả lệch sắc độ trên toàn khung
def _hash(a, b, m=17):
    return ((a * 73 + b * 151 + a * b * 7) % m).astype(F32) / m - F32(.5)


def f_slab(xx, yy, w=32, h=24, var=1.4, seam=2):
    row = yy // h
    o = xx + (row % 2) * (w // 2)
    col = o // w
    fx, fy = o % w, yy % h
    t = _hash(row, col) * F32(var)
    t = np.where((fx < seam) | (fy < seam), t - F32(1.7), np.where((fx == seam) | (fy == seam), t + F32(.8), t))
    return t


def f_square(xx, yy, n=32, var=1.0):
    a, b = xx // n, yy // n
    t = _hash(a, b) * F32(var) + ((a + b) % 2).astype(F32) * F32(.9) - F32(.45)
    return np.where((xx % n < 1) | (yy % n < 1), t - F32(1.5), np.where((xx % n == 1) | (yy % n == 1), t + F32(.7), t))


def f_plank(xx, yy, w=14, ln=118):
    row = yy // w
    o = xx + ((row * 53) % ln)
    col = o // ln
    t = _hash(row, col, 11) * F32(1.5)
    f = yy % w
    t = np.where(f == 0, t - F32(2.2), np.where(f == 1, t + F32(.9), t))
    t = np.where(o % ln < 2, t - F32(1.8), t)
    nail = ((o % ln == 5) | (o % ln == ln - 5)) & ((f == 4) | (f == w - 4))
    t = np.where(nail, t - F32(2), t)
    g = ((xx * 7 + row * 131) // 23 + (yy * 3)) % 19 == 0
    return np.where(g & (f > 2), t - F32(.7), t)


def f_grate(xx, yy, n=16):
    t = np.where((xx % n < 3) | (yy % n < 3), F32(1.2), F32(-2.6))
    t = np.where((xx % n == 3) | (yy % n == 3), F32(-3.4), t)
    t = np.where((xx % 64 < 4) | (yy % 64 < 4), F32(.8), t)
    t = np.where((xx % 64 == 4) | (yy % 64 == 4), F32(-1.6), t)
    rivet = (np.abs(xx % 64 - 1.5) < 2) & (np.abs(yy % 64 - 1.5) < 2)
    return np.where(rivet, F32(2.6), t)


def f_round(xx, yy, n=26):
    row = yy // n
    o = xx + (row % 2) * (n // 2)
    col = o // n
    d = np.hypot((o % n - n / 2).astype(F32), (yy % n - n / 2).astype(F32))
    h = _hash(row, col)
    r = n * F32(.46) + h * F32(3)
    t = h * F32(1.6) + F32(.4) - ((o % n - n / 2) + (yy % n - n / 2)).astype(F32) / n * F32(1.0)
    return np.where(d > r, F32(-2.0), np.where(d > r - F32(2.2), t - F32(.8), t))


def f_tile_star(xx, yy, n=48):
    a, b = np.abs(xx % n - n // 2), np.abs(yy % n - n // 2)
    t = _hash(xx // n, yy // n) * F32(.8)
    st = (a * 3 + b < n * .5) | (b * 3 + a < n * .5)
    t = np.where(st, t + F32(1.1), t)
    t = np.where(a + b > n * .86, t - F32(.9), t)
    return np.where((xx % n < 1) | (yy % n < 1), t - F32(1.4), t)


def f_herring(xx, yy, n=10):
    u, v = (xx + yy) // 1, (xx - yy) // 1
    z = (xx // (n * 4)) % 2
    a = np.where(z == 0, u, v)
    row = a // n
    t = _hash(row, xx // (n * 4), 13) * F32(1.3)
    t = np.where(a % n == 0, t - F32(1.7), np.where(a % n == 1, t + F32(.6), t))
    return np.where(xx % (n * 4) == 0, t - F32(1.6), t)


# sàn của từng hầm: var -> (vật liệu, hàm vân, hệ số, sắc độ gốc)
FLOORS = {
    "dg_root": {0: ("ground", lambda x, y: f_slab(x, y, 34, 26), 1, 3.9), 1: ("plaza", lambda x, y: f_square(x, y, 32), 1, 4.2), 2: ("ground2", None, 1, 3.7), 3: ("ground1", f_plank, 1, 4.1)},
    "dg_post": {0: ("ground", lambda x, y: f_slab(x, y, 40, 28), 1, 4.0), 1: ("plaza", f_herring, 1, 4.0), 2: ("ground2", None, 1, 4.2), 3: ("ground", lambda x, y: f_round(x, y, 30), .9, 4.0)},
    "dg_royal": {0: ("ground", lambda x, y: f_slab(x, y, 32, 32, 1.1), 1, 4.0), 1: ("plaza", lambda x, y: f_tile_star(x, y, 48), 1, 4.3), 2: ("ground2", None, 1, 4.1), 3: ("ground1", lambda x, y: f_square(x, y, 24), 1, 4)},
    "dg_hull": {0: ("ground", lambda x, y: f_square(x, y, 40, .8), 1, 3.8), 1: ("plaza", f_herring, 1, 4.0), 2: ("ground2", None, 1, 3.9), 3: ("ground1", f_plank, 1, 4.0)},
    "dg_forge": {0: ("ground", lambda x, y: f_slab(x, y, 48, 32, 1.2, 3), 1, 3.9), 1: ("plaza", lambda x, y: f_tile_star(x, y, 64), 1, 4.0), 2: ("ground2", None, 1, 3.8), 3: ("ground1", f_grate, .9, 3.9)},
    "dg_burrow": {0: ("ground1", lambda x, y: f_plank(x, y, 12, 96), 1, 4.1), 1: ("plaza", lambda x, y: f_square(x, y, 24, .8), .8, 4.0), 2: ("ground2", None, 1, 3.9), 3: ("ground", lambda x, y: f_round(x, y, 22), .9, 4.1)},
    "dg_bell": {0: ("ground", lambda x, y: f_slab(x, y, 48, 36, .9), 1, 4.3), 1: ("plaza", lambda x, y: f_tile_star(x, y, 48), 1, 4.4), 2: ("ground2", None, 1, 4.1), 3: ("ground1", lambda x, y: f_square(x, y, 48, .7), .9, 4.2)},
}


class Rooms(Painter):
    """Painter cho hầm: thay toàn bộ phần nền ngoài trời bằng phòng ốc."""

    def __init__(self, g):
        super().__init__(g)
        self.skin = g.skin
        if self.P.get("void") is None or self.skin not in ("dg_bell",):   # đáy vực
            idx = np.round(np.linspace(0, 3, 8)).astype(int)
            self.ramps[MI["void"]] = self.P["under"][idx]
        self.yy, self.xx = self.grid32()
        self.walls: list[tuple] = []

    def px(self, m):
        return np.repeat(np.repeat(m, T, 0), T, 1)

    def pilaster_x(self):
        """Dãy mặt tường theo ô: (x0, x1, y chân tường theo ô) của từng đoạn liền."""
        g, out = self.g, []
        for y in range(2, g.h):
            x = 0
            while x < g.w:
                if self.ft[y, x] and not self.ft[y - 1, x]:
                    x0 = x
                    while x < g.w and self.ft[y, x] and not self.ft[y - 1, x]:
                        x += 1
                    out.append((x0, x - 1, y))
                else:
                    x += 1
        return out

    # ---- khung phòng
    def shell(self):
        g = self.g
        self.ft = ~np.isin(g.mat, (ROCK, FOREST))          # ô có sàn (kể cả vực, nước, đồ đạc)
        rough = self.ft & (g.var == 2)
        F = self.up(self.ft, wob=.03, thr=.5)              # bo nhẹ góc, bậc thang của phòng tròn thành đường chéo
        if rough.any() or self.skin == "dg_burrow":        # phòng thô, hang tròn: mép cong
            soft = self.up(self.ft, wob=.30 if self.skin != "dg_burrow" else .10, thr=.5)
            zone = rough.copy() if self.skin != "dg_burrow" else self.ft.copy()
            for _ in range(2):
                zone = zone | np.roll(zone, 1, 0) | np.roll(zone, -1, 0) | np.roll(zone, 1, 1) | np.roll(zone, -1, 1)
            hard = self.ft & ~zone
            near = self.px(zone) & ~self.px(hard)
            F = np.where(near, soft | (F & self.px(g.keep & self.ft)), F)
        self.F = F
        dn = dist_from(F, 0, -1, 250)
        self.face = ~F & (dn <= WALL)
        self.dn = dn
        solid = ~(F | self.face)
        # mặt tường không đè lên phòng khác: phần nằm sát phòng phía trên vẫn còn chóp tường
        body = F | self.face
        d1 = dist_from(body, 1, 1, 60)
        d2 = dist_from(body, 1, -1, 60)
        d3 = dist_from(body, 0, 1, 60)
        d4 = dist_from(body, 0, -1, 60)
        self.rim = solid & ((d1 <= RIM) | (d2 <= RIM) | (d3 <= RIM) | (d4 <= RIM) | (blur(body.astype(F32), 4) > .06))
        # trần tối
        rockn = self.n_fine * 2.0 + self.n_mid * 1.6
        far = np.clip(1 - blur(body.astype(F32), 34) / .42, 0, 1) ** .8
        self.set(solid, "under", 3.1 - far * 3.0 + rockn * (1 - far * .8) + self.by * .7)
        self.ceiling(solid & ~self.rim, far)
        # chóp tường
        dr = blur(solid.astype(F32), 5)
        tr = 4.7 + self.n_fine * 1.1 + self.by * .5 - (dr - .5) * 1.0
        if self.skin in ("dg_post", "dg_royal", "dg_bell", "dg_forge"):
            s = ((self.xx // 26 + self.yy // 26) % 2).astype(F32) * F32(.5)
            tr = tr + s + np.where((self.xx % 26 == 0) | (self.yy % 26 == 0), F32(-1.2), F32(0))
        elif self.skin == "dg_hull":
            tr = tr + np.where((self.xx + self.yy) % 18 == 0, F32(-1.3), F32(0))
        else:
            tr = tr + self.n_mid * 2.2
        self.set(self.rim, "stone", tr)
        edge_in = self.rim & (shift(body, 1, 0) | shift(body, 0, 1) | shift(body, -1, 0) | shift(body, 0, -1))
        self.tone[edge_in] = 6.6
        edge_out = self.rim & (shift(solid & ~self.rim, 1, 0) | shift(solid & ~self.rim, 0, 1) | shift(solid & ~self.rim, -1, 0) | shift(solid & ~self.rim, 0, -1))
        self.tone[edge_out] = 1.2
        if self.skin in ("dg_post", "dg_bell"):     # tuyết bám chóp tường
            sn = self.rim & (self.n_mid + self.n_fine * .6 > .10) & ~edge_out
            self.set(sn, "field", 5.8 + self.n_fine * 1.6)
        if self.skin in ("dg_root", "dg_burrow"):
            sn = self.rim & (self.n_mid + self.n_fine * .5 > .12) & ~edge_out
            self.set(sn, "moss", 4.0 + self.n_fine * 3)

    def ceiling(self, m, far):
        """Chi tiết mờ trên trần tối: rễ, sao, bong bóng, tàn lửa."""
        s = self.skin
        if s in ("dg_root", "dg_burrow"):
            v = np.abs(noise(self.H, self.W, 46, self.seed + 31, 2) - .5)
            self.tone[m & (v < .018)] += 1.5
            self.tone[m & (v < .008)] += .8
        elif s == "dg_bell":
            self.dots(self.jitter(26, m, .5, 33), [(0, 0, 0)], [(255, 255, 255), (170, 220, 255), (200, 180, 255)], 33, "under")
            self.dots(self.jitter(90, m, .5, 34), [(0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)], [(255, 255, 255), (170, 220, 255)], 34, "under")
            neb = noise(self.H, self.W, 110, self.seed + 35, 3)
            self.tone[m] += (np.clip(neb[m] - .5, 0, 1) * 5)
        elif s == "dg_hull":
            self.dots(self.jitter(64, m, .4, 33), [(1, 0, 0), (0, 1, 0), (2, 1, 0), (1, 2, 0)], [tuple(int(c) for c in self.P["under"][4]), tuple(int(c) for c in self.P["under"][5])], 33, "under")
        elif s == "dg_forge":
            v = np.abs(noise(self.H, self.W, 60, self.seed + 31, 2) - .5)
            hot = m & (v < .007) & (self.n_big > .10)
            self.set(hot, "water", 2.0)
        elif s == "dg_royal":
            t = np.where((self.yy + (self.n_wob * 10).astype(np.int32)) % 22 < 2, F32(.9), F32(0)) * (1 - far)
            self.tone[m] += t[m]
        else:
            v = np.abs(noise(self.H, self.W, 70, self.seed + 31, 2) - .5)
            self.tone[m & (v < .014)] += 1.2

    # ---- mặt tường
    def wall_faces(self):
        m, s = self.face, self.skin
        v = (self.dn.astype(F32) / WALL)            # 0 = chân, 1 = đỉnh
        h = WALL - self.dn                          # px tính từ đỉnh
        xx, yy = self.xx, self.yy
        by = self.by * .5
        if s == "dg_post":
            t = 4.0 + f_slab(xx, WALL * 4 - self.dn, 26, 13, 1.2, 1) + by
            mat = "cliff"
        elif s == "dg_royal":
            t = 4.3 + f_slab(xx, WALL * 4 - self.dn, 32, 16, .9, 1) + by
            mat = "cliff"
        elif s == "dg_hull":
            r = self.dn // 13
            t = 4.0 + _hash(r, (xx + r * 47) // 150, 11) * 1.4 + np.where(self.dn % 13 == 0, F32(-2), np.where(self.dn % 13 == 12, F32(.8), F32(0))) + self.n_fine * .9 + by
            mat = "cliff"
        elif s == "dg_forge":
            t = 3.9 + f_slab(xx, WALL * 4 - self.dn, 44, 21, 1.1, 2) + by
            mat = "cliff"
        elif s == "dg_burrow":
            t = 4.0 + self.n_fine * 1.4 + self.n_mid * 1.6 + by
            t = np.where(self.dn < 26, 4.4 + np.where(xx % 12 == 0, F32(-2), np.where(xx % 12 == 1, F32(.9), F32(0))) + _hash(xx // 12, yy // 400, 7) * 1.2, t)
            t = np.where((self.dn >= 26) & (self.dn < 31), F32(5.8), t)
            t = np.where(self.dn == 31, F32(2), t)
            mat = "cliff"
        elif s == "dg_bell":
            t = 4.6 + f_slab(xx, WALL * 4 - self.dn, 64, 32, .6, 1) + self.n_mid * 2.2 + by
            vein = np.abs(noise(self.H, self.W, 34, self.seed + 41, 2) - .5) < .012
            t = np.where(vein, t - F32(1.1), t)
            mat = "cliff"
        else:   # dg_root: đất và ván
            t = 3.8 + self.n_fine * 1.8 + self.n_mid * 2.0 + by
            t = np.where((yy + (self.n_wob * 16).astype(np.int32)) % 15 < 2, t - F32(1), t)
            mat = "cliff"
        t = t - v * F32(.2) + np.clip(v - F32(.8), 0, 1) * F32(2)
        self.set(m, mat, t)
        # viền đỉnh và chân tường
        top = m & (h <= 2)
        foot = m & (self.dn <= 9)
        if s == "dg_royal":
            band = m & (h > 5) & (h <= 14)
            self.set(band, "accent", 4.0 + np.where((xx % 16 < 8) ^ (h > 9), F32(1.6), F32(-.6)))
            self.tone[m & ((h == 5) | (h == 15))] = 1
            self.tone[foot] -= 1.0
            self.tone[m & (self.dn == 10)] = 6.4
        elif s == "dg_forge":
            band = m & (h > 4) & (h <= 12)
            self.set(band, "stone", F32(4.6) + np.where(xx % 16 < 1, F32(-2), F32(0)))
            self.tone[band & (np.abs(xx % 16 - 8) < 2) & (np.abs(h - 8) < 2)] = 7
            self.tone[m & (h == 13)] = .8
            crk = np.abs(noise(self.H, self.W, 40, self.seed + 42, 2) - .5) < .009
            crk &= m & (self.n_big > -.02) & (self.dn < 40)
            self.set(crk, "water", 4.8)
            self.tone[foot] -= 1.2
            self.tone[m & (self.dn == 10)] = 6
        elif s == "dg_post":
            self.tone[foot] -= 1.0
            self.tone[m & (self.dn == 10)] = 6.2
            ice = m & (self.n_mid + self.n_fine * .5 > .24)
            self.set(ice, "ice", 4.2 + self.n_fine * 3 + np.where((xx + yy) % 15 < 2, F32(1.2), F32(0)))
            ic = m & (h <= 6 + ((xx // 5 * 37) % 13)) & (np.abs(xx % 5 - 2) <= 2 - (h // 7))
            self.set(ic & (self.n_big > -.1), "ice", 5.8 - h.astype(F32) * .08)
        elif s == "dg_hull":
            rib = m & (xx % 96 < 13)
            self.set(rib, "stone", 4.2 - np.abs((xx % 96) - 4) * .28 + by)
            self.tone[m & (xx % 96 == 13)] = 1
            self.tone[foot] -= .9
            nail = m & (xx % 24 == 18) & (self.dn % 13 == 7)
            self.tone[nail] -= 2.4
            alg = m & (self.n_mid + self.n_fine * .7 > .2) & (self.dn < 36)
            self.set(alg, "moss", 3.8 + self.n_fine * 3)
        elif s == "dg_bell":
            band = m & (h > 4) & (h <= 8)
            self.set(band, "accent", F32(4.8) + by)
            self.tone[m & (h == 9)] = 1.6
            self.tone[foot] -= 1.1
            self.tone[m & (self.dn == 10)] = 6.8
        elif s == "dg_root":
            self.tone[foot] -= .9
            beam = m & (h > 2) & (h <= 11)
            self.set(beam, "trunk", 4.4 + _hash(xx // 90, yy * 0, 5) * 1.6 + self.n_fine * 1.2)
            self.tone[m & (h == 12)] = .8
            rt = np.abs(noise(self.H, self.W, 38, self.seed + 43, 2) - .5)
            rm = m & (rt < .035) & ~beam
            self.set(rm, "trunk", 5.4 - rt * 70)
            self.tone[m & shift(rm, 2, 1) & ~rm] -= .9
        else:
            rt = np.abs(noise(self.H, self.W, 44, self.seed + 43, 2) - .5)
            rm = m & (rt < .03) & (self.dn > 31)
            self.set(rm, "trunk", 5.6 - rt * 70)
            self.tone[m & shift(rm, 2, 1) & ~rm] -= .9
        self.tone[top] = 6.6
        self.tone[m & (self.dn <= 2)] -= 1.6
        # trụ ốp tường đều nhau
        self.runs = self.pilaster_x()
        for x0, x1, y in self.runs:
            n = x1 - x0 + 1
            if n < 4 or s in ("dg_burrow",):
                continue
            k = max(1, round(n / 5))
            for i in range(k + 1):
                cx = int((x0 + n * i / k) * T)
                cx = min(max(cx, x0 * T + 6), (x1 + 1) * T - 7)
                self._pilaster(cx, y * T)
        # bóng mép phải/trái của mặt tường
        lft = m & ~shift(m | self.F, 0, 1)
        self.tone[lft] += 1
        rgt = m & ~shift(m | self.F, 0, -1)
        self.tone[rgt] -= 1.2

    def _pilaster(self, cx, yb):
        s = self.skin
        hw = {"dg_root": 7, "dg_hull": 0, "dg_forge": 9, "dg_bell": 9}.get(s, 8)
        if not hw:
            return
        y0, y1, x0, x1 = max(0, yb - WALL), yb, max(0, cx - hw), min(self.W, cx + hw + 1)
        sub = (slice(y0, y1), slice(x0, x1))
        m = self.face[sub]
        if m.size == 0:
            return
        u = (self.xx[sub] - cx) / hw
        h = self.yy[sub] - y0
        mat = {"dg_root": "trunk", "dg_royal": "stone", "dg_forge": "stone", "dg_bell": "stone", "dg_post": "stone"}.get(s, "stone")
        t = 4.8 - np.abs(u + .4) * 2.2 + self.by[sub] * .5
        if s == "dg_root":
            t = t + self.n_fine[sub] * 2
        elif s == "dg_forge":
            t = t + np.where(h % 16 < 1, -2, 0)
            t = np.where((np.abs(u) < .28) & (np.abs(h % 16 - 8) < 2), 6.8, t)
        elif s in ("dg_royal", "dg_bell"):
            t = t + np.where(np.abs(np.abs(u) * 3 % 1) < .22, -.9, 0)
        mm, tt = self.mat[sub], self.tone[sub]
        mm[m] = MI[mat]
        tt[m] = t[m]
        cap = m & (h < 9) & (s in ("dg_royal", "dg_bell", "dg_post"))
        tt[cap] = np.where(h < 7, 6.2 - u, 1.4)[cap]
        base = m & (h > WALL - 9)
        tt[base] = (5.4 - u * 1.4)[base]
        tt[m & (h == WALL - 9)] = 1.6
        if s in ("dg_royal", "dg_bell"):
            a = m & ((h == 11) | (h == 12) | (h == WALL - 12))
            mm[a] = MI["accent"]
            tt[a] = 5.4
        tt[m & (u > .86)] = 1.2

    # ---- sàn
    def floors(self):
        g, spec = self.g, FLOORS[self.skin]
        vpx = self.px(g.var)
        for var, (mat, fn, k, base) in spec.items():
            m = self.F & (vpx == var)
            if not m.any():
                continue
            t = base + self.n_mid * 1.3 + self.by * .6
            if fn is None:      # đất thô
                t = t + self.n_fine * 1.1 + self.n_big * 1.6
                clod = noise(self.H, self.W, 20, self.seed + 51, 2)
                t = np.where(clod > .72, t + F32(.7), np.where(clod < .24, t - F32(.6), t))
                t = np.where(shift(clod > .72, 2, 1) & (clod <= .72), t - F32(.6), t)
                peb = noise(self.H, self.W, 7, self.seed + 52) > .86
                t = np.where(peb, t + F32(1.2), np.where(shift(peb, 1, 1), t - F32(1.0), t))
            else:
                t = t + fn(self.xx, self.yy) * F32(k) + self.n_fine * .7
            self.set(m, mat, t)
        # mép hai loại sàn: viền đá
        for dy, dx in ((0, 1), (1, 0)):
            e = self.F & shift(self.F, dy, dx) & (vpx != shift(vpx, dy, dx)) & (vpx != 2) & (shift(vpx, dy, dx) != 2)
            for q in range(4):
                z = shift(e, dy * q, dx * q) & self.F
                self.tone[z] = (6.2, 4.4, 4.2, 1.8)[q]
        self.worn()

    def worn(self):
        """Phủ riêng từng hầm: rêu, tuyết lùa, cát đùn, rong, tro, bụi."""
        s, F = self.skin, self.F
        edge = np.clip(1 - blur(F.astype(F32), 14) * 1.0, 0, 1)          # gần tường
        n = self.n_mid * 1.4 + self.n_big * 1.6 + self.n_fine * .5
        vpx = self.px(self.g.var)
        if s == "dg_root":
            self._cover(F & (n + edge * .8 > .62), "moss", 3.8, 2.4)
            self._cover(F & (n < -.62) & (vpx == 3), "field", 4.4, 2.2)
        elif s == "dg_post":
            self._cover(F & (n + edge * .9 > .78), "field", 4.6, 1.4)
            self._cover(F & (n < -.74), "ice", 4.0, 1.8)
        elif s == "dg_royal":
            self._cover(F & (n + edge * .95 > .64), "field", 4.4, 2.0, True)
        elif s == "dg_hull":
            self._cover(F & (n + edge * .7 > .62), "moss", 3.4, 2.4)
            self._cover(F & (n < -.70), "field", 3.6, 2.0)
        elif s == "dg_forge":
            self._cover(F & (n + edge * .9 > .62), "field", 3.6, 2.2)
            c = np.abs(noise(self.H, self.W, 52, self.seed + 55, 2) - .5) < .007
            c &= F & (self.n_big > .02)
            self.set(c, "water", 4.6)
            self.tone[shift(c, 1, 0) & F & ~c] -= 1.2
        elif s == "dg_burrow":
            self._cover(F & (n + edge * .8 > .64), "moss", 3.6, 2.2)
            self._cover(F & (n < -.66) & (vpx == 2), "field", 4.0, 1.8)
        else:
            self._cover(F & (n + edge * .9 > .80), "field", 5.0, 1.2)
        # vết nứt gạch
        ck = np.abs(noise(self.H, self.W, 30, self.seed + 57, 2) - .5) < .006
        ck &= F & (self.n_mid > .06) & (vpx != 2)
        self.tone[ck] -= 1.8

    def _cover(self, m, mat, t0, k, ripple=False):  # type: ignore[override]
        if not m.any():
            return
        t = t0 + self.n_fine * k + self.n_mid * 1.2 + self.by * .6
        if ripple:
            t = t + np.where((self.yy + self.xx // 3 + (self.n_wob * 20).astype(np.int32)) % 9 < 2, F32(.8), F32(0))
        self.set(m, mat, t)
        self.tone[shift(m, 1, 1) & ~m & self.F] -= .9
        self.tone[m & ~shift(m, 1, 0)] += .7

    def rugs(self):
        """Thảm dài trong phòng trang trọng: khung viền vàng, hoạ tiết theo hầm."""
        g = self.g
        for x0, y0, x1, y1, var in g.rooms:
            if var != 1 or x1 - x0 < 8 or y1 - y0 < 6:
                continue
            a0, a1 = x0 + 4, x1 - 4
            b0, b1 = y0 + 3, y1 - 2
            if b1 - b0 < 2:
                b0, b1 = y0 + 2, y1 - 1
            X0, X1, Y0, Y1 = a0 * T, (a1 + 1) * T, b0 * T, (b1 + 1) * T
            sub = (slice(Y0, Y1), slice(X0, X1))
            ok = self.F[sub] & ~np.isin(self.px(g.mat)[sub], (VOID, WATER, ICE))
            xx, yy = self.xx[sub] - X0, self.yy[sub] - Y0
            e = np.minimum(np.minimum(xx, X1 - X0 - 1 - xx), np.minimum(yy, Y1 - Y0 - 1 - yy))
            t = 3.9 + self.by[sub] * .6 + self.n_mid[sub] * 1.2 + ((xx + yy) % 2) * .25
            n = 64
            a, b = np.abs(xx % n - n // 2), np.abs(yy % n - n // 2)
            t = np.where(np.abs(a + b - 22) < 2, t + 1.3, np.where(a + b < 9, t + 1.6, t))
            worn = self.n_mid[sub] + self.n_fine[sub] * .6 + self.n_big[sub] * .8 > .34
            ok &= ~worn
            mm, tt = self.mat[sub], self.tone[sub]
            mm[ok] = MI["rose"]
            tt[ok] = t[ok]
            for lo, hi, mat, tone in ((0, 2, "rose", 1.4), (5, 8, "accent", 4.6), (8, 9, "rose", 1.2), (14, 15, "accent", 3.4)):
                k = ok & (e >= lo) & (e < hi)
                mm[k] = MI[mat]
                tt[k] = tone

    def features(self):
        """Hình vẽ trên sàn cho mỗi góc phòng một nét riêng: thảm tròn, vũng nước, rễ bò, rãnh thoát, vết cháy, hoa văn khảm…"""
        g = self.g
        rnd = random.Random("feat:" + g.map_id)
        kinds = {"dg_root": ("roots", "mat", "roots", "puddle", "crack"), "dg_post": ("mat", "crack", "drain", "puddle", "crack"), "dg_royal": ("star", "mat", "crack", "drain", "star"),
                 "dg_hull": ("puddle", "drain", "crack", "puddle", "mat"), "dg_forge": ("scorch", "drain", "crack", "rail", "scorch"), "dg_burrow": ("ring", "hop", "mat", "ring", "crack"),
                 "dg_bell": ("star", "crack", "puddle", "star", "crack")}[self.skin]
        ok = np.isin(g.mat, (GROUND, PLAZA)) & ~g.keep & ~g.gate
        rug = np.zeros_like(ok)
        for x0, y0, x1, y1, var in g.rooms:
            if var == 1:
                rug[y0 + 1:y1 + 1, x0 + 2:x1 - 1] = True
        spots = [(x, y) for y in range(3, g.h - 3) for x in range(3, g.w - 3) if ok[y - 1:y + 2, x - 2:x + 3].all() and not rug[y, x]]
        rnd.shuffle(spots)
        used = []
        for x, y in spots:
            if all(abs(x - a) + abs(y - b) * 1.5 >= 11 for a, b in used):
                used.append((x, y))
                self._feature(kinds[(len(used) * 3 + len(used) // 4) % len(kinds)], x * T + 16, y * T + 16, rnd.randint(0, 999))
        self.feat = used

    def _feature(self, kind, cx, cy, seed):
        rx, ry = 66, 42
        x0, x1, y0, y1 = cx - rx, cx + rx, cy - ry, cy + ry
        sub = (slice(y0, y1), slice(x0, x1))
        F = self.F[sub]
        if F.shape != (y1 - y0, x1 - x0):
            return
        mm, tt = self.mat[sub], self.tone[sub]
        x, y = (self.xx[sub] - cx).astype(F32), (self.yy[sub] - cy).astype(F32)
        n, f, b = self.n_wob[sub], self.n_fine[sub], self.by[sub]
        worn = self.n_mid[sub] + f * .6 > .30

        def put(m, mat, t):
            m = m & F
            mm[m] = MI[mat]
            tt[m] = t[m] if isinstance(t, np.ndarray) else t
        d = np.hypot(x / 54, y / 34)
        if kind == "ring":
            r = np.hypot(x / 46, y / 32)
            m = (r < 1) & ~worn
            kid = self.skin == "dg_burrow"
            cols = (("rose", "accent", "leaf", "rose", "accent") if seed % 2 else ("leaf", "rose", "accent", "leaf", "rose")) if kid else ("rose", "rose", "accent", "rose", "rose")
            for k, c in enumerate(cols):
                put(m & (r >= 1 - .2 * (k + 1)) & (r < 1 - .2 * k), c, 2.9 + (k % 2) * .8 + b * .6 + np.where((np.arctan2(y, x) * 9 / math.pi) % 1 < .5, F32(.5), F32(0)))
            put(m & (r > .95), "under", 3.4)
        elif kind == "mat":
            m = (np.abs(x) < 34) & (np.abs(y) < 19) & ~worn
            put(m, "rose" if seed % 2 else "trunk", 4.0 + np.where((y // 5) % 2 == 0, F32(.7), F32(-.3)) + b * .5)
            put(m & ((np.abs(x) > 29) & (np.abs(x) < 32)), "accent", 4.2)
            put((np.abs(np.abs(x) - 36) < 2) & (np.abs(y) < 19) & (y % 4 < 2) & ~worn, "accent", 3.2)
        elif kind in ("puddle", "spill"):
            m = d + n * .22 + self.n_mid[sub] * .7 < .52 + (seed % 5) * .05
            mat = "water" if kind == "puddle" else "rose"
            put(m, mat, 3.0 + self.n_mid[sub] * 2 + b * .6 + (0 if kind == "puddle" else -1.2))
            e = m & ~(shift(m, 1, 0) & shift(m, 0, 1))
            put(e, mat, 1.6 if kind == "puddle" else .8)
            put(m & ~e & shift(e, 2, 1) & (f > -.1), mat, 6.4 if kind == "puddle" else 3.6)
            if kind == "puddle":
                put(m & (np.abs((y + x * .3) % 17 - 4) < 1) & (np.abs(x) < 24) & (f > .05), mat, 6.2)
        elif kind == "roots":
            rnd = random.Random(seed)
            for k in range(5):
                a = rnd.uniform(0, 6.28)
                px, py, w = rnd.uniform(-8, 8), rnd.uniform(-6, 6), 5.4
                for q in range(34):
                    a += rnd.uniform(-.24, .24)
                    px, py = px + math.cos(a) * 2.6, py + math.sin(a) * 1.8
                    w = max(1.4, w - .12)
                    z = np.hypot(x - px, (y - py) * 1.2)
                    put(z < w + 1, "ground2", 1.0)
                    put(z < w, "trunk", 5.4 - ((x - px) + (y - py)) / w * 1.1)
        elif kind == "drain":
            m = (np.abs(x) < 20) & (np.abs(y) < 14)
            put(m, "stone", 4.6 - x / 40)
            put(m & (np.abs(x) < 16) & (np.abs(y) < 10), "under", 1.0)
            if self.skin == "dg_forge":
                put(m & (np.abs(x) < 16) & (np.abs(y) < 10), "water", 4.4 + f * 3)
            put(m & (np.abs(x) < 16) & (np.abs(y) < 10) & (x % 8 < 3), "stone", 4.2)
            put(m & ((y <= -13) | (x <= -19)), "stone", 6.4)
            put(m & ((y >= 12) | (x >= 18)), "stone", 1.6)
        elif kind == "scorch":
            r = d + n * .8
            put((r < .8) & (b + .5 > r * .9), "under", 2.6 + f * 2)
            put((r < .22), "field", 5 + f * 2)
            put((r < .55) & (np.abs(f) < .03), "water", 5)
        elif kind == "rail":
            for yy0 in (-9, 9):
                put((np.abs(y - yy0) < 2.4) & (np.abs(x) < 62), "stone", 5.4 - np.abs(y - yy0))
            put((np.abs(y) < 14) & ((x + 64) % 18 < 6) & (np.abs(np.abs(y) - 9) > 2.4), "plank", 3.0 + f)
        elif kind == "star":
            a = np.arctan2(y * 1.4, x)
            r = np.hypot(x, y * 1.4)
            sp = 44 * (1 - np.abs(((a * 4 / math.pi) % 1) - .5) * 2 * .74)
            m = (r < sp) & ~worn
            put(np.abs(r - 47) < 1.6, "accent", 3.6)
            put(m, "accent" if seed % 2 else "rose", 4.2 + np.where(((a * 4 / math.pi) % 1) < .5, F32(1.0), F32(-.8)))
            put(r < 7, "stone", 6)
        elif kind == "hop":
            for k in range(5):
                bx = -52 + k * 22
                for by_ in ((-11, 11) if k % 2 else (0,)):
                    z = np.maximum(np.abs(x - bx), np.abs(y - by_))
                    put((np.abs(z - 9.5) < 1) & (f > -.25), "field", 6.4)
        else:
            c = np.abs(np.sin(x * .05 + n * 5 + seed) * 12 + y * .9 - n * 12)
            put((c < 1.5) & (d < 1), "under", 2.4)
            put((np.abs(c - 2.2) < .8) & (d < .9) & (f > -.1), "stone", 5.6)

    def pits(self):
        """Vực: mặt đá dựng phía bắc rồi tan vào tối; kênh nước: kè đá, mặt nước, lấp lánh."""
        g, s = self.g, self.skin
        V = self.up((g.mat == VOID) | self._under_span(("bridge",), VOID), wob=.06) & self.F
        if V.any():
            dv = dist_from(~V, 0, 1, 250)
            deep = np.clip(dv.astype(F32) / 74, 0, 1)
            self.set(V, "void", 2.0 + self.n_big * 2.4 + self.n_mid + self.by * .8 - np.clip(deep - .2, 0, 1) * 1.6 + (1.6 if s == "dg_bell" else 0))
            f = V & (dv <= 58 + (self.n_wob * 18).astype(np.int16))
            tx = f_slab(self.xx, dv, 30, 15, 1.2, 1) if s not in ("dg_root", "dg_burrow") else self.n_fine * 3 + np.where((self.xx + (self.n_wob * 14).astype(np.int32)) % 13 < 2, F32(-1), F32(0))
            ft = 4.2 - deep * 5.2 + tx * .8 + self.by * .8
            keep = f & (ft > .25)
            self.set(keep, "cliff", ft)
            self.set(f & ~keep, "void", .6)
            rim = self.F & ~V & (blur(V.astype(F32), 4) > .10)
            self.set(rim, "stone", 5.0 + self.n_fine * 1.6 + np.where((self.xx % 22 == 0) | (self.yy % 22 == 0), F32(-1.6), F32(0)))
            lip = rim & (shift(V, -1, 0) | shift(V, 0, 1) | shift(V, 0, -1) | shift(V, 1, 0))
            self.tone[lip] = 6.8
            outer = rim & ~(shift(rim, 1, 0) & shift(rim, -1, 0) & shift(rim, 0, 1) & shift(rim, 0, -1)) & ~lip
            self.tone[outer] = 2
            if s == "dg_bell":
                self.dots(self.jitter(18, V & ~f, .5, 61), [(0, 0, 0)], [(255, 255, 255), (170, 230, 255), (220, 190, 255)], 61, "void")
                mist = V & ~f & (noise(self.H, self.W, 80, self.seed + 62, 3) > .58)
                self.tone[mist] += 1.4
            elif s == "dg_forge":
                hot = V & ~f & (noise(self.H, self.W, 40, self.seed + 62, 2) > .62)
                self.set(hot, "water", 1.8 + self.n_fine * 2)
            else:
                fog = V & ~f & (noise(self.H, self.W, 70, self.seed + 62, 2) > .64)
                self.tone[fog] += 1.1
            self.V = V
        wet = np.isin(g.mat, (WATER,)) | self._under_span(("bridge",), WATER)
        if wet.any():
            soft = np.isin(g.var, (2,)) | (s == "dg_burrow")
            hard = self.up(wet, wob=.03) & self.F
            m = np.where(self.px(soft), self.up(wet, wob=.3), hard) & self.F
            lava = s == "dg_forge"
            d = dist_from(~m, 0, 1, 250)
            near = blur(m.astype(F32), 12)
            t = (5.6 - near * 2.4 if not lava else 2.2 + near * 3.4) + self.n_big * 1.6 + self.n_mid * 1.4 + self.by * .8
            if lava:
                pl = noise(self.H, self.W, 30, self.seed + 63, 2)
                crust = pl < .40
                t = np.where(crust, t - 2.4, np.where(shift(crust, 2, 0), t + 1, t))
            self.set(m, "water", t)
            bank = m & (d <= 13)
            self.set(bank, "stone", 3.6 - d.astype(F32) * .2 + np.where(self.xx % 24 == 0, F32(-1.4), F32(0)) + self.n_fine)
            self.tone[m & (d == 14)] -= 1.6
            kerb = self.F & ~m & (blur(m.astype(F32), 5) > .12)
            self.set(kerb, "stone", 5.2 + self.n_fine * 1.4 + np.where((self.xx % 24 == 0) | (self.yy % 24 == 0), F32(-1.6), F32(0)))
            lip = kerb & (shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1) | shift(m, 1, 0))
            self.tone[lip] = 6.8 if not lava else 6
            water = m & ~bank
            if lava:
                self.stamp(self.jitter(26, water, .5, 64), [(x, 0, 1.3) for x in range(7)], ["water"])
                glow = self.F & ~m & ~kerb & (blur(m.astype(F32), 26) + self.by * .12 > .10)
                self.tone[glow] += .7
            else:
                wave = [(x, 0, 1.3) for x in range(0, 7)] + [(x, 1, -.5) for x in range(1, 9)]
                self.stamp(self.jitter(24, water, .55, 64), wave, ["water"])
                foam = water & ~(shift(water, 2, 0) & shift(water, 0, 2) & shift(water, 0, -2) & shift(water, -2, 0)) & (self.n_fine > -.1)
                self.tone[foam] = 6.4
            self.M = m
        I = self.px(g.mat == ICE)
        if I.any():
            rr = self.P.get("ice")
            mat = "ice" if rr is not None else "ground1"
            n = noise(self.H, self.W, 60, self.seed + 65, 2)
            t = 4.4 + (n - .5) * 3 + self.by * .6 + np.where((self.xx + self.yy + (self.n_wob * 10).astype(np.int32)) % 71 < 4, F32(1.4), F32(0))
            c = np.abs(noise(self.H, self.W, 44, self.seed + 66, 2) - .5) < .007
            t = np.where(c, t - F32(1.6), t)
            self.set(I, mat, t)
            e = I & ~(shift(I, 3, 0) & shift(I, -3, 0) & shift(I, 0, 3) & shift(I, 0, -3))
            self.set(e, "stone", F32(5.4) + self.n_fine)
            self.tone[I & ~e & ~shift(I & ~e, 1, 0)] = 2

    def shade(self):
        """Bóng chân tường, bóng hắt từ tường tây, hơi ấm quanh đèn."""
        F = self.F
        d = dist_from(~F, 0, 1, 60)
        k = F & (d <= 22)
        self.tone[k] -= np.clip(1.9 - d[k] * .09 + self.by[k] * .9, 0, 3)
        w = dist_from(~F, 1, 1, 60)
        k = F & (w <= 13)
        self.tone[k] -= np.clip(1.2 - w[k] * .09 + self.by[k] * .8, 0, 2)
        for o in self.g.realm["lights"]:
            cx, cy, r = (o["x"] + .5) * T, (o["y"] + .5) * T, o["radius"] * 1.15
            y0, y1, x0, x1 = int(max(0, cy - r)), int(min(self.H, cy + r)), int(max(0, cx - r)), int(min(self.W, cx + r))
            if y0 >= y1 or x0 >= x1:
                continue
            sub = (slice(y0, y1), slice(x0, x1))
            q = np.clip(1 - np.hypot(self.xx[sub] - cx, (self.yy[sub] - cy) * 1.15) / r, 0, 1) ** 1.3
            hit = (self.F | self.face)[sub]
            self.tone[sub][hit] += (q * 1.5 + self.by[sub] * .5 * (q > 0))[hit]

    def thresholds(self):
        """Ngưỡng cửa khoá: thanh đá và vạch sáng dưới chân cửa."""
        g = self.g
        for p in g.puzzles:
            tiles = [tuple(t) for t in p["opensTiles"]]
            seen = set()
            for t in tiles:
                if t in seen:
                    continue
                grp, q = [], [t]
                seen.add(t)
                while q:
                    a = q.pop()
                    grp.append(a)
                    for b in ((a[0] + 1, a[1]), (a[0] - 1, a[1]), (a[0], a[1] + 1), (a[0], a[1] - 1)):
                        if b in tiles and b not in seen:
                            seen.add(b)
                            q.append(b)
                x0, x1, y0, y1 = min(a[0] for a in grp), max(a[0] for a in grp), min(a[1] for a in grp), max(a[1] for a in grp)
                X0, X1, Y0, Y1 = x0 * T, (x1 + 1) * T, y0 * T, (y1 + 1) * T
                horiz = x1 - x0 >= y1 - y0
                if horiz:
                    Y0 += 8
                    Y1 -= 2
                else:
                    X0 += 4
                    X1 -= 4
                sub = (slice(Y0, Y1), slice(X0, X1))
                a = (self.xx[sub] - X0) if horiz else (self.yy[sub] - Y0)
                c = (self.yy[sub] - Y0) if horiz else (self.xx[sub] - X0)
                cm = (Y1 - Y0 if horiz else X1 - X0) - 1
                ok = self.F[sub]
                t = 4.4 + np.where(a % 32 < 1, -1.8, 0) + self.by[sub] * .5
                t = np.where(c < 2, 6.6, np.where(c > cm - 2, 1.4, t))
                self.mat[sub][ok] = MI["stone"]
                self.tone[sub][ok] = t[ok]
                ln = ok & (np.abs(c - cm // 2) < 2)
                self.mat[sub][ln] = MI["accent"]
                self.tone[sub][ln] = 5

    def ground(self):
        self.shell()
        self.wall_faces()
        self.floors()
        self.rugs()
        self.features()
        self.pits()
        self.thresholds()
        self.spans()
        self.marks()
        self.shade()


# ---------------------------------------------------------------- bẫy mới của đợt 013: vẽ dấu báo trước lên nền (hợp đồng 4.2)
def _mat(p, *names):
    for n in names:
        if n in MI and p.P.get(n) is not None:
            return MI[n]
    return MI["ground2"]


def trap_ice(p, sub, m, ux, uy, xx, yy, i):
    """Mặt băng trơn: nền sáng xanh, vệt loá chéo."""
    mm, tt, n = p.mat[sub], p.tone[sub], p.n_mid[sub]
    mm[m] = _mat(p, "ice", "plaza", "shore")
    tt[m] = 5.0 + n[m] * 1.6
    glint = m & (((xx + yy) % 37) < 2) & (p.n_fine[sub] > -.1)
    tt[glint] = 7.4
    edge = m & ~(shift(m, 2, 0) & shift(m, -2, 0) & shift(m, 0, 2) & shift(m, 0, -2))
    tt[edge] = 3.4


def trap_thorns(p, sub, m, ux, uy, xx, yy, i):
    """Bụi gai: nền tối, cụm cành gai lởm chởm."""
    mm, tt = p.mat[sub], p.tone[sub]
    leaf, wood = _mat(p, "leaf2", "leaf"), _mat(p, "trunk", "plank")
    tt[m] -= 1.2
    nz = noise(m.shape[0], m.shape[1], 7, i + 31, 2)
    clump = m & (nz > .56)
    mm[clump] = leaf
    tt[clump] = 1.6 + (nz[clump] - .56) * 9
    spike = m & (nz > .5) & ((((xx * 3 + yy * 5) % 11) < 1) | (((xx * 5 - yy * 3) % 13) < 1))
    mm[spike] = wood
    tt[spike] = 2.4


def trap_rockfall(p, sub, m, ux, uy, xx, yy, i):
    """Đá rơi: sỏi vụn và đá lăn rải khắp, nền nứt."""
    mm, tt = p.mat[sub], p.tone[sub]
    stone = _mat(p, "stone", "cliff")
    nz = noise(m.shape[0], m.shape[1], 5, i + 41, 1)
    peb = m & (nz > .7)
    mm[peb] = stone
    tt[peb] = 3.0 + (nz[peb] - .7) * 14
    big = m & (noise(m.shape[0], m.shape[1], 13, i + 43, 1) > .78)
    mm[big] = stone
    tt[big] = 4.6
    tt[big & ~shift(big, 2, 0)] = 6.6
    crack = m & (np.abs(noise(m.shape[0], m.shape[1], 24, i + 45, 2) - .5) < .018)
    tt[crack] -= 2.2


def trap_geyser(p, sub, m, ux, uy, xx, yy, i):
    """Mạch phun: vài miệng lỗ tối có vành khoáng sáng."""
    mm, tt = p.mat[sub], p.tone[sub]
    crust = _mat(p, "shore", "field", "ground1")
    stone = _mat(p, "stone", "cliff")
    r = np.hypot(ux, uy)
    tt[m] += .4
    mm[m & (r < .75)] = crust
    tt[m & (r < .75)] = 5.0 + p.n_fine[sub][m & (r < .75)] * 2
    h, w = m.shape
    rng = np.random.default_rng(i + 7)
    for _ in range(max(1, (h * w) // 9000)):
        cy, cx = rng.uniform(.25, .75) * h, rng.uniform(.2, .8) * w
        d = np.hypot((xx - xx[0, 0] - cx) / 1.0, (yy - yy[0, 0] - cy) * 1.5)
        ring = m & (d < 11)
        mm[ring] = stone
        tt[ring] = 5.6
        hole = m & (d < 7)
        tt[hole] = .6


def trap_dark(p, sub, m, ux, uy, xx, yy, i):
    """Vùng tối: nền sẫm lại, mép mờ dần."""
    tt = p.tone[sub]
    r = np.hypot(ux, uy)
    tt[m] -= np.clip(1.0 - r, 0, 1)[m] * 2.4 + .4


def trap_heat(p, sub, m, ux, uy, xx, yy, i):
    """Hơi nóng: đất nứt nẻ, khe nứt hắt ánh đỏ."""
    mm, tt = p.mat[sub], p.tone[sub]
    tt[m] -= .6
    crack = m & (np.abs(noise(m.shape[0], m.shape[1], 18, i + 51, 2) - .5) < .03)
    mm[crack] = _mat(p, "accent", "glow")
    tt[crack] = 5.6
    core = crack & (np.abs(noise(m.shape[0], m.shape[1], 18, i + 51, 2) - .5) < .012)
    tt[core] = 7.2


TRAPS = {"ice": trap_ice, "thorns": trap_thorns, "rockfall": trap_rockfall, "geyser": trap_geyser, "dark": trap_dark, "heat": trap_heat}


# ---------------------------------------------------------------- bẫy / nền cản bước (dùng cho cả vùng hoang)
def paint_hazards(p):
    """Vẽ chỗ lún (bùn, tuyết dày, cát lún, rong, tro, mạng tơ) và chỗ bị đẩy (gió, nước chảy) ngay trên nền đi được."""
    g, th = p.g, p.g.theme
    yy, xx = p.grid32()
    dry = ~np.isin(p.mat, [MI[k] for k in ("water", "void", "cliff", "stone", "plank", "under")])
    walk = p.px(WALK[g.mat]) if hasattr(p, "px") else np.repeat(np.repeat(WALK[g.mat], T, 0), T, 1)
    for i, h in enumerate(g.hazards):
        X0, X1, Y0, Y1 = h["x0"] * T, (h["x1"] + 1) * T, h["y0"] * T, (h["y1"] + 1) * T
        sub = (slice(Y0, Y1), slice(X0, X1))
        ux, uy = (xx[sub] - (X0 + X1) / 2) / ((X1 - X0) / 2), (yy[sub] - (Y0 + Y1) / 2) / ((Y1 - Y0) / 2)
        shape = (np.abs(ux) ** 2.4 + np.abs(uy) ** 2.4) + p.n_wob[sub] * .9 + p.n_mid[sub] * 1.2 < .80
        m = shape & dry[sub] & walk[sub]
        mm, tt = p.mat[sub], p.tone[sub]
        n, f, b = p.n_mid[sub], p.n_fine[sub], p.by[sub]
        if h["type"] in TRAPS:
            TRAPS[h["type"]](p, sub, m, ux, uy, xx[sub], yy[sub], i)
            continue
        if h["type"] == "push":
            dx, dy = h["dx"], h["dy"]
            ln = math.hypot(dx, dy) or 1
            a = (xx[sub] * dx + yy[sub] * dy) / ln
            c = (-xx[sub] * dy + yy[sub] * dx) / ln
            streak = (np.abs((c + np.sin(a / 23.0) * 5) % 21 - 10) < 1.6) & (((a + (c // 21) * 37) % 64) < 34)
            head = (((a + (c // 21) * 37) % 64) >= 28) & (((a + (c // 21) * 37) % 64) < 34) & (np.abs((c + np.sin(a / 23.0) * 5) % 21 - 10) < 4.5 - (((a + (c // 21) * 37) % 64) - 28) * .7)
            tt[m] += .35
            k = m & (streak | head)
            tt[k] += 1.9
            continue
        mat, base = {"meadow": ("floor", 4.4), "snow": ("field" if hasattr(p, "px") else "ground", 5.2), "desert": ("shore" if not hasattr(p, "px") else "field", 4.6),
                     "underwater": ("tall", 3.2) if not hasattr(p, "px") else ("moss", 3.2), "volcano": ("floor" if not hasattr(p, "px") else "field", 3.6), "night": ("field", 3.6), "aurora": ("ground1", 4.0)}[th]
        if p.P.get(mat) is None:
            mat = "ground2"
        t = base + n * 2.2 + f * 1.8 + b * .7
        if th in ("desert",):
            r = np.hypot(ux, uy * 1.2)
            t = t + np.where((r * 60 + n * 10) % 11 < 3, -1.1, .2)
        elif th in ("meadow", "underwater"):
            t = t + np.where(np.abs(noise(m.shape[0], m.shape[1], 16, i + 5, 2) - .5) < .05, 1.4, 0)
        elif th in ("snow", "volcano"):
            t = t + np.where(f > .26, 1.0, 0)
        mm[m] = MI[mat]
        tt[m] = t[m]
        e = m & ~(shift(m, 2, 0) & shift(m, -1, 0) & shift(m, 0, 2) & shift(m, 0, -2))
        tt[e] -= 1.4
        tt[m & ~shift(m, 1, 0)] = 1.2
        if th == "night":      # mạng tơ
            r = np.hypot(xx[sub] - (X0 + X1) / 2, (yy[sub] - (Y0 + Y1) / 2) * 1.2)
            an = np.arctan2(yy[sub] - (Y0 + Y1) / 2, xx[sub] - (X0 + X1) / 2)
            w = m & ((np.abs((an * 12 / (2 * math.pi)) % 1 - .5) < .9 / np.maximum(r, 4)) | ((r + np.cos(an * 12) * 4) % 17 < 1.4))
            tt[w] = 7


# ---------------------------------------------------------------- đồ treo tường, vật nhỏ trên sàn
def banner(P, seed, c="rose", sym="star", w=24, h=42):
    cv = Cv(w + 8, h + 8, seed)
    x0, x1 = 4, 4 + w
    cv.fill(cv.poly([(x0, 5), (x1, 5), (x1, h - 4), ((x0 + x1) / 2, h + 4), (x0, h - 4)]), P[c], cv.grad(x0, 0, x1, 0, 5.2, 2.6) + np.sin(xy(cv)[1] * .7) * .5)
    cv.fill(cv.rect(x0 + 2, 5, x0 + 3, h - 5) | cv.rect(x1 - 3, 5, x1 - 2, h - 5), P["accent"], 5)
    cx, cy = (x0 + x1) / 2, 20
    if sym == "sun":
        cv.fill(cv.ell(cx, cy, 6), P["accent"], 6)
    elif sym == "moon":
        cv.fill(cv.ell(cx, cy, 7) & ~cv.ell(cx + 3, cy - 2, 6), P["accent"], 6.6)
    elif sym == "letter":
        cv.fill(cv.rect(cx - 7, cy - 5, cx + 7, cy + 5), P["plaster"], 6)
        cv.fill(cv.line([(cx - 7, cy - 5), (cx, cy + 1), (cx + 7, cy - 5)], 1), P["rose"], 2)
    elif sym == "sword":
        cv.fill(cv.rect(cx - 1, cy - 10, cx + 1, cy + 10) | cv.rect(cx - 5, cy + 3, cx + 5, cy + 5), P["accent"], 6)
    elif sym == "wheat":
        for k in range(4):
            cv.fill(cv.ell(cx - 3, cy - 7 + k * 5, 3, 2) | cv.ell(cx + 3, cy - 7 + k * 5, 3, 2), P["accent"], 6)
        cv.fill(cv.rect(cx, cy - 9, cx, cy + 13), P["accent"], 5)
    else:
        cv.fill(cv.poly([(cx, cy - 9), (cx + 3, cy - 3), (cx + 9, cy), (cx + 3, cy + 3), (cx, cy + 9), (cx - 3, cy + 3), (cx - 9, cy), (cx - 3, cy - 3)]), P["accent"], 6.6)
    cv.fill(cv.rect(x0 - 2, 2, x1 + 2, 5), P["plank"], 5)
    return finish(cv, P, (w + 8) // 2, h + 4)


def wall_kit(P, skin):
    """Đồ treo tường của từng hầm (rộng ≤ 60 px, cao ≤ 50 px)."""
    out = []

    def new(w, h, seed=1):
        return Cv(w, h, seed)

    if skin == "dg_root":
        out.append(banner(P, 1, "rose", "wheat"))
        cv = new(52, 40)      # giá treo nông cụ
        cv.fill(cv.rect(2, 8, 50, 12), P["plank"], 5)
        for k, x in enumerate((8, 20, 32, 43)):
            cv.fill(cv.rect(x, 10, x + 1, 36), P["trunk"], 4.4)
            cv.fill(cv.poly([(x - 4, 30), (x + 6, 30), (x + 5, 37), (x - 2, 37)]) if k % 2 else cv.rect(x - 5, 33, x + 6, 36), P["stone"], 5.6)
        out.append(finish(cv, P, 26, 38, None, "trunk"))
        cv = new(60, 34)      # bó lúa khô treo
        for k in range(4):
            x = 8 + k * 14
            cv.fill(cv.poly([(x - 2, 2), (x + 2, 2), (x + 6, 28), (x - 6, 28)]), P["field"], 5 - k % 2 + np.sin(xy(cv)[1] * 2.2) * .8)
            cv.fill(cv.rect(x - 3, 10, x + 3, 12), P["roof"], 4)
        out.append(finish(cv, P, 30, 30, None, "trunk"))
        cv = new(44, 44)      # hốc tường có hũ
        cv.fill(cv.ell(22, 22, 18, 18) | cv.rect(4, 22, 40, 40), P["under"], 1.2)
        cv.fill(cv.ell(16, 34, 6, 7) | cv.ell(30, 35, 5, 6), P["roof"], cv.ball(20, 32, 16, None, 1, 6))
        cv.fill(cv.rect(4, 40, 40, 42), P["plank"], 5)
        out.append(finish(cv, P, 22, 42, None, "trunk"))
    elif skin == "dg_post":
        out.append(banner(P, 2, "roof2", "letter"))
        cv = new(56, 42)      # cửa sổ băng
        cv.fill(cv.rect(4, 2, 52, 40), P["stone"], 5)
        cv.fill(cv.rect(8, 6, 48, 36), P["ice"], cv.grad(8, 6, 48, 36, 6.8, 2.4))
        cv.fill(cv.rect(27, 6, 29, 36) | cv.rect(8, 20, 48, 22), P["stone"], 3)
        out.append(finish(cv, P, 28, 40))
        cv = new(40, 44)      # đồng hồ treo
        cv.fill(cv.poly([(4, 16), (20, 2), (36, 16), (36, 42), (4, 42)]), P["plank"], 4.4)
        cv.fill(cv.ell(20, 22, 10), P["plaster"], 6)
        cv.fill(cv.line([(20, 22), (20, 15)], 1) | cv.line([(20, 22), (25, 25)], 1), P["trunk"], 0)
        out.append(finish(cv, P, 20, 42, None, "trunk"))
        cv = new(58, 36)      # bảng ghim thư
        cv.fill(cv.rect(2, 2, 56, 34), P["plank"], 4.4)
        cv.fill(cv.rect(5, 5, 53, 31), P["trunk"], 4.6)
        for k in range(6):
            x, y = 8 + (k % 3) * 15, 8 + (k // 3) * 12
            cv.fill(cv.rect(x, y, x + 10, y + 7), P["plaster"], 6 - k % 2)
            cv.fill(cv.rect(x + 5, y, x + 6, y + 1), P["rose"], 5)
        out.append(finish(cv, P, 29, 34, None, "trunk"))
    elif skin == "dg_royal":
        out.append(banner(P, 3, "rose", "sun", 26, 46))
        out.append(banner(P, 4, "roof2", "sun", 26, 46))
        cv = new(58, 44)      # phù điêu bữa tiệc
        cv.fill(cv.rect(2, 2, 56, 42), P["stone"], 5)
        cv.fill(cv.rect(5, 5, 53, 39), P["cliff"], 3.4)
        for k in range(4):
            x = 11 + k * 12
            cv.fill(cv.ell(x, 15, 4) | cv.poly([(x - 5, 36), (x + 5, 36), (x + 3, 20), (x - 3, 20)]) | cv.rect(x + 2, 22, x + 8, 24), P["stone"], 5.6 - k * .2)
        out.append(finish(cv, P, 29, 42))
        cv = new(44, 44)      # cửa sổ lưới hoa
        cv.fill(cv.ell(22, 22, 20), P["accent"], cv.ball(22, 22, 20, None, 2, 6.6))
        cv.fill(cv.ell(22, 22, 16), P["roof2"], 4.6)
        for k in range(6):
            a = math.pi * k / 6
            cv.fill(cv.line([(22 - math.cos(a) * 16, 22 - math.sin(a) * 16), (22 + math.cos(a) * 16, 22 + math.sin(a) * 16)], 2) & cv.ell(22, 22, 16), P["accent"], 5)
        out.append(finish(cv, P, 22, 42))
    elif skin == "dg_hull":
        for k in range(2):    # cửa sổ tròn
            cv = new(40, 40, k)
            cv.fill(cv.ell(20, 20, 18), P["accent"], cv.ball(20, 20, 18, None, 1.4, 6.4))
            cv.fill(cv.ell(20, 20, 13), P["water"], cv.grad(8, 8, 32, 32, 6.6, 2))
            if k:
                cv.fill(cv.line([(12, 14), (20, 22), (16, 30)], 1) | cv.line([(20, 22), (30, 18)], 1), P["plaster"], 7)
            cv.fill(cv.rect(19, 7, 20, 33), P["accent"], 3)
            for q in range(8):
                a = math.pi * q / 4
                cv.fill(cv.ell(20 + math.cos(a) * 15.5, 20 + math.sin(a) * 15.5, 1.5), P["accent"], 7)
            out.append(finish(cv, P, 20, 38))
        cv = new(58, 40)      # hải đồ
        cv.fill(cv.rect(2, 4, 56, 36), P["plaster"], 5 + (noise(40, 58, 10, 2) - .5) * 2)
        cv.fill(cv.line([(8, 30), (20, 18), (34, 24), (48, 10)], 1) & (xy(cv)[1] % 5 < 3), P["rose"], 4)
        cv.fill(cv.line([(44, 6), (52, 14)], 2) | cv.line([(52, 6), (44, 14)], 2), P["rose"], 4.6)
        cv.fill(cv.rect(0, 2, 57, 5) | cv.rect(0, 35, 57, 38), P["plank"], 4)
        out.append(finish(cv, P, 29, 38, None, "trunk"))
        cv = new(56, 46)      # ống nước chạy tường
        cv.fill(cv.rect(0, 10, 55, 18), P["roof2"], cv.grad(0, 10, 0, 18, 6, 2))
        cv.fill(cv.rect(24, 18, 32, 45), P["roof2"], cv.grad(24, 0, 32, 0, 6, 2))
        hoop(cv, 28, 14, 9, 9, P["rose"], 4.8, 3)
        out.append(finish(cv, P, 28, 45))
    elif skin == "dg_forge":
        out.append(banner(P, 5, "rose", "sword"))
        cv = new(46, 48)      # khiên và kiếm bắt chéo
        cv.fill(cv.line([(4, 4), (42, 44)], 4) | cv.line([(42, 4), (4, 44)], 4), P["plaster"], 6)
        cv.fill(cv.poly([(10, 10), (36, 10), (36, 26), (23, 42), (10, 26)]), P["stone"], cv.grad(10, 0, 36, 0, 6, 2.4))
        cv.fill(cv.poly([(23, 16), (30, 24), (23, 34), (16, 24)]), P["accent"], 5)
        out.append(finish(cv, P, 23, 46))
        cv = new(50, 44)      # cửa thông gió lửa
        cv.fill(cv.rect(2, 4, 48, 42), P["stone"], 4.4)
        cv.fill(cv.rect(6, 8, 44, 38), P["water"], cv.grad(0, 8, 0, 38, 2.4, 6.6))
        for q in range(6, 45, 6):
            cv.fill(cv.rect(q, 8, q + 2, 38), P["under"], 1.6)
        out.append(finish(cv, P, 25, 42))
        cv = new(60, 44)      # xích treo móc
        for k in range(3):
            for q in range(6 + k % 2):
                hoop(cv, 10 + k * 20, 4 + q * 5, 3, 3, P["stone"], 6 - (q % 2) * 2, 1)
            cv.fill(cv.line([(10 + k * 20, 34), (14 + k * 20, 40), (8 + k * 20, 42)], 2), P["stone"], 6)
        out.append(finish(cv, P, 30, 42))
    elif skin == "dg_burrow":
        for c, sym in (("rose", "moon"), ("roof2", "star")):
            out.append(banner(P, 6, c, sym, 22, 30))
        cv = new(48, 36)      # tranh trẻ con vẽ
        cv.fill(cv.rect(2, 2, 46, 34), P["plank"], 5)
        cv.fill(cv.rect(5, 5, 43, 31), P["plaster"], 6)
        cv.fill(cv.ell(14, 13, 5), P["accent"], 6)
        cv.fill(cv.rect(8, 25, 40, 28), P["leaf"], 4)
        cv.fill(cv.poly([(24, 25), (24, 16), (31, 10), (38, 16), (38, 25)]), P["rose"], 4.6)
        out.append(finish(cv, P, 24, 34, None, "trunk"))
        cv = new(40, 40)      # cửa sổ tròn nhìn rễ
        cv.fill(cv.ell(20, 20, 17), P["plank"], cv.ball(20, 20, 17, None, 2, 6.4))
        cv.fill(cv.ell(20, 20, 13), P["roof2"], cv.grad(8, 8, 32, 32, 5.6, 1.6))
        cv.fill(cv.rect(19, 7, 21, 33) | cv.rect(7, 19, 33, 21), P["plank"], 4)
        out.append(finish(cv, P, 20, 38, None, "trunk"))
        cv = new(60, 26)      # kệ sách nhỏ
        cv.fill(cv.rect(2, 20, 58, 23), P["plank"], 5)
        x = 4
        r = random.Random(2)
        while x < 52:
            w, h = r.randint(3, 6), r.randint(9, 16)
            cv.fill(cv.rect(x, 20 - h, x + w - 1, 19), P[r.choice(("rose", "roof2", "leaf", "accent", "plaster"))], 4.6)
            x += w
        out.append(finish(cv, P, 30, 24, None, "trunk"))
    else:
        out.append(banner(P, 7, "rose", "star", 26, 46))
        cv = new(40, 50)      # cửa sổ vòm sao
        cv.fill(cv.ell(20, 18, 17, 16) | cv.rect(3, 18, 37, 48), P["stone"], 5.6)
        g = cv.ell(20, 18, 13, 12) | cv.rect(7, 18, 33, 45)
        cv.fill(g, P["void"], cv.grad(0, 6, 0, 45, 1.4, 6.4))
        for a, b in ((12, 16), (24, 12), (28, 26), (14, 30), (21, 38), (18, 22)):
            cv.fill(cv.rect(a, b, a + 1, b + 1), P["field"], 7)
        cv.fill(cv.rect(19, 6, 20, 45), P["stone"], 4)
        out.append(finish(cv, P, 20, 48))
        cv = new(52, 44)      # chòm sao khắc tường
        pts = [(6, 34), (16, 14), (26, 24), (36, 8), (46, 26)]
        cv.fill(cv.line(pts, 1), P["accent"], 4)
        for a, b in pts:
            cv.fill(cv.poly([(a, b - 4), (a + 4, b), (a, b + 4), (a - 4, b)]), P["accent"], 7)
        out.append(finish(cv, P, 26, 42))
        cv = new(56, 30)      # chuông con treo dây
        cv.fill(cv.line([(2, 3), (28, 8), (54, 3)], 1), P["plank"], 4)
        for k in range(5):
            x = 8 + k * 10
            cv.fill(cv.poly([(x - 2, 9), (x + 2, 9), (x + 5, 20), (x - 5, 20)]), P["accent"], cv.grad(x - 5, 0, x + 5, 0, 6.6, 3))
            cv.fill(cv.ell(x, 21, 1.6), P["accent"], 3)
        out.append(finish(cv, P, 28, 24))
    return out


def floor_bits(P, skin):
    """Vật nhỏ nằm sàn, đi qua được."""
    bone = [tiny(P, BONE, {"a": ("plaster", 6), "b": ("plaster", 3)}), tiny(P, SKULL, {"a": ("plaster", 6), "b": ("plaster", 5), "c": ("plaster", 1), "d": ("trunk", 0)})]
    pot = tiny(P, POT, {"a": ("roof", 5), "b": ("roof", 4), "c": ("roof", 2), "d": ("roof", 0)})
    twig = tiny(P, TWIG, {"a": ("trunk", 5), "b": ("trunk", 2)})
    stones = [rock(P, 70 + i, 11 + i * 3, 8 + i * 2, "stone") for i in range(2)]
    paper = tiny(P, ["aaaaaaaa.", "abaaaaba.", "aabaabaac", "aaabbaaac", "aaaaaaaac", ".cccccccc"], {"a": ("plaster", 6), "b": ("plaster", 2), "c": ("under", 2)})
    straw = tiny(P, ["..a....a...b", ".a..b.a..b..", "aab.ba.ab.aa", "..baabba.b..", "a..b.a..ba.b"], {"a": ("field", 5), "b": ("field", 2)})
    coin = tiny(P, [".aa....", "abba.aa", "abbaabb", ".aa.abb", "aa...aa", "bba....", ".a....."], {"a": ("accent", 6), "b": ("accent", 3)})
    gear = tiny(P, ["..a.a..", ".aaaaa.", "aab.baa", ".a...a.", "aab.baa", ".aaaaa.", "..a.a.."], {"a": ("stone", 5), "b": ("stone", 2)})
    star = [tiny(P, STARF, {"a": ("accent", 4), "b": ("accent", 6), "c": ("field", 7)})]
    toy = tiny(P, ["..aa...", ".abba..", ".abba..", "..aa...", "cccddd.", "cccddd.", "cccddd."], {"a": ("rose", 4), "b": ("rose", 6), "c": ("roof2", 4), "d": ("leaf", 4)})
    icec = tiny(P, ICEC, {"a": ("ground2", 7), "b": ("ground2", 5), "c": ("ground2", 2), "d": ("ground", 2)})
    shell = tiny(P, SHELL, {"a": ("leaf", 6), "b": ("leaf", 4), "c": ("leaf", 1)})
    ember = tiny(P, EMBER, {"a": ("water", 5), "b": ("water", 6), "c": ("water", 7), "d": ("cliff", 1)})
    glowm = tiny(P, GLOWM, {"a": ("accent", 4), "b": ("accent", 7), "d": ("plaster", 5)})
    return {"dg_root": [straw, straw, straw, twig, glowm, stones[0], pot] + bone[:1], "dg_post": [paper, paper, paper, icec, icec, stones[0], twig],
            "dg_royal": [pot, coin, bone[0], stones[0], pot, coin, bone[1]], "dg_hull": [shell, shell, coin, twig, stones[0], pot],
            "dg_forge": [ember, gear, gear, stones[0], stones[1], bone[1], bone[0]], "dg_burrow": [toy, toy, paper, glowm, twig, straw],
            "dg_bell": star * 3 + [icec, stones[0], shard(P, 71, 5, 13, "leaf2", 3)]}[skin]


def place(p):
    g, P = p.g, p.P
    rnd = random.Random("rooms:" + g.map_id)
    items = []

    def put(spr, bx, by, flat=False, shadow=True):
        s = spr.shadow
        if shadow and s:
            if s[0] == "rect":
                p.shadow(bx + 8, by - s[2] * .25, s[1] + 10, s[2] * .7, 1.6)
                p.shadow(bx + 12, by - 2, s[1] + 4, 8, 1.0)
            else:
                p.shadow(bx + s[0] * .22, by - 1, s[0] * 1.05, max(3, s[1]), 1.8)
        items.append((spr, round(bx), round(by), flat))

    # đồ treo tường
    kit = wall_kit(P, p.skin)
    torches = [(o["x"], o["y"]) for o in g.realm["lights"] if not o.get("bare")]
    blocked = [(q.x, q.y, q.opts.get("fw", 1)) for q in g.props]
    n = 0
    for x0, x1, y in p.runs:
        w = x1 - x0 + 1
        if w < 4:
            continue
        k = max(1, round(w / 5))
        for i in range(k):
            cx = x0 + w * (i + .5) / k
            if any(abs(cx - .5 - tx) < 1.4 and abs(y - ty) < 2.5 for tx, ty in torches):
                cx += 1.6 if cx + 2.4 < x1 + 1 else -1.6
                if any(abs(cx - .5 - tx) < 1.4 and abs(y - ty) < 2.5 for tx, ty in torches):
                    continue
            if cx - 1 < x0 or cx + 1 > x1 + 1:
                continue
            if any(abs(cx - bx) < bw / 2 + .4 and 0 <= by - 1 - y <= 1.2 and bw >= 4 for bx, by, bw in blocked):
                continue
            if rnd.random() < .16:
                continue
            spr = kit[(n * 2 + (n // len(kit)) + g.realm["order"]) % len(kit)]
            n += 1
            put(spr, cx * T, y * T - 12 + (0 if spr.a.shape[0] > 40 else -4), flat=True, shadow=False)

    # khung cửa: lối đi dọc xuyên tường bắc của một phòng
    ft = p.ft
    for y in range(2, g.h - 1):
        x = 1
        while x < g.w - 1:
            if ft[y, x] and not ft[y, x - 1]:
                a = x
                while x < g.w - 1 and ft[y, x]:
                    x += 1
                b = x - 1
                if 2 <= b - a + 1 <= 5 and ft[y - 1, a:b + 1].all() and ft[y - 2, a:b + 1].all() and not ft[y - 1, a - 1] and not ft[y - 1, b + 1] \
                        and not ft[y - 2, a - 1] and not ft[y - 2, b + 1] and ft[y + 1, a - 1] and ft[y + 1, b + 1] and not ft[y, b + 1]:
                    put(KINDS["door_arch"](P, b - a + 1, 1, 1, skin=p.skin), (a + b + 1) / 2 * T, (y + 1) * T - 1, shadow=False)
            else:
                x += 1

    for pr in g.props:
        o = dict(pr.opts)
        fw, fh, seed = o.pop("fw", 1), o.pop("fh", 1), o.pop("seed", int(pr.x * 3 + pr.y))
        for k in ("big", "hidden"):
            o.pop(k, None)
        spr = KINDS[pr.kind](P, fw, fh, seed, theme=g.theme, **o)
        put(spr, pr.x * T, pr.y * T - (4 if fh == 1 else 6))

    # vật nhỏ: dày ở góc và chân tường, thưa giữa phòng
    bits = floor_bits(P, p.skin)
    for y in range(2, g.h - 1):
        for x in range(1, g.w - 1):
            if g.mat[y, x] not in (GROUND, PLAZA) or g.gate[y, x]:
                continue
            edge = (~ft[y - 1:y + 2, x - 1:x + 2]).sum() + (g.mat[y - 1:y + 2, x - 1:x + 2] == SOLID).sum()
            if rnd.random() > (.17 if edge >= 2 else .035):
                continue
            spr = rnd.choice(bits)
            if g.keep[y, x] and spr.a.shape[0] > 12:
                continue
            put(spr, x * T + rnd.randint(8, 24), y * T + rnd.randint(16, 28), flat=True)
    return items


def paint(g):
    p = Rooms(g)
    p.ground()
    paint_hazards(p)
    items = place(p)
    rgb = p.render()
    draw_decals(p, rgb)
    return compose(p, rgb, items)


def paint_wilds(g):
    p = Painter(g)
    p.ground()
    paint_hazards(p)
    items = place_props(p)
    rgb = p.render()
    draw_decals(p, rgb)
    return compose(p, rgb, items)


_ = (Sprite, bayer, rubble, PAD)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.parse_args()
    print("Dùng map_zone_draw.py để vẽ.")
