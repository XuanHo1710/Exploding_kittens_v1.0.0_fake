/**
 * Câu đố của các khu: sinh đề từ hạt giống, đi nước, kiểm lời giải, gợi ý ba bậc.
 * Client và máy chủ dùng chung. Cùng seed và mức thì luôn ra cùng một đề, và đề nào cũng có lời giải.
 */
import { levelOf, type PuzzleRules } from './puzzles-kit';
import { BALANCE_WEIGHTS, ECHO_MELODY, RUNE_MEMORY, WATER_VALVES } from './puzzles-mind';
import { CONSTELLATION, LIGHTS_OUT, LIGHT_BEAM, ROTATING_PATH } from './puzzles-net';
import { CRYSTAL_SWITCH, RUNE_CUBE, STATUE_GAZE, type AnyPuzzleKind } from './puzzles-trial';
import { ICE_SLIDE, PRESSURE_PLATES, PUSH_BLOCKS, WIND_CHANNELS } from './puzzles-walk';
import type { PuzzleAttempt, PuzzleSpec } from './zone-types';

export type { PuzzleRules } from './puzzles-kit';
export { DX, DY, beside } from './puzzles-kit';
export * from './puzzles-areas';
export * from './puzzles-hazards';
export * from './puzzles-mind';
export * from './puzzles-net';
export * from './puzzles-trial';
export * from './puzzles-walk';

// Mỗi bộ luật có kiểu trạng thái riêng; bảng này chỉ dùng qua `puzzleRules`.
export const PUZZLE_RULES: Readonly<Record<AnyPuzzleKind, PuzzleRules<never>>> = {
  push_blocks: PUSH_BLOCKS, light_beam: LIGHT_BEAM, pressure_plates: PRESSURE_PLATES, rune_memory: RUNE_MEMORY, lights_out: LIGHTS_OUT, ice_slide: ICE_SLIDE,
  water_valves: WATER_VALVES, echo_melody: ECHO_MELODY, constellation: CONSTELLATION, rotating_path: ROTATING_PATH, wind_channels: WIND_CHANNELS, balance_weights: BALANCE_WEIGHTS,
  crystal_switch: CRYSTAL_SWITCH, statue_gaze: STATUE_GAZE, rune_cube: RUNE_CUBE,
} as unknown as Record<AnyPuzzleKind, PuzzleRules<never>>;
export const PUZZLE_KINDS = Object.keys(PUZZLE_RULES) as AnyPuzzleKind[];

/** Câu đố chơi ngay trên mặt đất của bản đồ, nhân vật tự đi trên bàn. */
export const FIELD_PUZZLES: readonly AnyPuzzleKind[] = ['push_blocks', 'pressure_plates', 'ice_slide', 'crystal_switch'];
/** Câu đố trên bàn giữa màn hình nhưng chơi bằng phím hướng (không chọn chỗ bấm). */
export const ARROW_PUZZLES: readonly AnyPuzzleKind[] = ['wind_channels', 'rune_cube'];

/** Sau chừng này lần làm lại (hoặc gấp đôi số lần xin gợi ý) thì được bỏ qua câu đố, nhận nửa phần thưởng. */
export const PUZZLE_SKIP_AFTER = 2;
/** Mở bàn chừng này phút mà chưa xong cũng được bỏ qua. */
export const PUZZLE_SKIP_MINUTES = 4;
/** Bỏ qua thì nhận phần thưởng nhân hệ số này. */
export const PUZZLE_SKIP_REWARD = 0.5;
/** Đã thử đủ để được bỏ qua chưa. */
export const canSkipPuzzle = (tries: { resets: number; hintsUsed: number; minutes: number }): boolean =>
  tries.resets + Math.floor(tries.hintsUsed / 2) >= PUZZLE_SKIP_AFTER || tries.minutes >= PUZZLE_SKIP_MINUTES;
/** Lời giải dựng sẵn để bỏ qua (máy chủ vẫn phát lại như lời giải thường). */
export function skipMoves(spec: Pick<PuzzleSpec, 'kind' | 'seed' | 'level'>): number[] {
  return puzzleRules(spec.kind).solve(makePuzzle(spec)) ?? [];
}

/** Phút chơi ước lượng theo mức (chưa đo với người thật). */
export const PUZZLE_MINUTES: readonly number[] = [1.5, 2.2, 3, 4, 5];
export const puzzleMinutes = (spec: Pick<PuzzleSpec, 'level'>): number => PUZZLE_MINUTES[levelOf(spec.level) - 1];

/** Trần số nước trong một lời giải gửi lên. */
export const PUZZLE_MAX_MOVES = 600;

export type PuzzleState = Readonly<Record<string, unknown>>;
export const puzzleRules = (kind: AnyPuzzleKind): PuzzleRules<PuzzleState> => PUZZLE_RULES[kind] as unknown as PuzzleRules<PuzzleState>;

const made = new Map<string, PuzzleState>();
/** Đề của một câu đố (nhớ lại để không sinh nhiều lần). */
export function makePuzzle(spec: Pick<PuzzleSpec, 'kind' | 'seed' | 'level'>): PuzzleState {
  const key = `${spec.kind}|${spec.seed}|${levelOf(spec.level)}`;
  let state = made.get(key);
  if (!state) {
    if (made.size > 80) made.clear();
    state = puzzleRules(spec.kind).make(spec.seed, levelOf(spec.level));
    made.set(key, state);
  }
  return state;
}

/** Đi một nước; null = nước không hợp lệ. */
export function applyPuzzleMove(kind: AnyPuzzleKind, state: PuzzleState, move: number): PuzzleState | null {
  const rules = puzzleRules(kind);
  return Number.isInteger(move) && move >= 0 && move < rules.moveCount(state) ? rules.apply(state, move) : null;
}

/** Máy chủ và client dùng chung: phát lại dãy nước đi, trả về true khi giải xong đề. */
export function verifyPuzzle(spec: PuzzleSpec, attempt: PuzzleAttempt): boolean {
  if (!attempt || attempt.puzzleId !== spec.puzzleId || !Array.isArray(attempt.moves) || attempt.moves.length > PUZZLE_MAX_MOVES) return false;
  const rules = puzzleRules(spec.kind);
  if (!rules) return false;
  let state: PuzzleState | null = makePuzzle(spec);
  for (const move of attempt.moves as readonly number[]) {
    // đã giải xong thì không nhận thêm nước nào nữa
    if (rules.solved(state)) return false;
    state = applyPuzzleMove(spec.kind, state, move);
    if (!state) return false;
  }
  return rules.solved(state);
}

export interface PuzzleHint {
  tier: 1 | 2 | 3;
  textVi: string;
  /** ô / vật cần tô sáng */
  cells: readonly number[];
  /** nước nên đi tiếp (bậc 3) */
  moves: readonly number[];
  /** thế này đã kẹt: nên lùi `back` nước (0 = không kẹt) */
  back: number;
}

/** Gợi ý ba bậc: 1 cách nghĩ, 2 chỗ cần nhìn, 3 nước đi. `history` = các nước đã đi từ đầu. */
export function puzzleHint(spec: Pick<PuzzleSpec, 'kind' | 'seed' | 'level'>, history: readonly number[], tier: 1 | 2 | 3): PuzzleHint {
  const rules = puzzleRules(spec.kind);
  const states: PuzzleState[] = [makePuzzle(spec)];
  for (const m of history) {
    const next = applyPuzzleMove(spec.kind, states[states.length - 1], m);
    if (!next) break;
    states.push(next);
  }
  const now = states[states.length - 1];
  const path = rules.solve(now);
  if (!path) {
    let back = 1;
    while (back < states.length - 1 && !rules.solve(states[states.length - 1 - back])) back++;
    return { tier, textVi: `Từ thế này khó đi tiếp. Nên lùi lại ${back} nước.`, cells: [], moves: [], back };
  }
  if (tier === 1 || !path.length) return { tier, textVi: rules.methodVi(now), cells: [], moves: [], back: 0 };
  const cells = rules.focus(now, path[0]);
  if (tier === 2) return { tier, textVi: rules.whereVi(now, path[0]), cells, moves: [], back: 0 };
  return { tier, textVi: rules.moveVi(now, path[0]), cells, moves: path.slice(0, 1), back: 0 };
}
