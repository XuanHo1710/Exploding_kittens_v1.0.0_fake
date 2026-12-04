/**
 * Bộ máy vũ đạo của địch: khoá hình → tư thế, khung sprite và lịch phát hiệu ứng.
 * Mọi mốc tính từ các nhịp đánh thật (`beatT`), nên đổi nhịp hay đổi số nhịp thì vũ đạo tự co giãn theo.
 *
 *   w     0 = đứng ở nhà, 1 = áp sát mục tiêu, > 1 = xuyên qua, < 0 = lùi
 *   x y z tiến thêm, độ cao, chiều sâu (đơn vị thế giới)   tilt  + chúi về phía mục tiêu, − ngả ra sau
 *   spin  số vòng xoay (cộng dồn)   a  độ hiện hình   s  cỡ   c  [hàng, khung đầu, khung cuối]
 */

import { POSE_ROWS_BOSS, POSE_ROWS_FOE, type BossPose, type EnemyChoreo, type FoeChoreoTime, type FoeClone, type FoePose, type FxAnchor, type FxCue, type PoseCell } from './battle-contracts';
import { accentsOf } from './foe-choreo-accents';
import { BASE_FX, FOE_FX, type AnyFx, type BaseFx, type FoeFx } from './foe-choreo-fx';

export type Tint = 'verdant' | 'frost' | 'solar' | 'tide' | 'pyre' | 'astral';

/** Ảnh hiệu ứng vẽ theo cỡ sprite, nên phát nhỏ lại cho vừa thế giới trận. */
export const FOE_FX_SCALE = 0.42;

/** i = tăng tốc, o = hãm lại, l = đều, s = nhảy bậc, m = mượt hai đầu, b = quá đà rồi về */
type Ease = 'i' | 'o' | 'l' | 's' | 'm' | 'b';
export type Cut<P extends string> = readonly [pose: P, from: number, to?: number];

export interface Key<P extends string = string> {
  t: number;
  w?: number; x?: number; y?: number; z?: number;
  tilt?: number; sx?: number; sy?: number; spin?: number; a?: number; s?: number; shake?: number;
  c?: Cut<P>; e?: Ease;
}

export interface Cx {
  b: readonly number[]; first: number; last: number; n: number;
  /** nhịp i gần nhất (không vượt mảng) */
  at(i: number): number;
}
export type Score<P extends string> = (c: Cx) => Key<P>[];

export interface Timed { t: number; hit?: number; cue: FxCue }
export interface FxOpts { scale?: number; dx?: number; dz?: number; height?: number; rate?: number; flip?: boolean; priority?: 0 | 1 | 2; loopMs?: number; tint?: Tint }

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const EASE: Record<Ease, (k: number) => number> = {
  i: (k) => k * k * k, o: (k) => 1 - (1 - k) ** 3, l: (k) => k, s: (k) => (k >= 1 ? 1 : 0), m: (k) => k * k * (3 - 2 * k),
  b: (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,
};
const BOSS_ROW = new Map<string, number>(POSE_ROWS_BOSS.map((n, i) => [n, i]));
const FOE_ROW = new Map<string, number>(POSE_ROWS_FOE.map((n, i) => [n, i]));

/** Duyệt từng nhịp; `pre` / `post` tự co lại khi nhịp sát nhau để các khoá không giẫm lên nhau. */
export function each<P extends string>(c: Cx, fn: (t: number, i: number, pre: (ms: number) => number, post: (ms: number) => number, last: boolean) => Key<P>[]): Key<P>[] {
  return c.b.flatMap((t, i) => {
    const before = i ? t - c.b[i - 1] : Infinity;
    const after = i < c.n - 1 ? c.b[i + 1] - t : Infinity;
    return fn(t, i, (ms) => t - Math.min(ms, before * 0.56), (ms) => t + Math.min(ms, after * 0.38), i === c.n - 1);
  });
}
export const alt = (i: number) => (i % 2 ? -1 : 1);

export function context(beatT: readonly number[]): Cx {
  const n = beatT.length;
  return { b: beatT, first: beatT[0], last: beatT[n - 1], n, at: (i) => beatT[clamp(i, 0, n - 1)] };
}

const row = (fx: AnyFx): readonly [number, number, number, number?] => (fx in FOE_FX ? FOE_FX[fx as FoeFx] : BASE_FX[fx as BaseFx]);

/** Lịch hiệu ứng của một đòn. */
export class Sheet {
  readonly list: Timed[] = [];
  constructor(readonly c: Cx) {}
  private push(t: number, hit: number | undefined, fx: AnyFx, at: FxAnchor, o: FxOpts = {}): this {
    const own = fx in FOE_FX, flags = row(fx)[2];
    const centred = at === 'ground_center' || at === 'sky_target';
    this.list.push({ t, hit, cue: {
      fx: own ? `astral-bosses/${fx}` : o.tint ? `${fx}@${o.tint}` : fx, at, scale: (own ? FOE_FX_SCALE : BASE_FX[fx as BaseFx][3]) * (o.scale ?? 1),
      ...(flags & 1 ? { flat: true } : {}),
      // neo giữa sân không biết hướng đòn: địch luôn đánh sang trái nên lật tay
      ...((flags & 2) !== 0 && centred !== Boolean(o.flip) ? { flip: true } : {}),
      ...(o.dx ? { dx: o.dx } : {}), ...(o.dz ? { dz: o.dz } : {}), ...(o.height !== undefined ? { height: o.height } : {}),
      ...(o.rate ? { rate: o.rate } : {}), ...(o.loopMs ? { loopMs: o.loopMs } : {}), priority: o.priority ?? 1,
    } });
    return this;
  }
  /** phát sao cho cú chạm của hiệu ứng rơi đúng nhịp thứ `i` (+ `late` ms) */
  hit(i: number, fx: AnyFx, at: FxAnchor = 'target', o: FxOpts = {}, late = 0): this {
    const T = this.c.at(i) + late;
    this.push(T - row(fx)[0] / (o.rate ?? 1), T, fx, at, o);
    if (fx in FOE_FX) for (const [id, scale, tint] of accentsOf(fx as FoeFx)) {
      this.push(T - row(id)[0], T, id, at, { ...o, scale: (scale ?? 1) * Math.min(1.25, o.scale ?? 1), tint, rate: undefined, loopMs: undefined, priority: 0 });
    }
    return this;
  }
  /** mọi nhịp (hoặc những nhịp `pick` chọn) */
  all(fx: AnyFx | ((i: number) => AnyFx), at: FxAnchor = 'target', o: FxOpts | ((i: number) => FxOpts) = {}, pick: (i: number, n: number) => boolean = () => true): this {
    for (let i = 0; i < this.c.n; i++) if (pick(i, this.c.n)) this.hit(i, typeof fx === 'function' ? fx(i) : fx, at, typeof o === 'function' ? o(i) : o);
    return this;
  }
  /** phát tại một mốc */
  at(t: number, fx: AnyFx, at: FxAnchor = 'actor', o: FxOpts = {}): this { return this.push(t, undefined, fx, at, o); }
  /** vòng báo đòn khép lại đúng nhịp đầu, không bao giờ bị bỏ khi quá tải */
  warn(fx: FoeFx, at: FxAnchor = 'ground_target', scale = 0.8): this { return this.hit(0, fx, at, { scale, priority: 2 }); }
}

export interface Move<P extends string> {
  keys: Score<P>;
  fx?: (s: Sheet, c: Cx) => unknown;
  camera?: EnemyChoreo['camera'];
  dim?: number;
  clones?: (k: { now: number; c: Cx; alpha: (from: number, to: number, fade?: number) => number; cell: (pose: P, frame: number) => PoseCell }) => FoeClone[];
  /** đòn dài quá nhịp cuối: giữ tư thế thêm (ms) */
  hold?: number;
}

/** Mọi hiệu ứng một đòn có thể phát (để nạp trước). Đo bằng cách chạy lịch với hai kiểu nhịp. */
function idsOf(fx: Move<string>['fx']): readonly string[] {
  if (!fx) return [];
  const out = new Set<string>();
  for (const beats of [[600], [400, 700, 1000, 1300, 1600, 1900]]) {
    const s = new Sheet(context(beats));
    fx(s, s.c);
    for (const q of s.list) out.add(q.cue.fx);
  }
  return [...out];
}
/** Kho tra: vũ đạo → hiệu ứng nó dùng. */
export const CHOREO_FX = new WeakMap<EnemyChoreo, readonly string[]>();
const CHOREO_SHEET = new WeakMap<EnemyChoreo, (s: Sheet, c: Cx) => unknown>();

/** Hiệu ứng nổ của một vùng nguy hiểm: phát trước lúc nổ `hitMs` thì cú chạm rơi đúng lúc nổ. */
export interface HazardFx { fx: string; scale: number; hitMs: number; flat?: boolean }
export interface HazardPair { warn?: HazardFx; hit?: HazardFx }

/** Hiệu ứng riêng của đòn ở nhịp `beat` (trên `count` nhịp), để đặt vào đúng chỗ vùng nguy hiểm. */
export function hazardOf(c: EnemyChoreo, beat: number, count: number): HazardPair | undefined {
  const fx = CHOREO_SHEET.get(c);
  if (!fx) return undefined;
  const n = Math.max(1, count), beats = Array.from({ length: n }, (_, i) => 10_000 + i * 500);
  const s = new Sheet(context(beats));
  fx(s, s.c);
  const want = beats[Math.max(0, Math.min(n - 1, beat))];
  const pack = (q: Timed | undefined, k = 1): HazardFx | undefined => q && {
    fx: q.cue.fx, scale: (q.cue.scale ?? 1) * k, hitMs: Math.round((q.hit ?? q.t) - q.t), ...(q.cue.flat ? { flat: true } : {}),
  };
  const at = (T: number, floor: number): HazardFx | undefined => {
    const list = s.list.filter((q) => q.hit === T && (q.cue.priority ?? 1) === floor && (floor || q.cue.fx.startsWith('astral-bosses/')));
    // hiệu ứng trùm cả sân thì thu nhỏ khi đặt vào một vùng
    return pack(list.find((q) => q.cue.at === 'target' || q.cue.at === 'targets' || q.cue.at === 'ground_target')) ?? pack(list.find((q) => q.cue.at === 'ground_center'), 0.6);
  };
  // nhịp không có hiệu ứng đặt được (nhịp nhử, đòn bắn từ người) thì mượn nhịp gần nhất
  const near = [...beats].sort((p, q) => Math.abs(p - want) - Math.abs(q - want));
  let hit: HazardFx | undefined;
  for (const floor of [1, 0]) for (const T of near) hit ??= at(T, floor);
  const ring = s.list.find((q) => q.cue.priority === 2);
  const warn = ring && { fx: ring.cue.fx, scale: FOE_FX_SCALE * 0.8, hitMs: ring.hit ? Math.round(ring.hit - ring.t) : 0, ...(ring.cue.flat ? { flat: true } : {}) };
  return warn || hit ? { warn: warn || undefined, hit } : undefined;
}

function build<P extends string>(m: Move<P>, rows: ReadonlyMap<string, number>): EnemyChoreo {
  let sig = '';
  let keys: Key<P>[] = [];
  let cx: Cx = context([0]);
  const ready = (beatT: readonly number[]) => {
    const id = beatT.join();
    if (id === sig) return;
    sig = id;
    cx = context(beatT);
    const close = cx.last + 480 + (m.hold ?? 0);
    const body = m.keys(cx).filter((k) => k.t < close);
    const open: Key<P> = { t: Math.min(cx.first - 900, (body[0]?.t ?? cx.first) - 120) };
    let turns = 0;
    keys = [open, ...body.sort((p, q) => p.t - q.t), { t: close, e: 'm' } as Key<P>].map((k) => { turns = k.spin ?? Math.round(turns); return { ...k, spin: turns }; });
  };
  const span = (now: number) => {
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= now) i++;
    const p = keys[i], q = keys[Math.min(keys.length - 1, i + 1)];
    return { p, q, u: q.t > p.t ? clamp((now - p.t) / (q.t - p.t)) : 0, i };
  };
  const toCell = (pose: P, frame: number): PoseCell => ({ sheet: 'battle2', row: rows.get(pose) ?? 0, frame: clamp(Math.floor(frame), 0, 5) });
  const queues = new Map<string, { list: Timed[]; i: number }>();

  const out: EnemyChoreo = {
    camera: m.camera, dim: m.dim,
    pose(t: FoeChoreoTime) {
      ready(t.beatT);
      const { p, q, u } = span(t.now);
      const k = EASE[q.e ?? 'm'](u);
      const mix = (a: number | undefined, b: number | undefined, d: number) => (a ?? d) + ((b ?? d) - (a ?? d)) * k;
      const tremble = p.shake ? Math.sin(t.now / 21) * p.shake : 0;
      return {
        sx: Math.max(0.05, mix(p.sx, q.sx, 1)), sy: Math.max(0.05, mix(p.sy, q.sy, 1)), lift: Math.max(0, mix(p.y, q.y, 0)),
        tilt: -t.dir * (mix(p.tilt, q.tilt, 0) + tremble), push: mix(p.x, q.x, 0), side: mix(p.z, q.z, 0), spin: mix(p.spin, q.spin, 0),
        alpha: clamp(mix(p.a, q.a, 1)), scale: mix(p.s, q.s, 1), toward: mix(p.w, q.w, 0),
      };
    },
    cell(t: FoeChoreoTime) {
      ready(t.beatT);
      const { p, u, i } = span(t.now);
      if (i >= keys.length - 1) return undefined;
      let c = p.c, k = u;
      // khoá không ghi khung thì giữ khung cuối của khoá trước
      for (let j = i; !c && j > 0; j--) { c = keys[j - 1].c; k = 1; }
      if (!c) return undefined;
      const to = c[2] ?? c[1], n = Math.abs(to - c[1]) + 1;
      return toCell(c[0], c[1] + Math.sign(to - c[1]) * Math.min(n - 1, Math.floor(k * n)));
    },
  };
  if (m.fx) {
    const fx = m.fx;
    CHOREO_FX.set(out, idsOf(fx as Move<string>['fx']));
    CHOREO_SHEET.set(out, fx);
    out.emit = (t: FoeChoreoTime) => {
      const id = `${t.beatT.join()}`;
      let q = queues.get(id);
      if (!q) {
        const s = new Sheet(context(t.beatT));
        fx(s, s.c);
        q = { list: s.list.sort((a, b) => a.t - b.t), i: 0 };
        queues.set(id, q);
        if (queues.size > 8) queues.delete(queues.keys().next().value as string);
      }
      const due: FxCue[] = [];
      while (q.i < q.list.length && q.list[q.i].t <= t.now + 70) {
        const { t: T, hit, cue } = q.list[q.i++];
        // trễ giờ mở màn thì phát nhanh hơn để cú chạm vẫn rơi đúng nhịp
        if (hit !== undefined && T < t.now) {
          const left = hit - t.now, need = (hit - T) * (cue.rate ?? 1);
          if (left < 40) { if (left > -120) due.push({ ...cue, rate: 3 }); continue; }
          due.push({ ...cue, rate: Math.min(3, Math.max(cue.rate ?? 1, need / left)) });
        } else due.push({ ...cue, delayMs: Math.max(0, Math.round(T - t.now)) });
      }
      return due;
    };
  }
  if (m.clones) {
    const clones = m.clones;
    out.clones = (t: FoeChoreoTime) => {
      ready(t.beatT);
      const c = cx;
      return clones({ now: t.now, c, cell: toCell, alpha: (from, to, fade = 140) => clamp((t.now - from) / fade) * clamp((to - t.now) / fade) });
    };
  }
  return out;
}

export const lord = (m: Move<BossPose>): EnemyChoreo => build(m, BOSS_ROW);
export const foe = (m: Move<FoePose>): EnemyChoreo => build(m, FOE_ROW);
