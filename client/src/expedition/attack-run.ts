/**
 * Vòng đời một lần thao tác ra đòn: chạy trò, tự kết thúc đúng hạn, nộp điểm đúng một lần.
 * Không dính tới React hay trình duyệt (đồng hồ truyền vào), nên thử được bằng node: scripts/expedition/test-attack-grading.mjs.
 */

import type { TimedHitGrade } from '../../../shared/src';
import type { AttackGame, GameInput } from './attack-games';
import { allGood, sanitize } from './attack-grading';

/** hạn cứng: dù chuyện gì xảy ra, thao tác 'before' cũng xong trước mốc này (tính từ lúc bắt đầu chơi) */
export const HARD_STOP_MS = 2700;
const OUTRO_MS = 190;

export interface RunClock {
  now(): number;
  later(fn: () => void, ms: number): number;
  cancel(id: number): void;
}

/** Cửa một chiều, sống theo component (React StrictMode gỡ rồi gắn lại vẫn dùng chung một cửa). */
export interface RunGate { done: boolean; mounted: boolean }

export interface RunOptions {
  game: AttackGame;
  during: boolean;
  /** mốc bắt đầu chuỗi đòn (chỉ dùng khi during) */
  startMs: number;
  /** khoảng chờ trước khi chơi (chỉ dùng khi before) */
  lead: number;
  beatCount: number;
  gate: RunGate;
  clock: RunClock;
  submit(grades: TimedHitGrade[]): void;
  /** trò vừa khép lại (để hiện chữ kết quả) */
  onConclude?(grades: TimedHitGrade[], pressed: boolean): void;
}

export class AttackRun {
  /** mốc t = 0 của trò */
  readonly zero: number;
  concluded = false;
  private pressed = false;
  private early: GameInput | null = null;
  private outro = 0;
  private readonly stop: number;

  constructor(private readonly o: RunOptions) {
    const now = o.clock.now();
    this.zero = o.during ? o.startMs : now + o.lead;
    // hẹn giờ dự phòng: khung hình có đứng thì điểm vẫn nộp đúng hạn
    const wait = o.during ? o.startMs + o.game.limit - now : o.lead + HARD_STOP_MS;
    this.stop = o.clock.later(() => { if (o.during) this.safely(() => o.game.step(this.time())); this.conclude(); }, Math.max(0, wait));
  }

  time(): number { return this.o.clock.now() - this.zero; }

  /** Gọi mỗi khung hình. */
  tick(): void {
    if (this.concluded) return;
    const { game, during } = this.o;
    const t = this.time();
    this.safely(() => {
      if (this.early && t >= 0) { const inp = this.early; this.early = null; game.down(0, inp); this.pressed = true; }
      if (t >= 0 || during) game.step(t);
    });
    if (game.endedAt >= 0) this.conclude();
  }

  down(at: number, input: GameInput): void {
    if (this.concluded) return;
    const { game, during } = this.o;
    const t = this.local(at);
    // bấm trong lúc chờ: chỉ trò giữ phím mới nhớ, coi như bấm ngay khi bắt đầu
    if (!during && t < 0) { if (game.holds) this.early = input; return; }
    this.pressed = true;
    this.safely(() => { game.step(t); if (game.endedAt < 0) game.down(t, input); });
    this.tick();
  }

  up(at: number, input: GameInput): void {
    this.early = null;
    if (this.concluded) return;
    this.safely(() => this.o.game.up(Math.max(0, this.local(at)), input));
    this.tick();
  }

  move(at: number, x: number, y: number): void {
    if (this.concluded) return;
    this.safely(() => this.o.game.move(Math.max(0, this.local(at)), x, y));
    this.tick();
  }

  /** Khép lại ngay với điểm đang có (hết giờ, Esc, mất tiêu điểm). */
  conclude(): void {
    if (this.concluded) return;
    this.concluded = true;
    this.o.clock.cancel(this.stop);
    const grades = this.grades();
    try { this.o.onConclude?.(grades, this.pressed); } catch { /* chữ kết quả hỏng thì thôi, điểm vẫn phải nộp */ }
    if (this.o.during) this.finish(grades);
    else this.outro = this.o.clock.later(() => this.finish(grades), this.pressed ? OUTRO_MS : 60);
  }

  /** Component bị gỡ. Kiểu 'before' vẫn phải nộp điểm, trừ khi StrictMode gắn lại ngay. */
  dispose(): void {
    const { gate, clock, during } = this.o;
    this.concluded = true;
    gate.mounted = false;
    clock.cancel(this.stop);
    clock.cancel(this.outro);
    const grades = this.grades();
    clock.later(() => { if (!gate.mounted && !during) this.finish(grades); }, 0);
  }

  private grades(): TimedHitGrade[] {
    try { return sanitize(this.o.game.grades(), this.o.beatCount); } catch { return allGood(this.o.beatCount); }
  }

  private finish(grades: TimedHitGrade[]): void {
    if (this.o.gate.done) return;
    this.o.gate.done = true;
    this.o.submit(grades);
  }

  private local(at: number): number {
    const now = this.o.clock.now();
    return Math.min(now, at > 0 ? at : now) - this.zero;
  }

  /** Trò lỗi giữa chừng thì khép lại, không để trận treo. */
  private safely(fn: () => void): void {
    try { fn(); } catch (e) { console.error('[attack-command]', e); this.conclude(); }
  }
}
