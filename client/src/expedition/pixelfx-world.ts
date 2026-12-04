/**
 * Hiệu ứng pixelfx trên bản đồ thế giới: gọi một lần thì tự vẽ đến hết, vật lặp thì gọi mỗi khung.
 * Chia ba lượt vẽ để hợp với lớp sáng ngày đêm:
 *   ground  dưới chân (gọi trong drawPrints) · front  trước vật đứng (trong drawPuffs) · light  phần sáng, sau lớp sáng (trong drawLighting)
 * Giảm chuyển động: bỏ thời tiết và chuyển cảnh, hiệu ứng còn lại dịu sáng.
 */

import { GATEKEEPER_OF } from './pixelfx-world-data';
import { gidAt, hash, reducedMotion, TILE, type Theme } from './overworld-core';
import { drawPixelFx, loadPixelFx, pixelFxDuration, pixelFxInfo } from './pixelfx-core';
import type { ExpeditionProfile, RealmMapSpec } from '../../../shared/src';
import type { TiledTmjMap } from './store';

export interface WorldFxOptions {
  /** phóng to, mặc định 1 (một đơn vị = 1 px bản đồ) */
  scale?: number;
  flip?: boolean;
  alpha?: number;
  /** chờ bao lâu rồi mới bắt đầu (ms) */
  delay?: number;
  /** 'ground' vẽ dưới chân cả phần trước; mặc định phần sau nằm dưới chân, phần trước nằm trên */
  layer?: 'split' | 'ground';
}

interface Live { id: string; x: number; y: number; born: number; opts: WorldFxOptions }

const MAX = 40;
const live: Live[] = [];
/** vật lặp được vẽ ở khung này (lượt front), để lượt light vẽ tiếp phần sáng */
let loops: { id: string; x: number; y: number; opts: WorldFxOptions; phase: number }[] = [];
let queue: { id: string; x: number; y: number; opts: WorldFxOptions }[] = [];

const W = 'astral-world/';
/** `chest-open` hay `astral-world/chest-open` đều được; tên có nhóm khác (`fire/meteor`) giữ nguyên. */
const full = (id: string) => (id.includes('/') ? id : W + id);

/** Phát một lần tại điểm neo (px thế giới). Chưa nạp ảnh thì nạp rồi phát, quá 1,2 giây thì bỏ. */
function spawn(id: string, x: number, y: number, opts: WorldFxOptions = {}): void {
  const name = full(id);
  if (!Number.isFinite(x + y)) return;
  const asked = performance.now();
  void loadPixelFx([name]).then(() => {
    if (performance.now() - asked > 1200) return;
    queue.push({ id: name, x, y, opts });
    if (queue.length > MAX) queue.shift();
  });
}

/** Như spawn nhưng theo ô: giữa ô, chân ô. */
function spawnTile(id: string, tileX: number, tileY: number, opts?: WorldFxOptions): void {
  spawn(id, tileX * TILE + TILE / 2, tileY * TILE + TILE - 4, opts);
}

/** Vật lặp (đuốc, cổng, hào quang). Gọi mỗi khung trước lượt front; `phase` (ms) để các vật lệch nhịp. */
function loop(id: string, x: number, y: number, phase = 0, opts: WorldFxOptions = {}): void {
  if (loops.length < MAX) loops.push({ id: full(id), x, y, opts, phase });
}

const onView = (x: number, y: number, w: number, h: number) => x > -200 && y > -80 && x < w + 200 && y < h + 220;

function each(pass: 'ground' | 'front' | 'light', ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number, nowMs: number): void {
  if (pass === 'ground' && queue.length) {
    for (const q of queue) live.push({ ...q, born: nowMs + (q.opts.delay ?? 0) });
    queue = [];
    while (live.length > MAX) live.shift();
  }
  const calm = reducedMotion();
  const paint = (id: string, x: number, y: number, t: number, o: WorldFxOptions, loopIt: boolean) => {
    const sx = x - camX, sy = y - camY;
    if (!onView(sx, sy, viewW, viewH)) return;
    const base = { scale: o.scale, flip: o.flip, alpha: o.alpha, loop: loopIt };
    if (pass === 'light') drawPixelFx(ctx, id, sx, sy, t, { ...base, part: 'light', light: calm ? 0.4 : 0.9 });
    else if (pass === 'ground') {
      drawPixelFx(ctx, id, sx, sy, t, { ...base, part: 'back' });
      if (o.layer === 'ground') drawPixelFx(ctx, id, sx, sy, t, { ...base, part: 'front', light: 0 });
    } else if (o.layer !== 'ground') drawPixelFx(ctx, id, sx, sy, t, { ...base, part: 'front', light: 0 });
  };
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i], t = nowMs - f.born;
    if (t < 0) continue;
    if (t > pixelFxDuration(f.id) || t > 12_000) { if (pass === 'light') live.splice(i, 1); continue; }
    paint(f.id, f.x, f.y, t, f.opts, false);
  }
  for (const l of loops) paint(l.id, l.x, l.y, calm ? l.phase : nowMs + l.phase, l.opts, true);
  if (pass === 'light') loops = [];
}

/** Mọi nguồn sáng của hiệu ứng đang chạy có vẽ trong lượt light hay không, để drawLighting biết mà khỏi bỏ qua. */
const busy = () => live.length > 0 || loops.length > 0;

function clear(): void { live.length = 0; loops = []; queue = []; }

// ------------------------------------------------------------------ thời tiết riêng từng vùng

interface Ambient { id: string; everyMs: number; need?: (gid: number) => boolean; over?: boolean; chance: number }
const AMBIENT: Record<Theme, Ambient> = {
  meadow: { id: 'weather-petals', everyMs: 5200, chance: 0.75 },
  snow: { id: 'weather-snow-gust', everyMs: 4600, chance: 0.8 },
  desert: { id: 'weather-sand-devil', everyMs: 9000, chance: 0.7, need: (g) => g !== 5 && g !== 4 },
  underwater: { id: 'weather-bubbles', everyMs: 8000, chance: 1, over: true },
  volcano: { id: 'weather-lava-burst', everyMs: 2600, chance: 1, need: (g) => g === 5, over: true },
  night: { id: 'weather-wisps', everyMs: 9000, chance: 0.9, need: (g) => g !== 4, over: true },
  aurora: { id: 'weather-aurora', everyMs: 10_000, chance: 0.9, over: true },
};

interface AmbientView { ctx: CanvasRenderingContext2D; theme: Theme; tmj: TiledTmjMap; camX: number; camY: number; viewW: number; viewH: number; nowMs: number }

/**
 * Thời tiết là hàm của thời gian: mỗi quãng `everyMs` chọn một chỗ trên bản đồ theo hạt giống, nên không cần trạng thái.
 * Chia bản đồ thành ô lớn 512 px; mỗi ô lớn nhìn thấy có tối đa một hiệu ứng.
 */
function drawAmbient(v: AmbientView, pass: 'under' | 'over'): void {
  const a = AMBIENT[v.theme];
  if (!a || reducedMotion()) return;
  const id = W + a.id, e = pixelFxInfo(id);
  if (!e) { void loadPixelFx([id]); return; }
  const SECT = 512;
  for (let cy = Math.floor((v.camY - 160) / SECT); cy <= Math.floor((v.camY + v.viewH + 160) / SECT); cy++) {
    for (let cx = Math.floor((v.camX - 200) / SECT); cx <= Math.floor((v.camX + v.viewW + 200) / SECT); cx++) {
      const seed = cx * 73 + cy * 151, at = v.nowMs + hash(seed) * a.everyMs;
      const slot = Math.floor(at / a.everyMs), t = at - slot * a.everyMs;
      const k = seed * 13 + (slot % 997) * 7;
      if (hash(k) > a.chance) continue;
      const x = (cx + hash(k + 1)) * SECT, y = (cy + hash(k + 2)) * SECT;
      if (x < 0 || y < 0 || x > v.tmj.width * TILE || y > v.tmj.height * TILE) continue;
      if (a.need && !a.need(gidAt(v.tmj, (x - 16) / TILE, (y - 16) / TILE))) continue;
      // loại lặp sống gần hết quãng, hiện và tan dần
      const span = e.loop ? a.everyMs : e.ms;
      if (t >= span) continue;
      const alpha = e.loop ? Math.min(1, t / 900, (span - t) / 900) : 1;
      drawPixelFx(v.ctx, id, x - v.camX, y - v.camY, t, { alpha, loop: e.loop, part: pass === 'under' ? (a.over ? 'back' : 'color') : a.over ? 'front' : 'light', light: 0.8 });
    }
  }
}

// ------------------------------------------------------------------ tự nhận ra việc vừa xảy ra trong hồ sơ

const GATHER: Record<string, string> = {
  wood: 'gather-wood', stone: 'gather-ore', ore: 'gather-ore', herb: 'gather-herb', berry: 'gather-herb', mushroom: 'gather-herb',
  fiber: 'gather-herb', fish: 'gather-fish', crystal: 'gather-crystal', relic: 'gather-relic',
};

interface Seen { key: string; chests: Set<string>; gates: Set<string>; champions: Set<string>; harvested: Record<string, number>; level: number }
let seen: Seen | null = null;

const levelOf = (p: ExpeditionProfile) => p.activeParty.reduce((sum, id) => sum + (p.heroes[id]?.level ?? 0), 0);

/**
 * Gọi mỗi khung (rẻ) hoặc khi hồ sơ đổi. So với lần trước rồi phát: rương mở, khai thác, rào vỡ, lấy Ấn Lửa, lên cấp.
 * `x`, `y` là ô của người dẫn đầu. Đổi bản đồ thì chỉ ghi nhớ, không phát.
 */
let lastProfile: ExpeditionProfile | null = null;
function watch(profile: ExpeditionProfile, realm: RealmMapSpec, x: number, y: number): void {
  const key = `${profile.playerId}:${realm.zoneId ?? realm.mapId}`;
  if (profile === lastProfile && seen?.key === key) return;
  lastProfile = profile;
  const now: Seen = {
    key, chests: new Set(profile.openedChests), gates: new Set(profile.clearedGatekeepers), champions: new Set(profile.clearedChampions ?? []),
    harvested: { ...(profile.survival?.harvested ?? {}) } as Record<string, number>, level: levelOf(profile),
  };
  const was = seen;
  seen = now;
  if (!was || was.key !== key) return;
  for (const c of realm.chests) if (now.chests.has(c.chestId) && !was.chests.has(c.chestId)) spawnTile(c.hidden ? 'chest-rare' : 'chest-open', c.x, c.y);
  for (const n of realm.resourceNodes ?? []) if (Number(now.harvested[n.nodeId] ?? 0) > Number(was.harvested[n.nodeId] ?? 0)) spawnTile(GATHER[n.kind] ?? 'gather-herb', n.x, n.y);
  for (const id of now.gates) {
    if (was.gates.has(id)) continue;
    const tiles = GATEKEEPER_OF(id)?.gateBarrierTiles ?? [];
    if (!tiles.length || !realm.gatekeeperIds.includes(id)) continue;
    const mx = tiles.reduce((s, t) => s + t[0], 0) / tiles.length, my = tiles.reduce((s, t) => s + t[1], 0) / tiles.length;
    spawnTile('barrier-break', mx, my);
  }
  for (const id of now.champions) if (!was.champions.has(id)) spawnTile('ember-seal', x, y);
  if (now.level > was.level) spawnTile('level-up', x, y);
}

// ------------------------------------------------------------------ chuyển cảnh phủ màn hình

export type WorldTransition = 'battle' | 'boss' | 'dungeon' | 'zone';
/** Mốc (ms) màn hình đã kín: đổi cảnh ở đây. */
export const TRANSITION_COVER_MS: Record<WorldTransition, number> = { battle: 660, boss: 760, dungeon: 480, zone: 800 };
export const transitionFx = (kind: WorldTransition) => `${W}transition-${kind}`;
export const transitionMs = (kind: WorldTransition) => pixelFxDuration(transitionFx(kind)) || 0;

/**
 * Vẽ khung `tMs` của chuyển cảnh phủ kín canvas (cắt mép theo tỉ lệ 16:9). Trả về false khi chưa nạp, đã hết,
 * hoặc người chơi giảm chuyển động: khi đó nơi gọi tự làm mờ đen.
 */
export function drawTransition(ctx: CanvasRenderingContext2D, kind: WorldTransition, tMs: number, viewW: number, viewH: number): boolean {
  if (reducedMotion()) return false;
  const scale = Math.max(viewW / 320, viewH / 180);
  return drawPixelFx(ctx, transitionFx(kind), Math.round((viewW - 320 * scale) / 2), Math.round((viewH - 180 * scale) / 2), tMs, { scale, loop: false });
}

/** Nạp sẵn thứ hay dùng khi vào bản đồ (nhỏ, vài trăm KB). */
export function warmWorldFx(theme: Theme): Promise<void> {
  return loadPixelFx([AMBIENT[theme].id, 'chest-open', 'gather-wood', 'gather-ore', 'gather-herb', 'level-up', 'alert', 'transition-battle', 'transition-zone'].map((n) => W + n));
}

export const worldFx = { spawn, spawnTile, loop, draw: each, drawAmbient, watch, clear, busy };
