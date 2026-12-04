"""Khung 3D cho 8 loài quái mới vùng 1–4 (đợt 014, agent A). Roster gắn hàm vào spec bằng khoá `rig_fn` (hoặc `deco`
với người đá), build_units.model_for gọi thẳng hàm đó nên loài cũ không bị đụng tới.

    build_beetle     bọ cánh cứng gai (thorn_beetle): mai tròn có gai, sừng cong đôi, cuộn tròn được (`curl`), mở cánh (`open`)
    build_sprite     tiên phấn hoa (pollen_sprite): mặt là nhuỵ hoa, cánh chuồn chuồn trong, váy lá
    build_lynx       linh miêu băng (frost_lynx): bốn chân, tai nhọn có chỏm lông đen, đuôi cụt, cổ lông trắng
    golem_deco       người đá băng (glacier_golem): khối băng trên lưng, nắm đấm băng to, tim băng phát sáng
    build_scorpion   bọ cạp cát (dune_scorpion): thân dẹt có vằn, càng to, đuôi cong qua lưng có kim sáng
    build_djinn      thần đèn cát (sand_djinn): thân trên vạm vỡ, khoanh tay, phần dưới là lốc khói xoáy
    build_eel        lươn điện (abyss_eel): thân dài uốn sóng, vây lưng chạy dọc phát điện, đốm sáng hai bên
    build_puffer     cá nóc gai (puffer_mine): tròn, phồng to (`puff`) thì gai dài ra, vây và đuôi quạt nước

Mọi số đo là bội số của S (hoặc H với người đá). Tham số tư thế dùng lại tên của khung cũ (phase, walk, reach, pinch,
sting, lean, rise, strike, squash, jaw...) nên bảng dáng chung trong anims.py vẫn chạy được.

Ví dụ (chạy từ gốc repo): python3 tools/expedition/build_units.py --only thorn_beetle --no-manifest --preview server/tmp/agentA/u
"""

from __future__ import annotations

import math

import rig_beasts as rb
from pixel_rig import Model, m_apply, m_mul, rot_x, rot_y, rot_z, v_add, v_lerp, v_mul, v_norm, v_sub
from rig_beasts import G_BODY, G_EXTRA, G_FX, G_HEAD, G_LEG_FL, G_LEG_FR, G_TAIL, G_WING_L, G_WING_R
from rig_humanoid import G_ARM_L, G_ARM_R, G_CAPE
from rig_humanoid import G_BODY as H_BODY

TAU = 2 * math.pi


def _cl(v, lo=0.0, hi=1.0):
    return max(lo, min(hi, v))


def _side_grp(side):
    return G_LEG_FL if side < 0 else G_LEG_FR


def _wing_grp(side):
    return G_WING_L if side < 0 else G_WING_R


def _float(pose, h):
    """Con bay lơ lửng: nhấc cả thân lên h (đơn vị S) khi place() đặt xuống đất."""
    pose["lift"] = pose.get("lift", 0.0) + h


# ------------------------------------------------------------------ bọ cánh cứng gai


def build_beetle(spec, pose):
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    shell, dark = mt["body"], mt.get("body2", mt["body"])
    leg_m, horn_m = mt.get("legs", dark), mt.get("horn", dark)
    thorn_m = mt.get("thorn", horn_m)
    m = Model()
    ph, walk = g("phase", 0.0), g("walk", 0.0)
    curl = _cl(g("curl", 0.0))
    opn = _cl(g("open", 0.0))
    h = (0.20 - 0.03 * curl) * S + g("bob", 0.0) * S
    z0 = g("root_z", 0.0) * S
    Rb = rot_x(-g("body_p", 0.0) + 24 * curl)

    def B(x, y, z):
        return v_add((0.0, h, z0), m_apply(Rb, (x * S, y * S, z * S)))

    # mai (hai cánh cứng khép) — cuộn lại thì ngắn và tròn hơn
    r = 0.21 + 0.03 * curl
    za, zb = -0.18 + 0.08 * curl, 0.03 - 0.02 * curl
    if opn < 0.2:
        m.cap(B(0, 0.07, za), B(0, 0.09, zb), r * S, r * 0.94 * S, shell, G_BODY)
        top = 0.08 + r * 0.97
        m.line(B(0, top, zb + 0.02), B(0, top - 0.02, za - 0.06), shell.ramp[3], bias=0.10 * S)       # đường khép hai cánh
        for side in (-1, 1):                                                                          # vệt sáng mép cánh
            m.line(B(side * r * 0.62, top - 0.06, zb), B(side * r * 0.66, top - 0.08, za - 0.02), shell.ramp[0], bias=0.08 * S)
    else:
        m.cap(B(0, 0.05, za), B(0, 0.06, zb), (r - 0.04) * S, (r - 0.05) * S, mt.get("belly", dark), G_BODY)
        wing = mt.get("wing", shell)
        for side in (-1, 1):
            grp = _wing_grp(side)
            # cánh màng mỏng xoè sau cánh cứng
            fl = math.sin(ph * 2) * 0.05
            m.tri(B(side * 0.04, 0.16, 0.0), B(side * (0.22 + 0.34 * opn), 0.26 + 0.12 * opn + fl, -0.30),
                  B(side * (0.12 + 0.18 * opn), 0.08 + fl, -0.46), wing, grp)
            m.line(B(side * 0.04, 0.16, 0.0), B(side * (0.20 + 0.30 * opn), 0.24 + 0.1 * opn + fl, -0.32), wing.ramp[2], bias=0.04 * S)
            # cánh cứng nhấc lên dựng chéo như bọ rùa sắp bay, vẫn mang gai đỏ
            root = B(side * 0.06, 0.16, 0.04)
            tipp = B(side * (0.10 + 0.14 * opn), 0.20 + 0.24 * opn, za + 0.08 * opn)
            m.cap(root, tipp, 0.11 * S, 0.06 * S, shell, grp)
            for t in (0.4, 0.75):
                base = v_lerp(root, tipp, t)
                m.cap(base, v_add(base, m_apply(Rb, (side * 0.08 * S, 0.05 * S, -0.02 * S))), 0.03 * S, 0.004 * S, thorn_m, grp)
    # gai trên mai: hai hàng gai cong, mép mai thêm gai ngang; cuộn tròn thì gai chĩa ra mọi phía
    spikes = [(0.08, -0.12, 0.11), (0.10, -0.01, 0.12), (0.16, -0.07, 0.08)]
    if opn < 0.2:
        for x, z, ln in spikes:
            for side in (-1, 1):
                xx = side * x * (r / 0.21)
                base = B(xx, 0.08 + math.sqrt(max(0.0, r * r - xx * xx)) * 0.92, z)
                d = v_norm((xx * 2.2, 0.85, -0.25))
                tip = v_add(base, m_apply(Rb, v_mul(d, (ln + 0.04 * curl) * S)))
                m.cap(base, tip, 0.036 * S, 0.004 * S, thorn_m, G_EXTRA)
        m.cap(B(0, 0.07 + r, za + 0.05), B(0, 0.10 + r, za - 0.06), 0.03 * S, 0.004 * S, thorn_m, G_EXTRA)   # gai đuôi mai
    # mảnh ngực (pronotum) và sừng ngực cong ra trước
    pc = B(0, 0.11, 0.10 - 0.03 * curl)
    m.ball(pc, 0.125 * S, dark, G_BODY)
    m.chain([B(0, 0.20, 0.10), B(0, 0.27, 0.19), B(0, 0.27, 0.28), B(0, 0.22, 0.33)], 0.036 * S, 0.010 * S, horn_m, G_HEAD)
    # đầu, sừng lớn chĩa lên, hàm kẹp
    reach, sting = g("reach", 0.0), g("sting", 0.0)
    hz = 0.21 + 0.06 * reach - 0.10 * curl
    Rh = m_mul(Rb, rot_x(-(g("head_p", 0.0) + 36 * sting - 14 * reach) + 26 * curl))
    hc = B(0, 0.05 - 0.04 * curl, hz)

    def Hd(x, y, z):
        return v_add(hc, m_apply(Rh, (x * S, y * S, z * S)))

    m.ball(hc, 0.078 * S, dark, G_HEAD)
    m.chain([Hd(0, 0.02, 0.05), Hd(0, 0.08, 0.13), Hd(0, 0.18, 0.18), Hd(0, 0.29, 0.17), Hd(0, 0.37, 0.11)], 0.056 * S, 0.014 * S, horn_m, G_HEAD)
    m.cap(Hd(0, 0.27, 0.17), Hd(0, 0.33, 0.24), 0.020 * S, 0.006 * S, horn_m, G_HEAD)                  # nhánh chĩa
    pinch = g("pinch", 0.0)
    for side in (-1, 1):
        a = Hd(side * 0.035, -0.035, 0.05)
        m.chain([a, Hd(side * (0.055 - 0.01 * pinch), -0.05, 0.10), Hd(side * (0.02 - 0.03 * pinch), -0.055, 0.135)], 0.018 * S, 0.006 * S, leg_m, G_HEAD)
        m.px(Hd(side * 0.052, 0.018, 0.045), spec.get("eye_rgb", (250, 210, 90)), bias=0.05 * S, size=max(1, int(S / 50)))
    # sáu chân, đốt chân có gai nhỏ; cuộn tròn thì thu chân vào bụng
    for i, zz in enumerate((0.12, 0.0, -0.12)):
        for side in (-1, 1):
            off = i * 2.1 + (0.0 if side > 0 else math.pi)
            gait = math.sin(ph + off) * walk
            up = max(0.0, math.cos(ph + off)) * walk
            base = B(side * 0.14, -0.03, zz)
            knee = v_add(base, (side * 0.11 * S, (0.05 + 0.04 * up) * S, (gait * 0.05 + 0.04 - i * 0.04) * S))
            foot = (base[0] + side * 0.19 * S, 0.05 * S * up, base[2] + (gait * 0.09 + 0.09 - i * 0.09) * S)
            if curl:
                tuck = B(side * 0.09, -0.04, zz * 0.6)
                knee = v_lerp(knee, v_add(tuck, (side * 0.05 * S, 0.02 * S, 0.0)), curl)
                foot = v_lerp(foot, tuck, curl)
            grp = _side_grp(side)
            m.cap(base, knee, 0.044 * S, 0.036 * S, leg_m, grp)
            m.cap(knee, foot, 0.036 * S, 0.018 * S, leg_m, grp)
            if curl < 0.5:
                sp = v_lerp(knee, foot, 0.35)
                m.cap(sp, v_add(sp, (side * 0.04 * S, 0.04 * S, -0.01 * S)), 0.012 * S, 0.003 * S, thorn_m, grp)
    rb._fx_simple(m, pose, S, B(0, 0, 0), hc, mt)
    return m


# ------------------------------------------------------------------ tiên phấn hoa


def build_sprite(spec, pose):
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    skin, petal = mt["skin"], mt["petal"]
    face, leaf, wing = mt.get("face", skin), mt["leaf"], mt["wing"]
    m = Model()
    ph = g("phase", 0.0)
    _float(pose, 0.10 + g("bob", 0.0) * 0.3)
    z0 = g("root_z", 0.0) * S
    R = m_mul(rot_x(g("lean", 0.0) * 0.8), rot_z(4 * math.sin(ph)))
    reach, raise_ = _cl(g("reach", 0.0), -1, 2), _cl(g("raise", g("up", 0.0)))      # "up" = "raise" (raise là từ khoá Python)

    def P(x, y, z):  # khung thân, gốc ở hông
        return v_add((0.0, 0.24 * S, z0), m_apply(R, (x * S, (y - 0.24) * S, z * S)))

    # váy lá: 4 lá nhọn chúc xuống quanh hông
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        sw = 0.02 * math.sin(ph + k)
        m.tri(P(math.cos(a) * 0.03, 0.27, math.sin(a) * 0.03), P(math.cos(a + 0.7) * 0.05, 0.25, math.sin(a + 0.7) * 0.05),
              P(math.cos(a + 0.35) * 0.11 + sw, 0.11, math.sin(a + 0.35) * 0.11), leaf, G_BODY)
    m.cap(P(0, 0.22, 0), P(0, 0.30, 0), 0.055 * S, 0.06 * S, leaf, G_BODY)
    # chân nhỏ đung đưa
    for side in (-1, 1):
        sw = 0.025 * math.sin(ph + (0 if side > 0 else 2.0))
        hip = P(side * 0.025, 0.21, 0)
        m.chain([hip, P(side * 0.035, 0.12, sw), P(side * 0.03, 0.04, sw * 1.6 + 0.02)], 0.020 * S, 0.014 * S, skin, _side_grp(side))
    # thân
    m.cap(P(0, 0.29, 0), P(0, 0.38, 0.005), 0.045 * S, 0.05 * S, skin, G_BODY)
    # tay
    for side in (-1, 1):
        sh = P(side * 0.055, 0.37, 0)
        rest = P(side * 0.11, 0.27, 0.04)
        fwd = P(side * 0.05, 0.38, 0.17)
        up = P(side * 0.11, 0.52, 0.03)
        hand = v_lerp(rest, fwd, _cl(reach)) if raise_ < 0.01 else v_lerp(v_lerp(rest, fwd, _cl(reach)), up, raise_)
        el = v_add(v_lerp(sh, hand, 0.5), (side * 0.03 * S, -0.01 * S, -0.01 * S))
        m.chain([sh, el, hand], 0.018 * S, 0.014 * S, skin, _side_grp(side))
        m.ball(hand, 0.022 * S, skin, _side_grp(side))
    # đầu: mặt là nhuỵ hoa vàng, cánh hoa xoè quanh như hoa cúc
    hc = P(0, 0.50, 0.01)
    Rh = m_mul(R, rot_x(-g("head_p", 0.0)))

    def Hd(x, y, z):
        return v_add(hc, m_apply(Rh, (x * S, y * S, z * S)))

    m.ball(hc, 0.105 * S, face, G_HEAD)
    n = 9
    for k in range(n):
        a = TAU * k / n + 0.2
        flut = 0.012 * math.sin(ph * 2 + k)
        m.cap(Hd(math.cos(a) * 0.085, math.sin(a) * 0.085, -0.035), Hd(math.cos(a) * (0.20 + flut), math.sin(a) * (0.20 + flut), -0.07),
              0.040 * S, 0.034 * S, petal, G_HEAD)
    # hai nhuỵ cong trên đỉnh, đầu nhuỵ là hạt phấn sáng
    for side in (-1, 1):
        tip = Hd(side * 0.09, 0.30, 0.02 + 0.02 * math.sin(ph + side))
        m.chain([Hd(side * 0.03, 0.09, 0.0), Hd(side * 0.07, 0.22, 0.04), tip], 0.010 * S, 0.008 * S, leaf, G_HEAD)
        m.ball(tip, 0.028 * S, mt["pollen"], G_HEAD)
    eye = spec.get("eye_rgb", (40, 30, 40))
    for side in (-1, 1):
        m.px(Hd(side * 0.035, 0.012, 0.10), eye, bias=0.06 * S, size=max(1, int(S / 40)))
    if g("jaw", 0):
        m.px(Hd(0, -0.04, 0.10), (150, 60, 70), bias=0.06 * S, size=1)
    # bốn cánh trong như cánh chuồn chuồn, vỗ theo nhịp
    flap = g("flap", math.sin(ph * 2))
    root = P(0, 0.38, -0.05)
    for side in (-1, 1):
        grp = _wing_grp(side)
        for big, (lift, back) in ((1, (0.62, -0.02)), (0, (0.18, 0.02))):
            a = math.radians((30 if big else -20) + 26 * flap * (1 if big else 0.7))
            span = 0.44 if big else 0.31
            tip = v_add(root, m_apply(R, (side * math.cos(a) * span * S, math.sin(a) * span * S, (-0.10 - back) * S)))
            mid = v_add(root, m_apply(R, (side * math.cos(a - 0.35) * span * 0.7 * S, math.sin(a - 0.35) * span * 0.7 * S - 0.06 * S, (-0.14 - back) * S)))
            lead = v_add(root, m_apply(R, (side * math.cos(a + 0.25) * span * 0.6 * S, math.sin(a + 0.25) * span * 0.6 * S + 0.02 * S, (-0.06 - back) * S)))
            m.tri(root, lead, tip, wing, grp)
            m.tri(root, tip, mid, wing, grp)
            m.line(root, tip, wing.ramp[2], bias=0.03 * S)
            m.line(v_lerp(root, lead, 0.5), v_lerp(tip, mid, 0.5), wing.ramp[2], bias=0.03 * S)
    # hạt phấn lơ lửng quanh người
    for k in range(3):
        a = ph + k * 2.1
        m.px(P(math.cos(a) * 0.24, 0.30 + 0.12 * math.sin(a * 1.3 + k), math.sin(a) * 0.20), mt["pollen"].ramp[0], bias=0.2 * S, size=max(1, int(S / 45)))
    rb._fx_simple(m, pose, S, P(0, 0.34, 0), hc, mt)
    return m


# ------------------------------------------------------------------ linh miêu băng


def build_lynx(spec, pose):
    """Khung bốn chân có sẵn + tai có chỏm lông đen, bàn chân to, đốm sẫm, đuôi cụt chóp đen, gai băng trên vai."""
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    base = {k: v for k, v in spec.items() if k not in ("rig_fn", "m8_frames")}
    base.update(snout=0, ears="none")                          # mặt mèo và tai tự vẽ bên dưới
    m = rb.build_quadruped(base, pose)
    # dựng lại khung thân và đầu giống hệt build_quadruped để gắn chi tiết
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

    dark = mt.get("dark", mt["body"])
    head_m, cream = mt.get("head", mt["body"]), mt.get("belly", mt["body"])
    # mặt mèo: mõm ngắn trắng hai bên má, mũi sẫm, hàm mở khi cắn
    for side in (-1, 1):
        m.ball(Hd(side * 0.26, -0.40, 0.72), hr * 0.36, cream, G_HEAD)
    m.px(Hd(0, -0.16, 1.02), dark.ramp[3], bias=hr * 0.8, size=max(1, int(hr / 6)))
    jaw = g("jaw", 0.0)
    if jaw:
        ja = math.radians(jaw)
        m.cap(Hd(0, -0.62, 0.45), Hd(0, -0.62 - math.sin(ja) * 0.8, 0.45 + math.cos(ja) * 0.6), hr * 0.30, hr * 0.22, mt.get("mouth", dark), G_HEAD)
        for side in (-1, 1):
            m.line(Hd(side * 0.18, -0.55, 0.85), Hd(side * 0.18, -0.85, 0.80), (240, 240, 232), bias=hr)
    # tai tam giác ngắn, lòng tai sáng, chỏm lông đen dựng trên chóp
    for side in (-1, 1):
        m.cap(Hd(side * 0.52, 0.66, -0.12), Hd(side * 0.66, 1.30, -0.26), hr * 0.30, hr * 0.06, mt.get("ear", head_m), G_HEAD)
        m.cap(Hd(side * 0.52, 0.70, -0.02), Hd(side * 0.62, 1.12, -0.12), hr * 0.15, hr * 0.04, cream, G_HEAD)
        m.cap(Hd(side * 0.66, 1.28, -0.27), Hd(side * 0.70, 1.75, -0.34), hr * 0.07, hr * 0.02, dark, G_HEAD)
    ruff = mt.get("mane", mt["body"])
    for side in (-1, 1):                                       # râu má xoè rộng xuống cằm
        m.cap(Hd(side * 0.62, -0.38, 0.30), Hd(side * 1.15, -1.00, 0.0), hr * 0.34, hr * 0.06, ruff, G_HEAD)
        m.cap(Hd(side * 0.40, -0.70, 0.40), Hd(side * 0.62, -1.20, 0.25), hr * 0.24, hr * 0.05, ruff, G_HEAD)
        m.line(Hd(side * 0.20, 0.55, 0.85), Hd(side * 0.30, 0.20, 0.95), dark.ramp[2], bias=hr * 0.5)      # vằn trán
    for x, y, z in ((0.12, 0.02, 0.32), (0.13, -0.02, 0.18), (0.11, 0.06, 0.06), (0.12, -0.04, 0.42), (0.10, 0.08, 0.24)):
        for side in (-1, 1):                                   # đốm sẫm hai bên sườn
            m.px(B(side * x * S, y * S, z * bl / 0.55 * 0.9), dark.ramp[2], bias=0.07 * S, size=max(1, int(S / 40)))
    # chóp đuôi cụt màu đen
    tb = B(0.0, 0.05 * S, -0.10 * S)
    ta = math.radians(spec.get("tail_angle", 20) + g("tail_p", 0.0))
    tl = spec.get("tail_len", 0.40) * S
    wag = g("tail_wag", 0.0)
    t = 0.5
    tip = v_add(tb, m_apply(Rb, (math.sin(wag + t * 1.5) * 0.12 * S * t, math.sin(ta) * tl * t, -math.cos(ta) * tl * t)))
    m.ball(tip, 0.04 * S, dark, G_TAIL)
    # bàn chân to: lặp đúng phép tính chân trong build_quadruped
    bw = spec.get("width", 0.09) * S
    for name, side, base_p, front in (("fl", -1, Cc, True), ("fr", 1, Cc, True), ("bl", -1, Hc, False), ("br", 1, Hc, False)):
        sw = g(name, 0.0)
        bend = g(name + "_k", 0.0)
        top = v_add(base_p, m_apply(Rb, (side * bw, -0.06 * S, 0.0)))
        tilt = g("body_p", 0.0) if front else 0.0
        if front:
            d1 = (side * 0.06, -math.cos(math.radians(sw + tilt)), math.sin(math.radians(sw + tilt)))
            k = v_add(top, v_mul(d1, lu))
            a2 = sw + tilt - bend
            d2 = (side * 0.02, -math.cos(math.radians(a2)), math.sin(math.radians(a2)))
            a = v_add(k, v_mul(d2, ll))
        else:
            a1 = sw + 22
            d1 = (side * 0.06, -math.cos(math.radians(a1)), math.sin(math.radians(a1)))
            k = v_add(top, v_mul(d1, lu * 0.95))
            a2 = sw - 32 - bend
            d2 = (side * 0.02, -math.cos(math.radians(a2)), math.sin(math.radians(a2)))
            a = v_add(k, v_mul(d2, ll * 1.02))
        m.ball(v_add(a, (0.0, 0.004 * S, 0.035 * S)), 0.052 * S, mt.get("legs", mt["body"]), _side_grp(side))
    return m


# ------------------------------------------------------------------ người đá băng (thêm chi tiết vào khung người golem)


def golem_deco(m, spec, pose, Hd, hr, T, H, hands, tip, Rt, **_):
    mt = spec["mats"]
    ice, glow = mt["ice"], mt["glow"]
    ph = pose.get("phase", 0.0)
    # khối sông băng trên lưng: chùm tinh thể chĩa lên và ra sau
    for x, y, z, tx, ty, tz, r in ((0.0, 0.80, -0.09, 0.0, 1.13, -0.20, 0.075), (-0.09, 0.79, -0.08, -0.17, 1.04, -0.16, 0.06),
                                   (0.09, 0.79, -0.08, 0.18, 1.02, -0.17, 0.06), (-0.04, 0.70, -0.11, -0.10, 0.92, -0.26, 0.05),
                                   (0.05, 0.71, -0.11, 0.12, 0.90, -0.25, 0.045)):
        m.cap(T(x * H, y * H, z * H), T(tx * H, ty * H, tz * H), r * H, 0.008 * H, ice, G_CAPE)
    # gai băng trên hai vai
    for side in (-1, 1):
        sh = hands[side][0]
        m.cap(sh, v_add(sh, m_apply(Rt, (side * 0.05 * H, 0.12 * H, -0.02 * H))), 0.035 * H, 0.006 * H, ice, G_CAPE)
    # nắm đấm là tảng băng to có gai
    for side in (-1, 1):
        S_, E, Hn, d2 = hands[side]
        fist = v_add(Hn, v_mul(d2, 0.025 * H))
        m.ball(fist, 0.068 * H, ice, G_ARM_R if side > 0 else G_ARM_L)
        for k in range(3):
            a = (k - 1) * 0.9
            out = v_norm(v_add(d2, m_apply(Rt, (side * math.cos(a) * 0.7, math.sin(a) * 0.7, 0.0))))
            m.cap(v_add(fist, v_mul(out, 0.05 * H)), v_add(fist, v_mul(out, 0.10 * H)), 0.022 * H, 0.004 * H, ice, G_ARM_R if side > 0 else G_ARM_L)
    # tim băng phát sáng giữa ngực
    m.ball(T(0, 0.72 * H, 0.085 * H), (0.032 + 0.004 * math.sin(ph)) * H, glow, H_BODY)
    m.cap(T(-0.035 * H, 0.66 * H, 0.08 * H), T(0.03 * H, 0.78 * H, 0.08 * H), 0.008 * H, 0.008 * H, glow, H_BODY)


# ------------------------------------------------------------------ bọ cạp cát


def build_scorpion(spec, pose):
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    shell, band = mt["body"], mt.get("body2", mt["body"])
    leg_m, claw_m = mt.get("legs", band), mt.get("claw", shell)
    m = Model()
    ph, walk = g("phase", 0.0), g("walk", 0.0)
    h = 0.15 * S + g("bob", 0.0) * S
    z0 = g("root_z", 0.0) * S
    Rb = rot_x(-g("body_p", 0.0))

    def B(x, y, z):
        return v_add((0.0, h, z0), m_apply(Rb, (x * S, y * S, z * S)))

    # thân dẹt có vằn sẫm
    for k, (z, r) in enumerate(((0.15, 0.12), (0.05, 0.13), (-0.05, 0.125), (-0.14, 0.112), (-0.22, 0.095), (-0.29, 0.078))):
        m.ell(B(0, 0.02 - 0.005 * k, z), r * S, r * 0.70 * S, shell if k % 2 == 0 else band, G_BODY)
    # tám chân mảnh
    for i, zz in enumerate((0.08, 0.0, -0.08, -0.16)):
        for side in (-1, 1):
            off = i * 1.6 + (0.0 if side > 0 else math.pi)
            gait = math.sin(ph + off) * walk
            up = max(0.0, math.cos(ph + off)) * walk
            fan = (0.10, 0.03, -0.05, -0.12)[i]                 # chân trước chĩa tới, chân sau chĩa lùi
            base = B(side * 0.09, -0.01, zz)
            knee = v_add(base, (side * 0.14 * S, (0.10 + 0.03 * up) * S, (gait * 0.05 + fan * 0.6) * S))
            foot = (base[0] + side * 0.25 * S, 0.04 * S * up, base[2] + (gait * 0.09 + fan * 1.6) * S)
            m.cap(base, knee, 0.026 * S, 0.020 * S, leg_m, _side_grp(side))
            m.cap(knee, foot, 0.020 * S, 0.008 * S, leg_m, _side_grp(side))
    # đầu, mắt
    hc = B(0, 0.04, 0.19)
    m.ball(hc, 0.07 * S, shell, G_HEAD)
    eye = spec.get("eye_rgb", (40, 24, 20))
    for side in (-1, 1):
        m.px(v_add(hc, (side * 0.022 * S, 0.05 * S, 0.03 * S)), eye, bias=0.05 * S, size=max(1, int(S / 50)))
    # hai càng to
    pinch, reach = g("pinch", 0.0), g("reach", 0.0)
    for side in (-1, 1):
        sh = B(side * 0.10, 0.03, 0.20)
        el = v_add(sh, (side * 0.16 * S, (0.06 + 0.06 * reach) * S, (0.07 + 0.12 * reach) * S))
        hand = v_add(el, (-side * 0.04 * S, (0.04 + 0.03 * reach) * S, (0.14 + 0.12 * reach) * S))
        m.cap(sh, el, 0.036 * S, 0.034 * S, leg_m, G_EXTRA)
        m.cap(el, hand, 0.038 * S, 0.068 * S, claw_m, G_EXTRA)
        m.ell(hand, 0.098 * S, 0.074 * S, claw_m, G_EXTRA)
        op = 0.03 + 0.07 * pinch
        f0 = v_add(hand, (-side * 0.01 * S, 0.02 * S, 0.06 * S))
        m.chain([f0, v_add(f0, (-side * 0.01 * S, (0.025 + op) * S, 0.08 * S)), v_add(f0, (-side * 0.04 * S, (0.01 + op * 0.6) * S, 0.15 * S))], 0.040 * S, 0.007 * S, claw_m, G_EXTRA)
        m.chain([f0, v_add(f0, (-side * 0.01 * S, -(0.01 + op * 0.5) * S, 0.08 * S)), v_add(f0, (-side * 0.03 * S, -op * 0.3 * S, 0.13 * S))], 0.032 * S, 0.006 * S, claw_m, G_EXTRA)
    # đuôi cong qua lưng, đốt to nhỏ dần, kim cong chúc xuống phía trước
    # sting > 0: đuôi vươn dài, quất qua đầu ra trước; sting < 0: đuôi duỗi ngửa ra sau lấy đà
    sting = g("sting", 0.0)
    s = max(0.0, sting)
    th = math.radians(118 - 20 * s + 6 * math.sin(ph))
    p = B(0, 0.05, -0.31)
    pts = [p]
    for k, L in enumerate((0.10, 0.10, 0.095, 0.09, 0.08, 0.07)):
        L *= 1 + 0.22 * s
        p = v_add(p, m_apply(Rb, (math.sin(ph * 0.5 + k) * 0.008 * S, math.sin(th) * L * S, math.cos(th) * L * S)))
        pts.append(p)
        th -= math.radians(33 + 13 * min(0.0, sting) - 10 * s)
    for k in range(len(pts) - 1):
        m.cap(pts[k], pts[k + 1], (0.058 - k * 0.004) * S, (0.054 - k * 0.004) * S, shell if k % 2 == 0 else band, G_TAIL)
    st = pts[-1]
    m.ball(st, 0.052 * S, mt["sting"], G_TAIL)
    d = m_apply(Rb, (0.0, math.sin(th - 0.3), math.cos(th - 0.3)))
    m.cap(st, v_add(st, v_mul(d, 0.11 * S)), 0.024 * S, 0.003 * S, mt.get("barb", band), G_TAIL)
    rb._fx_simple(m, pose, S, B(0, 0, 0), hc, mt)
    return m


# ------------------------------------------------------------------ thần đèn cát


def build_djinn(spec, pose):
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    skin, smoke, sash, gold = mt["skin"], mt["smoke"], mt["sash"], mt["metal"]
    m = Model()
    ph = g("phase", 0.0)
    _float(pose, 0.03)
    z0 = g("root_z", 0.0) * S
    lean = g("lean", 0.0)
    W = (0.0, 0.40 * S, z0)                                     # thắt lưng: nơi thân người nối vào lốc khói
    R = m_mul(rot_x(lean * 0.7), rot_z(3 * math.sin(ph)))

    def U(x, y, z):  # thân trên, gốc ở thắt lưng
        return v_add(W, m_apply(R, (x * S, (y - 0.40) * S, z * S)))

    # lốc cát xoáy: lõi khói nhạt thu nhỏ dần xuống đất, quấn quanh là dải cát sẫm xoắn ốc
    swirl = 1.0 + 0.5 * g("pulse", 0.0)
    core = []
    for j in range(8):
        t = j / 7
        core.append(v_add(W, (math.sin(ph + t * 3.0) * 0.035 * t * S, -0.38 * t * S, (-0.06 * t * t - 0.08 * lean / 30 * t) * S)))
    m.chain(core, 0.105 * S, 0.014 * S, smoke, G_TAIL)
    dust = mt.get("dust", smoke)
    for j in range(22):
        t = j / 21
        a = ph * 2.0 + t * 9.0 * swirl
        c0 = v_lerp(core[min(6, int(t * 7))], core[min(7, int(t * 7) + 1)], t * 7 - int(t * 7))
        rr = (0.115 + (0.02 - 0.115) * t) * S
        m.ball(v_add(c0, (math.cos(a) * rr, 0.0, math.sin(a) * rr)), (0.026 - 0.014 * t) * S, dust, G_TAIL)
    # thân vạm vỡ: bụng thon, ngực nở, đai lưng lam ngọc có khoá vàng
    m.cap(U(0, 0.40, 0), U(0, 0.50, 0.01), 0.085 * S, 0.105 * S, skin, G_BODY)
    m.cap(U(0, 0.50, 0.01), U(0, 0.60, 0.0), 0.105 * S, 0.12 * S, skin, G_BODY)
    for side in (-1, 1):
        m.ball(U(side * 0.05, 0.57, 0.05), 0.07 * S, skin, G_BODY)                               # hai bên ngực
    m.cap(U(0, 0.40, 0), U(0, 0.35, -0.01), 0.10 * S, 0.07 * S, smoke, G_BODY)
    m.cap(U(-0.095, 0.425, 0), U(0.095, 0.425, 0), 0.04 * S, 0.04 * S, sash, G_BODY)
    m.cap(U(0, 0.425, -0.09), U(0, 0.425, 0.09), 0.04 * S, 0.04 * S, sash, G_BODY)
    m.ball(U(0, 0.43, 0.10), 0.03 * S, gold, G_BODY)
    # đầu: khăn xếp lam ngọc có ngọc vàng và chùm lông lửa nhỏ, tai nhọn, râu cằm nhọn, khuyên vàng
    hc = U(0, 0.71, 0.03)
    Rh = m_mul(R, rot_x(-g("head_p", 0.0)))

    def Hd(x, y, z):
        return v_add(hc, m_apply(Rh, (x * S, y * S, z * S)))

    m.cap(U(0, 0.58, 0), hc, 0.05 * S, 0.04 * S, skin, G_BODY)
    m.ball(hc, 0.080 * S, skin, G_HEAD)
    m.ell(Hd(0, 0.065, -0.012), 0.105 * S, 0.070 * S, sash, G_HEAD)                           # khăn xếp tròn
    m.ell(Hd(0, 0.105, -0.02), 0.085 * S, 0.055 * S, sash, G_HEAD)
    m.ball(Hd(0, 0.075, 0.086), 0.026 * S, gold, G_HEAD)                                     # ngọc giữa khăn
    m.px(Hd(0, 0.07, 0.10), mt["flame"].ramp[0], bias=0.05 * S, size=max(1, int(S / 50)))
    for side in (-1, 1):
        m.cap(Hd(side * 0.07, 0.0, -0.01), Hd(side * 0.125, 0.04, -0.04), 0.02 * S, 0.004 * S, skin, G_HEAD)
        m.px(Hd(side * 0.072, -0.035, 0.0), gold.ramp[0], bias=0.05 * S, size=max(1, int(S / 45)))
    m.chain([Hd(0, -0.055, 0.06), Hd(0, -0.11, 0.08), Hd(0, -0.17, 0.05)], 0.030 * S, 0.006 * S, mt.get("beard", sash), G_HEAD)
    eye = spec.get("eye_rgb", (255, 250, 210))
    for side in (-1, 1):
        m.px(Hd(side * 0.03, 0.012, 0.075), eye, bias=0.05 * S, size=max(1, int(S / 40)))
    if g("jaw", 0):
        m.px(Hd(0, -0.03, 0.07), (90, 40, 30), bias=0.05 * S, size=max(1, int(S / 50)))
    # vai, tay: chống nạnh (khuỷu xoè ra hai bên), chìa ra khi đánh, giơ cao khi niệm chú
    reach, raise_ = _cl(g("reach", 0.0), 0, 1.6), _cl(g("raise", g("up", 0.0)))     # "up" = "raise" (raise là từ khoá Python)
    for side in (-1, 1):
        grp = _side_grp(side)
        sh = U(side * 0.145, 0.61, 0.0)
        m.ball(sh, 0.066 * S, skin, grp)
        hip = U(side * 0.10, 0.44, 0.03)
        fwd = U(side * 0.10, 0.60, 0.30)
        up = U(side * 0.22, 0.92, 0.04)
        hand = v_lerp(hip, fwd, _cl(reach))
        hand = v_lerp(hand, up, raise_)
        k = 1 - max(_cl(reach), raise_)
        el = v_add(v_lerp(sh, hand, 0.5), m_apply(R, (side * (0.04 + 0.12 * k) * S, (-0.02 + 0.02 * k) * S, -0.03 * k * S)))
        m.cap(sh, el, 0.050 * S, 0.040 * S, skin, grp)
        m.cap(el, hand, 0.040 * S, 0.030 * S, skin, grp)
        m.cap(v_lerp(el, hand, 0.45), v_lerp(el, hand, 0.85), 0.043 * S, 0.040 * S, gold, grp)     # vòng tay vàng
        m.ball(hand, 0.034 * S, skin, grp)
    rb._fx_simple(m, pose, S, U(0, 0.50, 0), hc, mt)
    return m


# ------------------------------------------------------------------ lươn điện biển sâu


def eel_spine(spec, pose, n=25):
    g = pose.get
    S = spec["S"]
    ph = g("phase", 0.0)
    rise = max(-0.9, g("rise", 0.0))
    strike = g("strike", 0.0)
    coil = _cl(g("coil", 0.0))
    yh = max(0.04, 0.40 + 0.20 * rise)
    amp = g("wave", 0.07)
    pts = []
    for i in range(n):
        u = i / (n - 1)
        # cổ dựng lên rồi thân uốn chữ S trên mặt đất, sóng chạy từ đầu về đuôi
        z = (0.18 - 0.78 * u) * (1 - 0.35 * coil) + 0.32 * strike * (1 - u) ** 2.5
        y = yh * max(0.0, 1 - u / 0.40) ** 1.5 + 0.04 + 0.02 * u * u - 0.05 * strike * (1 - u) ** 3
        side = (0.13 + 0.06 * coil) * math.sin(u * 2.3 * math.pi + 0.4) * min(1.0, u * 2.2)
        x = side + amp * math.sin(ph - u * 6.0) * (0.2 + 0.8 * u)
        pts.append((x * S, max(0.03 * S, y * S), z * S + g("root_z", 0.0) * S))
    return pts


def build_eel(spec, pose):
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    hide, fin, spark = mt["hide"], mt["fin"], mt["spark"]
    m = Model()
    pts = eel_spine(spec, pose)
    n = len(pts)
    th = spec.get("thick", 0.07)
    rad = [th * S * (1.0 - 0.62 * (i / (n - 1)) ** 1.4) for i in range(n)]
    for i in range(n - 1):                                     # thân trơn, thon dần về đuôi
        m.cap(pts[i], pts[i + 1], rad[i], rad[i + 1], hide, G_BODY)
    # vây lưng sáng chạy dọc thân tới đuôi, vây bụng ở nửa sau
    ph = g("phase", 0.0)
    for i in range(2, n - 1):
        a, b = pts[i], pts[i + 1]
        ha = (0.055 + 0.015 * math.sin(i * 0.6 + ph * 2)) * S
        hb = (0.055 + 0.015 * math.sin((i + 1) * 0.6 + ph * 2)) * S
        a0, b0 = v_add(a, (0, rad[i] * 0.75, 0)), v_add(b, (0, rad[i + 1] * 0.75, 0))
        m.quad(a0, v_add(a0, (0, ha, -0.01 * S)), v_add(b0, (0, hb, -0.01 * S)), b0, fin, G_EXTRA)
        if i >= n // 2:
            a1, b1 = v_add(a, (0, -rad[i] * 0.6, 0)), v_add(b, (0, -rad[i + 1] * 0.6, 0))
            m.quad(a1, v_add(a1, (0, -ha * 0.5, 0)), v_add(b1, (0, -hb * 0.5, 0)), b1, fin, G_EXTRA)
    # đuôi dẹt hình mái chèo
    t0, t1 = pts[-2], pts[-1]
    d = v_norm(v_sub(t1, t0))
    tail_tip = v_add(t1, v_mul(d, 0.10 * S))
    m.quad(v_add(t1, (0, 0.07 * S, 0)), v_add(tail_tip, (0, 0.05 * S, 0)), v_add(tail_tip, (0, -0.04 * S, 0)), v_add(t1, (0, -0.04 * S, 0)), fin, G_TAIL)
    # hai hàng đốm phát điện dọc sườn
    for i in range(2, n - 2, 2):
        for side in (-1, 1):
            p = v_lerp(pts[i], pts[i + 1], 0.5)
            r = (rad[i] + rad[i + 1]) / 2
            m.px(v_add(p, (side * r * 0.92, r * 0.10, 0)), spark.ramp[0], bias=r * 0.8, size=max(1, int(S / 65)))
    # đầu: dẹt và dài, hàm dưới mở được (khép thì cùng màu da), mắt vàng, mang, vây ngực nhỏ
    head = pts[0]
    hr = 0.072 * S
    d0 = v_norm(v_sub(pts[0], pts[4]))
    yaw = math.degrees(math.atan2(d0[0], d0[2]))
    pitch = math.degrees(math.asin(max(-1.0, min(1.0, d0[1]))))
    Rh = m_mul(rot_y(yaw), rot_x(-(pitch * 0.5 + g("head_p", 10.0) * 0.4 - 6)))

    def Hd(x, y, z):
        return v_add(head, m_apply(Rh, (x * hr, y * hr, z * hr)))

    m.ball(head, hr * 1.05, hide, G_HEAD)
    m.cap(Hd(0, 0.1, 0.3), Hd(0, 0.0, 1.9), hr * 0.85, hr * 0.50, hide, G_HEAD)
    jaw = math.radians(g("jaw", 0.0))
    jt = Hd(0, -0.45 - math.sin(jaw) * 1.4, 0.3 + math.cos(jaw) * 1.45)
    if jaw > 0.2:
        m.cap(Hd(0, -0.25, 0.5), Hd(0, -0.35, 1.6), hr * 0.45, hr * 0.30, mt["mouth"], G_HEAD)
        for k in range(3):
            m.px(Hd(0.25, -0.3 - 0.15 * k * math.sin(jaw), 0.9 + 0.3 * k), (240, 244, 236), bias=hr, size=1)
    m.cap(Hd(0, -0.45, 0.3), jt, hr * 0.52, hr * 0.34, mt["under"], G_HEAD)
    for side in (-1, 1):
        m.px(Hd(side * 0.60, 0.42, 0.85), spec.get("eye_rgb", (255, 236, 110)), bias=hr * 0.7, size=max(1, int(hr / 5)))
        m.line(Hd(side * 0.85, 0.2, -0.3), Hd(side * 0.85, -0.4, -0.25), hide.ramp[3], bias=hr * 0.6)       # khe mang
        p0 = Hd(side * 0.8, -0.35, -0.6)
        m.tri(p0, v_add(p0, (side * 0.09 * S, 0.04 * S, -0.06 * S)), v_add(p0, (side * 0.07 * S, -0.04 * S, -0.09 * S)), fin, G_EXTRA)
    rb._fx_simple(m, pose, S, pts[3], head, mt)
    return m


# ------------------------------------------------------------------ cá nóc gai


def build_puffer(spec, pose):
    g = pose.get
    S = spec["S"]
    mt = spec["mats"]
    body, belly, spike, fin = mt["body"], mt["belly"], mt["spike"], mt["fin"]
    m = Model()
    ph = g("phase", 0.0)
    sq = g("squash", 0.0)
    puff = _cl(g("puff", 0.55 - 0.5 * max(0.0, sq - 0.6)))
    _float(pose, 0.07 if sq < 1.0 else max(0.0, 0.07 - 0.1 * (sq - 1.0)))
    r = (0.19 + 0.10 * puff) * S
    rx, ry = r * (1 + 0.28 * sq), r * (1 - 0.32 * sq)
    c = (0.0, ry, g("root_z", 0.0) * S)
    # hai lớp: lưng đốm và bụng trắng phía trước dưới
    m.ell(c, rx, ry, body, G_BODY)
    m.ell(v_add(c, (0.0, -0.30 * ry, 0.38 * rx)), rx * 0.72, ry * 0.58, belly, G_BODY)
    # gai toả đều trên mặt cầu (xoắn ốc Fibonacci), phồng to thì gai dài ra
    n = 22
    ln = (0.025 + 0.11 * puff) * S
    for k in range(n):
        yy = 1 - 2 * (k + 0.5) / n
        rr = math.sqrt(max(0.0, 1 - yy * yy))
        a = k * 2.39996 + 0.3
        d = (math.cos(a) * rr, yy, math.sin(a) * rr)
        if d[1] < -0.75:
            continue
        base = v_add(c, (d[0] * rx * 0.92, d[1] * ry * 0.92, d[2] * rx * 0.92))
        tip = v_add(c, (d[0] * (rx + ln), d[1] * (ry + ln), d[2] * (rx + ln)))
        m.cap(base, tip, (0.020 + 0.008 * puff) * S, 0.003 * S, spike, G_EXTRA)
    # đốm sẫm trên lưng, ba đốm sáng (ngòi nổ)
    for k in range(6):
        a = k * 1.9 + 0.4
        m.px(v_add(c, (math.cos(a) * rx * 0.55, ry * 0.72, math.sin(a) * rx * 0.5 - 0.1 * rx)), body.ramp[3], bias=0.3 * r, size=max(1, int(S / 40)))
    for k in range(3):
        a = k * 2.094 + ph * 0.3
        m.ball(v_add(c, (math.cos(a) * rx * 0.62, ry * 0.68, math.sin(a) * rx * 0.62 - 0.05 * rx)), 0.022 * S, mt["glow"], G_EXTRA)
    # mắt to lồi hai bên, miệng tròn
    for side in (-1, 1):
        e = v_add(c, (side * rx * 0.52, ry * 0.30, rx * 0.80))
        m.ball(e, 0.058 * S, mt["eye"], G_HEAD)
        m.px(v_add(e, (side * 0.006 * S, -0.004 * S, 0.05 * S)), spec.get("eye_rgb", (20, 24, 40)), bias=0.06 * S, size=max(1, int(S / 30)))
    mouth = 1 + int(g("jaw", 0) or 0)
    m.px(v_add(c, (0.0, -0.06 * ry, rx * 0.99)), (70, 30, 40), bias=0.2 * r, size=max(1, int(S / 36)) * mouth)
    # vây ngực vỗ, vây lưng, đuôi quạt
    fl = math.sin(ph * 2)
    for side in (-1, 1):
        root = v_add(c, (side * rx * 0.92, -0.05 * ry, 0.05 * rx))
        m.tri(root, v_add(root, (side * 0.11 * S, (0.05 + 0.05 * fl) * S, -0.04 * S)), v_add(root, (side * 0.08 * S, (-0.06 + 0.03 * fl) * S, -0.08 * S)), fin, _side_grp(side))
    tb = v_add(c, (0.0, 0.0, -rx * 0.95))
    wag = 0.05 * math.sin(ph) * S
    m.cap(tb, v_add(tb, (wag * 0.5, 0.0, -0.06 * S)), 0.05 * S, 0.03 * S, body, G_TAIL)
    tt = v_add(tb, (wag, 0.0, -0.08 * S))
    m.tri(tt, v_add(tt, (wag * 0.6, 0.09 * S, -0.08 * S)), v_add(tt, (wag * 0.6, -0.07 * S, -0.08 * S)), fin, G_TAIL)
    top = v_add(c, (0.0, ry * 0.9, -rx * 0.3))
    m.tri(top, v_add(top, (0.0, 0.07 * S, -0.05 * S)), v_add(top, (0.0, 0.0, -0.12 * S)), fin, G_TAIL)
    rb._fx_simple(m, pose, S, c, v_add(c, (0, 0.1 * S, 0)), mt)
    return m
