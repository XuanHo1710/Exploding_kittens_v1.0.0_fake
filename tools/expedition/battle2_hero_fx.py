"""Nét vẽ thêm bằng chính bảng màu của từng người: vệt chém, dây cung, roi, tan vào bóng, tàn ảnh.

Không chạy trực tiếp. Gọi qua battle2_hero.py. Mọi nét đều viền cứng và chỉ vẽ sau lưng nhân vật, trừ dây cung và roi.
"""

from __future__ import annotations

import math

import numpy as np

from battle2_hero_core import BIG, PAD, ang, keep_big, rot, vec

YY, XX = np.mgrid[0:BIG, 0:BIG].astype(float)


def noise(x, y, seed=0):
    """nhiễu tất định 0..1 theo ô nguyên."""
    n = (np.asarray(x).astype(np.int64) * 374761393 + np.asarray(y).astype(np.int64) * 668265263 + seed * 974711) & 0x7FFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65536.0


def line(img, a, b, colors, behind=False, thick=1):
    """đoạn thẳng không răng cưa kép; colors lặp lại theo chiều dài."""
    n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
    for i in range(n + 1):
        t = i / max(1, n)
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        for k in range(thick):
            px, py = int(round(x)), int(round(y)) + k
            if 0 <= px < BIG and 0 <= py < BIG and not (behind and img[py, px]):
                img[py, px] = colors[min(len(colors) - 1, int(t * len(colors)))] if len(colors) > 1 else colors[0]


def smear(img, rig, o, span, width=9, start=1.0):
    """vệt chém lưỡi liềm kết thúc ở mũi vũ khí; span > 0 nghĩa là lưỡi vừa quét theo chiều kim đồng hồ bấy nhiêu độ."""
    c, tip = rig.anchor["shoulder"], rig.anchor["tip"]
    if c is None or tip is None:
        return img
    c = np.array(c)
    dx, dy = tip[0] - c[0], tip[1] - c[1]
    shift = rig.ground - rig.bottom                          # ảnh sẽ được dời dọc bấy nhiêu ở bước cuối
    full = span
    while True:
        done = False
        f = 1.0
        while f > 0.6:
            rx = math.hypot(dx, dy / f)
            lead = math.degrees(math.atan2(-dy / f, dx))
            arc = np.radians([lead + span * k / 24 for k in range(25)])
            ax, ay = c[0] + rx * np.cos(arc) - PAD, c[1] - f * rx * np.sin(arc) - PAD + shift
            if ax.min() >= 2 and ax.max() <= 189.5 and ay.min() >= 2 and ay.max() <= rig.ground:
                done = True
                break
            f *= 0.94
        if done:
            break
        span *= 0.86
        if abs(span) < 34 and abs(span) < abs(full) * 0.6:
            return img                                       # không có chỗ cho vệt chém: thà không vẽ
    ex, ey = XX - c[0], (YY - c[1]) / f
    rr = np.hypot(ex, ey)
    th = np.degrees(np.arctan2(-ey, ex))
    t = 1 - (((th - lead) * np.sign(span)) % 360) / abs(span)          # 1 ở lưỡi, 0 ở đuôi
    inside = (t >= 0) & (t <= start)
    w = width * np.clip(t, 0, 1) ** 1.2
    core = inside & (rr <= rx) & (rr >= rx - w) & (img == 0) & (XX < PAD + 190)
    core = keep_big(core, 60)                                # bỏ mẩu vệt chém lọt qua khe tay chân
    rim = core & (rr >= rx - np.maximum(1.2, w * 0.45))
    light, mid = rig.cfg["tone"]
    out = img.copy()
    out[core] = mid
    out[rim] = light
    return out


def bow(img, rig, o, nock=False, arrow=True, reach=24):
    w = rig.p["weapon"]
    g, t = w.joints
    turn = o["wp"] - ang(t - g)
    wr = rig.anchor["wrist"]
    top = wr + rot(np.array([-6.0, -45.0]), turn)
    bot = wr + rot(np.array([-11.0, 45.0]), turn)
    light, mid = rig.cfg["tone"]
    out = img.copy()
    hand = rig.anchor["far"]
    if nock and hand is not None:
        # dây kéo về tay sau; chỉ vẽ phần lộ ra ngoài thân
        hand = hand + vec(o["wp"], 4)
        line(out, top, hand, [mid], behind=True)
        line(out, bot, hand, [mid], behind=True)
        if arrow:
            end = wr + vec(o["wp"], reach)
            line(out, hand, end, [mid, light], behind=False)
            for s in (150, -150):
                line(out, end, end + vec(o["wp"] + s, 4), [light])
    else:
        line(out, top, bot, [mid], behind=True)
    return out


def whip(img, rig, o, pts, seg=12.0, thick=2):
    """roi: chuỗi góc tuyệt đối từng khúc, nối mượt."""
    light, mid = rig.cfg["tone"]
    dark = rig.cfg["dark"]
    p = [np.array(rig.anchor["tip"], float)]
    for a in pts:
        p.append(p[-1] + vec(a, seg))
    q = [p[0]] + p + [p[-1]]
    curve = []
    for i in range(1, len(q) - 2):
        for s in range(8):
            t = s / 8
            a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
            curve.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = img.copy()
    n = len(curve)
    for pas in (0, 1):                                       # lượt 0: viền tối, lượt 1: thân roi
        for i in range(n - 1):
            t = i / n
            w = 2 if t < 0.72 else 1
            p0, p1 = curve[i], curve[i + 1]
            if pas == 0:
                line(out, p0 + [0, w], p1 + [0, w], [dark])
                line(out, p0 + [w, 0], p1 + [w, 0], [dark])
            else:
                col = light if (i // 4) % 3 else mid
                for ox in range(w):
                    line(out, p0 + [ox, 0], p1 + [ox, 0], [col], thick=w)
    return out


def soft_noise(scale, seed):
    """nhiễu mịn tất định: nội suy nhiễu ô vuông."""
    gx, gy = XX / scale, YY / scale
    x0, y0 = np.floor(gx), np.floor(gy)
    tx, ty = gx - x0, gy - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a, b = noise(x0, y0, seed), noise(x0 + 1, y0, seed)
    c, d = noise(x0, y0 + 1, seed), noise(x0 + 1, y0 + 1, seed)
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def melt(img, rig, o, k, way=-1, rise=0.3):
    """tan vào bóng: đuôi hoá bóng đặc trước, rồi xé thành dải khói kéo ngược hướng lao. k = 0..1."""
    m = img > 0
    xs = np.nonzero(m.any(0))[0]
    if not len(xs):
        return img
    x0, x1 = xs[0], xs[-1]
    g = (XX - x0) / max(1, x1 - x0)
    if way > 0:
        g = 1 - g
    f = g * 0.62 + soft_noise(11, 5) * 0.38
    dark, mid = rig.cfg["tone2"]
    edge = k * 1.05
    shade = m & (f < edge)
    gone = m & (f < edge - 0.34)
    out = np.where(shade, np.where(soft_noise(5, 13) > 0.62, mid, dark), img).astype(np.uint8)
    out[gone] = 0
    # dải khói: mỗi hàng đôi trôi một đoạn, giữ từng khúc dài
    band = (YY // 2).astype(int)
    for y in np.unique(band[gone]):
        for n in range(3):
            r = float(noise(y, n, 41))
            row = np.nonzero(gone[y * 2] | gone[min(BIG - 1, y * 2 + 1)])[0]
            if not len(row):
                continue
            length = int(4 + 11 * float(noise(y, n, 43)))
            if r > 0.78:
                continue
            at = int(row[int(r / 0.78 * (len(row) - 1))] + way * (3 + 15 * float(noise(y, n, 47)) * k))
            yy = y * 2 - int(rise * 18 * float(noise(y, n, 53)) * k)
            for dx in range(length):
                thick = 2 if length * 0.2 < dx < length * 0.75 else 1
                for dy in range(thick):
                    a, b = yy + dy, at + dx
                    if 0 <= a < BIG and PAD + 1 < b < PAD + 190 and out[a, b] == 0:
                        out[a, b] = dark if n else mid
    return out


def ghost(img, rig, o, copies):
    """tàn ảnh: bóng của chính dáng này, dời lại phía sau, vẽ vạch ngang một màu. copies = [(dx, dy, màu 0/1, thưa)]"""
    out = img.copy()
    for dx, dy, tone, sparse in copies:
        sh = np.zeros_like(img)
        x0, x1, y0, y1 = max(0, dx), min(BIG, BIG + dx), max(0, dy), min(BIG, BIG + dy)
        sh[y0:y1, x0:x1] = img[y0 - dy : y1 - dy, x0 - dx : x1 - dx]
        line_no = YY.astype(int) % 4                         # vạch ngang cứng: dày ở bóng gần, thưa ở bóng xa
        grid = line_no < 2 if sparse == 2 else line_no == 0
        put = (sh > 0) & (out == 0) & grid & (XX > PAD + 1) & (XX < PAD + 190)
        out[put] = rig.cfg["tone2"][tone]
    return out


TOOLS = {"smear": smear, "bow": bow, "whip": whip, "melt": melt, "ghost": ghost}


def apply(rig, img, o):
    for name, *args in o["fx"]:
        img = TOOLS[name](img, rig, o, *args)
    return img
