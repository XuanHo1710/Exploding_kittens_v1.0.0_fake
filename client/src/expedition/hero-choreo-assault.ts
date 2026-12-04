/**
 * Loạn Đả của 13 Anh Hùng: ba nhát nhẹ, một nhát nặng, một chiêu kết.
 *
 * Mỗi nhát ghi gọn: thời lượng, mốc chạm, tư thế từng nhát và dãy khoá chuyển động
 * [k, tới trước, độ cao, chúi người, độ dãn, vòng xoay, lệch sâu]. k = 0..1 trong nhát.
 * Hiệu ứng trúng gọi lúc chạm và bỏ qua quãng lấy đà của nó, để vung trượt thì không hiện vết chém trên địch.
 * Vết vung (kho hiệu ứng gốc, đổi màu theo người) nằm ở chỗ người đánh, nên vung trượt vẫn thấy.
 */

import type { FxCue, HeroPose, PoseCell } from './battle-contracts';
import { cell2, hitFrames, ROW } from './hero-choreo-cells';
import { cuesCalm, FX_HIT, HERO_SIDE, heroShort, heroWeight, sideCue } from './hero-choreo-cues';

/** Trùng hình dạng với `AssaultMoveChoreo` bên battle-realtime.ts (không import để khỏi vòng phụ thuộc). */
export interface AssaultMove {
  ms: number;
  hitAt: readonly number[];
  reach: number;
  recoil: number;
  hitStopMs: number;
  pose(k: number, dir: number): { sx: number; sy: number; lift: number; tilt: number; push: number; spin: number; side: number };
  cell(k: number): PoseCell;
  frame(k: number): { row: number; frame: number };
  swing(): FxCue[];
  hit(i: number): FxCue[];
}
export interface AssaultSet { light: readonly AssaultMove[]; heavy: AssaultMove; finisher: AssaultMove }

type K = readonly [k: number, push: number, lift: number, tilt: number, stretch: number, spin: number, side: number];
/** Hiệu ứng của nhát `i` (trong `n` nhát): tên, cỡ, và tuỳ chọn. */
type Fx = readonly [name: string, scale: number, opt?: Omit<Partial<FxCue>, 'fx' | 'at'> & { mark?: number; mid?: boolean }];

interface Raw { ms: number; at: readonly number[]; beats: string; keys: readonly K[]; fx: readonly Fx[]; reach?: number }
type Kind = 'light' | 'heavy' | 'finisher';

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function cellAt(list: readonly { wind: HeroPose; hit: HeroPose }[], at: readonly number[], ms: number, k: number): PoseCell {
  const t = clamp01(k) * ms;
  const n = at.length;
  // điểm đổi nhát: 45% quãng giữa hai lần chạm
  const pre = (i: number) => (i ? at[i] - (at[i] - at[i - 1]) * 0.55 : 0);
  let i = 0;
  while (i < n - 1 && t >= pre(i + 1)) i++;
  const b = list[Math.min(i, list.length - 1)];
  const [h0, h1] = hitFrames(b.hit);
  const swing = Math.min(46, (at[i] - pre(i)) * 0.35);
  if (t < at[i] - swing) return cell2(b.wind, ((t - pre(i)) / Math.max(1, at[i] - swing - pre(i))) * hitFrames(b.wind)[0]);
  const next = i < n - 1 ? pre(i + 1) : ms;
  const hold = Math.min(110, (next - at[i]) * 0.5);
  if (t < at[i] + 22) return cell2(b.hit, h0);
  if (t < at[i] + hold) return cell2(b.hit, h1);
  return cell2(b.hit, h1 + 1 + ((t - at[i] - hold) / Math.max(1, next - at[i] - hold)) * (5 - h1));
}

function poseAt(keys: readonly K[], k: number, dir: number, calm: boolean) {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= k) i++;
  const p = keys[i];
  const q = keys[Math.min(keys.length - 1, i + 1)];
  const u = q[0] > p[0] ? clamp01((k - p[0]) / (q[0] - p[0])) : 0;
  const e = u * u * (3 - 2 * u);
  const mix = (n: number) => p[n] + (q[n] - p[n]) * e;
  const soft = calm ? 0.35 : 1;
  const s = mix(4) * soft;
  return { sx: 1 + s, sy: 1 - s * 0.75, lift: Math.max(0, mix(2) * soft), tilt: -dir * mix(3) * soft, push: mix(1) * soft, spin: calm ? 0 : mix(5), side: mix(6) * soft };
}

function build(heroId: string, kind: Kind, raw: Raw): AssaultMove {
  const beats = raw.beats.split(' ').map((tok) => {
    const [a, b = a] = tok.split('>');
    if (!(a in ROW) || !(b in ROW)) throw new Error(`tư thế lạ: ${tok}`);
    return { wind: a as HeroPose, hit: b as HeroPose };
  });
  const keys: readonly K[] = [[0, 0, 0, 0, 0, 0, 0], ...raw.keys, [1, 0, 0, 0, 0, Math.round(raw.keys.length ? raw.keys[raw.keys.length - 1][5] : 0), 0]];
  const w = heroWeight(heroId);
  const who = heroShort(heroId)!;
  const side = HERO_SIDE[heroId];
  return {
    ms: raw.ms, hitAt: raw.at, reach: raw.reach ?? 0.6,
    recoil: Math.round((kind === 'light' ? w * 0.7 : kind === 'heavy' ? w * 1.5 : w * 1.2) * 100) / 100,
    hitStopMs: Math.round((kind === 'light' ? 24 : kind === 'heavy' ? 52 : 46) + w * (kind === 'light' ? 50 : 110)),
    pose: (k, dir) => poseAt(keys, k, dir, cuesCalm()),
    cell: (k) => cellAt(beats, raw.at, raw.ms, k),
    frame: (k) => ({ row: 1, frame: Math.max(0, Math.min(5, cellAt(beats, raw.at, raw.ms, k).frame)) }),
    swing: () => {
      if (cuesCalm()) return [];
      const rate = kind === 'light' ? 1.5 : 1.15;
      const first = kind === 'finisher' ? raw.at[raw.at.length - 1] : raw.at[0];
      const arc = sideCue(side.swing, 'actor', first, { rate, scale: kind === 'light' ? 0.75 : kind === 'heavy' ? 1 : 1.2, flip: false });
      return kind === 'finisher' ? [{ fx: `astral-heroes/${who}-boon`, at: 'actor', scale: 0.75, rate: 1.5, priority: 0 }, arc] : [arc];
    },
    hit: (i) => {
      const last = i === raw.at.length - 1;
      const spec = raw.fx[last ? raw.fx.length - 1 : Math.min(i, raw.fx.length - 1)];
      const { mark, mid, ...opt } = spec[2] ?? {};
      const calm = cuesCalm();
      if (calm && !last) return [];
      const rate = opt.rate ?? (kind === 'light' ? 1.4 : kind === 'heavy' ? 1.15 : last ? 1.05 : 1.4);
      const lead = Math.max(0, (mark ?? FX_HIT[spec[0]] ?? 0) - 34);
      const main: FxCue = { fx: `astral-heroes/${spec[0]}`, at: mid ? 'ground_target' : 'target', delayMs: -Math.round(lead / rate), priority: kind === 'finisher' && last ? 2 : kind === 'light' ? 0 : 1, ...opt, rate, scale: calm ? Math.min(0.8, spec[1]) : spec[1] };
      if (calm) return [main];
      const extra: FxCue[] = [sideCue(side.spark, 'target', 0, { scale: kind === 'light' ? 0.65 : 0.85, angle: 0.3 * (i % 2 ? -1 : 1) })];
      if (kind !== 'light' && last) extra.push({ ...sideCue(side.ground, 'ground_target', 0, { scale: kind === 'finisher' ? 1.1 : 0.8 }) });
      return [main, ...extra];
    },
  };
}

const set = (heroId: string, light: readonly Raw[], heavy: Raw, finisher: Raw): AssaultSet => ({
  light: light.map((m) => build(heroId, 'light', m)), heavy: build(heroId, 'heavy', heavy), finisher: build(heroId, 'finisher', finisher),
});

export const HERO_ASSAULT: Readonly<Record<string, AssaultSet>> = {
  // Miran: ba mũi đâm thấp đổi bên, xoáy gió, rồi một tràng kiếm
  gustave_blade: set('gustave_blade', [
    { ms: 240, at: [100], beats: 'attack_b', keys: [[0.2, -0.15, 0, -0.1, -0.06, 0, 0.1], [0.42, 0.5, 0, 0.2, 0.22, 0, 0], [0.7, 0.3, 0, 0.1, 0.08, 0, 0]], fx: [['miran-rapier', 0.8, { angle: 0.1 }]] },
    { ms: 240, at: [100], beats: 'attack_c', keys: [[0.2, -0.1, 0, -0.12, -0.06, 0, -0.25], [0.42, 0.5, 0, 0.16, 0.24, 0, -0.1], [0.7, 0.3, 0, 0.08, 0.1, 0, 0]], fx: [['miran-rapier', 0.8, { angle: -0.22, flip: true }]] },
    { ms: 360, at: [130, 230], beats: 'dash>attack_b dash>attack_c', keys: [[0.18, -0.3, 0, -0.14, -0.1, 0, 0.2], [0.36, 0.5, 0, 0.26, 0.28, 0, 0.2], [0.5, 0.2, 0.1, 0, 0.1, 0, -0.1], [0.64, 0.75, 0, 0.3, 0.32, 0, -0.1]], fx: [['miran-rapier', 0.85], ['miran-rapier', 1.05, { angle: -0.14 }]] },
  ], { ms: 600, at: [310], beats: 'roll>heavy', keys: [[0.2, -0.5, 0, -0.2, -0.16, 0, 0], [0.4, 0.1, 0.5, 0.2, 0.1, 1, 0], [0.52, 0.9, 0.1, 0.34, 0.34, 1, 0], [0.75, 0.6, 0, 0.1, 0.1, 1, 0]], fx: [['miran-gale', 0.95]] },
  { ms: 1120, at: [320, 480, 640, 900], beats: 'attack_b attack_c dash>attack_b jump>heavy', keys: [[0.14, -0.5, 0, -0.2, -0.18, 0, 0], [0.28, 0.6, 0, 0.26, 0.28, 0, 0.3], [0.43, 0.6, 0, 0.26, 0.28, 0, -0.3], [0.57, 0.7, 0, 0.28, 0.3, 0, 0.2], [0.7, -0.2, 1.1, -0.2, 0.1, 1, 0], [0.8, 0.9, 0, 0.42, 0.36, 1, 0]], fx: [['miran-rapier', 0.9, { angle: 0.3 }], ['miran-rapier', 0.95, { angle: -0.3 }], ['miran-rapier', 1], ['miran-gale', 1.3, { mark: 500 }]] }),
  // Karen: xoay mũi chân, quệt màu
  celine_prism: set('celine_prism', [
    { ms: 270, at: [120], beats: 'attack_b', keys: [[0.2, -0.1, 0.06, -0.16, -0.04, 0, 0], [0.44, 0.35, 0.04, 0.22, 0.14, 0.5, 0], [0.7, 0.2, 0.06, 0.1, 0.04, 1, 0]], fx: [['karen-stroke', 0.7, { angle: 0.12 }]] },
    { ms: 280, at: [120], beats: 'attack_c', keys: [[0.2, 0, 0.1, 0.14, 0, 0, 0.3], [0.44, 0.35, 0.06, -0.2, 0.16, -0.5, 0], [0.7, 0.2, 0.04, -0.1, 0.04, -1, 0]], fx: [['karen-stroke', 0.7, { angle: -0.2, flip: true }]] },
    { ms: 380, at: [140, 240], beats: 'dodge_side>attack_b attack_c', keys: [[0.2, -0.2, 0.2, -0.2, -0.06, 0, -0.3], [0.37, 0.4, 0.1, 0.2, 0.16, 1, 0], [0.5, 0.2, 0.2, 0, 0, 1.5, 0.2], [0.63, 0.5, 0, 0.28, 0.2, 2, 0]], fx: [['karen-stroke', 0.75], ['karen-splash', 0.6]] },
  ], { ms: 640, at: [340], beats: 'cast_b>heavy', keys: [[0.25, -0.3, 0.3, -0.3, -0.1, 0.5, 0], [0.45, 0.2, 0.5, 0.1, 0, 1, 0], [0.53, 0.7, 0, 0.4, 0.26, 1, 0], [0.75, 0.5, 0, 0.16, 0.08, 1, 0]], fx: [['karen-seal', 0.85]] },
  { ms: 1140, at: [340, 600, 900], beats: 'attack_b attack_c jump>air_attack', keys: [[0.15, -0.3, 0.1, -0.2, -0.1, 0, 0], [0.3, 0.5, 0.1, 0.24, 0.18, 1, 0.3], [0.42, 0, 0.2, 0, 0, 1.5, -0.2], [0.53, 0.5, 0.1, 0.24, 0.18, 2, -0.3], [0.68, -0.1, 1.2, -0.2, 0.06, 3, 0], [0.79, 0.8, 0, 0.4, 0.3, 3, 0]], fx: [['karen-stroke', 0.9, { angle: 0.3 }], ['karen-stroke', 0.95, { angle: -0.3, flip: true }], ['karen-splash', 1.05]] }),
  // Park: húc khiên, nện búa, dậm đất
  bastian_aegis: set('bastian_aegis', [
    { ms: 340, at: [160], beats: 'guard>attack_b', keys: [[0.25, -0.25, 0, -0.12, -0.1, 0, 0], [0.47, 0.5, 0, 0.18, 0.2, 0, 0], [0.75, 0.4, 0, 0.06, 0.06, 0, 0]], fx: [['park-bash', 0.8]] },
    { ms: 360, at: [170], beats: 'attack_c', keys: [[0.25, -0.1, 0.1, -0.24, -0.08, 0, 0], [0.47, 0.5, 0, 0.26, 0.2, 0, 0], [0.75, 0.4, 0, 0.1, 0.06, 0, 0]], fx: [['park-bash', 0.85, { flip: true }]] },
    { ms: 470, at: [190, 330], beats: 'guard attack_b>heavy', keys: [[0.2, -0.3, 0, -0.1, -0.1, 0, 0], [0.4, 0.6, 0, 0.16, 0.2, 0, 0], [0.55, 0.3, 0.5, -0.2, -0.12, 0, 0], [0.7, 0.6, 0, 0.34, 0.3, 0, 0]], fx: [['park-bash', 0.85], ['park-quake', 0.5, { mid: true }]] },
  ], { ms: 820, at: [470], beats: 'jump>heavy', keys: [[0.2, -0.3, 0, -0.1, 0.14, 0, 0], [0.42, 0.1, 1.2, -0.3, -0.16, 0, 0], [0.57, 0.6, 0, 0.4, 0.4, 0, 0], [0.8, 0.5, 0, 0.12, 0.14, 0, 0]], fx: [['park-anvil', 0.85]] },
  { ms: 1260, at: [360, 620, 960], beats: 'guard>attack_b attack_c jump>heavy', keys: [[0.16, -0.5, 0, -0.16, -0.12, 0, 0], [0.29, 0.7, 0, 0.22, 0.26, 0, 0], [0.4, 0.3, 0, -0.24, -0.08, 0, 0], [0.49, 0.7, 0, 0.3, 0.26, 0, 0], [0.66, 0, 1.7, -0.36, -0.2, 0, 0], [0.76, 0.6, 0, 0.5, 0.5, 0, 0], [0.9, 0.5, 0, 0.14, 0.2, 0, 0]], fx: [['park-bash', 0.95], ['park-bash', 1, { flip: true }], ['park-anvil', 1.15]] }),
  // Se Ok: quật cánh cung, lùi bước bắn sát
  lyra_frostbow: set('lyra_frostbow', [
    { ms: 270, at: [115], beats: 'attack_b', keys: [[0.22, -0.2, 0, -0.1, -0.06, 0, 0], [0.43, 0.25, 0, 0.1, 0.1, 0, 0], [0.7, -0.15, 0, -0.1, 0.04, 0, 0]], fx: [['seok-arrow', 0.75]], reach: 0.8 },
    { ms: 270, at: [115], beats: 'dodge_side>attack_c', keys: [[0.22, -0.1, 0.08, 0.1, -0.04, 0, 0.4], [0.43, 0.2, 0, -0.14, 0.12, 0, 0.2], [0.7, -0.2, 0, 0, 0.04, 0, 0]], fx: [['seok-arrow', 0.75, { angle: 0.2 }]], reach: 0.8 },
    { ms: 370, at: [130, 235], beats: 'attack_b roll>attack_c', keys: [[0.18, -0.3, 0, -0.1, -0.08, 0, -0.2], [0.35, 0.2, 0, 0.1, 0.12, 0, -0.2], [0.5, -0.3, 0.3, -0.2, 0, 1, 0], [0.64, 0.15, 0.1, 0.1, 0.14, 1, 0]], fx: [['seok-arrow', 0.8, { angle: -0.16 }], ['seok-arrow', 1]], reach: 0.8 },
  ], { ms: 660, at: [360], beats: 'heavy', keys: [[0.2, -0.5, 0, -0.16, 0.06, 0, 0], [0.5, -0.65, 0, -0.22, 0.1, 0, 0], [0.56, -0.2, 0, 0.12, 0.2, 0, 0], [0.8, -0.4, 0, -0.04, 0.04, 0, 0]], fx: [['seok-icicles', 0.8]], reach: 0.8 },
  { ms: 1180, at: [320, 500, 900], beats: 'attack_b attack_c jump>air_attack', keys: [[0.14, -0.3, 0, -0.1, -0.1, 0, 0], [0.27, 0.2, 0, 0.1, 0.14, 0, 0.3], [0.42, 0.2, 0, 0.1, 0.14, 0, -0.3], [0.58, -0.8, 1.2, -0.3, 0.06, 1, 0], [0.74, -0.8, 1.4, -0.36, 0, 1, 0], [0.77, -0.6, 1.3, 0.1, 0.16, 1, 0]], fx: [['seok-arrow', 0.95, { angle: 0.2 }], ['seok-arrow', 1, { angle: -0.2 }], ['seok-icicles', 1.15, { mark: 660 }]], reach: 0.8 }),
  // Kai: đao đôi xoay tròn, không đứng yên
  kestrel_dune: set('kestrel_dune', [
    { ms: 210, at: [85], beats: 'attack_b', keys: [[0.2, 0, 0, -0.1, -0.04, 0, 0.3], [0.42, 0.45, 0, 0.18, 0.16, 0.5, 0], [0.75, 0.3, 0, 0, 0.06, 1, -0.1]], fx: [['kai-blades', 0.75, { angle: 0.3 }]] },
    { ms: 210, at: [85], beats: 'dodge_side>attack_c', keys: [[0.2, 0.1, 0.06, 0.1, -0.04, 0, -0.35], [0.42, 0.45, 0, -0.18, 0.16, -0.5, 0], [0.75, 0.3, 0, 0, 0.06, -1, 0.1]], fx: [['kai-blades', 0.75, { angle: -0.3, flip: true }]] },
    { ms: 360, at: [110, 200], beats: 'roll>attack_b roll>attack_c', keys: [[0.16, -0.1, 0.2, 0, -0.08, 0, 0.3], [0.31, 0.5, 0.1, 0.2, 0.2, 1, 0.3], [0.44, 0.4, 0.2, 0, 0.06, 1.5, 0], [0.56, 0.6, 0, 0.24, 0.24, 2, -0.3]], fx: [['kai-blades', 0.8], ['kai-blades', 0.95, { angle: 0.6, flip: true }]] },
  ], { ms: 560, at: [290], beats: 'roll>heavy', keys: [[0.2, -0.3, 0, -0.14, -0.12, 0, 0.4], [0.4, 0.2, 0.7, 0.1, 0, 1, 0.2], [0.52, 0.7, 0.1, 0.34, 0.28, 2, 0], [0.8, 0.5, 0, 0.1, 0.1, 2, 0]], fx: [['kai-flurry', 0.8, { mark: 620 }]] },
  { ms: 1080, at: [240, 360, 480, 600, 860], beats: 'attack_b attack_c roll>attack_b dodge_side>attack_c jump>heavy', keys: [[0.12, -0.2, 0, -0.1, -0.1, 0, 0], [0.22, 0.5, 0, 0.2, 0.2, 0, 0.5], [0.33, 0.6, 0.1, 0.2, 0.2, 1, -0.5], [0.44, 0.5, 0, 0.2, 0.2, 2, 0.5], [0.55, 0.6, 0.1, 0.2, 0.2, 3, -0.5], [0.7, 0, 1.4, -0.2, 0, 4, 0], [0.8, 0.8, 0, 0.4, 0.36, 5, 0]], fx: [['kai-blades', 0.8], ['kai-blades', 0.8, { flip: true }], ['kai-blades', 0.85, { angle: 0.5 }], ['kai-blades', 0.85, { angle: -0.5, flip: true }], ['kai-flurry', 1.15, { mark: 620 }]] }),
  // Nerio: vẫy nước như kéo vĩ
  nereus_tide: set('nereus_tide', [
    { ms: 280, at: [125], beats: 'attack_b', keys: [[0.22, -0.2, 0.1, -0.12, 0, 0, 0], [0.45, 0.3, 0.04, 0.14, 0.1, 0, 0], [0.75, 0.1, 0.08, 0, 0.04, 0, 0]], fx: [['nerio-bubble', 0.65]] },
    { ms: 280, at: [125], beats: 'attack_c', keys: [[0.22, -0.1, 0.16, 0.14, 0, 0, -0.2], [0.45, 0.3, 0.06, -0.14, 0.1, 0, 0], [0.75, 0.1, 0.1, 0, 0.04, 0, 0]], fx: [['nerio-bubble', 0.65, { flip: true }]] },
    { ms: 380, at: [150, 250], beats: 'cast_b attack_b', keys: [[0.2, -0.3, 0.2, -0.2, 0, 0, 0.2], [0.4, 0.3, 0.1, 0.18, 0.12, 0, 0.2], [0.52, 0, 0.3, 0, 0, 0.5, 0], [0.66, 0.4, 0, 0.22, 0.16, 1, 0]], fx: [['nerio-bubble', 0.7], ['nerio-coral', 0.55]] },
  ], { ms: 680, at: [370], beats: 'cast_b>heavy', keys: [[0.25, -0.5, 0.3, -0.26, 0, 0, 0], [0.45, -0.1, 0.6, -0.1, -0.06, 0, 0], [0.55, 0.6, 0, 0.3, 0.22, 0, 0], [0.8, 0.3, 0.1, 0.1, 0.06, 0, 0]], fx: [['nerio-tide', 0.6]] },
  { ms: 1200, at: [360, 620, 920], beats: 'attack_b attack_c jump>air_attack', keys: [[0.15, -0.4, 0.2, -0.2, 0, 0, 0], [0.3, 0.3, 0.1, 0.2, 0.14, 0, 0.3], [0.42, -0.2, 0.3, 0, 0, 0, 0], [0.52, 0.3, 0.1, 0.2, 0.14, 0, -0.3], [0.66, -0.3, 1.2, -0.3, -0.04, 0, 0], [0.77, 0.4, 0.4, 0.3, 0.2, 1, 0]], fx: [['nerio-bubble', 0.9], ['nerio-bubble', 0.95, { flip: true }], ['nerio-coral', 1.1]] }),
  // Corvin: tan vào bóng, móc liềm từ sau
  corvus_night: set('corvus_night', [
    { ms: 260, at: [115], beats: 'attack_b', keys: [[0.22, -0.1, 0, -0.14, -0.1, 0, -0.4], [0.44, 0.5, 0, 0.22, 0.2, 0, 0], [0.75, 0.3, 0, 0, 0.06, 0, 0.1]], fx: [['corvin-scythe', 0.75]] },
    { ms: 260, at: [115], beats: 'attack_c', keys: [[0.22, 0.2, 0, 0.2, -0.1, 0, 0.4], [0.44, 0.5, 0, -0.22, 0.2, 0, 0], [0.75, 0.3, 0, 0, 0.06, 0, -0.1]], fx: [['corvin-scythe', 0.75, { flip: true }]] },
    { ms: 380, at: [150, 250], beats: 'roll>attack_b roll>attack_c', keys: [[0.2, -0.3, 0, -0.1, -0.2, 0, -0.5], [0.4, 0.5, 0.1, 0.26, 0.2, 0, 0], [0.52, 1.1, 0.1, 0, -0.2, 0.5, 0.3], [0.66, 0.4, 0, -0.26, 0.24, 1, 0]], fx: [['corvin-scythe', 0.8], ['corvin-scythe', 0.95, { flip: true, angle: 0.3 }]] },
  ], { ms: 640, at: [350], beats: 'dodge_side>heavy', keys: [[0.2, -0.5, 0, -0.2, -0.2, 0, -0.3], [0.42, 0.9, 0.3, 0, -0.1, 0.5, 0.3], [0.55, 0.5, 0, 0.36, 0.28, 1, 0], [0.8, 0.4, 0, 0.1, 0.08, 1, 0]], fx: [['corvin-reap', 0.6]] },
  { ms: 1160, at: [320, 560, 880], beats: 'attack_b attack_c jump>heavy', keys: [[0.14, -0.4, 0, -0.1, -0.24, 0, -0.5], [0.28, 0.5, 0, 0.26, 0.2, 0, 0], [0.38, 1.2, 0.1, 0, -0.24, 0.5, 0.5], [0.48, 0.5, 0, -0.26, 0.2, 1, 0], [0.64, 0.3, 1.4, -0.2, -0.1, 1, 0], [0.76, 0.6, 0, 0.44, 0.34, 2, 0]], fx: [['corvin-scythe', 0.95], ['corvin-scythe', 1, { flip: true }], ['corvin-mark', 1.1]] }),
  // Rhea: lao thẳng, nhảy cắm
  ignis_valkyrie: set('ignis_valkyrie', [
    { ms: 280, at: [120], beats: 'attack_b', keys: [[0.22, -0.4, 0, -0.1, -0.1, 0, 0], [0.43, 0.7, 0, 0.2, 0.26, 0, 0], [0.7, 0.4, 0, 0.1, 0.08, 0, 0]], fx: [['rhea-thrust', 0.8]] },
    { ms: 280, at: [120], beats: 'dash>attack_c', keys: [[0.22, -0.4, 0, -0.14, -0.1, 0, 0.2], [0.43, 0.7, 0.1, 0.26, 0.26, 0, 0], [0.7, 0.4, 0, 0.1, 0.08, 0, 0]], fx: [['rhea-thrust', 0.85, { angle: -0.24 }]] },
    { ms: 420, at: [170, 290], beats: 'attack_b jump>air_attack', keys: [[0.2, -0.3, 0, -0.1, -0.1, 0, 0], [0.4, 0.6, 0, 0.2, 0.24, 0, 0], [0.55, 0.2, 0.9, -0.2, -0.06, 0, 0], [0.69, 0.6, 0, 0.44, 0.26, 0, 0]], fx: [['rhea-thrust', 0.85], ['rhea-thrust', 1.05, { angle: 0.7 }]] },
  ], { ms: 700, at: [400], beats: 'jump>heavy', keys: [[0.16, -0.4, 0, -0.1, 0.12, 0, 0], [0.4, 0, 1.9, -0.3, -0.1, 0, 0], [0.57, 0.7, 0, 0.5, 0.34, 0, 0], [0.8, 0.5, 0, 0.14, 0.12, 0, 0]], fx: [['rhea-dive', 0.8]] },
  { ms: 1180, at: [300, 520, 900], beats: 'attack_b dash>attack_c jump>heavy', keys: [[0.14, -0.6, 0, -0.16, -0.14, 0, 0], [0.26, 0.8, 0, 0.26, 0.3, 0, 0], [0.36, -0.4, 0.1, -0.1, -0.1, 0, 0], [0.44, 0.8, 0, 0.26, 0.3, 0, 0], [0.64, 0, 2.6, -0.36, -0.1, 1, 0], [0.76, 0.8, 0, 0.56, 0.4, 1, 0], [0.9, 0.6, 0, 0.16, 0.16, 1, 0]], fx: [['rhea-thrust', 0.95, { angle: 0.15 }], ['rhea-thrust', 1, { angle: -0.15 }], ['rhea-dive', 1.15]] }),
  // Mara: roi nước từ xa
  marina_abyss: set('marina_abyss', [
    { ms: 270, at: [120], beats: 'attack_b', keys: [[0.22, -0.2, 0, -0.22, 0, 0, 0], [0.44, 0.2, 0, 0.18, 0.1, 0, 0], [0.75, 0, 0, 0, 0.04, 0, 0]], fx: [['mara-whip', 0.8]], reach: 0.8 },
    { ms: 270, at: [120], beats: 'attack_c', keys: [[0.22, -0.1, 0.06, 0.18, 0, 0, 0.2], [0.44, 0.2, 0, -0.2, 0.1, 0.5, 0], [0.75, 0, 0, 0, 0.04, 1, 0]], fx: [['mara-whip', 0.8, { flip: true }]], reach: 0.8 },
    { ms: 380, at: [150, 250], beats: 'dodge_side>attack_b attack_c', keys: [[0.2, -0.3, 0.1, -0.2, 0, 0, -0.3], [0.4, 0.2, 0, 0.2, 0.12, 0, -0.2], [0.52, 0, 0.2, 0, 0, 0.5, 0], [0.66, 0.3, 0, 0.24, 0.16, 1, 0]], fx: [['mara-whip', 0.8, { angle: 0.25 }], ['mara-whip', 1, { angle: -0.2, flip: true }]], reach: 0.8 },
  ], { ms: 660, at: [350], beats: 'cast_b>heavy', keys: [[0.25, -0.4, 0, -0.3, 0, 0, 0], [0.45, -0.2, 0.2, -0.34, 0, 0, 0], [0.53, 0.5, 0, 0.36, 0.22, 0, 0], [0.8, 0.2, 0, 0.1, 0.06, 0, 0]], fx: [['mara-geyser', 0.7]], reach: 0.8 },
  { ms: 1200, at: [340, 600, 920], beats: 'attack_b attack_c jump>heavy', keys: [[0.15, -0.4, 0, -0.24, 0, 0, 0], [0.28, 0.3, 0, 0.22, 0.14, 0, 0.3], [0.4, -0.2, 0.1, 0, 0, 0.5, 0], [0.5, 0.3, 0, 0.22, 0.14, 1, -0.3], [0.66, -0.3, 0.9, -0.4, -0.04, 1, 0], [0.77, 0.5, 0, 0.42, 0.28, 1, 0]], fx: [['mara-whip', 0.95, { angle: 0.2 }], ['mara-whip', 1, { angle: -0.2, flip: true }], ['mara-geyser', 1.1]], reach: 0.8 }),
  // Aurelia: đại kiếm chậm, nặng
  aurelia_eclipse: set('aurelia_eclipse', [
    { ms: 340, at: [160], beats: 'attack_b', keys: [[0.28, -0.3, 0, -0.26, -0.08, 0, 0], [0.47, 0.6, 0, 0.28, 0.22, 0, 0], [0.75, 0.5, 0, 0.12, 0.08, 0, 0]], fx: [['aurelia-cleave', 0.75]] },
    { ms: 340, at: [160], beats: 'attack_c', keys: [[0.28, 0, 0, 0.26, -0.06, 0, 0.2], [0.47, 0.6, 0, -0.26, 0.22, 0.5, 0], [0.75, 0.4, 0, 0, 0.08, 1, 0]], fx: [['aurelia-cleave', 0.8, { flip: true }]] },
    { ms: 470, at: [190, 330], beats: 'attack_b jump>air_attack', keys: [[0.22, -0.2, 0, -0.2, -0.08, 0, 0], [0.4, 0.6, 0, 0.26, 0.22, 0, 0], [0.56, 0.3, 1, -0.34, -0.1, 0, 0], [0.7, 0.6, 0, 0.4, 0.32, 0, 0]], fx: [['aurelia-cleave', 0.8], ['aurelia-cleave', 1]] },
  ], { ms: 800, at: [460], beats: 'heavy', keys: [[0.22, -0.4, 0.2, -0.3, -0.08, 0, 0], [0.45, -0.2, 1.3, -0.5, -0.12, 0, 0], [0.57, 0.7, 0, 0.46, 0.38, 0, 0], [0.8, 0.6, 0, 0.14, 0.14, 0, 0]], fx: [['aurelia-triple', 0.75, { mark: 560 }]] },
  { ms: 1260, at: [380, 660, 980], beats: 'attack_b attack_c jump>heavy', keys: [[0.18, -0.5, 0, -0.3, -0.1, 0, 0], [0.3, 0.7, 0, 0.32, 0.28, 0, 0], [0.42, 0.2, 0, 0.3, -0.06, 0, 0], [0.52, 0.7, 0, -0.3, 0.28, 0.5, 0], [0.68, 0, 2, -0.5, -0.14, 1, 0], [0.78, 0.8, 0, 0.56, 0.46, 1, 0], [0.9, 0.6, 0, 0.16, 0.18, 1, 0]], fx: [['aurelia-cleave', 0.95], ['aurelia-cleave', 1, { flip: true }], ['aurelia-triple', 1.15, { mark: 560 }]] }),
  // Soren: đứng im rồi đâm
  seraph_glacier: set('seraph_glacier', [
    { ms: 320, at: [150], beats: 'guard>attack_b', keys: [[0.35, -0.2, 0, -0.04, -0.04, 0, 0], [0.47, 0.6, 0, 0.16, 0.24, 0, 0], [0.75, 0.4, 0, 0.06, 0.06, 0, 0]], fx: [['soren-blade', 0.75]] },
    { ms: 320, at: [150], beats: 'attack_c', keys: [[0.35, 0.1, 0, 0.06, -0.04, 0, 0], [0.47, 0.6, 0, -0.16, 0.22, 0, 0], [0.75, 0.4, 0, 0, 0.06, 0, 0]], fx: [['soren-blade', 0.8, { flip: true }]] },
    { ms: 440, at: [180, 300], beats: 'guard>attack_b dash>attack_c', keys: [[0.3, -0.3, 0, -0.06, -0.06, 0, 0], [0.41, 0.5, 0, 0.18, 0.22, 0, 0], [0.56, 0.1, 0, -0.06, -0.04, 0, 0], [0.68, 0.8, 0, 0.24, 0.32, 0, 0]], fx: [['soren-blade', 0.8], ['soren-blade', 1, { angle: 0.15 }]] },
  ], { ms: 760, at: [440], beats: 'guard>heavy', keys: [[0.3, -0.5, 0, -0.06, -0.06, 0, 0], [0.5, -0.5, 0, -0.06, -0.08, 0, 0], [0.58, 1, 0, 0.22, 0.4, 0, 0], [0.8, 0.8, 0, 0.1, 0.14, 0, 0]], fx: [['soren-crack', 0.6]] },
  { ms: 1240, at: [380, 620, 960], beats: 'attack_b attack_c dash>heavy', keys: [[0.2, -0.4, 0, -0.06, -0.08, 0, 0], [0.31, 0.6, 0, 0.2, 0.28, 0, 0], [0.42, 0.2, 0, 0.06, 0, 0, 0], [0.5, 0.6, 0, -0.2, 0.26, 0, 0], [0.68, -0.9, 0, -0.1, -0.1, 0, 0], [0.77, 1.2, 0, 0.26, 0.5, 0, 0], [0.9, 1, 0, 0.1, 0.16, 0, 0]], fx: [['soren-blade', 0.95], ['soren-blade', 1, { flip: true }], ['soren-lance', 1.05, { mark: 820 }]] }),
  // Luma: giật từng nấc như kim giây
  lumina_chrono: set('lumina_chrono', [
    { ms: 250, at: [110], beats: 'attack_b', keys: [[0.15, -0.2, 0.1, 0, 0, 0, 0], [0.3, -0.2, 0.1, -0.14, 0, 0, 0], [0.44, 0.35, 0.04, 0.12, 0.12, 0, 0], [0.75, 0.1, 0.1, 0, 0, 0, 0]], fx: [['luma-tick', 0.7]] },
    { ms: 250, at: [110], beats: 'attack_c', keys: [[0.15, 0.1, 0.1, 0, 0, 0, 0.3], [0.3, 0.1, 0.1, 0.14, 0, 0, 0.3], [0.44, 0.35, 0.04, -0.12, 0.12, 0, 0], [0.75, 0.1, 0.1, 0, 0, 0, 0]], fx: [['luma-tick', 0.75, { mark: 300 }]] },
    { ms: 370, at: [130, 240], beats: 'attack_b cast_b', keys: [[0.2, -0.2, 0.1, -0.1, 0, 0, 0], [0.35, 0.4, 0.04, 0.14, 0.14, 0, 0], [0.5, -0.4, 0.2, -0.1, 0, 0, 0], [0.65, 0.4, 0.1, 0.2, 0.16, 0, 0]], fx: [['luma-tick', 0.75], ['luma-tick', 0.95, { mark: 300, flip: true }]] },
  ], { ms: 640, at: [340], beats: 'cast_b>heavy', keys: [[0.2, -0.4, 0.3, -0.2, 0, 0, 0], [0.4, -0.4, 0.6, -0.2, 0, 0, 0], [0.53, 0.5, 0.1, 0.3, 0.2, 0, 0], [0.8, -0.2, 0.2, 0, 0, 0, 0]], fx: [['luma-echo', 0.85]] },
  { ms: 1140, at: [300, 460, 620, 880], beats: 'attack_b attack_c cast_b jump>air_attack', keys: [[0.14, -0.3, 0.2, -0.1, 0, 0, 0], [0.26, 0.4, 0.1, 0.16, 0.14, 0, 0.3], [0.4, 0.4, 0.1, 0.16, 0.14, 0, -0.3], [0.54, 0.4, 0.1, 0.16, 0.14, 0, 0], [0.66, -0.7, 1.1, -0.2, 0, 0, 0], [0.77, 0.4, 0.5, 0.3, 0.18, 0, 0], [0.9, -0.3, 0.2, 0, 0, 0, 0]], fx: [['luma-tick', 0.85], ['luma-tick', 0.85, { flip: true }], ['luma-tick', 0.9], ['luma-echo', 1.2, { mark: 780 }]] }),
  // Jung: rút kiếm, chớp, bổ gót
  jung_afterglow: set('jung_afterglow', [
    { ms: 230, at: [100], beats: 'attack_b', keys: [[0.28, -0.3, 0, -0.06, -0.1, 0, 0], [0.43, 0.7, 0, 0.2, 0.34, 0, 0], [0.7, 0.5, 0, 0.06, 0.1, 0, 0]], fx: [['jung-draw', 0.75]] },
    { ms: 230, at: [100], beats: 'dash>attack_c', keys: [[0.28, 1, 0, 0.1, -0.1, 0.5, 0.2], [0.43, 0.2, 0, -0.2, 0.34, 0.5, 0], [0.7, 0.2, 0, 0, 0.1, 1, 0]], fx: [['jung-draw', 0.75, { angle: -0.4, flip: true }]] },
    { ms: 390, at: [140, 260], beats: 'attack_b jump>heavy', keys: [[0.2, -0.3, 0, -0.1, -0.1, 0, 0], [0.36, 0.6, 0, 0.24, 0.3, 0, 0], [0.52, 0.2, 0.8, -0.3, -0.06, 0.5, 0], [0.66, 0.6, 0, 0.36, 0.28, 1, 0]], fx: [['jung-draw', 0.8, { angle: 0.4 }], ['jung-draw', 1, { angle: 0.8 }]] },
  ], { ms: 600, at: [320], beats: 'roll>heavy', keys: [[0.2, -0.4, 0, -0.1, -0.16, 0, 0], [0.4, 0.2, 0.8, -0.3, 0, 1, 0], [0.53, 0.7, 0, 0.42, 0.36, 2, 0], [0.8, 0.5, 0, 0.1, 0.1, 2, 0]], fx: [['jung-cyclone', 0.75, { mark: 820 }]] },
  { ms: 1120, at: [260, 380, 500, 620, 900], beats: 'attack_b dash>attack_c roll>attack_b dash>attack_c jump>heavy', keys: [[0.12, -0.5, 0, -0.1, -0.16, 0, 0], [0.23, 0.8, 0, 0.24, 0.34, 0, 0.3], [0.34, 0.1, 0, -0.24, 0.34, 0.5, -0.3], [0.45, 0.8, 0, 0.24, 0.34, 1, 0.3], [0.55, 0.1, 0, -0.24, 0.34, 1.5, -0.3], [0.7, 0.2, 1.8, -0.4, -0.1, 2, 0], [0.8, 0.8, 0, 0.5, 0.42, 3, 0]], fx: [['jung-draw', 0.8], ['jung-draw', 0.8, { flip: true, angle: 0.4 }], ['jung-draw', 0.85, { angle: -0.4 }], ['jung-draw', 0.85, { flip: true }], ['jung-afterimage', 1.1, { mark: 700 }]] }),
};
