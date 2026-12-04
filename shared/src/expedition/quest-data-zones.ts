/**
 * Nhiệm vụ trong khu hoang và hầm (chỉ dữ liệu): các chặng chen vào chính tuyến và năm nhiệm vụ phụ mỗi vùng.
 * Cách viết như `quest-data.ts`. Không nhiệm vụ nào ở đây là "giết N con".
 */

import type { QuestDef, QuestObjective, QuestStage } from './quest-data';
import type { RealmMapId } from './types';

const MEADOW: RealmMapId = '01-dawn-meadow';
const SNOW: RealmMapId = '02-everfrost-peaks';
const DUNES: RealmMapId = '03-sunken-dunes';
const SEA: RealmMapId = '04-abyssal-sanctum';
const FORGE: RealmMapId = '05-cinder-caldera';
const NIGHT: RealmMapId = '06-nocturne-veil';
const ZENITH: RealmMapId = '07-aurora-zenith';
const W = (m: RealmMapId): string => `${m}-wilds`;
const D = (m: RealmMapId): string => `${m}-dungeon`;
const champ = (m: RealmMapId): string => `${m}-dungeon_champion`;
/** Gác Cổng chặn lối sang khu hoang (khớp `requiresGatekeepers` của cổng). */
const gk = (m: RealmMapId, id: string, nameVi: string): QuestObjective => ({ kind: 'gatekeeper', gkId: `${m}_${id}`, textVi: `Vượt qua ${nameVi}` });
const lore = (zoneId: string, ...n: number[]): string[] => n.map((i) => `${zoneId}_lore_${i}`);

/**
 * Chặng tìm Ấn Lửa, đứng ngay trước chặng hạ Trùm của mỗi vùng. Mọi mục tiêu (trừ lời thoại) đọc thẳng từ hồ sơ,
 * và cả chặng được bỏ qua khi Trùm đã hạ, nên hồ sơ cũ không bị lùi.
 */
export const ZONE_MAIN_STAGES: Readonly<Record<RealmMapId, readonly QuestStage[]>> = {
  [MEADOW]: [
    { textVi: 'Hai bia đá ở Dawn Meadow nhắc tới Ấn Lửa.', skipIf: { boss: 'sylvan_warden' }, objectives: [gk(MEADOW, 'gk_1', 'Elder Stag'), { kind: 'lore', loreIds: [`${MEADOW}_lore_2`, `${MEADOW}_lore_3`], textVi: 'Đọc Bia Đốt Đồng và Bia Gieo' }] },
    { textVi: 'Đài lửa bị vùi tro và đóng Ấn Lửa. Tiếng mõ gọi từ Đồng Sau Gặt.', skipIf: { boss: 'sylvan_warden' }, objectives: [gk(MEADOW, 'gk_1', 'Elder Stag'), gk(MEADOW, 'gk_2', 'Moss Sentinel'), { kind: 'zone', zoneId: W(MEADOW), textVi: 'Tới Đồng Sau Gặt' }] },
    {
      textVi: 'Hỏi ông lão bện bù nhìn.', skipIf: { boss: 'sylvan_warden' },
      objectives: [{
        kind: 'talk', npcId: 'npc_rom', textVi: 'Nói chuyện với Ông Rơm',
        lines: [
          'Ấn bông lúa hả. Cô Mạ gửi con bù nhìn của tôi. Con Cả, đẹp nhất mẻ.',
          'Nó ôm ấn xuống *Kho Thóc Dưới Rễ* rồi. Nó hiền, nhưng ai không biết nghe mõ thì nó coi là quạ.',
          '@celine_prism|Nghe mõ thế nào ạ?',
          'Nó gõ việc gì, làm việc ấy. Đúng thứ tự. Cứ như đi gặt thôi.',
        ],
      }],
    },
    { textVi: 'Ông Rơm dặn: học tiếng mõ rồi hẵng xuống kho.', skipIf: { boss: 'sylvan_warden' }, objectives: [{ kind: 'lore', loreIds: [`${W(MEADOW)}_lore_1`, `${W(MEADOW)}_lore_2`, `${W(MEADOW)}_lore_3`], textVi: 'Đọc ba cọc mõ ở Đồng Sau Gặt' }] },
    { textVi: 'Kho thóc nằm dưới gốc rạ, cuối Đồng Sau Gặt.', skipIf: { boss: 'sylvan_warden' }, objectives: [{ kind: 'zone', zoneId: D(MEADOW), textVi: 'Vào Kho Thóc Dưới Rễ' }] },
    {
      textVi: 'Kho có người coi. Hỏi ông ấy trước.', skipIf: { boss: 'sylvan_warden' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_vua', textVi: 'Nói chuyện với Ông Vựa',
          lines: [
            'Một vạn chín nghìn hai trăm… À, khách. Khoan, để tôi ghi đã.',
            'Đêm triều sao, cô Mạ xin hết củi, hết rơm, hết ghế. Xin tới thóc giống thì con bù nhìn ôm chặt, không cho.',
            '@bastian_aegis|Nó giữ giống cho mùa sau.',
            'Ừ. Nó đúng. Mà người rét chết thì ai gieo? Tôi đếm hoài chưa ra.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(MEADOW)}_lore_2`], textVi: 'Đọc Sổ Kho: Đêm Triều Sao' },
      ],
    },
    { textVi: 'Con bù nhìn đang giữ Ấn Lửa.', skipIf: { boss: 'sylvan_warden' }, objectives: [{ kind: 'champion', championId: champ(MEADOW), textVi: 'Lấy Ấn Lửa từ Straw Sentinel' }] },
    {
      textVi: 'Đem Ấn về cho Bà Nhen xem.', skipIf: { boss: 'sylvan_warden' },
      objectives: [{
        kind: 'talk', npcId: 'npc_nhen', textVi: 'Cho Bà Nhen xem Ấn Lửa',
        lines: [
          'Đưa tôi xem nào. Đúng bông lúa này. Tay Mạ nặn, còn lẫn cọng rơm.',
          'Ngày trước tối nào tôi cũng úp nó lên tro. Úp xong là ngủ yên.',
          '@gustave_blade|Giờ tụi cháu đem nó lên đài.',
          'Ừ. Mạ đang ngồi giữ đài. Nó không ác. Nó đói lâu quá thôi.',
        ],
      }],
    },
  ],
  [SNOW]: [
    { textVi: 'Dấu của người đưa lửa còn trên đèo.', skipIf: { boss: 'boreal_chevalier' }, objectives: [gk(SNOW, 'gk_1', 'Frost Golem'), gk(SNOW, 'gk_2', 'Snow Prowler'), { kind: 'lore', loreIds: [`${SNOW}_lore_2`, `${SNOW}_lore_3`], textVi: 'Xem cái yên vùi tuyết và lá thư chưa gửi' }] },
    { textVi: 'Đài lửa trên đèo đóng ấn hình móng ngựa. Dưới Sông Băng Nứt có hàng đèn.', skipIf: { boss: 'boreal_chevalier' }, objectives: [gk(SNOW, 'gk_1', 'Frost Golem'), gk(SNOW, 'gk_2', 'Snow Prowler'), { kind: 'zone', zoneId: W(SNOW), textVi: 'Tới Sông Băng Nứt' }] },
    {
      textVi: 'Hỏi người kéo xe trượt đường xuống trạm.', skipIf: { boss: 'boreal_chevalier' },
      objectives: [{
        kind: 'talk', npcId: 'npc_xe', textVi: 'Nói chuyện với Xế',
        lines: [
          'Trạm thư à? Đi theo dấu ủng. Chỉ có một dấu, đêm nào cũng một vòng.',
          'Anh đưa lửa hôm ấy dừng ở trạm lấy túi cuối. Để lại cái ấn làm tin. Con Năm nhớ mùi ngựa của anh ấy.',
          '@bastian_aegis|Trưởng trạm có trả không?',
          'Ông ấy trả đúng giấy tờ. Thiếu một chữ ký là ông ấy thiếu cả thế giới.',
        ],
      }],
    },
    { textVi: 'Xế bảo: đọc bảng giờ xe đi. Băng ở đây nói trước khi nứt.', skipIf: { boss: 'boreal_chevalier' }, objectives: [{ kind: 'lore', loreIds: [`${W(SNOW)}_lore_1`, `${W(SNOW)}_lore_3`, `${W(SNOW)}_lore_4`], textVi: 'Đọc bảng giờ, nhật ký dò băng và Bia Chín Xóm' }] },
    { textVi: 'Trạm thư nằm dưới băng.', skipIf: { boss: 'boreal_chevalier' }, objectives: [{ kind: 'zone', zoneId: D(SNOW), textVi: 'Xuống Trạm Thư Đông' }] },
    {
      textVi: 'Trạm còn một người phân thư.', skipIf: { boss: 'boreal_chevalier' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_tem', textVi: 'Nói chuyện với Bác Tem',
          lines: [
            'Mời xếp hàng. Ba người thì xếp ba hàng.',
            'Trưởng trạm chia lửa chín túi, đều nhau tới từng hòn. Ai hơn ai kém là ông ấy nổi nóng.',
            '@celine_prism|Nóng mà ngồi phủ băng ạ?',
            'Nóng kiểu giấy tờ. Đội cô vào gặp ông ấy thì giữ sức cho đều. Đừng để một người lành, một người lả.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(SNOW)}_lore_2`], textVi: 'Đọc Sổ Giao Lửa' },
      ],
    },
    { textVi: 'Trưởng trạm giữ Ấn Lửa làm tin.', skipIf: { boss: 'boreal_chevalier' }, objectives: [{ kind: 'champion', championId: champ(SNOW), textVi: 'Lấy Ấn Lửa từ Frost Postmaster' }] },
    {
      textVi: 'Báo tin cho Súi.', skipIf: { boss: 'boreal_chevalier' },
      objectives: [{
        kind: 'talk', npcId: 'npc_sui', textVi: 'Cho Súi xem Ấn Lửa',
        lines: [
          'Ấn móng ngựa. Hồi Bạch đi qua đèo này, tôi là người mở rào.',
          'Anh ấy hẹn lúc về sẽ ghé. Tôi để phần cháo tới khi nó đóng băng.',
          '@bastian_aegis|Lính gác với nhau, tôi hiểu.',
          'Lên đỉnh thì gọi tên anh ấy thật to. Gió trên đó ăn mất chữ.',
        ],
      }],
    },
  ],
  [DUNES]: [
    { textVi: 'Các phiến đá kể chuyện người giữ giờ.', skipIf: { boss: 'chronos_khepri' }, objectives: [gk(DUNES, 'gk_1', 'Golden Scorpion'), gk(DUNES, 'gk_2', 'Sun Ushabti'), { kind: 'lore', loreIds: [`${DUNES}_lore_2`, `${DUNES}_lore_3`], textVi: 'Đọc phiến Bàn Tay và phiến Miếng Cháy' }] },
    { textVi: 'Đài lửa sa mạc đóng ấn hình cái nồi. Mùi cơm khê bay từ Chợ Cát.', skipIf: { boss: 'chronos_khepri' }, objectives: [gk(DUNES, 'gk_1', 'Golden Scorpion'), gk(DUNES, 'gk_2', 'Sun Ushabti'), { kind: 'zone', zoneId: W(DUNES), textVi: 'Tới Chợ Cát' }] },
    {
      textVi: 'Hỏi người bán bánh.', skipIf: { boss: 'chronos_khepri' },
      objectives: [{
        kind: 'talk', npcId: 'npc_bot', textVi: 'Nói chuyện với Dì Bột',
        lines: [
          'Ấn hình cái nồi? Của nhà ông Khê. Ông giữ giờ, bà chị giữ bếp.',
          'Bà ấy ở *Bếp Vua*, dưới chợ này. Xuống nói khéo nhé. Bà ấy nấu một bữa từ bấy tới giờ, ai bảo cơm chín là bà ấy giận.',
          'Bánh nóng đây! …Xin lỗi, cái miệng nó tự rao.',
        ],
      }],
    },
    { textVi: 'Dì Bột bảo: dạo chợ một vòng, sẽ thấy vì sao bếp chưa tắt.', skipIf: { boss: 'chronos_khepri' }, objectives: [{ kind: 'lore', loreIds: [`${W(DUNES)}_lore_1`, `${W(DUNES)}_lore_2`, `${W(DUNES)}_lore_3`], textVi: 'Đọc cột giá, quả dưa cắn dở và giấy nợ' }] },
    { textVi: 'Bếp Vua nằm dưới chợ.', skipIf: { boss: 'chronos_khepri' }, objectives: [{ kind: 'zone', zoneId: D(DUNES), textVi: 'Xuống Bếp Vua' }] },
    {
      textVi: 'Trong bếp có người phụ việc.', skipIf: { boss: 'chronos_khepri' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_vung', textVi: 'Nói chuyện với Vung',
          lines: [
            'Suỵt. Cơm sôi. Nói nhỏ thôi.',
            'Nồi sôi bao nhiêu bọt, chị bếp vung bấy nhiêu muôi. Nhanh tay thì hớt bọt đi.',
            '@gustave_blade|Đánh nhiều nhát nhẹ thay vì một nhát mạnh.',
            'Phải. Mạnh quá là trào. Trào là chị ấy khóc. Đọc phép giữ cơm nóng trên vách đi, rồi vào.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(DUNES)}_lore_3`], textVi: 'Đọc Phép Giữ Cơm Nóng' },
      ],
    },
    { textVi: 'Cái ấn lót dưới đáy nồi.', skipIf: { boss: 'chronos_khepri' }, objectives: [{ kind: 'champion', championId: champ(DUNES), textVi: 'Lấy Ấn Lửa từ Sunpot Cook' }] },
    {
      textVi: 'Đem Ấn cho Thầy Nghiên đọc.', skipIf: { boss: 'chronos_khepri' },
      objectives: [{
        kind: 'talk', npcId: 'npc_nghien', textVi: 'Cho Thầy Nghiên xem Ấn Lửa',
        lines: [
          'Ấn cái nồi. Vậy chuyện miếng cháy trên phiến đá là thật.',
          'Ông Khê lật đồng hồ cho bữa cơm không nguội. Cả sa mạc ăn lại ngày hôm ấy.',
          '@celine_prism|Chúng tôi sẽ nói là chị ông ấy tắt bếp rồi.',
          'Nói đi. Ông ấy tin chị hơn tin đồng hồ.',
        ],
      }],
    },
  ],
  [SEA]: [
    { textVi: 'Người dưới biển để lại lời.', skipIf: { boss: 'leviathan_sovereign' }, objectives: [gk(SEA, 'gk_1', 'Crystal Sea Serpent'), gk(SEA, 'gk_2', 'Shell Knight'), { kind: 'lore', loreIds: [`${SEA}_lore_2`, `${SEA}_lore_3`], textVi: 'Nghe bong bóng Thằng Câu Mực và đọc Sổ Trực Đèn' }] },
    { textVi: 'Đài lửa dưới biển đóng ấn hình mỏ neo. Có tiếng xích ở Nghĩa Địa Tàu.', skipIf: { boss: 'leviathan_sovereign' }, objectives: [gk(SEA, 'gk_1', 'Crystal Sea Serpent'), gk(SEA, 'gk_2', 'Shell Knight'), { kind: 'zone', zoneId: W(SEA), textVi: 'Tới Nghĩa Địa Tàu' }] },
    {
      textVi: 'Hỏi bà vá buồm.', skipIf: { boss: 'leviathan_sovereign' },
      objectives: [{
        kind: 'talk', npcId: 'npc_buom', textVi: 'Nói chuyện với Bà Buồm',
        lines: [
          'Đêm bão, bà coi đèn quăng cho thuyền trưởng tàu Cả một vật. Tôi đứng trên bờ, thấy nó sáng một vệt.',
          'Ông ấy bắt được. Ông ấy mà bắt được thì không buông. Tàu không trôi là vì thế.',
          '@gustave_blade|Chúng cháu sẽ nói là sóng yên rồi.',
          'Nói to vào. Ông ấy nặng tai vì gió.',
        ],
      }],
    },
    { textVi: 'Bà Buồm nói: ngoài bãi còn lời của người đi tàu.', skipIf: { boss: 'leviathan_sovereign' }, objectives: [{ kind: 'lore', loreIds: [`${W(SEA)}_lore_1`, `${W(SEA)}_lore_2`, `${W(SEA)}_lore_3`], textVi: 'Tìm mũi thuyền câu, bong bóng hò và thư trong chai' }] },
    { textVi: 'Tàu Cả nằm cuối bãi, nửa chìm nửa nổi.', skipIf: { boss: 'leviathan_sovereign' }, objectives: [{ kind: 'zone', zoneId: D(SEA), textVi: 'Vào Hầm Tàu Cả' }] },
    {
      textVi: 'Có người vẫn cầm bánh lái.', skipIf: { boss: 'leviathan_sovereign' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_lai', textVi: 'Nói chuyện với Lái',
          lines: [
            'Giữ hướng đèn! …À, khách. Cái ấn ở tay ngài. Tay kia là xích neo.',
            'Ngài hứa giữ tới khi sóng yên. Biển yên lâu rồi. Không ai lên tới đó để nói.',
            '@celine_prism|Chúng tôi lên nói đây.',
            'Vậy đọc luật trên tàu đã. Ngài chỉ nghe người hiểu luật.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(SEA)}_lore_3`], textVi: 'Đọc Luật Trên Tàu' },
      ],
    },
    { textVi: 'Thuyền trưởng giữ hộ cái ấn cho bà Vịnh.', skipIf: { boss: 'leviathan_sovereign' }, objectives: [{ kind: 'champion', championId: champ(SEA), textVi: 'Lấy Ấn Lửa từ Anchor Captain' }] },
    {
      textVi: 'Khoe Ấn với Ốc.', skipIf: { boss: 'leviathan_sovereign' },
      objectives: [{
        kind: 'talk', npcId: 'npc_oc', textVi: 'Cho Ốc xem Ấn Lửa',
        lines: [
          'Mỏ neo bé tí! Thuyền trưởng cho thật à?',
          'Bong bóng nào cũng đựng một tiếng gọi đèn. Em giữ hết. Không vỡ cái nào.',
          '@gustave_blade|Khi đèn sáng, em thả được chưa?',
          'Được. Thả một lượt luôn. Anh nói bà Vịnh nghỉ tay nha.',
        ],
      }],
    },
  ],
  [FORGE]: [
    { textVi: 'Ở làng thợ còn giấy tờ cũ.', skipIf: { boss: 'vulcan_titan' }, objectives: [gk(FORGE, 'gk_1', 'Magma Golem'), gk(FORGE, 'gk_2', 'Fire Drake Guard'), { kind: 'lore', loreIds: [`${FORGE}_lore_2`, `${FORGE}_lore_3`], textVi: 'Xem cái cày cháy và Sổ Mượn Lửa' }] },
    { textVi: 'Đài lửa núi đóng ấn hình cái khiên. Kho Giáp nằm bên kia Đồng Tro.', skipIf: { boss: 'vulcan_titan' }, objectives: [gk(FORGE, 'gk_1', 'Magma Golem'), gk(FORGE, 'gk_2', 'Fire Drake Guard'), { kind: 'zone', zoneId: W(FORGE), textVi: 'Tới Đồng Tro' }] },
    {
      textVi: 'Hỏi bác thợ vá giáp.', skipIf: { boss: 'vulcan_titan' },
      objectives: [{
        kind: 'talk', npcId: 'npc_han', textVi: 'Nói chuyện với Bác Hàn',
        lines: [
          'Cái khiên này tôi biết. Đường hàn mép dưới là của tôi. Ông là lính gác cổng năm ấy.',
          '@bastian_aegis|Phải.',
          'Bộ giáp đội trưởng cầm cái ấn ông cần. Nó không có người bên trong. Chỉ có một câu hỏi: ai cầm hòn than.',
          'Ông nghĩ câu trả lời dọc đường đi.',
        ],
      }],
    },
    { textVi: 'Bác Hàn bảo: nhìn làng đi đã, rồi hẵng hỏi tội bộ giáp.', skipIf: { boss: 'vulcan_titan' }, objectives: [{ kind: 'lore', loreIds: [`${W(FORGE)}_lore_1`, `${W(FORGE)}_lore_2`, `${W(FORGE)}_lore_4`], textVi: 'Xem bia làng, cái cổng và vạt ruộng mới' }] },
    { textVi: 'Kho Giáp đào trong vách núi.', skipIf: { boss: 'vulcan_titan' }, objectives: [{ kind: 'zone', zoneId: D(FORGE), textVi: 'Vào Kho Giáp' }] },
    {
      textVi: 'Người giữ chìa còn trong kho.', skipIf: { boss: 'vulcan_titan' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_khoa', textVi: 'Nói chuyện với Khoá',
          lines: [
            'Chìa này… không phải. Các người tìm bộ giáp thứ hai mươi ba hả.',
            'Nó chuyền hòn than. Ai vừa ra đòn, than nằm ở tay người đó. Giữ lâu là bỏng.',
            '@gustave_blade|Thì đánh luân phiên, đừng ai cầm hoài.',
            'Ngày ấy cả đội cũng chuyền. Chuyền tới lúc không ai nhớ ai châm.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(FORGE)}_lore_1`], textVi: 'Đọc hai mươi ba cái móc treo giáp' },
      ],
    },
    { textVi: 'Bộ giáp rỗng giữ Ấn Lửa.', skipIf: { boss: 'vulcan_titan' }, objectives: [{ kind: 'champion', championId: champ(FORGE), textVi: 'Lấy Ấn Lửa từ Hollow Captain' }] },
    {
      textVi: 'Đem Ấn về cho Đe.', skipIf: { boss: 'vulcan_titan' },
      objectives: [{
        kind: 'talk', npcId: 'npc_de', textVi: 'Cho Đe xem Ấn Lửa',
        lines: [
          'Cái khiên. Thầy Đúc dạy tôi khắc đúng hình này, bài đầu tiên.',
          'Thầy bảo: khiên là món duy nhất trong lò rèn ra để không làm ai đau.',
          '@bastian_aegis|Tôi cầm khiên mà vẫn có người đau.',
          'Thì ông đem câu ấy hỏi thầy. Thầy cũng đang hỏi.',
        ],
      }],
    },
  ],
  [NIGHT]: [
    { textVi: 'Câu ru khắc rải rác trong rừng đêm.', skipIf: { boss: 'nocturne_weaver' }, objectives: [gk(NIGHT, 'gk_1', 'Violet Night Knight'), gk(NIGHT, 'gk_2', 'Moonlight Fox'), { kind: 'lore', loreIds: [`${NIGHT}_lore_2`, `${NIGHT}_lore_3`], textVi: 'Đọc câu ru Ngoan và câu ru Thăm' }] },
    { textVi: 'Đài lửa đêm đóng ấn hình con gấu. Người trông trẻ hay qua Dốc Đom Đóm.', skipIf: { boss: 'nocturne_weaver' }, objectives: [gk(NIGHT, 'gk_1', 'Violet Night Knight'), gk(NIGHT, 'gk_2', 'Moonlight Fox'), { kind: 'zone', zoneId: W(NIGHT), textVi: 'Tới Dốc Đom Đóm' }] },
    {
      textVi: 'Hỏi bà nhồi gối.', skipIf: { boss: 'nocturne_weaver' },
      objectives: [{
        kind: 'talk', npcId: 'npc_goi', textVi: 'Nói chuyện với Bà Gối',
        lines: [
          'Ấn hình con gấu? Cô Tơ khâu nó vào bụng con gấu vải thật. Khâu hai lượt chỉ.',
          'Con gấu nằm ở *Nhà Ngủ Dưới Gốc*. Các cậu vào thì đi nhẹ, và đừng nằm thử giường nào.',
          '@bastian_aegis|Nằm thử thì sao?',
          'Thì tôi phải nhồi thêm một cái gối.',
        ],
      }],
    },
    { textVi: 'Bà Gối dặn: đi khẽ. Đọc cho biết trẻ xóm này ngủ thế nào.', skipIf: { boss: 'nocturne_weaver' }, objectives: [{ kind: 'lore', loreIds: [`${W(NIGHT)}_lore_1`, `${W(NIGHT)}_lore_2`, `${W(NIGHT)}_lore_3`], textVi: 'Đọc Bia Đếm Đom Đóm, cái võng trống và luật chơi thẻ mơ' }] },
    { textVi: 'Nhà ngủ nằm dưới gốc cây già.', skipIf: { boss: 'nocturne_weaver' }, objectives: [{ kind: 'zone', zoneId: D(NIGHT), textVi: 'Vào Nhà Ngủ Dưới Gốc' }] },
    {
      textVi: 'Trong nhà ngủ có một đứa trẻ còn thức.', skipIf: { boss: 'nocturne_weaver' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_men', textVi: 'Nói chuyện với Mền',
          lines: [
            'Anh mơ em, hay em mơ anh?',
            'Con gấu ở trong cùng. Đánh nó kiểu gì, nó vá dày đúng chỗ đó.',
            '@celine_prism|Vậy đổi kiểu luôn tay.',
            'Ừ. Mà nhẹ thôi nha. Trong bụng nó có mẩu giấy, em đọc lén rồi. Chị đọc đi.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(NIGHT)}_lore_3`], textVi: 'Đọc mẩu giấy nhét bụng gấu' },
      ],
    },
    { textVi: 'Cái ấn nằm trong bụng gấu.', skipIf: { boss: 'nocturne_weaver' }, objectives: [{ kind: 'champion', championId: champ(NIGHT), textVi: 'Lấy Ấn Lửa từ Patchwork Guardian' }] },
    {
      textVi: 'Báo tin cho Đóm.', skipIf: { boss: 'nocturne_weaver' },
      objectives: [{
        kind: 'talk', npcId: 'npc_dom', textVi: 'Cho Đóm xem Ấn Lửa',
        lines: [
          'Lấy được rồi hả? Nhỏ thế mà nằm trong bụng con gấu to thế.',
          'Cô Tơ sợ sáng. Sáng thì trẻ dậy. Dậy thì hỏi mẹ đâu.',
          '@celine_prism|Dậy rồi, mình trả lời cùng nhau.',
          'Vậy tôi thắp thêm đèn dọc đường. Cho cô ấy thấy lối về.',
        ],
      }],
    },
  ],
  [ZENITH]: [
    { textVi: 'Dưới chân trời băng có đồ của người đi trước.', skipIf: { boss: 'astral_painter_seraphina' }, objectives: [gk(ZENITH, 'gk_1', 'Nebula Angel'), { kind: 'lore', loreIds: [`${ZENITH}_lore_2`, `${ZENITH}_lore_3`], textVi: 'Đọc Sổ Đếm và xem đôi guốc cỏ' }] },
    { textVi: 'Đài thứ bảy khoá bằng một ngọn đèn. Nó đi tuần phía Dốc Tiếng Vọng.', skipIf: { boss: 'astral_painter_seraphina' }, objectives: [gk(ZENITH, 'gk_1', 'Nebula Angel'), { kind: 'zone', zoneId: W(ZENITH), textVi: 'Tới Dốc Tiếng Vọng' }] },
    {
      textVi: 'Hỏi người đo tiếng vang ở chân dốc.', skipIf: { boss: 'astral_painter_seraphina' },
      objectives: [{
        kind: 'talk', npcId: 'npc_vang', textVi: 'Nói chuyện với Vang',
        lines: [
          'Cây đèn ở trên tháp chuông. Cô Seraphina ngủ quên thì nó đi thắp thay. Cô ấy có ngủ bao giờ đâu, mà nó vẫn đi.',
          'Ấn của đài nằm dưới đế. Nó sáng thì không ai nhìn thẳng vào đế được.',
          '@gustave_blade|Vậy phải cho nó nghỉ.',
          'Vâng. Nghỉ. Nghỉ. …Xin lỗi, dốc nó nói theo.',
        ],
      }],
    },
    { textVi: 'Vang nói: vách đá còn giữ tiếng người. Nghe đi rồi hẵng lên tháp.', skipIf: { boss: 'astral_painter_seraphina' }, objectives: [{ kind: 'lore', loreIds: [`${W(ZENITH)}_lore_1`, `${W(ZENITH)}_lore_2`, `${W(ZENITH)}_lore_3`], textVi: 'Nghe ba vách vọng ở Dốc Tiếng Vọng' }] },
    { textVi: 'Tháp chuông ở đầu dốc.', skipIf: { boss: 'astral_painter_seraphina' }, objectives: [{ kind: 'zone', zoneId: D(ZENITH), textVi: 'Lên Tháp Chuông Băng' }] },
    {
      textVi: 'Dưới tháp có ông già se bấc.', skipIf: { boss: 'astral_painter_seraphina' },
      objectives: [
        {
          kind: 'talk', npcId: 'npc_bac', textVi: 'Nói chuyện với Ông Bấc',
          lines: [
            'Ngồi đã. Trẻ con gì mà leo một mạch.',
            'Cây đèn có bảy bấc. Mỗi bấc nhớ một kiểu đánh. Đánh lại kiểu cũ, bấc cũ cháy lại.',
            '@bastian_aegis|Bảy kiểu khác nhau thì nó nghỉ?',
            'Thì nó được nghỉ. Nó mong lắm. Không ai cho nó biết là được phép.',
          ],
        },
        { kind: 'lore', loreIds: [`${D(ZENITH)}_lore_1`], textVi: 'Đọc đơn đặt đèn' },
      ],
    },
    { textVi: 'Ấn Lửa cuối cùng nằm dưới đế đèn.', skipIf: { boss: 'astral_painter_seraphina' }, objectives: [{ kind: 'champion', championId: champ(ZENITH), textVi: 'Lấy Ấn Lửa từ Undying Lantern' }] },
    {
      textVi: 'Báo tin cho Canh.', skipIf: { boss: 'astral_painter_seraphina' },
      objectives: [{
        kind: 'talk', npcId: 'npc_canh', textVi: 'Kể cho Canh nghe',
        lines: [
          'Nó tắt rồi à. Ở đây tôi nghe được tiếng nó thở ra.',
          'Trên kia còn một người chưa chịu nghỉ. Chị ấy thắp đèn cho bảy xóm mà quên thắp cho mình.',
          '@gustave_blade|Chị Sera là người làng mình.',
          'Thì gọi chị ấy về ăn cơm. Gọi như gọi người nhà.',
        ],
      }],
    },
  ],
};

export const ZONE_QUESTS: readonly QuestDef[] = [
  // ================================================================ I · ĐỒNG SAU GẶT
  {
    questId: 'z1_rattle', titleVi: 'Tiếng Mõ Ba Hồi', kind: 'side', mapId: MEADOW, zoneId: W(MEADOW), giver: 'npc_rom', turnIn: 'npc_rom',
    summaryVi: 'Học lại tiếng mõ của thợ gặt: đọc ba cọc mõ đúng thứ tự một ngày làm đồng.',
    stages: [
      { textVi: 'Sáng đuổi quạ, trưa chạy mưa, chiều về cơm. Đọc sai thì đọc lại từ đầu.', objectives: [{ kind: 'lore', loreIds: lore(W(MEADOW), 2, 3, 1), ordered: true, textVi: 'Đọc cọc mõ: một hồi → hai hồi → ba hồi' }] },
      {
        textVi: 'Ông Rơm thử tai.',
        objectives: [{
          kind: 'choose', npcId: 'npc_rom', textVi: 'Trả lời Ông Rơm',
          lines: ['Nghe nhé. ~Ông gõ: cốc cốc, cốc cốc, gấp gáp.', 'Làm gì?'],
          choices: [
            { id: 'z1_rattle_crow', textVi: 'Vẫy tay đuổi quạ.', wrong: true, lines: ['Đứng vẫy tay thì thóc ướt hết. Nghĩ lại.'] },
            { id: 'z1_rattle_home', textVi: 'Về ăn cơm.', wrong: true, lines: ['Đói hả? Chưa tới giờ. Nghĩ lại.'] },
            { id: 'z1_rattle_rain', textVi: 'Chạy thóc, mưa tới.', lines: ['Được. Trẻ con cầm gì?', '@celine_prism|Cầm trẻ con!', '~Ông Rơm cười, rụng ra một cọng rơm.'] },
          ],
        }],
      },
    ],
    offer: ['Muốn xuống kho thì phải biết tiếng mõ. Ngoài đồng có ba cọc mõ dạy.', 'Đọc theo một ngày làm đồng: sáng đuổi quạ, trưa chạy mưa, chiều về cơm. Rồi về đây tôi thử tai.'],
    remind: ['Sáng, trưa, chiều. Cọc cắm lộn xộn vì trâu nó húc.'],
    thanks: ['Tai tốt. Con Cả mà gõ, cậu cứ thế làm theo.'],
    reward: { seal: 30, crystal: 40, resources: { fiber: 3 } },
    doneVi: 'Đã thuộc tiếng mõ của thợ gặt.',
  },
  {
    questId: 'z1_geese', titleVi: 'Ngỗng Trong Hòm', kind: 'side', mapId: MEADOW, zoneId: W(MEADOW), giver: 'npc_ngong', turnIn: 'npc_ngong',
    summaryVi: 'Đàn ngỗng trốn vào mấy cái hòm cũ ngoài đồng.',
    stages: [{ textVi: 'Mở hòm ngoài đồng tìm ngỗng.', objectives: [{ kind: 'chest', zoneId: W(MEADOW), count: 3, textVi: 'Mở 3 rương ở Đồng Sau Gặt' }] }],
    offer: ['Cưng ơi! Nghe mõ một cái là ngỗng chui tọt vào hòm! Mở hòm giúp chị! Ba con thôi, con thứ tư nó tự về!'],
    remind: ['Nghe "quạc" trong hòm thì mở từ từ. Nó mổ mũi đấy cưng.'],
    thanks: ['Ba con! Đủ! Con này còn đẻ luôn trong hòm! Trứng của cưng này, cầm đi, đừng ngại!'],
    reward: { seal: 30, crystal: 40, resources: { berry: 4, honey: 1 } },
    doneVi: 'Đàn ngỗng về đủ, thêm mấy quả trứng.',
  },
  {
    questId: 'z1_ditch', titleVi: 'Sáu Trăm Nhát Cuốc', kind: 'side', mapId: MEADOW, zoneId: W(MEADOW), giver: 'npc_cuoc', turnIn: 'npc_cuoc',
    summaryVi: 'Mương cạn vì máy dẫn nước dưới kho bị kẹt.',
    stages: [{ textVi: 'Gỡ máy kẹt dưới kho.', objectives: [{ kind: 'puzzle', zoneId: D(MEADOW), count: 2, textVi: 'Giải 2 câu đố trong Kho Thóc Dưới Rễ' }] }],
    offer: ['Máy dưới kho kẹt. Nước không lên.', 'Cuốc thì tôi. Nghĩ thì anh.'],
    remind: ['Chưa có nước.'],
    thanks: ['~Nước réo trong mương. Cuốc cởi nón, đứng nhìn rất lâu.', 'Sáu trăm nhát. Không phí.'],
    reward: { seal: 30, crystal: 50, materials: { ore_iron: 4 } },
    doneVi: 'Mương có nước lại.',
  },
  {
    questId: 'z1_watch', titleVi: 'Một Đêm Giữ Kho', kind: 'side', mapId: MEADOW, zoneId: D(MEADOW), giver: 'npc_vua', turnIn: 'npc_vua',
    summaryVi: 'Ông Vựa chưa ngủ từ đêm Triều Sao. Có người canh hộ một đêm thì ông chợp mắt được.',
    stages: [{ textVi: 'Ngồi lại trong kho lúc trời tối.', objectives: [{ kind: 'rest', mapId: MEADOW, zoneId: D(MEADOW), phase: ['night'], textVi: 'Nghỉ ở lửa trại trong Kho Thóc Dưới Rễ vào ban đêm' }] }],
    offer: ['Tôi không dám ngủ. Ngủ một cái là quên mình đếm tới đâu.', 'Anh canh hộ một đêm được không? Chỉ ngồi thôi. Nhưng phải là đêm.'],
    remind: ['Chưa tối. Tôi đếm tiếp vậy. Bảy. Tám.'],
    thanks: ['Tôi ngủ. Tôi ngủ thật. Dậy thấy số vẫn còn trong đầu, có anh viết hộ lên vách.', '@celine_prism|Chữ mình đấy! Một vạn chín nghìn hai trăm lẻ bốn!'],
    reward: { seal: 35, crystal: 40, supplies: { tonic: 1 } },
    doneVi: 'Ông Vựa ngủ được một giấc.',
  },
  {
    questId: 'z1_grain', titleVi: 'Phòng Trong Cùng', kind: 'side', mapId: MEADOW, zoneId: D(MEADOW), giver: 'npc_vua', turnIn: 'npc_vua', when: { champion: champ(MEADOW) },
    summaryVi: 'Con bù nhìn thôi canh. Phòng thóc giống mở được rồi. Ăn bây giờ, hay gieo mùa sau?',
    stages: [{
      textVi: 'Quyết định về thóc giống. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_vua', textVi: 'Bàn với Ông Vựa',
        lines: ['Bốn chục nhà đang húp cháo loãng. Thóc này xay ra, họ no tới Tết.', 'Mà gieo xuống, mùa sau cả vùng có lúa. Chỉ là họ phải đói thêm.'],
        choices: [
          { id: 'z1_grain_eat', textVi: 'Xay ăn bây giờ.', set: ['grain', 'eat'], confirmVi: 'Dân no mùa này. Mùa sau phải xin giống nơi khác. Xay thóc?', reward: { resources: { berry: 6 }, supplies: { tonic: 1 } }, lines: ['Ừ. Người còn thì mùa còn. Để tôi đi mượn cối.'] },
          { id: 'z1_grain_sow', textVi: 'Giữ lại gieo.', set: ['grain', 'sow'], confirmVi: 'Dân nhịn thêm một mùa. Mùa sau đồng có lúa. Gieo thóc?', reward: { materials: { ore_mithril: 2 } }, lines: ['Ừ. Cô Mạ cũng chọn thế. Tôi xuống nói với từng nhà, nói cho tới khi họ gật.'] },
        ],
      }],
    }],
    offer: ['Phòng trong cùng hết người canh rồi. Tôi giữ chìa mà run.', 'Anh là người ngoài, anh nói giúp một câu cho công bằng.'],
    remind: ['Cứ nghĩ. Thóc để được lâu. Người thì không.'],
    thanks: ['Quyết rồi thì nhẹ. Tôi thôi đếm.'],
    reward: { seal: 40, crystal: 50 },
    doneVi: 'Phòng thóc giống đã mở.',
  },

  // ================================================================ II · SÔNG BĂNG NỨT
  {
    questId: 'z2_ginger', titleVi: 'Gói Thứ Chín', kind: 'side', mapId: SNOW, zoneId: W(SNOW), giver: 'npc_gung', turnIn: 'npc_gung',
    summaryVi: 'Cô Gừng muốn làm thêm một gói mứt cho chị Vọng, nhưng hết mật.',
    stages: [
      { textVi: 'Kiếm đồ làm mứt.', objectives: [{ kind: 'deliver', resourceId: 'berry', count: 5, textVi: 'Mang 5 quả mọng cho Cô Gừng' }] },
      {
        textVi: 'Hỏi chị Vọng thích cay hay ngọt.',
        objectives: [{
          kind: 'talk', npcId: 'npc_vong', textVi: 'Hỏi Vọng ở Everfrost Peaks',
          lines: ['Gừng à… Em thích miếng cay nhất. Cay thì mới có cớ bắt anh ấy thổi cho.', '~Chị cười, rồi lấy tay áo che miệng, như người lâu chưa cười.'],
        }],
      },
    ],
    offer: ['Tám gói anh Bạch mua hết rồi. Tôi muốn làm gói thứ chín, cho nó.', 'Thiếu quả ngọt. Với lại, tôi quên mất nó thích cay hay ngọt. Hỏi giùm đi.'],
    remind: ['Năm quả. Với một câu trả lời.'],
    thanks: ['Cay nhất à. Tôi biết ngay. Người hiền hay ăn cay.', 'Gói của các cậu đây. Cái này ngọt. Đi đường cần ngọt.'],
    reward: { seal: 30, crystal: 45, resources: { honey: 2, herb: 3 } },
    doneVi: 'Chị Vọng có gói mứt thứ chín.',
  },
  {
    questId: 'z2_soup', titleVi: 'Canh Nóng Xuống Trạm', kind: 'side', mapId: SNOW, zoneId: W(SNOW), giver: 'npc_xe', turnIn: 'npc_tem',
    summaryVi: 'Đưa âu canh tới bác Tem trước khi nguội. Không được nghỉ dọc đường.',
    stages: [{
      textVi: 'Canh nguội là hỏng.',
      objectives: [{
        kind: 'carry', npcId: 'npc_tem', maxRests: 0, maxMinutes: 9, textVi: 'Mang canh cho Bác Tem ở Trạm Thư Đông, không nghỉ, trong 9 phút',
        lines: ['Mời xếp… Canh? Cho tôi? Nóng?', 'Bưu phẩm dễ nguội. Tôi ký nhận ngay đây. ~Bác ký, tay run, húp luôn tại quầy.'],
      }],
    }],
    offer: ['Bác Tem dưới trạm ăn toàn thư vụn. Con Ba nhường phần canh cho bác ấy. Con Ba mà nhường ăn là chuyện lớn.', 'Đi một mạch nhé. Dừng sưởi là canh đóng váng. Nguội thì quay lại đây múc lại.'],
    remind: ['Canh còn khói không? Không khói thì quay lại.'],
    thanks: ['Xin báo lại người gửi: hàng tới nơi, còn nguyên khói.', 'Tem danh dự đây. Dán vào đâu cũng oai.'],
    reward: { seal: 35, crystal: 45, supplies: { spark: 1 } },
    doneVi: 'Canh tới tay bác Tem còn nóng.',
  },
  {
    questId: 'z2_ice', titleVi: 'Băng Kêu Đau', kind: 'side', mapId: SNOW, zoneId: W(SNOW), giver: 'npc_cong', turnIn: 'npc_cong',
    summaryVi: 'Bé Cóng nghe băng kêu. Dưới trạm có máy bị kẹt.',
    stages: [{ textVi: 'Gỡ máy kẹt trong trạm.', objectives: [{ kind: 'puzzle', zoneId: D(SNOW), count: 2, textVi: 'Giải 2 câu đố trong Trạm Thư Đông' }] }],
    offer: ['Băng đau ở chỗ dưới trạm. Anh gỡ giúp nó với. Em g-gan thì có, mà em lạnh.'],
    remind: ['Nó vẫn kêu. Nghe như nghiến răng.'],
    thanks: ['Nó thôi rồi! Giờ nó kêu "ừm" một cái!', 'Cho anh hòn đá biết kêu này. Em có ba hòn.'],
    reward: { seal: 30, crystal: 55, resources: { crystal: 3 } },
    doneVi: 'Băng thôi nứt thêm.',
  },
  {
    questId: 'z2_share', titleVi: 'Chín Xóm, Ba Mươi Hòn', kind: 'side', mapId: SNOW, zoneId: D(SNOW), giver: 'npc_tem', turnIn: 'npc_tem',
    summaryVi: 'Đọc sổ giao lửa và tính lại phần than cho công bằng.',
    stages: [
      { textVi: 'Đọc sổ trong trạm.', objectives: [{ kind: 'lore', loreIds: lore(D(SNOW), 1, 2), textVi: 'Đọc Nội Quy Trạm và Sổ Giao Lửa' }] },
      {
        textVi: 'Giúp bác Tem chia than.',
        objectives: [{
          kind: 'choose', npcId: 'npc_tem', textVi: 'Chia than với Bác Tem',
          lines: ['Đề đây. Kho còn *ba mươi* hòn. *Chín* xóm. Xóm cuối đông người già nên nhận *gấp đôi* mỗi xóm khác. Tám xóm kia mỗi xóm mấy hòn?'],
          choices: [
            { id: 'z2_share_2', textVi: 'Hai hòn.', wrong: true, lines: ['Vậy thừa mười hai hòn. Thừa cũng là sai.'] },
            { id: 'z2_share_3', textVi: 'Ba hòn.', lines: ['Tám xóm hai mươi bốn, xóm cuối sáu. Tròn ba mươi. Trưởng trạm mà thấy chắc rơi nước mắt. Đông đá luôn.'] },
            { id: 'z2_share_4', textVi: 'Bốn hòn.', wrong: true, lines: ['Tám bốn ba hai. Chưa tới xóm cuối đã hết. Y như đêm ấy.'] },
          ],
        }],
      },
    ],
    offer: ['Đêm ấy chia lửa sai ở đâu, tôi tính mãi chưa ra. Nhờ quý khách đọc lại sổ rồi tính hộ một phép.'],
    remind: ['Sổ treo trên vách. Xin đừng gấp mép.'],
    thanks: ['Ghi sổ: đã chia đúng. Muộn một đêm, nhưng đúng.'],
    reward: { seal: 30, crystal: 50, materials: { ore_iron: 5 } },
    doneVi: 'Sổ giao lửa có thêm một trang đúng.',
  },
  {
    questId: 'z2_mail', titleVi: 'Thư Cho Người Ngủ', kind: 'side', mapId: SNOW, zoneId: D(SNOW), giver: 'npc_tem', turnIn: 'npc_tem', when: { champion: champ(SNOW) },
    summaryVi: 'Trạm đóng cửa, còn cả nghìn bức thư. Đưa hết, kể cả tin buồn, hay đốt sưởi cho xóm?',
    stages: [{
      textVi: 'Quyết định về đống thư. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_tem', textVi: 'Bàn với Bác Tem',
        lines: ['Một nghìn hai trăm bức. Một nửa là tin vui đã cũ. Một nửa là tin buồn chưa ai biết.', 'Giấy khô, cháy đượm. Chín xóm đang rét.'],
        choices: [
          { id: 'z2_mail_deliver', textVi: 'Đưa hết, không giữ bức nào.', set: ['mail', 'deliver'], confirmVi: 'Người ta sẽ khóc, nhưng sẽ biết. Đưa hết thư?', reward: { crystal: 60 }, lines: ['Thư tới tay mới là tới. Tôi đi chuyến này bằng chân tôi.'] },
          { id: 'z2_mail_burn', textVi: 'Đốt sưởi cho chín xóm.', set: ['mail', 'burn'], confirmVi: 'Chín xóm ấm qua đông. Những lời trong thư sẽ mất. Đốt thư?', reward: { resources: { ember: 6, wood: 6 } }, lines: ['Tôi sẽ đọc từng bức trước khi đốt. Đọc thầm. Coi như có một người đã nhận.'] },
        ],
      }],
    }],
    offer: ['Trưởng trạm ngủ rồi. Giờ tôi là người quyết. Tôi chưa quyết cái gì bao giờ.'],
    remind: ['Mời quý khách cân nhắc. Không ai xếp hàng sau đâu.'],
    thanks: ['Con dấu "Đã xử lý" này, tôi đóng lần cuối.'],
    reward: { seal: 40, crystal: 60 },
    doneVi: 'Đống thư ở Trạm Thư Đông đã có nơi về.',
  },

  // ================================================================ III · CHỢ CÁT
  {
    questId: 'z3_weight', titleVi: 'Túi Muối Nhẹ', kind: 'side', mapId: DUNES, zoneId: W(DUNES), giver: 'npc_can', turnIn: 'npc_can',
    summaryVi: 'Chín túi muối, một túi bị bớt. Cân ít lần nhất mà tìm ra.',
    stages: [{
      textVi: 'Giải bài toán của Ông Cân.',
      objectives: [{
        kind: 'choose', npcId: 'npc_can', textVi: 'Trả lời Ông Cân',
        lines: ['Chín túi muối giống hệt. Một túi *nhẹ hơn*. Cân hai đĩa, không có quả cân.', 'Ít nhất mấy lần cân thì chắc chắn tìm ra?'],
        choices: [
          { id: 'z3_weight_1', textVi: 'Một lần.', wrong: true, lines: ['May thì một. Tôi không cân bằng may.'] },
          { id: 'z3_weight_2', textVi: 'Hai lần.', lines: ['Chia ba nhóm ba. Lần đầu tìm nhóm nhẹ, lần sau tìm túi nhẹ. Cô cậu cân bằng đầu. Tốt.'] },
          { id: 'z3_weight_4', textVi: 'Bốn lần.', wrong: true, lines: ['Thừa. Cân thừa thì khách bỏ đi.'] },
        ],
      }],
    }],
    offer: ['Có kẻ bớt muối. Tôi biết là ai. Nhưng tôi muốn cân trước, nói sau.'],
    remind: ['Nghĩ bằng ba, đừng nghĩ bằng hai.'],
    thanks: ['Kẻ bớt muối là tôi. Bốn nghìn lần trước tôi bớt. Lần này tôi bù.', 'Cầm lấy. Đúng cân.'],
    reward: { seal: 25, crystal: 45, materials: { ore_mithril: 1 } },
    doneVi: 'Cân ở Chợ Cát đúng lại.',
  },
  {
    questId: 'z3_bread', titleVi: 'Bánh Của Ngày Mai', kind: 'side', mapId: DUNES, zoneId: W(DUNES), giver: 'npc_bot', turnIn: 'npc_bot',
    summaryVi: 'Dì Bột muốn làm một loại bánh chưa từng làm, để biết hôm nay khác hôm qua.',
    stages: [
      { textVi: 'Nấu một món lạ cho dì nếm.', objectives: [{ kind: 'craft', recipeIds: ['mushroom_soup', 'berry_porridge', 'herb_tea', 'moon_congee', 'bitter_broth', 'grilled_fish', 'fisher_stew', 'smoked_fish', 'pearl_chowder', 'ember_roast'], count: 1, textVi: 'Nấu 1 món ở lửa trại' }] },
      { textVi: 'Kiếm hương liệu.', objectives: [{ kind: 'deliver', resourceId: 'herb', count: 4, textVi: 'Mang 4 thảo dược cho Dì Bột' }] },
    ],
    offer: ['Tôi nặn bốn nghìn mẻ giống nhau. Tay tôi muốn làm mẻ *khác*.', 'Cô cậu nấu gì lạ lạ cho tôi nếm lấy hứng. Rồi kiếm ít lá thơm.'],
    remind: ['Mới nấu chưa? Lá thơm đâu? …Bánh nóng đây!'],
    thanks: ['Bánh lá! Chưa ai rao câu này bao giờ! BÁNH LÁ ĐÂY! Ôi, câu mới, sướng cả miệng!'],
    reward: { seal: 30, crystal: 50, supplies: { tonic: 2 } },
    doneVi: 'Chợ Cát có một món mới.',
  },
  {
    questId: 'z3_tomorrow', titleVi: 'Đợi Trời Sáng', kind: 'side', mapId: DUNES, zoneId: W(DUNES), giver: 'npc_ri', turnIn: 'npc_ri',
    summaryVi: 'Bé Rí chưa thấy bình minh bao giờ. Ngồi đợi cùng nó.',
    stages: [{ textVi: 'Ngồi bên lửa trại ngoài chợ lúc bình minh.', objectives: [{ kind: 'rest', mapId: DUNES, zoneId: W(DUNES), phase: ['dawn'], textVi: 'Nghỉ ở lửa trại trong Chợ Cát lúc bình minh' }] }],
    offer: ['Chú thức cùng cháu một hôm được không? Cháu toàn ngủ gật lúc trời sắp sáng.', 'Phải đúng lúc *bình minh* nha. Sớm quá là đêm, muộn quá là hết.'],
    remind: ['Chưa sáng hả chú? Cháu chống mắt bằng que này.'],
    thanks: ['Cháu thấy rồi! Nó hồng hồng, xong nó vàng, xong nó hết!', 'Hết mà không buồn. Tại mai có nữa.'],
    reward: { seal: 35, crystal: 50, resources: { sunamber: 1 } },
    doneVi: 'Bé Rí đã thấy bình minh.',
  },
  {
    questId: 'z3_stoves', titleVi: 'Ba Bếp Nguội', kind: 'side', mapId: DUNES, zoneId: D(DUNES), giver: 'npc_vung', turnIn: 'npc_vung',
    summaryVi: 'Máy dẫn lửa trong Bếp Vua kẹt, dồn hết việc cho một bếp.',
    stages: [{ textVi: 'Cho lửa chạy lại các bếp.', objectives: [{ kind: 'puzzle', zoneId: D(DUNES), count: 3, textVi: 'Giải 3 câu đố trong Bếp Vua' }] }],
    offer: ['Suỵt. Ba bếp kia nguội vì máy kẹt. Chị bếp phải gánh cả. Cô cậu gỡ giúp, nhẹ tay, cơm đang sôi.'],
    remind: ['Suỵt. Bếp vẫn nguội.'],
    thanks: ['~Ba bếp đỏ lên cùng lúc. Vung lấy tạp dề lau mắt.', 'Khói. Tại khói đấy.'],
    reward: { seal: 35, crystal: 60, resources: { ember: 4 } },
    doneVi: 'Ba bếp nguội đã đỏ lửa.',
  },
  {
    questId: 'z3_pot', titleVi: 'Phần Thằng Út', kind: 'side', mapId: DUNES, zoneId: D(DUNES), giver: 'npc_vung', turnIn: 'npc_vung', when: { champion: champ(DUNES) },
    summaryVi: 'Nồi cơm chín rồi. Chia cho cả chợ đang đói, hay để phần đứa trẻ đang ngủ?',
    stages: [{
      textVi: 'Quyết định về nồi cơm. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_vung', textVi: 'Bàn với Vung',
        lines: ['Chị bếp bảo tuỳ các cô cậu. Chị mệt rồi.', 'Nồi này chia thì mỗi người trong chợ một nắm. Để phần thì thằng út dậy có cả miếng cháy.'],
        choices: [
          { id: 'z3_pot_share', textVi: 'Chia cho cả chợ.', set: ['pot', 'share'], confirmVi: 'Cả chợ no bữa này. Miếng cháy cũng chia. Chia cơm?', reward: { supplies: { tonic: 2 } }, lines: ['Ừ. Thằng út mà thức, nó cũng xới cho người ta trước. Nhà ấy dạy thế.'] },
          { id: 'z3_pot_keep', textVi: 'Để phần thằng út.', set: ['pot', 'keep'], confirmVi: 'Chợ ăn bánh tạm. Thằng út dậy sẽ có phần. Để phần?', reward: { supplies: { revive: 1 } }, lines: ['Ừ. Tôi ủ ba lớp khăn. Lạy trời nó dậy trước khi thiu.'] },
        ],
      }],
    }],
    offer: ['Cơm chín rồi. Mà không ai dám cầm muôi.'],
    remind: ['Cứ nghĩ. Tôi đậy vung.'],
    thanks: ['Xong một bữa. Bữa dài nhất đời tôi.'],
    reward: { seal: 40, crystal: 70 },
    doneVi: 'Nồi cơm bốn nghìn đêm đã có người ăn.',
  },

  // ================================================================ IV · NGHĨA ĐỊA TÀU
  {
    questId: 'z4_sail', titleVi: 'Buồm Vá Trăm Mảnh', kind: 'side', mapId: SEA, zoneId: W(SEA), giver: 'npc_buom', turnIn: 'npc_buom',
    summaryVi: 'Bà Buồm vá buồm cho tàu Cả, thiếu sợi.',
    stages: [
      { textVi: 'Kiếm sợi.', objectives: [{ kind: 'deliver', resourceId: 'fiber', count: 8, textVi: 'Mang 8 sợi thô cho Bà Buồm' }] },
      { textVi: 'Xem tấm buồm đắp trong hầm rộng chừng nào.', objectives: [{ kind: 'lore', loreIds: lore(D(SEA), 2), textVi: 'Xem Tấm Buồm Đắp ở Hầm Tàu Cả' }] },
    ],
    offer: ['Buồm tàu Cả bị ai cắt mất từng mảnh. Cắt vuông vắn, như cắt chăn.', 'Cậu kiếm sợi cho tôi. Rồi xuống hầm xem mảnh bị cắt đi đâu.'],
    remind: ['Tám cuộn. Với một câu trả lời.'],
    thanks: ['Đắp cho người ngủ à. Một trăm lẻ bốn mảnh…', 'Vậy thì cắt là phải. Tôi vá cái mới, dày hơn.'],
    reward: { seal: 35, crystal: 55, materials: { ore_mithril: 2 } },
    doneVi: 'Bà Buồm biết mảnh buồm đi đâu.',
  },
  {
    questId: 'z4_bottles', titleVi: 'Chai Không Ai Nhặt', kind: 'side', mapId: SEA, zoneId: W(SEA), giver: 'npc_moc', turnIn: 'npc_moc',
    summaryVi: 'Lão Mốc già rồi, không lặn tới mấy cái rương xa. Chai hay kẹt trong đó.',
    stages: [
      { textVi: 'Lục rương ngoài bãi tàu.', objectives: [{ kind: 'chest', zoneId: W(SEA), count: 4, textVi: 'Mở 4 rương ở Nghĩa Địa Tàu' }] },
      { textVi: 'Có một lá thư nhắc tới tàu Cả.', objectives: [{ kind: 'lore', loreIds: lore(W(SEA), 3), textVi: 'Đọc Thư Trong Chai' }] },
    ],
    offer: ['Bốn cái rương xa xa kia. Chai trôi vào đấy, lão với không tới. Nhặt cho lão. Vỡ một cái là lão nghỉ chơi.'],
    remind: ['Đủ chưa? Chưa thì đứng đó làm gì.'],
    thanks: ['"Chúng tôi buồn ngủ." Vậy là thư cuối.', '~Lão nút chai lại, cất riêng vào ngực áo.', 'Lão sẽ trả lời. Câu này phải nghĩ lâu.'],
    reward: { seal: 35, crystal: 60, resources: { pearl: 1 } },
    doneVi: 'Những lá thư trong chai có người đọc.',
  },
  {
    questId: 'z4_sick', titleVi: 'Nến Cho Anh Trai', kind: 'side', mapId: SEA, zoneId: W(SEA), giver: 'npc_say', turnIn: 'npc_say',
    summaryVi: 'Say không xuống hầm nổi. Nó nhờ mang cây nến tới người cầm lái, đi một mạch kẻo tắt.',
    stages: [{
      textVi: 'Giữ nến cho khỏi tắt.',
      objectives: [{
        kind: 'carry', npcId: 'npc_lai', maxRests: 0, maxMinutes: 10, textVi: 'Mang nến cho Lái ở Hầm Tàu Cả, không nghỉ, trong 10 phút',
        lines: ['Nến? Của ai… À. Thằng bé chân dài nằm cuối khoang có đứa em say sóng.', 'Nó nói mơ suốt: "Em đừng ra biển, em say đấy." Tôi sẽ cắm nến cạnh nó. Cho nó thấy em nó ra tới nơi rồi.'],
      }],
    }],
    offer: ['Em xuống hầm là… ợ… là xong. Anh mang nến này cho chú cầm lái nha. Chú ấy sẽ biết để đâu.', 'Đi một mạch. Nghỉ là nến… ợ… nến tắt.'],
    remind: ['Nến còn cháy không anh?'],
    thanks: ['Anh ấy nói mơ về em thật ạ?', '~Say ôm mặt, rồi ọe một cái, rồi cười.', 'Em đỡ rồi. Em đỡ thật.'],
    reward: { seal: 40, crystal: 60, supplies: { spark: 1 } },
    doneVi: 'Ngọn nến của Say cắm cạnh người anh đang ngủ.',
  },
  {
    questId: 'z4_pumps', titleVi: 'Nước Trong Khoang', kind: 'side', mapId: SEA, zoneId: D(SEA), giver: 'npc_lai', turnIn: 'npc_lai',
    summaryVi: 'Nước rỉ vào khoang người ngủ. Phải chỉnh lại máy bơm trên tàu.',
    stages: [{ textVi: 'Chỉnh máy trên tàu.', objectives: [{ kind: 'puzzle', zoneId: D(SEA), count: 3, textVi: 'Giải 3 câu đố trong Hầm Tàu Cả' }] }],
    offer: ['Nước lên một đốt tay mỗi canh. Tôi bận tay lái. Ai rảnh tay, xuống chỉnh máy!'],
    remind: ['Nước còn rỉ! Giữ hướng đèn!'],
    thanks: ['Khoang khô. Không ai ướt lưng. Cảm ơn người lạ.'],
    reward: { seal: 35, crystal: 70, materials: { ore_mithril: 2 } },
    doneVi: 'Khoang người ngủ khô ráo.',
  },
  {
    questId: 'z4_anchor', titleVi: 'Kéo Neo', kind: 'side', mapId: SEA, zoneId: D(SEA), giver: 'npc_lai', turnIn: 'npc_lai', when: { champion: champ(SEA) },
    summaryVi: 'Thuyền trưởng buông xích rồi. Đưa tàu về bến, hay để tàu nằm yên cho người ngủ khỏi động?',
    stages: [{
      textVi: 'Quyết định về tàu Cả. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_lai', textVi: 'Bàn với Lái',
        lines: ['Kéo neo thì tàu theo hướng đèn về bến. Đường động, có thể có người giật mình mà tỉnh, có thể có người không chịu nổi.', 'Để yên thì đem lửa xuống thắp. Ấm, êm, mà xa nhà.'],
        choices: [
          { id: 'z4_anchor_raise', textVi: 'Kéo neo, về bến.', set: ['anchor', 'raise'], confirmVi: 'Tàu Cả rời đáy, theo đèn về mũi Cụt. Kéo neo?', reward: { resources: { pearl: 2 } }, lines: ['RÕ! Nhổ neo! …Mấy chục năm chưa được hô câu này. À, mấy bữa. Tôi không rõ.'] },
          { id: 'z4_anchor_stay', textVi: 'Để tàu nằm yên.', set: ['anchor', 'stay'], confirmVi: 'Tàu Cả ở lại dưới biển, có lửa trong khoang. Để yên?', reward: { resources: { ember: 6 } }, lines: ['Rõ. Thả lỏng lái. Đêm nay tôi cũng ngồi xuống cạnh họ một lát.'] },
        ],
      }],
    }],
    offer: ['Không còn ai giữ xích. Tàu chờ lệnh. Tôi chỉ là người cầm lái, tôi không ra lệnh được.'],
    remind: ['Tàu chờ lệnh.'],
    thanks: ['Nhật trình ghi: mọi người trên tàu, đủ.'],
    reward: { seal: 45, crystal: 80 },
    doneVi: 'Tàu Cả đã có lệnh cuối.',
  },

  // ================================================================ V · ĐỒNG TRO
  {
    questId: 'z5_rice', titleVi: 'Nắm Thóc Mới', kind: 'side', mapId: FORGE, zoneId: W(FORGE), giver: 'npc_nep', turnIn: 'npc_nep', when: { zone: D(FORGE) },
    summaryVi: 'Bà Nếp muốn chính Park đi tới ruộng thóc mới, đọc hết những gì ông vẫn tránh.',
    stages: [
      { textVi: 'Đi hết đồng tro, không đi vòng.', objectives: [{ kind: 'lore', loreIds: lore(W(FORGE), 1, 2, 4), textVi: 'Đọc Bia Làng Bên, Cái Cổng Còn Đứng và Ruộng Thóc Mới' }] },
      {
        textVi: 'Park đứng trước mặt bà Nếp.',
        objectives: [{
          kind: 'choose', npcId: 'npc_nep', textVi: 'Để Park nói chuyện với Bà Nếp',
          lines: ['Ông đọc hết rồi. Giờ ông nhìn tôi.', '~Park nhìn bà. Miran và Karen lùi lại ba bước.'],
          choices: [
            { id: 'z5_nep_sorry', textVi: 'Park xin lỗi.', set: ['nep', 'sorry'], lines: ['@bastian_aegis|Tôi đứng ở cổng. Tôi nghe thấy hết. Tôi xin lỗi bà.', 'Nghe rồi. Câu ấy muộn ba mươi năm. Muộn cũng là tới.', 'Gánh nước cho ruộng đi. Xin lỗi xong thì làm.'] },
            { id: 'z5_nep_listen', textVi: 'Park ngồi xuống nghe bà kể.', set: ['nep', 'listen'], lines: ['@bastian_aegis|Bà kể đi. Bà kể tới đâu tôi nghe tới đó.', '~Bà kể từ lúc chập tối tới lúc trăng lên. Park không ngắt một câu.', 'Ba mươi năm, ông là người đầu tiên không cãi.'] },
          ],
        }],
      },
    ],
    offer: ['Năm nào cũng có người gửi tiền nhờ tôi đặt thóc lên cái cày. Tôi biết là ai rồi.', 'Năm nay tôi không đặt hộ. Đi mà đọc. Đọc hết rồi quay lại đây.'],
    remind: ['Đọc hết chưa? Chưa thì đừng về.'],
    thanks: ['Cầm nắm thóc này. Tự đi mà đặt. Từ nay năm nào cũng tự đi.'],
    reward: { seal: 45, crystal: 70, materials: { ore_mithril: 2 } },
    doneVi: 'Park tự tay đặt nắm thóc lên cái cày cháy.',
  },
  {
    questId: 'z5_soot', titleVi: 'Than Không Khói', kind: 'side', mapId: FORGE, zoneId: W(FORGE), giver: 'npc_muoi', turnIn: 'npc_muoi',
    summaryVi: 'Muội phải canh lò than cả buổi hoàng hôn, một mình thì buồn ngủ.',
    stages: [
      { textVi: 'Đọc cách làm than.', objectives: [{ kind: 'lore', loreIds: lore(W(FORGE), 3), textVi: 'Đọc Cách Làm Than Không Khói' }] },
      { textVi: 'Canh lò cùng Muội.', objectives: [{ kind: 'rest', mapId: FORGE, zoneId: W(FORGE), phase: ['dusk'], textVi: 'Nghỉ ở lửa trại trong Đồng Tro lúc hoàng hôn' }] },
    ],
    offer: ['Cháu canh hai ngày rồi. Ngày thứ ba hay gục nhất. Chú đọc cách làm đi rồi chiều canh với cháu nha.', '*Hoàng hôn* là lúc lò hay giận nhất đó.'],
    remind: ['Hoàng hôn cơ chú ơi!'],
    thanks: ['Chín đều luôn! Gõ nghe "leng keng" như chuông!', 'Cho chú một gánh. Nhẹ lắm, than tốt nhẹ mà.'],
    reward: { seal: 35, crystal: 60, resources: { ember: 6 } },
    doneVi: 'Mẻ than của Muội không khói.',
  },
  {
    questId: 'z5_armor', titleVi: 'Đổi Giáp Lấy Cuốc', kind: 'side', mapId: FORGE, zoneId: W(FORGE), giver: 'npc_han', turnIn: 'npc_han',
    summaryVi: 'Bác Hàn đổi giáp cũ thành nông cụ, thiếu quặng.',
    stages: [{ textVi: 'Kiếm quặng và đá lửa.', objectives: [{ kind: 'deliver', resourceId: 'ore', count: 8, textVi: 'Mang 8 quặng thô cho Bác Hàn' }, { kind: 'deliver', resourceId: 'stone', count: 4, textVi: 'Mang 4 đá cho Bác Hàn' }] }],
    offer: ['Tháng này sáu người lính đem giáp tới đổi cuốc. Tôi đổi được bốn. Thiếu sắt cho hai người.', 'Họ đang đợi. Vai họ còn gù.'],
    remind: ['Sắt tới thì cuốc xong.'],
    thanks: ['Sáu cái cuốc. Một người cầm xong đứng thẳng lưng ngay. Tôi thấy rõ.'],
    reward: { seal: 35, crystal: 60, materials: { ore_adamant: 1 } },
    doneVi: 'Sáu người lính có cuốc.',
  },
  {
    questId: 'z5_keys', titleVi: 'Chùm Chìa Thừa', kind: 'side', mapId: FORGE, zoneId: D(FORGE), giver: 'npc_khoa', turnIn: 'npc_khoa',
    summaryVi: 'Khoá quên hết chìa nào cửa nào. Cửa trong Kho Giáp mở bằng máy.',
    stages: [
      { textVi: 'Mở máy trong kho.', objectives: [{ kind: 'puzzle', zoneId: D(FORGE), count: 3, textVi: 'Giải 3 câu đố trong Kho Giáp' }] },
      { textVi: 'Đọc hai mươi ba cái tên.', objectives: [{ kind: 'lore', loreIds: lore(D(FORGE), 1, 2, 4), textVi: 'Đọc Hai Mươi Ba Cái Móc, Sổ Cấp Giáp và Thư Đội Trưởng' }] },
    ],
    offer: ['Tôi có bốn mươi chìa, mà cửa chỉ có máy. Người ta lừa tôi hay tôi lừa tôi?', 'Cô cậu mở giúp. Tiện thể đọc hộ mấy cái tên trên móc. Mắt tôi kém.'],
    remind: ['Chìa này… à không.'],
    thanks: ['Thằng Lụt cũng trong đó à. Nó nợ tôi nửa bầu rượu.', 'Thôi, xoá nợ cho nó.'],
    reward: { seal: 40, crystal: 75, resources: { flint: 2 } },
    doneVi: 'Khoá nhớ ra vì sao mình khoá kho.',
  },
  {
    questId: 'z5_order', titleVi: 'Tờ Lệnh', kind: 'side', mapId: FORGE, zoneId: W(FORGE), giver: 'npc_han', turnIn: 'npc_han', when: { champion: champ(FORGE) },
    summaryVi: 'Trong mũ trụ có tờ lệnh đốt làng. Đọc to cho làng Vãi nghe, hay nấu bộ giáp thành lưỡi cày?',
    stages: [{
      textVi: 'Quyết định về tờ lệnh. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_han', textVi: 'Bàn với Bác Hàn',
        lines: ['Tờ lệnh có tên người ký. Đọc lên thì bốn mươi nhà biết phải oán ai. Oán xong chưa chắc nhẹ.', 'Còn bộ giáp này nấu ra được bốn chục lưỡi cày. Nhưng phải nhét tờ lệnh vào lò cùng, sắt mới chịu chảy.'],
        choices: [
          { id: 'z5_order_read', textVi: 'Đọc to tờ lệnh.', set: ['order', 'read'], confirmVi: 'Làng Vãi sẽ biết tên người ra lệnh. Đọc?', reward: { crystal: 80 }, lines: ['@bastian_aegis|Để ta đọc. Ta đọc cả tên ta ở cuối.', 'Giọng ông vững đấy. Cứ thế mà đọc.'] },
          { id: 'z5_order_melt', textVi: 'Nấu giáp thành lưỡi cày.', set: ['order', 'melt'], confirmVi: 'Tờ lệnh cháy cùng bộ giáp. Mỗi nhà có một lưỡi cày. Nấu chảy?', reward: { materials: { ore_adamant: 1 } }, lines: ['Lò to lên nào. Cái gì từng đốt nhà người ta, giờ cày ruộng cho người ta.'] },
        ],
      }],
    }],
    offer: ['Ông khiên to đem được tờ lệnh về rồi à. Đưa đây, à không, khoan. Cái này không phải việc của riêng tôi.'],
    remind: ['Giấy mỏng mà nặng. Cứ nghĩ.'],
    thanks: ['Xong. Vai ông hết gù rồi đấy. Soi gương đi.'],
    reward: { seal: 45, crystal: 80 },
    doneVi: 'Tờ lệnh đốt làng đã có nơi về.',
  },

  // ================================================================ VI · DỐC ĐOM ĐÓM
  {
    questId: 'z6_pillow', titleVi: 'Hai Mươi Chín Cái Gối', kind: 'side', mapId: NIGHT, zoneId: W(NIGHT), giver: 'npc_goi', turnIn: 'npc_goi',
    summaryVi: 'Bà Gối muốn nhồi gối bằng cỏ thơm cho trẻ dễ tỉnh.',
    stages: [{ textVi: 'Hái cỏ và sợi.', objectives: [{ kind: 'deliver', resourceId: 'herb', count: 5, textVi: 'Mang 5 thảo dược cho Bà Gối' }, { kind: 'deliver', resourceId: 'fiber', count: 5, textVi: 'Mang 5 sợi thô cho Bà Gối' }] }],
    offer: ['Bông mềm quá, trẻ lún trong đó. Nhồi cỏ thì sột soạt, ngủ nông, dễ dậy.', 'Đừng nói với cô Tơ. Cô ấy chỉ thích mềm.'],
    remind: ['Cỏ khô mùi nắng ấy. Cỏ ướt thì mốc gối.'],
    thanks: ['Sột soạt thích tai. Đứa đầu hàng vừa nhăn mũi. Nó *nhăn mũi* kìa!'],
    reward: { seal: 35, crystal: 60, resources: { silk: 1 } },
    doneVi: 'Hai mươi chín cái gối cỏ.',
  },
  {
    questId: 'z6_cards', titleVi: 'Bộ Thẻ Thiếu', kind: 'side', mapId: NIGHT, zoneId: W(NIGHT), giver: 'npc_the', turnIn: 'npc_the',
    summaryVi: 'Thẻ mơ rơi khắp dốc. Gió cuốn vào rương.',
    stages: [{ textVi: 'Tìm thẻ mơ.', objectives: [{ kind: 'chest', zoneId: W(NIGHT), count: 4, textVi: 'Mở 4 rương ở Dốc Đom Đóm' }] }],
    offer: ['Em thiếu bốn thẻ. Gió lấy. Gió ở đây chơi ăn gian lắm.', 'Thẻ nào có hình bánh là của em. Thẻ nào cũng có hình bánh.'],
    remind: ['Bốn thẻ nha anh.'],
    thanks: ['Đủ! Thẻ này của Mơ, nó cho em mà em làm mất.', 'Cho anh thẻ "bay qua ao". Mơ xong nhớ trả.'],
    reward: { seal: 35, crystal: 65, supplies: { tonic: 2 } },
    doneVi: 'Bộ thẻ mơ đã đủ.',
  },
  {
    questId: 'z6_bell', titleVi: 'Nghe Anh Gõ Giờ', kind: 'side', mapId: NIGHT, zoneId: W(NIGHT), giver: 'npc_chuong', turnIn: 'npc_chuong',
    summaryVi: 'Anh Chuông gõ giờ một mình. Anh chỉ cần có người nghe.',
    stages: [
      { textVi: 'Ngồi nghe chuông giữa đêm.', objectives: [{ kind: 'rest', mapId: NIGHT, zoneId: W(NIGHT), phase: ['night'], textVi: 'Nghỉ ở lửa trại trên Dốc Đom Đóm vào ban đêm' }] },
      {
        textVi: 'Trả lời anh Chuông.',
        objectives: [{
          kind: 'choose', npcId: 'npc_chuong', textVi: 'Trả lời Anh Chuông',
          lines: ['Nghe thấy không? Tôi gõ từ Tý tới hết Sửu. Tất cả *mấy tiếng* chuông?'],
          choices: [
            { id: 'z6_bell_2', textVi: 'Hai tiếng.', wrong: true, lines: ['Anh ngủ quên một giờ rồi.'] },
            { id: 'z6_bell_3', textVi: 'Ba tiếng.', lines: ['Một với hai là ba. Anh thức thật! Cả xóm ngủ mà có người đếm được chuông của tôi!'] },
            { id: 'z6_bell_6', textVi: 'Sáu tiếng.', wrong: true, lines: ['Giờ Dần cấm gõ mà. Anh mơ rồi.'] },
          ],
        }],
      },
    ],
    offer: ['Đêm nay anh ngồi lại ngoài dốc, nghe tôi gõ nhé. Sáng ra nói cho tôi biết anh nghe mấy tiếng. Giờ Tý một, giờ Sửu hai.'],
    remind: ['Phải là đêm. Ngày tôi không gõ.'],
    thanks: ['Có người nghe thì chuông mới là chuông. Không thì chỉ là đồng va vào đồng.'],
    reward: { seal: 40, crystal: 65, resources: { nightsilk: 1 } },
    doneVi: 'Chuông xóm Trăng có người nghe.',
  },
  {
    questId: 'z6_dream', titleVi: 'Cửa Trong Giấc Mơ', kind: 'side', mapId: NIGHT, zoneId: D(NIGHT), giver: 'npc_men', turnIn: 'npc_men',
    summaryVi: 'Mền kẹt giữa ba lớp giấc mơ. Mở đúng cửa thì nó về được giường mình.',
    stages: [
      { textVi: 'Mở các cửa.', objectives: [{ kind: 'puzzle', zoneId: D(NIGHT), count: 3, textVi: 'Giải 3 câu đố trong Nhà Ngủ Dưới Gốc' }] },
      {
        textVi: 'Chọn giường cho Mền.',
        objectives: [{
          kind: 'choose', npcId: 'npc_men', textVi: 'Trả lời Mền',
          lines: ['Có ba giường. Giường một ghi: "Mền ở đây." Giường hai ghi: "Mền không ở đây." Giường ba ghi: "Mền không ở giường một."', 'Chỉ *một* tấm biển nói thật. Em nằm giường nào?'],
          choices: [
            { id: 'z6_dream_1', textVi: 'Giường một.', wrong: true, lines: ['Vậy biển một thật, biển hai cũng thật. Hai cái thật rồi. Sai.'] },
            { id: 'z6_dream_2', textVi: 'Giường hai.', lines: ['Biển một sai, biển hai sai, biển ba đúng. Phải rồi! Giường hai có mùi chăn của em!'] },
            { id: 'z6_dream_3', textVi: 'Giường ba.', wrong: true, lines: ['Vậy biển hai thật, biển ba cũng thật. Sai.'] },
          ],
        }],
      },
    ],
    offer: ['Em đi lạc ngay trong nhà mình. Anh mở cửa giúp em, rồi chỉ em giường nào là của em nha.'],
    remind: ['Cửa này ra cửa kia. Em chóng mặt.'],
    thanks: ['Về tới giường rồi. Ấm. Lúc dậy em sẽ kể là có anh trong mơ.'],
    reward: { seal: 40, crystal: 80, resources: { stardust: 1 } },
    doneVi: 'Mền về đúng giường của mình.',
  },
  {
    questId: 'z6_bear', titleVi: 'Con Gấu Về Với Ai', kind: 'side', mapId: NIGHT, zoneId: D(NIGHT), giver: 'npc_men', turnIn: 'npc_men', when: { champion: champ(NIGHT) },
    summaryVi: 'Con gấu vải nhỏ lại rồi. Cho bé Mơ, hay trả cho cô Tơ?',
    stages: [{
      textVi: 'Quyết định về con gấu. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_men', textVi: 'Bàn với Mền',
        lines: ['Mơ sợ ngủ một mình. Cô Tơ thì lâu lắm rồi không ngủ.', 'Gấu chỉ có một. Gấu bảo ai cũng được, miễn là ôm chặt.'],
        choices: [
          { id: 'z6_bear_mo', textVi: 'Cho bé Mơ.', set: ['bear', 'mo'], confirmVi: 'Bé Mơ có gấu ôm. Cho Mơ?', reward: { crystal: 80 }, lines: ['Mơ sẽ cho gấu hết phần chăn. Nó là thế.'] },
          { id: 'z6_bear_to', textVi: 'Trả cho cô Tơ.', set: ['bear', 'to'], confirmVi: 'Cô Tơ có gấu ôm mà ngủ. Trả cho Tơ?', reward: { supplies: { revive: 1 } }, lines: ['Cô khâu gấu cho tụi em. Chưa ai khâu gấu cho cô. Phải đó anh.'] },
        ],
      }],
    }],
    offer: ['Gấu nhỏ xíu rồi. Em ôm thử một cái thôi, em không giữ đâu. Giữ là các bạn khóc.'],
    remind: ['Gấu đợi được. Gấu giỏi đợi lắm.'],
    thanks: ['Gấu bảo cảm ơn. Nó nói bằng bông, anh không nghe được đâu.'],
    reward: { seal: 45, crystal: 90 },
    doneVi: 'Con gấu vải đã có người ôm.',
  },

  // ================================================================ VII · DỐC TIẾNG VỌNG
  {
    questId: 'z7_echo', titleVi: 'Một Buổi Sang Chơi', kind: 'side', mapId: ZENITH, zoneId: W(ZENITH), giver: 'npc_vang', turnIn: 'npc_vang',
    summaryVi: 'Bốn vách đá giữ bốn câu của cùng một buổi sang nhà hàng xóm. Xếp lại cho đúng.',
    stages: [{ textVi: 'Nghe bốn vách theo đúng thứ tự câu chuyện. Nghe sai thì nghe lại từ đầu.', objectives: [{ kind: 'lore', loreIds: lore(W(ZENITH), 3, 1, 4, 2), ordered: true, textVi: 'Nghe bốn vách vọng theo thứ tự một buổi sang chơi' }] }],
    offer: ['Bốn vách này nói bốn câu. Tôi đo mãi chỉ ra số. Thầy Tuyền bảo phải nghe như *người*, đừng nghe như máy.', 'Hình như là một người sang chơi nhà. Từ lúc tới cửa tới lúc ra về.'],
    remind: ['Tới cửa thì nói gì trước?'],
    thanks: ['Gọi cửa, hỏi thăm, mời nước, chào về. Có vậy mà tôi đo ba năm.', '~Dốc đá im một lúc lâu, như vừa khép cửa tiễn khách.'],
    reward: { seal: 40, crystal: 80, resources: { auroraglass: 1 } },
    doneVi: 'Buổi sang chơi trên dốc đã trọn.',
  },
  {
    questId: 'z7_voice', titleVi: 'Câu Rao Của Bà Khàn', kind: 'side', mapId: ZENITH, zoneId: W(ZENITH), giver: 'npc_khan', turnIn: 'npc_khan',
    summaryVi: 'Bà Khàn quên mất câu mình từng rao. Một anh lính ở mép băng có thể nhớ.',
    stages: [{
      textVi: 'Hỏi tiếng người lính ở Aurora Zenith.',
      objectives: [{
        kind: 'talk', npcId: 'npc_canh', textVi: 'Hỏi Canh về bà bán hàng rong',
        lines: ['Bà bán rong, bà bán rong! Sáng nào bà cũng qua trại lính, qua trại lính.', 'Rao là: "Ai *cháo đỗ* đây." Tụi tôi nghe là dậy, nghe là dậy.', '@gustave_blade|Cháo đỗ. Mẹ tôi cũng nấu cháo đỗ.'],
      }],
    }],
    offer: ['~Bà chỉ vào cổ, làm dấu gánh hàng trên vai, rồi chỉ về phía mép băng, nơi có tiếng lính.'],
    remind: ['~Bà làm dấu gánh hàng.'],
    thanks: ['~Miran ghé tai bà, nói khẽ câu rao.', 'Ai… ai cháo… AI CHÁO ĐỖ ĐÂY!', '~Tiếng rao dội khắp dốc. Mấy chục giọng nói trên trời bỗng nhao nhao đòi múc thêm.'],
    reward: { seal: 40, crystal: 80, supplies: { tonic: 2 } },
    doneVi: 'Bà Khàn nhớ ra câu rao.',
  },
  {
    questId: 'z7_count', titleVi: 'Thừa Một Người', kind: 'side', mapId: ZENITH, zoneId: W(ZENITH), giver: 'npc_dem', turnIn: 'npc_dem',
    summaryVi: 'Chị Đèn đếm được 11.406. Đếm lần nào cũng ra 11.407. Ai là người thừa?',
    stages: [
      { textVi: 'Tìm manh mối trong tháp.', objectives: [{ kind: 'lore', loreIds: lore(D(ZENITH), 1, 3), textVi: 'Đọc Đơn Đặt Đèn và Sổ Thay Bấc' }] },
      {
        textVi: 'Trả lời Đếm.',
        objectives: [{
          kind: 'choose', npcId: 'npc_dem', textVi: 'Trả lời Đếm',
          lines: ['Em đếm hết mọi người trên này, không sót ai. Ra thừa một. Chị Đèn không chịu. Ai là người chị ấy *quên đếm*?'],
          choices: [
            { id: 'z7_count_lamp', textVi: 'Cây đèn.', wrong: true, lines: ['Em có đếm đèn đâu! Đèn là đồ mà.'] },
            { id: 'z7_count_bac', textVi: 'Ông Bấc.', wrong: true, lines: ['Ông Bấc còn sống, em không đếm người sống.'] },
            { id: 'z7_count_sera', textVi: 'Chính chị Đèn.', lines: ['Chị Đèn… À! Chị ấy nhớ tên mọi người mà quên mất mình!', '@celine_prism|"Ta chỉ không nhớ mặt mình." Đúng là vậy.'] },
          ],
        }],
      },
    ],
    offer: ['Chị Đèn bảo 11.406. Em ra 11.407. Em đếm bảy lần rồi. Anh vào tháp đọc sổ giúp em xem ai bị quên.'],
    remind: ['Bảy nghìn… Đừng hỏi, em đang đếm!'],
    thanks: ['11.407! Có cả chị! Em sẽ nói với chị là chị cũng được tính!'],
    reward: { seal: 40, crystal: 85, resources: { stardust: 1 } },
    doneVi: 'Người thứ 11.407 là chính Seraphina.',
  },
  {
    questId: 'z7_wick', titleVi: 'Bấc Mới Cho Đèn Cũ', kind: 'side', mapId: ZENITH, zoneId: D(ZENITH), giver: 'npc_bac', turnIn: 'npc_bac',
    summaryVi: 'Ông Bấc muốn se một cuộn bấc biết cháy chậm. Cần sợi, và cần tháp thông gió.',
    stages: [
      { textVi: 'Thông gió trong tháp.', objectives: [{ kind: 'puzzle', zoneId: D(ZENITH), count: 3, textVi: 'Giải 3 câu đố trong Tháp Chuông Băng' }] },
      { textVi: 'Kiếm sợi.', objectives: [{ kind: 'deliver', resourceId: 'fiber', count: 6, textVi: 'Mang 6 sợi thô cho Ông Bấc' }] },
    ],
    offer: ['Tháp bí gió, bấc cháy khói lắm. Cô cậu mở máy cho thoáng, rồi kiếm lão ít sợi.', 'Lão se cuộn bấc cháy chậm. Cháy chậm thì có lúc tắt. Tắt thì mới ngủ được.'],
    remind: ['Thông gió chưa? Lão ho đây này.'],
    thanks: ['Thoáng rồi. Xoắn ngược tay… thế… được rồi.', 'Cuộn này lão để dành cho con Nhen. Coi như trả nó, trừ hai cuộn chỉ nó nợ.'],
    reward: { seal: 45, crystal: 90, materials: { aurora_shard: 1 } },
    doneVi: 'Ông Bấc se được cuộn bấc biết tắt.',
  },
  {
    questId: 'z7_lamp', titleVi: 'Cây Đèn Biết Ngủ', kind: 'side', mapId: ZENITH, zoneId: D(ZENITH), giver: 'npc_bac', turnIn: 'npc_bac', when: { champion: champ(ZENITH) },
    summaryVi: 'Cây đèn đã tắt lần đầu. Thắp lại một ngọn nhỏ ở cửa tháp, hay để nó nghỉ hẳn?',
    stages: [{
      textVi: 'Quyết định về cây đèn. Chọn rồi không đổi được.',
      objectives: [{
        kind: 'choose', npcId: 'npc_bac', textVi: 'Bàn với Ông Bấc',
        lines: ['Một ngọn thôi, treo cửa tháp, cho người leo lên sau khỏi vấp. Nó vẫn phải thức.', 'Hoặc gỡ bấc, lau kính, bọc vải. Nó nghỉ. Đường lên tối.'],
        choices: [
          { id: 'z7_lamp_lit', textVi: 'Thắp một ngọn nhỏ.', set: ['lamp', 'lit'], confirmVi: 'Cây đèn giữ một ngọn ở cửa tháp. Thắp lại?', reward: { resources: { auroraglass: 1 } }, lines: ['Một ngọn. Lão se bấc biết tắt rồi, tới sáng nó tự ngủ. Vừa đẹp.'] },
          { id: 'z7_lamp_rest', textVi: 'Để nó nghỉ.', set: ['lamp', 'rest'], confirmVi: 'Cây đèn nghỉ hẳn. Tháp sẽ tối. Để nghỉ?', reward: { materials: { aurora_shard: 1 } }, lines: ['Ừ. Lão bọc nó bằng áo lão. Đêm đầu tiên, hai ông cháu cùng ngủ.'] },
        ],
      }],
    }],
    offer: ['Nó tắt rồi. Lão cầm bấc trên tay mà không biết nên thắp hay nên cất.'],
    remind: ['Lão đợi. Lão có mỗi nghề đợi.'],
    thanks: ['Con bé Đèn mà biết, chắc nó khóc. Khóc kiểu nhẹ người.'],
    reward: { seal: 50, crystal: 100 },
    doneVi: 'Cây đèn không tắt đã được phép ngủ.',
  },
];
