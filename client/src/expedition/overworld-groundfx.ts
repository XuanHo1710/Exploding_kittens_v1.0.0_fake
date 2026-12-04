/**
 * Dấu chân, bụi, tuyết, nước bắn, gợn nước dưới chân. Bộ nhớ cố định, không tạo mảng mới mỗi khung.
 * Loại đất dưới chân (cỏ, đất, đá, cát, tuyết, băng, nước, bùn, tro, đáy biển) quyết định hiệu ứng: xem `surfaceOf`, `SURFACE_FX`.
 */

import type { Direction8 } from '../../../shared/src';
import { TILE, dirVector, gidAt, hash, type Gait, type Theme } from './overworld-core';
import { worldFx } from './pixelfx-world';
import type { TiledTmjMap } from './store';

// ------------------------------------------------------------------ vùng đặc biệt trên bản đồ (lớp hazards)

export interface ZoneRect { kind: string; x: number; y: number; w: number; h: number }
interface ZoneIndex { list: ZoneRect[]; grid: Map<number, number[]> }
const ZONE_CELL = 256;
const zoneCache = new WeakMap<TiledTmjMap, ZoneIndex>();

/** Mọi hình chữ nhật trong lớp `hazards` (px thế giới), xếp vào lưới 256 px để tra nhanh. */
export function zonesOf(tmj: TiledTmjMap): ZoneIndex {
  let index = zoneCache.get(tmj);
  if (index) return index;
  index = { list: [], grid: new Map() };
  for (const layer of tmj.layers) {
    if (layer.name !== 'hazards' || !layer.objects) continue;
    for (const o of layer.objects) {
      if (!o.type || !(o.width && o.width > 0) || !(o.height && o.height > 0) || !Number.isFinite(o.x + o.y)) continue;
      const i = index.list.push({ kind: o.type, x: o.x, y: o.y, w: o.width, h: o.height }) - 1;
      for (let cy = Math.floor(o.y / ZONE_CELL); cy <= Math.floor((o.y + o.height) / ZONE_CELL); cy++) {
        for (let cx = Math.floor(o.x / ZONE_CELL); cx <= Math.floor((o.x + o.width) / ZONE_CELL); cx++) {
          const key = cy * 4096 + cx;
          const cell = index.grid.get(key);
          if (cell) cell.push(i); else index.grid.set(key, [i]);
        }
      }
    }
  }
  zoneCache.set(tmj, index);
  return index;
}

/** Vùng loại `kind` chứa điểm (px thế giới), cùng độ sâu vào trong (px tới mép gần nhất). */
export function zoneAt(tmj: TiledTmjMap, px: number, py: number, kind?: string, pad = 0): { zone: ZoneRect; depth: number } | undefined {
  const { list, grid } = zonesOf(tmj);
  if (!list.length) return undefined;
  let best: { zone: ZoneRect; depth: number } | undefined;
  const seen = new Set<number>();
  for (let cy = Math.floor((py - pad) / ZONE_CELL); cy <= Math.floor((py + pad) / ZONE_CELL); cy++) {
    for (let cx = Math.floor((px - pad) / ZONE_CELL); cx <= Math.floor((px + pad) / ZONE_CELL); cx++) {
      for (const i of grid.get(cy * 4096 + cx) ?? []) {
        if (seen.has(i)) continue;
        seen.add(i);
        const z = list[i];
        if (kind && z.kind !== kind) continue;
        const depth = Math.min(px - z.x, z.x + z.w - px, py - z.y, z.y + z.h - py);
        if (depth < -pad) continue;
        if (!best || depth > best.depth) best = { zone: z, depth };
      }
    }
  }
  return best;
}

// ------------------------------------------------------------------ loại đất dưới chân

export type Surface = 'grass' | 'dirt' | 'stone' | 'sand' | 'snow' | 'ice' | 'water' | 'mud' | 'ash' | 'seabed';

/** Vùng "đi chậm" là gì ở mỗi miền: bùn, tuyết sâu, cát lún, rong, tro, đầm lầy, tuyết tan. */
const SLOW_SURFACE: Record<Theme, Surface> = {
  meadow: 'mud', snow: 'snow', desert: 'sand', underwater: 'seabed', volcano: 'ash', night: 'mud', aurora: 'snow',
};
/** Đất thường (gid 1), cỏ cao (gid 2), đường (gid 3) của từng miền. */
const GROUND: Record<Theme, readonly [Surface, Surface, Surface]> = {
  meadow: ['grass', 'grass', 'dirt'],
  snow: ['snow', 'snow', 'snow'],
  desert: ['sand', 'sand', 'dirt'],
  underwater: ['seabed', 'grass', 'stone'],
  volcano: ['ash', 'ash', 'stone'],
  night: ['grass', 'grass', 'dirt'],
  aurora: ['snow', 'snow', 'stone'],
};

/**
 * Chọn loại đất. `hazard` là loại vùng ở lớp `hazards` dưới chân (nếu có), `wet` = sát mép nước.
 * Thứ tự ưu tiên: nước > băng > vùng đi chậm > hơi nóng > ô nền.
 */
export function surfaceOf(theme: Theme, gid: number, hazard?: string, wet = false): Surface {
  if (wet && theme !== 'volcano') return 'water';
  if (hazard === 'ice') return 'ice';
  if (hazard === 'slow') return SLOW_SURFACE[theme];
  if (hazard === 'heat') return 'ash';
  if (gid === 6 || gid === 8) return 'stone';
  const row = GROUND[theme];
  if (gid === 2) return row[1];
  if (gid === 3) return row[2];
  return row[0];
}

export interface PrintStyle { tint: string; life: number; alpha: number; deep?: boolean; skid?: boolean }
export interface SurfaceFx {
  /** số hạt mỗi bước khi đi, khi chạy */
  walk: number; run: number;
  colors?: readonly string[];
  /** hạt rơi xuống (>0) hay bay lơ lửng (<0) */
  gravity: number;
  print?: PrintStyle;
  splash?: boolean;
  ripple?: boolean;
  sparkle?: boolean;
  /** chạy thì toé tàn lửa */
  embers?: boolean;
  /** để lại chân ướt mấy bước sau */
  wets?: number;
}

export const SURFACE_FX: Record<Surface, SurfaceFx> = {
  grass: { walk: 1, run: 3, gravity: 150 },
  dirt: { walk: 0, run: 4, gravity: -6, print: { tint: '120,92,60', life: 3500, alpha: 0.2 } },
  stone: { walk: 0, run: 2, gravity: -6, colors: ['#a8a2a0', '#8c8684', '#c8c2bc'] },
  sand: { walk: 1, run: 4, gravity: -4, print: { tint: '138,98,48', life: 9000, alpha: 0.5 } },
  snow: { walk: 1, run: 3, gravity: 60, print: { tint: '104,132,170', life: 15000, alpha: 0.5, deep: true } },
  ice: { walk: 0, run: 1, gravity: 0, colors: ['#ffffff', '#d8f0ff', '#a8d8f8'], sparkle: true, print: { tint: '230,246,255', life: 2200, alpha: 0.4, skid: true } },
  water: { walk: 3, run: 4, gravity: 150, colors: ['#cdeefb', '#8fc9e8', '#ffffff'], splash: true, ripple: true, wets: 6 },
  mud: { walk: 2, run: 3, gravity: 150, colors: ['#4a3a26', '#5e4a30', '#3a2c1e'], ripple: true, print: { tint: '58,44,30', life: 7000, alpha: 0.45, deep: true }, wets: 4 },
  ash: { walk: 1, run: 4, gravity: -8, colors: ['#5a4e52', '#7a6c6e', '#3e3438'], embers: true, print: { tint: '40,34,38', life: 6000, alpha: 0.35 } },
  seabed: { walk: 1, run: 3, gravity: -14, colors: ['#9fd8d8', '#78b6bd', '#c8f4ee'], print: { tint: '60,110,120', life: 5000, alpha: 0.28 } },
};

const DUST: Record<Theme, readonly string[]> = {
  meadow: ['#c9b083', '#a98f62', '#e0cda0'], snow: ['#ffffff', '#e4f0fc', '#c4d8ee'], desert: ['#f0d79c', '#d9b873', '#fbecc4'],
  underwater: ['#9fd8d8', '#78b6bd', '#c8f4ee'], volcano: ['#6b5c60', '#8d7a78', '#ff9a4a'], night: ['#7a6ca6', '#5a4d86', '#b9a2e6'],
  aurora: ['#eaf6ff', '#c3def2', '#a9f0dc'],
};
const GRASS: Record<Theme, readonly string[]> = {
  meadow: ['#6fae4c', '#4f8f3c', '#9ccf62'], night: ['#6f58a8', '#8a70c4', '#4c3c80'], underwater: ['#4fae9a', '#2f8a88', '#8fe0c8'],
  desert: ['#c8b46a', '#a8924e', '#e0d090'], snow: ['#ffffff', '#e4f0fc', '#c4d8ee'], volcano: ['#6b5c60', '#8d7a78', '#ff9a4a'], aurora: ['#eaf6ff', '#c3def2', '#a9f0dc'],
};
const WET_PRINT: PrintStyle = { tint: '34,46,66', life: 4200, alpha: 0.42 };

/** Màu hạt của một loại đất ở một miền. */
export function surfaceColors(surface: Surface, theme: Theme): readonly string[] {
  return SURFACE_FX[surface].colors ?? (surface === 'grass' ? GRASS[theme] : DUST[theme]);
}

/** Số hạt cho một bước chân, đã nhân hệ số chất lượng (0..1). */
export function stepParticles(surface: Surface, gait: Gait, quality = 1): number {
  const fx = SURFACE_FX[surface];
  const n = gait === 'run' ? fx.run : gait === 'walk' ? fx.walk : 0;
  return Math.max(0, Math.round(n * Math.max(0, Math.min(1, quality))));
}

// ------------------------------------------------------------------ bộ nhớ hạt

interface Print { x: number; y: number; dir: Direction8; born: number; style: PrintStyle; fade: number }
interface Puff { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; color: string; gravity: number }
interface Ripple { x: number; y: number; born: number; life: number; r: number }

export const PRINTS = 220;
export const PUFFS = 160;
export const RIPPLES = 24;
const prints: (Print | undefined)[] = new Array(PRINTS);
const puffs: (Puff | undefined)[] = new Array(PUFFS);
const ripples: (Ripple | undefined)[] = new Array(RIPPLES);
let printAt = 0, puffAt = 0, rippleAt = 0, seq = 0;
/** còn mấy bước chân ướt */
let wetSteps = 0;
/** hệ số số hạt theo mức đồ hoạ (renderer đặt mỗi khung) */
let quality = 1;

export function setGroundFxQuality(q: number): void { quality = Math.max(0, Math.min(1, q)); }

export function clearGroundFx(): void {
  prints.fill(undefined);
  puffs.fill(undefined);
  ripples.fill(undefined);
  wetSteps = 0;
  worldFx.clear();
}

/** Đếm hạt đang sống (cho test và đo đạc). */
export function groundFxCounts(nowMs: number): { prints: number; puffs: number; ripples: number } {
  const alive = <T extends { born: number }>(list: (T | undefined)[], life: (p: T) => number) => list.filter((p) => p && nowMs - p.born < life(p) && nowMs >= p.born).length;
  return { prints: alive(prints, (p) => p.style.life), puffs: alive(puffs, (p) => p.life), ripples: alive(ripples, (p) => p.life) };
}

function puff(x: number, y: number, vx: number, vy: number, nowMs: number, life: number, size: number, color: string, gravity: number): void {
  puffs[puffAt] = { x, y, vx, vy, born: nowMs, life, size, color, gravity };
  puffAt = (puffAt + 1) % PUFFS;
}
function print(x: number, y: number, dir: Direction8, nowMs: number, style: PrintStyle, fade = 1): void {
  prints[printAt] = { x: Math.round(x), y: Math.round(y), dir, born: nowMs, style, fade };
  printAt = (printAt + 1) % PRINTS;
}
function ripple(x: number, y: number, nowMs: number, r: number, life = 900): void {
  ripples[rippleAt] = { x, y, born: nowMs, life, r };
  rippleAt = (rippleAt + 1) % RIPPLES;
}

/** Loại đất tại chân (toạ độ ô của nhân vật, tâm ô = số nguyên). */
export function surfaceAt(tmj: TiledTmjMap, theme: Theme, tileX: number, tileY: number, dir: Direction8): Surface {
  const gid = gidAt(tmj, tileX, tileY);
  const face = dirVector(dir);
  const wet = gidAt(tmj, tileX + face.x * 0.7, tileY + face.y * 0.7) === 5 || gidAt(tmj, tileX, tileY + 0.8) === 5;
  const zone = zoneAt(tmj, (tileX + 0.5) * TILE, (tileY + 0.5) * TILE);
  // vùng tối, gió đẩy... không đổi mặt đất; chỉ băng, đi chậm, hơi nóng mới đổi
  const hazard = zone && (zone.zone.kind === 'ice' || zone.zone.kind === 'slow' || zone.zone.kind === 'heat') ? zone.zone.kind : undefined;
  return surfaceOf(theme, gid, hazard, wet);
}

/**
 * Gọi khi một bàn chân chạm đất. `x`,`y` là px thế giới tại chân. Trả về loại đất (để test đọc).
 */
export function footfall(tmj: TiledTmjMap, theme: Theme, tileX: number, tileY: number, x: number, y: number, dir: Direction8, gait: Gait, left: boolean, nowMs: number): Surface {
  const surface = surfaceAt(tmj, theme, tileX, tileY, dir);
  const fx = SURFACE_FX[surface];
  const face = dirVector(dir);
  const side = left ? -1 : 1;
  const fx0 = x - face.y * 4 * side, fy0 = y + face.x * 2 * side;
  if (fx.print) print(fx0, fy0, dir, nowMs, fx.print);
  else if (wetSteps > 0 && !fx.splash) {
    // vừa lội nước: vài bước sau để lại chân ướt, nhạt dần
    print(fx0, fy0, dir, nowMs, WET_PRINT, Math.min(1, wetSteps / 4));
  }
  if (fx.wets) wetSteps = fx.wets; else if (wetSteps > 0) wetSteps--;
  if (fx.splash) worldFx.spawn('water-step', fx0, fy0 + 2, { layer: 'ground' });
  if (fx.ripple && quality > 0.3) ripple(fx0, fy0 + 1, nowMs, gait === 'run' ? 9 : 7);
  const n = stepParticles(surface, gait, quality);
  const tone = surfaceColors(surface, theme);
  const falls = fx.gravity > 40;
  for (let i = 0; i < n; i++) {
    const r = hash(seq++ % 5000), r2 = hash((seq * 3) % 4999);
    const back = gait === 'run' ? 26 : 8;
    puff(fx0 + (r - 0.5) * 6, fy0 + (r2 - 0.5) * 3, -face.x * back * (0.4 + r) + (r2 - 0.5) * 18, -face.y * back * 0.6 * r - (falls ? (fx.splash ? 46 : 30) : 16) * r2 - 6,
      nowMs, 320 + r * 260, fx.splash ? 1 + (i % 2) : 2 + (i % 3), tone[i % tone.length], fx.gravity);
  }
  if (fx.sparkle && quality > 0.3) puff(fx0 + (hash(seq++) - 0.5) * 8, fy0 - 2, 0, -4, nowMs, 360, 1, '#ffffff', 0);
  if (fx.embers && gait === 'run' && hash(seq++ % 997) < 0.4 * quality) puff(fx0, fy0 - 2, (hash(seq++) - 0.5) * 30, -38, nowMs, 520, 1, '#ffb050', 40);
  return surface;
}

/** Cụm bụi khi vọt chạy hoặc phanh gấp. */
export function kick(theme: Theme, x: number, y: number, dir: Direction8, nowMs: number, power = 1): void {
  const face = dirVector(dir);
  const n = Math.round(7 * power * Math.max(0.3, quality));
  for (let i = 0; i < n; i++) {
    const r = hash(seq++ % 5000), r2 = hash((seq * 5) % 4999);
    puff(x + (r - 0.5) * 12, y + (r2 - 0.5) * 4, -face.x * 40 * r + (r2 - 0.5) * 34, -face.y * 20 * r - 12 * r2, nowMs, 380 + r * 260, 2 + (i % 3), DUST[theme][i % 3], -10);
  }
}

/** Gợn tròn trên mặt nước (cá nhảy, đá rơi...): gọi từ chỗ khác. */
export function addRipple(x: number, y: number, nowMs: number, r = 8, life = 1000): void { ripple(x, y, nowMs, r, life); }

export function drawPrints(ctx: CanvasRenderingContext2D, theme: Theme, camX: number, camY: number, viewW: number, viewH: number, nowMs: number): void {
  lastView.w = viewW; lastView.h = viewH;
  drawPrintMarks(ctx, camX, camY, viewW, viewH, nowMs);
  drawRipples(ctx, camX, camY, viewW, viewH, nowMs);
  worldFx.draw('ground', ctx, camX, camY, viewW, viewH, nowMs);
  void theme;
}

/** khung nhìn của khung hình này, cho drawPuffs (không nhận kích thước) */
const lastView = { w: 1088, h: 608 };

function drawPrintMarks(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number, nowMs: number): void {
  for (const p of prints) {
    if (!p) continue;
    const age = (nowMs - p.born) / p.style.life;
    if (age >= 1 || age < 0) continue;
    const x = p.x - camX, y = p.y - camY;
    if (x < -4 || y < -4 || x > viewW + 4 || y > viewH + 4) continue;
    ctx.fillStyle = `rgba(${p.style.tint},${((1 - age) * p.style.alpha * p.fade).toFixed(2)})`;
    const sideways = p.dir === 2 || p.dir === 6, upright = p.dir === 0 || p.dir === 4;
    if (p.style.skid) {
      // vệt trượt trên băng: nét dài theo hướng đi
      const v = dirVector(p.dir);
      for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x - v.x * i * 2), Math.round(y - v.y * i * 2), 1, 1);
      continue;
    }
    const d = p.style.deep ? 1 : 0;
    if (sideways) ctx.fillRect(x - 2, y - 1, 4 + d, 2);
    else if (upright) ctx.fillRect(x - 1, y - 2, 2 + d, 3);
    else { ctx.fillRect(x - 1, y - 1, 3 + d, 2); ctx.fillRect(x, y - 2, 1, 1); }
  }
}

/** Gợn nước: vòng elip chấm pixel nở ra rồi tan. */
function drawRipples(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number, nowMs: number): void {
  for (let i = 0; i < RIPPLES; i++) {
    const p = ripples[i];
    if (!p) continue;
    const k = (nowMs - p.born) / p.life;
    if (k >= 1 || k < 0) { if (k >= 1) ripples[i] = undefined; continue; }
    const x = p.x - camX, y = p.y - camY;
    if (x < -20 || y < -20 || x > viewW + 20 || y > viewH + 20) continue;
    const r = 2 + p.r * Math.sqrt(k);
    ctx.fillStyle = `rgba(226,246,255,${((1 - k) * 0.6).toFixed(2)})`;
    const dots = Math.max(8, Math.round(r * 2.2));
    for (let j = 0; j < dots; j++) {
      if (j % 4 === 3) continue;
      const a = (j / dots) * Math.PI * 2;
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.45), 1, 1);
    }
  }
}

export function drawPuffs(ctx: CanvasRenderingContext2D, camX: number, camY: number, nowMs: number): void {
  for (let i = 0; i < PUFFS; i++) {
    const p = puffs[i];
    if (!p) continue;
    const t = (nowMs - p.born) / 1000;
    const k = (nowMs - p.born) / p.life;
    if (k >= 1 || k < 0) { puffs[i] = undefined; continue; }
    const drag = (1 - Math.exp(-3 * t)) / 3;
    const x = p.x + p.vx * drag - camX, y = p.y + p.vy * drag + 0.5 * p.gravity * t * t - camY;
    const s = p.gravity > 0 ? p.size : k < 0.5 ? p.size : p.size + 1;
    ctx.globalAlpha = k < 0.35 ? 0.85 : k < 0.7 ? 0.55 : 0.28;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
  worldFx.draw('front', ctx, camX, camY, lastView.w, lastView.h, nowMs);
}

/** Chân trái và chân phải chạm đất ở hai mốc trong vòng bước. */
export function crossedFootfall(before: number, after: number): 0 | 1 | 2 {
  const passed = (mark: number) => (before <= after ? before < mark && after >= mark : before < mark || after >= mark);
  if (passed(0.22)) return 1;
  if (passed(0.72)) return 2;
  return 0;
}

export const footPx = (tile: number) => tile * TILE + 16;
export const footPy = (tile: number) => tile * TILE + 26;
