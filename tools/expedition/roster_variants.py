"""Biến thể quái đợt 014 (agent C): cùng kiểu thân và bộ chiêu với loài gốc, khác màu và có chi tiết nhận diện riêng.

Hai cách dựng:
  * loài gốc dựng từ khung xương 3D (slime, goblin, nhện...): biến thể dùng cùng spec, đổi `mats`, thêm hàm `deco`
    (rig_beasts / rig_humanoid gọi hàm này để vẽ thêm tinh thể, bọt, gai, mũ lông...);
  * loài gốc là tranh vẽ tay (thỏ, heo rừng, cáo trong units/animals): biến thể lấy chính các sheet của loài gốc,
    đổi màu theo bảng và vẽ thêm chi tiết (`derive`, xem `derive_sheet`). Bố cục ô giữ nguyên nên chiêu của loài gốc dùng lại được.

roster.py nạp file này ở cuối, sau khi các hàm `mon`, `ani`, `M`, `golem_mats` đã có, nên import vòng ở đây vẫn chạy.

Ví dụ (chạy từ gốc repo):
    flock server/tmp/.build-units.lock python3 tools/expedition/build_units.py --only frost_slime,golden_hare
"""
from __future__ import annotations

import math
import os
from collections import deque

import numpy as np
from PIL import Image

from pixel_rig import Mat, gen3, v_add, v_lerp, v_mul, v_norm
from rig_beasts import G_EXTRA, G_FX, G_HEAD
from rig_humanoid import G_HAIR, G_WPN
from roster import M, ani, golem_mats, mon  # noqa: F401

TAU = 2 * math.pi
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
UNITS_DIR = os.path.join(REPO, "database-astral-expedition", "units")


# ------------------------------------------------------------------ vật liệu riêng của chi tiết


def _gem(rgb):
    """Tinh thể: sáng, mặt phẳng, có điểm loá trắng."""
    return Mat(rgb, light=0.5, dark=0.45, deep=0.7, spec=(248, 252, 255), tex="metal")


def _glow(rgb):
    """Phát sáng: hai tông phẳng, không viền tối bên trong."""
    return Mat(rgb, light=0.55, glow=True, line=False)


def _mats(element, extra=None, **colors):
    mt = M(element, **colors)
    mt.update(extra or {})
    return mt


def _on(c, rx, ry, d, k=1.0):
    """Điểm trên mặt khối elip tâm c, hướng d."""
    n = v_norm(d)
    return (c[0] + n[0] * rx * k, c[1] + n[1] * ry * k, c[2] + n[2] * rx * k)


# ------------------------------------------------------------------ slime


def _deco_frost(m, spec, pose, c, rx, ry):
    """Slime băng: chùm tinh thể nhọn mọc trên đỉnh và lưng."""
    S, mt = spec["S"], spec["mats"]
    for d, L, r, key in (((0.0, 1.0, -0.15), 0.27, 0.072, "crystal"), ((-0.62, 0.78, -0.10), 0.18, 0.056, "crystal2"),
                         ((0.60, 0.80, -0.30), 0.17, 0.054, "crystal2"), ((-0.30, 0.70, -0.75), 0.14, 0.046, "crystal"),
                         ((0.38, 0.55, -0.80), 0.12, 0.040, "crystal"), ((-0.85, 0.35, 0.10), 0.09, 0.034, "crystal2")):
        base = _on(c, rx, ry, d, 0.80)
        tip = v_add(base, v_mul(v_norm(d), L * S))
        m.cap(base, tip, r * S, 0.004 * S, mt[key], G_EXTRA)


def _deco_tide(m, spec, pose, c, rx, ry):
    """Slime nước: ngọn sóng cong trên đỉnh, bọt nổi trên mình và hai bọt bay lên."""
    S, mt = spec["S"], spec["mats"]
    ph = pose.get("phase", 0.0)
    top = _on(c, rx, ry, (0.0, 1.0, -0.1), 0.92)
    m.chain([top, v_add(top, (0.0, 0.08 * S, -0.06 * S)), v_add(top, (0.0, 0.14 * S, 0.00)), v_add(top, (0.0, 0.11 * S, 0.07 * S))],
            0.055 * S, 0.014 * S, mt["crest"], G_HEAD)
    for d, r in (((-0.55, 0.25, 0.8), 0.034), ((0.42, 0.50, 0.8), 0.028), ((0.15, -0.15, 1.0), 0.030), ((-0.22, 0.62, 0.7), 0.022),
                 ((0.62, 0.02, 0.7), 0.024), ((-0.70, -0.20, 0.4), 0.020)):
        m.ball(_on(c, rx, ry, d, 0.97), r * S, mt["bubble"], G_EXTRA)
    for i in range(2):
        t = (ph / TAU + 0.5 * i) % 1.0
        p = (c[0] + (0.20 - 0.38 * i) * S, c[1] + ry * 0.6 + 0.16 * S * t, c[2] + 0.10 * S)
        m.ball(p, (0.030 - 0.012 * t) * S, mt["bubble"], G_FX)


VOID_STARS = (((-0.50, 0.40, 0.75), 2), ((0.30, 0.60, 0.70), 1), ((0.10, 0.05, 1.0), 2), ((-0.25, -0.30, 0.9), 1),
              ((0.62, 0.10, 0.75), 1), ((-0.70, 0.05, 0.6), 1), ((0.45, -0.25, 0.8), 2), ((-0.05, 0.80, 0.5), 1),
              ((0.75, 0.45, 0.3), 1), ((-0.80, 0.50, 0.2), 2))


def _deco_void(m, spec, pose, c, rx, ry):
    """Slime hư không: đốm sao lấp lánh trên thân tím đen, một ngôi sao bốn cánh lơ lửng trên đỉnh."""
    S, mt = spec["S"], spec["mats"]
    ph = pose.get("phase", 0.0)
    for i, (d, size) in enumerate(VOID_STARS):
        col = (255, 244, 200) if i % 3 else (226, 190, 255)
        on = (i + int(ph / TAU * 6)) % 4 != 0                  # sao nhấp nháy theo khung
        m.px(_on(c, rx, ry, d, 0.98), col if on else (150, 110, 230), bias=0.08 * S, size=size * S / 84)
    star = _on(c, rx, ry, (0.0, 1.0, 0.0), 1.0)
    star = v_add(star, (0.0, 0.10 * S, 0.0))
    k = 1.0 + 0.25 * math.sin(ph)
    m.cap(v_add(star, (-0.07 * S * k, 0, 0)), v_add(star, (0.07 * S * k, 0, 0)), 0.018 * S, 0.018 * S, mt["star"], G_FX)
    m.cap(v_add(star, (0, -0.07 * S * k, 0)), v_add(star, (0, 0.07 * S * k, 0)), 0.018 * S, 0.018 * S, mt["star"], G_FX)
    m.ball(star, 0.028 * S, mt["star"], G_FX)


def _round_marker(spots, eyes):
    """Dáng đi 8 hướng của slime biến thể: dùng movement8_rig.mark_round (mắt to phía trước, đốm sẫm phía lưng) rồi đổi màu mắt, đốm."""
    def mark(cell, yaw):
        from movement8_core import snap555
        from movement8_rig import mark_round

        out = mark_round(cell, yaw)
        changed = (out != cell).any(-1)
        for old, new in (((56, 120, 64), spots), ((24, 24, 40), eyes)):
            hit = changed & (out[..., :3] == snap555(np.array(old, float))).all(-1)
            out[hit, :3] = snap555(np.array(new, float))
        return out

    return mark


# ------------------------------------------------------------------ người: goblin tù trưởng, đạo tặc cát, người tuyết bão


def _deco_chieftain(m, spec, pose, Hd, hr, T, H, hands, tip, **_):
    """Mũ lông chim xoè sau đầu, băng trán vàng, gai trên cán giáo."""
    mt = spec["mats"]
    wind = pose.get("wind", 0.3)
    band = [Hd(0.95 * math.cos(math.radians(a)), 0.42, 0.95 * math.sin(math.radians(a))) for a in range(0, 361, 45)]
    m.chain(band, hr * 0.16, hr * 0.16, mt["band"], G_HAIR)
    for i, a in enumerate((-64, -38, -13, 13, 38, 64)):
        s = math.sin(math.radians(a))
        base = Hd(0.70 * s, 0.62, -0.30)
        mid = Hd(1.15 * s, 1.55 - 0.25 * abs(s), -0.75 - 0.2 * wind)
        end = Hd(1.45 * s, 2.35 - 0.55 * abs(s), -1.05 - 0.35 * wind)
        m.chain([base, mid, end], hr * 0.26, hr * 0.09, mt["plume" if i % 2 else "plume2"], G_HAIR)
    if tip is not None and hands:
        hand = hands[1.0][2]
        for t, side in ((0.45, 1), (0.62, -1), (0.78, 1)):
            p = v_lerp(hand, tip, t)
            m.cap(p, v_add(p, (side * 0.035 * H, 0.03 * H, 0.0)), 0.012 * H, 0.003 * H, mt["thorn"], G_WPN)


def _deco_sand(m, spec, pose, Hd, hr, H, **_):
    """Khăn sa mạc che nửa dưới mặt, đuôi khăn bay sau gáy."""
    mt = spec["mats"]
    wind = pose.get("wind", 0.3)
    ph = pose.get("phase", 0.0)
    m.cap(Hd(-0.80, -0.30, 0.55), Hd(0.80, -0.30, 0.55), hr * 0.48, hr * 0.48, mt["veil"], G_HAIR)
    m.ball(Hd(0.0, -0.42, 0.62), hr * 0.50, mt["veil"], G_HAIR)
    sway = math.sin(ph) * 0.25
    m.chain([Hd(0.45, -0.35, -0.70), Hd(0.75 + sway, -0.90, -1.50 - wind), Hd(0.95 + sway * 1.6, -1.55, -2.30 - 1.4 * wind)],
            hr * 0.34, hr * 0.16, mt["veil"], G_HAIR)


def _deco_storm(m, spec, pose, T, H, **_):
    """Tinh thể cực quang mọc trên vai và lưng."""
    mt = spec["mats"]
    for side in (-1, 1):
        for x, y, dx, dy, L, r, key in ((0.13, 0.83, 0.55, 1.0, 0.17, 0.032, "crystal"), (0.07, 0.86, 0.25, 1.0, 0.13, 0.026, "crystal2"),
                                         (0.04, 0.72, 0.30, 0.6, 0.10, 0.022, "crystal")):
            base = T(side * x * H, y * H, -0.05 * H)
            d = v_norm((side * dx, dy, -0.35))
            m.cap(base, v_add(base, v_mul(d, L * H)), r * H, 0.003 * H, mt[key], G_HAIR)


# ------------------------------------------------------------------ bay và lơ lửng


def _deco_lure(m, spec, pose, c, **_):
    """Đốm sáng biển sâu: râu mồi cong trên đỉnh đầu, đầu râu là đèn xanh lục."""
    S, mt = spec["S"], spec["mats"]
    hr = 0.12 * S
    ph = pose.get("phase", 0.0)
    sw = math.sin(ph) * 0.15 * hr
    pts = [v_add(c, (0.0, hr * 0.85, -hr * 0.1)), v_add(c, (sw, hr * 1.9, hr * 0.15)), v_add(c, (sw * 1.6, hr * 2.15, hr * 0.95)), v_add(c, (sw * 2, hr * 1.75, hr * 1.55))]
    m.chain(pts, hr * 0.13, hr * 0.07, mt["stalk"], G_HEAD)
    m.ball(pts[-1], hr * (0.36 + 0.06 * math.sin(ph * 2)), mt["lure"], G_FX)


def _bat_wing(spec, pose, B, br, side):
    """Lặp lại công thức cánh dơi của rig_beasts.build_flyer: (gốc, khuỷu, mút cánh, mép sau)."""
    S = spec["S"]
    span = spec.get("wing_span", 0.5) * S
    a = math.radians(10 + pose.get("flap", 0.0) * 60)
    root = B(side * br * 0.7, br * 0.3, 0.02 * S)
    el = v_add(root, (side * math.cos(a) * span * 0.5, math.sin(a) * span * 0.5, -0.02 * S))
    tip = v_add(el, (side * math.cos(a * 0.7) * span * 0.55, math.sin(a * 1.3) * span * 0.45, -0.08 * S))
    back = B(side * br * 0.4, -0.02 * S, -0.16 * S)
    return root, el, tip, back


def _deco_ember(m, spec, pose, B, hc, hr, br, **_):
    """Dơi than: vết nứt than hồng trên màng cánh, chỏm lửa trên đầu."""
    S, mt = spec["S"], spec["mats"]
    ph = pose.get("phase", 0.0)
    for side in (-1, 1):
        root, el, tip, back = _bat_wing(spec, pose, B, br, side)
        mid = v_lerp(back, tip, 0.5)
        for p, q in ((v_lerp(root, el, 0.5), v_lerp(el, back, 0.55)), (el, v_lerp(el, mid, 0.7)), (v_lerp(el, tip, 0.5), v_lerp(mid, tip, 0.45))):
            m.cap(p, q, 0.012 * S, 0.008 * S, mt["ember"], G_FX)
        m.ball(v_lerp(el, back, 0.35), 0.020 * S, mt["ember_core"], G_FX)
    for i, o in enumerate((-0.45, 0.0, 0.45)):
        h = 1.6 + 0.35 * math.sin(ph * 2 + i * 2.1)
        m.cap(v_add(hc, (o * hr, hr * 0.7, -hr * 0.2)), v_add(hc, (o * hr * 1.3, hr * h, -hr * 0.6)), hr * 0.30, hr * 0.05, mt["ember"], G_FX)


def _moth_wing(spec, pose, B, br, side):
    S = spec["S"]
    span = spec.get("wing_span", 0.5) * S
    a = math.radians(10 + pose.get("flap", 0.0) * 60)
    root = B(side * br * 0.7, br * 0.3, 0.02 * S)
    up = v_add(root, (side * math.cos(a) * span, math.sin(a) * span * 0.9 + 0.1 * S, 0.06 * S))
    mid = v_add(root, (side * math.cos(a) * span * 1.0, math.sin(a) * span * 0.6, -0.02 * S))
    lo = v_add(root, (side * math.cos(a) * span * 0.75, math.sin(a) * span * 0.4 - 0.12 * S, -0.10 * S))
    return root, up, mid, lo


def _deco_sun(m, spec, pose, B, hc, hr, br, **_):
    """Bướm mặt trời: mắt mặt trời đỏ cam trên cánh trên, vành tia nắng quanh đầu."""
    S, mt = spec["S"], spec["mats"]
    ph = pose.get("phase", 0.0)
    for side in (-1, 1):
        root, up, mid, lo = _moth_wing(spec, pose, B, br, side)
        eye = v_mul(v_add(v_add(root, up), mid), 1 / 3)
        m.ball(eye, 0.044 * S, mt["spot"], G_EXTRA)
        m.ball(eye, 0.022 * S, mt["spot_core"], G_FX)
        m.ball(v_mul(v_add(v_add(root, lo), mid), 1 / 3), 0.026 * S, mt["spot"], G_EXTRA)
    for i in range(8):
        a = TAU * i / 8 + ph * 0.25
        d = (math.cos(a), math.sin(a), -0.2)
        m.cap(v_add(hc, v_mul(d, hr * 1.35)), v_add(hc, v_mul(d, hr * (2.0 + 0.25 * (i % 2)))), hr * 0.16, hr * 0.05, mt["ray"], G_FX)


# ------------------------------------------------------------------ nhện


def _abdomen(spec, B):
    S = spec["S"]
    return B(0, 0.12 * S, -0.22 * S), 0.24 * S, 0.22 * S


def _deco_ash(m, spec, pose, B, hc, **_):
    """Nhện tro: gai lửa mọc trên bụng, vết nứt dung nham."""
    S, mt = spec["S"], spec["mats"]
    c, rx, ry = _abdomen(spec, B)
    for d, L in (((0.0, 1.0, -0.2), 0.21), ((-0.6, 0.8, -0.1), 0.17), ((0.6, 0.8, -0.1), 0.17), ((-0.3, 0.75, -0.7), 0.15),
                 ((0.3, 0.75, -0.7), 0.15), ((0.0, 0.55, -0.95), 0.13), ((-0.85, 0.45, -0.3), 0.12), ((0.85, 0.45, -0.3), 0.12)):
        base = _on(c, rx, ry, d, 0.88)
        tip = v_add(base, v_mul(v_norm(d), L * S))
        m.cap(base, v_lerp(base, tip, 0.45), 0.046 * S, 0.032 * S, mt["spike"], G_EXTRA)
        m.cap(v_lerp(base, tip, 0.4), tip, 0.034 * S, 0.005 * S, mt["flame"], G_FX)
    for d0, d1 in (((-0.5, 0.2, 0.85), (-0.1, 0.5, 0.85)), ((0.1, 0.5, 0.85), (0.5, 0.15, 0.85)), ((-0.1, 0.5, 0.85), (0.1, 0.5, 0.85))):
        m.line(_on(c, rx, ry, d0, 1.0), _on(c, rx, ry, d1, 1.0), (255, 150, 60), bias=0.06 * S)


def _deco_crystal(m, spec, pose, B, hc, **_):
    """Nhện pha lê: ba lăng trụ pha lê trên bụng, lõi sáng nhìn xuyên qua lớp vỏ trong."""
    S, mt = spec["S"], spec["mats"]
    c, rx, ry = _abdomen(spec, B)
    for d, L, r in (((0.0, 1.0, -0.1), 0.22, 0.055), ((-0.55, 0.85, -0.35), 0.16, 0.045), ((0.55, 0.85, -0.35), 0.16, 0.045), ((0.0, 0.7, -0.8), 0.12, 0.040)):
        base = _on(c, rx, ry, d, 0.75)
        m.cap(base, v_add(base, v_mul(v_norm(d), L * S)), r * S, 0.006 * S, mt["prism"], G_EXTRA)
    for d, col in (((0.0, 0.1, 1.0), (255, 255, 255)), ((-0.3, 0.3, 0.9), (200, 240, 255)), ((0.3, -0.1, 0.9), (200, 240, 255)), ((0.0, 0.45, 0.85), (150, 210, 255))):
        m.px(_on(c, rx, ry, d, 0.55), col, bias=0.16 * S, size=2 * S / 110)


# ------------------------------------------------------------------ biến thể của tranh vẽ tay: đổi màu + vẽ thêm chi tiết

CELLS = {"battle": 192, "movement": 64, "movement8": 64}
# hướng đầu con vật trên màn hình (dx, dy; y đi xuống) theo từng hàng của sheet
FACE = {
    "battle": [(-1.0, 0.25)] * 4,
    "movement": [(0, 1), (-1, 0), (1, 0), (0, -1)],
    "movement8": [(0, 1), (-0.7, 0.7), (-1, 0), (-0.7, -0.7), (0, -1), (0.7, -0.7), (1, 0), (0.7, 0.7)],
}
# hướng cái đuôi cáo trên màn hình theo từng hàng (đuôi dựng lên phía sau, nhìn từ sau thì đuôi vòng xuống trước)
TAIL = {
    "battle": [(1.0, -1.0)] * 4,
    "movement": [(0.55, -1.0), (1.0, -0.75), (-1.0, -0.75), (-0.85, 0.55)],
    "movement8": [(0.55, -1.0), (0.85, -0.9), (1.0, -0.75), (1.0, 0.1), (-0.85, 0.55), (-1.0, 0.1), (-1.0, -0.75), (-0.85, -0.9)],
}
BAYER4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


def _snap(c):
    return tuple(int(v) for v in gen3.snap(tuple(c)))


def _lum(c):
    return 0.30 * c[0] + 0.59 * c[1] + 0.11 * c[2]


def recolor(a, pairs):
    """Mỗi màu của sheet gốc -> màu đích của màu gốc gần nhất trong `pairs` [(gốc, đích)]: bảng màu không phình ra."""
    out = a.copy()
    op = a[..., 3] > 0
    cols = np.unique(a[op][:, :3], axis=0)
    src = np.array([p[0] for p in pairs], float)
    for c in cols:
        d = ((src - c) ** 2 * (3, 4, 2)).sum(1)
        dst = _snap(pairs[int(np.argmin(d))][1])
        m = op & (a[..., :3] == c).all(-1)
        out[m, :3] = dst
    return out


def _ramp_of(src_rgb, ramp, lums):
    """Màu trong dải `ramp` (tối -> sáng) theo độ sáng của điểm gốc; `lums` = các mốc chia."""
    l = _lum(src_rgb)
    return ramp[sum(l > t for t in lums)]


def _bbox(mask):
    ys, xs = np.nonzero(mask)
    return xs.min(), xs.max(), ys.min(), ys.max()


def _put(cell, x, y, rgb):
    n = cell.shape[0]
    if 1 <= x < n - 1 and 1 <= y < n - 1:
        cell[y, x] = (*rgb, 255)


def _detail_hare(cell, src, kind, r, c, n, rec):
    """Thỏ vàng: vài đốm lấp lánh hình sao bốn cánh quanh lưng và tai, đổi chỗ theo khung."""
    m = cell[..., 3] > 0
    if not m.any():
        return
    x0, x1, y0, y1 = _bbox(m)
    w, h = x1 - x0, y1 - y0
    arm = 3 if n >= 128 else 1
    spots = ((0.15, -0.06), (0.80, 0.05), (1.04, 0.35), (0.45, -0.10), (-0.05, 0.30), (0.62, 0.22))
    k = r * 6 + c
    for j in range(2 if n >= 128 else 1):
        fx, fy = spots[(k * 2 + j * 3) % len(spots)]
        x, y = int(x0 + fx * w), int(y0 + fy * h)
        for dx, dy in ((0, 0), *[(s * i, 0) for s in (-1, 1) for i in range(1, arm + 1)], *[(0, s * i) for s in (-1, 1) for i in range(1, arm + 1)]):
            _put(cell, x + dx, y + dy, rec["spark"][0] if (dx, dy) == (0, 0) else rec["spark"][1])


def _detail_boar(cell, src, kind, r, c, n, rec):
    """Heo tuyết: lưng phủ giáp băng (dải trên cùng của thân đổi sang màu băng) và hàng gai băng dựng trên sống lưng."""
    m = cell[..., 3] > 0
    if not m.any():
        return
    x0, x1, y0, y1 = _bbox(m)
    w, h = x1 - x0, y1 - y0
    fdx = FACE[kind][r][0]
    lo, hi = (0.34, 0.06) if fdx < -0.3 else ((0.06, 0.34) if fdx > 0.3 else (0.14, 0.14))
    xa, xb = int(x0 + lo * w), int(x1 - hi * w)
    ice, line = rec["ice"], rec["outline"]
    lums = rec["ice_lums"]
    big = n >= 128
    tops = {}
    for x in range(xa, xb + 1):
        col = np.nonzero(m[:, x])[0]
        if not len(col):
            continue
        u = (x - xa) / max(1, xb - xa)
        depth = int(round(h * (0.08 + 0.13 * math.sin(math.pi * u))))
        yt = col[0]
        tops[x] = yt
        for y in range(yt, min(y1, yt + depth) + 1):
            if not m[y, x]:
                continue
            s = tuple(int(v) for v in src[y, x, :3])
            cell[y, x, :3] = line if _lum(s) < lums[0] else _ramp_of(s, ice, lums)
        yb = min(y1, yt + depth)
        if m[yb, x]:
            cell[yb, x, :3] = ice[0]
    step, hs, hw = (13, 8, 2) if big else (5, 3, 1)
    for x in range(xa + step // 2, xb, step):
        if x not in tops:
            continue
        yt = tops[x]
        tall = hs + (2 if big and (x // step) % 2 else 0)
        for i in range(tall):
            y = yt - 1 - i
            half = int(round(hw * (1 - i / tall)))
            for dx in range(-half - 1, half + 2):
                edge = abs(dx) == half + 1
                if edge:
                    if 1 <= x + dx < n - 1 and 1 <= y < n - 1 and cell[y, x + dx, 3] == 0:
                        _put(cell, x + dx, y, line)
                else:
                    _put(cell, x + dx, y, ice[3] if dx < 0 or i > tall * 0.6 else ice[2])
        _put(cell, x, yt - 1 - tall, line)


def _components(mask):
    """Nhãn thành phần liên thông (4 hướng) -> (mảng nhãn, số điểm mỗi nhãn)."""
    lab = np.zeros(mask.shape, int)
    sizes = [0]
    H, W = mask.shape
    for sy, sx in zip(*np.nonzero(mask)):
        if lab[sy, sx]:
            continue
        k = len(sizes)
        lab[sy, sx] = k
        q, cnt = deque([(sy, sx)]), 0
        while q:
            y, x = q.popleft()
            cnt += 1
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = k
                    q.append((yy, xx))
        sizes.append(cnt)
    return lab, sizes


def _detail_fox(cell, src, kind, r, c, n, rec):
    """Cáo hồn: phần đuôi (phía sau, theo hướng đuôi của hàng) đổi sang màu khói, tan dần thành hạt về phía chóp, vài cụm khói bay ra."""
    m = cell[..., 3] > 0
    if not m.any():
        return
    x0, x1, y0, y1 = _bbox(m)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    hw, hh = max(1, (x1 - x0) / 2), max(1, (y1 - y0) / 2)
    vx, vy = TAIL[kind][r]
    k = math.hypot(vx, vy)
    vx, vy = vx / k, vy / k
    Y, X = np.mgrid[0:n, 0:n]
    score = ((X - cx) / hw) * vx + ((Y - cy) / hh) * vy
    thr = np.quantile(score[m], 0.72)
    tail = m & (score >= thr)
    lab, sizes = _components(tail)
    if len(sizes) < 2:
        return
    tail = lab == int(np.argmax(sizes[1:]) + 1)
    smax = score[tail].max()
    t = np.clip((score - thr) / max(1e-6, smax - thr), 0, 1)
    smoke, lums = rec["smoke"], rec["smoke_lums"]
    for y, x in zip(*np.nonzero(tail)):
        s = tuple(int(v) for v in src[y, x, :3])
        cell[y, x, :3] = _ramp_of(s, smoke, lums)
        f = (t[y, x] - 0.30) / 0.70
        if f > 0 and BAYER4[(y + r) % 4, (x + c) % 4] < f * 0.80:
            cell[y, x] = 0
    # cụm khói nhỏ bay khỏi chóp đuôi, trôi theo khung
    ty, tx = [int(v.mean()) for v in np.nonzero(tail & (t > 0.85))]
    big = n >= 128
    for j in range(3 if big else 2):
        d = (6 + 7 * j + 3 * (c % 3)) * (1 if big else 0.4)
        px = int(round(tx + vx * d + (j - 1) * (3 if big else 1)))
        py = int(round(ty + vy * d - (c % 2)))
        size = (2 if j < 2 else 1) if big else 1
        for dy in range(size):
            for dx in range(size):
                _put(cell, px + dx, py + dy, smoke[2 + (j + dx) % 2])


def derive_sheet(unit, kind):
    """Sheet `kind` (battle | movement | movement8) của biến thể, dựng từ sheet cùng loại của loài gốc trong units/animals."""
    base = Image.open(os.path.join(UNITS_DIR, "animals", f"{unit['base']}-{kind}.png")).convert("RGBA")
    a = np.array(base)
    a[a[..., 3] < 128] = 0
    a[a[..., 3] > 0, 3] = 255
    rec = unit["recolor"]
    out = recolor(a, rec["pairs"])
    n = CELLS[kind]
    for r in range(a.shape[0] // n):
        for c in range(a.shape[1] // n):
            sl = (slice(r * n, (r + 1) * n), slice(c * n, (c + 1) * n))
            cell = out[sl].copy()
            rec["detail"](cell, a[sl], kind, r, c, n, rec)
            out[sl] = cell
    return Image.fromarray(out, "RGBA")


def _ani_var(id_, name, element, realm, base, recolor_spec):
    """Biến thể của thú vẽ tay: chép rig/spec của loài gốc (khỏi đoán khung), ảnh lấy từ `derive_sheet`."""
    from roster import ANIMALS

    src = next(u for u in ANIMALS if u["id"] == base)
    spec = {k: v for k, v in src["spec"].items() if k != "fur"}
    u = mon(id_, name, element, realm, src["rig"], src.get("style"), **spec)
    u["base"] = base
    u["derive"] = derive_sheet
    u["recolor"] = recolor_spec
    return u


HARE = {
    "pairs": [((41, 32, 24), (70, 40, 14)), ((0, 0, 0), (70, 40, 14)), ((41, 8, 74), (70, 40, 14)), ((98, 82, 49), (178, 116, 24)),
              ((156, 106, 74), (230, 166, 40)), ((180, 148, 139), (230, 166, 40)), ((213, 156, 98), (255, 212, 88)), ((230, 213, 57), (255, 212, 88)),
              ((246, 213, 156), (255, 240, 168)), ((238, 180, 197), (255, 240, 168)), ((246, 230, 213), (255, 255, 230)), ((238, 205, 106), (255, 255, 230)),
              ((139, 49, 49), (196, 72, 30)), ((222, 106, 139), (196, 72, 30)), ((205, 49, 90), (196, 72, 30))],
    "spark": [_snap((255, 255, 230)), _snap((255, 212, 88))],
    "detail": _detail_hare,
}
BOAR = {
    "pairs": [((41, 16, 24), (34, 44, 76)), ((32, 0, 82), (34, 44, 76)), ((0, 0, 0), (34, 44, 76)), ((90, 41, 41), (150, 166, 198)),
              ((156, 98, 74), (204, 214, 234)), ((205, 148, 106), (230, 236, 248)), ((222, 172, 139), (236, 242, 250)), ((246, 205, 164), (248, 250, 255)),
              ((255, 238, 205), (255, 255, 255)), ((156, 32, 139), (110, 210, 255)), ((82, 8, 148), (110, 210, 255)), ((205, 106, 139), (110, 210, 255)),
              ((197, 57, 106), (110, 210, 255)), ((238, 205, 115), (110, 210, 255)), ((230, 139, 57), (110, 210, 255))],
    "ice": [_snap(c) for c in ((40, 96, 170), (84, 160, 226), (150, 214, 250), (220, 246, 255))],
    "ice_lums": (40, 110, 170),
    "outline": _snap((34, 44, 76)),
    "detail": _detail_boar,
}
FOX = {
    "pairs": [((41, 8, 74), (30, 20, 60)), ((57, 65, 49), (30, 20, 60)), ((0, 0, 0), (30, 20, 60)), ((90, 24, 32), (52, 42, 104)),
              ((156, 32, 32), (104, 92, 184)), ((222, 82, 49), (166, 160, 232)), ((230, 156, 90), (206, 212, 250)), ((222, 172, 139), (206, 212, 250)),
              ((246, 213, 156), (236, 240, 255)), ((246, 230, 213), (250, 252, 255)), ((246, 205, 106), (150, 246, 255)),
              ((213, 32, 74), (190, 120, 250)), ((222, 106, 139), (190, 120, 250)), ((230, 180, 197), (190, 120, 250)), ((164, 32, 139), (190, 120, 250))],
    "smoke": [_snap(c) for c in ((70, 70, 98), (116, 118, 152), (168, 172, 202), (222, 226, 242))],
    "smoke_lums": (50, 110, 170),
    "detail": _detail_fox,
}


# ------------------------------------------------------------------ danh sách


def _var(id_, name, element, realm, base, rig, style=None, **spec):
    u = mon(id_, name, element, realm, rig, style, **spec)
    u["base"] = base
    return u


VARIANTS = [
    # ---- dựng từ khung xương 3D
    _var("briar_chieftain", "Tù Trưởng Gai Bụi", "Verdant", "01-dawn-meadow", "briar_goblin", "humanoid", "dual", H=92, build="lean", hair="spiky", skirt="loin",
         weapon="spear", weapon_scale=0.82, offhand="dagger", head_scale=1.25, eye_rgb=(255, 200, 70), deco=_deco_chieftain,
         mats=_mats("Verdant", {"plume": Mat((220, 64, 46), tex="fur"), "plume2": Mat((250, 206, 84), tex="fur"), "band": _gem((236, 190, 70)),
                                "thorn": Mat((120, 170, 70), tex="smooth")},
                    skin=(118, 160, 72), hair=(60, 44, 34), top=(150, 54, 42), skirt=(112, 70, 40), legs=(118, 160, 72), boots=(70, 50, 36),
                    gloves=(118, 160, 72), belt=(214, 170, 76), metal=(214, 220, 226), accent=(232, 190, 80), grip=(96, 64, 40))),
    _var("frost_slime", "Chất Nhờn Băng", "Frost", "02-everfrost-peaks", "verdant_slime", "blob", None, S=84, eye_rgb=(26, 38, 84), deco=_deco_frost,
         mark_round=_round_marker((70, 120, 180), (26, 38, 84)),
         mats=_mats("Frost", {"crystal": _gem((206, 242, 255)), "crystal2": _gem((150, 214, 250))}, body=(186, 226, 248), core=(240, 252, 255))),
    _var("sand_bandit", "Đạo Tặc Cát", "Solar", "03-sunken-dunes", "highway_bandit", "humanoid", "dual", H=116, build="male", helm="hood", skirt="coat",
         weapon="khopesh", offhand="khopesh", kind="human", cape_len=0.45, eye_rgb=(255, 84, 84), deco=_deco_sand,
         mats=_mats("Solar", {"veil": Mat((58, 76, 146), tex="cloth")},
                    skin=(176, 124, 86), top=(214, 188, 138), skirt=(194, 156, 100), legs=(150, 110, 76), boots=(116, 82, 54), gloves=(116, 82, 54),
                    belt=(58, 76, 146), metal=(238, 216, 150), accent=(58, 76, 146), grip=(90, 60, 40), hood=(234, 216, 172), cape=(58, 76, 146))),
    _var("sun_moth", "Bướm Mặt Trời", "Solar", "03-sunken-dunes", "prism_moth", "flyer", None, S=132, kind="moth", body_r=0.09, head_r=0.06, wing_span=0.5,
         eye_rgb=(120, 40, 20), deco=_deco_sun,
         mats=_mats("Solar", {"spot": Mat((150, 46, 30), tex="smooth"), "spot_core": _glow((255, 236, 150)), "ray": _glow((255, 214, 90))},
                    body=(250, 224, 150), head=(255, 236, 170), wing=(255, 196, 64), wing2=(236, 112, 44), legs=(190, 120, 60), glow=(255, 250, 214))),
    _var("tide_slime", "Chất Nhờn Thủy Triều", "Tide", "04-abyssal-sanctum", "verdant_slime", "blob", None, S=84, eye_rgb=(18, 48, 96), deco=_deco_tide,
         mark_round=_round_marker((30, 104, 150), (18, 48, 96)),
         mats=_mats("Tide", {"bubble": Mat((236, 252, 255), light=0.5, dark=0.25, deep=0.45, spec=(255, 255, 255), tex="smooth"),
                             "crest": Mat((150, 228, 248), tex="smooth")}, body=(52, 178, 206), core=(220, 250, 255))),
    _var("deep_wisp", "Đốm Sáng Biển Sâu", "Tide", "04-abyssal-sanctum", "frost_wisp", "floater", None, S=112, kind="wisp", flames=True,
         eye_rgb=(240, 255, 190), deco=_deco_lure,
         mats=_mats("Tide", {"stalk": Mat((40, 112, 100), tex="skin"), "lure": _glow((214, 255, 140))},
                    body=(40, 112, 104), head=(84, 188, 156), core=(210, 255, 210), flame=(80, 224, 168))),
    _var("ember_bat", "Dơi Than Hồng", "Pyre", "05-cinder-caldera", "dusk_bat", "flyer", None, S=126, kind="bat", body_r=0.11, head_r=0.08, wing_span=0.55,
         eye_rgb=(255, 224, 100), deco=_deco_ember,
         mats=_mats("Pyre", {"ember": _glow((255, 132, 44)), "ember_core": _glow((255, 236, 150))},
                    body=(62, 42, 42), belly=(124, 62, 42), head=(72, 46, 46), wing=(172, 52, 36), wing_bone=(52, 32, 32))),
    _var("ash_spider", "Nhện Tro", "Pyre", "05-cinder-caldera", "venom_spider", "arthropod", None, S=110, kind="spider", eye_rgb=(255, 170, 60), deco=_deco_ash,
         mats=_mats("Pyre", {"spike": Mat((120, 52, 36), tex="stone"), "flame": _glow((255, 150, 50))},
                    body=(158, 146, 136), abdomen=(138, 126, 118), legs=(88, 78, 74), head=(158, 146, 136), mark=(255, 120, 40), fang=(250, 206, 130))),
    _var("void_slime", "Chất Nhờn Hư Không", "Astral", "06-nocturne-veil", "verdant_slime", "blob", None, S=84, eye_rgb=(250, 220, 255), deco=_deco_void,
         mark_round=_round_marker((40, 26, 76), (250, 220, 255)),
         mats=_mats("Astral", {"star": _glow((255, 240, 190))}, body=(86, 56, 136), core=(170, 110, 240))),
    _var("crystal_spider", "Nhện Pha Lê", "Frost", "07-aurora-zenith", "venom_spider", "arthropod", None, S=110, kind="spider", eye_rgb=(60, 80, 200), deco=_deco_crystal,
         mats=_mats("Frost", {"prism": _gem((226, 248, 255))},
                    body=(150, 210, 240), abdomen=(196, 234, 252), legs=(124, 184, 232), head=(150, 210, 240), mark=(255, 255, 255), fang=(236, 250, 255))),
    _var("storm_yeti", "Người Tuyết Cực Quang", "Astral", "07-aurora-zenith", "yeti_brute", "humanoid", "fist", H=130, build="heavy", hair="mane", horns=True,
         eye_rgb=(214, 150, 255), deco=_deco_storm,
         mats=_mats("Astral", {"horn": _glow((140, 236, 250)), "crystal": _gem((150, 236, 250)), "crystal2": _gem((214, 160, 255))},
                    skin=(84, 62, 150), face=(84, 62, 150), top=(186, 160, 238), arms=(176, 150, 232), legs=(166, 140, 226), boots=(120, 96, 196),
                    gloves=(84, 62, 150), hips=(166, 140, 226), neck=(186, 160, 238), hair=(206, 186, 250))),
    # ---- lấy tranh vẽ tay của thú gốc, đổi màu, vẽ thêm chi tiết
    _ani_var("golden_hare", "Thỏ Vàng", "Solar", "01-dawn-meadow", "rabbit", HARE),
    _ani_var("snow_boar", "Heo Tuyết", "Frost", "02-everfrost-peaks", "wild_boar", BOAR),
    _ani_var("phantom_fox", "Cáo Hồn", "Astral", "06-nocturne-veil", "red_fox", FOX),
]
