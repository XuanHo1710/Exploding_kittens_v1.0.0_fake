/**
 * Không khí riêng của 7 vùng: gió lùa cỏ thành từng đợt, bóng mây, mây cao, lá bay, tuyết, bão cát, bong bóng và tia sáng dưới nước,
 * tro lửa, đom đóm và sương, cực quang, trời phản chiếu trên mặt nước, bọt thác, nắng xiên lúc bình minh và hoàng hôn, cảnh xa ngoài mép bản đồ.
 * Hạt là hàm của thời gian (không giữ mảng trạng thái), texture vẽ sẵn một lần. Số hạt theo mức đồ hoạ (`particleBudget`).
 */

import { BAYER4, TILE, clamp, gidAt, hash, lerp, makeCanvas, noise1, reducedMotion, type Theme } from './overworld-core';
import { addRipple } from './overworld-groundfx';
import { drawGlow, type Daylight } from './overworld-light';
import { worldFx } from './pixelfx-world';
import type { TiledTmjMap } from './store';

/** Mức đồ hoạ của cảnh: 0 thấp, 1 vừa, 2 cao. */
export type Tier = 0 | 1 | 2;

export interface WeatherView {
  ctx: CanvasRenderingContext2D;
  theme: Theme;
  tmj: TiledTmjMap;
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  nowMs: number;
  /** quãng gió đã thổi (px), cộng dồn để gió đổi mạnh yếu mà hạt không giật */
  wind: number;
  day: Daylight;
  /** mức đồ hoạ (bỏ trống = cao) */
  tier?: Tier;
  /** thu phóng camera hiện tại (1 = thường, < 1 = đang kéo ra xa) */
  zoom?: number;
}

// ------------------------------------------------------------------ mức đồ hoạ, số hạt

/** Hệ số số hạt theo mức đồ hoạ. */
export const TIER_SCALE: Record<Tier, number> = { 0: 0.45, 1: 0.75, 2: 1 };
/** Không lớp hạt nào vẽ quá chừng này hạt trong một khung. */
export const PARTICLE_CAP = 200;

/** Số hạt của một lớp: theo mức đồ hoạ, giảm mạnh khi người chơi bật giảm chuyển động, không bao giờ quá trần. */
export function particleBudget(base: number, tier: Tier = 2, reduced = false): number {
  if (!(base > 0)) return 0;
  const n = base * (TIER_SCALE[tier] ?? 1) * (reduced ? 0.35 : 1);
  return clamp(Math.round(n), 0, PARTICLE_CAP);
}

/**
 * Chọn mức đồ hoạ. `quality` là tuỳ chọn có sẵn của người chơi (Tự chỉnh, Cao, Thấp).
 * Tự chỉnh: vẽ chậm (trung bình quá 9 ms một khung) thì hạ một mức; nhanh (dưới 5 ms) và đã ổn định 8 giây thì nâng lại.
 */
export function tierFor(quality: 'auto' | 'high' | 'low' | undefined, avgMs: number, current: Tier, sinceChangeMs: number): Tier {
  if (quality === 'high') return 2;
  if (quality === 'low') return 0;
  if (avgMs > 9 && current > 0 && sinceChangeMs > 1500) return (current - 1) as Tier;
  if (avgMs < 5 && current < 2 && sinceChangeMs > 8000) return (current + 1) as Tier;
  return current;
}

// ------------------------------------------------------------------ gió

/** Sức gió 0..1, lúc êm lúc nổi. */
export function gustAt(nowMs: number): number {
  return clamp(noise1(nowMs / 5200, 3) * 0.75 + noise1(nowMs / 1700, 9) * 0.35 - 0.12, 0, 1);
}
/** Cường độ thời tiết 0..1 (bão tuyết, bão cát, mưa tro), đổi chậm vài phút một lần. */
export function stormAt(nowMs: number, theme: Theme): number {
  const n = noise1(nowMs / 48_000, String(theme).length * 7);
  return clamp((n - 0.42) * 2.6, 0, 1);
}

const WIND_SPEED: Record<Theme, number> = { meadow: 34, snow: 46, desert: 120, underwater: 14, volcano: 26, night: 12, aurora: 26 };
export function windStep(theme: Theme, nowMs: number, dt: number): number {
  return (WIND_SPEED[theme] ?? 20) * (0.35 + gustAt(nowMs) * (theme === 'desert' ? 1.6 : 1.1)) * dt;
}

/** Hướng gió (đã chuẩn hoá gần đúng): hạt bay theo +x nên gió luôn có thành phần x dương. */
export const WIND_DIR: Record<Theme, readonly [number, number]> = {
  meadow: [0.95, 0.3], snow: [0.98, 0.2], desert: [1, 0.08], underwater: [0.7, -0.7], volcano: [0.8, -0.6], night: [0.92, 0.4], aurora: [0.95, 0.3],
};
/** Khoảng cách giữa hai đợt gió (ô) và tốc độ đợt gió chạy qua đồng (ô/giây). */
export const GUST_PERIOD = 26;
export const GUST_SPEED = 7;

/**
 * Đợt gió lùa qua đồng cỏ: một dải hẹp chạy theo hướng gió, mép dải hơi uốn lượn, mỗi đợt mạnh yếu khác nhau.
 * `x`,`y` là toạ độ ô, `t` là giây. Trả về 0..1 (1 = ngay đỉnh đợt gió).
 */
export function gustFront(x: number, y: number, t: number, dir: readonly [number, number] = WIND_DIR.meadow): number {
  const along = x * dir[0] + y * dir[1];
  const across = -x * dir[1] + y * dir[0];
  const s = along + Math.sin(across * 0.31) * 2.2 + Math.sin(across * 0.083 + 1.7) * 3.5 - t * GUST_SPEED;
  const n = Math.floor(s / GUST_PERIOD);
  const phase = s - n * GUST_PERIOD;
  // đỉnh dải ở phase = 0 (cũng là GUST_PERIOD); phía trước dải dốc, phía sau thoải
  const ahead = GUST_PERIOD - phase, behind = phase;
  const k = ahead < 1.6 ? 1 - ahead / 1.6 : behind < 4.2 ? 1 - behind / 4.2 : 0;
  if (k <= 0) return 0;
  const strength = 0.45 + 0.55 * hash(n * 7.31 + 3);
  return k * k * (3 - 2 * k) * strength;
}

const wrap = (v: number, n: number) => ((v % n) + n) % n;

// ------------------------------------------------------------------ texture lát được

function tileableNoise(size: number, cells: number, seed: number): Float32Array {
  const out = new Float32Array(size * size);
  let total = 0;
  for (let octave = 0, amp = 1, c = cells; octave < 3; octave++, amp *= 0.5, c *= 2) {
    total += amp;
    const g = (x: number, y: number) => hash(((x % c) + (y % c) * 131 + seed * 977 + octave * 5113) | 0);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * c, y0 = Math.floor(fy), v = fy - y0, sv = v * v * (3 - 2 * v);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * c, x0 = Math.floor(fx), u = fx - x0, su = u * u * (3 - 2 * u);
        const a = g(x0, y0), b = g(x0 + 1, y0), d = g(x0, y0 + 1), e = g(x0 + 1, y0 + 1);
        out[y * size + x] += amp * (a + (b - a) * su + (d - a) * sv + (a - b - d + e) * su * sv);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

const textures = new Map<string, HTMLCanvasElement>();
/** Mảng mây/sương rải hạt: `cut` càng cao càng thưa. */
function cloudTexture(key: string, rgb: readonly number[], cut: number, maxAlpha: number, cells: number): HTMLCanvasElement {
  let img = textures.get(key);
  if (img) return img;
  const size = 192;
  const n = tileableNoise(size, cells, key.length * 13 + cells);
  const [c, g] = makeCanvas(size, size);
  const data = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = clamp((n[y * size + x] - cut) / (0.22), 0, 1);
      const level = Math.floor(v * 3 + (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 3;
      const i = (y * size + x) * 4;
      data.data[i] = rgb[0]; data.data[i + 1] = rgb[1]; data.data[i + 2] = rgb[2]; data.data[i + 3] = Math.round(Math.min(1, level) * maxAlpha * 255);
    }
  }
  g.putImageData(data, 0, 0);
  img = c;
  textures.set(key, c);
  return img;
}

function tileTexture(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, scale: number, ox: number, oy: number, viewW: number, viewH: number): void {
  const w = img.width * scale, h = img.height * scale;
  const sx = -Math.round(wrap(ox, w)), sy = -Math.round(wrap(oy, h));
  for (let y = sy; y < viewH; y += h) for (let x = sx; x < viewW; x += w) ctx.drawImage(img, x, y, w, h);
}

/**
 * Lát texture vào đúng một hình chữ nhật trên màn hình (không cần clip): cắt chỗ texture lặp lại thành vài mảnh.
 * `ox`,`oy` là độ lệch của texture (px màn hình).
 */
export function blitWrapped(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, scale: number, ox: number, oy: number, dx: number, dy: number, dw: number, dh: number): number {
  const pw = img.width * scale, ph = img.height * scale;
  if (!(pw > 0 && ph > 0 && dw > 0 && dh > 0)) return 0;
  let calls = 0;
  for (let y = dy, v = wrap(dy + oy, ph); y < dy + dh - 0.01;) {
    const hh = Math.min(dy + dh - y, ph - v);
    for (let x = dx, u = wrap(dx + ox, pw); x < dx + dw - 0.01;) {
      const ww = Math.min(dx + dw - x, pw - u);
      ctx.drawImage(img, u / scale, v / scale, ww / scale, hh / scale, x, y, ww, hh);
      calls++;
      x += ww; u = 0;
    }
    y += hh; v = 0;
  }
  return calls;
}

// ------------------------------------------------------------------ bóng mây, mây cao

const CLOUD: Partial<Record<Theme, { rgb: readonly number[]; alpha: number; speed: number }>> = {
  meadow: { rgb: [20, 34, 52], alpha: 0.2, speed: 1 },
  snow: { rgb: [52, 74, 112], alpha: 0.17, speed: 1.3 },
  desert: { rgb: [78, 48, 24], alpha: 0.13, speed: 0.8 },
  volcano: { rgb: [26, 14, 18], alpha: 0.26, speed: 0.7 },
  aurora: { rgb: [20, 34, 70], alpha: 0.15, speed: 0.8 },
};

/** Bóng mây trôi trên mặt đất (vẽ trước lớp sáng): mảng to, trôi chậm theo gió. */
export function drawCloudShadows(v: WeatherView): void {
  const spec = CLOUD[v.theme];
  if (!spec || (v.day.night && v.theme !== 'volcano')) return;
  const img = cloudTexture(`cloud-${v.theme}`, spec.rgb, 0.52, spec.alpha, 3);
  const t = reducedMotion() ? 0 : v.nowMs / 1000;
  const [dx, dy] = WIND_DIR[v.theme] ?? [1, 0.3];
  tileTexture(v.ctx, img, 7, v.camX - t * 15 * spec.speed * dx, v.camY - t * 15 * spec.speed * dy, v.viewW, v.viewH);
}

const HIGH: Partial<Record<Theme, { rgb: readonly number[]; alpha: number }>> = {
  meadow: { rgb: [255, 255, 255], alpha: 0.06 },
  snow: { rgb: [246, 250, 255], alpha: 0.09 },
  desert: { rgb: [255, 246, 226], alpha: 0.045 },
  aurora: { rgb: [226, 240, 255], alpha: 0.07 },
  volcano: { rgb: [44, 28, 32], alpha: 0.1 },
};

/**
 * Mây cao bay ngang trước mặt máy quay: trôi nhanh hơn mặt đất khi camera đi (gần máy quay hơn), rất mờ.
 * Đứng ở chỗ ngắm cảnh (camera kéo ra xa) thì mây rõ hơn, cho cảm giác đang ở trên cao.
 */
export function drawHighClouds(v: WeatherView): void {
  const spec = HIGH[v.theme];
  if (!spec) return;
  const lift = clamp((1 - (v.zoom ?? 1)) / 0.2, 0, 1);
  const alpha = spec.alpha * (0.55 + lift * 1.1) * (v.day.night && v.theme !== 'volcano' ? 0.35 : 1);
  if (alpha < 0.01 || (v.tier ?? 2) === 0) return;
  const img = cloudTexture(`high-${v.theme}`, spec.rgb, 0.57, 0.85, 2);
  const t = reducedMotion() ? 0 : v.nowMs / 1000;
  v.ctx.globalAlpha = alpha;
  tileTexture(v.ctx, img, 9, v.camX * 1.35 - v.wind * 0.9 - t * 4, v.camY * 1.35 - t * 2, v.viewW, v.viewH);
  v.ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ cỏ lay, mặt nước

const SWAY: Partial<Record<Theme, number>> = { meadow: 1, night: 0.8, underwater: 1.2, desert: 0.8, aurora: 0.6, snow: 0.6, volcano: 0.5 };
/** Màu ánh lên trên ngọn cỏ khi đợt gió đi qua. */
const SHEEN: Partial<Record<Theme, string>> = {
  meadow: '232,255,196', night: '206,186,255', underwater: '176,255,232', desert: '255,240,196', aurora: '240,250,255', snow: '255,255,255',
};

/**
 * Gió làm cỏ cao lay: cắt lại đúng mảng cỏ của nền thành dải ngang rồi đẩy lệch theo sóng gió.
 * Đợt gió (`gustFront`) chạy qua đồng thì cỏ ngả mạnh và ngọn cỏ ánh lên thành vệt sáng.
 */
export function drawGrassSway(v: WeatherView, terrain: HTMLImageElement, x0: number, x1: number, y0: number, y1: number, rustle?: { x: number; y: number; power: number }): void {
  const strength = SWAY[v.theme] ?? 0;
  if (!strength || reducedMotion()) return;
  const { ctx, tmj, camX, camY } = v;
  const grid = tmj.layers[0].data;
  const t = v.nowMs / 1000;
  const gust = 0.55 + gustAt(v.nowMs) * 1.5;
  const dir = WIND_DIR[v.theme] ?? WIND_DIR.meadow;
  const sheen = SHEEN[v.theme];
  const fine = (v.tier ?? 2) > 0;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const gid = grid[ty * tmj.width + tx];
      if (gid !== 2 && !(gid === 1 && sheen && fine)) continue;
      const front = gustFront(tx, ty, t, dir) * (0.6 + gustAt(v.nowMs) * 0.6);
      const wx = tx * TILE, wy = ty * TILE, sx = wx - camX, sy = wy - camY;
      if (gid === 1) {
        // cỏ thấp: không lay, chỉ ánh lên khi đợt gió đi qua
        if (front > 0.3) {
          ctx.fillStyle = `rgba(${sheen},${(front * 0.16).toFixed(2)})`;
          const k = (tx * 7 + ty * 13) % 11;
          ctx.fillRect(sx + 3 + k, sy + 6 + (k * 3) % 18, 4 + (k % 4), 1);
          ctx.fillRect(sx + 14 + (k * 5) % 12, sy + 3 + (k * 7) % 22, 3 + (k % 3), 1);
        }
        continue;
      }
      const wave = Math.sin(t * 2.1 - tx * 0.62 - ty * 0.28) + 0.45 * Math.sin(t * 3.7 + tx * 1.3 + ty * 0.9);
      let push = wave * 0.75 * gust * strength + front * 2.6 * strength;
      if (rustle) {
        const d = Math.hypot(tx - rustle.x, ty - rustle.y);
        if (d < 1.6) push += Math.sin(t * 22 + tx * 3) * rustle.power * (1.6 - d) * 1.6;
      }
      const top = Math.round(push * 1.35), mid = Math.round(push * 0.7);
      if (top || mid) {
        // dải cao lệch nhiều, dải giữa lệch ít; gốc cỏ đứng yên
        if (top) ctx.drawImage(terrain, wx, wy, TILE, 9, sx + top, sy, TILE, 9);
        if (mid) ctx.drawImage(terrain, wx, wy + 9, TILE, 8, sx + mid, sy + 9, TILE, 8);
        if (top) ctx.drawImage(terrain, wx, wy + 17, TILE, 7, sx + top, sy + 17, TILE, 7);
      }
      if (sheen && front > 0.25) {
        ctx.fillStyle = `rgba(${sheen},${(front * 0.3).toFixed(2)})`;
        const k = (tx * 5 + ty * 11) % 9;
        ctx.fillRect(sx + 2 + k + top, sy + 2 + (k % 4), 5 + (k % 5), 1);
        ctx.fillRect(sx + 16 + (k * 3) % 10 + top, sy + 5 + (k % 3), 4 + (k % 3), 1);
      }
    }
  }
}

const WATER: Record<Theme, { hi: string; mid: string; glow?: boolean }> = {
  meadow: { hi: '236,248,255', mid: '150,205,235' }, snow: { hi: '255,255,255', mid: '190,226,250' },
  desert: { hi: '240,255,250', mid: '130,220,205' }, underwater: { hi: '190,255,246', mid: '90,190,220' },
  volcano: { hi: '255,244,170', mid: '255,150,60', glow: true }, night: { hi: '230,200,255', mid: '150,110,230' },
  aurora: { hi: '190,255,230', mid: '110,190,235' },
};

/** Gợn sáng chạy trên ô nước / dung nham, ban ngày thêm đốm nắng lấp lánh. */
export function drawWaterTile(v: WeatherView, sx: number, sy: number, tx: number, ty: number): void {
  const { ctx } = v;
  const w = WATER[v.theme] ?? WATER.meadow;
  const id = (tx * 73 + ty * 121) % 101;
  const beat = Math.floor(v.nowMs / (w.glow ? 210 : 150));
  const step = (id + beat) % 17;
  if (step < 8) {
    const a = Math.sin((step / 8) * Math.PI);
    const x = sx + 2 + ((id * 7 + Math.floor(beat / 2)) % 18), y = sy + 4 + ((id * 13) % 24);
    ctx.fillStyle = `rgba(${w.mid},${(0.34 * a).toFixed(2)})`;
    ctx.fillRect(x - 2, y + 1, 9 + (id % 5), 1);
    ctx.fillStyle = `rgba(${w.hi},${(0.5 * a).toFixed(2)})`;
    ctx.fillRect(x, y, 5 + (id % 4), 1);
  }
  // đốm nắng: nhiều hơn khi trời sáng, nhất là lúc nắng xiên
  const sunny = !w.glow && !v.day.night && v.day.dark < 0.4;
  if (id % 9 === 0 || (sunny && id % 5 === 2)) {
    const k = wrap(v.nowMs / (sunny ? 1300 : 1900) + id * 0.13, 1);
    if (k < 0.18) {
      const a = Math.sin((k / 0.18) * Math.PI) * (sunny ? 1 : 0.85);
      const x = sx + 8 + (id % 15), y = sy + 8 + (id % 13);
      ctx.fillStyle = `rgba(${w.hi},${a.toFixed(2)})`;
      ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5);
    }
  }
}

// ------------------------------------------------------------------ trời phản chiếu trên mặt nước

/** Màu mây phản chiếu theo giờ; `undefined` = miền này không có trời để soi (dưới biển, dung nham). */
function reflectionTint(theme: Theme, day: Daylight): { rgb: readonly [number, number, number]; alpha: number } | undefined {
  if (theme === 'underwater' || theme === 'volcano') return undefined;
  if (theme === 'aurora') return { rgb: [150, 255, 214], alpha: 0.12 };
  if (theme === 'night') return { rgb: [196, 170, 255], alpha: 0.08 };
  if (day.night) return { rgb: [150, 166, 220], alpha: 0.07 };
  if (day.glow > 0.2) return { rgb: [255, Math.round(lerp(236, 186, day.glow)), Math.round(lerp(220, 150, day.glow))], alpha: 0.13 + day.glow * 0.1 };
  return { rgb: [255, 255, 255], alpha: 0.2 };
}

function starTexture(): HTMLCanvasElement {
  let img = textures.get('stars');
  if (img) return img;
  const size = 128;
  const [c, g] = makeCanvas(size, size);
  const data = g.createImageData(size, size);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(i * 3.1) * size), y = Math.floor(hash(i * 7.7) * size);
    const bright = hash(i * 5.3) > 0.75;
    const put = (px: number, py: number, a: number) => { const k = ((py & (size - 1)) * size + (px & (size - 1))) * 4; data.data[k] = 255; data.data[k + 1] = 250; data.data[k + 2] = 230; data.data[k + 3] = a; };
    put(x, y, 255);
    if (bright) { put(x + 1, y, 120); put(x - 1, y, 120); put(x, y + 1, 120); put(x, y - 1, 120); }
  }
  g.putImageData(data, 0, 0);
  img = c;
  textures.set('stars', c);
  return img;
}

/**
 * Trời soi trên mặt nước: mây trôi (ban ngày), sao lấp lánh (ban đêm), màu cực quang.
 * Cảnh soi trôi chậm bằng nửa mặt đất khi camera đi, nên nhìn như ở rất xa bên dưới.
 * `runs` là các đoạn nước liền nhau trong khung nhìn: [ô đầu, ô cuối, hàng] lặp lại.
 * `pass`: 'under' trước lớp sáng (mây), 'over' sau lớp sáng (sao, cực quang để luôn sáng).
 */
export function drawSkyReflection(v: WeatherView, runs: readonly number[], pass: 'under' | 'over'): number {
  const tint = reflectionTint(v.theme, v.day);
  if (!tint || !runs.length || (v.tier ?? 2) === 0) return 0;
  const { ctx } = v;
  const t = reducedMotion() ? 0 : v.nowMs / 1000;
  // mặt đất trôi đúng bằng camera; cảnh soi chỉ trôi một nửa nên trông như ở rất xa
  const ox = v.camX * 0.5 + t * 5, oy = v.camY * 0.5 + t * 1.6;
  let calls = 0;
  const each = (img: HTMLCanvasElement, scale: number, oxx: number, oyy: number) => {
    for (let i = 0; i + 2 < runs.length; i += 3) {
      const x0 = runs[i] * TILE - v.camX, x1 = (runs[i + 1] + 1) * TILE - v.camX, y = runs[i + 2] * TILE - v.camY;
      // chừa mép bờ vài px để không đè lên bờ cỏ trong ảnh nền
      calls += blitWrapped(ctx, img, scale, oxx, oyy, x0 + 3, y + 2, x1 - x0 - 6, TILE - 3);
    }
  };
  if (pass === 'under') {
    if (v.day.night && v.theme !== 'aurora' && v.theme !== 'night') return 0;
    const img = cloudTexture(`refl-${tint.rgb.join()}`, tint.rgb, 0.5, 1, 3);
    ctx.globalAlpha = tint.alpha;
    each(img, 4, ox, oy);
    ctx.globalAlpha = 1;
    return calls;
  }
  const starry = v.day.night || v.theme === 'night' || v.theme === 'aurora';
  if (!starry) return 0;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.32 + 0.12 * Math.sin(t * 1.7);
  each(starTexture(), 1, ox * 0.9, oy * 0.9);
  if (v.theme === 'aurora') {
    ctx.globalAlpha = 0.16 + 0.06 * Math.sin(t * 0.6);
    each(cloudTexture('refl-aurora', [90, 255, 180], 0.46, 1, 2), 5, ox * 1.1, oy * 0.6);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  return calls;
}

// ------------------------------------------------------------------ thác nước

export interface Fall { x: number; y: number; w: number; h: number; sand: boolean }
const FALL_TYPES = new Set(['cascade', 'waterfall', 'falls', 'sandfall', 'sand_fall', 'sand-fall']);
const fallCache = new WeakMap<TiledTmjMap, Fall[]>();

/**
 * Thác trên bản đồ: object `cascade`, `waterfall`, `falls` (hoặc `sandfall` cho thác cát) ở các lớp object.
 * Hình chữ nhật: thân thác, bọt ở mép dưới. Điểm: thác rộng 1,5 ô cao 2 ô, điểm là giữa thác.
 */
export function fallsOf(tmj: TiledTmjMap): readonly Fall[] {
  let list = fallCache.get(tmj);
  if (list) return list;
  list = [];
  for (const layer of tmj.layers) {
    for (const o of layer.objects ?? []) {
      if (!FALL_TYPES.has(o.type) || !Number.isFinite(o.x + o.y)) continue;
      const sand = o.type.startsWith('sand');
      if (o.width && o.height) list.push({ x: o.x, y: o.y, w: o.width, h: o.height, sand });
      else list.push({ x: o.x - 24, y: o.y - 40, w: 48, h: 64, sand });
    }
  }
  fallCache.set(tmj, list);
  return list;
}

/** nhịp gần nhất đã thả gợn nước, mỗi thác một nhịp */
const fallSlot = new WeakMap<Fall, number>();

/** Thân thác chảy, bọt trắng và hơi nước ở chân thác, giọt nước bắn. Chỉ thác trong khung nhìn. */
export function drawFalls(v: WeatherView): number {
  const falls = fallsOf(v.tmj);
  if (!falls.length) return 0;
  const { ctx } = v;
  const t = reducedMotion() ? 0 : v.nowMs / 1000;
  const tier = v.tier ?? 2;
  let drawn = 0;
  for (const f of falls) {
    const x = f.x - v.camX, y = f.y - v.camY;
    if (x > v.viewW + 40 || y > v.viewH + 60 || x + f.w < -40 || y + f.h < -60) continue;
    drawn++;
    const hi = f.sand ? '255,236,190' : '240,252,255', lo = f.sand ? '214,178,112' : '170,224,246';
    // dòng chảy: vệt sáng chạy xuống
    const cols = Math.max(3, Math.round(f.w / 4));
    for (let i = 0; i < cols; i++) {
      const cx = Math.round(x + 2 + ((i + 0.5) / cols) * (f.w - 4) + (hash(i * 3.3) - 0.5) * 2);
      for (let j = 0; j < 2; j++) {
        const speed = 70 + hash(i * 7.1 + j) * 50;
        const len = 5 + Math.round(hash(i + j * 9.7) * 7);
        const yy = wrap(t * speed + hash(i * 5.7 + j * 2.1) * f.h, f.h + len) - len;
        const top = Math.max(0, yy), bottom = Math.min(f.h - 4, yy + len);
        if (bottom <= top) continue;
        ctx.fillStyle = `rgba(${j ? lo : hi},${j ? 0.4 : 0.6})`;
        ctx.fillRect(cx, Math.round(y + top), 1, Math.round(bottom - top));
      }
    }
    // bọt ở chân thác
    const by = y + f.h - 4;
    const foam = particleBudget(14, tier, reducedMotion());
    for (let i = 0; i < foam; i++) {
      const k = wrap(t * (0.9 + hash(i) * 0.6) + hash(i * 3.7), 1);
      const fx = x - 6 + hash(i * 2.9) * (f.w + 12);
      const fy = by + Math.sin(k * Math.PI) * -6 + hash(i * 4.1) * 6;
      const s = k < 0.5 ? 3 : 2;
      ctx.fillStyle = `rgba(${hi},${(0.85 - k * 0.6).toFixed(2)})`;
      ctx.fillRect(Math.round(fx), Math.round(fy), s, s - 1);
    }
    // giọt bắn ra hai bên
    const spray = particleBudget(8, tier, reducedMotion());
    for (let i = 0; i < spray; i++) {
      const k = wrap(t * 1.4 + hash(i * 6.1), 1);
      const side = i % 2 ? 1 : -1;
      const sx0 = x + f.w / 2 + side * (f.w / 2) * hash(i * 1.9);
      ctx.fillStyle = `rgba(${hi},${(1 - k).toFixed(2)})`;
      ctx.fillRect(Math.round(sx0 + side * k * 14), Math.round(by - 4 - Math.sin(k * Math.PI) * 10 + k * 6), 1, 1);
    }
    // hơi nước bay lên
    if (!f.sand && tier > 0) {
      ctx.globalAlpha = 0.32;
      blitWrapped(ctx, cloudTexture('mist', [236, 248, 255], 0.48, 0.9, 4), 2, -t * 6, t * 14, x - 18, by - 22, f.w + 36, 30);
      ctx.globalAlpha = 1;
    }
    // gợn tròn trên mặt nước dưới chân thác, thỉnh thoảng
    if (!f.sand && !reducedMotion()) {
      const slot = Math.floor(v.nowMs / 520);
      if (fallSlot.get(f) !== slot) {
        fallSlot.set(f, slot);
        if (hash(slot * 1.3 + f.x) < 0.5) addRipple(f.x + hash(slot) * f.w, f.y + f.h + 4, v.nowMs, 10, 1100);
      }
    }
  }
  return drawn;
}

// ------------------------------------------------------------------ hạt trước mặt

function leaves(v: WeatherView): void {
  const { ctx, viewW, viewH } = v;
  const n = particleBudget(20 + Math.round(gustAt(v.nowMs) * 14), v.tier, reducedMotion());
  const dawn = v.day.hour < 11;
  const palette = dawn ? ['#f6c6d2', '#fbe3c4', '#e9a9c0'] : ['#c9d46a', '#8fb84f', '#e0c062'];
  const t = v.nowMs / 1000;
  for (let i = 0; i < n; i++) {
    const depth = 0.7 + hash(i) * 0.7;
    // lá bay theo đợt gió: gần đỉnh đợt thì vọt đi nhanh hơn
    const x = Math.round(wrap(hash(i * 3) * (viewW + 60) + v.wind * depth * 1.6 - v.camX * depth, viewW + 60) - 30);
    const y = Math.round(wrap(hash(i * 7) * (viewH + 60) + t * 20 * depth + Math.sin(v.nowMs / 900 + i) * 14 - v.camY * depth, viewH + 60) - 30);
    const spin = Math.floor(v.nowMs / 130 + i * 1.7) % 4;
    ctx.fillStyle = 'rgba(20,30,20,.18)';
    ctx.fillRect(x + 2, y + 10, 3, 1);
    ctx.fillStyle = palette[i % palette.length];
    if (spin === 0) { ctx.fillRect(x, y, 4, 2); ctx.fillRect(x + 1, y - 1, 2, 1); } else if (spin === 1) { ctx.fillRect(x, y, 2, 3); ctx.fillRect(x + 2, y + 1, 1, 1); } else if (spin === 2) { ctx.fillRect(x, y, 4, 1); } else { ctx.fillRect(x + 1, y - 1, 1, 4); ctx.fillRect(x, y, 2, 2); }
  }
}

function snow(v: WeatherView, amount: number, storm: number): void {
  const { ctx, viewW, viewH } = v;
  const t = v.nowMs / 1000;
  const n = particleBudget(90 * amount * (1 + storm * 1.1), v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    const layer = i % 3;
    const depth = [0.55, 0.85, 1.25][layer];
    const fall = [26, 40, 66][layer] * (1 + storm * 0.7);
    const x = Math.round(wrap(hash(i * 3.3) * (viewW + 20) + v.wind * depth * (0.5 + storm) + Math.sin(t * 1.3 + i) * 7 - v.camX * depth, viewW + 20) - 10);
    const y = Math.round(wrap(hash(i * 5.9) * (viewH + 20) + t * fall - v.camY * depth, viewH + 20) - 10);
    const s = layer + 1;
    // viền bóng xanh ở dưới bông tuyết: nhờ vậy vẫn thấy tuyết rơi trên nền trắng
    if (layer > 0) { ctx.fillStyle = layer === 1 ? 'rgba(84,112,160,.28)' : 'rgba(84,112,160,.42)'; ctx.fillRect(x + (s === 3 ? 1 : 0), y + s, s === 3 ? 2 : s, 1); if (s === 3) ctx.fillRect(x + 3, y + 1, 1, 2); }
    ctx.fillStyle = layer === 0 ? 'rgba(150,180,220,.62)' : layer === 1 ? 'rgba(236,244,255,.9)' : '#ffffff';
    if (s === 3) { ctx.fillRect(x, y + 1, 3, 1); ctx.fillRect(x + 1, y, 1, 3); } else ctx.fillRect(x, y, s, s);
  }
  if (storm > 0.15) {
    ctx.globalAlpha = storm * 0.55;
    tileTexture(ctx, cloudTexture('snow-veil', [232, 242, 255], 0.5, 0.5, 4), 4, v.camX * 1.1 - v.wind * 1.8, v.camY - t * 22, viewW, viewH);
    ctx.globalAlpha = 1;
  }
}

function sand(v: WeatherView, storm: number): void {
  const { ctx, viewW, viewH } = v;
  const n = particleBudget(40 * (0.6 + storm * 2.2), v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    const depth = 0.7 + hash(i * 1.7) * 0.8;
    const len = 4 + Math.round(hash(i * 9) * (8 + storm * 22));
    const x = wrap(hash(i * 3) * (viewW + 120) + v.wind * depth * (1.3 + storm) - v.camX * depth, viewW + 120) - 60;
    const y = wrap(hash(i * 7) * (viewH + 20) + Math.sin(v.nowMs / 700 + i) * 5 + v.wind * 0.1 - v.camY * depth, viewH + 20) - 10;
    ctx.fillStyle = i % 3 ? 'rgba(232,198,138,.5)' : 'rgba(255,232,184,.75)';
    ctx.fillRect(Math.round(x), Math.round(y), len, 1);
  }
  const haze = 0.16 + storm * 0.55;
  ctx.globalAlpha = haze;
  tileTexture(ctx, cloudTexture('sand-veil', [222, 178, 112], 0.46, 0.62, 3), 5, v.camX * 1.15 - v.wind * 1.1, v.camY * 1.1 - v.nowMs / 130, viewW, viewH);
  ctx.globalAlpha = 1;
}

function underwater(v: WeatherView): void {
  const { ctx, viewW, viewH } = v;
  const t = v.nowMs / 1000;
  // vân nước loang trên mọi vật
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.07;
  const ca = causticTexture();
  tileTexture(ctx, ca, 2, v.camX + Math.sin(t * 0.31) * 26 - t * 6, v.camY + t * 5, viewW, viewH);
  if ((v.tier ?? 2) > 0) tileTexture(ctx, ca, 3, v.camX - Math.sin(t * 0.23) * 30 + t * 7, v.camY - t * 4, viewW, viewH);
  // tia sáng xiên từ mặt nước
  const shaft = shaftTexture(1, [170, 240, 255]);
  for (let i = 0; i < 4; i++) {
    const a = 0.1 + 0.09 * Math.sin(t * 0.55 + i * 2.1);
    if (a < 0.03) continue;
    ctx.globalAlpha = a * (v.day.night ? 0.5 : 1);
    const x = wrap(i * 290 + Math.sin(t * 0.12 + i) * 60 - v.camX * 0.25, viewW + 320) - 220;
    ctx.drawImage(shaft, Math.round(x), -10, shaft.width * 4, Math.round(viewH * 0.95));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const n = particleBudget(26, v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    const depth = 0.7 + hash(i * 2.2) * 0.6;
    const s = 2 + Math.floor(hash(i * 5) * 4);
    const x = Math.round(wrap(hash(i * 3.1) * (viewW + 20) + Math.sin(t * 2 + i * 1.7) * 4 - v.camX * depth, viewW + 20) - 10);
    const y = Math.round(wrap(hash(i * 7.3) * (viewH + 40) - t * (22 + s * 7) - v.camY * depth, viewH + 40) - 20);
    ctx.fillStyle = 'rgba(170,240,255,.55)';
    ctx.fillRect(x + 1, y, s - 1, 1); ctx.fillRect(x + 1, y + s, s - 1, 1); ctx.fillRect(x, y + 1, 1, s - 1); ctx.fillRect(x + s, y + 1, 1, s - 1);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }
}

function causticTexture(): HTMLCanvasElement {
  let img = textures.get('caustic');
  if (img) return img;
  const size = 192;
  const a = tileableNoise(size, 6, 5), b = tileableNoise(size, 8, 11);
  const [c, g] = makeCanvas(size, size);
  const data = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const ridge = 1 - Math.abs(a[i] - b[i]) * 9;
    const on = ridge > 0.62 ? 255 : ridge > 0.4 ? 120 : 0;
    data.data[i * 4] = 150; data.data[i * 4 + 1] = 240; data.data[i * 4 + 2] = 255; data.data[i * 4 + 3] = on;
  }
  g.putImageData(data, 0, 0);
  img = c;
  textures.set('caustic', c);
  return img;
}

/** Dải sáng xiên. `lean` = 1 ngả sang phải khi đi xuống (nắng sáng), -1 ngả sang trái (nắng chiều). */
function shaftTexture(lean: 1 | -1, rgb: readonly number[]): HTMLCanvasElement {
  const key = `shaft${lean}|${rgb.join()}`;
  let img = textures.get(key);
  if (img) return img;
  const w = 70, h = 110;
  const [c, g] = makeCanvas(w, h);
  const data = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const center = lean === 1 ? 18 + y * 0.28 : w - 18 - y * 0.28, half = 9 + y * 0.12;
      const d = Math.abs(x - center) / half;
      if (d > 1) continue;
      const v = (1 - d) * (1 - y / h) ** 0.6;
      const level = Math.floor(v * 5 + (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 5;
      const i = (y * w + x) * 4;
      data.data[i] = rgb[0]; data.data[i + 1] = rgb[1]; data.data[i + 2] = rgb[2]; data.data[i + 3] = Math.round(Math.min(1, level) * 255);
    }
  }
  g.putImageData(data, 0, 0);
  img = c;
  textures.set(key, c);
  return img;
}

function ash(v: WeatherView, storm: number): void {
  const { ctx, viewW, viewH } = v;
  const t = v.nowMs / 1000;
  const n = particleBudget(34 * (1 + storm), v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    const depth = 0.7 + hash(i * 1.9) * 0.7;
    const x = wrap(hash(i * 3) * (viewW + 20) + v.wind * depth + Math.sin(t + i) * 10 - v.camX * depth, viewW + 20) - 10;
    const y = wrap(hash(i * 11) * (viewH + 20) + t * 18 * depth - v.camY * depth, viewH + 20) - 10;
    ctx.fillStyle = i % 2 ? 'rgba(122,110,114,.7)' : 'rgba(72,62,68,.75)';
    ctx.fillRect(Math.round(x), Math.round(y), 2, i % 3 ? 1 : 2);
  }
  ctx.globalAlpha = 0.16 + storm * 0.3;
  tileTexture(ctx, cloudTexture('smoke', [40, 26, 30], 0.5, 0.7, 3), 5, v.camX * 1.1 - v.wind, v.camY * 1.05 + t * 9, viewW, viewH);
  ctx.globalAlpha = 1;
}

/** Tàn lửa: vẽ sau lớp sáng để luôn rực. */
function embers(v: WeatherView): void {
  const { ctx, viewW, viewH } = v;
  const t = v.nowMs / 1000;
  const n = particleBudget(26, v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    const depth = 0.8 + hash(i * 2.7) * 0.6;
    const x = wrap(hash(i * 3.7) * (viewW + 20) + v.wind * 0.6 * depth + Math.sin(t * 1.6 + i * 2) * 12 - v.camX * depth, viewW + 20) - 10;
    const y = wrap(hash(i * 6.1) * (viewH + 40) - t * (30 + hash(i) * 34) - v.camY * depth, viewH + 40) - 20;
    const life = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 3);
    ctx.fillStyle = life > 0.6 ? '#ffe08a' : life > 0.25 ? '#ff9a3c' : '#c8462a';
    ctx.fillRect(Math.round(x), Math.round(y), life > 0.5 ? 2 : 1, 2);
    if (i % 5 === 0) drawGlow(ctx, x, y, 10, [255, 140, 60], 0.3 * life);
  }
}

function fireflies(v: WeatherView, count: number, rgb: readonly [number, number, number]): void {
  const { ctx, viewW, viewH } = v;
  const n = particleBudget(count, v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    // bay lượn quanh một chỗ cố định trên bản đồ, lặp theo ô lưới lớn để chỗ nào cũng có
    const gx = wrap(hash(i * 3.9) * 900 - v.camX + Math.sin(v.nowMs / 1900 + i * 2.2) * 34 + Math.sin(v.nowMs / 830 + i) * 9, viewW + 80) - 40;
    const gy = wrap(hash(i * 8.3) * 700 - v.camY + Math.cos(v.nowMs / 1600 + i * 1.4) * 24 + Math.sin(v.nowMs / 610 + i * 2) * 6, viewH + 80) - 40;
    const pulse = Math.max(0, Math.sin(v.nowMs / 900 + i * 2.6));
    if (pulse < 0.08) continue;
    drawGlow(ctx, gx, gy, 12, rgb, 0.5 * pulse);
    ctx.fillStyle = `rgba(255,255,220,${pulse.toFixed(2)})`;
    ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 2, 2);
  }
}

function fog(v: WeatherView): void {
  const t = v.nowMs / 1000;
  const img = cloudTexture('fog', [176, 158, 214], 0.5, 0.42, 4);
  v.ctx.globalAlpha = 0.34;
  tileTexture(v.ctx, img, 5, v.camX * 1.05 - t * 8, v.camY - t * 2, v.viewW, v.viewH);
  if ((v.tier ?? 2) > 0) {
    v.ctx.globalAlpha = 0.22;
    tileTexture(v.ctx, img, 7, v.camX * 1.2 + t * 11, v.camY * 1.1, v.viewW, v.viewH);
  }
  v.ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ cực quang

const AURORA_BANDS = [
  { base: 0.16, amp: 26, freq: 0.0042, speed: 0.00021, color: [90, 255, 170], height: 130, alpha: 0.3 },
  { base: 0.28, amp: 34, freq: 0.0031, speed: -0.00016, color: [70, 220, 235], height: 100, alpha: 0.22 },
  { base: 0.1, amp: 20, freq: 0.0056, speed: 0.00027, color: [170, 120, 255], height: 92, alpha: 0.22 },
  { base: 0.4, amp: 18, freq: 0.0049, speed: 0.00012, color: [250, 120, 210], height: 60, alpha: 0.13 },
] as const;
const auroraStrips = new Map<number, HTMLCanvasElement>();
let aurora: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; at: number } | null = null;

/** Màn cực quang: dựng ở 1/4 độ phân giải, 12 lần mỗi giây, rồi cộng sáng một lần. Trôi chậm theo camera như ở rất xa. */
function drawAurora(v: WeatherView): void {
  const w = Math.ceil(v.viewW / 4), h = Math.ceil(v.viewH / 4);
  if (!aurora) {
    const [canvas, ctx] = makeCanvas(w, h);
    aurora = { canvas, ctx, at: -1e9 };
  } else if (aurora.canvas.width !== w || aurora.canvas.height !== h) {
    // đổi cỡ thay vì tạo canvas mới (camera thu phóng làm khung nhìn đổi cỡ liên tục)
    aurora.canvas.width = w; aurora.canvas.height = h; aurora.at = -1e9;
  }
  if (v.nowMs - aurora.at > 82) {
    aurora.at = v.nowMs;
    const g = aurora.ctx;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const bands = (v.tier ?? 2) === 0 ? AURORA_BANDS.slice(0, 2) : AURORA_BANDS;
    bands.forEach((b, n) => {
      let strip = auroraStrips.get(n);
      if (!strip) {
        const [c, s] = makeCanvas(1, 40);
        for (let y = 0; y < 40; y++) {
          const k = y / 39; // 0 = ngọn, 1 = chân
          s.fillStyle = `rgba(${b.color.join()},${(Math.floor(k ** 1.8 * 7) / 7).toFixed(3)})`;
          s.fillRect(0, y, 1, 1);
        }
        strip = c;
        auroraStrips.set(n, c);
      }
      for (let x = 0; x < w; x++) {
        const wx = x * 4 + v.camX * 0.35;
        const wave = Math.sin(wx * b.freq + v.nowMs * b.speed * 6) * b.amp + Math.sin(wx * b.freq * 2.7 + v.nowMs * b.speed * 11) * b.amp * 0.4;
        const y = (v.viewH * b.base + wave) / 4;
        const flicker = 0.65 + 0.35 * Math.sin(wx * 0.021 + v.nowMs * 0.0013) * Math.sin(wx * 0.007 - v.nowMs * 0.0007);
        const tall = (b.height * (0.7 + 0.3 * Math.sin(wx * 0.013 + v.nowMs * 0.0009))) / 4;
        g.globalAlpha = b.alpha * flicker;
        g.drawImage(strip, x, Math.round(y - tall * 0.35), 1, Math.round(tall));
      }
    });
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  v.ctx.globalCompositeOperation = 'lighter';
  v.ctx.globalAlpha = v.day.night ? 1 : 0.7;
  v.ctx.drawImage(aurora.canvas, 0, 0, w, h, 0, 0, w * 4, h * 4);
  v.ctx.globalAlpha = 1;
  v.ctx.globalCompositeOperation = 'source-over';
}

function stardust(v: WeatherView): void {
  const colors = ['#5eead4', '#38bdf8', '#c084fc', '#f472b6', '#fde047'];
  const t = v.nowMs / 1000;
  const n = particleBudget(22, v.tier, reducedMotion());
  for (let i = 0; i < n; i++) {
    const depth = 0.4 + hash(i) * 0.5;
    const x = Math.round(wrap(hash(i * 3) * v.viewW + t * 6 * (i % 2 ? 1 : -0.7) - v.camX * depth, v.viewW));
    const y = Math.round(wrap(hash(i * 7) * v.viewH + t * 7 - v.camY * depth, v.viewH));
    const a = 0.35 + 0.5 * Math.max(0, Math.sin(t * 1.4 + i * 2));
    v.ctx.globalAlpha = a;
    v.ctx.fillStyle = colors[i % 5];
    v.ctx.fillRect(x, y, 2, 2);
    if (a > 0.7) { v.ctx.fillRect(x - 2, y, 6, 1); v.ctx.fillRect(x, y - 2, 1, 6); }
  }
  v.ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ nắng xiên bình minh, hoàng hôn

const RAYS: Partial<Record<Theme, { dawn: readonly number[]; dusk: readonly number[]; alpha: number }>> = {
  meadow: { dawn: [255, 222, 170], dusk: [255, 170, 110], alpha: 0.22 },
  snow: { dawn: [255, 236, 214], dusk: [255, 196, 170], alpha: 0.18 },
  desert: { dawn: [255, 226, 160], dusk: [255, 160, 96], alpha: 0.22 },
  aurora: { dawn: [214, 240, 255], dusk: [236, 206, 255], alpha: 0.14 },
  night: { dawn: [214, 196, 255], dusk: [214, 168, 255], alpha: 0.1 },
};

/**
 * Nắng xiên lúc bình minh và hoàng hôn: buổi sáng tia ngả một phía, buổi chiều ngả phía kia, màu ấm,
 * bụi nắng lơ lửng trong tia. Tia trôi chậm theo camera như nguồn sáng ở xa.
 */
export function drawSunRays(v: WeatherView): number {
  const spec = RAYS[v.theme];
  const g = v.day.glow;
  if (!spec || g < 0.05) return 0;
  const morning = v.day.hour < 12;
  const rgb = morning ? spec.dawn : spec.dusk;
  const shaft = shaftTexture(morning ? 1 : -1, rgb);
  const { ctx } = v;
  const t = reducedMotion() ? 0 : v.nowMs / 1000;
  const tier = v.tier ?? 2;
  const count = tier === 0 ? 2 : tier === 1 ? 3 : 5;
  const span = 300;
  ctx.globalCompositeOperation = 'lighter';
  const beams: { x: number; wide: number }[] = [];
  for (let i = 0; i < count; i++) {
    const wide = 6 + hash(i * 4.3) * 4;
    ctx.globalAlpha = g * spec.alpha * (0.75 + 0.25 * Math.sin(t * 0.4 + i * 2));
    const x = wrap(i * span + hash(i) * 90 - v.camX * 0.35, v.viewW + 420) - 300;
    beams.push({ x, wide });
    ctx.drawImage(shaft, Math.round(x), -20, Math.round(shaft.width * wide), v.viewH + 60);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  // bụi nắng: chấm sáng trôi chầm chậm, chỉ nằm trong tia (tâm tia đổi theo chiều cao, giống texture)
  const motes = particleBudget(18, tier, reducedMotion());
  for (let i = 0; i < motes && beams.length; i++) {
    const b = beams[i % beams.length];
    const y = wrap(hash(i * 5.1) * v.viewH + t * (4 + hash(i) * 6), v.viewH);
    const ty = ((y + 20) / (v.viewH + 60)) * 110; // hàng tương ứng trong texture 70×110
    const centre = morning ? 18 + ty * 0.28 : 70 - 18 - ty * 0.28;
    const x = b.x + centre * b.wide + Math.sin(t * 0.7 + i * 3) * 8 + (hash(i * 9.1) - 0.5) * 6 * b.wide;
    const a = g * (0.35 + 0.35 * Math.sin(t * 1.3 + i * 2.2));
    if (a < 0.05) continue;
    ctx.fillStyle = `rgba(${rgb.join()},${a.toFixed(2)})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  return count;
}

// ------------------------------------------------------------------ cảnh xa ngoài mép bản đồ

interface Backdrop { sky: readonly [string, string]; far: readonly number[]; near: readonly number[]; shape: 'peaks' | 'hills' | 'dunes' | 'cones' | 'spires' | 'reef'; tower?: boolean; glow?: readonly number[] }
const BACKDROP: Record<Theme, Backdrop> = {
  meadow: { sky: ['#7fb4e6', '#d8ecf6'], far: [148, 176, 206], near: [96, 140, 120], shape: 'hills', tower: true },
  snow: { sky: ['#9cc0e8', '#eef6ff'], far: [196, 214, 238], near: [150, 176, 214], shape: 'peaks' },
  desert: { sky: ['#e8a868', '#fbe2b0'], far: [214, 168, 120], near: [184, 132, 84], shape: 'dunes', tower: true },
  underwater: { sky: ['#0c3858', '#2a7a9a'], far: [30, 92, 118], near: [18, 64, 88], shape: 'reef' },
  volcano: { sky: ['#2a1418', '#7a3424'], far: [72, 40, 40], near: [44, 26, 30], shape: 'cones', glow: [255, 120, 50] },
  night: { sky: ['#1a1636', '#4a3a7a'], far: [62, 54, 104], near: [36, 30, 66], shape: 'spires', tower: true },
  aurora: { sky: ['#0e1a3a', '#2c4a7a'], far: [120, 150, 196], near: [70, 96, 140], shape: 'peaks' },
};
const STRIP_W = 512, STRIP_H = 128;

/** Độ cao (0..1) của dãy núi tại cột x, lặp lại theo chu kỳ STRIP_W để lát được. */
function ridge(shape: Backdrop['shape'], x: number, seed: number): number {
  const p = (n: number, ph: number) => Math.sin((x / STRIP_W) * Math.PI * 2 * n + ph + seed);
  switch (shape) {
    case 'peaks': return 0.55 + 0.25 * Math.abs(p(3, 0.4)) + 0.14 * Math.abs(p(7, 1.1)) + 0.06 * p(17, 2);
    case 'hills': return 0.32 + 0.16 * p(2, 0.2) + 0.08 * p(5, 1.3) + 0.03 * p(13, 0.7);
    case 'dunes': return 0.26 + 0.12 * Math.abs(p(3, 0.9)) + 0.06 * p(7, 0.3);
    case 'cones': return 0.3 + 0.5 * Math.max(0, 1 - Math.abs(Math.sin((x / STRIP_W) * Math.PI * 2 + seed)) * 2.4) + 0.06 * p(9, 1.4);
    case 'spires': return 0.34 + 0.1 * p(3, 0.6) + (Math.abs(p(11, seed)) > 0.93 ? 0.4 : 0);
    default: return 0.3 + 0.2 * Math.abs(p(5, 0.5)) + 0.1 * Math.abs(p(13, 1.9));
  }
}

function backdropStrip(theme: Theme, layer: 'far' | 'near'): HTMLCanvasElement {
  const key = `bd-${theme}-${layer}`;
  let img = textures.get(key);
  if (img) return img;
  const spec = BACKDROP[theme] ?? BACKDROP.meadow;
  const rgb = spec[layer];
  const [c, g] = makeCanvas(STRIP_W, STRIP_H);
  const data = g.createImageData(STRIP_W, STRIP_H);
  const seed = layer === 'far' ? 0.7 : 2.3;
  const scale = layer === 'far' ? 1 : 0.72;
  const put = (x: number, y: number, r: number, gg: number, b: number) => {
    if (x < 0 || y < 0 || x >= STRIP_W || y >= STRIP_H) return;
    const i = (y * STRIP_W + x) * 4; data.data[i] = r; data.data[i + 1] = gg; data.data[i + 2] = b; data.data[i + 3] = 255;
  };
  for (let x = 0; x < STRIP_W; x++) {
    const top = Math.round(STRIP_H * (1 - ridge(spec.shape, x, seed) * scale));
    for (let y = Math.max(0, top); y < STRIP_H; y++) {
      // sáng hơn ở đỉnh (khí quyển), sườn có vệt sáng theo hướng nắng
      const depth = (y - top) / STRIP_H;
      const lit = spec.shape === 'peaks' && depth < 0.18 && ((x + y) % 7 < 3) ? 30 : 0;
      const snowcap = spec.shape === 'peaks' && depth < 0.06 ? 50 : 0;
      const k = 1.08 - depth * 0.35 + (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.06;
      put(x, y, Math.min(255, rgb[0] * k + lit + snowcap), Math.min(255, rgb[1] * k + lit + snowcap), Math.min(255, rgb[2] * k + lit + snowcap));
    }
    if (spec.glow && top < STRIP_H * 0.45) for (let y = top; y < top + 3; y++) put(x, y, spec.glow[0], spec.glow[1], spec.glow[2]);
  }
  // tháp xa
  if (spec.tower && layer === 'near') {
    for (const tx of [96, 330]) {
      const base = Math.round(STRIP_H * (1 - ridge(spec.shape, tx, seed) * scale));
      for (let y = base - 34; y < base + 2; y++) for (let x = tx - 3; x <= tx + 3; x++) put(x, y, rgb[0] * 0.8, rgb[1] * 0.8, rgb[2] * 0.8);
      for (let i = 0; i < 9; i++) for (let x = tx - 4 + Math.floor(i / 2); x <= tx + 4 - Math.floor(i / 2); x++) put(x, base - 34 - i, rgb[0] * 0.7, rgb[1] * 0.7, rgb[2] * 0.7);
      put(tx, base - 26, 255, 226, 150); put(tx, base - 25, 255, 226, 150);
    }
  }
  g.putImageData(data, 0, 0);
  img = c;
  textures.set(key, c);
  return img;
}

function skyStrip(theme: Theme): HTMLCanvasElement {
  const key = `sky-${theme}`;
  let img = textures.get(key);
  if (img) return img;
  const [top, bottom] = (BACKDROP[theme] ?? BACKDROP.meadow).sky;
  const a = parseInt(top.slice(1), 16), b = parseInt(bottom.slice(1), 16);
  const [c, g] = makeCanvas(4, 96);
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 4; x++) {
      const k = clamp(y / 95 + (BAYER4[(y & 3) * 4 + x] / 16 - 0.5) * 0.08, 0, 1);
      const ch = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, Math.floor(k * 8) / 8));
      g.fillStyle = `rgb(${ch(16)},${ch(8)},${ch(0)})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  img = c;
  textures.set(key, c);
  return img;
}

/** Khung nhìn có lộ ra ngoài mép bản đồ không (khi đó mới cần vẽ cảnh xa). */
export function viewLeavesMap(camX: number, camY: number, viewW: number, viewH: number, worldW: number, worldH: number): boolean {
  return camX < 0 || camY < 0 || camX + viewW > worldW || camY + viewH > worldH;
}

/**
 * Cảnh xa ngoài mép bản đồ: trời, dãy núi xa và gần trôi chậm theo camera (thị sai), tháp xa, mây.
 * Đường chân trời nằm ở mép bắc bản đồ. Chỉ vẽ khi khung nhìn lộ ra ngoài bản đồ.
 */
export function drawBackdrop(v: WeatherView, worldW: number, worldH: number): boolean {
  if (!viewLeavesMap(v.camX, v.camY, v.viewW, v.viewH, worldW, worldH)) return false;
  const spec = BACKDROP[v.theme] ?? BACKDROP.meadow;
  const { ctx } = v;
  const horizon = Math.round(-v.camY); // mép bắc bản đồ trên màn hình
  ctx.fillStyle = spec.sky[0];
  ctx.fillRect(0, 0, v.viewW, v.viewH);
  const skyH = Math.max(60, Math.min(v.viewH, horizon + 40));
  ctx.drawImage(skyStrip(v.theme), 0, 0, 4, 96, 0, Math.min(0, horizon + 40 - skyH), v.viewW, skyH);
  ctx.fillStyle = spec.sky[1];
  if (horizon + 40 < v.viewH) ctx.fillRect(0, horizon + 40, v.viewW, v.viewH - horizon - 40);
  const t = reducedMotion() ? 0 : v.nowMs / 1000;
  // mây xa
  if ((v.tier ?? 2) > 0) {
    ctx.globalAlpha = v.theme === 'underwater' ? 0.12 : 0.4;
    const cloud = cloudTexture(`bd-cloud-${v.theme}`, v.theme === 'volcano' ? [60, 30, 30] : [255, 255, 255], 0.55, 0.8, 2);
    blitWrapped(ctx, cloud, 3, v.camX * 0.08 + t * 3, 0, 0, Math.max(0, horizon - 150), v.viewW, Math.max(0, Math.min(140, horizon + 10)));
    ctx.globalAlpha = 1;
  }
  // hai lớp núi: xa trôi chậm, gần trôi nhanh hơn một chút
  for (const [layer, para, scale, lift] of [['far', 0.12, 2, 30], ['near', 0.28, 2, 6]] as const) {
    const img = backdropStrip(v.theme, layer);
    const w = STRIP_W * scale, h = STRIP_H * scale;
    const y = horizon - h + lift + Math.round(v.camY * para * 0.25);
    if (y > v.viewH || y + h < 0) continue;
    for (let x = -Math.round(wrap(v.camX * para, w)); x < v.viewW; x += w) ctx.drawImage(img, x, y, w, h);
    // chân dãy núi tan vào sương
    ctx.fillStyle = spec.sky[1];
    if (y + h < v.viewH) ctx.fillRect(0, y + h, v.viewW, Math.max(0, Math.min(v.viewH, horizon + 40) - y - h));
  }
  return true;
}

// ------------------------------------------------------------------ gọi theo lớp

/** Hạt nằm dưới lớp sáng (bị tối theo đêm). */
export function drawWeatherUnder(v: WeatherView): void {
  const storm = stormAt(v.nowMs, v.theme);
  if (v.theme === 'meadow') leaves(v);
  else if (v.theme === 'snow') snow(v, 1, storm);
  else if (v.theme === 'desert') sand(v, storm);
  else if (v.theme === 'volcano') ash(v, storm);
  else if (v.theme === 'night') fog(v);
  else if (v.theme === 'aurora') snow(v, 0.4, storm * 0.4);
  if ((v.tier ?? 2) > 0) worldFx.drawAmbient(v, 'under');
}

/** Hạt phát sáng nằm trên lớp sáng. */
export function drawWeatherOver(v: WeatherView): void {
  if ((v.tier ?? 2) > 0) worldFx.drawAmbient(v, 'over');
  if (v.theme === 'underwater') underwater(v);
  else if (v.theme === 'volcano') embers(v);
  else if (v.theme === 'night') fireflies(v, 26, [214, 190, 110]);
  else if (v.theme === 'aurora') { drawAurora(v); stardust(v); } else if (v.theme === 'meadow' && (v.day.night || v.day.dark > 0.55)) fireflies(v, 18, [190, 224, 90]);
  else if (v.theme === 'desert' && v.day.night) fireflies(v, 10, [255, 220, 150]);
  drawSunRays(v);
}

// ------------------------------------------------------------------ nước phát sáng

/** Ô nước phát sáng (dung nham, nước cực quang, nước rừng đêm) để thắp lớp sáng ban đêm. Chia lưới 512 px để chỉ lấy chỗ gần khung nhìn. */
interface GlowIndex { all: { x: number; y: number }[]; grid: Map<number, { x: number; y: number }[]> }
const glowCache = new WeakMap<TiledTmjMap, GlowIndex>();
const GLOW_CELL = 512;
function glowIndex(tmj: TiledTmjMap): GlowIndex {
  let index = glowCache.get(tmj);
  if (index) return index;
  index = { all: [], grid: new Map() };
  for (let y = 1; y < tmj.height; y += 3) {
    for (let x = 1; x < tmj.width; x += 3) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (gidAt(tmj, x + dx, y + dy) === 5) n++;
      if (n < 4) continue;
      const p = { x: x * TILE + 16, y: y * TILE + 16 };
      index.all.push(p);
      const key = Math.floor(p.y / GLOW_CELL) * 4096 + Math.floor(p.x / GLOW_CELL);
      const cell = index.grid.get(key);
      if (cell) cell.push(p); else index.grid.set(key, [p]);
    }
  }
  glowCache.set(tmj, index);
  return index;
}
const glows = (theme: Theme) => theme === 'volcano' || theme === 'night' || theme === 'aurora';

export function glowingWater(tmj: TiledTmjMap, theme: Theme): readonly { x: number; y: number }[] {
  return glows(theme) ? glowIndex(tmj).all : [];
}

/** Như glowingWater nhưng chỉ những điểm trong khung (px thế giới) mở rộng `pad`. */
export function glowingWaterNear(tmj: TiledTmjMap, theme: Theme, x0: number, y0: number, x1: number, y1: number, pad = 120): { x: number; y: number }[] {
  if (!glows(theme)) return [];
  const { grid } = glowIndex(tmj);
  const out: { x: number; y: number }[] = [];
  for (let cy = Math.floor((y0 - pad) / GLOW_CELL); cy <= Math.floor((y1 + pad) / GLOW_CELL); cy++) {
    for (let cx = Math.floor((x0 - pad) / GLOW_CELL); cx <= Math.floor((x1 + pad) / GLOW_CELL); cx++) {
      for (const p of grid.get(cy * 4096 + cx) ?? []) if (p.x > x0 - pad && p.x < x1 + pad && p.y > y0 - pad && p.y < y1 + pad) out.push(p);
    }
  }
  return out;
}
