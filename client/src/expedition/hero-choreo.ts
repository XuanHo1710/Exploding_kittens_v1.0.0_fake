/**
 * Vũ đạo ra đòn của 13 Anh Hùng. Mỗi người một cách di chuyển, nhìn là nhận ra:
 *
 *   Miran   lướt thấp, đổi bên, đâm xuyên qua địch        Rhea    lao thẳng, nhảy thật cao rồi cắm xuống
 *   Karen   xoay mũi chân, vung cọ rộng                   Mara    đứng xa quất roi, vẫy tay như nhạc trưởng
 *   Park    bước nặng, húc khiên, dậm đất                 Aurelia chậm mà nặng, treo mình trên không
 *   Se Ok   đứng xa giương cung, nín rồi thả              Soren   dựng khiên, đứng im như tượng rồi đâm
 *   Kai     múa vòng quanh địch                           Luma    nhảy cóc từng giây, lùi lại như tua ngược
 *   Nerio   nhấp nhô trên sóng, kéo rồi đẩy               Jung    rút kiếm chớp, biến mất, hiện phía sau
 *   Corvin  tan vào bóng, hiện sau lưng
 *
 * Mỗi chiêu là một dãy khoá hình (`Key`). Mốc thời gian luôn tính từ các nhịp đánh thật, nên agent lối đánh đổi nhịp
 * hay đổi số nhịp thì vũ đạo tự co giãn theo. battle3d.ts chỉ gọi `pose`, `emit`, `impact`; khung sprite lấy qua `heroChoreoFrame`.
 */

import type { FxCue, PoseCell } from './battle-contracts';
import { skillCell } from './hero-choreo-cells';
import { CUE_SKILLS, FX_HIT, HERO_SIDE, heroShort, skillCues, skillHitStop, skillRecoil } from './hero-choreo-cues';
import { playHeroStrike, type StrikeSfxKind } from './sound';

export { HERO_ASSAULT } from './hero-choreo-assault';
export { heroSupportCues } from './hero-choreo-cues';

export interface ChoreoTime {
  now: number;
  /** ms so với nhịp đầu tiên (âm = trước nhịp) */
  rel: number;
  /** 0 → 1: quãng lao tới (bắt đầu 510 ms trước nhịp đầu) */
  approach: number;
  beatT: readonly number[];
  dir: number;
}

export interface ChoreoPose {
  sx: number; sy: number; lift: number; tilt: number; push: number; spin: number;
  /** dịch theo chiều sâu sân (Z), dương = về phía người xem */
  side?: number;
  /** độ hiện hình 0..1 (tan vào bóng, chớp mất) */
  alpha?: number;
}

/** Hiệu ứng mà vũ đạo yêu cầu sân khấu 3D vẽ. */
export type ChoreoFx =
  | { kind: 'slash'; at: 'target' | 'targets' | 'self'; rot: number; scale: number; color?: number; height?: number }
  | { kind: 'ring'; at: 'target' | 'targets' | 'self' | 'center'; size: number; life?: number; color?: number }
  | { kind: 'sparks'; at: 'target' | 'targets' | 'self'; count: number; color?: number }
  | { kind: 'burst'; at: 'target' | 'targets' | 'self'; color?: number; height?: number }
  | { kind: 'leaves'; at: 'target' | 'targets' | 'self' | 'center'; count: number; up?: number; spread?: number }
  | { kind: 'motes'; at: 'self'; count: number; color?: number; rise?: number }
  | { kind: 'pillar'; at: 'target' | 'center'; color?: number }
  | { kind: 'shake'; amp: number; ms: number }
  | { kind: 'bolt' }
  | { kind: 'debris'; at: 'target' | 'targets' | 'self' | 'center'; style: DebrisStyle; count: number; up?: number; spread?: number };

export type DebrisStyle = 'leaves' | 'shards' | 'glints' | 'droplets' | 'embers' | 'stars';

/** Đạn bay của kỹ năng: từ người tung → mục tiêu (hoặc rơi từ trời xuống), chạm đúng nhịp. */
export interface ChoreoProjectile { color: number; size: number; arc: number; flight?: number; sky?: boolean; all?: boolean }

export interface SkillChoreo {
  close: boolean;
  pose(t: ChoreoTime): ChoreoPose;
  /** gọi mỗi ~45 ms trong lúc ra chiêu */
  emit?(t: ChoreoTime): ChoreoFx[];
  /** gọi đúng lúc nhịp `i` chạm */
  impact?(i: number, count: number): ChoreoFx[];
  projectile?: ChoreoProjectile;
  /** khung sprite theo thời gian (hàng 0..5, cột 0..5) */
  frame?(now: number, beatT: readonly number[]): { row: number; frame: number };
  /** tiếng vũ khí riêng của chiêu (thiếu = tiếng mặc định của anh hùng) */
  sfx?: StrikeSfxKind;
  /** hiệu ứng pixelfx của cả chiêu, gọi một lần; `delayMs` tính từ lúc chiêu bắt đầu (có thể âm) */
  cues?(beats: readonly number[]): FxCue[];
  /** tư thế trên sheet battle2; `undefined` = về tư thế chờ hoặc dùng khung cũ */
  cell?(now: number, beatT: readonly number[]): PoseCell | undefined;
  /** địch giật lùi bao xa ở nhịp `beat` (đơn vị thế giới) */
  recoil?(beat: number, count: number): number;
  /** khựng hình ở nhịp `beat` (ms) */
  hitStopMs?(beat: number, count: number): number;
}

// ===================================================================== bộ dựng khoá hình

type Cell = readonly [row: number, frame: number];
/** i = tăng tốc, o = hãm lại, l = đều, s = nhảy bậc (giữ rồi đổi ngay), m = mượt hai đầu */
type Ease = 'i' | 'o' | 'l' | 's' | 'm';

interface Key {
  t: number;
  /** tiến (+) / lùi (−) */ x?: number;
  /** độ cao */ y?: number;
  /** chiều sâu */ z?: number;
  /** nghiêng: + chúi về phía địch, − ngả ra sau */ tilt?: number;
  sx?: number; sy?: number;
  /** số vòng xoay (cộng dồn) */ spin?: number;
  /** hiện hình */ a?: number;
  f?: Cell; e?: Ease;
  /** run người tới khoá kế */ shake?: number;
}

interface Cx { b: readonly number[]; first: number; last: number; n: number }
type Score = (c: Cx) => Key[];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const EASE: Record<Ease, (k: number) => number> = {
  i: (k) => k * k * k, o: (k) => 1 - (1 - k) ** 3, l: (k) => k, s: (k) => (k >= 1 ? 1 : 0), m: (k) => k * k * (3 - 2 * k),
};
const I: Cell = [0, 0];
const A = (n: number): Cell => [1, n];
const C = (n: number): Cell => [2, n];
const G = (n: number): Cell => [3, n];
const D = (n: number): Cell => [4, n];

/** Duyệt từng nhịp; `pre` / `post` tự co lại khi nhịp sát nhau để các khoá không giẫm lên nhau. */
function each(c: Cx, fn: (t: number, i: number, pre: (ms: number) => number, post: (ms: number) => number, isLast: boolean) => Key[]): Key[] {
  return c.b.flatMap((t, i) => {
    const before = i ? t - c.b[i - 1] : Infinity;
    const after = i < c.n - 1 ? c.b[i + 1] - t : Infinity;
    return fn(t, i, (ms) => t - Math.min(ms, before * 0.55), (ms) => t + Math.min(ms, after * 0.4), i === c.n - 1);
  });
}

/** bước tiến dần theo nhịp, không vượt quá 4 bước dù chiêu nhiều nhịp */
const stride = (i: number) => Math.min(4, i);
const alt = (i: number) => (i % 2 ? -1 : 1);

interface Built { sig: string; keys: Key[] }

function sampler(score: Score) {
  let built: Built = { sig: '', keys: [] };
  const keysFor = (beatT: readonly number[]): Key[] => {
    const sig = beatT.join();
    if (built.sig === sig) return built.keys;
    const first = beatT[0];
    const last = beatT[beatT.length - 1];
    const body = score({ b: beatT, first, last, n: beatT.length });
    // luôn mở đầu và khép lại ở tư thế đứng, dù vũ đạo quên
    const keys = [{ t: first - 1400, f: I } as Key, ...body, { t: last + 460, f: I, e: 'm' } as Key].sort((p, q) => p.t - q.t);
    let turns = 0;
    built = { sig, keys: keys.map((k) => { turns = k.spin ?? Math.round(turns); return { ...k, spin: turns }; }) };
    return built.keys;
  };
  const pose = ({ now, beatT, dir }: ChoreoTime): ChoreoPose => {
    const keys = keysFor(beatT);
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= now) i++;
    const p = keys[i];
    const q = keys[Math.min(keys.length - 1, i + 1)];
    const k = q.t > p.t ? EASE[q.e ?? 'm'](clamp01((now - p.t) / (q.t - p.t))) : 0;
    const mix = (a: number | undefined, b: number | undefined, d: number) => (a ?? d) + ((b ?? d) - (a ?? d)) * k;
    const tremble = p.shake ? Math.sin(now / 23) * p.shake : 0;
    return {
      sx: Math.max(0.04, mix(p.sx, q.sx, 1)), sy: Math.max(0.04, mix(p.sy, q.sy, 1)), lift: Math.max(0, mix(p.y, q.y, 0)),
      tilt: -dir * (mix(p.tilt, q.tilt, 0) + tremble), push: mix(p.x, q.x, 0), spin: mix(p.spin, q.spin, 0),
      side: mix(p.z, q.z, 0), alpha: clamp01(mix(p.a, q.a, 1)),
    };
  };
  const frame = (now: number, beatT: readonly number[]) => {
    const keys = keysFor(beatT);
    let cell: Cell = I;
    for (const k of keys) { if (k.t > now) break; if (k.f) cell = k.f; }
    return { row: cell[0], frame: cell[1] };
  };
  return { pose, frame };
}

// ===================================================================== bảng màu và hiệu ứng ngắn gọn

type At = 'target' | 'targets' | 'self' | 'center';
type Spot = 'target' | 'targets' | 'self';

const fx = {
  slash: (rot: number, scale: number, color: number, at: Spot = 'target', height?: number): ChoreoFx => ({ kind: 'slash', at, rot, scale, color, height }),
  ring: (size: number, color: number, at: At = 'target', life?: number): ChoreoFx => ({ kind: 'ring', at, size, color, life }),
  sparks: (count: number, color: number, at: Spot = 'target'): ChoreoFx => ({ kind: 'sparks', at, count, color }),
  burst: (color: number, at: Spot = 'target', height?: number): ChoreoFx => ({ kind: 'burst', at, color, height }),
  debris: (style: DebrisStyle, count: number, at: At = 'target', up?: number, spread?: number): ChoreoFx => ({ kind: 'debris', at, style, count, up, spread }),
  motes: (count: number, color: number, rise = 2.5): ChoreoFx => ({ kind: 'motes', at: 'self', count, color, rise }),
  pillar: (color: number, at: 'target' | 'center' = 'target'): ChoreoFx => ({ kind: 'pillar', at, color }),
  shake: (amp: number, ms: number): ChoreoFx => ({ kind: 'shake', amp, ms }),
};

const PAL = {
  gustave_blade: { c: 0x8dffb0, hi: 0xe8fff0, deb: 'leaves' },
  celine_prism: { c: 0xffc94a, hi: 0xfff3cf, deb: 'glints' },
  bastian_aegis: { c: 0xf0813a, hi: 0xffd9a0, deb: 'embers' },
  lyra_frostbow: { c: 0x9fe4ff, hi: 0xf2fdff, deb: 'shards' },
  kestrel_dune: { c: 0xe8bd62, hi: 0xfff0c0, deb: 'glints' },
  nereus_tide: { c: 0x46c2d8, hi: 0xd6f8ff, deb: 'droplets' },
  corvus_night: { c: 0x8a4fd0, hi: 0xd8b8ff, deb: 'stars' },
  ignis_valkyrie: { c: 0xff6a2a, hi: 0xffd98a, deb: 'embers' },
  marina_abyss: { c: 0x6c9cf0, hi: 0xffd0e6, deb: 'droplets' },
  aurelia_eclipse: { c: 0xffc24a, hi: 0xfff6d6, deb: 'glints' },
  seraph_glacier: { c: 0xa9d6f5, hi: 0xffffff, deb: 'shards' },
  lumina_chrono: { c: 0xb484e6, hi: 0xf3e6ff, deb: 'stars' },
  jung_afterglow: { c: 0xff9a2e, hi: 0xfff0c0, deb: 'embers' },
} as const;
type HeroId = keyof typeof PAL;

interface Move {
  close: boolean;
  keys: Score;
  emit?: SkillChoreo['emit'];
  hit: (i: number, n: number, last: boolean) => ChoreoFx[];
  shot?: ChoreoProjectile;
  sfx?: StrikeSfxKind;
}

/** Gói một chiêu: khoá hình → tư thế + khung sprite, thêm tiếng vũ khí ở mỗi nhịp. */
function act(heroId: HeroId, skillId: string, m: Move): SkillChoreo {
  const s = sampler(m.keys);
  const big = skillId.includes('_ult_');
  return {
    cues: (beats) => skillCues(skillId, beats),
    cell: (now, beatT) => skillCell(skillId, now, beatT),
    recoil: (beat, count) => skillRecoil(heroId, big, beat, count),
    hitStopMs: (beat, count) => skillHitStop(heroId, big, beat, count),
    close: m.close, pose: s.pose, frame: s.frame, emit: m.emit, projectile: m.shot, sfx: m.sfx,
    impact: (i, n) => { playHeroStrike(heroId, m.sfx); return m.hit(i, n, i === n - 1); },
  };
}

function kit(heroId: HeroId, moves: Record<string, Move>): Record<string, SkillChoreo> {
  return Object.fromEntries(Object.entries(moves).map(([id, m]) => [id, act(heroId, id, m)]));
}

// ===================================================================== 1. Miran — lướt thấp, đổi bên, đâm xuyên

const M = PAL.gustave_blade;
const MIRAN = kit('gustave_blade', {
  gus_basic: {
    close: true, // lướt sát đất, đâm một bên, đổi bên đâm tiếp, giơ kiếm chào
    keys: (c) => [
      { t: c.first - 620, sx: 1.14, sy: 0.84, tilt: 0.12, f: A(0) }, { t: c.first - 420, sx: 1.22, sy: 0.82, tilt: 0.34, f: D(1) },
      ...each(c, (t, i, pre, post) => [
        { t: pre(150), x: -0.4, z: 0.5 * alt(i), sy: 0.94, tilt: -0.1, f: A(1) },
        { t, x: 0.6, z: 0.15 * alt(i), sx: 1.24, sy: 0.9, tilt: 0.14, f: A(2), e: 'i' },
        { t: post(90), x: 0.5, z: -0.2 * alt(i), sx: 1.16, sy: 0.94, tilt: 0.1, f: A(3) },
      ]),
      { t: c.last + 210, x: -0.5, y: 0.2, tilt: -0.1, f: C(3) },
    ],
    emit: ({ approach }) => (approach > 0 && approach < 1 ? [fx.debris('leaves', 1, 'self', 0.4, 0.6)] : []),
    hit: (i, _n, last) => [fx.sparks(6, M.hi), fx.debris('leaves', last ? 8 : 4), fx.slash(i % 2 ? -0.9 : 0.25, 0.8, M.c)],
  },
  gus_gale_lunge: {
    close: true, // xoáy lao tới, đâm xuyên qua lưng địch, quay người đâm ngược lại
    keys: (c) => [
      { t: c.first - 760, sx: 1.2, sy: 0.78, tilt: -0.1, f: A(1) }, { t: c.first - 520, sx: 1.2, sy: 0.78, tilt: -0.16, f: D(1), shake: 0.03 },
      { t: c.first - 120, spin: 3, y: 0.5, tilt: 0.4, f: D(2), e: 'l' },
      ...each(c, (t, i, pre, post, last) => i % 2 === 0
        ? [{ t: pre(90), x: -0.2, y: 0.1, tilt: 0.3, f: A(1) }, { t, x: 1.4, sx: 1.35, sy: 0.82, tilt: 0.3, f: A(2), e: 'i' as Ease },
          { t: post(160), x: 3.4, z: 0.3, sx: 1.1, tilt: 0.1, f: A(3), e: 'o' as Ease }]
        : [{ t: pre(150), x: 3.5, y: 0.2, z: -0.4, sx: 1.12, sy: 0.84, f: D(1) }, { t, x: 0.4, sx: 1.4, sy: 0.82, tilt: -0.22, f: A(2), e: 'i' as Ease },
          { t: post(150), x: last ? -0.9 : 0, y: 0.12, tilt: -0.1, f: C(3), e: 'o' as Ease }]),
    ],
    emit: ({ rel, approach }) => (rel < -510 ? [fx.ring(1.5, M.c, 'self', 260)] : approach < 1 ? [fx.debris('leaves', 3, 'self', 1.2, 1.2)] : []),
    hit: (i, _n, last) => [fx.slash(i % 2 ? Math.PI : 0, 1.3, last ? M.hi : M.c), fx.debris('leaves', 9, 'target', 2.4), fx.sparks(8, M.hi), ...(last ? [fx.ring(3.2, M.c), fx.shake(0.18, 160)] : [])],
  },
  gus_overcharge: {
    close: false, sfx: 'strike_pistol', // bật lùi, quỳ một gối, hai phát súng giật người
    shot: { color: 0x6fe7d8, size: 0.5, arc: 0.5, flight: 320 },
    keys: (c) => [
      { t: c.first - 800, sy: 0.86, sx: 1.1, f: A(0) }, { t: c.first - 600, x: -0.8, y: 0.7, tilt: -0.2, f: D(2), e: 'o' },
      { t: c.first - 470, x: -1.2, sy: 0.88, sx: 1.08, f: C(2) },
      ...each(c, (t, i, pre) => [
        { t: pre(400), x: -1.2, sy: 0.88, tilt: 0.06, f: C(2), shake: i ? 0.02 : 0 },
        { t: pre(322), x: -1.2, sy: 0.9, tilt: 0.08, f: C(1) },
        { t: pre(270), x: -1.75 - i * 0.2, y: 0.05, sy: 0.9, tilt: -0.3 - i * 0.1, f: A(3), e: 'o' },
        { t, x: -1.4, sy: 0.92, tilt: -0.05, f: C(2) },
      ]),
      { t: c.last + 160, x: -1.1, f: C(3) },
    ],
    emit: ({ rel, beatT, now }) => (rel > -620 && now < beatT[beatT.length - 1] ? [fx.motes(2, 0x6fe7d8, 2)] : []),
    hit: (_i, _n, last) => [fx.burst(0x6fe7d8), fx.sparks(12, 0xbffff3), fx.ring(last ? 2.8 : 1.6, 0x6fe7d8), ...(last ? [fx.shake(0.18, 150)] : [])],
  },
  gustave_blade_focus: {
    close: true, // Bước Nhử: giả lùi, vòng sang bên rồi đâm
    keys: (c) => [
      { t: c.first - 560, x: 0, tilt: 0.2, f: A(1) }, { t: c.first - 330, x: -1.3, y: 0.3, tilt: -0.25, f: D(3), e: 'o' },
      { t: c.first - 170, x: -0.4, z: 1.2, sx: 1.2, sy: 0.84, tilt: 0.2, f: D(1) },
      ...each(c, (t, _i, pre, post) => [{ t: pre(60), x: 0, z: 0.8, f: A(1) }, { t, x: 0.7, z: 0.1, sx: 1.34, sy: 0.88, tilt: 0.18, f: A(2), e: 'i' }, { t: post(150), x: 0.8, z: -0.4, f: A(3) }]),
      { t: c.last + 260, x: -1.1, y: 0.35, f: D(2) },
    ],
    hit: () => [fx.slash(0.1, 1.4, M.hi), fx.sparks(12, M.hi), fx.debris('leaves', 10, 'target', 2.6), fx.ring(2.2, M.c), fx.shake(0.14, 130)],
  },
  gustave_blade_surge: {
    close: false, // Gió Lùa Năm Cửa: năm bước lướt ngang, mỗi bước một nhát gió
    keys: (c) => [
      { t: c.first - 420, sx: 1.12, sy: 0.86, f: A(0) },
      ...each(c, (t, i, pre, post) => [
        { t: pre(120), x: 0.3 + stride(i) * 0.3, z: 0.9 * alt(i + 1), sy: 0.88, tilt: 0.2, f: D(1) },
        { t, x: 0.9 + stride(i) * 0.35, z: 0.9 * alt(i), sx: 1.26, sy: 0.9, tilt: 0.16, f: A(2), e: 'i' },
        { t: post(100), x: 0.9 + stride(i) * 0.35, z: 0.9 * alt(i), f: A(3) },
      ]),
      { t: c.last + 220, x: 0.6, spin: 1, y: 0.3, f: C(3) },
    ],
    emit: ({ rel }) => (rel > -400 ? [fx.debris('leaves', 1, 'self', 1.4, 1.4)] : []),
    hit: (i, _n, last) => [fx.slash(alt(i) * 0.5, 1.3, M.c, 'targets'), fx.debris('leaves', 5, 'targets', 2), ...(last ? [fx.ring(9, M.c, 'center', 520), fx.shake(0.18, 160)] : [])],
  },
  gus_ult_tempest: {
    close: true, // cuộn gió vọt lên cao, chém chữ thập trên đầu địch, xoay một vòng, giáng lốc
    keys: (c) => [
      { t: c.first - 980, sx: 1.18, sy: 0.78, f: A(1), shake: 0.04 }, { t: c.first - 560, sx: 1.22, sy: 0.74, f: A(1) },
      { t: c.first - 160, y: 3.6, spin: 2, tilt: 0.1, f: D(2), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(300), x: 0.4, y: 4.6, tilt: -0.2, sy: 1.1, f: D(2) }, { t, x: 0.9, y: 0, tilt: 0.5, sx: 1.3, sy: 0.74, f: A(2), e: 'i' as Ease },
          { t: t + 190, x: 0.9, sx: 1.16, sy: 0.82, f: A(3) }, { t: t + 330, x: 0.2, f: C(3) }]
        : [{ t: pre(110), x: -0.5 * alt(i), y: 3.5, z: 0.6 * alt(i), tilt: -0.3, f: A(1) },
          { t, x: 0.9 * alt(i), y: 3.1, z: -0.5 * alt(i), tilt: 0.45 * alt(i), sx: 1.28, spin: 2 + Math.max(0, i - 1), f: A(2), e: 'i' as Ease },
          { t: post(120), x: 0.6 * alt(i), y: 3.3, spin: 2 + Math.max(0, i - 1), f: A(3) }]),
    ],
    emit: ({ rel, beatT, now }) => (rel < -560 ? [fx.motes(3, M.c, 4), fx.ring(2.2, M.c, 'self', 300)] : now < beatT[beatT.length - 1] ? [fx.debris('leaves', 3, 'center', 3, 3.5)] : []),
    hit: (i, _n, last) => last
      ? [fx.ring(4, M.hi, 'center'), fx.ring(9, M.c, 'center', 640), fx.burst(M.hi, 'targets'), fx.sparks(14, M.hi, 'targets'), fx.debris('leaves', 30, 'center', 5, 4), fx.shake(0.38, 320)]
      : [fx.slash((Math.PI / 4) * alt(i), 2.2, M.hi, 'targets', 1.4), fx.debris('leaves', 6, 'targets', 2), fx.shake(0.12, 110)],
  },
});

// ===================================================================== 2. Karen — xoay mũi chân, vung cọ

const KA = PAL.celine_prism;
const PAINT = [0xe0564a, 0xf0b93a, 0x3f8fd6];
const KAREN = kit('celine_prism', {
  cel_basic: {
    close: false, // nhón chân, xoay nửa vòng, hất một nét màu
    shot: { color: KA.hi, size: 0.34, arc: 1.2, flight: 320 },
    keys: (c) => [
      { t: c.first - 620, y: 0.15, tilt: -0.12, f: C(0) }, { t: c.first - 450, y: 0.3, spin: 0.5, tilt: -0.2, f: C(1) },
      ...each(c, (t, _i, pre) => [{ t: pre(310), x: 0.4, spin: 1, sx: 1.14, tilt: 0.3, f: A(2), e: 'i' }, { t: pre(120), x: 0.45, tilt: 0.2, f: A(3) }, { t, x: 0.3, y: 0.1, f: C(3) }]),
    ],
    hit: () => [fx.debris('glints', 8), fx.slash(0.6, 0.8, PAINT[0]), fx.burst(KA.hi)],
  },
  cel_sun_brand: {
    close: false, // vẽ một vòng tròn lớn bằng cả người rồi ấn mạnh xuống
    keys: (c) => [
      { t: c.first - 700, tilt: -0.1, f: C(1) },
      ...each(c, (t, i, pre, post) => [
        { t: pre(330), y: 0.25, z: 0.5, tilt: -0.25, f: C(2) }, { t: pre(230), y: 0.5, x: 0.2, tilt: 0, f: C(3) }, { t: pre(130), y: 0.3, z: -0.5, tilt: 0.2, f: C(2) },
        { t, x: 0.7, sx: 1.2, sy: 0.86 - i * 0.04, tilt: 0.34, f: A(2), e: 'i' }, { t: post(170), x: 0.6, sx: 1.1, tilt: 0.2, f: A(3) },
      ]),
      { t: c.last + 260, x: 0.1, spin: 1, y: 0.2, f: C(3) },
    ],
    emit: ({ rel }) => (rel > -600 && rel < 300 ? [fx.ring(1.4, KA.c, 'target', 260), fx.motes(1, KA.c, 2)] : []),
    hit: (i, _n, last) => [fx.pillar(i ? KA.hi : KA.c), fx.ring(2 + i, PAINT[i % 3]), fx.debris('glints', 10, 'target', 2.5), ...(last ? [fx.shake(0.18, 150)] : [])],
  },
  celine_prism_focus: {
    close: false, // Phác Thảo: lùi một bước ngắm, giơ cọ đo, rồi ba nét ký hoạ giật cục
    shot: { color: PAINT[2], size: 0.3, arc: 0.6, flight: 260 },
    keys: (c) => [
      { t: c.first - 620, x: -0.7, tilt: -0.22, f: C(1), e: 'o' }, { t: c.first - 440, x: -0.8, z: 0.5, tilt: -0.1, sy: 1.06, f: C(3) },
      { t: c.first - 390, x: -0.4, z: -0.5, tilt: 0.3, f: A(2), e: 's' }, { t: c.first - 330, x: -0.2, z: 0.5, tilt: -0.3, f: A(3), e: 's' },
      ...each(c, (t, _i, pre, post) => [{ t: pre(250), x: 0.9, z: 0, sx: 1.2, sy: 0.88, tilt: 0.4, f: A(2), e: 'i' }, { t: pre(120), x: 0.9, sx: 1.12, tilt: 0.3, f: A(2) }, { t, x: -0.3, tilt: -0.16, f: C(3) }, { t: post(180), x: -0.6, tilt: -0.2, f: C(3) }]),
    ],
    hit: () => [fx.debris('glints', 8), ...PAINT.map((p, i) => fx.slash(0.4 + i * 0.5, 0.7, p))],
  },
  celine_prism_surge: {
    close: false, // Vẩy Sơn: vừa xoay vừa vẩy, mỗi nhịp một màu
    keys: (c) => [
      { t: c.first - 480, tilt: -0.2, f: C(1) },
      ...each(c, (t, i, pre, post) => [
        { t: pre(240), y: 0.2, x: -0.2, spin: i, tilt: -0.24, f: C(2) }, { t: pre(80), y: 0.5, spin: i + 0.6, f: D(2) },
        { t, x: 0.6, spin: i + 1, sx: 1.22, tilt: 0.32 * alt(i), z: 0.3 * alt(i), f: A(2), e: 'o' }, { t: post(150), x: 0.5, spin: i + 1, tilt: 0.14, f: A(3) },
      ]),
      { t: c.last + 240, y: 0.15, f: C(3) },
    ],
    hit: (i, _n, last) => [fx.slash(0.5 * alt(i), 1.6, PAINT[i % 3], 'targets'), fx.debris('glints', 6, 'targets', 2), fx.ring(6 + i * 2, PAINT[i % 3], 'self', 420), ...(last ? [fx.shake(0.18, 160)] : [])],
  },
});

// ===================================================================== 3. Park — bước nặng, húc khiên, dậm đất

const B = PAL.bastian_aegis;
const PARK = kit('bastian_aegis', {
  bas_basic: {
    close: true, // chạy dựng khiên, dồn cả người húc một cú
    keys: (c) => [
      { t: c.first - 640, x: -0.2, sx: 1.08, sy: 0.92, tilt: -0.08, f: G(0) }, { t: c.first - 420, y: 0.08, tilt: 0.14, f: G(1) },
      { t: c.first - 300, y: 0, tilt: 0.18, f: G(2) }, { t: c.first - 180, y: 0.1, x: -0.5, tilt: -0.06, f: G(1) },
      ...each(c, (t, _i, pre, post) => [{ t: pre(90), x: -0.6, sx: 0.94, sy: 1.05, tilt: -0.12, f: G(2) }, { t, x: 0.95, sx: 1.34, sy: 0.84, tilt: 0.2, f: G(3), e: 'i' },
        { t: post(170), x: 0.9, sx: 1.2, sy: 0.9, tilt: 0.12, f: G(4) }]),
    ],
    hit: () => [fx.burst(B.hi), fx.ring(2, B.c), fx.debris('embers', 8), fx.shake(0.2, 160)],
  },
  bas_anvil_crush: {
    close: true, // giơ búa thật lâu, bổ như đóng đe; nhát sau nhảy lên bổ
    keys: (c) => [
      { t: c.first - 640, sx: 1.06, sy: 0.94, f: G(0) },
      ...each(c, (t, i, pre, post, last) => [
        { t: pre(460), x: -0.3, tilt: -0.2, sy: 1.04, f: A(0) }, { t: pre(170), x: -0.35, y: last ? 1.3 : 0.15, tilt: -0.34, sx: 0.92, sy: 1.14, f: A(1), shake: 0.025 },
        { t: pre(70), x: -0.2, y: last ? 1.4 : 0.2, tilt: -0.36, sx: 0.92, sy: 1.16, f: A(1) },
        { t, x: 0.45, y: 0, tilt: 0.42, sx: 1.28 + i * 0.06, sy: 0.76, f: A(2), e: 'i' }, { t: post(240), x: 0.45, tilt: 0.36, sx: 1.18, sy: 0.84, f: A(2) },
        { t: post(320), x: 0.2, tilt: 0.1, f: A(3) },
      ]),
    ],
    emit: ({ rel }) => (rel < 0 ? [fx.debris('embers', 1, 'self', 1, 0.5)] : []),
    hit: (i, _n, last) => [fx.ring(2.4 + i * 1.4, B.c), fx.debris('embers', 12, 'target', 3), fx.burst(B.hi), fx.shake(0.2 + i * 0.08, 190), ...(last ? [fx.ring(5, B.hi, 'target', 520)] : [])],
  },
  bastian_aegis_surge: {
    close: false, // Rung Nền: nhấc chân dậm hai cú, cú sau cả người rơi xuống
    keys: (c) => [
      { t: c.first - 560, sx: 1.1, sy: 0.9, f: G(1) },
      ...each(c, (t, i, pre, post, last) => [
        { t: pre(360), x: 0.1, y: 0.1, sy: 1.06, tilt: -0.12, f: A(1) }, { t: pre(140), y: last ? 1.9 : 0.7, sx: 0.9, sy: 1.16, f: D(2) },
        { t, y: 0, x: 0.2, sx: 1.4, sy: 0.66, tilt: 0.06, f: A(2), e: 'i' }, { t: post(260), x: 0.2, sx: 1.2, sy: 0.82, f: G(3), shake: 0.02 }, { t: post(360 + i), f: G(1) },
      ]),
    ],
    hit: (i, _n, last) => [fx.ring(8 + i * 4, B.c, 'self', 480), fx.ring(2.4, B.hi, 'targets'), fx.debris('embers', 8, 'targets', 3), fx.shake(last ? 0.36 : 0.24, last ? 320 : 200)],
  },
  bas_ult_bastion: {
    close: false, // cắm khiên ba lần, mỗi lần tiến một bước, lần cuối dựng thành luỹ
    keys: (c) => [
      { t: c.first - 820, sx: 1.12, sy: 0.88, f: G(0), shake: 0.03 },
      ...each(c, (t, i, pre, post, last) => [
        { t: pre(320), x: 0.2 + stride(i) * 0.5, y: 0.5, tilt: -0.14, sy: 1.1, f: G(1) }, { t: pre(90), x: 0.5 + stride(i) * 0.6, y: last ? 1.6 : 0.9, tilt: -0.2, sy: 1.14, sx: 0.92, f: A(1) },
        { t, x: 0.6 + stride(i) * 0.6, y: 0, tilt: 0.16, sx: 1.34, sy: 0.72, f: G(3), e: 'i' }, { t: post(280), x: 0.6 + stride(i) * 0.6, tilt: 0.08, sx: 1.16, sy: 0.88, f: G(4) },
      ]),
      { t: c.last + 340, x: 1.2, f: G(3) },
    ],
    emit: () => [fx.debris('embers', 2, 'self', 2, 1.4)],
    hit: (i, _n, last) => [fx.ring(6 + i * 3, B.c, 'self', 420), fx.burst(B.hi, 'targets'), fx.debris('embers', 8, 'targets', 3), ...(last ? [fx.pillar(B.hi, 'center'), fx.ring(6, B.hi, 'center'), fx.shake(0.36, 320)] : [fx.shake(0.2, 160)])],
  },
});

// ===================================================================== 4. Se Ok — đứng xa, nín rồi thả

const L = PAL.lyra_frostbow;
/** một phát tên: kéo dây, nín một khoảng, thả (trước nhịp `flight`), dư lực */
const loose = (t: number, flight: number, pull: number, o: Partial<Key> = {}): Key[] => [
  { ...o, t: t - flight - pull, tilt: -0.04, f: C(1) }, { ...o, t: t - flight - pull * 0.4, x: (o.x ?? 0) - 0.16, tilt: (o.tilt ?? 0) - 0.12, sy: 1.04, f: C(3) },
  { ...o, t: t - flight - 14, x: (o.x ?? 0) - 0.2, tilt: (o.tilt ?? 0) - 0.14, sy: 1.04, f: C(3) },
  { ...o, t: t - flight + 60, x: (o.x ?? 0) - 0.42, sx: 1.1, tilt: (o.tilt ?? 0) + 0.06, f: C(4), e: 'o' },
];
const SE_OK = kit('lyra_frostbow', {
  lyr_basic: {
    close: false, // một hơi dài, một mũi tên
    shot: { color: L.hi, size: 0.3, arc: 0.1, flight: 240 },
    keys: (c) => [...each(c, (t) => loose(t, 240, 430)), { t: c.last + 120, x: -0.2, f: C(4) }],
    hit: () => [fx.burst(L.hi), fx.debris('shards', 8), fx.ring(1.4, L.c)],
  },
  lyr_triple_icicle: {
    close: false, // bật lùi giữa không trung bắn hai mũi, đáp xuống quỳ bắn mũi thứ ba
    shot: { color: L.hi, size: 0.34, arc: 0.2, flight: 220 },
    keys: (c) => [
      { t: c.first - 700, sx: 1.1, sy: 0.86, f: A(0) }, { t: c.first - 460, x: -1.1, y: 1.5, tilt: -0.2, f: D(2), e: 'o' },
      ...each(c, (t, i, _p, _q, last) => last
        ? loose(t, 220, 300, { x: -1.7, y: 0, sy: 0.86, sx: 1.1 })
        : [{ t: t - 300, x: -1.2 - i * 0.2, y: 1.6 - i * 0.2, tilt: 0.1, f: C(3) }, { t: t - 160, x: -1.5 - i * 0.2, y: 1.5 - i * 0.25, tilt: -0.14, f: C(4), e: 'o' as Ease }]),
      { t: c.last + 160, x: -1.6, sy: 0.9, f: A(4) },
    ],
    hit: (i, _n, last) => last ? [fx.burst(L.hi), fx.pillar(L.c), fx.ring(2.8, L.hi), fx.debris('shards', 16, 'target', 3), fx.shake(0.18, 160)] : [fx.burst(L.hi), fx.debris('shards', 6 + i * 3)],
  },
  lyr_hail_volley: {
    close: false, // ngửa người bắn lên trời, rồi đứng yên nhìn mưa băng rơi
    shot: { color: L.hi, size: 0.46, arc: 0, flight: 480, sky: true, all: true },
    keys: (c) => [
      { t: c.first - 860, tilt: -0.1, f: C(1) }, { t: c.first - 700, x: -0.2, tilt: -0.46, sy: 1.08, f: C(3) }, { t: c.first - 520, x: -0.2, tilt: -0.5, sy: 1.1, f: C(3) },
      { t: c.first - 440, x: -0.4, y: 0.3, tilt: -0.62, f: C(4), e: 'o' }, { t: c.first - 260, x: -0.2, tilt: -0.2, f: C(4) }, { t: c.first - 60, x: 0, tilt: -0.1, f: C(5) },
      ...each(c, (t, _i, pre, post) => [{ t: pre(60), tilt: -0.1, f: C(5) }, { t, tilt: -0.02, sy: 1.03, f: C(5) }, { t: post(200), tilt: -0.08, f: C(5) }]),
    ],
    emit: ({ rel, now, beatT }) => (rel > -500 && now < beatT[beatT.length - 1] ? [fx.debris('shards', 2, 'center', 0.2, 3.2)] : []),
    hit: (i, _n, last) => [fx.burst(L.hi, 'targets'), fx.ring(1.8 + i, L.c, 'targets'), fx.debris('shards', 8, 'targets', 2.2), ...(last ? [fx.shake(0.18, 170)] : [])],
  },
  lyra_frostbow_surge: {
    close: false, // Dệt Tên: bước ngang qua lại như thoi đưa, mỗi bước một mũi
    shot: { color: L.hi, size: 0.3, arc: 0.3, flight: 220, all: true },
    keys: (c) => [
      { t: c.first - 560, z: -0.9, f: A(0) },
      ...each(c, (t, i, pre) => [{ t: pre(300), z: 1.0 * alt(i + 1), tilt: 0.05, f: D(1) }, { t: pre(240), z: 1.0 * alt(i), x: -0.1, f: C(3) }, { t: pre(150), z: 1.05 * alt(i), x: -0.35, tilt: -0.14, f: C(4), e: 'o' }, { t, z: 0.8 * alt(i), f: C(4) }]),
    ],
    hit: (i, _n, last) => [fx.burst(L.hi, 'targets'), fx.debris('shards', 5, 'targets', 2), ...(last ? [fx.ring(8, L.c, 'center', 560), fx.shake(0.18, 160)] : [fx.slash(0.8 * alt(i), 0.8, L.c, 'targets')])],
  },
  lyr_ult_zero_arrow: {
    close: false, // bay lên rất chậm, mọi thứ đứng im, rồi một mũi tên duy nhất
    shot: { color: L.hi, size: 0.6, arc: -0.4, flight: 200 },
    keys: (c) => [
      { t: c.first - 1050, sx: 1.1, sy: 0.88, f: A(0), shake: 0.02 }, { t: c.first - 820, y: 0.4, f: D(2) },
      { t: c.first - 440, x: -0.5, y: 2.8, tilt: 0.14, f: C(2), e: 'o' },
      ...each(c, (t, _i, pre) => [
        { t: pre(400), x: -0.55, y: 2.9, tilt: 0.18, sy: 1.04, f: C(3) }, { t: pre(215), x: -0.6, y: 2.92, tilt: 0.2, sy: 1.06, f: C(3) },
        { t: pre(150), x: -1.3, y: 3.1, tilt: -0.3, sx: 1.16, f: C(4), e: 'o' }, { t, x: -1.3, y: 2.9, tilt: -0.2, f: C(4) },
      ]),
      { t: c.last + 360, x: -0.4, y: 0.1, f: A(4) },
    ],
    emit: ({ rel }) => (rel < -820 ? [fx.motes(3, L.c, 3.6), fx.ring(2, L.c, 'self', 300)] : rel < -200 ? [fx.debris('shards', 2, 'self', 0.3, 1.2)] : []),
    hit: (_i, _n, last) => [fx.pillar(L.hi), fx.ring(3, L.hi), fx.debris('shards', 24, 'target', 4.5, 1.4), ...(last ? [fx.ring(7, L.c, 'target', 760), fx.sparks(22, L.hi), fx.shake(0.4, 340)] : [])],
  },
});

// ===================================================================== 5. Kai — múa vòng quanh địch

const K = PAL.kestrel_dune;
/** điểm trên vòng múa quanh địch (địch cách chỗ đứng ~1,9) */
const orbit = (u: number, r = 1.7): { x: number; z: number } => ({ x: 1.9 - Math.cos(u * Math.PI * 2) * r, z: Math.sin(u * Math.PI * 2) * r * 0.75 });
const KAI = kit('kestrel_dune', {
  kes_basic: {
    close: true, // hai nhát chéo liền tay, bước qua vai địch
    keys: (c) => [
      { t: c.first - 480, sx: 1.16, sy: 0.84, tilt: 0.24, f: D(1) },
      ...each(c, (t, i, pre, post) => [{ t: pre(90), ...orbit(i * 0.12 - 0.03), tilt: -0.2, f: A(1) }, { t, ...orbit(i * 0.12 + 0.05, 1.3), tilt: 0.4 * alt(i), sx: 1.22, f: A(2), e: 'i' }, { t: post(70), ...orbit(i * 0.12 + 0.1, 1.5), f: A(3) }]),
      { t: c.last + 200, x: -0.7, y: 0.5, spin: 1, f: D(2) },
    ],
    hit: (i) => [fx.slash(i % 2 ? -0.6 : 0.6, 0.9, K.c), fx.debris('glints', 6)],
  },
  kes_sand_flurry: {
    close: true, // vòng múa tăng tốc quanh địch, mỗi nhịp ở một góc, nhịp cuối xoay người chém ngang
    keys: (c) => [
      { t: c.first - 520, sx: 1.12, sy: 0.84, spin: 0, f: D(1) }, { t: c.first - 160, spin: 1, y: 0.3, f: D(2) },
      ...each(c, (t, i, pre, post, last) => {
        const u = i / c.n;
        return last
          ? [{ t: pre(220), x: -0.9, y: 0.4, spin: 2, tilt: -0.3, f: D(3) }, { t: pre(70), x: -0.2, spin: 3, f: A(1) }, { t, x: 1.2, sx: 1.4, sy: 0.84, spin: 3, tilt: 0.36, f: A(2), e: 'i' as Ease }, { t: post(200), x: 3.3, sx: 1.1, spin: 3, f: A(3), e: 'o' as Ease }]
          : [{ t: pre(70), ...orbit(u - 0.06), spin: 1, tilt: -0.1, f: D(1) }, { t, ...orbit(u + 0.04, 1.3), spin: 1, tilt: 0.42 * alt(i), sx: 1.2, f: A(i % 2 ? 3 : 2), e: 'i' as Ease }, { t: post(60), ...orbit(u + 0.1), spin: 1, f: A(3) }];
      }),
    ],
    emit: () => [fx.debris('glints', 1, 'self', 0.8, 1)],
    hit: (i, _n, last) => [fx.slash([0.3, -0.9, 1.2, -1.6][i % 4], 1 + i * 0.1, last ? K.hi : K.c), fx.debris('glints', 6), ...(last ? [fx.ring(2.8, K.hi), fx.shake(0.2, 160)] : [])],
  },
  kestrel_dune_focus: {
    close: true, // Đảo Gót: xoay gót né ra sau rồi chém vòng
    keys: (c) => [
      { t: c.first - 420, x: -0.5, spin: 0, sy: 0.88, f: D(1) }, { t: c.first - 220, x: -0.7, y: 0.35, spin: 1, f: D(2) },
      ...each(c, (t, _i, pre, post) => [{ t: pre(100), ...orbit(0.1), spin: 1, tilt: -0.24, f: A(1) }, { t, ...orbit(0.42, 1.2), spin: 2, tilt: 0.3, sx: 1.26, f: A(2), e: 'i' }, { t: post(170), ...orbit(0.5, 1.6), spin: 2, f: A(3) }]),
    ],
    hit: () => [fx.slash(2.4, 1.5, K.hi), fx.slash(0.4, 1.2, K.c), fx.debris('glints', 10), fx.ring(2, K.c)],
  },
  kestrel_dune_surge: {
    close: true, // Vòng Cát Lớn: chạy một vòng rộng quanh cả đội địch
    keys: (c) => [
      { t: c.first - 440, sx: 1.18, sy: 0.82, tilt: 0.3, f: D(1) },
      ...each(c, (t, i, pre, post, last) => {
        const u = (i + 0.4) / c.n;
        return [{ t: pre(130), ...orbit(u - 0.1, 3), tilt: 0.3, sx: 1.2, sy: 0.86, f: D(1) }, { t, ...orbit(u, 2.7), tilt: 0.36 * alt(i), sx: 1.3, f: A(2), e: 'i' as Ease }, { t: post(120), ...orbit(u + 0.12, 3), f: last ? C(3) : A(3) }];
      }),
    ],
    emit: () => [fx.debris('glints', 2, 'center', 1.6, 3)],
    hit: (i, _n, last) => [fx.slash(0.9 * alt(i), 1.7, K.c, 'targets'), fx.ring(6 + i * 2, K.c, 'center', 460), fx.debris('glints', 6, 'targets', 2), ...(last ? [fx.burst(K.hi, 'targets'), fx.shake(0.22, 190)] : [])],
  },
  kes_ult_golden_fang: {
    close: true, // hoá cơn lốc cát, vụt tới vụt lui xuyên đội hình, nhát cuối đứng quay lưng thu đao
    keys: (c) => [
      { t: c.first - 820, sx: 1.16, sy: 0.82, f: D(1), shake: 0.03 }, { t: c.first - 480, spin: 2, y: 0.4, f: D(2) }, { t: c.first - 140, spin: 5, y: 0.2, sx: 0.9, f: D(2), e: 'l' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(260), x: -1.4, y: 1.1, spin: 5, tilt: -0.3, f: D(2) }, { t, x: 1.4, sx: 1.6, sy: 0.74, spin: 5, tilt: 0.3, f: A(2), e: 'i' as Ease }, { t: post(130), x: 3.6, spin: 5, sx: 1.1, f: A(3), e: 'o' as Ease }, { t: t + 330, x: 3.6, spin: 5, sy: 0.96, f: C(3) }]
        : [{ t: pre(70), x: i % 2 ? 3.2 : -0.5, z: 0.8 * alt(i), spin: 5, sx: 0.7, a: 0.55, f: D(1) }, { t, x: i % 2 ? 0.4 : 2.4, z: -0.3 * alt(i), spin: 5, sx: 1.5, sy: 0.8, tilt: 0.3, f: A(2), e: 'i' as Ease }, { t: post(80), x: i % 2 ? -0.4 : 3.1, z: -0.7 * alt(i), spin: 5, f: A(3) }]),
    ],
    emit: () => [fx.debris('glints', 2, 'self', 1, 1.4)],
    hit: (i, _n, last) => [fx.slash(i % 2 ? -0.8 : 0.8, 1.8, K.hi, 'targets'), fx.debris('glints', 6, 'targets'), ...(last ? [fx.ring(9, K.c, 'center', 640), fx.burst(K.hi, 'targets'), fx.shake(0.32, 280)] : [fx.shake(0.1, 90)])],
  },
});

// ===================================================================== 6. Nerio — nhấp nhô trên sóng, kéo rồi đẩy

const N = PAL.nereus_tide;
const NERIO = kit('nereus_tide', {
  ner_basic: {
    close: false, // dập dềnh hai nhịp rồi búng một bong bóng
    shot: { color: N.hi, size: 0.36, arc: 1.5, flight: 400 },
    keys: (c) => [
      { t: c.first - 760, y: 0.1, tilt: -0.1, f: C(0) }, { t: c.first - 580, y: 0.5, tilt: 0.06, f: C(1) },
      ...each(c, (t, _i, pre) => [{ t: pre(440), y: 0.15, x: -0.3, tilt: -0.18, f: C(2) }, { t: pre(370), y: 0.4, x: 0.4, tilt: 0.2, f: C(3), e: 'o' }, { t: pre(120), y: 0.25, x: 0.2, f: C(4) }, { t, y: 0.4, f: C(4) }]),
    ],
    hit: () => [fx.burst(N.hi), fx.debris('droplets', 9), fx.ring(1.4, N.c)],
  },
  ner_riptide_chord: {
    close: false, // kéo sóng về phía mình rồi đẩy ra, mỗi nhịp mạnh hơn
    keys: (c) => [
      { t: c.first - 620, y: 0.3, f: C(1) },
      ...each(c, (t, i, pre, post) => [
        { t: pre(260), x: -0.7 - i * 0.2, y: 0.15, tilt: -0.3, sx: 0.94, f: C(2) }, { t: pre(80), x: -0.8 - i * 0.2, y: 0.3, tilt: -0.34, f: C(3) },
        { t, x: 0.6 + i * 0.3, y: 0.6 + i * 0.15, sx: 1.18, tilt: 0.3, f: A(2), e: 'i' }, { t: post(180), x: 0.5, y: 0.4, tilt: 0.12, f: A(3) },
      ]),
      { t: c.last + 260, y: 0.35, f: C(4) },
    ],
    emit: () => [fx.ring(1.5, N.c, 'self', 300)],
    hit: (i, _n, last) => [fx.ring(8 + i * 2, N.c, 'self', 420), fx.debris('droplets', 8, 'targets', 2.4), fx.burst(N.hi, 'targets'), fx.shake(last ? 0.2 : 0.1, 140)],
  },
  ner_coral_grace: {
    close: false, // chỉ khi triều xuống: quỳ vỗ tay xuống đất cho san hô đâm lên, nhịp cuối bật dậy kéo cả rặng
    keys: (c) => [
      { t: c.first - 640, x: -0.2, sy: 1.08, f: C(0) }, { t: c.first - 430, x: -0.1, y: 0.35, sy: 1.14, sx: 0.92, f: C(2) },
      ...each(c, (t, _i, pre, post, last) => last
        ? [{ t: pre(300), x: 0.3, sx: 1.3, sy: 0.64, tilt: 0.22, f: G(1) }, { t: pre(90), x: 0.2, sx: 1.34, sy: 0.6, tilt: 0.26, f: G(1), shake: 0.03 },
          { t, x: -0.2, y: 0.9, sx: 0.84, sy: 1.34, tilt: -0.28, f: C(3), e: 'o' as Ease }, { t: post(260), x: -0.2, y: 0.7, sy: 1.16, tilt: -0.2, f: C(4) }]
        : [{ t: pre(160), y: 0.6, sy: 1.16, tilt: -0.14, f: C(2) }, { t, x: 0.3, sx: 1.36, sy: 0.62, tilt: 0.28, f: G(1), e: 'i' as Ease }, { t: post(200), x: 0.3, sx: 1.26, sy: 0.7, tilt: 0.24, f: G(1) }]),
    ],
    emit: ({ rel }) => (rel > -420 ? [fx.debris('droplets', 1, 'target', 0.5, 0.8)] : []),
    hit: (i, _n, last) => [fx.pillar(last ? N.hi : N.c), fx.ring(1.6 + i, N.hi), fx.debris('droplets', 10 + i * 4, 'target', 3.2), ...(last ? [fx.ring(3.4, N.c), fx.shake(0.2, 170)] : [fx.shake(0.1, 110)])],
  },
  ner_ult_leviathan_hymn: {
    close: false, // chỉ khi triều xuống: đứng trên ngọn sóng chỉ huy như nhạc trưởng, sóng sau cao hơn sóng trước, rồi hạ tay
    keys: (c) => [
      { t: c.first - 960, sy: 0.84, sx: 1.12, f: C(1) }, { t: c.first - 560, y: 0.7, tilt: -0.1, f: C(2) }, { t: c.first - 260, x: -0.6, y: 1.3, tilt: -0.24, f: C(3), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(380), x: -1.2, y: 2.9, tilt: -0.42, sy: 1.14, f: C(3) }, { t: pre(120), x: -1.3, y: 3, tilt: -0.46, sy: 1.16, f: C(3), shake: 0.02 },
          { t, x: 0.5, y: 1.2, tilt: 0.48, sx: 1.22, sy: 0.88, f: A(2), e: 'i' as Ease }, { t: post(260), x: 0.4, y: 0.6, tilt: 0.3, sx: 1.1, f: A(2) }]
        : [{ t: pre(220), x: -0.8, y: 1.3 + stride(i) * 0.4, z: -0.7 * alt(i), tilt: -0.3, f: C(3) }, { t, x: 0.2, y: 1.6 + stride(i) * 0.45, z: 0.8 * alt(i), tilt: 0.22, sx: 1.12, f: C(4), e: 'o' as Ease }, { t: post(150), x: -0.1, y: 1.4 + stride(i) * 0.45, z: 0.5 * alt(i), f: C(2) }]),
    ],
    emit: ({ rel }) => (rel < -500 ? [fx.motes(3, N.c, 3), fx.ring(2, N.c, 'self', 320)] : [fx.debris('droplets', 2, 'self', 0.8, 1.4)]),
    hit: (i, _n, last) => [fx.ring(6 + stride(i) * 2, N.c, 'center', 560), fx.debris('droplets', 8 + i * 2, 'targets', 3), ...(last ? [fx.pillar(N.hi, 'center'), fx.ring(13, N.hi, 'center', 900), fx.burst(N.hi, 'targets'), fx.shake(0.4, 360)] : [fx.shake(0.12 + stride(i) * 0.03, 140)])],
  },
  nereus_tide_surge: {
    close: false, // Sóng Đổi Dòng: cưỡi sóng trượt qua trượt lại, cuối cùng nhào xuống
    keys: (c) => [
      { t: c.first - 700, y: 0.2, sy: 0.94, f: C(1) }, { t: c.first - 420, x: 0.6, y: 1.1, tilt: 0.16, f: D(1) },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(260), x: 0.2, y: 2.2, tilt: -0.2, f: D(2) }, { t, x: 2.2, y: 0.2, tilt: 0.44, sx: 1.24, f: A(2), e: 'i' as Ease }, { t: post(220), x: 2, y: 0.3, f: A(3) }]
        : [{ t: pre(180), x: 0.5 - 0.6 * alt(i), y: 1.2, z: -0.8 * alt(i), tilt: -0.2, f: D(1) }, { t, x: 1 + 0.7 * alt(i), y: 0.8, z: 0.9 * alt(i), tilt: 0.3 * alt(i), sx: 1.16, f: C(3), e: 'i' as Ease }, { t: post(160), x: 1, y: 1.1, f: C(4) }]),
    ],
    emit: () => [fx.debris('droplets', 2, 'self', 0.6, 1.2)],
    hit: (i, _n, last) => [fx.ring(7 + i * 3, N.c, 'center', 480), fx.burst(N.hi, 'targets'), fx.debris('droplets', 8, 'targets', 3), ...(last ? [fx.shake(0.26, 240)] : [])],
  },
});

// ===================================================================== 7. Corvin — tan vào bóng, hiện sau lưng

const V = PAL.corvus_night;
/** chìm vào bóng rồi mọc lên ở chỗ khác, xong trước `t` */
const sink = (t: number, from: Partial<Key>, to: Partial<Key>, ms = 320): Key[] => [
  { ...from, t: t - ms, f: D(1) }, { ...from, t: t - ms * 0.55, sy: 0.12, sx: 1.3, a: 0, f: D(1), e: 'i' }, { ...to, t: t - ms * 0.5, sy: 0.12, sx: 1.3, a: 0, e: 's' }, { ...to, t: t - 40, sy: 1.06, f: A(1), e: 'o' },
];
const CORVIN = kit('corvus_night', {
  cor_basic: {
    close: true, // chìm xuống bóng, mọc lên sau lưng, hái hai nhát thật nhanh
    keys: (c) => [
      ...sink(c.first - 70, {}, { x: 3.3 }, 330),
      ...each(c, (t, i, pre, post) => [{ t: pre(60), x: 3.4, tilt: 0.1, f: A(1) }, { t, x: 2.5 - i * 0.3, z: 0.25 * alt(i), tilt: -0.3 + i * 0.4, sx: 1.2, f: A(2), e: 'i' }, { t: post(60), x: 2.5 - i * 0.3, f: A(3) }]),
      { t: c.last + 120, x: 2.6, sy: 0.12, sx: 1.3, a: 0, f: D(1), e: 'i' }, { t: c.last + 150, x: -0.2, sy: 0.12, a: 0, e: 's' }, { t: c.last + 330, x: 0, sy: 1.04, f: G(2), e: 'o' },
    ],
    hit: (i) => [fx.slash(i % 2 ? 2.6 : 0.5, 1.3, V.c), fx.debris('stars', 6)],
  },
  cor_umbra_mark: {
    close: true, // một nhát trước mặt, tan đi, một nhát sau lưng
    keys: (c) => [
      { t: c.first - 520, sx: 1.06, sy: 0.9, tilt: 0.2, f: D(1) },
      ...each(c, (t, i, pre, post, last) => [
        ...(i ? [{ t: pre(90), x: 0.6, sx: 0.1, a: 0, f: D(1), e: 'i' as Ease }, { t: pre(70), x: i % 2 ? 3.4 : -0.4, sx: 0.1, a: 0, e: 's' as Ease }] : [{ t: pre(120), x: -0.4, y: 0.2, tilt: -0.28, f: A(1) }]),
        { t, x: i % 2 ? 2.6 : 0.6, y: 0.1, tilt: i % 2 ? -0.3 : 0.34, sx: 1.22, f: A(2), e: 'i' as Ease }, { t: post(last ? 220 : 60), x: i % 2 ? 2.8 : 0.7, f: A(3) },
      ]),
      { t: c.last + 320, x: 1, a: 0.1, sy: 0.3, f: D(1), e: 'i' },
    ],
    hit: (i, _n, last) => [fx.slash(i ? -1 : 1, 1.3, V.hi), fx.ring(1.6 + i, V.c), fx.debris('stars', 8), ...(last ? [fx.pillar(V.c), fx.shake(0.16, 150)] : [])],
  },
  corvus_night_focus: {
    close: true, // Móc Lẻ: từ trên bóng đêm rơi xuống, móc địch giật ngược về
    keys: (c) => [
      { t: c.first - 560, sx: 1.1, sy: 0.86, f: D(1) }, { t: c.first - 400, sx: 0.1, a: 0, e: 'i', f: D(1) }, { t: c.first - 380, x: 2.4, y: 2.8, sx: 0.1, a: 0, e: 's' }, { t: c.first - 230, x: 2.4, y: 2.8, tilt: -0.3, f: A(1), e: 'o' },
      ...each(c, (t, _i, _p, post) => [{ t, x: 2.2, y: 0.1, sx: 1.2, sy: 0.84, tilt: 0.4, f: A(2), e: 'i' }, { t: post(120), x: 2.2, sx: 1.1, f: A(2), shake: 0.04 }, { t: post(230), x: -0.6, tilt: -0.42, sx: 1.2, f: A(3), e: 'o' }]),
    ],
    hit: () => [fx.slash(-1.3, 1.9, V.hi), fx.ring(2.6, V.c), fx.debris('stars', 14, 'target', 2.6), fx.shake(0.2, 180)],
  },
  cor_reaper_arc: {
    close: true, // quay lưỡi hái như chong chóng giữa đội địch, bóng tối lê theo
    keys: (c) => [
      ...sink(c.first - 120, {}, { x: 1.2 }, 360),
      ...each(c, (t, i, pre, post, last) => [
        { t: pre(140), x: 1.2, z: 0.4 * alt(i), y: 0.1, spin: i, tilt: -0.16, sx: 1.06, f: A(1) },
        { t, x: 1.4, z: -0.4 * alt(i), y: last ? 0.5 : 0.15, spin: i + 1, sx: 1.34, sy: 0.88, tilt: 0.2, f: A(2), e: 'i' }, { t: post(170), x: 1.3, spin: i + 1, sy: 0.94, f: A(3) },
      ]),
      { t: c.last + 260, x: 1.2, sy: 0.12, sx: 1.3, a: 0, f: D(1), e: 'i' }, { t: c.last + 290, x: 0, sy: 0.12, a: 0, e: 's' },
    ],
    emit: () => [fx.debris('stars', 1, 'self', 0.6, 1.6)],
    hit: (i, _n, last) => [fx.slash(i * 2.1, 1.7, V.c, 'targets'), fx.ring(7, V.c, 'center', 380), fx.debris('stars', 6, 'targets'), ...(last ? [fx.shake(0.22, 190)] : [fx.shake(0.1, 100)])],
  },
  corvus_night_surge: {
    close: false, // Bầy Quạ: đứng yên dang tay, thân loãng dần thành đàn quạ rồi tụ lại
    shot: { color: V.c, size: 0.34, arc: 1.4, flight: 300, all: true },
    keys: (c) => [
      { t: c.first - 520, y: 0.2, sy: 1.06, f: C(1) },
      ...each(c, (t, i, pre, post) => [{ t: pre(180), y: 0.5, tilt: -0.2, sx: 1.1, f: C(2) }, { t: pre(60), y: 0.6, a: 0.45, sx: 1.2, f: C(3) }, { t, x: 0.2, y: 0.5, a: 0.3, sx: 1.3, tilt: 0.1 * alt(i), f: C(3), e: 'i' }, { t: post(200), y: 0.4, a: 0.7, f: C(4) }]),
    ],
    hit: (_i, _n, last) => [fx.burst(V.hi, 'targets'), fx.debris('stars', 8, 'targets', 2), ...(last ? [fx.ring(8, V.c, 'center', 560), fx.shake(0.2, 180)] : [])],
  },
  cor_ult_abyss_Bell: {
    close: false, // bay lên trăng, ba hồi chuông lắc người, hồi cuối rơi cùng quả chuông
    keys: (c) => [
      { t: c.first - 820, sx: 1.1, sy: 0.84, f: D(1) }, { t: c.first - 640, sy: 0.12, sx: 1.3, a: 0, f: D(1), e: 'i' }, { t: c.first - 600, y: 2.8, sx: 0.2, a: 0, e: 's' }, { t: c.first - 380, y: 3, sx: 1, f: C(1), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(380), x: 0.5, y: 3.6, tilt: -0.24, f: A(1) }, { t: pre(140), x: 0.6, y: 3.8, tilt: -0.36, sy: 1.12, f: A(1), shake: 0.03 }, { t, x: 1.4, y: 1.2, tilt: 0.5, sx: 1.2, f: A(2), e: 'i' as Ease }, { t: post(240), x: 0.8, y: 0.1, sy: 0.84, f: A(3), e: 'o' as Ease }]
        : [{ t: pre(100), x: -0.3 * alt(i), y: 3, tilt: -0.3 * alt(i), f: C(2) }, { t, x: 0.3 * alt(i), y: 3.1, tilt: 0.3 * alt(i), f: C(3), e: 'i' as Ease }, { t: post(80), y: 3, f: C(4) }]),
      { t: c.last + 360, x: 0.3, f: G(2) },
    ],
    emit: ({ now, beatT }) => (now < beatT[beatT.length - 1] ? [fx.motes(1, V.c, 3), fx.debris('stars', 1, 'center', 0.4, 3)] : []),
    hit: (i, _n, last) => last
      ? [fx.ring(4, V.hi), fx.ring(9, V.c, 'target', 760), fx.sparks(20, V.hi), fx.debris('stars', 22, 'target', 4), fx.shake(0.42, 360)]
      : [fx.ring(2 + i, V.c), fx.debris('stars', 6), fx.shake(0.1, 100)],
  },
});

// ===================================================================== 8. Rhea — lao thẳng, nhảy thật cao

const R = PAL.ignis_valkyrie;
const RHEA = kit('ignis_valkyrie', {
  ign_basic: {
    close: true, // đâm dài hết tầm tay, rút thương, đâm nữa
    keys: (c) => [
      { t: c.first - 560, x: -0.2, tilt: -0.1, f: A(0) },
      ...each(c, (t, i, pre, post) => [{ t: pre(150), x: -0.75, sx: 0.9, sy: 1.02, tilt: -0.12, f: A(1) }, { t, x: 0.35 + i * 0.25, sx: 1.48, sy: 0.88, tilt: 0.06, f: A(2), e: 'i' }, { t: post(110), x: 0.3 + i * 0.2, sx: 1.36, sy: 0.9, f: A(2) }, { t: post(170), x: -0.1, f: A(3) }]),
    ],
    hit: () => [fx.debris('embers', 7), fx.burst(R.c), fx.sparks(5, R.hi)],
  },
  ign_magma_dive: {
    close: true, // nhảy vọt khỏi màn hình, cắm thẳng đứng xuống, đất nổ lần hai
    keys: (c) => [
      { t: c.first - 820, sx: 1.2, sy: 0.74, f: A(0), shake: 0.03 }, { t: c.first - 640, sx: 0.84, sy: 1.26, y: 1.2, f: D(2), e: 'i' }, { t: c.first - 420, y: 5.4, sy: 1.16, f: D(2), e: 'o' }, { t: c.first - 190, x: 1, y: 5.4, tilt: 0.3, f: A(1) },
      ...each(c, (t, i, pre, post) => i === 0
        ? [{ t, x: 1.2, y: 0, tilt: 0.5, sx: 1.24, sy: 0.74, f: A(2), e: 'i' as Ease }, { t: post(90), x: 1.2, tilt: 0.46, sx: 1.16, sy: 0.8, f: A(2), shake: 0.03 }]
        : [{ t: pre(80), x: 1.1, tilt: 0.3, sy: 0.82, f: A(2) }, { t, x: 0.2, y: 0.9, tilt: -0.3, f: D(3), e: 'o' as Ease }, { t: post(200), x: -0.8, y: 0, sy: 0.88, f: A(4) }]),
    ],
    emit: ({ rel }) => (rel > -700 && rel < 0 ? [fx.debris('embers', 2, 'self', -0.5, 0.6)] : []),
    hit: (i) => (i === 0 ? [fx.ring(3, R.c), fx.burst(R.hi), fx.shake(0.28, 220)] : [fx.pillar(R.c), fx.ring(5, R.hi, 'target', 520), fx.debris('embers', 18, 'target', 4), fx.shake(0.2, 170)]),
  },
  ign_cinder_sweep: {
    close: true, // chạy vòng cung, quét ngang thương sát đất, quét ngược lại
    keys: (c) => [
      { t: c.first - 500, z: -1.4, tilt: 0.26, sx: 1.12, sy: 0.88, f: D(1) },
      ...each(c, (t, i, pre, post) => [{ t: pre(170), x: 0.3, z: -1.5 * alt(i), tilt: -0.16, sy: 0.9, f: A(1) }, { t, x: 0.9, z: 0.2 * alt(i), sx: 1.36, sy: 0.82, tilt: 0.26, f: A(2), e: 'i' }, { t: post(170), x: 0.4, z: 1.5 * alt(i), sx: 1.14, sy: 0.9, f: A(3), e: 'o' }]),
      { t: c.last + 300, x: -0.2, f: G(3) },
    ],
    hit: (i, _n, last) => [fx.slash(i % 2 ? Math.PI : 0, 2, R.c, 'targets', 0.6), fx.ring(7, R.c, 'center', 380), fx.debris('embers', 8, 'targets', 2), ...(last ? [fx.shake(0.2, 170)] : [])],
  },
  ignis_valkyrie_surge: {
    close: false, // Biển Lửa: từng bước dậm tiến, lửa dâng theo bước chân
    keys: (c) => [
      { t: c.first - 640, sx: 1.08, sy: 0.9, f: A(0), shake: 0.03 },
      ...each(c, (t, i, pre, post, last) => [{ t: pre(240), x: stride(i) * 0.7, y: 0.3, tilt: -0.14, sy: 1.08, f: A(1) }, { t: pre(80), x: 0.3 + stride(i) * 0.7, y: last ? 1.4 : 0.6, tilt: -0.2, f: D(2) }, { t, x: 0.7 + stride(i) * 0.7, y: 0, tilt: 0.3, sx: 1.26, sy: 0.78, f: A(2), e: 'i' }, { t: post(190), x: 0.7 + stride(i) * 0.7, tilt: 0.2, sx: 1.1, f: A(3) }]),
      { t: c.last + 320, x: 1.4, f: G(3) },
    ],
    emit: () => [fx.debris('embers', 2, 'self', 1.4, 1)],
    hit: (i, _n, last) => [fx.ring(6 + i * 3, R.c, 'self', 460), fx.burst(R.hi, 'targets'), fx.debris('embers', 9, 'targets', 3.2), fx.shake(last ? 0.3 : 0.14, last ? 260 : 130)],
  },
  ign_ult_valkyrie_star: {
    close: true, // vọt lên như sao băng ngược, gọi thương lửa rơi từng mũi, rồi chính mình là mũi cuối
    keys: (c) => [
      { t: c.first - 980, sx: 1.18, sy: 0.74, f: A(0), shake: 0.04 }, { t: c.first - 620, sx: 0.8, sy: 1.3, y: 0.8, f: D(2), e: 'i' }, { t: c.first - 260, y: 4.2, f: C(2), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(300), x: 0.2, y: 5.2, tilt: -0.1, f: A(1) }, { t: pre(120), x: 0.4, y: 5.6, tilt: 0.3, sy: 1.1, f: A(1) }, { t, x: 1.3, y: 0, tilt: 0.56, sx: 1.4, sy: 0.64, f: A(2), e: 'i' as Ease }, { t: t + 240, x: 1.3, tilt: 0.4, sx: 1.2, sy: 0.8, f: A(2) }, { t: t + 340, x: 0.6, f: G(3) }]
        : [{ t: pre(160), y: 4.2, tilt: -0.24, f: C(2) }, { t: pre(60), y: 4.4, tilt: -0.34 * alt(i), f: C(3) }, { t, y: 4.1, x: 0.3, tilt: 0.3, sx: 1.1, f: A(2), e: 'i' as Ease }, { t: post(150), y: 4.2, f: C(4) }]),
    ],
    emit: () => [fx.debris('embers', 2, 'self', -0.4, 1)],
    hit: (_i, _n, last) => last
      ? [fx.pillar(R.hi, 'center'), fx.ring(4, R.hi, 'center'), fx.ring(10, R.c, 'center', 740), fx.debris('embers', 26, 'center', 5, 3), fx.shake(0.42, 360)]
      : [fx.burst(R.hi, 'targets'), fx.ring(2, R.c, 'targets'), fx.debris('embers', 6, 'targets', 2.5), fx.shake(0.12, 110)],
  },
});

// ===================================================================== 9. Mara — đứng xa quất roi, vẫy như nhạc trưởng

const W = PAL.marina_abyss;
const MARA = kit('marina_abyss', {
  mar_basic: {
    close: true, // dừng cách một sải roi, quất qua vai rồi quất ngược
    keys: (c) => [
      { t: c.first - 480, x: -0.9, f: A(0) },
      ...each(c, (t, i, pre, post) => [{ t: pre(200), x: -1.7, tilt: -0.3, z: 0.3 * alt(i), f: A(1) }, { t: pre(60), x: -1.6, tilt: -0.1, spin: i * 0, f: A(4) }, { t, x: -1.1, tilt: 0.28, sx: 1.14, f: A(2), e: 'i' }, { t: post(120), x: -1.3, tilt: 0.1, f: A(3) }]),
      { t: c.last + 220, x: -1.6, spin: 1, f: A(4) },
    ],
    hit: (i) => [fx.slash(i ? 2.8 : 0.2, 1.3, W.c), fx.debris('droplets', 8), fx.ring(1.3, W.hi)],
  },
  mar_vortex_bind: {
    close: true, // quấn roi quanh địch, xoay gót kéo ba lần
    keys: (c) => [
      { t: c.first - 480, x: -1.2, f: A(1) },
      ...each(c, (t, i, pre, post, last) => [{ t: pre(180), x: -1.1, tilt: 0.16, f: A(2) }, { t: pre(60), x: -1.3, spin: i + 0.4, f: A(3) }, { t, x: -1.9 - i * 0.25, spin: i + 1, tilt: -0.34, sx: 1.12, sy: 0.92, f: A(3), e: 'o' }, { t: post(150), x: -1.7, spin: i + 1, tilt: -0.2, f: last ? A(4) : A(3), shake: 0.02 }]),
    ],
    emit: ({ rel }) => (rel > -400 ? [fx.ring(2.6, W.c, 'target', 300)] : []),
    hit: (i, n, last) => [fx.ring(Math.max(1, 3.4 - i * (2.4 / Math.max(1, n))), W.hi), fx.debris('droplets', 8, 'target', 1.5), fx.burst(W.c), ...(last ? [fx.shake(0.18, 160)] : [])],
  },
  mar_abyss_geyser: {
    close: false, // quỳ chạm đất, nhấc tay lên: cột nước dựng
    keys: (c) => [
      { t: c.first - 560, sy: 0.96, f: C(0) },
      ...each(c, (t, i, pre, post) => [{ t: pre(320), x: 0.2, sy: 0.7, sx: 1.16, tilt: 0.3, f: A(1) }, { t: pre(90), x: 0.2, sy: 0.66, sx: 1.2, tilt: 0.34, f: A(1), shake: 0.02 }, { t, sy: 1.2, sx: 0.94, y: 0.35 + i * 0.2, tilt: -0.16, f: C(3), e: 'o' }, { t: post(220), sy: 1.04, y: 0.1, f: C(4) }]),
    ],
    hit: (i, _n, last) => [fx.pillar(i ? W.hi : W.c), fx.debris('droplets', 14, 'targets', 5, 0.8), fx.ring(2.4, W.c, 'targets'), fx.shake(last ? 0.22 : 0.14, 160)],
  },
  marina_abyss_surge: {
    close: false, // Hải Lưu Ngầm: lắc hông theo sóng, roi vẽ số tám
    keys: (c) => [
      { t: c.first - 480, f: C(0) },
      ...each(c, (t, i, pre, post, last) => [{ t: pre(220), x: -0.2, z: -0.5 * alt(i), tilt: -0.2, f: A(4) }, { t: pre(70), z: 0.2 * alt(i), y: 0.2, spin: i + 0.5, f: A(1) }, { t, x: 0.4, z: 0.6 * alt(i), spin: i + 1, tilt: 0.24, sx: 1.16, f: A(2), e: 'i' }, { t: post(170), x: 0.3, z: 0.5 * alt(i), spin: i + 1, f: last ? C(2) : A(3) }]),
    ],
    hit: (i, _n, last) => [fx.ring(6 + i * 3, W.c, 'center', 480), fx.burst(W.c, 'targets'), fx.debris('droplets', 7, 'targets', 2.4), ...(last ? [fx.shake(0.22, 190)] : [])],
  },
  mar_ult_maelstrom: {
    close: false, // đứng trên bục nước, vẫy trái vẫy phải như chỉ huy dàn nhạc, nhịp cuối dang rộng hai tay
    keys: (c) => [
      { t: c.first - 900, sy: 0.94, f: C(0) }, { t: c.first - 480, y: 1.3, sy: 1.04, f: C(1), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(320), y: 1.1, sy: 0.86, tilt: 0.2, f: C(2) }, { t: pre(90), y: 1, sy: 0.82, f: C(2), shake: 0.02 }, { t, y: 2.4, sy: 1.16, sx: 1.16, tilt: -0.2, f: C(3), e: 'o' as Ease }, { t: post(260), y: 2.1, spin: 1, f: C(3) }]
        : [{ t: pre(170), y: 1.3, z: 0.35 * alt(i), tilt: -0.26 * alt(i), f: C(1) }, { t, y: 1.5, z: -0.35 * alt(i), tilt: 0.28 * alt(i), sx: 1.08, f: i % 2 ? C(4) : C(2), e: 'i' as Ease }, { t: post(140), y: 1.4, f: C(3) }]),
    ],
    emit: () => [fx.debris('droplets', 2, 'center', 2, 3), fx.ring(3, W.c, 'center', 300)],
    hit: (i, _n, last) => last
      ? [fx.ring(12, W.c, 'center', 820), fx.ring(6, W.hi, 'center', 560), fx.burst(W.hi, 'targets'), fx.debris('droplets', 30, 'center', 5, 3), fx.shake(0.36, 320)]
      : [fx.ring(5 + i * 2, W.c, 'center', 500), fx.debris('droplets', 8, 'targets', 3), fx.shake(0.12, 120)],
  },
});

// ===================================================================== 10. Aurelia — chậm mà nặng, treo mình trên không

const U = PAL.aurelia_eclipse;
const MOON = 0xd8e2fa;
/** một nhát đại kiếm: kéo kiếm ra sau thật lâu, bổ, kiếm lún xuống */
const cleave = (t: number, i: number, pre: (ms: number) => number, post: (ms: number) => number, y = 0): Key[] => [
  { t: pre(400), x: -0.3, z: -0.35 * alt(i), tilt: -0.14, f: A(0) }, { t: pre(150), x: -0.5, y, z: -0.5 * alt(i), tilt: -0.4, sx: 0.94, sy: 1.1, f: A(1) }, { t: pre(70), x: -0.45, y: y * 1.05, z: -0.5 * alt(i), tilt: -0.42, sy: 1.12, f: A(1) },
  { t, x: 0.45, y: 0, z: 0.2 * alt(i), tilt: 0.46, sx: 1.34, sy: 0.8, f: A(2), e: 'i' }, { t: post(200), x: 0.45, z: 0.2 * alt(i), tilt: 0.4, sx: 1.24, sy: 0.84, f: A(2) }, { t: post(300), x: 0.1, tilt: 0.1, f: A(3) },
];
const AURELIA = kit('aurelia_eclipse', {
  aur_basic: {
    close: true, // hai nhát bổ dài hơi: trăng trước, mặt trời sau
    keys: (c) => [...each(c, (t, i, pre, post) => cleave(t, i, pre, post)), { t: c.last + 380, x: -0.1, f: C(3) }],
    hit: (i, _n, last) => [fx.ring(2, i % 2 ? U.c : MOON), fx.debris('glints', 8), fx.burst(i % 2 ? U.hi : MOON), fx.shake(last ? 0.22 : 0.14, 160)],
  },
  aur_solar_cleave: {
    close: true, // ba đường kiếm: bổ, vớt lên, rồi treo mình trên cao bổ xuống
    keys: (c) => each(c, (t, i, pre, post, last) => last ? cleave(t, i, pre, post, 2.4)
      : i % 2 === 0 ? cleave(t, i, pre, post)
        : [{ t: pre(230), x: 0.2, sy: 0.82, tilt: 0.34, f: A(3) }, { t, x: 0.5, y: 0.8, sy: 1.2, tilt: -0.3, f: C(3), e: 'o' }, { t: post(180), x: 0.4, y: 0.9, tilt: -0.24, f: C(3) }]),
    hit: (i, _n, last) => [fx.slash([0.5, 2, -Math.PI / 2][i % 3], 1.4 + i * 0.3, i % 2 ? MOON : U.hi), ...(last ? [fx.pillar(U.hi), fx.ring(4.4, U.c), fx.shake(0.3, 260)] : [fx.debris('glints', 8), fx.shake(0.14, 130)])],
  },
  aur_eclipse_nova: {
    close: false, // lơ lửng dang kiếm, mỗi nhịp một vành sáng toả ra
    keys: (c) => [
      { t: c.first - 640, sy: 0.92, f: C(0) },
      ...each(c, (t, i, pre, post) => [{ t: pre(300), y: 0.8 + i * 0.3, tilt: -0.1, sx: 0.94, f: C(2) }, { t: pre(60), y: 1 + i * 0.3, sx: 0.88, sy: 1.1, f: C(2) }, { t, y: 1.1 + i * 0.35, sx: 1.2, sy: 1, f: C(3), e: 'o' }, { t: post(260), y: 1 + i * 0.35, f: C(4) }]),
    ],
    emit: () => [fx.motes(2, U.c, 2.5)],
    hit: (i, _n, last) => [fx.ring(8 + i * 2, i % 2 ? MOON : U.c, 'self', 480), fx.burst(i % 2 ? MOON : U.hi, 'targets'), fx.debris('glints', 8, 'targets', 2), fx.shake(last ? 0.22 : 0.12, 150)],
  },
  aurelia_eclipse_surge: {
    close: true, // Hai Vầng Va: nhảy sang trái giáng trăng, nhảy sang phải giáng mặt trời
    keys: (c) => each(c, (t, i, pre, post) => [{ t: pre(460), x: -0.4, z: -1 * alt(i), sy: 0.86, f: A(0) }, { t: pre(160), x: 0.2, y: 2.3, z: -0.8 * alt(i), tilt: -0.4, sy: 1.1, f: A(1), e: 'o' }, { t: pre(80), x: 0.3, y: 2.4, z: -0.7 * alt(i), tilt: -0.42, sy: 1.12, f: A(1) }, { t, x: 1, y: 0, z: 0.4 * alt(i), tilt: 0.5, sx: 1.36, sy: 0.72, f: A(2), e: 'i' }, { t: post(300), x: 1, z: 0.4 * alt(i), tilt: 0.42, sx: 1.2, sy: 0.84, f: A(2) }]),
    hit: (i, _n, last) => [fx.ring(5 + i * 4, i % 2 ? U.c : MOON, 'center', 520), fx.burst(i % 2 ? U.hi : MOON, 'targets'), fx.debris('glints', 10, 'targets', 3), fx.shake(last ? 0.36 : 0.22, last ? 320 : 200)],
  },
  aur_ult_judgement: {
    close: true, // bay lên che mặt trời, đứng lặng trên cao, mỗi nhịp hạ một tầng, nhát cuối bổ dọc cả sân
    keys: (c) => [
      { t: c.first - 1000, sy: 0.86, sx: 1.08, f: C(0), shake: 0.02 }, { t: c.first - 300, y: 4.4, f: C(2), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(460), x: 0, y: 4.6, tilt: -0.1, f: C(3) }, { t: pre(160), x: 0.1, y: 5, tilt: -0.44, sy: 1.14, f: A(1) }, { t: pre(90), x: 0.1, y: 5, tilt: -0.46, sy: 1.16, f: A(1) }, { t, x: 1, y: 0, tilt: 0.56, sx: 1.44, sy: 0.64, f: A(2), e: 'i' as Ease }, { t: t + 300, x: 1, tilt: 0.48, sx: 1.26, sy: 0.78, f: A(2) }, { t: t + 400, x: 0.4, f: A(3) }]
        : [{ t: pre(260), y: 4.4 - i * 0.2, tilt: -0.14, f: C(2) }, { t, y: 4.2 - i * 0.2, z: 0.3 * alt(i), sx: 1.14, tilt: 0.14, f: C(3), e: 'i' as Ease }, { t: post(240), y: 4.4 - i * 0.2, f: C(4) }]),
    ],
    emit: () => [fx.motes(2, U.c, 3.5)],
    hit: (i, _n, last) => last
      ? [fx.pillar(U.hi, 'center'), fx.ring(5, U.hi, 'center'), fx.ring(12, U.c, 'center', 840), fx.sparks(22, U.hi, 'targets'), fx.debris('glints', 30, 'center', 5, 3), fx.shake(0.46, 400)]
      : [fx.burst(i % 2 ? MOON : U.hi, 'targets'), fx.ring(2.4, i % 2 ? MOON : U.c, 'targets'), fx.debris('glints', 8, 'targets', 3), fx.shake(0.14, 130)],
  },
});

// ===================================================================== 11. Soren — đứng im như tượng rồi đâm

const Z = PAL.seraph_glacier;
/** giữ bất động tuyệt đối (không run) tới sát nhịp rồi bung */
const statue = (t: number, pre: (ms: number) => number, hold: number, pose: Partial<Key>): Key[] => [{ ...pose, t: pre(hold) }, { ...pose, t: pre(55) }];
const SOREN = kit('seraph_glacier', {
  ser_basic: {
    close: true, // bước tới sau khiên, đâm qua vai khiên, gạt ngang
    keys: (c) => [
      { t: c.first - 560, x: -0.1, f: G(0) }, { t: c.first - 300, x: -0.2, tilt: 0.08, f: G(1) },
      ...each(c, (t, i, pre, post) => [...statue(t, pre, 230, { x: -0.35, sy: 0.96, f: G(i % 2 ? 2 : 1) }), { t, x: 0.5, sx: 1.22, tilt: i % 2 ? 0.28 : 0.08, f: A(2), e: 'i' }, { t: post(150), x: 0.45, sx: 1.14, tilt: 0.06, f: A(2) }]),
      { t: c.last + 260, x: 0, f: G(2) },
    ],
    hit: (i) => [fx.slash(i % 2 ? -0.4 : 0, 1, Z.hi), fx.debris('shards', 8), fx.sparks(4, Z.hi)],
  },
  ser_shatter_lance: {
    close: false, // ba bước đà, ném thương băng; mỗi lần bước thêm một bước
    shot: { color: Z.hi, size: 0.5, arc: 0.3, flight: 300 },
    keys: (c) => [
      { t: c.first - 640, x: -0.6, f: A(0) },
      ...each(c, (t, i, pre, post) => [...statue(t, (ms) => pre(Math.max(300, ms + 300)), 240, { x: -0.8 + i * 0.35, tilt: -0.34, sx: 0.96, sy: 1.06, f: A(1) }), { t: pre(290), x: 0.1 + i * 0.4, sx: 1.22, tilt: 0.3, f: A(2), e: 'i' }, { t: pre(110), x: 0.1 + i * 0.4, tilt: 0.2, f: A(3) }, { t: post(100), x: i * 0.3, f: A(3) }]),
      { t: c.last + 260, x: 0.4, f: G(2) },
    ],
    hit: (i, _n, last) => [fx.burst(Z.hi), fx.debris('shards', 10 + i * 4), ...(last ? [fx.pillar(Z.hi), fx.ring(3.8, Z.c), fx.shake(0.24, 200)] : [fx.ring(1.6, Z.c)])],
  },
  seraph_glacier_surge: {
    close: false, // Nứt Sông Băng: quỳ cắm kiếm, bất động, mặt đất nứt theo từng nhịp
    keys: (c) => [
      { t: c.first - 700, sy: 1.04, f: A(1) }, { t: c.first - 440, x: 0.2, y: 0.5, tilt: -0.3, sy: 1.1, f: A(1) },
      ...each(c, (t, i, pre, post) => [...statue(t, pre, 260, { x: 0.3, y: i ? 0 : 0.6, sy: i ? 0.82 : 1.08, tilt: i ? 0.3 : -0.32, f: i ? A(2) : A(1) }), { t, x: 0.4, y: 0, sx: 1.2 + i * 0.05, sy: 0.74, tilt: 0.36, f: A(2), e: 'i' }, { t: post(200), x: 0.4, sx: 1.12, sy: 0.8, tilt: 0.32, f: A(2) }]),
      { t: c.last + 330, x: 0.1, f: G(1) },
    ],
    hit: (i, _n, last) => [fx.ring(6 + i * 3, Z.c, 'self', 520), fx.debris('shards', 9, 'targets', 2.8), fx.burst(Z.hi, 'targets'), fx.shake(last ? 0.3 : 0.16, last ? 280 : 160)],
  },
  ser_ult_eternal_winter: {
    close: false, // giơ kiếm đứng giữa bão tuyết, từng nhịp một tầng băng dựng, nhịp cuối vung kiếm cho vỡ tất cả
    keys: (c) => [
      { t: c.first - 980, sy: 0.96, f: G(0) }, { t: c.first - 520, y: 0.5, sy: 1.06, f: C(2), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [...statue(t, pre, 420, { y: 0.3, tilt: -0.3, sy: 1.1, f: A(1) }), { t, x: 1, y: 0, sx: 1.36, sy: 0.84, tilt: 0.34, f: A(2), e: 'i' as Ease }, { t: t + 280, x: 1, sx: 1.2, tilt: 0.26, f: A(2) }, { t: t + 380, x: 0.4, f: G(2) }]
        : [...statue(t, pre, 260, { y: 0.5 + i * 0.1, sy: 1.06, f: C(2) }), { t, y: 0.6 + i * 0.12, sy: 1.14, sx: 1.06, f: C(3), e: 's' as Ease }, { t: post(240), y: 0.6 + i * 0.12, sy: 1.1, f: C(3) }]),
    ],
    emit: () => [fx.debris('shards', 2, 'center', 0.2, 4)],
    hit: (i, _n, last) => last
      ? [fx.ring(12, Z.hi, 'center', 900), fx.burst(Z.hi, 'targets'), fx.sparks(16, Z.hi, 'targets'), fx.debris('shards', 30, 'center', 5, 3), fx.shake(0.42, 360)]
      : [fx.pillar(Z.c), fx.ring(4 + i * 3, Z.c, 'center', 600), fx.debris('shards', 8, 'targets', 3), fx.shake(0.12, 120)],
  },
});

// ===================================================================== 12. Luma — nhảy cóc từng giây, tua ngược

const T = PAL.lumina_chrono;
/** chuỗi tư thế nhảy bậc (như kim giây) từ `from` tới `to` */
const ticks = (from: number, to: number, poses: Partial<Key>[]): Key[] => poses.map((p, i) => ({ ...p, t: from + ((to - from) * i) / Math.max(1, poses.length - 1), e: 's' as Ease }));
const LUMA = kit('lumina_chrono', {
  lum_basic: {
    close: false, // nhích từng nấc, bắn hạt giờ; nhịp sau tua ngược về chỗ cũ rồi bắn lại
    shot: { color: T.hi, size: 0.36, arc: 0.7, flight: 260 },
    keys: (c) => each(c, (t, i, pre, post) => [
      ...ticks(pre(540), pre(290), i % 2 ? [{ x: 0.7, y: 0.5, f: C(4) }, { x: 0.4, y: 0.45, f: C(3) }, { x: 0.1, y: 0.35, f: C(2) }, { x: -0.2, y: 0.3, f: C(1) }] : [{ y: 0.2, f: C(0) }, { x: -0.1, y: 0.3, f: C(1) }, { x: -0.2, y: 0.4, f: C(1) }, { x: -0.3, y: 0.4, f: C(2) }]),
      { t: pre(240), x: 0.6, y: 0.5, tilt: 0.2, f: C(3), e: 's' }, { t, x: 0.7, y: 0.5, f: C(4), e: 's' }, { t: post(140), x: 0.5, y: 0.45, f: C(4), e: 's' },
    ]),
    hit: () => [fx.burst(T.hi), fx.debris('stars', 7), fx.ring(1.3, T.c)],
  },
  lum_starfall_prism: {
    close: false, // Vọng Âm: bay lên theo bậc, hạ trượng; một bóng của giây trước làm lại y hệt
    shot: { color: T.hi, size: 0.5, arc: 0, flight: 420, sky: true, all: true },
    keys: (c) => each(c, (t, i, pre, post) => [
      ...ticks(pre(560), pre(160), [{ y: 0.3, f: C(1) }, { y: 0.8, f: C(2) }, { y: 1.3, f: C(2) }, { y: 1.7, f: C(3) }]),
      { t: pre(60), y: 1.8, tilt: -0.16, f: C(3) }, { t, x: 0.3, y: 1.1, tilt: 0.3, sx: 1.12, a: i ? 0.6 : 1, f: A(2), e: 'i' }, { t: post(200), x: 0.2, y: 1, a: i ? 0.8 : 1, f: A(3) },
    ]),
    emit: () => [fx.debris('stars', 2, 'center', 0.3, 3.4)],
    hit: (i, _n, last) => [fx.burst(T.hi, 'targets'), fx.ring(2 + i * 0.6, T.c, 'targets'), fx.debris('stars', 8, 'targets', 2.5), ...(last ? [fx.shake(0.2, 180)] : [])],
  },
  lumina_chrono_surge: {
    close: false, // Mưa Sao Lệch Giờ: lúc đứng hình, lúc nhảy vụt, không nhịp nào giống nhịp nào
    shot: { color: T.hi, size: 0.42, arc: 0, flight: 260, sky: true, all: true },
    keys: (c) => [
      { t: c.first - 420, y: 0.4, f: C(1) },
      ...each(c, (t, i, pre, post) => [{ t: pre(170), x: -0.5 + i * 0.2, y: 0.8, z: 0.6 * alt(i), f: C(2), e: 's' }, { t, x: 0.3 + i * 0.15, y: 1.1, z: -0.6 * alt(i), tilt: 0.14, f: C(3), e: 's' }, { t: post(220), x: 0.3 + i * 0.15, y: 1.1, z: -0.6 * alt(i), f: C(4), e: 's' }]),
      ...ticks(c.last + 160, c.last + 420, [{ x: 0.6, y: 0.8, f: C(4) }, { x: 0.3, y: 0.5, f: C(3) }, { x: 0.1, y: 0.2, f: C(2) }]),
    ],
    hit: (_i, _n, last) => [fx.burst(T.hi, 'targets'), fx.debris('stars', 7, 'targets', 2.4), ...(last ? [fx.ring(9, T.c, 'center', 620), fx.shake(0.22, 200)] : [fx.ring(2, T.c, 'targets')])],
  },
});

// ===================================================================== 13. Jung — rút kiếm chớp, biến mất, đá gót

const J = PAL.jung_afterglow;
const GOLD = 0xffd76a;
const blink = (t: number, to: Partial<Key>): Key[] => [{ t: t - 60, sx: 0.06, a: 0, f: D(1), e: 'i' }, { ...to, t: t - 46, sx: 0.06, a: 0, e: 's' }];
const JUNG = kit('jung_afterglow', {
  jung_basic: {
    close: true, // cúi thấp lướt tới, rút kiếm một đường, xoay gót đá móc, bổ gót
    keys: (c) => [
      { t: c.first - 560, sx: 1.1, sy: 0.82, tilt: 0.2, f: D(1) }, { t: c.first - 200, sx: 1.2, sy: 0.8, tilt: 0.34, f: D(1) },
      ...each(c, (t, i, pre, post, last) => last && c.n > 1
        ? [{ t: pre(200), x: 0.1, y: 1.3, tilt: -0.3, sy: 1.1, f: D(2) }, { t, x: 0.5, y: 0, sx: 1.3, sy: 0.76, tilt: 0.34, f: A(4), e: 'i' as Ease }, { t: post(200), x: 0.4, sx: 1.1, sy: 0.9, f: A(4) }]
        : i % 2 === 0 ? [{ t: pre(80), x: -0.3, sy: 0.84, f: A(1) }, { t, x: 1.1, sx: 1.4, sy: 0.84, tilt: 0.16, f: A(3), e: 'i' as Ease }, { t: post(80), x: 1.1, sx: 1.2, f: A(3) }]
          : [{ t: pre(160), x: 0.9, spin: 0, y: 0.1, f: D(1) }, { t, x: 0.6, y: 0.5, spin: 1, tilt: -0.2, f: D(2), e: 'l' as Ease }, { t: post(70), x: 0.5, y: 0.3, spin: 1, f: D(3) }]),
      { t: c.last + 330, x: -0.3, f: G(5) },
    ],
    emit: ({ approach }) => (approach > 0 && approach < 1 ? [fx.motes(1, J.c, 0.6)] : []),
    hit: (i, _n, last) => last ? [fx.slash(-Math.PI / 2, 1.6, J.hi), fx.ring(3, GOLD), fx.debris('glints', 10, 'target', 2.5), fx.shake(0.2, 160)] : i % 2 ? [fx.ring(2.2, J.c), fx.debris('embers', 8)] : [fx.slash(0.05, 1.6, J.hi), fx.sparks(10, J.hi), fx.shake(0.1, 90)],
  },
  jung_afterimage: {
    close: true, // chớp mất – hiện: trước mặt, sau lưng, trên đầu; nhát cuối đứng sau lưng tra kiếm
    keys: (c) => [
      { t: c.first - 420, sx: 1.16, sy: 0.82, tilt: 0.3, f: D(1) },
      ...each(c, (t, i, _pre, post, last) => {
        const spot: Partial<Key> = last ? { x: -0.4 } : i % 3 === 0 ? { x: 0.2 } : i % 3 === 1 ? { x: 3, z: 0.6 } : { x: 1.6, y: 1.6 };
        return [...blink(t, spot), last ? { t, x: 3.6, sx: 1.5, sy: 0.84, tilt: 0.1, f: A(3), e: 'i' as Ease } : { t, ...spot, sx: 1.26, tilt: 0.3 * alt(i), f: i % 2 ? A(2) : A(3), e: 'o' as Ease }, { ...spot, ...(last ? { x: 3.6 } : {}), t: post(last ? 280 : 110), f: last ? G(5) : A(4) }];
      }),
    ],
    emit: () => [fx.motes(2, J.c, 0.4)],
    hit: (i, _n, last) => last ? [fx.slash(0.4, 2.2, J.hi), fx.slash(2.4, 2, J.c), fx.ring(3.2, J.c), fx.sparks(18, GOLD), fx.shake(0.26, 210)] : [fx.slash(i % 2 ? 2.4 : 0.75, 1.4, i % 2 ? J.c : J.hi), fx.sparks(7, GOLD)],
  },
  jung_neon_cyclone: {
    close: true, // lốc cước: xoay trên không, mỗi vòng một cú đá vòng cao hơn
    keys: (c) => [
      { t: c.first - 420, sx: 1.12, sy: 0.82, f: D(1) },
      ...each(c, (t, i, pre, post, last) => [{ t: pre(160), x: 0.8, y: 0.5 + i * 0.4, spin: i, tilt: -0.1, f: D(1) }, { t, x: 1.2, y: 0.7 + i * 0.5, spin: i + 1, sx: 1.2, tilt: 0.24 * alt(i), f: i % 2 ? A(2) : D(2), e: 'l' }, { t: post(last ? 180 : 110), x: 1.1, y: last ? 1.8 : 0.8 + i * 0.45, spin: i + 1, f: D(3) }]),
      { t: c.last + 340, x: 0.4, y: 0, sy: 0.84, sx: 1.1, f: A(5) },
    ],
    emit: () => [fx.ring(2.2, J.c, 'self', 260), fx.debris('embers', 2, 'self', 1.2, 1.4)],
    hit: (i, _n, last) => [fx.slash(i * 2.1, 2, last ? J.hi : J.c, 'targets'), fx.ring(7 + i * 2, J.c, 'center', 420), fx.debris('embers', 8, 'targets', 2), fx.shake(0.12 + i * 0.05, 130)],
  },
  jung_afterglow_surge: {
    close: true, // Vệt Đèn Đêm: vụt qua vụt lại như đèn xe, để lại vệt sáng
    keys: (c) => [
      { t: c.first - 460, sx: 1.2, sy: 0.8, tilt: 0.2, f: D(1) },
      ...each(c, (t, i, pre, post, last) => [{ t: pre(110), x: i % 2 ? 3.8 : -0.8, z: 0.9 * alt(i), sx: 1.2, sy: 0.84, f: D(1) }, { t, x: i % 2 ? 0 : 3, z: -0.4 * alt(i), sx: 1.6, sy: 0.82, tilt: i % 2 ? -0.1 : 0.14, f: A(3), e: 'i' }, { t: post(last ? 220 : 80), x: i % 2 ? -0.6 : 3.6, z: -0.6 * alt(i), sx: 1.1, f: last ? G(5) : A(4), e: 'o' }]),
    ],
    emit: () => [fx.motes(2, J.c, 0.3)],
    hit: (i, _n, last) => [fx.slash(0.2 * alt(i), 1.9, i % 2 ? J.c : J.hi, 'targets'), fx.sparks(6, GOLD, 'targets'), ...(last ? [fx.ring(8, J.c, 'center', 520), fx.shake(0.24, 200)] : [])],
  },
  jung_ult_daybreak: {
    close: true, // bay lên cùng mặt trời, năm nhát chớp trên không, rồi bổ gót sấm rền
    keys: (c) => [
      { t: c.first - 900, sx: 1.14, sy: 0.76, tilt: 0.2, f: D(1), shake: 0.04 }, { t: c.first - 480, sx: 0.84, sy: 1.22, y: 0.6, f: D(2), e: 'i' }, { t: c.first - 170, y: 3.4, f: D(2), e: 'o' },
      ...each(c, (t, i, pre, post, last) => last
        ? [{ t: pre(380), x: 0.3, y: 4, spin: 1, tilt: -0.2, f: D(2) }, { t: pre(140), x: 0.4, y: 4.4, spin: 1, tilt: -0.34, sy: 1.14, f: D(2) }, { t, x: 1.4, y: 0, spin: 1, tilt: 0.4, sx: 1.46, sy: 0.64, f: A(4), e: 'i' as Ease }, { t: t + 240, x: 1.4, spin: 1, sx: 1.2, sy: 0.82, f: A(4) }, { t: t + 340, x: 0.4, spin: 1, f: G(5) }]
        : [...blink(t, { x: 1 + 1.1 * alt(i), y: 3.2 + (i % 3) * 0.4, z: 0.5 * alt(i) }), { t, x: 1 - 0.6 * alt(i), y: 3 + (i % 3) * 0.4, z: -0.3 * alt(i), sx: 1.3, tilt: 0.44 * alt(i), f: i % 2 ? A(2) : A(3), e: 'o' as Ease }, { t: post(80), x: 1 - 0.8 * alt(i), y: 3.1 + (i % 3) * 0.4, f: A(4) }]),
    ],
    emit: ({ rel }) => (rel < -460 ? [fx.motes(4, GOLD, 3.6), fx.ring(2.4, J.c, 'self', 300)] : [fx.debris('embers', 2, 'center', 0.4, 4)]),
    hit: (i, _n, last) => last
      ? [fx.pillar(J.hi, 'center'), fx.ring(5, J.hi, 'center'), fx.ring(13, J.c, 'center', 900), fx.sparks(26, GOLD, 'targets'), fx.debris('embers', 34, 'center', 6, 3.2), fx.shake(0.5, 420)]
      : [fx.slash(i * 1.05 + 0.4, 2.2, i % 2 ? J.c : J.hi, 'targets'), fx.sparks(8, J.hi, 'targets'), fx.shake(0.1, 100)],
  },
});

export const HERO_CHOREO: Record<string, SkillChoreo> = {
  ...MIRAN, ...KAREN, ...PARK, ...SE_OK, ...KAI, ...NERIO, ...CORVIN, ...RHEA, ...MARA, ...AURELIA, ...SOREN, ...LUMA, ...JUNG,
};

/**
 * Khung sprite (hàng, cột) của anh hùng khi tung `skillId` tại thời điểm `nowMs`.
 * Trả undefined khi chiêu không có vũ đạo riêng hoặc không có nhịp: bên gọi giữ khung cũ.
 */
export function heroChoreoFrame(skillId: string | undefined, nowMs: number, startMs: number, beats: readonly number[]): { row: number; frame: number } | undefined {
  const ch = skillId ? HERO_CHOREO[skillId] : undefined;
  if (!ch?.frame || !beats.length) return undefined;
  return ch.frame(nowMs, beats.map((b) => startMs + b));
}

/** Tư thế battle2 của anh hùng khi tung `skillId`; `undefined` thì bên gọi giữ khung cũ. */
export function heroChoreoCell(skillId: string | undefined, nowMs: number, startMs: number, beats: readonly number[]): PoseCell | undefined {
  if (!skillId || !beats.length) return undefined;
  return skillCell(skillId, nowMs, beats.map((b) => startMs + b));
}

/** Mọi hiệu ứng pixelfx của một anh hùng, để nạp trước khi vào trận. */
export function heroFxIds(heroId: string): string[] {
  const who = heroShort(heroId);
  if (!who) return [];
  const { spark, burst, ground, swing, heal } = HERO_SIDE[heroId];
  // hiệu ứng riêng trước, lớp phụ dùng chung sau
  return [...Object.keys(FX_HIT).filter((n) => n.startsWith(who + '-')).map((n) => 'astral-heroes/' + n), ...new Set([spark, burst, ground, swing, ...(heal ? [heal] : [])])];
}

/** Chiêu có vũ đạo nhưng chưa có hiệu ứng riêng (để kiểm thử). */
export const choreoWithoutCues = (): string[] => Object.keys(HERO_CHOREO).filter((id) => !CUE_SKILLS.includes(id));

// ===================================================================== kỹ năng hỗ trợ (không có nhịp đánh)

type Gentle = (p: { c: number; hi: number; deb: DebrisStyle }) => ChoreoFx[];
/** Cách "chúc phúc" riêng của từng người. */
const SUPPORT_STYLE: Record<HeroId, Gentle> = {
  gustave_blade: (p) => [fx.ring(2, p.c, 'targets', 520), fx.debris('leaves', 10, 'targets', 2.6, 0.8), fx.ring(6, p.c, 'center', 700)],
  celine_prism: (p) => [fx.ring(1.8, PAINT[0], 'targets', 520), fx.ring(2.4, PAINT[1], 'targets', 640), fx.ring(3, PAINT[2], 'targets', 760), fx.debris(p.deb, 8, 'targets', 2.4, 0.6)],
  bastian_aegis: (p) => [fx.ring(2.6, p.c, 'targets', 620), fx.debris(p.deb, 6, 'targets', 1.6, 0.5), fx.shake(0.14, 150)],
  lyra_frostbow: (p) => [fx.debris(p.deb, 10, 'self', 1.2, 0.9), fx.ring(2, p.hi, 'self', 760), fx.motes(8, p.c, 1.6)],
  kestrel_dune: (p) => [fx.debris(p.deb, 12, 'self', 1.6, 1.4), fx.ring(2.4, p.c, 'targets', 480), fx.ring(1.4, p.hi, 'self', 420)],
  nereus_tide: (p) => [fx.ring(1.6, p.c, 'targets', 700), fx.ring(2.8, p.hi, 'targets', 980), fx.debris(p.deb, 9, 'targets', 2.8, 0.5)],
  corvus_night: (p) => [fx.debris(p.deb, 8, 'self', 1, 0.8), fx.ring(2, p.c, 'self', 620)],
  ignis_valkyrie: (p) => [fx.burst(p.c, 'self'), fx.debris(p.deb, 14, 'self', 3, 0.8), fx.ring(2.6, p.c, 'targets', 520)],
  marina_abyss: (p) => [fx.ring(2.2, p.c, 'targets', 640), fx.ring(2.2, p.hi, 'targets', 860), fx.debris(p.deb, 8, 'targets', 2.2, 0.7)],
  aurelia_eclipse: (p) => [fx.ring(2.6, MOON, 'targets', 620), fx.ring(2.6, p.c, 'targets', 900), fx.debris(p.deb, 10, 'targets', 2.4, 0.6)],
  seraph_glacier: (p) => [fx.ring(2, p.hi, 'targets', 560), fx.debris(p.deb, 10, 'targets', 1.2, 0.4), fx.sparks(5, p.hi, 'targets')],
  lumina_chrono: (p) => [fx.ring(1.4, p.c, 'targets', 360), fx.ring(2.2, p.c, 'targets', 720), fx.ring(3, p.hi, 'targets', 1080), fx.debris(p.deb, 8, 'targets', 2.4, 0.6)],
  jung_afterglow: (p) => [fx.burst(GOLD, 'self'), fx.motes(14, p.c, 3.4), fx.ring(2.2, p.hi, 'self', 420)],
};
/** Chiêu hỗ trợ lớn: thêm vòng giữa sân và cột sáng. */
const BIG_SUPPORT = new Set(['cel_ult_aurora_canvas', 'ner_ult_leviathan_hymn', 'lum_ult_symphony', 'ser_glacier_crown', 'bas_bulwark']);

/** Hiệu ứng khi anh hùng `heroId` tung kỹ năng hỗ trợ `skillId`. */
export function supportCastFx(heroId: string, skillId?: string): ChoreoFx[] {
  const id = (heroId in PAL ? heroId : 'gustave_blade') as HeroId;
  const p = PAL[id];
  playHeroStrike(id);
  const list = SUPPORT_STYLE[id](p);
  return skillId && BIG_SUPPORT.has(skillId) ? [...list, fx.ring(9, p.hi, 'center', 900), fx.pillar(p.hi, 'target'), fx.motes(10, p.c, 3)] : list;
}

/** (giữ tương thích) hiệu ứng hỗ trợ của Miran */
export const SUPPORT_CAST_FX: ChoreoFx[] = SUPPORT_STYLE.gustave_blade(PAL.gustave_blade);
