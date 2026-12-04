/**
 * Bảng khoá hiệu ứng của trận đấu: họ, chất liệu, màu chữ. Không phụ thuộc three.js nên lớp vẽ 2D và HUD dùng chung được.
 * Khoá của địch: `họ.chi_tiết` (contracts/boss-fx.md). Khoá của Anh Hùng: `tên_chi_tiết` (hero-kits).
 */

import type { GlyphName, ShapeName } from './battle-gpu-fx';

export const ELEMENT_FX: Record<string, number> = {
  Verdant: 0x8dffb0, Frost: 0xa8e4ff, Solar: 0xffe07a, Tide: 0x6fe7ff, Pyre: 0xff8a4c, Astral: 0xd59bff,
};

// ---------------------------------------------------------------- chất liệu

export interface FxTheme {
  a: number;
  b: number;
  c: number;
  shape: ShapeName;
  shape2: ShapeName;
  gravity: number;
  glow: boolean;
  /** hình trên đất và hình dựng đứng đặc trưng */
  ground: GlyphName;
  up: GlyphName;
}

export const THEMES: Record<string, FxTheme> = {
  verdant: { a: 0x7ccf5a, b: 0xd8f5a0, c: 0x3f8a3c, shape: 'leaf', shape2: 'dot', gravity: 1.4, glow: false, ground: 'thorns', up: 'roots' },
  wind: { a: 0x8dffb0, b: 0xe8fff0, c: 0x4fd0a0, shape: 'leaf', shape2: 'streak', gravity: 0.3, glow: false, ground: 'vortex', up: 'sand' },
  frost: { a: 0xa8e4ff, b: 0xf2fdff, c: 0x5fa8e0, shape: 'glass', shape2: 'snow', gravity: 6, glow: false, ground: 'frost', up: 'ice' },
  solar: { a: 0xffd36a, b: 0xfff6d0, c: 0xff9d3a, shape: 'star', shape2: 'dot', gravity: -0.6, glow: true, ground: 'sun', up: 'pillar' },
  sand: { a: 0xe8c07a, b: 0xfff0c8, c: 0xa8743a, shape: 'grain', shape2: 'puff', gravity: 2.2, glow: false, ground: 'vortex', up: 'sand' },
  time: { a: 0xffdc8a, b: 0xfff6d8, c: 0x9a86ff, shape: 'grain', shape2: 'gear', gravity: -0.5, glow: true, ground: 'clock', up: 'pillar' },
  tide: { a: 0x5fc8ff, b: 0xdaf6ff, c: 0x2a7fd0, shape: 'drop', shape2: 'bubble', gravity: 6.5, glow: false, ground: 'ripple', up: 'spout' },
  song: { a: 0x7fe8e0, b: 0xf0ffff, c: 0xb48cff, shape: 'note', shape2: 'bubble', gravity: -0.9, glow: true, ground: 'ripple', up: 'aurora' },
  pyre: { a: 0xff8a3c, b: 0xffe08a, c: 0xe0301a, shape: 'ember', shape2: 'puff', gravity: -1.6, glow: true, ground: 'crack', up: 'flame' },
  astral: { a: 0xd59bff, b: 0xf4e6ff, c: 0x7a5cff, shape: 'star', shape2: 'dot', gravity: -0.2, glow: true, ground: 'rune', up: 'aurora' },
  shadow: { a: 0x9a6cff, b: 0xd8c4ff, c: 0x2a1648, shape: 'feather', shape2: 'puff', gravity: 0.8, glow: false, ground: 'moon', up: 'silk' },
  silk: { a: 0xe6e0ff, b: 0xffffff, c: 0xb08cff, shape: 'thread', shape2: 'dot', gravity: 0.4, glow: true, ground: 'web', up: 'silk' },
  steel: { a: 0xcfd8e6, b: 0xffffff, c: 0xe0b860, shape: 'spark', shape2: 'glass', gravity: 9, glow: true, ground: 'ring', up: 'dome' },
  stone: { a: 0xb09a7c, b: 0xe8d8b8, c: 0x6a5a48, shape: 'glass', shape2: 'puff', gravity: 8, glow: false, ground: 'crack', up: 'roots' },
  blood: { a: 0xff5a5a, b: 0xffc0b0, c: 0x9a1424, shape: 'drop', shape2: 'spark', gravity: 7, glow: false, ground: 'scorch', up: 'pillar' },
  paint: { a: 0xff7ab8, b: 0xfff0a0, c: 0x6fe0ff, shape: 'petal', shape2: 'drop', gravity: 3, glow: false, ground: 'rose', up: 'aurora' },
  poison: { a: 0xb4e84a, b: 0xecffb0, c: 0x6a3a9a, shape: 'bubble', shape2: 'drop', gravity: -0.6, glow: false, ground: 'scorch', up: 'flame' },
  light: { a: 0xfff3c0, b: 0xffffff, c: 0xffd36a, shape: 'star', shape2: 'feather', gravity: -0.5, glow: true, ground: 'rune', up: 'pillar' },
};

export const ELEMENT_THEME: Record<string, string> = { Verdant: 'verdant', Frost: 'frost', Solar: 'solar', Tide: 'tide', Pyre: 'pyre', Astral: 'astral' };

/** từ khoá trong fxKey → chất liệu */
const WORDS: readonly [RegExp, string][] = [
  [/sylvan|root|sprout|thorn|vine|bloom|briar|seed|moss|leaf/, 'verdant'],
  [/wind|gale|gust|tempest|storm|zephyr|feather|wing/, 'wind'],
  [/boreal|frost|ice|snow|glacier|freez|blizzard|rime|shard|glacial/, 'frost'],
  [/khepri|time|clock|rewind|chrono|hour|echo|tick/, 'time'],
  [/sand|dune|dust|quick|desert|khopesh|sandstorm|dance/, 'sand'],
  [/leviathan|tide|water|wave|flood|dive|swallow|bubble|rain|undertow|foam|ebb/, 'tide'],
  [/song|melod|note|hymn|chorus|verse|voice|siren/, 'song'],
  [/vulcan|heat|lava|magma|forge|fire|burn|ember|flame|cinder|overheat|furnace|pyre|ash/, 'pyre'],
  [/weaver|silk|web|thread|spider|loom|decoy|shade_silk/, 'silk'],
  [/shadow|night|moon|raven|crow|dark|hunt|stealth|veil|ghost|lunar/, 'shadow'],
  [/serap|aurora|star|astral|void|eclipse|comet|rune/, 'astral'],
  [/sun|solar|day|dawn|noon|flare/, 'solar'],
  [/steel|shield|armor|armour|plate|guard|debt|iron|shell|aegis|parry|spear|lance/, 'steel'],
  [/stone|rock|quake|earth|boulder|crystal/, 'stone'],
  [/blood|bleed|wound|rend|after|scar|lifesteal|bite|fang/, 'blood'],
  [/paint|color|colour|hue|palette|mix|prism/, 'paint'],
  [/poison|venom|spore|toxin|rot|slime/, 'poison'],
  [/light|holy|bless|heal|halo|feather_light|cleanse/, 'light'],
  // theo loài, khi khoá không nói rõ chất liệu
  [/kraken|jelly|coral|turtle|corsair|serpent|crab/, 'tide'],
  [/wyrm|scorpio|mirage|ushabti|camel|mummy|jackal/, 'sand'],
  [/golem|automaton|salamander|imp|drake|horse/, 'pyre'],
  [/wolf|owl|yeti|prowler|stalker|wisp|goat/, 'frost'],
  [/moth|kitsune|wraith|acolyte|bat|nocturne|executioner/, 'shadow'],
  [/archon|sentinel|judge|lancer/, 'astral'],
  [/stag|boar|goblin|sheep|rabbit|chicken|cow|moss|bandit|fox/, 'verdant'],
  // Quán Quân của bảy vùng
  [/^straw_/, 'verdant'], [/^post_/, 'frost'], [/^cook_/, 'sand'], [/^anchor_/, 'tide'], [/^hollow_/, 'pyre'], [/^patch_/, 'silk'], [/^lantern_/, 'light'],
];

function heroKey(key: string): readonly [string, string] | undefined {
  // kết chuỗi bước của Kai: kai_ + ba chữ viết hoa (kai_XDL…)
  return HERO_KEYS[key] ?? (/^kai_[A-Z]+$/.test(key) ? KAI_FINISH : undefined);
}

export function themeFor(key: string, element?: string): FxTheme {
  const own = heroKey(key);
  if (own) return THEMES[own[1]];
  const detail = key.includes('.') ? key.slice(key.indexOf('.') + 1) : key;
  for (const [re, name] of WORDS) if (re.test(detail)) return THEMES[name];
  for (const [re, name] of WORDS) if (re.test(key)) return THEMES[name];
  return THEMES[ELEMENT_THEME[element ?? ''] ?? 'light'];
}

// ---------------------------------------------------------------- họ hiệu ứng (màu chữ theo boss-fx.md)

export const FX_FAMILY_COLOR: Record<string, string> = {
  open: '#fde047', cut: '#86efac', crack: '#bae6fd', guard: '#93c5fd', drain: '#4ade80', steal: '#c4b5fd', mark: '#f472b6', hurt: '#f87171',
  warn: '#fb923c', shift: '#f0abfc', hide: '#94a3b8', show: '#f8fafc', call: '#a3e635', fury: '#ef4444', flee: '#cbd5e1', boom: '#f97316', note: '#e2e8f0',
  // họ của Anh Hùng
  gain: '#fff0b0', full: '#ffe27a', spend: '#ffd9a0', burst: '#ffcf6a', combo: '#ffe27a', finish: '#ffd36a', heal: '#86efac', shield: '#93c5fd', stance: '#f0abfc', chain: '#fde68a', lose: '#a8b0bc', risk: '#fca5a5',
};

/** Khoá của Anh Hùng (hero-kits): họ + chất liệu. */
const HERO_KEYS: Record<string, readonly [string, string]> = {
  aurelia_eclipse: ['full', 'shadow'], corvin_execute: ['finish', 'shadow'], jung_blow: ['boom', 'time'], jung_trace: ['show', 'time'],
  kai_slip: ['lose', 'wind'], kai_stumble: ['lose', 'steel'],
  karen_orange: ['burst', 'pyre'], karen_violet: ['burst', 'astral'], karen_green: ['burst', 'verdant'], karen_masterpiece: ['full', 'paint'], karen_wash: ['lose', 'paint'],
  luma_bell_big: ['full', 'time'], luma_bell_small: ['gain', 'time'], luma_echo: ['burst', 'time'], luma_haste: ['stance', 'time'], luma_rewind: ['stance', 'time'],
  mara_lull: ['stance', 'song'], mara_swell: ['heal', 'song'], mara_hammer: ['burst', 'tide'], mara_choir: ['full', 'song'], mara_break: ['lose', 'song'], mara_finale: ['full', 'song'],
  miran_fade: ['lose', 'wind'], miran_storm: ['full', 'wind'], nerio_tsunami: ['burst', 'tide'], park_default: ['lose', 'steel'], rhea_overheat: ['risk', 'pyre'],
  // đòn địch bị bỏ qua hẳn (bóng giả, nhảy tránh…): nhãn nói lý do
  negate: ['hide', 'light'],
  seok_break: ['lose', 'steel'], soren_crack: ['lose', 'frost'], soren_share: ['shield', 'frost'], soren_shatter: ['finish', 'frost'],
};

const KAI_FINISH = ['combo', 'wind'] as const;

export function fxFamily(key: string): string {
  const own = heroKey(key);
  if (own) return own[0];
  const head = key.split(/[._:/-]/, 1)[0];
  return FX_FAMILY_COLOR[head] ? head : '';
}

/** Màu chữ nổi của một fxKey. */
export function fxTextColor(key: string | undefined, element?: string): string {
  if (!key) return '#f3e9ff';
  const fam = fxFamily(key);
  if (fam) return FX_FAMILY_COLOR[fam];
  return `#${themeFor(key, element).b.toString(16).padStart(6, '0')}`;
}

const BIG = new Set(['open', 'warn', 'fury', 'boom', 'full', 'finish', 'combo']);

/** Nhãn lớn (đứng giữa, chữ to) cho các khoảnh khắc quan trọng. */
export function fxIsBig(key: string | undefined): boolean {
  return Boolean(key && BIG.has(fxFamily(key)));
}
