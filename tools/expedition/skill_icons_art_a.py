"""Công thức icon: Miran (kiếm mảnh + súng gió), Karen (cọ vẽ nắng), Park (khiên tháp lò rèn), Se Ok (cung băng)."""

from __future__ import annotations

import math

import numpy as np

from skill_icons_kit import (BRONZE, CORAL, GOLD, HEAL, INK, IVORY, LEATHER, RED, STEEL, STONE, WHITE, WOOD, ELEM,
                             lift, m_crescent, m_disc, m_ellipse, m_line, m_poly, m_rect, m_ring, m_taper)
import skill_icons_motifs as M

FROST = ELEM["Frost"]
TIDE = ELEM["Tide"]
PYRE = ELEM["Pyre"]
ICE = ELEM["Frost"]
IRON = ((30, 28, 38), (62, 58, 72), (98, 94, 110), (140, 136, 152), (190, 188, 204))


# ================================================================ Miran — Verdant
def gus_basic(ic):
    ic.slash(50, 52, 31, 196, 286, 6)
    ic.slash(46, 46, 33, 6, 118, 10)
    M.rapier(ic, (30, 68), (74, 22))
    ic.sparkle(74, 22, 4)


def gus_gale_lunge(ic):
    E = ic.E
    ic.energy(m_crescent(40, 52, 26, 120, 330, 7, ry=16), E)
    M.speed_lines(ic, [((12, 30), (34, 30)), ((10, 44), (28, 44)), ((14, 72), (36, 72)), ((20, 82), (34, 82))])
    M.rapier(ic, (28, 62), (86, 40))
    ic.sparkle(84, 41, 4)
    M.drop(ic, 72, 64, 3.6, RED)
    M.drop(ic, 82, 72, 2.8, RED)


def gus_overcharge(ic):
    E = ic.E
    ic.energy(m_taper((42, 52), (78, 22), 8, 2), E)
    M.burst(ic, 74, 26, 13, E, n=6)
    # giáp vỡ đôi
    ic.poly([(64, 14), (74, 12), (73, 22), (68, 30), (62, 22)], STEEL)
    ic.poly([(78, 14), (88, 18), (84, 28), (76, 34), (75, 24)], STEEL)
    ic.paint(m_line([(70, 18), (73, 22), (70, 26)], 1), [INK] * 5, shade="flat", outline=None)
    # súng ma đạo
    body = M.rot_pts([(0, -4), (28, -4), (28, 3), (0, 3)], 30, 62, -38)
    ic.poly(body, STEEL)
    ic.paint(m_line(M.rot_pts([(4, -1), (24, -1)], 30, 62, -38), 1), E, shade="flat", tones=4, outline=None)
    ic.poly(M.rot_pts([(-8, -6), (6, -6), (6, 6), (-8, 6)], 30, 62, -38), GOLD)
    ic.poly(M.rot_pts([(-8, 3), (-1, 3), (-5, 20), (-14, 17)], 30, 62, -38), WOOD)
    ic.paint(m_ring(*M.rot_pts([(1, 9)], 30, 62, -38)[0], 4.5, 1.6), GOLD, outline=None)
    ic.disc(*M.rot_pts([(28, -0.5)], 30, 62, -38)[0], 3.2, E, outline=None, shade="flat", tones=4)


def gus_ult_tempest(ic):
    E = ic.E
    for a in (-20, 70, 160, 250):
        ic.slash(48, 48, 38, a, a + 75, 11)
    M.rapier(ic, (24, 74), (78, 18), w=6)
    M.rapier(ic, (72, 74), (18, 18), w=6)
    M.burst(ic, 48, 46, 11, E, n=4, rot=45)
    ic.sparkle(48, 46, 5)


def gus_passive(ic):
    E = ic.E
    for s in (-1, 1):
        feathers = []
        for k in range(4):
            a = -90 + s * (35 + k * 17)
            feathers.append(m_taper((48 + s * 6, 56), M.polar(48 + s * 6, 56, 30 - k * 3, a), 9, 2))
        m = feathers[0] | feathers[1] | feathers[2] | feathers[3]
        ic.paint(m, E, glow=E[3])
    M.rapier(ic, (48, 74), (48, 14))
    ic.disc(48, 58, 5, GOLD)
    ic.disc(48, 58, 2.4, E, outline=None, shade="flat", tones=4)


def gustave_blade_focus(ic):
    E = ic.E
    for k, x in enumerate((20, 34)):
        ic.paint(m_ellipse(x, 78 - k * 6, 5, 2.4), E, shade="flat", tones=1, outline=None)
    M.speed_lines(ic, [((12, 50), (30, 50)), ((14, 60), (34, 60)), ((18, 40), (30, 40))])
    M.boot(ic, 30, 30, .95, LEATHER, E, IRON)
    ic.slash(66, 36, 20, 240, 350, 7)
    M.blade(ic, (66, 44), (86, 20), 5)
    ic.sparkle(86, 20, 3)


def gustave_blade_ward(ic):
    E = ic.E
    for k, x in enumerate((26, 48, 70)):
        pts = [(x + math.sin(t / 7 + k) * 5, t) for t in range(10, 88, 3)]
        ic.energy(m_line(pts, 6 - abs(k - 1)), E, glow=E[3])
    ic.poly([(38, 34), (58, 34), (58, 50), (48, 62), (38, 50)], lift(E, .1), outline=E[0])
    ic.poly([(42, 38), (54, 38), (54, 49), (48, 56), (42, 49)], E, shade="flat", tones=4, outline=None)
    for y in (66, 76):
        ic.poly([(64, y - 6), (72, y), (64, y + 6), (60, y + 6), (68, y), (60, y - 6)], GOLD)


def gustave_blade_surge(ic):
    E = ic.E
    for k in range(5):
        r = 10 + k * 5
        ic.slash(22 + k * 12, 46, r, -62, 62, 3 + k, lift(E, .12) if k % 2 else E)
    M.rapier(ic, (12, 84), (40, 56), w=5)
    M.speed_lines(ic, [((12, 22), (24, 22)), ((12, 66), (22, 66))])

# ================================================================ Karen — Solar (họa sĩ)
def _brush(ic, end, tip, paint):
    u, n = M.unit(end, tip)
    ic.paint(m_line([end, M.at(end, u, n - 12)], 4), WOOD)
    ic.paint(m_taper(M.at(end, u, n - 14), M.at(end, u, n - 8), 6, 6), GOLD)
    ic.poly([M.at(end, u, n - 8, 3.5), M.at(end, u, n - 3, 3), tip, M.at(end, u, n - 3, -3), M.at(end, u, n - 8, -3.5)], paint)


def cel_basic(ic):
    E = ic.E
    m = m_crescent(48, 70, 42, 205, 335, 14)
    ic.energy(m, E)
    for k in (3, 7, 11):
        ic.paint(m_crescent(48, 70, 42 - k, 215, 325, 1, taper=False) & m, E, shade="flat", tones=2, outline=None)
    _brush(ic, (28, 80), (70, 34), E)
    ic.sparkle(72, 32, 4)


def cel_radiant_mend(ic):
    E = ic.E
    M.heart(ic, 46, 50, 24, CORAL, glow=E[3])
    ic.paint(m_crescent(40, 46, 13, 200, 300, 4), E, shade="flat", tones=4, outline=None)
    for x, y, s in ((76, 30, 6), (18, 28, 5), (78, 70, 4)):
        M.plus(ic, x, y, s, HEAL)
    ic.sparkle(30, 74, 3)


def cel_sun_brand(ic):
    E = ic.E
    ic.energy(m_taper((18, 10), (44, 44), 3, 8), E)
    ic.energy(m_taper((82, 12), (54, 44), 3, 8), E)
    ic.paint(m_ring(48, 52, 26, 3), RED, shade="flat", tones=2)
    for a in (0, 90, 180, 270):
        p0, p1 = M.polar(48, 52, 20, a), M.polar(48, 52, 32, a)
        ic.paint(m_line([p0, p1], 3), RED, shade="flat", tones=2)
    M.sun(ic, 48, 52, 11, E, rays=8, ray_len=6)


def cel_ult_aurora_canvas(ic):
    E = ic.E
    for a in range(200, 341, 20):
        ic.energy(m_taper(M.polar(48, 46, 24, a), M.polar(48, 46, 44, a), 6, 1), E, glow=False)
    ic.paint(m_line([(30, 54), (18, 88)], 4), WOOD)
    ic.paint(m_line([(66, 54), (78, 88)], 4), WOOD)
    ic.paint(m_line([(48, 60), (52, 88)], 4), WOOD)
    ic.poly([(20, 18), (76, 18), (76, 60), (20, 60)], WOOD)
    ic.poly([(24, 22), (72, 22), (72, 56), (24, 56)], [(70, 110, 200)] * 5, shade="flat", outline=None)
    ic.paint(m_rect(24, 22, 72, 30), [(60, 80, 170)] * 5, shade="flat", outline=None)
    ic.paint(m_rect(24, 38, 72, 46) & ~m_disc(48, 50, 13), [(236, 110, 90)] * 5, shade="flat", outline=None)
    ic.paint(m_disc(48, 50, 12) & m_rect(24, 22, 72, 50), E, shade="radial", center=(46, 46, 14), outline=None)
    ic.paint(m_rect(24, 50, 72, 56), [(90, 60, 110)] * 5, shade="flat", outline=None)
    for k, col in enumerate(((240, 80, 80), (90, 150, 250), (255, 220, 80))):
        ic.paint(m_crescent(48, 70, 40 - k * 3, 200, 340, 2.4, taper=False) & m_rect(24, 22, 72, 50), [col] * 5,
                 shade="flat", outline=None)
    ic.sparkle(30, 26, 3)
    ic.sparkle(66, 28, 2)


def cel_passive(ic):
    E = ic.E
    pal = m_ellipse(48, 52, 32, 24) & ~m_disc(64, 64, 6) & ~m_ellipse(80, 50, 8, 6)
    ic.paint(pal, WOOD)
    for (x, y), col in zip(((34, 44), (48, 38), (62, 44), (36, 60)), (RED, ELEM["Tide"], E, HEAL)):
        ic.disc(x, y, 5.6, col, shade="radial", center=(x - 2, y - 2, 7))
    _brush(ic, (78, 84), (52, 56), E)
    M.flame(ic, 48, 30, 10, 14, E)


def celine_prism_focus(ic):
    E = ic.E
    for k in range(7):
        a = 200 + k * 20
        p = M.polar(46, 62, 30, a)
        ic.paint(m_disc(p[0], p[1], 1.6), IVORY, shade="flat", tones=3, outline=None)
    _brush(ic, (82, 14), (44, 52), E)
    M.drop(ic, 38, 68, 9, E)
    ic.sparkle(26, 52, 3)
    ic.sparkle(58, 76, 2)


def celine_prism_ward(ic):
    E = ic.E
    ic.glow(m_rect(20, 20, 76, 80), E[3])
    cloth = [(18, 20)] + [(18 + k * 4, 72 + math.sin(k * 1.1) * 5) for k in range(16)] + [(78, 20)]
    ic.poly(cloth, IVORY, light=(1, 0))
    ic.paint(m_poly([(36, 30), (60, 30), (60, 48), (48, 62), (36, 48)]), E)
    ic.paint(m_line([(14, 18), (82, 18)], 5), WOOD)
    ic.disc(12, 18, 4, GOLD)
    ic.disc(84, 18, 4, GOLD)
    for k in range(3):
        ic.paint(m_line([(22 + k * 18, 24), (22 + k * 18, 66)], 1), IVORY, shade="flat", tones=1, outline=None)


def _splat(ic, cx, cy, r, pal, seed):
    import numpy as np
    rnd = np.random.default_rng(seed)
    m = m_disc(cx, cy, r)
    for k in range(7):
        a = rnd.uniform(0, 360)
        m |= m_disc(*M.polar(cx, cy, r * .9, a), r * rnd.uniform(.3, .5))
    ic.paint(m, pal)
    for k in range(3):
        a = 150 + k * 25 + rnd.uniform(-8, 8)
        p = M.polar(cx, cy, r * 1.8 + k * 3, a)
        ic.disc(p[0], p[1], 2.2 - k * .4, pal)


def celine_prism_surge(ic):
    _splat(ic, 26, 30, 10, RED, 1)
    _splat(ic, 64, 34, 9, ELEM["Tide"], 2)
    _splat(ic, 48, 68, 12, ic.E, 3)
    M.speed_lines(ic, [((10, 52), (24, 46)), ((72, 60), (86, 54)), ((80, 18), (88, 14))])


# ================================================================ Park — Pyre (khiên tháp)
def bas_basic(ic):
    E = ic.E
    M.speed_lines(ic, [((14, 34), (28, 34)), ((12, 50), (26, 50)), ((16, 66), (28, 66))])
    M.tower_shield(ic, 46, 50, 32, 50, IRON, BRONZE)
    M.flame(ic, 46, 60, 12, 18, E)
    M.burst(ic, 70, 46, 17, E, n=7)
    ic.sparkle(72, 46, 4)


def bas_bulwark(ic):
    E = ic.E
    ic.energy(m_crescent(48, 70, 40, 180, 360, 6, taper=False), E)
    ic.paint(m_rect(10, 78, 86, 86), STONE)
    M.tower_shield(ic, 48, 54, 38, 56, IRON, BRONZE)
    M.flame(ic, 48, 66, 14, 22, E)
    for x in (34, 62):
        ic.px(x, 40, GOLD[3])


def bas_anvil_crush(ic):
    E = ic.E
    ic.poly([(16, 56), (78, 56), (70, 64), (58, 66), (60, 78), (70, 84), (26, 84), (36, 78), (38, 66), (26, 64)], IRON)
    ic.poly([(78, 56), (88, 56), (78, 62)], IRON)
    M.burst(ic, 50, 52, 15, E, n=8)
    M.hammer(ic, (82, 14), (54, 40), head_w=22, head_h=13, pal=STEEL)
    for p in ((30, 40), (70, 66), (26, 52), (74, 44)):
        ic.px(*p, E[4])
        ic.px(p[0] + 1, p[1], E[3])


def bas_ult_bastion(ic):
    E = ic.E
    ic.paint(m_poly([(14, 86), (14, 34), (28, 34), (28, 26), (36, 26), (36, 34), (44, 34), (44, 22), (52, 22), (52, 34), (60, 34),
                     (60, 26), (68, 26), (68, 34), (82, 34), (82, 86)]), STONE)
    for x in (22, 48, 74):
        ic.paint(m_poly([(x - 4, 52), (x + 4, 52), (x + 4, 46), (x, 42), (x - 4, 46)]), E, shade="core", outline=INK, glow=E[3])
    M.cracks(ic, 48, 64, (200, 250, 300, 340), 22, E, seed=4)
    for k, x in enumerate((20, 48, 76)):
        M.flame(ic, x, 90, 22, 26 + (k % 2) * 6, E, phase=k)
    ic.paint(m_poly([(40, 22), (48, 12), (56, 22)]), BRONZE)


def bas_passive(ic):
    E = ic.E
    for a0 in (200, 20):
        ic.energy(m_crescent(48, 50, 36, a0, a0 + 120, 7, taper=False), E)
        tip = M.polar(48, 50, 32.5, a0 + 132)
        ic.energy(m_poly([tip, M.polar(48, 50, 41, a0 + 112), M.polar(48, 50, 25, a0 + 112)]), E)
    ic.disc(48, 50, 22, BRONZE)
    ic.disc(48, 50, 17, IRON, outline=BRONZE[0])
    M.flame(ic, 48, 58, 12, 18, E)


def bastian_aegis_focus(ic):
    E = ic.E
    for r in (38, 31):
        ic.paint(m_ring(48, 50, r, 2), RED, shade="flat", tones=2, outline=None)
    for a in (210, 250, 290, 330):
        ic.paint(m_taper(M.polar(48, 50, 30, a), M.polar(48, 50, 40, a), 4, 1), RED, shade="flat", tones=3, outline=None)
    helm = [(30, 34), (34, 24), (48, 18), (62, 24), (66, 34), (66, 70), (48, 78), (30, 70)]
    ic.poly(helm, STEEL)
    ic.paint(m_rect(34, 44, 62, 48), [INK] * 5, shade="flat", outline=None)
    ic.paint(m_rect(46, 48, 50, 66), [INK] * 5, shade="flat", outline=None)
    ic.paint(m_rect(36, 45, 60, 46), E, shade="flat", tones=4, outline=None)
    ic.poly([(46, 14), (50, 14), (52, 26), (44, 26)], RED)


def bastian_aegis_ward(ic):
    E = ic.E
    for k, (x, y) in enumerate(((16, 74), (30, 74), (22, 66))):
        ic.poly([(x, y), (x + 12, y), (x + 14, y + 8), (x - 2, y + 8)], IRON, light=(0, 1))
    ic.energy(m_crescent(44, 54, 26, 200, 300, 6), E)
    ic.poly([(32, 24), (44, 20), (40, 34)], E, shade="core", outline=E[1])
    ic.poly([(52, 26), (82, 26), (82, 52), (67, 74), (52, 52)], BRONZE, glow=E[3])
    ic.poly([(57, 31), (77, 31), (77, 51), (67, 66), (57, 51)], IRON, outline=BRONZE[0])
    M.flame(ic, 67, 56, 10, 16, E)


def bastian_aegis_surge(ic):
    E = ic.E
    M.shock_ring(ic, 48, 76, 42, 12, 3, E)
    M.shock_ring(ic, 48, 76, 28, 8, 3, E)
    M.cracks(ic, 48, 78, (170, 200, 340, 10), 30, E, seed=7)
    M.boot(ic, 28, 16, 1.0, STEEL, BRONZE, IRON, armored=True)
    M.speed_lines(ic, [((20, 12), (20, 34)), ((80, 18), (80, 40)), ((72, 8), (72, 24))])


# ================================================================ Se Ok — Frost (cung băng)
def lyr_basic(ic):
    E = ic.E
    ic.energy(m_taper((14, 82), (62, 34), 2, 10), E)
    for k in range(4):
        ic.sparkle(22 + k * 10, 66 - k * 10 + (k % 2) * 8, 1 + k % 2, E[4])
    M.arrow(ic, (22, 74), (80, 16), head=ICE, shaft=lift(WOOD, .15), head_len=15, head_w=13, w=3, glow=E[3])

def lyr_triple_icicle(ic):
    E = ic.E
    ic.paint(m_ring(74, 48, 9, 2), E, shade="flat", tones=3, outline=None)
    for k, y in enumerate((18, 48, 78)):
        M.arrow(ic, (12, y), (66, 48 + (y - 48) * .12), head=ICE, head_len=12, head_w=8, glow=E[3] if k == 1 else None)
    M.burst(ic, 74, 48, 9, E, n=6)


def lyr_hail_volley(ic):
    E = ic.E
    M.cloud(ic, 48, 20, 60, lift(STONE, .2))
    for k, x in enumerate((24, 40, 56, 72)):
        y0 = 28 + (k % 2) * 8
        M.arrow(ic, (x + 8, y0), (x - 2, y0 + 34), head=ICE, head_len=9, head_w=7)
    for p in ((32, 74), (64, 78), (48, 84)):
        ic.disc(p[0], p[1], 3, E)
    M.shock_ring(ic, 48, 84, 34, 5, 2, E, glow=False)


def lyr_ult_zero_arrow(ic):
    E = ic.E
    nock, _ = M.bow(ic, 54, 48, 36, 180, span=118, pal=lift(FROST, .35), string=WHITE, draw=8, width=7)
    M.arrow(ic, (nock[0] - 2, 48), (86, 48), head=E, shaft=WHITE, head_len=18, head_w=16, w=3, glow=E[3])
    M.snowflake(ic, 76, 48, 14, E, w=2)
    ic.paint(m_ring(76, 48, 18, 2), E, shade="flat", tones=4, outline=None)
    ic.sparkle(84, 34, 3)


def lyr_passive(ic):
    E = ic.E
    M.eye(ic, 48, 50, 32, E)
    M.snowflake(ic, 48, 50, 9, lift(E, .3), w=1, glow=False)
    for a in (0, 90, 180, 270):
        ic.paint(m_line([M.polar(48, 50, 34, a), M.polar(48, 50, 40, a)], 2), E, shade="flat", tones=4, outline=None)


def lyra_frostbow_focus(ic):
    E = ic.E
    ic.paint(m_ring(48, 48, 32, 3), E, shade="flat", tones=3)
    ic.paint(m_ring(48, 48, 18, 2), E, shade="flat", tones=2)
    for a in (0, 90, 180, 270):
        ic.paint(m_line([M.polar(48, 48, 10, a), M.polar(48, 48, 38, a)], 2), WHITE, shade="flat", tones=3)
    ic.disc(48, 48, 3, RED, outline=INK)
    for k, (x, y, r) in enumerate(((22, 74, 7), (32, 80, 5), (14, 82, 4))):
        ic.paint(m_disc(x, y, r), WHITE, light=(0, 1), outline=lift(E, -.2)[1])


def lyra_frostbow_ward(ic):
    E = ic.E
    M.hooded(ic, 56, 12, 74, lift(E, .45), eyes=E[4], cut=64)
    rnd = np.random.default_rng(12)
    for k in range(10):
        x = 64 - k * 4.5 + rnd.uniform(-4, 4)
        y = 64 + rnd.uniform(0, 22)
        M.snowflake(ic, x, y, 3 + (k % 3), E, w=1, glow=False)
    ic.energy(m_crescent(54, 50, 38, 150, 215, 7), E)
    ic.poly([(10, 34), (22, 24), (22, 44)], E, shade="core", outline=E[1])

def lyra_frostbow_surge(ic):
    E = ic.E
    for k in range(2):
        pts = [(10 + t * 76, 48 + math.sin(t * 2 * math.pi + k * math.pi) * 22) for t in (i / 30 for i in range(31))]
        ic.energy(m_line(pts, 4), E, glow=False)
    for y in (20, 62):
        M.arrow(ic, (12, y), (82, y + 14), head=ICE, head_len=11, head_w=10, w=3)
    for y in (34, 76):
        M.arrow(ic, (12, y), (82, y - 14), head=ICE, head_len=11, head_w=10, w=3)

RECIPES = {f.__name__: f for f in (
    gus_basic, gus_gale_lunge, gus_overcharge, gus_ult_tempest, gus_passive, gustave_blade_focus, gustave_blade_ward,
    gustave_blade_surge, cel_basic, cel_radiant_mend, cel_sun_brand, cel_ult_aurora_canvas, cel_passive, celine_prism_focus,
    celine_prism_ward, celine_prism_surge, bas_basic, bas_bulwark, bas_anvil_crush, bas_ult_bastion, bas_passive,
    bastian_aegis_focus, bastian_aegis_ward, bastian_aegis_surge, lyr_basic, lyr_triple_icicle, lyr_hail_volley,
    lyr_ult_zero_arrow, lyr_passive, lyra_frostbow_focus, lyra_frostbow_ward, lyra_frostbow_surge)}
