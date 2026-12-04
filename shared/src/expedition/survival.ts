/**
 * Sinh tồn "giữ lửa": No, Ấm, Sức; khai thác; nấu ăn; chế tạo; dựng trại; ngày và đêm.
 *
 * Mọi hàm ở đây thuần: không đọc đồng hồ, không tự quay ngẫu nhiên. Server đưa giờ vào và lưu kết quả;
 * client dùng đúng các hàm này để hiện con số. Bốn luật nền:
 *  1. Không bao giờ chặn cứng hay giết người chơi. Thấp thì phạt nhẹ (tối đa −4% một chỉ số), cao thì thưởng nhẹ.
 *     Trước khi xuống mức thấp có cảnh báo sớm (`survivalWarnings`).
 *  2. Vắng mặt bao lâu cũng chỉ mất tối đa `SURVIVAL_RULES.maxLossPerGap` điểm mỗi thanh.
 *  3. Hồ sơ chưa có `survival` là trung tính: không thưởng, không phạt.
 *  4. Lửa trại luôn cứu được: nghỉ một lần là ấm lại và có bát cháo chung.
 */

import { EXPEDITION_REALMS_BY_ID } from './realms';
import type { BattleSupply, CombatantRuntime, ExpeditionProfile, RealmMapId, RealmMapSpec, ResourceNodeSpec, SurvivalState } from './types';

// ---------------------------------------------------------------- ngày và đêm

/** Độ dài một ngày trong game, tính bằng ms thật. */
export const WORLD_DAY_MS = 24 * 60_000;

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface WorldClock {
  day: number;
  /** 0..1, 0 = nửa đêm */
  t: number;
  hour: number;
  phase: DayPhase;
}

export const DAY_PHASE_VI: Readonly<Record<DayPhase, string>> = { dawn: 'Bình minh', day: 'Ban ngày', dusk: 'Hoàng hôn', night: 'Ban đêm' };

const NIGHT_END = 5 / 24;
const NIGHT_START = 20 / 24;

export function worldClock(nowMs: number): WorldClock {
  const t = (nowMs % WORLD_DAY_MS) / WORLD_DAY_MS;
  const hour = t * 24;
  const phase: DayPhase = hour < 5 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : hour < 20 ? 'dusk' : 'night';
  return { day: Math.floor(nowMs / WORLD_DAY_MS), t, hour, phase };
}

/** Tổng thời gian ban đêm tính từ mốc 0 tới `ms`. */
function nightMsUntil(ms: number): number {
  const days = Math.floor(ms / WORLD_DAY_MS);
  const t = ms / WORLD_DAY_MS - days;
  const inDay = Math.min(t, NIGHT_END) + Math.max(0, t - NIGHT_START);
  return (days * (NIGHT_END + 1 - NIGHT_START) + inDay) * WORLD_DAY_MS;
}

// ---------------------------------------------------------------- con số luật

export const SURVIVAL_RULES = {
  /** mất tối đa bấy nhiêu điểm mỗi thanh giữa hai lần máy chủ tính lại, dù vắng mặt bao lâu */
  maxLossPerGap: 20,
  /** từ mức này trở lên thì có thưởng */
  goodAt: 70,
  /** dưới mức này thì bị phạt nhẹ */
  lowAt: 25,
  /** dưới mức này thì phạt gấp đôi (vẫn nhẹ) */
  emptyAt: 8,
  /** dưới mức này thì HUD báo trước: "Sắp đói", "Sắp lạnh" (chưa phạt gì) */
  warnAt: 40,
  /** còn bấy nhiêu phút nữa là xuống mức thấp thì cũng báo trước */
  warnMinutes: 12,
  /** đợt 013: 0.04 → 0.02 và 0.08 → 0.04, phạt nhẹ đi một nửa */
  lowPenalty: 0.02,
  emptyPenalty: 0.04,
  bonusHp: 0.03,
  bonusAtk: 0.03,
  bonusShield: 0.04,
  /** Sức tự hồi mỗi phút */
  staminaPerMin: 0.8,
  /** số lượng tối đa mỗi nguyên liệu */
  resourceCap: 99,
  /** số phần tối đa mỗi món ăn */
  dishCap: 9,
  /** số lượng tối đa mỗi đồ dùng nhanh */
  goodCap: 20,
  supplyCap: 30,
  /** nấu / chế tối đa bấy nhiêu phần trong một lần bấm */
  maxBatch: 5,
  toolMax: 3,
  campMax: 3,
  /** mỗi trận thắng tốn bấy nhiêu (đợt 013: Sức 4 → 2, No 1 → 0.5) */
  battleStamina: 2,
  battleSatiety: 0.5,
  /** thua trận thì tỉnh dậy bên lửa, không tốn Sức của trận, và ba thanh không dưới các mức này (đợt 013: Ấm 50 → 70, thêm No và Sức) */
  defeatWarmthFloor: 70,
  defeatSatietyFloor: 45,
  defeatStaminaFloor: 40,
  /** nghỉ ở lửa trại: bát cháo chung đưa No lên ít nhất mức này (đợt 013: 40 → 60) */
  restSatietyFloor: 60,
  /** Sức hồi khi nghỉ lúc chưa có Lều (đợt 013: 40 → 60) */
  restStamina: 60,
} as const;

/**
 * Điểm mất mỗi phút thật theo kiểu vùng.
 * Đợt 013: mọi số nhân 0,6 (tụt chậm hơn 40%). Số cũ, theo thứ tự No / Ấm ngày / Ấm đêm:
 * meadow 0.45/0.15/0.4, snow 0.5/0.8/1.2, desert 0.75/0.1/0.9, underwater 0.5/0.6/0.7, volcano 0.75/0/0.2, night 0.5/0.7/1.0, aurora 0.5/0.8/1.1.
 */
const THEME_DRAIN: Readonly<Record<RealmMapSpec['theme'], { satiety: number; warmthDay: number; warmthNight: number; noteVi: string }>> = {
  meadow: { satiety: 0.27, warmthDay: 0.09, warmthNight: 0.24, noteVi: 'Gió hiền. Đêm hơi se.' },
  snow: { satiety: 0.3, warmthDay: 0.48, warmthNight: 0.72, noteVi: 'Rất lạnh, nhất là ban đêm. Mang Túi sưởi, nghỉ ở lửa trại là ấm lại.' },
  desert: { satiety: 0.45, warmthDay: 0.06, warmthNight: 0.54, noteVi: 'Nắng gắt mau đói. Đêm sa mạc lạnh buốt.' },
  underwater: { satiety: 0.3, warmthDay: 0.36, warmthNight: 0.42, noteVi: 'Nước sâu ngấm lạnh cả ngày.' },
  volcano: { satiety: 0.45, warmthDay: 0, warmthNight: 0.12, noteVi: 'Nóng nên khó lạnh, nhưng mau đói.' },
  night: { satiety: 0.3, warmthDay: 0.42, warmthNight: 0.6, noteVi: 'Đêm không dứt. Hơi ấm rút dần.' },
  aurora: { satiety: 0.3, warmthDay: 0.48, warmthNight: 0.66, noteVi: 'Trời thấp, lạnh và mỏng.' },
};

export function realmSurvivalNoteVi(theme: RealmMapSpec['theme']): string {
  return THEME_DRAIN[theme]?.noteVi ?? '';
}

// ---------------------------------------------------------------- nguyên liệu

export type ResourceTier = 'common' | 'rare' | 'relic' | 'ember';

export interface ResourceDef {
  id: string;
  nameVi: string;
  descVi: string;
  tier: ResourceTier;
}

const R = (id: string, tier: ResourceTier, nameVi: string, descVi: string): ResourceDef => ({ id, tier, nameVi, descVi });

export const SURVIVAL_RESOURCES: readonly ResourceDef[] = [
  R('wood', 'common', 'Củi khô', 'Nuôi bếp lửa, dựng trại.'),
  R('stone', 'common', 'Đá', 'Kê bếp, dựng nền.'),
  R('ore', 'common', 'Quặng', 'Rèn dụng cụ.'),
  R('herb', 'common', 'Lá thuốc', 'Pha trà, nấu canh, làm thuốc.'),
  R('berry', 'common', 'Quả mọng', 'Vị ngọt dễ ăn.'),
  R('mushroom', 'common', 'Nấm', 'Nấu súp, hầm, nướng.'),
  R('fiber', 'common', 'Sợi cỏ', 'Bện dây, may áo.'),
  R('fish', 'common', 'Cá tươi', 'Món chắc bụng của cả đoàn.'),
  R('crystal', 'common', 'Pha lê', 'Giữ ánh sáng và năng lượng.'),
  R('resin', 'rare', 'Nhựa thông', 'Cháy lâu. Đôi khi có trong cây khô.'),
  R('flint', 'rare', 'Đá lửa', 'Đánh là bén. Lẫn trong đá.'),
  R('silver', 'rare', 'Bạc thô', 'Lẫn trong mạch quặng.'),
  R('moonleaf', 'rare', 'Lá trăng', 'Mọc lẫn giữa bụi thuốc.'),
  R('honey', 'rare', 'Mật ong', 'Tổ ong nhỏ trong bụi quả.'),
  R('glowcap', 'rare', 'Nấm sáng', 'Tự phát sáng giữa cụm nấm.'),
  R('silk', 'rare', 'Tơ mịn', 'Kén tơ bám trên bụi sợi.'),
  R('pearl', 'rare', 'Ngọc trai', 'Đôi khi mắc trong lưới cá.'),
  R('stardust', 'rare', 'Bụi sao', 'Rơi ra khi tách pha lê.'),
  R('windseed', 'relic', 'Hạt gió', 'Di vật của Dawn Meadow. Luôn xoay nhẹ.'),
  R('everice', 'relic', 'Băng ngàn năm', 'Di vật của Everfrost Peaks. Không tan.'),
  R('sunamber', 'relic', 'Hổ phách nắng', 'Di vật của Sunken Dunes. Ấm như giữa trưa.'),
  R('coralheart', 'relic', 'Lõi san hô', 'Di vật của Abyssal Sanctum. Còn đập khẽ.'),
  R('emberstone', 'relic', 'Đá than hồng', 'Di vật của Cinder Caldera. Không bao giờ nguội.'),
  R('nightsilk', 'relic', 'Tơ đêm', 'Di vật của Nocturne Veil. Nhẹ như khói.'),
  R('auroraglass', 'relic', 'Mảnh cực quang', 'Di vật của Aurora Zenith. Đổi màu theo trời.'),
  R('ember', 'ember', 'Tàn lửa', 'Hơi ấm lấy lại được sau mỗi trận thắng.'),
];

export const SURVIVAL_RESOURCES_BY_ID: Readonly<Record<string, ResourceDef>> = Object.fromEntries(SURVIVAL_RESOURCES.map((r) => [r.id, r]));

/** Đặc sản của từng vùng (điểm khai thác loại `relic`). */
export const REALM_RELIC: Readonly<Record<RealmMapId, string>> = {
  '01-dawn-meadow': 'windseed',
  '02-everfrost-peaks': 'everice',
  '03-sunken-dunes': 'sunamber',
  '04-abyssal-sanctum': 'coralheart',
  '05-cinder-caldera': 'emberstone',
  '06-nocturne-veil': 'nightsilk',
  '07-aurora-zenith': 'auroraglass',
};

export type ToolId = 'tool_axe' | 'tool_pick' | 'tool_sickle' | 'tool_rod' | 'tool_coat' | 'tool_lantern';

export interface ResourceKindDef {
  kind: string;
  /** tên điểm khai thác trên bản đồ */
  nodeVi: string;
  /** động từ trong lời nhắc */
  verbVi: string;
  tool?: ToolId;
  rareId?: string;
  stamina: number;
  cooldownMin: number;
  /** giờ vàng: khai thác lúc này dễ gặp đồ hiếm hơn */
  bestPhase: DayPhase;
}

const K = (kind: string, nodeVi: string, verbVi: string, tool: ToolId | undefined, rareId: string | undefined, stamina: number, cooldownMin: number, bestPhase: DayPhase): ResourceKindDef =>
  ({ kind, nodeVi, verbVi, tool, rareId, stamina, cooldownMin, bestPhase });

export const RESOURCE_KINDS: Readonly<Record<string, ResourceKindDef>> = {
  wood: K('wood', 'Cây khô', 'Chặt', 'tool_axe', 'resin', 6, 8, 'day'),
  stone: K('stone', 'Tảng đá', 'Đập', 'tool_pick', 'flint', 6, 8, 'day'),
  ore: K('ore', 'Mạch quặng', 'Đào', 'tool_pick', 'silver', 8, 12, 'dusk'),
  // đợt 013: bốn loại đồ nấu ăn hồi nhanh hơn (lá 6 → 4, quả 5 → 4, nấm 6 → 4, cá 7 → 5 phút) và hái tốn ít Sức hơn
  herb: K('herb', 'Bụi thuốc', 'Hái', 'tool_sickle', 'moonleaf', 3, 4, 'night'),
  berry: K('berry', 'Bụi quả mọng', 'Hái', 'tool_sickle', 'honey', 3, 4, 'day'),
  mushroom: K('mushroom', 'Cụm nấm', 'Hái', 'tool_sickle', 'glowcap', 3, 4, 'night'),
  fiber: K('fiber', 'Bụi sợi', 'Cắt', 'tool_sickle', 'silk', 4, 6, 'dawn'),
  fish: K('fish', 'Chỗ cá tụ', 'Câu', 'tool_rod', 'pearl', 4, 5, 'dawn'),
  crystal: K('crystal', 'Cụm pha lê', 'Tách', 'tool_pick', 'stardust', 8, 18, 'night'),
  relic: K('relic', 'Di vật cổ', 'Nhặt', undefined, undefined, 10, 40, 'dusk'),
};

/** resourceId chính mà một điểm khai thác cho. */
export function nodeResourceId(kind: string, mapId: RealmMapId): string {
  return kind === 'relic' ? REALM_RELIC[mapId] : kind;
}

// ---------------------------------------------------------------- món ăn

export interface MealEffect {
  /** AP cộng đầu trận */
  ap?: number;
  /** giáp đầu trận theo phần HP tối đa */
  shield?: number;
  regen?: { stacks: number; turns: number };
  hp?: number;
  atk?: number;
  def?: number;
  spd?: number;
  critRate?: number;
  eva?: number;
  /** rút ngắn thanh lượt đầu tiên */
  headStart?: number;
  /** cộng vào hiệu ứng trận mà engine đọc (cùng khoá với Bùa Hộ Mệnh) */
  fx?: Readonly<Record<string, number>>;
}

export interface SurvivalCost {
  resources: Readonly<Record<string, number>>;
}

export interface MealDef extends SurvivalCost {
  mealId: string;
  nameVi: string;
  descVi: string;
  /** cấp Bếp cần có (0 = nấu được ngay bên lửa trại) */
  kitchen: 0 | 1 | 2 | 3;
  satiety: number;
  warmth: number;
  stamina: number;
  battles: number;
  effect: MealEffect;
}

const M = (
  mealId: string, kitchen: MealDef['kitchen'], nameVi: string, descVi: string, resources: Record<string, number>,
  gain: readonly [satiety: number, warmth: number, stamina: number], effect: MealEffect, battles = 3,
): MealDef => ({ mealId, kitchen, nameVi, descVi, resources, satiety: gain[0], warmth: gain[1], stamina: gain[2], effect, battles });

export const SURVIVAL_MEALS: readonly MealDef[] = [
  // bên lửa trại. Đợt 013: cháo, súp, trà bớt một phần nguyên liệu chính (3 → 2) và no, ấm hơn một chút
  M('berry_porridge', 0, 'Cháo quả mọng', 'Đầu trận hồi 5% máu mỗi lượt, trong 3 lượt.', { berry: 2, herb: 1 }, [26, 10, 0], { regen: { stacks: 1, turns: 3 } }),
  M('grilled_fish', 0, 'Cá nướng than', 'Tấn công +6%.', { fish: 2, wood: 1 }, [30, 10, 0], { atk: 0.06 }),
  M('mushroom_soup', 0, 'Súp nấm', 'Vào trận có giáp bằng 10% máu.', { mushroom: 2, herb: 1 }, [24, 18, 0], { shield: 0.1 }),
  M('herb_tea', 0, 'Trà lá thuốc', 'Vào trận có thêm 1 AP.', { herb: 2, wood: 1 }, [8, 20, 12], { ap: 1 }),
  // Bếp cấp 1
  M('honey_cake', 1, 'Bánh mật', 'Hồi máu và giáp do mình tạo mạnh thêm 15%.', { berry: 3, honey: 1 }, [28, 8, 6], { fx: { heal_power: 0.15 } }),
  M('fisher_stew', 1, 'Nồi hầm người chài', 'Sát thương Phá Thế +18%.', { fish: 2, mushroom: 2, wood: 1 }, [32, 16, 0], { fx: { break_power: 0.18 } }),
  M('smoked_fish', 1, 'Cá xông khói', 'Phản lại 12% sát thương phải nhận.', { fish: 2, wood: 2, resin: 1 }, [30, 8, 0], { fx: { thorns: 0.12 } }),
  M('bitter_broth', 1, 'Canh lá đắng', 'Phòng thủ +8%. Mỗi nhịp Né trúng hồi 2% máu.', { herb: 3, mushroom: 2 }, [18, 14, 8], { def: 0.08, fx: { dodge_heal: 0.02 } }),
  // Bếp cấp 2
  M('moon_congee', 2, 'Cháo lá trăng', 'Máu tụt dưới 30% thì chặn trọn một đòn, mỗi trận một lần.', { moonleaf: 1, berry: 2, herb: 2 }, [32, 14, 8], { fx: { low_ward: 1 } }),
  M('glow_skewer', 2, 'Xiên nấm sáng', 'Cả đoàn ra tay sớm hơn ở lượt đầu.', { glowcap: 1, mushroom: 3 }, [28, 8, 10], { headStart: 0.3 }),
  M('pearl_chowder', 2, 'Súp ngọc trai', 'Mỗi nhịp Đỡ trúng hồi 1,5% máu.', { fish: 3, pearl: 1, mushroom: 1 }, [36, 16, 0], { fx: { parry_heal: 0.015 } }),
  M('crystal_jelly', 2, 'Thạch pha lê', 'Tỉ lệ chí mạng +6%.', { crystal: 2, berry: 3 }, [22, 0, 12], { critRate: 0.06 }),
  // Bếp cấp 3
  M('star_dumpling', 3, 'Bánh bụi sao', 'Tuyệt kỹ mạnh thêm 15%.', { stardust: 1, mushroom: 2, fiber: 2 }, [36, 10, 10], { fx: { ult_power: 0.15 } }),
  M('meadow_hotpot', 3, 'Lẩu gió thảo nguyên', 'Tốc độ +5%, né tránh +4%.', { windseed: 1, herb: 2, berry: 2 }, [40, 22, 10], { spd: 0.05, eva: 0.04 }),
  M('ember_roast', 3, 'Cá nướng đá hồng', 'Dưới nửa máu thì gây thêm 18% sát thương.', { emberstone: 1, fish: 2, resin: 1 }, [42, 30, 0], { fx: { low_hp_power: 0.18 } }),
  M('homefire_feast', 3, 'Bữa cơm Lửa Quê', 'Ai gục lần đầu sẽ đứng dậy với 20% máu.', { ember: 4, fish: 2, mushroom: 2, honey: 1 }, [60, 40, 20], { fx: { revive_once: 0.2 } }),
];

export const SURVIVAL_MEALS_BY_ID: Readonly<Record<string, MealDef>> = Object.fromEntries(SURVIVAL_MEALS.map((m) => [m.mealId, m]));

// ---------------------------------------------------------------- dụng cụ, đồ dùng nhanh, vật phẩm trận

export interface ToolDef {
  toolId: ToolId;
  nameVi: string;
  descVi: string;
  /** lợi ích ở từng cấp 1..3 */
  levelsVi: readonly [string, string, string];
  costs: readonly [SurvivalCost, SurvivalCost, SurvivalCost];
}

const C = (resources: Record<string, number>): SurvivalCost => ({ resources });
const GATHER_LEVELS = ['Lấy thêm 1. Bớt 1 Sức.', 'Dễ gặp đồ hiếm hơn. Bớt 2 Sức.', 'Lấy thêm 2. Bớt 3 Sức.'] as const;

export const SURVIVAL_TOOLS: readonly ToolDef[] = [
  { toolId: 'tool_axe', nameVi: 'Rìu', descVi: 'Chặt cây khô.', levelsVi: GATHER_LEVELS, costs: [C({ wood: 4, stone: 4 }), C({ wood: 10, ore: 6, flint: 1 }), C({ ore: 14, resin: 3, silver: 2 })] },
  { toolId: 'tool_pick', nameVi: 'Cuốc', descVi: 'Đập đá, đào quặng, tách pha lê.', levelsVi: GATHER_LEVELS, costs: [C({ wood: 4, stone: 6 }), C({ wood: 8, ore: 8, flint: 1 }), C({ ore: 16, silver: 3, crystal: 4 })] },
  { toolId: 'tool_sickle', nameVi: 'Liềm', descVi: 'Hái lá, quả, nấm và cắt sợi.', levelsVi: GATHER_LEVELS, costs: [C({ wood: 3, stone: 3, fiber: 2 }), C({ ore: 6, fiber: 8, flint: 1 }), C({ ore: 10, silver: 2, moonleaf: 2 })] },
  { toolId: 'tool_rod', nameVi: 'Cần câu', descVi: 'Câu cá.', levelsVi: GATHER_LEVELS, costs: [C({ wood: 4, fiber: 4 }), C({ wood: 8, fiber: 8, silk: 1 }), C({ silk: 3, pearl: 2, coralheart: 1 })] },
  { toolId: 'tool_coat', nameVi: 'Áo ấm', descVi: 'Giữ hơi ấm cho cả đoàn.', levelsVi: ['Ấm tụt chậm hơn 18%.', 'Ấm tụt chậm hơn 36%.', 'Ấm tụt chậm hơn 54%.'], costs: [C({ fiber: 8, herb: 2 }), C({ fiber: 14, silk: 2, everice: 1 }), C({ silk: 4, nightsilk: 2, fiber: 20 })] },
  { toolId: 'tool_lantern', nameVi: 'Đèn', descVi: 'Soi sáng vùng tối. Đi đêm bớt lạnh, nhìn ra đồ hiếm.', levelsVi: ['Vùng tối sáng hơn. Đêm bớt lạnh 25%. Đồ hiếm +2%.', 'Vùng tối sáng rõ. Đêm bớt lạnh 50%. Đồ hiếm +4%.', 'Vùng tối sáng như ngày. Đêm không lạnh thêm. Đồ hiếm +6%.'], costs: [C({ stone: 4, wood: 4, crystal: 1 }), C({ resin: 2, ore: 6, crystal: 4 }), C({ stardust: 3, auroraglass: 1, silver: 2 })] },
];

export const SURVIVAL_TOOLS_BY_ID: Readonly<Record<string, ToolDef>> = Object.fromEntries(SURVIVAL_TOOLS.map((t) => [t.toolId, t]));

export interface QuickGoodDef extends SurvivalCost {
  goodId: string;
  nameVi: string;
  descVi: string;
  satiety?: number;
  warmth?: number;
  stamina?: number;
  /** không chế được, chỉ lấy từ Giá sấy */
  fromRack?: boolean;
}

export const SURVIVAL_GOODS: readonly QuickGoodDef[] = [
  { goodId: 'dried_ration', nameVi: 'Lương khô', descVi: 'No +25. Lấy từ Giá sấy.', resources: {}, satiety: 25, fromRack: true },
  // đợt 013: Túi sưởi không cần Nhựa thông (đồ hiếm) nữa, để vùng lạnh không bị kẹt; Trà đường dài bớt 1 lá
  { goodId: 'hand_warmer', nameVi: 'Túi sưởi', descVi: 'Ấm +40.', resources: { fiber: 3, wood: 2 }, warmth: 40 },
  { goodId: 'trail_tea', nameVi: 'Trà đường dài', descVi: 'Sức +35.', resources: { herb: 2, berry: 2 }, stamina: 35 },
];

export const SURVIVAL_GOODS_BY_ID: Readonly<Record<string, QuickGoodDef>> = Object.fromEntries(SURVIVAL_GOODS.map((g) => [g.goodId, g]));

export interface SupplyRecipeDef extends SurvivalCost {
  recipeId: string;
  supply: BattleSupply;
  /** cấp Xưởng cần có */
  workshop: 0 | 1 | 2 | 3;
}

export const SURVIVAL_SUPPLY_RECIPES: readonly SupplyRecipeDef[] = [
  { recipeId: 'craft_tonic', supply: 'tonic', workshop: 0, resources: { herb: 3, berry: 2 } },
  { recipeId: 'craft_spark', supply: 'spark', workshop: 1, resources: { crystal: 2, glowcap: 1 } },
  { recipeId: 'craft_revive', supply: 'revive', workshop: 2, resources: { moonleaf: 1, resin: 1, ember: 3 } },
];

export const SURVIVAL_SUPPLY_RECIPES_BY_ID: Readonly<Record<string, SupplyRecipeDef>> = Object.fromEntries(SURVIVAL_SUPPLY_RECIPES.map((r) => [r.recipeId, r]));

// ---------------------------------------------------------------- dựng trại

export type CampBuildingId = 'kitchen' | 'tent' | 'rack' | 'workshop' | 'garden' | 'hearth';

export interface CampBuildingDef {
  buildingId: CampBuildingId;
  nameVi: string;
  descVi: string;
  levelsVi: readonly [string, string, string];
  costs: readonly [SurvivalCost, SurvivalCost, SurvivalCost];
  /** sản xuất theo giờ máy chủ, có trần */
  production?: { minutes: number; capPerLevel: number; itemVi: string };
}

export const CAMP_BUILDINGS: readonly CampBuildingDef[] = [
  {
    buildingId: 'kitchen', nameVi: 'Bếp', descVi: 'Mở món mới.',
    levelsVi: ['Mở 4 món.', 'Mở 4 món nữa. Món ăn kéo dài thêm 1 trận.', 'Mở 4 món cuối.'],
    costs: [C({ stone: 6, wood: 6 }), C({ stone: 12, ore: 8, flint: 2, ember: 4 }), C({ stone: 18, silver: 3, honey: 2, ember: 10 })],
  },
  {
    buildingId: 'tent', nameVi: 'Lều', descVi: 'Nghỉ ở lửa trại hồi thêm Sức.',
    levelsVi: ['Nghỉ hồi 75 Sức.', 'Nghỉ hồi 90 Sức.', 'Nghỉ hồi đầy Sức. Khai thác bớt 1 Sức.'],
    costs: [C({ wood: 6, fiber: 6 }), C({ wood: 12, fiber: 12, silk: 2 }), C({ silk: 4, windseed: 2, wood: 20 })],
  },
  {
    buildingId: 'rack', nameVi: 'Giá sấy', descVi: 'Tự làm Lương khô theo giờ.',
    levelsVi: ['Giữ tối đa 2 phần.', 'Giữ tối đa 4 phần.', 'Giữ tối đa 6 phần.'],
    costs: [C({ wood: 8, fiber: 4 }), C({ wood: 14, resin: 2, fish: 4 }), C({ wood: 20, resin: 3, everice: 1 })],
    production: { minutes: 15, capPerLevel: 2, itemVi: 'Lương khô' },
  },
  {
    buildingId: 'workshop', nameVi: 'Xưởng', descVi: 'Nâng dụng cụ, làm vật phẩm trận.',
    levelsVi: ['Mở dụng cụ cấp 2 và AP Crystal.', 'Mở dụng cụ cấp 3 và Revive Seal.', 'Chế vật phẩm trận nhận thêm 1.'],
    costs: [C({ wood: 8, stone: 8, ore: 2 }), C({ wood: 14, ore: 12, flint: 2, ember: 4 }), C({ ore: 20, silver: 4, sunamber: 1, ember: 10 })],
  },
  {
    buildingId: 'garden', nameVi: 'Vườn thuốc', descVi: 'Tự mọc Lá thuốc theo giờ.',
    levelsVi: ['Giữ tối đa 4 lá.', 'Giữ tối đa 8 lá.', 'Giữ tối đa 12 lá. Cứ 6 lá kèm 1 Lá trăng.'],
    costs: [C({ wood: 4, herb: 6, stone: 4 }), C({ wood: 8, herb: 14, fiber: 6 }), C({ moonleaf: 2, herb: 20, sunamber: 1 })],
    production: { minutes: 8, capPerLevel: 4, itemVi: 'Lá thuốc' },
  },
  {
    buildingId: 'hearth', nameVi: 'Đài lửa', descVi: 'Giữ ngọn lửa làng Lò Cũ.',
    levelsVi: ['Ấm tụt chậm hơn 10%. Giáp khi ấm người +2%.', 'Chậm hơn 20%. Giáp +4%.', 'Chậm hơn 30%. Giáp +6%.'],
    costs: [C({ stone: 8, wood: 6, ember: 3 }), C({ stone: 14, resin: 3, ember: 10 }), C({ emberstone: 2, stardust: 2, ember: 20 })],
  },
];

export const CAMP_BUILDINGS_BY_ID: Readonly<Record<string, CampBuildingDef>> = Object.fromEntries(CAMP_BUILDINGS.map((b) => [b.buildingId, b]));

// ---------------------------------------------------------------- đọc và làm sạch trạng thái

export function freshSurvival(now: number): SurvivalState {
  return { satiety: 100, warmth: 100, stamina: 100, updatedAt: now, resources: {}, goods: {}, harvested: {}, camp: {}, produced: {}, ops: [] };
}

const gauge = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(100, n)) * 1000) / 1000 : 100;
};

const count = (v: unknown, max: number): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
};

function cleanCounts(raw: unknown, capOf: (id: string) => number): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === 'object') {
    for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
      const n = count(v, capOf(id));
      if (n > 0) out[id] = n;
    }
  }
  return out;
}

function cleanTimes(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === 'object') {
    for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) out[id] = Math.floor(n);
    }
  }
  return out;
}

export function goodCapOf(id: string): number {
  if (SURVIVAL_TOOLS_BY_ID[id]) return SURVIVAL_RULES.toolMax;
  if (SURVIVAL_MEALS_BY_ID[id]) return SURVIVAL_RULES.dishCap;
  if (SURVIVAL_GOODS_BY_ID[id]) return SURVIVAL_RULES.goodCap;
  return 0;
}

/** Bản sao đã làm sạch của trạng thái sinh tồn. `undefined` khi hồ sơ chưa có. */
export function readSurvival(profile: Pick<ExpeditionProfile, 'survival'>): SurvivalState | undefined {
  const s = profile.survival;
  if (!s || typeof s !== 'object') return undefined;
  const meal = s.meal && SURVIVAL_MEALS_BY_ID[s.meal.mealId] ? { mealId: s.meal.mealId, battlesLeft: count(s.meal.battlesLeft, 9) } : undefined;
  return {
    satiety: gauge(s.satiety),
    warmth: gauge(s.warmth),
    stamina: gauge(s.stamina),
    updatedAt: Number.isFinite(Number(s.updatedAt)) ? Math.max(0, Math.floor(Number(s.updatedAt))) : 0,
    resources: cleanCounts(s.resources, (id) => (SURVIVAL_RESOURCES_BY_ID[id] ? SURVIVAL_RULES.resourceCap : 0)),
    goods: cleanCounts(s.goods, goodCapOf),
    harvested: cleanTimes(s.harvested),
    camp: cleanCounts(s.camp, (id) => (CAMP_BUILDINGS_BY_ID[id] ? SURVIVAL_RULES.campMax : 0)),
    produced: cleanTimes(s.produced),
    ops: Array.isArray(s.ops) ? s.ops.filter((x): x is string => typeof x === 'string').slice(-12) : [],
    ...(Array.isArray(s.recipes) ? { recipes: s.recipes } : {}),
    ...(meal && meal.battlesLeft > 0 ? { meal } : {}),
  };
}

export function campLevel(s: Pick<SurvivalState, 'camp'> | undefined, id: CampBuildingId): number {
  return count(s?.camp?.[id], SURVIVAL_RULES.campMax);
}

export function toolLevel(s: Pick<SurvivalState, 'goods'> | undefined, id: ToolId): number {
  return count(s?.goods?.[id], SURVIVAL_RULES.toolMax);
}

// ---------------------------------------------------------------- hao hụt theo thời gian

export interface DrainPerMinute {
  satiety: number;
  warmthDay: number;
  warmthNight: number;
}

/** Tốc độ tụt mỗi phút ở vùng này, đã tính áo, đèn, đài lửa. */
export function survivalDrain(s: SurvivalState, mapId: RealmMapId): DrainPerMinute {
  const d = THEME_DRAIN[EXPEDITION_REALMS_BY_ID[mapId]?.theme ?? 'meadow'];
  const keep = (1 - 0.18 * toolLevel(s, 'tool_coat')) * (1 - 0.1 * campLevel(s, 'hearth'));
  const nightExtra = Math.max(0, d.warmthNight - d.warmthDay) * (1 - [0, 0.25, 0.5, 1][toolLevel(s, 'tool_lantern')]);
  return { satiety: d.satiety, warmthDay: d.warmthDay * keep, warmthNight: (d.warmthDay + nightExtra) * keep };
}

/** Giá trị ba thanh tại `now` (không sửa hồ sơ). */
export function survivalAt(s: SurvivalState, mapId: RealmMapId, now: number): Pick<SurvivalState, 'satiety' | 'warmth' | 'stamina'> {
  const elapsed = Math.max(0, now - s.updatedAt);
  if (elapsed <= 0 || s.updatedAt <= 0) return { satiety: s.satiety, warmth: s.warmth, stamina: s.stamina };
  const d = survivalDrain(s, mapId);
  const nightMin = (nightMsUntil(s.updatedAt + elapsed) - nightMsUntil(s.updatedAt)) / 60_000;
  const min = elapsed / 60_000;
  const cap = SURVIVAL_RULES.maxLossPerGap;
  return {
    satiety: gauge(s.satiety - Math.min(cap, d.satiety * min)),
    warmth: gauge(s.warmth - Math.min(cap, d.warmthDay * Math.max(0, min - nightMin) + d.warmthNight * nightMin)),
    stamina: gauge(s.stamina + SURVIVAL_RULES.staminaPerMin * min),
  };
}

/**
 * Tính lại ba thanh tới `now` và ghi vào hồ sơ. Hồ sơ cũ được khởi tạo 100/100/100.
 * Server gọi trước mọi hành động sinh tồn, khi nghỉ, sau trận và trước khi tạo phiên trận.
 */
export function settleSurvival(profile: ExpeditionProfile, now: number): SurvivalState {
  const s = readSurvival(profile) ?? freshSurvival(now);
  if (s.updatedAt <= 0) s.updatedAt = now;
  Object.assign(s, survivalAt(s, profile.currentMapId, now));
  s.updatedAt = now;
  // bỏ mốc khai thác đã quá một ngày để hồ sơ không phình
  for (const [id, at] of Object.entries(s.harvested)) if (now - at > 86_400_000) delete s.harvested[id];
  profile.survival = s;
  return s;
}

// ---------------------------------------------------------------- khai thác

export function findResourceNode(mapId: RealmMapId, nodeId: string): ResourceNodeSpec | undefined {
  return EXPEDITION_REALMS_BY_ID[mapId]?.resourceNodes?.find((n) => n.nodeId === nodeId);
}

/** Mốc giờ máy chủ mà điểm này hồi lại (0 = đang sẵn sàng). */
export function nodeReadyAt(profile: Pick<ExpeditionProfile, 'survival'>, node: Pick<ResourceNodeSpec, 'nodeId' | 'kind'>): number {
  const at = Number(profile.survival?.harvested?.[node.nodeId] ?? 0);
  const kind = RESOURCE_KINDS[node.kind];
  return at > 0 && kind ? at + kind.cooldownMin * 60_000 : 0;
}

export function isNodeReady(profile: Pick<ExpeditionProfile, 'survival'>, node: Pick<ResourceNodeSpec, 'nodeId' | 'kind'>, now: number): boolean {
  return nodeReadyAt(profile, node) <= now;
}

/** Lời nhắc khi đứng cạnh điểm khai thác. */
export function nodeHintVi(node: Pick<ResourceNodeSpec, 'kind'>): string {
  const k = RESOURCE_KINDS[node.kind];
  return k ? `${k.verbVi} ${k.nodeVi.toLowerCase()}` : 'Khai thác';
}

export function harvestStaminaCost(s: SurvivalState, kind: ResourceKindDef): number {
  const tool = kind.tool ? toolLevel(s, kind.tool) : 0;
  return Math.max(2, kind.stamina - tool - (campLevel(s, 'tent') >= 3 ? 1 : 0));
}

export function harvestRareChance(s: SurvivalState, kind: ResourceKindDef, phase: DayPhase): number {
  if (!kind.rareId) return 0;
  const tool = kind.tool ? toolLevel(s, kind.tool) : 0;
  return 0.06 + [0, 0.03, 0.09, 0.14][tool] + 0.02 * toolLevel(s, 'tool_lantern') + (kind.bestPhase === phase ? 0.08 : 0);
}

/** Kết quả một lần khai thác. `rand` trả về số trong [0, 1). Mệt thì chỉ được 1 và không có đồ hiếm. */
export function rollHarvest(s: SurvivalState, kind: ResourceKindDef, mapId: RealmMapId, phase: DayPhase, rand: () => number): { tired: boolean; cost: number; gained: Record<string, number> } {
  const cost = harvestStaminaCost(s, kind);
  const tired = s.stamina < cost;
  const main = nodeResourceId(kind.kind, mapId);
  if (tired) return { tired, cost, gained: { [main]: 1 } };
  const tool = kind.tool ? toolLevel(s, kind.tool) : 0;
  const base = kind.kind === 'relic' ? 1 : 1 + Math.floor(rand() * 2) + [0, 1, 1, 2][tool];
  const gained: Record<string, number> = { [main]: base };
  if (kind.rareId && rand() < harvestRareChance(s, kind, phase)) gained[kind.rareId] = 1;
  return { tired, cost, gained };
}

// ---------------------------------------------------------------- chi phí

/** Những thứ còn thiếu để trả `cost` × `times`. Rỗng = đủ. */
export function missingFor(s: SurvivalState | undefined, cost: SurvivalCost, times = 1): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(cost.resources)) {
    const lack = n * times - (s?.resources[id] ?? 0);
    if (lack > 0) out[id] = lack;
  }
  return out;
}

export function costTextVi(list: Readonly<Record<string, number>>): string {
  return Object.entries(list).map(([id, n]) => `${SURVIVAL_RESOURCES_BY_ID[id]?.nameVi ?? id} ×${n}`).join(', ');
}

export function mealBattles(s: SurvivalState | undefined, meal: MealDef): number {
  return meal.battles + (campLevel(s, 'kitchen') >= 2 ? 1 : 0);
}

/** Điều kiện nâng dụng cụ lên cấp kế (cấp Xưởng cần có). */
export function toolWorkshopNeed(nextLevel: number): number {
  return Math.max(0, nextLevel - 1);
}

// ---------------------------------------------------------------- vườn và giá sấy

/** Số phần đang chờ thu tại `now`. */
export function pendingProduction(s: SurvivalState, id: CampBuildingId, now: number): number {
  const p = CAMP_BUILDINGS_BY_ID[id]?.production;
  const level = campLevel(s, id);
  const from = s.produced?.[id] ?? 0;
  if (!p || level <= 0 || from <= 0) return 0;
  return Math.max(0, Math.min(p.capPerLevel * level, Math.floor((now - from) / (p.minutes * 60_000))));
}

// ---------------------------------------------------------------- nghỉ ở lửa trại

export function restStaminaGain(s: SurvivalState | undefined): number {
  // đợt 013: chưa có Lều 40 → 60, Lều cấp 1/2/3: 60/80/100 → 75/90/100
  return [SURVIVAL_RULES.restStamina, 75, 90, 100][campLevel(s, 'tent')];
}

/** Ba thanh sau khi nghỉ ở lửa trại. */
export function restedGauges(s: SurvivalState): Pick<SurvivalState, 'satiety' | 'warmth' | 'stamina'> {
  return {
    satiety: gauge(Math.max(s.satiety, SURVIVAL_RULES.restSatietyFloor)),
    warmth: 100,
    stamina: gauge(s.stamina + restStaminaGain(s)),
  };
}

/**
 * Ba thanh sau một trận. Thắng: tốn chút Sức và No. Thua: tỉnh dậy bên lửa, không tốn gì thêm,
 * và ba thanh không dưới mức sàn, để thua một trận không kéo theo vòng đói, lạnh, thua tiếp.
 */
export function afterBattleGauges(s: Pick<SurvivalState, 'satiety' | 'warmth' | 'stamina'>, won: boolean): Pick<SurvivalState, 'satiety' | 'warmth' | 'stamina'> {
  if (won) {
    return { satiety: gauge(s.satiety - SURVIVAL_RULES.battleSatiety), warmth: gauge(s.warmth), stamina: gauge(s.stamina - SURVIVAL_RULES.battleStamina) };
  }
  return {
    satiety: gauge(Math.max(s.satiety, SURVIVAL_RULES.defeatSatietyFloor)),
    warmth: gauge(Math.max(s.warmth, SURVIVAL_RULES.defeatWarmthFloor)),
    stamina: gauge(Math.max(s.stamina, SURVIVAL_RULES.defeatStaminaFloor)),
  };
}

// ---------------------------------------------------------------- cảnh báo sớm

export interface SurvivalWarning {
  id: GaugeId;
  /** 'soon' = sắp xuống mức thấp, chưa bị phạt; 'low' = đã thấp, đang bị phạt nhẹ */
  level: 'soon' | 'low';
  /** còn khoảng bấy nhiêu phút nữa là xuống mức thấp (chỉ có khi `level` là 'soon' và thanh đang tụt) */
  minutes?: number;
  textVi: string;
}

const WARN_HEAD: Readonly<Record<GaugeId, { soon: string; low: string; fix: string }>> = {
  satiety: { soon: 'Sắp đói', low: 'Đang đói', fix: 'Ăn một món, hoặc nghỉ ở lửa trại để có bát cháo.' },
  warmth: { soon: 'Sắp lạnh', low: 'Đang lạnh', fix: 'Nghỉ ở lửa trại, dùng Túi sưởi, hoặc ăn súp, trà.' },
  stamina: { soon: 'Sắp mệt', low: 'Đang mệt', fix: 'Nghỉ ở lửa trại, hoặc uống Trà đường dài.' },
};

/**
 * Lời báo trước cho HUD: thanh nào sắp xuống mức thấp (dưới `warnAt`, hoặc còn dưới `warnMinutes` phút),
 * và thanh nào đã thấp. Thuần: giờ do bên gọi đưa vào. Rỗng = không có gì phải lo.
 */
export function survivalWarnings(s: SurvivalState, mapId: RealmMapId, now: number): SurvivalWarning[] {
  const g = survivalAt(s, mapId, now);
  const d = survivalDrain(s, mapId);
  const night = worldClock(now).phase === 'night';
  const perMin: Record<GaugeId, number> = { satiety: d.satiety, warmth: night ? d.warmthNight : d.warmthDay, stamina: 0 };
  const out: SurvivalWarning[] = [];
  for (const id of ['satiety', 'warmth', 'stamina'] as const) {
    const v = g[id];
    const head = WARN_HEAD[id];
    if (v < SURVIVAL_RULES.lowAt) {
      out.push({ id, level: 'low', textVi: `${head.low}: hơi yếu đi một chút. ${head.fix}` });
      continue;
    }
    const minutes = perMin[id] > 0 ? (v - SURVIVAL_RULES.lowAt) / perMin[id] : Infinity;
    if (v < SURVIVAL_RULES.warnAt || minutes <= SURVIVAL_RULES.warnMinutes) {
      const m = Number.isFinite(minutes) ? Math.max(1, Math.round(minutes)) : undefined;
      out.push({ id, level: 'soon', ...(m ? { minutes: m } : {}), textVi: `${head.soon}${m ? ` (khoảng ${m} phút)` : ''}. ${head.fix}` });
    }
  }
  return out;
}

// ---------------------------------------------------------------- mức và hiệu ứng trận

export type GaugeId = 'satiety' | 'warmth' | 'stamina';
export type GaugeTier = 'good' | 'ok' | 'low' | 'empty';

export const GAUGE_VI: Readonly<Record<GaugeId, string>> = { satiety: 'No', warmth: 'Ấm', stamina: 'Sức' };

export function gaugeTier(v: number): GaugeTier {
  return v >= SURVIVAL_RULES.goodAt ? 'good' : v >= SURVIVAL_RULES.lowAt ? 'ok' : v >= SURVIVAL_RULES.emptyAt ? 'low' : 'empty';
}

const pct = (v: number): string => `${Math.round(v * 100)}%`;

/** Câu mô tả hiệu ứng trận của một thanh ở mức hiện tại. */
export function gaugeEffectVi(id: GaugeId, v: number, hearth = 0): string {
  const tier = gaugeTier(v);
  if (tier === 'ok') return 'Bình thường, không thưởng không phạt.';
  const loss = pct(tier === 'empty' ? SURVIVAL_RULES.emptyPenalty : SURVIVAL_RULES.lowPenalty);
  if (id === 'satiety') return tier === 'good' ? `No bụng: máu tối đa +${pct(SURVIVAL_RULES.bonusHp)}.` : `Đói: tấn công −${loss}.`;
  if (id === 'warmth') return tier === 'good' ? `Ấm người: vào trận có giáp ${pct(SURVIVAL_RULES.bonusShield + 0.02 * hearth)} máu.` : `Lạnh: tốc độ −${loss}.`;
  return tier === 'good' ? `Sung sức: tấn công +${pct(SURVIVAL_RULES.bonusAtk)}.` : `Mệt: phòng thủ −${loss}.`;
}

/** Hiệu ứng gộp của ba thanh và món đang ăn. */
export function survivalBattleEffect(s: SurvivalState): MealEffect {
  const out = { ap: 0, shield: 0, hp: 0, atk: 0, def: 0, spd: 0, critRate: 0, eva: 0, headStart: 0 };
  const loss = (v: number) => (gaugeTier(v) === 'empty' ? SURVIVAL_RULES.emptyPenalty : gaugeTier(v) === 'low' ? SURVIVAL_RULES.lowPenalty : 0);
  if (gaugeTier(s.satiety) === 'good') out.hp += SURVIVAL_RULES.bonusHp;
  if (gaugeTier(s.warmth) === 'good') out.shield += SURVIVAL_RULES.bonusShield + 0.02 * campLevel(s, 'hearth');
  if (gaugeTier(s.stamina) === 'good') out.atk += SURVIVAL_RULES.bonusAtk;
  out.atk -= loss(s.satiety);
  out.spd -= loss(s.warmth);
  out.def -= loss(s.stamina);
  const meal = s.meal && s.meal.battlesLeft > 0 ? SURVIVAL_MEALS_BY_ID[s.meal.mealId]?.effect : undefined;
  if (meal) for (const key of Object.keys(out) as (keyof typeof out)[]) out[key] += meal[key] ?? 0;
  return { ...out, regen: meal?.regen, fx: meal?.fx };
}

/**
 * Áp hiệu ứng sinh tồn lên đội hình khi vào trận. Tất định: chỉ đọc hồ sơ, không đọc đồng hồ.
 * Hồ sơ chưa có `survival` thì không đổi gì.
 */
export function applySurvivalToParty(profile: ExpeditionProfile, party: CombatantRuntime[]): void {
  const s = readSurvival(profile);
  if (!s) return;
  const e = survivalBattleEffect(s);
  for (const u of party) {
    if (e.hp) {
      u.maxHp = Math.max(1, Math.round(u.maxHp * (1 + e.hp)));
      u.hp = u.maxHp;
    }
    if (e.atk) u.atk = Math.max(1, Math.round(u.atk * (1 + e.atk)));
    if (e.def) u.def = Math.max(0, Math.round(u.def * (1 + e.def)));
    if (e.spd) {
      const spd = Math.max(1, Math.round(u.spd * (1 + e.spd)));
      u.actionValue = Math.max(1, Math.round((u.actionValue * u.spd) / spd));
      u.spd = spd;
    }
    if (e.headStart) u.actionValue = Math.max(1, Math.round(u.actionValue * (1 - e.headStart)));
    if (e.critRate) u.critRate = +Math.min(Math.max(0.8, u.critRate), u.critRate + e.critRate).toFixed(4);
    if (e.eva) u.eva = +Math.min(Math.max(0.45, u.eva ?? 0), (u.eva ?? 0) + e.eva).toFixed(4);
    if (e.shield) u.shieldHp = Math.max(0, Math.round(u.shieldHp + u.maxHp * e.shield));
    if (e.ap) u.ap = Math.max(0, Math.min(9, u.ap + e.ap));
    if (e.regen) {
      u.statuses ??= [];
      const cur = u.statuses.find((x) => x.id === 'regen');
      if (cur) {
        cur.stacks = Math.min(3, cur.stacks + e.regen.stacks);
        cur.turns = Math.max(cur.turns, e.regen.turns);
      } else u.statuses.push({ id: 'regen', stacks: e.regen.stacks, turns: e.regen.turns });
    }
    if (e.fx) {
      const fx: Record<string, number> = { ...(u.charmFx ?? {}) };
      for (const [k, v] of Object.entries(e.fx)) fx[k] = k === 'revive_once' ? Math.max(fx[k] ?? 0, v) : +((fx[k] ?? 0) + v).toFixed(4);
      u.charmFx = fx;
    }
  }
}
