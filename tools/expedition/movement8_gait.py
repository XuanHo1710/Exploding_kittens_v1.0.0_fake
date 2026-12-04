"""Dựng khung từ một dáng đứng (khung 0 của hàng đứng) bằng cách dời điểm ảnh ở khổ làm việc. Dùng cho:
    - hàng đứng yên của cả 8 hướng: thở nhẹ (vai, đầu nhô 1 px); nhìn chéo thì tách hai bàn chân ra chút (`stand`, `breathe`);
    - hàng đi và chạy nhìn xuống, nhìn lên (`pose`): nhún 1–2 px, vung tay, thân dồn sang chân trụ, vạt áo lắc trễ nhịp,
      chạy thì cúi người. Chân để yên ở đây; movement8_stride.front_step nhấc từng chân sau khi thu nhỏ.
Hàng đi và chạy nhìn ngang, nhìn chéo KHÔNG dựng ở đây: giữ dáng của tranh gốc (movement8_stride.steady).

Một vòng 6 khung = hai bước, mỗi bước 3 khung. Chân A là chân trái màn hình:
    khung 0: A chạm đất, B kiễng gót      thân thấp nhất          khung 3..5: như 0..2, đổi chân
    khung 1: B nhấc cao nhất               thân cao nhất
    khung 2: B hạ dần                       thân giữa (chạy: khung bay)
Tất định, chỉ dùng numpy. Không chạy trực tiếp: build_human (movement8_human.py) gọi, ví dụ qua
    python3 tools/expedition/build_movement8.py --group heroes
"""

from __future__ import annotations

import numpy as np

from movement8_core import BY, K, WW, dilate, grid, label, over, sample, smooth, span
from movement8_human import body_of, core_of, neck_of, ramp, solid

XX, YY = grid()
FACE = {"down": (0.0, 1.0), "dl": (-0.75, 0.66), "left": (-1.0, 0.0), "ul": (-0.75, -0.66),
        "up": (0.0, -1.0), "ur": (0.75, -0.66), "right": (1.0, 0.0), "dr": (0.75, 0.66)}

# ---- nhịp (pixel game; trục y dương = xuống)
BOB = {"walk": (1.0, -1.0, 0.0), "run": (1.0, 0.0, -1.0)}        # thân trên nhún theo 3 khung của một bước
ARM = {"walk": 3.0, "run": 4.0}                                   # tay vung: bàn tay lên xuống (pixel)
ARM_OUT = {"walk": 1.0, "run": 1.0}                               # tay đưa về phía người xem thì dạt ra, tay kia thu vào
ELBOW = {"walk": (0.0, 0.0), "run": (2.0, 1.5)}                   # chạy: khuỷu gập, bàn tay kéo lên, kéo vào trong
TUCK = 1.0                                                        # vai và tay bên chân bước tới thụt vào (thân xoay)
HAIR = {"walk": 1.0, "run": 1.5}                                  # tóc đung đưa ngang, trễ nhịp
HEM = {"walk": 1.5, "run": 2.0}                                   # vạt áo lắc ngang, trễ nhịp
SWAY = {"walk": (-1, -1, 0, 1, 1, 0), "run": (-1, -1, 0, 1, 1, 0)}  # thân dồn sang chân trụ
STANCE = 1.0                                                      # đứng yên nhìn chéo: hai bàn chân lệch nhau chút
BREATH = (0, 0, 1, 1, 1, 0)                                       # đứng yên: vai và đầu nhô 1 px
HUNCH = 3.0                                                       # chạy nhìn trước/sau: đầu thấp xuống (pixel)
LAG = 1.5                                                         # vạt áo, tóc trễ nửa bước (khung)


class Marks:
    """Mốc cơ thể của một hướng, đo một lần trên dáng đứng."""

    def __init__(self, p: np.ndarray, d: str, opt: dict | None = None):
        opt = opt or {}
        m = solid(p)
        body, weapon = body_of(p, opt.get("lim"))
        self.weapon = weapon
        self.ax, self.top = core_of(m)
        self.h = BY - self.top
        b = body & (YY >= self.top)
        self.neck = neck_of(b, self.top)
        self.sh = self.neck + 0.05 * self.h                       # vai
        self.hip = self.top + 0.56 * self.h
        side = abs(FACE[d][0]) > 0.3
        # điểm xoay của chân: nhìn ngang/chéo xoay từ đùi cho sải rõ, nhìn trước/sau chỉ cần gập từ gối
        self.pivot = self.top + opt.get("pivot_side" if side else "pivot", 0.62 if side else 0.72) * self.h
        l, r = span(b)
        l, r = smooth(l, 3), smooth(r, 3)
        yc = int(self.neck + 0.16 * self.h)
        self.cx = float((l[yc] + r[yc]) / 2)                      # tâm ngực
        self.tw = float(max(3 * K, (r[yc] - l[yc]) / 2))          # nửa bề ngang ngực, gồm cả tay
        feet = (m & ~dilate(weapon, 2))[BY - 3 * K : BY]
        xs = np.nonzero(feet.any(0))[0]
        self.x0, self.x1 = (float(xs[0]), float(xs[-1])) if len(xs) else (self.ax - 4 * K, self.ax + 4 * K)
        self.fc = (self.x0 + self.x1) / 2
        self.fx, self.fy = FACE[d]


def _tri(f: int) -> float:
    """Vị trí chân A theo khung: +1 trước nhất (khung 0), −1 sau nhất (khung 3), đi thẳng đều giữa hai mốc."""
    return (1.0, 1 / 3, -1 / 3, -1.0, -1 / 3, 1 / 3)[f % 6]


def legs_mask(mk: Marks) -> np.ndarray:
    """Trọng số vùng chân (0..1): dưới gối, trong khoảng hai bàn chân, viền mềm."""
    cols = ramp(XX, mk.x0 - 2.0 * K, mk.x0 - 0.5 * K) * (1 - ramp(XX, mk.x1 + 0.5 * K, mk.x1 + 2.0 * K))
    return cols * ramp(YY, mk.pivot - 1.0 * K, mk.pivot + 1.0 * K)


def body_fields(mk: Marks, st: str, f: int):
    """Trường dời của thân khi đi/chạy nhìn trước hoặc sau (không tính chân): nhún, dồn sang chân trụ, cúi khi chạy,
    vung tay (chạy thì khuỷu gập), thân xoay, đầu nhún trễ, tóc và vạt áo đung đưa. Pixel khổ làm việc, ánh xạ ngược."""
    fy = mk.fy
    front_k = abs(fy)
    top, h, hip = mk.top, mk.h, mk.hip
    sub = f % 3
    ph = 2 * np.pi * f / 6
    DX = np.zeros(XX.shape)
    DY = np.zeros(XX.shape)
    t = (YY - top) / h
    planted = 1 - ramp(YY, BY - 5 * K, BY - 2 * K)                 # bàn chân không bị kéo theo vạt áo

    # 1. nhún: thân trên lên xuống, đùi co duỗi theo
    bob = BOB[st][sub]
    DY += bob * K * (1 - ramp(YY, hip, BY - 3 * K))

    if front_k > 0.3:
        DX += SWAY[st][f % 6] * K * (1 - ramp(YY, hip, BY - 3 * K)) * front_k

    # 2. chạy: cúi người (nhìn trước/sau thì nghiêng tới trước trông như đầu thấp xuống, thân ngắn lại).
    #    Đầu hạ nguyên khối, không bị bóp dẹt; phần nén lại là thân từ cổ xuống hông.
    if st == "run":
        DY += front_k * HUNCH * K * np.clip((hip - YY) / (hip - mk.neck), 0, 1)

    # 3. tay vung ngược chân: khung 0 chân A (trái màn hình) bước tới thì tay A đưa ra sau, tay B đưa tới.
    #    Tay đưa về phía người xem: bàn tay hạ xuống và dạt ra; tay kia nâng lên, thu vào sau hông.
    u = (XX - mk.cx) / mk.tw
    left = u < 0
    stop = 1 - ramp(YY, hip + 0.10 * h, hip + 0.20 * h)
    toward = 1.0 if fy >= 0 else -1.0                             # nhìn sau lưng: tay đưa tới là đi xa người xem
    fwd = np.where(left, -_tri(f), _tri(f))                       # tay bên này đang đưa tới (+) hay ra sau (−)
    near = fwd * toward                                           # +1: bàn tay về phía người xem
    w_arm = arm_weight(mk)
    DY += near * ARM[st] * K * w_arm
    DX += np.sign(u) * near * ARM_OUT[st] * K * w_arm
    up, inward = ELBOW[st]
    DY -= up * K * w_arm
    DX -= np.sign(u) * inward * K * w_arm

    # 4. thân xoay theo bước: vai và cả cánh tay bên chân đang bước tới thụt vào giữa
    w_tuck = front_k * ramp(YY, mk.sh - 0.10 * h, mk.sh - 0.02 * h) * stop * ramp(np.abs(u), 0.35, 0.60)
    step_a, step_b = max(_tri(f), 0.0), max(-_tri(f), 0.0)       # chân A / chân B đang ở phía trước bao nhiêu
    DX += TUCK * K * w_tuck * np.where(left, step_a, -step_b)

    # 5. đầu nhún theo thân nhưng trễ nửa bước (cổ co duỗi nhẹ)
    w_head = 1 - ramp(YY, mk.neck - 0.03 * h, mk.neck + 0.04 * h)
    late = np.interp((sub - LAG) % 3, [0, 1, 2, 3], list(BOB[st]) + [BOB[st][0]])
    DY += (late - bob) * K * w_head

    # 6. tóc đung đưa ngang trễ nhịp: tóc hai bên mặt; nhìn sau lưng thêm phần tóc xõa giữa lưng
    swing = np.sin(ph - 2 * np.pi * LAG / 6)
    side_hair = ramp(t, 0.04, 0.12) * (1 - ramp(t, 0.22, 0.28)) * ramp(np.abs(XX - mk.cx) / K, 3.5, 5.5)
    w_hair = side_hair
    if fy < 0:
        w_hair = np.maximum(w_hair, ramp(t, 0.10, 0.16) * (1 - ramp(t, 0.40, 0.48)) * (1 - ramp(np.abs(u), 0.40, 0.55)))
    DX += HAIR[st] * swing * K * w_hair * front_k

    # 7. vạt áo: theo thân nhưng trễ nửa bước, lắc ngang
    w_hem = ramp(t, 0.58, 0.76) * planted
    DY += (late - bob) * K * w_hem
    DX += HEM[st] * swing * K * w_hem * front_k
    return DX, DY


def leg_fields(mk: Marks, s: float, lift: float, base_dy: np.ndarray):
    """Trường dời của một chân. `s`: bàn chân lệch tới (+) hay lùi (−) theo hướng nhìn, `lift`: nhấc lên (pixel game).
    Gối gắn với thân (nhận nhún của thân), bàn chân phía xa máy quay nhích lên, bàn chân gần giữ mốc đất."""
    fx, fy = mk.fx, mk.fy
    t = ramp(YY, mk.pivot, BY - 2.0 * K)                          # 0 ở gối, 1 ở cả bàn chân
    far = max(s, 0.0) if fy < 0 else max(-s, 0.0)
    dx = s * fx * K * t
    dy = (-0.45 * abs(fy) * far - lift) * K * t
    return dx, dy + base_dy * (1 - t)


def arm_weight(mk: Marks) -> np.ndarray:
    """Vùng hai cánh tay (0..1) trên dáng đứng nhìn trước/sau: bên ngoài thân, từ vai xuống quá hông một chút."""
    u = np.abs(XX - mk.cx) / mk.tw
    return (abs(mk.fy) * ramp(u, 0.50, 0.88) * ramp(YY, mk.sh, mk.sh + 0.26 * mk.h)
            * (1 - ramp(YY, mk.hip + 0.10 * mk.h, mk.hip + 0.20 * mk.h)))


def _weapon_groups(weapon, body, arm):
    """Từng món vũ khí (mảnh nằm gần nhau gộp làm một: chuôi trên bàn tay và lưỡi dưới bàn tay là một thanh kiếm).
    -> (vùng dán, hàng, cột chỗ cầm). Chỗ cầm = đoạn sát thân nằm sâu nhất trong vùng cánh tay (bàn tay cầm ở đó);
    món không chạm tay (đeo sau lưng) lấy giữa đoạn sát thân."""
    lab, n = label(dilate(weapon, 4 * K))
    near_body = dilate(body & ~dilate(weapon, 2), 9)
    for i in range(1, n + 1):
        g = (lab == i) & dilate(weapon, 3)
        if not (g & weapon).any():
            continue
        yy, xx = np.nonzero(g & near_body)
        if not len(yy):
            yy, xx = np.nonzero(g)
        w = arm[yy, xx]
        if w.max() >= 0.3:
            k = w >= 0.8 * w.max()
            yy, xx = yy[k], xx[k]
        yield g, int(np.median(yy)), float(np.median(xx))


def _place_weapon(p, out, DX, DY, weapon, body, arm):
    """Mỗi món vũ khí dời nguyên khối theo chỗ bàn tay cầm, không bị uốn, không bị tách đôi. Không cho mũi vũ khí
    tụt xuống dưới bàn chân (nếu không, lúc dồn hình về mốc đất, cả người sẽ lơ lửng trên mũi giáo)."""
    rows = np.nonzero((body & ~dilate(weapon, 2)).any(1))[0]
    foot = int(rows[-1]) if len(rows) else BY
    for g, y0, x0 in _weapon_groups(weapon, body, arm):
        x0 = int(np.clip(x0, 0, WW - 1))
        low = int(np.nonzero(g.any(1))[0][-1])
        dy = min(float(DY[y0, x0]), max(0.0, foot - low - 2.0 * K))
        out = over(out, sample(p * dilate(g, 1)[..., None], XX - DX[y0, x0], YY - dy))
    return out


def _legs(p, bare, mk: Marks, DX, DY, legs):
    """Ghép thân và hai chân. Nhìn ngang/chéo: chân gần là chính nó, chân xa là bản sao sẫm vẽ phía sau.
    Nhìn trước/sau: bàn chân để yên (bỏ qua `legs`), chỉ đùi nhún theo thân; front_step nhấc chân sau khi thu nhỏ."""
    lw = legs_mask(mk)
    (sa, la), (sb, lb) = legs
    far = None
    if abs(mk.fx) > 0.3:
        ax_, ay_ = leg_fields(mk, sa, la, DY)
        bx_, by_ = leg_fields(mk, sb, lb, DY)
        src = bare * lw[..., None]
        src[..., :3] *= 0.70
        far = sample(src, XX - bx_, YY - by_)
    else:
        ax_, ay_ = leg_fields(mk, 0.0, 0.0, DY)
    LX = DX * (1 - lw) + ax_ * lw
    LY = DY * (1 - lw) + ay_ * lw
    out = sample(bare, XX - LX, YY - LY)
    if far is not None:
        out = over(out, far)
    return out, LX, LY


def pose(p: np.ndarray, mk: Marks, st: str, f: int, opt: dict | None = None) -> np.ndarray:
    """Một khung đi/chạy nhìn trước hoặc sau từ dáng đứng, chân để yên (front_step nhấc chân sau). -> ảnh khổ làm việc."""
    opt = opt or {}
    body, weapon = body_of(p, opt.get("lim"))
    bare = p.copy()
    bare[dilate(weapon, 2)] = 0
    DX, DY = body_fields(mk, st, f)
    # chân để yên: movement8_stride.front_step nhấc chân sau khi thu nhỏ (dời nguyên pixel, nét bàn chân không bị nhoè)
    out, LX, LY = _legs(p, bare, mk, DX, DY, [(0.0, 0.0), (0.0, 0.0)])
    if weapon.any():
        out = _place_weapon(p, out, LX, LY, weapon, body, arm_weight(mk))
    return out


def stand(p: np.ndarray, mk: Marks, opt: dict | None = None) -> np.ndarray:
    """Dáng đứng cho hàng đứng yên. Nhìn chéo: tách hai bàn chân ra một chút cho thấy rõ hai chân."""
    if not 0.3 < abs(mk.fx) < 0.9:
        return p
    opt = opt or {}
    body, weapon = body_of(p, opt.get("lim"))
    bare = p.copy()
    bare[dilate(weapon, 2)] = 0
    zero = np.zeros(XX.shape)
    out, LX, LY = _legs(p, bare, mk, zero, zero, [(STANCE, 0.0), (-STANCE, 0.0)])
    if weapon.any():
        out = _place_weapon(p, out, LX, LY, weapon, body, arm_weight(mk))
    return out


def breathe(p: np.ndarray, mk: Marks, f: int) -> np.ndarray:
    """Đứng yên: vai, ngực, đầu nhô lên 1 px theo nhịp thở; chân giữ nguyên."""
    b = BREATH[f % 6]
    if not b:
        return p
    w = 1 - ramp(YY, mk.sh + 0.12 * mk.h, mk.hip)
    return sample(p, XX, YY + b * K * w)
