/**
 * Một lượt chơi câu đố: trạng thái, các nước đã đi, lùi, làm lại, gợi ý ba bậc.
 * Đóng bảng rồi mở lại thì chơi tiếp từ chỗ cũ (giữ trong bộ nhớ, tới khi tải lại trang).
 */
import { PUZZLE_MAX_MOVES, applyPuzzleMove, canSkipPuzzle, makePuzzle, puzzleHint, puzzleRules, skipMoves, type PuzzleAttempt, type PuzzleHint, type PuzzleSpec, type PuzzleState } from '../../../shared/src';

export class PuzzleSession {
  states: PuzzleState[];
  moves: number[] = [];
  hint: PuzzleHint | null = null;
  /** bậc gợi ý đã xem cho thế hiện tại */
  tier = 0;
  hintsUsed = 0;
  resets = 0;
  /** đã chọn bỏ qua (máy tự giải hộ, nhận nửa phần thưởng) */
  skipped = false;
  /** lúc mở bàn lần đầu (đồng hồ của trang) */
  readonly openedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  constructor(readonly spec: PuzzleSpec) { this.states = [makePuzzle(spec)]; }

  get state(): PuzzleState { return this.states[this.states.length - 1]; }
  get solved(): boolean { return puzzleRules(this.spec.kind).solved(this.state); }
  /** Ký tự cổ: bấm sai đã tự đổi dãy mới nên không cho lùi. */
  get canUndo(): boolean { return this.moves.length > 0 && this.spec.kind !== 'rune_memory'; }

  /** Đi một nước; false = nước không hợp lệ. */
  play(move: number): boolean {
    if (this.solved) return false;
    const next = applyPuzzleMove(this.spec.kind, this.state, move);
    if (!next) return false;
    // quá dài thì máy chủ không nhận: bắt đầu lại từ thế hiện tại là không thể, nên làm lại từ đầu
    if (this.moves.length >= PUZZLE_MAX_MOVES - 1 && !puzzleRules(this.spec.kind).solved(next)) { this.reset(); return true; }
    this.moves.push(move);
    this.states.push(next);
    this.hint = null;
    this.tier = 0;
    return true;
  }

  undo(steps = 1): boolean {
    if (!this.canUndo) return false;
    const n = Math.min(steps, this.moves.length);
    this.moves.length -= n;
    this.states.length -= n;
    this.hint = null;
    this.tier = 0;
    return true;
  }

  reset(): void {
    this.states = [makePuzzle(this.spec)];
    this.moves = [];
    this.hint = null;
    this.tier = 0;
    this.resets += 1;
  }

  /** Xin gợi ý: mỗi lần bấm sâu thêm một bậc (tối đa 3) cho thế hiện tại. */
  ask(): PuzzleHint {
    this.tier = Math.min(3, this.tier + 1);
    this.hintsUsed += 1;
    this.hint = puzzleHint(this.spec, this.moves, this.tier as 1 | 2 | 3);
    return this.hint;
  }

  /** Đã thử đủ lâu để được bỏ qua chưa (làm lại vài lần, xin nhiều gợi ý, hoặc mở bàn đã lâu). */
  canSkip(nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()): boolean {
    return !this.solved && canSkipPuzzle({ resets: this.resets, hintsUsed: this.hintsUsed, minutes: (nowMs - this.openedAt) / 60_000 });
  }

  /** Bỏ qua: làm lại từ đầu rồi đi theo lời giải dựng sẵn. Trả về false nếu không giải hộ được. */
  skip(): boolean {
    const moves = skipMoves(this.spec);
    if (!moves.length) return false;
    const resets = this.resets;
    this.reset();
    this.resets = resets;
    for (const m of moves) if (!this.play(m)) return false;
    if (!this.solved) return false;
    this.skipped = true;
    return true;
  }

  attempt(): PuzzleAttempt & { skipped?: true } {
    return this.skipped ? { puzzleId: this.spec.puzzleId, moves: [...this.moves], skipped: true } : { puzzleId: this.spec.puzzleId, moves: [...this.moves] };
  }
}

const open = new Map<string, PuzzleSession>();
export function sessionOf(spec: PuzzleSpec): PuzzleSession {
  let s = open.get(spec.puzzleId);
  if (!s || s.solved || s.spec.seed !== spec.seed) open.set(spec.puzzleId, s = new PuzzleSession(spec));
  return s;
}
export function forgetSession(puzzleId: string): void { open.delete(puzzleId); }
