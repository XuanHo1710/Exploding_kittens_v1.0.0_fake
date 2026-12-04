"""Sửa bước chân ở cỡ ảnh game (sau khi thu nhỏ, trước khi cắt ô 64 px). Mọi phép đều dời nguyên pixel, không nội suy.

Hướng ngang và chéo (`steady`): giữ nguyên dáng chân, thân, độ nghiêng của khung tranh gốc, chỉ chữa rung:
    1. dời cả khung theo chiều ngang cho đầu đứng yên một chỗ giữa 6 khung (neo lại sau bước 3);
    2. khi đi: khung nào cao/thấp vọt hơn 2 px so với cả hàng thì thêm/bớt một hàng điểm ảnh ở eo (bàn chân không rời đất);
    3. chống "sôi" ở vùng đầu (tranh gốc mỗi khung vẽ lại mặt, tóc một kiểu): giữ đường viền của từng khung,
       tô lòng đầu theo một khung mẫu (khung giống các khung khác nhất); điểm ảnh chỉ nhấp nháy ở một khung,
       hoặc đa số khung (>= 4/6) cùng một màu, thì theo số đông;
    4. tóc gáy, khăn choàng, đuôi áo phía sau lưng phất ra sau / thu về 1 px, trễ nửa bước (`_trail`);
    5. chạy: trong mỗi bước, khung đầu cao nhất là khung bay, cả người nhấc 1 px.

Hướng xuống và lên (`front_step`): khung dựng từ dáng đứng (movement8_gait), chân để yên; ở đây nhấc từng chân luân phiên:
    bàn chân giữ nguyên nét, dời lên; ống chân phía trên bị nén lại (gối gập). Một vòng 6 khung = hai bước:
    khung 0: chân A chạm đất, chân B kiễng gót      khung 3: ngược lại      (khung chạm đất: hai bàn chân dạt ra 1 px)
    khung 1: chân B nhấc cao nhất                     khung 4: chân A nhấc cao nhất
    khung 2: chân B hạ dần (chạy: khung bay)          khung 5: chân A hạ dần (chạy: khung bay)
Chân A là chân bên trái màn hình. Tất định, chỉ dùng numpy.
"""

from __future__ import annotations

import numpy as np

from movement8_core import BY, K

FOOT_Y = BY // K - 1                       # hàng pixel bàn chân ở ảnh đã thu nhỏ (= hàng 57 của ô)
FRONT = ("down", "up")

# ---- nhìn ngang / chéo
HEAD_ROWS = 11                             # số hàng tính là đầu (kể cả tóc) để chống sôi
HEAD_HALF = 6                              # chỉ chống sôi trong ±6 cột quanh tâm đầu (không đụng vũ khí cầm cạnh đầu)
SHIFT_MAX = 3                              # dời ngang tối đa khi neo đầu
RUN_AIR = 1                                # khung bay khi chạy: cả người nhấc bao nhiêu pixel
TRAIL = (0, -1, 1, 0, -1, 1)               # tóc gáy, khăn choàng, đuôi áo phía sau lưng: phất ra sau (+) / thu về (−), trễ nửa bước
BACK = {"dl": 1, "left": 1, "ul": 1, "dr": -1, "right": -1, "ur": -1}   # phía sau lưng là +x hay −x

# ---- nhìn trước / sau: chân nhấc bao nhiêu pixel (kiễng gót lúc chạm đất, nhấc cao nhất, hạ dần)
LIFT = {"walk": (1, 5, 3), "run": (1, 6, 3)}
FRONT_AIR = {"walk": (0, 0, 0), "run": (0, 0, 1)}
BOOT = 4                                   # số hàng dưới cùng giữ nguyên nét (bàn chân, cổ giày)
WIDE = 1                                   # khung chạm đất: mỗi bàn chân dạt ra ngoài 1 px (chạm đất dạng chân, lúc đưa chân thì khép)


def _alpha(img: np.ndarray) -> np.ndarray:
    return img[..., 3] > 0


def head_anchor(img: np.ndarray) -> tuple[int, float]:
    """(hàng đỉnh đầu, tâm ngang của đầu). Đỉnh đầu = hai hàng liền nhau rộng >= 7 px (bỏ qua sợi tóc, mũi vũ khí)."""
    a = _alpha(img)
    w = a.sum(1)
    ys = np.nonzero((w[:-1] >= 7) & (w[1:] >= 7))[0]
    top = int(ys[0]) if len(ys) else int(np.nonzero(a.any(1))[0][0])
    return top, float(np.median(np.nonzero(a[top : top + 8])[1]))


def _keys(img: np.ndarray) -> np.ndarray:
    """Mỗi điểm ảnh một số nguyên (trong suốt = 0) để so màu nhanh."""
    k = img.astype(np.uint32)
    key = (k[..., 0] << 24) | (k[..., 1] << 16) | (k[..., 2] << 8) | k[..., 3]
    return np.where(img[..., 3] > 0, key, 0)


def _resize_body(img: np.ndarray, top: int, d: int) -> np.ndarray:
    """d = +1: thêm một hàng ở eo (người cao lên 1 px); d = −1: bớt một hàng (thấp xuống). Bàn chân đứng yên."""
    y = int(round(top + 0.5 * (FOOT_Y - top)))
    out = img.copy()
    if d > 0:
        out[:y] = img[1 : y + 1]
    else:
        out[1 : y + 1] = img[:y]
        out[0] = 0
    return out


def _unboil(imgs: list, tops: list, hx: int) -> list:
    """Chống sôi vùng đầu: so từng điểm ảnh với cùng chỗ ở các khung khác (đã khớp đỉnh đầu)."""
    n = len(imgs)
    H = imgs[0].shape[0]
    out = [im.copy() for im in imgs]
    for f in range(n):
        ys = np.arange(tops[f], min(H, tops[f] + HEAD_ROWS))
        band = [imgs[g][np.clip(ys - tops[f] + tops[g], 0, H - 1)] for g in range(n)]
        keys = np.stack([_keys(b) for b in band])                       # (n, rows, W)
        count = (keys[:, None] == keys[None, :]).sum(1)                 # mỗi khung: bao nhiêu khung cùng màu
        best = np.argmax(count, 0)
        mode = np.take_along_axis(keys, best[None], 0)[0]
        mode_n = np.take_along_axis(count, best[None], 0)[0]
        prev, nxt = keys[(f - 1) % n], keys[(f + 1) % n]
        mine = keys[f]
        flicker = (prev == nxt) & (mine != prev) & (count[f] == 1)
        crowd = (mode_n >= 4) & (mine != mode)
        cols = np.abs(np.arange(mine.shape[1]) - hx) <= HEAD_HALF
        # khung mẫu: khung có vùng đầu giống các khung khác nhất; trong lòng đầu (cả hai cùng có hình) tô theo khung mẫu
        ref = int(np.argmin([(keys[g][None] != keys).sum() for g in range(n)]))
        inside = (mine > 0) & (keys[ref] > 0) & (mine != keys[ref]) & (f != ref)
        fix = (flicker | crowd | inside) & cols[None, :]
        if not fix.any():
            continue
        src_f = np.where(flicker[..., None], band[(f - 1) % n], 0)
        src_m = np.take_along_axis(np.stack(band), best[None, ..., None], 0)[0]
        repl = np.where(crowd[..., None], src_m, src_f)
        repl = np.where(inside[..., None], band[ref], repl)
        region = out[f][ys]
        region[fix] = repl[fix]
        out[f][ys] = region
    return out


def _trail(imgs: list, tops: list, hx: float, back: int) -> list:
    """Phần thòng ra sau lưng (cách đường đầu–chân > 4–5 px) phất ra sau / thu về 1 px theo TRAIL.
    Hai dải hàng: dưới đầu (tóc dài, khăn, áo choàng) và quanh hông (đuôi áo). Không đụng đầu, tay trước, bàn chân."""
    out = []
    for f, im in enumerate(imgs):
        sh = TRAIL[f % 6]
        if not sh:
            out.append(im)
            continue
        a = _alpha(im)
        top = tops[f]
        h = FOOT_Y - top
        feet = np.nonzero(a[FOOT_Y - 1 : FOOT_Y + 1].any(0))[0]
        fxc = float(feet.mean()) if len(feet) else hx
        xs = np.arange(a.shape[1])
        mask = np.zeros(a.shape, bool)
        bands = [(top + HEAD_ROWS, top + 20, 4), (int(top + 0.52 * h), int(top + 0.68 * h), 5)]   # dưới vùng đầu đã neo
        for y0, y1, gap in bands:
            for y in range(y0, y1):
                cx = hx + (fxc - hx) * (y - top - 4) / max(1, FOOT_Y - top - 4)
                mask[y] = a[y] & ((xs - cx) * back > gap)
        if not mask.any():
            out.append(im)
            continue
        new = im.copy()
        new[mask] = 0
        ys, xx = np.nonzero(mask)
        dx = sh * back
        ok = (xx + dx >= 0) & (xx + dx < a.shape[1])
        new[ys[ok], xx[ok] + dx] = im[ys[ok], xx[ok]]
        if sh > 0:                                                # phất ra: cột sát thân giữ nét cũ, không thủng
            hole = mask & ~_alpha(new)
            new[hole] = im[hole]
        out.append(new)
    return out


def steady(imgs: list, st: str, d: str = "left") -> list:
    """6 khung đi/chạy nhìn ngang hoặc chéo (ảnh đã thu nhỏ, đã lượng tử) -> [(ảnh, số px rời đất)]."""
    anchors = [head_anchor(im) for im in imgs]
    target = float(np.median([hx for _, hx in anchors]))
    out = []
    for im, (_, hx) in zip(imgs, anchors):
        dx = int(np.clip(round(target - hx), -SHIFT_MAX, SHIFT_MAX))
        out.append(np.roll(im, dx, axis=1) if dx else im)
    tops = [head_anchor(im)[0] for im in out]
    if st == "walk":
        mid = int(round(float(np.median(tops))))
        for f, t in enumerate(tops):
            if abs(t - mid) >= 2:
                out[f] = _resize_body(out[f], t, 1 if t > mid else -1)
        tops = [head_anchor(im)[0] for im in out]
    out = _unboil(out, tops, int(round(target)))
    # tô lại lòng đầu có thể xê dịch tâm đầu nửa pixel: neo lại lần nữa
    out = [np.roll(im, int(np.clip(round(target - head_anchor(im)[1]), -1, 1)), axis=1) for im in out]
    out = _trail(out, [head_anchor(im)[0] for im in out], float(round(target)), BACK.get(d, 1))
    air = [0] * len(out)
    if st == "run":
        for half in (range(0, 3), range(3, 6)):
            f = min(half, key=lambda i: (tops[i], -i))
            air[f] = RUN_AIR
    return [(np.roll(im, -a, axis=0) if a else im, a) for im, a in zip(out, air)]


# ------------------------------------------------------------------ nhìn trước / sau


def _front_lifts(st: str, f: int) -> tuple[int, int]:
    """(nhấc chân A, nhấc chân B) ở khung f."""
    seq = LIFT[st]
    g = f % 6
    return (seq[g - 3] if g >= 3 else 0, seq[g] if g < 3 else 0)


def _lift_cols(strip: np.ndarray, yk: int, lift: int) -> np.ndarray:
    """Nhấc bàn chân trong dải cột: bàn chân (BOOT hàng dưới) dời lên `lift`, ống chân [yk, bàn chân) nén lại."""
    out = strip.copy()
    boot0 = FOOT_Y - BOOT + 1
    n_src = boot0 - yk
    n_dst = max(1, n_src - lift)
    idx = yk + np.round(np.arange(n_dst) * (n_src - 1) / max(1, n_dst - 1)).astype(int)
    out[yk : yk + n_dst] = strip[idx]
    out[yk + n_dst : boot0 - lift] = 0
    out[boot0 - lift : FOOT_Y + 1 - lift] = strip[boot0 : FOOT_Y + 1]
    out[FOOT_Y + 1 - lift : FOOT_Y + 1] = 0
    return out


def _feet(img: np.ndarray) -> tuple[int, int, int]:
    """(cột trái, cột phải + 1, cột chia đôi) của hai bàn chân: các đoạn liền rộng >= 3 px ở 3 hàng sát đất
    (gậy, mũi kiếm chạm đất hẹp hơn nên không tính). Chia ở khe giữa hai bàn chân, không có khe thì chia giữa."""
    a = _alpha(img)
    on = np.zeros(a.shape[1], bool)
    for y in range(FOOT_Y - 2, FOOT_Y + 1):
        row, x = a[y], 0
        while x < len(row):
            if not row[x]:
                x += 1
                continue
            e = x
            while e + 1 < len(row) and row[e + 1]:
                e += 1
            if e - x + 1 >= 3:
                on[x : e + 1] = True
            x = e + 1
    xs = np.nonzero(on)[0]
    gaps = np.diff(xs)
    if len(gaps) and gaps.max() > 1:
        i = int(np.argmax(gaps))
        fc = int((xs[i] + xs[i + 1] + 1) // 2)
    else:
        fc = int((xs[0] + xs[-1] + 1) // 2)
    return int(xs[0]) - 1, int(xs[-1]) + 2, fc


def front_step(img: np.ndarray, mk, st: str, f: int) -> np.ndarray:
    """Khung đi/chạy nhìn trước hoặc sau (ảnh đã thu nhỏ, chân để yên) -> nhấc chân luân phiên, nhấc cả người ở khung bay."""
    la, lb = _front_lifts(st, f)
    x0, x1, fc = _feet(img)
    h = (BY - mk.top) / K
    yk = FOOT_Y - max(BOOT + 6, int(round(0.26 * h)))
    out = img.copy()
    if f % 3 == 0:                                                # chạm đất: hai bàn chân dạt ra
        b0 = FOOT_Y - BOOT + 1
        out[b0:, x0 : fc - WIDE] = img[b0:, x0 + WIDE : fc]
        out[b0:, fc - WIDE : fc] = 0
        out[b0:, fc + WIDE : x1] = img[b0:, fc : x1 - WIDE]
        out[b0:, fc : fc + WIDE] = 0
    src = out.copy()
    if la:
        out[:, x0:fc] = _lift_cols(src[:, x0:fc], yk, la)
    if lb:
        out[:, fc:x1] = _lift_cols(src[:, fc:x1], yk, lb)
    # tranh gốc có khi một bàn chân thấp hơn bàn kia 1 px: nhấc bàn thấp lên thì dồn cả hình xuống lại cho chạm đất
    out = np.roll(out, FOOT_Y - int(np.nonzero(_alpha(out).any(1))[0][-1]), axis=0)
    air = FRONT_AIR[st][f % 3]
    return np.roll(out, -air, axis=0) if air else out
