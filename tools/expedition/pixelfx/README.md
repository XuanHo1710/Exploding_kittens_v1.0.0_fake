# pixelfx trong Astral Expedition

Kho hiệu ứng pixel vẽ bằng mã (MIT). Game không chạy mã này: mỗi hiệu ứng được **nướng sẵn** thành một ảnh PNG trong
`database-astral-expedition/vfx/pixelfx/`, rồi game chiếu ảnh đó.

## Thêm một hiệu ứng

1. Viết `src/fx/<nhóm>/<tên>.js`. Cách viết: `docs/AUTHORING.md`. Chỉ dùng `Rng` có hạt giống.
   - `astral-world/` bản đồ, `astral-heroes/` anh hùng, `astral-bosses/` trùm.
   - Hiệu ứng bản đồ đặt `dens: 1` (1 đơn vị = 1 px bản đồ). Trong trận để máy tự chọn 2 hoặc 3 cho nét mịn.
2. Xem thử, không ghi vào game:
   `node tools/expedition/pixelfx/bake.mjs --look-only <nhóm>/<tên>`. Ảnh liền khung nằm ở `server/tmp/pixelfx-look/`.
3. Thêm id vào `recipes/<agent>.json`.

## Nướng

    nice -n 10 node tools/expedition/pixelfx/bake.mjs --recipe agent1 --jobs 2

Hiệu ứng không đổi thì bỏ qua. Lệnh này ghi luôn `vfx/pixelfx/index.json` và `manifest.json`.
Trong recipe, mỗi mục là một id, hoặc `{ "id", "dens", "cut", "anchor", "options", "as" }`: `cut` cắt bớt thời gian (giây),
`anchor` là `feet` (chân) hoặc `body` (giữa thân).

Đổi màu theo nguyên tố không cần nướng: gọi `fire/meteor@frost` (verdant, frost, solar, tide, pyre, astral), game tự tô.

Kiểm tra: `scripts/expedition/check.sh agent1 expedition-pixelfx.test.cjs`. Tổng ảnh hiệu ứng không quá 60 MB.

## Dùng trong game

- Trận 3D: `PixelFxLayer` trong `client/src/expedition/pixelfx-player.ts`.
- Canvas 2D: `drawPixelFx(ctx, id, x, y, tMs, opts)` trong `pixelfx-core.ts`.
- Bản đồ: `worldFx.spawnTile('chest-open', x, y)` và `drawTransition` trong `pixelfx-world.ts`.

## Ghi công

pixelfx, MIT, © 2026 Patch (xem `LICENSE`). Nhiều công thức lấy từ Sprite Fusion, MIT, © 2026 Hugo Duprez; `act.js` lấy từ
Hollow Crown, MIT, © 2026 rehan-remade (xem `NOTICE.md`). Giữ hai file này và dòng bản quyền đầu mỗi file.
Không chép phông chữ `gallery/fonts` của kho gốc, vì phông đó không thuộc giấy phép MIT.
Phần dự án thêm: `bake.mjs`, `src/core/hd.js`, nét mịn trong `src/core/sim.js`, các nhóm `astral-*`.
