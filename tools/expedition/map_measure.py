"""Đo đường chính của 21 bản đồ: số ô đi bộ ngắn nhất qua các mốc, và chỗ nghỉ xa nhất dọc đường.

Vùng gốc: xuất phát → Gác Cổng 1 → 2 → 3 → bàn thờ Trùm (→ cổng ra), rào mở dần theo thứ tự hạ Gác Cổng.
Khu con: xuất phát → các mốc `mainPath` (cửa câu đố coi như đã mở).
"Xa chỗ nghỉ" = trên đường chính, ô xa nhất tới trạm nghỉ hoặc điểm xuất phát gần nhất (tính theo bước đi).

Ví dụ (từ gốc repo):
    python3 tools/expedition/map_measure.py --json server/tmp/agent8/walk-after.json
    python3 tools/expedition/map_measure.py --only 01-dawn-meadow,01-dawn-meadow-wilds
"""

from __future__ import annotations

import argparse
import json
from collections import deque
from pathlib import Path

import numpy as np

SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def bfs(ok, start, links=None):
    """Khoảng cách từ `start` (một ô hoặc danh sách ô) tới mọi ô đi được."""
    h, w = ok.shape
    dist = np.full((h, w), -1, np.int32)
    starts = [start] if isinstance(start, tuple) else list(start)
    q = deque()
    for x, y in starts:
        if 0 <= x < w and 0 <= y < h and ok[y, x] and dist[y, x] < 0:
            dist[y, x] = 0
            q.append((x, y))
    links = links or {}
    while q:
        x, y = q.popleft()
        nxt = [(x + a, y + b) for a, b in SIDES]
        if (x, y) in links:
            nxt.append(links[(x, y)])
        for a, b in nxt:
            if 0 <= a < w and 0 <= b < h and ok[b, a] and dist[b, a] < 0:
                dist[b, a] = dist[y, x] + 1
                q.append((a, b))
    return dist


def trace(dist, goal, links=None):
    """Lần ngược từ `goal` về nơi khoảng cách 0, trả danh sách ô."""
    h, w = dist.shape
    back = {}
    for a, b in (links or {}).items():
        back.setdefault(b, []).append(a)
    path = [goal]
    x, y = goal
    while dist[y, x] > 0:
        cand = [(x + a, y + b) for a, b in SIDES] + back.get((x, y), [])
        for a, b in cand:
            if 0 <= a < w and 0 <= b < h and dist[b, a] == dist[y, x] - 1:
                x, y = a, b
                break
        else:
            break
        path.append((x, y))
    return path[::-1]


def links_of(g):
    out = {}
    for c in g.crossings:
        out[tuple(c["from"])] = tuple(c["to"])
        out[tuple(c["to"])] = tuple(c["from"])
    return out


def realm_walk(g):
    R = g.realm
    ids = R["gatekeeperIds"]
    links = links_of(g)
    goals = [(R["gk"][i]["x"], R["gk"][i]["y"]) for i in ids] + [(R["bossAltar"]["x"], R["bossAltar"]["y"])]
    total, at, cells = 0, (R["spawn"]["x"], R["spawn"]["y"]), []
    for k, goal in enumerate(goals):
        ok = g.passable(frozenset(ids[:k]))
        d = bfs(ok, at, links)
        if d[goal[1], goal[0]] < 0:
            return -1, cells, []
        total += int(d[goal[1], goal[0]])
        cells += trace(d, goal, links)
        at = goal
    rests = [(a["x"], a["y"]) for a in R["restAnchors"]] + [(R["spawn"]["x"], R["spawn"]["y"])]
    return total, cells, rests


def zone_walk(g):
    ok = g.passable()
    links = links_of(g)
    total, at, cells = 0, g.spot("spawn"), []
    for m in g.main:
        goal = (m["x"], m["y"])
        d = bfs(ok, at, links)
        if d[goal[1], goal[0]] < 0:
            return -1, cells, []
        total += int(d[goal[1], goal[0]])
        cells += trace(d, goal, links)
        at = goal
    rests = [(a["x"], a["y"]) for a in g.realm["restAnchors"]] + [g.spot("spawn")]
    return total, cells, rests


def rest_gap(g, cells, rests):
    """Ô đường chính xa nhất tới chỗ nghỉ gần nhất (bước đi, mọi rào mở)."""
    ok = g.passable(frozenset(g.realm.get("gk", {}))) if hasattr(g, "realm") else g.passable()
    d = bfs(ok, rests, links_of(g))
    vals = [int(d[y, x]) for x, y in cells if d[y, x] >= 0]
    return max(vals) if vals else -1


def vistas_of(g):
    return [dict(v) for v in getattr(g, "vistas", [])]


def measure(only=""):
    from map_layouts import LAYOUTS, build
    from map_zone_grid import all_zones
    out = {}
    for mid in LAYOUTS:
        if only and mid not in only.split(","):
            continue
        g, _ = build(mid)
        total, cells, rests = realm_walk(g)
        out[mid] = {"size": [g.w, g.h], "walk": total, "restGap": rest_gap(g, cells, rests), "rests": len(g.realm["restAnchors"]),
                    "vistas": vistas_of(g), "hazards": len(getattr(g, "hazards", []))}
    zids = [z for z in only.split(",") if z.endswith(("-wilds", "-dungeon"))] if only else []
    if only and not zids:
        return out
    for zid, g in all_zones(",".join(zids)).items():
        total, cells, rests = zone_walk(g)
        out[zid] = {"size": [g.w, g.h], "walk": total, "restGap": rest_gap(g, cells, rests), "rests": len(g.realm["restAnchors"]),
                    "vistas": vistas_of(g), "hazards": len(g.hazards)}
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", default="")
    ap.add_argument("--json", default="")
    a = ap.parse_args()
    res = measure(a.only)
    for k, v in res.items():
        print(f"{k:28s} {v['size'][0]:>3}x{v['size'][1]:<3} đường chính {v['walk']:>4} ô, xa chỗ nghỉ nhất {v['restGap']:>3} ô, "
              f"trạm {v['rests']}, bẫy {v['hazards']}, điểm ngắm {len(v['vistas'])}")
    if a.json:
        Path(a.json).parent.mkdir(parents=True, exist_ok=True)
        Path(a.json).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf8")


if __name__ == "__main__":
    main()
