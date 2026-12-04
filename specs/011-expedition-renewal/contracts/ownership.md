# Hợp đồng làm việc chung · 10 agent · Astral Expedition

Mọi agent đọc hết file này trước khi sửa bất cứ thứ gì.

## 0. LỆNH CỦA CHỦ DỰ ÁN (2026-12-04, cao hơn mọi mục khác)

**Không tự bật game.** Cấm: `play.sh`, `playlib.py`, server game, `vite`, Chromium/Chrome (kể cả không giao diện), Playwright, phát âm thanh, mở cửa sổ hay ảnh trên màn hình. Không đặt `EXPEDITION_OWNER_ALLOWS_PLAY`, không tìm cách lách khoá.
Được làm: sửa code, `check.sh`, `tsc`, test node, script Python xuất ảnh ra file rồi xem bằng công cụ Read.
Mọi chỗ bên dưới bảo "chơi thử", "chụp trong game", "đo FPS" đều **bỏ**. Phần nào chỉ thấy được khi bật game thì ghi vào báo cáo là "chưa xem".

## 1. Luật chung

1. **Chỉ sửa file mình sở hữu** (bảng mục 3). File khác chỉ đọc. Ngoại lệ: được thêm **trường tuỳ chọn** vào `shared/src/expedition/types.ts` bằng một lần Edit nhỏ. Không ghi đè cả file, không dùng formatter trên file người khác.
2. Cả 10 agent cùng sửa một cây thư mục. Thấy lỗi kiểu ở file người khác thì **bỏ qua**, đợi vài phút rồi chạy lại. Không sửa hộ, không hoàn tác.
3. **Không** `git commit`, `git add`, `git stash`, `git checkout`, `git reset`, `git clean`. Không xoá dữ liệu. Cây làm việc có việc dở của chủ dự án (bansung, mk, bellwind…), không được đụng.
4. **Không** gọi `agy`, `codex`, API ảnh, API trả phí, không tải asset từ mạng. Ảnh mới làm bằng Python + Pillow + numpy trong `tools/expedition/`: có docstring kèm lệnh ví dụ, argparse, đường dẫn tính từ gốc repo, cho ra kết quả giống hệt mỗi lần chạy.
5. **Nội dung phải nguyên bản.** Không lấy tên, nhân vật, cốt truyện, chiêu, giao diện của Clair Obscur hay game khác.
6. Chữ người chơi đọc và tài liệu: tiếng Việt, câu ngắn, dễ hiểu. Tên file, biến, id: tiếng Anh. Tên riêng đã có (Miran, Dawn Meadow, Sylvan Warden…) giữ nguyên.
7. **Không đổi id cũ** (heroId, skillId, bossId, anchorId, chestId, gatekeeperId, mapId). Hồ sơ người chơi đang lưu các id này. Hồ sơ cũ thiếu trường mới vẫn phải chơi được bình thường.
8. Trận đấu phải **tất định**: chỉ dùng `ctx.rng`. Không `Math.random`, không `Date.now` trong engine, hero-kits, boss-mechanics.
9. Không nhấp nháy quá 3 lần mỗi giây. Tôn trọng `prefers-reduced-motion`. Pixel sắc nét, không làm mờ sprite.
10. **Báo cáo trung thực.** Chỉ nói "đã chạy" với thứ đã chạy thật. Chưa xong thì nói chưa xong.

## 2. Công cụ

- `scripts/expedition/check.sh <tên> [file test]`: biên dịch riêng và chạy test. `CLIENT=1` để kiểm tra kiểu client. Không dùng `npm test` hay `server/dist` (giẫm lên nhau).
- `scripts/expedition/play.sh <tên> <cổng server> <cổng web> <lệnh>`: bật bản chơi thử tách biệt, chạy lệnh rồi tự tắt. Cổng của agent N: `41N0` và `41N1` (agent 10: `4200`, `4201`). Tối đa 3 bản cùng lúc trên máy, có thể phải chờ lượt. Luôn bọc `timeout 900`.
- `scripts/expedition/playlib.py`: lớp `Game` đăng nhập, bấm phím, chụp ảnh. Python: `~/.venvs/webapp-testing/bin/python`. Script chụp riêng để trong `server/tmp/<tên>/`. **Nhìn ảnh bằng công cụ Read** rồi mới kết luận đẹp hay xấu.
- Muốn chơi nhanh tới cảnh cần xem: sửa hồ sơ JSON trong `$PROFILE_DIR` của bản chơi thử mình (không bao giờ sửa `server/data`).
- `python3 tools/expedition/manifest_patch.py <file…>`: ghi asset mới vào manifest. Không tự sửa `manifest.json`.
- Bản gốc trước khi làm: `server/tmp/backup-before-011/`.

## 3. Ai sở hữu file nào

| # | Việc | File |
|---|---|---|
| 1 | Sprite 8 hướng | `tools/expedition/build_movement8.py` (+ file phụ `movement8_*.py`), `database-astral-expedition/units/**/*-movement8.png`, `units/npcs/*`, `server/test/expedition-assets-and-e2e.test.cjs`, `server/test/expedition-movement8.test.cjs` |
| 2 | Bản đồ | `shared/src/expedition/realms.ts`, `tools/expedition/redraw_realm_maps.py`, `export_overworld_terrain.py`, `export_traversal_tiles.py`, `export_meadow_landscape.py`, `meadow_landscape.py`, `pixel_worlds.py`, `tools/expedition/map_*.py` mới, `database-astral-expedition/maps/*`, `overworld/*` (trừ `overworld/nodes`), `structures/*`, `server/test/expedition-realms-gatekeepers.test.cjs`, `server/test/expedition-maps.test.cjs` |
| 3 | Thế giới lúc chạy | `client/src/expedition/overworldRenderer.ts`, `overworldScenery.ts`, file mới `overworld-*.ts(x)`, `expedition.css`, `store.ts` |
| 4 | Sinh tồn | `shared/src/expedition/survival.ts`, `server/src/game/expedition/expedition-survival.ts`, `client/src/expedition/survival-ui.tsx`, `survival.css`, `rest-screen.tsx`, `tools/expedition/export_survival_art.py`, `overworld/nodes/*`, `ui/survival/*`, `server/test/expedition-survival.test.cjs` |
| 5 | Lối đánh 13 Anh Hùng | `shared/src/expedition/battle-engine.ts`, `combat-hooks.ts`, `combat-rules.ts`, `hero-kits.ts`, `heroes.ts`, `skill-tree.ts`, `server/test/expedition-battle-engine.test.cjs`, `expedition-combat-systems.test.cjs`, `expedition-hero-kits.test.cjs` |
| 6 | Cơ chế Trùm, Gác Cổng, quái | `shared/src/expedition/boss-mechanics.ts`, `bosses.ts`, `gatekeepers.ts`, `enemy-ai.ts`, `monster-moves.ts`, `bestiary.ts`, `server/test/expedition-bosses.test.cjs`, `expedition-boss-mechanics.test.cjs`. Được Edit nhỏ trong `battle-engine.ts` để thêm lời gọi hook địch (báo agent 5 trong báo cáo) |
| 7 | Hoạt ảnh và thao tác ra đòn | `client/src/expedition/hero-choreo.ts`, `attack-command.tsx`, `attack-command.css`, file mới `attack-*.ts(x)`, `hero-fx-*.ts`, `sound.ts`, `tools/expedition/pixel_vfx.py`, `export_hero_vfx.py`, `database-astral-expedition/vfx/*` |
| 8 | Sân đấu và HUD | `client/src/expedition/battle3d.ts`, `battleRenderer.ts`, `battle-hud.tsx`, `battle-status.tsx`, file mới `battle-*.ts(x)`, `battle-hud.css`, `result-ui.tsx`, `tools/expedition/export_3d_arenas.py`, `export_battle_scenes.py`, `battle-scenes/*` |
| 9 | Cốt truyện, nhiệm vụ, dân cư | `shared/src/expedition/story.ts`, `quests.ts`, `npcs.ts`, `server/src/game/expedition/expedition-quests.ts`, `client/src/expedition/story-ui.tsx`, `quest-ui.tsx`, `quest.css`, `chapter-tips.tsx`, `server/test/expedition-quests.test.cjs`, `expedition-story.test.cjs` |
| 10 | Cân bằng | `shared/src/expedition/tuning.ts`, `balance.ts`, `progression.ts`, `scripts/expedition/sim-*.cjs`, `server/test/expedition-progression.test.cjs`, `expedition-balance.test.cjs` |
| Điều phối | Nối và kiểm tra | `client/src/components/ExpeditionBoard.tsx`, `client/src/expedition/rpc.ts`, `controls.ts`, `menu-ui.tsx`, `ui.css`, `server/src/game/expedition/expedition.service.ts`, `game.gateway.ts`, `types.ts`, các file còn lại |

Cần sửa file của **Điều phối**: viết rõ đoạn mã muốn thêm và lý do vào mục "Cần nối" trong báo cáo cuối.

## 4. Hợp đồng dữ liệu

### 4.1 Sheet 8 hướng
- File: `units/<loại>/<id>-movement8.png`, ô 64×64, 6 cột. Sheet cũ `-movement.png` giữ nguyên.
- Thứ tự hướng (hàng): `down, down_left, left, up_left, up, up_right, right, down_right` (`DIRECTIONS_8` trong types.ts).
- `heroes` (cả trang phục trong `heroes/variants/`) và `npcs`: 24 hàng = đứng ×8, đi ×8, chạy ×8 → 384×1536.
- `gatekeepers`, `monsters`, `animals`, `bosses`: 8 hàng đi → 384×512. Trùm ô 96×96 → 576×768 (dựng từ sprite trận).
- Chân chạm đất cùng một mốc y trong mọi ô; kích thước nhân vật không nhảy giữa các hướng và giữa đứng/đi/chạy.
- 12 NPC: `elder, smith, herbalist, hunter, cook, scholar, child, merchant, soldier, fisher, nomad, lamplighter` → `units/npcs/<key>-movement8.png`.
- Client chưa thấy sheet mới thì lùi về sheet cũ.

### 4.2 Bản đồ
- Gid và kích thước ô giữ nguyên: 1 cỏ, 2 cỏ cao, 3 đường, 4 chặn, 5 nước, 6 bệ, 7 cổng, 8 bàn thờ. Đi được: 1, 2, 3, 6, 8 và 7 khi Gác Cổng đã hạ.
- Mỗi vùng thêm: 4 `npcSlots` (`<mapId>_npc_1..4`), 4 `loreSpots` (`<mapId>_lore_1..4`), 16–20 `resourceNodes` (`<mapId>_node_01..`), `lights`, 1–2 rương ẩn (`hidden: true`, id mới).
- Loại tài nguyên (`kind`): `wood, stone, ore, herb, berry, mushroom, fiber, fish, crystal`, và `relic` (đặc sản vùng).
- Bản đồ được phép phân nhánh. `requiresGatekeepers` trên trạm nghỉ và rương quyết định điều kiện; bỏ trống là luật cũ theo x.
- Vị trí xuất phát, trạm nghỉ, rương, bàn thờ, cổng: luôn đi bộ tới được (kiểm bằng loang).

### 4.3 Lối đánh Anh Hùng (agent 5 làm luật, agent 7 làm thao tác và hoạt ảnh)

| heroId (tên) | Cơ chế riêng | Kiểu bấm |
|---|---|---|
| gustave_blade (Miran) | **Gió Nối**: đổi chiêu liên tục thì tích Gió, lặp chiêu thì tan; đủ Gió mở Bão Kiếm | `rhythm` (during) |
| celine_prism (Karen) | **Bảng Màu**: mỗi chiêu chọn 1 trong 3 màu, hai màu liền nhau trộn ra hiệu ứng mới | `paint` (before) |
| bastian_aegis (Park) | **Nợ Thép**: cất sát thương đã đỡ/chịu, đỡ thay đồng đội, trả lại gấp bội | `balance` (before) |
| lyra_frostbow (Se Ok) | **Đường Ngắm**: không bị đánh trúng thì ngắm sâu thêm, đánh dấu điểm yếu, xuyên giáp | `hold_release` (before) |
| kestrel_dune (Kai) | **Điệu Múa Cát**: thứ tự 3 bước múa tạo thành kết điệu khác nhau | `sequence` (before) |
| nereus_tide (Nerio) | **Con Nước**: triều lên / triều xuống đổi mỗi lượt, cùng chiêu thành hồi máu hoặc công phá | `tide` (before) |
| corvus_night (Corvin) | **Bóng Săn**: ẩn mình, đặt dấu săn, kết liễu mục tiêu yếu, đánh tiếp khi hạ gục | `draw` (before) |
| ignis_valkyrie (Rhea) | **Lò Nhiệt**: tăng nhiệt để mạnh hơn, quá nhiệt thì tự bỏng nhưng nổ lớn | `overheat` (before) |
| marina_abyss (Mara) | **Khúc Ca Vực Sâu**: bài hát kéo dài nhiều lượt, ghép nốt thành khúc, bị đánh mạnh thì đứt | `melody` (during) |
| aurelia_eclipse (Aurelia) | **Nhật – Nguyệt**: hai thế kiếm, đổi thế đúng lúc thành Nhật Thực | `sweep` (before) |
| seraph_glacier (Soren) | **Giáp Băng**: mảnh giáp vừa đỡ vừa làm đạn, đóng băng rồi đập vỡ | `charge` (before) |
| lumina_chrono (Luma) | **Kim Đồng Hồ**: đổi thứ tự lượt, lặp lại chiêu đồng đội, tua lại vết thương | `clock` (before) |
| jung_afterglow (Jung) | **Tàn Ảnh**: để lại vết chém nổ chậm, máu càng thấp càng nguy hiểm | `alternate` (during) |

Mỗi người phải khác nhau ở cả bốn thứ: cách nạp sức, quyết định mỗi lượt, rủi ro, và cách kết trận. Bỏ kiểu "thanh tích giống hệt nhau, chỉ khác phần thưởng".

### 4.4 Cơ chế Trùm (agent 6)
Mỗi Trùm một bài toán riêng, đọc được trên màn hình và có cách hoá giải:
Sylvan Warden — mầm rễ mọc, không diệt thì Trùm hồi máu. Boreal Chevalier — mảnh giáp băng, đỡ đủ nhịp mới vỡ; xuống ngựa ở pha 2. Chronos Khepri — đồng hồ cát lật: tua lại máu, đảo thứ tự lượt. Leviathan Sovereign — mực nước dâng, lặn (không chọn được), nuốt một người. Vulcan Titan — nhiệt lò và từng bộ phận phá được. Nocturne Weaver — tơ nối hai người (chia sát thương), phân thân giả, nhịp nhử. Seraphina — kết hợp nhiều luật theo pha, có khoảnh khắc lật ngược bằng đỡ đòn.
20 Gác Cổng: mỗi con một luật nhỏ riêng. Quái thường: mỗi loài một thói quen riêng (trốn, gọi bầy, trộm AP, nổ khi chết…).

### 4.5 Cốt truyện (chung cho mọi agent)
**Lửa Quê.** Cứ trăm đêm một lần, *Triều Sao* hạ thấp và hút hơi ấm của mặt đất. Làng nào tắt lửa thì người trong làng ngủ mãi. Đoàn thám hiểm mang ngọn lửa cuối của làng Lò Cũ, đi qua bảy vùng để thắp lại bảy đài lửa (chính là các lửa trại). Trùm mỗi vùng là một **người giữ lửa** đã quên mình là ai. **Seraphina, Người Giữ Cực Quang** gom tiếng nói của người đã mất vào cực quang để họ khỏi tan biến; chính việc đó làm trời nặng thêm và hạ thấp. Hạ Seraphina nghĩa là để họ ra đi. Kết truyện là một lựa chọn thật của người chơi.
Chủ đề: giữ ấm, chia lửa, và học cách buông. Vì vậy sinh tồn (bữa ăn, hơi ấm, trại lửa) gắn thẳng với truyện. Không có "hoạ sĩ xoá người", không con số đếm ngược, không bức tranh.

## 5. Báo cáo cuối của mỗi agent
Ngắn gọn bằng tiếng Việt: (1) đã làm gì, (2) đã chạy gì và kết quả thật, (3) còn thiếu hoặc lỗi gì, (4) "Cần nối": việc cần điều phối làm, kèm đoạn mã.
