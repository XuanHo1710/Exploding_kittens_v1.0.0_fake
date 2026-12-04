"""Khung dựng riêng cho 6 loài quái mới vùng 5–7 (đợt 014, agent B).

    magma_slug      sên dung nham: thân dài bò sát đất, vỏ đá nứt đỏ rực, hai râu mắt, vệt lửa sau đuôi;
    ash_harpy       chim tro: chim săn cánh xám, mào và mép cánh lấm than hồng, móng quặp;
    shade_stalker   sát thủ bóng: người gầy đen, mặt nạ trắng mắt tím, áo choàng rách tua, hai dao cong;
    bone_hound      chó săn xương: thân sẫm lộ hàng sườn trắng, đầu sọ, hốc mắt cháy tím;
    aurora_ray      cá đuối bay: thân dẹt, cánh rộng uốn sóng, vân cực quang xanh lục và tím, đuôi roi;
    crystal_mantis  bọ ngựa pha lê: ngực dựng đứng, đầu tam giác mắt to, hai tay lưỡi hái pha lê trong.

Mỗi hàm `build_*(spec, pose)` trả `pixel_rig.Model` trong hệ toạ độ con vật (+z = phía trước mặt) như rig_beasts.py.
roster_species_b.py gắn hàm vào spec bằng khoá `rig_fn`; build_units.model_for gọi hàm đó thay cho rig mặc định, nên
sheet battle, movement, battle2 và movement8 đều dùng chung một khung. Không chạy trực tiếp, ví dụ (từ gốc repo):
    flock server/tmp/.build-units.lock python3 tools/expedition/build_units.py --only magma_slug,aurora_ray
"""

from __future__ import annotations

import math

import rig_beasts as rb
from pixel_rig import Model, m_apply, m_mul, rot_x, rot_y, rot_z, v_add, v_lerp, v_mul, v_norm, v_sub
from rig_humanoid import BUILDS, build_humanoid

IDENT3 = rb.IDENT3
G_BODY, G_LEG_FL, G_LEG_FR, G_LEG_BL, G_LEG_BR, G_HEAD, G_TAIL, G_WING_L, G_WING_R, G_FX, G_EXTRA = range(20, 31)


def _h(i, seed=0):
    """Số giả ngẫu nhiên 0..1 cố định theo i (để tua rách, vết nứt giống nhau mọi lần dựng)."""
    a = (i * 374761393 + seed * 668265263) & 0xFFFFFFFF
    a = ((a ^ (a >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((a ^ (a >> 16)) & 0xFFFF) / 65535.0


def _interp(knots, u):
    """Nội suy tuyến tính trên bảng [(u, giá trị)]."""
    for (u0, a), (u1, b) in zip(knots, knots[1:]):
        if u <= u1:
            t = 0.0 if u1 == u0 else max(0.0, min(1.0, (u - u0) / (u1 - u0)))
            return a + (b - a) * t
    return knots[-1][1]


# ---------------------------------------------------------------- sên dung nham (blob)


SLUG_R = [(0.0, 0.045), (0.2, 0.105), (0.45, 0.150), (0.7, 0.145), (0.88, 0.125), (1.0, 0.105)]


def _shell_cracks(m, sc, R, S, mat, n=7):
    """Mạng vết nứt rực trên vỏ: n đường gấp khúc từ gần đỉnh xuống mép, rải đều quanh vỏ nên nhìn hướng nào cũng thấy."""
    for k in range(n):
        phi0 = 2 * math.pi * (k + 0.3 * _h(k, 7)) / n
        th0 = 0.30 + 0.35 * _h(k, 3)
        pts = []
        for j in range(3):
            th = th0 + 0.36 * j
            phi = phi0 + (0.32 if j % 2 else -0.22) * (0.5 + _h(k * 7 + j, 5))
            rr = R * 1.02
            pts.append((sc[0] + rr * math.sin(th) * math.cos(phi), sc[1] + rr * math.cos(th), sc[2] + rr * math.sin(th) * math.sin(phi)))
        m.chain(pts, 0.013 * S, 0.008 * S, mat, G_FX)


def build_magma_slug(spec, pose):
    """squash > 0: thân dẹt và dài ra (bò, ngã chảy loang); squash < 0: thân co ngắn, ngóc cao. phase: sóng bò dọc thân."""
    g = pose.get
    S = spec["S"]
    mats = spec["mats"]
    body, belly, shell = mats["body"], mats["belly"], mats["shell"]
    crack, eye, flame = mats["crack"], mats["eye"], mats["flame"]
    m = Model()
    sq = g("squash", 0.0)
    ph = g("phase", 0.0)
    z0 = g("root_z", 0.0) * S
    stretch = 1.0 + 0.26 * sq
    k_r = max(0.45, 1.0 - 0.22 * sq)
    n = 12
    spine = []
    for i in range(n):
        u = i / (n - 1)
        r = _interp(SLUG_R, u) * S * k_r
        z = z0 + (-0.40 + 0.72 * u) * S * stretch
        wave = 0.014 * S * math.sin(ph - u * 2 * math.pi) * (0.3 + 0.7 * u)
        y = r * 0.90 + max(0.0, wave)
        spine.append((0.0, y, z, r))
    # đế chân: hai ống thấp hai bên, màu bụng sáng, làm thân bè ra như sên thật
    for side in (-1, 1):
        pts = [(side * p[3] * 0.62, p[3] * 0.42, p[2]) for p in spine[1:]]
        for a, b, pa, pb in zip(pts, pts[1:], spine[1:], spine[2:]):
            m.cap(a, b, pa[3] * 0.55, pb[3] * 0.55, belly, G_BODY)
    for a, b in zip(spine, spine[1:]):
        m.cap(a[:3], b[:3], a[3], b[3], body, G_BODY)
    # đầu, mõm, miệng
    hd = spine[-1]
    hc = (0.0, hd[1] + 0.03 * S, hd[2] + 0.02 * S)
    hr = 0.10 * S * k_r
    m.ball(hc, hr, body, G_HEAD)
    m.cap(hc, (0.0, hc[1] - 0.035 * S, hc[2] + 0.07 * S), hr * 0.8, hr * 0.55, belly, G_HEAD)
    if g("jaw", 0):
        m.ball((0.0, hc[1] - 0.04 * S, hc[2] + 0.085 * S), hr * 0.38, mats.get("mouth", shell), G_HEAD)
    # hai râu mắt dài (đầu râu cháy sáng) và hai râu ngắn phía dưới
    for side in (-1, 1):
        sway = 0.025 * S * math.sin(ph * 1.5 + side * 1.2)
        base = (side * 0.035 * S, hc[1] + hr * 0.6, hc[2] - 0.01 * S)
        mid = (side * 0.06 * S + sway * 0.4, hc[1] + hr * 0.6 + 0.09 * S, hc[2] + 0.02 * S)
        tip = (side * 0.085 * S + sway, hc[1] + hr * 0.6 + 0.17 * S * k_r ** 0.5, hc[2] + 0.045 * S)
        m.chain([base, mid, tip], 0.018 * S, 0.011 * S, body, G_HEAD)
        m.ball(tip, 0.028 * S, eye, G_HEAD)
        lo = (side * 0.06 * S, hc[1] - 0.03 * S, hc[2] + 0.11 * S + sway * 0.3)
        m.cap((side * 0.03 * S, hc[1] - 0.02 * S, hc[2] + 0.06 * S), lo, 0.014 * S, 0.008 * S, body, G_HEAD)
    # vỏ đá núi lửa: vòm lớn, chóp xoắn lệch sau, viền miệng vỏ, mạng vết nứt đỏ rực
    mid = spine[5]
    R = 0.175 * S * (1.0 - 0.12 * sq)
    sc = (0.0, mid[1] + mid[3] * 0.50 + R * 0.62, mid[2] + 0.02 * S)
    m.ball(sc, R, shell, G_EXTRA)
    apex = (0.03 * S, sc[1] + R * 0.45, sc[2] - R * 0.55)
    m.ball(apex, R * 0.42, shell, G_EXTRA)
    lip = [(math.cos(a) * R * 1.0, sc[1] - R * 0.58, sc[2] + math.sin(a) * R * 0.95) for a in [math.pi * (0.04 + 0.184 * k) for k in range(6)]]
    m.chain(lip, 0.032 * S, 0.028 * S, shell, G_EXTRA)
    _shell_cracks(m, sc, R, S, crack)
    m.ball(v_add(apex, (0.0, R * 0.30, -R * 0.10)), 0.03 * S, crack, G_FX)
    # vệt lửa sau đuôi: vũng dung nham trên đất + lưỡi lửa bập bùng
    tail = spine[0]
    tz = tail[2]
    L = 0.34 * S
    w = 0.08 * S
    gr = 0.002 * S
    m.quad((-w, gr, tz + 0.06 * S), (w, gr, tz + 0.06 * S), (w * 0.5, gr, tz - L), (-w * 0.5, gr, tz - L), flame, G_FX)
    m.quad((-w * 0.45, gr * 2, tz + 0.03 * S), (w * 0.45, gr * 2, tz + 0.03 * S), (w * 0.2, gr * 2, tz - L * 0.8), (-w * 0.2, gr * 2, tz - L * 0.8), mats["fx_core"], G_FX)
    for j in range(5):
        fz = tz + 0.01 * S - j * 0.07 * S
        fx_ = (0.04 * S if j % 2 else -0.035 * S) * (1 - 0.12 * j)
        hgt = (0.17 - 0.025 * j) * S * (0.6 + 0.4 * math.sin(ph * 2 + j * 1.9))
        lean = 0.035 * S * math.sin(ph + j)
        r0 = 0.042 * S * (1 - 0.12 * j)
        base = (fx_, r0, fz)
        top = (fx_ + lean, r0 + hgt, fz - 0.03 * S)
        bend = v_add(v_lerp(base, top, 0.5), (-lean * 0.8, 0.0, 0.01 * S))
        m.chain([base, bend, top], r0, 0.004 * S, flame, G_FX)
        m.cap(base, v_lerp(base, bend, 0.8), r0 * 0.5, 0.003 * S, mats["fx_core"], G_FX)
    rb._fx_simple(m, pose, S, (0.0, mid[1], mid[2]), hc, mats)
    return m


# ---------------------------------------------------------------- chim tro (flyer)


def _feather(m, base, tip, r0, mat, grp, ember=None, er=0.0):
    m.cap(base, tip, r0, r0 * 0.30, mat, grp)
    if ember is not None:
        m.ball(tip, er, ember, grp)


def build_ash_harpy(spec, pose):
    """Chim săn dựng riêng: thân giọt nước, cánh to xoè lông (ống tròn nên nhìn góc nào cũng thấy bản cánh), mào lửa,
    mỏ quặp vàng, đuôi quạt, móng quặp. flap: -1 cánh khép xuống, 0 dang ngang, 1 giơ cao; jaw: há mỏ."""
    g = pose.get
    S = spec["S"]
    mats = spec["mats"]
    body, belly, head_m = mats["body"], mats["belly"], mats["head"]
    wing, wing2, ember, beak, feet = mats["wing"], mats["wing2"], mats["ember"], mats["beak"], mats["feet"]
    m = Model()
    flap = g("flap", 0.0)
    ph = g("phase", 0.0)
    hover = spec.get("hover", 0.35) * S + g("bob", 0.0) * S
    z0 = g("root_z", 0.0) * S
    Rb = rot_x(-g("body_p", 0.0))

    def B(x, y, z):
        return v_add((0.0, hover, z0), m_apply(Rb, (x, y, z)))

    # thân giọt nước, ức sáng
    m.cap(B(0, 0.01 * S, 0.06 * S), B(0, -0.03 * S, -0.15 * S), 0.105 * S, 0.055 * S, body, G_BODY)
    m.ball(B(0, -0.02 * S, 0.07 * S), 0.085 * S, belly, G_BODY)
    # cổ, đầu, mỏ quặp
    hc = B(0, 0.11 * S, 0.13 * S)
    hr = 0.072 * S
    m.cap(B(0, 0.05 * S, 0.08 * S), hc, 0.07 * S, hr * 0.9, body, G_HEAD)
    m.ball(hc, hr, head_m, G_HEAD)

    def Hd(x, y, z):
        return v_add(hc, m_apply(Rb, (x * hr, y * hr, z * hr)))

    jaw = g("jaw", 0)
    m.chain([Hd(0, 0.05, 0.75), Hd(0, -0.05, 1.55), Hd(0, -0.55, 1.75)], hr * 0.34, hr * 0.10, beak, G_HEAD)
    m.cap(Hd(0, -0.30, 0.75), Hd(0, -0.50 - 0.35 * jaw, 1.30), hr * 0.20, hr * 0.08, beak, G_HEAD)
    for side in (-1, 1):
        m.px(Hd(side * 0.48, 0.18, 0.72), spec.get("eye_rgb", (255, 196, 80)), bias=hr, size=2)
    # mào: lông xám vuốt ra sau, đầu lông cháy than
    for k, o in enumerate((-0.4, -0.12, 0.16, 0.42)):
        tip = Hd(o * 1.0, 1.5 + 0.25 * math.sin(ph + k), -1.6 - 0.45 * k)
        _feather(m, Hd(o * 0.5, 0.65, -0.1 - 0.15 * k), tip, hr * 0.30, head_m, G_HEAD, ember, hr * 0.20)
    # cánh: cánh tay lông phủ, 5 lông chính xoè ở cổ tay, 4 lông phụ dọc cẳng cánh
    span = spec.get("wing_span", 0.58) * S
    a = math.radians(15 + 55 * flap)
    for side, grp in ((-1, G_WING_L), (1, G_WING_R)):
        sh = B(side * 0.06 * S, 0.05 * S, 0.03 * S)
        out = (side * math.cos(a), math.sin(a), -0.08)
        el = v_add(sh, v_mul(out, span * 0.36))
        a2 = a * 0.75 - math.radians(12)
        wr = v_add(el, v_mul((side * math.cos(a2), math.sin(a2), 0.06), span * 0.30))
        chord = v_norm(m_apply(Rb, (0.0, -0.45, -1.0)))
        m.cap(sh, el, 0.045 * S, 0.034 * S, wing, grp)
        m.cap(el, wr, 0.034 * S, 0.026 * S, wing, grp)
        # màng phủ lấp khe giữa xương cánh và lông
        m.tri(sh, wr, v_add(v_lerp(sh, wr, 0.45), v_mul(chord, 0.17 * S)), wing, grp)
        m.tri(wr, v_add(wr, v_mul(chord, 0.15 * S)), v_add(v_lerp(sh, wr, 0.45), v_mul(chord, 0.17 * S)), wing2, grp)
        tipdir = v_norm(v_sub(wr, el))
        for k in range(5):
            t = k / 4
            d = v_norm(v_add(v_mul(tipdir, 1.0 - t), v_mul(chord, 0.25 + t)))
            L = span * (0.42 - 0.07 * k)
            _feather(m, wr, v_add(wr, v_mul(d, L)), 0.032 * S, wing2 if k < 3 else wing, grp, ember if k < 3 else None, 0.022 * S)
        for k, t in enumerate((0.35, 0.62, 0.85)):          # than hồng lấm trên bản cánh
            m.ball(v_add(v_lerp(sh, wr, t), v_mul(chord, (0.05 + 0.03 * (k % 2)) * S)), 0.016 * S, ember, grp)
        for k in range(4):
            base = v_lerp(sh, wr, 0.2 + 0.24 * k)
            _feather(m, base, v_add(base, v_mul(chord, 0.20 * S + 0.02 * S * k)), 0.030 * S, wing, grp, ember if k == 3 else None, 0.016 * S)
    # đuôi quạt 5 lông, hai lông ngoài dài có than ở chóp
    tb = B(0, -0.04 * S, -0.15 * S)
    for k, o in enumerate((-2, -1, 0, 1, 2)):
        sw = 0.015 * S * math.sin(ph + k)
        L = (0.26 if abs(o) == 2 else 0.20) * S
        tip = v_add(tb, m_apply(Rb, (o * 0.045 * S + sw, -0.07 * S - 0.01 * S * abs(o), -L)))
        _feather(m, tb, tip, 0.028 * S, wing2 if abs(o) == 2 else body, G_TAIL, ember if abs(o) == 2 else None, 0.018 * S)
    # chân ngắn, móng quặp sẫm
    for side, grp in ((-1, G_LEG_FL), (1, G_LEG_FR)):
        top = B(side * 0.04 * S, -0.07 * S, 0.02 * S)
        ank = v_add(top, (0.0, -0.08 * S, 0.02 * S + 0.02 * S * math.sin(ph + side)))
        m.cap(top, ank, 0.022 * S, 0.014 * S, feet, grp)
        for o in (-1, 0, 1):
            m.chain([ank, v_add(ank, (o * 0.025 * S, -0.02 * S, 0.035 * S)), v_add(ank, (o * 0.03 * S, -0.045 * S, 0.03 * S))], 0.010 * S, 0.004 * S, feet, grp)
    # tàn lửa bay quanh thân
    for j in range(3):
        t = (ph / (2 * math.pi) + j / 3) % 1.0
        p = B((-0.16 + 0.15 * j) * S, (-0.12 + 0.34 * t) * S, (-0.10 - 0.06 * j) * S)
        m.px(p, ember.ramp[0], bias=0.5 * S, size=2)
    rb._fx_simple(m, pose, S, B(0.0, 0.0, 0.0), hc, mats)
    return m


# ---------------------------------------------------------------- sát thủ bóng (humanoid)


def _torso_frame(spec, pose):
    """Toạ độ thân và đầu của rig_humanoid (cùng công thức build_humanoid) để gắn thêm áo, mặt nạ."""
    g = pose.get
    H = spec["H"]
    shW, hipW, limb, tk, head_r, waist_k = BUILDS[spec.get("build", "male")]
    hipY = 0.50 * H
    P = (g("root_x", 0.0) * H, hipY, g("root_z", 0.0) * H)
    Rt = m_mul(m_mul(rot_y(g("twist", 0.0)), rot_x(g("lean", 0.0) + spec.get("lean", 0.0))), rot_z(g("tilt", 0.0)))

    def T(x, y, z):
        return v_add(P, m_apply(Rt, (x, y - hipY, z)))

    hr = head_r * H * spec.get("head_scale", 1.0)
    neck_t = T(0, 0.858 * H, 0.004 * H)
    Rhd = m_mul(m_mul(Rt, rot_y(g("head_y", 0.0))), rot_x(g("head_p", 0.0)))
    hc = v_add(neck_t, m_apply(Rhd, (0.0, hr * 0.86, 0.10 * hr)))

    def Hd(x, y, z):
        return v_add(hc, m_apply(Rhd, (x * hr, y * hr, z * hr)))

    return T, Hd, hr, shW * H, tk, P


def build_shade_stalker(spec, pose):
    m = build_humanoid(spec, pose)
    g = pose.get
    H = spec["H"]
    mats = spec["mats"]
    rag, mask, eye, smoke = mats["rag"], mats["mask"], mats["eye"], mats["smoke"]
    T, Hd, hr, shW, tk, P = _torso_frame(spec, pose)
    wind = g("wind", 0.3)
    ph = g("phase", 0.0)
    fall = g("fall", 0.0)
    # mũ trùm nhọn ôm sau gáy (nhỏ hơn mũ trùm mặc định để lộ mặt nạ), chóp mũ rủ ra sau
    hood = mats["hood"]
    m.ball(Hd(0, 0.30, -0.50), hr * 0.96, hood, G_HEAD + 102)
    m.chain([Hd(0, 0.75, -0.75), Hd(0.1 * math.sin(ph), 0.85, -1.45), Hd(0.25 * math.sin(ph), 0.45, -2.05)], hr * 0.62, hr * 0.12, hood, G_HEAD + 102)
    m.chain([Hd(0, 0.05, -0.85), Hd(0, -1.15, -1.0)], hr * 1.0, hr * 0.85, hood, G_HEAD + 102)
    m.cap(Hd(-0.55, 0.80, 0.05), Hd(0.55, 0.80, 0.05), hr * 0.30, hr * 0.30, hood, G_HEAD + 102)   # vành mũ trên trán
    # mặt nạ trắng: mặt cong dựng bằng tam giác (đúng chiều sâu nên không bị mũ trùm che), hai khe mắt cháy tím
    ring = []
    for k in range(10):
        t = 2 * math.pi * k / 10
        x, y = 0.74 * math.sin(t), 0.86 * math.cos(t) - 0.10
        ring.append(Hd(x, y, 1.12 - 0.50 * x * x - 0.10 * max(0.0, -y)))
    ctr = Hd(0, -0.08, 1.26)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        m.tri(ctr, a, b, mask, G_HEAD + 100)
    for side in (-1, 1):
        m.cap(Hd(side * 0.12, 0.10, 1.27), Hd(side * 0.50, 0.20, 1.06), hr * 0.13, hr * 0.09, eye, G_HEAD + 101)
    m.cap(Hd(-0.18, -0.58, 1.16), Hd(0.18, -0.58, 1.16), hr * 0.05, hr * 0.05, mats["hood"], G_HEAD + 101)
    # áo choàng rách: các dải dài ngắn so le, đuôi nhọn, phấp phới
    cl = spec.get("cloak_len", 0.60) * max(0.25, math.cos(math.radians(min(89.0, abs(fall)))))
    cols = 7
    tops = [T(-shW * 0.95 + 2 * shW * 0.95 * i / cols, 0.80 * H, -0.065 * H * tk) for i in range(cols + 1)]

    def hang(i, t):
        tp = tops[i]
        u = i / cols - 0.5
        x = tp[0] + (tp[0] - P[0]) * 0.35 * t * 0.6 + u * 0.05 * H * t
        y = tp[1] - cl * H * t + math.sin(u * 5.0 + ph * 1.3) * 0.015 * H * t * wind
        z = tp[2] - (0.05 + 0.16 * wind) * H * t * t - 0.02 * H * t + math.sin(u * 7.0 + ph + t * 2.0) * 0.026 * H * t
        return (x, max(y, 0.02 * H), z)

    for i in range(cols):
        L = 0.72 + 0.28 * _h(i, 11)                          # dải dài ngắn khác nhau
        rows = 3
        prev = (hang(i, 0.0), hang(i + 1, 0.0))
        for r in range(1, rows + 1):
            t = L * r / rows
            cur = (hang(i, t), hang(i + 1, t))
            m.quad(prev[0], prev[1], cur[1], cur[0], rag, G_BODY + 100)
            prev = cur
        tip = v_add(v_lerp(prev[0], prev[1], 0.5), (0.0, -(0.06 + 0.07 * _h(i, 5)) * H, -0.02 * H))
        m.tri(prev[0], prev[1], tip, rag, G_BODY + 100)
        m.cap(tip, v_add(tip, (0.01 * H * math.sin(ph + i), -0.035 * H, -0.03 * H)), 0.010 * H, 0.003 * H, smoke, G_FX)
    # khăn choàng vai rách phía trước ngực
    for side in (-1, 1):
        a = T(side * 0.01 * H, 0.815 * H, 0.068 * H * tk)
        b = T(side * shW * 1.12, 0.80 * H, 0.0)
        for k in range(3):
            x = side * (0.02 + 0.045 * k) * H
            low = (0.64 - 0.05 * _h(k + (side > 0) * 3, 2)) * H
            c = T(x, low, 0.085 * H * tk - 0.02 * H * k)
            m.tri(a, b if k == 2 else T(side * (0.035 + 0.045 * k) * H, 0.80 * H, 0.06 * H), c, rag, G_BODY + 100)
    # khăn quàng rách: hai đuôi dài bay ra sau gáy
    for k, side in enumerate((-1, 1)):
        pts = [T(side * 0.03 * H, 0.84 * H, -0.05 * H)]
        for j in range(1, 5):
            t = j / 4
            pts.append(T(side * (0.03 + 0.05 * t) * H + 0.02 * H * math.sin(ph * 1.4 + j + k),
                         (0.84 - 0.10 * t) * H + 0.03 * H * math.sin(ph + j * 1.3 + k),
                         (-0.05 - (0.16 + 0.10 * wind) * t) * H))
        m.chain(pts, 0.022 * H, 0.008 * H, rag, G_FX + 100)
    return m


# ---------------------------------------------------------------- chó săn xương (quadruped)


def _quad_frame(spec, pose):
    """Các mốc của rig_beasts.build_quadruped (cùng công thức): B(), ngực, khung đầu."""
    g = pose.get
    S = spec["S"]
    bl = spec.get("body_len", 0.55) * S
    leg_k = spec.get("leg", 1.0)
    lu, ll = 0.23 * S * leg_k, 0.22 * S * leg_k
    h0 = (lu + ll) * 0.92 + spec.get("paw", 0.05) * S
    Rb = rot_x(-g("body_p", 0.0))
    root = (0.0, h0 + g("bob", 0.0) * S, g("root_z", 0.0) * S)
    Hc = v_add(root, (0.0, 0.0, -bl / 2))

    def B(x, y, z):
        return v_add(Hc, m_apply(Rb, (x, y, z)))

    Cc = B(0.0, spec.get("chest_up", 0.02) * S, bl)
    na = math.radians(spec.get("neck_angle", 40) + g("neck_p", 0.0))
    nl = spec.get("neck_len", 0.24) * S
    nb = v_add(Cc, m_apply(Rb, (0.0, 0.06 * S, 0.06 * S)))
    nd = m_apply(Rb, (0.0, math.sin(na), math.cos(na)))
    turn = g("head_y", 0.0)
    nd = m_apply(rot_y(turn * 0.5), nd)
    ne = v_add(nb, v_mul(nd, nl))
    hr = spec.get("head_r", 0.10) * S
    Rhd = m_mul(m_mul(Rb, rot_y(turn)), rot_x(-g("head_p", 0.0) - spec.get("head_tilt", 0.0)))
    hc = v_add(ne, m_apply(Rhd, (0.0, hr * 0.3, hr * 0.5)))

    def Hd(x, y, z):
        return v_add(hc, m_apply(Rhd, (x * hr, y * hr, z * hr)))

    return B, bl, Cc, nb, ne, Hd, hr


def build_bone_hound(spec, pose):
    m = rb.build_quadruped(spec, pose)
    g = pose.get
    S = spec["S"]
    mats = spec["mats"]
    bone, socket, fire = mats["bone"], mats["socket"], mats["soul"]
    B, bl, Cc, nb, ne, Hd, hr = _quad_frame(spec, pose)
    cr, hip_r = spec.get("chest_r", 0.17) * S, spec.get("hip_r", 0.15) * S
    ph = g("phase", 0.0)
    # hàng sườn trắng ôm quanh lồng ngực (nửa trước thân), hở bụng tối
    n_rib = 5
    for k in range(n_rib):
        t = 0.42 + 0.56 * k / (n_rib - 1)
        z = bl * t
        rad = (hip_r * 0.95 + (cr * 0.95 - hip_r * 0.95) * t) + 0.016 * S
        yc = 0.02 * S * (1 - t) + spec.get("chest_up", 0.02) * S * t
        for side in (-1, 1):
            pts = []
            for j in range(5):
                th = math.radians(18 + 34 * j)
                pts.append(B(side * rad * math.sin(th), yc + rad * math.cos(th), z - 0.028 * S * j / 4))
            m.chain(pts, 0.019 * S, 0.012 * S, bone, G_BODY)
    # sống lưng: đốt xương nhô dọc lưng và cổ
    for k in range(7):
        t = k / 6
        z = bl * (0.02 + 0.96 * t)
        rad = hip_r * 0.95 + (cr * 0.95 - hip_r * 0.95) * t
        m.ball(B(0.0, rad + 0.012 * S, z), 0.026 * S, bone, G_BODY)
    for k in range(3):
        m.ball(v_add(v_lerp(nb, ne, 0.2 + 0.3 * k), (0.0, 0.06 * S, 0.0)), 0.024 * S, bone, G_HEAD)
    # xương chậu
    m.ball(B(0.0, hip_r * 0.75, 0.02 * S), 0.045 * S, bone, G_BODY)
    # sọ: hốc mắt tối, lửa hồn tím kéo vệt ra sau
    for side in (-1, 1):
        m.ball(Hd(side * 0.44, 0.28, 0.62), hr * 0.36, socket, G_HEAD)
        m.ball(Hd(side * 0.50, 0.28, 0.80), hr * 0.17, fire, G_HEAD)
        m.chain([Hd(side * 0.62, 0.40, 0.55), Hd(side * 0.95, 0.75 + 0.12 * math.sin(ph + side), -0.25), Hd(side * 1.05, 0.95, -0.95)], hr * 0.20, hr * 0.03, fire, G_FX)
    # răng nanh lộ ở mõm trên
    sn = spec.get("snout", 1.3)
    for side in (-1, 1):
        m.cap(Hd(side * 0.22, -0.42, 0.75 + sn * 0.55), Hd(side * 0.22, -0.72, 0.80 + sn * 0.55), hr * 0.07, hr * 0.03, bone, G_HEAD)
    return m


# ---------------------------------------------------------------- cá đuối cực quang (flyer)


def build_aurora_ray(spec, pose):
    """flap: cánh uốn lên xuống (sóng chạy từ gốc ra mép); roll lớn (ngã) đổi thành nằm bẹp nghiêng nhẹ trên đất."""
    g = pose.get
    S = spec["S"]
    mats = spec["mats"]
    body, belly, wing, wing2, glow = mats["top"], mats["under"], mats["wing"], mats["wing2"], mats["streak"]
    m = Model()
    flap = g("flap", 0.0)
    ph = g("phase", 0.0)
    roll = g("roll", 0.0)
    crash = 0.0
    if abs(roll) > 40:                                       # ngã: không dựng đứng như chim, nằm bẹp xuống
        crash = min(1.0, (abs(roll) - 40) / 45)
        pose["roll"] = math.copysign(10 + 8 * crash, roll)   # pose là bản sao riêng của khung này (build_units._frame)
        flap = -0.25 - 0.3 * crash
    hover = spec.get("hover", 0.42) * S + g("bob", 0.0) * S
    z0 = g("root_z", 0.0) * S
    Rb = rot_x(spec.get("show_top", 16.0) - g("body_p", 0.0) * 0.6)    # chúi mũi sẵn để thấy mặt lưng cánh
    span = spec.get("wing_span", 0.50) * S

    def B(x, y, z):
        return v_add((0.0, hover, z0), m_apply(Rb, (x, y, z)))

    def lift(x):
        a = min(1.0, abs(x) / span)
        return flap * 0.28 * S * a ** 1.5 + 0.035 * S * math.sin(ph * 1.0 - 3.2 * a) * a - crash * 0.06 * S * a

    # viền thân + cánh (nửa phải), từ mũi về gốc đuôi: (x/span, z/S)
    rim_r = [(0.10, 0.19), (0.26, 0.13), (0.50, 0.06), (0.78, -0.01), (1.0, -0.07), (0.80, -0.09), (0.52, -0.10), (0.24, -0.13), (0.06, -0.17)]
    rim = [(0.0, 0.20)] + rim_r + [(0.0, -0.17)]
    out = []
    for side in (-1, 1):
        seq = rim if side > 0 else rim[::-1]
        for xs, zs in seq:
            out.append((side * xs, zs))
    # bỏ điểm trùng (mũi, gốc đuôi xuất hiện hai lần)
    ring = []
    for p in out:
        if not ring or abs(p[0] - ring[-1][0]) > 1e-9 or abs(p[1] - ring[-1][1]) > 1e-9:
            ring.append(p)
    if ring[0] == ring[-1]:
        ring.pop()
    top_c = B(0.0, 0.045 * S, 0.0)
    bot_c = B(0.0, -0.035 * S, 0.0)

    def P3(xs, zs, k=1.0, dy=0.0):
        x = xs * span * k
        return B(x, lift(x) + dy, zs * S * k)

    for a, b in zip(ring, ring[1:] + ring[:1]):
        mid_a, mid_b = P3(*a, k=0.45, dy=0.022 * S), P3(*b, k=0.45, dy=0.022 * S)
        far_a, far_b = P3(*a, k=0.75, dy=0.008 * S), P3(*b, k=0.75, dy=0.008 * S)
        rim_a, rim_b = P3(*a), P3(*b)
        outer = max(abs(a[0]), abs(b[0])) > 0.6
        m.tri(top_c, mid_a, mid_b, body, G_BODY)
        m.quad(mid_a, mid_b, far_b, far_a, wing, G_WING_R if a[0] > 0 else G_WING_L)
        m.quad(far_a, far_b, rim_b, rim_a, wing2 if outer else wing, G_WING_R if a[0] > 0 else G_WING_L)
        m.tri(bot_c, rim_b, rim_a, belly, G_EXTRA)
    # sống lưng nhô, hai thuỳ đầu cuộn, mắt
    m.cap(B(0.0, 0.025 * S, -0.15 * S), B(0.0, 0.03 * S, 0.15 * S), 0.045 * S, 0.055 * S, body, G_BODY)
    for side in (-1, 1):
        curl = 0.02 * S * math.sin(ph + side)
        m.chain([B(side * 0.05 * S, 0.02 * S, 0.17 * S), B(side * 0.075 * S, 0.01 * S, 0.25 * S), B(side * 0.05 * S + curl, -0.015 * S, 0.29 * S)],
                0.022 * S, 0.012 * S, body, G_HEAD)
        m.px(B(side * 0.075 * S, 0.04 * S, 0.17 * S), mats["eye"].ramp[0], bias=0.05 * S, size=2)
    # vân cực quang: các vệt sáng chạy từ thân ra mép cánh, chấm sáng dọc mép
    for side in (-1, 1):
        for xs, zs in ((0.34, 0.09), (0.60, 0.02), (0.86, -0.04)):
            a = P3(side * xs * 0.55, zs * 0.4, dy=0.03 * S)
            b = P3(side * xs, zs * 0.85 - 0.02, dy=0.012 * S)
            m.cap(a, b, 0.011 * S, 0.006 * S, glow, G_FX)
        for xs, zs in ((0.66, -0.07), (0.92, -0.06)):
            m.ball(P3(side * xs, zs, dy=0.012 * S), 0.016 * S, glow, G_FX)
    # đuôi roi dài, gai độc gần gốc
    tb = B(0.0, 0.01 * S, -0.16 * S)
    pts = [tb]
    for j in range(1, 6):
        t = j / 5
        pts.append(B(0.06 * S * math.sin(ph + t * 3.0) * t, 0.01 * S + 0.05 * S * math.sin(ph * 1.0 - t * 2.4) * t - crash * 0.03 * S * t,
                     -0.16 * S - 0.34 * S * t))
    m.chain(pts, 0.022 * S, 0.004 * S, body, G_TAIL)
    m.cap(pts[1], v_add(pts[1], (0.0, 0.035 * S, -0.04 * S)), 0.012 * S, 0.003 * S, glow, G_TAIL)
    rb._fx_simple(m, pose, S, B(0.0, 0.0, 0.0), B(0.0, 0.05 * S, 0.2 * S), mats)
    return m


# ---------------------------------------------------------------- bọ ngựa pha lê (arthropod)


def _blade(m, k, d, up, L, W, mat, edge, grp, spikes=3):
    """Lưỡi hái cong: gốc ở k, hướng d, phình về phía `up`; mép ngoài có đường sáng, mép trong có gai nhỏ."""
    outer, inner = [], []
    for i in range(6):
        t = i / 5
        bend = 0.30 * L * math.sin(math.pi * t * 0.9) * 0.55
        c = v_add(v_add(k, v_mul(d, L * t)), v_mul(up, bend))
        w = W * (1 - t) ** 0.8 + 0.08 * W
        outer.append(v_add(c, v_mul(up, w * 0.6)))
        inner.append(v_sub(c, v_mul(up, w * 0.4)))
    tip = v_add(outer[-1], v_mul(d, 0.10 * L))
    for i in range(5):
        m.quad(outer[i], outer[i + 1], inner[i + 1], inner[i], mat, grp)
    m.tri(outer[-1], tip, inner[-1], mat, grp)
    m.chain(outer + [tip], W * 0.10, W * 0.05, edge, grp)
    for j in range(spikes):
        b = inner[1 + j]
        m.cap(b, v_add(v_sub(b, v_mul(up, W * 0.55)), v_mul(d, -0.03 * L)), W * 0.12, W * 0.03, mat, grp)
    return tip


def build_crystal_mantis(spec, pose):
    """reach: vung hai lưỡi hái về trước; pinch: gập lưỡi hái sát ngực; sting: vểnh bụng; walk + phase: bốn chân bước."""
    g = pose.get
    S = spec["S"]
    mats = spec["mats"]
    shell, shell2, legs, crystal, edge, eye = mats["body"], mats["body2"], mats["legs"], mats["crystal"], mats["edge"], mats["eye"]
    m = Model()
    ph = g("phase", 0.0)
    walk = g("walk", 0.0)
    reach = g("reach", 0.0)
    pinch = g("pinch", 0.0)
    sting = g("sting", 0.0)
    h = 0.24 * S + g("bob", 0.0) * S
    z0 = g("root_z", 0.0) * S
    Rb = rot_x(-g("body_p", 0.0))

    def B(x, y, z):
        return v_add((0.0, h, z0), m_apply(Rb, (x, y, z)))

    # bụng dài chếch xuống sau, đốt sáng tối xen kẽ; cánh pha lê xếp trên lưng
    ab = [B(0.0, 0.01 * S, -0.02 * S)]
    for j in range(1, 6):
        t = j / 5
        ab.append(B(0.0, 0.01 * S - 0.05 * S * t + sting * 0.16 * S * t * t, -0.02 * S - 0.40 * S * t))
    prof = (0.055, 0.075, 0.085, 0.078, 0.060, 0.032)
    for j in range(5):
        m.cap(ab[j], ab[j + 1], prof[j] * S, prof[j + 1] * S, shell if j % 2 == 0 else shell2, G_BODY)
    for side in (-1, 1):
        w0 = B(side * 0.015 * S, 0.075 * S, 0.0)
        w1 = v_add(ab[4], (side * 0.05 * S, 0.075 * S, -0.02 * S))
        w2 = v_add(ab[3], (side * 0.075 * S, 0.06 * S, 0.0))
        m.tri(w0, w1, w2, crystal, G_EXTRA)
        m.cap(w0, w1, 0.006 * S, 0.004 * S, edge, G_EXTRA)
    for j, (hgt, lean) in enumerate(((0.11, 0.02), (0.15, -0.01), (0.10, -0.03))):   # gai pha lê mọc trên lưng
        b = v_add(ab[j + 1], (0.0, prof[j + 1] * S * 0.7, 0.0))
        m.cap(b, v_add(b, m_apply(Rb, (0.012 * S * (j - 1), hgt * S, lean * S - 0.03 * S))), 0.028 * S, 0.004 * S, crystal, G_EXTRA)
        m.cap(b, v_add(b, m_apply(Rb, (0.012 * S * (j - 1), hgt * S * 0.8, lean * S - 0.03 * S))), 0.006 * S, 0.003 * S, edge, G_EXTRA)
    # ngực giữa và ngực trước dựng đứng
    m.cap(B(0.0, 0.0, -0.03 * S), B(0.0, 0.02 * S, 0.07 * S), 0.05 * S, 0.042 * S, shell, G_BODY)
    neck0 = B(0.0, 0.02 * S, 0.07 * S)
    lean_up = math.radians(64)
    neck = v_add(neck0, m_apply(Rb, (0.0, math.sin(lean_up) * 0.30 * S, math.cos(lean_up) * 0.30 * S)))
    m.cap(neck0, neck, 0.04 * S, 0.026 * S, shell2, G_BODY)
    # đầu tam giác, mắt kép to, râu
    hc = v_add(neck, m_apply(Rb, (0.0, 0.035 * S, 0.02 * S)))
    m.cap(v_add(hc, (0.0, 0.01 * S, 0.0)), v_add(hc, m_apply(Rb, (0.0, -0.045 * S, 0.05 * S))), 0.04 * S, 0.016 * S, shell, G_HEAD)
    for side in (-1, 1):
        e = v_add(hc, m_apply(Rb, (side * 0.05 * S, 0.012 * S, 0.008 * S)))
        m.ball(e, 0.026 * S, eye, G_HEAD)
        m.px(v_add(e, m_apply(Rb, (side * 0.006 * S, 0.01 * S, 0.02 * S))), (255, 250, 230), bias=0.03 * S, size=1)
        sway = 0.02 * S * math.sin(ph + side)
        m.chain([v_add(hc, (side * 0.015 * S, 0.03 * S, 0.0)), v_add(hc, (side * 0.05 * S + sway, 0.12 * S, -0.03 * S)), v_add(hc, (side * 0.10 * S + sway, 0.17 * S, -0.09 * S))],
                0.006 * S, 0.004 * S, legs, G_HEAD)
    # hai tay lưỡi hái pha lê
    for side, grp in ((-1, G_LEG_FL), (1, G_LEG_FR)):
        sh = v_add(v_lerp(neck0, neck, 0.38), m_apply(Rb, (side * 0.035 * S, 0.0, 0.015 * S)))
        cx = v_add(sh, m_apply(Rb, (side * 0.02 * S, -0.03 * S, 0.05 * S)))
        m.cap(sh, cx, 0.024 * S, 0.02 * S, shell, grp)
        al = math.radians(58 - 46 * max(-0.6, min(1.3, reach)) + 8 * pinch)
        fd = m_apply(Rb, (side * 0.06, math.sin(al), math.cos(al)))
        kn = v_add(cx, v_mul(v_norm(fd), 0.17 * S * (1 + 0.15 * max(0.0, reach))))
        m.cap(cx, kn, 0.022 * S, 0.026 * S, crystal, grp)
        m.cap(cx, kn, 0.008 * S, 0.006 * S, edge, grp)
        opening = math.radians(28 + 105 * max(0.0, min(1.25, reach)) - 18 * pinch)
        a2 = al - math.pi + opening
        bd = v_norm(m_apply(Rb, (side * 0.04, math.sin(a2), math.cos(a2))))
        up = v_norm(m_apply(Rb, (0.0, math.sin(a2 + math.pi / 2), math.cos(a2 + math.pi / 2))))
        _blade(m, kn, bd, up, 0.28 * S, 0.066 * S, crystal, edge, grp)
    # bốn chân bước, gối nhô cao
    for i, (za, fz) in enumerate(((0.035, 0.12), (-0.04, -0.16))):
        for side in (-1, 1):
            q = ph + i * math.pi + (0 if side > 0 else math.pi)
            gait = math.sin(q) * walk
            up = 0.05 * S * max(0.0, math.cos(q)) * min(1.0, walk)   # chân đang đưa tới thì nhấc khỏi đất
            base = B(side * 0.04 * S, -0.005 * S, za * S)
            knee = v_add(base, (side * 0.15 * S, 0.11 * S + 0.03 * S * max(0.0, gait) + up, (fz * 0.4 + gait * 0.05) * S))
            foot = (base[0] + side * 0.25 * S, up, base[2] + (fz + gait * 0.09) * S)
            m.cap(base, knee, 0.017 * S, 0.014 * S, legs, G_LEG_BL if side < 0 else G_LEG_BR)
            m.cap(knee, foot, 0.013 * S, 0.007 * S, legs, G_LEG_BL if side < 0 else G_LEG_BR)
    rb._fx_simple(m, pose, S, B(0.0, 0.0, 0.0), hc, mats)
    return m
