/**
 * Vũ đạo của ba Trùm sau: Vulcan Titan (thợ rèn khổng lồ, búa thưa mà nặng), Nocturne Weaver (nhện đêm, nhử và phân thân),
 * Seraphina (lơ lửng, ngắn dài xen kẽ, càng về cuối càng lặng).
 */

import type { BossPose, EnemyChoreo } from './battle-contracts';
import { alt, each, type Key } from './foe-choreo-core';
import { key as P, lordKit, ritual } from './foe-choreo-lords-a';

type K = Key<BossPose>;

// ------------------------------------------------------------------ Vulcan Titan

const vul = lordKit('vulcan-mark');
/** Giơ búa lâu, khựng, rơi cực nhanh. */
const hammer = (t: number, pre: (ms: number) => number, post: (ms: number) => number, w: number, k = 1): K[] => [
  P(pre(520), { w: w * 0.5, tilt: -0.1, c: ['windup_a', 0, 4], e: 'm' }),
  P(pre(260), { w: w * 0.6, y: 0.3 * k, tilt: -0.28, sy: 1.18, sx: 0.92, c: ['windup_a', 5], e: 'o' }),
  P(pre(90), { w: w * 0.6, y: 0.4 * k, tilt: -0.34, sy: 1.22, sx: 0.9, shake: 0.03, c: ['slam', 2], e: 'm' }),
  P(t, { w, tilt: 0.3, sy: 0.72, sx: 1.28, shake: 0.05, c: ['slam', 3], e: 'i' }),
  P(post(320), { w: w * 0.95, tilt: 0.14, sy: 0.92, sx: 1.06, c: ['slam', 4, 5], e: 'b' }),
];
const VULCAN: Record<string, EnemyChoreo> = {
  vul_hammer: vul((c) => each<BossPose>(c, (t, i, pre, post) => hammer(t, pre, post, 0.85 + 0.1 * i, 1 + 0.5 * i)),
    (s) => s.all('vulcan-hammer', 'target', (i) => ({ scale: 1 + 0.2 * i })), { camera: 'low' }),

  // dậm chân cho đất phun lửa, hai chân đổi nhau
  vul_eruption: vul((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(420), { y: 0.5, tilt: -0.14 * alt(i), z: 0.25 * alt(i), sy: 1.08, c: ['leap', 0, 2], e: 'o' }),
    P(t, { y: 0, tilt: 0.1 * alt(i), sy: 0.78, sx: 1.22, shake: 0.04, c: ['slam', 3], e: 'i' }),
    P(post(300), { sy: 0.94, c: ['slam', 4, 5], e: 'b' }),
  ]), (s) => s.all('vulcan-eruption', 'ground_center', (i) => ({ scale: 1 + 0.25 * i, dx: 0.6 * alt(i) })), { all: true, camera: 'low' }),

  // mưa xỉ: móc tay xuống lò, hất lên trời
  vul_slag_rain: vul((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(560), { sy: 0.8, sx: 1.12, tilt: 0.2, c: ['grab', 0, 3], e: 'm' }),
    P(pre(420), { y: 0.3, sy: 1.18, tilt: -0.22, z: 0.3 * alt(i), c: ['roar', 2, 3], e: 'o' }),
    P(t, { sy: 0.94, tilt: 0.06, shake: 0.02, c: ['roar', 4], e: 'm' }),
    P(post(160), { c: ['roar', 5], e: 'o' }),
  ]), (s) => s.all('vulcan-slag', 'targets', (i) => ({ scale: 0.9 + 0.1 * i })), { all: true, camera: 'wide' }),

  // búa dừng giữa chừng, xoay cán, rồi mới nện
  vul_anvil_feint: vul((c) => [
    P(c.first - 480, { w: 0.35, tilt: -0.2, sy: 1.12, c: ['windup_a', 0, 5], e: 'm' }),
    P(c.first, { w: 0.5, tilt: 0.06, sy: 0.98, c: ['swing_a', 0, 1], e: 'i' }),
    P(c.first + 140, { w: 0.48, tilt: 0.02, shake: 0.03, c: ['swing_a', 1], e: 's' }),
    P(c.last - 560, { w: 0.5, tilt: 0, c: ['windup_b', 0, 4], e: 'm' }),
    P(c.last - 160, { w: 0.5, y: 0.5, tilt: -0.34, sy: 1.22, sx: 0.9, shake: 0.03, c: ['windup_b', 5], e: 'o' }),
    P(c.last, { w: 0.95, tilt: 0.34, sy: 0.68, sx: 1.34, shake: 0.05, c: ['slam', 3], e: 'i' }),
    P(c.last + 320, { w: 0.9, sy: 0.92, tilt: 0.14, c: ['slam', 4, 5], e: 'b' }),
  ], (s, c) => s.hit(0, 'vulcan-hammer', 'actor', { scale: 0.4, dx: 1.2, priority: 0 }).hit(c.n - 1, 'vulcan-hammer', 'target', { scale: 1.35 }), { camera: 'close' }),

  // phun lửa: hít sâu rồi quét đầu qua ba phía
  vul_furnace_blast: vul((c) => [
    P(c.first - 560, { w: -0.08, tilt: -0.2, sy: 1.12, c: ['special_b', 0, 4], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(220), { w: -0.1, tilt: -0.18, z: 0.6 * (i - 1), sx: 1.08, shake: 0.03, c: ['special_b', 5], e: 'm' }),
      P(t, { w: 0.18, tilt: 0.22, z: 0.5 * (i - 1), sx: 1.14, c: ['special_b2', 1, 3], e: 'i' }),
      P(post(260), { w: 0.12, tilt: 0.14, z: 0.4 * (i - 1), shake: 0.02, c: ['special_b2', 3, 5], e: 'm' }),
    ]),
  ], (s) => s.all('vulcan-blast', 'actor', (i) => ({ scale: 1.2, dz: 0.8 * (i - 1) })).all('vulcan-eruption', 'targets', { scale: 0.45, priority: 0 }), { all: true, camera: 'low', dim: 0.25 }),

  // quăng xích rồi kéo người lại dưới búa
  vul_chain_drag: vul((c) => each<BossPose>(c, (t, i, pre, post, last) => (last ? hammer(t, pre, post, 0.8, 1.2) : [
    P(pre(460), { w: -0.1, tilt: -0.22, z: 0.4, c: ['windup_b', 0, 4], e: 'm' }),
    P(t, { w: 0.25, tilt: 0.24, sx: 1.2, z: -0.2, c: ['swing_b', 1, 3], e: 'i' }),
    P(post(300), { w: -0.15, tilt: -0.3, sx: 1.06, shake: 0.03, c: ['grab', 3, 5], e: 'o' }),
  ])), (s, c) => s.all('vulcan-chain', 'target', { scale: 1.05 }, (i, n) => i < n - 1 || n === 1).hit(c.n - 1, 'vulcan-hammer', 'target', { scale: 1.1 }), { camera: 'close' }),

  // kéo búa cày đất, hất sóng nham
  vul_molten_wave: vul((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(480), { w: -0.15, sy: 0.88, tilt: -0.16, z: 0.5 * alt(i), c: ['windup_b', 0, 5], e: 'm' }),
    P(t, { w: 0.4, sy: 0.96, tilt: 0.26, z: -0.4 * alt(i), sx: 1.22, c: ['swing_b', 1, 3], e: 'i' }),
    P(post(300), { w: 0.25, y: 0.1, tilt: 0.02, c: ['swing_b', 4, 5], e: 'o' }),
  ]), (s) => s.all('vulcan-molten-wave', 'ground_center', (i) => ({ scale: 1.15, dz: 0.5 * alt(i) })), { all: true, camera: 'wide' }),

  // thiên thạch truy đuổi: giơ búa gọi trời, mỗi nhịp một hòn lửa rơi theo người, hòn cuối kèm vòng nổ
  vul_meteor_hunt: vul((c) => [
    P(c.first - 760, { c: ['roar', 0, 3] }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(380), { y: 0.2, tilt: -0.3, sy: 1.18, sx: 0.92, c: ['windup_a', 3, 5], e: 'o' }),
      P(t, { tilt: 0.18, sy: last ? 0.74 : 0.86, sx: last ? 1.26 : 1.12, shake: last ? 0.05 : 0.03, c: last ? ['slam', 3] : ['roar', 4], e: 'i' }),
      P(post(260), { tilt: 0.06, sy: 0.94, c: last ? ['slam', 4, 5] : ['roar', 5], e: 'o' }),
    ]),
  ], (s, c) => s.all('vulcan-meteor', 'target', (i) => ({ scale: i === c.n - 1 ? 1.25 : 1 })).hit(c.n - 1, 'vulcan-eruption', 'ground_center', { scale: 1.1, priority: 0 }), { all: true, camera: 'wide', dim: 0.35 }),

  // đại hoạ: nhảy vọt khỏi màn hình, rơi xuống ba lần
  vul_cataclysm: vul((c) => [
    P(c.first - 760, { sy: 0.78, sx: 1.16, c: ['leap', 0, 1], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(420), { y: 2.2, sy: 1.2, sx: 0.9, w: 0.2 * i, c: ['leap', 2, 3], e: 'o' }),
      P(pre(150), { y: 3.2 + 0.4 * i, w: 0.3 + 0.2 * i, tilt: -0.12, c: ['leap', 4], e: 'o' }),
      P(t, { y: 0, w: 0.35 + 0.22 * i, sy: 0.66, sx: 1.36, shake: 0.06, c: ['slam', 3], e: 'i' }),
      P(post(280), { w: 0.35 + 0.2 * i, sy: 0.94, c: ['slam', 4, 5], e: 'b' }),
    ]),
  ], (s, c) => s.all((i) => (i === c.n - 1 ? 'vulcan-cataclysm' : 'vulcan-eruption'), 'ground_center', (i) => ({ scale: i === c.n - 1 ? 1.35 : 1.1, dx: i < c.n - 1 ? 0.8 * alt(i) : 0 })), { all: true, camera: 'low', dim: 0.4, hold: 240 }),

  // rèn mặt trời: mỗi nhịp giơ búa cao hơn, người cháy to hơn
  vul_sun_forge: vul((c) => [
    P(c.first - 860, { c: ['transform', 0, 5] }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(480), { w: 0.1, s: 1.04 + 0.04 * i, tilt: -0.2, sy: 1.1, c: ['special_a', 0, 4], e: 'm' }),
      P(pre(130), { w: 0.1, y: 0.3 + 0.3 * i, s: 1.08 + 0.05 * i, tilt: -0.36, sy: 1.2, shake: 0.04, c: ['special_a', 5], e: 'o' }),
      P(t, { w: 0.3, s: 1.08 + 0.05 * i, tilt: 0.3, sy: last ? 0.62 : 0.74, sx: last ? 1.4 : 1.26, shake: 0.06, c: ['special_a2', 1, 3], e: 'i' }),
      P(post(300), { w: 0.26, s: 1.06 + 0.04 * i, sy: 0.94, c: ['special_a2', 4, 5], e: 'b' }),
    ]),
  ], (s, c) => s.all((i) => (i === c.n - 1 ? 'vulcan-sun-forge' : 'vulcan-cataclysm'), 'ground_center', (i) => ({ scale: i === c.n - 1 ? 1.4 : 0.95 })), { all: true, camera: 'low', dim: 0.6, hold: 320 }),

  vul_overheat: vul((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(460), { sy: 0.82, sx: 1.16, shake: 0.04, c: ['special_b', 0, 5], e: 'm' }),
    P(t, { y: 0.15, sy: 1.18, sx: 1.1, s: 1.06 + 0.04 * i, shake: 0.05, c: ['enraged', 0, 5], e: 'i' }),
    P(post(300), { s: 1.04, c: ['enraged', 0, 5], e: 'o' }),
  ]), (s, c) => s.at(c.first - 600, 'vulcan-overheat', 'actor', { scale: 1.1, priority: 2 }).all('vulcan-eruption', 'ground_center', (i) => ({ scale: 0.9 + 0.2 * i })), { all: true, camera: 'close', dim: 0.3 }),
  vul_raise: ritual('grab', 'roar', (s, c) => s.at(c.first - 420, 'vulcan-raise', 'actor', { dx: 1.2, scale: 1.1, priority: 2 }), { camera: 'low', rise: 0.15, aura: 'fire/spirit-flame' }),
  vul_forge_call: ritual('special_a', 'transform2', (s, c) => s.at(c.first - 560, 'vulcan-overheat', 'actor', { scale: 1.4, priority: 2 }).hit(0, 'vulcan-eruption', 'actor', { scale: 1.1 }, 360), { rise: 0.28, dim: 0.5, hold: 700, aura: 'fire/spirit-flame' }),
};

// ------------------------------------------------------------------ Nocturne Weaver

const noc = lordKit('nocturne-web');
const NOCTURNE: Record<string, EnemyChoreo> = {
  // vệt trăng: nhát đầu chỉ lướt qua, nhát thật tới từ phía sau
  noc_crescent: noc((c) => each<BossPose>(c, (t, i, pre, post, last) => [
    P(pre(260), { w: last ? 1.5 : 0.2, z: 0.6 * alt(i), y: 0.5, a: last ? 0.1 : 0.8, c: ['windup_a', 2, 5], e: last ? 's' : 'm' }),
    P(pre(90), { w: last ? 1.45 : 0.3, z: 0.5 * alt(i), y: 0.6, tilt: last ? 0.1 : -0.14, c: ['windup_a', 5], e: 'm' }),
    P(t, { w: last ? 0.95 : 0.7, z: -0.3 * alt(i), y: 0.1, tilt: last ? -0.26 : 0.2, sx: 1.24, c: ['swing_a', 1, 3], e: 'i' }),
    P(post(220), { w: last ? 0.7 : 0.4, a: last ? 1 : 0.4, c: ['swing_a', 4, 5], e: 'o' }),
  ]), (s) => s.all('nocturne-crescent', 'target', (i) => ({ scale: 0.9 + 0.3 * i })), { camera: 'close', dim: 0.2 }),

  // treo mình trên tơ, trăng rơi từng nhịp
  noc_moon_rain: noc((c) => [
    P(c.first - 560, { y: 1.2, c: ['leap', 1, 3], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(220), { y: 2.1, z: 0.5 * alt(i), tilt: 0.12 * alt(i), c: ['special_a', 2, 5], e: 'm' }),
      P(t, { y: 1.5, z: 0.2 * alt(i), tilt: -0.1 * alt(i), sx: 1.1, c: ['special_a2', 1, 3], e: 'i' }),
      P(post(180), { y: 1.7, c: ['special_a2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('nocturne-moon-rain', 'targets', { scale: 0.8 }), { all: true, camera: 'low', dim: 0.35 }),

  // xoè quạt kim: hai tay bắt chéo rồi bung
  noc_needle_fan: noc((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(300), { w: -0.12, sx: 0.84, sy: 1.08, tilt: -0.12, c: ['windup_b', 1, 5], e: 'm' }),
    P(t, { w: 0.1, sx: 1.26, sy: 0.96, tilt: 0.14, y: 0.2, c: ['swing_b', 1, 3], e: 'i' }),
    P(post(220), { w: 0.02, y: 0.1, c: ['swing_b', 4, 5], e: 'o' }),
  ]), (s) => s.all('nocturne-needle', 'targets', (i) => ({ scale: 0.8 + 0.15 * i })), { all: true, camera: 'wide' }),

  // lưới tơ: ba lần thít, mỗi lần nó tiến sát hơn
  noc_silk_snare: noc((c) => each<BossPose>(c, (t, i, pre, post, last) => [
    P(pre(240), { w: 0.1 + 0.2 * i, y: 0.4, tilt: -0.14, c: ['grab', 0, 2], e: 'm' }),
    P(t, { w: last ? 0.95 : 0.15 + 0.2 * i, y: last ? 0.1 : 0.5, tilt: last ? 0.22 : -0.04, sx: last ? 1.2 : 0.9, c: ['grab', 3, 4], e: 'i' }),
    P(post(180), { w: 0.15 + 0.2 * i, y: 0.2, c: ['grab', 5], e: 'o' }),
  ]), (s) => s.all('nocturne-snare', 'target', (i) => ({ scale: 1.05 - 0.14 * i })), { camera: 'close' }),

  // vung tay thật nhanh, nhát chém tới sau: ba bóng thế chỗ nó
  noc_delayed_feint: noc((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(340), { w: 0.4, z: 0.7 * alt(i), tilt: 0.16, c: ['swing_a', 1, 3], e: 'o' }),
    P(pre(180), { w: 0.3, z: 0.4 * alt(i), a: 0.5, c: ['swing_a', 4, 5], e: 'm' }),
    P(t, { w: 0.2, z: -0.2 * alt(i), sx: 1.08, c: ['special_b2', 1, 2], e: 'i' }),
    P(post(140), { w: 0.15, c: ['special_b2', 4, 5], e: 'o' }),
  ]), (s) => s.all('nocturne-late', 'targets', (i) => ({ scale: 0.85 + 0.12 * i })), {
    all: true, camera: 'wide', dim: 0.25,
    clones: ({ c, alpha, cell }) => c.b.map((t, i) => ({ dx: 1.3, dz: 0.8 * alt(i), lift: 0.1, alpha: 0.5 * alpha(t - 260, t + 200), cell: cell('swing_b', 2) })),
  }),

  // vũ điệu bướm đêm: bay lượn hình số tám
  noc_moth_dance: noc((c) => [
    P(c.first - 360, { y: 0.7, c: ['dash', 0, 2], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(300), { w: 0.1, y: 1.2, z: 1.1 * alt(i), tilt: 0.16 * alt(i), spin: i, c: ['dash', 2, 4], e: 'm' }),
      P(t, { w: 0.4, y: 0.8, z: 0, spin: i + 0.5, sx: 1.12, c: ['special_b2', 1, 3], e: 'i' }),
      P(post(220), { w: 0.3, y: 1, z: -0.7 * alt(i), spin: i + 1, c: ['special_b2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('nocturne-moth', 'targets', { scale: 0.85 }), { all: true, camera: 'orbit', dim: 0.25 }),

  // bóng thật bóng giả: hai bóng mờ lướt cùng nhưng tan trước nhịp; chỉ bóng thật đậm màu mới chém
  noc_mirror_court: noc((c) => [
    P(c.first - 520, { y: 0.5, c: ['special_a', 0, 4], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(220), { w: 0.1, y: 0.7, z: 0.8 * alt(i), a: 0.6, c: ['dash', 1, 3], e: 'm' }),
      P(t, { w: 0.9, y: 0.4, z: -0.4 * alt(i), a: 1, sx: 1.24, tilt: 0.18, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 3], e: 'i' }),
      P(post(160), { w: 0.6, y: 0.6, c: [i % 2 ? 'swing_b' : 'swing_a', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.hit(0, 'nocturne-late', 'target', { scale: 0.8 }).all('nocturne-mirror', 'target', (i) => ({ scale: 0.9 + 0.08 * i }), (i) => i > 0), {
    camera: 'orbit', dim: 0.4,
    // bóng giả: nhạt, mờ dần và biến mất 150 ms trước mỗi nhịp, nên chỉ cần nhìn bóng đậm
    clones: ({ c, alpha, cell }) => c.b.flatMap((t, i) => [-1, 1].map((k) => ({ dx: 0.7, dz: 0.9 * k * alt(i), lift: 0.4, alpha: 0.32 * alpha(t - 520, t - 150, 120), cell: cell('dash', 2) }))),
  }),

  // bão nhật thực: lên cao, che mặt trăng, vung lưỡi liềm tứ phía
  noc_eclipse_storm: noc((c) => [
    P(c.first - 700, { y: 0.8, c: ['special_b', 0, 4], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(200), { y: 1.8, z: 0.7 * alt(i), tilt: -0.16, s: 1.05, c: ['special_b', 5], e: 'm' }),
      P(t, { y: 1.3, z: -0.5 * alt(i), tilt: 0.2, sx: 1.2, s: 1.08, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 3], e: 'i' }),
      P(post(170), { y: 1.5, c: [i % 2 ? 'swing_b' : 'swing_a', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.hit(0, 'nocturne-eclipse', 'ground_center', { scale: 1.25 }).all('nocturne-crescent', 'targets', { scale: 0.75 }, (i) => i > 0), { all: true, camera: 'low', dim: 0.5 }),

  // đêm cuối: tan vào bóng tối, mỗi nhịp hiện ở một nơi
  noc_last_night: noc((c) => [
    P(c.first - 800, { c: ['transform', 0, 5] }),
    P(c.first - 260, { a: 0.1, y: 0.4, e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => {
      const z = [0.9, -0.9, 0.5, -0.5, 0][i % 5], w = [0.3, 0.8, 1.2, 0.6, 0.9][i % 5];
      return [
        P(pre(150), { w, z, y: 0.8, a: 0.1, tilt: -0.12, c: ['windup_a', 4, 5], e: 's' }),
        P(t, { w: w * 0.85, z: z * 0.4, y: last ? 0 : 0.3, tilt: 0.2, sx: last ? 1.4 : 1.22, sy: last ? 0.8 : 0.94, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 3], e: 'i' }),
        P(post(150), { w: w * 0.8, z: z * 0.3, y: 0.3, a: last ? 1 : 0.2, c: [i % 2 ? 'swing_b' : 'swing_a', 4, 5], e: 'o' }),
      ];
    }),
  ], (s, c) => s.all((i) => (i === 0 || i === c.n - 1 ? 'nocturne-last-night' : 'nocturne-crescent'), 'targets', (i) => ({ scale: i === c.n - 1 ? 1.05 : 0.8 }), (i, n) => i > 0 && i < n - 1)
    .hit(0, 'nocturne-last-night', 'ground_center', { scale: 1.15 }).hit(c.n - 1, 'nocturne-last-night', 'ground_center', { scale: 1.4 }), {
    all: true, camera: 'orbit', dim: 0.65, hold: 320,
    clones: ({ now, c, alpha, cell }) => [0, 1, 2].map((k) => ({ dx: 1.2 * Math.cos(now / 420 + k * 2.1), dz: 1.1 * Math.sin(now / 420 + k * 2.1), lift: 0.4, alpha: 0.3 * alpha(c.first - 200, c.last, 260), cell: cell('special_b', 5) })),
  }),

  noc_weave: ritual('special_a', 'special_a2', (s, c) => s.at(c.first - 420, 'nocturne-weave', 'actor', { scale: 1.05, priority: 2 }), { camera: 'close', rise: 0.45, dim: 0.2, spin: 1 }),
  noc_split: noc((c) => [
    P(c.first - 520, { c: ['transform', 0, 4], e: 'm' }),
    P(c.first - 60, { sx: 0.5, sy: 1.1, a: 0.5, shake: 0.04, c: ['transform', 5], e: 'm' }),
    P(c.first, { sx: 1.3, a: 1, y: 0.4, c: ['transform2', 0, 3], e: 'o' }),
    P(c.first + 420, { y: 0.2, c: ['transform2', 4, 5], e: 'm' }),
  ], (s) => s.hit(0, 'nocturne-split', 'actor', { scale: 1.1, priority: 2 }), {
    camera: 'wide', dim: 0.35, sigil: 0.6,
    clones: ({ now, c, alpha, cell }) => [-1, 1].map((d) => ({ dx: 0.3, dz: d * Math.min(1.4, Math.max(0, (now - c.first) / 260) * 1.4), alpha: 0.55 * alpha(c.first, c.first + 800), cell: cell('transform2', 3) })),
  }),
  noc_blood_tie: ritual('grab', 'special_b', (s) => s.hit(0, 'nocturne-blood-tie', 'target', { scale: 1.1, priority: 2 }), { camera: 'close', rise: 0.3, dim: 0.35, aura: 'shadow/eclipse' }),
  noc_last_call: ritual('special_b', 'transform2', (s, c) => s.at(c.first - 560, 'nocturne-eclipse', 'actor', { scale: 1, priority: 2 }), { rise: 1.1, dim: 0.6, hold: 640, aura: 'shadow/black-hole' }),
};

// ------------------------------------------------------------------ Seraphina

const sera = lordKit('sera-starmap');
const SERAPHINA: Record<string, EnemyChoreo> = {
  // kiếm sao: ngắn, dài, ngắn; lướt đi như khiêu vũ
  sera_starblade: sera((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(230), { w: 0.35, y: 0.45, z: 0.7 * alt(i), tilt: -0.1, spin: i * 0.5, c: [i % 2 ? 'windup_b' : 'windup_a', 2, 5], e: 'm' }),
    P(t, { w: 0.9, y: 0.2, z: -0.4 * alt(i), tilt: 0.18, sx: 1.18, spin: i * 0.5 + 0.3, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 3], e: 'i' }),
    P(post(170), { w: 0.6, y: 0.4, z: -0.6 * alt(i), spin: i * 0.5 + 0.5, c: [i % 2 ? 'swing_b' : 'swing_a', 4, 5], e: 'o' }),
  ]), (s) => s.all('sera-starblade', 'target', (i) => ({ scale: i % 2 ? 1.2 : 0.9 })), { camera: 'close' }),

  // sóng tinh vân: hai tay mở rộng như mở rèm
  sera_nebula_wave: sera((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(340), { y: 0.6, sx: 0.88, sy: 1.08, c: ['special_b', 1, 5], e: 'm' }),
    P(t, { y: 0.8, sx: 1.2, s: 1.04, c: ['special_b2', 1, 3], e: 'o' }),
    P(post(240), { y: 0.5, c: ['special_b2', 4, 5], e: 'm' }),
  ]), (s) => s.all('sera-whisper', 'ground_center', (i) => ({ scale: 1.05 + 0.2 * i })), { all: true, camera: 'wide', dim: 0.2 }),

  // dải lụa xoắn quanh người
  sera_ribbon_spiral: sera((c) => [
    P(c.first - 340, { y: 0.5, c: ['special_a', 0, 4], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(170), { y: 0.8, spin: i, w: 0.15, c: ['special_a', 5], e: 'm' }),
      P(t, { y: 0.9, spin: i + 0.8, w: 0.3, z: 0.4 * alt(i), sx: 1.1, c: ['special_a2', 1, 3], e: 'i' }),
      P(post(150), { y: 0.7, spin: i + 1, w: 0.2, c: ['special_a2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('sera-ribbon', 'ground_center', (i) => ({ scale: 1.1 + 0.1 * i, flip: i % 2 === 1 })), { all: true, camera: 'orbit' }),

  // sao lặng: giơ tay rồi đứng im rất lâu
  sera_star_feint: sera((c) => [
    P(c.first - 320, { y: 0.4, c: ['windup_a', 0, 4], e: 'm' }),
    P(c.first, { y: 0.5, w: 0.15, c: ['guard', 0, 3], e: 'o' }),
    P(c.last - 260, { y: 0.55, w: 0.15, c: ['guard', 4, 5], e: 'l' }),
    P(c.last - 110, { y: 0.6, w: 0.05, tilt: -0.14, sx: 0.92, c: ['windup_b', 4, 5], e: 'o' }),
    P(c.last, { y: 0.1, w: 1, tilt: 0.24, sx: 1.3, c: ['swing_b', 1, 3], e: 'i' }),
    P(c.last + 240, { y: 0.3, w: 0.8, c: ['swing_b', 4, 5], e: 'o' }),
  ], (s, c) => s.hit(0, 'sera-starblade', 'actor', { scale: 0.45, priority: 0 }).hit(c.n - 1, 'sera-starblade', 'target', { scale: 1.35 }), { camera: 'close', dim: 0.25 }),

  // bảy sắc: chỉ tay, tia quét theo
  sera_prism_ray: sera((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(180), { y: 0.7, w: -0.05, tilt: -0.1, z: 0.45 * alt(i), c: ['windup_a', 3, 5], e: 'm' }),
    P(t, { y: 0.6, w: 0.12, tilt: 0.12, z: 0.3 * alt(i), sx: 1.1, c: ['swing_a', 1, 3], e: 'i' }),
    P(post(140), { y: 0.65, c: ['swing_a', 4, 5], e: 'o' }),
  ]), (s) => s.all('sera-prism-ray', 'actor', (i) => ({ scale: 1.15, dz: 0.4 * alt(i) })), { all: true, camera: 'wide', dim: 0.25 }),

  // tiếng gọi lạc: nghiêng mình, đưa tay, rồi mới đánh
  sera_lost_call: sera((c) => each<BossPose>(c, (t, i, pre, post, last) => [
    P(pre(300), { y: 0.35, w: 0.3 + 0.1 * i, tilt: -0.06, c: ['grab', 0, 2], e: 'm' }),
    P(t, { y: last ? 0.1 : 0.45, w: last ? 0.9 : 0.5, tilt: 0.12, c: ['grab', 3, 4], e: 'i' }),
    P(post(200), { y: 0.35, w: 0.4, tilt: -0.04, c: ['grab', 5], e: 'o' }),
  ]), (s) => s.all('sera-lost-call', 'target', (i) => ({ scale: 0.85 + 0.12 * i })), { camera: 'close', dim: 0.3 }),

  // bầy sao chổi: bay ngược lên, vẽ vòng cung gọi sao
  sera_comet_choir: sera((c) => [
    P(c.first - 420, { y: 1.1, c: ['leap', 1, 3], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(170), { y: 1.7, z: 0.6 * alt(i), tilt: -0.14 * alt(i), c: ['special_b', 3, 5], e: 'm' }),
      P(t, { y: 1.3, z: -0.3 * alt(i), tilt: 0.14, sx: 1.12, c: ['special_b2', 1, 3], e: 'i' }),
      P(post(140), { y: 1.5, c: ['special_b2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('sera-comet', 'targets', (i) => ({ scale: 0.75 + 0.06 * i })), { all: true, camera: 'low', dim: 0.3 }),

  // bản nhạc cuối: lơ lửng giữa sân, mỗi nhịp một nhịp tay
  sera_final_symphony: sera((c) => [
    P(c.first - 760, { c: ['transform', 0, 4], e: 'm' }),
    P(c.first - 240, { y: 1.1, w: 0.2, c: ['transform2', 0, 3], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(170), { y: 1.5, w: 0.2, z: 0.4 * alt(i), tilt: -0.12 * alt(i), s: 1 + 0.02 * i, c: [i % 2 ? 'special_b' : 'special_a', 3, 5], e: 'm' }),
      P(t, { y: last ? 0.5 : 1.2, w: 0.25, z: -0.3 * alt(i), tilt: 0.12 * alt(i), s: 1.04 + 0.02 * i, sx: last ? 1.24 : 1.08, c: [i % 2 ? 'special_b2' : 'special_a2', 1, 3], e: 'i' }),
      P(post(150), { y: 1.2, w: 0.2, s: 1.02, c: [i % 2 ? 'special_b2' : 'special_a2', 4, 5], e: 'o' }),
    ]),
  ], (s, c) => s.hit(0, 'sera-symphony', 'ground_center', { scale: 1.15 }).hit(c.n - 1, 'sera-symphony', 'ground_center', { scale: 1.4 }).all((i) => (i % 2 ? 'sera-comet' : 'sera-starblade'), 'targets', { scale: 0.7 }, (i, n) => i > 0 && i < n - 1), {
    all: true, camera: 'orbit', dim: 0.5, hold: 300,
    clones: ({ now, c, alpha, cell }) => [0, 1].map((k) => ({ dx: 0.9 * Math.cos(now / 520 + k * Math.PI), dz: 1.3 * Math.sin(now / 520 + k * Math.PI), lift: 0.6, alpha: 0.28 * alpha(c.first, c.last, 300), cell: cell('special_b', 5) })),
  }),

  // hải đăng lăng kính: treo lăng kính trên đầu, chùm sáng quét qua sân rồi quét ngược, cuối cùng chiếu thẳng vào người
  sera_prism_lighthouse: sera((c) => [
    P(c.first - 760, { c: ['transform2', 0, 3], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(300), { y: 1.3, z: 0.5 * alt(i), tilt: -0.1 * alt(i), c: ['special_a', 3, 5], e: 'm' }),
      P(t, { y: last ? 0.8 : 1.2, z: -0.5 * alt(i), tilt: 0.12 * alt(i), sx: 1.1, s: 1.04, c: ['special_a2', 1, 3], e: 'o' }),
      P(post(240), { y: 1.2, c: ['special_a2', 4, 5], e: 'm' }),
    ]),
  ], (s, c) => s.all('sera-lighthouse', 'ground_center', (i) => ({ scale: 1.1, flip: i % 2 === 1 }), (i, n) => i < n - 1).hit(c.n - 1, 'sera-starblade', 'target', { scale: 1.1 }), { all: true, camera: 'wide', dim: 0.45, hold: 260 }),

  // ánh đầu ngày: đứng yên, quay mặt về làng, ánh sáng làm thay
  sera_first_light: sera((c) => [
    P(c.first - 800, { c: ['transform2', 0, 4], e: 'm' }),
    P(c.first - 200, { y: 0.6, c: ['roar', 0, 3], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(170), { y: 0.8 + 0.12 * i, sy: 1.04, c: ['special_b', 4, 5], e: 'm' }),
      P(t, { y: 0.75 + 0.12 * i, s: last ? 1.16 : 1.05, sx: 1.06, c: ['special_b2', 1, 3], e: 'o' }),
      P(post(140), { y: 0.78 + 0.12 * i, c: ['special_b2', 4, 5], e: 'm' }),
    ]),
  ], (s, c) => s.hit(0, 'sera-first-light', 'ground_center', { scale: 1.05 }).hit(c.n - 1, 'sera-first-light', 'ground_center', { scale: 1.45 }).all('sera-lost-call', 'targets', { scale: 0.75 }, (i, n) => i > 0 && i < n - 1), { all: true, camera: 'low', dim: 0.55, hold: 420 }),

  sera_borrow: ritual('special_a', 'special_a2', (s, c) => s.at(c.first - 480, 'sera-borrow', 'actor', { scale: 1.05, priority: 2 }), { camera: 'close', rise: 0.5, dim: 0.25 }),
  sera_gather_breath: ritual('windup_b', 'special_b', (s, c) => s.at(c.first - 560, 'sera-breath', 'actor', { scale: 1.15, priority: 2 }), { rise: 0.7, dim: 0.35, aura: 'holy/halo' }),
  sera_dawn_call: ritual('get_up', 'roar', (s, c) => s.at(c.first - 560, 'sera-breath', 'actor', { scale: 1.4, priority: 2 }).hit(0, 'sera-lost-call', 'actor', { scale: 1 }, 420), { rise: 0.3, dim: 0.6, hold: 720, aura: 'holy/sunburst' }),
};

export const LORDS_B: Readonly<Record<string, EnemyChoreo>> = { ...VULCAN, ...NOCTURNE, ...SERAPHINA };
