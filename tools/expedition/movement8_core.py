"""Phần dùng chung cho sheet 8 hướng: tách nền, cắt khung, co giãn, biến dạng, thu nhỏ về ô game.

Không chạy trực tiếp. Gọi qua build_movement8.py, ví dụ:
    python3 tools/expedition/build_movement8.py gustave_blade
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = ROOT / "database-astral-expedition"
REDRAW = BUNDLE / "art-source" / "motion" / "redraw"
DIRS = ("down", "down_left", "left", "up_left", "up", "up_right", "right", "down_right")

K = 3                      # một pixel game = K pixel ở khổ làm việc
CELL = 64
FOOT = 58                  # hàng pixel ngay dưới bàn chân (chân nằm ở hàng 57)
WW, WH = 100 * K, 84 * K   # khổ làm việc rộng hơn ô để không cắt vũ khí
CX, BY = WW // 2, 76 * K   # tâm ngang và mốc chân ở khổ làm việc

LEVELS = np.array([c * 255 // 31 for c in range(32)])


# ------------------------------------------------------------------ nhãn vùng liền nhau


def label(mask: np.ndarray):
    """Nhãn vùng 8-liền kề. Trả về (nhãn, số vùng); nhãn 0 là nền."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    parent = [0]

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    prev = []
    padded = np.zeros(w + 2, np.int8)
    for y in range(h):
        padded[1:-1] = mask[y]
        d = np.diff(padded)
        starts = np.nonzero(d == 1)[0]
        ends = np.nonzero(d == -1)[0]
        cur = []
        j = 0
        for s, e in zip(starts.tolist(), ends.tolist()):
            lid = 0
            while j < len(prev) and prev[j][1] < s:
                j += 1
            k = j
            while k < len(prev) and prev[k][0] <= e:
                r = find(prev[k][2])
                if lid == 0:
                    lid = r
                elif r != lid:
                    lo, hi = min(lid, r), max(lid, r)
                    parent[hi] = lo
                    lid = lo
                k += 1
            if lid == 0:
                lid = len(parent)
                parent.append(lid)
            lab[y, s:e] = lid
            cur.append((s, e, lid))
        prev = cur
    remap = np.zeros(len(parent), np.int32)
    ids = {}
    for i in range(1, len(parent)):
        r = find(i)
        remap[i] = ids.setdefault(r, len(ids) + 1)
    return remap[lab], len(ids)


def dilate(m: np.ndarray, n: int = 1) -> np.ndarray:
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def erode(m: np.ndarray, n: int = 1) -> np.ndarray:
    return ~dilate(~m, n)


def opening(m: np.ndarray, n: int) -> np.ndarray:
    return dilate(erode(m, n), n) & m


# ------------------------------------------------------------------ tách nền hồng


def key_source(im: Image.Image, purple=False) -> np.ndarray:
    """Ảnh gốc nền hồng -> RGBA float (0..1) đã sạch viền hồng và bóng hồng dưới chân."""
    px = np.array(im.convert("RGB")).astype(np.int32)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    mn = np.minimum(r, b)
    bg = (r > 185) & (b > 185) & (g * 2.2 < mn) & (np.abs(r - b) < 70)
    if purple:                                # nhân vật có mảng hồng tím: lỗ nhỏ nằm kín bên trong không phải nền
        lab, n = label(bg)
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 0
        ids = lab.ravel()
        pure = [np.bincount(ids, v.ravel(), n + 1) / np.maximum(area, 1) for v in (r, g, b)]
        bg = ((area > 260) | ((area >= 6) & (pure[0] > 236) & (pure[1] < 34) & (pure[2] > 226)))[lab] & bg
    weak = ((r > 140) & (b > 140) & (g < 125) & (np.abs(r - b) < 80)) | ((r > 190) & (b > 190) & (g < 165) & (np.abs(r - b) < 50))
    for _ in range(2):
        bg |= dilate(bg) & weak
    rgb = px.astype(np.float64)
    for _ in range(2):
        edge = dilate(bg) & ~bg
        t = np.clip((mn - g) / 250.0, 0, 1)
        pink = edge & (mn - g > 22) & (np.abs(r - b) < 90)
        bg |= pink & (t > 0.42)
        fix = pink & (t <= 0.42)
        for ch, m in enumerate((255.0, 0.0, 255.0)):
            c = rgb[..., ch]
            c[fix] = np.clip((c[fix] - t[fix] * m) / (1 - t[fix]), 0, 255)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        mn = np.minimum(r, b)
    # vệt hồng kẹt trong tóc, kẽ tay: bỏ sắc hồng, giữ độ tối (bỏ qua nhân vật vốn màu tím)
    if purple is True:
        hot = ~bg & (r > 190) & (b > 180) & (g < 80)
        for ch in (0, 2):
            rgb[..., ch] = np.where(hot, rgb[..., ch] * 0.45 + g * 0.2, rgb[..., ch])
    if not purple:
        pink = ~bg & (mn - g > 55) & (np.abs(r - b) < 60) & (g * 2.0 < mn)
        for ch in (0, 2):
            rgb[..., ch] = np.where(pink, np.minimum(rgb[..., ch], g + 22), rgb[..., ch])
    out = np.zeros(px.shape[:2] + (4,), np.float64)
    out[..., :3] = rgb / 255.0
    out[..., 3] = ~bg
    out[bg] = 0
    return out


# ------------------------------------------------------------------ cắt khung


def split_grid(src: np.ndarray, cols: int, rows: int):
    """Gom vùng liền thành cols*rows nhân vật. Trả về dict[(hàng, cột)] -> RGBA cắt sát + gốc toạ độ."""
    mask = src[..., 3] > 0
    lab, n = label(mask)
    H, W = mask.shape
    area = np.bincount(lab.ravel(), minlength=n + 1)
    area[0] = 0
    ys, xs = np.nonzero(mask)
    ls = lab[ys, xs]
    cx = np.bincount(ls, xs, n + 1) / np.maximum(area, 1)
    cy = np.bincount(ls, ys, n + 1) / np.maximum(area, 1)
    order = np.argsort(-area)[: cols * rows]
    by_y = sorted(order.tolist(), key=lambda i: cy[i])
    main = {}
    for r in range(rows):
        band = sorted(by_y[r * cols : (r + 1) * cols], key=lambda i: cx[i])
        for c, i in enumerate(band):
            main[(r, c)] = i
    boxes = {}
    for key, i in main.items():
        yy, xx = np.nonzero(lab == i)
        boxes[key] = (xx.min(), yy.min(), xx.max() + 1, yy.max() + 1)
    owner = {i: key for key, i in main.items()}
    groups = {key: [i] for key, i in main.items()}
    for i in range(1, n + 1):
        if i in owner or area[i] < 4:
            continue
        best, bd = None, 12.0
        for key, (x0, y0, x1, y1) in boxes.items():
            dx = max(x0 - cx[i], cx[i] - x1, 0)
            dy = max(y0 - cy[i], cy[i] - y1, 0)
            if max(dx, dy) < bd:
                best, bd = key, max(dx, dy)
        if best:
            groups[best].append(i)
    out = {}
    for key, ids in groups.items():
        m = np.isin(lab, ids)
        yy, xx = np.nonzero(m)
        x0, y0, x1, y1 = xx.min(), yy.min(), xx.max() + 1, yy.max() + 1
        piece = src[y0:y1, x0:x1].copy()
        piece[~m[y0:y1, x0:x1]] = 0
        out[key] = piece
    return out


def drop_shade(piece: np.ndarray) -> np.ndarray:
    """Bỏ bóng đổ hồng sẫm dưới chân: loang từ nền, chỉ qua pixel hồng thuần, dừng ở viền tối của nhân vật."""
    h = piece.shape[0]
    z = h - max(6, round(h * 0.16))
    sub = piece[z:]
    r, g, b = sub[..., 0] * 255, sub[..., 1] * 255, sub[..., 2] * 255
    mn = np.minimum(r, b)
    shade = (mn - g > 40) & (np.abs(r - b) < 48) & (g < 70) & (mn > 55) & (g * 3.2 < mn)
    bg = sub[..., 3] == 0
    ring = np.pad(bg, 1, constant_values=True)
    for _ in range(60):
        grow = dilate(ring)[1:-1, 1:-1] & shade & ~ring[1:-1, 1:-1]
        if not grow.any():
            break
        ring[1:-1, 1:-1] |= grow
    sub[ring[1:-1, 1:-1]] = 0
    # vệt hồng kẹt giữa hai chân
    pink = (mn - g > 70) & (np.abs(r - b) < 60) & (sub[..., 3] > 0)
    for c in range(3):
        sub[..., c] = np.where(pink, np.minimum(sub[..., c], sub[..., 1] + 0.06), sub[..., c])
    return piece


def drop_ground_lines(piece: np.ndarray) -> np.ndarray:
    """Bỏ bóng đổ và vạch đen mỏng sát đất hai bên bàn chân."""
    piece = drop_shade(piece)
    ys = np.nonzero((piece[..., 3] > 0).sum(1) >= 2)[0]
    piece = piece[: ys[-1] + 1]
    for _ in range(2):
        m = piece[..., 3] > 0
        h, w = m.shape
        zone = max(5, round(h * 0.075))
        low = m[h - zone :]
        run = np.zeros(w, int)                       # bề dày của mảng thấp nhất trong mỗi cột
        done = np.zeros(w, bool)
        for y in range(zone - 1, -1, -1):
            run += low[y] & ~done
            done |= (run > 0) & ~low[y]
        lum = piece[h - zone :, :, :3].max(2)
        dark = np.array([lum[:, x][low[:, x]].max() if low[:, x].any() else 1 for x in range(w)]) < 0.42
        thin = done & ((run <= 3) | ((run <= 6) & dark))
        sub = piece[h - zone :]
        for x in np.nonzero(thin)[0]:
            yy = np.nonzero(low[:, x])[0][-1]
            sub[yy - run[x] + 1 : yy + 1, x] = 0
        ys = np.nonzero((piece[..., 3] > 0).sum(1) >= 3)[0]
        piece = piece[: ys[-1] + 1]
    ys = np.nonzero((piece[..., 3] > 0).sum(1) >= 3)[0]
    xs = np.nonzero((piece[..., 3] > 0).any(0))[0]
    return piece[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1]


# ------------------------------------------------------------------ khổ làm việc


def premul(a: np.ndarray) -> np.ndarray:
    p = a.copy()
    p[..., :3] *= a[..., 3:4]
    return p


def unpremul(p: np.ndarray) -> np.ndarray:
    a = p.copy()
    al = np.maximum(p[..., 3:4], 1e-6)
    a[..., :3] = np.where(p[..., 3:4] > 1e-4, p[..., :3] / al, 0)
    return a


def sample(p: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Lấy mẫu song tuyến trên ảnh nhân sẵn alpha; ngoài ảnh là trong suốt."""
    h, w = p.shape[:2]
    x = np.clip(x, -2, w + 1)
    y = np.clip(y, -2, h + 1)
    x0 = np.floor(x).astype(int)
    y0 = np.floor(y).astype(int)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]

    def at(yi, xi):
        ok = (xi >= 0) & (xi < w) & (yi >= 0) & (yi < h)
        v = p[np.clip(yi, 0, h - 1), np.clip(xi, 0, w - 1)]
        return v * ok[..., None]

    return (at(y0, x0) * (1 - fx) + at(y0, x0 + 1) * fx) * (1 - fy) + (at(y0 + 1, x0) * (1 - fx) + at(y0 + 1, x0 + 1) * fx) * fy


def resize_premul(p: np.ndarray, nw: int, nh: int) -> np.ndarray:
    chans = [np.array(Image.fromarray(p[..., i].astype(np.float32), "F").resize((nw, nh), Image.Resampling.BICUBIC)) for i in range(4)]
    out = np.stack(chans, -1).astype(np.float64)
    out = np.clip(out, 0, 1)
    out[..., :3] = np.minimum(out[..., :3], out[..., 3:4])
    return out


def to_work(piece: np.ndarray, sx: float, sy: float, anchor_x: float) -> np.ndarray:
    """Đặt khung lên khổ làm việc: mốc chân ở BY, anchor_x (theo khung gốc) ở CX. Nhân sẵn alpha."""
    h, w = piece.shape[:2]
    nw, nh = max(1, round(w * sx)), max(1, round(h * sy))
    small = resize_premul(premul(piece), nw, nh)
    out = np.zeros((WH, WW, 4))
    x = round(CX - anchor_x * sx)
    y = BY - nh
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(WW, x + nw), min(WH, y + nh)
    out[y0:y1, x0:x1] = small[y0 - y : y1 - y, x0 - x : x1 - x]
    return out


def grid():
    yy, xx = np.mgrid[0:WH, 0:WW].astype(np.float64)
    return xx, yy


def over(top: np.ndarray, under: np.ndarray) -> np.ndarray:
    return top + under * (1 - top[..., 3:4])


def span(mask: np.ndarray):
    """Trái, phải (loại trừ) của từng hàng; hàng trống là nan."""
    h, w = mask.shape
    any_ = mask.any(1)
    l = np.where(any_, mask.argmax(1), np.nan).astype(float)
    r = np.where(any_, w - mask[:, ::-1].argmax(1), np.nan).astype(float)
    return l, r


def smooth(v: np.ndarray, n: int) -> np.ndarray:
    """Làm trơn mảng 1 chiều (bỏ qua nan, kéo dài hai đầu)."""
    idx = np.arange(len(v))
    ok = ~np.isnan(v)
    if not ok.any():
        return v
    f = np.interp(idx, idx[ok], v[ok])
    if n <= 0:
        return f
    k = np.hanning(2 * n + 3)[1:-1]
    k /= k.sum()
    return np.convolve(np.pad(f, n, mode="edge"), k, mode="valid")


# ------------------------------------------------------------------ bảng màu


def snap555(c: np.ndarray) -> np.ndarray:
    idx = np.clip(np.floor((c * 31 + 127) / 255).astype(int), 0, 31)
    return LEVELS[idx]


def _lab(c: np.ndarray) -> np.ndarray:
    """RGB 0..255 -> không gian gần Oklab (đủ để so màu)."""
    v = np.clip(c / 255.0, 0, 1) ** 2.2
    m1 = np.array([[0.4122, 0.5363, 0.0515], [0.2119, 0.6807, 0.1074], [0.0883, 0.2817, 0.6300]])
    m2 = np.array([[0.2105, 0.7936, -0.0041], [1.9780, -2.4286, 0.4506], [0.0259, 0.7828, -0.8087]])
    lms = np.cbrt(v @ m1.T)
    return lms @ m2.T


def build_palette(samples: np.ndarray, n: int, keep: np.ndarray | None = None, pull: float = 0.0) -> np.ndarray:
    """k-means tất định (khởi tạo theo độ sáng). `keep`: bảng màu game cũ; `pull`: kéo màu mới về màu cũ gần nhất."""
    u, cnt = np.unique(samples.astype(int), axis=0, return_counts=True)
    lab = _lab(u.astype(float))
    w = np.sqrt(cnt.astype(float))
    # khởi tạo: chọn lần lượt điểm xa nhất (có trọng số)
    cent = [lab[np.argmax(w)]]
    d = ((lab - cent[0]) ** 2).sum(1)
    for _ in range(n - 1):
        i = int(np.argmax(d * w))
        cent.append(lab[i])
        d = np.minimum(d, ((lab - lab[i]) ** 2).sum(1))
    cent = np.array(cent)
    for _ in range(14):
        dist = ((lab[:, None] - cent[None]) ** 2).sum(2)
        a = dist.argmin(1)
        for k in range(n):
            s = a == k
            if s.any():
                cent[k] = (lab[s] * w[s, None]).sum(0) / w[s].sum()
    dist = ((lab[:, None] - cent[None]) ** 2).sum(2)
    a = dist.argmin(1)
    pal = []
    for k in range(n):
        s = a == k
        if s.any():
            pal.append((u[s] * w[s, None]).sum(0) / w[s].sum())
    pal = np.array(pal)
    if keep is not None and pull > 0:
        near = keep[((_lab(pal)[:, None] - _lab(keep)[None]) ** 2).sum(2).argmin(1)]
        pal = pal * (1 - pull) + near * pull
    pal = np.unique(snap555(pal), axis=0)
    return pal.astype(float)


# ------------------------------------------------------------------ thu nhỏ về ô game

OUTLINE = np.array([27.0, 23.0, 38.0])


def shrink(p: np.ndarray, thr: float = 0.5) -> np.ndarray:
    """Khổ làm việc -> 1/K, alpha 0/1, màu float 0..255. Giữ viền tối và nét sắc."""
    h, w = WH // K, WW // K
    blk = p.reshape(h, K, w, K, 4).transpose(0, 2, 1, 3, 4).reshape(h, w, K * K, 4)
    cov = blk[..., 3].mean(2)
    a = cov >= thr
    col = unpremul(blk.mean(2))[..., :3] * 255
    # mẫu giữa ô rõ nét hơn trung bình: trộn để bớt nhoè
    mid = unpremul(blk[:, :, (K * K) // 2])[..., :3] * 255
    mid_ok = blk[:, :, (K * K) // 2, 3:4] > 0.6
    col = np.where(mid_ok, col * 0.45 + mid * 0.55, col)
    edge = a & ~erode(a)
    lum = (blk[..., :3] * np.array([0.3, 0.59, 0.11])).sum(-1) + (1 - blk[..., 3]) * 9
    order = np.argsort(lum, axis=2)[:, :, : max(2, K)]
    dark = np.take_along_axis(unpremul(blk)[..., :3], order[..., None], axis=2).mean(2) * 255
    col = np.where(edge[..., None], dark * 0.8 + col * 0.2, col)
    out = np.zeros((h, w, 4))
    out[..., :3] = np.clip(col, 0, 255)
    out[..., 3] = a
    out[~a] = 0
    return out


def despeck(rgba: np.ndarray, min_area: int = 6) -> np.ndarray:
    """Xoá chấm lẻ và lấp lỗ một pixel."""
    a = rgba[..., 3] > 0
    lab, n = label(a)
    if n > 1:
        area = np.bincount(lab.ravel(), minlength=n + 1)
        area[0] = 10**6
        kill = (area < min_area)[lab] & a
        rgba[kill] = 0
        a = rgba[..., 3] > 0
    p = np.pad(a, 1)
    hole = ~a & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    for y, x in zip(*np.nonzero(hole)):
        rgba[y, x, :3] = np.minimum(rgba[y - 1, x, :3], rgba[y, x - 1, :3])
        rgba[y, x, 3] = 1
    return rgba


def quantize(rgba: np.ndarray, pal: np.ndarray) -> np.ndarray:
    a = rgba[..., 3] > 0
    out = np.zeros(rgba.shape[:2] + (4,), np.uint8)
    if a.any():
        c = rgba[a][:, :3]
        near = ((_lab(c)[:, None] - _lab(pal)[None]) ** 2 * np.array([1.0, 1.6, 1.6])).sum(2).argmin(1)
        out[a, :3] = pal[near].astype(np.uint8)
        out[a, 3] = 255
    return out


def crop_cell(img: np.ndarray, cell: int = CELL, foot: int = FOOT):
    """Cắt ô từ ảnh đã thu nhỏ (tâm CX/K, mốc chân BY/K). Trả về (ô, số pixel bị cắt)."""
    x0 = CX // K - cell // 2
    y0 = BY // K - foot
    h, w = img.shape[:2]
    out = np.zeros((cell, cell) + img.shape[2:], img.dtype)
    sx0, sy0 = max(0, x0), max(0, y0)
    sx1, sy1 = min(w, x0 + cell), min(h, y0 + cell)
    out[sy0 - y0 : sy1 - y0, sx0 - x0 : sx1 - x0] = img[sy0:sy1, sx0:sx1]
    lost = int((img[..., 3] > 0).sum() - (out[..., 3] > 0).sum())
    return out, lost


def settle(rgba: np.ndarray) -> np.ndarray:
    """Đẩy hình lên/xuống để hàng pixel chân thấp nhất đúng mốc BY/K - 1."""
    ys = np.nonzero((rgba[..., 3] > 0).any(1))[0]
    if not len(ys):
        return rgba
    d = BY // K - 1 - ys[-1]
    return np.roll(rgba, d, axis=0) if d else rgba


def to_image(cells, cell: int = CELL) -> Image.Image:
    """Danh sách hàng, mỗi hàng 6 ô uint8 -> sheet."""
    rows = [np.concatenate(r, axis=1) for r in cells]
    return Image.fromarray(np.concatenate(rows, axis=0), "RGBA")
