"""Ngôn ngữ ngắn để viết dáng: mỗi khung là một chuỗi "khoá=giá trị", khung sau thừa hưởng khung trước trong cùng hàng.

Không chạy trực tiếp. Gọi qua battle2_hero.py. Ví dụ một khung:
    "t=ext s=air x=84 y=8 L=20 N=10/20 W=15 F=200/190 n=34/0/0 b=-40/0/20 S=8"
Khung "~" là khung giữa của khung trước và khung sau ("~.3" = lệch 30% từ khung trước).
"""

from __future__ import annotations

import math

KEYS = {
    "t": "top", "s": "skirt", "L": "lean", "A": "arch", "H": "head", "S": "sway", "P": "pel", "X": "flare", "N": "an", "F": "af",
    "W": "wp", "V": "wp2", "n": "ln", "b": "lb", "o": "order", "ws": "ws", "vs": "ws2", "kn": "kn", "kf": "kf", "sp": "spin",
    "pv": "pivot", "sh": "sh", "hr": "hair", "wh": "whole", "bd": "bend", "sq": "squash", "dx": "dx",
}
ONCE = {"order", "spin", "pivot", "whole", "bend", "squash", "hair", "fx", "dx", "sh"}       # chỉ có hiệu lực trong khung ghi nó
TEXT = {"top", "skirt", "order", "whole"}


def value(key, raw):
    if key in TEXT:
        return raw
    if raw == "-":
        return "-" if key == "sh" else None
    if "/" in raw:
        return tuple(float(v) for v in raw.split("/"))
    return float(raw)


def one(text, prev):
    o = {k: v for k, v in prev.items() if k not in ONCE}
    x, y = o.get("w", (88, 0))
    fx = []
    for tok in text.split():
        k, _, raw = tok.partition("=")
        if k == "x":
            x = float(raw)
        elif k == "y":
            y = float(raw)
        elif k == "fx":
            name, _, rest = raw.partition(":")
            fx.append((name, *parse_fx(name, rest)))
        else:
            o[KEYS[k]] = value(KEYS[k], raw)
    o["w"] = (x, y)
    if fx:
        o["fx"] = fx
    return o


def parse_fx(name, rest):
    if name == "whip":                                # whip:40,30,10  hoặc whip:40,30,10@14
        pts, _, seg = rest.partition("@")
        return [[float(v) for v in pts.split(",")], float(seg) if seg else 12.0]
    if name == "ghost":                               # ghost:-10,0,0,2;-20,0,1,4
        return [[tuple(int(v) for v in g.split(",")) for g in rest.split(";")]]
    if name == "bow":                                 # bow:nock / bow:rest / bow:pull (chưa lắp tên)
        return {"nock": [True, True], "pull": [True, False], "rest": [False, False], "": [False, False]}[rest]
    return [float(v) for v in rest.split(",") if v]


def mix(a, b, t):
    if a is None or b is None or isinstance(a, str) or isinstance(b, str):
        return a
    if isinstance(a, tuple):
        if not isinstance(b, tuple) or len(a) != len(b):
            return a
        return tuple(mix(p, q, t) for p, q in zip(a, b))
    return a + (b - a) * t


def row(base, frames):
    """-> 6 dáng đầy đủ khoá."""
    keyed = {}
    prev = dict(base)
    for i, f in enumerate(frames):
        if isinstance(f, str) and f.startswith("~"):
            continue
        prev = {**{k: v for k, v in prev.items() if k not in ONCE}, **f} if isinstance(f, dict) else one(f, prev)
        keyed[i] = prev
    out = []
    for i, f in enumerate(frames):
        if i in keyed:
            out.append(keyed[i])
            continue
        lo = max(k for k in keyed if k < i)
        hi = min((k for k in keyed if k > i), default=lo)
        head = f[1:].split(" ", 1)
        t = float(head[0]) if head[0] else (i - lo) / (hi - lo)
        a, b = keyed[lo], keyed[hi]
        o = {}
        for k in a:
            o[k] = mix(a[k], b.get(k, a[k]), t) if k not in ONCE else a[k]
        for k in ("order",):
            if k in a:
                o[k] = a[k]
        o.pop("fx", None)
        if len(head) > 1:
            o = one(head[1], o)
        out.append(o)
    assert len(out) == 6, len(out)
    return out


# ---------------------------------------------------------------- nhịp chạy dùng chung công thức, khác tham số

LEG = [  # (x theo sải, nhấc theo gối, chúi mũi chân)
    (1.00, 0.10, -14), (0.22, 0.0, 0), (-0.92, 0.12, 44), (-0.98, 0.85, 70), (-0.05, 0.95, 48), (0.86, 0.55, 8),
]


def run(stride=38, knee=26, lean=24, y=6, bounce=4, x=88, top="lunge2", skirts=("air", "crouch", "lunge2"), sway=(0, 6, 10, 2, 6, 10),
        an=((-80, -30), 26), af=((215, 240), 30), wp=(40, 8), wp2=None, head=-8, arch=0, kickup=1.0, phase=0, order="", nod=2, extra=None, bend=10):
    """an/af: ((góc cánh tay, góc cẳng tay), biên độ). wp: (góc giữa, biên độ)."""
    out = []
    for i in range(6):
        p = (i + phase) % 6
        q = (p + 3) % 6
        swing = math.cos(p / 6 * 2 * math.pi)                 # +1 = chân gần ra trước -> tay gần ra sau
        hop = [0, 1, -0.4][p % 3]
        o = {
            "top": top, "skirt": skirts[i % len(skirts)], "w": (x + swing * 1.5, y + hop * bounce), "lean": lean + hop * nod, "head": head - hop * nod,
            "arch": arch, "sway": sway[i],
            "ln": (LEG[p][0] * stride + 4, LEG[p][1] * knee * (kickup if p == 3 else 1), LEG[p][2]),
            "lb": (LEG[q][0] * stride + 1, LEG[q][1] * knee * (kickup if q == 3 else 1), LEG[q][2]),
        }
        (u, f), amp = an
        o["an"] = (u - swing * amp, f - swing * (amp + bend))
        if af:
            (u, f), amp = af
            o["af"] = (u + swing * amp, f + swing * (amp + bend))
        else:
            o["af"] = None
        o["wp"] = wp[0] - swing * wp[1] if wp else None
        if wp2:
            o["wp2"] = wp2[0] + swing * wp2[1]
        o["order"] = order
        if extra:
            o.update(extra[i])
        out.append(o)
    return out
