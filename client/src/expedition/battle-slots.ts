/**
 * Chỗ đứng và vòng đời của đơn vị trên sân.
 *  - Mỗi địch còn sống giữ một chỗ cố định; địch triệu hồi vào chỗ trống, địch chết trả chỗ lại.
 *  - Nhớ mốc xuất hiện / gục xuống để vẽ hiệu ứng hiện ra, tan đi và rời sân.
 * Trạng thái chỉ để hiển thị, không đụng vào phiên trận.
 */

import type { BattleSessionState, CombatantRuntime } from './shared';

export const BATTLE_CANVAS_W = 780;
export const BATTLE_CANVAS_H = 360;

type Spot = Readonly<{ x: number; y: number }>;
const spot = (x: number, y: number): Spot => ({ x, y });

/** engine giữ tối đa 5 địch còn sống */
export const FOE_SPOTS = 5;

const PARTY_SPOTS: readonly Spot[] = [spot(211, 226), spot(270, 265), spot(183, 296), spot(325, 303)];
/** trận thường: 5 chỗ, hai con cuối đứng lùi sang bên */
const PACK_SPOTS: readonly Spot[] = [spot(514, 176), spot(585, 211), spot(474, 235), spot(640, 172), spot(556, 258)];
const BOSS_SPOT: Spot = spot(556, 190);
/** lính gọi ra trong trận Trùm: chừa khoảng giữa để thấy Trùm */
const BOSS_ADD_SPOTS: readonly Spot[] = [spot(446, 212), spot(648, 236), spot(474, 264), spot(596, 276), spot(664, 180)];

/** ms hiện ra khi được triệu hồi */
export const SPAWN_MS = 760;
/** ms nằm lại sau khi gục rồi mới tan */
export const DEATH_HOLD_MS = 620;
export const DEATH_FADE_MS = 620;

interface Field {
  slots: Map<string, number>;
  seen: Set<string>;
  spawnAt: Map<string, number>;
  deathAt: Map<string, number>;
  started: boolean;
}

const fields = new WeakMap<BattleSessionState, Field>();

function fieldOf(session: BattleSessionState): Field {
  let f = fields.get(session);
  if (!f) {
    f = { slots: new Map(), seen: new Set(), spawnAt: new Map(), deathAt: new Map(), started: false };
    fields.set(session, f);
  }
  return f;
}

export function isBossUnit(u: CombatantRuntime): boolean {
  return u.side === 'enemy' && Boolean(u.isBoss);
}

/** Địch rời trận mà không bị hạ (engine đặt `mech.gone`). */
export function leftField(u: CombatantRuntime): boolean {
  return !u.alive && u.mech?.gone === true;
}

function slotOf(session: BattleSessionState, unit: CombatantRuntime): number {
  const f = fieldOf(session);
  const known = f.slots.get(unit.unitUid);
  if (known !== undefined) return known;
  // ưu tiên chỗ chưa ai đứng; hết chỗ mới dùng lại chỗ của con đã gục
  const taken = new Set<number>();
  const live = new Set<number>();
  for (const c of session.combatants) {
    if (c.side !== 'enemy' || isBossUnit(c)) continue;
    const s = f.slots.get(c.unitUid);
    if (s === undefined) continue;
    taken.add(s);
    if (c.alive) live.add(s);
  }
  let free = firstFree(taken);
  if (free >= FOE_SPOTS) free = firstFree(live);
  f.slots.set(unit.unitUid, free);
  return free;
}

function firstFree(taken: ReadonlySet<number>): number {
  let n = 0;
  while (taken.has(n)) n++;
  return n;
}

/** Vị trí chân trên canvas 780×360. Đối tượng trả về dùng chung, chỉ đọc. */
export function getCombatantScreenAnchor(session: BattleSessionState, unit: CombatantRuntime): Readonly<{ x: number; y: number }> {
  if (unit.side === 'party') {
    let idx = 0;
    for (const c of session.combatants) {
      if (c.side !== 'party') continue;
      if (c.unitUid === unit.unitUid) break;
      idx++;
    }
    return PARTY_SPOTS[idx % PARTY_SPOTS.length];
  }
  if (isBossUnit(unit)) return BOSS_SPOT;
  const spots = session.combatants.some(isBossUnit) ? BOSS_ADD_SPOTS : PACK_SPOTS;
  return spots[slotOf(session, unit) % spots.length];
}

/** Gọi mỗi khung: ghi mốc xuất hiện / gục xuống của từng địch. */
export function trackPresence(session: BattleSessionState, now: number): void {
  const f = fieldOf(session);
  for (const c of session.combatants) {
    if (c.side !== 'enemy') continue;
    if (!f.seen.has(c.unitUid)) {
      f.seen.add(c.unitUid);
      if (c.alive) slotOf(session, c);
      if (f.started && c.alive) f.spawnAt.set(c.unitUid, now);
    }
    if (!c.alive && !f.deathAt.has(c.unitUid)) f.deathAt.set(c.unitUid, f.started ? now : -1e9);
    else if (c.alive && f.deathAt.has(c.unitUid)) f.deathAt.delete(c.unitUid);
  }
  f.started = true;
}

/** Mốc triệu hồi được dời lại cho khớp lúc sự kiện `summon` hiện ra. */
export function markSpawn(session: BattleSessionState, uid: string, at: number): void {
  const f = fieldOf(session);
  f.seen.add(uid);
  f.spawnAt.set(uid, at);
  const u = session.combatants.find((c) => c.unitUid === uid);
  if (u) slotOf(session, u);
}

export interface Presence {
  /** 0..1: đang hiện ra */
  spawn: number;
  /** 0..1: đang tan đi sau khi gục */
  gone: number;
  deathAt?: number;
}

const FULL: Presence = { spawn: 1, gone: 0 };

export function presenceOf(session: BattleSessionState, unit: CombatantRuntime, now: number, out?: Presence): Presence {
  if (unit.side !== 'enemy') return FULL;
  const f = fieldOf(session);
  const p = out ?? { spawn: 1, gone: 0 };
  const s = f.spawnAt.get(unit.unitUid);
  p.spawn = s === undefined ? 1 : Math.max(0, Math.min(1, (now - s) / SPAWN_MS));
  const d = f.deathAt.get(unit.unitUid);
  p.deathAt = d;
  // Trùm nằm lại tới hết trận; địch khác tan đi và trả chỗ
  // rời trận không phải do bị hạ (nở, chạy, bị hút): tan ngay
  const hold = leftField(unit) ? 80 : DEATH_HOLD_MS;
  p.gone = d === undefined || isBossUnit(unit) ? 0 : Math.max(0, Math.min(1, (now - d - hold) / DEATH_FADE_MS));
  return p;
}
