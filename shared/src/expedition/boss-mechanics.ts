/**
 * Cơ chế riêng của Đại Trùm, Quái Gác Cổng và quái thường. Engine gọi các hook trong `EncounterMechanic` (xem combat-hooks.ts).
 *
 * - `boss-mechanics-lords-a.ts`, `-lords-b.ts`: 7 Đại Trùm và quái chúng gọi ra.
 * - `boss-mechanics-gates.ts`: 20 Gác Cổng.
 * - `boss-mechanics-champions.ts`: 7 Quán Quân cuối hầm.
 * - `boss-mechanics-wild.ts`: quái thường và thú.
 * - `boss-mechanics-director.ts`: bộ não ra đòn chung của Trùm và Quán Quân.
 * - `boss-mechanics-kit.ts`: dụng cụ chung.
 * Danh sách hiệu ứng cho client: `specs/011-expedition-renewal/contracts/boss-fx.md`.
 */

import { CHAMPION_MECHANICS } from './boss-mechanics-champions';
import { GATE_MECHANICS } from './boss-mechanics-gates';
import { LORD_MECHANICS_A } from './boss-mechanics-lords-a';
import { LORD_MECHANICS_B } from './boss-mechanics-lords-b';
import { WILD_MECHANICS } from './boss-mechanics-wild';
import type { EncounterMechanic } from './combat-hooks';
import type { CombatantRuntime } from './types';

/** khoá: bossId, archetype Gác Cổng, monsterId hoặc id quái do Trùm gọi ra */
export const ENCOUNTER_MECHANICS: Readonly<Record<string, EncounterMechanic>> = Object.fromEntries(
  [...LORD_MECHANICS_A, ...LORD_MECHANICS_B, ...GATE_MECHANICS, ...CHAMPION_MECHANICS, ...WILD_MECHANICS].map((m) => [m.id, m]),
);

/** `meadow_stag_lead` → `meadow_stag`, `rabbit_t3` → `rabbit`, bossId giữ nguyên. */
export function mechanicKeyOf(templateId: string): string {
  return templateId.replace(/_(lead|t\d+)$/, '');
}

export function mechanicOf(u: Pick<CombatantRuntime, 'templateId' | 'side'>): EncounterMechanic | undefined {
  return u.side === 'enemy' ? ENCOUNTER_MECHANICS[mechanicKeyOf(u.templateId)] : undefined;
}
