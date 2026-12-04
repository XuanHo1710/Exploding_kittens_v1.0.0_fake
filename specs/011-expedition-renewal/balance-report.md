# Báo cáo cân bằng

Ngày đo: 2026-12-04.

**Mọi số thắng thua ở đây là mô phỏng.** Máy chơi thay người. Nó không thay người chơi thật. Chưa ai chơi thử bản này.

Tài liệu có bốn phần:

- **Phần 0, vòng 4: số đang dùng của mức Khó.**
- **Phần 1, vòng 3: số đang dùng của Cốt truyện và Chuẩn.** Số mức Khó trong phần này đã cũ.
- **Phần 2, vòng 2: số cũ.** Trừ mục 1.9 (kinh tế) và 1.6 (cuồng nộ), hai mục này vẫn đúng.
- **Phần 3, vòng 1: số cũ.** Chỉ để so sánh.

# Phần 0. Vòng 4: mức Khó nhanh hơn (số đang dùng của mức Khó)

Điều phối thêm `spd` vào `DIFFICULTY_TUNING`. Mức Khó đổi từ `{ hp: 2.1, atk: 1.6 }` thành `{ hp: 1.8, atk: 1.6, spd: 1.35 }`. Mức Cốt truyện và Chuẩn không đổi (`spd: 1`).

Dò bằng seed 2207, 150 trận mỗi ô, một lần. Số dưới đây đo bằng seed 3301, 400 trận mỗi ô, đội chuẩn, đúng cấp.

| Mức Khó, người giỏi thắng (%) | Sylvan | Boreal | Khepri | Leviathan | Vulcan | Nocturne | Seraphina |
|---|---|---|---|---|---|---|---|
| Vòng 4 | 90 | 99 | 94 | 93 | 75 | 69 | 85 |

- Đích 60–85%: **đạt 3/7** (Vulcan, Nocturne, Seraphina). Vòng 3 đạt 0/7.
- Người quen thắng 5–15%, người mới 0%. Mức Khó chỉ dành cho người giỏi.
- Nhịp trung bình của người giỏi 28–40% máu. Đích ≤ 35%: đạt 4/7.
- Ngã từ đầy máu vì một nhịp: 6/8 400 trận. Cốt truyện 0/8 400, Chuẩn 0/8 400.
- Sylvan ở mức Khó: lượt địch : lượt ta là 0,82, và 93% trận có cuồng nộ.

Đo lại: `node scripts/expedition/sim-balance.cjs --only G --runs 400 --seed 3301 --jobs 4`

# Phần 1. Vòng 3: đòn nhẹ hơn (số đang dùng)

Yêu cầu: ưu tiên đòn nhẹ. Chấp nhận người quen thắng nhiều hơn một chút.

"Trước" là số cuối vòng 2, đo lại sau khi điều phối nối trần cho đòn lan (snap-24, seed 811). "Sau" là số đang dùng (snap-26, seed 1103). Mỗi ô 400 trận, đội chuẩn, đúng cấp. Sai số khoảng ±5 điểm. Cả hai seed đều chưa dùng để dò.

## 3.1. Kết quả so với đích

| Đích | Kết quả | Đạt? |
|---|---|---|
| Standard: một nhịp lấy không quá 22% máu (người quen) | 16–22,5% | **6/7 Trùm.** Boreal 22,5 |
| Standard: người quen thắng 65–88% | 71–95% | **5/7.** Sylvan 90, Boreal 94,5 |
| Standard: người mới thắng ít nhất 20% ở vùng 1–2 | Sylvan 26, Boreal 7 | **Sylvan đạt. Boreal không** |
| Hard: một nhịp không quá 35% (người giỏi) | 24–38% | **5/7.** Boreal 38, Sylvan 37 |
| Hard: người giỏi thắng 60–85% | 87–99% | **0/7** |
| Story: Khepri ít nhất 45% (người mới) | 51,5% | Đạt |
| Ngã từ đầy máu vì một nhịp | story 0, standard 0, hard 3 (mỗi mức 8 400 trận) | Story, standard đạt |

## 3.2. Trước và sau: phần trăm thắng

| Trùm | Standard, người quen | Standard, người mới | Story, người mới | Hard, người giỏi |
|---|---|---|---|---|
| Sylvan | 79 → 90 | 19 → 26 | 79 → 89 | 73 → 96 |
| Boreal | 84 → 95 | 10 → 7 | 74 → 76 | 96 → 99 |
| Khepri | 75 → 86 | 5 → 9 | 35 → 52 | 87 → 99 |
| Leviathan | 74 → 88 | 7 → 11 | 55 → 52 | 86 → 95 |
| Vulcan | 75 → 77 | 15 → 17 | 53 → 55 | 71 → 91 |
| Nocturne | 81 → 79 | 10 → 11 | 53 → 52 | 75 → 87 |
| Seraphina | 75 → 71 | 9 → 7 | 52 → 48 | 82 → 90 |

Story: Sylvan dễ lên (89%), cao hơn đích cũ 45–70%. Tôi giữ story như được dặn, chỉ kéo Khepri.

## 3.3. Trước và sau: một nhịp lấy bao nhiêu máu (trung bình)

| Trùm | Standard, người quen | Hard, người giỏi |
|---|---|---|
| Sylvan | 33% → 20% | 63% → 37% |
| Boreal | 35% → 23% | 63% → 38% |
| Khepri | 24% → 21% | 54% → 33% |
| Leviathan | 27% → 19% | 55% → 31% |
| Vulcan | 17% → 17% | 44% → 27% |
| Nocturne | 17% → 18% | 38% → 28% |
| Seraphina | 16% → 16% | 38% → 24% |

Nhịp nặng nhất (đòn thẳng của Trùm) vẫn đúng bằng trần: 40% / 55% / 75%.

## 3.4. Ngã từ đầy máu

| Mức | Trước | Sau |
|---|---|---|
| Story | 0 | 0 |
| Standard | 0 | 0 |
| Hard | 352 | **3** |

Mỗi mức 8 400 trận (7 Trùm × 3 tay nghề × 400).

Ba ca còn lại ở hard:

- Khepri, người mới: Park trúng thẳng 27%, gánh thêm 4 lần × 19%.
- Nocturne, người mới: Corvin trúng thẳng 75%, bị lan thêm 41%.
- Nocturne, người quen: Miran trúng thẳng 70%, bị lan thêm 31%.

**Vì sao còn:** đòn thẳng có trần riêng, đòn lan có trần riêng. Cộng hai trần ở hard là 150%. Ở standard là 110%, vẫn quá 100%, nhưng tôi không gặp ca nào.

## 3.5. Hai luật nối đã bị chặn thật

Tôi cộng dồn sát thương nối lên một người trong một lượt địch, xem có vượt trần không.

| Luật | Story (trần 40%) | Standard (trần 55%) | Hard (trần 75%) |
|---|---|---|---|
| Park "Đỡ thay" | nhiều nhất 40% | 55% | 75% |
| Nocturne "Tơ nối" | 40% | 55% | 75% |

Cả hai dừng đúng ở trần, dù "Đỡ thay" lấy nguồn là kẻ đánh, "Tơ nối" lấy nguồn là Trùm. "Dội lại" của Khepri, "Dịch bụng" của Leviathan, "Hơi nóng" của Vulcan cũng không vượt.

## 3.6. Boreal là chỗ kẹt nhất

- Test cân bằng chặn người quen ở 95%. Bản đầu của tôi cho Boreal 97%, nên **test rớt**. Tôi không nới test. Tôi đổi sang bộ khác đã đo. Giờ Boreal 94,5%, sát trần test.
- Boreal dốc. Muốn người mới thắng 20% thì người quen lên 97%.
- Tôi thử hai bộ thưởng hoá giải nhẹ hơn. Cả hai làm Boreal dễ hơn với mọi người, nên bỏ.

## 3.7. Hard không đạt đích thắng

- Nếu nhịp không quá 35%, người giỏi vẫn thắng 87–99%.
- Tăng máu lên ×3,2 làm trận dài 40–57 lượt, mà người giỏi vẫn thắng 77–100%. Tôi không dùng, vì chỉ kéo dài trận.
- Muốn hard khó mà đòn nhẹ, địch cần đánh nhanh hơn hoặc nhiều nhịp hơn. `DIFFICULTY_TUNING` chưa có ô tốc độ. Xem findings mục 6.
- Trước, người mới thắng 0% và người quen 9–28% ở hard. Sau: người mới 0–1%, người quen 22–28%.

## 3.8. Số địch : ta, độ dài trận, đội hình

- Lượt địch : ta (standard, người quen): 0,32–0,56. Sylvan 0,56, quá đích cũ 0,50, vì Sylvan đánh nhanh hơn để bù cho đòn nhẹ. Sáu Trùm còn lại 0,32–0,49.
- Lượt mỗi trận (standard, người quen): 27–33. Hard, người quen: 28–38.
- Anh Hùng (người quen): trung vị 83%, lệch từ −9 (Nerio) tới +5 (Jung).
- Đội R 79%, SSR 91%, SSR/SSS 93%, bộ ba khởi đầu 53%. R kém SSR/SSS 14 điểm.
- Đội nhiều thủ: chuẩn 29 lượt, đội dài nhất (Soren + Nerio + Karen + Park) 44 lượt, dài nhất một Trùm 57 lượt.
- Gác Cổng khi chọn hard: người quen thắng 91–100%, người mới 36–100% (thấp nhất `eclipse_judge` 36%). Quái thường: người mới 97–100%.

## 3.9. Bộ số đang dùng

| Trùm (standard) | Máu | Đánh | Nhanh | Khó phá thế |
|---|---|---|---|---|
| Sylvan | 0,82 | 1,68 | 2,8 | 1,8 |
| Boreal | 0,8 | 2,51 | 2,4 | 3 |
| Khepri | 1,84 | 2,72 | 1,8 | 1,6 |
| Leviathan | 1,84 | 2,96 | 1,8 | 2,2 |
| Vulcan | 1,16 | 2,28 | 1,7 | 4 |
| Nocturne | 1,35 | 4 | 2,1 | 1,6 |
| Seraphina | 0,91 | 3,19 | 1,3 | 3 |

| Mức | Máu địch | Đánh | Trần một nhịp |
|---|---|---|---|
| story | ×0,55 | ×0,68 | 40% |
| standard | ×1 | ×1 | 55% |
| hard | ×2,1 (trước ×1,7) | ×1,6 (trước ×2,6) | 75% |

Hệ số story giữ nguyên, nhưng số của 5 Trùm đổi nên tỉ lệ thắng ở story cũng đổi theo. Khối số của từng Trùm và mốc cuồng nộ (13/15/17) không đổi ở vòng này.

## 3.10. Cách đo

- Hai lần dò, đúng giới hạn: seed 71 và 73. Sau đó chọn trong số đã đo.
- Đo xác nhận lần đầu bằng seed 907. Lần đó lộ Boreal quá dễ, nên tôi đổi Boreal rồi đo lại bằng seed 1103. Số trong bảng trên là lần sau cùng.
- Gác Cổng và quái thường ở hard: seed 907, 150 trận mỗi ô. Đổi Boreal sau đó không chạm tới chúng.

```
node scripts/expedition/sim-balance.cjs --only G --runs 400 --seed 1103 --jobs 3
node scripts/expedition/sim-balance.cjs --only B,D --runs 300 --seed 1103 --jobs 3
```

# Phần 2. Vòng 2: ba mức độ khó (số cũ)

Ngoài mục 1.6 và 1.9, các bảng dưới là **trước vòng 3**. Mục 1.7 không còn là bộ số đang dùng.

## 1.1. Kết quả so với đích

"Đúng cấp, lần đầu". Đo bằng đội chuẩn. Mỗi ô 400 trận, seed 613 (seed chưa dùng khi chỉnh). Sai số khoảng ±5 điểm.

| Đích | Kết quả | Đạt? |
|---|---|---|
| Story: người mới thắng 45–70% ở mọi vùng | 38–80% | **5/7 Trùm.** Sylvan 80 (dễ quá), Khepri 38 (khó quá) |
| Standard: người quen thắng 60–80% | 70–84% | **6/7 Trùm.** Boreal 84 |
| Standard: người mới thắng 15–40% ở vùng 1–2 | Sylvan 15,3%, Boreal 11,8% | **Sylvan vừa chạm. Boreal không** |
| Hard: người giỏi thắng 50–75% | 71–95% | **Chỉ 1/7** (Vulcan 71) |
| Ngã từ đầy máu vì một nhịp: 0 ở story | 0 trong 8 400 trận | Đạt |
| như trên, standard | 2 trong 8 400 trận, đều là người mới | **Không, thiếu 2 trận** |
| Nhịp nặng nhất (đòn thẳng của Trùm) | story 40%, standard 55%, hard 75% | Đạt, đúng bằng trần |
| Lượt địch : lượt ta không quá 1:2 | standard: quen 0,33–0,50. Mới 0,37–0,62 | Người quen đạt. Người mới: không ở 4/7 Trùm (Sylvan, Boreal, Khepri, Nocturne) |

## 1.2. Trước và sau

"Trước" là sau khi điều phối đổi luật, chưa chỉnh số của tôi (snap-18, seed 7, 300 trận mỗi ô). "Sau" là số đang dùng (seed 613, 400 trận mỗi ô).

Phần trăm thắng:

| Trùm | Story, người mới: trước → sau | Standard, người quen: trước → sau | Standard, người mới: trước → sau | Hard, người giỏi: trước → sau |
|---|---|---|---|---|
| Sylvan | 90 → 80 | 91 → 78 | 29 → 15 | 99 → 77 |
| Boreal | 85 → 70 | 92 → 84 | 12 → 12 | 100 → 95 |
| Khepri | 14 → 38 | 71 → 76 | 2 → 3 | 100 → 86 |
| Leviathan | 39 → 46 | 86 → 76 | 4 → 4 | 100 → 87 |
| Vulcan | 49 → 57 | 78 → 75 | 7 → 15 | 99 → 71 |
| Nocturne | 55 → 56 | 86 → 79 | 14 → 11 | 98 → 76 |
| Seraphina | 16 → 48 | 65 → 70 | 1 → 7 | 98 → 79 |

## 1.3. Đòn nặng thế nào (người quen, standard)

Cột "trung bình" là một nhịp trúng lấy bao nhiêu máu tối đa.

| Trùm | Trung bình: trước → sau | Nặng nhất |
|---|---|---|
| Sylvan | 25% → 33% | 55% |
| Boreal | 27% → 35% | 55% |
| Khepri | 19% → 24% | 55% |
| Leviathan | 18% → 27% | 55% |
| Vulcan | 15% → 17% | 55% |
| Nocturne | 15% → 17% | 55% |
| Seraphina | 15% → 17% | 55% |

**Đây là cái giá của vòng này: đòn nặng hơn trước ở 4 Trùm đầu.** Đích cũ là trung bình 12–20%. Ba Trùm sau đạt. Bốn Trùm đầu không.

## 1.4. Hard: số không đẹp

- Hard chỉ 1/7 Trùm đạt đích (trên 75 là quá dễ): Nocturne 76, Sylvan 77, Seraphina 79, Khepri 86, Leviathan 87, Boreal 95.
- Trước khi chỉnh, hard cũng không đạt: người giỏi thắng 98–100% ở cả 7 Trùm.
- Hard nặng đòn: trung bình 38–66% máu mỗi nhịp.
- Người quen chỉ thắng 7–31%.
- Ngã từ đầy máu vì một nhịp, số trận trong 400 (người mới / quen / giỏi): Sylvan 152 / 132 / 51, Boreal 41 / 15 / 4, Nocturne 14 / 22 / 7. Các Trùm khác 0–8.
- Đích "0 lần" không áp cho hard. Nhưng người giỏi vẫn bị ngã kiểu này, nhất là ở Sylvan. Nguyên nhân: mục 1.5.

Gác Cổng và quái thường khi chọn hard (150 trận mỗi ô):

- Người quen thắng Gác Cổng 89–100%, quái thường 97–100%.
- Người mới thắng Gác Cổng 27–99%. Thấp nhất: `eclipse_judge` 27%, `glacier_lancer` 32%.
- Người mới thắng quái thường 63–100%. Thấp nhất: vùng 1 (63%).

## 1.5. Vì sao vẫn ngã từ đầy máu khi trần một nhịp là 55%

Tôi in từng trận bị ngã ra xem. Trần chỉ áp cho đòn thẳng của Trùm. Hai luật **không đi qua trần**:

- **Park "Đỡ thay":** Trùm đánh cả đội. Park ăn đòn của mình, rồi gánh thêm đòn của đồng đội. Cộng lại quá 100% máu.
- **Nocturne "Tơ nối":** sát thương lan sang người bị nối tơ. Tôi chỉ soi ở hard và thấy nó ở đó.

Hai ca ngã ở standard là của Park (Sylvan, Boreal), do "Đỡ thay". Chi tiết ở `balance-findings.md` mục 1.

## 1.6. Đội thủ dày quá lâu: cuồng nộ sớm hơn

Tôi đẩy mốc cuồng nộ từ 16/18/20 lượt xuống **13/15/17**. Đã thử riêng (chưa đổi gì khác), đội chuẩn vẫn thắng 77%:

| Đội | Thắng: 16/18/20 → sớm 3 → sớm 4 | Lượt |
|---|---|---|
| Chuẩn | 77 → 77 → 76% | 31 → 30 → 30 |
| Luma + Karen + Park + Miran | 93 → 93 → 93% | 36 → 35 → 35 |
| Nerio + Karen + Park + Miran | 89 → 88 → 87% | 37 → 36 → 36 |
| Soren + Karen + Park + Miran | 90 → 89 → 88% | 40 → 40 → 39 |
| Soren + Nerio + Karen + Park | 92 → 91 → 90% | 47 → 45 → 45 |

- **Chỉ rút được 0–2 lượt.** Sớm thêm nữa cũng không đáng. Tôi giữ sớm 3, vì không hỏng đội chuẩn.
- Sau khi chỉnh cả Trùm, các đội này còn 30–40 lượt. Phần giảm nhiều hơn là do Trùm bớt máu hoặc đánh mạnh hơn, không phải do cuồng nộ.
- Đội Soren + Nerio + Karen + Park vẫn tới 56 lượt ở Sylvan.

## 1.7. Bộ số của vòng 2 (đã thay)

`tuning.ts`, mục độ khó:

| Mức | Máu địch | Đánh | Trần một nhịp |
|---|---|---|---|
| story | ×0,55 (trước ×0,8) | ×0,68 (trước ×0,6) | 40% |
| standard | ×1 | ×1 | 55% |
| hard | ×1,7 (trước ×1,2) | ×2,6 (trước ×1,2) | 75% |

Trùm (nhân với bản gốc, ở mức standard):

| Trùm | Máu | Đánh | Nhanh | Khó phá thế |
|---|---|---|---|---|
| Sylvan | 0,82 | 2,52 | 2,1 | 2,2 |
| Boreal | 0,42 | 4 | 2,2 | 2,2 |
| Khepri | 1,53 | 2,97 | 2,1 | 1,8 |
| Leviathan | 1,84 | 4 | 1,7 | 2,2 |
| Vulcan | 1,16 | 2,28 | 1,7 | 4 |
| Nocturne | 1,35 | 3,74 | 2,1 | 1,8 |
| Seraphina | 0,91 | 3,19 | 1,3 | 3 |

- Test chặn hệ số ở 4. Boreal, Leviathan (đánh) và Vulcan (phá thế) đang đúng trần.
- Khối Khepri: hồi máu 0,12 → 0,08, hồi pha hai 0,07 → 0,04, phần hồi 0,6 → 0,5, dội 0,45 → 0,25, trần dội 0,35 → 0,20. Tôi đã tìm: không chữ nào trong game ghi các số này.

## 1.8. Anh Hùng sau khi chỉnh (seed 613, 300 trận mỗi ô, người quen)

Trung vị 77%. Lệch từ −7 (Nerio) tới +7 (Jung). Không ai quá 12 điểm.

| Đội | Thắng |
|---|---|
| R (Park, Kai, Nerio + Miran) | 75% |
| SSR/SSS (Soren, Jung, Luma + Miran) | 89% |
| Bộ ba khởi đầu | 50% |

- R kém SSR/SSS 14 điểm (đích: không quá 20).
- `glacier_crown` của Soren chiếm 61% số chiêu, vượt đích 60%. Nhiều chiêu `surge` và `ward` vẫn dưới 3%.

## 1.9. Kinh tế: rương ẩn và nhiệm vụ

Kiểm dữ liệu thật: đúng 8 rương ẩn, cộng **1 150 Ấn** và **1 350 Tinh Thể**; 35 nhiệm vụ, cộng **2 170 Ấn** và **3 410 Tinh Thể**.

**Không có khoản nào mới so với vòng 1.** Mô phỏng đọc thẳng dữ liệu nên đã tính cả hai rồi. Tôi chỉ tách rương ẩn thành nguồn riêng, vì người chơi khó tìm ra hết. Mặc định tìm ra 50%.

Dọn quái 1 lượt mỗi vùng, rương thường 80%, nhiệm vụ 80%, 150 hồ sơ, seed 211:

| Tìm ra rương ẩn | Tổng Ấn kiếm được | Lượt Khế Ước tới vùng 7 | Tinh Thể còn ở vùng 7 | Cấp sau Trùm cuối |
|---|---|---|---|---|
| 0% | 17 299 | 69,6 | 7 806 | 28,1 |
| 50% | 17 888 | 70,1 | 8 322 | 28,2 |
| 100% | 18 407 | 70,4 | 8 691 | 28,3 |

- Rương ẩn thêm tối đa 1 108 Ấn (khoảng 6%) và 885 Tinh Thể còn lại. Không gây lạm phát Ấn.
- Nhiệm vụ chiếm khoảng 10% số Ấn.
- Tinh Thể dư cuối game (7 800–13 100 tuỳ cách chơi) **vẫn còn**. Rương ẩn làm nó dư thêm một chút.

## 1.10. Cách đo

| Lần đo | Số trận | Seed | Trận mỗi ô |
|---|---|---|---|
| Trước (bảng 1.2, 1.3) | 18 900 | 7 | 300 |
| Sau (bảng 1.1–1.4) | 25 200 | 613 | 400 |
| Bảng A, B, D sau | 58 800 | 613 | 300 |
| Gác Cổng và quái thường, hard | 12 800 | 613 | 150 |
| Cuồng nộ sớm hơn | 200 trận mỗi Trùm | 5 | 200 |

- Dò số bằng seed 17 và 23. Xác nhận bằng seed 41 và 613.
- Ba vòng chỉnh, đúng giới hạn. Sau vòng 3, phép đo xác nhận cho thấy Sylvan làm người chơi ngã từ đầy máu (14 trận trong 1 200) và hard quá nặng đòn (Sylvan và Boreal khoảng 80% máu mỗi nhịp). Tôi **không dò thêm**. Tôi lùi hai chỗ về số đã dò ở vòng 2: Sylvan, và hard còn đánh ×2,6, trần 75%. Vì vậy "sau" ở trên là kết quả sau khi lùi.
- Lùi hard làm mất 2 Trùm đạt đích so với vòng 3 (3/7 xuống 1/7, hai lần đo khác seed). Đổi lại, đòn nhẹ hơn. Điều phối có thể chọn lại.

Chạy lại:

```
scripts/expedition/check.sh agent10
node scripts/expedition/sim-balance.cjs --only G --runs 400 --seed 613 --jobs 3
node scripts/expedition/sim-balance.cjs --only E,F --difficulty hard --runs 150
node scripts/expedition/sim-economy.cjs --clears 1 --hidden 0.5
```

# Phần 3. Vòng 1 (số cũ)

Bảng dưới đo **trước khi** điều phối đổi `withFinisher` (2,2 xuống 1,6), thêm `DIFFICULTY_TUNING` và thêm trần một nhịp. Đừng dùng làm số hiện tại.

### 1. Kết quả chính (vòng 1)

| Đích đề xuất | Kết quả | Đạt? |
|---|---|---|
| Người quen thắng Trùm 55–75% | Khepri 71, Vulcan 71. Seraphina 54, Leviathan 78, Nocturne 79 | 2 đạt, 3 lệch 1–4 điểm |
| như trên, hai Trùm đầu | Sylvan 90%, Boreal 93% | **Không**, quá dễ |
| Người mới thắng 25–45% ở vùng 1–2 | Sylvan 31%, Boreal 12% | Sylvan đạt, **Boreal không** |
| Trận Trùm 12–30 lượt | 28–31 lượt | Gần đạt, sát trần |
| Không hero nào lệch quá 12 điểm | từ −8 tới +6 | Đạt |
| Đội R kém đội SSR/SSS không quá 20 điểm | kém 18 | Đạt |
| Lượt địch : lượt ta không quá 1:2 | người quen 0,43–0,50. Người mới 0,46–0,67 | Người quen đạt, **người mới không** |
| Một nhịp lấy 12–20% máu | Vulcan 18, Nocturne 18, Seraphina 17. Khepri 21, Leviathan 21. Sylvan 26, Boreal 26 | 3 đạt, 2 sát, **2 không** |
| Nhịp nặng nhất không quá 55% | 78–142% | **Không** |
| Không ngã từ đầy máu vì hụt một nhịp | 6 lần trong 1 400 trận | **Gần đạt** |
| Mỗi chiêu chiếm 3–60% lượt dùng | nhiều chiêu dưới 3%, một chiêu 65% | **Không** |

### 2. Cách đo

- Đội chuẩn: Miran, Karen, Park, Corvin. Hero khác thay người cùng vai.
- Máy chọn chiêu bằng `autoPolicy`.
- Ba mức tay nghề là **giả định**: người mới đỡ hoặc né 35%, quen 65%, giỏi 88%.
- "Đúng cấp" là cấp 6, 9, 13, 16, 20, 24, 28 ở bảy Trùm.

| Lần đo | Số trận | Seed | Trận mỗi ô |
|---|---|---|---|
| Bản gốc, trước mọi thay đổi (máy chọn chiêu kiểu tham lam) | 78 040 | 7 | 200 |
| Bản cuối, đủ bảng A–F | 78 040 | 7 | 200 |
| Bản cuối, riêng Trùm, seed chưa dùng khi chỉnh | 63 000 | 101 | 1 000 |
| Bản cuối, độ nặng của đòn | 4 200 | 3 | 200 |
| Bản cuối, biết luật hay không | 16 800 | 3 | 300 |

Chạy lại:

```
scripts/expedition/check.sh agent10
node scripts/expedition/sim-balance.cjs --runs 200 --seed 7 --jobs 3
node scripts/expedition/sim-economy.cjs --clears 1.5 --runs 150
node scripts/expedition/sim-tune.cjs --what boss --hit 0.2
```

### 3. Trùm

Seed 101, 1 000 trận mỗi ô, đội chuẩn. Số trong ngoặc là số lượt.

| Trùm | Trước (quen, đúng cấp) | Mới | Quen | Giỏi | Mới, dư cấp | Quen, thiếu cấp |
|---|---|---|---|---|---|---|
| Sylvan Warden | 100% | 31% | 90% (29) | 100% | 72% | 37% |
| Boreal Chevalier | 100% | 12% | 93% (28) | 100% | 93% | 43% |
| Chronos Khepri | 100% | 1% | 71% (30) | 100% | 36% | 26% |
| Leviathan | 100% | 5% | 78% (29) | 100% | 42% | 10% |
| Vulcan Titan | 100% | 6% | 71% (30) | 100% | 43% | 19% |
| Nocturne Weaver | 100% | 11% | 79% (31) | 100% | 68% | 17% |
| Seraphina | 100% | 1% | 54% (30) | 99% | 25% | 7% |

Độ nặng của đòn, người quen, tính theo phần máu tối đa:

| Trùm | Nhịp trung bình | 95% số nhịp dưới | Nặng nhất | Ngã từ đầy máu vì một nhịp | Lượt địch : ta |
|---|---|---|---|---|---|
| Sylvan | 26% | 50% | 88% | 0 / 200 | 0,47 |
| Boreal | 26% | 52% | 78% | 0 / 200 | 0,45 |
| Khepri | 21% | 54% | 122% | 1 / 200 | 0,47 |
| Leviathan | 21% | 57% | 133% | 1 / 200 | 0,50 |
| Vulcan | 18% | 62% | 126% | 1 / 200 | 0,43 |
| Nocturne | 18% | 62% | 142% | 3 / 200 | 0,48 |
| Seraphina | 17% | 53% | 112% | 0 / 200 | 0,48 |

### 4. Đã đổi gì ở Trùm, và vì sao

Khi luật mới vừa xong và số chưa chỉnh, Trùm chỉ đánh thật 0,7–2,5 lần mỗi trận. Nó bị choáng 19–56% số lượt. Vì vậy tôi cho nó đi nhiều hơn và khó choáng hơn, thay vì chỉ thêm máu.

- Tốc độ ×1,9–2,5. Thanh Phá Thế ×2,2.
- Sức đánh: hệ số chung `bossAtk` từ 4,5 lên 9. Rồi từng Trùm ×1,85–3,45. **Gộp lại là ×3,7–6,9 so với bản gốc.**
- Máu: Boreal ×0,65, Sylvan ×0,9, Seraphina ×1,3, Nocturne ×1,5, Vulcan ×1,8, Khepri ×2, Leviathan ×2. Năm Trùm sau có thêm máu vì trước đó trận quá ngắn (15–22 lượt của ta).
- Số trong các khối luật: thưởng lớn hơn khi hoá giải đúng, giá đắt hơn khi bỏ mặc. Hai số giảm bớt để đòn đỡ dồn cục (nhịp nhử của Nocturne, tiếng nói của Seraphina).
- Quái gọi thêm (ngựa, xúc tu, bóng, Tiếng Vọng) mềm hơn.

Biết luật có giúp thắng không (người quen):

| Trùm | Đội chuẩn, bỏ qua luật | Đội chuẩn, theo luật | Đội đúng hệ, theo luật |
|---|---|---|---|
| Sylvan | 76% | 89% | 90% |
| Boreal | 94% | 94% | 97% |
| Khepri | 69% | 69% | 97% |
| Leviathan | 74% | 75% | 75% (cùng đội) |
| Vulcan | 71% | 70% | 88% |
| Nocturne | 76% | 79% | 79% (cùng đội) |
| Seraphina | 58% | 61% | 60% |

Cột cuối đổi cả người lẫn hệ. Nên nó không chỉ đo hệ: đội cho Khepri có Soren và Se Ok thay Park và Corvin.

Nói thẳng: mục tiêu "thắng nhờ dùng đúng luật" mới đạt một phần. Phần lớn chênh lệch đến từ đỡ và né (người mới 1–31%, người quen 54–93%).

### 5. Anh Hùng

Thay vào đội chuẩn, người quen, trung bình 7 Trùm, seed 7. Trung vị 77%. Miran, Karen, Park, Corvin là đội chuẩn nên cùng một số.

| Hero | Thắng | Lệch |
|---|---|---|
| Jung | 84% | +6 |
| Soren | 80% | +3 |
| Luma | 79% | +1 |
| Kai | 78% | +1 |
| Miran, Karen, Park, Corvin | 77% | 0 |
| Aurelia | 76% | −1 |
| Mara | 76% | −1 |
| Se Ok | 75% | −2 |
| Rhea | 72% | −5 |
| Nerio | 69% | −8 |

- Trước khi chỉnh hero, Nerio lệch −16. Tôi tăng máu, sức đánh, thủ và tốc độ cho Nerio. Soren và Jung giảm 5–6%.
- Bản gốc mọi đội thắng 100% nên không so được.
- Đội R 72%. Đội SSR 87%. Đội SSR/SSS 90%. Bộ ba khởi đầu 49%.
- Cặp: mạnh nhất là Se Ok + Luma và Karen + Park (89%). Yếu nhất là Miran + Corvin (37%). Đội không ai đỡ hay hồi thì yếu.

Dùng chiêu (bảng B, seed 7):

- Đòn thường chiếm 15–51%. Bản gốc 47–72%.
- Quá 60%: chỉ `glacier_crown` của Soren (65%).
- Dưới 3%: `surge` của mọi người trừ Luma, `ward` của gần hết mọi người, nhiều `focus`, và vài tuyệt kỹ (Kai, Mara, Miran).
- Tuyệt kỹ mở ở cấp 20, nên vùng 1–4 chưa có. Phần còn lại do máy chọn, xem `balance-findings.md` mục 3.

### 6. Gác Cổng và quái thường

- 20 Gác Cổng: người mới thắng 96–100%, người quen 100%, 11–13 lượt với người quen. Trước đó vùng 4 trở đi chỉ 5–8 lượt.
- Gác Cổng đầu game cố ý nhẹ. Đội cấp 1 thắng 200/200.
- Quái thường: thắng 100%, 10–16 lượt với người quen, còn 98–100% máu. Trước đó vùng 6–7 chết sau 2–4 lượt.

### 7. Tiến trình và kinh tế

| Số trong `balance.ts` | Trước | Sau |
|---|---|---|
| `expExponent` | 1,18 | 1,05 |
| `expPerEnemyPerRealm` | 22 | 26 |
| `benchExpShare` | 0,3 | 0,5 |
| Đuổi cấp cho hero mới | không | có, tối đa thêm 4 lần EXP |
| `bossAtk` | 4,5 | 9 |
| `charge` | có | bỏ, không nơi nào còn đọc |

Cấp ngay trước Trùm, 150 hồ sơ, seed 11. Số nhỏ là dọn quái 1 lượt, số lớn là 1,5 lượt:

| Vùng | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Trước (1,5 lượt) | 5,6 | 8,3 | 11,4 | 14,1 | 17,2 | 20,2 | 23,1 |
| Sau | 5,0–6,0 | 8,1–9,9 | 12,3–13,6 | 15,3–17,4 | 19,1–21,4 | 23,0–25,6 | 26,7–29,7 |

- Xong game ở cấp 28–31, trên trần 60.
- Ấn kiếm được: khoảng 18 200. Thưởng nhiệm vụ khoảng 10% số đó, không gây lạm phát.
- Tinh Thể dư 8 600–13 000 ở cuối. Chưa sửa.
- Khế Ước, 2 000 lượt thử: SSR 3,37%. SSR đầu tiên trung bình lượt 29,5, chậm nhất 78. Jung trung bình lượt 144, chậm nhất 300.
- Chưa tính thưởng sinh tồn.

### 8. Còn lệch

1. **Hai đích chống nhau ở Trùm 1–2.** Người mới thắng 25–45% thì người quen thắng 87–99%. Tôi thử 108 tổ hợp số cho mỗi Trùm, không có tổ hợp nào đạt cả hai.
2. Từ vùng 3, người mới đúng cấp gần như thua (1–11%). Lên thêm cấp thì 25–68%. Cần chủ dự án quyết có muốn khó vậy không.
3. Nhịp nặng nhất còn quá mạnh. Sửa nó cần đổi luật nhịp kết.
4. Đội nhiều thủ và hồi đánh 34–45 lượt.
5. Các mức tay nghề và thời gian trận là giả định.

### 9. Hai thay đổi trong test

- `expedition-balance.test.cjs`: thêm 5 id quái gọi thêm có thật vào danh sách hợp lệ. Không đổi ngưỡng nào. Lưu ý: test chặn hệ số trong `tuning.ts` ở 4, và tôi ở dưới mức đó một phần nhờ `bossAtk` đã tăng gấp đôi.
- `expedition-combat-systems.test.cjs`: địch máu gấp 3, thêm một đòn thường chắc chắn. Vẫn kiểm đủ "nạp" và "tiêu" nguồn lực riêng.
