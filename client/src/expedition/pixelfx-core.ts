/**
 * Kho hiệu ứng pixelfx đã nướng sẵn: mục lục, nạp lười, chọn khung, vẽ lên canvas 2D. Không dùng three.js,
 * nên bản đồ và giao diện nhập từ đây (hoặc từ `pixelfx-player.ts`, nơi xuất lại mọi thứ).
 *
 * Nguồn: tools/expedition/pixelfx (MIT, © 2026 Patch, © 2026 Hugo Duprez), nướng bằng bake.mjs.
 * Thiếu mục lục hay thiếu ảnh thì bỏ qua êm, không bao giờ ném lỗi ra vòng vẽ.
 */

import { expeditionAssetUrl } from './store';

export interface PixelFxEntry {
  frames: number;
  /** khung lô-gic (px đã nướng) */
  cell: [number, number];
  /** số px đã nướng trên 1 đơn vị pixelfx (người mẫu cao 38 đơn vị) */
  dens: number;
  fps: number;
  loop: boolean;
  ms: number;
  origin: [number, number];
  hasLight: boolean;
  hasBack?: boolean;
  screen?: boolean;
  anchor?: 'feet' | 'body';
  size: [number, number];
  /** mốc từng khung (ms); không có = đều theo fps */
  t?: number[];
  /** mỗi khung 6 số: x, y, w, h trong ảnh và dx, dy trong khung lô-gic. f = trước, b = sau lưng nhân vật, l = ánh sáng (px = 1 đơn vị) */
  f?: number[];
  b?: number[];
  l?: number[];
}

interface Loaded { img: HTMLImageElement; usedAt: number }

let index: Map<string, PixelFxEntry> | null = null;
let indexJob: Promise<void> | null = null;
let indexRetryAt = 0;
const images = new Map<string, Loaded>();
const jobs = new Map<string, Promise<void>>();
/** id đã thử mà hỏng: chờ rồi mới thử lại */
const failedUntil = new Map<string, number>();

const clock = () => (typeof performance === 'undefined' ? Date.now() : performance.now());

export function loadPixelFxIndex(): Promise<void> {
  if (index) return Promise.resolve();
  if (indexJob) return indexJob;
  if (clock() < indexRetryAt) return Promise.resolve();
  indexJob = fetch(expeditionAssetUrl('vfx/pixelfx/index.json'))
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { fx?: Record<string, PixelFxEntry> };
      index = new Map(Object.entries(data.fx ?? {}));
    })
    .catch(() => { indexRetryAt = clock() + 15_000; })
    .finally(() => { indexJob = null; });
  return indexJob;
}

/** Dùng cho test và công cụ: đặt mục lục sẵn, không qua mạng. */
export function setPixelFxIndex(fx: Record<string, PixelFxEntry> | null): void {
  index = fx ? new Map(Object.entries(fx)) : null;
}

/** Thang màu 6 nguyên tố (tối → sáng), khớp ELEMENTS trong bake.mjs. */
export const PIXELFX_RAMPS: Readonly<Record<string, readonly string[]>> = {
  verdant: ['#07160c', '#0f3a1c', '#1c6b2c', '#35a63e', '#72d24c', '#b6f26c', '#eaffbe', '#ffffff'],
  frost: ['#0a1230', '#14295c', '#1f4f94', '#2f86d4', '#5cbcf0', '#a0e2ff', '#dcf6ff', '#ffffff'],
  solar: ['#241304', '#6a3306', '#b4640c', '#ee9f1c', '#ffd048', '#ffea92', '#fffbe0', '#ffffff'],
  tide: ['#03122a', '#07335a', '#0a6488', '#1299b0', '#3acfd2', '#88f2e6', '#d6fff8', '#ffffff'],
  pyre: ['#1c0708', '#560e10', '#a41e14', '#e6461a', '#ff7c28', '#ffb84a', '#ffe9a0', '#fffbe8'],
  astral: ['#10061f', '#2c0f5c', '#5621a4', '#8842e6', '#b676ff', '#deaeff', '#f7e2ff', '#ffffff'],
};

/**
 * Biến thể màu cần tô lúc chạy: `fire/meteor@frost` mà chưa nướng riêng thì dùng ảnh `fire/meteor` và thang 'frost'.
 * Nhận cả tên nguyên tố viết hoa ('Frost').
 */
export function pixelFxTint(id: string): string | undefined {
  const at = id.indexOf('@');
  if (at < 0 || index?.has(id)) return undefined;
  const v = id.slice(at + 1).toLowerCase();
  return PIXELFX_RAMPS[v] ? v : undefined;
}

/** id thật trong mục lục: thiếu biến thể màu thì lùi về bản gốc. */
export function resolvePixelFx(id: string): string | undefined {
  if (!index) return undefined;
  if (index.has(id)) return id;
  const at = id.indexOf('@');
  if (at > 0 && index.has(id.slice(0, at))) return id.slice(0, at);
  return undefined;
}

export function pixelFxInfo(id: string): PixelFxEntry | undefined {
  const real = resolvePixelFx(id);
  return real ? index!.get(real) : undefined;
}

/** Thời lượng một lượt (ms); 0 nếu chưa biết. */
export function pixelFxDuration(id: string): number { return pixelFxInfo(id)?.ms ?? 0; }

export function pixelFxReady(id: string): boolean {
  const real = resolvePixelFx(id);
  return real !== undefined && images.has(real);
}

export function pixelFxImage(id: string): HTMLImageElement | undefined {
  const real = resolvePixelFx(id);
  const hit = real ? images.get(real) : undefined;
  if (hit) hit.usedAt = clock();
  return hit?.img;
}

async function loadOne(id: string): Promise<void> {
  await loadPixelFxIndex();
  const real = resolvePixelFx(id);
  if (!real || images.has(real)) return;
  const running = jobs.get(real);
  if (running) return running;
  if ((failedUntil.get(real) ?? 0) > clock()) return;
  const job = new Promise<void>((done) => {
    const img = new Image();
    img.decoding = 'async';
    const ok = () => { images.set(real, { img, usedAt: clock() }); trim(); done(); };
    img.onload = () => { if (img.decode) img.decode().then(ok, ok); else ok(); };
    img.onerror = () => { failedUntil.set(real, clock() + 20_000); done(); };
    img.src = expeditionAssetUrl(`vfx/pixelfx/${real}.png`);
  }).finally(() => { jobs.delete(real); });
  jobs.set(real, job);
  return job;
}

/** Nạp trước. Không bao giờ ném lỗi; id lạ thì bỏ qua. */
export async function loadPixelFx(ids: readonly string[]): Promise<void> {
  await loadPixelFxIndex();
  await Promise.all([...new Set(ids)].map((id) => loadOne(id)));
}

/** Gọi trong vòng vẽ: chưa có thì nạp ngầm. Trả về true khi dùng được ngay. */
export function touchPixelFx(id: string): boolean {
  if (pixelFxReady(id)) return true;
  void loadOne(id);
  return false;
}

// Ảnh giữ trong bộ nhớ trình duyệt: quá trần thì bỏ ảnh lâu không dùng (trình duyệt còn đệm trên đĩa).
const IMAGE_BUDGET = 220 * 1024 * 1024;
function trim(): void {
  let total = 0;
  for (const [id] of images) { const e = index?.get(id); if (e) total += e.size[0] * e.size[1] * 4; }
  if (total <= IMAGE_BUDGET) return;
  const now = clock();
  for (const [id, it] of [...images].sort((a, b) => a[1].usedAt - b[1].usedAt)) {
    if (total <= IMAGE_BUDGET || now - it.usedAt < 20_000) return;
    const e = index?.get(id);
    images.delete(id);
    if (e) total -= e.size[0] * e.size[1] * 4;
  }
}

/** Khung tại tMs; -1 khi chưa bắt đầu hoặc đã hết. */
export function pixelFxFrame(e: PixelFxEntry, tMs: number, loop = e.loop): number {
  if (tMs < 0 || !e.frames) return -1;
  let t = tMs;
  if (loop) t %= e.ms; else if (t >= e.ms) return -1;
  const marks = e.t;
  if (!marks) return Math.min(e.frames - 1, Math.floor((t / 1000) * e.fps));
  let lo = 0, hi = marks.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (marks[m] <= t) lo = m; else hi = m - 1; }
  return lo;
}

// ------------------------------------------------------------------ tô màu nguyên tố cho canvas 2D
const tinted = new Map<string, HTMLCanvasElement>();
const TINT_MAX_PX = 3e6;

interface Ramp { rgb: number[][]; keys: number[]; hot: number[] }
const ramps = new Map<string, Ramp>();
function rampOf(name: string): Ramp {
  let r = ramps.get(name);
  if (!r) {
    const rgb = PIXELFX_RAMPS[name].map((h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
    const hm = Math.max(...rgb[4]);
    r = { rgb, keys: rgb.map((c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255), hot: rgb[4].map((v) => v / hm) };
    ramps.set(name, r);
  }
  return r;
}
const smoothstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Một màu (0..255) sang thang nguyên tố; màu xám giữ nguyên. Cùng công thức với bake.mjs và shader. */
export function tintPixel(name: string, r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), k = smoothstep(14, 60, mx - mn);
  if (k <= 0) return [r, g, b];
  const R = rampOf(name);
  const l = ((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 0.6 + (mx / 255) * 0.4 * (0.55 + 0.45 * (mn / 255));
  let i = 0;
  while (i < R.keys.length - 2 && l > R.keys[i + 1]) i++;
  const u = Math.max(0, Math.min(1, (l - R.keys[i]) / Math.max(1e-4, R.keys[i + 1] - R.keys[i])));
  const at = (n: number) => R.rgb[i][n] + (R.rgb[i + 1][n] - R.rgb[i][n]) * u;
  return [r + (at(0) - r) * k, g + (at(1) - g) * k, b + (at(2) - b) * k];
}

function tintedImage(real: string, name: string, img: HTMLImageElement, e: PixelFxEntry): CanvasImageSource {
  const key = `${real}@${name}`;
  const known = tinted.get(key);
  if (known) return known;
  if (e.size[0] * e.size[1] > TINT_MAX_PX || typeof document === 'undefined') return img;
  const c = document.createElement('canvas');
  c.width = e.size[0]; c.height = e.size[1];
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return img;
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const d = data.data, memo = new Map<number, [number, number, number]>();
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const id = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    let out = memo.get(id);
    if (!out) { out = tintPixel(name, d[i], d[i + 1], d[i + 2]); memo.set(id, out); }
    d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
  }
  g.putImageData(data, 0, 0);
  if (tinted.size > 12) tinted.delete(tinted.keys().next().value!);
  tinted.set(key, c);
  return c;
}

export interface DrawPixelFxOptions {
  /** 1 = một đơn vị pixelfx thành `scale` px canvas (người mẫu cao 38 px). Mặc định 1. */
  scale?: number;
  flip?: boolean;
  /** radian, ngược chiều kim đồng hồ */
  angle?: number;
  alpha?: number;
  /** độ mạnh phần ánh sáng 0..1 */
  light?: number;
  /** ép lặp / không lặp */
  loop?: boolean;
  rate?: number;
  /** 'color' vẽ trước lớp sáng của bản đồ, 'light' vẽ sau; 'back' / 'front' để kẹp nhân vật ở giữa */
  part?: 'all' | 'color' | 'light' | 'back' | 'front';
}

/**
 * Vẽ lên canvas 2D. (x, y) là điểm neo của hiệu ứng: chân với hiệu ứng đứng trên sàn, tâm với hiệu ứng va chạm.
 * Trả về false khi chưa nạp xong hoặc đã hết, để nơi gọi vẽ thay.
 */
export function drawPixelFx(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, tMs: number, opts: DrawPixelFxOptions = {}): boolean {
  if (!touchPixelFx(id)) return false;
  const e = pixelFxInfo(id), raw = pixelFxImage(id);
  if (!e || !raw) return false;
  const tint = pixelFxTint(id);
  const img = tint ? tintedImage(resolvePixelFx(id)!, tint, raw, e) : raw;
  const k = pixelFxFrame(e, tMs * (opts.rate ?? 1), opts.loop ?? e.loop);
  if (k < 0) return false;
  const part = opts.part ?? 'all';
  const s = (opts.scale ?? 1) / e.dens;
  const turned = Boolean(opts.flip || opts.angle);
  const alpha = ctx.globalAlpha, op = ctx.globalCompositeOperation, smooth = ctx.imageSmoothingEnabled;
  if (turned) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (opts.flip) ctx.scale(-1, 1);
    if (opts.angle) ctx.rotate(-opts.angle);
  }
  const ox = turned ? 0 : Math.round(x), oy = turned ? 0 : Math.round(y);
  const put = (r: number[] | undefined, unit: number) => {
    if (!r) return;
    const i = k * 6, w = r[i + 2], h = r[i + 3];
    if (!w) return;
    const px = s * unit;
    ctx.drawImage(img, r[i], r[i + 1], w, h, ox + r[i + 4] * px - e.origin[0] * s, oy + r[i + 5] * px - e.origin[1] * s, w * px, h * px);
  };
  ctx.globalAlpha = alpha * (opts.alpha ?? 1);
  if (part !== 'light') {
    ctx.imageSmoothingEnabled = false;
    if (part !== 'front') put(e.b, 1);
    if (part !== 'back') put(e.f, 1);
  }
  if (part !== 'color' && part !== 'back' && (opts.light ?? 1) > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * (opts.alpha ?? 1) * (opts.light ?? 1);
    ctx.imageSmoothingEnabled = s * e.dens > 1;
    put(e.l, e.dens);
  }
  if (turned) ctx.restore();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = op;
  ctx.imageSmoothingEnabled = smooth;
  return true;
}

export function pixelFxStats(): { known: number; loaded: number; loading: number; bytes: number } {
  let bytes = 0;
  for (const [id] of images) { const e = index?.get(id); if (e) bytes += e.size[0] * e.size[1] * 4; }
  return { known: index?.size ?? 0, loaded: images.size, loading: jobs.size, bytes };
}

const calmQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
export function pixelFxCalm(): boolean { return calmQuery?.matches ?? false; }
