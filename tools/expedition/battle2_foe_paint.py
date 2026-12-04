"""Cọ vẽ điểm ảnh cho sheet tư thế thứ hai: rễ cây, đá, băng, lửa, vòng đồng hồ, tơ, lông vũ, màng vây.

Mọi nét đều là chỉ mục màu trong bảng của con đang vẽ, viền cứng. Không chạy trực tiếp, gọi qua battle2_foe.py:
    python3 tools/expedition/battle2_foe.py --only sylvan_warden
"""

from __future__ import annotations

import functools
import math

import numpy as np

from battle2_foe_core import dilate, erode, noise, spline

LX, LY, LZ = -0.50, -0.62, 0.60


def tone(v, ramp):
    """v 0..1 -> chỉ mục màu theo dải (tối -> sáng)."""
    r = np.array(ramp, np.uint8)
    return r[np.clip((v * len(r)).astype(int), 0, len(r) - 1)]


def _windowed(box):
    """Bọc cọ: tính hộp bao rồi vẽ trong cửa sổ nhỏ; mặt nạ trả về vẫn theo cả khung."""

    def deco(fn):
        @functools.wraps(fn)
        def run(fr, *a, **k):
            b = box(*a, **k)
            if b is None:
                return fn(fr, *a, **k)
            w = fr.view(*b)
            if not w.a.size:
                return None
            m = fn(w, *a, **k)
            if m is None:
                return None
            out = np.zeros(fr.a.shape, bool)
            out[w.slot] = m
            return out

        return run

    return deco


def _box_tube(pts, *a, **k):
    r = max(q[2] for q in pts) + 2
    e = 0.35 * max(abs(x1 - x0) + abs(y1 - y0) for (x0, y0, *_), (x1, y1, *_) in zip(pts, pts[1:])) if len(pts) > 2 else 0
    return (min(q[0] for q in pts) - r - e, min(q[1] for q in pts) - r - e, max(q[0] for q in pts) + r + e, max(q[1] for q in pts) + r + e)


def _box_spike(base, tip, w, *a, **k):
    return (min(base[0], tip[0]) - w - 1, min(base[1], tip[1]) - w - 1, max(base[0], tip[0]) + w + 1, max(base[1], tip[1]) + w + 1)


def _box_rock(cx, cy, r, *a, **k):
    return (cx - r * 1.2 - 1, cy - r * 1.2 - 1, cx + r * 1.2 + 1, cy + r * 1.2 + 1)


def _box_star(x, y, r, *a, **k):
    return (x - r - 1, y - r - 1, x + r + 1, y + r + 1)


def _box_ring(cx, cy, rx, ry, *a, **k):
    return (cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1)


def _box_flame(x, y, w, h, cols, ph=0.0, lean=0.0, *a, **k):
    e = abs(w) * 1.9 + abs(lean) + 2
    return (x - e, y - abs(h) - 2, x + e, y + 2)


@_windowed(_box_tube)
def tube(fr, pts, ramp, dark, tex="bark", seed=1, rim=True, under=False, n=None):
    """Ống tròn có khối: rễ, nhánh, vòi, dây. ramp tối -> sáng."""
    m, T, S = fr.tube(pts, n)
    if not m.any():
        return m
    e = np.clip(np.hypot(fr.ux, fr.uy), 0, 1)
    v = fr.ux * LX + fr.uy * LY + np.sqrt(1 - e * e) * LZ
    L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
    if tex == "bark":
        v = v + (noise(np.floor(S * 3.4), np.floor(T * L / 7), seed) - 0.5) * 0.44
    elif tex == "stone":
        v = v + (noise(fr.X // 3, fr.Y // 3, seed) - 0.5) * 0.34
    elif tex == "ice":
        v = v + (noise(np.floor(S * 2.2), np.floor(T * L / 11), seed) - 0.5) * 0.5
    elif tex == "glow":
        v = 1.1 - e * 1.1
    elif tex == "ring":
        v = v + np.where((T * L) % 5 < 1.2, -0.45, 0.1)
    elif tex == "scale":
        v = v + np.where((np.floor(T * L / 3.4) + np.floor(S * 2.6)) % 2 == 0, 0.14, -0.10)
    col = tone(np.clip(0.18 + v * 0.8, 0, 0.999), ramp)
    if dark:
        col = np.where(m & ~erode(m), dark, col) if rim else col
    fr.paint(m, col, under=under)
    return m


@_windowed(_box_spike)
def spike(fr, base, tip, w, ramp, dark, seed=0, under=False):
    """Gai / tinh thể hai mặt: nửa sáng, nửa tối."""
    bx, by = base
    tx, ty = tip
    dx, dy = tx - bx, ty - by
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    if nx * LX + ny * LY < 0:
        nx, ny = -nx, -ny                                   # phía sáng
    mid = (bx + dx * 0.34, by + dy * 0.34)
    lit = [(bx, by), (bx + nx * w * 0.7, by + ny * w * 0.7), (mid[0] + nx * w, mid[1] + ny * w), (tx, ty)]
    drk = [(bx, by), (bx - nx * w * 0.7, by - ny * w * 0.7), (mid[0] - nx * w, mid[1] - ny * w), (tx, ty)]
    a, b = fr.poly(lit), fr.poly(drk)
    m = a | b
    n = len(ramp)
    v = np.where(a, 0.72, 0.36) + (noise(fr.X // 2, fr.Y // 3, seed) - 0.5) * 0.22
    t = np.clip(((fr.X - bx) * dx + (fr.Y - by) * dy) / (L * L), 0, 1)
    v = v + 0.16 * t
    col = tone(np.clip(v, 0, 0.999), ramp)
    if n > 2:
        ridge = np.abs((fr.X - bx) * (-dy / L) + (fr.Y - by) * (dx / L)) < 0.75
        col = np.where(ridge & m, ramp[-1], col)
    if dark:
        col = np.where(m & ~erode(m), dark, col)
    fr.paint(m, col, under=under)
    return m


@_windowed(_box_rock)
def rock(fr, cx, cy, r, ramp, dark, seed=0, under=False):
    k = 7
    pts = []
    for i in range(k):
        a = 2 * math.pi * i / k + float(noise(i, seed, 3)) * 0.6
        q = r * (0.74 + 0.36 * float(noise(i, seed, 5)))
        pts.append((cx + math.cos(a) * q, cy + math.sin(a) * q * 0.86))
    m = fr.poly(pts)
    v = 0.5 + ((fr.X - cx) * LX + (fr.Y - cy) * LY) / max(r, 1) * 0.5 + (noise(fr.X // 2, fr.Y // 2, seed) - 0.5) * 0.3
    col = tone(np.clip(v, 0, 0.999), ramp)
    if dark and r > 2:
        col = np.where(m & ~erode(m), dark, col)
    fr.paint(m, col, under=under)
    return m


def debris(fr, cx, cy, n, spread, up, ramp, dark, seed=0, rmin=1.6, rmax=4.2, under=False):
    for i in range(n):
        a = -math.pi * (0.06 + 0.88 * float(noise(i, seed, 11)))
        d = spread * (0.35 + 0.65 * float(noise(i, seed, 12)))
        r = rmin + (rmax - rmin) * float(noise(i, seed, 13))
        rock(fr, cx + math.cos(a) * d, cy + math.sin(a) * d * up, r, ramp, dark, seed + i, under)


def dust(fr, cx, cy, w, h, cols, seed=0, n=9, under=False, floor=None):
    """Đám bụi cuộn sát đất: các cục tròn chồng nhau, sáng ở trên."""
    n = max(n, int(2.6 * w / max(h, 1)))
    for i in range(n):
        u = (i + 0.5) / n * 2 - 1
        r = h * (0.34 + 0.4 * float(noise(i, seed, 21))) * (1.1 - 0.55 * abs(u))
        x, y = cx + u * w, cy - r * (0.6 + 0.5 * float(noise(i, seed, 22)))
        w_ = fr.view(x - r * 1.25 - 1, y - r - 1, x + r * 1.25 + 1, y + r + 1)
        if not w_.a.size:
            continue
        m = w_.ell(x, y, r * 1.25, r)
        if floor is not None:
            m &= w_.Y <= floor
        v = 0.55 + ((w_.X - x) * LX * 0.5 + (w_.Y - y) * LY) / max(r, 1) * 0.6
        w_.paint(m, tone(np.clip(v, 0, 0.999), cols), under=under)


def crack(fr, pts, w, col, core=None):
    """Vết nứt: đường gãy khúc, có lõi sáng."""
    c = np.array(pts, float)
    d = np.full(fr.a.shape, 1e9)
    for (x0, y0), (x1, y1) in zip(c, c[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((fr.X - x0) * dx + (fr.Y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(fr.X - x0 - t * dx, fr.Y - y0 - t * dy))
    fr.paint(d <= w, col)
    if core:
        fr.paint(d <= w * 0.5, core)
    return d <= w


def veins(fr, m, paths, w, col, core=None, clip=True, jit=2.2):
    """Gân / vết nứt gắn theo ma trận bộ phận: gãy khúc, thon về cuối; chỉ vẽ lên chỗ đã có thân."""
    solid = fr.a > 0
    for k, p in enumerate(paths):
        q = []
        for a, b in zip(p, p[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            n = max(2, int(L / 6))
            for i in range(n):
                t = i / n
                j = (float(noise(i + 7 * len(q), k + int(a[0]), 31)) - 0.5) * 2 * jit * (1 if 0 < i else 0.25)
                q.append((a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / (L + 1e-6) * j, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / (L + 1e-6) * j))
        q.append(p[-1])
        q = [tuple(m[:, :2] @ np.array(v, float) + m[:, 2]) for v in q]
        d = np.full(fr.a.shape, 1e9)
        N = len(q) - 1
        for i, ((x0, y0), (x1, y1)) in enumerate(zip(q, q[1:])):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((fr.X - x0) * dx + (fr.Y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
            d = np.minimum(d, np.hypot(fr.X - x0 - t * dx, fr.Y - y0 - t * dy) / (1.15 - 0.62 * (i + t) / N))
        fr.paint((d <= w) & solid if clip else d <= w, col)
        if core:
            fr.paint((d <= w * 0.5) & solid if clip else d <= w * 0.5, core)


def crescent(fr, cx, cy, r, a0, a1, w, cols, squash=1.0, rot=0.0, under=False, taper=1.0):
    """Vệt quét lưỡi liềm từ góc a0 tới a1 (độ, 0 = phải, 90 = xuống), dày nhất ở cuối."""
    ro = math.radians(rot)
    dx, dy = fr.X - cx, fr.Y - cy
    x, y = dx * math.cos(ro) + dy * math.sin(ro), (-dx * math.sin(ro) + dy * math.cos(ro)) / squash
    R = np.hypot(x, y)
    A = np.degrees(np.arctan2(y, x))
    span = a1 - a0
    t = ((A - a0) * np.sign(span)) % 360 / abs(span)
    ok = t <= 1
    th = w * np.clip(t, 0, 1) ** taper * np.clip((1.0 - t) * 14, 0, 1)
    q = (r - R) / np.maximum(th, 1e-6)                       # 0 mép ngoài .. 1 mép trong
    m = ok & (q >= 0) & (q <= 1) & (th > 0.7)
    n = len(cols)
    streak = (noise(np.floor(R / 1.7), 0, 3) - 0.5) * 0.4
    v = np.clip(1 - q + streak, 0, 0.999)
    fr.paint(m & ((t > 0.22) | (noise(np.floor(R / 1.5), np.floor(t * 24), 9) > 0.35)), tone(v, cols), under=under)
    return m


@_windowed(_box_flame)
def flame(fr, x, y, w, h, cols, ph=0.0, lean=0.0, seed=0, under=False):
    """Ngọn lửa nhiều lưỡi; cols ngoài -> lõi."""
    for k, c in enumerate(cols):
        f = 1 - k / (len(cols) + 0.35)
        ww, hh = w * f, h * (0.28 + 0.72 * f)
        t = np.clip((y - fr.Y) / hh, 0, 1.0)
        wav = np.sin(t * 5.2 + ph + seed) * 0.26 * t + np.sin(t * 11 - ph * 2 + seed * 2) * 0.10 * t
        half = ww * (1 - t) ** 0.72 * (0.82 + 0.34 * np.sin(t * 3.14))
        m = (np.abs(fr.X - x - lean * t * t - wav * ww * 1.6) <= half) & (fr.Y <= y) & (fr.Y >= y - hh)
        fr.paint(m, c, under=under)


def aura(fr, cols, reach, ph=0.0, rise=1.0, seed=0, mask=None):
    """Hào quang bốc lên sau lưng thân: lớp viền lưỡi lửa quanh bóng, vẽ phía sau."""
    body = fr.a > 0 if mask is None else mask
    n = len(cols)
    dist = np.full(body.shape, 999.0)
    m = body.copy()
    for i in range(1, reach + 1):
        m2 = dilate(m)
        up = np.roll(m, -1, 0) if i % 2 else m
        m2 |= up
        dist[m2 & (dist > i) & ~body] = i
        m = m2
    tong = 0.42 + 0.58 * np.clip(np.sin(fr.X * 0.34 + ph + seed) * 0.55 + np.sin(fr.X * 0.17 - ph * 1.7 + fr.Y * 0.08) * 0.55, 0, 1)
    up = np.clip((fr.Y.mean() + 30 - fr.Y) / 120, 0, 1) * 0.55 + 0.45
    lim = reach * tong * up
    v = dist / np.maximum(lim, 0.5)
    ok = (v <= 1) & ~body
    col = tone(np.clip(v, 0, 0.999), cols)
    fr.paint(ok, col, under=True)


def gear(fr, cx, cy, r, w, cols, dark, teeth=0, rot=0.0, squash=1.0, ticks=0, under=False, arc=None):
    """Vành đồng hồ / bánh răng."""
    x, y = fr.X - cx, (fr.Y - cy) / squash
    R = np.hypot(x, y)
    A = (np.degrees(np.arctan2(y, x)) - rot) % 360
    ro = r
    if teeth:
        ro = r + np.where((A * teeth / 360) % 1 < 0.5, w * 0.55, 0)
    m = (R <= ro) & (R >= r - w)
    if arc is not None:
        m &= A <= arc
    v = 0.5 + (x * LX + y * LY) / r * 0.42 + np.where(R > r - w * 0.45, 0.12, -0.12)
    if ticks:
        tk = (A * ticks / 360) % 1 < 0.13
        v = np.where(tk & (R < r - w * 0.15) & (R > r - w * 0.85), 1.0, v)
    col = tone(np.clip(v, 0, 0.999), cols)
    if dark:
        col = np.where(m & ~erode(m), dark, col)
    fr.paint(m, col, under=under)
    return m


def feather(fr, base, tip, w, ramp, dark, bend=0.0, under=False, split=True):
    """Một lông vũ / cánh lá dài: thon hai đầu, có sống."""
    bx, by = base
    tx, ty = tip
    nx, ny = -(ty - by), tx - bx
    L = math.hypot(nx, ny) or 1
    nx, ny = nx / L, ny / L
    mid = ((bx + tx) / 2 + nx * bend, (by + ty) / 2 + ny * bend)
    q = [(bx, by, w * 0.35), ((bx + mid[0]) / 2, (by + mid[1]) / 2, w * 0.85), (*mid, w), ((mid[0] + tx) / 2, (mid[1] + ty) / 2, w * 0.8), (tx, ty, 0.6)]
    m, T, S = fr.tube(q)
    if not m.any():
        return m
    side = np.where(S * (nx * LX + ny * LY) >= 0, 0.2, -0.12)
    v = 0.52 + side + 0.22 * T + np.where(((T * L + np.abs(S) * w * 1.4) % 5 < 1.1) & split, -0.2, 0)
    col = tone(np.clip(v, 0, 0.999), ramp)
    col = np.where((np.abs(S) < 0.16) & (T < 0.86), ramp[-1], col)
    if dark:
        col = np.where(m & ~erode(m), dark, col)
    fr.paint(m, col, under=under)
    return m


def membrane(fr, root, tips, ramp, dark, rib, sag=0.16, under=False):
    """Màng vây / cánh dơi: các tia từ `root` (điểm hoặc danh sách điểm) tới `tips`, giữa hai tia võng vào."""
    roots = root if isinstance(root, list) else [root] * len(tips)
    edge = []
    for i, t in enumerate(tips):
        edge.append(t)
        if i + 1 < len(tips):
            a, b = t, tips[i + 1]
            r = ((roots[i][0] + roots[i + 1][0]) / 2, (roots[i][1] + roots[i + 1][1]) / 2)
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            edge.append((mx + (r[0] - mx) * sag, my + (r[1] - my) * sag))
    pts = ([roots[0]] if not isinstance(root, list) else roots[::-1])
    m = fr.poly(edge + pts)
    cx, cy = roots[0]
    v = 0.36 + (noise(np.floor(np.degrees(np.arctan2(fr.Y - cy, fr.X - cx)) / 4), np.floor(np.hypot(fr.X - cx, fr.Y - cy) / 9), 4) - 0.5) * 0.3
    v = v + np.clip(np.hypot(fr.X - cx, fr.Y - cy) / 130, 0, 0.5)
    col = tone(np.clip(v, 0, 0.999), ramp)
    col = np.where(m & ~erode(m), dark, col) if dark else col
    fr.paint(m, col, under=under)
    for r, t in zip(roots, tips):
        q = [(r[0], r[1], 1.5), ((r[0] + t[0]) / 2, (r[1] + t[1]) / 2, 1.1), (t[0], t[1], 0.6)]
        mm, _, _ = fr.tube(q)
        fr.paint(mm, rib, under=under)
    return m


def web_line(fr, pts, col, w=0.6, under=False, sag=0.0):
    c = np.array(pts, float)
    if sag:
        q = []
        for a, b in zip(c, c[1:]):
            for t in np.linspace(0, 1, 9):
                q.append(a + (b - a) * t + [0, sag * 4 * t * (1 - t)])
        c = np.array(q)
    for (x0, y0), (x1, y1) in zip(c, c[1:]):
        v = fr.view(min(x0, x1) - w - 1, min(y0, y1) - w - 1, max(x0, x1) + w + 1, max(y0, y1) + w + 1)
        if not v.a.size:
            continue
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((v.X - x0) * dx + (v.Y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        v.paint(np.hypot(v.X - x0 - t * dx, v.Y - y0 - t * dy) <= w, col, under=under)


@_windowed(_box_star)
def star(fr, x, y, r, cols, thin=0.28, rot=0.0):
    """Sao bốn cánh."""
    ro = math.radians(rot)
    dx, dy = fr.X - x, fr.Y - y
    u, v = np.abs(dx * math.cos(ro) + dy * math.sin(ro)), np.abs(-dx * math.sin(ro) + dy * math.cos(ro))
    for k, c in enumerate(cols):
        q = r * (1 - k / (len(cols) + 0.2))
        m = (u / q + v / (q * thin) <= 1) | (v / q + u / (q * thin) <= 1)
        fr.paint(m, c)


@_windowed(_box_ring)
def ring(fr, cx, cy, rx, ry, w, cols, under=False, gap=0.0, rot=0.0):
    """Vòng sóng / vòng sáng dẹt."""
    R = np.hypot((fr.X - cx) / rx, (fr.Y - cy) / ry)
    m = (R <= 1) & (R >= 1 - w / min(rx, ry))
    A = (np.degrees(np.arctan2((fr.Y - cy) / ry, (fr.X - cx) / rx)) + rot) % 360
    if gap:
        m &= (A % gap) > gap * 0.24
    v = np.clip((1 - R) / (w / min(rx, ry)), 0, 0.999)
    fr.paint(m, tone(1 - v if len(cols) > 1 else v, cols), under=under)


def drape(fr, a, b, ha, hb, ramp, dark, n=9, bend=(0.0, 0.0), ragged=8.0, ph=0.0, flap=5.0, seed=0, under=False, hem=None):
    """Tấm vải: mép trên a->b, gấu ha->hb, có nếp gấp và gấu rách. bend = độ võng (x, y) giữa chừng."""
    ax, ay = a
    bx, by = b
    cols = []
    whole = np.zeros(fr.a.shape, bool)
    out = np.zeros(fr.a.shape, np.uint8)
    strip = []
    for i in range(n + 1):
        u = i / n
        x0, y0 = ax + (bx - ax) * u, ay + (by - ay) * u
        x1, y1 = ha[0] + (hb[0] - ha[0]) * u, ha[1] + (hb[1] - ha[1]) * u
        w = math.sin(u * 7.0 + ph) * flap
        cx, cy = (x0 + x1) / 2 + bend[0] + w * 0.4, (y0 + y1) / 2 + bend[1]
        rag = ragged * (float(noise(i, seed, 41)) - 0.35)
        x1 += w
        d = math.hypot(x1 - x0, y1 - y0) or 1
        x1, y1 = x1 + (x1 - x0) / d * rag, y1 + (y1 - y0) / d * rag
        strip.append([((1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1) for t in np.linspace(0, 1, 9)])
    for i in range(n):
        m = fr.poly(strip[i] + strip[i + 1][::-1], 2)
        v = 0.5 + 0.26 * math.sin(i * 2.4 + ph) + 0.14 * (1 - i / n) - 0.12 + (float(noise(i, seed, 42)) - 0.5) * 0.2
        vv = np.clip(v + (noise(fr.X // 2, fr.Y // 5, seed + i) - 0.5) * 0.16, 0, 0.999)
        out = np.where(m, tone(vv, ramp), out)
        whole |= m
    if hem:
        edge = whole & ~erode(whole, 2)
        out = np.where(edge & (fr.Y > (ay + by) / 2 + 10), hem, out)
    if dark:
        out = np.where(whole & ~erode(whole), dark, out)
    fr.paint(whole, out, under=under)
    return whole
