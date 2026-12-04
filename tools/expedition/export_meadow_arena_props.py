"""Vẽ lại đạo cụ sân đấu Dawn Meadow (cột, cổng vòm, đá, bụi, cỏ) từ bộ đạo cụ của vùng khác trong chính dự án.

Cột, cổng và đá lấy dáng từ Nocturne Veil, đổi bảng màu sang đá vàng nắng phủ rêu xanh, nấm tím thành hoa đồng.
Bụi và cỏ vẽ mới từng ô pixel. Kết quả giống hệt mỗi lần chạy.

Chạy từ gốc repo:
    python3 tools/expedition/export_meadow_arena_props.py
    python3 tools/expedition/export_meadow_arena_props.py --preview server/tmp/agent8/img/meadow-props.png
"""

import argparse
import colorsys
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / "database-astral-expedition" / "battle-scenes"
SOURCE = SCENES / "06-nocturne-veil" / "arena"
TARGET = SCENES / "01-dawn-meadow" / "arena"
PX = 2  # một pixel vẽ = 2 pixel ảnh, khớp các vùng khác

STONE = ["#2b2a26", "#45423a", "#615c4e", "#807a65", "#a29a7d", "#c4bb97", "#e2dab4", "#f6f0d2"]
MOSS = ["#1d3320", "#2c4c28", "#3f6a2f", "#5a8a38", "#7dab45", "#a6cc5c", "#cfe586"]
PETAL = ["#7a2f3c", "#b8484e", "#e57b5c", "#f7b267", "#fde2a0", "#fffbe6"]
OUTLINE = "#1a2018"


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def ramp(colors, t):
    i = min(len(colors) - 1, max(0, int(t * len(colors))))
    return rgb(colors[i])


def classify(c):
    """Chất liệu của một màu gốc: line viền, moss rêu, cap mũ nấm, pale gần trắng, stone đá."""
    r, g, b = (v / 255 for v in c)
    hue, s, _ = colorsys.rgb_to_hsv(r, g, b)
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    if lum < 0.11 or (hue >= 0.78 and s > 0.5 and lum < 0.4):
        return "line", lum  # viền tối và viền hồng sót lại của ảnh gốc
    if g >= r and g > b * 1.12:
        return "moss", lum
    if 0.7 < hue < 0.8 and s > 0.2:
        return "cap", lum
    if s < 0.2 and lum > 0.78:
        return "pale", lum
    return "stone", lum


def recolor(img):
    """Đá tím → đá vàng nắng, rêu giữ xanh nhưng tươi hơn, mũ nấm → cam nắng."""
    a = np.array(img.convert("RGBA"))
    h, w = a.shape[:2]
    kinds = np.full((h, w), "", dtype=object)
    lums = np.zeros((h, w))
    for y, x in zip(*np.nonzero(a[..., 3])):
        kinds[y, x], lums[y, x] = classify(tuple(int(v) for v in a[y, x, :3]))
    # chấm lẻ lấy chất liệu của hàng xóm để không lốm đốm
    reach = 2 * PX
    first = kinds.copy()
    for y, x in zip(*np.nonzero(a[..., 3])):
        k = first[y, x]
        if k not in ("cap", "pale"):
            continue
        near = first[max(0, y - reach) : y + reach + 1, max(0, x - reach) : x + reach + 1].ravel().tolist()
        count = {n: near.count(n) for n in ("cap", "moss", "stone", "pale")}
        if k == "cap" and count["cap"] + count["pale"] < count["stone"] + count["moss"]:
            kinds[y, x] = "moss" if count["moss"] > count["stone"] else "stone"
        elif k == "pale":
            kinds[y, x] = max(("cap", "moss", "stone"), key=lambda n: count[n])
    for y, x in zip(*np.nonzero(a[..., 3])):
        k, lum = kinds[y, x], lums[y, x]
        if k == "line":
            c = rgb(OUTLINE)
        elif k == "moss":
            c = ramp(MOSS, (lum - 0.12) / 0.62)
        elif k == "cap":
            c = ramp(PETAL, (lum - 0.14) / 0.76)
        else:
            c = ramp(STONE, (lum - 0.1) / 0.6)
        a[y, x] = (*c, 255)
    return Image.fromarray(a, "RGBA")


def rng(seed):
    return np.random.default_rng(seed)


def outline(img):
    a = np.array(img)
    solid = a[..., 3] > 0
    edge = np.zeros_like(solid)
    edge[1:] |= solid[:-1]
    edge[:-1] |= solid[1:]
    edge[:, 1:] |= solid[:, :-1]
    edge[:, :-1] |= solid[:, 1:]
    edge &= ~solid
    a[edge] = (*rgb(OUTLINE), 255)
    return Image.fromarray(a, "RGBA")


def bush():
    """Bụi hoa hình vòm: cụm lá tròn chồng từ sau ra trước, mỗi cụm sáng trên trái, viền tối dưới phải."""
    w, h = 76, 46
    img = Image.new("RGBA", (w, h))
    p = img.load()
    r = rng(11)
    # (x, y tâm, bán kính), sau → trước
    clumps = [
        (30, 13, 10), (43, 10, 10), (55, 15, 9),
        (18, 21, 10), (33, 19, 10), (47, 19, 10), (61, 23, 9),
        (11, 31, 9), (24, 29, 10), (39, 28, 10), (53, 29, 10), (66, 33, 8),
        (17, 38, 7), (31, 38, 8), (46, 38, 8), (59, 38, 7),
    ]
    for cx, cy, s in clumps:
        cx += r.uniform(-1, 1)
        for y in range(h):
            for x in range(w):
                dx, dy = (x - cx) / s, (y - cy) / (s * 0.9)
                d = math.hypot(dx, dy)
                if d > 0.93 + 0.1 * math.sin(math.atan2(dy, dx) * 6 + cx):
                    continue
                if not (1 <= x < w - 1 and 1 <= y < h - 2):
                    continue
                light = 0.5 - dy * 0.3 - dx * 0.2 - (cy / h) * 0.16
                if d > 0.78 and dx + dy > 0.2:
                    light -= 0.24
                leaf = (x * 5 + y * 3 + int(cx) * 2) % 8
                light += 0.12 if leaf < 2 else -0.08 if leaf == 5 else 0
                p[x, y] = (*ramp(MOSS, light), 255)
    for cx, cy, s in clumps[:12]:
        for _ in range(3):
            x, y = int(cx + r.uniform(-s, s) * 0.6), int(cy + r.uniform(-s, s) * 0.55)
            if not all(0 <= x + i < w and 0 <= y + j < h and p[x + i, y + j][3] for i in (0, 1) for j in (0, 1)):
                continue
            warm = r.random() < 0.6
            p[x, y] = (*rgb(PETAL[4 if warm else 5]), 255)
            p[x + 1, y] = (*rgb(PETAL[3 if warm else 4]), 255)
            p[x, y + 1] = (*rgb(PETAL[3 if warm else 4]), 255)
            p[x + 1, y + 1] = (*rgb(PETAL[2]), 255)
    return outline(img)


def grass():
    """Khóm cỏ cao: lá cong hai phía, gốc tối ngọn sáng, vài bông."""
    w, h = 34, 26
    img = Image.new("RGBA", (w, h))
    p = img.load()
    r = rng(23)
    blades = sorted(((r.uniform(5, w - 6), r.uniform(0.55, 1.0), r.uniform(-1, 1)) for _ in range(17)), key=lambda b: -b[1])
    for bx, tall, lean in blades:
        n = int(h * 0.92 * tall)
        tip = None
        for i in range(n):
            t = i / max(1, n - 1)
            x = int(round(bx + lean * 7 * t * t))
            y = h - 2 - i
            if not (0 <= x < w and 0 <= y < h):
                continue
            c = ramp(MOSS, 0.12 + t * 0.78)
            p[x, y] = (*c, 255)
            if t < 0.55 and x + 1 < w:
                p[x + 1, y] = (*ramp(MOSS, 0.02 + t * 0.6), 255)
            tip = (x, y)
        if tip and tall > 0.86 and tip[1] > 0:
            p[tip] = (*rgb(PETAL[4]), 255)
            p[tip[0], tip[1] - 1] = (*rgb(PETAL[3]), 255)
    # gốc so le, không cắt phẳng
    for x in range(w):
        cut = int(abs(x - w / 2) / 6 + r.integers(0, 2))
        for k in range(cut):
            p[x, h - 2 - k] = (0, 0, 0, 0)
    return img


def upscale(img):
    return img.resize((img.width * PX, img.height * PX), Image.Resampling.NEAREST)


def trim(img):
    return img.crop(img.getchannel("A").getbbox())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=TARGET, help="thư mục ghi props.png và props.json")
    ap.add_argument("--preview", type=Path, help="ghi thêm ảnh xem thử phóng to trên nền cỏ")
    args = ap.parse_args()

    atlas = json.loads((SOURCE / "props.json").read_text("utf-8"))
    sheet = Image.open(SOURCE / "props.png").convert("RGBA")
    src = {f["name"]: f for f in atlas["frames"]}
    out = Image.new("RGBA", (atlas["width"], atlas["height"]))
    frames = []
    made = {"bush": (upscale(trim(bush())), 1.9), "tallgrass": (upscale(trim(grass())), 1.1)}
    for name in ("pillar", "pillar_broken", "arch", "rocks", "bush", "tallgrass"):
        f = src[name]
        if name in made:
            part, tall = made[name]
        else:
            part = recolor(sheet.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])))
            tall = f["worldH"]
        out.paste(part, (f["x"], f["y"]))
        frames.append({"name": name, "x": f["x"], "y": f["y"], "w": part.width, "h": part.height, "worldH": tall})
    args.out.mkdir(parents=True, exist_ok=True)
    out.save(args.out / "props.png", optimize=True)
    (args.out / "props.json").write_text(json.dumps({"width": atlas["width"], "height": atlas["height"], "frames": frames}, indent=2) + "\n", "utf-8")
    if args.preview:
        bg = Image.new("RGBA", (1024, 490), (92, 120, 78, 255))
        bg.alpha_composite(out.crop((0, 0, 1024, 490)))
        args.preview.parent.mkdir(parents=True, exist_ok=True)
        bg.resize((2048, 980), Image.Resampling.NEAREST).save(args.preview)


if __name__ == "__main__":
    main()
