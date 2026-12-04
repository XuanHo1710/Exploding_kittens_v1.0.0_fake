/** Vũ đạo của quái thường, quái gọi thêm, chiêu bầy và các đòn sinh tự động (`<quái>_m1_combo`, `<quái>_special`…). */

import { act, type Act, type Build, type FoeSpec, type Fx } from './foe-choreo-acts';
import type { EnemyChoreo, FoeChoreoTime, FxCue } from './battle-contracts';
import { CHOREO_FX, type Tint } from './foe-choreo-core';
import { hash, kitOf, salted, styleOf, type MoveRow } from './foe-choreo-gates';
import { SPECIES } from './foe-choreo-species';
import { VOLATILE_FUSE } from './foe-choreo-species-b';
import { EXPEDITION_CHAMPIONS, EXPEDITION_GATEKEEPERS, EXPEDITION_MONSTERS, MONSTER_KITS, MONSTER_VARIANT_BASE, monsterKeyOf, monsterSpeciesOf } from '../../../shared/src';

const S = { quiet: true, hold: 220 } as const;

/** Vóc dáng từng con. Không có tên thì coi là 'swift'. */
const BUILDS: Record<Build, string> = {
  heavy: 'wild_boar yeti_brute desert_camel cow reef_crab sea_turtle moss_sentinel frost_golem sun_ushabti coral_warden magma_automaton forge_executioner champ_straw_sentinel champ_iron_anchor champ_hollow_captain champ_patchwork_guardian tomb_mummy sheep glacier_golem thorn_beetle',
  float: 'frost_wisp snow_owl lantern_jelly dusk_bat hollow_wraith prism_moth star_sentinel cult_acolyte cinder_drake eclipse_judge aurora_archon_left aurora_archon_right champ_frost_postmaster champ_undying_lantern pollen_sprite sand_djinn aurora_ray ash_harpy puffer_mine',
  low: 'verdant_slime sand_wyrm venom_spider lava_salamander dune_scorpio abyss_serpent kraken_spawn abyss_eel magma_slug dune_scorpion',
  swift: '',
};
const BUILD_OF = new Map<string, Build>(Object.entries(BUILDS).flatMap(([b, list]) => list.split(' ').filter(Boolean).map((k): [string, Build] => [k, b as Build])));
/** biến thể mang vóc dáng của loài gốc */
const buildOf = (key: string): Build => BUILD_OF.get(key) ?? BUILD_OF.get(monsterSpeciesOf(key)) ?? 'swift';

const TINT_OF = new Map<string, Tint>();
const learn = (id: string, element: string) => TINT_OF.set(monsterKeyOf(id), element.toLowerCase() as Tint);
for (const g of EXPEDITION_GATEKEEPERS) for (const e of g.enemies) learn(e.enemyId, e.element);
for (const c of EXPEDITION_CHAMPIONS) for (const u of c.units) learn(u.unitId, u.element);
for (const m of EXPEDITION_MONSTERS) learn(m.monsterId, m.element);
const tintOf = (key: string): Tint => TINT_OF.get(key) ?? 'astral';

const mon = (key: string, rows: readonly MoveRow[]) => kitOf(key, tintOf(key), buildOf(key), rows, SPECIES[key]);

const BASE_WILD: Readonly<Record<string, EnemyChoreo>> = Object.fromEntries([
  ...mon('verdant_slime', [['bounce', 'hop hop hop', [['water/splash', 'target', 0.7], ['foe-verdant-slam', 'target', 0.85, 'l']]]]),
  ...mon('briar_goblin', [['bomb', 'overarm', [['foe-verdant-burst', 'target', 1], ['foe-pyre-burst', 'target', 0.6]]]]),
  ...mon('highway_bandit', [['net', 'lasso', [['nocturne-snare', 'target', 0.6], ['foe-smoke', 'target', 0.7]]]]),
  ...mon('frost_wisp', [['spiral', 'spiral spiral spiral', [['foe-frost-bolt', 'target', 0.85], ['ice/snowflake-burst', 'target', 0.9, 'l']]]]),
  ...mon('yeti_brute', [['snowball', 'snowroll', [['nature/boulder', 'target', 0.95], ['foe-frost-slam', 'target', 0.9]], { camera: 'low' }]]),
  ...mon('sand_wyrm', [
    ['spit', 'regurgitate regurgitate', [['foe-solar-bolt', 'target', 0.9]]],
    ['gulp', 'swallow', [['khepri-quicksand', 'ground_target', 0.7], ['foe-bite', 'target', 1.2]], { camera: 'low', dim: 0.2 }],
    ['dig', 'bury', [['khepri-quicksand', 'actor', 0.6]], S],
  ]),
  ...mon('tomb_mummy', [['curse_wave', 'curse', [['shadow/shadow-tendrils', 'targets', 0.8], ['foe-astral-burst', 'targets', 0.8]], { all: true, dim: 0.3 }]]),
  ...mon('venom_spider', [['web_trap', 'webshot', [['nocturne-snare', 'target', 0.65], ['nature/acid-splash', 'target', 0.8]]]]),
  ...mon('lantern_jelly', [['arc', 'zigarc zigarc', [['lightning/thunderclap', 'targets', 0.7], ['foe-tide-burst', 'targets', 0.7]], { all: true, dim: 0.2 }]]),
  ...mon('drowned_corsair', [['pistol', 'cock fire', [['foe-smoke', 'actor', 0.5, 'm'], ['foe-tide-bolt', 'target', 1.1, 'l']]]]),
  ...mon('ember_imp', [['fire_trail', 'scorch scorch cartwheel', [['foe-pyre-rend', 'target', 0.85], ['foe-pyre-burst', 'target', 0.8, 'l']]]]),
  ...mon('lava_salamander', [['roll', 'wheel wheel', [['foe-pyre-slam', 'target', 0.95]]]]),
  ...mon('cult_acolyte', [['circle', 'summon', [['sera-starmap', 'ground_center', 0.7], ['foe-astral-burst', 'targets', 0.95]], { all: true, dim: 0.35 }]]),
  ...mon('dusk_bat', [['screech', 'sonic', [['foe-warcry', 'actor', 1.1], ['foe-astral-burst', 'targets', 0.6]], { all: true }]]),
  ...mon('hollow_wraith', [['pass', 'phase phase', [['melee/scythe-reap', 'target', 0.85], ['foe-astral-rend', 'target', 0.9]], { ghosts: 2, dim: 0.2 }]]),
  ...mon('prism_moth', [['dust', 'sift sift', [['foe-solar-burst', 'targets', 0.75]], { all: true }]]),
  ...mon('star_sentinel', [['orbit', 'satellite satellite satellite', [['foe-astral-bolt', 'target', 0.9], ['arcane/star-fall', 'target', 0.9, 'l']], { camera: 'orbit' }]]),
  ...mon('wild_boar', [['ram', 'plow', [['foe-verdant-slam', 'target', 1.15], ['sylvan-quake', 'target', 0.4, 'a', { priority: 0 }]], { camera: 'low' }], ['paw', 'scrape', [['foe-verdant-slam', 'actor', 0.5]], S]]),
  ...kitOf('bandit', 'pyre', 'swift', [['backstab', 'backstab', [['melee/dagger-flurry', 'target', 1], ['foe-pyre-rend', 'target', 1]], { camera: 'close', dim: 0.25 }]], SPECIES.highway_bandit),
  ...mon('cow', [['red_charge', 'redline', [['foe-pyre-slam', 'target', 1.2]], { camera: 'low' }]]),
  ...mon('rabbit', [['flee', 'dartaway', [['spawn/poof', 'actor', 0.6]], S]]),
  ...mon('chicken', [['call', 'crow', [['foe-warcry', 'actor', 0.6]], S]]),
  ...kitOf('camel', 'solar', 'heavy', [['water', 'drink', [['foe-mend', 'actor', 0.8], ['water/splash', 'actor', 0.6]], S]], SPECIES.desert_camel),
  ...mon('star', [['mirror', 'cast', [['sera-borrow', 'actor', 0.55], ['foe-astral-bolt', 'target', 1]], { dim: 0.2 }]]),
  // quái gọi thêm của Trùm
  ...kitOf('shade', 'astral', 'swift', [['cut', 'blink', [['nocturne-crescent', 'target', 0.65]], { dim: 0.2 }]]),
  ...kitOf('echo', 'astral', 'float', [['sing', 'cast', [['sera-lost-call', 'actor', 0.6]], S]]),
  ...kitOf('sprout', 'verdant', 'low', [['grow', 'hold', [['sylvan-seed', 'actor', 0.5]], S]]),
  ...kitOf('steed', 'frost', 'swift', [['gallop', 'pass rush', [['boreal-hoof-beat', 'target', 0.7]]]]),
  ...kitOf('arm', 'tide', 'low', [['lash', 'lash', [['levia-tail-whip', 'target', 0.6]]]]),
  // chiêu bầy: con ra mặt đánh, bóng đồng đội bọc quanh
  ...kitOf('pack', 'verdant', 'swift', [
    ['pincer', 'pass pass', [['foe-verdant-rend', 'target', 1], ['melee/claw-swipe', 'target', 0.9, 'l']], { ghosts: 2, camera: 'close' }],
    ['volley', 'shoot shoot shoot', [['foe-solar-bolt', 'target', 0.85]], { ghosts: 2 }],
    ['crush', 'rush', [['foe-pyre-slam', 'target', 1.25]], { ghosts: 2, camera: 'low' }],
    ['ring', 'spin leap', [['foe-astral-burst', 'targets', 0.7, 'f'], ['foe-astral-slam', 'targets', 0.9, 'l']], { all: true, ghosts: 3, camera: 'orbit' }],
    ['cover_shot', 'curl shoot', [['foe-guard', 'actor', 0.8, 'f'], ['foe-frost-bolt', 'target', 1.1, 'l']]],
    ['swarm', 'bite flurry bite flurry', [['foe-bite', 'target', 0.9]], { ghosts: 4, camera: 'close' }],
  ]),
  // bộ đòn theo tính cách (quái không có đòn riêng)
  ...kitOf('brute', 'pyre', 'heavy', [
    ['smash', 'slam'], ['rampage', 'rush slam rush', undefined, { camera: 'close' }], ['roar', 'roar', [['foe-warcry', 'actor', 1.1]], S], ['chain', 'sweep slam', undefined, { camera: 'close' }],
  ]),
  ...kitOf('skr', 'verdant', 'swift', [
    ['flurry', 'flurry flurry flurry'], ['feint', 'fake blink', undefined, { dim: 0.15 }], ['smoke', 'curl', [['foe-smoke', 'actor', 1]], S], ['chain', 'pass flurry pass', undefined, { ghosts: 1 }],
  ]),
  ...kitOf('cst', 'astral', 'float', [['bolt', 'shoot'], ['nova', 'cast', [['arcane/mana-burst', 'ground_center', 1.1], ['foe-astral-burst', 'targets', 0.8]], { all: true, dim: 0.25 }], ['hex', 'cast', [['shadow/shadow-tendrils', 'target', 0.8]], { dim: 0.25 }]]),
  ...kitOf('grd', 'solar', 'heavy', [['bash', 'rush'], ['fortify', 'curl', [['foe-guard', 'actor', 1.1]], S], ['mend', 'cast', [['foe-mend', 'actor', 1]], S]]),
  ...kitOf('bst', 'verdant', 'swift', [['bite', 'bite', [['foe-bite', 'target', 1.05]]], ['pounce', 'leap'], ['howl', 'roar', [['foe-warcry', 'actor', 1.1]], S]]),
  ...kitOf('swm', 'verdant', 'low', [['nibble', 'bite bite', [['foe-bite', 'target', 0.8]]], ['sting', 'lance']]),
]);

// ------------------------------------------------------------------ hiệu ứng riêng của 6 kiểu đòn mới (astral-monsters)

/**
 * Bảng hiệu ứng astral-monsters: [lúc chạm (ms), độ dài (ms), nằm trên đất]. Khớp `hit`, `duration` trong
 * tools/expedition/pixelfx/src/fx/astral-monsters/*.js. Màu tô lúc chạy theo nguyên tố của quái (`id@frost`…).
 */
export const MONSTER_FX = {
  'burrow-warn': [700, 1000, true],
  'burrow-burst': [200, 1100, false],
  'spit-splat': [240, 1200, false],
  'roar-wave': [160, 1000, false],
  'charge-dust': [180, 900, false],
  'grab-claws': [260, 900, false],
  'summon-sigil': [520, 1200, true],
  // đợt 014: đòn riêng của loài mới và biến thể
  'volt-line': [200, 800, false],
  'sand-vortex': [320, 1000, false],
  'pollen-puff': [240, 1100, false],
  'lava-trail': [220, 1200, true],
  'spike-burst': [140, 900, false],
  'crystal-slash': [140, 800, false],
  'self-burst': [800, 1300, false],
  'aurora-wave': [220, 1000, false],
} as const satisfies Record<string, readonly [number, number, boolean]>;
type MonsterFx = keyof typeof MONSTER_FX;
/** Cỡ chung: vòng báo chui đất bằng cỡ vòng báo `foe-warn-ring` (bán kính ~28 đơn vị). */
const MONSTER_FX_SCALE = 0.5;

type MonsterCue = readonly [MonsterFx, FxCue['at'], number, 'a' | 'f' | 'l'];
/** Hiệu ứng theo kiểu đòn: [hiệu ứng, chỗ đặt, cỡ, nhịp nào ('a' mọi nhịp, 'f' nhịp đầu, 'l' nhịp cuối)]. */
const ANIM_FX: Readonly<Record<string, readonly MonsterCue[]>> = {
  burrow: [['burrow-warn', 'target', 1, 'a'], ['burrow-burst', 'target', 1, 'a']],
  spit: [['spit-splat', 'target', 1, 'a']],
  roar: [['roar-wave', 'actor', 1.1, 'f']],
  charge: [['charge-dust', 'target', 1, 'a']],
  grab: [['grab-claws', 'target', 1, 'a']],
  summon: [['summon-sigil', 'actor', 1, 'f']],
};

/**
 * Hiệu ứng riêng của từng đòn (đợt 014), thêm vào hiệu ứng của kiểu đòn. Cú chạm của hiệu ứng rơi đúng nhịp.
 * Đòn tự bùng của biến thể Dễ Nổ dùng `self-burst`: vòng báo trên đất hiện từ sớm để kịp chạy ra.
 */
export const MOVE_FX: Readonly<Record<string, readonly MonsterCue[]>> = {
  // điện của lươn
  abyss_eel_volt_line: [['volt-line', 'target', 1, 'a']],
  abyss_eel_eel_wrap: [['volt-line', 'target', 0.8, 'a']],
  abyss_eel_special: [['volt-line', 'target', 1.2, 'a']],
  abyss_eel_special_aoe: [['volt-line', 'targets', 1, 'a']],
  storm_yeti_frenzy_fists: [['volt-line', 'target', 0.8, 'l']],
  // lốc cát, lốc tro
  sand_djinn_dust_devil: [['sand-vortex', 'target', 1, 'a']],
  sand_djinn_sand_halo: [['sand-vortex', 'targets', 0.8, 'a']],
  sand_djinn_special_aoe: [['sand-vortex', 'targets', 1.1, 'a']],
  ash_harpy_ash_fan: [['sand-vortex', 'targets', 0.8, 'a']],
  ash_harpy_special_aoe: [['sand-vortex', 'targets', 1, 'a']],
  // phấn hoa
  pollen_sprite_drowse_puff: [['pollen-puff', 'target', 1, 'a']],
  pollen_sprite_pollen_drift: [['pollen-puff', 'targets', 0.9, 'a']],
  pollen_sprite_special: [['pollen-puff', 'target', 1.2, 'a']],
  pollen_sprite_special_aoe: [['pollen-puff', 'targets', 1.1, 'a']],
  sun_moth_sun_ring: [['pollen-puff', 'targets', 0.9, 'a']],
  // vệt dung nham
  magma_slug_lava_trail: [['lava-trail', 'target', 1, 'a']],
  magma_slug_special_aoe: [['lava-trail', 'targets', 1.1, 'a']],
  // nổ gai
  puffer_mine_spine_burst: [['spike-burst', 'target', 1, 'a']],
  puffer_mine_spine_rain: [['spike-burst', 'targets', 0.8, 'a']],
  puffer_mine_special: [['spike-burst', 'target', 1.3, 'a']],
  puffer_mine_special_aoe: [['spike-burst', 'targets', 1, 'a']],
  thorn_beetle_shell_drop: [['spike-burst', 'targets', 0.9, 'a']],
  thorn_beetle_special_aoe: [['spike-burst', 'targets', 1.1, 'a']],
  ash_spider_spine_roll: [['spike-burst', 'target', 0.9, 'a']],
  // lưỡi pha lê
  crystal_mantis_twin_scythe: [['crystal-slash', 'target', 1, 'a']],
  crystal_mantis_special: [['crystal-slash', 'target', 1.3, 'a']],
  crystal_mantis_special_aoe: [['crystal-slash', 'targets', 1, 'a']],
  frost_lynx_claw_trio: [['crystal-slash', 'target', 0.8, 'l']],
  crystal_spider_crystal_roll: [['crystal-slash', 'target', 0.9, 'a']],
  shade_stalker_twin_daggers: [['crystal-slash', 'target', 0.7, 'l']],
  // tự bùng (Dễ Nổ)
  deep_wisp_deep_flare: [['self-burst', 'actor', 1, 'f']],
  ember_bat_ember_pop: [['self-burst', 'actor', 1, 'f']],
  // sóng sáng
  aurora_ray_aurora_wave: [['aurora-wave', 'actor', 1, 'f']],
  aurora_ray_special_aoe: [['aurora-wave', 'actor', 1.2, 'f']],
  tide_slime_tide_slap: [['aurora-wave', 'actor', 0.9, 'f']],
};

/** hiệu ứng báo trước: vẽ trên cùng để không bị hiệu ứng khác che */
const WARN_FX: ReadonlySet<MonsterFx> = new Set(['burrow-warn', 'self-burst']);

/** Gắn thêm hiệu ứng của kiểu đòn (và của riêng đòn, nếu có) vào vũ đạo (giữ nguyên đối tượng để bảng vùng nguy hiểm vẫn tra được). */
export function withMonsterFx(c: EnemyChoreo, anim: string | undefined, tint: Tint, all = false, own: readonly MonsterCue[] = []): EnemyChoreo {
  const list = [...((anim && ANIM_FX[anim]) || []), ...own];
  if (!list.length) return c;
  const base = c.emit?.bind(c);
  type Timed = { t: number; hit: number; cue: FxCue };
  const queues = new Map<string, { cues: Timed[]; i: number }>();
  const build = (beatT: readonly number[]) => {
    const cues: Timed[] = [];
    beatT.forEach((b, i) => {
      for (const [fx, at, scale, when] of list) {
        if ((when === 'f' && i > 0) || (when === 'l' && i < beatT.length - 1)) continue;
        const [hit, , flat] = MONSTER_FX[fx];
        const anchor = all && at === 'target' ? 'targets' : at;
        cues.push({ t: b - hit, hit: b, cue: { fx: `astral-monsters/${fx}@${tint}`, at: anchor, scale: MONSTER_FX_SCALE * scale, ...(flat ? { flat: true } : {}), priority: WARN_FX.has(fx) ? 2 : 1 } });
      }
    });
    return cues.sort((p, q) => p.t - q.t);
  };
  c.emit = (t: FoeChoreoTime) => {
    const out = base ? [...base(t)] : [];
    const id = t.beatT.join();
    let q = queues.get(id);
    if (!q) {
      q = { cues: build(t.beatT), i: 0 };
      queues.set(id, q);
      if (queues.size > 8) queues.delete(queues.keys().next().value as string);
    }
    while (q.i < q.cues.length && q.cues[q.i].t <= t.now + 70) {
      const { t: T, hit, cue } = q.cues[q.i++];
      if (T >= t.now) { out.push({ ...cue, delayMs: Math.round(T - t.now) }); continue; }
      // vào trễ: phát nhanh hơn để cú chạm vẫn rơi đúng nhịp (như foe-choreo-core), trễ quá thì bỏ
      const left = hit - t.now;
      if (left < 40) { if (left > -120) out.push({ ...cue, rate: 3 }); continue; }
      out.push({ ...cue, rate: Math.min(3, (hit - T) / left) });
    }
    return out;
  };
  CHOREO_FX.set(c, [...(CHOREO_FX.get(c) ?? []), ...list.map(([fx]) => `astral-monsters/${fx}@${tint}`)]);
  return c;
}

// ------------------------------------------------------------------ bộ đòn riêng của 29 loài (MONSTER_KITS)

const WIDE_ALL = { all: true, camera: 'wide' } as const;
const LOW_ALL = { all: true, camera: 'low' } as const;

/**
 * Động tác của từng đòn trong `MONSTER_KITS`: khoá `<loài>_<đuôi>` → hàng của `kitOf`.
 * Động tác tra trong bộ riêng của loài trước (foe-choreo-species.ts, foe-choreo-beasts.ts).
 */
const KIT_ROWS: Readonly<Record<string, readonly MoveRow[]>> = {
  verdant_slime: [
    ['flop', 'pillar', [['water/splash', 'target', 0.8], ['foe-verdant-slam', 'target', 0.95, 'l']], { camera: 'low' }],
    ['acid', 'spit', [['nature/acid-splash', 'target', 0.8], ['foe-verdant-bolt', 'target', 0.8]]],
    ['roll', 'roll roll'],
  ],
  briar_goblin: [['zig_stab', 'zig zig jack'], ['somersault', 'tumble', undefined, { camera: 'low' }], ['dirt_feint', 'flipback jack', undefined, { dim: 0.15 }]],
  wild_boar: [['tusk_toss', 'shoulder gore'], ['mud_charge', 'plow', [['foe-verdant-slam', 'target', 1.05], ['nature/quake', 'actor', 0.4, 'a', { priority: 0 }]], { camera: 'low' }], ['root_up', 'plow shoulder gore', undefined, { camera: 'close' }]],
  red_fox: [['snap', 'brush mouse'], ['fire_spit', 'huff', [['fire/flame-pillar', 'target', 0.35], ['foe-pyre-bolt', 'target', 0.85]]], ['circle_pounce', 'vonvo', [['foe-bite', 'target', 1], ['foe-pyre-rend', 'target', 0.8]], { camera: 'close' }]],
  rabbit: [['hind_kick', 'hopkick hopkick'], ['hole_pop', 'dig', [['nature/earth-spike', 'target', 0.6], ['foe-verdant-slam', 'target', 0.8]], { camera: 'low' }], ['gust_kick', 'thump', [['nature/tornado', 'target', 0.5], ['foe-verdant-bolt', 'target', 0.8]]]],
  chicken: [['peck_flurry', 'peck peck peck'], ['crow_blast', 'crow', [['foe-warcry', 'actor', 0.9], ['foe-verdant-burst', 'targets', 0.6]], WIDE_ALL], ['spur_drop', 'flaprise', undefined, { camera: 'low' }]],
  sheep: [['ram_charge', 'ramback', [['foe-verdant-slam', 'target', 1]], { camera: 'low' }], ['horn_hook', 'hook hook'], ['moss_stomp', 'rearslam', [['sylvan-quake', 'ground_center', 0.5], ['foe-verdant-slam', 'targets', 0.8]], LOW_ALL]],
  highway_bandit: [['cross_cut', 'slide cross', [['melee/double-slash', 'target', 0.85], ['foe-pyre-rend', 'target', 0.85, 'l']]], ['cloak_twirl', 'twirl cross', undefined, { dim: 0.15 }], ['knife_toss', 'fan fan', [['melee/thrust', 'target', 0.7], ['foe-pyre-bolt', 'target', 0.75]]]],
  frost_wisp: [['ice_needle', 'spiral breathe spiral', [['ice/ice-crystal', 'target', 0.5], ['foe-frost-bolt', 'target', 0.75]]], ['frost_breath', 'breathe', [['ice/frost-nova', 'ground_center', 0.6], ['foe-frost-burst', 'targets', 0.7]], WIDE_ALL], ['shatter_drop', 'shatterdrop', undefined, { camera: 'low' }]],
  yeti_brute: [['haymaker', 'haymaker haymaker'], ['chest_roar', 'chestpound', [['foe-warcry', 'actor', 1.1], ['foe-frost-burst', 'targets', 0.6]], WIDE_ALL], ['bear_hug', 'bearhug', [['foe-frost-slam', 'target', 0.95]], { camera: 'close' }]],
  snow_owl: [['silent_glide', 'glide glide'], ['head_turn', 'headturn talon', undefined, { dim: 0.15 }], ['wing_gust', 'wingbuff', [['nature/tornado', 'ground_center', 0.6], ['foe-verdant-burst', 'targets', 0.6]], WIDE_ALL]],
  mountain_goat: [['horn_charge', 'clash', [['foe-frost-slam', 'target', 1]], { camera: 'low' }], ['hoof_kick', 'hindkick hindkick'], ['rock_slide', 'avalanche', [['nature/boulder', 'targets', 0.7], ['foe-frost-slam', 'targets', 0.8]], LOW_ALL]],
  sand_wyrm: [['sand_bite', 'coil coil'], ['tunnel', 'tunnel', [['khepri-quicksand', 'target', 0.6], ['foe-solar-slam', 'target', 0.9]], { camera: 'low' }], ['tail_whip', 'sidewind sidewind coil']],
  tomb_mummy: [['bandage_lash', 'bandagewhip bandagewhip'], ['bandage_snare', 'wrap', [['melee/whip-crack', 'target', 0.9], ['shadow/shadow-tendrils', 'target', 0.6]]], ['scarab_swarm', 'curse curse curse', [['khepri-scarab-tide', 'target', 0.45], ['foe-astral-bolt', 'target', 0.7]], { ghosts: 3 }]],
  desert_camel: [['side_kick', 'sidekick sidekick'], ['spit_glob', 'snort', [['water/splash', 'target', 0.8], ['foe-solar-bolt', 'target', 0.7]]], ['sand_kick', 'sitdown', [['khepri-dune-wave', 'ground_center', 0.5], ['foe-solar-burst', 'targets', 0.7]], LOW_ALL]],
  venom_spider: [['fang_strike', 'rearfang rearfang'], ['poison_spit', 'webshot', [['nature/acid-splash', 'target', 0.7], ['foe-verdant-bolt', 'target', 0.75]]], ['silk_drop', 'silkdrop', undefined, { camera: 'low' }]],
  lantern_jelly: [['tentacle_zap', 'pulse pendulum pulse', [['lightning/zap-hit', 'target', 0.85], ['foe-tide-rend', 'target', 0.75]]], ['bubble_bomb', 'bubble bubble', [['levia-bubble', 'target', 0.5], ['foe-tide-bolt', 'target', 0.8]]], ['engulf', 'engulf', [['lightning/thunderclap', 'target', 0.6], ['foe-tide-slam', 'target', 0.85]], { camera: 'close' }]],
  drowned_corsair: [['fencing', 'fence fence riposte'], ['sea_sway', 'sway riposte', undefined, { dim: 0.15 }], ['tide_rush', 'tidewalk', [['water/splash', 'target', 1], ['foe-tide-slam', 'target', 0.9]], { camera: 'low' }]],
  reef_crab: [['claw_pinch', 'pinch', [['foe-bite', 'target', 0.95], ['foe-tide-rend', 'target', 0.8]], { camera: 'close' }], ['scuttle_snap', 'scuttle pinch scuttle'], ['bubble_spit', 'clack', [['levia-bubble', 'ground_center', 0.5], ['foe-tide-burst', 'targets', 0.7]], WIDE_ALL]],
  sea_turtle: [['shell_spin', 'shelldisc', [['water/splash', 'target', 0.8], ['foe-tide-slam', 'target', 0.95]], { camera: 'low' }], ['neck_snap', 'snapneck snapneck'], ['tide_heave', 'heave', [['levia-swell', 'ground_center', 0.5], ['foe-tide-burst', 'targets', 0.75]], LOW_ALL]],
  ember_imp: [['fire_juggle', 'juggle juggle juggle', [['fire/spirit-flame', 'target', 0.45], ['foe-pyre-bolt', 'target', 0.7]]], ['flame_spit', 'backspring', [['fire/flame-pillar', 'target', 0.35], ['foe-pyre-burst', 'target', 0.75]]], ['cartwheel', 'cartwheel', [['foe-pyre-slam', 'target', 0.95]], { camera: 'low' }]],
  lava_salamander: [['belly_slide', 'bellyslide', [['foe-pyre-slam', 'target', 0.95], ['fire/flame-pillar', 'actor', 0.3, 'a', { priority: 0 }]], { camera: 'low' }], ['magma_dive', 'magmabreach', [['vulcan-slag', 'target', 0.6], ['foe-pyre-slam', 'target', 0.95]], { camera: 'low' }], ['snap_tail', 'snap snap tailslap']],
  cult_acolyte: [['staff_arc', 'staffarc staffarc'], ['call_shades', 'summon glide glide', [['nocturne-crescent', 'target', 0.6], ['foe-astral-rend', 'target', 0.75]], { ghosts: 3, dim: 0.2 }], ['dark_chant', 'kneel', [['sera-starmap', 'ground_center', 0.55], ['foe-astral-burst', 'targets', 0.75]], { ...WIDE_ALL, dim: 0.3 }]],
  cow: [['horn_gore', 'horn horn'], ['bull_rush', 'rush', [['foe-pyre-slam', 'target', 1.1]], { camera: 'low' }], ['bellow', 'bellow', [['foe-warcry', 'actor', 1.15], ['foe-pyre-burst', 'targets', 0.6]], WIDE_ALL]],
  dusk_bat: [['swoop_bite', 'flutter nip', [['foe-bite', 'target', 0.85]]], ['bat_call', 'sonic loop nip', [['foe-astral-rend', 'target', 0.7], ['foe-bite', 'target', 0.7, 'l']], { ghosts: 4 }], ['drop_fake', 'dropfake loop', undefined, { dim: 0.15 }]],
  hollow_wraith: [['scythe_reap', 'reap reap'], ['soul_pull', 'soulpull', [['shadow/life-steal', 'target', 0.8], ['foe-astral-bolt', 'target', 0.8]], { dim: 0.25 }], ['seep_rise', 'seep', [['shadow/shadow-tendrils', 'target', 0.7], ['foe-astral-slam', 'target', 0.9]], { dim: 0.25, camera: 'low' }]],
  prism_moth: [['prism_ray', 'ray', [['sera-prism-ray', 'target', 0.6], ['foe-solar-bolt', 'target', 0.8]]], ['dazzle_drop', 'dazzle folddrop', undefined, { dim: 0.15 }], ['sleep_dust', 'sift', [['pickups/collect-burst', 'targets', 0.7], ['foe-solar-burst', 'targets', 0.65]], WIDE_ALL]],
  horse: [['night_gallop', 'canter', [['boreal-hoof-beat', 'target', 0.6], ['foe-astral-slam', 'target', 0.9]], { camera: 'low' }], ['rear_stomp', 'rear', undefined, { camera: 'low' }], ['side_feint', 'sidepass clear', undefined, { dim: 0.15 }]],
  star_sentinel: [['rook_lance', 'rook', [['melee/thrust', 'target', 0.85], ['foe-astral-rend', 'target', 0.85]]], ['halo_ring', 'halo halo', [['holy/halo', 'targets', 0.7], ['foe-astral-burst', 'targets', 0.7]], { ...WIDE_ALL, camera: 'orbit' }], ['meteor_lance', 'meteorlance', undefined, { camera: 'low' }]],
};

// ------------------------------------------------------------------ đợt 014: 14 loài mới và 14 biến thể

/** Động tác của 14 loài mới (bộ động tác ở foe-choreo-species-b.ts). */
const NEW_ROWS: Readonly<Record<string, readonly MoveRow[]>> = {
  thorn_beetle: [
    ['curl_roll', 'rollcurl', [['nature/thorns', 'target', 0.6], ['foe-verdant-slam', 'target', 1]], { camera: 'low' }],
    ['horn_pry', 'hornpry hornpry'],
    ['shell_drop', 'shelldrop', [['nature/thorns', 'targets', 0.6], ['foe-verdant-burst', 'targets', 0.75]], LOW_ALL],
  ],
  pollen_sprite: [
    ['drowse_puff', 'puff', [['nature/healing-bloom', 'target', 0.5], ['foe-verdant-bolt', 'target', 0.7]]],
    ['petal_darts', 'darts darts darts', [['sylvan-petal', 'target', 0.45], ['foe-verdant-bolt', 'target', 0.65]]],
    ['pollen_drift', 'drift', [['sylvan-spore', 'ground_center', 0.55], ['foe-verdant-burst', 'targets', 0.6]], WIDE_ALL],
  ],
  frost_lynx: [
    ['snow_ambush', 'ambush', [['ice/snowflake-burst', 'target', 0.7], ['foe-frost-slam', 'target', 0.9]], { camera: 'low' }],
    ['claw_trio', 'rake rake rake'],
    ['crouch_feint', 'stalk pounce', undefined, { dim: 0.15 }],
  ],
  glacier_golem: [
    ['glacier_smash', 'overhead', [['ice/ice-shatter', 'target', 0.8], ['foe-frost-slam', 'target', 1.1]], { camera: 'low' }],
    ['slow_jabs', 'jab jab'],
    ['spike_row', 'spikestomp', [['boreal-icicle', 'targets', 0.5], ['foe-frost-slam', 'targets', 0.8]], LOW_ALL],
  ],
  dune_scorpion: [
    ['pinch_sting', 'pinch sting', [['foe-bite', 'target', 0.8, 'f'], ['nature/acid-splash', 'target', 0.7, 'l'], ['foe-solar-rend', 'target', 0.8, 'l']], { camera: 'close' }],
    ['claw_scissor', 'scissor scissor'],
    ['tail_bluff', 'raise sting', undefined, { dim: 0.15 }],
  ],
  sand_djinn: [
    ['dust_devil', 'conjure', [['nature/tornado', 'target', 0.6], ['foe-solar-bolt', 'target', 0.75]]],
    ['mirage_twin', 'mirage strike', [['khepri-mirage', 'target', 0.5, 'f'], ['foe-solar-rend', 'target', 0.85, 'l']], { dim: 0.15 }],
    ['sand_halo', 'whirl', [['khepri-dune-wave', 'ground_center', 0.5], ['foe-solar-burst', 'targets', 0.7]], WIDE_ALL],
  ],
  abyss_eel: [
    ['volt_line', 'charge', [['lightning/lightning-strike', 'target', 0.5], ['foe-tide-bolt', 'target', 0.85]]],
    ['coil_bite', 'coilbite coilbite'],
    ['eel_wrap', 'wrap', [['lightning/zap-hit', 'target', 0.8], ['foe-tide-rend', 'target', 0.8]], { camera: 'close' }],
  ],
  puffer_mine: [
    ['spine_burst', 'inflate', [['nature/thorns', 'target', 0.6], ['foe-tide-burst', 'target', 0.85]], { camera: 'close' }],
    ['puff_bump', 'bump', [['levia-bubble', 'target', 0.5], ['foe-tide-slam', 'target', 0.85]], { camera: 'low' }],
    ['spine_rain', 'spout', [['nature/thorns', 'targets', 0.5], ['foe-tide-burst', 'targets', 0.6]], WIDE_ALL],
  ],
  magma_slug: [
    ['lava_trail', 'ooze', [['vulcan-slag', 'target', 0.6], ['foe-pyre-slam', 'target', 0.85]], { camera: 'low' }],
    ['ooze_flop', 'rear', undefined, { camera: 'low' }],
    ['slag_spit', 'hawk', [['fire/flame-pillar', 'target', 0.35], ['foe-pyre-bolt', 'target', 0.8]]],
  ],
  ash_harpy: [
    ['ash_dive', 'dive', [['fire/meteor', 'target', 0.4], ['foe-pyre-slam', 'target', 0.95]], { camera: 'low' }],
    ['talon_pass', 'rake rake'],
    ['ash_fan', 'fan', [['nature/tornado', 'ground_center', 0.6], ['foe-pyre-burst', 'targets', 0.6]], WIDE_ALL],
  ],
  shade_stalker: [
    ['shadow_stab', 'vanish backstab', [['foe-smoke', 'actor', 0.6, 'f'], ['nocturne-crescent', 'target', 0.6, 'l'], ['foe-astral-rend', 'target', 0.9, 'l']], { dim: 0.25 }],
    ['twin_daggers', 'stab stab stab', [['melee/dagger-flurry', 'target', 0.8], ['foe-astral-rend', 'target', 0.75, 'l']]],
    ['shade_glide', 'glide', [['shadow/shadow-tendrils', 'target', 0.6], ['foe-astral-rend', 'target', 0.9]], { ghosts: 1, dim: 0.2 }],
  ],
  bone_hound: [
    ['bone_bite', 'snap snap'],
    ['pack_howl', 'howl packrun packrun', [['foe-bite', 'target', 0.8], ['foe-astral-rend', 'target', 0.7, 'l']], { ghosts: 3 }],
    ['grave_howl', 'howl', [['foe-warcry', 'actor', 1.1], ['foe-astral-burst', 'targets', 0.6]], WIDE_ALL],
  ],
  aurora_ray: [
    ['aurora_wave', 'wave', [['sera-ribbon', 'ground_center', 0.6], ['foe-frost-burst', 'targets', 0.7]], WIDE_ALL],
    ['glide_cut', 'sweep sweep', [['melee/spin-slash', 'target', 0.7], ['foe-frost-rend', 'target', 0.8]]],
    ['polar_beam', 'beam', [['sera-prism-ray', 'target', 0.55], ['foe-frost-bolt', 'target', 0.85]]],
  ],
  crystal_mantis: [
    ['twin_scythe', 'scythe backhand', [['melee/double-slash', 'target', 0.85], ['foe-solar-rend', 'target', 0.8]]],
    ['shard_volley', 'fling fling fling', [['ice/ice-crystal', 'target', 0.45], ['foe-solar-bolt', 'target', 0.7]]],
    ['mantis_drop', 'prey', undefined, { camera: 'low' }],
  ],
};

/** Đòn mới của 14 biến thể (đòn giữ của loài gốc lấy từ KIT_ROWS, đổi màu theo nguyên tố). Động tác là của loài gốc đã phủ nết riêng. */
const VARIANT_ROWS: Readonly<Record<string, readonly MoveRow[]>> = {
  golden_hare: [['gold_flurry', 'hopkick hopkick hopkick thump', [['nature/tornado', 'target', 0.4], ['foe-solar-rend', 'target', 0.75]]]],
  briar_chieftain: [['war_cry', 'roar', [['foe-warcry', 'actor', 1.1], ['foe-verdant-burst', 'targets', 0.6]], WIDE_ALL]],
  frost_slime: [['split_pincer', 'splitburst hop', [['ice/ice-shatter', 'target', 0.7], ['foe-frost-rend', 'target', 0.8]], { ghosts: 1 }]],
  snow_boar: [['frost_brace', 'shoulder plow', [['foe-guard', 'actor', 0.8, 'f'], ['foe-frost-slam', 'target', 1, 'l']], { camera: 'close' }]],
  sun_moth: [['sun_ring', 'shakedust', [['holy/sunburst', 'targets', 0.6], ['foe-solar-burst', 'targets', 0.7]], WIDE_ALL]],
  sand_bandit: [['leech_cuts', 'cross twirl cross', [['shadow/life-steal', 'target', 0.7], ['foe-solar-rend', 'target', 0.8]]]],
  tide_slime: [['tide_slap', 'geyser', [['levia-swell', 'ground_center', 0.5], ['foe-tide-burst', 'targets', 0.75]], LOW_ALL]],
  deep_wisp: [['deep_flare', 'spiral', [['explosions/plasma-explosion', 'actor', 0.6], ['foe-tide-burst', 'targets', 0.9]], { ...WIDE_ALL, dim: 0.2 }]],
  ember_bat: [['ember_pop', 'sonic', [['explosions/big-explosion', 'actor', 0.5], ['foe-pyre-burst', 'targets', 0.9]], { ...WIDE_ALL, dim: 0.2 }]],
  ash_spider: [['spine_roll', 'webspin', [['nature/thorns', 'target', 0.7], ['foe-pyre-slam', 'target', 0.9]], { camera: 'low' }]],
  void_slime: [['star_split', 'splitburst spit spit', [['arcane/star-fall', 'target', 0.5], ['foe-astral-bolt', 'target', 0.75]], { ghosts: 2 }]],
  phantom_fox: [['smoke_dashes', 'slipstream slipstream slipstream slipstream', [['foe-smoke', 'target', 0.6], ['foe-astral-rend', 'target', 0.75]], { ghosts: 1 }]],
  crystal_spider: [['crystal_roll', 'skitter', [['ice/ice-crystal', 'target', 0.6], ['foe-frost-slam', 'target', 0.9]], { camera: 'low' }]],
  storm_yeti: [['frenzy_fists', 'haymaker fists haymaker fists', [['lightning/zap-hit', 'target', 0.6], ['foe-astral-slam', 'target', 0.85, 'l']], { camera: 'close' }]],
};

/** Đổi hiệu ứng nguyên tố của loài gốc sang nguyên tố của biến thể (`foe-verdant-slam` → `foe-frost-slam`). */
const recolor = (fx: readonly Fx[] | undefined, from: Tint, to: Tint): readonly Fx[] | undefined =>
  fx?.map(([name, ...rest]) => [name.replace(`foe-${from}-`, `foe-${to}-`), ...rest] as unknown as Fx);

/** Bộ hàng của một biến thể: đòn giữ lấy của loài gốc, đòn đã thay lấy ở `VARIANT_ROWS`. */
function variantRows(id: string): readonly MoveRow[] {
  const base = MONSTER_VARIANT_BASE[id];
  const mine = new Set(MONSTER_KITS[id]?.moves.map(([tail]) => tail) ?? []);
  const kept = (KIT_ROWS[base] ?? []).filter(([tail]) => mine.has(tail))
    .map(([tail, acts, fx, extra]): MoveRow => [tail, acts, recolor(fx, tintOf(base), tintOf(id)), extra]);
  return [...kept, ...(VARIANT_ROWS[id] ?? [])];
}

/** Hàng động tác của cả 57 loại (29 loài cũ, 14 loài mới, 14 biến thể). */
const ALL_ROWS: Readonly<Record<string, readonly MoveRow[]>> = {
  ...KIT_ROWS, ...NEW_ROWS, ...Object.fromEntries(Object.keys(MONSTER_VARIANT_BASE).map((id) => [id, variantRows(id)])),
};

/** id đòn → kiểu ra đòn, để thêm hiệu ứng riêng của kiểu (astral-monsters) lên vũ đạo. */
const KIT_ANIM = new Map<string, string>(Object.entries(MONSTER_KITS).flatMap(([key, kit]) => [
  ...kit.moves.map(([tail, , , , , , anim]): [string, string] => [`${key}_${tail}`, anim]),
  [`${key}_special`, kit.special[3]], [`${key}_special_aoe`, kit.aoe[3]],
]));

/**
 * Xác sắp nổ của tính chất Dễ Nổ (luật ở boss-mechanics-wild.ts, `volatileFuse`): một đòn nổ cả đội ở nhịp 900 ms.
 * Thân phình và nháy đỏ (VOLATILE_FUSE), vòng báo `self-burst` màu lửa hiện từ sớm, cú nổ rơi đúng nhịp.
 */
export const VOLATILE_FUSE_BLAST = 'volatile_fuse_blast_m9_quake';
const FUSE_CHOREO: Readonly<Record<string, EnemyChoreo>> = Object.fromEntries(
  kitOf('volatile_fuse', 'pyre', 'heavy', [
    ['blast_m9_quake', 'fuse', [['explosions/big-explosion', 'actor', 0.9, 'l'], ['foe-pyre-burst', 'targets', 0.9, 'l']], { all: true, camera: 'wide', dim: 0.2 }],
  ], VOLATILE_FUSE).map(([id, c]): [string, EnemyChoreo] => [id, withMonsterFx(c, undefined, 'pyre', true, [['self-burst', 'actor', 1.1, 'f']])]),
);

const KIT_CHOREO: Readonly<Record<string, EnemyChoreo>> = Object.fromEntries(
  Object.entries(ALL_ROWS).flatMap(([key, rows]) => mon(key, rows).map(([id, c]): [string, EnemyChoreo] => [id, withMonsterFx(c, KIT_ANIM.get(id), tintOf(key), false, MOVE_FX[id])])),
);

/** Mọi vũ đạo có tên của quái thường, thú, quái gọi thêm, chiêu bầy và bộ đòn riêng của 57 loại. */
export const WILD_CHOREO: Readonly<Record<string, EnemyChoreo>> = { ...BASE_WILD, ...KIT_CHOREO, ...FUSE_CHOREO };

// ------------------------------------------------------------------ đòn sinh tự động

type Arch = 'jab' | 'combo' | 'leap' | 'feint' | 'sweep' | 'pierce' | 'bolt' | 'barrage' | 'quake' | 'syncopate';

/** Mỗi kiểu đòn có một cách diễn theo vóc dáng: cùng "combo" nhưng gấu, chồn, hồn ma và rắn ra đòn khác hẳn nhau. */
const SCRIPT: Record<Arch, Record<Build, readonly string[]>> = {
  jab: { heavy: ['rush slam', 'stomp rush'], swift: ['rush bite', 'pass rush', 'toss rush'], float: ['swoop swoop', 'hover swoop'], low: ['bite lash', 'bounce bite'] },
  combo: { heavy: ['rush slam toss', 'drag slam sweep'], swift: ['flurry flurry flurry blink', 'bite flurry toss', 'pass flurry pass'], float: ['swoop spin swoop', 'lance flurry lance'], low: ['bite lash bite', 'bounce bite lash'] },
  syncopate: { heavy: ['rush rush slam', 'sweep sweep leap'], swift: ['flurry flurry blink', 'bite bite leap'], float: ['lance lance swoop'], low: ['bite bite burrow', 'lash lash burrow'] },
  leap: { heavy: ['leap'], swift: ['leap'], float: ['swoop'], low: ['burrow', 'bounce'] },
  feint: { heavy: ['fake slam'], swift: ['fake blink', 'fake leap'], float: ['fake swoop', 'fake blink'], low: ['fake burrow', 'fake lash'] },
  sweep: { heavy: ['sweep spin', 'drag sweep'], swift: ['spin sweep', 'pass sweep'], float: ['spin hover', 'sweep spin'], low: ['lash spin'] },
  pierce: { heavy: ['rush rush'], swift: ['lance pass', 'pass pass'], float: ['swoop pass'], low: ['lance bite'] },
  bolt: { heavy: ['lob'], swift: ['shoot'], float: ['hover'], low: ['breath'] },
  barrage: { heavy: ['lob shoot'], swift: ['shoot'], float: ['hover cast'], low: ['breath shoot'] },
  quake: { heavy: ['stomp', 'slam'], swift: ['leap'], float: ['cast', 'roar'], low: ['stomp', 'burrow'] },
};
const ALL_PARTY = new Set<Arch>(['sweep', 'quake']);


const GENERATED = /^(.+)_m[123]_(jab|combo|leap|feint|sweep|pierce|bolt|barrage|quake|syncopate)$/;
const SPECIAL = /^(.+)_special(_aoe)?$/;

/** Vũ đạo của đòn sinh tự động; không phải đòn loại này thì trả undefined. */

/** Đòn sinh tự động và Tuyệt Kỹ của 57 loại quái và thú: động tác riêng của loài (biến thể dùng của loài gốc, có nết riêng). */
function speciesChoreo(key: string, kind: string, scope: 'one' | 'all', id: string): EnemyChoreo | undefined {
  const sp = SPECIES[key];
  if (!sp) return undefined;
  const ways = (sp.plan[kind] ?? sp.plan.any).split('|'), plan = ways[hash(`${key}_${kind}_${scope}_${id}`) % ways.length];
  const all = scope === 'all', special = kind.startsWith('special');
  return act({
    el: tintOf(key), build: buildOf(key), acts: plan.split(' ').map((a) => sp.acts[a] ?? (a as Act)), all, trail: sp.trail, mark: sp.mark,
    camera: kind === 'leap' || kind === 'quake' ? 'low' : all ? 'wide' : special ? 'close' : undefined, dim: special ? 0.3 : undefined,
    fx: special ? [[`foe-${tintOf(key)}-rend`, all ? 'targets' : 'target', 0.8, 'm'], [`foe-${tintOf(key)}-burst`, all ? 'targets' : 'target', 1.1, 'l'], [`foe-${tintOf(key)}-slam`, all ? 'targets' : 'target', 1.05, 'l'], ['foe-warcry', 'actor', 0.9, 'f', { priority: 0 }]] : undefined,
  });
}

export function generatedChoreo(moveId: string): EnemyChoreo | undefined {
  const g = GENERATED.exec(moveId);
  if (g) {
    const key = g[1], arch = g[2] as Arch, build = buildOf(key), h = hash(moveId);
    const own = speciesChoreo(key, arch, ALL_PARTY.has(arch) ? 'all' : 'one', moveId);
    if (own) return own;
    const list = SCRIPT[arch][build];
    const all = ALL_PARTY.has(arch);
    const spec: FoeSpec = { el: tintOf(key), build, acts: list[h % list.length].split(' ') as Act[], all, camera: all ? 'wide' : undefined };
    if (arch === 'combo' && build === 'swift' && h % 3 === 0) spec.ghosts = 1;
    if (arch === 'leap' || arch === 'quake') spec.camera = 'low';
    spec.style = salted(styleOf(key), h);
    return act(spec);
  }
  const s = SPECIAL.exec(moveId);
  if (!s) return undefined;
  const key = s[1], build = buildOf(key), h = hash(moveId), all = Boolean(s[2]);
  const own = speciesChoreo(key, all ? 'special_aoe' : 'special', all ? 'all' : 'one', moveId);
  // Tuyệt Kỹ của 57 loại: thêm hiệu ứng theo kiểu ra đòn riêng (chui đất, phun, gầm…) và hiệu ứng riêng của chiêu
  if (own) return withMonsterFx(own, KIT_ANIM.get(moveId), tintOf(key), all, MOVE_FX[moveId]);
  const one = { heavy: ['roar slam', 'leap'], swift: ['blink', 'pass leap'], float: ['cast swoop', 'cast blink'], low: ['burrow', 'lash burrow'] }[build];
  const many = { heavy: ['leap', 'stomp'], swift: ['spin', 'pass'], float: ['cast', 'hover'], low: ['spin', 'burrow'] }[build];
  const tint = tintOf(key), list = all ? many : one;
  const last = all ? 'targets' : 'target';
  return act({
    el: tint, build, acts: list[h % list.length].split(' ') as Act[], all, camera: all ? 'wide' : 'close', dim: 0.3, ghosts: build === 'swift' ? 2 : 0, style: salted(styleOf(key), h),
    fx: [[`foe-${tint}-rend`, last, 0.8, 'm'], [`foe-${tint}-burst`, last, 1.1, 'l'], [`foe-${tint}-slam`, last, 1.05, 'l'], ['foe-warcry', 'actor', 0.9, 'f', { priority: 0 }]],
  });
}

/**
 * Cách diễn chung khi chỉ biết kiểu ra đòn, đủ cho mọi giá trị của `ENEMY_ATTACK_ANIMS`.
 * Sáu kiểu mới: chui đất trồi lên, hít sâu phun, phồng ngực gầm, lao húc, quăng tay giật về, niệm gọi bầy (có bóng đồng loại).
 */
export const FALLBACK: Readonly<Record<string, EnemyChoreo>> = Object.fromEntries(
  ([
    ['lunge', 'rush bite'], ['combo', 'flurry'], ['leap', 'leap'], ['feint', 'fake blink'], ['spin', 'spin'], ['dash', 'pass'], ['projectile', 'shoot'], ['barrage', 'shoot'], ['slam', 'slam'],
    ['burrow', 'burrow'], ['spit', 'breath'], ['roar', 'roar'], ['charge', 'rush'], ['grab', 'pull'], ['summon', 'cast'],
  ] as const).map(([anim, acts]) => [anim, withMonsterFx(act({ el: 'astral', build: 'swift', acts: acts.split(' ') as Act[], ...(anim === 'summon' ? { ghosts: 3 } : {}) }), anim, 'astral')]),
);
