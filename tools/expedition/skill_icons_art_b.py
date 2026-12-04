"""Công thức icon: Kai (song đao trăng khuyết), Nerio (đàn hạc san hô), Corvin (lưỡi hái nguyệt ảnh),
Rhea (thương dung nham), Mara (roi nước vực sâu)."""

from __future__ import annotations

import math

import numpy as np

from skill_icons_kit import (BRONZE, CORAL, GOLD, HEAL, INK, IVORY, LEATHER, RED, SHADOW, STEEL, STONE, VIOLET, WHITE,
                             XX, YY, lift, m_crescent, m_disc, m_ellipse, m_line, m_poly, m_rect, m_ring, m_star, m_taper)
import skill_icons_motifs as M

SAND = ((96, 66, 34), (160, 116, 60), (214, 170, 98), (240, 210, 140), (255, 240, 200))
IRON = ((30, 28, 38), (62, 58, 72), (98, 94, 110), (140, 136, 152), (190, 188, 204))
ABYSS = ((8, 20, 60), (16, 52, 120), (26, 104, 186), (80, 176, 236), (196, 240, 255))
STEAM = ((120, 120, 140), (176, 180, 198), (220, 224, 236), (244, 246, 252), (255, 255, 255))
LAVA_ROCK = ((26, 14, 18), (52, 28, 30), (84, 46, 40), (120, 70, 54), (160, 100, 70))


def crescent_blade(ic, cx, cy, r, a0, a1, w, pal=STEEL, grip=LEATHER, guard=GOLD, glow=None):
    """Đao cong: lưỡi theo cung tròn từ a0 tới a1 (mũi ở a1), chuôi ở đầu a0."""
    m = m_crescent(cx, cy, r, a0, a1, w)
    m |= m_crescent(cx, cy, r, a0, a0 + (a1 - a0) * .5, w * .7, taper=False)
    ic.paint(m, pal, glow=glow)
    ic.paint(m_crescent(cx, cy, r - 1, a0 + (a1 - a0) * .1, a1 - (a1 - a0) * .15, 1, taper=False), pal, shade="flat", tones=4,
             outline=None)
    s = 1 if a1 > a0 else -1
    p = M.polar(cx, cy, r - w * .35, a0)
    t = math.radians(a0 - s * 90)
    u = (math.cos(t), math.sin(t))
    ic.paint(m_line([p, M.at(p, u, 11)], 4), grip)
    ic.paint(m_line([M.at(p, u, 0, 4), M.at(p, u, 0, -4)], 3), guard)
    ic.disc(*M.at(p, u, 13), 2.6, guard)


def wings(ic, cx, cy, span, pal, n=4):
    """Đôi cánh lông vũ xoè lên hai bên."""
    for s in (-1, 1):
        m = np.zeros(XX.shape, bool)
        for k in range(n):
            a = -(10 + k * 16) if s > 0 else -(170 - k * 16)
            m |= m_taper((cx + s * 4, cy), M.polar(cx + s * 4, cy, span - k * span * .14, a), 8, 2)
        ic.paint(m, pal)


# ================================================================ Kai — Solar (vũ công cát)
def kes_basic(ic):
    E = ic.E
    ic.slash(48, 48, 36, 150, 220, 6)
    ic.slash(48, 48, 36, 320, 390, 6)
    crescent_blade(ic, 74, 74, 50, 178, 262, 10)
    crescent_blade(ic, 22, 74, 50, 2, -82, 10)
    ic.sparkle(48, 34, 4)

def kes_mirage_step(ic):
    E = ic.E
    for k, (x, a) in enumerate(((26, 70), (42, 120), (60, None))):
        if a:
            M.figure(ic, x, 82, 52, SAND, pose="run", alpha=a)
        else:
            M.figure(ic, x, 82, 52, E, pose="run")
    for y in (20, 32):
        ic.poly([(70, y + 8), (78, y), (86, y + 8), (86, y + 13), (78, y + 5), (70, y + 13)], GOLD)
    ic.energy(M.m_ellipse(48, 84, 34, 4), SAND, glow=False)


def kes_sand_flurry(ic):
    E = ic.E
    cuts = ((48, 30, 200, 290), (66, 44, 260, 350), (60, 66, 330, 420), (34, 64, 40, 130), (30, 42, 120, 210))
    for k, (x, y, a0, a1) in enumerate(cuts):
        ic.slash(x, y, 16, a0, a1, 6, lift(E, .15) if k % 2 else E)
    rnd = np.random.default_rng(5)
    for _ in range(16):
        ic.px(rnd.uniform(14, 82), rnd.uniform(14, 82), SAND[4])
    ic.disc(48, 50, 4, RED, outline=INK)
    M.drop(ic, 76, 78, 3.5, RED)
    M.drop(ic, 20, 80, 3, RED)

def kes_ult_golden_fang(ic):
    E = ic.E
    ic.energy(M.spiral_mask(48, 48, 40, 1.4, 5, phase=2), SAND, glow=False)
    crescent_blade(ic, 48, 66, 38, 205, 335, 13, pal=GOLD, glow=E[3])
    crescent_blade(ic, 48, 30, 38, 155, 25, 13, pal=GOLD, glow=E[3])
    for x in (36, 48, 60):
        ic.poly([(x - 4, 36), (x + 4, 36), (x, 46)], IVORY)
        ic.poly([(x - 4, 60), (x + 4, 60), (x, 50)], IVORY)
    ic.sparkle(48, 48, 5, E[4])


def kes_passive(ic):
    E = ic.E
    M.sun(ic, 64, 30, 10, E, rays=10, ray_len=6)
    ic.paint(m_ellipse(30, 92, 46, 30), SAND, light=(0, 1))
    ic.paint(m_ellipse(76, 98, 40, 30), lift(SAND, -.12), light=(0, 1))
    for k in range(4):
        x, y = 22 + k * 13, 80 - k * 6
        ic.paint(m_ellipse(x, y, 3, 1.6), SAND, shade="flat", tones=0, outline=None)
    M.speed_lines(ic, [((12, 40), (34, 40)), ((16, 50), (40, 50)), ((24, 30), (40, 30))], SAND)


def kestrel_dune_focus(ic):
    E = ic.E
    ic.energy(m_crescent(48, 50, 34, 140, 400, 6, taper=False), E)
    tip = M.polar(48, 50, 31, 140)
    ic.energy(m_poly([tip, M.polar(48, 50, 40, 160), M.polar(48, 50, 22, 160)]), E)
    crescent_blade(ic, 56, 60, 24, 190, 290, 8)
    ic.energy(M.m_ellipse(46, 80, 16, 4), SAND, glow=False)


def kestrel_dune_ward(ic):
    E = ic.E
    for k in range(3):
        ic.energy(m_crescent(40, 50, 38 - k * 9, 230 + k * 20, 480 - k * 20, 9 - k * 2), lift(SAND, .1 * (k % 2)), glow=k == 0)
    rnd = np.random.default_rng(8)
    for _ in range(20):
        a, r = rnd.uniform(0, 360), rnd.uniform(8, 40)
        ic.px(*M.polar(40, 50, r, a), SAND[4])
    M.blade(ic, (92, 26), (74, 42), 7, STEEL)
    M.burst(ic, 72, 44, 10, E, n=6)

def kestrel_dune_surge(ic):
    E = ic.E
    for k, (rx, ry) in enumerate(((14, 6), (26, 11), (38, 16))):
        ic.energy(m_crescent(48, 56, rx, 0, 360, 3 + k, taper=False, ry=ry), E if k != 1 else SAND, glow=k == 2)
    for a in (20, 140, 260):
        p = M.polar(48, 56, 38, a)
        crescent_blade(ic, p[0], p[1] - 12, 10, 200, 300, 5)
    ic.sparkle(48, 56, 4)


# ================================================================ Nerio — Tide (đàn hạc san hô)
def harp(ic, x, y, s, frame=GOLD, strings=WHITE):
    P = lambda pts: [(x + px * s, y + py * s) for px, py in pts]
    ic.paint(m_line(P([(0, 0), (0, 40)]), 5 * s), frame)
    neck = [(0, 0)] + [(t * 26, -math.sin(t * math.pi) * 8 + t * 6) for t in (i / 10 for i in range(1, 11))]
    ic.paint(m_line(P(neck), 4 * s), frame)
    ic.paint(m_line(P([(26, 6), (8, 40), (0, 40)]), 4 * s), CORAL)
    for k in range(1, 6):
        xs = k * 4.2
        top = 6 * xs / 26 - math.sin(xs / 26 * math.pi) * 8 + 2
        bot = 40 - (xs / 18) * 0 - (xs * 34 / 18 if xs > 8 else 0) * 0
        ic.paint(m_line(P([(xs, top), (xs, 40 - max(0, (xs - 0) * 1.2))]), 1), strings, shade="flat", tones=3, outline=None)


def ner_basic(ic):
    E = ic.E
    ic.energy(m_crescent(48, 54, 30, 150, 390, 4, taper=False, ry=22), E, glow=False)
    M.note(ic, 40, 64, 16, CORAL)
    for x, y, r in ((70, 30, 7), (74, 56, 4), (58, 18, 3), (24, 30, 5), (26, 78, 3)):
        M.bubble(ic, x, y, r, E)

def coral(ic, x, y, s, pal=CORAL):
    m = np.zeros(XX.shape, bool)
    P = lambda px, py: (x + px * s, y + py * s)
    for br in ([(0, 0), (0, -14), (-8, -24), (-10, -34)], [(0, -14), (6, -22), (12, -26), (14, -36)], [(-8, -24), (-16, -28)],
               [(6, -22), (4, -32)], [(0, -6), (10, -10)]):
        m |= m_line([P(*p) for p in br], 4.5 * s)
    ic.paint(m, pal)
    for px, py in ((-10, -34), (14, -36), (-16, -28), (4, -32)):
        ic.px(*P(px, py), pal[4])


def ner_coral_grace(ic):
    E = ic.E
    for k in range(3):
        ic.energy(m_crescent(52 + k * 4, 34, 22 - k * 5, 190, 350, 4), E)
    coral(ic, 40, 84, 1.25)
    for x, y in ((62, 54), (72, 66), (60, 72)):
        M.drop(ic, x, y, 3.6, E)
    M.plus(ic, 74, 26, 5, HEAL)
    M.bubble(ic, 24, 30, 5, E)


def ner_riptide_chord(ic):
    E = ic.E
    M.wave_crest(ic, 30, 84, 60, 50, E, flip=True)
    harp(ic, 16, 24, 1.0)
    for k in range(3):
        ic.paint(m_crescent(30, 44, 10 + k * 6, 300, 420, 1.5, taper=False), E, shade="flat", tones=4, outline=None)


def ner_ult_leviathan_hymn(ic):
    E = ic.E
    for a in (250, 270, 290):
        ic.energy(m_taper(M.polar(48, 96, 60, a), M.polar(48, 96, 100, a), 8, 2), E, glow=False)
    neck = [(22, 92), (24, 74), (32, 58), (44, 46), (54, 40)]
    for k, (p0, p1) in enumerate(zip(neck, neck[1:])):
        ic.paint(m_taper(p0, p1, 20 - k * 3, 17 - k * 3), ABYSS, light=(1, 1))
    for p in neck[1:]:
        ic.poly([(p[0] - 4, p[1] - 6), (p[0] - 12, p[1] - 14), (p[0] + 1, p[1] - 9)], CORAL)
    ic.poly([(44, 30), (60, 26), (84, 34), (64, 40), (50, 46)], ABYSS)
    ic.poly([(52, 44), (64, 42), (82, 50), (60, 52)], lift(ABYSS, -.1))
    for x in (66, 72, 78):
        ic.poly([(x, 37), (x + 3, 37), (x + 1, 42)], IVORY, outline=None)
    ic.poly([(48, 28), (40, 16), (56, 26)], CORAL)
    ic.disc(58, 32, 2.6, GOLD, outline=INK)
    M.wave_crest(ic, 6, 92, 40, 16, E)
    M.wave_crest(ic, 48, 92, 40, 16, E, flip=True)
    M.note(ic, 76, 66, 6, GOLD)
    M.note(ic, 20, 28, 6, GOLD)

def ner_passive(ic):
    E = ic.E
    ic.paint(m_ellipse(46, 56, 24, 20) | m_poly([(60, 40), (82, 52), (74, 74), (54, 76)]), CORAL)
    ic.paint(M.spiral_mask(40, 56, 18, 1.8, 2, phase=1) & m_ellipse(46, 56, 23, 19), CORAL, shade="flat", tones=0, outline=None)
    for x, y, r in ((70, 30, 5), (78, 18, 3), (60, 20, 3)):
        M.bubble(ic, x, y, r, E)


def nereus_tide_focus(ic):
    E = ic.E
    M.moon(ic, 48, 30, 14, IVORY, cut=(.35, -.2))
    M.wave_crest(ic, 6, 84, 44, 18, E)
    M.wave_crest(ic, 46, 84, 44, 22, E, flip=True)
    for x, d in ((22, -1), (74, 1)):
        y0, y1 = (54, 38) if d < 0 else (38, 54)
        ic.paint(m_line([(x, y0), (x, y1)], 3), GOLD)
        tip = (x, y1 + (-5 if d < 0 else 5))
        ic.poly([tip, (x - 5, y1), (x + 5, y1)], GOLD)


def nereus_tide_ward(ic):
    E = ic.E
    ic._put(m_disc(48, 62, 34) & (YY < 80), E[2], 90)
    ic.paint(m_ring(48, 62, 34, 2.5) & (YY < 80), E, shade="flat", tones=3, outline=E[1])
    ic.paint(m_crescent(48, 62, 31, 200, 260, 4), WHITE, shade="flat", tones=4, outline=None)
    ic.paint(m_rect(10, 78, 86, 86), lift(E, -.3), light=(0, 1))
    for x, y, r in ((36, 58, 5), (58, 50, 4), (50, 68, 3), (66, 66, 3)):
        M.bubble(ic, x, y, r, E)


def nereus_tide_surge(ic):
    E = ic.E
    M.wave_crest(ic, 8, 88, 80, 66, E)
    for x, y in ((24, 26), (16, 46)):
        M.plus(ic, x, y, 5, HEAL)
    for x, y, r in ((78, 70, 3), (70, 80, 2)):
        M.bubble(ic, x, y, r, E)


# ================================================================ Corvin — Astral (lưỡi hái)
def cor_basic(ic):
    E = ic.E
    M.moon(ic, 70, 26, 9, IVORY)
    ic.slash(46, 50, 32, 120, 230, 8)
    M.scythe(ic, (66, 82), (38, 18), reach=34, droop=12, side=-1, edge=lift(E, .15))


def cor_umbra_mark(ic):
    E = ic.E
    ic.paint(m_ring(48, 48, 32, 3), E, shade="flat", tones=3, outline=E[0], )
    ic.glow(m_ring(48, 48, 32, 3), E[3])
    for k in range(3):
        x = 36 + k * 12
        ic.energy(m_taper((x + 6, 24), (x - 6, 72), 3, 7), E)
    for x in (26, 70):
        ic.energy(m_star(x, 78, 6, 2.5, 4, 45), E)


def cor_reaper_arc(ic):
    E = ic.E
    ic.energy(m_crescent(48, 50, 40, 0, 330, 8, taper=False) & ~m_crescent(48, 50, 40, 300, 330, 8, taper=False), E)
    ic.slash(48, 50, 40, 290, 360, 10)
    M.scythe(ic, (40, 80), (52, 22), reach=28, droop=10, side=1, edge=lift(E, .15))


def cor_ult_abyss_Bell(ic):
    E = ic.E
    M.moon(ic, 48, 34, 30, lift(E, -.3), cut=(.3, -.2))
    for r in (40, 32):
        ic.energy(m_ring(48, 52, r, 2) & (YY > 30), E, glow=False)
    bronze = lift(VIOLET, -.25)
    M.bell(ic, 48, 46, 34, pal=bronze)
    skull = m_disc(48, 46, 7) | m_rect(44, 50, 52, 56)
    ic.paint(skull, E, shade="core", outline=INK, glow=E[3])
    for x in (45, 51):
        ic.paint(m_disc(x, 46, 1.6), [INK] * 5, shade="flat", outline=None)
    ic.paint(m_line([(46, 53), (46, 56)], 1) | m_line([(50, 53), (50, 56)], 1), [INK] * 5, shade="flat", outline=None)

def cor_passive(ic):
    E = ic.E
    M.moon(ic, 46, 46, 30, IVORY, cut=(.32, -.18))
    head = m_disc(56, 52, 14) | m_poly([(66, 46), (86, 54), (66, 58)]) | m_poly([(44, 44), (48, 28), (56, 40)])
    ic.paint(head, SHADOW)
    ic.paint(m_poly([(68, 50), (86, 54), (68, 56)]), GOLD, outline=INK)
    ic.paint(m_disc(60, 50, 3), E, shade="flat", tones=4, outline=None, glow=E[3])


def corvus_night_focus(ic):
    E = ic.E
    M.chain(ic, (16, 80), (46, 52), 6, STEEL)
    hook = m_crescent(56, 42, 22, 160, 400, 7)
    ic.paint(hook, lift(E, .15), glow=E[3])
    ic.paint(m_line([(42, 54), (56, 44)], 4), SHADOW)
    for y in (66, 78):
        ic.poly([(80, y - 6), (70, y), (80, y + 6), (76, y), (80, y - 6)], E, shade="core", outline=E[1])
    M.speed_lines(ic, [((62, 70), (82, 70)), ((60, 80), (84, 80))])


def corvus_night_ward(ic):
    E = ic.E
    for x, y, r in ((30, 70, 11), (46, 80, 13), (64, 74, 10), (36, 86, 8), (60, 88, 8), (76, 64, 7)):
        ic.paint(m_disc(x, y, r), lift(E, -.25), shade="radial", center=(x - 3, y - 4, r * 1.4), outline=None)
    M.hooded(ic, 46, 12, 72, lift(VIOLET, -.45), eyes=E[4], cut=62)
    for x, y, a in ((78, 30, 30), (20, 40, -20), (82, 48, 60), (70, 18, 10)):
        ic.paint(m_taper((x, y), M.polar(x, y, 11, a + 90), 5, 1), lift(SHADOW, .3), glow=E[3])

def corvus_night_surge(ic):
    E = ic.E
    M.moon(ic, 72, 24, 10, IVORY)
    for x, y, s, up in ((30, 32, 17, True), (58, 56, 22, False), (26, 76, 14, True)):
        M.crow(ic, x, y, s, lift(SHADOW, .2), wing_up=up, glow=E[3])

# ================================================================ Rhea — Pyre (thương dung nham)
def ign_basic(ic):
    E = ic.E
    M.speed_lines(ic, [((14, 64), (34, 44)), ((22, 80), (42, 60))])
    M.spear(ic, (20, 78), (76, 22), head_len=22, head_w=13, head=lift(STEEL, .05), glow=E[3], shaft_w=5)
    M.flame(ic, 74, 34, 16, 20, E, lean=.6)

def ign_magma_dive(ic):
    E = ic.E
    ic.paint(m_ellipse(48, 84, 40, 12), LAVA_ROCK, light=(0, 1))
    ic.energy(m_ellipse(48, 82, 26, 6), E)
    for k, x in enumerate((26, 48, 70)):
        M.flame(ic, x, 84, 14, 24 + 10 * (k == 1), E, phase=k)
    M.spear(ic, (48, 8), (48, 66), head_len=20, head_w=12, glow=E[3])
    M.speed_lines(ic, [((32, 8), (32, 28)), ((64, 10), (64, 30))])


def ign_cinder_sweep(ic):
    E = ic.E
    m = m_crescent(48, 30, 40, 20, 160, 14)
    ic.energy(m, E)
    rnd = np.random.default_rng(3)
    for _ in range(12):
        a, r = rnd.uniform(20, 160), rnd.uniform(40, 48)
        p = M.polar(48, 30, r, a)
        ic.px(*p, E[4])
        ic.px(p[0] + 1, p[1], E[3])
    M.spear(ic, (12, 50), (84, 38), head_len=18, head_w=10)


def ign_ult_valkyrie_star(ic):
    E = ic.E
    for x, h in ((22, 44), (40, 52), (56, 52), (74, 44)):
        M.spear(ic, (x, 88 - h - 20), (x, 88), head_len=14, head_w=8, glow=E[3])
        M.flame(ic, x, 92, 10, 10, E)
    wings(ic, 48, 34, 30, lift(WHITE, -.05))
    M.star(ic, 48, 32, 16, E, shade="core", outline=E[0], glow=E[3])
    ic.sparkle(48, 30, 4)


def ign_passive(ic):
    E = ic.E
    M.flame(ic, 48, 82, 44, 62, E)
    M.heart(ic, 48, 56, 16, LAVA_ROCK)
    M.cracks(ic, 48, 56, (200, 300, 80), 14, E, seed=2, w=1)


def ignis_valkyrie_focus(ic):
    E = ic.E
    M.flame(ic, 48, 52, 34, 44, E)
    ic.poly([(18, 50), (78, 50), (70, 62), (26, 62)], IRON)
    ic.poly([(30, 62), (66, 62), (60, 84), (36, 84)], IRON)
    ic.paint(m_rect(40, 68, 56, 78), E, shade="core", outline=INK, glow=E[3])
    ic.poly([(70, 70), (88, 64), (90, 74), (74, 80)], LEATHER)
    ic.paint(m_line([(70, 74), (60, 72)], 3), BRONZE)


def ignis_valkyrie_ward(ic):
    E = ic.E
    for x, y, r in ((30, 32, 13), (50, 24, 15), (70, 32, 12), (40, 44, 10), (62, 44, 10)):
        ic.paint(m_disc(x, y, r), STEAM, light=(0, 1), outline=STEAM[0])
    ic.paint(m_line([(48, 52), (48, 62)], 6), BRONZE)
    ic.paint(m_ring(48, 72, 16, 4), RED)
    for a in range(0, 360, 60):
        ic.paint(m_line([(48, 72), M.polar(48, 72, 14, a)], 3), RED)
    ic.disc(48, 72, 4, GOLD)


def ignis_valkyrie_surge(ic):
    E = ic.E
    for k, (x, h) in enumerate(((18, 40), (36, 56), (58, 60), (78, 44))):
        M.flame(ic, x, 86, 22, h, E, phase=k * 1.3)
    ic.energy(m_rect(10, 82, 86, 88), E)


# ================================================================ Mara — Tide (roi vực)
def mar_basic(ic):
    E = ic.E
    pts = [(74 - t * 56, 78 - t * 50 + math.sin(t * 2 * math.pi) * 16) for t in (i / 40 for i in range(41))]
    for k in range(len(pts) - 1):
        ic.energy(m_line(pts[k:k + 2], 10 - 7 * k / len(pts)), ABYSS, glow=False)
    ic.glow(m_line(pts, 6), ABYSS[3])
    ic.paint(m_line([(86, 88), (74, 78)], 6), LEATHER)
    ic.disc(74, 78, 4, GOLD)
    M.burst(ic, 18, 28, 13, ABYSS, n=7)
    for x, y in ((30, 18), (12, 42), (32, 38)):
        M.drop(ic, x, y, 2.6, ABYSS)

def mar_vortex_bind(ic):
    E = ic.E
    ic.energy(M.spiral_mask(48, 80, 36, 1.6, 4, ry=9), ABYSS, glow=False)
    rings = [(34, 30), (50, 26), (66, 22)]
    for y, rx in rings:
        ic.energy(m_crescent(48, y, rx, 180, 360, 4, taper=False, ry=6), ABYSS, glow=False)
    M.figure(ic, 48, 80, 62, lift(VIOLET, -.2))
    for y, rx in rings:
        ic.energy(m_crescent(48, y, rx, 0, 180, 5, taper=False, ry=6), lift(ABYSS, .1))

def mar_abyss_geyser(ic):
    E = ic.E
    ic.paint(m_rect(10, 76, 86, 88), STONE)
    M.cracks(ic, 30, 80, (180, 220, 320), 14, ABYSS, seed=5, w=1)
    M.cracks(ic, 66, 80, (200, 340, 0), 14, ABYSS, seed=6, w=1)
    for x, h in ((30, 56), (66, 66)):
        col = m_taper((x, 80), (x, 80 - h), 14, 9) | m_disc(x, 80 - h, 9)
        ic.energy(col, ABYSS)
        for dx in (-9, 9):
            M.drop(ic, x + dx, 80 - h + 6, 3, ABYSS)


def mar_ult_maelstrom(ic):
    E = ic.E
    for k in range(3):
        ic.energy(M.spiral_mask(48, 48, 44 - k * 6, 1.5, 6 - k, phase=k * 2.1), ABYSS if k != 1 else E, glow=k == 0)
    ic.paint(m_disc(48, 48, 8), [INK] * 5, shade="flat", outline=None)
    ic.paint(m_ring(48, 48, 10, 2), VIOLET, shade="flat", tones=3, outline=None)
    for x, y in ((22, 24), (72, 26), (74, 70), (24, 70)):
        M.note(ic, x, y, 6, VIOLET)


def mar_passive(ic):
    E = ic.E
    for r in (34, 26):
        ic.paint(m_ring(48, 52, r, 2), ABYSS, shade="flat", tones=2, outline=None)
    ic.paint(m_ring(48, 22, 6, 3), STEEL)
    ic.paint(m_line([(48, 28), (48, 76)], 6), STEEL)
    ic.paint(m_line([(36, 38), (60, 38)], 5), STEEL)
    ic.paint(m_crescent(48, 54, 26, 20, 160, 6, taper=False), STEEL)
    for s in (-1, 1):
        ic.poly([(48 + s * 26, 60), (48 + s * 32, 52), (48 + s * 20, 52)], STEEL)
    for x, y, r in ((70, 22, 4), (76, 34, 3), (24, 26, 3)):
        M.bubble(ic, x, y, r, E)


def marina_abyss_focus(ic):
    E = ic.E
    for k in range(7):
        M.bubble(ic, 30 + (k % 2) * 4, 86 - k * 9, 2 + k * .4, ABYSS)
    for x, y, r in ((50, 56, 15), (66, 28, 12)):
        M.bubble(ic, x, y, r, ABYSS)
        ic.paint(m_disc(x, y, r * .3), VIOLET, shade="core", outline=None, glow=VIOLET[3])
    for y in (60, 72):
        ic.poly([(74, y + 6), (82, y - 2), (90, y + 6), (90, y + 11), (82, y + 3), (74, y + 11)], VIOLET)

def marina_abyss_ward(ic):
    E = ic.E
    sh = [(18, 16), (78, 16), (78, 48), (48, 86), (18, 48)]
    ic.glow(m_poly(sh), ABYSS[3])
    ic._put(m_poly(sh), ABYSS[2], 170)
    for k in range(4):
        y = 26 + k * 14
        pts = [(16 + t * 64, y + math.sin(t * 8 + k) * 3) for t in (i / 24 for i in range(25))]
        ic.paint(m_line(pts, 2) & m_poly(sh), ABYSS, shade="flat", tones=3, outline=None)
    ic.paint(M.m_ring_poly(m_poly(sh)), ABYSS, shade="flat", tones=4, outline=ABYSS[0])
    ic.paint(m_crescent(40, 40, 18, 200, 260, 3), WHITE, shade="flat", tones=4, outline=None)
    M.note(ic, 44, 56, 9, VIOLET)
    for x, y in ((14, 70), (82, 70), (70, 84)):
        M.drop(ic, x, y, 3, ABYSS)

def marina_abyss_surge(ic):
    E = ic.E
    for k, y in enumerate((28, 50, 72)):
        pts = [(12 + t * 64, y + math.sin(t * 6 + k) * 6) for t in (i / 30 for i in range(31))]
        ic.energy(m_line(pts, 6 - k % 2), ABYSS if k != 1 else E)
        end = pts[-1]
        ic.energy(m_poly([(end[0] + 10, end[1]), (end[0] - 2, end[1] - 8), (end[0] - 2, end[1] + 8)]), ABYSS if k != 1 else E)
    for x, y, r in ((30, 40, 3), (56, 62, 2.5), (40, 84, 3)):
        M.bubble(ic, x, y, r, E)


RECIPES = {f.__name__: f for f in (
    kes_basic, kes_mirage_step, kes_sand_flurry, kes_ult_golden_fang, kes_passive, kestrel_dune_focus, kestrel_dune_ward,
    kestrel_dune_surge, ner_basic, ner_coral_grace, ner_riptide_chord, ner_ult_leviathan_hymn, ner_passive, nereus_tide_focus,
    nereus_tide_ward, nereus_tide_surge, cor_basic, cor_umbra_mark, cor_reaper_arc, cor_ult_abyss_Bell, cor_passive,
    corvus_night_focus, corvus_night_ward, corvus_night_surge, ign_basic, ign_magma_dive, ign_cinder_sweep, ign_ult_valkyrie_star,
    ign_passive, ignis_valkyrie_focus, ignis_valkyrie_ward, ignis_valkyrie_surge, mar_basic, mar_vortex_bind, mar_abyss_geyser,
    mar_ult_maelstrom, mar_passive, marina_abyss_focus, marina_abyss_ward, marina_abyss_surge)}
RECIPES["cor_ult_abyss_Bell"] = cor_ult_abyss_Bell
