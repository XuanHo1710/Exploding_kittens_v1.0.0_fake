/**
 * Hệ số cân bằng áp lên chỉ số gốc khi vào trận, và bốn mức độ khó (kèm kiểm tra số tự chỉnh).
 * 1 = giữ nguyên. Sửa ở đây sau khi chạy `scripts/expedition/sim-balance.cjs`.
 */

export interface UnitTuning {
  hp?: number;
  atk?: number;
  def?: number;
  spd?: number;
  /** nhân sát thương gây ra */
  dmg?: number;
  maxBreak?: number;
}

/** heroId -> hệ số */
export const HERO_TUNING: Readonly<Record<string, UnitTuning>> = {
  nereus_tide: { hp: 1.1, atk: 1.16, def: 1.1, spd: 1.05 },
  seraph_glacier: { hp: 0.95, def: 0.95 },
  jung_afterglow: { dmg: 0.94 },
};

/** bossId / archetype Gác Cổng / monsterId -> hệ số */
export const ENEMY_TUNING: Readonly<Record<string, UnitTuning>> = {
  // Đại Trùm: ra tay nhiều hơn và khó bị choáng liên tục, thay vì nhiều máu hơn.
  sylvan_warden: { hp: 0.67, atk: 1.93, spd: 3.05, maxBreak: 1.8 },
  boreal_chevalier: { hp: 0.66, atk: 2.9, spd: 2.8, maxBreak: 3 },
  chronos_khepri: { hp: 1.5, atk: 3.3, spd: 1.62, maxBreak: 1.6 },
  leviathan_sovereign: { hp: 1.6, atk: 4, spd: 2.1, maxBreak: 2.2 },
  vulcan_titan: { hp: 1.15, atk: 2.65, spd: 1.7, maxBreak: 4 },
  nocturne_weaver: { hp: 1.2, atk: 4, spd: 2.5, maxBreak: 1.6 },
  astral_painter_seraphina: { hp: 0.74, atk: 4, spd: 1.24, maxBreak: 3 },
  // Gác Cổng: trận tập 12–13 lượt, một nhịp trúng lấy khoảng 14% máu.
  meadow_stag: { hp: 0.9, atk: 1.2, spd: 1.25, maxBreak: 1.3 }, // Gác Cổng đầu game: nhẹ tay
  moss_sentinel: { hp: 1.15, atk: 2.5, spd: 1.5, maxBreak: 1.6 },
  gale_wolf: { hp: 0.6, atk: 2.75, spd: 1.5, maxBreak: 1.6 },
  frost_golem: { hp: 1.5, atk: 1.35, spd: 1.5, maxBreak: 1.6 },
  snow_prowler: { hp: 0.75, atk: 1.95, spd: 1.5, maxBreak: 1.6 },
  glacier_lancer: { hp: 0.85, atk: 2.45, spd: 1.5, maxBreak: 1.6 },
  dune_scorpio: { hp: 1.7, atk: 1.95, spd: 1.5, maxBreak: 1.6 },
  sun_ushabti: { hp: 1.4, atk: 1.45, spd: 1.5, maxBreak: 1.6 },
  mirage_raider: { hp: 0.6, atk: 1.25, spd: 1.5, maxBreak: 1.6 },
  abyss_serpent: { hp: 1.95, atk: 3.25, spd: 1.5, maxBreak: 1.6 },
  coral_warden: { hp: 1.6, atk: 3.35, spd: 1.5, maxBreak: 1.6 },
  kraken_spawn: { hp: 1.15, atk: 2.7, spd: 1.5, maxBreak: 1.6 },
  magma_automaton: { hp: 1.95, atk: 3.35, spd: 1.5, maxBreak: 1.6 },
  cinder_drake: { hp: 1.6, atk: 1.65, spd: 1.5, maxBreak: 1.6 },
  forge_executioner: { hp: 0.6, atk: 2.2, spd: 1.5, maxBreak: 1.6 },
  night_stalker: { hp: 2.45, atk: 4, spd: 1.5, maxBreak: 1.6 },
  luna_kitsune: { hp: 1.6, atk: 3.55, spd: 1.5, maxBreak: 1.6 },
  eclipse_judge: { hp: 0.85, atk: 4, spd: 1.5, maxBreak: 1.6 },
  aurora_archon_left: { hp: 2.2, atk: 4, spd: 1.5, maxBreak: 1.6 },
  aurora_archon_right: { hp: 1.9, atk: 4, spd: 1.5, maxBreak: 1.6 },
  // Quán Quân: ra tay nhiều, khó bị Phá Thế ngay. Vừa sức hơn Trùm cùng vùng.
  champ_straw_sentinel: { hp: 1.2, atk: 3.4, spd: 2.3, maxBreak: 2.6 },
  champ_frost_postmaster: { hp: 1.5, atk: 3.4, spd: 2.3, maxBreak: 2.6 },
  champ_sunpot_cook: { hp: 1.7, atk: 3.8, spd: 2.3, maxBreak: 2.6 },
  champ_anchor_captain: { hp: 1.5, atk: 3.3, spd: 2.3, maxBreak: 2.6 },
  champ_iron_anchor: { hp: 1.5, atk: 3.3, spd: 2.3, maxBreak: 2.6 },
  champ_hollow_captain: { hp: 2.3, atk: 4, spd: 2.3, maxBreak: 2.6 },
  champ_patchwork_guardian: { hp: 2.4, atk: 4, spd: 2.3, maxBreak: 2.6 },
  champ_undying_lantern: { hp: 2.5, atk: 4, spd: 2.3, maxBreak: 2.6 },
  // Đơn vị Trùm gọi thêm
  boreal_steed: { hp: 0.6 },
  weaver_shade: { hp: 0.75 },
  sera_echo: { hp: 0.7 },
  leviathan_arm: { hp: 0.8 },
  // Quái thường: máu và sức đánh theo vùng, vì sức đội tăng nhanh hơn đường cong của quái.
  rabbit: { hp: 0.85, atk: 1.2 },
  chicken: { hp: 0.85, atk: 1.2 },
  briar_goblin: { hp: 0.85, atk: 1.2 },
  wild_boar: { hp: 0.85, atk: 1.2 },
  sheep: { hp: 0.85, atk: 1.2 },
  red_fox: { hp: 0.85, atk: 1.2 },
  verdant_slime: { hp: 0.85, atk: 1.2 },
  highway_bandit: { hp: 1.1, atk: 1.4 },
  mountain_goat: { hp: 1.1, atk: 1.4 },
  yeti_brute: { hp: 1.1, atk: 1.4 },
  frost_wisp: { hp: 1.3, atk: 1.5 },
  snow_owl: { hp: 1.3, atk: 1.5 },
  venom_spider: { hp: 1.6, atk: 1.7 },
  desert_camel: { hp: 1.6, atk: 1.7 },
  tomb_mummy: { hp: 1.6, atk: 1.7 },
  sand_wyrm: { hp: 1.6, atk: 1.7 },
  lantern_jelly: { hp: 1.8, atk: 1.9 },
  reef_crab: { hp: 1.8, atk: 1.9 },
  drowned_corsair: { hp: 1.8, atk: 1.9 },
  sea_turtle: { hp: 1.8, atk: 1.9 },
  ember_imp: { hp: 2.5, atk: 2.2 },
  lava_salamander: { hp: 2.5, atk: 2.2 },
  cow: { hp: 2.5, atk: 2.2 },
  cult_acolyte: { hp: 2.5, atk: 2.2 },
  dusk_bat: { hp: 3.8, atk: 2.6 },
  horse: { hp: 3.8, atk: 2.6 },
  hollow_wraith: { hp: 3.8, atk: 2.6 },
  prism_moth: { hp: 3.8, atk: 2.6 },
  star_sentinel: { hp: 3.8, atk: 2.6 },
};

/** Loạn Đả: sát thương = mult × công × điểm/100 (× khắc hệ × giáp), không quá `cap` phần máu tối đa của mục tiêu. */
export interface AssaultTuning { mult: number; capBoss: number; capElite: number; capFoe: number }
export const ASSAULT_TUNING: AssaultTuning = { mult: 4, capBoss: 0.06, capElite: 0.12, capFoe: 0.35 };

/**
 * Mức độ khó người chơi tự chọn. Chỉ đổi địch và độ rộng lúc bấm đỡ / né, không đổi phần thưởng.
 * `beatCap`: một nhịp đòn của địch không lấy quá chừng này phần máu tối đa, để không ai ngã từ đầy máu vì hụt một nhịp.
 * `window`: nhân với cửa sổ đỡ (130 ms) và né (200 ms). Lớn hơn 1 = dễ bấm hơn. Client dùng khi chấm nhịp.
 */
export interface DifficultyTuning { hp: number; atk: number; spd: number; beatCap: number; window: number }

export type DifficultyPreset = 'story' | 'standard' | 'hard';
export type DifficultyLevel = DifficultyPreset | 'custom';
/** Năm con số người chơi kéo ở mức Tự chỉnh. Cùng nghĩa với `DifficultyTuning`. */
export type CustomDifficulty = DifficultyTuning;

/**
 * Đợt 013 làm Cốt truyện (mức mặc định) dễ hơn một chút: quái đánh nhẹ hơn, cửa sổ Đỡ / Né rộng hơn.
 * Trước: atk 0.68, beatCap 0.4, window 1.3. Sau: atk 0.6, beatCap 0.35, window 1.45. Máu quái giữ 0.55.
 * Chuẩn và Khó giữ nguyên.
 */
export const DIFFICULTY_TUNING: Readonly<Record<DifficultyPreset, DifficultyTuning>> = {
  story: { hp: 0.55, atk: 0.6, spd: 1, beatCap: 0.35, window: 1.45 },
  standard: { hp: 1, atk: 1, spd: 1, beatCap: 0.55, window: 1 },
  hard: { hp: 1.9, atk: 1.6, spd: 1.5, beatCap: 0.75, window: 0.9 },
};

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = ['story', 'standard', 'hard', 'custom'];
export const DEFAULT_DIFFICULTY: DifficultyPreset = 'story';

export interface DifficultySlider { min: number; max: number; step: number }

/** Thanh kéo của mức Tự chỉnh. Trần một nhịp dừng ở 0.8: kéo hết cỡ vẫn không ngã từ đầy máu vì một nhịp đòn thẳng. */
export const CUSTOM_DIFFICULTY_SLIDERS: Readonly<Record<keyof CustomDifficulty, DifficultySlider>> = {
  hp: { min: 0.4, max: 2.5, step: 0.05 },
  atk: { min: 0.4, max: 2, step: 0.05 },
  spd: { min: 0.7, max: 1.5, step: 0.05 },
  window: { min: 0.7, max: 2, step: 0.05 },
  beatCap: { min: 0.2, max: 0.8, step: 0.05 },
};

export const CUSTOM_DIFFICULTY_KEYS = ['hp', 'atk', 'spd', 'window', 'beatCap'] as const satisfies readonly (keyof CustomDifficulty)[];

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Kiểm tra số người chơi gửi lên. Thiếu, không phải số, hoặc ngoài thanh kéo thì trả về null. */
export function parseCustomDifficulty(raw: unknown): CustomDifficulty | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {} as CustomDifficulty;
  for (const k of CUSTOM_DIFFICULTY_KEYS) {
    const v: unknown = Object.hasOwn(raw, k) ? (raw as Record<string, unknown>)[k] : undefined;
    const lim = CUSTOM_DIFFICULTY_SLIDERS[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lim.min - 1e-9 || v > lim.max + 1e-9) return null;
    out[k] = round2(Math.min(lim.max, Math.max(lim.min, Math.round(v / lim.step) * lim.step)));
  }
  return out;
}

type DifficultyHolder = { difficulty?: string; customDifficulty?: unknown };

/** Bộ số thật sự dùng cho một hồ sơ hoặc một trận. Dữ liệu lạ thì lùi về mức Chuẩn. */
export function difficultyTuningOf(src: DifficultyHolder): DifficultyTuning {
  if (src.difficulty === 'custom') return parseCustomDifficulty(src.customDifficulty) ?? DIFFICULTY_TUNING.standard;
  return src.difficulty === 'story' || src.difficulty === 'hard' ? DIFFICULTY_TUNING[src.difficulty] : DIFFICULTY_TUNING.standard;
}

/** Phần độ khó chép vào trận lúc bắt đầu: giữa trận có đổi cài đặt thì trận đang đánh không đổi theo. */
export function difficultySnapshot(profile: DifficultyHolder): { difficulty: DifficultyLevel; customDifficulty?: CustomDifficulty } {
  if (profile.difficulty === 'custom') {
    const custom = parseCustomDifficulty(profile.customDifficulty);
    return custom ? { difficulty: 'custom', customDifficulty: custom } : { difficulty: 'standard' };
  }
  return { difficulty: profile.difficulty === 'story' || profile.difficulty === 'hard' ? profile.difficulty : 'standard' };
}

/** Cờ ghi lại rằng người chơi đã tự chọn mức ít nhất một lần. */
export const DIFFICULTY_ASKED_FLAG = 'difficulty_asked';

/** Máy chủ: đổi độ khó của hồ sơ. Trả về câu báo lỗi, hoặc null khi đã đổi. Sai thì không sửa gì. */
export function applyDifficultyChoice(
  profile: { difficulty?: DifficultyLevel; customDifficulty?: CustomDifficulty; flags?: Record<string, string | number | boolean> },
  raw: { difficulty?: unknown; custom?: unknown },
): string | null {
  const level = DIFFICULTY_LEVELS.find((d) => d === raw.difficulty);
  if (!level) return 'Độ khó không hợp lệ.';
  if (level === 'custom') {
    const custom = parseCustomDifficulty(raw.custom);
    if (!custom) return 'Số tự chỉnh không hợp lệ.';
    profile.customDifficulty = custom;
  }
  profile.difficulty = level;
  profile.flags = { ...profile.flags, [DIFFICULTY_ASKED_FLAG]: true };
  return null;
}

/** Có cần hỏi chọn mức không: chỉ khi người chơi chưa từng tự chọn. */
export const needsDifficultyChoice = (profile: { flags?: Record<string, unknown> } | null | undefined): boolean =>
  Boolean(profile) && profile!.flags?.[DIFFICULTY_ASKED_FLAG] !== true;
