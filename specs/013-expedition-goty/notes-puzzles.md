# Ghi chú bẫy, câu đố mới, quái tuần tra (agent 9, đợt 013)

Cho agent 8 (bản đồ) và điều phối. Mọi thứ dưới đây đã chạy được trong mã. Chưa ai đặt vào bản đồ thì game vẫn như cũ.

## 1. Câu đố mới

Ba loại mới, luật nằm ở `shared/src/expedition/puzzles-trial.ts`:

| kind | cách chơi | chơi ở đâu | cỡ bàn |
|---|---|---|---|
| `crystal_switch` | Đi tới cửa. Cột đỏ và cột xanh thay nhau dựng lên. Giẫm quả cầu thì đổi màu cột đang dựng. | trên bản đồ (như `push_blocks`) | mức 1: 6×5 ô, mức 5: 9×7 ô |
| `statue_gaze` | Xoay các tượng cho tất cả nhìn vào đài lửa giữa. Xoay một tượng thì các tượng nối xích quay theo. | bảng giữa màn hình, bấm tượng | 4 tới 7 tượng |
| `rune_cube` | Lăn khối đá có khắc rune. Rune phải nằm ở mặt đáy đúng lúc khối lăn lên ô ấn. | bảng giữa màn hình, phím mũi tên | mức 1: 5×4 ô, 1 ô ấn; mức 5: 7×6 ô, 3 ô ấn |

Cần làm trước: điều phối thêm `'crystal_switch' | 'statue_gaze' | 'rune_cube'` vào `PuzzleKind` trong `zone-types.ts` (xem `requests.md`). Sau đó mới đặt được vào `zones-data-0N.ts`.

### Chỗ đặt đề xuất

Toạ độ `x, y` để agent 8 chọn theo bản đồ. `seed` lấy số nào cũng được. Thưởng lấy theo câu đố cùng mức trong khu đó.

| zone | puzzleId | kind | level | tên gợi ý | câu gợi ý |
|---|---|---|---|---|---|
| `01-dawn-meadow-dungeon` | `01-dawn-meadow-dungeon_puzzle_4` | `crystal_switch` | 1 | Cột Pha Lê Rêu | Giẫm cầu thì cột đổi màu. |
| `02-everfrost-peaks-dungeon` | `02-everfrost-peaks-dungeon_puzzle_5` | `crystal_switch` | 2 | Hành Lang Băng Tinh | Nhìn ô trước cửa trước. |
| `03-sunken-dunes-wilds` | `03-sunken-dunes-wilds_puzzle_3` | `statue_gaze` | 2 | Tượng Canh Lăng | Các tượng bị xích vào nhau. |
| `04-abyssal-sanctum-dungeon` | `04-abyssal-sanctum-dungeon_puzzle_5` | `rune_cube` | 3 | Khối Ấn Đáy Biển | Rune phải nằm dưới đáy. |
| `05-cinder-caldera-dungeon` | `05-cinder-caldera-dungeon_puzzle_6` | `crystal_switch` | 3 | Cột Đá Nham | Đếm số lần giẫm cầu. |
| `06-nocturne-veil-wilds` | `06-nocturne-veil-wilds_puzzle_3` | `statue_gaze` | 3 | Tượng Nhìn Trăng | Xích vàng cùng chiều, xích xanh ngược chiều. |
| `07-aurora-zenith-dungeon` | `07-aurora-zenith-dungeon_puzzle_6` | `rune_cube` | 5 | Khối Ấn Cực Quang | Lăn bốn lần một hướng thì rune về chỗ cũ. |

Lưu ý khi đặt `crystal_switch`: cần một khoảng sàn trống quanh bia, ít nhất 10×8 ô (mức 5 là 9×7). Bàn tự tìm chỗ vừa trong bản đồ, nhưng chỗ trống thì nhìn đẹp hơn.

### Bỏ qua câu đố (mọi loại)

Sau 2 lần làm lại (hoặc 4 lần xin gợi ý, hoặc mở bàn 4 phút) thì hiện nút "Khó quá? Bỏ qua". Người chơi bấm hai lần để chắc. Máy tự đi hết lời giải và gửi lên với `skipped: true`. Máy chủ vẫn kiểm lời giải, rồi cho **nửa** phần thưởng. Cửa sau câu đố vẫn mở như thường. Không cần nối gì thêm.

## 2. Bẫy (lớp object `hazards` trong `.tmj`)

Mỗi bẫy là một hình chữ nhật. `type` là tên loại. Loại lạ thì bị bỏ qua.

| type | tác dụng | thuộc tính | cỡ nên dùng |
|---|---|---|---|
| `slow` | bùn: đi chậm còn 55% | | tuỳ ý |
| `push` | gió, dòng chảy: đẩy nhẹ | `dx`, `dy` (-1..1) | tuỳ ý |
| `ice` | băng trơn: trượt theo đà, khó rẽ | | 4×4 tới 20×12 |
| `thorns` | bụi gai: đi chậm còn 70%, đi trong đó mất 1 Sức mỗi 1,1 giây | | dải hẹp, có lối vòng |
| `rockfall` | đá rơi theo nhịp: bóng đen to dần ít nhất 0,9 giây rồi mới rơi. Trúng thì mất 3 Sức và bị đẩy lùi 1,5 ô | `periodMs` (mặc định 2400), `offsetMs` | 3×3 tới 6×6 |
| `geyser` | mạch phun theo nhịp: nước sủi rồi phun, hất ra mép. Trúng thì mất 2 Sức | `periodMs` (mặc định 3400), `offsetMs` | 1×1 tới 2×2 |
| `dark` | vùng tối: phần ánh sáng (agent 6) làm tối, có Đèn thì sáng hơn | | tuỳ ý |
| `heat` | hơi nóng: mất 1 Sức mỗi 3 giây đứng trong đó, nhưng người ấm lên | | tuỳ ý |

Luật chung, đã có test:
- Bẫy không bao giờ giết. Máy chủ không bao giờ kéo Sức xuống dưới 10 vì bẫy. Một lần gửi trừ tối đa 24 Sức.
- Bị đẩy chỉ vào ô đi được. Không bao giờ vào tường hay ra ngoài bản đồ.
- Vừa trúng thì được miễn 1,5 giây.
- Lần đầu dính mỗi loại thì hiện một câu ngắn trên đầu nhân vật.

Gợi ý theo vùng, khớp với bảng Chương của agent 10: vùng 1 bụi gai + đá rơi, vùng 2 băng + đá rơi, vùng 3 hơi nóng + mạch phun, vùng 4 mạch phun + vùng tối, vùng 5 đá rơi + hơi nóng, vùng 6 vùng tối + bụi gai, vùng 7 băng + gió.

Nhiều vùng `rockfall` hay `geyser` đặt cạnh nhau thì cho `offsetMs` lệch nhau (ví dụ 0, 800, 1600) để có nhịp đi xen kẽ.

## 3. Quái tinh anh đi tuần

Đàn có `elite: true` trong `wildSpots` tự đi tuần quanh chỗ đứng: vòng chữ nhật hoặc đoạn thẳng, trên cỏ, cỏ cao, đường. Trên đất hiện vùng nhìn của nó: hình nón phía trước và vòng nhỏ quanh mình. Vùng này vàng nhạt khi đang dạo, đỏ khi đã thấy người. Chạy thì vùng dài ra, đứng yên hay nấp trong cỏ cao thì ngắn lại. Bị bắt thì vào trận như gặp đàn thường.

Hiện mỗi khu có 1 tới 3 đàn tinh anh. Không cần thêm.

Muốn tự vẽ đường tuần thì thêm lớp object `patrols`. Mỗi đường là một điểm đặt cách đàn không quá 6 ô, có thuộc tính `toX`, `toY` (số ô nguyên). Đường phải nằm hết trên cỏ, cỏ cao hay đường đi.

Lưu ý: vài đàn tinh anh là loài nhát (ngựa, bướm pha lê). Chúng vẫn đi tuần nhưng thấy người thì bỏ chạy, nên người chơi phải lén tới gần.
