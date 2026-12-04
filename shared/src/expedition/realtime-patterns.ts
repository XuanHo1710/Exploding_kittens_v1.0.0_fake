/**
 * Mẫu hiểm hoạ của mọi đòn địch. Người chơi chạy thật trên sân; kết quả vẫn quy về Trúng / Né / Đỡ / Phản như cũ.
 * - Trùm: realtime-patterns-lords.ts. Gác Cổng: -gates.ts. Quán Quân: -champions.ts. Quái thường, bầy: -wild.ts.
 * - Cách viết và hình học: -kit.ts.
 */
import type { EnemyMovePattern } from './types';
import type { Hazard, RealtimePattern } from './zone-types';
import { baseMoveId } from './boss-mechanics-kit';
import { CHAMPION_PATTERNS } from './realtime-patterns-champions';
import { GATE_PATTERNS } from './realtime-patterns-gates';
import { LORD_PATTERNS } from './realtime-patterns-lords';
import { WILD_PATTERNS, kindPattern } from './realtime-patterns-wild';

/** Mẫu viết tay theo moveId gốc. */
export const REALTIME_PATTERNS: Readonly<Record<string, RealtimePattern>> = Object.fromEntries(
  Object.entries({ ...LORD_PATTERNS, ...GATE_PATTERNS, ...CHAMPION_PATTERNS, ...WILD_PATTERNS }).map(([moveId, hazards]) => [moveId, { moveId, hazards }]),
);

const FALLBACK: Omit<Hazard, 'beat'> = { shape: 'circle', warnMs: 640, aimed: true, radius: 0.36, answers: ['move', 'dash', 'parry'] };
const SPECIAL: Omit<Hazard, 'beat'> = { shape: 'circle', warnMs: 900, radius: 1.4, answers: ['counter'] };

/** Đòn này có mẫu viết tay (hoặc theo kiểu đánh) hay phải dùng mẫu dự phòng? */
export function hasPattern(moveId: string): boolean {
  const id = baseMoveId(moveId);
  return Boolean(REALTIME_PATTERNS[id] ?? kindPattern(id, 1));
}

/**
 * Mẫu cho đòn lúc này. Số nhịp luôn khớp `move.hitBeatsMs` dù đòn bị cắt bớt, đảo nhịp hay nối Tuyệt Kỹ.
 * Nhịp Tuyệt Kỹ chỉ trả lời được bằng 'counter'.
 */
export function patternFor(move: EnemyMovePattern): RealtimePattern {
  const id = baseMoveId(move.moveId);
  const n = move.hitBeatsMs.length;
  const plain = Math.max(0, Math.min(n, move.specialFrom ?? n));
  const source = REALTIME_PATTERNS[id]?.hazards ?? kindPattern(id, plain) ?? [];
  const hazards: Hazard[] = [];
  for (let beat = 0; beat < n; beat++) {
    if (beat >= plain) {
      hazards.push({ ...SPECIAL, beat });
      continue;
    }
    const own = source.filter((h) => h.beat === beat);
    hazards.push(...(own.length ? own : [{ ...FALLBACK, beat }]));
  }
  return { moveId: move.moveId, hazards };
}
