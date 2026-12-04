/**
 * Dữ liệu nhiệm vụ "Lửa Quê" (chỉ dữ liệu; luật ở `quests.ts`).
 * Dòng thoại viết tắt: xem `parseLines` trong `story-cond.ts`; người nói mặc định là NPC đang trò chuyện.
 */

import { ZONE_MAIN_STAGES, ZONE_QUESTS } from './quest-data-zones';
import type { StoryCond } from './story-cond';
import type { DayPhase } from './survival';
import type { BattleSupply, RealmMapId } from './types';

export interface QuestChoice {
  id: string;
  textVi: string;
  /** lời NPC đáp lại */
  lines: readonly string[];
  /** cờ ghi vào hồ sơ. Bỏ trống ở câu đố. */
  set?: readonly [string, string | boolean];
  /** câu đố: chọn sai thì nhiệm vụ đứng yên, được chọn lại */
  wrong?: boolean;
  /** hỏi lại trước khi chốt */
  confirmVi?: string;
  /** quà riêng của lựa chọn này, nhận ngay khi chọn */
  reward?: QuestReward;
}

export type QuestObjective =
  | { kind: 'talk'; npcId: string; textVi: string; lines: readonly string[] }
  | { kind: 'hunt'; unitIds: readonly string[]; count: number; textVi: string }
  | { kind: 'boss'; bossId: string; textVi: string }
  | { kind: 'gatekeeper'; gkId: string; textVi: string }
  /** `zoneId`: phải nghỉ ở trạm trong khu đó; `phase`: phải đúng buổi */
  | { kind: 'rest'; mapId: RealmMapId; zoneId?: string; phase?: readonly DayPhase[]; textVi: string }
  | { kind: 'zone'; zoneId: string; textVi: string }
  /** giải đủ số câu đố trong khu (câu nào cũng được) */
  | { kind: 'puzzle'; zoneId: string; count: number; textVi: string }
  | { kind: 'champion'; championId: string; textVi: string }
  /** mở đủ số rương trong khu */
  | { kind: 'chest'; zoneId: string; count: number; textVi: string }
  /** nghỉ bên lửa trại của vùng sau khi hạ Trùm: thắp lại đài lửa */
  | { kind: 'light'; mapId: RealmMapId; textVi: string }
  | { kind: 'lore'; loreIds: readonly string[]; ordered?: boolean; textVi: string }
  | { kind: 'harvest'; resourceId: string; count: number; textVi: string }
  | { kind: 'craft'; recipeIds: readonly string[]; count: number; textVi: string }
  /** phải có đủ lúc trả; máy chủ trừ khi trả nhiệm vụ */
  | { kind: 'deliver'; resourceId: string; count: number; textVi: string }
  /** mang lửa tới một người mà nghỉ không quá số lần, không đi quá số phút cho phép; quá thì lửa tắt, về người giao nhen lại */
  | { kind: 'carry'; npcId: string; maxRests: number; maxMinutes?: number; textVi: string; lines: readonly string[] }
  | { kind: 'choose'; npcId: string; textVi: string; lines: readonly string[]; choices: readonly QuestChoice[] };

export interface QuestStage {
  textVi: string;
  objectives: readonly QuestObjective[];
  /** bỏ qua chặng này khi điều kiện đã đúng (người chơi đi nhanh hơn truyện) */
  skipIf?: StoryCond;
}

export interface QuestReward {
  seal?: number;
  crystal?: number;
  materials?: Readonly<Record<string, number>>;
  resources?: Readonly<Record<string, number>>;
  supplies?: Readonly<Partial<Record<BattleSupply, number>>>;
}

export interface QuestDef {
  questId: string;
  titleVi: string;
  kind: 'main' | 'side';
  mapId: RealmMapId;
  /** việc của một khu con (chỉ để hiện tên khu) */
  zoneId?: string;
  summaryVi: string;
  /** nhiệm vụ phụ: người giao. Chính tuyến tự bắt đầu khi đặt chân tới vùng. */
  giver?: string;
  /** người nhận trả; bỏ trống = tự xong */
  turnIn?: string;
  when?: StoryCond;
  stages: readonly QuestStage[];
  offer?: readonly string[];
  /** lời nhắc khi đang làm */
  remind?: readonly string[];
  thanks?: readonly string[];
  reward: QuestReward;
  /** câu ghi vào nhật ký khi xong */
  doneVi: string;
}

const MEADOW: RealmMapId = '01-dawn-meadow';
const SNOW: RealmMapId = '02-everfrost-peaks';
const DUNES: RealmMapId = '03-sunken-dunes';
const SEA: RealmMapId = '04-abyssal-sanctum';
const FORGE: RealmMapId = '05-cinder-caldera';
const NIGHT: RealmMapId = '06-nocturne-veil';
const ZENITH: RealmMapId = '07-aurora-zenith';
const lore = (mapId: RealmMapId, ...n: number[]): string[] => n.map((i) => `${mapId}_lore_${i}`);

export const EXPEDITION_QUESTS: readonly QuestDef[] = [
  // ================================================================ CHÍNH TUYẾN
  {
    questId: 'main_1', titleVi: 'Ngọn Lửa Cuối', kind: 'main', mapId: MEADOW,
    summaryVi: 'Mang ngọn lửa làng Lò Cũ tới đài lửa của đồng cỏ.',
    stages: [
      {
        textVi: 'Từ biệt bà Nhen ở quảng trường làng.', skipIf: { boss: 'sylvan_warden' },
        objectives: [{
          kind: 'talk', npcId: 'npc_nhen', textVi: 'Nói chuyện với Bà Nhen',
          lines: [
            'Bà gói cho ít khoai khô. Ăn dọc đường, đừng ăn lúc đang chạy.',
            'Nghe bà dặn: mệt thì tìm *lửa trại* mà ngồi. Ngồi xuống là tay ấm, người khoẻ. Nhưng đêm xuống thú dữ cũng quay về chỗ cũ, nên chọn lúc hẵng ngồi.',
            '@gustave_blade|Con nhớ rồi.',
            'Mẹ con cũng nói "con nhớ rồi" y cái giọng ấy. Đi đi.',
          ],
        }],
      },
      { textVi: 'Sưởi ấm cho quen lửa.', skipIf: { boss: 'sylvan_warden' }, objectives: [{ kind: 'rest', mapId: MEADOW, textVi: 'Nghỉ ở một lửa trại trong Dawn Meadow' }] },
      { textVi: 'Con hươu già chắn đường.', skipIf: { boss: 'sylvan_warden' }, objectives: [{ kind: 'gatekeeper', gkId: '01-dawn-meadow_gk_1', textVi: 'Vượt qua Elder Stag' }] },
      ...ZONE_MAIN_STAGES[MEADOW],
      { textVi: 'Cái cây đang ôm đài lửa.', objectives: [{ kind: 'boss', bossId: 'sylvan_warden', textVi: 'Hạ Sylvan Warden' }] },
      { textVi: 'Thắp lại đài lửa đồng cỏ.', objectives: [{ kind: 'light', mapId: MEADOW, textVi: 'Nghỉ ở một lửa trại trong Dawn Meadow' }] },
    ],
    reward: { seal: 80, crystal: 80, supplies: { tonic: 1 } },
    doneVi: 'Đài lửa đồng cỏ cháy lại. Cô gái coi lửa nhớ ra tên mình: Mạ.',
  },
  {
    questId: 'main_2', titleVi: 'Người Tới Muộn', kind: 'main', mapId: SNOW,
    summaryVi: 'Một kỵ sĩ chặn đèo. Dấu móng ngựa chỉ có chiều lên.',
    stages: [
      {
        textVi: 'Hỏi người lính gác đầu đèo.', skipIf: { boss: 'boreal_chevalier' },
        objectives: [{
          kind: 'talk', npcId: 'npc_sui', textVi: 'Nói chuyện với Súi',
          lines: [
            'Báo cáo! Đoàn lửa tới thật rồi! Đội trưởng bảo sẽ có người mang lửa lên. Đội trưởng nói xong thì ngủ.',
            'Trên kia có kỵ sĩ. Không cho ai qua. Hỏi lý do thì đáp: "Để khỏi muộn." Hết báo cáo!',
          ],
        }],
      },
      { textVi: 'Ba toán quân băng giữ ba khúc đèo.', skipIf: { boss: 'boreal_chevalier' }, objectives: [{ kind: 'gatekeeper', gkId: '02-everfrost-peaks_gk_3', textVi: 'Vượt qua Glacier Lancer' }] },
      ...ZONE_MAIN_STAGES[SNOW],
      { textVi: 'Người kỵ sĩ không chịu xuống ngựa.', objectives: [{ kind: 'boss', bossId: 'boreal_chevalier', textVi: 'Hạ Boreal Chevalier' }] },
      { textVi: 'Thắp lại đài lửa trên đèo.', objectives: [{ kind: 'light', mapId: SNOW, textVi: 'Nghỉ ở một lửa trại trong Everfrost Peaks' }] },
    ],
    reward: { seal: 80, crystal: 100, supplies: { tonic: 1 } },
    doneVi: 'Đường đèo mở. Người đưa lửa tên là Bạch, và có người vẫn đợi anh.',
  },
  {
    questId: 'main_3', titleVi: 'Đêm Lặp Lại', kind: 'main', mapId: DUNES,
    summaryVi: 'Sa mạc sống mãi một buổi tối. Ai đó cứ lật ngược chiếc đồng hồ cát.',
    stages: [
      {
        textVi: 'Tìm người đọc được bia cổ.', skipIf: { boss: 'chronos_khepri' },
        objectives: [{
          kind: 'talk', npcId: 'npc_nghien', textVi: 'Nói chuyện với Thầy Nghiên',
          lines: [
            'Các cậu là người mới đầu tiên ta gặp trong… à không, trong cùng một buổi chiều, bốn mươi lần.',
            'Trong đền có ông vua già giữ đồng hồ. Vua nghèo lắm, cung điện chỉ bày mỗi mâm cơm. Ông ấy không ác. À không, ta không chắc. Nhưng ông ấy *buồn*, cái này ta chắc.',
          ],
        }],
      },
      { textVi: 'Đọc phiến đá đầu tiên.', skipIf: { boss: 'chronos_khepri' }, objectives: [{ kind: 'lore', loreIds: lore(DUNES, 1), textVi: 'Đọc Phiến Đá: Đồng Hồ' }] },
      ...ZONE_MAIN_STAGES[DUNES],
      { textVi: 'Ông vua giữ đồng hồ.', objectives: [{ kind: 'boss', bossId: 'chronos_khepri', textVi: 'Hạ Chronos Khepri' }] },
      { textVi: 'Thắp lại đài lửa sa mạc.', objectives: [{ kind: 'light', mapId: DUNES, textVi: 'Nghỉ ở một lửa trại trong Sunken Dunes' }] },
    ],
    reward: { seal: 80, crystal: 120, supplies: { spark: 1 } },
    doneVi: 'Đồng hồ đổ. Ngày mai tới được sa mạc. Ông Khê nghe trên trời đông như chợ phiên.',
  },
  {
    questId: 'main_4', titleVi: 'Đèn Dưới Đáy', kind: 'main', mapId: SEA,
    summaryVi: 'Tiếng người rơi xuống biển thành bong bóng. Con thú lớn nuốt một ngọn đèn.',
    stages: [
      {
        textVi: 'Hỏi đứa trẻ giữ bong bóng.', skipIf: { boss: 'leviathan_sovereign' },
        objectives: [{
          kind: 'talk', npcId: 'npc_oc', textVi: 'Nói chuyện với Ốc',
          lines: [
            '(thì thầm) Anh nghe cái này đi. Nhẹ tay.',
            '~Cái bong bóng nói: "Mẹ ơi, đèn kìa." Rồi im.',
            '(thì thầm) Đèn ấy giờ ở trong bụng con thú. Nó không cắn em. Nó chỉ soi em một cái rồi đi.',
          ],
        }],
      },
      ...ZONE_MAIN_STAGES[SEA],
      { textVi: 'Con thú canh ngọn đèn trong bụng.', objectives: [{ kind: 'boss', bossId: 'leviathan_sovereign', textVi: 'Hạ Leviathan Sovereign' }] },
      { textVi: 'Thắp lại đài lửa dưới biển.', objectives: [{ kind: 'light', mapId: SEA, textVi: 'Nghỉ ở một lửa trại trong Abyssal Sanctum' }] },
    ],
    reward: { seal: 80, crystal: 140, supplies: { spark: 1 } },
    doneVi: 'Bà Vịnh lấy lại ngọn đèn. Người gom tiếng nói trên trời là người làng Lò Cũ.',
  },
  {
    questId: 'main_5', titleVi: 'Lửa Có Tên', kind: 'main', mapId: FORGE,
    summaryVi: 'Quê của Park. Lò lửa lớn nhất thế gian bị khoá trái.',
    stages: [
      {
        textVi: 'Tìm người thợ rèn cuối cùng.', skipIf: { boss: 'vulcan_titan' },
        objectives: [{
          kind: 'talk', npcId: 'npc_de', textVi: 'Nói chuyện với Đe',
          lines: [
            'SƯ HUYNH PARK! Cái khiên kìa! Thầy treo bản vẽ nó trên tường, tôi ngó mỗi ngày!',
            '@bastian_aegis|Thầy đâu rồi?',
            'Trong lò! Tự khoá mình! Ba người canh cửa, ai gõ cũng đập! Sư huynh gõ to vào!',
          ],
        }],
      },
      ...ZONE_MAIN_STAGES[FORGE],
      { textVi: 'Thầy của Park khoá mình trong lò.', objectives: [{ kind: 'boss', bossId: 'vulcan_titan', textVi: 'Hạ Vulcan Titan' }] },
      { textVi: 'Thắp lại đài lửa núi.', objectives: [{ kind: 'light', mapId: FORGE, textVi: 'Nghỉ ở một lửa trại trong Cinder Caldera' }] },
    ],
    reward: { seal: 80, crystal: 160, supplies: { tonic: 1, spark: 1 } },
    doneVi: 'Thầy Đúc nhìn ra ngọn lửa lõi lam. Nó cháy bằng trí nhớ của mẹ Miran.',
  },
  {
    questId: 'main_6', titleVi: 'Lời Ru', kind: 'main', mapId: NIGHT,
    summaryVi: 'Cả một xóm trẻ con ngủ ngoan. Ngoan quá mức.',
    stages: [
      {
        textVi: 'Hỏi cậu bé thắp đèn.', skipIf: { boss: 'nocturne_weaver' },
        objectives: [{
          kind: 'talk', npcId: 'npc_dom', textVi: 'Nói chuyện với Đóm',
          lines: [
            'Anh đừng ngồi xuống! Ngồi là nghe ru, nghe ru là nằm, nằm là… Em nói nhanh nha!',
            'Cô Tơ ở cuối rừng dệt mơ cho tụi nhỏ, cô ấy tốt lắm, mà cô ấy không cho ai dậy hết! Em còn thức là tại em nói nhiều quá, tiếng ru không chen vào được!',
          ],
        }],
      },
      ...ZONE_MAIN_STAGES[NIGHT],
      { textVi: 'Người dệt giấc mơ không chịu dừng tay.', objectives: [{ kind: 'boss', bossId: 'nocturne_weaver', textVi: 'Hạ Nocturne Weaver' }] },
      { textVi: 'Thắp lại đài lửa đêm.', objectives: [{ kind: 'light', mapId: NIGHT, textVi: 'Nghỉ ở một lửa trại trong Nocturne Veil' }] },
    ],
    reward: { seal: 80, crystal: 180, supplies: { revive: 1 } },
    doneVi: 'Bọn trẻ tự thở được. Seraphina còn thiếu đúng một giọng: em gái cô.',
  },
  {
    questId: 'main_7', titleVi: 'Nơi Cất Tiếng Người', kind: 'main', mapId: ZENITH,
    summaryVi: 'Trời thấp tới mức giơ sào là chạm. Trên ấy là mười một nghìn giọng nói.',
    stages: [
      {
        textVi: 'Có tiếng người lính gọi ở mép băng.', skipIf: { boss: 'astral_painter_seraphina' },
        objectives: [{
          kind: 'talk', npcId: 'npc_canh', textVi: 'Nói chuyện với Canh',
          lines: [
            'Người sống, người sống! Đi qua hai đứa nhỏ gác cổng là tới cô ấy, tới cô ấy.',
            'Đừng ghét cô ấy. Đêm đầu tiên lên đây tôi sợ lắm, sợ lắm. Cô ấy ngồi cạnh tới sáng.',
          ],
        }],
      },
      {
        textVi: 'Hai thiên sứ canh cổng.', skipIf: { boss: 'astral_painter_seraphina' },
        objectives: [
          { kind: 'gatekeeper', gkId: '07-aurora-zenith_gk_1', textVi: 'Vượt qua Nebula Angel' },
          { kind: 'gatekeeper', gkId: '07-aurora-zenith_gk_2', textVi: 'Vượt qua Spectrum Angel' },
        ],
      },
      ...ZONE_MAIN_STAGES[ZENITH],
      { textVi: 'Đỡ cho trời khỏi sập.', objectives: [{ kind: 'boss', bossId: 'astral_painter_seraphina', textVi: 'Hạ Seraphina' }] },
    ],
    reward: { seal: 120, crystal: 220, supplies: { revive: 1 } },
    doneVi: 'Seraphina biết bà Nhen còn sống. Cô trao cây đèn cho Miran.',
  },
  {
    questId: 'main_8', titleVi: 'Lửa Về Đâu', kind: 'main', mapId: ZENITH,
    summaryVi: 'Buông để họ đi, hay chia lửa để họ ở lại. Chọn rồi không đổi được.',
    when: { questDone: 'main_7' },
    stages: [
      {
        textVi: 'Nghe Seraphina nói hết. Chọn khi đã sẵn sàng.',
        objectives: [{
          kind: 'choose', npcId: 'npc_sera', textVi: 'Chọn cùng Seraphina',
          lines: [
            'Cháu cầm cây đèn rồi đấy. Mười một nghìn người đang nín thở.',
            'Đường nào cũng có người khóc. Ta chỉ xin cháu đừng chọn vội.',
          ],
          choices: [
            {
              id: 'ending_release', textVi: 'Buông. Thổi tắt đèn, để họ đi.', set: ['ending', 'release'],
              confirmVi: 'Mẹ sẽ nhớ ra Miran trong một hơi thở rồi đi mãi. Cực quang tắt vĩnh viễn. Buông?',
              lines: ['Ừ. Thổi nhẹ thôi cháu nhé. Họ ngủ nông lắm.'],
            },
            {
              id: 'ending_share', textVi: 'Chia lửa. Mang họ về bảy đài.', set: ['ending', 'share'],
              confirmVi: 'Trời vẫn xuống mỗi trăm đêm, mỗi lần một nhẹ. Mẹ ở lại trong bếp nhưng không bao giờ nhớ ra Miran. Chia lửa?',
              lines: ['Ừ. Thế thì kiếm cái muôi. Múc tay không là bỏng đấy.'],
            },
          ],
        }],
      },
    ],
    reward: { seal: 160, crystal: 300, materials: { aurora_shard: 1 } },
    doneVi: 'Miran đã chọn. Cái bát thừa trên mâm bà Nhen có người ăn.',
  },

  // ================================================================ VÙNG I
  {
    questId: 's1_wood', titleVi: 'Củi Cho Đêm Dài', kind: 'side', mapId: MEADOW, giver: 'npc_nhen', turnIn: 'npc_nhen',
    summaryVi: 'Bếp làng sắp hết củi. Bà Nhen nhờ kiếm ít cành khô.',
    stages: [{ textVi: 'Kiếm củi cho bếp làng.', objectives: [{ kind: 'deliver', resourceId: 'wood', count: 6, textVi: 'Mang 6 củi khô cho Bà Nhen' }] }],
    offer: ['Bếp còn củi cho hai bữa. Con đi ngang thấy cây khô thì nhặt giùm bà.', 'Cây còn lá thì đừng. Nó cũng đang gắng.'],
    remind: ['Sáu cành là đủ. Nhiều hơn bà cất không hết.'],
    thanks: ['Khô. Giòn. Bẻ nghe "tách" một cái, tiếng ấy ngon hơn nhạc.', 'Cầm lấy mà đi đường. Bà có ít, con đừng từ chối.'],
    reward: { seal: 40, crystal: 40, resources: { berry: 3 } },
    doneVi: 'Bếp làng có thêm củi.',
  },
  {
    questId: 's1_hare', titleVi: 'Thỏ Gặm Mầm', kind: 'side', mapId: MEADOW, giver: 'npc_lung', turnIn: 'npc_lung',
    summaryVi: 'Đàn thỏ hung dữ gặm hết ruộng giống của làng.',
    stages: [{ textVi: 'Đuổi bớt thú phá ruộng.', objectives: [{ kind: 'hunt', unitIds: ['rabbit', 'chicken', 'briar_goblin'], count: 6, textVi: 'Hạ Windfang Hare, Hook Cockatrice hoặc Briar Goblin' }] }],
    offer: ['Thỏ. Sáu con. Chúng ăn mầm, làng ăn gió.', 'Gà với yêu tinh gai cũng tính. Tôi dễ.', 'Đừng bảo ai tôi nhờ.'],
    remind: ['Chưa đủ. Nghe tiếng gặm là biết.'],
    thanks: ['Yên rồi. Nghe được cả sâu đi.', 'Quặng này tôi đào làm đầu tên. Cho.'],
    reward: { seal: 40, crystal: 30, materials: { ore_iron: 4 } },
    doneVi: 'Ruộng giống còn mầm. Lũng bắt đầu kể rằng anh hạ cả sáu con.',
  },
  {
    questId: 's1_seasons', titleVi: 'Bốn Mùa Của Đội Gặt', kind: 'side', mapId: MEADOW, giver: 'npc_than', turnIn: 'npc_than',
    summaryVi: 'Bé Than muốn nghe bốn tấm bia của đội gặt, đúng thứ tự mùa.',
    stages: [{
      textVi: 'Đọc bốn bia theo thứ tự mùa vụ: gieo, cấy, gặt, đốt đồng. Đọc sai thì đọc lại từ đầu.',
      objectives: [{ kind: 'lore', loreIds: lore(MEADOW, 3, 1, 4, 2), ordered: true, textVi: 'Đọc bia: Gieo → Cấy → Gặt → Đốt Đồng' }],
    }],
    offer: ['Chú biết chữ không? Cháu không biết. Cháu biết mỗi chữ O.', 'Có bốn hòn đá kể chuyện mùa màng. Bà bảo phải đọc đúng thứ tự: *gieo, cấy, gặt, đốt đồng*. Chú đọc rồi về kể cháu nghe nha? Đừng đọc lộn xộn, lộn xộn là nó kể sai.'],
    remind: ['Gieo trước chú ơi! Chưa gieo sao mà gặt?'],
    thanks: ['Thế chị ấy ôm hạt ngủ thật á? Cháu cũng ôm than ngủ này!', 'Vậy mai mốt cháu cũng thành cái cây à? …Cây có được ăn bánh không?'],
    reward: { seal: 40, crystal: 50, resources: { wood: 3, fiber: 3 } },
    doneVi: 'Bốn bia kể về một cô bé hay ôm hạt cho nảy mầm.',
  },
  {
    questId: 's1_coal', titleVi: 'Hòn Than Ấm', kind: 'side', mapId: MEADOW, giver: 'npc_than', turnIn: 'npc_than', when: { boss: 'sylvan_warden' },
    summaryVi: 'Bé Than hỏi mẹ đang ở đâu. Tìm một câu nói của mẹ nó mang về.',
    stages: [
      { textVi: 'Tiếng người ngủ bay lên trời, có tiếng rơi xuống biển.', objectives: [{ kind: 'lore', loreIds: lore(SEA, 4), textVi: 'Tìm tiếng mẹ bé Than ở Abyssal Sanctum' }] },
      {
        textVi: 'Hỏi cậu bé giữ bong bóng xem mang tiếng về được không.',
        objectives: [{
          kind: 'talk', npcId: 'npc_oc', textVi: 'Hỏi Ốc về bong bóng ấy',
          lines: [
            '(thì thầm) Không mang cả cái được đâu. Lên khỏi nước là vỡ.',
            '(thì thầm) Nhưng thuộc lòng thì mang được. Em toàn mang kiểu ấy. Anh đọc lại em nghe nào.',
            '~Miran đọc lại câu nói, từng chữ một. Ốc gật đầu ở mỗi chữ.',
          ],
        }],
      },
    ],
    offer: ['Chú ơi. Cháu hỏi thật nha. Mẹ cháu nằm kia, mà mẹ cháu *đi đâu* rồi?', 'Nếu chú gặp mẹ, chú bảo mẹ là cháu nhặt được nhiều than lắm. Mẹ nói gì thì chú nhớ hết, mang về cho cháu. Nha?'],
    remind: ['Chú gặp mẹ cháu chưa? Chưa hả. Không sao. Đường xa mà.'],
    thanks: [
      '~Miran ngồi xuống cho ngang tầm mắt nó, rồi nói lại câu ấy.',
      '"Mẹ ấm hơn than mà…" Mẹ nói thế thật à?',
      '~Con bé đặt hòn than xuống đất, chùi hai tay vào áo thật kỹ, rồi chạy vào nhà.',
      '~Chiều ấy, nó nằm ấp mẹ tới lúc trời tối.',
    ],
    reward: { seal: 100, crystal: 120, supplies: { revive: 1 }, resources: { ember: 4 } },
    doneVi: 'Một câu nói đi từ đáy biển về tới chăn của một đứa bé.',
  },

  // ================================================================ VÙNG II
  {
    questId: 's2_soup', titleVi: 'Cháo Qua Đèo', kind: 'side', mapId: SNOW, giver: 'npc_tam', turnIn: 'npc_tam',
    summaryVi: 'Bà Tằm bắt đoàn học nấu một món nóng trước khi lên đèo.',
    stages: [{ textVi: 'Học nấu cho ra món.', objectives: [{ kind: 'craft', recipeIds: ['mushroom_soup', 'berry_porridge', 'herb_tea', 'moon_congee', 'bitter_broth'], count: 2, textVi: 'Nấu 2 món nước (súp, cháo, canh hoặc trà) ở lửa trại' }] }],
    offer: ['Mặt mũi tái mét thế kia mà đòi lên đèo? Biết nấu cái gì nóng không? Không à? Giời ơi.', 'Ra bếp lửa nấu cho u hai món nước. Nấu cho *chín*. Ăn hết rồi về đây u xem mặt.'],
    remind: ['Hai món. Đứng đấy nhìn u thì nước nó có sôi không?'],
    thanks: ['Hồng lên rồi đấy. Thấy chưa. Ăn vào là người nó khác.', 'Lên đèo mà lạnh thì bện Túi sưởi: ba nắm sợi cỏ, hai thanh củi. Thấy chữ "Sắp lạnh" là dùng ngay, đừng đợi run.', 'Cầm thêm nấm khô này. U cho chứ u không bán, hỏi giá là u đánh.'],
    reward: { seal: 40, crystal: 40, resources: { mushroom: 4, herb: 3 }, supplies: { tonic: 1 } },
    doneVi: 'Đoàn biết nấu món nóng. Bà Tằm khen bằng cách mắng nhỏ hơn.',
  },
  {
    questId: 's2_carry', titleVi: 'Lửa Trong Tay Áo', kind: 'side', mapId: SNOW, giver: 'npc_sui', turnIn: 'npc_vong',
    summaryVi: 'Mang một nhúm lửa từ trạm gác tới lều Vọng. Nghỉ dọc đường nhiều quá thì lửa tàn.',
    stages: [{
      textVi: 'Che lửa mà đi. Nghỉ nhiều nhất 1 lần.',
      objectives: [{
        kind: 'carry', npcId: 'npc_vong', maxRests: 1, textVi: 'Mang lửa tới Vọng, nghỉ không quá 1 lần',
        lines: ['~Miran mở tay áo. Nhúm lửa còn đỏ.', 'Anh Súi gửi ạ? Cậu ấy run thế mà vẫn nhớ tới em.'],
      }],
    }],
    offer: ['Báo cáo! Lều chị Vọng hết lửa từ hôm qua! Tôi không rời gác được!', 'Nhúm than này để trong tay áo, đi luôn thì tới. Ngồi nghỉ *quá một lần* là nó nguội. Xin giúp!'],
    remind: ['Lửa còn không? Đi đi, đi đi, nguội mất!'],
    thanks: ['Ấm. Lâu rồi tay em mới thấy có mười ngón.', 'Em có ít lá thuốc phơi. Anh cầm đi, đèo này hay xây xát.'],
    reward: { seal: 50, crystal: 50, resources: { herb: 4, resin: 1 } },
    doneVi: 'Lều Vọng lại có lửa.',
  },
  {
    questId: 's2_letter', titleVi: 'Thư Chưa Bóc', kind: 'side', mapId: SNOW, giver: 'npc_vong', turnIn: 'npc_vong', when: { boss: 'boreal_chevalier' },
    summaryVi: 'Vọng hỏi vì sao Bạch tới muộn. Câu trả lời nằm trong lá thư đóng băng.',
    stages: [
      { textVi: 'Tìm lá thư Bạch viết trên lưng ngựa.', objectives: [{ kind: 'lore', loreIds: lore(SNOW, 3), textVi: 'Đọc Thư Chưa Gửi gần đền băng' }] },
      {
        textVi: 'Trả lời Vọng.',
        objectives: [{
          kind: 'choose', npcId: 'npc_vong', textVi: 'Nói với Vọng vì sao anh tới muộn',
          lines: ['Anh đọc thư rồi. Mắt anh nói thế.', 'Em chỉ hỏi một câu. *Vì sao anh ấy tới nhà mình sau cùng?*'],
          choices: [
            {
              id: 'vong_truth', textVi: 'Nói thật: anh ấy chia cho xóm người ta trước.', set: ['vong', 'truth'],
              lines: ['…', 'Ừ. Đúng là anh ấy. Cả đời nhường người ngoài rồi về xin lỗi vợ.', 'Em giận. Giận thế này mới là giận người sống. Anh bảo anh ấy lại đây, bổ củi.'],
            },
            {
              id: 'vong_gentle', textVi: 'Nói nhẹ: bão chặn đường, không ai qua nổi.', set: ['vong', 'gentle'],
              lines: ['Bão à.', '~Chị nhìn trời rất lâu. Đêm ấy không có bão, ai ở đèo cũng biết.', 'Vâng. Bão. Em nhận câu ấy. Cảm ơn anh đã chọn cho em một câu ấm.'],
            },
          ],
        }],
      },
    ],
    offer: ['Anh ấy đứng kia mà không dám lại gần. Em cũng thế.', 'Trên đèo có lá thư anh ấy chưa gửi. Anh đọc giùm em. Em sợ đọc một mình.'],
    remind: ['Em đợi được. Em quen rồi.'],
    thanks: ['Mứt gừng trong yên ngựa, anh lấy giúp em nhé? Thôi, để anh ấy tự mang lại.'],
    reward: { seal: 60, crystal: 60, supplies: { tonic: 2 } },
    doneVi: 'Ba mươi bước tuyết giữa hai người đã có dấu chân.',
  },
  {
    questId: 's2_owl', titleVi: 'Mắt Trắng Trên Cành', kind: 'side', mapId: SNOW, giver: 'npc_sui', turnIn: 'npc_sui',
    summaryVi: 'Cú tuyết và quái đèo rình trạm gác mỗi đêm.',
    stages: [{ textVi: 'Dẹp yên quanh trạm gác.', objectives: [{ kind: 'hunt', unitIds: ['snow_owl', 'yeti_brute', 'frost_wisp'], count: 6, textVi: 'Hạ Snow Owl, Yeti Brute hoặc Frost Wisp' }] }],
    offer: ['Báo cáo! Đêm nào cũng có mắt trắng trên cành! Tôi đếm được mười hai! Chia đôi là sáu con!', 'Sáu con thôi, sáu con kia tôi nhìn lại cho chúng nó sợ!'],
    remind: ['Vẫn còn mắt! Tôi đang nhìn lại đây!'],
    thanks: ['Báo cáo: cành trống! Tôi ngủ được một khắc rồi! Một khắc mà như cả đêm!', 'Đồ này đội trưởng để dành. Đội trưởng mà dậy chắc cũng cho.'],
    reward: { seal: 40, crystal: 50, materials: { ore_iron: 6 } },
    doneVi: 'Trạm gác yên. Súi ngủ được một khắc.',
  },

  // ================================================================ VÙNG III
  {
    questId: 's3_water', titleVi: 'Nước Chia Đôi', kind: 'side', mapId: DUNES, giver: 'npc_sa', turnIn: 'npc_sa',
    summaryVi: 'Giếng chỉ đủ cho một bên: mấy cụ già ở ốc đảo, hoặc đoàn đi tìm người lạc.',
    stages: [
      {
        textVi: 'Nghe bên kia nói.',
        objectives: [{
          kind: 'talk', npcId: 'npc_ganh', textVi: 'Hỏi Lão Gánh về mấy cụ ở ốc đảo',
          lines: [
            'Năm cụ ốc đảo, răng chẳng còn răng, mỗi ngày một gáo nước giếng cầm chừng.',
            '~Lão thôi nói vần.',
            'Không có nước thì mấy cụ đi trong ba hôm. Mà không có nước thì đoàn cô Sa cũng không tìm nổi ai. Lão gánh được hàng, lão không gánh nổi câu này.',
          ],
        }],
      },
      {
        textVi: 'Chọn bên nhận nước.',
        objectives: [{
          kind: 'choose', npcId: 'npc_sa', textVi: 'Nói với Sa: nước về đâu',
          lines: ['Ngươi nghe lão Gánh rồi. Giờ nghe ta: bảy người lạc, hai đứa là trẻ con.', 'Giếng chỉ đủ một bên. Ngươi là người dưng, ngươi công bằng hơn ta. *Nói đi.*'],
          choices: [
            {
              id: 'water_camp', textVi: 'Cho mấy cụ ở ốc đảo.', set: ['water', 'camp'],
              lines: ['…Được. Ta nói rồi, ta nghe.', 'Đêm nay ta ra gọi tên bảy người ấy. Không có nước thì còn có tiếng gọi.'],
            },
            {
              id: 'water_caravan', textVi: 'Cho đoàn đi tìm người lạc.', set: ['water', 'caravan'],
              lines: ['Ngươi biết mấy cụ nói gì không? "Cho trẻ con trước." Họ nói câu ấy trước cả ngươi.', 'Ta đi đây. Ta sẽ về kịp. Ta *phải* về kịp.'],
            },
          ],
        }],
      },
    ],
    offer: ['Ngươi. Phải, ngươi. Ngươi có biết chia không?', 'Giếng này cạn. Đoàn ta cần nước đi tìm bảy người lạc cát. Mấy cụ già cần nước để sống. Hỏi lão Gánh đi, rồi về đây nói cho ta một câu.'],
    remind: ['Nước không đợi người ta nghĩ lâu đâu.'],
    thanks: ['Ngươi chọn. Ta cũng chọn nghe theo. Vậy là hai người cùng gánh.', 'Cầm lấy. Đừng cảm ơn, ta ghét.'],
    reward: { seal: 60, crystal: 70, materials: { ore_mithril: 2 } },
    doneVi: 'Một gáo nước, một câu trả lời không ai thấy nhẹ.',
  },
  {
    questId: 's3_clock', titleVi: 'Đồng Hồ Ba Ngăn', kind: 'side', mapId: DUNES, giver: 'npc_nghien', turnIn: 'npc_nghien',
    summaryVi: 'Thầy Nghiên có một câu đố không giải được bốn mươi buổi chiều.',
    stages: [
      { textVi: 'Lời giải có thể nằm trên bia.', objectives: [{ kind: 'lore', loreIds: lore(DUNES, 2), textVi: 'Đọc Phiến Đá: Bàn Tay' }] },
      {
        textVi: 'Giải câu đố.',
        objectives: [{
          kind: 'choose', npcId: 'npc_nghien', textVi: 'Giải câu đố của Thầy Nghiên',
          lines: ['Đây, cái hộp ba ngăn: *Hôm Qua, Hôm Nay, Ngày Mai*. Và một nắm cát.', 'Đề bài: "Cất nắm cát này ở đâu cho nó còn mãi?" Ta thử rồi. Ngăn nào cũng hỏng.'],
          choices: [
            { id: 'clock_past', textVi: 'Cất vào Hôm Qua.', wrong: true, lines: ['~Cát rơi vào ngăn, cứng lại thành đá.', 'Đấy! Hoá đá! À không, hoá kỷ niệm. Mà kỷ niệm thì cũng cứng.'] },
            { id: 'clock_future', textVi: 'Cất vào Ngày Mai.', wrong: true, lines: ['~Ngăn nuốt cát rồi thò ra một mảnh giấy: "Nợ một nắm."', 'Ta đang nợ nó mười chín nắm rồi.'] },
            { id: 'clock_now', textVi: 'Cất vào Hôm Nay.', wrong: true, lines: ['~Cát đầy, tràn, chảy xuống giày.', 'Giày này ta vừa giũ xong. À không, giũ chiều qua. Tức là chiều nay.'] },
            { id: 'clock_hand', textVi: 'Không cất. Ngửa bàn tay ra.', lines: ['~Miran ngửa tay. Gió lấy đi vài hạt. Phần còn lại nằm yên.', '…Ngửa tay. Nó vơi, nhưng nó *còn*. À không. À, đúng. Đúng rồi!', 'Bốn mươi buổi chiều ta chỉ lo đóng nắp.'] },
          ],
        }],
      },
    ],
    offer: ['Cậu có thích câu đố không? Ta thì ghét. À không, ta mê. Mê nên ghét.', 'Trước khi thử, cậu đọc phiến đá ở khúc hẻm. Ta dịch rồi mà không hiểu. Người trẻ có khi hiểu.'],
    remind: ['Phiến đá có hình bàn tay. Ở khúc hẻm đá ấy.'],
    thanks: ['Ta sẽ dạy lũ học trò bài này khi chúng dậy. À không. Ta dạy luôn bây giờ, chúng nghe trong mơ cũng được.'],
    reward: { seal: 50, crystal: 80, resources: { crystal: 2 } },
    doneVi: 'Muốn giữ cát, hãy ngửa bàn tay.',
  },
  {
    questId: 's3_reverse', titleVi: 'Đọc Ngược', kind: 'side', mapId: DUNES, giver: 'npc_nghien', turnIn: 'npc_nghien', when: { gk: '03-sunken-dunes_gk_2' },
    summaryVi: 'Bốn phiến đá phải đọc từ cuối về đầu thì cả nhà ông vua mới còn nguyên.',
    stages: [{
      textVi: 'Đọc ngược: Trời Xuống, Miếng Cháy, Bàn Tay, Đồng Hồ. Sai thì đọc lại từ đầu.',
      objectives: [{ kind: 'lore', loreIds: lore(DUNES, 4, 3, 2, 1), ordered: true, textVi: 'Đọc: Trời Xuống → Miếng Cháy → Bàn Tay → Đồng Hồ' }],
    }],
    offer: ['Ta vừa hiểu ra một điều kinh khủng. À không, một điều dịu dàng.', 'Bốn phiến đá, đọc xuôi thì nhà ấy mất dần. Đọc ngược thì họ *ngồi dậy*. Cậu đọc giúp ta từ phiến *Trời Xuống*, về tới *Đồng Hồ*. Ta muốn chúng được ngồi dậy một lần cho tử tế.'],
    remind: ['Trời Xuống trước. Đồng Hồ sau cùng. Đừng đảo.'],
    thanks: ['Họ ngồi dậy rồi. Dụi mắt rồi. Hỏi sao trời chưa sáng.', 'Ta nghĩ đọc tới đó thì nên gấp sách. À không. *Nên* thật.'],
    reward: { seal: 50, crystal: 80, supplies: { spark: 1 } },
    doneVi: 'Trong bốn phiến đá, một gia đình được ngồi dậy.',
  },
  {
    questId: 's3_spider', titleVi: 'Tơ Độc Trong Giếng', kind: 'side', mapId: DUNES, giver: 'npc_sa', turnIn: 'npc_sa',
    summaryVi: 'Nhện độc giăng tơ miệng giếng, lạc đà không chịu uống.',
    stages: [{ textVi: 'Dọn quái quanh giếng.', objectives: [{ kind: 'hunt', unitIds: ['venom_spider', 'sand_wyrm', 'tomb_mummy'], count: 6, textVi: 'Hạ Venom Spider, Sand Wyrm hoặc Tomb Mummy' }] }],
    offer: ['Lạc đà của ta khôn hơn ngươi. Nó không uống nước có nhện.', 'Dọn sáu con. Nhện, trùng hay xác quấn vải đều được. Ta cho lạc đà cúi đầu chào ngươi một cái.'],
    remind: ['Lạc đà còn lắc đầu. Tức là còn nhện.'],
    thanks: ['Nó uống rồi. Kìa, nó cúi đầu. Nó không cúi với ai ngoài cha ta.'],
    reward: { seal: 40, crystal: 60, materials: { ore_iron: 6 } },
    doneVi: 'Giếng sạch. Một con lạc đà cúi đầu.',
  },

  // ================================================================ VÙNG IV
  {
    questId: 's4_fish', titleVi: 'Con Cá Răng Vàng', kind: 'side', mapId: SEA, giver: 'npc_chai', turnIn: 'npc_chai',
    summaryVi: 'Ông Chài thèm một bữa cá nướng có người ngồi nghe.',
    stages: [
      { textVi: 'Nướng cá cho đúng điệu.', objectives: [{ kind: 'craft', recipeIds: ['grilled_fish', 'fisher_stew', 'smoked_fish', 'pearl_chowder', 'ember_roast'], count: 1, textVi: 'Nấu 1 món cá ở lửa trại' }] },
      { textVi: 'Để dành cho ông Chài.', objectives: [{ kind: 'deliver', resourceId: 'fish', count: 3, textVi: 'Mang 3 cá tươi cho Ông Chài' }] },
    ],
    offer: ['Cậu biết nướng cá không? Tôi câu giỏi mà nướng toàn cháy. Vợ tôi nướng mới ngon, vàng như răng con cá ấy!', 'Cậu tập nướng một mẻ. Rồi mang cho tôi ba con tươi. Tôi kể cậu nghe chuyện thật. *Thật* thật.'],
    remind: ['Nướng chưa? Cá tươi chưa? Chuyện tôi chuẩn bị xong rồi đây!'],
    thanks: ['Ngồi xuống. Chuyện thật nhé.', 'Vợ tôi đi biển thay tôi hôm tôi ốm. Thuyền không về. Không có con cá nào cười cả. Tôi bịa, vì hồi ấy bà ấy thích nghe tôi bịa.', '…Cậu không hỏi à?', '@gustave_blade|Rồi sao nữa, ông?', '~Ông cười, và kể tiếp tới khuya.'],
    reward: { seal: 50, crystal: 70, resources: { fish: 3, pearl: 1 } },
    doneVi: 'Ông Chài kể một chuyện thật, rồi bịa tiếp.',
  },
  {
    questId: 's4_bubble', titleVi: 'Bong Bóng Có Tiếng', kind: 'side', mapId: SEA, giver: 'npc_oc', turnIn: 'npc_vinh', when: { boss: 'leviathan_sovereign' },
    summaryVi: 'Trong hai trăm câu Ốc thuộc, có một câu của con trai bà Vịnh.',
    stages: [{ textVi: 'Tìm cái bong bóng của thằng câu mực.', objectives: [{ kind: 'lore', loreIds: lore(SEA, 2), textVi: 'Nghe Bong Bóng: Thằng Câu Mực ở cung bắc' }] }],
    offer: ['(thì thầm) Bà Vịnh hỏi em có câu nào của con bà không. Em có. Mà em không dám nói.', '(thì thầm) Lỡ bà nghe xong bà khóc thì sao. Anh nghe trước đi. Nó ở cung bắc, trong vỏ sò to. Rồi anh nói với bà nhé.'],
    remind: ['(thì thầm) Trong vỏ sò to ở cung bắc.'],
    thanks: [
      '@gustave_blade|"Mẹ ơi, con thấy đèn rồi. Sáng lắm."',
      '…',
      'Nó thấy. Nó *thấy*. Vậy là tôi không để tối nhịp nào. Vậy là tại sóng, không phải tại đèn.',
      '~Bà vặn nhỏ ngọn đèn, cho nó chớp. Sáng. Tắt. Sáng.',
    ],
    reward: { seal: 60, crystal: 80, supplies: { spark: 1 } },
    doneVi: 'Bà Vịnh biết con trai đã thấy đèn. Đèn biển lại chớp.',
  },
  {
    questId: 's4_breath', titleVi: 'Một Hơi', kind: 'side', mapId: SEA, giver: 'npc_lan', turnIn: 'npc_chai',
    summaryVi: 'Đưa than tới chỗ ông Chài trong một hơi, không nghỉ lần nào.',
    stages: [{
      textVi: 'Đi một mạch, không nghỉ lửa trại.',
      objectives: [{
        kind: 'carry', npcId: 'npc_chai', maxRests: 0, textVi: 'Mang than tới Ông Chài, không nghỉ lần nào',
        lines: ['~Hòn than đặt xuống bếp, kêu xèo một tiếng nhỏ.', 'Con Lặn gửi à? Nó nói được mấy chữ? Hai à? Vậy là nó thương tôi lắm đấy!'],
      }],
    }],
    offer: ['Than. Cho ông Chài.', 'Đi một hơi. *Đừng nghỉ.* Nghỉ là tắt.', 'Tôi không đi. Đi là ông ấy kể chuyện.'],
    remind: ['Còn đỏ không? Đi.'],
    thanks: ['Về bảo nó, mai tôi kể ngắn thôi. Ba khắc là cùng!'],
    reward: { seal: 50, crystal: 60, resources: { coralheart: 1 } },
    doneVi: 'Một hòn than, một hơi thở, hai chữ.',
  },
  {
    questId: 's4_corsair', titleVi: 'Chết Rồi Vẫn Cướp', kind: 'side', mapId: SEA, giver: 'npc_lan', turnIn: 'npc_lan',
    summaryVi: 'Cướp biển chết đuối bới tung đống đồ Lặn giữ cho người ta.',
    stages: [{ textVi: 'Đuổi bọn cướp và thú quanh xác tàu.', objectives: [{ kind: 'hunt', unitIds: ['drowned_corsair', 'reef_crab', 'lantern_jelly'], count: 6, textVi: 'Hạ Drowned Corsair, Reef Crab hoặc Lantern Jelly' }] }],
    offer: ['Chúng lấy nồi. Lấy lược.', 'Đồ của người chờ người nhận. Không phải của chúng.', 'Sáu đứa. Cua, sứa cũng tính.'],
    remind: ['Chưa đủ.'],
    thanks: ['Nồi về rồi. Lược về rồi.', 'Có cái nhẫn cỏ. Không phải của tôi.', '…Đẹp. Để lại chờ chủ.'],
    reward: { seal: 40, crystal: 70, materials: { ore_mithril: 3 } },
    doneVi: 'Đống đồ chờ chủ lại đủ món.',
  },

  // ================================================================ VÙNG V
  {
    questId: 's5_forge', titleVi: 'Lò Mở Hay Lò Đóng', kind: 'side', mapId: FORGE, giver: 'npc_de', turnIn: 'npc_de', when: { boss: 'vulcan_titan' },
    summaryVi: 'Đe muốn mở lò cho cả vùng. Sư cô Tro muốn khoá. Thầy Đúc để người ngoài quyết.',
    stages: [
      {
        textVi: 'Nghe sư cô Tro.',
        objectives: [{
          kind: 'talk', npcId: 'npc_tro', textVi: 'Hỏi Sư cô Tro',
          lines: [
            'Cô bé Đe gửi các vị tới. Cô bé tốt. Cô bé chưa từng ngửi mùi làng cháy.',
            'Khoá lò lại, than tôi sẽ tự tay mang cho từng nhà. Chậm, nặng, nhưng tôi *nhìn mặt từng người nhận*.',
          ],
        }],
      },
      {
        textVi: 'Trả lời Đe.',
        objectives: [{
          kind: 'choose', npcId: 'npc_de', textVi: 'Quyết: lò mở hay lò đóng',
          lines: ['SAO? Bà ấy nói hay chứ gì! Bà ấy nói hay lắm, tôi biết!', 'Mở lò thì ai cũng ấm! Có đứa xấu thì ta dạy! *Mở hay đóng?*'],
          choices: [
            {
              id: 'forge_open', textVi: 'Mở lò. Ai mượn thì ghi tên.', set: ['forge', 'open'],
              lines: ['GHI TÊN! Đúng! Ghi tên, rồi trả bằng chuyện, như hồi xưa! Thầy ơi! THẦY!', '~Trong lò, có tiếng ai hắng giọng, nghe như cười.'],
            },
            {
              id: 'forge_closed', textVi: 'Khoá lò. Để sư cô mang than đi.', set: ['forge', 'closed'],
              lines: ['…', 'Tôi không chịu. Nhưng tôi nghe. Sư huynh Park bảo thợ giỏi là thợ nghe được tiếng sắt mình không thích.', 'Tôi sẽ rèn cho bà ấy đôi quang. Nhẹ nhất. Bền nhất!'],
            },
          ],
        }],
      },
    ],
    offer: ['Thầy dậy rồi mà thầy không chịu quyết! Thầy bảo hỏi người ngoài!', 'Hỏi sư cô Tro đi, cho CÔNG BẰNG! Rồi về đây nói tôi nghe!'],
    remind: ['Nói với bà ấy chưa? CÔNG BẰNG!'],
    thanks: ['Quyết rồi thì làm! Tôi chỉ ghét cái lúc chưa quyết!'],
    reward: { seal: 60, crystal: 90, materials: { ore_adamant: 1 } },
    doneVi: 'Lò lửa lớn nhất thế gian có luật mới.',
  },
  {
    questId: 's5_potato', titleVi: 'Nửa Bên Lông Mày', kind: 'side', mapId: FORGE, giver: 'npc_khoai', turnIn: 'npc_khoai',
    summaryVi: 'Khoai hết thứ ăn kèm. Anh đổi một chuyện vui lấy rổ nấm và quả mọng.',
    stages: [{
      textVi: 'Gom đồ ăn kèm.',
      objectives: [
        { kind: 'deliver', resourceId: 'berry', count: 3, textVi: 'Mang 3 quả mọng' },
        { kind: 'deliver', resourceId: 'mushroom', count: 3, textVi: 'Mang 3 nấm' },
      ],
    }],
    offer: ['Khoai không thì khô. Tôi cần ba quả mọng, ba cây nấm. Đổi lại tôi vẽ nốt bên lông mày vui.', 'Nghe lời quá nhỉ. Giá này tôi chỉ bán cho người có khiên.'],
    remind: ['Lông mày vẫn một bên. Trông tôi như đang nghi ngờ cả thế giới.'],
    thanks: ['~Anh ta vẽ nốt. Cân. Vui hẳn.', 'Chuyện vui đây: hôm lò khoá, cả vùng tối om, đúng một bếp còn đỏ. Bếp tôi. Vì tôi ngủ quên không dập. Người ta kéo tới sưởi, khen tôi nghĩa khí. Tôi gật đầu. Gật tới giờ.'],
    reward: { seal: 40, crystal: 80, resources: { ember: 3, honey: 1 } },
    doneVi: 'Khoai có đủ hai bên lông mày.',
  },
  {
    questId: 's5_ore', titleVi: 'Bài Tốt Nghiệp', kind: 'side', mapId: FORGE, giver: 'npc_de', turnIn: 'npc_de',
    summaryVi: 'Đe cần quặng để rèn bài tốt nghiệp.',
    stages: [{ textVi: 'Kiếm quặng cho Đe.', objectives: [{ kind: 'deliver', resourceId: 'ore', count: 6, textVi: 'Mang 6 quặng cho Đe' }] }],
    offer: ['QUẶNG! Tôi thiếu quặng! Sáu cục! Bài tốt nghiệp của tôi!', 'Rèn cái gì à? BÍ MẬT! …Cái nồi. Nồi to. Cho cả làng ăn chung.'],
    remind: ['SÁU CỤC! Nặng thì chia hai chuyến!'],
    thanks: ['Nghe này! *Keng!* Nghe tiếng chưa? Đấy là tiếng nồi sẽ nấu được cháo!', '@bastian_aegis|Ta rèn khiên để đỡ. Con bé rèn nồi để cho. Nó hơn ta.'],
    reward: { seal: 40, crystal: 60, materials: { ore_mithril: 4 } },
    doneVi: 'Đe rèn một cái nồi to cho cả làng.',
  },
  {
    questId: 's5_cult', titleVi: 'Những Người Đợi Tắt', kind: 'side', mapId: FORGE, giver: 'npc_tro', turnIn: 'npc_tro',
    summaryVi: 'Vài tín đồ của sư cô Tro đi quá xa: họ dập luôn lửa của người khác.',
    stages: [{ textVi: 'Ngăn tín đồ và yêu lửa.', objectives: [{ kind: 'hunt', unitIds: ['cult_acolyte', 'ember_imp', 'lava_salamander'], count: 6, textVi: 'Hạ Cult Acolyte, Ember Imp hoặc Lava Salamander' }] }],
    offer: ['Tôi dạy họ tắt lửa *của mình*. Có người nghe thành tắt lửa của kẻ khác.', 'Lỗi của lời nói, tức là lỗi của tôi. Xin các vị ngăn họ. Đừng hả giận trên tay.'],
    remind: ['Họ vẫn còn đó. Tôi nghe tiếng bếp bị dội nước.'],
    thanks: ['Cảm ơn. Từ nay tôi sẽ nói ít hơn, và nói hết câu.'],
    reward: { seal: 40, crystal: 80, materials: { ore_mithril: 3 } },
    doneVi: 'Sư cô Tro học nói hết câu.',
  },

  // ================================================================ VÙNG VI
  {
    questId: 's6_wake', titleVi: 'Đánh Thức Mơ', kind: 'side', mapId: NIGHT, giver: 'npc_dom', turnIn: 'npc_dom', when: { boss: 'nocturne_weaver' },
    summaryVi: 'Bé Mơ vẫn ngủ mà đi. Đánh thức nó, hay để nó mơ xong?',
    stages: [
      {
        textVi: 'Hỏi cô Tơ trước.',
        objectives: [{
          kind: 'talk', npcId: 'npc_to', textVi: 'Hỏi Tơ về giấc mơ của Mơ',
          lines: ['Giấc của nó là giấc tôi dệt khéo nhất. Có mẹ ngồi đằng mũi thuyền, quay lưng.', 'Tôi không biết mặt mẹ nó nên không dệt được lúc quay lại. Giờ không có tôi, thuyền tự trôi. Có lẽ sắp vào bờ.'],
        }],
      },
      {
        textVi: 'Nói với bé Mơ.',
        objectives: [{
          kind: 'choose', npcId: 'npc_mo', textVi: 'Đánh thức Mơ, hay để em mơ xong',
          lines: ['Thuyền đi chậm rồi anh. Em thấy bờ. Mẹ sắp đứng lên.', 'Anh gọi em dậy bây giờ hả? *Hay em đợi mẹ quay lại đã?*'],
          choices: [
            {
              id: 'mo_wake', textVi: 'Dậy đi em. Ở đây có bữa sáng.', set: ['mo', 'wake'],
              lines: ['Bữa sáng có trứng không?', '~Mơ nhảy xuống khỏi thuyền. Bàn chân chạm cỏ ướt, con bé kêu lên vì lạnh.', '~Nó tan đi như hơi thở trên kính. Ở đầu xóm, có đứa bé vừa khóc oà đòi ăn.'],
            },
            {
              id: 'mo_sleep', textVi: 'Cứ đợi mẹ quay lại đã.', set: ['mo', 'sleep'],
              lines: ['~Mẹ nó đứng lên, quay lại. Không ai ngoài Mơ thấy mặt.', 'À. Mẹ có nốt ruồi ở đây này. Em quên mất.', 'Em ngồi thêm tí nữa rồi em về. Em biết đường rồi.'],
            },
          ],
        }],
      },
    ],
    offer: ['Anh ơi anh ơi, Mơ là bạn em, nó ngủ mà đi lòng vòng hoài, em nói với nó cả ngày nó cứ trả lời chuyện thuyền!', 'Giờ cô Tơ nghỉ rồi thì đánh thức được chưa? Anh hỏi cô Tơ rồi hỏi nó giùm em nha? Em không dám, lỡ em nói sai thì nó đi luôn!'],
    remind: ['Hỏi chưa anh? Nó nói gì? Nó có nhắc em không?'],
    thanks: ['Em hiểu rồi. Không sao, em đợi được. Em nói chuyện với cái đèn trong lúc đợi.', 'Nè, bướm rơi cái này, em để dành cho Mơ mà nó có nhiều rồi. Anh lấy đi.'],
    reward: { seal: 60, crystal: 100, resources: { nightsilk: 1 } },
    doneVi: 'Một đứa trẻ tự chọn lúc xuống thuyền.',
  },
  {
    questId: 's6_lullaby', titleVi: 'Bài Ru Thiếu Câu', kind: 'side', mapId: NIGHT, giver: 'npc_hoai', turnIn: 'npc_hoai',
    summaryVi: 'Bốn câu ru khắc bốn nơi. Ghép đúng vần thì thành bài, có cả câu bị giấu.',
    stages: [{
      textVi: 'Đọc bốn câu ru đúng vần. Bài mở đầu bằng "Ru em, em ngủ cho ngoan". Tiếng cuối câu trước vần với câu sau. Sai thì đọc lại từ đầu.',
      objectives: [{ kind: 'lore', loreIds: lore(NIGHT, 2, 4, 1, 3), ordered: true, textVi: 'Đọc bốn câu ru theo đúng vần' }],
    }],
    offer: ['Tôi nghe bài ấy tám năm mà lúc nào cũng hẫng. Như bước hụt bậc thang cuối.', 'Bài bắt đầu bằng *"Ru em, em ngủ cho ngoan"*. Câu sau vần với câu trước. Anh đi đọc cho đủ rồi hát lại tôi nghe. Tôi nằm đây đợi.'],
    remind: ['Vần nhé anh. "Nhà" thì vần với gì? Nghe cho kỹ.'],
    thanks: ['~Miran hát. Dở. Nhưng đủ.', '"Thì em hãy dậy, tối tăm qua rồi…"', '~Hoài nhắm mắt, rồi mở ra ngay, như vừa bị ai chạm vai.', 'Câu này… cô ấy từng hát. Cô ấy hát *đủ bài*. Tôi quên mất.'],
    reward: { seal: 60, crystal: 90, supplies: { spark: 1 } },
    doneVi: 'Bài ru có lại câu cuối.',
  },
  {
    questId: 's6_moth', titleVi: 'Bướm Ăn Đèn', kind: 'side', mapId: NIGHT, giver: 'npc_dom', turnIn: 'npc_dom',
    summaryVi: 'Đóm thắp một ngọn, bướm ăn hai ngọn.',
    stages: [{ textVi: 'Dẹp bướm và dơi quanh đèn.', objectives: [{ kind: 'hunt', unitIds: ['prism_moth', 'dusk_bat', 'hollow_wraith'], count: 6, textVi: 'Hạ Prism Moth, Dusk Bat hoặc Hollow Wraith' }] }],
    offer: ['Bướm nè, dơi nè, cả cái bóng trắng trắng kia nữa, chúng nó ăn đèn của em! Em thắp tới đâu chúng nó ăn tới đó, em đi một vòng về lại tối y như cũ!', 'Anh đuổi giùm em sáu con thôi, sáu con là em kịp thắp hết dãy phố nam!'],
    remind: ['Em nghe tiếng cánh! Còn! Chắc chắn còn!'],
    thanks: ['Sáng hết dãy luôn! Anh thấy không! Nhìn từ đây giống chuỗi hạt ha? Chị thắp đèn mà thấy chắc khen em lắm!'],
    reward: { seal: 40, crystal: 90, materials: { ore_adamant: 1 } },
    doneVi: 'Dãy phố nam sáng đủ một hàng.',
  },
  {
    questId: 's6_hoai', titleVi: 'Người Không Chịu Tỉnh', kind: 'side', mapId: NIGHT, giver: 'npc_hoai', turnIn: 'npc_hoai', when: { questDone: 's6_lullaby', boss: 'nocturne_weaver' },
    summaryVi: 'Hoài muốn nhắn vợ một câu trước khi dậy. Trên đỉnh Cực Quang có người nghe được.',
    stages: [
      {
        textVi: 'Lên Aurora Zenith, nhờ người đo tiếng tìm vợ Hoài.',
        objectives: [{
          kind: 'talk', npcId: 'npc_tuyen', textVi: 'Nhờ Tuyền tìm tiếng vợ Hoài',
          lines: [
            'Vợ anh Hoài, hai mươi sáu, hong tóc, hát bè trầm. Đợi chút. …Có. Dải thứ ba, bên trái.',
            '~Tuyền vặn núm. Trong ống nghe có tiếng cười khẽ, rồi: "Bảo anh ấy dậy đi, nằm mãi đau lưng."',
            'Đã ghi. Không có chữ nào thừa.',
          ],
        }],
      },
    ],
    offer: ['Tôi nghĩ tôi sẽ dậy.', 'Nhưng trước khi dậy, tôi muốn hỏi cô ấy có giận không. Nghe nói trên *đỉnh Cực Quang* có người nghe được tiếng xa. Anh đi tới đó, hỏi giúp tôi.'],
    remind: ['Tôi nằm mở mắt rồi. Vậy là nửa đường.'],
    thanks: ['"Nằm mãi đau lưng"… Đúng giọng cô ấy. Không giận. Chỉ càm ràm.', '~Anh ngồi dậy. Khớp lưng kêu răng rắc, và anh bật cười.', 'Đau thật. Thôi, tôi về quét sân.'],
    reward: { seal: 70, crystal: 120, supplies: { revive: 1 } },
    doneVi: 'Hoài ngồi dậy, về quét sân.',
  },

  // ================================================================ VÙNG VII
  {
    questId: 's7_names', titleVi: 'Chỗ Trống Trên Băng', kind: 'side', mapId: ZENITH, giver: 'npc_canh', turnIn: 'npc_canh',
    summaryVi: 'Canh nhờ xem tên mình còn trên băng không, và ai còn thiếu.',
    stages: [{ textVi: 'Tìm bốn dấu vết của Seraphina.', objectives: [{ kind: 'lore', loreIds: lore(ZENITH, 1, 2, 3, 4), textVi: 'Đọc cả 4 dấu vết ở Aurora Zenith' }] }],
    offer: ['Nhờ một việc, một việc. Tên tôi khắc trên băng, trên băng. Còn rõ không, xem giùm, xem giùm.', 'Với lại xem cô ấy để trống chỗ cho ai. Cô ấy lau chỗ ấy mỗi ngày, mỗi ngày.'],
    remind: ['Bốn chỗ, bốn chỗ. Chỗ cuối ở trên cao.'],
    thanks: ['Tên tôi còn? Đủ dấu? Đủ dấu! Cảm ơn, cảm ơn.', 'Chỗ trống là của bà Nhen à. Vậy chỗ ấy cứ để trống, để trống. *Để trống mới là tin vui.*'],
    reward: { seal: 60, crystal: 120, resources: { auroraglass: 1 } },
    doneVi: 'Trên băng có một chỗ trống, và đó là tin vui.',
  },
  {
    questId: 's7_watch', titleVi: 'Gác Đêm Cuối', kind: 'side', mapId: ZENITH, giver: 'npc_tuyen', turnIn: 'npc_tuyen',
    summaryVi: 'Lính gác sao làm nhiễu máy đo của Tuyền.',
    stages: [{ textVi: 'Dẹp nguồn gây nhiễu.', objectives: [{ kind: 'hunt', unitIds: ['star_sentinel', 'hollow_wraith', 'prism_moth', 'frost_wisp'], count: 7, textVi: 'Hạ quái ở Aurora Zenith' }] }],
    offer: ['Kim giật liên tục. Nguồn nhiễu: lính gác sao, bóng ma, bướm, đốm băng. Tôi đếm được bảy nguồn gần đây.', 'Dẹp đủ bảy, sai số giảm còn hai phần trăm. Tôi sẽ nghe được "mẫu số một" rõ hơn. Không phải vì chuyện riêng. Vì khoa học.'],
    remind: ['Sai số vẫn cao. Tôi đã ghi là tại gió.'],
    thanks: ['Rõ rồi. Bốn trăm bốn mươi. Ho hai tiếng.', '~Cô tháo ống nghe, lau mắt, rồi lau ống nghe.', 'Đã ghi. Chuyện riêng: một dòng.'],
    reward: { seal: 50, crystal: 120, materials: { ore_adamant: 2 } },
    doneVi: 'Tuyền nghe rõ mẫu số một.',
  },
  {
    questId: 's7_mother', titleVi: 'Tên Của Lửa', kind: 'side', mapId: ZENITH, giver: 'npc_me', turnIn: 'npc_me',
    summaryVi: 'Giọng người nhóm bếp không nhớ tên mình. Miran có thể tìm ra tên ấy.',
    stages: [
      {
        textVi: 'Hỏi thầy Đúc, hoặc nhớ lại lời mọi người, rồi gọi đúng tên mẹ.',
        objectives: [{
          kind: 'choose', npcId: 'npc_me', textVi: 'Gọi tên mẹ',
          lines: ['Cậu hỏi tên tôi à? Tôi cũng đang tìm. Nó ở ngay đầu lưỡi, như hạt muối.', '~Trong lồng đèn, *lõi lửa* sáng lên. Lửa có tên thì lõi mang màu cái tên.'],
          choices: [
            { id: 'name_nhen', textVi: '"Mẹ là Nhen."', wrong: true, lines: ['Nhen… Tên người tôi gọi bằng u. Không phải tôi.'] },
            { id: 'name_hong', textVi: '"Mẹ là Hồng."', wrong: true, lines: ['Hồng thì đỏ. Đẹp. Nhưng không phải màu áo cưới của tôi.'] },
            { id: 'name_lam', textVi: '"Mẹ là Lam."', set: ['mother_name', true], lines: ['…', 'Lam.', '~Ngọn lửa đứng thẳng lên. Không nghiêng về phía nào nữa.', 'Ừ, Lam. Mẹ tôi nhuộm chàm ba nước mới ra màu ấy. Cảm ơn cậu. Sao cậu biết?'] },
            { id: 'name_bach', textVi: '"Mẹ là Bạch."', wrong: true, lines: ['Trắng à? Tay tôi nhọ nồi quanh năm, ai đặt thế bao giờ.'] },
          ],
        }],
      },
    ],
    offer: ['Cậu ngồi đi. Tôi có chuyện nhờ, hơi kỳ.', 'Người ta gọi tôi là bác, là u, là mẹ thằng bé. Không ai gọi tên. *Cậu tìm giùm tôi cái tên được không?*', '@celine_prism|Miran, nhìn lõi lửa đi. Thầy Đúc bảo nó mang màu cái tên.'],
    remind: ['Tìm thấy chưa cậu? Không thấy cũng không sao. Ngồi thêm tí cho ấm.'],
    thanks: ['@gustave_blade|Cháu… quen một người cũng tên Lam.', 'Thế hả? Người ấy có ngân nga lúc nấu cháo không?', '@gustave_blade|Có. Bốn nốt.', '~Bà ngân. Anh ngân theo. Hai giọng lệch nhau nửa nhịp.'],
    reward: { seal: 80, crystal: 150, resources: { ember: 5 } },
    doneVi: 'Ngọn lửa lõi lam có tên. Mẹ Miran tên Lam.',
  },

  // ================================================================ KHU HOANG VÀ HẦM
  ...ZONE_QUESTS,
];

export const EXPEDITION_QUESTS_BY_ID: Readonly<Record<string, QuestDef>> = Object.fromEntries(EXPEDITION_QUESTS.map((q) => [q.questId, q]));
