/**
 * Hiệu ứng pixelfx của 13 Anh Hùng, đặt đúng nhịp. `skillCues(skillId, beats)` trả trọn danh sách cho một chiêu,
 * `delayMs` tính từ lúc chiêu bắt đầu và đã trừ sẵn quãng lấy đà của từng hiệu ứng (có thể âm).
 */

import type { FxCue } from './battle-contracts';

const DIR = 'astral-heroes/';
/** ms từ lúc hiệu ứng bắt đầu tới lúc va chạm (meta.hit của từng file; test so lại với nguồn). */
export const FX_HIT: Readonly<Record<string, number>> = {
  'miran-rapier': 140, 'miran-gale': 200, 'miran-bullet': 140, 'miran-gate': 160, 'miran-tempest': 720,
  'karen-stroke': 160, 'karen-seal': 420, 'karen-splash': 160, 'karen-canvas': 800,
  'park-bash': 140, 'park-anvil': 360, 'park-quake': 120, 'park-bastion': 860,
  'seok-arrow': 100, 'seok-icicles': 220, 'seok-hail': 200, 'seok-weave': 180, 'seok-zero': 620,
  'kai-blades': 60, 'kai-flurry': 60, 'kai-ring': 300, 'kai-fang': 740,
  'nerio-bubble': 240, 'nerio-chord': 340, 'nerio-coral': 160, 'nerio-tide': 400, 'nerio-hymn': 1200,
  'corvin-scythe': 80, 'corvin-mark': 100, 'corvin-reap': 200, 'corvin-murder': 260, 'corvin-bell': 1180,
  'rhea-thrust': 120, 'rhea-dive': 300, 'rhea-sweep': 220, 'rhea-sea': 340, 'rhea-star': 860,
  'mara-whip': 160, 'mara-bind': 340, 'mara-geyser': 180, 'mara-current': 300, 'mara-maelstrom': 1160,
  'aurelia-cleave': 140, 'aurelia-triple': 100, 'aurelia-nova': 460, 'aurelia-collide': 340, 'aurelia-judgement': 1120,
  'soren-blade': 80, 'soren-lance': 340, 'soren-crack': 200, 'soren-winter': 1300,
  'luma-tick': 120, 'luma-echo': 200, 'luma-rain': 240, 'luma-rewind': 1300,
  'jung-draw': 200, 'jung-afterimage': 100, 'jung-cyclone': 140, 'jung-lights': 220, 'jung-daybreak': 600,
  'miran-boon': 300, 'karen-boon': 300, 'park-boon': 300, 'seok-boon': 300, 'kai-boon': 300, 'nerio-boon': 300, 'corvin-boon': 300,
  'rhea-boon': 300, 'mara-boon': 300, 'aurelia-boon': 300, 'soren-boon': 300, 'luma-boon': 300, 'jung-boon': 300,
};

type Opt = Omit<Partial<FxCue>, 'fx' | 'delayMs'> & { /** ms trong hiệu ứng ứng với mốc (mặc định = lúc va chạm) */ mark?: number };
type At = FxCue['at'];
/** Đặt hiệu ứng sao cho mốc `mark` của nó rơi đúng `t` (ms từ đầu chiêu). */
function cue(name: string, at: At, t: number, o: Opt = {}): FxCue {
  const { mark, ...rest } = o;
  return { fx: DIR + name, at, delayMs: Math.round(t - (mark ?? FX_HIT[name] ?? 0) / (o.rate ?? 1)), ...rest };
}
const one = (name: string, t: number, o?: Opt) => cue(name, 'target', t, o);
const each = (name: string, t: number, o?: Opt) => cue(name, 'targets', t, o);
const mid = (name: string, t: number, o?: Opt) => cue(name, 'ground_center', t, o);

const clampRate = (n: number) => Math.max(0.6, Math.min(1.6, Number.isFinite(n) && n > 0 ? n : 1));
const alt = (i: number) => (i % 2 ? -1 : 1);

interface B { b: readonly number[]; first: number; last: number; n: number; /** mọi nhịp trừ nhịp cuối */ head: readonly number[] }
type Plan = (c: B) => FxCue[];
const tail = (c: B, fn: (t: number, i: number) => FxCue): FxCue[] => c.head.map(fn);

const PLANS: Record<string, Plan> = {
  // Miran: kiếm đâm, gió xoắn, cửa gió
  gus_basic: (c) => c.b.map((t, i) => one('miran-rapier', t, { angle: 0.14 * alt(i), scale: i === c.n - 1 ? 1.15 : 0.95 })),
  gus_gale_lunge: (c) => [one('miran-gale', c.first, { rate: c.n > 1 ? clampRate(300 / (c.last - c.first)) : 1 }), ...(c.n > 1 ? [one('miran-rapier', c.last, { flip: true, scale: 1.25 })] : [])],
  gus_overcharge: (c) => c.b.map((t, i) => one('miran-bullet', t, { scale: i === c.n - 1 ? 1.3 : 1 })),
  gustave_blade_focus: (c) => c.b.map((t) => one('miran-rapier', t, { scale: 1.15, angle: -0.12 })),
  gustave_blade_surge: (c) => [...tail(c, (t, i) => mid('miran-gate', t, { dx: 1.1 * alt(i), scale: 0.9 + 0.06 * i, angle: 0.08 * alt(i) })), mid('miran-gale', c.last, { scale: 1.35 }), mid('miran-gate', c.last, { scale: 1.35 })],
  gus_ult_tempest: (c) => [...tail(c, (t, i) => each('miran-rapier', t, { angle: 0.5 * alt(i), scale: 1.1, priority: 0 })), mid('miran-tempest', c.last, { scale: 1.15, priority: 2 })],
  // Karen: nét cọ, ấn, vẩy sơn
  cel_basic: (c) => c.b.map((t, i) => one('karen-stroke', t, { angle: 0.1 * alt(i) })),
  cel_sun_brand: (c) => [...tail(c, (t, i) => one('karen-stroke', t, { scale: 0.85, flip: i % 2 === 1 })), one('karen-seal', c.last, { scale: 1.1 })],
  celine_prism_focus: (c) => c.b.map((t) => one('karen-stroke', t, { scale: 0.8 })),
  celine_prism_surge: (c) => c.b.map((t, i) => mid('karen-splash', t, i === c.n - 1 ? { scale: 1.45 } : { scale: 1, dx: 2.3 * alt(i), dz: 0.4 * alt(i) })),
  // Park: khiên, đe, rung nền
  bas_basic: (c) => c.b.map((t) => one('park-bash', t)),
  bas_anvil_crush: (c) => [...tail(c, (t) => one('park-bash', t, { scale: 1.05 })), one('park-anvil', c.last, { scale: 1.15 })],
  bastian_aegis_surge: (c) => c.b.map((t, i) => mid('park-quake', t, { scale: i === c.n - 1 ? 1.2 : 0.95 })),
  bas_ult_bastion: (c) => [...tail(c, (t, i) => mid('park-quake', t, { scale: 0.75 + 0.1 * i, dx: 1.4 * alt(i) })), mid('park-bastion', c.last, { scale: 1.1, priority: 2 })],
  // Se Ok: tên, nhũ băng, mưa đá
  lyr_basic: (c) => c.b.map((t) => one('seok-arrow', t)),
  lyr_triple_icicle: (c) => [...tail(c, (t, i) => one('seok-arrow', t, { angle: 0.16 * alt(i), scale: 0.95 })), one('seok-icicles', c.last, { scale: 1.1 })],
  lyr_hail_volley: (c) => c.b.map((t, i) => mid('seok-hail', t, { scale: i === c.n - 1 ? 1.15 : 0.95, flip: i % 2 === 1 })),
  lyra_frostbow_surge: (c) => c.b.map((t, i) => mid('seok-weave', t, { scale: i === c.n - 1 ? 1.15 : 0.85 + 0.04 * i, dx: i === c.n - 1 ? 0 : 0.8 * alt(i) })),
  lyr_ult_zero_arrow: (c) => [one('seok-zero', c.last, { scale: 1.05, priority: 2 })],
  // Kai: đao đôi, xoáy cát, vòng cát
  kes_basic: (c) => (c.n > 1 ? [one('kai-blades', c.first, { rate: clampRate(110 / (c.b[1] - c.first)) }), ...c.b.slice(2).map((t) => one('kai-blades', t, { scale: 0.9 }))] : c.b.map((t) => one('kai-blades', t))),
  kes_sand_flurry: (c) => [...tail(c, (t, i) => one('kai-blades', t, { scale: 0.8 + 0.05 * i, angle: 0.3 * alt(i), flip: i % 2 === 1, rate: 1.3 })), one('kai-flurry', c.last, { mark: 620, scale: 1.15 })],
  kestrel_dune_focus: (c) => c.b.map((t) => one('kai-blades', t, { angle: -0.4, scale: 1.1 })),
  kestrel_dune_surge: (c) => c.b.map((t, i) => mid('kai-ring', t, { scale: 0.6 + (0.5 * (i + 1)) / c.n })),
  kes_ult_golden_fang: (c) => [...tail(c, (t, i) => each('kai-blades', t, { scale: 0.95, angle: 0.5 * alt(i), flip: i % 2 === 1, rate: 1.25, priority: 0 })), mid('kai-fang', c.last, { scale: 1.1, priority: 2 })],
  // Nerio: bọt, dây đàn, con sóng
  ner_basic: (c) => c.b.map((t) => one('nerio-bubble', t)),
  ner_riptide_chord: (c) => [mid('nerio-chord', c.first), ...c.b.slice(1).map((t, i) => mid('nerio-tide', t, { scale: 0.8 + 0.12 * i }))],
  ner_coral_grace: (c) => [...tail(c, (t) => one('nerio-bubble', t)), one('nerio-coral', c.last, { scale: 1.1 })],
  ner_ult_leviathan_hymn: (c) => [...tail(c, (t, i) => mid('nerio-bubble', t, { dx: 2.6 * alt(i), scale: 1.3, priority: 0 })), mid('nerio-hymn', c.last, { scale: 1.05, priority: 2 })],
  nereus_tide_surge: (c) => c.b.map((t, i) => mid('nerio-tide', t, { scale: 0.75 + (0.35 * (i + 1)) / c.n, dz: 0.6 * alt(i) })),
  // Corvin: liềm, dấu mắt, vòng gặt, bầy quạ, chuông
  cor_basic: (c) => (c.n > 1 ? [one('corvin-scythe', c.first, { rate: clampRate(160 / (c.b[1] - c.first)) }), ...c.b.slice(2).map((t) => one('corvin-scythe', t))] : c.b.map((t) => one('corvin-scythe', t))),
  cor_umbra_mark: (c) => [...tail(c, (t) => one('corvin-scythe', t, { scale: 0.8, rate: 1.2 })), one('corvin-mark', c.last, { scale: 1.15 })],
  corvus_night_focus: (c) => c.b.map((t) => one('corvin-scythe', t, { scale: 1.15, flip: true })),
  cor_reaper_arc: (c) => [mid('corvin-reap', c.first, { scale: 0.8, rate: 1.15 }), ...(c.n > 1 ? [mid('corvin-reap', c.last, { scale: 1.1 })] : []), ...c.b.slice(1, -1).map((t) => each('corvin-scythe', t, { scale: 0.8, priority: 0 }))],
  corvus_night_surge: (c) => c.b.map((t, i) => mid('corvin-murder', t, { scale: i === c.n - 1 ? 1.2 : 0.95, dz: 0.5 * alt(i), height: 0.3 * i })),
  cor_ult_abyss_Bell: (c) => [...tail(c, (t, i) => one('corvin-scythe', t, { scale: 1.05, flip: i % 2 === 1, angle: 0.3 * alt(i) })), one('corvin-bell', c.last, { scale: 1.1, priority: 2 })],
  // Rhea: thương lửa, sao băng, vòng lửa, biển lửa
  ign_basic: (c) => c.b.map((t, i) => one('rhea-thrust', t, { angle: 0.12 * alt(i), scale: i === c.n - 1 ? 1.15 : 0.95 })),
  ign_magma_dive: (c) => [...tail(c, (t) => one('rhea-thrust', t, { angle: -0.7, scale: 0.9 })), one('rhea-dive', c.last, { scale: 1.15 })],
  ign_cinder_sweep: (c) => c.b.map((t, i) => mid('rhea-sweep', t, { scale: i === c.n - 1 ? 1.1 : 0.8, flip: i % 2 === 1 })),
  ignis_valkyrie_surge: (c) => c.b.map((t, i) => mid('rhea-sea', t, { scale: 0.8 + (0.35 * (i + 1)) / c.n, dz: 0.4 * alt(i) })),
  ign_ult_valkyrie_star: (c) => [...tail(c, (t, i) => mid('rhea-dive', t, { scale: 0.75, dx: 2.4 * alt(i), rate: 1.2, priority: 0 })), mid('rhea-star', c.last, { scale: 1.1, priority: 2 })],
  // Mara: roi, xoáy trói, mạch phun, dòng ngầm
  mar_basic: (c) => c.b.map((t, i) => one('mara-whip', t, { angle: 0.12 * alt(i), scale: i === c.n - 1 ? 1.1 : 0.95 })),
  mar_vortex_bind: (c) => [one('mara-bind', c.first, { rate: c.n > 1 ? clampRate(780 / (c.last - c.first)) : 1, scale: 1.05 }), ...c.b.slice(1, -1).map((t, i) => one('mara-whip', t, { scale: 0.85, flip: i % 2 === 1 }))],
  mar_abyss_geyser: (c) => [...tail(c, (t, i) => mid('mara-geyser', t, { scale: 0.9, dx: 1.6 * alt(i) })), mid('mara-geyser', c.last, { mark: 620, scale: 1.3 })],
  marina_abyss_surge: (c) => c.b.map((t, i) => mid('mara-current', t, { scale: 0.8 + (0.3 * (i + 1)) / c.n, dz: 0.8 * alt(i) })),
  mar_ult_maelstrom: (c) => [...tail(c, (t, i) => each('mara-whip', t, { scale: 1, flip: i % 2 === 1, priority: 0 })), mid('mara-maelstrom', c.last, { scale: 1.05, priority: 2 })],
  // Aurelia: đại kiếm, nhật nguyệt, nhật hoa
  aur_basic: (c) => c.b.map((t, i) => one('aurelia-cleave', t, { scale: i === c.n - 1 ? 1.15 : 0.95, flip: i % 2 === 1 && i < c.n - 1 })),
  aur_solar_cleave: (c) => [...tail(c, (t, i) => one('aurelia-cleave', t, { scale: 0.95, flip: i % 2 === 1 })), one('aurelia-triple', c.last, { mark: 560, scale: 1.15 })],
  aur_eclipse_nova: (c) => c.b.map((t, i) => mid('aurelia-nova', t, { scale: 0.6 + (0.5 * (i + 1)) / c.n })),
  aurelia_eclipse_surge: (c) => c.b.map((t, i) => mid('aurelia-collide', t, { scale: i === c.n - 1 ? 1.2 : 0.95, flip: i % 2 === 1 })),
  aur_ult_judgement: (c) => [...tail(c, (t, i) => each('aurelia-cleave', t, { scale: 1, flip: i % 2 === 1, priority: 0 })), mid('aurelia-judgement', c.last, { scale: 1.1, priority: 2 })],
  // Soren: song kiếm băng, thương băng, khe nứt
  ser_basic: (c) => (c.n === 2 ? [one('soren-blade', c.first, { scale: 0.9 }), one('soren-blade', c.last, { scale: 1.1, flip: true })] : c.b.map((t, i) => one('soren-blade', t, { flip: i % 2 === 1 }))),
  ser_shatter_lance: (c) => [...c.b.slice(0, Math.max(0, c.n - 2)).map((t) => one('soren-blade', t, { scale: 0.9 })), one('soren-lance', c.n > 1 ? c.b[c.n - 2] : c.last, { rate: c.n > 1 ? clampRate(480 / (c.last - c.b[c.n - 2])) : 1, scale: 1.1 })],
  seraph_glacier_surge: (c) => c.b.map((t, i) => mid('soren-crack', t, { scale: 0.75 + (0.35 * (i + 1)) / c.n, dz: 0.7 * alt(i) })),
  ser_ult_eternal_winter: (c) => [...tail(c, (t, i) => each('soren-blade', t, { scale: 1.05, flip: i % 2 === 1, priority: 0 })), mid('soren-winter', c.last, { mark: 1340, scale: 1.05, priority: 2 })],
  // Luma: kim sao, vọng tinh, mưa sao
  lum_basic: (c) => c.b.map((t, i) => one('luma-tick', t, { mark: i ? 300 : 120, scale: 0.95 + 0.1 * i })),
  lum_starfall_prism: (c) => c.b.map((t, i) => mid('luma-echo', t, { scale: i === c.n - 1 ? 1.4 : 1.1, dx: i === c.n - 1 ? 0 : -1 })),
  lumina_chrono_surge: (c) => [mid('luma-rain', c.first), ...c.b.slice(1, -1).map((t, i) => mid('luma-echo', t, { dx: 2 * alt(i), scale: 1, priority: 0 })), ...(c.n > 1 ? [mid('luma-rain', c.last, { mark: 880, scale: 1.15 })] : [])],
  // Jung: rút kiếm, tàn ảnh, lốc cước, vệt đèn
  jung_basic: (c) => c.b.map((t, i) => (i === c.n - 1 && c.n > 1 ? one('jung-draw', t, { angle: 0.75, scale: 1.1 }) : one('jung-draw', t, { angle: i ? -0.45 : 0, scale: 0.85, flip: i % 2 === 1 }))),
  jung_afterimage: (c) => [...tail(c, (t, i) => one('jung-draw', t, { angle: 0.4 * alt(i), scale: 0.75, rate: 1.2, flip: i % 2 === 1 })), one('jung-afterimage', c.last, { mark: 700, scale: 1.15 })],
  jung_neon_cyclone: (c) => (c.n > 1 ? [mid('jung-cyclone', c.last, { mark: 820, rate: clampRate(680 / (c.last - c.first)), scale: 1.05 })] : [mid('jung-cyclone', c.last, { mark: 820 })]),
  jung_afterglow_surge: (c) => c.b.map((t, i) => mid('jung-lights', t, { scale: i === c.n - 1 ? 1.15 : 0.9, flip: i % 2 === 1, height: 0.25 * (i % 3) })),
  jung_ult_daybreak: (c) => [mid('jung-daybreak', c.last, { mark: 1520, rate: c.n > 1 ? clampRate(920 / (c.last - c.first)) : 1, scale: 1.1, priority: 2 })],
};

// ---------------------------------------------------------------- lớp phụ từ kho hiệu ứng gốc của pixelfx

/** ms tới lúc bung mạnh nhất của các hiệu ứng gốc đang dùng (đo từ khung hình). */
export const BASE_HIT: Readonly<Record<string, number>> = {
  'impacts/hit-spark': 0, 'impacts/crit-hit': 0, 'impacts/blunt-hit': 0, 'impacts/parry': 0, 'impacts/shield-block': 0, 'impacts/heavy-landing': 67,
  'pickups/collect-burst': 0, 'spawn/poof': 0, 'ice/snowflake-burst': 167, 'ice/ice-shatter': 700, 'lightning/zap-hit': 67, 'water/splash': 167,
  'shadow/shadow-tendrils': 333, 'holy/smite': 567, 'holy/heal': 400, 'arcane/mana-burst': 233,
  'melee/thrust': 100, 'melee/spin-slash': 200, 'melee/hammer-smash': 167, 'melee/dagger-flurry': 100, 'melee/uppercut': 100, 'melee/scythe-reap': 300,
  'melee/whip-crack': 233, 'melee/heavy-cleave': 367, 'melee/double-slash': 167, 'melee/claw-swipe': 67, 'melee/sword-slash': 67,
};
const baseOf = (fx: string) => fx.split('@')[0];
export const baseMark = (fx: string): number => BASE_HIT[baseOf(fx)] ?? 0;

/** Mỗi người: tia lửa mỗi nhát, lớp bung ở nhát kết, bụi hoặc nước dưới chân, vết vung trong Loạn Đả. `tên@nguyêntố` là đổi màu lúc chạy. */
export interface HeroSide { spark: string; burst: string; burstScale: number; ground: string; swing: string; heal?: string }
export const HERO_SIDE: Readonly<Record<string, HeroSide>> = {
  gustave_blade: { spark: 'impacts/hit-spark@verdant', burst: 'melee/spin-slash@verdant', burstScale: 0.8, ground: 'impacts/heavy-landing', swing: 'melee/thrust@verdant', heal: 'holy/heal@verdant' },
  celine_prism: { spark: 'pickups/collect-burst@solar', burst: 'impacts/parry@solar', burstScale: 0.8, ground: 'spawn/poof@solar', swing: 'melee/spin-slash@solar', heal: 'holy/heal@solar' },
  bastian_aegis: { spark: 'impacts/blunt-hit', burst: 'impacts/crit-hit@pyre', burstScale: 0.8, ground: 'impacts/heavy-landing', swing: 'melee/hammer-smash@pyre', heal: 'impacts/shield-block@pyre' },
  lyra_frostbow: { spark: 'impacts/hit-spark@frost', burst: 'ice/snowflake-burst', burstScale: 0.75, ground: 'impacts/heavy-landing@frost', swing: 'melee/thrust@frost' },
  kestrel_dune: { spark: 'impacts/hit-spark@solar', burst: 'impacts/crit-hit@solar', burstScale: 0.7, ground: 'impacts/heavy-landing@solar', swing: 'melee/dagger-flurry@solar' },
  nereus_tide: { spark: 'pickups/collect-burst@tide', burst: 'water/splash', burstScale: 0.8, ground: 'water/splash', swing: 'melee/uppercut@tide', heal: 'holy/heal@tide' },
  corvus_night: { spark: 'impacts/hit-spark@astral', burst: 'shadow/shadow-tendrils', burstScale: 0.7, ground: 'spawn/poof@astral', swing: 'melee/scythe-reap@astral' },
  ignis_valkyrie: { spark: 'impacts/hit-spark@pyre', burst: 'impacts/crit-hit@pyre', burstScale: 0.8, ground: 'impacts/heavy-landing@pyre', swing: 'melee/thrust@pyre' },
  marina_abyss: { spark: 'impacts/hit-spark@tide', burst: 'impacts/crit-hit@tide', burstScale: 0.7, ground: 'water/splash', swing: 'melee/whip-crack@tide' },
  aurelia_eclipse: { spark: 'impacts/parry@solar', burst: 'holy/smite', burstScale: 0.75, ground: 'impacts/heavy-landing@solar', swing: 'melee/heavy-cleave@solar', heal: 'holy/heal@solar' },
  seraph_glacier: { spark: 'impacts/hit-spark@frost', burst: 'ice/ice-shatter', burstScale: 0.9, ground: 'impacts/heavy-landing@frost', swing: 'melee/double-slash@frost' },
  lumina_chrono: { spark: 'pickups/collect-burst@astral', burst: 'arcane/mana-burst', burstScale: 0.6, ground: 'spawn/poof@astral', swing: 'melee/claw-swipe@astral', heal: 'holy/heal@astral' },
  jung_afterglow: { spark: 'impacts/hit-spark@pyre', burst: 'lightning/zap-hit@solar', burstScale: 0.9, ground: 'impacts/heavy-landing@pyre', swing: 'melee/double-slash@pyre' },
};
/** Đặt lớp phụ để lúc bung rơi đúng `t`. Ưu tiên 0: đông quá thì bỏ trước, giảm chuyển động thì không vẽ. */
export const sideCue = (fx: string, at: At, t: number, o: Omit<Partial<FxCue>, 'fx' | 'at' | 'delayMs'> = {}): FxCue => ({ fx, at, delayMs: Math.round(t - baseMark(fx) / (o.rate ?? 1)), priority: 0, ...o });

const OWNER: Readonly<Record<string, string>> = {
  gus: 'gustave_blade', cel: 'celine_prism', bas: 'bastian_aegis', lyr: 'lyra_frostbow', kes: 'kestrel_dune', ner: 'nereus_tide', cor: 'corvus_night', ign: 'ignis_valkyrie',
  mar: 'marina_abyss', aur: 'aurelia_eclipse', ser: 'seraph_glacier', lum: 'lumina_chrono', jung: 'jung_afterglow',
};
const ownerOf = (skillId: string): string | undefined => OWNER[skillId.split('_')[0]] ?? Object.values(OWNER).find((h) => skillId.startsWith(h));

function sideLayers(skillId: string, c: B, main: readonly FxCue[]): FxCue[] {
  const owner = ownerOf(skillId);
  const side = owner ? HERO_SIDE[owner] : undefined;
  if (!side) return [];
  const basic = skillId.includes('_basic');
  const ult = skillId.includes('_ult_');
  const all = main.some((m) => m.at === 'ground_center' || m.at === 'targets');
  const out: FxCue[] = [];
  // tia ở từng nhát (chiêu quá nhiều nhịp thì cách nhịp, khỏi rối mắt)
  c.b.forEach((t, i) => {
    if (c.n > 4 && i % 2 && i < c.n - 1) return;
    if (all && ult && i < c.n - 1) return;
    out.push(sideCue(side.spark, all ? 'targets' : 'target', t, { scale: i === c.n - 1 ? 0.95 : 0.75, angle: 0.25 * alt(i) }));
  });
  // nhát kết: lớp bung và bụi đất (đòn thường không có, để chiêu lớn nổi bật hơn)
  if (!basic) out.push(sideCue(side.burst, all && !ult ? 'ground_center' : all ? 'targets' : 'target', c.last + 20, { scale: side.burstScale * (ult ? 1.15 : 1), rate: baseMark(side.burst) > 400 ? 1.25 : 1 }));
  if (!basic && side.ground !== side.burst) out.push(sideCue(side.ground, all ? 'ground_center' : 'ground_target', c.last, { scale: ult ? 1.5 : all ? 1.15 : 0.85 }));
  return out;
}

const calmQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined;
export const cuesCalm = (): boolean => calmQuery?.matches ?? false;

/** Giảm chuyển động: bỏ phần trang trí, mỗi lúc chỉ một hiệu ứng, nhỏ hơn, không rung nhanh. */
function soften(list: FxCue[]): FxCue[] {
  const out: FxCue[] = [];
  for (const c of [...list].sort((a, b) => (b.priority ?? 1) - (a.priority ?? 1) || (b.delayMs ?? 0) - (a.delayMs ?? 0))) {
    if (c.priority === 0 || out.length >= 2) continue;
    if (out.some((o) => Math.abs((o.delayMs ?? 0) - (c.delayMs ?? 0)) < 420)) continue;
    out.push({ ...c, scale: Math.min(1, (c.scale ?? 1) * 0.8), rate: 1 });
  }
  return out.sort((a, b) => (a.delayMs ?? 0) - (b.delayMs ?? 0));
}

export function skillCues(skillId: string, beats: readonly number[]): FxCue[] {
  const plan = PLANS[skillId];
  if (!plan || !beats.length) return [];
  const c: B = { b: beats, first: beats[0], last: beats[beats.length - 1], n: beats.length, head: beats.slice(0, -1) };
  const list = plan(c);
  return cuesCalm() ? soften(list) : [...list, ...sideLayers(skillId, c, list)];
}
export const CUE_SKILLS: readonly string[] = Object.keys(PLANS);

// ---------------------------------------------------------------- hỗ trợ

const SHORT: Readonly<Record<string, string>> = {
  gustave_blade: 'miran', celine_prism: 'karen', bastian_aegis: 'park', lyra_frostbow: 'seok', kestrel_dune: 'kai', nereus_tide: 'nerio', corvus_night: 'corvin',
  ignis_valkyrie: 'rhea', marina_abyss: 'mara', aurelia_eclipse: 'aurelia', seraph_glacier: 'soren', lumina_chrono: 'luma', jung_afterglow: 'jung',
};
export const heroShort = (heroId: string): string | undefined => SHORT[heroId];

/** Chiêu chỉ giúp bản thân. */
const SELF = new Set(['bastian_aegis_focus', 'lyra_frostbow_focus', 'lyra_frostbow_ward', 'kestrel_dune_ward', 'nereus_tide_focus', 'corvus_night_ward', 'ignis_valkyrie_focus', 'marina_abyss_focus', 'aurelia_eclipse_focus', 'seraph_glacier_focus', 'lumina_chrono_focus', 'jung_afterglow_focus', 'jung_afterglow_ward']);
/** Chiêu hỗ trợ lớn: thêm một cảnh lớn giữa đội (ms chờ, cỡ). */
const GRAND: Readonly<Record<string, readonly [fx: string, scale: number]>> = {
  cel_ult_aurora_canvas: ['karen-canvas', 0.95], ner_ult_leviathan_hymn: ['nerio-hymn', 0.9], lum_ult_symphony: ['luma-rewind', 0.95],
  bas_bulwark: ['park-quake', 0.6], ner_coral_grace: ['nerio-coral', 0.8], cel_radiant_mend: ['karen-splash', 0.7], ser_glacier_crown: ['soren-crack', 0.6],
};

/** Hiệu ứng khi tung kỹ năng hỗ trợ; `delayMs` tính từ lúc gọi. */
export function heroSupportCues(heroId: string, skillId?: string): FxCue[] {
  const who = SHORT[heroId];
  if (!who) return [];
  const boon = DIR + who + '-boon';
  if (skillId && SELF.has(skillId)) return [{ fx: boon, at: 'actor', delayMs: 60, scale: 1.1 }];
  const grand = skillId ? GRAND[skillId] : undefined;
  const calm = cuesCalm();
  const heal = HERO_SIDE[heroId]?.heal;
  if (grand && !calm) {
    const t = Math.round(Math.min(700, FX_HIT[grand[0]]));
    return [{ fx: DIR + grand[0], at: 'ground_center', delayMs: 0, scale: grand[1], priority: 2 }, { fx: boon, at: 'targets', delayMs: t, scale: 1 }, ...(heal ? [sideCue(heal, 'targets', t + 420, { scale: 0.9 })] : [])];
  }
  return [{ fx: boon, at: calm ? 'actor' : 'targets', delayMs: 60, scale: 1 }, ...(heal && !calm ? [sideCue(heal, 'targets', 480, { scale: 0.8 })] : [])];
}

// ---------------------------------------------------------------- nặng nhẹ

/** Sức nặng của từng người: giật lùi và khựng hình theo đó. */
const WEIGHT: Readonly<Record<string, number>> = {
  gustave_blade: 0.24, celine_prism: 0.22, bastian_aegis: 0.62, lyra_frostbow: 0.34, kestrel_dune: 0.17, nereus_tide: 0.27, corvus_night: 0.3,
  ignis_valkyrie: 0.38, marina_abyss: 0.27, aurelia_eclipse: 0.52, seraph_glacier: 0.4, lumina_chrono: 0.2, jung_afterglow: 0.28,
};
export const heroWeight = (heroId: string): number => WEIGHT[heroId] ?? 0.28;
export const skillRecoil = (heroId: string, big: boolean, beat: number, count: number): number => {
  const w = heroWeight(heroId);
  return beat === count - 1 ? Math.min(1.15, w * (big ? 2.1 : 1.6) + 0.12) : w;
};
export const skillHitStop = (heroId: string, big: boolean, beat: number, count: number): number => {
  const w = heroWeight(heroId);
  const base = 36 + w * 110;
  return Math.round(Math.min(150, beat === count - 1 ? base * (big ? 1.7 : 1.4) : base));
};
