/**
 * Luật bẫy trên bản đồ, dùng chung cho client và máy chủ: các loại bẫy, nhịp đá rơi và mạch phun, cái giá nhỏ khi dính bẫy.
 * Bẫy không bao giờ giết, không bao giờ làm kẹt. Phạt chỉ là chút Sức, chút thời gian, bị đẩy lùi một đoạn.
 * Client tính va chạm và gom số lần dính bẫy; máy chủ chỉ nhận số lần, tự tính và tự chặn mức trừ.
 */

/** Các loại bẫy đọc từ lớp `hazards` của bản đồ. Loại khác thì bỏ qua. */
export const HAZARD_KINDS = ['slow', 'push', 'ice', 'thorns', 'rockfall', 'geyser', 'dark', 'heat'] as const;
export type HazardKind = (typeof HAZARD_KINDS)[number];
export const isHazardKind = (v: unknown): v is HazardKind => typeof v === 'string' && (HAZARD_KINDS as readonly string[]).includes(v);

/** Bẫy có tính phí Sức. */
export const HAZARD_TOLL_KINDS = ['thorns', 'rockfall', 'geyser', 'heat'] as const;
export type HazardTollKind = (typeof HAZARD_TOLL_KINDS)[number];
export type HazardHits = Partial<Record<HazardTollKind, number>>;

export const HAZARD_RULES = {
  /** hệ số tốc độ */
  slowSpeed: 0.55,
  thornSpeed: 0.7,
  /** vừa trúng đá hay bị hất: chậm lại chút xíu */
  staggerSpeed: 0.6,
  staggerMs: 450,
  /** băng: tăng tốc và phanh (ô/giây²), đi thường là 40 và 52 */
  iceAccel: 9,
  iceBrake: 2.6,
  /** gió, dòng chảy: luôn yếu hơn bước đi (5,2 ô/giây) */
  pushSpeed: 2.4,
  /** bước trong bụi gai bao lâu thì mất 1 Sức (chỉ tính lúc đang đi) */
  thornTickMs: 1100,
  /** đứng trong hơi nóng bao lâu thì mất 1 Sức và ấm thêm */
  heatTickMs: 3000,
  heatWarmth: 2,
  rockfallPeriodMs: 2400,
  geyserPeriodMs: 3400,
  /** ít nhất bấy nhiêu ms báo trước (bóng đá to dần, nước sủi) */
  minWarnMs: 900,
  /** đá chạm đất, cột nước phun: còn trúng trong chừng này ms */
  rockStrikeMs: 220,
  geyserStrikeMs: 650,
  /** đứng gần tâm đá rơi hơn chừng này (ô) thì trúng */
  rockRadius: 0.72,
  /** bị đẩy lùi bao xa (ô) */
  rockKnock: 1.5,
  geyserKnock: 0.9,
  /** quãng đẩy lùi kéo dài bao lâu */
  knockMs: 260,
  /** vừa trúng thì miễn trúng tiếp trong chừng này */
  graceMs: 1500,
  /** Sức mất mỗi lần */
  cost: { thorns: 1, rockfall: 3, geyser: 2, heat: 1 } as Readonly<Record<HazardTollKind, number>>,
  /** bẫy không bao giờ kéo Sức xuống dưới mức này (còn thấp hơn thì không trừ nữa) */
  staminaFloor: 10,
  /** một lần gửi lên chỉ trừ tối đa chừng này */
  maxPerToll: 24,
  /** số lần tối đa mỗi loại trong một lần gửi */
  maxHits: 40,
} as const;

/** Chữ báo ngắn khi dính loại bẫy này lần đầu. */
export const HAZARD_NOTE_VI: Readonly<Record<HazardKind, string>> = {
  slow: 'Bùn lầy: đi chậm lại.',
  push: 'Gió mạnh: bị đẩy nhẹ theo chiều gió.',
  ice: 'Mặt băng trơn: trượt theo đà, khó rẽ.',
  thorns: 'Bụi gai: đi chậm, mất chút Sức. Đi vòng thì không sao.',
  rockfall: 'Đá rơi! Thấy bóng đen to dần thì bước ra chỗ khác.',
  geyser: 'Mạch phun! Nước sủi là sắp phun, đứng xa ra.',
  dark: 'Vùng tối: nhìn không xa. Có Đèn thì sáng hơn.',
  heat: 'Hơi nóng: mất Sức chậm, nhưng người ấm lên.',
};

/** Tên ngắn cho chú thích bản đồ. */
export const HAZARD_NAME_VI: Readonly<Record<HazardKind, string>> = {
  slow: 'Bùn', push: 'Gió', ice: 'Băng trơn', thorns: 'Bụi gai', rockfall: 'Đá rơi', geyser: 'Mạch phun', dark: 'Vùng tối', heat: 'Hơi nóng',
};

// ------------------------------------------------------------------ nhịp đá rơi và mạch phun

export type HazardPhase = 'warn' | 'strike' | 'rest';
export interface HazardBeat {
  /** số thứ tự của nhịp (tăng dần theo thời gian) */
  cycle: number;
  phase: HazardPhase;
  /** 0..1 trong pha hiện tại */
  k: number;
  /** ms còn lại tới lúc đá chạm đất / nước phun (âm = đã qua trong nhịp này) */
  untilStrikeMs: number;
  periodMs: number;
  warnMs: number;
  strikeMs: number;
}

/** Chu kỳ hợp lệ: đủ chỗ cho báo trước, lúc trúng và một quãng nghỉ. */
export function hazardPeriod(kind: 'rockfall' | 'geyser', periodMs?: unknown): number {
  const base = kind === 'rockfall' ? HAZARD_RULES.rockfallPeriodMs : HAZARD_RULES.geyserPeriodMs;
  const strike = kind === 'rockfall' ? HAZARD_RULES.rockStrikeMs : HAZARD_RULES.geyserStrikeMs;
  const n = Number(periodMs);
  const min = HAZARD_RULES.minWarnMs + strike + 300;
  return Number.isFinite(n) && n > 0 ? Math.max(min, Math.min(20_000, Math.round(n))) : base;
}

/**
 * Pha của bẫy theo nhịp tại `nowMs`. Mỗi nhịp: báo trước → trúng → nghỉ.
 * Báo trước luôn dài ít nhất `minWarnMs`, nên người chơi luôn kịp tránh.
 */
export function hazardBeat(kind: 'rockfall' | 'geyser', periodMs: unknown, offsetMs: unknown, nowMs: number): HazardBeat {
  const period = hazardPeriod(kind, periodMs);
  const strikeMs = kind === 'rockfall' ? HAZARD_RULES.rockStrikeMs : HAZARD_RULES.geyserStrikeMs;
  // đá rơi: báo trước nửa nhịp; mạch phun: sủi lâu hơn một chút
  const warnMs = Math.max(HAZARD_RULES.minWarnMs, Math.min(period - strikeMs - 300, Math.round(period * (kind === 'rockfall' ? 0.5 : 0.42))));
  const off = Number.isFinite(Number(offsetMs)) ? Number(offsetMs) : 0;
  const t = (nowMs ?? 0) + off;
  const cycle = Math.floor(t / period);
  const at = t - cycle * period;
  if (at < warnMs) return { cycle, phase: 'warn', k: at / warnMs, untilStrikeMs: warnMs - at, periodMs: period, warnMs, strikeMs };
  if (at < warnMs + strikeMs) return { cycle, phase: 'strike', k: (at - warnMs) / strikeMs, untilStrikeMs: warnMs - at, periodMs: period, warnMs, strikeMs };
  return { cycle, phase: 'rest', k: (at - warnMs - strikeMs) / Math.max(1, period - warnMs - strikeMs), untilStrikeMs: warnMs - at, periodMs: period, warnMs, strikeMs };
}

/** Số nguyên giả ngẫu nhiên tất định từ vài số. */
function mix(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) {
    h ^= Math.floor(v) | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface HazardRect { x: number; y: number; w: number; h: number }
/**
 * Ô đá rơi của một vùng trong một nhịp (toạ độ ô, tâm ô là số nguyên). Tất định theo vùng và số nhịp.
 * Mỗi nhịp rơi vài hòn rải trong vùng; client thêm một hòn nhắm vào chỗ người chơi đứng lúc bắt đầu báo trước.
 */
export function rockSpots(zone: HazardRect, cycle: number): { x: number; y: number }[] {
  const w = Math.max(1, Math.round(zone.w)), h = Math.max(1, Math.round(zone.h));
  const n = Math.max(1, Math.min(6, Math.round((w * h) / 6)));
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n * 3 && out.length < n; i++) {
    const r = mix(zone.x * 31 + zone.y, cycle, i);
    const x = Math.round(zone.x) + (r % w), y = Math.round(zone.y) + (Math.floor(r / w) % h);
    if (!out.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 2)) out.push({ x, y });
  }
  return out;
}

// ------------------------------------------------------------------ cái giá

/** Làm sạch số lần dính bẫy gửi lên: chỉ các loại tính phí, số nguyên 0..maxHits. */
export function cleanHazardHits(raw: unknown): Record<HazardTollKind, number> {
  const out = { thorns: 0, rockfall: 0, geyser: 0, heat: 0 };
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const kind of HAZARD_TOLL_KINDS) {
      const n = Math.floor(Number((raw as Record<string, unknown>)[kind]));
      out[kind] = Number.isFinite(n) ? Math.max(0, Math.min(HAZARD_RULES.maxHits, n)) : 0;
    }
  }
  return out;
}

/**
 * Trừ Sức và cộng Ấm cho một loạt lần dính bẫy. Sửa thẳng `gauges` và trả về số đã đổi.
 * Không bao giờ làm Sức âm, không kéo Sức xuống dưới `staminaFloor`, không trừ quá `maxPerToll` một lần.
 */
export function applyHazardHits(gauges: { stamina: number; warmth: number }, raw: unknown): { staminaLost: number; warmthGained: number } {
  const hits = cleanHazardHits(raw);
  let cost = 0;
  for (const kind of HAZARD_TOLL_KINDS) cost += hits[kind] * HAZARD_RULES.cost[kind];
  cost = Math.min(HAZARD_RULES.maxPerToll, cost);
  const before = Number.isFinite(gauges.stamina) ? Math.max(0, Math.min(100, gauges.stamina)) : 100;
  const after = before <= HAZARD_RULES.staminaFloor ? before : Math.max(HAZARD_RULES.staminaFloor, before - cost);
  const warm0 = Number.isFinite(gauges.warmth) ? Math.max(0, Math.min(100, gauges.warmth)) : 100;
  const warm1 = Math.min(100, warm0 + hits.heat * HAZARD_RULES.heatWarmth);
  gauges.stamina = after;
  gauges.warmth = warm1;
  return { staminaLost: before - after, warmthGained: warm1 - warm0 };
}
