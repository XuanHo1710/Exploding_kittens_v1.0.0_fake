"""Thổi hồn vào dáng đi 8 hướng của quái, thú, Gác Cổng, Trùm: lấy chính hình đã có, tách chân, thân, đầu, đuôi rồi cho
từng phần chuyển động theo dạng cơ thể. Làm ở đúng cỡ pixel game, chỉ dời nguyên điểm ảnh, không pha màu mới.

Dạng cơ thể (FORMS):
    quad    bốn chân: chân trước, chân sau bước chéo nhau, thân nhún, đầu gật, đuôi lắc;
    biped   hai chân: bước rõ, nhấc gót, thân nhún, vai lắc theo nhịp;
    heavy   Trùm to: như hai chân nhưng dậm nặng (thân sụp xuống lúc chạm đất rồi mới nhô lên);
    many    nhiều chân (cua, bọ cạp, nhện): chân so le, nhấc thấp, nhịp nhanh;
    robe    áo dài che chân: thân nhún, gấu áo đung đưa;
    serpent rắn, sinh vật dài: thân uốn sóng chạy dọc người;
    wings   đã đập cánh sẵn: giữ khung gốc, chỉ thêm nhịp nhún thân;
    keep    giữ nguyên khung gốc.

Không chạy trực tiếp. build_movement8.py gọi animate() sau khi dựng sheet, ví dụ:
    python3 tools/expedition/build_movement8.py gale_wolf
"""

from __future__ import annotations

import numpy as np

DIRS = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")
# hướng nhìn trên màn hình (x sang phải, y xuống dưới)
FACE = {"down": (0, 1), "dl": (-1, 1), "left": (-1, 0), "ul": (-1, -1), "up": (0, -1), "ur": (1, -1), "right": (1, 0), "dr": (1, 1)}
TAU = 2 * np.pi


# ------------------------------------------------------------------ đo hình


def runs(v: np.ndarray) -> list:
    """Các đoạn liền (đầu, cuối) của một hàng bool, tính cả hai đầu."""
    d = np.diff(np.concatenate([[0], v.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0].tolist(), (np.nonzero(d == -1)[0] - 1).tolist()))


def bottom(m: np.ndarray) -> int:
    return int(np.nonzero(m.any(1))[0][-1])


def medoid(cells: list) -> int:
    """Khung gần giống mọi khung khác nhất: dáng trung tính để làm gốc."""
    ms = [c[..., 3] > 0 for c in cells]
    cost = [sum(int((a ^ b).sum()) for b in ms) for a in ms]
    return int(np.argmin(cost))


def smoothstep(v, a, b):
    t = np.clip((np.asarray(v, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def feet_of(m: np.ndarray, cfg: dict) -> list:
    """Bàn chân: các cụm cột có điểm thấp nhất sát đất, tách ở chỗ khe (đáy hình nhô lên giữa hai bàn chân).
    -> [(a, b, đáy)] theo thứ tự trái sang phải."""
    g = bottom(m)
    H = g - np.nonzero(m.any(1))[0][0] + 1
    low = np.where(m.any(0), m.shape[0] - 1 - m[::-1].argmax(0), -1)
    reach = cfg.get("reach", max(2, int(0.2 * H)))      # chân phía xa (nhìn chéo) đứng cao hơn chân gần
    touch = low >= g - reach
    out = []
    for a, b in runs(touch):
        seg = low[a : b + 1]
        cuts = [a]
        for i in range(1, len(seg) - 1):               # khe: điểm đáy cao hơn hẳn hai bên
            l, r = seg[: i].max(), seg[i + 1 :].max()
            if seg[i] <= min(l, r) - 2 and seg[i] < seg[i - 1] and seg[i] <= seg[i + 1]:
                cuts.append(a + i)
        cuts.append(b + 1)
        for s0, s1 in zip(cuts[:-1], cuts[1:]):
            lo = low[s0:s1]
            # chỉ giữ phần chạm sát đất của cụm
            keep = np.nonzero(lo >= lo.max() - 2)[0]       # bàn chân nhọn (1 px ở hàng đáy) vẫn tính
            if not len(keep):
                continue
            x0, x1 = s0 + keep[0], s0 + keep[-1]
            yb = int(lo.max())
            if x1 - x0 + 1 >= cfg.get("foot_min", 2) and m[yb - 1 : yb + 1, x0 : x1 + 1].sum() >= 3:
                out.append((int(x0), int(x1), yb))
    wide = cfg.get("split", 1.7)
    if out and wide:                                   # cụm rộng hơn hẳn (hai chân đứng sát nhau): chia đôi
        ws = sorted(b - a + 1 for a, b, _ in out)
        ref = ws[len(ws) // 2] if len(out) > 2 else ws[0]
        res = []
        for a, b, y in out:
            n = b - a + 1
            if n >= 5 and (len(out) == 1 or n > wide * ref):
                mid = (a + b) // 2
                res += [(a, mid, y), (mid + 1, b, y)]
            else:
                res.append((a, b, y))
        out = res
    return out


def trace(m: np.ndarray, foot, top: int) -> dict:
    """Đi ngược lên từ bàn chân, lấy đoạn hình chứa chân ở từng hàng, tới hàng `top` (hông).
    Hàng nào đoạn hình phình to (nhập vào thân) thì giữ đoạn của hàng dưới."""
    a, b, yb = foot
    w0 = b - a + 1
    rows = {}
    cur = (a, b)
    grow = True
    for y in range(yb, top - 1, -1):
        if grow:
            cand = [(min(e, cur[1]) - max(s, cur[0]), s, e) for s, e in runs(m[y]) if s <= cur[1] and e >= cur[0]]
            if cand:
                _, s, e = max(cand)
                if e - s + 1 <= max(1.8 * w0 + 2, w0 + 4):
                    cur = (s, e)
                else:
                    grow = False
        rows[y] = cur
    return rows


def leg_weights(m: np.ndarray, feet: list, top: int, margin: float) -> list:
    """Trọng số của từng chân trên cả ô: 1 trong đoạn chân, giảm dần ra ngoài; chỉ ở dưới hông."""
    h, w = m.shape
    xx = np.arange(w)[None, :].astype(float)
    out = []
    for ft in feet:
        rows = trace(m, ft, top)
        wt = np.zeros((h, w))
        for y, (a, b) in rows.items():
            dist = np.maximum(a - xx[0], xx[0] - b)
            wt[y] = np.clip(1 - np.maximum(dist, 0) / margin, 0, 1)
        out.append(wt)
    return out


# ------------------------------------------------------------------ dời điểm ảnh


def warp(src: np.ndarray, keep: np.ndarray, dx: np.ndarray, dy: np.ndarray, out: np.ndarray) -> None:
    """Vẽ phần `keep` của src lên out theo phép dời ngược: điểm đích (x, y) lấy điểm nguồn (x - dx, y - dy)."""
    h, w = keep.shape
    yy, xx = np.mgrid[0:h, 0:w]
    # dời đúng số nguyên px (làm tròn nửa lên): phần thân dời đều không bị nhân đôi hàng
    sx = (xx - np.floor(dx + 0.5)).astype(int)
    sy = (yy - np.floor(dy + 0.5)).astype(int)
    ok = (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h)
    sx, sy = np.clip(sx, 0, w - 1), np.clip(sy, 0, h - 1)
    hit = ok & keep[sy, sx]
    out[hit] = src[sy[hit], sx[hit]]


def warp_new(src, keep, dx, dy):
    out = np.zeros_like(src)
    warp(src, keep, dx, dy, out)
    return out


# ------------------------------------------------------------------ nhịp


BOB = {
    # khung 0 và 3 chạm đất, 1 và 4 dồn trọng lượng (thấp nhất), 2 và 5 đẩy người lên (cao nhất)
    "light": (0.4, 0.0, 1.0, 0.4, 0.0, 1.0),
    # Trùm: chạm đất là sụp hẳn xuống (dậm), rồi mới nặng nề nhô lên
    "heavy": (0.0, -0.3, 1.0, 0.0, -0.3, 1.0),
}


def bob_curve(form: str, B: float, f: int) -> float:
    """Thân nhô lên bao nhiêu px ở khung f (dương = lên). Luôn <= 0: thân chỉ hạ xuống (chân co lại), không bao giờ
    đội đầu, sừng, đuôi ra khỏi mép trên ô."""
    return B * (BOB["heavy" if form == "heavy" else "light"][f % 6] - 1.0)


LEG_LEN = {"quad": 0.32, "biped": 0.46, "heavy": 0.42, "many": 0.34}
# biên độ mặc định (px): bước ngang, nhấc chân, nhún thân, gật đầu, lắc đuôi, đung đưa vai, vung tay
DEFAULTS = {
    "quad": dict(swing=3.6, lift=3.6, bob=3.0, nod=1.6, wag=2.4, sway=1.2, arm=0.0),
    "biped": dict(swing=3.4, lift=4.0, bob=3.0, nod=0.0, wag=0.0, sway=1.2, arm=3.0),
    "heavy": dict(swing=3.0, lift=3.4, bob=2.0, nod=0.0, wag=0.0, sway=1.4, arm=2.4),
    "many": dict(swing=2.6, lift=3.0, bob=2.4, nod=1.0, wag=1.4, sway=1.0, arm=0.0),
    "robe": dict(swing=0.0, lift=0.0, bob=3.0, nod=0.0, wag=0.0, sway=1.2, arm=2.0, hem=2.0),
    "serpent": dict(wave=2.0),
}
SCALED = ("swing", "lift", "bob", "nod", "wag", "sway", "arm", "hem", "wave")   # px ở ô 64, ô to hơn thì nhân theo


# ------------------------------------------------------------------ một hướng


def animate_row(cells: list, d: str, form: str, cfg: dict) -> list:
    if form == "keep":
        return cells
    if form == "wings":
        return [lift_body(c, bob_curve("quad", cfg.get("bob", 1.2), f), cfg) for f, c in enumerate(cells)]
    src = cells[cfg["base"]] if "base" in cfg else cells[medoid(cells)]
    fx, fy = FACE[d]
    m = src[..., 3] > 0
    g = bottom(m)
    ys = np.nonzero(m.any(1))[0]
    H = g - ys[0] + 1
    xs = np.nonzero(m.any(0))[0]
    side = fx != 0
    yy, xx = np.mgrid[0 : m.shape[0], 0 : m.shape[1]].astype(float)
    hip = int(round(g - cfg.get("leg", LEG_LEN.get(form, 0.3)) * H))
    feet = feet_of(m, cfg) if form in LEG_LEN else []
    if form in ("biped", "heavy") and len(feet) > 2:   # nắm đấm, mũi giáo chạm đất không phải chân: lấy 2 cụm sát đất, gần giữa thân
        mid = (xs[0] + xs[-1]) / 2
        feet = sorted(sorted(feet, key=lambda f: -(f[2] - 0.25 * abs((f[0] + f[1]) / 2 - mid)))[:2])
    if form in LEG_LEN and len(feet) < 2:
        form = "robe"
    zero = dict(swing=0.0, lift=0.0, bob=0.0, nod=0.0, wag=0.0, sway=0.0, arm=0.0, hem=0.0, wave=0.0)
    k = {**zero, **DEFAULTS.get(form, {}), **{a: b for a, b in cfg.items() if not isinstance(b, dict)}}
    for a in SCALED:
        k[a] = k[a] * m.shape[0] / 64
    wts = leg_weights(m, feet, hip, cfg.get("margin", 2.5)) if feet else []
    v = smoothstep(yy, hip, g)                           # 0 ở hông trở lên, 1 sát đất
    upper = 1 - v
    fwd = None
    if side:                                             # trục trước-sau: 0 ở mút đuôi, 1 ở mũi
        fwd = np.clip((xx - xs[0]) / max(1, xs[-1] - xs[0]), 0, 1)
        if fx < 0:
            fwd = 1 - fwd
    A = k["swing"] if side else 0.0
    # pha: xếp chân theo trục trước-sau (nhìn ngang) hoặc trái-phải (nhìn trước, sau), xen kẽ
    key = [(a + b) / 2 * (fx if side else 1) for a, b, _ in feet]
    pat = cfg.get("order", (0.0, np.pi))
    phases = [0.0] * len(feet)
    for n, i in enumerate(sorted(range(len(feet)), key=lambda i: key[i])):
        phases[i] = pat[n % len(pat)]
    norm = np.maximum(sum(wts), 1.0) if wts else 1.0
    # tay: hai dải hai bên thân, từ vai xuống quá hông một chút
    arms = None
    if k.get("arm"):
        top = ys[0]
        core = m[int(top + 0.3 * H) : int(top + 0.55 * H)]
        cols = np.nonzero(core.sum(0) >= 0.6 * core.shape[0])[0]
        if len(cols):
            c0, c1 = cols[0], cols[-1]
            mid, half = (c0 + c1) / 2, (c1 - c0) / 2
            band = smoothstep(np.abs(xx - mid), half * cfg.get("arm_in", 0.55), half * cfg.get("arm_in", 0.55) + 2.5)
            reach = smoothstep(yy, top + 0.22 * H, top + 0.62 * H) * (1 - smoothstep(yy, hip + 0.1 * H, hip + 0.2 * H))
            arms = (band * reach, np.sign(xx - mid))
    out = []
    for f in range(6):
        t = TAU * (f + cfg.get("shift", 0)) / 6
        b = bob_curve(form, k["bob"], (f + cfg.get("shift", 0)) % 6)
        dx = np.zeros(m.shape)
        dy = -b * smoothstep(g - yy, 0, max(3.0, g - hip)) # thân nhô, bàn chân và gấu áo bám đất
        for wt, ph in zip(wts, phases):                  # chân: đứng thì lùi dần về sau, nhấc thì vung lên trước
            th = t + ph
            swing = A * np.cos(th) * fx
            lift = np.floor(k["lift"] * max(0.0, -np.sin(th)) + 0.35)
            dx += wt / norm * swing * v ** 1.1
            dy -= wt / norm * lift * v
        if not side:                                     # nhìn trước, sau: thân dồn sang chân đang chống
            dx += k["sway"] * np.sin(t) * smoothstep(g - yy, 0, max(3.0, g - hip))
        if arms is not None:                             # tay vung ngược với chân cùng phía
            w, sgn = arms
            if side:
                dx += w * k["arm"] * np.cos(t) * fx * sgn * fx
                dy -= w * 0.5 * k["arm"] * np.abs(np.cos(t))
            else:
                dy -= w * 0.6 * k["arm"] * np.maximum(0, np.cos(t) * sgn)
        if side and k.get("nod"):
            hd = cfg.get("head", 0.3)
            nod = k["nod"] * np.sin(2 * t - 0.6)
            dy += nod * smoothstep(fwd, 1 - hd, 1 - hd + 0.12) * upper
        if side and k.get("wag"):
            tl = cfg.get("tail", 0.16)
            wag = k["wag"] * np.sin(t + 1.0)
            dy -= wag * (1 - smoothstep(fwd, tl, tl + 0.1)) * upper
        if form == "robe":
            hem = k["hem"] * np.sin(t)
            dx += hem * smoothstep(yy, g - 0.3 * H, g) * (fx if side else 1)
        if form == "serpent":
            dx, dy = serpent(m, xx, yy, g, H, fx, t, k)
        frame = clean(warp_new(src, m, dx, dy))
        gap = g - bottom(frame[..., 3] > 0)
        if gap > 0:                                      # không chân nào chạm đất: hạ cả hình xuống (dồn trọng lượng)
            frame = np.roll(frame, gap, axis=0)
        out.append(frame)
    return out


def serpent(m, xx, yy, g, H, fx, t, cfg):
    """Sóng chạy dọc thân: thân đứng thì lượn ngang, thân nằm thì gợn lên xuống; khúc sát đất đứng yên."""
    A = cfg.get("wave", 1.6)
    k = TAU / cfg.get("length", 0.9 * H)
    up = smoothstep(g - yy, 1, cfg.get("root", 0.25) * H)
    if fx:
        dx = A * 0.5 * np.sin(k * yy + t) * up
        dy = A * np.sin(k * xx * fx - t) * up
    else:
        dx = A * np.sin(k * yy - t) * up
        dy = 0.4 * A * np.sin(2 * t) * up
    return dx, dy


def clean(cell: np.ndarray, small: int = 4) -> np.ndarray:
    """Bỏ mẩu điểm ảnh lẻ (do dời điểm ảnh tách khỏi thân)."""
    from movement8_core import label

    m = cell[..., 3] > 0
    lab, n = label(m)
    if n > 1:
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 10**6
        kill = (area < small)[lab] & m
        cell[kill] = 0
    return cell


def lift_body(cell, b, cfg):
    m = cell[..., 3] > 0
    g = bottom(m)
    H = g - np.nonzero(m.any(1))[0][0] + 1
    yy, xx = np.mgrid[0 : m.shape[0], 0 : m.shape[1]].astype(float)
    dy = -b * smoothstep(g - yy, 0, cfg.get("root", 0.3) * H)
    out = np.zeros_like(cell)
    warp(cell, m, np.zeros(m.shape), dy, out)
    return out


# ------------------------------------------------------------------ cả sheet


def motion(cells: list) -> float:
    """Độ động của một hàng: trung bình số điểm ảnh dời từ 2 px trở lên giữa hai khung liền nhau (rung 1 px ở mép không tính)."""
    ms = [c[..., 3] > 0 for c in cells]
    near = [grow(m) for m in ms]
    return float(np.mean([((ms[(f + 1) % 6] & ~near[f]) | (ms[f] & ~near[(f + 1) % 6])).sum() for f in range(6)]))


def grow(m: np.ndarray) -> np.ndarray:
    p = np.pad(m, 1)
    h, w = m.shape
    out = np.zeros_like(m)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            out |= p[1 + dy : 1 + dy + h, 1 + dx : 1 + dx + w]
    return out


def top_line(c: np.ndarray) -> float:
    """Độ cao lưng / đỉnh đầu (trung vị đường viền trên ở nửa giữa thân), tính bằng hàng px."""
    m = c[..., 3] > 0
    xs = np.nonzero(m.any(0))[0]
    a, b = xs[0] + (xs[-1] - xs[0]) // 4, xs[-1] - (xs[-1] - xs[0]) // 4
    t = np.where(m[:, a : b + 1].any(0), m[:, a : b + 1].argmax(0), m.shape[0])
    return float(np.median(t))


def contact(cells: list) -> int:
    """Khung thân thấp nhất (lúc chân chạm đất) của một hàng vẽ tay: để nhịp hàng dựng mới khớp với hàng giữ lại."""
    return int(np.argmax([top_line(c) for c in cells]))


def dip(cells: list, form: str, bob: float, leg: float) -> list:
    """Hàng vẽ tay đã có bước chân: giữ nguyên nét vẽ, chỉ cho thân nhún sâu hơn theo đúng nhịp của chính hàng đó
    (khung nào thân vốn đã thấp thì hạ thêm). Bàn chân đứng yên trên đất, phần chân co lại một chút."""
    tops = np.array([top_line(c) for c in cells])
    rng = tops.max() - tops.min()
    extra = bob - rng
    if extra < 1:
        return cells
    if rng >= 1:
        w = (tops - tops.min()) / rng                            # 1 = khung thân thấp nhất
    else:
        w = np.array([-v for v in BOB["light"]]) + 1.0          # hàng chưa nhún chút nào: dùng nhịp chuẩn
    out = []
    for f, c in enumerate(cells):
        m = c[..., 3] > 0
        g = bottom(m)
        H = g - np.nonzero(m.any(1))[0][0] + 1
        hip = g - leg * H
        yy = np.mgrid[0 : m.shape[0], 0 : m.shape[1]][0].astype(float)
        dy = extra * w[f] * smoothstep(g - yy, 0, max(3.0, g - hip))
        out.append(clean(warp_new(c, m, np.zeros(m.shape), dy)))
    return out


def fit_edges(cells: list) -> list:
    """Không để điểm ảnh chạm mép ô (renderer cắt ô sát mép sẽ lộ đường cắt). Cả hàng chạm mép trái/phải mà bên kia
    còn chỗ thì dời cả hàng vào trong (cùng một khoảng, khỏi giật); hết chỗ, hoặc chạm mép trên, thì xoá đúng 1 hàng /
    cột điểm ảnh sát mép (thường là mũi giáo, chóp sừng)."""
    ms = [c[..., 3] > 0 for c in cells]
    n = ms[0].shape[1]
    cols = np.array(ms).any(0).any(0)
    xs = np.nonzero(cols)[0]
    if not len(xs):
        return cells
    left, right = xs[0], n - 1 - xs[-1]                  # số cột trống mỗi bên
    dx = 0
    if left == 0 and right >= 2:
        dx = min(right - 1, 1 if right < 3 else 2)
    elif right == 0 and left >= 2:
        dx = -min(left - 1, 1 if left < 3 else 2)
    out = []
    for c in cells:
        c = np.roll(c, dx, axis=1) if dx else c.copy()
        c[0] = 0
        c[:, 0] = 0
        c[:, -1] = 0
        out.append(clean(c))
    return out


def animate(sheet: list, form: str | dict, cfg: dict | None = None) -> list:
    """sheet: 8 hàng × 6 ô (uint8 RGBA) theo thứ tự DIRS. form: một dạng cho cả con, hoặc dict hướng -> dạng.
    cfg["keep"] = số px: hàng vẽ tay đã bước rõ (đo bằng motion, cặp hướng soi gương tính chung) thì giữ nét vẽ, chỉ cho
    thân nhún sâu hơn (dip). Hàng gần như đứng yên thì dựng mới từ khung gốc, theo nhịp của hàng giữ lại.
    Hai hướng chéo xuống (dl, dr) dựng từ tranh giao chiến nên ngưỡng giữ cao hơn (cfg["keep_diag"])."""
    cfg = cfg or {}
    scale = (len(sheet[0][0]) / 64) ** 2
    keep_at = cfg.get("keep", 0) * scale
    mot = [motion(row) for row in sheet] if keep_at else [0.0] * 8
    pair = {1: 7, 2: 6, 3: 5, 5: 3, 6: 2, 7: 1}               # hướng soi gương nhau quyết định chung, cho hai bên giống nhau
    need = [cfg.get("keep_diag", 70) * scale if DIRS[r] in ("dl", "dr") else keep_at for r in range(8)]
    kept = [r for r in range(8) if keep_at and (mot[r] + mot[pair.get(r, r)]) / 2 >= need[r]]
    shift = 0
    if kept:
        ref = 2 if 2 in kept else 6 if 6 in kept else kept[0]
        shift = (-contact(sheet[ref])) % 3
    out = []
    for r, d in enumerate(DIRS):
        f = form.get(d, form.get("*", "keep")) if isinstance(form, dict) else form
        c = {**cfg, **cfg.get(d, {})} if isinstance(cfg.get(d), dict) else dict(cfg)
        c.setdefault("shift", shift)
        if r in kept:
            k = {**DEFAULTS.get(f, {}), **c}
            px = len(sheet[0][0]) / 64
            row = dip(sheet[r], f, k.get("bob", 0) * px, c.get("leg", LEG_LEN.get(f, 0.3)))
        else:
            row = animate_row(sheet[r], d, f, c)
        out.append(fit_edges(row))
    return out


# ------------------------------------------------------------------ từng con

QUAD = ("cow desert_camel horse mountain_goat rabbit red_fox sheep wild_boar sea_turtle "
        "meadow_stag gale_wolf snow_prowler cinder_drake luna_kitsune mirage_raider").split()
BIPED = ("chicken moss_sentinel frost_golem magma_automaton sun_ushabti coral_warden forge_executioner night_stalker eclipse_judge "
         "aurora_archon_left aurora_archon_right glacier_lancer").split()
KEEP = 25          # hàng vẽ tay đã dời >= 25 px mỗi khung (ô 64): giữ nét bước của hoạ sĩ, chỉ nhún thêm


def hand(form, **cfg):
    """Thú, Gác Cổng có tranh đi 4 hướng vẽ tay: hàng nào đã bước rõ thì giữ, hàng gần như đứng yên thì dựng mới."""
    return (form, {"keep": KEEP, **cfg})


FOES: dict = {u: hand("quad") for u in QUAD}
FOES.update({u: hand("biped") for u in BIPED})
FOES.update({
    "sea_turtle": hand("quad", swing=4.0, nod=2.0),
    "reef_crab": hand("many"),
    "dune_scorpio": hand("many"),
    "kraken_spawn": hand("many", leg=0.3),
    "snow_owl": ("keep", {}),
    "abyss_serpent": hand("serpent"),
    "sylvan_warden": ("heavy", {}),
    "boreal_chevalier": ("heavy", {}),
    "vulcan_titan": ("heavy", {}),
    "astral_painter_seraphina": ("heavy", {}),
    "chronos_khepri": ("robe", {}),
    "leviathan_sovereign": ("serpent", {"wave": 2.4}),
    "nocturne_weaver": ("many", {}),
})


def animate_unit(uid: str, sheet: list) -> list:
    """Sheet 8 hàng × 6 ô của một con -> sheet đã thổi hồn. Con không có trong FOES thì giữ nguyên."""
    if uid not in FOES:
        return [fit_edges(row) for row in sheet]
    form, cfg = FOES[uid]
    return animate(sheet, form, cfg)
