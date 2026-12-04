"""Hiệu ứng vẽ tay dùng chung cho quái, thú và Gác Cổng (điểm ảnh cứng, đúng bảng màu). Không chạy riêng; gọi qua battle2_foe.py.

Mọi hàm nhận `c` = bộ màu bảng (tối, vừa, sáng, lõi) và `i` = số khung 0..5.
"""

from __future__ import annotations

import math

import numpy as np

import battle2_foe_paint as P
from battle2_foe_core import noise


def clampx(f, x, m=4):
    return min(f.cell - m, max(m, x))


def speed(f, x0, x1, y0, y1, c, i, n=7, under=True):
    """Vạch tốc độ ngang phía sau."""
    for j in range(n):
        y = y0 + (y1 - y0) * (j + 0.5) / n + 4 * float(noise(j, i, 1))
        a = x0 + (x1 - x0) * 0.4 * float(noise(j, i, 2))
        P.web_line(f, [(a, y), (a + (x1 - x0) * (0.4 + 0.5 * float(noise(j, i, 3))), y)], c[1 + j % 2], 0.8, under=under)


def slash(f, x, y, r, a0, a1, w, c, squash=0.9, under=False):
    P.crescent(f, x, y, r, a0, a1, w, [c[0], c[1], c[2], c[3]], squash=squash, under=under)


def impact(f, x, y, r, c):
    P.star(f, x, y, r, (c[1], c[2], c[3]))


def spikes(f, x, y, r0, r1, n, w, c, a0=0.0, a1=360.0, seed=0, squash=1.0):
    for j in range(n):
        a = math.radians(a0 + (a1 - a0) * (j + 0.5) / n)
        k = 0.75 + 0.5 * float(noise(j, seed, 1))
        q = (x + math.cos(a) * r1 * k, y + math.sin(a) * r1 * k * squash)
        P.spike(f, (x + math.cos(a) * r0, y + math.sin(a) * r0 * squash), (clampx(f, q[0]), max(4, q[1])), w, list(c[1:]), c[0], j)


def wall(f, x0, x1, h, foot, c, n=8, seed=0, k=1.0, under=False, lean=0.0, tex=None):
    """Hàng gai/băng/rễ nhú từ đất."""
    for j in range(n):
        x = clampx(f, x0 + (x1 - x0) * (j + 0.5) / n + 5 * (float(noise(j, seed, 1)) - 0.5), 8)
        hh = h * (0.5 + 0.6 * float(noise(j, seed, 2))) * k
        if hh > 4:
            P.spike(f, (x, foot + 1), (clampx(f, x + lean * hh + 0.3 * hh * (float(noise(j, seed, 3)) - 0.5)), max(4, foot - hh)), 2.6 + hh * 0.09, list(c[1:]), c[0], seed + j, under)


def waves(f, x, y, a, n, r0, dr, c, i=0, spread=38):
    """Vòng âm/khí toả theo hướng a."""
    for j in range(n):
        P.crescent(f, x, y, r0 + dr * j + 1.5 * (i % 3), a - spread, a + spread, 4 - 0.6 * j, [c[1], c[2]], taper=0.7)


def orbit(f, x, y, rx, ry, n, r, c, i, step=0.5, kind="orb", front=None):
    """Vật bay vòng quanh. front=True chỉ vẽ nửa trước, False nửa sau."""
    for j in range(n):
        a = 2 * math.pi * j / n + i * step
        if front is not None and (math.sin(a) > 0) != front:
            continue
        px, py = x + math.cos(a) * rx, y + math.sin(a) * ry
        if kind == "star":
            P.star(f, px, py, r, (c[1], c[2], c[3]))
        elif kind == "shard":
            P.spike(f, (px, py + r), (px, py - r), r * 0.45, list(c[1:]), c[0], j)
        elif kind == "leaf":
            P.feather(f, (px - r, py), (px + r, py - r * 0.6), r * 0.6, list(c[1:]), c[0])
        else:
            orb(f, px, py, r, c)


def orb(f, x, y, r, c):
    f.paint(f.ell(x, y, r, r), c[0])
    f.paint(f.ell(x, y, r * 0.8, r * 0.8), c[1])
    f.paint(f.ell(x - r * 0.15, y - r * 0.15, r * 0.52, r * 0.52), c[2])
    f.paint(f.ell(x - r * 0.25, y - r * 0.25, max(0.8, r * 0.24), max(0.8, r * 0.24)), c[3])


def bolts(f, a, b, n, r, c, i, spread=10, kind="orb"):
    """Loạt đạn bay từ a tới b, khung sau đi xa hơn."""
    for j in range(n):
        t = ((j + 0.5) / n + i * 0.17) % 1
        x = a[0] + (b[0] - a[0]) * t
        y = a[1] + (b[1] - a[1]) * t + spread * t * math.sin(j * 2.3 + 0.7)
        x, y = clampx(f, x, 8), min(f.cell - 4, max(8, y))
        if kind == "shard":
            L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            P.spike(f, (x - ux * r * 2, y - uy * r * 2), (clampx(f, x + ux * r * 2), y + uy * r * 2), r * 0.7, list(c[1:]), c[0], j)
        elif kind == "star":
            P.star(f, x, y, r * 1.5, (c[1], c[2], c[3]))
        elif kind == "drop":
            P.tube(f, [(x + r, y - r * 0.4, 0.6), (x, y, r)], list(c[1:]), c[0], tex="plain")
        elif kind == "leaf":
            P.feather(f, (x + r * 1.6, y - r * 0.5 * math.sin(i + j)), (x - r * 1.6, y + r * 0.5 * math.sin(i + j)), r, list(c[1:]), c[0])
        else:
            orb(f, x, y, r * (0.7 + 0.4 * float(noise(j, i, 4))), c)


def jet(f, a, b, r0, r1, c, i, flame=False):
    """Luồng phun từ miệng a tới b (lửa, nước, hơi lạnh)."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    for k, col in enumerate(c):
        q = 1 - 0.24 * k
        pts = []
        for j in range(8):
            t = j / 7
            s = math.sin(j * 1.5 - i * 1.4 + k) * (r0 + (r1 - r0) * t) * 0.35
            pts.append((clampx(f, a[0] + dx * t * (1 - 0.06 * k) + nx * s), a[1] + dy * t * (1 - 0.06 * k) + ny * s, max(0.8, (r0 + (r1 - r0) * t) * q)))
        P.tube(f, pts, [col], 0, tex="plain")
    for j in range(6):
        t = 0.5 + 0.5 * float(noise(j, i, 2))
        s = (float(noise(j, i, 3)) - 0.5) * 2 * r1 * 1.4
        x, y = clampx(f, a[0] + dx * t + nx * s, 6), a[1] + dy * t + ny * s
        z = 1.2 + 2 * float(noise(j, i, 4))
        f.paint(f.ell(x, y, z, z), c[1 + j % 3])


def zigzag(f, a, b, c, i, amp=8, w=2.0):
    pts = []
    n = 7
    for j in range(n + 1):
        t = j / n
        o = 0 if j in (0, n) else amp * (float(noise(j, i, 5)) - 0.5) * 2
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        pts.append((clampx(f, a[0] + dx * t - dy / L * o), max(3, a[1] + dy * t + dx / L * o)))
    P.web_line(f, pts, c[1], w + 1.2)
    P.web_line(f, pts, c[2], w * 0.6)
    P.web_line(f, pts, c[3], w * 0.25)


def dust(f, x, w, h, foot, cols, i, n=8):
    P.dust(f, x, foot + 1, w, h, list(cols), i, n, under=True, floor=foot + 2)


def rings(f, x, y, rx, ry, c, i, n=2, gap=40, w=2.4, under=False):
    for j in range(n):
        k = 1 - 0.28 * j
        P.ring(f, x, y, rx * k, ry * k, w, (c[0], c[1], c[2]), gap=gap, rot=(-1) ** j * i * 26 + j * 30, under=under)


def dizzy(f, x, y, c, i, n=3):
    for j in range(n):
        a = i * 1.3 + 2 * math.pi * j / n
        P.star(f, x + 15 * math.cos(a), y + 5 * math.sin(a), 5, (c[1], c[2], c[3]))


def sparks(f, x, y, rx, ry, n, c, i, up=False):
    for j in range(n):
        px = x + (float(noise(j, 3 + i, 1)) - 0.5) * 2 * rx
        py = y + (float(noise(j, 3 + i, 2)) - (1.0 if up else 0.5)) * (1 if up else 2) * ry
        z = 0.8 + 1.5 * float(noise(j, 3 + i, 3))
        if j % 3 == 0:
            P.star(f, px, py, z * 2.4, (c[2], c[3]))
        else:
            f.paint(f.ell(px, py, z, z), c[1 + j % 3])


def puffs(f, x, y, rx, ry, n, c, i, under=False):
    """Khói/bào tử: cụm tròn 3 sắc."""
    for j in range(n):
        px, py = clampx(f, x + (float(noise(j, i, 1)) - 0.5) * 2 * rx, 10), y + (float(noise(j, i, 2)) - 0.5) * 2 * ry
        r = 4 + 6 * float(noise(j, i, 3))
        lay = [(f.ell(px, py, r, r * 0.9), c[0]), (f.ell(px - 1, py - 1, r * 0.74, r * 0.66), c[1]), (f.ell(px - 2, py - 2, r * 0.4, r * 0.34), c[2])]
        for m, col in (lay[::-1] if under else lay):
            f.paint(m, col, under=under)


def flames(f, x0, x1, y0, h, c, i, n=8, soft=False):
    """Hàng lửa. soft=True: gốc lửa tròn, so le (dùng khi lửa bám trên thân, không nằm trên đất)."""
    for j in range(n):
        x = x0 + (x1 - x0) * (j + 0.5) / n
        y = y0 - (7 * float(noise(j, 2, 4)) if soft else 0)
        if soft:
            for q, col in zip((1, 0.75, 0.5, 0.28), c):
                f.paint(f.ell(x, y, h * 0.36 * q, h * 0.22 * q) & (f.Y >= y - 1), col)
        P.flame(f, x, y, h * 0.5, h * (0.7 + 0.5 * float(noise(j, i, 6))), list(c), ph=i * 1.1 + j, lean=3 * math.sin(i + j))


def vines(f, root, n, L, c, i, a0=-150, a1=-30, r=3.6, leaf=None):
    """Dây leo/xúc tu vung lên từ đất."""
    for j in range(n):
        a = math.radians(a0 + (a1 - a0) * (j + 0.5) / n)
        pts = []
        for k in range(6):
            t = k / 5
            b = a + 0.5 * math.sin(i * 1.1 + j * 2 + t * 3) * t
            pts.append((clampx(f, root[0] + (j - (n - 1) / 2) * 7 + math.cos(b) * L * t), max(4, root[1] + math.sin(b) * L * t), r * (1 - 0.8 * t)))
        P.tube(f, pts, list(c[1:]), c[0], tex="plain")
        if leaf:
            for k in (2, 4):
                x, y, _ = pts[k]
                P.feather(f, (x, y), (x + 7 * (-1) ** (k + j), y - 5), 4, list(leaf[1:]), leaf[0])


def dome(f, x, y, rx, ry, c, i, k=1.0):
    """Khiên cong phía trước."""
    for j in range(2):
        P.crescent(f, x, y, rx * k * (1 - 0.18 * j), 120 + 6 * j, 240 - 6 * j, 5 - 2 * j, [c[0], c[1], c[2]], squash=ry / rx, taper=0.6)
    for j in range(4):
        a = math.radians(135 + 30 * j + 8 * math.sin(i))
        P.star(f, x + math.cos(a) * rx * k, y + math.sin(a) * ry * k, 5, (c[2], c[3]))


def web(f, x, y, r, c, i, n=7, rings_n=3, squash=1.0):
    for j in range(n):
        a = 2 * math.pi * j / n + 0.2
        P.web_line(f, [(x, y), (clampx(f, x + math.cos(a) * r), y + math.sin(a) * r * squash)], c[2], 0.8)
    for k in range(1, rings_n + 1):
        q = [(clampx(f, x + math.cos(2 * math.pi * j / n + 0.2) * r * k / rings_n), y + math.sin(2 * math.pi * j / n + 0.2) * r * squash * k / rings_n) for j in range(n + 1)]
        P.web_line(f, q, c[1 + k % 2], 0.7, sag=0.12)


def glow(f, c, reach, i):
    """Hào quang cháy quanh dáng."""
    P.aura(f, list(c), reach, i * 0.7)


def scales(f, lut, lo, hi):
    """Đổi sắc các điểm sáng trong dải cao lo..hi (để thân 'nóng' lên)."""
    f.lutall(lut, (f.Y > lo) & (f.Y < hi))


def aurora(f, y0, y1, c, i):
    """Rèm cực quang: hai dải lụa sáng lượn, sọc dọc mờ dần xuống đáy."""
    x = f.X
    for j in range(2):
        top = y0 + 16 * j + 7 * np.sin(x * 0.045 + i * 0.8 + j * 2.4)
        L = (y1 - y0) * (0.72 + 0.14 * np.sin(x * 0.06 - i * 0.7 + j * 1.7)) - 10 * j
        t = (f.Y - top) / np.maximum(L, 4)
        ray = 0.10 * np.sin(x * 0.42 + j * 3 + i * 0.5) + 0.05 * np.sin(x * 0.19 - i)
        v = t + ray
        sh = np.sin(x * 0.12 + i * 0.6 + j * 2)
        on = (x > 4) & (x < f.cell - 4) & (t >= 0) & (v < 1) & (L > 10)
        on &= ~((v > 0.45 + 0.2 * sh) & ((x.astype(int) + f.Y.astype(int)) % 2 == 0)) & ~((v > 0.78) & (x.astype(int) % 2 == 0))
        f.paint(on, np.where(v < 0.10, c[3], np.where(v < 0.30, c[2], np.where(v < 0.66, c[1], c[0]))))
