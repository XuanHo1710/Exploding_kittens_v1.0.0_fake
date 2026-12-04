/**
 * Cảnh ra mắt và đổi pha của 7 Trùm: góc máy, tư thế, hiệu ứng và độ dài. Lớp hoạ tiết 2D ở foe-choreo-cinema-art.ts.
 * Mọi mốc là tỉ lệ 0..1 của cảnh nên đổi độ dài vẫn khớp.
 */

import { POSE_ROWS_BOSS, type BossPose, type FxCue, type PoseCell } from './battle-contracts';
import { FOE_FX_SCALE } from './foe-choreo-core';
import type { FoeFx } from './foe-choreo-fx';

/** Góc máy quanh Trùm. yaw 0 = chính diện, âm = phía đội hình (radian). height: độ cao máy; lookY: tỉ lệ chiều cao Trùm. */
export interface CinemaShot { t: number; yaw: number; dist: number; height: number; lookY: number; fov: number }
type PoseKey = readonly [t: number, pose: BossPose, from: number, to?: number];
type CueKey = readonly [t: number, fx: FoeFx, scale: number];
interface Scene { ms: number; shots: readonly CinemaShot[]; poses: readonly PoseKey[]; cues: readonly CueKey[] }
export interface BossCinemaSpec { intro: Scene; phase: Scene; last?: Scene }

const S = (t: number, yaw: number, dist: number, height: number, lookY: number, fov: number): CinemaShot => ({ t, yaw, dist, height, lookY, fov });

export const BOSS_CINEMA: Readonly<Record<string, BossCinemaSpec>> = {
  // cây già: bò theo rễ rồi ngước lên tán
  sylvan_warden: {
    intro: { ms: 3600, shots: [S(0, -0.9, 9.5, 0.35, 0.1, 46), S(0.45, -0.35, 7.4, 0.6, 0.45, 42), S(0.75, 0.15, 8, 1.1, 0.62, 40), S(1, -0.2, 11, 3, 0.45, 40)],
      poses: [[0, 'stagger', 5], [0.28, 'get_up', 0, 5], [0.6, 'roar', 0, 5], [0.9, 'roar', 5]], cues: [[0.1, 'sylvan-gather', 1.2], [0.52, 'sylvan-quake', 1]] },
    phase: { ms: 2900, shots: [S(0, 0.6, 9, 0.5, 0.2, 46), S(0.5, 0.1, 7.2, 0.9, 0.5, 40), S(1, -0.6, 9.6, 2.4, 0.5, 40)],
      poses: [[0, 'transform', 0, 5], [0.48, 'transform2', 0, 5], [0.85, 'enraged', 0, 5]], cues: [[0.02, 'sylvan-phase', 1.3], [0.66, 'sylvan-fury', 1]] },
  },
  // kỵ sĩ: lướt ngang theo thương, dừng sát mặt
  boreal_chevalier: {
    intro: { ms: 3200, shots: [S(0, -1.25, 12, 1.6, 0.4, 36), S(0.4, -0.5, 8.6, 1, 0.4, 40), S(0.7, 0.35, 6.6, 1.5, 0.58, 38), S(1, 0, 10.6, 2.8, 0.45, 40)],
      poses: [[0, 'dash', 0, 5], [0.34, 'leap', 1, 5], [0.58, 'guard', 0, 4], [0.76, 'roar', 1, 5]], cues: [[0.3, 'boreal-hoof-beat', 1.1], [0.55, 'boreal-refreeze', 1]] },
    phase: { ms: 2600, shots: [S(0, -0.8, 7, 0.8, 0.4, 44), S(0.55, 0.4, 6.8, 1.2, 0.52, 38), S(1, 0.1, 9.4, 2, 0.46, 40)],
      poses: [[0, 'transform', 0, 5], [0.55, 'transform2', 0, 5], [0.86, 'enraged', 0, 5]], cues: [[0.02, 'boreal-phase', 1.3], [0.6, 'boreal-fury', 1]] },
  },
  // bọ hung: máy quay tròn như kim đồng hồ
  chronos_khepri: {
    intro: { ms: 3800, shots: [S(0, 1.5, 10, 3.4, 0.5, 40), S(0.35, 0.75, 9, 2, 0.5, 40), S(0.7, 0, 7.6, 1.1, 0.5, 40), S(1, -0.3, 11, 2.8, 0.45, 40)],
      poses: [[0, 'special_a', 0, 5], [0.34, 'special_a2', 0, 5], [0.6, 'windup_a', 0, 5], [0.78, 'roar', 0, 5]], cues: [[0.08, 'khepri-dial', 1.4], [0.55, 'khepri-rewind', 1.1]] },
    phase: { ms: 3000, shots: [S(0, -0.6, 8.4, 1.4, 0.5, 42), S(0.5, 0.5, 8.4, 2.6, 0.5, 38), S(1, 1, 10, 1.4, 0.5, 40)],
      poses: [[0, 'transform', 0, 5], [0.5, 'transform2', 0, 5], [0.86, 'enraged', 0, 5]], cues: [[0.02, 'khepri-phase', 1.3], [0.64, 'khepri-fury', 1]] },
  },
  // rồng nước: máy sát mặt nước, trồi lên cùng nó
  leviathan_sovereign: {
    intro: { ms: 3600, shots: [S(0, -0.2, 12, 0.2, 0.05, 50), S(0.4, -0.4, 9, 0.4, 0.3, 46), S(0.62, 0.2, 7.8, 1.8, 0.75, 42), S(1, -0.1, 11.4, 3.2, 0.5, 40)],
      poses: [[0, 'special_a', 5], [0.38, 'special_a2', 0, 5], [0.62, 'roar', 0, 5], [0.92, 'roar', 5]], cues: [[0.2, 'levia-maelstrom', 1.5], [0.3, 'levia-breach', 1.1]] },
    phase: { ms: 2900, shots: [S(0, 0.2, 10, 0.3, 0.2, 50), S(0.55, -0.3, 8, 1, 0.55, 42), S(1, 0.2, 10, 2.6, 0.5, 40)],
      poses: [[0, 'transform', 0, 5], [0.52, 'transform2', 0, 5], [0.86, 'enraged', 0, 5]], cues: [[0.02, 'levia-phase', 1.3], [0.6, 'levia-fury', 1]] },
  },
  // thợ rèn: cúi sát đe rồi giật lên theo nhát búa
  vulcan_titan: {
    intro: { ms: 3400, shots: [S(0, 0.4, 5.6, 0.6, 0.18, 36), S(0.3, 0.25, 6.6, 0.8, 0.3, 40), S(0.6, -0.3, 8, 0.7, 0.6, 46), S(1, 0, 11, 3, 0.45, 40)],
      poses: [[0, 'windup_a', 0, 5], [0.28, 'slam', 2, 5], [0.5, 'windup_a', 2, 5], [0.62, 'slam', 2, 5], [0.8, 'roar', 1, 5]], cues: [[0.22, 'vulcan-hammer', 1], [0.54, 'vulcan-cataclysm', 0.8]] },
    phase: { ms: 2800, shots: [S(0, -0.5, 8, 0.5, 0.35, 46), S(0.55, 0, 6.8, 0.7, 0.6, 42), S(1, 0.4, 10, 2.2, 0.46, 40)],
      poses: [[0, 'transform', 0, 5], [0.5, 'transform2', 0, 5], [0.84, 'enraged', 0, 5]], cues: [[0.02, 'vulcan-phase', 1.3], [0.6, 'vulcan-fury', 1]] },
  },
  // nhện đêm: nhìn từ trên xuống lưới, rồi đối diện trong bóng tối
  nocturne_weaver: {
    intro: { ms: 3800, shots: [S(0, 0, 8, 7, 0.1, 40), S(0.4, -0.6, 8, 3, 0.4, 40), S(0.72, 0.1, 5.8, 1.5, 0.62, 36), S(1, 0, 10.6, 2.8, 0.46, 40)],
      poses: [[0, 'guard', 0, 5], [0.3, 'special_a', 0, 5], [0.55, 'special_a2', 0, 4], [0.76, 'roar', 0, 5]], cues: [[0.08, 'nocturne-web', 1.5], [0.5, 'nocturne-split', 1]] },
    phase: { ms: 3000, shots: [S(0, -0.9, 7.4, 2, 0.5, 40), S(0.5, 0, 6.4, 1.2, 0.6, 36), S(1, 0.8, 9.6, 2.2, 0.48, 40)],
      poses: [[0, 'transform', 0, 5], [0.5, 'transform2', 0, 5], [0.86, 'enraged', 0, 5]], cues: [[0.02, 'nocturne-phase', 1.3], [0.62, 'nocturne-fury', 1]] },
  },
  // Seraphina: máy rơi chậm từ trời sao, dừng ngang mắt
  astral_painter_seraphina: {
    intro: { ms: 4000, shots: [S(0, 0.3, 14, 6, 0.9, 34), S(0.5, -0.2, 9, 2.4, 0.62, 38), S(0.8, 0.1, 6.6, 1.7, 0.6, 36), S(1, 0, 10.8, 2.8, 0.46, 40)],
      poses: [[0, 'guard', 0, 5], [0.4, 'special_b', 0, 5], [0.66, 'special_b2', 0, 5], [0.9, 'special_b2', 5]], cues: [[0.1, 'sera-starmap', 1.5], [0.45, 'sera-breath', 1.2]] },
    phase: { ms: 3200, shots: [S(0, 0.8, 9, 1.4, 0.55, 40), S(0.5, 0, 7, 1.6, 0.58, 36), S(1, -0.7, 9.6, 2.2, 0.5, 40)],
      poses: [[0, 'transform', 0, 5], [0.5, 'transform2', 0, 5], [0.86, 'enraged', 0, 5]], cues: [[0.02, 'sera-phase', 1.3], [0.62, 'sera-fury', 1]] },
    // pha cuối "Một mình": chậm, lặng, không gầm
    last: { ms: 4000, shots: [S(0, 0, 13, 3, 0.4, 40), S(0.5, 0.05, 9, 1.8, 0.5, 36), S(1, 0, 7.4, 1.6, 0.56, 34)],
      poses: [[0, 'stagger', 0, 5], [0.4, 'get_up', 0, 5], [0.78, 'guard', 0, 4]], cues: [[0.3, 'sera-breath', 1.1]] },
  },
};

const LAST_PHASE = 4;
export function bossScene(templateId: string, kind: 'intro' | 'phase', phase = 1): Scene | undefined {
  const b = BOSS_CINEMA[templateId];
  if (!b) return undefined;
  return kind === 'intro' ? b.intro : phase >= LAST_PHASE && b.last ? b.last : b.phase;
}

/** Độ dài nên dùng cho cảnh (2–4 giây). */
export const bossCinemaMs = (templateId: string, kind: 'intro' | 'phase', phase = 1): number | undefined => bossScene(templateId, kind, phase)?.ms;

/** Góc máy tại thời điểm t01 (0..1). Trả undefined nếu không phải Trùm lớn. */
export function bossCinemaCamera(templateId: string, kind: 'intro' | 'phase', phase: number, t01: number): Omit<CinemaShot, 't'> | undefined {
  const shots = bossScene(templateId, kind, phase)?.shots;
  if (!shots) return undefined;
  let i = 0;
  while (i < shots.length - 2 && shots[i + 1].t <= t01) i++;
  const p = shots[i], q = shots[i + 1];
  const u = Math.max(0, Math.min(1, (t01 - p.t) / (q.t - p.t)));
  const k = u * u * (3 - 2 * u), m = (a: number, b: number) => a + (b - a) * k;
  return { yaw: m(p.yaw, q.yaw), dist: m(p.dist, q.dist), height: m(p.height, q.height), lookY: m(p.lookY, q.lookY), fov: m(p.fov, q.fov) };
}

/** Khung sprite của Trùm trong cảnh. */
export function bossCinemaCell(templateId: string, kind: 'intro' | 'phase', phase: number, t01: number): PoseCell | undefined {
  const poses = bossScene(templateId, kind, phase)?.poses;
  if (!poses) return undefined;
  let i = 0;
  while (i < poses.length - 1 && poses[i + 1][0] <= t01) i++;
  const [t, pose, from, to = from] = poses[i], end = poses[i + 1]?.[0] ?? 1;
  const n = Math.abs(to - from) + 1, k = Math.max(0, Math.min(0.999, (t01 - t) / Math.max(0.01, end - t)));
  return { sheet: 'battle2', row: POSE_ROWS_BOSS.indexOf(pose), frame: from + Math.sign(to - from) * Math.floor(k * n) };
}

/** Hiệu ứng của cảnh, phát một lần khi cảnh bắt đầu (delayMs tính sẵn). */
export function bossCinemaCues(templateId: string, kind: 'intro' | 'phase', phase = 1): readonly FxCue[] {
  const s = bossScene(templateId, kind, phase);
  return (s?.cues ?? []).map(([t, fx, scale]): FxCue => ({
    fx: `astral-bosses/${fx}`, at: 'actor', delayMs: Math.round(t * s!.ms), scale: FOE_FX_SCALE * scale, priority: 2,
    ...(/-(dial|web|starmap|maelstrom)$/.test(fx) ? { flat: true } : {}),
  }));
}

const PREFIX: Readonly<Record<string, string>> = {
  sylvan_warden: 'sylvan', boreal_chevalier: 'boreal', chronos_khepri: 'khepri', leviathan_sovereign: 'levia',
  vulcan_titan: 'vulcan', nocturne_weaver: 'nocturne', astral_painter_seraphina: 'sera',
};

/** Hiệu ứng khi Trùm nổi giận hoặc gục. */
export function bossMomentCues(templateId: string, moment: 'fury' | 'death'): readonly FxCue[] {
  const k = PREFIX[templateId];
  return k ? [{ fx: `astral-bosses/${k}-${moment}`, at: 'actor', scale: FOE_FX_SCALE * 1.2, priority: 2 }] : [];
}
