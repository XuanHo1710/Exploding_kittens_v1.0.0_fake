/**
 * Né đòn thời gian thực và Loạn Đả: phần điều khiển (không vẽ). ExpeditionBoard chỉ cần gọi
 *
 *   startRealtimeDefense({...})  khi địch ra đòn   → onDone(grades) trả điểm từng nhịp
 *   startAssault({...})          khi địch Phá Thế  → onDone(result) trả điểm 0..100
 *
 * Hai hàm tự gắn `vis.realtime` / `vis.assault`, tự nghe phím, tự chạy theo `renderBattleCanvas`, và tự gỡ khi xong.
 * Sân khấu 3D và HUD đọc `vis.realtime` / `vis.assault` để vẽ.
 */

import { patternFor } from '../../../shared/src/expedition/realtime-patterns';
import type { AssaultResult } from '../../../shared/src/expedition/zone-types';
import type { FxCue, PoseCell } from './battle-contracts';
import { battleOptions } from './battle-options';
import { ASSAULT, AssaultCore, RealtimeDefenseCore, autoAssault, type AssaultTimings, type RtEvent, type RtEventType, type RtKey } from './battle-realtime-core';
import { WPC, WZ, assaultFrame, defenseFrame, fieldToWorld, newFrame, type FieldFrame } from './battle-realtime-space';
import type { BattleVisualState } from './battleRenderer';
import { realtimeKeyMap, type ControlBindings } from './controls';
import * as heroChoreo from './hero-choreo';
import type { ChoreoPose } from './hero-choreo';
import { BATTLE_CANVAS_W, getCombatantScreenAnchor, isBossUnit } from './battle-slots';
import { difficultyTuningOf, type BattleSessionState, type CombatantRuntime, type DefenseGrade, type EnemyMovePattern } from './shared';
import { playExpeditionSfx, playHeroStrike } from './sound';

/** bù độ trễ màn hình + bàn phím */
const LATENCY_MS = 16;

/** Một nhát của Loạn Đả do agent vẽ vũ đạo khai (hero-choreo.ts). */
export interface AssaultMoveChoreo {
  ms: number;
  hitAt: readonly number[];
  reach?: number;
  recoil?: number;
  hitStopMs?: number;
  pose?(k: number, dir: number): ChoreoPose & { side?: number; alpha?: number };
  cell?(k: number): PoseCell | undefined;
  frame?(k: number): { row: number; frame: number };
  swing?(): FxCue[];
  hit?(i: number): FxCue[];
}
export interface HeroAssaultSet { light: readonly AssaultMoveChoreo[]; heavy: AssaultMoveChoreo; finisher: AssaultMoveChoreo }

export function heroAssaultSet(heroId: string): HeroAssaultSet | undefined {
  return heroChoreo.HERO_ASSAULT[heroId];
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Sự kiện đã chốt, để sân khấu vẽ. `at` là giờ thật. */
export interface RunnerEvent { type: RtEventType; at: number; beat: number; hazard: number; perfect: boolean; a: number; b: number; x: number; z: number }
const RING = 48;

abstract class Runner {
  readonly frame: FieldFrame = newFrame();
  readonly events: RunnerEvent[] = Array.from({ length: RING }, () => ({ type: 'done' as RtEventType, at: 0, beat: -1, hazard: -1, perfect: false, a: 0, b: 0, x: 0, z: 0 }));
  /** tổng số sự kiện đã ghi; sân khấu nhớ mình đọc tới đâu */
  eventCount = 0;
  finished = false;
  /** giờ mô phỏng hiện tại (ms) */
  sim: number;
  startedAt: number;
  protected lastReal = -1;
  protected rate = 1;
  protected slowUntil = 0;
  protected slowRate = 1;
  protected doneAt = -1;
  private readonly down = new Set<string>();
  protected abstract readonly core: RealtimeDefenseCore | AssaultCore;
  protected abstract readonly tailMs: number;

  constructor(
    readonly session: BattleSessionState,
    readonly vis: BattleVisualState,
    readonly hero: CombatantRuntime,
    readonly foe: CombatantRuntime,
    private readonly keys: Map<string, RtKey>,
    readonly isPaused: () => boolean,
    start: number,
    now: number,
  ) {
    this.sim = start;
    this.startedAt = now;
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('keydown', this.onKey, true);
      window.addEventListener('keyup', this.onKey, true);
      window.addEventListener('blur', this.onBlur);
    }
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.finished || this.isPaused()) return;
    const tgt = e.target as { tagName?: string; isContentEditable?: boolean } | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return;
    const key = this.keys.get(e.code);
    if (!key || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.type === 'keydown') {
      e.preventDefault();
      e.stopImmediatePropagation();
      // phím giữ sẵn từ trước khi đòn bắt đầu: lần lặp đầu tiên tính là nhấn (chỉ phím đi)
      if (e.repeat && (this.down.has(e.code) || !MOVE_KEYS.has(key))) return;
      if (this.down.has(e.code)) return;
      this.down.add(e.code);
      this.input(key, true, e.timeStamp);
    } else if (this.down.delete(e.code)) {
      // hai phím cùng một hướng (A và mũi tên): còn giữ phím kia thì chưa nhả
      for (const c of this.down) if (this.keys.get(c) === key) return;
      this.input(key, false, e.timeStamp);
    }
  };

  private readonly onBlur = (): void => { this.down.clear(); this.core.releaseAll(this.sim); };

  /** Giờ thật → giờ mô phỏng. */
  protected simAt(real: number): number {
    if (this.lastReal < 0) return this.sim;
    const r = real > 0 ? Math.min(real, this.lastReal + 250) : this.lastReal;
    return this.sim + (r - this.lastReal) * this.rate - LATENCY_MS * this.rate;
  }

  /** Phím hoặc nút chạm. `at` = e.timeStamp / performance.now(). */
  input(key: RtKey, down: boolean, at: number): void {
    if (this.finished) return;
    this.core.press(key, down, MOVE_KEYS.has(key) ? this.sim : this.simAt(at));
  }

  /** Cần điều khiển chạm, mỗi trục -1..1. */
  stick(x: number, z: number): void { if (!this.finished) this.core.axis(x, z, this.sim); }

  /** Làm chậm hình trong `ms` giờ thật. */
  slow(now: number, rate: number, ms: number): void {
    if (!battleOptions.hitStop) return;
    if (now < this.slowUntil && rate >= this.slowRate) return;
    this.slowUntil = now + ms;
    this.slowRate = rate;
  }
  get slowed(): boolean { return this.rate < 0.9; }

  protected emit(e: RtEvent, now: number): void {
    const r = this.events[this.eventCount % RING];
    r.type = e.type; r.at = now; r.beat = e.beat; r.hazard = e.hazard; r.perfect = e.perfect; r.a = e.a; r.b = e.b; r.x = this.core.x; r.z = this.core.z;
    this.eventCount++;
  }

  /** Gọi mỗi khung, trước khi vẽ. */
  update(now: number): void {
    if (this.finished) return;
    if (this.lastReal < 0) this.lastReal = now;
    let dt = now - this.lastReal;
    if (dt < 0) return;
    // thẻ bị ẩn hoặc giật mạnh: không để người chơi mất nhịp oan
    if (dt > 140) dt = 24;
    this.lastReal = now;
    const paused = this.isPaused();
    this.rate = paused ? 0 : now < this.slowUntil ? this.slowRate : 1;
    this.sim += dt * this.rate;
    this.onFrame(now);
    this.core.advance(this.sim);
    for (let e = this.core.events.next(); e; e = this.core.events.next()) {
      this.emit(e, now);
      this.onEvent(e, now);
    }
    if (this.core.done) {
      if (this.doneAt < 0) this.doneAt = now;
      if (now - this.doneAt >= this.tailMs && !paused) this.finish();
    }
  }

  protected abstract onFrame(now: number): void;
  protected abstract onEvent(e: RtEvent, now: number): void;
  protected abstract finish(): void;

  protected pop(text: string, color: string, now: number, big = false): void {
    const a = getCombatantScreenAnchor(this.session, this.hero);
    this.vis.popups.push({ id: this.vis.nextPopupId++, x: a.x, y: a.y - 92, text, color, bornMs: now, durationMs: big ? 860 : 640, big, uid: this.hero.unitUid });
  }

  dispose(): void {
    if (!this.finished && this.hero.alive) {
      // lớp vẽ cho Anh Hùng chạy về chỗ cũ
      const home = getCombatantScreenAnchor(this.session, this.hero);
      const at = { x: 0, z: 0 };
      fieldToWorld(this.frame, this.core.x, this.core.z, at);
      this.vis.comeback = { uid: this.hero.unitUid, x: at.x / WPC + BATTLE_CANVAS_W / 2 - home.x, y: at.z / WZ + 240 - home.y, at: this.lastReal };
    }
    this.finished = true;
    this.down.clear();
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('keydown', this.onKey, true);
      window.removeEventListener('keyup', this.onKey, true);
      window.removeEventListener('blur', this.onBlur);
    }
  }
}
const MOVE_KEYS: ReadonlySet<RtKey> = new Set<RtKey>(['left', 'right', 'up', 'down']);

// ===================================================================== né đòn

export interface RealtimeDefenseParams {
  session: BattleSessionState;
  vis: BattleVisualState;
  move: EnemyMovePattern;
  actorUid: string;
  targetUids: string[];
  bindings: ControlBindings;
  now: number;
  /** địch có áp sát không (như motion.melee cũ) */
  melee?: boolean;
  isPaused?: () => boolean;
  onDone(grades: DefenseGrade[]): void;
}

export class RealtimeDefense extends Runner {
  readonly mode = 'defense' as const;
  readonly core: RealtimeDefenseCore;
  protected readonly tailMs = 260;
  /** chỗ địch nhắm theo (lệch canvas so với chỗ đứng của Anh Hùng) */
  aimX = 0;
  aimY = 0;
  private readonly tmp = { x: 0, z: 0 };
  private closeBeat = -1;
  private warnSfxAt = 0;

  constructor(private readonly p: RealtimeDefenseParams, core: RealtimeDefenseCore, hero: CombatantRuntime, foe: CombatantRuntime) {
    super(p.session, p.vis, hero, foe, realtimeKeyMap(p.bindings, 'defense'), p.isPaused ?? (() => false), core.startT, p.now);
    this.core = core;
    defenseFrame(p.session, hero, foe, this.frame);
  }

  get move(): EnemyMovePattern { return this.p.move; }
  get targetUids(): readonly string[] { return this.p.targetUids; }
  /** motion.startMs theo giờ thật hiện tại */
  get startMs(): number { return this.lastReal < 0 ? this.p.now - this.sim : this.lastReal - this.sim; }
  result(): DefenseGrade[] { return this.core.result(); }

  protected onFrame(now: number): void {
    const m = this.vis.motion;
    if (m && m.actorUid === this.foe.unitUid) m.startMs = now - this.sim;
    // địch bám theo người chơi tới 160 ms trước nhịp kế
    let next = Infinity;
    for (const b of this.core.beats) if (b + 40 > this.sim) { next = b; break; }
    if (next - this.sim > 160) {
      fieldToWorld(this.frame, this.core.x, this.core.z, this.tmp);
      const k = 0.12;
      this.aimX += ((this.tmp.x - this.frame.ox) / WPC - this.aimX) * k;
      this.aimY += ((this.tmp.z - this.frame.oz) / WZ - this.aimY) * k;
    }
  }

  protected onEvent(e: RtEvent, now: number): void {
    const { vis } = this;
    switch (e.type) {
      case 'warn':
        if (now - this.warnSfxAt > 170) { this.warnSfxAt = now; playExpeditionSfx(this.core.hazards[e.hazard]?.special ? 'rt_warn_special' : 'rt_warn'); }
        break;
      case 'dash': playExpeditionSfx('dodge_whoosh'); break;
      case 'jump': playExpeditionSfx('rt_jump'); break;
      case 'parry':
        vis.response = { targetUids: this.p.targetUids, row: 3, at: now, landed: true, perfect: e.perfect };
        this.pop(e.perfect ? 'ĐỠ HOÀN HẢO!' : 'ĐỠ!', e.perfect ? '#ffe27a' : '#f2d896', now, e.perfect);
        playExpeditionSfx(e.perfect ? 'parry_clang' : 'guard_block');
        if (e.perfect) this.slow(now, 0.22, 330); else this.slow(now, 0.1, 55);
        break;
      case 'close_call':
        this.closeBeat = e.beat;
        this.pop('NÉ SÁT NÚT!', '#8ff0ff', now, true);
        playExpeditionSfx('rt_close');
        this.slow(now, 0.28, 300);
        break;
      case 'counter':
        vis.response = { targetUids: this.p.targetUids, row: 3, at: now, landed: true, perfect: true, counter: true };
        this.pop(this.p.targetUids.length > 1 ? 'CẢ ĐỘI PHẢN ĐÒN!' : 'PHẢN ĐÒN!', '#ffd36a', now, true);
        vis.flashUntilMs = now + 120;
        vis.flashColor = 'rgba(255, 244, 214, 0.45)';
        playExpeditionSfx('parry_riposte');
        this.slow(now, 0.12, 460);
        break;
      case 'grade':
        if (this.core.grades[e.beat] === 'dodge' && this.closeBeat !== e.beat) this.pop('NÉ!', '#8fe3ff', now);
        break;
      case 'hit':
        playExpeditionSfx('rt_hit');
        this.pop('TRÚNG!', '#ff8a7a', now);
        this.slow(now, 0.08, 70);
        break;
      case 'whiff':
        this.pop('TRƯỢT', '#9aa3ad', now);
        break;
      default: break;
    }
  }

  protected finish(): void {
    const grades = this.core.result();
    this.dispose();
    this.p.onDone(grades);
  }

  override dispose(): void {
    super.dispose();
    if (this.vis.realtime === this) this.vis.realtime = undefined;
    this.vis.telegraphBanner = null;
  }
}

/** Mẫu áp sát (giống cách cũ của ExpeditionBoard). */
export function moveClosesIn(move: EnemyMovePattern): boolean {
  return move.anim ? ['lunge', 'combo', 'leap', 'feint', 'dash', 'charge', 'grab', 'burrow'].includes(move.anim) : move.beamStyle === 'slash';
}

/**
 * Bắt đầu né đòn thời gian thực. Trả `null` khi phải dùng cách cũ: bật "Né kiểu cũ", không có sân 3D,
 * đòn không có nhịp, hoặc không còn ai để điều khiển.
 */
export function startRealtimeDefense(p: RealtimeDefenseParams): RealtimeDefense | null {
  if (battleOptions.classicDefense || !p.vis.view3d || !p.move.hitBeatsMs.length) return null;
  const foe = p.session.combatants.find((c) => c.unitUid === p.actorUid);
  let hero: CombatantRuntime | undefined;
  for (const uid of p.targetUids) {
    hero = p.session.combatants.find((c) => c.unitUid === uid && c.alive && c.side === 'party');
    if (hero) break;
  }
  if (!foe || !hero) return null;
  p.vis.realtime?.dispose();
  const core = new RealtimeDefenseCore({
    beats: p.move.hitBeatsMs,
    pattern: patternFor(p.move),
    specialFrom: p.move.specialFrom,
    seed: hash(`${p.session.battleSeed}:${p.session.round}:${p.session.bossMoveCursor}:${p.move.moveId}`),
    window: difficultyTuningOf(p.session).window,
  });
  const run = new RealtimeDefense(p, core, hero, foe);
  p.vis.motion = {
    actorUid: p.actorUid, targetUids: p.targetUids, startMs: p.now + core.leadMs, beats: p.move.hitBeatsMs,
    melee: p.melee ?? moveClosesIn(p.move), anim: p.move.anim, moveId: p.move.moveId,
  };
  p.vis.response = undefined;
  p.vis.telegraphBanner = { moveNameVi: p.move.nameVi, detailVi: p.move.telegraphVi };
  p.vis.realtime = run;
  return run;
}

// ===================================================================== Loạn Đả

export interface AssaultParams {
  session: BattleSessionState;
  vis: BattleVisualState;
  heroUid: string;
  targetUid: string;
  bindings: ControlBindings;
  now: number;
  isPaused?: () => boolean;
  onDone(result: AssaultResult): void;
}

const LEAD_IN = 950;

export class AssaultRunner extends Runner {
  readonly mode = 'assault' as const;
  readonly core: AssaultCore;
  readonly moves: HeroAssaultSet | undefined;
  protected readonly tailMs = 760;
  /** cho HUD: rung số chuỗi */
  lastPoints = 0;
  lastPointsAt = -1e9;
  private readonly seed: number;

  constructor(private readonly p: AssaultParams, hero: CombatantRuntime, foe: CombatantRuntime) {
    super(p.session, p.vis, hero, foe, realtimeKeyMap(p.bindings, 'assault'), p.isPaused ?? (() => false), -LEAD_IN, p.now);
    const boss = isBossUnit(foe);
    const size = boss ? 3.1 : 2.5;
    assaultFrame(p.session, hero, foe, size, this.frame);
    this.moves = heroAssaultSet(hero.templateId);
    this.seed = hash(`${p.session.battleSeed}:${p.session.round}:${foe.unitUid}:assault`);
    this.core = new AssaultCore({ seed: this.seed, timings: timingsOf(this.moves, size), bodyR: boss ? 0.36 : 0.27 });
    playExpeditionSfx('assault_start');
  }

  /** ms còn đếm ngược trước khi được đánh */
  get leadIn(): number { return Math.max(0, -this.sim); }
  get timeLeft(): number { return this.sim < 0 ? ASSAULT.MS : this.core.left; }
  get moveChoreo(): AssaultMoveChoreo | undefined {
    const id = this.core.move_;
    if (!id || !this.moves) return undefined;
    return id === 'light' ? this.moves.light[this.core.moveIdx] : this.moves[id];
  }
  /** 0..1 của nhát đang đánh */
  get moveK(): number {
    const cur = this.core.current;
    return cur ? Math.max(0, Math.min(1, (this.sim - this.core.moveAt) / cur.ms)) : 0;
  }
  result(): AssaultResult { return this.core.result(); }

  /** Để máy đánh hộ (nút Bỏ qua). */
  skip(): void {
    if (this.finished) return;
    const mine = this.core.result();
    const auto = autoAssault({ seed: this.seed, timings: this.core.timings, bodyR: this.core.bodyR }, 0.15);
    this.end(mine.score > auto.score ? mine : auto);
  }

  protected onFrame(): void { /* không cần */ }

  protected onEvent(e: RtEvent, now: number): void {
    switch (e.type) {
      case 'swing': playHeroStrike(this.hero.templateId); break;
      case 'assault_hit':
      case 'weak_hit': {
        this.lastPoints = e.a;
        this.lastPointsAt = now;
        const heavy = e.hazard > 0;
        playExpeditionSfx(e.perfect ? 'assault_weak' : 'hit_impact');
        const stop = this.moveChoreo?.hitStopMs ?? (heavy ? 80 : 40);
        this.slow(now, 0.04, Math.min(130, stop));
        break;
      }
      case 'weak_move': playExpeditionSfx('rt_warn'); break;
      case 'finisher_ready':
        this.pop('CHIÊU KẾT SẴN SÀNG', '#ffd36a', now, true);
        playExpeditionSfx('cmd_perfect');
        break;
      case 'finisher': this.slow(now, 0.2, 300); playExpeditionSfx('boss_phase'); break;
      case 'dash': playExpeditionSfx('dodge_whoosh'); break;
      case 'done': playExpeditionSfx('break_shatter'); this.slow(now, 0.15, 420); break;
      default: break;
    }
  }

  protected finish(): void { this.end(this.core.result()); }

  private end(result: AssaultResult): void {
    this.dispose();
    this.p.onDone(result);
  }

  override dispose(): void {
    super.dispose();
    if (this.vis.assault === this) this.vis.assault = undefined;
  }
}

export function timingsOf(set: HeroAssaultSet | undefined, size: number): AssaultTimings | undefined {
  if (!set?.light?.length || !set.heavy || !set.finisher) return undefined;
  const one = (m: AssaultMoveChoreo) => ({
    ms: Math.max(120, m.ms),
    hitAt: m.hitAt.length ? m.hitAt : [m.ms * 0.45],
    // tầm với khai theo đơn vị thế giới; người chơi luôn với tới được mép thân địch
    reach: Math.max(0.2, Math.min(0.5, (m.reach ?? 0.6) / size)),
  });
  return { light: set.light.map(one), heavy: one(set.heavy), finisher: one(set.finisher) };
}

/** Bắt đầu Loạn Đả. `null` khi không có sân 3D hoặc thiếu người: khi đó bỏ qua, không gửi lệnh. */
export function startAssault(p: AssaultParams): AssaultRunner | null {
  if (!p.vis.view3d) return null;
  const foe = p.session.combatants.find((c) => c.unitUid === p.targetUid && c.alive);
  const hero = p.session.combatants.find((c) => c.unitUid === p.heroUid && c.alive && c.side === 'party');
  if (!foe || !hero) return null;
  p.vis.assault?.dispose();
  const run = new AssaultRunner(p, hero, foe);
  p.vis.assault = run;
  return run;
}

/** Bỏ ngang (thoát trận): gỡ phím, không gọi onDone. */
export function stopRealtime(vis: BattleVisualState): void {
  vis.realtime?.dispose();
  vis.assault?.dispose();
}

/**
 * Đòn không gây sát thương của địch (gồng, gọi lính, hồi máu): cho địch diễn vũ đạo. Trả về số ms nên chờ trước khi tính lượt.
 */
export function playSupportMove(vis: BattleVisualState, actorUid: string, move: EnemyMovePattern, now: number): number {
  vis.telegraphBanner = { moveNameVi: move.nameVi, detailVi: move.telegraphVi };
  if (!vis.view3d) return 900;
  vis.motion = { actorUid, targetUids: [], startMs: now, beats: SUPPORT_BEATS, melee: false, anim: move.anim, moveId: move.moveId, support: true };
  return 1250;
}
const SUPPORT_BEATS: readonly number[] = [620];
