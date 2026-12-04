/**
 * WebAudio synthesized 16-bit & Clair-Obscur-inspired arpeggio audio engine
 * for Astral Expedition Pixel (`006-astral-expedition-pixel`).
 * Zero external paid audio assets required; respects global Dock mute state.
 */

export type ExpeditionSfxKind =
  | 'cursor'
  | 'confirm'
  | 'timed_perfect'
  | 'timed_good'
  | 'timed_miss'
  | 'parry_clang'
  | 'parry_riposte'
  | 'dodge_whoosh'
  | 'hit_impact'
  | 'break_shatter'
  | 'boss_phase'
  | 'anchor_rest'
  | 'chest_open'
  | 'orb_spin'
  | 'ssr_fanfare'
  | 'victory'
  | 'defeat'
  | 'charm_drop'
  | 'charm_lucky'
  | 'comet_streak'
  | 'summon_burst'
  | 'card_reveal'
  // thao tác ra đòn
  | 'cmd_tick'
  | 'cmd_perfect'
  | 'cmd_good'
  | 'cmd_miss'
  | 'guard_block'
  // né đòn thời gian thực và Loạn Đả
  | 'rt_warn'
  | 'rt_warn_special'
  | 'rt_jump'
  | 'rt_close'
  | 'rt_hit'
  | 'assault_start'
  | 'assault_weak'
  // tiếng ra đòn theo loại vũ khí, mỗi Anh Hùng một tiếng
  | StrikeSfxKind;

export type StrikeSfxKind =
  | 'strike_rapier'
  | 'strike_pistol'
  | 'strike_brush'
  | 'strike_hammer'
  | 'strike_bow'
  | 'strike_twinblade'
  | 'strike_tide'
  | 'strike_scythe'
  | 'strike_spear'
  | 'strike_whip'
  | 'strike_greatsword'
  | 'strike_icesword'
  | 'strike_clock'
  | 'strike_katana';

export type ExpeditionBgmMood = 'none' | 'overworld' | 'battle' | 'boss' | 'aurora_final';

let audioCtx: AudioContext | null = null;
let muted = false;
let expeditionMuted = false;

export function setExpeditionMuted(value: boolean): void {
  expeditionMuted = value;
  if (value) stopExpeditionBgm();
}
let currentMood: ExpeditionBgmMood = 'none';
let bgmTimer: number | null = null;
let bgmStep = 0;

function readGlobalMuted(): boolean {
  if (expeditionMuted) return true;
  try {
    const raw = JSON.parse(localStorage.getItem('meono.settings.v2') ?? '{}');
    if (typeof raw.sound === 'boolean') return !raw.sound;
  } catch {
    /* ignore */
  }
  return false;
}

function getCtx(): AudioContext | null {
  if (muted) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durSec: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
  delaySec = 0,
  slideToFreq?: number,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), t0 + durSec);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + durSec + 0.02);
}

let noiseBuf: AudioBuffer | null = null;

/** Tiếng gió / va chạm: nhiễu trắng qua bộ lọc, tần số trượt từ `from` tới `to`. */
function playNoise(durSec: number, gainPeak: number, from: number, to: number, delaySec = 0, q = 1.2, type: BiquadFilterType = 'bandpass'): void {
  const ctx = getCtx();
  if (!ctx) return;
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let st = 22222; // nhiễu cố định, mỗi lần chơi nghe như nhau
    for (let i = 0; i < d.length; i++) { st = (st * 16807) % 2147483647; d[i] = (st / 2147483647) * 2 - 1; }
  }
  const t0 = ctx.currentTime + delaySec;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(Math.max(40, from), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + durSec);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.02, durSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + durSec + 0.02);
}

/** Tiếng ra đòn của từng Anh Hùng (theo vũ khí đang cầm trong sprite). */
export const HERO_STRIKE_SFX: Readonly<Record<string, StrikeSfxKind>> = {
  gustave_blade: 'strike_rapier', celine_prism: 'strike_brush', bastian_aegis: 'strike_hammer', lyra_frostbow: 'strike_bow',
  kestrel_dune: 'strike_twinblade', nereus_tide: 'strike_tide', corvus_night: 'strike_scythe', ignis_valkyrie: 'strike_spear',
  marina_abyss: 'strike_whip', aurelia_eclipse: 'strike_greatsword', seraph_glacier: 'strike_icesword', lumina_chrono: 'strike_clock',
  jung_afterglow: 'strike_katana',
};

function playStrike(kind: StrikeSfxKind): void {
  switch (kind) {
    case 'strike_rapier': // kiếm mảnh: rít gió ngắn + tiếng thép thanh
      playNoise(0.11, 0.07, 5200, 1800);
      playTone(1975.5, 0.12, 'triangle', 0.035, 0.015, 2637);
      break;
    case 'strike_pistol': // súng ma đạo: nổ gọn, dư âm gió
      playNoise(0.16, 0.12, 900, 160, 0, 0.7, 'lowpass');
      playTone(180, 0.14, 'square', 0.05, 0, 60);
      playNoise(0.2, 0.04, 2600, 700, 0.05);
      break;
    case 'strike_brush': // cọ: tiếng quét ướt rồi một giọt sáng
      playNoise(0.2, 0.06, 1100, 2600, 0, 0.8);
      playTone(1046.5, 0.16, 'sine', 0.05, 0.06, 1318.5);
      break;
    case 'strike_hammer': // búa khiên: nện trầm, thép rung
      playTone(92, 0.26, 'sine', 0.13, 0, 46);
      playNoise(0.12, 0.09, 700, 180, 0, 0.6, 'lowpass');
      playTone(415.3, 0.3, 'triangle', 0.04, 0.01, 392);
      break;
    case 'strike_bow': // cung: bật dây, mũi tên cắm băng
      playTone(220, 0.09, 'sawtooth', 0.05, 0, 520);
      playNoise(0.12, 0.05, 3000, 6500, 0.01);
      playTone(2793.8, 0.16, 'sine', 0.04, 0.07, 2093);
      break;
    case 'strike_twinblade': // song đao: hai nhát liền nhau
      playNoise(0.07, 0.07, 3600, 1400);
      playNoise(0.08, 0.06, 4200, 1700, 0.06);
      playTone(1568, 0.07, 'square', 0.02, 0.06);
      break;
    case 'strike_tide': // sóng: ào dâng rồi vỡ
      playNoise(0.3, 0.08, 320, 1500, 0, 0.7);
      playTone(659.3, 0.2, 'sine', 0.045, 0.04, 987.8);
      break;
    case 'strike_scythe': // lưỡi hái: vung dài, trầm và lạnh
      playNoise(0.2, 0.08, 1500, 350, 0, 2);
      playTone(146.8, 0.3, 'sawtooth', 0.035, 0.02, 98);
      playTone(1174.7, 0.14, 'triangle', 0.025, 0.1, 880);
      break;
    case 'strike_spear': // thương lửa: phụt lửa
      playNoise(0.22, 0.09, 500, 2400, 0, 0.8);
      playTone(196, 0.16, 'sawtooth', 0.05, 0.02, 98);
      break;
    case 'strike_whip': // roi: vút lên rồi đét, kèm một nốt ngân
      playNoise(0.1, 0.05, 900, 4200);
      playNoise(0.05, 0.11, 5200, 2600, 0.085);
      playTone(587.3, 0.26, 'sine', 0.045, 0.09);
      break;
    case 'strike_greatsword': // đại kiếm: nặng, dư âm chuông
      playNoise(0.2, 0.1, 1200, 220, 0, 0.8);
      playTone(110, 0.28, 'triangle', 0.1, 0.02, 65);
      playTone(880, 0.35, 'sine', 0.035, 0.04);
      break;
    case 'strike_icesword': // băng: vỡ thành mảnh
      playNoise(0.09, 0.08, 2400, 7000);
      [2349, 2960, 1976, 3322].forEach((f, i) => playTone(f, 0.09, 'triangle', 0.028, 0.03 + i * 0.028));
      break;
    case 'strike_clock': // đồng hồ: tích, tắc, ngân
      playTone(2093, 0.03, 'square', 0.04);
      playTone(1396.9, 0.03, 'square', 0.04, 0.07);
      playTone(1046.5, 0.3, 'sine', 0.05, 0.1);
      break;
    case 'strike_katana': // rút kiếm: tiếng xoẹt sáng, chốt bằng nhát đá
      playNoise(0.09, 0.09, 7000, 2200);
      playTone(2637, 0.14, 'triangle', 0.035, 0.005, 1760);
      playTone(130, 0.1, 'sine', 0.07, 0.07, 70);
      break;
  }
}

const lastStrikeAt = new Map<string, number>();

/** Tiếng ra đòn của `heroId`; gọi trùng trong 45 ms (cùng một nhịp) thì bỏ qua. */
export function playHeroStrike(heroId: string, kind: StrikeSfxKind | undefined = HERO_STRIKE_SFX[heroId]): void {
  if (!kind) return;
  const now = performance.now();
  if (now - (lastStrikeAt.get(heroId) ?? -999) < 45) return;
  lastStrikeAt.set(heroId, now);
  playExpeditionSfx(kind);
}

export function playExpeditionSfx(kind: ExpeditionSfxKind): void {
  muted = readGlobalMuted();
  if (muted) return;

  switch (kind) {
    case 'cursor':
      playTone(587.33, 0.055, 'triangle', 0.05);
      break;
    case 'confirm':
      playTone(523.25, 0.08, 'triangle', 0.07);
      playTone(783.99, 0.12, 'triangle', 0.07, 0.05);
      break;
    case 'timed_perfect':
      playTone(659.25, 0.1, 'sine', 0.1);
      playTone(987.77, 0.14, 'triangle', 0.11, 0.05);
      playTone(1318.5, 0.24, 'sine', 0.1, 0.1);
      break;
    case 'timed_good':
      playTone(587.33, 0.1, 'triangle', 0.08);
      playTone(880, 0.16, 'triangle', 0.08, 0.06);
      break;
    case 'timed_miss':
      playTone(220, 0.16, 'sawtooth', 0.06, 0, 140);
      break;
    case 'parry_clang':
      playTone(1480, 0.09, 'square', 0.09, 0, 920);
      playTone(2217, 0.18, 'sine', 0.1, 0.02);
      break;
    case 'parry_riposte':
      playTone(440, 0.09, 'sawtooth', 0.1, 0, 880);
      playTone(880, 0.15, 'square', 0.09, 0.07);
      playTone(1174.66, 0.26, 'triangle', 0.11, 0.14);
      break;
    case 'dodge_whoosh':
      playTone(420, 0.14, 'sine', 0.07, 0, 190);
      break;
    case 'hit_impact':
      playTone(150, 0.14, 'sawtooth', 0.1, 0, 62);
      break;
    case 'break_shatter':
      playTone(980, 0.08, 'square', 0.1, 0, 320);
      playTone(620, 0.14, 'sawtooth', 0.1, 0.05, 160);
      playTone(1240, 0.24, 'triangle', 0.09, 0.08);
      break;
    case 'boss_phase':
      playTone(146.83, 0.45, 'sawtooth', 0.11, 0, 110);
      playTone(220, 0.45, 'triangle', 0.09, 0.08);
      playTone(440, 0.5, 'sine', 0.09, 0.18);
      break;
    case 'anchor_rest':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.22, 'sine', 0.07, i * 0.08));
      break;
    case 'chest_open':
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => playTone(f, 0.18, 'triangle', 0.08, i * 0.07));
      break;
    case 'orb_spin':
      playTone(392, 0.12, 'sine', 0.06, 0, 587.33);
      break;
    case 'ssr_fanfare':
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) =>
        playTone(f, 0.28, i % 2 === 0 ? 'triangle' : 'sine', 0.09, i * 0.075),
      );
      break;
    case 'victory':
      [440, 554.37, 659.25, 880].forEach((f, i) => playTone(f, 0.28, 'triangle', 0.08, i * 0.09));
      break;
    case 'defeat':
      [392, 349.23, 311.13, 261.63].forEach((f, i) => playTone(f, 0.3, 'sine', 0.07, i * 0.12));
      break;
    case 'charm_drop':
      playTone(1046.5, 0.09, 'triangle', 0.06);
      playTone(1567.98, 0.22, 'sine', 0.06, 0.05);
      break;
    case 'charm_lucky':
      [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, i) => playTone(f, 0.2, 'sine', 0.06, i * 0.06));
      break;
    case 'comet_streak':
      playTone(1760, 1.1, 'sine', 0.035, 0, 440);
      playTone(880, 1.2, 'triangle', 0.03, 0.08, 220);
      break;
    case 'summon_burst':
      playTone(196, 0.5, 'sawtooth', 0.05, 0, 98);
      playTone(784, 0.4, 'sine', 0.07, 0.02, 1568);
      playTone(1174.66, 0.5, 'triangle', 0.05, 0.08);
      break;
    case 'card_reveal':
      playTone(659.25, 0.07, 'triangle', 0.05);
      playTone(987.77, 0.14, 'sine', 0.05, 0.04);
      break;
    case 'cmd_tick':
      playTone(740, 0.04, 'triangle', 0.045);
      break;
    case 'cmd_perfect':
      playTone(1046.5, 0.07, 'triangle', 0.06);
      playTone(1568, 0.16, 'sine', 0.06, 0.04);
      break;
    case 'cmd_good':
      playTone(659.25, 0.07, 'triangle', 0.05);
      break;
    case 'cmd_miss':
      playTone(233, 0.09, 'triangle', 0.045, 0, 175);
      break;
    case 'rt_warn': // nhắc rất nhỏ, không lấn tiếng đòn
      playTone(620, 0.05, 'square', 0.018, 0, 780);
      break;
    case 'rt_warn_special':
      playTone(220, 0.22, 'sawtooth', 0.05, 0, 440);
      playTone(880, 0.16, 'square', 0.03, 0.12);
      break;
    case 'rt_jump':
      playTone(300, 0.12, 'sine', 0.05, 0, 620);
      break;
    case 'rt_close': // gió rít sát tai rồi một nốt trong
      playNoise(0.2, 0.07, 5200, 900);
      playTone(1318, 0.26, 'triangle', 0.05, 0.03);
      break;
    case 'rt_hit':
      playNoise(0.16, 0.12, 900, 160, 0, 0.8, 'lowpass');
      playTone(120, 0.16, 'sawtooth', 0.08, 0, 56);
      break;
    case 'assault_start':
      playTone(196, 0.5, 'sawtooth', 0.06, 0, 392);
      playTone(587, 0.2, 'square', 0.04, 0.28);
      playTone(784, 0.34, 'square', 0.05, 0.42);
      break;
    case 'assault_weak':
      playNoise(0.09, 0.08, 2600, 700);
      playTone(988, 0.1, 'square', 0.04, 0, 1480);
      break;
    case 'guard_block':
      playTone(196, 0.12, 'triangle', 0.08, 0, 130);
      playNoise(0.07, 0.07, 1800, 600);
      playTone(830.6, 0.16, 'square', 0.025, 0.01, 740);
      break;
    default:
      playStrike(kind);
  }
}

const BGM_PATTERNS: Record<Exclude<ExpeditionBgmMood, 'none'>, readonly number[]> = {
  overworld: [293.66, 349.23, 440, 523.25, 440, 349.23, 329.63, 392],
  battle: [220, 261.63, 329.63, 440, 392, 329.63, 293.66, 246.94],
  boss: [196, 233.08, 293.66, 392, 370, 293.66, 261.63, 220],
  aurora_final: [261.63, 311.13, 392, 523.25, 622.25, 523.25, 466.16, 392],
};

export function setExpeditionBgm(mood: ExpeditionBgmMood): void {
  muted = readGlobalMuted();
  if (currentMood === mood && bgmTimer !== null) return;
  stopExpeditionBgm();
  currentMood = mood;
  if (mood === 'none' || muted || typeof window === 'undefined') return;

  bgmStep = 0;
  const intervalMs = mood === 'overworld' ? 420 : mood === 'battle' ? 280 : 230;
  bgmTimer = window.setInterval(() => {
    if (muted || currentMood === 'none') return;
    const notes = BGM_PATTERNS[currentMood];
    const note = notes[bgmStep % notes.length];
    bgmStep += 1;
    playTone(note, intervalMs / 1000 * 0.85, currentMood === 'overworld' ? 'sine' : 'triangle', 0.026);
  }, intervalMs);
}

export function stopExpeditionBgm(): void {
  if (bgmTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  }
  currentMood = 'none';
}

export function syncExpeditionMute(): void {
  const nextMuted = readGlobalMuted();
  const wasMuted = muted;
  muted = nextMuted;
  if (muted && bgmTimer !== null) {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  } else if (!muted && wasMuted && currentMood !== 'none') {
    const resumeMood = currentMood;
    currentMood = 'none';
    setExpeditionBgm(resumeMood);
  }
}
