"""Ghép bộ phận + đồ nghề thành khung xương cho từng người (cả trang phục).

Không chạy trực tiếp. Gọi qua battle2_hero.py.
"""

from __future__ import annotations

from functools import lru_cache

import numpy as np

from battle2_hero_fx import apply
from battle2_hero_gear import GEAR
from battle2_hero_parts import FRAMES, Part, Sheet, build_parts, cut, shift, take
from battle2_hero_jung import JUNG_FRAMES, JUNG_TABLES
from battle2_hero_rig import Rig

FRAMES.setdefault("bow", (2, 2))
VARIANTS = {
    "gustave_blade-charcoal-watch": "gustave_blade",
    "lyra_frostbow-ivory-recon": "lyra_frostbow",
    "celine_prism-violet-atelier": "celine_prism",
}


def sheet_path(uid: str, kind: str = "battle") -> str:
    return f"heroes/variants/{uid}-{kind}.png" if uid in VARIANTS else f"heroes/{uid}-{kind}.png"


@lru_cache(None)
def sheet(uid: str) -> Sheet:
    if uid == "jung_afterglow":
        return Sheet(sheet_path(uid), frames=JUNG_FRAMES)
    if uid == "gustave_blade":
        return Sheet(sheet_path(uid))
    return Sheet(sheet_path(uid), sheet("gustave_blade"))


def rig_for(uid: str) -> tuple[Rig, Sheet]:
    hero = VARIANTS.get(uid, uid)
    cfg = GEAR[hero]
    sh = sheet(uid)
    parts = build_parts(sh, cfg, JUNG_TABLES if uid == "jung_afterglow" else None)
    base = sheet(hero)

    def delta(fr):
        return (sh.off[fr][0] - base.off[fr][0], sh.off[fr][1] - base.off[fr][1])

    if "weapon" in cfg:
        fr, poly, joints, cover = cfg["weapon"]
        d = delta(fr)
        src = sh.frame(fr)
        parts["weapon"] = Part(take(src, cut(src, poly, d), 3, 0), shift(joints, d), cover=cover)
        if cfg.get("twin"):
            parts["weapon2"] = parts["weapon"]
    if "shield" in cfg:
        fr, poly, pivot = cfg["shield"]
        d = delta(fr)
        src = sh.frame(fr)
        parts["shield"] = Part(take(src, cut(src, poly, d)), shift([pivot], d))
        parts["arm_f"] = {}
        if "shieldf" in cfg:
            _, poly, pivot = cfg["shieldf"]
            parts["shieldf"] = Part(take(src, cut(src, poly, d)), shift([pivot], d))
    # nét ngăn giữa các bộ phận: màu tối hay gặp nhất trong chính tranh cũ, không phải đen tuyền
    lum = sh.pal @ [0.299, 0.587, 0.114]
    count = [int((sh.idx == i).sum()) if i and lum[i] < 75 else 0 for i in range(len(sh.pal))]
    dark = int(max(range(len(count)), key=lambda i: count[i]))
    # tone = (sáng, vừa) lấy từ chính vũ khí; tone2 = (tối, vừa) lấy từ áo, dùng cho bóng và tàn ảnh
    wpx = parts["weapon"].idx
    ids, cnt = np.unique(wpx[wpx > 0], return_counts=True)
    by = sorted((i for i, n in zip(ids, cnt) if n >= 4), key=lambda i: lum[i])
    tone = cfg.get("tone") or (int(by[-1]), int(by[len(by) * 2 // 3]))
    cloth = sorted(range(1, len(sh.pal)), key=lambda i: -int((sh.idx == i).sum()))[:5]
    mid = next(i for i in sorted(cloth, key=lambda i: lum[i]) if i != dark and lum[i] > lum[dark])
    cfg = {**cfg, "dark": dark, "tone": tone, "tone2": (dark, mid), "hook": apply}
    return Rig(parts, len(sh.pal) - 1, cfg), sh
