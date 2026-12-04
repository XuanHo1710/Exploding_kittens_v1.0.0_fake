"""Loài quái mới đợt 014 ở vùng 1–4 (agent A). Thêm bằng `mon(...)` như MONSTERS trong roster.py.

roster.py nạp file này ở cuối, sau khi các hàm `mon`, `ani`, `M`, `golem_mats` đã có, nên import vòng ở đây vẫn chạy.
Khung riêng của từng loài nằm ở rig_species_a.py (khoá `rig_fn`, người đá dùng `deco`), nhịp đi 8 hướng riêng ở
movement8_foe_species_a.py (khoá `m8_frames`).

Ví dụ (chạy từ gốc repo): flock server/tmp/.build-units.lock python3 tools/expedition/build_units.py --only thorn_beetle,puffer_mine
"""
from roster import M, ani, golem_mats, mon  # noqa: F401

import movement8_foe_species_a as m8
import rig_species_a as R


def _smooth(mats, *names):
    """Da trơn (không vân vải, không vảy) cho các màu được kể tên."""
    for k in names:
        mats[k].tex = "smooth"
    return mats


SPECIES_A = [
    # Vùng 1 · bọ giáp xanh lục, sừng ngà cong đôi, gai đỏ trên mai
    mon("thorn_beetle", "Bọ Giáp Gai", "Verdant", "01-dawn-meadow", "arthropod", None, S=112, kind="beetle", rig_fn=R.build_beetle,
        eye_rgb=(250, 214, 90),
        mats=M("Verdant", body=(62, 148, 82), body2=(42, 78, 60), belly=(116, 150, 86), legs=(70, 52, 44), horn=(214, 190, 136),
               thorn=(184, 80, 60), wing=(206, 244, 196))),
    # Vùng 1 · tiên nhỏ mặt nhuỵ hoa vàng, cánh hoa hồng, cánh chuồn chuồn trong
    mon("pollen_sprite", "Tiên Phấn Hoa", "Verdant", "01-dawn-meadow", "floater", None, S=124, kind="sprite", rig_fn=R.build_sprite,
        eye_rgb=(60, 40, 50),
        mats=M("Verdant", skin=(226, 238, 186), face=(250, 212, 92), petal=(250, 178, 210), leaf=(92, 172, 82), wing=(214, 248, 238),
               **{"pollen!": (255, 238, 120)})),
    # Vùng 2 · linh miêu xám xanh có đốm, mặt mèo mõm trắng, tai chỏm đen, đuôi cụt, râu má trắng xoè, mắt xanh băng
    mon("frost_lynx", "Linh Miêu Băng", "Frost", "02-everfrost-peaks", "quadruped", "pounce", S=100, kind="lynx", rig_fn=R.build_lynx,
        fur=True, tail="short", tail_len=0.30, tail_angle=40, ears="pointed", head_r=0.125, snout=0.42, snout_r=0.72, fangs=True,
        leg=0.86, body_len=0.56, chest_r=0.16, hip_r=0.15, belly_r=0.125, neck_len=0.16, neck_angle=30, mane=0.09, eye_rgb=(130, 236, 255),
        mats=M("Frost", body=(136, 164, 198), belly=(236, 242, 248), dark=(40, 50, 80), mane=(228, 238, 248), legs=(128, 156, 190),
               tail=(136, 164, 198), ear=(120, 146, 180), mouth=(150, 60, 70))),
    # Vùng 2 · người đá xám đen gù lưng, cõng khối sông băng, nắm đấm là tảng băng, tim băng sáng giữa ngực
    mon("glacier_golem", "Người Đá Băng Hà", "Frost", "02-everfrost-peaks", "humanoid", "fist", H=136, build="golem", hair="bald",
        head_scale=1.1, lean=8, eye_rgb=(150, 236, 255), deco=R.golem_deco,
        mats=golem_mats("Frost", (86, 102, 132), (62, 76, 104), (150, 232, 255), pauldron=(226, 242, 252), ice=(194, 230, 250))),
    # Vùng 3 · bọ cạp cát màu gỉ sắt vằn nâu, càng to, đuôi cong qua lưng, kim sáng hổ phách
    mon("dune_scorpion", "Bọ Cạp Cồn Cát", "Solar", "03-sunken-dunes", "arthropod", None, S=100, kind="dune_scorpion", rig_fn=R.build_scorpion,
        eye_rgb=(40, 20, 16),
        mats=M("Solar", body=(204, 132, 70), body2=(116, 72, 50), legs=(158, 100, 58), claw=(222, 152, 82), barb=(64, 36, 34),
               **{"sting!": (255, 196, 74)})),
    # Vùng 3 · thần đèn da cam cháy, đai lam ngọc, vòng vàng, nửa dưới là lốc cát xoáy
    mon("sand_djinn", "Thần Đèn Cát", "Solar", "03-sunken-dunes", "floater", None, S=126, kind="djinn", rig_fn=R.build_djinn, m8_frames=m8.djinn_frames,
        eye_rgb=(255, 250, 214),
        mats=M("Solar", skin=(228, 150, 82), sash=(50, 96, 168), metal=(250, 210, 96), beard=(112, 60, 40),
               dust=(196, 150, 92), **{"flame!": (255, 206, 96), "smoke!": (242, 222, 168)})),
    # Vùng 4 · lươn xanh than, bụng xám lam, vây lưng xanh ngọc chạy dọc, đốm điện sáng hai bên
    # (màu thân đặt tên "hide"/"under" chứ không "body"/"belly" để roster không phủ vân vảy rắn lên da lươn trơn)
    mon("abyss_eel", "Lươn Điện Vực Sâu", "Tide", "04-abyssal-sanctum", "serpent", None, S=158, kind="eel", rig_fn=R.build_eel, m8_frames=m8.eel_frames, thick=0.07,
        eye_rgb=(255, 236, 110),
        mats=_smooth(M("Tide", hide=(44, 84, 128), under=(140, 186, 190), fin=(96, 226, 222), mouth=(150, 44, 72), **{"spark!": (214, 255, 170)}),
                     "hide", "under")),
    # Vùng 4 · cá nóc tròn lưng xanh lam, bụng trắng, gai vàng ngà, ba đốm ngòi nổ sáng
    mon("puffer_mine", "Cá Nóc Thủy Lôi", "Tide", "04-abyssal-sanctum", "blob", None, S=92, kind="puffer", rig_fn=R.build_puffer,
        m8_frames=m8.puffer_frames, eye_rgb=(20, 24, 40),
        mats=M("Tide", body=(68, 140, 172), belly=(230, 238, 224), spike=(238, 222, 156), fin=(118, 212, 222), eye=(248, 248, 240),
               glow=(120, 250, 228))),
]
