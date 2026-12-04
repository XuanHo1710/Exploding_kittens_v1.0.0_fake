/**
 * Lời thoại thường ngày của dân trong khu hoang và hầm (chỉ dữ liệu). Cách viết như `npc-dialogue.ts`.
 */

import type { StoryCond } from './story-cond';
import type { NpcScript } from './npc-dialogue';

const NIGHT: StoryCond = { phase: ['night'] };
const champ = (mapId: string): StoryCond => ({ champion: `${mapId}-dungeon_champion` });

export const ZONE_NPC_SCRIPTS: Readonly<Record<string, NpcScript>> = {
  // ================================================================ I · ĐỒNG SAU GẶT
  npc_rom: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Tôi đang bện con mới. Con này có cả miệng cười. Quạ nó cười lại.'] },
      { when: champ('01-dawn-meadow'), lines: ['Nó nằm xuống rồi hả. Nằm là phải. Đứng mấy mùa, chân rơm cũng mỏi.'] },
      { when: NIGHT, lines: ['Đêm nghe mõ thì đừng sợ. Nó gõ cho đỡ buồn.'] },
      { lines: ['Tôi bện nó, nó đứng, tôi ngồi. Thế là công bằng.', 'Giờ nó đứng trong kho, gõ mõ suốt. Không biết gõ cho ai.'] },
    ],
    topics: [
      {
        id: 'rom_seal', textVi: 'Ấn Lửa là cái gì hả ông?',
        lines: ['Là con dấu đất nung. Tối vun tro, úp dấu lên, than ngủ. Sáng xoay dấu ra, than dậy.', 'Đài lửa của cô Mạ bị vùi đúng kiểu ấy. Phải đúng con dấu ấy mới mở.'],
        replies: [
          { id: 'rom_s1', textVi: 'Sao cô Mạ không giữ?', lines: ['Cô ấy biết mình sắp quên. Người sắp quên thì gửi đồ cho ai không biết quên.', 'Bù nhìn làm gì có đầu mà quên.'] },
          { id: 'rom_s2', textVi: 'Chúng tôi sẽ xin lại nhẹ nhàng.', lines: ['Nó tưởng ai cũng là quạ. Nhưng thôi, cứ thử nhẹ nhàng trước.'] },
        ],
      },
      {
        id: 'rom_tune', textVi: 'Nó gõ mõ nghĩa là gì?', when: { notChampion: '01-dawn-meadow-dungeon_champion' },
        lines: ['Ngày xưa mõ gõ gì thì thợ gặt làm nấy. *Làm đúng thứ tự thì nó nghe.* Làm sai nó tưởng mình là quạ.', 'Nhớ lấy. Vào kho sẽ cần.'],
      },
      { id: 'rom_after', textVi: 'Ông có buồn không?', when: champ('01-dawn-meadow'), lines: ['Buồn gì. Rơm cũ thì lót chuồng, bón ruộng. Mùa sau lại là rơm.'] },
    ],
    bye: 'Đi men bờ ruộng cho khô giày.',
  },
  npc_ngong: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Cưng ơi! Đàn ngỗng đẻ rồi! Đặt tên con đầu là Miran. Nó chạy hơi chậm nhưng không quay đầu!'] },
      { when: { questDone: 'z1_geese' }, lines: ['Cưng! Trứng cưng tìm nở rồi! Nở hết! Giờ chị chạy theo chúng nó rách cả guốc!'] },
      { lines: ['Cưng có thấy con ngỗng nào không? Trắng, cổ dài, nết xấu.'] },
    ],
    topics: [
      {
        id: 'ngong_why', textVi: 'Sao ngỗng lại bỏ chạy?',
        lines: ['Tại cái mõ! Cứ gõ một hồi là chúng tưởng có quạ, ùa đi trốn.', 'Ngỗng mà sợ quạ. Cưng nói xem có tức không.'],
        replies: [
          { id: 'ngong_w1', textVi: 'Ngỗng khôn đấy chị.', lines: ['Khôn cái gì! Trốn vào hòm rồi ngủ quên trong đó!'] },
          { id: 'ngong_w2', textVi: 'Để tôi nghe thử tiếng mõ.', lines: ['Nghe thì nghe, đừng làm theo nha cưng. À mà làm theo đi. Chị thấy nó hiền hẳn khi có người làm theo.'] },
        ],
      },
      { id: 'ngong_ma', textVi: 'Chị biết Mạ không?', lines: ['Biết chứ! Bạn đào củ với chị! Nấu cơm dở nhất đội, mà ai ốm nó cũng bưng cháo tới tận giường.'] },
    ],
    bye: 'Thấy ngỗng thì lùa về đây nha cưng!',
  },
  npc_cuoc: {
    greet: [
      { when: { flag: ['grain', 'sow'] }, lines: ['Mương thông. Thóc gieo rồi. Còn nghìn nhát nữa là xong mùa.'] },
      { when: { questDone: 'z1_ditch' }, lines: ['Nước chảy. Một nhát cũng không thừa.'] },
      { lines: ['Mương này sáu trăm nhát. Tôi cuốc ba trăm. Còn lại cạn.'] },
    ],
    topics: [
      { id: 'cuoc_mill', textVi: 'Nước chảy đi đâu?', lines: ['Xuống kho. Trong kho có cối nước, cửa nước. Kẹt hết.', 'Tôi chỉ biết cuốc. Mấy cái máy ấy phải người biết nghĩ.'] },
      {
        id: 'cuoc_talk', textVi: 'Anh ít nói nhỉ.', lines: ['Ừ.'],
        replies: [
          { id: 'cuoc_t1', textVi: 'Tôi cũng vậy.', lines: ['Ừ.', '~Hai người đứng nhìn con mương một lúc, rất hợp nhau.'] },
          { id: 'cuoc_t2', textVi: 'Để Karen nói giúp.', lines: ['@celine_prism|Anh ơi đất ở đây ba màu liền! Anh nhìn lớp thứ hai kìa!', 'Ừ. Lớp ấy giữ nước tốt. Cô nhìn được đấy.'] },
        ],
      },
    ],
    bye: 'Ừ.',
  },
  npc_vua: {
    greet: [
      { when: { flag: ['grain', 'eat'] }, lines: ['Kho vơi một nửa. Đếm nhanh hơn hẳn. Lạ, tôi lại ngủ được.'] },
      { when: { flag: ['grain', 'sow'] }, lines: ['Phòng trong cùng trống rồi. Thóc ra ruộng cả. Tôi đếm mầm vậy.'] },
      { when: champ('01-dawn-meadow'), lines: ['Hết tiếng mõ. Tôi đếm nhầm hai lần vì yên quá.'] },
      { lines: ['Một vạn chín nghìn hai trăm bốn… Anh làm tôi quên. Thôi. Một. Hai.'] },
    ],
    topics: [
      {
        id: 'vua_count', textVi: 'Ông đếm thóc làm gì?',
        lines: ['Cô Mạ dặn: giữ cho đủ. Không đếm sao biết đủ.', 'Cô ấy đói run mà không xin thêm hạt nào. Tôi nợ cô ấy một con số đúng.'],
        replies: [
          { id: 'vua_c1', textVi: 'Con số ấy là bao nhiêu?', lines: ['Chưa đếm xong. Năm năm nay toàn có người vào hỏi.'] },
          { id: 'vua_c2', textVi: 'Ông nghỉ tay ăn khoai đi.', lines: ['…Khoai thì không phải đếm. Cảm ơn.'] },
        ],
      },
      { id: 'vua_scare', textVi: 'Con bù nhìn vào đây khi nào?', lines: ['Đêm Triều Sao. Tự đi vào. Ôm cái ấn trong ngực, đứng giữa kho, gõ mõ.', 'Nó canh thóc. Tôi canh nó. Chúng tôi chưa nói với nhau câu nào.'] },
    ],
    bye: 'Một. Hai. Ba. Khép cửa hộ tôi. Bốn.',
  },

  // ================================================================ II · SÔNG BĂNG NỨT
  npc_xe: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Con Hai đẻ rồi. Sáu con. Đặt tên từ Bảy tới Mười Hai cho khỏi nhầm.'] },
      { when: champ('02-everfrost-peaks'), lines: ['Trạm mở cửa rồi! Con Ba sủa mừng tới khản tiếng.'] },
      { when: NIGHT, lines: ['Đêm đừng đi trên băng. Nó cũng phải ngủ chứ.'] },
      { lines: ['Đừng nhìn con Tư. Nó ngượng. Con Một kéo, con Hai chửi, con Ba ăn. Đội tôi đủ cả.'] },
    ],
    topics: [
      {
        id: 'xe_ice', textVi: 'Đi trên băng thế nào cho an toàn?',
        lines: ['Nghe. Băng kêu "tách" là chào. Kêu "rắc" là đuổi. Kêu "ùm" thì thôi, gặp nhau dưới ấy.'],
        replies: [
          { id: 'xe_i1', textVi: 'Anh từng nghe "ùm" chưa?', lines: ['Một lần. Nên giờ có sáu con, hồi trước bảy.'] },
          { id: 'xe_i2', textVi: 'Chó của anh biết nghe không?', lines: ['Biết hơn tôi. Con Năm dừng là tôi dừng. Con Năm chưa sai bao giờ.'] },
        ],
      },
      { id: 'xe_post', textVi: 'Anh vẫn chở thư à?', lines: ['Chở tới cửa trạm. Cửa đóng. Để đó. Sáng ra thư vào trong mà cửa vẫn đóng.', 'Ông trưởng trạm làm việc ban đêm. Tôi chưa thấy mặt, chỉ thấy dấu ủng.'] },
    ],
    bye: 'Chân bước nhẹ, bụng ăn no.',
  },
  npc_gung: {
    greet: [
      { when: { flag: 'ending' }, lines: ['Vọng mới đặt tám gói. Buộc tám nút. Tôi không hỏi. Tôi cười một mình.'] },
      { when: { boss: 'boreal_chevalier' }, lines: ['Anh Bạch xuống ngựa rồi à. Gừng để lâu mới cay. Người cũng thế.'] },
      { lines: ['Ăn một lát. Cay không? Cay là còn sống.'] },
    ],
    topics: [
      { id: 'gung_bach', textVi: 'Cô biết anh Bạch?', lines: ['Khách quen. Mua gói nào cũng bắt buộc lạt, thắt nút đếm ngày về nhà.', 'Hôm ấy anh mua gói thứ tám, bảo: "Mai em thắt nút cuối." Tôi còn để phần cái nút ấy.'] },
      {
        id: 'gung_vong', textVi: 'Cô có thăm chị Vọng không?',
        lines: ['Có. Đem gừng lên. Nó cầm, không ăn. Nó bảo ăn thì hết, hết thì phải đợi gói khác.'],
        replies: [
          { id: 'gung_v1', textVi: 'Nhờ cô cứ đem lên.', lines: ['Đem chứ. Tôi có nó là bạn chứ có mỗi gừng đâu.'] },
          { id: 'gung_v2', textVi: 'Gói dưới yên ngựa vẫn còn.', lines: ['Vẫn… Trời. Vậy là anh ấy chưa ăn. Anh ấy để dành cho nó thật.'] },
        ],
      },
    ],
    bye: 'Ngậm lát này đi đường. Đừng nhai, phí.',
  },
  npc_cong: {
    greet: [
      { when: { questDone: 'z2_ice' }, lines: ['Băng hết kêu đau rồi ạ! Giờ nó kêu như đang gãi lưng!'] },
      { lines: ['S-s-suỵt. Anh nghe không? Băng đang nói.'] },
    ],
    topics: [
      {
        id: 'cong_hear', textVi: 'Băng nói gì?',
        lines: ['Nó bảo dưới trạm có máy kẹt. Cửa kẹt, đèn kẹt, kẹt cả nước. Nên nó nứt.', 'Em kể mà người lớn bảo em s-sốt.'],
        replies: [
          { id: 'cong_h1', textVi: 'Anh tin em.', lines: ['Thật ạ? V-vậy anh xuống gỡ giúp nó nha!'] },
          { id: 'cong_h2', textVi: 'Em có đang sốt không?', lines: ['…Hơi hơi ạ.', '@celine_prism|Đội cái mũ của chị này. Sốt thì sốt, tai em vẫn thính nhất ở đây.'] },
        ],
      },
      { id: 'cong_horse', textVi: 'Em có nghe vó ngựa không?', when: { notBoss: 'boreal_chevalier' }, lines: ['Có. Đêm nào cũng tới c-cửa trạm, đứng một lát, rồi quay đi. Con ngựa thở dài.'] },
    ],
    bye: 'Đi n-nhẹ nha anh!',
  },
  npc_tem: {
    greet: [
      { when: { flag: ['mail', 'deliver'] }, lines: ['Mời xếp hàng. Hôm nay có bảy người tới nhận thư. Ba người khóc. Đúng quy trình.'] },
      { when: { flag: ['mail', 'burn'] }, lines: ['Ngăn trống. Ấm. Tôi chưa biết làm gì với hai bàn tay.'] },
      { when: champ('02-everfrost-peaks'), lines: ['Trưởng trạm cho phép đóng cửa. Lần đầu. Tôi đóng thử. Nó kêu hay lắm.'] },
      { lines: ['Mời xếp hàng. Có mỗi anh thì cũng xếp.'] },
    ],
    topics: [
      {
        id: 'tem_boss', textVi: 'Trưởng trạm là người thế nào?',
        lines: ['Công bằng tới phát sợ. Chia chín túi lửa, cân từng hòn than. Tám xóm ký rồi.', 'Còn một chữ ký. Chưa có chữ ký thì chưa xong. Chưa xong thì không ngủ.'],
      },
      {
        id: 'tem_fight', textVi: 'Gặp ông ấy phải lưu ý gì?', when: { notChampion: '02-everfrost-peaks-dungeon_champion' },
        lines: ['Ông ấy ghét chuyện người no người đói. *Trong đoàn mà kẻ khoẻ kẻ kiệt, ông ấy nổi giận.* Giữ cho máu cả đoàn ngang nhau.'],
      },
      {
        id: 'tem_sort', textVi: 'Bác phân thư cho ai?', lines: ['Cho người đang ngủ. Tôi xếp theo tên. Tên nào cũng có ngăn.'],
        replies: [
          { id: 'tem_s1', textVi: 'Có thư của nhà tôi không?', lines: ['Họ tên? …Lò Cũ? Có một bức. "Gửi nhà nhóm bếp sớm nhất." Không ghi tên. Ai cũng quên tên thì phải.', '@gustave_blade|Nhà tôi đấy.'] },
          { id: 'tem_s2', textVi: 'Bác làm việc giỏi lắm.', lines: ['Xin ghi vào sổ góp ý. Trang khen còn trắng.'] },
        ],
      },
    ],
    bye: 'Người tiếp theo. À, không có. Mời anh về.',
  },

  // ================================================================ III · CHỢ CÁT
  npc_bot: {
    greet: [
      { when: { boss: 'chronos_khepri' }, lines: ['Hôm nay tôi bán ế! Ế ba cái! Vui quá, ế là có ngày mai để bán tiếp!'] },
      { when: champ('03-sunken-dunes'), lines: ['Mùi cơm trong cung đổi rồi. Bớt khê. Tôi ngửi là biết.'] },
      { lines: ['Bánh nóng đây! …Câu này tôi vừa nói chưa nhỉ?'] },
    ],
    topics: [
      { id: 'bot_loop', textVi: 'Dì biết mình bị lặp à?', lines: ['Tay biết. Nặn cái bánh thứ bốn trăm là tay nó thở dài trước.', 'Nhưng khách đói thì đói thật. Đói lần thứ bốn nghìn vẫn là đói.'] },
      {
        id: 'bot_debt', textVi: 'Ông Khê nợ dì bánh à?', lines: ['Sáu cái cho sáu đứa. Mai trả.', 'Chưa có mai thì chưa phải nợ xấu.'],
        replies: [
          { id: 'bot_d1', textVi: 'Chúng tôi trả thay.', lines: ['Cất tiền đi. Tôi chờ ông ấy tự trả. Trả được là khoẻ lại rồi.'] },
          { id: 'bot_d2', textVi: 'Sáu đứa nhỏ ra sao?', lines: ['Năm đứa ăn ngay. Thằng út cất đi nửa cái, để dành cho bố.'] },
        ],
      },
    ],
    bye: 'Bánh nóng đây! …Ơ, câu này quen.',
  },
  npc_can: {
    greet: [
      { when: { questDone: 'z3_weight' }, lines: ['Cân thăng bằng. Lòng tôi cũng bớt nửa lạng.'] },
      { lines: ['Đứng lên cân đi. Nặng mấy cũng được, miễn là thật.'] },
    ],
    topics: [
      {
        id: 'can_true', textVi: 'Cân ở đây có đúng không?', lines: ['Cát rơi ngược, nên sáng cân nhẹ, chiều cân nặng. Tôi cộng hai lần chia đôi.', 'Người ta cũng nên cân như thế. Cân lúc vui, cân lúc buồn, chia đôi.'],
        replies: [
          { id: 'can_t1', textVi: 'Ông cân thử Park xem.', lines: ['@bastian_aegis|Cái khiên tính riêng nhé.', 'Không. Cái khiên là một nửa của ông rồi.'] },
          { id: 'can_t2', textVi: 'Ông cân được nỗi buồn không?', lines: ['Cân được. Đặt lên thì kim không nhích. Nhấc lên thì vai lệch.'] },
        ],
      },
      { id: 'can_pot', textVi: 'Bếp trong cung có gì lạ?', when: { notChampion: '03-sunken-dunes-dungeon_champion' }, lines: ['Cái nồi. Nhìn bọt. *Bọt mấy cái, bà bếp quật mấy muôi.* Muốn bớt muôi thì hớt bọt: đánh nhiều nhát nhỏ, đừng đánh một nhát to.'] },
    ],
    bye: 'Đi nhẹ. Về nặng. Cho đáng chuyến.',
  },
  npc_ri: {
    greet: [
      { when: { boss: 'chronos_khepri' }, lines: ['Cháu bảo rồi mà! Hôm nay có con chim mới! Cháu chưa thấy nó bao giờ!'] },
      { when: { questDone: 'z3_tomorrow' }, lines: ['Cháu thức chờ sáng rồi. Nó màu hồng. Cháu tưởng màu vàng cơ.'] },
      { lines: ['Chú ơi ngày mai có thật không? Bố cháu bảo thật. Bà cháu bảo hết hàng.'] },
    ],
    topics: [
      { id: 'ri_tooth', textVi: 'Răng cửa của cháu đâu?', lines: ['Lung lay bốn nghìn hôm nay! Nó sắp rụng thì trời lật, nó lại chắc lại! Tức không!'] },
      {
        id: 'ri_out', textVi: 'Cháu muốn làm gì ngày mai?', lines: ['Cháu muốn rụng răng. Rồi cháu muốn biết ăn hết quả dưa thì có gì ở dưới.'],
        replies: [
          { id: 'ri_o1', textVi: 'Dưới đáy là vỏ dưa.', lines: ['Chú đừng nói trước! Để dành cho cháu!'] },
          { id: 'ri_o2', textVi: 'Chú hứa sẽ có ngày mai.', lines: ['Người lớn hay hứa. Nhưng chú hứa mà run tay, chắc là thật.'] },
        ],
      },
    ],
    bye: 'Mai gặp nha chú! Mai thật ấy!',
  },
  npc_vung: {
    greet: [
      { when: { flag: ['pot', 'share'] }, lines: ['Nồi sạch trơn. Chị bếp bảo cạo cả đáy. Chợ no rồi.'] },
      { when: { flag: ['pot', 'keep'] }, lines: ['Phần thằng út tôi ủ trong khăn. Vẫn ấm. Sờ thử mà xem.'] },
      { when: champ('03-sunken-dunes'), lines: ['Chị bếp ngồi xuống rồi. Chân sưng thế mà đứng bao lâu.'] },
      { lines: ['Suỵt. Cơm đang sôi. Ồn là cơm sống.'] },
    ],
    topics: [
      {
        id: 'vung_boss', textVi: 'Người nấu cơm là ai?', lines: ['Chị ruột ông Khê. Ông lật đồng hồ, chị vo gạo. Hai chị em không ai bảo ai dừng.', 'Ấn của đài lửa, ông Khê gửi chị. Chị lót dưới nồi cho cơm khỏi nguội.'],
        replies: [
          { id: 'vung_b1', textVi: 'Bà ấy có mệt không?', lines: ['Mệt. Nhưng nhấc cái nồi ra là thấy mặt đất trống. Chị sợ chỗ trống ấy.'] },
          { id: 'vung_b2', textVi: 'Cô phụ bếp bao lâu rồi?', lines: ['Một bữa. Bữa này dài.'] },
        ],
      },
      { id: 'vung_stove', textVi: 'Sao các bếp kia nguội?', lines: ['Máy dẫn lửa kẹt. Ba bếp nguội thì dồn hết việc cho một bếp. Chị ấy gánh cả cung là vì thế.'] },
    ],
    bye: 'Đóng vung nhẹ tay. Cảm ơn.',
  },

  // ================================================================ IV · NGHĨA ĐỊA TÀU
  npc_buom: {
    greet: [
      { when: { flag: ['anchor', 'raise'] }, lines: ['Tàu Cả về bến bằng cánh buồm tôi vá. Đường kim xiêu mà gió vẫn ăn.'] },
      { when: { flag: ['anchor', 'stay'] }, lines: ['Tôi vá thêm chăn cho khoang tàu. Có lửa rồi, chăn ấm gấp đôi.'] },
      { when: { questDone: 'z4_sail' }, lines: ['Xỏ kim hộ tôi sợi nữa. Mắt tôi nhìn xa thì được, nhìn gần toàn thấy chồng.'] },
      { lines: ['Ngồi đây xỏ kim cho tôi. Trẻ thì xỏ, già thì vá.'] },
    ],
    topics: [
      { id: 'buom_who', textVi: 'Bà vá buồm cho tàu nào?', lines: ['Tàu Cả. Nó ra khơi một trăm lẻ ba người. Tôi đếm áo.', 'Chồng tôi trong số ấy. Ông ấy mặc áo rách vai. Tôi bảo để tôi vá, ông bảo về rồi vá.'] },
      {
        id: 'buom_vinh', textVi: 'Bà có thân với bà Vịnh không?', lines: ['Hàng xóm. Giận nhau từ đêm bão. Tôi trách đèn, bà ấy trách tàu.'],
        replies: [
          { id: 'buom_v1', textVi: 'Đêm ấy đèn vẫn sáng.', lines: ['Tôi biết. Tôi nhìn thấy mà. Tôi trách vì không trách thì khóc.'] },
          { id: 'buom_v2', textVi: 'Giờ hai bà còn giận không?', lines: ['Mai tôi đem cho bà ấy cái khăn vá. Không nói gì. Bà ấy hiểu.'] },
        ],
      },
    ],
    bye: 'Đi đi. Áo rách thì ghé.',
  },
  npc_moc: {
    greet: [
      { when: { questDone: 'z4_bottles' }, lines: ['Chai nhặt hết rồi. Tự dưng thấy rảnh. Khó chịu.'] },
      { lines: ['Đứng xa ra. Dẫm vỡ chai của lão bây giờ.'] },
    ],
    topics: [
      {
        id: 'moc_why', textVi: 'Lão nhặt chai làm gì?', lines: ['Trong chai có thư. Thư gửi "ai nhặt được". Lão nhặt được. Vậy là gửi lão.'],
        replies: [
          { id: 'moc_w1', textVi: 'Lão có trả lời không?', lines: ['Trả lời chứ. Viết, nút lại, ném. Không biết trôi đi đâu. Kệ.'] },
          { id: 'moc_w2', textVi: 'Lão đọc thư người ta à?', lines: ['Không đọc thì ai đọc? Cá à?'] },
        ],
      },
      { id: 'moc_ship', textVi: 'Tàu Cả ở đâu?', lines: ['Cái bóng to kia. Nó không chìm hẳn, không nổi hẳn. Neo nó bám đáy, dây căng như dây đàn.', 'Có người dưới ấy kéo lại. Đêm nghe tiếng xích.'] },
    ],
    bye: 'Đi. Coi chừng chai.',
  },
  npc_say: {
    greet: [
      { when: { questDone: 'z4_sick' }, lines: ['Em hết… ợ… hết sợ rồi. Còn say thôi.'] },
      { lines: ['Anh đứng yên được không… Anh mà lắc là em… ợ…'] },
    ],
    topics: [
      {
        id: 'say_why', textVi: 'Say sóng sao còn ra đây?', lines: ['Anh trai em câu mực giỏi nhất mũi Cụt. Em đi tìm anh. Em say từ bến.', 'Chân em đi trước, bụng em đi sau.'],
        replies: [
          { id: 'say_w1', textVi: 'Anh trai em tên gì?', lines: ['Nhà gọi là Câu. Mẹ em coi đèn. Em ở với dì từ bé, mẹ bận đèn lắm… ợ…', '@celine_prism|Con út của bà Vịnh…'] },
          { id: 'say_w2', textVi: 'Nhìn xa một điểm thì đỡ say.', lines: ['Em nhìn cái đèn của mẹ. Đỡ thật.'] },
        ],
      },
      { id: 'say_found', textVi: 'Anh trai em đang ngủ trên tàu Cả.', when: champ('04-abyssal-sanctum'), lines: ['Ngủ á? Không phải chết ạ?', 'Anh ấy ngủ xấu lắm. Hay thò chân ra ngoài chăn. Anh đắp giúp em nha.'] },
    ],
    bye: 'Đi… ợ… đi cẩn thận.',
  },
  npc_lai: {
    greet: [
      { when: { flag: ['anchor', 'raise'] }, lines: ['Bánh lái nhẹ tay rồi. Một trăm lẻ bốn người, thẳng hướng đèn.'] },
      { when: { flag: ['anchor', 'stay'] }, lines: ['Tàu đứng yên. Khoang có lửa. Tôi lái cho họ một giấc ngủ êm.'] },
      { when: champ('04-abyssal-sanctum'), lines: ['Thuyền trưởng buông xích. Lâu lắm rồi bánh lái mới hết ghì.'] },
      { lines: ['Giữ hướng đèn! Giữ! …À, khách. Xin lỗi. Tôi quen miệng.'] },
    ],
    topics: [
      { id: 'lai_captain', textVi: 'Thuyền trưởng đang làm gì?', lines: ['Kéo neo bằng tay. Bỏ ra thì tàu trôi, trôi thì mất hướng đèn.', 'Ngài hứa với bà coi đèn: giữ cái ấn tới khi sóng yên. Sóng trong đầu ngài chưa yên.'] },
      { id: 'lai_chain', textVi: 'Gặp ngài phải làm sao?', when: { notChampion: '04-abyssal-sanctum-dungeon_champion' }, lines: ['Ngài và cái neo là hai đầu một sợi xích. *Mòn lệch là đứt, đứt là nổi giận.* Đánh cho hai bên mòn đều nhau.'] },
      {
        id: 'lai_you', textVi: 'Còn anh, anh ngủ hay thức?', lines: ['Tay tôi ngủ cùng mọi người dưới khoang. Phần còn thức là phần nhớ hướng.'],
        replies: [
          { id: 'lai_y1', textVi: 'Nghỉ đi, chúng tôi giữ hướng cho.', lines: ['Nghe được câu ấy là mỏi hẳn cả người. Cảm ơn.'] },
          { id: 'lai_y2', textVi: 'Vợ anh tên gì?', lines: ['Cô vá buồm. Áo tôi rách vai. Tôi bảo về rồi vá.', '@celine_prism|Bà Buồm! Bà ấy đang đợi vá cái áo ấy đấy.', 'Vậy thì phải giữ cho tàu về được. Áo rách không để lâu được.'] },
        ],
      },
    ],
    bye: 'Giữ hướng đèn!',
  },

  // ================================================================ V · ĐỒNG TRO
  npc_muoi: {
    greet: [
      { when: { questDone: 'z5_soot' }, lines: ['Mẻ này không khói! Chú ngửi đi! Không có gì để ngửi luôn!'] },
      { lines: ['Đừng bước vào vòng đất! Than đang chờ! Chú đạp là nó giật mình!'] },
    ],
    topics: [
      {
        id: 'muoi_coal', textVi: 'Cháu đốt than một mình à?', lines: ['Dạ. Bố cháu dạy: lửa to ai cũng đốt được. Lửa nhỏ mới khó.'],
        replies: [
          { id: 'muoi_c1', textVi: 'Bố cháu đâu?', lines: ['Ngủ. Cháu canh lò cho bố. Dậy mà thấy lò tắt là bố buồn.'] },
          { id: 'muoi_c2', textVi: 'Mặt cháu toàn muội.', lines: ['Tên cháu là Muội mà! Rửa sạch là mất tên!'] },
        ],
      },
      { id: 'muoi_than', textVi: 'Cháu có biết bé Than không?', lines: ['Đứa nhặt than ở Lò Cũ á? Than nó nhặt là than cháu đốt đấy! Bảo nó cháu chào!'] },
    ],
    bye: 'Bước vòng qua kia nha chú!',
  },
  npc_han: {
    greet: [
      { when: { flag: ['order', 'melt'] }, lines: ['Bộ giáp lớn thành bốn chục lưỡi cày. Mỗi nhà làng Vãi một lưỡi. Hàn cả đời, mẻ ấy đẹp nhất.'] },
      { when: { flag: ['order', 'read'] }, lines: ['Tôi đóng khung tờ lệnh rồi. Treo cổng làng Vãi. Nặng, mà phải treo.'] },
      { when: { questDone: 'z5_armor' }, lines: ['Mối hàn của tôi có sẹo. Sẹo thì mới chắc.'] },
      { lines: ['Giáp rách đưa đây. Người rách thì ngồi xuống đã.'] },
    ],
    topics: [
      { id: 'han_work', textVi: 'Bác vá giáp cho ai?', lines: ['Cho lính trốn về. Họ muốn đổi giáp lấy cuốc. Tôi đổi.', 'Có người bỏ giáp lại mà vai vẫn gù như đang mặc.'] },
      {
        id: 'han_captain', textVi: 'Bác biết bộ giáp trong kho không?', when: { notChampion: '05-cinder-caldera-dungeon_champion' },
        lines: ['Giáp đội trưởng. Người thì đi lâu rồi, giáp ở lại canh hòn than.', 'Nó *chuyền than* sang người. Ai vừa ra đòn thì than nằm ở người ấy, để lâu là nổ. Chuyền qua chuyền lại cho khéo.'],
        replies: [{ id: 'han_c1', textVi: 'Nghe như chuyện chuyền tội.', lines: ['Đúng thế đấy. Hồi ấy cũng chuyền. Lệnh trên chuyền xuống, dưới chuyền ra cổng, cổng thì đứng im.', '@bastian_aegis|…Ta đứng im.'] }],
      },
    ],
    bye: 'Đi vững. Vai thả lỏng ra.',
  },
  npc_nep: {
    greet: [
      { when: { flag: ['nep', 'listen'] }, lines: ['Ông khiên to đấy à. Hôm nọ ông ngồi nghe hết. Cơm nếp đây, ngồi xuống.'] },
      { when: { flag: ['nep', 'sorry'] }, lines: ['Ông xin lỗi rồi. Tôi nghe rồi. Giờ ông gánh nước hộ tôi.'] },
      { lines: ['Cây khiên kia tôi biết. Đứng đó. Đừng tới gần ruộng.'] },
    ],
    topics: [
      { id: 'nep_rice', textVi: 'Ruộng này bà trồng?', lines: ['Trồng. Đất cháy bón tốt. Tức thế đấy. Cái thứ phá mình lại nuôi mình.'] },
      { id: 'nep_plough', textVi: 'Nắm thóc trên cái cày là của bà?', lines: ['Năm nào cũng có người nhờ tôi đặt hộ. Người ấy gửi tiền, không gửi mặt.', 'Tôi nhận tiền, đặt thóc. Thóc thì không có lỗi.'] },
      { id: 'nep_after', textVi: 'Bà có tha được không?', when: { questDone: 'z5_rice' }, lines: ['Tha thì tha từng hôm. Hôm nay tha. Mai tính.'] },
    ],
    bye: 'Đi vòng bờ. Đừng dẫm mạ.',
  },
  npc_khoa: {
    greet: [
      { when: champ('05-cinder-caldera'), lines: ['Cửa trong mở rồi. Tôi còn một chùm chìa mà không còn gì để khoá.'] },
      { lines: ['Chìa này… không phải. Chìa này… cũng không. Chờ tôi chút.'] },
    ],
    topics: [
      {
        id: 'khoa_why', textVi: 'Ông khoá kho làm gì?', lines: ['Thầy Đúc bảo khoá. Trong kho có hòn than. Thầy không nỡ dập, không dám mở.', 'Tôi khoá kỹ quá, giờ chính tôi cũng không nhớ chìa nào.'],
        replies: [
          { id: 'khoa_w1', textVi: 'Để chúng tôi tìm cách mở.', lines: ['Cửa kho mở bằng máy chứ không bằng chìa. Chìa để tôi cầm cho vững bụng.'] },
          { id: 'khoa_w2', textVi: 'Ông sợ hòn than à?', lines: ['Ai cầm nó cũng thấy mặt mình đỏ. Tôi nhìn một lần. Đủ.'] },
        ],
      },
      { id: 'khoa_hook', textVi: 'Hai mươi ba cái móc là gì?', lines: ['Mỗi người lính một cái. Trả giáp thì móc trống, đi đâu không biết. Riêng bộ lớn thì tự đi.'] },
    ],
    bye: 'Chìa này… thôi, để mai.',
  },

  // ================================================================ VI · DỐC ĐOM ĐÓM
  npc_goi: {
    greet: [
      { when: { boss: 'nocturne_weaver' }, lines: ['Gối hôm nay tôi nhồi cứng. Để chúng nó dậy sớm.'] },
      { when: { questDone: 'z6_pillow' }, lines: ['Hai mươi chín cái gối, đủ rồi. Thơm mùi cỏ. Cảm ơn cậu.'] },
      { lines: ['Mềm quá thì ngủ mãi, cứng quá thì ngủ không được. Nghề tôi khó lắm chứ.'] },
    ],
    topics: [
      {
        id: 'goi_kids', textVi: 'Bà nhồi gối cho ai?', lines: ['Cho hai mươi chín đứa xóm Trăng. Cô Tơ ru, tôi kê đầu.', 'Hồi đầu tôi mừng: trẻ ngủ ngoan. Giờ tôi thay gối mà đầu chúng nó không buồn cựa.'],
        replies: [
          { id: 'goi_k1', textVi: 'Bà có ngủ không?', lines: ['Ngủ ngồi. Gối nhà mình nhồi mà không dám nằm.'] },
          { id: 'goi_k2', textVi: 'Chúng tôi sẽ gọi chúng dậy.', lines: ['Gọi khẽ. Đứa đầu hàng hay giật mình.'] },
        ],
      },
      { id: 'goi_bear', textVi: 'Con gấu vải ở đâu ra?', when: { notChampion: '06-nocturne-veil-dungeon_champion' }, lines: ['Cô Tơ khâu. Vải áo cả xóm. Trong mơ nó lớn bằng cái nhà.', 'Đánh nó bằng thứ gì nhiều thì *nó vá dày chỗ ấy*. Phải đổi món luôn tay.'] },
    ],
    bye: 'Đừng ngáp. Lây đấy.',
  },
  npc_the: {
    greet: [
      { when: { questDone: 'z6_cards' }, lines: ['Đủ bộ rồi! Em xếp thẻ của Mơ lên trên cùng.'] },
      { lines: ['Đổi không? Em có thẻ "bay qua ao", thẻ "không mặc quần đi học", thẻ "bánh to bằng cái giường".'] },
    ],
    topics: [
      {
        id: 'the_awake', textVi: 'Sao em không ngủ?', lines: ['Em đổi giấc mơ cuối cùng lấy cái kẹo rồi. Hết mơ để ngủ.', 'Kẹo ngon. Nhưng hơi tiếc.'],
        replies: [
          { id: 'the_a1', textVi: 'Em mơ gì?', lines: ['Mơ có mẹ. Luật cấm đổi thẻ ấy. Em đổi lậu. Đừng mách cô Tơ.'] },
          { id: 'the_a2', textVi: 'Để anh vẽ cho em thẻ khác.', lines: ['@celine_prism|Đưa chị! Mẹ em hay mặc áo màu gì?', 'Màu… màu lá chuối non.', '~Karen vẽ. Thẻ cầm tối đó em ngủ được nửa giờ.'] },
        ],
      },
      { id: 'the_mo', textVi: 'Em biết bé Mơ không?', lines: ['Bạn thân! Nó chơi thẻ siêu dở. Nó toàn cho luôn, không đổi.'] },
    ],
    bye: 'Nhặt được thẻ thì trả em nha!',
  },
  npc_chuong: {
    greet: [
      { when: { boss: 'nocturne_weaver' }, lines: ['Giờ Dần tôi gõ ba tiếng. Cả xóm chửi. Tôi nghe mà rưng rưng.'] },
      { when: { questDone: 'z6_bell' }, lines: ['Tôi gõ được giờ Sửu rồi. Còn giờ Dần, đợi cô Tơ.'] },
      { lines: ['Giờ Tý gõ một. Giờ Sửu gõ hai. Giờ Dần… Giờ Dần cấm.'] },
    ],
    topics: [
      { id: 'chuong_who', textVi: 'Ai cấm giờ Dần?', lines: ['Cô Tơ. Buộc dùi bằng tơ. Tôi cởi được chứ. Nhưng cô ấy nhìn tôi, tôi lại thôi.'] },
      {
        id: 'chuong_sleep', textVi: 'Anh thức bằng cách nào?', lines: ['Đếm nhịp chuông. Người gõ giờ mà ngủ thì đêm không biết đường hết.'],
        replies: [
          { id: 'chuong_s1', textVi: 'Anh gõ thay cả xóm thức đấy.', lines: ['Nói thế thì tôi gõ thêm mười năm cũng được.'] },
          { id: 'chuong_s2', textVi: 'Tôi gác hộ anh một đêm.', lines: ['Nếu anh ngủ ở lửa trại ngoài dốc này lúc đêm, anh sẽ nghe tôi gõ. Có người nghe là đỡ mỏi.'] },
        ],
      },
    ],
    bye: 'Boong. Nhẹ thôi. Boong.',
  },
  npc_men: {
    greet: [
      { when: { flag: ['bear', 'mo'] }, lines: ['Mơ ôm gấu ngủ, chân gác lên đầu gấu. Gấu chịu.'] },
      { when: { flag: ['bear', 'to'] }, lines: ['Cô Tơ ôm gấu rồi ngủ luôn. Lần đầu tụi em thấy cô ngáy.'] },
      { when: champ('06-nocturne-veil'), lines: ['Gấu nhỏ lại rồi. Ôm vừa tay. Hồi nó to tụi em hơi sợ.'] },
      { lines: ['Anh đang mơ em, hay em đang mơ anh? Ai mơ thì người đó kể trước.'] },
    ],
    topics: [
      { id: 'men_where', textVi: 'Đây là đâu?', lines: ['Dưới gốc cây, trong nhà ngủ, trong giấc mơ. Ba chỗ chồng lên nhau. Đi cửa nào cũng ra cửa khác.'] },
      {
        id: 'men_wake', textVi: 'Em có muốn dậy không?', lines: ['Muốn. Trong mơ ăn mãi mà không no.'],
        replies: [
          { id: 'men_w1', textVi: 'Dậy thì rét đấy.', lines: ['Rét thì đắp. Em tên là Mền mà.'] },
          { id: 'men_w2', textVi: 'Anh sẽ nhen đài lửa.', lines: ['Vậy anh xin gấu cái ấn. Nó ngoan lắm, chỉ là nó hứa với cô Tơ rồi.'] },
        ],
      },
    ],
    bye: 'Đi ra nhớ đừng đóng cửa. Để mơ nó thoáng.',
  },

  // ================================================================ VII · DỐC TIẾNG VỌNG
  npc_vang: {
    greet: [
      { when: { flag: ['ending', 'release'] }, lines: ['Dốc im rồi. Tôi hét một câu, nghe đúng một câu. Lạ tai.'] },
      { when: { questDone: 'z7_echo' }, lines: ['Vách đọc câu chào xong thì nghỉ. Nghe nhẹ cả sườn núi.'] },
      { lines: ['Đừng hét. Dốc này trả lời cả những câu anh chưa kịp hỏi.'] },
    ],
    topics: [
      { id: 'vang_study', textVi: 'Anh học gì ở Tuyền?', lines: ['Đo tiếng vang. Tiếng người vui dội ba lần. Tiếng người nhớ dội mãi.', 'Thầy bảo tôi ghi số thôi, đừng khóc. Tôi ghi số rất nhoè.'] },
      {
        id: 'vang_tower', textVi: 'Cái tháp trên kia là gì?', lines: ['Tháp chuông. Có cây đèn của cô Seraphina đi tuần. Đèn không có người cầm.'],
        replies: [
          { id: 'vang_t1', textVi: 'Làm sao cho đèn nghỉ?', lines: ['Đèn có bảy tim, mỗi tim nhớ một việc. *Làm cho nó thấy đủ bảy việc khác nhau* là nó nguội. Làm đi làm lại một việc thì nó càng nóng.'] },
          { id: 'vang_t2', textVi: 'Nó có ác không?', lines: ['Nó là cái đèn. Nó được dặn đừng tắt. Nó ngoan quá thôi.'] },
        ],
      },
    ],
    bye: 'Đi khẽ. Khẽ. Khẽ…',
  },
  npc_khan: {
    greet: [
      { when: { questDone: 'z7_voice' }, lines: ['Nghe… được… không? Được rồi. Tôi nói được rồi. Cảm ơn các cháu.'] },
      { lines: ['~Bà mở miệng. Không có tiếng. Bà chỉ vào cổ, rồi chỉ xuống chân núi.'] },
    ],
    topics: [
      { id: 'khan_what', textVi: 'Bà muốn nói gì?', when: { notQuestDone: 'z7_voice' }, lines: ['~Bà làm dấu: hai tay chụm lại, đưa lên má, rồi lắc đầu.', '@celine_prism|Không phải ngủ… Bà bảo bà *không* ngủ được?', '~Bà gật.'] },
      { id: 'khan_song', textVi: 'Bà kể chuyện đi.', when: { questDone: 'z7_voice' }, lines: ['Ngày xưa tôi bán rong, rao khản cả tiếng. Lên đây rồi quên mất mình rao gì.', 'Anh lính nhắc cho: "Ai cháo đỗ đây." Nghe xong nhớ ra cả nhà.'] },
    ],
    bye: '~Bà vẫy tay.',
  },
  npc_dem: {
    greet: [
      { when: { questDone: 'z7_count' }, lines: ['Mười một nghìn bốn trăm lẻ bảy! Đủ rồi! Em đi chơi đây!'] },
      { lines: ['Mười một nghìn bốn trăm linh năm, mười một nghìn bốn trăm linh sáu, mười một nghìn… Ơ, thừa một!'] },
    ],
    topics: [
      {
        id: 'dem_why', textVi: 'Em đếm làm gì?', lines: ['Chị Đèn đếm mỗi tối. Chị mệt, em đếm giúp. Mà em toàn ra thừa một người.'],
        replies: [
          { id: 'dem_w1', textVi: 'Hay em đếm cả mình?', lines: ['Em đếm mình rồi. Em số bảy nghìn hai.'] },
          { id: 'dem_w2', textVi: 'Em giỏi toán thật.', lines: ['Hồi còn ở nhà em đếm được tới củi thứ ba mươi. Hết củi nên nghỉ.'] },
        ],
      },
      { id: 'dem_night', textVi: 'Trên này có tối không?', lines: ['Không. Đèn sáng suốt. Em chưa ngáp lần nào. Em thèm ngáp.'] },
    ],
    bye: 'Một, hai, ba. Chào chú số bốn!',
  },
  npc_bac: {
    greet: [
      { when: { flag: ['lamp', 'lit'] }, lines: ['Đèn sáng một ngọn ở cửa tháp. Một thôi. Vừa đủ thấy bậc thềm.'] },
      { when: { flag: ['lamp', 'rest'] }, lines: ['Tháp tối. Tôi nhìn ra ngoài, thấy được sao. Sao thật.'] },
      { when: champ('07-aurora-zenith'), lines: ['Nó tắt rồi. Tôi se bấc cho nó cả đời mà chưa thấy nó ngủ.'] },
      { lines: ['Se bấc phải xoắn ngược tay. Xoắn xuôi thì cháy vội. Cháy vội như lão thì ở đây sớm quá.'] },
    ],
    topics: [
      {
        id: 'bac_who', textVi: 'Ông là người làng Lò Cũ?', lines: ['Phải. Se bấc cho con bé Đèn. Nó lên trời, đèn hết bấc, lão trèo theo.', 'Trèo bảy ngày. Lên tới nơi nó mắng lão một trận rồi đi đun nước cho lão ngâm chân.'],
        replies: [
          { id: 'bac_w1', textVi: 'Ông chưa ngủ à?', lines: ['Chưa. Lão còn sống nhăn. Nhưng xuống núi thì ai se bấc.'] },
          { id: 'bac_w2', textVi: 'Bà Nhen nhắc ông luôn.', lines: ['Con Nhen! Nó nợ lão hai cuộn chỉ từ năm bảy tuổi! Bảo nó lão chưa quên!'] },
        ],
      },
      { id: 'bac_lamp', textVi: 'Cây đèn ấy là sao?', when: { notChampion: '07-aurora-zenith-dungeon_champion' }, lines: ['Thầy Đúc rèn, lão se bấc, con bé thắp. Ba người cùng làm, không ai dạy nó cách tắt.', 'Ấn vùi lửa của đài thứ bảy ở ngay đế đèn. Nó che bằng chính nó.'] },
    ],
    bye: 'Xuống núi nhớ cầm cuộn bấc. Đường tối.',
  },

  // ================================================================ QUÁN QUÂN Ở LẠI HẦM SAU TRẬN
  npc_postmaster: {
    greet: [
      { when: { boss: 'boreal_chevalier' }, lines: ['Xóm chín ký rồi. Anh Bạch tự tay ký, muộn, chữ run. Hợp lệ.'] },
      { lines: ['Trạm nghỉ. Ta ngồi đây vì chưa quen nằm.'] },
    ],
    topics: [
      { id: 'pm_even', textVi: 'Sao ông cứ phải chia đều?', lines: ['Hồi bé nhà ta sáu anh em, một chăn. Ai cũng kéo. Sáng ra hai đứa ngoài rìa không dậy.', 'Từ đó ta cân mọi thứ.'] },
      {
        id: 'pm_sleep', textVi: 'Ông ngủ đi.', lines: ['Nội quy ghi: trưởng trạm ngủ sau cùng. Các vị còn thức.'],
        replies: [{ id: 'pm_s1', textVi: 'Chúng tôi cũng ngủ đây.', lines: ['Vậy thì… hợp lệ. ~Ông nhắm mắt, hai tay vẫn đặt ngay ngắn trên sổ.'] }],
      },
    ],
    bye: 'Cửa khép hờ thôi. Biết đâu có thư.',
  },
  npc_khecook: {
    greet: [
      { when: { boss: 'chronos_khepri' }, lines: ['Thằng Khê xuống bếp rồi. Nó vo gạo. Vo nát. Ngày xưa nó cũng vo nát.'] },
      { lines: ['Ngồi xuống bác xới cho bát nữa. Gầy thế kia đánh nhau với ai.'] },
    ],
    topics: [
      { id: 'kc_name', textVi: 'Bác tên gì ạ?', lines: ['Hôm đẻ thằng Khê, nồi cơm bị khê. Hôm đẻ bác thì nhà hết gạo.', 'Nên bác tên là Đong.'] },
      { id: 'kc_out', textVi: 'Sáu đứa nhỏ sẽ dậy chứ?', lines: ['Dậy. Đứa nào cũng dậy vì mùi cơm. Nên bác phải nấu cho thơm.'] },
    ],
    bye: 'Đi đâu thì đi, tới bữa thì về.',
  },
  npc_captain: {
    greet: [
      { when: { flag: ['anchor', 'raise'] }, lines: ['Tàu đi rồi đấy. Ta đứng ở mũi, tay không. Lạ lắm.'] },
      { when: { boss: 'leviathan_sovereign' }, lines: ['Đèn chớp rồi. Sáng, tắt, sáng. Đúng nhịp ngày xưa.'] },
      { lines: ['Sóng yên thật. Ta còn phải hỏi lại mỗi khắc cho chắc. Sóng yên thật, phải không?'] },
    ],
    topics: [
      { id: 'cp_boy', textVi: 'Kể về thằng bé câu mực.', lines: ['Nó hỏi ta: "Bác ơi, đèn mẹ cháu có tắt không?" Ta bảo không. Nó mới chịu ngủ.', 'Nên đèn không được tắt. Nên neo không được buông. Ta nghĩ thế. Lâu quá rồi ta quên mất vì sao.'] },
      { id: 'cp_hand', textVi: 'Tay ông có đau không?', lines: ['Duỗi ra mới đau. Nắm thì quen rồi.', '?nereus_tide|Thưa ông, duỗi từng ngón một. Như buông từng nốt.'] },
    ],
    bye: 'Đi đường biển bằng an.',
  },
};
