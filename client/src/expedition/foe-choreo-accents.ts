/**
 * Lớp phụ của mỗi hiệu ứng địch: bụi, khói, tia, vết nứt lấy từ bộ pixelfx gốc, tô lại màu nguyên tố của con đó.
 * Lớp phụ luôn chạm cùng lúc với hiệu ứng chính và bị bỏ trước tiên khi máy quá tải.
 */

import type { BaseFx, FoeFx } from './foe-choreo-fx';
import type { Tint } from './foe-choreo-core';

export type Accent = readonly [fx: BaseFx, scale?: number, tint?: Tint];

const BOSS_TINT: readonly [string, Tint][] = [
  ['sylvan', 'verdant'], ['boreal', 'frost'], ['khepri', 'solar'], ['levia', 'tide'], ['vulcan', 'pyre'], ['nocturne', 'astral'], ['sera', 'astral'],
];
/** Đã đúng màu sẵn, tô lại chỉ tốn bộ nhớ. */
const NATIVE: Partial<Record<Tint, RegExp>> = { verdant: /^nature\//, frost: /^ice\//, tide: /^water\//, pyre: /^(fire|explosions)\//, astral: /^arcane\// };

const BOSS: Partial<Record<FoeFx, readonly Accent[]>> = {
  'sylvan-vine-lash': [['nature/vine-whip', 0.7]],
  'sylvan-quake': [['nature/quake', 0.9], ['impacts/ground-slam', 0.7]],
  'sylvan-impale': [['nature/thorns', 0.7]],
  'sylvan-trunk-slam': [['impacts/ground-slam', 0.9]],
  'sylvan-petal': [['pickups/collect-burst', 0.9]],
  'sylvan-spore': [['spawn/poof', 1]],
  'sylvan-canopy': [['impacts/heavy-landing', 0.8]],
  'sylvan-thorn-tempest': [['nature/thorns', 1.1]],
  'sylvan-worldroot': [['nature/earth-spike', 1.1], ['nature/quake', 1]],
  'sylvan-seed': [['nature/healing-bloom', 0.8]],
  'sylvan-bramble': [['nature/thorns', 1], ['impacts/ground-slam', 0.6]],
  'boreal-lance-thrust': [['melee/thrust', 0.9]],
  'boreal-hoof-beat': [['impacts/heavy-landing', 0.9]],
  'boreal-blizzard-charge': [['ice/snowflake-burst', 1.3]],
  'boreal-duel': [['impacts/parry', 0.7]],
  'boreal-shatter-thrust': [['ice/ice-shatter', 0.9]],
  'boreal-sweep': [['melee/sword-slash', 1.1]],
  'boreal-icicle': [['ice/snowflake-burst', 0.7]],
  'boreal-glacier': [['ice/frost-nova', 1]],
  'boreal-moon-cleave': [['melee/double-slash', 1]],
  'boreal-polar-lance': [['lightning/lightning-strike', 0.9]],
  'boreal-armor-break': [['ice/ice-shatter', 1.1]],
  'boreal-frost-cross': [['ice/ice-shatter', 1], ['impacts/ground-slam', 0.7]],
  'khepri-sun-beam': [['holy/holy-pillar', 0.8]],
  'khepri-scarab-tide': [['nature/quake', 0.9]],
  'khepri-meteor-sand': [['impacts/ground-slam', 0.8]],
  'khepri-echo-staff': [['impacts/crit-hit', 0.9]],
  'khepri-dune-wave': [['impacts/heavy-landing', 1.1]],
  'khepri-quicksand': [['nature/quake', 0.6]],
  'khepri-clock-hand': [['melee/spin-slash', 1.2]],
  'khepri-mirage': [['spawn/poof', 0.9]],
  'khepri-solar-ring': [['fire/fire-ring', 1]],
  'khepri-time-cut': [['melee/dagger-flurry', 0.8]],
  'khepri-zero-hour': [['arcane/mana-burst', 1.2], ['holy/holy-pillar', 1]],
  'levia-tail-whip': [['water/splash', 0.9], ['melee/whip-crack', 0.9]],
  'levia-swell': [['water/splash', 1.3]],
  'levia-tsunami': [['water/splash', 1.5]],
  'levia-undertow': [['scifi/emp-blast', 0.9]],
  'levia-breach': [['water/splash', 1.4]],
  'levia-dive': [['water/splash', 1.3]],
  'levia-abyss': [['water/splash', 0.9]],
  'levia-swallow': [['shadow/shadow-tendrils', 1]],
  'levia-bubble': [['pickups/collect-burst', 0.8]],
  'levia-deluge': [['lightning/lightning-strike', 1.1]],
  'vulcan-hammer': [['melee/hammer-smash', 0.9], ['impacts/ground-slam', 0.7]],
  'vulcan-eruption': [['fire/flame-pillar', 0.9]],
  'vulcan-cataclysm': [['explosions/big-explosion', 1.1], ['impacts/ground-slam', 1.1]],
  'vulcan-slag': [['fire/meteor', 0.7]],
  'vulcan-chain': [['impacts/hit-spark', 1.1]],
  'vulcan-molten-wave': [['fire/fire-ring', 0.8]],
  'vulcan-sun-forge': [['explosions/plasma-explosion', 1.5], ['explosions/big-explosion', 1.2]],
  'nocturne-crescent': [['melee/scythe-reap', 0.9]],
  'nocturne-moon-rain': [['arcane/star-fall', 0.9]],
  'nocturne-late': [['melee/double-slash', 0.9]],
  'nocturne-split': [['spawn/poof', 1.1]],
  'nocturne-eclipse': [['scifi/emp-blast', 1]],
  'nocturne-blood-tie': [['shadow/life-steal', 1]],
  'nocturne-needle': [['impacts/hit-spark', 0.9]],
  'nocturne-snare': [['shadow/shadow-tendrils', 0.8]],
  'nocturne-moth': [['pickups/collect-burst', 0.9]],
  'nocturne-last-night': [['scifi/emp-blast', 1.1], ['shadow/shadow-tendrils', 1.1]],
  'sera-starblade': [['melee/sword-slash', 1]],
  'sera-whisper': [['arcane/mana-burst', 1]],
  'sera-lost-call': [['pickups/collect-burst', 1]],
  'sera-symphony': [['arcane/star-fall', 1.3]],
  'sera-ribbon': [['melee/spin-slash', 1.1]],
  'sera-comet': [['impacts/ground-slam', 0.7]],
  'sera-first-light': [['holy/smite', 1.1], ['holy/holy-pillar', 1.2]],
  'sera-lighthouse': [['holy/smite', 0.9]],
  'khepri-sand-timer': [['impacts/ground-slam', 0.6]],
  'levia-vortex': [['water/splash', 1.1]],
  'vulcan-meteor': [['explosions/plasma-explosion', 0.8], ['impacts/ground-slam', 0.8]],
  'nocturne-mirror': [['melee/dagger-flurry', 0.8]],
  'foe-bite': [['impacts/blunt-hit', 0.9]],
  'foe-guard': [['impacts/shield-block', 0.9]],
  'foe-mend': [['holy/heal', 0.9]],
};

const BURST: Record<Tint, Accent> = {
  verdant: ['nature/thorns', 0.6], frost: ['ice/snowflake-burst', 0.7], solar: ['holy/smite', 0.7], tide: ['water/splash', 0.85],
  pyre: ['explosions/plasma-explosion', 0.8], astral: ['arcane/mana-burst', 0.8],
};

const cache = new Map<FoeFx, readonly Accent[]>();

/** Lớp phụ đi kèm một hiệu ứng (đã chọn màu). */
export function accentsOf(fx: FoeFx): readonly Accent[] {
  const had = cache.get(fx);
  if (had) return had;
  let out = BOSS[fx] ?? [];
  let tint = BOSS_TINT.find(([k]) => fx.startsWith(`${k}-`))?.[1];
  const own = /^foe-([a-z]+)-(rend|bolt|slam|burst)$/.exec(fx);
  if (own) {
    tint = own[1] as Tint;
    out = own[2] === 'rend' ? [['impacts/hit-spark', 0.9]] : own[2] === 'bolt' ? [['impacts/crit-hit', 0.7]] : own[2] === 'slam' ? [['impacts/heavy-landing', 0.9]] : [BURST[tint]];
  }
  const made = out.map(([id, scale, t]): Accent => [id, scale, t ?? (tint && NATIVE[tint]?.test(id) ? undefined : tint)]);
  cache.set(fx, made);
  return made;
}
