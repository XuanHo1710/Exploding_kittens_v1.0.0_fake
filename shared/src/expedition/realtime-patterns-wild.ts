/**
 * Mẫu hiểm hoạ của quái thường: theo kiểu đánh, mỗi con lệch góc và bên một chút (tất định theo moveId).
 * Chiêu riêng, đòn của luật riêng và chiêu chung của bầy có mẫu viết tay.
 */
import { aim, arc, at, beats, cut, fan, hunt, low, mark, ring, safe, shots, spot, strip, table, tiles, volley, wave, wedge, type BeatRow, type FxTheme, type PatternTable } from './realtime-patterns-kit';
import type { Hazard } from './zone-types';

/** số ổn định 0..n-1 theo tên đòn */
function pick(id: string, n: number, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % n;
}

type Kind = 'jab' | 'combo' | 'leap' | 'feint' | 'sweep' | 'pierce' | 'bolt' | 'barrage' | 'quake' | 'syncopate';

/** Mẫu theo kiểu đánh. `n` là số nhịp của đòn. */
const KINDS: Readonly<Record<Kind, (id: string, n: number) => BeatRow[]>> = {
  jab: (id, n) => Array.from({ length: n }, (_, i) => (pick(id, 2, 1) ? fan(24 + i * 4) : at(0.34))),
  combo: (id, n) => Array.from({ length: n }, (_, i) => cut([50, 90, 130][(pick(id, 3, 2) + (pick(id, 2, 3) ? i : 0)) % 3], 0.24)),
  leap: (id, n) => Array.from({ length: n }, (_, i) => (i < n - 1 ? at(0.3) : at(0.42 + pick(id, 3, 4) * 0.03, { warnMs: 780 }))),
  feint: (id, n) => Array.from({ length: n }, (_, i) => (i < n - 1 ? at(0.2) : [cut(0, 0.4, { warnMs: 760 }), at(0.4, { warnMs: 760 }), cut(90, 0.4, { warnMs: 760 })][pick(id, 3, 5)])),
  sweep: (id, n) => Array.from({ length: n }, (_, i) => ((i + pick(id, 2, 6)) % 2 ? arc(150, 30, 0.24, { speed: 2.2 }) : arc(30, 150, 0.24, { speed: 2.2 }))),
  pierce: (id, n) => Array.from({ length: n }, () => cut([90, 65, 115][pick(id, 3, 7)], 0.28)),
  bolt: (id, n) => Array.from({ length: n }, () => shots(1 + 2 * pick(id, 2, 8), 34, { speed: 1.7 + pick(id, 3, 9) * 0.2 })),
  barrage: (id, n) => Array.from({ length: n }, (_, i) => (pick(id, 2, 10) ? shots(1, 0, { speed: 2.2 }) : shots(3, [16, 24, 20, 28][i % 4], { speed: 2.2 }))),
  quake: (id, n) => Array.from({ length: n }, () => [wave(0, -1.3, { speed: 1.6 }), ring(0.56, 0.56), spot(0, 0, 0.46)][pick(id, 3, 11)]),
  syncopate: (id, n) => Array.from({ length: n }, (_, i) => (i < n - 1 ? cut(pick(id, 2, 12) ? 70 : 110, 0.22) : at(0.4, { warnMs: 760 }))),
};

const KIND_RE = /_m\d_(jab|combo|leap|feint|sweep|pierce|bolt|barrage|quake|syncopate)$/;

/** Mẫu suy ra từ tên đòn; undefined = không nhận ra kiểu. */
export function kindPattern(moveId: string, n: number): readonly Hazard[] | undefined {
  const kind = KIND_RE.exec(moveId)?.[1] as Kind | undefined;
  if (kind) return beats(undefined, KINDS[kind](moveId, n));
  if (moveId.endsWith('_special') || moveId.endsWith('_special_aoe')) return beats(undefined, Array.from({ length: n }, () => at(0.34)));
  return undefined;
}

/**
 * Bộ đòn riêng của 29 loài (`MONSTER_KITS` trong monster-moves.ts). Hình hiểm hoạ khớp lời báo của đòn:
 * vòng tròn thì bước ra, đường thẳng (húc, lướt) thì lướt ngang, sóng và tường thấp (gầm, phả hơi) thì nhảy qua,
 * ụ đất bò theo (chui đất) thì chạy rồi đổi hướng. Nhịp nào cũng đỡ được khi đứng yên.
 */
const KIT_PATTERNS: PatternTable = {
  ...table('verdant', {
    verdant_slime_flop: [at(0.4, { warnMs: 760 })],
    verdant_slime_acid: [[shots(1, 0, { speed: 1.8 }), spot(0, 0, 0.3, { aimed: true, warnMs: 820 })]],
    verdant_slime_roll: [cut(80, 0.36), cut(100, 0.36)],
    briar_goblin_zig_stab: [fan(22), cut(70, 0.22), cut(110, 0.24)],
    briar_goblin_somersault: [at(0.36, { warnMs: 820 })],
    briar_goblin_dirt_feint: [at(0.2), cut(90, 0.34, { warnMs: 760 })],
    wild_boar_tusk_toss: [at(0.3), fan(28)],
    wild_boar_mud_charge: [cut(90, 0.44, { warnMs: 860 })],
    wild_boar_root_up: [at(0.26), at(0.26), cut(90, 0.4, { warnMs: 700 })],
    rabbit_hind_kick: [at(0.24), fan(24)],
    rabbit_hole_pop: [hunt(0.34, 0.7, { warnMs: 900 })],
    rabbit_gust_kick: [aim(0.26, { warnMs: 760 })],
    chicken_peck_flurry: [at(0.22), at(0.24), at(0.28)],
    chicken_crow_blast: [wave(0, -1.3, { speed: 1.7 })],
    chicken_spur_drop: [at(0.38, { warnMs: 800 })],
    sheep_ram_charge: [cut(90, 0.4, { warnMs: 840 })],
    sheep_horn_hook: [cut(60, 0.24), cut(120, 0.24)],
    sheep_moss_stomp: [wave(0, -1.1, { speed: 1.5 })],
    snow_owl_silent_glide: [cut(70, 0.26), cut(110, 0.26)],
    snow_owl_head_turn: [at(0.2), fan(28, { warnMs: 760 })],
    snow_owl_wing_gust: [low(70, { speed: 1.7 })],
    venom_spider_fang_strike: [at(0.26), fan(22)],
    venom_spider_poison_spit: [aim(0.22, { warnMs: 780 })],
    venom_spider_silk_drop: [at(0.36, { warnMs: 860 })],
  }),
  ...table('pyre', {
    red_fox_snap: [fan(20), at(0.26)],
    red_fox_fire_spit: [shots(3, 22, { speed: 1.8 })],
    red_fox_circle_pounce: [at(0.34, { warnMs: 840 })],
    highway_bandit_cross_cut: [cut(45, 0.24), cut(135, 0.24)],
    highway_bandit_cloak_twirl: [at(0.2), at(0.34, { warnMs: 760 })],
    highway_bandit_knife_toss: [shots(1, 0, { speed: 2 }), shots(1, 0, { speed: 2.2 })],
    ember_imp_fire_juggle: [shots(1, 0, { speed: 1.9 }), shots(1, 0, { speed: 2 }), shots(1, 0, { speed: 2.1 })],
    ember_imp_flame_spit: [[aim(0.2), spot(0, 0, 0.28, { aimed: true, warnMs: 780 })]],
    ember_imp_cartwheel: [cut(70, 0.38, { warnMs: 800 })],
    lava_salamander_belly_slide: [cut(90, 0.36, { warnMs: 780 })],
    lava_salamander_magma_dive: [hunt(0.36, 0.6, { warnMs: 920 })],
    lava_salamander_snap_tail: [at(0.24), at(0.26), arc(30, 150, 0.24, { speed: 2.2 })],
    cow_horn_gore: [cut(65, 0.26), at(0.3)],
    cow_bull_rush: [cut(90, 0.46, { warnMs: 860 })],
    cow_bellow: [wave(0, -1.35, { speed: 1.8 })],
  }),
  ...table('frost', {
    frost_wisp_ice_needle: [shots(1, 0, { speed: 2.1 }), shots(1, 0, { speed: 2.1 }), shots(3, 18, { speed: 2.1 })],
    frost_wisp_frost_breath: [low(90, { speed: 1.4 })],
    frost_wisp_shatter_drop: [at(0.4, { warnMs: 820 })],
    yeti_brute_haymaker: [arc(150, 30, 0.26, { speed: 2 }), arc(30, 150, 0.26, { speed: 2 })],
    yeti_brute_chest_roar: [wave(0, -1.2, { speed: 1.5 })],
    yeti_brute_bear_hug: [fan(40, { warnMs: 860 })],
    mountain_goat_horn_charge: [strip(90, 0, 0, 0.42, { aimed: true, warnMs: 840 })],
    mountain_goat_hoof_kick: [fan(24), cut(90, 0.26)],
    mountain_goat_rock_slide: [low(110, { speed: 1.5 })],
  }),
  ...table('solar', {
    sand_wyrm_sand_bite: [cut(80, 0.28), at(0.3)],
    sand_wyrm_tunnel: [hunt(0.38, 0.65, { warnMs: 940 })],
    sand_wyrm_tail_whip: [arc(30, 150, 0.22, { speed: 2.3 }), arc(150, 30, 0.22, { speed: 2.3 }), arc(30, 150, 0.26, { speed: 2.3 })],
    desert_camel_side_kick: [cut(25, 0.26), fan(26)],
    desert_camel_spit_glob: [[shots(1, 0, { speed: 1.9 }), spot(0, 0, 0.26, { aimed: true, warnMs: 800 })]],
    desert_camel_sand_kick: [low(85, { speed: 1.45 })],
    prism_moth_prism_ray: [aim(0.24, { warnMs: 800 })],
    prism_moth_dazzle_drop: [mark(0.2), at(0.36, { warnMs: 800 })],
    prism_moth_sleep_dust: [[tiles(0, 0.5), mark(0.2)]],
  }),
  ...table('tide', {
    lantern_jelly_tentacle_zap: [cut(75, 0.22), cut(105, 0.22), at(0.3)],
    lantern_jelly_bubble_bomb: [shots(1, 0, { speed: 1.75 }), shots(1, 0, { speed: 1.85 })],
    lantern_jelly_engulf: [at(0.4, { warnMs: 900 })],
    drowned_corsair_fencing: [cut(80, 0.22), cut(100, 0.22), cut(90, 0.3, { warnMs: 700 })],
    drowned_corsair_sea_sway: [at(0.2), strip(0, 0, 0, 0.4, { aimed: true, warnMs: 760 })],
    drowned_corsair_tide_rush: [cut(95, 0.4, { warnMs: 820 })],
    reef_crab_claw_pinch: [fan(36, { warnMs: 840 })],
    reef_crab_scuttle_snap: [cut(10, 0.24), cut(170, 0.24), at(0.28)],
    reef_crab_bubble_spit: [wave(0, -1.0, { speed: 1.4 })],
    sea_turtle_shell_spin: [cut(85, 0.42, { warnMs: 820 })],
    sea_turtle_neck_snap: [aim(0.22), at(0.3)],
    sea_turtle_tide_heave: [wave(0, -1.4, { speed: 1.5 })],
  }),
  ...table('astral', {
    tomb_mummy_bandage_lash: [arc(140, 40, 0.24, { speed: 2 }), arc(40, 140, 0.24, { speed: 2 })],
    tomb_mummy_bandage_snare: [fan(32, { warnMs: 860 })],
    tomb_mummy_scarab_swarm: [shots(3, 30, { speed: 1.6 }), shots(3, 20, { speed: 1.7 }), at(0.28)],
    cult_acolyte_staff_arc: [arc(160, 20, 0.24, { speed: 2.1 }), arc(20, 160, 0.24, { speed: 2.1 })],
    cult_acolyte_call_shades: [cut(40, 0.22), cut(140, 0.22), at(0.3)],
    cult_acolyte_dark_chant: [wave(0, -1.25, { speed: 1.6 })],
    dusk_bat_swoop_bite: [at(0.24, { warnMs: 680 }), at(0.28)],
    dusk_bat_bat_call: [shots(3, 26, { speed: 2 }), shots(3, 18, { speed: 2 }), at(0.26)],
    dusk_bat_drop_fake: [at(0.18), at(0.32, { warnMs: 780 })],
    hollow_wraith_scythe_reap: [arc(20, 160, 0.26, { speed: 2 }), arc(160, 20, 0.26, { speed: 2 })],
    hollow_wraith_soul_pull: [aim(0.3, { warnMs: 880 })],
    hollow_wraith_seep_rise: [hunt(0.34, 0.75, { warnMs: 900 })],
    horse_night_gallop: [strip(90, 0, 0, 0.4, { aimed: true, warnMs: 800 })],
    horse_rear_stomp: [[at(0.34, { warnMs: 840 }), spot(0, -0.6, 0.24)]],
    horse_side_feint: [at(0.2), cut(60, 0.34, { warnMs: 760 })],
    star_sentinel_rook_lance: [cut(90, 0.34, { warnMs: 800 })],
    star_sentinel_halo_ring: [[ring(0.7, 0.3, { aimed: true }), mark(0.22)], [ring(1.15, 0.36, { aimed: true }), mark(0.2)]],
    star_sentinel_meteor_lance: [at(0.38, { warnMs: 860 })],
  }),
};

/**
 * Đợt 014: 14 loài mới và đòn mới của 14 biến thể. Hình khớp lời báo: lăn húc, phóng điện, lướt bóng là dải thẳng (lướt ngang),
 * vồ từ tuyết, lốc cát là ụ bò theo (chạy), sóng sáng, tiếng tru, làn tro là sóng thấp (nhảy qua), đòn tự bùng là vùng lớn phía địch (lùi xa).
 */
const NEW_PATTERNS: PatternTable = {
  ...table('verdant', {
    thorn_beetle_curl_roll: [cut(95, 0.38, { warnMs: 840 })],
    thorn_beetle_horn_pry: [fan(26), at(0.3)],
    thorn_beetle_shell_drop: [[wave(0, -1.2, { speed: 1.5 }), mark(0.2)]],
    pollen_sprite_drowse_puff: [[shots(1, 0, { speed: 1.75 }), spot(0, 0, 0.36, { aimed: true, warnMs: 840 })]],
    pollen_sprite_petal_darts: [shots(1, 0, { speed: 1.9 }), shots(3, 20, { speed: 1.9 }), shots(1, 0, { speed: 2.1 })],
    pollen_sprite_pollen_drift: [low(75, { speed: 1.45 })],
    briar_chieftain_war_cry: [wave(0, -1.25, { speed: 1.7 })],
  }),
  ...table('frost', {
    frost_lynx_snow_ambush: [hunt(0.32, 0.8, { warnMs: 920 })],
    frost_lynx_claw_trio: [cut(60, 0.22), cut(120, 0.22), fan(30, { warnMs: 720 })],
    frost_lynx_crouch_feint: [at(0.18), at(0.36, { warnMs: 820 })],
    glacier_golem_glacier_smash: [[at(0.46, { warnMs: 1000 }), spot(0, -0.7, 0.26)]],
    glacier_golem_slow_jabs: [fan(24, { warnMs: 760 }), at(0.32, { warnMs: 760 })],
    glacier_golem_spike_row: [low(100, { speed: 1.45 })],
    aurora_ray_aurora_wave: [wave(0, -1.15, { speed: 1.45 })],
    aurora_ray_glide_cut: [cut(75, 0.26), cut(105, 0.26)],
    aurora_ray_polar_beam: [aim(0.26, { warnMs: 840 })],
    frost_slime_split_pincer: [cut(20, 0.26), cut(160, 0.26)],
    snow_boar_frost_brace: [fan(30, { warnMs: 760 }), at(0.34, { warnMs: 780 })],
    crystal_spider_crystal_roll: [cut(100, 0.36, { warnMs: 820 })],
  }),
  ...table('solar', {
    dune_scorpion_pinch_sting: [fan(30, { warnMs: 760 }), aim(0.22, { warnMs: 800 })],
    dune_scorpion_claw_scissor: [cut(40, 0.24), cut(140, 0.24)],
    dune_scorpion_tail_bluff: [at(0.2), aim(0.26, { warnMs: 780 })],
    sand_djinn_dust_devil: [hunt(0.3, 0.9, { warnMs: 860 })],
    sand_djinn_mirage_twin: [at(0.2), cut(120, 0.34, { warnMs: 780 })],
    sand_djinn_sand_halo: [[ring(0.9, 0.32, { aimed: true }), mark(0.2)]],
    crystal_mantis_twin_scythe: [arc(150, 40, 0.24, { speed: 2.1 }), arc(40, 150, 0.24, { speed: 2.1 })],
    crystal_mantis_shard_volley: [shots(1, 0, { speed: 2.2 }), shots(3, 22, { speed: 2.2 }), shots(1, 0, { speed: 2.3 })],
    crystal_mantis_mantis_drop: [[at(0.4, { warnMs: 860 }), spot(0, -0.55, 0.22)]],
    golden_hare_gold_flurry: [at(0.22), at(0.22), at(0.24), fan(24)],
    sun_moth_sun_ring: [[ring(0.8, 0.32, { aimed: true }), mark(0.2)]],
    sand_bandit_leech_cuts: [cut(50, 0.22), cut(130, 0.22), cut(90, 0.26)],
  }),
  ...table('tide', {
    abyss_eel_volt_line: [strip(90, 0, 0, 0.3, { aimed: true, warnMs: 860 })],
    abyss_eel_coil_bite: [at(0.28), fan(26)],
    abyss_eel_eel_wrap: [fan(34, { warnMs: 880 })],
    puffer_mine_spine_burst: [[shots(3, 30, { speed: 1.6 }), mark(0.22)]],
    puffer_mine_puff_bump: [cut(90, 0.4, { warnMs: 800 })],
    puffer_mine_spine_rain: [[tiles(1, 0.46), mark(0.22)]],
    tide_slime_tide_slap: [wave(0, -1.05, { speed: 1.35 })],
    deep_wisp_deep_flare: [[spot(0, -1, 1, { warnMs: 1000 }), mark(0.2)]],
  }),
  ...table('pyre', {
    magma_slug_lava_trail: [[cut(75, 0.3, { warnMs: 820 }), spot(0, -0.6, 0.22)]],
    magma_slug_ooze_flop: [at(0.42, { warnMs: 840 })],
    magma_slug_slag_spit: [[aim(0.18), spot(0, 0, 0.3, { aimed: true, warnMs: 800 })]],
    ash_harpy_ash_dive: [at(0.38, { warnMs: 880 })],
    ash_harpy_talon_pass: [cut(65, 0.26), cut(115, 0.26)],
    ash_harpy_ash_fan: [low(95, { speed: 1.55 })],
    ember_bat_ember_pop: [[spot(0, -0.9, 0.95, { warnMs: 980 }), mark(0.22)]],
    ash_spider_spine_roll: [cut(90, 0.38, { warnMs: 820 })],
  }),
  ...table('astral', {
    shade_stalker_shadow_stab: [at(0.18), cut(70, 0.34, { warnMs: 780 })],
    shade_stalker_twin_daggers: [cut(80, 0.22), cut(100, 0.22), at(0.3, { warnMs: 700 })],
    shade_stalker_shade_glide: [strip(90, 0, 0, 0.34, { aimed: true, warnMs: 820 })],
    bone_hound_bone_bite: [at(0.24), fan(26)],
    bone_hound_pack_howl: [shots(3, 24, { speed: 1.9 }), shots(3, 32, { speed: 1.9 }), at(0.28)],
    bone_hound_grave_howl: [wave(0, -1.3, { speed: 1.65 })],
    void_slime_star_split: [cut(30, 0.22), cut(150, 0.22), at(0.26)],
    phantom_fox_smoke_dashes: [cut(60, 0.22), cut(120, 0.22), cut(75, 0.22), cut(105, 0.24)],
    storm_yeti_frenzy_fists: [at(0.24), at(0.24), at(0.26), at(0.38, { warnMs: 760 })],
  }),
};

/**
 * Đòn biến thể giữ của loài gốc: cùng hình hiểm hoạ, màu theo nguyên tố mới, báo trước dài thêm chút (`warn` ms)
 * để mỗi con một mẫu riêng. [loài gốc, màu, báo thêm, đuôi đòn đã thay]. Khớp `MONSTER_VARIANT_BASE` (test kiểm).
 */
export const VARIANT_PATTERN_OF: Readonly<Record<string, readonly [base: string, theme: FxTheme, warn: number, replaced: string]>> = {
  golden_hare: ['rabbit', 'solar', 30, 'gust_kick'],
  briar_chieftain: ['briar_goblin', 'verdant', 30, 'dirt_feint'],
  frost_slime: ['verdant_slime', 'frost', 30, 'roll'],
  snow_boar: ['wild_boar', 'frost', 30, 'root_up'],
  sun_moth: ['prism_moth', 'solar', 30, 'sleep_dust'],
  sand_bandit: ['highway_bandit', 'solar', 30, 'knife_toss'],
  tide_slime: ['verdant_slime', 'tide', 50, 'roll'],
  deep_wisp: ['frost_wisp', 'tide', 30, 'shatter_drop'],
  ember_bat: ['dusk_bat', 'pyre', 30, 'drop_fake'],
  ash_spider: ['venom_spider', 'pyre', 30, 'silk_drop'],
  void_slime: ['verdant_slime', 'astral', 70, 'roll'],
  phantom_fox: ['red_fox', 'astral', 30, 'circle_pounce'],
  crystal_spider: ['venom_spider', 'frost', 50, 'poison_spit'],
  storm_yeti: ['yeti_brute', 'astral', 30, 'bear_hug'],
};

const VARIANT_PATTERNS: PatternTable = Object.fromEntries(Object.entries(VARIANT_PATTERN_OF).flatMap(([id, [base, theme, warn, replaced]]) =>
  Object.entries(KIT_PATTERNS)
    .filter(([moveId]) => moveId.startsWith(`${base}_`) && moveId !== `${base}_${replaced}`)
    .map(([moveId, hazards]): [string, readonly Hazard[]] => [`${id}${moveId.slice(base.length)}`, hazards.map((h) => ({
      ...h, warnMs: Math.min(1400, h.warnMs + warn), ...(h.hitFx ? { hitFx: h.hitFx.replace(/foe-[a-z]+-/, `foe-${theme}-`) } : {}),
    }))]),
));

/** chiêu bắt chước của Star Sentinel dài tới sáu nhịp */
const MIRROR: BeatRow[] = [aim(0.26), at(0.36), aim(0.26), at(0.36), aim(0.26), at(0.4)];

export const WILD_PATTERNS: PatternTable = {
  ...KIT_PATTERNS,
  ...NEW_PATTERNS,
  ...VARIANT_PATTERNS,
  ...table('verdant', {
    verdant_slime_bounce: [spot(0, 0, 0.32), at(0.32), at(0.38)],
    briar_goblin_bomb: [[at(0.34, { warnMs: 760 }), spot(0, -0.7, 0.24)]],
    wild_boar_ram: [cut(90, 0.46, { warnMs: 780 })],
    venom_spider_web_trap: [spot(0, 0, 0.4, { aimed: true, x: 0, z: 0, warnMs: 700 })],
  }),
  ...table('pyre', {
    highway_bandit_net: [hunt(0.34, 0.75, { warnMs: 760 })],
    bandit_backstab: [[cut(90, 0.3, { warnMs: 860 }), at(0.32, { warnMs: 860 })]],
    ember_imp_fire_trail: [hunt(0.2, 0.8), hunt(0.2, 0.8), hunt(0.28, 0.85)],
    lava_salamander_roll: [low(80, { speed: 1.6 }), low(100, { speed: 1.6 })],
    cow_red_charge: [cut(70, 0.36), cut(110, 0.4)],
  }),
  ...table('frost', {
    frost_wisp_spiral: [arc(50, 130, 0.18, { x: 0, z: -1, speed: 2.2 }), arc(170, 250, 0.18, { x: 0.87, z: 0.5, speed: 2.2 }), arc(290, 370, 0.18, { x: -0.87, z: 0.5, speed: 2.2 })],
    yeti_brute_snowball: [[at(0.46, { warnMs: 820 })]],
  }),
  ...table('solar', {
    sand_wyrm_spit: [shots(3, 20, { speed: 1.9 }), shots(3, 36, { speed: 2 })],
    sand_wyrm_gulp: [hunt(0.46, 0.95, { warnMs: 940 })],
  }),
  ...table('tide', {
    lantern_jelly_arc: [wave(0, -0.9, { speed: 1.5 }), wave(0, -1.3, { speed: 1.9 })],
    drowned_corsair_pistol: [at(0.18), aim(0.32, { warnMs: 760 })],
  }),
  ...table('astral', {
    tomb_mummy_curse_wave: [low(90, { speed: 1.5 })],
    cult_acolyte_circle: [safe(0.2, 0.5, 0.44, { warnMs: 900 })],
    dusk_bat_screech: [wave(0, -1.3, { speed: 2.2 })],
    hollow_wraith_pass: [strip(0, 0, 0, 0.36, { aimed: true }), strip(90, 0, 0, 0.36, { aimed: true })],
    prism_moth_dust: [[tiles(1, 0.5), mark(0.18)], tiles(0, 0.5)],
    star_sentinel_orbit: [spot(0.3, 0, 0.32), spot(-0.1, 0.3, 0.32), spot(-0.1, -0.3, 0.32)],
    star_mirror: MIRROR,
  }),
  // đòn theo kiểu đánh chung, chỉ dùng khi một con không có bộ đòn riêng
  ...table(undefined, {
    brute_smash: [at(0.4, { warnMs: 760 }), strip(90, 0, 0, 0.44, { aimed: true })],
    brute_rampage: [at(0.36), at(0.36), at(0.5, { warnMs: 760 })],
    brute_chain: [strip(90, -0.2, 0, 0.3), strip(90, 0.2, 0, 0.3), strip(90, -0.2, 0, 0.3), at(0.5, { warnMs: 760 })],
    skr_flurry: [cut(55, 0.22), cut(125, 0.22), cut(90, 0.24)],
    skr_feint: [at(0.2), cut(35, 0.36, { warnMs: 760 })],
    skr_chain: [cut(60, 0.2), cut(60, 0.2), cut(120, 0.2), cut(120, 0.2), cut(0, 0.36)],
    cst_bolt: [shots(1, 0, { speed: 1.6, radius: 0.14 })],
    cst_nova: [ring(0.56, 0.5), ring(1.5, 0.94)],
    cst_hex: [spot(0, 0, 0.42, { warnMs: 780 })],
    grd_bash: [fan(26), fan(34)],
    bst_bite: [at(0.26), fan(30)],
    bst_pounce: [hunt(0.34, 0.9)],
    swm_nibble: [at(0.28)],
    swm_sting: [aim(0.2)],
  }),
  // chiêu chung của bầy: nhìn là thấy hai, ba con cùng ra đòn
  ...table(undefined, {
    pack_pincer: [[wedge(90, 22, { x: -0.9 }), strip(0, 0, 0.35, 0.3), mark()], [strip(0, 0, -0.2, 0.3), wedge(90, 22, { x: 0.9 }), mark()]],
    pack_volley: [volley(55, 2, 10, { x: -0.9 }), volley(125, 2, 10, { x: 0.9 }), shots(3, 30, { speed: 2 })],
    pack_crush: [[cut(45, 0.36, { warnMs: 860 }), cut(135, 0.36, { warnMs: 860 })]],
    pack_ring: [[ring(1.5, 0.95), mark()], [spot(-0.45, -0.25, 0.3), spot(0.45, -0.25, 0.3), mark(0.24)]],
    pack_cover_shot: [spot(0, 0, 0.36), aim(0.32, { warnMs: 780 })],
    pack_swarm: [at(0.26), at(0.26), at(0.26), [at(0.3), spot(0, 0, 0.26)]],
  }),
};
