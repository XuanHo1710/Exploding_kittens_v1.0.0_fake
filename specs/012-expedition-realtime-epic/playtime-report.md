# Báo cáo giờ chơi

**Đường chính dài 6,0 đến 6,7 giờ, đạt đích 6–9 giờ nhưng sát mức thấp nhất.** Làm hết mọi thứ dài 12,2 đến 12,7 giờ. Mọi con số là mô phỏng, chưa có ai chơi thử.

## 1. Kết quả

Đo bằng `scripts/expedition/sim-playtime.cjs`, 20 trận mỗi Trùm, Gác Cổng và Quán Quân, 6 trận mỗi đàn quái thường, seed 9201, đủ bản đồ cả 21 khu, không điểm nào không tới được.

| Người chơi | Mức khó | Đường chính | Làm hết |
|---|---|---|---|
| Mới | Cốt truyện | 6,7 giờ | 12,7 giờ |
| Quen | Chuẩn | 6,2 giờ | 12,2 giờ |
| Giỏi | Khó | 6,0 giờ | 12,5 giờ |

Đường chính chiếm bao nhiêu phút (phút, mỗi dòng cộng lại thành tổng):

| | Đi | Đánh | Câu đố | Đọc | Nghỉ trại | Túi đồ | Tổng |
|---|---|---|---|---|---|---|---|
| Mới, Cốt truyện | 19,5 | 174,4 | 112,0 | 38,7 | 22,2 | 35,0 | 401,8 |
| Quen, Chuẩn | 19,5 | 183,8 | 89,6 | 29,0 | 21,8 | 28,0 | 371,8 |
| Giỏi, Khó | 19,5 | 213,6 | 67,2 | 19,4 | 22,0 | 21,0 | 362,6 |

Mỗi vùng có 12–19 trận ở đường chính, cả game 114 trận. Phần thua đánh lại là 2 đến 5 trận.

## 2. Số đo thật, và số giả định

| Đo thật | Giả định |
|---|---|
| Quãng đường ngắn nhất trên bản đồ theo từng ô | Người chơi đi dài hơn 1,35 đến 1,6 lần đường ngắn nhất |
| Tốc độ chạy và đi (8,4 và 5,2 ô/giây) | Chạy 85% quãng đường |
| Độ dài trận và tỉ lệ thắng (mô phỏng trận thật) | Tay nghề của máy; giờ bấm và giờ vào trận |
| Số chữ của lời thoại và bia | Đọc 200 đến 280 âm tiết mỗi phút; người giỏi bỏ qua 30% chữ |
| Số câu đố, số rương, số quái gần đường | Người quen giải câu đố đúng giờ ghi trong game; đánh 75% đàn quái gần đường |
| | Nghỉ trại 45 giây cứ 4 trận; túi đồ 3 đến 5 phút mỗi vùng |

Số đo lấy từ dữ liệu game, số giả định do tôi đặt. Câu đố chiếm 18–28% giờ và dựa hẳn vào giả định. Trận đánh chiếm 43–59%, độ dài lấy từ mô phỏng, nhưng tay nghề trong đó vẫn là giả định.

## 3. Nếu giả định sai thì sao

Đường chính và làm hết, đơn vị giờ, theo thứ tự người mới / quen / giỏi. Bảng này đo riêng, 12 trận mỗi ô, seed 6521, nên số gốc lệch 0,1 so với mục 1:

| Đổi giả định | Đường chính | Làm hết |
|---|---|---|
| Như trên | 6,7 / 6,1 / 6,0 | 12,7 / 12,1 / 12,5 |
| Đi thẳng, không lạc | 6,6 / 6,0 / 5,9 | 12,4 / 11,9 / 12,3 |
| Đọc nhanh một nửa | 6,4 / 5,9 / 5,9 | 12,3 / 11,9 / 12,3 |
| Câu đố nhanh hơn 30% | 6,2 / 5,7 / 5,7 | 11,9 / 11,5 / 12,0 |
| Câu đố chậm hơn 40% | 7,5 / 6,7 / 6,4 | 13,8 / 13,0 / 13,0 |
| Lẩn hết đàn quái gần đường | 5,7 / 4,9 / 4,6 | 12,7 / 12,1 / 12,5 |
| Đánh hết đàn quái gần đường | 7,1 / 6,5 / 6,5 | 12,7 / 12,1 / 12,5 |
| Nhanh mọi thứ | 5,0 / 4,5 / 4,6 | 11,2 / 10,9 / 11,5 |
| Chậm mọi thứ | 8,5 / 7,6 / 7,3 | 14,4 / 13,5 / 13,4 |

Nghĩa là: người chơi rất nhanh có thể xong dưới 6 giờ (khoảng 4,5 đến 5 giờ). Người chơi chậm mất 7 đến 8,5 giờ.

## 4. Đã chỉnh để lên 6 giờ

Trước đó là 5,0 đến 5,8 giờ. Tôi thêm việc vào chính tuyến, không tăng máu quái:

- 6 chặng ở khu hoang và hầm: đọc bia, nói với dân, hạ Quán Quân.
- Một chặng ở vùng gốc, đọc 2 bia trước khi sang khu hoang.
- Một chặng sau khi có Ấn Lửa: về báo tin cho dân vùng gốc.

## 5. Giới hạn

- Bản đồ của 7 hầm mới xong lúc sau, nên các lần đo sớm không có.
- Không có người thật chơi. Giờ đọc và giải câu đố chưa kiểm được.
- Test `expedition-playtime` giữ đường chính trong 5,8 đến 9 giờ. 5,8 là để chừa sai số, vì test chỉ dùng 4 trận mỗi ô.
