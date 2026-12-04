"""Nhịp đi 8 hướng riêng cho loài mới vùng 5–7 (đợt 014, agent B), dùng khi rig mặc định của movement8_foe_rig không hợp.

    magma_slug   sên không nảy như slime: thân co duỗi theo sóng bò, đầu vươn tới rồi kéo đuôi theo, vệt lửa bập bùng.
    bone_hound   chó gầy chạy nước kiệu: sải chân dài hơn thú thường, thân nhún, đầu gật, đuôi quẫy (nhìn từ sau vẫn thấy rõ bước).

Mỗi hàm không nhận gì, trả 6 cặp (tư thế, số px nhô lên) như movement8_foe_rig.frames_for. roster_species_b.py gắn hàm vào
spec bằng khoá `m8_frames`. Không chạy trực tiếp, ví dụ (từ gốc repo):
    python3 tools/expedition/build_movement8.py magma_slug
"""

from __future__ import annotations

import math

import anims

TAU = 2 * math.pi


def slug_frames():
    out = []
    for i in range(6):
        p = TAU * i / 6
        # thân co duỗi mạnh, lắc nghiêng hai bên, há miệng theo nhịp: nhìn thẳng từ trước/sau vẫn thấy rõ đang bò
        out.append((dict(squash=0.22 + 0.5 * math.sin(p), phase=p, root_z=0.04 * math.sin(p - 0.9), roll=13 * math.sin(p + 0.6),
                         jaw=1 if math.sin(p) > 0.3 else 0), 0))
    return out


def hound_frames():
    out = []
    for i in range(6):
        p = anims.quad_walk(i, amp=40, run=True)
        a = TAU * i / 6
        p.update(tail_wag=1.6 * math.sin(a), head_p=8 * math.sin(2 * a), bob=0.05 * abs(math.cos(a)), body_p=3 * math.sin(2 * a), jaw=12 * max(0.0, math.sin(2 * a)))
        out.append((p, 0))
    return out
