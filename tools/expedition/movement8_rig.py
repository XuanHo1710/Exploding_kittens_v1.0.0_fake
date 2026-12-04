"""Dựng 8 hướng cho quái vốn được dựng từ khung xương 3D (build_units.py): chụp thêm 4 góc chéo từ chính khung xương đó.

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py ember_imp
"""

from __future__ import annotations

import numpy as np
from PIL import Image

import build_units as bu
from movement8_core import snap555

# cùng thứ tự với DIRECTIONS_8: xuống, xuống-trái, trái, lên-trái, lên, lên-phải, phải, xuống-phải
YAWS = (0.0, -45.0, -90.0, -135.0, 180.0, 135.0, 90.0, 45.0)
HOVER = ("flyer", "floater")                     # con bay: giữ nhịp bồng bềnh, chỉ neo điểm thấp nhất của mỗi hướng
CELL, FOOT = 64, 58


def ids():
    return [u["id"] for u in bu.ALL_UNITS if u["category"] == "monsters"]


def mark_round(cell, yaw):
    """Thân tròn (slime) nhìn hướng nào cũng giống nhau: vẽ mắt to phía trước, đốm sẫm phía lưng, xoay theo hướng."""
    m = cell[..., 3] > 0
    ys, xs = np.nonzero(m)
    body = np.nonzero(m.sum(1) >= 14)[0]                # bỏ chồi lá trên đầu
    y0, y1 = int(body[0]), int(ys.max())
    half = m[(y0 + y1) // 2].nonzero()[0]
    cx, rx, h = (half[0] + half[-1]) / 2, (half[-1] - half[0]) / 2, y1 - y0
    inner = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    out = cell.copy()
    # chấm mắt li ti của khung xương: trám bằng màu thân kề bên
    lum = cell[..., :3].astype(int).sum(2)
    tiny = inner & (lum < 150)
    tiny[: y0 + int(0.2 * h)] = False
    tiny[y1 - int(0.22 * h) :] = False
    for y, x in zip(*np.nonzero(tiny)):
        near = [cell[y + dy, x + dx, :3] for dy, dx in ((0, -1), (0, 1), (-1, 0), (1, 0)) if not tiny[y + dy, x + dx] and inner[y + dy, x + dx]]
        if near:
            out[y, x, :3] = near[0]

    def spot(deg, v, w, t, color):
        a = np.radians(yaw + deg)
        if np.cos(a) < 0.12:
            return
        x = cx + np.sin(a) * rx * 0.74
        y = y0 + h * (v + 0.10 * np.cos(a))
        ww = max(1, int(round(w * max(0.45, np.cos(a)))))
        xa, ya = int(round(x - ww / 2)), int(round(y))
        for yy in range(ya, ya + t):
            for xx in range(xa, xa + ww):
                if inner[yy, xx]:
                    out[yy, xx, :3] = snap555(np.array(color, float))

    for deg in (-26, 26):
        spot(deg, 0.42, 3, 4, (24, 24, 40))
    for deg in (-26, 26):                               # ánh mắt
        a = np.radians(yaw + deg)
        if np.cos(a) >= 0.12:
            x, y = int(round(cx + np.sin(a) * rx * 0.74 - 0.6)), int(round(y0 + h * (0.42 + 0.10 * np.cos(a))))
            if inner[y, x]:
                out[y, x, :3] = snap555(np.array((232, 248, 216), float))
    for deg, v, w, t in ((180, 0.26, 5, 3), (140, 0.44, 4, 3), (220, 0.44, 4, 3), (180, 0.56, 4, 2)):
        spot(deg, v, w, t, (56, 120, 64))
    return out


SHRINK = {"cult_acolyte": 0.97}                        # gậy cao: thu nhỏ chút để đầu gậy không chạm mép ô


def build_rig(uid: str):
    """-> (8 hàng × 6 ô, số pixel bị cắt)"""
    unit = bu.UNITS_BY_ID[uid]
    frames = bu.move_rows(unit)[0][1]
    if unit["rig"] == "humanoid":
        scale = bu.MOVE_HUMAN_H / 118.0 * (unit["spec"]["H"] / 118.0) ** 0.35
    else:
        scale = 0.31 if unit["rig"] == "rider" else 0.40
    allf = [(p, m, yaw) for yaw in YAWS for p, m in frames]
    scale, cx, base = bu.fit(unit, allf, CELL, scale, bu.BASE[64], 30.0, idle_safe=0.86)
    scale *= SHRINK.get(uid, 1.0)
    big = CELL * 2
    sheet = Image.new("RGBA", (big * 6, big * 8), (0, 0, 0, 0))
    for r, yaw in enumerate(YAWS):
        for f, (pose, mpose) in enumerate(frames):
            cam = bu.Camera(cx + CELL / 2, base + CELL / 2, yaw, pitch=30.0, scale=scale)
            sheet.alpha_composite(bu._frame(unit, pose, mpose, cam, big), (f * big, r * big))
    px = np.array(bu.limit_palette(sheet, 15))
    px[px[..., 3] < 128] = 0
    px[px[..., 3] > 0, 3] = 255
    rows, lost = [], 0
    for r in range(8):
        cells = [px[r * big : (r + 1) * big, f * big : (f + 1) * big] for f in range(6)]
        bots = [int(np.nonzero(c[..., 3].any(1))[0][-1]) for c in cells]
        low = max(bots)
        line = []
        for c, b in zip(cells, bots):
            shift = FOOT - 1 + CELL // 2 - (low if unit["rig"] in HOVER else b)
            c = np.roll(c, shift, axis=0)
            cut = c[CELL // 2 : CELL // 2 + CELL, CELL // 2 : CELL // 2 + CELL]
            lost += int((c[..., 3] > 0).sum() - (cut[..., 3] > 0).sum())
            line.append(mark_round(cut, YAWS[r]) if uid == "verdant_slime" else cut)
        rows.append(line)
    return rows, lost
