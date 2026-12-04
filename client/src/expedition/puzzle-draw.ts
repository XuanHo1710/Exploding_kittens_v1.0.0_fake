/**
 * Vẽ mặt bàn của từng câu đố lên canvas, và cho biết các chỗ bấm được.
 * Chỉ dùng hình chữ nhật và nét thẳng nên luôn sắc như pixel. Không có gì nháy quá 3 lần mỗi giây.
 */
import {
  DX, DY, NOTE_NAMES_VI, RUNE_NAMES_VI, TANK_NAMES_VI, balanceMove, poweredCells, spin, starDegrees, torques, traceBeams,
  type BalanceWeightsState, type ConstellationState, type EchoMelodyState, type LightBeamState, type LightsOutState, type AnyPuzzleKind, type PuzzleState,
  type RotatingPathState, type RuneMemoryState, type WaterValvesState, type WindChannelsState,
} from '../../../shared/src';
import { clamp, hash, lerp, type Theme } from './overworld-core';
import { drawGlow } from './overworld-light';
import { fillOf, themeRgb } from './overworld-places';
import { drawText } from './overworld-sprites';
import { drawSolvedBurst } from './overworld-areas';
import { drawPixelFx } from './pixelfx-core';
import { TRIAL_PAINT, trialHotspots } from './puzzle-draw-trial';

/** Cỡ mặt bàn (px lô-gic). */
export const BOARD_W = 480;
export const BOARD_H = 304;

type Rgb = readonly [number, number, number];
export interface Hotspot {
  id: string;
  x: number; y: number; w: number; h: number;
  /** nước đi khi chọn; -1 = thao tác riêng của bảng (xem `act`) */
  move: number;
  act?: 'replay' | 'weight' | 'hook';
  index?: number;
  labelVi: string;
}
export interface PuzzleView {
  ctx: CanvasRenderingContext2D;
  theme: Theme;
  nowMs: number;
  state: PuzzleState;
  prev: PuzzleState;
  movedAt: number;
  lastMove: number;
  /** id chỗ bấm đang chọn */
  cursor: string;
  hint: readonly number[];
  hintMoves: readonly number[];
  badAt: number;
  solvedAt: number;
  /** mốc bắt đầu chiếu dãy ký tự cổ */
  showAt: number;
  /** quả nặng đang cầm (cân thăng bằng) */
  held: number;
  calm: boolean;
}

export const BEAM_RGB: readonly Rgb[] = [[255, 207, 92], [111, 214, 255], [255, 143, 179]];
const css = (c: Rgb, a = 1): string => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))];
const INK = '#0d0b12';

// ------------------------------------------------------------------ khung chung

function backdrop(v: PuzzleView): void {
  const { ctx, theme } = v;
  const f = fillOf(ctx);
  const rgb = themeRgb(theme);
  f('#16121c', 0, 0, BOARD_W, BOARD_H);
  // gạch đá nền
  for (let y = 0; y < BOARD_H; y += 16) {
    for (let x = (y / 16) % 2 ? -16 : 0; x < BOARD_W; x += 32) {
      const n = hash(x * 0.31 + y * 1.7);
      f(`rgb(${24 + Math.round(n * 8)},${20 + Math.round(n * 7)},${30 + Math.round(n * 8)})`, x + 1, y + 1, 30, 14);
      f('rgba(255,255,255,.03)', x + 1, y + 1, 30, 1);
    }
  }
  for (const [x, y, w, h] of [[0, 0, BOARD_W, 4], [0, BOARD_H - 4, BOARD_W, 4], [0, 0, 4, BOARD_H], [BOARD_W - 4, 0, 4, BOARD_H]] as const) f('#0b0910', x, y, w, h);
  f(css(rgb, 0.4), 4, 4, BOARD_W - 8, 1); f(css(rgb, 0.4), 4, BOARD_H - 5, BOARD_W - 8, 1);
  for (const [x, y] of [[6, 6], [BOARD_W - 14, 6], [6, BOARD_H - 14], [BOARD_W - 14, BOARD_H - 14]] as const) { f('#0b0910', x, y, 8, 8); f(css(rgb, 0.8), x + 2, y + 2, 4, 4); }
}

/** Khung chọn: bốn góc vuông, nhịp chậm. */
export function drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, nowMs: number, color = '#fff3c4'): void {
  const f = fillOf(ctx);
  const g = Math.sin(nowMs / 260) > 0 ? 1 : 2;
  const L = Math.max(4, Math.min(8, Math.floor(Math.min(w, h) / 4)));
  for (const [px, py, sx, sy] of [[x - g, y - g, 1, 1], [x + w + g, y - g, -1, 1], [x - g, y + h + g, 1, -1], [x + w + g, y + h + g, -1, -1]] as const) {
    f(INK, px - (sx < 0 ? L + 1 : 1), py - (sy < 0 ? 3 : 1), L + 2, 4);
    f(INK, px - (sx < 0 ? 3 : 1), py - (sy < 0 ? L + 1 : 1), 4, L + 2);
    f(color, px - (sx < 0 ? L : 0), py - (sy < 0 ? 2 : 0), L, 2);
    f(color, px - (sx < 0 ? 2 : 0), py - (sy < 0 ? L : 0), 2, L);
  }
}
/** Ô được gợi ý: viền xanh nhịp chậm (dưới 1 lần mỗi giây). */
export function drawHintBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, nowMs: number): void {
  const a = 0.8 + 0.2 * Math.sin(nowMs / 420);
  const f = fillOf(ctx);
  const c = `rgba(126,255,190,${a.toFixed(2)})`;
  f(INK, x - 1, y - 1, w + 2, 1); f(INK, x - 1, y + h, w + 2, 1); f(INK, x - 1, y, 1, h); f(INK, x + w, y, 1, h);
  f(c, x, y, w, 2); f(c, x, y + h - 2, w, 2); f(c, x, y, 2, h); f(c, x + w - 2, y, 2, h);
  f(`rgba(126,255,190,${(a * 0.2).toFixed(2)})`, x, y, w, h);
}

interface Grid { cell: number; ox: number; oy: number }
function gridOf(w: number, h: number, max = 44, top = 16, bottom = 16): Grid {
  const cell = Math.min(max, Math.floor(Math.min((BOARD_W - 32) / w, (BOARD_H - top - bottom) / h)));
  return { cell, ox: Math.round((BOARD_W - cell * w) / 2), oy: Math.round(top + (BOARD_H - top - bottom - cell * h) / 2) };
}
const cellXY = (g: Grid, w: number, c: number): [number, number] => [g.ox + (c % w) * g.cell, g.oy + Math.floor(c / w) * g.cell];

function slab(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hi: string, mid: string, lo: string): void {
  const f = fillOf(ctx);
  f(INK, x, y, s, s); f(mid, x + 1, y + 1, s - 2, s - 2); f(hi, x + 1, y + 1, s - 2, 2); f(hi, x + 1, y + 1, 2, s - 2); f(lo, x + 1, y + s - 3, s - 2, 2); f(lo, x + s - 3, y + 1, 2, s - 2);
}
function rock(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number): void {
  const f = fillOf(ctx);
  f(INK, x + 2, y + 3, s - 4, s - 4); f('#57505f', x + 3, y + 4, s - 6, s - 7); f('#7d7588', x + 4, y + 4, s - 12, 3); f('#7d7588', x + 3, y + 5, 3, s - 14); f('#3b3542', x + 3, y + s - 6, s - 6, 3);
  f('#3b3542', x + 8 + Math.floor(hash(seed) * (s - 20)), y + 10, 1, 6);
}
function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, color: string): void {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / Math.max(1, width / 2)));
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(lerp(x0, x1, i / n) - width / 2), Math.round(lerp(y0, y1, i / n) - width / 2), width, width);
}

// ------------------------------------------------------------------ tia sáng

function drawBeamBoard(v: PuzzleView): void {
  const s = v.state as unknown as LightBeamState;
  const { ctx, nowMs } = v;
  const g = gridOf(s.w, s.h);
  const f = fillOf(ctx);
  const { lit, segments } = traceBeams(s);
  for (let c = 0; c < s.w * s.h; c++) {
    const [x, y] = cellXY(g, s.w, c);
    f((c % s.w + Math.floor(c / s.w)) % 2 ? '#262031' : '#221c2c', x, y, g.cell, g.cell);
    f('rgba(0,0,0,.35)', x, y + g.cell - 1, g.cell, 1); f('rgba(0,0,0,.35)', x + g.cell - 1, y, 1, g.cell);
    if (s.cell[c] === 1) slab(ctx, x, y, g.cell, '#6d6478', '#4d4657', '#332d3a');
  }
  const mid = g.cell / 2;
  for (const seg of segments) {
    const [x, y] = cellXY(g, s.w, seg.from);
    const color = BEAM_RGB[seg.color];
    const nx = (seg.from % s.w) + DX[seg.dir], ny = Math.floor(seg.from / s.w) + DY[seg.dir];
    const out = nx < 0 || ny < 0 || nx >= s.w || ny >= s.h;
    const next = out ? -1 : ny * s.w + nx;
    const len = out || s.cell[next] === 1 || s.cell[next] === 5 ? mid : g.cell;
    const x0 = x + mid, y0 = y + mid, x1 = x0 + DX[seg.dir] * len, y1 = y0 + DY[seg.dir] * len;
    line(ctx, x0, y0, x1, y1, 6, css(color, 0.22));
    line(ctx, x0, y0, x1, y1, 3, css(color, 0.95));
    const k = v.calm ? 0.5 : (nowMs / 420 + hash(seg.color)) % 1;
    f('#ffffff', lerp(x0, x1, k) - 1, lerp(y0, y1, k) - 1, 3, 3);
  }
  s.emit.forEach((e) => {
    const [x, y] = cellXY(g, s.w, e.cell);
    slab(ctx, x + 2, y + 2, g.cell - 4, '#a08a5c', '#6d5a3a', '#463823');
    const color = BEAM_RGB[e.color];
    f(css(color), x + mid - 5, y + mid - 5, 10, 10); f('#fff', x + mid - 2, y + mid - 2, 4, 4);
    f(css(color), x + mid - 3 + DX[e.dir] * 9, y + mid - 3 + DY[e.dir] * 9, 6, 6);
    drawGlow(ctx, x + mid, y + mid, 24, color, 0.4);
  });
  s.gems.forEach((gem, i) => {
    const [x, y] = cellXY(g, s.w, gem.cell);
    const on = lit.includes(i), color = BEAM_RGB[gem.color];
    const cx = x + mid, cy = y + mid, r = Math.round(g.cell * 0.3);
    for (let dy = -r; dy <= r; dy += 2) { const half = r - Math.abs(dy); f(INK, cx - half - 2, cy + dy - 1, half * 2 + 4, 4); }
    for (let dy = -r; dy <= r; dy += 2) { const half = r - Math.abs(dy); f(on ? css(color) : css(mix(color, [40, 36, 48], 0.68)), cx - half, cy + dy, half * 2, 2); }
    f(on ? '#fff' : css(color, 0.5), cx - r / 2, cy - r / 2, 3, 3);
    if (on) drawGlow(ctx, cx, cy, 30, color, 0.5 + 0.1 * Math.sin(nowMs / 500));
  });
  for (let c = 0; c < s.cell.length; c++) {
    if (s.cell[c] !== 2) continue;
    const [x, y] = cellXY(g, s.w, c);
    const r = Math.round(g.cell * 0.34);
    for (let dy = -r; dy <= r; dy += 2) { const half = Math.round((dy + r) / 2); f(INK, x + mid - half - 2, y + mid + dy - 1, half * 2 + 4, 4); }
    for (let dy = -r; dy <= r; dy += 2) { const half = Math.round((dy + r) / 2); f('rgba(214,236,255,.85)', x + mid - half, y + mid + dy, half * 2, 2); }
    f('#fff', x + mid - 1, y + mid - r + 3, 2, r);
  }
  s.mirrors.forEach((c, i) => {
    const [x, y] = cellXY(g, s.w, c);
    const turned = v.lastMove === i ? clamp((nowMs - v.movedAt) / 130, 0, 1) : 1;
    f('rgba(0,0,0,.3)', x + 3, y + 3, g.cell - 6, g.cell - 6);
    const a = (s.rot[i] ? 1 : -1) * (Math.PI / 4) * (2 * turned - 1) + (turned < 1 ? 0 : 0);
    const ang = turned < 1 ? lerp(s.rot[i] ? -Math.PI / 4 : Math.PI / 4, s.rot[i] ? Math.PI / 4 : -Math.PI / 4, turned) : a;
    const r = g.cell * 0.38, dx = Math.cos(ang) * r, dy = Math.sin(ang) * r;
    line(ctx, x + mid - dx, y + mid - dy, x + mid + dx, y + mid + dy, 7, INK);
    line(ctx, x + mid - dx, y + mid - dy, x + mid + dx, y + mid + dy, 4, '#9fb6c8');
    line(ctx, x + mid - dx, y + mid - dy - 1, x + mid + dx, y + mid + dy - 1, 2, '#eefaff');
    f(INK, x + mid - 3, y + mid - 3, 6, 6); f('#d0a85a', x + mid - 2, y + mid - 2, 4, 4);
  });
  for (const c of v.hint) { const [x, y] = cellXY(g, s.w, c); drawHintBox(ctx, x, y, g.cell, g.cell, nowMs); }
}

// ------------------------------------------------------------------ bàn đèn

function drawLampBoard(v: PuzzleView): void {
  const s = v.state as unknown as LightsOutState, p = v.prev as unknown as LightsOutState;
  const { ctx, nowMs } = v;
  const g = gridOf(s.w, s.h, 54);
  const f = fillOf(ctx);
  const rgb = themeRgb(v.theme);
  const k = clamp((nowMs - v.movedAt) / 160, 0, 1);
  s.v.forEach((val, c) => {
    const [x, y] = cellXY(g, s.w, c);
    if (val < 0) return;
    slab(ctx, x + 2, y + 2, g.cell - 4, '#544c60', '#3a3444', '#27222f');
    const on = lerp(p.v[c] === 0 ? 1 : 0, val === 0 ? 1 : 0, k);
    const m = Math.round(g.cell * 0.24), q = g.cell - m * 2;
    f(INK, x + m - 1, y + m - 1, q + 2, q + 2);
    f(css(mix([44, 40, 54], mix(rgb, [255, 206, 96], 0.62), on)), x + m, y + m, q, q);
    f(css(mix([70, 64, 82], [255, 255, 240], on)), x + m + 2, y + m + 2, Math.max(3, q - 8), 3);
    if (on > 0.2) drawGlow(ctx, x + g.cell / 2, y + g.cell / 2, g.cell * 0.72, mix(rgb, [255, 200, 90], 0.6), 0.16 * on);
  });
  for (const c of v.hint) { const [x, y] = cellXY(g, s.w, c); drawHintBox(ctx, x + 1, y + 1, g.cell - 2, g.cell - 2, nowMs); }
}

// ------------------------------------------------------------------ ống xoay

function drawPipeBoard(v: PuzzleView): void {
  const s = v.state as unknown as RotatingPathState;
  const { ctx, nowMs } = v;
  const g = gridOf(s.w, s.h, 50);
  const f = fillOf(ctx);
  const on = poweredCells(s);
  const mid = g.cell / 2, pipe = Math.max(6, Math.round(g.cell * 0.24));
  s.mask.forEach((mask, c) => {
    const [x, y] = cellXY(g, s.w, c);
    f('#241e2d', x, y, g.cell, g.cell); f('#2f2839', x + 1, y + 1, g.cell - 2, 1); f('#17131d', x, y + g.cell - 1, g.cell, 1); f('#17131d', x + g.cell - 1, y, 1, g.cell);
    const hot = on[c] === 1;
    const turn = v.lastMove === c ? 1 - clamp((nowMs - v.movedAt) / 120, 0, 1) : 0;
    ctx.save();
    ctx.translate(x + mid, y + mid);
    if (turn > 0) ctx.rotate(-turn * Math.PI / 2);
    const arms = (w: number, color: string, pad: number) => {
      ctx.fillStyle = color;
      for (let d = 0; d < 4; d++) {
        if (!(mask & (1 << d))) continue;
        const len = mid - (d >= 0 ? 1 : 0);
        if (d === 0) ctx.fillRect(-w / 2, -len, w, len + pad); else if (d === 2) ctx.fillRect(-w / 2, -pad, w, len + pad);
        else if (d === 1) ctx.fillRect(-pad, -w / 2, len + pad, w); else ctx.fillRect(-len, -w / 2, len + pad, w);
      }
      ctx.fillRect(-w / 2, -w / 2, w, w);
    };
    arms(pipe + 4, INK, (pipe + 4) / 2);
    arms(pipe, hot ? '#c8642e' : '#6b6472', pipe / 2);
    arms(Math.max(2, pipe - 5), hot ? '#ffb648' : '#8d8596', 2);
    if (hot) arms(2, '#fff0b0', 1);
    ctx.restore();
    if (c === s.source) {
      const r = Math.round(g.cell * 0.3);
      f(INK, x + mid - r - 1, y + mid - r - 1, r * 2 + 2, r * 2 + 2); f('#7a3a22', x + mid - r, y + mid - r, r * 2, r * 2); f('#ff8a3d', x + mid - r + 3, y + mid - r + 3, r * 2 - 6, r * 2 - 6);
      f('#ffe08a', x + mid - 3, y + mid - 4 + (Math.floor(nowMs / 240) % 2), 6, 7);
      drawGlow(ctx, x + mid, y + mid, 26, [255, 150, 70], 0.4);
    } else if (s.lamps.includes(c)) {
      const r = Math.round(g.cell * 0.2);
      f(INK, x + mid - r - 2, y + mid - r - 2, r * 2 + 4, r * 2 + 4); f(hot ? '#fff3c4' : '#3d3746', x + mid - r, y + mid - r, r * 2, r * 2);
      f(hot ? '#fff' : '#5a5266', x + mid - r + 2, y + mid - r + 2, 3, 3);
      if (hot) drawGlow(ctx, x + mid, y + mid, 26, [255, 226, 140], 0.5);
    }
  });
  for (const c of v.hint) { const [x, y] = cellXY(g, s.w, c); drawHintBox(ctx, x, y, g.cell, g.cell, nowMs); }
}

// ------------------------------------------------------------------ chòm sao

function starGrid(s: ConstellationState): { step: number; ox: number; oy: number } {
  const step = Math.min(48, Math.floor(Math.min((BOARD_W - 72) / Math.max(1, s.w - 1), (BOARD_H - 72) / Math.max(1, s.h - 1))));
  return { step, ox: Math.round((BOARD_W - step * (s.w - 1)) / 2), oy: Math.round((BOARD_H - step * (s.h - 1)) / 2) };
}
const starXY = (g: { step: number; ox: number; oy: number }, st: { x: number; y: number }): [number, number] => [g.ox + st.x * g.step, g.oy + st.y * g.step];

/** Chỗ bấm của mỗi cặp sao: giữa vạch, né nhau khi hai vạch cắt đúng một điểm. */
function edgeSpots(s: ConstellationState): [number, number][] {
  const g = starGrid(s);
  const used: [number, number][] = [];
  return s.edges.map(([a, b]) => {
    const [x0, y0] = starXY(g, s.stars[a]), [x1, y1] = starXY(g, s.stars[b]);
    let best: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2], far = -1;
    for (const k of [0.5, 0.34, 0.66]) {
      const p: [number, number] = [lerp(x0, x1, k), lerp(y0, y1, k)];
      const d = used.length ? Math.min(...used.map(([ux, uy]) => Math.hypot(ux - p[0], uy - p[1]))) : 99;
      if (d > 20) { best = p; far = 99; break; }
      if (d > far) { best = p; far = d; }
    }
    used.push(best);
    return best;
  });
}

function drawStarBoard(v: PuzzleView): void {
  const s = v.state as unknown as ConstellationState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const g = starGrid(s);
  f('#0a0c1c', 14, 14, BOARD_W - 28, BOARD_H - 28);
  f('#0f1228', 14, 14, BOARD_W - 28, 60); f('#0c0f22', 14, 74, BOARD_W - 28, 70);
  for (let i = 0; i < 90; i++) {
    const a = 0.16 + 0.28 * (0.5 + 0.5 * Math.sin(nowMs / 900 + i * 2.3));
    f(`rgba(190,205,255,${a.toFixed(2)})`, 18 + hash(i * 3.3) * (BOARD_W - 38), 18 + hash(i * 7.9) * (BOARD_H - 38), i % 11 ? 1 : 2, i % 11 ? 1 : 2);
  }
  const deg = starDegrees(s);
  const spots = edgeSpots(s);
  s.edges.forEach(([a, b], k) => {
    const [x0, y0] = starXY(g, s.stars[a]), [x1, y1] = starXY(g, s.stars[b]);
    const n = s.n[k];
    const flat = y0 === y1;
    if (!n) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let d = 16; d < len - 14; d += 7) f('rgba(150,172,240,.55)', lerp(x0, x1, d / len), lerp(y0, y1, d / len), 2, 2);
      return;
    }
    const fresh = v.lastMove === k ? clamp((nowMs - v.movedAt) / 200, 0, 1) : 1;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : i ? 4 : -4;
      const ax = x0 + (flat ? 0 : off), ay = y0 + (flat ? off : 0);
      const bx = lerp(ax, x1 + (flat ? 0 : off), fresh), by = lerp(ay, y1 + (flat ? off : 0), fresh);
      line(ctx, ax, ay, bx, by, 5, 'rgba(120,170,255,.28)');
      line(ctx, ax, ay, bx, by, 2, '#dff0ff');
    }
  });
  s.stars.forEach((st, i) => {
    const [x, y] = starXY(g, st);
    const full = deg[i] === st.need, over = deg[i] > st.need;
    const color: Rgb = over ? [255, 110, 96] : full ? [150, 255, 190] : [255, 224, 140];
    drawGlow(ctx, x, y, 24, color, full ? 0.45 : 0.28 + 0.08 * Math.sin(nowMs / 700 + i));
    for (const [w, h] of [[26, 8], [20, 16], [16, 20], [8, 26]] as const) f(INK, x - w / 2, y - h / 2, w, h);
    for (const [w, h] of [[22, 6], [16, 14], [12, 18], [6, 22]] as const) f(css(mix(color, [30, 30, 60], full ? 0.15 : 0.35)), x - w / 2, y - h / 2, w, h);
    drawText(ctx, String(st.need), x + 1, y, over ? '#ffd9d0' : '#fffdf0', 13);
  });
  for (const i of v.hint) { const [x, y] = starXY(g, s.stars[i]); drawHintBox(ctx, x - 17, y - 17, 34, 34, nowMs); }
  for (const m of v.hintMoves) { const p = spots[m]; if (p) drawHintBox(ctx, Math.round(p[0]) - 10, Math.round(p[1]) - 10, 20, 20, nowMs); }
}

// ------------------------------------------------------------------ ký tự cổ

const RUNES: readonly (readonly string[])[] = [
  ['...1...', '..11...', '..111..', '.1111..', '.11.11.', '.11.11.', '..111..'],
  ['...1...', '..1.1..', '.1...1.', '1..1..1', '1.1.1.1', '.1...1.', '..111..'],
  ['.....11', '...1111', '..11.11', '.11.11.', '.11111.', '.1.11..', '1......'],
  ['...1...', '...1...', '.11111.', '..111..', '.11111.', '.1...1.', '1.....1'],
  ['..111..', '.1...1.', '1.....1', '1..1..1', '1.....1', '.1...1.', '1111111'],
  ['.111...', '....1..', '1111...', '.......', '111111.', '......1', '..1111.'],
  ['..1111.', '.111...', '111....', '111....', '111....', '.111...', '..1111.'],
  ['.......', '.11111.', '1.....1', '1.111.1', '1.....1', '.11111.', '.......'],
];
export const RUNE_RGB: readonly Rgb[] = [[255, 138, 76], [106, 200, 255], [142, 232, 110], [255, 226, 110], [200, 176, 150], [170, 240, 230], [196, 170, 255], [255, 150, 200]];
export function drawRune(ctx: CanvasRenderingContext2D, rune: number, cx: number, cy: number, scale: number, color: string): void {
  ctx.fillStyle = color;
  RUNES[rune]?.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '1') ctx.fillRect(Math.round(cx + (x - 3.5) * scale), Math.round(cy + (y - 3.5) * scale), scale, scale); }));
}
export const RUNE_STEP_MS = 720;
/** Đang chiếu tới ký tự thứ mấy; -1 = chiếu xong, tới lượt bấm. */
export function runeShowing(s: RuneMemoryState, sinceMs: number): number {
  const i = Math.floor((sinceMs - 500) / RUNE_STEP_MS);
  return sinceMs < 500 ? 0 : i < s.show.length ? i : -1;
}
function runeButtons(s: RuneMemoryState): { x: number; y: number; size: number }[] {
  const size = 46, gap = 8, per = s.kinds <= 6 ? s.kinds : 4;
  const rows = Math.ceil(s.kinds / per);
  return Array.from({ length: s.kinds }, (_, i) => {
    const row = Math.floor(i / per), n = Math.min(per, s.kinds - row * per);
    return { x: Math.round(BOARD_W / 2 - (n * (size + gap) - gap) / 2 + (i % per) * (size + gap)), y: BOARD_H - 18 - (rows - row) * (size + gap) + gap - 10, size };
  });
}
function drawRuneBoard(v: PuzzleView): void {
  const s = v.state as unknown as RuneMemoryState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const at = runeShowing(s, nowMs - v.showAt);
  const cx = BOARD_W / 2, cy = 92;
  // phiến đá chiếu
  f(INK, cx - 56, cy - 62, 112, 118); f('#4a4354', cx - 54, cy - 60, 108, 114); f('#6d6478', cx - 54, cy - 60, 108, 3); f('#6d6478', cx - 54, cy - 60, 3, 114); f('#2c2733', cx - 54, cy + 50, 108, 4); f('#1a161f', cx - 44, cy - 50, 88, 94);
  if (at >= 0) {
    const t = nowMs - v.showAt - 500 - at * RUNE_STEP_MS;
    const a = nowMs - v.showAt < 500 ? 0 : clamp(Math.min(t / 120, (RUNE_STEP_MS - 90 - t) / 140), 0, 1);
    const rgb = RUNE_RGB[s.show[at]];
    if (a > 0) {
      drawGlow(ctx, cx, cy - 4, 56, rgb, 0.5 * a);
      ctx.globalAlpha = a;
      drawRune(ctx, s.show[at], cx, cy - 4, 9, css(rgb));
      ctx.globalAlpha = 1;
    }
    s.show.forEach((_, i) => f(i < at ? '#d8c69a' : i === at ? '#fff3c4' : '#4b4455', cx - s.show.length * 6 + i * 12 + 2, cy + 64, 8, 4));
    drawText(ctx, 'Nhìn kỹ dãy ký tự', cx, 24, '#fff1cf', 12);
  } else {
    s.want.forEach((_, i) => {
      const done = i < s.pos;
      const x = cx - s.want.length * 10 + i * 20 + 10;
      f(INK, x - 9, cy - 12, 18, 18); f(done ? '#6fa06c' : '#332d3a', x - 8, cy - 11, 16, 16);
      if (done) drawRune(ctx, s.want[i], x, cy - 3, 2, '#e9ffe0');
    });
    drawText(ctx, 'Đến lượt bạn', cx, 24, '#bdf0a8', 12);
    if (s.miss > 0 && s.pos === 0) drawText(ctx, 'Sai rồi, đây là dãy mới', cx, cy + 32, '#ffb08c', 10);
  }
  for (let i = 0; i < s.rounds; i++) { f(INK, 24 + i * 18, 22, 14, 14); f(i < s.round ? '#ffe08a' : '#3a3443', 26 + i * 18, 24, 10, 10); }
  runeButtons(s).forEach((b, i) => {
    const rgb = RUNE_RGB[i];
    const pressed = v.lastMove === i && nowMs - v.movedAt < 160;
    slab(ctx, b.x, b.y + (pressed ? 2 : 0), b.size, at >= 0 ? '#3c3646' : '#6d6478', at >= 0 ? '#2b2633' : '#453e50', '#241f2b');
    drawRune(ctx, i, b.x + b.size / 2, b.y + b.size / 2 + (pressed ? 2 : 0), 4, css(at >= 0 ? mix(rgb, [50, 46, 60], 0.6) : rgb));
    if (v.hint.includes(i)) drawHintBox(ctx, b.x, b.y, b.size, b.size, nowMs);
  });
}

// ------------------------------------------------------------------ tiếng vọng

export const NOTE_RGB: readonly Rgb[] = [[255, 120, 104], [255, 178, 92], [255, 232, 120], [146, 226, 120], [110, 208, 236], [130, 150, 255], [224, 140, 240]];
function noteButtons(s: EchoMelodyState): { x: number; y: number; w: number; h: number }[] {
  const w = 34, gap = 6, left = 24;
  return Array.from({ length: s.notes }, (_, i) => ({ x: left + i * (w + gap), y: 190 - i * 5, w, h: 74 + i * 5 }));
}
function drawEchoBoard(v: PuzzleView): void {
  const s = v.state as unknown as EchoMelodyState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  // ô xếp nốt
  for (let i = 0; i < s.len; i++) {
    const x = 34 + i * 52, y = 62;
    f(INK, x, y, 44, 44); f('#2b2534', x + 2, y + 2, 40, 40); f('#423a50', x + 2, y + 2, 40, 2);
    const n = s.guess[i];
    if (n !== undefined) { const c = NOTE_RGB[n]; f(css(c), x + 8, y + 8, 28, 28); f('rgba(255,255,255,.5)', x + 8, y + 8, 28, 4); drawText(ctx, NOTE_NAMES_VI[n], x + 22, y + 22, '#1a1320', 11); } else f('#3a3346', x + 18, y + 20, 8, 4);
  }
  drawText(ctx, 'Xếp nốt rồi gảy thử', 34 + s.len * 26 - 4, 40, '#fff1cf', 12);
  // thanh ngân
  noteButtons(s).forEach((b, i) => {
    const c = NOTE_RGB[i];
    const hit = v.lastMove === i ? clamp(1 - (nowMs - v.movedAt) / 320, 0, 1) : 0;
    const sway = v.calm ? 0 : Math.round(Math.sin(nowMs / 30) * hit * 2);
    f(INK, b.x - 1 + sway, b.y - 1, b.w + 2, b.h + 2); f(css(mix(c, [50, 40, 60], 0.35)), b.x + sway, b.y, b.w, b.h); f(css(c), b.x + sway, b.y, b.w, 6); f('rgba(255,255,255,.35)', b.x + 3 + sway, b.y + 8, 3, b.h - 14);
    drawText(ctx, NOTE_NAMES_VI[i], b.x + b.w / 2, b.y + b.h - 12, '#fff', 10);
    if (hit > 0) drawGlow(ctx, b.x + b.w / 2, b.y + b.h / 2, 40, c, 0.5 * hit);
    if (v.hint.includes(i)) drawHintBox(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, nowMs);
  });
  // hai nút
  for (const h of hotspots('echo_melody', v.state)) {
    if (h.move < s.notes) continue;
    const ready = h.move === s.notes ? s.guess.length > 0 : s.guess.length === s.len;
    f(INK, h.x, h.y, h.w, h.h); f(ready ? '#6d5a3a' : '#2f2937', h.x + 2, h.y + 2, h.w - 4, h.h - 4); f(ready ? '#b89a5e' : '#3d3646', h.x + 2, h.y + 2, h.w - 4, 2);
    drawText(ctx, h.labelVi, h.x + h.w / 2, h.y + h.h / 2, ready ? '#fff1cf' : '#857c90', 10);
  }
  // sổ tiếng vọng
  f(INK, 326, 18, 138, BOARD_H - 36); f('#1d1826', 328, 20, 134, BOARD_H - 40);
  drawText(ctx, 'Vách đá đáp lại', 395, 32, '#d7c6a0', 10);
  s.log.slice(-9).forEach((row, i) => {
    const y = 48 + i * 25;
    row.g.forEach((n, k) => { f(css(NOTE_RGB[n]), 334 + k * 13, y, 11, 16); f('rgba(0,0,0,.3)', 334 + k * 13, y + 13, 11, 3); });
    for (let k = 0; k < s.len; k++) {
      const x = 334 + s.len * 13 + 6 + k * 10;
      f(INK, x - 1, y + 3, 9, 9);
      f(k < row.exact ? '#ffd257' : k < row.exact + row.near ? '#f4f0ff' : '#3a3446', x, y + 4, 7, 7);
    }
  });
  f('#ffd257', 334, BOARD_H - 40, 7, 7); drawText(ctx, 'đúng chỗ', 368, BOARD_H - 37, '#d7c6a0', 9);
  f('#f4f0ff', 398, BOARD_H - 40, 7, 7); drawText(ctx, 'sai chỗ', 430, BOARD_H - 37, '#d7c6a0', 9);
}

// ------------------------------------------------------------------ van nước

function tankRects(s: WaterValvesState): { x: number; y: number; w: number; h: number; unit: number }[] {
  const unit = Math.floor(150 / Math.max(...s.cap));
  const w = 54, gap = Math.min(40, Math.floor((BOARD_W - 60 - s.cap.length * w) / Math.max(1, s.cap.length - 1)));
  const total = s.cap.length * w + (s.cap.length - 1) * gap;
  return s.cap.map((c, i) => ({ x: Math.round((BOARD_W - total) / 2) + i * (w + gap), y: 190 - c * unit, w, h: c * unit, unit }));
}
function drawWaterBoard(v: PuzzleView): void {
  const s = v.state as unknown as WaterValvesState, p = v.prev as unknown as WaterValvesState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const k = clamp((nowMs - v.movedAt) / 420, 0, 1);
  const e = 1 - (1 - k) ** 2;
  tankRects(s).forEach((t, i) => {
    const vol = lerp(p.vol[i], s.vol[i], e);
    f(INK, t.x - 4, t.y - 4, t.w + 8, t.h + 8); f('#4d5560', t.x - 3, t.y - 3, 3, t.h + 6); f('#4d5560', t.x + t.w, t.y - 3, 3, t.h + 6); f('#4d5560', t.x - 3, t.y + t.h, t.w + 6, 3); f('#12202c', t.x, t.y, t.w, t.h);
    const wh = Math.round(vol * t.unit);
    if (wh > 0) {
      f('#2f86c4', t.x, t.y + t.h - wh, t.w, wh); f('#58b8ea', t.x, t.y + t.h - wh, 6, wh);
      const wave = v.calm ? 0 : Math.round(Math.sin(nowMs / 300 + i) * 1);
      f('#c4efff', t.x, t.y + t.h - wh + wave, t.w, 2);
    }
    for (let u = 1; u < s.cap[i]; u++) f('rgba(255,255,255,.22)', t.x + t.w - 9, t.y + t.h - u * t.unit, 8, 1);
    if (s.goal[i] >= 0) {
      const gy = t.y + t.h - s.goal[i] * t.unit;
      const ok = s.vol[i] === s.goal[i];
      const c = ok ? '#9ff0a8' : '#ffd257';
      for (let x = 0; x < t.w; x += 8) f(c, t.x + x, gy - 1, 5, 2);
      f(INK, t.x - 13, gy - 5, 9, 10); f(c, t.x - 12, gy - 4, 6, 8); f(c, t.x - 7, gy - 2, 3, 4);
    }
    drawText(ctx, `${TANK_NAMES_VI[i]}`, t.x + t.w / 2, t.y - 14, '#fff1cf', 12);
    drawText(ctx, `${s.vol[i]}/${s.cap[i]}${s.goal[i] >= 0 ? ` → ${s.goal[i]}` : ''}`, t.x + t.w / 2, 203, s.goal[i] >= 0 && s.vol[i] === s.goal[i] ? '#9ff0a8' : '#d7c6a0', 10);
    if (v.hint.includes(i)) drawHintBox(ctx, t.x - 4, t.y - 4, t.w + 8, t.h + 8, nowMs);
  });
  for (const h of hotspots('water_valves', v.state)) {
    const [a, b] = s.pipes[h.move];
    const able = s.vol[a] > 0 && s.vol[b] < s.cap[b];
    f(INK, h.x, h.y, h.w, h.h); f(able ? '#37506a' : '#272430', h.x + 2, h.y + 2, h.w - 4, h.h - 4); f(able ? '#5f86a8' : '#34303d', h.x + 2, h.y + 2, h.w - 4, 2);
    drawText(ctx, h.labelVi, h.x + h.w / 2, h.y + h.h / 2, able ? '#eaf6ff' : '#7b7486', 11);
    if (v.hintMoves.includes(h.move)) drawHintBox(ctx, h.x, h.y, h.w, h.h, nowMs);
  }
}

// ------------------------------------------------------------------ cân thăng bằng

function hookXY(s: BalanceWeightsState, h: number, tilt: readonly number[]): [number, number] {
  const { beam, arm } = s.hooks[h];
  const maxArm = Math.max(...s.hooks.map((q) => Math.abs(q.arm)));
  const step = Math.floor(190 / maxArm);
  const by = s.beams === 1 ? 92 : 56 + beam * 104;
  return [BOARD_W / 2 + arm * step, Math.round(by + arm * step * tilt[beam])];
}
function tiltOf(v: PuzzleView): number[] {
  const s = v.state as unknown as BalanceWeightsState, p = v.prev as unknown as BalanceWeightsState;
  const a = torques(p), b = torques(s);
  const k = clamp((v.nowMs - v.movedAt) / 360, 0, 1), e = 1 - (1 - k) ** 2;
  return b.map((t, i) => clamp(lerp(a[i], t, e) * 0.006, -0.12, 0.12));
}
function trayXY(s: BalanceWeightsState, i: number): [number, number] {
  const gap = Math.min(54, Math.floor((BOARD_W - 60) / s.weights.length));
  return [Math.round(BOARD_W / 2 - ((s.weights.length - 1) * gap) / 2 + i * gap), BOARD_H - 34];
}
function drawWeight(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, welded: boolean, held: boolean): void {
  const f = fillOf(ctx);
  const w = 20 + Math.min(8, n), h = 18 + Math.min(6, n);
  f(INK, x - 3, y - 4, 6, 6); f('#b8b0c0', x - 1, y - 3, 2, 5);
  f(INK, x - w / 2 - 1, y + 1, w + 2, h + 2); f(welded ? '#5a5462' : held ? '#e0a94a' : '#a5702f', x - w / 2, y + 2, w, h); f(welded ? '#777080' : held ? '#ffd98a' : '#d29a4e', x - w / 2, y + 2, w, 3); f('rgba(0,0,0,.3)', x - w / 2, y + h - 1, w, 3);
  drawText(ctx, String(n), x, y + 3 + h / 2, '#fff8e6', 12);
}
function drawBalanceBoard(v: PuzzleView): void {
  const s = v.state as unknown as BalanceWeightsState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const tilt = tiltOf(v);
  const sums = torques(s);
  for (let b = 0; b < s.beams; b++) {
    const mine = s.hooks.map((h, i) => ({ h, i })).filter(({ h }) => h.beam === b);
    const [lx, ly] = hookXY(s, mine[0].i, tilt), [rx, ry] = hookXY(s, mine[mine.length - 1].i, tilt);
    const cy = s.beams === 1 ? 92 : 56 + b * 104;
    f(INK, BOARD_W / 2 - 5, cy - 22, 10, 22); f('#7d7588', BOARD_W / 2 - 3, cy - 20, 6, 20);
    line(ctx, lx - 10, ly, rx + 10, ry, 9, INK);
    line(ctx, lx - 10, ly, rx + 10, ry, 5, sums[b] === 0 && s.place.every((h) => h >= 0) ? '#9ff0a8' : '#b89a5e');
    f(INK, BOARD_W / 2 - 6, cy - 6, 12, 12); f('#ffe08a', BOARD_W / 2 - 4, cy - 4, 8, 8);
    const left = mine.filter(({ h }) => h.arm < 0), right = mine.filter(({ h }) => h.arm > 0);
    const pull = (side: typeof mine) => side.reduce((sum, { h, i }) => {
      const w = s.place.indexOf(i), weld = s.fixed.find((q) => q.hook === i);
      return sum + Math.abs(h.arm) * ((w >= 0 ? s.weights[w] : 0) + (weld?.w ?? 0));
    }, 0);
    drawText(ctx, `${pull(left)}`, 30, cy - 24, '#ffd98a', 13);
    drawText(ctx, `${pull(right)}`, BOARD_W - 30, cy - 24, '#ffd98a', 13);
    for (const { h, i } of mine) {
      const [x, y] = hookXY(s, i, tilt);
      f(INK, x - 2, y + 3, 4, 12); f('#9a92a6', x - 1, y + 3, 2, 12);
      drawText(ctx, String(Math.abs(h.arm)), x, y - 12, '#c9bfa8', 10);
      const w = s.place.indexOf(i), weld = s.fixed.find((q) => q.hook === i);
      if (weld) drawWeight(ctx, x, y + 16, weld.w, true, false);
      else if (w >= 0) drawWeight(ctx, x, y + 16, s.weights[w], false, v.held === w);
      else { f(INK, x - 5, y + 15, 10, 6); f('#6d6478', x - 4, y + 16, 8, 4); }
    }
  }
  f(INK, 16, BOARD_H - 46, BOARD_W - 32, 34); f('#2a2432', 18, BOARD_H - 44, BOARD_W - 36, 30);
  s.weights.forEach((n, i) => {
    const [x, y] = trayXY(s, i);
    if (s.place[i] < 0) drawWeight(ctx, x, y - 10, n, false, v.held === i);
    else drawText(ctx, '·', x, y, '#6d6478', 12);
  });
  for (const h of v.hint) { if (h < s.hooks.length) { const [x, y] = hookXY(s, h, tilt); drawHintBox(ctx, x - 15, y - 4, 30, 34, nowMs); } }
}

// ------------------------------------------------------------------ kênh gió

const SEED_RGB: readonly Rgb[] = [[255, 190, 90], [120, 220, 255], [255, 140, 190]];
function drawWindBoard(v: PuzzleView): void {
  const s = v.state as unknown as WindChannelsState, p = v.prev as unknown as WindChannelsState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const g = windGrid(s);
  for (let c = 0; c < s.w * s.h; c++) {
    const [x, y] = cellXY(g, s.w, c);
    f((c % s.w + Math.floor(c / s.w)) % 2 ? '#2b3a34' : '#263530', x, y, g.cell, g.cell);
    if (s.rock[c]) rock(ctx, x, y, g.cell, c);
  }
  // vệt gió theo hướng vừa thổi
  const t = nowMs - v.movedAt;
  if (t < 520 && v.lastMove >= 0 && v.lastMove < 4) {
    for (let i = 0; i < 16; i++) {
      const k = clamp(t / 520 - hash(i) * 0.3, 0, 1);
      const bx = g.ox + hash(i * 3.1) * s.w * g.cell, by = g.oy + hash(i * 5.3) * s.h * g.cell;
      ctx.fillStyle = `rgba(235,250,255,${(Math.sin(k * Math.PI) * 0.4).toFixed(2)})`;
      const flat = DX[v.lastMove] !== 0;
      ctx.fillRect(Math.round(clamp(bx + DX[v.lastMove] * k * 60, g.ox, g.ox + s.w * g.cell - 14)), Math.round(clamp(by + DY[v.lastMove] * k * 60, g.oy, g.oy + s.h * g.cell - 14)), flat ? 14 : 1, flat ? 1 : 14);
    }
  }
  s.nests.forEach((c, i) => {
    const [x, y] = cellXY(g, s.w, c);
    const m = 4, q = g.cell - m * 2;
    f(INK, x + m - 1, y + m - 1, q + 2, q + 2); f(css(mix(SEED_RGB[i], [30, 34, 34], 0.55)), x + m, y + m, q, q); f('#1d2824', x + m + 4, y + m + 4, q - 8, q - 8);
    f(css(SEED_RGB[i]), x + g.cell / 2 - 3, y + g.cell / 2 - 3, 6, 6);
  });
  s.seeds.forEach((c, i) => {
    const from = p.seeds[i] ?? c;
    const [x0, y0] = cellXY(g, s.w, from), [x1, y1] = cellXY(g, s.w, c);
    const k = clamp(t / Math.max(90, (Math.hypot(x1 - x0, y1 - y0) / g.cell) * 60), 0, 1);
    const x = lerp(x0, x1, k) + g.cell / 2, y = lerp(y0, y1, k) + g.cell / 2 - Math.sin(k * Math.PI) * 3;
    const home = s.nests[i] === c && k >= 1;
    f('rgba(0,0,0,.35)', x - 8, y + 8, 16, 4);
    const r = Math.round(g.cell * 0.26);
    f(INK, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); f(css(SEED_RGB[i]), x - r, y - r, r * 2, r * 2); f('rgba(255,255,255,.6)', x - r + 2, y - r + 2, r, 3);
    f('#4a6a3a', x - 1, y - r - 4, 3, 5); f('#7fb05a', x + 1, y - r - 5, 5, 3);
    if (home) drawGlow(ctx, x, y, 26, SEED_RGB[i], 0.45);
  });
  for (const c of v.hint) { if (c >= 0 && c < s.w * s.h) { const [x, y] = cellXY(g, s.w, c); drawHintBox(ctx, x, y, g.cell, g.cell, nowMs); } }
  for (const h of hotspots('wind_channels', v.state)) {
    f(INK, h.x, h.y, h.w, h.h); f('#37506a', h.x + 2, h.y + 2, h.w - 4, h.h - 4); f('#5f86a8', h.x + 2, h.y + 2, h.w - 4, 2);
    arrow(ctx, h.x + h.w / 2, h.y + h.h / 2, h.move, '#eaf6ff');
    if (v.hintMoves.includes(h.move)) drawHintBox(ctx, h.x, h.y, h.w, h.h, nowMs);
  }
}
export function arrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, dir: number, color: string): void {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const w = 2 + i * 4;
    if (dir === 0) ctx.fillRect(Math.round(cx - w / 2), Math.round(cy - 6 + i * 2), w, 2);
    else if (dir === 2) ctx.fillRect(Math.round(cx - w / 2), Math.round(cy + 4 - i * 2), w, 2);
    else if (dir === 1) ctx.fillRect(Math.round(cx + 4 - i * 2), Math.round(cy - w / 2), 2, w);
    else ctx.fillRect(Math.round(cx - 6 + i * 2), Math.round(cy - w / 2), 2, w);
  }
}
function windGrid(s: { w: number; h: number }): Grid {
  const cell = Math.min(38, Math.floor(Math.min(330 / s.w, (BOARD_H - 32) / s.h)));
  return { cell, ox: Math.round(20 + (330 - cell * s.w) / 2), oy: Math.round((BOARD_H - cell * s.h) / 2) };
}

// ------------------------------------------------------------------ chỗ bấm

export function hotspots(kind: AnyPuzzleKind, state: PuzzleState, rectsFor?: PuzzleView): Hotspot[] {
  switch (kind) {
    case 'light_beam': {
      const s = state as unknown as LightBeamState;
      const g = gridOf(s.w, s.h);
      return s.mirrors.map((c, i) => { const [x, y] = cellXY(g, s.w, c); return { id: `m${i}`, x, y, w: g.cell, h: g.cell, move: i, labelVi: 'Lật gương' }; });
    }
    case 'lights_out': {
      const s = state as unknown as LightsOutState;
      const g = gridOf(s.w, s.h, 54);
      return s.v.flatMap((val, c) => { if (val < 0) return []; const [x, y] = cellXY(g, s.w, c); return [{ id: `c${c}`, x: x + 2, y: y + 2, w: g.cell - 4, h: g.cell - 4, move: c, labelVi: 'Bấm đèn' }]; });
    }
    case 'rotating_path': {
      const s = state as unknown as RotatingPathState;
      const g = gridOf(s.w, s.h, 50);
      return s.mask.flatMap((m, c) => { if (!m || spin(m) === m) return []; const [x, y] = cellXY(g, s.w, c); return [{ id: `c${c}`, x, y, w: g.cell, h: g.cell, move: c, labelVi: 'Xoay ống' }]; });
    }
    case 'constellation': {
      const s = state as unknown as ConstellationState;
      return edgeSpots(s).map(([x, y], i) => ({ id: `e${i}`, x: Math.round(x) - 10, y: Math.round(y) - 10, w: 20, h: 20, move: i, labelVi: 'Đổi số vạch' }));
    }
    case 'rune_memory': {
      const s = state as unknown as RuneMemoryState;
      return [
        ...runeButtons(s).map((b, i) => ({ id: `r${i}`, x: b.x, y: b.y, w: b.size, h: b.size, move: i, labelVi: RUNE_NAMES_VI[i] })),
        { id: 'replay', x: BOARD_W - 108, y: 18, w: 88, h: 24, move: -1, act: 'replay' as const, labelVi: 'Xem lại dãy' },
      ];
    }
    case 'echo_melody': {
      const s = state as unknown as EchoMelodyState;
      return [
        ...noteButtons(s).map((b, i) => ({ id: `n${i}`, ...b, move: i, labelVi: NOTE_NAMES_VI[i] })),
        { id: 'del', x: 34, y: 116, w: 92, h: 26, move: s.notes, labelVi: 'Xoá nốt cuối' },
        { id: 'hit', x: 138, y: 116, w: 92, h: 26, move: s.notes + 1, labelVi: 'Gảy thử' },
      ];
    }
    case 'water_valves': {
      const s = state as unknown as WaterValvesState;
      const per = Math.min(6, Math.ceil(s.pipes.length / 2)), w = 62, gap = 8;
      return s.pipes.map(([a, b], i) => {
        const row = Math.floor(i / per), n = Math.min(per, s.pipes.length - row * per);
        return { id: `p${i}`, x: Math.round(BOARD_W / 2 - (n * (w + gap) - gap) / 2 + (i % per) * (w + gap)), y: 222 + row * 34, w, h: 28, move: i, labelVi: `${TANK_NAMES_VI[a]} → ${TANK_NAMES_VI[b]}` };
      });
    }
    case 'balance_weights': {
      const s = state as unknown as BalanceWeightsState;
      const tilt = rectsFor ? tiltOf(rectsFor) : torques(s).map((t) => clamp(t * 0.006, -0.12, 0.12));
      const out: Hotspot[] = s.hooks.flatMap((_, h) => {
        if (s.fixed.some((q) => q.hook === h)) return [];
        const [x, y] = hookXY(s, h, tilt);
        return [{ id: `h${h}`, x: x - 15, y: y - 4, w: 30, h: 46, move: -1, act: 'hook' as const, index: h, labelVi: 'Móc treo' }];
      });
      s.weights.forEach((n, i) => { if (s.place[i] < 0) { const [x, y] = trayXY(s, i); out.push({ id: `w${i}`, x: x - 17, y: y - 14, w: 34, h: 30, move: -1, act: 'weight', index: i, labelVi: `Quả nặng ${n}` }); } });
      return out;
    }
    case 'wind_channels': return [
      { id: 'd0', x: 394, y: 92, w: 36, h: 36, move: 0, labelVi: 'Gió lên' }, { id: 'd3', x: 354, y: 132, w: 36, h: 36, move: 3, labelVi: 'Gió sang trái' },
      { id: 'd1', x: 434, y: 132, w: 36, h: 36, move: 1, labelVi: 'Gió sang phải' }, { id: 'd2', x: 394, y: 172, w: 36, h: 36, move: 2, labelVi: 'Gió xuống' },
    ];
    default: return trialHotspots(kind, state) ?? [];
  }
}

/** Chọn chỗ bấm kế tiếp theo hướng phím. Hướng -1 = đi lần lượt qua mọi chỗ (phím Q). */
export function nextHotspot(list: readonly Hotspot[], from: string, dir: number): string {
  const cur = list.find((h) => h.id === from) ?? list[0];
  if (!cur) return '';
  if (dir < 0) return list[(list.indexOf(cur) + 1) % list.length].id;
  const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
  let best: { id: string; cost: number } | undefined;
  for (const h of list) {
    if (h.id === cur.id) continue;
    const dx = h.x + h.w / 2 - cx, dy = h.y + h.h / 2 - cy;
    const along = dx * DX[dir] + dy * DY[dir], side = Math.abs(dx * DY[dir]) + Math.abs(dy * DX[dir]);
    if (along < 4) continue;
    const cost = along + side * 1.5;
    if (!best || cost < best.cost) best = { id: h.id, cost };
  }
  return best?.id ?? cur.id;
}

/** Cân thăng bằng: bấm quả nặng rồi bấm móc. Trả về nước đi (nếu có) và quả đang cầm. */
export function balanceTap(state: PuzzleState, held: number, spot: Hotspot): { move: number; held: number } {
  const s = state as unknown as BalanceWeightsState;
  if (spot.act === 'weight') return { move: -1, held: held === spot.index ? -1 : spot.index! };
  const hook = spot.index!;
  const there = s.place.indexOf(hook);
  if (held >= 0 && there < 0) return { move: balanceMove(s, held, hook), held: -1 };
  // bấm móc đang có quả: cầm quả đó lên, bấm lần nữa vào chính nó thì gỡ xuống
  if (there >= 0) return held === there ? { move: balanceMove(s, there, s.hooks.length), held: -1 } : { move: -1, held: there };
  return { move: -1, held };
}

// ------------------------------------------------------------------ vẽ cả bảng

const PAINT: Partial<Record<AnyPuzzleKind, (v: PuzzleView) => void>> = {
  light_beam: drawBeamBoard, lights_out: drawLampBoard, rotating_path: drawPipeBoard, constellation: drawStarBoard, rune_memory: drawRuneBoard,
  echo_melody: drawEchoBoard, water_valves: drawWaterBoard, balance_weights: drawBalanceBoard, wind_channels: drawWindBoard,
};
export function paintPuzzle(kind: AnyPuzzleKind, v: PuzzleView): void {
  const { ctx, nowMs } = v;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = false;
  // bấm nhầm: lắc nhẹ một nhịp
  const bad = nowMs - v.badAt;
  if (bad < 220 && !v.calm) ctx.translate(Math.round(Math.sin(bad / 24) * 3 * (1 - bad / 220)), 0);
  backdrop(v);
  (PAINT[kind] ?? TRIAL_PAINT[kind])?.(v);
  const spots = hotspots(kind, v.state, v);
  if (kind === 'rune_memory') {
    const h = spots[spots.length - 1];
    const f = fillOf(ctx);
    f(INK, h.x, h.y, h.w, h.h); f('#453e50', h.x + 2, h.y + 2, h.w - 4, h.h - 4); f('#6d6478', h.x + 2, h.y + 2, h.w - 4, 2);
    drawText(ctx, h.labelVi, h.x + h.w / 2, h.y + h.h / 2, '#fff1cf', 10);
  }
  const cur = spots.find((h) => h.id === v.cursor);
  if (cur && v.solvedAt < 0) drawCursor(ctx, cur.x, cur.y, cur.w, cur.h, nowMs);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // nước vừa đi: gợn sáng ở chỗ vừa bấm; bấm sai: khói đỏ ở chỗ đang chọn
  const moved = spots.find((h) => h.move >= 0 && h.move === v.lastMove);
  if (moved && nowMs - v.movedAt < 800) drawPixelFx(ctx, 'astral-world/puzzle-step', moved.x + moved.w / 2, moved.y + moved.h / 2 + 8, nowMs - v.movedAt, { loop: false, alpha: 0.8 });
  if (cur && bad < 1000) drawPixelFx(ctx, 'astral-world/puzzle-wrong', cur.x + cur.w / 2, cur.y + cur.h / 2 + 8, bad, { loop: false });
  if (v.solvedAt >= 0) {
    const t = nowMs - v.solvedAt;
    ctx.fillStyle = `rgba(255,240,190,${(0.22 * clamp(1 - t / 900, 0, 1)).toFixed(3)})`;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    drawSolvedBurst(ctx, BOARD_W / 2, BOARD_H / 2 + 40, t, 2);
  }
}
