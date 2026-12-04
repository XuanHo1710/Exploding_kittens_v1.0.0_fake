/**
 * Tư thế (sheet battle2) cho từng chiêu của 13 Anh Hùng: lấy đà → lao tới → mỗi nhịp một dáng → thu thế.
 *
 * Cách ghi một nhịp: "hàng" = lấy đà, chạm, thu đều ở hàng đó; "a>b" = lấy đà bằng hàng a, chạm bằng hàng b; "a>b>c" = thu bằng hàng c.
 * `open` và `end` là dãy "hàng:từ-tới" chia đều thời gian; `go` là dáng lúc lao tới ("run*" = chạy lặp).
 * Mốc thời gian tính từ nhịp thật nên đổi số nhịp hay tốc độ vẫn khớp. Sheet chưa có thì sân khấu tự dùng khung cũ.
 */

import { POSE_ROWS_HERO, type HeroPose, type PoseCell } from './battle-contracts';

export interface PoseTrack {
  open?: string;
  go?: string;
  /** mỗi phần tử một nhịp; nhiều nhịp hơn thì lặp lại, nhịp cuối luôn dùng phần tử cuối */
  beats: string;
  end?: string;
  /** lấy đà sớm hơn mức thường (ms trước nhịp đầu) */
  lead?: number;
}

export const ROW: Readonly<Record<HeroPose, number>> = Object.fromEntries(POSE_ROWS_HERO.map((n, i) => [n, i])) as Record<HeroPose, number>;
export const cell2 = (pose: HeroPose, frame: number): PoseCell => ({ sheet: 'battle2', row: ROW[pose], frame: Math.max(0, Math.min(5, Math.floor(frame))) });

/** Khung va chạm của mỗi hàng (trước đó là lấy đà, sau đó là thu). */
const HIT: Partial<Record<HeroPose, readonly [number, number]>> = {
  attack_b: [2, 3], attack_c: [2, 3], heavy: [3, 4], air_attack: [2, 3], cast_b: [2, 3], parry: [2, 3], dash: [2, 3], roll: [2, 3], jump: [2, 3], dodge_side: [2, 3], guard: [3, 4], victory: [2, 3], run: [2, 3],
};
export const hitFrames = (p: HeroPose): readonly [number, number] => HIT[p] ?? [2, 3];

interface Seg { pose: HeroPose; from: number; to: number; loop: boolean }
interface Beat { wind: HeroPose; hit: HeroPose; out: HeroPose }
interface Parsed { open: Seg[]; go: Seg[]; beats: Beat[]; end: Seg[]; lead: number }

const isPose = (s: string): s is HeroPose => s in ROW;
function pose(s: string): HeroPose {
  if (!isPose(s)) throw new Error(`tư thế lạ: ${s}`);
  return s;
}
function segs(text: string | undefined): Seg[] {
  if (!text) return [];
  return text.split(' ').map((tok) => {
    const loop = tok.includes('*');
    const [name, range = '0-5'] = tok.replace('*', '').split(':');
    const [a, b = a] = range.split('-');
    return { pose: pose(name), from: Number(a), to: Number(b), loop };
  });
}
function parse(t: PoseTrack): Parsed {
  return {
    open: segs(t.open), go: segs(t.go), end: segs(t.end), lead: t.lead ?? 900,
    beats: t.beats.split(' ').map((tok) => {
      const p = tok.split('>').map(pose);
      return p.length === 1 ? { wind: p[0], hit: p[0], out: p[0] } : { wind: p[0], hit: p[1], out: p[2] ?? p[1] };
    }),
  };
}

const play = (list: readonly Seg[], k: number, ms: number): PoseCell => {
  const i = Math.min(list.length - 1, Math.floor(Math.max(0, k) * list.length));
  const s = list[i];
  const u = Math.max(0, Math.min(0.999, k * list.length - i));
  const n = s.to - s.from + 1;
  return cell2(s.pose, s.loop ? s.from + (Math.floor(ms / 68) % n) : s.from + Math.floor(u * n));
};

/** Dáng thay khi hai nhịp liền nhau trùng dáng (chiêu được thêm nhịp). */
const SPARE: readonly HeroPose[] = ['attack_c', 'attack_b', 'air_attack', 'cast_b'];
const laid = new WeakMap<Parsed, Map<number, Beat[]>>();
/** Xếp dáng cho `n` nhịp: nhịp cuối luôn là dáng kết, không hai nhịp liền nhau nào trùng dáng. */
function beatsFor(t: Parsed, n: number): Beat[] {
  let byN = laid.get(t);
  if (!byN) laid.set(t, (byN = new Map()));
  let list = byN.get(n);
  if (list) return list;
  const m = t.beats.length;
  const end = t.beats[m - 1];
  list = Array.from({ length: n }, (_, i) => (i === n - 1 ? end : t.beats[i % Math.max(1, m - 1)]));
  for (let i = 0; i < n - 1; i++) {
    const before = i ? list[i - 1].hit : undefined;
    const after = i === n - 2 ? end.hit : undefined;
    if (list[i].hit !== before && list[i].hit !== after) continue;
    const pick = SPARE.find((p) => p !== before && p !== after) ?? 'attack_b';
    list[i] = { wind: pick, hit: pick, out: pick };
  }
  byN.set(n, list);
  return list;
}

/** Khung của nhịp `i` theo thời gian; `null` = ngoài khoảng của chiêu. */
export function trackCell(t: Parsed, now: number, b: readonly number[]): PoseCell | undefined {
  const n = b.length;
  const first = b[0];
  const last = b[n - 1];
  if (now < first - t.lead || now > last + 460) return undefined;
  const pre = (i: number) => b[i] - Math.min(190, i ? (b[i] - b[i - 1]) * 0.46 : 190);
  const goAt = first - 510;
  const windAt = pre(0);
  if (now < goAt && t.open.length) return play(t.open, (now - (first - t.lead)) / Math.max(1, t.lead - 510), now);
  if (now < windAt && t.go.length) return play(t.go, (now - goAt) / Math.max(1, windAt - goAt), now);
  if (now < windAt && t.open.length) { const s = t.open[t.open.length - 1]; return cell2(s.pose, s.to); }
  let i = 0;
  while (i < n - 1 && now >= pre(i + 1)) i++;
  const B = beatsFor(t, n)[i];
  const at = b[i];
  const [h0, h1] = hitFrames(B.hit);
  const next = i < n - 1 ? pre(i + 1) : last + 460;
  const swing = Math.min(60, (at - pre(i)) * 0.4);
  if (now < at - swing) {
    const w1 = hitFrames(B.wind)[0];
    return cell2(B.wind, ((now - pre(i)) / Math.max(1, at - swing - pre(i))) * w1);
  }
  const hold = Math.min(130, (next - at) * 0.5);
  if (now < at + 20) return cell2(B.hit, h0);
  if (now < at + hold) return cell2(B.hit, h1);
  if (i === n - 1) {
    if (t.end.length && now > last + 250) return play(t.end, (now - last - 250) / 210, now);
    return cell2(B.out, h1 + 1 + Math.floor(((now - at - hold) / Math.max(1, 250 - hold)) * (5 - h1)));
  }
  return cell2(B.out, h1 + 1 + Math.floor(((now - at - hold) / Math.max(1, next - at - hold)) * (5 - h1)));
}

// Mỗi chiêu một dáng riêng. Miran lướt thấp; Karen múa cọ; Park nặng; Se Ok quỳ bắn; Kai xoay; Nerio vẫy nước; Corvin lộn bóng;
// Rhea nhảy cao; Mara quất roi; Aurelia treo người; Soren đứng tượng rồi đâm; Luma ngắt nhịp; Jung chớp và đá.
const TRACKS: Record<string, PoseTrack> = {
  // Miran
  gus_basic: { open: 'guard:0-1', go: 'dash:0-3', beats: 'attack_b attack_c', end: 'parry:4-5' },
  gus_gale_lunge: { open: 'roll:0-1 dash:0-1', go: 'roll:1-5', beats: 'dash>heavy attack_c>dash>attack_c', end: 'victory:4-5', lead: 1100 },
  gus_overcharge: { open: 'dodge_side:0-3 cast_b:0', go: 'cast_b:0-1', beats: 'cast_b>cast_b>guard jump>attack_b>dodge_side', end: 'cast_b:4-5' },
  gustave_blade_focus: { open: 'attack_b:0-1', go: 'dodge_side:0-4', beats: 'dash>attack_b', end: 'guard:4-5' },
  gustave_blade_surge: { open: 'cast_b:0-2', go: 'dash:0-3', beats: 'attack_b attack_c dash>attack_b roll>attack_c jump>heavy', end: 'dash:4-5' },
  gus_ult_tempest: { open: 'cast_b:0-3 roll:0-2', go: 'jump:0-3', beats: 'attack_b air_attack dash>attack_c jump>heavy', end: 'victory:3-5', lead: 1500 },
  // Karen
  cel_basic: { open: 'guard:0-1', go: 'cast_b:0-1', beats: 'dodge_side>attack_b', end: 'attack_b:4-5' },
  cel_sun_brand: { open: 'jump:0-2 cast_b:0', go: 'roll:0-5', beats: 'attack_c cast_b', end: 'victory:4-5' },
  celine_prism_focus: { open: 'dodge_side:0-3', go: 'attack_b:0-1', beats: 'attack_c>attack_b', end: 'guard:4-5' },
  celine_prism_surge: { open: 'cast_b:0-2', go: 'dodge_side:0-5', beats: 'attack_b attack_c jump>air_attack', end: 'cast_b:4-5' },
  // Park
  bas_basic: { open: 'guard:0-3', go: 'run*:0-5', beats: 'guard>heavy', end: 'guard:4-5' },
  bas_anvil_crush: { open: 'heavy:0-1', go: 'run*:0-5', beats: 'guard>attack_b jump>heavy', end: 'heavy:4-5' },
  bastian_aegis_surge: { open: 'guard:0-2 jump:0', go: 'jump:0-2', beats: 'jump>attack_c jump>heavy', end: 'guard:3-5' },
  bas_ult_bastion: { open: 'guard:0-4 cast_b:0-1', go: 'cast_b:0-2', beats: 'attack_b>guard guard>attack_c jump>heavy>guard', end: 'victory:3-5', lead: 1500 },
  // Se Ok
  lyr_basic: { open: 'guard:0-1', go: 'attack_b:0-1', beats: 'attack_b', end: 'attack_b:4-5' },
  lyr_triple_icicle: { open: 'dodge_side:0-4', go: 'roll:0-4', beats: 'attack_b attack_c heavy', end: 'dodge_side:4-5' },
  lyr_hail_volley: { open: 'guard:0-1 cast_b:0', go: 'cast_b:0-1', beats: 'cast_b jump>air_attack', end: 'jump:4-5' },
  lyra_frostbow_surge: { open: 'attack_c:0-1', go: 'dodge_side:0-5', beats: 'attack_b attack_c roll>attack_b jump>air_attack', end: 'roll:4-5' },
  lyr_ult_zero_arrow: { open: 'guard:0-4 heavy:0-1', go: 'heavy:0-2', beats: 'heavy', end: 'cast_b:4-5', lead: 1600 },
  // Kai
  kes_basic: { open: 'dodge_side:0-2', go: 'dash:0-3', beats: 'attack_b attack_c', end: 'roll:4-5' },
  kes_sand_flurry: { open: 'guard:0-1 dash:0-1', go: 'dash:0-3', beats: 'attack_b roll>attack_c dash>attack_b dodge_side>attack_c jump>air_attack', end: 'dodge_side:4-5' },
  kestrel_dune_focus: { open: 'roll:0-2', go: 'dodge_side:0-4', beats: 'roll>attack_c', end: 'dash:4-5' },
  kestrel_dune_surge: { open: 'dodge_side:0-4', go: 'roll:0-5', beats: 'roll>attack_b dodge_side>attack_c roll>heavy', end: 'victory:4-5' },
  kes_ult_golden_fang: { open: 'cast_b:0-3 roll:0-3', go: 'dash:0-3', beats: 'attack_b dash>attack_c roll>attack_b dodge_side>attack_c air_attack jump>heavy', end: 'victory:3-5', lead: 1500 },
  // Nerio
  ner_basic: { open: 'guard:0-1', go: 'cast_b:0-1', beats: 'cast_b', end: 'cast_b:4-5' },
  ner_riptide_chord: { open: 'dodge_side:0-4', go: 'cast_b:0-1', beats: 'attack_b attack_c cast_b', end: 'dodge_side:4-5' },
  ner_coral_grace: { open: 'cast_b:0-2', go: 'attack_c:0-1', beats: 'attack_c heavy', end: 'cast_b:4-5' },
  ner_ult_leviathan_hymn: { open: 'cast_b:0-3 jump:0-1', go: 'jump:0-3', beats: 'attack_b attack_c cast_b jump>air_attack', end: 'victory:3-5', lead: 1500 },
  nereus_tide_surge: { open: 'attack_b:0-1', go: 'dodge_side:0-4', beats: 'attack_b dodge_side>attack_c cast_b>heavy', end: 'attack_c:4-5' },
  // Corvin
  cor_basic: { open: 'guard:0-1', go: 'roll:0-4', beats: 'attack_b attack_c', end: 'dodge_side:4-5' },
  cor_umbra_mark: { open: 'cast_b:0-2', go: 'dash:0-3', beats: 'roll>attack_c cast_b>heavy', end: 'cast_b:4-5' },
  corvus_night_focus: { open: 'dodge_side:0-3', go: 'dash:0-2', beats: 'attack_b>heavy', end: 'roll:4-5' },
  cor_reaper_arc: { open: 'guard:0-2', go: 'dodge_side:0-4', beats: 'roll>attack_b roll>attack_c jump>heavy', end: 'attack_c:4-5' },
  corvus_night_surge: { open: 'cast_b:0-3', go: 'cast_b:0-1', beats: 'cast_b attack_b>cast_b jump>air_attack', end: 'victory:4-5' },
  cor_ult_abyss_Bell: { open: 'cast_b:0-3 jump:0-1', go: 'jump:1-3', beats: 'cast_b attack_b air_attack jump>heavy', end: 'guard:4-5', lead: 1600 },
  // Rhea
  ign_basic: { open: 'guard:0-1', go: 'run*:0-5', beats: 'attack_b dash>attack_c', end: 'attack_c:4-5' },
  ign_magma_dive: { open: 'heavy:0-1', go: 'run*:0-5', beats: 'jump>attack_c jump>air_attack', end: 'heavy:4-5' },
  ign_cinder_sweep: { open: 'dodge_side:0-2', go: 'run*:0-5', beats: 'dash>attack_b roll>heavy', end: 'guard:4-5' },
  ignis_valkyrie_surge: { open: 'guard:0-2 cast_b:0', go: 'cast_b:0-1', beats: 'attack_b cast_b jump>heavy', end: 'cast_b:4-5' },
  ign_ult_valkyrie_star: { open: 'cast_b:0-3 jump:0', go: 'jump:0-3', beats: 'air_attack dash>attack_b jump>attack_c jump>heavy', end: 'victory:3-5', lead: 1500 },
  // Mara
  mar_basic: { open: 'guard:0-1', go: 'dodge_side:0-4', beats: 'attack_b attack_c', end: 'attack_c:4-5' },
  mar_vortex_bind: { open: 'cast_b:0-1', go: 'dash:0-3', beats: 'attack_b roll>attack_c cast_b>heavy', end: 'guard:4-5' },
  mar_abyss_geyser: { open: 'cast_b:0-2 guard:0', go: 'cast_b:0-1', beats: 'heavy>cast_b jump>heavy', end: 'cast_b:4-5' },
  marina_abyss_surge: { open: 'attack_c:0-1', go: 'dodge_side:0-5', beats: 'attack_b dodge_side>attack_c heavy>cast_b', end: 'attack_b:4-5' },
  mar_ult_maelstrom: { open: 'cast_b:0-4 roll:0-1', go: 'jump:0-3', beats: 'attack_b attack_c cast_b jump>heavy', end: 'victory:3-5', lead: 1600 },
  // Aurelia
  aur_basic: { open: 'guard:0-2', go: 'run*:0-5', beats: 'attack_b jump>heavy', end: 'heavy:4-5' },
  aur_solar_cleave: { open: 'heavy:0-1', go: 'dash:0-3', beats: 'attack_b attack_c jump>air_attack', end: 'guard:4-5' },
  aur_eclipse_nova: { open: 'cast_b:0-3', go: 'jump:0-2', beats: 'cast_b attack_b>attack_c jump>air_attack', end: 'cast_b:4-5' },
  aurelia_eclipse_surge: { open: 'guard:0-2 heavy:0', go: 'run*:0-5', beats: 'attack_c jump>heavy', end: 'attack_c:4-5' },
  aur_ult_judgement: { open: 'cast_b:0-4 jump:0-1', go: 'jump:1-3', beats: 'cast_b attack_b air_attack jump>heavy', end: 'victory:3-5', lead: 1600 },
  // Soren
  ser_basic: { open: 'guard:0-3', go: 'dash:0-3', beats: 'attack_b attack_c', end: 'guard:4-5' },
  ser_shatter_lance: { open: 'guard:0-4', go: 'heavy:0-1', beats: 'attack_c dash>attack_b dash>heavy', end: 'parry:4-5' },
  seraph_glacier_surge: { open: 'cast_b:0-1', go: 'heavy:0-1', beats: 'cast_b>attack_b attack_c jump>heavy', end: 'guard:4-5' },
  ser_ult_eternal_winter: { open: 'guard:0-4 cast_b:0-2', go: 'cast_b:0-3', beats: 'cast_b attack_b attack_c heavy>heavy>guard', end: 'victory:3-5', lead: 1600 },
  // Luma
  lum_basic: { open: 'guard:0-1', go: 'cast_b:0-1', beats: 'attack_b attack_c', end: 'cast_b:4-5' },
  lum_starfall_prism: { open: 'dodge_side:0-3', go: 'jump:0-2', beats: 'cast_b jump>air_attack', end: 'dodge_side:4-5' },
  lumina_chrono_surge: { open: 'cast_b:0-2', go: 'dodge_side:0-5', beats: 'attack_b dodge_side>attack_c cast_b jump>air_attack', end: 'roll:4-5' },
  // Jung
  jung_basic: { open: 'guard:0-2', go: 'dash:0-3', beats: 'attack_b attack_c jump>heavy', end: 'guard:4-5' },
  jung_afterimage: { open: 'guard:0-3', go: 'dash:0-3', beats: 'attack_b dash>attack_c roll>attack_b dash>heavy', end: 'victory:4-5' },
  jung_neon_cyclone: { open: 'dodge_side:0-2', go: 'roll:0-5', beats: 'roll>attack_c dodge_side>attack_b jump>air_attack', end: 'dash:4-5' },
  jung_afterglow_surge: { open: 'dash:0-1', go: 'dash:0-3', beats: 'dash>attack_b dash>attack_c roll>attack_b dash>heavy', end: 'guard:4-5' },
  jung_ult_daybreak: { open: 'guard:0-3 jump:0-1', go: 'jump:1-3', beats: 'air_attack dash>attack_b roll>attack_c air_attack dash>attack_b jump>heavy', end: 'victory:3-5', lead: 1500 },
};

/** Tư thế của kỹ năng hỗ trợ (không có nhịp): gọi cast_b, mỗi người kết một kiểu. */
export const POSE_TRACKS: Readonly<Record<string, PoseTrack>> = TRACKS;

const parsed = new Map<string, Parsed>();
export function skillCell(skillId: string, now: number, beatT: readonly number[]): PoseCell | undefined {
  let t = parsed.get(skillId);
  if (!t) {
    const raw = TRACKS[skillId];
    if (!raw) return undefined;
    parsed.set(skillId, (t = parse(raw)));
  }
  return beatT.length ? trackCell(t, now, beatT) : undefined;
}
