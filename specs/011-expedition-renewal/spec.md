# Đặc tả · Làm mới Astral Expedition

**Feature** `011-expedition-renewal` · **Trạng thái** Đang triển khai · **Yêu cầu gốc** của chủ dự án ngày 2026-12-03

## Mục tiêu
Biến Astral Expedition thành một game RPG pixel có sinh tồn, đẹp và đáng chơi: bản đồ mới, đi 8 hướng, 13 Anh Hùng đánh khác hẳn nhau, Trùm có luật riêng, cốt truyện gốc, cân bằng có số đo.

## Kịch bản chính
- **US1 · Khám phá (P1)**: người chơi đi 8 hướng trong 7 vùng có nhánh rẽ, gặp dân cư, khai thác, tìm rương ẩn, thấy ngày và đêm đổi.
- **US2 · Lối đánh riêng (P1)**: đổi bất kỳ Anh Hùng nào cũng phải đổi cách chơi: cách bấm, cách nạp sức, rủi ro, cách kết trận.
- **US3 · Trùm (P1)**: mỗi Trùm, Gác Cổng có luật đọc được trên màn hình và cách hoá giải.
- **US4 · Sinh tồn (P2)**: no, ấm, sức ảnh hưởng hành trình; nấu ăn, chế tạo, dựng trại giúp trận đấu. Không bao giờ chặn cứng người chơi.
- **US5 · Câu chuyện (P2)**: bảy chương, nhiệm vụ phụ, kết truyện có lựa chọn.
- **US6 · Cân bằng (P2)**: mô phỏng cho thấy mọi Anh Hùng đều dùng được, tướng hiếm không áp đảo tuyệt đối.

## Yêu cầu
- **FR-01** 8 hướng cho mọi đơn vị xuất hiện trên bản đồ.
- **FR-02** 13 cơ chế Anh Hùng và 13 kiểu bấm không trùng nhau; có công tắc tự đánh trong Cài đặt.
- **FR-03** 7 Trùm, 20 Gác Cổng, quái thường có cơ chế riêng; trận vẫn tất định và server phát lại được.
- **FR-04** Sinh tồn do server quyết định, tính bằng giờ máy chủ.
- **FR-05** Hồ sơ cũ vào chơi được ngay, không mất gì.
- **FR-06** Nội dung nguyên bản.
- **FR-07** Client và server biên dịch sạch, test đậu hết, có ảnh chụp thật.

## Giả định (đổi được)
- "10 agent" là một nhóm 10, không phải 20.
- "Giống y chang" hiểu là cùng đẳng cấp và cảm giác chơi, không chép tài sản của game khác.
- Hướng chéo dựng từ tranh 4 hướng vẽ tay sẵn có, không dùng công cụ ảnh trả phí.

Phân công và hợp đồng dữ liệu: [contracts/ownership.md](contracts/ownership.md).
