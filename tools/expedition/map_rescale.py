"""Giãn toạ độ một vùng gốc trong `shared/src/expedition/realms.ts` từ lưới cũ sang lưới mới (chạy một lần cho mỗi vùng).

Cùng công thức với `Grid.px/py/span_x` trong map_grid.py, nên điểm mốc rơi đúng vào chỗ bố cục đã giãn:
  - điểm (spawn, trạm, rương, dân, bia, điểm khai thác, Gác Cổng, đường tuần, đàn quái): ô mới đứng giữa vùng ô cũ;
  - đèn: toạ độ liên tục;
  - rào Gác Cổng: mỗi hàng rào giãn theo chiều dài, vẫn dày một ô; ô rào lẻ (đầu thang, dây) thành một ô.
Không chạy lại trên vùng đã giãn (kiểm bằng width hiện tại).

Ví dụ (từ gốc repo):
    python3 tools/expedition/map_rescale.py 01-dawn-meadow 168 108
"""

from __future__ import annotations

import argparse
import math
import re
from pathlib import Path

from map_layouts import BASE

ROOT = Path(__file__).resolve().parents[2]
REALMS = ROOT / "shared/src/expedition/realms.ts"


class Scale:
    def __init__(self, ow, oh, w, h):
        self.sx, self.sy = w / ow, h / oh

    def p(self, x, y):
        return int(math.floor((x + .5) * self.sx)), int(math.floor((y + .5) * self.sy))

    def f(self, x, y):
        return round((x + .5) * self.sx - .5, 1), round((y + .5) * self.sy - .5, 1)

    def span(self, a, b, s):
        return int(math.ceil(a * s - .5)), int(math.ceil((b + 1) * s - .5)) - 1

    def barrier(self, cells):
        left, out = [tuple(c) for c in cells], []
        while left:
            group, todo = [], [left.pop(0)]
            while todo:
                c = todo.pop()
                group.append(c)
                for n in [d for d in left if abs(d[0] - c[0]) + abs(d[1] - c[1]) == 1]:
                    left.remove(n)
                    todo.append(n)
            xs, ys = sorted({c[0] for c in group}), sorted({c[1] for c in group})
            if len(group) == 1:
                out.append(self.p(*group[0]))
            elif len(xs) == 1:
                a, b = self.span(ys[0], ys[-1], self.sy)
                x = self.p(xs[0], 0)[0]
                out += [(x, y) for y in range(a, b + 1)]
            elif len(ys) == 1:
                a, b = self.span(xs[0], xs[-1], self.sx)
                y = self.p(0, ys[0])[1]
                out += [(x, y) for x in range(a, b + 1)]
            else:
                raise SystemExit(f"rào không thẳng hàng: {group}")
        return out


def fmt_pairs(pairs):
    return "[" + ", ".join(f"[{x}, {y}]" for x, y in pairs) + "]"


def rescale(map_id, w, h):
    ow, oh = BASE[map_id]
    S = Scale(ow, oh, w, h)
    text = REALMS.read_text(encoding="utf8")
    # Gác Cổng
    def gk(m):
        x, y = S.p(int(m["x"]), int(m["y"]))
        patrol = [S.p(int(a), int(b)) for a, b in re.findall(r"\[(\d+), (\d+)\]", m["patrol"])]
        barrier = S.barrier([(int(a), int(b)) for a, b in re.findall(r"\[(\d+), (\d+)\]", m["barrier"])])
        return f"'{m['id']}': {{ x: {x}, y: {y}, patrol: {fmt_pairs(patrol)}, barrier: {fmt_pairs(barrier)} }}"
    text = re.sub(r"'(?P<id>" + re.escape(map_id) + r"_gk_\d+)': \{ x: (?P<x>\d+), y: (?P<y>\d+), patrol: (?P<patrol>\[.*?\]\]), barrier: (?P<barrier>\[.*?\]\]) \}", gk, text)
    # đàn quái
    def wild(m):
        pts = [S.p(int(a), int(b)) for a, b in re.findall(r"\[(\d+), (\d+)\]", m["pts"])]
        return f"'{map_id}': {fmt_pairs(pts)},"
    text = re.sub(r"'" + re.escape(map_id) + r"': (?P<pts>\[\[.*?\]\]),", wild, text, count=1)
    # khối của vùng
    start = text.index(f"    mapId: '{map_id}',")
    end = text.find("\n  {\n    mapId:", start)
    end = text.index("\n];", start) if end < 0 else end
    block = text[start:end]
    if f"width: {ow}," not in block or f"height: {oh}," not in block:
        raise SystemExit(f"{map_id}: realms.ts không còn ở lưới cũ {ow}x{oh}, bỏ qua")
    block = block.replace(f"width: {ow},", f"width: {w},", 1).replace(f"height: {oh},", f"height: {h},", 1)
    head, sep, lights = block.partition("    lights: [")
    head = re.sub(r"x: (\d+), y: (\d+)", lambda m: "x: {}, y: {}".format(*S.p(int(m[1]), int(m[2]))), head)
    lights = re.sub(r"x: ([\d.]+), y: ([\d.]+)", lambda m: "x: {}, y: {}".format(*(f"{v:g}" for v in S.f(float(m[1]), float(m[2])))), lights)
    text = text[:start] + head + sep + lights + text[end:]
    REALMS.write_text(text, encoding="utf8", newline="\n")
    print(f"{map_id}: {ow}x{oh} -> {w}x{h}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("map_id")
    ap.add_argument("width", type=int)
    ap.add_argument("height", type=int)
    a = ap.parse_args()
    rescale(a.map_id, a.width, a.height)


if __name__ == "__main__":
    main()
