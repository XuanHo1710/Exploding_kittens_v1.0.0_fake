"""Vẽ hiệu ứng chiêu riêng cho 13 Anh Hùng: mỗi người ba dải (hit, cast, big) và một dải mảnh nhỏ (bits).

    hit  : 8 khung 96×96, nổ ở mục tiêu mỗi nhịp trúng
    cast : 8 khung 96×96, vòng dưới chân / quanh người tung chiêu (lặp được)
    big  : 8 khung 160×160, nhát kết của chiêu cuối
    bits : 8 mảnh 16×16 bay ra (lá, giọt màu, đá, bông tuyết, cát, giọt nước, lông quạ…)

Lớp vẽ (từ dưới lên): quầng năng lượng lượng tử 5 tông có chấm ô cờ ở ranh giới tông → hình đặc (đa giác, đá, băng)
có viền tối → mảnh nhỏ. Alpha chỉ 0 hoặc 255, không làm mờ. Mỗi lần chạy ra đúng các điểm ảnh cũ.

    python3 tools/expedition/export_hero_vfx.py
    python3 tools/expedition/export_hero_vfx.py --only gustave_blade --preview server/tmp/agent7/vfx
"""

from __future__ import annotations

import argparse
import math
import os
import random

import numpy as np
from PIL import Image

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = os.path.join(REPO, "database-astral-expedition", "vfx", "heroes")
TAU = math.pi * 2
FRAMES = 8
LEVELS = (0.82, 0.58, 0.36, 0.19, 0.08)
BAYER = np.array([[0.0, 0.5], [0.75, 0.25]]) - 0.375

# core, bright, mid, dark, deep
RAMP = {
    "wind": ["f2fff6", "b6f5c6", "63cf8d", "2f8660", "174a3c"],
    "leaf": ["e8f7b0", "a8e070", "5cae4a", "2f7038", "183f26"],
    "red": ["ffe2d2", "ff9a82", "e0564a", "a3303c", "5c1a2c"],
    "yellow": ["fffbe0", "ffe58a", "f0b93a", "b87724", "6b3f1a"],
    "blue": ["e6f6ff", "96d0f8", "3f8fd6", "2a5aa0", "1c3064"],
    "forge": ["fff6d0", "ffc46a", "ea7a30", "9c3c22", "4c1c18"],
    "stone": ["e0d2c0", "a89684", "776659", "4b3f3a", "2a2325"],
    "ice": ["ffffff", "c8f0ff", "82c8f0", "4684c0", "254878"],
    "sand": ["fff8dc", "f5d890", "d8a54c", "96682c", "543818"],
    "sea": ["f0ffff", "9cecf0", "3fb4cc", "1f7090", "143f5c"],
    "dark": ["f4e6ff", "b07ae8", "5c30a0", "2c1654", "120828"],
    "fire": ["fffbd8", "ffd060", "fa7a2a", "bc3420", "5a161c"],
    "song": ["fff0f8", "bcd8ff", "6c9cf0", "3c5cb8", "202f70"],
    "pink": ["fff4fa", "ffc4de", "e884b4", "a04c84", "562450"],
    "sun": ["fffdea", "ffe690", "fab83c", "c2742a", "6c3a1e"],
    "moon": ["ffffff", "d8e2fa", "9aaedc", "5a6ca8", "2c3668"],
    "frost": ["ffffff", "dcf2ff", "a0ccf0", "5c88bc", "30486c"],
    "time": ["fff6ff", "ecc6ff", "b484e6", "704aaa", "382660"],
    "gold": ["fffbe0", "ffe08a", "d8a540", "8c6228", "4c3418"],
    "dawn": ["fffbe6", "ffd88a", "ff9a2e", "c8541c", "64241a"],
}


def rgb(h: str) -> tuple[int, int, int]:
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


class Cell:
    """Một khung hình: ảnh RGBA cứng cạnh, toạ độ tính từ tâm khung."""

    def __init__(self, size: int) -> None:
        self.n = size
        self.img = np.zeros((size, size, 4), np.uint8)
        c = np.arange(size) + 0.5 - size / 2
        self.X, self.Y = np.meshgrid(c, c)
        bay = np.tile(BAYER, (size // 2 + 1, size // 2 + 1))[:size, :size]
        self.dither = bay * 0.09

    # ---- trường năng lượng
    def zero(self) -> np.ndarray:
        return np.zeros((self.n, self.n))

    def disc(self, cx: float, cy: float, r: float, k: float = 1.0, sy: float = 1.0) -> np.ndarray:
        d = np.hypot(self.X - cx, (self.Y - cy) / sy) / max(r, 0.5)
        return k * np.clip(1 - d, 0, 1) ** 0.8

    def ring(self, cx: float, cy: float, r: float, w: float, k: float = 1.0, sy: float = 1.0) -> np.ndarray:
        d = np.abs(np.hypot(self.X - cx, (self.Y - cy) / sy) - r) / max(w, 0.5)
        return k * np.clip(1 - d, 0, 1)

    def arc(self, cx: float, cy: float, r: float, w: float, a0: float, a1: float, k: float = 1.0, sy: float = 1.0, head: float = 0.5) -> np.ndarray:
        """lưỡi liềm từ góc a0 tới a1 (vòng), dày nhất ở vị trí `head` (0..1), hai đầu nhọn"""
        dx, dy = self.X - cx, (self.Y - cy) / sy
        ang = (np.arctan2(dy, dx) / TAU - a0) % 1.0
        span = max(1e-3, a1 - a0)
        u = ang / span
        inside = u <= 1
        t = np.where(u < head, u / max(head, 1e-3), (1 - u) / max(1 - head, 1e-3))
        width = np.maximum(0.6, w * np.clip(t, 0, 1) ** 0.7)
        d = np.abs(np.hypot(dx, dy) - r) / width
        return np.where(inside, k * np.clip(1 - d, 0, 1), 0)

    def streak(self, x0: float, y0: float, x1: float, y1: float, w0: float, w1: float, k: float = 1.0) -> np.ndarray:
        vx, vy = x1 - x0, y1 - y0
        ln = max(1e-3, vx * vx + vy * vy)
        t = np.clip(((self.X - x0) * vx + (self.Y - y0) * vy) / ln, 0, 1)
        d = np.hypot(self.X - (x0 + vx * t), self.Y - (y0 + vy * t))
        w = np.maximum(0.6, w0 + (w1 - w0) * t)
        return k * np.clip(1 - d / w, 0, 1) ** 0.8

    def cut(self, x0: float, y0: float, x1: float, y1: float, w: float, k: float = 1.0) -> np.ndarray:
        """vết chém: dày ở giữa, nhọn hai đầu"""
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        return np.maximum(self.streak(x0, y0, mx, my, 0.5, w, k), self.streak(mx, my, x1, y1, w, 0.5, k))

    def paint(self, e: np.ndarray, ramp: str, cut: float = 0.08) -> None:
        e = np.where(e > 0, e + self.dither * (e < 0.8), 0)
        cols = [rgb(h) for h in RAMP[ramp]]
        done = np.zeros(e.shape, bool)
        for lv, col in zip(LEVELS, cols):
            m = (e >= max(lv, cut)) & ~done
            self.img[m] = (*col, 255)
            done |= m

    # ---- hình đặc
    def mask_poly(self, pts: list[tuple[float, float]]) -> np.ndarray:
        x, y = self.X, self.Y
        inside = np.zeros(x.shape, bool)
        j = len(pts) - 1
        for i in range(len(pts)):
            xi, yi = pts[i]
            xj, yj = pts[j]
            if yi != yj:
                cross = ((yi > y) != (yj > y)) & (x < (xj - xi) * (y - yi) / (yj - yi) + xi)
                inside ^= cross
            j = i
        return inside

    def fill(self, mask: np.ndarray, color: str) -> None:
        self.img[mask] = (*rgb(color), 255)

    def outline(self, mask: np.ndarray, color: str) -> None:
        m = mask
        grow = np.zeros_like(m)
        grow[1:] |= m[:-1]
        grow[:-1] |= m[1:]
        grow[:, 1:] |= m[:, :-1]
        grow[:, :-1] |= m[:, 1:]
        self.img[grow & ~m] = (*rgb(color), 255)

    def solid(self, pts: list[tuple[float, float]], ramp: str, tone: int = 2, light: tuple[float, float] = (-0.5, -0.8)) -> None:
        """đa giác đặc, hai mặt sáng tối, viền tối"""
        m = self.mask_poly(pts)
        if not m.any():
            return
        self.outline(m, RAMP[ramp][4])
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        lit = ((self.X - cx) * light[0] + (self.Y - cy) * light[1]) > 0
        self.fill(m & ~lit, RAMP[ramp][min(4, tone + 1)])
        self.fill(m & lit, RAMP[ramp][max(0, tone - 1)])
        edge = m & ~np.roll(m, 1, axis=0)
        self.fill(edge & lit, RAMP[ramp][0])

    def line(self, x0: float, y0: float, x1: float, y1: float, color: str, w: int = 1) -> None:
        c = self.n / 2
        steps = int(max(abs(x1 - x0), abs(y1 - y0), 1) * 1.2)
        for i in range(steps + 1):
            k = i / steps
            px, py = int(x0 + (x1 - x0) * k + c), int(y0 + (y1 - y0) * k + c)
            a, b = max(0, px - (w - 1) // 2), max(0, py - (w - 1) // 2)
            self.img[b:max(0, py + w // 2 + 1), a:max(0, px + w // 2 + 1)] = (*rgb(color), 255)

    def stamp(self, x: float, y: float, rows: list[str], pal: dict[str, str], s: int = 1, turn: int = 0) -> None:
        g = [list(r) for r in rows]
        for _ in range(turn % 4):
            g = [list(r) for r in zip(*g[::-1])]
        h, w = len(g), len(g[0])
        ox, oy = int(round(x + self.n / 2 - w * s / 2)), int(round(y + self.n / 2 - h * s / 2))
        for j in range(h):
            for i in range(w):
                col = pal.get(g[j][i])
                if not col:
                    continue
                for b in range(s):
                    for a in range(s):
                        px, py = ox + i * s + a, oy + j * s + b
                        if 0 <= px < self.n and 0 <= py < self.n:
                            self.img[py, px] = (*rgb(col), 255)


def polar(a: float, r: float, sy: float = 1.0) -> tuple[float, float]:
    return math.cos(a * TAU) * r, math.sin(a * TAU) * r * sy


def ease(k: float) -> float:
    k = min(1.0, max(0.0, k))
    return 1 - (1 - k) ** 2


# ------------------------------------------------------------------ mảnh nhỏ
LEAF = ["...##.", "..#gG#", ".#gGg#", "#gGg#.", "#gg#..", ".##..."]
DROP = ["..#..", ".#c#.", ".#c#.", "#ccw#", "#ccc#", ".###."]
SPLAT = [".##..", "#cw#.", "#ccc#", ".#cc#", "..##."]
ROCK = [".###..", "#wcc#.", "#cccc#", "#cdcd#", ".####."]
FLAKE = ["..#..", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "..#.."]
FEATHER = ["....##", "..##c#", ".#cc#.", "#cc#..", "#c#...", "##...."]
NOTE = ["..####", "..#..#", "..#..#", "..#..#", "###.##", "######", "##.##."]
BUBBLE = [".###.", "#w..#", "#...#", "#...#", ".###."]
EMBER = [".#.", "#w#", "#c#", ".#."]
STAR = ["...#...", "...c...", "..cwc..", "#cwwwc#", "..cwc..", "...c...", "...#..."]
PLATE = ["..###..", ".#wwc#.", "#wwccc#", "#wcccd#", ".#ccd#.", "..#d#..", "...#..."]
GEAR = [".#.#.#.", "#######", ".##.##.", "##...##", ".##.##.", "#######", ".#.#.#."]
SUNBIT = ["#..#..#", ".#ccc#.", ".cwwwc.", "#cwwwc#", ".cwwwc.", ".#ccc#.", "#..#..#"]
MOONBIT = ["..###.", ".#w#..", "#wc...", "#wc...", "#wcc..", ".#wc#.", "..###."]
SLIVER = ["....#", "...w#", "..wc#", ".wc#.", "#c#..", "#...."]


def pal(ramp: str) -> dict[str, str]:
    r = RAMP[ramp]
    return {"#": r[4], "c": r[2], "w": r[0], "d": r[3], "g": r[2], "G": r[1]}


# ------------------------------------------------------------------ 1. Miran · lá gió
def miran_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    if f < 6:
        e = np.maximum(e, c.arc(-4, 12, 40, 11 - f * 1.5, 0.52, 0.52 + 0.42 * ease((f + 1) / 3), 1.1 - k * 0.5, 0.8, 0.72))
    if 1 <= f < 7:
        e = np.maximum(e, c.arc(4, -12, 38, 10 - f * 1.2, 0.02, 0.02 + 0.42 * ease(f / 3), 1.1 - k * 0.6, 0.8, 0.72))
    for j in range(3):  # dải gió xoáy
        e = np.maximum(e, c.arc(0, 0, 14 + j * 9 + k * 8, 4 * (1 - k) + 0.6, 0.2 * j + k * 0.9, 0.2 * j + k * 0.9 + 0.3, 0.85 * (1 - k * 0.45), 0.6, 0.8))
    c.paint(e, "wind")
    for j in range(9):
        a, r = j * 0.111 + 0.03 + k * 0.35, 8 + ease(k) * (24 + (j * 7) % 12)
        x, y = polar(a, r, 0.8)
        if f:
            c.stamp(x, y - k * 6, LEAF, pal("leaf"), 2 if j % 3 == 0 and f < 6 else 1, (j + f) % 4)


def miran_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = c.zero()
    for j in range(3):
        a = k + j / 3
        e = np.maximum(e, c.arc(0, 26, 34, 5, a, a + 0.28, 0.95, 0.36, 0.85))
        e = np.maximum(e, c.arc(0, 6 - j * 10, 24 - j * 3, 3.2, a * 1.5, a * 1.5 + 0.3, 0.75, 0.3, 0.85))
    c.paint(e, "wind")
    for j in range(6):
        a = k + j / 6
        x, y = polar(a, 34, 0.36)
        c.stamp(x, 24 + y - ((f * 5 + j * 9) % 40), LEAF, pal("leaf"), 1 + (j % 3 == 0), (j + f) % 4)


def miran_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    for j in range(9):  # phễu lốc
        y = 62 - j * 15
        r = (10 + j * 5.2) * ease((f + 2) / 5) * (1 - max(0, k - 0.6))
        a = k * 2.2 + j * 0.27
        e = np.maximum(e, c.arc(math.sin(j + f) * 3, y, r, 7.5 - k * 3, a, a + 0.62, 1.0 - k * 0.3, 0.32, 0.7))
        e = np.maximum(e, c.arc(math.sin(j + f) * 3, y - 5, r * 0.75, 3, a + 0.5, a + 0.82, 0.6, 0.32, 0.7))
    if f >= 2:  # chữ thập
        w = 9 - (f - 2) * 1.3
        if w > 1:
            e = np.maximum(e, c.cut(-72, -50, 72, 46, w + 1, 1))
            e = np.maximum(e, c.cut(72, -50, -72, 46, w + 1, 1))
    c.paint(e, "wind")
    for j in range(16):
        a, r = j / 16 + k * 0.8, 20 + ease(k) * (44 + (j * 13) % 20)
        x, y = polar(a, r, 0.85)
        c.stamp(x, y, LEAF, pal("leaf"), 1 + (j % 3 == 0), (j + f) % 4)


# ------------------------------------------------------------------ 2. Karen · vệt màu
def brush(c: Cell, x0: float, y0: float, x1: float, y1: float, w: float, k: float, ramp: str, seed: int, fade: float) -> None:
    """nét cọ lông: nhiều sợi song song, đầu khô xơ"""
    if k <= 0:
        return
    vx, vy = x1 - x0, y1 - y0
    ln = math.hypot(vx, vy)
    nx, ny = -vy / ln, vx / ln
    rnd = random.Random(seed)
    n = int(w)
    for i in range(-n, n + 1):
        u = i / n
        start = rnd.random() * 0.1
        stop = min(1.0, k) * (1 - rnd.random() * 0.16 * abs(u))
        if rnd.random() < fade:
            continue
        tone = 1 if u < -0.45 else 2 if u < 0.4 else 3
        if rnd.random() < 0.16:
            tone = 0
        bend = math.sin(u * 1.2) * 1.5
        c.line(x0 + vx * start + nx * i + bend, y0 + vy * start + ny * i, x0 + vx * stop + nx * i, y0 + vy * stop + ny * i + bend, RAMP[ramp][tone], 1)
    c.line(x0 + nx * n, y0 + ny * n, x0 + vx * min(1, k) * 0.9 + nx * n, y0 + vy * min(1, k) * 0.9 + ny * n, RAMP[ramp][4], 1)


def karen_hit(c: Cell, f: int, rnd: random.Random) -> None:
    fade = max(0.0, (f - 4) * 0.26)
    brush(c, -42, 24, 40, -28, 8, (f + 1.4) / 3, "red", 3, fade)
    brush(c, -40, -24, 42, 20, 8, (f + 0.2) / 3, "yellow", 5, fade)
    brush(c, -36, 4, 44, -4, 7, (f - 0.8) / 3, "blue", 9, fade)
    for j in range(9):
        a, r = j / 9 + 0.05, 10 + ease(f / 7) * (26 + (j * 5) % 12)
        x, y = polar(a, r)
        if f >= 2:
            c.stamp(x, y + (f - 2) ** 2 * 0.5, SPLAT if j % 2 else DROP, pal(["red", "yellow", "blue"][j % 3]), 2 if j % 3 == 0 and f < 6 else 1, j % 4 if j % 2 else 0)


def karen_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    for j, ramp in enumerate(("red", "yellow", "blue")):
        a = k + j / 3
        c.paint(c.arc(0, 26, 32, 5, a, a + 0.28, 0.95, 0.36, 0.9), ramp)
        x, y = polar(a + 0.28, 32, 0.36)
        c.paint(c.disc(x, 26 + y, 6, 1.1), ramp)
        x, y = polar(a + 0.14, 24, 0.3)
        c.stamp(x, 10 + y - ((f * 6 + j * 13) % 34), DROP, pal(ramp), 1)


def karen_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    fade = max(0.0, k - 0.6) * 1.6
    for j, (ramp, r) in enumerate((("blue", 62), ("yellow", 50), ("red", 38))):  # vòng cọ ba màu
        span = min(0.9, ease((f + 1 - j * 0.6) / 4) * 0.9)
        if span <= 0.02:
            continue
        e = c.arc(0, 0, r, 9 - fade * 6, 0.62 + j * 0.06, 0.62 + j * 0.06 + span, 1 - fade * 0.4, 1, 0.75)
        ang = np.floor(np.hypot(c.X, c.Y))
        e = np.where(ang % 4 == 1, e * 0.72, e)  # thớ lông cọ
        c.paint(e, ramp)
    if f >= 3:
        c.paint(np.maximum(c.disc(0, 0, 26 * (1 - fade * 0.6), 1.1), c.ring(0, 0, 30, 3, 0.7)), "yellow")
    for j in range(14):
        a, r = j / 14 + k * 0.1, 30 + ease(k) * (40 + (j * 11) % 16)
        x, y = polar(a, r)
        c.stamp(x, y, SPLAT if j % 2 else DROP, pal(["red", "yellow", "blue"][j % 3]), 1 + (j % 4 == 0))


# ------------------------------------------------------------------ 3. Park · sóng chấn khiên
def park_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.ring(0, 22, 8 + ease(k) * 38, 7 * (1 - k) + 1, 1 - k * 0.5, 0.34)
    e = np.maximum(e, c.ring(0, 22, 4 + ease(k) * 24, 4 * (1 - k) + 0.8, 0.8 - k * 0.5, 0.34))
    if f < 3:
        e = np.maximum(e, c.disc(0, 8, 24 - f * 6, 1.2))
    c.paint(e, "forge")
    for j in range(7):  # vết nứt đất
        a = j / 7 + 0.04
        r0, r1 = 5, 5 + ease((f + 1) / 4) * 34
        x0, y0 = polar(a, r0, 0.34)
        xm, ym = polar(a + 0.02, (r0 + r1) / 2, 0.34)
        x1, y1 = polar(a - 0.015, r1, 0.34)
        col = RAMP["forge"][1] if f < 4 else RAMP["forge"][3]
        c.line(x0, 22 + y0, xm, 22 + ym, RAMP["stone"][4], 3)
        c.line(xm, 22 + ym, x1, 22 + y1, RAMP["stone"][4], 2)
        c.line(x0, 22 + y0, xm, 22 + ym, col, 1)
        c.line(xm, 22 + ym, x1, 22 + y1, col, 1)
    for j in range(6):  # đá văng
        x = (j - 2.5) * (6 + 9 * k)
        y = 20 - 46 * k * (1.2 - 0.1 * (j % 3)) + 56 * k * k
        if f:
            c.stamp(x, y, ROCK, pal("stone"), 1 + (j % 3 == 0), j % 4)
    if 1 <= f <= 4:  # khung khiên loé
        s = 17 + f * 2
        pts = [(-s, -s - 4), (s, -s - 4), (s, 4), (0, s + 4), (-s, 4)]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            c.line(a[0], a[1] - 6, b[0], b[1] - 6, RAMP["forge"][0 if f < 3 else 2], 3 - f // 2)


def park_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = np.maximum(c.ring(0, 28, 34, 3.5, 0.9, 0.34), c.ring(0, 28, 26 + 3 * math.sin(k * TAU), 2, 0.5, 0.34))
    c.paint(e, "forge")
    for j in range(6):  # sáu phiến khiên dựng quanh chân
        x, y = polar(j / 6 + 0.083, 34, 0.34)
        h = 13 + 3 * math.sin(k * TAU + j)
        c.solid([(x - 5, 28 + y - h), (x + 5, 28 + y - h), (x + 5, 28 + y - 4), (x, 28 + y), (x - 5, 28 + y - 4)], "forge", 2)
    for j in range(5):
        c.stamp(-30 + j * 15, 22 - ((f * 6 + j * 17) % 46), EMBER, pal("fire"))


def park_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.ring(0, 48, 12 + ease(k) * 64, 12 * (1 - k) + 2, 1 - k * 0.4, 0.3)
    e = np.maximum(e, c.ring(0, 48, 6 + ease(k) * 42, 8 * (1 - k) + 1, 0.9 - k * 0.4, 0.3))
    if f >= 2:
        for j in range(7):  # lưỡi lửa dựng thành tường
            x = (j - 3) * 20
            h = (44 + (j * 17) % 26) * math.sin(min(1.0, (f - 1) / 5) * math.pi)
            e = np.maximum(e, c.streak(x, 50, x + 3 * math.sin(f + j), 50 - h, 10, 1.5, 0.95 - k * 0.2))
    c.paint(e, "forge")
    if 1 <= f <= 6:  # huy hiệu khiên tháp
        s = 30 * ease(f / 3)
        pts = [(-s, -s - 14), (0, -s - 20), (s, -s - 14), (s, 2), (0, s + 8), (-s, 2)]
        c.solid(pts, "forge", 2 if f < 5 else 3)
        c.line(0, -s - 14, 0, s, RAMP["forge"][0], 3)
        c.line(-s * 0.7, -8, s * 0.7, -8, RAMP["forge"][0], 3)
    for j in range(10):
        x = (j - 4.5) * (8 + 8 * k)
        y = 44 - 110 * k * (0.7 + 0.06 * (j % 4)) + 110 * k * k
        c.stamp(x, y, ROCK, pal("stone"), 1 + j % 2, j % 4)


# ------------------------------------------------------------------ 4. Se Ok · mũi băng
def crystal(c: Cell, x: float, y: float, a: float, ln: float, w: float, ramp: str = "ice", tone: int = 2) -> None:
    ux, uy = math.cos(a * TAU), math.sin(a * TAU)
    px, py = -uy, ux
    c.solid([(x - px * w * 0.5, y - py * w * 0.5), (x + ux * ln * 0.35 - px * w, y + uy * ln * 0.35 - py * w), (x + ux * ln, y + uy * ln),
             (x + ux * ln * 0.35 + px * w, y + uy * ln * 0.35 + py * w), (x + px * w * 0.5, y + py * w * 0.5)], ramp, tone)


def seok_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    if f < 4:
        x = -46 + (f + 1) * 24
        e = np.maximum(e, c.streak(x - 60, 0, x, 0, 0.8, 4.5, 1))
    for j in range(3):  # vòng xuyên dọc đường tên
        e = np.maximum(e, np.roll(c.ring(0, 0, 8 + ease(k) * (12 + j * 6), 2.6 * (1 - k) + 0.6, 0.9 - k * 0.5, 1.0), (j - 1) * 14, axis=1) * (np.abs(c.X - (j - 1) * 14) < 6 + 4 * k))
    if f < 4:
        e = np.maximum(e, c.disc(0, 0, 16 - f * 3, 1.2))
    c.paint(e, "ice")
    for j in range(9):
        a = j / 9 + 0.02
        ln = (10 + (j * 5) % 12) * math.sin(min(1.0, (f + 1) / 6) * math.pi * 0.85)
        x, y = polar(a, 6 + ease(k) * 16)
        if f >= 1 and ln > 3:
            crystal(c, x, y, a, ln, 2.6 + (j % 3))
    if 1 <= f <= 4:
        c.solid([(-30 + f * 14, -5), (-16 + f * 14, 0), (-30 + f * 14, 5), (-25 + f * 14, 0)], "ice", 1)
    for j in range(5):
        x, y = polar(j / 5 + 0.1, 20 + 20 * ease(k))
        c.stamp(x, y, FLAKE, {"#": RAMP["ice"][1 if f < 5 else 2]})


def seok_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = np.maximum(c.ring(0, 28, 34, 2.4, 0.85, 0.34), c.ring(0, 28, 22, 1.4, 0.5, 0.34))
    c.paint(e, "ice")
    for j in range(6):  # bông tuyết dẹt
        a = j / 6 + k / 6
        x, y = polar(a, 32, 0.34)
        c.line(0, 28, x, 28 + y, RAMP["ice"][1], 1)
        for s in (0.55, 0.8):
            bx, by = polar(a, 32 * s, 0.34)
            for d in (-0.07, 0.07):
                ex, ey = polar(a + d, 32 * (s + 0.16), 0.34)
                c.line(bx, 28 + by, ex, 28 + ey, RAMP["ice"][2], 1)
    for j in range(5):
        c.stamp(-28 + j * 14 + 3 * math.sin(f + j), 20 - ((f * 5 + j * 13) % 52), FLAKE, {"#": RAMP["ice"][j % 2]})


def seok_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    if f < 3:
        e = np.maximum(e, c.streak(-30 + f * 8, -78, 0, 50, 3 + f, 8, 1))
    e = np.maximum(e, c.ring(0, 54, 10 + ease(k) * 62, 8 * (1 - k) + 1.5, 1 - k * 0.5, 0.3))
    if 1 < f < 6:
        e = np.maximum(e, c.disc(0, 10, 56 - f * 5, 0.75))
    c.paint(e, "ice")
    if f >= 1:
        grow = ease((f - 0.5) / 3) * (1 if f < 6 else 0.85)
        for j, (x, a, ln, w) in enumerate([(-44, 0.69, 46, 8), (44, 0.81, 48, 8), (-26, 0.715, 74, 10), (28, 0.785, 70, 10), (-6, 0.742, 112, 14), (8, 0.758, 92, 10)]):
            crystal(c, x, 56 - (j % 2) * 4, a, ln * grow, w * min(1, grow + 0.2), "ice", 1 if j == 4 else 2)
    for j in range(12):
        x, y = polar(j / 12 + 0.04, 26 + ease(k) * (40 + (j * 9) % 18))
        c.stamp(x, y - 6, FLAKE, {"#": RAMP["ice"][j % 3]}, 1 + (j % 5 == 0))


# ------------------------------------------------------------------ 5. Kai · cát xoáy
def grains(c: Cell, n: int, k: float, r0: float, r1: float, sy: float, cy: float, seed: int, turns: float = 0.6) -> None:
    rnd = random.Random(seed)
    for _ in range(n):
        a = rnd.random() + k * turns * (0.6 + rnd.random() * 0.8)
        r = r0 + (r1 - r0) * rnd.random()
        x, y = polar(a, r, sy)
        col = RAMP["sand"][1 + int(rnd.random() * 3)]
        ln = 1 + int(rnd.random() * 3)
        tx, ty = polar(a - 0.012 * ln, r, sy)
        c.line(tx, cy + ty, x, cy + y, col, 1 + (rnd.random() < 0.28))


def kai_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    if f < 6:
        sw = ease((f + 1) / 3)
        e = np.maximum(e, c.arc(-8, 14, 40, 12 - f * 1.6, 0.53, 0.53 + 0.4 * sw, 1.1 - k * 0.4, 1, 0.75))
        e = np.maximum(e, c.arc(8, -14, 40, 12 - f * 1.6, 0.03, 0.03 + 0.4 * sw, 1.1 - k * 0.4, 1, 0.75))
    if f < 3:
        e = np.maximum(e, c.disc(0, -18, 10 - f * 2, 1.2))
    c.paint(e, "sand")
    grains(c, 120, k * 1.3, 6 + 14 * k, 22 + 24 * k, 0.55, 14 - 10 * k, 11, 0.8)


def kai_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = c.zero()
    for j in range(4):
        a = k * 1.0 + j / 4
        e = np.maximum(e, c.arc(0, 28 - j * 8, 36 - j * 5, 4.6, a, a + 0.36, 0.95 - j * 0.08, 0.33, 0.85))
    c.paint(e, "sand")
    for j in range(4):
        grains(c, 18, k + j * 0.2, 20 - j * 2, 36 - j * 5, 0.33, 28 - j * 9, 3 + j, 1.0)


def kai_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    for j in range(8):
        y = 60 - j * 16
        r = (14 + (j * 4.4)) * ease((f + 2) / 4)
        a = -k * 1.8 + j * 0.31
        e = np.maximum(e, c.arc(0, y, r, 7.5 - k * 3, a, a + 0.6, 0.95 - k * 0.3, 0.3, 0.25))
    for j in range(4):  # bốn nanh vàng
        if f - j < 0 or f - j > 4:
            continue
        t = ease((f - j + 1) / 3)
        a = 0.13 + j * 0.25
        e = np.maximum(e, c.arc(*polar(a, 16), 48, 10 - (f - j) * 2, a + 0.2, a + 0.2 + 0.34 * t, 1.1 - (f - j) * 0.14, 1, 0.75))
    c.paint(e, "sand")
    for j in range(6):
        grains(c, 34, k + j * 0.13, 16 + j * 5, 34 + j * 7, 0.3, 58 - j * 20, 21 + j, 1.2)


# ------------------------------------------------------------------ 6. Nerio · sóng nước
def wave_body(c: Cell, cx: float, base: float, r: float, ramp: str = "sea", curl: float = 1.0) -> None:
    """con sóng uốn ngọn về bên phải: thân hình móc câu, vân nước chạy theo lưng, bọt trắng ở ngọn"""
    if r < 4:
        return
    cy = base - r * 0.95
    d = np.hypot(c.X - cx, c.Y - cy)
    ix, iy = cx + r * (0.62 - 0.16 * curl), cy + r * 0.06
    di = np.hypot(c.X - ix, c.Y - iy)
    ang = np.arctan2(c.Y - cy, c.X - cx) / TAU  # 0 = phải, âm = lên
    inner = r * 0.74
    body = (d < r) & (di > inner) & (c.Y <= base) & ~((ang > -0.07 * curl - 0.02) & (ang < 0.16) & (c.X > cx + r * 0.2))
    skirt = (c.Y <= base) & (c.Y > base - r * 0.34 + np.abs(c.X - cx) * 0.2) & (np.abs(c.X - cx) < r * 1.5)
    m = body | skirt
    c.outline(m, RAMP[ramp][4])
    tone = np.full(c.X.shape, 2)
    band = ((d / max(1.0, r) * 7 + np.arctan2(c.Y - cy, c.X - cx) * 1.2).astype(int)) % 3
    tone = np.where(band == 0, 3, tone)
    tone = np.where(d > r * 0.9, 1, tone)
    tone = np.where(skirt & ~body, 3, tone)
    tone = np.where(skirt & ~body & ((c.X * 0.5 + np.sin(c.Y)).astype(int) % 7 == 0), 2, tone)
    tone = np.where(body & (di < inner + 2.2), 4, tone)
    for i in range(5):
        c.fill(m & (tone == i), RAMP[ramp][i])
    n = 13
    for j in range(n):  # bọt dọc ngọn và lưng sóng
        u = j / (n - 1)
        a = -0.10 * curl - u * 0.22
        rr = r * (0.97 - 0.04 * (j % 2))
        x, y = cx + math.cos(a * TAU) * rr, cy + math.sin(a * TAU) * rr
        s = r * (0.15 - 0.09 * u)
        c.fill(np.hypot(c.X - x, c.Y - y) < s, "ffffff" if j % 3 else RAMP[ramp][0])
        c.fill(np.hypot(c.X - x - s * 0.3, c.Y - y - s * 0.5) < s * 0.45, RAMP[ramp][1])
    for j in range(4):  # vuốt bọt rơi ở đầu ngọn
        x, y = cx + r * (0.82 - j * 0.07), cy - r * 0.48 + j * r * 0.08 + r * 0.14 * (j % 2)
        c.fill(np.hypot(c.X - x, (c.Y - y) / 1.6) < max(1.0, r * 0.06), "ffffff")


def nerio_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    if f < 5:
        wave_body(c, -22 + f * 7, 36, 14 + 14 * math.sin(min(1, (f + 1.4) / 4) * math.pi * 0.6) - max(0, f - 3) * 4, "sea", 0.6 + 0.1 * f)
    e = c.zero()
    if f >= 3:
        kk = (f - 3) / 4
        e = np.maximum(e, c.ring(8, 30, 12 + 30 * ease(kk), 6 * (1 - kk) + 1.4, 1 - kk * 0.5, 0.34))
        e = np.maximum(e, c.disc(8, 22, 22 * (1 - kk), 1.1))
    c.paint(e, "sea")
    for j in range(11):
        a = 0.53 + j * 0.045
        r = 8 + 38 * ease(max(0, (f - 2) / 5)) * (0.7 + 0.1 * (j % 4))
        x, y = polar(a, r)
        if f >= 2:
            c.stamp(6 + x, 20 + y + (f - 2) ** 2 * 0.9, DROP, pal("sea"), 2 if j % 3 == 0 and f < 6 else 1)


def nerio_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = c.zero()
    for j in range(3):
        kk = (k + j / 3) % 1
        e = np.maximum(e, c.ring(0, 28, 8 + 32 * kk, 3 * (1 - kk) + 0.8, 1 - kk * 0.6, 0.34))
    c.paint(e, "sea")
    for j in range(4):
        x, y = polar(k + j / 4, 30, 0.34)
        h = 12 + 6 * math.sin(k * TAU * 2 + j * 1.6)
        c.paint(np.maximum(c.streak(x, 28 + y, x + 3, 28 + y - h, 4, 1.2, 0.95), c.disc(x + 3, 28 + y - h, 3.5, 1.1)), "sea")
    for j in range(4):
        c.stamp(-24 + j * 16, 16 - ((f * 5 + j * 11) % 44), BUBBLE, {"#": RAMP["sea"][1], "w": RAMP["sea"][0]})


def nerio_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    grow = math.sin(min(1, (f + 1) / 6) * math.pi * 0.62)
    if f < 7:
        wave_body(c, 26 + f * 3, 72, 22 + 14 * grow - max(0, f - 5) * 10, "blue", 0.6)
        wave_body(c, -30 + f * 8, 74, 34 + 22 * grow - max(0, f - 4) * 12, "sea", 0.7 + 0.06 * f)
    if f >= 4:
        kk = (f - 4) / 3
        e = np.maximum(c.ring(12, 58, 22 + 48 * kk, 10 * (1 - kk) + 2, 1 - kk * 0.4, 0.3), c.ring(12, 58, 10 + 32 * kk, 6 * (1 - kk) + 1, 0.8, 0.3))
        e = np.maximum(e, c.disc(12, 36, 44 * (1 - kk), 1.0))
        c.paint(e, "sea")
    for j in range(14):
        a = 0.5 + j * 0.036
        x, y = polar(a, 20 + 58 * ease(k) * (0.6 + 0.1 * (j % 5)))
        if f >= 2:
            c.stamp(8 + x, 34 + y, DROP, pal("sea"), 1 + (j % 3 == 0))


# ------------------------------------------------------------------ 7. Corvin · bóng tối
def dark_arc(c: Cell, cx: float, cy: float, r: float, w: float, a0: float, a1: float, head: float, sy: float = 1.0) -> None:
    """lưỡi hái bóng: lõi đen, rìa ngoài tím sáng"""
    if w < 1:
        return
    c.paint(c.arc(cx, cy, r, w, a0, a1, 0.34, sy, head), "dark")
    c.fill(c.arc(cx, cy, r - w * 0.12, w * 0.72, a0, a1, 1, sy, head) > 0.12, RAMP["dark"][4])
    c.fill(c.arc(cx, cy, r + w * 0.55, max(1.2, w * 0.24), a0, a1, 1, sy, head) > 0.35, RAMP["dark"][1])
    c.fill(c.arc(cx, cy, r + w * 0.62, max(0.9, w * 0.12), a0 + (a1 - a0) * 0.35, a1, 1, sy, head) > 0.4, RAMP["dark"][0])


def corvin_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    if f < 6:
        dark_arc(c, -4, 16, 40, 12 - f * 1.7, 0.56, 0.56 + 0.42 * ease((f + 1) / 3), 0.72)
    if 2 <= f:
        e = c.zero()
        for j in range(5):  # khói bóng bốc lên
            x = (j - 2) * 13
            h = 10 + 34 * ease((f - 1) / 5) * (0.6 + 0.2 * (j % 3))
            e = np.maximum(e, c.streak(x, 40, x + 8 * math.sin(f * 0.9 + j), 36 - h, 8 * (1 - k) + 2, 0.6, 0.62 - k * 0.25))
        c.paint(np.where(c.Y < 36, e, 0), "dark")
    for j in range(6):
        x, y = polar(j / 6 + 0.08, 12 + 30 * ease(k))
        if f >= 1:
            c.stamp(x, y - 4 + k * 8, FEATHER, {"#": RAMP["dark"][4], "c": RAMP["dark"][2 if j % 2 else 3]}, 1, (j + f // 2) % 4)
    if 1 <= f <= 3:
        c.paint(np.maximum(c.streak(-20, -2, 20, -2, 0.6, 0.6, 1), c.disc(0, -2, 9 - f * 2, 1.2)), "dark")


def corvin_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    m = np.hypot(c.X, (c.Y - 28) / 0.34) < 34 + 2 * np.sin(np.arctan2(c.Y - 28, c.X) * 7 + k * TAU)
    c.fill(m, RAMP["dark"][4])
    c.paint(c.ring(0, 28, 34, 2.6, 0.8, 0.34), "dark")
    for j in range(7):  # gai bóng mọc từ vũng
        x, y = polar(j / 7 + 0.05, 28, 0.34)
        h = 14 + 10 * math.sin(k * TAU + j * 2.1)
        c.paint(c.streak(x, 28 + y, x + 5 * math.sin(k * TAU + j), 28 + y - h, 4.5, 0.8, 0.42), "dark")
    for j in range(4):
        c.stamp(-26 + j * 17, 14 - ((f * 4 + j * 15) % 46), FEATHER, {"#": RAMP["dark"][4], "c": RAMP["dark"][2]}, 1, (j + f) % 4)


def corvin_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    if f < 5:  # chuông tận thế rơi xuống
        y = -70 + min(1, (f + 1) / 3) ** 2 * 70
        pts = [(-9, y - 46), (9, y - 46), (20, y - 34), (25, y - 4), (40, y + 22), (-40, y + 22), (-25, y - 4), (-20, y - 34)]
        c.solid(pts, "dark", 3)
        c.line(-38, y + 20, 38, y + 20, RAMP["dark"][1], 3)
        c.line(-24, y - 6, 24, y - 6, RAMP["dark"][1], 1)
        c.line(-22, y - 12, 22, y - 12, RAMP["dark"][2], 1)
        c.paint(c.disc(0, y + 28, 8, 1.1), "dark")
        c.line(-5, y - 30, -11, y + 6, RAMP["dark"][1], 2)
    if f >= 2:
        kk = (f - 2) / 5
        e = c.zero()
        for j in range(3):
            e = np.maximum(e, c.ring(0, 30, 14 + j * 14 + 44 * ease(kk), 6 * (1 - kk) + 1, 0.95 - kk * 0.4 - j * 0.15, 0.5))
        for j in range(9):  # vuốt bóng chĩa lên quanh hố
            x, y = polar(j / 9 + 0.02, 26 + 42 * ease(kk), 0.5)
            e = np.maximum(e, np.where(c.Y < 34 + y, c.streak(x, 36 + y, x * 1.12, 30 + y - 34 * math.sin(min(1, kk + 0.2) * math.pi), 7, 0.6, 0.62), 0))
        c.paint(e, "dark")
    if f >= 4:
        dark_arc(c, 0, 20, 62, 14 - (f - 4) * 3, 0.54, 0.96, 0.6, 0.9)
    for j in range(12):
        x, y = polar(j / 12 + 0.04, 24 + 48 * ease(k), 0.9)
        c.stamp(x, y, FEATHER, {"#": RAMP["dark"][4], "c": RAMP["dark"][2]}, 1 + (j % 3 == 0), (j + f) % 4)


# ------------------------------------------------------------------ 8. Rhea · lửa
def flame(c: Cell, x: float, base: float, h: float, w: float, sway: float, k: float = 1.0) -> np.ndarray:
    t = np.clip((base - c.Y) / max(h, 1), 0, 1)
    cx = x + np.sin(t * 4 + sway) * w * 0.35 * t
    width = w * np.sqrt(np.clip(1 - t, 0, 1)) * (0.55 + 0.45 * np.sin(np.clip(t * 1.6 + 0.35, 0, 1) * math.pi))
    d = np.abs(c.X - cx) / np.maximum(0.6, width)
    inside = (c.Y <= base) & (c.Y >= base - h)
    return np.where(inside, k * np.clip(1 - d, 0, 1) * (1 - t * 0.35), 0)


def spear(c: Cell, x: float, y: float, a: float, ln: float, w: float) -> None:
    """mũi thương: cán sẫm, lưỡi hình thoi dài nung đỏ; (x, y) là mũi nhọn"""
    ux, uy = math.cos(a * TAU), math.sin(a * TAU)
    px, py = -uy, ux
    c.line(x - ux * ln, y - uy * ln, x - ux * w * 4, y - uy * w * 4, RAMP["gold"][4], 3)
    c.line(x - ux * ln, y - uy * ln, x - ux * w * 4, y - uy * w * 4, RAMP["gold"][2], 1)
    c.solid([(x, y), (x - ux * w * 2.6 + px * w, y - uy * w * 2.6 + py * w), (x - ux * w * 4.6, y - uy * w * 4.6),
             (x - ux * w * 2.6 - px * w, y - uy * w * 2.6 - py * w)], "fire", 1)
    c.line(x - ux * w * 4, y - uy * w * 4, x - ux * 2, y - uy * 2, "ffffff", 1)


def rhea_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    x = -30 + ease((f + 1) / 3) * 70
    if f < 5:  # lửa cuộn sau mũi thương
        for j in range(5):
            sy = (j - 2) * 5
            e = np.maximum(e, c.streak(x - 16, sy * 0.5, x - 46 - (j % 2) * 16, sy * 2 - 4, 7 - f * 0.9, 0.6, 1.0 - k * 0.3))
        e = np.maximum(e, c.disc(x - 4, 0, 15 - f * 2, 1.0))
    if f >= 2:
        kk = (f - 2) / 5
        for j in range(5):
            e = np.maximum(e, flame(c, (j - 2) * (9 + 3 * kk), 38, (26 + (j * 11) % 18) * math.sin(min(1, kk + 0.25) * math.pi * 0.9), 9, f * 1.3 + j, 1.1 - kk * 0.35))
    c.paint(e, "fire")
    if f < 5:
        spear(c, x + 6, 0, 0.0, 60, 6)
    for j in range(9):
        ex, ey = polar(0.53 + j * 0.055, 12 + 36 * ease(k) * (0.7 + 0.1 * (j % 4)))
        if f >= 1:
            c.stamp(ex, 8 + ey - k * 6, EMBER, pal("fire"), 2 if j % 3 == 0 and f < 6 else 1)


def rhea_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = c.ring(0, 30, 33, 3.5, 0.85, 0.32)
    for j in range(8):
        x, y = polar(j / 8, 33, 0.32)
        e = np.maximum(e, flame(c, x, 31 + y, 18 + 8 * math.sin(k * TAU * 2 + j * 2.4), 6, k * TAU * 2 + j, 1.0))
    c.paint(e, "fire")
    for j in range(5):
        c.stamp(-28 + j * 14, 14 - ((f * 6 + j * 19) % 50), EMBER, pal("fire"))


def rhea_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    e = np.maximum(e, c.ring(0, 58, 10 + 64 * ease(k), 10 * (1 - k) + 1.5, 1 - k * 0.4, 0.28))
    if f >= 2:
        kk = (f - 2) / 5
        for j, x in enumerate((-46, -22, 0, 24, 48)):
            e = np.maximum(e, flame(c, x, 64, (70 + (j * 23) % 40) * math.sin(min(1, kk + 0.3) * math.pi * 0.85), 18, f + j * 1.7, 1.15 - kk * 0.4))
    c.paint(e, "fire")
    for j, x in enumerate((-46, -16, 16, 46)):  # bốn mũi thương rơi
        t = (f - j * 0.5) / 2.2
        if t < 0 or f > 6:
            continue
        y = -90 + min(1, t) ** 2 * 120
        spear(c, x, y + 22, 0.215, 92, 8)
    for j in range(14):
        x, y = polar(0.5 + j * 0.036, 24 + 54 * ease(k) * (0.6 + 0.1 * (j % 4)))
        c.stamp(x, 30 + y, EMBER, pal("fire"), 1 + (j % 3 == 0))


# ------------------------------------------------------------------ 9. Mara · sóng âm, nốt nhạc, bọt biển
def wobble_ring(c: Cell, cx: float, cy: float, r: float, w: float, n: int, amp: float, phase: float, k: float, sy: float = 1.0) -> np.ndarray:
    dx, dy = c.X - cx, (c.Y - cy) / sy
    a = np.arctan2(dy, dx)
    d = np.abs(np.hypot(dx, dy) - (r + amp * np.sin(a * n + phase))) / max(w, 0.6)
    return k * np.clip(1 - d, 0, 1)


def mara_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    for j in range(3):
        kk = (f - j * 1.2) / 6
        if 0 <= kk <= 1:
            e = np.maximum(e, wobble_ring(c, 0, 0, 6 + 36 * ease(kk), 4.5 * (1 - kk) + 0.9, 9, 2.6, f * 1.1, 1 - kk * 0.55))
    c.paint(e, "song")
    if f < 4:  # roi nước quất chéo
        c.paint(c.arc(-10, 26, 46, 6 - f, 0.62, 0.62 + 0.26 * ease((f + 1) / 2), 1, 1, 0.8), "sea")
    for j in range(5):
        x, y = polar(j / 5 + 0.1 + k * 0.1, 10 + 26 * ease(k))
        c.stamp(x, y - k * 10, NOTE, {"#": RAMP["pink"][0 if j % 2 else 1]} if f < 6 else {"#": RAMP["pink"][2]})
    for j in range(7):
        x, y = polar(j / 7 + 0.03, 14 + 28 * ease(k))
        c.stamp(x, y - k * 14, BUBBLE, {"#": RAMP["song"][1], "w": "ffffff"}, 1)


def mara_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = np.maximum(wobble_ring(c, 0, 28, 33, 2.8, 8, 2, k * TAU, 0.9, 0.34), wobble_ring(c, 0, 28, 22, 1.8, 6, 2, -k * TAU, 0.6, 0.34))
    c.paint(e, "song")
    for j in range(4):
        x, y = polar(k + j / 4, 32, 0.34)
        c.stamp(x, 16 + y - 4 * math.sin(k * TAU + j), NOTE, {"#": RAMP["pink"][j % 2]})
    for j in range(5):
        c.stamp(-28 + j * 14 + 3 * math.sin(f + j), 18 - ((f * 5 + j * 12) % 48), BUBBLE, {"#": RAMP["song"][1], "w": "ffffff"})


def mara_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    for j in range(6):  # xoáy nước nhìn nghiêng
        r = (12 + j * 12) * (0.6 + 0.4 * ease((f + 1) / 4))
        a = k * 1.6 - j * 0.12
        e = np.maximum(e, c.arc(0, 26 - j * 2, r, 6 - k * 2, a, a + 0.6, 0.95 - k * 0.3, 0.42, 0.8))
    for j in range(2):
        e = np.maximum(e, wobble_ring(c, 0, 20, 20 + j * 22 + 30 * ease(k), 5 * (1 - k) + 1, 11, 3, f, 0.9 - k * 0.4, 0.8))
    c.paint(e, "song")
    c.fill(np.hypot(c.X, (c.Y - 28) / 0.42) < 9, RAMP["song"][4])
    for j in range(9):
        a = j / 9 + k * 0.5
        x, y = polar(a, 34 + 30 * k, 0.6)
        c.stamp(x, 8 + y - 18 * k, NOTE, {"#": RAMP["pink"][j % 2]}, 1 + (j % 2))
    for j in range(12):
        x, y = polar(j / 12 + 0.03 - k * 0.3, 22 + 46 * ease(k), 0.7)
        c.stamp(x, 14 + y - 24 * k, BUBBLE, {"#": RAMP["song"][1], "w": "ffffff"}, 1 + (j % 4 == 0))


# ------------------------------------------------------------------ 10. Aurelia · trăng – mặt trời
def sun_rays(c: Cell, cx: float, cy: float, r: float, n: int, ln: float, w: float, rot: float, k: float = 1.0, half: int = 0) -> np.ndarray:
    e = c.zero()
    for j in range(n):
        a = j / n + rot
        if half and math.cos(a * TAU) * half < -0.05:
            continue
        x0, y0 = polar(a, r)
        x1, y1 = polar(a, r + ln * (1 if j % 2 else 0.65))
        e = np.maximum(e, c.streak(cx + x0, cy + y0, cx + x1, cy + y1, w, 0.6, k))
    return e


def aurelia_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    r = 12 + 10 * ease(k)
    gap = max(0, f - 2) * 3.2
    if f < 7:
        left = c.X < 0
        moon = (np.hypot(c.X + gap, c.Y) < r) & (np.hypot(c.X + gap - r * 0.42, c.Y - 2) > r * 0.86) & left
        c.paint(np.where(left, c.ring(-gap, 0, r + 3, 4 * (1 - k) + 1, 0.6), 0), "moon")
        c.fill(moon, RAMP["moon"][0 if f < 4 else 1])
        sun = (np.hypot(c.X - gap, c.Y) < r) & ~left
        e = np.where(~left, np.maximum(c.disc(gap, 0, r * 1.25, 1.15 - k * 0.4), sun_rays(c, gap, 0, r + 2, 14, 12 + 8 * k, 3.2 * (1 - k) + 0.8, 0.02, 0.95 - k * 0.3, 1)), 0)
        c.paint(e, "sun")
        if f < 5:
            c.fill(sun & (np.hypot(c.X - gap, c.Y) < r * 0.72), RAMP["sun"][0])
    if 1 <= f <= 5:  # đường bổ dọc
        h = 46
        c.paint(c.cut(0, -h, 0, h, 7 - f, 1.15), "sun")
    c.paint(np.where(c.X > 0, c.ring(0, 34, 6 + 34 * ease(k), 3, 0.7 - k * 0.3, 0.3), 0), "sun")
    c.paint(np.where(c.X <= 0, c.ring(0, 34, 6 + 34 * ease(k), 3, 0.7 - k * 0.3, 0.3), 0), "moon")


def aurelia_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    c.paint(np.where(c.X > 0, c.ring(0, 28, 33, 3, 0.9, 0.34), 0), "sun")
    c.paint(np.where(c.X <= 0, c.ring(0, 28, 33, 3, 0.9, 0.34), 0), "moon")
    x, y = polar(k, 33, 0.34)
    c.paint(np.maximum(c.disc(x, 20 + y, 8, 1.2), sun_rays(c, x, 20 + y, 7, 8, 5, 1.8, k, 0.9)), "sun")
    x, y = polar(k + 0.5, 33, 0.34)
    m = (np.hypot(c.X - x, c.Y - 20 - y) < 7) & (np.hypot(c.X - x - 3, c.Y - 18 - y) > 6)
    c.outline(m, RAMP["moon"][4])
    c.fill(m, RAMP["moon"][0])


def aurelia_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    r = 34
    e = sun_rays(c, 0, 0, r + 2, 24, 22 + 14 * math.sin(k * math.pi), 5 - 2 * k, 0.01, 1.0 - k * 0.3)
    e = np.maximum(e, c.ring(0, 0, r + 3, 9 - k * 4, 1.15))
    c.paint(e, "sun")
    off = 26 - min(26, f * 7)  # đĩa trăng trượt vào che mặt trời
    sun_disc = np.hypot(c.X, c.Y) < r
    c.fill(sun_disc, RAMP["sun"][0])
    c.fill(sun_disc & (np.hypot(c.X, c.Y) > r - 4), RAMP["sun"][1])
    dark = (np.hypot(c.X + off, c.Y - off * 0.3) < r - 1)
    c.fill(dark, "1c1430")
    c.fill(dark & (np.hypot(c.X + off, c.Y - off * 0.3) > r - 4) & (c.X + off < 0), RAMP["moon"][2])
    if f >= 4:
        c.paint(c.disc(26, -22, 14 - (f - 4) * 2, 1.25), "sun")  # nhẫn kim cương
        c.paint(c.cut(0, -79, 0, 79, 11 - (f - 4) * 2.4, 1.15), "sun")
    for j in range(8):
        x, y = polar(j / 8 + 0.06, 46 + 26 * ease(k))
        c.stamp(x, y, SUNBIT if j % 2 else MOONBIT, pal("sun" if j % 2 else "moon"))


# ------------------------------------------------------------------ 11. Soren · mảnh băng giáp
def shard(c: Cell, x: float, y: float, a: float, s: float, tone: int = 2) -> None:
    pts = [(0, -1.2), (0.8, -0.35), (0.5, 0.9), (-0.3, 1.1), (-0.85, 0.1)]
    ca, sa = math.cos(a * TAU), math.sin(a * TAU)
    c.solid([(x + (px * ca - py * sa) * s, y + (px * sa + py * ca) * s) for px, py in pts], "frost", tone)


def soren_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    if f < 3:  # phiến giáp tụ về tâm
        t = 1 - f / 3
        c.paint(c.disc(0, 0, 18 + f * 3, 0.7), "frost")
        for j in range(8):
            x, y = polar(j / 8, 10 + 30 * t)
            shard(c, x, y, j / 8 + t * 0.2, 7, 1)
    else:  # vỡ tung
        kk = (f - 3) / 4
        e = np.maximum(c.disc(0, 0, 22 * (1 - kk), 1.2), c.ring(0, 0, 10 + 34 * ease(kk), 4 * (1 - kk) + 0.8, 0.9 - kk * 0.4))
        c.paint(e, "frost")
        for j in range(11):
            x, y = polar(j / 11 + 0.02, 10 + (26 + (j * 7) % 14) * ease(kk))
            shard(c, x, y + kk * kk * 8, j * 0.13 + kk * 0.5, max(2.2, 7 - kk * 4 - (j % 3)), 1 + j % 2)
        if f < 6:
            for j in range(6):
                x, y = polar(j / 6 + 0.04, 8 + 26 * ease(kk + 0.2))
                c.line(0, 0, x, y, RAMP["frost"][0], 1)


def soren_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    c.paint(np.maximum(c.ring(0, 30, 33, 2.8, 0.85, 0.32), c.disc(0, 30, 30, 0.25, 0.32)), "frost")
    order = sorted(range(6), key=lambda j: math.sin((k + j / 6) * TAU))
    for j in order:
        x, y = polar(k + j / 6, 34, 0.34)
        yy = 6 + y + 3 * math.sin(k * TAU * 2 + j)
        c.solid([(x - 6, yy - 10), (x, yy - 14), (x + 6, yy - 10), (x + 5, yy + 6), (x, yy + 12), (x - 5, yy + 6)], "frost", 1 if y > 0 else 2)


def soren_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.ring(0, 58, 10 + 62 * ease(k), 9 * (1 - k) + 1.5, 1 - k * 0.4, 0.28)
    c.paint(e, "frost")
    grow = ease((f + 0.6) / 3)
    if f < 5:  # nhà thờ băng dựng lên
        for j, (x, ln, w) in enumerate([(-58, 40, 7), (58, 42, 7), (-38, 70, 9), (38, 66, 9), (-18, 94, 11), (18, 98, 11), (0, 124, 14)]):
            crystal(c, x, 62, 0.75, ln * grow, w, "frost", 1 + (j % 2))
        c.line(-62, 62, 62, 62, RAMP["frost"][4], 3)
        if f >= 3:
            for j in range(8):
                c.line(0, 0, *polar(j / 8 + 0.03, 60), "ffffff", 1)
    else:
        kk = (f - 5) / 2
        c.paint(c.disc(0, 4, 50 * (1 - kk * 0.6), 0.9 - kk * 0.4), "frost")
        for j in range(22):
            x, y = polar(j / 22 + 0.02, 22 + (40 + (j * 11) % 18) * ease(kk + 0.3), 0.95)
            shard(c, x, y, j * 0.17 + kk * 0.4, 11 - kk * 5 - (j % 4), 1 + j % 2)


# ------------------------------------------------------------------ 12. Luma · bánh răng thời gian
def gear(c: Cell, cx: float, cy: float, r: float, teeth: int, rot: float, ramp: str, sy: float = 1.0, hole: float = 0.62) -> None:
    dx, dy = c.X - cx, (c.Y - cy) / sy
    d = np.hypot(dx, dy)
    a = (np.arctan2(dy, dx) / TAU + rot) * teeth
    outer = r + np.where((a % 1.0) < 0.5, max(2.0, r * 0.16), 0)
    m = (d < outer) & (d > r * hole)
    spoke = (d < r * hole) & (d > r * 0.2) & (np.abs(((np.arctan2(dy, dx) / TAU + rot) * 4) % 1.0 - 0.5) < 0.09)
    m |= spoke
    m |= (d < r * 0.24) & (d > r * 0.1)
    c.outline(m, RAMP[ramp][4])
    c.fill(m, RAMP[ramp][2])
    c.fill(m & ((dx * -0.5 + dy * -0.85) > r * 0.25), RAMP[ramp][1])
    c.fill(m & ((dx * 0.5 + dy * 0.85) > r * 0.4), RAMP[ramp][3])


def luma_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    r = 16 + 14 * ease(k)
    if f < 6:
        gear(c, 0, 0, r, 12, k * 0.25, "time", 1, 0.72)
    c.paint(np.maximum(c.ring(0, 0, r + 8, 2.4, 0.85 - k * 0.4), c.disc(0, 0, 12 * (1 - k), 1.1)), "time")
    if f < 7:  # hai kim khép lại
        a0 = -0.25 + (1 - ease(min(1, f / 3))) * 0.4
        for a, ln, w in ((a0, 24, 3), (-0.25, 16, 3)):
            x, y = polar(a, ln)
            c.line(0, 0, x, y, RAMP["gold"][4], w + 2)
            c.line(0, 0, x, y, RAMP["gold"][1], w)
    for j in range(8):
        x, y = polar(j / 8 - k * 0.2, 20 + 24 * ease(k))
        if f >= 3:
            c.stamp(x, y, STAR, pal("time"))


def luma_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    gear(c, 0, 28, 30, 16, k / 16, "time", 0.34, 0.82)
    c.paint(c.ring(0, 28, 20, 1.6, 0.6, 0.34), "time")
    for j in range(12):
        x, y = polar(j / 12, 26, 0.34)
        c.line(x * 0.86, 28 + y * 0.86, x, 28 + y, RAMP["gold"][1], 1)
    for a, ln in ((k, 24), (k / 4 + 0.1, 15)):
        x, y = polar(a, ln, 0.34)
        c.line(0, 28, x, 28 + y, RAMP["gold"][0], 2)
    for j in range(4):
        c.stamp(-26 + j * 17, 14 - ((f * 5 + j * 13) % 46), STAR, pal("time"))


def luma_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    s = ease((f + 1) / 3)
    gear(c, -44, 26, 24 * s, 10, -k * 0.5, "gold")
    gear(c, 46, -30, 28 * s, 12, k * 0.4, "gold")
    m = np.hypot(c.X, c.Y) < 50 * s
    c.fill(m, "22143c")
    c.paint(np.maximum(c.ring(0, 0, 52 * s, 6, 1.1), c.ring(0, 0, 42 * s, 1.6, 0.6)), "time")
    for j in range(12):
        x0, y0 = polar(j / 12, 38 * s)
        x1, y1 = polar(j / 12, 46 * s)
        c.line(x0, y0, x1, y1, RAMP["gold"][0 if j % 3 == 0 else 2], 3 if j % 3 == 0 else 1)
    for a, ln, w in ((-0.25 - (1 - k) * 1.5, 40, 3), (-0.25 - (1 - k) * 0.25, 27, 5)):
        x, y = polar(a, ln * s)
        c.line(0, 0, x, y, RAMP["gold"][4], w + 2)
        c.line(0, 0, x, y, RAMP["gold"][0], w)
    c.paint(c.disc(0, 0, 8, 1.2), "time")
    if f >= 5:
        c.paint(np.maximum(c.ring(0, 0, 56 + (f - 5) * 10, 6 - (f - 5) * 1.5, 1), c.disc(0, 0, 30 - (f - 5) * 6, 1.1)), "time")
    for j in range(10):
        x, y = polar(j / 10 - k * 0.3, 56 + 16 * k)
        c.stamp(x, y, STAR, pal("time"), 1 + (j % 5 == 0))


# ------------------------------------------------------------------ 13. Jung · tàn ảnh rạng đông
def jung_hit(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    e = c.zero()
    if f < 4:  # nhát thật: một đường chéo mảnh dài
        e = np.maximum(e, c.cut(-50, 30, 50, -30, 6.5 - f * 1.3, 1.15))
    for j in range(3):  # tàn ảnh: các đường lệch pha, nổ chậm
        t = f - 2 - j * 1.1
        if 0 <= t < 3.2:
            o = (j - 1) * 13
            e = np.maximum(e, c.cut(-44 + o, -28 - o * 0.3, 44 + o, 28 - o * 0.3, 5.5 - t * 1.4, 1.0 - t * 0.15))
            if t < 1.5:
                e = np.maximum(e, c.disc(o, -o * 0.3, 9 - t * 3, 1.1))
    c.paint(e, "dawn")
    if f >= 3:
        c.paint(c.arc(0, 4, 28 + 6 * k, 4 * (1 - k) + 0.8, 0.02, 0.4, 0.8 - k * 0.3, 1, 0.7), "dawn")
    for j in range(8):
        x, y = polar(j / 8 + 0.06, 12 + 32 * ease(k))
        if f >= 1:
            c.stamp(x, y, SLIVER, pal("dawn"), 1, j % 4)


def jung_cast(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 8
    e = c.ring(0, 30, 33, 2.6, 0.9, 0.3)
    for j in range(5):  # vệt sáng ngang lướt qua
        x = ((k * 2 + j * 0.2) % 1) * 120 - 60
        y = 20 - j * 11
        e = np.maximum(e, c.streak(x - 22, y, x + 10, y, 0.6, 1.8, 0.8))
    c.paint(e, "dawn")
    for j in range(4):
        c.stamp(-26 + j * 17, 16 - ((f * 6 + j * 13) % 44), SLIVER, pal("dawn"), 1, j % 4)


def jung_big(c: Cell, f: int, rnd: random.Random) -> None:
    k = f / 7
    rise = ease((f + 1) / 4)
    r = 40 * rise
    horizon = c.Y < 44
    e = np.where(horizon, np.maximum(c.disc(0, 44, r * 1.5, 0.6), sun_rays(c, 0, 44, r, 22, 34 * rise, 5, 0.0, 0.85 - k * 0.3)), 0)
    c.paint(e, "dawn")
    disc = (np.hypot(c.X, c.Y - 44) < r) & horizon
    c.fill(disc, RAMP["dawn"][0])
    for j in range(5):  # sọc chân trời
        c.fill(disc & (np.abs(c.Y - (40 - j * 8)) < 1 + (4 - j) * 0.5) & (c.Y > 44 - r), RAMP["dawn"][2])
    c.paint(np.maximum(c.streak(-76, 45, 76, 45, 2.4, 2.4, 1), c.ring(0, 46, 20 + 56 * ease(k), 4 * (1 - k) + 1, 0.8, 0.18)), "dawn")
    for j in range(6):  # sáu nhát
        t = f - j * 0.7
        if 0 <= t < 4:
            a = 0.06 + j * 0.083 + (0.5 if j % 2 else 0)
            x, y = polar(a, 70)
            c.paint(c.cut(-x, -y * 0.8, x, y * 0.8, 7.5 - t * 1.6, 1.15 - t * 0.1), "dawn")
    for j in range(12):
        x, y = polar(j / 12 + 0.03, 28 + 46 * ease(k))
        c.stamp(x, y, SLIVER, pal("dawn"), 1 + (j % 3 == 0), j % 4)


# ------------------------------------------------------------------ dải mảnh nhỏ
BITS: dict[str, list[tuple[list[str], str]]] = {
    "gustave_blade": [(LEAF, "leaf"), (LEAF, "wind")],
    "celine_prism": [(DROP, "red"), (SPLAT, "yellow"), (DROP, "blue"), (SPLAT, "red")],
    "bastian_aegis": [(ROCK, "stone"), (EMBER, "fire")],
    "lyra_frostbow": [(FLAKE, "ice"), (SLIVER, "ice")],
    "kestrel_dune": [(MOONBIT, "sand"), (EMBER, "sand")],
    "nereus_tide": [(DROP, "sea"), (BUBBLE, "sea")],
    "corvus_night": [(FEATHER, "dark")],
    "ignis_valkyrie": [(EMBER, "fire"), (SLIVER, "fire")],
    "marina_abyss": [(NOTE, "pink"), (BUBBLE, "song")],
    "aurelia_eclipse": [(SUNBIT, "sun"), (MOONBIT, "moon")],
    "seraph_glacier": [(PLATE, "frost"), (SLIVER, "frost")],
    "lumina_chrono": [(GEAR, "gold"), (STAR, "time")],
    "jung_afterglow": [(SLIVER, "dawn"), (EMBER, "dawn")],
}

HEROES = {
    "gustave_blade": (miran_hit, miran_cast, miran_big),
    "celine_prism": (karen_hit, karen_cast, karen_big),
    "bastian_aegis": (park_hit, park_cast, park_big),
    "lyra_frostbow": (seok_hit, seok_cast, seok_big),
    "kestrel_dune": (kai_hit, kai_cast, kai_big),
    "nereus_tide": (nerio_hit, nerio_cast, nerio_big),
    "corvus_night": (corvin_hit, corvin_cast, corvin_big),
    "ignis_valkyrie": (rhea_hit, rhea_cast, rhea_big),
    "marina_abyss": (mara_hit, mara_cast, mara_big),
    "aurelia_eclipse": (aurelia_hit, aurelia_cast, aurelia_big),
    "seraph_glacier": (soren_hit, soren_cast, soren_big),
    "lumina_chrono": (luma_hit, luma_cast, luma_big),
    "jung_afterglow": (jung_hit, jung_cast, jung_big),
}


def strip(fn, size: int, seed: str) -> Image.Image:
    out = np.zeros((size, size * FRAMES, 4), np.uint8)
    for f in range(FRAMES):
        cell = Cell(size)
        fn(cell, f, random.Random(f"{seed}:{f}"))
        out[:, f * size:(f + 1) * size] = cell.img
    return Image.fromarray(out, "RGBA")


def bits_strip(hero: str) -> Image.Image:
    out = np.zeros((16, 16 * FRAMES, 4), np.uint8)
    defs = BITS[hero]
    for f in range(FRAMES):
        cell = Cell(16)
        rows, ramp = defs[f % len(defs)]
        p = pal(ramp)
        if rows in (FLAKE, NOTE, GEAR):
            p = {**p, "#": RAMP[ramp][1 if f < 4 else 0]}
        if rows is BUBBLE:
            p = {"#": RAMP[ramp][1], "w": "ffffff"}
        turn = 0 if rows in (DROP, NOTE, BUBBLE, EMBER) else (f // len(defs)) % 4
        cell.stamp(0, 0, rows, p, 1, turn)
        out[:, f * 16:(f + 1) * 16] = cell.img
    return Image.fromarray(out, "RGBA")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="chỉ vẽ một heroId")
    ap.add_argument("--preview", help="thư mục ghi ảnh xem thử phóng to trên nền xám")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    for hero, (hit, cast, big) in HEROES.items():
        if a.only and hero != a.only:
            continue
        sheets = {"hit": strip(hit, 96, hero + "hit"), "cast": strip(cast, 96, hero + "cast"), "big": strip(big, 160, hero + "big"), "bits": bits_strip(hero)}
        for name, im in sheets.items():
            im.save(os.path.join(OUT, f"{hero}-{name}.png"), optimize=True)
        if a.preview:
            os.makedirs(os.path.join(REPO, a.preview), exist_ok=True)
            W = 1280
            page = Image.new("RGBA", (W, 96 * 2 + 160 + 32), (58, 66, 60, 255))
            y = 0
            for name in ("hit", "cast", "big", "bits"):
                im = sheets[name]
                page.alpha_composite(im, (0, y))
                y += im.size[1]
            page.save(os.path.join(REPO, a.preview, f"{hero}.png"))
        print(hero)


if __name__ == "__main__":
    main()
