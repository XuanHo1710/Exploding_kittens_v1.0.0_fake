"""Dựng sheet tư thế thứ hai của 7 Trùm, 20 Gác Cổng, 17 quái, 12 thú: units/<loại>/<id>-battle2.png.
Trùm: ô 256, 6 cột × 20 hàng. Còn lại: ô 192, 6 cột × 8 hàng. Cùng đầu vào thì ra đúng từng byte.

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/battle2_foe.py                                      # vẽ tất cả
    python3 tools/expedition/battle2_foe.py --only vulcan_titan,gale_wolf        # vẽ vài con
    python3 tools/expedition/battle2_foe.py --check                              # kiểm tra, không ghi
    python3 tools/expedition/battle2_foe.py --only yeti --preview server/tmp/agent5  # ảnh xem thử phóng to 2 lần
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

from battle2_foe_animals import ALL as ANIMALS  # noqa: E402
from battle2_foe_boreal import Boreal  # noqa: E402
from battle2_foe_core import BUNDLE, POSE_ROWS_BOSS, POSE_ROWS_FOE, ROOT  # noqa: E402
from battle2_foe_gate import ALL as GATE  # noqa: E402
from battle2_foe_khepri import Khepri  # noqa: E402
from battle2_foe_leviathan import Leviathan  # noqa: E402
from battle2_foe_monsters import ALL as MONSTERS  # noqa: E402
from battle2_foe_nocturne import Nocturne  # noqa: E402
from battle2_foe_seraphina import Seraphina  # noqa: E402
from battle2_foe_sylvan import Sylvan  # noqa: E402
from battle2_foe_species_a import ALL as SPECIES_A  # noqa: E402  đợt 014: 8 loài mới vùng 1–4 (agent A)
from battle2_foe_variants import ALL as VARIANTS  # noqa: E402  đợt 014: 14 biến thể quái (agent C)
from battle2_foe_species_b import ALL as SPECIES_B  # noqa: E402  đợt 014: 6 loài mới vùng 5–7 (agent B)
from battle2_foe_vulcan import Vulcan  # noqa: E402

BOSSES = [Sylvan, Boreal, Khepri, Leviathan, Vulcan, Nocturne, Seraphina]
UNITS = {c.uid: (k, c) for k, g in (("bosses", BOSSES), ("gatekeepers", GATE), ("monsters", MONSTERS), ("animals", ANIMALS)) for c in g}
UNITS.update({c.uid: ("monsters", c) for c in VARIANTS})
UNITS.update({c.uid: ("monsters", c) for c in SPECIES_A})
UNITS.update({c.uid: ("monsters", c) for c in SPECIES_B})
MIN_FRAME, MIN_ROW = 0.10, 0.25                              # mức khác nhau tối thiểu giữa hai khung cạnh, hai hàng cạnh


def path_of(uid):
    return BUNDLE / "units" / UNITS[uid][0] / f"{uid}-battle2.png"


def sheet(uid):
    """-> (mảng chỉ số cả sheet, bảng màu)"""
    u = UNITS[uid][1]()
    return np.vstack([np.hstack(r) for r in u.build()]), u.pal


def png(idx, pal):
    """PNG bảng màu 8 bit: chỉ số 0 trong suốt, còn lại đục hẳn nên viền luôn cứng."""
    used = np.unique(idx)
    used = used[used > 0]
    lut = np.zeros(256, np.uint8)
    lut[used] = np.arange(1, len(used) + 1)
    im = Image.fromarray(lut[idx], "P")
    im.putpalette([0, 0, 0] + [int(v) for j in used for v in pal.rgb[j]])
    b = io.BytesIO()
    im.save(b, "PNG", transparency=0, optimize=True, compress_level=9)
    return b.getvalue()


def diff(a, b):
    return float((a != b).sum()) / max(1, int(((a > 0) | (b > 0)).sum()))


def problems(uid, idx):
    """Lỗi hình của một sheet: sai cỡ, ô trống, hai khung cạnh hay hai hàng cạnh quá giống."""
    kind = UNITS[uid][0]
    n, rows = (256, POSE_ROWS_BOSS) if kind == "bosses" else (192, POSE_ROWS_FOE)
    if idx.shape != (n * len(rows), n * 6):
        return [f"sai cỡ {idx.shape[1]}×{idx.shape[0]}"]
    out = []
    cell = lambda r, c: idx[r * n:r * n + n, c * n:c * n + n]
    for r, name in enumerate(rows):
        for c in range(6):
            if (cell(r, c) > 0).sum() < 0.01 * n * n:
                out.append(f"{name}{c} trống")
        for c in range(5):
            if diff(cell(r, c), cell(r, c + 1)) < MIN_FRAME:
                out.append(f"{name}{c}-{c + 1} quá giống")
        if r:
            d = np.mean([diff(cell(r - 1, c), cell(r, c)) for c in range(6)])
            if d < MIN_ROW:
                out.append(f"hàng {rows[r - 1]}/{name} quá giống ({d:.2f})")
    return out


def job(uid):
    idx, pal = sheet(uid)
    return uid, png(idx, pal), problems(uid, idx)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="các id, cách nhau bằng dấu phẩy")
    ap.add_argument("--check", action="store_true", help="không ghi: dựng lại, so từng byte với file đang có và soát lỗi hình")
    ap.add_argument("--preview", help="thư mục ghi ảnh xem thử (nền xám, phóng 2 lần) thay vì ghi vào kho")
    ap.add_argument("--jobs", type=int, default=2, choices=(1, 2))
    a = ap.parse_args()
    ids = a.only.split(",") if a.only else list(UNITS)
    bad = [i for i in ids if i not in UNITS]
    if bad:
        ap.error(f"không có id: {bad}; có: {', '.join(UNITS)}")
    wrong = total = 0
    with ProcessPoolExecutor(a.jobs) as pool:
        for uid, data, err in pool.map(job, ids):
            p = path_of(uid)
            total += len(data)
            if a.preview:
                im = Image.open(io.BytesIO(data)).convert("RGBA")
                bg = Image.new("RGBA", im.size, (86, 104, 112, 255))
                bg.alpha_composite(im)
                bg.resize((bg.width * 2, bg.height * 2), Image.NEAREST).convert("RGB").save(Path(a.preview) / f"foe2_{uid}.png")
            elif a.check:
                if not (p.exists() and p.read_bytes() == data):
                    err = [*err, "khác file đang có"]
            else:
                p.write_bytes(data)
            wrong += bool(err)
            print(("LỖI " if err else "ok  ") + f"{uid}  {len(data) // 1024} KB" + (f"  {err}" if err else ""), flush=True)
    print(f"{len(ids)} sheet, {total / 1048576:.2f} MB, {wrong} sheet có lỗi; gốc {ROOT.name}")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
