"""Hình dùng lại cho icon kỹ năng: vũ khí, nguyên tố, hiệu ứng. Mọi hàm nhận `ic` (skill_icons_kit.Icon)."""

from __future__ import annotations

import math

import numpy as np

from skill_icons_kit import (GOLD, INK, ero4, IVORY, LEATHER, SHADOW, STEEL, WHITE, WOOD, XX, YY, m_crescent, m_disc,
                             m_ellipse, m_line, m_poly, m_ring, m_star, m_taper, mix)


# ------------------------------------------------------------------ véc-tơ
def unit(p0, p1):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    n = math.hypot(dx, dy) or 1
    return (dx / n, dy / n), n


def at(p, u, d, perp=0.0):
    return (p[0] + u[0] * d - u[1] * perp, p[1] + u[1] * d + u[0] * perp)


def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return (cx + math.cos(a) * r, cy + math.sin(a) * r)


# ------------------------------------------------------------------ vũ khí
def blade(ic, base, tip, w, pal=STEEL, tip_len=None, ridge=True, glow=None):
    u, n = unit(base, tip)
    tl = tip_len if tip_len is not None else w * 1.3
    neck = at(base, u, n - tl)
    m = m_poly([at(base, u, 0, w / 2), at(neck, u, 0, w * .46), tip, at(neck, u, 0, -w * .46), at(base, u, 0, -w / 2)])
    ic.paint(m, pal, glow=glow)
    if ridge and w >= 5:
        ic.paint(m_line([at(base, u, 2), at(base, u, n - tl * .7)], 1), pal, shade="flat", tones=4, outline=None)
    return m


def hilt(ic, base, u, guard_len=16, grip_len=10, guard=GOLD, grip=LEATHER, gem=None, pommel=True):
    g0, g1 = at(base, u, 0, guard_len / 2), at(base, u, 0, -guard_len / 2)
    end = at(base, u, -grip_len)
    ic.paint(m_line([at(base, u, -1), end], 4), grip)
    for k in range(2, int(grip_len), 3):
        p = at(base, u, -k)
        ic.px(p[0], p[1], grip[0])
    if pommel:
        q = at(base, u, -grip_len - 2)
        ic.disc(q[0], q[1], 3.2, guard)
    ic.paint(m_line([g0, g1], 4), guard)
    if gem:
        ic.disc(base[0], base[1], 2.2, gem, outline=None, shade="flat", tones=3)


def sword(ic, base, tip, w=7, pal=STEEL, guard=GOLD, grip=LEATHER, guard_len=None, grip_len=None, gem=None, glow=None):
    u, n = unit(base, tip)
    blade(ic, base, tip, w, pal, glow=glow)
    hilt(ic, base, u, guard_len or w * 2.4, grip_len or max(8, n * .2), guard, grip, gem)


def rapier(ic, base, tip, pal=STEEL, guard=GOLD, glow=None, w=5):
    u, n = unit(base, tip)
    blade(ic, base, tip, w, pal, tip_len=8, glow=glow)
    end = at(base, u, -11)
    ic.paint(m_line([at(base, u, -1), end], 4), LEATHER)
    ic.disc(*at(base, u, -13), 3, guard)
    # vòng che tay cong
    c = at(base, u, -4, 5)
    ic.paint(m_ring(c[0], c[1], 6.5, 2) & ~m_disc(*at(base, u, -9, 9), 6), guard, outline=INK)
    ic.paint(m_line([at(base, u, 0, 7), at(base, u, 0, -7)], 3), guard)


def katana(ic, base, tip, w=6, bend=6, pal=STEEL, tsuba=GOLD, grip=SHADOW, glow=None):
    """Lưỡi cong một cạnh, có vân hamon."""
    u, n = unit(base, tip)
    spine, edge, hamon = [], [], []
    for i in range(25):
        t = i / 24
        off = bend * math.sin(math.pi * t * .9)
        ww = w * (1 - .55 * t ** 3)
        p = at(base, u, n * t, off)
        spine.append(at(p, u, 0, ww / 2))
        edge.append(at(p, u, 0, -ww / 2))
        hamon.append(at(p, u, 0, -ww / 2 + 1.6 + .8 * math.sin(t * 19)))
    m = m_poly(spine + [tip] + edge[::-1])
    ic.paint(m, pal, glow=glow)
    ic.paint(m_line(hamon[1:-3], 1), WHITE, shade="flat", tones=4, outline=None)
    ic.ellipse(*at(base, u, -1), 5.5, 5.5, tsuba)
    end = at(base, u, -14)
    ic.paint(m_line([at(base, u, -3), end], 5), grip)
    for k in range(5, 14, 3):
        p = at(base, u, -k)
        ic.px(p[0], p[1], (230, 220, 200))
        ic.px(*at(p, u, 0, 1), (230, 220, 200))


def spear(ic, butt, tip, head_len=18, head_w=10, shaft=WOOD, head=STEEL, band=GOLD, glow=None, shaft_w=4):
    u, n = unit(butt, tip)
    neck = at(butt, u, n - head_len)
    ic.paint(m_line([butt, at(neck, u, 2)], shaft_w), shaft)
    m = m_poly([at(neck, u, 0), at(neck, u, head_len * .35, head_w / 2), tip, at(neck, u, head_len * .35, -head_w / 2)])
    ic.paint(m, head, glow=glow)
    ic.paint(m_line([at(neck, u, 2), at(neck, u, head_len * .8)], 1), head, shade="flat", tones=4, outline=None)
    ic.paint(m_line([at(neck, u, -1, 3.5), at(neck, u, -1, -3.5)], 3), band)
    return neck


def scythe(ic, butt, top, reach=34, droop=14, side=1, shaft=SHADOW, edge=None, glow=None):
    """Cán từ butt lên top, lưỡi cong vươn ngang về phía side."""
    edge = edge or ic.E
    u, n = unit(butt, top)
    ic.paint(m_line([butt, top], 4), shaft)
    ic.paint(m_line([at(butt, u, n * .55, 3), at(butt, u, n * .55, -3)], 3), GOLD)
    outer, inner = [], []
    for i in range(21):
        t = i / 20
        x = reach * t
        y = droop * t * t
        th = 9 * (1 - t) ** .7
        outer.append(at(top, u, -y, -side * x))
        inner.append(at(top, u, -y - th, -side * x * .96))
    m = m_poly(outer + inner[::-1])
    ic.paint(m, edge, glow=glow)
    ic.paint(m_line(outer[1:-2], 1), edge, shade="flat", tones=4, outline=None)


def bow(ic, cx, cy, r, mid_deg, span=110, pal=WOOD, string=WHITE, draw=0.0, width=5):
    """Cung: vành theo cung tròn, dây nối hai đầu (draw>0: kéo dây về phía tâm)."""
    a0, a1 = mid_deg - span / 2, mid_deg + span / 2
    ic.paint(m_crescent(cx, cy, r, a0, a1, width, taper=False) | m_crescent(cx, cy, r + 1, mid_deg - 8, mid_deg + 8, width + 2, taper=False), pal)
    e0, e1 = polar(cx, cy, r - width / 2, a0), polar(cx, cy, r - width / 2, a1)
    mid = polar(cx, cy, r - width / 2 - draw, mid_deg)
    nock = polar(cx, cy, r * math.cos(math.radians(span / 2)) - draw, mid_deg)
    ic.paint(m_line([e0, nock, e1], 1), string, shade="flat", tones=3, outline=None)
    ic.paint(m_line([polar(cx, cy, r - 1, mid_deg - 6), polar(cx, cy, r - 1, mid_deg + 6)], 3), LEATHER, outline=None)
    return nock, mid


def arrow(ic, tail, tip, head=STEEL, shaft=WOOD, fletch=WHITE, head_len=8, head_w=7, w=2, glow=None):
    u, n = unit(tail, tip)
    neck = at(tail, u, n - head_len)
    ic.paint(m_line([tail, at(neck, u, 1)], w + 1), shaft)
    for s in (1, -1):
        ic.paint(m_poly([at(tail, u, 1), at(tail, u, 9), at(tail, u, 3, s * 4.5), at(tail, u, -2, s * 4.5)]), fletch)
    ic.paint(m_poly([tip, at(neck, u, 0, head_w / 2), at(neck, u, 2), at(neck, u, 0, -head_w / 2)]), head, glow=glow)


def tower_shield(ic, cx, cy, w, h, face, rim=GOLD, boss=None):
    top, bot = cy - h / 2, cy + h / 2
    pts = [(cx - w / 2, top + 4), (cx - w / 4, top), (cx + w / 4, top), (cx + w / 2, top + 4), (cx + w / 2, bot - h * .28),
           (cx, bot), (cx - w / 2, bot - h * .28)]
    outer = ic.paint(m_poly(pts), rim)
    s = 1 - 7 / w
    inner = m_poly([(cx + (x - cx) * s, cy + (y - cy) * (1 - 7 / h)) for x, y in pts])
    ic.paint(inner, face, outline=rim[0])
    if boss:
        ic.disc(cx, cy - h * .05, w * .14, boss)
    return outer


def hammer(ic, end, head, head_w=16, head_h=10, pal=STEEL, shaft=WOOD):
    u, n = unit(end, head)
    ic.paint(m_line([end, head], 5), shaft)
    hp = [at(head, u, -head_h / 2, -head_w / 2), at(head, u, -head_h / 2, head_w / 2), at(head, u, head_h / 2, head_w / 2),
          at(head, u, head_h / 2, -head_w / 2)]
    ic.paint(m_poly(hp), pal)


# ------------------------------------------------------------------ nguyên tố
def flame_mask(cx, by, w, h, lean=0.0, lobes=3, phase=0.0):
    pts = []
    n = 36
    for i in range(n + 1):
        t = i / n  # 0 → 1 quanh từ trái lên đỉnh rồi xuống phải
        a = math.pi * (1 - t)
        rx = w / 2 * math.sin(a) ** .6 if 0 < t < 1 else 0
        side = -1 if t < .5 else 1
        hh = h * (1 - abs(2 * t - 1)) ** 1.8
        wob = math.sin(t * lobes * 2 * math.pi + phase) * w * .09
        x = cx + side * (w / 2) * (1 - (1 - abs(2 * t - 1)) ** 1.2) * 1.0 + wob + lean * hh / h * h * .3
        y = by - w * .2 - hh
        pts.append((x, y))
    bottom = [(cx + math.cos(math.radians(a)) * w / 2, by - w * .2 + math.sin(math.radians(a)) * w * .32) for a in range(0, 181, 15)]
    return m_poly(pts + bottom) | m_ellipse(cx, by - w * .22, w / 2, w * .3)


def flame(ic, cx, by, w, h, pal=None, lean=0.0, glow=True, phase=0.0):
    pal = pal or ic.E
    m = flame_mask(cx, by, w, h, lean, phase=phase)
    m |= flame_mask(cx - w * .26, by - h * .05, w * .5, h * .62, lean - .4, 2, phase + 1)
    m |= flame_mask(cx + w * .27, by - h * .02, w * .46, h * .55, lean + .4, 2, phase + 2)
    ic.paint(m, pal, shade="core", outline=pal[0], glow=pal[3] if glow else None)
    core = flame_mask(cx + lean * 2, by - 1, w * .45, h * .5, lean)
    ic.paint(core & m, pal, shade="flat", tones=4, outline=None)
    return m


def drop(ic, cx, cy, r, pal, outline=INK):
    m = m_disc(cx, cy, r) | m_poly([(cx, cy - r * 2.3), (cx - r * .92, cy - r * .35), (cx + r * .92, cy - r * .35)])
    ic.paint(m, pal, shade="radial", center=(cx - r * .4, cy - r * .5, r * 1.6), outline=outline)
    ic.px(cx - r * .45, cy - r * .2, (255, 255, 255))
    return m


def snowflake(ic, cx, cy, r, pal, w=3, glow=True):
    m = np.zeros(XX.shape, bool)
    for i in range(6):
        a = 90 + i * 60
        m |= m_line([(cx, cy), polar(cx, cy, r, a)], w)
        for f, ln in ((.45, .32), (.72, .24)):
            b = polar(cx, cy, r * f, a)
            for s in (-1, 1):
                m |= m_line([b, polar(b[0], b[1], r * ln, a + s * 50)], max(1, w - 1))
    m |= m_star(cx, cy, r * .22, r * .14, 6, 90)
    ic.paint(m, pal, shade="core", outline=INK, glow=pal[3] if glow else None)
    return m


def crystal(ic, base, tip, w, pal, glow=None):
    """Tinh thể dài sáu mặt: mặt trái sáng, mặt phải tối."""
    u, n = unit(base, tip)
    sh = at(base, u, n * .78)
    m = m_poly([at(base, u, 0, w * .32), at(base, u, n * .08, w / 2), at(sh, u, 0, w / 2), tip, at(sh, u, 0, -w / 2),
                at(base, u, n * .08, -w / 2), at(base, u, 0, -w * .32)])
    ic.paint(m, pal, shade="flat", tones=2, glow=glow)
    left = m_poly([at(base, u, 0, w * .32), at(base, u, n * .08, w / 2), at(sh, u, 0, w / 2), tip, at(sh, u, 0, 0), at(base, u, 0, 0)])
    ic.paint(left & m, pal, shade="flat", tones=3, outline=None)
    ic.paint(m_line([at(base, u, n * .1, w * .18), at(sh, u, -1, w * .18)], 1) & m, pal, shade="flat", tones=4, outline=None)
    ic.paint(m_line([at(base, u, n * .1, -w * .3), at(sh, u, 0, -w * .3)], 1) & m, pal, shade="flat", tones=1, outline=None)
    return m


def wave_crest(ic, x0, base_y, w, h, pal, foam=WHITE, flip=False):
    """Con sóng cuộn: thân dâng lên, đỉnh cuộn về phía trước, bọt trắng trên đỉnh."""
    s = -1 if flip else 1
    ox = x0 + (w if flip else 0)
    pts = [(ox, base_y)]
    for i in range(31):
        t = i / 30
        x = ox + s * w * t
        y = base_y - h * (math.sin(t * math.pi * .78) ** 1.5) * (1 if t < .78 else (1 - (t - .78) * 2.2))
        pts.append((x, y))
    pts.append((ox + s * w, base_y))
    body = m_poly(pts)
    cx, cy, r = ox + s * w * .66, base_y - h * .7, h * .32
    curl = m_disc(cx, cy, r) & ~m_disc(cx + s * r * .25, cy + r * .3, r * .6)
    m = body | curl
    m &= ~m_disc(cx + s * r * .25, cy + r * .3, r * .55)
    ic.paint(m, pal, light=(1, 1))
    crest = m & ~np.roll(m, 3, axis=0)
    ic.paint(crest, foam, shade="flat", tones=3, outline=None)
    return m


def spiral_mask(cx, cy, r, turns, w, phase=0.0, ry=None):
    ry = r if ry is None else ry
    pts = []
    for i in range(120):
        t = i / 119
        a = phase + t * turns * 2 * math.pi
        pts.append((cx + math.cos(a) * r * t, cy + math.sin(a) * ry * t))
    return m_line(pts, w)


def sun(ic, cx, cy, r, pal, rays=12, ray_len=None, rot=0, core_pal=None):
    ray_len = ray_len or r * .7
    m = np.zeros(XX.shape, bool)
    for i in range(rays):
        a = rot + i * 360 / rays
        m |= m_poly([polar(cx, cy, r * .8, a - 360 / rays * .28), polar(cx, cy, r + ray_len * (1 if i % 2 == 0 else .62), a),
                     polar(cx, cy, r * .8, a + 360 / rays * .28)])
    ic.paint(m, pal, shade="core", outline=pal[1], glow=pal[3])
    ic.paint(m_disc(cx, cy, r), core_pal or pal, shade="radial", center=(cx - r * .3, cy - r * .3, r * 1.5))


def moon(ic, cx, cy, r, pal, cut=(0.42, -0.25), glow=True):
    m = m_disc(cx, cy, r) & ~m_disc(cx + r * cut[0] * 2, cy + r * cut[1] * 2, r * .92)
    ic.paint(m, pal, glow=pal[3] if glow else None)
    return m


def star(ic, cx, cy, r, pal, n=5, ri=None, rot=-90, **kw):
    return ic.paint(m_star(cx, cy, r, ri or r * .45, n, rot), pal, **kw)


def burst(ic, cx, cy, r, pal=None, n=8, ri=None, rot=0, glow=True):
    pal = pal or ic.E
    pts = []
    for i in range(n * 2):
        rr = r * (1 if i % 4 == 0 else .72) if i % 2 == 0 else (ri or r * .38)
        pts.append(polar(cx, cy, rr, rot + i * 180 / n))
    return ic.energy(m_poly(pts), pal, glow=glow)


def orb(ic, cx, cy, r, pal, glow=True):
    m = m_disc(cx, cy, r)
    ic.paint(m, pal, shade="radial", center=(cx - r * .35, cy - r * .35, r * 1.55), glow=pal[3] if glow else None)
    ic.px(cx - r * .4, cy - r * .45, (255, 255, 255))
    ic.px(cx - r * .4 + 1, cy - r * .45, (255, 255, 255))
    return m


def heart(ic, cx, cy, r, pal, outline=INK, glow=None):
    m = m_disc(cx - r * .48, cy - r * .2, r * .56) | m_disc(cx + r * .48, cy - r * .2, r * .56)
    m |= m_poly([(cx - r * 1.02, cy - r * .05), (cx + r * 1.02, cy - r * .05), (cx, cy + r * .95)])
    ic.paint(m, pal, outline=outline, glow=glow)
    ic.px(cx - r * .6, cy - r * .42, (255, 255, 255))
    return m


def note(ic, cx, cy, s, pal, double=False):
    """Nốt nhạc: đầu nốt nghiêng, thân, cờ."""
    m = m_ellipse(cx, cy, s * .55, s * .4)
    m |= m_line([(cx + s * .45, cy - 1), (cx + s * .45, cy - s * 1.8)], max(2, s * .22))
    if double:
        m |= m_ellipse(cx + s * 1.3, cy - s * .3, s * .55, s * .4)
        m |= m_line([(cx + s * 1.75, cy - s * .3 - 1), (cx + s * 1.75, cy - s * 2.1)], max(2, s * .22))
        m |= m_poly([(cx + s * .45, cy - s * 1.8), (cx + s * 1.75, cy - s * 2.1), (cx + s * 1.75, cy - s * 1.65), (cx + s * .45, cy - s * 1.35)])
    else:
        m |= m_poly([(cx + s * .45, cy - s * 1.8), (cx + s * 1.2, cy - s * 1.2), (cx + s * 1.1, cy - s * .9), (cx + s * .45, cy - s * 1.35)])
    return ic.paint(m, pal)


def bubble(ic, cx, cy, r, pal):
    ic._put(m_disc(cx, cy, r), pal[2], 80)
    ic.paint(m_ring(cx, cy, r, 1.4), pal, shade="flat", tones=3, outline=None)
    ic.paint(m_crescent(cx, cy, r - 1.5, 200, 250, max(1.5, r * .22)), WHITE, shade="flat", tones=4, outline=None)


def cloud(ic, cx, cy, w, pal):
    m = m_ellipse(cx, cy + w * .08, w * .5, w * .2)
    for dx, dy, r in ((-.25, -.05, .2), (0.0, -.16, .26), (.24, -.06, .19)):
        m |= m_disc(cx + w * dx, cy + w * dy, w * r)
    return ic.paint(m, pal, light=(0, 1))


def crown(ic, cx, cy, w, h, pal, points=5, gem=None):
    pts = [(cx - w / 2, cy + h / 2)]
    for i in range(points * 2 - 1):
        x = cx - w / 2 + w * i / (points * 2 - 2)
        y = cy - h / 2 if i % 2 == 0 else cy + h * .05
        pts.append((x, y))
    pts.append((cx + w / 2, cy + h / 2))
    ic.poly(pts, pal)
    ic.paint(m_poly([(cx - w / 2, cy + h * .22), (cx + w / 2, cy + h * .22), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]), pal, outline=pal[0])
    for i in range(0, points * 2 - 1, 2):
        x = cx - w / 2 + w * i / (points * 2 - 2)
        ic.disc(x, cy - h / 2, 2.2, gem or pal, outline=INK)
    if gem:
        ic.paint(m_poly([(cx, cy + h * .14), (cx + 4, cy + h * .36), (cx, cy + h * .58), (cx - 4, cy + h * .36)]), gem)


def eye(ic, cx, cy, r, iris, pupil=INK):
    m = m_poly([polar(cx, cy, r, 180), (cx - r * .4, cy - r * .62), (cx + r * .4, cy - r * .62), polar(cx, cy, r, 0),
                (cx + r * .4, cy + r * .62), (cx - r * .4, cy + r * .62)])
    ic.paint(m, WHITE, light=(0, 1))
    ic.paint(m_disc(cx, cy, r * .45) & m, iris, shade="radial", center=(cx - r * .15, cy - r * .2, r * .6), outline=None)
    ic.paint(m_disc(cx, cy, r * .18), [pupil] * 5, shade="flat", outline=None)
    ic.px(cx - r * .2, cy - r * .22, (255, 255, 255))
    return m


def bell(ic, cx, cy, s, pal=GOLD):
    m = m_poly([(cx - s * .35, cy - s * .55), (cx + s * .35, cy - s * .55), (cx + s * .55, cy + s * .25), (cx + s * .75, cy + s * .5),
                (cx - s * .75, cy + s * .5), (cx - s * .55, cy + s * .25)]) | m_disc(cx, cy - s * .55, s * .36)
    ic.paint(m, pal)
    ic.paint(m_rect_line(cx - s * .78, cy + s * .42, cx + s * .78, cy + s * .58), pal, outline=INK)
    ic.disc(cx, cy + s * .7, s * .16, pal)
    ic.paint(m_ring(cx, cy - s * .95, s * .16, 2), pal, outline=INK)
    return m


def m_rect_line(x0, y0, x1, y1):
    return m_poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def clock(ic, cx, cy, r, pal, h_deg=-60, m_deg=30, face=IVORY, ticks=12):
    ic.disc(cx, cy, r, pal)
    ic.paint(m_disc(cx, cy, r - 3.5), face, shade="radial", center=(cx - r * .3, cy - r * .3, r * 1.6), outline=pal[0])
    for i in range(ticks):
        p = polar(cx, cy, r - 5.5, i * 360 / ticks)
        ic.px(p[0], p[1], INK)
    ic.paint(m_line([(cx, cy), polar(cx, cy, r * .45, h_deg)], 3), [INK] * 5, shade="flat", outline=None)
    ic.paint(m_line([(cx, cy), polar(cx, cy, r * .72, m_deg)], 2), [INK] * 5, shade="flat", outline=None)
    ic.disc(cx, cy, 2, GOLD, outline=None)


def hourglass(ic, cx, cy, w, h, sand, frame=GOLD):
    glass = m_poly([(cx - w / 2 + 2, cy - h / 2 + 3), (cx + w / 2 - 2, cy - h / 2 + 3), (cx + 2, cy), (cx + w / 2 - 2, cy + h / 2 - 3),
                    (cx - w / 2 + 2, cy + h / 2 - 3), (cx - 2, cy)])
    ic._put(glass, (220, 236, 255), 110)
    ic.paint(m_ring_poly(glass), WHITE, shade="flat", tones=2, outline=None)
    top = glass & (YY < cy) & (YY > cy - h * .2)
    bot = glass & (YY > cy + h * .18)
    ic.paint(top, sand, shade="flat", tones=3, outline=None)
    ic.paint(bot, sand, light=(1, 1), outline=None)
    ic.paint(m_line([(cx, cy), (cx, cy + h * .3)], 1), sand, shade="flat", tones=4, outline=None)
    for y in (cy - h / 2, cy + h / 2 - 4):
        ic.paint(m_rect_line(cx - w / 2 - 1, y, cx + w / 2 + 1, y + 4), frame)
    for x in (cx - w / 2, cx + w / 2 - 2):
        ic.paint(m_rect_line(x, cy - h / 2 + 3, x + 2, cy + h / 2 - 3), frame, outline=INK)


def m_ring_poly(m):
    """Viền 1 px phía trong của một mặt nạ."""
    return m & ~ero4(m)


def crow(ic, cx, cy, s, pal=SHADOW, flip=False, wing_up=True, eye_col=None, glow=None):
    f = -1 if flip else 1
    X = lambda dx: cx + f * dx * s
    body = m_ellipse(cx, cy, s * .55, s * .26)
    head = m_disc(X(.55), cy - s * .12, s * .22)
    beak = m_poly([(X(.72), cy - s * .2), (X(1.05), cy - s * .06), (X(.72), cy - s * .02)])
    tail = m_poly([(X(-.45), cy - s * .05), (X(-1.0), cy - s * .25), (X(-1.05), cy + s * .12), (X(-.45), cy + s * .14)])
    wy = -1 if wing_up else 1
    wing = m_poly([(X(-.2), cy - s * .05), (X(.25), cy - s * .08), (X(-.05), cy + wy * s * .95), (X(-.35), cy + wy * s * .7),
                   (X(-.55), cy + wy * s * .45)])
    if glow:
        ic.glow(tail | body | head | wing | beak, glow, size=.6)
    ic.paint(tail | body | head, pal)
    ic.paint(wing, pal, light=(1, 1))
    ic.paint(beak, GOLD, outline=INK)
    ic.px(X(.6), cy - s * .18, eye_col or ic.E[4])


def figure(ic, cx, by, h, pal, pose="stand", outline=INK, alpha=None, lean=0.0):
    """Bóng người đơn giản: đầu, thân, tay, chân. pose: stand | run | kick."""
    hd = h * .12
    head = (cx + lean * h * .25, by - h + hd)
    neck = (cx + lean * h * .18, by - h * .74)
    hip = (cx, by - h * .42)
    m = m_disc(head[0], head[1], hd)
    m |= m_taper(neck, hip, h * .2, h * .15)
    w = max(3, h * .1)
    if pose == "run":
        legs = [[hip, (cx + h * .16, by - h * .2), (cx + h * .3, by)], [hip, (cx - h * .1, by - h * .18), (cx - h * .3, by - h * .08)]]
        arms = [[neck, (cx + h * .2, by - h * .62), (cx + h * .32, by - h * .72)], [neck, (cx - h * .16, by - h * .58), (cx - h * .26, by - h * .44)]]
    elif pose == "kick":
        legs = [[hip, (cx + h * .3, by - h * .5), (cx + h * .55, by - h * .62)], [hip, (cx - h * .06, by - h * .2), (cx - h * .05, by)]]
        arms = [[neck, (cx - h * .2, by - h * .66), (cx - h * .34, by - h * .78)], [neck, (cx + h * .1, by - h * .6), (cx + h * .02, by - h * .5)]]
    else:
        legs = [[hip, (cx + h * .08, by - h * .2), (cx + h * .1, by)], [hip, (cx - h * .08, by - h * .2), (cx - h * .1, by)]]
        arms = [[neck, (cx + h * .16, by - h * .55), (cx + h * .18, by - h * .4)], [neck, (cx - h * .16, by - h * .55), (cx - h * .18, by - h * .4)]]
    for limb in legs + arms:
        m |= m_line(limb, w)
    if alpha is not None:
        ic._put(m, pal[2], alpha)
        return m
    ic.paint(m, pal, outline=outline)
    return m


def boot(ic, x, y, s, pal, cuff, sole, armored=False):
    """Ủng nhìn nghiêng, mũi quay sang phải; (x, y) là góc trên-trái, s = tỉ lệ (1 ≈ cao 46 px)."""
    P = lambda pts: [(x + px * s, y + py * s) for px, py in pts]
    ic.poly(P([(3, 0), (19, 0), (19, 25), (24, 28), (32, 30), (38, 33), (41, 37), (41, 42), (0, 42), (0, 30), (2, 22)]), pal)
    if armored:
        for k in range(3):
            ic.paint(m_line(P([(19 + k * 6, 29 + k * 1.5), (19 + k * 6, 41)]), 1), pal, shade="flat", tones=1, outline=None)
        ic.disc(*P([(10, 30)])[0], 3 * s, cuff)
    ic.poly(P([(1, -1), (21, -1), (21, 7), (1, 7)]), cuff)
    ic.poly(P([(-1, 41), (42, 41), (42, 46), (-1, 46)]), sole)
    ic.poly(P([(-1, 44), (11, 44), (11, 49), (-1, 49)]), sole)


def hooded(ic, cx, top, h, pal, eyes=None, cut=None):
    """Người trùm mũ choàng nhìn thẳng, gấu áo rách. cut: chỉ vẽ phần trên y < cut (phần dưới tan biến)."""
    w = h * .66
    hood = m_poly([(cx, top), (cx + w * .17, top + h * .05), (cx + w * .27, top + h * .16), (cx + w * .29, top + h * .32),
                   (cx - w * .29, top + h * .32), (cx - w * .27, top + h * .16), (cx - w * .17, top + h * .05)])
    hem = []
    for i in range(9):
        x = cx + w * .56 - i * w * 1.12 / 8
        hem.append((x, top + h - (0 if i % 2 == 0 else h * .07)))
    cloak = m_poly([(cx - w * .24, top + h * .26), (cx + w * .24, top + h * .26), (cx + w * .44, top + h * .4)] + hem +
                   [(cx - w * .44, top + h * .4)])
    body = hood | cloak
    if cut is not None:
        body &= YY < cut
    ic.paint(body & ~hood, pal, light=(1, 0))
    ic.paint(hood & body, pal)
    for dx in (-w * .14, w * .16):
        ic.paint(m_line([(cx + dx, top + h * .45), (cx + dx * 1.5, top + h * .9)], 1) & body, pal, shade="flat", tones=1, outline=None)
    face = m_ellipse(cx, top + h * .25, w * .19, h * .1)
    ic.paint(face, [INK] * 5, shade="flat", outline=None)
    if eyes:
        for dx in (-w * .08, w * .08):
            ic.px(cx + dx, top + h * .25, eyes)
    return body


def speed_lines(ic, lines, pal=None, w=2):
    pal = pal or ic.E
    for (x0, y0), (x1, y1) in lines:
        ic.paint(m_line([(x0, y0), (x1, y1)], w), pal, shade="flat", tones=3, outline=None)
        ic.px(x1, y1, pal[4])


def shock_ring(ic, cx, cy, rx, ry, w, pal=None, glow=True):
    pal = pal or ic.E
    d = ((XX + .5 - cx) / rx) ** 2 + ((YY + .5 - cy) / ry) ** 2
    d2 = ((XX + .5 - cx) / (rx - w)) ** 2 + ((YY + .5 - cy) / max(1, ry - w * ry / rx)) ** 2
    return ic.energy((d <= 1) & (d2 > 1), pal, glow=glow)


def cracks(ic, cx, cy, arms, length, glow_pal=None, seed=1, w=2):
    rnd = np.random.default_rng(seed)
    m = np.zeros(XX.shape, bool)
    for a in arms:
        pts = [(cx, cy)]
        p = (cx, cy)
        for k in range(4):
            a2 = a + rnd.uniform(-25, 25)
            p = polar(p[0], p[1], length / 4 * (1 + rnd.uniform(-.2, .2)), a2)
            pts.append(p)
        m |= m_line(pts, w)
    ic.paint(m, glow_pal or [INK] * 5, shade="core" if glow_pal else "flat", outline=INK if glow_pal else None,
             glow=glow_pal[3] if glow_pal else None)
    return m


def chain(ic, p0, p1, n, pal=STEEL):
    u, ln = unit(p0, p1)
    for i in range(n):
        c = at(p0, u, ln * (i + .5) / n)
        if i % 2 == 0:
            ang = math.degrees(math.atan2(u[1], u[0]))
            m = _oval_ring(c, ln / n * .75, 4.2, ang, 2)
        else:
            ang = math.degrees(math.atan2(u[1], u[0]))
            m = _oval_ring(c, ln / n * .6, 2.6, ang, 2)
        ic.paint(m, pal)


def _oval_ring(c, a, b, ang, w):
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    x, y = XX + .5 - c[0], YY + .5 - c[1]
    u, v = x * ca + y * sa, -x * sa + y * ca
    d = (u / a) ** 2 + (v / b) ** 2
    d2 = (u / max(1, a - w)) ** 2 + (v / max(1, b - w)) ** 2
    return (d <= 1) & (d2 > 1)


def sparkles(ic, pts, colour=(255, 255, 255)):
    for p in pts:
        x, y, s = p if len(p) == 3 else (*p, 2)
        ic.sparkle(x, y, s, colour)


def plus(ic, cx, cy, s, pal=None):
    pal = pal or ic.E
    m = m_rect_line(cx - s * .3, cy - s, cx + s * .3, cy + s) | m_rect_line(cx - s, cy - s * .3, cx + s, cy + s * .3)
    return ic.paint(m, pal)


def rot_pts(pts, ox, oy, deg, scale=1.0):
    """Xoay và dời các điểm vẽ ở toạ độ riêng (gốc 0,0) tới (ox, oy)."""
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    return [(ox + (x * ca - y * sa) * scale, oy + (x * sa + y * ca) * scale) for x, y in pts]


def mix_pal(pal, other, t):
    return tuple(mix(a, b, t) for a, b in zip(pal, other))


__all__ = [n for n in dir() if not n.startswith("_")] + ["_oval_ring"]
