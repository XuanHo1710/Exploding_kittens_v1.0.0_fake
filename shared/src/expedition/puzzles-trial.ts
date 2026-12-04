/**
 * Ba loại câu đố mới (đợt 013): công tắc pha lê (đi trên bàn), xoay tượng (bấm), khối rune lăn (lăn bằng phím).
 * Cùng hạt giống và mức thì luôn ra cùng đề; đề nào cũng có lời giải; máy chủ phát lại được từng nước.
 */
import { DIR_VI, PuzzleRng, beside, bfsAll, bfsSolve, cellVi, levelOf, offBand, type PuzzleRules } from './puzzles-kit';
import type { PuzzleKind } from './zone-types';

/** Các loại mới, chưa có trong `PuzzleKind` của zone-types (điều phối sẽ nối thêm vào đó). */
export const TRIAL_PUZZLE_KINDS = ['crystal_switch', 'statue_gaze', 'rune_cube'] as const;
export type TrialPuzzleKind = (typeof TRIAL_PUZZLE_KINDS)[number];
/** Mọi loại câu đố có luật. Khi `PuzzleKind` đã gồm các loại mới thì kiểu này trùng với nó. */
export type AnyPuzzleKind = PuzzleKind | TrialPuzzleKind;

// ------------------------------------------------------------------ công tắc pha lê

/** Ô của bàn pha lê. */
export const CRYSTAL = { floor: 0, rock: 1, red: 2, blue: 3, orb: 4 } as const;
export interface CrystalSwitchState {
  w: number; h: number;
  /** xem `CRYSTAL` */
  cell: readonly number[];
  /** 0 = cột đỏ đang dựng (chặn), cột xanh hạ; 1 = ngược lại */
  up: number;
  player: number;
  exit: number;
}
const CRYSTAL_LEVELS = [
  { w: 6, h: 5, rocks: 3, pillars: 7, orbs: 1, toggles: 1, lo: 8, hi: 12 },
  { w: 7, h: 5, rocks: 4, pillars: 9, orbs: 2, toggles: 2, lo: 11, hi: 16 },
  { w: 7, h: 6, rocks: 5, pillars: 11, orbs: 2, toggles: 2, lo: 14, hi: 20 },
  { w: 8, h: 6, rocks: 6, pillars: 13, orbs: 2, toggles: 3, lo: 18, hi: 26 },
  { w: 9, h: 7, rocks: 8, pillars: 17, orbs: 3, toggles: 3, lo: 22, hi: 32 },
] as const;

/** Cột ở ô này đang dựng (chặn lối)? */
export const crystalRaised = (s: Pick<CrystalSwitchState, 'cell' | 'up'>, c: number): boolean =>
  (s.cell[c] === CRYSTAL.red && s.up === 0) || (s.cell[c] === CRYSTAL.blue && s.up === 1);
const crystalOpen = (s: CrystalSwitchState, c: number): boolean => c >= 0 && s.cell[c] !== CRYSTAL.rock && !crystalRaised(s, c);

function crystalStep(s: CrystalSwitchState, dir: number): CrystalSwitchState | null {
  if (s.player === s.exit) return null;
  const to = beside(s.w, s.h, s.player, dir);
  if (!crystalOpen(s, to)) return null;
  return { ...s, player: to, up: s.cell[to] === CRYSTAL.orb ? 1 - s.up : s.up };
}
const crystalKey = (s: CrystalSwitchState) => s.player * 2 + s.up;
const crystalSolve = (s: CrystalSwitchState) => bfsSolve(s, { key: crystalKey, moves: 4, apply: crystalStep, done: (q) => q.player === q.exit, cap: 4000 });

/** Từ chỗ đứng: số bước ít nhất và số lần giẫm cầu ít nhất (trong các đường ngắn nhất) tới từng ô. */
function crystalReach(s: CrystalSwitchState): { depth: Int16Array; toggles: Int16Array } {
  const n = s.w * s.h;
  const depth = new Int16Array(n * 2).fill(-1), toggles = new Int16Array(n * 2).fill(99);
  const queue = [crystalKey(s)];
  depth[queue[0]] = 0;
  toggles[queue[0]] = 0;
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i], player = k >> 1, up = k & 1;
    for (let d = 0; d < 4; d++) {
      const next = crystalStep({ ...s, player, up, exit: -1 }, d);
      if (!next) continue;
      const nk = crystalKey(next), t = toggles[k] + (next.up !== up ? 1 : 0);
      if (depth[nk] < 0) { depth[nk] = depth[k] + 1; toggles[nk] = t; queue.push(nk); } else if (depth[nk] === depth[k] + 1 && t < toggles[nk]) toggles[nk] = t;
    }
  }
  return { depth, toggles };
}

export const CRYSTAL_SWITCH: PuzzleRules<CrystalSwitchState> = {
  kind: 'crystal_switch',
  nameVi: 'Công tắc pha lê',
  goalVi: () => 'Tới được cửa sáng. Cột đỏ và cột xanh thay nhau chặn lối.',
  howVi: ['Cột đang dựng thì chặn đường, cột đã hạ thì đi qua được.', 'Giẫm lên quả cầu pha lê thì cột đỏ và cột xanh đổi chỗ: cột dựng thì hạ, cột hạ thì dựng.', 'Đi vào ngõ cụt thì lùi lại, không mất gì.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = CRYSTAL_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 130 + level);
    const n = L.w * L.h;
    let best: { s: CrystalSwitchState; score: number } | undefined;
    for (let attempt = 0; attempt < 160 && !(best && best.score === 0); attempt++) {
      const cell = new Array<number>(n).fill(CRYSTAL.floor);
      const spots = rng.shuffle(Array.from({ length: n }, (_, i) => i));
      let k = 0;
      for (let i = 0; i < L.rocks; i++) cell[spots[k++]] = CRYSTAL.rock;
      for (let i = 0; i < L.pillars; i++) cell[spots[k++]] = i % 2 ? CRYSTAL.blue : CRYSTAL.red;
      for (let i = 0; i < L.orbs; i++) cell[spots[k++]] = CRYSTAL.orb;
      const player = spots[k++];
      const base: CrystalSwitchState = { w: L.w, h: L.h, cell, up: 0, player, exit: -1 };
      const { depth, toggles } = crystalReach(base);
      for (let c = 0; c < n; c++) {
        if (cell[c] !== CRYSTAL.floor || c === player) continue;
        const pick = [0, 1].filter((u) => depth[c * 2 + u] >= 0).sort((a, b) => depth[c * 2 + a] - depth[c * 2 + b] || toggles[c * 2 + a] - toggles[c * 2 + b])[0];
        if (pick === undefined) continue;
        const d = depth[c * 2 + pick], t = depth[c * 2 + 1 - pick] === d ? Math.min(toggles[c * 2], toggles[c * 2 + 1]) : toggles[c * 2 + pick];
        // số cột phải đi qua ít nhất cũng làm đề hay hơn: cửa nằm sau cột thì phải đổi màu
        const score = offBand(d, L.lo, L.hi) * 2 + Math.max(0, L.toggles - t) * 6 + (d < 3 ? 50 : 0);
        if (!best || score < best.score) best = { s: { ...base, exit: c }, score };
      }
    }
    return best?.s ?? { w: 4, h: 3, cell: [0, 0, 2, 0, 4, 1, 3, 1, 0, 0, 0, 0], up: 0, player: 0, exit: 3 };
  },
  moveCount: () => 4,
  apply: crystalStep,
  solved: (s) => s.player === s.exit,
  solve: crystalSolve,
  methodVi: () => 'Nghĩ ngược từ cửa: ô ngay trước cửa có cột màu nào? Lúc tới đó cột ấy phải đang hạ. Đếm xem phải giẫm cầu mấy lần trên đường đi.',
  focus(s, move) {
    const path = crystalSolve(s) ?? [move];
    let cur: CrystalSwitchState = s;
    for (const m of path) {
      const next = crystalStep(cur, m);
      if (!next) break;
      if (s.cell[next.player] === CRYSTAL.orb) return [next.player];
      cur = next;
    }
    return [s.exit];
  },
  whereVi(s) {
    const path = crystalSolve(s) ?? [];
    let cur: CrystalSwitchState = s, flips = 0;
    for (const m of path) { const next = crystalStep(cur, m); if (!next) break; if (next.up !== cur.up) flips++; cur = next; }
    return flips ? `Còn phải giẫm quả cầu ${flips} lần nữa. Ô sáng là quả cầu nên tới trước.` : 'Không cần giẫm cầu nữa. Lối tới cửa đã thông.';
  },
  moveVi: (s, move) => {
    const next = crystalStep(s, move);
    return next && s.cell[next.player] === CRYSTAL.orb ? `Bước ${DIR_VI[move]}, giẫm lên quả cầu.` : `Bước ${DIR_VI[move]} một ô.`;
  },
};

// ------------------------------------------------------------------ xoay tượng

/** Chỗ đặt tượng: 12 ô trên mép bàn 5×5 (bỏ bốn góc), xếp theo chiều kim đồng hồ từ cạnh trên. */
export const STATUE_SLOTS: readonly { x: number; y: number; goal: number }[] = [
  { x: 1, y: 0, goal: 2 }, { x: 2, y: 0, goal: 2 }, { x: 3, y: 0, goal: 2 },
  { x: 4, y: 1, goal: 3 }, { x: 4, y: 2, goal: 3 }, { x: 4, y: 3, goal: 3 },
  { x: 3, y: 4, goal: 0 }, { x: 2, y: 4, goal: 0 }, { x: 1, y: 4, goal: 0 },
  { x: 0, y: 3, goal: 1 }, { x: 0, y: 2, goal: 1 }, { x: 0, y: 1, goal: 1 },
];
const SIDE_VI = ['cạnh trên', 'cạnh phải', 'cạnh dưới', 'cạnh trái'] as const;
export interface StatueGazeState {
  /** chỉ số trong STATUE_SLOTS, theo thứ tự vòng */
  slot: readonly number[];
  /** hướng đang nhìn: 0 lên, 1 phải, 2 xuống, 3 trái */
  face: readonly number[];
  /** xoay tượng i thì tượng i quay 1 nấc theo chiều kim đồng hồ, và mỗi [j, k] trong links[i] quay k nấc (1 cùng chiều, 3 ngược chiều) */
  links: readonly (readonly (readonly [number, number])[])[];
}
const STATUE_LEVELS = [
  { n: 4, extra: 0, reverse: 0, lo: 3, hi: 5 },
  { n: 5, extra: 0, reverse: 1, lo: 5, hi: 7 },
  { n: 5, extra: 1, reverse: 1, lo: 6, hi: 9 },
  { n: 6, extra: 2, reverse: 2, lo: 8, hi: 12 },
  { n: 7, extra: 2, reverse: 3, lo: 10, hi: 15 },
] as const;
export const statueGoal = (s: StatueGazeState, i: number): number => STATUE_SLOTS[s.slot[i]].goal;
const statueKey = (s: StatueGazeState) => s.face.reduce((k, f) => k * 4 + f, 0);
/** Xoay tượng i theo chiều `sign` (1 = bấm, 3 = bấm ngược, dùng khi sinh đề). */
function statueTurn(s: StatueGazeState, i: number, sign = 1): StatueGazeState | null {
  if (i < 0 || i >= s.face.length) return null;
  const face = [...s.face];
  face[i] = (face[i] + sign) % 4;
  for (const [j, k] of s.links[i]) face[j] = (face[j] + k * sign) % 4;
  return { ...s, face };
}
const statueDone = (s: StatueGazeState) => s.face.every((f, i) => f === statueGoal(s, i));
const statueSolve = (s: StatueGazeState) => bfsSolve(s, { key: statueKey, moves: s.face.length, apply: (q, m) => statueTurn(q, m), done: statueDone, cap: 20_000 });
/** "tượng thứ 2 ở cạnh trên" */
export function statueNameVi(s: StatueGazeState, i: number): string {
  const side = Math.floor(s.slot[i] / 3);
  const same = s.slot.filter((q) => Math.floor(q / 3) === side);
  return same.length > 1 ? `tượng thứ ${same.indexOf(s.slot[i]) + 1} ở ${SIDE_VI[side]}` : `tượng ở ${SIDE_VI[side]}`;
}

export const STATUE_GAZE: PuzzleRules<StatueGazeState> = {
  kind: 'statue_gaze',
  nameVi: 'Xoay tượng',
  goalVi: (s) => `Xoay cho cả ${s.face.length} tượng cùng nhìn vào đài lửa ở giữa.`,
  howVi: ['Bấm một tượng thì nó quay một góc vuông theo chiều kim đồng hồ.', 'Xích vàng: tượng bị nối quay cùng chiều. Xích xanh: quay ngược chiều.', 'Xích có mũi tên: chỉ tượng ở đầu xích mới kéo được tượng ở cuối xích.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = STATUE_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 140 + level);
    let best: { s: StatueGazeState; off: number } | undefined;
    for (let attempt = 0; attempt < 40 && !(best && best.off === 0); attempt++) {
      // rải tượng đều quanh vòng
      const start = rng.int(0, 11), gap = 12 / L.n;
      const slot = [...new Set(Array.from({ length: L.n }, (_, i) => (start + Math.round(i * gap + rng.int(0, 1) * (gap > 2 ? 1 : 0))) % 12))].sort((a, b) => a - b);
      if (slot.length !== L.n) continue;
      const links: [number, number][][] = slot.map(() => []);
      for (let i = 0; i < L.n; i++) links[i].push([(i + 1) % L.n, 1]);
      for (let e = 0; e < L.extra; e++) {
        const i = rng.int(0, L.n - 1), j = (i + 2 + rng.int(0, L.n - 3)) % L.n;
        if (j !== i && !links[i].some(([q]) => q === j)) links[i].push([j, 1]);
      }
      const all = links.flatMap((list, i) => list.map((_, k) => [i, k] as const));
      for (const [i, k] of rng.shuffle(all).slice(0, L.reverse)) links[i][k] = [links[i][k][0], 3];
      const goal: StatueGazeState = { slot, face: slot.map((q) => STATUE_SLOTS[q].goal), links };
      // loang ngược từ lúc xong: độ sâu = số lần bấm ít nhất để giải
      const nodes = bfsAll(goal, { key: statueKey, moves: L.n, apply: (q, m) => statueTurn(q, m, 3), cap: 20_000 });
      const pool = nodes.filter((p) => p.depth >= L.lo && p.depth <= L.hi);
      if (pool.length) { best = { s: pool[rng.int(0, pool.length - 1)].s, off: 0 }; break; }
      const deep = nodes[nodes.length - 1];
      const off = offBand(deep.depth, L.lo, L.hi);
      if (deep.depth >= 3 && (!best || off < best.off)) best = { s: deep.s, off };
    }
    return best?.s ?? { slot: [1, 4, 7, 10], face: [0, 0, 0, 0], links: [[[1, 1]], [[2, 1]], [[3, 1]], [[0, 1]]] };
  },
  moveCount: (s) => s.face.length,
  apply: (s, m) => statueTurn(s, m),
  solved: statueDone,
  solve: statueSolve,
  methodVi: () => 'Thứ tự bấm không quan trọng, chỉ số lần bấm mỗi tượng là quan trọng. Bấm một tượng bốn lần là về chỗ cũ. Tìm tượng ít bị xích kéo nhất mà xoay trước.',
  focus: (_s, m) => [m],
  whereVi(s) {
    const path = statueSolve(s) ?? [];
    const counts = s.face.map((_, i) => path.filter((m) => m === i).length);
    const most = counts.indexOf(Math.max(...counts));
    return `Còn ${path.length} lần bấm. Bấm ${statueNameVi(s, most)} nhiều nhất: ${counts[most]} lần.`;
  },
  moveVi: (s, m) => `Bấm ${statueNameVi(s, m)}.`,
};

// ------------------------------------------------------------------ khối rune lăn

/** Mặt có rune: 0 trên, 1 bắc (phía trên bàn), 2 đông, 3 nam, 4 tây, 5 đáy. */
export const CUBE_FACE_VI = ['mặt trên', 'mặt sau', 'mặt phải', 'mặt trước', 'mặt trái', 'mặt đáy'] as const;
/** Lăn theo hướng d (0 lên, 1 phải, 2 xuống, 3 trái): mặt cũ → mặt mới. */
const ROLL: readonly (readonly number[])[] = [
  [1, 5, 2, 0, 4, 3],
  [2, 1, 5, 3, 0, 4],
  [3, 0, 2, 5, 4, 1],
  [4, 1, 0, 3, 5, 2],
];
export const rollFace = (face: number, dir: number): number => ROLL[dir][face];
export interface RuneCubeState {
  w: number; h: number;
  wall: readonly number[];
  /** ô ấn cần đóng dấu */
  seals: readonly number[];
  /** 1 = ô ấn đó đã đóng */
  done: readonly number[];
  player: number;
  /** mặt đang có rune, xem CUBE_FACE_VI */
  rune: number;
}
const CUBE_LEVELS = [
  { w: 5, h: 4, walls: 2, seals: 1, lo: 5, hi: 8 },
  { w: 6, h: 4, walls: 3, seals: 1, lo: 7, hi: 11 },
  { w: 6, h: 5, walls: 4, seals: 2, lo: 10, hi: 15 },
  { w: 7, h: 5, walls: 5, seals: 2, lo: 13, hi: 19 },
  { w: 7, h: 6, walls: 6, seals: 3, lo: 16, hi: 25 },
] as const;
function cubeRoll(s: RuneCubeState, dir: number): RuneCubeState | null {
  if (s.done.every(Boolean)) return null;
  const to = beside(s.w, s.h, s.player, dir);
  if (to < 0 || s.wall[to]) return null;
  const rune = rollFace(s.rune, dir);
  const at = s.seals.indexOf(to);
  const done = at >= 0 && rune === 5 && !s.done[at] ? s.done.map((v, i) => (i === at ? 1 : v)) : s.done;
  return { ...s, player: to, rune, done };
}
const cubeKey = (s: RuneCubeState) => (s.done.reduce((k, v) => k * 2 + v, 0) * 6 + s.rune) * 64 + s.player;
const cubeDone = (s: RuneCubeState) => s.done.every(Boolean);
const cubeSolve = (s: RuneCubeState) => bfsSolve(s, { key: cubeKey, moves: 4, apply: cubeRoll, done: cubeDone, cap: 12_000 });

export const RUNE_CUBE: PuzzleRules<RuneCubeState> = {
  kind: 'rune_cube',
  nameVi: 'Khối rune lăn',
  goalVi: (s) => (s.seals.length > 1 ? `Lăn khối đá sao cho rune úp xuống cả ${s.seals.length} ô ấn.` : 'Lăn khối đá sao cho rune úp xuống ô ấn.'),
  howVi: ['Mỗi lần bấm hướng, khối đá lăn sang ô bên cạnh và lật một mặt.', 'Rune phải nằm ở mặt đáy đúng lúc khối lăn vào ô ấn.', 'Khung nhỏ bên phải cho biết rune đang ở mặt nào.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = CUBE_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 150 + level);
    const n = L.w * L.h;
    let best: { s: RuneCubeState; off: number } | undefined;
    for (let attempt = 0; attempt < 60 && !(best && best.off === 0); attempt++) {
      const spots = rng.shuffle(Array.from({ length: n }, (_, i) => i));
      const wall = new Array<number>(n).fill(0);
      for (let i = 0; i < L.walls; i++) wall[spots[i]] = 1;
      const seals = spots.slice(L.walls, L.walls + L.seals).sort((a, b) => a - b);
      const player = spots[L.walls + L.seals];
      const s: RuneCubeState = { w: L.w, h: L.h, wall, seals, done: seals.map(() => 0), player, rune: rng.pick([0, 1, 2, 3, 4]) };
      const path = cubeSolve(s);
      if (!path) continue;
      const off = offBand(path.length, L.lo, L.hi);
      if (path.length >= 3 && (!best || off < best.off)) best = { s, off };
    }
    return best?.s ?? { w: 4, h: 3, wall: new Array(12).fill(0), seals: [11], done: [0], player: 0, rune: 0 };
  },
  moveCount: () => 4,
  apply: cubeRoll,
  solved: cubeDone,
  solve: cubeSolve,
  methodVi: () => 'Lăn bốn lần theo cùng một hướng thì rune về chỗ cũ. Lăn sang ngang không làm đổi rune ở mặt trước và mặt sau. Tìm cách đưa rune xuống đáy ngay ô trước ô ấn.',
  focus(s) {
    const left = s.seals.filter((_, i) => !s.done[i]);
    const path = cubeSolve(s) ?? [];
    let cur: RuneCubeState = s;
    for (const m of path) {
      const next = cubeRoll(cur, m);
      if (!next) break;
      if (next.done.some((v, i) => v && !cur.done[i])) return [next.player];
      cur = next;
    }
    return left.slice(0, 1);
  },
  whereVi(s) {
    const target = RUNE_CUBE.focus(s, 0)[0];
    return `Rune đang ở ${CUBE_FACE_VI[s.rune]}. Ô ấn nên đóng tiếp: ${target === undefined ? 'không còn' : cellVi(s.w, target)}.`;
  },
  moveVi: (_s, move) => `Lăn khối ${DIR_VI[move]} một ô.`,
};
