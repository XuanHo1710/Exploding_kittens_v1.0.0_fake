"""Tách khung vẽ tay cũ của 12 Anh Hùng cùng dáng thành bộ phận có khớp (đầu-thân, vạt áo, tay, chân, vũ khí, khiên).

Không chạy trực tiếp. Gọi qua battle2_hero.py, ví dụ:
    python3 tools/expedition/battle2_hero.py --only kestrel_dune --parts server/tmp/agent4/parts.png

Mọi toạ độ bên dưới đo trên khung của Miran (gustave_blade); người khác được căn lại bằng cách khớp bóng dáng từng khung.
"""

from __future__ import annotations

import numpy as np

from battle2_hero_core import CELL, UNITS, Piece, keep_big, label, load_sheet, poly_mask

# ---------------------------------------------------------------- khung mẫu: tên -> (hàng, cột)
FRAMES = {
    "idle": (0, 0), "step": (1, 0), "lean": (1, 1), "lunge": (1, 2), "lunge2": (1, 3),
    "up": (3, 1), "over": (3, 2), "ext": (3, 3), "crouch": (4, 1), "air": (4, 2),
    "hunch0": (5, 0), "hunch": (5, 1), "kneel": (5, 2), "hands": (5, 3), "low": (5, 4), "prone": (5, 5),
}

# phần trên: mọi thứ phía trên đường thắt lưng trừ tay và vũ khí.  (W thắt lưng, C ngực, N cổ, H đỉnh đầu)
TOPS = {
    "ext": {
        "spine": [(82, 68), (86, 50), (93, 32), (96, 15)],
        "keep": [(50, -5), (112, -5), (112, 33), (104, 36), (103, 48), (99, 58), (95, 71), (66, 71), (66, 55), (68, 40), (50, 40)],
        "cut": [[(104, 30), (112, 33), (150, 10), (192, 10), (192, 60), (104, 60)]],
        "far": [(73, 37), (71, 56), (60, 63), (50, 68), (42, 72), (40, 80), (18, 80), (18, 64), (36, 58), (46, 48), (58, 44)],
        "sh_n": (101, 41), "sh_f": (74, 41),
    },
    "up": {
        "spine": [(86, 68), (87, 50), (90, 32), (92, 11)],
        "keep": [(50, -5), (106, -5), (106, 30), (103, 34), (103, 50), (100, 58), (97, 71), (70, 71), (72, 55), (72, 40), (50, 42)],
        "cut": [[(103, 34), (106, 28), (106, -5), (192, -5), (192, 60), (104, 60)]],
        "far": [(75, 34), (73, 54), (63, 64), (55, 72), (54, 82), (36, 82), (38, 70), (46, 54), (60, 42)],
        "sh_n": (101, 41), "sh_f": (76, 39),
    },
    "lunge": {
        "spine": [(87, 75), (99, 62), (111, 46), (119, 30)],
        "keep": [(60, 8), (134, 8), (134, 44), (126, 47), (124, 58), (114, 68), (103, 76), (98, 80), (80, 80), (80, 56), (84, 40), (60, 40)],
        "cut": [[(126, 46), (134, 43), (192, 10), (192, 64), (128, 64)]],
        "far": [(89, 46), (86, 62), (72, 64), (60, 66), (48, 72), (40, 78), (18, 78), (18, 50), (46, 50), (58, 50), (76, 46)],
        "sh_n": (122, 54), "sh_f": (88, 52),
    },
    "lunge2": {
        "spine": [(89, 70), (97, 54), (105, 38), (111, 19)],
        "keep": [(60, 5), (126, 5), (126, 36), (120, 41), (113, 46), (110, 60), (104, 71), (78, 74), (79, 50), (60, 46)],
        "cut": [[(113, 45), (120, 41), (126, 34), (192, 15), (192, 80), (106, 80), (111, 58)]],
        "far": [(83, 42), (80, 58), (70, 66), (60, 74), (54, 84), (28, 84), (30, 70), (46, 64), (52, 54), (64, 48)],
        "sh_n": (113, 46), "sh_f": (84, 46),
    },
    "hunch": {
        "spine": [(70, 72), (86, 55), (104, 44), (119, 34)],
        "keep": [(50, 20), (135, 20), (135, 56), (112, 60), (110, 63), (96, 70), (88, 72), (80, 84), (56, 80), (58, 58)],
        "cut": [[(92, 70), (80, 72), (78, 84), (140, 110), (140, 62), (111, 62)]],
        "far": None,
        "sh_n": (97, 62), "sh_f": (72, 54),
    },
}

# vạt áo dưới thắt lưng: chuỗi (thắt lưng, giữa, gấu)
SKIRTS = {
    "ext": {"bones": [(82, 66), (72, 92), (60, 122)], "hip": (84, 82),
            "keep": [(62, 64), (70, 63), (90, 64), (94, 70), (94, 76), (91, 84), (89, 104), (84, 120), (72, 123), (64, 122), (50, 124), (38, 127), (6, 127), (6, 94), (40, 84), (54, 70)]},
    "up": {"bones": [(86, 66), (76, 92), (68, 128)], "hip": (86, 82),
           "keep": [(64, 65), (72, 63), (94, 64), (99, 70), (98, 76), (95, 86), (95, 121), (88, 124), (70, 134), (60, 132), (42, 144), (24, 144), (28, 112), (52, 86)]},
    "lunge": {"bones": [(88, 74), (74, 92), (56, 120)], "hip": (93, 88),
              "keep": [(76, 70), (96, 74), (102, 80), (102, 87), (96, 92), (92, 108), (82, 132), (70, 130), (62, 120), (44, 122), (34, 114), (3, 116), (3, 88), (40, 82), (48, 74), (66, 72)]},
    "lunge2": {"bones": [(89, 68), (78, 94), (64, 124)], "hip": (92, 84),
               "keep": [(70, 66), (80, 66), (98, 68), (102, 72), (101, 80), (99, 87), (96, 108), (90, 127), (76, 124), (60, 130), (50, 120), (10, 124), (10, 100), (46, 88), (58, 72)]},
    "crouch": {"bones": [(86, 64), (74, 92), (54, 120)], "hip": (88, 82),
               "keep": [(68, 64), (78, 62), (96, 64), (99, 72), (98, 78), (95, 89), (92, 107), (84, 121), (66, 122), (44, 126), (34, 118), (8, 116), (8, 92), (44, 84), (56, 70)]},
    "air": {"bones": [(95, 57), (82, 80), (62, 106)], "hip": (98, 74),
            "keep": [(76, 58), (86, 55), (106, 56), (110, 64), (109, 74), (104, 94), (97, 107), (82, 107), (62, 114), (50, 114), (48, 104), (36, 110), (12, 108), (12, 70), (56, 64), (68, 58)]},
    "hunch": {"bones": [(70, 72), (60, 96), (50, 124)], "hip": (74, 88),
              "keep": [(54, 68), (94, 72), (84, 84), (78, 92), (74, 122), (60, 126), (36, 132), (24, 130), (24, 108), (44, 88)]},
    "idle": {"bones": [(90, 64), (80, 92), (66, 126)], "hip": (92, 82),
             "keep": [(62, 64), (72, 60), (98, 62), (101, 70), (100, 88), (99, 113), (90, 119), (70, 133), (62, 128), (48, 140), (28, 140), (34, 110), (54, 82)]},
}

ARMS_N = {   # tay cầm vũ khí: vai, khuỷu, cổ tay
    "ext": {"joints": [(101, 41), (118, 42), (134, 32)], "keep": [(98, 33), (104, 34), (116, 34), (126, 28), (135, 24), (139, 36), (128, 48), (110, 52), (98, 50)]},
    "up": {"joints": [(101, 41), (113, 50), (127, 38)], "keep": [(98, 33), (106, 36), (112, 43), (120, 40), (124, 33), (131, 38), (128, 48), (116, 57), (106, 55), (98, 50)]},
    "hang": {"frame": "idle", "joints": [(104, 37), (106, 59), (119, 70)], "keep": [(98, 33), (110, 32), (113, 50), (117, 60), (121, 64), (120, 74), (112, 74), (100, 66), (97, 50)]},
}
ARMS_F = {   # tay kia: vai, khuỷu, cổ tay, đầu ngón
    "ext": {"frame": "lunge", "joints": [(87, 52), (62, 58), (49, 61), (31, 66)], "keep": "far"},
    "up": {"frame": "up", "joints": [(75, 40), (57, 54), (50, 68), (43, 75)], "keep": "far"},
}
THIGH = {"frame": "lunge", "joints": [(98, 90), (127, 103)], "keep": [(90, 84), (106, 86), (122, 89), (134, 98), (135, 110), (126, 113), (110, 109), (90, 108)]}
THIGH2 = {"frame": "up", "joints": [(98, 80), (117, 108)], "keep": [(93, 72), (102, 78), (122, 98), (126, 110), (112, 114), (100, 106), (94, 104)]}
SHINS = {   # gối, cổ chân, mũi chân (đế)
    "flat": {"frame": "up", "pitch": 0, "joints": [(117, 106), (113, 150), (130, 161)], "keep": [(106, 102), (128, 100), (128, 130), (122, 148), (134, 156), (134, 168), (104, 168), (105, 130), (104, 112)]},
    "bent": {"frame": "lunge", "pitch": 0, "joints": [(124, 106), (109, 144), (128, 153)], "keep": [(114, 104), (136, 98), (136, 112), (126, 128), (120, 140), (134, 150), (134, 157), (102, 157), (104, 140), (110, 122)]},
    "toe": {"frame": "lean", "pitch": 48, "joints": [(56, 124), (34, 146), (38, 160)], "keep": [(48, 116), (58, 121), (62, 134), (46, 142), (40, 150), (44, 164), (24, 164), (22, 144), (36, 130)]},
    "tuck": {"frame": "step", "pitch": 42, "joints": [(118, 114), (98, 142), (106, 160)], "keep": [(108, 110), (122, 104), (124, 120), (112, 130), (106, 140), (110, 158), (108, 163), (88, 162), (86, 140), (98, 128)]},
    "heel": {"frame": "idle", "pitch": 4, "joints": [(68, 126), (64, 150), (72, 162)], "keep": [(60, 124), (76, 124), (76, 134), (72, 146), (74, 168), (56, 168), (58, 146), (62, 134)]},
}


# người mang khiên: bỏ hết phần bên trái mép lưng (khiên và tay khiên vẽ riêng)
SHIELD_CUT = {
    "ext": [(0, 0), (64, 0), (74, 30), (69, 40), (69, 56), (71, 62), (71, 76), (0, 76)],
    "up": [(0, 0), (64, 0), (78, 30), (72, 42), (72, 56), (74, 62), (73, 76), (0, 76)],
    "lunge": [(0, 0), (70, 0), (95, 38), (87, 52), (83, 62), (80, 84), (0, 84)],
    "lunge2": [(0, 0), (70, 0), (91, 32), (83, 44), (80, 60), (79, 80), (0, 80)],
}
# dáng nguyên khối (quỳ, chống tay, nằm): chỉ uốn nhẹ theo chuỗi gối -> hông -> ngực -> đầu
WHOLES = {
    "kneel": [(62, 150), (62, 108), (90, 72), (118, 58)],
    "hands": [(48, 146), (56, 112), (94, 80), (126, 78)],
    "low": [(40, 152), (60, 122), (96, 96), (126, 96)],
    "prone": [(10, 150), (50, 140), (90, 134), (132, 134)],
    "hunch0": [(84, 162), (78, 78), (90, 48), (108, 22)],
}


def shift(points, off):
    return [(x + off[0], y + off[1]) for x, y in points]


TABLES = {"tops": TOPS, "skirts": SKIRTS, "arms_n": ARMS_N, "arms_f": ARMS_F, "thighs": {"a": THIGH, "b": THIGH2}, "shins": SHINS, "wholes": WHOLES}


class Sheet:
    """Sheet cũ của một người + độ lệch của từng khung so với Miran."""

    def __init__(self, rel: str, ref: "Sheet | None" = None, frames: dict | None = None):
        self.idx, self.pal = load_sheet(UNITS / rel)
        self.frames = frames or FRAMES
        self.off = {k: (0, 0) for k in self.frames}
        if ref is not None:
            for k in self.frames:
                self.off[k] = self._align(self.frame(k) > 0, ref.frame(k) > 0)

    def frame(self, name: str) -> np.ndarray:
        r, c = self.frames[name]
        return self.idx[r * CELL : r * CELL + CELL, c * CELL : c * CELL + CELL]

    @staticmethod
    def _align(m, ref):
        best, bo = -1, (0, 0)
        p = np.pad(m, 14)
        for dy in range(-12, 13):
            for dx in range(-12, 13):
                q = p[14 + dy : 14 + dy + CELL, 14 + dx : 14 + dx + CELL]
                s = int((q & ref).sum()) - 0.15 * (abs(dx) + abs(dy))
                if s > best:
                    best, bo = s, (dx, dy)
        return bo


class Part:
    """Bộ phận + khớp gốc (đã dời theo độ lệch của khung)."""

    def __init__(self, idx, joints, cover=4, step=8):
        self.idx = idx
        self.piece = Piece(idx, step, cover)
        self.joints = [np.array(j, float) for j in joints]


def cut(src, keep, off, minus=()):
    m = poly_mask(shift(keep, off)) & (src > 0)
    for q in minus:
        m &= ~poly_mask(shift(q, off))
    return m


def take(src, m, least=20, holes=70, one=False):
    if one:                                                  # chỉ giữ mảng liền to nhất, bỏ mẩu vũ khí lạc
        lab, _ = label(m)
        ids, cnt = np.unique(lab[m], return_counts=True)
        m = lab == ids[cnt.argmax()]
    a = np.where(keep_big(m, least), src, 0).astype(np.uint8)
    return fill_holes(a, holes)


def fill_holes(a, most):
    """lỗ kín nhỏ trong tranh cũ (chỗ bị tách nền ăn mất): lấp bằng màu kề bên, từ ngoài vào."""
    lab, big = label(a == 0)
    ids, cnt = np.unique(lab[a == 0], return_counts=True)
    outside = lab[0, 0]
    todo = np.isin(lab, [i for i, n in zip(ids, cnt) if n <= most and i != outside and i != big]) & (a == 0)
    a = a.copy()
    while todo.any():
        p = np.pad(a, 1)
        nb = np.stack([p[1 + dy : 1 + dy + CELL, 1 + dx : 1 + dx + CELL] for dy, dx in ((-1, 0), (0, -1), (1, 0), (0, 1))])
        first = np.zeros_like(a)
        for n in nb:
            first = np.where(first == 0, n, first)
        put = todo & (first > 0)
        if not put.any():
            break
        a[put] = first[put]
        todo &= ~put
    return a


def round_end(a, knee, axis, r=9.0):
    """gọt tròn đầu gối: phần vượt quá khớp theo hướng `axis` phải nằm trong vòng bán kính r."""
    yy, xx = np.mgrid[0:CELL, 0:CELL]
    ax = np.asarray(axis, float) / (np.linalg.norm(axis) + 1e-6)
    along = (xx - knee[0]) * ax[0] + (yy - knee[1]) * ax[1]
    d2 = (xx - knee[0]) ** 2 + (yy - knee[1]) ** 2
    return np.where((along > 0) & (d2 > r * r), 0, a).astype(np.uint8)


def build_parts(sheet: Sheet, cfg: dict, tables: dict | None = None) -> dict:
    """cfg: ghi đè theo người, ví dụ {"tops": {"ext": {"keep": [...]}}}. tables: thay cả bộ mẫu (Jung)."""
    out: dict = {"top": {}, "skirt": {}, "arm_n": {}, "arm_f": {}, "thigh": {}, "shin": {}, "whole": {}}
    own = tables is not None
    tb = tables or TABLES

    def conf(kind, name):
        return {**tb[kind][name], **cfg.get(kind, {}).get(name, {})}

    def moved(name):
        dx, dy = sheet.off[name]
        ex, ey = cfg.get("nudge", {}).get(name, (0, 0))
        return (dx + ex, dy + ey)

    shield = cfg.get("shield")
    for name in tb["tops"]:
        t = conf("tops", name)
        fr = t.get("frame", name)
        off = moved(fr)
        src = sheet.frame(fr)
        minus = list(t["cut"])
        if t["far"] is not None:
            minus.append(t["far"])
        if shield and name in SHIELD_CUT:
            minus.append(SHIELD_CUT[name])
        m = cut(src, t["keep"], off, minus)
        for extra in t.get("add", ()):
            m |= cut(src, extra, off)
        # chừa lại một quầng quanh vai để khớp không hở
        for key in ("sh_n", "sh_f"):
            if key == "sh_f" and shield:
                continue
            c = np.array(t[key]) + off
            yy, xx = np.mgrid[0:CELL, 0:CELL]
            m |= ((xx - c[0]) ** 2 + (yy - c[1]) ** 2 <= t.get("cap", 5) ** 2) & (src > 0)
        p = Part(take(src, m, one=True), shift(t["spine"], off))
        p.sh_n, p.sh_f = np.array(t["sh_n"], float) + off, np.array(t["sh_f"], float) + off
        out["top"][name] = p
    for name in tb["skirts"]:
        t = conf("skirts", name)
        fr = t.get("frame", name)
        off = moved(fr)
        src = sheet.frame(fr)
        m = cut(src, t["keep"], off, t.get("cut", ()))
        p = Part(take(src, m, one=True), shift(t["bones"], off))
        p.hip = np.array(t["hip"], float) + off
        out["skirt"][name] = p
    for name in tb["arms_n"]:
        t = conf("arms_n", name)
        fr = t.get("frame", name)
        off = moved(fr)
        src = sheet.frame(fr)
        out["arm_n"][name] = Part(take(src, cut(src, t["keep"], off, t.get("cut", ())), 12), shift(t["joints"], off), step=6)
    for name in tb["arms_f"]:
        t = conf("arms_f", name)
        fr = t.get("frame", name)
        off = moved(fr)
        src = sheet.frame(fr)
        keep = conf("tops", fr)["far"] if t["keep"] == "far" else t["keep"]
        m = cut(src, keep, off, t.get("cut", ()))
        if cfg.get("twin"):                                  # bàn tay kia đã nằm trong mảnh vũ khí phụ
            w, e = np.array(t["joints"][2], float) + off, np.array(t["joints"][3], float) + off
            yy, xx = np.mgrid[0:CELL, 0:CELL]
            m &= (xx - w[0]) * (e[0] - w[0]) + (yy - w[1]) * (e[1] - w[1]) <= 2 * np.linalg.norm(e - w)
        out["arm_f"][name] = Part(take(src, m, 12), shift(t["joints"], off), step=6)
    for name in tb["thighs"]:
        t = conf("thighs", name)
        off = moved(t["frame"])
        src = sheet.frame(t["frame"])
        j = [np.array(p, float) for p in shift(t["joints"], off)]
        out["thigh"][name] = Part(round_end(take(src, cut(src, t["keep"], off)), j[1], j[1] - j[0]), j, step=6)
    for name in tb["shins"]:
        t = conf("shins", name)
        off = moved(t["frame"])
        src = sheet.frame(t["frame"])
        m = cut(src, t["keep"], off)
        # bỏ vệt bóng đất mảnh dính ở đế giày: hai hàng dưới cùng phải có điểm ảnh ngay phía trên
        low = int(np.nonzero(m.any(1))[0][-1])
        for y in range(low - 1, low + 1):
            m[y] &= m[low - 3]
        j = [np.array(p, float) for p in shift(t["joints"], off)]
        out["shin"][name] = Part(round_end(take(src, m), j[0], j[0] - j[1]), j, step=6)
        out["shin"][name].pitch = t["pitch"]
    for name, joints in tb["wholes"].items():
        src = sheet.frame(name)
        off = (0, 0) if own else sheet.off[name]
        out["whole"][name] = Part(take(src, src > 0, 30), shift(joints, off), cover=3)
    return out
