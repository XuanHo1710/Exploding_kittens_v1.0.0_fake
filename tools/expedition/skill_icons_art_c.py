"""Công thức icon: Aurelia (đại kiếm nhật thực), Soren (thánh kiếm vĩnh băng), Luma (tinh cầu thời gian),
Jung (katana iai + cước, sắc rạng đông)."""

from __future__ import annotations

import math

import numpy as np

from skill_icons_kit import (CYAN, GOLD, HEAL, INK, IVORY, LEATHER, PINK, RED, SHADOW, STEEL, STONE, WHITE, XX, ELEM, lift,
                             m_crescent, m_disc, m_line, m_poly, m_rect, m_ring, m_star, m_taper)
import skill_icons_motifs as M

SILVER = ((54, 58, 82), (112, 120, 150), (176, 184, 210), (222, 228, 244), (255, 255, 255))
ICE = ELEM["Frost"]
ICE_BLADE = ((40, 80, 140), (110, 170, 226), (176, 224, 255), (226, 246, 255), (255, 255, 255))
AURORA = ((20, 60, 70), (40, 150, 140), (90, 230, 180), (170, 255, 220), (240, 255, 248))
NIGHT = ((12, 10, 26), (30, 26, 52), (52, 46, 84), (84, 76, 120), (124, 116, 164))
NEON = PINK


def greatsword(ic, base, tip, w=13, pal=STEEL, glow=None):
    u, n = M.unit(base, tip)
    M.blade(ic, base, tip, w, pal, tip_len=w * 1.1, glow=glow)
    ic.paint(m_line([M.at(base, u, 3), M.at(base, u, n - w * 1.6)], 2), pal, shade="flat", tones=1, outline=None)
    g = w * 1.25
    ic.paint(m_poly([M.at(base, u, 0, g), M.at(base, u, 3, g + 3), M.at(base, u, 4, 0), M.at(base, u, 3, -g - 3), M.at(base, u, 0, -g),
                     M.at(base, u, -3, 0)]), GOLD)
    ic.disc(*M.at(base, u, 1), 2.6, ELEM["Solar"], outline=INK)
    ic.paint(m_line([M.at(base, u, -3), M.at(base, u, -14)], 5), LEATHER)
    ic.disc(*M.at(base, u, -16), 3.6, GOLD)


# ================================================================ Aurelia — Solar (đại kiếm nhật thực)
def aur_basic(ic):
    E = ic.E
    ic.slash(52, 56, 34, 190, 300, 12)
    greatsword(ic, (60, 74), (30, 18), 12)
    ic.sparkle(30, 18, 4)


def aur_solar_cleave(ic):
    E = ic.E
    for k, pal in enumerate((E, SILVER, E)):
        off = (k - 1) * 17
        ic.slash(70 + off, 70 + off, 50, 186, 266, 8, pal)
    M.sun(ic, 20, 74, 7, E, rays=8, ray_len=4)
    M.moon(ic, 76, 20, 8, SILVER, glow=False)

def aur_eclipse_nova(ic):
    E = ic.E
    for k, r in enumerate((42, 34)):
        ic.paint(m_ring(48, 48, r, 2), E, shade="flat", tones=3 - k, outline=None)
    M.sun(ic, 48, 48, 18, E, rays=16, ray_len=10, core_pal=E)
    ic.paint(m_disc(50, 46, 15), NIGHT, shade="radial", center=(46, 42, 20), outline=None)
    ic.paint(m_crescent(50, 46, 16, 100, 200, 2.5), E, shade="flat", tones=4, outline=None)


def aur_ult_judgement(ic):
    E = ic.E
    ic.energy(m_rect(36, 8, 60, 90), E, glow=E[3])
    M.sun(ic, 48, 20, 12, E, rays=14, ray_len=8)
    ic.paint(m_disc(50, 19, 10), NIGHT, outline=None)
    greatsword(ic, (48, 30), (48, 86), 15, glow=E[3])
    M.cracks(ic, 48, 88, (190, 220, 320, 350), 26, E, seed=11, w=2)
    ic.sparkle(30, 40, 3)
    ic.sparkle(68, 52, 3)


def aur_passive(ic):
    E = ic.E
    M.crown(ic, 48, 46, 50, 32, GOLD, points=5, gem=E)
    M.sun(ic, 32, 74, 6, E, rays=8, ray_len=4)
    M.moon(ic, 64, 74, 7, SILVER, glow=False)


def aurelia_eclipse_focus(ic):
    E = ic.E
    ic.paint(m_line([(48, 18), (48, 84)], 4), GOLD)
    ic.paint(m_rect(30, 82, 66, 88), GOLD)
    ic.paint(m_line([(16, 34), (80, 26)], 3), GOLD)
    ic.disc(48, 22, 4, E)
    for x, y in ((18, 34), (78, 26)):
        ic.paint(m_line([(x, y), (x - 9, y + 20)], 1), GOLD, shade="flat", tones=2, outline=None)
        ic.paint(m_line([(x, y), (x + 9, y + 20)], 1), GOLD, shade="flat", tones=2, outline=None)
    ic.paint(m_crescent(18, 50, 11, 10, 170, 4, taper=False), GOLD)
    ic.paint(m_crescent(78, 42, 11, 10, 170, 4, taper=False), GOLD)
    M.sun(ic, 18, 46, 6, E, rays=8, ray_len=4)
    M.moon(ic, 78, 38, 7, SILVER, glow=False)


def aurelia_eclipse_ward(ic):
    E = ic.E
    ic.paint(m_ring(48, 48, 36, 7) & (XX < 48), E, shade="core", outline=E[1], glow=E[3])
    ic.paint(m_ring(48, 48, 36, 7) & (XX >= 48), SILVER, shade="core", outline=SILVER[1], glow=SILVER[3])
    greatsword(ic, (48, 30), (48, 80), 10)
    M.sun(ic, 14, 48, 5, E, rays=6, ray_len=3)
    M.moon(ic, 82, 48, 6, SILVER, glow=False)


def aurelia_eclipse_surge(ic):
    E = ic.E
    M.burst(ic, 48, 48, 26, E, n=10)
    M.sun(ic, 28, 54, 14, E, rays=10, ray_len=6)
    ic.paint(m_disc(68, 42, 15), SILVER, shade="radial", center=(64, 38, 20), glow=SILVER[3])
    for x, y, r in ((72, 36, 3), (64, 48, 2), (74, 48, 2)):
        ic.paint(m_disc(x, y, r), SILVER, shade="flat", tones=1, outline=None)
    ic.sparkle(48, 48, 5)


# ================================================================ Soren — Frost (thánh kiếm vĩnh băng)
def ser_basic(ic):
    E = ic.E
    ic.slash(44, 46, 30, 300, 400, 7)
    for x, y, a in ((24, 60, -120), (20, 46, -160), (32, 72, -80)):
        M.crystal(ic, (x, y), M.polar(x, y, 12, a), 6, ICE)
    M.sword(ic, (66, 74), (24, 22), w=10, pal=ICE_BLADE, guard=lift(STEEL, .1), grip=SHADOW, gem=E, glow=E[3])
    ic.sparkle(24, 22, 4)

def ser_glacier_crown(ic):
    E = ic.E
    ic.paint(m_ring(48, 54, 38, 2), RED, shade="flat", tones=2, outline=None)
    for k, (x, h) in enumerate(((22, 20), (35, 30), (48, 40), (61, 30), (74, 20))):
        M.crystal(ic, (x, 66), (x, 66 - h), 10, ICE, glow=E[3] if k == 2 else None)
    ic.paint(m_rect(16, 62, 80, 74), lift(STEEL, .15))
    for x in (28, 48, 68):
        ic.disc(x, 68, 3, E, outline=INK)


def ser_shatter_lance(ic):
    E = ic.E
    M.crystal(ic, (14, 80), (60, 36), 12, ICE, glow=E[3])
    M.burst(ic, 64, 32, 14, E, n=7)
    rnd = np.random.default_rng(4)
    for k in range(6):
        a = -150 + k * 40 + rnd.uniform(-10, 10)
        p = M.polar(64, 32, 18 + rnd.uniform(0, 6), a)
        M.crystal(ic, p, M.polar(p[0], p[1], 9, a), 5, ICE)


def ser_ult_eternal_winter(ic):
    E = ic.E
    for k in range(6):
        a = k * 60 + 30
        p0, p1 = M.polar(48, 48, 22, a), M.polar(48, 48, 42, a)
        M.sword(ic, p0, p1, w=6, pal=ICE_BLADE, guard=lift(STEEL, .1), grip=SHADOW, grip_len=5, guard_len=12)
    M.snowflake(ic, 48, 48, 20, E, w=3)
    rnd = np.random.default_rng(9)
    for _ in range(14):
        ic.px(rnd.uniform(12, 84), rnd.uniform(12, 84), WHITE[4])


def ser_passive(ic):
    E = ic.E
    for k in range(8):
        a = k * 45 - 90
        base, tip = M.polar(48, 48, 14, a), M.polar(48, 48, 36, a)
        M.blade(ic, base, tip, 7, ICE_BLADE, glow=E[3] if k % 2 == 0 else None)
    ic.paint(m_disc(48, 48, 7), ICE, shade="radial", center=(46, 46, 9), glow=E[3])


def seraph_glacier_focus(ic):
    E = ic.E
    ic.energy(M.spiral_mask(48, 50, 30, 1.3, 3, phase=1), E, glow=False)
    ic.paint(m_disc(48, 50, 6), ICE, shade="radial", center=(46, 48, 8), glow=E[3])
    for a in (-90, 30, 150):
        c = M.polar(48, 50, 25, a)
        shard = m_poly([M.polar(c[0], c[1], 13, a), M.polar(c[0], c[1], 7, a + 90), M.polar(c[0], c[1], 9, a + 180), M.polar(c[0], c[1], 7, a - 90)])
        ic.paint(shard, ICE_BLADE, glow=E[3])
    for p in ((22, 24), (76, 22), (80, 74)):
        ic.sparkle(*p, 3)

def seraph_glacier_ward(ic):
    E = ic.E
    sh = [(14, 22), (40, 22), (40, 50), (27, 72), (14, 50)]
    ic.poly(sh, ICE_BLADE, glow=E[3])
    sh2 = [(56, 22), (82, 22), (82, 50), (69, 72), (56, 50)]
    ic.poly(sh2, ICE_BLADE, glow=E[3])
    ic.paint(m_line([(40, 22), (36, 34), (42, 44), (38, 56)], 2), ICE, shade="flat", tones=4, outline=INK)
    ic.paint(m_line([(56, 22), (60, 34), (54, 44), (58, 56)], 2), ICE, shade="flat", tones=4, outline=INK)
    ic.energy(m_crescent(48, 70, 22, 200, 340, 4), E)
    ic.poly([(68, 60), (74, 68), (64, 70)], E, shade="core", outline=E[1])
    M.figure(ic, 76, 90, 24, lift(ICE, -.1))


def seraph_glacier_surge(ic):
    E = ic.E
    ic.paint(m_poly([(8, 66), (88, 40), (88, 90), (8, 90)]), lift(STONE, .05), light=(0, 1))
    crack = [(10, 84), (26, 76), (34, 80), (48, 66), (58, 68), (72, 54), (86, 50)]
    ic.paint(m_line(crack, 4), ICE, shade="core", outline=INK, glow=E[3])
    for k, (x, y, h, a) in enumerate(((24, 78, 22, -110), (40, 72, 34, -96), (58, 66, 44, -84), (76, 54, 30, -70))):
        M.crystal(ic, (x, y), M.polar(x, y, h, a), 11, ICE, glow=E[3] if k == 2 else None)
    rnd = np.random.default_rng(6)
    for _ in range(8):
        ic.px(rnd.uniform(20, 80), rnd.uniform(30, 60), WHITE[4])

# ================================================================ Luma — Astral (tinh cầu thời gian)
def lum_basic(ic):
    E = ic.E
    ic.paint(m_ring(48, 48, 32, 2), E, shade="flat", tones=2, outline=None)
    for k in range(12):
        p = M.polar(48, 48, 32, k * 30)
        ic.px(*p, E[4])
    ic.energy(m_crescent(48, 48, 30, 200, 330, 5), AURORA)
    M.orb(ic, 30, 36, 9, E)
    M.orb(ic, 64, 62, 11, AURORA)


def lum_astral_surge(ic):
    E = ic.E
    for k in range(2):
        ic.energy(m_crescent(48, 48, 40 - k * 4, 200 + k * 180, 300 + k * 180, 5), AURORA)
    M.hourglass(ic, 48, 50, 30, 50, E)
    for p in ((44, 40), (52, 56)):
        ic.sparkle(*p, 1)
    M.plus(ic, 78, 26, 5, HEAL)


def lum_starfall_prism(ic):
    E = ic.E
    for k, (x, y, a) in enumerate(((60, 30, 70), (46, 46, 120), (32, 62, 180))):
        M.star(ic, x, y, 9 + k * 3, E if k == 2 else lift(E, -.1), shade="core" if k == 2 else "bevel", outline=E[1], glow=E[3] if k == 2 else None)
        if k < 2:
            ic._put(m_star(x, y, 9 + k * 3, 4 + k, 5), E[2], a)
    ic.energy(m_taper((86, 8), (40, 56), 1, 6), E, glow=False)
    for r in (18, 24):
        ic.paint(m_ring(32, 62, r, 1), E, shade="flat", tones=3, outline=None)


def lum_ult_symphony(ic):
    E = ic.E
    ic.energy(M.spiral_mask(48, 48, 42, 2.0, 5, phase=0), E)
    ic.energy(M.spiral_mask(48, 48, 34, 1.6, 3, phase=math.pi), AURORA, glow=False)
    M.clock(ic, 48, 48, 15, GOLD, h_deg=-120, m_deg=-200)
    arc = m_crescent(48, 48, 26, 210, 330, 4, taper=False)
    ic.paint(arc, WHITE, shade="flat", tones=4, outline=INK)
    tip = M.polar(48, 48, 24, 210)
    ic.poly([tip, M.polar(48, 48, 32, 226), M.polar(48, 48, 18, 226)], WHITE, shade="flat", tones=4)
    for a in (40, 150, 260):
        ic.sparkle(*M.polar(48, 48, 38, a), 3)


def lum_passive(ic):
    E = ic.E
    for k, pal in enumerate((AURORA, CYAN, E)):
        pts = [(12 + t * 72, 24 + k * 9 + math.sin(t * 5 + k) * 6) for t in (i / 30 for i in range(31))]
        ic.energy(m_line(pts, 6), pal, glow=False)
    M.orb(ic, 48, 66, 14, E)
    ic.paint(m_ring(48, 66, 18, 2), GOLD, shade="flat", tones=3)


def lumina_chrono_focus(ic):
    E = ic.E
    M.clock(ic, 46, 50, 28, GOLD, h_deg=-90, m_deg=20)
    ic.energy(m_crescent(46, 50, 38, 280, 410, 5, taper=False), E)
    tip = M.polar(46, 50, 35.5, 410)
    ic.energy(m_poly([tip, M.polar(46, 50, 44, 395), M.polar(46, 50, 27, 395)]), E)


def lumina_chrono_ward(ic):
    E = ic.E
    ic._put(m_disc(48, 52, 38), E[3], 60)
    ic.paint(m_ring(48, 52, 38, 2), E, shade="flat", tones=4, outline=None)
    ic.paint(m_rect(44, 10, 52, 16), GOLD)
    ic.paint(m_rect(46, 16, 50, 22), GOLD)
    M.clock(ic, 48, 52, 24, lift(STEEL, .1), h_deg=-90, m_deg=-90)
    ic.paint(m_rect(38, 42, 44, 62), lift(ICE, .1), shade="flat", tones=2)
    ic.paint(m_rect(52, 42, 58, 62), lift(ICE, .1), shade="flat", tones=2)


def lumina_chrono_surge(ic):
    E = ic.E
    for k, (x, y, a, ln) in enumerate(((22, 24, 120, 18), (56, 18, 100, 22), (76, 40, 135, 14), (36, 56, 110, 20), (66, 70, 95, 16))):
        tail = M.polar(x, y, ln, a + 180)
        ic.energy(m_taper(tail, (x, y), 1, 5), E if k % 2 else AURORA, glow=False)
        M.star(ic, x, y, 6 + (k % 2) * 2, E if k % 2 else AURORA, shade="core", outline=INK)


# ================================================================ Jung — Dawn (katana iai + cước)
def saya(ic, base, tip, w=7, pal=NIGHT, trim=GOLD):
    u, n = M.unit(base, tip)
    ic.paint(m_taper(base, tip, w, w - 1), pal)
    ic.paint(m_line([M.at(base, u, n - 3, w / 2 - 1), M.at(base, u, n - 3, -w / 2 + 1)], 3), trim)


def jung_basic(ic):
    E = ic.E
    ic.energy(m_taper((10, 40), (88, 36), 3, 9), lift(E, .15))
    saya(ic, (46, 64), (14, 66), w=8)
    M.katana(ic, (46, 64), (88, 54), w=6, bend=3, glow=E[3])
    M.speed_lines(ic, [((20, 26), (40, 26)), ((56, 22), (78, 22))])
    ic.sparkle(70, 38, 4)

def jung_afterimage(ic):
    E = ic.E
    for x, a in ((24, 90), (40, 150)):
        M.figure(ic, x, 84, 56, NEON, pose="run", alpha=a, lean=.4)
    M.figure(ic, 62, 84, 56, NIGHT, pose="run", lean=.4, outline=E[2])
    ic.energy(m_taper((10, 70), (88, 22), 2, 7), E)
    ic.energy(m_taper((14, 42), (86, 34), 1, 4), NEON, glow=False)

def jung_neon_cyclone(ic):
    E = ic.E
    for k in range(3):
        ic.energy(m_crescent(46, 52, 40 - k * 9, 120 + k * 20, 420 - k * 20, 6 - k, ry=(40 - k * 9) * .55), NEON if k % 2 == 0 else E,
                  glow=k == 0)
    ic.paint(m_taper((18, 70), (44, 50), 14, 12), NIGHT)
    ic.paint(m_taper((44, 50), (70, 40), 12, 9), NIGHT)
    ic.poly([(66, 34), (80, 34), (88, 40), (86, 46), (68, 46)], lift(IVORY, -.05))
    ic.poly([(66, 34), (72, 34), (72, 46), (66, 46)], E, outline=INK)
    M.speed_lines(ic, [((10, 40), (26, 38)), ((14, 30), (30, 30))], NEON)
    ic.sparkle(86, 26, 3)

def jung_ult_daybreak(ic):
    E = ic.E
    M.sun(ic, 48, 62, 18, E, rays=16, ray_len=16)
    sky = [(8, 92), (8, 66), (16, 66), (16, 56), (24, 56), (24, 70), (30, 70), (30, 50), (36, 46), (40, 50), (40, 68), (52, 68), (52, 40),
           (56, 30), (60, 40), (60, 64), (66, 64), (66, 52), (76, 52), (76, 70), (82, 70), (82, 60), (88, 60), (88, 92)]
    ic.poly(sky, NIGHT, light=(1, 0))
    for x, y in ((20, 62), (34, 56), (56, 46), (56, 54), (70, 58), (84, 66), (34, 64)):
        ic.px(x, y, E[3])
        ic.px(x + 1, y, E[3])
    ic.energy(m_taper((10, 40), (88, 22), 3, 7), lift(E, .2))
    M.katana(ic, (14, 30), (64, 14), w=5, bend=3)


def jung_passive(ic):
    E = ic.E
    jacket_l = [(46, 22), (34, 24), (20, 34), (16, 78), (34, 82), (40, 46)]
    jacket_r = [(50, 22), (62, 24), (76, 34), (82, 80), (66, 84), (56, 46)]
    ic.poly([(42, 24), (54, 24), (58, 80), (38, 80)], lift(IVORY, -.1))
    ic.poly(jacket_l, NIGHT, light=(1, 0))
    ic.poly(jacket_r, NIGHT, light=(1, 0))
    ic.poly([(46, 22), (40, 46), (34, 30)], E)
    ic.poly([(50, 22), (56, 46), (62, 30)], E)
    for k in range(3):
        y = 56 + k * 8
        ic.paint(m_line([(82 + k, y), (90, y - 4)], 2), E, shade="flat", tones=3, outline=None)
    M.flame(ic, 48, 66, 10, 14, E)


def jung_afterglow_focus(ic):
    E = ic.E
    M.flame(ic, 48, 80, 46, 58, E)
    M.heart(ic, 48, 50, 20, RED)
    ecg = [(12, 54), (30, 54), (36, 42), (42, 66), (48, 30), (54, 60), (58, 54), (84, 54)]
    ic.paint(m_line(ecg, 3), WHITE, shade="flat", tones=4, outline=INK)


def jung_afterglow_ward(ic):
    E = ic.E
    M.figure(ic, 58, 88, 68, NEON, alpha=150, lean=-.1)
    ic.paint(M.m_ring_poly(M.figure(ic, 58, 88, 68, NEON, alpha=0, lean=-.1)), NEON, shade="flat", tones=4, outline=None)
    M.figure(ic, 32, 88, 58, NIGHT, outline=E[2])
    M.blade(ic, (92, 18), (70, 38), 7, STEEL)
    M.burst(ic, 68, 40, 11, E, n=6)

def jung_afterglow_surge(ic):
    E = ic.E
    for k, pal in enumerate((NEON, E, CYAN, E)):
        y = 26 + k * 14
        ic.energy(m_taper((8, y + 10), (88, y - 6), 1, 6), pal)
        ic.disc(88 - k * 3, y - 6, 3, pal, outline=None, shade="flat", tones=4)
    ic.paint(m_rect(8, 84, 88, 88), NIGHT)


RECIPES = {f.__name__: f for f in (
    aur_basic, aur_solar_cleave, aur_eclipse_nova, aur_ult_judgement, aur_passive, aurelia_eclipse_focus, aurelia_eclipse_ward,
    aurelia_eclipse_surge, ser_basic, ser_glacier_crown, ser_shatter_lance, ser_ult_eternal_winter, ser_passive,
    seraph_glacier_focus, seraph_glacier_ward, seraph_glacier_surge, lum_basic, lum_astral_surge, lum_starfall_prism,
    lum_ult_symphony, lum_passive, lumina_chrono_focus, lumina_chrono_ward, lumina_chrono_surge, jung_basic, jung_afterimage,
    jung_neon_cyclone, jung_ult_daybreak, jung_passive, jung_afterglow_focus, jung_afterglow_ward, jung_afterglow_surge)}
