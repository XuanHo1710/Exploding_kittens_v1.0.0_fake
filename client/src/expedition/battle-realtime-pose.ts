/**
 * Chọn ô vẽ: sheet nhiều tư thế `-battle2.png` khi có, không có thì đổi về sheet cũ.
 * Không đụng DOM ngoài việc hỏi kho ảnh qua hàm được truyền vào.
 */

import { POSE_ROWS_BOSS, POSE_ROWS_FOE, POSE_ROWS_HERO, type BossPose, type FoePose, type HeroPose, type PoseCell } from './battle-contracts';
import type { RtPose } from './battle-realtime-core';

export type SheetKind = 'hero' | 'boss' | 'foe';

/** ô trong -battle2 theo tên hàng */
const HERO_ROW: Readonly<Record<HeroPose, number>> = Object.fromEntries(POSE_ROWS_HERO.map((n, i) => [n, i])) as Record<HeroPose, number>;
const BOSS_ROW: Readonly<Record<BossPose, number>> = Object.fromEntries(POSE_ROWS_BOSS.map((n, i) => [n, i])) as Record<BossPose, number>;
const FOE_ROW: Readonly<Record<FoePose, number>> = Object.fromEntries(POSE_ROWS_FOE.map((n, i) => [n, i])) as Record<FoePose, number>;

export const ROWS2: Readonly<Record<SheetKind, number>> = { hero: POSE_ROWS_HERO.length, boss: POSE_ROWS_BOSS.length, foe: POSE_ROWS_FOE.length };

const sheet2Cache = new Map<string, string | undefined>();
/** `…/x-battle.png` → `…/x-battle2.png`; đường dẫn kiểu khác thì không có sheet thứ hai. */
export function sheet2Of(path: string | undefined): string | undefined {
  if (!path) return undefined;
  if (sheet2Cache.has(path)) return sheet2Cache.get(path);
  const out = path.endsWith('-battle.png') ? `${path.slice(0, -'-battle.png'.length)}-battle2.png` : undefined;
  if (sheet2Cache.size > 400) sheet2Cache.clear();
  sheet2Cache.set(path, out);
  return out;
}

// hàng cũ: anh hùng 0 đứng,1 đánh,2 niệm,3 đỡ,4 né,5 trúng · Trùm 0 đứng,1 đánh,2 niệm,3 đổi pha,4 trúng,5 gục · quái 0 đứng,1 đánh,2 trúng,3 gục
const OLD_HERO: readonly number[] = [0, 4, 4, 1, 1, 1, 1, 2, 3, 3, 4, 4, 5, 5, 0, 0];
const OLD_BOSS: readonly number[] = [0, 1, 1, 1, 3, 1, 1, 1, 1, 2, 2, 2, 2, 0, 1, 4, 4, 3, 3, 0];
const OLD_FOE: readonly number[] = [0, 1, 1, 1, 0, 2, 0, 0];

const oldOut = { row: 0, frame: 0 };
/** Ô của sheet mới → ô gần giống nhất trên sheet cũ. Đối tượng trả về được dùng lại. */
export function oldCellFor(cell: PoseCell, kind: SheetKind): { row: number; frame: number } {
  if (cell.sheet === 'battle') { oldOut.row = cell.row; oldOut.frame = cell.frame; return oldOut; }
  oldOut.row = (kind === 'hero' ? OLD_HERO : kind === 'boss' ? OLD_BOSS : OLD_FOE)[cell.row] ?? 0;
  let f = cell.frame;
  if (kind === 'boss') {
    if (cell.row === BOSS_ROW.windup_a || cell.row === BOSS_ROW.windup_b) f = f >> 1;
    else if (cell.row === BOSS_ROW.swing_a || cell.row === BOSS_ROW.swing_b) f = 3 + (f >> 1);
    else if (cell.row === BOSS_ROW.special_a || cell.row === BOSS_ROW.special_b) f = Math.min(3, f >> 1);
    else if (cell.row === BOSS_ROW.special_a2 || cell.row === BOSS_ROW.special_b2) f = 3 + (f >> 1);
  }
  oldOut.frame = f < 0 ? 0 : f > 5 ? 5 : f;
  return oldOut;
}

const cellOut: PoseCell = { sheet: 'battle2', row: 0, frame: 0 };
function cell(row: number, frame: number): PoseCell {
  cellOut.row = row;
  cellOut.frame = frame < 0 ? 0 : frame > 5 ? 5 : Math.floor(frame);
  return cellOut;
}

/** Tên hàng + số khung → ô (đối tượng dùng lại, chép ngay nếu cần giữ). */
export const heroCell = (name: HeroPose, frame: number): PoseCell => cell(HERO_ROW[name], frame);
export const bossCell = (name: BossPose, frame: number): PoseCell => cell(BOSS_ROW[name], frame);
export const foeCell = (name: FoePose, frame: number): PoseCell => cell(FOE_ROW[name], frame);

/** Tư thế người chơi điều khiển. `undefined` = đứng thường. */
export function controlCell(pose: RtPose, age: number, t: number): PoseCell | undefined {
  switch (pose) {
    case 'run': return heroCell('run', Math.floor(Math.max(0, t) / 82) % 6);
    case 'dash': return heroCell('dash', age / 46);
    case 'side': return heroCell('dodge_side', age / 46);
    case 'roll': return heroCell('roll', age / 48);
    case 'jump': return heroCell('jump', age / 87);
    case 'guard': return heroCell('guard', Math.min(3, age / 34));
    case 'parry': return heroCell('parry', age / 54);
    case 'counter': return heroCell('heavy', age / 70);
    case 'hurt': return heroCell('hurt_heavy', age / 52);
    default: return undefined;
  }
}
