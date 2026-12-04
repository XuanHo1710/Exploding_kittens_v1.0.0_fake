"""Đo dáng đi trên sheet 8 hướng (ô 64 px), so bản cũ với bản mới.

    độ dang chân = bề ngang phần có hình ở 2 hàng điểm ảnh thấp nhất của hình (mũi chân trước tới gót chân sau),
                   lấy khung lớn nhất trong 6 khung (lúc sải rộng nhất). Bỏ qua mảnh hẹp hơn 3 px (mũi kiếm, gậy chạm đất).
    độ nghiêng   = hướng ngang/chéo: tâm đầu lệch về phía trước so với tâm bàn chân (px, trung bình 6 khung);
                   hướng xuống/lên: đỉnh đầu thấp hơn lúc đứng bao nhiêu px (cúi người tới trước).
    rung đầu     = (hướng ngang/chéo, đi và chạy) tâm đầu xê dịch ngang bao nhiêu px giữa 6 khung (lớn nhất − nhỏ nhất).
    sôi đầu      = (hướng ngang/chéo) bao nhiêu % điểm ảnh vùng đầu đổi màu giữa hai khung liền nhau (đã khớp chỗ đầu).

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/movement8_measure.py                       # 13 Anh Hùng, bản sao lưu trước đợt so với bundle
    python3 tools/expedition/movement8_measure.py --new /tmp/m8 gustave_blade
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from movement8_core import dilate, label, opening

ROOT = Path(__file__).resolve().parents[2]
DIRS = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")
FX = (0, -1, -1, -1, 0, 1, 1, 1)
HEROES = ("aurelia_eclipse bastian_aegis celine_prism corvus_night gustave_blade ignis_valkyrie jung_afterglow kestrel_dune "
          "lumina_chrono lyra_frostbow marina_abyss nereus_tide seraph_glacier").split()


def cells(sheet: np.ndarray, row: int):
    return [sheet[row * 64 : (row + 1) * 64, f * 64 : (f + 1) * 64, 3] > 0 for f in range(6)]


def head_top(m: np.ndarray) -> int:
    """Hàng đỉnh đầu: hai hàng liền nhau rộng ít nhất 7 px, chỉ tính khối người chính. Gậy, cần câu, chiếc đèn
    treo đầu gậy (chỉ nối với người qua cây gậy mảnh) không được tính là đầu."""
    lab, n = label(opening(m, 1))
    if n:
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 0
        m = m & dilate(lab == int(area.argmax()), 1)
    w = m.sum(1)
    for y in range(63):
        if w[y] >= 7 and w[y + 1] >= 7:
            return y
    return int(np.nonzero(m.any(1))[0][0])


def _runs(v: np.ndarray, min_w: int = 2) -> list:
    """Các đoạn liền (đầu, cuối) rộng >= min_w của một hàng bool."""
    out, x = [], 0
    while x < len(v):
        if v[x]:
            e = x
            while e + 1 < len(v) and v[e + 1]:
                e += 1
            if e - x + 1 >= min_w:
                out.append((x, e))
            x = e + 1
        else:
            x += 1
    return out


def spread(m: np.ndarray) -> int:
    ys = np.nonzero(m.any(1))[0]
    low = int(ys[-1])
    r = _runs(m[low - 1 : low + 1].any(0), 3)                    # bàn chân rộng >= 3 px; mũi kiếm, gậy, giáo thì không
    return int(r[-1][1] - r[0][0] + 1) if r else 0


def lean_side(m: np.ndarray, fx: int) -> float:
    top = head_top(m)
    ys = np.nonzero(m.any(1))[0]
    low = int(ys[-1])
    hx = np.nonzero(m[top : top + 8])[1].mean()
    fxs = np.nonzero(m[low - 3 : low + 1])[1].mean()
    return float((hx - fxs) * fx)


def _key(c: np.ndarray) -> np.ndarray:
    k = c.astype(np.uint32)
    return np.where(c[..., 3] > 0, (k[..., 0] << 24) | (k[..., 1] << 16) | (k[..., 2] << 8) | 255, 0)


def head_motion(sheet: np.ndarray, row: int) -> tuple[float, float]:
    """(rung đầu px, sôi đầu %) của một hàng."""
    tiles = [sheet[row * 64 : (row + 1) * 64, f * 64 : (f + 1) * 64] for f in range(6)]
    marks = []
    for t in tiles:
        m = t[..., 3] > 0
        top = head_top(m)
        marks.append((top, float(np.median(np.nonzero(m[top : top + 8])[1]))))
    xs = [hx for _, hx in marks]
    diff = []
    for f in range(6):
        g = (f + 1) % 6
        bands = []
        for i in (f, g):
            top, hx = marks[i]
            c = int(round(hx))
            pad = np.zeros((80, 80, 4), np.uint8)
            pad[8:72, 8:72] = tiles[i]
            bands.append(_key(pad[top + 8 : top + 19, c + 2 : c + 15]))
        a, b = bands
        used = (a > 0) | (b > 0)
        diff.append(float(((a != b) & used).sum()) / max(1, int(used.sum())))
    return float(max(xs) - min(xs)), 100.0 * float(np.mean(diff))


def measure(sheet: np.ndarray) -> dict:
    out = {}
    for d, name in enumerate(DIRS):
        idle_top = float(np.median([head_top(m) for m in cells(sheet, d)]))
        for s, st in ((1, "walk"), (2, "run")):
            cs = cells(sheet, s * 8 + d)
            sp = max(spread(m) for m in cs)
            if FX[d]:
                ln = float(np.mean([lean_side(m, FX[d]) for m in cs]))
            else:
                ln = float(np.median([head_top(m) for m in cs])) - idle_top
            out[(name, st)] = (sp, ln) + (head_motion(sheet, s * 8 + d) if FX[d] else (0.0, 0.0))
    return out


def find(base: Path, uid: str) -> Path:
    for cat in ("heroes", "heroes/variants", "npcs"):
        p = base / cat / f"{uid}-movement8.png"
        if p.exists():
            return p
    raise SystemExit(f"không thấy {uid} trong {base}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--old", type=Path, default=ROOT / "server/tmp/backup-before-013/db/units")
    ap.add_argument("--new", type=Path, default=ROOT / "database-astral-expedition/units")
    ap.add_argument("--out", type=Path, help="ghi bảng đầy đủ ra file")
    a = ap.parse_args()
    lines, bad = [], []
    agg = {}
    for uid in a.ids or HEROES:
        o = measure(np.array(Image.open(find(a.old, uid)).convert("RGBA")))
        n = measure(np.array(Image.open(find(a.new, uid)).convert("RGBA")))
        for d in DIRS:
            (ows, owl, owj, owb), (ors, orl, orj, orb) = o[(d, "walk")], o[(d, "run")]
            (nws, nwl, nwj, nwb), (nrs, nrl, nrj, nrb) = n[(d, "walk")], n[(d, "run")]
            lines.append(f"{uid:16s} {d:5s} | dang đi {ows:2d}->{nws:2d}  dang chạy {ors:2d}->{nrs:2d} | nghiêng đi {owl:5.1f}->{nwl:5.1f}  chạy {orl:5.1f}->{nrl:5.1f}")
            if nws < ows or nrs < ors:
                bad.append(f"{uid} {d}: sải ngắn hơn bản cũ ({ows}/{ors} -> {nws}/{nrs})")
            if nrl < orl - 0.25:
                bad.append(f"{uid} {d}: chạy nghiêng ít hơn bản cũ ({orl:.1f} -> {nrl:.1f})")
            if nrl <= nwl:
                bad.append(f"{uid} {d}: chạy không nghiêng hơn đi ({nwl:.1f} / {nrl:.1f})")
            g = agg.setdefault(d, [[] for _ in range(12)])
            for i, v in enumerate((ows, nws, ors, nrs, owl, nwl, orl, nrl, (owj + orj) / 2, (nwj + nrj) / 2, (owb + orb) / 2, (nwb + nrb) / 2)):
                g[i].append(v)
    text = "\n".join(lines)
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text(text + "\n\nVI PHẠM:\n" + ("\n".join(bad) or "không có") + "\n")
    print(f"trung bình {len(a.ids or HEROES)} đơn vị theo hướng (cũ -> mới):")
    print("hướng  | dang đi     dang chạy   | nghiêng đi    nghiêng chạy  | rung đầu px  sôi đầu %")
    for d in DIRS:
        g = [float(np.mean(v)) for v in agg[d]]
        tail = f" | {g[8]:4.1f}->{g[9]:4.1f}   {g[10]:4.1f}->{g[11]:4.1f}" if d not in ("down", "up") else ""
        print(f"{d:6s} | {g[0]:4.1f}->{g[1]:4.1f}  {g[2]:4.1f}->{g[3]:4.1f}  | {g[4]:5.1f}->{g[5]:5.1f}  {g[6]:5.1f}->{g[7]:5.1f}{tail}")
    print(f"vi phạm: {len(bad)}")
    for b in bad[:40]:
        print("  " + b)
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
