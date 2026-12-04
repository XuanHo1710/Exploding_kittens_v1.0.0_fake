/**
 * Lối đánh riêng của từng Anh Hùng. Engine gọi các hook trong `HeroKit` (xem combat-hooks.ts).
 * Luật chi tiết: hero-kits-a.ts (Miran, Karen, Park, Se Ok), -b.ts (Kai, Nerio, Corvin, Rhea), -c.ts (Mara, Aurelia, Soren, Luma, Jung).
 * Thưởng Loạn Đả: hero-kits-assault.ts. Kiểu bấm: hero-kits-commands.ts. Gợi ý tự đánh: hero-auto.ts.
 */

import type { AttackCommandSpec, HeroKit } from './combat-hooks';
import { KAREN_KIT, MIRAN_KIT, PARK_KIT, SEOK_KIT } from './hero-kits-a';
import { CORVIN_KIT, KAI_KIT, NERIO_KIT, RHEA_KIT } from './hero-kits-b';
import { withAssault } from './hero-kits-assault';
import { AURELIA_KIT, JUNG_KIT, LUMA_KIT, MARA_KIT, SOREN_KIT } from './hero-kits-c';
import type { CombatSkillDefinition } from './types';

export const HERO_KITS: Readonly<Record<string, HeroKit>> = Object.fromEntries(
  [MIRAN_KIT, KAREN_KIT, PARK_KIT, SEOK_KIT, KAI_KIT, NERIO_KIT, CORVIN_KIT, RHEA_KIT, MARA_KIT, AURELIA_KIT, SOREN_KIT, LUMA_KIT, JUNG_KIT]
    .map((k) => [k.heroId, withAssault(k)]),
);

export function heroKitOf(heroId: string): HeroKit | undefined {
  return HERO_KITS[heroId];
}

/** Cách bấm khi tung `skill`. undefined = ra đòn thẳng, không có thao tác. */
export function attackCommandFor(heroId: string, skill: CombatSkillDefinition): AttackCommandSpec | undefined {
  const c = HERO_KITS[heroId]?.command;
  return typeof c === 'function' ? c(skill) : c;
}
