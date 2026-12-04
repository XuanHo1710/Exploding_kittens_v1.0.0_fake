/**
 * Khu con trên bản đồ: nền cắt mảnh nạp quanh người chơi, hầm tối, bẫy nhẹ, cổng, cửa câu đố,
 * bàn đá câu đố và Quán Quân. Vùng gốc cũng dùng phần nền và phần cổng ở đây.
 */

import {
  EXPEDITION_CHAMPIONS_BY_ID,
  HAZARD_NOTE_VI,
  HAZARD_RULES,
  HAZARD_TOLL_KINDS,
  areaIdOf,
  areaPortals,
  areaPuzzles,
  blockedVi,
  hazardBeat,
  hazardPeriod,
  isChampionCleared,
  isHazardKind,
  isPuzzleSolved,
  openKeys,
  puzzleRules,
  rockSpots,
  zoneOfSpec,
  type AnyPuzzleKind,
  type Direction8,
  type ExpeditionProfile,
  type HazardKind,
  type HazardRect,
  type HazardTollKind,
  type PuzzleSpec,
  type RealmMapSpec,
} from '../../../shared/src';
import {
  TILE, clamp, dirTo, dirVector, gidAt, guard, hash, isTileWalkable, makeCanvas, reducedMotion, stepPatrols,
  type Drawable, type OverworldRuntimeState, type OverworldSim, type Point, type Theme,
} from './overworld-core';
import { daylightOf, drawGlow, type Daylight, type LightSource } from './overworld-light';
import { barrierGroups, drawPatrolSight, fillOf, themeRgb } from './overworld-places';
import { drawShadow, drawText, drawUnit, tintedSheet, lazyImage, unitMissing, unitSeed, unitSheet } from './overworld-sprites';
import { drawPixelFx, loadPixelFx, pixelFxReady } from './pixelfx-core';
import { forgetExpeditionImage, getCachedImage, loadExpeditionImage, terrainIsChunked, type TiledTmjMap } from './store';

// ------------------------------------------------------------------ nền

/** Cạnh một mảnh nền (px). */
export const CHUNK = 1024;

export interface TerrainPiece {
  img: HTMLImageElement;
  /** px thế giới của góc trên trái */
  ox: number; oy: number; w: number; h: number;
  /** lưới ô của riêng mảnh này (dùng cho cỏ lay, cỏ che chân) */
  tmj: TiledTmjMap;
}

const chunked = (_realm: RealmMapSpec, tmj: TiledTmjMap): boolean => terrainIsChunked(tmj.width, tmj.height);
const chunkPath = (areaId: string, cx: number, cy: number): string => `maps/${areaId}/terrain-${cx}-${cy}.png`;

const chunkState = new Map<string, 'loading' | 'ready' | 'missing'>();
let chunkArea = '';
/** Rời khu thì bỏ các mảnh cũ khỏi bộ nhớ. */
function enterArea(areaId: string): void {
  if (chunkArea === areaId) return;
  for (const [path, state] of chunkState) if (state === 'ready') { forgetExpeditionImage(path); chunkState.delete(path); }
  chunkArea = areaId;
}
function chunkImage(areaId: string, cx: number, cy: number): HTMLImageElement | undefined {
  const path = chunkPath(areaId, cx, cy);
  const state = chunkState.get(path);
  if (state === 'ready') return getCachedImage(path);
  if (!state) {
    chunkState.set(path, 'loading');
    loadExpeditionImage(path).then(() => {
      // tới nơi khi người chơi đã sang khu khác thì không giữ
      if (chunkArea === areaId) chunkState.set(path, 'ready');
      else { forgetExpeditionImage(path); chunkState.delete(path); }
    }, () => chunkState.set(path, 'missing'));
  }
  return undefined;
}

const subMaps = new WeakMap<TiledTmjMap, Map<number, TiledTmjMap>>();
function subMap(tmj: TiledTmjMap, cx: number, cy: number): TiledTmjMap {
  let list = subMaps.get(tmj);
  if (!list) subMaps.set(tmj, list = new Map());
  const key = cy * 64 + cx;
  let sub = list.get(key);
  if (!sub) {
    const n = CHUNK / TILE;
    const x0 = cx * n, y0 = cy * n, width = Math.min(n, tmj.width - x0), height = Math.min(n, tmj.height - y0);
    const data: number[] = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(tmj.layers[0].data[(y0 + y) * tmj.width + x0 + x] ?? 4);
    sub = { width, height, tilewidth: TILE, tileheight: TILE, layers: [{ name: 'ground', type: 'tilelayer', width, height, data }] };
    list.set(key, sub);
  }
  return sub;
}

/** Các mảnh nền chạm khung nhìn. Mảnh sắp tới cũng được nạp trước. */
export function terrainPieces(realm: RealmMapSpec, tmj: TiledTmjMap, camX: number, camY: number, viewW: number, viewH: number): TerrainPiece[] {
  // vừa đổi khu: khu đã là khu mới nhưng bản đồ ô còn của khu cũ; chưa vẽ nền, để khỏi đi hỏi những ảnh không có
  if (realm.width !== tmj.width || realm.height !== tmj.height) return [];
  const areaId = areaIdOf(realm);
  enterArea(areaId);
  const worldW = tmj.width * TILE, worldH = tmj.height * TILE;
  if (!chunked(realm, tmj)) {
    const img = lazyImage(`maps/${areaId}/terrain.png`);
    return img?.naturalWidth === worldW && img.naturalHeight === worldH ? [{ img, ox: 0, oy: 0, w: worldW, h: worldH, tmj }] : [];
  }
  const out: TerrainPiece[] = [];
  const ahead = 420;
  const maxX = Math.ceil(worldW / CHUNK) - 1, maxY = Math.ceil(worldH / CHUNK) - 1;
  for (let cy = Math.max(0, Math.floor((camY - ahead) / CHUNK)); cy <= Math.min(maxY, Math.floor((camY + viewH + ahead) / CHUNK)); cy++) {
    for (let cx = Math.max(0, Math.floor((camX - ahead) / CHUNK)); cx <= Math.min(maxX, Math.floor((camX + viewW + ahead) / CHUNK)); cx++) {
      const img = chunkImage(areaId, cx, cy);
      const ox = cx * CHUNK, oy = cy * CHUNK;
      const w = Math.min(CHUNK, worldW - ox), h = Math.min(CHUNK, worldH - oy);
      if (img && img.naturalWidth === w && img.naturalHeight === h) out.push({ img, ox, oy, w, h, tmj: subMap(tmj, cx, cy) });
    }
  }
  return out;
}

/** Mọi mảnh đã nạp của khu (cho bản đồ nhỏ và bản đồ lớn). Không nạp thêm gì. */
export function readyPieces(areaId: string, realm: RealmMapSpec, tmj: TiledTmjMap): { img: HTMLImageElement; ox: number; oy: number; w: number; h: number }[] {
  const worldW = tmj.width * TILE, worldH = tmj.height * TILE;
  if (!chunked(realm, tmj)) {
    const img = getCachedImage(`maps/${areaId}/terrain.png`);
    return img?.naturalWidth === worldW && img.naturalHeight === worldH ? [{ img, ox: 0, oy: 0, w: worldW, h: worldH }] : [];
  }
  const out: { img: HTMLImageElement; ox: number; oy: number; w: number; h: number }[] = [];
  for (let cy = 0; cy * CHUNK < worldH; cy++) {
    for (let cx = 0; cx * CHUNK < worldW; cx++) {
      const img = getCachedImage(chunkPath(areaId, cx, cy));
      const w = Math.min(CHUNK, worldW - cx * CHUNK), h = Math.min(CHUNK, worldH - cy * CHUNK);
      if (img?.naturalWidth === w && img.naturalHeight === h) out.push({ img, ox: cx * CHUNK, oy: cy * CHUNK, w, h });
    }
  }
  return out;
}

export const pieceAt = (pieces: readonly TerrainPiece[], px: number, py: number): TerrainPiece | undefined =>
  pieces.find((p) => px >= p.ox && py >= p.oy && px < p.ox + p.w && py < p.oy + p.h);

// ------------------------------------------------------------------ hầm tối

export const isDungeon = (realm: RealmMapSpec): boolean => zoneOfSpec(realm)?.kind === 'dungeon';
const DUNGEON_AMBIENT: Record<Theme, readonly [number, number, number]> = {
  meadow: [84, 80, 96], snow: [78, 92, 122], desert: [100, 82, 76], underwater: [58, 92, 114], volcano: [104, 70, 68], night: [78, 68, 114], aurora: [72, 86, 122],
};
/** Ánh sáng của chỗ đang đứng: hầm luôn tối, không theo giờ. */
export function areaDaylight(realm: RealmMapSpec): Daylight {
  const day = daylightOf(realm);
  return isDungeon(realm) ? { ...day, ambient: DUNGEON_AMBIENT[realm.theme], dark: 0.9, glow: 0, night: true } : day;
}

const torchArt: HTMLCanvasElement[] = [];
/** Giá lửa vẽ tay, 4 khung, dùng khi chưa có ảnh hiệu ứng đuốc. */
function torchFrame(frame: number): HTMLCanvasElement {
  let c = torchArt[frame];
  if (c) return c;
  const [canvas, g] = makeCanvas(20, 34);
  const f = fillOf(g);
  f('#140f14', 6, 30, 8, 3); f('#140f14', 8, 18, 4, 13); f('#5d4636', 9, 18, 2, 12); f('#140f14', 4, 15, 12, 5); f('#7a6352', 5, 16, 10, 3); f('#a88a6c', 5, 16, 10, 1);
  const lean = [0, 1, 0, -1][frame], tall = [0, 1, 2, 1][frame];
  f('#d8502a', 6, 8 - tall, 8, 8 + tall); f('#d8502a', 8 + lean, 4 - tall, 4, 5); f('#ff9a3c', 7, 9 - tall, 6, 7 + tall); f('#ff9a3c', 9 + lean, 6 - tall, 2, 4);
  f('#ffe08a', 8, 11 - tall, 4, 5 + tall); f('#fff6d0', 9, 13, 2, 3);
  torchArt[frame] = canvas;
  return canvas;
}

export function drawTorches(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[]): void {
  if (!isDungeon(realm)) return;
  for (const l of realm.lights ?? []) {
    if (l.bare) continue; // đồ phát sáng đã nằm trong ảnh nền
    const fx = (l.x + 0.5) * TILE - camX, fy = (l.y + 0.8) * TILE - camY;
    if (fx < -30 || fy < -20 || fx > viewW + 30 || fy > viewH + 50) continue;
    const frame = reducedMotion() ? 0 : Math.floor(nowMs / 150 + hash(l.x * 3 + l.y) * 4) % 4;
    drawables.push({ sortY: l.y + 0.2, draw: () => {
      drawShadow(ctx, fx, fy, 16, 0.8);
      if (!drawPixelFx(ctx, 'astral-world/torch', fx, fy, nowMs + hash(l.x) * 900, { part: 'color' })) ctx.drawImage(torchFrame(frame), Math.round(fx) - 10, Math.round(fy) - 32);
    } });
  }
}

// ------------------------------------------------------------------ bẫy: bùn, gió, băng, gai, đá rơi, mạch phun, vùng tối, hơi nóng

export interface HazardZone {
  kind: HazardKind;
  /** hình chữ nhật, tính bằng ô từ góc bản đồ */
  x: number; y: number; w: number; h: number;
  /** gió, dòng chảy */
  dx: number; dy: number;
  /** đá rơi, mạch phun */
  periodMs: number; offsetMs: number;
  id: number;
}
const hazardCache = new WeakMap<TiledTmjMap, HazardZone[]>();
/** Các vùng bẫy đọc từ lớp `hazards`. Loại lạ, cỡ hỏng thì bỏ qua. */
export function hazardsOf(tmj: TiledTmjMap): readonly HazardZone[] {
  let list = hazardCache.get(tmj);
  if (!list) {
    list = [];
    for (const o of tmj.layers.find((l) => l.name === 'hazards')?.objects ?? []) {
      if (!isHazardKind(o.type) || !(Number(o.width) > 0) || !(Number(o.height) > 0) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      const prop = (name: string) => o.properties?.find((p) => p.name === name)?.value;
      const unit = (name: string) => clamp(Number(prop(name)) || 0, -1, 1);
      const kind = o.type;
      const timed = kind === 'rockfall' || kind === 'geyser';
      list.push({
        kind, x: o.x / TILE, y: o.y / TILE, w: Number(o.width) / TILE, h: Number(o.height) / TILE, dx: unit('dx'), dy: unit('dy'),
        periodMs: timed ? hazardPeriod(kind, prop('periodMs')) : 0, offsetMs: Number(prop('offsetMs')) || 0, id: list.length,
      });
    }
    hazardCache.set(tmj, list);
  }
  return list;
}
/** Toạ độ nhân vật (tâm ô = số nguyên) có nằm trong vùng không. */
const within = (h: HazardRect, px: number, py: number, pad = 0): boolean => {
  const x = px + 0.5, y = py + 0.5;
  return x >= h.x - pad && y >= h.y - pad && x < h.x + h.w + pad && y < h.y + h.h + pad;
};

export interface HazardHere {
  /** hệ số tốc độ (1 = bình thường) */
  slow: number;
  /** gió, dòng chảy cộng lại */
  dx: number; dy: number;
  ice: boolean;
  kinds: readonly HazardKind[];
}
/** Việc làm sau khi đã đi xong bước thường: một lần dịch theo một trục. */
export interface HazardMove { axis: 'x' | 'y'; delta: number; /** vận tốc mới của trục này nếu dịch được (0 nếu vướng) */ v?: number; blocked?: () => void }
export interface HazardStep extends HazardHere {
  /** đang loạng choạng vì vừa trúng đá hay bị hất */
  stagger: boolean;
  /**
   * Gọi sau bước đi thường. Trả về các lần dịch (gió, trượt băng, bị đẩy lùi) để bên đi lại chạy qua `slide`,
   * nên không bao giờ vào tường hay ra ngoài bản đồ. Cũng đưa quái tinh anh đi theo đường tuần.
   */
  after: (v: { iceFrom: { vx: number; vy: number }; tvx: number; tvy: number; vx: number; vy: number; pushing: boolean }) => HazardMove[];
}
export interface HazardStepContext {
  rt: OverworldRuntimeState;
  sim: OverworldSim;
  realm: RealmMapSpec;
  profile: ExpeditionProfile;
  nowMs: number;
  dt: number;
  /** người chơi đang bước (bấm phím hay còn trôi) */
  moving: boolean;
}

/** Bẫy dưới chân (toạ độ ô của nhân vật, tâm ô = số nguyên). Có `step` thì chạy luôn luật bẫy cho bước này. */
export function hazardAt(tmj: TiledTmjMap, px: number, py: number): HazardHere | undefined;
export function hazardAt(tmj: TiledTmjMap, px: number, py: number, step: HazardStepContext): HazardStep;
export function hazardAt(tmj: TiledTmjMap, px: number, py: number, step?: HazardStepContext): HazardHere | HazardStep | undefined {
  let hit: { slow: number; dx: number; dy: number; ice: boolean; kinds: HazardKind[] } | undefined;
  for (const h of hazardsOf(tmj)) {
    if (!within(h, px, py)) continue;
    hit ??= { slow: 1, dx: 0, dy: 0, ice: false, kinds: [] };
    if (!hit.kinds.includes(h.kind)) hit.kinds.push(h.kind);
    if (h.kind === 'slow') hit.slow = Math.min(hit.slow, HAZARD_RULES.slowSpeed);
    else if (h.kind === 'thorns') hit.slow = Math.min(hit.slow, HAZARD_RULES.thornSpeed);
    else if (h.kind === 'push') { hit.dx += h.dx; hit.dy += h.dy; } else if (h.kind === 'ice') hit.ice = true;
  }
  if (!step) return hit;
  return guard<HazardStep>('bẫy', calmStep(tmj, step), () => runHazards(tmj, hit ?? { slow: 1, dx: 0, dy: 0, ice: false, kinds: [] }, step));
}
/** Bước dự phòng khi luật bẫy gặp lỗi: không bẫy gì, quái tuần vẫn đi. */
const calmStep = (tmj: TiledTmjMap, c: HazardStepContext): HazardStep => ({
  slow: 1, dx: 0, dy: 0, ice: false, kinds: [], stagger: false,
  after: () => { guard('quái tuần tra', undefined, () => stepPatrols(c.sim, tmj, c.realm, c.profile, c.nowMs)); return []; },
});

/** Độ tối của vùng tối tại một điểm (0 = sáng thường, 1 = tối hẳn), mép mờ dần trong khoảng 1,5 ô. Cho phần ánh sáng dùng. */
export function darkAt(tmj: TiledTmjMap, px: number, py: number): number {
  let out = 0;
  for (const h of hazardsOf(tmj)) {
    if (h.kind !== 'dark') continue;
    const x = px + 0.5, y = py + 0.5;
    const ix = Math.min(x - h.x, h.x + h.w - x), iy = Math.min(y - h.y, h.y + h.h - y);
    const depth = ix >= 0 && iy >= 0 ? Math.min(ix, iy) : -Math.hypot(Math.max(0, -ix), Math.max(0, -iy));
    out = Math.max(out, clamp((depth + 1.5) / 2.5, 0, 1));
  }
  return out;
}

interface HazardRuntime {
  /** số lần dính bẫy chưa gửi lên máy chủ */
  hits: Record<HazardTollKind, number>;
  thornMs: number;
  heatMs: number;
  graceUntil: number;
  staggerUntil: number;
  knock?: { vx: number; vy: number; until: number };
  /** hòn đá nhắm vào chỗ người chơi đứng lúc bắt đầu báo trước, theo vùng */
  aimed: Map<number, { cycle: number; x: number; y: number }>;
  /** nhịp đã xét trúng */
  struck: Set<string>;
  /** chữ bay lên trên đầu */
  pops: { text: string; color: string; x: number; y: number; at: number }[];
  /** chỗ trúng gần nhất (để vẽ bụi, bọt nước) */
  splash?: { kind: 'rockfall' | 'geyser'; x: number; y: number; at: number };
}
const runtimes = new WeakMap<OverworldRuntimeState, HazardRuntime>();
function runtimeOf(rt: OverworldRuntimeState): HazardRuntime {
  let r = runtimes.get(rt);
  if (!r) runtimes.set(rt, r = { hits: { thorns: 0, rockfall: 0, geyser: 0, heat: 0 }, thornMs: 0, heatMs: 0, graceUntil: 0, staggerUntil: 0, aimed: new Map(), struck: new Set(), pops: [] });
  return r;
}

/** Số lần dính bẫy kể từ lần lấy trước, rồi xoá. Bảng ngoài gửi lên máy chủ: `survival({ action: 'hazard', hits })`. */
export function takeHazardToll(rt: OverworldRuntimeState): { action: 'hazard'; hits: Record<HazardTollKind, number> } | null {
  const r = runtimes.get(rt);
  if (!r || !HAZARD_TOLL_KINDS.some((k) => r.hits[k] > 0)) return null;
  const hits = { ...r.hits };
  r.hits = { thorns: 0, rockfall: 0, geyser: 0, heat: 0 };
  return { action: 'hazard', hits };
}
/** Sức sẽ mất theo các lần dính bẫy chưa gửi (để hiện trước cho người chơi). */
export function pendingHazardStamina(rt: OverworldRuntimeState): number {
  const r = runtimes.get(rt);
  return r ? Math.min(HAZARD_RULES.maxPerToll, HAZARD_TOLL_KINDS.reduce((sum, k) => sum + r.hits[k] * HAZARD_RULES.cost[k], 0)) : 0;
}

/** Loại bẫy đã báo (lưu theo máy, để chỉ báo lần đầu). */
const SEEN_KEY = 'astral-expedition.hazards-seen';
let seenKinds: Set<string> | undefined;
function firstTouch(kind: HazardKind): boolean {
  if (!seenKinds) {
    seenKinds = new Set();
    try { for (const k of (localStorage.getItem(SEEN_KEY) ?? '').split(',')) if (k) seenKinds.add(k); } catch { /* chế độ riêng tư */ }
  }
  if (seenKinds.has(kind)) return false;
  seenKinds.add(kind);
  try { localStorage.setItem(SEEN_KEY, [...seenKinds].join(',')); } catch { /* chế độ riêng tư */ }
  return true;
}

function toll(r: HazardRuntime, rt: OverworldRuntimeState, kind: HazardTollKind, nowMs: number): void {
  r.hits[kind] = Math.min(HAZARD_RULES.maxHits, r.hits[kind] + 1);
  const cost = HAZARD_RULES.cost[kind];
  r.pops.push({ text: kind === 'heat' ? `−${cost} Sức · +${HAZARD_RULES.heatWarmth} Ấm` : `−${cost} Sức`, color: kind === 'heat' ? '#ffc58a' : '#ffb0a0', x: rt.px, y: rt.py, at: nowMs });
  if (r.pops.length > 6) r.pops.shift();
}

/** Đẩy lùi một quãng `dist` ô theo hướng (ux, uy), trải đều trong `knockMs`. */
function knock(r: HazardRuntime, ux: number, uy: number, dist: number, nowMs: number): void {
  const len = Math.hypot(ux, uy) || 1;
  const speed = dist / (HAZARD_RULES.knockMs / 1000);
  r.knock = { vx: (ux / len) * speed, vy: (uy / len) * speed, until: nowMs + HAZARD_RULES.knockMs };
  r.graceUntil = nowMs + HAZARD_RULES.graceMs;
  r.staggerUntil = nowMs + HAZARD_RULES.staggerMs;
}

/** Ô đá rơi thật của một vùng trong một nhịp: chỉ ô đi được, cộng hòn nhắm vào người chơi. */
export function rockfallSpots(tmj: TiledTmjMap, zone: HazardZone, cycle: number, aimed?: { cycle: number; x: number; y: number }): { x: number; y: number }[] {
  const spots = rockSpots(zone, cycle).filter((p) => { const g = gidAt(tmj, p.x, p.y); return g === 1 || g === 2 || g === 3 || g === 6 || g === 8; });
  if (aimed && aimed.cycle === cycle && !spots.some((p) => Math.hypot(p.x - aimed.x, p.y - aimed.y) < 1)) spots.push({ x: aimed.x, y: aimed.y });
  return spots;
}

/** Hướng hất ra khỏi miệng mạch phun: ra mép gần nhất mà ô bên ngoài đi được. */
function geyserOut(tmj: TiledTmjMap, realm: RealmMapSpec, opened: readonly string[], zone: HazardRect, px: number, py: number): { ux: number; uy: number; dist: number } | undefined {
  const x = px + 0.5, y = py + 0.5;
  const options = [
    { ux: 0, uy: -1, dist: y - zone.y }, { ux: 1, uy: 0, dist: zone.x + zone.w - x }, { ux: 0, uy: 1, dist: zone.y + zone.h - y }, { ux: -1, uy: 0, dist: x - zone.x },
  ].sort((a, b) => a.dist - b.dist);
  for (const o of options) {
    const tx = Math.round(px + o.ux * (o.dist + 0.6)), ty = Math.round(py + o.uy * (o.dist + 0.6));
    if (isTileWalkable(tmj, tx, ty, realm, opened)) return { ...o, dist: o.dist + HAZARD_RULES.geyserKnock };
  }
  return undefined;
}

/** bản đồ ô của khung hình đang vẽ (drawHazards được gọi trước drawPuzzles trong mỗi khung) */
let frameTmj: TiledTmjMap | undefined;
let aimedView: { tmj: TiledTmjMap; aimed: Map<number, { cycle: number; x: number; y: number }> } | undefined;

function runHazards(tmj: TiledTmjMap, here: HazardHere, c: HazardStepContext): HazardStep {
  const { rt, realm, profile, nowMs, dt } = c;
  const r = runtimeOf(rt);
  aimedView = { tmj, aimed: r.aimed };
  const active = nowMs >= rt.immunityUntilMs;
  for (const kind of here.kinds) if (firstTouch(kind)) rt.hazardNote = { textVi: HAZARD_NOTE_VI[kind], atMs: nowMs };
  if (active && here.kinds.includes('thorns') && c.moving) {
    r.thornMs += dt * 1000;
    if (r.thornMs >= HAZARD_RULES.thornTickMs) { r.thornMs -= HAZARD_RULES.thornTickMs; toll(r, rt, 'thorns', nowMs); }
  }
  if (active && here.kinds.includes('heat')) {
    r.heatMs += dt * 1000;
    if (r.heatMs >= HAZARD_RULES.heatTickMs) { r.heatMs -= HAZARD_RULES.heatTickMs; toll(r, rt, 'heat', nowMs); }
  }
  const opened = openKeys(profile);
  for (const zone of hazardsOf(tmj)) {
    if (zone.kind !== 'rockfall' && zone.kind !== 'geyser') continue;
    if (!within(zone, rt.px, rt.py, 3)) continue;
    const beat = hazardBeat(zone.kind, zone.periodMs, zone.offsetMs, nowMs);
    if (zone.kind === 'rockfall') {
      // hòn nhắm: chọn chỗ người chơi đang đứng lúc bóng bắt đầu hiện, nên luôn có đủ thời gian báo trước để bước đi
      const aim = r.aimed.get(zone.id);
      if (beat.phase === 'warn' && aim?.cycle !== beat.cycle && beat.untilStrikeMs >= HAZARD_RULES.minWarnMs * 0.9 && within(zone, rt.px, rt.py)) {
        r.aimed.set(zone.id, { cycle: beat.cycle, x: Math.round(rt.px), y: Math.round(rt.py) });
      }
      if (beat.phase !== 'strike') continue;
      const key = `${zone.id}:${beat.cycle}`;
      if (r.struck.has(key)) continue;
      r.struck.add(key);
      if (r.struck.size > 48) r.struck.delete(r.struck.values().next().value as string);
      if (!active || nowMs < r.graceUntil) continue;
      for (const p of rockfallSpots(tmj, zone, beat.cycle, r.aimed.get(zone.id))) {
        const d = Math.hypot(rt.px - p.x, rt.py - p.y);
        if (d >= HAZARD_RULES.rockRadius) continue;
        const away = d > 0.05 ? { x: rt.px - p.x, y: rt.py - p.y } : dirVector(((rt.dir + 4) % 8) as Direction8);
        knock(r, away.x, away.y, HAZARD_RULES.rockKnock, nowMs);
        toll(r, rt, 'rockfall', nowMs);
        r.splash = { kind: 'rockfall', x: p.x, y: p.y, at: nowMs };
        break;
      }
    } else if (beat.phase === 'strike' && active && nowMs >= r.graceUntil && within(zone, rt.px, rt.py, 0.15)) {
      const out = geyserOut(tmj, realm, opened, zone, rt.px, rt.py);
      if (out) knock(r, out.ux, out.uy, out.dist, nowMs);
      else r.graceUntil = nowMs + HAZARD_RULES.graceMs;
      toll(r, rt, 'geyser', nowMs);
      r.splash = { kind: 'geyser', x: rt.px, y: rt.py, at: nowMs };
    }
  }
  const stagger = nowMs < r.staggerUntil;
  return {
    ...here, kinds: [...here.kinds], stagger, slow: here.slow * (stagger ? HAZARD_RULES.staggerSpeed : 1),
    after: (v) => {
      const moves: HazardMove[] = [];
      if (here.ice) {
        // băng: vận tốc đổi chậm theo phím (trượt theo đà, khó rẽ); bước thường đã đi, giờ chỉ bù phần chênh
        const rate = (v.pushing ? HAZARD_RULES.iceAccel : HAZARD_RULES.iceBrake) * dt;
        const gx = v.tvx - v.iceFrom.vx, gy = v.tvy - v.iceFrom.vy, gap = Math.hypot(gx, gy);
        const nx = gap <= rate ? v.tvx : v.iceFrom.vx + (gx / gap) * rate, ny = gap <= rate ? v.tvy : v.iceFrom.vy + (gy / gap) * rate;
        moves.push({ axis: 'x', delta: (nx - v.vx) * dt, v: nx }, { axis: 'y', delta: (ny - v.vy) * dt, v: ny });
      }
      // gió, dòng chảy: đẩy nhẹ, luôn yếu hơn bước đi nên không bao giờ kẹt
      if (here.dx) moves.push({ axis: 'x', delta: clamp(here.dx, -1, 1) * HAZARD_RULES.pushSpeed * dt });
      if (here.dy) moves.push({ axis: 'y', delta: clamp(here.dy, -1, 1) * HAZARD_RULES.pushSpeed * dt });
      const k = r.knock;
      if (k && nowMs < k.until) {
        if (k.vx) moves.push({ axis: 'x', delta: k.vx * dt, blocked: () => { k.vx = 0; } });
        if (k.vy) moves.push({ axis: 'y', delta: k.vy * dt, blocked: () => { k.vy = 0; } });
      } else r.knock = undefined;
      stepPatrols(c.sim, tmj, realm, profile, nowMs);
      return moves;
    },
  };
}

// ---- vẽ

const SLOW_RGB: Record<Theme, string> = {
  meadow: '92,120,58', snow: '226,240,255', desert: '214,180,116', underwater: '64,150,120', volcano: '120,104,100', night: '128,96,170', aurora: '160,216,236',
};
/** Màu của từng loại bẫy (bản đồ nhỏ, chú thích). */
export const HAZARD_RGB: Readonly<Record<HazardKind, readonly [number, number, number]>> = {
  slow: [150, 120, 80], push: [210, 236, 255], ice: [170, 226, 255], thorns: [120, 190, 90], rockfall: [200, 160, 120], geyser: [110, 220, 230], dark: [150, 110, 220], heat: [255, 150, 80],
};
const rgba = (c: readonly number[], a: number): string => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(2)})`;

/** Lớp mặt đất của bẫy: vẽ trước người và quái. Báo trước (bóng đá, nước sủi) nằm ở đây. */
export function drawHazards(ctx: CanvasRenderingContext2D, tmj: TiledTmjMap, theme: Theme, camX: number, camY: number, viewW: number, viewH: number, nowMs: number): void {
  frameTmj = tmj;
  const calm = reducedMotion();
  const t = calm ? 0 : nowMs;
  const f = fillOf(ctx);
  for (const h of hazardsOf(tmj)) {
    const x0 = h.x * TILE - camX, y0 = h.y * TILE - camY, w = h.w * TILE, hh = h.h * TILE;
    if (x0 > viewW + 40 || y0 > viewH + 40 || x0 + w < -40 || y0 + hh < -40) continue;
    const area = h.w * h.h;
    switch (h.kind) {
      case 'slow': {
        for (let i = 0; i < Math.round(area * 1.6); i++) {
          const a = hash(i * 3.7 + h.x), b = hash(i * 9.1 + h.y);
          const beat = 0.5 + 0.5 * Math.sin(t / 900 + a * 6.3);
          ctx.fillStyle = `rgba(${SLOW_RGB[theme]},${(0.2 + beat * 0.16).toFixed(2)})`;
          const len = 5 + Math.floor(b * 9);
          ctx.fillRect(Math.round(x0 + a * (w - len)), Math.round(y0 + b * (hh - 3)), len, 2);
          ctx.fillRect(Math.round(x0 + a * (w - len)) + 2, Math.round(y0 + b * (hh - 3)) - 1, len - 4, 1);
        }
        break;
      }
      case 'push': {
        const speed = Math.max(0.2, Math.hypot(h.dx, h.dy));
        for (let i = 0; i < Math.round(area * 1.2); i++) {
          const a = hash(i * 3.7 + h.x), b = hash(i * 9.1 + h.y);
          const k = (t / 1400 + a * 7) % 1;
          const x = x0 + ((a * w + k * h.dx * 90) % w + w) % w, y = y0 + ((b * hh + k * h.dy * 90) % hh + hh) % hh;
          ctx.fillStyle = `rgba(235,246,255,${(Math.sin(k * Math.PI) * 0.34).toFixed(2)})`;
          const flat = Math.abs(h.dx) >= Math.abs(h.dy);
          ctx.fillRect(Math.round(x), Math.round(y), flat ? Math.round(8 + speed * 10) : 1, flat ? 1 : Math.round(6 + speed * 8));
        }
        break;
      }
      case 'ice': {
        // mặt băng bóng: lớp xanh nhạt, vệt nứt, chấm lấp lánh chạy chậm
        f('rgba(200,236,255,.22)', x0, y0, w, hh);
        f('rgba(255,255,255,.18)', x0, y0, w, 2);
        for (let i = 0; i < Math.round(area * 0.7); i++) {
          const a = hash(i * 5.3 + h.x * 3), b = hash(i * 2.9 + h.y * 7);
          const cx = x0 + a * (w - 12), cy = y0 + b * (hh - 6);
          f('rgba(120,170,210,.45)', cx, cy, 9, 1); f('rgba(120,170,210,.45)', cx + 8, cy + 1, 1, 4); f('rgba(255,255,255,.35)', cx, cy - 1, 6, 1);
        }
        for (let i = 0; i < Math.round(area * 0.35); i++) {
          const a = hash(i * 7.7 + h.x), b = hash(i * 1.3 + h.y);
          const glint = 0.5 + 0.5 * Math.sin(t / 700 + i * 2.1);
          if (glint > 0.82) { f(`rgba(255,255,255,${glint.toFixed(2)})`, x0 + a * w, y0 + b * hh, 2, 2); f('rgba(255,255,255,.5)', x0 + a * w - 2, y0 + b * hh + 0.5, 6, 1); }
        }
        break;
      }
      case 'thorns': {
        // bụi gai: cụm cành tối có gai sáng, lay rất nhẹ
        for (let i = 0; i < Math.round(area * 1.1); i++) {
          const a = hash(i * 4.1 + h.x * 5), b = hash(i * 6.7 + h.y * 3);
          const cx = Math.round(x0 + 4 + a * (w - 16)), cy = Math.round(y0 + 6 + b * (hh - 14));
          const sway = calm ? 0 : Math.round(Math.sin(t / 1100 + i) * 0.8);
          f('#1f2a16', cx - 1, cy + 3, 12, 4);
          f('#3e5a2a', cx + sway, cy, 10, 4); f('#2c4220', cx + 2 + sway, cy - 3, 6, 4); f('#5a3a26', cx + 4, cy + 4, 2, 3);
          f('#d9d0a0', cx - 1 + sway, cy + 1, 2, 1); f('#d9d0a0', cx + 9 + sway, cy, 2, 1); f('#d9d0a0', cx + 4 + sway, cy - 4, 1, 2);
          if (i % 3 === 0) f('#c8475a', cx + 6 + sway, cy - 1, 2, 2);
        }
        break;
      }
      case 'rockfall': {
        // sỏi vụn luôn nằm sẵn, cho biết chỗ này hay có đá rơi
        for (let i = 0; i < Math.round(area * 0.9); i++) {
          const a = hash(i * 3.3 + h.x * 9), b = hash(i * 8.1 + h.y * 2);
          f('#5c5450', x0 + a * (w - 4), y0 + b * (hh - 3), 3, 2); f('#8a807a', x0 + a * (w - 4), y0 + b * (hh - 3), 2, 1);
        }
        const beat = hazardBeat('rockfall', h.periodMs, h.offsetMs, nowMs);
        const aim = aimedView?.tmj === tmj ? aimedView.aimed.get(h.id) : undefined;
        for (const p of rockfallSpots(tmj, h, beat.cycle, aim)) {
          const sx = p.x * TILE - camX + 16, sy = p.y * TILE - camY + 22;
          if (beat.phase === 'warn') {
            // bóng đen to dần, viền đỏ nhịp chậm: càng gần lúc rơi càng đậm
            const k = beat.k, r = Math.round(6 + k * 11);
            f(`rgba(10,6,10,${(0.25 + k * 0.4).toFixed(2)})`, sx - r, sy - Math.round(r * 0.45), r * 2, Math.max(2, Math.round(r * 0.9)));
            f(`rgba(10,6,10,${(0.2 + k * 0.3).toFixed(2)})`, sx - r + 3, sy - Math.round(r * 0.45) - 1, r * 2 - 6, 1);
            if (k > 0.45) { const ring = 0.4 + 0.3 * Math.sin(nowMs / 160); f(`rgba(255,96,72,${ring.toFixed(2)})`, sx - r - 1, sy + Math.round(r * 0.45), r * 2 + 2, 1); }
          } else if (beat.phase === 'strike' || beat.k < 0.25) {
            const k = beat.phase === 'strike' ? 0 : beat.k / 0.25;
            for (let j = 0; j < 8; j++) {
              const a = (j / 8) * Math.PI * 2, d = 6 + k * 14;
              f(`rgba(190,170,150,${(0.7 * (1 - k)).toFixed(2)})`, sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.5 - k * 4, 3, 2);
            }
            f('#3b3432', sx - 7, sy - 6, 14, 9); f('#6d6460', sx - 6, sy - 7, 12, 7); f('#968c86', sx - 5, sy - 7, 6, 2);
          }
        }
        break;
      }
      case 'geyser': {
        const beat = hazardBeat('geyser', h.periodMs, h.offsetMs, nowMs);
        const hot = theme === 'volcano' || theme === 'desert';
        const wet: readonly number[] = hot ? [90, 60, 50] : [40, 70, 90];
        const foam: readonly number[] = hot ? [255, 200, 150] : [210, 245, 255];
        // miệng mạch: vòng đá ướt
        f(rgba(wet, 0.55), x0 + 2, y0 + 2, w - 4, hh - 4);
        f(rgba(wet, 0.8), x0 + 6, y0 + 6, w - 12, hh - 12);
        f('rgba(0,0,0,.25)', x0 + 2, y0 + hh - 4, w - 4, 2);
        const bubbles = beat.phase === 'warn' ? 2 + Math.floor(beat.k * 10) : beat.phase === 'rest' ? 1 : 0;
        for (let i = 0; i < bubbles; i++) {
          const k = (t / 500 + hash(i * 3.1 + h.id) * 1.7) % 1;
          const bx = x0 + 6 + hash(i * 5.7 + h.x) * (w - 14), by = y0 + 6 + hash(i * 2.3 + h.y) * (hh - 14);
          const r = 1 + Math.round(k * (beat.phase === 'warn' ? 2 + beat.k * 2 : 1));
          f(rgba(foam, 0.75 * (1 - k)), bx - r, by - r, r * 2, r * 2);
        }
        if (beat.phase === 'warn' && beat.k > 0.55) {
          // mặt nước dâng, viền rung: sắp phun
          const ring = 0.35 + 0.35 * Math.sin(nowMs / 130);
          f(rgba(foam, ring), x0 + 3, y0 + 3, w - 6, 1); f(rgba(foam, ring), x0 + 3, y0 + hh - 4, w - 6, 1);
          f(rgba(foam, ring), x0 + 3, y0 + 3, 1, hh - 6); f(rgba(foam, ring), x0 + w - 4, y0 + 3, 1, hh - 6);
        }
        break;
      }
      case 'dark': {
        // mặt đất tối hơn, đốm bụi tím trôi chậm; ánh sáng thật do phần ánh sáng lo (xem darkAt)
        f('rgba(14,8,26,.32)', x0, y0, w, hh);
        f('rgba(14,8,26,.18)', x0 - 8, y0 - 8, w + 16, 8); f('rgba(14,8,26,.18)', x0 - 8, y0 + hh, w + 16, 8);
        f('rgba(14,8,26,.18)', x0 - 8, y0, 8, hh); f('rgba(14,8,26,.18)', x0 + w, y0, 8, hh);
        for (let i = 0; i < Math.round(area * 0.5); i++) {
          const k = (t / 3200 + hash(i * 1.9 + h.x)) % 1;
          f(`rgba(170,130,255,${(Math.sin(k * Math.PI) * 0.45).toFixed(2)})`, x0 + hash(i * 6.1 + h.y) * w, y0 + hash(i * 3.7 + h.x) * hh - k * 12, 2, 2);
        }
        break;
      }
      case 'heat': {
        // hơi nóng: lớp cam nhạt, vệt sóng bốc lên
        f('rgba(255,120,40,.1)', x0, y0, w, hh);
        for (let i = 0; i < Math.round(area * 0.8); i++) {
          const k = (t / 1600 + hash(i * 2.7 + h.y)) % 1;
          const bx = x0 + hash(i * 4.3 + h.x) * (w - 6), by = y0 + hh - 4 - k * (hh + 10);
          const wave = Math.round(Math.sin(k * 9 + i) * 2);
          f(`rgba(255,190,120,${(Math.sin(k * Math.PI) * 0.4).toFixed(2)})`, bx + wave, by, 1, 5); f(`rgba(255,220,170,${(Math.sin(k * Math.PI) * 0.3).toFixed(2)})`, bx + 1 - wave, by - 5, 1, 4);
        }
        break;
      }
    }
  }
}

/**
 * Lớp trên của bẫy và tầm nhìn quái tuần tra: vòng nhìn (vẽ ngay, nằm trên mặt đất), đá đang rơi, cột nước phun,
 * chữ "−1 Sức" và câu báo lần đầu (đưa vào `overlays`, vẽ trên cùng).
 */
export function drawChallenges(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState, tmj: TiledTmjMap,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, overlays: (() => void)[]): void {
  drawPatrolSight(ctx, realm, profile, rt, tmj, camX, camY, viewW, viewH, nowMs);
  const f = fillOf(ctx);
  const theme = realm.theme;
  for (const h of hazardsOf(tmj)) {
    if (h.kind !== 'rockfall' && h.kind !== 'geyser') continue;
    const x0 = h.x * TILE - camX, y0 = h.y * TILE - camY, w = h.w * TILE, hh = h.h * TILE;
    if (x0 > viewW + 40 || y0 > viewH + 40 || x0 + w < -40 || y0 + hh < -120) continue;
    const beat = hazardBeat(h.kind, h.periodMs, h.offsetMs, nowMs);
    if (h.kind === 'rockfall') {
      if (beat.phase !== 'warn' || beat.k < 0.55) continue;
      const aim = aimedView?.tmj === tmj ? aimedView.aimed.get(h.id) : undefined;
      // đá thấy được từ trên cao rơi xuống trong nửa sau của lúc báo trước
      const fall = (beat.k - 0.55) / 0.45;
      for (const p of rockfallSpots(tmj, h, beat.cycle, aim)) {
        const sx = p.x * TILE - camX + 16, sy = p.y * TILE - camY + 22 - Math.round((1 - fall * fall) * 150);
        overlays.push(() => { f('#2a2422', sx - 8, sy - 10, 16, 12); f('#6d6460', sx - 7, sy - 11, 14, 10); f('#a0968e', sx - 6, sy - 11, 7, 3); f('#4a4240', sx - 7, sy - 3, 14, 2); });
      }
    } else if (beat.phase === 'strike' || (beat.phase === 'rest' && beat.k < 0.2)) {
      const k = beat.phase === 'strike' ? beat.k : 1;
      const fade = beat.phase === 'strike' ? 1 : 1 - beat.k / 0.2;
      const hot = theme === 'volcano' || theme === 'desert';
      const col: readonly number[] = hot ? [255, 226, 200] : [214, 244, 255];
      const tall = Math.round((beat.phase === 'strike' ? Math.min(1, k * 4) : 1) * (70 + h.h * 20));
      overlays.push(() => {
        const cx = x0 + w / 2;
        f(rgba(col, 0.55 * fade), cx - w * 0.32, y0 + hh * 0.7 - tall, w * 0.64, tall);
        f(rgba(col, 0.85 * fade), cx - w * 0.16, y0 + hh * 0.7 - tall, w * 0.32, tall);
        for (let i = 0; i < 10; i++) {
          const a = hash(i * 3.3 + h.id), drop = (nowMs / 420 + a) % 1;
          f(rgba(col, 0.8 * fade * (1 - drop)), cx + (a - 0.5) * w * 1.4, y0 + hh * 0.7 - tall + drop * (tall * 0.8), 2, 3);
        }
      });
    }
  }
  const r = runtimes.get(rt);
  if (!r) return;
  r.pops = r.pops.filter((p) => nowMs - p.at < 1400);
  for (const p of r.pops) {
    const age = (nowMs - p.at) / 1400;
    const x = p.x * TILE - camX + 16, y = p.y * TILE - camY - 30 - age * 26;
    overlays.push(() => drawText(ctx, p.text, x, y, p.color, 10, 1 - age * age));
  }
  const note = rt.hazardNote;
  if (note && nowMs - note.atMs < 4200 && nowMs >= note.atMs) {
    const age = nowMs - note.atMs;
    const a = Math.min(1, age / 200, (4200 - age) / 600);
    const x = rt.px * TILE - camX + 16, y = rt.py * TILE - camY - 70;
    overlays.push(() => drawText(ctx, note.textVi, x, y, '#fff1cf', 10, a));
  }
}

// ------------------------------------------------------------------ cổng sang khu khác

/** Vòm đá dẫn xuống hầm; sáng khi mở. */
const mouths = new Map<string, HTMLCanvasElement>();
function mouthArt(theme: Theme, open: boolean): HTMLCanvasElement {
  const key = `${theme}${open}`;
  let img = mouths.get(key);
  if (img) return img;
  const [c, g] = makeCanvas(72, 72);
  const f = fillOf(g);
  const [r0, g0, b0] = themeRgb(theme);
  const stone = (k: number) => `rgb(${Math.round(50 + r0 * 0.16 * k)},${Math.round(48 + g0 * 0.16 * k)},${Math.round(56 + b0 * 0.16 * k)})`;
  // khối đá quanh miệng hang, xếp bậc kiểu pixel
  for (const [x, y, w, h] of [[6, 22, 60, 48], [10, 14, 52, 10], [16, 8, 40, 8], [24, 4, 24, 6]]) f('#120f16', x, y, w, h);
  for (const [x, y, w, h] of [[8, 24, 56, 44], [12, 16, 48, 10], [18, 10, 36, 8], [26, 6, 20, 6]]) f(stone(1), x, y, w, h);
  for (const [x, y, w, h] of [[8, 24, 6, 40], [12, 16, 10, 4], [18, 10, 12, 3], [26, 6, 10, 2]]) f(stone(2.2), x, y, w, h);
  for (const [x, y, w] of [[10, 36, 10], [52, 34, 10], [9, 50, 12], [51, 48, 12], [20, 18, 8], [44, 18, 8]]) f('#2a2430', x, y, w, 1);
  // lòng hang
  for (const [x, y, w, h] of [[20, 34, 32, 36], [23, 28, 26, 8], [28, 24, 16, 6]]) f('#0b0910', x, y, w, h);
  if (open) {
    f(`rgba(${r0},${g0},${b0},.22)`, 24, 34, 24, 36); f(`rgba(${r0},${g0},${b0},.3)`, 28, 42, 16, 28);
    for (let i = 0; i < 4; i++) f(stone(1.5 - i * 0.3), 22 + i * 2, 64 - i * 5, 28 - i * 4, 2);
  } else {
    for (const x of [24, 31, 38, 45]) { f('#120f16', x - 1, 28, 5, 42); f('#6d6470', x, 28, 3, 42); f('#938a96', x, 28, 1, 42); }
    f('#120f16', 20, 44, 32, 5); f('#7c7280', 20, 45, 32, 3);
    f('#120f16', 32, 47, 9, 10); f(`rgb(${r0},${g0},${b0})`, 33, 48, 7, 8); f('#120f16', 35, 51, 3, 4);
  }
  img = c;
  mouths.set(key, c);
  return img;
}

export function drawPortals(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[], overlays: (() => void)[], lights: LightSource[]): void {
  const portals = areaPortals(areaIdOf(realm));
  if (!portals.length) return;
  const rgb = themeRgb(realm.theme);
  for (const p of portals) {
    const fx = p.x * TILE - camX + 16, fy = p.y * TILE - camY + 28;
    const stop = blockedVi(profile, p);
    if (!stop) lights.push({ x: fx + camX, y: fy + camY - 26, radius: 118, color: rgb, flicker: 0.4, seed: hash(p.x) });
    if (fx < -120 || fy < -40 || fx > viewW + 120 || fy > viewH + 120) continue;
    // 5 khung vuông nằm ngang: khung 0 = khoá, 1-4 = mở
    const art = lazyImage(`maps/zone-kit/portal-${realm.theme}.png`);
    drawables.push({ sortY: p.y - 0.35, draw: () => {
      drawShadow(ctx, fx, fy + 2, 64, 0.9);
      if (art && art.naturalHeight >= TILE && art.naturalWidth >= art.naturalHeight) {
        const cell = art.naturalHeight, frames = Math.max(1, Math.round(art.naturalWidth / cell));
        const frame = stop || frames === 1 ? 0 : 1 + (reducedMotion() ? 0 : Math.floor(nowMs / 180) % (frames - 1));
        ctx.drawImage(art, frame * cell, 0, cell, cell, Math.round(fx - cell / 2), Math.round(fy + 6 - cell), cell, cell);
      } else ctx.drawImage(mouthArt(realm.theme, !stop), Math.round(fx) - 36, Math.round(fy) - 66);
      if (stop) return;
      if (!drawPixelFx(ctx, 'astral-world/zone-portal', fx, fy, nowMs)) {
        drawGlow(ctx, fx, fy - 22, 40, rgb, 0.18 + 0.08 * Math.sin(nowMs / 560));
        for (let i = 0; i < 6; i++) {
          const k = (nowMs / 2200 + i / 6) % 1;
          ctx.fillStyle = `rgba(${rgb.join()},${((1 - k) * 0.8).toFixed(2)})`;
          ctx.fillRect(Math.round(fx - 14 + hash(i + p.x) * 28), Math.round(fy - 4 - k * 40), 2, 2);
        }
      }
    } });
    const near = Math.hypot(rt.px - p.x, rt.py - p.y);
    if (near < 6.5) {
      const a = clamp((6.5 - near) / 2, 0, 1);
      overlays.push(() => {
        drawText(ctx, p.labelVi, fx, fy - 84, stop ? '#b9b2c4' : '#fff1cf', 11, a);
        if (stop) drawText(ctx, stop, fx, fy - 70, '#f0a58c', 9, a);
      });
    }
  }
}

// ------------------------------------------------------------------ bàn đá câu đố, cửa câu đố

/** Dấu khắc trên bàn đá, mỗi loại một hình 12×12 (chữ số = độ sáng). */
const GLYPH: Record<AnyPuzzleKind, readonly string[]> = {
  push_blocks: ['......', '.1111.', '.1..1.', '.1..1.', '.1111.', '......'],
  light_beam: ['1.....', '.1...1', '..1.1.', '...1..', '..1...', '.1....'],
  pressure_plates: ['11..11', '11..11', '......', '......', '11..11', '11..11'],
  rune_memory: ['..1...', '.111..', '1.1.1.', '..1...', '..1..1', '..111.'],
  lights_out: ['..11..', '..11..', '11..11', '11..11', '..11..', '..11..'],
  ice_slide: ['..1...', '1.1.1.', '.111..', '1.1.1.', '..1...', '......'],
  water_valves: ['..1...', '..1...', '.111..', '11111.', '11111.', '.111..'],
  echo_melody: ['...11.', '...1.1', '...1..', '.111..', '1111..', '.11...'],
  constellation: ['1.....', '.1...1', '..1.1.', '...1..', '..1...', '.1....'],
  rotating_path: ['..1...', '..1...', '1111..', '...1..', '...111', '......'],
  wind_channels: ['111...', '...1..', '1111..', '......', '11111.', '....1.'],
  balance_weights: ['..1...', '11111.', '1.1.1.', '1.1.1.', '..1...', '.111..'],
  crystal_switch: ['..1...', '.111..', '11.11.', '.111..', '..1...', '1...1.'],
  statue_gaze: ['......', '.1111.', '1.11.1', '.1111.', '......', '..11..'],
  rune_cube: ['.1111.', '1...11', '1111.1', '1..1.1', '1..11.', '1111..'],
};
const tablets = new Map<string, HTMLCanvasElement>();
function tabletArt(theme: Theme, kind: AnyPuzzleKind, state: 'locked' | 'ready' | 'done'): HTMLCanvasElement {
  const key = `${theme}|${kind}|${state}`;
  let img = tablets.get(key);
  if (img) return img;
  const [c, g] = makeCanvas(40, 48);
  const f = fillOf(g);
  const [r, gg, b] = themeRgb(theme);
  const stone = (k: number) => `rgb(${Math.round(58 + r * 0.13 * k)},${Math.round(56 + gg * 0.13 * k)},${Math.round(64 + b * 0.13 * k)})`;
  f('#120f16', 2, 38, 36, 10); f(stone(1), 3, 39, 34, 8); f(stone(2.4), 3, 39, 34, 2); f('#2a2430', 3, 45, 34, 2);
  f('#120f16', 8, 26, 24, 14); f(stone(0.8), 9, 27, 22, 12); f(stone(1.8), 9, 27, 4, 12);
  f('#120f16', 3, 4, 34, 24); f(stone(1.4), 4, 5, 32, 22); f(stone(2.6), 4, 5, 32, 2); f(stone(2.6), 4, 5, 2, 22); f('#2a2430', 4, 25, 32, 2);
  f('#19151f', 9, 8, 22, 16);
  const ink = state === 'locked' ? '#4b4552' : state === 'done' ? '#fff3c4' : `rgb(${r},${gg},${b})`;
  (GLYPH[kind] ?? GLYPH.push_blocks).forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '1') f(ink, 13 + x * 2 + 1, 10 + y * 2, 2, 2); }));
  img = c;
  tablets.set(key, c);
  return img;
}

/** Cửa đá chặn lối: `k` = 0 đóng, 1 đã chìm hết xuống đất. */
function drawDoor(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], theme: Theme, camX: number, camY: number,
  viewW: number, viewH: number, nowMs: number, k: number, drawables: Drawable[]): void {
  const rgb = themeRgb(theme);
  const [r, g, b] = rgb;
  const art = lazyImage(`maps/zone-kit/door-${theme}.png`) ?? lazyImage('maps/zone-kit/door.png');
  for (const [tx, ty] of tiles) {
    const x = tx * TILE - camX, y = ty * TILE - camY;
    if (x < -40 || y < -60 || x > viewW + 8 || y > viewH + 40) continue;
    drawables.push({ sortY: ty + 0.15, draw: () => {
      const tall = Math.round(50 * (1 - k));
      if (tall <= 0) return;
      const shake = k > 0 && k < 1 && !reducedMotion() ? Math.round(Math.sin(nowMs / 26)) : 0;
      if (art && art.naturalWidth >= TILE && art.naturalHeight >= TILE) {
        // chìm dần: phần dưới khuất sau mặt đất
        const left = Math.round(art.naturalHeight * (1 - k));
        ctx.drawImage(art, 0, 0, TILE, left, x + shake, y + TILE - left, TILE, left);
        return;
      }
      const f = fillOf(ctx);
      const by = y + TILE - 2 - tall;
      f('#0e0c12', x + shake, by - 1, TILE, tall + 3);
      f('#4a4352', x + 1 + shake, by, TILE - 2, tall);
      f('#6d6478', x + 1 + shake, by, TILE - 2, 3);
      f('#6d6478', x + 1 + shake, by, 3, tall);
      f('#332d3a', x + TILE - 5 + shake, by + 3, 4, tall - 3);
      if (tall > 26) {
        const glow = 0.55 + 0.25 * Math.sin(nowMs / 700 + tx);
        f(`rgba(${r},${g},${b},${glow.toFixed(2)})`, x + 14 + shake, by + 12, 4, 14);
        f(`rgba(${r},${g},${b},${glow.toFixed(2)})`, x + 9 + shake, by + 17, 14, 4);
      }
    } });
  }
}

const DOOR_MS = 1100;
/** bụi và sáng của hiệu ứng cửa còn lại sau khi cửa đã chìm hết */
const DOOR_FX_MS = 2400;
export function drawPuzzles(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[], overlays: (() => void)[], lights: LightSource[]): void {
  // bẫy theo nhịp và vòng nhìn của quái tuần tra: khung hình chỉ gọi tới đây, nên vẽ cùng chỗ với câu đố
  const tmj = frameTmj;
  if (tmj && tmj.width === realm.width && tmj.height === realm.height) {
    guard('bẫy và quái tuần tra', undefined, () => drawChallenges(ctx, realm, profile, rt, tmj, camX, camY, viewW, viewH, nowMs, overlays));
  }
  const puzzles = areaPuzzles(areaIdOf(realm));
  if (!puzzles.length) return;
  const rgb = themeRgb(realm.theme);
  for (const p of puzzles) {
    const fx = p.x * TILE - camX + 16, fy = p.y * TILE - camY + 28;
    const solved = isPuzzleSolved(profile, p.puzzleId);
    const stop = solved ? null : blockedVi(profile, gateOf(p));
    const t = rt.puzzleFx?.puzzleId === p.puzzleId ? nowMs - rt.puzzleFx.startMs : Infinity;
    if (p.opensTiles?.length) {
      const k = solved ? clamp(t / DOOR_MS, 0, 1) ** 1.6 : 0;
      for (const group of barrierGroups(p.opensTiles)) {
        if (solved && t >= DOOR_FX_MS) continue; // đã mở: nền đã vẽ sẵn lối đi
        if (k < 1) drawDoor(ctx, group, realm.theme, camX, camY, viewW, viewH, nowMs, k, drawables);
        const [gx, gy] = group[Math.floor(group.length / 2)];
        if (!solved) lights.push({ x: gx * TILE + 16, y: gy * TILE + 8, radius: 54, color: rgb });
        else overlays.push(() => drawPixelFx(ctx, 'astral-world/door-open', gx * TILE + 16 - camX, gy * TILE + 28 - camY, t));
      }
    }
    if (!stop) lights.push({ x: fx + camX, y: fy + camY - 26, radius: solved ? 70 : 96, color: solved ? [255, 236, 176] : rgb, flicker: 0.3, seed: hash(p.x + p.y) });
    if (fx < -60 || fy < -40 || fx > viewW + 60 || fy > viewH + 80) continue;
    drawables.push({ sortY: p.y + 0.08, draw: () => {
      drawShadow(ctx, fx, fy + 1, 36);
      ctx.drawImage(tabletArt(realm.theme, p.kind, solved ? 'done' : stop ? 'locked' : 'ready'), Math.round(fx) - 20, Math.round(fy) - 45);
      if (solved) { drawGlow(ctx, fx, fy - 30, 26, [255, 236, 176], 0.22 + 0.06 * Math.sin(nowMs / 800)); return; }
      if (stop) return;
      drawGlow(ctx, fx, fy - 30, 28, rgb, 0.2 + 0.12 * Math.sin(nowMs / 620 + p.x));
      for (let i = 0; i < (pixelFxReady('astral-world/rune-pillar') ? 0 : 4); i++) {
        const k = (nowMs / 2400 + i * 0.25 + p.y * 0.1) % 1;
        ctx.fillStyle = `rgba(${rgb.join()},${((1 - k) * 0.9).toFixed(2)})`;
        ctx.fillRect(Math.round(fx - 16 + hash(i + p.x) * 32), Math.round(fy - 22 - k * 34), 2, 2);
      }
    } });
    if (t < 2900) overlays.push(() => drawSolvedBurst(ctx, fx, fy, t));
    const near = Math.hypot(rt.px - p.x, rt.py - p.y);
    if (near < 5 && !rt.board) {
      const a = clamp((5 - near) / 1.6, 0, 1);
      overlays.push(() => {
        drawText(ctx, p.titleVi, fx, fy - 64, solved ? '#cdbf98' : stop ? '#b9b2c4' : '#fff1cf', 11, a);
        drawText(ctx, solved ? 'Đã giải' : stop ?? puzzleRules(p.kind).nameVi, fx, fy - 51, solved ? '#9fe6a8' : stop ? '#f0a58c' : '#c9bfa8', 9, a);
      });
    }
  }
}

/** Nổ sáng khi giải xong; ưu tiên ảnh hiệu ứng, chưa có thì vẽ tay (một nhịp sáng, không nháy). */
export function drawSolvedBurst(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, scale = 1): void {
  if (t < 0) return;
  if (drawPixelFx(ctx, 'astral-world/puzzle-solved', x, y, t, { scale })) return;
  if (t > 1600) return;
  const u = t / 1600, fade = 1 - u, r = (12 + 70 * Math.sqrt(u)) * scale;
  drawGlow(ctx, x, y, 60 * scale * (0.4 + u), [255, 236, 170], 0.5 * fade);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, d = r * (0.8 + 0.2 * hash(i));
    ctx.fillStyle = `rgba(255,${Math.round(240 - hash(i) * 50)},${Math.round(190 - hash(i * 3) * 70)},${fade.toFixed(2)})`;
    ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.7 - u * 14), i % 3 ? 2 : 3, i % 3 ? 2 : 3);
  }
}

// ------------------------------------------------------------------ Quán Quân

export interface ChampionHere { championId: string; nameVi: string; packId: string; x: number; y: number; sheet: string; tintHex: string; ruleVi: string; lockedVi: string | null }
/** Quán Quân còn đứng trong khu này (chưa hạ). */
export function championHere(realm: RealmMapSpec, profile: ExpeditionProfile): ChampionHere | undefined {
  const spot = zoneOfSpec(realm)?.champion;
  const def = spot ? EXPEDITION_CHAMPIONS_BY_ID[spot.championId] : undefined;
  if (!spot || !def || isChampionCleared(profile, spot.championId)) return undefined;
  const lockedVi = blockedVi(profile, { requiresPuzzles: spot.requiresPuzzles });
  return { championId: def.championId, nameVi: def.nameVi, packId: def.packId, x: spot.x, y: spot.y, lockedVi, ruleVi: def.ruleVi, sheet: def.spritePath, tintHex: def.tintHex };
}

export function drawChampion(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[], overlays: (() => void)[], lights: LightSource[],
  standIn: (fx: number, fy: number) => void): void {
  const c = championHere(realm, profile);
  if (!c) return;
  const fx = c.x * TILE - camX + 16, fy = c.y * TILE - camY + 26;
  lights.push({ x: fx + camX, y: fy + camY - 24, radius: 150, color: [255, 150, 90], flicker: 0.5, seed: 0.3 });
  if (fx < -160 || fy < -60 || fx > viewW + 160 || fy > viewH + 180) return;
  const near = Math.hypot(rt.px - c.x, rt.py - c.y);
  const dir = near < 9 ? dirTo(c, { x: rt.px, y: rt.py }, 0) : 0;
  drawables.push({ sortY: c.y + 0.02, draw: () => {
    drawShadow(ctx, fx, fy + 2, 54);
    if (!drawPixelFx(ctx, 'astral-world/champion-aura', fx, fy, nowMs, { part: 'back' })) {
      drawGlow(ctx, fx, fy - 24, 62, [255, 120, 70], 0.2 + 0.08 * Math.sin(nowMs / 640));
      for (let i = 0; i < 8; i++) {
        const k = (nowMs / 2000 + i / 8) % 1;
        ctx.fillStyle = `rgba(255,${Math.round(190 - k * 100)},90,${((1 - k) * 0.85).toFixed(2)})`;
        ctx.fillRect(Math.round(fx - 26 + hash(i * 5) * 52), Math.round(fy - k * 62), 2, 3);
      }
    }
    const plain = unitSheet(c.sheet);
    const sheet = plain && tintedSheet(c.sheet, plain, c.tintHex);
    if (sheet) drawUnit(ctx, sheet, fx, fy, dir, 'idle', 0, nowMs, { seed: unitSeed(c.championId), size: sheet.cell < 96 ? Math.round(sheet.cell * 1.5) : sheet.cell });
    else if (unitMissing(c.sheet)) standIn(fx, fy);
    drawPixelFx(ctx, 'astral-world/champion-aura', fx, fy, nowMs, { part: 'front' });
  } });
  overlays.push(() => {
    const a = clamp((11 - near) / 3, 0, 1);
    drawText(ctx, c.nameVi, fx, fy - 108, '#ffc08a', 12, a);
    drawText(ctx, 'Quán Quân · giữ Ấn Lửa', fx, fy - 94, '#d9a184', 9, a);
    // lại gần mới hiện luật của nó, để biết trước khi thách đấu
    drawText(ctx, c.lockedVi ?? c.ruleVi, fx, fy + 16, c.lockedVi ? '#ffb0a0' : '#f4e6c8', 10, clamp(4.5 - near, 0, 1));
  });
}

// ------------------------------------------------------------------ lời nhắc tương tác

export const gateOf = (p: PuzzleSpec): { requiresPuzzles?: readonly string[] } => ({ requiresPuzzles: p.requiresPuzzles });
type Prompt = NonNullable<OverworldRuntimeState['promptHint']>;
export function findZonePrompts(realm: RealmMapSpec, profile: ExpeditionProfile, offer: (p: Point, reach: number, weight: number, make: () => Prompt, sight?: boolean) => void): void {
  const areaId = areaIdOf(realm);
  for (const p of areaPortals(areaId)) {
    offer(p, 1.9, 1.05, () => {
      const stop = blockedVi(profile, p);
      return { kind: 'portal', labelVi: stop ? `Cổng đang khoá · ${stop}` : p.labelVi, targetId: p.portalId, ...(stop ? { lockedVi: stop } : {}) };
    });
  }
  for (const p of areaPuzzles(areaId)) {
    if (isPuzzleSolved(profile, p.puzzleId)) continue;
    offer(p, 1.8, 0.95, () => {
      const stop = blockedVi(profile, gateOf(p));
      return { kind: 'puzzle', labelVi: stop ? `Câu đố còn khoá · ${stop}` : `Giải câu đố · ${p.titleVi}`, targetId: p.puzzleId, ...(stop ? { lockedVi: stop } : {}) };
    });
  }
  const champion = championHere(realm, profile);
  if (champion) offer(champion, 2.2, 1, () => ({ kind: 'champion', labelVi: `Thách đấu Quán Quân · ${champion.nameVi}`, targetId: champion.packId, ...(champion.lockedVi ? { lockedVi: champion.lockedVi } : {}) }));
}

/** Nạp trước các hiệu ứng dùng trên bản đồ. Gọi một lần khi vào bản đồ; thiếu ảnh cũng không sao. */
export const AREA_FX = ['torch', 'zone-portal', 'door-open', 'puzzle-solved', 'champion-aura'].map((n) => `astral-world/${n}`);
let fxAsked = false;
export function warmAreaFx(): void {
  if (fxAsked) return;
  fxAsked = true;
  void loadPixelFx(AREA_FX).catch(() => { fxAsked = false; });
}
