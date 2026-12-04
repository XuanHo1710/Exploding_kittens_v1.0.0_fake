/**
 * Kho động tác của Gác Cổng, quái và Quán Quân. Một đòn = chuỗi động tác, mỗi nhịp một động tác (hết chuỗi thì lặp lại).
 * Mỗi động tác tự lo phần lấy đà, cú chạm và thu đòn quanh đúng nhịp của nó.
 */

import type { EnemyChoreo, FoePose, FxAnchor } from './battle-contracts';
import { alt, each, foe, type Cx, type FxOpts, type Key, type Sheet, type Tint } from './foe-choreo-core';
import type { AnyFx, FoeFx } from './foe-choreo-fx';

type K = Key<FoePose>;
type Beat = (t: number, i: number, pre: (ms: number) => number, post: (ms: number) => number, last: boolean, turns: number) => K[];
const P = (t: number, o: Partial<K> = {}): K => ({ t, ...o });

/** Vóc dáng quyết định độ nặng của mọi động tác: nặng thì lấy đà lâu, nảy thấp; nhẹ thì nhanh, bay cao. */
export type Build = 'heavy' | 'swift' | 'float' | 'low';
const BUILD: Record<Build, { lead: number; jump: number; squash: number; base: number }> = {
  heavy: { lead: 1.35, jump: 0.7, squash: 1.5, base: 0 },
  swift: { lead: 0.8, jump: 1.1, squash: 0.85, base: 0 },
  float: { lead: 1, jump: 1.2, squash: 0.6, base: 0.35 },
  low: { lead: 1.1, jump: 0.55, squash: 1.1, base: 0 },
};

export type Act =
  | 'rush' | 'toss' | 'stomp' | 'slam' | 'leap' | 'spin' | 'sweep' | 'shoot' | 'lob' | 'breath' | 'burrow' | 'blink' | 'pass' | 'bite'
  | 'roar' | 'roll' | 'hover' | 'lash' | 'pull' | 'flurry' | 'fake' | 'bounce' | 'lance' | 'curl' | 'hold' | 'cast' | 'swoop' | 'drag';

const ACT: Record<Act, (b: (typeof BUILD)[Build]) => Beat> = {
  // lao thẳng, húc, bật lại
  rush: (b) => (t, i, pre, post) => [
    P(pre(300 * b.lead), { w: -0.12, tilt: -0.1, sx: 0.94, y: b.base, c: ['move', 0, 5], e: 'm' }),
    P(pre(110), { w: -0.02, tilt: -0.14, sx: 0.9, sy: 1.05, y: b.base, c: ['lunge', 0, 1], e: 'o' }),
    P(t, { w: 1, tilt: 0.2, sx: 1.22, sy: 0.9, y: b.base * 0.4, c: ['lunge', 2, 3], e: 'i' }),
    P(post(180), { w: 0.72, tilt: 0.02, z: 0.2 * alt(i), y: b.base, c: ['lunge', 4, 5], e: 'o' }),
  ],
  // cúi xuống rồi hất ngược lên
  toss: (b) => (t, _i, pre, post) => [
    P(pre(220 * b.lead), { w: 0.7, tilt: 0.24, sy: 0.82, sx: 1.12, c: ['lunge', 0, 1], e: 'm' }),
    P(t, { w: 0.98, y: 0.4 * b.jump, tilt: -0.28, sy: 1.2, sx: 0.94, c: ['lunge', 2, 4], e: 'i' }),
    P(post(220), { w: 0.8, y: 0.1, tilt: -0.1, c: ['lunge', 5], e: 'o' }),
  ],
  // dậm một chân
  stomp: (b) => (t, i, pre, post) => [
    P(pre(240 * b.lead), { y: 0.35 * b.jump, tilt: -0.12 * alt(i), sy: 1.08, c: ['taunt', 0, 2], e: 'o' }),
    P(t, { y: 0, tilt: 0.08 * alt(i), sy: 1 - 0.16 * b.squash, sx: 1 + 0.13 * b.squash, shake: 0.03, c: ['special', 3], e: 'i' }),
    P(post(200), { sy: 0.96, c: ['special', 4, 5], e: 'b' }),
  ],
  // giơ cao, khựng, nện xuống
  slam: (b) => (t, _i, pre, post) => [
    P(pre(420 * b.lead), { w: 0.4, tilt: -0.1, c: ['special', 0, 1], e: 'm' }),
    P(pre(130), { w: 0.6, y: 0.3 * b.jump + b.base, tilt: -0.28, sy: 1.18, sx: 0.92, shake: 0.025, c: ['special', 2], e: 'o' }),
    P(t, { w: 0.96, tilt: 0.26, sy: 1 - 0.2 * b.squash, sx: 1 + 0.18 * b.squash, shake: 0.04, c: ['special', 3], e: 'i' }),
    P(post(260), { w: 0.9, sy: 0.94, c: ['special', 4, 5], e: 'b' }),
  ],
  // nhảy thật cao rồi rơi trúng đầu
  leap: (b) => (t, _i, pre, post) => [
    P(pre(560 * b.lead), { sy: 0.8, sx: 1.14, c: ['lunge', 0], e: 'm' }),
    P(pre(330), { w: 0.4, y: 1.6 * b.jump, sy: 1.16, sx: 0.92, c: ['lunge', 1], e: 'o' }),
    P(pre(120), { w: 0.85, y: 2.3 * b.jump, tilt: 0.1, c: ['special', 1, 2], e: 'o' }),
    P(t, { w: 1, y: 0, sy: 0.72, sx: 1.28, tilt: 0.12, shake: 0.04, c: ['special', 3], e: 'i' }),
    P(post(240), { w: 0.9, sy: 0.94, c: ['special', 4, 5], e: 'b' }),
  ],
  spin: (b) => (t, i, pre, post) => [
    P(pre(170 * b.lead), { w: 0.25 + 0.12 * i, spin: i, sy: 0.92, y: b.base, c: ['special_b', 0, 2], e: 'm' }),
    P(t, { w: 0.5 + 0.12 * i, spin: i + 0.75, sx: 1.16, y: b.base + 0.15, c: ['special_b', 3], e: 'i' }),
    P(post(130), { w: 0.45, spin: i + 1, y: b.base, c: ['special_b', 4, 5], e: 'o' }),
  ],
  // quét ngang, đổi bên theo nhịp
  sweep: (b) => (t, i, pre, post) => [
    P(pre(220 * b.lead), { w: 0.4, z: 0.6 * alt(i), tilt: -0.14, y: b.base, c: ['special_b', 0, 2], e: 'm' }),
    P(t, { w: 0.75, z: -0.5 * alt(i), tilt: 0.14, sx: 1.22, sy: 0.92, y: b.base * 0.5, c: ['special_b', 3], e: 'i' }),
    P(post(160), { w: 0.6, z: -0.4 * alt(i), y: b.base, c: ['special_b', 4, 5], e: 'o' }),
  ],
  // bắn thẳng, giật lùi
  shoot: (b) => (t, i, pre, post) => [
    P(pre(240 * b.lead), { w: -0.04, tilt: -0.08, sy: 1.06, y: b.base, c: ['special', 0, 2], e: 'm' }),
    P(t - 210, { w: -0.14, tilt: -0.2, sx: 0.9, y: b.base, z: 0.12 * alt(i), c: ['special', 3], e: 'o' }),
    P(t, { w: -0.06, tilt: -0.06, y: b.base, c: ['special', 4], e: 'o' }),
    P(post(140), { y: b.base, c: ['special', 5], e: 'm' }),
  ],
  // ném vòng cung qua đầu
  lob: (b) => (t, _i, pre, post) => [
    P(pre(460 * b.lead), { w: -0.08, tilt: -0.24, sy: 0.9, c: ['special', 0, 2], e: 'm' }),
    P(pre(330), { w: 0.06, tilt: 0.22, sy: 1.1, y: 0.15, c: ['special', 3], e: 'i' }),
    P(t, { w: 0.02, tilt: 0.06, c: ['special', 4], e: 'o' }),
    P(post(160), { c: ['taunt', 0, 3], e: 'm' }),
  ],
  // hít sâu rồi phun dài
  breath: (b) => (t, i, pre, post) => [
    P(pre(380 * b.lead), { w: -0.1, tilt: -0.22, sy: 1.12, sx: 1.06, y: b.base, c: ['special', 0, 2], e: 'm' }),
    P(t, { w: 0.14, tilt: 0.2, sx: 1.14, sy: 0.94, z: 0.3 * alt(i), y: b.base, shake: 0.03, c: ['special', 3, 4], e: 'i' }),
    P(post(240), { w: 0.08, tilt: 0.1, z: -0.2 * alt(i), y: b.base, c: ['special', 5], e: 'm' }),
  ],
  // chui xuống đất, trồi lên dưới chân mục tiêu
  burrow: () => (t, _i, pre, post) => [
    P(pre(520), { sy: 0.7, sx: 1.16, shake: 0.03, c: ['move', 0, 3], e: 'm' }),
    P(pre(360), { w: 0.3, sy: 0.15, sx: 1.2, a: 0, e: 'i' }),
    P(pre(140), { w: 1.05, sy: 0.15, a: 0, e: 's' }),
    P(t, { w: 1, y: 0.7, sy: 1.26, sx: 0.96, tilt: -0.12, c: ['lunge', 2, 3], e: 'o' }),
    P(post(240), { w: 0.85, y: 0, sy: 0.88, c: ['lunge', 4, 5], e: 'i' }),
  ],
  // biến mất, hiện ra sau lưng
  blink: (b) => (t, i, pre, post) => [
    P(pre(330), { a: 0.1, w: 0.1, y: b.base, c: ['guard', 0, 3], e: 'm' }),
    P(pre(210), { a: 0, w: 1.4, z: 0.5 * alt(i), e: 's' }),
    P(pre(90), { a: 0.9, w: 1.36, z: 0.4 * alt(i), y: b.base + 0.2, tilt: 0.14, c: ['lunge', 0, 1], e: 'm' }),
    P(t, { w: 1.02, z: -0.1 * alt(i), tilt: -0.2, sx: 1.2, c: ['lunge', 2, 3], e: 'i' }),
    P(post(180), { w: 0.85, y: b.base, c: ['lunge', 4, 5], e: 'o' }),
  ],
  // lao xuyên qua người, dừng sau lưng rồi quay lại
  pass: (b) => (t, i, pre, post) => [
    P(pre(240 * b.lead), { w: i % 2 ? 1.5 : -0.1, tilt: i % 2 ? 0.12 : -0.12, sx: 0.92, y: b.base, c: ['lunge', 0, 1], e: 'm' }),
    P(t, { w: 0.95, tilt: i % 2 ? -0.16 : 0.18, sx: 1.34, sy: 0.88, a: 0.75, y: b.base * 0.5, c: ['lunge', 2], e: 'i' }),
    P(post(180), { w: i % 2 ? 0 : 1.5, sx: 1.1, a: 0.6, y: b.base, c: ['lunge', 3, 5], e: 'o' }),
  ],
  bite: (b) => (t, i, pre, post) => [
    P(pre(150 * b.lead), { w: 0.75, y: 0.18 + b.base, tilt: -0.16, sy: 1.06, c: ['lunge', 0, 1], e: 'o' }),
    P(t, { w: 1.05, y: b.base * 0.3, tilt: 0.22, sx: 1.16, sy: 0.9, z: 0.12 * alt(i), c: ['lunge', 2, 3], e: 'i' }),
    P(post(110), { w: 0.85, z: 0.2 * alt(i), y: b.base, c: ['lunge', 4], e: 'o' }),
  ],
  // gầm: phồng ngực, bung sóng
  roar: (b) => (t, _i, pre, post) => [
    P(pre(360 * b.lead), { sy: 0.88, sx: 1.1, tilt: 0.1, y: b.base, c: ['taunt', 0, 2], e: 'm' }),
    P(t, { sy: 1.16, sx: 1.06, tilt: -0.18, y: b.base + 0.1, s: 1.05, shake: 0.035, c: ['taunt', 3, 4], e: 'o' }),
    P(post(220), { tilt: -0.08, y: b.base, c: ['taunt', 5], e: 'm' }),
  ],
  // cuộn tròn lăn tới
  roll: () => (t, i, pre, post) => [
    P(pre(320), { w: -0.1, sy: 0.84, sx: 1.06, spin: i, c: ['guard', 0, 4], e: 'm' }),
    P(pre(120), { w: 0.3, sy: 0.8, spin: i + 0.5, c: ['guard', 5], e: 'l' }),
    P(t, { w: 1, sy: 0.82, sx: 1.12, spin: i + 1.5, c: ['guard', 5], e: 'i' }),
    P(post(200), { w: i % 2 ? 0.5 : 1.3, sy: 0.9, spin: i + 2, c: ['move', 0, 3], e: 'o' }),
  ],
  // lơ lửng, nhả đạn từ trên cao
  hover: () => (t, i, pre, post) => [
    P(pre(230), { y: 0.95, z: 0.5 * alt(i), tilt: -0.08, c: ['special', 0, 2], e: 'm' }),
    P(t, { y: 0.75, z: 0.3 * alt(i), tilt: 0.1, sx: 1.08, c: ['special', 3, 4], e: 'i' }),
    P(post(150), { y: 0.85, c: ['special', 5], e: 'm' }),
  ],
  // quay lưng quật đuôi
  lash: (b) => (t, i, pre, post) => [
    P(pre(240 * b.lead), { w: 0.35, spin: i + 0.25, tilt: -0.1, y: b.base, c: ['special_b', 0, 2], e: 'm' }),
    P(t, { w: 0.6, spin: i + 1, sx: 1.22, tilt: 0.12, y: b.base, c: ['special_b', 3], e: 'i' }),
    P(post(170), { w: 0.5, spin: i + 1, y: b.base, c: ['special_b', 4, 5], e: 'o' }),
  ],
  // quăng móc rồi ngửa người giật về
  pull: (b) => (t, _i, pre, post) => [
    P(pre(280 * b.lead), { w: -0.04, tilt: -0.18, c: ['special', 0, 2], e: 'm' }),
    P(pre(100), { w: 0.12, tilt: 0.2, sx: 1.12, c: ['special', 3], e: 'i' }),
    P(t, { w: -0.16, tilt: -0.3, sx: 1.06, sy: 0.96, shake: 0.03, c: ['special_b', 2, 3], e: 'i' }),
    P(post(220), { w: -0.08, tilt: -0.1, c: ['special_b', 4, 5], e: 'o' }),
  ],
  // chém liên tục, áp sát, đổi bên
  flurry: (b) => (t, i, pre, post) => [
    P(pre(120), { w: 0.75, z: 0.35 * alt(i), tilt: -0.08, y: b.base, c: [i % 2 ? 'special_b' : 'lunge', 0, 1], e: 'o' }),
    P(t, { w: 1.02, z: -0.2 * alt(i), tilt: 0.18, sx: 1.18, sy: 0.94, c: [i % 2 ? 'special_b' : 'lunge', 2, 3], e: 'i' }),
    P(post(100), { w: 0.85, z: -0.3 * alt(i), y: b.base, c: [i % 2 ? 'special_b' : 'lunge', 4], e: 'o' }),
  ],
  // nhử: lao dở rồi khựng lại
  fake: (b) => (t, i, pre, post) => [
    P(pre(160), { w: 0.1, tilt: -0.08, y: b.base, c: ['lunge', 0, 1], e: 'o' }),
    P(t, { w: 0.42, tilt: 0.1, y: b.base, c: ['lunge', 1], e: 'o' }),
    P(post(170), { w: 0.14, tilt: -0.06, z: 0.3 * alt(i), y: b.base, c: ['taunt', 0, 5], e: 'm' }),
  ],
  bounce: () => (t, i, pre, post) => [
    P(pre(190), { w: 0.3 + 0.2 * i, sy: 0.74, sx: 1.22, c: ['move', 0, 1], e: 'm' }),
    P(pre(90), { w: 0.6 + 0.15 * i, y: 0.9 + 0.25 * i, sy: 1.2, sx: 0.88, c: ['move', 2, 3], e: 'o' }),
    P(t, { w: 0.98, y: 0, sy: 0.64, sx: 1.34, c: ['lunge', 2, 3], e: 'i' }),
    P(post(120), { w: 0.7, y: 0.2, sy: 1.08, c: ['move', 4, 5], e: 'o' }),
  ],
  // đâm thẳng một mũi dài
  lance: (b) => (t, i, pre, post) => [
    P(pre(260 * b.lead), { w: 0.2, tilt: -0.16, sx: 0.9, y: b.base, c: ['special', 0, 2], e: 'm' }),
    P(t, { w: 1, tilt: 0.16, sx: 1.38, sy: 0.86, y: b.base * 0.6, z: 0.1 * alt(i), c: ['special', 3], e: 'i' }),
    P(post(170), { w: 0.8, y: b.base, c: ['special', 4, 5], e: 'o' }),
  ],
  // thu vào vỏ, giữ
  curl: () => (t, _i, pre, post) => [
    P(pre(280), { sy: 0.86, sx: 1.06, c: ['guard', 0, 3], e: 'm' }),
    P(t, { sy: 0.8, sx: 1.12, shake: 0.02, c: ['guard', 4], e: 'o' }),
    P(post(320), { sy: 0.92, c: ['guard', 5], e: 'm' }),
  ],
  hold: (b) => (t, _i, pre, post) => [
    P(pre(420), { y: b.base, c: ['taunt', 0, 3], e: 'm' }),
    P(t, { y: b.base, sy: 1.08, s: 1.04, c: ['taunt', 4, 5], e: 'o' }),
    P(post(360), { y: b.base, c: ['taunt', 5], e: 'm' }),
  ],
  // niệm phép tại chỗ, bung tay đúng nhịp
  cast: (b) => (t, i, pre, post) => [
    P(pre(300 * b.lead), { y: b.base + 0.1, sy: 0.94, sx: 1.04, shake: 0.012, c: ['special', 0, 2], e: 'm' }),
    P(t, { y: b.base + 0.35, sy: 1.12, s: 1.04, tilt: 0.06 * alt(i), c: ['special', 3, 4], e: 'o' }),
    P(post(200), { y: b.base + 0.15, c: ['special', 5], e: 'm' }),
  ],
  // bổ nhào từ trên cao
  swoop: () => (t, i, pre, post) => [
    P(pre(420), { w: -0.2, y: 1.6, tilt: -0.16, z: 0.5 * alt(i), c: ['move', 0, 5], e: 'o' }),
    P(pre(130), { w: 0.1, y: 1.8, tilt: 0.24, sx: 0.94, c: ['lunge', 0, 1], e: 'm' }),
    P(t, { w: 1, y: 0.1, tilt: 0.3, sx: 1.28, sy: 0.86, c: ['lunge', 2, 3], e: 'i' }),
    P(post(240), { w: 1.3, y: 1.1, tilt: -0.16, c: ['lunge', 4, 5], e: 'o' }),
  ],
  // kéo lê vũ khí rồi hất ngược
  drag: (b) => (t, i, pre, post) => [
    P(pre(340 * b.lead), { w: 0.1 + 0.15 * i, sy: 0.92, tilt: 0.12, c: ['move', 0, 5], e: 'l' }),
    P(pre(110), { w: 0.55, sy: 0.86, tilt: 0.2, c: ['special_b', 0, 2], e: 'm' }),
    P(t, { w: 0.95, sy: 1.1, tilt: -0.2, sx: 1.14, y: 0.15, c: ['special_b', 3], e: 'i' }),
    P(post(190), { w: 0.7, c: ['special_b', 4, 5], e: 'o' }),
  ],
};

// ------------------------------------------------------------------ động tác riêng của một loài

/** [mốc ms so với nhịp, w, độ cao, độ nghiêng, khung hình, cách chuyển, thêm]. `z` tự đổi bên theo nhịp. Khung: chữ đầu là hàng, số là khung đầu và khung cuối. */
export type Row = readonly [ms: number, w: number, y: number, tilt: number, cut: string, ease?: Key['e'], more?: Partial<K>];
export interface Sig {
  kind: 'rend' | 'bolt' | 'slam' | 'burst';
  rows: readonly Row[];
  /** nhịp nhử: hiệu ứng nhỏ, không có dấu chạm riêng */
  soft?: boolean;
}
export const sig = (kind: Sig['kind'], ...rows: Row[]): Sig => ({ kind, rows });
export const bluff = (...rows: Row[]): Sig => ({ kind: 'rend', rows, soft: true });

const POSE: Record<string, FoePose> = { M: 'move', L: 'lunge', S: 'special', B: 'special_b', G: 'guard', X: 'stagger', T: 'taunt', E: 'enraged' };
const turnsOf = (s: Sig) => Math.round(s.rows[s.rows.length - 1][6]?.spin ?? 0);

function sigBeat(s: Sig): Beat {
  const early = Math.max(1, ...s.rows.map((r) => -r[0])), late = Math.max(1, ...s.rows.map((r) => r[0]));
  return (t, i, pre, post, _last, turns) => {
    // nhịp dày thì co đều cả phần lấy đà, giữ nguyên tỉ lệ các nấc
    const kPre = Math.min(1, (t - pre(1e6)) / early), kPost = Math.min(1, (post(1e6) - t) / late);
    let spin = 0;
    return s.rows.map(([ms, w, y, tilt, cut, e, more]) => {
      spin = more?.spin ?? spin;
      return {
        t: t + ms * (ms < 0 ? kPre : kPost), w, y, tilt, e, ...more, z: (more?.z ?? 0) * alt(i), spin: turns + spin,
        c: cut[2] ? [POSE[cut[0]], +cut[1], +cut[2]] : [POSE[cut[0]], +cut[1]],
      } as K;
    });
  };
}

/** Nết riêng phủ lên động tác chung: [nhịp lấy đà, độ cao, độ ngả, độ lạng ngang, độ bật sau đòn, độ nhún, độ lùi]. */
export type Style = readonly [lead: number, lift: number, lean: number, sway: number, hop: number, squash: number, back: number];

function restyle(keys: K[], t: number, i: number, [, lift, lean, sway, hop, squash, back]: Style): K[] {
  const bulge = (n: number | undefined) => Math.max(0.15, 1 + ((n ?? 1) - 1) * squash);
  return keys.map((k) => {
    const shape = { sx: bulge(k.sx), sy: bulge(k.sy) };
    if (k.t === t) return { ...k, ...shape, tilt: (k.tilt ?? 0) + lean * 0.5, z: (k.z ?? 0) - sway * 0.3 * alt(i) };
    if (k.t < t) return { ...k, ...shape, y: (k.y ?? 0) + lift, tilt: (k.tilt ?? 0) - lean, z: (k.z ?? 0) + sway * alt(i), w: (k.w ?? 0) - ((k.w ?? 0) < 0.6 ? back : 0) };
    return { ...k, ...shape, y: (k.y ?? 0) + hop, tilt: (k.tilt ?? 0) - lean * 0.6, z: (k.z ?? 0) - sway * 0.6 * alt(i) };
  });
}

/** Một hiệu ứng của đòn: tên, chỗ đặt, cỡ, và nó thuộc nhịp nào ('a' mọi nhịp, 'f' đầu, 'l' cuối, 'm' không phải cuối, 'o' nhịp lẻ, 'e' nhịp chẵn). */
export type Fx = readonly [fx: AnyFx, at?: FxAnchor, scale?: number, when?: 'a' | 'f' | 'l' | 'm' | 'o' | 'e', opts?: FxOpts];

export interface FoeSpec {
  el: Tint;
  build: Build;
  acts: readonly (Act | Sig)[];
  style?: Style;
  /** vệt lúc lấy đà và dấu lúc chạm, riêng từng loài */
  trail?: Fx;
  mark?: Fx;
  fx?: readonly Fx[];
  all?: boolean;
  camera?: EnemyChoreo['camera'];
  dim?: number;
  /** số bóng phân thân quanh người */
  ghosts?: number;
  /** không có vòng báo (đòn gồng, đòn hồi) */
  quiet?: boolean;
  hold?: number;
}

/** Hiệu ứng mặc định của một động tác theo nguyên tố. */
const DEFAULT: Record<Act, 'rend' | 'bolt' | 'slam' | 'burst'> = {
  rush: 'rend', toss: 'rend', stomp: 'slam', slam: 'slam', leap: 'slam', spin: 'rend', sweep: 'rend', shoot: 'bolt', lob: 'burst', breath: 'burst',
  burrow: 'burst', blink: 'rend', pass: 'rend', bite: 'rend', roar: 'burst', roll: 'slam', hover: 'bolt', lash: 'rend', pull: 'rend', flurry: 'rend',
  fake: 'rend', bounce: 'slam', lance: 'rend', curl: 'slam', hold: 'burst', cast: 'burst', swoop: 'slam', drag: 'rend',
};
export const el = (t: Tint, kind: 'rend' | 'bolt' | 'slam' | 'burst') => `foe-${t}-${kind}` as FoeFx;

const WHEN = { a: () => true, f: (i: number) => i === 0, l: (i: number, n: number) => i === n - 1, m: (i: number, n: number) => i < n - 1 || n === 1, o: (i: number) => i % 2 === 1, e: (i: number) => i % 2 === 0 };

export function act(spec: FoeSpec): EnemyChoreo {
  const b = BUILD[spec.build];
  const beats = spec.acts.map((a) => (typeof a === 'string' ? ACT[a](b) : sigBeat(a)));
  const pick = (i: number) => i % beats.length;
  const soft = (i: number) => { const a = spec.acts[pick(i)]; return typeof a === 'string' ? a === 'fake' : Boolean(a.soft); };
  const { style, trail, mark } = spec;
  const wide = spec.all ? 'ground_center' : 'ground_target';
  return foe({
    camera: spec.camera, dim: spec.dim, hold: spec.hold,
    keys: (c: Cx) => {
      let turns = 0;
      return each<FoePose>(c, (t, i, pre, post, last) => {
        const a = spec.acts[pick(i)];
        const keys = beats[pick(i)](t, i, style ? (ms) => pre(ms * style[0]) : pre, post, last, turns);
        if (typeof a !== 'string') turns += turnsOf(a);
        return style ? restyle(keys, t, i, style) : keys;
      });
    },
    fx: (s: Sheet, c: Cx) => {
      if (!spec.quiet) s.warn('foe-warn-ring', wide, spec.all ? 1.5 : 0.8);
      if (spec.fx) {
        for (const [fx, at = spec.all ? 'targets' : 'target', scale = 0.9, when = 'a', o] of spec.fx) s.all(fx, at, { tint: spec.el, scale, ...o }, WHEN[when]);
      } else {
        const kind = (i: number) => { const a = spec.acts[pick(i)]; return typeof a === 'string' ? DEFAULT[a] : a.kind; };
        s.all((i) => el(spec.el, kind(i)), spec.all ? 'targets' : 'target', (i) => ({ scale: soft(i) ? 0.45 : 0.9 + (c.n > 1 && i === c.n - 1 ? 0.2 : 0) }));
      }
      if (mark) s.all(mark[0], mark[1] ?? (spec.all ? 'targets' : 'target'), { tint: spec.el, scale: mark[2] ?? 0.7, priority: 0, ...mark[4] }, (i, n) => !soft(i) && (n < 4 || i % 2 === 1));
      if (trail) for (let i = 0; i < c.n; i += c.n > 3 ? 2 : 1) s.at(c.b[i] - (i ? Math.min(160, (c.b[i] - c.b[i - 1]) * 0.5) : 240), trail[0], trail[1] ?? 'actor', { tint: spec.el, scale: trail[2] ?? 0.5, priority: 0, ...trail[4] });
      for (let i = 0; i < c.n; i++) {
        const a = spec.acts[pick(i)];
        if (a === 'rush' || a === 'pass' || a === 'swoop' || a === 'roll') s.at(c.b[i] - 120, 'foe-dash', 'actor', { scale: 0.8, priority: 0 });
        if (a === 'blink') s.at(c.b[i] - 330, 'foe-smoke', 'actor', { scale: 0.8, priority: 0 });
      }
    },
    clones: spec.ghosts ? ({ now, c, alpha, cell }) => Array.from({ length: spec.ghosts ?? 0 }, (_, k) => {
      const a = now / 380 + (k / (spec.ghosts ?? 1)) * Math.PI * 2;
      return { dx: 0.8 * Math.cos(a), dz: 0.8 * Math.sin(a), lift: 0.1, alpha: 0.38 * alpha(c.first - 320, c.last + 120, 200), cell: cell('lunge', 2) };
    }) : undefined,
  });
}
