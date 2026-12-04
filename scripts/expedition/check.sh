#!/usr/bin/env bash
# Biên dịch server vào thư mục riêng rồi chạy test expedition, để nhiều người làm cùng lúc không giẫm lên server/dist.
#   scripts/expedition/check.sh <tên> [file test...]     (mặc định: mọi server/test/expedition-*.test.cjs)
#   CLIENT=1 scripts/expedition/check.sh <tên>           (kiểm tra kiểu cho client nữa)
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NAME="${1:?thiếu tên}"; shift || true
W="$ROOT/server/tmp/$NAME"
mkdir -p "$W/test"
cd "$ROOT/server"
npx tsc -p tsconfig.json --outDir "$W/dist" | tail -40
if [ -n "${CLIENT:-}" ]; then (cd "$ROOT/client" && npx tsc --noEmit | tail -40); fi
rm -f "$W/test/"*.cjs
if [ $# -eq 0 ]; then cp test/expedition-*.test.cjs "$W/test/"; else for f in "$@"; do cp "test/$(basename "$f")" "$W/test/"; done; fi
# dùng bộ nhớ tạm, không ghi vào Redis thật của máy
EXPEDITION_FORCE_MEMORY_REDIS=1 EXPEDITION_DATA_DIR="$W/data" node --test "$W/test/"*.test.cjs 2>&1 | grep -E "^(not ok|# (tests|pass|fail))|failureType|error:|expected|actual|at .*test" | head -60
