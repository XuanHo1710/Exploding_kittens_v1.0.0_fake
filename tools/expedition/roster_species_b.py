"""Loài quái mới đợt 014 ở vùng 5–7 (agent B). Thêm bằng `mon(...)` như MONSTERS trong roster.py.

roster.py nạp file này ở cuối, sau khi các hàm `mon`, `ani`, `M`, `golem_mats` đã có, nên import vòng ở đây vẫn chạy.
Mỗi loài có khung dựng riêng trong rig_species_b.py, gắn qua khoá `rig_fn`; nhịp đi 8 hướng riêng (nếu có) gắn qua
`m8_frames` (movement8_foe_species_b.py). Ví dụ (chạy từ gốc repo):
    flock server/tmp/.build-units.lock python3 tools/expedition/build_units.py --only magma_slug,ash_harpy
"""
from movement8_foe_species_b import hound_frames, slug_frames
from rig_species_b import build_ash_harpy, build_aurora_ray, build_bone_hound, build_crystal_mantis, build_magma_slug, build_shade_stalker
from roster import M, ani, golem_mats, mon  # noqa: F401


def _mats(element, tex=None, **colors):
    """M() nhận được cả tên có dấu `!` (vật liệu tự phát sáng); `tex` = {tên: kiểu vân} để đổi vân cho từng vật liệu."""
    out = M(element, **colors)
    for k, t in (tex or {}).items():
        out[k].tex = t
    return out


SPECIES_B = [
    # Sên Dung Nham: thân đỏ thẫm bò sát đất, vỏ đá đen nứt đỏ rực, hai râu mắt cháy vàng, vệt lửa sau đuôi.
    mon("magma_slug", "Sên Dung Nham", "Pyre", "05-cinder-caldera", "blob", None, S=135, rig_fn=build_magma_slug, m8_frames=slug_frames,
        mats=_mats("Pyre", body=(176, 62, 44), belly=(250, 140, 56), shell=(70, 58, 62), mouth=(60, 20, 24), flame=(240, 96, 36),
                   **{"crack!": (255, 164, 64), "eye!": (255, 234, 136)})),
    # Chim Tro: chim săn cánh xám tro, mào và mép cánh lấm than hồng, mỏ quặp, móng sẫm.
    mon("ash_harpy", "Chim Tro Than Hồng", "Pyre", "05-cinder-caldera", "flyer", None, S=128, kind="bird", wing_span=0.58,
        rig_fn=build_ash_harpy, eye_rgb=(255, 196, 80),
        mats=_mats("Pyre", body=(134, 126, 128), belly=(186, 176, 168), head=(104, 96, 100), wing=(124, 116, 120), wing2=(74, 68, 74),
                   beak=(228, 186, 104), feet=(66, 54, 50), **{"ember!": (255, 128, 48)})),
    # Sát Thủ Bóng: người gầy đen khom lưng, mặt nạ trắng hai khe mắt tím, áo choàng rách tua, hai dao cong.
    mon("shade_stalker", "Sát Thủ Bóng Đêm", "Astral", "06-nocturne-veil", "humanoid", "dual", H=128, build="lean", lean=10,
        weapon="khopesh", offhand="khopesh", weapon_scale=0.78, off_scale=0.78, no_face=True, no_strap=True, rig_fn=build_shade_stalker,
        mats=_mats("Astral", skin=(60, 44, 90), face=(224, 218, 236), top=(48, 34, 78), legs=(42, 30, 68), boots=(34, 24, 54), gloves=(78, 56, 112),
                   belt=(74, 52, 106), metal=(224, 214, 248), accent=(190, 130, 250), grip=(50, 36, 70), hood=(44, 30, 72), rag=(64, 40, 100),
                   mask=(236, 232, 244), smoke=(84, 64, 118), **{"eye!": (236, 168, 255)},
                   tex={"mask": "smooth", "rag": "cloth"})),
    # Chó Săn Xương: thân sẫm gầy trơ hàng sườn trắng, đầu sọ, hốc mắt cháy lửa tím, chân xương.
    mon("bone_hound", "Chó Săn Xương", "Astral", "06-nocturne-veil", "quadruped", "pounce", S=96, tail="thin", tail_len=0.5, tail_angle=12,
        ears="pointed", mane=0.07, head_r=0.105, snout=1.15, snout_r=0.50, fangs=True, leg=0.95, leg_r=0.72, body_len=0.58, chest_r=0.15, hip_r=0.12,
        belly_r=0.09, width=0.085, eye_rgb=(236, 160, 255), rig_fn=build_bone_hound, m8_frames=hound_frames,
        mats=_mats("Astral", body=(66, 56, 80), belly=(36, 30, 46), dark=(30, 26, 38), head=(224, 214, 190), snout=(224, 214, 190),
                   legs=(212, 202, 178), hoof=(46, 40, 52), tail=(212, 202, 178), mane=(52, 44, 64), ear=(66, 56, 80), bone=(232, 224, 200),
                   socket=(28, 20, 36), mouth=(70, 30, 50), **{"soul!": (214, 132, 255)},
                   tex={"head": "skin", "snout": "skin", "legs": "skin", "tail": "skin", "bone": "skin"})),
    # Cá Đuối Cực Quang: thân dẹt xanh đêm, cánh rộng ánh lục lam ra tím ở mép, vệt sáng cực quang, đuôi roi.
    mon("aurora_ray", "Cá Đuối Cực Quang", "Frost", "07-aurora-zenith", "flyer", None, S=140, kind="ray", wing_span=0.56, hover=0.42,
        rig_fn=build_aurora_ray,
        mats=_mats("Frost", top=(36, 74, 124), under=(196, 226, 236), wing=(70, 204, 184), wing2=(170, 120, 240),
                   **{"streak!": (206, 255, 234), "eye!": (255, 250, 200)}, tex={"top": "skin", "under": "skin", "wing": "skin", "wing2": "skin"})),
    # Bọ Ngựa Pha Lê: thân vàng hổ phách dựng đứng, đầu tam giác mắt to, hai tay lưỡi hái pha lê trong suốt viền sáng.
    mon("crystal_mantis", "Bọ Ngựa Pha Lê", "Solar", "07-aurora-zenith", "arthropod", None, S=118, kind="mantis", rig_fn=build_crystal_mantis,
        mats=_mats("Solar", body=(214, 160, 58), body2=(238, 198, 92), legs=(150, 100, 44), crystal=(246, 240, 204), eye=(196, 72, 40),
                   **{"edge!": (255, 252, 228)}, tex={"crystal": "smooth"})),
]
