/**
 * Ánh sáng ngày và đêm: một lớp sáng riêng ở độ phân giải thấp (ô 4 px, có rải hạt) nhân lên cảnh,
 * nên sprite không bao giờ bị làm mờ. Đèn, lửa trại và quầng quanh đội khoét sáng trên lớp đó.
 */

import { toolLevel, worldClock, type ExpeditionProfile, type RealmMapSpec } from '../../../shared/src';
import { worldFx } from './pixelfx-world';
import { BAYER4, TILE, clamp, lerp, makeCanvas, reducedMotion, worldNow, type Theme } from './overworld-core';
import { zoneAt } from './overworld-groundfx';
import type { TiledTmjMap } from './store';

const CELL = 4;
type Rgb = readonly [number, number, number];

/** Màu trời theo giờ (nhân lên cảnh). */
const SKY: readonly (readonly [number, Rgb])[] = [
  [0, [88, 98, 166]],
  [4.2, [92, 102, 170]],
  [5.4, [150, 128, 176]],
  [6.4, [244, 190, 160]],
  [7.8, [255, 236, 212]],
  [9, [255, 255, 255]],
  [15.8, [255, 255, 252]],
  [17.2, [255, 228, 182]],
  [18.5, [250, 172, 128]],
  [19.4, [186, 128, 160]],
  [20.4, [104, 100, 166]],
  [22, [90, 100, 168]],
  [24, [88, 98, 166]],
];

/** Mỗi vùng: màu nền luôn có và mức chịu ảnh hưởng của ngày đêm. */
const REALM_SKY: Record<Theme, { base: Rgb; cycle: number }> = {
  meadow: { base: [255, 255, 255], cycle: 1 },
  snow: { base: [240, 247, 255], cycle: 0.92 },
  desert: { base: [255, 250, 236], cycle: 1 },
  underwater: { base: [178, 222, 250], cycle: 0.5 },
  volcano: { base: [255, 232, 216], cycle: 0.72 },
  night: { base: [196, 194, 250], cycle: 0.42 },
  aurora: { base: [206, 222, 255], cycle: 0.45 },
};

export interface Daylight {
  hour: number;
  ambient: Rgb;
  /** 0 = sáng hẳn, 1 = tối nhất */
  dark: number;
  /** 0..1: độ xiên nắng (bình minh, hoàng hôn) */
  glow: number;
  night: boolean;
}

export function daylightOf(realm: RealmMapSpec): Daylight {
  const { hour } = worldClock(worldNow());
  let i = 1;
  while (i < SKY.length - 1 && SKY[i][0] < hour) i++;
  const [h0, c0] = SKY[i - 1], [h1, c1] = SKY[i];
  const k = clamp((hour - h0) / (h1 - h0), 0, 1);
  const { base, cycle } = REALM_SKY[realm.theme];
  const ch = (n: 0 | 1 | 2) => Math.round(base[n] * lerp(1, lerp(c0[n], c1[n], k) / 255, cycle));
  const ambient: Rgb = [ch(0), ch(1), ch(2)];
  const lum = (ambient[0] * 0.35 + ambient[1] * 0.5 + ambient[2] * 0.15) / 255;
  const glow = Math.max(0, 1 - Math.abs(hour - 6.6) / 1.6, 1 - Math.abs(hour - 18.2) / 1.6);
  return { hour, ambient, dark: clamp((1 - lum) * 1.55, 0, 1), glow, night: hour < 5.2 || hour >= 19.8 };
}

// ------------------------------------------------------------------ vùng tối (bẫy `dark`)

/** Mép vùng tối mềm trong chừng này px: bước vào thì tối dần, không sập tối một phát. */
const DARK_FEATHER = 48;

/**
 * Độ tối của chỗ đứng (0..1). `tileX`,`tileY` là toạ độ ô của nhân vật (tâm ô = số nguyên), giống `darkAt` của phần bẫy.
 * Có hàm `darkAt` thì dùng hàm đó (trả số 0..1 hoặc đúng/sai); không có thì tự đọc hình chữ nhật `dark` trong lớp `hazards`.
 */
export function darkLevelAt(tmj: TiledTmjMap, tileX: number, tileY: number, darkAt?: (tmj: TiledTmjMap, tileX: number, tileY: number) => unknown): number {
  if (darkAt) {
    const v = darkAt(tmj, tileX, tileY);
    if (typeof v === 'number' && Number.isFinite(v)) return clamp(v, 0, 1);
    if (typeof v === 'boolean') return v ? 1 : 0;
  }
  const hit = zoneAt(tmj, (tileX + 0.5) * TILE, (tileY + 0.5) * TILE, 'dark', DARK_FEATHER);
  return hit ? clamp((hit.depth + DARK_FEATHER) / (DARK_FEATHER * 2), 0, 1) : 0;
}

/**
 * Cấp Đèn của đội (0 tới 3). Chính là đồ sinh tồn "Đèn" (`tool_lantern`) làm ở xưởng.
 * Vẫn nhận các cách cũ (cờ `lantern`, vật liệu hay đồ có tên `lantern`), tính là cấp 1.
 */
export function lanternLevel(profile: ExpeditionProfile | undefined): number {
  if (!profile) return 0;
  const tool = toolLevel(profile.survival && typeof profile.survival === 'object' ? profile.survival : undefined, 'tool_lantern');
  if (tool > 0) return tool;
  const flags = profile.flags && typeof profile.flags === 'object' ? profile.flags : {};
  if (flags.lantern || flags['item:lantern'] || flags.has_lantern) return 1;
  const mats = profile.materials && typeof profile.materials === 'object' ? profile.materials : {};
  if (Number(mats.lantern) > 0) return 1;
  return Array.isArray(profile.inventory) && profile.inventory.some((item) => /lantern/i.test(String(item?.signatureId ?? ''))) ? 1 : 0;
}

/** Có Đèn không (cấp nào cũng được). */
export function hasLantern(profile: ExpeditionProfile | undefined): boolean {
  return lanternLevel(profile) > 0;
}

export interface DarkSight {
  /** nhân màu trời với số này */
  ambientMul: number;
  /** nhân bán kính quầng sáng quanh đội với số này */
  radius: number;
  level: number;
}

/**
 * Tầm nhìn trong vùng tối: trời tối hẳn, quầng sáng quanh đội hẹp lại.
 * Có Đèn lồng thì tối ít hơn và quầng sáng rộng như bình thường.
 */
/** Theo cấp Đèn 0..3: trời còn sáng bao nhiêu, quầng sáng rộng bao nhiêu khi ở giữa vùng tối. */
const LAMP_AMBIENT = [0.22, 0.42, 0.5, 0.58] as const;
const LAMP_RADIUS = [0.52, 1.08, 1.16, 1.24] as const;

export function darkSight(level: number, lantern: boolean | number): DarkSight {
  const l = clamp(Number.isFinite(level) ? level : 0, 0, 1);
  if (l <= 0) return { ambientMul: 1, radius: 1, level: 0 };
  const lamp = typeof lantern === 'number' ? Math.round(clamp(Number.isFinite(lantern) ? lantern : 0, 0, 3)) : lantern ? 1 : 0;
  return { ambientMul: lerp(1, LAMP_AMBIENT[lamp], l), radius: lerp(1, LAMP_RADIUS[lamp], l), level: l };
}

/** Ánh sáng ngày đêm sau khi trừ đi phần tối của vùng tối. */
export function darkenDay(day: Daylight, sight: DarkSight): Daylight {
  if (sight.level <= 0) return day;
  const ambient: Rgb = [Math.round(day.ambient[0] * sight.ambientMul), Math.round(day.ambient[1] * sight.ambientMul), Math.round(day.ambient[2] * sight.ambientMul)];
  const lum = (ambient[0] * 0.35 + ambient[1] * 0.5 + ambient[2] * 0.15) / 255;
  return { ...day, ambient, dark: Math.max(day.dark, clamp((1 - lum) * 1.55, 0, 1)), glow: day.glow * (1 - sight.level) };
}

export function parseColor(value: string | undefined): Rgb {
  const css = String(value ?? '');
  const hex = /^#?([0-9a-f]{6})/i.exec(css);
  if (hex) { const n = parseInt(hex[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(css);
  if (short) return [parseInt(short[1] + short[1], 16), parseInt(short[2] + short[2], 16), parseInt(short[3] + short[3], 16)];
  const parts = css.match(/\d+(\.\d+)?/g);
  return parts && parts.length >= 3 ? [Number(parts[0]), Number(parts[1]), Number(parts[2])] : [255, 206, 140];
}

// ------------------------------------------------------------------ quầng sáng vẽ sẵn

const discs = new Map<string, HTMLCanvasElement>();
/** Đĩa sáng đặc màu (dùng trên lớp sáng, hoà kiểu "lighten"). `r` tính theo ô của lớp sáng. */
function lightDisc(rgb: Rgb, r: number): HTMLCanvasElement {
  const key = `${rgb.join()}|${r}`;
  let disc = discs.get(key);
  if (disc) return disc;
  if (discs.size > 160) discs.clear();
  const size = r * 2;
  const [c, g] = makeCanvas(size, size);
  const data = g.createImageData(size, size);
  const steps = 7;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      if (d >= 1) continue;
      const fall = Math.min(1, (1 - d) * 1.45) ** 1.25;
      const level = Math.min(1, Math.floor(fall * steps + (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / steps);
      if (level <= 0) continue;
      const i = (y * size + x) * 4;
      data.data[i] = rgb[0] * level; data.data[i + 1] = rgb[1] * level; data.data[i + 2] = rgb[2] * level; data.data[i + 3] = 255;
    }
  }
  g.putImageData(data, 0, 0);
  discs.set(key, c);
  return c;
}

const glows = new Map<string, HTMLCanvasElement>();
/** Quầng cộng sáng trên cảnh, chuyển bậc kiểu pixel (hạt 2 px). */
export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rgb: Rgb, alpha: number): void {
  if (!(alpha > 0.01) || !(radius >= 3) || !Number.isFinite(x + y + radius)) return;
  const r = Math.max(2, Math.round(radius / 2));
  const key = `${rgb.join()}|${r}`;
  let img = glows.get(key);
  if (!img) {
    if (glows.size > 160) glows.clear();
    const [c, g] = makeCanvas(r * 2, r * 2);
    const data = g.createImageData(r * 2, r * 2);
    for (let py = 0; py < r * 2; py++) {
      for (let px = 0; px < r * 2; px++) {
        const d = Math.hypot(px + 0.5 - r, py + 0.5 - r) / r;
        if (d >= 1) continue;
        const a = Math.floor((1 - d) ** 1.7 * 8 + (BAYER4[(py & 3) * 4 + (px & 3)] + 0.5) / 16) / 8;
        const i = (py * r * 2 + px) * 4;
        data.data[i] = rgb[0]; data.data[i + 1] = rgb[1]; data.data[i + 2] = rgb[2]; data.data[i + 3] = Math.round(Math.min(1, a) * 255);
      }
    }
    g.putImageData(data, 0, 0);
    img = c;
    glows.set(key, c);
  }
  const op = ctx.globalCompositeOperation, before = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(img, Math.round(x) - r * 2, Math.round(y) - r * 2, r * 4, r * 4);
  ctx.globalAlpha = before;
  ctx.globalCompositeOperation = op;
}

// ------------------------------------------------------------------ lớp sáng

export interface LightSource { x: number; y: number; radius: number; color: Rgb; flicker?: number; seed?: number }

let layer: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;

/** Nhân lớp sáng lên cảnh. Toạ độ nguồn sáng là px thế giới. */
export function drawLighting(ctx: CanvasRenderingContext2D, day: Daylight, sources: readonly LightSource[], camX: number, camY: number,
  viewW: number, viewH: number, nowMs: number): void {
  multiplyLight(ctx, day, sources, camX, camY, viewW, viewH, nowMs);
  // phần sáng của hiệu ứng pixelfx nằm trên lớp tối, nên đêm vẫn rực
  worldFx.draw('light', ctx, camX, camY, viewW, viewH, nowMs);
}

function multiplyLight(ctx: CanvasRenderingContext2D, day: Daylight, sources: readonly LightSource[], camX: number, camY: number,
  viewW: number, viewH: number, nowMs: number): void {
  const [ar, ag, ab] = day.ambient;
  if (ar > 251 && ag > 251 && ab > 248) return;
  const w = Math.ceil(viewW / CELL) + 1, h = Math.ceil(viewH / CELL) + 1;
  if (!layer) {
    const [canvas, lctx] = makeCanvas(w, h);
    layer = { canvas, ctx: lctx };
  } else if (layer.canvas.width !== w || layer.canvas.height !== h) {
    // đổi cỡ canvas cũ thay vì tạo canvas mới: camera thu phóng làm khung nhìn đổi cỡ liên tục
    layer.canvas.width = w; layer.canvas.height = h;
    layer.ctx.imageSmoothingEnabled = false;
  }
  const l = layer.ctx;
  const ox = Math.floor(camX / CELL), oy = Math.floor(camY / CELL);
  l.globalCompositeOperation = 'source-over';
  l.fillStyle = `rgb(${ar},${ag},${ab})`;
  l.fillRect(0, 0, w, h);
  if (day.dark > 0.12) {
    l.globalCompositeOperation = 'lighten';
    const calm = reducedMotion();
    for (const s of sources) {
      if (!(s.radius > 0) || !Number.isFinite(s.x + s.y + s.radius)) continue;
      const pulse = s.flicker && !calm ? Math.round(Math.sin(nowMs / 260 + (s.seed ?? 0) * 9) * 1.1 + Math.sin(nowMs / 151 + (s.seed ?? 0) * 5) * 0.8) * s.flicker : 0;
      // trời càng sáng, quầng đèn càng hẹp
      const r = Math.max(2, Math.round((s.radius * lerp(0.55, 1, day.dark)) / CELL + pulse));
      const x = Math.round(s.x / CELL) - ox - r, y = Math.round(s.y / CELL) - oy - r;
      if (x > w || y > h || x + r * 2 < 0 || y + r * 2 < 0) continue;
      l.drawImage(lightDisc(s.color, r), x, y);
    }
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(layer.canvas, 0, 0, w, h, ox * CELL - camX, oy * CELL - camY, w * CELL, h * CELL);
  ctx.globalCompositeOperation = 'source-over';
}
