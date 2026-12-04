/**
 * Đi lại: tăng/giảm tốc, 8 hướng, trượt góc tường, lối tắt, đồng đội đi theo dấu chân, ô tương tác gần nhất.
 */

import {
  EXPEDITION_BOSSES_BY_ID,
  EXPEDITION_LORE_BY_ID,
  areaIdOf,
  bossSealMissingVi,
  direction8Of,
  openKeys,
  type Direction8,
  type ExpeditionProfile,
  type RealmMapSpec,
} from '../../../shared/src';
import {
  CROSSING_STYLE,
  clamp,
  crossingLockVi,
  dirTo,
  dirVector,
  ease,
  gidAt,
  guard,
  isTileWalkable,
  lineOpen,
  mapCrossings,
  npcsHere,
  recoverOverworldPosition,
  simOf,
  steadyDir,
  tidyProfile,
  type EncounterContact,
  type Gait,
  type OverworldRuntimeState,
  type OverworldSim,
  type Point,
} from './overworld-core';
import { findZonePrompts, hazardAt } from './overworld-areas';
import { clearGroundFx, crossedFootfall, footPx, footPy, footfall, kick } from './overworld-groundfx';
import { STRIDE } from './overworld-sprites';
import { nodeLabel, nodeReady } from './overworld-places';
import { contactFx } from './overworld-fx';
import { stepWildlife } from './overworld-wildlife';
import type { TiledTmjMap } from './store';

/** Ô mỗi giây. */
export const WALK_SPEED = 5.2;
export const RUN_SPEED = 8.4;
/** Sức đẩy lớn nhất của gió và dòng chảy. */
const PUSH_SPEED = 2.4;
/** Tăng tốc (ô/giây²) tới tốc độ đi; từ đi lên chạy thì tăng chậm hơn cho thấy đà. */
const ACCEL = 48;
const RUN_ACCEL = 26;
/** Phanh khi đi (dừng gần như ngay) và khi đang chạy (trượt thêm chừng nửa ô). */
const BRAKE = 64;
const RUN_BRAKE = 52;
/** Bấm phím lúc đang đứng: bật ngay phần này của tốc độ, không phải chờ tăng tốc. */
const START_KICK = 0.28;
/** Đổi hướng gắt (quay lại phía sau): tăng tốc mạnh hơn để không bị trôi. */
const REVERSE_BOOST = 1.6;
const BODY_X = 0.27;
const BODY_Y = 0.2;
/** Khoảng cách giữa các thành viên trong hàng; khi chạy giãn ra một chút. */
const FOLLOW_GAP = 0.95;
const FOLLOW_GAP_RUN = 1.08;
const TRAIL_STEP = 0.06;

// ------------------------------------------------------------------ hướng nhìn mượt

/** Mỗi nấc quay 45° cách nhau chừng này (ms). Quay gắt từ 135° trở lên thì nhanh hơn, để không đi lùi quá lâu. */
export const TURN_STEP_MS = 70;
export const TURN_STEP_FAST_MS = 45;

/** Nấc kế tiếp khi quay từ `from` về `want` (mỗi lần 45°). Quay ngược 180° thì vòng qua phía mặt nhìn ra màn hình. */
export function turnStep(from: Direction8, want: Direction8): Direction8 {
  const cw = (want - from + 8) % 8;
  if (cw === 0) return from;
  let sign = cw < 4 ? 1 : -1;
  if (cw === 4) sign = Math.cos(((from + 1) % 8) * Math.PI / 4) >= Math.cos(((from + 7) % 8) * Math.PI / 4) ? 1 : -1;
  return ((from + sign + 8) % 8) as Direction8;
}

/** Số nấc 45° giữa hai hướng (0..4). */
export const turnGap = (a: Direction8, b: Direction8) => Math.min((a - b + 8) % 8, (b - a + 8) % 8);

/** Lúc quay nấc gần nhất, riêng cho từng người (người dẫn đầu và từng đồng đội). */
const lastTurn = new WeakMap<object, number>();
/** Quay `who.dir` một nấc về `want` nếu đã đủ thời gian; nấc đầu tiên luôn quay ngay để bấm là thấy phản hồi. */
export function faceToward(who: { dir: Direction8 }, want: Direction8, nowMs: number): void {
  if (who.dir === want) return;
  const wait = turnGap(who.dir, want) >= 3 ? TURN_STEP_FAST_MS : TURN_STEP_MS;
  const at = lastTurn.get(who);
  if (at !== undefined && nowMs - at < wait && nowMs >= at) return;
  who.dir = turnStep(who.dir, want);
  lastTurn.set(who, nowMs);
}

// ------------------------------------------------------------------ nhịp bước

/** Trạng thái riêng của phần di chuyển (không nằm trong OverworldSim của file lõi). */
interface Stride { braking: boolean; goal: Direction8 | -1 }
const strides = new WeakMap<OverworldSim, Stride>();
function strideOf(sim: OverworldSim): Stride {
  let s = strides.get(sim);
  if (!s) { s = { braking: false, goal: -1 }; strides.set(sim, s); }
  return s;
}
/** Khung đứng chân dang rộng (khung 0 của vòng đi) để làm dáng phanh khi dừng sau lúc chạy. */
export const SKID_PHASE = 0.02;

/** Tiến nhịp bước theo quãng đường thật (px), để bước chân khớp tốc độ. Đẩy vào tường thì bước tại chỗ chậm. */
export function advancePhase(phase: number, movedPx: number, gait: Gait, dtSec: number): number {
  if (gait === 'idle') return phase;
  return (phase + Math.max(movedPx, dtSec * 34) / STRIDE[gait]) % 1;
}

interface StepParams {
  rt: OverworldRuntimeState;
  inputDx: number;
  inputDy: number;
  sprint?: boolean;
  dtSec: number;
  nowMs: number;
  tmj: TiledTmjMap;
  realm: RealmMapSpec;
  profile: ExpeditionProfile;
}

export function resetSim(sim: OverworldSim, rt: OverworldRuntimeState, realm: RealmMapSpec, nowMs: number, keepWildlife = false): void {
  const areaId = areaIdOf(realm);
  if (sim.mapId !== areaId) {
    sim.mapId = areaId;
    sim.enteredAt = nowMs;
    sim.controlAt = 0;
    keepWildlife = false;
    clearGroundFx();
  }
  if (!keepWildlife) {
    sim.packs.clear();
    sim.guards.clear();
  }
  sim.vx = 0;
  sim.vy = 0;
  sim.trail = [];
  sim.followers = [];
  sim.cam.ready = false;
  sim.lastX = rt.px;
  sim.lastY = rt.py;
}

function seedTrail(sim: OverworldSim, rt: OverworldRuntimeState, tmj: TiledTmjMap, realm: RealmMapSpec, cleared: readonly string[]): void {
  // xếp hàng sau lưng người dẫn đầu (chỗ nào bị chặn thì dồn lại)
  const back = dirVector(rt.dir);
  sim.trail = [{ x: rt.px, y: rt.py, lift: 0 }];
  let x = rt.px, y = rt.py;
  for (let d = 0; d < FOLLOW_GAP * 4; d += TRAIL_STEP) {
    const nx = x - back.x * TRAIL_STEP, ny = y - back.y * TRAIL_STEP;
    if (!isTileWalkable(tmj, Math.round(nx), Math.round(ny), realm, cleared)) break;
    x = nx; y = ny;
    sim.trail.push({ x, y, lift: 0 });
  }
}

function pushTrail(sim: OverworldSim, rt: OverworldRuntimeState): void {
  const head = sim.trail[0];
  if (head && Math.hypot(head.x - rt.px, head.y - rt.py) < TRAIL_STEP) return;
  sim.trail.unshift({ x: rt.px, y: rt.py, lift: rt.lift ?? 0 });
  if (sim.trail.length > 110) sim.trail.length = 110;
}

function pointOnTrail(sim: OverworldSim, distance: number): { x: number; y: number; lift: number } | undefined {
  let left = distance;
  for (let i = 1; i < sim.trail.length; i++) {
    const a = sim.trail[i - 1], b = sim.trail[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= seg && seg > 0) {
      const k = left / seg;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, lift: a.lift + (b.lift - a.lift) * k };
    }
    left -= seg;
  }
  return sim.trail[sim.trail.length - 1];
}

/** Điểm đích trên dấu chân ở khung trước của từng đồng đội. */
const lastTarget = new WeakMap<object, Point>();

/** Khoảng cách hàng hiện tại: giãn dần khi chạy, khép dần khi đi (không nhảy). */
const spacing = new WeakMap<OverworldSim, number>();
function followGap(sim: OverworldSim, dt: number): number {
  const want = sim.gait === 'run' ? FOLLOW_GAP_RUN : FOLLOW_GAP;
  const now = spacing.get(sim) ?? FOLLOW_GAP;
  const next = now + (want - now) * ease(3, dt);
  spacing.set(sim, next);
  return next;
}

function stepFollowers(sim: OverworldSim, params: StepParams, dt: number): void {
  const { rt, profile, nowMs, tmj, realm } = params;
  const ids = profile.activeParty.slice(1, 4);
  const gapEach = followGap(sim, dt);
  if (sim.followers.length !== ids.length || sim.followers.some((f, i) => f.heroId !== ids[i])) {
    sim.followers = ids.map((heroId, i) => {
      const at = pointOnTrail(sim, (i + 1) * gapEach) ?? { x: rt.px, y: rt.py, lift: 0 };
      return { heroId, x: at.x, y: at.y, dir: rt.dir, gait: 'idle', phase: 0, lift: 0, lookAt: nowMs + 2500 + i * 900 };
    });
  }
  sim.followers.forEach((f, i) => {
    const target = pointOnTrail(sim, (i + 1) * gapEach);
    if (!target) return;
    const prev = lastTarget.get(f) ?? target;
    lastTarget.set(f, { x: target.x, y: target.y });
    if (Math.hypot(target.x - f.x, target.y - f.y) > 6) { f.x = target.x; f.y = target.y; return; }
    const max = (rt.travel ? 16 : RUN_SPEED * 1.35) * dt;
    const x0 = f.x, y0 = f.y;
    // đi đúng quãng điểm đích vừa đi (cùng tốc độ người dẫn đầu, theo đúng dấu chân), rồi khép dần phần lệch còn lại:
    // nhờ vậy khoảng cách hàng giữ đều cả khi chạy, không bị tụt lại phía sau
    let mx = target.x - prev.x, my = target.y - prev.y;
    const lead = Math.hypot(mx, my);
    if (lead > max) { mx *= max / lead; my *= max / lead; }
    f.x += mx; f.y += my;
    const rx = target.x - f.x, ry = target.y - f.y, rest = Math.hypot(rx, ry);
    const close = rest < 0.012 ? 0 : Math.min(Math.max(0, max - Math.min(lead, max)), rest * ease(14, dt));
    if (rest > 0) { f.x += (rx / rest) * close; f.y += (ry / rest) * close; }
    const dx = f.x - x0, dy = f.y - y0;
    const step = Math.hypot(dx, dy);
    f.lift = target.lift;
    const speed = dt > 0 ? step / dt : 0;
    if (speed > 0.5) {
      faceToward(f, steadyDir(dx, dy, f.dir), nowMs);
      // có độ ì: đã chạy thì phải chậm hẳn mới về đi, để chân không đổi nhịp liên tục
      f.gait = f.gait === 'run' ? (speed > WALK_SPEED - 0.4 ? 'run' : 'walk') : speed > WALK_SPEED + 0.8 || (sim.gait === 'run' && speed > WALK_SPEED * 0.8) ? 'run' : 'walk';
      const was = f.phase;
      f.phase = advancePhase(f.phase, step * 32, f.gait, 0);
      const foot = crossedFootfall(was, f.phase);
      if (foot && f.lift < 2) footfall(tmj, realm.theme, f.x, f.y, footPx(f.x), footPy(f.y), f.dir, f.gait, foot === 1, nowMs);
      f.lookAt = nowMs + 1800 + ((i * 977) % 1300);
    } else {
      f.gait = 'idle';
      if (nowMs > f.lookAt) {
        // đứng lâu thì ngó quanh, đôi khi quay về phía người dẫn đầu
        const roll = Math.floor(nowMs / 1700 + i * 3) % 4;
        f.dir = roll < 2 ? dirTo(f, { x: rt.px, y: rt.py }, f.dir) : (((f.dir + (roll === 2 ? 1 : 7)) % 8) as Direction8);
        f.lookAt = nowMs + 2600 + ((i * 1371) % 2100);
      }
    }
  });
}

function open(tmj: TiledTmjMap, realm: RealmMapSpec, cleared: readonly string[], x: number, y: number): boolean {
  return isTileWalkable(tmj, Math.round(x), Math.round(y), realm, cleared);
}

/** Thử dịch theo một trục với thân rộng; chạm tường thì lách vào mép ô trống gần nhất. */
function slide(params: StepParams, axis: 'x' | 'y', delta: number, otherInput: number): boolean {
  const { rt, tmj, realm, profile } = params;
  const cleared = openKeys(profile);
  const s = Math.sign(delta);
  if (axis === 'x') {
    const nx = rt.px + delta;
    const front = nx + s * BODY_X;
    if (open(tmj, realm, cleared, front, rt.py - BODY_Y) && open(tmj, realm, cleared, front, rt.py + BODY_Y)) { rt.px = nx; return true; }
    if (!otherInput) {
      for (const side of [-1, 1]) {
        const lane = Math.round(rt.py + side * 0.5);
        if (!open(tmj, realm, cleared, front, lane) || !open(tmj, realm, cleared, rt.px, lane)) continue;
        if (Math.abs(lane - rt.py) > 0.75) continue;
        rt.py += Math.sign(lane - rt.py) * Math.min(Math.abs(lane - rt.py), Math.abs(delta) * 0.75);
        return true;
      }
    }
  } else {
    const ny = rt.py + delta;
    const front = ny + s * BODY_Y;
    if (open(tmj, realm, cleared, rt.px - BODY_X, front) && open(tmj, realm, cleared, rt.px + BODY_X, front)) { rt.py = ny; return true; }
    if (!otherInput) {
      for (const side of [-1, 1]) {
        const lane = Math.round(rt.px + side * 0.5);
        if (!open(tmj, realm, cleared, lane, front) || !open(tmj, realm, cleared, lane, rt.py)) continue;
        if (Math.abs(lane - rt.px) > 0.75) continue;
        rt.px += Math.sign(lane - rt.px) * Math.min(Math.abs(lane - rt.px), Math.abs(delta) * 0.75);
        return true;
      }
    }
  }
  return false;
}

/** Đổi hướng nhìn: nhả hai phím không cùng lúc thì không bị giật từ chéo sang thẳng. */
function turn(sim: OverworldSim, rt: OverworldRuntimeState, dx: number, dy: number, nowMs: number): void {
  const want = direction8Of(dx, dy, rt.dir);
  if (want === rt.dir) { sim.pendingDir = want; return; }
  const easing = rt.dir % 2 === 1 && want % 2 === 0 && ((want - rt.dir + 8) % 8 === 1 || (rt.dir - want + 8) % 8 === 1);
  if (easing) {
    if (sim.pendingDir !== want) { sim.pendingDir = want; sim.turnAt = nowMs; }
    if (nowMs - sim.turnAt < 75) return;
  }
  sim.pendingDir = want;
  // quay qua từng hướng trung gian (mỗi nấc 45°), không giật thẳng sang hướng mới; nhả phím giữa chừng vẫn quay nốt
  strideOf(sim).goal = want;
  faceToward(rt, want, nowMs);
}

function stepCrossing(params: StepParams, sim: OverworldSim): void {
  const { rt, nowMs, tmj, realm, profile } = params;
  const { from, to, kind, startedAt } = rt.travel!;
  const t = Math.min(1, (nowMs - startedAt) / CROSSING_STYLE[kind].duration);
  rt.px = from.x + (to.x - from.x) * t;
  rt.py = from.y + (to.y - from.y) * t;
  rt.lift = Math.sin(Math.PI * t) * (kind === 'rope' ? 42 : kind === 'grip' ? 21 : 10);
  rt.moving = true;
  sim.gait = 'walk';
  sim.phase = (sim.phase + params.dtSec * 1.8) % 1;
  sim.vx = 0;
  sim.vy = 0;
  if (t >= 1) {
    rt.travel = undefined;
    rt.lift = 0;
    rt.immunityUntilMs = nowMs + 550;
    recoverOverworldPosition(rt, tmj, realm, profile, nowMs);
  }
}

export function stepOverworldPhysics(params: StepParams): EncounterContact | undefined {
  const profile = tidyProfile(params.profile);
  return guard<EncounterContact | undefined>('bước đi', undefined, () => stepWorld(profile === params.profile ? params : { ...params, profile }));
}

function stepWorld(params: StepParams): EncounterContact | undefined {
  const { rt, nowMs, tmj, realm, profile } = params;
  const dt = clamp(params.dtSec, 0, 0.05);
  const cleared = openKeys(profile);
  const sim = simOf(rt);
  if (sim.mapId !== areaIdOf(realm)) resetSim(sim, rt, realm, nowMs);
  else if (!rt.travel && Math.hypot(rt.px - sim.lastX, rt.py - sim.lastY) > 1.6) resetSim(sim, rt, realm, nowMs, true);
  if (!sim.controlAt) sim.controlAt = nowMs;
  // vừa rời menu hoặc trận: không giữ quán tính cũ
  if (nowMs - sim.lastStepAt > 250) { sim.vx = 0; sim.vy = 0; }
  sim.lastStepAt = nowMs;

  if (rt.travel) {
    stepCrossing(params, sim);
    pushTrail(sim, rt);
    stepFollowers(sim, params, dt);
    sim.lastX = rt.px;
    sim.lastY = rt.py;
    return undefined;
  }
  if (recoverOverworldPosition(rt, tmj, realm, profile, nowMs)) {
    resetSim(sim, rt, realm, nowMs, true);
    return undefined;
  }
  if (!sim.trail.length) seedTrail(sim, rt, tmj, realm, cleared);

  const mag = Math.hypot(params.inputDx, params.inputDy);
  // <hazards> khối này của agent bẫy & thử thách (013), agent di chuyển không sửa bên trong
  // luật bẫy cho bước này (gai, hơi nóng, đá rơi, mạch phun); `slow` dùng ngay bên dưới, phần đẩy dùng ở khối <hazards-push>
  const hazard = hazardAt(tmj, rt.px, rt.py, { rt, sim, realm, profile, nowMs, dt, moving: mag > 0.01 || Math.hypot(sim.vx, sim.vy) > 0.5 });
  const iceFrom = { vx: sim.vx, vy: sim.vy };
  // </hazards>
  const want = mag > 0.01 ? (params.sprint ? RUN_SPEED : WALK_SPEED) * Math.min(1, mag) * (hazard?.slow ?? 1) : 0;
  const ix = mag > 0.01 ? params.inputDx / mag : 0, iy = mag > 0.01 ? params.inputDy / mag : 0;
  const tvx = ix * want, tvy = iy * want;
  const cur = Math.hypot(sim.vx, sim.vy);
  // bấm là đi ngay: đang đứng thì bật luôn một phần tốc độ, phần còn lại tăng đều
  if (want > 0 && cur < 0.05) { sim.vx = tvx * START_KICK; sim.vy = tvy * START_KICK; }
  const reverse = want > 0 && sim.vx * tvx + sim.vy * tvy < 0;
  const rate = (want > 0 ? (cur > WALK_SPEED + 0.2 ? RUN_ACCEL : ACCEL) * (reverse ? REVERSE_BOOST : 1) : cur > WALK_SPEED + 0.5 ? RUN_BRAKE : BRAKE) * dt;
  const gapX = tvx - sim.vx, gapY = tvy - sim.vy;
  const gap = Math.hypot(gapX, gapY);
  if (gap <= rate || gap === 0) { sim.vx = tvx; sim.vy = tvy; } else { sim.vx += (gapX / gap) * rate; sim.vy += (gapY / gap) * rate; }

  const beforeX = rt.px, beforeY = rt.py;
  if (sim.vx && !slide(params, 'x', sim.vx * dt, iy)) sim.vx = 0;
  if (sim.vy && !slide(params, 'y', sim.vy * dt, ix)) sim.vy = 0;
  // <hazards-push> khối này của agent bẫy & thử thách (013)
  // gió, dòng chảy, băng trơn, bị đẩy lùi: mọi bước dịch đều qua `slide` nên không bao giờ vào tường hay ra ngoài bản đồ.
  // Cũng đưa quái tinh anh đi theo đường tuần (trước khi quái đi).
  for (const m of hazard.after({ iceFrom, tvx, tvy, vx: sim.vx, vy: sim.vy, pushing: want > 0 })) {
    const ok = m.delta === 0 || slide(params, m.axis, m.delta, 1);
    if (m.v !== undefined) { if (m.axis === 'x') sim.vx = ok ? m.v : 0; else sim.vy = ok ? m.v : 0; }
    if (!ok) m.blocked?.();
  }
  // </hazards-push>
  const stride = strideOf(sim);
  if (want > 0) turn(sim, rt, ix, iy, nowMs);
  else if (stride.goal >= 0 && stride.goal !== rt.dir) faceToward(rt, stride.goal as Direction8, nowMs);
  const moved = Math.hypot(rt.px - beforeX, rt.py - beforeY);
  const speed = dt > 0 ? moved / dt : 0;
  // đẩy vào tường vẫn bước tại chỗ chậm để có phản hồi
  rt.moving = speed > 0.35 || want > 0;
  // nhả phím lúc đang chạy: trượt thêm một đoạn ngắn trong dáng chân dang (phanh), không đạp chân tại chỗ
  if (want > 0 || !rt.moving) stride.braking = false;
  else if (sim.gait === 'run') stride.braking = true;
  const gait: Gait = !rt.moving ? 'idle' : stride.braking ? 'walk' : speed > WALK_SPEED + 0.9 ? 'run' : 'walk';
  if (gait !== 'idle' && sim.gait === 'idle') sim.phase = 0.08;
  if ((gait === 'run') !== (sim.gait === 'run') && (gait === 'run' || gait === 'idle' || stride.braking)) {
    kick(realm.theme, footPx(rt.px), footPy(rt.py), gait === 'run' ? rt.dir : (((rt.dir + 4) % 8) as Direction8), nowMs);
  }
  sim.gait = gait;
  if (stride.braking) sim.phase = SKID_PHASE;
  else if (gait !== 'idle') {
    const was = sim.phase;
    sim.phase = advancePhase(sim.phase, moved * 32, gait, dt);
    const foot = moved > 0 ? crossedFootfall(was, sim.phase) : 0;
    if (foot) footfall(tmj, realm.theme, rt.px, rt.py, footPx(rt.px), footPy(rt.py), rt.dir, gait, foot === 1, nowMs);
  }
  sim.hiddenByGrass = gidAt(tmj, rt.px, rt.py) === 2;

  pushTrail(sim, rt);
  stepFollowers(sim, params, dt);
  sim.lastX = rt.px;
  sim.lastY = rt.py;

  rt.promptHint = null;
  const contact = guard<EncounterContact | undefined>('quái trên bản đồ', undefined, () => stepWildlife({ rt, sim, dt, nowMs, tmj, realm, profile }));
  if (contact) { contactFx(contact, rt); return contact; }
  rt.promptHint = guard<Prompt | null>('vật tương tác', null, () => findPrompt(rt, tmj, realm, profile, nowMs));
  return undefined;
}

type Prompt = NonNullable<OverworldRuntimeState['promptHint']>;

const LORE_VERB: Record<string, string> = { stone: 'Đọc bia', page: 'Đọc trang giấy', thing: 'Xem', bubble: 'Nghe' };
function loreLabel(loreId: string): string {
  const entry = EXPEDITION_LORE_BY_ID?.[loreId];
  return entry ? `${LORE_VERB[entry.look] ?? 'Đọc'} · ${entry.titleVi}` : 'Đọc bia ký';
}

/** Vật tương tác gần nhất (so theo tầm với của từng loại). */
export function findPrompt(rt: OverworldRuntimeState, tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile, nowMs = 0): Prompt | null {
  const here = { x: rt.px, y: rt.py };
  const opened = openKeys(profile);
  let best: { score: number; prompt: Prompt } | undefined;
  /** `sight` = phải có đường thông tới vật (điểm khai thác có thể nằm trên ô chặn nên không xét). */
  const offer = (p: Point, reach: number, weight: number, make: () => Prompt, sight = false) => {
    const d = Math.hypot(p.x - here.x, p.y - here.y);
    if (d > reach) return;
    if (sight && !lineOpen(tmj, realm, opened, here, p)) return;
    const score = (d / reach) * weight;
    if (!best || score < best.score) best = { score, prompt: make() };
  };

  for (const link of mapCrossings(tmj)) {
    for (const end of [link.from, link.to]) {
      offer(end, 1.15, 0.6, () => {
        const lockedVi = crossingLockVi(tmj, realm, profile, link, end);
        const labelVi = CROSSING_STYLE[link.kind].label;
        return lockedVi ? { kind: link.kind, labelVi: `${labelVi} · bị chặn`, targetId: link.id, lockedVi } : { kind: link.kind, labelVi, targetId: link.id };
      }, true);
    }
  }
  for (const npc of npcsHere(profile, realm.mapId, nowMs)) {
    const slot = realm.npcSlots?.find((s) => s.slotId === npc.slotId);
    if (slot) offer(slot, 1.7, 0.8, () => ({ kind: 'npc', labelVi: `Nói chuyện · ${npc.nameVi}`, targetId: npc.npcId }));
  }
  for (const anc of realm.restAnchors) {
    offer(anc, 1.75, 1, () => ({ kind: 'anchor', labelVi: `Nghỉ Ngơi · ${anc.nameVi}`, targetId: anc.anchorId }));
  }
  for (const ch of realm.chests) {
    if (profile.openedChests.includes(ch.chestId)) continue;
    offer(ch, 1.75, 0.95, () => ({
      kind: 'chest', labelVi: `Mở Rương · +${ch.astralSealReward} Ấn · +${ch.expCrystalReward} Tinh Thể`, targetId: ch.chestId,
    }));
  }
  for (const lore of realm.loreSpots ?? []) {
    offer(lore, 1.5, 0.9, () => ({ kind: 'lore', labelVi: loreLabel(lore.loreId), targetId: lore.loreId }));
  }
  for (const node of realm.resourceNodes ?? []) {
    if (!nodeReady(profile, node)) continue;
    offer(node, 1.55, 0.9, () => ({ kind: 'node', labelVi: nodeLabel(node), targetId: node.nodeId }));
  }
  findZonePrompts(realm, profile, offer);
  // khu con mượn bàn thờ của vùng gốc trong dữ liệu nhưng không có Trùm
  if (realm.zoneId) return best?.prompt ?? null;
  const altar = realm.bossAltar;
  offer(altar, 2.1, 1.1, () => {
    const boss = EXPEDITION_BOSSES_BY_ID[altar.bossId];
    const cleared = profile.clearedBosses.includes(altar.bossId);
    const missing = bossSealMissingVi(profile, realm.mapId);
    return { kind: 'boss', labelVi: `${cleared ? 'Tái Đấu' : 'Khiêu Chiến'} Đại Trùm · ${boss?.nameVi ?? altar.bossId}`, targetId: altar.bossId, ...(missing ? { lockedVi: missing } : {}) };
  });
  if (realm.exitPortal) {
    const portal = realm.exitPortal;
    offer(portal, 2.0, 1.1, () => ({
      kind: 'exit_portal',
      labelVi: profile.clearedBosses.includes(portal.requiresBossId) ? 'Bước Qua Cổng Sang Vùng Kế Tiếp' : 'Cổng Phong Ấn (Cần hạ Đại Trùm vùng này)',
      targetId: portal.toMapId,
    }));
  }
  if (realm.backPortal) {
    const portal = realm.backPortal;
    offer(portal, 1.8, 1.1, () => ({ kind: 'back_portal', labelVi: 'Quay Về Vùng Trước', targetId: portal.toMapId }));
  }
  return best?.prompt ?? null;
}
