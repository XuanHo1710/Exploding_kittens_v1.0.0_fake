"""Ghi các file asset vào database-astral-expedition/manifest.json (sha256, kích thước), có khoá để nhiều tiến trình chạy cùng lúc.

Ví dụ:
    python3 tools/expedition/manifest_patch.py units/heroes/gustave_blade-movement8.png maps/01-dawn-meadow.tmj
    python3 tools/expedition/manifest_patch.py --glob 'units/*/*-movement8.png'
"""

from __future__ import annotations

import argparse
import fcntl
import hashlib
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = ROOT / "database-astral-expedition"


def entry(path: Path) -> dict:
    data = path.read_bytes()
    out: dict = {"sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data)}
    if path.suffix == ".png":
        with Image.open(path) as im:
            out["width"], out["height"] = im.size
    return out


def patch(rels: list[str]) -> int:
    lock_file = ROOT / "server" / "tmp" / ".manifest.lock"
    lock_file.parent.mkdir(parents=True, exist_ok=True)
    with open(lock_file, "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        mf = BUNDLE / "manifest.json"
        m = json.loads(mf.read_text(encoding="utf-8"))
        for rel in rels:
            p = BUNDLE / rel
            if p.exists():
                m["files"][rel] = {**m["files"].get(rel, {}), **entry(p)}
            else:
                m["files"].pop(rel, None)
        m["files"] = dict(sorted(m["files"].items()))
        m["totalFiles"] = len(m["files"])
        mf.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return len(rels)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="*", help="đường dẫn tính từ database-astral-expedition/")
    ap.add_argument("--glob", action="append", default=[])
    a = ap.parse_args()
    rels = list(a.files)
    for g in a.glob:
        rels += [str(p.relative_to(BUNDLE)) for p in sorted(BUNDLE.glob(g))]
    print(f"đã ghi {patch(rels)} mục")
