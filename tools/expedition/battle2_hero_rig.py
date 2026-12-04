"""Khung xương 2D của sheet tư thế thứ hai: nhận một dáng (dict) và dựng thành một ô 192×192.

Không chạy trực tiếp. Gọi qua battle2_hero.py, ví dụ:
    python3 tools/expedition/battle2_hero.py --only kestrel_dune

Quy ước góc: 0 = sang phải, 90 = lên trên. Riêng `lean` và `head` đo từ phương đứng, dương = ngả về phía trước (phải).
Quy ước dáng (mọi khoá đều có mặc định trong DEFAULT):
    top, skirt      khung cũ dùng làm thân trên / vạt áo
    w=(x, y)        thắt lưng; y tính so với tư thế đứng (0 = đứng thẳng, + = hạ thấp, - = nhấc lên)
    lean, arch, head   góc thân, độ cong lưng, góc đầu
    sway, flare, pel   vạt áo: góc đung đưa, độ xoè, góc hông
    an, af          tay vũ khí / tay kia: (góc cánh tay, góc cẳng tay[, góc bàn tay])
    wp, wp2         góc vũ khí chính / phụ; None = ẩn
    ln, lb          chân gần / chân xa: (x cổ chân so với thắt lưng, độ nhấc gót, độ chúi mũi chân)
"""

from __future__ import annotations

import math

import numpy as np

from battle2_hero_core import BIG, CELL, PAD, ang, chain, ik, keep_big, over, raster, rot, tidy, vec

GROUND = 164
UPPER, FORE, HAND = 25.0, 18.0, 15.0
THIGH_L, SHIN_L = 30.0, 42.0
ANKLE = 14.0
WAIST_Y = 66.0              # thắt lưng khi đứng

DEFAULT = {
    "top": "up", "skirt": "up", "w": (88, 0), "lean": 6, "arch": 0, "head": 0, "sway": 0, "flare": 1.0, "pel": 0, "drop": 0,
    "an": (-70, -30), "af": (235, 255), "kn": 1.0, "kf": 1.0, "wp": 45, "wp2": None, "ws": 1.0, "ws2": 1.0,
    "ln": (18, 0, 0), "lb": (-16, 0, 0), "order": "", "spin": 0, "pivot": None, "hair": 0, "sh": None, "squash": 1.0, "dx": 0, "dy": 0, "air": False,
}


PIN = {"kneel": (84, 84), "hands": (78, 104), "low": (78, 118), "prone": (70, 138), "hunch0": None}


def lean_of(a, b):
    """góc ngả về trước của đoạn a->b so với phương đứng."""
    return 90 - ang(np.asarray(b) - np.asarray(a))


class Rig:
    def __init__(self, parts, pal_n, cfg):
        self.p, self.n, self.cfg = parts, pal_n, cfg
        self.k = cfg.get("scale", 1.0)
        self.ground = cfg.get("ground", GROUND)

    # ---- lớp phụ
    def put(self, part, dst, cover=None):
        v = self.xf(dst)
        return raster(part.piece, v, self.n, BIG, cover)

    def xf(self, v):
        """phép xoay cả người (lộn vòng), nén dọc và dời cuối cùng."""
        v = v + [self.o["dx"], self.o["dy"]]
        if self.o["squash"] != 1.0:
            s = self.o["squash"]
            v = np.stack([(v[:, 0] - self.W[0]) / math.sqrt(s) + self.W[0], (v[:, 1] - self.ground) * s + self.ground], 1)
        if self.o["spin"]:
            c = np.array(self.o["pivot"] if self.o["pivot"] is not None else (self.W[0], self.W[1] + 20), float)
            v = rot(v - c, self.o["spin"]) + c
        return v + PAD

    def pick(self, table, value):
        return min(sorted(table), key=lambda n: value(table[n]))

    # ---- dựng
    def limb_arm(self, table, sh, a, k, hand):
        a1, a2 = a[0], a[1]
        bend = (a2 - a1 + 180) % 360 - 180

        def score(part):
            j = part.joints
            b = (ang(j[2] - j[1]) - ang(j[1] - j[0]) + 180) % 360 - 180
            return abs(b - bend)

        name = self.o.get("arm_" + ("f" if hand else "n"))
        part = table[name] if name in table else table[self.pick(table, score)]
        el = sh + vec(a1, UPPER * self.k * k)
        wr = el + vec(a2, FORE * self.k * k)
        dst = [sh, el, wr]
        if hand:
            dst.append(wr + vec(a[2] if len(a) > 2 else a2, HAND * self.k))
        return part, chain(part.piece.vert, part.joints, dst, soft=6.0), wr

    def limb_leg(self, hip, leg, far):
        x, lift, pitch = leg[0], leg[1], leg[2]
        ank = np.array([self.W[0] + x, self.ground - ANKLE * self.k - lift])
        bend = leg[3] if len(leg) > 3 else 1.0
        knee, ank = ik(hip, ank, THIGH_L * self.k, SHIN_L * self.k, bend)
        sdir = ang(ank - knee)

        def diff(a, b):
            return abs((a - b + 180) % 360 - 180)

        def score(part):
            j = part.joints
            return diff(ang(j[1] - j[0]), sdir) + 0.8 * abs(part.pitch - pitch)

        shins = {n: s for n, s in self.p["shin"].items() if (far or n not in ("heel", "toe")) and n not in self.cfg.get("no_shin", ())}
        sh = shins[self.pick(shins, score)]
        foot = sh.joints[2] - sh.joints[1]
        toe = ank + vec(ang(foot) - (pitch - sh.pitch), np.linalg.norm(foot))
        tdir = ang(knee - hip)
        th = self.p["thigh"][self.pick(self.p["thigh"], lambda q: diff(ang(q.joints[1] - q.joints[0]), tdir))]
        tv = chain(th.piece.vert, th.joints, [hip, knee])
        sv = chain(sh.piece.vert, sh.joints, [knee, ank, toe], soft=5.0)
        return [(th, tv), (sh, sv)]

    def render_whole(self, o):
        part = self.p["whole"][o["whole"]]
        j = part.joints
        a, b, c = o.get("bend", (0, 0, 0))
        pts = [j[0]]
        for i, t in enumerate((a, b, c)):
            pts.append(pts[-1] + rot(j[i + 1] - j[i], t))
        self.W = j[1]
        v = chain(part.piece.vert, j, pts, [12, 14])
        # tay chống đất và vũ khí nằm đất đứng yên khi thân nhấc lên
        low = self.cfg.get("pin", {}).get(o["whole"], PIN.get(o["whole"]))
        if low:
            x0, y0 = low
            k = np.clip((part.piece.vert[:, 1] - y0) / 16.0, 0, 1) * np.clip((part.piece.vert[:, 0] - x0) / 12.0, 0, 1)
            k = (k * k * (3 - 2 * k))[:, None]
            v = v * (1 - k) + part.piece.vert * k
        img = self.put(part, v)
        self.bottom = int(np.nonzero(img.any(1))[0][-1]) - PAD
        self.anchor = {"wrist": None, "shoulder": j[2] + PAD, "tip": None}
        return img

    def render(self, pose):
        """dựng một dáng; nếu tay hay vũ khí lòi khỏi ô thì rút ngắn (như đang chĩa xa người xem), hạ người, dời ngang rồi dựng lại."""
        o = {**DEFAULT, **self.cfg.get("base", {}), **pose}
        if o.get("whole"):
            self.o = o
            img = self.render_whole(o)
            return self.finish(img, o)
        turned = 0
        for step in range(20):
            img = self.draw(dict(o))
            up = self.over_top(img)
            left, right = self.over_side(img)
            if not (up or left or right):
                break
            o = dict(o)
            if up:
                wr, tip = self.anchor["wrist"][1] + self.down - PAD, (self.anchor["tip"][1] + self.down - PAD if self.anchor["tip"] is not None else 99)
                # ưu tiên nghiêng vũ khí về phía nằm ngang, rồi co tay, rút ngắn vũ khí; hạ người là cách cuối
                if tip < 3 and turned < 5 and o["wp"] is not None:
                    c = math.cos(math.radians(o["wp"]))
                    o["wp"] += -9 if c > 0 or (abs(c) < 0.1 and self.anchor["tip"][0] < PAD + 150) else 9
                    turned += 1
                elif o["kn"] > 0.62 and wr < 14:
                    o["kn"] -= 0.14
                elif tip < 2 and o["ws"] > 0.62:
                    o["ws"] -= 0.1
                elif o["wp2"] is not None and o["ws2"] > 0.55:
                    o["ws2"] -= 0.12
                else:
                    o["w"] = (o["w"][0], o["w"][1] + 1.5)
                if o["kf"] > 0.6 and self.anchor["far"] is not None and self.anchor["far"][1] + self.down - PAD < 16:
                    o["kf"] -= 0.14
                if step > 5:
                    o["w"] = (o["w"][0], o["w"][1] + 1.5)
            if right and not left:
                if o["dx"] > -6:
                    o["dx"] -= 2
                elif o["ws"] > 0.62:
                    o["ws"] -= 0.12
                else:
                    o["kn"] = max(0.75, o["kn"] - 0.08)
            elif left and not right:
                if o["dx"] < 8:
                    o["dx"] += 3
                if o["wp2"] is not None and o["ws2"] > 0.6:
                    o["ws2"] -= 0.12
                if self.anchor["tip"] is not None and self.anchor["tip"][0] < PAD + 4 and o["ws"] > 0.6:
                    o["ws"] -= 0.12
            elif left and right:
                o["ws"] = max(0.6, o["ws"] - 0.12)
        return img

    def over_top(self, img):
        return bool(self.big[: PAD + 1].any())

    def over_side(self, img):
        return bool(self.big[:, : PAD + 1].any()), bool(self.big[:, PAD + CELL - 1 :].any())

    def draw(self, o):
        self.o = o
        k = self.k
        self.W = W = np.array([o["w"][0], WAIST_Y + self.cfg.get("waist", 0) + o["w"][1]], float)
        top = self.p["top"][o["top"]]
        sk = self.p["skirt"][o["skirt"]]

        # thân trên: thắt lưng -> ngực -> cổ -> đầu
        s = top.joints
        l0 = lean_of(s[0], s[2])
        d = o["lean"] - l0
        pts = [W]
        turns = (d - o["arch"] * 0.5, d + o["arch"] * 0.5, d + o["arch"] * 0.5 + o["head"])
        for i in range(3):
            pts.append(pts[-1] + rot(s[i + 1] - s[i], -turns[i]))
        soft = [14, 7]
        tv = chain(top.piece.vert, s, pts, soft)
        if o["hair"]:
            tv = self.sway_hair(top, tv, o["hair"])
        sn = chain(top.sh_n[None], s, pts, soft)[0]
        sf = chain(top.sh_f[None], s, pts, soft)[0]

        # vạt áo
        b = sk.joints
        q = [W, W + rot(b[1] - b[0], -(o["pel"] + o["sway"] * 0.35))]
        q.append(q[1] + rot(b[2] - b[1], -(o["pel"] + o["sway"])))
        kv = chain(sk.piece.vert, b, q, soft=18.0, lateral=o["flare"])
        low_y = kv[:, 1].max()
        if not o["spin"] and low_y > self.ground - 2 and low_y > W[1] + 8:
            kv[:, 1] = W[1] + (kv[:, 1] - W[1]) * np.where(kv[:, 1] > W[1], (self.ground - 2 - W[1]) / (low_y - W[1]), 1.0)
        hip = W + rot(sk.hip - b[0] - [0, 3], -o["pel"])
        hw = 5.0 * k
        hip_n, hip_b = hip + [hw, 0], hip + [-hw - 2, 0]

        layers = []             # (tên, part, đỉnh, có viền)
        legs_b = self.limb_leg(hip_b, o["lb"], True) if o["lb"] else []
        legs_n = self.limb_leg(hip_n, o["ln"], False) if o["ln"] else []
        arm_f = self.limb_arm(self.p["arm_f"], sf, o["af"], o["kf"], True) if o["af"] and self.p["arm_f"] else None
        arm_n = self.limb_arm(self.p["arm_n"], sn, o["an"], o["kn"], False)
        wr_n = arm_n[2]
        wr_f = arm_f[2] if arm_f else None
        order = o["order"]

        def weapon(name, wr, angle, scale):
            w = self.p[name]
            a, t = w.joints[0], w.joints[1]
            ln = np.linalg.norm(t - a)
            v = chain(w.piece.vert, [a, t], [wr, wr + vec(angle, ln * scale)])
            return (name, w, v, False)

        wpn = weapon(o.get("wname", "weapon"), wr_n, o["wp"], o["ws"]) if o["wp"] is not None and "weapon" in self.p else None
        wpn2 = weapon("weapon2", wr_f, o["wp2"], o["ws2"]) if o["wp2"] is not None and "weapon2" in self.p and wr_f is not None else None
        shield = None
        if "shield" in self.p and o["sh"] != "-":
            front = "S" in order
            sp = self.p["shieldf"] if front and "shieldf" in self.p else self.p["shield"]
            sx, sy, sa = o["sh"] if o["sh"] else self.cfg["shield_rest"]
            v = rot(sp.piece.vert - sp.joints[0], sa) + (sn if front else sf) + [sx + (0 if front else self.cfg.get("sh_dx", 0)), sy]
            shield = ("shield", sp, v, True)

        a_f = ("arm_f", arm_f[0], arm_f[1], "F" in order) if arm_f else None
        a_n = ("arm_n", arm_n[0], arm_n[1], "N" not in order)
        back = []
        if "w" in order and wpn:
            back.append(wpn)
        if "N" in order:
            back.append(a_n)
        if shield and "S" not in order:
            back.append(shield)
        if a_f and "F" not in order:
            back.append(a_f)
            if wpn2:
                back.append(wpn2)
        layers += back
        layers += [("leg", a, v, False) for a, v in legs_b]
        layers += [("leg", a, v, True) for a, v in legs_n]
        layers.append(("skirt", sk, kv, True))
        layers.append(("top", top, tv, False))
        if a_f and "F" in order:
            layers.append(a_f)
            if wpn2:
                layers.append(wpn2)
        if "N" not in order:
            layers.append(a_n)
        if "w" not in order and wpn:
            layers.append(wpn)
        if shield and "S" in order:
            layers.append(shield)

        img = np.zeros((BIG, BIG), np.uint8)
        low = 0
        dark = self.cfg.get("dark", 1)
        for name, part, v, edge in layers:
            lay = self.put(part, v)
            if name not in ("weapon", "weapon2") and lay.any():
                low = max(low, int(np.nonzero(lay.any(1))[0][-1]) - PAD)
            img = over(img, lay, edge, dark)
        self.bottom = low
        tip = None
        if wpn:
            tip = self.xf((wr_n + vec(o["wp"], np.linalg.norm(self.p["weapon"].joints[1] - self.p["weapon"].joints[0]) * o["ws"]))[None])[0]
        self.anchor = {"wrist": self.xf(wr_n[None])[0], "far": self.xf(wr_f[None])[0] if wr_f is not None else None,
                       "shoulder": self.xf(sn[None])[0], "tip": tip}
        return self.finish(img, o)

    def finish(self, img, o):
        img = tidy(img)                                      # dọn trước, vẽ thêm sau: dây cung và roi mảnh 1 điểm ảnh
        m = keep_big(img > 0, 4)
        img[~m] = 0
        while not img[PAD + self.bottom].any():              # dọn điểm lẻ có thể xoá mất hàng cuối của mũi chân
            self.bottom -= 1
        hook = self.cfg.get("hook")
        if o.get("fx") and hook:
            img = hook(self, img, o)
        self.down = self.ground - self.bottom
        img = place(img, 0, self.down)
        img[PAD + self.ground + 1 :] = 0
        self.big = img
        return img[PAD : PAD + CELL, PAD : PAD + CELL].copy()

    def sway_hair(self, top, tv, amount):
        """tóc dài: phần bên trái đầu trễ lại theo chiều dọc."""
        h = self.cfg.get("hair")
        if not h:
            return tv
        n, x = top.joints[2], top.joints[3]
        v = top.piece.vert
        left = np.clip((n[0] - 8 - v[:, 0]) / 24.0, 0, 1.4)
        band = np.clip((n[1] + 26 - v[:, 1]) / 14.0, 0, 1) * np.clip((v[:, 1] - (x[1] - 2)) / 8.0, 0, 1)
        dy = -amount * left * band
        return tv + np.stack([np.zeros_like(dy), dy], 1)


def place(img, dx, dy):
    out = np.zeros_like(img)
    h, w = img.shape
    x0, x1 = max(0, dx), min(w, w + dx)
    y0, y1 = max(0, dy), min(h, h + dy)
    out[y0:y1, x0:x1] = img[y0 - dy : y1 - dy, x0 - dx : x1 - dx]
    return out
