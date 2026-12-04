/**
 * Cảnh truyện của khu hoang, hầm và Quán Quân (chỉ dữ liệu; luật phát cảnh ở `story.ts`).
 *
 * Mạch phụ: đài lửa của mỗi vùng bị vùi tro và đóng *Ấn Lửa*. Người giữ lửa, trước khi quên mình, đã gửi Ấn cho kẻ
 * thân nhất với họ. Kẻ ấy xuống hầm canh tới giờ. Muốn nhen đài phải gặp kẻ ấy.
 * Câu nào chỉ đúng khi Trùm vùng chưa hạ thì gắn `notBoss`, để hồ sơ cũ vào khu sau vẫn hợp chuyện.
 */

import type { StoryCond } from './story-cond';
import type { StoryLine, StoryScene } from './story';
import type { RealmMapId } from './types';

type Extra = Pick<StoryLine, 'fx' | 'when'>;
const L = (speaker: string, text: string, extra?: Extra): StoryLine => ({ speaker, text, ...extra });
const N = (text: string, extra?: Extra): StoryLine => ({ speaker: 'narrator', text, ...extra });
const H = (heroId: string, text: string, extra?: Extra): StoryLine => ({ speaker: heroId, text, ...extra, when: { ...extra?.when, hero: heroId } });
const W = (when: StoryCond, line: StoryLine): StoryLine => ({ ...line, when: { ...line.when, ...when } });

const MIRAN = 'gustave_blade';
const KAREN = 'celine_prism';
const PARK = 'bastian_aegis';

type Part = Pick<StoryScene, 'titleVi' | 'subtitleVi' | 'mood' | 'lines'>;
const wilds = (mapId: RealmMapId, chapter: number, p: Part): StoryScene => ({ sceneId: `zone:${mapId}-wilds`, chapter, trigger: { kind: 'zone', zoneId: `${mapId}-wilds` }, bgMapId: mapId, ...p });
const dungeon = (mapId: RealmMapId, chapter: number, p: Part): StoryScene => ({ sceneId: `zone:${mapId}-dungeon`, chapter, trigger: { kind: 'zone', zoneId: `${mapId}-dungeon` }, bgMapId: mapId, ...p });
const before = (mapId: RealmMapId, chapter: number, p: Part): StoryScene => ({ sceneId: `pre_champion:${mapId}-dungeon_champion`, chapter, trigger: { kind: 'pre_champion', championId: `${mapId}-dungeon_champion` }, bgMapId: mapId, ...p });
const after = (mapId: RealmMapId, chapter: number, p: Part): StoryScene => ({ sceneId: `after_champion:${mapId}-dungeon_champion`, chapter, trigger: { kind: 'after_champion', championId: `${mapId}-dungeon_champion` }, bgMapId: mapId, ...p });

export const ZONE_SCENES: readonly StoryScene[] = [
  // ================================================================ I · MẠ VÀ CON BÙ NHÌN
  wilds('01-dawn-meadow', 1, {
    titleVi: 'Đồng Sau Gặt', subtitleVi: 'Nơi tiếng mõ còn gõ', mood: 'dawn',
    lines: [
      N('Ruộng đã gặt từ lâu. Gốc rạ vẫn đứng hàng, như đợi ai đếm.'),
      L(KAREN, 'Nghe không? Cốc, cốc. Có ai gõ mõ dưới đất.'),
      W({ notBoss: 'sylvan_warden' }, L(MIRAN, 'Tôi vừa thử nhen cái đài. Nó bị vùi tro kín, đóng dấu bông lúa. Lửa không bén.')),
      W({ notBoss: 'sylvan_warden' }, L(PARK, 'Đó là *Ấn Lửa*. Nhà nào cũng có một cái nhỏ để vùi bếp. Dấu nào đóng thì dấu ấy mở.')),
      W({ notBoss: 'sylvan_warden' }, L(MIRAN, 'Vậy phải tìm đúng cái ấn đó.')),
      L(KAREN, 'Đi theo tiếng mõ đi. Người đánh mõ chắc biết chuyện.'),
      H('kestrel_dune', 'Nhịp này tôi nhảy được, bạn hiền. Buồn, nhưng đều.'),
    ],
  }),
  dungeon('01-dawn-meadow', 1, {
    titleVi: 'Kho Thóc Dưới Rễ', subtitleVi: 'Dưới gốc rạ', mood: 'void',
    lines: [
      N('Mùi thóc khô và mùi chuột. Cối nước đứng im. Cửa kho bằng gỗ lim, khoá bằng máy chứ không bằng chìa.'),
      L(PARK, 'Kho này đủ nuôi cả vùng. Vậy mà cửa phòng thóc giống còn nguyên dấu sáp.'),
      L(MIRAN, 'Họ đói mà không mở.', { fx: 'hush' }),
      L(KAREN, 'Tiếng mõ ở phòng cuối. Nó đang gõ *nhanh hơn*.'),
      H('jung_afterglow', 'Chỗ này giống kho bà ngoại chị ghê. Có điều kho bà không có con gì gõ mõ.'),
    ],
  }),
  before('01-dawn-meadow', 1, {
    titleVi: 'Quạ Hả?', subtitleVi: 'Straw Sentinel', mood: 'void',
    lines: [
      N('Giữa kho có một con bù nhìn. Đầu đội khăn, ngực phồng lên vì ôm cái gì trong ấy.'),
      L('champ_straw_sentinel', 'Cốc. *Quạ hả?*'),
      L(MIRAN, 'Không phải quạ. Chúng tôi tới xin cái ấn.'),
      L('champ_straw_sentinel', 'Cốc. Cốc. Quạ nào cũng nói không phải quạ.'),
      L(KAREN, 'Nó thắt nơ vải đỏ kìa. Nơ của chị Mạ.'),
      L('champ_straw_sentinel', 'Chị đi nấu cơm. Chị dặn: *canh tới mùa sau*. Mùa sau chưa tới. Cốc! Cốc! Cốc!', { fx: 'shake' }),
      L(PARK, 'Nghe mõ mà làm theo! Thợ gặt sống nhờ cái mõ đó!'),
    ],
  }),
  after('01-dawn-meadow', 1, {
    titleVi: 'Ấn Bông Lúa', mood: 'dawn',
    lines: [
      N('Rơm bung ra. Trong ngực nó có một cái ấn đất nung, bọc trong vạt áo, buộc nơ.'),
      L('champ_straw_sentinel', 'Cốc…'),
      L(MIRAN, 'Mùa sau tới rồi. Anh canh xong rồi.'),
      N('Con bù nhìn nghĩ một lúc. Nó đánh ba hồi dài, thật chậm.', { fx: 'hush' }),
      L(PARK, 'Ba hồi dài. Xong việc, về ăn cơm.'),
      N('Nó ngả đầu xuống như người ngủ gật bên mâm. Trong rơm lấp ló một chiếc guốc nhỏ.', { fx: 'warm' }),
      W({ boss: 'sylvan_warden' }, L(KAREN, 'Đem chiếc guốc về cho chị Mạ. Chị ấy tưởng cháy cả đôi.')),
      N('Đoàn đã có *Ấn Lửa* của đồng cỏ. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),

  // ================================================================ II · BẠCH VÀ TRƯỞNG TRẠM
  wilds('02-everfrost-peaks', 2, {
    titleVi: 'Sông Băng Nứt', subtitleVi: 'Băng kêu "tách" là chào', mood: 'day',
    lines: [
      N('Con sông đông cứng giữa lúc đang chảy. Sóng vẫn còn hình sóng.'),
      L(KAREN, 'Dưới băng có đèn. Một hàng đèn, thẳng tắp, như cửa sổ nhà ai.'),
      W({ notBoss: 'boreal_chevalier' }, L(MIRAN, 'Đài lửa trên đèo cũng bị đóng ấn. Dấu hình móng ngựa.')),
      W({ notBoss: 'boreal_chevalier' }, L(PARK, 'Lính đưa thư có lệ: mượn đồ thì gửi vật làm tin. Kỵ sĩ kia gửi cái ấn ở trạm cũng nên.')),
      L(MIRAN, 'Dưới băng là trạm thư. Tìm đường xuống.'),
      H('lyra_frostbow', 'Bước theo chân tôi. Chỗ tuyết xanh thì chắc, chỗ tuyết trắng thì nói dối.'),
      H('seraph_glacier', 'Băng này già hơn ta. Chào bà.'),
    ],
  }),
  dungeon('02-everfrost-peaks', 2, {
    titleVi: 'Trạm Thư Đông', subtitleVi: 'Chưa ký thì chưa đóng cửa', mood: 'void',
    lines: [
      N('Trạm thư chìm trong băng mà đèn vẫn thắp. Hàng nghìn bức thư xếp ngay ngắn, không bức nào lệch mép.'),
      L(PARK, 'Một trăm người cũng chưa chắc xếp được thế này.'),
      L(KAREN, 'Một người thôi. Dấu ủng chỉ có một cỡ.'),
      L(MIRAN, 'Anh ta chưa nghỉ ngày nào.', { fx: 'hush' }),
      H('lumina_chrono', 'Đồng hồ ở đây đứng lúc canh ba. Canh ba là giờ anh Bạch rời trạm.'),
    ],
  }),
  before('02-everfrost-peaks', 2, {
    titleVi: 'Chờ Ký', subtitleVi: 'Frost Postmaster', mood: 'void',
    lines: [
      L('champ_frost_postmaster', 'Lấy số. Xếp hàng. Số của các vị là chín.'),
      L(MIRAN, 'Chúng tôi xin lại cái ấn.'),
      L('champ_frost_postmaster', 'Vật làm tin. Trả khi người mượn ký nhận đã giao lửa tới xóm chín. Người mượn chưa ký.'),
      W({ notBoss: 'boreal_chevalier' }, L(PARK, 'Anh ấy không ký được nữa rồi. Anh ấy quên cả tên mình.')),
      W({ boss: 'boreal_chevalier' }, L(PARK, 'Anh ấy tới muộn. Anh ấy không dám về đây ký.')),
      L('champ_frost_postmaster', 'Vậy thì chưa giao. Chưa giao thì trạm *chưa được đóng cửa*. Ta chưa được ngủ.'),
      L(KAREN, 'Tám xóm kia ông chia đều ghê. Từng hòn than.'),
      L('champ_frost_postmaster', 'Đều là lẽ sống! Kẻ no kẻ đói thì KHÔNG PHẢI MỘT ĐOÀN!', { fx: 'shake' }),
    ],
  }),
  after('02-everfrost-peaks', 2, {
    titleVi: 'Chữ Ký Thứ Chín', mood: 'dawn',
    lines: [
      N('Cuốn sổ rơi xuống, mở đúng trang cuối. Dòng thứ chín vẫn trống.'),
      L(MIRAN, 'Tôi ký thay được không?'),
      L('champ_frost_postmaster', 'Ký thay thì phải giao thay.'),
      L(MIRAN, 'Tôi sẽ mang lửa tới xóm cuối.'),
      N('Anh hà hơi cho tan mực, viết: "Nhận giao tiếp. Đã muộn, nhưng sẽ tới."', { fx: 'hush' }),
      L('champ_frost_postmaster', 'Hợp lệ. …*Cảm ơn quý khách.*'),
      N('Ông gấp sổ, treo áo, vặn nhỏ đèn. Lần đầu tiên trạm thư đóng cửa.', { fx: 'warm' }),
      N('Đoàn đã có *Ấn Lửa* của đèo tuyết. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),

  // ================================================================ III · KHÊ VÀ NGƯỜI NẤU CƠM
  wilds('03-sunken-dunes', 3, {
    titleVi: 'Chợ Cát', subtitleVi: 'Bóng mãi không dài', mood: 'day',
    lines: [
      N('Chợ đông mà không ồn. Người bán rao một câu, rồi nhăn mặt như vừa nhớ ra mình đã rao.'),
      L(KAREN, 'Ai cũng biết mình bị lặp. Mà không ai dám nghỉ chợ.'),
      W({ notBoss: 'chronos_khepri' }, L(MIRAN, 'Đài lửa sa mạc có dấu ấn hình cái nồi.')),
      W({ notBoss: 'chronos_khepri' }, L(PARK, 'Nồi thì ở bếp. Bếp to nhất vùng ở trong cung.')),
      L(KAREN, 'Mùi cơm khê từ dưới cát bay lên. Đi theo mũi.'),
      H('kestrel_dune', 'Chợ mà không có trống thì tan làm sao được. Để tôi gõ tạm cái thùng này.'),
      H('lumina_chrono', 'Tôi vừa mua một quả dưa. Tôi sắp mua một quả dưa. Hai quả ấy là một.'),
    ],
  }),
  dungeon('03-sunken-dunes', 3, {
    titleVi: 'Bếp Vua', subtitleVi: 'Một miệng ăn, nghìn cái bát', mood: 'void',
    lines: [
      N('Bếp rộng như sân đình. Bát xếp cao tới trần. Chỉ một bếp đỏ lửa.'),
      L(MIRAN, 'Vua mà ăn có một mâm.'),
      L(PARK, 'Bếp nấu cho cả chợ. Nấu xong chưa kịp dọn thì trời lật.', { fx: 'hush' }),
      L(KAREN, 'Nên bát nào cũng sạch. Chưa ai được ăn.'),
      H('ignis_valkyrie', 'Nấu bốn nghìn bữa không ai ăn! Ai mà chịu nổi! Tôi ăn hết cho mà xem!'),
    ],
  }),
  before('03-sunken-dunes', 3, {
    titleVi: 'Cơm Sắp Chín', subtitleVi: 'Sunpot Cook', mood: 'void',
    lines: [
      L('champ_sunpot_cook', 'Tránh cái vung. Hơi bỏng đấy các cháu.'),
      L(MIRAN, 'Bác ơi, cái ấn nằm dưới nồi của bác.'),
      L('champ_sunpot_cook', 'Bác biết. Nhấc nồi ra thì cơm nguội. Cơm nguội thì thằng út về nó buồn.'),
      W({ notBoss: 'chronos_khepri' }, L(KAREN, 'Nó không về được, bác ạ. Đêm cứ lật lại mãi.')),
      W({ boss: 'chronos_khepri' }, L(KAREN, 'Đồng hồ đổ rồi bác. Đêm không lật nữa đâu.')),
      L('champ_sunpot_cook', 'Em bác lật. Bác thì vo gạo. Chị em bác có bao giờ nói với nhau câu nào khó đâu.'),
      L('champ_sunpot_cook', 'Đừng động vào nồi. CƠM CHƯA CHÍN!', { fx: 'shake' }),
      L(PARK, 'Nhìn bọt! Bọt mấy cái là mấy muôi!'),
    ],
  }),
  after('03-sunken-dunes', 3, {
    titleVi: 'Ấn Đáy Nồi', mood: 'dawn',
    lines: [
      N('Bà ngồi phịch xuống bậc bếp. Lần đầu tiên, bà tự tay bắc nồi ra.'),
      L('champ_sunpot_cook', 'Chín từ lâu rồi. Bác biết. Bác giả vờ chưa chín.'),
      L(MIRAN, 'Cháu cũng từng giả vờ. Sáng hôm ấy cháu gọi mẹ ba lần mới chịu hiểu.', { fx: 'hush' }),
      L('champ_sunpot_cook', 'Ừ. Thế thì ăn đi. Ăn rồi hẵng đi.'),
      N('Bà xới cho mỗi người một bát. Miếng cháy dưới đáy, bà cạy ra nguyên vẹn, để riêng.', { fx: 'warm' }),
      N('Đoàn đã có *Ấn Lửa* của sa mạc. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),

  // ================================================================ IV · VỊNH VÀ THUYỀN TRƯỞNG
  wilds('04-abyssal-sanctum', 4, {
    titleVi: 'Nghĩa Địa Tàu', subtitleVi: 'Mỗi con tàu một vườn rong', mood: 'night',
    lines: [
      N('Tàu nằm nghiêng như trâu ngủ. Quanh mỗi con tàu có người trồng một vòng rong.'),
      W({ notBoss: 'leviathan_sovereign' }, L(MIRAN, 'Đài lửa dưới này cũng bị đóng ấn. Dấu hình mỏ neo.')),
      W({ notBoss: 'leviathan_sovereign' }, L(KAREN, 'Mỏ neo à. Ở đây có khoảng… một nghìn cái mỏ neo.')),
      L(PARK, 'Nghe tiếng xích kìa. Chỉ một cái neo còn đang kéo.'),
      L(MIRAN, 'Đi theo tiếng xích.'),
      H('nereus_tide', 'Thưa các vị, có ai đang hát nhịp kéo buồm. Hát một mình, sai phách, mà không dừng.'),
      H('marina_abyss', 'Con tàu to… chưa chịu chết…'),
    ],
  }),
  dungeon('04-abyssal-sanctum', 4, {
    titleVi: 'Hầm Tàu Cả', subtitleVi: 'Một trăm lẻ bốn người ngủ', mood: 'void',
    lines: [
      N('Trong khoang, người nằm thẳng hàng. Mỗi người đắp một mảnh buồm tới cổ. Ngực họ còn phập phồng.'),
      L(KAREN, 'Họ ngủ. Giống người làng mình.', { fx: 'hush' }),
      L(PARK, 'Có ai đó đã đắp cho từng người. Đắp cả hai chân.'),
      L(MIRAN, 'Người đắp chăn còn ở trên tàu. Nghe xích mà xem.'),
      H('corvus_night', 'Không ai ở đây cần tới tôi. Lạ thật. Nhẹ cả người.'),
    ],
  }),
  before('04-abyssal-sanctum', 4, {
    titleVi: 'Hai Đầu Xích', subtitleVi: 'Anchor Captain', mood: 'void',
    lines: [
      N('Người ấy quấn xích quanh tay, đầu kia là cái neo to bằng gian nhà. Ông đang ghì cả con tàu.'),
      L('champ_anchor_captain', 'Đứng lại. Ta bận. Buông một nhịp là tàu trôi.'),
      L(MIRAN, 'Ông giữ giùm bà Vịnh cái ấn, phải không?'),
      L('champ_anchor_captain', 'Bà ấy bảo: sóng yên thì trả. Sóng yên chưa?'),
      L(PARK, 'Yên lâu rồi, thưa thuyền trưởng.'),
      L('champ_anchor_captain', 'Ta thì nghe nó gầm *suốt*. Trong này này.'),
      L('champ_anchor_captain', 'Một trăm lẻ ba đứa con ta, với một đứa con bà ấy. KHÔNG ĐỨA NÀO ĐƯỢC TRÔI!', { fx: 'shake' }),
    ],
  }),
  after('04-abyssal-sanctum', 4, {
    titleVi: 'Sóng Yên', mood: 'dawn',
    lines: [
      N('Sợi xích chùng xuống. Con tàu không trôi. Nó nằm yên, như chưa từng cần ai ghì.'),
      L('champ_anchor_captain', '…Yên thật.'),
      L(MIRAN, 'Một đứa con bà ấy. Cậu câu mực ạ?'),
      L('champ_anchor_captain', 'Vớt được lúc thuyền nó gãy mũi. Nó run mà cứ chỉ: "Đèn kìa, đèn mẹ cháu." Rồi nó ngủ. Chân dài quá, đắp mãi không kín.', { fx: 'hush' }),
      L(KAREN, 'Nó còn thở. Bà Vịnh phải biết.'),
      N('Thuyền trưởng gỡ cái ấn khỏi dây neo. Tay ông in hằn vết xích, không duỗi thẳng được.', { fx: 'warm' }),
      N('Đoàn đã có *Ấn Lửa* của biển. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),

  // ================================================================ V · ĐÚC, PARK VÀ BỘ GIÁP
  wilds('05-cinder-caldera', 5, {
    titleVi: 'Đồng Tro', subtitleVi: 'Làng Vãi ngày trước', mood: 'dusk',
    lines: [
      N('Tro phủ tới mắt cá. Giữa đồng tro có một cái cổng gỗ, đứng một mình.'),
      L(PARK, '…Ta đợi ở ngoài này.', { fx: 'hush' }),
      W({ notBoss: 'vulcan_titan' }, L(KAREN, 'Bác Park. Dấu ấn trên đài có hình cái khiên. Kho Giáp ở bên kia đồng.')),
      L(MIRAN, 'Bác muốn đi đường vòng không?'),
      L(PARK, 'Không. Ta đi vòng ba mươi năm rồi.'),
      N('Ông cởi mũ, kẹp dưới nách, bước qua cổng.'),
      H('aurelia_eclipse', 'Ta đi sau lưng ông ấy. Không cần nói gì.'),
      H('ignis_valkyrie', 'Ai cũng có một cái cổng như vậy! Bước qua rồi thì nó chỉ còn là gỗ thôi!'),
    ],
  }),
  dungeon('05-cinder-caldera', 5, {
    titleVi: 'Kho Giáp', subtitleVi: 'Hai mươi ba cái móc', mood: 'void',
    lines: [
      N('Kho đào trong đá. Giáp trả về treo đầy vách, bộ nào cũng có tên người mặc.'),
      L(PARK, 'Thằng Lụt. Thằng Sậy. Anh Cả Hến. Chữ ta khắc đấy, hồi ấy ta khắc tên thuê lấy rượu.'),
      L(KAREN, 'Sao móc cao nhất còn sáng thế ạ?'),
      L(PARK, 'Móc của đội trưởng.', { fx: 'hush' }),
      N('Phía trong có tiếng giáp đi. Nặng, đều, không có tiếng thở.'),
    ],
  }),
  before('05-cinder-caldera', 5, {
    titleVi: 'Ai Cầm Hòn Than', subtitleVi: 'Hollow Captain', mood: 'void',
    lines: [
      N('Bộ giáp quay lại. Trong mũ trụ không có mặt ai. Tay nó nâng một hòn than đỏ.'),
      L('champ_hollow_captain', 'Lính gác cổng. Báo cáo.'),
      L(PARK, 'Cổng không có gì lạ, thưa đội trưởng. Hôm ấy tôi cũng báo thế. *Tôi nói dối.*', { fx: 'hush' }),
      L('champ_hollow_captain', 'Lệnh trên đưa xuống ta. Ta đưa xuống các anh. Các anh đưa ra lửa. Hòn than này ai cầm?'),
      L(MIRAN, 'Không ai cầm nên nó cháy mãi.'),
      L('champ_hollow_captain', 'CHUYỀN ĐI! ĐỪNG CẦM LÂU! CHUYỀN ĐI!', { fx: 'shake' }),
    ],
  }),
  after('05-cinder-caldera', 5, {
    titleVi: 'Để Ta Cầm', mood: 'dawn',
    lines: [
      N('Giáp rã ra từng mảnh. Hòn than lăn tới mũi giày Park.'),
      L(KAREN, 'Đừng! Bỏng đấy bác!'),
      N('Park cúi xuống, nhặt nó bằng tay không.', { fx: 'hush' }),
      L(PARK, 'Ta đứng cổng. Ta thấy. Ta không cản. Của ta thì ta cầm.'),
      N('Hòn than xèo một tiếng. Rồi nguội. Hoá ra nó chỉ đợi có người chịu cầm cho hết.', { fx: 'warm' }),
      L(MIRAN, 'Dưới mũ trụ có cái ấn, với một tờ lệnh.'),
      L(PARK, 'Tờ lệnh để ta giữ. Ta phải nghĩ xem nên làm gì với nó.'),
      N('Đoàn đã có *Ấn Lửa* của núi. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),

  // ================================================================ VI · TƠ VÀ CON GẤU VẢI
  wilds('06-nocturne-veil', 6, {
    titleVi: 'Dốc Đom Đóm', subtitleVi: 'Mỗi con là một người còn thức', mood: 'night',
    lines: [
      N('Đom đóm bay thưa. Con nào cũng bay một mình.'),
      L(KAREN, 'Trẻ con ở đây bảo mỗi con là một người lớn đang thức. Đếm nhé. Một, hai, ba… chúng mình.'),
      W({ notBoss: 'nocturne_weaver' }, L(MIRAN, 'Đài lửa đêm đóng ấn hình con gấu.')),
      W({ notBoss: 'nocturne_weaver' }, L(PARK, 'Gấu à? Ấn đài lửa mà khắc con gấu?')),
      L(MIRAN, 'Đồ của người trông trẻ.'),
      H('corvus_night', 'Dưới gốc cây già có nhà ngủ. Tôi từng nằm ở hàng thứ hai. Tôi nói mơ.'),
      H('jung_afterglow', 'Chị hết ngáp được luôn. Ngáp là ngủ. Nhịn ngáp đau hàm ghê.'),
    ],
  }),
  dungeon('06-nocturne-veil', 6, {
    titleVi: 'Nhà Ngủ Dưới Gốc', subtitleVi: 'Hai mươi chín cái giường', mood: 'void',
    lines: [
      N('Giường nhỏ xếp vòng tròn. Trên mỗi giường lơ lửng một giấc mơ, mờ như hơi nước.'),
      L(KAREN, 'Đứa này mơ đi chợ. Đứa này mơ mẹ chải tóc. Đứa này mơ… đang ngủ.'),
      L(PARK, 'Đi khẽ. Đụng vào giấc mơ là lọt vào trong đấy.'),
      L(MIRAN, 'Mình lọt vào rồi.', { fx: 'hush' }),
      N('Cửa sau lưng họ biến thành một cái cửa khác.'),
      H('lumina_chrono', 'Tôi quen chỗ này. Ở đây hôm qua với ngày mai đắp chung một cái chăn.'),
    ],
  }),
  before('06-nocturne-veil', 6, {
    titleVi: 'Gấu Hứa Rồi', subtitleVi: 'Patchwork Guardian', mood: 'void',
    lines: [
      N('Một con gấu vải to bằng ngôi nhà. Bụng nó khâu kín bằng chỉ tím, đường chỉ gấp hai lần.'),
      L('champ_patchwork_guardian', 'Gấu hứa với cô. Gấu không cho ai. *Kể cả cô.*'),
      L(KAREN, 'Gấu ngoan. Nhưng tụi nhỏ ngủ lâu quá rồi, gấu ơi.'),
      L('champ_patchwork_guardian', 'Ngủ thì không rét. Gấu ôm thì không sợ. Rách thì vá. Gấu biết vá mà.'),
      L(MIRAN, 'Gấu vá cho cả xóm. Ai vá cho gấu?'),
      L('champ_patchwork_guardian', '… Gấu hứa RỒI!', { fx: 'shake' }),
    ],
  }),
  after('06-nocturne-veil', 6, {
    titleVi: 'Vừa Tay Ôm', mood: 'night',
    lines: [
      N('Chỉ tím đứt. Con gấu xẹp xuống, nhỏ dần, cho tới khi vừa một vòng tay trẻ con.'),
      L('champ_patchwork_guardian', 'Gấu thất hứa rồi.'),
      L(PARK, 'Không. Gấu giữ tới hết sức. Thế là giữ lời.'),
      N('Karen ngồi xuống, lấy kim chỉ trong hộp màu, khâu lại bụng gấu. Cô chọn chỉ vàng.', { fx: 'warm' }),
      L(KAREN, 'Xong. Từ nay trong bụng chỉ có bông thôi. Nhẹ không?'),
      L('champ_patchwork_guardian', 'Nhẹ. *Gấu buồn ngủ.*'),
      N('Đoàn đã có *Ấn Lửa* của đêm. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),

  // ================================================================ VII · SERAPHINA VÀ CÂY ĐÈN
  wilds('07-aurora-zenith', 7, {
    titleVi: 'Dốc Tiếng Vọng', subtitleVi: 'Đá nhớ lời người', mood: 'aurora',
    lines: [
      N('Vách băng hai bên lặp lại những câu rất thường: mời nước, hỏi thăm, gọi cửa.'),
      L(KAREN, 'Toàn chuyện hàng xóm. Không ai nói câu gì to tát cả.'),
      W({ notBoss: 'astral_painter_seraphina' }, L(MIRAN, 'Đài thứ bảy không có dấu ấn nào. Nó được *khoá bằng một ngọn đèn*.')),
      W({ notBoss: 'astral_painter_seraphina' }, L(PARK, 'Cây đèn thầy Đúc rèn. "Đừng tắt."')),
      L(MIRAN, 'Trên tháp có ánh sáng đang đi tuần. Không có người cầm.'),
      H('seraph_glacier', 'Họ hỏi thăm ta có khoẻ không. Ta chưa từng hỏi lại họ.'),
      H('aurelia_eclipse', 'Đi tiếp. Dừng lâu là ta sẽ đứng đây trả lời từng người.'),
    ],
  }),
  dungeon('07-aurora-zenith', 7, {
    titleVi: 'Tháp Chuông Băng', subtitleVi: 'Chuông không đánh', mood: 'aurora',
    lines: [
      N('Quả chuông to bằng gian nhà, dùi bọc vải. Bậc thang nào cũng có một đĩa dầu đang cháy.'),
      L(PARK, 'Nghìn đĩa dầu. Ai rót?'),
      L(KAREN, 'Nó rót. Nhìn kìa.'),
      N('Một cây đèn lững thững đi lên, dừng ở từng bậc, cúi xuống châm, rồi đi tiếp.', { fx: 'hush' }),
      L(MIRAN, 'Nó làm đúng như cô ấy làm. Nhà nào ngủ rồi thì thắp khẽ.'),
      H('nereus_tide', 'Thưa các vị, bước chân nó là một bài hát ru không lời.'),
    ],
  }),
  before('07-aurora-zenith', 7, {
    titleVi: 'Đừng Tắt', subtitleVi: 'Undying Lantern', mood: 'aurora',
    lines: [
      L('champ_undying_lantern', '*Đừng tắt.*'),
      L(MIRAN, 'Nó chỉ biết mỗi câu ấy.'),
      L('champ_undying_lantern', '*Đừng tắt. Đừng tắt.*'),
      L(KAREN, 'Không ai dạy nó câu nào khác. Dạy nó đi, Miran.'),
      L(MIRAN, 'Đèn ơi. Nghỉ đi. Chúng tôi thức cho.'),
      L('champ_undying_lantern', '*ĐỪNG TẮT!*', { fx: 'shake' }),
      L(PARK, 'Bảy tim đèn. Cho nó thấy bảy việc khác nhau. Để nó biết người ta thức mà làm gì!'),
    ],
  }),
  after('07-aurora-zenith', 7, {
    titleVi: 'Tắt Một Nhịp', mood: 'night',
    lines: [
      N('Sáu tim đèn lụi dần. Tim thứ bảy còn một đốm.'),
      L('champ_undying_lantern', '*Đừng…*'),
      L(MIRAN, 'Đèn biển cũng có nhịp tắt. Tắt rồi sáng lại, người ta mới biết là đèn.'),
      N('Đốm lửa chớp một cái, rồi tắt. Tháp tối om.', { fx: 'hush' }),
      N('Và lần đầu tiên, qua khe cửa, họ nhìn thấy *sao*. Nhỏ, xa, đúng chỗ của sao.', { fx: 'warm' }),
      L(KAREN, 'Đẹp quá. Cô ấy chưa từng được thấy cái này.'),
      N('Trong đế đèn có *Ấn Lửa* cuối cùng. Bàn thờ Trùm vùng này đã mở được.'),
    ],
  }),
];
