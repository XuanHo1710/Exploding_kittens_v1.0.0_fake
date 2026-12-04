/**
 * Tính chất quái (trait) — đợt 014.
 * Biến thể mang tính chất cố định (`MonsterDef.traits`); con đầu đàn ở ô tinh anh nhận thêm một tính chất
 * tất định theo id đàn (`eliteTraitOf` trong bestiary.ts). Luật chạy trong trận ở `boss-mechanics-wild.ts` (+ móc trong battle-engine).
 * Mọi số ở `MONSTER_TRAIT_TUNING`: nhẹ tay, vì đợt 013 vừa làm game dễ hơn.
 */

import { EXPEDITION_MONSTERS_BY_ID } from './bestiary';

export const MONSTER_TRAIT_IDS = [
  'armored',
  'enraged',
  'splitter',
  'volatile',
  'regen',
  'thorny',
  'swift',
  'leader',
  'vampiric',
] as const;

export type MonsterTraitId = (typeof MONSTER_TRAIT_IDS)[number];

/** Số của từng tính chất. Test `expedition-monster-traits.test.cjs` giữ các giới hạn này. */
export const MONSTER_TRAIT_TUNING = {
  /** Bọc Giáp: nhận ít sát thương hơn chừng này cho tới khi bị Phá Thế (lần đầu) */
  armored: { damageTakenCut: 0.3 },
  /** Cuồng Nộ: dưới ngưỡng máu thì ATK tăng chừng này (một lần, không cộng dồn) */
  enraged: { hpThreshold: 0.4, atkBonus: 0.2 },
  /** Phân Thân: chết thì tách tối đa `count` con, mỗi con `hpFrac` máu tối đa và `atkFrac` ATK; con tách không thưởng, không tách tiếp */
  splitter: { count: 2, hpFrac: 0.25, atkFrac: 0.6 },
  /**
   * Dễ Nổ: chết thì để lại một "xác sắp nổ" (con gọi ra, `fuseHpFrac` máu, không thưởng). Xác tới lượt ngay sau đó,
   * báo trước rồi nổ cả đội ở nhịp `fuseMs`, sức nổ = ATK × `powerMult`. Né hoặc Đỡ được; hạ xác trước thì khỏi nổ.
   */
  volatile: { fuseMs: 900, powerMult: 0.6, fuseHpFrac: 0.2 },
  /** Tự Hồi: đầu lượt hồi `healFrac` máu tối đa, tắt hẳn khi trúng đòn đúng điểm yếu */
  regen: { healFrac: 0.04 },
  /** Gai Phản: đòn đánh gần dội lại `reflectFrac` sát thương gây ra, tối đa `capFracOfAttackerHp` máu tối đa người đánh, không làm chết */
  thorny: { reflectFrac: 0.12, capFracOfAttackerHp: 0.05 },
  /** Nhanh Nhẹn: máu ×`hpMult`, tốc ×`spdMult` (nhanh hơn, mỏng hơn) */
  swift: { hpMult: 0.8, spdMult: 1.2 },
  /** Đầu Đàn: đồng đội còn sống được +`allyAtkBonus` ATK khi nó còn sống */
  leader: { allyAtkBonus: 0.12 },
  /** Hút Máu: hồi `lifestealFrac` sát thương gây ra */
  vampiric: { lifestealFrac: 0.2 },
} as const;

export interface MonsterTraitInfo {
  traitId: MonsterTraitId;
  nameVi: string;
  /** tác dụng, một câu ngắn */
  descVi: string;
  /** cách xử lý của người chơi */
  counterVi: string;
}

const T = MONSTER_TRAIT_TUNING;
const pct = (x: number) => `${Math.round(x * 100)}%`;

export const MONSTER_TRAITS: Readonly<Record<MonsterTraitId, MonsterTraitInfo>> = {
  armored: {
    traitId: 'armored', nameVi: 'Bọc Giáp',
    descVi: `Nhận ít hơn ${pct(T.armored.damageTakenCut)} sát thương cho tới khi bị Phá Thế.`,
    counterVi: 'Dùng đòn Phá Thế trước.',
  },
  enraged: {
    traitId: 'enraged', nameVi: 'Cuồng Nộ',
    descVi: `Dưới ${pct(T.enraged.hpThreshold)} máu thì đỏ lên, đánh mạnh hơn ${pct(T.enraged.atkBonus)}.`,
    counterVi: 'Dồn sát thương, hoặc phòng thủ khi nó đỏ.',
  },
  splitter: {
    traitId: 'splitter', nameVi: 'Phân Thân',
    descVi: `Chết thì tách thành ${T.splitter.count} con nhỏ, mỗi con ${pct(T.splitter.hpFrac)} máu.`,
    counterVi: 'Dùng đòn đánh nhiều mục tiêu.',
  },
  volatile: {
    traitId: 'volatile', nameVi: 'Dễ Nổ',
    descVi: 'Chết thì nổ sau một nhịp báo trước.',
    counterVi: 'Né hoặc Đỡ lúc nó nổ.',
  },
  regen: {
    traitId: 'regen', nameVi: 'Tự Hồi',
    descVi: `Mỗi lượt hồi ${pct(T.regen.healFrac)} máu, cho tới khi trúng nguyên tố khắc nó.`,
    counterVi: 'Đánh đúng điểm yếu.',
  },
  thorny: {
    traitId: 'thorny', nameVi: 'Gai Phản',
    descVi: `Đánh gần thì bị dội lại ${pct(T.thorny.reflectFrac)} sát thương.`,
    counterVi: 'Đánh xa hoặc dùng phép.',
  },
  swift: {
    traitId: 'swift', nameVi: 'Nhanh Nhẹn',
    descVi: 'Ra đòn thường hơn, nhưng máu ít hơn.',
    counterVi: 'Hạ nó trước.',
  },
  leader: {
    traitId: 'leader', nameVi: 'Đầu Đàn',
    descVi: `Khi nó còn sống, đồng đội đánh mạnh hơn ${pct(T.leader.allyAtkBonus)}.`,
    counterVi: 'Hạ nó trước.',
  },
  vampiric: {
    traitId: 'vampiric', nameVi: 'Hút Máu',
    descVi: `Hồi máu bằng ${pct(T.vampiric.lifestealFrac)} sát thương gây ra.`,
    counterVi: 'Đỡ đòn, hạ nhanh.',
  },
};

export function isMonsterTraitId(x: unknown): x is MonsterTraitId {
  return typeof x === 'string' && (MONSTER_TRAIT_IDS as readonly string[]).includes(x);
}

/** Loài gốc: `baseId` nếu là biến thể, không thì chính id. */
export function monsterSpeciesOf(monsterId: string): string {
  return EXPEDITION_MONSTERS_BY_ID[monsterId]?.baseId ?? monsterId;
}

/** Tính chất cố định của một loài (trống nếu không có). */
export function monsterTraitsOf(monsterId: string): readonly MonsterTraitId[] {
  return EXPEDITION_MONSTERS_BY_ID[monsterId]?.traits ?? [];
}

// ---------------------------------------------------------------- trạng thái trong trận (client đọc để vẽ huy hiệu)

/**
 * Khoá trong `CombatantRuntime.mech` do luật tính chất ghi:
 * - `armorBroken` = 1: giáp đã vỡ (Bọc Giáp hết tác dụng);
 * - `enraged` = 1: đang Cuồng Nộ (đỏ);
 * - `regenOff` = 1: Tự Hồi đã tắt;
 * - `volatileFuse` = 1: đây là xác sắp nổ (con gọi ra, `templateId` = `volatile_fuse_t<bậc>`).
 */
export const TRAIT_MECH_KEYS = {
  armorBroken: 'armorBroken',
  enraged: 'enraged',
  regenOff: 'regenOff',
  volatileFuse: 'volatileFuse',
  thornAcc: 'traitThornAcc',
} as const;

export interface MonsterTraitBadge {
  traitId: MonsterTraitId;
  nameVi: string;
  /** true = tính chất đang có tác dụng (giáp còn, đang đỏ, đang hồi…) */
  active: boolean;
  hintVi: string;
}

/** Huy hiệu tính chất của một đơn vị trong trận. Hàm thuần. */
export function monsterTraitBadges(u: { traits?: readonly string[]; mech?: Readonly<Record<string, unknown>> }): MonsterTraitBadge[] {
  const on = (k: string) => Boolean(u.mech?.[k]);
  return (u.traits ?? []).filter(isMonsterTraitId).map((traitId) => {
    const info = MONSTER_TRAITS[traitId];
    const active = traitId === 'armored' ? !on(TRAIT_MECH_KEYS.armorBroken)
      : traitId === 'enraged' ? on(TRAIT_MECH_KEYS.enraged)
        : traitId === 'regen' ? !on(TRAIT_MECH_KEYS.regenOff)
          : true;
    return { traitId, nameVi: info.nameVi, active, hintVi: info.counterVi };
  });
}
