"""Dựng hướng chéo và dáng chạy cho nhân vật hai chân từ tranh 4 hướng vẽ tay.

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py gustave_blade
"""

from __future__ import annotations

import numpy as np

from movement8_core import (BY, CX, K, WH, WW, build_palette, crop_cell, despeck, dilate, drop_ground_lines, grid,
                            key_source, label, opening, over, quantize, sample, settle, shrink, smooth, snap555, span, split_grid,
                            to_work)

XX, YY = grid()


def flip(p: np.ndarray) -> np.ndarray:
    # CX nằm giữa khổ nên lật ngang giữ nguyên mốc
    return p[:, ::-1]


def solid(p: np.ndarray) -> np.ndarray:
    return p[..., 3] > 0.5


def body_of(p: np.ndarray, lim=None, r: int = 5):
    """(mặt nạ thân, mặt nạ vũ khí). Thân = phần dày nhất; vũ khí = mảnh mảnh nhô xa khỏi thân,
    cộng mọi thứ vượt quá `lim` = (trái, phải) pixel game tính từ trục đầu."""
    m = solid(p)
    op = opening(m, r)
    lab, n = label(op)
    if n == 0:
        return m, np.zeros_like(m)
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 0
    big = int(area.argmax())
    keep = lab == big
    ys = np.nonzero(keep.any(1))[0]
    # chân tách rời thân khi mở hình: giữ mọi mảng to nằm thẳng dưới thân
    xs = np.nonzero(keep.any(0))[0]
    for i in range(1, n + 1):
        if i == big or area[i] < 60:
            continue
        yy, xx = np.nonzero(lab == i)
        if yy.max() >= BY - 4 * K and xs[0] - 4 * K <= xx.mean() <= xs[-1] + 4 * K and yy.min() > ys[0] + 0.5 * (BY - ys[0]):
            keep |= lab == i
    rest = m & ~dilate(keep, 4)
    lab2, n2 = label(rest)
    weapon = np.zeros_like(m)
    for i in range(1, n2 + 1):
        c = lab2 == i
        yy, xx = np.nonzero(c)
        if len(yy) < 90:
            continue
        if max(np.ptp(yy), np.ptp(xx)) >= 8 * K:
            weapon |= c
    if lim:
        ax, top = core_of(m)
        hh = BY - top
        wide = (lim[2] if len(lim) > 2 else 3.5) * K * (YY < top + 0.30 * hh)                  # ở tầm đầu nới rộng để không cắt nhầm tóc
        outx = ((XX < ax - lim[0] * K - wide) | (XX > ax + lim[1] * K + wide)) & (YY < top + (lim[3] if len(lim) > 3 else 0.80) * hh)
        outx |= YY < top - 1.5 * K
        weapon |= m & outx
        # phần thừa dưới gối dính liền với vũ khí
        lab3, n3 = label((weapon | rest) & m)
        for i in range(1, n3 + 1):
            c = lab3 == i
            if (c & weapon).sum() > 60:
                weapon |= c
        keep &= ~weapon
    return keep, weapon


def core_of(m):
    """(trục đầu, đỉnh đầu) tính từ phần thật dày, bỏ qua giáo, gậy, cung."""
    op = opening(m, 8)
    lab, n = label(op)
    if n == 0:
        op = m
        lab, n = label(op)
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 0
    k = lab == int(area.argmax())
    ys = np.nonzero(k.any(1))[0]
    top = int(ys[0])
    hh = BY - top
    xs = np.nonzero(k[top : top + int(0.15 * hh)])[1]
    return float(np.median(xs)), top


def spans_of(body: np.ndarray, n: int = 5):
    l, r = span(body)
    ok = ~np.isnan(l)
    ys = np.nonzero(ok)[0]
    top, bot = int(ys[0]), int(ys[-1]) + 1
    ls, rs = smooth(l, n), smooth(r, n)
    return ls, rs, top, bot


def ramp(v, a, b):
    return np.clip((v - a) / (b - a), 0, 1)


def row_map(p: np.ndarray, src_marks, dst_marks) -> np.ndarray:
    """Nắn dọc: các mốc y của p chuyển về mốc đích."""
    y = np.arange(WH, dtype=float)
    ysrc = np.interp(y, dst_marks, src_marks)
    ysrc = np.where(y < dst_marks[0], src_marks[0] + (y - dst_marks[0]), ysrc)
    ysrc = np.where(y > dst_marks[-1], src_marks[-1] + (y - dst_marks[-1]), ysrc)
    return sample(p, XX, np.repeat(ysrc[:, None], WW, 1))


def neck_of(body: np.ndarray, top: int) -> float:
    """Hàng cổ: chỗ bề ngang hẹp nhất trong khoảng 18–36% chiều cao."""
    l, r = span(body)
    w = smooth(r - l, 3)
    h = BY - top
    a, b = int(top + 0.2 * h), int(top + 0.36 * h)
    return float(a + int(np.argmin(w[a:b] + 0.12 * np.abs(np.arange(a, b) - (top + 0.29 * h)))))


def dp_path(cost: np.ndarray, y0: int, y1: int, step: int = 2) -> np.ndarray:
    """Đường nối dọc rẻ nhất qua bảng chi phí."""
    acc = cost.copy()
    for y in range(y0 + 1, y1):
        p = acc[y - 1]
        best = np.minimum(p, np.minimum(np.roll(p, 1), np.roll(p, -1)))
        if step > 1:
            best = np.minimum(best, np.minimum(np.roll(p, 2), np.roll(p, -2)) + 0.05)
        acc[y] = cost[y] + best
    path = np.zeros(cost.shape[0], int)
    x = int(np.argmin(acc[y1 - 1]))
    path[y1 - 1 :] = x
    for y in range(y1 - 2, y0 - 1, -1):
        lo, hi = max(0, x - step), min(cost.shape[1], x + step + 1)
        x = lo + int(np.argmin(acc[y, lo:hi]))
        path[y] = x
    path[:y0] = path[y0]
    return path


def axis_of(body, top, neck) -> float:
    """Trục đứng của nhân vật: tâm ngang của đầu."""
    xs = np.nonzero(body[int(top) : int(neck)])[1]
    return float(xs.mean()) if len(xs) else float(CX)


def align(F, S):
    """Nắn F và S về cùng mốc dọc (đỉnh đầu, cổ, chân)."""
    bf, _ = body_of(F)
    bs, _ = body_of(S)
    ftop, stop = core_of(solid(F))[1], core_of(solid(S))[1]
    bf &= YY >= ftop
    bs &= YY >= stop
    fn, sn = neck_of(bf, ftop), neck_of(bs, stop)
    top = round((ftop + stop) / 2)
    nk = (fn - ftop) / (BY - ftop) * 0.5 + (sn - stop) / (BY - stop) * 0.5
    neck = top + nk * (BY - top)
    marks = [top, neck, BY]
    return row_map(F, [ftop, fn, BY], marks), row_map(S, [stop, sn, BY], marks), top, neck


def fill_holes(p, zone, limit=45):
    """Lấp lỗ thủng nhỏ bên trong vùng đầu (sinh ra ở đường nối)."""
    lab, n = label(~solid(p))
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 10**6
    hole = (area < limit)[lab] & ~solid(p) & zone
    if hole.any():
        out = p.copy()
        y, x = np.nonzero(hole)
        acc = np.zeros((len(y), 4))
        for dy, dx in ((0, -4), (0, 4), (-4, 0), (4, 0), (-6, -6), (-6, 6)):
            v = p[np.clip(y + dy, 0, WH - 1), np.clip(x + dx, 0, WW - 1)]
            acc += v * v[:, 3:4]
        acc /= np.maximum(acc[:, 3:4], 1e-6)
        acc[:, :3] *= 0.8
        out[y, x] = acc
        return out
    return p


def diag(F: np.ndarray, S: np.ndarray, back: bool, opt: dict) -> np.ndarray:
    """F = mặt trước (hoặc sau), S = mặt bên quay TRÁI. Trả về nhìn chéo trái.

    Đầu: lấy từ F, đẩy ngũ quan về phía nhìn, phần gáy lấy từ S. Ngực/lưng: F và S chiếu lên mặt trụ rồi nối
    theo đường ít lệch màu nhất. Từ hông xuống: chỉ dùng S (thu ngang, xiên theo phối cảnh) để chân không bị nhân đôi.
    """
    F, S, top, neck = align(F, S)
    lim_f = opt.get("lim_b" if back else "lim_f")
    bf, wf = body_of(F, lim_f)
    bs, ws = body_of(S, opt.get("lim_s"))
    Fc, Sc = F.copy(), S.copy()
    Fc[dilate(wf, 2)] = 0
    Sc[dilate(ws, 2 if opt.get("weapon", "S") == "S" else opt.get("erase", 13))] = 0
    fl, fr, _, _ = spans_of(bf)
    sl, sr, _, _ = spans_of(bs)
    arm = opt.get("arm_cut", 0.78)
    if arm:                                   # giấu cánh tay phía xa: mép F không vượt quá bề ngang vai
        ax = axis_of(bf, top, neck)
        ysh = slice(int(neck + 0.04 * (BY - top)), int(neck + 0.16 * (BY - top)))
        if not back:
            fl = np.maximum(fl, ax - arm * (ax - np.nanmin(fl[ysh])))
        else:
            fr = np.minimum(fr, ax + arm * (np.nanmax(fr[ysh]) - ax))
    h = BY - top
    yv = np.arange(WH, dtype=float)
    ty = (yv - top) / h
    head = 1 - ramp(yv, neck - 0.015 * h, neck + 0.035 * h)      # 1 = đầu, 0 = thân
    waist = opt.get("waist", 0.52)
    legs = ramp(ty, waist - 0.04, waist + 0.16)                   # 0 = ngực, 1 = chân
    fc, a = (fl + fr) / 2, (fr - fl) / 2
    sc, b = (sl + sr) / 2, (sr - sl) / 2
    # đầu trong mặt bên: bỏ phần tóc bay phía sau khỏi bề dày
    b_head = np.minimum(b, a * 1.12)
    b = b * (1 - head) + b_head * head
    sc = sc * (1 - head) + (sl + b_head) * head
    sr_eff = sc + b

    yaw = np.radians(opt.get("yaw", 50))
    c, s = np.cos(yaw), np.sin(yaw)
    # tâm trục: đầu và thân đi theo cùng một trục để không lệch cổ
    cen = CX + c * (fc - CX) + s * (sc - CX)
    half = np.sqrt((a * c) ** 2 + (b * s) ** 2)
    half_head = 0.5 * a + 0.5 * b_head
    half = half * (1 - head) + half_head * head
    kx = opt.get("stride", 0.86)
    half_l = np.maximum(b * kx, np.minimum(half, b * 1.02))
    cen_l = CX + (sc - CX) * 0.8
    half_s = half * (1 - legs) + half_l * legs
    cen_s = cen * (1 - legs) + cen_l * legs
    cen, half, cen_s, half_s = (smooth(v, 5) for v in (cen, half, cen_s, half_s))

    # ---- chiếu F
    k = opt.get("turn", 0.40) * (-1 if back else 1)
    uf = (XX - cen[:, None]) / half[:, None]
    ufc = np.clip(uf, -1, 1)
    delta = np.arctan2(s * b, c * a)[:, None]
    if not back:
        th = np.arcsin(ufc) + delta
        gx = np.sin(np.clip(th, -np.pi / 2, np.pi / 2))
    else:
        th = np.arcsin(ufc) - delta
        gx = np.sin(np.clip(th, -np.pi / 2, np.pi / 2))
    gh = ufc + k * (1 - ufc**2)
    g = gx * (1 - head[:, None]) + gh * head[:, None]
    xf = fc[:, None] + a[:, None] * g + np.maximum(uf - 1, 0) * half[:, None] + np.minimum(uf + 1, 0) * half[:, None]
    IF = sample(Fc, xf, YY)
    # cánh tay phía xa: một mảng cứng (kèm vũ khí nếu tay đó cầm), nằm dưới thân
    y_sh = int(neck + 0.10 * h)
    if not back:
        keep_f = uf > -1.04
        far_x = XX < (fc - a)[:, None] + 1
        far_dx = float(np.mean((cen - half - fc + a)[y_sh : y_sh + 5 * K])) + opt.get("arm_in", 0.6) * K
    else:
        keep_f = uf < 1.04
        far_x = XX > (fc + a)[:, None] - 1
        far_dx = float(np.mean((cen + half - fc - a)[y_sh : y_sh + 5 * K])) - opt.get("arm_in", 0.6) * K
    keep_f = keep_f | (head[:, None] > 0.5)
    IF = IF * keep_f[..., None]
    arm_layer = None
    if opt.get("far_arm", True):
        arm_src = (F if opt.get("weapon", "S") == "F" or opt.get("far_keep") else Fc) * (far_x & (head[:, None] < 0.5) & (ty[:, None] < 0.92))[..., None]
        if opt.get("weapon", "S") == "F":
            arm_src = over(arm_src, F * dilate(wf, 4)[..., None])
        else:
            arm_src = arm_src * (ty[:, None] < waist + 0.16)[..., None]
        arm_layer = sample(arm_src, XX - far_dx, YY + opt.get("arm_up", 0.8) * K)

    # ---- chiếu S: giữ cứng (không kéo giãn) để bàn tay, hoạ tiết không bị bẹt
    ks = opt.get("k_side", 0.88)
    us = (XX - cen_s[:, None]) / half_s[:, None]
    if not back:
        edge_t, edge_s = cen + half, sr_eff                       # bám mép phải (lưng)
        u0 = opt.get("head_seam", 0.22)
    else:
        u1 = opt.get("head_seam_back", -0.15)
        cut = b * opt.get("cheek", 0.74) * head + b * opt.get("front_cut", 0.22) * (1 - head)
        edge_t, edge_s = cen - half, sl + cut                     # bám mép trái, giấu bớt phần mặt
    kk = ks * (1 - head) + opt.get("k_head", 1.0) * head
    cen_t = edge_t - kk * (edge_s - sc)                           # nơi trục S rơi xuống ở phần thân trên
    cen_mix = smooth(cen_t * (1 - legs) + cen_l * legs, 6)
    kk = smooth(kk * (1 - legs) + kx * legs, 6)
    xs = sc[:, None] + (XX - cen_mix[:, None]) / kk[:, None]
    lg = legs[:, None]
    half_s = b * kk
    cen_s = cen_mix
    sw = ramp(ty, waist + 0.10, 0.90)[:, None]
    feet = solid(S)[int(BY - 0.12 * h) : BY]
    fx = np.nonzero(feet.any(0))[0]
    reach = min(np.ptp(fx) * 0.5 * kx, 13 * K) if len(fx) else 0
    sh = opt.get("shear", 0.26) * (-1 if back else 1)
    mid = CX + ((fx[0] + fx[-1]) / 2 - sc[BY - 4]) * kx + (cen_s[BY - 4] - CX) if len(fx) else CX
    far = np.clip((XX - mid) / (5 * K), -1, 1)
    far = (far + 1) if not back else (far - 1)                    # chỉ nhấc bàn chân ở xa, chân gần giữ mốc đất
    ys = YY + sh * reach * sw * far
    IS = sample(Sc, xs, ys)
    low = np.nonzero((IS[..., 3] > 0.5).sum(1) >= 3)[0]
    if len(low) and BY - 1 - low[-1] > 0:                         # chân trụ phải chạm mốc đất: duỗi chân, không hạ cả người
        IS = sample(Sc, xs, ys - (BY - 1 - low[-1]) * sw)
    if back:
        IS = IS * ((xs >= (edge_s - 1.5)[:, None]) | (lg > 0.3))[..., None]

    # ---- đường nối
    cost = np.abs(IF - IS).sum(2)
    if not back:
        ang = np.radians(opt.get("seam", 42))
        u_seam = np.sin(np.clip(ang - delta[:, 0], -1.4, 1.4))
        u_seam = u_seam * (1 - head) + (u0 + 0.06) * head
        x_t = cen + half * u_seam
        x_t = x_t * (1 - legs) + (cen - half * 1.6) * legs
    else:
        ang = np.radians(opt.get("seam_back", 42))
        u_seam = -np.sin(np.clip(ang - delta[:, 0], -1.4, 1.4))
        u_seam = u_seam * (1 - head) + (u1 - 0.04) * head
        x_t = cen + half * u_seam
        x_t = x_t * (1 - legs) + (cen + half * 1.6) * legs
    x_t = smooth(x_t, 6)
    band = opt.get("band", 2.4) * K
    dist = np.abs(XX - x_t[:, None])
    cost = cost + 0.01 * dist + (dist > band) * 1e3
    path = smooth(dp_path(cost, int(top), BY, 4).astype(float), 1)
    w = np.clip((XX - path[:, None]) / 1.6 + 0.5, 0, 1)[..., None]     # 1 = bên phải đường nối
    w_s = w if not back else 1 - w
    out = IF * (1 - w_s) + IS * w_s
    out = np.where((lg >= 0.999)[..., None], IS, out)
    if opt.get("debug"):
        return out, IF, IS

    out = fill_holes(out, (YY > top) & (YY < neck + 0.12 * h))
    # ---- chân xa khi đứng yên
    if opt.get("far_leg"):
        k0 = top + opt["far_leg"] * h
        lay = out * (YY >= k0)[..., None]
        dx, dy = (2.6 * K, -1.6 * K) if back else (-2.6 * K, -1.6 * K)
        lay = sample(lay, XX - dx, YY - dy)
        lay[..., :3] *= 0.7
        out = over(out, lay)
    # ---- vũ khí: giữ nguyên hình, chỉ dời cả mảng theo chỗ nối với thân
    src = opt.get("weapon", "S")
    if src == "S" and ws.any():
        for m, y0, x0 in weapon_parts(ws, bs):
            if x0 < sc[y0] and not back:
                dx = (cen - half)[y0] - sl[y0] + 0.6 * K
            else:
                e = sl[y0] if x0 < sc[y0] else sr[y0]
                dx = cen_s[y0] + (e - sc[y0]) * kk[y0] - e
            dx += opt.get("weapon_dx", 0) * K
            piece = sample(S * dilate(m, 4)[..., None], XX - dx, YY - opt.get("weapon_dy", 0) * K)
            under = opt.get("weapon_under", x0 > sc[y0] and not back)
            out = over(out, piece) if under else over(piece, out)
    if arm_layer is not None:
        out = over(out, arm_layer)
    if opt.get("near_piece"):                                     # vật to ở phía gần (khiên) lấy nguyên từ F
        n0 = opt["near_piece"] * K
        axf = axis_of(bf, top, neck)
        m = solid(F) & ((XX > axf + n0) if not back else (XX < axf - n0)) & (ty[:, None] < 0.86)
        dx = ((cen + half) if not back else (cen - half))[y_sh] - ((fc + a) if not back else (fc - a))[y_sh]
        out = over(sample(F * m[..., None], XX - dx - opt.get("near_dx", 0) * K, YY), out)
    # cùng chiều cao với mặt bên để không nhảy cỡ khi đổi hướng
    if out[..., 3].any():
        have, want = BY - core_of(solid(out))[1], BY - 0.5 * (core_of(solid(S))[1] + top)
        kf = np.clip(want / have, 0.90, 1.12)
        if opt.get("fit", True) and abs(kf - 1) > 0.004:
            out = sample(out, XX, BY + (YY - BY) / kf)
    return out


def weapon_parts(w, body):
    lab, n = label(dilate(w, 3))
    for i in range(1, n + 1):
        m = lab == i
        if not (m & w).any():
            continue
        near = m & dilate(body, 9)
        yy, xx = np.nonzero(near if near.any() else m)
        yield m, int(np.median(yy)), float(np.median(xx))


# ------------------------------------------------------------------ nạp khung từ tranh gốc


def load_frames(src_img, T: float, states, purple=False, nrows=8) -> dict:
    """{(trạng thái, hướng4, khung): ảnh khổ làm việc}. `states`: {'idle': [4 hàng], 'walk': [4 hàng]};
    mỗi hàng là số thứ tự trong tranh gốc, hoặc (số, 'flip'), hoặc (số, [cột...])."""
    src = key_source(src_img, purple)
    cells = split_grid(src, 6, nrows)
    cells = {k: drop_ground_lines(v) for k, v in cells.items()}
    info = {}
    for k, p in cells.items():
        m = p[..., 3] > 0
        op = opening(m, max(4, round(p.shape[0] * 0.05)))
        lab, n = label(op)
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 0
        keep = lab == int(area.argmax())
        ys = np.nonzero(keep.any(1))[0]
        hh = p.shape[0]
        top = max(0, int(ys[0]))
        part = keep[top : top + int((hh - top) * 0.62)]
        headp = keep[top : top + int((hh - top) * 0.26)]
        ax = 0.5 * np.nonzero(part)[1].mean() + 0.5 * np.nonzero(headp)[1].mean()
        info[k] = (hh - top, ax)
    out = {}
    scale = {}
    plan = {}
    for st, rows in states.items():
        for d, r in enumerate(rows):
            flip_ = False
            cols = list(range(6))
            if isinstance(r, tuple):
                r, how = r
                if how == "flip":
                    flip_ = True
                else:
                    cols = list(how)
            plan[(st, d)] = (r, flip_, cols)
            scale[(st, d)] = float(np.median([info[(r, c)][0] for c in cols]))
    ref = float(np.median(list(scale.values())))
    for (st, d), (r, flip_, cols) in plan.items():
        sy = T * K / scale[(st, d)]
        s0 = T * K / ref
        # hàng vẽ lệch tỉ lệ nhiều: bớt lệch bề ngang để đầu không to nhỏ giữa các hướng
        sx = sy if abs(np.log(sy / s0)) < 0.06 else float(np.sqrt(sy * s0))
        ax_med = np.median([info[(r, c)][1] for c in cols])
        for f, c in enumerate(cols):
            p = cells[(r, c)]
            q = to_work(p, sx, sy, info[(r, c)][1])
            out[(st, d, f)] = flip(q) if flip_ else q
    return out


DIAG = {"dl": (0, 1, False, False), "ul": (3, 1, True, False), "ur": (3, 2, True, True), "dr": (0, 2, False, True)}
ORDER8 = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")
CARD = {"down": 0, "left": 1, "right": 2, "up": 3}


def eight(fr: dict, st: str, f: int, cfg: dict) -> dict:
    """8 hướng của một khung."""
    out = {k: fr[(st, i, f)] for k, i in CARD.items()}
    base = dict(cfg.get("all", {}))
    base.update(cfg.get(st, {}))
    if st == "idle":
        base.setdefault("far_leg", 0.84)
    for k, (fi, si, back, mir) in DIAG.items():
        opt = dict(base)
        opt.update(cfg.get("back" if back else "front", {}))
        opt.update(cfg.get(k, {}))
        F, S = fr[(st, fi, f)], fr[(st, si, f)]
        if mir:
            F, S = flip(F), flip(S)
        g = diag(F, S, back, opt)
        out[k] = flip(g) if mir else g
    return out


# ------------------------------------------------------------------ dáng chạy từ dáng đi

RUN_PHASE = (0.0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6)
VEC = {"down": (0, 1), "dl": (-0.75, 0.66), "left": (-1, 0), "ul": (-0.75, -0.66), "up": (0, -1), "ur": (0.75, -0.66), "right": (1, 0), "dr": (0.75, 0.66)}


def lead_side(frames, ax=CX) -> tuple:
    """Chân nào đang co (−1 trái, +1 phải) ở từng khung, suy từ bàn chân cao thấp của dáng đi."""
    diff = []
    for p in frames:
        m = solid(p)[BY - 14 * K : BY]
        def foot(a):
            rows = np.nonzero(a.sum(1) >= 2)[0]
            return int(rows[-1]) if len(rows) else 0
        diff.append(np.clip(foot(m[:, ax:]) - foot(m[:, :ax]), -12, 12))
    best = max(range(6), key=lambda o: sum(-d * (1 if (f - o) % 6 < 3 else -1) for f, d in enumerate(diff)))
    return tuple(1 if (f - best) % 6 < 3 else -1 for f in range(6))


def hem_of(p):
    """Hàng mép dưới của áo: nơi bề ngang tụt mạnh nhất trong khoảng 76–88% chiều cao."""
    m = solid(p)
    top = core_of(m)[1]
    h = BY - top
    l, r = span(m)
    w = smooth(r - l, 3)
    ys = np.arange(int(top + 0.76 * h), int(top + 0.88 * h))
    return int(ys[int(np.argmax(w[ys - 5] - w[np.minimum(ys + 5, WH - 1)]))])


def run_legs(p, rest, d: str, f: int, side: int, hem: int):
    """Chạy thẳng lên/xuống: thay cặp chân của dáng đi bằng chân trụ + chân co, cắt từ dáng đứng."""
    m = solid(rest)
    ax, top = core_of(m)
    h = BY - top
    foot = m[BY - 5 * K : BY - K].any(0)
    foot[: int(ax - 13 * K)] = foot[int(ax + 13 * K) :] = False
    z = np.diff(np.pad(foot.astype(int), 1))
    runs = [(a, b) for a, b in zip(np.nonzero(z == 1)[0], np.nonzero(z == -1)[0]) if b - a >= 3 * K]
    left = [(a, b) for a, b in runs if (a + b) / 2 < ax]
    right = [(a, b) for a, b in runs if (a + b) / 2 >= ax]
    if left and right and left[0][0] > ax - 12 * K and right[-1][1] < ax + 12 * K:
        lo, hi, cut = left[0][0], right[-1][1], (left[-1][1] + right[0][0]) / 2
    elif runs:
        lo, hi = runs[0][0], runs[-1][1]
        cut = (lo + hi) / 2
    else:
        return None
    y0 = hem - 6 * K
    legs = {-1: (XX >= lo - 1) & (XX < cut) & (YY >= y0), 1: (XX >= cut) & (XX <= hi) & (YY >= y0)}
    ax_p = core_of(solid(p))[0]
    phase = f % 3
    out = p.copy()
    out[(YY > hem) & (np.abs(XX - ax_p) < max(hi - ax, ax - lo) + 1.5 * K)] = 0
    # chân trụ gần trục, chân co lùi sau: ngắn lại và tối hơn
    sup = legs[-side]
    mid = {s: (np.nonzero(foot & (XX[0] >= lo) & (XX[0] < cut))[0] if s < 0 else np.nonzero(foot & (XX[0] >= cut) & (XX[0] <= hi))[0]).mean() for s in (-1, 1)}
    tx = {-side: ax_p - side * (2.6, 1.8, 2.4)[phase] * K, side: ax_p + side * (3.0, 3.6, 3.2)[phase] * K}
    lift = (4.6, 7.0, 5.4)[phase] * K if d == "down" else (6.2, 7.4, 5.0)[phase] * K
    s_layer = sample(rest * sup[..., None], XX - tx[-side] + mid[-side], YY)
    length = BY - y0
    k = (length - lift) / length
    l_layer = sample(rest * legs[side][..., None], mid[side] + (XX - tx[side]) / (0.94 if d == "down" else 1.0), y0 + (YY - y0) / k)
    l_layer[..., :3] *= 0.72 if d == "down" else 0.9
    under = over(s_layer, l_layer) if d == "down" else over(l_layer, s_layer)
    return over(out, under)


def run_pose(p: np.ndarray, d: str, f: int, opt: dict) -> np.ndarray:
    """Biến khung đi thành khung chạy: nghiêng theo hướng, sải dài, nhún, vạt áo/tóc kéo về sau."""
    vx, vy = VEC[d]
    body, weapon = body_of(p, opt.get("lim"))
    l, r, top, _ = spans_of(body)
    h = BY - top
    ph = 2 * np.pi * RUN_PHASE[f]
    bounce = (0.0, 1.0, 0.4, 0.0, 1.0, 0.4)[f]                       # 1 = bật người, 0 = chạm đất
    ty = np.clip((YY - top) / h, -0.2, 1)
    up = 1 - ty
    ax = float(np.mean((l + r)[top : top + int(0.5 * h)]) / 2)
    hip = top + 0.60 * h
    # 1. nhún: chạm đất thì gối khuỵu, bật thì duỗi
    squash = 1 + opt.get("bounce", 0.045) * (bounce - 0.55) * (1 if vx else 0.3)
    if vx and vy:
        squash -= 0.015
    y = BY + (YY - BY) / squash
    x = XX.copy()
    # 2. nghiêng thân
    lean = opt.get("lean", 5.2) * K * vx * np.clip(1 - (y - top) / h, 0, 1.1) ** 1.15
    x = x - lean
    # 3. sải chân
    w = ramp((y - hip) / (BY - hip), 0.05, 0.75)
    if vx:
        k = 1 + (opt.get("stride_run", 0.34) * abs(vx)) * w
        x = ax + (x - ax) / k
    if vy:
        # chạy dọc màn hình: gối co cao luân phiên, hai tay vung trái dấu, đầu cúi, vạt áo xoè
        av = abs(vy)
        side = opt.get("lead", (1, 1, 1, -1, -1, -1))[f]
        push = (0.65, 1.0, 0.75)[f % 3]
        # đường hông thu lại: thân trên thấp xuống khi chạm đất (chỉ khi chạy thẳng)
        if not vx:
            crouch = (2.6, 0.2, 1.4)[f % 3] * K
            y = y - crouch * np.clip(up / 0.42, 0, 1)
            x = x - side * 1.3 * K * np.clip(up - 0.3, 0, 0.5) / 0.5 * push
            q = run_legs(p, opt["rest"], d, f, side, opt["hem"]) if "rest" in opt else None
            if q is not None:
                p = q
        lift = opt.get("knee_run", 5.6) * K * av ** 2 * push if vx else 0
        on = np.clip(side * (x - ax) / (1.2 * K) + 0.2, 0, 1)
        kn = ramp((y - hip) / (BY - hip), 0.10, 1.0)
        y = y + lift * on * kn
        half = 0.5 * (r - l)[int(top + 0.42 * h)]
        out = np.abs(x - ax)
        rows_ = ramp(up, 0.30, 0.45) * ramp(1 - up, 0.27, 0.36)
        far_ = np.clip((out - half - 0.5 * K) / (2 * K), 0, 1) * ramp(1 - up, 0.27, 0.36)
        arm = np.clip((out - half * 0.55) / (3.5 * K), 0, 1) * np.maximum(rows_, far_)
        sg = np.sign(x - ax) * side
        y = y + sg * opt.get("arm_run", 3.6) * K * arm * av ** 2 * push * -1
        x = x + np.sign(x - ax) * 1.4 * K * arm * av ** 2 * push * np.maximum(-sg, 0)
        hem = ramp(1 - up, 0.5, 0.72) * ramp(up, 0.10, 0.2)
        x = ax + (x - ax) / (1 + 0.16 * av * hem)
        y = y + 1.4 * K * av * hem * np.clip(out / (7 * K), 0, 1.2)
    # 4. vạt áo, tóc kéo về sau
    if vx:
        back = np.clip(-np.sign(vx) * (x - ax) / (9 * K), 0, 1.6)
        tail = back * ramp(ty, 0.05, 0.2) * (1 - 0.65 * w)
        flap = 0.75 + 0.25 * np.sin(ph * 2 + (y - top) / (7 * K))
        x = x + np.sign(vx) * tail * opt.get("drag", 3.4) * K * flap * abs(vx)
        y = y + tail * opt.get("drag_up", 1.6) * K * flap * abs(vx)
    if not weapon.any():
        return sample(p, x, y)
    # vũ khí dời nguyên mảng theo bàn tay, không bị uốn cong
    bare = p.copy()
    bare[dilate(weapon, 2)] = 0
    out_ = sample(bare, x, y)
    for m, y0, x0 in weapon_parts(weapon, body):
        x0 = int(np.clip(x0, 0, WW - 1))
        dx, dy = (XX - x)[y0, x0], (YY - y)[y0, x0]
        out_ = over(out_, sample(p * dilate(m, 2)[..., None], XX - dx, YY - dy))
    return out_


# ------------------------------------------------------------------ ghép sheet


def finish(p: np.ndarray, pal: np.ndarray):
    return quantize(settle(despeck(shrink(p))), pal)


def palette_for(fr: dict, n: int, old=None, pull: float = 0.0, keys=None):
    px = []
    for k in keys or [("idle", d, 0) for d in range(4)] + [("walk", d, 2) for d in range(4)]:
        sh = shrink(fr[k])
        px.append(sh[sh[..., 3] > 0][:, :3])
    return build_palette(np.concatenate(px), n, old, pull)


def build_human(src_img, cfg: dict, old_pal=None, work_hook=None, colors=30):
    """-> (24 hàng × 6 ô uint8, số pixel bị cắt). `work_hook(ảnh, hướng, trạng thái, khung)`: chỉnh thêm ở khổ làm việc (NPC)."""
    fr = load_frames(src_img, cfg.get("T", 52), cfg.get("states", {"idle": [0, 1, 2, 3], "walk": [4, 5, 6, 7]}), cfg.get("purple", False))
    if cfg.get("pre"):
        fr = {k: cfg["pre"](v, k) for k, v in fr.items()}
    pal = palette_for(fr, colors, old_pal, cfg.get("pull", 0.35))
    if cfg.get("extra"):
        pal = np.unique(np.concatenate([pal, snap555(np.array(cfg["extra"], float))]), axis=0).astype(float)
    rows, lost = {}, 0
    for f in range(6):
        for d, g in eight(fr, "walk", f, cfg).items():
            rows[("walk", d, f)] = g
    for d, g in eight(fr, "idle", 0, {**cfg, "idle": {**cfg.get("idle", {}), "far_leg": 0}}).items():
        rows[("idle", d, 0)] = g
    # nạp muộn: hai file dưới dùng hàm của file này
    from movement8_gait import Marks, breathe, pose, stand
    from movement8_stride import FRONT, front_step, steady

    hook = work_hook or (lambda g, d, st, f: g)
    done = {}
    for d in ORDER8:
        base = hook(rows[("idle", d, 0)], d, "idle", 0)
        opt = {**cfg.get("gait", {}), **cfg.get("gait_" + d, {})}
        mk = Marks(base, d, opt)
        still = stand(base, mk, opt)
        done[("idle", d)] = [finish(breathe(still, mk, f), pal) for f in range(6)]
        if d in FRONT:
            # nhìn trước/sau: tranh gốc gần như không bước -> dựng từ dáng đứng, nhấc chân luân phiên
            for st in ("walk", "run"):
                done[(st, d)] = [front_step(finish(pose(base, mk, st, f, opt), pal), mk, st, f) for f in range(6)]
            continue
        # nhìn ngang/chéo: giữ dáng chân, thân, độ nghiêng của tranh gốc; chỉ neo đầu, chống sôi, thêm khung bay
        walk = [rows[("walk", d, f)] for f in range(6)]
        more = {"lead": lead_side(walk), **cfg.get("run", {}), **cfg.get("run_" + d, {})}
        run = [run_pose(walk[f], d, f, more) for f in range(6)]
        for st, frames in (("walk", walk), ("run", run)):
            done[(st, d)] = [g for g, _ in steady([finish(hook(g, d, st, f), pal) for f, g in enumerate(frames)], st, d)]
    sheet = []
    for st in ("idle", "walk", "run"):
        for d in ORDER8:
            line = []
            for g in done[(st, d)]:
                cell, n = crop_cell(g)
                lost += n
                line.append(cell)
            sheet.append(line)
    return sheet, lost


def build_walker(src_img, cfg: dict, old_sheet, colors=30):
    """Đơn vị chỉ có dáng đi (tướng gác cửa hai chân): tranh gốc 6×4 -> (8 hàng × 6 ô, số pixel bị cắt)."""
    old = [np.ptp(np.nonzero((old_sheet[r * 64 : r * 64 + 64, :, 3] > 0).any(1))[0]) + 1 for r in range(4)]
    T = cfg.get("T", min(55, float(np.median(old))))
    fr = load_frames(src_img, T, {"walk": [0, 1, 2, 3]}, cfg.get("purple", False), 4)
    flat = old_sheet.reshape(-1, 4)
    pal = palette_for(fr, colors, np.unique(flat[flat[:, 3] > 0][:, :3], axis=0).astype(float), cfg.get("pull", 0.35), [("walk", d, f) for d in range(4) for f in (0, 3)])
    rows, lost = {}, 0
    for f in range(6):
        for d, g in eight(fr, "walk", f, cfg).items():
            rows[(d, f)] = g
    sheet = []
    for d in ORDER8:
        line = []
        for f in range(6):
            q = np.roll(finish(rows[(d, f)], pal), cfg.get("nudge", {}).get(d, 0), axis=1)      # nhích cả hàng để vũ khí dài không cụt
            cell, n = crop_cell(q)
            lost += n
            line.append(cell)
        sheet.append(line)
    return sheet, lost
