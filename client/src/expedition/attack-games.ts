/**
 * 13 trò bấm nhỏ khi ra đòn, mỗi Anh Hùng một kiểu. Mỗi trò tự giữ trạng thái, tự vẽ lên bảng pixel 256×96
 * và trả điểm từng nhịp qua `grades()`. Luật chấm nằm ở attack-grading.ts (hàm thuần).
 *
 * Thời gian `t` là ms: kiểu 'before' tính từ lúc bắt đầu chơi, kiểu 'during' tính từ lúc nhân vật bắt đầu đánh.
 */

import type { AttackCommandType } from './shared';
import type { TimedHitGrade } from '../../../shared/src';
import {
  allGood, balanceQuality, beatReach, chargeStage, clockMeets, drawQuality, duringDeadline, gradeAlternate, gradeBeats, heatQuality,
  holdQuality, inZone, markBeats, melodyLanes, num, paintPath, playMs, randomDirs, spreadQuality, spreadSteps, tideCrests, DIRS,
  type Dir, type Params, type Press,
} from './attack-grading';
import { PH, PW, mix, type Pen } from './attack-pen';

export interface GameInput {
  /** hướng (phím mũi tên / WASD / vuốt / nút trên màn) */
  dir?: Dir;
  /** 0 = trái, 1 = giữa, 2 = phải (J K L, A S D, hoặc vùng chạm) */
  lane?: 0 | 1 | 2;
  /** toạ độ trên bảng 256×96 khi dùng chuột / chạm */
  x?: number;
  y?: number;
}

export interface GameOptions {
  beats: readonly number[];
  params: Params;
  slotKind: string;
  rand: () => number;
  reduced: boolean;
  seed: number;
}

export type Mark = 'perfect' | 'good' | 'off';

export interface Flash { t: number; mark: Mark; x: number; y: number }

export abstract class AttackGame {
  readonly flashes: Flash[] = [];
  /** được gọi khi có phản hồi (để phát tiếng) */
  onMark: (mark: Mark | 'tick') => void = () => {};
  /** thời điểm trò chơi kết thúc, -1 khi còn chơi */
  endedAt = -1;
  /** tự kết thúc muộn nhất lúc này */
  abstract limit: number;
  /** cần nút mũi tên trên màn cho chuột / chạm */
  readonly needsDirs: boolean = false;
  readonly holds: boolean = false;

  constructor(protected readonly o: GameOptions) {}

  protected get n(): number { return this.o.beats.length; }
  protected mark(t: number, mark: Mark, x: number, y: number): void {
    this.flashes.push({ t, mark, x, y });
    this.onMark(mark);
  }
  protected end(t: number): void { if (this.endedAt < 0) this.endedAt = t; }

  down(_t: number, _in: GameInput): void {}
  up(_t: number, _in: GameInput): void {}
  move(_t: number, _x: number, _y: number): void {}
  step(t: number): void { if (t >= this.limit) this.end(this.limit); }
  abstract grades(): TimedHitGrade[];
  abstract draw(p: Pen, t: number): void;

  /** tia nhỏ tại điểm bấm: hoàn hảo = vàng toả, được = xám, trượt = đỏ nhạt */
  protected drawFlashes(p: Pen, t: number): void {
    for (const f of this.flashes) {
      const k = (t - f.t) / 320;
      if (k < 0 || k >= 1) continue;
      const col = f.mark === 'perfect' ? '#ffe9a0' : f.mark === 'good' ? '#b9c2cf' : '#d98a7a';
      if (this.o.reduced) { p.diamond(f.x, f.y, 3, col); continue; }
      const r = 4 + k * (f.mark === 'perfect' ? 18 : 9);
      const arms = f.mark === 'perfect' ? 8 : 4;
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * Math.PI * 2 + 0.2;
        p.line(f.x + Math.cos(a) * r * 0.6, f.y + Math.sin(a) * r * 0.6, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, col, k < 0.5 ? 2 : 1);
      }
    }
  }
}

const bySlot = (slot: string, basic: number, active: number, ultimate: number) => (slot === 'basic' ? basic : slot === 'ultimate' ? ultimate : active);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function timeBar(p: Pen, left: number, color: string): void {
  const w = Math.round(200 * clamp01(left));
  p.rect(28, 91, 200, 2, '#1c1b22');
  p.rect(28 + (200 - w) / 2, 91, w, 2, color);
}

// ===================================================================== 1. rhythm · Miran · luồng gió chạy dọc lưỡi kiếm

class RhythmGame extends AttackGame {
  limit: number;
  private readonly win: number;
  private readonly presses: Press[] = [];
  private readonly xs: number[];
  constructor(o: GameOptions) {
    super(o);
    this.win = num(o.params, 'windowMs', 75, 40, 140);
    this.limit = duringDeadline(o.beats, this.win);
    const gap = Math.min(50, 150 / Math.max(1, o.beats.length - 1));
    const w = gap * (o.beats.length - 1);
    this.xs = o.beats.map((_, i) => 138 - w / 2 + i * gap + 8);
  }
  down(t: number): void {
    this.presses.push({ t });
    const marks = markBeats(this.presses, this.o.beats, this.win);
    const hit = marks.find((m) => m && Math.abs(this.o.beats[m.beat] + m.off - t) < 0.01);
    if (hit) this.mark(t, hit.grade === 'perfect' ? 'perfect' : 'good', this.xs[hit.beat], 48);
    else this.mark(t, 'off', this.cursor(t), 48);
    if (marks[this.n - 1]) this.end(t); // nhịp cuối đã chấm: nộp điểm ngay, không đợi sát giờ áp đòn
  }
  private cursor(t: number): number {
    const b = this.o.beats;
    if (t <= b[0]) return this.xs[0] - clamp01((b[0] - t) / 420) * (this.xs[0] - 34);
    for (let i = 1; i < b.length; i++) if (t <= b[i]) return this.xs[i - 1] + ((t - b[i - 1]) / (b[i] - b[i - 1])) * (this.xs[i] - this.xs[i - 1]);
    return this.xs[this.xs.length - 1] + Math.min(30, (t - b[b.length - 1]) * 0.18);
  }
  grades(): TimedHitGrade[] { return gradeBeats(this.presses, this.o.beats, this.win); }
  draw(p: Pen, t: number): void {
    // lưỡi kiếm mảnh nằm ngang, chuôi bên trái
    p.rect(14, 46, 18, 4, '#6d4a2c');
    p.rect(14, 47, 18, 1, '#a9783f');
    p.rect(32, 38, 3, 20, '#e0bd6a');
    p.rect(33, 38, 1, 20, '#fff0b8');
    p.rect(35, 47, 200, 3, '#c9dcd6');
    p.rect(35, 47, 204, 1, '#f3fffb');
    p.rect(35, 49, 196, 1, '#7d9a94');
    const cx = this.cursor(t);
    // dải gió lượn theo con trỏ
    if (!this.o.reduced) for (let i = 0; i < 46; i++) {
      const x = cx - i * 1.6;
      if (x < 36) break;
      const y = 48 + Math.sin((x + t * 0.12) / 9) * (3 + i * 0.22);
      p.dot(x, y, i < 10 ? '#eafff0' : i < 26 ? '#8dffb0' : '#3f8f63', i < 14 ? 2 : 1);
    }
    const marks = markBeats(this.presses, this.o.beats, this.win);
    this.o.beats.forEach((b, i) => {
      const x = this.xs[i];
      const m = marks[i];
      const until = b - t;
      const core = m ? (m.grade === 'perfect' ? '#ffe9a0' : '#9aa6a2') : until < -this.win ? '#4b5a55' : '#8dffb0';
      p.diamond(x, 48, 6, '#0f2a1f');
      p.diamond(x, 48, 4, core);
      if (!m && until > -this.win && until < 520) {
        const r = 8 + Math.max(0, until) / 18;
        p.arc(x, 48, r, Math.abs(until) <= this.win ? '#fff6c8' : '#8dffb0', 0, 1, Math.abs(until) <= this.win ? 2 : 1);
      }
      // lá rơi khi trúng hoàn hảo
      if (m?.grade === 'perfect' && !this.o.reduced) {
        const k = clamp01((t - b) / 420);
        if (k < 1) for (let j = 0; j < 6; j++) {
          const a = j * 1.05 + 0.4;
          p.bits(x + Math.cos(a) * 22 * k - 2, 48 + Math.sin(a) * 18 * k - 8 * k + 14 * k * k, ['.g.', 'gGg', '.g.'], { g: '#5fbf6a', G: '#d8f5a0' }, 1);
        }
      }
    });
    p.dot(cx, 48, '#ffffff', 4);
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 2. hold_release · Se Ok · giương cung, thả khi vòng ngắm khép

class HoldReleaseGame extends AttackGame {
  limit: number;
  readonly holds = true;
  private readonly fill: number;
  private readonly center: number;
  private readonly zone: number;
  private from = -1;
  private power = -1;
  constructor(o: GameOptions) {
    super(o);
    this.fill = num(o.params, 'fillMs', bySlot(o.slotKind, 780, 900, 1100), 450, 1600);
    this.center = num(o.params, 'center', 0.86, 0.5, 0.95);
    this.zone = num(o.params, ['zone', 'zoneWidth'], 0.14, 0.05, 0.4);
    this.limit = playMs(o.slotKind, 1500, 1800, 2100);
  }
  private at(t: number): number {
    if (this.power >= 0) return this.power;
    if (this.from < 0) return 0;
    const k = (t - this.from) / this.fill;
    return k <= 1 ? 1 - (1 - k) ** 1.6 : 1 + (k - 1) * 0.5;
  }
  down(t: number): void { if (this.from < 0) { this.from = t; this.limit = Math.max(this.limit, Math.min(2450, t + this.fill * 1.2)); this.onMark('tick'); } }
  up(t: number): void {
    if (this.from < 0 || this.power >= 0) return;
    this.power = this.at(t);
    const q = holdQuality(this.power, this.center, this.zone);
    this.mark(t, q === 1 ? 'perfect' : q > 0 ? 'good' : 'off', 196, 46);
    this.end(t);
  }
  step(t: number): void {
    if (this.from >= 0 && this.power < 0 && this.at(t) >= 1.1) this.up(t);
    super.step(t);
  }
  grades(): TimedHitGrade[] { return this.power < 0 ? allGood(this.n) : spreadQuality(holdQuality(this.power, this.center, this.zone), this.n); }
  draw(p: Pen, t: number): void {
    const pw = this.at(t);
    const shot = this.power >= 0;
    const shake = !this.o.reduced && pw > 1 && !shot ? Math.round(Math.sin(t / 18)) : 0;
    const pull = shot ? 0 : Math.min(1, pw) * 26;
    // cung băng
    p.arc(54 + shake, 46, 34, '#2c5f86', -0.22, 0.22, 4);
    p.arc(54 + shake, 46, 34, '#bfeaff', -0.22, 0.22, 2);
    p.rect(86 + shake, 40, 5, 12, '#f2fdff');
    const tipX = 54 + Math.cos(0.22 * Math.PI * 2) * 34;
    const tipY = Math.sin(0.22 * Math.PI * 2) * 34;
    p.line(tipX, 46 - tipY, 60 - pull, 46, '#e8f6ff');
    p.line(tipX, 46 + tipY, 60 - pull, 46, '#e8f6ff');
    // mũi tên
    const ax = shot ? 60 + Math.min(1, (t - this.endedAt) / 90) * 120 : 60 - pull;
    p.rect(ax, 45, 42, 2, '#9fe4ff');
    p.bits(ax + 40, 42, ['#...', '###.', '.###', '####', '.###', '###.', '#...'], { '#': '#f2fdff' }, 1);
    p.bits(ax - 2, 43, ['##.', '.##', '##.'], { '#': '#5fb8ff' }, 1);
    // mắt đích + vòng ngắm khép dần
    p.disc(196, 46, 9, '#162235');
    p.disc(196, 46, 5, '#c8503e');
    p.disc(196, 46, 2, '#ffe0c0');
    const target = 10 + this.zone * 18;
    p.arc(196, 46, target, '#ffe9a0', 0, 1, 2);
    const r = pw <= 0 ? 38 : Math.max(5, 38 - (38 - 10) * (pw / this.center));
    const ok = holdQuality(pw, this.center, this.zone) === 1;
    if (!shot) {
      p.arc(196 + shake, 46, r, ok ? '#ffffff' : pw > 1 ? '#e07060' : '#7fc8f0', 0, 1, ok ? 3 : 2);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.line(196 + dx * r, 46 + dy * r, 196 + dx * (r + 5), 46 + dy * (r + 5), '#e8f6ff');
    }
    // thanh lực
    p.rect(28, 86, 200, 6, '#12202e');
    p.rect(28 + 200 * (this.center - this.zone / 2), 85, 200 * this.zone, 8, '#c9a45c');
    p.rect(28, 87, 200 * Math.min(1, pw), 4, ok ? '#fff6c8' : pw > 1 ? '#e07060' : '#9fe4ff');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 3. charge · Soren · ghép từng phiến băng lên đại kiếm

class ChargeGame extends AttackGame {
  limit: number;
  readonly holds = true;
  private readonly steps: number;
  private readonly stepMs: number;
  private readonly grace: number;
  private from = -1;
  private held = -1;
  private lastStage = 0;
  constructor(o: GameOptions) {
    super(o);
    this.steps = Math.round(num(o.params, 'steps', bySlot(o.slotKind, 2, 3, 4), 1, 5));
    this.stepMs = num(o.params, 'stepMs', bySlot(o.slotKind, 330, 340, 330), 180, 600);
    this.grace = num(o.params, 'graceMs', 260, 120, 600);
    this.limit = playMs(o.slotKind, 1400, 1700, 2100);
  }
  private get stage() { return this.held < 0 ? 0 : chargeStage(this.held, this.steps, this.stepMs, this.grace).stage; }
  down(t: number): void {
    if (this.from >= 0) return;
    this.from = t;
    this.limit = Math.max(this.limit, Math.min(2480, t + this.steps * this.stepMs + this.grace + 30));
    this.onMark('tick');
  }
  up(t: number): void {
    if (this.from < 0 || this.held >= 0) return;
    this.held = t - this.from;
    const r = chargeStage(this.held, this.steps, this.stepMs, this.grace);
    this.mark(t, r.cracked ? 'off' : r.stage === this.steps ? 'perfect' : 'good', 150, 46);
    this.end(t);
  }
  step(t: number): void {
    if (this.from >= 0 && this.held < 0) {
      const s = Math.min(this.steps, Math.floor((t - this.from) / this.stepMs));
      if (s > this.lastStage) { this.lastStage = s; this.onMark('tick'); }
      if (t - this.from > this.steps * this.stepMs + this.grace) this.up(t);
    }
    super.step(t);
  }
  grades(): TimedHitGrade[] { return this.held < 0 ? allGood(this.n) : spreadQuality(this.stage / this.steps, this.n); }
  draw(p: Pen, t: number): void {
    const held = this.held >= 0 ? this.held : this.from >= 0 ? t - this.from : 0;
    const over = held - this.steps * this.stepMs;
    const cracked = over > this.grace;
    const warn = over > 0 && !cracked;
    const shake = warn && !this.o.reduced && this.held < 0 ? Math.round(Math.sin(t / 16)) : 0;
    // chuôi kiếm
    p.rect(18, 43 + shake, 26, 6, '#3c3a52');
    p.rect(18, 44 + shake, 26, 1, '#7d7aa0');
    p.rect(44, 30 + shake, 6, 32, '#8fa6c8');
    p.rect(45, 30 + shake, 2, 32, '#e8f2ff');
    p.disc(16, 46 + shake, 4, '#5fb8ff');
    // lõi kiếm
    p.rect(50, 42 + shake, 176, 8, '#5b7fa6');
    p.rect(50, 43 + shake, 180, 2, '#d7ecff');
    const seg = 176 / this.steps;
    for (let i = 0; i < this.steps; i++) {
      const k = clamp01((held - i * this.stepMs) / this.stepMs);
      const x = 52 + i * seg;
      const done = k >= 1;
      // khung phiến băng
      for (let j = 0; j < seg - 6; j += 4) { p.dot(x + j, 22, '#2f4a66'); p.dot(x + j, 70, '#2f4a66'); }
      if (k <= 0) continue;
      const open = cracked ? 16 : (1 - k) * 16;
      const w = seg - 6;
      const col = done ? (warn ? '#ffd9d0' : '#dff5ff') : '#7fb4dc';
      const edge = done ? '#ffffff' : '#a9d6f5';
      for (let y = 0; y < 14; y++) {
        const inset = Math.round((13 - y) * 0.55);
        p.rect(x + inset, 28 + y - open + shake, w - inset * 2, 1, y < 2 ? edge : y > 10 ? '#4f86b5' : col);
        p.rect(x + inset, 63 - y + open + shake, w - inset * 2, 1, y < 2 ? '#6fa6d6' : y > 10 ? '#4f86b5' : col);
      }
      if (warn) { p.line(x + w * 0.3, 30, x + w * 0.5, 40, '#8c3a3a'); p.line(x + w * 0.5, 40, x + w * 0.4, 62, '#8c3a3a'); }
    }
    // vạch bậc
    const total = this.steps * this.stepMs + this.grace;
    p.rect(28, 84, 200, 6, '#12202e');
    p.rect(28 + (200 * this.steps * this.stepMs) / total, 83, (200 * this.grace) / total, 8, warn ? '#ffe9a0' : '#c9a45c');
    p.rect(28, 85, 200 * clamp01(held / total), 4, cracked ? '#b0564c' : '#dff5ff');
    for (let i = 1; i <= this.steps; i++) p.rect(28 + (200 * i * this.stepMs) / total, 82, 1, 10, '#e8f2ff');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 4. sequence · Kai · dấu chân múa trên cát

class SequenceGame extends AttackGame {
  limit: number;
  readonly needsDirs = true;
  private readonly dirs: Dir[];
  private readonly ok: boolean[] = [];
  constructor(o: GameOptions) {
    super(o);
    this.dirs = randomDirs(Math.round(num(o.params, 'steps', bySlot(o.slotKind, 3, 4, 5), 2, 6)), o.rand);
    this.limit = playMs(o.slotKind, 1500, 1900, 2300);
  }
  private x(i: number): number { return 128 + (i - (this.dirs.length - 1) / 2) * 38; }
  private y(i: number): number { return 46 + (i % 2 ? 6 : -6); }
  down(t: number, input: GameInput): void {
    const i = this.ok.length;
    if (!input.dir || i >= this.dirs.length) return;
    const right = input.dir === this.dirs[i];
    this.ok.push(right);
    this.mark(t, right ? 'perfect' : 'off', this.x(i), this.y(i));
    if (this.ok.length >= this.dirs.length) this.end(t);
  }
  grades(): TimedHitGrade[] {
    return this.ok.length ? spreadSteps(this.dirs.map((_, i) => this.ok[i] === true), this.n) : allGood(this.n);
  }
  draw(p: Pen, t: number): void {
    // dải cát gợn sóng
    for (let y = 16; y < 80; y++) {
      const inset = Math.round(Math.abs(Math.sin(y * 1.7)) * 4);
      p.rect(10 + inset, y, 236 - inset * 2, 1, y % 7 === 0 ? '#8a6531' : y % 7 < 3 ? '#a67c3e' : '#987038');
    }
    for (let i = 0; i < 26; i++) p.rect(16 + ((i * 53) % 224), 20 + ((i * 31) % 54), 5, 1, '#c39a55');
    // vệt lụa vàng nối các bước
    for (let i = 1; i <= this.ok.length; i++) if (i < this.dirs.length) p.line(this.x(i - 1), this.y(i - 1), this.x(i), this.y(i), '#e8c25c', 2);
    this.dirs.forEach((d, i) => {
      const x = this.x(i);
      const y = this.y(i);
      const done = i < this.ok.length;
      const now = i === this.ok.length;
      const good = this.ok[i];
      const bob = now && !this.o.reduced ? Math.round(Math.sin(t / 90)) : 0;
      p.disc(x, y + bob, now ? 16 : 14, now ? '#3a2612' : '#4b3218');
      p.arc(x, y + bob, now ? 16 : 14, done ? (good ? '#ffe9a0' : '#8c4a3c') : now ? '#fff3c0' : '#6d4c22', 0, 1, 2);
      p.arrow(x, y + bob, DIRS.indexOf(d), done ? (good ? '#ffd76a' : '#9c6a5c') : now ? '#ffffff' : '#b58f52', done && good ? '#c98a2c' : now ? '#e0b860' : '#7d5f30', 2);
    });
    timeBar(p, 1 - t / this.limit, '#e8c25c');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 5. sweep · Aurelia · đại kiếm quét từ trăng sang mặt trời

class SweepGame extends AttackGame {
  limit: number;
  private readonly sweeps: number;
  private readonly ms: number;
  private readonly zone: number;
  private readonly centers: number[];
  private readonly hit: (boolean | undefined)[];
  constructor(o: GameOptions) {
    super(o);
    this.sweeps = Math.round(num(o.params, ['sweeps', 'count'], bySlot(o.slotKind, 1, 2, 3), 1, 4));
    this.ms = num(o.params, 'sweepMs', bySlot(o.slotKind, 900, 760, 700), 450, 1200);
    this.zone = num(o.params, ['zone', 'zoneWidth'], 0.13, 0.05, 0.4);
    this.centers = Array.from({ length: this.sweeps }, () => 0.5 + o.rand() * 0.36);
    this.hit = Array.from({ length: this.sweeps }, () => undefined);
    this.limit = Math.min(2480, Math.max(850, this.sweeps * this.ms + 60));
  }
  private idx(t: number): number { return Math.min(this.sweeps - 1, Math.max(0, Math.floor(t / this.ms))); }
  private pos(t: number): number {
    const i = this.idx(t);
    const k = clamp01((t - i * this.ms) / this.ms);
    const e = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
    return e;
  }
  private screen(i: number, u: number): number { return i % 2 ? 1 - u : u; }
  private point(u: number, r: number): [number, number] {
    const a = Math.PI * (1 + u);
    return [128 + Math.cos(a) * r * 1.35, 84 + Math.sin(a) * r];
  }
  down(t: number): void {
    const i = this.idx(t);
    if (t < 0 || this.hit[i] !== undefined) return;
    const u = this.pos(t);
    this.hit[i] = inZone(u, this.centers[i], this.zone);
    const [x, y] = this.point(this.screen(i, u), 62);
    this.mark(t, this.hit[i] ? 'perfect' : 'good', x, y);
    if (i === this.sweeps - 1) this.end(t);
  }
  grades(): TimedHitGrade[] {
    return this.hit.some((h) => h !== undefined) ? spreadSteps(this.hit.map((h) => h === true), this.n) : allGood(this.n);
  }
  draw(p: Pen, t: number): void {
    const i = this.idx(t);
    const sun = i % 2 === 0;
    // vòm trời: nửa trái đêm, nửa phải ngày
    for (let k = 0; k <= 60; k++) {
      const u = k / 60;
      const [x, y] = this.point(u, 62);
      const [x2, y2] = this.point(u, 52);
      p.line(x, y, x2, y2, mix('#22305e', '#7a4a1c', u), 3);
    }
    for (let k = 0; k <= 60; k++) { const [x, y] = this.point(k / 60, 64); p.dot(x, y, mix('#8fa6e8', '#ffd36a', k / 60), 2); }
    // vùng vàng
    const c = this.screen(i, this.centers[i]);
    for (let k = 0; k <= 24; k++) {
      const u = c + (k / 24 - 0.5) * this.zone;
      const [x, y] = this.point(u, 66);
      const [x2, y2] = this.point(u, 48);
      p.line(x, y, x2, y2, sun ? '#ffe27a' : '#dfe8ff', 2);
    }
    // trăng trái, mặt trời phải
    const [mx, my] = this.point(0, 60);
    p.disc(mx - 2, my - 4, 11, '#dfe8ff'); p.disc(mx + 3, my - 7, 9, '#141a30');
    const [sx, sy] = this.point(1, 60);
    p.disc(sx + 2, sy - 4, 10, '#ffd36a'); p.disc(sx + 2, sy - 4, 7, '#fff3c0');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.line(sx + 2 + Math.cos(a) * 12, sy - 4 + Math.sin(a) * 12, sx + 2 + Math.cos(a) * 15, sy - 4 + Math.sin(a) * 15, '#ffd36a', 2); }
    // đại kiếm quét: tàn ảnh + lưỡi
    const u = this.screen(i, this.pos(Math.max(0, t)));
    if (!this.o.reduced) for (let g = 4; g > 0; g--) {
      const back = u - (i % 2 ? -1 : 1) * g * 0.022;
      const [gx, gy] = this.point(clamp01(back), 60);
      p.line(128, 84, gx, gy, g > 2 ? '#3a2c1c' : '#6e5430', 1);
    }
    const [hx, hy] = this.point(u, 70);
    p.line(128, 84, hx, hy, '#4a3a22', 5);
    p.line(128, 84, hx, hy, sun ? '#ffe9a0' : '#e8f0ff', 3);
    p.line(128, 84, hx, hy, '#ffffff', 1);
    p.disc(128, 85, 6, '#7a1f2a'); p.disc(128, 85, 3, '#ffd36a');
    // số lượt còn lại
    for (let k = 0; k < this.sweeps; k++) p.diamond(128 + (k - (this.sweeps - 1) / 2) * 12, 8, 3, this.hit[k] === true ? '#ffe9a0' : this.hit[k] === false ? '#7d8494' : k === i ? '#ffffff' : '#3a3f52');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 6. paint · Karen · kéo cọ theo nét mẫu

class PaintGame extends AttackGame {
  limit: number;
  readonly needsDirs = true;
  private readonly dirs: Dir[];
  private readonly pts: { x: number; y: number }[] = [];
  private at = 0;
  private slips = 0;
  private slipped: boolean[] = [];
  private dragging = false;
  constructor(o: GameOptions) {
    super(o);
    const steps = Math.round(num(o.params, 'steps', bySlot(o.slotKind, 3, 4, 5), 2, 7));
    const path = paintPath(steps, 3, o.rand);
    this.dirs = path.dirs;
    const cols = path.dirs.filter((d) => d === 'right').length;
    let x = 128 - (cols * 34) / 2;
    let y = 22 + path.start * 26;
    this.pts.push({ x, y });
    for (const d of path.dirs) {
      if (d === 'right') x += 34;
      if (d === 'up') y -= 26;
      if (d === 'down') y += 26;
      this.pts.push({ x, y });
    }
    this.limit = playMs(o.slotKind, 1600, 2000, 2400);
  }
  private advance(t: number): void {
    this.slipped[this.at] = this.slips > 0;
    this.slips = 0;
    this.at += 1;
    const q = this.pts[this.at];
    this.mark(t, this.slipped[this.at - 1] ? 'good' : 'perfect', q.x, q.y);
    if (this.at >= this.dirs.length) this.end(t);
  }
  down(t: number, input: GameInput): void {
    if (this.at >= this.dirs.length) return;
    if (input.x !== undefined && input.y !== undefined && !input.dir) { this.dragging = true; this.move(t, input.x, input.y); return; }
    if (!input.dir) return;
    if (input.dir === this.dirs[this.at]) this.advance(t);
    else { this.slips += 1; this.mark(t, 'off', this.pts[this.at].x, this.pts[this.at].y); }
  }
  up(): void { this.dragging = false; }
  move(t: number, x: number, y: number): void {
    if (!this.dragging) return;
    for (let guard = 0; guard < 2 && this.at < this.dirs.length; guard++) {
      const q = this.pts[this.at + 1];
      if (Math.hypot(q.x - x, q.y - y) > 13) break;
      this.advance(t);
    }
  }
  grades(): TimedHitGrade[] {
    return this.at ? spreadSteps(this.dirs.map((_, i) => i < this.at && !this.slipped[i]), this.n) : allGood(this.n);
  }
  draw(p: Pen, t: number): void {
    // khung toan
    p.rect(22, 6, 212, 82, '#5c3d22');
    p.rect(24, 8, 208, 78, '#8a6136');
    p.rect(28, 12, 200, 70, '#efe6d2');
    for (let i = 0; i < 40; i++) p.dot(30 + ((i * 67) % 196), 14 + ((i * 41) % 66), '#e0d4ba');
    const ink = ['#e0564a', '#f0b93a', '#3f8fd6', '#6fbf73', '#b06fd0'];
    // nét mẫu chấm
    for (let i = this.at; i < this.dirs.length; i++) {
      const a = this.pts[i];
      const b = this.pts[i + 1];
      for (let k = 0; k <= 8; k++) p.dot(a.x + ((b.x - a.x) * k) / 8, a.y + ((b.y - a.y) * k) / 8, '#a5977c', 2);
    }
    // nét đã vẽ
    for (let i = 0; i < this.at; i++) {
      const a = this.pts[i];
      const b = this.pts[i + 1];
      const col = ink[i % ink.length];
      p.line(a.x, a.y, b.x, b.y, mix(col, '#1c1420', 0.35), 9);
      p.line(a.x, a.y - 1, b.x, b.y - 1, col, 7);
      p.line(a.x, a.y - 3, b.x, b.y - 3, mix(col, '#ffffff', 0.55), 1);
      if (!this.slipped[i]) { p.dot(b.x + 5, b.y + 7, col, 2); p.dot(b.x - 6, b.y - 6, col, 2); }
    }
    this.pts.forEach((q, i) => {
      if (i < this.at) return;
      p.disc(q.x, q.y, i === this.at + 1 ? 5 : 3, i === this.at + 1 ? '#3b2c20' : '#7d6f58');
      if (i === this.at + 1) p.disc(q.x, q.y, 3, '#ffffff');
    });
    // hướng kế tiếp
    if (this.at < this.dirs.length) {
      const a = this.pts[this.at];
      const d = this.dirs[this.at];
      const b = this.pts[this.at + 1];
      p.arrow((a.x + b.x) / 2, (a.y + b.y) / 2, DIRS.indexOf(d), '#2c2038', '#6b5a7a', 1);
    }
    // đầu cọ
    const q = this.pts[Math.min(this.at, this.pts.length - 1)];
    const col = ink[this.at % ink.length];
    p.line(q.x + 4, q.y - 4, q.x + 18, q.y - 22, '#4a2f1a', 3);
    p.line(q.x + 4, q.y - 5, q.x + 17, q.y - 22, '#b07a42', 1);
    p.bits(q.x - 2, q.y - 6, ['..##', '.###', '###.', '##..'], { '#': col }, 2);
    timeBar(p, 1 - t / this.limit, '#e0a44a');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 7. melody · Mara · bong bóng nốt chạy trên ba dây

class MelodyGame extends AttackGame {
  limit: number;
  private readonly win: number;
  private readonly lanes: number[];
  private readonly nLanes: number;
  private readonly presses: Press[] = [];
  private readonly hum = [-9999, -9999, -9999];
  constructor(o: GameOptions) {
    super(o);
    this.win = num(o.params, 'windowMs', 90, 45, 150);
    this.nLanes = Math.round(num(o.params, 'lanes', 3, 2, 3));
    this.lanes = melodyLanes(o.beats.length, this.nLanes, o.seed);
    this.limit = duringDeadline(o.beats, this.win);
  }
  private y(lane: number): number { return this.nLanes === 2 ? 32 + lane * 34 : 22 + lane * 26; }
  private ok = (pr: Press, i: number) => pr.lane === this.lanes[i];
  down(t: number, input: GameInput): void {
    const lane = this.nLanes === 2 ? (input.lane === 2 ? 1 : input.lane === 0 ? 0 : t % 2 < 1 ? 0 : 1) : input.lane ?? 1;
    this.hum[lane] = t;
    this.presses.push({ t, lane });
    const marks = markBeats(this.presses, this.o.beats, this.win, this.ok);
    const hit = marks.find((m) => m && Math.abs(this.o.beats[m.beat] + m.off - t) < 0.01);
    this.mark(t, !hit ? 'off' : hit.grade === 'perfect' ? 'perfect' : 'good', 58, this.y(lane));
    if (marks[this.n - 1]) this.end(t);
  }
  grades(): TimedHitGrade[] { return gradeBeats(this.presses, this.o.beats, this.win, this.ok); }
  draw(p: Pen, t: number): void {
    const marks = markBeats(this.presses, this.o.beats, this.win, this.ok);
    // khung vỏ ốc
    p.arc(58, 48, 40, '#2a4f86', 0.28, 0.72, 5);
    p.arc(58, 48, 40, '#7fb0e8', 0.28, 0.72, 2);
    p.rect(56, 10, 4, 76, '#15294a');
    p.rect(57, 10, 2, 76, '#e8c4d8');
    const dirs = this.nLanes === 2 ? [3, 1] : [3, 2, 1];
    for (let lane = 0; lane < this.nLanes; lane++) {
      const y = this.y(lane);
      const amp = this.o.reduced ? 0 : Math.max(0, 1 - (t - this.hum[lane]) / 260) * 3;
      for (let x = 60; x < 244; x += 1) p.dot(x, y + Math.sin(x / 5 + t / 22) * amp, x % 3 ? '#5f8fd0' : '#a8c8f0');
      p.disc(58, y, 8, '#0d1a33');
      p.arc(58, y, 8, t - this.hum[lane] < 120 ? '#ffffff' : '#7fb0e8', 0, 1, 2);
      p.disc(26, y, 9, '#12213f');
      p.arrow(26, y, dirs[lane], '#dbe9ff', '#8fb0e0', 1);
    }
    this.o.beats.forEach((b, i) => {
      const m = marks[i];
      const until = b - t;
      const y = this.y(this.lanes[i]);
      if (m) {
        const k = clamp01((t - b - m.off) / 260);
        if (k < 1 && m.grade === 'perfect' && !this.o.reduced) for (let j = 0; j < 7; j++) { const a = j * 0.9; p.arc(58 + Math.cos(a) * 20 * k, y + Math.sin(a) * 16 * k - 6 * k, 2, '#bfe0ff'); }
        return;
      }
      if (until < -this.win || until > 720) return;
      const x = 58 + until * 0.26;
      if (x > 246) return;
      const near = Math.abs(until) <= this.win;
      p.disc(x, y, 8, '#1d3f7a');
      p.arc(x, y, 8, near ? '#ffffff' : '#8fd0ff', 0, 1, near ? 2 : 1);
      p.dot(x - 3, y - 4, '#eaf6ff', 2);
      p.bits(x - 2, y - 4, ['..##', '..#.', '..#.', '###.', '###.', '.#..'], { '#': near ? '#fff0b8' : '#ffd0e4' }, 1);
    });
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 8. draw · Corvin · chờ mắt quạ mở rồi chém

class DrawGame extends AttackGame {
  limit: number;
  private readonly perfect: number;
  private readonly signal: number;
  private readonly feints: number[];
  private react: number | null = null;
  private early = false;
  constructor(o: GameOptions) {
    super(o);
    this.perfect = num(o.params, ['reactMs', 'windowMs'], 270, 150, 500);
    const min = bySlot(o.slotKind, 420, 560, 760);
    const span = bySlot(o.slotKind, 380, 520, 620);
    this.signal = min + o.rand() * span;
    // chiêu cuối có một nhịp nhử: mí mắt rung nhưng không mở
    this.feints = o.slotKind === 'ultimate' ? [this.signal * 0.5] : [];
    this.limit = Math.min(2400, Math.max(1100, this.signal + 560));
  }
  down(t: number): void {
    if (this.react !== null || this.early) return;
    if (t < this.signal) { this.early = true; this.mark(t, 'off', 128, 46); this.end(t); return; }
    this.react = t - this.signal;
    const q = drawQuality(this.react, this.perfect);
    this.mark(t, q === 1 ? 'perfect' : 'good', 128, 46);
    this.end(t);
  }
  private rang = false;
  step(t: number): void {
    if (!this.rang && t >= this.signal) { this.rang = true; this.onMark('tick'); }
    super.step(t);
  }
  grades(): TimedHitGrade[] { return this.early ? allGood(this.n) : spreadQuality(drawQuality(this.react, this.perfect), this.n); }
  draw(p: Pen, t: number): void {
    // màn đêm + trăng khuyết
    p.rect(12, 6, 232, 84, '#0a0714');
    for (let i = 0; i < 22; i++) p.dot(18 + ((i * 71) % 222), 10 + ((i * 37) % 76), i % 4 ? '#2c2148' : '#6b5796');
    p.disc(216, 24, 10, '#cdbcf0'); p.disc(220, 21, 9, '#0a0714');
    const open = t >= this.signal && !this.early;
    const feint = this.feints.some((f) => Math.abs(t - f) < 60);
    const k = open ? clamp01((t - this.signal) / 70) : feint ? 0.14 : 0;
    const h = Math.round(22 * k);
    // mắt
    for (let x = -58; x <= 58; x++) {
      const e = Math.sqrt(Math.max(0, 1 - (x / 58) ** 2));
      const hh = Math.round(h * e);
      if (hh > 0) { p.rect(128 + x, 46 - hh, 1, hh * 2, '#e8dcff'); p.rect(128 + x, 46 - hh, 1, 2, '#8c5ad0'); p.rect(128 + x, 46 + hh - 2, 1, 2, '#8c5ad0'); }
      else p.rect(128 + x, 45 + Math.round((1 - e) * -3), 1, 2, '#4a3478');
    }
    if (h > 6) {
      p.disc(128, 46, Math.min(h, 17), '#7a3fd0');
      p.disc(128, 46, Math.min(h, 13), '#b878ff');
      p.rect(126, 46 - h + 3, 4, h * 2 - 6, '#12081f');
      p.disc(122, 40, 3, '#ffffff');
      // tín hiệu to, rõ
      p.rect(40, 24, 8, 30, '#ffe9a0'); p.rect(40, 60, 8, 8, '#ffe9a0');
      p.rect(208, 40, 8, 20, '#ffe9a0'); p.rect(208, 66, 8, 8, '#ffe9a0');
    } else if (!this.early) {
      // hơi thở chậm khi chờ
      const b = this.o.reduced ? 0 : Math.sin(t / 260) * 2;
      p.arc(128, 46, 66 + b, '#2a1c4a', 0, 1, 1, 0.5);
    }
    // lưỡi hái vung qua khi đã bấm
    if (this.react !== null) {
      const s = clamp01((t - this.endedAt) / 110);
      p.arc(128, 96, 78, '#f3e6ff', 0.58, 0.58 + 0.34 * s, 4, 0.9);
      p.arc(128, 96, 74, '#b878ff', 0.58, 0.58 + 0.34 * s, 2, 0.9);
    }
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 9. alternate · Jung · chém trái, đá phải

class AlternateGame extends AttackGame {
  limit: number;
  private readonly win: number;
  private readonly presses: Press[] = [];
  private first: number | undefined;
  constructor(o: GameOptions) {
    super(o);
    this.win = num(o.params, 'windowMs', 85, 40, 150);
    this.limit = duringDeadline(o.beats, this.win);
  }
  private side(i: number): number { return ((this.first ?? 0) + i) % 2; }
  down(t: number, input: GameInput): void {
    const last = this.presses[this.presses.length - 1]?.lane;
    const lane = input.lane === 0 ? 0 : input.lane === 2 ? 1 : last === undefined ? 0 : 1 - last;
    const pr = { t, lane };
    this.presses.push(pr);
    const marks = markBeats(this.presses, this.o.beats, this.win);
    const hit = marks.find((m) => m && Math.abs(this.o.beats[m.beat] + m.off - t) < 0.01);
    if (hit && this.first === undefined) this.first = (lane + hit.beat) % 2;
    const grade = hit ? gradeAlternate(this.presses, this.o.beats, this.win)[hit.beat] : undefined;
    this.mark(t, !grade ? 'off' : grade === 'perfect' ? 'perfect' : 'good', lane ? 178 : 78, 74);
    if (marks[this.n - 1]) this.end(t);
  }
  grades(): TimedHitGrade[] { return gradeAlternate(this.presses, this.o.beats, this.win); }
  draw(p: Pen, t: number): void {
    // hai làn: trái = kiếm, phải = cước; nền phố đêm, chân trời cam
    for (let y = 6; y < 90; y += 2) p.rect(34, y, 188, 1, mix('#1a1020', '#5a2410', (y - 6) / 84));
    p.line(128, 8, 128, 88, '#ff9a2e');
    for (const lane of [0, 1]) {
      const x = lane ? 178 : 78;
      const last = [...this.presses].reverse().find((q) => q.lane === lane);
      const lit = last && t - last.t < 130;
      p.rect(x - 30, 72, 60, 4, lit ? '#fff0c0' : '#7a3c16');
      p.rect(x - 30, 73, 60, 1, '#ff9a2e');
      p.disc(x, 84, 7, '#1a1020');
      p.arrow(x, 84, lane ? 1 : 3, '#fff0c0', '#ff9a2e', 1);
    }
    const marks = markBeats(this.presses, this.o.beats, this.win);
    this.o.beats.forEach((b, i) => {
      const m = marks[i];
      const until = b - t;
      if (m) return;
      if (until < -this.win || until > 760) return;
      const lane = this.side(i);
      const x = lane ? 178 : 78;
      const y = 74 - until * 0.1;
      const near = Math.abs(until) <= this.win;
      // tàn ảnh kéo theo
      if (!this.o.reduced) for (let g = 3; g > 0; g--) p.arc(x, y - g * 5, 14, g === 3 ? '#3c1a0c' : g === 2 ? '#6e2e10' : '#a8481a', lane ? 0.55 : 0.6, lane ? 0.9 : 0.95, 2);
      p.arc(x, y, 14, near ? '#ffffff' : '#ff9a2e', lane ? 0.55 : 0.6, lane ? 0.9 : 0.95, 4);
      p.arc(x, y - 1, 14, near ? '#fff6d0' : '#ffd76a', lane ? 0.58 : 0.63, lane ? 0.87 : 0.92, 2);
    });
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 10. balance · Park · giữ chốt khiên trong vùng trôi

class BalanceGame extends AttackGame {
  limit: number;
  readonly holds = true;
  private readonly zone: number;
  private readonly force: number;
  private readonly phase: number;
  private pos = 0.5;
  private vel = 0;
  private push = 0;
  private last = -1;
  private inside = 0;
  private total = 0;
  private touched = false;
  private readonly keys = new Set<string>();
  constructor(o: GameOptions) {
    super(o);
    this.zone = num(o.params, ['zone', 'zoneWidth'], 0.3, 0.12, 0.6);
    this.force = num(o.params, 'force', 1, 0.3, 2);
    this.phase = o.rand() * 6.28;
    this.limit = num(o.params, 'durationMs', playMs(o.slotKind, 1300, 1600, 2000), 800, 2400);
  }
  private zoneAt(t: number): number { return 0.5 + Math.sin(t / 430 + this.phase) * 0.22 + Math.sin(t / 260 + this.phase * 2) * 0.07; }
  private sideOf(input: GameInput): number {
    if (input.dir === 'left') return -1;
    if (input.dir === 'right') return 1;
    if (input.x !== undefined) return input.x < 28 + 200 * this.pos ? -1 : 1;
    return input.lane === 0 ? -1 : input.lane === 2 ? 1 : 0;
  }
  down(t: number, input: GameInput): void {
    this.touched = true;
    const side = this.sideOf(input) || (this.zoneAt(t) > this.pos ? 1 : -1);
    this.keys.add(String(side));
    this.push = side;
  }
  up(_t: number, input: GameInput): void {
    const side = this.sideOf(input);
    if (input.x !== undefined || !side) this.keys.clear(); else this.keys.delete(String(side));
    this.push = this.keys.has('1') ? 1 : this.keys.has('-1') ? -1 : 0;
  }
  move(_t: number, x: number): void { if (this.keys.size && this.push) this.push = x < 28 + 200 * this.pos ? -1 : 1; }
  step(t: number): void {
    if (this.last < 0) this.last = t;
    let dt = Math.min(120, Math.max(0, t - this.last));
    this.last = t;
    while (dt > 0) {
      const h = Math.min(8, dt) / 1000;
      dt -= 8;
      const wind = (Math.sin(t / 300 + this.phase * 3) + Math.sin(t / 170 + 1)) * 0.75 * this.force;
      this.vel += (this.push * 7.5 + wind) * h;
      this.vel *= Math.exp(-h * 4.2);
      this.pos += this.vel * h;
      if (this.pos < 0) { this.pos = 0; this.vel = Math.abs(this.vel) * 0.3; }
      if (this.pos > 1) { this.pos = 1; this.vel = -Math.abs(this.vel) * 0.3; }
      this.total += h * 1000;
      if (inZone(this.pos, this.zoneAt(t), this.zone)) this.inside += h * 1000;
    }
    super.step(t);
  }
  grades(): TimedHitGrade[] { return spreadQuality(balanceQuality(this.inside, this.total, this.touched), this.n); }
  draw(p: Pen, t: number): void {
    // mặt khiên tháp
    for (let y = 0; y < 52; y++) {
      const half = y < 30 ? 108 : Math.round(108 - (y - 30) ** 1.35 * 1.2);
      p.rect(128 - half, 14 + y, half * 2, 1, y < 3 ? '#c98a4a' : y > 46 ? '#5a2616' : '#7a3a22');
      p.rect(128 - half, 14 + y, 3, 1, '#d9a05a');
      p.rect(128 + half - 3, 14 + y, 3, 1, '#8c5a2e');
    }
    p.rect(125, 20, 6, 40, '#a8663a'); p.rect(126, 20, 2, 40, '#e0b070');
    for (const [x, y] of [[30, 22], [226, 22], [52, 50], [204, 50]]) { p.disc(x, y, 3, '#d9a05a'); p.dot(x - 1, y - 1, '#fff0c0'); }
    // rãnh
    p.rect(26, 34, 204, 14, '#1d0f0a');
    p.rect(28, 36, 200, 10, '#3a1c10');
    const z = this.zoneAt(t);
    const ok = inZone(this.pos, z, this.zone);
    const zx = 28 + 200 * (z - this.zone / 2);
    p.rect(zx, 36, 200 * this.zone, 10, ok ? '#ffb347' : '#a8602a');
    p.rect(zx, 36, 200 * this.zone, 2, ok ? '#fff0c0' : '#d08a48');
    p.rect(zx, 34, 2, 14, '#ffe0a0'); p.rect(zx + 200 * this.zone - 2, 34, 2, 14, '#ffe0a0');
    // búa chốt
    const x = 28 + 200 * this.pos;
    p.rect(x - 2, 24, 4, 34, '#3c2a1c');
    p.rect(x - 7, 18, 14, 10, '#9aa0aa'); p.rect(x - 7, 18, 14, 3, '#e8eef5'); p.rect(x - 7, 26, 14, 2, '#5b616b');
    p.diamond(x, 41, 3, ok ? '#ffffff' : '#ff8a6a');
    if (this.push && !this.o.reduced) for (let i = 1; i < 5; i++) p.dot(x - this.push * (6 + i * 4), 41 + ((i * 7) % 5) - 2, '#ffb347', 2);
    p.arrow(14, 41, 3, this.push < 0 ? '#ffffff' : '#c98a4a', '#7a4a22', 2);
    p.arrow(242, 41, 1, this.push > 0 ? '#ffffff' : '#c98a4a', '#7a4a22', 2);
    // độ vững
    const q = balanceQuality(this.inside, this.total, this.touched);
    p.rect(68, 78, 120, 6, '#1d0f0a');
    p.rect(69, 79, 118 * q, 4, q >= 1 ? '#ffe9a0' : '#e08a3a');
    timeBar(p, 1 - t / this.limit, '#c98a4a');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 11. tide · Nerio · bấm khi sóng chạm ngọc

class TideGame extends AttackGame {
  limit: number;
  private readonly crests: number[];
  private readonly win: number;
  private readonly period: number;
  private readonly presses: Press[] = [];
  constructor(o: GameOptions) {
    super(o);
    const count = Math.round(num(o.params, ['crests', 'count'], bySlot(o.slotKind, 1, 2, 3), 1, 4));
    this.period = num(o.params, 'periodMs', bySlot(o.slotKind, 720, 680, 620), 420, 1000);
    this.win = num(o.params, 'windowMs', 90, 45, 160);
    this.crests = tideCrests(this.period, Math.max(620, this.period * 0.95), count);
    this.limit = Math.min(2480, this.crests[count - 1] + this.win + 40);
  }
  down(t: number): void {
    this.presses.push({ t });
    const marks = markBeats(this.presses, this.crests, this.win);
    const hit = marks.find((m) => m && Math.abs(this.crests[m.beat] + m.off - t) < 0.01);
    this.mark(t, !hit ? 'off' : hit.grade === 'perfect' ? 'perfect' : 'good', 128, this.level(t));
    if (hit && hit.beat === this.crests.length - 1) this.end(t);
  }
  private amp(t: number): number {
    const i = this.crests.findIndex((c) => t < c + this.period / 2);
    return 16 + (i < 0 ? this.crests.length - 1 : i) * 5;
  }
  private level(t: number): number { return 54 - Math.cos(((t - this.crests[0]) / this.period) * Math.PI * 2) * this.amp(t); }
  grades(): TimedHitGrade[] {
    const marks = markBeats(this.presses, this.crests, this.win);
    return marks.some(Boolean) ? spreadSteps(marks.map((m) => m?.grade === 'perfect'), this.n) : allGood(this.n);
  }
  draw(p: Pen, t: number): void {
    p.rect(14, 4, 228, 86, '#0c2233');
    for (let i = 0; i < 12; i++) p.rect(20 + ((i * 83) % 210), 10 + ((i * 29) % 30), 4, 1, '#1f4a63');
    const marks = markBeats(this.presses, this.crests, this.win);
    const i = this.crests.findIndex((c, k) => !marks[k] && t <= c + this.win);
    const top = 54 - (16 + (i < 0 ? this.crests.length - 1 : i) * 5);
    // cột san hô giữa, ngọc ở đỉnh sóng kế tiếp
    p.rect(124, top, 8, 88 - top, '#8c3c4a'); p.rect(125, top, 2, 88 - top, '#e08a8a');
    for (const [dx, y] of [[-10, 70], [8, 62], [-9, 54]]) if (y > top) { p.rect(128 + dx, y, 8, 4, '#a84c58'); p.rect(128 + dx + (dx < 0 ? 0 : 5), y - 6, 3, 8, '#c9606a'); }
    // sóng
    for (let x = 14; x < 242; x++) {
      const tt = t - (x - 128) * 1.1;
      const y = Math.round(54 - Math.cos(((tt - this.crests[0]) / this.period) * Math.PI * 2) * this.amp(t) * (1 - Math.abs(x - 128) / 420));
      p.rect(x, y, 1, 90 - y, '#14506e');
      p.rect(x, y, 1, 10, '#2b86a8');
      p.rect(x, y, 1, 4, '#6fd8ea');
      p.rect(x, y, 1, (x + Math.floor(t / 60)) % 9 < 4 ? 2 : 1, '#f0fdff');
      if ((x * 7 + Math.floor(t / 90)) % 37 === 0) p.dot(x, Math.min(87, y + 16 + (x % 11)), '#8fe6f0', 2);
    }
    const near = i >= 0 && Math.abs(t - this.crests[i]) <= this.win;
    p.diamond(128, top, 8, '#0c2233');
    p.diamond(128, top, 6, near ? '#ffffff' : '#ffe9a0');
    p.diamond(128, top, 3, near ? '#fff6c8' : '#e0a44a');
    if (near) p.arc(128, top, 13, '#fff6c8', 0, 1, 2);
    this.crests.forEach((_, k) => p.diamond(128 + (k - (this.crests.length - 1) / 2) * 12, 10, 3, marks[k]?.grade === 'perfect' ? '#ffe9a0' : marks[k] ? '#7d8fa0' : k === i ? '#e8fbff' : '#2b4a5e'));
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 12. overheat · Rhea · nung mũi thương sát vạch đỏ

class OverheatGame extends AttackGame {
  limit: number;
  readonly holds = true;
  private readonly redline: number;
  private readonly band: number;
  private heat = 0;
  private holding = false;
  private last = -1;
  private releasedAt = -1;
  private touched = false;
  private burst = false;
  constructor(o: GameOptions) {
    super(o);
    this.redline = num(o.params, ['limit', 'redline'], 0.88, 0.5, 0.97);
    this.band = num(o.params, ['zone', 'zoneWidth'], 0.13, 0.05, 0.35);
    this.limit = num(o.params, 'durationMs', playMs(o.slotKind, 1500, 1800, 2100), 900, 2450);
  }
  down(): void { if (this.endedAt < 0) { this.holding = true; this.touched = true; this.releasedAt = -1; } }
  up(t: number): void { this.holding = false; this.releasedAt = t; }
  step(t: number): void {
    if (this.last < 0) this.last = t;
    let dt = Math.min(120, Math.max(0, t - this.last));
    this.last = t;
    if (this.endedAt >= 0) return;
    while (dt > 0) {
      const h = Math.min(8, dt) / 1000;
      dt -= 8;
      this.heat += this.holding ? (0.5 + this.heat * 0.85) * h : -0.16 * h;
      this.heat = Math.max(0, this.heat);
    }
    if (this.heat > this.redline) { this.burst = true; this.mark(t, 'off', 28 + 200 * this.redline, 44); this.end(t); return; }
    if (!this.holding && this.releasedAt >= 0 && t - this.releasedAt > 300 && heatQuality(this.heat, this.redline, this.band) === 1) { this.close(t); return; }
    if (t >= this.limit) this.close(t);
  }
  private close(t: number): void {
    if (this.endedAt >= 0) return;
    const q = heatQuality(this.heat, this.redline, this.band);
    if (this.touched) this.mark(t, q === 1 ? 'perfect' : 'good', 28 + 200 * this.heat, 44);
    this.end(t);
  }
  grades(): TimedHitGrade[] {
    return !this.touched || this.burst ? allGood(this.n) : spreadQuality(heatQuality(this.heat, this.redline, this.band), this.n);
  }
  draw(p: Pen, t: number): void {
    // lò rèn
    p.rect(14, 12, 228, 64, '#22100c');
    p.rect(14, 12, 228, 3, '#4a2418'); p.rect(14, 73, 228, 3, '#120806');
    for (let i = 0; i < 12; i++) p.rect(18 + i * 19, 17, 16, 5, i % 2 ? '#3a1c14' : '#311710');
    // lửa dâng theo nhiệt
    for (let x = 20; x < 236; x += 4) {
      const f = this.o.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(x * 0.9 + t / 70) * Math.sin(x * 0.37 + t / 110);
      const hgt = Math.round(4 + this.heat * 24 * (0.45 + f * 0.55));
      p.rect(x, 73 - hgt, 4, hgt, '#a8321a');
      p.rect(x, 73 - Math.round(hgt * 0.65), 4, Math.round(hgt * 0.65), '#ee7a2a');
      p.rect(x + 1, 73 - Math.round(hgt * 0.3), 2, Math.round(hgt * 0.3), '#ffd97a');
    }
    // mũi thương đỏ dần
    const hot = this.heat < 0.5 ? mix('#5a5560', '#c8371f', this.heat * 2) : mix('#c8371f', '#fff0b0', (this.heat - 0.5) * 2.2);
    p.rect(22, 42, 120, 5, '#5a3a22'); p.rect(22, 43, 120, 1, '#a07040');
    p.rect(140, 38, 6, 13, '#c9a45c');
    for (let i = 0; i < 70; i++) { const half = i < 20 ? 5 + i * 0.3 : 11 * (1 - (i - 20) / 50); p.rect(146 + i, 44 - half, 1, half * 2 + 1, hot); p.rect(146 + i, 44 - half, 1, 1, mix(hot, '#ffffff', 0.5)); }
    if (this.burst) for (let i = 0; i < 10; i++) { const a = i * 0.63; const r = 10 + clamp01((t - this.endedAt) / 180) * 26; p.disc(180 + Math.cos(a) * r, 44 + Math.sin(a) * r * 0.7, 4, i % 2 ? '#ffb347' : '#7a4a3a'); }
    // nhiệt kế
    p.rect(26, 80, 204, 10, '#0f0706');
    for (let i = 0; i < 200; i += 2) if (i / 200 < this.heat) p.rect(28 + i, 82, 2, 6, i / 200 > this.redline - this.band ? '#ffe9a0' : mix('#7a2a1a', '#ff8a3a', i / 170));
    p.rect(28 + 200 * (this.redline - this.band), 80, 200 * this.band, 2, '#ffe27a');
    p.rect(28 + 200 * (this.redline - this.band), 88, 200 * this.band, 2, '#ffe27a');
    p.rect(28 + 200 * this.redline, 77, 3, 15, '#ff2a2a');
    p.rect(26, 92, 204 * clamp01(1 - t / this.limit), 1, '#a07040');
    this.drawFlashes(p, t);
  }
}

// ===================================================================== 13. clock · Luma · bấm khi hai kim trùng nhau

class ClockGame extends AttackGame {
  limit: number;
  private readonly meets: number[];
  private readonly win: number;
  private readonly fast: number;
  private readonly slow = 5200;
  private readonly gap: number;
  private readonly base: number;
  private readonly presses: Press[] = [];
  constructor(o: GameOptions) {
    super(o);
    const count = Math.round(num(o.params, 'count', bySlot(o.slotKind, 1, 2, 3), 1, 4));
    this.fast = num(o.params, 'fastMs', bySlot(o.slotKind, 900, 780, 600), 420, 1400);
    this.win = num(o.params, 'windowMs', 85, 45, 160);
    this.gap = 0.72;
    this.base = o.rand();
    this.meets = clockMeets(this.fast, this.slow, this.gap, count);
    this.limit = Math.min(2480, Math.max(900, this.meets[count - 1] + this.win + 40));
  }
  down(t: number): void {
    this.presses.push({ t });
    const marks = markBeats(this.presses, this.meets, this.win);
    const hit = marks.find((m) => m && Math.abs(this.meets[m.beat] + m.off - t) < 0.01);
    const a = (this.base + this.gap + t / this.slow - 0.25) * Math.PI * 2;
    this.mark(t, !hit ? 'off' : hit.grade === 'perfect' ? 'perfect' : 'good', 128 + Math.cos(a) * 24, 48 + Math.sin(a) * 24);
    if (hit && hit.beat === this.meets.length - 1) this.end(t);
  }
  grades(): TimedHitGrade[] {
    const marks = markBeats(this.presses, this.meets, this.win);
    return marks.some(Boolean) ? spreadSteps(marks.map((m) => m?.grade === 'perfect'), this.n) : allGood(this.n);
  }
  private gear(p: Pen, cx: number, cy: number, r: number, teeth: number, rot: number, col: string, dark: string): void {
    p.disc(cx, cy, r, dark);
    p.arc(cx, cy, r, col, 0, 1, 2);
    for (let i = 0; i < teeth; i++) { const a = (i / teeth + rot) * Math.PI * 2; p.rect(cx + Math.cos(a) * (r + 2) - 2, cy + Math.sin(a) * (r + 2) - 2, 4, 4, col); }
    p.disc(cx, cy, r * 0.3, col); p.disc(cx, cy, Math.max(1, r * 0.15), dark);
  }
  draw(p: Pen, t: number): void {
    const spin = this.o.reduced ? 0 : t / 2600;
    this.gear(p, 60, 60, 18, 10, spin, '#b58ad8', '#2a1a40');
    this.gear(p, 196, 34, 22, 12, -spin, '#8f6ac0', '#231538');
    this.gear(p, 200, 74, 11, 8, spin * 1.8, '#c9a45c', '#3a2a18');
    p.disc(128, 48, 45, '#1b1030');
    p.arc(128, 48, 44, '#e0b8ff', 0, 1, 3);
    p.arc(128, 48, 40, '#4f3478', 0, 1, 1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.line(128 + Math.cos(a) * 36, 48 + Math.sin(a) * 36, 128 + Math.cos(a) * (i % 3 ? 38 : 33), 48 + Math.sin(a) * (i % 3 ? 38 : 33), i % 3 ? '#9a78c8' : '#ffe0a0', i % 3 ? 1 : 2);
    }
    const marks = markBeats(this.presses, this.meets, this.win);
    const i = this.meets.findIndex((m, k) => !marks[k] && t <= m + this.win);
    const slowA = (this.base + this.gap + t / this.slow - 0.25) * Math.PI * 2;
    const fastA = (this.base + t / this.fast - 0.25) * Math.PI * 2;
    const near = i >= 0 && Math.abs(t - this.meets[i]) <= this.win;
    // vệt kim nhanh
    if (!this.o.reduced) for (let g = 6; g > 0; g--) { const a = fastA - g * 0.07; p.line(128, 48, 128 + Math.cos(a) * 34, 48 + Math.sin(a) * 34, g > 3 ? '#2f1c4c' : '#5a3a8a'); }
    p.line(128, 48, 128 + Math.cos(slowA) * 24, 48 + Math.sin(slowA) * 24, '#3a2a18', 5);
    p.line(128, 48, 128 + Math.cos(slowA) * 24, 48 + Math.sin(slowA) * 24, '#ffd76a', 3);
    p.diamond(Math.round(128 + Math.cos(slowA) * 27), Math.round(48 + Math.sin(slowA) * 27), 4, near ? '#ffffff' : '#ffd76a');
    p.line(128, 48, 128 + Math.cos(fastA) * 36, 48 + Math.sin(fastA) * 36, near ? '#ffffff' : '#e8d4ff', 2);
    p.disc(128, 48, 4, '#e0b8ff'); p.disc(128, 48, 2, '#1b1030');
    if (near) p.arc(128, 48, 47, '#fff6c8', 0, 1, 2);
    this.meets.forEach((_, k) => p.diamond(30, 24 + k * 14, 4, marks[k]?.grade === 'perfect' ? '#ffe9a0' : marks[k] ? '#8a7f9c' : k === i ? '#ffffff' : '#3a2a55'));
    this.drawFlashes(p, t);
  }
}

// =====================================================================

const GAMES: Record<AttackCommandType, new (o: GameOptions) => AttackGame> = {
  rhythm: RhythmGame, hold_release: HoldReleaseGame, charge: ChargeGame, sequence: SequenceGame, sweep: SweepGame, paint: PaintGame,
  melody: MelodyGame, draw: DrawGame, alternate: AlternateGame, balance: BalanceGame, tide: TideGame, overheat: OverheatGame, clock: ClockGame,
};

export function createAttackGame(type: AttackCommandType, o: GameOptions): AttackGame {
  return new (GAMES[type] ?? RhythmGame)(o);
}

export interface TypeUi {
  /** gợi ý phím: 'main' = phím đánh, 'dirs' = mũi tên, 'lr' = trái phải, 'lanes' = ba dây */
  keys: 'main' | 'hold' | 'dirs' | 'lr' | 'lanes';
  color: string;
  /** câu ngắn khi agent 5 không ghi howVi */
  hintVi: string;
  hintTouchVi: string;
}

export const TYPE_UI: Record<AttackCommandType, TypeUi> = {
  rhythm: { keys: 'main', color: '#8dffb0', hintVi: 'Bấm đúng lúc luồng gió chạm từng viên ngọc.', hintTouchVi: 'Chạm đúng lúc luồng gió tới ngọc.' },
  hold_release: { keys: 'hold', color: '#9fe4ff', hintVi: 'Giữ để giương cung, thả khi hai vòng ngắm trùng nhau.', hintTouchVi: 'Giữ màn hình, thả khi hai vòng trùng nhau.' },
  charge: { keys: 'hold', color: '#dff5ff', hintVi: 'Giữ để ghép băng, thả trong vạch vàng trước khi nứt.', hintTouchVi: 'Giữ màn hình, thả trong vạch vàng.' },
  sequence: { keys: 'dirs', color: '#ffd76a', hintVi: 'Bấm các mũi tên theo thứ tự điệu múa.', hintTouchVi: 'Vuốt theo hướng mũi tên.' },
  sweep: { keys: 'main', color: '#ffe27a', hintVi: 'Bấm khi lưỡi kiếm quét vào vùng sáng.', hintTouchVi: 'Chạm khi kiếm vào vùng sáng.' },
  paint: { keys: 'dirs', color: '#f0b93a', hintVi: 'Vẽ theo nét chấm bằng phím mũi tên, hoặc kéo chuột.', hintTouchVi: 'Kéo ngón tay theo nét chấm.' },
  melody: { keys: 'lanes', color: '#8fd0ff', hintVi: 'Bấm đúng dây khi bong bóng nốt chạm vòng tròn.', hintTouchVi: 'Chạm đúng dây khi nốt tới vòng.' },
  draw: { keys: 'main', color: '#c08cff', hintVi: 'Chờ mắt quạ mở rồi bấm thật nhanh. Đừng bấm sớm.', hintTouchVi: 'Chờ mắt quạ mở rồi chạm thật nhanh.' },
  alternate: { keys: 'lr', color: '#ff9a2e', hintVi: 'Bấm luân phiên trái và phải theo nhịp chém.', hintTouchVi: 'Chạm luân phiên nửa trái, nửa phải.' },
  balance: { keys: 'lr', color: '#ffb347', hintVi: 'Giữ trái / phải để chốt búa nằm trong vùng sáng.', hintTouchVi: 'Giữ bên trái hoặc phải để kéo chốt búa.' },
  tide: { keys: 'main', color: '#6fd8ea', hintVi: 'Bấm khi ngọn sóng chạm viên ngọc.', hintTouchVi: 'Chạm khi sóng tới ngọc.' },
  overheat: { keys: 'hold', color: '#ff8a3a', hintVi: 'Giữ để nung, dừng sát vạch đỏ. Vượt vạch là hụt.', hintTouchVi: 'Giữ để nung, thả sát vạch đỏ.' },
  clock: { keys: 'main', color: '#e0b8ff', hintVi: 'Bấm khi hai kim đồng hồ trùng nhau.', hintTouchVi: 'Chạm khi hai kim trùng nhau.' },
};

export { PH, PW, beatReach };
