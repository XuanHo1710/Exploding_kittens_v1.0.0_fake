/**
 * Câu đố chơi ngay trên mặt đất của bản đồ: đẩy khối, bệ áp lực, trượt băng.
 * Bàn đá dựng lên quanh bệ câu đố, người dẫn đầu đi trên bàn; phần còn lại của bản đồ tối đi.
 */
import { CRYSTAL, crystalRaised, type AnyPuzzleKind, type CrystalSwitchState, type Direction8, type IceSlideState, type PressurePlatesState, type PushBlocksState, type PuzzleSpec, type PuzzleState } from '../../../shared/src';
import { TILE, clamp, hash, lerp, reducedMotion, type FieldBoard, type Point, type Theme } from './overworld-core';
import { drawGlow } from './overworld-light';
import { fillOf, themeRgb } from './overworld-places';
import { drawShadow, drawUnit, type UnitSheet } from './overworld-sprites';
import { drawHintBox } from './puzzle-draw';
import { drawSolvedBurst } from './overworld-areas';
import { drawPixelFx } from './pixelfx-core';

type Size = { w: number; h: number; player: number };
/** hướng câu đố (0 lên, 1 phải, 2 xuống, 3 trái) → hướng nhân vật */
const FACING: readonly Direction8[] = [4, 6, 0, 2];
const RISE_MS = 420;

export function openBoard(spec: PuzzleSpec, state: PuzzleState, map: { width: number; height: number }, nowMs: number): FieldBoard {
  const { w, h } = state as unknown as Size;
  return {
    puzzleId: spec.puzzleId, kind: spec.kind,
    x: clamp(spec.x - Math.floor(w / 2), 0, Math.max(0, map.width - w)), y: clamp(spec.y - Math.floor(h / 2), 1, Math.max(1, map.height - h)),
    state, prev: state, movedAt: -1e9, moveMs: 1, dir: 0, hint: [], bumpAt: -1e9, bumpDir: 0, openedAt: nowMs, solvedAt: -1,
  };
}
/** Ghi một nước đi lên bàn (trạng thái mới, hoặc va vào tường khi `next` trống). */
export function moveBoard(b: FieldBoard, next: PuzzleState | null, dir: number, nowMs: number): void {
  if (dir >= 0) b.dir = FACING[dir];
  if (!next) { b.bumpAt = nowMs; b.bumpDir = Math.max(0, dir); return; }
  const a = b.state as unknown as Size, n = next as unknown as Size;
  const steps = Math.abs((a.player % a.w) - (n.player % n.w)) + Math.abs(Math.floor(a.player / a.w) - Math.floor(n.player / n.w));
  b.prev = b.state;
  b.state = next;
  b.movedAt = nowMs;
  // trượt băng: mỗi ô nhanh, quãng dài vẫn không quá lâu
  b.moveMs = dir < 0 ? 1 : b.kind === 'ice_slide' ? Math.min(420, 70 + steps * 45) : 130;
}
export const boardBusy = (b: FieldBoard, nowMs: number): boolean => nowMs - b.movedAt < b.moveMs * 0.8;

export function boardCenter(b: FieldBoard): Point {
  const { w, h } = b.state as unknown as Size;
  return { x: (b.x + w / 2) * TILE, y: (b.y + h / 2) * TILE };
}

const FLOOR: Record<string, readonly [string, string, string]> = {
  push_blocks: ['#37303f', '#322b3a', '#443b4d'], pressure_plates: ['#3a3542', '#35303d', '#48414f'], ice_slide: ['#a9dcf0', '#9cd2ea', '#d8f4ff'],
  crystal_switch: ['#2e2a3c', '#2a2636', '#3d3850'],
};

/** Vẽ bàn lên khung hình bản đồ. `sheet` = sheet đi lại của người dẫn đầu. */
export function drawFieldBoard(ctx: CanvasRenderingContext2D, b: FieldBoard, theme: Theme, camX: number, camY: number, viewW: number, viewH: number,
  nowMs: number, sheet: UnitSheet | undefined): void {
  const { w, h } = b.state as unknown as Size;
  const rise = reducedMotion() ? 1 : clamp((nowMs - b.openedAt) / RISE_MS, 0, 1);
  const e = 1 - (1 - rise) ** 3;
  ctx.fillStyle = `rgba(8,6,14,${(0.58 * e).toFixed(2)})`;
  ctx.fillRect(0, 0, viewW, viewH);
  const ox = b.x * TILE - camX, oy = b.y * TILE - camY + Math.round((1 - e) * 26);
  ctx.globalAlpha = e;
  drawSlab(ctx, b.kind, theme, ox, oy, w, h);
  if (b.kind === 'push_blocks') drawPush(ctx, b, theme, ox, oy, nowMs);
  else if (b.kind === 'ice_slide') drawIce(ctx, b, theme, ox, oy, nowMs);
  else if (b.kind === 'crystal_switch') drawCrystal(ctx, b, ox, oy, nowMs);
  else drawPlates(ctx, b, theme, ox, oy, nowMs);
  for (const c of b.hint) if (c >= 0 && c < w * h) drawHintBox(ctx, ox + (c % w) * TILE, oy + Math.floor(c / w) * TILE, TILE, TILE, nowMs);
  drawWalker(ctx, b, ox, oy, nowMs, sheet);
  drawTouches(ctx, b, ox, oy, nowMs);
  ctx.globalAlpha = 1;
  if (b.solvedAt >= 0) drawSolvedBurst(ctx, ox + (w * TILE) / 2, oy + (h * TILE) / 2 + 24, nowMs - b.solvedAt, 1.5);
}

function drawSlab(ctx: CanvasRenderingContext2D, kind: AnyPuzzleKind, theme: Theme, ox: number, oy: number, w: number, h: number): void {
  const f = fillOf(ctx);
  const W = w * TILE, H = h * TILE;
  const [r, g, b] = themeRgb(theme);
  f('rgba(0,0,0,.5)', ox - 6, oy + 8, W + 20, H + 16);
  f('#0d0b12', ox - 8, oy - 8, W + 16, H + 26);
  f('#4a4354', ox - 7, oy - 7, W + 14, H + 14); f('#6d6478', ox - 7, oy - 7, W + 14, 2); f('#6d6478', ox - 7, oy - 7, 2, H + 14);
  f('#2c2733', ox - 7, oy + H + 7, W + 14, 10); f(`rgba(${r},${g},${b},.55)`, ox - 4, oy + H + 11, W + 8, 2);
  const [a, c, hi] = FLOOR[kind] ?? FLOOR.push_blocks;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = ox + x * TILE, py = oy + y * TILE;
      f((x + y) % 2 ? a : c, px, py, TILE, TILE);
      f(hi, px, py, TILE, 1);
      f('rgba(0,0,0,.18)', px, py + TILE - 1, TILE, 1); f('rgba(0,0,0,.18)', px + TILE - 1, py, 1, TILE);
      if (kind === 'ice_slide') { const s = hash(x * 3.1 + y * 7.7); f('rgba(255,255,255,.5)', px + 4 + s * 12, py + 6 + s * 8, 8, 1); f('rgba(255,255,255,.35)', px + 8 + s * 10, py + 18, 5, 1); }
    }
  }
}

function stoneBlock(ctx: CanvasRenderingContext2D, x: number, y: number, tall: number, hi: string, mid: string, lo: string): void {
  const f = fillOf(ctx);
  f('#0d0b12', x, y - tall, TILE, TILE + tall); f(lo, x + 1, y + TILE - tall - 1, TILE - 2, tall); f(mid, x + 1, y - tall + 1, TILE - 2, TILE - 2); f(hi, x + 1, y - tall + 1, TILE - 2, 2); f(hi, x + 1, y - tall + 1, 2, TILE - 2);
}

function glowPad(ctx: CanvasRenderingContext2D, x: number, y: number, rgb: readonly [number, number, number], on: boolean, nowMs: number): void {
  const f = fillOf(ctx);
  const a = on ? 0.95 : 0.55 + 0.18 * Math.sin(nowMs / 620 + x);
  const c = `rgba(${rgb.join()},${a.toFixed(2)})`;
  for (const [dx, dy, w, h] of [[5, 5, 8, 2], [5, 5, 2, 8], [19, 5, 8, 2], [25, 5, 2, 8], [5, 25, 8, 2], [5, 19, 2, 8], [19, 25, 8, 2], [25, 19, 2, 8]]) f(c, x + dx, y + dy, w, h);
  f(c, x + 13, y + 13, 6, 6);
  drawGlow(ctx, x + 16, y + 16, 22, rgb, on ? 0.4 : 0.18);
}

function drawPush(ctx: CanvasRenderingContext2D, b: FieldBoard, theme: Theme, ox: number, oy: number, nowMs: number): void {
  const s = b.state as unknown as PushBlocksState, p = b.prev as unknown as PushBlocksState;
  const rgb = themeRgb(theme);
  for (const c of s.goals) glowPad(ctx, ox + (c % s.w) * TILE, oy + Math.floor(c / s.w) * TILE, rgb, s.blocks.includes(c), nowMs);
  const k = clamp((nowMs - b.movedAt) / b.moveMs, 0, 1);
  // khối vừa đổi chỗ
  const gone = p.blocks.filter((c) => !s.blocks.includes(c)), came = s.blocks.filter((c) => !p.blocks.includes(c));
  const solids: { y: number; draw: () => void }[] = [];
  s.wall.forEach((wall, c) => {
    if (!wall) return;
    const x = ox + (c % s.w) * TILE, y = oy + Math.floor(c / s.w) * TILE;
    solids.push({ y, draw: () => stoneBlock(ctx, x, y, 8, '#7d7588', '#5a5264', '#3b3542') });
  });
  for (const c of s.blocks) {
    const from = came.length === 1 && gone.length === 1 && c === came[0] ? gone[0] : c;
    const x = ox + lerp(from % s.w, c % s.w, k) * TILE, y = oy + lerp(Math.floor(from / s.w), Math.floor(c / s.w), k) * TILE;
    const home = s.goals.includes(c) && k >= 1;
    solids.push({ y: y + 0.5, draw: () => {
      stoneBlock(ctx, Math.round(x), Math.round(y), 10, home ? '#ffeeb0' : '#d8b98a', home ? '#e0b85a' : '#a98658', home ? '#9a7430' : '#6d5435');
      const f = fillOf(ctx);
      f(home ? '#fff8dc' : '#7a5f3c', x + 11, y - 2, 10, 2); f(home ? '#fff8dc' : '#7a5f3c', x + 15, y - 6, 2, 10);
    } });
  }
  solids.sort((u, v) => u.y - v.y);
  for (const it of solids) it.draw();
}

function drawIce(ctx: CanvasRenderingContext2D, b: FieldBoard, theme: Theme, ox: number, oy: number, nowMs: number): void {
  const s = b.state as unknown as IceSlideState;
  const f = fillOf(ctx);
  const rgb = themeRgb(theme);
  const full = (1 << s.runes.length) - 1;
  const gx = ox + (s.goal % s.w) * TILE, gy = oy + Math.floor(s.goal / s.w) * TILE;
  f('#0d0b12', gx + 2, gy + 2, 28, 28); f(s.got === full ? '#ffe08a' : '#7f90a8', gx + 3, gy + 3, 26, 26); f(s.got === full ? '#fff6d0' : '#a8b8cc', gx + 3, gy + 3, 26, 2);
  glowPad(ctx, gx, gy, s.got === full ? [255, 190, 70] : rgb, s.got === full, nowMs);
  const k = clamp((nowMs - b.movedAt) / b.moveMs, 0, 1);
  const before = (b.prev as unknown as IceSlideState).got;
  s.runes.forEach((c, i) => {
    const had = Boolean(before & (1 << i)), has = Boolean(s.got & (1 << i));
    if (had || (has && k >= 0.7)) return;
    const x = ox + (c % s.w) * TILE + 16, y = oy + Math.floor(c / s.w) * TILE + 16 + Math.round(Math.sin(nowMs / 420 + i) * 2);
    drawGlow(ctx, x, y, 24, [120, 220, 255], 0.5);
    for (let dy = -10; dy <= 10; dy += 2) { const half = Math.max(1, Math.round((10 - Math.abs(dy)) * 0.7)); f('#123a56', x - half - 1, y + dy, half * 2 + 2, 2); f('#3fb8ee', x - half, y + dy, half * 2, 2); }
    f('#ffffff', x - 2, y - 5, 2, 6);
  });
  s.rock.forEach((r, c) => {
    if (!r) return;
    const x = ox + (c % s.w) * TILE, y = oy + Math.floor(c / s.w) * TILE;
    stoneBlock(ctx, x, y, 8, '#dfeefa', '#7f9cb8', '#4a6482');
    f('#ffffff', x + 4, y - 5, 14, 3); f('#c4e2f4', x + 6, y - 2, 18, 2);
  });
  // vệt trượt
  const p = b.prev as unknown as IceSlideState;
  if (k < 1 && p.player !== s.player) {
    const x0 = ox + (p.player % s.w) * TILE + 16, y0 = oy + Math.floor(p.player / s.w) * TILE + 26;
    const x1 = ox + lerp(p.player % s.w, s.player % s.w, k) * TILE + 16, y1 = oy + lerp(Math.floor(p.player / s.w), Math.floor(s.player / s.w), k) * TILE + 26;
    for (let i = 0; i < 12; i++) f('rgba(255,255,255,.5)', lerp(x0, x1, i / 12) - 4 + hash(i) * 8, lerp(y0, y1, i / 12) - 2 + hash(i * 3) * 4, 2, 1);
  }
}

/** Màu cột pha lê: [sáng, giữa, tối]. */
const PILLAR: Record<number, readonly [string, string, string, readonly [number, number, number]]> = {
  [CRYSTAL.red]: ['#ffb0a0', '#e0503c', '#8a2a24', [255, 96, 72]],
  [CRYSTAL.blue]: ['#b0e4ff', '#3c90e0', '#24508a', [80, 170, 255]],
};
function drawCrystal(ctx: CanvasRenderingContext2D, b: FieldBoard, ox: number, oy: number, nowMs: number): void {
  const s = b.state as unknown as CrystalSwitchState, p = b.prev as unknown as CrystalSwitchState;
  const f = fillOf(ctx);
  // cột đổi trạng thái trượt lên / xuống trong lúc người đi tới quả cầu
  const k = s.up !== p.up ? clamp((nowMs - b.movedAt - b.moveMs * 0.6) / 260, 0, 1) : 1;
  const ex = ox + (s.exit % s.w) * TILE, ey = oy + Math.floor(s.exit / s.w) * TILE;
  f('#0d0b12', ex + 1, ey + 1, 30, 30); f('#c8923c', ex + 2, ey + 2, 28, 28); f('#ffe7a8', ex + 2, ey + 2, 28, 2);
  glowPad(ctx, ex, ey, [255, 220, 120], s.player === s.exit, nowMs);
  const solids: { y: number; draw: () => void }[] = [];
  s.cell.forEach((cell, c) => {
    const x = ox + (c % s.w) * TILE, y = oy + Math.floor(c / s.w) * TILE;
    if (cell === CRYSTAL.rock) { solids.push({ y, draw: () => stoneBlock(ctx, x, y, 8, '#7d7588', '#5a5264', '#3b3542') }); return; }
    if (cell === CRYSTAL.orb) {
      // quả cầu mang màu của cột đang dựng
      const rgb = PILLAR[s.up === 0 ? CRYSTAL.red : CRYSTAL.blue][3];
      const bob = reducedMotion() ? 0 : Math.round(Math.sin(nowMs / 520 + c) * 1.5);
      solids.push({ y: y + 0.3, draw: () => {
        f('#0d0b12', x + 9, y + 18, 14, 10); f('#5a5264', x + 10, y + 19, 12, 8); f('#7d7588', x + 10, y + 19, 12, 2);
        f('#0d0b12', x + 9, y + 3 + bob, 14, 14); f(`rgb(${rgb.join()})`, x + 10, y + 4 + bob, 12, 12); f('rgba(255,255,255,.8)', x + 12, y + 6 + bob, 4, 3);
        drawGlow(ctx, x + 16, y + 10 + bob, 22, rgb, 0.42);
      } });
      return;
    }
    const tone = PILLAR[cell];
    if (!tone) return;
    const raised = crystalRaised(s, c), was = crystalRaised(p, c);
    const up = raised === was ? (raised ? 1 : 0) : raised ? k : 1 - k;
    const tall = Math.round(4 + 16 * up);
    if (up < 0.08) {
      // cột đã hạ: ô phẳng có viền màu, đi qua được
      f(tone[2], x + 3, y + 3, 26, 26); f(tone[1], x + 5, y + 5, 22, 22); f('rgba(0,0,0,.35)', x + 7, y + 7, 18, 18);
      return;
    }
    solids.push({ y: y + 0.1, draw: () => {
      f('#0d0b12', x + 3, y + 4 - tall, 26, 26 + tall);
      f(tone[2], x + 4, y + 26 - tall, 24, tall + 2); f(tone[1], x + 4, y + 5 - tall, 24, 22); f(tone[0], x + 4, y + 5 - tall, 24, 2); f(tone[0], x + 4, y + 5 - tall, 2, 22);
      f('rgba(255,255,255,.55)', x + 9, y + 9 - tall, 3, 10);
      if (up > 0.9) drawGlow(ctx, x + 16, y + 12 - tall, 20, tone[3], 0.22);
    } });
  });
  solids.sort((u, v) => u.y - v.y);
  for (const it of solids) it.draw();
}

function drawPlates(ctx: CanvasRenderingContext2D, b: FieldBoard, theme: Theme, ox: number, oy: number, nowMs: number): void {
  const s = b.state as unknown as PressurePlatesState;
  const f = fillOf(ctx);
  const rgb = themeRgb(theme);
  const k = clamp((nowMs - b.movedAt) / Math.max(b.moveMs, 260), 0, 1);
  const prev = b.prev as unknown as PressurePlatesState;
  const left = s.need.reduce((n, v, c) => n + (c !== s.exit ? v : 0), 0);
  s.base.forEach((base, c) => {
    const x = ox + (c % s.w) * TILE, y = oy + Math.floor(c / s.w) * TILE;
    if (!base && c !== s.exit && c !== s.player) { f('#17131d', x, y, TILE, TILE); f('#0d0b12', x + 2, y + 2, 28, 28); return; }
    if (c === s.exit) {
      const open = left <= 0;
      f('#0d0b12', x + 1, y + 1, 30, 30); f(open ? '#c8923c' : '#4a4354', x + 2, y + 2, 28, 28);
      glowPad(ctx, x, y, open ? [255, 220, 120] : [120, 110, 136], open, nowMs);
      return;
    }
    const need = s.need[c];
    const up = need > 0 ? 1 : prev.need[c] > 0 ? 1 - k : 0;
    const lift = Math.round(5 * up);
    f('#0d0b12', x + 1, y + 1 - lift, 30, 30 + lift);
    if (up <= 0.05) { f('#221d29', x + 2, y + 2, 28, 28); f('#191520', x + 5, y + 5, 22, 22); return; }
    f('#3b3542', x + 2, y + 28 - lift, 28, 2 + lift); f(need > 1 ? '#8a6f9a' : '#7a7290', x + 2, y + 2 - lift, 28, 27); f(need > 1 ? '#b79ac8' : '#a29aba', x + 2, y + 2 - lift, 28, 2);
    const c1 = `rgb(${rgb.join()})`;
    if (need > 1) { f('#0d0b12', x + 8, y + 12 - lift, 6, 6); f('#0d0b12', x + 18, y + 12 - lift, 6, 6); f(c1, x + 9, y + 13 - lift, 4, 4); f(c1, x + 19, y + 13 - lift, 4, 4); } else { f('#0d0b12', x + 13, y + 12 - lift, 6, 6); f(c1, x + 14, y + 13 - lift, 4, 4); }
  });
}

/** Hiệu ứng của nước vừa đi: bệ sụt, khối vào chỗ, nhặt tinh thể, va tường. */
function drawTouches(ctx: CanvasRenderingContext2D, b: FieldBoard, ox: number, oy: number, nowMs: number): void {
  const { w, player } = b.state as unknown as Size;
  const at = (c: number): [number, number] => [ox + (c % w) * TILE + 16, oy + Math.floor(c / w) * TILE + 24];
  const fx = (name: string, c: number, t: number) => { const [x, y] = at(c); if (t >= 0) drawPixelFx(ctx, `astral-world/${name}`, x, y, t, { loop: false }); };
  const bump = nowMs - b.bumpAt, t = nowMs - b.movedAt;
  if (bump < 1000 && b.bumpAt > b.movedAt) fx('puzzle-wrong', player, bump);
  if (t > 1200 || b.prev === b.state) return;
  if (b.kind === 'push_blocks') {
    const s = b.state as unknown as PushBlocksState, p = b.prev as unknown as PushBlocksState;
    const came = s.blocks.find((c) => !p.blocks.includes(c));
    if (came !== undefined) fx(s.goals.includes(came) ? 'plate-press' : 'puzzle-step', came, t - b.moveMs);
  } else if (b.kind === 'pressure_plates') {
    const s = b.state as unknown as PressurePlatesState, p = b.prev as unknown as PressurePlatesState;
    s.need.forEach((n, c) => { if (n < p.need[c]) fx('plate-press', c, t - b.moveMs * 0.5); });
  } else if (b.kind === 'crystal_switch') {
    const s = b.state as unknown as CrystalSwitchState, p = b.prev as unknown as CrystalSwitchState;
    if (s.up !== p.up) fx('plate-press', s.player, t - b.moveMs * 0.6);
  } else if (b.kind === 'ice_slide') {
    const s = b.state as unknown as IceSlideState, p = b.prev as unknown as IceSlideState;
    s.runes.forEach((c, i) => { if (s.got & (1 << i) && !(p.got & (1 << i))) fx('puzzle-step', c, t - b.moveMs * 0.7); });
  }
}

function drawWalker(ctx: CanvasRenderingContext2D, b: FieldBoard, ox: number, oy: number, nowMs: number, sheet: UnitSheet | undefined): void {
  const s = b.state as unknown as Size, p = b.prev as unknown as Size;
  const k = clamp((nowMs - b.movedAt) / b.moveMs, 0, 1);
  const bump = nowMs - b.bumpAt;
  const push = bump < 140 && !reducedMotion() ? Math.sin((bump / 140) * Math.PI) * 3 : 0;
  const dx = [0, 1, 0, -1][b.bumpDir], dy = [-1, 0, 1, 0][b.bumpDir];
  const tx = lerp(p.player % s.w, s.player % s.w, k), ty = lerp(Math.floor(p.player / s.w), Math.floor(s.player / s.w), k);
  const fx = Math.round(ox + tx * TILE + 16 + dx * push), fy = Math.round(oy + ty * TILE + 25 + dy * push);
  drawShadow(ctx, fx, fy + 1, 26);
  if (!sheet) {
    const f = fillOf(ctx);
    f('#1a1418', fx - 8, fy - 32, 16, 33); f('#5f7fb0', fx - 7, fy - 22, 14, 20); f('#1a1418', fx - 7, fy - 40, 14, 18); f('#e9c39c', fx - 5, fy - 34, 10, 9); f('#5f7fb0', fx - 6, fy - 39, 12, 6);
    return;
  }
  const gait = k < 1 && b.kind !== 'ice_slide' ? 'walk' : 'idle';
  drawUnit(ctx, sheet, fx, fy, b.dir, gait, (k * 0.5 + (tx + ty) * 0.5) % 1, nowMs, { still: b.kind === 'ice_slide' && k < 1 });
}
