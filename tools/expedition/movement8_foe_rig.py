"""Dựng lại 8 hướng cho 17 quái thường từ khung xương 3D (build_units.py), với dáng đi có hồn hơn bản movement8_rig.py:

    slime (blob)        nảy theo nhịp: bẹp khi chạm đất, vươn cao khi bật lên, bay lên khỏi đất giữa vòng;
    lơ lửng (floater)   nhấp nhô lên xuống, nghiêng người tới trước, đuôi áo / xúc tu lượn theo;
    bay (flyer)         đập cánh mạnh, thân nhô lên lúc cánh đập xuống;
    rắn (serpent)       cổ uốn sóng chạy từ đầu xuống khúc cuộn, khúc cuộn trườn theo;
    bốn chân, nhiều chân  sải chân rộng hơn, thân nhún, đuôi quẫy;
    hai chân            bước dài hơn, tay vung rõ, thân nhún theo bước.

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py verdant_slime
"""

from __future__ import annotations

import math

import numpy as np
from PIL import Image

import anims
import build_units as bu
import rig_beasts as rb
from movement8_rig import CELL, FOOT, HOVER, SHRINK, YAWS, mark_round
from pixel_rig import Model, m_apply, rot_x, v_add

TAU = 2 * math.pi


# ------------------------------------------------------------------ rắn: cổ uốn sóng thật


def serpent_wave(spec, pose):
    """Như rig_beasts.build_serpent nhưng cổ lượn sóng rõ (sóng chạy từ đầu xuống) và khúc cuộn trườn theo nhịp."""
    model = rb.build_serpent(spec, {**pose, "phase": 0.0})
    S = spec["S"]
    ph = pose.get("phase", 0.0)
    A = pose.get("wave", 0.09) * S
    top = 0.62 * spec.get("rise", 0.9) * S + 0.07 * S

    def bend(p):
        x, y, z = p
        u = max(0.0, min(1.0, (y - 0.06 * S) / max(1e-6, top)))    # 0 ở đất, 1 ở đầu
        k = u**1.2
        x2 = x + A * k * math.sin(ph - u * 4.2)
        z2 = z + 0.35 * A * k * math.cos(ph - u * 4.2)
        if u < 0.15:                                              # khúc cuộn trên đất trườn nhẹ
            x2 += 0.03 * S * math.sin(ph + z / max(1e-6, 0.2 * S))
        return (x2, y, z2)

    return model.transformed(bend)


# ------------------------------------------------------------------ nhịp từng dạng


def blob_frames():
    """(tư thế, nhô lên bao nhiêu px). Khung 0: vừa đáp, bẹp; 1: lấy đà; 2: bật lên, vươn cao; 3: đỉnh; 4: rơi; 5: sắp chạm."""
    squash = (0.62, 0.3, -0.5, -0.12, -0.32, 0.22)
    hop = (0, 0, 4, 7, 5, 1)
    return [(dict(squash=s, phase=TAU * i / 6), h) for i, (s, h) in enumerate(zip(squash, hop))]


def floater_frames(kind):
    out = []
    for i in range(6):
        p = TAU * i / 6
        if kind == "jelly":                                       # co bóp rồi đẩy mình lên
            pose = dict(phase=p * 1.0, pulse=0.9 * math.cos(p), lift=0.07 * math.sin(p - 0.9), lean=0.0)
        else:                                                     # `lift` (không phải `bob`): place() đặt lại chân chạm đất
            pose = dict(phase=p * 1.0, lift=0.075 * math.sin(p), lean=16.0 + 6 * math.sin(p + 1.0), pulse=math.sin(p))
        out.append((pose, 0))
    return out


def flyer_frames():
    out = []
    for i in range(6):
        p = TAU * i / 6
        flap = math.cos(p) * 1.05                                 # khung 0 cánh giơ cao nhất
        out.append((dict(flap=flap, lift=0.06 * math.sin(p + 0.9), phase=p, step=math.sin(p), body_p=6 + 6 * math.sin(p)), 0))
    return out


def serpent_frames():
    return [(dict(phase=TAU * i / 6, rise=0.06 * math.sin(TAU * i / 6 * 2 + 0.6), head_p=10 + 8 * math.sin(TAU * i / 6), wave=0.10), 0) for i in range(6)]


def quad_frames():
    out = []
    for i in range(6):
        p = anims.quad_walk(i, amp=38)
        s = math.sin(TAU * i / 6)
        p.update(tail_wag=1.4 * s, head_p=5 * math.sin(TAU * i / 3), bob=0.03 * abs(math.cos(TAU * i / 6)))
        out.append((p, 0))
    return out


def arthropod_frames():
    return [(dict(phase=TAU * i / 6, walk=1.6, bob=0.025 * abs(math.sin(TAU * i / 6))), 0) for i in range(6)]


def humanoid_frames(style):
    out = []
    for i in range(6):
        p = anims.humanoid_walk(style, i)
        s = math.sin(TAU * i / 6)
        for k in ("lh_p", "rh_p"):                                # sải chân dài hơn
            p[k] = p.get(k, 0.0) * 1.3
        for k in ("lk", "rk"):
            p[k] = p.get(k, 0.0) * 1.15
        for k, v in (("rs_p", -1), ("ls_p", 1)):                  # tay vung ngược chân
            if k in p:
                p[k] = p[k] + v * 14 * s
        p["lean"] = p.get("lean", 6) + 2
        out.append((p, 0))
    return out


def frames_for(unit):
    rig, spec = unit["rig"], unit["spec"]
    if spec.get("m8_frames"):  # đợt 014: loài mới tự khai nhịp đi 8 hướng; loài cũ không có khoá này
        return spec["m8_frames"]()
    if rig == "blob":
        return blob_frames()
    if rig == "floater":
        return floater_frames(spec.get("kind", "wisp"))
    if rig == "flyer":
        return flyer_frames()
    if rig == "serpent":
        return serpent_frames()
    if rig == "quadruped":
        return quad_frames()
    if rig == "arthropod":
        return arthropod_frames()
    return humanoid_frames(unit.get("style"))


# ------------------------------------------------------------------ dựng sheet


def wriggle(model, S, ph, amp=0.06):
    """Thằn lằn: thân và đuôi uốn chữ S sang hai bên, sóng chạy từ đầu về đuôi."""
    def bend(p):
        x, y, z = p
        return (x + amp * S * math.sin(ph + z / (0.22 * S)) * min(1.0, 0.35 + abs(z) / (0.5 * S)), y, z)

    return model.transformed(bend)


def _model(unit, pose, mpose):
    from rig_humanoid import place

    spec = unit["spec"]
    if unit["rig"] == "serpent" and not spec.get("rig_fn"):  # đợt 014: loài tự dựng khung (rig_fn) thì đi thẳng qua model_for
        return place(serpent_wave(spec, pose), pose, spec["S"])
    if unit["rig"] == "quadruped" and spec.get("tail") == "lizard":
        m = rb.build_quadruped(spec, dict(pose))
        return place(wriggle(m, spec["S"], pose.get("phase", 0.0)), pose, spec["S"])
    return bu.model_for(unit, dict(pose), dict(mpose) if mpose is not None else None)


def _frame(unit, pose, mpose, cam, cell):
    from pixel_rig import render

    return render(_model(unit, pose, mpose), cam, cell, cell)


def _fit(unit, frames, cell, want_scale, base, pitch, idle_safe):
    """Như build_units.fit nhưng dựng hình bằng _model (rắn uốn sóng)."""
    old = bu._frame
    bu._frame = _frame
    try:
        return bu.fit(unit, frames, cell, want_scale, base, pitch, idle_safe=idle_safe)
    finally:
        bu._frame = old


def build_rig(uid: str):
    """-> (8 hàng × 6 ô, số pixel bị cắt)"""
    unit = bu.UNITS_BY_ID[uid]
    frames = frames_for(unit)
    if unit["rig"] == "humanoid":
        scale = bu.MOVE_HUMAN_H / 118.0 * (unit["spec"]["H"] / 118.0) ** 0.35
    else:
        scale = 0.31 if unit["rig"] == "rider" else 0.40
    allf = [(p, None, yaw) for yaw in YAWS for p, _ in frames]
    scale, cx, base = _fit(unit, allf, CELL, scale, bu.BASE[64], 30.0, idle_safe=0.86)
    scale *= SHRINK.get(uid, 1.0)
    big = CELL * 2
    sheet = Image.new("RGBA", (big * 6, big * 8), (0, 0, 0, 0))
    for r, yaw in enumerate(YAWS):
        for f, (pose, _) in enumerate(frames):
            cam = bu.Camera(cx + CELL / 2, base + CELL / 2, yaw, pitch=30.0, scale=scale)
            sheet.alpha_composite(_frame(unit, pose, None, cam, big), (f * big, r * big))
    px = np.array(bu.limit_palette(sheet, 15))
    px[px[..., 3] < 128] = 0
    px[px[..., 3] > 0, 3] = 255
    hops = [h for _, h in frames]
    rows, lost = [], 0
    for r in range(8):
        cells = [px[r * big : (r + 1) * big, f * big : (f + 1) * big] for f in range(6)]
        bots = [int(np.nonzero(c[..., 3].any(1))[0][-1]) for c in cells]
        low = max(bots)
        line = []
        for f, (c, b) in enumerate(zip(cells, bots)):
            shift = FOOT - 1 + CELL // 2 - (low if unit["rig"] in HOVER else b) - hops[f]
            c = np.roll(c, shift, axis=0)
            cut = c[CELL // 2 : CELL // 2 + CELL, CELL // 2 : CELL // 2 + CELL]
            lost += int((c[..., 3] > 0).sum() - (cut[..., 3] > 0).sum())
            mark = unit["spec"].get("mark_round")  # đợt 014: slime biến thể vẽ mắt và đốm lưng bằng màu riêng
            line.append(mark_round(cut, YAWS[r]) if uid == "verdant_slime" else (mark(cut, YAWS[r]) if mark else cut))
        rows.append(line)
    return rows, lost
