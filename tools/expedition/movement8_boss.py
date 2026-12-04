"""Dựng trùm 8 hướng (ô 96×96) từ khung đứng của sprite trận, vốn vẽ chéo trước-trái.

Chéo xuống: dùng thẳng tranh. Ngang / xuống: xoay nhẹ thân. Lên và chéo lên: vẽ đè tóc, áo choàng, giáp lưng lên tranh.
Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py boreal_chevalier
"""

from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw

import movement8_boss_back as back
from movement8_beast import flip, gait, ground, ramp, solid
from movement8_core import (BUNDLE, BY, CX, K, REDRAW, WH, WW, build_palette, crop_cell, despeck, dilate, erode, grid, key_source, label, over,
                            quantize, sample, settle, shrink, to_work)

XX, YY = grid()
CELL, FOOT = 96, 87
ORDER8 = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")


class Boss:
    """Khung đứng của trùm ở khổ làm việc, kèm phép đổi toạ độ tranh gốc -> khổ làm việc."""

    def __init__(self, uid, cfg):
        self.unit = cfg["unit"]                       # bề rộng ô gốc mà các toạ độ trong cfg dùng
        if cfg.get("game"):
            im = Image.open(BUNDLE / "units" / "bosses" / f"{uid}-battle.png").convert("RGBA").crop((0, 0, 256, 256))
            a = np.array(im).astype(float) / 255
            a[..., 3] = a[..., 3] > 0.5
            a[a[..., 3] == 0] = 0
        else:
            src = Image.open(REDRAW / f"{uid}-battle-source.png").convert("RGB")
            a = key_source(src.crop((0, 0, round(src.width / 6), round(src.height / 6))), cfg.get("purple", False))
        k = a.shape[1] / self.unit
        for x0, y0, x1, y1 in cfg.get("erase", []):
            a[int(y0 * k) : int(y1 * k), int(x0 * k) : int(x1 * k)] = 0
        lab, n = label(a[..., 3] > 0)
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 10**9
        a[(area < cfg.get("crumb", 24))[lab]] = 0
        ys, xs = np.nonzero(a[..., 3] > 0)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        piece = a[y0:y1, x0:x1]
        s = cfg.get("T", 74) * K / (y1 - y0)
        s = min(s, 92 * K / (x1 - x0))
        ax = cfg["axis"] * k - x0                     # trục thân (toạ độ gốc) rơi vào CX
        ax += np.clip((x1 - x0) / 2 - ax, -8 * K / s, 8 * K / s) * 0.6
        self.p = to_work(piece, s, s, ax)
        self.fx = lambda x: CX + (np.asarray(x, float) * k - x0 - ax) * s
        self.fy = lambda y: BY + (np.asarray(y, float) * k - y1) * s
        self.s = s * k

    def poly(self, pts):
        im = Image.new("L", (WW * 2, WH * 2), 0)
        ImageDraw.Draw(im).polygon([(float(self.fx(x)) * 2, float(self.fy(y)) * 2) for x, y in pts], fill=255)
        return np.array(im.resize((WW, WH), Image.Resampling.BOX)) > 127

    def ellipse(self, cx, cy, rx, ry):
        return ((XX - self.fx(cx)) / (rx * self.s)) ** 2 + ((YY - self.fy(cy)) / (ry * self.s)) ** 2 <= 1


def belly_to_scale(p, b, cols, zone=None):
    """Đổi bụng màu kem thành vảy lưng (Leviathan nhìn từ sau)."""
    c = p[..., :3] / np.maximum(p[..., 3:4], 1e-6)
    r, g, bl = c[..., 0], c[..., 1], c[..., 2]
    cream = solid(p) & (r > 0.34) & (r >= bl * 1.02) & (np.abs(r - g) < 0.16)
    cream |= solid(p) & (np.abs(r - g) < 0.10) & (np.abs(g - bl) < 0.12) & (r > 0.42)
    if zone is not None:
        cream &= zone
    lum = (c * [0.3, 0.59, 0.11]).sum(2)
    cols = np.array(cols, float) / 255
    t = np.clip((lum - 0.25) / 0.6, 0, 1) * 0.6 + 0.25 * (np.sin(XX * 0.9 + YY * 0.9) * np.sin(XX * 0.9 - YY * 0.9) > 0)
    i = np.clip(t * len(cols), 0, len(cols) - 1).astype(int)
    out = p.copy()
    out[cream, :3] = cols[i][cream]
    out[cream, 3] = 1
    return out


SCALE = [(36, 40, 72), (58, 78, 122), (82, 106, 148), (106, 139, 172)]


# ------------------------------------------------------------------ xoay thân


def spin(p, k, squeeze, half=None, low=0.35):
    """Xoay nhẹ: k>0 đẩy chi tiết sang phải (hướng về mặt trước), k<0 sang trái (hướng ngang)."""
    ys, xs = np.nonzero(solid(p))
    top, h = ys.min(), BY - ys.min()
    body = solid(p)[int(top + 0.1 * h) : int(top + 0.75 * h)]
    cols = np.nonzero(body.sum(0) > 0.25 * body.shape[0])[0]
    c, a = (cols[0] + cols[-1]) / 2, (cols[-1] - cols[0]) / 2
    if half:                                          # bề ngang thân thật (bỏ gậy, đầu rắn, càng nhện)
        c, a = half
    u = (XX - CX) / (a * squeeze)
    up = ramp(BY - YY, low * 0.4 * h, low * 1.4 * h)
    g = u - k * np.clip(1 - u**2, 0, 1) * up
    # ngoài thân: chỉ dời theo, không kéo giãn
    x = np.where(np.abs(u) <= 1, c + a * g, c + np.sign(u) * a + (XX - CX - np.sign(u) * a * squeeze))
    return ground(sample(p, x, YY))


def step(p, f, d, cfg):
    """Nhịp bước nặng nề cho một hướng."""
    g = {"amp": 3.6, "lift": 3.4, "knee": 0.34, "reach": 0.14, "skip": 0.2, "bob": 1.0, **cfg.get("gait", {})}
    vec = {"down": (0.0, 0.5), "dl": (-0.8, 0.4), "left": (-1.0, 0.0), "ul": (-0.8, -0.3), "up": (0.0, -0.4)}[d]
    q = gait(p, f, vec=vec, **g)
    t = 2 * np.pi * f / 6
    ys = np.nonzero(solid(p).any(1))[0]
    sway = np.sin(t) * cfg.get("sway", 1.1) * K * np.clip((BY - YY) / (BY - ys[0]), 0, 1)
    q = sample(q, XX - sway, YY)
    q[BY:] = 0                                        # mảnh vụn rơi dưới chân
    return q


def build_boss(uid, cfg, colors=32):
    b = Boss(uid, cfg)
    A = b.p
    if cfg.get("purple"):                              # vệt hồng chói còn sót ở bụng nhện: đổi sang tím tơ
        c = A[..., :3] / np.maximum(A[..., 3:4], 1e-6)
        hot = solid(A) & (c[..., 1] < 0.16) & (c[..., 0] > 0.40) & (c[..., 2] > 0.38)
        A[hot, :3] = (A[hot, :3].mean(1, keepdims=True) * np.array([0.62, 0.30, 0.92]))
    h = cfg.get("half")
    h = (float(b.fx(cfg["axis"])), h * b.s) if h else None
    left = spin(A, -0.34, 0.80, h)
    if uid == "sylvan_warden":
        ul, up = (ground(back.sylvan_view(b, v)) for v in ("ul", "up"))
    elif uid == "leviathan_sovereign":
        ul, up = (ground(back.leviathan(b, A, lambda p: belly_to_scale(p, b, SCALE), v)) for v in ("ul", "up"))
    else:
        ul, up = (ground(cfg["back"](b, A, left, v)) for v in ("ul", "up"))
    views = {"dl": A, "left": left, "down": spin(A, 0.40, 0.90, h), "ul": ul, "up": up}
    old = np.array(Image.open(BUNDLE / "units" / "bosses" / f"{uid}-battle.png").convert("RGBA")).reshape(-1, 4)
    sh = np.concatenate([s[s[..., 3] > 0][:, :3] for s in (shrink(A), shrink(ul), shrink(up))])
    pal = build_palette(sh, colors, np.unique(old[old[:, 3] > 0][:, :3], axis=0).astype(float), cfg.get("pull", 0.15))
    rows, lost = {}, 0
    for d, v in views.items():
        for f in range(6):
            rows[(d, f)] = step(v, f, d, cfg)
    for d, o in (("ur", "ul"), ("right", "left"), ("dr", "dl")):
        for f in range(6):
            rows[(d, f)] = flip(rows[(o, f)])
    sheet = []
    for d in ORDER8:
        line = []
        for f in range(6):
            cell, n = crop_cell(quantize(settle(despeck(shrink(rows[(d, f)]), cfg.get("speck", 10))), pal), CELL, FOOT)
            lost += n
            line.append(cell)
        sheet.append(line)
    return sheet, lost


BOSSES = {
    "astral_painter_seraphina": {"unit": 470, "axis": 250, "half": 62, "speck": 3, "T": 74, "back": back.seraphina, "erase": [(0, 424, 160, 470), (214, 424, 296, 470), (338, 424, 470, 470)], "gait": {"skip": 0.36}, "crumb": 10},
    "boreal_chevalier": {"unit": 470, "axis": 285, "half": 80, "T": 68, "back": back.boreal, "gait": {"skip": 0.2}},
    "chronos_khepri": {"unit": 470, "axis": 245, "half": 80, "T": 76, "back": back.khepri, "gait": {"skip": 0.2}},
    "leviathan_sovereign": {"unit": 470, "axis": 245, "half": 150, "T": 72, "back": None, "gait": {"amp": 0, "lift": 0}, "sway": 1.8},
    "nocturne_weaver": {"unit": 470, "axis": 235, "half": 120, "T": 70, "purple": True, "back": back.weaver, "gait": {"amp": 2.2, "lift": 2.6, "skip": 0, "reach": 0.3, "knee": 0.42}},
    "sylvan_warden": {"unit": 256, "axis": 126, "half": 62, "T": 74, "game": True, "back": None, "gait": {"skip": 0.1}},
    "vulcan_titan": {"unit": 256, "axis": 148, "half": 56, "T": 74, "game": True, "back": back.vulcan, "gait": {"skip": 0.36}},
}
