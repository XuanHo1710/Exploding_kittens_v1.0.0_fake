/**
 * Phần chung của luật câu đố. Mỗi loại là một bộ `PuzzleRules`: sinh đề, đi nước, kiểm giải, tự giải, gợi ý.
 * Tất định: cùng seed và mức thì luôn ra cùng đề, ở client và ở máy chủ.
 */
import { Mulberry32 } from './rng';
import type { AnyPuzzleKind } from './puzzles-trial';

export interface PuzzleRules<S> {
  kind: AnyPuzzleKind;
  nameVi: string;
  /** việc phải làm, một câu */
  goalVi: (s: S) => string;
  /** cách chơi, vài câu ngắn */
  howVi: readonly string[];
  make: (seed: number, level: number) => S;
  /** số mã nước đi: 0..moveCount-1 */
  moveCount: (s: S) => number;
  /** trạng thái mới; null = nước không đi được. Không sửa `s`. */
  apply: (s: S, move: number) => S | null;
  solved: (s: S) => boolean;
  /** dãy nước đi từ trạng thái này tới lúc giải xong; null = đã kẹt, phải lùi lại */
  solve: (s: S) => number[] | null;
  /** gợi ý bậc 1: cách nghĩ */
  methodVi: (s: S) => string;
  /** ô / vật cần chú ý cho nước này (bậc 2 tô sáng) */
  focus: (s: S, move: number) => readonly number[];
  /** gợi ý bậc 2: chỉ chỗ cần nhìn, chưa nói nước đi */
  whereVi: (s: S, move: number) => string;
  /** gợi ý bậc 3: nói hẳn nước đi */
  moveVi: (s: S, move: number) => string;
}

export class PuzzleRng {
  private readonly rng: Mulberry32;
  constructor(seed: number, salt: number) {
    this.rng = new Mulberry32((Math.imul(seed | 0, 2654435761) ^ Math.imul(salt + 1, 40503)) >>> 0);
    for (let i = 0; i < 3; i++) this.rng.next();
  }
  /** số nguyên lo..hi (gồm cả hai đầu) */
  int(lo: number, hi: number): number { return lo + Math.floor(this.rng.next() * (hi - lo + 1)); }
  chance(p: number): boolean { return this.rng.next() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.rng.next() * list.length)]; }
  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

export const levelOf = (level: number): number => Math.max(1, Math.min(5, Math.round(Number(level)) || 1));

/** 0 lên, 1 phải, 2 xuống, 3 trái */
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;
export const DIR_VI = ['lên', 'sang phải', 'xuống', 'sang trái'] as const;

/** Ô kề theo hướng; -1 = ra ngoài bàn. */
export function beside(w: number, h: number, cell: number, dir: number): number {
  const x = (cell % w) + DX[dir], y = Math.floor(cell / w) + DY[dir];
  return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
}

/** "hàng 2, cột 5" */
export const cellVi = (w: number, cell: number): string => `hàng ${Math.floor(cell / w) + 1}, cột ${(cell % w) + 1}`;

/** Đi hết mọi ô nối với `from` (4 hướng) mà `open` cho qua. */
export function flood(w: number, h: number, from: number, open: (cell: number) => boolean): Uint8Array {
  const seen = new Uint8Array(w * h);
  if (from < 0 || !open(from)) return seen;
  const queue = [from];
  seen[from] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (let d = 0; d < 4; d++) {
      const n = beside(w, h, queue[i], d);
      if (n >= 0 && !seen[n] && open(n)) { seen[n] = 1; queue.push(n); }
    }
  }
  return seen;
}

/** Đường đi ngắn nhất (dãy hướng) từ ô này sang ô kia; null = không tới được. */
export function walkPath(w: number, h: number, from: number, to: number, open: (cell: number) => boolean): number[] | null {
  if (from === to) return [];
  const prev = new Int32Array(w * h).fill(-1), via = new Int8Array(w * h);
  const queue = [from];
  prev[from] = from;
  for (let i = 0; i < queue.length; i++) {
    for (let d = 0; d < 4; d++) {
      const n = beside(w, h, queue[i], d);
      if (n < 0 || prev[n] >= 0 || !open(n)) continue;
      prev[n] = queue[i];
      via[n] = d;
      if (n === to) {
        const out: number[] = [];
        for (let c = to; c !== from; c = prev[c]) out.push(via[c]);
        return out.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

/**
 * Loang theo chiều rộng trên đồ thị trạng thái nhỏ. Trả về dãy nước tới đích, hoặc null.
 * `cap` chặn số trạng thái nên không bao giờ chạy vô hạn.
 */
export function bfsSolve<S>(start: S, opts: {
  key: (s: S) => number | string; moves: number; apply: (s: S, m: number) => S | null; done: (s: S) => boolean; cap: number;
}): number[] | null {
  if (opts.done(start)) return [];
  const nodes: { s: S; from: number; m: number }[] = [{ s: start, from: -1, m: -1 }];
  const seen = new Set<number | string>([opts.key(start)]);
  for (let i = 0; i < nodes.length && nodes.length < opts.cap; i++) {
    for (let m = 0; m < opts.moves; m++) {
      const next = opts.apply(nodes[i].s, m);
      if (!next) continue;
      const key = opts.key(next);
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ s: next, from: i, m });
      if (opts.done(next)) {
        const out: number[] = [];
        for (let j = nodes.length - 1; j > 0; j = nodes[j].from) out.push(nodes[j].m);
        return out.reverse();
      }
    }
  }
  return null;
}

/** Loang hết và ghi độ sâu từng trạng thái (để chọn đề vừa sức). */
export function bfsAll<S>(start: S, opts: { key: (s: S) => number | string; moves: number; apply: (s: S, m: number) => S | null; cap: number }): { s: S; depth: number }[] {
  const nodes = [{ s: start, depth: 0 }];
  const seen = new Set<number | string>([opts.key(start)]);
  for (let i = 0; i < nodes.length && nodes.length < opts.cap; i++) {
    for (let m = 0; m < opts.moves; m++) {
      const next = opts.apply(nodes[i].s, m);
      if (!next) continue;
      const key = opts.key(next);
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ s: next, depth: nodes[i].depth + 1 });
    }
  }
  return nodes;
}

/** Chênh lệch với khoảng mong muốn (0 = nằm trong khoảng). */
export const offBand = (v: number, lo: number, hi: number): number => (v < lo ? lo - v : v > hi ? v - hi : 0);
