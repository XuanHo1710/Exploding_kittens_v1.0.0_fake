/**
 * Mặt bàn của hai câu đố mới chơi giữa màn hình: xoay tượng (bấm tượng) và khối rune lăn (bấm phím hướng).
 * Chỉ dùng hình chữ nhật nên luôn sắc như pixel; không có gì nháy quá 3 lần mỗi giây.
 */
import { STATUE_SLOTS, statueGoal, statueNameVi, type PuzzleState, type RuneCubeState, type StatueGazeState } from '../../../shared/src';
import { clamp, hash, lerp } from './overworld-core';
import { drawGlow } from './overworld-light';
import { fillOf, themeRgb } from './overworld-places';
import { drawText } from './overworld-sprites';
import { arrow, drawHintBox, drawRune, type Hotspot, type PuzzleView } from './puzzle-draw';

const INK = '#0d0b12';
const W = 480, H = 304;

// ------------------------------------------------------------------ xoay tượng

const STATUE_CELL = 52;
const statueOrigin = { x: Math.round((W - STATUE_CELL * 5) / 2), y: Math.round((H - STATUE_CELL * 5) / 2) };
function statueXY(s: StatueGazeState, i: number): [number, number] {
  const slot = STATUE_SLOTS[s.slot[i]];
  return [statueOrigin.x + slot.x * STATUE_CELL, statueOrigin.y + slot.y * STATUE_CELL];
}
/** Chuỗi chấm nối hai tượng (xích), mũi tên ở đầu tượng bị kéo. */
function chain(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string): void {
  const f = fillOf(ctx);
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.floor(d / 7));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (t > 0.86) break;
    const x = lerp(x0, x1, t), y = lerp(y0, y1, t);
    f(INK, x - 2, y - 2, 4, 4); f(color, x - 1, y - 1, 2, 2);
  }
  const ux = (x1 - x0) / d, uy = (y1 - y0) / d, hx = x1 - ux * 20, hy = y1 - uy * 20;
  for (let k = 0; k < 4; k++) { f(color, hx - ux * k * 1.5 - uy * k * 1.5, hy - uy * k * 1.5 + ux * k * 1.5, 2, 2); f(color, hx - ux * k * 1.5 + uy * k * 1.5, hy - uy * k * 1.5 - ux * k * 1.5, 2, 2); }
}

function drawStatueBoard(v: PuzzleView): void {
  const s = v.state as unknown as StatueGazeState, p = v.prev as unknown as StatueGazeState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const rgb = themeRgb(v.theme);
  const { x: ox, y: oy } = statueOrigin, C = STATUE_CELL;
  // sàn đá 5×5
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const n = hash(x * 3.1 + y * 7.3);
    f((x + y) % 2 ? '#2a2433' : '#26202e', ox + x * C, oy + y * C, C, C);
    f(`rgba(255,255,255,${(0.02 + n * 0.03).toFixed(3)})`, ox + x * C, oy + y * C, C, 1);
  }
  const right = s.face.filter((face, i) => face === statueGoal(s, i)).length;
  const done = right === s.face.length;
  // xích
  s.links.forEach((list, i) => {
    const [ax, ay] = statueXY(s, i);
    for (const [j, k] of list) { const [bx, by] = statueXY(s, j); chain(ctx, ax + C / 2, ay + C / 2, bx + C / 2, by + C / 2, k === 1 ? '#d8b45a' : '#5aa8e0'); }
  });
  // đài lửa giữa: càng nhiều tượng nhìn đúng càng sáng
  const cx = ox + 2 * C + C / 2, cy = oy + 2 * C + C / 2;
  f(INK, cx - 16, cy - 2, 32, 18); f('#5a5264', cx - 15, cy - 1, 30, 16); f('#7d7588', cx - 15, cy - 1, 30, 3);
  f(INK, cx - 12, cy - 8, 24, 8); f('#3b3542', cx - 11, cy - 7, 22, 6);
  const heat = right / s.face.length;
  if (heat > 0) {
    const tall = Math.round(4 + heat * 14 + (done ? 6 : 0)), lean = Math.round(Math.sin(nowMs / 300) * (done ? 2 : 1));
    f('#d8502a', cx - 7, cy - 8 - tall, 14, tall); f('#ff9a3c', cx - 5 + lean, cy - 8 - tall + 2, 10, tall - 2); f('#ffe08a', cx - 2 + lean, cy - 6 - Math.round(tall / 2), 4, Math.round(tall / 2));
    drawGlow(ctx, cx, cy - 10, 30 + heat * 30, [255, 170, 80], 0.2 + heat * 0.3);
  }
  // tượng
  const turnK = clamp((nowMs - v.movedAt) / 180, 0, 1);
  s.face.forEach((face, i) => {
    const [x, y] = statueXY(s, i);
    const mx = x + C / 2, my = y + C / 2;
    const was = p.face?.[i] ?? face;
    const from = was * 90, to = face < was ? face * 90 + 360 : face * 90;
    const ang = ((lerp(from, to, turnK) % 360) * Math.PI) / 180;
    const ux = Math.sin(ang), uy = -Math.cos(ang);
    const good = face === statueGoal(s, i) && turnK >= 1;
    // tia nhìn
    const beam = good ? Math.hypot(cx - mx, cy - my) - 16 : 26;
    for (let t = 14; t < beam; t += 3) f(good ? 'rgba(255,226,140,.7)' : 'rgba(170,190,220,.35)', mx + ux * t - 1, my + uy * t - 1, 3, 3);
    // bệ và tượng
    f(INK, x + 10, y + 34, 32, 12); f('#4a4354', x + 11, y + 35, 30, 10); f('#6d6478', x + 11, y + 35, 30, 2);
    f(INK, x + 15, y + 8, 22, 28); f(good ? '#c8b080' : '#8a8296', x + 16, y + 9, 20, 26); f(good ? '#f0deb0' : '#aaa2b6', x + 16, y + 9, 20, 3);
    f(INK, x + 18, y + 3, 16, 10); f(good ? '#d8c090' : '#9a92a6', x + 19, y + 4, 14, 8);
    // mắt nằm ở phía đang nhìn
    const ex = Math.round(mx + ux * 7), ey = Math.round(y + 14 + uy * 5);
    f(INK, ex - 3, ey - 2, 6, 4); f(good ? '#fff3c4' : `rgb(${rgb.join()})`, ex - 2, ey - 1, 4, 2);
  });
  // tượng đang chọn: các tượng sẽ quay theo có dấu vòng nhỏ
  const sel = Number(/^s(\d+)$/.exec(v.cursor)?.[1] ?? -1);
  if (sel >= 0 && sel < s.face.length && v.solvedAt < 0) {
    const mark = (i: number, k: number) => {
      const [x, y] = statueXY(s, i);
      const c = k === 1 ? '#ffd86a' : '#7cc4ff';
      f(INK, x + 36, y + 1, 14, 12); f(c, x + 37, y + 2, 12, 2); f(c, x + (k === 1 ? 47 : 37), y + 2, 2, 8);
      f(c, x + (k === 1 ? 44 : 38), y + 8, 5, 2);
    };
    mark(sel, 1);
    for (const [j, k] of s.links[sel]) mark(j, k);
  }
  for (const i of v.hint) { if (i >= 0 && i < s.face.length) { const [x, y] = statueXY(s, i); drawHintBox(ctx, x + 2, y + 2, C - 4, C - 4, nowMs); } }
  drawText(ctx, `${right}/${s.face.length} tượng nhìn đúng`, W / 2, H - 10, done ? '#ffe7a8' : '#c9bfa8', 10);
}

function statueSpots(s: StatueGazeState): Hotspot[] {
  return s.face.map((_, i) => { const [x, y] = statueXY(s, i); return { id: `s${i}`, x: x + 2, y: y + 2, w: STATUE_CELL - 4, h: STATUE_CELL - 4, move: i, labelVi: `Xoay ${statueNameVi(s, i)}` }; });
}

// ------------------------------------------------------------------ khối rune lăn

function cubeGrid(s: { w: number; h: number }): { cell: number; ox: number; oy: number } {
  const cell = Math.min(38, Math.floor(Math.min(330 / s.w, (H - 40) / s.h)));
  return { cell, ox: Math.round(20 + (330 - cell * s.w) / 2), oy: Math.round(8 + (H - 16 - cell * s.h) / 2) };
}
const RUNE_TINT: readonly [number, number, number] = [130, 220, 255];

function drawCubeBoard(v: PuzzleView): void {
  const s = v.state as unknown as RuneCubeState, p = v.prev as unknown as RuneCubeState;
  const { ctx, nowMs } = v;
  const f = fillOf(ctx);
  const g = cubeGrid(s);
  const at = (c: number): [number, number] => [g.ox + (c % s.w) * g.cell, g.oy + Math.floor(c / s.w) * g.cell];
  for (let c = 0; c < s.w * s.h; c++) {
    const [x, y] = at(c);
    f((c % s.w + Math.floor(c / s.w)) % 2 ? '#2a2433' : '#262030', x, y, g.cell, g.cell);
    f('rgba(0,0,0,.3)', x, y + g.cell - 1, g.cell, 1); f('rgba(0,0,0,.3)', x + g.cell - 1, y, 1, g.cell);
  }
  // ô ấn
  s.seals.forEach((c, i) => {
    const [x, y] = at(c);
    const done = Boolean(s.done[i]);
    const m = Math.round(g.cell * 0.14), q = g.cell - m * 2;
    f(INK, x + m - 1, y + m - 1, q + 2, q + 2); f(done ? '#c8923c' : '#3a3346', x + m, y + m, q, q);
    drawRune(ctx, (i * 3 + 1) % 8, x + g.cell / 2, y + g.cell / 2, Math.max(1, Math.floor(g.cell / 19)), done ? '#fff3c4' : `rgba(${RUNE_TINT.join()},${(0.55 + 0.25 * Math.sin(nowMs / 600 + i)).toFixed(2)})`);
    if (done) drawGlow(ctx, x + g.cell / 2, y + g.cell / 2, g.cell * 0.8, [255, 210, 120], 0.35);
  });
  s.wall.forEach((wall, c) => {
    if (!wall) return;
    const [x, y] = at(c);
    f(INK, x + 2, y - 4, g.cell - 4, g.cell + 2); f('#5a5264', x + 3, y - 3, g.cell - 6, g.cell - 2); f('#7d7588', x + 3, y - 3, g.cell - 6, 3); f('#3b3542', x + 3, y + g.cell - 7, g.cell - 6, 3);
  });
  for (const c of v.hint) { if (c >= 0 && c < s.w * s.h) { const [x, y] = at(c); drawHintBox(ctx, x + 1, y + 1, g.cell - 2, g.cell - 2, nowMs); } }
  // khối đá: lăn từ ô cũ sang ô mới, nảy nhẹ
  const k = clamp((nowMs - v.movedAt) / 140, 0, 1);
  const [x0, y0] = at(p.player ?? s.player), [x1, y1] = at(s.player);
  const hop = Math.round(Math.sin(k * Math.PI) * 5);
  const x = Math.round(lerp(x0, x1, k)), y = Math.round(lerp(y0, y1, k)) - hop;
  const rune = k < 0.5 ? (p.rune ?? s.rune) : s.rune;
  const m = Math.round(g.cell * 0.1), side = g.cell - m * 2, top = Math.round(side * 0.72);
  if (rune === 5) drawGlow(ctx, x + g.cell / 2, y + g.cell - m, g.cell * 0.6, RUNE_TINT, 0.55);
  f('rgba(0,0,0,.35)', x + m + 2, y + g.cell - m - 2, side, 4);
  f(INK, x + m - 1, y + m - 1 - 6, side + 2, side + 8);
  f('#a89878', x + m, y + m - 6, side, top); f('#d8c8a0', x + m, y + m - 6, side, 2);
  f('#7a6a50', x + m, y + m - 6 + top, side, side - top + 6);
  const ink = `rgb(${RUNE_TINT.join()})`;
  if (rune === 0) drawRune(ctx, 1, x + g.cell / 2, y + m - 6 + top / 2, Math.max(1, Math.floor(g.cell / 20)), ink);
  if (rune === 3) f(ink, x + g.cell / 2 - 4, y + m + top - 4, 8, Math.max(3, side - top + 2));
  if (rune === 1) f(ink, x + m + 3, y + m - 5, side - 6, 2);
  if (rune === 2) f(ink, x + m + side - 3, y + m - 3, 2, top - 4);
  if (rune === 4) f(ink, x + m + 1, y + m - 3, 2, top - 4);
}

/** Hình khối mở ra (thánh giá 6 ô): ô có rune sáng lên, để biết rune đang ở mặt nào. */
function drawCubeNet(ctx: CanvasRenderingContext2D, rune: number, nowMs: number): void {
  const f = fillOf(ctx);
  const S = 14, ox = 412 - S / 2, oy = 22;
  // 1 sau, 4 trái, 0 trên, 2 phải, 3 trước, 5 đáy
  const place: readonly [number, number, number][] = [[1, 0, 0], [4, -1, 1], [0, 0, 1], [2, 1, 1], [3, 0, 2], [5, 0, 3]];
  drawText(ctx, 'Mặt rune', 412, 12, '#c9bfa8', 9);
  for (const [face, gx, gy] of place) {
    const x = ox + gx * (S + 2), y = oy + gy * (S + 2);
    const on = face === rune;
    f(INK, x - 1, y - 1, S + 2, S + 2); f(on ? `rgb(${RUNE_TINT.join()})` : face === 0 ? '#a89878' : '#6a5c48', x, y, S, S);
    if (on) drawGlow(ctx, x + S / 2, y + S / 2, 16, RUNE_TINT, 0.3 + 0.1 * Math.sin(nowMs / 500));
  }
  drawText(ctx, 'trên', 412 + S + 14, oy + S + 9, '#8a8296', 8);
  drawText(ctx, 'đáy', 412 + S + 14, oy + 3 * (S + 2) + 7, '#8a8296', 8);
}

const CUBE_PAD: readonly Hotspot[] = [
  { id: 'd0', x: 394, y: 132, w: 36, h: 36, move: 0, labelVi: 'Lăn lên' }, { id: 'd3', x: 354, y: 172, w: 36, h: 36, move: 3, labelVi: 'Lăn sang trái' },
  { id: 'd1', x: 434, y: 172, w: 36, h: 36, move: 1, labelVi: 'Lăn sang phải' }, { id: 'd2', x: 394, y: 212, w: 36, h: 36, move: 2, labelVi: 'Lăn xuống' },
];

function drawCubeAll(v: PuzzleView): void {
  drawCubeBoard(v);
  const s = v.state as unknown as RuneCubeState;
  drawCubeNet(v.ctx, s.rune, v.nowMs);
  const f = fillOf(v.ctx);
  for (const h of CUBE_PAD) {
    const hinted = v.hintMoves.includes(h.move);
    f(INK, h.x, h.y, h.w, h.h); f(hinted ? '#3e6a52' : '#453e50', h.x + 2, h.y + 2, h.w - 4, h.h - 4); f('#6d6478', h.x + 2, h.y + 2, h.w - 4, 2);
    arrow(v.ctx, h.x + h.w / 2, h.y + h.h / 2, h.move, hinted ? '#7effbe' : '#fff1cf');
  }
  const left = s.seals.length - s.done.reduce((a, b) => a + b, 0);
  drawText(v.ctx, left ? `Còn ${left} ô ấn` : 'Đã đóng đủ ấn', 412, 272, left ? '#c9bfa8' : '#ffe7a8', 10);
}

// ------------------------------------------------------------------ cho puzzle-draw gọi

export const TRIAL_PAINT: Readonly<Record<string, (v: PuzzleView) => void>> = { statue_gaze: drawStatueBoard, rune_cube: drawCubeAll };
export function trialHotspots(kind: string, state: PuzzleState): Hotspot[] | undefined {
  if (kind === 'statue_gaze') return statueSpots(state as unknown as StatueGazeState);
  if (kind === 'rune_cube') return CUBE_PAD.map((h) => ({ ...h }));
  return undefined;
}
