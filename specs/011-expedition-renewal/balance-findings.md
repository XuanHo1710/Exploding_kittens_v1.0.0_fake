# Điều tìm thấy khi đo cân bằng

Mục 1 và 6 cập nhật ở vòng 3. Mục 4 ở vòng 2. Các số khác là vòng 1.

Dành cho điều phối và người giữ phần Anh Hùng, phần Trùm. Tôi không sửa những mục này vì chúng là luật, không phải số của tôi.

Mọi số là mô phỏng, không phải người chơi thật. Không có lỗi nào chặn game chạy.

## Không có lỗi nặng

- Không trận nào treo: 0 trận vượt 400 bước, trong 78 040 trận.
- Không khoá chết được địch: địch mất lượt liên tiếp nhiều nhất 2 lần.
- Phe ta đi một mạch nhiều nhất 13 lượt.

## Nên sửa

### 1. Trần một nhịp: đã nối, còn hở một khe (mức P3 ở standard, P2 ở hard)

**Vòng 3.** Điều phối đã cho đòn lan qua trần, và tôi đo lại: "Đỡ thay" và "Tơ nối" đều bị chặn đúng ở trần. Standard không còn ca ngã từ đầy máu nào (0 trong 8 400 trận). Hard còn 3 trong 8 400 (trước 352).

**Khe còn hở:** đòn thẳng một trần, đòn lan một trần. Một người vẫn có thể nhận cả hai. Ca cụ thể ở hard:

- Nocturne, Corvin: trúng thẳng 75%, bị lan 41%, ngã từ đầy máu.
- Nocturne, Miran: trúng thẳng 70%, bị lan 31%.
- Khepri, Park: trúng thẳng 27%, gánh thêm 4 lần × 19%.

Gợi ý: gộp chung hai trần, tức một người nhận tối đa một trần cho cả đòn thẳng và đòn lan trong một lượt địch.

### 1a. Vòng 2: hai luật đi vòng trần (nay đã nối)

**Mới ở vòng 2.** Điều phối đã thêm trần một nhịp. Nhờ vậy đòn thẳng của Trùm không còn vượt 40% / 55% / 75%. Nhưng hai luật gây sát thương **không qua trần**:

- Park "Đỡ thay": Park ăn đòn của mình rồi gánh thêm đòn của đồng đội trong cùng một lần đánh. Ví dụ thật, Sylvan, standard, người mới, Park máu 1 241: gánh 165 + 322 + 322, rồi trúng thẳng 459, là chết.
- Nocturne "Tơ nối": lan sát thương sang người bị nối. Ví dụ thật, hard: Corvin bị lan 691 và 1 105, rồi trúng thẳng 2 018.

Đo được: standard 2 trận trong 8 400. Hard: Sylvan 152 / 132 / 51 trận trong 400 (mới / quen / giỏi).

Gợi ý: tính gộp mọi sát thương một người nhận trong một lần đánh, rồi áp trần cho tổng. Nếu Park gánh quá nhiều, cho phần dư biến thành khiên vỡ hoặc giảm bớt. Đây là file của người giữ Anh Hùng và Trùm, tôi không sửa.

### 1b. Đã sửa ở vòng 2: nhịp đòn mạnh hơn cả thanh máu (mức P2, phần Trùm)

- Đích: nhịp nặng nhất lấy không quá 55% máu tối đa.
- Đo được (người quen): Nocturne 142%, Leviathan 133%, Vulcan 126%, Khepri 122%, Seraphina 112%, Sylvan 88%, Boreal 78%.
- Đây là nhịp hiếm. 95% số nhịp vẫn dưới 50–62% máu.
- Hậu quả: có người ngã từ đầy máu chỉ vì hụt một nhịp. Trong 200 trận: Nocturne 3 lần, Khepri, Leviathan, Vulcan mỗi con 1 lần.
- Tôi đoán nguyên nhân là nhịp kết mạnh gấp 2,2 (`withFinisher`) nhân thêm nước, nhiệt, tiếng nói. Tôi chưa kiểm riêng điều này.
- Gợi ý: hạ 2,2 xuống khoảng 1,6 rồi đo lại.

### 2. Vài luật hoá giải chưa đáng làm (mức P2, phần Trùm)

So cùng một đội chuẩn, người quen: làm theo lời gợi ý, hay cứ đánh thẳng vào Trùm.

- Sylvan: có lợi rõ (76% lên 89%).
- Nocturne và Seraphina: thêm 3 điểm. Boreal, Khepri, Leviathan, Vulcan: gần như không đổi.
- Boreal với người mới: hạ Ngựa Băng không có lợi (14% xuống 11%, có thể chỉ là sai số).
- Phép đo này chỉ tính chọn mục tiêu và chọn hệ. Phần hoá giải bằng đỡ và né nằm trong tay nghề.

### 3. Máy tự đánh ít dùng tuyệt kỹ (mức P3, phần Anh Hùng)

- Số lần dùng mỗi trận ở vùng 5–7: Kai 0,11. Mara 0,20. Miran 0,22. Karen 0,33. Soren 0,35. Park 0,41. Nhiều nhất là Luma 0,82 và Se Ok 0,78.
- Đây là `autoPolicy` chọn chưa khéo. Tôi **không** tăng sức tướng để bù.

### 4. Đội nhiều thủ và hồi thắng dễ nhưng đánh lâu (mức P3). Đã thử, không cứu được

| Đội | Thắng | Số lượt trung bình |
|---|---|---|
| Chuẩn | 75% | 30 |
| Luma + Karen + Park + Miran | 94% | 34 |
| Nerio + Karen + Park + Miran | 85% | 36 |
| Soren + Karen + Park + Miran | 89% | 39 |
| Soren + Nerio + Karen + Park | 91% | 45 (một Trùm lên 65) |

- Luật cuồng nộ có chặn các trận này. Với đội cuối bảng, nó nổ ở 4–99% số trận tuỳ Trùm. Với đội chuẩn chỉ 0–7%.
- **Vòng 2, đã thử:** cuồng nộ sớm hơn 3 và 4 lượt. Chỉ rút được 0–2 lượt, đội chuẩn vẫn thắng 76–77%. Tôi giữ sớm 3 lượt (13/15/17).
- Vì vậy nên dùng cách khác, ví dụ giảm lượng hồi hoặc khiên khi trận kéo dài. Cách này đụng luật Anh Hùng nên cần người giữ phần đó.

### 5. Tinh Thể dư nhiều ở cuối game (mức P3, điều phối)

Rương ẩn làm tăng thêm 885 Tinh Thể dư nếu tìm hết. Xem `balance-report.md` mục 1.9.

Còn 8 600–13 000 khi tới Trùm cuối. Nên thêm chỗ tiêu.

### 6. Hard không khó được nếu đòn phải nhẹ (mức P2, điều phối)

- Khi giữ nhịp trung bình khoảng 35%, người giỏi vẫn thắng 87–99%. Tăng máu tới ×3,2 chỉ làm trận dài 40–57 lượt.
- `DIFFICULTY_TUNING` chỉ có máu, đánh, trần. Thiếu tốc độ và số nhịp.
- Gợi ý: thêm `spd` vào bảng này và nhân trong `applyDifficulty`. Chưa thử. Ghi ở đây để điều phối quyết.

### 7. Boreal quá dốc (mức P2, phần Trùm)

- Người mới thắng 7% thì người quen thắng 94,5%. Muốn người mới 20% thì người quen 97%, vượt ngưỡng test 95%.
- Thử giảm thưởng của Boreal (`platePerCut`, `duelTaken`, `openTaken`) không giúp. Cần đổi luật, không chỉ đổi số.
