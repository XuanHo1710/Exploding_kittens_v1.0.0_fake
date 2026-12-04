/**
 * Vẽ nhân vật trên bản đồ: tự chọn sheet 8 hướng (`-movement8.png`), chưa có thì lùi về sheet 4 hướng cũ.
 * Ảnh thiếu chỉ được hỏi máy chủ một lần mỗi phiên.
 */

import { direction4Row, type Direction8 } from '../../../shared/src';
import { canReadPixels, clamp, hash, makeCanvas, type Gait } from './overworld-core';
import { getCachedImage, loadExpeditionImage } from './store';

const asked = new Set<string>();
const failed = new Set<string>();
/** Ảnh nếu đã nạp xong; chưa có thì nạp ngầm (hỏng thì thôi, không hỏi lại). */
export function lazyImage(path: string): HTMLImageElement | undefined {
  const img = getCachedImage(path);
  if (img || asked.has(path)) return img;
  asked.add(path);
  loadExpeditionImage(path).catch(() => failed.add(path));
  return undefined;
}

export const movement8Path = (path: string) => path.replace(/-movement(8)?\.png$/, '-movement8.png');
export const movement4Path = (path: string) => path.replace(/-movement(8)?\.png$/, '-movement.png');

/** Cả sheet 8 hướng lẫn 4 hướng đều không tải được (khác với "đang tải"). */
export const unitMissing = (path: string) => failed.has(movement8Path(path)) && failed.has(movement4Path(path));

export interface UnitSheet {
  img: HTMLImageElement | HTMLCanvasElement;
  cell: number;
  /** đủ 24 hàng (đứng, đi, chạy), chỉ có đi, hay sheet 4 hướng cũ */
  layout: 'full8' | 'walk8' | 'hero4' | 'walk4';
  /** mốc chân chạm đất / cỡ ô, đo từ chính ảnh */
  foot: number;
}

/** Chân chạm đất cách mép trên ô bao nhiêu phần (58/64 ở sheet cũ). */
const FOOT_RATIO = 58 / 64;

/** Đo hàng px thấp nhất có hình trong hàng đầu của sheet; loài bay lơ lửng thì giữ mốc mặc định. */
function measureFoot(img: HTMLImageElement, cell: number): number {
  if (!canReadPixels()) return FOOT_RATIO;
  try {
    const [, g] = makeCanvas(cell * 6, cell);
    g.drawImage(img, 0, 0, cell * 6, cell, 0, 0, cell * 6, cell);
    const { data } = g.getImageData(0, 0, cell * 6, cell);
    for (let y = cell - 1; y > cell * 0.78; y--) {
      for (let x = 0; x < cell * 6; x++) if (data[(y * cell * 6 + x) * 4 + 3] > 128) return (y + 1) / cell;
    }
  } catch { /* ảnh khác nguồn gốc: dùng mốc mặc định */ }
  return FOOT_RATIO;
}

const sheets = new Map<string, UnitSheet>();
/** `path` là đường dẫn sheet di chuyển (bản nào cũng được). */
export function unitSheet(path: string): UnitSheet | undefined {
  const known = sheets.get(path);
  if (known && (known.layout === 'full8' || known.layout === 'walk8')) return known;
  const eight = lazyImage(movement8Path(path));
  // ảnh hỏng (quá nhỏ) coi như chưa có
  if (eight && eight.naturalWidth >= 48 && eight.naturalHeight >= 8) {
    const cell = Math.round(eight.naturalWidth / 6);
    const rows = Math.round(eight.naturalHeight / cell);
    const sheet: UnitSheet = { img: eight, cell, layout: rows >= 24 ? 'full8' : rows >= 8 ? 'walk8' : 'walk4', foot: measureFoot(eight, cell) };
    sheets.set(path, sheet);
    return sheet;
  }
  if (known) return known;
  // bản 8 hướng còn đang tải: đợi, đừng hỏi bản 4 hướng (nhiều nhân vật chỉ có bản 8 hướng)
  if (!eight && !failed.has(movement8Path(path))) return undefined;
  const four = lazyImage(movement4Path(path));
  if (!four || four.naturalWidth < 48 || four.naturalHeight < 8) return undefined;
  const cell = Math.round(four.naturalWidth / 6);
  const sheet: UnitSheet = { img: four, cell, layout: Math.round(four.naturalHeight / cell) >= 8 ? 'hero4' : 'walk4', foot: measureFoot(four, cell) };
  sheets.set(path, sheet);
  return sheet;
}

/**
 * Bước chân: số px đi được trong một vòng 6 khung (hai bước). Nhịp khung tính theo quãng đường thật nên đi chậm thì
 * chân bước chậm. Chạy sải dài hơn đi (sheet vẽ chân dang 8 px khi chạy, 6 px khi đi) nhưng nhịp vẫn nhanh hơn đi.
 */
export const STRIDE: Record<Gait, number> = { idle: 1, walk: 66, run: 92 };
/** Đứng yên: mỗi khung thở giữ chừng này (ms); 6 khung là một hơi thở. */
export const IDLE_FRAME_MS = 380;
/** Nghiêng người lúc mới bước đi và lúc vừa dừng sau khi chạy (ms). */
export const LEAN_START_MS = 140;
export const LEAN_STOP_MS = 180;
/** Dòng cắt ngang eo: phần trên dời 1 px khi nghiêng, phần dưới giữ chân trên đất. */
const WAIST = 0.6;

export function sheetRow(sheet: UnitSheet, dir: Direction8, gait: Gait): number {
  switch (sheet.layout) {
    case 'full8': return (gait === 'idle' ? 0 : gait === 'walk' ? 8 : 16) + dir;
    case 'walk8': return dir;
    case 'hero4': return (gait === 'idle' ? 0 : 4) + direction4Row(dir);
    default: return direction4Row(dir);
  }
}

/** Hướng nhìn → (x, y) trên màn hình, mỗi trục −1, 0 hoặc 1. */
const FACE_X = [0, -1, -1, -1, 0, 1, 1, 1];
const FACE_Y = [1, 1, 0, -1, -1, -1, 0, 1];

/** Nhớ dáng đi gần nhất của từng nhân vật đang vẽ, để biết lúc nào vừa bước đi hay vừa dừng. */
interface Pace { gait: Gait; since: number; from: Gait; seen: number }
const paces = new WeakMap<object, Map<number, Pace>>();

/**
 * Độ nghiêng (px) lúc chuyển dáng: vừa bước đi thì thân nghiêng tới 1 px, vừa dừng sau khi chạy thì thân còn trớn tới
 * 1 px rồi đứng thẳng. Trả về [dx, dy] cho phần thân trên eo. `key` + `seed` phân biệt từng nhân vật.
 */
export function leanOf(key: object, seed: number, dir: Direction8, gait: Gait, nowMs: number): [number, number] {
  let byKey = paces.get(key);
  if (!byKey) { byKey = new Map(); paces.set(key, byKey); }
  let p = byKey.get(seed);
  // lâu không vẽ (đổi bản đồ, mở menu) thì coi như mới gặp, không nghiêng
  if (!p || nowMs - p.seen > 400 || nowMs < p.seen) { p = { gait, since: -1e9, from: gait, seen: nowMs }; byKey.set(seed, p); }
  if (p.gait !== gait) { p.from = p.gait; p.gait = gait; p.since = nowMs; }
  p.seen = nowMs;
  const age = nowMs - p.since;
  const starting = p.from === 'idle' && gait !== 'idle' && age < LEAN_START_MS;
  const stopping = p.from === 'run' && gait !== 'run' && age < LEAN_STOP_MS;
  if (!starting && !stopping) return [0, 0];
  // nhìn lên thì không dời phần trên lên (sẽ hở một hàng ở eo)
  return [FACE_X[dir], Math.max(0, FACE_Y[dir])];
}

/** Khung trong hàng: đứng thì theo đồng hồ (thở chậm), đi/chạy thì theo vị trí trong vòng bước. */
export function frameOf(gait: Gait, phase: number, nowMs: number, seed: number, breathing: boolean): number {
  if (gait === 'idle') return breathing ? Math.floor(nowMs / IDLE_FRAME_MS + seed * 6) % 6 : 0;
  return clamp(Math.floor(phase * 6), 0, 5);
}

/**
 * Vẽ một nhân vật, chân đặt đúng (footX, footY). `phase` 0..1 là vị trí trong vòng bước.
 * Sheet không có hàng đứng thì đứng ở khung 0 và thở nhẹ 1 px phần thân.
 */
export function drawUnit(ctx: CanvasRenderingContext2D, sheet: UnitSheet, footX: number, footY: number, dir: Direction8,
  gait: Gait, phase: number, nowMs: number, opts: { size?: number; seed?: number; lift?: number; still?: boolean; foot?: number } = {}): void {
  const { cell, img } = sheet;
  const size = opts.size ?? cell;
  const row = sheetRow(sheet, dir, gait);
  const seed = opts.seed ?? 0;
  const hasIdle = sheet.layout === 'full8' || sheet.layout === 'hero4';
  const idle = gait === 'idle';
  const frame = frameOf(gait, phase, nowMs, seed, hasIdle && !opts.still);
  const x = Math.round(footX - size / 2);
  const y = Math.round(footY - size * (opts.foot ?? sheet.foot)) - Math.round(opts.lift ?? 0);
  if (idle && !hasIdle && !opts.still && size === cell) {
    const breath = Math.sin(nowMs / 420 + seed * 6.28) > 0.2 ? 1 : 0;
    const cut = Math.round(cell * 0.68);
    ctx.drawImage(img, frame * cell, row * cell + cut, cell, cell - cut, x, y + cut, size, size - cut);
    ctx.drawImage(img, frame * cell, row * cell, cell, cut, x, y + breath, size, cut);
    return;
  }
  const [lx, ly] = opts.still ? [0, 0] : leanOf(img, seed, dir, gait, nowMs);
  if (lx || ly) {
    // phần trên eo dời 1 px theo hướng nghiêng, vẽ đè lên phần dưới để không hở
    const cut = Math.round(cell * WAIST);
    const k = size / cell;
    ctx.drawImage(img, frame * cell, row * cell + cut, cell, cell - cut, x, y + Math.round(cut * k), size, size - Math.round(cut * k));
    ctx.drawImage(img, frame * cell, row * cell, cell, cut, x + lx, y + ly, size, Math.round(cut * k));
    return;
  }
  ctx.drawImage(img, frame * cell, row * cell, cell, cell, x, y, size, size);
}

/** Bản nhuộm màu của một sheet (nhân màu, giữ nguyên nền trong), làm một lần rồi giữ lại. */
const tinted = new Map<string, UnitSheet>();
export function tintedSheet(key: string, sheet: UnitSheet, hex: string): UnitSheet {
  const id = `${key}|${hex}`;
  let out = tinted.get(id);
  if (!out) {
    const [c, g] = makeCanvas(sheet.img.width, sheet.img.height);
    g.drawImage(sheet.img, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.55;
    g.fillStyle = hex;
    g.fillRect(0, 0, c.width, c.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(sheet.img, 0, 0);
    out = { ...sheet, img: c };
    tinted.set(id, out);
  }
  return out;
}

/** Bóng chân kiểu pixel (vẽ sẵn theo bề rộng). */
const shadows = new Map<number, HTMLCanvasElement>();
export function drawShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, strength = 1): void {
  const key = Math.max(4, Math.round(w / 2) * 2);
  let img = shadows.get(key);
  if (!img) {
    const h = Math.max(3, Math.round(key * 0.4));
    const [c, g] = makeCanvas(key, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < key; x++) {
        const nx = (x + 0.5 - key / 2) / (key / 2), ny = (y + 0.5 - h / 2) / (h / 2);
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        g.fillStyle = d < 0.5 ? 'rgba(12,10,20,.46)' : 'rgba(12,10,20,.28)';
        g.fillRect(x, y, 1, 1);
      }
    }
    img = c;
    shadows.set(key, c);
  }
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * Math.min(1, strength);
  ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(cy - img.height / 2));
  ctx.globalAlpha = before;
}

/** Vẽ với độ mờ + nảy nhẹ từ chân (k: 0 → 1). */
export function drawPopIn(ctx: CanvasRenderingContext2D, k: number, footX: number, footY: number, draw: () => void): void {
  if (k >= 1) { draw(); return; }
  const e = 1 - (1 - k) ** 3;
  ctx.save();
  ctx.globalAlpha = e;
  ctx.translate(footX, footY);
  ctx.scale(1.12 - 0.12 * e, 0.55 + 0.45 * e + Math.sin(k * Math.PI) * 0.12);
  ctx.translate(-footX, -footY);
  draw();
  ctx.restore();
}

/** Vòng sáng ấm + tia lấp lánh bay lên khi quái hồi sinh. */
export function drawRespawnGlow(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number): void {
  if (k >= 1) return;
  const fade = 1 - k;
  const r = 10 + 30 * Math.sqrt(k);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255, 228, 170, ${0.8 * fade})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + k * 2.4;
    const d = 6 + k * 34;
    ctx.fillStyle = `rgba(255, 240, 200, ${fade})`;
    ctx.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy - k * 26 + Math.sin(a) * d * 0.5), 2, 2);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ chữ pixel có viền (vẽ sẵn)

const textCache = new Map<string, HTMLCanvasElement>();
/** Chữ viền tối, nét cứng (không khử răng cưa mờ), lưu lại để không phải vẽ lại mỗi khung. */
export function pixelText(text: string, color: string, size = 11, weight = 700): HTMLCanvasElement {
  const key = `${text}|${color}|${size}|${weight}`;
  const cached = textCache.get(key);
  if (cached) return cached;
  if (textCache.size > 240) textCache.clear();
  const font = `${weight} ${size}px ui-monospace, Consolas, monospace`;
  const [, probe] = makeCanvas(4, 4);
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 6;
  const h = size + 8;
  const [mask, m] = makeCanvas(w, h);
  m.font = font;
  m.textBaseline = 'alphabetic';
  m.fillStyle = '#fff';
  m.fillText(text, 3, size + 2);
  if (canReadPixels()) {
    const data = m.getImageData(0, 0, w, h);
    for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] > 96 ? 255 : 0;
    m.putImageData(data, 0, 0);
  }
  const tint = (fill: string) => {
    const [c, g] = makeCanvas(w, h);
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    return c;
  };
  const dark = tint('#140d14'), bright = tint(color);
  const [out, o] = makeCanvas(w, h);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 2]]) o.drawImage(dark, dx, dy);
  o.drawImage(bright, 0, 0);
  textCache.set(key, out);
  return out;
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, color: string, size = 11, alpha = 1): void {
  if (alpha <= 0) return;
  const img = pixelText(text, color, size);
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(cy - img.height / 2));
  ctx.globalAlpha = before;
}

/** Dấu "!" / "?" nảy trên đầu quái. */
export function drawMark(ctx: CanvasRenderingContext2D, mark: '!' | '?', cx: number, cy: number, ageMs: number): void {
  const life = mark === '!' ? 1100 : 1400;
  if (ageMs < 0 || ageMs > life) return;
  const pop = ageMs < 160 ? Math.sin((ageMs / 160) * Math.PI) * 5 : 0;
  const alpha = ageMs > life - 250 ? (life - ageMs) / 250 : 1;
  const x = Math.round(cx), y = Math.round(cy - pop);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#140d14';
  ctx.fillRect(x - 5, y - 9, 10, 15);
  ctx.fillRect(x - 2, y + 6, 4, 2);
  ctx.fillStyle = mark === '!' ? '#ffdf5e' : '#b9d4ff';
  ctx.fillRect(x - 4, y - 8, 8, 13);
  ctx.fillStyle = '#140d14';
  if (mark === '!') {
    ctx.fillRect(x - 1, y - 6, 2, 6);
    ctx.fillRect(x - 1, y + 2, 2, 2);
  } else {
    ctx.fillRect(x - 2, y - 6, 4, 1); ctx.fillRect(x + 1, y - 6, 1, 4); ctx.fillRect(x - 1, y - 2, 2, 2); ctx.fillRect(x - 1, y + 2, 2, 2);
  }
  ctx.globalAlpha = 1;
}

/** Lưu ngẫu nhiên ổn định cho từng đơn vị. */
export const unitSeed = (id: string) => {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return hash(n % 9973);
};
