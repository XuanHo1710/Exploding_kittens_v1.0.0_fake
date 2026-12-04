/**
 * Bia ký, nhật ký rơi, đồ vật để lại. Toạ độ lấy từ `RealmMapSpec.loreSpots`; id theo hợp đồng `<mapId>_lore_1..4`.
 * Bia trong khu hoang và hầm ở `lore-zones.ts`.
 * `lines` là chữ trên bia; `remark` là lời người trong đoàn sau khi đọc (viết tắt như trong `story-cond.ts`).
 */

import { ZONE_LORE } from './lore-zones';
import type { RealmMapId } from './types';

export interface LoreEntry {
  loreId: string;
  mapId: RealmMapId;
  /** khu con có bia này (trống = vùng gốc) */
  zoneId?: string;
  titleVi: string;
  /** stone: bia đá · page: giấy, sổ · thing: đồ vật · bubble: bong bóng giữ tiếng */
  look: 'stone' | 'page' | 'thing' | 'bubble';
  lines: readonly string[];
  remark?: readonly string[];
}

const lore = (mapId: RealmMapId, n: 1 | 2 | 3 | 4, look: LoreEntry['look'], titleVi: string, lines: readonly string[], remark?: readonly string[]): LoreEntry => ({
  loreId: `${mapId}_lore_${n}`, mapId, titleVi, look, lines, remark,
});

export const EXPEDITION_LORE: readonly LoreEntry[] = [
  // ---------------------------------------------------------------- Vùng I · chuyện của Mạ
  lore('01-dawn-meadow', 1, 'stone', 'Bia Cấy', [
    'Mưa tháng tư, lưng cong như lưỡi liềm. Cả đội cấy một ngày xong bảy thửa.',
    'Con bé coi lửa năm nay mười sáu. Cơm nó nấu hơi nhão. Không ai chê.',
  ], ['@celine_prism|Có ai khắc thêm ở góc: "Nhão thì ăn bằng thìa."']),
  lore('01-dawn-meadow', 2, 'stone', 'Bia Đốt Đồng', [
    'Gặt xong đốt rạ. Khói bay ba ngày. Tro xuống đất, đất lại đen.',
    'Con bé ngồi canh cho lửa khỏi lan. Hỏi sợ không. Nó bảo: "Lửa quen em rồi."',
  ], ['@gustave_blade|Hàng cuối viết sau, nét run: "Đêm ấy không còn rạ."']),
  lore('01-dawn-meadow', 3, 'stone', 'Bia Gieo', [
    'Đầu năm gieo hạt. Hạt ngâm nước ấm một đêm, bọc khăn, ôm vào bụng cho nảy.',
    'Đội gặt chưa có người coi lửa. Trưởng làng chỉ đứa hay ôm hạt ngủ nhất. Tên nó hợp việc này.',
  ], ['@bastian_aegis|Ôm hạt cho nảy. Ra thế nên nó ôm cái đài y như vậy.']),
  lore('01-dawn-meadow', 4, 'stone', 'Bia Gặt', [
    'Lúa chín rạp. Buộc vải đỏ lên cổ trâu, lên gạc con hươu hay ra ăn vụng.',
    'Con bé buộc nơ khéo nhất đội. Nó bảo buộc cho hươu để thợ săn biết mà chừa ra.',
  ], ['?lyra_frostbow|Tôi vẫn chừa những con có buộc vải. Giờ mới biết vì sao.']),

  // ---------------------------------------------------------------- Vùng II · chuyện của Bạch
  lore('02-everfrost-peaks', 1, 'stone', 'Cột Mốc Nghìn Bước', [
    'Từ đây tới xóm cuối đèo: ba nghìn bước chân, hoặc sáu trăm bước ngựa.',
    'Ngựa tên Sương. Ăn khoẻ. Sợ chuột.',
  ], ['@bastian_aegis|Ghi cả chuyện sợ chuột. Người này thương ngựa.']),
  lore('02-everfrost-peaks', 2, 'thing', 'Cái Yên Vùi Tuyết', [
    'Da yên mòn một bên, vì người cưỡi hay nghiêng người che cái túi lửa khỏi gió.',
    'Dưới yên giắt một gói mứt gừng, buộc lạt, còn nguyên. Trên lạt thắt tám nút.',
  ], ['@celine_prism|Tám nút… Tám ngày chưa về nhà.']),
  lore('02-everfrost-peaks', 3, 'page', 'Thư Chưa Gửi', [
    '"Vọng à. Anh viết trên lưng ngựa, chữ xấu em đừng cười. Đêm nay chín xóm cùng xin lửa một lúc."',
    '"Anh chia đều mỗi xóm một túi. Tới xóm mình thì túi cuối chỉ còn than. Anh quay về kho lấy thêm. Anh sẽ *kịp*."',
    'Chữ "kịp" được tô lại rất nhiều lần, tới thủng giấy.',
  ], ['@gustave_blade|Anh ấy chia cho người khác trước. Rồi mới tới nhà mình.']),
  lore('02-everfrost-peaks', 4, 'stone', 'Mười Bốn Vạch Than', [
    'Mười bốn vạch than trên vách băng, mỗi vạch một nóc nhà.',
    'Bên dưới có dấu bàn tay tì rất lâu, băng lõm xuống thành khuôn.',
  ], ['?seraph_glacier|Ta biết cái dấu tay này. Người ta tì thế khi đứng không nổi mà vẫn phải đứng.']),

  // ---------------------------------------------------------------- Vùng III · chuyện của Khê (đọc ngược 4 → 1)
  lore('03-sunken-dunes', 1, 'stone', 'Phiến Đá: Đồng Hồ', [
    'Lật lần thứ nhất. Cả nhà ngồi dậy, dụi mắt, hỏi sao trời chưa sáng.',
    'Ta bảo: ngủ thêm đi, còn sớm.',
  ], ['@celine_prism|Đọc xuôi thì đây là mở đầu. Mà sao nghe như kết thúc.']),
  lore('03-sunken-dunes', 2, 'stone', 'Phiến Đá: Bàn Tay', [
    'Cát cất vào *hôm qua* thì hoá đá. Cát cất vào *ngày mai* thì hoá nợ. Cát nhét vào *hôm nay* thì tràn.',
    'Thầy ta dạy: muốn giữ cát, hãy ngửa bàn tay ra.',
  ], ['?kestrel_dune|Nắm chặt thì cát chạy. Trẻ con sa mạc nào cũng biết.']),
  lore('03-sunken-dunes', 3, 'stone', 'Phiến Đá: Miếng Cháy', [
    'Thằng út xin thêm miếng cháy. Ta bảo để mai, ăn nhiều nóng bụng.',
    'Nếu biết, ta đã cho nó cả nồi.',
  ], ['@bastian_aegis|… Ta đi trước đây. Cát vào mắt.']),
  lore('03-sunken-dunes', 4, 'stone', 'Phiến Đá: Trời Xuống', [
    'Trời xuống thấp. Củi còn ba thanh. Ta xếp ba thanh ấy quanh chỗ bọn trẻ nằm.',
    'Ta không lạnh. Người giữ giờ không được lạnh trước giờ.',
  ]),

  // ---------------------------------------------------------------- Vùng IV · những giọng chìm
  lore('04-abyssal-sanctum', 1, 'bubble', 'Bong Bóng: Chuồng Gà', [
    '"Nhớ khoá chuồng gà. Con mái vàng sắp đẻ. À, áo ướt để trên dây, thôi kệ, mai rút."',
  ], ['@celine_prism|Câu cuối cùng của một người, mà chỉ là chuyện rút áo.']),
  lore('04-abyssal-sanctum', 2, 'bubble', 'Bong Bóng: Thằng Câu Mực', [
    '"Mẹ ơi, con thấy đèn rồi! Sáng lắm! Con vào bờ đây. Mẹ đun nước gừng đi nhé."',
    'Tiếng sóng. Rồi vẫn là tiếng sóng.',
  ], ['@gustave_blade|Nó thấy đèn. Bà ấy phải biết là nó đã thấy đèn.']),
  lore('04-abyssal-sanctum', 3, 'page', 'Sổ Trực Đèn', [
    '"Đèn sáng. Chưa thấy thuyền." Câu này chép lại ba trăm trang.',
    'Trang ba trăm lẻ một: "Cô thắp đèn ở Lò Cũ xuống xin dầu. Hỏi cô ấy: thắp nhiều thế để làm gì. Đáp: để ai về cũng có chỗ biết mà về."',
  ]),
  lore('04-abyssal-sanctum', 4, 'bubble', 'Bong Bóng: Mẹ Bé Than', [
    '"Than ơi, đừng nhặt than nữa, đen hết tay. Lại đây mẹ ấp cho. Mẹ ấm hơn than mà."',
  ], ['@gustave_blade|Mình biết đứa bé này.', '@celine_prism|Nhớ kỹ từng chữ nhé. Nó sẽ hỏi lại từng chữ đấy.']),

  // ---------------------------------------------------------------- Vùng V · chuyện của Đúc
  lore('05-cinder-caldera', 1, 'stone', 'Bảng Giá Lò', [
    'Đúc cày: một gánh củi. Đúc nồi: hai gánh. Đúc khiên: ba gánh.',
    'Cho mượn lửa: không lấy gì. *Nhớ trả bằng một câu chuyện.*',
  ], ['@bastian_aegis|Dòng cuối bị búa đập nát. Ta đọc được vì ta thuộc lòng.']),
  lore('05-cinder-caldera', 2, 'thing', 'Cái Cày Cháy', [
    'Một lưỡi cày của làng bên, cong queo vì lửa. Cán cày còn khắc tên người thợ: Đúc.',
    'Ai đó đã đặt lên đây một nắm thóc. Thóc mới.',
  ], ['@bastian_aegis|Năm nào ta cũng nhờ người đặt. Ta chưa dám tự đi.']),
  lore('05-cinder-caldera', 3, 'page', 'Sổ Mượn Lửa', [
    'Bà Sáu, mượn nấu cháo, trả chuyện con mèo đẻ trên nóc bếp. Anh Tư, mượn sưởi lợn, trả chuyện nói dối.',
    'Đội lính hai mươi ba người, mượn sưởi qua đêm. Cột "trả" để trống.',
  ]),
  lore('05-cinder-caldera', 4, 'thing', 'Khuôn Cây Đèn', [
    'Khuôn đất của một cây đèn cán dài. Vách khuôn ghi: "Cô Seraphina đặt. Yêu cầu: đừng tắt."',
    'Bên dưới, nét khác: "Đèn nào cũng phải tắt thì người ta mới ngủ được. Ta đã không nói."',
  ], ['@gustave_blade|Lửa có tên thì lõi mang màu cái tên. Nhớ lấy.']),

  // ---------------------------------------------------------------- Vùng VI · bài ru bốn câu (đúng vần: 2 → 4 → 1 → 3)
  lore('06-nocturne-veil', 1, 'stone', 'Câu Ru: Rèm', [
    'Gió đừng lay nữa bức *rèm*,',
    'Để con nhện nhỏ dệt thêm chỗ *nằm*.',
  ]),
  lore('06-nocturne-veil', 2, 'stone', 'Câu Ru: Ngoan', [
    'Ru em, em ngủ cho *ngoan*,',
    'Than hồng mẹ ủ trong khoang bếp *nhà*.',
  ]),
  lore('06-nocturne-veil', 3, 'stone', 'Câu Ru: Thăm', [
    'Mai kia ai có hỏi *thăm*,',
    'Thì em hãy dậy, tối tăm qua *rồi*.',
  ], ['?corvus_night|Câu này người xóm Trăng bỏ, không hát. Hát tới đây thì trẻ con dậy mất.']),
  lore('06-nocturne-veil', 4, 'stone', 'Câu Ru: Đà', [
    'Ngoài kia sao xuống la *đà*,',
    'Đèn ai chưa tắt, ấy là đèn *em*.',
  ]),

  // ---------------------------------------------------------------- Vùng VII · chuyện của Seraphina
  lore('07-aurora-zenith', 1, 'stone', 'Băng Khắc Tên', [
    'Tên người làng Lò Cũ, khắc thành hàng, không viết tắt ai. Có chỗ trống để sẵn cho một tên.',
    'Chỗ trống ấy được lau mỗi ngày, băng ở đó bóng hơn.',
  ], ['@bastian_aegis|Hàng thứ ba có tên ông gác cổng trước ta. Viết đúng dấu.']),
  lore('07-aurora-zenith', 2, 'page', 'Sổ Đếm', [
    '"Hôm nay thêm ba. Trời thấp đi một đốt tay. Mai thôi."',
    '"Hôm nay thêm bảy. Có một đứa bé. Mai thôi."',
    '"Hôm nay thêm. Mai."',
  ], ['@celine_prism|Cô ấy định thôi. Ngày nào cũng định.']),
  lore('07-aurora-zenith', 3, 'thing', 'Đôi Guốc Cỏ', [
    'Một đôi guốc cỏ trẻ con, đan vụng, quai lệch. Bên trong lót bông.',
    'Giấy kèm: "Nhen đan tặng chị. Chị đi thắp đèn đừng để lạnh chân."',
  ], ['@gustave_blade|Bà Nhen vẫn đan guốc cỏ. Vẫn lệch quai.']),
  lore('07-aurora-zenith', 4, 'thing', 'Hai Cái Bát', [
    'Hai cái bát úp trên mặt băng. Một bát sứt miệng, một bát còn nguyên.',
    'Bát nguyên chưa ai ăn lần nào.',
  ], ['@bastian_aegis|Dưới kia bà Nhen cũng bày thừa một cái. Hai chị em, hai cái bát thừa.']),
  ...ZONE_LORE,
];

export const EXPEDITION_LORE_BY_ID: Readonly<Record<string, LoreEntry>> = Object.fromEntries(
  EXPEDITION_LORE.map((l) => [l.loreId, l]),
);

/** Cờ "đã đọc" của một bia. */
export const loreFlag = (loreId: string): string => `lore:${loreId}`;
