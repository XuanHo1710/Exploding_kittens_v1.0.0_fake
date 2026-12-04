/**
 * Phần nền chung của bản đồ đi lại: kiểu dữ liệu, ô đi được, lối tắt, trạng thái mô phỏng phía client.
 * Mọi thứ ở đây chỉ phục vụ hiển thị; máy chủ vẫn quyết định thưởng, trận đấu và tiến độ.
 */

import {
  EXPEDITION_GATEKEEPERS_BY_ID,
  EXPEDITION_WILD_PACKS,
  areaIdOf,
  areaPortals,
  blockedVi,
  championByPack,
  direction8Of,
  doorTiles,
  isEncounterDefeated,
  npcsIn,
  openKeys,
  packZoneId,
  type Direction8,
  type ExpeditionProfile,
  type GatekeeperEncounter,
  type NpcDef,
  type AnyPuzzleKind,
  type PuzzleState,
  type RealmMapId,
  type RealmMapSpec,
  type WildPackSpec,
} from '../../../shared/src';
import type { TiledTmjMap } from './store';

export const TILE = 32;
/** Cỡ khung nhìn mặc định; khung thật theo màn hình được tính ở overworldRenderer (phóng to theo số nguyên). */
export const OVERWORLD_VIEW_W = 1088;
export const OVERWORLD_VIEW_H = 608;

export type Theme = RealmMapSpec['theme'];
/** Hướng 4 cũ, giữ lại cho mã còn dùng. */
export type Direction4 = 0 | 1 | 2 | 3;
export type CrossingKind = 'ladder' | 'grip' | 'rope';
export type Gait = 'idle' | 'walk' | 'run';
export interface Point { x: number; y: number }
export interface Crossing { id: string; kind: CrossingKind; from: Point; to: Point }
export interface EncounterContact {
  kind: 'gatekeeper' | 'wild';
  targetId: string;
  /** ambush = ta chạm từ phía sau khi chúng chưa thấy; ambushed = bị chúng bắt từ sau lưng. */
  approach?: 'ambush' | 'ambushed';
}
export interface Drawable { sortY: number; draw: () => void }

export const CROSSING_STYLE: Record<CrossingKind, { label: string; color: string; icon: string; duration: number }> = {
  ladder: { label: 'Leo thang', color: '#e5aa64', icon: 'H', duration: 800 },
  grip: { label: 'Nhảy bám', color: '#83d1e5', icon: '↑', duration: 420 },
  rope: { label: 'Đu dây', color: '#b7de91', icon: '↗', duration: 790 },
};

/** Bàn câu đố dựng trên mặt đất. `cell` là ô của người dẫn đầu trên bàn. */
export interface FieldBoard {
  puzzleId: string;
  kind: AnyPuzzleKind;
  /** ô bản đồ ở góc trên trái của bàn */
  x: number; y: number;
  state: PuzzleState;
  /** trạng thái trước nước vừa đi, để vẽ chuyển động */
  prev: PuzzleState;
  movedAt: number;
  /** thời lượng chuyển động của nước vừa đi */
  moveMs: number;
  dir: Direction8;
  /** ô được gợi ý tô sáng */
  hint: readonly number[];
  bumpAt: number;
  bumpDir: number;
  openedAt: number;
  solvedAt: number;
}

export interface OverworldRuntimeState {
  px: number; // toạ độ ô theo X (ví dụ 4.0 .. 49.0)
  py: number;
  dir: Direction8;
  moving: boolean;
  immunityUntilMs: number;
  /**
   * Hiệu ứng hồi sinh sau khi nghỉ lửa trại: quái trong `ids` hiện dần (pop-in) từ `startMs`.
   * `startMs = Infinity` = còn ẩn (màn nghỉ ngơi đang hiện). Quái có trên bản đồ hay không do `profile.defeatedSinceRest` quyết định.
   */
  respawnFx?: { startMs: number; ids: readonly string[] };
  /** Hiệu ứng mở rương: nắp bật, cột sáng vàng, xu văng, chữ phần thưởng bay lên. */
  chestFx?: { chestId: string; startMs: number; seal: number; crystal: number };
  /** Vừa khai thác một điểm: rung cây / vỡ đá, chữ vật phẩm bay lên. */
  harvestFx?: { nodeId: string; startMs: number; gained: Record<string, number> };
  travel?: { from: Point; to: Point; kind: CrossingKind; startedAt: number };
  lift?: number;
  promptHint: {
    kind: 'anchor' | 'chest' | 'boss' | 'exit_portal' | 'back_portal' | 'npc' | 'node' | 'lore' | 'portal' | 'puzzle' | 'champion' | CrossingKind;
    labelVi: string;
    targetId: string;
    /** còn bị khoá: lý do để báo cho người chơi */
    lockedVi?: string;
  } | null;
  /** Bàn câu đố đang chơi ngay trên mặt đất (đẩy khối, bệ áp lực, trượt băng). */
  board?: FieldBoard;
  /** Câu đố vừa giải xong: cửa mở, bàn đá sáng lên. */
  puzzleFx?: { puzzleId: string; startMs: number };
  /** Lần đầu dính một loại bẫy: câu báo ngắn (bảng ngoài có thể hiện lên, bản đồ tự vẽ trên đầu người chơi). */
  hazardNote?: { textVi: string; atMs: number };
}

// ------------------------------------------------------------------ mô phỏng phía client

export interface FollowerState {
  heroId: string;
  x: number; y: number;
  dir: Direction8;
  gait: Gait;
  phase: number;
  lift: number;
  lookAt: number;
}

export type PackMode = 'roam' | 'alert' | 'chase' | 'stalk' | 'flee' | 'guard' | 'return' | 'rest';
export interface PackState {
  x: number; y: number;
  vx: number; vy: number;
  dir: Direction8;
  mode: PackMode;
  /** mốc (ms) bắt đầu chế độ hiện tại */
  since: number;
  tx: number; ty: number;
  waitUntil: number;
  phase: number;
  blockedMs: number;
  lostMs: number;
  /** mốc hiện dấu ! hoặc ? */
  markAt: number;
  mark: '!' | '?' | '';
  seed: number;
  /** giật mình vì có người tới từ sau lưng */
  startled: boolean;
  members: { x: number; y: number; dir: Direction8; phase: number; moving: boolean }[];
}

export interface GuardState { x: number; y: number; dir: Direction8; phase: number; travel: number; alertAt: number; moving: boolean }

export interface OverworldSim {
  /** id vùng gốc hoặc id khu con */
  mapId: string;
  vx: number; vy: number;
  gait: Gait;
  phase: number;
  lastStepAt: number;
  lastRenderAt: number;
  lastX: number; lastY: number;
  enteredAt: number;
  controlAt: number;
  turnAt: number;
  pendingDir: Direction8;
  trail: { x: number; y: number; lift: number }[];
  followers: FollowerState[];
  packs: Map<string, PackState>;
  guards: Map<string, GuardState>;
  cam: { ox: number; oy: number; ready: boolean; loose?: number };
  wind: number;
  hiddenByGrass: boolean;
  harvestSeen: number;
}

const sims = new WeakMap<OverworldRuntimeState, OverworldSim>();
export function simOf(rt: OverworldRuntimeState): OverworldSim {
  let sim = sims.get(rt);
  if (!sim) {
    sim = {
      mapId: '', vx: 0, vy: 0, gait: 'idle', phase: 0, lastStepAt: -1e9, lastRenderAt: 0, lastX: rt.px, lastY: rt.py,
      enteredAt: 0, controlAt: 0, turnAt: 0, pendingDir: 0, trail: [], followers: [], packs: new Map(), guards: new Map(),
      cam: { ox: 0, oy: 0, ready: false }, wind: 0, hiddenByGrass: false, harvestSeen: 0,
    };
    sims.set(rt, sim);
  }
  return sim;
}

// ------------------------------------------------------------------ tiện ích nhỏ

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Hệ số tiến dần độc lập với tốc độ khung. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Nhiễu trơn 1 chiều, 0..1. */
export function noise1(t: number, seed = 0): number {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57), hash(i + 1 + seed * 57), u);
}

let reduced: MediaQueryList | null = null;
export function reducedMotion(): boolean {
  if (typeof matchMedia === 'undefined') return false;
  reduced ??= matchMedia('(prefers-reduced-motion: reduce)');
  return reduced.matches;
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

let readable: boolean | undefined;
/** Trình duyệt chống theo dõi có thể trả px giả; khi đó bỏ các bước đọc px. */
export function canReadPixels(): boolean {
  if (readable === undefined) {
    try {
      const { data } = makeCanvas(4, 4)[1].getImageData(0, 0, 4, 4);
      readable = data.every((v) => v === 0);
    } catch { readable = false; }
  }
  return readable;
}

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function gidAt(tmj: TiledTmjMap, tileX: number, tileY: number): number {
  const x = Math.round(tileX), y = Math.round(tileY);
  if (x < 0 || y < 0 || x >= tmj.width || y >= tmj.height) return 4;
  return tmj.layers[0].data[y * tmj.width + x] ?? 4;
}

export function dirVector(dir: Direction8): Point {
  const a = dir * Math.PI / 4;
  return { x: -Math.sin(a), y: Math.cos(a) };
}
export function dirTo(from: Point, to: Point, fallback: Direction8): Direction8 {
  return direction8Of(to.x - from.x, to.y - from.y, fallback);
}
/** Góc phải lệch quá chừng này (nửa múi 22,5° cộng phần dư) mới chịu đổi hướng. */
const TURN_SLACK = Math.PI / 8 + 0.14;
/** Như direction8Of nhưng có độ ì: vận tốc lượn sát ranh giới hai hướng thì không quay qua quay lại. */
export function steadyDir(dx: number, dy: number, current: Direction8): Direction8 {
  const want = direction8Of(dx, dy, current);
  if (want === current) return current;
  const off = Math.abs(Math.atan2(-dx, dy) - current * Math.PI / 4) % (Math.PI * 2);
  return Math.min(off, Math.PI * 2 - off) < TURN_SLACK ? current : want;
}

// ------------------------------------------------------------------ chống văng lỗi

/** Phần nào đã phải bỏ qua vì lỗi, mấy lần (để gỡ lỗi và để test đọc). */
export const skippedParts = new Map<string, number>();
/**
 * Chạy một phần việc vẽ/mô phỏng; hỏng thì bỏ qua phần đó và báo một lần ra console.
 * Vòng lặp của ExpeditionBoard chỉ xin khung kế tiếp ở cuối hàm, nên lỗi lọt ra ngoài là bản đồ đứng hình.
 */
export function guard<T>(label: string, fallback: T, run: () => T): T {
  try {
    return run();
  } catch (error) {
    const times = skippedParts.get(label) ?? 0;
    skippedParts.set(label, times + 1);
    if (!times) console.warn(`[bản đồ] bỏ qua phần "${label}" bị lỗi`, error);
    return fallback;
  }
}

/** Đưa bút vẽ về trạng thái gốc (sau khi một phần vẽ dở dang bị lỗi). */
export function resetPen(ctx: CanvasRenderingContext2D): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = false;
}

const tidied = new WeakMap<ExpeditionProfile, ExpeditionProfile>();
/** Hồ sơ cũ có thể thiếu mảng; điền rỗng trên một bản sao nông (không sửa hồ sơ gốc). */
export function tidyProfile(profile: ExpeditionProfile): ExpeditionProfile {
  const whole = [profile.activeParty, profile.clearedGatekeepers, profile.clearedBosses, profile.openedChests, profile.unlockedMaps].every(Array.isArray);
  if (whole && profile.heroes) return profile;
  let copy = tidied.get(profile);
  if (!copy) {
    const list = <T>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
    copy = {
      ...profile,
      activeParty: list(profile.activeParty),
      clearedGatekeepers: list(profile.clearedGatekeepers),
      clearedBosses: list(profile.clearedBosses),
      openedChests: list(profile.openedChests),
      unlockedMaps: list(profile.unlockedMaps),
      heroes: profile.heroes ?? {},
    };
    tidied.set(profile, copy);
  }
  return copy;
}

let people: { profile: ExpeditionProfile; mapId: RealmMapId; at: number; list: readonly NpcDef[] } | null = null;
/** Dân cư đang có mặt. Tính điều kiện cốt truyện khá nặng nên chỉ hỏi lại khi hồ sơ đổi hoặc mỗi nửa giây. */
export function npcsHere(profile: ExpeditionProfile, mapId: RealmMapId, nowMs: number): readonly NpcDef[] {
  if (people && people.profile === profile && people.mapId === mapId && Math.abs(nowMs - people.at) < 500) return people.list;
  people = { profile, mapId, at: nowMs, list: guard<readonly NpcDef[]>('dân cư', [], () => npcsIn(profile, mapId)) };
  return people.list;
}

// ------------------------------------------------------------------ lối tắt, ô đi được

const crossingCache = new WeakMap<TiledTmjMap, Crossing[]>();
export function mapCrossings(tmj: TiledTmjMap): Crossing[] {
  const cached = crossingCache.get(tmj);
  if (cached) return cached;
  const crossings: Crossing[] = [];
  for (const object of tmj.layers.find((layer) => layer.name === 'traversal')?.objects ?? []) {
    if (object.type !== 'ladder' && object.type !== 'grip' && object.type !== 'rope') continue;
    const x = object.properties?.find((property) => property.name === 'toX')?.value;
    const y = object.properties?.find((property) => property.name === 'toY')?.value;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isInteger(x) || !Number.isInteger(y)) continue;
    crossings.push({ id: object.name, kind: object.type, from: { x: Math.floor(object.x / TILE), y: Math.floor(object.y / TILE) }, to: { x, y } });
  }
  crossingCache.set(tmj, crossings);
  return crossings;
}

/** Rào của từng Gác Cổng và cửa câu đố theo vùng hoặc khu: khoá "x,y" → gkId hoặc puzzleId. */
const barrierCache = new Map<string, Map<string, string>>();
function barriersOf(realm: RealmMapSpec): Map<string, string> {
  const areaId = areaIdOf(realm);
  let map = barrierCache.get(areaId);
  if (!map) {
    map = new Map(doorTiles(realm.zoneId));
    for (const gkId of realm.gatekeeperIds) {
      for (const [x, y] of EXPEDITION_GATEKEEPERS_BY_ID[gkId]?.gateBarrierTiles ?? []) map.set(`${x},${y}`, gkId);
    }
    barrierCache.set(areaId, map);
  }
  return map;
}

/** `opened` = những thứ đã mở (xem `openKeys`): Gác Cổng đã hạ, câu đố đã giải. */
export function isTileWalkable(tmj: TiledTmjMap, tx: number, ty: number, realm: RealmMapSpec, opened: readonly string[]): boolean {
  if (tx < 0 || ty < 0 || tx >= tmj.width || ty >= tmj.height) return false;
  const gid = tmj.layers[0].data[ty * tmj.width + tx] ?? 4;
  if (gid === 7) {
    const owner = barriersOf(realm).get(`${tx},${ty}`);
    return owner !== undefined && opened.includes(owner);
  }
  return gid === 1 || gid === 2 || gid === 3 || gid === 6 || gid === 8;
}

const accessibleCache = new WeakMap<TiledTmjMap, { key: string; cells: Set<number> }>();
export function accessibleCells(tmj: TiledTmjMap, realm: RealmMapSpec, cleared: readonly string[]): Set<number> {
  const key = [...new Set(barriersOf(realm).values())].filter((id) => cleared.includes(id)).join('|');
  const cached = accessibleCache.get(tmj);
  if (cached?.key === key) return cached.cells;
  const { width } = tmj;
  const index = ({ x, y }: Point) => y * width + x;
  const links = new Map<number, Point>();
  for (const { from, to } of mapCrossings(tmj)) {
    links.set(index(from), to);
    links.set(index(to), from);
  }
  const cells = new Set<number>();
  const queue: Point[] = [];
  const visit = (point: Point) => {
    const i = index(point);
    if (!cells.has(i) && isTileWalkable(tmj, point.x, point.y, realm, cleared)) {
      cells.add(i);
      queue.push(point);
    }
  };
  visit(realm.spawn);
  // khu có thể vào bằng nhiều cổng, mỗi cổng là một điểm xuất phát
  for (const portal of areaPortals(areaIdOf(realm))) visit(portal);
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    visit({ x: x - 1, y }); visit({ x: x + 1, y }); visit({ x, y: y - 1 }); visit({ x, y: y + 1 });
    const landing = links.get(index(queue[i]));
    if (landing) visit(landing);
  }
  accessibleCache.set(tmj, { key, cells });
  return cells;
}

/** Đường thẳng giữa hai điểm có thông không (không xuyên tường). */
export function lineOpen(tmj: TiledTmjMap, realm: RealmMapSpec, cleared: readonly string[], a: Point, b: Point): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(2, Math.ceil(d * 2.5));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isTileWalkable(tmj, Math.round(a.x + (b.x - a.x) * t), Math.round(a.y + (b.y - a.y) * t), realm, cleared)) return false;
  }
  return true;
}

// ------------------------------------------------------------------ quái trên bản đồ

const packCache = new Map<string, { total: number; list: WildPackSpec[] }>();
export function wildPacksOf(realm: RealmMapSpec): WildPackSpec[] {
  const areaId = areaIdOf(realm);
  const cached = packCache.get(areaId);
  if (cached?.total === EXPEDITION_WILD_PACKS.length) return cached.list;
  // Quán Quân đứng riêng một chỗ, không đi dạo như đàn thường
  const list = EXPEDITION_WILD_PACKS.filter((w) => w.mapId === realm.mapId && packZoneId(w) === realm.zoneId && !championByPack(w.wildId));
  packCache.set(areaId, { total: EXPEDITION_WILD_PACKS.length, list });
  return list;
}

/** Vị trí tuần tra theo đồng hồ (dùng khi chưa có mô phỏng). Đường tuần tra có thể dọc hoặc ngang. */
export function getPatrolPosition(gk: GatekeeperEncounter, nowMs: number): { x: number; y: number; dir: Direction8 } {
  if (gk.patrolWaypoints.length < 2) return { x: gk.x, y: gk.y, dir: 0 };
  const [x0, y0] = gk.patrolWaypoints[0];
  const [x1, y1] = gk.patrolWaypoints[1];
  const cycle = (nowMs % 4400) / 4400;
  const t = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
  const sign = cycle < 0.5 ? 1 : -1;
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, dir: direction8Of((x1 - x0) * sign, (y1 - y0) * sign, 0) };
}

// ------------------------------------------------------------------ quái tinh anh đi tuần

/**
 * Tầm phát hiện của quái. Phải khớp với hàm `sees` trong overworld-wildlife.ts (test kiểm hai bên giống nhau):
 * nhìn xa phía trước trong hình nón, nghe gần mọi phía; chạy thì ồn hơn, đứng yên thì khó thấy hơn, cỏ cao che bớt.
 */
export const PACK_SIGHT = { ahead: 5.6, behind: 1.7, cone: 0.25, runAhead: 1.3, runBehind: 2, idle: 0.8, grass: 0.55, safe: 3.4 } as const;
/** Bán kính phát hiện lúc này theo dáng đi của người chơi. */
export function packSightReach(gait: Gait, hiddenByGrass: boolean, ahead: boolean): number {
  const loud = gait === 'run' ? (ahead ? PACK_SIGHT.runAhead : PACK_SIGHT.runBehind) : gait === 'idle' ? PACK_SIGHT.idle : 1;
  return (ahead ? PACK_SIGHT.ahead : PACK_SIGHT.behind) * loud * (hiddenByGrass ? PACK_SIGHT.grass : 1);
}

export interface PatrolRoute { points: readonly Point[]; loop: boolean }
/** Đàn quái chỉ đứng được trên cỏ, cỏ cao, đường; không vào vùng ấm quanh lửa trại (khớp `packCanStand`). */
function packFloor(tmj: TiledTmjMap, realm: RealmMapSpec, x: number, y: number): boolean {
  const gid = gidAt(tmj, x, y);
  if (gid !== 1 && gid !== 2 && gid !== 3) return false;
  return !realm.restAnchors.some((a) => Math.hypot(a.x - x, a.y - y) < PACK_SIGHT.safe - 0.6);
}
function segmentFloor(tmj: TiledTmjMap, realm: RealmMapSpec, a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 4));
  for (let i = 0; i <= n; i++) if (!packFloor(tmj, realm, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
  return true;
}
const routeCache = new WeakMap<TiledTmjMap, Map<string, PatrolRoute | null>>();
/**
 * Đường tuần của một đàn tinh anh. Bản đồ có thể vẽ sẵn (lớp `patrols`, mỗi vật có `toX`, `toY`, gần chỗ đàn đứng);
 * không có thì tự tìm: một vòng chữ nhật quanh chỗ đứng, hoặc một đoạn thẳng ngang / dọc. Không tìm được thì đàn đi dạo như thường.
 */
export function patrolRouteOf(tmj: TiledTmjMap, realm: RealmMapSpec, pack: WildPackSpec): PatrolRoute | undefined {
  let list = routeCache.get(tmj);
  if (!list) routeCache.set(tmj, list = new Map());
  if (list.has(pack.wildId)) return list.get(pack.wildId) ?? undefined;
  let route: PatrolRoute | null = null;
  const home = { x: pack.x, y: pack.y };
  for (const o of tmj.layers.find((l) => l.name === 'patrols')?.objects ?? []) {
    const toX = Number(o.properties?.find((q) => q.name === 'toX')?.value), toY = Number(o.properties?.find((q) => q.name === 'toY')?.value);
    const from = { x: Math.floor(o.x / TILE), y: Math.floor(o.y / TILE) }, to = { x: toX, y: toY };
    if (!Number.isInteger(toX) || !Number.isInteger(toY) || Math.hypot(from.x - home.x, from.y - home.y) > 6) continue;
    if (segmentFloor(tmj, realm, from, to)) { route = { points: [from, to], loop: false }; break; }
  }
  if (!route && pack.elite && packFloor(tmj, realm, home.x, home.y)) {
    const rect = (ax: number, ay: number): PatrolRoute | null => {
      const pts = [{ x: home.x - ax, y: home.y - ay }, { x: home.x + ax, y: home.y - ay }, { x: home.x + ax, y: home.y + ay }, { x: home.x - ax, y: home.y + ay }];
      return pts.every((p, i) => segmentFloor(tmj, realm, p, pts[(i + 1) % 4])) ? { points: pts, loop: true } : null;
    };
    const line = (dx: number, dy: number): PatrolRoute | null => {
      let lo = 0, hi = 0;
      while (lo < 5 && packFloor(tmj, realm, home.x - dx * (lo + 1), home.y - dy * (lo + 1))) lo++;
      while (hi < 5 && packFloor(tmj, realm, home.x + dx * (hi + 1), home.y + dy * (hi + 1))) hi++;
      return lo + hi >= 4 ? { points: [{ x: home.x - dx * lo, y: home.y - dy * lo }, { x: home.x + dx * hi, y: home.y + dy * hi }], loop: false } : null;
    };
    const tries = [() => rect(3, 2), () => rect(2, 3), () => line(1, 0), () => line(0, 1), () => rect(2, 2)];
    const first = Math.floor(hash(pack.x * 13 + pack.y * 7) * tries.length);
    for (let i = 0; i < tries.length && !route; i++) route = tries[(first + i) % tries.length]();
  }
  list.set(pack.wildId, route);
  return route ?? undefined;
}

const patrolLegs = new WeakMap<OverworldSim, Map<string, { leg: number; sign: number }>>();
/**
 * Đưa đàn tinh anh đi theo đường tuần. Chỉ đặt điểm đến khi đàn đang dạo; việc đi, nhìn, đuổi, chạm vẫn do overworld-wildlife lo,
 * nên bị bắt thì vào trận y như gặp đàn thường. Gọi mỗi bước, trước khi quái đi.
 */
export function stepPatrols(sim: OverworldSim, tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile, nowMs: number): void {
  let legs = patrolLegs.get(sim);
  if (!legs) patrolLegs.set(sim, legs = new Map());
  for (const pack of wildPacksOf(realm)) {
    const s = sim.packs.get(pack.wildId);
    if (!s || s.mode !== 'roam' || !pack.elite || !isEncounterPresent(profile, pack.wildId)) continue;
    const route = patrolRouteOf(tmj, realm, pack);
    if (!route) continue;
    let st = legs.get(pack.wildId);
    if (!st || st.leg >= route.points.length) {
      const near = route.points.reduce((best, p, i) => (Math.hypot(p.x - s.x, p.y - s.y) < Math.hypot(route.points[best].x - s.x, route.points[best].y - s.y) ? i : best), 0);
      legs.set(pack.wildId, st = { leg: near, sign: 1 });
    }
    const at = route.points[st.leg];
    if (Math.hypot(at.x - s.x, at.y - s.y) < 0.3) {
      if (route.loop) st.leg = (st.leg + 1) % route.points.length;
      else {
        if (st.leg + st.sign < 0 || st.leg + st.sign >= route.points.length) st.sign = -st.sign;
        st.leg += st.sign;
      }
      // dừng lại ngó quanh ở mỗi góc
      s.waitUntil = nowMs + 650 + hash(st.leg + s.seed * 9) * 700;
    }
    const to = route.points[st.leg];
    s.tx = to.x;
    s.ty = to.y;
  }
}

const RESPAWN_FX_MS = 900;
/** 0 = chưa hiện, 1 = hiện đầy đủ. Quái đang hiện dần chưa chạm được (tránh vào trận ngay khi vừa hồi sinh). */
export function respawnProgress(rt: OverworldRuntimeState, id: string, nowMs: number): number {
  const fx = rt.respawnFx;
  if (!fx || !fx.ids.includes(id)) return 1;
  if (!Number.isFinite(fx.startMs)) return 0;
  return clamp((nowMs - fx.startMs) / RESPAWN_FX_MS, 0, 1);
}

/** Quái còn trên bản đồ = chưa bị hạ kể từ lần nghỉ gần nhất. */
export function isEncounterPresent(profile: ExpeditionProfile, id: string): boolean {
  // Gác Cổng = boss mini: hạ rồi là hạ VĨNH VIỄN (nghỉ lửa trại không hồi sinh)
  if (id.includes('_gk_')) return !profile.clearedGatekeepers.includes(id);
  return !isEncounterDefeated(profile, id);
}

/** Sửa vị trí hiển thị sau khi bản đồ đổi hoặc rơi vào ô bị chặn. */
export function recoverOverworldPosition(rt: OverworldRuntimeState, tmj: TiledTmjMap, realm: RealmMapSpec,
  profile: ExpeditionProfile, nowMs: number): boolean {
  if (rt.travel) return false;
  const cleared = openKeys(profile);
  const cells = accessibleCells(tmj, realm, cleared);
  const isSafe = (x: number, y: number) => isTileWalkable(tmj, x, y, realm, cleared) && cells.has(y * tmj.width + x);
  if (Number.isFinite(rt.px) && Number.isFinite(rt.py) && isSafe(Math.round(rt.px), Math.round(rt.py))) return false;

  // Ưu tiên đẩy sang ô an toàn GẦN NHẤT (không dịch chuyển cả bản đồ về trạm nghỉ sau mỗi trận)
  if (Number.isFinite(rt.px) && Number.isFinite(rt.py)) {
    const cx = Math.round(rt.px), cy = Math.round(rt.py);
    for (let r = 1; r <= 8; r++) {
      let best: { x: number; y: number; d: number } | undefined;
      for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || !isSafe(x, y)) continue;
          const d = Math.hypot(x - rt.px, y - rt.py);
          if (!best || d < best.d) best = { x, y, d };
        }
      }
      if (best) {
        rt.px = best.x;
        rt.py = best.y;
        rt.moving = false;
        rt.lift = 0;
        return true;
      }
    }
  }

  const anchor = realm.restAnchors.find((entry) => entry.anchorId === profile.lastRestAnchorId);
  const point = anchor && isSafe(anchor.x, anchor.y) ? anchor : realm.spawn;
  rt.px = point.x;
  rt.py = point.y;
  rt.moving = false;
  rt.lift = 0;
  rt.promptHint = null;
  rt.immunityUntilMs = nowMs + 1200;
  return true;
}

/** Đứng ở đầu `from` của lối tắt mà đầu kia còn bị rào Gác Cổng hay cửa câu đố chặn: câu báo cho người chơi. Đi được thì undefined. */
export function crossingLockVi(tmj: TiledTmjMap, realm: RealmMapSpec, profile: ExpeditionProfile, link: Crossing, from: Point): string | undefined {
  const to = from.x === link.from.x && from.y === link.from.y ? link.to : link.from;
  if (isTileWalkable(tmj, to.x, to.y, realm, openKeys(profile))) return undefined;
  const owner = barriersOf(realm).get(`${to.x},${to.y}`);
  const why = owner ? blockedVi(profile, EXPEDITION_GATEKEEPERS_BY_ID[owner] ? { requiresGatekeepers: [owner] } : { requiresPuzzles: [owner] }) : null;
  return `Đầu bên kia còn bị chặn. ${why ?? 'Chưa qua được lối này.'}`;
}

export function startCrossing(rt: OverworldRuntimeState, tmj: TiledTmjMap, realm: RealmMapSpec,
  profile: ExpeditionProfile, nowMs: number, action: 'interact' | 'grip'): boolean {
  const hint = rt.promptHint;
  if (!hint || rt.travel || (action === 'grip' ? hint.kind !== 'grip' : hint.kind !== 'ladder' && hint.kind !== 'rope')) return false;
  const link = mapCrossings(tmj).find((entry) => entry.id === hint.targetId);
  if (!link) return false;
  const at = (p: Point) => Math.hypot(rt.px - p.x, rt.py - p.y);
  const nearFrom = at(link.from) <= at(link.to);
  if (at(nearFrom ? link.from : link.to) > 1.15) return false;
  const to = nearFrom ? link.to : link.from;
  if (!isTileWalkable(tmj, to.x, to.y, realm, openKeys(profile))) return false;
  rt.dir = dirTo({ x: rt.px, y: rt.py }, to, rt.dir);
  rt.travel = { from: { x: rt.px, y: rt.py }, to, kind: link.kind, startedAt: nowMs };
  rt.promptHint = null;
  return true;
}

/** Ngày/đêm: giờ giả lập chỉ dùng khi phát triển (localStorage['astral-expedition.debug-hour'] = '22.5'). */
export function worldNow(): number {
  if (import.meta.env.DEV && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem('astral-expedition.debug-hour');
      const hour = raw === null || raw === '' ? Number.NaN : Number(raw);
      if (Number.isFinite(hour)) return (Math.floor(Date.now() / 86_400_000) + (hour % 24) / 24) * 24 * 60_000;
    } catch { /* chế độ riêng tư */ }
  }
  return Date.now();
}
