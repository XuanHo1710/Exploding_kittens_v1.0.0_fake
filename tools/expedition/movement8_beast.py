"""Dựng hướng chéo cho thú bốn chân, quái bò, quái bay từ tranh 4 hướng và tranh giao chiến (vốn vẽ chéo trước).

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py gale_wolf
"""

from __future__ import annotations

import numpy as np

from movement8_core import (BY, CX, K, WH, WW, build_palette, crop_cell, dilate, drop_ground_lines, grid, key_source, label,
                            opening, over, quantize, despeck, sample, settle, shrink, smooth, split_grid, to_work)

from movement8_human import diag

XX, YY = grid()
ORDER8 = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")


def flip(p):
    return p[:, ::-1]


def solid(p):
    return p[..., 3] > 0.5


def ramp(v, a, b):
    return np.clip((v - a) / (b - a), 0, 1)


def ground(p):
    """Đặt lại để hàng thấp nhất chạm mốc chân."""
    ys = np.nonzero(solid(p).sum(1) >= 2)[0]
    return p if not len(ys) else sample(p, XX, YY - (BY - 1 - ys[-1]))


def centre(p, x=None):
    xs = np.nonzero(solid(p).any(0))[0]
    if not len(xs):
        return p
    c = (xs[0] + xs[-1]) / 2
    return sample(p, XX + c - (CX if x is None else x), YY)


def load(move_img, battle_img, scale: float, purple=False):
    """-> ({(hướng4, khung)}, [khung giao chiến đứng yên])"""
    cells = split_grid(key_source(move_img, purple), 6, 4)
    out = {}
    for (r, c), p in cells.items():
        p = drop_ground_lines(p)
        out[(r, c)] = centre(to_work(p, scale, scale, p.shape[1] / 2))
    batt = []
    if battle_img is not None:
        bc = split_grid(key_source(battle_img, purple), 6, 4)
        for c in range(6):
            p = drop_ground_lines(bc[(0, c)])
            batt.append(p)
    return out, batt


# ------------------------------------------------------------------ dáng đi cho tranh giao chiến


def legs_of(p, reach=0.26, skip=0.0):
    """Các bàn chân: đoạn liền ở sát đất. `skip`: bỏ phần bề ngang bên trái (nơi vũ khí chĩa xuống). -> [(x giữa, y đáy, nửa bề ngang)]"""
    m = solid(p)
    ys = np.nonzero(m.any(1))[0]
    h = BY - ys[0]
    out = []
    zone = m.copy()
    zone[: int(BY - reach * h)] = False
    xa = np.nonzero(m.any(0))[0]
    zone[:, : int(xa[0] + skip * (xa[-1] - xa[0]))] = False
    # mỗi cột: điểm thấp nhất; bàn chân là đáy cục bộ
    bot = np.where(zone.any(0), WH - 1 - zone[::-1].argmax(0), -1)
    xs = np.nonzero(bot >= 0)[0]
    if not len(xs):
        return []
    groups = []
    for x in xs:
        if groups and x - groups[-1][-1] == 1 and abs(bot[x] - bot[x - 1]) <= 3:
            groups[-1].append(x)
        else:
            groups.append([x])
    for g in groups:
        if len(g) < 2 * K:
            continue
        b = int(np.max(bot[g]))
        out.append((float(np.mean(g)), b, len(g) / 2))
    return out


def gait(p, f: int, vec=(-1, 0.45), amp=3.2, lift=2.6, knee=0.30, bob=0.8, order=None, reach=0.26, skip=0.0):
    """Cho chân của tranh đứng yên bước theo hướng `vec`; chân kề nhau lệch pha."""
    m = solid(p)
    ys = np.nonzero(m.any(1))[0]
    top, h = ys[0], BY - ys[0]
    feet = legs_of(p, reach, skip)
    x, y = XX.copy(), YY.copy()
    t = 2 * np.pi * f / 6
    if feet:
        feet = sorted(feet)
        order = order or [i % 2 for i in range(len(feet))]
        dx, dy = np.zeros(WW), np.zeros(WW)
        wsum = np.zeros(WW)
        cols = np.arange(WW)
        for i, (fx, fb, hw) in enumerate(feet):
            ph = t + np.pi * order[i % len(order)]
            w = np.clip(1.6 - np.abs(cols - fx) / (hw + 2 * K), 0, 1) ** 2
            s, c = np.sin(ph), np.cos(ph)
            dx += w * amp * K * s * vec[0]
            dy += w * (amp * K * s * vec[1] - lift * K * max(0.0, c))
            wsum += w
        dx, dy = smooth(dx / (wsum + 0.04), 2), smooth(dy / (wsum + 0.04), 2)
        down = ramp(YY, BY - knee * h, BY - 0.04 * h)
        x = x - dx[None] * down
        y = y - dy[None] * down
    sway = bob * K * np.sin(2 * t)
    body = 1 - ramp(YY, BY - (knee + 0.12) * h, BY - 0.1 * h)
    y = y - sway * body
    # đầu gật nhẹ phía trước
    front = ramp(-(XX - CX) * np.sign(-vec[0] or 1), 0.0, 14 * K)
    y = y - 0.6 * K * np.sin(t) * front * body
    return sample(p, x, y)


# ------------------------------------------------------------------ xoay tấm (mặt bên) về hướng chéo


def slant(p, squeeze=0.74, slope=-0.42, head=0.0, taper=0.0):
    """Mặt bên quay trái -> nhìn chéo: thu ngang, xiên dọc. slope<0: phía đầu (trái) lên cao = đi chéo lên."""
    ys, xs = np.nonzero(solid(p))
    x0, x1 = xs.min(), xs.max()
    mid = (x0 + x1) / 2
    xs_ = mid + (XX - CX) / squeeze
    # xa nhỏ, gần to
    if taper:
        k = 1 + taper * np.clip((XX - CX) / (24 * K), -1, 1) * (1 if slope < 0 else -1)
    else:
        k = 1.0
    ysrc = BY + (YY - BY - (-slope) * (XX - CX) * 1.0) / k
    return ground(sample(p, xs_, ysrc))


def dp_seam(cost, y0, y1):
    acc = cost.copy()
    for y in range(y0 + 1, y1):
        q = acc[y - 1]
        acc[y] += np.minimum(q, np.minimum(np.roll(q, 1), np.roll(q, -1)))
    path = np.zeros(cost.shape[0], int)
    x = int(np.argmin(acc[y1 - 1]))
    path[y1 - 1 :] = x
    for y in range(y1 - 2, y0 - 1, -1):
        lo, hi = max(0, x - 1), min(cost.shape[1], x + 2)
        x = lo + int(np.argmin(acc[y, lo:hi]))
        path[y] = x
    path[:y0] = x
    return path


def rear(S, U, cfg):
    """Chéo lên-trái: hông và đầu từ mặt bên (xiên lên), mông và đuôi từ mặt sau ghép ở góc gần."""
    q, sl = cfg.get("squeeze", 0.70), cfg.get("slope_u", -0.30)
    m = solid(S)
    ys, xs = np.nonzero(m)
    mid = (xs.min() + xs.max()) / 2
    feet = sorted(legs_of(S))
    hip = cfg.get("hip")
    xr = mid + hip * (xs.max() - mid) if hip is not None else (feet[-1][0] if feet else xs.max() - 8 * K)
    # mặt bên
    xs_ = mid + (XX - CX) / q
    A = sample(S, xs_, YY + sl * (XX - CX))
    xr2 = CX + (xr - mid) * q
    A = sample(A, XX, YY - sl * (xr2 - CX))                      # chân sau chạm mốc đất
    # mặt sau: chỉ phần mông
    mu = solid(U)
    low = mu[int(BY - 0.55 * np.ptp(np.nonzero(mu.any(1))[0])) : BY - 4 * K]
    xu = np.nonzero(low.any(0))[0]
    cu, wu = (xu[0] + xu[-1]) / 2, (xu[-1] - xu[0]) / 2
    ku = cfg.get("k_rear", 0.74)
    col = np.nonzero(solid(A)[:, int(np.clip(xr2 - 2 * K, 0, WW - 1))])[0]
    top = col[0] if len(col) else BY - 30 * K
    hr = BY - top
    cx2 = xr2 + cfg.get("rear_dx", 0.18) * wu
    xs2 = cu + (XX - cx2) / ku
    B = sample(U, xs2, YY + cfg.get("slope_r", 0.22) * (XX - cx2))
    dome = BY - hr * cfg.get("rear_h", 1.02) * np.sqrt(np.clip(1 - 0.55 * ((XX - cx2) / (wu * ku)) ** 2, 0.05, 1))
    B = B * (YY >= dome)[..., None]
    B = ground(B)
    # cắt đuôi của mặt bên, nối theo đường ít lệch màu
    A = A * (XX < xr2 + 3 * K)[..., None]
    cost = np.abs(A - B).sum(2) + 0.02 * np.abs(XX - (cx2 - 0.55 * wu * ku)) + (np.abs(XX - (cx2 - 0.55 * wu * ku)) > 0.35 * wu * ku) * 100
    path = smooth(dp_seam(cost, int(top), BY).astype(float), 1)
    w = np.clip((XX - path[:, None]) / 1.6 + 0.5, 0, 1)[..., None]
    out = A * (1 - w) + B * w
    lab, n = label(dilate(solid(out), 1))                        # bỏ mẩu đuôi đứt rời
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 0
    out = out * (lab == int(area.argmax()))[..., None]
    return ground(out)


def turn(U, k=0.38, squeeze=0.95):
    """Thân tròn nhìn từ sau, xoay chéo: hoa văn giữa lưng trượt về phía phải."""
    ys, xs = np.nonzero(solid(U))
    c, a = (xs.min() + xs.max()) / 2, (xs.max() - xs.min()) / 2
    u = np.clip((XX - CX) / (a * squeeze), -1.2, 1.2)
    g = u - k * np.clip(1 - u**2, 0, 1)
    up = ramp(BY - YY, 0.2 * np.ptp(ys), 0.5 * np.ptp(ys))
    g = u * (1 - up) + g * up
    return ground(sample(U, c + a * g, YY - 0.06 * (XX - CX) * (1 - up)))


def back_turn(U, S, k=0.30, waist=0.56, side=0.84, lean=0.0, arms=0.0, fist=False):
    """Hai chân, chéo lên-trái: đầu và lưng từ mặt sau (xoay nhẹ), chân từ mặt bên."""
    ys, xs = np.nonzero(solid(U))
    top = ys.min()
    h = BY - top
    row = solid(U)[int(top + 0.45 * h) : int(top + waist * h)]
    xr = np.nonzero(row.any(0))[0]
    hip = np.median(np.nonzero(solid(U)[int(top + (waist - 0.06) * h) : int(top + (waist + 0.02) * h)])[1])
    c, a = (xs.min() + xs.max()) / 2, (xs.max() - xs.min()) / 2
    u = np.clip((XX - CX) / (a * 0.94), -1.25, 1.25)
    g = u - k * np.clip(1 - u**2, 0, 1)
    up = sample(U, c + a * g + lean * (YY - BY) / h * K, YY)
    dx = CX - c
    cut = ramp(YY, top + (waist - 0.01) * h, top + waist * h)
    if arms:                                                    # tay buông dài quá hông: giữ nguyên phần ngoài hông
        cut = np.where(YY < top + 0.76 * h, cut * (np.abs(XX - hip - dx - k * a * 0.35) < arms * K), cut)
    up = up * (1 - cut)[..., None]
    sy, sx = np.nonzero(solid(S))
    st = sy.min()
    hs = BY - st
    ymap = BY + (YY - BY) * hs / h
    hip_s = np.median(np.nonzero(solid(S)[int(st + (waist - 0.06) * hs) : int(st + (waist + 0.06) * hs)])[1])
    x = hip_s + (XX - (hip + dx + k * a * 0.35)) / side
    legs = sample(S, x, ymap)
    legs = legs * (YY > top + (waist - 0.08) * h)[..., None]
    if fist:                                                    # nắm đấm vung ngang hông của mặt bên không thuộc về chân
        legs = legs * ~((YY < top + 0.80 * h) & (XX - hip - dx - k * a * 0.35 < -arms * K))[..., None]
    # bàn chân phía xa cao hơn bàn chân phía gần một chút
    far = np.clip((hip + dx - XX) / (6 * K), -1, 1) * ramp(YY, top + 0.7 * h, BY)
    legs = sample(legs, XX, YY + 0.9 * K * np.clip(far, 0, 1))
    return ground(over(up, legs))


def build_beast(move_img, battle_img, cfg, old_sheet, colors=30):
    """-> (8 hàng × 6 ô, số pixel bị cắt)"""
    old = [old_sheet[r * 64 : r * 64 + 64, c * 64 : c * 64 + 64, 3] > 0 for r in range(4) for c in range(6)]
    oh = [np.median([np.ptp(np.nonzero(o.any(1))[0]) + 1 for o in old[r * 6 : r * 6 + 6]]) for r in range(4)]
    cells = split_grid(key_source(move_img, cfg.get("purple", False)), 6, 4)
    sh = [np.median([cells[(r, c)].shape[0] for c in range(6)]) for r in range(4)]
    sw = max(cells[k].shape[1] for k in cells)
    scale = float(np.median([a / b for a, b in zip(oh, sh)])) * K
    scale = min(scale, 62 * K / sw) * cfg.get("size", 1.0)
    fr, batt = load(move_img, battle_img, scale, cfg.get("purple", False))
    rows = {}
    for f in range(6):
        for d, r in (("down", 0), ("left", 1), ("right", 2), ("up", 3)):
            rows[(d, f)] = fr[(r, f)]
    if cfg.get("right") == "flip":                                # hàng phải trong tranh gốc vẽ nhầm quay trái
        for f in range(6):
            rows[("right", f)] = fr[(2, f)] = flip(fr[(1, f)])
    cfg.setdefault("dl", "battle")
    cfg.setdefault("gait", {})
    hs = np.median([np.ptp(np.nonzero(solid(fr[(1, c)]).any(1))[0]) for c in range(6)])
    hf = np.median([np.ptp(np.nonzero(solid(fr[(0, c)]).any(1))[0]) for c in range(6)])
    ws = np.median([np.ptp(np.nonzero(solid(fr[(1, c)]).any(0))[0]) for c in range(6)])
    if cfg["dl"] == "battle":
        b = batt[0]
        k = min((cfg.get("dl_h", 0.36) * hf + (1 - cfg.get("dl_h", 0.36)) * hs) / b.shape[0], cfg.get("dl_w", 0.92) * ws / b.shape[1])
        base = centre(to_work(b, k, k, b.shape[1] / 2))
        for f in range(6):
            g = gait(base, f, **cfg.get("gait", {}))
            rows[("dl", f)] = g
            rows[("dr", f)] = flip(g)
    else:
        for f in range(6):
            rows[("dl", f)] = centre(slant(fr[(1, f)], cfg.get("squeeze", 0.74), cfg.get("slope_d", 0.36)))
            rows[("dr", f)] = flip(centre(slant(flip(fr[(2, f)]), cfg.get("squeeze", 0.74), cfg.get("slope_d", 0.36))))
    for f in range(6):
        for d, S, U in (("ul", fr[(1, f)], fr[(3, f)]), ("ur", flip(fr[(2, f)]), flip(fr[(3, f)]))):
            if cfg.get("ul", "rear") == "rear":
                g = rear(S, U, cfg)
            elif cfg["ul"] == "back":
                g = back_turn(U, S, **cfg.get("back", {}))
            elif cfg["ul"] == "diag":
                g = ground(diag(U, S, True, {"far_arm": False, **cfg["diag"][d]}))
            elif cfg["ul"] == "turn":
                g = turn(U, cfg.get("turn", 0.38))
            else:
                g = slant(S, cfg.get("squeeze", 0.74), cfg.get("slope_u", -0.36))
            g = centre(g)
            rows[(d, f)] = flip(g) if d == "ur" else g
        if cfg.get("ur") == "flip":                              # thân đối xứng: soi gương hướng chéo lên-trái cho sạch
            rows[("ur", f)] = flip(rows[("ul", f)])
    px = [shrink(rows[(d, f)]) for d in ("down", "left", "up", "dl") for f in (0, 3)]
    pal_old = np.unique(old_sheet.reshape(-1, 4)[old_sheet.reshape(-1, 4)[:, 3] > 0][:, :3], axis=0).astype(float)
    pal = build_palette(np.concatenate([p[p[..., 3] > 0][:, :3] for p in px]), colors, pal_old, cfg.get("pull", 0.35))
    sheet, lost = [], 0
    for d in ORDER8:
        line = []
        for f in range(6):
            cell, n = crop_cell(quantize(settle(despeck(shrink(rows[(d, f)]), 14)), pal))
            lost += n
            line.append(cell)
        sheet.append(line)
    return sheet, lost


# chỉnh riêng từng con: dl/ul = cách dựng; hip = vị trí hông (0 giữa thân, 1 mút đuôi) khi đuôi che mất chân sau
_DUO = {"amp": 3.4, "lift": 3.0, "knee": 0.36, "reach": 0.12, "skip": 0.25}      # nhịp bước cho hai chân


def duo(**k):
    g = {**_DUO, **k.pop("gait", {})}
    extra = {d: k.pop(d + "_", {}) for d in ("ul", "ur")}
    return {"ul": k.pop("way", "back"), "dl_h": 0.5, "dl_w": 1.5, "gait": g, "diag": extra, **k}


BEASTS = {
    "aurora_archon_left": duo(gait={"skip": 0.38}),
    "aurora_archon_right": duo(gait={"skip": 0.2}, purple=True),
    "coral_warden": duo(gait={"skip": 0.2}, way="diag", ul_={"lim_b": (99, 10, 0), "lim_s": (11, 99)}, ur_={"lim_s": (10, 99), "lim_b": (10, 99, 0)}),
    "forge_executioner": duo(gait={"skip": 0.3}, way="diag", ul_={"lim_b": (99, 12, 0), "lim_s": (12, 99)}, ur_={"lim_b": (12, 99, 0), "lim_s": (12, 99)}),
    "frost_golem": duo(gait={"skip": 0.1}, back={"arms": 10}),
    "magma_automaton": duo(gait={"skip": 0.1}, back={"arms": 8.5, "k": 0.2, "fist": True}, ur="flip"),
    "moss_sentinel": duo(gait={"skip": 0.1}, back={"arms": 10}),
    "night_stalker": duo(gait={"skip": 0.3}, back={"waist": 0.66}),
    "sun_ushabti": duo(gait={"skip": 0.25}, way="diag", ul_={"lim_b": (99, 8, 0), "lim_s": (9, 99)}, ur_={"lim_b": (8, 99, 0), "lim_s": (9, 99)}),
    "abyss_serpent": {"dl": "slant", "ul": "slant", "squeeze": 0.78},
    "cinder_drake": {"hip": 0.30, "rear_h": 1.1},
    "dune_scorpio": {"ul": "slant"},
    "kraken_spawn": {"ul": "turn", "turn": 0.3, "dl_h": 0.6, "gait": {"amp": 1.6, "lift": 1.4}},
    "luna_kitsune": {"purple": True, "hip": 0.22},
    "snow_prowler": {"hip": 0.42},
    "mirage_raider": {"squeeze": 0.8, "k_rear": 0.62, "rear_dx": -0.1, "rear_h": 0.86, "hip": 0.66},
    "chicken": {"right": "flip", "ul": "slant", "size": 0.96, "slope_u": -0.24},
    "horse": {"purple": True},
    "reef_crab": {"purple": "keep", "ul": "turn", "dl_w": 1.1, "dl_h": 0.7, "gait": {"amp": 1.8, "lift": 1.6}},
    "sea_turtle": {"ul": "slant", "squeeze": 0.84, "slope_u": -0.2, "dl_w": 1.0},
    "snow_owl": {"dl": "slant", "ul": "slant"},
    "red_fox": {"hip": 0.36},
}
