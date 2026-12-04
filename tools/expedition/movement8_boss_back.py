"""Hướng lên và chéo lên của bảy trùm: mỗi trùm có hàm up (lưng thẳng, đối xứng) và ul (xoay hẳn, lộ sườn và vai).

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py sylvan_warden
"""

from __future__ import annotations

import numpy as np
from PIL import Image

from movement8_beast import flip, ground, ramp, solid
from movement8_core import BUNDLE, BY, CX, K, WH, WW, dilate, erode, grid, label, over, sample, to_work

XX, YY = grid()
PX, PY = (XX - CX) / K, (BY - YY) / K                 # toạ độ theo pixel game: x tính từ trục, y tính từ đất lên


# ------------------------------------------------------------------ vẽ theo pixel game


def ell(x, y, rx, ry):
    return ((PX - x) / rx) ** 2 + ((PY - y) / ry) ** 2 <= 1


def pgon(pts, gx=None, gy=None):
    gx, gy = (PX if gx is None else gx), (PY if gy is None else gy)
    inside = np.zeros(gx.shape, bool)
    j = len(pts) - 1
    for i in range(len(pts)):
        (xi, yi), (xj, yj) = pts[i], pts[j]
        inside ^= ((yi > gy) != (yj > gy)) & (gx < (xj - xi) * (gy - yi) / (yj - yi + 1e-9) + xi)
        j = i
    return inside


def drape(prof, dx=0.0, l=1.0, r=1.0, lean=0.0, ragged=0.0):
    """Tấm phủ (áo choàng, tóc, váy): prof = [(y, nửa bề rộng)] từ trên xuống. lean = gấu đưa sang phải."""
    ys = [a for a, _ in prof][::-1]
    hw = np.interp(PY, ys, [b for _, b in prof][::-1])
    top, low = prof[0][0], prof[-1][0]
    v = np.clip((top - PY) / (top - low), 0, 1.3)
    cx = dx + lean * v**1.6
    u = (PX - cx) / np.where(PX < cx, hw * l, hw * r)
    edge = low + ragged * (0.6 * np.sin(u * 9.0 + 0.7) + 0.4 * np.sin(u * 21.0))
    return (np.abs(u) <= 1) & (PY <= top) & (PY >= edge), u, v


def tone(p, mask, cols, t, rim=0.5, rim_w=2):
    """Tô mảng `mask` theo dải màu, t = 0..1 (tối..sáng); viền ngoài tối."""
    cols = np.array(cols, float) / 255
    i = np.clip(t * len(cols), 0, len(cols) - 1).astype(int)
    out = np.zeros_like(p)
    out[..., :3] = cols[i]
    if rim:
        out[mask & ~erode(mask, rim_w), :3] = cols[0] * rim
    out[..., 3] = 1
    return over(out * mask[..., None], p)


def folds(u, v, n=4.0, phase=0.0):
    """nếp vải: toả từ vai xuống, sáng bên trái"""
    a = np.sin(u * n * 2.2 + phase + 1.1 * np.sin(v * 3.0))
    b = np.sin(u * n * 5.1 + 2.0 + v * 2.0)
    return 0.50 + (0.24 * a + 0.10 * b) * np.clip(0.35 + v, 0, 1) - 0.20 * u - 0.10 * v


def strands(u, v, n=5.0):
    return 0.62 + 0.20 * np.sin(u * n * 2.6 + 2.2 * np.sin(v * 4.2 + u)) + 0.12 * np.sin(u * n * 7.0 + v * 7) - 0.20 * u - 0.14 * v


def scales(a, s, size=2.3):
    """vảy rắn theo toạ độ dọc thân a và ngang thân s (pixel game)"""
    row = np.floor(a / size)
    q = s / size + 0.5 * (row % 2)
    fa, fs = a / size - row, q - np.floor(q)
    d = np.hypot(fs - 0.5, (fa - 0.35) * 1.05)
    return 0.30 - 0.62 * np.clip(d - 0.18, 0, 0.6)


def symm(p, cx, left=False):
    """Lấy một nửa (mặc định nửa phải) rồi soi gương qua x = cx (pixel game), đưa trục về giữa."""
    c = CX + cx * K
    x = c + (np.abs(XX - CX) if not left else -np.abs(XX - CX))
    return sample(p, x, YY)


def move(p, dx=0.0, dy=0.0, sx=1.0, sy=1.0, ox=0.0, oy=0.0):
    """Dời (pixel game, dy lên trên) và phóng quanh điểm (ox, oy)."""
    return sample(p, CX + (ox + (PX - ox - dx) / sx) * K, BY - (oy + (PY - oy - dy) / sy) * K)


def keep(p, mask):
    return p * mask[..., None]


def cut(p, mask):
    return p * (~mask)[..., None]


# ------------------------------------------------------------------ Sylvan Warden: ghép từ khung quay lưng thật của sprite trận

BARK = [(41, 24, 16), (90, 57, 41), (139, 98, 74), (164, 123, 98), (189, 148, 115)]
ROOT = [(139, 98, 74), (205, 172, 139), (246, 222, 189)]
GY, GX = np.mgrid[0:256, 0:256].astype(float)


def frame(uid, r, c):
    im = Image.open(BUNDLE / "units" / "bosses" / f"{uid}-battle.png").convert("RGBA").crop((c * 256, r * 256, c * 256 + 256, r * 256 + 256))
    a = np.array(im).astype(float) / 255
    a[..., 3] = a[..., 3] > 0.5
    a[a[..., 3] == 0] = 0
    h = a[..., 0] - a[..., 1]                          # mẩu nền tím sót trên gạc
    a[(h > 0.12) & (a[..., 2] > a[..., 1] + 0.08)] = 0
    return a


def put(dst, src, dx=0, dy=0, under=False):
    s = np.roll(src, (dy, dx), (0, 1))
    return over(dst, s) if under else over(s, dst)


def seg(x0, y0, x1, y1):
    """khoảng cách tới đoạn thẳng (toạ độ tranh 256)"""
    dx, dy = x1 - x0, y1 - y0
    t = np.clip(((GX - x0) * dx + (GY - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
    return np.hypot(GX - x0 - t * dx, GY - y0 - t * dy)


def stroke(a, pts, w, color, inside):
    d = np.full((256, 256), 1e9)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        d = np.minimum(d, seg(x0, y0, x1, y1))
    m = (d <= w) & inside
    a[m, :3] = np.array(color, float) / 255
    a[m, 3] = 1
    return a


def bark_detail(a, zone, cx, lean=0.0):
    """Vân gỗ, rễ sáng chạy dọc sống lưng và mảng rêu trên vai — cùng bảng màu với mặt trước."""
    inside = zone & (a[..., 3] > 0)
    lum = a[..., :3] @ np.array([0.3, 0.59, 0.11])
    rng = np.sin(GX * 0.37 + 2.1 * np.sin(GY * 0.11)) + 0.7 * np.sin(GX * 0.83 + GY * 0.05 + 1.7 * np.sin(GY * 0.19))
    crack = inside & (rng > 1.38) & (lum < 0.62)
    a[crack, :3] = np.array(BARK[0], float) / 255
    edge = inside & np.roll(crack, 2, 1) & ~crack
    a[edge, :3] = np.array(BARK[2], float) / 255
    ridge = inside & (rng < -1.25) & (lum < 0.5)
    a[ridge, :3] = np.array(BARK[2], float) / 255
    # rễ sống lưng
    spine = [(cx + lean * 0.2, 66), (cx - 2 + lean * 0.4, 82), (cx + 2 + lean * 0.7, 98), (cx - 1 + lean, 114), (cx + lean, 128)]
    branches = [[spine[1], (cx - 14 + lean * 0.4, 76), (cx - 24 + lean * 0.4, 80)], [spine[1], (cx + 13 + lean * 0.5, 74), (cx + 23, 79)],
                [spine[2], (cx - 12 + lean * 0.7, 104), (cx - 20 + lean, 116)], [spine[2], (cx + 11 + lean * 0.8, 105), (cx + 18 + lean, 117)]]
    for pts in [spine] + branches:
        stroke(a, [(x + 2, y + 1) for x, y in pts], 3.4, BARK[0], inside)
    for pts in branches:
        stroke(a, pts, 1.7, ROOT[1], inside)
    stroke(a, spine, 2.2, ROOT[2], inside)
    return a


def moss(a, blobs):
    """rêu: cụm lá lấm tấm, mép lởm chởm rủ xuống"""
    for x, y, rx, ry in blobs:
        drip = 5 * np.sin(GX * 0.55 + x) + 3 * np.sin(GX * 1.15)
        m = (((GX - x) / rx) ** 2 + ((GY - y - drip * (GY > y)) / ry) ** 2 <= 1) & (a[..., 3] > 0)
        n = np.sin(GX * 0.9 + 1.3 * np.sin(GY * 0.7)) + np.sin(GY * 1.05 + GX * 0.35)
        t = 1.6 + 0.9 * n - 1.1 * (GY - y) / ry
        cols = np.array(BARK, float) / 255
        a[m, :3] = cols[np.clip(np.round(t), 0, 4).astype(int)][m]
        low = m & ~np.roll(m, -3, 0)
        a[low, :3] = cols[0]
    return a


def sylvan_parts():
    A, D, E = frame("sylvan_warden", 0, 0), frame("sylvan_warden", 2, 2), frame("sylvan_warden", 2, 5)
    G = lambda pts: pgon(pts, GX, GY)
    arm = keep(A, G([(166, 92), (204, 88), (226, 108), (228, 165), (222, 200), (186, 201), (176, 190), (178, 160), (180, 130), (163, 112)]))
    pad = keep(A, G([(146, 70), (152, 54), (166, 47), (186, 52), (198, 68), (202, 84), (190, 94), (160, 94), (148, 88)]))
    ant = keep(A, G([(118, 50), (122, 38), (126, 10), (142, 0), (178, 0), (178, 32), (150, 36), (136, 48), (128, 52)]))
    return A, D, E, arm, pad, ant


def sylvan(view):
    A, D, E, arm, pad, ant = sylvan_parts()
    mir = lambda a, c=128: np.roll(a[:, ::-1], int(2 * c - 255), 1)
    G = lambda pts: pgon(pts, GX, GY)
    if view == "up":
        half = np.roll(E, 6, 1)                        # sống lưng của khung quay lưng về x = 128
        body = keep(half, (GX >= 128) & (GX <= 172) & (GY >= 34) & (GY <= 162) & ~((GX > 164) & (GY < 62)))
        leg = np.roll(D, -4, 1)
        leg = keep(leg, (GX >= 128) & (GY >= 140))
        out = over(body, leg)
        out = over(out, mir(out))
        zone = (GX > 84) & (GX < 172) & (GY > 58) & (GY < 130)
        out = bark_detail(out, zone, 128)
        out = moss(out, [(100, 60, 13, 8), (156, 60, 13, 8)])
        out = put(put(out, pad, 4, -4), mir(np.roll(pad, (-4, 4), (0, 1))))
        out = put(put(out, arm, 2, -2, under=True), mir(np.roll(arm, (-2, 2), (0, 1))), under=True)
        out = moss(out, [(172, 46, 17, 5), (84, 46, 17, 5)])
        hx, hy = 128, 44
    else:
        body = cut(D, G([(20, 50), (70, 50), (84, 88), (82, 96), (100, 106), (112, 116), (104, 140), (60, 142), (20, 120)]) | ((GX > 178) & (GY < 110)) | ((GX > 166) & (GY > 60) & (GY < 110)))
        near = np.roll(arm[:, ::-1], (-2, 24), (0, 1))
        far = np.roll(arm, (-18, -14), (0, 1))
        dim = far.copy()
        dim[..., :3] *= 0.78
        out = over(body, dim)
        fp = np.roll(pad, (-12, -8), (0, 1)).copy()
        fp[..., :3] *= 0.86
        out = over(out, over(fp, dim))
        zone = G([(128, 62), (160, 56), (168, 100), (160, 128), (112, 128), (126, 100)])
        out = bark_detail(out, zone, 138, 6)
        out = moss(out, [(152, 48, 20, 9), (136, 66, 9, 6)])
        shoulder = keep(D, G([(80, 92), (88, 76), (104, 68), (122, 72), (132, 90), (126, 108), (112, 116), (92, 108)]))
        out = over(near, out)
        out = over(shoulder, out)
        out = over(np.roll(pad[:, ::-1], (10, 22), (0, 1)), out)
        out = moss(out, [(100, 60, 16, 5)])
        hx, hy = 106, 56
    if view == "up":                                   # sọ nhìn từ sau, gốc gạc hai bên
        head = ((GX - hx) / 17) ** 2 + ((GY - hy) / 19) ** 2 <= 1
        t = 4.4 - 3.0 * np.hypot((GX - hx + 5) / 20, (GY - hy + 8) / 24) + 0.5 * np.sin(GX * 0.6 + 1.5 * np.sin(GY * 0.3))
        col = (np.array(BARK, float) / 255)[np.clip(np.round(t), 0, 4).astype(int)]
        ant[:4] = 0                                    # nhích lên 4 px, không để cuộn vòng xuống đáy
        out = put(put(out, ant, 6, -4), mir(np.roll(ant, (-4, 6), (0, 1))))
        out[head, :3] = col[head]
        out[head, 3] = 1
        rim = head & ~erode(head, 2)
        out[rim, :3] = np.array(BARK[0], float) / 255
        for x in (-6, 0, 6):
            stroke(out, [(hx + x, hy - 10), (hx + x * 1.3, hy + 2), (hx + x * 0.9, hy + 14)], 1.2, BARK[0], head)
        out = moss(out, [(114, 66, 9, 4), (142, 66, 9, 4)])   # gáy lấm rêu
    else:                                              # che mắt, chỉ còn gò má nhìn từ sau
        eye = ((GX - 105) / 6) ** 2 + ((GY - 64) / 5) ** 2 <= 1
        out[eye & (out[..., 3] > 0), :3] = np.array(BARK[1], float) / 255
    return out


def sylvan_view(b, view):
    img = sylvan(view)
    ys, xs = np.nonzero(img[..., 3] > 0)
    lab, n = label(img[..., 3] > 0)
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 10**9
    img = img.copy()
    img[(area < 30)[lab]] = 0
    s = b.s
    ax = 128.0 if view == "up" else 124.0
    return to_work(img[: ys.max() + 1], s, s, ax)


# ------------------------------------------------------------------ Leviathan: cổ dựng từ ống vảy, gáy + vây lưng + sừng nhìn từ sau

SEA = [(32, 24, 41), (41, 49, 82), (58, 78, 122), (82, 106, 148), (106, 139, 172), (148, 172, 205), (222, 222, 222)]
CORAL = [(132, 34, 68), (172, 52, 84), (213, 98, 98), (226, 150, 120)]


def tube(p, pts, rad, n=90):
    """Thân rắn: ống theo đường tâm, sáng trên-trái, phủ vảy."""
    pts = np.array(pts, float)
    t = np.linspace(0, len(pts) - 1, n)
    i = np.minimum(t.astype(int), len(pts) - 2)
    f = t - i
    P0, P1, P2, P3 = pts[np.maximum(i - 1, 0)], pts[i], pts[i + 1], pts[np.minimum(i + 2, len(pts) - 1)]
    f = f[:, None]
    C = 0.5 * (2 * P1 + (P2 - P0) * f + (2 * P0 - 5 * P1 + 4 * P2 - P3) * f**2 + (3 * P1 - P0 - 3 * P2 + P3) * f**3)
    R = np.interp(t, range(len(rad)), rad)
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(C, axis=0).T))])
    d = np.hypot(PX[..., None] - C[:, 0], PY[..., None] - C[:, 1]) / R
    k = d.argmin(-1)
    near = np.take_along_axis(d, k[..., None], -1)[..., 0]
    T = np.gradient(C, axis=0)
    T /= np.hypot(T[:, 0], T[:, 1])[:, None] + 1e-9
    off = (PX - C[k, 0]) * T[k, 1] - (PY - C[k, 1]) * T[k, 0]      # + = bên phải hướng đi
    u = off / R[k]
    mask = near <= 1
    ang = np.arcsin(np.clip(u, -1, 1)) * R[k]
    light = 0.60 - 0.42 * np.abs(u + 0.30) - 0.06 * u
    p = tone(p, mask, SEA, light + scales(L[k], ang), 0.8)
    return p, mask, u, L[k], C, R


def ridge(p, C, R, i0, i1, step, size, side=0.0):
    """gai sống lưng: chuỗi tam giác có viền san hô"""
    for i in range(i0, i1, step):
        x, y = C[i]
        dx, dy = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]
        n = np.hypot(dx, dy) + 1e-9
        dx, dy = dx / n, dy / n
        x += side * R[i] * dy
        y -= side * R[i] * dx
        w = size * 0.55
        tri = pgon([(x - dy * w, y + dx * w), (x + dy * w, y - dx * w), (x + dx * size * 1.5 + side * dy * size, y + dy * size * 1.5 - side * dx * size)])
        p = tone(p, tri, [SEA[2], SEA[4], SEA[5], SEA[6]], 0.75 - 0.10 * (PX - x), 1.0, 1)
        p = tone(p, pgon([(x + dy * w, y - dx * w), (x + dy * w * 0.2, y - dx * w * 0.2), (x + dx * size * 1.5 + side * dy * size, y + dy * size * 1.5 - side * dx * size)]), CORAL, np.full_like(PX, 0.45), 0)
    return p


def branch(p, root, ang, length, w, seed=0):
    """sừng san hô: thân cong + ba nhánh"""
    a = np.radians(ang)
    segs = []
    x, y = root
    for k in range(6):
        l = length / 6
        nx, ny = x + np.cos(a) * l, y + np.sin(a) * l
        segs.append((x, y, nx, ny, w * (1 - k / 7)))
        if k in (1, 3, 4):
            s = 1 if (k + seed) % 2 else -1
            b = a + s * 0.75
            m = length * (0.34 if k < 4 else 0.24)
            segs.append((nx, ny, nx + np.cos(b) * m, ny + np.sin(b) * m, w * 0.62 * (1 - k / 8)))
        x, y = nx, ny
        a += 0.10 * (1 if np.cos(np.radians(ang)) < 0 else -1) * (1 if seed % 2 else -0.4)
    for x0, y0, x1, y1, ww in segs:
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((PX - x0) * dx + (PY - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        d = np.hypot(PX - x0 - t * dx, PY - y0 - t * dy)
        rr = ww * (1 - 0.35 * t)
        p = tone(p, d <= rr, CORAL, 0.62 - 0.35 * (PX - x0 - t * dx) / rr + 0.10 * t, 0.9, 1)
    return p


def leviathan(b, A, recolor, view):
    base = recolor(A)
    tail = (PX > 13) & (PY < 47)
    coil = keep(base, tail | ell(-20, 9, 13, 11) | ell(13, 14, 21, 14.5) | ell(-2, 6, 18, 9))
    fin = keep(A, pgon([(-7, 57), (-4, 62), (4, 73), (9, 70), (19, 70), (21, 52), (16, 51), (13, 55), (6, 57)]))
    c = fin[..., :3] / np.maximum(fin[..., 3:4], 1e-6)
    fin = cut(fin, (PY < 57) & (c[..., 2] < 0.60) & (c[..., 0] < 0.45) & (PX < 12))
    if view == "up":
        p = np.zeros_like(A)
        # vây xoè hai bên gáy, nằm sau đầu
        wing = move(fin, 2, -14, 1.0, 1.0)
        p = over(wing, p)
        p = over(flip(wing), p)
        p = over(p, np.zeros_like(p))
        body = flip(coil)
        p = over(p, body)
        p, m, u, L, C, R = tube(p, [(1, 13), (-3, 20), (-2, 30), (1, 42), (0, 54)], [10.2, 9.8, 8.6, 7.6, 6.8])
        p = ridge(p, C, R, 14, 80, 8, 4.2)
        p, *_ = tube(p, [(-24, 10), (-14, 7.2), (0, 6.6), (14, 7.6), (23, 12)], [4.4, 5.6, 6.0, 5.8, 4.6])
        p, cm, cu, cl, *_ = tube(p, [(25, 4.8), (14, 3.8), (2, 3.6), (-10, 3.8)], [3.2, 3.6, 3.6, 1.2])
        p = tone(p, cm & (cu > 0.45) & (np.sin(cl * 1.15) > 0.1), CORAL, 0.55 - 0.02 * PX, 0)
        p = branch(p, (-4.0, 60), 122, 17, 2.5, 1)
        p = branch(p, (-6.0, 57), 152, 15, 2.2, 0)
        p = branch(p, (4.0, 60), 58, 17, 2.5, 0)
        p = branch(p, (6.0, 57), 28, 15, 2.2, 1)
        skull = ell(0, 56, 7.6, 7.0) | pgon([(-7, 57), (7, 57), (5, 47), (-5, 47)])
        p = tone(p, skull, SEA, 0.62 - 0.055 * np.hypot(PX + 2.5, PY - 59) + scales(PY + 2, PX, 2.1), 0.8)
        for x in (-4.6, 4.6):                           # vành sau sọ
            p = tone(p, pgon([(x - 1.8, 58), (x + 1.8, 58), (x * 1.5, 50)]), [SEA[1], SEA[3], SEA[5]], 0.7 - 0.10 * (PX - x), 0.9, 1)
        p = ridge(p, np.array([(0, 48.0), (0, 51.0), (0, 54.0), (0, 57.0), (0, 60.0), (0, 63.0)]), np.ones(6), 0, 6, 2, 3.2)
    else:
        p = coil.copy()
        far = move(fin, -8, -17, 0.8, 0.8)
        p, m, u, L, C, R = tube(p, [(5, 13), (9, 21), (10, 32), (4, 44), (-4, 53)], [10.6, 9.6, 8.2, 7.2, 6.4])
        near = move(fin, 11, -12, 1.0, 1.0)
        p = over(p, near)
        p = branch(p, (-9, 61), 106, 14, 2.0, 0)       # sừng phía xa
        p = ridge(p, C, R, 14, 78, 7, 4.2, 0.55)
        p, *_ = tube(p, [(-22, 10), (-11, 7.2), (3, 6.6), (17, 7.8), (25, 12)], [4.2, 5.4, 6.0, 5.8, 4.6])
        p, cm, cu, cl, *_ = tube(p, [(-23, 4.6), (-12, 3.8), (0, 3.6), (14, 3.8)], [3.0, 3.6, 3.6, 1.2])
        p = tone(p, cm & (cu < -0.45) & (np.sin(cl * 1.15) > 0.1), CORAL, 0.55 - 0.02 * PX, 0)
        snout = pgon([(-9, 60.5), (-9, 50.5), (-13.5, 52), (-16, 55.5), (-14, 59.5)])
        p = tone(p, snout, SEA, np.minimum(0.50 - 0.03 * np.abs(PX + 11) - 0.05 * (59 - PY) + scales(PX, PY, 2.2), 0.6), 0.8)
        skull = ell(-6.5, 55.8, 7.2, 6.8)
        p = tone(p, skull, SEA, 0.62 - 0.055 * np.hypot(PX + 8, PY - 58) + scales(PX + PY, PX - PY, 2.4), 0.8)
        p = tone(p, pgon([(-9, 53), (-3, 52), (1, 45.5), (-6, 47)]), [SEA[1], SEA[3], SEA[5]], 0.75 - 0.06 * (PX + 8), 0.9, 1)   # vây má
        p = branch(p, (-5.0, 61), 68, 17, 2.6, 0)
        p = branch(p, (-2.5, 59), 36, 16, 2.3, 1)
    return p


# ------------------------------------------------------------------ năm trùm còn lại: áo choàng / tóc / bụng nhện phủ lên thân

HAIR = [(74, 66, 92), (124, 114, 146), (176, 168, 196), (216, 210, 230), (244, 240, 250)]
PURPLE = [(38, 22, 62), (62, 36, 96), (86, 52, 128), (112, 72, 154)]
GOLD = [(96, 56, 24), (152, 98, 38), (206, 148, 62), (240, 196, 104)]
PLUM = [(34, 24, 44), (56, 40, 70), (80, 58, 96), (104, 78, 120)]
STEEL = [(38, 40, 66), (70, 74, 108), (112, 118, 156), (168, 174, 206)]
NAVY = [(26, 30, 62), (42, 52, 100), (62, 78, 140), (88, 108, 172)]
IRON = [(20, 19, 30), (34, 34, 48), (56, 56, 70), (88, 88, 100)]
COAL = [(14, 14, 24), (22, 22, 34), (34, 34, 48), (56, 56, 70)]
HORN = [(120, 84, 72), (188, 148, 124), (234, 204, 172)]
SKIN = [(132, 70, 92), (196, 124, 130), (240, 182, 172)]
SILK = [(34, 14, 48), (66, 26, 92), (104, 42, 138), (150, 74, 182), (206, 132, 214)]


def line_band(u, v, at, w):
    return np.abs(v - at) < w


def boreal(b, A, left, view):
    up = view == "up"
    if up:
        p = symm(cut(A, (PY > 57) & (np.abs(PX - 3) < 9)), 5)
        spear = keep(A, pgon([(-34, 4), (-34, 12), (-12, 30), (-8, 26)]))
        p = over(p, move(spear, -3, 0))
        kw, hx = dict(dx=0.0, l=1.0, r=1.0, lean=0.0), 0.0
    else:
        hx = -3.0                                      # mặt trước chỉ còn một vệt bên trái mũ
        p, kw = cut(left, (PY > 55) & (PX > hx - 4.2) & (PX < 6)), dict(dx=3.6, l=0.76, r=0.94, lean=4.0)
    m, u, v = drape([(57, 8), (52, 11), (44, 13), (30, 15), (16, 18), (8, 19.5)], ragged=2.2, **kw)
    p = tone(p, m, NAVY, folds(u, v, 4.4))
    p = tone(p, m & (np.abs(np.abs(u) - 0.90) < 0.05), STEEL, 0.75 - 0.3 * u, 0)
    # bông tuyết thêu giữa lưng
    ex, ey = kw["dx"] + (0 if up else 1.0), 36.0
    flake = np.zeros_like(m)
    for k in range(3):
        a = np.radians(90 + 60 * k)
        d = np.abs((PX - ex) * np.sin(a) - (PY - ey) * np.cos(a) * 1.0)
        al = np.abs((PX - ex) * np.cos(a) + (PY - ey) * np.sin(a))
        flake |= (d < 0.75) & (al < 6.2)
        for s in (-1, 1):
            q = np.radians(60 * k + 90 + s * 45)
            for side in (-1, 1):
                ox, oy = ex + side * 3.4 * np.cos(a), ey + side * 3.4 * np.sin(a)
                al2 = side * ((PX - ox) * np.cos(q) + (PY - oy) * np.sin(q))
                d2 = np.abs((PX - ox) * np.sin(q) - (PY - oy) * np.cos(q))
                flake |= (d2 < 0.55) & (al2 > 0) & (al2 < 2.4)
    p = tone(p, flake & m, [STEEL[2], STEEL[3], (214, 220, 240)], 0.7 - 0.2 * u, 0)
    # vành giáp cổ: ba lớp bản thép
    for k, (y, hw) in enumerate(((52.5, 11.5), (55.0, 10.0), (57.5, 7.8))):
        mm = ell(kw["dx"] * 0.8 - (0 if up else 0.5 * k), y, hw * (1 if up else 0.9), 3.4)
        p = tone(p, mm, STEEL, 0.78 - 0.045 * np.abs(PX - hx + 4) - 0.10 * (y - PY))
    helm = ell(hx, 61.5, 6.0 if up else 5.6, 6.4) | pgon([(hx - 6, 61), (hx + 6, 61), (hx + 5, 55), (hx - 5, 55)])
    if not up:
        helm &= PX > hx - 4.2
    p = tone(p, helm, STEEL, 0.86 - 0.085 * np.abs(PX - hx + 1.6) - 0.02 * (64 - PY))
    crest = (np.abs(PX - hx - (0 if up else 1.6) * np.clip((64 - PY) / 6, -1, 1)) < 1.0) & (PY > 56) & (PY < 69)
    p = tone(p, crest, STEEL, 0.95 - 0.02 * (68 - PY), 0.9, 1)
    for y in (57.5, 61.0):
        p = tone(p, helm & (np.abs(PY - y + 0.02 * (PX - hx) ** 2) < 0.5), [STEEL[0], STEEL[1]], np.full_like(PX, 0.3), 0)
    for sx in (-4.4, 4.4):
        p = tone(p, pgon([(hx + sx - 1, 65), (hx + sx + 1, 65), (hx + sx * 1.25, 69.5)]), STEEL, np.full_like(PX, 0.8), 0.9, 1)
    return p


def khepri(b, A, left, view):
    up = view == "up"
    if up:
        p = symm(cut(A, (PY > 56) & (PX > -8) & (PX < 12)), 2)
        p = over(p, move(keep(A, (PX < -12) | ((PY > 52) & (PX < -9))), -2.5, 0))
        kw, hx = dict(dx=0.0, l=1.0, r=1.0, lean=0.0), 0.0
    else:
        hx = -0.6
        p, kw = cut(left, (PY > 55) & (PX > hx - 4.6) & (PX < 12)), dict(dx=3.4, l=0.74, r=0.94, lean=5.0)
    m, u, v = drape([(57, 8), (52, 11.5), (44, 13.5), (30, 16), (18, 20), (10, 22)], ragged=1.4, **kw)
    p = tone(p, m, PURPLE, folds(u, v, 4.2) + 0.05)
    p = tone(p, m & (np.abs(np.abs(u) - 0.91) < 0.06), GOLD, 0.72 - 0.3 * u, 0)
    hem = m & (PY < 15.4 + 1.2 * np.sin(u * 9)) & (PY > 12.2 + 1.2 * np.sin(u * 9))
    p = tone(p, hem, GOLD, 0.70 - 0.25 * u - 0.5 * (np.sin(u * 46) > 0.4), 0)
    # bọ hung có cánh thêu giữa lưng
    ex, ey = kw["dx"] + (0 if up else 1.6), 36.0
    sq = 1.0 if up else 0.8
    ax, dy = np.abs(PX - ex) / sq, PY - ey
    low, high = 0.016 * ax**2 - 1.8 + 0.10 * ax, 0.030 * ax**2 + 2.6
    wing = m & (ax < 10.5) & (dy > low) & (dy < high)
    p = tone(p, wing, GOLD, 0.92 - 0.50 * (np.sin(ax * 2.6) > 0.35) - 0.03 * ax, 0.9, 1)
    p = tone(p, ell(ex, ey - 0.6, 2.8 * sq, 4.0), [(28, 60, 70), (44, 104, 108), (84, 160, 150), (170, 226, 200)], 0.88 - 0.16 * np.hypot(PX - ex + 1, dy - 1.0), 1.0, 2)
    p = tone(p, ell(ex, ey + 6.2, 2.0 * sq, 2.0), [(150, 60, 30), (228, 120, 50), (250, 196, 110)], 0.85 - 0.2 * (PX - ex + 0.5), 1.0, 1)
    # cổ áo rộng nhiều vòng
    for k, (hw, y, cols) in enumerate(((12.6, 52.5, GOLD), (10.8, 53.8, PURPLE), (9.0, 55.0, GOLD), (7.2, 56.2, PURPLE))):
        p = tone(p, ell(kw["dx"] * 0.85, y, hw * (1 if up else 0.84), 4.6), cols, 0.72 - 0.035 * (PX + 4) - 0.35 * (np.sin(PX * 2.7 + k) > 0.6) * (k % 2 == 0))
    # khăn nemes: vòm sọc, tụ thành đuôi sau lưng
    head = ell(hx, 63.5, 6.4, 7.0) | pgon([(hx - 6.2, 65), (hx + 6.2, 65), (hx + 8.2, 55), (hx - (8.2 if up else 4.6), 55)])
    if not up:
        head &= PX > hx - 4.6
    arc = PY + 0.045 * (PX - hx) ** 2
    p = tone(p, head, GOLD, np.where(np.sin(arc * 2.1) > -0.1, 0.80 - 0.05 * np.abs(PX - hx + 2), 0.0))
    p = tone(p, head & (np.sin(arc * 2.1) <= -0.1) & erode(head, 2), PURPLE, 0.55 - 0.05 * (PX - hx), 0)
    tx = hx + (0 if up else 2.2)
    p = tone(p, pgon([(tx - 2.6, 57), (tx + 2.6, 57), (tx + 1.6, 46.5), (tx - 1.6, 46.5)]), GOLD, np.where(np.sin(PY * 2.3) > 0, 0.8, 0.35), 0.9, 1)
    return p


def vulcan(b, A, left, view):
    up = view == "up"
    if up:
        p = symm(cut(A, (PY > 60.5) & (PX > -7) & (PX < 14)), 6)
        p = over(p, move(keep(A, pgon([(-42, 6), (-42, 32), (-20, 32), (-12, 34), (-12, 26), (-20, 6)])), -2, 0))
        kw, hx = dict(dx=0.0, l=1.0, r=1.0, lean=0.0), 0.0
    else:
        hx = -2.6
        p, kw = cut(left, (PY > 64.5) | ((PY > 58) & (PX > hx - 4.0) & (PX < 6))), dict(dx=3.4, l=0.76, r=0.96, lean=4.0)
    m, u, v = drape([(61, 8), (56, 11), (46, 14.5), (30, 17.5), (16, 20), (9, 21)], ragged=1.8, **kw)
    p = tone(p, m, COAL, folds(u, v, 4.6) + 0.10)
    p = tone(p, m & (np.abs(np.abs(u) - 0.92) < 0.045), IRON, 0.85 - 0.25 * u, 0)
    # dây xích chéo vai + đe búa thêu sau lưng
    ex, ey = kw["dx"] + (0 if up else 1.4), 40.0
    sq = 1.0 if up else 0.82
    anvil = pgon([(ex - 7 * sq, ey + 4), (ex + 6 * sq, ey + 4), (ex + 6 * sq, ey + 1.5), (ex + 2.4 * sq, ey + 0.2), (ex + 2.4 * sq, ey - 2.5), (ex + 4.6 * sq, ey - 5), (ex - 4.6 * sq, ey - 5), (ex - 2.4 * sq, ey - 2.5), (ex - 2.4 * sq, ey), (ex - 5 * sq, ey + 1)])
    p = tone(p, anvil & m, [(58, 46, 48), (104, 78, 72), (150, 112, 98)], 0.75 - 0.04 * (PX - ex) - 0.05 * (ey - PY), 0.9, 1)
    # bản vai và cổ giáp
    for y, hw in ((56.0, 12.0), (58.6, 9.6)):
        p = tone(p, ell(kw["dx"] * 0.8 - (0 if up else (y - 56) * 0.5), y, hw * (1 if up else 0.9), 3.6), IRON, 0.92 - 0.05 * np.abs(PX - hx + 4) - 0.10 * (y - PY))
    for sx in (-6.5, -2.2, 2.2, 6.5):
        p = tone(p, ell(kw["dx"] * 0.8 + sx * (1 if up else 0.86), 55.2 + 0.02 * sx * sx, 0.8, 0.8), HORN, np.full_like(PX, 0.5), 0)
    # sừng rồi mũ
    for s in (-1, 1):
        w = 1.0 if up else (0.7 if s < 0 else 1.0)
        hpts = [(hx + s * 4.6, 66), (hx + s * 5.2, 69), (hx + s * 8.6 * w, 70.5), (hx + s * 10.0 * w, 75.5), (hx + s * 7.4 * w, 72.8), (hx + s * 4.0, 71.2)]
        p = tone(p, pgon(hpts), HORN, 0.45 + 0.10 * (PY - 70) - 0.05 * s * (PX - hx - s * 7), 0.75, 1)
    helm = ell(hx, 66, 5.8, 6.2) | pgon([(hx - 5.8, 66), (hx + 5.8, 66), (hx + 6.6, 59), (hx - (6.6 if up else 4.0), 59)])
    if not up:
        helm &= PX > hx - 4.0
    p = tone(p, helm, IRON + [(128, 126, 134)], 0.86 - 0.085 * np.abs(PX - hx + 1.8) - 0.03 * (70 - PY))
    p = tone(p, helm & (np.abs(PX - hx - (0 if up else 1.2)) < 0.7), IRON + [(128, 126, 134)], np.full_like(PX, 0.95), 0)
    p = tone(p, helm & (np.abs(PY - 63.4 + 0.02 * (PX - hx) ** 2) < 0.6), IRON, np.full_like(PX, 0.1), 0)
    return p


def seraphina(b, A, left, view):
    up = view == "up"
    halo = keep(A, PY > 66.6)
    if up:
        p = symm(cut(A, (PY > 47) & (PX < 11) & (PX > -8)), 3)
        p = cut(p, PY > 66.6)
        p = over(p, move(keep(A, pgon([(-34, 2), (-34, 18), (-10, 34), (-6, 30), (-20, 4)])), -3, 0))
        p = over(move(halo, -3.5, 0), p)
        kw, hx, hl = dict(dx=0.0, l=1.0, r=1.0, lean=0.0), 0.0, 0.0
    else:
        wing = move(keep(flip(A), pgon([(-32, 40), (-32, 70), (-11, 66), (-11, 42)])), 4, 0, 0.62, 0.85, -12, 54)
        p = over(left, wing)
        kw, hx, hl = dict(dx=2.6, l=0.62, r=1.0, lean=4.5), 1.6, 5.0
    m, u, v = drape([(40, 6.5), (34, 9), (24, 13), (14, 17), (7, 18.5)], ragged=1.8, **kw)
    p = tone(p, m, PLUM, folds(u, v, 4.6) + 0.06)
    p = tone(p, m & (np.abs(np.abs(u) - 0.9) < 0.05), [(120, 70, 60), (186, 122, 92), (228, 176, 132)], 0.7 - 0.3 * u, 0)
    p = tone(p, m & (np.abs(u - (0 if up else 0.12)) < 0.05 + 0.06 * v), [(48, 30, 60), (70, 46, 82)], np.full_like(PX, 0.3), 0)
    # lưng áo nịt: dây đan chéo
    ct, uu, vv = drape([(56, 6.6), (50, 7.4), (44, 6.2), (39, 6.8)], kw["dx"] * 0.8, 0.72 if not up else 1.0, 1.0)
    p = tone(p, ct, PLUM, 0.62 - 0.35 * np.abs(uu + 0.2))
    cxn = kw["dx"] * 0.8
    lace = ct & ((np.abs(np.abs(PX - cxn) - 2.4 * np.abs(((PY * 0.42) % 1) * 2 - 1)) < 0.5)) & (PY < 48)
    p = tone(p, lace, [(186, 122, 92), (228, 176, 132)], np.full_like(PX, 0.7), 0)
    sk = ell(cxn, 55.5, 6.6 if up else 5.4, 2.6)
    p = tone(p, sk, SKIN, 0.75 - 0.06 * (PX - cxn))
    # tóc
    h, u2, v2 = drape([(64, 5.8), (62, 6.4), (54, 7.2), (46, 7.8), (38, 6.6), (33, 4.6)], hx, 0.78 if not up else 1.0, 1.0, hl, 2.4)
    h |= ell(hx, 61.6, 6.2, 6.6) & (PX > hx - (6.2 if up else 4.6))
    p = tone(p, h, HAIR, strands(u2, v2, 4.2), 0.8)
    for du in (-0.5, 0.05, 0.55):
        p = tone(p, h & (np.abs(u2 - du - 0.10 * np.sin(v2 * 6 + du * 4)) < 0.055) & (v2 > 0.12), HAIR, np.full_like(PX, 0.12), 0)
    return p


def weaver(b, A, left, view):
    up = view == "up"
    ab_art = keep(A, pgon([(4, 52), (12, 55), (24, 52), (30, 40), (27, 30), (14, 30), (5, 40)]))
    if up:
        p = ground(symm(cut(A, (PY > 36) & (PX > -22)), -5, left=True))
        tx, hl, l = 0.0, 0.0, 1.0
    else:
        p = cut(left, (PY > 43) & (PX < 4))
        tx, hl, l = -5.0, 4.5, 0.80
    # thân người nhìn từ sau
    t, u, v = drape([(60, 2.4), (58, 5.6), (54, 7.2), (48, 5.4), (42, 6.2), (34, 8.0)], tx, l, 1.0)
    p = tone(p, t, PLUM, 0.66 - 0.42 * np.abs(u + 0.15) - 0.05 * v)
    p = tone(p, t & (PY > 53.5), SKIN, 0.80 - 0.30 * np.abs(u + 0.2))
    p = tone(p, t & (np.abs(np.abs(PX - tx) - 2.2 * np.abs(((PY * 0.45) % 1) * 2 - 1)) < 0.5) & (PY < 53), SKIN, np.full_like(PX, 0.5), 0)
    for s in (-1, 1):                                   # hai cánh tay
        if not up and s < 0:
            continue
        x0 = tx + s * 6.6 * (l if s < 0 else 1)
        p = tone(p, pgon([(x0 - 1.6, 56), (x0 + 1.6, 56), (x0 + s * 4.6 + 1.4, 45), (x0 + s * 4.6 - 1.4, 45)]), SKIN, 0.75 - 0.10 * s * (PX - x0), 0.9, 1)
        p = tone(p, pgon([(x0 + s * 4.6 - 1.6, 47), (x0 + s * 4.6 + 1.6, 47), (x0 + s * 4.0 + 1.4, 38), (x0 + s * 4.0 - 1.4, 38)]), PLUM, 0.6 - 0.08 * s * (PX - x0), 0.9, 1)
    # bụng nhện phình về phía người xem
    if up:
        bx, by, rx, ry = 0.0, 33.0, 15.0, 13.0
    else:
        bx, by, rx, ry = 9.0, 35.0, 16.0, 13.5
    body = ell(bx, by, rx, ry)
    nx, ny = (PX - bx) / rx, (PY - by) / ry
    t = 0.74 - 0.52 * np.hypot(nx + 0.35, ny - 0.40)
    web = (np.abs(np.sin(6 * np.arctan2(ny + 0.9, nx + 1e-6))) < 0.10) | (np.abs(np.sin(5.2 * np.hypot(nx, ny + 0.9))) < 0.10)
    p = tone(p, body, SILK, t + 0.10 * np.sin(nx * 9) * np.sin(ny * 8), 0.6)
    p = tone(p, body & web & erode(body, 4), SILK, t + 0.30, 0)
    for k, (dy, w) in enumerate(((7.0, 2.2), (2.6, 3.4), (-2.2, 2.8), (-6.6, 1.8))):   # hoa văn đồng hồ cát
        sx = bx + (0 if up else -1.5)
        mk = pgon([(sx - w, by + dy + 1.6), (sx + w, by + dy + 1.6), (sx, by + dy - 2.0)])
        p = tone(p, mk & body, [(120, 24, 60), (190, 48, 84), (240, 120, 140)], 0.65 - 0.10 * (PX - sx), 0.9, 1)
    p = tone(p, pgon([(bx - 2, by - ry + 2), (bx + 2, by - ry + 2), (bx, by - ry - 3)]), SILK, np.full_like(PX, 0.3), 0.8, 1)
    # tóc và hoa cài
    hx = tx + (0 if up else 0.8)
    h, u2, v2 = drape([(66, 5.0), (64, 5.5), (59, 5.0), (52, 5.2), (45, 3.0)], hx, 0.85 if not up else 1.0, 1.0, hl * 0.9, 2.0)
    h |= ell(hx, 63.8, 5.5, 6.2)
    p = tone(p, h, [(92, 62, 96), (140, 104, 138), (190, 154, 182), (226, 198, 216)], strands(u2, v2, 3.8), 0.7)
    for du in (-0.4, 0.2):
        p = tone(p, h & (np.abs(u2 - du - 0.10 * np.sin(v2 * 6)) < 0.07) & (v2 > 0.15), [(92, 62, 96), (120, 84, 118)], np.full_like(PX, 0.2), 0)
    fx = hx + (4.0 if up else 3.4)
    for k in range(5):
        a = 2 * np.pi * k / 5
        p = tone(p, ell(fx + 1.5 * np.cos(a), 66 + 1.5 * np.sin(a), 1.5, 1.5), [(40, 18, 48), (78, 34, 90), (120, 60, 130)], 0.7 - 0.2 * (PX - fx), 0.8, 1)
    p = tone(p, ell(fx, 66, 0.9, 0.9), [(220, 140, 160)], np.full_like(PX, 0.5), 0)
    return p
