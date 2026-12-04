/**
 * Vũ đạo của bốn Trùm đầu: Sylvan Warden (cây già, nặng, đều), Boreal Chevalier (kỵ sĩ thương, chùm ba),
 * Chronos Khepri (bọ hung giữ giờ, chậm dần), Leviathan Sovereign (rồng nước, lặn và trồi từng đôi).
 */

import type { BossPose, EnemyChoreo } from './battle-contracts';
import { alt, each, lord, type Cx, type Key, type Move, type Sheet } from './foe-choreo-core';
import type { BaseFx, FoeFx } from './foe-choreo-fx';

type K = Key<BossPose>;
export interface LordOpts extends Pick<Move<BossPose>, 'camera' | 'dim' | 'clones' | 'hold'> { all?: boolean; sigil?: number }

/** Bộ dựng đòn của một Trùm: tự thêm vòng ấn riêng khép đúng nhịp đầu. */
export const lordKit = (sigil: FoeFx) => (keys: Move<BossPose>['keys'], fx: (s: Sheet, c: Cx) => unknown, o: LordOpts = {}): EnemyChoreo =>
  lord({
    keys, camera: o.camera, dim: o.dim, clones: o.clones, hold: o.hold,
    fx: (s, c) => { s.warn(sigil, o.all ? 'ground_center' : 'ground_target', o.sigil ?? (o.all ? 1.45 : 0.85)); fx(s, c); },
  });

/** Đòn gồng hay đòn gọi, không gây sát thương: thu người, bung ra, giữ. */
export const ritual = (pose: BossPose, out: BossPose, fx: (s: Sheet, c: Cx) => unknown, o: LordOpts & { rise?: number; spin?: number; aura?: BaseFx } = {}): EnemyChoreo =>
  lord({
    camera: o.camera ?? 'low', dim: o.dim ?? 0.3, hold: o.hold ?? 420,
    keys: (c) => [
      { t: c.first - 620, c: [pose, 0, 3] },
      { t: c.first - 140, sy: 0.84, sx: 1.12, shake: 0.02, c: [pose, 4, 5], e: 'm' },
      { t: c.first, y: o.rise ?? 0.2, sy: 1.16, sx: 0.94, spin: o.spin ?? 0, s: 1.06, c: [out, 0, 3], e: 'o' },
      { t: c.first + 420, y: o.rise ?? 0.1, s: 1.04, shake: 0.015, c: [out, 4, 5], e: 'm' },
    ],
    // aura: vòng lặp của pixelfx gốc bọc quanh người trong lúc gồng
    fx: (s, c) => { if (o.aura) s.at(c.first - 520, o.aura, 'actor', { loopMs: 1300 + (o.hold ?? 420), priority: 0 }); fx(s, c); },
  });

const P = (t: number, o: Partial<K> = {}): K => ({ t, ...o });


// ------------------------------------------------------------------ Sylvan Warden

const syl = lordKit('sylvan-sigil');
const SYLVAN: Record<string, EnemyChoreo> = {
  // roi dây leo: hai tay quất đổi bên, chân vẫn cắm đất
  syl_vine_lash: syl((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(430), { w: 0.12, tilt: -0.05, c: [i % 2 ? 'windup_b' : 'windup_a', 0, 4] }),
    P(pre(120), { w: 0.1, tilt: -0.14, sy: 1.06, z: 0.25 * alt(i), shake: 0.02, c: [i % 2 ? 'windup_b' : 'windup_a', 5], e: 'o' }),
    P(t, { w: 0.42, tilt: 0.2, sx: 1.12, sy: 0.94, z: -0.15 * alt(i), c: [i % 2 ? 'swing_b' : 'swing_a', 1, 3], e: 'i' }),
    P(post(220), { w: 0.36, tilt: 0.1, c: [i % 2 ? 'swing_b' : 'swing_a', 4, 5], e: 'o' }),
  ]), (s) => s.all('sylvan-vine-lash', 'target', (i) => ({ scale: 0.9 + 0.15 * i })), { camera: 'close' }),

  // dậm đất: nhún, nhảy nặng, rơi đúng nhịp; nhịp sau nhảy thấp hơn
  syl_quake: syl((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(520), { sy: 0.84, sx: 1.14, c: ['leap', 0, 1] }),
    P(pre(300), { sy: 1.16, sx: 0.92, y: 0.5, c: ['leap', 2], e: 'o' }),
    P(pre(150), { y: i ? 1.3 : 2.1, tilt: -0.06, c: ['slam', 1, 2], e: 'o' }),
    P(t, { y: 0, sy: 0.74, sx: 1.26, tilt: 0.08, shake: 0.03, c: ['slam', 3], e: 'i' }),
    P(post(260), { sy: 0.92, sx: 1.06, c: ['slam', 4, 5], e: 'b' }),
  ]), (s) => s.all('sylvan-quake', 'ground_center', (i) => ({ scale: 1.1 + 0.2 * i })), { all: true, camera: 'low' }),

  // cắm tay xuống đất, rễ chạy ngầm đuổi theo người
  syl_root_snare: syl((c) => [
    P(c.first - 560, { c: ['special_a', 0, 4] }),
    P(c.first - 120, { sy: 0.82, sx: 1.12, tilt: 0.1, shake: 0.02, c: ['special_a', 5], e: 'm' }),
    ...each<BossPose>(c, (t, _i, _pre, post) => [
      P(t, { sy: 0.74, sx: 1.18, tilt: 0.14, shake: 0.03, c: ['special_a2', 0, 2], e: 'i' }),
      P(post(240), { sy: 0.86, sx: 1.08, shake: 0.02, c: ['special_a2', 3, 5], e: 'o' }),
    ]),
  ], (s, c) => { s.at(c.first - 520, 'sylvan-quake', 'actor', { scale: 0.55, priority: 0 }); s.all('sylvan-impale', 'target', (i) => ({ scale: 0.8 + 0.2 * i })); }),

  // giơ thân cây thật cao, khựng lại rồi nện một nhát
  syl_trunk_slam: syl((c) => [
    P(c.first - 860, { w: 0.2, c: ['walk', 0, 5] }),
    P(c.first - 620, { w: 0.55, c: ['windup_b', 0, 4], e: 'm' }),
    P(c.first - 300, { w: 0.6, y: 0.25, tilt: -0.24, sy: 1.16, c: ['windup_b', 5], e: 'o' }),
    P(c.first - 130, { w: 0.58, y: 0.4, tilt: -0.3, sy: 1.22, sx: 0.92, shake: 0.03, c: ['slam', 2], e: 'm' }),
    P(c.first, { w: 0.82, tilt: 0.32, sy: 0.76, sx: 1.24, shake: 0.04, c: ['slam', 3], e: 'i' }),
    P(c.first + 300, { w: 0.78, tilt: 0.18, sy: 0.9, c: ['slam', 4, 5], e: 'b' }),
  ], (s) => s.all('sylvan-trunk-slam', 'target', { scale: 1.15 }), { camera: 'low', dim: 0.2 }),

  // cánh hoa trước, thân đứng im; rễ đâm sau rất trễ
  syl_petal_feint: syl((c) => [
    P(c.first - 360, { c: ['windup_a', 0, 3], z: 0.3 }),
    P(c.first, { w: 0.2, tilt: 0.1, z: -0.3, spin: 0.5, c: ['swing_a', 1, 3], e: 'o' }),
    P(c.first + 260, { spin: 1, sy: 1.04, c: ['guard', 0, 4], e: 'm' }),
    P(c.last - 420, { spin: 1, c: ['special_a', 0, 4] }),
    P(c.last - 90, { spin: 1, sy: 0.84, sx: 1.1, shake: 0.02, c: ['special_a', 5], e: 'm' }),
    P(c.last, { spin: 1, sy: 0.72, sx: 1.2, tilt: 0.12, c: ['special_a2', 0, 2], e: 'i' }),
    P(c.last + 240, { spin: 1, sy: 0.9, c: ['special_a2', 3, 5], e: 'o' }),
  ], (s, c) => { s.hit(0, 'sylvan-petal', 'target', { scale: 0.9 }); if (c.n > 1) s.hit(c.n - 1, 'sylvan-impale', 'target', { scale: 1.1 }); }),

  // thở ra bào tử: lồng ngực phồng xẹp theo từng vòng
  syl_spore_ring: syl((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(280), { sy: 1.14, sx: 0.94, y: 0.1, tilt: -0.1, c: ['roar', 0, 2], e: 'm' }),
    P(t, { sy: 0.88, sx: 1.18, tilt: 0.12, s: 1 + 0.02 * i, c: ['roar', 3], e: 'i' }),
    P(post(200), { sy: 0.96, sx: 1.06, c: ['roar', 4, 5], e: 'o' }),
  ]), (s) => s.all('sylvan-spore', 'ground_center', (i) => ({ scale: 0.8 + 0.25 * i })), { all: true, camera: 'wide' }),

  // mê cung gai: mỗi nhịp đập tay xuống đất, một lượt hàng rào gai trồi lên; lối trống đổi chỗ sau mỗi lượt
  syl_bramble_maze: syl((c) => [
    P(c.first - 600, { c: ['special_a', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(200), { y: 0.2, sy: 1.12, sx: 0.94, tilt: -0.14 * alt(i), c: ['special_a', 5], e: 'o' }),
      P(t, { sy: last ? 0.72 : 0.8, sx: last ? 1.26 : 1.16, tilt: 0.12 * alt(i), shake: 0.03, c: ['special_a2', 0, 2], e: 'i' }),
      P(post(160), { sy: 0.92, sx: 1.06, c: ['special_a2', 3, 5], e: 'o' }),
    ]),
  ], (s, c) => s.all('sylvan-bramble', 'ground_center', (i) => ({ scale: i === c.n - 1 ? 1.2 : 1.05, dz: i === c.n - 1 ? 0 : 0.5 * alt(i) })), { all: true, camera: 'wide', dim: 0.3 }),

  // hai tay giơ trời, lắc người cho cành rơi
  syl_canopy_fall: syl((c) => [
    P(c.first - 520, { c: ['special_b', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(180), { y: 0.15, tilt: -0.18 * alt(i), z: 0.4 * alt(i), sy: 1.12, c: ['special_b', 5], e: 'm' }),
      P(t, { tilt: 0.16 * alt(i), z: -0.3 * alt(i), sy: 0.9, sx: 1.1, c: ['special_b2', 1, 3], e: 'i' }),
      P(post(160), { tilt: 0.08 * alt(i), c: ['special_b2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('sylvan-canopy', 'targets', (i) => ({ scale: 0.85 + 0.06 * i, dx: 0.5 * alt(i) })), { all: true, camera: 'wide', dim: 0.25 }),

  // bão gai: xoay tròn giữa sân, mỗi nhịp một vòng nhanh hơn
  syl_thorn_tempest: syl((c) => [
    P(c.first - 640, { c: ['windup_a', 0, 3] }),
    P(c.first - 260, { sy: 0.84, sx: 1.14, tilt: -0.16, shake: 0.02, c: ['windup_a', 4, 5], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(200), { w: 0.2 + 0.1 * i, y: 0.3, spin: i, c: ['special_b', 3, 5], e: 'm' }),
      P(t, { w: 0.35 + 0.12 * i, y: 0.5 + 0.2 * i, spin: i + 0.7, sx: 1.1, c: ['special_b2', 1, 2], e: 'i' }),
      P(post(150), { w: 0.3, y: 0.3, spin: i + 1, c: ['special_b2', 3, 4], e: 'o' }),
    ]),
    P(c.last + 320, { spin: c.n, sy: 0.82, sx: 1.12, c: ['stagger', 1, 3], e: 'i' }),
  ], (s) => s.all('sylvan-thorn-tempest', 'ground_center', (i) => ({ scale: 0.95 + 0.2 * i })).all('sylvan-vine-lash', 'targets', { scale: 0.6, priority: 0 }), { all: true, camera: 'orbit', dim: 0.35 }),

  // rễ trăm năm: ghim cả hai tay, mỗi nhịp nhổ mình lên rồi đóng xuống
  syl_worldroot: syl((c) => [
    P(c.first - 760, { c: ['transform', 1, 4] }),
    P(c.first - 240, { sy: 0.78, sx: 1.18, shake: 0.03, c: ['special_a', 3, 5], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(190), { y: 0.3 + 0.15 * i, sy: 1.2, sx: 0.9, s: 1 + 0.03 * i, tilt: -0.12, c: ['special_b', 4, 5], e: 'o' }),
      P(t, { y: 0, sy: last ? 0.62 : 0.76, sx: last ? 1.36 : 1.22, s: 1 + 0.03 * i, shake: 0.04, c: ['special_a2', 0, 2], e: 'i' }),
      P(post(170), { sy: 0.9, sx: 1.08, s: 1 + 0.03 * i, shake: 0.02, c: ['special_a2', 3, 5], e: 'o' }),
    ]),
  ], (s, c) => {
    s.all((i) => (i === 0 || i === c.n - 1 ? 'sylvan-worldroot' : 'sylvan-impale'), 'ground_center', (i) => ({ scale: i === c.n - 1 ? 1.35 : 0.95, dx: i && i < c.n - 1 ? 1.4 * alt(i) : 0 }));
    s.all('sylvan-impale', 'targets', { scale: 0.6 }, (i, n) => i > 0 && i < n - 1);
  }, { all: true, camera: 'low', dim: 0.5, hold: 260 }),

  syl_seed: ritual('windup_b', 'grab', (s, c) => s.hit(0, 'sylvan-seed', 'actor', { dx: 1.4, scale: 0.9 }).at(c.first + 60, 'sylvan-seed', 'actor', { dx: -1.3, scale: 0.75, priority: 0 }), { camera: undefined, dim: 0.12 }),
  syl_gather: ritual('special_b', 'roar', (s, c) => s.at(c.first - 520, 'sylvan-gather', 'actor', { scale: 1.15, priority: 2 }), { rise: 0.35, aura: 'nature/tornado' }),
  syl_worldroot_call: ritual('transform', 'transform2', (s, c) => s.at(c.first - 560, 'sylvan-gather', 'actor', { scale: 1.5, priority: 2 }).hit(0, 'sylvan-quake', 'ground_center', { scale: 1.3 }, 520), { rise: 0.1, dim: 0.5, hold: 640, aura: 'nature/tornado' }),
};

// ------------------------------------------------------------------ Boreal Chevalier

const bor = lordKit('boreal-crest');
const BOREAL: Record<string, EnemyChoreo> = {
  // ba mũi thương: mỗi mũi tiến thêm nửa bước
  bor_triple_thrust: bor((c) => [
    P(c.first - 560, { w: -0.12, tilt: -0.06, c: ['windup_a', 0, 2], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(160), { w: 0.3 + 0.14 * i, tilt: -0.12, sx: 0.92, c: ['windup_a', 3, 5], e: 'o' }),
      P(t, { w: 0.68 + 0.16 * i, tilt: 0.2, sx: last ? 1.32 : 1.2, sy: 0.92, c: ['swing_a', 1, 2], e: 'i' }),
      P(post(130), { w: 0.55 + 0.14 * i, tilt: 0.06, c: ['swing_a', 3, 5], e: 'o' }),
    ]),
  ], (s) => s.all((i) => (i === 2 ? 'boreal-shatter-thrust' : 'boreal-lance-thrust'), 'target', (i) => ({ scale: 0.85 + 0.15 * i })), { camera: 'close' }),

  // chồm ngựa, nện vó ba lần dọc sân
  bor_hoof_beat: bor((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(220), { w: 0.1 + 0.15 * i, y: 0.55, tilt: -0.3, sy: 1.08, c: ['leap', 1, 3], e: 'o' }),
    P(t, { w: 0.22 + 0.15 * i, y: 0, tilt: 0.14, sy: 0.82, sx: 1.18, c: ['slam', 3], e: 'i' }),
    P(post(130), { w: 0.2 + 0.15 * i, sy: 0.94, c: ['slam', 4, 5], e: 'o' }),
  ]), (s) => s.all('boreal-hoof-beat', 'ground_center', (i) => ({ dx: -1.2 + 1.2 * i, scale: 1 })), { all: true, camera: 'low' }),

  // thương quét sát đất, đổi chiều mỗi nhịp
  bor_lance_sweep: bor((c) => [
    P(c.first - 460, { w: 0.2, c: ['windup_b', 0, 3] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(120), { w: 0.4, tilt: -0.1 * alt(i), z: 0.5 * alt(i), sy: 0.9, spin: i * 0.5, c: ['windup_b', 4, 5], e: 'm' }),
      P(t, { w: 0.6, tilt: 0.08, z: -0.5 * alt(i), sx: 1.24, sy: 0.82, spin: i * 0.5 + 0.35, c: ['swing_b', 1, 3], e: 'i' }),
      P(post(90), { w: 0.55, z: -0.4 * alt(i), sy: 0.88, spin: i * 0.5 + 0.5, c: ['swing_b', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('boreal-sweep', 'ground_center', (i) => ({ scale: 1.05, flip: i % 2 === 1 })), { all: true, camera: 'wide' }),

  // hai vó giả, ghìm cương chồm cao, đâm rất trễ
  bor_halt_feint: bor((c) => [
    ...each<BossPose>(c, (t, i, pre, post, last) => (last ? [
      P(pre(520), { w: 0.2, y: 0.6, tilt: -0.34, sy: 1.1, c: ['leap', 1, 2], e: 'o' }),
      P(pre(170), { w: 0.14, y: 0.5, tilt: -0.38, sy: 1.12, shake: 0.025, c: ['windup_a', 4, 5], e: 'm' }),
      P(t, { w: 1.05, y: 0, tilt: 0.26, sx: 1.36, sy: 0.86, c: ['swing_a', 1, 2], e: 'i' }),
      P(post(240), { w: 0.9, tilt: 0.12, c: ['swing_a', 3, 5], e: 'o' }),
    ] : [
      P(pre(150), { w: 0.1 + 0.1 * i, y: 0.3, tilt: -0.16, c: ['dash', 0, 1], e: 'o' }),
      P(t, { w: 0.25 + 0.12 * i, sy: 0.92, tilt: 0.08, c: ['dash', 2, 3], e: 'i' }),
      P(post(90), { w: 0.22 + 0.1 * i, c: ['dash', 4], e: 'o' }),
    ])),
  ], (s, c) => s.all('boreal-hoof-beat', 'actor', { scale: 0.55 }, (i, n) => i < n - 1).hit(c.n - 1, 'boreal-shatter-thrust', 'target', { scale: 1.2 }), { camera: 'close' }),

  // xung phong trong bão tuyết: lao xuyên qua đội, vòng lại từ phía sau
  bor_blizzard_charge: bor((c) => [
    P(c.first - 620, { w: -0.3, tilt: -0.1, c: ['dash', 0, 1], e: 'm' }),
    P(c.first - 200, { w: -0.5, tilt: -0.2, sx: 0.9, shake: 0.03, c: ['dash', 1], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => (last ? [
      P(pre(160), { w: 1.6, a: 0.2, c: ['dash', 3], e: 's' }),
      P(t, { w: 0.85, y: 0, tilt: 0.24, sx: 1.4, sy: 0.84, c: ['swing_b', 1, 3], e: 'i' }),
      P(post(220), { w: 0.6, tilt: 0.1, c: ['swing_b', 4, 5], e: 'o' }),
    ] : [
      P(pre(130), { w: i % 2 ? 1.5 : -0.1, z: 0.6 * alt(i), sx: 1.14, tilt: 0.1, a: 0.5, c: ['dash', 2, 3], e: 'm' }),
      P(t, { w: i % 2 ? 0.5 : 0.9, z: -0.2 * alt(i), sx: 1.34, sy: 0.88, tilt: 0.2, c: ['dash', 3, 4], e: 'i' }),
      P(post(120), { w: i % 2 ? -0.1 : 1.5, z: -0.6 * alt(i), sx: 1.2, a: 0.55, c: ['dash', 5], e: 'o' }),
    ])),
  ], (s, c) => s.hit(0, 'boreal-blizzard-charge', 'ground_center', { scale: 1.15 }).all((i) => (i === c.n - 1 ? 'boreal-sweep' : 'boreal-lance-thrust'), 'targets', { scale: 0.75 }, (i) => i > 0), { all: true, camera: 'wide', dim: 0.3 }),

  // đấu tay đôi: bốn nhát đổi bên, nhát cuối bước xuyên qua
  bor_duel_thrust: bor((c) => [
    P(c.first - 520, { w: 0.4, c: ['guard', 0, 3], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(130), { w: 0.7, z: 0.55 * alt(i), tilt: -0.1, c: [i % 2 ? 'windup_b' : 'windup_a', 4, 5], e: 'o' }),
      P(t, { w: last ? 1.3 : 1, z: -0.25 * alt(i), tilt: 0.2, sx: 1.24, sy: 0.9, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 2], e: 'i' }),
      P(post(110), { w: last ? 1.4 : 0.85, z: -0.4 * alt(i), c: [i % 2 ? 'swing_b' : 'swing_a', 3, 5], e: 'o' }),
    ]),
  ], (s) => s.all('boreal-duel', 'target', (i) => ({ scale: 0.8 + 0.08 * i, height: 0.9 + 0.2 * (i % 2) })), { camera: 'close', dim: 0.2 }),

  // đi bộ tới, ba nhát cong như nửa vầng trăng
  bor_moon_cleave: bor((c) => [
    P(c.first - 720, { w: 0.15, c: ['walk', 0, 5] }),
    P(c.first - 340, { w: 0.55, c: ['windup_b', 0, 3], e: 'l' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(130), { w: 0.62, y: 0.2, tilt: -0.18, z: 0.35 * alt(i), c: ['windup_b', 4, 5], e: 'o' }),
      P(t, { w: 0.85, tilt: 0.16, z: -0.35 * alt(i), sx: 1.2, spin: i + 0.4, c: ['swing_b', 1, 3], e: 'i' }),
      P(post(90), { w: 0.8, z: -0.3 * alt(i), spin: i + 1, c: ['swing_b', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('boreal-moon-cleave', 'target', (i) => ({ scale: 1 + 0.12 * i })), { camera: 'close' }),

  // thương băng kết vòng sau lưng rồi bổ xuống từng ngọn
  bor_icicle_volley: bor((c) => [
    P(c.first - 560, { c: ['special_a', 0, 5] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(120), { y: 0.25, tilt: -0.12, sy: 1.08, c: ['special_a', 4, 5], e: 'o' }),
      P(t, { y: 0.1, tilt: 0.1, sy: 0.94, sx: 1.08, z: 0.1 * alt(i), c: ['special_a2', 1, 3], e: 'i' }),
      P(post(80), { y: 0.1, c: ['special_a2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('boreal-icicle', 'targets', (i) => ({ scale: 0.9, dx: -0.6 + 0.4 * i })), { all: true, camera: 'wide' }),

  // cắm giáo, đẩy cả bức tường băng
  bor_glacier_wall: bor((c) => [
    P(c.first - 640, { c: ['special_b', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(200), { w: -0.05, sy: 0.88, sx: 1.1, tilt: -0.1, shake: 0.025, c: ['special_b', 5], e: 'm' }),
      P(t, { w: 0.2 + 0.1 * i, tilt: 0.16, sx: 1.14, c: ['special_b2', 1, 3], e: 'i' }),
      P(post(110), { w: 0.16 + 0.1 * i, c: ['special_b2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('boreal-glacier', 'ground_center', (i) => ({ scale: 1.1, dz: 0.8 * alt(i) })), { all: true, camera: 'low', dim: 0.2 }),

  // chiêu cuối: bay lên, sáu ngọn thương cực quang chia hai chùm
  bor_polar_lance: bor((c) => [
    P(c.first - 700, { c: ['transform2', 0, 3] }),
    P(c.first - 260, { y: 1.7, sy: 1.1, c: ['special_a', 3, 5], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(130), { y: 2 + 0.08 * i, z: 0.5 * alt(i), tilt: -0.2, c: ['windup_a', 4, 5], e: 'm' }),
      P(t, last
        ? { w: 0.7, y: 0, tilt: 0.28, sx: 1.4, sy: 0.74, shake: 0.04, c: ['slam', 3], e: 'i' }
        : { y: 1.75, z: 0.35 * alt(i), tilt: 0.22, sx: 1.16, c: ['swing_a', 1, 2], e: 'i' }),
      P(post(100), last ? { w: 0.66, sy: 0.9, c: ['slam', 4, 5], e: 'b' } : { y: 1.85, tilt: 0.06, c: ['swing_a', 3, 5], e: 'o' }),
    ]),
  ], (s, c) => s.all('boreal-polar-lance', 'targets', (i) => ({ scale: i === c.n - 1 ? 1.25 : 0.85 })).hit(c.n - 1, 'boreal-armor-break', 'ground_center', { scale: 1.3, priority: 0 }), { all: true, camera: 'low', dim: 0.5, hold: 260 }),

  // thập tự băng: nhảy lên, cắm giáo giữa sân; băng nứt thành chữ thập, rồi chữ X, rồi cả hai
  bor_frost_cross: bor((c) => [
    P(c.first - 740, { c: ['special_a', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(300), { y: 0.3, sy: 0.84, sx: 1.12, c: ['leap', 0, 1], e: 'm' }),
      P(pre(140), { y: 1.6 + 0.2 * i, sy: 1.14, tilt: -0.16, c: ['leap', 2, 3], e: 'o' }),
      P(t, { sy: last ? 0.68 : 0.78, sx: last ? 1.34 : 1.2, tilt: 0.2, shake: 0.04, c: ['slam', 3], e: 'i' }),
      P(post(240), { sy: 0.92, sx: 1.06, c: ['slam', 4, 5], e: 'b' }),
    ]),
  ], (s, c) => s.all('boreal-frost-cross', 'ground_center', (i) => ({ scale: i === c.n - 1 ? 1.35 : 1.1 })), { all: true, camera: 'low', dim: 0.4, hold: 240 }),

  bor_refreeze: ritual('special_b', 'guard', (s, c) => s.at(c.first - 480, 'boreal-refreeze', 'actor', { scale: 1.1, priority: 2 }), { camera: 'close', rise: 0, aura: 'ice/ice-crystal' }),
  bor_polar_call: ritual('roar', 'transform2', (s, c) => s.at(c.first - 560, 'boreal-refreeze', 'actor', { scale: 1.45, priority: 2 }).hit(0, 'boreal-polar-lance', 'actor', { scale: 0.8, height: 0 }, 420), { rise: 0.6, dim: 0.5, hold: 640, aura: 'ice/ice-crystal' }),
};

// ------------------------------------------------------------------ Chronos Khepri

const chr = lordKit('khepri-dial');
const KHEPRI: Record<string, EnemyChoreo> = {
  // giơ gậy gọi ba cột nắng, gậy gõ xuống đúng nhịp
  chr_sun_beam: chr((c) => [
    P(c.first - 520, { c: ['windup_a', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(180), { y: 0.35, sy: 1.1, tilt: -0.14, c: ['windup_a', 5], e: 'o' }),
      P(t, { y: 0.05, sy: 0.88, sx: 1.1, tilt: 0.1, c: ['swing_a', 1, 3], e: 'i' }),
      P(post(150), { y: 0.1, z: 0.15 * alt(i), c: ['swing_a', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('khepri-sun-beam', 'target', (i) => ({ scale: 0.85 + 0.15 * i })), { camera: 'low' }),

  // lũ bọ hung tràn ra từ lưng
  chr_scarab_tide: chr((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(300), { w: -0.08, sy: 0.82, sx: 1.16, tilt: -0.1, shake: 0.03, c: ['special_b', 1, 5], e: 'm' }),
    P(t, { w: 0.12, sy: 1.1, sx: 0.98, tilt: 0.16, c: ['special_b2', 1, 3], e: 'i' }),
    P(post(200), { w: 0.08, c: ['special_b2', 4, 5], e: 'o' }),
  ]), (s) => s.all('khepri-scarab-tide', 'ground_center', (i) => ({ scale: 1.05, dz: 0.7 * alt(i) })), { all: true, camera: 'wide' }),

  // hất cồn cát: bay là là rồi vung tay
  chr_dune_wave: chr((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(320), { w: -0.15, y: 0.15, tilt: -0.16, z: 0.5 * alt(i), c: ['dash', 0, 2], e: 'm' }),
    P(t, { w: 0.35, y: 0.3, tilt: 0.2, z: -0.4 * alt(i), sx: 1.18, c: ['swing_b', 1, 3], e: 'i' }),
    P(post(240), { w: 0.2, y: 0.1, c: ['swing_b', 4, 5], e: 'o' }),
  ]), (s) => s.all('khepri-dune-wave', 'ground_center', (i) => ({ scale: 1.15, dz: 0.5 * alt(i) })), { all: true, camera: 'wide' }),

  // chìm nửa người xuống cát, tay trồi bắt chân
  chr_quicksand: chr((c) => [
    P(c.first - 480, { sy: 0.7, sx: 1.1, a: 0.8, c: ['grab', 0, 2], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(180), { w: 0.1 * i, sy: 0.58, sx: 1.2, a: 0.7, shake: 0.02, c: ['grab', 1, 2], e: 'm' }),
      P(t, { w: last ? 0.6 : 0.12 * i, sy: last ? 1.2 : 0.78, y: last ? 0.4 : 0, c: ['grab', 3, 4], e: 'i' }),
      P(post(200), { w: last ? 0.5 : 0.1 * i, sy: 0.9, c: ['grab', 5], e: 'o' }),
    ]),
  ], (s) => s.all('khepri-quicksand', 'ground_target', (i) => ({ scale: 0.8 + 0.15 * i }))),

  // thiên thạch cát: bay cao, ném từng quả
  chr_meteor_sand: chr((c) => [
    P(c.first - 560, { y: 1.2, c: ['leap', 1, 3], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(160), { y: 1.5, tilt: -0.2, z: 0.45 * alt(i), c: ['windup_b', 3, 5], e: 'm' }),
      P(t, { y: last ? 0.2 : 1.25, tilt: 0.22, sx: 1.12, z: -0.2 * alt(i), c: ['swing_b', 1, 3], e: 'i' }),
      P(post(140), { y: last ? 0 : 1.3, c: ['swing_b', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('khepri-meteor-sand', 'targets', (i) => ({ scale: 0.8 + 0.06 * i })), { all: true, camera: 'low', dim: 0.2 }),

  // gậy vọng: bóng của nó đánh lại nhát vừa rồi
  chr_echo_staff: chr((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(220), { w: 0.45, tilt: -0.16, z: 0.35 * alt(i), c: ['windup_a', 2, 5], e: 'o' }),
    P(t, { w: 0.9, tilt: 0.2, sx: 1.16, z: -0.15 * alt(i), c: ['swing_a', 1, 3], e: 'i' }),
    P(post(200), { w: 0.6, c: ['swing_a', 4, 5], e: 'o' }),
  ]), (s) => s.all('khepri-echo-staff', 'target', { scale: 0.95 }), {
    camera: 'close',
    clones: ({ c, alpha, cell }) => c.b.map((t) => ({ dx: 0.4, dz: 0.5, alpha: 0.45 * alpha(t + 120, t + 520), cell: cell('swing_a', 2) })),
  }),

  // xoay đồng hồ: xoay tròn như kim, mỗi nhịp quay chậm hơn
  chr_hourglass_spin: chr((c) => [
    P(c.first - 420, { sy: 1.06, c: ['special_a', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(150), { y: 0.5, spin: i, tilt: -0.08, c: ['special_a', 5], e: 'm' }),
      P(t, { y: 0.6, spin: i + 0.75, sx: 1.12, c: ['special_a2', 1, 3], e: 'l' }),
      P(post(140), { y: 0.5, spin: i + 1, c: ['special_a2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('khepri-clock-hand', 'ground_center', (i) => ({ scale: 1.2, flip: i % 2 === 1 })), { all: true, camera: 'orbit' }),

  // nhịp giả: ảo ảnh đánh trước, thân thật hiện sau lưng mục tiêu
  chr_mirage_tick: chr((c) => [
    P(c.first - 320, { a: 0.8, c: ['windup_a', 0, 4] }),
    P(c.first, { a: 0.2, w: 0.1, c: ['transform', 1, 2], e: 'm' }),
    P(c.last - 520, { a: 0, w: 0.2, e: 'm' }),
    P(c.last - 360, { a: 0, w: 1.45, e: 's' }),
    P(c.last - 180, { a: 1, w: 1.4, tilt: -0.1, y: 0.2, c: ['windup_b', 3, 5], e: 'm' }),
    P(c.last, { w: 1.05, tilt: -0.22, sx: 1.2, c: ['swing_b', 1, 3], e: 'i' }),
    P(c.last + 220, { w: 1, c: ['swing_b', 4, 5], e: 'o' }),
  ], (s, c) => s.hit(0, 'khepri-mirage', 'target', { scale: 0.85 }).hit(c.n - 1, 'khepri-time-cut', 'target', { scale: 1.25 }), {
    camera: 'close',
    clones: ({ c, alpha, cell }) => [-0.7, 0, 0.7].map((dz, i) => ({ dx: 1.2 + 0.5 * i, dz, alpha: 0.5 * alpha(c.first - 260, c.first + 260), cell: cell('swing_a', 2) })),
  }),

  // vành nhật thực: co rồi nở cùng vành lửa
  chr_solar_ring: chr((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(220), { y: 0.6, s: i % 2 ? 1.14 : 0.86, c: ['special_b', 2, 5], e: 'm' }),
    P(t, { y: 0.45, s: i % 2 ? 0.94 : 1.12, shake: 0.02, c: ['special_b2', 1, 3], e: 'i' }),
    P(post(160), { y: 0.4, c: ['special_b2', 4, 5], e: 'o' }),
  ]), (s) => s.all('khepri-solar-ring', 'ground_center', (i) => ({ scale: i % 2 ? 1.4 : 1 })), { all: true, camera: 'wide', dim: 0.35 }),

  // cát đếm ngược: gõ gậy bốn lần, mỗi lần một đồng hồ cát rơi xuống chỗ người đứng và nổ khi cát chảy hết
  chr_sand_timers: chr((c) => [
    P(c.first - 640, { c: ['special_a', 0, 4] }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(160), { y: 0.3, sy: 1.1, tilt: -0.12, c: ['special_a', 5], e: 'o' }),
      P(t, { y: 0.1, sy: 0.9, sx: 1.1, tilt: 0.1 * alt(i), shake: 0.02, c: ['special_a2', 1, 3], e: 'i' }),
      P(post(140), { y: 0.15, c: ['special_a2', 4, 5], e: 'o' }),
    ]),
  ], (s) => s.all('khepri-sand-timer', 'target', (i) => ({ scale: 0.8 + 0.06 * i, rate: 1.2 })), { camera: 'wide', dim: 0.25 }),

  // chẻ giờ: nhảy theo năm chấm trên mặt đồng hồ quanh mục tiêu
  chr_time_split: chr((c) => each<BossPose>(c, (t, i, pre, post) => {
    const a = (i / Math.max(1, c.n)) * Math.PI * 2 - Math.PI / 2;
    return [
      P(pre(120), { w: 1 + 0.35 * Math.cos(a), z: 1.2 * Math.sin(a), y: 0.4, a: 0.15, c: ['dash', 2, 3], e: 'm' }),
      P(t, { w: 1 - 0.2 * Math.cos(a), z: -0.5 * Math.sin(a), tilt: 0.22 * alt(i), sx: 1.26, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 2], e: 'i' }),
      P(post(120), { w: 1 - 0.3 * Math.cos(a), z: -0.8 * Math.sin(a), a: 0.5, c: [i % 2 ? 'swing_b' : 'swing_a', 3, 5], e: 'o' }),
    ];
  }), (s) => s.all('khepri-time-cut', 'target', (i) => ({ scale: 0.8 + 0.1 * i, height: 0.8 + 0.25 * (i % 3) })), { camera: 'orbit', dim: 0.35 }),

  // giờ không: thời gian đứng, nó lơ lửng bất động, mỗi nhịp gật một số
  chr_zero_hour: chr((c) => [
    P(c.first - 760, { c: ['transform', 0, 4] }),
    P(c.first - 220, { y: 1.5, sy: 1.08, shake: 0.02, c: ['transform2', 0, 2], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(150), { y: 1.7, s: 1.04, c: ['special_b', 4, 5], e: 's' }),
      P(t, { y: last ? 0 : 1.6, s: last ? 1.2 : 1.1, sx: 1.08, sy: last ? 0.7 : 1, shake: 0.03, c: last ? ['slam', 3] : ['special_b2', 1, 2], e: 'i' }),
      P(post(150), { y: last ? 0 : 1.65, s: 1.06, c: last ? ['slam', 4, 5] : ['special_b2', 3, 4], e: 'o' }),
    ]),
  ], (s, c) => s.all((i) => (i === c.n - 1 ? 'khepri-zero-hour' : 'khepri-clock-hand'), 'ground_center', (i) => ({ scale: i === c.n - 1 ? 1.35 : 1.15, flip: i % 2 === 1 })).all('khepri-sun-beam', 'targets', { scale: 0.65, priority: 0 }, (i, n) => i < n - 1), { all: true, camera: 'orbit', dim: 0.55, hold: 300 }),

  chr_zero_call: ritual('special_b', 'transform2', (s, c) => s.at(c.first - 560, 'khepri-rewind', 'actor', { scale: 1.35, priority: 2 }), { rise: 0.9, dim: 0.5, hold: 640, spin: 1, aura: 'holy/sunburst' }),
  chr_zero_break: ritual('transform', 'stagger', (s, c) => s.at(c.first - 300, 'khepri-rewind', 'actor', { scale: 1.1 }).hit(0, 'khepri-time-cut', 'actor', { scale: 1.2 }), { rise: 0.06, dim: 0.2, spin: -1 }),
};

// ------------------------------------------------------------------ Leviathan Sovereign

const lev = lordKit('levia-maelstrom');
/** lặn: chìm xuống rồi trồi lên ở (w, z) đúng nhịp */
const dive = (t: number, pre: (ms: number) => number, post: (ms: number) => number, w: number, z: number, high: number): K[] => [
  P(pre(420), { w: w * 0.2, sy: 0.6, sx: 1.2, a: 0.7, c: ['special_a', 3, 5], e: 'i' }),
  P(pre(300), { w: w * 0.4, z: z * 0.5, sy: 0.2, sx: 1.3, a: 0, e: 'i' }),
  P(pre(160), { w, z, sy: 0.3, sx: 1.2, a: 0, e: 's' }),
  P(t, { w, z, y: high, sy: 1.22, sx: 1.06, tilt: -0.1, c: ['special_a2', 1, 3], e: 'o' }),
  P(post(240), { w: w * 0.8, z: z * 0.6, y: 0, sy: 0.84, sx: 1.14, c: ['special_a2', 4, 5], e: 'i' }),
];
const LEVIATHAN: Record<string, EnemyChoreo> = {
  // roi đuôi: hai cặp quất, thân uốn qua lại
  lev_tidal_whip: lev((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(190), { w: 0.25, tilt: -0.14, z: 0.6 * alt(i), c: [i % 2 ? 'windup_b' : 'windup_a', 2, 5], e: 'o' }),
    P(t, { w: 0.6, tilt: 0.18, z: -0.5 * alt(i), sx: 1.2, c: [i % 2 ? 'swing_b' : 'swing_a', 1, 3], e: 'i' }),
    P(post(120), { w: 0.5, z: -0.3 * alt(i), c: [i % 2 ? 'swing_b' : 'swing_a', 4, 5], e: 'o' }),
  ]), (s) => s.all('levia-tail-whip', 'target', (i) => ({ scale: i % 2 ? 1.05 : 0.85 })), { camera: 'close' }),

  // dâng sóng: nhô lên cao rồi đổ người
  lev_swell: lev((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(360), { y: 0.5, sy: 1.14, sx: 0.94, tilt: -0.12, c: ['roar', 0, 2], e: 'm' }),
    P(t, { y: 0, sy: 0.8, sx: 1.2, tilt: 0.1, c: ['roar', 3, 4], e: 'i' }),
    P(post(240), { sy: 0.94, c: ['roar', 5], e: 'b' }),
  ]), (s) => s.all('levia-swell', 'ground_center', (i) => ({ scale: 1.05 + 0.2 * i })), { all: true, camera: 'wide' }),

  // thổi bong bóng: ngực phồng, hai hơi một
  lev_bubble_burst: lev((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(170), { w: -0.05, sx: 1.12, sy: 1.06, tilt: -0.12, c: ['special_b', 2, 5], e: 'm' }),
    P(t, { w: 0.12, sx: 0.94, sy: 0.96, tilt: 0.12, z: 0.12 * alt(i), c: ['special_b2', 1, 2], e: 'o' }),
    P(post(100), { w: 0.08, c: ['special_b2', 3, 5], e: 'm' }),
  ]), (s) => s.all('levia-bubble', 'targets', (i) => ({ scale: 0.85, dx: 0.4 * alt(i) }), (i) => i % 2 === 0), { all: true }),

  // hai nhịp đầu gật nhẹ, đuôi quật rất trễ từ phía sau
  lev_tail_feint: lev((c) => each<BossPose>(c, (t, i, pre, post, last) => (last ? [
    P(pre(480), { w: 0.35, tilt: -0.22, spin: 0.5, c: ['windup_b', 0, 4], e: 'm' }),
    P(pre(130), { w: 0.3, tilt: -0.28, spin: 0.5, shake: 0.03, c: ['windup_b', 5], e: 'm' }),
    P(t, { w: 0.85, tilt: 0.24, spin: 1, sx: 1.3, c: ['swing_b', 1, 3], e: 'i' }),
    P(post(240), { w: 0.6, spin: 1, c: ['swing_b', 4, 5], e: 'o' }),
  ] : [
    P(pre(120), { w: 0.1, y: 0.15, c: ['windup_a', 2, 4], e: 'o' }),
    P(t, { w: 0.22, tilt: 0.08, z: 0.2 * alt(i), c: ['swing_a', 1, 2], e: 'o' }),
    P(post(90), { w: 0.15, c: ['swing_a', 4], e: 'm' }),
  ])), (s, c) => s.all('levia-tail-whip', 'target', { scale: 0.5 }, (i, n) => i < n - 1).hit(c.n - 1, 'levia-tail-whip', 'target', { scale: 1.35 }), { camera: 'close' }),

  // sóng thần: lùi xa kéo nước về rồi cưỡi sóng lao tới
  lev_tsunami: lev((c) => [
    P(c.first - 700, { w: -0.25, tilt: -0.14, c: ['special_b', 0, 4], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post) => [
      P(pre(240), { w: -0.3, y: 0.7, tilt: -0.2, z: 0.4 * alt(i), c: ['special_b', 5], e: 'm' }),
      P(t, { w: 0.35 + 0.08 * i, y: 0.5, tilt: 0.22, z: -0.3 * alt(i), sx: 1.16, c: ['dash', 2, 4], e: 'i' }),
      P(post(180), { w: 0.1, y: 0.2, c: ['dash', 5], e: 'o' }),
    ]),
  ], (s) => s.all('levia-tsunami', 'ground_center', (i) => ({ scale: 1.1, dz: 0.5 * alt(i) }), (i) => i % 2 === 0).all('levia-swell', 'ground_center', { scale: 1 }, (i) => i % 2 === 1), { all: true, camera: 'wide', dim: 0.3 }),

  // hút ngược: cuộn tròn, kéo cả sân về phía nó
  lev_undertow: lev((c) => each<BossPose>(c, (t, i, pre, post) => [
    P(pre(420), { w: 0.1, spin: i, sy: 0.9, c: ['grab', 0, 2], e: 'm' }),
    P(t, { w: -0.2, spin: i + 1, tilt: -0.22, sx: 1.12, c: ['grab', 3, 4], e: 'i' }),
    P(post(260), { w: -0.1, spin: i + 1, c: ['grab', 5], e: 'o' }),
  ]), (s) => s.all('levia-undertow', 'ground_center', (i) => ({ scale: 1.1 + 0.15 * i })), { all: true, camera: 'orbit' }),

  // trồi vọt: phóng khỏi mặt nước, vồng qua đầu đội
  lev_breach: lev((c) => each<BossPose>(c, (t, i, pre, post) => dive(t, pre, post, 0.7 + 0.35 * i, 0.6 * alt(i), 1.6)),
    (s) => s.all('levia-breach', 'ground_center', (i) => ({ scale: 1.1, flip: i % 2 === 1 })), { all: true, camera: 'low', dim: 0.15 }),

  // vực thẳm bốn hàm: lặn, mỗi nhịp há miệng ở một góc
  lev_abyss_quad: lev((c) => each<BossPose>(c, (t, i, pre, post) => dive(t, pre, post, 0.4 + 0.3 * (i % 3), 0.9 * alt(i), 0.5 + 0.2 * i)),
    (s) => s.all('levia-abyss', 'targets', (i) => ({ scale: 0.75 + 0.08 * i })), { all: true, camera: 'wide', dim: 0.45 }),

  // nuốt: rướn cổ đớp, khựng, rồi ngậm miệng
  lev_swallow: lev((c) => [
    P(c.first - 620, { w: 0.1, tilt: -0.16, sy: 1.1, c: ['windup_b', 0, 4], e: 'm' }),
    P(c.first - 120, { w: 0, tilt: -0.28, sy: 1.16, shake: 0.03, c: ['windup_b', 5], e: 'm' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(90), { w: 0.6, y: 0.5, tilt: 0.1, c: ['grab', 1, 2], e: 'i' }),
      P(t, { w: 1.02, y: 0.1, tilt: 0.28, sx: last ? 1.34 : 1.16, sy: 0.86, c: ['grab', 3, 4], e: 'i' }),
      P(post(240), { w: 0.85, y: last ? 0.9 : 0.2, tilt: last ? -0.22 : 0.1, c: ['grab', 5], e: 'o' }),
    ]),
  ], (s, c) => s.hit(c.n - 1, 'levia-swallow', 'target', { scale: 1.1 }).all('levia-abyss', 'target', { scale: 0.7 }, (i, n) => i < n - 1), { camera: 'close', dim: 0.35 }),

  // xoáy hút đáy biển: cuộn mình xoay giữa sân, ba vòng sóng siết dần vào tâm, rồi cột nước phụt lên
  lev_maelstrom: lev((c) => [
    P(c.first - 700, { c: ['transform', 0, 4] }),
    P(c.first - 260, { w: -0.1, y: 0.6, sy: 1.1, c: ['grab', 0, 2], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(100), { w: -0.1, y: last ? 1.2 : 0.6, spin: i + 0.5, sy: 0.92, c: last ? ['special_b', 4, 5] : ['grab', 2, 3], e: 'm' }),
      P(t, { w: last ? 0.3 : -0.15, y: last ? 0 : 0.5, spin: i + 1, sx: last ? 1.34 : 1.12, sy: last ? 0.72 : 0.94, shake: last ? 0.04 : 0.02, c: last ? ['slam', 3] : ['grab', 4], e: 'i' }),
      P(post(80), { y: last ? 0 : 0.55, spin: i + 1, c: last ? ['slam', 4, 5] : ['grab', 5], e: 'o' }),
    ]),
  ], (s, c) => s.hit(c.n - 1, 'levia-vortex', 'ground_center', { scale: 1.15 }).all('levia-swell', 'targets', { scale: 0.45, priority: 0 }, (i, n) => i % 2 === 0 && i < n - 1), { all: true, camera: 'orbit', dim: 0.45, hold: 280 }),

  // đại hồng thủy: bay quanh trung tâm, mỗi cặp nhịp đổ một bức tường nước
  lev_deluge: lev((c) => [
    P(c.first - 800, { c: ['transform', 0, 4] }),
    P(c.first - 240, { y: 1.4, sy: 1.12, c: ['transform2', 0, 3], e: 'o' }),
    ...each<BossPose>(c, (t, i, pre, post, last) => [
      P(pre(150), { w: 0.2, y: 1.7, z: 0.9 * alt(i >> 1), tilt: -0.18, c: ['special_b', 3, 5], e: 'm' }),
      P(t, { w: last ? 0.6 : 0.3, y: last ? 0 : 1.1, z: last ? 0 : 0.6 * alt(i >> 1), tilt: 0.2, sx: last ? 1.34 : 1.14, sy: last ? 0.72 : 0.94, shake: 0.03, c: last ? ['slam', 3] : ['special_b2', 1, 3], e: 'i' }),
      P(post(130), { w: 0.2, y: last ? 0 : 1.3, c: last ? ['slam', 4, 5] : ['special_b2', 4, 5], e: 'o' }),
    ]),
  ], (s, c) => s.all('levia-deluge', 'ground_center', (i) => ({ scale: 1 + 0.06 * i, dz: 0.6 * alt(i >> 1) }), (i, n) => i % 2 === 0 || i === n - 1).all('levia-swell', 'targets', { scale: 0.5, priority: 0 }, (i) => i % 2 === 1), { all: true, camera: 'orbit', dim: 0.55, hold: 300 }),

  // lặn thật sự biến mất dưới mặt nước
  lev_dive: lord({
    camera: 'wide', dim: 0.15, hold: 260,
    keys: (c) => [
      P(c.first - 520, { c: ['special_a', 0, 3] }),
      P(c.first - 160, { y: 1, sy: 1.14, tilt: -0.2, c: ['leap', 2, 3], e: 'o' }),
      P(c.first, { y: 0, sy: 0.7, sx: 1.2, tilt: 0.4, c: ['special_a', 4, 5], e: 'i' }),
      P(c.first + 220, { sy: 0.2, sx: 1.4, a: 0.1, c: ['special_a', 5], e: 'i' }),
      P(c.first + 520, { sy: 0.2, sx: 1.2, a: 0.2, e: 'm' }),
    ],
    fx: (s) => s.hit(0, 'levia-dive', 'actor', { scale: 1.1, priority: 2 }),
  }),

  lev_deluge_call: ritual('roar', 'transform2', (s, c) => s.at(c.first - 560, 'levia-undertow', 'actor', { scale: 1.3, priority: 2 }).hit(0, 'levia-swell', 'ground_center', { scale: 1.3 }, 420), { rise: 0.8, dim: 0.5, hold: 640, aura: 'lightning/storm-cloud' }),
};
export const LORDS_A: Readonly<Record<string, EnemyChoreo>> = { ...SYLVAN, ...BOREAL, ...KHEPRI, ...LEVIATHAN };
export { P as key };
