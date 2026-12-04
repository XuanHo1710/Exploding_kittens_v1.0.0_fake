/** Cửa vào vũ đạo địch và cảnh Trùm của agent 3. Đòn hoặc cảnh chưa có thì trả undefined và sân khấu dùng cách cũ. */

import type { EnemyChoreo, FxCue } from './battle-contracts';
import { choreoFxFor, enemyChoreoFor, foeHazardFx } from './foe-choreo';
import { FOE_FX_SCALE, type HazardPair } from './foe-choreo-core';
import { bossCinemaCues, bossCinemaMs } from './foe-choreo-cinema';

export { bossCinemaCamera, bossCinemaCell, bossCinemaMs, bossMomentCues } from './foe-choreo-cinema';

export function foeChoreo(moveId: string | undefined, anim: string | undefined, boss: boolean): EnemyChoreo | undefined {
  return enemyChoreoFor(moveId, anim, boss);
}

export type { HazardFx, HazardPair } from './foe-choreo-core';
/** Hiệu ứng riêng của đòn cho vùng nguy hiểm ở nhịp `beat`. Không có thì dùng bộ chung của mẫu. */
export function hazardFx(moveId: string | undefined, beat: number, count: number, boss: boolean): HazardPair | undefined {
  return moveId ? foeHazardFx(moveId, beat, count, boss) : undefined;
}
/** Cỡ của bộ chung: ảnh của địch nướng to, phải thu lại. */
export const sharedFxScale = (fx: string): number => (fx.startsWith('astral-bosses/') ? FOE_FX_SCALE : 1);

export function foeFxIds(moveIds: readonly string[], boss = false): readonly string[] {
  return choreoFxFor(moveIds, boss);
}

/** Hiệu ứng của cảnh, giãn theo độ dài thật của cảnh trên màn hình. */
export function cinemaCues(templateId: string, kind: 'intro' | 'phase', phase: number, durationMs: number): readonly FxCue[] {
  const ms = bossCinemaMs(templateId, kind, phase);
  const cues = bossCinemaCues(templateId, kind, phase);
  if (!ms || ms === durationMs) return cues;
  return cues.map((c) => ({ ...c, delayMs: Math.round((c.delayMs ?? 0) * durationMs / ms) }));
}
