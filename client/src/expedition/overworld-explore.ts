/**
 * Sương khám phá (lưu ở localStorage theo người chơi và vùng) và bản đồ nhỏ.
 */

import {
  EXPEDITION_GATEKEEPERS_BY_ID,
  EXPEDITION_NPCS_BY_ID,
  areaIdOf,
  areaPortals,
  areaPuzzles,
  blockedVi,
  isPuzzleSolved,
  npcMarker,
  questSpots,
  type ExpeditionProfile,
  type NpcMarker,
  type RealmMapSpec,
} from '../../../shared/src';
import {
  BAYER4, TILE, clamp, guard, isEncounterPresent, makeCanvas, mapCrossings, npcsHere, patrolRouteOf, resetPen, simOf, tidyProfile, wildPacksOf,
  type OverworldRuntimeState, type Point, type Theme,
} from './overworld-core';
import { HAZARD_RGB, championHere, hazardsOf, isDungeon, readyPieces } from './overworld-areas';
import { lazyImage } from './overworld-sprites';
import { isRareMonster, nodeReady } from './overworld-places';
import { terrainIsChunked, type TiledTmjMap } from './store';

/** hạt sương: số điểm trên mỗi ô (mỗi hạt 4 px) */
const GRAIN = 8;
/** tầm nhìn và bề rộng dải mờ ở mép, tính bằng ô */
const SIGHT = 13;
const EDGE = 4.2;
const LEVELS = 6;
const BLOCK = 2;

interface FogState {
  key: string;
  width: number;
  height: number;
  /** nơi người chơi đã đứng, theo khối 2×2 ô */
  visited: Uint8Array;
  cols: number;
  seen: Uint8Array;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** độ phủ từng hạt, 255 = chưa thấy */
  cover: Uint8Array;
  rgb: readonly [number, number, number];
  lastBlock: number;
  sight: number;
  dirty: boolean;
  savedAt: number;
}

let fog: FogState | null = null;
const FOG_RGB: Record<Theme, readonly [number, number, number]> = {
  meadow: [28, 42, 48], snow: [58, 72, 94], desert: [66, 50, 32], underwater: [10, 34, 48], volcano: [30, 18, 22], night: [22, 16, 42], aurora: [22, 32, 54],
};

/** trong hầm nhìn gần hơn */
const SIGHT_DARK = 9;
const brushes = new Map<number, Uint8Array>();
const brushR = (sight: number): number => Math.round(sight * GRAIN);
/** độ phủ còn lại quanh nơi đã đứng: trong = 0, mép tăng dần theo bậc có rải hạt */
function fogBrush(sight: number): Uint8Array {
  const known = brushes.get(sight);
  if (known) return known;
  const BRUSH_R = brushR(sight), n = BRUSH_R * 2;
  const brush = new Uint8Array(n * n).fill(255);
  brushes.set(sight, brush);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - BRUSH_R, y + 0.5 - BRUSH_R) / GRAIN;
      const v = clamp((d - (sight - EDGE)) / EDGE, 0, 1);
      const level = Math.min(LEVELS, Math.floor(v * LEVELS + (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16));
      brush[y * n + x] = Math.round((level / LEVELS) * 255);
    }
  }
  return brush;
}

function stamp(f: FogState, bx: number, by: number, paint: boolean): void {
  const cx = bx * BLOCK + BLOCK / 2, cy = by * BLOCK + BLOCK / 2;
  const BRUSH_R = brushR(f.sight), b = fogBrush(f.sight), n = BRUSH_R * 2;
  const ox = Math.round(cx * GRAIN) - BRUSH_R, oy = Math.round(cy * GRAIN) - BRUSH_R;
  const w = f.canvas.width, h = f.canvas.height;
  for (let y = Math.max(0, -oy); y < n && oy + y < h; y++) {
    for (let x = Math.max(0, -ox); x < n && ox + x < w; x++) {
      const v = b[y * n + x], i = (oy + y) * w + ox + x;
      if (v < f.cover[i]) f.cover[i] = v;
    }
  }
  if (paint) paintFog(f, ox, oy, n, n);
  const r = f.sight - EDGE * 0.45;
  for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(f.height, cy + r); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(f.width, cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r * r) f.seen[y * f.width + x] = 1;
    }
  }
}

/** Chép vùng độ phủ vừa đổi ra canvas. */
function paintFog(f: FogState, x0: number, y0: number, w0: number, h0: number): void {
  const x = Math.max(0, x0), y = Math.max(0, y0);
  const w = Math.min(f.canvas.width, x0 + w0) - x, h = Math.min(f.canvas.height, y0 + h0) - y;
  if (w <= 0 || h <= 0) return;
  const img = f.ctx.createImageData(w, h);
  const [r, g, b] = f.rgb;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = f.cover[(y + j) * f.canvas.width + x + i];
    }
  }
  f.ctx.putImageData(img, x, y);
}

function pack(bits: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) if (bits[i + b]) byte |= 1 << b;
    out += String.fromCharCode(byte);
  }
  return btoa(out);
}
function unpack(text: string, bits: Uint8Array): void {
  const raw = atob(text);
  for (let i = 0; i < raw.length; i++) for (let b = 0; b < 8; b++) if (i * 8 + b < bits.length && raw.charCodeAt(i) & (1 << b)) bits[i * 8 + b] = 1;
}

const fogKey = (tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile): string => `astral-expedition.fog.${profile.playerId}.${areaIdOf(realm)}.${tmj.width}x${tmj.height}`;
export function fogOf(tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile): FogState {
  const key = fogKey(tmj, realm, profile);
  if (fog?.key === key) return fog;
  if (fog?.dirty) saveFog(fog);
  const cols = Math.ceil(tmj.width / BLOCK), rows = Math.ceil(tmj.height / BLOCK);
  const [canvas, ctx] = makeCanvas(tmj.width * GRAIN, tmj.height * GRAIN);
  fog = { key, width: tmj.width, height: tmj.height, visited: new Uint8Array(cols * rows), cols, seen: new Uint8Array(tmj.width * tmj.height), canvas, ctx,
    cover: new Uint8Array(canvas.width * canvas.height).fill(255), rgb: FOG_RGB[realm.theme], lastBlock: -1, dirty: false, savedAt: 0, sight: isDungeon(realm) ? SIGHT_DARK : SIGHT };
  try {
    const saved = localStorage.getItem(key);
    if (saved) unpack(saved, fog.visited);
  } catch { /* chế độ riêng tư hoặc dữ liệu hỏng: coi như chưa khám phá */ }
  for (let i = 0; i < fog.visited.length; i++) if (fog.visited[i]) stamp(fog, i % cols, Math.floor(i / cols), false);
  paintFog(fog, 0, 0, canvas.width, canvas.height);
  return fog;
}

/** Bản tính sẵn của `seenTiles` theo khoá sương và chuỗi đã lưu: bản đồ lớn (tới 220×150 ô) vẽ lại 4 lần mỗi giây nên không tính lại. */
const seenMemo = new Map<string, { saved: string; seen: Uint8Array }>();
/** Ô đã thấy của một khu bất kỳ, đọc từ bản lưu (cho bản đồ lớn). */
export function seenTiles(tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile): Uint8Array {
  const key = fogKey(tmj, realm, profile);
  if (fog?.key === key) return fog.seen;
  let saved = '';
  try { saved = localStorage.getItem(key) ?? ''; } catch { /* chế độ riêng tư */ }
  const memo = seenMemo.get(key);
  if (memo && memo.saved === saved) return memo.seen;
  const cols = Math.ceil(tmj.width / BLOCK), rows = Math.ceil(tmj.height / BLOCK);
  const visited = new Uint8Array(cols * rows), seen = new Uint8Array(tmj.width * tmj.height);
  try {
    if (saved) unpack(saved, visited);
  } catch { /* dữ liệu hỏng: coi như chưa khám phá */ }
  const r = (isDungeon(realm) ? SIGHT_DARK : SIGHT) - EDGE * 0.45;
  for (let i = 0; i < visited.length; i++) {
    if (!visited[i]) continue;
    const cx = (i % cols) * BLOCK + BLOCK / 2, cy = Math.floor(i / cols) * BLOCK + BLOCK / 2;
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(tmj.height, cy + r); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(tmj.width, cx + r); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r * r) seen[y * tmj.width + x] = 1;
    }
  }
  if (seenMemo.size > 24) seenMemo.clear();
  seenMemo.set(key, { saved, seen });
  return seen;
}

function saveFog(f: FogState): void {
  f.dirty = false;
  try { localStorage.setItem(f.key, pack(f.visited)); } catch { /* chế độ riêng tư */ }
}

export function updateFog(f: FogState, tileX: number, tileY: number, nowMs: number): void {
  const bx = Math.floor(Math.round(tileX) / BLOCK), by = Math.floor(Math.round(tileY) / BLOCK);
  const i = by * f.cols + bx;
  if (i !== f.lastBlock && i >= 0 && i < f.visited.length) {
    f.lastBlock = i;
    if (!f.visited[i]) {
      f.visited[i] = 1;
      f.dirty = true;
      stamp(f, bx, by, true);
    }
  }
  if (f.dirty && nowMs - f.savedAt > 4000) { f.savedAt = nowMs; saveFog(f); }
}

export function isSeen(f: FogState, x: number, y: number): boolean {
  const tx = Math.round(x), ty = Math.round(y);
  return tx >= 0 && ty >= 0 && tx < f.width && ty < f.height && f.seen[ty * f.width + tx] === 1;
}

/** Phần sương phủ lên cảnh: chỗ chưa tới thì mờ tối, mép rải hạt kiểu pixel. */
export function drawWorldFog(ctx: CanvasRenderingContext2D, f: FogState, camX: number, camY: number, viewW: number, viewH: number): void {
  const px = TILE / GRAIN;
  const sx = Math.floor(camX / px), sy = Math.floor(camY / px);
  const w = Math.min(f.canvas.width - sx, Math.ceil(viewW / px) + 1), h = Math.min(f.canvas.height - sy, Math.ceil(viewH / px) + 1);
  ctx.globalAlpha = 0.74;
  ctx.drawImage(f.canvas, sx, sy, w, h, sx * px - camX, sy * px - camY, w * px, h * px);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ nhiệm vụ

interface QuestInfo { profile: ExpeditionProfile; mapId: string; at: number; spots: readonly Point[]; marks: ReadonlyMap<string, NpcMarker> }
let quests: QuestInfo | null = null;
/** Điểm của nhiệm vụ đang theo dõi và dấu trên đầu NPC. Hỏi lại khi hồ sơ đổi hoặc mỗi nửa giây. */
export function questInfo(realm: RealmMapSpec, profile: ExpeditionProfile, nowMs: number): QuestInfo {
  if (quests && quests.profile === profile && quests.mapId === areaIdOf(realm) && Math.abs(nowMs - quests.at) < 500) return quests;
  const marks = new Map<string, NpcMarker>();
  for (const npc of npcsHere(profile, realm.mapId, nowMs)) {
    const mark = guard('dấu nhiệm vụ trên NPC', null, () => npcMarker(profile, npc.npcId));
    if (mark) marks.set(npc.npcId, mark);
  }
  const spots = guard<readonly Point[]>('điểm nhiệm vụ', [], () => questSpots(profile, realm.mapId, (npcId) => EXPEDITION_NPCS_BY_ID[npcId]));
  quests = { profile, mapId: areaIdOf(realm), at: nowMs, spots, marks };
  return quests;
}

// ------------------------------------------------------------------ bản đồ nhỏ

/** px trên bản đồ nhỏ cho mỗi ô */
export const MINI_SCALE = 3;
const MINI_RATIO = 84 / 156;
let miniCheckedAt = -1e9;
/** bản đồ nhỏ của từng khu; `parts` = số mảnh nền đã chép vào */
const miniGround = new WeakMap<TiledTmjMap, { canvas: HTMLCanvasElement; parts: number }>();
const miniTiles = new WeakMap<TiledTmjMap, HTMLCanvasElement>();

/** Nền thu nhỏ: vẽ từ ô gạch, rồi chép dần các mảnh ảnh nền đã nạp lên trên. */
export function groundMap(realm: RealmMapSpec, tmj: TiledTmjMap): HTMLCanvasElement {
  let g = miniGround.get(tmj);
  if (!g) {
    g = { canvas: makeCanvas(tmj.width * MINI_SCALE, tmj.height * MINI_SCALE)[0], parts: -1 };
    miniGround.set(tmj, g);
  }
  // khu con có sẵn ảnh thu nhỏ của cả khu; chưa tải xong thì dùng các mảnh nền đang có
  const small = realm.zoneId || terrainIsChunked(tmj.width, tmj.height) ? lazyImage(`maps/${areaIdOf(realm)}/map-small.png`) : undefined;
  const whole = small?.naturalWidth === tmj.width * 6 && small.naturalHeight === tmj.height * 6 ? small : undefined;
  const pieces = whole ? [{ img: whole, ox: 0, oy: 0, w: tmj.width * TILE, h: tmj.height * TILE }] : readyPieces(areaIdOf(realm), realm, tmj);
  const parts = whole ? Infinity : pieces.length;
  if (parts <= g.parts) return g.canvas;
  g.parts = parts;
  const ctx = g.canvas.getContext('2d')!;
  ctx.drawImage(tilesMap(tmj, realm.theme), 0, 0);
  if (!pieces.length) return g.canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const k = MINI_SCALE / TILE;
  for (const p of pieces) ctx.drawImage(p.img, p.ox * k, p.oy * k, p.w * k, p.h * k);
  // tô nổi đường đi và vách cho dễ đọc
  const grid = tmj.layers[0].data;
  for (let i = 0; i < grid.length; i++) {
    const gid = grid[i];
    if (gid === 4) ctx.fillStyle = 'rgba(8,10,16,.34)';
    else if (gid === 3 || gid === 6) ctx.fillStyle = 'rgba(255,236,190,.2)';
    else continue;
    ctx.fillRect((i % tmj.width) * MINI_SCALE, Math.floor(i / tmj.width) * MINI_SCALE, MINI_SCALE, MINI_SCALE);
  }
  return g.canvas;
}

const MINI_GROUND: Record<Theme, readonly [grass: string, tall: string, road: string, wall: string, water: string]> = {
  meadow: ['#6f9a4c', '#557f3e', '#c2a46a', '#33452f', '#4a86a8'], snow: ['#c9d8e8', '#a9bfd6', '#9aa3b4', '#5c6c84', '#6ea6cf'],
  desert: ['#d8b878', '#b99a58', '#f0dcaa', '#7c5f3c', '#4fa3a0'], underwater: ['#2f7f88', '#25686f', '#8fc4b4', '#173a48', '#1b5a86'],
  volcano: ['#5c4a4c', '#4a3a3e', '#8f7a70', '#2a2026', '#d8642c'], night: ['#4f4580', '#3d3568', '#8a7cb4', '#241d40', '#5b4bb0'],
  aurora: ['#8fb0c8', '#6f93b0', '#c8dcea', '#3c5470', '#4fa9c4'],
};
/** Chưa có ảnh nền đúng cỡ: bản đồ nhỏ vẽ thẳng từ ô gạch, không dùng ảnh của bản đồ cũ. */
function tilesMap(tmj: TiledTmjMap, theme: Theme): HTMLCanvasElement {
  let c = miniTiles.get(tmj);
  if (!c) {
    const [canvas, ctx] = makeCanvas(tmj.width * MINI_SCALE, tmj.height * MINI_SCALE);
    const [grass, tall, road, wall, water] = MINI_GROUND[theme];
    const color: Record<number, string> = { 1: grass, 2: tall, 3: road, 4: wall, 5: water, 6: road, 7: wall, 8: road };
    const grid = tmj.layers[0].data;
    for (let i = 0; i < grid.length; i++) {
      ctx.fillStyle = color[grid[i]] ?? wall;
      ctx.fillRect((i % tmj.width) * MINI_SCALE, Math.floor(i / tmj.width) * MINI_SCALE, MINI_SCALE, MINI_SCALE);
    }
    c = canvas;
    miniTiles.set(tmj, c);
  }
  return c;
}

export interface MapMarker {
  x: number; y: number;
  kind: 'anchor' | 'gate' | 'boss' | 'portal' | 'npc' | 'quest' | 'chest' | 'node' | 'lore' | 'link' | 'puzzle' | 'champion' | 'elite' | 'hazard' | 'rare';
  done?: boolean;
  /** màu riêng (bẫy: theo loại bẫy) */
  tone?: string;
}

const MARK_COLOR: Record<MapMarker['kind'], string> = {
  anchor: '#ff9b45', gate: '#ff5d5d', boss: '#ff3d7f', portal: '#8fd6ff', npc: '#9fe6a8', quest: '#ffe25e', chest: '#f0c14e', node: '#b7d08a', lore: '#d7c8ff', link: '#9bdecf', puzzle: '#c9a6ff', champion: '#ff8a3d',
  elite: '#ff6a4a', hazard: '#ffd27a', rare: '#ffd45e',
};

/** Bẫy đáng ghi lên bản đồ (bùn và gió nhẹ thì không), mỗi vùng một dấu ở giữa. */
export function hazardMarkers(tmj: TiledTmjMap, see: (p: Point) => boolean): MapMarker[] {
  const out: MapMarker[] = [];
  for (const h of hazardsOf(tmj)) {
    if (h.kind === 'slow' || h.kind === 'push') continue;
    const p = { x: Math.floor(h.x + h.w / 2), y: Math.floor(h.y + h.h / 2) };
    if (see(p)) out.push({ ...p, kind: 'hazard', tone: `rgb(${HAZARD_RGB[h.kind].join(',')})` });
  }
  return out;
}
/** Chỗ của quái tinh anh đi tuần (đã thấy). */
export function eliteMarkers(tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile, see: (p: Point) => boolean, where?: (id: string) => Point | undefined): MapMarker[] {
  const out: MapMarker[] = [];
  for (const pack of wildPacksOf(realm)) {
    if (!pack.elite || !isEncounterPresent(profile, pack.wildId) || !patrolRouteOf(tmj, realm, pack)) continue;
    const at = where?.(pack.wildId) ?? pack;
    if (see(pack)) out.push({ x: Math.round(at.x), y: Math.round(at.y), kind: 'elite' });
  }
  return out;
}

/** Đàn có biến thể hiếm (thỏ vàng…) đã thấy qua sương: ghi lên bản đồ để người chơi tìm lại. */
export function rareMarkers(realm: RealmMapSpec, profile: ExpeditionProfile, see: (p: Point) => boolean, where?: (id: string) => Point | undefined): MapMarker[] {
  const out: MapMarker[] = [];
  for (const pack of wildPacksOf(realm)) {
    if (!pack.monsterIds.some(isRareMonster) || !isEncounterPresent(profile, pack.wildId)) continue;
    const at = where?.(pack.wildId) ?? pack;
    if (see(pack)) out.push({ x: Math.round(at.x), y: Math.round(at.y), kind: 'rare' });
  }
  return out;
}

/** Mọi điểm đáng chú ý của vùng. `quest` là điểm nhiệm vụ do bên nhiệm vụ đưa vào. */
export function mapMarkers(tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile, f: FogState, rt: OverworldRuntimeState,
  quest: readonly Point[] = [], nowMs = 0): MapMarker[] {
  const out: MapMarker[] = [];
  for (const n of realm.resourceNodes ?? []) if (nodeReady(profile, n) && isSeen(f, n.x, n.y)) out.push({ x: n.x, y: n.y, kind: 'node' });
  for (const l of mapCrossings(tmj)) if (isSeen(f, l.from.x, l.from.y)) out.push({ x: l.from.x, y: l.from.y, kind: 'link' });
  for (const l of realm.loreSpots ?? []) if (isSeen(f, l.x, l.y)) out.push({ x: l.x, y: l.y, kind: 'lore' });
  for (const c of realm.chests) {
    if (profile.openedChests.includes(c.chestId) || !isSeen(f, c.x, c.y)) continue;
    if (c.hidden && Math.hypot(c.x - rt.px, c.y - rt.py) > 3.4) continue; // rương ẩn không lộ trên bản đồ
    out.push({ x: c.x, y: c.y, kind: 'chest' });
  }
  for (const npc of npcsHere(profile, realm.mapId, nowMs)) {
    const slot = realm.npcSlots?.find((s) => s.slotId === npc.slotId);
    if (slot && isSeen(f, slot.x, slot.y)) out.push({ x: slot.x, y: slot.y, kind: 'npc' });
  }
  for (const a of realm.restAnchors) if (isSeen(f, a.x, a.y) || a.anchorId === profile.lastRestAnchorId) out.push({ x: a.x, y: a.y, kind: 'anchor' });
  if (realm.backPortal && isSeen(f, realm.backPortal.x, realm.backPortal.y)) out.push({ x: realm.backPortal.x, y: realm.backPortal.y, kind: 'portal' });
  if (realm.exitPortal && (isSeen(f, realm.exitPortal.x, realm.exitPortal.y) || profile.clearedBosses.includes(realm.bossAltar.bossId))) {
    out.push({ x: realm.exitPortal.x, y: realm.exitPortal.y, kind: 'portal' });
  }
  for (const id of realm.gatekeeperIds) {
    const gk = EXPEDITION_GATEKEEPERS_BY_ID[id];
    if (!gk) continue;
    const g = simOf(rt).guards.get(id);
    out.push({ x: g?.x ?? gk.x, y: g?.y ?? gk.y, kind: 'gate', done: !isEncounterPresent(profile, id) });
  }
  for (const p of areaPortals(areaIdOf(realm))) if (isSeen(f, p.x, p.y)) out.push({ x: p.x, y: p.y, kind: 'portal', done: Boolean(blockedVi(profile, p)) });
  for (const p of areaPuzzles(areaIdOf(realm))) if (isSeen(f, p.x, p.y)) out.push({ x: p.x, y: p.y, kind: 'puzzle', done: isPuzzleSolved(profile, p.puzzleId) });
  const champion = championHere(realm, profile);
  if (champion && isSeen(f, champion.x, champion.y)) out.push({ x: champion.x, y: champion.y, kind: 'champion' });
  const see = (p: Point) => isSeen(f, p.x, p.y);
  out.push(...hazardMarkers(tmj, see));
  const packs = simOf(rt).packs;
  out.push(...eliteMarkers(tmj, realm, profile, see, (id) => packs.get(id)));
  out.push(...rareMarkers(realm, profile, see, (id) => packs.get(id)));
  if (!realm.zoneId) out.push({ x: realm.bossAltar.x, y: realm.bossAltar.y, kind: 'boss', done: profile.clearedBosses.includes(realm.bossAltar.bossId) });
  for (const q of quest) out.push({ x: q.x, y: q.y, kind: 'quest' });
  return out;
}

export function drawMarker(ctx: CanvasRenderingContext2D, m: MapMarker, x: number, y: number, edge: boolean, nowMs: number): void {
  const f = (color: string, dx: number, dy: number, w: number, h: number) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
  const dark = '#0c0910';
  const c = m.done ? '#7fb38a' : m.tone ?? MARK_COLOR[m.kind] ?? '#ffffff';
  if (edge) {
    f(dark, -4, -4, 9, 9); f(c, -3, -3, 7, 7); f(dark, -1, -1, 3, 3);
    return;
  }
  switch (m.kind) {
    case 'anchor': f(dark, -4, -5, 9, 11); f(c, -3, 1, 7, 4); f(c, -2, -2, 5, 4); f(c, 0, -4, 2, 3); f('#fff0b0', -1, 1, 3, 3); break;
    case 'gate':
      f(dark, -5, -5, 11, 11);
      if (m.done) { f(c, -3, 0, 2, 2); f(c, -1, 2, 2, 2); f(c, 1, 0, 2, 2); f(c, 3, -2, 1, 2); } else { f(c, -4, -4, 9, 9); f(dark, -2, -1, 2, 2); f(dark, 2, -1, 2, 2); f(dark, -1, 2, 4, 1); }
      break;
    case 'boss':
      f(dark, -6, -6, 13, 12); f(c, -5, 1, 11, 4); f(c, -5, -4, 2, 5); f(c, 0, -5, 2, 6); f(c, 4, -4, 2, 5);
      if (!m.done && Math.floor(nowMs / 700) % 2) f('#ffd5e2', 0, 2, 2, 2);
      break;
    case 'portal': f(dark, -4, -5, 9, 11); f(m.done ? '#8d8796' : c, -3, -4, 7, 9); f('#1c3a58', -1, -2, 3, 6); break;
    case 'puzzle': f(dark, -4, -4, 9, 9); f(c, -3, -3, 7, 7); f(dark, -1, -1, 3, 1); f(dark, -1, 1, 3, 1); break;
    case 'champion': f(dark, -5, -5, 11, 11); f(c, -4, 0, 9, 4); f(c, -4, -4, 2, 4); f(c, 0, -4, 1, 4); f(c, 3, -4, 2, 4); break;
    case 'npc': f(dark, -3, -4, 7, 9); f(c, -2, 0, 5, 4); f('#f2d8b4', -1, -3, 3, 3); break;
    case 'quest': { const up = Math.round(Math.sin(nowMs / 300) * 1.5); f(dark, -3, -7 + up, 7, 13); f(c, -1, -6 + up, 3, 7); f(c, -1, 2 + up, 3, 3); break; }
    case 'chest': f(dark, -4, -3, 9, 8); f(c, -3, -2, 7, 6); f('#7a4a1c', -3, 1, 7, 1); break;
    case 'lore': f(dark, -2, -4, 6, 9); f(c, -1, -3, 4, 7); break;
    case 'elite': f(dark, -5, -5, 11, 10); f(c, -4, -3, 9, 6); f(c, -5, -5, 2, 3); f(c, 4, -5, 2, 3); f(dark, -2, -1, 2, 2); f(dark, 1, -1, 2, 2); f(c, -2, 3, 5, 1); break;
    case 'hazard': f(dark, -5, -5, 11, 10); f(c, -1, -4, 3, 2); f(c, -2, -2, 5, 2); f(c, -3, 0, 7, 2); f(c, -4, 2, 9, 2); f(dark, 0, -2, 1, 3); f(dark, 0, 2, 1, 1); break;
    case 'link': f(dark, -2, -3, 5, 7); f(c, -1, -2, 3, 5); break;
    case 'rare': f(dark, -4, -4, 9, 9); f(c, -1, -4, 3, 9); f(c, -4, -1, 9, 3); f('#fff6c8', 0, 0, 1, 1); break;
    default: f(dark, -2, -2, 4, 4); f(c, -1, -1, 2, 2);
  }
}

/**
 * Bản đồ nhỏ: cửa sổ quanh người chơi, có sương khám phá, mục tiêu ngoài khung nằm ở mép.
 * Tự đặt cỡ canvas khớp px màn hình theo số nguyên (khung hiển thị do CSS quyết định).
 */
export function drawMinimap(params: {
  ctx: CanvasRenderingContext2D;
  tmj: TiledTmjMap;
  realm: RealmMapSpec;
  profile: ExpeditionProfile;
  rt: OverworldRuntimeState;
  nowMs: number;
  /** bỏ trống = tự lấy từ nhiệm vụ đang theo dõi */
  quest?: readonly { x: number; y: number }[];
}): void {
  guard('bản đồ nhỏ', undefined, () => paintMinimap({ ...params, profile: tidyProfile(params.profile) }));
}

function paintMinimap(params: Parameters<typeof drawMinimap>[0]): void {
  const { ctx, tmj, realm, profile, rt, nowMs } = params;
  const canvas = ctx.canvas;
  resetPen(ctx);
  if (nowMs - miniCheckedAt > 500) {
    miniCheckedAt = nowMs;
    const shown = canvas.clientWidth * (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
    const scale = Math.max(1, Math.round(shown / 240));
    const w = clamp(Math.round((shown || 234) / scale), 120, 360);
    if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * MINI_RATIO); }
  }
  const MINI_W = canvas.width, MINI_H = canvas.height;
  ctx.imageSmoothingEnabled = false;
  const f = fogOf(tmj, realm, profile);
  const ground = groundMap(realm, tmj);
  const mapW = tmj.width * MINI_SCALE, mapH = tmj.height * MINI_SCALE;
  const meX = (rt.px + 0.5) * MINI_SCALE, meY = (rt.py + 0.7) * MINI_SCALE;
  const ox = mapW <= MINI_W ? (mapW - MINI_W) / 2 : clamp(meX - MINI_W / 2, 0, mapW - MINI_W);
  const oy = mapH <= MINI_H ? (mapH - MINI_H) / 2 : clamp(meY - MINI_H / 2, 0, mapH - MINI_H);
  ctx.fillStyle = '#0b0a12';
  ctx.fillRect(0, 0, MINI_W, MINI_H);
  ctx.drawImage(ground, -Math.round(ox), -Math.round(oy));
  ctx.globalAlpha = 0.9;
  ctx.drawImage(f.canvas, 0, 0, f.canvas.width, f.canvas.height, -Math.round(ox), -Math.round(oy), mapW, mapH);
  ctx.globalAlpha = 1;
  for (const m of mapMarkers(tmj, realm, profile, f, rt, params.quest ?? questInfo(realm, profile, nowMs).spots, nowMs)) {
    const x = Math.round((m.x + 0.5) * MINI_SCALE - ox), y = Math.round((m.y + 0.5) * MINI_SCALE - oy);
    const inside = x > 4 && y > 4 && x < MINI_W - 4 && y < MINI_H - 4;
    if (inside) { drawMarker(ctx, m, x, y, false, nowMs); continue; }
    // chỉ mục tiêu chính mới chỉ đường ở mép khung
    if (m.done || (m.kind !== 'gate' && m.kind !== 'boss' && m.kind !== 'quest')) continue;
    drawMarker(ctx, m, clamp(x, 6, MINI_W - 7), clamp(y, 6, MINI_H - 7), true, nowMs);
  }
  // mũi tên người chơi theo 8 hướng
  const x = Math.round(meX - ox), y = Math.round(meY - oy);
  const a = rt.dir * Math.PI / 4;
  const dx = -Math.sin(a), dy = Math.cos(a);
  const tri = (len: number, half: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + dx * len, y + dy * len);
    ctx.lineTo(x - dx * len * 0.7 - dy * half, y - dy * len * 0.7 + dx * half);
    ctx.lineTo(x - dx * len * 0.35, y - dy * len * 0.35);
    ctx.lineTo(x - dx * len * 0.7 + dy * half, y - dy * len * 0.7 - dx * half);
    ctx.fill();
  };
  tri(10, 8, '#0b0910');
  tri(7.5, 5.5, '#fff2b8');
}
