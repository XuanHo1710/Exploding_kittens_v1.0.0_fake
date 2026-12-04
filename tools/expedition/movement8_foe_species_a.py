"""Nhịp đi 8 hướng riêng cho loài mới vùng 1–4 (đợt 014, agent A). Roster gắn hàm vào spec bằng khoá `m8_frames`;
movement8_foe_rig.frames_for gọi hàm đó thay cho nhịp chung của kiểu thân. Mỗi hàm trả 6 cặp (tư thế, nhô lên bao nhiêu px).

    puffer_frames   cá nóc bơi: nhấp nhô lên xuống, phồng xẹp nhẹ, vây ngực vỗ, đuôi quạt (không nảy như slime)
    djinn_frames    thần đèn lướt: nhấp nhô, nghiêng tới vừa phải (nghiêng như hồn ma thì nhìn trước mặt như đang cúi), lốc cát xoáy
    eel_frames      lươn trườn: thân cuộn gọn hơn lúc đứng để nhìn trước mặt không bé tí, sóng chạy từ đầu về đuôi

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py puffer_mine
"""

from __future__ import annotations

import math

TAU = 2 * math.pi


def puffer_frames():
    hop = (0, 1, 3, 4, 3, 1)
    return [(dict(phase=TAU * i / 6, puff=0.5 + 0.12 * math.cos(TAU * i / 6), squash=0.10 * math.cos(TAU * i / 6)), hop[i]) for i in range(6)]


def djinn_frames():
    out = []
    for i in range(6):
        p = TAU * i / 6
        out.append((dict(phase=p, lift=0.06 * math.sin(p), lean=6.0 + 3 * math.sin(p + 1.0), pulse=math.sin(p)), 0))
    return out


def eel_frames():
    return [(dict(phase=TAU * i / 6, coil=0.6, rise=0.06 * math.sin(TAU * i / 6 * 2 + 0.6), head_p=10 + 8 * math.sin(TAU * i / 6), wave=0.10), 0)
            for i in range(6)]
