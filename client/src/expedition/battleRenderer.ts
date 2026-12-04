/**
 * Lớp vẽ trận đấu (`battleRenderer.ts`)
 *  - Tính tư thế từng đơn vị (dùng chung cho sân 3D và bản vẽ 2D dự phòng).
 *  - Đổi sự kiện engine thành hình: chữ nổi, hiệu ứng có tên, cảnh dựng, tư thế trúng đòn.
 *  - Vẽ lớp phủ lên canvas 2D: thanh trên đầu, trạng thái, dấu bị ngắm, chữ nổi. Hệ toạ độ luôn là 780×360,
 *    độ phân giải thật theo màn hình nên chữ sắc nét.
 *  - Báo đòn của địch luôn nằm TRÊN hiệu ứng của người chơi (`FR-013`): vòng ngắm trên đất + bảng tên đòn ở HUD.
 */

import {
  EXPEDITION_SKILLS_BY_ID,
  STATUS_DEFS,
  type BattleSessionState,
  type CombatantRuntime,
  type StatusId,
  type TurnResolutionEvent,
} from '../../../shared/src';
import { getCachedImage, loadExpeditionImage } from './assetLoader';
import { beginBattle, calmMotion, queueCinema, stepCinema } from './battle-director';
import { fxFamily, fxIsBig, fxTextColor } from './battle-fx-keys';
import { battleOptions } from './battle-options';
import { drawPopup, type FloatingCombatPopup, type PopupKind } from './battle-popups';
import { ENTER_DELAY_MS, SWAP_MS, enteringShown, leavingShown, newRoster, trackRoster, type RosterState } from './battle-roster';
import { BATTLE_CANVAS_H, BATTLE_CANVAS_W, getCombatantScreenAnchor, isBossUnit, leftField, markSpawn, presenceOf, trackPresence, type Presence } from './battle-slots';
import type { EnemyChoreo, FoeChoreoPose, FoeChoreoTime, FoeClone, PoseCell } from './battle-contracts';
import { bossCinemaCell, bossCinemaMs, foeChoreo } from './battle-realtime-foe';
import { bossCell, controlCell, foeCell, heroCell, oldCellFor, sheet2Of, type SheetKind } from './battle-realtime-pose';
import { JUMP_HEIGHT, WPC, WZ, fieldToWorld } from './battle-realtime-space';
import type { AssaultRunner, RealtimeDefense } from './battle-realtime';
import { drawBattleStatusIcons } from './battle-status';
import { warpMotionTime } from './battle-time';
import * as heroChoreo from './hero-choreo';
import { heroChoreoFrame } from './hero-choreo';
import { drawHeroFx } from './hero-fx';
import { playExpeditionSfx } from './sound';

export { BATTLE_CANVAS_H, BATTLE_CANVAS_W, getCombatantScreenAnchor } from './battle-slots';
export type { FloatingCombatPopup } from './battle-popups';

export interface ActiveVisualPlayback {
  kind: 'player_skill' | 'player_item' | 'enemy_turn';
  actorUid: string;
  targetUid?: string;
  vfxKey?: string;
  heroPoseOverrides: Record<string, { row: number; startedMs: number }>;
  enemyPoseOverrides: Record<string, { row: number; startedMs: number }>;
  fxTargets: string[];
  riposteHeroUid?: string;
  riposteTargetUid?: string;
  startedMs: number;
  durationMs: number;
}

/** Một cảnh dựng của máy quay. */
export interface BattleCinema {
  kind: 'intro' | 'phase' | 'break' | 'finish' | 'defeat';
  uid: string;
  startedMs: number;
  durationMs: number;
  titleVi?: string;
  phase?: number;
  skipped?: boolean;
}

/** Hiệu ứng xếp hàng cho sân 3D, vẽ khi tới giờ `at`. */
export interface BattleFxCall {
  at: number;
  kind: 'key' | 'summon' | 'break' | 'phase' | 'hit' | 'status' | 'heal' | 'shield';
  actorUid: string;
  targetUid?: string;
  key?: string;
  color?: number;
  crit?: boolean;
}

export interface BattleVisualState {
  popups: FloatingCombatPopup[];
  nextPopupId: number;
  playback: ActiveVisualPlayback | null;
  phaseBanner: { titleVi: string; untilMs: number } | null;
  telegraphBanner: { moveNameVi: string; detailVi: string } | null;
  shakeUntilMs: number;
  flashUntilMs: number;
  flashColor: string;
  motion?: { actorUid: string; targetUids: string[]; startMs: number; beats: readonly number[]; melee: boolean; cast?: boolean; anim?: string; skillId?: string; ult?: boolean; /** đòn của địch (né thời gian thực đặt; thiếu thì lấy từ enemyIntent) */ moveId?: string; /** đòn không gây sát thương: chỉ diễn, không có va chạm */ support?: boolean; /** mốc bắt đầu lúc mới ra đòn; `startMs` bị dời khi chậm hình, mốc này thì không */ baseMs?: number };
  response?: { targetUids: string[]; row: 3 | 4; at: number; landed: boolean; perfect?: boolean; counter?: boolean };
  /** né đòn thời gian thực đang chạy (battle-realtime.ts) */
  realtime?: RealtimeDefense;
  /** Loạn Đả đang chạy */
  assault?: AssaultRunner;
  /** vừa hết né / Loạn Đả: Anh Hùng chạy về chỗ cũ */
  comeback?: { uid: string; x: number; y: number; at: number };
  /** sân khấu 3D (three.js) khi bật; lớp phủ 2D khi đó được chiếu theo camera 3D */
  view3d?: Battle3DView;
  /** kỹ năng anh hùng vừa tung (để sân khấu 3D chọn hiệu ứng hỗ trợ) */
  castSkillId?: string;
  /** HUD báo cho camera biết ai đang được chọn ra đòn và đang nhắm ai */
  cameraFocus?: { actorUid?: string; targetUid?: string; menu: boolean; mode?: 'command' | 'skills' | 'items' | 'aim' };
  /** địch đang được rê chuột tới */
  hoverUid?: string;
  cinema?: BattleCinema;
  cinemaQueue?: BattleCinema[];
  began?: boolean;
  skippedAt?: number;
  fxQueue?: BattleFxCall[];
  /** hào quang giữ lâu: unitUid → màu */
  auras?: Record<string, number>;
  hurtPulseAt?: number;
  arenaShade?: number;
  arenaStorm?: number;
  gpuInfo?: { calls: number; triangles: number };
  roster?: RosterState;
}

/** Tư thế vẽ của một đơn vị trong khung hiện tại (dùng chung cho 2D và 3D). */
export interface UnitPose {
  unit: CombatantRuntime;
  sheetPath?: string;
  cell: number;
  rows: number;
  row: number;
  frame: number;
  drawW: number;
  /** vị trí bàn chân tính từ đáy ô vẽ (0..1) */
  footFrac: number;
  home: { x: number; y: number };
  lunge: { x: number; y: number };
  lift: number;
  alpha: number;
  moving: boolean;
  /** 0..1: thân trong mờ (phân thân) */
  faint?: number;
  /** 0..1: đã hiện ra bao nhiêu (đổi người dự bị) */
  shown: number;
  /** không tải được ảnh: vẽ dáng thay thế */
  missing: boolean;
  /** lật ngang (chạy sang trái) */
  flip?: boolean;
  /** đang do người chơi điều khiển trên sân né đòn / Loạn Đả */
  control?: 'defense' | 'assault';
  /** vũ đạo địch trong khung này (agent 3) */
  foePose?: FoeChoreoPose;
  clones?: readonly FoeClone[];
  choreo?: EnemyChoreo;
}

export interface Battle3DView {
  frame(now: number, session: BattleSessionState, vis: BattleVisualState, poses: readonly UnitPose[]): void;
  /** vị trí bàn chân của đơn vị chiếu về tọa độ canvas 780×360 kèm hệ số tỉ lệ. Đối tượng trả về được dùng lại. */
  project(uid: string): { x: number; y: number; s: number } | null;
  /** khoảng cách từ chân lên đầu theo tọa độ canvas */
  headOffset(uid: string): number;
}

export function createBattleVisualState(): BattleVisualState {
  return {
    popups: [],
    nextPopupId: 1,
    playback: null,
    phaseBanner: null,
    telegraphBanner: null,
    shakeUntilMs: 0,
    flashUntilMs: 0,
    flashColor: '#fff',
  };
}

/** Quái "to" (gác cổng, trùm) dùng thanh máu lớn giữa trên; quái thường và lính gọi ra dùng thanh trên đầu. */
export function isBigEnemy(session: BattleSessionState, u: CombatantRuntime): boolean {
  void session;
  return u.side === 'enemy' && (isBossUnit(u) || (!u.isMinion && !u.isSummon));
}

/** Địch chọn được lúc này. */
export function isTargetable(u: CombatantRuntime): boolean {
  return u.side === 'enemy' && u.alive && !u.untargetable;
}

// ---------------------------------------------------------------- thanh trên đầu

const ELEMENT_INK: Record<string, string> = { Verdant: '#8fe0a2', Frost: '#a9dcff', Solar: '#ffd77a', Tide: '#7fd6e6', Pyre: '#ff9b6a', Astral: '#d4a8ff' };
const LABEL_FONT = 'system-ui, "Segoe UI", sans-serif';

interface HeadTrail { shown: number; at: number }
const headTrail = new Map<string, HeadTrail>();

function drawHeadBar(ctx: CanvasRenderingContext2D, u: CombatantRuntime, x: number, y: number, targeted: boolean, now: number): void {
  const w = 52;
  const left = x - w / 2;
  const top = y;
  if (targeted) {
    ctx.font = `700 8.5px ${LABEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(6, 6, 9, .9)';
    ctx.strokeText(u.nameVi, x, top - 4);
    ctx.fillStyle = '#f7e3ac';
    ctx.fillText(u.nameVi, x, top - 4);
    const bob = Math.sin(now / 170) * 1.6;
    ctx.fillStyle = '#f7c95a';
    ctx.strokeStyle = '#120a04';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 5, top - 20 + bob);
    ctx.lineTo(x + 5, top - 20 + bob);
    ctx.lineTo(x, top - 14 + bob);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  const ratio = Math.max(0, u.hp / u.maxHp);
  let tr = headTrail.get(u.unitUid);
  if (!tr) {
    if (headTrail.size > 60) headTrail.clear();
    headTrail.set(u.unitUid, (tr = { shown: ratio, at: now }));
  }
  if (tr.shown < ratio) tr.shown = ratio;
  else tr.shown += (ratio - tr.shown) * Math.min(1, (now - tr.at) / 420);
  tr.at = now;
  ctx.fillStyle = 'rgba(6, 6, 9, .88)';
  ctx.fillRect(left - 1, top - 1, w + 2, 8);
  ctx.fillStyle = '#3a1512';
  ctx.fillRect(left, top, w, 4);
  ctx.fillStyle = '#ffe2b0';
  ctx.fillRect(left, top, w * tr.shown, 4);
  ctx.fillStyle = targeted ? '#f0614d' : '#c83a30';
  ctx.fillRect(left, top, w * ratio, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, .28)';
  ctx.fillRect(left, top, w * ratio, 1);
  const brk = Math.max(0, Math.min(1, u.breakGauge / Math.max(1, u.maxBreak)));
  ctx.fillStyle = u.staggerTurns > 0 ? '#ffe08a' : brk > 0.8 ? '#ffbe4d' : '#b98a34';
  ctx.fillRect(left, top + 5, w * (u.staggerTurns > 0 ? 1 : brk), 1.6);
  if (u.weakness) {
    // hạt hệ khắc ở đầu thanh
    ctx.fillStyle = '#0a090c';
    ctx.fillRect(left - 9, top - 1, 7, 8);
    ctx.fillStyle = ELEMENT_INK[u.weakness] ?? '#fff';
    ctx.beginPath();
    ctx.moveTo(left - 5.5, top - 0.2);
    ctx.lineTo(left - 2.8, top + 3);
    ctx.lineTo(left - 5.5, top + 6.2);
    ctx.lineTo(left - 8.2, top + 3);
    ctx.closePath();
    ctx.fill();
  }
  if (targeted) {
    ctx.strokeStyle = '#f2d896';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(left - 1.4, top - 1.4, w + 2.8, 8.8);
  }
}

function nearestBeatOffset(motion: NonNullable<BattleVisualState['motion']>, now: number): number {
  let best = Infinity;
  for (const beat of motion.beats) {
    const off = now - (motion.startMs + beat);
    if (Math.abs(off) < Math.abs(best)) best = off;
  }
  return best;
}

function drawSlash(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, melee: boolean): void {
  const k = Math.max(0, Math.min(1, t));
  ctx.save();
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = melee ? '#fff2d0' : '#ffd0e6';
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = 5 - i * 1.6;
    ctx.beginPath();
    ctx.arc(x + 10 + i * 3, y - 6 + i * 2, 30 + i * 6, Math.PI * (1.05 + k * 0.15), Math.PI * (1.05 + 0.75 + k * 0.15));
    ctx.stroke();
  }
  ctx.restore();
}

/** Khiên hộ thể: khiên nhỏ lơ lửng cạnh nhân vật, kèm lượng còn lại. */
function drawShield(ctx: CanvasRenderingContext2D, x: number, y: number, value: number, now: number): void {
  const sx = x + 36;
  const sy = y - 52 + Math.sin(now / 420) * 1.6;
  const w = 8.5;
  const h = 11;
  ctx.beginPath();
  ctx.moveTo(sx - w, sy - h);
  ctx.lineTo(sx + w, sy - h);
  ctx.lineTo(sx + w, sy - 1);
  ctx.quadraticCurveTo(sx + w, sy + h * 0.7, sx, sy + h);
  ctx.quadraticCurveTo(sx - w, sy + h * 0.7, sx - w, sy - 1);
  ctx.closePath();
  ctx.fillStyle = '#35608c';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#100e18';
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#e9c77b';
  ctx.stroke();
  ctx.fillStyle = 'rgba(217, 236, 251, .45)';
  ctx.fillRect(sx - w + 2, sy - h + 2, 3, h * 1.1);
  ctx.font = `800 8px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#0b1626';
  ctx.strokeText(String(value), sx, sy + 2.6);
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText(String(value), sx, sy + 2.6);
}

// ---------------------------------------------------------------- tư thế

const ROW = {
  enemy4: { idle: 0, attack: 1, hurt: 2, dead: 3 },
  boss: { idle: 0, attack: 1, cast: 2, phase: 3, hurt: 4, dead: 5 },
};

/** Sheet Trùm: ô 256, 6 hàng. Còn lại: ô 192, 4 hàng. */
function bossSheet(u: CombatantRuntime): boolean {
  return Boolean(u.spriteRef?.startsWith('units/bosses/'));
}

function rowsOf(u: CombatantRuntime) {
  return bossSheet(u) ? ROW.boss : ROW.enemy4;
}

const NO_MOVE = { x: 0, y: 0, lift: 0, frame: 0 };
const motionOut = { x: 0, y: 0, lift: 0, frame: 0 };

function motionPose(session: BattleSessionState, vis: BattleVisualState, unit: CombatantRuntime, now: number): typeof NO_MOVE | undefined {
  const motion = vis.motion;
  if (!motion || motion.actorUid !== unit.unitUid) return undefined;
  const first = motion.startMs + motion.beats[0];
  const last = motion.startMs + motion.beats[motion.beats.length - 1];
  if (now > last + 460) return undefined;
  const target = session.combatants.find((candidate) => motion.targetUids.includes(candidate.unitUid));
  const home = getCombatantScreenAnchor(session, unit);
  const other = target ? getCombatantScreenAnchor(session, target) : home;
  // né thời gian thực: địch đánh tới chỗ người chơi đang đứng
  const rt = vis.realtime && target && vis.realtime.foe.unitUid === unit.unitUid ? vis.realtime : undefined;
  const dx = other.x - home.x + (rt?.aimX ?? 0);
  const dy = other.y - home.y + (rt?.aimY ?? 0);
  const stop = isBossUnit(unit) || (target && isBossUnit(target)) ? 124 : 88;
  const reach = Math.max(0, 1 - stop / Math.max(1, Math.hypot(dx, dy)));
  const ratio = motion.melee ? reach : 0;
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const approach = clamp((now - first + 510) / 450);
  const retreat = clamp((now - last - 80) / 380);
  const progress = approach * approach * (3 - 2 * approach) * (1 - retreat);
  let offset = Infinity;
  for (const beat of motion.beats) {
    const d = now - (motion.startMs + beat);
    if (Math.abs(d) < Math.abs(offset)) offset = d;
  }
  motionOut.frame = offset < -260 ? 0 : offset < -130 ? 1 : offset < -54 ? 2 : offset < 65 ? 3 : offset < 150 ? 4 : 5;
  // vũ đạo địch tự quyết đi tới đâu: thay hẳn cú lao chung
  const toward = foePoseNow?.toward;
  if (toward !== undefined) {
    const go = toward <= 1 ? reach * toward : reach + (toward - 1) * (1 - reach);
    motionOut.lift = 0;
    motionOut.x = dx * go;
    motionOut.y = dy * go;
    return motionOut;
  }
  motionOut.lift = ratio > 0 ? Math.sin(approach * Math.PI) * 16 : 0;
  motionOut.x = dx * ratio * progress;
  motionOut.y = dy * ratio * progress - motionOut.lift;
  return motionOut;
}

// ---- vũ đạo địch
let foePoseNow: FoeChoreoPose | undefined;
const foeBeats: number[] = [];
const foeTime: FoeChoreoTime = { now: 0, rel: 0, beatT: foeBeats, dir: -1, phase: 1, enraged: false };

/** Vũ đạo của đòn địch đang ra (nếu có), kèm giờ vũ đạo. Đối tượng trả về được dùng lại. */
export function enemyChoreoNow(session: BattleSessionState, vis: BattleVisualState, enemy: CombatantRuntime, now: number): { choreo: EnemyChoreo; time: FoeChoreoTime } | undefined {
  const m = vis.motion;
  if (!m || m.actorUid !== enemy.unitUid || enemy.side !== 'enemy' || !enemy.alive) return undefined;
  const last = m.startMs + m.beats[m.beats.length - 1];
  if (now > last + 520) return undefined;
  const intent = session.enemyIntent;
  const moveId = m.moveId ?? (intent?.actorUid === enemy.unitUid ? intent.move.moveId : undefined);
  const choreo = foeChoreo(moveId, m.anim, isBossUnit(enemy));
  if (!choreo) return undefined;
  // chậm hình dời `startMs`; vũ đạo nhận mốc nhịp cố định, phần dời trừ vào giờ hiện tại, để không phát lại hiệu ứng từ đầu
  const base = (m.baseMs ??= m.startMs);
  const t = (vis.realtime ? now : warpMotionTime(vis, now, battleOptions.hitStop && !calmMotion())) - (m.startMs - base);
  foeBeats.length = m.beats.length;
  for (let i = 0; i < m.beats.length; i++) foeBeats[i] = base + m.beats[i];
  foeTime.now = t;
  foeTime.rel = t - foeBeats[0];
  const target = session.combatants.find((c) => m.targetUids.includes(c.unitUid));
  foeTime.dir = target ? Math.sign(getCombatantScreenAnchor(session, target).x - getCombatantScreenAnchor(session, enemy).x) || -1 : -1;
  foeTime.phase = enemy.phaseIndex ?? 1;
  foeTime.enraged = (enemy.phaseIndex ?? 1) >= 3;
  choreoNow.choreo = choreo;
  return choreoNow;
}
const choreoNow: { choreo: EnemyChoreo; time: FoeChoreoTime } = { choreo: {}, time: foeTime };

const poseStore = new WeakMap<BattleVisualState, { byUid: Map<string, UnitPose>; list: UnitPose[] }>();

function poseFor(vis: BattleVisualState, unit: CombatantRuntime): UnitPose {
  let store = poseStore.get(vis);
  if (!store) poseStore.set(vis, (store = { byUid: new Map(), list: [] }));
  let p = store.byUid.get(unit.unitUid);
  if (!p) {
    p = { unit, cell: 192, rows: 4, row: 0, frame: 0, drawW: 150, footFrac: 0.2, home: { x: 0, y: 0 }, lunge: { x: 0, y: 0 }, lift: 0, alpha: 1, moving: false, shown: 1, missing: false };
    store.byUid.set(unit.unitUid, p);
  }
  p.unit = unit;
  return p;
}

const fadePresence: Presence = { spawn: 1, gone: 0 };

/** Đặt ô vẽ; thiếu sheet nhiều tư thế thì đổi về sheet cũ. Trả về true nếu dùng được sheet mới. */
function applyCell(p: UnitPose, base: string | undefined, c: PoseCell, kind: SheetKind): boolean {
  if (c.sheet === 'battle2') {
    const path = sheet2Of(base);
    const img = path ? getCachedImage(path) : undefined;
    const rows = img ? Math.round(img.height / (img.width / 6)) : 0;
    if (path && rows > c.row) {
      p.sheetPath = path;
      p.rows = rows;
      p.row = c.row;
      p.frame = c.frame;
      p.missing = false;
      return true;
    }
  }
  const old = oldCellFor(c, kind);
  p.sheetPath = base;
  p.rows = kind === 'foe' ? 4 : 6;
  p.row = Math.min(p.rows - 1, Math.max(0, old.row));
  p.frame = Math.min(5, Math.max(0, old.frame));
  return false;
}

function hasSheet2(base: string | undefined): boolean {
  const path = sheet2Of(base);
  return Boolean(path && getCachedImage(path));
}

/** Trùm vừa hết choáng: diễn đứng dậy. */
const staggerSeen = new Map<string, { was: boolean; upAt: number }>();
function staggerTrack(enemy: CombatantRuntime, now: number): { was: boolean; upAt: number } {
  let t = staggerSeen.get(enemy.unitUid);
  if (!t) {
    if (staggerSeen.size > 60) staggerSeen.clear();
    staggerSeen.set(enemy.unitUid, (t = { was: false, upAt: -1e9 }));
  }
  const is = enemy.staggerTurns > 0 && enemy.alive;
  if (t.was && !is && enemy.alive) t.upAt = now;
  t.was = is;
  return t;
}

function enemyPose(session: BattleSessionState, vis: BattleVisualState, enemy: CombatantRuntime, nowMs: number, index: number, idleFrame6: number): UnitPose {
  const p = poseFor(vis, enemy);
  const home = getCombatantScreenAnchor(session, enemy);
  p.home.x = home.x; p.home.y = home.y;
  p.flip = false;
  p.control = undefined;
  const act = enemyChoreoNow(session, vis, enemy, nowMs);
  p.choreo = act?.choreo;
  p.foePose = act && !calmMotion() ? act.choreo.pose?.(act.time) : undefined;
  p.clones = act && !calmMotion() ? act.choreo.clones?.(act.time) : undefined;
  foePoseNow = p.foePose;
  const motion = enemy.alive ? motionPose(session, vis, enemy, nowMs) : undefined;
  foePoseNow = undefined;
  const boss = isBossUnit(enemy);
  const sheet = bossSheet(enemy);
  const rows = rowsOf(enemy);
  let row: number = rows.idle;
  let frame = (idleFrame6 + index * 2) % 6;
  const ov = vis.playback?.enemyPoseOverrides[enemy.unitUid];
  const cin = vis.cinema;
  const phasing = cin?.kind === 'phase' && cin.uid === enemy.unitUid && sheet && enemy.alive;
  if (leftField(enemy)) {
    row = rows.idle;
  } else if (!enemy.alive) {
    row = rows.dead;
    const d = presenceOf(session, enemy, nowMs, fadePresence).deathAt ?? -1e9;
    frame = Math.max(0, Math.min(5, Math.floor((nowMs - d) / 110)));
  } else if (phasing && cin) {
    row = ROW.boss.phase;
    frame = Math.min(5, Math.max(0, Math.floor((nowMs - cin.startedMs) / 190)));
  } else if (motion) {
    // đòn phóng / thi triển của Trùm dùng hàng riêng
    row = sheet && vis.motion && !vis.motion.melee ? ROW.boss.cast : rows.attack;
    frame = motion.frame;
  } else if (enemy.staggerTurns > 0 || (enemy.statuses ?? []).some((s) => s.id === 'stun')) {
    row = rows.hurt;
    frame = Math.floor(nowMs / 160) % 6;
  } else if (ov && nowMs >= ov.startedMs && nowMs - ov.startedMs < 750) {
    row = ov.row;
    frame = Math.min(5, Math.max(0, Math.floor((nowMs - ov.startedMs) / 125)));
  }
  p.drawW = boss ? 272 : sheet ? 200 : enemy.isMinion || enemy.isSummon ? 138 : 176;
  if (boss && enemy.templateId === 'leviathan_sovereign') p.drawW = 292;
  // ô vẽ Trùm chừa chân ~8%, quái ~20%
  p.sheetPath = enemy.spriteRef;
  p.cell = sheet ? 256 : 192;
  p.rows = sheet ? 6 : 4;
  p.row = row;
  p.frame = frame;
  p.footFrac = sheet ? 0.13 : 34 / (enemy.isMinion || enemy.isSummon ? 136 : 168);
  p.lunge.x = motion?.x ?? 0;
  p.lunge.y = motion?.y ?? 0;
  p.lift = motion?.lift ?? 0;
  p.alpha = enemy.alive ? 1 : 0.75;
  p.moving = Boolean(motion && (motion.x || motion.y));
  p.faint = sheet && !boss ? 0.24 : 0;
  p.shown = 1;
  p.missing = sheetMissing(p.sheetPath);
  // ---- sheet nhiều tư thế
  const kind: SheetKind = sheet ? 'boss' : 'foe';
  if (enemy.alive && !leftField(enemy)) {
    const stood = staggerTrack(enemy, nowMs);
    const cell = act?.choreo.cell?.(act.time);
    const scene = cin && !cin.skipped && (cin.kind === 'phase' || (cin.kind === 'intro' && cin.durationMs > 1200)) && cin.uid === enemy.unitUid && nowMs < cin.startedMs + cin.durationMs && hasSheet2(enemy.spriteRef)
      ? bossCinemaCell(enemy.templateId, cin.kind, cin.phase ?? 1, Math.max(0, Math.min(1, (nowMs - cin.startedMs) / cin.durationMs))) : undefined;
    if (scene) applyCell(p, enemy.spriteRef, scene, kind);
    else if (phasing && cin) {
      if (hasSheet2(enemy.spriteRef)) {
        const k = Math.floor((nowMs - cin.startedMs) / 150);
        applyCell(p, enemy.spriteRef, k < 6 ? bossCell('transform', k) : k < 12 ? bossCell('transform2', k - 6) : bossCell('roar', Math.min(5, k - 12)), kind);
      }
    } else if (cell) applyCell(p, enemy.spriteRef, cell, kind);
    else if (motion) { /* giữ hàng cũ */ }
    else if (enemy.staggerTurns > 0 && hasSheet2(enemy.spriteRef)) {
      const f = Math.floor(nowMs / 150) % 6;
      applyCell(p, enemy.spriteRef, sheet ? bossCell('stagger', f) : foeCell('stagger', f), kind);
    } else if (sheet && nowMs - stood.upAt < 620 && hasSheet2(enemy.spriteRef)) applyCell(p, enemy.spriteRef, bossCell('get_up', (nowMs - stood.upAt) / 104), kind);
    else if (row === rows.idle && (enemy.phaseIndex ?? 1) >= 3 && hasSheet2(enemy.spriteRef)) {
      applyCell(p, enemy.spriteRef, sheet ? bossCell('enraged', frame) : foeCell('enraged', frame), kind);
    }
  }
  return p;
}

/** Anh Hùng đang do người chơi điều khiển (né đòn, Loạn Đả). Trả về true nếu đã đặt tư thế. */
const spot = { x: 0, z: 0 };
function controlPose(vis: BattleVisualState, p: UnitPose, hero: CombatantRuntime, nowMs: number): boolean {
  const run = vis.realtime?.hero.unitUid === hero.unitUid ? vis.realtime : vis.assault?.hero.unitUid === hero.unitUid ? vis.assault : undefined;
  const base = p.sheetPath;
  if (!run) {
    const back = vis.comeback;
    if (!back || back.uid !== hero.unitUid) return false;
    const k = (nowMs - back.at) / 300;
    if (k < 0 || k >= 1) { vis.comeback = undefined; return false; }
    const left = 1 - k * k * (3 - 2 * k);
    p.lunge.x = back.x * left;
    p.lunge.y = back.y * left;
    p.moving = true;
    if (Math.hypot(back.x, back.y) > 8) { p.flip = back.x > 0; applyCell(p, base, heroCell('run', Math.floor(nowMs / 70) % 6), 'hero'); }
    return true;
  }
  const { core, frame } = run;
  let fx = core.x, fz = core.z, air = core.y;
  let running = core.pose === 'run';
  if (run.mode === 'assault' && run.sim < 0) {
    // đếm ngược: lao từ chỗ đứng vào sát địch
    const k = Math.min(1, Math.max(0, 1 + (run.sim + 260) / 560));
    const e = k * k * (3 - 2 * k);
    fieldToWorld(frame, fx, fz, spot);
    const hx = (p.home.x - BATTLE_CANVAS_W / 2) * WPC, hz = (p.home.y - 240) * WZ;
    spot.x = hx + (spot.x - hx) * e;
    spot.z = hz + (spot.z - hz) * e;
    running = k > 0.02 && k < 0.98;
    air = 0;
  } else fieldToWorld(frame, fx, fz, spot);
  p.lift = (air * JUMP_HEIGHT) / WPC;
  p.lunge.x = spot.x / WPC + BATTLE_CANVAS_W / 2 - p.home.x;
  p.lunge.y = spot.z / WZ + 240 - p.home.y - p.lift;
  p.control = run.mode;
  const age = core.t - core.poseAt;
  let cell = running && core.pose !== 'run' ? heroCell('run', Math.floor(nowMs / 76) % 6) : controlCell(core.pose, age, core.t);
  p.flip = (core.pose === 'run' || core.pose === 'side' || core.pose === 'dash') && core.face < 0;
  if (run.mode === 'assault') {
    // luôn quay mặt về phía địch khi ra đòn
    const left = fx > 0.06;
    const move = run.moveChoreo;
    if (run.core.move_) {
      p.flip = left;
      const k = run.moveK;
      const own = move?.cell?.(k);
      if (own) cell = own;
      else if (move?.frame) { const f = move.frame(k); cell = { sheet: 'battle', row: f.row, frame: f.frame }; }
      else cell = heroCell(run.core.move_ === 'light' ? (run.core.moveIdx % 2 ? 'attack_c' : 'attack_b') : 'heavy', k * 6);
    } else if (!running) p.flip = left;
  }
  if (cell) applyCell(p, base, cell, 'hero');
  else if (!hasSheet2(base)) { p.row = 0; p.frame = Math.floor(nowMs / 135) % 6; }
  p.moving = core.dashing || (running && run.mode === 'assault' && run.sim < 0);
  return true;
}

function heroPose(session: BattleSessionState, vis: BattleVisualState, hero: CombatantRuntime, nowMs: number, index: number, idleFrame6: number, partySize: number): UnitPose {
  const p = poseFor(vis, hero);
  const anchor = getCombatantScreenAnchor(session, hero);
  p.home.x = anchor.x; p.home.y = anchor.y;
  const motion = hero.alive ? motionPose(session, vis, hero, nowMs) : undefined;
  const response = vis.response?.targetUids.includes(hero.unitUid) && nowMs - vis.response.at < 350 ? vis.response : undefined;
  let row = 0;
  let frame = (idleFrame6 + index * 2) % 6;
  let lungeX = 0;
  let lungeY = 0;
  let lift = 0;
  if (!hero.alive) {
    row = 5;
    frame = 5;
  } else if (response) {
    row = response.row;
    const phase = Math.max(0, Math.min(1, (nowMs - response.at) / 350));
    frame = Math.min(5, Math.floor(phase * 6));
    if (row === 4) {
      lungeX = -Math.sin(phase * Math.PI) * (response.landed ? 47 : 24);
      lungeY = Math.sin(phase * Math.PI) * 13;
    }
  } else if (motion) {
    // vũ đạo riêng của chiêu chọn khung hình theo giờ đã bẻ cong, để khung dừng cùng lúc với thân
    const m = vis.motion!;
    const cf = heroChoreoFrame(m.skillId, warpMotionTime(vis, nowMs, battleOptions.hitStop && !calmMotion()), m.startMs, m.beats);
    row = cf?.row ?? (m.cast ? 2 : 1);
    frame = cf?.frame ?? motion.frame;
    lungeX = motion.x;
    lungeY = motion.y;
    lift = motion.lift;
  } else if (vis.playback?.heroPoseOverrides[hero.unitUid] && nowMs >= vis.playback.heroPoseOverrides[hero.unitUid].startedMs) {
    const ov = vis.playback.heroPoseOverrides[hero.unitUid];
    row = ov.row;
    const elapsed = Math.max(0, nowMs - ov.startedMs);
    frame = row === 5 ? Math.min(2, Math.floor(elapsed / 120)) : Math.min(5, Math.floor(elapsed / 125));
    if (vis.playback.riposteHeroUid === hero.unitUid) {
      const target = session.combatants.find((unit) => unit.unitUid === vis.playback?.riposteTargetUid);
      const other = target ? getCombatantScreenAnchor(session, target) : anchor;
      const reach = Math.max(0, 1 - 108 / Math.max(1, Math.hypot(other.x - anchor.x, other.y - anchor.y)));
      const dash = Math.sin(Math.min(1, elapsed / 730) * Math.PI);
      lungeX = (other.x - anchor.x) * reach * dash;
      lift = 13 * dash;
      lungeY = (other.y - anchor.y) * reach * dash - lift;
    }
  } else if ((hero.statuses ?? []).some((s) => s.id === 'stun')) {
    row = 5;
    frame = 0;
  }
  const baseWidth = partySize > 3 ? 138 : 150;
  p.drawW = hero.templateId === 'jung_afterglow' ? Math.round(baseWidth * 1.12) : baseWidth;
  p.sheetPath = hero.spriteRef ?? `units/heroes/${hero.templateId}-battle.png`;
  p.cell = 192;
  p.rows = 6;
  p.row = row;
  p.frame = frame;
  p.footFrac = 28 / p.drawW;
  p.lunge.x = lungeX;
  p.lunge.y = lungeY;
  p.lift = lift;
  p.alpha = 1;
  p.moving = Boolean(lungeX || lungeY);
  p.shown = vis.roster ? enteringShown(vis.roster, hero.unitUid, nowMs) : 1;
  p.missing = sheetMissing(p.sheetPath);
  p.flip = false;
  p.control = undefined;
  p.foePose = undefined;
  p.clones = undefined;
  p.choreo = undefined;
  if (!hero.alive) return p;
  if (controlPose(vis, p, hero, nowMs)) return p;
  // ---- sheet nhiều tư thế
  const base = p.sheetPath;
  if (response) {
    const age = nowMs - response.at;
    if (hasSheet2(base)) applyCell(p, base, response.row === 4 ? heroCell('dodge_side', age / 58) : response.landed ? heroCell('parry', age / 58) : heroCell('guard', age / 80), 'hero');
  } else if (motion) {
    const m = vis.motion!;
    const own = heroChoreo.heroChoreoCell(m.skillId, warpMotionTime(vis, nowMs, battleOptions.hitStop && !calmMotion()), m.startMs, m.beats);
    if (own) applyCell(p, base, own, 'hero');
  } else {
    const ov = vis.playback?.heroPoseOverrides[hero.unitUid];
    const age = ov ? nowMs - ov.startedMs : -1;
    if (ov && age >= 0) {
      if (hasSheet2(base)) {
        if (ov.row === 5) {
          // trúng đòn nặng: ngã ra rồi lồm cồm dậy
          if (age < 380) applyCell(p, base, heroCell('hurt_heavy', age / 64), 'hero');
          else if (age < 980) applyCell(p, base, heroCell('get_up', (age - 380) / 100), 'hero');
          else applyCell(p, base, { sheet: 'battle', row: 0, frame: idleFrame6 }, 'hero');
        } else if (vis.playback?.riposteHeroUid === hero.unitUid) applyCell(p, base, age < 360 ? heroCell('attack_b', age / 60) : heroCell('attack_c', (age - 360) / 62), 'hero');
        else if (ov.row === 3) applyCell(p, base, heroCell('parry', age / 70), 'hero');
        else if (ov.row === 4) applyCell(p, base, heroCell('dodge_side', age / 70), 'hero');
      }
    } else if (row === 0 && hasSheet2(base)) {
      if (session.state === 'VICTORY') applyCell(p, base, heroCell('victory', Math.floor(nowMs / 140 + index) % 6), 'hero');
      else if (hero.hp / Math.max(1, hero.maxHp) < 0.25) applyCell(p, base, heroCell('low_hp', frame), 'hero');
    }
  }
  return p;
}

/** Người vừa bị thay ra: nằm yên chỗ cũ rồi tan dần. */
function leavingPose(p: UnitPose, shown: number): UnitPose {
  p.row = 5;
  p.frame = 5;
  p.lunge.x = 0;
  p.lunge.y = 0;
  p.lift = 0;
  p.moving = false;
  p.shown = shown;
  return p;
}

function partyUids(session: BattleSessionState): string[] {
  const out: string[] = [];
  for (const c of session.combatants) if (c.side === 'party') out.push(c.unitUid);
  return out;
}

// ---------------------------------------------------------------- nạp sprite lười

const loading = new Set<string>();
/** ảnh hỏng → mốc được thử lại */
const failed = new Map<string, number>();
const RETRY_MS = 12_000;

/** Nạp sprite nếu chưa có. Ảnh hỏng thì 12 giây mới thử lại, không hỏi máy chủ mỗi khung. */
function wantSheet(path: string | undefined, now: number): void {
  if (!path || loading.has(path) || getCachedImage(path) || (failed.get(path) ?? 0) > now) return;
  loading.add(path);
  void loadExpeditionImage(path)
    .then(() => { failed.delete(path); })
    .catch(() => { failed.set(path, now + RETRY_MS); })
    .finally(() => { loading.delete(path); });
}

/** Sheet nhiều tư thế là phần thêm: hỏng thì hai phút sau mới hỏi lại, trong lúc đó dùng sheet cũ. */
function wantSheet2(base: string | undefined, now: number): void {
  const path = sheet2Of(base);
  if (!path || loading.has(path) || getCachedImage(path) || (failed.get(path) ?? 0) > now) return;
  loading.add(path);
  void loadExpeditionImage(path)
    .then(() => { failed.delete(path); })
    .catch(() => { failed.set(path, now + 120_000); })
    .finally(() => { loading.delete(path); });
}

function sheetMissing(path: string | undefined): boolean {
  return !path || (failed.has(path) && !getCachedImage(path));
}

// ---------------------------------------------------------------- sự kiện → hình

const MIDFIELD = { x: 400, y: 180 } as const;
const PHASE_MS = 2700;
const BREAK_MS = 1000;
const FINISH_MS = 1700;

export function enqueueEventsIntoVisuals(params: {
  vis: BattleVisualState;
  session: BattleSessionState;
  events: readonly TurnResolutionEvent[];
  actorUid: string;
  kind: 'player_skill' | 'player_item' | 'enemy_turn';
  skillSlotKind?: 'basic' | 'active' | 'ultimate' | 'passive';
  vfxKey?: string;
  nowMs: number;
}): number {
  const { vis, session, events, actorUid, kind, skillSlotKind, vfxKey, nowMs } = params;
  if (vfxKey) {
    void loadExpeditionImage(`vfx/skills/${vfxKey}-cast.png`).catch(() => {});
    void loadExpeditionImage(`vfx/skills/${vfxKey}-effect.png`).catch(() => {});
  }

  const heroPoseOverrides: Record<string, { row: number; startedMs: number }> = {};
  const enemyPoseOverrides: Record<string, { row: number; startedMs: number }> = {};
  const fxTargets: string[] = [];
  const fxQueue = (vis.fxQueue ??= []);
  let riposteHeroUid: string | undefined;
  let riposteTargetUid: string | undefined;
  const stood = poseStore.get(vis)?.byUid;
  // người vừa bị thay ra không còn trong phiên, nhưng số sát thương cuối vẫn phải hiện đúng chỗ họ đứng
  const unitOf = (uid?: string) => session.combatants.find((c) => c.unitUid === uid) ?? (uid ? stood?.get(uid)?.unit : undefined);
  const swapped = trackRoster((vis.roster ??= newRoster()), partyUids(session), nowMs);
  // mỗi đơn vị có hàng chữ nổi riêng để các số không đè nhau mà vẫn nhanh khi đánh lan
  const lane = new Map<string, number>();
  let end = nowMs + 320;
  const slot = (uid: string | undefined, gap: number) => {
    const key = uid ?? actorUid;
    const n = lane.get(key) ?? 0;
    lane.set(key, n + gap);
    const at = nowMs + n;
    end = Math.max(end, at);
    return at;
  };
  let seq = 0;
  const push = (uid: string | undefined, text: string, kindOf: PopupKind, born: number, opts: { color?: string; dy?: number; dur?: number; sub?: string; dx?: number; big?: boolean } = {}) => {
    const u = unitOf(uid);
    const a = (uid ? stood?.get(uid)?.home : undefined) ?? (u ? getCombatantScreenAnchor(session, u) : MIDFIELD);
    vis.popups.push({
      id: vis.nextPopupId++, x: a.x, y: a.y + (opts.dy ?? -68), text, color: opts.color ?? '#ffffff', bornMs: born, durationMs: opts.dur ?? 1150,
      big: opts.big, kind: kindOf, uid, sub: opts.sub, dx: opts.dx,
    });
  };
  const hurtPose = (u: CombatantRuntime | undefined, at: number) => {
    if (!u) return;
    if (u.side === 'party') heroPoseOverrides[u.unitUid] = { row: 5, startedMs: at };
    else enemyPoseOverrides[u.unitUid] = { row: rowsOf(u).hurt, startedMs: at };
  };

  const actor = unitOf(actorUid);
  if (kind === 'player_skill') {
    heroPoseOverrides[actorUid] = { row: skillSlotKind === 'basic' ? 1 : 2, startedMs: nowMs };
  } else if (actor && kind === 'enemy_turn') {
    enemyPoseOverrides[actorUid] = { row: bossSheet(actor) ? (session.bossMoveCursor % 2 === 0 ? ROW.boss.cast : ROW.boss.attack) : ROW.enemy4.attack, startedMs: nowMs };
  }

  let phase: { uid: string; title: string; at: number; index: number } | undefined;
  let broke: { uid: string; at: number } | undefined;

  let blocked = false;

  for (const ev of events) {
    const tgt = unitOf(ev.targetUid ?? ev.actorUid);
    const tid = tgt?.unitUid;
    if (ev.kind === 'hit') {
      const born = slot(tid, 105);
      const heroHurt = tgt?.side === 'party';
      const pk: PopupKind = ev.isCrit ? 'crit' : heroHurt ? 'hurt' : ev.affinity === 'weak' ? 'weak' : ev.affinity === 'resist' ? 'resist' : 'hit';
      const sub = ev.isCrit ? (ev.affinity === 'weak' ? 'CHÍ MẠNG · KHẮC HỆ' : ev.affinity === 'resist' ? 'CHÍ MẠNG · KHÁNG' : 'CHÍ MẠNG') : ev.affinity === 'weak' ? 'KHẮC HỆ' : ev.affinity === 'resist' ? 'KHÁNG' : ev.grade === 'perfect' && !heroHurt ? 'HOÀN HẢO' : undefined;
      push(tid, String(ev.amount ?? 0), pk, born, { dx: ((seq++ % 3) - 1) * 20, dur: ev.isCrit ? 1350 : 1150, sub });
      hurtPose(tgt, born);
      if (tgt?.side === 'enemy' && !fxTargets.includes(tgt.unitUid)) fxTargets.push(tgt.unitUid);
      if (ev.isCrit) {
        vis.shakeUntilMs = Math.max(vis.shakeUntilMs, born + 160);
        fxQueue.push({ at: born, kind: 'hit', actorUid: ev.actorUid, targetUid: tid, crit: true });
      }
    } else if (ev.kind === 'parry') {
      heroPoseOverrides[ev.actorUid] = { row: 3, startedMs: slot(ev.actorUid, 105) };
    } else if (ev.kind === 'parry_counter') {
      const born = slot(ev.targetUid, 105);
      riposteHeroUid = ev.actorUid;
      riposteTargetUid = ev.targetUid;
      heroPoseOverrides[ev.actorUid] = { row: 3, startedMs: born };
      push(ev.targetUid, String(ev.amount ?? 0), 'crit', born + 320, { dy: -96, dur: 1150, sub: 'PHẢN ĐÒN' });
      hurtPose(unitOf(ev.targetUid), born + 320);
      fxQueue.push({ at: born + 320, kind: 'hit', actorUid: ev.actorUid, targetUid: ev.targetUid, crit: true });
      vis.flashUntilMs = born + 120;
      vis.flashColor = '#fde68a';
    } else if (ev.kind === 'dodge' || ev.kind === 'evade') {
      const born = slot(ev.actorUid, 90);
      if (unitOf(ev.actorUid)?.side === 'party') heroPoseOverrides[ev.actorUid] = { row: 4, startedMs: born };
      if (ev.kind === 'evade') push(ev.targetUid ?? ev.actorUid, 'Né!', 'label', born, { color: '#bff0ff' });
    } else if (ev.kind === 'heal') {
      if (!ev.amount) continue;
      const born = slot(tid, 80);
      push(tid, `+${ev.amount}`, 'heal', born);
      fxQueue.push({ at: born, kind: 'heal', actorUid: ev.actorUid, targetUid: tid });
    } else if (ev.kind === 'shield') {
      const born = slot(tid, 80);
      if (!ev.amount) {
        // đòn bị chặn hẳn (lớp chắn một đòn)
        if (kind !== 'enemy_turn' || ev.amount === 0) continue;
        push(tid, 'Chặn!', 'label', born, { color: '#bfe0ff' });
        fxQueue.push({ at: born, kind: 'shield', actorUid: ev.actorUid, targetUid: tid });
        blocked = true;
        continue;
      }
      push(tid, `+${ev.amount}`, 'shield', born, { sub: 'GIÁP' });
      fxQueue.push({ at: born, kind: 'shield', actorUid: ev.actorUid, targetUid: tid });
    } else if (ev.kind === 'ap_grant') {
      if (!ev.amount) continue;
      push(tid, `${ev.amount > 0 ? '+' : ''}${ev.amount}`, 'ap', slot(tid, 60), { sub: 'AP', dx: 24 });
    } else if ((ev.kind as string) === 'assault') {
      // tổng sát thương của Loạn Đả: một số lớn kèm điểm
      const born = slot(tid, 200);
      hurtPose(tgt, born);
      push(tid, `${ev.amount ?? 0}`, 'crit', born, { sub: `LOẠN ĐẢ ${(ev as { score?: number }).score ?? 0}`, dur: 1500, big: true });
      fxQueue.push({ at: born, kind: 'hit', actorUid: ev.actorUid, targetUid: tid, crit: true });
      vis.shakeUntilMs = Math.max(vis.shakeUntilMs, born + 260);
    } else if (ev.kind === 'break_stagger') {
      const born = slot(ev.targetUid, 160);
      hurtPose(tgt, born);
      push(ev.targetUid, 'PHÁ THẾ!', 'big', born, { color: '#ffd089', dy: -114, dur: 1500, big: true });
      fxQueue.push({ at: born, kind: 'break', actorUid: ev.actorUid, targetUid: ev.targetUid });
      vis.shakeUntilMs = Math.max(vis.shakeUntilMs, born + 320);
      vis.flashUntilMs = born + 140;
      vis.flashColor = '#fdba74';
      if (tgt?.side === 'enemy' && ev.targetUid) broke = { uid: ev.targetUid, at: born };
    } else if (ev.kind === 'boss_phase_shift' && ev.phaseTitleVi) {
      const at = slot(ev.actorUid, 0) + 420;
      phase = { uid: ev.actorUid, title: ev.phaseTitleVi, at, index: unitOf(ev.actorUid)?.phaseIndex ?? 2 };
    } else if (ev.kind === 'status_apply' && ev.statusId) {
      const d = STATUS_DEFS[ev.statusId as StatusId];
      if (!d) continue;
      const born = slot(ev.targetUid, 70) + 180;
      push(ev.targetUid, `${d.nameVi}${(ev.stacks ?? 1) > 1 ? ' ×' + ev.stacks : ''}`, 'status', born, { color: d.color, dy: -40, dur: 1050 });
      fxQueue.push({ at: born, kind: 'status', actorUid: ev.actorUid, targetUid: ev.targetUid, color: hexOf(d.color) });
    } else if (ev.kind === 'status_tick' && ev.statusId) {
      const d = STATUS_DEFS[ev.statusId as StatusId];
      const born = slot(tid, 105);
      push(ev.targetUid, String(ev.amount ?? 0), tgt?.side === 'party' ? 'hurt' : 'mech', born, { sub: d?.nameVi, dy: -60 });
      hurtPose(tgt, born);
    } else if (ev.kind === 'kit_hit') {
      const born = slot(tid, 105);
      push(tid, String(ev.amount ?? 0), tgt?.side === 'party' ? 'hurt' : 'mech', born, { sub: ev.labelVi, dx: ((seq++ % 3) - 1) * 20 });
      hurtPose(tgt, born);
    } else if (ev.kind === 'mech_fx') {
      const fam = fxFamily(ev.fxKey ?? '');
      if (ev.fxKey === 'negate') blocked = true;
      const born = slot(tid, ev.labelVi ? 210 : 60);
      if (ev.labelVi) {
        const big = fxIsBig(ev.fxKey);
        push(tid, ev.labelVi, big ? 'big' : 'label', born, { color: fxTextColor(ev.fxKey, unitOf(ev.actorUid)?.element), dy: big ? -120 : -100, dur: big ? 1600 : 1300, big });
      }
      if (ev.fxKey) fxQueue.push({ at: born, kind: 'key', key: ev.fxKey, actorUid: ev.actorUid, targetUid: ev.targetUid ?? ev.actorUid });
      if (fam === 'fury') (vis.auras ??= {})[ev.actorUid] = 0xff4838;
    } else if (ev.kind === 'summon') {
      const born = slot(ev.actorUid, 190) + 60;
      const add = unitOf(ev.targetUid);
      if (ev.targetUid) markSpawn(session, ev.targetUid, born + 380);
      if (add?.spriteRef) void loadExpeditionImage(add.spriteRef).catch(() => {});
      fxQueue.push({ at: born, kind: 'summon', actorUid: ev.actorUid, targetUid: ev.targetUid });
      push(ev.targetUid, ev.labelVi ?? add?.nameVi ?? 'Viện binh', 'label', born + 520, { color: '#d9f99d', dy: -92, dur: 1300 });
      end = Math.max(end, born + 700);
    } else if (ev.kind === 'detonate') {
      const born = slot(ev.targetUid, 130) + 160;
      push(ev.targetUid, String(ev.amount ?? 0), 'break', born, { dy: -100, dur: 1300, sub: 'KÍCH NỔ' });
      fxQueue.push({ at: born, kind: 'key', key: 'boom.detonate', actorUid: ev.actorUid, targetUid: ev.targetUid });
    } else if (ev.kind === 'freeze') {
      const born = slot(ev.targetUid, 120) + 120;
      push(ev.targetUid, 'ĐÓNG BĂNG!', 'big', born, { color: '#cdeeff', dy: -120, dur: 1400, big: true });
      fxQueue.push({ at: born, kind: 'key', key: 'crack.frost', actorUid: ev.actorUid, targetUid: ev.targetUid });
    } else if (ev.kind === 'charging') {
      const born = slot(ev.actorUid, 120);
      push(ev.actorUid, 'ĐANG GỒNG SỨC', 'big', born, { color: '#ffb36a', dy: -120, dur: 1500, big: true });
      fxQueue.push({ at: born, kind: 'key', key: 'warn.charge', actorUid: ev.actorUid });
    } else if (ev.kind === 'charge_interrupt') {
      const born = slot(ev.targetUid, 120) + 160;
      push(ev.targetUid, 'NGẮT GỒNG!', 'big', born, { color: '#a7f3d0', dy: -132, dur: 1500, big: true });
      fxQueue.push({ at: born, kind: 'key', key: 'cut.interrupt', actorUid: ev.actorUid, targetUid: ev.targetUid });
    } else if (ev.kind === 'charge_burst') {
      push(ev.actorUid, `BỘC PHÁT ×${ev.amount ?? 0}${ev.stacks ? ' · ĐẦY' : ''}`, 'label', slot(ev.actorUid, 100), { color: '#f3c8ff', dy: -104, dur: 1300 });
    } else if (ev.kind === 'last_stand') {
      const born = slot(ev.actorUid, 120);
      push(ev.actorUid, 'BẤT KHUẤT!', 'big', born, { color: '#ffe27a', dy: -100, dur: 1400, big: true });
      fxQueue.push({ at: born, kind: 'key', key: 'full.light', actorUid: ev.actorUid });
    } else if (ev.kind === 'thorns') {
      push(ev.targetUid, String(ev.amount ?? 0), 'mech', slot(ev.targetUid, 80) + 100, { sub: 'Gai phản', dy: -50, dur: 1000 });
    } else if (ev.kind === 'cleanse') {
      push(ev.targetUid, 'Thanh tẩy', 'label', slot(ev.targetUid, 70) + 160, { color: '#e0f2fe', dy: -30, dur: 1000 });
    } else if (ev.kind === 'dispel') {
      push(ev.targetUid, 'Xoá bùa lợi', 'label', slot(ev.targetUid, 70) + 160, { color: '#e9d5ff', dy: -30, dur: 1000 });
    } else if (ev.kind === 'stagger_skip') {
      push(ev.actorUid, ev.statusId === 'stun' ? 'Mất lượt' : 'Choáng', 'label', slot(ev.actorUid, 100), { color: '#e2e8f0', dy: -90, dur: 1100 });
    }
  }

  if (blocked) playExpeditionSfx('guard_block');

  let total = Math.max(920, end - nowMs + 640);
  if (swapped) {
    total = Math.max(total, SWAP_MS);
    const next = session.combatants.find((c) => c.side === 'party');
    if (next) push(next.unitUid, 'ĐỘI DỰ BỊ VÀO TRẬN', 'big', nowMs + ENTER_DELAY_MS, { color: '#ffe27a', dy: -120, dur: 1500, big: true });
  }
  const scenes = battleOptions.scenes && !calmMotion();
  const won = session.state === 'VICTORY';
  if (phase && !won) {
    fxQueue.push({ at: phase.at, kind: 'phase', actorUid: phase.uid, targetUid: phase.uid });
    vis.shakeUntilMs = phase.at + 600;
    if (scenes) {
      const ms = bossCinemaMs(unitOf(phase.uid)?.templateId ?? '', 'phase', phase.index) ?? PHASE_MS;
      queueCinema(vis, { kind: 'phase', uid: phase.uid, startedMs: phase.at, durationMs: ms, titleVi: phase.title, phase: phase.index });
      total = Math.max(total, phase.at - nowMs + ms - 60);
    } else {
      vis.phaseBanner = { titleVi: phase.title, untilMs: phase.at + 2400 };
      total = Math.max(total, 1500);
    }
  } else if (broke && !won) {
    if (scenes) {
      queueCinema(vis, { kind: 'break', uid: broke.uid, startedMs: broke.at + 20, durationMs: BREAK_MS });
      total = Math.max(total, broke.at - nowMs + BREAK_MS + 60);
    }
  }
  if (won) {
    const lastFoe = [...session.combatants].reverse().find((c) => isBossUnit(c)) ?? unitOf(fxTargets[fxTargets.length - 1]) ?? session.combatants.find((c) => c.side === 'enemy');
    if (lastFoe && scenes) {
      queueCinema(vis, { kind: 'finish', uid: lastFoe.unitUid, startedMs: nowMs + 120, durationMs: FINISH_MS });
      total = Math.max(total, 120 + FINISH_MS);
    }
  } else if (session.state === 'DEFEAT') {
    const hero = session.combatants.find((c) => c.side === 'party');
    if (hero) queueCinema(vis, { kind: 'defeat', uid: hero.unitUid, startedMs: nowMs + 200, durationMs: 1300 });
    total = Math.max(total, 1400);
  }

  vis.playback = {
    kind, actorUid, vfxKey, heroPoseOverrides, enemyPoseOverrides, fxTargets, riposteHeroUid, riposteTargetUid,
    startedMs: nowMs,
    durationMs: total,
  };
  return total;
}

function hexOf(css: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(css);
  return m ? parseInt(m[1], 16) : 0xffffff;
}

// ---------------------------------------------------------------- vẽ khung hình

/** Vùng nhìn thấy của canvas 780×360 sau khi phủ kín sân khấu (object-fit: cover). */
const view = { left: 0, right: BATTLE_CANVAS_W, top: 0, bottom: BATTLE_CANVAS_H, k: 1 };
let sizedAt = 0;

function fitCanvas(ctx: CanvasRenderingContext2D, now: number): void {
  const el = ctx.canvas;
  if (now - sizedAt > 300 || !el.dataset.k) {
    sizedAt = now;
    const w = el.clientWidth || BATTLE_CANVAS_W;
    const h = el.clientHeight || BATTLE_CANVAS_H;
    const cover = Math.max(w / BATTLE_CANVAS_W, h / BATTLE_CANVAS_H);
    const k = Math.max(1, Math.min(3, Math.round(cover * Math.min(1.5, window.devicePixelRatio || 1) * 4) / 4));
    if (el.width !== Math.round(BATTLE_CANVAS_W * k)) {
      el.width = Math.round(BATTLE_CANVAS_W * k);
      el.height = Math.round(BATTLE_CANVAS_H * k);
    }
    el.dataset.k = String(k);
    view.k = k;
    view.left = (BATTLE_CANVAS_W - w / cover) / 2;
    view.right = BATTLE_CANVAS_W - view.left;
    view.top = (BATTLE_CANVAS_H - h / cover) / 2;
    view.bottom = BATTLE_CANVAS_H - view.top;
  }
  ctx.setTransform(view.k, 0, 0, view.k, 0, 0);
}

export function renderBattleCanvas(params: {
  ctx: CanvasRenderingContext2D;
  nowMs: number;
  session: BattleSessionState;
  vis: BattleVisualState;
  hoverTargetUid?: string;
}): void {
  const { ctx, nowMs, session, vis } = params;
  fitCanvas(ctx, nowMs);
  ctx.imageSmoothingEnabled = false;

  if (vis.playback && nowMs - vis.playback.startedMs >= vis.playback.durationMs) vis.playback = null;
  for (let i = vis.popups.length - 1; i >= 0; i--) if (nowMs - vis.popups[i].bornMs >= vis.popups[i].durationMs) vis.popups.splice(i, 1);
  if (vis.phaseBanner && nowMs >= vis.phaseBanner.untilMs) vis.phaseBanner = null;
  beginBattle(vis, session, nowMs);
  stepCinema(vis, nowMs);
  trackPresence(session, nowMs);
  const mo = vis.motion;
  if (mo && mo.skillId && mo.ult === undefined) mo.ult = EXPEDITION_SKILLS_BY_ID[mo.skillId]?.slotKind === 'ultimate';

  vis.realtime?.update(nowMs);
  vis.assault?.update(nowMs);
  if (!vis.roster) trackRoster((vis.roster = newRoster()), partyUids(session), nowMs);
  const stage = vis.view3d;
  // chế độ 2D không vẽ hiệu ứng 3D: bỏ lệnh cũ để hàng đợi không phình
  if (!stage && vis.fxQueue?.length) vis.fxQueue = vis.fxQueue.filter((f) => nowMs - f.at < 1500);
  ctx.clearRect(0, 0, BATTLE_CANVAS_W, BATTLE_CANVAS_H);
  ctx.save();
  if (nowMs < vis.shakeUntilMs && !stage && battleOptions.shake > 0) {
    ctx.translate(Math.round(Math.sin(nowMs / 23) * 3 * battleOptions.shake), Math.round(Math.sin(nowMs / 17) * 2 * battleOptions.shake));
  }

  // 1. Nền (chế độ 3D: sân khấu three.js tự vẽ nền và sprite, canvas này chỉ còn lớp phủ)
  if (!stage) {
    const backdrop = getCachedImage(`battle-scenes/${session.mapId}/backdrop.png`);
    const ambient = getCachedImage(`battle-scenes/${session.mapId}/ambient-anim.png`);
    if (backdrop) ctx.drawImage(backdrop, 0, 0, BATTLE_CANVAS_W, BATTLE_CANVAS_H);
    else {
      ctx.fillStyle = '#141229';
      ctx.fillRect(0, 0, BATTLE_CANVAS_W, BATTLE_CANVAS_H);
    }
    if (ambient) {
      const f8 = Math.floor(nowMs / 135) % 8;
      ctx.drawImage(ambient, f8 * BATTLE_CANVAS_W, 0, BATTLE_CANVAS_W, BATTLE_CANVAS_H, 0, 0, BATTLE_CANVAS_W, BATTLE_CANVAS_H);
    }
  }

  const idleFrame6 = Math.floor(nowMs / 135) % 6;
  const intent = session.enemyIntent && session.enemyIntent.actorUid === session.activeActorUid ? session.enemyIntent : null;

  let store = poseStore.get(vis);
  if (!store) poseStore.set(vis, (store = { byUid: new Map(), list: [] }));
  const poses = store.list;
  poses.length = 0;
  let partySize = 0;
  for (const c of session.combatants) if (c.side === 'party') partySize++;
  let ei = 0;
  let pi = 0;
  for (const c of session.combatants) {
    if (c.side === 'enemy') {
      // địch triệu hồi sau: sprite nạp lười
      wantSheet(c.spriteRef, nowMs);
      if (stage) wantSheet2(c.spriteRef, nowMs);
      poses.push(enemyPose(session, vis, c, nowMs, ei++, idleFrame6));
    } else {
      const p = heroPose(session, vis, c, nowMs, pi++, idleFrame6, partySize);
      wantSheet(p.sheetPath, nowMs);
      if (stage) wantSheet2(c.spriteRef ?? `units/heroes/${c.templateId}-battle.png`, nowMs);
      poses.push(p);
    }
  }
  if (vis.roster?.left.size) {
    for (const uid of vis.roster.left.keys()) {
      const gone = store.byUid.get(uid);
      const shown = leavingShown(vis.roster, uid, nowMs);
      if (gone && shown !== undefined) poses.push(leavingPose(gone, shown));
      else { vis.roster.left.delete(uid); store.byUid.delete(uid); }
    }
  }
  poses.sort(byDepth);
  if (stage) stage.frame(nowMs, session, vis, poses);

  const cinema = vis.cinema;
  const motionBusy = Boolean(mo && nowMs < mo.startMs + mo.beats[mo.beats.length - 1] + 460);
  const bare = motionBusy || Boolean(cinema);

  if (!stage) drawFlatUnits(ctx, session, vis, poses, nowMs);

  // 2. Lớp phủ của địch
  for (const p of poses) {
    const enemy = p.unit;
    if (enemy.side !== 'enemy' || !enemy.alive) continue;
    const pr = presenceOf(session, enemy, nowMs, fadePresence);
    if (pr.spawn < 0.8) continue;
    const foot = footOf(stage, p);
    if (!foot) continue;
    if (enemy.aiCharging && !motionBusy) drawCharge(ctx, foot.x, foot.y - foot.head * 0.45, foot.head * 0.6, nowMs);
    if (bare || isBigEnemy(session, enemy) || enemy.untargetable) continue;
    const targeted = params.hoverTargetUid === enemy.unitUid;
    const s = Math.max(0.85, Math.min(1.2, foot.s));
    const top = Math.max(view.top + 46, foot.y - foot.head - 12 * s);
    ctx.save();
    ctx.translate(foot.x, top);
    ctx.scale(s, s);
    drawHeadBar(ctx, enemy, 0, 0, targeted, nowMs);
    ctx.restore();
    if (enemy.statuses?.length) {
      ctx.save();
      ctx.translate(foot.x, foot.y + 3);
      ctx.scale(s * 0.9, s * 0.9);
      drawBattleStatusIcons(ctx, enemy, 0, 0);
      ctx.restore();
    }
  }

  // 3. Lớp phủ của đội
  for (const p of poses) {
    const hero = p.unit;
    if (hero.side !== 'party') continue;
    const foot = footOf(stage, p);
    if (!foot) continue;
    const s = Math.max(0.8, Math.min(1.25, foot.s));
    if (intent && hero.alive && intent.targetUids.includes(hero.unitUid)) {
      const bob = Math.sin(nowMs / 170) * 2.4;
      const y = foot.y - foot.head - 8 + bob;
      ctx.fillStyle = '#ff6b5a';
      ctx.strokeStyle = '#1a0605';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(foot.x - 7, y - 11);
      ctx.lineTo(foot.x + 7, y - 11);
      ctx.lineTo(foot.x, y);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    if (!hero.alive || cinema || p.shown < 0.9) continue;
    ctx.save();
    ctx.translate(foot.x, foot.y);
    ctx.scale(s, s);
    if (!bare && hero.statuses?.length) drawBattleStatusIcons(ctx, hero, 0, 8);
    if (hero.shieldHp > 0) drawShield(ctx, 0, 0, hero.shieldHp, nowMs);
    ctx.restore();
  }

  drawStrips(ctx, vis, poses, nowMs);
  if (!cinema) drawHeroFx(ctx, { session, vis, nowMs });

  // 5. Báo đòn: vòng ngắm trên đất vẽ ở sân 3D (battle-telegraph.ts), bảng tên đòn và cảnh chuyển pha ở HUD (battle-cinema.tsx).

  // 6. Chữ nổi
  const calm = calmMotion();
  for (const p of vis.popups) {
    if (nowMs < p.bornMs) continue;
    drawPopupAt(ctx, stage, poses, p, nowMs, calm);
  }

  ctx.restore();
  if (nowMs < vis.flashUntilMs && !stage) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = vis.flashColor;
    ctx.fillRect(0, 0, BATTLE_CANVAS_W, BATTLE_CANVAS_H);
    ctx.globalAlpha = 1;
  }
}

function byDepth(a: UnitPose, b: UnitPose): number {
  return a.home.y - b.home.y;
}

const footOut = { x: 0, y: 0, s: 1, head: 60 };
function footOf(stage: Battle3DView | undefined, p: UnitPose): typeof footOut | undefined {
  if (!stage) {
    footOut.x = p.home.x + p.lunge.x;
    footOut.y = p.home.y + p.lunge.y;
    footOut.s = 1;
    footOut.head = p.drawW * 0.6;
    return footOut;
  }
  const t = stage.project(p.unit.unitUid);
  if (!t) return undefined;
  footOut.x = t.x;
  footOut.y = t.y;
  footOut.s = t.s;
  footOut.head = stage.headOffset(p.unit.unitUid);
  return footOut;
}

/** Quái đang gồng: ba nét cung xoay quanh thân. */
function drawCharge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, now: number): void {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = now / 520 + (i * Math.PI * 2) / 3;
    const rr = r * (1.05 - 0.22 * ((now / 900 + i / 3) % 1));
    ctx.strokeStyle = i ? 'rgba(255, 150, 70, .75)' : 'rgba(255, 226, 150, .9)';
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 1.05, 0, a, a + 1.15);
    ctx.stroke();
  }
  ctx.restore();
}

/** Dải hình hiệu ứng vẽ sẵn (vfx/skills) của đòn địch. Chiêu Anh Hùng có lớp riêng (hero-fx.ts). */
function drawStrips(ctx: CanvasRenderingContext2D, vis: BattleVisualState, poses: readonly UnitPose[], nowMs: number): void {
  const pb = vis.playback;
  if (!pb?.vfxKey || vis.cinema || pb.kind === 'player_skill') return;
  const progress = (nowMs - pb.startedMs) / Math.min(1100, pb.durationMs);
  if (progress > 1) return;
  const castStrip = getCachedImage(`vfx/skills/${pb.vfxKey}-cast.png`);
  const fxStrip = getCachedImage(`vfx/skills/${pb.vfxKey}-effect.png`);
  const vf = Math.min(7, Math.max(0, Math.floor(progress * 8)));
  const stage = vis.view3d;
  for (const p of poses) {
    const uid = p.unit.unitUid;
    const isActor = uid === pb.actorUid && castStrip && progress < 0.65;
    const isTarget = fxStrip && progress >= 0.22 && pb.fxTargets.includes(uid);
    if (!isActor && !isTarget) continue;
    const foot = footOf(stage, p);
    if (!foot) continue;
    ctx.save();
    ctx.translate(foot.x, foot.y);
    ctx.scale(foot.s, foot.s);
    if (isActor && castStrip) ctx.drawImage(castStrip, vf * 96, 0, 96, 96, -56, -102, 112, 112);
    if (isTarget && fxStrip) {
      ctx.scale(-1, 1);
      ctx.drawImage(fxStrip, vf * 96, 0, 96, 96, -68, -122, 136, 136);
    }
    ctx.restore();
  }
}

function drawPopupAt(ctx: CanvasRenderingContext2D, stage: Battle3DView | undefined, poses: readonly UnitPose[], p: FloatingCombatPopup, nowMs: number, calm: boolean): void {
  let pose: UnitPose | undefined;
  if (p.uid) {
    for (const q of poses) if (q.unit.unitUid === p.uid) { pose = q; break; }
  } else if (stage) {
    let best = Infinity;
    for (const q of poses) {
      const d = Math.hypot(q.home.x - p.x, (q.home.y - p.y - 72) * 0.6);
      if (d < best) { best = d; pose = q; }
    }
  }
  const foot = stage && pose ? footOf(stage, pose) : undefined;
  if (!foot || !pose) {
    drawPopup(ctx, p, nowMs, calm);
    return;
  }
  // giữ chữ trong vùng nhìn thấy, không đè thanh máu Trùm phía trên
  const s = Math.max(0.95, Math.min(1.25, foot.s));
  const lift = (p.y - pose.home.y) / -68;
  const x = Math.max(view.left + 60, Math.min(view.right - 60, foot.x));
  const y = Math.max(view.top + 78, Math.min(view.bottom - 36, foot.y - foot.head * Math.min(0.95, 0.55 * lift)));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const ox = p.x;
  const oy = p.y;
  p.x = 0;
  p.y = 0;
  drawPopup(ctx, p, nowMs, calm);
  p.x = ox;
  p.y = oy;
  ctx.restore();
}

/** Dáng thay thế khi ảnh nhân vật không tải được: vẫn biết có ai đứng đó. */
export function drawStandIn(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, foe: boolean): void {
  const u = Math.max(2, Math.round(w / 34));
  const cell = (cx: number, cy: number, cw: number, ch: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x + cx * u), Math.round(y - (cy + ch) * u), cw * u, ch * u);
  };
  cell(-5, 0, 10, 17, '#0b0a10');
  cell(-4, 1, 3, 4, foe ? '#4a2430' : '#24364a');
  cell(1, 1, 3, 4, foe ? '#4a2430' : '#24364a');
  cell(-4, 5, 8, 6, foe ? '#6b3040' : '#34506b');
  cell(-3, 11, 6, 5, foe ? '#8a4050' : '#4a6c8c');
  cell(-2, 13, 1, 1, '#fff3c4');
  cell(1, 13, 1, 1, '#fff3c4');
}

/** Bản vẽ 2D dự phòng khi máy không có WebGL. */
function drawFlatUnits(ctx: CanvasRenderingContext2D, session: BattleSessionState, vis: BattleVisualState, poses: readonly UnitPose[], nowMs: number): void {
  for (const p of poses) {
    const u = p.unit;
    const pr = presenceOf(session, u, nowMs, fadePresence);
    if (pr.gone >= 1) continue;
    const x = p.home.x + p.lunge.x;
    const y = p.home.y + p.lunge.y;
    ctx.fillStyle = 'rgba(0, 0, 0, .35)';
    ctx.beginPath();
    ctx.ellipse(p.home.x + p.lunge.x, p.home.y + p.lunge.y + p.lift, p.drawW * 0.24, p.drawW * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    if (vis.cameraFocus?.menu && vis.cameraFocus.targetUid === u.unitUid) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, p.drawW * 0.28, p.drawW * 0.09, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const sheet = p.sheetPath ? getCachedImage(p.sheetPath) : undefined;
    ctx.globalAlpha = p.alpha * p.shown * (u.untargetable ? 0.3 : 1) * (1 - pr.gone) * pr.spawn * (1 - (p.faint ?? 0));
    if (!sheet) {
      if (p.missing) drawStandIn(ctx, x, y, p.drawW, u.side === 'enemy');
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.drawImage(sheet, p.frame * p.cell, p.row * p.cell, p.cell, p.cell, Math.round(x - p.drawW / 2), Math.round(y - p.drawW * (1 - p.footFrac)), p.drawW, p.drawW);
    ctx.globalAlpha = 1;
  }
  const m = vis.motion;
  const attacker = m ? session.combatants.find((c) => c.unitUid === m.actorUid) : undefined;
  if (!m || attacker?.side !== 'enemy') return;
  const offset = nearestBeatOffset(m, nowMs);
  for (const p of poses) {
    if (!m.targetUids.includes(p.unit.unitUid)) continue;
    if (offset > -30 && offset < 110) drawSlash(ctx, p.home.x, p.home.y - 66, (offset + 30) / 140, m.melee);
    if (offset < 0 && offset > -420) {
      ctx.strokeStyle = '#ff8a4c';
      ctx.lineWidth = 2;
      const k = 1 + offset / -420;
      ctx.beginPath();
      ctx.ellipse(p.home.x, p.home.y, 26 * k, 9 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

