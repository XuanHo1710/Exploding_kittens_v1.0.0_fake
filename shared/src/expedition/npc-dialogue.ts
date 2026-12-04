/**
 * Lời thoại thường ngày của dân cư (chỉ dữ liệu). Lời giao / trả nhiệm vụ nằm ở `quest-data.ts`.
 * Dòng thoại viết tắt: xem `parseLines` trong `story-cond.ts`. `greet` lấy câu đầu tiên khớp điều kiện.
 */

import { ZONE_NPC_SCRIPTS } from './npc-dialogue-zones';
import type { StoryCond } from './story-cond';

export interface NpcReply {
  id: string;
  textVi: string;
  lines: readonly string[];
}

export interface NpcTopic {
  id: string;
  textVi: string;
  when?: StoryCond;
  lines: readonly string[];
  /** nhánh chọn lời sau khi nghe */
  replies?: readonly NpcReply[];
}

export interface NpcScript {
  greet: readonly { when?: StoryCond; lines: readonly string[] }[];
  topics: readonly NpcTopic[];
  bye: string;
}

const NIGHT: StoryCond = { phase: ['night'] };

export const NPC_SCRIPTS: Readonly<Record<string, NpcScript>> = {
  // ================================================================ VÙNG I
  npc_nhen: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Vào rửa tay rồi ngồi xuống. Nhà đông người, bát không thừa cái nào nữa.'] },
      { when: { boss: 'astral_painter_seraphina' }, lines: ['Trời hôm nay cao ghê. Bà nhóm bếp mà cứ ngửa cổ lên nhìn.', 'Con gặp chị ấy rồi phải không? Đừng kể vội. Để chị ấy tự về mà kể.'] },
      { when: { boss: 'nocturne_weaver' }, lines: ['Nhìn mắt con là bà biết. Con nghe được chuyện chị bà rồi.'] },
      { when: { boss: 'sylvan_warden' }, lines: ['Cái Mạ nhận ra bà đấy con ạ. Nó hỏi năm nay cơm nhão hay khô.'] },
      { when: NIGHT, lines: ['Khuya rồi. Bà canh bếp, già ít ngủ. Con ngồi sưởi đi, đứng thế gió lùa.'] },
      { lines: ['Ăn gì chưa? Chưa thì ngồi xuống. Nói chuyện bụng đói là nói dại.'] },
    ],
    topics: [
      {
        id: 'nhen_mother', textVi: 'Hỏi về mẹ', when: { notBoss: 'vulcan_titan' },
        lines: ['Mẹ con à. Nó hay ngân nga lúc khuấy cháo. Mỗi bốn nốt mà ngân cả đời không chán.', 'Tên nó… Ơ. Bà bế nó từ hồi lọt lòng mà tên nó bà cũng quên. Cả làng quên. *Lạ không con.*'],
        replies: [
          { id: 'nhen_m1', textVi: 'Con cũng quên rồi.', lines: ['Con quên thì bà còn hiểu. Đằng này đến bà.', 'Thôi. Cái gì mất mà còn ấm thì chưa mất hẳn.'] },
          { id: 'nhen_m2', textVi: 'Bà ngân thử bốn nốt ấy đi.', lines: ['Bà mà ngân thì gà nó bỏ chuồng.', 'Nhưng bà nhớ nốt cuối nó hay để hở, như cửa khép hờ chờ người.'] },
        ],
      },
      {
        id: 'nhen_truth', textVi: '"Bà biết lửa này cháy bằng gì, đúng không?"', when: { boss: 'vulcan_titan' },
        lines: ['Bà biết. Bà ngồi cạnh nó đêm ấy.', 'Hết củi, nó bảo: "U Nhen ơi, con có cái này cháy lâu lắm." Rồi nó ngồi kể cho lửa nghe. Kể tới đâu quên tới đó.', 'Nó để dành chuyện con tới cuối cùng. Kể chậm lắm. Kể tới lúc trời hửng.'],
        replies: [
          { id: 'nhen_t1', textVi: 'Sao bà không nói với con?', lines: ['Nói thì con có dám đốt nó mà đi không?', 'Con cứ giận bà. Giận ăn cũng ngon.'] },
          { id: 'nhen_t2', textVi: '(Ngồi xuống cạnh bà)', lines: ['~Bà đẩy cái bát sang. Hai bà cháu ngồi nhìn lửa, không ai nói gì.'] },
        ],
      },
      {
        id: 'nhen_bowl', textVi: 'Sao mâm nào bà cũng thừa một cái bát?',
        lines: ['Bà có người chị. Hồi bé đi thắp đèn cho làng, tối nào cũng về trễ. Mẹ bà dặn: cứ bày sẵn bát, nó về là có mà ăn.', 'Chị bà đi từ đêm Triều Sao đầu tiên. Mẹ bà mất rồi. Không ai bảo bà thôi bày, nên bà cứ bày.'],
      },
      {
        id: 'nhen_tide', textVi: 'Triều Sao là gì hả bà?',
        lines: ['Trời cũng như cái vung. Nhẹ thì nó nằm trên, nặng thì nó sụp xuống nồi.', 'Ngày xưa bảy đài lửa cùng cháy, hơi nóng đội cái vung lên. Giờ bếp nguội. Vung sụp.'],
      },
      {
        id: 'nhen_scold', textVi: 'Bé Than nhặt gì suốt thế bà?',
        lines: ['Nhặt than nguội đem sưởi cho mẹ nó. Mẹ nó nằm trong kia.', 'Bà không nỡ bảo than nguội thì không ấm.'],
      },
      {
        // đợt 013: mẹo sinh tồn cho người mới, nói bằng giọng của bà
        id: 'nhen_keepwarm', textVi: 'Bà dạy con giữ ấm, giữ no với.',
        lines: [
          'Dễ thôi. Thấy lửa trại thì ghé. Ngồi một lát là ấm lại, bà để sẵn bát cháo cho.',
          'Đói, lạnh thì chỉ yếu đi chút, không ai gục vì thế. Thấy chữ "Sắp đói", "Sắp lạnh" là lúc nên ghé lửa.',
          'Hai quả mọng với một lá thuốc là thành bát cháo. Ăn trước trận khó cho chắc tay.',
          'Lên núi tuyết thì mang theo Túi sưởi. Ba nắm sợi cỏ, hai thanh củi là bện được.',
        ],
      },
    ],
    bye: 'Đi nhé. Nhớ ăn. Lửa no thì người mới no.',
  },
  npc_lung: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Trời cao hẳn. Bắn tên lên không sợ trúng sao nữa.'] },
      { when: { boss: 'sylvan_warden' }, lines: ['Nghe bảo cái cây thành cô Mạ. May. Hồi trước tôi định đốn nó.'] },
      { when: NIGHT, lines: ['Suỵt. Nghe. Thỏ.'] },
      { lines: ['Lũng. Thợ săn. Giỏi nhất đồng này. Cũng là người duy nhất.'] },
    ],
    topics: [
      {
        id: 'lung_hare', textVi: 'Thỏ ở đây dữ vậy sao?',
        lines: ['Đất lạnh. Không có gì ăn. Thỏ thành ra biết đá.', 'Tuần trước nó đá gãy cung tôi. Cung. Không phải tay. Đừng nghe Đóm kể.'],
        replies: [
          { id: 'lung_h1', textVi: 'Đóm kể anh bị đá gãy răng.', lines: ['…', 'Răng sữa.'] },
          { id: 'lung_h2', textVi: 'Tôi tin anh.', lines: ['Tốt. Người tin tôi thường sống lâu.'] },
        ],
      },
      {
        id: 'lung_red', textVi: 'Sao có con đeo vải đỏ?',
        lines: ['Lệ cũ. Con nào có vải thì chừa. Ông tôi dặn.', 'Ai buộc thì ông không dặn.'],
      },
      {
        id: 'lung_mark', textVi: 'Anh không rời làng à?',
        lines: ['Vợ tôi ngủ trong kia. Giữa đồng này với giường nó, đúng một tầm tên.', 'Xa hơn là tôi không bắn tới.'],
      },
      {
        // đợt 013: giới thiệu bẫy trên đường
        id: 'lung_trail', textVi: 'Đường ngoài kia có gì phải tránh?',
        lines: [
          'Bụi gai. Đi qua thì chậm, mất sức. Mệt thì đi vòng.',
          'Lên cao có đá rơi. Thấy bóng tròn dưới đất thì đứng lại. Đá rơi xong hẵng chạy.',
          'Không cái nào giết được ai. Chỉ tốn sức. Và tốn mặt mũi.',
        ],
      },
    ],
    bye: 'Đi sát mép cỏ. Đừng giẫm giữa luống.',
  },
  npc_than: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Mẹ cháu mắng cháu đen như cục than! Mắng thật to luôn!'] },
      { when: { questDone: 's1_coal' }, lines: ['Cháu không nhặt than nữa. Cháu nằm ấp mẹ. Như thế ấm hơn than thật.'] },
      { when: NIGHT, lines: ['Cháu chưa ngủ đâu! Ngủ là… Ngủ là không dậy được như mẹ. Cháu không buồn ngủ tí nào.'] },
      { lines: ['Chú ơi chú đi đâu đấy? Sao chú có lửa? Lửa của chú có biết đói không? Nó tên gì?'] },
    ],
    topics: [
      {
        id: 'than_fire', textVi: '"Lửa này chưa có tên."',
        lines: ['Cái gì cũng phải có tên chứ! Không có tên thì gọi ăn cơm kiểu gì?', 'Để cháu nghĩ. Nó xanh xanh ở giữa kìa. *Xanh lam*. Chú đặt thế đi.'],
        replies: [
          { id: 'than_f1', textVi: 'Để chú nghĩ đã.', lines: ['Nghĩ nhanh lên nha. Nó đợi đấy.'] },
          { id: 'than_f2', textVi: 'Tên hay lắm.', lines: ['Đương nhiên! Cháu đặt tên cho cả đàn gà mà. Con nào cũng thưa.'] },
        ],
      },
      {
        id: 'than_sleep', textVi: 'Cháu sợ ngủ à?',
        lines: ['Không sợ! Chỉ là… nếu cháu ngủ mà mẹ dậy thì ai nói cho mẹ biết mẹ ngủ lâu thế nào?'],
        replies: [
          { id: 'than_s1', textVi: 'Chú thức canh cho. Cháu ngủ đi.', lines: ['Thật không? Canh tới sáng nhé?', '~Con bé ngủ trước khi nghe câu trả lời. Tay vẫn nắm chặt hòn than.'] },
          { id: 'than_s2', textVi: 'Kể chú nghe chuyện đàn gà.', lines: ['Con Bột này. Con Mun này. Con Ông Nội, tại nó hay gáy lúc trưa…', '~Kể tới con thứ chín thì mắt nó díp lại.'] },
        ],
      },
      {
        id: 'than_why', textVi: 'Nhặt than nguội làm gì?',
        lines: ['Cháu bỏ vào chăn mẹ. Hôm qua mười hòn, hôm nay mười hai. Mai mẹ sẽ ấm.', 'Bà Nhen bảo ừ. Mà bà ừ nhỏ lắm.'],
      },
    ],
    bye: 'Chú đi nhanh về nha! Nhớ kể cháu nghe hết, không được bỏ đoạn nào!',
  },
  npc_ma: {
    greet: [
      { when: NIGHT, lines: ['Đêm đồng có tiếng lúa lớn. Anh ngồi im sẽ nghe.'] },
      { when: { boss: 'vulcan_titan' }, lines: ['Nhiều đài sáng lại rồi nhỉ. Đất dưới chân tôi ấm dần, từ phía xa ấm về.'] },
      { lines: ['Tôi đang học lại. Hôm nay nhớ được đường ra giếng. Đi ba lần mới trúng.'] },
    ],
    topics: [
      { id: 'ma_scare', textVi: 'Con bù nhìn đã thôi canh.', when: { champion: '01-dawn-meadow-dungeon_champion' }, lines: ['Nó đánh ba hồi dài à? Ba hồi dài là tôi dạy nó đấy.', 'Chiếc guốc… Tôi nhớ là ném cả đôi vào lửa. Nó không có chân mà cũng biết guốc là để giữ.'] },
      {
        id: 'ma_hold', textVi: 'Lúc làm cây, chị thấy thế nào?',
        lines: ['Như ôm một đứa bé đang sốt. Ôm càng chặt nó càng nóng, mà mình càng rét.', 'Tôi sợ nhất lúc gió đứng. Gió đứng thì không biết nó tắt hay chưa.'],
        replies: [
          { id: 'ma_h1', textVi: 'Giờ chị buông tay được chưa?', lines: ['Được một tay. Tay kia còn quen.', 'Không sao. Cây cũng rụng lá từng chiếc.'] },
          { id: 'ma_h2', textVi: 'Chị giữ được tới lúc chúng tôi đến.', lines: ['Ừ nhỉ. Vậy là không uổng.', '~Chị cười, và một cái lá cuối cùng rơi khỏi tóc.'] },
        ],
      },
      {
        id: 'ma_name', textVi: 'Lấy lại tên có đau không?',
        lines: ['Như tê chân vừa hết tê. Kim châm khắp người rồi mới đi được.', 'Trí nhớ về mẹ thì về chậm hơn. Hôm qua tôi nhớ được bàn tay bà. Chưa thấy mặt.'],
      },
      {
        id: 'ma_home', textVi: 'Chị có định về nhà?', when: { boss: 'nocturne_weaver' },
        lines: ['Đợi đông qua. Tôi nhớ nhà có cây khế trước cửa. Cứ đi tìm cây khế là ra.'],
      },
    ],
    bye: 'Đi thong thả. Mùa nào việc nấy.',
  },
  npc_sera_home: {
    greet: [
      { when: { flag: ['ending', 'release'], phase: ['night'] }, lines: ['Đêm tối thật. Ta quên mất đêm vốn tối thế này. Sao đẹp quá.'] },
      { when: { flag: ['ending', 'share'], phase: ['night'] }, lines: ['Ta vừa thắp xong nhà cuối. Bếp nào cũng đang cãi nhau, vui lắm.'] },
      { lines: ['Nhen bắt ta vo gạo. Ta vo mà nó cứ bảo ta vo nát.'] },
    ],
    topics: [
      {
        id: 'sera_face', textVi: 'Cô nhớ ra mặt mình chưa?',
        lines: ['Sáng nay soi chậu nước. Thấy một cô gái giống mẹ ta.', 'Nhen bảo: "Chị vẫn xấu như cũ." Rồi nó khóc.'],
      },
      {
        id: 'sera_regret', textVi: 'Cô có tiếc không?', when: { flag: ['ending', 'release'] },
        lines: ['Có. Mỗi tối ta vẫn quen miệng gọi ông Tấn uống thuốc.', 'Tiếc mà nhẹ. Như cởi đôi giày chật.'],
      },
      {
        id: 'sera_share', textVi: 'Chia lửa rồi, cô thấy sao?', when: { flag: ['ending', 'share'] },
        lines: ['Hồi trước ta gánh một mình mười một nghìn người. Giờ mỗi bếp gánh một ít.', 'Ra là nặng hay không, tại số người cùng gánh.'],
      },
    ],
    bye: 'Tối nhớ để cửa. Ta đi ngang sẽ thắp đèn cho.',
  },

  // ================================================================ VÙNG II
  npc_sui: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Báo cáo! Đèo thông! Người qua lại: mười chín. Người không dậy: không!'] },
      { when: { boss: 'boreal_chevalier' }, lines: ['Báo cáo! Kỵ sĩ xuống ngựa. Tôi xin phép… tôi xin phép ngồi một lát.'] },
      { when: NIGHT, lines: ['Ai! Đứng lại! À, đoàn lửa. Nói chuyện với tôi đi. Nói gì cũng được. Tôi đang sắp ngủ gật.'] },
      { lines: ['Báo cáo! Súi, lính gác đèo, gác một mình! Đồng đội: ngủ cả. Tinh thần: hơi run!'] },
    ],
    topics: [
      {
        id: 'sui_sleep', textVi: 'Bao lâu rồi cậu chưa ngủ?',
        lines: ['Báo cáo, chợp mắt thì có. Ngủ thì không dám. Cả đội ngủ một đêm, sáng ra còn mình tôi đứng.'],
        replies: [
          { id: 'sui_s1', textVi: 'Để ta gác thay một canh.', lines: ['Không được, trái lệnh! …Mà lệnh là ai ra nhỉ. Đội trưởng cũng ngủ rồi.', '~Cậu ta ngủ đứng. Park chống khiên đứng cạnh tới khi cậu tỉnh.'] },
          { id: 'sui_s2', textVi: 'Cậu gác giỏi lắm.', lines: ['Rõ! Cảm ơn! Câu ấy tôi sẽ ghi vào sổ trực.'] },
        ],
      },
      {
        id: 'sui_knight', textVi: 'Kỵ sĩ trên kia là ai?', when: { notBoss: 'boreal_chevalier' },
        lines: ['Báo cáo, không rõ. Chỉ biết đêm nào cũng nghe vó ngựa đi lên. Chưa đêm nào nghe đi xuống.'],
      },
      {
        id: 'sui_ice', textVi: 'Kinh nghiệm qua đèo?',
        lines: ['Một: ấm người mới đánh được. Hai: giáp băng phải đỡ cho đủ nhịp nó mới nứt. Ba: cháo bà Tằm đừng chê mặn.'],
      },
    ],
    bye: 'Rõ! Chúc đoàn chân ấm!',
  },
  npc_tam: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Đông khách quá, u phải bắc thêm bếp. Cha bố chúng mày, ăn như đàn lợn.'] },
      { when: { questDone: 's2_soup' }, lines: ['Nồi còn sôi đấy. Tự múc. U có phải vú em đâu.'] },
      { when: NIGHT, lines: ['Giờ này còn lang thang. Muốn chết rét à? Lại đây u bảo.'] },
      { lines: ['Đứng đấy mà nhìn à? Đóng cửa vào! Hơi ấm của u chúng mày thả ra ngoài hết.'] },
    ],
    topics: [
      {
        id: 'tam_soup', textVi: 'Cháo của bà có gì?',
        lines: ['Có nước, có gạo, có cái nết. Thiếu cái nết thì cháo trắng cũng khê.'],
        replies: [
          { id: 'tam_s1', textVi: 'Hơi mặn ạ.', lines: ['Mặn cho nó ấm! Nhạt thì về mà uống tuyết!', '~Bà múc thêm cho một muôi nữa.'] },
          { id: 'tam_s2', textVi: 'Ngon quá u ơi.', lines: ['Nịnh. Ăn đi, nguội.'] },
        ],
      },
      {
        id: 'tam_vong', textVi: 'Cô Vọng đợi ai thế bà?',
        lines: ['Đợi chồng. Chồng đưa lửa đêm Triều Sao, đi rồi không về.', 'U bảo về xóm mà ở. Nó bảo xóm còn ai đâu mà về. U hết cãi.'],
      },
      {
        id: 'tam_son', textVi: 'Bà nấu cho ai mà nồi to thế?',
        lines: ['Cho đứa nào qua đèo thì cho. Thằng cả nhà u cũng qua một cái đèo nào đấy.', 'Biết đâu trên ấy cũng có bà già múc cho nó.'],
      },
    ],
    bye: 'Đi đi. Quàng khăn vào. U nói có nghe không?',
  },
  npc_vong: {
    greet: [
      { when: { flag: ['vong', 'truth'] }, lines: ['Em bảo anh ấy bổ củi. Bổ tới khi em hết giận.'] },
      { when: { flag: ['vong', 'gentle'] }, lines: ['Cảm ơn các anh. Câu các anh nói hôm ấy, em cất rồi.'] },
      { when: { boss: 'boreal_chevalier' }, lines: ['Anh ấy đứng ở đầu đèo. Em đứng ở đây. Ba mươi bước thôi mà chưa ai đi.'] },
      { when: NIGHT, lines: ['Em nghe vó ngựa. Đêm nào em cũng nghe.'] },
      { lines: ['Em đợi người. Các anh cứ qua.'] },
    ],
    topics: [
      {
        id: 'vong_count', textVi: 'Chị đợi bao lâu rồi?',
        lines: ['Em không đếm. Đếm thì thành dài.', 'Em chỉ nhớ hôm đi anh ấy chưa kịp ăn mứt gừng.'],
      },
      {
        id: 'vong_night', textVi: 'Đêm ấy chị ở đâu?',
        lines: ['Em ra đèo đón anh. Nên em còn đây.', 'Mười bốn nhà trong xóm, em quen từng cái nắp vung.'],
        replies: [
          { id: 'vong_n1', textVi: 'Không phải lỗi của chị.', lines: ['Em biết. Biết không làm nó nhẹ đi.', 'Nhưng cảm ơn anh đã nói ra tiếng.'] },
          { id: 'vong_n2', textVi: '(Đứng cạnh chị một lát)', lines: ['~Tuyết rơi. Hai người nhìn cùng một con đường.'] },
        ],
      },
      {
        id: 'vong_now', textVi: 'Sao chị chưa lại gần anh Bạch?', when: { boss: 'boreal_chevalier' },
        lines: ['Em sợ bước tới nơi thì anh ấy lại phi đi mất. Ba mươi bước này còn hơn không có bước nào.'],
      },
    ],
    bye: 'Đi bình an. Nhớ về.',
  },
  npc_bach: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Hôm nay bổ được chín mươi thanh. Vợ tôi bảo còn cong. Tôi bổ lại.'] },
      { when: { flag: ['vong', 'truth'] }, lines: ['Cô ấy chịu nhìn tôi rồi. Mắng, nhưng nhìn.'] },
      { when: { flag: ['vong', 'gentle'] }, lines: ['Cô ấy tha sớm quá. Tôi… tôi chưa quen.'] },
      { lines: ['Xin lỗi, tôi thở đã. Tôi cứ thấy như mình vừa phi tới nơi.'] },
    ],
    topics: [
      { id: 'bach_sign', textVi: 'Trưởng trạm đợi anh ký.', when: { champion: '02-everfrost-peaks-dungeon_champion' }, lines: ['Ông ấy vẫn để trống dòng thứ chín à.', 'Tôi sợ nhất trang giấy đó. Mai tôi đi. Đi bộ. Cho kịp nghĩ xem ký thế nào.'] },
      {
        id: 'bach_horse', textVi: 'Con Sương đâu rồi?',
        lines: ['Tan rồi. Nó nằm xuống ngủ đúng một giấc, rồi thành vũng nước ấm.', 'Nó chở tôi một trăm đêm không kêu. Tôi nợ nó một nắm cỏ.'],
      },
      {
        id: 'bach_late', textVi: 'Anh chia lửa cho xóm khác trước.',
        lines: ['Xóm xa nhất tôi đưa trước. Xóm mình gần, tôi nghĩ vòng về cũng kịp.'],
        replies: [
          { id: 'bach_l1', textVi: 'Tám xóm kia sống nhờ anh.', lines: ['Tám xóm… Lâu nay tôi chỉ đếm mười bốn nhà. Chưa ai đếm giúp tôi tám xóm kia.', '~Anh ngồi xuống, lần đầu tiên không thở gấp.'] },
          { id: 'bach_l2', textVi: 'Anh tính sai rồi.', lines: ['Ừ. Sai. Cảm ơn đã nói thẳng. Ai cũng bảo tôi không sai, nghe còn mệt hơn.'] },
        ],
      },
      {
        id: 'bach_tip', textVi: 'Phía trước có gì?',
        lines: ['Sa mạc. Ở đó ngựa không chạy nhanh hơn giờ được. Tôi thử rồi.'],
      },
    ],
    bye: 'Đi đi, kẻo… Không. Cứ đi thong thả. Kịp mà.',
  },

  // ================================================================ VÙNG III
  npc_ganh: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Kim chỉ đá lửa dao cau, trời cao buôn bán mau mau kẻo chiều!'] },
      { when: { boss: 'chronos_khepri' }, lines: ['Hôm qua đã hết hôm qua, lão bán ế cũng thấy đà mừng ghê!'] },
      { when: NIGHT, lines: ['Đêm hôm khuya khoắt ai rao? Dạ thưa lão đấy, có vào mua không?'] },
      { lines: ['Ai mua gì cũng có đây, gương soi lược chải, dây này buộc trâu!'] },
    ],
    topics: [
      {
        id: 'ganh_road', textVi: 'Lão gánh hàng đi đâu?',
        lines: ['Đi đâu cũng thế, đường mòn gót chân. Nhưng ba phiên chợ vừa rồi, lão bán cho đúng một người, đúng một món, đúng một câu mặc cả.', 'Lão ngờ ngợ. Nhưng tiền thật, lão cứ cầm.'],
      },
      {
        id: 'ganh_song', textVi: 'Lão nói vần hoài không mệt à?',
        lines: ['Nói vần thì khách nhớ lâu, mà lão cũng nhớ… nhớ mấy câu bà nhà.', '~Lão thôi nói vần một lúc.', 'Bà ấy ứng vần hay hơn lão. Giờ lão rao câu sáu, đợi mãi không ai rao câu tám.'],
        replies: [
          { id: 'ganh_g1', textVi: '(Ứng một câu tám)', lines: ['~Miran nghĩ lâu, rồi đọc: "Đường xa vai nặng, có người gánh chung."', 'Ối trời. Vụng. Mà đúng nhịp. Bà nhà nghe được là cười đấy.'] },
          { id: 'ganh_g2', textVi: 'Để cháu mua giúp lão cái gương.', lines: ['Biếu đấy. Gương lão toàn gương mờ, soi ai cũng thấy đẹp.'] },
        ],
      },
      {
        id: 'ganh_water', textVi: 'Nước ở đây ai giữ?',
        lines: ['Giếng thì của cả ốc đảo, gàu thì của cô Sa. Hai bên giằng co, lão đứng giữa khát khô.'],
      },
    ],
    bye: 'Đi thì chân cứng đá mềm, về nhớ qua lão mua thêm cái gì!',
  },
  npc_sa: {
    greet: [
      { when: { flag: ['water', 'caravan'] }, lines: ['Bảy người lạc cát, ta tìm được bốn rồi. Còn ba. Sao dẫn đường vẫn sáng.'] },
      { when: { flag: ['water', 'camp'] }, lines: ['Ngươi chọn mấy cụ già. Ta giận ba ngày. Ngày thứ tư có cụ đan cho ta cái dây cương.'] },
      { when: NIGHT, lines: ['Ngước lên. Ngôi kia là Gáo Nước, ngôi kia là Người Cõng Con. Đêm nào chúng cũng thấp hơn. Ta ghét.'] },
      { lines: ['Ngươi đứng che mất bóng lạc đà của ta. Tránh sang trái. Ừ, thế.'] },
    ],
    topics: [
      {
        id: 'sa_stars', textVi: 'Cô đọc sao à?',
        lines: ['Dân ta đặt tên sao theo người đi lạc. Ai lạc thì có một ngôi. Tìm thấy rồi thì trả ngôi ấy lại cho trời.', 'Giờ sao nhiều quá. Ta trả không kịp.'],
      },
      {
        id: 'sa_pride', textVi: 'Cô dẫn đoàn một mình?',
        lines: ['Cha ta dẫn. Cha ta nằm ngủ dưới lều kia, tay còn nắm dây cương.', 'Ta không gỡ ra. Có người dẫn đoàn nào buông cương bao giờ.'],
        replies: [
          { id: 'sa_p1', textVi: 'Cô dẫn giỏi không kém đâu.', lines: ['Ta biết. Nhưng nói lại lần nữa xem.'] },
          { id: 'sa_p2', textVi: 'Cô mệt thì cứ nói.', lines: ['Dẫn đoàn không được mệt. …Ngồi xuống đi. Ngồi thì không tính là mệt.'] },
        ],
      },
      {
        id: 'sa_dance', textVi: 'Cô biết Kai không?', when: { hero: 'kestrel_dune' },
        lines: ['Cái thằng nhảy múa ấy? Nó nợ ta một con lạc đà.', '?kestrel_dune|Nửa con! Nửa kia tôi trả bằng điệu múa rồi!', 'Điệu múa ấy giẫm chết dưa của ta.'],
      },
    ],
    bye: 'Đi đi. Đừng để cát nuốt. Ta hết sao để đặt tên rồi.',
  },
  npc_nghien: {
    greet: [
      { when: { boss: 'chronos_khepri' }, lines: ['Hôm nay! Đúng là hôm nay! À không, phải nói là… thôi, đúng là hôm nay thật.'] },
      { when: NIGHT, lines: ['Đọc bia ban đêm hại mắt. À không, ban ngày cũng hại. Tóm lại là hại.'] },
      { lines: ['Chào các cậu, ta là Nghiên, đã dịch được chín phần bia ở đây. À không, sáu phần. Có ba phần ta dịch lại ba lần.'] },
    ],
    topics: [
      {
        id: 'nghien_loop', textVi: 'Thầy cũng thấy đêm lặp lại?',
        lines: ['Ta có bằng chứng! Sổ của ta, trang bốn mươi, chép cùng một câu bốn mươi lần. À không, đấy là ta phạt chính ta. Trang bốn mốt cơ.'],
      },
      {
        id: 'nghien_why', textVi: 'Sao thầy còn ở lại?',
        lines: ['Vì chữ. Người không còn ai giữ thì còn chữ giữ. À không…', 'Vì học trò ta ngủ trong lều. Ta đọc bài cho chúng nghe, lỡ chúng dậy thì khỏi lỡ chương.'],
        replies: [
          { id: 'nghien_w1', textVi: 'Thầy đọc tới chương nào rồi?', lines: ['Chương bảy. À không. Ta đọc lại chương một. Chúng thích chương một nhất.'] },
          { id: 'nghien_w2', textVi: 'Câu sau thầy nói đúng hơn.', lines: ['Phải. Ta hay sửa. Mà câu sửa thường là câu thật.'] },
        ],
      },
      {
        id: 'nghien_hint', textVi: 'Bia ở đây có gì lạ?',
        lines: ['Khắc xuôi nhưng nghĩa ngược. Đọc từ phiến cuối về phiến đầu thì cả nhà còn nguyên, sống động lắm. À không, đau lắm.'],
      },
    ],
    bye: 'Tạm biệt. À không, hẹn gặp lại thì đúng hơn.',
  },
  npc_khe: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Ngày mai ta đã trồng dưa. Hôm qua ta sẽ ăn. Ờ, ngược rồi. Kệ, dưa ngọt là được.'] },
      { when: NIGHT, lines: ['Đêm nay chỉ có một lần thôi nhỉ. Ta phải nhìn cho kỹ.'] },
      { lines: ['Hôm qua các ngươi sẽ tới. À, là hôm nay. Ta còn vấp chữ.'] },
    ],
    topics: [
      { id: 'khe_sister', textVi: 'Chị ông nấu cơm bốn nghìn bữa.', when: { champion: '03-sunken-dunes-dungeon_champion' }, lines: ['Mỗi lần lật, ta đều ngửi thấy mùi cơm. Ta tưởng là mùi nhớ.', 'Hoá ra chị ấy vo gạo thật. Hai chị em ở hai đầu một buổi tối mà không gọi nhau câu nào.'] },
      {
        id: 'khe_son', textVi: 'Con trai út của ông tên gì?',
        lines: ['Tên Cháy. Nhà ta toàn đặt tên theo nồi cơm. Anh nó là Vét, chị nó là Đơm.', 'Bốn nghìn đêm ta không cho nó miếng cháy nào, vì sợ nóng bụng. Ta ngu thế đấy.'],
        replies: [
          { id: 'khe_s1', textVi: '(Đưa ông miếng cơm cháy)', lines: ['~Ông đặt miếng cháy lên đống cát nhỏ, vuốt phẳng cát xung quanh.', 'Ăn đi con. Nóng bụng thì ba xoa.'] },
          { id: 'khe_s2', textVi: 'Ông thương nó quá thôi.', lines: ['Thương mà giữ chặt thì cũng như cát thôi. Chạy hết.'] },
        ],
      },
      {
        id: 'khe_sky', textVi: 'Ông nghe thấy gì trên trời?',
        lines: ['Tiếng người hỏi nhau đã tới giờ ăn chưa. Suốt bốn nghìn đêm, toàn một câu ấy.'],
      },
      {
        id: 'khe_time', textVi: 'Giờ ông thấy thời gian thế nào?',
        lines: ['Nó đi. Thế thôi. Mừng muốn khóc.'],
      },
    ],
    bye: 'Ngày mai gặp. Lần này ngày mai có thật.',
  },

  // ================================================================ VÙNG IV
  npc_chai: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Con cá to bằng cái thuyền! Không, to bằng hai cái! Lần này có người làm chứng hẳn hoi!'] },
      { when: { boss: 'leviathan_sovereign' }, lines: ['Cái con to đùng ấy là bà Vịnh hả? Trời đất. Tôi quăng lưới nó hai lần. Đừng mách.'] },
      { when: NIGHT, lines: ['Biển đêm êm. Êm quá thì tôi lại nói to lên cho đỡ sợ.'] },
      { lines: ['Hôm kia tôi kéo được con cá dài bằng cả cái cầu tàu! Nó cười với tôi rồi đi. Thật!'] },
    ],
    topics: [
      {
        id: 'chai_fish', textVi: 'Cá cười thật á?',
        lines: ['Cười thật! Có răng hẳn hoi! Răng vàng!'],
        replies: [
          { id: 'chai_f1', textVi: 'Cháu không tin.', lines: ['Không tin thì thôi. Vợ tôi cũng không tin. Bà ấy chỉ ngồi nghe, gắp cho tôi miếng ngon nhất, rồi bảo: "Rồi sao nữa?"', 'Lâu quá không ai hỏi "rồi sao nữa".'] },
          { id: 'chai_f2', textVi: 'Rồi sao nữa?', lines: ['~Ông khựng lại, mắt đỏ lên.', 'Rồi… Rồi nó bảo: "Ông Chài kể chuyện dở quá, kể lại đi." Thế là tôi kể lại.'] },
        ],
      },
      {
        id: 'chai_light', textVi: 'Hải đăng ở đây ra sao?',
        lines: ['Sập đêm bão. Bà coi đèn không ai thấy nữa. Mà lạ, từ bữa đó dưới đáy lúc nào cũng có ánh sáng đi qua đi lại.'],
        },
      {
        id: 'chai_young', textVi: 'Sao ông ở luôn dưới này?',
        lines: ['Trên bờ im quá. Dưới này còn bong bóng nó nói. Tôi nói một câu, nó nói một câu. Thành ra có bạn.'],
      },
    ],
    bye: 'Đi nhé! Gặp con cá răng vàng thì bảo nó tôi còn nhớ!',
  },
  npc_oc: {
    greet: [
      { when: { flag: ['ending', 'release'] }, lines: ['(thì thầm) Bong bóng hết rồi. Em cứ áp tai vào không khí.'] },
      { when: { flag: ['ending', 'share'] }, lines: ['(thì thầm) Bong bóng về bếp hết. Em xin được một cái nhỏ xíu. Nó ngáy.'] },
      { when: { boss: 'leviathan_sovereign' }, lines: ['(thì thầm) Bà Vịnh cho em sờ cái đèn. Kính ấm như má.'] },
      { when: NIGHT, lines: ['(thì thầm) Đêm họ nói nhiều hơn. Chắc tại nhớ nhà.'] },
      { lines: ['(thì thầm) Nói nhỏ thôi. Nói to là chúng nó vỡ. Vỡ là mất luôn câu đó.'] },
    ],
    topics: [
      {
        id: 'oc_keep', textVi: 'Em giữ bong bóng làm gì?',
        lines: ['(thì thầm) Để lỡ người nhà họ tới hỏi. Em thuộc hết rồi. Hai trăm mười câu.', '(thì thầm) Có câu chỉ là "ờ". Em cũng giữ.'],
        replies: [
          { id: 'oc_k1', textVi: 'Câu nào em thích nhất?', lines: ['(thì thầm) "Để phần con cái đùi gà." Em không biết của ai. Em cứ coi như của mình.'] },
          { id: 'oc_k2', textVi: 'Nặng không em?', lines: ['(thì thầm) Không nặng. Nhưng mà chật. Đêm em nằm co.'] },
        ],
      },
      {
        id: 'oc_me', textVi: 'Em nghe thấy ai quen chưa?',
        lines: ['(thì thầm) Chưa. Em không nhớ giọng bố mẹ. Nên cái nào em cũng nghe thử.'],
      },
      {
        id: 'oc_sky', textVi: 'Bong bóng ở đâu ra?',
        lines: ['(thì thầm) Rơi từ trên xuống. Trên đó chật. Có cô kia xếp mãi không hết chỗ, rơi ra cái nào cô ấy xin lỗi cái đó.'],
      },
    ],
    bye: '(thì thầm) Suỵt. Đi bằng ngón chân nhé.',
  },
  npc_lan: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Nước trong rồi. Nhìn thấy đáy.'] },
      { when: { boss: 'leviathan_sovereign' }, lines: ['Vịnh tỉnh rồi. Mừng. Đừng ôm tôi.'] },
      { when: NIGHT, lines: ['Khuya nước nặng. Thở đều vào.'] },
      { lines: ['Đứng xa ra. Đang thở.'] },
    ],
    topics: [
      {
        id: 'lan_work', textVi: 'Chị mò gì dưới đó?',
        lines: ['Nồi. Giày. Lược. Đồ của người.', 'Để thành đống. Ai nhận thì nhận.', 'Chưa ai nhận.'],
        replies: [
          { id: 'lan_w1', textVi: 'Chị tìm riêng thứ gì không?', lines: ['Một cái nhẫn cỏ.', 'Cỏ thì mục rồi. Biết chứ.', 'Vẫn tìm.'] },
          { id: 'lan_w2', textVi: 'Nghỉ chút đi chị.', lines: ['Nghỉ là chìm. Đùa thôi. Đùa dở. Biết.'] },
        ],
      },
      {
        id: 'lan_pirate', textVi: 'Bọn cướp biển dưới này?',
        lines: ['Chết rồi. Vẫn cướp. Quen tay.', 'Thấy thì đánh. Đừng thương. Thương sau.'],
      },
      {
        id: 'lan_breath', textVi: 'Chị nín thở được bao lâu?',
        lines: ['Một bài hát. Bài dài.', 'Chồng tôi hát. Giờ tôi tự nhẩm.'],
      },
    ],
    bye: 'Đi. Thở đều.',
  },
  npc_vinh: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Sáng… tắt. Sáng… tắt. Giờ tôi cho đèn chớp được rồi. Tắt một nhịp có sao đâu.'] },
      { when: { questDone: 's4_bubble' }, lines: ['Nó thấy đèn. Con tôi thấy đèn. Tôi nói câu này một ngày trăm lần cho quen.'] },
      { when: NIGHT, lines: ['Sáng… Sáng… Tôi chưa dám cho tắt nhịp nào. Đêm nay anh ngồi canh với tôi nhé?'] },
      { lines: ['Đếm với tôi đi. Sáng… sáng… sáng. Đèn biển phải có nhịp tắt. Tôi quên mất nhịp ấy rồi.'] },
    ],
    topics: [
      { id: 'vinh_ship', textVi: 'Con bà đang ngủ trên tàu Cả.', when: { champion: '04-abyssal-sanctum-dungeon_champion' }, lines: ['Ngủ. Ngủ thì còn thở. Còn thở thì còn mắng được.', '~Bà vịn vào cột đèn, đứng rất lâu.', 'Ông thuyền trưởng ấy… Tôi bảo sóng yên thì trả. Tôi quên mất ông ấy là người giữ lời tới cùng.'] },
      {
        id: 'vinh_son', textVi: 'Con trai bà thế nào?',
        lines: ['Mười bảy. Cao lêu nghêu. Đi câu mực mà hay quên mồi.', 'Nó bảo: "Mẹ cứ để đèn sáng là con về." Tôi để sáng. Sáng tới giờ.'],
        replies: [
          { id: 'vinh_s1', textVi: 'Bà đã giữ đúng lời.', lines: ['Đúng lời. Mà sai chỗ. Đèn trong bụng thì ai thấy.', 'Nhưng thôi. Anh nói thế tôi cũng đỡ.'] },
          { id: 'vinh_s2', textVi: 'Để chúng tôi đi hỏi bong bóng.', lines: ['Hỏi giúp tôi một câu thôi. Nó có thấy đèn không.'] },
        ],
      },
      {
        id: 'vinh_sera', textVi: 'Bà kể về Seraphina đi.',
        lines: ['Cô ấy xin dầu, lần nào cũng trả bằng một rổ rau má. Tay phồng rộp mà cười hiền khô.', 'Tôi bảo: đèn biển hay nhờ cái nhịp tắt. Cô ấy lắc đầu: "Tắt một nhịp, lỡ đúng nhịp ấy có người nhìn lên thì sao cô?"'],
      },
    ],
    bye: 'Đi nhé. Tôi soi đường cho. Sáng… sáng…',
  },

  // ================================================================ VÙNG V
  npc_de: {
    greet: [
      { when: { flag: ['forge', 'open'] }, lines: ['LÒ MỞ RỒI! Hai mươi bếp mượn lửa hôm nay! Tay tôi phồng hết! SƯỚNG!'] },
      { when: { flag: ['forge', 'closed'] }, lines: ['Lò khoá thì khoá. Tôi rèn bằng tay không. Bực. Nhưng sáng nay có cụ già cảm ơn tôi. Bớt bực.'] },
      { when: { boss: 'vulcan_titan' }, lines: ['THẦY DẬY RỒI! Thầy chê búa tôi cầm ngược! NGƯỢC THẬT!'] },
      { when: NIGHT, lines: ['KHÔNG NGỦ! Rèn đêm mát! Nói to lên, tôi ù tai!'] },
      { lines: ['NÓI TO LÊN! Tai tôi đập búa nhiều hỏng rồi! Đe! Tên tôi là ĐE!'] },
    ],
    topics: [
      {
        id: 'de_master', textVi: 'Thầy Đúc là người thế nào?',
        lines: ['Nghiêm! Ít nói! Nhưng thầy luôn để phần than hồng nhất cho thợ nhỏ nhất. Là tôi đấy!', 'Rồi bỗng dưng thầy khoá lò, đuổi hết. Không nói một câu. TỨC CHẾT.'],
        replies: [
          { id: 'de_m1', textVi: 'Thầy sợ lửa làm hại người.', lines: ['Sợ thì phải dạy! Búa cũng đập dập tay, ai lại giấu búa đi!'] },
          { id: 'de_m2', textVi: 'Cô còn giận không?', lines: ['GIẬN! …Nhưng cái tạp dề thầy để lại, tôi giặt mỗi tuần.'] },
        ],
      },
      {
        id: 'de_tro', textVi: 'Còn sư cô Tro?',
        lines: ['Bà ấy bảo tắt lửa đi cho yên. Nói khẽ mà ai cũng nghe. Tôi gào to mà chả ai nghe. VÔ LÝ.'],
      },
      {
        id: 'de_park', textVi: 'Cô biết Park không?',
        lines: ['Sư huynh! Cái khiên kia là bài tốt nghiệp của sư huynh! Tôi đang rèn bài của tôi! Đừng hỏi bao giờ xong!', '@bastian_aegis|Ta cũng rèn mất sáu năm.', 'SÁU NĂM? Thế thì tôi còn sớm!'],
      },
    ],
    bye: 'ĐI MẠNH KHOẺ! Đừng có cháy!',
  },
  npc_tro: {
    greet: [
      { when: { flag: ['forge', 'closed'] }, lines: ['Cô đã chọn sự yên. Mỗi sáng tôi mang than đi phát. Chân tôi đau, lòng tôi nhẹ.'] },
      { when: { flag: ['forge', 'open'] }, lines: ['Lò mở rồi. Tôi vẫn ngồi đây, ghi lại từng người mượn. Có người phải nhớ giùm, phòng khi họ quên.'] },
      { when: NIGHT, lines: ['Ban đêm, tôi tập ngồi với bóng tối. Nó hiền hơn người ta tưởng.'] },
      { lines: ['Mời các vị ngồi. Các vị mang theo một ngọn lửa. Tôi từng mang một ngọn như thế.'] },
    ],
    topics: [
      {
        id: 'tro_why', textVi: 'Vì sao sư cô muốn tắt lửa?',
        lines: ['Làng bên cháy trong một đêm. Tôi là người làng bên.', 'Tôi không oán lửa. Tôi chỉ thôi cho nó ăn.'],
        replies: [
          { id: 'tro_w1', textVi: 'Không có lửa, người ta sẽ ngủ mãi.', lines: ['Phải. Và người ta ngủ. Không ai la hét.', 'Tôi không nói tôi đúng. Tôi nói tôi đã nghe tiếng la hét.'] },
          { id: 'tro_w2', textVi: 'Park từng ở trong đội lính ấy.', lines: ['Tôi biết. Ông ấy nhờ người đặt thóc lên lưỡi cày mỗi năm. Thóc ấy tôi đem gieo.', '@bastian_aegis|… Sư cô gieo à.', 'Lên được ba sào rồi, ông Park.'] },
        ],
      },
      {
        id: 'tro_mercy', textVi: 'Sư cô nghĩ gì về Seraphina?',
        lines: ['Cô ấy và tôi cùng sợ một thứ. Cô ấy chọn không tắt ngọn nào. Tôi chọn tắt hết. Chúng tôi là chị em đấy, theo cách ấy.'],
      },
      {
        id: 'tro_ending', textVi: 'Nếu phải buông, buông thế nào?', when: { boss: 'nocturne_weaver' },
        lines: ['Đừng vứt. Đặt xuống. Nhìn nó một lần nữa rồi hãy quay lưng.'],
      },
    ],
    bye: 'Đi nhẹ. Đất ở đây còn nóng chân người cũ.',
  },
  npc_khoai: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Khoai ăn mừng! Củ này to quá, tôi tưởng hòn đá. Nướng hai canh giờ mới biết là đá thật.'] },
      { when: NIGHT, lines: ['Khoai khuya, ăn khuya, béo khuya. Ba cái khuya, một cái bụng.'] },
      { lines: ['Khoai đây! Nướng bằng đá núi lửa, không tốn củi, chỉ tốn lông mày.'] },
    ],
    topics: [
      {
        id: 'khoai_brow', textVi: 'Lông mày anh đâu?',
        lines: ['Cháy rồi. Mọc lại. Cháy tiếp. Giờ tôi vẽ bằng than cho nhanh.', 'Hôm nào vui tôi vẽ cong. Hôm nay vẽ thẳng, tại có khách lạ.'],
        replies: [
          { id: 'khoai_b1', textVi: 'Vẽ cong lên đi anh.', lines: ['~Anh ta vẽ cong một bên.', 'Nửa vui. Nửa kia trả sau.'] },
          { id: 'khoai_b2', textVi: 'Khoai ngon không?', lines: ['Cháy ngoài, sống trong, ấm giữa. Y như người.'] },
        ],
      },
      {
        id: 'khoai_why', textVi: 'Anh nướng khoai cho ai?',
        lines: ['Cho người đói. Người đói không hỏi lò mở hay lò đóng. Người đói hỏi chín chưa.'],
      },
      {
        id: 'khoai_rhea', textVi: 'Anh quen Rhea?', when: { hero: 'ignis_valkyrie' },
        lines: ['Chị ấy ăn một lúc mười một củ, trả công bằng cách dập hộ đám cháy. Đám cháy do chị ấy gây ra.', '?ignis_valkyrie|Mười hai củ! Đừng nói giảm!'],
      },
    ],
    bye: 'Đi đường cẩn thận. Đói thì quay lại. No cũng quay lại, tôi buồn.',
  },
  npc_duc: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Ta đang rèn một cây đèn mới. Có chỗ vặn để tắt.'] },
      { when: { flag: ['forge', 'open'] }, lines: ['Con Đe dán giấy lên cửa lò. Chữ xấu. Ý đẹp.'] },
      { when: { flag: ['forge', 'closed'] }, lines: ['Sư cô Tro mang than đi từng nhà. Ta rèn cho cô ấy đôi quang gánh.'] },
      { lines: ['Ngồi. Sắt còn đỏ, ta nghe được.'] },
    ],
    topics: [
      { id: 'duc_armor', textVi: 'Park đã cầm hòn than.', when: { champion: '05-cinder-caldera-dungeon_champion' }, lines: ['Bằng tay không à. Đưa ta xem bàn tay nó… Bỏng sâu đấy. Để sẹo.', 'Ta khoá hòn than ấy vì ta cũng không dám cầm. Trò hơn thầy rồi.'] },
      {
        id: 'duc_blue', textVi: 'Lửa lõi lam của cháu có cứu được mẹ không?',
        lines: ['Sắt đã tan vào nồi thì không nhặt ra được cây kim cũ.', 'Nhưng lửa có tên, khi *thôi cháy*, sẽ nhả tên ra. Chỉ một hơi thôi. Cháu nhớ lấy.'],
      },
      {
        id: 'duc_guilt', textVi: 'Thầy còn giận mình không?',
        lines: ['Còn. Ta tôi nó mỗi ngày. Giận nguội thì thành thép, dùng được.'],
        replies: [
          { id: 'duc_g1', textVi: 'Cho lửa không phải là cái tội.', lines: ['Cho mà không hỏi dùng làm gì thì có phần tội. Giờ ta hỏi.'] },
          { id: 'duc_g2', textVi: 'Park cũng nói y như thế.', lines: ['Thằng ấy học ta chậm nhất. Thuộc ta kỹ nhất.'] },
        ],
      },
      {
        id: 'duc_lamp', textVi: 'Cây đèn của Seraphina rèn thế nào?',
        lines: ['Thép tốt, dầu tốt. Thiếu cái khoá tắt. Cô ấy không cho làm. Ta chiều.', 'Thợ mà chiều khách chỗ nguy hiểm, ấy là thợ dở.'],
      },
    ],
    bye: 'Đi. Đập sắt lúc nóng, đập người lúc nguội. Nhớ câu ấy.',
  },

  // ================================================================ VÙNG VI
  npc_dom: {
    greet: [
      { when: { flag: ['ending', 'release'] }, lines: ['Trời tối thật tối rồi đó. Em hết sợ rồi. Gần hết. Anh đứng đây thêm tí nha.'] },
      { when: { flag: 'ending' }, lines: ['Giờ đi thắp đèn có bạn nói chuyện trong bếp, em đi một lèo hết xóm luôn!'] },
      { when: { boss: 'nocturne_weaver' }, lines: ['Cô Tơ ngủ rồi! Cô ấy ngủ thật, có ngáy nữa! Em thắp đèn khẽ, khẽ lắm, mà em nói hơi to đúng không?'] },
      { lines: ['May quá có người! Em là Đóm, em thắp đèn, em không sợ tối đâu, em chỉ nói nhiều thôi, tại im thì nghe tiếng ru, nghe tiếng ru thì buồn ngủ, mà em thì…', 'Em nói tới đâu rồi?'] },
    ],
    topics: [
      {
        id: 'dom_lung', textVi: 'Em biết Lũng à?',
        lines: ['Anh Lũng là anh em! Ảnh bị thỏ đá gãy răng, ảnh kể chưa? Ảnh kể là gãy cung chứ gì. Ảnh lúc nào cũng thế!'],
      },
      {
        id: 'dom_dark', textVi: 'Sợ tối sao lại đi thắp đèn?',
        lines: ['Thì tại sợ nên mới thắp chứ! Ai không sợ thì cần gì đèn!', 'Với lại hồi xưa có chị thắp đèn đi ngang, chị ấy cho em cầm sào một lần. Chị ấy bảo em cầm vững.'],
        replies: [
          { id: 'dom_d1', textVi: 'Em cầm vững thật.', lines: ['Anh nói giống chị ấy ghê. Chị ấy tên Sê-ra gì đó. Chị ấy đi lên cao rồi.'] },
          { id: 'dom_d2', textVi: 'Anh cũng sợ tối.', lines: ['Thật hả? Anh to thế mà? Thôi anh cầm cái đèn con này đi, em còn cái nữa.'] },
        ],
      },
      {
        id: 'dom_moth', textVi: 'Đèn hay bị gì không?',
        lines: ['Bướm! Bướm ăn ánh sáng, ăn no thì lăn ra, mà đèn thì tắt. Em thắp một nó ăn hai. Em tính hoài không ra lời.'],
      },
    ],
    bye: 'Anh đi hả? Đi thật hả? Ừ. Em hát to lên là được. Em hát dở lắm. Ừ thôi anh đi đi.',
  },
  npc_mo: {
    greet: [
      { when: { flag: ['mo', 'sleep'] }, lines: ['Thuyền tới bờ kia rồi. Bờ kia có cỏ. Em ngồi chơi thêm tí rồi em về.'] },
      { when: { boss: 'nocturne_weaver' }, lines: ['Cô Tơ bỏ tay ra rồi mà em chưa rơi. Hay ghê. Em đang bay hả?'] },
      { lines: ['Anh cũng ở trong thuyền này hả? Nước ấm ghê. Đừng thò tay xuống, dưới đó có sáng mai.'] },
    ],
    topics: [
      {
        id: 'mo_boat', textVi: 'Thuyền nào hả em?',
        lines: ['Thuyền giấy. Mẹ gấp. Mẹ ngồi đằng mũi, quay lưng. Em gọi thì mẹ ừ, mà mẹ không quay lại.'],
        replies: [
          { id: 'mo_b1', textVi: 'Em có muốn mẹ quay lại không?', lines: ['Muốn. Nhưng sợ quay lại thì không phải mẹ.'] },
          { id: 'mo_b2', textVi: 'Thuyền đi đâu?', lines: ['Đi vòng vòng. Cô Tơ bảo vòng vòng thì không va vào bờ.'] },
        ],
      },
      {
        id: 'mo_cold', textVi: 'Em có lạnh không?',
        lines: ['Không lạnh. Mà cũng không ấm. Nó… nó không gì hết. Anh biết cái không gì hết không?'],
      },
    ],
    bye: 'Anh xuống bến này hả? Bến này tên là Mắt Mở. Em chưa xuống được.',
  },
  npc_hoai: {
    greet: [
      { when: { questOn: 's6_hoai' }, lines: ['Tôi biết các anh sẽ quay lại. Cứ để tôi nằm nghe thêm câu này.'] },
      { when: { boss: 'nocturne_weaver' }, lines: ['Tơ thôi dệt rồi. Giấc mơ của tôi mỏng đi từng hôm. Tôi vẫn nằm, vẫn kéo chăn.'] },
      { lines: ['Khẽ thôi anh. Vợ tôi đang hong tóc ở trong mơ. Anh nói to cô ấy quay đi.'] },
    ],
    topics: [
      {
        id: 'hoai_wife', textVi: 'Vợ anh ở trong mơ?',
        lines: ['Tám năm rồi. Sáng tôi dậy thì không có cô ấy. Nên tôi thôi dậy.', 'Anh đừng khuyên. Ai cũng khuyên rồi. Khuyên hay lắm.'],
        replies: [
          { id: 'hoai_w1', textVi: 'Tôi không khuyên. Tôi ngồi đây thôi.', lines: ['…Anh là người đầu tiên. Ngồi đi. Cỏ khô đấy.'] },
          { id: 'hoai_w2', textVi: 'Trong mơ cô ấy có già đi không?', lines: ['Không. Cô ấy hai mươi sáu. Tôi bốn mươi.', 'Anh hỏi câu ác thật. Mà không ai hỏi.'] },
        ],
      },
      {
        id: 'hoai_song', textVi: 'Bài ru này anh thuộc chứ?',
        lines: ['Thuộc ba câu. Câu cuối ở xóm này người ta giấu đi. Câu ấy hát lên thì tỉnh.'],
      },
    ],
    bye: 'Anh về nhé. Khép cửa giùm tôi. À, ở đây làm gì có cửa.',
  },
  npc_to: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Bọn trẻ dậy cả rồi, ồn như vỡ chợ. Tôi ngủ giữa cái ồn ấy, ngủ ngon lắm.'] },
      { when: NIGHT, lines: ['À ơi… Không. Tôi quen miệng. Chúng nó không cần nữa.'] },
      { lines: ['À ơi… Anh ngồi đi. Tôi vừa ngủ được một lúc. Một lúc thật.'] },
    ],
    topics: [
      { id: 'to_bear', textVi: 'Con gấu vải đã nhỏ lại.', when: { champion: '06-nocturne-veil-dungeon_champion' }, lines: ['Tôi bảo nó: đừng cho ai, kể cả cô. Nó nghe lời thật.', 'Khâu nó mất hai mươi chín đêm. Nhờ cô Karen khâu lại chỉ vàng, bụng nó đẹp hơn trước.'] },
      {
        id: 'to_kids', textVi: 'Bọn trẻ sao rồi chị?',
        lines: ['Đứa dậy rồi, đứa còn rướn. Không đứa nào rơi. Tôi đứng nhìn mà hai tay thừa ra, không biết để đâu.'],
        replies: [
          { id: 'to_k1', textVi: 'Để tay xuống nghỉ đi chị.', lines: ['~Chị đặt hai bàn tay lên đầu gối. Trông chúng lạ lẫm như tay người khác.', 'Ừ. Nghỉ. Chữ ấy hay nhỉ.'] },
          { id: 'to_k2', textVi: 'Chị đan áo cho chúng đi.', lines: ['Áo thì mặc vào, cởi ra được. Mơ thì không. Ừ, tôi đan áo.'] },
        ],
      },
      {
        id: 'to_sera', textVi: 'Seraphina hay tới đây?',
        lines: ['Cô ấy tới xin tôi dệt cho một giấc mơ có em gái. Tôi dệt không được. Cô ấy quên mặt em rồi, chỉ nhớ mỗi dáng nó ngồi thổi lửa.'],
      },
      {
        id: 'to_last', textVi: 'Câu cuối bài ru là gì?',
        lines: ['Tôi là người giấu nó. *Mai kia ai có hỏi thăm, thì em hãy dậy, tối tăm qua rồi.*', 'Hát trọn bài mới là thương. Hát nửa bài là giữ.'],
      },
    ],
    bye: 'Đi nhé. Ngủ đủ giấc. Dậy đúng giờ.',
  },

  // ================================================================ VÙNG VII
  npc_canh: {
    greet: [
      { when: { flag: ['ending', 'share'] }, lines: ['Canh ở bếp này, bếp này. Ấm. Ấm. Có người đáp lời, đáp lời.'] },
      { when: { boss: 'astral_painter_seraphina' }, lines: ['Trời lặng rồi, lặng rồi. Đang đợi lệnh cuối, lệnh cuối.'] },
      { lines: ['Ai đó? Ai đó? À, người sống, người sống. Nói đi, cho nghe với, nghe với.'] },
    ],
    topics: [
      {
        id: 'canh_who', textVi: 'Anh là ai?',
        lines: ['Canh, lính gác cổng Lò Cũ. Ngủ lâu rồi, lâu rồi. Tiếng thì ở đây, người thì nằm dưới ấy, dưới ấy.', '@bastian_aegis|Canh? Thằng Canh nợ ta ba đồng?', 'Hai đồng! Hai đồng!'],
        replies: [
          { id: 'canh_w1', textVi: 'Anh có muốn đi không?', lines: ['Muốn. Sợ. Muốn. Sợ.', 'Đi mà có người tiễn thì đỡ, thì đỡ.'] },
          { id: 'canh_w2', textVi: 'Anh có muốn ở lại không?', lines: ['Ở mà có người nghe thì ở. Không ai nghe thì thôi, thì thôi.'] },
        ],
      },
      {
        id: 'canh_crowd', textVi: 'Trên này đông thế nào?',
        lines: ['Chật. Vai chạm vai. Không ai chen ai. Cô Đèn xếp ai cạnh người nhà nấy, người nhà nấy.'],
      },
      {
        id: 'canh_sera', textVi: 'Seraphina đối xử tốt chứ?',
        lines: ['Tốt. Tốt quá. Đêm nào cũng đi gọi tên đủ mười một nghìn người. Gọi xong thì sáng. Chưa thấy cô ấy ngồi, chưa thấy ngồi.'],
      },
    ],
    bye: 'Đi nhé. Nói to lên lần nữa cho nghe, cho nghe.',
  },
  npc_me: {
    greet: [
      { when: { flag: ['ending', 'share'] }, lines: ['Ai đó? À, cái cậu hay tới. Ngồi xuống, cháo sắp được rồi.'] },
      { when: { flag: 'mother_name' }, lines: ['Lam… Cậu cứ gọi thế đi. Nghe như có ai kéo chăn lên cho mình.'] },
      { lines: ['Ai đó? Có ai ngoài cửa không? Vào đi, cửa không cài.'] },
    ],
    topics: [
      {
        id: 'me_son', textVi: '(Đứng im) "…Con đây."',
        lines: ['Con nhà ai thế? Giọng nghe hiền. Chắc mẹ cháu dạy kỹ.', 'Xin lỗi nhé, tôi đãng trí. Người ta bảo tôi có đứa con trai. Tôi tìm khắp trong đầu mà chỗ ấy trống trơn, chỉ còn *ấm*.'],
        replies: [
          { id: 'me_s1', textVi: 'Nó khoẻ. Nó ăn được, ngủ được.', lines: ['Thế thì tốt rồi. Cậu gặp nó thì bảo nó đi đường nhớ quàng khăn.'] },
          { id: 'me_s2', textVi: 'Nó nhớ bác lắm.', lines: ['Ừ. Vậy là có một người nhớ. Một người là đủ nhóm bếp.'] },
        ],
      },
      {
        id: 'me_porridge', textVi: 'Bác nấu gì thế?',
        lines: ['Cháo đỗ. Tay tôi tự khuấy, miệng tôi tự ngân. Đầu tôi quên chứ tay chưa quên.', '~Bốn nốt. Nốt cuối để hở.'],
      },
      {
        id: 'me_karen', textVi: '"Bác ơi, lửa của Miran có màu gì?"',
        lines: ['@celine_prism|Bác nhìn giùm cháu cái lõi với.', 'Lõi à? Màu… màu cái áo tôi mặc hôm cưới. Mẹ tôi nhuộm chàm, ba nước mới ra.', '@celine_prism|Nhuộm chàm ba nước. *Xanh lam.*'],
      },
    ],
    bye: 'Về cẩn thận nhé, con nhà ai ơi.',
  },
  npc_tuyen: {
    greet: [
      { when: { flag: ['ending', 'release'] }, lines: ['Số đo hôm nay: không. Lần đầu tiên tôi ghi số không mà vui.'] },
      { when: { flag: ['ending', 'share'] }, lines: ['Đo được bảy chùm tiếng, mỗi chùm quanh một bếp. Độ cao trời: hai mươi mét, tăng. Tăng nhé!'] },
      { when: { boss: 'astral_painter_seraphina' }, lines: ['Mười một nghìn bốn trăm linh sáu tiếng cùng nín. Máy tôi tưởng hỏng.'] },
      { lines: ['Đừng giậm chân. Kim đang chạy. Tôi là Tuyền, đo tiếng vang. Nghề này có mỗi tôi, nên tôi giỏi nhất và dở nhất.'] },
    ],
    topics: [
      {
        id: 'tuyen_data', textVi: 'Cô đo được gì?',
        lines: ['Mỗi tiếng người nặng bằng nửa sợi tóc. Mười một nghìn tiếng thì bằng một búi tóc. Vô lý, búi tóc sao đè được trời?', 'Rồi tôi đo lúc cô ấy gọi tên. Nặng gấp vạn. Nặng ở chỗ *không được đi*.'],
        replies: [
          { id: 'tuyen_d1', textVi: 'Vậy phải thả họ ra?', lines: ['Hoặc phải có thêm người đỡ. Phép tính của tôi ra hai nghiệm. Tôi không chấm được nghiệm nào đẹp hơn.'] },
          { id: 'tuyen_d2', textVi: 'Cô có ai trong đó không?', lines: ['Có. Tần số bốn trăm bốn mươi, hay ho khan. Tôi ghi là "mẫu số một". Đừng hỏi thêm.'] },
        ],
      },
      {
        id: 'tuyen_work', textVi: 'Sao cô lên tận đây?',
        lines: ['Người ta bảo cực quang là ma. Ma thì không có tần số. Tôi đo thì có.', 'Có tần số tức là có người.'],
      },
      {
        id: 'tuyen_luma', textVi: 'Luma nói gì với cô thế?', when: { hero: 'lumina_chrono' },
        lines: ['?lumina_chrono|Tôi khen sổ của chị, ngày mai chị sẽ làm đổ mực lên trang chín.', 'Tôi đã cất lọ mực. Tôi cất kỹ lắm. …Trang chín ướt rồi.'],
      },
    ],
    bye: 'Đi nhẹ. Cảm ơn. Đã ghi: tiếng chân, bốn đôi, không vội.',
  },
  npc_sera: {
    greet: [
      { lines: ['Ngồi xuống đi cháu. Ta không vội. Lần đầu tiên ta không vội.', 'Họ đang đợi. Cháu cũng cứ từ từ.'] },
    ],
    topics: [
      { id: 'sera_lamp', textVi: 'Cây đèn đã tắt một nhịp.', when: { champion: '07-aurora-zenith-dungeon_champion' }, lines: ['Nó tắt rồi à. Mà trời chưa sập. Mà chưa ai lạc.', 'Bà Vịnh nói với ta điều ấy từ lâu. Ta nghe bằng tai, không nghe bằng tay.'] },
      {
        id: 'sera_why', textVi: 'Sao cô gom tiếng người?',
        lines: ['Sáng ấy ta đi từng nhà, gõ cửa, không ai thưa. Rồi ta nghe tiếng họ bay qua đầu, mỏng như khói. Ta giơ đèn lên. Họ bám vào ánh đèn.', 'Cháu bảo, lúc ấy ta biết làm gì? Phẩy tay cho họ tan à?'],
      },
      {
        id: 'sera_nhen', textVi: 'Kể cháu nghe về bà Nhen hồi bé.',
        lines: ['Nó năm tuổi. Thổi lửa phồng má, tro dính đầy mũi. Nó bảo lớn lên sẽ nhóm cho ta cái bếp to bằng trời.', '@bastian_aegis|Giờ bà ấy nhóm bếp nuôi cả làng.', 'Thế à. Thế thì to bằng trời thật.'],
      },
      {
        id: 'sera_release', textVi: 'Nếu buông thì sao?',
        lines: ['Cháu thổi tắt đèn. Lửa nhả tên ra. Ai còn thở thì dậy, ai hết thì đi. Trời nhẹ, vĩnh viễn nhẹ.', 'Mẹ cháu sẽ nhớ ra cháu, trong đúng một hơi. Rồi đi. *Và không còn cực quang, không còn nghe ai nữa.*'],
      },
      {
        id: 'sera_share_q', textVi: 'Nếu chia lửa thì sao?',
        lines: ['Chia tiếng họ về bảy đài. Người sống phải đêm đêm ngồi nghe, đáp lời, thêm củi. Trời vẫn xuống, mỗi lần một nhẹ.', 'Mẹ cháu ở lại trong bếp. Bà ấy *sẽ không bao giờ nhớ ra cháu*. Nhưng đêm nào cháu cũng được nghe.'],
      },
    ],
    bye: 'Đi dạo một vòng đi. Ta vẫn ở đây.',
  },

  // dân trong khu hoang và hầm
  ...ZONE_NPC_SCRIPTS,
};
