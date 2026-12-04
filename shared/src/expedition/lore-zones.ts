/**
 * Bia, giấy, đồ vật trong khu hoang và hầm (chỉ dữ liệu). Mỗi khu bốn món, id `<zoneId>_lore_1..4`.
 * Cách viết như `lore.ts`.
 */

import type { LoreEntry } from './lore';
import type { RealmMapId } from './types';

const lore = (mapId: RealmMapId, area: 'wilds' | 'dungeon', n: 1 | 2 | 3 | 4, look: LoreEntry['look'], titleVi: string, lines: readonly string[], remark?: readonly string[]): LoreEntry => ({
  loreId: `${mapId}-${area}_lore_${n}`, mapId, zoneId: `${mapId}-${area}`, titleVi, look, lines, remark,
});

export const ZONE_LORE: readonly LoreEntry[] = [
  // ---------------------------------------------------------------- I · Đồng Sau Gặt (tiếng mõ: 2 → 3 → 1)
  lore('01-dawn-meadow', 'wilds', 1, 'stone', 'Cọc Mõ: Ba Hồi', [
    'Ba hồi dài: xong việc. Về ăn cơm.',
    'Hồi này đánh chậm. Người mệt nghe chậm.',
  ]),
  lore('01-dawn-meadow', 'wilds', 2, 'stone', 'Cọc Mõ: Một Hồi', [
    'Một hồi ngắn: quạ xuống. Vẫy tay, la to, chạy ra.',
    'Trưa nắng thì bù nhìn la hộ.',
  ], ['@celine_prism|Bù nhìn mà cũng có việc để làm. Dễ thương ghê.']),
  lore('01-dawn-meadow', 'wilds', 3, 'stone', 'Cọc Mõ: Hai Hồi', [
    'Hai hồi gấp: mưa tới. Chạy thóc.',
    'Ai cầm được cái gì thì cầm. Trẻ con cầm trẻ con.',
  ]),
  lore('01-dawn-meadow', 'wilds', 4, 'thing', 'Cái Nón Rách', [
    'Nón lá rách vành, quai buộc vải đỏ, thắt nơ. Bên trong có chữ viết bằng than.',
    '"Cho mày đội. Nắng lắm. Đừng để quạ nó cười."',
  ], ['@gustave_blade|Nét chữ của chị Mạ. Chị ấy cho bù nhìn cả cái nón.']),
  // I · Kho Thóc Dưới Rễ
  lore('01-dawn-meadow', 'dungeon', 1, 'page', 'Sổ Kho: Trang Đầu', [
    'Lúa vào: bốn trăm gánh. Chuột vào: không đếm được.',
    'Thóc giống để riêng, phòng trong cùng. *Đói tới mấy cũng không đụng.*',
  ]),
  lore('01-dawn-meadow', 'dungeon', 2, 'page', 'Sổ Kho: Đêm Triều Sao', [
    'Canh một, hết củi. Cô Mạ xin rơm. Cho.',
    'Canh hai, xin ghế. Cho. Canh ba, xin thóc giống. *Rồi cô ấy tự lắc đầu.* Bảo: đốt thóc giống là đốt cả mùa sau.',
    'Canh tư, cô ấy không xin gì nữa.',
  ], ['@bastian_aegis|Canh tư là lúc cô ấy đốt cái tên.']),
  lore('01-dawn-meadow', 'dungeon', 3, 'thing', 'Một Chiếc Guốc', [
    'Chiếc guốc gỗ nhỏ, quai đỏ. Chỉ còn một chiếc, gót cháy sém.',
    'Có người nhặt nó ra khỏi lửa, đem cất, lót rơm cho êm.',
  ], ['@gustave_blade|Chị ấy đốt đôi guốc. Ai đó đã giành lại được một chiếc.']),
  lore('01-dawn-meadow', 'dungeon', 4, 'stone', 'Khuôn Ấn Lửa', [
    'Khuôn đất nung hình bông lúa. Vách khuôn dạy cách dùng:',
    '"Tối vun tro lại, úp ấn lên, nén cho chặt. Than bên dưới *ngủ mà không chết*. Sáng ra đặt đúng ấn ấy, xoay một vòng, tro mở."',
  ], ['@celine_prism|Vậy đài lửa không tắt hẳn đâu. Nó bị vùi cho ngủ thôi.']),

  // ---------------------------------------------------------------- II · Sông Băng Nứt
  lore('02-everfrost-peaks', 'wilds', 1, 'stone', 'Bảng Giờ Xe Trượt', [
    'Xe sáng: khi băng kêu "tách". Xe chiều: khi băng kêu "rắc".',
    'Băng kêu "ùm" thì không có xe. Không có cả bến.',
  ], ['@celine_prism|Ai viết cái bảng này chắc rụng hết cả răng vì cười.']),
  lore('02-everfrost-peaks', 'wilds', 2, 'thing', 'Cái Vại Gừng', [
    'Vại sành to, rỗng, vẫn thơm. Quanh cổ vại buộc lạt, mỗi lạt một nút.',
    'Đếm được đúng *tám lạt bị cắt*. Tám gói đã đem cho.',
  ], ['@gustave_blade|Gói mứt dưới yên ngựa anh Bạch. Nó từ đây ra.']),
  lore('02-everfrost-peaks', 'wilds', 3, 'page', 'Nhật Ký Người Dò Băng', [
    '"Hôm nay băng dày ba gang. Mai hai gang. Nó mỏng từ bên dưới, như người ốm mà không nói."',
    '"Đêm nào cũng có vó ngựa chạy *trên băng*, về phía trạm, rồi ngừng. Trạm không mở cửa cho ai."',
  ]),
  lore('02-everfrost-peaks', 'wilds', 4, 'stone', 'Bia Chín Xóm', [
    'Chín xóm chung một con sông, chung một trạm thư, chung một túi lửa.',
    'Túi lửa chia làm chín. *Xóm cuối nhận sau, nên phải nhận đủ.*',
  ], ['@bastian_aegis|Chữ "đủ" khắc sâu nhất. Người khắc biết trước là sẽ thiếu.']),
  // II · Trạm Thư Đông
  lore('02-everfrost-peaks', 'dungeon', 1, 'page', 'Nội Quy Trạm', [
    'Một: thư tới tay mới là tới. Hai: người nhận phải ký. Ba: chưa ký thì trạm *chưa được đóng cửa*.',
    'Bốn: trưởng trạm ngủ sau cùng.',
  ]),
  lore('02-everfrost-peaks', 'dungeon', 2, 'page', 'Sổ Giao Lửa', [
    'Xóm một: đã ký. Xóm hai: đã ký. Cứ thế tới xóm tám.',
    '"Xóm chín: Bạch nhận túi cuối, đi lúc canh ba, gửi lại cái ấn làm tin. *Chờ ký.*"',
    'Hai chữ "chờ ký" chép lại kín ba mươi trang.',
  ], ['@bastian_aegis|Người này chờ một chữ ký, lâu bằng anh Bạch phi ngựa.']),
  lore('02-everfrost-peaks', 'dungeon', 3, 'thing', 'Bút Đóng Băng', [
    'Một cây bút lông cắm trong lọ mực đã đông. Ai đó hà hơi cho tan mực, nhiều lần, miệng lọ mòn nhẵn.',
  ], ['?seraph_glacier|Giữ mực cho khỏi đông cũng là một kiểu canh gác. Ta kính người này.']),
  lore('02-everfrost-peaks', 'dungeon', 4, 'stone', 'Ngăn Thư Không Người', [
    'Một bức tường toàn ngăn thư. Mỗi ngăn một cái tên. Có ngăn đầy, có ngăn chưa từng mở.',
    'Trên ngăn cuối cùng dán giấy: "Người nhận đang ngủ. *Đừng gọi to.*"',
  ]),

  // ---------------------------------------------------------------- III · Chợ Cát
  lore('03-sunken-dunes', 'wilds', 1, 'stone', 'Cột Giá Chợ', [
    'Dưa: hai đồng. Bánh: một đồng. Muối: nửa đồng. Hôm qua cũng thế. *Hôm nay cũng là hôm qua.*',
  ], ['@celine_prism|Ít ra giá không tăng.']),
  lore('03-sunken-dunes', 'wilds', 2, 'thing', 'Quả Dưa Cắn Dở', [
    'Quả dưa cắn một miếng, vẫn mọng nước. Dấu răng trẻ con, thiếu cái răng cửa.',
    'Cạnh đó có bốn nghìn cái hạt dưa xếp thành hàng.',
  ], ['@bastian_aegis|Mỗi lần trời lật, thằng bé lại cắn đúng miếng ấy.']),
  lore('03-sunken-dunes', 'wilds', 3, 'page', 'Giấy Nợ Của Dì Bột', [
    '"Nhà ông Khê lấy chịu sáu cái bánh cho sáu đứa. Mai trả."',
    'Chữ "mai" gạch đi, viết lại, gạch đi, viết lại.',
  ]),
  lore('03-sunken-dunes', 'wilds', 4, 'stone', 'Bia Đầu Chợ', [
    'Chợ họp từ lúc bóng ngắn tới lúc bóng dài. Bóng dài thì về.',
    'Dưới bia có người khắc thêm: "Bóng mãi không dài. *Cho tôi về với.*"',
  ], ['?kestrel_dune|Chợ quê tôi tan bằng một điệu nhảy. Chợ này chưa ai cho tan.']),
  // III · Bếp Vua
  lore('03-sunken-dunes', 'dungeon', 1, 'page', 'Thực Đơn Trong Cung', [
    'Vua ăn: cơm trắng, cà muối, miếng cháy. Ngày giỗ thêm quả trứng.',
    '"Vua bảo: trong cung một miệng ăn, ngoài chợ nghìn miệng ăn. Nấu theo chợ."',
  ]),
  lore('03-sunken-dunes', 'dungeon', 2, 'thing', 'Cái Muôi Mòn', [
    'Muôi đồng mòn vẹt một cạnh vì vét đáy nồi.',
    'Cán khắc một hàng: "Phần thằng út *để sau cùng*, vì nó thích miếng cháy."',
  ], ['@gustave_blade|Miếng cháy nằm dưới đáy. Nên phần nó lúc nào cũng sau cùng.']),
  lore('03-sunken-dunes', 'dungeon', 3, 'stone', 'Phép Giữ Cơm Nóng', [
    'Cơm chín, rút củi, vun tro, úp ấn lên tro. Nồi đặt trên ấn thì cơm nóng tới sáng.',
    '"Cơm nguội thì người về muộn biết là *không ai đợi*."',
  ]),
  lore('03-sunken-dunes', 'dungeon', 4, 'page', 'Lời Người Nấu Cơm', [
    '"Em trai tôi lật đồng hồ. Cứ lật là gạo trở về thùng, tôi lại vo."',
    '"Tôi không cản. Nó muốn thấy bọn nhỏ ngồi dậy. *Tôi cũng muốn.*"',
  ], ['@celine_prism|Chị ruột của ông Khê. Bà ấy biết hết mà vẫn nấu.']),

  // ---------------------------------------------------------------- IV · Nghĩa Địa Tàu
  lore('04-abyssal-sanctum', 'wilds', 1, 'thing', 'Mũi Thuyền Câu', [
    'Mũi thuyền câu nhỏ, sơn xanh, đã gãy. Bên mạn có nét phấn trẻ con vẽ con mực đội nón.',
    'Dây buộc đầu thuyền không đứt. *Có người tháo ra, tháo rất khéo.*',
  ], ['@gustave_blade|Có ai đó đã cứu người trên thuyền này trước khi nó vỡ.']),
  lore('04-abyssal-sanctum', 'wilds', 2, 'bubble', 'Bong Bóng: Kéo Buồm', [
    '"Hò dô! Kéo một cái nữa! Trời thương thì về sớm, trời ghét thì về muộn. Kiểu gì cũng về!"',
  ]),
  lore('04-abyssal-sanctum', 'wilds', 3, 'page', 'Thư Trong Chai', [
    '"Ai nhặt được xin nhắn: tàu Cả còn một trăm lẻ bốn người, có một thằng bé không phải người tàu. Neo vẫn bám. Đèn vẫn thấy."',
    '"Chúng tôi buồn ngủ."',
  ], ['@celine_prism|Một thằng bé không phải người tàu…']),
  lore('04-abyssal-sanctum', 'wilds', 4, 'stone', 'Bia Người Trồng Rong', [
    'Tàu nào chìm xuống đây, tôi trồng quanh nó một vòng rong. Cho nó có vườn.',
    'Tàu Cả to quá. Tôi trồng mười năm chưa giáp vòng.',
  ]),
  // IV · Hầm Tàu Cả
  lore('04-abyssal-sanctum', 'dungeon', 1, 'page', 'Nhật Trình: Đêm Bão', [
    '"Tháp đèn đổ. Bà coi đèn quăng sang cho ta một vật, gào trong gió: cầm hộ tôi, sóng yên thì trả."',
    '"Là cái ấn vùi lửa của mũi Cụt. Ta buộc nó vào dây neo. Dây neo không tuột được."',
  ], ['@bastian_aegis|Lời hứa buộc vào neo. Bảo sao tàu không trôi.']),
  lore('04-abyssal-sanctum', 'dungeon', 2, 'thing', 'Tấm Buồm Đắp', [
    'Trong khoang có một trăm lẻ bốn người nằm ngủ, thẳng hàng. Mỗi người một mảnh buồm đắp tới cổ.',
    'Người nằm cuối mặc áo câu mực, cao lêu nghêu. *Chân thò ra ngoài mảnh buồm.* Có ai đã nối thêm một mảnh nữa.',
  ], ['@gustave_blade|Con bà Vịnh. Nó đang ngủ. Nó không ở dưới đáy biển.']),
  lore('04-abyssal-sanctum', 'dungeon', 3, 'page', 'Luật Trên Tàu', [
    'Thuyền trưởng xuống sau cùng. Neo kéo lên sau cùng.',
    '"Hai đầu xích phải mòn đều. Mòn một đầu thì đứt."',
  ]),
  lore('04-abyssal-sanctum', 'dungeon', 4, 'bubble', 'Bong Bóng: Lệnh Cuối', [
    '"Tắt đèn khoang đi các con. Để dành cho đèn mũi. Ngủ đi, *ta thức*."',
  ], ['?marina_abyss|Người này… còn thức đến giờ…']),

  // ---------------------------------------------------------------- V · Đồng Tro
  lore('05-cinder-caldera', 'wilds', 1, 'stone', 'Bia Làng Bên', [
    'Làng Vãi. Bốn mươi nóc. Giỏi gieo lúa rẫy. Chữ khắc mới, đá thì cháy.',
    '"Không ghi ngày cháy. *Ngày ấy ai cũng nhớ.*"',
  ], ['@bastian_aegis|Ta đọc tới đây là dừng. Năm nào ta cũng chỉ đi tới đây.']),
  lore('05-cinder-caldera', 'wilds', 2, 'thing', 'Cái Cổng Còn Đứng', [
    'Cả làng cháy, riêng cái cổng gỗ còn đứng. Trên cổng có vết khiên tì, sâu cả đốt tay.',
    'Ai đó đã đứng ở đây suốt một đêm, *không vào, không chạy*.',
  ], ['@bastian_aegis|Vết của ta.']),
  lore('05-cinder-caldera', 'wilds', 3, 'page', 'Cách Làm Than Không Khói', [
    'Củi xếp tròn, đắp đất kín, chừa một lỗ bằng ngón tay. Canh ba ngày, không ngủ.',
    '"Ngủ là cháy thành tro. Vội là thành khói. *Than là củi biết chờ.*"',
  ]),
  lore('05-cinder-caldera', 'wilds', 4, 'stone', 'Ruộng Thóc Mới', [
    'Một vạt ruộng bằng cái chiếu giữa đồng tro. Lúa xanh. Cọc tre ghi: "Đất cháy bón tốt lắm."',
  ], ['@celine_prism|Màu xanh này mình chưa pha được bao giờ.']),
  // V · Kho Giáp
  lore('05-cinder-caldera', 'dungeon', 1, 'stone', 'Hai Mươi Ba Cái Móc', [
    'Hai mươi ba cái móc treo giáp, mỗi móc một tên. Hai mươi hai móc trống.',
    'Móc đầu tiên, cao nhất, ghi "Đội trưởng". *Giáp vẫn treo, mà không có người.*',
  ]),
  lore('05-cinder-caldera', 'dungeon', 2, 'page', 'Sổ Cấp Giáp', [
    '"Cấp cho đội trưởng một bộ giáp lớn. Người nhận nói: giáp nặng thế này, lỡ làm điều sai chắc không cúi đầu được."',
    '"Thầy Đúc đáp: thì đừng làm."',
  ], ['@bastian_aegis|Ta có mặt hôm ấy. Cả đội cười. Đội trưởng không cười.']),
  lore('05-cinder-caldera', 'dungeon', 3, 'thing', 'Hòn Than Đỏ', [
    'Một hòn than to bằng nắm tay, đỏ mãi không tàn, để trong lồng sắt. Biển đề: "Hòn than đã đốt làng Vãi. *Không ai chịu cầm.*"',
  ], ['?corvus_night|Người ta chuyền tay tội lỗi nhanh hơn chuyền muối.']),
  lore('05-cinder-caldera', 'dungeon', 4, 'page', 'Thư Đội Trưởng', [
    '"Thưa thầy. Con mượn lửa sưởi. Rồi trên có lệnh, con chuyền lệnh xuống. Con chỉ chuyền thôi."',
    '"Thưa thầy, *chuyền cũng là làm*. Con gửi lại cái ấn. Con không xứng giữ lửa của ai."',
  ]),

  // ---------------------------------------------------------------- VI · Dốc Đom Đóm
  lore('06-nocturne-veil', 'wilds', 1, 'stone', 'Bia Đếm Đom Đóm', [
    'Trẻ xóm Trăng đếm đom đóm thay đếm cừu. Một con là một người lớn đang thức.',
    'Ai khắc thêm: "Tối qua đếm được một. *Chỉ một.*"',
  ]),
  lore('06-nocturne-veil', 'wilds', 2, 'thing', 'Cái Võng Trống', [
    'Võng mắc giữa hai thân cây, còn đung đưa dù không có gió.',
    'Dưới võng có đôi dép trẻ con xếp ngay ngắn, *mũi quay ra ngoài*.',
  ], ['@celine_prism|Xếp dép thế là định dậy đi chơi sớm.']),
  lore('06-nocturne-veil', 'wilds', 3, 'page', 'Luật Chơi Thẻ Mơ', [
    '"Mơ thấy gì thì vẽ lên thẻ. Đổi thẻ là đổi giấc mơ."',
    '"Cấm đổi thẻ có mẹ. *Thẻ ấy ai cũng muốn, đổi xong là đánh nhau.*"',
  ]),
  lore('06-nocturne-veil', 'wilds', 4, 'stone', 'Cột Chuông Giờ', [
    'Giờ Tý gõ một. Giờ Sửu gõ hai. Giờ Dần gõ ba: gà gáy, gọi trẻ dậy.',
    'Cái dùi gõ giờ Dần bị buộc chặt vào cột bằng tơ tím.',
  ], ['?corvus_night|Chị Tơ buộc đấy. Khỏi ai gọi được tụi nhỏ.']),
  // VI · Nhà Ngủ Dưới Gốc
  lore('06-nocturne-veil', 'dungeon', 1, 'page', 'Sổ Điểm Danh Giờ Ngủ', [
    'Hai mươi chín cái tên. Cạnh mỗi tên một nét: ngáy, đạp chăn, nói mơ, đái dầm.',
    'Hàng cuối: "Cô Tơ: *chưa ngủ*."',
  ]),
  lore('06-nocturne-veil', 'dungeon', 2, 'thing', 'Rổ Vải Vụn', [
    'Rổ vải vụn đủ màu. Mỗi mảnh cắt từ áo của một đứa trẻ, để con gấu có mùi của cả xóm.',
    '"Đứa nào tỉnh giữa đêm, ôm nó là thấy có đủ bạn."',
  ], ['@celine_prism|Hai mươi chín màu. Không màu nào đánh nhau. Khéo thật.']),
  lore('06-nocturne-veil', 'dungeon', 3, 'page', 'Mẩu Giấy Nhét Bụng Gấu', [
    '"Gấu ơi, cô giấu cái ấn trong bụng con. Có ấn là người ta nhen đài, đài sáng là tụi nhỏ dậy, dậy là rét."',
    '"Con đừng cho ai. *Kể cả cô.*"',
  ], ['@bastian_aegis|Chị ấy sợ chính mình đổi ý.']),
  lore('06-nocturne-veil', 'dungeon', 4, 'stone', 'Vạch Đo Chiều Cao', [
    'Cột nhà có vạch đo chiều cao của cả xóm, mỗi Tết một vạch.',
    'Từ một cái Tết nào đó, *không ai cao thêm*.',
  ]),

  // ---------------------------------------------------------------- VII · Dốc Tiếng Vọng (thứ tự: 3 → 1 → 4 → 2)
  lore('07-aurora-zenith', 'wilds', 1, 'stone', 'Vách Vọng: Hỏi Thăm', [
    '"Ở nhà có khoẻ không?"',
    'Vách đá giữ câu hỏi lại, đọc đi đọc lại, chưa ai đáp.',
  ]),
  lore('07-aurora-zenith', 'wilds', 2, 'stone', 'Vách Vọng: Chào Về', [
    '"Thôi tôi về đây, kẻo tối."',
    'Câu này vách đọc nhỏ nhất.',
  ]),
  lore('07-aurora-zenith', 'wilds', 3, 'stone', 'Vách Vọng: Gọi Cửa', [
    '"Có ai ở nhà không?"',
    'Nghe như có người vừa đứng đây, tay còn giơ lên gõ.',
  ]),
  lore('07-aurora-zenith', 'wilds', 4, 'stone', 'Vách Vọng: Mời Nước', [
    '"Vào uống chén nước đã."',
    'Câu này giọng ai cũng giống giọng nhà mình.',
  ], ['@gustave_blade|Gọi cửa, hỏi thăm, mời nước, chào về. Một buổi sang chơi nhà hàng xóm.']),
  // VII · Tháp Chuông Băng
  lore('07-aurora-zenith', 'dungeon', 1, 'page', 'Đơn Đặt Đèn', [
    '"Đặt một cây đèn. Cao bằng người. Bấc bảy sợi, *một sợi cho mỗi đài*. Đừng tắt."',
    'Ký: Seraphina. Dưới chữ ký có vệt nước, giấy phồng lên.',
  ]),
  lore('07-aurora-zenith', 'dungeon', 2, 'thing', 'Ghế Của Đèn', [
    'Một cái ghế nhỏ đặt cạnh móc treo. Trên ghế có cái đệm. Đệm hơi lõm.',
    'Người thắp đèn bắt cây đèn ngồi nghỉ. *Cây đèn không chịu.*',
  ], ['@celine_prism|Mời cả cái đèn ngồi. Đúng là cô ấy.']),
  lore('07-aurora-zenith', 'dungeon', 3, 'page', 'Sổ Thay Bấc', [
    '"Ngày thứ nhất: thay bấc thứ nhất, nó xin thắp luôn bấc thứ hai."',
    '"Ngày thứ một nghìn: nó tự đi. Nó tưởng ta mệt. *Ta mệt thật.*"',
  ]),
  lore('07-aurora-zenith', 'dungeon', 4, 'stone', 'Chuông Không Đánh', [
    'Quả chuông băng to bằng gian nhà. Dùi chuông bọc vải.',
    '"Đừng đánh. Đánh là họ giật mình, giật mình là *tan mất một tiếng*."',
  ], ['?lumina_chrono|Một tiếng chuông bằng một tiếng người. Cân đúng đấy. Buồn đúng đấy.']),
];
