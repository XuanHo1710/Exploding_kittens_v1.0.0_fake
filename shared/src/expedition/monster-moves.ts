/**
 * Đòn của quái thường, thú và Quái Gác Cổng.
 *
 * - 57 loại quái thường và thú (`MONSTER_KITS`): mỗi loại 3 đòn riêng (tên, nhịp, lời báo cách né hay đỡ)
 *   cộng Tuyệt Kỹ đơn và Tuyệt Kỹ cả đội riêng. Đòn mạnh luôn có tư thế lấy đà rõ, nhịp đầu từ 400 ms trở lên.
 *   Đợt 014: 14 loài mới (nhịp đầu từ 440 ms) và 14 biến thể. Biến thể lấy bộ đòn của loài gốc, đổi tên, đổi nguyên tố
 *   và thay ít nhất một đòn cho hợp tính chất (`VARIANT_KITS`).
 * - Gác Cổng: 3 đòn sinh từ khuôn theo kiểu AI (giữ nguyên id `<con>_m1_<kiểu>`), Tuyệt Kỹ và chiêu riêng viết tay.
 * Ba đòn xoay vòng theo tỉ lệ 50% / 30% / 20%, không dùng một đòn quá 2 lượt liền.
 * Tất định theo id quái (client và server sinh y hệt nhau).
 */

import { EXPEDITION_MONSTERS_BY_ID } from './bestiary';
import type { CombatantRuntime, EnemyAiStyle, EnemyMovePattern } from './types';

/**
 * Mọi kiểu ra đòn của quái (hợp đồng 4.1 đợt 013). Agent 3 vẽ icon cho từng giá trị, agent 5 chỉ thêm.
 * Đòn mới đợt 013: `burrow` chui đất trồi lên, `spit` phun độc, `roar` gầm làm chậm, `charge` húc thẳng,
 * `grab` vồ ôm (nên né; đỡ vẫn được vì luật "đứng yên đỡ được"), `summon` gọi đồng loại lao vào; đòn này trúng ít nhất một nhịp
 * thì gọi thêm một con thật, yếu (xem `callKin` trong boss-mechanics-wild.ts).
 */
export const ENEMY_ATTACK_ANIMS = [
  'lunge', 'combo', 'leap', 'feint', 'spin', 'dash', 'projectile', 'barrage', 'slam',
  'burrow', 'spit', 'roar', 'charge', 'grab', 'summon',
] as const;
export type EnemyAttackAnim = (typeof ENEMY_ATTACK_ANIMS)[number];

type Archetype = 'jab' | 'combo' | 'leap' | 'feint' | 'sweep' | 'pierce' | 'bolt' | 'barrage' | 'quake' | 'syncopate';

/** Tỉ lệ ra 3 đòn: đòn đặc trưng / đòn thứ hai / đòn hiểm. */
export const MONSTER_MOVE_WEIGHTS = [5, 3, 2] as const;

const POOLS: Record<EnemyAiStyle, readonly Archetype[]> = {
  brute: ['jab', 'leap', 'quake', 'combo', 'syncopate'],
  skirmisher: ['combo', 'feint', 'pierce', 'syncopate', 'jab'],
  caster: ['bolt', 'barrage', 'quake', 'sweep'],
  guardian: ['jab', 'quake', 'sweep', 'leap'],
  beast: ['jab', 'leap', 'pierce', 'combo'],
  swarm: ['jab', 'bolt', 'combo', 'feint'],
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Biến thể nhịp theo id để hai con cùng kiểu không đánh giống nhau. */
function archetype(kind: Archetype, v: number): Omit<EnemyMovePattern, 'moveId' | 'weight'> & { anim: EnemyAttackAnim } {
  switch (kind) {
    case 'jab': {
      const beats = [[430], [400, 700], [460, 660]][v % 3];
      return { nameVi: 'Lao Tới', telegraphVi: beats.length > 1 ? 'Lao tới: hai nhịp nhanh.' : 'Lao tới: một nhịp nhanh.', targetScope: 'single', hitBeatsMs: beats,
        powerMult: beats.length > 1 ? 1.1 : 1.0, beamStyle: 'slash', aim: 'random', anim: 'lunge' };
    }
    case 'combo': {
      const beats = [[380, 600, 820], [360, 560, 760, 960], [400, 600, 900]][v % 3];
      return { nameVi: 'Liên Kích', telegraphVi: `${beats.length} nhịp dồn dập.`, targetScope: 'single', hitBeatsMs: beats,
        powerMult: 1.35, beamStyle: 'slash', aim: 'lowest_hp', anim: 'combo' };
    }
    case 'syncopate':
      return { nameVi: 'Lệch Nhịp', telegraphVi: 'Hai nhát sát nhau, nhát cuối trễ.', targetScope: 'single',
        hitBeatsMs: [[400, 600, 1080], [420, 640, 1160]][v % 2], powerMult: 1.4, beamStyle: 'slash', aim: 'random', anim: 'combo' };
    case 'leap':
      return { nameVi: 'Nhảy Nện', telegraphVi: 'Nhảy cao rồi nện xuống trễ.', targetScope: 'single',
        hitBeatsMs: [[820], [900]][v % 2], powerMult: 1.6, beamStyle: 'meteor', aim: 'highest_atk', anim: 'leap' };
    case 'feint':
      return { nameVi: 'Nhử', telegraphVi: 'Nhát đầu là nhử, nhát thật rất trễ.', targetScope: 'single',
        hitBeatsMs: [[420, 1120], [380, 1060]][v % 2], powerMult: 1.45, isDelayedFeint: true, beamStyle: 'slash', aim: 'random', anim: 'feint' };
    case 'sweep':
      return { nameVi: 'Xoay Quét', telegraphVi: 'Cả đội: hai nhịp quét.', targetScope: 'all',
        hitBeatsMs: [[560, 880], [520, 840]][v % 2], powerMult: 0.85, beamStyle: 'wave', anim: 'spin' };
    case 'pierce':
      return { nameVi: 'Lao Xuyên', telegraphVi: 'Lùi lấy đà, hai nhịp sát nhau.', targetScope: 'single',
        hitBeatsMs: [[620, 820], [600, 800]][v % 2], powerMult: 1.4, beamStyle: 'slash', aim: 'lowest_hp', anim: 'dash' };
    case 'bolt':
      return { nameVi: 'Bắn Xa', telegraphVi: 'Một phát bắn từ xa.', targetScope: 'single',
        hitBeatsMs: [[660], [720]][v % 2], powerMult: 1.15, beamStyle: 'ray', aim: 'random', anim: 'projectile',
        applies: [{ status: 'element', stacks: 1, turns: 2, chance: 0.6 }] };
    case 'barrage':
      return { nameVi: 'Bắn Loạt', telegraphVi: 'Bốn phát, nhịp đều.', targetScope: 'single',
        hitBeatsMs: [480, 680, 880, 1080], powerMult: 1.3, beamStyle: 'ray', aim: 'random', anim: 'barrage' };
    case 'quake':
      return { nameVi: 'Dậm Đất', telegraphVi: 'Cả đội: một nhịp nặng.', targetScope: 'all',
        hitBeatsMs: [[760], [700]][v % 2], powerMult: 1.0, beamStyle: 'meteor', anim: 'slam' };
  }
}

const cache = new Map<string, EnemyMovePattern[]>();

/**
 * Tên riêng cho đòn số 2 và số 3 của từng Gác Cổng (theo id đòn sinh ra), để không con nào dùng tên chung
 * kiểu "Lao Tới", "Nhảy Nện". Chỉ đổi tên, nhịp và vùng nguy hiểm giữ nguyên. Id không khớp thì giữ tên chung.
 */
const GATE_MOVE_NAMES: Readonly<Record<string, string>> = {
  meadow_stag_m2_jab: 'Húc Gạc', meadow_stag_m3_pierce: 'Phóng Qua Đồng',
  moss_sentinel_m2_leap: 'Tảng Rêu Rơi', moss_sentinel_m3_sweep: 'Quét Rêu',
  gale_wolf_m2_jab: 'Vồ Gió', gale_wolf_m3_pierce: 'Lao Theo Gió',
  frost_golem_m2_leap: 'Đè Băng', frost_golem_m3_jab: 'Thụi Băng',
  snow_prowler_m2_jab: 'Vả Tuyết', snow_prowler_m3_feint: 'Rình Trong Tuyết',
  glacier_lancer_m2_barrage: 'Mưa Giáo Băng', glacier_lancer_m3_sweep: 'Quét Giáo Băng',
  dune_scorpio_m2_feint: 'Kim Nhử', dune_scorpio_m3_syncopate: 'Kẹp Lệch',
  sun_ushabti_m2_leap: 'Tượng Đổ', sun_ushabti_m3_sweep: 'Vòng Nắng',
  mirage_raider_m2_syncopate: 'Chém Ảo Nhịp', mirage_raider_m3_jab: 'Xé Gió Cát',
  abyss_serpent_m2_barrage: 'Phun Pha Lê', abyss_serpent_m3_bolt: 'Tia Nước Sâu',
  coral_warden_m2_sweep: 'Quét Khiên Vỏ', coral_warden_m3_quake: 'Nện San Hô',
  kraken_spawn_m2_leap: 'Vòi Đập', kraken_spawn_m3_syncopate: 'Vòi Lệch Nhịp',
  magma_automaton_m2_combo: 'Ba Cú Nung', magma_automaton_m3_jab: 'Thúc Pít-tông',
  cinder_drake_m2_pierce: 'Lao Cánh Lửa', cinder_drake_m3_jab: 'Táp Lửa',
  forge_executioner_m2_leap: 'Búa Nện Đe', forge_executioner_m3_combo: 'Chém Liền Tay',
  night_stalker_m2_combo: 'Liên Trảm Đêm', night_stalker_m3_feint: 'Bóng Nhử',
  luna_kitsune_m2_quake: 'Dậm Trăng', luna_kitsune_m3_sweep: 'Quét Đuôi Cáo',
  eclipse_judge_m2_quake: 'Gõ Phán Quyết', eclipse_judge_m3_bolt: 'Tia Nguyệt Thực',
  aurora_archon_left_m2_quake: 'Giáng Cánh', aurora_archon_left_m3_leap: 'Sà Từ Mây',
  aurora_archon_right_m2_bolt: 'Tia Phổ Quang', aurora_archon_right_m3_sweep: 'Quạt Bảy Sắc',
};

/** Vùng bắt đầu có Tuyệt Kỹ (phím W phản đòn). */
export const SPECIAL_FROM_REALM = 3;
/** Trọng số ra Tuyệt Kỹ của quái thường / Gác Cổng (so với 5 / 3 / 2 của ba đòn thường ≈ 17%). */
export const SPECIAL_WEIGHT = 2;
/** Trọng số Tuyệt Kỹ đánh toàn đội của quái thường / Gác Cổng (≈ 8%). */
export const SPECIAL_AOE_WEIGHT = 1;

/**
 * Tuyệt Kỹ đặc trưng của Gác Cổng (từ vùng III). Nhát thường đỡ / né được, nhát cuối chỉ W phản được.
 * `beats` là nhịp của Tuyệt Kỹ đơn, `aoe` là nhịp của Tuyệt Kỹ cả đội.
 */
const GATE_SPECIALS: Record<string, { one: string; beats: readonly number[]; all: string; aoe: readonly number[] }> = {
  dune_scorpio: { one: 'Đuôi Vàng', beats: [460, 1180], all: 'Mưa Nọc', aoe: [1120] },
  sun_ushabti: { one: 'Đĩa Lặn', beats: [620, 1300], all: 'Mặt Trời Rơi', aoe: [1200] },
  mirage_raider: { one: 'Nhát Không Bóng', beats: [400, 1060], all: 'Bão Ảo Ảnh', aoe: [1060] },
  abyss_serpent: { one: 'Nanh Pha Lê', beats: [520, 1240], all: 'Cuộn Sóng', aoe: [1180] },
  coral_warden: { one: 'Sập Vỏ', beats: [700, 1360], all: 'Rung San Hô', aoe: [1260] },
  kraken_spawn: { one: 'Vòi Kéo Đáy', beats: [440, 700, 1400], all: 'Xoáy Nuốt', aoe: [1240] },
  magma_automaton: { one: 'Đấm Nóng Chảy', beats: [640, 1400], all: 'Xả Dung Nham', aoe: [1300] },
  cinder_drake: { one: 'Hơi Lửa', beats: [420, 1100], all: 'Cánh Tro', aoe: [1140] },
  forge_executioner: { one: 'Nhát Chém Đầu', beats: [760, 1500], all: 'Lò Dậy', aoe: [1320] },
  night_stalker: { one: 'Nhát Cắt Đêm', beats: [380, 640, 1300], all: 'Màn Đêm', aoe: [1100] },
  luna_kitsune: { one: 'Trăng Trong Mắt', beats: [480, 1160], all: 'Ba Đuôi Lửa', aoe: [1160] },
  eclipse_judge: { one: 'Tuyên Phạt', beats: [660, 1400], all: 'Nhật Thực', aoe: [1280] },
  aurora_archon_left: { one: 'Kiếm Nguyện', beats: [500, 780, 1440], all: 'Cánh Phủ Trời', aoe: [1200] },
  aurora_archon_right: { one: 'Mũi Phổ Quang', beats: [500, 1260], all: 'Bảy Sắc Rơi', aoe: [1140] },
};

/**
 * Tên Tuyệt Kỹ riêng cho Gác Cổng vùng I–II (không có trong `GATE_SPECIALS`). Trước đây các con này lấy tên
 * từ danh sách dự phòng nên trùng nhau ("Trời Sập", "Sóng Đen", "Bão Tuyết"). Chỉ đổi tên, nhịp giữ nguyên.
 */
const GATE_SPECIAL_NAMES: Readonly<Record<string, { one: string; all: string }>> = {
  meadow_stag: { one: 'Gạc Cổ Thụ', all: 'Tiếng Gọi Đồng Cỏ' },
  moss_sentinel: { one: 'Nắm Đấm Rêu', all: 'Rêu Phủ Kín' },
  gale_wolf: { one: 'Nanh Lốc Xoáy', all: 'Gió Lốc Thảo Nguyên' },
  frost_golem: { one: 'Đấm Vỡ Băng', all: 'Băng Lở' },
  snow_prowler: { one: 'Vuốt Trắng', all: 'Tuyết Cuốn' },
  glacier_lancer: { one: 'Giáo Băng Xuyên', all: 'Rừng Giáo Băng' },
};

/** Tuyệt Kỹ diện rộng: đánh TOÀN ĐỘI người chơi; W counter → cả đội phản damage. */
export function monsterAoeSpecialMove(actor: Pick<CombatantRuntime, 'templateId' | 'aiStyle' | 'signatureMove'>): EnemyMovePattern {
  const key = monsterKeyOf(actor.templateId);
  const h = hash(key + ':aoe');
  const ranged = actor.aiStyle === 'caster' || actor.aiStyle === 'swarm';
  const gate = GATE_SPECIALS[key];
  const kit = MONSTER_KITS[key]?.aoe;
  if (kit) {
    const [nameVi, tellVi, beats, anim] = kit;
    return {
      moveId: `${key}_special_aoe`, nameVi, telegraphVi: `Tuyệt Kỹ cả đội: ${tellVi}. Bấm W để phản!`, targetScope: 'all', hitBeatsMs: beats,
      powerMult: actor.signatureMove ? 1.5 : 1.2, beamStyle: BEAM_OF_ANIM[anim], weight: SPECIAL_AOE_WEIGHT, anim: anim, specialFrom: 0, specialPower: 1.5,
    };
  }
  return {
    moveId: `${key}_special_aoe`,
    nameVi: gate?.all ?? GATE_SPECIAL_NAMES[key]?.all ?? ['Đất Rung', 'Bão Tuyết', 'Mưa Sao', 'Sóng Đen'][h % 4],
    telegraphVi: 'Tuyệt Kỹ cả đội: bấm W để phản!',
    targetScope: 'all',
    hitBeatsMs: gate?.aoe ?? [[1100], [1180]][h % 2],
    powerMult: actor.signatureMove ? 1.5 : 1.2,
    beamStyle: ranged ? 'wave' : 'meteor',
    weight: SPECIAL_AOE_WEIGHT,
    anim: ranged ? 'projectile' : 'slam',
    specialFrom: 0,
    specialPower: 1.5,
  };
}

/** Tuyệt Kỹ riêng của quái (chỉ W mới phản được). */
export function monsterSpecialMove(actor: Pick<CombatantRuntime, 'templateId' | 'aiStyle' | 'signatureMove' | 'nameVi'>): EnemyMovePattern {
  const key = monsterKeyOf(actor.templateId);
  const h = hash(key + ':sp');
  const elite = Boolean(actor.signatureMove);
  const ranged = actor.aiStyle === 'caster' || actor.aiStyle === 'swarm';
  const gate = GATE_SPECIALS[key];
  const kit = MONSTER_KITS[key]?.special;
  if (kit) {
    const [nameVi, tellVi, own, anim] = kit;
    // con đầu đàn: thêm một nhát thường đỡ / né được trước nhát Tuyệt Kỹ
    const beats = elite ? [620, own[0] + 260] : own;
    return {
      moveId: `${key}_special`, nameVi,
      telegraphVi: elite ? `Tuyệt Kỹ: ${tellVi}. Nhát đầu đỡ hoặc né, nhát cuối bấm W để phản!` : `Tuyệt Kỹ: ${tellVi}. Bấm W để phản!`,
      targetScope: 'single', hitBeatsMs: beats, powerMult: elite ? 2.1 : 1.6, beamStyle: BEAM_OF_ANIM[anim], aim: 'highest_atk',
      weight: SPECIAL_WEIGHT, anim: anim, specialFrom: beats.length - 1, specialPower: 1.6,
    };
  }
  const beats = gate?.beats ?? (elite ? [[620, 1180], [560, 1240]][h % 2] : [[1000], [1080], [940]][h % 3]);
  return {
    moveId: `${key}_special`,
    nameVi: gate?.one ?? GATE_SPECIAL_NAMES[key]?.one ?? ['Trăng Đỏ', 'Trời Sập', 'Nhát Hư Không', 'Lửa Đen', 'Ngày Tàn'][h % 5],
    telegraphVi: elite ? 'Tuyệt Kỹ: nhát đầu đỡ hoặc né, nhát cuối bấm W để phản!' : 'Tuyệt Kỹ: bấm W để phản!',
    targetScope: 'single',
    hitBeatsMs: beats,
    powerMult: elite ? 2.1 : 1.6,
    beamStyle: ranged ? 'ray' : 'meteor',
    aim: 'highest_atk',
    weight: SPECIAL_WEIGHT,
    anim: ranged ? 'projectile' : elite ? 'combo' : 'leap',
    specialFrom: beats.length - 1,
    specialPower: 1.6,
  };
}

/** id gốc của quái từ templateId (`wild_boar_t2` → `wild_boar`, `meadow_stag_lead` → `meadow_stag`). */
export function monsterKeyOf(templateId: string): string {
  return templateId.replace(/_t\d+$/, '').replace(/_lead$/, '');
}

/** 3 đòn tấn công của quái `actor`. Loài có trong `MONSTER_KITS` dùng bộ đòn riêng; Gác Cổng sinh từ khuôn, đòn số 1 mang tên riêng. */
export function monsterAttackMoves(actor: Pick<CombatantRuntime, 'templateId' | 'aiStyle' | 'signatureMove'>): EnemyMovePattern[] {
  const key = monsterKeyOf(actor.templateId);
  // 29 loài quái thường và thú: bộ đòn viết tay, không phụ thuộc kiểu AI
  const own = MONSTER_KIT_MOVES[key];
  if (own) return own as EnemyMovePattern[];
  const style = actor.aiStyle ?? 'brute';
  const cacheKey = `${key}|${style}|${actor.signatureMove?.nameVi ?? ''}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const h = hash(key);
  const pool = [...POOLS[style]];
  // xáo tất định theo id, lấy 3 kiểu khác nhau
  for (let i = pool.length - 1; i > 0; i--) {
    const j = (h >>> (i * 3)) % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, 3);
  const sigName = actor.signatureMove?.nameVi ?? EXPEDITION_MONSTERS_BY_ID[key]?.attackNameVi;
  const moves = picked.map((rolled, i): EnemyMovePattern => {
    // đòn đặc trưng của Gác Cổng luôn đánh một người, đúng nhịp riêng của nó
    const kind: Archetype = i === 0 && actor.signatureMove && (rolled === 'sweep' || rolled === 'quake') ? 'jab' : rolled;
    const base = archetype(kind, (h >>> (i * 5)) & 7);
    const move: EnemyMovePattern = {
      ...base,
      moveId: `${key}_m${i + 1}_${kind}`,
      weight: MONSTER_MOVE_WEIGHTS[i],
    };
    move.nameVi = GATE_MOVE_NAMES[move.moveId] ?? move.nameVi;
    if (i === 0 && sigName) {
      move.nameVi = sigName;
      // Gác Cổng giữ nhịp đặc trưng của mình cho đòn số 1
      if (actor.signatureMove) {
        move.hitBeatsMs = actor.signatureMove.hitBeatsMs;
        move.powerMult = actor.signatureMove.powerMult;
        if (move.hitBeatsMs.length > 1 && (move.anim === 'leap' || move.anim === 'projectile')) move.anim = 'combo';
        move.telegraphVi = `Đòn đặc trưng: ${move.hitBeatsMs.length} nhịp.`;
      }
    }
    return move;
  });
  cache.set(cacheKey, moves);
  return moves;
}

// ---------------------------------------------------------------- chiêu riêng thêm (đợt 012)

type ExtraRow = readonly [
  id: string, nameVi: string, telegraphVi: string, scope: 'single' | 'all', beats: readonly number[], power: number, anim: EnemyAttackAnim,
  more?: Partial<EnemyMovePattern>,
];

/** Mỗi Gác Cổng hai chiêu riêng ngoài ba đòn và Tuyệt Kỹ. */
const GATE_EXTRA: Readonly<Record<string, readonly ExtraRow[]>> = {
  meadow_stag: [
    ['antler_toss', 'Hất Gạc', 'Hai nhịp: cụng rồi hất tung lên.', 'single', [520, 980], 1.2, 'lunge'],
    ['stampede', 'Dậm Bầy', 'Cả đội: hai đợt vó dậm sát đất, nhảy qua được.', 'all', [600, 900], 0.95, 'dash'],
  ],
  moss_sentinel: [
    ['log_roll', 'Lăn Khúc Gỗ', 'Hai khúc gỗ lăn tới: nhảy qua được.', 'single', [760, 1180], 1.3, 'projectile'],
    ['spore_puff', 'Phì Bào Tử', 'Cả đội: hai bụm bào tử. Trúng thì đánh yếu đi.', 'all', [620, 1040], 0.85, 'slam', { applies: [{ status: 'atk_down', stacks: 1, turns: 2, chance: 0.6 }] }],
  ],
  gale_wolf: [
    ['gust_dash', 'Xé Gió', 'Ba lần lướt chéo, nhịp cuối trễ hơn.', 'single', [420, 660, 1000], 1.3, 'dash'],
    ['howl_cut', 'Tru Cắt', 'Cả đội: hai vòng gió loang ra.', 'all', [640, 900], 0.9, 'spin'],
  ],
  frost_golem: [
    ['boulder', 'Ném Tảng Băng', 'Một tảng băng rơi trễ, rất nặng.', 'single', [820], 1.5, 'projectile'],
    ['quake', 'Giậm Nứt', 'Cả đội: hai vết nứt chạy dưới đất.', 'all', [620, 1040], 1.0, 'slam'],
  ],
  snow_prowler: [
    ['flurry', 'Bốn Vuốt', 'Ba vuốt nhanh rồi một vuốt trễ.', 'single', [400, 620, 840, 1260], 1.4, 'combo'],
    ['whiteout', 'Tuyết Mù', 'Cả đội: tuyết che mắt, chỉ một chỗ còn sáng.', 'all', [700, 960], 0.95, 'spin'],
  ],
  glacier_lancer: [
    ['vault', 'Chống Thương Nhảy', 'Chống thương nhảy cao, cắm xuống một nhát.', 'single', [900], 1.5, 'leap'],
    ['spiral', 'Xoáy Thương', 'Bốn nhịp đều, thương quay vòng.', 'single', [440, 700, 960, 1220], 1.4, 'spin'],
  ],
  dune_scorpio: [
    ['burrow', 'Độn Cát', 'Chui xuống cát, trồi lên một nhát trễ.', 'single', [980], 1.5, 'leap'],
    ['tail_storm', 'Loạn Đuôi', 'Cả đội: ba nhát đuôi, nhịp đều.', 'all', [460, 720, 980], 1.0, 'barrage'],
  ],
  sun_ushabti: [
    ['ray_fan', 'Quạt Nắng', 'Cả đội: ba vạt nắng xoè ra, chừa khe.', 'all', [560, 860, 1160], 1.05, 'barrage'],
    ['stone_palm', 'Bàn Tay Đá', 'Bàn tay đá úp xuống: một nhịp nặng.', 'single', [880], 1.5, 'slam'],
  ],
  mirage_raider: [
    ['triple_ghost', 'Ba Bóng', 'Hai bóng giả lướt qua, người thật đến trễ.', 'single', [400, 640, 1280], 1.45, 'feint', { isDelayedFeint: true }],
    ['sand_kick', 'Đá Cát', 'Đá cát rồi chém theo. Trúng thì chậm lại.', 'single', [500, 760], 1.15, 'lunge', { applies: [{ status: 'slow', stacks: 1, turns: 2, chance: 0.6 }] }],
  ],
  abyss_serpent: [
    ['tail_ring', 'Vòng Đuôi', 'Cả đội: đuôi quét vòng, trong hẹp ngoài rộng.', 'all', [540, 900], 0.95, 'spin'],
    ['bite_chain', 'Chuỗi Cắn', 'Ba cú cắn nhanh rồi một cú trễ.', 'single', [420, 660, 900, 1300], 1.4, 'combo'],
  ],
  coral_warden: [
    ['shell_spin', 'Xoay Vỏ', 'Cả đội: vỏ xoay ba vòng, nhịp đều.', 'all', [600, 840, 1080], 1.0, 'spin'],
    ['bubble_shot', 'Bắn Bóng Nước', 'Hai bóng nước trôi chậm theo bạn.', 'single', [700, 1000], 1.2, 'projectile'],
  ],
  kraken_spawn: [
    ['ink', 'Phun Mực', 'Cả đội: một vũng mực lớn. Trúng thì chậm lại.', 'all', [720], 0.95, 'projectile', { applies: [{ status: 'slow', stacks: 1, turns: 2, chance: 0.6 }] }],
    ['grapple', 'Vòi Giật', 'Vòi quăng một nhịp, giật lại hai nhịp sát nhau.', 'single', [520, 1000, 1240], 1.4, 'combo'],
  ],
  magma_automaton: [
    ['piston', 'Pít Tông', 'Bốn cú thụt, nhịp đều như máy.', 'single', [480, 760, 1040, 1320], 1.45, 'barrage'],
    ['steam_jet', 'Phụt Hơi', 'Cả đội: hai luồng hơi chéo nhau.', 'all', [620, 980], 1.0, 'slam'],
  ],
  cinder_drake: [
    ['fire_line', 'Vệt Lửa', 'Ba vệt lửa thẳng, nhịp đều.', 'single', [560, 860, 1160], 1.35, 'projectile', { applies: [{ status: 'burn', stacks: 1, turns: 3, chance: 0.6 }] }],
    ['tail_whip', 'Quật Đuôi', 'Cả đội: đuôi quét hai lượt sát đất.', 'all', [640, 920], 1.0, 'spin'],
  ],
  forge_executioner: [
    ['chain_hook', 'Móc Xích', 'Móc xích bám theo, rồi bổ xuống.', 'single', [660, 1180], 1.4, 'lunge'],
    ['ground_split', 'Chẻ Đất', 'Cả đội: một đường nứt lớn giữa sân.', 'all', [900], 1.15, 'slam'],
  ],
  night_stalker: [
    ['shadow_step', 'Bước Bóng', 'Một nhát nhẹ, biến mất, hai nhát sau lưng.', 'single', [420, 900, 1160], 1.4, 'dash'],
    ['knife_rain', 'Mưa Dao', 'Cả đội: ba hàng dao rơi.', 'all', [520, 760, 1000], 1.05, 'barrage'],
  ],
  luna_kitsune: [
    ['foxfire_ring', 'Vòng Lửa Hồ', 'Cả đội: ba vòng lửa, ngoài rồi trong rồi ngoài.', 'all', [540, 800, 1060], 1.05, 'spin'],
    ['tail_lash', 'Roi Đuôi', 'Hai roi gần nhau, roi cuối trễ.', 'single', [460, 700, 1200], 1.35, 'combo'],
  ],
  eclipse_judge: [
    ['gavel_wave', 'Sóng Búa Tòa', 'Cả đội: búa gõ, sóng loang: nhảy qua được.', 'all', [760, 1120], 1.05, 'slam'],
    ['chain_decree', 'Xích Lệnh', 'Ba sợi xích đuổi theo một người, chậm dần.', 'single', [500, 820, 1240], 1.4, 'projectile'],
  ],
  aurora_archon_left: [
    ['feather_spears', 'Thương Lông Vũ', 'Ba ngọn lông vũ nhanh, một ngọn trễ.', 'single', [460, 700, 940, 1300], 1.45, 'barrage'],
    ['halo_slam', 'Nện Vòng Sáng', 'Cả đội: hai vòng sáng úp xuống, trống ở giữa.', 'all', [820, 1160], 1.05, 'slam'],
  ],
  aurora_archon_right: [
    ['prism_sweep', 'Quét Lăng Kính', 'Cả đội: ba tia quét từ trái qua phải.', 'all', [520, 780, 1040], 1.05, 'spin'],
    ['light_lance', 'Mũi Sáng', 'Một mũi sáng xuyên thẳng, rất trễ.', 'single', [960], 1.55, 'dash'],
  ],
};

/** Mỗi quái thường một chiêu riêng. */
const MONSTER_EXTRA: Readonly<Record<string, readonly ExtraRow[]>> = {
  verdant_slime: [
    ['bounce', 'Nảy Ba Lần', 'Nảy ba lần, nhịp đều.', 'single', [460, 760, 1060], 1.2, 'leap'],
  ],
  briar_goblin: [
    ['bomb', 'Ném Bọc Gai', 'Một bọc gai rơi trễ.', 'single', [720], 1.2, 'projectile', { applies: [{ status: 'bleed', stacks: 1, turns: 2, chance: 0.6 }] }],
  ],
  highway_bandit: [
    ['net', 'Quăng Lưới', 'Tấm lưới bay theo bạn. Trúng thì chậm lại.', 'single', [640], 1.0, 'projectile', { applies: [{ status: 'slow', stacks: 1, turns: 2, chance: 0.7 }] }],
  ],
  frost_wisp: [
    ['spiral', 'Xoắn Giá', 'Ba nhịp xoắn quanh người.', 'single', [420, 660, 900], 1.25, 'barrage'],
  ],
  yeti_brute: [
    ['snowball', 'Ném Bóng Tuyết', 'Một bóng tuyết to, rơi trễ.', 'single', [780], 1.35, 'projectile'],
  ],
  sand_wyrm: [
    ['spit', 'Nhổ Cát', 'Hai bụm cát bắn thẳng.', 'single', [620, 900], 1.2, 'projectile'],
  ],
  tomb_mummy: [
    ['curse_wave', 'Sóng Nguyền', 'Cả đội: một làn sóng sát đất, nhảy qua được.', 'all', [700], 0.9, 'slam', { applies: [{ status: 'atk_down', stacks: 1, turns: 2, chance: 0.5 }] }],
  ],
  venom_spider: [
    ['web_trap', 'Bẫy Tơ', 'Giăng tơ dưới chân. Trúng thì chậm lại.', 'single', [560], 1.0, 'projectile', { applies: [{ status: 'slow', stacks: 1, turns: 2, chance: 0.7 }] }],
  ],
  lantern_jelly: [
    ['arc', 'Vòng Điện', 'Cả đội: hai vòng điện loang ra.', 'all', [540, 840], 0.85, 'spin'],
  ],
  drowned_corsair: [
    ['pistol', 'Súng Ướt', 'Phát đầu xịt, phát sau mới thật.', 'single', [460, 1060], 1.35, 'feint', { isDelayedFeint: true }],
  ],
  ember_imp: [
    ['fire_trail', 'Vệt Than', 'Ba đốm than chạy theo chân.', 'single', [480, 720, 960], 1.25, 'dash', { applies: [{ status: 'burn', stacks: 1, turns: 2, chance: 0.6 }] }],
  ],
  lava_salamander: [
    ['roll', 'Lăn Lửa', 'Cuộn tròn lăn qua hai lượt.', 'single', [600, 980], 1.25, 'dash'],
  ],
  cult_acolyte: [
    ['circle', 'Vòng Nghi Thức', 'Cả đội: vòng chú sáng lên, chỉ giữa vòng là an toàn.', 'all', [820], 1.0, 'slam'],
  ],
  dusk_bat: [
    ['screech', 'Tiếng Rít', 'Cả đội: một vòng âm thanh, nhịp sớm.', 'all', [580], 0.85, 'spin'],
  ],
  hollow_wraith: [
    ['pass', 'Xuyên Qua', 'Lướt xuyên qua rồi quay lại.', 'single', [680, 1160], 1.3, 'dash'],
  ],
  prism_moth: [
    ['dust', 'Rắc Phấn', 'Cả đội: hai lớp phấn rơi theo ô.', 'all', [520, 800], 0.85, 'spin'],
  ],
  star_sentinel: [
    ['orbit', 'Sao Quay', 'Ba ngôi sao quay vòng, nhịp đều.', 'single', [440, 740, 1040], 1.3, 'spin'],
  ],
};

const BEAM_OF_ANIM: Readonly<Record<EnemyAttackAnim, EnemyMovePattern['beamStyle']>> = {
  lunge: 'slash', combo: 'slash', leap: 'meteor', feint: 'slash', spin: 'wave', dash: 'slash', projectile: 'ray', barrage: 'ray', slam: 'meteor',
  burrow: 'meteor', spit: 'ray', roar: 'wave', charge: 'slash', grab: 'slash', summon: 'wave',
};


function extraMove(key: string, row: ExtraRow, weight: number, cooldown: number): EnemyMovePattern {
  const [id, nameVi, telegraphVi, targetScope, hitBeatsMs, powerMult, anim, more] = row;
  return { moveId: `${key}_${id}`, nameVi, telegraphVi, targetScope, hitBeatsMs, powerMult, beamStyle: BEAM_OF_ANIM[anim], aim: 'random', anim: anim, weight, cooldown, ...more };
}

export const GATE_EXTRA_MOVES: Readonly<Record<string, readonly EnemyMovePattern[]>> = Object.fromEntries(
  Object.entries(GATE_EXTRA).map(([key, rows]) => [key, rows.map((r) => extraMove(key, r, 3, 2))]),
);
export const MONSTER_EXTRA_MOVES: Readonly<Record<string, readonly EnemyMovePattern[]>> = Object.fromEntries(
  Object.entries(MONSTER_EXTRA).map(([key, rows]) => [key, rows.map((r) => extraMove(key, r, 2, 2))]),
);

// ---------------------------------------------------------------- bộ đòn riêng của 29 loài (đợt 013)

type KitRow = readonly [
  tail: string, nameVi: string, telegraphVi: string, scope: 'single' | 'all', beats: readonly number[], power: number, anim: EnemyAttackAnim,
  more?: Partial<EnemyMovePattern>,
];
/** Tuyệt Kỹ: tên, mô tả ngắn (đặt vào lời báo), nhịp, kiểu ra đòn. */
type KitSpecial = readonly [nameVi: string, tellVi: string, beats: readonly number[], anim: EnemyAttackAnim];
export interface MonsterKit {
  /** đòn đặc trưng (50%), đòn thứ hai (30%), đòn hiểm (20%) */
  moves: readonly [KitRow, KitRow, KitRow];
  special: KitSpecial;
  aoe: KitSpecial;
}

type Applies = NonNullable<EnemyMovePattern['applies']>;
const st = (status: string, turns: number, chance: number): Applies => [{ status, stacks: 1, turns, chance }];
// đòn gây mất máu theo lượt thì sức đánh tức thời thấp hơn, để tổng sát thương không tăng
const BLEED = st('bleed', 2, 0.5);
// Trúng Độc (nhẹ hơn Xuất Huyết, xem POISON trong combat-rules.ts): đòn phun nọc và cắn nanh độc
const VENOM = st('poison', 3, 0.6);
const FANG = st('poison', 2, 0.5);
const BURN = st('burn', 2, 0.5);
const SLOW = st('slow', 2, 0.5);
const WEAK = st('atk_down', 2, 0.5);
const CHILL = st('frostbite', 2, 0.5);
const SOFT = st('def_down', 2, 0.5);
const FEINT: Partial<EnemyMovePattern> = { isDelayedFeint: true };

/**
 * Mỗi loài một bộ đòn hợp với thân hình và tính nết. Lời báo luôn nói cách né hay đỡ, khớp với mẫu hiểm hoạ
 * trong `realtime-patterns-wild.ts`: vòng tròn thì bước ra, đường thẳng thì lướt ngang, sóng thì nhảy qua.
 */
const SPECIES_KITS: Readonly<Record<string, MonsterKit>> = {
  // ---------------------------------------------------------------- Vùng I
  verdant_slime: {
    moves: [
      ['flop', 'Nảy Đổ Ụp', 'Nảy cao rồi đổ ụp xuống. Bước ra khỏi bóng tròn.', 'single', [700], 1.1, 'leap'],
      ['acid', 'Nhổ Axit', 'Phồng má nhổ axit. Bước tránh, trúng thì rát hai lượt.', 'single', [620], 0.95, 'spit', { applies: BLEED }],
      ['roll', 'Lăn Đè', 'Cuộn tròn lăn qua hai lượt. Lướt sang ngang mỗi lượt.', 'single', [640, 980], 1.2, 'charge'],
    ],
    special: ['Suối Nhớt', 'nhớt phun thành cột dưới chân', [1000], 'spit'],
    aoe: ['Tách Ba Nổ Tung', 'tách làm ba rồi cùng nổ', [1120], 'summon'],
  },
  briar_goblin: {
    moves: [
      ['zig_stab', 'Đâm Lạng Lách', 'Chạy lạng lách, đâm ba nhát đều. Đỡ từng nhát.', 'single', [440, 680, 920], 1.3, 'combo'],
      ['somersault', 'Lộn Nhào Đâm', 'Lộn qua đầu, đâm xuống một nhát trễ. Bước ra khỏi vòng.', 'single', [800], 1.4, 'leap'],
      ['dirt_feint', 'Hất Đất Nhử', 'Hất đất nhử trước, dao tới rất trễ. Đừng đỡ sớm.', 'single', [460, 1120], 1.4, 'feint', FEINT],
    ],
    special: ['Phục Kích Bụi Gai', 'nấp vào bụi rồi đâm lén', [980], 'dash'],
    aoe: ['Lốc Dao Gai', 'xoay tít, dao gai văng khắp nơi', [1100], 'spin'],
  },
  wild_boar: {
    moves: [
      ['tusk_toss', 'Hất Nanh', 'Cúi đầu hất nanh hai lượt. Đỡ từng lượt.', 'single', [480, 780], 1.2, 'lunge'],
      ['mud_charge', 'Húc Bùn', 'Cào đất rồi húc thẳng một đường. Lướt sang ngang.', 'single', [840], 1.5, 'charge'],
      ['root_up', 'Ủi Rễ', 'Ủi ba cái, cái cuối mạnh và trễ. Đỡ từng cái.', 'single', [440, 680, 960], 1.3, 'combo'],
    ],
    special: ['Nanh Đá Lở', 'quay đầu húc tung đá', [1080], 'charge'],
    aoe: ['Cả Đàn Giẫm', 'gọi cả đàn heo giẫm qua', [1180], 'summon'],
  },
  red_fox: {
    moves: [
      ['snap', 'Đớp Nhanh', 'Hai cú đớp nhanh. Đỡ từng cú.', 'single', [460, 700], 1.05, 'lunge'],
      ['fire_spit', 'Phì Lửa', 'Há miệng phì lửa. Bước tránh, trúng thì bỏng hai lượt.', 'single', [640], 0.95, 'spit', { applies: BURN }],
      ['circle_pounce', 'Vờn Rồi Vồ', 'Chạy vòng rồi vồ một nhịp trễ. Lùi hoặc lướt né.', 'single', [860], 1.35, 'grab'],
    ],
    special: ['Hồ Hỏa Xuyên Tâm', 'hoá lửa lao xuyên qua người', [1000], 'dash'],
    aoe: ['Đuôi Lửa Xoáy', 'quay đuôi lửa thành vòng', [1140], 'spin'],
  },
  rabbit: {
    moves: [
      ['hind_kick', 'Đá Hậu Kép', 'Quay lưng đá hai cú. Đỡ từng cú.', 'single', [440, 680], 1.05, 'lunge'],
      ['hole_pop', 'Chui Hang', 'Chui xuống hang, ụ đất bò theo bạn. Chạy khỏi ụ trước khi nó trồi lên.', 'single', [900], 1.3, 'burrow'],
      ['gust_kick', 'Đá Gió', 'Đá ra một luồng gió thẳng. Đỡ hoặc bước tránh.', 'single', [700], 1.1, 'projectile'],
    ],
    special: ['Thỏ Trăng Giáng', 'nhảy lên tận trăng rồi giáng xuống', [1000], 'leap'],
    aoe: ['Hang Sập', 'cả đồng cỏ sụt thành hang', [1100], 'burrow'],
  },
  chicken: {
    moves: [
      ['peck_flurry', 'Mổ Liên Hồi', 'Ba cú mổ đều tay. Đỡ từng cú.', 'single', [460, 680, 900], 1.15, 'combo'],
      ['crow_blast', 'Gáy Vang', 'Cả đội: tiếng gáy loang ra. Nhảy qua vòng sóng để khỏi bị chậm.', 'all', [720], 0.5, 'roar', { applies: SLOW }],
      ['spur_drop', 'Đạp Cựa', 'Vỗ cánh bay lên, đạp cựa xuống. Bước ra khỏi vòng.', 'single', [820], 1.4, 'leap'],
    ],
    special: ['Gáy Bình Minh', 'gáy một tiếng xé tai', [1000], 'roar'],
    aoe: ['Tắm Bụi Gai', 'lăn trong bụi, gai bắn tung', [1180], 'spin'],
  },
  sheep: {
    moves: [
      ['ram_charge', 'Lùi Rồi Húc', 'Lùi lấy đà rồi húc thẳng. Lướt sang ngang.', 'single', [760], 1.3, 'charge'],
      ['horn_hook', 'Móc Sừng', 'Móc sừng hai lượt, trái rồi phải. Đỡ từng lượt.', 'single', [460, 720], 1.1, 'lunge'],
      ['moss_stomp', 'Dậm Rêu', 'Cả đội: dậm chân, sóng rêu chạy ra. Nhảy qua sóng.', 'all', [780], 0.85, 'slam'],
    ],
    special: ['Xoáy Sừng Rêu', 'xoay tròn húc vào một người', [1000], 'spin'],
    aoe: ['Bung Lông Rêu', 'lông rêu bung nổ khắp sân', [1180], 'slam'],
  },
  highway_bandit: {
    moves: [
      ['cross_cut', 'Chém Chéo', 'Trượt tới chém chéo hai nhát. Đỡ từng nhát.', 'single', [460, 700], 1.3, 'dash'],
      ['cloak_twirl', 'Xoay Áo Choàng', 'Xoay áo che mắt, nhát thật tới rất trễ. Chờ rồi mới đỡ.', 'single', [440, 1080], 1.35, 'feint', FEINT],
      ['knife_toss', 'Phóng Dao', 'Phóng hai con dao thẳng. Đỡ hoặc bước tránh.', 'single', [600, 860], 1.1, 'projectile'],
    ],
    special: ['Đâm Trong Khói', 'tan vào khói, hiện ra trên đầu', [980], 'dash'],
    aoe: ['Quạt Dao', 'xoè một quạt dao bay tới', [1100], 'barrage'],
  },
  // ---------------------------------------------------------------- Vùng II
  frost_wisp: {
    moves: [
      ['ice_needle', 'Kim Băng', 'Ba kim băng bay thẳng, nhịp đều. Đỡ từng kim.', 'single', [480, 720, 960], 1.2, 'barrage'],
      ['frost_breath', 'Hơi Giá', 'Cả đội: phả hơi giá sát đất. Nhảy qua, trúng thì tê cóng.', 'all', [700], 0.75, 'spit', { applies: CHILL }],
      ['shatter_drop', 'Rơi Vỡ', 'Bay cao rồi rơi vỡ tung. Bước ra khỏi vòng.', 'single', [820], 1.4, 'leap'],
    ],
    special: ['Chong Chóng Băng', 'xoay thành chong chóng băng', [1000], 'spin'],
    aoe: ['Bão Tuyết Con', 'cuốn tuyết thành bão nhỏ', [1100], 'spin'],
  },
  yeti_brute: {
    moves: [
      ['haymaker', 'Tát Ngang', 'Vung tay tát ngang hai lượt. Đỡ hoặc nhảy qua.', 'single', [520, 840], 1.25, 'lunge'],
      ['chest_roar', 'Đấm Ngực Gầm', 'Cả đội: đấm ngực gầm vang. Nhảy qua vòng sóng để khỏi bị chậm.', 'all', [760], 0.8, 'roar', { applies: SLOW }],
      ['bear_hug', 'Ôm Siết', 'Dang tay lao tới ôm siết. Lùi hoặc lướt né.', 'single', [880], 1.5, 'grab'],
    ],
    special: ['Cú Ôm Lở Tuyết', 'ôm chặt rồi quật xuống tuyết', [1080], 'grab'],
    aoe: ['Động Đất Băng', 'đập đất, băng nứt toác', [1100], 'slam'],
  },
  snow_owl: {
    moves: [
      ['silent_glide', 'Lượn Không Tiếng', 'Lượn qua hai lượt, không một tiếng động. Lướt sang ngang.', 'single', [480, 760], 1.2, 'dash'],
      ['head_turn', 'Quay Đầu Nhử', 'Quay đầu nhìn nhử, vuốt thật tới rất trễ. Chờ rồi mới đỡ.', 'single', [460, 1140], 1.4, 'feint', FEINT],
      ['wing_gust', 'Quạt Gió Cánh', 'Cả đội: đập cánh thành luồng gió. Nhảy qua để khỏi bị chậm.', 'all', [700], 0.5, 'roar', { applies: SLOW }],
    ],
    special: ['Bổ Nhào Đêm', 'vút lên cao rồi bổ nhào', [1000], 'leap'],
    aoe: ['Cánh Bão', 'quạt cánh thành bão', [1100], 'spin'],
  },
  mountain_goat: {
    moves: [
      ['horn_charge', 'Húc Sừng', 'Cúi sừng húc thẳng một đường. Lướt sang ngang.', 'single', [800], 1.45, 'charge'],
      ['hoof_kick', 'Đá Móng', 'Hất móng đá hai cú. Đỡ từng cú.', 'single', [460, 720], 1.1, 'lunge'],
      ['rock_slide', 'Đá Lở', 'Cả đội: dậm vách, đá lăn xuống. Nhảy qua hàng đá.', 'all', [780], 0.9, 'slam'],
    ],
    special: ['Lao Xuống Vực', 'nhảy từ vách lao xuống', [1000], 'leap'],
    aoe: ['Dậm Băng Vỡ', 'dậm vỡ cả mặt băng', [1180], 'slam'],
  },
  // ---------------------------------------------------------------- Vùng III
  sand_wyrm: {
    moves: [
      ['sand_bite', 'Táp Cát', 'Bật như lò xo, táp hai cái. Đỡ từng cái.', 'single', [500, 800], 1.2, 'lunge'],
      ['tunnel', 'Đào Hầm', 'Chui xuống cát, ụ cát bò theo bạn. Chạy khỏi ụ trước khi nó trồi lên.', 'single', [920], 1.35, 'burrow'],
      ['tail_whip', 'Trườn Quất', 'Trườn ngang quất đuôi ba lượt. Đỡ hoặc nhảy qua.', 'single', [460, 700, 940], 1.25, 'combo'],
    ],
    special: ['Hố Cát Nuốt', 'trồi lên há miệng nuốt', [1080], 'burrow'],
    aoe: ['Xoáy Hố Cát', 'cả sân xoáy thành hố cát', [1100], 'slam'],
  },
  tomb_mummy: {
    moves: [
      ['bandage_lash', 'Quất Băng Vải', 'Quất băng vải hai lượt. Đỡ hoặc nhảy qua.', 'single', [520, 820], 1.15, 'lunge'],
      ['bandage_snare', 'Băng Vải Trói', 'Băng vải phóng ra trói chân. Lùi hoặc lướt né, trúng thì chậm lại.', 'single', [860], 1.2, 'grab', { applies: SLOW }],
      ['scarab_swarm', 'Gọi Bọ Hung', 'Đàn bọ hung bò tới, ba đợt. Bị trúng thì một xác ướp hầu đứng dậy. Đỡ từng đợt.', 'single', [480, 720, 960], 1.2, 'summon'],
    ],
    special: ['Dậy Từ Mộ', 'chui xuống cát, đứng dậy sau lưng', [1000], 'burrow'],
    aoe: ['Mộ Cát', 'cát dâng lên chôn cả đội', [1100], 'slam'],
  },
  desert_camel: {
    moves: [
      ['side_kick', 'Đá Ngang', 'Nghiêng mình đá ngang hai cú. Đỡ từng cú.', 'single', [500, 780], 1.15, 'lunge'],
      ['spit_glob', 'Nhổ Nước Bọt', 'Ngửa cổ nhổ một bãi to. Bước tránh, trúng thì chậm lại.', 'single', [640], 0.95, 'spit', { applies: SLOW }],
      ['sand_kick', 'Hất Cát', 'Cả đội: ngồi phịch xuống, cát dâng thành sóng. Nhảy qua sóng cát.', 'all', [760], 0.85, 'slam'],
    ],
    special: ['Phun Bão Cát', 'phun cả cơn bão cát', [1080], 'spit'],
    aoe: ['Quẫy Bướu', 'quẫy bướu hất tung cát', [1100], 'slam'],
  },
  venom_spider: {
    moves: [
      ['fang_strike', 'Cắn Nanh Độc', 'Rướn hai chân trước, cắn hai cái. Đỡ từng cái, trúng thì ngấm độc.', 'single', [520, 760], 1.0, 'lunge', { applies: FANG }],
      ['poison_spit', 'Phun Nọc', 'Phun một tia nọc xanh. Bước tránh, trúng thì ngấm độc ba lượt.', 'single', [640], 0.9, 'spit', { applies: VENOM }],
      ['silk_drop', 'Đu Tơ Bổ', 'Đu tơ lên cao rồi bổ xuống. Bước ra khỏi vòng.', 'single', [860], 1.35, 'leap'],
    ],
    special: ['Cuộn Kén Độc', 'buông tơ cuốn người thành kén', [1000], 'grab'],
    aoe: ['Lưới Trời', 'giăng lưới phủ cả sân', [1180], 'spin'],
  },
  // ---------------------------------------------------------------- Vùng IV
  lantern_jelly: {
    moves: [
      ['tentacle_zap', 'Quất Tua Điện', 'Ba tua điện quất đều tay. Đỡ từng tua.', 'single', [480, 720, 960], 1.2, 'combo'],
      ['bubble_bomb', 'Bóng Điện', 'Thả hai bóng điện trôi chậm. Đỡ hoặc bước tránh.', 'single', [560, 860], 1.1, 'projectile'],
      ['engulf', 'Chụp Ôm', 'Bay lên rồi chụp xuống ôm đầu. Lùi hoặc lướt né.', 'single', [900], 1.35, 'grab'],
    ],
    special: ['Chụp Điện Giật', 'chụp lên đầu rồi phóng điện', [1000], 'grab'],
    aoe: ['Chuông Giông', 'rung như chuông, sét nổ khắp sân', [1180], 'spin'],
  },
  drowned_corsair: {
    moves: [
      ['fencing', 'Đấu Kiếm', 'Ba nhát kiếm, nhát cuối trễ hơn. Đỡ từng nhát.', 'single', [460, 700, 1000], 1.28, 'combo'],
      ['sea_sway', 'Say Sóng', 'Lảo đảo như say sóng, nhát thật rất trễ. Chờ rồi mới đỡ.', 'single', [440, 1100], 1.35, 'feint', FEINT],
      ['tide_rush', 'Cưỡi Sóng Lao', 'Cưỡi sóng lao thẳng tới. Lướt sang ngang.', 'single', [820], 1.35, 'charge'],
    ],
    special: ['Sóng Cuốn Đáy', 'cưỡi sóng lớn đè xuống', [980], 'charge'],
    aoe: ['Kéo Lườn Tàu', 'vung xích quét quanh mình', [1180], 'spin'],
  },
  reef_crab: {
    moves: [
      ['claw_pinch', 'Kẹp Càng', 'Giơ càng lao tới kẹp. Lùi hoặc lướt né.', 'single', [820], 1.4, 'grab'],
      ['scuttle_snap', 'Bò Ngang Kẹp', 'Bò ngang rồi kẹp ba cái đều. Đỡ từng cái.', 'single', [460, 700, 940], 1.2, 'combo'],
      ['bubble_spit', 'Phun Bọt', 'Cả đội: phun bọt tràn ra. Nhảy qua làn bọt, trúng thì chậm lại.', 'all', [740], 0.8, 'spit', { applies: SLOW }],
    ],
    special: ['Đánh Úp Sườn', 'bò vòng ra sau đánh úp', [1000], 'dash'],
    aoe: ['Lốc Bọt', 'xoay càng thành lốc bọt', [1180], 'spin'],
  },
  sea_turtle: {
    moves: [
      ['shell_spin', 'Mai Xoay', 'Rụt vào mai, xoay lao thẳng tới. Lướt sang ngang.', 'single', [780], 1.3, 'charge'],
      ['neck_snap', 'Đớp Cổ Dài', 'Rướn cổ đớp hai lần, chậm mà chắc. Đỡ từng lần.', 'single', [600, 900], 1.15, 'lunge'],
      ['tide_heave', 'Dâng Sóng', 'Cả đội: dập mai, sóng dâng lên. Nhảy qua sóng.', 'all', [800], 0.85, 'slam'],
    ],
    special: ['Cắn Đáy Sâu', 'rướn cổ đớp từ dưới nước', [1080], 'lunge'],
    aoe: ['Xoáy Thuỷ Triều', 'xoay mai cuốn nước thành xoáy', [1180], 'spin'],
  },
  // ---------------------------------------------------------------- Vùng V
  ember_imp: {
    moves: [
      ['fire_juggle', 'Tung Hứng Lửa', 'Tung ba quả lửa nhỏ, nhịp đều. Đỡ từng quả.', 'single', [460, 700, 940], 1.15, 'barrage'],
      ['flame_spit', 'Khạc Lửa', 'Lộn ngược khạc lửa thành vũng. Bước tránh, trúng thì bỏng hai lượt.', 'single', [620], 0.95, 'spit', { applies: BURN }],
      ['cartwheel', 'Nhào Bánh Xe', 'Nhào lộn bánh xe lao thẳng. Lướt sang ngang.', 'single', [760], 1.3, 'charge'],
    ],
    special: ['Sao Băng Lửa', 'bay vút lên rồi lao xuống như sao băng', [1000], 'leap'],
    aoe: ['Múa Vòng Lửa', 'múa thành vòng lửa quanh sân', [1100], 'spin'],
  },
  lava_salamander: {
    moves: [
      ['belly_slide', 'Trượt Bụng', 'Trượt bụng lao thẳng trên dung nham. Lướt sang ngang.', 'single', [700], 1.35, 'charge'],
      ['magma_dive', 'Độn Dung Nham', 'Lặn vào dung nham, vũng lửa bò theo bạn. Chạy khỏi vũng trước khi nó trồi lên.', 'single', [900], 1.45, 'burrow'],
      ['snap_tail', 'Đớp Rồi Quật', 'Đớp hai cái rồi quật đuôi. Đỡ, hoặc nhảy qua cú đuôi.', 'single', [460, 700, 960], 1.3, 'combo'],
    ],
    special: ['Phun Dung Nham', 'phun cột dung nham', [1000], 'spit'],
    aoe: ['Xoắn Than', 'cuộn mình xoắn than hồng', [1180], 'spin'],
  },
  cult_acolyte: {
    moves: [
      ['staff_arc', 'Khua Gậy', 'Khua gậy vòng cung hai lượt. Đỡ hoặc nhảy qua.', 'single', [520, 820], 1.15, 'lunge'],
      ['call_shades', 'Gọi Bóng Tín Đồ', 'Ba bóng tín đồ lao vào. Bị trúng thì một bóng ở lại đánh tiếp. Đỡ từng bóng.', 'single', [480, 740, 1000], 1.2, 'summon'],
      ['dark_chant', 'Kinh Tối', 'Cả đội: tụng kinh, vòng chữ tối loang ra. Nhảy qua, trúng thì đánh yếu đi.', 'all', [780], 0.75, 'roar', { applies: WEAK }],
    ],
    special: ['Dao Bóng Tối', 'tan thành bóng, đâm từ dưới lên', [1000], 'dash'],
    aoe: ['Đoàn Rước Đêm', 'gọi cả đoàn rước bóng tối đi qua', [1100], 'summon'],
  },
  cow: {
    moves: [
      ['horn_gore', 'Hất Sừng', 'Cúi đầu hất sừng hai lượt. Đỡ từng lượt.', 'single', [480, 760], 1.15, 'lunge'],
      ['bull_rush', 'Húc Thẳng', 'Thở phì phì rồi húc thẳng. Lướt sang ngang.', 'single', [820], 1.45, 'charge'],
      ['bellow', 'Rống', 'Cả đội: rống lên rung đất. Nhảy qua sóng để khỏi bị chậm.', 'all', [740], 0.5, 'roar', { applies: SLOW }],
    ],
    special: ['Đàn Bò Lửa', 'gọi đàn bò lửa húc qua', [1080], 'charge'],
    aoe: ['Gầm Dung Nham', 'rống làm dung nham bắn tung', [1180], 'roar'],
  },
  // ---------------------------------------------------------------- Vùng VI
  dusk_bat: {
    moves: [
      ['swoop_bite', 'Sà Xuống Cắn', 'Sà xuống cắn hai lần. Đỡ từng lần.', 'single', [480, 760], 1.15, 'lunge'],
      ['bat_call', 'Gọi Đàn Dơi', 'Đàn dơi bay qua, ba đợt. Bị trúng thì một con ở lại đánh tiếp. Đỡ từng đợt.', 'single', [460, 680, 900], 1.2, 'summon'],
      ['drop_fake', 'Giả Rơi', 'Giả rơi xuống rồi vút lên, cú cắn thật rất trễ. Chờ rồi mới đỡ.', 'single', [460, 1120], 1.35, 'feint', FEINT],
    ],
    special: ['Treo Ngược Thét', 'treo ngược rồi thét xé tai', [1000], 'roar'],
    aoe: ['Lốc Dơi', 'cả đàn dơi xoáy thành lốc', [1180], 'summon'],
  },
  hollow_wraith: {
    moves: [
      ['scythe_reap', 'Lưỡi Hái', 'Trôi ngang vung lưỡi hái hai lượt. Đỡ hoặc nhảy qua.', 'single', [520, 820], 1.2, 'lunge'],
      ['soul_pull', 'Hút Hồn', 'Hút hồn kéo bạn lại gần. Lùi hoặc lướt né, trúng thì đánh yếu đi.', 'single', [880], 1.2, 'grab', { applies: WEAK }],
      ['seep_rise', 'Thấm Đất Trồi Lên', 'Thấm xuống đất, bóng đen bò theo bạn. Chạy khỏi bóng trước khi nó trồi lên.', 'single', [920], 1.3, 'burrow'],
    ],
    special: ['Hồn Lìa Xác', 'chui xuống đất, trồi lên giữa người', [1000], 'burrow'],
    aoe: ['Vòng Đầu Lâu', 'vòng đầu lâu quay quanh sân', [1180], 'spin'],
  },
  prism_moth: {
    moves: [
      ['prism_ray', 'Tia Lăng Kính', 'Khép mở cánh rồi bắn một tia sáng. Đỡ hoặc bước tránh.', 'single', [700], 1.1, 'projectile'],
      ['dazzle_drop', 'Lóa Mắt Rơi', 'Lóe sáng nhử, rồi khép cánh rơi xuống rất trễ. Chờ rồi mới đỡ.', 'single', [460, 1100], 1.3, 'feint', FEINT],
      ['sleep_dust', 'Phấn Mê', 'Cả đội: rắc phấn mê theo ô. Đứng ô tối, trúng thì chậm lại.', 'all', [720], 0.5, 'spit', { applies: SLOW }],
    ],
    special: ['Cực Quang Rơi', 'rũ cánh thành dải cực quang', [1000], 'projectile'],
    aoe: ['Rũ Phấn', 'rũ phấn sáng khắp sân', [1100], 'spin'],
  },
  horse: {
    moves: [
      ['night_gallop', 'Phi Đêm', 'Phi thẳng qua một đường. Lướt sang ngang.', 'single', [760], 1.3, 'charge'],
      ['rear_stomp', 'Chồm Đạp', 'Chồm hai vó lên rồi đạp xuống. Bước ra khỏi vòng.', 'single', [820], 1.4, 'leap'],
      ['side_feint', 'Lách Nhử', 'Lách ngang nhử một cú, cú đá thật rất trễ. Chờ rồi mới đỡ.', 'single', [440, 1100], 1.3, 'feint', FEINT],
    ],
    special: ['Phi Xuyên Đêm', 'phi xuyên qua như bóng đêm', [1000], 'charge'],
    aoe: ['Bão Vó', 'vó dồn như bão', [1180], 'slam'],
  },
  // ---------------------------------------------------------------- Vùng VII
  star_sentinel: {
    moves: [
      ['rook_lance', 'Thương Thẳng', 'Đi đường thẳng, đâm thương một mạch. Lướt sang ngang.', 'single', [740], 1.2, 'charge'],
      ['halo_ring', 'Vòng Hào Quang', 'Cả đội: vòng sáng nở ra từ chỗ bạn đứng, hai lượt. Bước ra khỏi vòng.', 'all', [560, 880], 0.75, 'spin'],
      ['meteor_lance', 'Thương Sao Rơi', 'Vọt lên trời, cắm thương xuống. Bước ra khỏi vòng.', 'single', [860], 1.45, 'leap'],
    ],
    special: ['Phán Quyết Sao', 'giáng một cột sao xuống', [1000], 'slam'],
    aoe: ['Thập Tự Sao', 'vẽ thập tự sao trên sân', [1100], 'slam'],
  },

  // ================================================================ Đợt 014: 14 loài mới, nhịp đầu từ 440 ms
  // Sức đánh mỗi đòn không quá con mạnh nhất cùng vùng, tổng sức không quá loài cũ mạnh nhất cùng vùng.
  // ---------------------------------------------------------------- Vùng I
  thorn_beetle: {
    moves: [
      ['curl_roll', 'Lăn Gai', 'Cuộn tròn thành quả gai rồi lăn thẳng tới. Lướt sang ngang.', 'single', [780], 1.25, 'charge'],
      ['horn_pry', 'Bẩy Sừng', 'Cắm sừng xuống đất bẩy hai lượt. Đỡ từng lượt.', 'single', [500, 820], 1.1, 'lunge'],
      ['shell_drop', 'Sập Mai Gai', 'Cả đội: bật lên rồi sập mai, gai văng thành vòng. Nhảy qua vòng gai.', 'all', [820], 0.6, 'slam'],
    ],
    special: ['Bánh Xe Gai', 'cuộn thành bánh xe gai lăn qua', [1040], 'charge'],
    aoe: ['Mưa Gai Giáp', 'rung mai, gai bắn khắp sân', [1140], 'spin'],
  },
  pollen_sprite: {
    moves: [
      ['drowse_puff', 'Phấn Ngủ', 'Thổi một bụm phấn ngủ vào bạn. Bước tránh, trúng thì chậm lại.', 'single', [700], 0.9, 'projectile', { applies: SLOW }],
      ['petal_darts', 'Phi Cánh Hoa', 'Phóng ba cánh hoa nhọn, nhịp đều. Đỡ từng cánh.', 'single', [500, 740, 980], 1.1, 'barrage'],
      ['pollen_drift', 'Làn Phấn Trôi', 'Cả đội: phấn trôi thành làn thấp. Nhảy qua làn phấn, trúng thì chậm lại.', 'all', [780], 0.45, 'spin', { applies: SLOW }],
    ],
    special: ['Giấc Mộng Hoa', 'rắc phấn mê lên đầu một người', [1000], 'projectile'],
    aoe: ['Bão Phấn Hoa', 'phấn hoa cuộn khắp sân', [1100], 'spin'],
  },
  // ---------------------------------------------------------------- Vùng II
  frost_lynx: {
    moves: [
      ['snow_ambush', 'Vồ Tuyết', 'Nấp vào tuyết, ụ tuyết bò theo bạn rồi vồ lên. Chạy khỏi ụ trước khi nó trồi lên.', 'single', [940], 1.35, 'burrow'],
      ['claw_trio', 'Ba Vuốt Băng', 'Hai vuốt nhanh, vuốt thứ ba trễ hơn. Đỡ từng vuốt.', 'single', [460, 680, 1000], 1.25, 'combo'],
      ['crouch_feint', 'Rình Nhử', 'Rạp mình nhử một cú, cú vồ thật tới rất trễ. Chờ rồi mới đỡ.', 'single', [480, 1160], 1.35, 'feint', FEINT],
    ],
    special: ['Nanh Bão Tuyết', 'tan vào bão tuyết, vồ ôm từ sau lưng', [1020], 'grab'],
    aoe: ['Tuyết Vờn Quanh', 'xoáy tuyết che mắt rồi vồ cả đội', [1140], 'spin'],
  },
  glacier_golem: {
    moves: [
      ['glacier_smash', 'Đập Băng Hà', 'Giơ hai tay thật lâu rồi đập xuống. Bước ra khỏi vòng.', 'single', [1020], 1.45, 'slam'],
      ['slow_jabs', 'Đấm Tảng Băng', 'Hai cú đấm chậm, cú sau nặng hơn. Đỡ từng cú.', 'single', [640, 1060], 1.2, 'lunge'],
      ['spike_row', 'Gai Băng Trồi', 'Cả đội: dậm chân, hàng gai băng chạy tới. Nhảy qua hàng gai.', 'all', [900], 0.7, 'slam'],
    ],
    special: ['Sông Băng Đổ', 'cả khối băng đổ ập xuống', [1180], 'slam'],
    aoe: ['Kỷ Băng Hà', 'đóng băng cả sân rồi đập vỡ', [1260], 'slam'],
  },
  // ---------------------------------------------------------------- Vùng III
  dune_scorpion: {
    moves: [
      ['pinch_sting', 'Chích Đuôi', 'Kẹp càng giữ chân rồi chích đuôi trễ. Lùi hoặc đỡ từng nhịp, trúng thì ngấm độc.', 'single', [480, 980], 1.0, 'grab', { applies: VENOM }],
      ['claw_scissor', 'Càng Cắt Chéo', 'Hai càng cắt chéo nhau. Đỡ từng càng.', 'single', [460, 700], 1.1, 'lunge'],
      ['tail_bluff', 'Giương Nọc Nhử', 'Giương đuôi nhử, nhát chích thật tới rất trễ. Chờ rồi mới đỡ.', 'single', [500, 1120], 1.3, 'feint', FEINT],
    ],
    special: ['Nọc Mặt Trời', 'kẹp chặt rồi cắm đuôi nọc', [1020], 'grab'],
    aoe: ['Mưa Đuôi Cát', 'đuôi chích loạn khắp sân', [1120], 'barrage'],
  },
  sand_djinn: {
    moves: [
      ['dust_devil', 'Lốc Cát', 'Thổi lốc cát bò theo bạn. Chạy khỏi lốc trước khi nó khoá chỗ.', 'single', [860], 1.15, 'projectile'],
      ['mirage_twin', 'Ảo Ảnh Kép', 'Ảo ảnh đánh trước, thân thật đánh rất trễ. Chờ rồi mới đỡ.', 'single', [460, 1100], 1.25, 'feint', FEINT],
      ['sand_halo', 'Vành Cát Xoáy', 'Cả đội: cát xoáy thành vành quanh bạn. Bước vào giữa hoặc ra ngoài vành.', 'all', [760], 0.6, 'spin'],
    ],
    special: ['Ngọn Đèn Ước', 'chui vào đèn rồi phun cột cát', [1040], 'spit'],
    aoe: ['Bão Sa Mạc', 'gọi cả cơn bão cát', [1160], 'spin'],
  },
  // ---------------------------------------------------------------- Vùng IV
  abyss_eel: {
    moves: [
      ['volt_line', 'Phóng Điện', 'Uốn mình tích điện rồi phóng thẳng một đường. Lướt sang ngang.', 'single', [800], 1.3, 'projectile'],
      ['coil_bite', 'Cuộn Cắn', 'Cuộn vòng rồi cắn hai lần. Đỡ từng lần.', 'single', [500, 800], 1.15, 'lunge'],
      ['eel_wrap', 'Quấn Giật', 'Lao tới quấn chặt rồi giật điện. Lùi hoặc lướt né, trúng thì chậm lại.', 'single', [900], 1.2, 'grab', { applies: SLOW }],
    ],
    special: ['Lưới Sét Đáy Biển', 'quẫy đuôi giăng lưới sét', [1060], 'projectile'],
    aoe: ['Dòng Điện Ngầm', 'điện chạy khắp mặt nước', [1140], 'spin'],
  },
  puffer_mine: {
    moves: [
      ['spine_burst', 'Nổ Gai', 'Phồng to dần rồi nổ, gai bay về phía bạn. Đỡ hoặc bước tránh.', 'single', [960], 1.2, 'projectile'],
      ['puff_bump', 'Phồng Bụng Húc', 'Phồng bụng nảy thẳng tới. Lướt sang ngang.', 'single', [760], 1.1, 'charge'],
      ['spine_rain', 'Mưa Gai Biển', 'Cả đội: gai bắn lên trời rồi rơi theo ô. Đứng ô tối.', 'all', [820], 0.5, 'barrage'],
    ],
    special: ['Thuỷ Lôi Gai', 'phồng to như thuỷ lôi rồi nổ', [1080], 'slam'],
    aoe: ['Bãi Mìn Gai', 'thả mìn gai khắp sân', [1180], 'barrage'],
  },
  // ---------------------------------------------------------------- Vùng V
  magma_slug: {
    moves: [
      ['lava_trail', 'Vệt Dung Nham', 'Bò tới để lại vệt lửa. Lướt sang ngang, trúng thì bỏng hai lượt.', 'single', [760], 1.05, 'charge', { applies: BURN }],
      ['ooze_flop', 'Đổ Ụp Nhầy Nóng', 'Vươn cao rồi đổ ụp xuống. Bước ra khỏi vòng.', 'single', [880], 1.4, 'leap'],
      ['slag_spit', 'Nhổ Xỉ Lửa', 'Phồng má nhổ cục xỉ lửa. Bước tránh, trúng thì bỏng hai lượt.', 'single', [680], 0.95, 'spit', { applies: BURN }],
    ],
    special: ['Núi Lửa Bò', 'phình thành núi lửa nhỏ rồi phun', [1060], 'spit'],
    aoe: ['Biển Dung Nham', 'dung nham tràn khắp sân', [1180], 'slam'],
  },
  ash_harpy: {
    moves: [
      ['ash_dive', 'Bổ Nhào Tro', 'Vút lên cao rồi bổ nhào xuống. Bước ra khỏi vòng.', 'single', [900], 1.35, 'leap'],
      ['talon_pass', 'Lượn Cào', 'Lượn qua cào hai lượt. Lướt sang ngang mỗi lượt.', 'single', [500, 840], 1.15, 'dash'],
      ['ash_fan', 'Quạt Tro', 'Cả đội: quạt cánh, tro nóng bay thành làn thấp. Nhảy qua, trúng thì đánh yếu đi.', 'all', [760], 0.55, 'spin', { applies: WEAK }],
    ],
    special: ['Sao Chổi Tro', 'cuộn lửa thành sao chổi lao xuống', [1040], 'leap'],
    aoe: ['Bão Tro Tàn', 'đập cánh thành bão tro', [1140], 'spin'],
  },
  // ---------------------------------------------------------------- Vùng VI
  shade_stalker: {
    moves: [
      ['shadow_stab', 'Đâm Bóng', 'Tan vào bóng, hiện ra sau lưng đâm rất trễ. Chờ rồi mới đỡ.', 'single', [480, 1140], 1.3, 'feint', FEINT],
      ['twin_daggers', 'Song Đoản', 'Hai dao đâm nhanh rồi một nhát trễ. Đỡ từng nhát.', 'single', [460, 680, 1020], 1.25, 'combo'],
      ['shade_glide', 'Lướt Bóng Xuyên', 'Hoá bóng lướt xuyên qua một đường. Lướt sang ngang.', 'single', [800], 1.3, 'dash'],
    ],
    special: ['Ám Sát Trong Bóng', 'biến mất rồi đâm từ trong bóng', [1000], 'dash'],
    aoe: ['Bóng Dao Tứ Phía', 'bóng phân thân phóng dao vào cả đội', [1120], 'barrage'],
  },
  bone_hound: {
    moves: [
      ['bone_bite', 'Cắn Xương', 'Cắn hai cái, cái sau giật mạnh. Đỡ từng cái.', 'single', [480, 740], 1.15, 'lunge'],
      ['pack_howl', 'Tru Gọi Bầy', 'Ba bóng chó lao vào. Bị trúng thì một con ở lại đánh tiếp. Đỡ từng con.', 'single', [480, 700, 940], 1.15, 'summon'],
      ['grave_howl', 'Tru Rợn Xương', 'Cả đội: tru rợn người, sóng âm loang ra. Nhảy qua, trúng thì đánh yếu đi.', 'all', [780], 0.45, 'roar', { applies: WEAK }],
    ],
    special: ['Hàm Xương Khép', 'nhảy lên khép hàm xương', [1000], 'grab'],
    aoe: ['Bầy Chó Âm Phủ', 'cả bầy chó xương lao qua', [1140], 'charge'],
  },
  // ---------------------------------------------------------------- Vùng VII
  aurora_ray: {
    moves: [
      ['aurora_wave', 'Sóng Cực Quang', 'Cả đội: vỗ cánh tung sóng sáng sát đất. Nhảy qua sóng.', 'all', [780], 0.6, 'spin'],
      ['glide_cut', 'Lượn Cắt Sáng', 'Lượn sát qua, cánh cắt hai lượt. Lướt sang ngang mỗi lượt.', 'single', [520, 860], 1.15, 'dash'],
      ['polar_beam', 'Tia Ánh Cực', 'Đuôi bắn một tia sáng dài. Bước tránh hoặc đỡ.', 'single', [740], 1.2, 'projectile'],
    ],
    special: ['Màn Cực Quang', 'rũ cánh thành màn cực quang', [1040], 'projectile'],
    aoe: ['Cánh Trời Phương Bắc', 'lượn vòng phủ sáng cả sân', [1160], 'spin'],
  },
  crystal_mantis: {
    moves: [
      ['twin_scythe', 'Chém Pha Lê', 'Hai lưỡi hái chém chéo, trái rồi phải. Đỡ từng nhát.', 'single', [460, 680], 1.2, 'combo'],
      ['shard_volley', 'Mảnh Lưỡi Hái', 'Vung lưỡi bắn ra ba mảnh pha lê. Đỡ từng mảnh.', 'single', [500, 720, 940], 1.2, 'barrage'],
      ['mantis_drop', 'Bọ Ngựa Vồ', 'Rình rồi bật nhảy, hai lưỡi bổ xuống. Bước ra khỏi vòng.', 'single', [880], 1.45, 'leap'],
    ],
    special: ['Kéo Pha Lê', 'hai lưỡi khép lại như cây kéo', [1000], 'grab'],
    aoe: ['Vũ Điệu Lưỡi Hái', 'xoay tít hai lưỡi quét khắp sân', [1140], 'spin'],
  },
};

// ---------------------------------------------------------------- biến thể (đợt 014)

/** Đòn giữ của loài gốc: chỉ đổi tên, có thể đổi lời báo và hiệu ứng nguyên tố (`applies`, `powerMult` chỉ được giảm). */
type SameRow = readonly [nameVi: string, telegraphVi?: string, more?: Partial<EnemyMovePattern>];
interface VariantSpec {
  base: string;
  /** đúng thứ tự đòn của loài gốc: `SameRow` giữ đòn gốc, `KitRow` thay bằng đòn mới hợp tính chất */
  moves: readonly [SameRow | KitRow, SameRow | KitRow, SameRow | KitRow];
  /** tên mới, hoặc cả Tuyệt Kỹ mới */
  special: string | KitSpecial;
  aoe: string | KitSpecial;
}

const isKitRow = (r: SameRow | KitRow): r is KitRow => r.length >= 7;

/**
 * 14 biến thể: cùng thân hình và nhịp với loài gốc, đổi tên chiêu và nguyên tố, mỗi con thay ít nhất một đòn:
 * Nhanh Nhẹn ra chuỗi đòn nhanh nhiều nhịp, Đầu Đàn hô xung phong, Phân Thân tách mình đánh từ nhiều phía,
 * Bọc Giáp gồng giáp rồi húc, Dễ Nổ có đòn tự bùng báo trước dài, Hút Máu cắt rỉ máu, Gai Phản dựng gai lăn tới,
 * Cuồng Nộ đấm dồn, Tự Hồi hút nắng / hút nước. Tổng sức đánh không quá loài gốc, không quá loài mạnh nhất vùng mới.
 * Đòn gọi bầy cả đội (`summon`) của loài gốc đổi thành đòn thường, để con gọi ra không mang theo tính chất.
 */
const VARIANT_KITS: Readonly<Record<string, VariantSpec>> = {
  golden_hare: {
    base: 'rabbit',
    moves: [
      ['Đá Hậu Vàng'],
      ['Đào Hang Vàng', 'Chui xuống hang, ụ đất vàng bò theo bạn. Chạy khỏi ụ trước khi nó trồi lên.'],
      ['gold_flurry', 'Đá Gió Vàng', 'Đá gió bốn cú chớp nhoáng, nhịp đều. Đỡ từng cú.', 'single', [440, 640, 840, 1040], 0.9, 'combo'],
    ],
    special: 'Thỏ Mặt Trời Giáng',
    aoe: 'Hang Vàng Sập',
  },
  briar_chieftain: {
    base: 'briar_goblin',
    moves: [
      ['Giáo Gai', 'Đâm giáo gai ba nhát đều. Đỡ từng nhát.'],
      ['Giáo Bổ Trời', 'Nhảy lên bổ giáo xuống một nhát trễ. Bước ra khỏi vòng.'],
      ['war_cry', 'Hô Xung Phong', 'Cả đội: giơ giáo hô xung phong. Nhảy qua sóng hô, trúng thì đánh yếu đi.', 'all', [780], 0.45, 'roar', { applies: WEAK }],
    ],
    special: 'Tù Trưởng Phục Kích',
    aoe: 'Lốc Giáo Gai',
  },
  frost_slime: {
    base: 'verdant_slime',
    moves: [
      ['Nảy Đổ Băng'],
      ['Phun Băng', 'Phồng má phun băng. Bước tránh, trúng thì tê cóng.', { applies: CHILL }],
      ['split_pincer', 'Tách Đôi Kẹp', 'Tách làm hai nửa, lao vào từ hai bên. Đỡ từng nửa.', 'single', [520, 780], 1.1, 'combo'],
    ],
    special: 'Mạch Băng Phun',
    aoe: ['Tách Ba Đóng Băng', 'tách làm ba rồi cùng đóng băng nổ', [1120], 'slam'],
  },
  snow_boar: {
    base: 'wild_boar',
    moves: [
      ['Hất Nanh Băng'],
      ['Húc Băng', 'Cào tuyết rồi húc thẳng một đường. Lướt sang ngang.'],
      ['frost_brace', 'Gồng Giáp Ủi', 'Gồng giáp băng, ủi hai cú chậm mà nặng. Đỡ từng cú.', 'single', [620, 1020], 1.25, 'lunge'],
    ],
    special: 'Nanh Tuyết Lở',
    aoe: ['Dậm Vỡ Giáp Băng', 'dậm vỡ giáp băng, mảnh băng văng khắp sân', [1180], 'slam'],
  },
  sun_moth: {
    base: 'prism_moth',
    moves: [
      ['Tia Nắng Gắt', 'Khép mở cánh rồi bắn một tia nắng. Đỡ hoặc bước tránh.'],
      ['Chói Nắng Rơi', 'Lóe nắng nhử, rồi khép cánh rơi xuống rất trễ. Chờ rồi mới đỡ.'],
      ['sun_ring', 'Bụi Nắng', 'Cả đội: bụi nắng xoay thành vành. Bước vào giữa hoặc ra ngoài, trúng thì bỏng.', 'all', [780], 0.5, 'spin', { applies: BURN }],
    ],
    special: 'Mặt Trời Trong Cánh',
    aoe: 'Rũ Nắng Vàng',
  },
  sand_bandit: {
    base: 'highway_bandit',
    moves: [
      ['Chém Cát', 'Trượt trên cát chém chéo hai nhát. Đỡ từng nhát.'],
      ['Xoay Khăn Cát', 'Xoay khăn che mắt, nhát thật tới rất trễ. Chờ rồi mới đỡ.'],
      ['leech_cuts', 'Cắt Hút Máu', 'Ba nhát cắt mỏng, trúng thì rỉ máu. Đỡ từng nhát.', 'single', [460, 680, 900], 0.95, 'combo', { applies: BLEED }],
    ],
    special: 'Đâm Trong Bão Cát',
    aoe: 'Quạt Dao Cát',
  },
  tide_slime: {
    base: 'verdant_slime',
    moves: [
      ['Nảy Đổ Sóng'],
      ['Phun Bọt Biển', 'Phồng má phun bọt biển. Bước tránh, trúng thì chậm lại.', { applies: SLOW }],
      ['tide_slap', 'Sóng Vỗ Nhớt', 'Cả đội: hút nước rồi vỗ ụp ra thành sóng. Nhảy qua sóng.', 'all', [800], 0.4, 'slam'],
    ],
    special: 'Suối Nước Mặn',
    aoe: ['Bùng Bọt Ba Ngả', 'tách làm ba bọt nước rồi cùng vỡ', [1120], 'slam'],
  },
  deep_wisp: {
    base: 'frost_wisp',
    moves: [
      ['Tia Biển Sâu', 'Ba tia nước sâu bay thẳng, nhịp đều. Đỡ từng tia.'],
      ['Hơi Lạnh Đáy Biển', 'Cả đội: phả hơi lạnh sát đất. Nhảy qua, trúng thì chậm lại.', { applies: SLOW, powerMult: 0.65 }],
      ['deep_flare', 'Bùng Sáng Đáy Sâu', 'Cả đội: phình sáng thật lâu rồi nổ bùng. Lùi ra xa hoặc đỡ đúng lúc.', 'all', [1100], 0.45, 'slam'],
    ],
    special: 'Chong Chóng Biển',
    aoe: 'Bão Bọt Sâu',
  },
  ember_bat: {
    base: 'dusk_bat',
    moves: [
      ['Cắn Than', 'Sà xuống cắn than hai lần. Đỡ từng lần.'],
      ['Gọi Dơi Than', 'Dơi than bay qua, ba đợt. Bị trúng thì một con ở lại đánh tiếp. Đỡ từng đợt.'],
      ['ember_pop', 'Tự Bùng Than', 'Cả đội: thân rực đỏ thật lâu rồi bùng nổ. Lùi ra xa hoặc đỡ đúng lúc.', 'all', [1060], 0.45, 'slam'],
    ],
    special: 'Rít Than Hồng',
    aoe: ['Lốc Dơi Lửa', 'cả đàn dơi than xoáy thành lốc lửa', [1180], 'spin'],
  },
  ash_spider: {
    base: 'venom_spider',
    moves: [
      ['Nanh Tro', 'Rướn hai chân trước, cắn hai cái. Đỡ từng cái, trúng thì bỏng.', { applies: BURN }],
      ['Phun Tro Nóng', 'Phun một tia tro nóng. Bước tránh, trúng thì đánh yếu đi.', { applies: WEAK }],
      ['spine_roll', 'Dựng Gai Lửa', 'Dựng gai lửa, cuộn tròn lăn tới. Lướt sang ngang.', 'single', [820], 1.3, 'charge'],
    ],
    special: 'Kén Lửa',
    aoe: 'Lưới Tro Rơi',
  },
  void_slime: {
    base: 'verdant_slime',
    moves: [
      ['Nảy Đổ Hư Không'],
      ['Phun Hư Không', 'Phồng má phun bụi sao đen. Bước tránh, trúng thì đánh yếu đi.', { applies: WEAK }],
      ['star_split', 'Tách Ba Ngôi Sao', 'Tách ba mảnh sao, lao vào ba nhịp đều. Đỡ từng mảnh.', 'single', [480, 700, 920], 0.8, 'barrage'],
    ],
    special: 'Suối Sao Đen',
    aoe: ['Tách Ba Hư Không', 'tách làm ba ngôi sao đen rồi cùng nổ', [1120], 'slam'],
  },
  phantom_fox: {
    base: 'red_fox',
    moves: [
      ['Cắn Hồn', 'Hai cú đớp như khói. Đỡ từng cú.'],
      ['Phì Lửa Ma', 'Há miệng phì lửa ma. Bước tránh, trúng thì đánh yếu đi.', { applies: WEAK }],
      ['smoke_dashes', 'Bốn Bóng Cáo', 'Lướt qua bốn lần như khói. Lướt sang ngang mỗi lần.', 'single', [460, 680, 900, 1120], 0.8, 'dash'],
    ],
    special: 'Hồ Ly Xuyên Hồn',
    aoe: 'Đuôi Khói Xoáy',
  },
  crystal_spider: {
    base: 'venom_spider',
    moves: [
      ['Nanh Băng Tinh', 'Rướn hai chân trước, cắn hai cái. Đỡ từng cái, trúng thì tê cóng.', { applies: CHILL }],
      ['crystal_roll', 'Khối Pha Lê Lăn', 'Co chân thành khối pha lê lăn tới. Lướt sang ngang.', 'single', [780], 0.9, 'charge'],
      ['Đu Tơ Băng Bổ', 'Đu tơ băng lên cao rồi bổ xuống. Bước ra khỏi vòng.'],
    ],
    special: 'Kén Pha Lê',
    aoe: 'Lưới Băng Tinh',
  },
  storm_yeti: {
    base: 'yeti_brute',
    moves: [
      ['Đập Cực Quang', 'Vung tay đập ngang hai lượt. Đỡ hoặc nhảy qua.'],
      ['Gầm Cực Quang', 'Cả đội: đấm ngực gầm vang. Nhảy qua vòng sóng để khỏi bị chậm.', { powerMult: 0.7 }],
      ['frenzy_fists', 'Đấm Cuồng Nộ', 'Bốn cú đấm dồn, cú cuối trễ và nặng. Đỡ từng cú.', 'single', [480, 700, 920, 1240], 1.3, 'combo'],
    ],
    special: 'Ôm Sấm Cực Quang',
    aoe: 'Động Đất Sao',
  },
};

/** Biến thể → loài gốc (khớp `baseId` trong bestiary.ts). */
export const MONSTER_VARIANT_BASE: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(VARIANT_KITS).map(([id, v]) => [id, v.base]));

function variantKit(id: string, v: VariantSpec): MonsterKit {
  const base = SPECIES_KITS[v.base];
  if (!base) throw new Error(`biến thể ${id}: không có loài gốc ${v.base}`);
  const moves = v.moves.map((row, i): KitRow => {
    if (isKitRow(row)) return row;
    const [tail, , tell, scope, beats, power, anim, more] = base.moves[i];
    const [nameVi, telegraphVi, extra] = row;
    return [tail, nameVi, telegraphVi ?? tell, scope, beats, power, anim, { ...more, ...extra }];
  }) as unknown as MonsterKit['moves'];
  const special = (s: string | KitSpecial, own: KitSpecial): KitSpecial => (typeof s === 'string' ? [s, own[1], own[2], own[3]] : s);
  return { moves, special: special(v.special, base.special), aoe: special(v.aoe, base.aoe) };
}

/** Bộ đòn của 57 loại: 43 loài và 14 biến thể. */
export const MONSTER_KITS: Readonly<Record<string, MonsterKit>> = {
  ...SPECIES_KITS,
  ...Object.fromEntries(Object.entries(VARIANT_KITS).map(([id, v]) => [id, variantKit(id, v)])),
};

function kitMove(key: string, [tail, nameVi, telegraphVi, targetScope, hitBeatsMs, powerMult, anim, more]: KitRow, i: number): EnemyMovePattern {
  return {
    moveId: `${key}_${tail}`, nameVi, telegraphVi, targetScope, hitBeatsMs, powerMult, beamStyle: BEAM_OF_ANIM[anim],
    ...(targetScope === 'single' ? { aim: 'random' as const } : {}), anim: anim, weight: MONSTER_MOVE_WEIGHTS[i], ...more,
  };
}

/** Ba đòn riêng của một loài, theo thứ tự đặc trưng / thứ hai / hiểm. */
export const MONSTER_KIT_MOVES: Readonly<Record<string, readonly EnemyMovePattern[]>> = Object.fromEntries(
  Object.entries(MONSTER_KITS).map(([key, kit]) => [key, kit.moves.map((row, i) => kitMove(key, row, i))]),
);

/** Chiêu riêng thêm của quái `actor`. Gác Cổng: hai chiêu. Quái thường: một chiêu. Thú: không có. */
export function monsterExtraMoves(actor: Pick<CombatantRuntime, 'templateId'>): readonly EnemyMovePattern[] {
  const key = monsterKeyOf(actor.templateId);
  return GATE_EXTRA_MOVES[key] ?? MONSTER_EXTRA_MOVES[key] ?? [];
}

// ---------------------------------------------------------------- chiêu chung của bầy

interface PackRule {
  move: EnemyMovePattern;
  /** số con phải có mặt, kể cả con ra mặt */
  size: number;
  fits(lead: EnemyAiStyle, mates: readonly EnemyAiStyle[]): boolean;
}

const MELEE: ReadonlySet<EnemyAiStyle> = new Set<EnemyAiStyle>(['beast', 'skirmisher', 'swarm', 'brute']);
const RANGED: ReadonlySet<EnemyAiStyle> = new Set<EnemyAiStyle>(['caster', 'swarm']);

function pack(id: string, nameVi: string, telegraphVi: string, scope: 'single' | 'all', beats: readonly number[], power: number, anim: EnemyAttackAnim): EnemyMovePattern {
  return { moveId: `pack_${id}`, nameVi, telegraphVi, targetScope: scope, hitBeatsMs: beats, powerMult: power, beamStyle: BEAM_OF_ANIM[anim], aim: 'lowest_hp', anim: anim, cooldown: 4 };
}

/** Thứ tự là độ ưu tiên: bầy đông và hợp nhau hơn thì ra chiêu hiểm hơn. */
export const PACK_RULES: readonly PackRule[] = [
  { size: 3, move: pack('swarm', 'Cả Bầy Ùa', 'Cả bầy ùa tới: bốn nhịp dồn vào một người.', 'single', [420, 640, 860, 1080], 1.5, 'combo'),
    fits: (lead, mates) => (lead === 'swarm' || lead === 'beast') && mates.filter((m) => m === 'swarm' || m === 'beast').length >= 2 },
  { size: 3, move: pack('ring', 'Vây Ba', 'Ba con vây lại, cả đội: hai nhịp từ ngoài vào.', 'all', [560, 900], 1.0, 'spin'),
    fits: (lead) => MELEE.has(lead) },
  { size: 2, move: pack('cover_shot', 'Nấp Khiên Bắn', 'Một con giơ khiên, một con nấp sau bắn hai phát.', 'single', [720, 1080], 1.4, 'projectile'),
    fits: (lead, mates) => RANGED.has(lead) && mates.includes('guardian') },
  { size: 2, move: pack('volley', 'Bắn Chéo', 'Hai con bắn chéo nhau: ba nhịp.', 'single', [480, 720, 960], 1.4, 'barrage'),
    fits: (lead, mates) => RANGED.has(lead) && mates.some((m) => RANGED.has(m)) },
  { size: 2, move: pack('crush', 'Húc Đôi', 'Hai con cùng húc một nhát rất nặng.', 'single', [880], 1.6, 'leap'),
    fits: (lead, mates) => (lead === 'brute' || lead === 'guardian') && mates.some((m) => MELEE.has(m) || m === 'guardian') },
  { size: 2, move: pack('pincer', 'Gọng Kìm', 'Hai con kẹp hai bên: hai nhịp sát nhau.', 'single', [560, 780], 1.35, 'dash'),
    fits: (lead, mates) => MELEE.has(lead) && mates.some((m) => MELEE.has(m)) },
];

/** Chiêu chung mà `lead` gọi được lúc này, kèm các con cùng đánh (thứ tự cố định). */
export function packMoveFor(lead: CombatantRuntime, mates: readonly CombatantRuntime[]): EnemyMovePattern | undefined {
  const style = lead.aiStyle ?? 'brute';
  const styles = mates.map((m) => m.aiStyle ?? 'brute');
  const rule = PACK_RULES.find((r) => mates.length >= r.size - 1 && r.fits(style, styles));
  if (!rule) return undefined;
  const uids = mates.slice(0, rule.size - 1).map((m) => m.unitUid);
  return { ...rule.move, mateUids: uids };
}
