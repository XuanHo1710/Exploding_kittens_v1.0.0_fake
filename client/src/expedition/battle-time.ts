/**
 * Đồng hồ hình ảnh của đòn đánh: khung dừng khi trúng đòn và làm chậm ngắn khi Đỡ hoàn hảo.
 * Chỉ bẻ cong thời gian VẼ tư thế. Nhịp bấm, cửa sổ Đỡ / Né và engine vẫn theo giờ thật, và hình luôn đuổi kịp trước nhịp kế.
 */

import type { BattleVisualState } from './battleRenderer';

/** Đỡ lệch nhịp không quá mức này là hoàn hảo (khớp PERFECT_PARRY_MS của ExpeditionBoard). */
export const PERFECT_PARRY_MS = 55;

export function isPerfectResponse(vis: BattleVisualState): boolean {
  const r = vis.response;
  const m = vis.motion;
  if (!r || !m || !r.landed || r.row !== 3) return false;
  for (const beat of m.beats) if (Math.abs(m.startMs + beat - (r.at - 16)) <= PERFECT_PARRY_MS + 4) return true;
  return false;
}

/** Nhịp gần `at` nhất đã được Đỡ / Né chưa? */
export function beatAnswered(vis: BattleVisualState, beatAt: number): boolean {
  const r = vis.response;
  return Boolean(r && r.landed && Math.abs(r.at - beatAt) < 215);
}

export function warpMotionTime(vis: BattleVisualState, now: number, enabled: boolean): number {
  const m = vis.motion;
  if (!enabled || !m) return now;
  const hero = Boolean(m.skillId);
  const r = vis.response;
  // làm chậm khi đỡ hoàn hảo
  if (r && !hero && now >= r.at && now - r.at < 620 && isPerfectResponse(vis)) {
    let next = Infinity;
    for (const b of m.beats) if (m.startMs + b > r.at + 60) next = Math.min(next, m.startMs + b);
    const span = Math.min(560, next - 170 - r.at);
    if (span > 180 && now < r.at + span) return bend(r.at, now, span * 0.45, span, 0.16);
  }
  for (let i = 0; i < m.beats.length; i++) {
    const b = m.startMs + m.beats[i];
    if (now < b) break;
    const last = i === m.beats.length - 1;
    const gap = last ? 900 : m.beats[i + 1] - m.beats[i];
    const hold = Math.min(hero ? (last ? 105 : 62) : last ? 70 : 46, gap * 0.22);
    const span = Math.min(hold * 3.2, gap * 0.6);
    if (now < b + span) return bend(b, now, hold, span, 0.05);
  }
  return now;
}

/** Từ t0: chậm lại `rate` trong `hold` ms rồi chạy nhanh để bắt kịp giờ thật ở t0 + span. */
function bend(t0: number, now: number, hold: number, span: number, rate: number): number {
  const dt = now - t0;
  if (dt < hold) return t0 + dt * rate;
  const held = hold * rate;
  return t0 + held + (dt - hold) * ((span - held) / (span - hold));
}
