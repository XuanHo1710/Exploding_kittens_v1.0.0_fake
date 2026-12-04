# Đợt 014: Astral Expedition — thêm loài quái, biến thể quái, tính chất quái

Ngày: 2026-12-04. Người điều phối giữ file này. Mỗi agent đọc hết trước khi làm.

## 1. Người dùng muốn gì

Nguyên văn: "thiết kế thêm đa dạng chủng quái thêm biến thể của quái add vô đi tăng tính đa dạng của gameplay nữa".

Hiện có 29 loài quái thường. Mỗi vùng chỉ có 4–5 loài (vùng 1 có 8). Đợt này thêm:

- **14 loài mới**, 2 loài mỗi vùng, hình dáng và cách đánh khác hẳn loài cũ.
- **14 biến thể**: loài cũ mang màu, nguyên tố, chi tiết mới, xuất hiện ở vùng khác, kèm một **tính chất** riêng.
- **9 tính chất** (trait) làm trận đánh đổi cách chơi. Con đầu đàn tinh anh cũng có tính chất.
- **Sổ Quái Vật**: xem loài đã gặp, đã hạ, điểm yếu, tính chất, chiêu.

Sau đợt này có 57 loại quái thường.

## 2. Luật cứng (giống đợt 013)

- **Tuyệt đối không mở web, game, trình duyệt, Playwright, Chromium, kể cả headless.** Không chạy `play.sh`, vite dev, server. Người dùng đang làm ở công ty.
- Chỉ kiểm bằng lệnh: `scripts/expedition/check.sh <tên-agent> [file test]` (thêm `CLIENT=1` để kiểm kiểu client), script Python hay Node xuất ảnh ra file rồi xem bằng Read.
- Chỉ sửa file của mình (mục 4). Cần file người khác thì ghi vào `specs/014-expedition-bestiary/requests.md`.
- File chung ghi "chỉ thêm" thì sửa bằng công cụ Edit, thay một đoạn nhỏ. Không ghi đè cả file.
- Không commit, không push. Không tải ảnh trên mạng. Không đụng game khác (bansung, mk, thap, bellwind).
- Chạy `build_units.py` luôn qua khoá, vì nó ghi chung `data/expedition/units.json` và manifest:
  `flock server/tmp/.build-units.lock python3 tools/expedition/build_units.py --only <id,...>`
- Ghi asset vào manifest: `python3 tools/expedition/manifest_patch.py <đường dẫn trong bundle>` (đã có khoá).
- Game vừa được làm **dễ hơn** ở đợt 013. Quái mới không được khó hơn quái cũ cùng vùng. Tính chất phải dễ nhìn ra và có cách xử lý rõ.
- Chữ trong game: tiếng Việt có dấu, câu ngắn. Tên quái giữ kiểu tên riêng tiếng Anh như loài cũ ("Emerald Slime"), mô tả bằng tiếng Việt.

## 3. Danh sách chốt (mọi agent dùng đúng id này)

### 3.1 Loài mới

| id | Vùng | Kiểu thân (rig) | Nguyên tố | Lối đánh (`style`) | Ý tưởng |
|---|---|---|---|---|---|
| `thorn_beetle` | 01-dawn-meadow | arthropod (bọ cánh cứng) | Verdant | guardian | Bọ giáp gai, cuộn tròn lăn húc |
| `pollen_sprite` | 01-dawn-meadow | floater (tiên nhỏ) | Verdant | caster | Rắc phấn hoa gây buồn ngủ, chậm |
| `frost_lynx` | 02-everfrost-peaks | quadruped (mèo rừng) | Frost | beast | Nấp trong tuyết rồi vồ |
| `glacier_golem` | 02-everfrost-peaks | humanoid golem | Frost | guardian | Chậm, đập băng nặng, báo trước dài |
| `dune_scorpion` | 03-sunken-dunes | arthropod (bọ cạp) | Solar | skirmisher | Kẹp rồi chích đuôi |
| `sand_djinn` | 03-sunken-dunes | floater (thần đèn) | Solar | caster | Lốc cát, ảo ảnh |
| `abyss_eel` | 04-abyssal-sanctum | serpent (lươn) | Tide | beast | Phóng điện theo đường thẳng |
| `puffer_mine` | 04-abyssal-sanctum | blob (cá nóc) | Tide | swarm | Phồng lên rồi nổ gai |
| `magma_slug` | 05-cinder-caldera | blob (sên) | Pyre | brute | Bò để lại vệt lửa |
| `ash_harpy` | 05-cinder-caldera | flyer (chim) | Pyre | skirmisher | Bổ nhào, quạt tro |
| `shade_stalker` | 06-nocturne-veil | humanoid gầy (sát thủ) | Astral | skirmisher | Lẩn vào bóng rồi đâm |
| `bone_hound` | 06-nocturne-veil | quadruped (chó xương) | Astral | beast | Cắn theo bầy, tru gọi |
| `aurora_ray` | 07-aurora-zenith | flyer (cá đuối bay) | Frost | caster | Sóng sáng cực quang |
| `crystal_mantis` | 07-aurora-zenith | arthropod (bọ ngựa) | Solar | skirmisher | Chém lưỡi hái pha lê |

Agent A vẽ 8 loài vùng 1–4. Agent B vẽ 6 loài vùng 5–7.

### 3.2 Biến thể

Biến thể dùng chung kiểu thân và bộ chiêu gốc với loài gốc, nhưng có màu, nguyên tố, chi tiết riêng và một tính chất.

| id | Loài gốc | Vùng xuất hiện | Nguyên tố | Tính chất | Ý tưởng hình |
|---|---|---|---|---|---|
| `golden_hare` | `rabbit` | 01-dawn-meadow | Solar | `swift` | Thỏ lông vàng hiếm, hạ được thì thưởng thêm |
| `briar_chieftain` | `briar_goblin` | 01-dawn-meadow | Verdant | `leader` | Goblin đội mũ lông chim, giáo gai to hơn |
| `frost_slime` | `verdant_slime` | 02-everfrost-peaks | Frost | `splitter` | Slime băng có tinh thể nhọn |
| `snow_boar` | `wild_boar` | 02-everfrost-peaks | Frost | `armored` | Heo rừng lông trắng, giáp băng trên lưng |
| `sun_moth` | `prism_moth` | 03-sunken-dunes | Solar | `regen` | Bướm cánh vàng cam |
| `sand_bandit` | `highway_bandit` | 03-sunken-dunes | Solar | `vampiric` | Đạo tặc khăn sa mạc |
| `tide_slime` | `verdant_slime` | 04-abyssal-sanctum | Tide | `regen` | Slime nước trong, có bọt |
| `deep_wisp` | `frost_wisp` | 04-abyssal-sanctum | Tide | `volatile` | Đốm sáng biển sâu xanh lục |
| `ember_bat` | `dusk_bat` | 05-cinder-caldera | Pyre | `volatile` | Dơi cánh than đỏ |
| `ash_spider` | `venom_spider` | 05-cinder-caldera | Pyre | `thorny` | Nhện đá tro, gai lửa |
| `void_slime` | `verdant_slime` | 06-nocturne-veil | Astral | `splitter` | Slime tím đen lấp lánh sao |
| `phantom_fox` | `red_fox` | 06-nocturne-veil | Astral | `swift` | Cáo hồn mờ, đuôi khói |
| `crystal_spider` | `venom_spider` | 07-aurora-zenith | Frost | `armored` | Nhện pha lê trong suốt |
| `storm_yeti` | `yeti_brute` | 07-aurora-zenith | Astral | `enraged` | Người tuyết cực quang, lông ánh tím |

Agent C vẽ 14 biến thể.

### 3.3 Tính chất (trait)

Agent R làm luật, agent U làm hiển thị, agent C vẽ icon.

| id | Tên | Tác dụng (gợi ý, R chốt số) | Cách xử lý của người chơi |
|---|---|---|---|
| `armored` | Bọc Giáp | Nhận ít sát thương hơn (khoảng −35%) cho tới khi bị Phá Thế | Dùng đòn Phá Thế trước |
| `enraged` | Cuồng Nộ | Dưới 40% máu thì đánh mạnh hơn (+25%), có ánh đỏ báo hiệu | Dồn sát thương hoặc phòng thủ khi nó đỏ |
| `splitter` | Phân Thân | Chết thì tách thành 2 con nhỏ (25% máu, không thưởng) | Dùng đòn đánh nhiều mục tiêu |
| `volatile` | Dễ Nổ | Chết thì nổ sau một nhịp báo trước | Né hoặc Đỡ lúc nó nổ |
| `regen` | Tự Hồi | Hồi chút máu mỗi lượt, cho tới khi trúng nguyên tố khắc nó | Đánh đúng điểm yếu |
| `thorny` | Gai Phản | Đánh gần thì bị dội lại chút sát thương | Đánh xa hoặc dùng phép |
| `swift` | Nhanh Nhẹn | Ra đòn thường hơn, máu ít hơn | Hạ nhanh trước |
| `leader` | Đầu Đàn | Đồng đội mạnh hơn khi nó còn sống | Hạ nó trước |
| `vampiric` | Hút Máu | Hồi máu theo sát thương gây ra | Đỡ đòn, hạ nhanh |

Icon tính chất: `ui/trait-icons.png` + `.json` (`{cell, columns, rows, positions: {traitId: [cột, hàng]}}`).

### 3.4 Dữ liệu chung (agent R làm trước tiên, trong 30 phút đầu)

Trong `shared/src/expedition/bestiary.ts`:

- `MonsterDef` thêm trường tuỳ chọn `baseId?: string` (biến thể trỏ về loài gốc) và `traits?: readonly MonsterTraitId[]`.
- `EXPEDITION_MONSTERS` thêm đủ 28 id ở mục 3.1 và 3.2, với `dir: 'monsters'`.
- File mới `shared/src/expedition/monster-traits.ts` xuất:
  - `MONSTER_TRAIT_IDS`;
  - `type MonsterTraitId`;
  - `MONSTER_TRAITS` (gồm `nameVi`, `descVi`, `counterVi`);
  - hàm `monsterSpeciesOf(monsterId)`: trả `baseId` nếu là biến thể, không thì trả chính id.

Agent M, U, C đọc các thứ này. Nếu chưa có thì đọc trực tiếp bảng ở file này, rồi kiểm lại sau.

Ảnh quái: mỗi id (loài mới và biến thể) có đủ 4 sheet giống loài cũ: `units/monsters/<id>-battle.png` (1152×768), `-battle2.png` (1152×1536), `-movement.png` (384×256), `-movement8.png` (384×512). Client tìm ảnh theo `spriteKey = monsterId`.

## 4. Ai giữ file nào

| Agent | Việc | File được sửa |
|---|---|---|
| R | Luật và dữ liệu: loài, biến thể, tính chất, nơi xuất hiện, Sổ Quái Vật lưu ở máy chủ | `shared/src/expedition/bestiary.ts`, `monster-traits.ts` (mới), `boss-mechanics-wild.ts`, `battle-engine.ts`, `combat-hooks.ts`, `combat-rules.ts`; nơi đặt đàn quái của khu con nếu nằm ngoài `zones-data-*` (tìm `buildZonePacks`); máy chủ: chỗ ghi kết quả trận để lưu `profile.bestiary` (tìm trong `server/src/game/expedition/`); `shared/src/expedition/types.ts` chỉ thêm trường `bestiary`; test `expedition-bestiary.test.cjs` (mới), `expedition-monster-traits.test.cjs` (mới) |
| A | Vẽ 8 loài mới vùng 1–4 | `tools/expedition/roster_species_a.py`, file mới `tools/expedition/battle2_foe_species_a.py`, `movement8_foe_species_a.py` nếu cần; ảnh 4 sheet của 8 id |
| B | Vẽ 6 loài mới vùng 5–7 | `tools/expedition/roster_species_b.py`, file mới `battle2_foe_species_b.py`, `movement8_foe_species_b.py` nếu cần; ảnh 4 sheet của 6 id |
| C | Vẽ 14 biến thể + icon tính chất | `tools/expedition/roster_variants.py`, file mới `battle2_foe_variants.py`, `export_trait_icons.py`; ảnh 4 sheet của 14 id; `ui/trait-icons.{png,json}` |
| M | Chiêu, vũ đạo, hiệu ứng cho 14 loài mới và 14 biến thể | `shared/src/expedition/monster-moves.ts`, `realtime-patterns-wild.ts`, `client/src/expedition/foe-choreo-species.ts`, `foe-choreo-wild.ts`, `foe-choreo-beasts.ts`, `tools/expedition/pixelfx/src/fx/astral-monsters/**`, `recipes/agent4.json`, `vfx/pixelfx/astral-monsters/**`, test `expedition-monster-moves.test.cjs`, `expedition-foe-species.test.cjs` |
| U | Sổ Quái Vật, huy hiệu tính chất trong trận và trên bản đồ | `client/src/expedition/bestiary-ui.tsx` (mới), `bestiary.css` (mới), `battle-mech-hud.tsx`, `battle-hud.tsx` (chỉ phần tên địch), `battle-hud.css`, `overworld-explore.ts`, `overworld-places.ts`, test `expedition-bestiary-ui.test.cjs` (mới) |
| Điều phối | Nối và kiểm cuối | `ExpeditionBoard.tsx`, `menu-ui.tsx`, `rpc.ts`, server service/gateway, phần còn lại |

File dùng chung, chỉ sửa nhỏ bằng Edit:

- `tools/expedition/build_units.py`, `battle2_foe.py`, `battle2_foe_core.py`, `build_movement8.py`, `movement8_core.py`, `movement8_foe_rig.py`, `rig_beasts.py`, `rig_humanoid.py`: các agent vẽ A, B, C có thể cần thêm kiểu chi tiết (ví dụ càng bọ cạp, cánh cá đuối). Thêm hàm hoặc nhánh mới, không đổi hành vi của loài cũ. Sau khi sửa, kiểm lại vài loài cũ vẫn ra ảnh y hệt: so mã băm với manifest.
- `client/src/expedition/foe-choreo.ts`: agent M chỉ thêm dòng đăng ký.

## 5. Xong việc thì báo

Báo lại ngắn gọn, tiếng Việt dễ hiểu, gồm:

- đã làm gì;
- file nào;
- ảnh xem trước nằm ở đâu;
- số test đạt và hỏng thật;
- còn thiếu gì;
- cần điều phối nối gì.
