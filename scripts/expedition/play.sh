#!/usr/bin/env bash
# Bật bản chơi thử tách biệt (tài khoản và hồ sơ nằm trong server/tmp/<tên>, không đụng dữ liệu thật, không Redis, không Google Drive).
#   scripts/expedition/play.sh <tên> <cổng server> <cổng web> [lệnh chạy khi đã sẵn sàng...]
# Có lệnh thì chạy lệnh rồi tự tắt; không có thì giữ tới khi Ctrl+C. Biến WEB_URL được đưa vào môi trường của lệnh.
set -uo pipefail
# Chủ dự án yêu cầu không tự bật game. Chỉ chủ dự án tự gỡ khoá này bằng cách đặt biến môi trường bên dưới.
if [ "${EXPEDITION_OWNER_ALLOWS_PLAY:-}" != "yes" ]; then echo "Đang khoá: chủ dự án không cho tự bật game." >&2; exit 3; fi
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NAME="${1:?thiếu tên}"; SPORT="${2:?thiếu cổng server}"; WPORT="${3:?thiếu cổng web}"; shift 3
W="$ROOT/server/tmp/$NAME"; mkdir -p "$W"
# tối đa 3 bản chơi thử cùng lúc trên máy, để không hết RAM
for i in $(seq 1 600); do
  for n in 1 2 3; do exec 9>"$ROOT/server/tmp/.play-slot-$n"; flock -n 9 && break 2; done
  sleep 2
done
(cd "$ROOT/server" && npx tsc -p tsconfig.json --outDir "$W/dist" | tail -20)
PORT="$SPORT" ACCOUNT_STORAGE=local GOOGLE_DRIVE_DB_FILE_ID= EXPEDITION_FORCE_MEMORY_REDIS=1 EXPEDITION_DATA_DIR="$W/data/expedition" \
  node "$W/dist/server/src/main.js" >"$W/server.log" 2>&1 9>&- & S=$!
(cd "$ROOT/client" && exec env PORT="$WPORT" BACKEND_URL="http://localhost:$SPORT" node node_modules/vite/bin/vite.js --port "$WPORT" --strictPort) >"$W/web.log" 2>&1 9>&- & V=$!
trap 'kill $S $V 2>/dev/null; wait $S $V 2>/dev/null' EXIT
for _ in $(seq 1 120); do curl -sf "http://localhost:$WPORT/" >/dev/null && curl -s "http://localhost:$SPORT/" >/dev/null && break; sleep 0.5; done
export WEB_URL="http://localhost:$WPORT" PROFILE_DIR="$W/data/expedition"
if [ $# -gt 0 ]; then "$@"; else wait; fi
