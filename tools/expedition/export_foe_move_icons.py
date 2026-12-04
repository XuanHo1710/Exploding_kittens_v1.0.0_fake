"""Vẽ icon kiểu đòn của quái cho HUD trận: mỗi giá trị của `ENEMY_ATTACK_ANIMS` (shared/src/expedition/monster-moves.ts)
một icon, cộng 3 ô chung (`special`, `special_aoe`, `unknown`) và 4 icon cách đáp trả (`block` Đỡ, `dodge` Né,
`counter` Phản, `jump` Nhảy).

Phong cách như icon Bùa: pixel art vẽ ở 32×32 rồi phóng ×2 thành ô 64×64, viền tối 1 điểm ảnh, sáng trên-trái,
bóng dưới-phải, quầng sáng theo nhóm (đòn quái: đỏ cam, Tuyệt Kỹ: tím, cách đáp trả: màu riêng). Nền trong suốt.

Ghi `ui/foe-move-icons.png` + `ui/foe-move-icons.json` ({cell, columns, rows, positions}) rồi ghi manifest qua
`manifest_patch.py`. Thêm `--preview` để xuất ảnh xem trước phóng to vào server/tmp/agent3/.

Chạy từ thư mục gốc repo:  python3 tools/expedition/export_foe_move_icons.py [--preview]
Bộ bút vẽ (`Pix`, `ramp`, ...) cũng được export_status_icons.py dùng lại.
"""

from __future__ import annotations

import argparse
import colorsys
import json
import math
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REPO = Path(__file__).resolve().parents[2]
BUNDLE = REPO / "database-astral-expedition"
PREVIEW_DIR = REPO / "server" / "tmp" / "agent3"
sys.path.insert(0, str(REPO / "tools" / "gen3"))
import gen3  # noqa: E402

NATIVE = 32
SCALE = 2
COLUMNS = 8
EXTRA_IDS = ["special", "special_aoe", "unknown"]
ANSWER_IDS = ["block", "dodge", "counter", "jump"]
INK = gen3.snap((24, 20, 36))


# ---------------------------------------------------------------- màu


def hexc(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def _toward(h: float, target: float, amount: float) -> float:
    d = (target - h + 0.5) % 1.0 - 0.5
    return (h + d * amount) % 1.0


def ramp(base: str | tuple[int, int, int]) -> list[tuple[int, int, int]]:
    """5 tông từ một màu gốc: [bóng sâu, bóng, gốc, sáng, sáng nhất]. Bóng ngả xanh tím, sáng ngả vàng (kiểu pixel art)."""
    rgb = hexc(base) if isinstance(base, str) else base
    h, l, s = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    out = []
    for dl, hue_amt, target, ds in ((-0.30, 0.10, 0.70, 0.06), (-0.15, 0.05, 0.70, 0.03), (0, 0, 0, 0), (0.15, 0.06, 0.14, -0.04), (0.30, 0.10, 0.14, -0.10)):
        hh = _toward(h, target, hue_amt) if hue_amt else h
        ll = min(0.97, max(0.06, l + dl))
        ss = min(1.0, max(0.0, s + ds))
        out.append(gen3.snap(tuple(round(c * 255) for c in colorsys.hls_to_rgb(hh, ll, ss))))
    return out


STEEL = ramp("#9fadc4")
GOLD = ramp("#e2a636")
WOOD = ramp("#8c5a32")
BONE = ramp("#e4d6b4")
RED = ramp("#d33a3a")
FIRE = ramp("#f27a26")
ACID = ramp("#74c83c")
VIOLET = ramp("#9b55e2")
FROST = ramp("#6cc4ee")
STONE = ramp("#8a8496")
EARTH = ramp("#8e5c38")
LEATHER = ramp("#a0643a")
SKY = ramp("#5aa8ee")
TEAL = ramp("#3cc4a8")
PINK = ramp("#e06c9e")
SHADE = ramp("#4c4464")
FLESH = ramp("#8e6aa8")
WHITE = gen3.snap((246, 242, 232))
HOT = gen3.snap((255, 248, 196))


# ---------------------------------------------------------------- bút vẽ


def sh(m: np.ndarray, dx: int, dy: int) -> np.ndarray:
    """Dời mặt nạ: out[y, x] = m[y - dy, x - dx], ngoài khung là False."""
    out = np.zeros_like(m)
    h, w = m.shape
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[yd, xd] = m[ys, xs]
    return out


def grow4(m: np.ndarray) -> np.ndarray:
    return m | sh(m, 1, 0) | sh(m, -1, 0) | sh(m, 0, 1) | sh(m, 0, -1)


def grow8(m: np.ndarray) -> np.ndarray:
    return grow4(m) | sh(m, 1, 1) | sh(m, -1, -1) | sh(m, 1, -1) | sh(m, -1, 1)


class Pix:
    """Tấm vẽ pixel nhỏ. Hình là mặt nạ numpy; `fill` tô có viền, sáng trên-trái, bóng dưới-phải."""

    def __init__(self, n: int = NATIVE):
        self.n = n
        self.rgba = np.zeros((n, n, 4), np.uint8)
        yy, xx = np.mgrid[0:n, 0:n]
        self.x = xx + 0.5
        self.y = yy + 0.5

    # ------------------------------------------------ mặt nạ
    def _canvas(self):
        im = Image.new("L", (self.n, self.n))
        return im, ImageDraw.Draw(im)

    def poly(self, pts) -> np.ndarray:
        im, d = self._canvas()
        d.polygon([(round(x), round(y)) for x, y in pts], fill=255)
        return np.array(im) > 0

    def line(self, pts, w: int = 1) -> np.ndarray:
        im, d = self._canvas()
        d.line([(round(x), round(y)) for x, y in pts], fill=255, width=w)
        if w > 2:
            for x, y in pts:
                r = (w - 1) / 2
                d.ellipse([x - r, y - r, x + r, y + r], fill=255)
        return np.array(im) > 0

    def disc(self, cx, cy, r) -> np.ndarray:
        return (self.x - cx) ** 2 + (self.y - cy) ** 2 <= r * r

    def ellipse(self, cx, cy, rx, ry) -> np.ndarray:
        return ((self.x - cx) / rx) ** 2 + ((self.y - cy) / ry) ** 2 <= 1

    def rect(self, x0, y0, x1, y1) -> np.ndarray:
        return (self.x >= x0) & (self.x <= x1 + 1) & (self.y >= y0) & (self.y <= y1 + 1)

    def ring(self, cx, cy, r0, r1, a0: float | None = None, a1: float | None = None, ry_scale: float = 1.0) -> np.ndarray:
        """Vành khuyên (góc độ, 0 = phải, chiều kim đồng hồ vì y hướng xuống)."""
        dx, dy = self.x - cx, (self.y - cy) / ry_scale
        d = np.hypot(dx, dy)
        m = (d >= r0) & (d <= r1)
        if a0 is not None and a1 is not None:
            a = np.degrees(np.arctan2(dy, dx)) % 360
            lo, hi = a0 % 360, a1 % 360
            m &= ((a >= lo) & (a <= hi)) if lo <= hi else ((a >= lo) | (a <= hi))
        return m

    def crescent(self, cx, cy, r, a0, a1, w, inner_bias=1.0) -> np.ndarray:
        """Lưỡi trăng: dày ở giữa, nhọn hai đầu."""
        pts_out, pts_in = [], []
        for i in range(25):
            t = i / 24
            a = math.radians(a0 + (a1 - a0) * t)
            th = w * math.sin(math.pi * t) ** inner_bias
            pts_out.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
            pts_in.append((cx + math.cos(a) * (r - th), cy + math.sin(a) * (r - th)))
        return self.poly(pts_out + pts_in[::-1])

    # ------------------------------------------------ tô
    def paint(self, m: np.ndarray, color, alpha: int = 255) -> None:
        self.rgba[m] = (*gen3.snap(tuple(color[:3])), alpha)

    def outline(self, m: np.ndarray, color=INK) -> None:
        self.paint(grow4(m) & ~m, color)

    def fill(self, m: np.ndarray, tones, outline=INK, band: float = 0.66, rim: bool = True) -> np.ndarray:
        """Tô một mảng: viền tối, lõi màu gốc, góc dưới-phải tối hơn, mép trên-trái sáng, mép dưới-phải tối."""
        if not m.any():
            return m
        if outline is not None:
            self.outline(m, outline)
        d2, d1, base, l1, _ = tones
        self.paint(m, base)
        ys, xs = np.nonzero(m)
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        t = ((self.x - 0.5 - x0) + (self.y - 0.5 - y0)) / max(1, (x1 - x0) + (y1 - y0))
        if band < 1:
            self.paint(m & (t > band), d1)
        if rim:
            lit = m & (~sh(m, 0, 1) | ~sh(m, 1, 0))
            dark = m & (~sh(m, 0, -1) | ~sh(m, -1, 0))
            self.paint(lit & ~dark, l1)
            self.paint(dark & ~lit, d2)
        return m

    def dot(self, x: int, y: int, color) -> None:
        if 0 <= x < self.n and 0 <= y < self.n:
            self.rgba[y, x] = (*gen3.snap(tuple(color[:3])), 255)

    def dots(self, pts, color) -> None:
        for x, y in pts:
            self.dot(x, y, color)

    def sparkle(self, x: int, y: int, color=HOT, arm: int = 2) -> None:
        """Ngôi sao 4 cánh nhỏ có viền."""
        m = self.rect(x - arm, y, x + arm, y) | self.rect(x, y - arm, x, y + arm)
        self.outline(m)
        self.paint(m, color)
        self.dot(x, y, WHITE)

    # ------------------------------------------------ xuất
    def image(self, glow=None, halo: int = 2, scale: int = SCALE) -> Image.Image:
        a = self.rgba[..., 3] > 0
        out = np.zeros_like(self.rgba)
        if glow is not None and halo:
            g = gen3.snap(tuple(glow[:3]))
            h1 = grow8(a) & ~a
            out[h1] = (*g, 120)
            if halo > 1:
                h2 = grow4(grow8(a)) & ~(a | h1)
                out[h2] = (*g, 44)
        out[a] = self.rgba[a]
        img = Image.fromarray(out, "RGBA")
        return img.resize((self.n * scale, self.n * scale), Image.Resampling.NEAREST) if scale != 1 else img


# ---------------------------------------------------------------- công thức từng icon

GLOW_FOE = hexc("#ff5a36")
GLOW_SPECIAL = hexc("#c564ff")
GLOW_UNKNOWN = hexc("#a8a4b8")
GLOW_ANSWER = {"block": hexc("#64b4ff"), "dodge": hexc("#5ee6a0"), "counter": hexc("#ffd257"), "jump": hexc("#8ad8ff")}


def speed_lines(p: Pix, segs, color) -> None:
    for (x0, y0, x1, y1) in segs:
        p.paint(p.line([(x0, y0), (x1, y1)]), color)


def draw_lunge(p: Pix) -> None:
    # vệt gió phía sau
    speed_lines(p, [(2, 21, 8, 15), (9, 30, 15, 24), (5, 26, 9, 22)], RED[3])
    # cán giáo
    p.fill(p.line([(6, 26), (17, 15)], 3), WOOD)
    # mũi giáo hình lá, nhọn về trên-phải
    p.fill(p.poly([(29, 3), (24.5, 14), (21, 15.5), (16.5, 11), (18, 7.5)]), STEEL)
    p.paint(p.line([(18.5, 13.5), (27, 5)]), STEEL[4])
    # đốc sắt
    p.fill(p.rect(15, 15, 17, 17), GOLD)
    p.sparkle(28, 4)


def draw_combo(p: Pix) -> None:
    for k, dx in enumerate((-8, 0, 8)):
        m = p.crescent(4 + dx, 30, 26, -62, -18, 4.2)
        p.fill(m, RED, band=0.8)
        core = p.crescent(4 + dx, 30, 25, -56, -24, 1.6)
        p.paint(core & m, HOT if k == 2 else RED[4])
    p.sparkle(27, 6)


def draw_leap(p: Pix) -> None:
    # vòng đích dưới đất, chỗ quái sẽ bổ xuống
    tgt = p.ring(22, 26, 3.4, 7, ry_scale=0.45)
    p.fill(tgt, RED, band=1)
    p.paint(p.ellipse(22, 26, 2.6, 1.0), RED[0])
    # mũi tên cong: bật lên rồi chúc xuống đích
    arc = p.ring(14, 22, 9.5, 13, 196, 338)
    p.fill(arc, GOLD, band=1)
    p.fill(p.poly([(17, 17), (29, 17), (23, 24)]), GOLD, band=0.7)
    # bụi tung chỗ bật nhảy
    for cx, cy, r in ((3.5, 25, 1.8), (7, 27, 1.4)):
        p.fill(p.disc(cx, cy, r), STONE, band=1)
    p.sparkle(14, 4, HOT)


def draw_feint(p: Pix) -> None:
    # nhát chém mờ phía sau (đòn giả)
    ghost = p.crescent(4, 30, 26, -68, -14, 4)
    p.paint(grow4(ghost) & ~ghost, SHADE[1])
    p.paint(ghost, SHADE[3])
    p.paint(p.crescent(4, 30, 25, -60, -22, 1.4) & ghost, SHADE[4])
    # đồng hồ cát: đòn thật tới muộn
    frame_top = p.rect(5, 6, 19, 8)
    frame_bot = p.rect(5, 26, 19, 28)
    glass = p.poly([(7, 9), (17, 9), (13.5, 17), (17, 25), (7, 25), (10.5, 17)])
    p.fill(glass, FROST, band=1)
    p.paint(p.poly([(9, 10), (15, 10), (12, 15)]) & glass, GOLD[3])
    p.paint(p.poly([(8, 25), (16, 25), (12, 20)]) & glass, GOLD[2])
    p.paint(p.rect(11, 15, 12, 21) & glass, GOLD[3])
    p.fill(frame_top, WOOD, band=1)
    p.fill(frame_bot, WOOD, band=1)
    p.fill(p.rect(5, 9, 6, 25), WOOD, band=1)
    p.fill(p.rect(18, 9, 19, 25), WOOD, band=1)
    p.sparkle(26, 22, RED[4])


def draw_spin(p: Pix) -> None:
    for k in range(3):
        a = k * 120
        m = p.crescent(16, 16, 13, a, a + 105, 4.6, inner_bias=0.6)
        p.fill(m, STEEL, band=0.9)
        p.paint(p.crescent(16, 16, 12.5, a + 18, a + 88, 1.2) & m, WHITE)
    # mũi tên vòng chỉ chiều xoay
    p.fill(p.disc(16, 16, 4.2), RED)
    p.paint(p.disc(15, 15, 1.6), RED[4])


def draw_dash(p: Pix) -> None:
    speed_lines(p, [(1, 10, 9, 10), (2, 22, 10, 22), (0, 16, 5, 16)], RED[3])
    for k, (x, tones) in enumerate(((7, SHADE), (14, RED), (21, FIRE))):
        m = p.poly([(x, 7), (x + 5, 7), (x + 10, 16), (x + 5, 25), (x, 25), (x + 5, 16)])
        p.fill(m, tones, band=0.75)
    p.paint(p.line([(23, 9), (27, 15)]), HOT)
    # bụi tung sau gót
    for cx, cy, r in ((5, 27, 2.6), (9, 28.5, 1.8)):
        p.fill(p.disc(cx, cy, r), STONE, band=1)


def draw_projectile(p: Pix) -> None:
    tail = p.poly([(3, 29), (15.5, 11.5), (23, 19)])
    p.fill(tail, RED, band=0.5)
    p.paint(p.poly([(7, 26), (17, 13.5), (21, 17.5)]), FIRE[2])
    p.paint(p.poly([(12, 22), (18, 15), (20, 17)]), FIRE[3])
    p.fill(p.disc(21, 11, 7), FIRE, band=0.75)
    p.paint(p.disc(20, 11.5, 4.4), FIRE[3])
    p.paint(p.disc(19.2, 10.6, 2.4), HOT)
    p.dot(18, 9, WHITE)
    p.dots([(28, 4), (5, 20), (25, 23)], FIRE[4])


def arrow(p: Pix, x: float, y: float, length: float = 11) -> None:
    """Mũi tên bay chúc xuống phải, đầu ở (x, y)."""
    u = (math.sqrt(0.5), math.sqrt(0.5))
    tx, ty = x - u[0] * length, y - u[1] * length
    p.fill(p.line([(tx, ty), (x - u[0] * 3, y - u[1] * 3)]), WOOD, outline=INK, band=1)
    p.fill(p.poly([(x, y), (x - 4.5, y - 1.5), (x - 1.5, y - 4.5)]), STEEL, band=1)
    p.paint(p.line([(tx, ty), (tx + 1, ty - 2)]) | p.line([(tx, ty), (tx - 2, ty + 1)]), WHITE)


def draw_barrage(p: Pix) -> None:
    for x, y in ((14, 13), (29, 11), (22, 21), (15, 29), (30, 27)):
        arrow(p, x, y, 11)


def rot(pts, cx, cy, deg):
    a = math.radians(deg)
    c, s_ = math.cos(a), math.sin(a)
    return [(cx + (x - cx) * c - (y - cy) * s_, cy + (x - cx) * s_ + (y - cy) * c) for x, y in pts]


def draw_slam(p: Pix) -> None:
    # mặt đất nứt
    ground = p.rect(1, 25, 30, 28)
    p.fill(ground, EARTH, band=1)
    cracks = p.line([(12, 25), (8, 28)]) | p.line([(12, 25), (16, 28)]) | p.line([(13, 26), (13, 28)])
    p.paint(cracks & ground, EARTH[0])
    # sóng chấn và đá văng
    p.paint(p.crescent(12, 27, 11, 196, 236, 2.4), FIRE[3])
    p.paint(p.crescent(12, 27, 11, -60, -24, 2.4), FIRE[3])
    p.dots([(2, 18), (24, 20), (4, 21)], STONE[3])
    # búa tạ đập chéo xuống đất
    handle = p.line([(14, 16), (28, 3)], 3)
    p.fill(handle, WOOD, band=1)
    p.fill(p.disc(28.5, 2.8, 1.6), GOLD, band=1)
    head = p.poly(rot([(4, 13), (20, 13), (20, 24), (4, 24)], 12, 18.5, -28))
    p.fill(head, STONE, band=0.55)
    p.paint(p.poly(rot([(4, 17.5), (20, 17.5), (20, 19.5), (4, 19.5)], 12, 18.5, -28)) & head, GOLD[2])
    p.paint(p.line(rot([(5, 14), (19, 14)], 12, 18.5, -28)) & head, STONE[4])
    speed_lines(p, [(2, 7, 6, 11), (6, 3, 10, 7), (11, 2, 14, 5)], WHITE)


def draw_burrow(p: Pix) -> None:
    # mặt đất nứt toác, gai đá trồi lên từ dưới chân
    ground = p.rect(1, 23, 30, 29)
    p.fill(ground, EARTH, band=1)
    for x0, x1, top in ((6, 13, 9), (12, 21, 3), (19, 27, 11)):
        spike = p.poly([(x0, 24), (x1, 24), ((x0 + x1) / 2 + 1, top)])
        p.fill(spike, STONE, band=0.55)
        p.paint(p.line([((x0 + x1) / 2 - 1, 22), ((x0 + x1) / 2 + 0.5, top + 3)]), STONE[4])
    p.paint(p.rect(4, 24, 28, 24), SHADE[0])
    # đất đá văng
    for cx, cy, r in ((4, 14, 1.6), (28, 6, 1.6), (6, 5, 1.2), (26, 16, 1.2)):
        p.fill(p.disc(cx, cy, r), EARTH, band=1)
    p.paint(p.line([(10, 27), (13, 26)]) | p.line([(20, 26), (24, 28)]), EARTH[0])


def draw_spit(p: Pix) -> None:
    # vũng độc
    puddle = p.ellipse(22, 27, 8, 2.6)
    p.fill(puddle, ACID, band=0.6)
    p.paint(p.ellipse(20, 26.5, 3.5, 0.9), ACID[4])
    # ba giọt bay theo vòng cung, to dần
    for cx, cy, r in ((6, 7, 2.4), (13, 9, 3.2), (21, 15, 4.2)):
        drop = p.disc(cx, cy, r) | p.poly([(cx - r * 0.8, cy - r * 0.4), (cx - r * 2.0, cy - r * 1.2), (cx - r * 0.1, cy - r * 0.9)])
        p.fill(drop, ACID, band=0.65)
        p.dot(int(cx - r * 0.3), int(cy - r * 0.4), WHITE)
    # giọt nhỏ rơi
    p.fill(p.disc(27, 21, 1.3), ACID, band=1)
    p.fill(p.disc(14, 23, 1.2), ACID, band=1)


def draw_roar(p: Pix) -> None:
    # hàm trên và hàm dưới há rộng
    upper = p.poly([(2, 9), (13, 4), (19, 9), (17, 12), (4, 14)])
    lower = p.poly([(4, 18), (17, 20), (19, 23), (12, 28), (2, 24)])
    mouth = p.poly([(5, 13), (17, 11), (19, 16), (17, 21), (5, 19)])
    p.fill(mouth, RED, band=0.5)
    p.paint(p.ellipse(8, 16, 3, 2), RED[0])
    p.fill(upper, FLESH, band=0.75)
    p.fill(lower, FLESH, band=0.6)
    for x in (7, 11, 15):  # răng nanh
        p.fill(p.poly([(x - 1.5, 12.5), (x + 1.5, 12), (x, 16)]), BONE, band=1)
        p.fill(p.poly([(x - 1, 19.5), (x + 2, 19.5), (x + 0.5, 16.5)]), BONE, band=1)
    p.dot(10, 7, HOT)
    p.dot(11, 7, RED[2])
    # sóng âm
    for r, tones in ((6, GOLD), (10, GOLD), (14, FIRE)):
        p.fill(p.ring(17, 16, r - 1.2, r, -48, 48), tones, band=1)


def draw_charge(p: Pix) -> None:
    # sừng cong vút
    for side in (-1, 1):
        horn = p.poly([(16 + side * 5, 13), (16 + side * 9, 10), (16 + side * 13, 6), (16 + side * 14, 1.5), (16 + side * 12.5, 8), (16 + side * 8, 15)])
        p.fill(horn, BONE, band=0.6)
    # đầu thú
    head = p.poly([(9, 10), (23, 10), (24, 17), (20, 27), (12, 27), (8, 17)])
    p.fill(head, EARTH, band=0.62)
    p.fill(p.ellipse(16, 24, 5, 3), LEATHER, band=1)
    p.dots([(14, 24), (18, 24)], EARTH[0])
    # mắt giận đỏ rực
    for x in (12, 20):
        p.paint(p.rect(x - 1, 15, x + 1, 16), RED[3])
        p.dot(x, 15, HOT)
    p.paint(p.line([(10, 13), (14, 14)]) | p.line([(22, 13), (18, 14)]), EARTH[0])
    # hơi thở phì
    for cx, cy in ((7, 27), (25, 27)):
        p.fill(p.disc(cx, cy, 1.8), STONE, band=1)


def draw_grab(p: Pix) -> None:
    palm = p.poly([(5, 30), (6, 21), (11, 17), (19, 18), (21, 24), (16, 30)])
    fingers = [((9, 18), (6, 9), (5, 5)), ((13, 17), (12, 7), (13, 2.5)), ((17, 18), (19, 9), (22, 5)), ((20, 22), (25, 17), (29, 15))]
    for base, mid, tip in fingers:
        f = p.line([base, mid], 4)
        p.fill(f, FLESH, band=0.8)
        claw = p.poly([(mid[0] - 1.6, mid[1]), (mid[0] + 1.6, mid[1]), tip])
        p.fill(claw, BONE, band=1)
    p.fill(palm, FLESH, band=0.6)
    p.paint(p.line([(9, 24), (15, 22)]), FLESH[1])
    p.dots([(24, 4), (3, 12)], RED[3])


def draw_summon(p: Pix) -> None:
    circle = p.ring(16, 25, 9.5, 12.5, ry_scale=0.38)
    p.fill(circle, VIOLET, band=1)
    p.paint(p.ellipse(16, 25, 9, 3), VIOLET[0])
    for x in (8, 16, 24):  # cột sáng
        beam = p.rect(x - 1, 6 if x == 16 else 11, x + 1, 24)
        p.paint(beam, VIOLET[3] if x != 16 else VIOLET[4])
    # bóng quái nhỏ trồi lên
    imp = p.poly([(12, 23), (12, 16), (13, 12), (11, 9), (14, 11), (18, 11), (21, 9), (19, 12), (20, 16), (20, 23)])
    p.fill(imp, SHADE, band=0.7)
    p.dots([(14, 14), (18, 14)], HOT)
    p.sparkle(5, 6, VIOLET[4])
    p.sparkle(27, 5, VIOLET[4])


def draw_special(p: Pix) -> None:
    ring = p.ring(16, 16, 10.5, 13)
    p.fill(ring, VIOLET, band=1)
    for x0, y0, x1, y1 in ((15, 1, 17, 6), (15, 26, 17, 30), (1, 15, 6, 17), (26, 15, 30, 17)):
        p.fill(p.rect(x0, y0, x1, y1), VIOLET, band=1)
    star = []
    for i in range(16):
        a = math.radians(-90 + i * 22.5)
        r = 8.5 if i % 2 == 0 else 3.6
        if i % 4 == 2:
            r = 6
        star.append((16 + math.cos(a) * r, 16 + math.sin(a) * r))
    p.fill(p.poly(star), VIOLET, band=0.7, outline=VIOLET[0])
    p.paint(p.disc(16, 16, 3), VIOLET[4])
    p.paint(p.disc(15.5, 15.5, 1.5), WHITE)


def draw_special_aoe(p: Pix) -> None:
    # vụ nổ tím phủ cả đội
    burst = []
    for i in range(18):
        a = math.radians(180 + i * 10.6)
        r = 14 if i % 2 == 0 else 10
        burst.append((16 + math.cos(a) * r, 18 + math.sin(a) * r))
    burst += [(30, 18), (2, 18)]
    p.fill(p.poly(burst), VIOLET, band=0.75, outline=VIOLET[0])
    p.paint(p.ellipse(16, 17, 8, 6) & (p.y < 18), VIOLET[3])
    p.paint(p.ellipse(16, 16, 4, 3) & (p.y < 18), WHITE)
    # ba người nhỏ (cả đội) bên dưới: đầu tròn, vai
    for cx in (6.5, 16, 25.5):
        p.fill(p.ellipse(cx, 30, 4.6, 4) & (p.y < 31), SKY, band=0.8)
        p.fill(p.disc(cx, 23.5, 3), BONE, band=0.7)
        p.paint(p.rect(cx - 3, 21, cx + 2, 22) & p.disc(cx, 23.5, 3), WOOD[2])


def draw_unknown(p: Pix) -> None:
    stone = p.poly([(7, 29), (7, 9), (10, 4), (22, 4), (25, 9), (25, 29)])
    p.fill(stone, STONE, band=0.62)
    q = (p.ring(16, 12, 2.4, 5, 180, 90) | p.rect(15, 15, 17, 19) | p.rect(15, 22, 17, 24))
    p.paint(grow4(q) & ~q & stone, STONE[0])
    p.paint(q, GOLD[3])
    p.paint(p.rect(15, 22, 17, 23), GOLD[4])
    p.paint(p.line([(9, 27), (12, 25)]), STONE[1])


def draw_block(p: Pix) -> None:
    shield = p.poly([(5, 5), (16, 2), (27, 5), (26, 17), (16, 30), (6, 17)])
    p.fill(shield, GOLD, band=0.7)
    face = p.poly([(8, 7), (16, 5), (24, 7), (23.5, 16.5), (16, 26.5), (8.5, 16.5)])
    p.fill(face, SKY, outline=None, band=0.6)
    p.paint(p.rect(15, 7, 17, 24) & face, STEEL[4])
    p.paint(p.rect(10, 12, 22, 14) & face, STEEL[4])
    p.paint(p.rect(15, 12, 17, 14), GOLD[3])
    p.sparkle(5, 4, HOT, arm=3)


def draw_dodge(p: Pix) -> None:
    speed_lines(p, [(1, 13, 7, 13), (0, 18, 6, 18), (2, 23, 7, 23)], TEAL[3])
    boot = p.poly([(11, 4), (19, 4), (19, 18), (27, 21), (28, 26), (11, 26)])
    p.fill(boot, LEATHER, band=0.65)
    p.fill(p.rect(10, 4, 20, 7), GOLD, band=1)
    p.paint(p.rect(11, 25, 28, 26) & boot, LEATHER[0])
    # cánh trắng ở gót
    wing = p.poly([(11, 10), (3, 6), (5, 9), (2, 10), (5, 12), (3, 14), (11, 16)])
    p.fill(wing, ramp("#e6eefa"), band=0.8)
    p.paint(p.line([(5, 10), (10, 12)]), STEEL[2])


def draw_counter(p: Pix) -> None:
    # vòng tên quay ngược: đòn bị đánh trả về
    loop = p.ring(17, 15, 9, 12, 140, 330)
    p.fill(loop, VIOLET, band=1)
    p.fill(p.poly([(3, 13), (10, 13), (7, 21)]), VIOLET, band=1)
    # kiếm vàng chém chéo
    blade = p.poly([(27, 3), (29, 5), (13, 21), (11, 19)])
    p.fill(blade, STEEL, band=0.6)
    p.paint(p.line([(13, 19), (27, 5)]), WHITE)
    p.fill(p.line([(9, 17), (15, 23)], 2), GOLD, band=1)
    p.fill(p.line([(11, 21), (6, 26)], 2), WOOD, band=1)
    p.fill(p.disc(5, 27, 1.8), GOLD, band=1)
    p.sparkle(26, 22, HOT)


def draw_jump(p: Pix) -> None:
    p.fill(p.ellipse(16, 27, 9, 2.6), SHADE, band=1)
    up = p.poly([(16, 2), (26, 13), (20, 13), (20, 22), (12, 22), (12, 13), (6, 13)])
    p.fill(up, SKY, band=0.62)
    p.paint(p.line([(13, 13), (16, 5)]), SKY[4])
    for cx, cy in ((5, 25), (27, 25)):
        p.fill(p.disc(cx, cy, 1.8), STONE, band=1)


RECIPES = {
    "lunge": draw_lunge, "combo": draw_combo, "leap": draw_leap, "feint": draw_feint, "spin": draw_spin, "dash": draw_dash,
    "projectile": draw_projectile, "barrage": draw_barrage, "slam": draw_slam, "burrow": draw_burrow, "spit": draw_spit,
    "roar": draw_roar, "charge": draw_charge, "grab": draw_grab, "summon": draw_summon,
    "special": draw_special, "special_aoe": draw_special_aoe, "unknown": draw_unknown,
    "block": draw_block, "dodge": draw_dodge, "counter": draw_counter, "jump": draw_jump,
}

LABEL_VI = {
    "lunge": "Đâm tới", "combo": "Liên hoàn", "leap": "Nhảy bổ", "feint": "Đòn nhử", "spin": "Xoáy tròn", "dash": "Lao qua",
    "projectile": "Bắn", "barrage": "Mưa đạn", "slam": "Nện đất", "burrow": "Độn thổ", "spit": "Phun", "roar": "Gầm",
    "charge": "Húc", "grab": "Vồ", "summon": "Gọi bầy", "special": "Tuyệt Kỹ", "special_aoe": "Tuyệt Kỹ cả đội",
    "unknown": "Đòn lạ", "block": "Đỡ", "dodge": "Né", "counter": "Phản", "jump": "Nhảy",
}


def glow_of(icon_id: str):
    if icon_id in GLOW_ANSWER:
        return GLOW_ANSWER[icon_id]
    if icon_id.startswith("special"):
        return GLOW_SPECIAL
    if icon_id == "unknown":
        return GLOW_UNKNOWN
    return GLOW_FOE


def draw_icon(icon_id: str) -> Image.Image:
    p = Pix(NATIVE)
    RECIPES[icon_id](p)
    return p.image(glow_of(icon_id))


# ---------------------------------------------------------------- atlas


def attack_anims() -> list[str]:
    """Đọc mảng ENEMY_ATTACK_ANIMS trong monster-moves.ts (agent 4 thêm kiểu mới vào đây)."""
    src = (REPO / "shared/src/expedition/monster-moves.ts").read_text(encoding="utf-8")
    m = re.search(r"export const ENEMY_ATTACK_ANIMS\s*=\s*\[(.*?)\]\s*as const", src, re.S)
    if m:
        return re.findall(r"'([a-z_]+)'", re.sub(r"//[^\n]*|/\*.*?\*/", "", m.group(1), flags=re.S))
    # bản cũ: kiểu đòn nằm trong union của types.ts
    types = (REPO / "shared/src/expedition/types.ts").read_text(encoding="utf-8")
    m = re.search(r"\banim\?:\s*([^;]+);", types)
    if not m:
        raise SystemExit("Không tìm thấy ENEMY_ATTACK_ANIMS hay EnemyMovePattern.anim")
    return re.findall(r"'([a-z_]+)'", m.group(1))


def icon_ids() -> list[str]:
    anims = attack_anims()
    missing = [a for a in anims if a not in RECIPES]
    if missing:
        raise SystemExit(f"Chưa có công thức vẽ cho kiểu đòn: {', '.join(missing)}")
    return anims + EXTRA_IDS + ANSWER_IDS


def render(ids: list[str]) -> tuple[Image.Image, dict]:
    cell = NATIVE * SCALE
    rows = (len(ids) + COLUMNS - 1) // COLUMNS
    atlas = Image.new("RGBA", (COLUMNS * cell, rows * cell))
    positions: dict[str, list[int]] = {}
    seen: dict[bytes, str] = {}
    for i, icon_id in enumerate(ids):
        tile = draw_icon(icon_id)
        key = tile.tobytes()
        if key in seen:
            raise SystemExit(f"Icon {icon_id} trùng hệt {seen[key]}")
        seen[key] = icon_id
        col, row = i % COLUMNS, i // COLUMNS
        atlas.paste(tile, (col * cell, row * cell))
        positions[icon_id] = [col, row]
    return atlas, {"cell": cell, "columns": COLUMNS, "rows": rows, "positions": positions}


def preview(ids: list[str], atlas: Image.Image, meta: dict, path: Path) -> None:
    """Xem trước: mỗi icon phóng ×2 (128 px) kèm tên, dưới là cỡ thật 64 px và cỡ HUD 32 px trên nền tối và nền giấy."""
    from PIL import ImageFont

    cell = meta["cell"]
    big = cell * 2
    per_row = 8
    rows = (len(ids) + per_row - 1) // per_row
    pad = 22
    sheet_w = per_row * (big + 12) + 12
    sheet_h = rows * (big + pad + 10) + 2 * (cell + 40) + 20
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (22, 18, 28, 255))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 11)
    except OSError:
        font = ImageFont.load_default()
    for i, icon_id in enumerate(ids):
        col, row = meta["positions"][icon_id]
        tile = atlas.crop((col * cell, row * cell, (col + 1) * cell, (row + 1) * cell))
        x = 12 + (i % per_row) * (big + 12)
        y = 10 + (i // per_row) * (big + pad + 10)
        sheet.alpha_composite(Image.new("RGBA", (big, big), (40, 14, 14, 255) if glow_of(icon_id) == GLOW_FOE else (30, 26, 44, 255)), (x, y))
        sheet.alpha_composite(tile.resize((big, big), Image.Resampling.NEAREST), (x, y))
        d.text((x, y + big + 3), f"{icon_id} · {LABEL_VI.get(icon_id, '')}", fill=(240, 228, 200), font=font)
    y0 = 10 + rows * (big + pad + 10)
    for k, (bg, size) in enumerate((((36, 10, 10, 255), cell), ((236, 222, 190, 255), 32))):
        y = y0 + k * (cell + 40)
        d.rectangle((0, y, sheet_w, y + cell + 30), fill=bg)
        for i, icon_id in enumerate(ids):
            col, row = meta["positions"][icon_id]
            tile = atlas.crop((col * cell, row * cell, (col + 1) * cell, (row + 1) * cell))
            small = tile.resize((size, size), Image.Resampling.NEAREST)
            step = (sheet_w - 24) / len(ids)
            sheet.alpha_composite(small, (int(12 + i * step), y + 10))
    sheet.save(path)


def publish(write_preview: bool) -> None:
    ids = icon_ids()
    atlas, meta = render(ids)
    png = BUNDLE / "ui" / "foe-move-icons.png"
    js = BUNDLE / "ui" / "foe-move-icons.json"
    atlas.save(png, optimize=True)
    rows = ",\n".join(f'    "{k}": [{c}, {r}]' for k, (c, r) in meta["positions"].items())
    js.write_text(f'{{\n  "cell": {meta["cell"]},\n  "columns": {meta["columns"]},\n  "rows": {meta["rows"]},\n  "positions": {{\n{rows}\n  }}\n}}\n', encoding="utf-8")
    assert json.loads(js.read_text(encoding="utf-8")) == meta
    subprocess.run([sys.executable, str(REPO / "tools/expedition/manifest_patch.py"), "ui/foe-move-icons.png", "ui/foe-move-icons.json"], check=True)
    print(f"Published {len(ids)} foe move icons ({len(ids) - len(EXTRA_IDS) - len(ANSWER_IDS)} attack kinds)")
    if write_preview:
        PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
        preview(ids, atlas, meta, PREVIEW_DIR / "preview-foe-move-icons.png")
        print(f"Preview: {PREVIEW_DIR / 'preview-foe-move-icons.png'}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--preview", action="store_true", help="xuất ảnh xem trước vào server/tmp/agent3/")
    ap.add_argument("--dry", action="store_true", help="chỉ xem trước, không ghi atlas")
    args = ap.parse_args()
    if args.dry:
        ids = icon_ids()
        atlas, meta = render(ids)
        PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
        preview(ids, atlas, meta, PREVIEW_DIR / "preview-foe-move-icons.png")
        print(f"Preview only: {PREVIEW_DIR / 'preview-foe-move-icons.png'}")
    else:
        publish(args.preview)
