"""Đo và xem dáng đi 8 hướng của quái, thú, Gác Cổng, Trùm: bản sao lưu trước đợt 013 so với bản đang dùng.

Số đo cho mỗi hàng (hướng), lấy trung bình 8 hướng. "Hai khung liền nhau" tính cả khung 6 nối về khung 1.
    dáng  = số điểm ảnh đổi hình (có thành không, không thành có) giữa hai khung liền nhau;
    chân  = như "dáng" nhưng chỉ ở 1/3 dưới của hình (chân bước, bụng nhún);
    nhún  = lưng / đỉnh đầu lên xuống bao nhiêu px giữa 6 khung (trung vị đường viền trên ở nửa giữa thân);
    bay   = cả hình rời đất cao nhất bao nhiêu px (slime nảy, con bay nhấp nhô);
    sôi   = phần trăm điểm ảnh đổi màu mà không giải thích được bằng dời 1 px: hoa văn lăn tăn, cảm giác
            "ảnh đứng trượt đi". Càng thấp càng sạch.

Ví dụ (chạy từ gốc repo):
    python3 tools/expedition/movement8_foe_measure.py                       # cả 56 con, in bảng trước/sau
    python3 tools/expedition/movement8_foe_measure.py verdant_slime cow --png server/tmp/agent11/so-sanh.png
    python3 tools/expedition/movement8_foe_measure.py --group animals --dirs left,down --png server/tmp/agent11/thu.png
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OLD = ROOT / "server/tmp/backup-before-013/db/units"
NEW = ROOT / "database-astral-expedition/units"
GROUPS = ("monsters", "animals", "gatekeepers", "bosses")
DIRS = ("down", "dl", "left", "ul", "up", "ur", "right", "dr")


def units(groups=GROUPS):
    return [(g, p.name[: -len("-movement8.png")]) for g in groups for p in sorted((NEW / g).glob("*-movement8.png"))]


def load(base: Path, group: str, uid: str) -> np.ndarray:
    return np.array(Image.open(base / group / f"{uid}-movement8.png").convert("RGBA"))


def frames(sheet: np.ndarray, row: int) -> list:
    c = sheet.shape[1] // 6
    return [sheet[row * c : (row + 1) * c, f * c : (f + 1) * c] for f in range(6)]


def _key(t: np.ndarray) -> np.ndarray:
    k = t.astype(np.uint32)
    return np.where(t[..., 3] > 0, (k[..., 0] << 24) | (k[..., 1] << 16) | (k[..., 2] << 8) | 255, 0)


def _grow(m: np.ndarray) -> np.ndarray:
    p = np.pad(m, 1)
    h, w = m.shape
    out = np.zeros_like(m)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            out |= p[1 + dy : 1 + dy + h, 1 + dx : 1 + dx + w]
    return out


def _near(prev: np.ndarray, cur: np.ndarray) -> np.ndarray:
    """Điểm ảnh của `cur` có màu trùng với một điểm trong ô 3×3 quanh nó ở khung `prev`."""
    ok = np.zeros(cur.shape, bool)
    p = np.pad(prev, 1)
    h, w = cur.shape
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ok |= p[1 + dy : 1 + dy + h, 1 + dx : 1 + dx + w] == cur
    return ok


def row_stats(cells: list) -> tuple:
    keys = [_key(t) for t in cells]
    masks = [t[..., 3] > 0 for t in cells]
    h, w = masks[0].shape
    lows = np.array([np.where(m.any(0), h - 1 - m[::-1].argmax(0), -1) for m in masks])
    tops = np.array([np.where(m.any(0), m.argmax(0), h) for m in masks])
    g = int(lows.max())
    shape, legs, boil = [], [], []
    for f in range(6):
        q = (f + 1) % 6
        moved = masks[q] ^ masks[f]
        shape.append(int(moved.sum()))
        legs.append(int(moved[g - (g - int(tops.min())) // 3 :].sum()))
        both = masks[f] & masks[q]
        boil.append((both & ~_near(keys[f], keys[q])).sum() / max(1, both.sum()))
    xs = np.nonzero(np.array(masks).any(0).any(0))[0]
    c0, c1 = xs[0] + (xs[-1] - xs[0]) // 4, xs[-1] - (xs[-1] - xs[0]) // 4
    mid = [np.median(t[c0 : c1 + 1][t[c0 : c1 + 1] < h]) for t in tops]
    air = g - lows.max(1)
    return float(np.mean(shape)), float(np.mean(legs)), float(np.ptp(mid)), float(air.max()), 100 * float(np.mean(boil))


ROWS = list(range(8))


def stats(sheet: np.ndarray) -> np.ndarray:
    return np.array([row_stats(frames(sheet, r)) for r in ROWS])


def fmt(name: str, o, n) -> str:
    return (f"{name} | {o[0]:4.0f} -> {n[0]:4.0f} | {o[1]:4.0f} -> {n[1]:4.0f} | {o[2]:3.1f} -> {n[2]:4.1f} | "
            f"{o[3]:3.1f} -> {n[3]:4.1f} | {o[4]:4.1f} -> {n[4]:4.1f}")


def table(items) -> list:
    out = []
    head = f"{'nhóm':11s} {'con':26s} | {'dáng px':>11s} | {'chân px':>11s} | {'nhún px':>10s} | {'bay px':>10s} | {'sôi %':>11s}"
    out.append(head)
    out.append("-" * len(head))
    tot = []
    for g, uid in items:
        o = stats(load(OLD, g, uid)).mean(0) if (OLD / g / f"{uid}-movement8.png").exists() else None
        n = stats(load(NEW, g, uid)).mean(0)
        o = n * np.nan if o is None else o
        tot.append((o, n))
        out.append(fmt(f"{g:11s} {uid:26s}", o, n))
    out.append("-" * len(head))
    for g in GROUPS:
        sel = [t for (gg, _), t in zip(items, tot) if gg == g]
        if not sel:
            continue
        o = np.nanmean([s[0] for s in sel], 0)
        n = np.mean([s[1] for s in sel], 0)
        out.append(fmt(f"{g:11s} {'(trung bình ' + str(len(sel)) + ' con)':26s}", o, n))
    return out


def strip(sheet: np.ndarray, row: int, scale: int) -> Image.Image:
    c = sheet.shape[1] // 6
    im = Image.fromarray(sheet[row * c : (row + 1) * c])
    return im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)


def preview(items, dirs, scale: int, out: Path, old=True):
    tiles = []
    for g, uid in items:
        new = load(NEW, g, uid)
        prev = load(OLD, g, uid) if old and (OLD / g / f"{uid}-movement8.png").exists() else None
        for d in dirs:
            r = DIRS.index(d)
            tiles.append((f"{uid} {d}", strip(prev, r, scale) if prev is not None else None, strip(new, r, scale), new.shape[1] // 6))
    w = max(t[2].width for t in tiles)
    gap, lab = 6, 12
    cols = 2 if old else 1
    h = sum(t[2].height + lab for t in tiles) + gap
    img = Image.new("RGBA", (w * cols + gap * (cols + 1), h), (84, 116, 84, 255))
    pen = ImageDraw.Draw(img)
    y = gap
    for name, o, n, cell in tiles:
        pen.text((gap, y), name + ("   old | new" if cols == 2 else ""), fill=(255, 255, 230, 255))
        for c, im in enumerate([o, n] if cols == 2 else [n]):
            x = gap + c * (w + gap)
            foot = (58 if cell == 64 else 87) * scale
            for f in range(6):
                pen.rectangle((x + f * cell * scale, y + lab, x + (f + 1) * cell * scale - 1, y + lab + cell * scale - 1), outline=(70, 100, 72, 255))
                pen.line((x + f * cell * scale + 2, y + lab + foot, x + (f + 1) * cell * scale - 3, y + lab + foot), fill=(50, 70, 52, 255))
            if im is not None:
                img.alpha_composite(im, (x, y + lab))
        y += n.height + lab
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    print(out, img.size)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--group", action="append", default=[])
    ap.add_argument("--png", type=Path, help="xuất ảnh so sánh cũ | mới")
    ap.add_argument("--dirs", default="down,dl,left,ul,up")
    ap.add_argument("--scale", type=int, default=3)
    ap.add_argument("--no-old", action="store_true")
    ap.add_argument("--out", type=Path, help="ghi bảng ra file")
    ap.add_argument("--old", type=Path, default=ROOT / "server/tmp/backup-before-013/db/units", help="thư mục units bản cũ")
    ap.add_argument("--new", type=Path, default=ROOT / "database-astral-expedition/units", help="thư mục units bản mới")
    ap.add_argument("--rows", default="", help="chỉ đo các hướng này, ví dụ dl,dr")
    a = ap.parse_args()
    globals().update(OLD=a.old, NEW=a.new)
    if a.rows:
        ROWS[:] = [DIRS.index(d) for d in a.rows.split(",")]
    items = [u for u in units(tuple(a.group) or GROUPS) if not a.ids or u[1] in a.ids]
    if not items:
        raise SystemExit("không có con nào khớp")
    if a.png:
        preview(items, [d for d in a.dirs.split(",") if d], a.scale, a.png, not a.no_old)
        return 0
    lines = table(items)
    print("\n".join(lines))
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
