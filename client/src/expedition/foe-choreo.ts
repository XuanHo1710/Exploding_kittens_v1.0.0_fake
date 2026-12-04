/**
 * Vũ đạo ra đòn của mọi địch. Sân khấu chỉ cần `enemyChoreoFor(moveId, anim, boss)`.
 *   Trùm: foe-choreo-lords-a/b · Gác Cổng và Quán Quân: foe-choreo-gates · quái và đòn sinh tự động: foe-choreo-wild
 */

import type { EnemyChoreo } from './battle-contracts';
import { CHOREO_FX, hazardOf, type HazardPair } from './foe-choreo-core';
import { GATE_CHOREO } from './foe-choreo-gates';
import { LORDS_A } from './foe-choreo-lords-a';
import { LORDS_B } from './foe-choreo-lords-b';
import { FALLBACK, WILD_CHOREO, generatedChoreo } from './foe-choreo-wild';

export { BOSS_CINEMA, bossCinemaCamera, bossCinemaCues, bossMomentCues } from './foe-choreo-cinema';

/** Đòn có tên: mỗi id một màn riêng. Đòn sinh tự động (`<quái>_m1_combo`, `<quái>_special`) dựng khi cần. */
export const ENEMY_CHOREO: Record<string, EnemyChoreo> = { ...LORDS_A, ...LORDS_B, ...GATE_CHOREO, ...WILD_CHOREO };

const cache = new Map<string, EnemyChoreo | undefined>();

/** Vũ đạo của một đòn. `<đòn>_finisher` và `<đòn>_finisher_aoe` dùng chung vũ đạo với đòn gốc. */
export function enemyChoreoFor(moveId: string | undefined, anim?: string, boss = false): EnemyChoreo | undefined {
  if (!moveId || moveId === 'none') return undefined;
  const known = ENEMY_CHOREO[moveId];
  if (known) return known;
  if (cache.has(moveId)) return cache.get(moveId);
  const base = moveId.replace(/_finisher(_aoe)?$/, '');
  // Trùm không có hàng 'lunge', 'special' của sheet quái nên không dùng vũ đạo chung của quái
  const found = ENEMY_CHOREO[base] ?? (boss ? undefined : generatedChoreo(base) ?? FALLBACK[anim ?? 'lunge']);
  cache.set(moveId, found);
  return found;
}

/** Hiệu ứng các đòn này có thể phát, để nạp trước. */
export function choreoFxFor(moveIds: readonly string[], boss = false): readonly string[] {
  const out = new Set<string>();
  for (const id of moveIds) {
    const c = enemyChoreoFor(id, undefined, boss);
    for (const fx of (c && CHOREO_FX.get(c)) ?? []) out.add(fx);
  }
  return [...out];
}

const hazards = new Map<string, HazardPair | undefined>();

/** Hiệu ứng báo và nổ riêng cho vùng nguy hiểm ở nhịp `beat`. Không có (đòn bắn từ người Trùm) thì dùng bộ chung của mẫu. */
export function foeHazardFx(moveId: string, beat = 0, count = 1, boss = false): HazardPair | undefined {
  const id = `${moveId}|${beat}|${count}`;
  if (hazards.has(id)) return hazards.get(id);
  const c = enemyChoreoFor(moveId, undefined, boss);
  const out = c && hazardOf(c, beat, count);
  hazards.set(id, out);
  return out;
}

/** Mọi hiệu ứng của các đòn có tên. */
export const CHOREO_FX_IDS: readonly string[] = [...new Set(Object.values(ENEMY_CHOREO).flatMap((c) => CHOREO_FX.get(c) ?? []))];
