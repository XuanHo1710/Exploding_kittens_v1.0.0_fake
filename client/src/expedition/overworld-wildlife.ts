/**
 * Quái sống trên bản đồ: mỗi đàn có tính nết riêng (đuổi, rình, chạy trốn, đứng canh), thấy người thì hiện "!",
 * mất dấu thì hiện "?" rồi về chỗ cũ. Gác Cổng tuần tra, thấy người thì dừng lại nhìn chằm chằm.
 * Chỉ là hành vi hiển thị phía client; vào trận vẫn do máy chủ kiểm tra.
 */

import {
  EXPEDITION_GATEKEEPERS_BY_ID,
  EXPEDITION_MONSTERS_BY_ID,
  direction8Of,
  openKeys,
  type Direction8,
  type EnemyAiStyle,
  type ExpeditionProfile,
  type RealmMapSpec,
  type WildPackSpec,
} from '../../../shared/src';
import {
  clamp,
  dirTo,
  dirVector,
  ease,
  gidAt,
  isEncounterPresent,
  lineOpen,
  respawnProgress,
  steadyDir,
  wildPacksOf,
  type EncounterContact,
  type GuardState,
  type OverworldRuntimeState,
  type OverworldSim,
  type PackMode,
  type PackState,
  type Point,
} from './overworld-core';
import { STRIDE, unitSeed } from './overworld-sprites';
import type { TiledTmjMap } from './store';

type Temper = 'chase' | 'stalk' | 'flee' | 'guard';

/** Tính nết theo kiểu đánh; vài loài có nết riêng. */
const TEMPER_BY_STYLE: Record<EnemyAiStyle, Temper> = {
  brute: 'chase', beast: 'chase', skirmisher: 'stalk', caster: 'guard', guardian: 'guard', swarm: 'chase',
};
const TEMPER_BY_ID: Record<string, Temper> = {
  rabbit: 'flee', chicken: 'flee', sheep: 'flee', prism_moth: 'flee', mountain_goat: 'guard', frost_wisp: 'stalk',
  hollow_wraith: 'stalk', dusk_bat: 'chase', lantern_jelly: 'stalk', horse: 'flee', ember_imp: 'chase',
};

/** ô mỗi giây khi đuổi (đi bộ của người chơi là 5.2, chạy là 8.4: chạy thì luôn thoát được). */
const CHASE_SPEED = 5.0;
const STALK_SPEED = 2.3;
const POUNCE_SPEED = 7.2;
const FLEE_SPEED = 5.4;
const ROAM_SPEED = 1.25;
const RETURN_SPEED = 3.0;
const LEASH = 8.5;
const SAFE_RADIUS = 3.4;
/** chạm vào con quái vừa giật mình trong chừng này thì tính là đánh lén */
const CAUGHT_MS = 220;

export function temperOf(pack: WildPackSpec): Temper {
  const lead = pack.monsterIds[0];
  return TEMPER_BY_ID[lead] ?? TEMPER_BY_STYLE[EXPEDITION_MONSTERS_BY_ID[lead]?.style ?? 'beast'];
}

export function wildSheetOf(monsterId: string): string {
  const m = EXPEDITION_MONSTERS_BY_ID[monsterId];
  return `units/${m?.dir ?? 'monsters'}/${monsterId}-movement.png`;
}

export interface WildlifeParams {
  rt: OverworldRuntimeState;
  sim: OverworldSim;
  dt: number;
  nowMs: number;
  tmj: TiledTmjMap;
  realm: RealmMapSpec;
  profile: ExpeditionProfile;
}

function freshPack(pack: WildPackSpec, nowMs: number): PackState {
  const seed = unitSeed(pack.wildId);
  const dir = Math.floor(seed * 8) as Direction8;
  return {
    x: pack.x, y: pack.y, vx: 0, vy: 0, dir, mode: 'roam', since: nowMs, tx: pack.x, ty: pack.y, waitUntil: nowMs + seed * 2500,
    phase: seed, blockedMs: 0, lostMs: 0, markAt: -1e9, mark: '', seed, startled: false,
    members: pack.monsterIds.slice(0, 3).map((_, i) => ({ x: pack.x - i * 0.7, y: pack.y - i * 0.35, dir, phase: (seed + i * 0.37) % 1, moving: false })),
  };
}

function setMode(s: PackState, mode: PackMode, nowMs: number, mark: '' | '!' | '?' = ''): void {
  if (s.mode === mode) return;
  s.mode = mode;
  s.since = nowMs;
  s.blockedMs = 0;
  if (mark) { s.mark = mark; s.markAt = nowMs; }
}

/** Đàn quái chỉ đi trên cỏ, cỏ cao, đường; không bước vào vùng ấm quanh lửa trại. */
function packCanStand(tmj: TiledTmjMap, realm: RealmMapSpec, x: number, y: number): boolean {
  const gid = gidAt(tmj, x, y);
  if (gid !== 1 && gid !== 2 && gid !== 3) return false;
  for (const a of realm.restAnchors) if (Math.hypot(a.x - x, a.y - y) < SAFE_RADIUS - 0.6) return false;
  return true;
}

function drive(s: PackState, p: WildlifeParams, toX: number, toY: number, speed: number): number {
  const dx = toX - s.x, dy = toY - s.y;
  const d = Math.hypot(dx, dy);
  const k = ease(9, p.dt);
  const tvx = d > 0.05 ? (dx / d) * speed : 0, tvy = d > 0.05 ? (dy / d) * speed : 0;
  s.vx += (tvx - s.vx) * k;
  s.vy += (tvy - s.vy) * k;
  const nx = s.x + s.vx * p.dt, ny = s.y + s.vy * p.dt;
  let moved = 0;
  if (packCanStand(p.tmj, p.realm, nx, s.y)) { moved += Math.abs(nx - s.x); s.x = nx; } else s.vx *= 0.2;
  if (packCanStand(p.tmj, p.realm, s.x, ny)) { moved += Math.abs(ny - s.y); s.y = ny; } else s.vy *= 0.2;
  s.blockedMs = moved < speed * p.dt * 0.25 && d > 0.2 ? s.blockedMs + p.dt * 1000 : 0;
  if (Math.hypot(s.vx, s.vy) > 0.25) s.dir = steadyDir(s.vx, s.vy, s.dir);
  return d;
}

function halt(s: PackState, dt: number): void {
  const k = ease(12, dt);
  s.vx -= s.vx * k;
  s.vy -= s.vy * k;
}

function pickRoam(s: PackState, pack: WildPackSpec, p: WildlifeParams): void {
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 2.4;
    const x = pack.x + Math.cos(a) * r, y = pack.y + Math.sin(a) * r * 0.7;
    if (!packCanStand(p.tmj, p.realm, x, y)) continue;
    if (!lineOpen(p.tmj, p.realm, openKeys(p.profile), s, { x, y })) continue;
    s.tx = x; s.ty = y;
    return;
  }
  s.tx = pack.x; s.ty = pack.y;
}

/** Có thấy người chơi không: nhìn xa phía trước, nghe gần mọi phía; cỏ cao che bớt, chạy thì ồn hơn. */
function sees(s: PackState, p: WildlifeParams, scale = 1): boolean {
  const { rt, sim, realm } = p;
  if (p.nowMs < rt.immunityUntilMs || rt.travel) return false;
  for (const a of realm.restAnchors) if (Math.hypot(a.x - rt.px, a.y - rt.py) < SAFE_RADIUS) return false;
  const dx = rt.px - s.x, dy = rt.py - s.y;
  const d = Math.hypot(dx, dy);
  const cover = sim.hiddenByGrass ? 0.55 : 1;
  const look = dirVector(s.dir);
  const ahead = (d > 0.01 ? (dx * look.x + dy * look.y) / d : 1) > 0.25;
  // sau lưng chỉ nghe tiếng chân: đi bộ lén tới sát được, chạy thì lộ
  const loud = sim.gait === 'run' ? (ahead ? 1.3 : 2) : sim.gait === 'idle' ? 0.8 : 1;
  const reach = (ahead ? 5.6 : 1.7) * loud * cover * scale;
  return d <= reach && lineOpen(p.tmj, p.realm, openKeys(p.profile), s, { x: rt.px, y: rt.py });
}

function stepPack(pack: WildPackSpec, s: PackState, p: WildlifeParams): void {
  const { rt, nowMs, dt } = p;
  const me: Point = { x: rt.px, y: rt.py };
  const temper = temperOf(pack);
  const spd = EXPEDITION_MONSTERS_BY_ID[pack.monsterIds[0]]?.spd ?? 1;
  const pace = clamp(0.78 + spd * 0.22, 0.85, 1.12);
  const dist = Math.hypot(me.x - s.x, me.y - s.y);
  const home = Math.hypot(pack.x - s.x, pack.y - s.y);
  const age = nowMs - s.since;
  const calm = nowMs < rt.immunityUntilMs;

  if (calm && s.mode !== 'roam' && s.mode !== 'return') setMode(s, 'return', nowMs);

  switch (s.mode) {
    case 'roam': {
      if (nowMs < s.waitUntil) {
        halt(s, dt);
        // đứng lại gặm cỏ, ngó quanh
        if (temper !== 'guard' && Math.floor(nowMs / 900 + s.seed * 10) % 5 === 0 && Math.random() < dt * 1.4) s.dir = ((s.dir + (Math.random() < 0.5 ? 1 : 7)) % 8) as Direction8;
      } else if (drive(s, p, s.tx, s.ty, ROAM_SPEED * pace) < 0.25 || s.blockedMs > 500) {
        pickRoam(s, pack, p);
        s.waitUntil = nowMs + (temper === 'guard' ? 2600 : 900) + Math.random() * 2600;
      }
      if (sees(s, p)) {
        const look = dirVector(s.dir);
        s.startled = (me.x - s.x) * look.x + (me.y - s.y) * look.y < 0;
        s.dir = dirTo(s, me, s.dir);
        setMode(s, 'alert', nowMs, '!');
        s.lostMs = 0;
      }
      break;
    }
    case 'alert': {
      halt(s, dt);
      s.dir = dirTo(s, me, s.dir);
      if (age > (temper === 'flee' ? 220 : 480)) setMode(s, temper === 'chase' ? 'chase' : temper === 'stalk' ? 'stalk' : temper === 'flee' ? 'flee' : 'guard', nowMs);
      break;
    }
    case 'chase': {
      drive(s, p, me.x, me.y, CHASE_SPEED * pace);
      s.lostMs = sees(s, p, 1.7) ? 0 : s.lostMs + dt * 1000;
      if (home > LEASH || s.lostMs > 1500 || s.blockedMs > 900) setMode(s, 'return', nowMs, '?');
      break;
    }
    case 'stalk': {
      // bị nhìn thì đứng im, quay lưng đi thì áp sát, đủ gần thì vồ
      const look = dirVector(rt.dir);
      const facing = dist > 0.01 ? ((s.x - me.x) * look.x + (s.y - me.y) * look.y) / dist : 1;
      if (dist < 2.1 && facing < 0.6) drive(s, p, me.x, me.y, POUNCE_SPEED * pace);
      else if (facing > 0.45 && dist < 5) { halt(s, dt); s.dir = dirTo(s, me, s.dir); } else drive(s, p, me.x, me.y, STALK_SPEED * pace);
      s.lostMs = sees(s, p, 1.6) ? 0 : s.lostMs + dt * 1000;
      if (home > LEASH || s.lostMs > 2200 || s.blockedMs > 900) setMode(s, 'return', nowMs, '?');
      break;
    }
    case 'flee': {
      const away = dist > 0.01 ? { x: (s.x - me.x) / dist, y: (s.y - me.y) / dist } : { x: 1, y: 0 };
      // lệch dần sang bên khi bị dồn vào tường, kéo nhẹ về quanh tổ để không chạy mất
      const bend = s.blockedMs > 120 ? (s.seed < 0.5 ? 1 : -1) * 1.3 : 0;
      const tx = s.x + away.x * 2 - away.y * bend + (pack.x - s.x) * 0.1, ty = s.y + away.y * 2 + away.x * bend + (pack.y - s.y) * 0.1;
      drive(s, p, tx, ty, FLEE_SPEED * pace);
      if (dist > 7 || age > 4200) setMode(s, 'rest', nowMs);
      break;
    }
    case 'guard': {
      // canh chỗ: nhìn theo, người vào sát thì lao ra một nhịp ngắn
      const post = Math.hypot(pack.x - me.x, pack.y - me.y);
      if (dist < 2.8 && post < 4.6) drive(s, p, me.x, me.y, CHASE_SPEED * 0.92 * pace);
      else if (home > 0.4) drive(s, p, pack.x, pack.y, RETURN_SPEED * 0.6);
      else halt(s, dt);
      if (Math.hypot(s.vx, s.vy) < 0.4) s.dir = dirTo(s, me, s.dir);
      s.lostMs = sees(s, p, 1.5) ? 0 : s.lostMs + dt * 1000;
      if (s.lostMs > 1800) setMode(s, 'return', nowMs, '?');
      break;
    }
    case 'rest': {
      halt(s, dt);
      if (dist < 4 && !calm && age > 700) setMode(s, 'flee', nowMs);
      else if (age > 2600) setMode(s, 'return', nowMs);
      break;
    }
    case 'return': {
      if (drive(s, p, pack.x, pack.y, RETURN_SPEED * pace) < 0.4) { setMode(s, 'roam', nowMs); s.waitUntil = nowMs + 1200; } else if (s.blockedMs > 1200 || age > 7000) {
        // kẹt đường về: người chơi không nhìn tới thì đưa thẳng về chỗ cũ
        if (dist > 11 || age > 9000) { s.x = pack.x; s.y = pack.y; setMode(s, 'roam', nowMs); }
      }
      break;
    }
  }

  const speed = Math.hypot(s.vx, s.vy);
  s.phase = (s.phase + (speed * 32 * dt) / (speed > 3.4 ? STRIDE.run * 0.8 : STRIDE.walk * 0.75)) % 1;

  // đồng bọn giữ đội hình lỏng sau lưng con đầu đàn
  const f = dirVector(s.dir);
  s.members.forEach((m, i) => {
    if (i === 0) { m.x = s.x; m.y = s.y; m.dir = s.dir; m.phase = s.phase; m.moving = speed > 0.3; return; }
    const side = i === 1 ? -1 : 1;
    const gx = s.x - f.x * 0.75 - f.y * 0.62 * side, gy = s.y - f.y * 0.55 + f.x * 0.5 * side;
    const ok = packCanStand(p.tmj, p.realm, gx, gy);
    const tx = ok ? gx : s.x - f.x * 0.3 + 0.2 * side, ty = ok ? gy : s.y - 0.25;
    const k = ease(4.5, dt);
    const mx = (tx - m.x) * k, my = (ty - m.y) * k;
    m.x += mx; m.y += my;
    const v = dt > 0 ? Math.hypot(mx, my) / dt : 0;
    m.moving = v > 0.45;
    if (m.moving) m.dir = steadyDir(mx, my, m.dir);
    else if (s.mode !== 'roam') m.dir = s.dir;
    m.phase = (m.phase + (v * 32 * dt) / (STRIDE.walk * 0.75)) % 1;
  });
}

function stepGuard(id: string, g: GuardState, p: WildlifeParams): void {
  const def = EXPEDITION_GATEKEEPERS_BY_ID[id];
  if (!def) return;
  const { rt, dt, nowMs } = p;
  const me = { x: rt.px, y: rt.py };
  const d = Math.hypot(me.x - g.x, me.y - g.y);
  const aware = nowMs >= rt.immunityUntilMs && !rt.travel && d < 4.6 && lineOpen(p.tmj, p.realm, openKeys(p.profile), g, me);
  if (aware) {
    if (g.alertAt < 0) g.alertAt = nowMs;
    g.moving = false;
    g.dir = dirTo(g, me, g.dir);
    return;
  }
  if (d > 6) g.alertAt = -1;
  const way = def.patrolWaypoints;
  if (way.length < 2) { g.moving = false; return; }
  let total = 0;
  for (let i = 1; i < way.length; i++) total += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
  if (total <= 0) { g.moving = false; return; }
  const speed = 1.5, pause = 1.1; // dừng nghỉ ở hai đầu đường tuần
  const loop = (total / speed + pause) * 2;
  g.travel = (g.travel + dt) % loop;
  const half = loop / 2;
  const back = g.travel >= half;
  const t = back ? g.travel - half : g.travel;
  const run = clamp(t * speed, 0, total);
  let left = back ? total - run : run;
  let sx = way[0][0], sy = way[0][1], dx = 0, dy = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, ay] = way[i - 1], [bx, by] = way[i];
    const seg = Math.hypot(bx - ax, by - ay);
    dx = bx - ax; dy = by - ay;
    if (left <= seg || i === way.length - 1) {
      const k = seg > 0 ? clamp(left / seg, 0, 1) : 0;
      sx = ax + dx * k; sy = ay + dy * k;
      break;
    }
    left -= seg;
  }
  const moved = Math.hypot(sx - g.x, sy - g.y);
  g.x = sx; g.y = sy;
  g.moving = t * speed < total;
  if (g.moving) {
    g.dir = direction8Of(back ? -dx : dx, back ? -dy : dy, g.dir);
    g.phase = (g.phase + (Math.min(moved, 0.2) * 32) / (STRIDE.walk * 0.8)) % 1;
  }
}

export function guardOf(sim: OverworldSim, id: string): GuardState {
  let g = sim.guards.get(id);
  if (!g) {
    const def = EXPEDITION_GATEKEEPERS_BY_ID[id];
    const [x, y] = def?.patrolWaypoints[0] ?? [def?.x ?? 0, def?.y ?? 0];
    g = { x, y, dir: 0, phase: 0, travel: unitSeed(id) * 2, alertAt: -1, moving: false };
    sim.guards.set(id, g);
  }
  return g;
}

export function packOf(sim: OverworldSim, pack: WildPackSpec, nowMs: number): PackState {
  let s = sim.packs.get(pack.wildId);
  if (!s) {
    s = freshPack(pack, nowMs);
    sim.packs.set(pack.wildId, s);
  }
  return s;
}

/** Một bước của toàn bộ quái trên bản đồ. Trả về lần chạm (vào trận) nếu có. */
export function stepWildlife(p: WildlifeParams): EncounterContact | undefined {
  const { rt, sim, nowMs, realm, profile, tmj } = p;
  const cleared = openKeys(profile);
  const me = { x: rt.px, y: rt.py };
  const canTouch = nowMs >= rt.immunityUntilMs;
  const touches = (q: Point, reach: number) => Math.hypot(q.x - me.x, q.y - me.y) <= reach && lineOpen(tmj, realm, cleared, me, q);

  for (const id of realm.gatekeeperIds) {
    if (!EXPEDITION_GATEKEEPERS_BY_ID[id] || !isEncounterPresent(profile, id)) continue;
    const g = guardOf(sim, id);
    stepGuard(id, g, p);
    if (canTouch && respawnProgress(rt, id, nowMs) >= 1 && touches(g, 0.94)) return { kind: 'gatekeeper', targetId: id };
  }
  for (const pack of wildPacksOf(realm)) {
    if (!isEncounterPresent(profile, pack.wildId)) { sim.packs.delete(pack.wildId); continue; }
    const s = packOf(sim, pack, nowMs);
    if (Math.hypot(s.x - me.x, s.y - me.y) > 30) {
      // ngoài tầm nhìn: thôi mô phỏng, đàn nào đang dở việc thì coi như đã về chỗ cũ
      if (s.mode !== 'roam') sim.packs.delete(pack.wildId);
      continue;
    }
    const ready = respawnProgress(rt, pack.wildId, nowMs) >= 1;
    if (!ready) continue;
    stepPack(pack, s, p);
    if (!canTouch || !touches(s, 0.77)) continue;
    const look = dirVector(s.dir), mine = dirVector(rt.dir);
    const d = Math.max(0.01, Math.hypot(me.x - s.x, me.y - s.y));
    const seenFront = ((me.x - s.x) * look.x + (me.y - s.y) * look.y) / d;
    const facing = ((s.x - me.x) * mine.x + (s.y - me.y) * mine.y) / d;
    const unaware = s.mode === 'roam' || s.mode === 'rest' || s.mode === 'flee';
    const caught = s.mode === 'alert' && s.startled && nowMs - s.since < CAUGHT_MS;
    const hunting = s.mode === 'chase' || s.mode === 'stalk';
    const approach = caught || (unaware && seenFront < 0.1) ? 'ambush' : hunting && facing < -0.25 ? 'ambushed' : undefined;
    return { kind: 'wild', targetId: pack.wildId, ...(approach ? { approach } : {}) };
  }
  return undefined;
}

// =================================================================== thú cảnh: chim, cá, bướm (chỉ để ngắm)
// Không đụng tới trận đấu, không giữ mảng trạng thái: vị trí là hàm của thời gian và hạt giống.
// Chỉ xét các ô lưới nằm trong khung nhìn, nên bản đồ to bao nhiêu cũng không tốn thêm.

type FaunaTheme = 'meadow' | 'snow' | 'desert' | 'underwater' | 'volcano' | 'night' | 'aurora';
export type BirdKind = 'swallow' | 'raven' | 'vulture' | 'crane' | 'bat' | 'school';

interface BirdSpec { kind: BirdKind; min: number; max: number; everyMs: number; crossMs: number; chance: number }
export interface FaunaSpec {
  birds?: BirdSpec;
  /** cá nhảy khỏi mặt nước */
  fish?: boolean;
  /** bướm ban ngày (bảng màu) */
  butterflies?: readonly string[];
  /** cá đuối lướt qua (dưới biển) */
  manta?: boolean;
}

export const FAUNA: Record<FaunaTheme, FaunaSpec> = {
  meadow: { birds: { kind: 'swallow', min: 4, max: 7, everyMs: 15_000, crossMs: 7_000, chance: 0.8 }, fish: true, butterflies: ['#f7e26b', '#f3a25f', '#b9d7ff', '#f2f2f2', '#e59bd0'] },
  snow: { birds: { kind: 'raven', min: 2, max: 4, everyMs: 18_000, crossMs: 8_000, chance: 0.7 }, fish: true },
  desert: { birds: { kind: 'vulture', min: 2, max: 3, everyMs: 22_000, crossMs: 14_000, chance: 0.75 }, fish: true, butterflies: ['#fbe3a0', '#f0c070'] },
  underwater: { birds: { kind: 'school', min: 7, max: 12, everyMs: 10_000, crossMs: 8_000, chance: 0.9 }, manta: true },
  volcano: { birds: { kind: 'raven', min: 2, max: 3, everyMs: 20_000, crossMs: 7_000, chance: 0.55 } },
  night: { birds: { kind: 'bat', min: 4, max: 7, everyMs: 13_000, crossMs: 5_500, chance: 0.75 }, fish: true },
  aurora: { birds: { kind: 'crane', min: 3, max: 5, everyMs: 20_000, crossMs: 11_000, chance: 0.75 }, fish: true, butterflies: ['#c8f4ff', '#e8d0ff'] },
};

export const faunaOf = (theme: string): FaunaSpec => FAUNA[theme as FaunaTheme] ?? {};

export interface Flock { slot: number; progress: number; dir: 1 | -1; yFrac: number; count: number; kind: BirdKind }

/**
 * Đàn chim của lúc này (nếu có). Mỗi quãng `everyMs` có thể có một đàn bay ngang khung trong `crossMs`.
 * `progress` 0..1 là quãng đã bay; `dir` 1 = từ trái sang phải.
 */
export function flockAt(theme: string, nowMs: number): Flock | undefined {
  const spec = faunaOf(theme).birds;
  if (!spec || !Number.isFinite(nowMs)) return undefined;
  const seed = theme.length * 17.3;
  const slot = Math.floor(nowMs / spec.everyMs);
  if (hashN(slot * 3.1 + seed) > spec.chance) return undefined;
  const progress = (nowMs - slot * spec.everyMs) / spec.crossMs;
  if (progress < 0 || progress > 1) return undefined;
  const count = spec.min + Math.min(spec.max - spec.min, Math.floor(hashN(slot * 7.9 + seed) * (spec.max - spec.min + 1)));
  return { slot, progress, dir: hashN(slot * 5.7 + seed) < 0.5 ? 1 : -1, yFrac: 0.12 + hashN(slot * 2.3 + seed) * 0.55, count, kind: spec.kind };
}

/** hash giống overworld-core nhưng tách riêng để phần này không cần biết gì thêm */
function hashN(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const FISH_CELL = 160;
const FISH_EVERY = 6_500;
/** thời gian một lần nhảy, và thời gian gợn nước còn thấy sau đó */
export const FISH_JUMP_MS = 900;
const FISH_TAIL_MS = 1_700;

export interface FishJump { x: number; y: number; t: number; dir: 1 | -1 }

/**
 * Cá nhảy trong một ô lưới 160 px: mỗi quãng có thể có một con. Chỉ nhảy ở nước sâu (ô nước có bốn bên đều là nước).
 * `t` là ms kể từ lúc nhảy (0..1700: 900 ms bay, phần sau là gợn nước tan dần).
 */
export function fishJumpAt(tmj: TiledTmjMap, cellX: number, cellY: number, nowMs: number): FishJump | undefined {
  const seed = cellX * 73.1 + cellY * 151.7;
  const at = nowMs + hashN(seed) * FISH_EVERY;
  const slot = Math.floor(at / FISH_EVERY);
  const t = at - slot * FISH_EVERY;
  if (t > FISH_TAIL_MS) return undefined;
  const k = seed * 13 + (slot % 997) * 7;
  if (hashN(k) > 0.32) return undefined;
  const x = (cellX + 0.15 + hashN(k + 1) * 0.7) * FISH_CELL, y = (cellY + 0.15 + hashN(k + 2) * 0.7) * FISH_CELL;
  const tx = Math.floor(x / 32), ty = Math.floor(y / 32);
  const deep = gidAt(tmj, tx, ty) === 5 && gidAt(tmj, tx + 1, ty) === 5 && gidAt(tmj, tx - 1, ty) === 5 && gidAt(tmj, tx, ty + 1) === 5 && gidAt(tmj, tx, ty - 1) === 5;
  if (!deep) return undefined;
  return { x, y, t, dir: hashN(k + 3) < 0.5 ? 1 : -1 };
}

/** Mọi lần cá nhảy đang thấy trong khung (px thế giới). */
export function fishJumpsInView(tmj: TiledTmjMap, camX: number, camY: number, viewW: number, viewH: number, nowMs: number): FishJump[] {
  const out: FishJump[] = [];
  for (let cy = Math.floor((camY - 40) / FISH_CELL); cy <= Math.floor((camY + viewH + 40) / FISH_CELL); cy++) {
    for (let cx = Math.floor((camX - 40) / FISH_CELL); cx <= Math.floor((camX + viewW + 40) / FISH_CELL); cx++) {
      const j = fishJumpAt(tmj, cx, cy, nowMs);
      if (j) out.push(j);
    }
  }
  return out;
}

export interface FaunaView {
  ctx: CanvasRenderingContext2D;
  theme: string;
  tmj: TiledTmjMap;
  camX: number; camY: number; viewW: number; viewH: number;
  nowMs: number;
  day: { night: boolean; dark: number };
  /** 0 thấp, 1 vừa, 2 cao */
  tier?: number;
  reduced?: boolean;
}

/** chỗ camera lúc đàn chim bắt đầu bay, để đàn trôi theo thị sai khi camera đi */
let flockAnchor = { key: '', camX: 0, camY: 0 };

/**
 * Hình chim theo khung vỗ cánh, vẽ bằng chữ: `o` viền tối, `w` cánh, `b` thân sáng. Chim bay sang phải; bay sang trái thì lật.
 * Cỡ 7 tới 13 px để nhìn ra được trên cả cỏ lẫn tuyết.
 */
const BIRD_ART: Record<BirdKind, readonly (readonly string[])[]> = {
  swallow: [
    ['o.......o', '.ow...wo.', '..wwbww..', '....o....'],
    ['.........', 'owwwbwwwo', '..wwbww..', '....o....'],
    ['.........', '..owbwo..', '.ow.b.wo.', 'o...o...o'],
  ],
  raven: [
    ['o.......o', '.oo...oo.', '..oowoo..', '....oo...'],
    ['.........', 'ooooooooo', '..oowoo..', '....oo...'],
    ['.........', '..oowoo..', '.oo.o.oo.', 'o...o...o'],
  ],
  vulture: [
    ['.............', 'oowwwwbwwwwoo', '...owwbwwo...', '.....ooo.....'],
    ['o...........o', '.owwwwbwwwwo.', '...owwbwwo...', '.....ooo.....'],
  ],
  crane: [
    ['w...........w', '.ww.......ww.', '...wwwbwww...', 'oo..wbbbw..oo', '.....bwb.....'],
    ['.............', 'owwwwwbwwwwwo', '...wwbbbww...', 'oo...bbb...oo', '.....bwb.....'],
    ['.............', '....wwbww....', '..ww.bbb.ww..', 'oow..bbb..woo', '.....bwb.....'],
  ],
  bat: [
    ['o.....o', 'ow...wo', '.wwbww.', '...o...'],
    ['.......', 'owwbwwo', '.o.o.o.', '.......'],
  ],
  school: [
    ['..ww...', 'owwwwb.', '..ww...'],
    ['.ww....', 'owwwwb.', '..ww...'],
  ],
};
const birdCache = new Map<string, readonly (readonly [number, number, number])[]>();
function birdPixels(kind: BirdKind, frame: number): readonly (readonly [number, number, number])[] {
  const frames = BIRD_ART[kind];
  const art = frames[frame % frames.length];
  const key = `${kind}${frame % frames.length}`;
  let list = birdCache.get(key);
  if (list) return list;
  const out: [number, number, number][] = [];
  const cx = Math.floor(art[0].length / 2), cy = Math.floor(art.length / 2);
  art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === 'o') out.push([x - cx, y - cy, 0]); else if (ch === 'w') out.push([x - cx, y - cy, 1]); else if (ch === 'b') out.push([x - cx, y - cy, 2]);
  }));
  list = out;
  birdCache.set(key, list);
  return list;
}
const BIRD_FRAMES = (kind: BirdKind) => BIRD_ART[kind].length;

const BIRD_RGB: Record<BirdKind, readonly [string, string, string]> = {
  swallow: ['#3a4256', '#eef2f8', '#ffffff'],
  raven: ['#14101a', '#2e2636', '#5a5066'],
  vulture: ['#2a1c16', '#6a4e38', '#d8c8ae'],
  crane: ['#2a2a34', '#e8eef6', '#ffffff'],
  bat: ['#120c1c', '#3a2a52', '#6a5488'],
  school: ['#2a5a6a', '#a8e8f2', '#ffffff'],
};

/** Đàn chim: bay ngang khung, có bóng in trên mặt đất (bóng trôi theo mặt đất, chim trôi nhanh hơn vì ở gần máy quay hơn). */
function drawFlock(v: FaunaView, pass: 'ground' | 'air'): number {
  if (v.reduced) return 0;
  const f = flockAt(v.theme, v.nowMs);
  if (!f) return 0;
  const key = `${v.theme}:${f.slot}`;
  if (flockAnchor.key !== key) flockAnchor = { key, camX: v.camX, camY: v.camY };
  const panX = v.camX - flockAnchor.camX, panY = v.camY - flockAnchor.camY;
  const { ctx } = v;
  const count = Math.max(1, Math.round(f.count * ((v.tier ?? 2) === 0 ? 0.5 : 1)));
  const span = v.viewW + 160;
  const vulture = f.kind === 'vulture', school = f.kind === 'school', bat = f.kind === 'bat';
  const flapMs = f.kind === 'crane' || vulture ? 260 : bat ? 70 : school ? 160 : 110;
  const [dark, wing, light] = BIRD_RGB[f.kind];
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    // đội hình chữ V (đàn cá: một dải lượn sóng; kền kền: lượn vòng)
    const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    let bx = -80 + f.progress * span, by = v.viewH * f.yFrac;
    if (vulture) {
      const a = v.nowMs / 2600 + i * (Math.PI * 2 / count);
      bx += Math.cos(a) * 46; by += Math.sin(a) * 22;
    } else if (school) {
      bx -= i * 9; by += Math.sin(v.nowMs / 380 + i * 0.7) * 6 + (hashN(i * 3.3) - 0.5) * 16;
    } else {
      bx -= row * 12; by += row * 7 * side + (bat ? Math.sin(v.nowMs / 140 + i * 2) * 4 : Math.sin(v.nowMs / 900 + i) * 1.5);
    }
    if (f.dir < 0) bx = v.viewW - bx;
    const altitude = vulture ? 120 : f.kind === 'crane' ? 96 : school ? 22 : 70;
    if (pass === 'ground') {
      // bóng: dưới chim một khoảng bằng độ cao, trôi đúng theo mặt đất
      const sx = Math.round(bx - panX + altitude * 0.25), sy = Math.round(by - panY + altitude);
      if (sx < -20 || sy < -20 || sx > v.viewW + 20 || sy > v.viewH + 20 || v.day.night) continue;
      ctx.fillStyle = school ? 'rgba(10,40,50,.18)' : 'rgba(10,14,20,.2)';
      const w = vulture || f.kind === 'crane' ? 6 : 4;
      ctx.fillRect(sx - w, sy, w * 2 + 1, 1);
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
      drawn++;
      continue;
    }
    const x = Math.round(bx - panX * 1.25), y = Math.round(by - panY * 1.25);
    if (x < -20 || y < -20 || x > v.viewW + 20 || y > v.viewH + 20) continue;
    // kền kền chủ yếu liệng, thỉnh thoảng mới vỗ; chim khác vỗ đều qua các khung
    const frame = vulture ? (Math.sin(v.nowMs / 1800 + i) > 0.85 ? 1 : 0) : Math.floor(v.nowMs / flapMs + i * 1.7) % BIRD_FRAMES(f.kind);
    const flip = f.dir < 0 ? -1 : 1;
    for (const [px, py, c] of birdPixels(f.kind, frame)) {
      ctx.fillStyle = c === 0 ? dark : c === 1 ? wing : light;
      ctx.fillRect(x + px * flip, y + py, 1, 1);
    }
    drawn++;
  }
  return drawn;
}

/** Cá đuối dưới biển: bóng lớn lướt chậm qua đáy, rất hiếm. */
function drawManta(v: FaunaView): number {
  if (v.reduced || !faunaOf(v.theme).manta) return 0;
  const every = 26_000, cross = 16_000;
  const slot = Math.floor(v.nowMs / every);
  if (hashN(slot * 9.7) > 0.6) return 0;
  const k = (v.nowMs - slot * every) / cross;
  if (k < 0 || k > 1) return 0;
  const dir = hashN(slot * 4.4) < 0.5 ? 1 : -1;
  const x0 = -60 + k * (v.viewW + 120), x = Math.round(dir > 0 ? x0 : v.viewW - x0);
  const y = Math.round(v.viewH * (0.25 + hashN(slot * 2.2) * 0.5) + Math.sin(v.nowMs / 1600) * 8);
  const flap = Math.sin(v.nowMs / 700) * 3;
  v.ctx.fillStyle = 'rgba(6,30,44,.22)';
  for (let r = 0; r < 9; r++) {
    const half = Math.round(16 - Math.abs(r - 4) * 3.4 + (r === 4 ? flap : 0));
    v.ctx.fillRect(x - half, y + r - 4, half * 2, 1);
  }
  v.ctx.fillRect(x - dir * 18, y, 10, 1); // đuôi
  return 1;
}

/** Cá nhảy: vòng cung nhỏ, giọt nước lúc nhảy lên và lúc rơi xuống, gợn tròn tan dần. */
function drawFishJumps(v: FaunaView): number {
  if (!faunaOf(v.theme).fish || v.reduced || (v.tier ?? 2) === 0) return 0;
  const { ctx } = v;
  let drawn = 0;
  for (const j of fishJumpsInView(v.tmj, v.camX, v.camY, v.viewW, v.viewH, v.nowMs)) {
    const x0 = j.x - v.camX, y0 = j.y - v.camY;
    const k = j.t / FISH_JUMP_MS;
    const ring = (cx: number, age: number) => {
      if (age < 0 || age > 900) return;
      const a = 1 - age / 900, r = 2 + age / 90;
      ctx.fillStyle = `rgba(226,246,255,${(a * 0.55).toFixed(2)})`;
      for (let d = 0; d < 14; d++) {
        if (d % 4 === 3) continue;
        const ang = (d / 14) * Math.PI * 2;
        ctx.fillRect(Math.round(cx + Math.cos(ang) * r), Math.round(y0 + Math.sin(ang) * r * 0.45), 1, 1);
      }
    };
    ring(x0 - 10 * j.dir, j.t);
    ring(x0 + 10 * j.dir, j.t - FISH_JUMP_MS);
    if (k <= 1) {
      const fx = x0 + (k - 0.5) * 20 * j.dir, fy = y0 - Math.sin(k * Math.PI) * 15;
      const up = k < 0.5;
      ctx.fillStyle = '#d8e8f0';
      ctx.fillRect(Math.round(fx) - (j.dir > 0 ? 2 : 1), Math.round(fy), 4, 2);
      ctx.fillStyle = '#7a98b0';
      ctx.fillRect(Math.round(fx - 3 * j.dir), Math.round(fy + (up ? 1 : -1)), 1, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(fx + j.dir), Math.round(fy), 1, 1);
      // giọt nước lúc rời mặt nước và lúc rơi lại
      if (k < 0.18 || k > 0.82) {
        const at = k < 0.18 ? x0 - 10 * j.dir : x0 + 10 * j.dir, s = k < 0.18 ? k / 0.18 : (1 - k) / 0.18;
        ctx.fillStyle = 'rgba(236,250,255,.85)';
        for (let d = 0; d < 4; d++) ctx.fillRect(Math.round(at + (d - 1.5) * 3 * (1 - s)), Math.round(y0 - 2 - Math.sin((1 - s) * Math.PI) * 4 - (d % 2)), 1, 1);
      }
    }
    drawn++;
  }
  return drawn;
}

const BUTTERFLY_CELL = 224;
/** Bướm: mỗi ô lưới 224 px có thể có một con lượn quanh bãi cỏ. Chỉ ban ngày. */
function drawButterflies(v: FaunaView): number {
  const palette = faunaOf(v.theme).butterflies;
  if (!palette || v.day.night || v.day.dark > 0.45) return 0;
  const { ctx } = v;
  const chance = (v.tier ?? 2) === 0 ? 0.15 : 0.32;
  let drawn = 0;
  for (let cy = Math.floor(v.camY / BUTTERFLY_CELL); cy <= Math.floor((v.camY + v.viewH) / BUTTERFLY_CELL); cy++) {
    for (let cx = Math.floor(v.camX / BUTTERFLY_CELL); cx <= Math.floor((v.camX + v.viewW) / BUTTERFLY_CELL); cx++) {
      const seed = cx * 31.7 + cy * 57.3;
      if (hashN(seed) > chance) continue;
      const hx = (cx + 0.2 + hashN(seed + 1) * 0.6) * BUTTERFLY_CELL, hy = (cy + 0.2 + hashN(seed + 2) * 0.6) * BUTTERFLY_CELL;
      const g = gidAt(v.tmj, hx / 32, hy / 32);
      if (g !== 1 && g !== 2) continue;
      const t = v.reduced ? 0 : v.nowMs;
      const x = Math.round(hx + Math.sin(t / 2100 + seed) * 46 + Math.sin(t / 700 + seed * 2) * 12 - v.camX);
      const y = Math.round(hy + Math.cos(t / 1700 + seed) * 28 + Math.sin(t / 420 + seed * 3) * 5 - v.camY - 14);
      if (x < -8 || y < -8 || x > v.viewW + 8 || y > v.viewH + 8) continue;
      ctx.fillStyle = 'rgba(10,20,10,.15)';
      ctx.fillRect(x - 1, y + 14, 3, 1);
      ctx.fillStyle = palette[Math.floor(hashN(seed + 5) * palette.length)];
      const flap = Math.floor(t / 110 + seed) % 2;
      ctx.fillRect(x - (flap ? 1 : 3), y, flap ? 1 : 3, 3); ctx.fillRect(x + 1, y, flap ? 1 : 3, 3);
      ctx.fillStyle = '#2c2230'; ctx.fillRect(x, y, 1, 3);
      drawn++;
    }
  }
  return drawn;
}

/**
 * Vẽ thú cảnh. `ground`: cá nhảy, bóng chim, bóng cá đuối (dưới vật đứng). `air`: chim, đàn cá, bướm (trên vật đứng, dưới lớp sáng).
 * Trả về số con đã vẽ.
 */
export function drawFauna(v: FaunaView, pass: 'ground' | 'air'): number {
  if (pass === 'ground') return drawFishJumps(v) + drawFlock(v, 'ground') + drawManta(v);
  return drawButterflies(v) + drawFlock(v, 'air');
}
