/**
 * Dụng cụ viết mẫu hiểm hoạ. Toạ độ và cách chấm theo `client/src/expedition/battle-realtime-core.ts`:
 * sân x -1 (trái) … 1 (phải), z -1 (phía địch) … 1 (gần), người ở (0, 0), địch ở (0, -1.5). Góc: 0 sang phải, 90 về phía người xem.
 *
 * Quy tắc chung của mọi mẫu: nhịp thường luôn có 'parry' để người đứng yên đỡ được, và luôn né được bằng đi, lướt hoặc nhảy.
 */
import type { Hazard, HazardAnswer } from './zone-types';

/** hiểm hoạ chưa gắn số nhịp */
export type HazardSeed = Omit<Hazard, 'beat'>;
/** mỗi phần tử là một nhịp: một hoặc nhiều hiểm hoạ, cái đầu là chính */
export type BeatRow = HazardSeed | readonly HazardSeed[];

const WALK: readonly HazardAnswer[] = ['move', 'dash', 'parry'];
const LEAP: readonly HazardAnswer[] = ['move', 'jump', 'dash', 'parry'];

type More = Partial<HazardSeed>;

/** vòng tròn rơi vào chỗ đang đứng */
export const at = (radius: number, more: More = {}): HazardSeed => ({ shape: 'circle', warnMs: 640, aimed: true, radius, answers: WALK, ...more });
/** dấu nhỏ dưới chân: để đứng yên ở đâu cũng bị nhắm, và đứng yên thì đỡ được */
export const mark = (radius = 0.2, more: More = {}): HazardSeed => at(radius, more);
/** vòng tròn cố định */
export const spot = (x: number, z: number, radius: number, more: More = {}): HazardSeed => ({ shape: 'circle', warnMs: 720, x, z, radius, answers: WALK, ...more });
/** dải thẳng qua chỗ đang đứng */
export const cut = (angle: number, width: number, more: More = {}): HazardSeed => ({ shape: 'line', warnMs: 640, aimed: true, angle, width, answers: WALK, ...more });
/** dải thẳng cố định, có thể nhiều dải song song (count, radius là khoảng cách) */
export const strip = (angle: number, x: number, z: number, width: number, more: More = {}): HazardSeed => ({ shape: 'line', warnMs: 720, x, z, angle, width, answers: WALK, ...more });
/** quạt nhắm vào người */
export const fan = (width: number, more: More = {}): HazardSeed => ({ shape: 'cone', warnMs: 700, aimed: true, width, answers: WALK, ...more });
/** quạt cố định */
export const wedge = (angle: number, width: number, more: More = {}): HazardSeed => ({ shape: 'cone', warnMs: 760, angle, width, answers: WALK, ...more });
/** vành khuyên: an toàn ở trong hoặc ngoài */
export const ring = (radius: number, width: number, more: More = {}): HazardSeed => ({ shape: 'ring', warnMs: 720, radius, width, answers: WALK, ...more });
/** cả sân nguy hiểm trừ vòng an toàn */
export const safe = (x: number, z: number, radius: number, more: More = {}): HazardSeed => ({ shape: 'safe_zone', warnMs: 900, x, z, radius, answers: WALK, ...more });
/** ô bàn cờ: parity 0 hoặc 1 chọn màu ô nổ */
export const tiles = (parity: 0 | 1, width: number, more: More = {}): HazardSeed => ({ shape: 'grid', warnMs: 760, count: parity, width, answers: WALK, ...more });
/** vòng đuổi theo người rồi khoá cứng */
export const hunt = (radius: number, speed: number, more: More = {}): HazardSeed => ({ shape: 'chase', warnMs: 760, radius, speed, answers: WALK, ...more });
/** cánh tay quét; thấp nên nhảy qua được */
export const arc = (angle: number, sweepTo: number, width: number, more: More = {}): HazardSeed => ({ shape: 'sweep', warnMs: 760, angle, sweepTo, width, answers: LEAP, ...more });
/** chùm đạn bắn vào người */
export const shots = (count: number, width: number, more: More = {}): HazardSeed => ({ shape: 'projectile', warnMs: 900, aimed: true, count, width, answers: WALK, ...more });
/** chùm đạn theo hướng cố định */
export const volley = (angle: number, count: number, width: number, more: More = {}): HazardSeed => ({ shape: 'projectile', warnMs: 900, angle, count, width, answers: WALK, ...more });
/** tường quét qua sân có khe hở ở `gapX` */
export const wall = (gapX: number, gap: number, more: More = {}): HazardSeed => ({ shape: 'wall', warnMs: 1100, x: gapX, radius: gap, answers: LEAP, ...more });
/** tường thấp không khe: nhảy hoặc lướt */
export const low = (angle: number, more: More = {}): HazardSeed => ({ shape: 'wall', warnMs: 1100, angle, answers: LEAP, ...more });
/** vòng sóng loang: nhảy qua */
export const wave = (x: number, z: number, more: More = {}): HazardSeed => ({ shape: 'shockwave', warnMs: 900, x, z, answers: LEAP, ...more });
/** tia nhắm vào người */
export const aim = (width: number, more: More = {}): HazardSeed => ({ shape: 'beam', warnMs: 760, aimed: true, width, answers: WALK, ...more });
/** tia cố định, có thể quét */
export const ray = (angle: number, width: number, more: More = {}): HazardSeed => ({ shape: 'beam', warnMs: 820, angle, width, answers: WALK, ...more });

export type FxTheme = 'verdant' | 'frost' | 'solar' | 'tide' | 'pyre' | 'astral';

const HIT_KIND: Readonly<Record<Hazard['shape'], 'rend' | 'bolt' | 'slam' | 'burst'>> = {
  circle: 'slam', line: 'rend', cone: 'rend', ring: 'burst', sweep: 'rend', projectile: 'bolt', wall: 'slam',
  safe_zone: 'burst', chase: 'bolt', grid: 'burst', shockwave: 'burst', beam: 'bolt',
};

/** Gắn số nhịp và hiệu ứng theo màu vùng. */
export function beats(theme: FxTheme | undefined, rows: readonly BeatRow[]): Hazard[] {
  return rows.flatMap((row, beat) => (Array.isArray(row) ? (row as readonly HazardSeed[]) : [row as HazardSeed]).map((h): Hazard => ({
    ...h, beat,
    ...(h.shape === 'circle' || h.shape === 'chase' ? { warnFx: h.warnFx ?? 'astral-bosses/foe-warn-ring' } : h.warnFx ? { warnFx: h.warnFx } : {}),
    ...(theme ? { hitFx: h.hitFx ?? `astral-bosses/foe-${theme}-${HIT_KIND[h.shape]}` } : {}),
  })));
}

export type PatternTable = Record<string, readonly Hazard[]>;

/** Bảng mẫu của một chủ: khoá là moveId, giá trị là từng nhịp. */
export function table(theme: FxTheme | undefined, rows: Readonly<Record<string, readonly BeatRow[]>>): PatternTable {
  return Object.fromEntries(Object.entries(rows).map(([id, r]) => [id, beats(theme, r)]));
}
