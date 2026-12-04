/**
 * Lõi mô phỏng né đòn thời gian thực và Loạn Đả. Không dùng DOM, three.js, giờ máy hay Math.random:
 * cùng mẫu đòn + cùng phím (kèm mốc giờ) thì luôn ra cùng điểm. Chạy được trong Node để kiểm.
 *
 * Giờ tính bằng ms so với `motion.startMs` của đòn (nhịp i nằm ở `beats[i]`), nên có thể âm trong lúc báo đòn.
 * Sân: x -1 (trái) … 1 (phải), z -1 (phía địch) … 1 (phía máy quay), người chơi bắt đầu ở (0, 0).
 * Góc theo độ: 0 = sang phải, 90 = về phía máy quay, -90 = về phía địch.
 */

import type { DefenseGrade } from '../../../shared/src/expedition/types';
import type { AssaultResult, Hazard, HazardAnswer, RealtimePattern } from '../../../shared/src/expedition/zone-types';

// ===================================================================== thông số

/** Mọi con số cảm giác chơi. Đơn vị: đơn vị sân, ms. */
export const RT = {
  STEP: 8,
  /** bán kính thân dùng để tính trúng (nhỏ hơn hình vẽ, dễ thở cho người chơi) */
  HURT: 0.05,
  /** mép sân */
  EDGE: 0.96,
  SPEED: 1.55,
  ACCEL_MS: 55,
  DASH_MS: 220,
  DASH_DIST: 0.62,
  DASH_IFRAME: 260,
  DASH_COOLDOWN: 520,
  /** bấm lướt trễ bấy lâu sau khi chạm vẫn tính là né */
  DASH_LATE: 90,
  JUMP_MS: 520,
  JUMP_CLEAR_FROM: 70,
  JUMP_CLEAR_TO: 440,
  JUMP_LATE: 60,
  /** Đỡ: lệch không quá bấy lâu quanh lúc chạm (khớp cửa sổ kiểu cũ) */
  PARRY: 130,
  PARRY_PERFECT: 55,
  /** Phản nhịp thường: cửa sổ hẹp hơn Đỡ */
  RIPOSTE: 85,
  COUNTER: 170,
  /** Đỡ / Phản hụt: khoá bấy lâu kể từ lúc bấm */
  WHIFF: 430,
  /** phím bấm sớm được giữ lại bấy lâu */
  BUFFER: 140,
  /** né sát nút: lướt / rời vùng trong khoảng này trước khi chạm */
  CLOSE_CALL: 130,
  STUN: 120,
  HIT_SAFE: 160,
  ACTIVE: 110,
  BEAM_ACTIVE: 380,
  /** chỗ đứng của địch trên sân */
  FOE_Z: -1.5,
  /** tối thiểu từ lúc báo tới lúc nguy hiểm */
  WARN_MIN: 420,
  WARN_MIN_WIDE: 520,
  WARN_MIN_SPECIAL: 760,
  /** địch tung đòn không sớm hơn bấy lâu sau khi lượt bắt đầu */
  LEAD_MIN: 380,
} as const;

export const SHAPES = ['circle', 'line', 'cone', 'ring', 'sweep', 'projectile', 'wall', 'safe_zone', 'chase', 'grid', 'shockwave', 'beam', 'all'] as const;
export type RtShape = (typeof SHAPES)[number];
export const SHAPE_ID: Readonly<Record<RtShape, number>> = Object.fromEntries(SHAPES.map((s, i) => [s, i])) as Record<RtShape, number>;
const K = SHAPE_ID;

export const ANSWER_BIT: Readonly<Record<HazardAnswer, number>> = { move: 1, jump: 2, dash: 4, parry: 8, counter: 16 };
export const MAX_SUB = 9;

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

// ===================================================================== hiểm hoạ

export interface LiveHazard {
  id: number;
  beat: number;
  kind: number;
  /** mốc nhịp */
  t: number;
  warnAt: number;
  /** quãng có thể chạm người */
  from: number;
  to: number;
  lockAt: number;
  /** thông số gốc */
  x: number; z: number; r: number; w: number; a0: number; a1: number; speed: number; n: number;
  /** góc xếp các vòng con (có hạt giống) */
  spin: number;
  aimed: boolean;
  answers: number;
  special: boolean;
  warnFx: string | undefined;
  hitFx: string | undefined;
  /** sau khi khoá mục tiêu */
  cx: number; cz: number; la: number;
  locked: boolean;
  warned: boolean;
  struck: boolean;
  /** 0 chưa xong, 1 né, 2 đỡ, 3 trúng, 4 phản */
  result: 0 | 1 | 2 | 3 | 4;
  contactAt: number;
  /** lần gần nhất người chơi còn đứng trong vùng */
  insideAt: number;
  resolvedAt: number;
}

const NONE = -1e9;

/** Đọc một hiểm hoạ của mẫu đòn thành dữ liệu chạy, kèm các giới hạn công bằng. */
function compileHazard(h: Hazard, id: number, beatT: number, special: boolean, o: { size: number; warn: number; rnd: () => number }): LiveHazard {
  const kind = special ? K.all : K[h.shape] ?? K.circle;
  let r = 0, w = 0, a0 = 0, a1 = 0, speed = 0, x = h.x ?? 0, z = h.z ?? 0;
  const aimed = Boolean(h.aimed);
  switch (kind) {
    case K.circle: r = h.radius ?? 0.4; w = h.width ?? 0.55; break;
    case K.line: r = h.radius ?? 0.62; w = h.width ?? 0.36; a0 = h.angle ?? 90; break;
    case K.cone: z = h.z ?? RT.FOE_Z; r = h.radius ?? 3; w = h.width ?? 50; a0 = h.angle ?? 90; break;
    case K.ring: r = h.radius ?? 0.8; w = h.width ?? 0.35; break;
    case K.safe_zone: r = h.radius ?? 0.4; w = h.width ?? 0.8; break;
    case K.grid: w = h.width ?? 0.5; break;
    case K.chase: r = h.radius ?? 0.34; speed = h.speed ?? 0.9; break;
    case K.sweep: z = h.z ?? RT.FOE_Z; w = h.width ?? 0.3; a0 = h.angle ?? 35; a1 = h.sweepTo ?? 145; speed = h.speed ?? 1.4; break;
    case K.projectile: z = h.z ?? RT.FOE_Z; r = h.radius ?? 0.1; w = h.width ?? 24; a0 = h.angle ?? 90; speed = h.speed ?? 1.9; break;
    case K.shockwave: z = h.z ?? -1.3; w = h.width ?? 0.16; speed = h.speed ?? 1.8; break;
    case K.wall: w = h.width ?? 0.2; a0 = h.angle ?? 90; speed = h.speed ?? 1.5; r = h.radius ?? 0; break;
    case K.beam: z = h.z ?? RT.FOE_Z; w = h.width ?? 0.26; a0 = h.angle ?? 90; a1 = h.sweepTo ?? a0; break;
    default: break;
  }
  speed = clamp(speed, 0.3, 4);
  const n = Math.round(clamp(h.count ?? 1, kind === K.grid ? 0 : 1, MAX_SUB));
  // cửa sổ rộng hơn (mức dễ) thì vùng trúng hẹp lại một chút
  if (kind === K.safe_zone) r /= o.size;
  else if (kind === K.circle || kind === K.chase || kind === K.projectile) r *= o.size;
  else if (kind === K.line || kind === K.beam || kind === K.sweep || kind === K.wall || kind === K.shockwave) w *= o.size;
  if (kind === K.wall && r > 0) r /= o.size;

  let from = beatT, to = beatT + RT.ACTIVE;
  if (kind === K.sweep) {
    const dur = clamp((Math.abs(a1 - a0) / (speed * 100)) * 1000, 420, 2400);
    from = beatT - dur / 2; to = beatT + dur / 2;
  } else if (kind === K.projectile) {
    const dist = Math.hypot(x, z);
    from = beatT - (dist / speed) * 1000; to = from + ((dist + 1.9) / speed) * 1000;
  } else if (kind === K.shockwave) {
    const dist = Math.hypot(x, z);
    from = beatT - (dist / speed) * 1000; to = from + ((dist + 1.5) / speed) * 1000;
  } else if (kind === K.wall) {
    from = beatT - (1.35 / speed) * 1000; to = beatT + (1.35 / speed) * 1000;
  } else if (kind === K.beam) to = beatT + RT.BEAM_ACTIVE;
  else if (kind === K.all) to = beatT + 24;

  const wide = kind === K.safe_zone || kind === K.grid || kind === K.beam || kind === K.wall;
  // đòn di động báo trước từ lúc nó bắt đầu bay; phần còn lại là thời gian nó chạy tới người chơi
  const travel = kind === K.wall || kind === K.shockwave || kind === K.projectile || kind === K.sweep;
  const min = (special ? RT.WARN_MIN_SPECIAL : wide && !travel ? RT.WARN_MIN_WIDE : travel ? 260 : RT.WARN_MIN) * o.warn;
  const warnAt = Math.min(beatT - (h.warnMs || 0) * o.warn, from - min);
  const answers = special ? ANSWER_BIT.counter : h.answers.reduce((s, a) => s | (ANSWER_BIT[a] ?? 0), 0);
  return {
    id, beat: h.beat, kind, t: beatT, warnAt, from, to,
    lockAt: kind === K.projectile ? from : warnAt,
    x, z, r, w, a0: a0 * RAD, a1: a1 * RAD, speed, n, spin: o.rnd() * TAU, aimed, answers: answers || ANSWER_BIT.dash, special,
    warnFx: h.warnFx, hitFx: h.hitFx,
    cx: x, cz: z, la: a0 * RAD, locked: false, warned: false, struck: false, result: 0, contactAt: NONE, insideAt: NONE, resolvedAt: NONE,
  };
}

/** Khoá mục tiêu: ghi chỗ nổ / hướng bắn. */
function lockHazard(h: LiveHazard, px: number, pz: number): void {
  h.locked = true;
  h.cx = h.x; h.cz = h.z; h.la = h.a0;
  if (!h.aimed) return;
  switch (h.kind) {
    case K.circle: case K.line: case K.ring: case K.safe_zone: h.cx = px + h.x; h.cz = pz + h.z; break;
    case K.cone: case K.projectile: case K.beam: h.la = Math.atan2(pz - h.z, px - h.x); break;
    case K.grid: h.cx = px; h.cz = pz; break;
    default: break;
  }
  if (h.kind === K.safe_zone) {
    // chỗ trú nằm trong sân và không quá xa
    h.cx = clamp(h.cx, -0.8, 0.8); h.cz = clamp(h.cz, -0.8, 0.8);
  }
}

/** Góc hiện tại của cánh tay quay / tia đang quét. */
export function hazardAngle(h: LiveHazard, t: number): number {
  if (h.kind === K.sweep) return h.a0 + (h.a1 - h.a0) * clamp((t - h.from) / (h.to - h.from), 0, 1);
  if (h.kind === K.beam) return h.la + (h.a1 - h.a0) * clamp((t - h.t) / RT.BEAM_ACTIVE, 0, 1);
  return h.la;
}
/** Bán kính sóng loang / vị trí tường theo hướng chạy / quãng đạn đã bay. */
export function hazardTravel(h: LiveHazard, t: number): number {
  if (h.kind === K.wall) return ((t - h.t) / 1000) * h.speed;
  return ((t - h.from) / 1000) * h.speed;
}
/** Hướng bay của viên đạn thứ i. */
export function bulletAngle(h: LiveHazard, i: number): number {
  return h.la + (h.n > 1 ? (i / (h.n - 1) - 0.5) * h.w * RAD : 0);
}
/** Lệch của hình con thứ i so với tâm. */
export function subOffset(h: LiveHazard, i: number, out: { x: number; z: number }): void {
  if (i === 0) { out.x = 0; out.z = 0; return; }
  const a = h.spin + ((i - 1) / Math.max(1, h.n - 1)) * TAU;
  out.x = Math.cos(a) * h.w; out.z = Math.sin(a) * h.w;
}
const sub = { x: 0, z: 0 };

/** Điểm (px, pz) bán kính pr có đang nằm trong vùng nguy hiểm không? */
export function hazardTouches(h: LiveHazard, t: number, px: number, pz: number, pr: number): boolean {
  const dx = px - h.cx, dz = pz - h.cz;
  switch (h.kind) {
    case K.all: return true;
    case K.circle: case K.chase: {
      for (let i = 0; i < (h.kind === K.chase ? 1 : h.n); i++) {
        subOffset(h, i, sub);
        if (Math.hypot(dx - sub.x, dz - sub.z) < h.r + pr) return true;
      }
      return false;
    }
    case K.line: {
      const d = -dx * Math.sin(h.la) + dz * Math.cos(h.la);
      for (let i = 0; i < h.n; i++) if (Math.abs(d - (i - (h.n - 1) / 2) * h.r) < h.w / 2 + pr) return true;
      return false;
    }
    case K.cone: {
      const d = Math.hypot(dx, dz);
      if (d > h.r + pr) return false;
      if (d < pr) return true;
      let da = Math.atan2(dz, dx) - h.la;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      return Math.abs(da) < (h.w * RAD) / 2 + Math.asin(Math.min(1, pr / d));
    }
    case K.ring: {
      const d = Math.hypot(dx, dz);
      return d < h.r + pr && d > h.r - h.w - pr;
    }
    case K.safe_zone: {
      for (let i = 0; i < h.n; i++) {
        subOffset(h, i, sub);
        if (Math.hypot(dx - sub.x, dz - sub.z) < h.r) return false;
      }
      return true;
    }
    case K.grid: {
      // chỉ tính theo tâm người: đứng mép ô an toàn vẫn thoát
      const ix = Math.floor((px + 4) / h.w), iz = Math.floor((pz + 4) / h.w);
      return (ix + iz + h.n) % 2 === 0;
    }
    case K.sweep: case K.beam: {
      const a = hazardAngle(h, t);
      const along = dx * Math.cos(a) + dz * Math.sin(a);
      if (along < -pr) return false;
      return Math.abs(-dx * Math.sin(a) + dz * Math.cos(a)) < h.w / 2 + pr;
    }
    case K.projectile: {
      const d = hazardTravel(h, t);
      if (d < 0) return false;
      for (let i = 0; i < h.n; i++) {
        const a = bulletAngle(h, i);
        if (Math.hypot(dx - Math.cos(a) * d, dz - Math.sin(a) * d) < h.r + pr) return true;
      }
      return false;
    }
    case K.shockwave: {
      const R = hazardTravel(h, t);
      return R > 0.12 && Math.abs(Math.hypot(dx, dz) - R) < h.w / 2 + pr * 0.5;
    }
    case K.wall: {
      const c = Math.cos(h.la), s = Math.sin(h.la);
      if (Math.abs(px * c + pz * s - hazardTravel(h, t)) >= h.w / 2 + pr * 0.5) return false;
      if (h.r > 0) {
        // khe hở: toạ độ dọc tường, hướng 90° thì đúng bằng trục x
        const along = px * s - pz * c;
        if (Math.abs(along - h.x) < h.r - pr) return false;
      }
      return true;
    }
    default: return false;
  }
}

/** Hiểm hoạ nổ tại chỗ (vùng đứng yên lúc nổ): dùng để tính "né sát nút" khi rời vùng. */
function isStill(kind: number): boolean {
  return kind === K.circle || kind === K.line || kind === K.cone || kind === K.ring || kind === K.safe_zone || kind === K.grid || kind === K.chase || kind === K.beam;
}

// ===================================================================== người chơi

export type RtPose = 'idle' | 'run' | 'dash' | 'side' | 'roll' | 'jump' | 'guard' | 'parry' | 'counter' | 'hurt';
export type RtKey = 'left' | 'right' | 'up' | 'down' | 'dash' | 'jump' | 'parry' | 'counter' | 'light' | 'heavy' | 'finisher';
const KEY_ID: Readonly<Record<RtKey, number>> = { left: 0, right: 1, up: 2, down: 3, dash: 4, jump: 5, parry: 6, counter: 7, light: 8, heavy: 9, finisher: 10 };
const AXIS_KEY = 20;
const QUEUE = 96;

export type RtEventType =
  | 'warn' | 'strike' | 'contact' | 'grade' | 'parry' | 'dodge' | 'close_call' | 'counter' | 'hit' | 'whiff'
  | 'dash' | 'jump' | 'land' | 'guard' | 'swing' | 'assault_hit' | 'weak_hit' | 'weak_move' | 'finisher_ready' | 'finisher' | 'done';
export interface RtEvent { type: RtEventType; t: number; beat: number; hazard: number; perfect: boolean; a: number; b: number }

/** Vòng sự kiện cố định: không cấp phát lúc chạy. */
class EventRing {
  readonly list: RtEvent[] = Array.from({ length: 64 }, () => ({ type: 'done', t: 0, beat: -1, hazard: -1, perfect: false, a: 0, b: 0 }));
  head = 0;
  tail = 0;
  push(type: RtEventType, t: number, beat = -1, hazard = -1, perfect = false, a = 0, b = 0): void {
    const e = this.list[this.head % 64];
    e.type = type; e.t = t; e.beat = beat; e.hazard = hazard; e.perfect = perfect; e.a = a; e.b = b;
    this.head++;
    if (this.head - this.tail > 64) this.tail = this.head - 64;
  }
  next(): RtEvent | undefined {
    if (this.tail >= this.head) return undefined;
    return this.list[this.tail++ % 64];
  }
}

/** Phần chung của hai chế độ: hàng đợi phím, đi, lướt, nhảy, va mép sân. */
abstract class FieldSim {
  t: number;
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  /** 0..1: độ cao khi nhảy */
  y = 0;
  /** hướng nhìn ngang gần nhất (-1 trái, 1 phải) */
  face = 1;
  pose: RtPose = 'idle';
  poseAt = NONE;
  dashAt = NONE;
  dashX = 0;
  dashZ = 0;
  jumpAt = NONE;
  protected held = 0;
  protected axisX = 0;
  protected axisZ = 0;
  protected analog = false;
  protected wantDash = NONE;
  protected wantJump = NONE;
  protected stunUntil = NONE;
  protected slowUntil = NONE;
  /** nhật ký phím: [mốc áp dụng, mã, giá trị, z, mốc bấm] */
  readonly log: number[][] = [];
  readonly events = new EventRing();
  done = false;
  private readonly q: { at: number; code: number; v: number; v2: number }[] = Array.from({ length: QUEUE }, () => ({ at: 0, code: 0, v: 0, v2: 0 }));
  private qHead = 0;
  private qTail = 0;

  constructor(start: number) { this.t = start; }

  /** Phím nhấn / nhả. `at` cùng hệ giờ với mô phỏng; phím tới trễ hơn giờ mô phỏng vẫn được tính theo mốc bấm thật. */
  press(key: RtKey, down: boolean, at: number): void { this.enqueue(at, KEY_ID[key], down ? 1 : 0, 0); }
  /** Cần điều khiển (chạm): -1..1 mỗi trục. */
  axis(x: number, z: number, at: number): void { this.enqueue(at, AXIS_KEY, clamp(x, -1, 1), clamp(z, -1, 1)); }
  releaseAll(at: number): void { for (let i = 0; i < 4; i++) this.enqueue(at, i, 0, 0); this.enqueue(at, AXIS_KEY, 0, 0); }

  private enqueue(at: number, code: number, v: number, v2: number): void {
    if (this.qHead - this.qTail >= QUEUE) return;
    const e = this.q[this.qHead % QUEUE];
    e.at = at; e.code = code; e.v = v; e.v2 = v2;
    this.qHead++;
  }

  /** Chạy tới giờ `to`. */
  advance(to: number): void {
    while (!this.done && this.t + RT.STEP <= to) this.step();
  }

  private step(): void {
    this.t += RT.STEP;
    while (this.qTail < this.qHead && this.q[this.qTail % QUEUE].at <= this.t) {
      const e = this.q[this.qTail % QUEUE];
      this.qTail++;
      this.log.push([this.t, e.code, e.v, e.v2, e.at]);
      this.apply(e.code, e.v, e.v2, Math.max(e.at, this.t - 160));
    }
    this.tick();
  }

  /** Phát lại nhật ký: đặt sẵn mọi phím đúng mốc đã áp dụng. */
  static replay<T extends FieldSim>(core: T, log: readonly number[][], to: number): T {
    let i = 0;
    while (!core.done && core.t + RT.STEP <= to) {
      core.t += RT.STEP;
      while (i < log.length && log[i][0] <= core.t) { core.apply(log[i][1], log[i][2], log[i][3], Math.max(log[i][4], core.t - 160)); i++; }
      core.tick();
    }
    return core;
  }

  protected apply(code: number, v: number, v2: number, at: number): void {
    if (code === AXIS_KEY) {
      this.axisX = v; this.axisZ = v2;
      this.analog = v !== 0 || v2 !== 0;
      return;
    }
    if (v) this.held |= 1 << code; else this.held &= ~(1 << code);
    if (!v || code < 4) return;
    if (code === KEY_ID.dash) this.wantDash = at;
    else if (code === KEY_ID.jump) this.wantJump = at;
    else this.action(code, at);
  }

  protected abstract action(code: number, at: number): void;
  protected abstract tick(): void;
  protected onDash(_at: number): void { /* lớp con */ }
  protected onJump(_at: number): void { /* lớp con */ }
  protected speedScale(): number { return 1; }
  protected dashCooldown(): number { return RT.DASH_COOLDOWN; }
  protected canJump(): boolean { return true; }
  /** chặn không cho vào trong thân địch (Loạn Đả) */
  protected bound(): void {
    this.x = clamp(this.x, -RT.EDGE, RT.EDGE);
    this.z = clamp(this.z, -RT.EDGE, RT.EDGE);
  }

  wishX(): number { return this.analog ? this.axisX : ((this.held >> 1) & 1) - (this.held & 1); }
  wishZ(): number { return this.analog ? this.axisZ : ((this.held >> 3) & 1) - ((this.held >> 2) & 1); }
  get dashing(): boolean { return this.t - this.dashAt < RT.DASH_MS; }
  get airborne(): boolean { return this.t - this.jumpAt < RT.JUMP_MS; }
  get invulnerable(): boolean { return this.t - this.dashAt >= 0 && this.t - this.dashAt <= RT.DASH_IFRAME; }
  /** 0..1: lướt đã hồi */
  get dashReady(): number { return clamp((this.t - this.dashAt) / this.dashCooldown(), 0, 1); }
  get heldKeys(): number { return this.held; }

  protected move(): void {
    const t = this.t;
    let wx = this.wishX(), wz = this.wishZ();
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }
    const stunned = t < this.stunUntil;
    // lướt
    if (this.wantDash !== NONE) {
      if (t - this.wantDash > RT.BUFFER) this.wantDash = NONE;
      else if (!stunned && t - this.dashAt >= this.dashCooldown() && !this.airborne) {
        const late = Math.min(this.wantDash, t);
        this.dashAt = t;
        if (len > 0.2) { this.dashX = wx / Math.min(1, len); this.dashZ = wz / Math.min(1, len); }
        else { this.dashX = 0; this.dashZ = 1; }
        const n = Math.hypot(this.dashX, this.dashZ) || 1;
        this.dashX /= n; this.dashZ /= n;
        this.wantDash = NONE;
        this.setPose(len <= 0.2 || this.dashZ > 0.5 ? 'roll' : Math.abs(this.dashX) > 0.72 ? 'side' : 'dash');
        this.events.push('dash', t, -1, -1, false, this.dashX, this.dashZ);
        this.onDash(late);
      }
    }
    // nhảy
    if (this.wantJump !== NONE) {
      if (t - this.wantJump > RT.BUFFER) this.wantJump = NONE;
      else if (!stunned && !this.dashing && t - this.jumpAt >= RT.JUMP_MS + 60 && this.canJump()) {
        const late = Math.min(this.wantJump, t);
        this.jumpAt = t;
        this.wantJump = NONE;
        this.setPose('jump');
        this.events.push('jump', t);
        this.onJump(late);
      }
    }
    const dt = RT.STEP / 1000;
    if (this.dashing) {
      const k = (t - this.dashAt) / RT.DASH_MS;
      const v = (RT.DASH_DIST / (RT.DASH_MS / 1000)) * (1.45 - 0.9 * k);
      this.vx = this.dashX * v; this.vz = this.dashZ * v;
    } else {
      const s = stunned ? 0 : RT.SPEED * this.speedScale() * (t < this.slowUntil ? 0.4 : 1);
      const k = 1 - Math.exp(-RT.STEP / RT.ACCEL_MS);
      this.vx += (wx * s - this.vx) * k;
      this.vz += (wz * s - this.vz) * k;
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.bound();
    const wasUp = this.y > 0;
    const j = (t - this.jumpAt) / RT.JUMP_MS;
    this.y = j >= 0 && j < 1 ? 4 * j * (1 - j) : 0;
    if (wasUp && this.y === 0) this.events.push('land', t);
    if (Math.abs(this.vx) > 0.25) this.face = this.vx > 0 ? 1 : -1;
  }

  protected setPose(p: RtPose): void { this.pose = p; this.poseAt = this.t; }

  /** tư thế đi / đứng khi không có động tác nào giữ */
  protected settlePose(): void {
    const age = this.t - this.poseAt;
    const hold = this.pose === 'hurt' ? 300 : this.pose === 'parry' ? 320 : this.pose === 'counter' ? 420 : this.pose === 'guard' ? 240
      : this.pose === 'dash' || this.pose === 'side' || this.pose === 'roll' ? 290 : this.pose === 'jump' ? RT.JUMP_MS : 0;
    if (age < hold) return;
    const run = Math.hypot(this.vx, this.vz) > 0.28;
    if (run && this.pose !== 'run') this.setPose('run');
    else if (!run && this.pose !== 'idle') this.setPose('idle');
  }
}

// ===================================================================== né đòn

export interface DefenseOptions {
  beats: readonly number[];
  pattern: RealtimePattern;
  /** từ nhịp này là Tuyệt Kỹ: chỉ Phản mới có tác dụng */
  specialFrom?: number;
  seed?: number;
  /** nhân cửa sổ Đỡ / Né / Phản (`difficultyTuningOf(session).window`) */
  window?: number;
}

export class RealtimeDefenseCore extends FieldSim {
  readonly hazards: LiveHazard[] = [];
  readonly grades: (DefenseGrade | undefined)[];
  readonly beats: readonly number[];
  readonly specialFrom: number | undefined;
  /** giờ bắt đầu mô phỏng (thường âm) */
  readonly startT: number;
  readonly endT: number;
  readonly win: { parry: number; perfect: number; riposte: number; counter: number; dashLate: number };
  parryAt = NONE;
  counterAt = NONE;
  private parryOpen = false;
  private counterOpen = false;
  private lockUntil = NONE;
  private safeUntil = NONE;
  /** lần đỡ / phản / trúng gần nhất, cho lớp vẽ */
  lastHitAt = NONE;
  hits = 0;

  constructor(readonly o: DefenseOptions) {
    super(0);
    const k = clamp(o.window ?? 1, 0.6, 2.2);
    this.win = { parry: RT.PARRY * k, perfect: RT.PARRY_PERFECT * Math.max(0.9, Math.min(1.3, k)), riposte: RT.RIPOSTE * k, counter: RT.COUNTER * k, dashLate: RT.DASH_LATE * k };
    this.beats = o.beats;
    this.specialFrom = o.specialFrom;
    this.grades = o.beats.map(() => undefined);
    const rnd = mulberry((o.seed ?? 1) ^ 0x51ed270b);
    const env = { size: clamp(1 / Math.sqrt(k), 0.8, 1.06), warn: clamp(0.75 + k * 0.25, 0.95, 1.25), rnd };
    const covered = new Set<number>();
    for (const h of o.pattern.hazards) {
      const t = o.beats[h.beat];
      if (t === undefined) continue;
      const special = o.specialFrom !== undefined && h.beat >= o.specialFrom;
      if (special && covered.has(h.beat)) continue; // Tuyệt Kỹ: một hiểm hoạ phủ sân là đủ
      covered.add(h.beat);
      this.hazards.push(compileHazard(h, this.hazards.length, t, special, env));
    }
    // nhịp nào mẫu bỏ sót thì thêm vòng tròn nhắm người chơi
    o.beats.forEach((t, beat) => {
      if (covered.has(beat)) return;
      const special = o.specialFrom !== undefined && beat >= o.specialFrom;
      this.hazards.push(compileHazard({ beat, shape: 'circle', warnMs: 600, aimed: true, radius: 0.42, answers: ['move', 'dash', 'parry'] }, this.hazards.length, t, special, env));
    });
    let first = 0, last = 0;
    for (const h of this.hazards) { first = Math.min(first, h.warnAt); last = Math.max(last, h.to); }
    this.startT = Math.min(-RT.LEAD_MIN, Math.floor((first - 140) / RT.STEP) * RT.STEP);
    this.endT = last + this.win.counter + 60;
    this.t = this.startT;
  }

  /** `motion.startMs` nên đặt ở lúc gọi + bấy nhiêu ms để mọi báo đòn đủ giờ. */
  get leadMs(): number { return -this.startT; }

  protected override speedScale(): number { return this.t - this.parryAt < 180 || this.t - this.counterAt < 180 ? 0.45 : 1; }

  protected override action(code: number, at: number): void {
    if (code !== KEY_ID.parry && code !== KEY_ID.counter) return;
    if (this.t < this.lockUntil || this.t < this.stunUntil) return;
    const counter = code === KEY_ID.counter;
    if (counter) { this.counterAt = at; this.counterOpen = true; this.parryOpen = false; } else { this.parryAt = at; this.parryOpen = true; this.counterOpen = false; }
    this.lockUntil = at + RT.WHIFF;
    this.setPose('guard');
    this.events.push('guard', this.t, -1, -1, counter);
    // bấm trễ: các cú chạm đang chờ
    for (const h of this.hazards) if (!h.result && h.contactAt !== NONE) this.tryAnswer(h, h.contactAt);
  }

  /** Đỡ / Phản có trả lời được cú chạm lúc `c` không? */
  private tryAnswer(h: LiveHazard, c: number): boolean {
    if (h.special || h.answers === ANSWER_BIT.counter) {
      if (this.counterOpen && Math.abs(c - this.counterAt) <= this.win.counter) { this.resolve(h, 4, Math.abs(c - this.counterAt) <= 70); return true; }
      return false;
    }
    if (this.parryOpen && h.answers & ANSWER_BIT.parry && Math.abs(c - this.parryAt) <= this.win.parry) {
      this.resolve(h, 2, Math.abs(c - this.parryAt) <= this.win.perfect);
      return true;
    }
    if (this.counterOpen && h.answers & (ANSWER_BIT.parry | ANSWER_BIT.counter) && Math.abs(c - this.counterAt) <= this.win.riposte) {
      this.resolve(h, 2, true);
      return true;
    }
    return false;
  }

  protected override onDash(late: number): void {
    for (const h of this.hazards) {
      if (h.result || h.contactAt === NONE || !(h.answers & ANSWER_BIT.dash)) continue;
      if (late - h.contactAt <= this.win.dashLate) this.resolve(h, 1, true);
    }
  }

  protected override onJump(late: number): void {
    for (const h of this.hazards) {
      if (h.result || h.contactAt === NONE || !(h.answers & ANSWER_BIT.jump)) continue;
      if (late - h.contactAt <= RT.JUMP_LATE) this.resolve(h, 1, true);
    }
  }

  private resolve(h: LiveHazard, result: 1 | 2 | 3 | 4, perfect = false): void {
    if (h.result) return;
    h.result = result;
    h.resolvedAt = this.t;
    if (result === 2) {
      this.lockUntil = this.t;
      this.setPose('parry');
      this.events.push('parry', this.t, h.beat, h.id, perfect);
    } else if (result === 4) {
      this.lockUntil = this.t;
      this.setPose('counter');
      this.events.push('counter', this.t, h.beat, h.id, perfect);
    } else if (result === 3) {
      this.hits++;
      this.lastHitAt = this.t;
      this.stunUntil = this.t + RT.STUN;
      this.safeUntil = this.t + RT.HIT_SAFE;
      this.setPose('hurt');
      this.events.push('hit', this.t, h.beat, h.id);
    } else this.events.push(perfect ? 'close_call' : 'dodge', this.t, h.beat, h.id, perfect);
    this.finishBeat(h.beat);
  }

  private finishBeat(beat: number): void {
    if (this.grades[beat] !== undefined) return;
    let g: DefenseGrade = 'dodge';
    for (const h of this.hazards) {
      if (h.beat !== beat) continue;
      if (!h.result) return;
      if (h.result === 3) g = 'hit';
      else if (g !== 'hit' && h.result === 4) g = 'counter';
      else if (g === 'dodge' && h.result === 2) g = 'parry';
    }
    this.grades[beat] = g;
    this.events.push('grade', this.t, beat, -1, g === 'parry' || g === 'counter');
  }

  protected override tick(): void {
    this.move();
    const t = this.t;
    // đỡ hụt
    if (this.parryOpen && t > this.parryAt + this.win.parry) { this.parryOpen = false; if (this.pose === 'guard') { this.slowUntil = t + 160; this.events.push('whiff', t); } }
    if (this.counterOpen && t > this.counterAt + this.win.counter) { this.counterOpen = false; if (this.pose === 'guard') { this.slowUntil = t + 160; this.events.push('whiff', t, -1, -1, true); } }
    const air = t - this.jumpAt;
    const cleared = air >= RT.JUMP_CLEAR_FROM && air <= RT.JUMP_CLEAR_TO;
    const ghost = t - this.dashAt <= RT.DASH_IFRAME && t >= this.dashAt;
    let open = false;
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (!h.warned && t >= h.warnAt) { h.warned = true; this.events.push('warn', t, h.beat, h.id); }
      if (!h.locked && t >= h.lockAt) lockHazard(h, this.x, this.z);
      if (h.kind === K.chase && h.locked && t < h.t - 280) {
        const dx = this.x - h.cx, dz = this.z - h.cz;
        const d = Math.hypot(dx, dz);
        const s = (h.speed * RT.STEP) / 1000;
        if (d > s) { h.cx += (dx / d) * s; h.cz += (dz / d) * s; }
      }
      if (!h.struck && t >= h.from) { h.struck = true; this.events.push('strike', t, h.beat, h.id); }
      if (h.result) continue;
      open = true;
      if (h.contactAt !== NONE) {
        const grace = h.special || h.answers === ANSWER_BIT.counter ? this.win.counter : h.answers & ANSWER_BIT.parry ? this.win.parry : this.win.dashLate;
        if (t > h.contactAt + grace) this.resolve(h, 3);
        continue;
      }
      if (t < h.from) {
        if (h.from - t < 220 && h.locked && isStill(h.kind) && hazardTouches(h, h.from, this.x, this.z, RT.HURT)) h.insideAt = t;
        continue;
      }
      if (t <= h.to) {
        if (!hazardTouches(h, t, this.x, this.z, RT.HURT)) continue;
        if (this.tryAnswer(h, t)) continue;
        if (t < this.safeUntil) { h.insideAt = NONE; continue; }
        if (h.answers & ANSWER_BIT.dash && ghost) { if (t - this.dashAt <= RT.CLOSE_CALL) h.insideAt = t; continue; }
        if (h.answers & ANSWER_BIT.jump && cleared) { if (air <= RT.JUMP_CLEAR_FROM + 90) h.insideAt = t; continue; }
        h.contactAt = t;
        this.events.push('contact', t, h.beat, h.id);
        continue;
      }
      this.resolve(h, 1, h.insideAt !== NONE && h.insideAt >= h.from - RT.CLOSE_CALL);
    }
    this.settlePose();
    if (!open && !this.done) { this.done = true; this.events.push('done', t); }
    else if (t >= this.endT && !this.done) {
      for (const h of this.hazards) if (!h.result) this.resolve(h, h.contactAt !== NONE ? 3 : 1);
      this.done = true;
      this.events.push('done', t);
    }
  }

  /** Điểm từng nhịp. Nhịp chưa chấm (bỏ ngang) tính là trúng. */
  result(): DefenseGrade[] { return this.grades.map((g) => g ?? 'hit'); }

  /** Bản sao độc lập (máy dò đường trong test). */
  fork(): RealtimeDefenseCore {
    const c = new RealtimeDefenseCore(this.o);
    const me = this as unknown as Record<string, unknown>;
    const it = c as unknown as Record<string, unknown>;
    for (const k of Object.keys(me)) if (typeof me[k] !== 'object') it[k] = me[k];
    for (let i = 0; i < this.hazards.length; i++) Object.assign(c.hazards[i], this.hazards[i]);
    for (let i = 0; i < this.grades.length; i++) c.grades[i] = this.grades[i];
    return c;
  }
}

/** Phát lại đúng một lượt né từ nhật ký phím. */
export function replayDefense(o: DefenseOptions, log: readonly number[][], to = Infinity): RealtimeDefenseCore {
  const c = new RealtimeDefenseCore(o);
  return FieldSim.replay(c, log, Math.min(to, c.endT + 400));
}

// ===================================================================== Loạn Đả

export interface AssaultMoveTiming { ms: number; hitAt: readonly number[]; reach?: number }
export interface AssaultTimings { light: readonly AssaultMoveTiming[]; heavy: AssaultMoveTiming; finisher: AssaultMoveTiming }

export const ASSAULT = {
  MS: 6000,
  /** nửa góc của điểm yếu (độ) */
  WEAK_HALF: 34,
  WEAK_HITS: 5,
  WEAK_ARC: 108,
  CHAIN_MS: 950,
  /** nhát cần để mở chiêu kết */
  FINISHER_HITS: 8,
  /** điểm mỗi giây vung đòn: đứng yên vung kín giờ được khoảng 45, bám điểm yếu được trên 75 */
  RATE: 4.6,
  HEAVY_K: 1.18,
  WEAK_K: 2.7,
  CHAIN_K: 0.008,
  CHAIN_MAX: 20,
  FINISHER: 12,
  DASH_COOLDOWN: 340,
} as const;

const DEFAULT_ASSAULT: AssaultTimings = {
  light: [{ ms: 260, hitAt: [110] }, { ms: 260, hitAt: [110] }, { ms: 340, hitAt: [140, 220] }],
  heavy: { ms: 620, hitAt: [330] },
  finisher: { ms: 1100, hitAt: [420, 560, 700, 900] },
};

export type AssaultMoveId = 'light' | 'heavy' | 'finisher';

/** Loạn Đả: địch choáng ở giữa sân, người chơi chạy quanh và đánh tự do. */
export class AssaultCore extends FieldSim {
  readonly timings: AssaultTimings;
  readonly bodyR: number;
  score = 0;
  hits = 0;
  weakHits = 0;
  chain = 0;
  bestChain = 0;
  lastHitAt = NONE;
  /** hướng điểm yếu (độ, 90 = phía máy quay) */
  weakA = 90;
  weakLeft: number = ASSAULT.WEAK_HITS;
  weakMovedAt = 0;
  private weakV = 24;
  move_: AssaultMoveId | undefined;
  moveAt = NONE;
  moveIdx = 0;
  private comboAt = NONE;
  private nextCombo = 0;
  private hitDone = 0;
  private wantCode = 0;
  private wantAt = NONE;
  finisherUsed = false;
  private readonly rnd: () => number;

  constructor(readonly o: { seed?: number; timings?: AssaultTimings; bodyR?: number } = {}) {
    super(0);
    this.timings = o.timings ?? DEFAULT_ASSAULT;
    this.bodyR = clamp(o.bodyR ?? 0.26, 0.16, 0.42);
    this.rnd = mulberry((o.seed ?? 1) ^ 0x2f6e2b1);
    this.z = 0.82;
    this.weakA = 90 + (this.rnd() - 0.5) * 80;
    this.weakV = 18 + this.rnd() * 18;
    if (this.rnd() < 0.5) this.weakV = -this.weakV;
  }

  protected override dashCooldown(): number { return ASSAULT.DASH_COOLDOWN; }
  protected override speedScale(): number { return this.move_ ? 0.5 : 1.15; }
  protected override canJump(): boolean { return !this.move_; }

  protected override bound(): void {
    this.x = clamp(this.x, -RT.EDGE, RT.EDGE);
    this.z = clamp(this.z, -0.5, RT.EDGE);
    const d = Math.hypot(this.x, this.z);
    const min = this.bodyR + 0.06;
    if (d < min) {
      const k = d > 1e-4 ? min / d : 0;
      if (k) { this.x *= k; this.z *= k; } else this.z = min;
    }
  }

  get finisherReady(): boolean { return !this.finisherUsed && this.hits >= ASSAULT.FINISHER_HITS; }
  get left(): number { return Math.max(0, ASSAULT.MS - this.t); }
  get current(): AssaultMoveTiming | undefined {
    return this.move_ === 'light' ? this.timings.light[this.moveIdx] : this.move_ ? this.timings[this.move_] : undefined;
  }
  /** người chơi có đứng đúng phía điểm yếu không */
  get onWeak(): boolean {
    let d = Math.atan2(this.z, this.x) / RAD - this.weakA;
    d = ((d + 540) % 360) - 180;
    return Math.abs(d) <= ASSAULT.WEAK_HALF;
  }

  protected override action(code: number, at: number): void {
    if (code < KEY_ID.light) return;
    this.wantCode = code;
    this.wantAt = at;
  }

  private tryStart(): void {
    if (this.wantAt === NONE) return;
    if (this.t - this.wantAt > RT.BUFFER + 80) { this.wantAt = NONE; return; }
    if (this.t >= ASSAULT.MS) return;
    const cur = this.current;
    // cho nối đòn từ 78 phần trăm thời lượng, sau nhịp chạm cuối
    if (cur) {
      const age = this.t - this.moveAt;
      if (this.hitDone < cur.hitAt.length || age < cur.ms * 0.78) return;
    }
    if (this.dashing) return;
    let id: AssaultMoveId = this.wantCode === KEY_ID.heavy ? 'heavy' : this.wantCode === KEY_ID.finisher ? 'finisher' : 'light';
    if (id === 'finisher' && !this.finisherReady) id = 'heavy';
    this.wantAt = NONE;
    if (id === 'light') {
      this.moveIdx = this.t - this.comboAt < 700 ? this.nextCombo % this.timings.light.length : 0;
      this.nextCombo = this.moveIdx + 1;
    } else this.moveIdx = 0;
    if (id === 'finisher') { this.finisherUsed = true; this.events.push('finisher', this.t); }
    this.move_ = id;
    this.moveAt = this.t;
    this.hitDone = 0;
    this.events.push('swing', this.t, this.moveIdx, id === 'light' ? 0 : id === 'heavy' ? 1 : 2);
  }

  protected override tick(): void {
    const t = this.t;
    this.tryStart();
    const cur = this.current;
    if (cur) {
      const age = t - this.moveAt;
      const reach = this.bodyR + (cur.reach ?? 0.24);
      // hút nhẹ vào tầm đánh trước nhịp chạm đầu
      const d = Math.hypot(this.x, this.z);
      if (age < cur.hitAt[0] && d > reach * 0.92 && d < reach + 0.55) {
        const s = Math.min(d - reach * 0.9, (2.6 * RT.STEP) / 1000);
        this.x -= (this.x / d) * s; this.z -= (this.z / d) * s;
      }
      while (this.hitDone < cur.hitAt.length && age >= cur.hitAt[this.hitDone]) {
        this.land(cur, this.hitDone, reach);
        this.hitDone++;
      }
      if (age >= cur.ms) {
        this.comboAt = t;
        if (this.move_ === 'finisher') this.end();
        this.move_ = undefined;
      }
    }
    this.move();
    // điểm yếu trôi chậm, chạm mép cung thì quay lại
    this.weakA += (this.weakV * RT.STEP) / 1000;
    if (Math.abs(this.weakA - 90) > ASSAULT.WEAK_ARC) { this.weakV = -this.weakV; this.weakA = 90 + Math.sign(this.weakA - 90) * ASSAULT.WEAK_ARC; }
    if (this.chain && t - this.lastHitAt > ASSAULT.CHAIN_MS) this.chain = 0;
    this.settlePose();
    if (t >= ASSAULT.MS && !this.move_) this.end();
    else if (t >= ASSAULT.MS + 1600) this.end();
  }

  private land(cur: AssaultMoveTiming, i: number, reach: number): void {
    const t = this.t;
    if (Math.hypot(this.x, this.z) > reach + 0.02) return;
    const weak = this.onWeak;
    const id = this.move_!;
    this.hits++;
    this.chain = t - this.lastHitAt <= ASSAULT.CHAIN_MS ? this.chain + 1 : 1;
    this.bestChain = Math.max(this.bestChain, this.chain);
    this.lastHitAt = t;
    const chainK = 1 + Math.min(ASSAULT.CHAIN_MAX, this.chain) * ASSAULT.CHAIN_K;
    const share = 1 / cur.hitAt.length;
    const base = id === 'finisher' ? ASSAULT.FINISHER * share : (cur.ms / 1000) * ASSAULT.RATE * (id === 'heavy' ? ASSAULT.HEAVY_K : 1) * share;
    const pts = base * (weak ? (id === 'finisher' ? 1.35 : ASSAULT.WEAK_K) : 1) * chainK;
    this.score = Math.min(100, this.score + pts);
    if (weak) this.weakHits++;
    this.events.push(weak ? 'weak_hit' : 'assault_hit', t, i, id === 'light' ? 0 : id === 'heavy' ? 1 : 2, weak, pts, this.chain);
    if (this.hits === ASSAULT.FINISHER_HITS && !this.finisherUsed) this.events.push('finisher_ready', t);
    if (weak && id !== 'finisher' && --this.weakLeft <= 0) {
      this.weakLeft = ASSAULT.WEAK_HITS;
      this.weakMovedAt = t;
      const jump = (75 + this.rnd() * 80) * (this.weakA > 90 ? -1 : 1);
      this.weakA = clamp(this.weakA + jump, 90 - ASSAULT.WEAK_ARC, 90 + ASSAULT.WEAK_ARC);
      this.weakV = (18 + this.rnd() * 20) * (this.rnd() < 0.5 ? -1 : 1);
      this.events.push('weak_move', t);
    }
  }

  private end(): void {
    if (this.done) return;
    this.done = true;
    this.events.push('done', this.t);
  }

  result(): AssaultResult { return { score: Math.round(clamp(this.score, 0, 100)), hits: this.hits, ms: Math.round(Math.min(this.t, ASSAULT.MS)) }; }
}

/** Người máy đánh giúp (bỏ qua Loạn Đả, hoặc để đo điểm): 0 vụng … 1 giỏi. */
export function autoAssault(o: { seed?: number; timings?: AssaultTimings; bodyR?: number }, skill: number): AssaultResult {
  const c = new AssaultCore(o);
  const rnd = mulberry((o.seed ?? 1) ^ 0x77);
  let next = 260;
  while (!c.done && c.t < 9000) {
    const want = Math.atan2(c.z, c.x) / RAD;
    const aim = rnd() < skill ? c.weakA : 90;
    const diff = ((aim - want + 540) % 360) - 180;
    const a = want * RAD;
    // chạy vòng quanh về phía điểm yếu, giữ khoảng cách
    const side = Math.abs(diff) > 10 ? Math.sign(diff) : 0;
    const d = Math.hypot(c.x, c.z);
    const inward = d > c.bodyR + 0.3 ? 1 : 0;
    c.axis(-Math.sin(a) * side - Math.cos(a) * inward, Math.cos(a) * side - Math.sin(a) * inward, c.t);
    if (Math.abs(diff) > 60 && rnd() < skill * 0.5) c.press('dash', true, c.t);
    if (c.t >= next && (rnd() > skill || Math.abs(diff) < ASSAULT.WEAK_HALF - 4)) {
      c.press(c.finisherReady && c.left < 1500 ? 'finisher' : 'light', true, c.t);
      next = c.t + 60 + (1 - skill) * 260 * rnd();
    }
    c.advance(c.t + 48);
  }
  return c.result();
}
