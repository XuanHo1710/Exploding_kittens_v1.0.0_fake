/** Câu đố suy luận: nhớ ký tự cổ, tiếng vọng, van nước, cân thăng bằng. */
import { PuzzleRng, bfsAll, bfsSolve, levelOf, offBand, type PuzzleRules } from './puzzles-kit';

// ------------------------------------------------------------------ ký tự cổ

export const RUNE_NAMES_VI = ['Lửa', 'Nước', 'Lá', 'Sao', 'Đá', 'Gió', 'Trăng', 'Mắt'] as const;
export interface RuneMemoryState {
  seed: number; level: number;
  /** số ký tự khác nhau */
  kinds: number;
  round: number; rounds: number;
  /** số lần bấm sai ở vòng này; sai thì đổi dãy mới */
  miss: number;
  /** dãy được chiếu */
  show: readonly number[];
  /** dãy phải bấm */
  want: readonly number[];
  pos: number;
}
type RuneTwist = 'same' | 'reverse' | 'no_fire' | 'reverse_no_fire' | 'swap_no_fire';
const RUNE_LEVELS: readonly { kinds: number; lens: readonly number[]; twist: RuneTwist }[] = [
  { kinds: 6, lens: [4, 5, 6], twist: 'same' }, { kinds: 6, lens: [4, 5, 6], twist: 'reverse' }, { kinds: 7, lens: [6, 7, 8], twist: 'no_fire' },
  { kinds: 7, lens: [6, 7, 8], twist: 'reverse_no_fire' }, { kinds: 8, lens: [6, 8, 8, 10], twist: 'swap_no_fire' },
];
export const RUNE_TWIST_VI: Record<RuneTwist, string> = {
  same: 'Bấm lại đúng thứ tự.',
  reverse: 'Bấm ngược từ cuối về đầu.',
  no_fire: 'Bấm đúng thứ tự, nhưng bỏ mọi ký tự Lửa.',
  reverse_no_fire: 'Bấm ngược từ cuối về đầu, bỏ mọi ký tự Lửa.',
  swap_no_fire: 'Đổi chỗ từng cặp liền nhau (1 với 2, 3 với 4…), rồi bỏ mọi ký tự Lửa.',
};
export const runeTwist = (level: number): RuneTwist => RUNE_LEVELS[levelOf(level) - 1].twist;

function dealRunes(seed: number, level: number, round: number, miss: number): { show: number[]; want: number[] } {
  const L = RUNE_LEVELS[level - 1];
  const rng = new PuzzleRng(seed + round * 7919 + miss * 104729, 80 + level);
  const show: number[] = [];
  const fireless = L.twist === 'same' || L.twist === 'reverse';
  for (let i = 0; i < L.lens[round]; i++) {
    let r = rng.int(0, L.kinds - 1);
    // không có ba ký tự liền giống nhau
    for (let k = 0; k < 8 && r === show[i - 1] && r === show[i - 2]; k++) r = rng.int(0, L.kinds - 1);
    show.push(r);
  }
  if (!fireless) {
    // luôn có 1 đến 2 ký tự Lửa, không bao giờ toàn Lửa
    const at = rng.shuffle(show.map((_, i) => i));
    show.forEach((r, i) => { if (r === 0) show[i] = rng.int(1, L.kinds - 1); });
    for (const i of at.slice(0, rng.int(1, 2))) show[i] = 0;
  }
  let want = [...show];
  if (L.twist === 'reverse' || L.twist === 'reverse_no_fire') want.reverse();
  if (L.twist === 'swap_no_fire') for (let i = 0; i + 1 < want.length; i += 2) [want[i], want[i + 1]] = [want[i + 1], want[i]];
  if (!fireless) want = want.filter((r) => r !== 0);
  return { show, want };
}
const runeDone = (s: RuneMemoryState) => s.round >= s.rounds;

export const RUNE_MEMORY: PuzzleRules<RuneMemoryState> = {
  kind: 'rune_memory',
  nameVi: 'Ký tự cổ',
  goalVi: (s) => `${RUNE_TWIST_VI[runeTwist(s.level)]} Làm đúng ${s.rounds} vòng.`,
  howVi: ['Nhìn dãy ký tự sáng lên lần lượt.', 'Bấm các ký tự theo luật ghi trên bia.', 'Bấm sai thì vòng đó đổi dãy mới, không mất gì.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = RUNE_LEVELS[level - 1];
    return { seed, level, kinds: L.kinds, round: 0, rounds: L.lens.length, miss: 0, pos: 0, ...dealRunes(seed, level, 0, 0) };
  },
  moveCount: (s) => s.kinds,
  apply(s, rune) {
    if (runeDone(s)) return null;
    if (s.want[s.pos] !== rune) return { ...s, miss: s.miss + 1, pos: 0, ...dealRunes(s.seed, s.level, s.round, s.miss + 1) };
    if (s.pos + 1 < s.want.length) return { ...s, pos: s.pos + 1 };
    const round = s.round + 1;
    return round >= s.rounds ? { ...s, round, pos: 0 } : { ...s, round, pos: 0, miss: 0, ...dealRunes(s.seed, s.level, round, 0) };
  },
  solved: runeDone,
  solve(s) {
    const out: number[] = [];
    for (let cur = s; !runeDone(cur); cur = RUNE_MEMORY.apply(cur, cur.want[cur.pos])!) out.push(cur.want[cur.pos]);
    return out;
  },
  methodVi: () => 'Chia dãy thành từng nhóm ba ký tự và đọc thầm tên. Làm luật (đảo, bỏ Lửa) trong đầu trước khi bấm ký tự đầu tiên.',
  focus: (_s, rune) => [rune],
  whereVi: (s) => `Vòng này phải bấm ${s.want.length} ký tự. Bạn đã đúng ${s.pos}.`,
  moveVi: (_s, rune) => `Ký tự tiếp theo là ${RUNE_NAMES_VI[rune]}.`,
};

// ------------------------------------------------------------------ tiếng vọng

export interface EchoMelodyState {
  notes: number; len: number;
  code: readonly number[];
  guess: readonly number[];
  log: readonly { g: readonly number[]; exact: number; near: number }[];
}
export const NOTE_NAMES_VI = ['Đô', 'Rê', 'Mi', 'Pha', 'Son', 'La', 'Si'] as const;
const ECHO_LEVELS = [
  { notes: 5, len: 3, repeat: false }, { notes: 5, len: 4, repeat: false }, { notes: 6, len: 4, repeat: false }, { notes: 7, len: 4, repeat: true }, { notes: 7, len: 5, repeat: true },
] as const;
export function echoOf(code: readonly number[], g: readonly number[]): { exact: number; near: number } {
  const exact = g.filter((n, i) => n === code[i]).length;
  let common = 0;
  for (const n of new Set(g)) common += Math.min(g.filter((v) => v === n).length, code.filter((v) => v === n).length);
  return { exact, near: common - exact };
}
/** mã nước: 0..notes-1 thêm nốt, notes = xoá nốt cuối, notes+1 = gảy thử */
export const ECHO_MELODY: PuzzleRules<EchoMelodyState> = {
  kind: 'echo_melody',
  nameVi: 'Tiếng vọng',
  goalVi: (s) => `Tìm ra khúc nhạc ${s.len} nốt mà vách đá đang giấu.`,
  howVi: ['Xếp đủ nốt rồi gảy thử, vách đá sẽ vọng lại.', 'Chấm vàng: một nốt đúng và đúng chỗ. Chấm trắng: nốt có trong khúc nhưng sai chỗ.', 'Gảy bao nhiêu lần cũng được.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = ECHO_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 90 + level);
    const all = Array.from({ length: L.notes }, (_, i) => i);
    const code = rng.shuffle(all).slice(0, L.len);
    if (L.repeat && rng.chance(0.7)) code[rng.int(1, L.len - 1)] = code[0];
    return { notes: L.notes, len: L.len, code, guess: [], log: [] };
  },
  moveCount: (s) => s.notes + 2,
  apply(s, m) {
    if (m < s.notes) return s.guess.length < s.len ? { ...s, guess: [...s.guess, m] } : null;
    if (m === s.notes) return s.guess.length ? { ...s, guess: s.guess.slice(0, -1) } : null;
    if (s.guess.length !== s.len) return null;
    return { ...s, guess: [], log: [...s.log, { g: s.guess, ...echoOf(s.code, s.guess) }].slice(-24) };
  },
  solved: (s) => s.log.length > 0 && s.log[s.log.length - 1].exact === s.len,
  solve(s) {
    if (ECHO_MELODY.solved(s)) return [];
    let keep = 0;
    while (keep < s.guess.length && s.guess[keep] === s.code[keep]) keep++;
    return [...new Array(s.guess.length - keep).fill(s.notes), ...s.code.slice(keep), s.notes + 1];
  },
  methodVi: (s) => `Lần đầu gảy ${s.len} nốt khác nhau. Mỗi lần sau chỉ đổi một hai nốt rồi so tiếng vọng: chấm tăng hay giảm cho biết nốt vừa đổi đúng hay sai.`,
  focus: (s, m) => (m < s.notes ? [m] : []),
  whereVi: (s) => {
    const missing = Array.from({ length: s.notes }, (_, i) => i).filter((n) => !s.code.includes(n));
    return missing.length ? `Khúc nhạc không có nốt ${NOTE_NAMES_VI[missing[0]]}.` : `Nốt đầu tiên là ${NOTE_NAMES_VI[s.code[0]]}.`;
  },
  moveVi: (s, m) => (m < s.notes ? `Nốt thứ ${s.guess.length + 1} là ${NOTE_NAMES_VI[m]}.` : m === s.notes ? 'Xoá nốt cuối, nốt đó sai chỗ.' : 'Gảy thử đi, đủ rồi.'),
};

// ------------------------------------------------------------------ van nước

export interface WaterValvesState {
  cap: readonly number[]; vol: readonly number[];
  /** mực nước phải đạt; -1 = bể nào cũng được */
  goal: readonly number[];
  /** ống một chiều từ bể a sang bể b */
  pipes: readonly (readonly [number, number])[];
}
const WATER_LEVELS = [
  { tanks: 3, pipes: 6, lo: 4, hi: 5 }, { tanks: 3, pipes: 6, lo: 6, hi: 7 }, { tanks: 4, pipes: 8, lo: 7, hi: 9 }, { tanks: 4, pipes: 7, lo: 9, hi: 11 }, { tanks: 5, pipes: 9, lo: 11, hi: 15 },
] as const;
const waterKey = (s: WaterValvesState) => s.vol.reduce((k, v) => k * 24 + v, 0);
function pour(s: WaterValvesState, i: number): WaterValvesState | null {
  const [a, b] = s.pipes[i];
  const amount = Math.min(s.vol[a], s.cap[b] - s.vol[b]);
  if (amount <= 0) return null;
  const vol = [...s.vol];
  vol[a] -= amount;
  vol[b] += amount;
  return { ...s, vol };
}
const waterDone = (s: WaterValvesState) => s.vol.every((v, i) => s.goal[i] < 0 || s.goal[i] === v);
const waterSolve = (s: WaterValvesState) => bfsSolve(s, { key: waterKey, moves: s.pipes.length, apply: pour, done: waterDone, cap: 12_000 });
export const TANK_NAMES_VI = ['A', 'B', 'C', 'D', 'E'] as const;

export const WATER_VALVES: PuzzleRules<WaterValvesState> = {
  kind: 'water_valves',
  nameVi: 'Van nước',
  goalVi: (s) => `Đưa nước về đúng vạch: ${s.goal.flatMap((g, i) => (g < 0 ? [] : [`bể ${TANK_NAMES_VI[i]} ${g}`])).join(', ')}.`,
  howVi: ['Mở van thì nước chảy từ bể này sang bể kia theo mũi tên.', 'Nước chảy tới khi bể nguồn cạn hoặc bể nhận đầy.', 'Không thêm nước, không đổ nước đi.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = WATER_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 100 + level);
    let best: { s: WaterValvesState; off: number } | undefined;
    for (let attempt = 0; attempt < 120; attempt++) {
      const cap: number[] = [];
      while (cap.length < L.tanks) { const c = rng.int(3, L.tanks === 3 ? 13 : 11); if (!cap.includes(c)) cap.push(c); }
      cap.sort((a, b) => b - a);
      const all = cap.flatMap((_, a) => cap.flatMap((__, b) => (a === b ? [] : [[a, b] as [number, number]])));
      // luôn có một vòng khép kín nên nước đi được khắp nơi
      const ring = cap.map((_, i) => [i, (i + 1) % cap.length] as [number, number]);
      const rest = rng.shuffle(all.filter(([a, b]) => !ring.some(([x, y]) => x === a && y === b)));
      const pipes = [...ring, ...rest].slice(0, L.pipes).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const vol = cap.map((c, i) => (i === 0 ? c : L.tanks > 3 && i === 1 ? rng.int(0, Math.floor(c / 2)) : 0));
      const base: WaterValvesState = { cap, vol, goal: cap.map(() => -1), pipes };
      const nodes = bfsAll(base, { key: waterKey, moves: pipes.length, apply: pour, cap: 3000 });
      const pool = nodes.filter((n) => n.depth >= L.lo && n.depth <= L.hi);
      if (!pool.length) {
        const last = nodes[nodes.length - 1];
        const off = offBand(last.depth, L.lo, L.hi);
        if (last.depth > 0 && (!best || off < best.off)) best = { s: { ...base, goal: [...last.s.vol] }, off };
        continue;
      }
      // ưu tiên đề chỉ đòi vài bể
      for (let k = 0; k < 6; k++) {
        const node = rng.pick(pool);
        const shown = rng.shuffle(cap.map((_, i) => i)).slice(0, Math.max(1, L.tanks - 1 - (k < 3 ? 1 : 0)));
        const s = { ...base, goal: node.s.vol.map((v, i) => (shown.includes(i) ? v : -1)) };
        const path = waterSolve(s);
        if (path && path.length >= L.lo) return s;
      }
      best = { s: { ...base, goal: [...rng.pick(pool).s.vol] }, off: 0 };
      break;
    }
    return best?.s ?? { cap: [8, 5, 3], vol: [8, 0, 0], goal: [-1, 2, -1], pipes: [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]] };
  },
  moveCount: (s) => s.pipes.length,
  apply: pour,
  solved: waterDone,
  solve: waterSolve,
  methodVi: () => 'Bể nhỏ là cái đong. Đổ đầy bể nhỏ rồi xem bể nguồn còn lại bao nhiêu, đó là cách tạo ra số lẻ.',
  focus: (s, i) => [...s.pipes[i]],
  whereVi: (s, i) => `Nước ở bể ${TANK_NAMES_VI[s.pipes[i][0]]} cần chuyển đi trước.`,
  moveVi: (s, i) => `Mở van từ bể ${TANK_NAMES_VI[s.pipes[i][0]]} sang bể ${TANK_NAMES_VI[s.pipes[i][1]]}.`,
};

// ------------------------------------------------------------------ cân thăng bằng

export interface BalanceWeightsState {
  /** mỗi móc: thuộc cân nào, cách trục bao xa (âm = bên trái) */
  hooks: readonly { beam: number; arm: number }[];
  beams: number;
  weights: readonly number[];
  /** quả nặng i đang ở móc nào; -1 = chưa treo */
  place: readonly number[];
  /** quả đã hàn cứng */
  fixed: readonly { hook: number; w: number }[];
  goal: readonly number[];
}
export function torques(s: Pick<BalanceWeightsState, 'hooks' | 'beams' | 'weights' | 'place' | 'fixed'>): number[] {
  const out: number[] = new Array(s.beams).fill(0);
  s.place.forEach((h, i) => { if (h >= 0) out[s.hooks[h].beam] += s.hooks[h].arm * s.weights[i]; });
  for (const f of s.fixed) out[s.hooks[f.hook].beam] += s.hooks[f.hook].arm * f.w;
  return out;
}
const balanceDone = (s: BalanceWeightsState) => s.place.every((h) => h >= 0) && torques(s).every((t) => t === 0);
const BALANCE_LEVELS = [
  { beams: 1, arm: 3, weights: 3, fixed: 1, dense: 0.1 }, { beams: 1, arm: 4, weights: 4, fixed: 1, dense: 0.06 }, { beams: 1, arm: 4, weights: 5, fixed: 1, dense: 0.04 },
  { beams: 2, arm: 3, weights: 6, fixed: 2, dense: 0.012 }, { beams: 2, arm: 4, weights: 8, fixed: 2, dense: 0.006 },
] as const;

function balanceSearch(s: BalanceWeightsState): number[] | null {
  const place = [...s.place];
  const used = new Set([...s.fixed.map((f) => f.hook), ...place.filter((h) => h >= 0)]);
  const todo = place.flatMap((h, i) => (h < 0 ? [i] : [])).sort((a, b) => s.weights[b] - s.weights[a]);
  let nodes = 0;
  const sums = torques({ ...s, place });
  const maxArm = Math.max(...s.hooks.map((h) => Math.abs(h.arm)));
  const go = (k: number): boolean => {
    if (k === todo.length) return sums.every((t) => t === 0);
    if (++nodes > 40_000) return false;
    const room = todo.slice(k).reduce((a, i) => a + s.weights[i] * maxArm, 0);
    if (sums.reduce((a, t) => a + Math.abs(t), 0) > room) return false;
    for (let h = 0; h < s.hooks.length; h++) {
      if (used.has(h)) continue;
      used.add(h); place[todo[k]] = h; sums[s.hooks[h].beam] += s.hooks[h].arm * s.weights[todo[k]];
      if (go(k + 1)) return true;
      used.delete(h); place[todo[k]] = -1; sums[s.hooks[h].beam] -= s.hooks[h].arm * s.weights[todo[k]];
    }
    return false;
  };
  return go(0) ? place : null;
}

/** mã nước: quả * (số móc + 1) + móc; móc = số móc nghĩa là gỡ xuống */
export const balanceMove = (s: BalanceWeightsState, weight: number, hook: number): number => weight * (s.hooks.length + 1) + hook;

export const BALANCE_WEIGHTS: PuzzleRules<BalanceWeightsState> = {
  kind: 'balance_weights',
  nameVi: 'Cân thăng bằng',
  goalVi: (s) => `Treo hết ${s.weights.length} quả nặng sao cho ${s.beams > 1 ? 'cả hai cân' : 'cân'} nằm ngang.`,
  howVi: ['Chọn quả nặng, rồi chọn móc để treo. Mỗi móc một quả.', 'Sức kéo bằng số trên quả nhân số trên móc.', 'Cân bằng khi tổng sức kéo bên trái bằng bên phải.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = BALANCE_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 110 + level);
    const hooks = Array.from({ length: L.beams }, (_, beam) => Array.from({ length: L.arm * 2 }, (__, i) => ({ beam, arm: i < L.arm ? i - L.arm : i - L.arm + 1 }))).flat();
    let best: { s: BalanceWeightsState; dense: number } | undefined;
    for (let attempt = 0; attempt < 400; attempt++) {
      const order = rng.shuffle(hooks.map((_, i) => i));
      // một quả hàn cứng trên mỗi cân
      const fixedHooks = Array.from({ length: L.beams }, (_, b) => order.find((h) => hooks[h].beam === b)!).slice(0, L.fixed);
      const free = order.filter((h) => !fixedHooks.includes(h)).slice(0, L.weights);
      const fixed = fixedHooks.map((hook) => ({ hook, w: rng.int(2, 9) }));
      const weights = free.map(() => rng.int(1, 9));
      // chỉnh quả cuối trên mỗi cân cho bằng
      const base: BalanceWeightsState = { hooks, beams: L.beams, weights, place: free, fixed, goal: free };
      let ok = true;
      for (let b = 0; b < L.beams && ok; b++) {
        const i = free.findIndex((h) => hooks[h].beam === b);
        if (i < 0) { ok = false; break; }
        const t = torques(base)[b] - hooks[free[i]].arm * weights[i];
        const w = -t / hooks[free[i]].arm;
        if (!Number.isInteger(w) || w < 1 || w > 9) ok = false;
        else weights[i] = w;
      }
      if (!ok || !balanceDone(base)) continue;
      const s = { ...base, place: free.map(() => -1) };
      let hits = 0;
      const open = hooks.map((_, i) => i).filter((h) => !fixedHooks.includes(h));
      for (let k = 0; k < 240; k++) if (balanceDone({ ...s, place: rng.shuffle(open).slice(0, L.weights) })) hits++;
      const dense = hits / 240;
      if (!best || dense < best.dense) best = { s, dense };
      if (dense <= L.dense) break;
    }
    return best?.s ?? { hooks: [{ beam: 0, arm: -2 }, { beam: 0, arm: -1 }, { beam: 0, arm: 1 }, { beam: 0, arm: 2 }], beams: 1, weights: [2, 4], place: [-1, -1], fixed: [], goal: [0, 2] };
  },
  moveCount: (s) => s.weights.length * (s.hooks.length + 1),
  apply(s, m) {
    const i = Math.floor(m / (s.hooks.length + 1)), hook = m % (s.hooks.length + 1);
    if (i >= s.weights.length) return null;
    if (hook === s.hooks.length) return s.place[i] >= 0 ? { ...s, place: s.place.map((h, k) => (k === i ? -1 : h)) } : null;
    if (s.place.includes(hook) || s.fixed.some((f) => f.hook === hook)) return null;
    return { ...s, place: s.place.map((h, k) => (k === i ? hook : h)) };
  },
  solved: balanceDone,
  solve(s) {
    if (balanceDone(s)) return [];
    // giữ những quả đang treo nếu vẫn còn cách; không thì làm theo lời giải gốc
    const kept = balanceSearch(s);
    if (kept) return kept.flatMap((h, i) => (s.place[i] === h ? [] : [balanceMove(s, i, h)]));
    const out: number[] = [];
    s.place.forEach((h, i) => { if (h >= 0 && h !== s.goal[i]) out.push(balanceMove(s, i, s.hooks.length)); });
    s.goal.forEach((h, i) => { if (s.place[i] !== h) out.push(balanceMove(s, i, h)); });
    return out;
  },
  methodVi: () => 'Treo quả nặng nhất trước. Tính xem bên kia còn thiếu bao nhiêu, rồi tìm cặp số nhân ra đúng số đó.',
  focus: (s, m) => [m % (s.hooks.length + 1)],
  whereVi(s, m) {
    const i = Math.floor(m / (s.hooks.length + 1)), hook = m % (s.hooks.length + 1);
    if (hook === s.hooks.length) return `Quả nặng ${s.weights[i]} đang treo sai chỗ.`;
    return `Quả nặng ${s.weights[i]} nên ở bên ${s.hooks[hook].arm < 0 ? 'trái' : 'phải'}${s.beams > 1 ? ` của cân ${s.hooks[hook].beam + 1}` : ''}.`;
  },
  moveVi(s, m) {
    const i = Math.floor(m / (s.hooks.length + 1)), hook = m % (s.hooks.length + 1);
    if (hook === s.hooks.length) return `Gỡ quả nặng ${s.weights[i]} xuống.`;
    const { beam, arm } = s.hooks[hook];
    return `Treo quả nặng ${s.weights[i]} vào móc ${Math.abs(arm)} bên ${arm < 0 ? 'trái' : 'phải'}${s.beams > 1 ? ` của cân ${beam + 1}` : ''}.`;
  },
};
