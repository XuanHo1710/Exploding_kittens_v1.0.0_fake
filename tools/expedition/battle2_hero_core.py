"""Lõi vẽ của sheet tư thế thứ hai cho Anh Hùng: đọc khung cũ, nắn lưới, chấm lại thành điểm ảnh viền cứng.

Không chạy trực tiếp. Gọi qua battle2_hero.py, ví dụ:
    python3 tools/expedition/battle2_hero.py --only gustave_blade

Ảnh được giữ dưới dạng chỉ số bảng màu (0 = trong suốt) từ đầu tới cuối nên không bao giờ sinh màu mới hay viền mờ.
"""

from __future__ import annotations

import io
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
UNITS = ROOT / "database-astral-expedition" / "units"
CELL = 192
PAD = 48                    # khổ vẽ rộng hơn ô mỗi bên, cắt lại ở bước cuối
BIG = CELL + 2 * PAD
SUB = 3                     # mỗi điểm ảnh đích lấy 3×3 mẫu
UP = 4                      # ảnh nguồn phóng 4 lần bằng scale2x trước khi lấy mẫu


# ---------------------------------------------------------------- bảng màu

def load_sheet(path: Path):
    """-> (mảng chỉ số uint8, bảng màu float (n+1, 3)). Chỉ số 1 luôn là màu tối nhất."""
    px = np.array(Image.open(path).convert("RGBA"))
    op = px[..., 3] > 127
    cols = np.unique(px[op][:, :3], axis=0)
    lum = cols @ np.array([0.299, 0.587, 0.114])
    cols = cols[np.argsort(lum, kind="stable")]
    pal = np.vstack([[0, 0, 0], cols]).astype(int)
    key = (px[..., 0].astype(int) << 16) | (px[..., 1].astype(int) << 8) | px[..., 2]
    lut = {(int(c[0]) << 16) | (int(c[1]) << 8) | int(c[2]): i + 1 for i, c in enumerate(cols)}
    out = np.zeros(op.shape, np.uint8)
    for k, i in lut.items():
        out[op & (key == k)] = i
    return out, pal


def to_rgba(idx: np.ndarray, pal: np.ndarray) -> np.ndarray:
    out = np.zeros(idx.shape + (4,), np.uint8)
    out[..., :3] = pal[idx]
    out[..., 3] = np.where(idx > 0, 255, 0)
    out[idx == 0] = 0
    return out


def png_bytes(idx: np.ndarray, pal: np.ndarray) -> bytes:
    """PNG bảng màu, một ô trong suốt: nhỏ và luôn viền cứng."""
    im = Image.fromarray(idx, "P")
    flat = [int(v) for c in pal for v in c]
    im.putpalette(flat + [0] * (768 - len(flat)))
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True, transparency=0)
    return buf.getvalue()


# ---------------------------------------------------------------- mặt nạ

def poly_mask(points, shape=(CELL, CELL)) -> np.ndarray:
    im = Image.new("1", (shape[1], shape[0]))
    ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in points], fill=1, outline=1)
    return np.array(im)


def dilate(m: np.ndarray, n: int = 1) -> np.ndarray:
    for _ in range(n):
        o = m.copy()
        o[1:] |= m[:-1]
        o[:-1] |= m[1:]
        o[:, 1:] |= m[:, :-1]
        o[:, :-1] |= m[:, 1:]
        m = o
    return m


def label(m: np.ndarray):
    """Nhãn vùng liền 8 hướng, bằng lan truyền chỉ số nhỏ nhất."""
    h, w = m.shape
    big = h * w + 1
    lab = np.where(m, np.arange(h * w).reshape(h, w), big)
    while True:
        p = np.pad(lab, 1, constant_values=big)
        n = np.minimum.reduce([p[1 + dy : 1 + dy + h, 1 + dx : 1 + dx + w] for dy in (-1, 0, 1) for dx in (-1, 0, 1)])
        n = np.where(m, n, big)
        # nhảy cóc theo con trỏ cho nhanh
        flat = n.ravel()
        ok = flat < big
        flat2 = flat.copy()
        flat2[ok] = flat[flat[ok]]
        n = flat2.reshape(h, w)
        if np.array_equal(n, lab):
            return lab, big
        lab = n


def keep_big(m: np.ndarray, least: int = 24) -> np.ndarray:
    lab, big = label(m)
    ids, cnt = np.unique(lab[m], return_counts=True)
    good = ids[cnt >= least]
    return m & np.isin(lab, good)


# ---------------------------------------------------------------- phóng và lấy mẫu

def scale2x(a: np.ndarray) -> np.ndarray:
    p = np.pad(a, 1)
    c = p[1:-1, 1:-1]
    u, d, l, r = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    ok = (u != d) & (l != r)
    out = np.empty((a.shape[0] * 2, a.shape[1] * 2), a.dtype)
    out[0::2, 0::2] = np.where(ok & (l == u), l, c)
    out[0::2, 1::2] = np.where(ok & (u == r), r, c)
    out[1::2, 0::2] = np.where(ok & (l == d), l, c)
    out[1::2, 1::2] = np.where(ok & (d == r), r, c)
    return out


class Piece:
    """Một bộ phận: ảnh chỉ số cắt sát + lưới tam giác phủ phần đặc."""

    def __init__(self, idx: np.ndarray, step: int = 8, cover: int = 4):
        ys, xs = np.nonzero(idx)
        if len(ys) == 0:
            raise ValueError("bộ phận trống")
        pad = 2
        y0, y1, x0, x1 = max(0, ys.min() - pad), ys.max() + 1 + pad, max(0, xs.min() - pad), xs.max() + 1 + pad
        self.idx = idx[y0:y1, x0:x1]
        self.x0, self.y0 = int(x0), int(y0)
        self.cover = cover
        self.up = scale2x(scale2x(self.idx))
        h, w = self.idx.shape
        self.gx = np.unique(np.append(np.arange(0, w, step), w)).astype(float)
        self.gy = np.unique(np.append(np.arange(0, h, step), h)).astype(float)
        vx, vy = np.meshgrid(self.gx, self.gy)
        self.vert = np.stack([vx.ravel() + self.x0, vy.ravel() + self.y0], 1)      # toạ độ trong ô gốc
        nx = len(self.gx)
        tris = []
        for j in range(len(self.gy) - 1):
            for i in range(nx - 1):
                a = self.idx[int(self.gy[j]) : int(self.gy[j + 1]), int(self.gx[i]) : int(self.gx[i + 1])]
                if a.any():
                    k = j * nx + i
                    tris += [(k, k + 1, k + nx), (k + 1, k + nx + 1, k + nx)]
        self.tris = np.array(tris)


def raster(piece: Piece, dst: np.ndarray, pal_n: int, size: int = BIG, cover: int | None = None) -> np.ndarray:
    """Vẽ bộ phận đã nắn (dst = vị trí mới của từng đỉnh lưới) -> mảng chỉ số size×size."""
    s = SUB
    lo = np.floor(dst[piece.tris.ravel()].min(0)).astype(int) - 1
    hi = np.ceil(dst[piece.tris.ravel()].max(0)).astype(int) + 1
    x0, y0 = int(max(0, lo[0])), int(max(0, lo[1]))
    x1, y1 = int(min(size, hi[0])), int(min(size, hi[1]))
    out = np.zeros((size, size), np.uint8)
    if x1 <= x0 or y1 <= y0:
        return out
    buf = np.zeros(((y1 - y0) * s, (x1 - x0) * s), np.uint8)
    src = (piece.vert - [piece.x0, piece.y0]) * UP
    uh, uw = piece.up.shape
    for a, b, c in piece.tris:
        d = (dst[[a, b, c]] - [x0, y0]) * s - 0.5
        bx0, by0 = np.floor(d.min(0)).astype(int)
        bx1, by1 = np.ceil(d.max(0)).astype(int) + 1
        bx0, by0, bx1, by1 = max(0, bx0), max(0, by0), min(buf.shape[1], bx1), min(buf.shape[0], by1)
        if bx1 <= bx0 or by1 <= by0:
            continue
        e1, e2 = d[1] - d[0], d[2] - d[0]
        det = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(det) < 1e-6:
            continue
        gx = np.arange(bx0, bx1) - d[0, 0]
        gy = (np.arange(by0, by1) - d[0, 1])[:, None]
        u = (gx * e2[1] - gy * e2[0]) / det
        v = (gy * e1[0] - gx * e1[1]) / det
        ins = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001)
        if not ins.any():
            continue
        sa, sb, sc = src[a], src[b], src[c]
        sx = np.clip((sa[0] + u * (sb[0] - sa[0]) + v * (sc[0] - sa[0])).astype(int), 0, uw - 1)
        sy = np.clip((sa[1] + u * (sb[1] - sa[1]) + v * (sc[1] - sa[1])).astype(int), 0, uh - 1)
        val = piece.up[sy, sx]
        put = ins & (val > 0)
        sub = buf[by0:by1, bx0:bx1]
        sub[put] = val[put]
    h, w = y1 - y0, x1 - x0
    cells = buf.reshape(h, s, w, s).transpose(0, 2, 1, 3).reshape(h, w, s * s)
    solid = (cells > 0).sum(2)
    count = np.zeros((h, w, pal_n + 1), np.uint8)
    for k in range(s * s):
        np.put_along_axis(count, cells[..., k : k + 1], np.take_along_axis(count, cells[..., k : k + 1], 2) + 1, 2)
    count[..., 0] = 0
    best = count.argmax(2).astype(np.uint8)
    need = piece.cover if cover is None else cover
    best[solid < need] = 0
    out[y0:y1, x0:x1] = best
    return out


# ---------------------------------------------------------------- nắn theo chuỗi xương

def ang(v) -> float:
    return math.degrees(math.atan2(-v[1], v[0]))


def vec(deg: float, length: float = 1.0) -> np.ndarray:
    r = math.radians(deg)
    return np.array([math.cos(r) * length, -math.sin(r) * length])


def rot(p: np.ndarray, deg: float) -> np.ndarray:
    """xoay ngược chiều kim đồng hồ trên màn hình (trục y hướng xuống)."""
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    return np.stack([p[..., 0] * c + p[..., 1] * s, -p[..., 0] * s + p[..., 1] * c], -1)


def chain(vert: np.ndarray, src, dst, soft=6.0, lateral=1.0) -> np.ndarray:
    """Nắn đỉnh theo chuỗi xương src -> dst (cùng số khớp). soft: bề rộng vùng uốn ở mỗi khớp."""
    src = [np.asarray(p, float) for p in src]
    dst = [np.asarray(p, float) for p in dst]
    n = len(src) - 1
    softs = list(soft) if isinstance(soft, (list, tuple)) else [soft] * max(0, n - 1)
    # trọng số từng xương
    w_after = []
    for j in range(1, n):
        a = src[j] - src[j - 1]
        b = src[j + 1] - src[j]
        nrm = a / (np.linalg.norm(a) + 1e-6) + b / (np.linalg.norm(b) + 1e-6)
        nrm /= np.linalg.norm(nrm) + 1e-6
        q = (vert - src[j]) @ nrm
        t = np.clip((q + softs[j - 1]) / (2 * softs[j - 1]), 0, 1)
        w_after.append(t * t * (3 - 2 * t))
    out = np.zeros_like(vert)
    for i in range(n):
        s_ax = src[i + 1] - src[i]
        d_ax = dst[i + 1] - dst[i]
        ls, ld = np.linalg.norm(s_ax) + 1e-6, np.linalg.norm(d_ax) + 1e-6
        us, ud = s_ax / ls, d_ax / ld
        ns, nd = np.array([-us[1], us[0]]), np.array([-ud[1], ud[0]])
        rel = vert - src[i]
        along, side = rel @ us, rel @ ns
        along = along * (ld / ls)
        p = dst[i] + along[:, None] * ud + (side * lateral)[:, None] * nd
        w = np.ones(len(vert))
        if i > 0:
            w = w * w_after[i - 1]
        if i < n - 1:
            w = w * (1 - w_after[i])
        out += w[:, None] * p
    return out


def ik(hip, foot, l1: float, l2: float, bend: float = 1.0, stretch: float = 1.06):
    """Gối / khuỷu cho chuỗi hai đốt. bend > 0: khớp giữa lệch về bên phải hướng đi từ gốc tới ngọn."""
    hip, foot = np.asarray(hip, float), np.asarray(foot, float)
    d = foot - hip
    dist = float(np.linalg.norm(d)) + 1e-6
    total = (l1 + l2) * stretch
    if dist > total:
        foot = hip + d / dist * total
        d, dist = foot - hip, total
    k = max(1.0, dist / (l1 + l2 - 0.01))
    a, b = l1 * k, l2 * k
    x = (a * a - b * b + dist * dist) / (2 * dist)
    y = math.sqrt(max(0.0, a * a - x * x))
    u = d / dist
    n = np.array([u[1], -u[0]])            # bên phải màn hình khi xương chỉ xuống
    return hip + u * x + n * y * bend, foot


# ---------------------------------------------------------------- ghép và dọn

def over(base: np.ndarray, top: np.ndarray, edge: bool = False, dark: int = 1) -> np.ndarray:
    """Đặt top lên base. edge: kẻ một nét tối quanh top ở chỗ nó đè lên base, để tay chân tách khỏi thân."""
    m = top > 0
    if edge:
        ring = dilate(m) & ~m & (base > 0)
        base = np.where(ring, dark, base).astype(np.uint8)
    return np.where(m, top, base).astype(np.uint8)


def _shifts(a):
    p = np.pad(a, 1)
    return [p[1 + dy : p.shape[0] - 1 + dy, 1 + dx : p.shape[1] - 1 + dx] for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))]


def tidy(a: np.ndarray, dark: int = 1) -> np.ndarray:
    """Vá lỗ 1 điểm ảnh, bỏ điểm ảnh lẻ và mảnh vụn rời."""
    a = a.copy()
    for _ in range(2):
        n = _shifts(a)
        around = sum((x > 0).astype(int) for x in n)
        hole = (a == 0) & (around >= 4)
        if hole.any():
            st = np.stack([x[hole] for x in n])
            a[hole] = st.min(0)                                                    # lấy màu tối nhất kề bên
        lone = (a > 0) & (around == 0)
        a[lone] = 0
    return a
