# Ghi chú bản đồ đợt 013 (agent 8)

Viết cho agent 10 (đo thời gian chơi) và điều phối. Số đo lấy bằng lệnh, không ước lượng:

    python3 tools/expedition/map_measure.py --json server/tmp/agent8/walk-after.json

- **Đường chính** = số ô đi bộ ngắn nhất qua các mốc bắt buộc. Vùng gốc: xuất phát → Gác Cổng 1 → 2 → 3 → bàn thờ Trùm (rào mở dần). Khu con: xuất phát → các mốc `mainPath` (cửa câu đố coi như đã mở).
- **Xa chỗ nghỉ nhất** = trên đường chính, ô xa nhất tới trạm nghỉ hoặc điểm xuất phát gần nhất (tính theo bước đi).
- Số "trước" đo trên bản sao lưu `server/tmp/backup-before-013` (file `server/tmp/agent8/walk-before.json`).

## 1. Kích thước và đường chính, trước → sau

| Bản đồ | Cỡ cũ | Cỡ mới | Đường chính cũ | Đường chính mới | Tăng | Xa chỗ nghỉ cũ | Xa chỗ nghỉ mới | Trạm nghỉ | Bẫy |
|---|---|---|---|---|---|---|---|---|---|
| `01-dawn-meadow` | 120×76 | 168×108 | 134 | 191 | +43% | 40 | 24 | 4 → 9 | 6 |
| `02-everfrost-peaks` | 104×64 | 148×92 | 204 | 290 | +42% | 71 | 26 | 2 → 7 | 9 |
| `03-sunken-dunes` | 108×64 | 152×92 | 214 | 293 | +37% | 72 | 27 | 2 → 8 | 13 |
| `04-abyssal-sanctum` | 104×64 | 148×92 | 165 | 236 | +43% | 55 | 26 | 2 → 7 | 16 |
| `05-cinder-caldera` | 104×64 | 148×92 | 259 | 376 | +45% | 68 | 25 | 2 → 11 | 12 |
| `06-nocturne-veil` | 104×64 | 148×92 | 119 | 170 | +43% | 69 | 21 | 2 → 7 | 9 |
| `07-aurora-zenith` | 128×72 | 180×102 | 161 | 225 | +40% | 57 | 23 | 3 → 9 | 9 |
| `01-dawn-meadow-wilds` | 144×96 | 200×136 | 354 | 492 | +39% | 60 | 37 | 5 → 9 | 8 |
| `01-dawn-meadow-dungeon` | 104×80 | 144×112 | 290 | 402 | +39% | 58 | 46 | 3 → 6 | 7 |
| `02-everfrost-peaks-wilds` | 144×96 | 200×136 | 261 | 367 | +41% | 64 | 28 | 5 → 9 | 9 |
| `02-everfrost-peaks-dungeon` | 104×80 | 144×112 | 235 | 325 | +38% | 48 | 34 | 3 → 6 | 7 |
| `03-sunken-dunes-wilds` | 144×96 | 200×136 | 274 | 377 | +38% | 56 | 36 | 5 → 9 | 13 |
| `03-sunken-dunes-dungeon` | 104×80 | 144×112 | 233 | 317 | +36% | 56 | 45 | 3 → 6 | 9 |
| `04-abyssal-sanctum-wilds` | 144×96 | 200×136 | 293 | 421 | +44% | 60 | 28 | 4 → 9 | 14 |
| `04-abyssal-sanctum-dungeon` | 104×80 | 144×112 | 217 | 302 | +39% | 64 | 43 | 3 → 6 | 11 |
| `05-cinder-caldera-wilds` | 144×96 | 200×136 | 343 | 503 | +47% | 110 | 47 | 5 → 9 | 7 |
| `05-cinder-caldera-dungeon` | 104×80 | 144×112 | 290 | 390 | +34% | 76 | 67 | 3 → 6 | 7 |
| `06-nocturne-veil-wilds` | 144×96 | 200×136 | 378 | 543 | +44% | 64 | 44 | 5 → 9 | 8 |
| `06-nocturne-veil-dungeon` | 104×80 | 144×112 | 262 | 358 | +37% | 59 | 42 | 3 → 6 | 7 |
| `07-aurora-zenith-wilds` | 144×96 | 200×136 | 296 | 413 | +40% | 45 | 39 | 5 → 9 | 8 |
| `07-aurora-zenith-dungeon` | 104×80 | 144×112 | 348 | 483 | +39% | 94 | 65 | 3 → 6 | 7 |

Tóm tắt: mọi bản đồ rộng thêm 37–47% mỗi chiều, đường chính dài thêm 34–47%. Chỗ nghỉ dày hơn hẳn: ở vùng gốc, không ô nào trên đường chính cách trạm quá 28 bước (trước là 40–72). Ở khu con khoảng cách xa nhất vẫn còn 28–67 bước, vì vướng giới hạn số trạm (khu hoang tối đa 9, hầm tối đa 6) và vì có cầu dài, hành lang hẹp không đặt trạm được. Dù vậy vẫn ngắn hơn trước (45–110).

Mọi bản đồ cạnh trên 128 ô (nay là cả 21) chỉ còn mảnh nền 1024 px `terrain-<cx>-<cy>.png`, không còn `terrain.png` nguyên khối.

## 2. Bẫy theo vùng (khớp bảng Chương của agent 10)

| Vùng | Bẫy nặng (chỉ ở đường phụ, gần rương và đàn tinh anh) | Bẫy nhẹ (được nằm trên đường chính) |
|---|---|---|
| 1 Dawn Meadow | bụi gai `thorns`, đá rơi `rockfall` | bùn `slow`, gió `push` |
| 2 Everfrost Peaks | băng trơn `ice`, đá rơi `rockfall` | `slow`, `push` |
| 3 Sunken Dunes | hơi nóng `heat`, mạch phun `geyser` | `slow`, `push` |
| 4 Abyssal Sanctum | mạch phun `geyser`, vùng tối `dark` | `slow`, `push` |
| 5 Cinder Caldera | đá rơi `rockfall`, hơi nóng `heat` | `slow`, `heat` |
| 6 Nocturne Veil | vùng tối `dark`, bụi gai `thorns` | `slow`, `dark` |
| 7 Aurora Zenith | băng trơn `ice`, gió `push` | `slow`, `push` |

Không lệch bảng Chương, agent 10 không cần sửa chữ. Bẫy nặng đặt cách đường chính ít nhất 5 bước; bẫy không đè điểm mốc, luôn có ít nhất 40% ô đi được, không bao giờ là lối duy nhất (test kiểm). Vùng gốc bây giờ cũng có lớp `hazards` trong `.tmj`.

## 3. Thêm mới (id cũ giữ nguyên, chỉ thêm vào cuối danh sách)

- **Trạm nghỉ vùng gốc**: `meadow_anchor_5..9`, `snow_anchor_3..7`, `desert_anchor_3..8`, `abyss_anchor_3..7`, `volcano_anchor_3..8`, `night_anchor_3..7`, `aurora_anchor_4..9` (tên tiếng Việt, `requiresGatekeepers` tính theo chỗ đứng).
- **Trạm nghỉ khu con**: `<zoneId>_anchor_6..9` (khu hoang), `<zoneId>_anchor_4..6` (hầm). Test khu con nới số trạm: khu hoang 4–9, hầm 2–6.
- **Dawn Meadow**: rương `meadow_chest_9`; dây đu `meadow_old_bridge_rope` qua cầu đá đổ (mở khi hạ Gác Cổng 1); thác Đồi Gió, tháp đổ, tượng hiệp sĩ đá ở Bọng Gai.
- **Vùng 2–7**: mỗi vùng thêm 1–2 công trình khổng lồ (tượng cổ, tháp đổ, cổng đỉnh núi ở vùng 7), biển chỉ đường cạnh Gác Cổng và trạm.
- Đã dời vài điểm khai thác 1–3 ô cho khỏi rơi vào ô chặn sau khi giãn (id giữ nguyên).
- `06-nocturne-veil_gk_1`: rào dời lên hàng 55 (đúng khe hẹp), vì hàng cũ sau khi giãn nằm giữa bãi trống, rào bị hở.

## 3b. Theo yêu cầu của agent 6 và agent 9

- **Thác**: mỗi chỗ nước chảy qua mặt vách có object `type: "waterfall"` (hình chữ nhật, bọt ở mép dưới) trong lớp `landmarks`. Không ghi cho thác băng ở vùng 2 và thác dung nham ở vùng 5, vì hiệu ứng bọt nước trắng không hợp.
- **Chân trời**: thuộc tính cấp bản đồ `horizon: "north"` chỉ bật ở `07-aurora-zenith` và `07-aurora-zenith-wilds` (đảo trên mây, mép bắc là rìa đất). Các bản đồ khác mép bắc là rừng hay vách liền, bật lên trông không hợp.
- **Mạch phun** (`geyser`) đặt thành cụm 2–3 miệng 2×2 ô, nhịp lệch nhau 0 / 800 / 1600 ms, đúng cỡ agent 9 đề xuất.
- **Câu đố mới**: đã đặt đủ 7 câu theo bảng trong `notes-puzzles.md`, đúng id agent 9 đề xuất (`01-dawn-meadow-dungeon_puzzle_4`, `02-everfrost-peaks-dungeon_puzzle_5`, `03-sunken-dunes-wilds_puzzle_3`, `04-abyssal-sanctum-dungeon_puzzle_5`, `05-cinder-caldera-dungeon_puzzle_6`, `06-nocturne-veil-wilds_puzzle_3`, `07-aurora-zenith-dungeon_puzzle_6`). Cả 7 là câu phụ (`optional`), không khoá cửa nào, có thưởng theo mức. Bia đặt ở bãi trống cách đường chính 2–14 bước; `crystal_switch` có sàn trống 11×9 ô quanh bia. Test khu con nới số câu đố: khu hoang 1–3, hầm 3–6.
- **Đường tuần tinh anh** (`patrols`): không thêm, để đàn tinh anh tự đi tuần như agent 9 đã làm.

## 3c. Lượt hai vùng gốc 2–7: nhánh phụ, lối tắt, công trình lớn

Làm tay trong `tools/expedition/map_branches.py` (viết theo ô mới, chạy sau khi giãn lưới). Mỗi vùng: 2 nhánh phụ có biển chỉ đường ở đầu nhánh, mỗi nhánh dẫn tới một công trình, một rương và một điểm ngắm, có bẫy theo bảng vùng nằm trên lối vào. Thêm 1 lối tắt. Đầu lối tắt nằm ở đoạn sau là một ô rào của Gác Cổng (ghi trong `realms.ts`), nên lần đầu đi không ngắn hơn; hạ Gác Cổng rồi mới vòng lại nhanh được.

| Vùng | Nhánh 1 (rương thường) | Nhánh 2 (rương ẩn) | Lối tắt | Ô rào thêm |
|---|---|---|---|---|
| `02-everfrost-peaks` | Cổng Hang Băng Cổ (`ice_cave_gate`), `snow_chest_4` (12, 62), băng trơn | Hang Băng Bắc, `snow_chest_5` (100, 7), đá rơi | thang `snow_frozenfall_ladder` (92, 23)→(92, 28), bờ hồ lên đường đỉnh | gk_2 [92, 23] |
| `03-sunken-dunes` | Nghĩa Địa Khổng Lồ (`titan_bones`), `desert_chest_4` (27, 12), hơi nóng | Thác Cát Đáy Hẻm (`colossus_head` + thác cát), `desert_chest_5` (72, 83), mạch phun | chỗ bám `desert_ridge_grip` (77, 45)→(89, 45), qua sống đá giữa hẻm | gk_2 [89, 45] |
| `04-abyssal-sanctum` | Bãi Xương Cá Voi (`whale_bones`), `abyss_chest_4` (37, 84), vùng tối | Xác Tàu Khổng Lồ (`great_hull` 13×5), `abyss_chest_5` (107, 24), mạch phun | dây `abyss_strait_rope` (59, 64)→(40, 64), từ vòng san hô về đảo đầu | gk_1 [59, 64] |
| `05-cinder-caldera` | Đền Bazan (`basalt_gate`, 2 tượng, 2 ống khói), `volcano_chest_4` (51, 76), đá rơi | (thay bằng bố cục mới, xem 3d) `volcano_chest_5` dời về lối mỏ (47, 39) | xích `volcano_chain_west` (24, 60)→(24, 70), qua sông dung nham tây về đường dưới | gk_2 [24, 60] |
| `06-nocturne-veil` | Tháp Đồng Hồ Cổ (`clock_tower` + `hanging_moon`), `night_chest_4` (6, 65), vùng tối | Sảnh Đêm Cổ (`night_hall`), `night_chest_5` (141, 12), bụi gai | chỗ bám `night_wall_grip` (117, 78)→(104, 78), qua tường thành đông từ rừng về phố | gk_2 [117, 78] |
| `07-aurora-zenith` | Mỏm Thác Trời (`wind_harp`), `aurora_chest_5` (75, 56), gió giật | Hố Sao Rơi (`star_crater` 8×4), `aurora_chest_6` (169, 54), băng trơn | dây `aurora_falls_rope` (78, 58)→(78, 76), từ mỏm thác xuống đảo phế tích | gk_1 [78, 58] |

- Công trình lớn làm điểm nhấn mỗi vùng: 2 `ice_cave_gate`, 3 `colossus_head`, 4 `great_hull`, 5 `basalt_gate` + `mine_crane`, 6 `night_hall`, 7 `star_crater`.
- Rương mới thêm vào cuối danh sách, id cũ giữ nguyên. Vùng 7 đã có `aurora_chest_4` nên rương mới là `_5`, `_6`.
- Đường chính không dài thêm (vùng 5 làm lại ở lượt sau, xem 3d).
- Đã kiểm từng lối tắt: khi chưa gắn ô rào, công cụ kiểm báo lọt sang đoạn sau hoặc đường chính ngắn đi; gắn ô rào xong thì hết lọt và đường chính trở về như cũ.
- Mỗi vùng gốc có tối đa 5 điểm ngắm. 2 điểm mới được ưu tiên, nên vài điểm tự đặt cũ bị bỏ hoặc dời chỗ (bảng mục 4 đã cập nhật).

## 3d. Vùng 5 làm lại bố cục (lượt ba)

Trước đây vùng 5 gần như một lối chữ Z dài, hai bên là bãi trống, không có chỗ nào phải chọn đường. Giờ có hai chỗ chọn đường thật, mỗi chỗ có một lối gần nhưng có bẫy và một lối xa nhưng an toàn. Hai lối gặp lại nhau ở hai đầu, nên đi hết một vòng là quay về trạm nghỉ.

| Chỗ chọn | Lối gần (có bẫy) | Lối xa (an toàn) | Trạm ở chỗ gặp |
|---|---|---|---|
| Dải nam: Hồ Dung Nham | Cầu Đá Hắc Diện, cầu đá dài 35 ô bắc thẳng qua hồ, `y` 80–82: hơi nóng giữa cầu, đá văng đầu đông | men bờ nam quanh hồ (`y` 86–88): 49 ô so với 39 ô qua cầu | `volcano_anchor_7` đầu đông (97, 77) |
| Dải giữa: Núi Lửa Mẹ | chân núi phía nam (`y` 58–60): đá rơi, hơi nóng | lối mỏ phía bắc (`y` 41–43): 56 ô so với 44 ô chân nam, có rương ẩn `volcano_chest_5` và trạm `volcano_anchor_10` | `volcano_anchor_5` đầu tây (41, 55) |

- **Núi Lửa Mẹ**: khối núi cao 26×10 ô giữa dải giữa, có vách đá quanh chân, trên đỉnh là hồ dung nham, ba cột khói bốc từ miệng núi. Đứng ngắm ở `vista_cinder_mother_volcano` (73, 44).
- **Hồ Dung Nham**: sông dung nham đổ vào hồ qua một eo phía bắc, có cột khói ở chỗ đổ. Đứng ngắm ở `vista_cinder_lava_lake` (63, 76), cạnh trạm mới.
- **Cột khói** (`smoke_column`): công trình mới vẽ bằng code trong `tools/expedition/map_landmarks.py`, không chặn đường.
- **Đường chính**: 360 → 376 ô (+4,4%, dưới mức 10%). Xa chỗ nghỉ nhất 29 → 25 ô.
- **Đã dời** (id giữ nguyên): `volcano_anchor_5` (54, 51) → (41, 55); `volcano_anchor_7` (83, 77) → (97, 77), kèm đèn trại; `volcano_chest_5` (54, 43) → (47, 39); `05-cinder-caldera_npc_2` (86, 82) → (86, 86); `05-cinder-caldera_npc_3` (71, 52) → (82, 56); `05-cinder-caldera_lore_1` (69, 84) → (69, 87); đàn quái (49, 52) → (33, 56).
- **Thêm trạm** (cuối danh sách): `volcano_anchor_9` Trại Bờ Hồ Lửa (66, 75), `volcano_anchor_10` Trại Lối Mỏ (62, 42), `volcano_anchor_11` Trại Dốc Tro (113, 55).
- Bỏ nhánh Mỏ Lửa của lượt hai (khối đá cũ giữa dải giữa giờ là Núi Lửa Mẹ); cần cẩu mỏ và xe quặng chuyển sang lối mỏ phía bắc.
- **Khu con vùng 5**: đã xem lại, không sửa. `05-cinder-caldera-wilds` có nhiều lối: hai đường song song phía tây, các vòng đường quanh bậc núi giữa. `05-cinder-caldera-dungeon` là vòng phòng quanh sảnh giữa: đi vòng trái, vòng phải, hoặc qua cầu giữa sảnh.

## 4. Điểm ngắm cảnh

Object `type: 'vista'` trong lớp `landmarks`, thuộc tính `zoom` (0.8–0.9). Camera nên lùi về `zoom` này khi người chơi đứng gần (agent 6 hoặc người làm camera nối).

| Bản đồ | Tên | Ô | zoom |
|---|---|---|---|
| `01-dawn-meadow` | `vista_meadow_falls` | (21, 33) | 0.86 |
| `01-dawn-meadow` | `vista_meadow_hill` | (24, 9) | 0.85 |
| `01-dawn-meadow` | `vista_meadow_colossus` | (77, 91) | 0.88 |
| `01-dawn-meadow` | `vista_meadow_river` | (65, 60) | 0.86 |
| `01-dawn-meadow` | `vista_meadow_great_tree` | (80, 60) | 0.84 |
| `01-dawn-meadow` | `vista_meadow_summit` | (139, 27) | 0.82 |
| `02-everfrost-peaks` | `vista_everfrost_ice_gate` | (16, 64) | 0.86 |
| `02-everfrost-peaks` | `vista_everfrost_north_cave` | (108, 7) | 0.85 |
| `02-everfrost-peaks` | `vista_everfrost-peaks_frost_spire` | (65, 53) | 0.85 |
| `02-everfrost-peaks` | `vista_everfrost-peaks_throne_arch` | (27, 15) | 0.85 |
| `02-everfrost-peaks` | `vista_everfrost-peaks_colossus_statue` | (121, 35) | 0.85 |
| `03-sunken-dunes` | `vista_dunes_titan_bones` | (31, 13) | 0.85 |
| `03-sunken-dunes` | `vista_dunes_sandfall` | (77, 78) | 0.86 |
| `03-sunken-dunes` | `vista_sunken-dunes_sunken_temple` | (110, 25) | 0.85 |
| `03-sunken-dunes` | `vista_sunken-dunes_wyrm_bones` | (24, 82) | 0.85 |
| `03-sunken-dunes` | `vista_sunken-dunes_rock_arch` | (61, 22) | 0.85 |
| `04-abyssal-sanctum` | `vista_abyss_whale_bones` | (31, 80) | 0.86 |
| `04-abyssal-sanctum` | `vista_abyss_great_hull` | (88, 19) | 0.84 |
| `04-abyssal-sanctum` | `vista_abyssal-sanctum_shipwreck` | (22, 35) | 0.85 |
| `04-abyssal-sanctum` | `vista_abyssal-sanctum_sea_dome` | (95, 44) | 0.85 |
| `04-abyssal-sanctum` | `vista_abyssal-sanctum_whale_bones` | (78, 72) | 0.85 |
| `05-cinder-caldera` | `vista_cinder_basalt_shrine` | (52, 77) | 0.86 |
| `05-cinder-caldera` | `vista_cinder_lava_lake` | (63, 76) | 0.84 |
| `05-cinder-caldera` | `vista_cinder_mother_volcano` | (73, 44) | 0.84 |
| `05-cinder-caldera` | `vista_cinder-caldera_basalt_gate` | (106, 15) | 0.85 |
| `05-cinder-caldera` | `vista_cinder-caldera_titan_bones` | (103, 52) | 0.85 |
| `06-nocturne-veil` | `vista_nocturne_clock_tower` | (14, 59) | 0.85 |
| `06-nocturne-veil` | `vista_nocturne_night_hall` | (128, 9) | 0.84 |
| `06-nocturne-veil` | `vista_nocturne-veil_hanging_moon` | (71, 44) | 0.85 |
| `06-nocturne-veil` | `vista_nocturne-veil_clock_tower` | (91, 12) | 0.85 |
| `06-nocturne-veil` | `vista_nocturne-veil_giant_web` | (127, 49) | 0.85 |
| `07-aurora-zenith` | `vista_aurora_sky_falls` | (79, 57) | 0.85 |
| `07-aurora-zenith` | `vista_aurora_star_crater` | (163, 61) | 0.84 |
| `07-aurora-zenith` | `vista_aurora-zenith_crystal_spire` | (48, 47) | 0.85 |
| `07-aurora-zenith` | `vista_aurora-zenith_night_hall` | (114, 15) | 0.85 |
| `07-aurora-zenith` | `vista_aurora-zenith_aurora_gate` | (163, 15) | 0.85 |
| `01-dawn-meadow-wilds` | `vista_dawn-meadow-wilds_great_tree` | (71, 115) | 0.84 |
| `01-dawn-meadow-wilds` | `vista_dawn-meadow-wilds_windmill` | (19, 27) | 0.84 |
| `01-dawn-meadow-wilds` | `vista_dawn-meadow-wilds_broken_mill` | (150, 115) | 0.84 |
| `01-dawn-meadow-wilds` | `vista_dawn-meadow-wilds_broken_mill` | (44, 21) | 0.84 |
| `01-dawn-meadow-wilds` | `vista_dawn-meadow-wilds_great_mill` | (97, 36) | 0.84 |
| `01-dawn-meadow-dungeon` | `vista_dawn-meadow-dungeon_hall` | (72, 103) | 0.88 |
| `01-dawn-meadow-dungeon` | `vista_dawn-meadow-dungeon_hall` | (25, 72) | 0.88 |
| `01-dawn-meadow-dungeon` | `vista_dawn-meadow-dungeon_hall` | (120, 72) | 0.88 |
| `02-everfrost-peaks-wilds` | `vista_everfrost-peaks-wilds_relay_post` | (149, 101) | 0.84 |
| `02-everfrost-peaks-wilds` | `vista_everfrost-peaks-wilds_frost_spire` | (107, 47) | 0.84 |
| `02-everfrost-peaks-wilds` | `vista_everfrost-peaks-wilds_frost_spire` | (87, 81) | 0.84 |
| `02-everfrost-peaks-wilds` | `vista_everfrost-peaks-wilds_frost_spire` | (71, 104) | 0.84 |
| `02-everfrost-peaks-wilds` | `vista_everfrost-peaks-wilds_frost_spire` | (124, 21) | 0.84 |
| `02-everfrost-peaks-dungeon` | `vista_everfrost-peaks-dungeon_post_bell` | (114, 13) | 0.88 |
| `02-everfrost-peaks-dungeon` | `vista_everfrost-peaks-dungeon_hall` | (16, 96) | 0.88 |
| `02-everfrost-peaks-dungeon` | `vista_everfrost-peaks-dungeon_hall` | (52, 94) | 0.88 |
| `03-sunken-dunes-wilds` | `vista_sunken-dunes-wilds_colossus_hand` | (154, 36) | 0.84 |
| `03-sunken-dunes-wilds` | `vista_sunken-dunes-wilds_royal_kitchen_gate` | (175, 121) | 0.84 |
| `03-sunken-dunes-wilds` | `vista_sunken-dunes-wilds_wyrm_bones` | (77, 104) | 0.84 |
| `03-sunken-dunes-wilds` | `vista_sunken-dunes-wilds_market_well` | (100, 74) | 0.84 |
| `03-sunken-dunes-wilds` | `vista_sunken-dunes-wilds_caravan_wreck` | (59, 89) | 0.84 |
| `03-sunken-dunes-dungeon` | `vista_sunken-dunes-dungeon_feast_table` | (64, 80) | 0.88 |
| `03-sunken-dunes-dungeon` | `vista_sunken-dunes-dungeon_hall` | (25, 76) | 0.88 |
| `03-sunken-dunes-dungeon` | `vista_sunken-dunes-dungeon_hall` | (119, 76) | 0.88 |
| `04-abyssal-sanctum-wilds` | `vista_abyssal-sanctum-wilds_shipwreck` | (70, 121) | 0.84 |
| `04-abyssal-sanctum-wilds` | `vista_abyssal-sanctum-wilds_shipwreck` | (139, 112) | 0.84 |
| `04-abyssal-sanctum-wilds` | `vista_abyssal-sanctum-wilds_shipwreck` | (19, 36) | 0.84 |
| `04-abyssal-sanctum-wilds` | `vista_abyssal-sanctum-wilds_shipwreck` | (152, 23) | 0.84 |
| `04-abyssal-sanctum-wilds` | `vista_abyssal-sanctum-wilds_whale_bones` | (23, 83) | 0.84 |
| `04-abyssal-sanctum-dungeon` | `vista_abyssal-sanctum-dungeon_shell_organ` | (26, 21) | 0.88 |
| `04-abyssal-sanctum-dungeon` | `vista_abyssal-sanctum-dungeon_hall` | (72, 101) | 0.88 |
| `04-abyssal-sanctum-dungeon` | `vista_abyssal-sanctum-dungeon_hall` | (28, 80) | 0.88 |
| `05-cinder-caldera-wilds` | `vista_cinder-caldera-wilds_burnt_mill` | (96, 131) | 0.84 |
| `05-cinder-caldera-wilds` | `vista_cinder-caldera-wilds_titan_bones` | (140, 92) | 0.84 |
| `05-cinder-caldera-wilds` | `vista_cinder-caldera-wilds_mine_crane` | (83, 58) | 0.84 |
| `05-cinder-caldera-wilds` | `vista_cinder-caldera-wilds_mine_crane` | (136, 53) | 0.84 |
| `05-cinder-caldera-wilds` | `vista_cinder-caldera-wilds_armory_gate` | (25, 20) | 0.84 |
| `05-cinder-caldera-dungeon` | `vista_cinder-caldera-dungeon_armor_colossus` | (72, 14) | 0.88 |
| `05-cinder-caldera-dungeon` | `vista_cinder-caldera-dungeon_hall` | (72, 101) | 0.88 |
| `05-cinder-caldera-dungeon` | `vista_cinder-caldera-dungeon_hall` | (22, 96) | 0.88 |
| `06-nocturne-veil-wilds` | `vista_nocturne-veil-wilds_gazebo` | (20, 82) | 0.84 |
| `06-nocturne-veil-wilds` | `vista_nocturne-veil-wilds_gazebo` | (152, 127) | 0.84 |
| `06-nocturne-veil-wilds` | `vista_nocturne-veil-wilds_gazebo` | (76, 97) | 0.84 |
| `06-nocturne-veil-wilds` | `vista_nocturne-veil-wilds_firefly_tree` | (168, 21) | 0.84 |
| `06-nocturne-veil-wilds` | `vista_nocturne-veil-wilds_swing_tree` | (182, 92) | 0.84 |
| `06-nocturne-veil-dungeon` | `vista_nocturne-veil-dungeon_story_tree` | (72, 69) | 0.88 |
| `06-nocturne-veil-dungeon` | `vista_nocturne-veil-dungeon_giant_web` | (22, 21) | 0.88 |
| `06-nocturne-veil-dungeon` | `vista_nocturne-veil-dungeon_moon_cradle` | (72, 16) | 0.88 |
| `07-aurora-zenith-wilds` | `vista_aurora-zenith-wilds_wind_harp` | (156, 112) | 0.84 |
| `07-aurora-zenith-wilds` | `vista_aurora-zenith-wilds_wind_harp` | (22, 38) | 0.84 |
| `07-aurora-zenith-wilds` | `vista_aurora-zenith-wilds_wind_harp` | (136, 43) | 0.84 |
| `07-aurora-zenith-wilds` | `vista_aurora-zenith-wilds_bell_spire` | (100, 14) | 0.84 |
| `07-aurora-zenith-wilds` | `vista_aurora-zenith-wilds_observatory` | (101, 77) | 0.84 |
| `07-aurora-zenith-dungeon` | `vista_aurora-zenith-dungeon_great_bell` | (72, 60) | 0.88 |
| `07-aurora-zenith-dungeon` | `vista_aurora-zenith-dungeon_hall` | (72, 102) | 0.88 |
| `07-aurora-zenith-dungeon` | `vista_aurora-zenith-dungeon_hall` | (25, 96) | 0.88 |

## 5. Ghi chú cho agent 10

- Đường chính dài thêm khoảng 40%. Đề xuất của bạn tăng `RUN_SPEED` lên khoảng 9.4 ô/giây vẫn hợp lý.

## 6. Dung lượng

Thư mục `database-astral-expedition/maps/` sau khi vẽ lại: 96 MB sau lượt ba (trước 52 MB, trần 120 MB). `manifest.json` đã ghi lại 586 file bản đồ, không còn mục trỏ tới file đã xoá.
