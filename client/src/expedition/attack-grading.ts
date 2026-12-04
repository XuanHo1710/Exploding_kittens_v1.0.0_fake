/**
 * Chấm điểm thao tác ra đòn. Chỉ có hàm thuần (không DOM, không thời gian thật) để test bằng node:
 *   node scripts/expedition/test-attack-grading.mjs
 *
 * Luật chung:
 * - Người chơi không bấm gì: mọi nhịp là 'good' (như khi tắt "Tự bấm khi ra đòn").
 * - Bấm lệch: vẫn 'good'. Chỉ thưởng 'perfect', không phạt.
 * - Không thể bấm loạn để ăn điểm: cú bấm đầu tiên rơi vào vùng của một nhịp sẽ chốt nhịp đó.
 */

import type { TimedHitGrade } from '../../../shared/src';

export const FLOOR_GRADE: TimedHitGrade = 'good';

export type Params = Readonly<Record<string, number | string>> | undefined;

/** Đọc tham số số; thiếu hoặc sai kiểu thì dùng mặc định, luôn kẹp trong [lo, hi]. */
export function num(params: Params, keys: string | readonly string[], fallback: number, lo: number, hi: number): number {
  for (const key of typeof keys === 'string' ? [keys] : keys) {
    const raw = params?.[key];
    const v = typeof raw === 'string' ? Number.parseFloat(raw) : raw;
    if (typeof v === 'number' && Number.isFinite(v)) return Math.max(lo, Math.min(hi, v));
  }
  return fallback;
}

export function allGood(n: number): TimedHitGrade[] {
  return Array.from({ length: Math.max(0, n) }, () => FLOOR_GRADE);
}

/** Chất lượng 0..1 → số nhịp 'perfect', dồn về cuối chuỗi (nhát kết luôn được thưởng trước). */
export function spreadQuality(q: number, n: number): TimedHitGrade[] {
  const safe = Number.isFinite(q) ? Math.max(0, Math.min(1, q)) : 0;
  const k = Math.min(n, Math.floor(safe * n + 0.26));
  return Array.from({ length: n }, (_, i) => (i >= n - k ? 'perfect' : FLOOR_GRADE));
}

/** Nhiều bước nhỏ (mũi tên, nét vẽ, đỉnh sóng…) chia đều cho các nhịp đánh; một nhịp hoàn hảo khi mọi bước của nó đúng. */
export function spreadSteps(steps: readonly boolean[], n: number): TimedHitGrade[] {
  if (!steps.length) return allGood(n);
  return Array.from({ length: n }, (_, i) => {
    const from = Math.floor((i * steps.length) / n);
    const to = Math.max(from + 1, Math.floor(((i + 1) * steps.length) / n));
    return steps.slice(from, to).every(Boolean) ? 'perfect' : FLOOR_GRADE;
  });
}

/** Nửa khoảng cách tới nhịp bên cạnh, tối đa `cap`: vùng mà một cú bấm thuộc về nhịp này. */
export function beatReach(beats: readonly number[], i: number, cap = 170): number {
  const prev = i > 0 ? beats[i] - beats[i - 1] : Infinity;
  const next = i < beats.length - 1 ? beats[i + 1] - beats[i] : Infinity;
  return Math.min(cap, prev / 2, next / 2);
}

export interface Press { t: number; lane?: number }

export interface BeatMark { beat: number; off: number; grade: TimedHitGrade }

/**
 * Chấm từng cú bấm theo mốc nhịp. Mỗi nhịp chỉ nhận cú bấm ĐẦU TIÊN trong vùng của nó.
 * `accept(press, beatIdx)` cho kiểu có làn / bên trái phải: sai làn thì nhịp đó thành 'good'.
 */
export function markBeats(
  presses: readonly Press[], beats: readonly number[], perfectMs: number,
  accept: (press: Press, beatIdx: number) => boolean = () => true,
): (BeatMark | undefined)[] {
  const out: (BeatMark | undefined)[] = beats.map(() => undefined);
  for (const p of presses) {
    let idx = -1;
    let best = Infinity;
    beats.forEach((b, i) => {
      const d = Math.abs(p.t - b);
      if (d < best) { best = d; idx = i; }
    });
    if (idx < 0 || out[idx] || best > beatReach(beats, idx)) continue;
    out[idx] = { beat: idx, off: p.t - beats[idx], grade: best <= perfectMs && accept(p, idx) ? 'perfect' : FLOOR_GRADE };
  }
  return out;
}

export function gradeBeats(
  presses: readonly Press[], beats: readonly number[], perfectMs: number,
  accept?: (press: Press, beatIdx: number) => boolean,
): TimedHitGrade[] {
  return markBeats(presses, beats, perfectMs, accept).map((m) => m?.grade ?? FLOOR_GRADE);
}

/** Bấm luân phiên: cú bấm phải khác bên với cú bấm được tính ngay trước nó (cú đầu bên nào cũng được). */
export function gradeAlternate(presses: readonly Press[], beats: readonly number[], perfectMs: number): TimedHitGrade[] {
  let last: number | undefined;
  return gradeBeats(presses, beats, perfectMs, (p) => {
    const ok = last === undefined || p.lane !== last;
    last = p.lane;
    return ok;
  });
}

/** Làn nốt của từng nhịp: đi theo một câu nhạc cố định theo `seed`, không lặp một làn quá hai lần liền. */
export function melodyLanes(n: number, lanes: number, seed: number): number[] {
  const out: number[] = [];
  let st = (Math.abs(Math.floor(seed)) % 9973) + 17;
  for (let i = 0; i < n; i++) {
    st = (st * 1103515245 + 12345) % 2147483648;
    let lane = Math.floor(st / 65536) % lanes;
    if (i >= 2 && out[i - 1] === lane && out[i - 2] === lane) lane = (lane + 1) % lanes;
    out.push(lane);
  }
  return out;
}

/** Giữ rồi thả: lực `power` (0..1, vượt 1 = căng quá). Trong vùng = 1, sát vùng = 0.5, ngoài = 0. */
export function holdQuality(power: number, center: number, width: number): number {
  const d = Math.abs(power - center);
  if (power > 1.0001) return 0;
  return d <= width / 2 ? 1 : d <= width ? 0.5 : 0;
}

/** Tích đòn: giữ `heldMs`, mỗi bậc `stepMs`; giữ quá bậc cuối `graceMs` thì nứt (0 bậc). */
export function chargeStage(heldMs: number, steps: number, stepMs: number, graceMs: number): { stage: number; cracked: boolean } {
  if (heldMs > steps * stepMs + graceMs) return { stage: 0, cracked: true };
  return { stage: Math.max(0, Math.min(steps, Math.floor(heldMs / stepMs))), cracked: false };
}

/** Lò nhiệt: càng sát vạch đỏ càng tốt, vượt vạch là 0. */
export function heatQuality(heat: number, limit: number, band: number): number {
  if (heat > limit) return 0;
  if (heat >= limit - band) return 1;
  return heat >= limit - band * 2.4 ? 0.5 : 0;
}

/** Rút kiếm: phản xạ tính từ lúc hiện tín hiệu. Bấm sớm hoặc không bấm = 0. */
export function drawQuality(reactMs: number | null, perfectMs: number): number {
  if (reactMs === null || reactMs < 0) return 0;
  return reactMs <= perfectMs ? 1 : reactMs <= perfectMs * 1.45 ? 0.5 : 0;
}

/** Giữ thăng bằng: phần thời gian nằm trong vùng. Không chạm vào = 0. */
export function balanceQuality(insideMs: number, totalMs: number, touched: boolean): number {
  if (!touched || totalMs <= 0) return 0;
  return Math.max(0, Math.min(1, (insideMs / totalMs - 0.54) / 0.33));
}

/** Kim quét: vị trí 0..1 → có nằm trong vùng không. */
export function inZone(pos: number, center: number, width: number): boolean {
  return Math.abs(pos - center) <= width / 2 + 1e-9;
}

/** Các mốc ms hai kim đồng hồ trùng nhau: kim nhanh quay `fastMs` một vòng, kim chậm `slowMs`, lệch nhau `gap` vòng lúc đầu. */
export function clockMeets(fastMs: number, slowMs: number, gap: number, count: number): number[] {
  const rel = 1 / fastMs - 1 / slowMs; // vòng / ms
  return Array.from({ length: count }, (_, i) => (gap + i) / rel);
}

/** Các mốc đỉnh sóng trong khoảng chơi. */
export function tideCrests(periodMs: number, firstMs: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => firstMs + i * periodMs);
}

/** Thời lượng chơi theo loại kỹ năng: đánh thường ngắn, chiêu cuối dài hơn. Luôn trong 0,8–2,5 giây. */
export function playMs(slotKind: string, basic: number, active: number, ultimate: number): number {
  const v = slotKind === 'basic' ? basic : slotKind === 'ultimate' ? ultimate : active;
  return Math.max(800, Math.min(2500, v));
}

/** Hạn nộp điểm cho kiểu 'during': sau nhịp cuối một chút nhưng trước hạn +90 ms của bàn chơi. */
export function duringDeadline(beats: readonly number[], perfectMs: number): number {
  return (beats[beats.length - 1] ?? 0) + Math.min(72, perfectMs);
}

/** Độ dài đúng bằng số nhịp và không có điểm lạ, dù kiểu chơi trả gì. */
export function sanitize(grades: readonly TimedHitGrade[] | undefined, n: number): TimedHitGrade[] {
  return Array.from({ length: n }, (_, i) => (grades?.[i] === 'perfect' ? 'perfect' : FLOOR_GRADE));
}

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];

export function randomDirs(n: number, rand: () => number): Dir[] {
  const out: Dir[] = [];
  for (let i = 0; i < n; i++) {
    let d = DIRS[Math.floor(rand() * 4) % 4];
    if (i && out[i - 1] === d) d = DIRS[(DIRS.indexOf(d) + 1 + Math.floor(rand() * 2)) % 4];
    out.push(d);
  }
  return out;
}

/** Đường vẽ trên lưới `cols`×`rows`: đi từ trái sang, không tự cắt, luôn trong lưới. Trả về danh sách hướng. */
export function paintPath(n: number, rows: number, rand: () => number): { start: number; dirs: Dir[] } {
  const start = Math.floor(rand() * rows) % rows;
  const dirs: Dir[] = [];
  let y = start;
  let last: Dir = 'right';
  for (let i = 0; i < n; i++) {
    const options: Dir[] = last === 'right' ? (['right', 'up', 'down'] as Dir[]).filter((d) => (d === 'up' ? y > 0 : d === 'down' ? y < rows - 1 : i > 0)) : ['right'];
    const usable = options.length ? options : (['right'] as Dir[]);
    last = usable[Math.floor(rand() * usable.length) % usable.length];
    if (last === 'up') y -= 1;
    if (last === 'down') y += 1;
    dirs.push(last);
  }
  return { start, dirs };
}
