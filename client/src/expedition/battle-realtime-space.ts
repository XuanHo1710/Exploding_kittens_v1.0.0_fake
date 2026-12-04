/**
 * Quy đổi giữa ba hệ toạ độ của trận: sân né đòn (x, z trong -1..1), thế giới 3D, và canvas gốc 780×360.
 * Sân né đòn đặt quanh chỗ đứng của Anh Hùng, trục z hướng về phía địch, trục x là bên phải màn hình.
 */

import { BATTLE_CANVAS_W, getCombatantScreenAnchor } from './battle-slots';
import type { BattleSessionState, CombatantRuntime } from './shared';

/** đơn vị thế giới trên 1 px canvas (ngang, chiều cao sprite) */
export const WPC = 0.022;
/** chiều sâu: canvas y → Z */
export const WZ = 0.075;
/** nửa cạnh sân né đòn (đơn vị thế giới) */
export const FIELD_SCALE = 2.35;
/** nhảy cao nhất (đơn vị thế giới) */
export const JUMP_HEIGHT = 1.35;

export interface FieldFrame {
  /** tâm sân */
  ox: number; oz: number;
  /** hướng về phía địch */
  ax: number; az: number;
  /** bên phải màn hình */
  rx: number; rz: number;
  s: number;
  /** quãng từ tâm sân tới chân địch (thế giới) */
  foe: number;
}

export const worldX = (x: number) => (x - BATTLE_CANVAS_W / 2) * WPC;
export const worldZ = (y: number) => (y - 240) * WZ;

export function newFrame(): FieldFrame { return { ox: 0, oz: 0, ax: 1, az: 0, rx: 0, rz: 1, s: FIELD_SCALE, foe: 6 }; }

/** Sân né đòn: tâm ở chỗ đứng của Anh Hùng. */
export function defenseFrame(session: BattleSessionState, hero: CombatantRuntime, foe: CombatantRuntime, out: FieldFrame): FieldFrame {
  const a = getCombatantScreenAnchor(session, hero);
  const b = getCombatantScreenAnchor(session, foe);
  orient(out, worldX(a.x), worldZ(a.y), worldX(b.x), worldZ(b.y));
  out.ox = worldX(a.x); out.oz = worldZ(a.y);
  out.s = Math.min(FIELD_SCALE, out.foe / 1.7);
  return out;
}

/** Sân Loạn Đả: tâm ở chân địch. */
export function assaultFrame(session: BattleSessionState, hero: CombatantRuntime, foe: CombatantRuntime, size: number, out: FieldFrame): FieldFrame {
  const a = getCombatantScreenAnchor(session, hero);
  const b = getCombatantScreenAnchor(session, foe);
  orient(out, worldX(a.x), worldZ(a.y), worldX(b.x), worldZ(b.y));
  out.ox = worldX(b.x); out.oz = worldZ(b.y);
  out.s = size;
  out.foe = 0;
  return out;
}

function orient(f: FieldFrame, hx: number, hz: number, ex: number, ez: number): void {
  let dx = ex - hx, dz = ez - hz;
  let d = Math.hypot(dx, dz);
  if (d < 0.2) { dx = 0.75; dz = -0.66; d = 1; }
  f.ax = dx / d; f.az = dz / d;
  f.rx = -f.az; f.rz = f.ax;
  f.foe = Math.max(2.5, d);
}

/** Sân → thế giới. Ngoài mép xa (z < -1) quãng được kéo giãn tới đúng chân địch. */
export function fieldToWorld(f: FieldFrame, x: number, z: number, out: { x: number; z: number }): void {
  let along = -z * f.s;
  if (f.foe > 0 && z < -1) along = f.s + ((-z - 1) / 0.5) * (f.foe - f.s);
  out.x = f.ox + f.rx * x * f.s + f.ax * along;
  out.z = f.oz + f.rz * x * f.s + f.az * along;
}
