/** Vũ đạo riêng của 20 Gác Cổng và 7 Quán Quân. */

import { act, type Act, type Build, type FoeSpec, type Fx, type Sig, type Style } from './foe-choreo-acts';
import type { EnemyChoreo } from './battle-contracts';
import type { Tint } from './foe-choreo-core';

type Extra = Omit<Partial<FoeSpec>, 'el' | 'build' | 'acts' | 'fx'>;
/** Bộ đòn của một con: [đuôi id, chuỗi động tác, hiệu ứng, thêm]. */
export type MoveRow = readonly [tail: string, acts: string, fx?: readonly Fx[], extra?: Extra];

/**
 * Nết riêng từng con (xem `Style`): cùng một động tác chung nhưng con nặng nề lấy đà lâu, con lom khom chúi thấp,
 * con lạng lách đổi bên, con bay lơ lửng cao hơn. Quái thường và thú có bộ động tác riêng hẳn (foe-choreo-species.ts).
 */
const STYLE: Readonly<Record<string, Style>> = {
  meadow_stag: [0.9, 0.1, 0.12, 0.2, 0.25, 1, 0],
  moss_sentinel: [1.4, 0, -0.06, 0, 0, 1.4, 0],
  gale_wolf: [0.75, 0, 0.18, 0.45, 0.1, 0.9, 0.1],
  frost_golem: [1.5, 0, 0.04, 0.1, 0, 1.6, 0],
  snow_prowler: [0.8, 0, 0.22, 0.3, 0, 0.8, 0.2],
  glacier_lancer: [1.05, 0.2, -0.1, 0, 0.3, 0.9, 0.15],
  dune_scorpio: [1.1, 0, 0.1, 0.55, 0, 1.1, 0],
  sun_ushabti: [1.25, 0, 0, 0, 0, 1.2, 0],
  mirage_raider: [0.85, 0.15, -0.08, 0.6, 0.2, 0.85, 0.3],
  abyss_serpent: [1.15, 0.1, 0.16, 0.7, 0, 1.2, 0],
  coral_warden: [1.3, 0, -0.1, 0.15, 0, 1.3, 0.1],
  kraken_spawn: [1, 0.05, 0.08, 0.35, 0.1, 1.5, 0],
  magma_automaton: [1.35, 0, 0.06, 0, 0.05, 0.7, 0],
  cinder_drake: [1, 0.4, 0.14, 0.3, 0.4, 1, 0],
  forge_executioner: [1.45, 0, 0.16, 0.05, 0, 1.25, 0.2],
  night_stalker: [0.7, 0, 0.2, 0.5, 0, 0.8, 0.35],
  luna_kitsune: [0.9, 0.3, 0.08, 0.4, 0.35, 0.9, 0],
  eclipse_judge: [1.3, 0.3, -0.12, 0, 0, 0.8, 0],
  aurora_archon_left: [1.1, 0.35, 0.1, 0.25, 0.2, 0.9, 0],
  aurora_archon_right: [1.15, 0.4, -0.06, -0.25, 0.25, 0.95, 0.1],
  champ_straw_sentinel: [1.2, 0, 0.2, 0.2, 0.1, 1.3, 0],
  champ_frost_postmaster: [1, 0.3, -0.08, 0.2, 0.1, 1, 0.1],
  champ_sunpot_cook: [0.95, 0, 0.1, 0.3, 0.3, 1.25, 0],
  champ_anchor_captain: [1.2, 0, 0.18, 0.15, 0, 1.1, 0.25],
  champ_iron_anchor: [1.4, 0, 0.12, 0, 0, 1.35, 0.1],
  champ_hollow_captain: [0.9, 0.15, -0.14, 0.35, 0.1, 0.9, 0.2],
  champ_patchwork_guardian: [1.3, 0, -0.04, 0.1, 0.15, 1.45, 0],
  champ_undying_lantern: [1.05, 0.25, 0.06, 0.3, 0.15, 1, 0],
  // bộ đòn chung theo tính cách AI
  brute: [1.3, 0, 0.1, 0, 0, 1.3, 0],
  skr: [0.8, 0, 0.15, 0.35, 0.1, 0.9, 0.1],
  cst: [1.1, 0.3, -0.06, 0.1, 0.1, 0.9, 0],
  grd: [1.2, 0, -0.05, 0, 0, 1.2, 0.05],
  bst: [0.85, 0, 0.18, 0.25, 0.15, 1, 0],
  swm: [0.9, 0.05, 0.1, 0.4, 0.2, 1.1, 0],
};
/** tên ngắn trong bộ đòn Quán Quân → tên đầy đủ */
const ALIAS: Readonly<Record<string, string>> = {
  champ_straw: 'champ_straw_sentinel', champ_post: 'champ_frost_postmaster', champ_cook: 'champ_sunpot_cook', champ_anchor: 'champ_anchor_captain',
  champ_hollow: 'champ_hollow_captain', champ_patch: 'champ_patchwork_guardian', champ_lantern: 'champ_undying_lantern',
};
export const styleOf = (key: string): Style | undefined => STYLE[ALIAS[key] ?? key];

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Cùng một con, hai đòn cùng động tác vẫn lệch nhau chút ít theo id đòn. */
export function salted(st: Style | undefined, h: number): Style | undefined {
  if (!st) return undefined;
  const [lead, lift, lean, sway, hop, squash, back] = st;
  return [lead * (0.92 + (h % 5) * 0.04), lift, lean + (((h >>> 4) % 3) - 1) * 0.05, sway + (((h >>> 7) % 3) - 1) * 0.12, hop, squash, back];
}

/** Bộ đòn của một con. Tên động tác tra trong `own` (động tác riêng của loài) trước, rồi mới tới kho chung. */
export function kitOf(key: string, el: Tint, build: Build, rows: readonly MoveRow[], own?: { acts: Readonly<Record<string, Sig>>; trail?: Fx; mark?: Fx }): [string, EnemyChoreo][] {
  return rows.map(([tail, acts, fx, extra]) => [`${key}_${tail}`, act({
    el, build, acts: acts.split(' ').map((a) => own?.acts[a] ?? (a as Act)), fx, style: own ? undefined : salted(styleOf(key), hash(`${key}_${tail}`)), trail: own?.trail, mark: fx ? undefined : own?.mark, ...extra,
  })]);
}

const WIDE: Extra = { all: true, camera: 'wide' };
const LOW: Extra = { all: true, camera: 'low' };
const CLOSE: Extra = { camera: 'close' };
const STILL: Extra = { quiet: true, camera: 'close', hold: 260 };

export const GATE_CHOREO: Readonly<Record<string, EnemyChoreo>> = Object.fromEntries([
  // ------------------------------------------------ vùng 1
  ...kitOf('meadow_stag', 'verdant', 'swift', [
    ['antler_toss', 'rush toss', [['foe-verdant-rend', 'target', 0.9, 'f'], ['melee/uppercut', 'target', 1.1, 'l']], CLOSE],
    ['stampede', 'stomp rush', [['sylvan-quake', 'ground_center', 0.6, 'f'], ['foe-verdant-slam', 'targets', 0.9, 'l']], { ...LOW, ghosts: 4 }],
    ['special', 'roar leap', [['nature/thorns', 'target', 1, 'm'], ['foe-verdant-slam', 'target', 1.2, 'l']], { dim: 0.2 }],
    ['special_aoe', 'leap', [['sylvan-thorn-tempest', 'ground_center', 0.6]], { ...LOW, dim: 0.25 }],
  ]),
  ...kitOf('moss_sentinel', 'verdant', 'heavy', [
    ['log_roll', 'lob roll', [['sylvan-trunk-slam', 'target', 0.75, 'f'], ['foe-verdant-slam', 'target', 1.1, 'l']], CLOSE],
    ['spore_puff', 'breath cast', [['sylvan-spore', 'ground_center', 0.7]], WIDE],
    ['special', 'slam', [['foe-verdant-slam', 'target', 1.2], ['nature/earth-spike', 'target', 0.8, 'l']], { camera: 'low', dim: 0.2 }],
    ['special_aoe', 'stomp', [['sylvan-quake', 'ground_center', 0.9]], LOW],
  ]),
  ...kitOf('gale_wolf', 'verdant', 'swift', [
    ['gust_dash', 'pass pass bite', [['foe-verdant-rend', 'target', 0.95, 'm'], ['foe-bite', 'target', 1.1, 'l']], { ...CLOSE, ghosts: 2 }],
    ['howl_cut', 'roar sweep', [['foe-warcry', 'actor', 1, 'f'], ['foe-verdant-rend', 'targets', 1.1, 'l']], WIDE],
    ['hunt', 'rush pass bite', [['melee/claw-swipe', 'target', 1, 'm'], ['foe-bite', 'target', 1.2, 'l']], { camera: 'close', dim: 0.2 }],
    ['special', 'blink bite', [['foe-verdant-rend', 'target', 0.9, 'm'], ['foe-bite', 'target', 1.35, 'l']], { dim: 0.3, ghosts: 3 }],
    ['special_aoe', 'roar', [['foe-warcry', 'actor', 1.3], ['foe-verdant-burst', 'targets', 1]], { ...WIDE, dim: 0.25 }],
  ]),
  // ------------------------------------------------ vùng 2
  ...kitOf('frost_golem', 'frost', 'heavy', [
    ['boulder', 'lob', [['nature/boulder', 'target', 1.1], ['foe-frost-slam', 'target', 0.9]], { camera: 'low' }],
    ['quake', 'stomp slam', [['sylvan-quake', 'ground_center', 0.7, 'f'], ['foe-frost-slam', 'targets', 1, 'l']], LOW],
    ['burst', 'curl', [['boreal-glacier', 'ground_center', 0.75], ['foe-frost-burst', 'targets', 1.1]], { ...LOW, dim: 0.3 }],
    ['special', 'slam', [['boreal-armor-break', 'target', 0.8], ['foe-frost-slam', 'target', 1.2]], { camera: 'low', dim: 0.2 }],
    ['special_aoe', 'leap', [['foe-frost-slam', 'targets', 1], ['ice/snowflake-burst', 'ground_center', 1.2, 'l']], LOW],
  ]),
  ...kitOf('snow_prowler', 'frost', 'swift', [
    ['flurry', 'flurry flurry flurry blink', [['melee/claw-swipe', 'target', 0.95, 'm'], ['foe-frost-rend', 'target', 1.2, 'l']], CLOSE],
    ['whiteout', 'cast pass', [['foe-frost-burst', 'targets', 0.8, 'f'], ['foe-frost-rend', 'targets', 1, 'l']], { ...WIDE, dim: 0.3 }],
    ['ambush', 'burrow', [['ice/ice-shatter', 'target', 1], ['foe-bite', 'target', 1.2]], { camera: 'close', dim: 0.25 }],
    ['special', 'blink', [['foe-frost-rend', 'target', 1.2], ['melee/claw-swipe', 'target', 1.1]], { dim: 0.3, ghosts: 3 }],
    ['special_aoe', 'pass', [['foe-frost-rend', 'targets', 1.1]], { ...WIDE, ghosts: 4, dim: 0.25 }],
  ]),
  ...kitOf('glacier_lancer', 'frost', 'swift', [
    ['vault', 'leap', [['boreal-shatter-thrust', 'target', 0.8]], { camera: 'low' }],
    ['spiral', 'lance spin lance lance', [['boreal-lance-thrust', 'target', 0.75, 'm'], ['foe-frost-rend', 'target', 1.2, 'l']], CLOSE],
    ['volley', 'hover', [['boreal-icicle', 'targets', 0.75]], WIDE],
    ['special', 'lance', [['boreal-lance-thrust', 'target', 1]], { camera: 'close', dim: 0.2 }],
    ['special_aoe', 'hover', [['boreal-polar-lance', 'targets', 0.6]], { ...WIDE, dim: 0.3 }],
  ]),
  // ------------------------------------------------ vùng 3
  ...kitOf('dune_scorpio', 'solar', 'low', [
    ['burrow', 'burrow', [['khepri-quicksand', 'ground_target', 0.75], ['foe-solar-rend', 'target', 1.1]], { camera: 'low' }],
    ['tail_storm', 'lash lash lash', [['foe-solar-rend', 'targets', 1], ['khepri-dune-wave', 'ground_center', 0.7, 'l']], WIDE],
    ['special', 'fake lash', [['foe-solar-rend', 'target', 0.5, 'm'], ['nature/acid-splash', 'target', 1.1, 'l'], ['foe-solar-rend', 'target', 1.2, 'l']], { dim: 0.25 }],
    ['special_aoe', 'lob', [['nature/acid-splash', 'targets', 1, 'a', { tint: 'verdant' }]], { ...WIDE, dim: 0.2 }],
  ]),
  ...kitOf('sun_ushabti', 'solar', 'heavy', [
    ['ray_fan', 'cast cast cast', [['khepri-sun-beam', 'targets', 0.65]], LOW],
    ['stone_palm', 'slam', [['foe-solar-slam', 'target', 1.2], ['khepri-dial', 'ground_target', 0.6, 'l']], { camera: 'low' }],
    ['special', 'cast slam', [['holy/smite', 'target', 0.9, 'm'], ['foe-solar-slam', 'target', 1.3, 'l']], { camera: 'low', dim: 0.25 }],
    ['special_aoe', 'cast', [['khepri-solar-ring', 'ground_center', 0.9]], { ...WIDE, dim: 0.35 }],
  ]),
  ...kitOf('mirage_raider', 'solar', 'swift', [
    ['triple_ghost', 'blink blink blink', [['khepri-mirage', 'target', 0.55, 'm'], ['khepri-time-cut', 'target', 0.8, 'l']], { ...CLOSE, ghosts: 3 }],
    ['sand_kick', 'sweep rush', [['khepri-dune-wave', 'ground_target', 0.5, 'f'], ['foe-solar-rend', 'target', 1.1, 'l']]],
    ['special', 'fake blink', [['khepri-mirage', 'target', 0.6, 'm'], ['khepri-time-cut', 'target', 0.95, 'l']], { dim: 0.3, ghosts: 2 }],
    ['special_aoe', 'pass', [['khepri-time-cut', 'targets', 0.7]], { ...WIDE, ghosts: 5, dim: 0.3 }],
  ]),
  // ------------------------------------------------ vùng 4
  ...kitOf('abyss_serpent', 'tide', 'low', [
    ['tail_ring', 'spin lash', [['levia-swell', 'ground_center', 0.6, 'f'], ['foe-tide-rend', 'targets', 1, 'l']], WIDE],
    ['bite_chain', 'bite bite bite burrow', [['foe-bite', 'target', 1, 'm'], ['levia-abyss', 'target', 0.6, 'l']], CLOSE],
    ['special', 'bite burrow', [['foe-bite', 'target', 1, 'm'], ['levia-breach', 'target', 0.6, 'l']], { dim: 0.3 }],
    ['special_aoe', 'spin', [['levia-undertow', 'ground_center', 0.85]], { ...WIDE, dim: 0.25 }],
  ]),
  ...kitOf('coral_warden', 'tide', 'heavy', [
    ['shell_spin', 'roll spin roll', [['foe-tide-slam', 'targets', 0.9]], WIDE],
    ['bubble_shot', 'shoot shoot', [['levia-bubble', 'target', 0.65]]],
    ['special', 'curl slam', [['foe-tide-slam', 'target', 1, 'm'], ['levia-swell', 'ground_target', 0.6, 'l'], ['foe-tide-slam', 'target', 1.25, 'l']], { camera: 'low', dim: 0.2 }],
    ['special_aoe', 'stomp', [['levia-swell', 'ground_center', 0.9]], LOW],
  ]),
  ...kitOf('kraken_spawn', 'tide', 'low', [
    ['ink', 'breath', [['shadow/shadow-tendrils', 'targets', 0.9, 'a', { tint: 'tide' }], ['foe-tide-burst', 'targets', 0.9]], { ...WIDE, dim: 0.3 }],
    ['grapple', 'pull lash pull', [['levia-tail-whip', 'target', 0.6], ['water/splash', 'target', 1, 'l']], CLOSE],
    ['frenzy', 'lash sweep slam spin', [['levia-tail-whip', 'targets', 0.65]], { ...WIDE, dim: 0.2 }],
    ['special', 'lash lash pull', [['levia-tail-whip', 'target', 0.7, 'm'], ['levia-abyss', 'target', 0.7, 'l']], { dim: 0.35 }],
    ['special_aoe', 'spin', [['levia-undertow', 'ground_center', 0.95]], { ...WIDE, dim: 0.35, camera: 'orbit' }],
  ]),
  // ------------------------------------------------ vùng 5
  ...kitOf('magma_automaton', 'pyre', 'heavy', [
    ['piston', 'rush slam rush slam', [['foe-pyre-rend', 'target', 0.9, 'e'], ['foe-pyre-slam', 'target', 1, 'o']], CLOSE],
    ['steam_jet', 'breath breath', [['vulcan-blast', 'actor', 0.7]], WIDE],
    ['seal', 'curl', [['foe-guard', 'actor', 1.1], ['vulcan-overheat', 'actor', 0.6]], STILL],
    ['blast', 'roar', [['vulcan-cataclysm', 'ground_center', 0.7]], { ...LOW, dim: 0.4 }],
    ['special', 'cast slam', [['vulcan-overheat', 'actor', 0.6, 'f'], ['vulcan-hammer', 'target', 0.85, 'l']], { camera: 'low', dim: 0.25 }],
    ['special_aoe', 'breath', [['vulcan-molten-wave', 'ground_center', 0.8]], WIDE],
  ]),
  ...kitOf('cinder_drake', 'pyre', 'float', [
    ['fire_line', 'swoop breath swoop', [['foe-pyre-burst', 'target', 0.9], ['vulcan-molten-wave', 'ground_target', 0.45, 'e']]],
    ['tail_whip', 'lash lash', [['foe-pyre-rend', 'targets', 1.1]], WIDE],
    ['rise', 'hold', [['foe-dash', 'actor', 1.1], ['foe-pyre-burst', 'actor', 0.7]], { ...STILL, camera: 'low' }],
    ['dive', 'leap', [['vulcan-slag', 'target', 0.9], ['foe-pyre-slam', 'target', 1.3]], { camera: 'low', dim: 0.3 }],
    ['special', 'fake breath', [['foe-pyre-burst', 'target', 0.5, 'm'], ['vulcan-blast', 'actor', 0.8, 'l']], { dim: 0.25 }],
    ['special_aoe', 'swoop', [['foe-pyre-burst', 'targets', 1.1]], { ...WIDE, dim: 0.2 }],
  ]),
  ...kitOf('forge_executioner', 'pyre', 'heavy', [
    ['chain_hook', 'pull slam', [['vulcan-chain', 'target', 0.75, 'f'], ['melee/heavy-cleave', 'target', 1.1, 'l']], CLOSE],
    ['ground_split', 'slam', [['vulcan-eruption', 'ground_center', 0.8], ['foe-pyre-slam', 'targets', 1]], LOW],
    ['sentence', 'hold', [['foe-warn-ring', 'ground_target', 0.9, 'a', { priority: 2 }], ['foe-warcry', 'actor', 1]], STILL],
    ['stumble', 'curl', [['foe-smoke', 'actor', 1]], STILL],
    ['execute', 'leap', [['melee/scythe-reap', 'target', 1.2], ['vulcan-hammer', 'target', 0.85]], { camera: 'close', dim: 0.45 }],
    ['special', 'fake slam', [['foe-pyre-rend', 'target', 0.5, 'm'], ['melee/heavy-cleave', 'target', 1.3, 'l'], ['foe-pyre-slam', 'target', 1.1, 'l']], { camera: 'low', dim: 0.3 }],
    ['special_aoe', 'slam', [['vulcan-eruption', 'ground_center', 1]], { ...LOW, dim: 0.3 }],
  ]),
  // ------------------------------------------------ vùng 6
  ...kitOf('night_stalker', 'astral', 'swift', [
    ['shadow_step', 'blink blink blink', [['foe-astral-rend', 'target', 0.95, 'm'], ['nocturne-crescent', 'target', 0.65, 'l']], { ...CLOSE, dim: 0.2 }],
    ['knife_rain', 'hover hover hover', [['nocturne-needle', 'targets', 0.65]], { ...WIDE, dim: 0.2 }],
    ['late', 'fake blink', [['foe-astral-rend', 'target', 0.45, 'm'], ['nocturne-late', 'target', 0.8, 'l']], { dim: 0.3 }],
    ['pair', 'flurry flurry', [['melee/dagger-flurry', 'target', 0.95, 'f'], ['foe-astral-rend', 'target', 1.2, 'l']], { ...CLOSE, ghosts: 1 }],
    ['special', 'flurry flurry blink', [['melee/dagger-flurry', 'target', 0.9, 'm'], ['nocturne-crescent', 'target', 0.85, 'l']], { dim: 0.4, ghosts: 2 }],
    ['special_aoe', 'cast', [['nocturne-late', 'targets', 0.75]], { ...WIDE, dim: 0.5 }],
  ]),
  ...kitOf('luna_kitsune', 'astral', 'swift', [
    ['foxfire_ring', 'spin cast spin', [['foe-astral-burst', 'targets', 0.85]], { ...WIDE, dim: 0.2 }],
    ['tail_lash', 'lash lash lash', [['foe-astral-rend', 'target', 0.95], ['foe-astral-burst', 'target', 0.9, 'l']], CLOSE],
    ['special', 'cast leap', [['foe-astral-bolt', 'target', 1, 'm'], ['nocturne-moon-rain', 'target', 0.6, 'l']], { dim: 0.35, ghosts: 3 }],
    ['special_aoe', 'spin', [['nocturne-moth', 'targets', 0.7]], { ...WIDE, camera: 'orbit', dim: 0.3, ghosts: 2 }],
  ]),
  ...kitOf('eclipse_judge', 'astral', 'float', [
    ['gavel_wave', 'slam slam', [['melee/hammer-smash', 'ground_center', 1.2], ['foe-astral-slam', 'targets', 0.9]], LOW],
    ['chain_decree', 'pull shoot slam', [['nocturne-blood-tie', 'target', 0.65, 'm'], ['foe-astral-slam', 'target', 1.2, 'l']], { dim: 0.25 }],
    ['verdict', 'slam', [['nocturne-eclipse', 'ground_target', 0.6], ['foe-astral-slam', 'target', 1.25]], { camera: 'low', dim: 0.4 }],
    ['special', 'cast slam', [['nocturne-blood-tie', 'target', 0.7, 'm'], ['foe-astral-slam', 'target', 1.35, 'l']], { camera: 'low', dim: 0.4 }],
    ['special_aoe', 'cast', [['nocturne-eclipse', 'ground_center', 0.85]], { ...WIDE, dim: 0.5 }],
  ]),
  // ------------------------------------------------ vùng 7
  ...kitOf('aurora_archon_left', 'astral', 'float', [
    ['feather_spears', 'hover hover hover lance', [['foe-astral-rend', 'target', 0.85, 'm'], ['sera-starblade', 'target', 0.8, 'l']]],
    ['halo_slam', 'hover slam', [['sera-symphony', 'ground_center', 0.55, 'f'], ['foe-astral-slam', 'targets', 1.1, 'l']], LOW],
    ['special', 'flurry flurry swoop', [['sera-starblade', 'target', 0.65, 'm'], ['sera-starblade', 'target', 1, 'l']], { camera: 'close', dim: 0.3 }],
    ['special_aoe', 'swoop', [['sera-ribbon', 'ground_center', 0.85]], { ...WIDE, dim: 0.3 }],
  ]),
  ...kitOf('aurora_archon_right', 'astral', 'float', [
    ['prism_sweep', 'sweep sweep sweep', [['sera-prism-ray', 'actor', 0.8], ['foe-astral-burst', 'targets', 0.6, 'a', { priority: 0 }]], WIDE],
    ['light_lance', 'lance', [['sera-prism-ray', 'actor', 1], ['foe-astral-rend', 'target', 1.3]], { camera: 'close', dim: 0.25 }],
    ['special', 'shoot lance', [['sera-prism-ray', 'actor', 0.7, 'm'], ['sera-starblade', 'target', 1, 'l']], { dim: 0.3 }],
    ['special_aoe', 'cast', [['sera-comet', 'targets', 0.75]], { ...WIDE, dim: 0.35 }],
  ]),

  // ------------------------------------------------ Quán Quân
  ...kitOf('champ_straw', 'verdant', 'heavy', [
    ['sickle', 'sweep sweep', [['melee/scythe-reap', 'target', 0.85], ['foe-verdant-rend', 'target', 0.9]], CLOSE],
    ['crow_flock', 'cast cast cast cast', [['nocturne-moth', 'targets', 0.6, 'a', { priority: 0 }], ['foe-verdant-rend', 'targets', 0.75]], WIDE],
    ['thresh', 'slam slam', [['sylvan-quake', 'ground_center', 0.75], ['foe-verdant-slam', 'targets', 0.8]], LOW],
    ['rattle', 'hold', [['foe-warcry', 'actor', 1]], STILL],
    ['harvest', 'sweep sweep sweep spin leap', [['melee/scythe-reap', 'targets', 0.8, 'm'], ['sylvan-thorn-tempest', 'ground_center', 0.8, 'l']], { ...WIDE, camera: 'orbit', dim: 0.35 }],
  ]),
  ...kitOf('champ_post', 'frost', 'float', [
    ['ice_letter', 'shoot shoot', [['foe-frost-bolt', 'target', 1]]],
    ['cold_breath', 'breath breath', [['boreal-glacier', 'ground_center', 0.6], ['foe-frost-burst', 'targets', 0.7]], WIDE],
    ['stamp_wheel', 'spin slam spin slam', [['foe-frost-slam', 'target', 0.9], ['boreal-crest', 'ground_target', 0.45, 'l']], CLOSE],
    ['ledger', 'hold', [['boreal-refreeze', 'actor', 0.6]], STILL],
    ['long_night', 'cast hover cast hover', [['boreal-polar-lance', 'targets', 0.6]], { ...LOW, dim: 0.5 }],
  ]),
  ...kitOf('champ_cook', 'solar', 'swift', [
    ['ladle', 'sweep toss', [['melee/uppercut', 'target', 1], ['foe-solar-rend', 'target', 0.9]], CLOSE],
    ['fire_sand', 'lob lob lob', [['khepri-meteor-sand', 'targets', 0.6]], WIDE],
    ['taste', 'fake slam', [['foe-smoke', 'actor', 0.7, 'm'], ['foe-solar-slam', 'target', 1.2, 'l']], CLOSE],
    ['stir', 'hold', [['foe-mend', 'actor', 0.9]], STILL],
    ['boil_over', 'stomp cast', [['foe-pyre-burst', 'targets', 0.85], ['khepri-solar-ring', 'ground_center', 0.7, 'l']], { ...WIDE, dim: 0.2 }],
  ]),
  ...kitOf('champ_anchor', 'tide', 'heavy', [
    ['chain_whip', 'lash lash', [['levia-tail-whip', 'target', 0.75]], CLOSE],
    ['swing', 'spin spin', [['foe-tide-slam', 'targets', 0.9], ['levia-swell', 'ground_center', 0.6, 'l']], WIDE],
    ['hook', 'pull pull slam', [['vulcan-chain', 'target', 0.65, 'm'], ['foe-tide-slam', 'target', 1.2, 'l']], CLOSE],
    ['haul', 'curl', [['foe-guard', 'actor', 1]], STILL],
    ['drop', 'lob lob leap', [['levia-swell', 'ground_center', 0.7, 'm'], ['levia-breach', 'ground_center', 0.75, 'l'], ['foe-tide-slam', 'targets', 1, 'l']], { ...LOW, dim: 0.3 }],
  ]),
  ...kitOf('champ_hollow', 'pyre', 'heavy', [
    ['greatblade', 'drag slam', [['melee/heavy-cleave', 'target', 1.1], ['foe-pyre-slam', 'target', 1.1, 'l']], { camera: 'low' }],
    ['ember_fan', 'sweep sweep sweep', [['foe-pyre-burst', 'targets', 0.75]], WIDE],
    ['drag_blade', 'drag drag drag', [['foe-pyre-rend', 'target', 1], ['vulcan-molten-wave', 'ground_target', 0.4, 'l']], CLOSE],
    ['pass_ember', 'hold', [['vulcan-slag', 'target', 0.5], ['foe-warn-ring', 'ground_target', 0.8, 'a', { priority: 2 }]], STILL],
    ['last_watch', 'leap slam', [['vulcan-eruption', 'ground_center', 0.8, 'm'], ['vulcan-cataclysm', 'ground_center', 0.85, 'l']], { ...LOW, dim: 0.45 }],
  ]),
  ...kitOf('champ_patch', 'astral', 'heavy', [
    ['paw', 'rush slam rush', [['melee/claw-swipe', 'target', 1.1, 'm'], ['foe-astral-slam', 'target', 1.1, 'l']], CLOSE],
    ['stuffing', 'lob lob', [['foe-astral-burst', 'targets', 0.75], ['foe-astral-slam', 'targets', 0.7]], WIDE],
    ['hug', 'fake rush', [['spawn/poof', 'target', 0.8, 'm'], ['foe-astral-slam', 'target', 1.3, 'l']], CLOSE],
    ['sew', 'curl', [['foe-mend', 'actor', 1], ['nocturne-weave', 'actor', 0.5]], STILL],
    ['tumble', 'roll roll roll leap', [['foe-astral-slam', 'targets', 0.85, 'm'], ['sylvan-quake', 'ground_center', 0.9, 'l']], { ...LOW, dim: 0.15 }],
  ]),
  ...kitOf('champ_lantern', 'astral', 'float', [
    ['spark', 'hover hover hover', [['foe-solar-bolt', 'target', 0.9]]],
    ['flare', 'cast cast', [['khepri-solar-ring', 'ground_center', 0.75]], { ...WIDE, dim: 0.35 }],
    ['halo', 'spin spin spin', [['foe-solar-burst', 'targets', 0.8]], WIDE],
    ['trim', 'hold', [['sera-breath', 'actor', 0.55]], STILL],
    ['seven', 'hover cast hover cast hover cast slam', [['foe-solar-bolt', 'targets', 0.8, 'm'], ['sera-first-light', 'ground_center', 0.75, 'l']], { ...LOW, camera: 'orbit', dim: 0.5 }],
  ]),
]);
