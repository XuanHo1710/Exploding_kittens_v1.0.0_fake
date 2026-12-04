# Đợt 013: Astral Expedition — icon chiêu, cây kỹ năng, chiêu quái và Trùm, dáng đi, bản đồ lớn, sinh tồn dễ hơn

Ngày: 2026-12-04. Người điều phối giữ file này. Mỗi agent đọc toàn bộ trước khi làm.

## 1. Người dùng muốn gì

Nguyên văn: "game đang hơi khê … làm nó dễ hơn tí … thiết kế icon chiêu thức … cả cây kĩ năng … các con boss, quái thiêu chiêu thức đánh cũng khác và đa dạng hơn … icon chiêu đa dạng hơn … thật sinh động và hùng vĩ … thiết kế hướng di chuyển đẹp mắt hơn … như 1 con game game of the year … thiết kế map rộng hơn và đầy thử thách hơn".

Tóm lại:

1. Sinh tồn và trận đánh **dễ hơn một chút**, nhất là ở chế độ mặc định Cốt truyện.
2. Icon chiêu đẹp, đa dạng, nhìn là biết chiêu làm gì.
3. Cây kỹ năng cũng có icon riêng cho từng nút.
4. Quái, Gác Cổng và Trùm có chiêu **khác nhau thật** (cách ra đòn, nhịp, cách né), không trùng tên chung chung.
5. Dáng đi 8 hướng mượt, có hồn.
6. Bản đồ **rộng hơn**, nhiều thử thách hơn (bẫy, đường vòng, câu đố) và **hùng vĩ** hơn (cảnh xa, vách đá, thác, công trình khổng lồ, trời đất chuyển động).

## 2. Luật cứng cho mọi agent

- **Tuyệt đối không mở web, game, trình duyệt, Playwright hay Chromium, kể cả headless.** Không chạy `scripts/expedition/play.sh`, vite, server, `npm run dev`. Không phát âm thanh. Người dùng đang làm ở công ty.
- Chỉ kiểm bằng lệnh: `scripts/expedition/check.sh <tên-agent> [file test]` (thêm `CLIENT=1` để kiểm kiểu client), `npx tsc --noEmit` trong `client/`, script Python hay Node xuất ảnh ra file rồi xem bằng công cụ Read.
- Chỉ sửa file trong phần của mình (mục 3). Cần file của người khác thì ghi yêu cầu vào `specs/013-expedition-goty/requests.md` (mỗi dòng: agent, file, việc cần), điều phối sẽ nối.
- File dùng chung có ghi "chỉ thêm" thì sửa bằng công cụ Edit, thay đúng một đoạn nhỏ. Không ghi đè cả file.
- Không xoá dữ liệu người dùng. Không đụng `bansung`, `mk`, `thap`, `bellwind`, `specs/009`, `specs/010`, `/home/xuanho/XuanHo/pixelfx`.
- Không commit, không push.
- Asset tự vẽ bằng code (Python/PIL, pixelfx). Không tải ảnh trên mạng.
- Ghi asset mới vào manifest bằng `python3 tools/expedition/manifest_patch.py <đường dẫn trong bundle>` (có khoá, chạy song song được).
- Không giả kết quả test. Test hỏng do phần người khác thì ghi rõ, đừng sửa bừa.
- Viết chữ trong game bằng tiếng Việt có dấu, câu ngắn, dễ hiểu.
- Bản sao lưu trước đợt: `server/tmp/backup-before-013/`.

## 3. Ai giữ file nào

| # | Việc | File được sửa |
|---|---|---|
| 1 | Icon 104 kỹ năng | `tools/expedition/export_skill_icons.py` (tách thêm `skill_icons_*.py`), `database-astral-expedition/ui/skill-icons.{png,json}`, `client/src/expedition/skill-glyph.tsx`, `client/src/expedition/skill-icons.css` (mới), `server/test/expedition-skill-icons.test.cjs` (mới) |
| 2 | Cây kỹ năng: icon từng nút, giao diện cây | `shared/src/expedition/skill-tree.ts`, `client/src/expedition/skill-tree-ui.tsx`, `client/src/expedition/skill-tree.css` (mới), `tools/expedition/export_tree_icons.py` (mới), `ui/tree-icons.{png,json}` (mới), `server/test/expedition-skill-tree.test.cjs` (mới) |
| 3 | HUD trận: thanh chiêu có icon và hồi chiêu, icon đòn quái sắp đánh, icon trạng thái | `client/src/expedition/battle-hud.tsx`, `battle-hud.css`, `battle-choice.tsx`, `battle-telegraph.ts`, `tools/expedition/export_foe_move_icons.py` (mới), `export_status_icons.py`, `ui/foe-move-icons.{png,json}` (mới), `ui/status-icons.png`, `server/test/expedition-battle-hud.test.cjs` (mới) |
| 4 | Chiêu quái thường và thú: luật, vũ đạo, hiệu ứng | `shared/src/expedition/monster-moves.ts`, `enemy-ai.ts`, `bestiary.ts`, `realtime-patterns-wild.ts`, `client/src/expedition/foe-choreo-wild.ts`, `foe-choreo-beasts.ts`, `foe-choreo-species.ts`, `tools/expedition/pixelfx/src/fx/astral-monsters/**` (mới), `tools/expedition/pixelfx/recipes/agent4.json` (mới), `vfx/pixelfx/astral-monsters/**`, `server/test/expedition-foe-species.test.cjs`, `expedition-monster-moves.test.cjs` (mới). Chỉ thêm: `client/src/expedition/foe-choreo.ts` |
| 5 | Chiêu Gác Cổng, Quán Quân, 7 Trùm: luật, vũ đạo, hiệu ứng | `shared/src/expedition/battle-engine.ts`, `combat-*.ts`, `boss-mechanics*.ts`, `bosses.ts`, `gatekeepers.ts`, `champions.ts`, `realtime-patterns.ts`, `realtime-patterns-{gates,lords,champions,kit}.ts`, `client/src/expedition/foe-choreo.ts`, `foe-choreo-{core,fx,acts,accents,gates,lords-a,lords-b,cinema,cinema-art}.ts`, `battle-fx-keys.ts`, `battle-cinema.tsx`, `tools/expedition/pixelfx/src/fx/astral-bosses/**`, `recipes/agent3.json`, `vfx/pixelfx/astral-bosses/**`, test Trùm, Gác Cổng, Quán Quân, `expedition-realtime-patterns.test.cjs`, `expedition-battle-engine.test.cjs` |
| 6 | Thế giới sống động, hùng vĩ: trời, ánh sáng, thời tiết, cảnh xa, nước, cây lay, chim, bụi chân, máy quay | `client/src/expedition/overworldRenderer.ts`, `overworldScenery.ts`, `overworld-{light,weather,groundfx,wildlife,fx,camera}.ts`, `tools/expedition/pixelfx/src/fx/astral-world/**`, `recipes/agent1.json`, `vfx/pixelfx/astral-world/**`, `server/test/expedition-world-ambience.test.cjs` (mới) |
| 7 | Dáng đi 8 hướng và cảm giác di chuyển | `tools/expedition/movement8_*.py`, `build_movement8.py`, `units/*/*-movement8.png`, `client/src/expedition/overworld-sprites.ts`, `overworld-motion.ts` (trừ khối `<hazards>` và `<hazards-push>`), `server/test/expedition-movement8.test.cjs` |
| 8 | Bản đồ rộng hơn, hùng vĩ hơn (7 vùng gốc + 14 khu con) | `shared/src/expedition/realms.ts`, `zones*.ts`, `zones-portals.ts`, `zones-data-*.ts`, `tools/expedition/map_*.py`, `redraw_realm_maps.py`, `export_overworld_terrain.py`, `export_traversal_tiles.py`, `database-astral-expedition/maps/**`, `server/test/expedition-maps.test.cjs`, `expedition-zones.test.cjs`, `expedition-realms-gatekeepers.test.cjs` |
| 9 | Thử thách trên bản đồ: bẫy mới, câu đố mới, quái tuần tra | `shared/src/expedition/puzzles*.ts`, `client/src/expedition/overworld-{core,areas,explore,places}.ts`, `overworld-map.tsx`, `puzzle-*.ts(x)`, `puzzle.css`, khối `<hazards>`/`<hazards-push>` trong `overworld-motion.ts`, `server/src/game/expedition/expedition-zones.ts`, `server/test/expedition-overworld.test.cjs`, `expedition-puzzles.test.cjs`, `expedition-hazards.test.cjs` (mới) |
| 10 | Dễ hơn: sinh tồn, độ khó, nhịp chơi, nhiệm vụ, lời nhắc | `shared/src/expedition/{survival,tuning,balance,progression}.ts`, `quest*.ts`, `story*.ts`, `npcs.ts`, `npc-dialogue*.ts`, `lore*.ts`, `client/src/expedition/{survival-ui,difficulty-ui,quest-ui,story-ui,chapter-tips}.tsx`, `survival.css`, `difficulty.css`, `server/src/game/expedition/expedition-quests.ts`, `scripts/expedition/sim-*.cjs`, test sinh tồn, độ khó, nhịp chơi, cân bằng, nhiệm vụ, truyện |
| Điều phối | Nối, kiểm cuối | `ExpeditionBoard.tsx`, `rpc.ts`, `menu-ui.tsx`, `ui.css`, `expedition.css`, `store.ts`, `types.ts`, `zone-types.ts`, `catalog.ts`, `heroes.ts`, `hero-kits*.ts`, server service/gateway, phần còn lại |

## 4. Hợp đồng giữa các agent

### 4.1 Loại đòn của quái (agent 4 → agent 3, 5)

Việc đầu tiên của agent 4: trong `monster-moves.ts` đổi kiểu đòn thành danh sách xuất được:

```ts
export const ENEMY_ATTACK_ANIMS = ['lunge', 'combo', 'leap', 'feint', 'spin', 'dash', 'projectile', 'barrage', 'slam', /* đòn mới */] as const;
export type EnemyAttackAnim = (typeof ENEMY_ATTACK_ANIMS)[number];
```

Agent 4 và 5 thêm loại mới thì thêm vào mảng này (agent 5 chỉ thêm, bằng Edit). Agent 3 vẽ icon cho **mọi** giá trị trong mảng, cộng 3 ô chung: `special` (Tuyệt Kỹ một mục tiêu), `special_aoe` (Tuyệt Kỹ cả đội), `unknown` (dự phòng). Test của agent 3 kiểm mọi giá trị đều có icon.

### 4.2 Bẫy trên bản đồ (agent 9 làm luật, agent 8 đặt lên bản đồ)

Lớp object `hazards` trong file `.tmj`, mỗi object là một hình chữ nhật (x, y, width, height tính bằng px, bội số của 32). `type` là một trong:

| type | Tác dụng (agent 9 làm) | Thuộc tính |
|---|---|---|
| `slow` | đi chậm (đã có) | — |
| `push` | gió, dòng chảy đẩy nhẹ (đã có) | `dx`, `dy` trong −1..1 |
| `ice` | mặt băng trơn: trượt theo đà, khó rẽ | — |
| `thorns` | bụi gai: đi qua mất ít Sức, chậm | — |
| `rockfall` | đá rơi theo nhịp: bóng báo trước, trúng thì bị đẩy lùi, mất ít Sức | `periodMs` (mặc định 2400), `offsetMs` |
| `geyser` | mạch nước, khí nóng phun theo nhịp: trúng thì bị hất ra rìa | `periodMs`, `offsetMs` |
| `dark` | vùng tối: tầm nhìn hẹp, có Đèn lồng thì sáng hơn | — |
| `heat` | hơi nóng: mất Sức chậm, nhưng ấm lên | — |

Luật công bằng: bẫy **không bao giờ giết** và **không bao giờ làm kẹt**. Luôn có báo trước nhìn thấy được và luôn có đường đi được. Phạt nhỏ: Sức, chút thời gian, bị đẩy lùi.

Agent 8 đặt bẫy ở đường phụ, lối tắt, rương ẩn, khu tinh anh. Đường chính chỉ có bẫy nhẹ. Agent 9 đọc các type trên, bỏ qua type lạ.

### 4.3 Kích thước bản đồ (agent 8)

- Bản đồ cạnh lớn hơn 128 ô (4096 px) tự nạp nền theo mảnh 1024 px `terrain-<cx>-<cy>.png` (vùng gốc và khu con đều được, xem `terrainIsChunked` trong `client/src/expedition/store.ts`). Bản đồ nào vượt 128 ô thì phải xuất mảnh nền, **không** xuất `terrain.png` nguyên khối.
- Rộng hơn nhưng không lạc: có đường chính rõ, biển chỉ đường, điểm nghỉ đủ dày (cứ khoảng 40 ô có một chỗ nghỉ hoặc trạm).
- Mọi thang, dây, chỗ bám phải dẫn tới chỗ đi được khi đã mở khoá (đã có test trong `expedition-overworld.test.cjs`).
- Báo agent 10 số đo thời gian đi bộ mới bằng cách ghi vào `specs/013-expedition-goty/notes-maps.md`.

### 4.4 Icon (agent 1, 2, 3)

- Cùng một phong cách: pixel art, viền tối 1 px, sáng trên-trái, bóng dưới-phải, quầng sáng theo nguyên tố. Ô 64×64 trở lên, nền trong suốt.
- Mỗi icon phải khác nhau rõ ràng khi thu nhỏ còn 32 px. Không dùng một hình chung cho nhiều chiêu.
- Atlas JSON giữ dạng `{ cell, columns, rows, positions: { id: [cột, hàng] } }`.
- Xem trước bằng cách xuất ảnh phóng to ra `/tmp/claude-1000/...` hoặc `server/tmp/<agent>/`, rồi dùng Read để xem.

## 5. Kết thúc

Mỗi agent khi xong báo lại ngắn gọn: đã làm gì, file nào, test chạy ra sao (số đạt/hỏng thật), còn thiếu gì, cần điều phối nối gì.
