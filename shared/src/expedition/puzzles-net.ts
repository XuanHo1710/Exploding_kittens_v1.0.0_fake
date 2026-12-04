/** Câu đố xếp và nối trên bàn: tia sáng, bàn đèn, ống xoay, chòm sao. */
import { PuzzleRng, beside, cellVi, levelOf, offBand, type PuzzleRules } from './puzzles-kit';

// ------------------------------------------------------------------ tia sáng

/** Ô: 0 trống, 1 tường, 2 lăng kính (tách tia sang hai bên), 3 gương, 4 tinh thể, 5 nguồn sáng */
export interface LightBeamState {
  w: number; h: number;
  cell: readonly number[];
  emit: readonly { cell: number; dir: number; color: number }[];
  gems: readonly { cell: number; color: number }[];
  mirrors: readonly number[];
  /** 0 = gương "/", 1 = gương "\" */
  rot: readonly number[];
}
/** Hướng sau khi chạm gương. */
const SLASH = [1, 0, 3, 2], BACK = [3, 2, 1, 0];
export interface BeamSegment { from: number; dir: number; color: number }

export function traceBeams(s: LightBeamState): { lit: number[]; segments: BeamSegment[] } {
  const gemAt = new Map(s.gems.map((g, i) => [g.cell, i]));
  const lit = new Set<number>();
  const segments: BeamSegment[] = [];
  for (const e of s.emit) {
    const queue = [{ cell: e.cell, dir: e.dir }];
    const seen = new Set<number>();
    for (let i = 0; i < queue.length; i++) {
      let { cell, dir } = queue[i];
      for (;;) {
        const key = cell * 4 + dir;
        if (seen.has(key)) break;
        seen.add(key);
        const n = beside(s.w, s.h, cell, dir);
        segments.push({ from: cell, dir, color: e.color });
        if (n < 0 || s.cell[n] === 1 || s.cell[n] === 5) break;
        cell = n;
        if (s.cell[n] === 3) dir = (s.rot[s.mirrors.indexOf(n)] ? BACK : SLASH)[dir];
        else if (s.cell[n] === 2) {
          queue.push({ cell, dir: (dir + 1) % 4 }, { cell, dir: (dir + 3) % 4 });
          break;
        } else if (s.cell[n] === 4) {
          const g = gemAt.get(n)!;
          if (s.gems[g].color === e.color) lit.add(g);
        }
      }
    }
  }
  return { lit: [...lit], segments };
}
const beamDone = (s: LightBeamState) => traceBeams(s).lit.length === s.gems.length;

/** Ít lần lật gương nhất; thử mọi cách lật theo số gương tăng dần. */
function beamSolve(s: LightBeamState): number[] | null {
  const n = s.mirrors.length;
  if (beamDone(s)) return [];
  const pick: number[] = [];
  const rot = [...s.rot];
  const attempt = (from: number, left: number): boolean => {
    if (left === 0) return beamDone({ ...s, rot });
    for (let i = from; i <= n - left; i++) {
      rot[i] ^= 1; pick.push(i);
      if (attempt(i + 1, left - 1)) return true;
      rot[i] ^= 1; pick.pop();
    }
    return false;
  };
  for (let k = 1; k <= n; k++) if (attempt(0, k)) return [...pick];
  return null;
}

const BEAM_LEVELS = [
  { w: 7, h: 6, emit: 1, turns: 3, split: 0, decoy: 2, walls: 4, need: 3 },
  { w: 8, h: 6, emit: 1, turns: 4, split: 0, decoy: 2, walls: 5, need: 3 },
  { w: 9, h: 7, emit: 2, turns: 3, split: 0, decoy: 2, walls: 6, need: 4 },
  { w: 9, h: 7, emit: 2, turns: 3, split: 1, decoy: 2, walls: 6, need: 5 },
  { w: 10, h: 7, emit: 2, turns: 4, split: 1, decoy: 2, walls: 7, need: 6 },
] as const;

function growBeam(rng: PuzzleRng, level: number): LightBeamState | null {
  const L = BEAM_LEVELS[level - 1];
  const { w, h } = L;
  const cell: number[] = new Array(w * h).fill(0);
  const straight = new Uint8Array(w * h);
  const emit: LightBeamState['emit'][number][] = [], gems: LightBeamState['gems'][number][] = [];
  const mirrors: number[] = [], rot: number[] = [];
  const clear = (c: number) => c >= 0 && cell[c] === 0;
  /** đi thẳng rồi dừng ở một ô hoàn toàn trống; trả về ô dừng */
  const run = (from: number, dir: number): number => {
    const path: number[] = [];
    for (let c = beside(w, h, from, dir); clear(c); c = beside(w, h, c, dir)) path.push(c);
    const stops = path.map((c, i) => ({ c, i })).filter(({ c, i }) => !straight[c] && i >= 1);
    if (!stops.length) return -1;
    const stop = rng.pick(stops);
    for (const c of path.slice(0, stop.i)) straight[c] = 1;
    return stop.c;
  };
  for (let e = 0; e < L.emit; e++) {
    const side = rng.int(0, 3);
    const start = side === 0 ? rng.int(1, w - 2) : side === 1 ? rng.int(1, h - 2) * w + w - 1 : side === 2 ? (h - 1) * w + rng.int(1, w - 2) : rng.int(1, h - 2) * w;
    const dir = (side + 2) % 4;
    if (!clear(start) || straight[start]) return null;
    cell[start] = 5;
    emit.push({ cell: start, dir, color: e });
    const tips: { cell: number; dir: number; turns: number; split: number }[] = [{ cell: start, dir, turns: L.turns, split: e === 0 ? L.split : 0 }];
    while (tips.length) {
      const tip = tips.pop()!;
      const stop = run(tip.cell, tip.dir);
      if (stop < 0) return null;
      if (tip.turns <= 0) {
        cell[stop] = 4;
        gems.push({ cell: stop, color: e });
      } else if (tip.split > 0 && tip.turns <= L.turns - 1) {
        cell[stop] = 2;
        for (const d of [1, 3]) tips.push({ cell: stop, dir: (tip.dir + d) % 4, turns: 1, split: 0 });
      } else {
        const kind = rng.int(0, 1);
        cell[stop] = 3;
        mirrors.push(stop);
        rot.push(kind);
        tips.push({ cell: stop, dir: (kind ? BACK : SLASH)[tip.dir], turns: tip.turns - 1, split: tip.split });
      }
    }
  }
  const spare = rng.shuffle(cell.flatMap((v, c) => (v === 0 && !straight[c] ? [c] : [])));
  for (const c of spare.slice(0, L.decoy)) { cell[c] = 3; mirrors.push(c); rot.push(rng.int(0, 1)); }
  for (const c of spare.slice(L.decoy, L.decoy + L.walls)) cell[c] = 1;
  const solved: LightBeamState = { w, h, cell, emit, gems, mirrors, rot };
  if (!beamDone(solved)) return null;
  // xoay lệch các gương trên đường tia
  const onPath = mirrors.length - L.decoy;
  const order = rng.shuffle(Array.from({ length: onPath }, (_, i) => i));
  const start = [...rot];
  for (const i of order.slice(0, Math.min(onPath, L.need + 1))) start[i] ^= 1;
  return { ...solved, rot: start };
}

export const LIGHT_BEAM: PuzzleRules<LightBeamState> = {
  kind: 'light_beam',
  nameVi: 'Tia sáng',
  goalVi: (s) => `Xoay gương để thắp ${s.gems.length} tinh thể${s.emit.length > 1 ? ', tinh thể nào nhận tia cùng màu đó' : ''}.`,
  howVi: ['Chọn gương để lật nghiêng sang bên kia.', 'Tia gặp tường thì dừng. Tia đi xuyên qua tinh thể.', 'Lăng kính tách tia thành hai nhánh, sang hai bên.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const need = BEAM_LEVELS[level - 1].need;
    const rng = new PuzzleRng(seed, 40 + level);
    let best: { s: LightBeamState; off: number } | undefined;
    for (let attempt = 0; attempt < 1200; attempt++) {
      // lâu quá không xếp được lăng kính thì lùi về kiểu đề không có lăng kính
      const s = growBeam(rng, attempt < 900 ? level : Math.min(level, 3));
      if (!s || s.mirrors.length > 12) continue;
      const path = beamSolve(s);
      if (!path?.length) continue;
      const off = Math.max(0, need - path.length);
      if (!best || off < best.off) best = { s, off };
      if (off === 0) break;
    }
    return best?.s ?? { w: 3, h: 3, cell: [0, 0, 4, 0, 0, 0, 5, 0, 3], emit: [{ cell: 6, dir: 1, color: 0 }], gems: [{ cell: 2, color: 0 }], mirrors: [8], rot: [1] };
  },
  moveCount: (s) => s.mirrors.length,
  apply: (s, i) => ({ ...s, rot: s.rot.map((v, k) => (k === i ? v ^ 1 : v)) }),
  solved: beamDone,
  solve: beamSolve,
  methodVi: () => 'Đi ngược từ tinh thể: tia phải tới từ hướng nào, vậy gương nào phải hắt nó tới? Có gương chỉ để đánh lừa.',
  focus: (s, i) => [s.mirrors[i]],
  whereVi: (s) => {
    const todo = beamSolve(s) ?? [];
    return `Còn ${todo.length} gương chưa đúng. Một gương nằm ở hàng ${Math.floor(s.mirrors[todo[0]] / s.w) + 1}.`;
  },
  moveVi: (s, i) => `Lật gương ở ${cellVi(s.w, s.mirrors[i])}.`,
};

// ------------------------------------------------------------------ bàn đèn

/** v: 0 = sáng, 1 = tắt, -1 = ô trống */
export interface LightsOutState { w: number; h: number; v: readonly number[] }
const LAMP_LEVELS = [
  { w: 3, h: 3, dead: 0, lo: 4, hi: 5 }, { w: 4, h: 3, dead: 0, lo: 5, hi: 6 }, { w: 4, h: 4, dead: 1, lo: 6, hi: 7 },
  { w: 5, h: 4, dead: 1, lo: 8, hi: 10 }, { w: 5, h: 5, dead: 1, lo: 10, hi: 13 },
] as const;
function lampPress(s: LightsOutState, i: number): LightsOutState | null {
  if (s.v[i] < 0) return null;
  const v = [...s.v];
  for (const c of [i, beside(s.w, s.h, i, 0), beside(s.w, s.h, i, 1), beside(s.w, s.h, i, 2), beside(s.w, s.h, i, 3)]) if (c >= 0 && v[c] >= 0) v[c] ^= 1;
  return { ...s, v };
}
/** Giải hệ phương trình chẵn lẻ, chọn cách ít lần bấm nhất. */
function lampSolve(s: LightsOutState): number[] | null {
  const cells = s.v.flatMap((v, c) => (v >= 0 ? [c] : []));
  const n = cells.length;
  const col = new Map(cells.map((c, i) => [c, i]));
  // mỗi hàng là một mặt nạ bit: n bit ẩn số + 1 bit vế phải (n <= 25)
  const rows = cells.map((c) => {
    let bits = 0;
    for (const k of [c, 0, 1, 2, 3].map((d, i) => (i === 0 ? c : beside(s.w, s.h, c, d)))) { const j = col.get(k); if (j !== undefined) bits |= 1 << j; }
    return { bits, rhs: s.v[c] };
  });
  const pivots: number[] = [];
  let r = 0;
  for (let j = 0; j < n && r < n; j++) {
    const p = rows.findIndex((row, i) => i >= r && (row.bits >> j) & 1);
    if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let i = 0; i < n; i++) if (i !== r && (rows[i].bits >> j) & 1) { rows[i].bits ^= rows[r].bits; rows[i].rhs ^= rows[r].rhs; }
    pivots.push(j);
    r++;
  }
  for (let i = r; i < n; i++) if (rows[i].rhs) return null;
  const free = cells.map((_, j) => j).filter((j) => !pivots.includes(j));
  let best: number[] | null = null;
  for (let mask = 0; mask < 1 << free.length; mask++) {
    const x = new Uint8Array(n);
    free.forEach((j, k) => { x[j] = (mask >> k) & 1; });
    pivots.forEach((j, i) => {
      let v = rows[i].rhs;
      for (const f of free) if ((rows[i].bits >> f) & 1) v ^= x[f];
      x[j] = v;
    });
    const list = cells.filter((_, j) => x[j]);
    if (!best || list.length < best.length) best = list;
  }
  return best;
}

export const LIGHTS_OUT: PuzzleRules<LightsOutState> = {
  kind: 'lights_out',
  nameVi: 'Bàn đèn',
  goalVi: () => 'Thắp sáng mọi ngọn đèn.',
  howVi: ['Bấm một đèn thì đèn đó và bốn đèn kề bên cùng đổi.', 'Đèn đang sáng sẽ tắt, đèn đang tắt sẽ sáng.', 'Bấm hai lần một đèn thì như chưa bấm.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = LAMP_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 50 + level);
    let best: { s: LightsOutState; off: number } | undefined;
    for (let attempt = 0; attempt < 60; attempt++) {
      const cells = rng.shuffle(Array.from({ length: L.w * L.h }, (_, c) => c));
      const v: number[] = new Array(L.w * L.h).fill(0);
      for (const c of cells.slice(0, L.dead)) v[c] = -1;
      let s: LightsOutState = { w: L.w, h: L.h, v };
      for (const c of cells.slice(L.dead, L.dead + rng.int(L.lo, L.hi))) s = lampPress(s, c)!;
      const size = lampSolve(s)!.length;
      if (!size) continue;
      const off = offBand(size, L.lo, L.hi);
      if (!best || off < best.off) best = { s, off };
      if (off === 0) break;
    }
    return best?.s ?? lampPress({ w: 3, h: 3, v: new Array(9).fill(0) }, 4)!;
  },
  moveCount: (s) => s.v.length,
  apply: lampPress,
  solved: (s) => s.v.every((v) => v <= 0),
  solve: lampSolve,
  methodVi: () => 'Xử lý từng hàng từ trên xuống: đèn nào ở hàng trên còn tắt thì bấm đèn ngay dưới nó. Hàng cuối chưa xong thì đổi vài nút ở hàng đầu rồi làm lại.',
  focus: (_s, i) => [i],
  whereVi: (s, i) => `Còn ít nhất ${(lampSolve(s) ?? []).length} lần bấm. Có một nút ở cột ${(i % s.w) + 1}.`,
  moveVi: (s, i) => `Bấm đèn ở ${cellVi(s.w, i)}.`,
};

// ------------------------------------------------------------------ ống xoay

/** mask: bit 1 lên, 2 phải, 4 xuống, 8 trái */
export interface RotatingPathState { w: number; h: number; mask: readonly number[]; goal: readonly number[]; source: number; lamps: readonly number[] }
export const spin = (mask: number): number => ((mask << 1) & 15) | (mask >> 3);
export function poweredCells(s: RotatingPathState): Uint8Array {
  const seen = new Uint8Array(s.w * s.h);
  const queue = [s.source];
  seen[s.source] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (let d = 0; d < 4; d++) {
      if (!(s.mask[queue[i]] & (1 << d))) continue;
      const n = beside(s.w, s.h, queue[i], d);
      if (n < 0 || seen[n] || !(s.mask[n] & (1 << ((d + 2) % 4)))) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  return seen;
}
const pipeDone = (s: RotatingPathState) => { const on = poweredCells(s); return s.lamps.every((c) => on[c]); };
const PIPE_LEVELS = [{ w: 4, h: 3 }, { w: 5, h: 4 }, { w: 5, h: 5 }, { w: 6, h: 5 }, { w: 7, h: 5 }] as const;
function turnsTo(mask: number, goal: number): number {
  let m = mask;
  for (let k = 0; k < 4; k++) { if (m === goal) return k; m = spin(m); }
  return 0;
}

export const ROTATING_PATH: PuzzleRules<RotatingPathState> = {
  kind: 'rotating_path',
  nameVi: 'Ống xoay',
  goalVi: (s) => `Dẫn lửa từ lò tới đủ ${s.lamps.length} ngọn đèn.`,
  howVi: ['Chọn một ống để xoay một phần tư vòng.', 'Hai ống chỉ nối khi miệng ống chạm nhau.', 'Mọi ngọn đèn phải nhận được lửa.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const { w, h } = PIPE_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 60 + level);
    const goal: number[] = new Array(w * h).fill(0);
    const source = Math.floor(h / 2) * w + Math.floor(w / 2);
    const frontier = [source];
    const seen = new Uint8Array(w * h);
    seen[source] = 1;
    while (frontier.length) {
      // trộn đi sâu và đi ngẫu nhiên để có cả ống dài lẫn ngã ba
      const i = rng.chance(0.62) ? frontier.length - 1 : rng.int(0, frontier.length - 1);
      const c = frontier[i];
      const dirs = rng.shuffle([0, 1, 2, 3]).filter((d) => { const n = beside(w, h, c, d); return n >= 0 && !seen[n]; });
      const ways = goal[c].toString(2).replace(/0/g, '').length;
      if (!dirs.length || ways >= 3) { frontier.splice(i, 1); continue; }
      const n = beside(w, h, c, dirs[0]);
      goal[c] |= 1 << dirs[0];
      goal[n] |= 1 << ((dirs[0] + 2) % 4);
      seen[n] = 1;
      frontier.push(n);
    }
    const lamps = goal.flatMap((m, c) => (c !== source && (m === 1 || m === 2 || m === 4 || m === 8) ? [c] : []));
    let s: RotatingPathState = { w, h, mask: goal, goal, source, lamps };
    for (let attempt = 0; attempt < 20; attempt++) {
      const mask = goal.map((m) => { let v = m; for (let k = rng.int(rng.chance(0.85) ? 1 : 0, 3); k > 0; k--) v = spin(v); return v; });
      s = { ...s, mask };
      if (!pipeDone(s)) break;
    }
    if (pipeDone(s)) s = { ...s, mask: goal.map((m, c) => (c === lamps[0] ? spin(m) : m)) };
    return s;
  },
  moveCount: (s) => s.mask.length,
  apply: (s, i) => (s.mask[i] ? { ...s, mask: s.mask.map((m, c) => (c === i ? spin(m) : m)) } : null),
  solved: pipeDone,
  solve(s) {
    const out: number[] = [];
    let cur = s;
    for (let c = 0; c < s.mask.length; c++) {
      for (let k = turnsTo(s.mask[c], s.goal[c]); k > 0; k--) {
        if (pipeDone(cur)) return out;
        cur = ROTATING_PATH.apply(cur, c)!;
        out.push(c);
      }
    }
    return out;
  },
  methodVi: () => 'Bắt đầu từ góc và mép bàn: ống ở đó chỉ có một hai cách nằm cho khỏi chĩa ra ngoài. Rồi lần vào giữa.',
  focus: (_s, i) => [i],
  whereVi: (s, i) => `Có một ống nằm sai ở hàng ${Math.floor(i / s.w) + 1}.`,
  moveVi: (s, i) => `Xoay ống ở ${cellVi(s.w, i)} ${turnsTo(s.mask[i], s.goal[i])} lần.`,
};

// ------------------------------------------------------------------ chòm sao

export interface ConstellationState {
  w: number; h: number;
  stars: readonly { x: number; y: number; need: number }[];
  /** cặp sao nối được */
  edges: readonly (readonly [number, number])[];
  /** số vạch trên mỗi cặp, 0..2 */
  n: readonly number[];
  goal: readonly number[];
}
function crosses(s: ConstellationState, a: number, b: number): boolean {
  const [p, q] = s.edges[a].map((i) => s.stars[i]), [u, v] = s.edges[b].map((i) => s.stars[i]);
  const flatA = p.y === q.y, flatB = u.y === v.y;
  if (flatA === flatB) return false;
  const [f0, f1, v0, v1] = flatA ? [p, q, u, v] : [u, v, p, q];
  const x = v0.x, y = f0.y;
  return x > Math.min(f0.x, f1.x) && x < Math.max(f0.x, f1.x) && y > Math.min(v0.y, v1.y) && y < Math.max(v0.y, v1.y);
}
export function starDegrees(s: Pick<ConstellationState, 'stars' | 'edges' | 'n'>): number[] {
  const deg: number[] = new Array(s.stars.length).fill(0);
  s.edges.forEach(([a, b], i) => { deg[a] += s.n[i]; deg[b] += s.n[i]; });
  return deg;
}
export function linkedStars(s: Pick<ConstellationState, 'stars' | 'edges' | 'n'>): number {
  const seen = new Set([0]);
  for (let grew = true; grew;) {
    grew = false;
    s.edges.forEach(([a, b], i) => { if (s.n[i] && seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grew = true; } });
  }
  return seen.size;
}
const STAR_LEVELS = [
  { w: 7, h: 5, stars: 6, extra: 1 }, { w: 8, h: 5, stars: 8, extra: 2 }, { w: 9, h: 6, stars: 11, extra: 3 }, { w: 10, h: 7, stars: 14, extra: 4 }, { w: 11, h: 7, stars: 17, extra: 5 },
] as const;

function growStars(rng: PuzzleRng, level: number): ConstellationState | null {
  const L = STAR_LEVELS[level - 1];
  const at = new Map<number, number>();
  const line = new Uint8Array(L.w * L.h);
  const stars = [{ x: rng.int(1, L.w - 2), y: rng.int(1, L.h - 2), need: 0 }];
  at.set(stars[0].y * L.w + stars[0].x, 0);
  const tree: [number, number][] = [];
  for (let tries = 0; stars.length < L.stars && tries < 400; tries++) {
    const i = rng.int(0, stars.length - 1), d = rng.int(0, 3), len = rng.int(2, 4);
    const path: number[] = [];
    let c = stars[i].y * L.w + stars[i].x;
    for (let k = 0; k < len; k++) { c = beside(L.w, L.h, c, d); if (c < 0) break; path.push(c); }
    if (path.length < len || path.some((p) => at.has(p) || line[p])) continue;
    const end = path[len - 1];
    // không đặt hai sao sát cạnh nhau, dễ nhìn hơn
    if ([0, 1, 2, 3].some((e) => at.has(beside(L.w, L.h, end, e)))) continue;
    for (const p of path.slice(0, -1)) line[p] = 1;
    at.set(end, stars.length);
    tree.push([i, stars.length]);
    stars.push({ x: end % L.w, y: Math.floor(end / L.w), need: 0 });
  }
  if (stars.length < L.stars) return null;
  const edges: [number, number][] = [];
  stars.forEach((s, i) => {
    for (const d of [1, 2]) {
      for (let c = beside(L.w, L.h, s.y * L.w + s.x, d); c >= 0; c = beside(L.w, L.h, c, d)) {
        const j = at.get(c);
        if (j !== undefined) { edges.push([i, j]); break; }
      }
    }
  });
  const goal: number[] = new Array(edges.length).fill(0);
  const s: ConstellationState = { w: L.w, h: L.h, stars, edges, n: goal, goal };
  const same = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]) => (a === c && b === d) || (a === d && b === c);
  for (const t of tree) {
    const k = edges.findIndex((e) => same(e, t));
    if (k < 0) return null; // có sao mới chen giữa hai sao cũ
    goal[k] = rng.int(1, 2);
  }
  let extra = L.extra;
  for (const k of rng.shuffle(edges.map((_, i) => i))) {
    if (!extra || goal[k] || edges.some((_, j) => goal[j] && crosses(s, k, j))) continue;
    goal[k] = rng.int(1, 2);
    extra--;
  }
  const deg = starDegrees({ stars, edges, n: goal });
  return { ...s, stars: stars.map((st, i) => ({ ...st, need: deg[i] })), n: new Array(edges.length).fill(0) };
}
/** Đếm số lời giải (dừng ở 2) để chọn đề chỉ có một đáp án. */
function countStarAnswers(s: ConstellationState): number {
  const n: number[] = new Array(s.edges.length).fill(0);
  const left = s.stars.map((st) => st.need);
  const lastOf = s.stars.map((_, i) => s.edges.reduce((m, [a, b], k) => (a === i || b === i ? k : m), -1));
  const hits = s.edges.map((_, a) => s.edges.flatMap((__, b) => (b < a && crosses(s, a, b) ? [b] : [])));
  let found = 0, nodes = 0;
  const go = (k: number): void => {
    if (found >= 2 || ++nodes > 30_000) return;
    if (k === s.edges.length) { if (left.every((v) => v === 0) && linkedStars({ ...s, n }) === s.stars.length) found++; return; }
    const [a, b] = s.edges[k];
    for (let v = 0; v <= 2; v++) {
      if (v > left[a] || v > left[b]) break;
      if (v && hits[k].some((j) => n[j])) break;
      n[k] = v; left[a] -= v; left[b] -= v;
      if (!((lastOf[a] === k && left[a]) || (lastOf[b] === k && left[b]))) go(k + 1);
      left[a] += v; left[b] += v; n[k] = 0;
    }
  };
  go(0);
  return found;
}

export const CONSTELLATION: PuzzleRules<ConstellationState> = {
  kind: 'constellation',
  nameVi: 'Chòm sao',
  goalVi: () => 'Nối các sao thành một chòm liền nhau, sao nào đủ số vạch của sao đó.',
  howVi: ['Con số trên sao là số vạch phải chạm vào nó.', 'Giữa hai sao có thể nối 1 hoặc 2 vạch. Bấm để đổi 0, 1, 2.', 'Vạch không được cắt nhau. Mọi sao phải nối liền thành một chòm.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const rng = new PuzzleRng(seed, 70 + level);
    let best: ConstellationState | undefined;
    for (let attempt = 0; attempt < 120; attempt++) {
      const s = growStars(rng, level);
      if (!s) continue;
      best ??= s;
      if (attempt > 60 || countStarAnswers(s) === 1) return s;
    }
    return best ?? { w: 4, h: 3, stars: [{ x: 0, y: 1, need: 1 }, { x: 3, y: 1, need: 1 }], edges: [[0, 1]], n: [0], goal: [1] };
  },
  moveCount: (s) => s.edges.length,
  apply(s, k) {
    if (s.n[k] === 0 && s.edges.some((_, j) => s.n[j] && crosses(s, k, j))) return null;
    return { ...s, n: s.n.map((v, i) => (i === k ? (v + 1) % 3 : v)) };
  },
  solved(s) {
    const deg = starDegrees(s);
    return s.stars.every((st, i) => st.need === deg[i]) && linkedStars(s) === s.stars.length;
  },
  solve(s) {
    if (CONSTELLATION.solved(s)) return [];
    const order = s.edges.map((_, i) => i).sort((a, b) => Number(s.goal[a] > 0) - Number(s.goal[b] > 0));
    return order.flatMap((k) => new Array((s.goal[k] - s.n[k] + 3) % 3).fill(k));
  },
  methodVi: () => 'Bắt đầu từ sao ở góc có số lớn: ít hướng nối mà cần nhiều vạch thì gần như chỉ có một cách. Coi chừng tách thành hai chòm rời.',
  focus: (s, k) => [...s.edges[k]],
  whereVi: (s, k) => {
    const [a] = s.edges[k];
    return `Nhìn ngôi sao số ${s.stars[a].need} ở hàng ${s.stars[a].y + 1}, cột ${s.stars[a].x + 1}.`;
  },
  moveVi: (s, k) => {
    const [a, b] = s.edges[k].map((i) => s.stars[i]);
    return `Giữa sao hàng ${a.y + 1} cột ${a.x + 1} và sao hàng ${b.y + 1} cột ${b.x + 1}: ${s.goal[k] ? `nối ${s.goal[k]} vạch` : 'bỏ vạch'}.`;
  },
};
