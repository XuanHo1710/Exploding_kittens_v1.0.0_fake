"""Dựng sheet đi lại 8 hướng (units/<loại>/<id>-movement8.png) từ tranh 4 hướng sẵn có. Tất định, chỉ dùng Pillow + numpy.

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/build_movement8.py                    # tất cả
    python3 tools/expedition/build_movement8.py gustave_blade      # một đơn vị
    python3 tools/expedition/build_movement8.py --group npcs       # một nhóm
    python3 tools/expedition/build_movement8.py --check            # dựng lại và so với file đang có
"""

from __future__ import annotations

import argparse
import io
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

from movement8_core import BUNDLE, REDRAW, to_image  # noqa: E402
import movement8_rig  # noqa: E402
import movement8_foe_anim  # noqa: E402  dáng đi có hồn cho quái, thú, Gác Cổng, Trùm (agent 11, đợt 013)
import movement8_foe_rig  # noqa: E402
from movement8_beast import BEASTS, build_beast  # noqa: E402
from movement8_boss import BOSSES, CELL as BOSS_CELL, build_boss  # noqa: E402
from movement8_human import build_human, build_walker  # noqa: E402
from movement8_npc import NPCS, build_npc  # noqa: E402

UNITS = BUNDLE / "units"

# Chỉnh riêng từng Anh Hùng. Khoá: T = chiều cao (pixel game), states = hàng nào trong tranh gốc dùng cho hướng nào,
# dl/ul/ur/dr = tuỳ chọn cho từng hướng chéo (xem movement8_human.diag).
# weapon: "S" = vũ khí lấy theo mặt bên, "F" = theo cánh tay phía xa của mặt trước/sau; lim_* = chỗ tách vũ khí khỏi thân.
def lim(l, r=99):
    return {"lim_s": (l, r)}


NO_ARM = {"far_arm": False}
FAR = {"weapon": "F"}
HEROES = {
    "gustave_blade": {"dl": {**FAR, **lim(9)}, "ul": {**FAR, **lim(9)}},
    "aurelia_eclipse": {
        "states": {"idle": [0, 2, 3, (7, [0, 0, 0, 0, 0, 0])], "walk": [4, 5, 6, 7]},
        "dl": {**FAR, **lim(7)}, "ul": {**FAR, **lim(7)}, "dr": {**lim(8), "far_leg": 0}, "ur": lim(8),
    },
    "bastian_aegis": {
        "all": {"lim_f": (11, 11), "lim_b": (11, 11)},
        "dl": {**NO_ARM, **lim(9)}, "dr": {**NO_ARM, **lim(9)},
        "ul": {**FAR, **lim(9), "near_piece": 9, "lim_b": (11, 14)}, "ur": {**lim(9), "far_keep": True},
    },
    "celine_prism": {
        "dl": {**NO_ARM, **lim(7), "lim_f": (99, 11, 0)}, "ul": {**NO_ARM, **lim(7), "lim_b": (99, 11, 0)},
        "dr": {**NO_ARM, "lim_s": (7, 99, 3.5, 0.66), "lim_f": (11, 99, 0)}, "ur": {"lim_s": (7, 99, 3.5, 0.66), "lim_b": (11, 99, 0)},
    },
    "corvus_night": {"purple": True, "dl": {**NO_ARM, **lim(8)}, "ul": {**NO_ARM, **lim(8)}, "dr": {**NO_ARM, **lim(8)}, "ur": lim(8)},
    "ignis_valkyrie": {
        "dl": {**lim(99, 13), "lim_f": (99, 12, 0)}, "ul": {**FAR, **lim(99, 14), "erase": 3, "lim_b": (99, 12, 0)},
        "dr": {**NO_ARM, **lim(8), "lim_f": (12, 99, 0)}, "ur": {**lim(8), "lim_b": (12, 99, 0)},
    },
    "jung_afterglow": {"dl": FAR, "ul": FAR},
    "kestrel_dune": {"dl": {**FAR, **lim(8)}, "ul": {**FAR, **lim(8)}, "dr": lim(8), "ur": lim(8)},
    "lumina_chrono": {"purple": True, "run_down": {"lim": (8, 99, 0)}, "dl": {**NO_ARM, **lim(7)}, "ul": {**NO_ARM, **lim(7)}, "dr": lim(7), "ur": lim(7)},
    "lyra_frostbow": {
        "states": {"idle": [0, (5, [5, 5, 5, 5, 5, 5]), 2, 3], "walk": [4, 5, 6, 7]},
        "dl": {"far_leg": 0}, "ul": {**NO_ARM, "far_leg": 0}, "dr": {**NO_ARM, **lim(9)}, "ur": lim(9),
    },
    "marina_abyss": {},
    "nereus_tide": {"dl": {**NO_ARM, **lim(7)}, "ul": {**NO_ARM, **lim(7)}, "dr": {**NO_ARM, **lim(7)}, "ur": lim(7)},
    "seraph_glacier": {"dl": {**FAR, **lim(8)}, "ul": {**FAR, **lim(8)}, "dr": lim(8), "ur": {**NO_ARM, **lim(8)}},
}
SOURCES = {}


def old_palette(rel: str):
    p = UNITS / rel
    if not p.exists():
        return None
    px = np.array(Image.open(p).convert("RGBA")).reshape(-1, 4)
    return np.unique(px[px[:, 3] > 0][:, :3], axis=0).astype(float)


def hero(uid: str):
    src = REDRAW / SOURCES.get(uid, f"{uid}-movement-source.png")
    sheet, lost = build_human(Image.open(src), HEROES[uid], old_palette(f"heroes/{uid}-movement.png"))
    return "heroes", uid, to_image(sheet), lost


VARIANTS = ("celine_prism-violet-atelier", "gustave_blade-charcoal-watch", "lyra_frostbow-ivory-recon")
VARIANT_CFG: dict = {"celine_prism-violet-atelier": {"purple": True}}


def variant(uid: str):
    base = uid.split("-")[0]
    cfg = {**HEROES[base], **VARIANT_CFG.get(uid, {})}
    sheet, lost = build_human(Image.open(REDRAW / "variants" / f"{uid}-movement-source.png"), cfg, old_palette(f"heroes/variants/{uid}-movement.png"))
    return "heroes/variants", uid, to_image(sheet), lost


GATEKEEPERS = ("abyss_serpent aurora_archon_left aurora_archon_right cinder_drake coral_warden dune_scorpio eclipse_judge forge_executioner "
               "frost_golem gale_wolf glacier_lancer kraken_spawn luna_kitsune magma_automaton meadow_stag mirage_raider moss_sentinel "
               "night_stalker snow_prowler sun_ushabti").split()
ANIMALS = "chicken cow desert_camel horse mountain_goat rabbit red_fox reef_crab sea_turtle sheep snow_owl wild_boar".split()
# hai tướng gác cửa hợp với cách ghép mặt trước + mặt bên như Anh Hùng; số còn lại dùng movement8_beast
WALKERS = {
    "eclipse_judge": {"dl": {**NO_ARM, **lim(9)}, "ul": {**NO_ARM, "weapon_dx": 3.0}, "dr": {**NO_ARM, **lim(9)}, "ur": {"weapon_dx": 3.0}},
    "glacier_lancer": {"nudge": {"left": 1}, "front": NO_ARM, "back": NO_ARM, "ul": {"lim_b": (99, 9, 0), "weapon_dx": 4.2}, "ur": {"lim_b": (9, 99, 0), "weapon_dx": 4.2}},
}


def foe(cat: str, uid: str):
    old = np.array(Image.open(UNITS / cat / f"{uid}-movement.png").convert("RGBA"))
    move = Image.open(REDRAW / f"{uid}-movement-source.png")
    if uid in WALKERS:
        sheet, lost = build_walker(move, dict(WALKERS[uid]), old)
    else:
        sheet, lost = build_beast(move, Image.open(REDRAW / f"{uid}-battle-source.png"), dict(BEASTS.get(uid, {})), old)
    return cat, uid, to_image(movement8_foe_anim.animate_unit(uid, sheet)), lost


def gatekeeper(uid):
    return foe("gatekeepers", uid)


def animal(uid):
    return foe("animals", uid)


def monster(uid):
    unit = movement8_rig.bu.UNITS_BY_ID[uid]
    if unit.get("derive"):  # đợt 014: biến thể của thú vẽ tay, đổi màu từ sheet 8 hướng của thú gốc
        return "monsters", uid, unit["derive"](unit, "movement8"), 0
    sheet, lost = movement8_foe_rig.build_rig(uid)
    return "monsters", uid, to_image(sheet), lost


def boss(uid):
    sheet, lost = build_boss(uid, BOSSES[uid])
    return "bosses", uid, to_image(movement8_foe_anim.animate_unit(uid, sheet), BOSS_CELL), lost


def npc(uid):
    im, lost = build_npc(uid)
    return "npcs", uid, im, lost


JOBS = {("heroes", u): (hero, u) for u in HEROES}
JOBS.update({("heroes", u): (variant, u) for u in VARIANTS})
JOBS.update({("gatekeepers", u): (gatekeeper, u) for u in GATEKEEPERS})
JOBS.update({("animals", u): (animal, u) for u in ANIMALS})
JOBS.update({("monsters", u): (monster, u) for u in movement8_rig.ids()})
JOBS.update({("bosses", u): (boss, u) for u in BOSSES})
JOBS.update({("npcs", u): (npc, u) for u in NPCS})


def run(key):
    fn, uid = JOBS[key]
    cat, name, im, lost = fn(uid)
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return cat, name, buf.getvalue(), im.size, lost


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="*", help="id đơn vị; bỏ trống = tất cả")
    ap.add_argument("--group", action="append", default=[], help="heroes, gatekeepers, monsters, animals, bosses, npcs")
    ap.add_argument("--jobs", type=int, default=2, help="số tiến trình")
    ap.add_argument("--out", type=Path, default=UNITS)
    ap.add_argument("--check", action="store_true", help="không ghi, chỉ so với file đang có")
    ap.add_argument("--no-manifest", action="store_true")
    a = ap.parse_args()
    keys = [k for k in JOBS if (not a.ids or k[1] in a.ids) and (not a.group or k[0] in a.group)]
    unknown = set(a.ids) - {k[1] for k in JOBS}
    if unknown:
        ap.error("không có id: " + ", ".join(sorted(unknown)))
    rels, bad = [], []
    with ProcessPoolExecutor(max_workers=min(a.jobs, max(1, len(keys)))) as ex:
        for cat, name, data, size, lost in ex.map(run, keys):
            rel = f"{cat}/{name}-movement8.png"
            path = a.out / rel
            if a.check:
                if not path.exists() or path.read_bytes() != data:
                    bad.append(rel)
                continue
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            rels.append(f"units/{rel}")
            print(rel, size, f"CẮT {lost}px" if lost else "", flush=True)
    if a.check:
        print("khớp hết" if not bad else "lệch: " + ", ".join(bad))
        return 1 if bad else 0
    if a.out == UNITS and not a.no_manifest:
        from manifest_patch import patch

        print("manifest:", patch(rels))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
