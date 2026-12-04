/**
 * Gọi hiệu ứng pixelfx cho những việc xảy ra trên bản đồ (phần vẽ và hàng đợi nằm ở `pixelfx-world.ts`).
 * - Việc xảy ra một lần: so với lần xem trước rồi phát (nghỉ, thắp trạm, đọc bia, xong nhiệm vụ, giải câu đố, tới khu mới, thấy rương ẩn, đánh lén).
 * - Vật phát mãi (lửa trại, tinh thể, dấu dưới chân dân cư...): gọi mỗi khung.
 * Thiếu ảnh thì không vẽ gì, mã cũ vẫn lo phần hình tối thiểu.
 */
import { anchorFlag, areaIdOf, areaPortals, areaPuzzles, blockedVi, isAnchorOpen, isPuzzleSolved, loreFlag, type ExpeditionProfile, type RealmMapSpec } from '../../../shared/src';
import { TILE, clamp, hash, reducedMotion, type EncounterContact, type OverworldRuntimeState, type Point } from './overworld-core';
import { chestReveal, nodeReady } from './overworld-places';
import { drawMark } from './overworld-sprites';
import { drawPixelFx, loadPixelFx, pixelFxReady } from './pixelfx-core';
import { worldFx } from './pixelfx-world';

const W = 'astral-world/';
/** Chân của vật ở một ô (px thế giới). */
const foot = (p: Point): Point => ({ x: p.x * TILE + 16, y: p.y * TILE + 28 });

/** Hiệu ứng mới đã sẵn sàng thì phần vẽ tay cũ nhường chỗ (chữ phần thưởng vẫn giữ). */
export const replaced = (name: string): boolean => pixelFxReady(W + name);

/** Nạp sẵn: ảnh tới muộn quá 1,2 giây thì `worldFx.spawn` bỏ qua lần phát đó. */
const ONCE = ['anchor-light', 'rest-heal', 'lore-read', 'secret-found', 'quest-complete', 'portal-burst', 'torch-ignite', 'sneak-strike', 'alert', 'puzzle-solved', 'door-open'];
let asked = false;
export function warmMoments(): void {
  if (asked) return;
  asked = true;
  void loadPixelFx(ONCE.map((n) => W + n)).catch(() => { asked = false; });
}
export function warmPuzzleFx(): void {
  void loadPixelFx(['plate-press', 'puzzle-step', 'puzzle-wrong', 'puzzle-solved'].map((n) => W + n)).catch(() => undefined);
}

// ------------------------------------------------------------------ việc xảy ra một lần

interface Memory {
  player: string; area: string; restAt: number;
  anchors: ReadonlySet<string>; lore: ReadonlySet<string>; done: ReadonlySet<string>; solved: ReadonlySet<string>;
}
let memory: Memory | null = null;
let lastSeen: ExpeditionProfile | null = null;
/** rương ẩn đã báo trong khu đang đứng, để chỉ báo một lần */
const told = new Set<string>();

function remember(profile: ExpeditionProfile, realm: RealmMapSpec): Memory {
  const flags = profile.flags ?? {};
  return {
    player: profile.playerId, area: areaIdOf(realm), restAt: profile.lastRest?.at ?? 0,
    anchors: new Set(realm.restAnchors.filter((a) => flags[anchorFlag(a.anchorId)] === true).map((a) => a.anchorId)),
    lore: new Set((realm.loreSpots ?? []).filter((l) => flags[loreFlag(l.loreId)]).map((l) => l.loreId)),
    done: new Set(Object.entries(profile.quests ?? {}).filter(([, q]) => q?.status === 'done').map(([id]) => id)),
    solved: new Set(profile.solvedPuzzles ?? []),
  };
}

/** Gọi mỗi khung; chỉ làm việc khi hồ sơ hoặc khu đổi, và khi tới gần rương ẩn. */
export function watchMoments(profile: ExpeditionProfile, realm: RealmMapSpec, rt: OverworldRuntimeState): void {
  const area = areaIdOf(realm);
  if (profile !== lastSeen || memory?.area !== area) {
    lastSeen = profile;
    const was = memory;
    const now = memory = remember(profile, realm);
    const me = { x: rt.px, y: rt.py };
    if (was && was.player === now.player && was.area !== area) {
      told.clear();
      // vừa bước ra khỏi một cổng
      if (areaPortals(area).some((p) => Math.hypot(p.x - me.x, p.y - me.y) < 1.5)) worldFx.spawnTile('portal-burst', me.x, me.y);
    } else if (was && was.player === now.player) {
      for (const a of realm.restAnchors) if (now.anchors.has(a.anchorId) && !was.anchors.has(a.anchorId)) worldFx.spawnTile('anchor-light', a.x, a.y);
      if (now.restAt > was.restAt) worldFx.spawnTile('rest-heal', me.x, me.y);
      for (const l of realm.loreSpots ?? []) if (now.lore.has(l.loreId) && !was.lore.has(l.loreId)) worldFx.spawnTile('lore-read', l.x, l.y);
      if ([...now.done].some((id) => !was.done.has(id))) worldFx.spawnTile('quest-complete', me.x, me.y);
      // giải xong: lửa bùng lên trên bệ, sau nhịp nổ sáng
      for (const p of areaPuzzles(area)) if (now.solved.has(p.puzzleId) && !was.solved.has(p.puzzleId)) worldFx.spawnTile('torch-ignite', p.x, p.y, { delay: 500 });
    }
  }
  for (const ch of realm.chests) {
    if (!ch.hidden || told.has(ch.chestId) || profile.openedChests.includes(ch.chestId)) continue;
    if (chestReveal(ch, false, Math.hypot(rt.px - ch.x, rt.py - ch.y)) <= 0.4) continue;
    told.add(ch.chestId);
    worldFx.spawnTile('secret-found', ch.x, ch.y);
  }
}

/** Chạm đàn quái từ sau lưng. */
export function contactFx(contact: EncounterContact | undefined, rt: OverworldRuntimeState): void {
  if (contact?.approach === 'ambush') worldFx.spawnTile('sneak-strike', rt.px, rt.py);
}

/** Dấu "!" khi quái thấy người: hiệu ứng mới, chưa nạp thì dấu cũ. `y` là chân của quái. */
export function drawAlert(ctx: CanvasRenderingContext2D, x: number, y: number, ageMs: number): void {
  if (ageMs < 0) return;
  if (!replaced('alert')) { drawMark(ctx, '!', x, y - 62, ageMs); return; }
  drawPixelFx(ctx, `${W}alert`, x, y - 20, ageMs, { loop: false });
}

// ------------------------------------------------------------------ vật phát mãi

const STAR_EVERY_MS = 9000;

export interface LoopView { camX: number; camY: number; viewW: number; viewH: number; nowMs: number; night: boolean; questFeet: readonly Point[] }
export function loopMoments(profile: ExpeditionProfile, realm: RealmMapSpec, rt: OverworldRuntimeState, v: LoopView): void {
  const near = (p: Point, pad = 3) => {
    const x = p.x * TILE - v.camX, y = p.y * TILE - v.camY;
    return x > -pad * TILE && y > -pad * TILE && x < v.viewW + pad * TILE && y < v.viewH + pad * TILE;
  };
  const loop = (name: string, p: Point, seed: number, opts?: Parameters<typeof worldFx.loop>[4]) => { const f = foot(p); worldFx.loop(name, f.x, f.y, Math.round(hash(seed) * 3000), opts); };
  for (const a of realm.restAnchors) {
    if (!near(a)) continue;
    // trạm đã nghỉ thì cháy to và có quầng; trạm chưa nghỉ chỉ có ảnh nền
    if (!isAnchorOpen(profile, a.anchorId)) continue;
    loop('campfire', a, a.x + a.y * 3);
    const d = Math.hypot(rt.px - a.x, rt.py - a.y);
    if (d < 9) loop('anchor-glow', a, a.x * 5 + a.y, { alpha: clamp((9 - d) / 3, 0, 1), layer: 'ground' });
  }
  for (const n of realm.resourceNodes ?? []) if (n.kind === 'crystal' && near(n) && nodeReady(profile, n)) loop('crystal-hum', n, n.x + n.y * 7);
  // cột chữ quanh bệ câu đố giải được ngay, để từ xa cũng thấy
  for (const p of areaPuzzles(areaIdOf(realm))) if (near(p) && !isPuzzleSolved(profile, p.puzzleId) && !blockedVi(profile, { requiresPuzzles: p.requiresPuzzles })) loop('rune-pillar', p, p.x * 3 + p.y);
  for (const q of v.questFeet) if (near(q)) loop('quest-marker', q, q.x + q.y, { layer: 'ground' });
  // sao băng: mỗi quãng một lần, chỉ ngoài trời ban đêm
  if (v.night && !reducedMotion()) {
    const slot = Math.floor(v.nowMs / STAR_EVERY_MS);
    if (slot !== lastStar) {
      lastStar = slot;
      if (hash(slot * 3.7) > 0.35) worldFx.spawn('weather-falling-star', v.camX + v.viewW * (0.25 + hash(slot) * 0.6), v.camY + v.viewH * (0.3 + hash(slot * 1.9) * 0.3));
    }
  }
}
let lastStar = -1;
