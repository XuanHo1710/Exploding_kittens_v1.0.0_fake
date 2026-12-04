/**
 * Bản đồ đi lại: ghép nền, vật đứng, đơn vị, thời tiết, ánh sáng, sương khám phá thành một khung hình.
 * Phần việc nặng nằm ở các file overworld-*.ts; file này giữ đúng các hàm mà ExpeditionBoard đang gọi.
 */

import {
  EXPEDITION_BOSSES_BY_ID,
  EXPEDITION_GATEKEEPERS_BY_ID,
  isAnchorOpen,
  areaIdOf,
  bossSealMissingVi,
  openKeys,
  type Direction8,
  type ExpeditionProfile,
  type NpcMarker,
  type RealmMapSpec,
} from '../../../shared/src';
import {
  areaDaylight, drawChampion, drawHazards, drawPortals, drawPuzzles, drawTorches, isDungeon, pieceAt, terrainPieces, warmAreaFx,
} from './overworld-areas';
import * as areaModule from './overworld-areas';
import { cameraZoom, fitViewSize, horizonOf, resetZoom, stepCamera } from './overworld-camera';
import { battleOptions } from './battle-options';
import {
  OVERWORLD_VIEW_H,
  OVERWORLD_VIEW_W,
  TILE,
  clamp,
  dirTo,
  ease,
  guard,
  hash,
  isEncounterPresent,
  isTileWalkable,
  lerp,
  mapCrossings,
  npcsHere,
  reducedMotion,
  resetPen,
  respawnProgress,
  simOf,
  tidyProfile,
  wildPacksOf,
  type Drawable,
  type OverworldRuntimeState,
  type Theme,
} from './overworld-core';
import { drawWorldFog, fogOf, questInfo, updateFog } from './overworld-explore';
import { drawPrints, drawPuffs, setGroundFxQuality } from './overworld-groundfx';
import { darkLevelAt, darkSight, darkenDay, drawGlow, drawLighting, lanternLevel, parseColor, type LightSource } from './overworld-light';
import { resetSim } from './overworld-motion';
import { barrierGroups, drawBarrier, drawChests, drawCrossing, drawLore, drawNodes, drawPackBadge, packBadgeOf, themeRgb } from './overworld-places';
import { drawMark, drawPopIn, drawRespawnGlow, drawShadow, drawText, drawUnit, lazyImage, pixelText, unitMissing, unitSeed, unitSheet } from './overworld-sprites';
import {
  TIER_SCALE, drawBackdrop, drawCloudShadows, drawFalls, drawGrassSway, drawHighClouds, drawSkyReflection, drawWaterTile, drawWeatherOver, drawWeatherUnder,
  glowingWaterNear, tierFor, windStep, type Tier, type WeatherView,
} from './overworld-weather';
import { drawFauna, guardOf, packOf, wildSheetOf } from './overworld-wildlife';
import { drawMeadowGrassCover, drawMeadowScenery, drawOccluders } from './overworldScenery';
import { drawAlert, loopMoments, replaced, warmMoments, watchMoments } from './overworld-fx';
import { warmWorldFx, worldFx } from './pixelfx-world';
import { boardCenter, drawFieldBoard } from './puzzle-field';
import { getCachedImage, type TiledTmjMap } from './store';

export {
  OVERWORLD_VIEW_H,
  OVERWORLD_VIEW_W,
  getPatrolPosition,
  isEncounterPresent,
  isTileWalkable,
  mapCrossings,
  recoverOverworldPosition,
  respawnProgress,
  startCrossing,
  wildPacksOf,
} from './overworld-core';
export type { CrossingKind, Direction4, EncounterContact, OverworldRuntimeState } from './overworld-core';
export { drawMinimap } from './overworld-explore';
export { RUN_SPEED, WALK_SPEED, stepOverworldPhysics } from './overworld-motion';
export { wildSheetOf } from './overworld-wildlife';

// ------------------------------------------------------------------ khung nhìn theo màn hình

let viewCheckedAt = -1e9;
const screen = { w: 0, h: 0 };
/**
 * Chọn khung nhìn sao cho mỗi px game được phóng đúng số nguyên lần px màn hình (2×, 3×…), nhờ vậy nét đều.
 * Màn nhỏ dùng 1,5×. Cỡ màn hình chỉ đo lại vài lần mỗi giây; thu phóng (`zoom` < 1 = kéo ra xa) áp mỗi khung.
 */
function fitView(canvas: HTMLCanvasElement, nowMs: number, zoom: number): void {
  if (nowMs - viewCheckedAt >= 400) {
    viewCheckedAt = nowMs;
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
    screen.w = Math.round(canvas.clientWidth * dpr);
    screen.h = Math.round(canvas.clientHeight * dpr);
  }
  const { w, h } = fitViewSize(screen.w, screen.h, zoom, OVERWORLD_VIEW_W, OVERWORLD_VIEW_H);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}

// ------------------------------------------------------------------ mức đồ hoạ, vùng tối

let tier: Tier = 2;
let tierAt = 0;
/** Mức đồ hoạ của cảnh: theo tuỳ chọn Chất lượng hình có sẵn (Tự chỉnh / Cao / Thấp) và thời gian vẽ thật. */
function sceneTier(nowMs: number): Tier {
  const next = tierFor(battleOptions.quality, overworldPerf.avgMs, tier, nowMs - tierAt);
  if (next !== tier) { tier = next; tierAt = nowMs; }
  return tier;
}

/** Hàm `darkAt` của phần bẫy (nếu đã có). Tra bằng tên để chưa có thì vẫn biên dịch được. */
const DARK_AT_KEY = 'darkAt';
const darkAtOfAreas = () => (areaModule as unknown as Record<string, unknown>)[DARK_AT_KEY] as ((tmj: TiledTmjMap, tileX: number, tileY: number) => unknown) | undefined;
/** độ tối hiện tại, tiến dần tới độ tối của chỗ đứng */
let darkNow = 0;
/** các đoạn nước liền nhau trong khung nhìn: [ô đầu, ô cuối, hàng] lặp lại (dùng lại mảng, không tạo mới) */
const waterRuns: number[] = [];

// ------------------------------------------------------------------ đo thời gian vẽ

export const overworldPerf = { frames: 0, avgMs: 0, maxMs: 0, samples: [] as number[] };
function recordPerf(ms: number): void {
  const s = overworldPerf.samples;
  s.push(ms);
  if (s.length > 300) s.shift();
  overworldPerf.frames += 1;
  overworldPerf.avgMs += (ms - overworldPerf.avgMs) * 0.04;
  overworldPerf.maxMs = Math.max(overworldPerf.maxMs * 0.998, ms);
}
/** Chỉ khi phát triển: cho script kiểm thử đọc thời gian vẽ và dời chỗ nhân vật. */
function exposeForTests(rt: OverworldRuntimeState, realm: RealmMapSpec): void {
  if (!import.meta.env.DEV) return;
  (window as unknown as { __astralOverworld?: unknown }).__astralOverworld = { perf: overworldPerf, rt, realm, sim: simOf(rt) };
}

// ------------------------------------------------------------------ công trình cũ (lớp "structures")

const MONUMENT_INDEX: Record<string, number> = { obelisk: 0, arch: 1, statue: 2, tower: 3 };
const MONUMENT_GLOW: Record<string, readonly [number, number, number]> = {
  obelisk: [64, 60, 30], arch: [62, 28, 20], statue: [92, 14, 18], tower: [64, 64, 24],
};

function drawMonuments(ctx: CanvasRenderingContext2D, tmj: TiledTmjMap, theme: Theme, camX: number, camY: number, viewW: number, viewH: number,
  nowMs: number, drawables: Drawable[], lights: LightSource[]): void {
  const atlas = getCachedImage(`structures/${theme}/monuments.png`);
  const layer = tmj.layers.find((l) => l.name === 'structures');
  if (!atlas || !layer?.objects) return;
  const rgb = themeRgb(theme);
  for (const o of layer.objects) {
    const idx = MONUMENT_INDEX[o.type];
    if (idx === undefined) continue;
    const x = Math.round(o.x - camX - 64), y = Math.round(o.y - camY - 122);
    if (x < -200 || y < -200 || x > viewW + 80 || y > viewH + 80) continue;
    const [gx, gy, gr] = MONUMENT_GLOW[o.type];
    lights.push({ x: x + camX + gx, y: y + camY + gy, radius: gr * 3.2, color: rgb, seed: hash(o.x) });
    drawables.push({
      sortY: o.y / TILE - 0.6,
      draw: () => {
        ctx.drawImage(atlas, idx * 128, 0, 128, 128, x, y, 128, 128);
        drawGlow(ctx, x + gx, y + gy, gr * 1.4, rgb, 0.22 + 0.14 * Math.sin(nowMs / 620 + o.x * 0.01));
      },
    });
  }
}

// ------------------------------------------------------------------ khung hình chính

const WARM = [255, 196, 122] as const;
const LANTERN = [242, 214, 176] as const;

interface FrameParams {
  ctx: CanvasRenderingContext2D;
  nowMs: number;
  tmj: TiledTmjMap;
  realm: RealmMapSpec;
  profile: ExpeditionProfile;
  rt: OverworldRuntimeState;
  leaderMovementPath?: string;
  /** trang phục của cả đội: heroId → đường dẫn sheet di chuyển (bỏ trống thì dùng trang phục gốc) */
  partyMovementPaths?: Readonly<Record<string, string>>;
  /** điểm nhiệm vụ cần chỉ trên bản đồ (bỏ trống = tự lấy từ nhiệm vụ đang theo dõi) */
  questSpots?: readonly { x: number; y: number }[];
}

/** Vẽ một khung. Không bao giờ để lỗi lọt ra ngoài (xem `guard`). */
export function renderOverworldFrame(params: FrameParams): void {
  const startedAt = performance.now();
  const profile = tidyProfile(params.profile);
  if (!guard('khung hình', false, () => { paintFrame(profile === params.profile ? params : { ...params, profile }); return true; })) guard('bút vẽ', undefined, () => resetPen(params.ctx));
  recordPerf(performance.now() - startedAt);
  guard('kiểm thử', undefined, () => exposeForTests(params.rt, params.realm));
}

function runAll(ctx: CanvasRenderingContext2D, label: string, list: readonly (() => void)[]): void {
  for (const draw of list) if (!guard(label, false, () => { draw(); return true; })) resetPen(ctx);
}

function paintFrame(params: FrameParams): void {
  const { ctx, nowMs, tmj, realm, profile, rt } = params;
  const part = (label: string, run: () => void) => runAll(ctx, label, [run]);
  const sim = simOf(rt);
  const areaId = areaIdOf(realm);
  warmAreaFx();
  warmMoments();
  if (sim.mapId !== areaId) {
    resetSim(sim, rt, realm, nowMs);
    resetZoom(sim);
    darkNow = 0;
    void warmWorldFx(realm.theme).catch(() => undefined); // nạp trước hiệu ứng của khu, thiếu ảnh cũng không sao
  } else if (!rt.travel && Math.hypot(rt.px - sim.lastX, rt.py - sim.lastY) > 1.6) resetSim(sim, rt, realm, nowMs, true);
  const dt = clamp((nowMs - sim.lastRenderAt) / 1000, 0, 0.05);
  sim.lastRenderAt = nowMs;
  // khu con không có Trùm; bàn thờ trong dữ liệu của nó chỉ để đủ trường
  const inZone = Boolean(realm.zoneId), dungeon = isDungeon(realm);
  const bossAlive = !inZone && !profile.clearedBosses.includes(realm.bossAltar.bossId);
  const altarPx = { x: realm.bossAltar.x * TILE + 16, y: realm.bossAltar.y * TILE };
  const nearBoss = bossAlive && Math.hypot(rt.px - realm.bossAltar.x, rt.py - realm.bossAltar.y) < 9;
  const zoom = cameraZoom(sim, rt, tmj, dt, { boss: nearBoss, hold: Boolean(rt.board), dungeon });
  fitView(ctx.canvas, nowMs, zoom);
  resetPen(ctx);
  const viewW = ctx.canvas.width, viewH = ctx.canvas.height;
  const theme = realm.theme;
  const worldW = tmj.width * TILE, worldH = tmj.height * TILE;
  const cam = stepCamera(sim, rt, dt, viewW, viewH, worldW, worldH, rt.board ? boardCenter(rt.board) : bossAlive ? altarPx : undefined, Boolean(rt.board),
    rt.board ? 0 : horizonOf(tmj, rt.py));
  const camX = cam.x, camY = cam.y;
  const level = sceneTier(nowMs);
  setGroundFxQuality(TIER_SCALE[level]);
  // vùng tối: trời tối dần khi bước vào, quầng sáng quanh đội hẹp lại (có Đèn lồng thì đỡ hơn)
  darkNow += (darkLevelAt(tmj, rt.px, rt.py, darkAtOfAreas()) - darkNow) * (reducedMotion() ? 1 : clamp(dt * 3, 0, 1));
  if (darkNow < 0.003) darkNow = 0;
  const sight = darkSight(darkNow, lanternLevel(profile));
  const day = darkenDay(areaDaylight(realm), sight);
  if (!reducedMotion()) sim.wind += windStep(theme, nowMs, dt);
  // menu, hội thoại, chuyển cảnh: bước mô phỏng ngừng thì nhân vật đứng lại
  const paused = nowMs - sim.lastStepAt > 160 && !rt.travel;
  const onScreen = (x: number, y: number, pad = 90) => x > -pad && y > -pad && x < viewW + pad && y < viewH + pad;

  ctx.fillStyle = '#110f1d';
  ctx.fillRect(0, 0, viewW, viewH);
  const weather: WeatherView = { ctx, theme, tmj, camX, camY, viewW, viewH, nowMs, wind: sim.wind, day, tier: level, zoom };
  const outdoor = !dungeon;
  // cảnh xa: chỉ lộ ra khi khung nhìn vượt mép bản đồ (bản đồ nhỏ, kéo ra xa, mép có chân trời, bàn câu đố sát mép)
  if (outdoor) part('cảnh xa', () => drawBackdrop(weather, worldW, worldH));

  const pieces = terrainPieces(realm, tmj, camX, camY, viewW, viewH);
  // mảnh nào chưa tới thì chỗ đó vẽ tạm bằng ô gạch
  const tileset = getCachedImage(`overworld/${theme}-tileset.png`);
  const animStrip = getCachedImage(`overworld/${theme}-anim.png`);
  const drawables: Drawable[] = [];
  const overlays: (() => void)[] = [];
  const lights: LightSource[] = [];
  const beat4 = Math.floor(nowMs / 180) % 4;
  const beat8 = Math.floor(nowMs / 135) % 8;

  // 1. Nền
  const layer = tmj.layers[0];
  const x0 = Math.max(0, Math.floor(camX / TILE)), x1 = Math.min(tmj.width - 1, Math.ceil((camX + viewW) / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE)), y1 = Math.min(tmj.height - 1, Math.ceil((camY + viewH) / TILE));
  const rustle = sim.hiddenByGrass && sim.gait !== 'idle' && !paused ? (sim.gait === 'run' ? 0.8 : 0.45) : 0;
  for (const p of pieces) {
    const sx = Math.max(p.ox, camX), sy = Math.max(p.oy, camY);
    const w = Math.min(camX + viewW, p.ox + p.w) - sx, h = Math.min(camY + viewH, p.oy + p.h) - sy;
    if (w <= 0 || h <= 0) continue;
    ctx.drawImage(p.img, sx - p.ox, sy - p.oy, w, h, sx - camX, sy - camY, w, h);
    const tx = p.ox / TILE, ty = p.oy / TILE;
    part('cỏ lay', () => drawGrassSway({ ...weather, tmj: p.tmj, camX: camX - p.ox, camY: camY - p.oy }, p.img,
      Math.max(0, x0 - tx), Math.min(p.tmj.width - 1, x1 - tx), Math.max(0, y0 - ty), Math.min(p.tmj.height - 1, y1 - ty),
      rustle ? { x: rt.px - tx, y: rt.py - ty, power: rustle } : undefined));
  }
  const opened = openKeys(profile);
  waterRuns.length = 0;
  for (let ty = y0; ty <= y1; ty++) {
    let run = -1;
    for (let tx = x0; tx <= x1; tx++) {
      const gid = layer.data[ty * tmj.width + tx] ?? 1;
      const sx = tx * TILE - camX, sy = ty * TILE - camY;
      if (!pieceAt(pieces, tx * TILE, ty * TILE)) {
        const open = gid === 7 && isTileWalkable(tmj, tx, ty, realm, opened);
        if (gid === 5 && animStrip) ctx.drawImage(animStrip, beat8 * TILE, 0, TILE, TILE, sx, sy, TILE, TILE);
        else if (tileset) ctx.drawImage(tileset, clamp((open ? 3 : gid) - 1, 0, 7) * TILE, 0, TILE, TILE, sx, sy, TILE, TILE);
      }
      if (gid === 5) {
        if (run < 0) run = tx;
      } else if (run >= 0) { waterRuns.push(run, tx - 1, ty); run = -1; }
    }
    if (run >= 0) waterRuns.push(run, x1, ty);
  }
  // trời soi trên mặt nước nằm dưới gợn sáng
  if (outdoor) part('trời soi', () => drawSkyReflection(weather, waterRuns, 'under'));
  for (let i = 0; i + 2 < waterRuns.length; i += 3) {
    const ty = waterRuns[i + 2];
    for (let tx = waterRuns[i]; tx <= waterRuns[i + 1]; tx++) drawWaterTile(weather, tx * TILE - camX, ty * TILE - camY, tx, ty);
  }
  if (theme === 'meadow') {
    part('cảnh đồng cỏ', () => drawMeadowScenery({ ctx, tmj, camX, camY, viewW, viewH, leaderX: rt.px, leaderY: rt.py, beat: Math.floor(nowMs / 135), drawables }));
  }
  part('thác', () => drawFalls(weather));
  const fauna = { ctx, theme, tmj, camX, camY, viewW, viewH, nowMs, day, tier: level, reduced: reducedMotion() };
  if (outdoor) part('cá nhảy, bóng chim', () => drawFauna(fauna, 'ground'));
  part('công trình', () => drawMonuments(ctx, tmj, theme, camX, camY, viewW, viewH, nowMs, drawables, lights));
  part('lối tắt', () => { for (const link of mapCrossings(tmj)) drawCrossing(ctx, link, camX, camY); });
  part('bẫy', () => drawHazards(ctx, tmj, theme, camX, camY, viewW, viewH, nowMs));
  part('hiệu ứng bản đồ', () => {
    worldFx.watch(profile, realm, rt.px, rt.py);
    watchMoments(profile, realm, rt);
    const marked = [...questInfo(realm, profile, nowMs).marks.keys()];
    const questFeet = npcsHere(profile, realm.mapId, nowMs).filter((n) => marked.includes(n.npcId)).flatMap((n) => realm.npcSlots?.filter((p) => p.slotId === n.slotId) ?? []);
    loopMoments(profile, realm, rt, { camX, camY, viewW, viewH, nowMs, night: day.night && !dungeon, questFeet });
  });
  part('dấu chân', () => drawPrints(ctx, theme, camX, camY, viewW, viewH, nowMs));

  // 2. Rào Gác Cổng chưa mở
  part('rào', () => {
    for (const gkId of realm.gatekeeperIds) {
      const gk = EXPEDITION_GATEKEEPERS_BY_ID[gkId];
      if (!gk || profile.clearedGatekeepers.includes(gkId)) continue;
      const tiles = gk.gateBarrierTiles;
      // rào có thể gồm vài cụm rời (cổng chính và lối tắt): vẽ từng cụm theo chiều riêng
      for (const group of barrierGroups(tiles)) drawBarrier(ctx, group, theme, camX, camY, viewW, viewH, nowMs, drawables);
      for (const [bx, by] of tiles) lights.push({ x: bx * TILE + 16, y: by * TILE + 12, radius: 62, color: themeRgb(theme) });
    }
  });

  // 3. Rương, điểm khai thác, bia ký
  part('rương', () => drawChests(ctx, realm, profile, rt, camX, camY, viewW, viewH, nowMs, drawables));
  part('điểm khai thác', () => drawNodes(ctx, realm, profile, rt, camX, camY, viewW, viewH, nowMs, drawables));
  part('bia ký', () => drawLore(ctx, realm, rt, (id) => loreRead(profile, id), camX, camY, viewW, viewH, nowMs, drawables));
  for (const ch of realm.chests) {
    if (!ch.hidden && !profile.openedChests.includes(ch.chestId)) lights.push({ x: ch.x * TILE + 16, y: ch.y * TILE + 18, radius: 46, color: [255, 222, 150] });
  }
  for (const n of realm.resourceNodes ?? []) {
    if (n.kind === 'crystal' || n.kind === 'relic') lights.push({ x: n.x * TILE + 16, y: n.y * TILE + 14, radius: 44, color: n.kind === 'relic' ? [255, 220, 140] : [160, 220, 255] });
  }

  // 4. Lửa trại
  part('lửa trại', () => {
    const fire = getCachedImage('structures/rest-bonfire/rest-bonfire.png');
    const flag = fire ? undefined : getCachedImage(`structures/${theme}/rest-anchor-flag.png`) ?? getCachedImage('structures/rest-anchor-flag/rest-anchor-flag.png');
    for (const anc of realm.restAnchors) {
      const ax = anc.x * TILE - camX - 48, ay = anc.y * TILE - camY - 88;
      lights.push({ x: anc.x * TILE + 16, y: anc.y * TILE - 4, radius: 236, color: [255, 206, 138], flicker: 1, seed: hash(anc.x * 3 + anc.y) });
      if (!onScreen(ax + 64, ay + 64, 180)) continue;
      const art = fire ?? flag;
      if (!art) continue;
      drawables.push({ sortY: anc.y + .1, draw: () => {
        ctx.drawImage(art, (fire ? beat8 : beat4) * 128, 0, 128, 128, ax, ay, 128, 128);
      } });
      const flick = reducedMotion() ? 0 : Math.sin(nowMs / 230 + anc.x) * 4;
      overlays.push(() => {
        drawGlow(ctx, ax + 64, ay + 82, 92 + flick, WARM, 0.16 + day.dark * 0.26);
        // tàn lửa bay lên
        for (let i = 0; i < (replaced('campfire') && isAnchorOpen(profile, anc.anchorId) ? 0 : 6); i++) {
          const k = (nowMs / 1900 + i * 0.171 + anc.y * 0.1) % 1;
          const x = ax + 64 + Math.sin(k * 5 + i * 2) * (6 + k * 14) + (hash(i + anc.x) - 0.5) * 34, y = ay + 74 - k * 74;
          ctx.fillStyle = `rgba(255,${Math.round(220 - k * 110)},${Math.round(130 - k * 90)},${(1 - k).toFixed(2)})`;
          ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
        }
      });
    }
  });

  // 5. Bàn thờ Trùm và cổng vùng
  const gate = getCachedImage(`structures/${theme}/realm-warp-gate.png`) ?? getCachedImage('structures/realm-warp-gate/realm-warp-gate.png');
  if (gate && !inZone) {
    const arch = (x: number, y: number, frame: number, lit: boolean) => {
      const gx = x * TILE - camX - 48, gy = y * TILE - camY - 88;
      if (lit) lights.push({ x: x * TILE + 16, y: y * TILE - 24, radius: 128, color: themeRgb(theme), flicker: 0.5 });
      if (!onScreen(gx + 64, gy + 64, 160)) return;
      drawables.push({ sortY: y - 0.35, draw: () => {
        ctx.drawImage(gate, frame * 128, 0, 128, 128, gx, gy, 128, 128);
        if (lit) drawGlow(ctx, gx + 64, gy + 66, 44, themeRgb(theme), 0.16 + 0.08 * Math.sin(nowMs / 560));
      } });
    };
    arch(realm.bossAltar.x, realm.bossAltar.y, 1 + (beat4 % 3), true);
    if (realm.exitPortal) arch(realm.exitPortal.x, realm.exitPortal.y, bossAlive ? 0 : 1 + (beat4 % 3), !bossAlive);
    if (realm.backPortal) arch(realm.backPortal.x, realm.backPortal.y, 2, true);
  }
  part('cổng khu', () => drawPortals(ctx, realm, profile, rt, camX, camY, viewW, viewH, nowMs, drawables, overlays, lights));
  part('câu đố', () => drawPuzzles(ctx, realm, profile, rt, camX, camY, viewW, viewH, nowMs, drawables, overlays, lights));
  part('đuốc', () => drawTorches(ctx, realm, camX, camY, viewW, viewH, nowMs, drawables));
  part('Quán Quân', () => drawChampion(ctx, realm, profile, rt, camX, camY, viewW, viewH, nowMs, drawables, overlays, lights, (fx, fy) => drawStandIn(ctx, fx, fy, '#c8643c', nowMs, 0.3)));
  if (!inZone) part('Trùm', () => drawBoss(params, camX, camY, viewW, viewH, drawables, overlays, bossAlive));

  /** cỏ cao che chân đơn vị đang đứng trong đó */
  const grassCover = (tileX: number, tileY: number) => {
    const p = pieceAt(pieces, tileX * TILE + 16, tileY * TILE + 25);
    if (p) drawMeadowGrassCover(ctx, p.img, p.tmj, tileX - p.ox / TILE, tileY - p.oy / TILE, camX - p.ox, camY - p.oy);
  };

  // 6. Gác Cổng
  part('Gác Cổng', () => {
    for (const gkId of realm.gatekeeperIds) {
      const gk = EXPEDITION_GATEKEEPERS_BY_ID[gkId];
      if (!gk || !isEncounterPresent(profile, gkId)) continue;
      const k = respawnProgress(rt, gkId, nowMs);
      if (k <= 0) continue;
      const g = guardOf(sim, gkId);
      const fx = Math.round(g.x * TILE) - camX + 16, fy = Math.round(g.y * TILE) - camY + 26;
      lights.push({ x: fx + camX, y: fy + camY - 16, radius: 70, color: [255, 150, 120] });
      if (!onScreen(fx, fy)) continue;
      drawables.push({ sortY: g.y, draw: () => {
        const path = `units/gatekeepers/${gk.archetype}-movement.png`;
        const sheet = unitSheet(path);
        drawShadow(ctx, fx, fy + 1, 36);
        if (g.alertAt >= 0) threatRing(ctx, fx, fy, 20, nowMs);
        if (sheet) drawPopIn(ctx, k, fx, fy, () => drawUnit(ctx, sheet, fx, fy, g.dir, g.moving && !paused ? 'walk' : 'idle', g.phase, nowMs, { seed: unitSeed(gkId) }));
        else if (unitMissing(path)) drawStandIn(ctx, fx, fy, '#a8483c', nowMs, 0.3);
        grassCover(g.x, g.y);
        drawRespawnGlow(ctx, fx, fy - 22, k);
      } });
      overlays.push(() => {
        if (g.alertAt >= 0) drawAlert(ctx, fx, fy - 8, nowMs - g.alertAt);
        const near = Math.hypot(rt.px - g.x, rt.py - g.y);
        if (near < 6) drawText(ctx, `${gk.nameVi}`, fx, fy - 66, '#ffb3a0', 10, clamp((6 - near) / 2, 0, 1));
      });
    }
  });

  // 7. Đàn quái dạo
  part('đàn quái', () => {
    for (const w of wildPacksOf(realm)) {
      if (!isEncounterPresent(profile, w.wildId)) continue;
      const k = respawnProgress(rt, w.wildId, nowMs);
      if (k <= 0) continue;
      const s = packOf(sim, w, nowMs);
      const hx = s.x * TILE - camX + 16, hy = s.y * TILE - camY + 26;
      if (!onScreen(hx, hy, 130)) continue;
      const hop = s.mode === 'alert' ? Math.max(0, Math.sin(Math.min(1, (nowMs - s.since) / 260) * Math.PI)) * 9 : 0;
      s.members.forEach((m, i) => {
        const id = w.monsterIds[i];
        const path = wildSheetOf(id);
        const sheet = unitSheet(path);
        const fx = Math.round(m.x * TILE) - camX + 16, fy = Math.round(m.y * TILE) - camY + 26;
        const hunting = s.mode === 'chase' || s.mode === 'flee';
        drawables.push({ sortY: m.y, draw: () => {
          drawShadow(ctx, fx, fy + 1, 30);
          if (sheet) {
            drawPopIn(ctx, k, fx, fy, () => drawUnit(ctx, sheet, fx, fy, m.dir, m.moving && !paused ? (hunting ? 'run' : 'walk') : 'idle', m.phase, nowMs,
              { seed: s.seed + i * 0.31, lift: i === 0 ? hop : hop * 0.6 }));
          } else if (unitMissing(path)) drawStandIn(ctx, fx, fy, '#7a5a8c', nowMs, s.seed);
          grassCover(m.x, m.y);
          if (i === 0) drawRespawnGlow(ctx, fx, fy - 22, k);
        } });
      });
      // đàn có thỏ vàng hay con đầu đàn mang tính chất: dấu nhỏ trên đầu, lại gần thì hiện tên
      const badge = packBadgeOf(w);
      if (badge) overlays.push(() => drawPackBadge(ctx, badge, hx, hy, Math.hypot(rt.px - s.x, rt.py - s.y), nowMs));
      if (s.mark === '!') overlays.push(() => drawAlert(ctx, hx, hy, nowMs - s.markAt));
      else if (s.mark) overlays.push(() => drawMark(ctx, '?', hx, hy - 62, nowMs - s.markAt));
    }
  });

  const story = questInfo(realm, profile, nowMs);

  // 8. Dân cư
  part('dân cư', () => {
    for (const npc of npcsHere(profile, realm.mapId, nowMs)) {
      const slot = realm.npcSlots?.find((p) => p.slotId === npc.slotId);
      if (!slot) continue;
      const fx = slot.x * TILE - camX + 16, fy = slot.y * TILE - camY + 26;
      if (!onScreen(fx, fy)) continue;
      const near = Math.hypot(rt.px - slot.x, rt.py - slot.y);
      const seed = unitSeed(npc.npcId);
      const ghost = 'ghost' in npc && Boolean(npc.ghost); // linh hồn, tiếng nói: vẽ mờ và lơ lửng
      // ở gần thì quay lại nhìn; bình thường thỉnh thoảng ngó sang hai bên
      const glance = Math.floor(nowMs / 2600 + seed * 7) % 5;
      const facing = slot.facing ?? 0;
      const dir: Direction8 = near < 3 ? dirTo(slot, { x: rt.px, y: rt.py }, facing)
        : (((facing + (glance === 1 ? 1 : glance === 3 ? 7 : 0)) % 8) as Direction8);
      lights.push({ x: fx + camX, y: fy + camY - 18, radius: 58, color: [255, 224, 178] });
      drawables.push({ sortY: slot.y, draw: () => {
        drawShadow(ctx, fx, fy + 1, 26, ghost ? 0.35 : 1);
        const sheet = unitSheet(npc.sheet);
        if (ghost) {
          drawGlow(ctx, fx, fy - 24, 40, parseColor(npc.color), 0.3 + 0.12 * Math.sin(nowMs / 700 + seed * 6));
          ctx.globalAlpha = 0.62;
        }
        const float = ghost ? 4 + Math.sin(nowMs / 620 + seed * 6) * 2.5 : 0;
        if (sheet) drawUnit(ctx, sheet, fx, fy, dir, 'idle', 0, nowMs, { seed, lift: float });
        else if (unitMissing(npc.sheet)) drawStandIn(ctx, fx, fy - float, npc.color || '#c9a27a', nowMs, seed);
        ctx.globalAlpha = 1;
        grassCover(slot.x, slot.y);
      } });
      const mark = story.marks.get(npc.npcId);
      overlays.push(() => {
        if (mark) drawNpcMarker(ctx, mark, fx, fy - (near < 4.6 ? 88 : 66), nowMs);
        const a = clamp((4.6 - near) / 1.4, 0, 1);
        if (a <= 0) return;
        drawText(ctx, npc.nameVi, fx, fy - 70, npc.color || '#fff1cf', 11, a);
        if (npc.roleVi) drawText(ctx, npc.roleVi, fx, fy - 57, '#c9bfa8', 9, a);
      });
    }
  });

  // 9. Cả đội
  const lookOf = (heroId: string) => params.partyMovementPaths?.[heroId] ?? `units/heroes/${heroId}-movement.png`;
  const leaderId = profile.activeParty[0] ?? 'gustave_blade';
  const drawHero = (heroId: string, path: string, x: number, y: number, dir: Direction8, gait: 'idle' | 'walk' | 'run', phase: number, lift: number, seed: number, alpha: number) => {
    const sheet = unitSheet(path);
    const fx = Math.round(x * TILE) - camX + 16, fy = Math.round(y * TILE) - camY + 26;
    drawables.push({ sortY: y, draw: () => {
      drawShadow(ctx, fx, fy + 1, 26, lift > 4 ? 0.6 : 1);
      if (!sheet) {
        if (unitMissing(path)) drawStandIn(ctx, fx, fy - lift, '#5f7fb0', nowMs, seed);
        return;
      }
      // Jung vẽ nhỏ hơn ô trong sheet 4 hướng cũ
      const size = heroId === 'jung_afterglow' && sheet.layout === 'hero4' ? 72 : sheet.cell;
      if (alpha < 1) ctx.globalAlpha = alpha;
      drawUnit(ctx, sheet, fx, fy, dir, gait, phase, nowMs, { size, seed, lift });
      ctx.globalAlpha = 1;
      if (lift < 5) grassCover(x, y);
    } });
  };
  // vừa hết trận: nhịp mờ chậm báo đang được miễn va chạm (không nháy)
  const shield = nowMs < rt.immunityUntilMs ? 0.84 + 0.12 * Math.sin(nowMs / 170) : 1;
  sim.followers.forEach((f, i) => drawHero(f.heroId, lookOf(f.heroId), f.x, f.y, f.dir, paused ? 'idle' : f.gait, f.phase, f.lift, 0.23 + i * 0.37, shield));
  faceHarvest(rt, realm, nowMs);
  if (!rt.board) drawHero(leaderId, params.leaderMovementPath ?? lookOf(leaderId), rt.px, rt.py, rt.dir, paused || !rt.moving ? 'idle' : sim.gait, sim.phase, rt.lift ?? 0, 0, shield);

  // 10. Tán cây, mái nhà che phía trước
  part('tán cây', () => drawOccluders({ ctx, tmj, areaId, camX, camY, viewW, viewH, leaderX: rt.px, leaderY: rt.py, dt, drawables }));

  drawables.sort((a, b) => a.sortY - b.sortY);
  runAll(ctx, 'vật đứng', drawables.map((item) => item.draw));
  part('bụi', () => drawPuffs(ctx, camX, camY, nowMs));

  // 11. Không khí và ánh sáng
  if (!dungeon) {
    part('bóng mây', () => drawCloudShadows(weather));
    part('thời tiết', () => drawWeatherUnder(weather));
    part('chim, bướm', () => drawFauna(fauna, 'air'));
    part('mây cao', () => drawHighClouds(weather));
  }
  for (const l of realm.lights ?? []) {
    const color = parseColor(l.color);
    const radius = l.radius;
    if (!(radius > 0)) continue;
    lights.push({ x: (l.x + 0.5) * TILE, y: (l.y + 0.5) * TILE, radius, color, flicker: 0.6, seed: hash(l.x * 7 + l.y) });
    const sx = (l.x + 0.5) * TILE - camX, sy = (l.y + 0.5) * TILE - camY;
    if (day.dark > 0.15 && onScreen(sx, sy, radius)) overlays.push(() => drawGlow(ctx, sx, sy, radius * 0.42, color, 0.34 * day.dark));
  }
  // chỉ lấy chỗ nước phát sáng gần khung nhìn (bản đồ lớn có hàng nghìn chỗ)
  for (const p of glowingWaterNear(tmj, theme, camX, camY, camX + viewW, camY + viewH, 120)) {
    lights.push({ x: p.x, y: p.y, radius: 92, color: theme === 'volcano' ? [255, 178, 96] : theme === 'night' ? [170, 140, 240] : [120, 214, 210] });
  }
  if (!paused || day.dark > 0.1) {
    lights.push({ x: rt.px * TILE + 16, y: rt.py * TILE + 4, radius: (dungeon ? 224 : 172) * sight.radius, color: LANTERN, flicker: 0.4, seed: 0.5 });
    for (const f of sim.followers) lights.push({ x: f.x * TILE + 16, y: f.y * TILE + 6, radius: 84 * sight.radius, color: LANTERN });
  }
  part('ánh sáng', () => drawLighting(ctx, day, lights, camX, camY, viewW, viewH, nowMs));
  // sao và cực quang soi trên mặt nước: sau lớp sáng để ban đêm vẫn lấp lánh
  if (outdoor) part('sao soi', () => drawSkyReflection(weather, waterRuns, 'over'));
  if (!dungeon || theme === 'underwater') part('hạt sáng', () => drawWeatherOver(weather));
  part('sương', () => {
    const fog = fogOf(tmj, realm, profile);
    updateFog(fog, rt.px, rt.py, nowMs);
    drawWorldFog(ctx, fog, camX, camY, viewW, viewH);
  });
  runAll(ctx, 'lớp trên', overlays);
  const board = rt.board;
  if (board) {
    part('bàn câu đố', () => drawFieldBoard(ctx, board, theme, camX, camY, viewW, viewH, nowMs, unitSheet(params.leaderMovementPath ?? lookOf(leaderId))));
    return;
  }

  // 12. Mũi tên nhiệm vụ, tên vùng, màn mở
  part('dấu nhiệm vụ', () => {
    for (const q of params.questSpots ?? story.spots) {
      // NPC đã có dấu trên đầu thì trong khung hình không vẽ chồng thêm mũi tên
      const marked = realm.npcSlots?.some((s) => s.x === q.x && s.y === q.y && npcsHere(profile, realm.mapId, nowMs).some((n) => n.slotId === s.slotId && story.marks.has(n.npcId)));
      drawQuestSpot(ctx, q.x * TILE + 16 - camX, q.y * TILE - camY, viewW, viewH, nowMs, marked);
    }
  });
  part('màn mở', () => drawEntrance(ctx, realm, sim.enteredAt, sim.controlAt, viewW, viewH, nowMs));
}

function loreRead(profile: ExpeditionProfile, loreId: string): boolean {
  const flags = profile.flags;
  return Boolean(flags && (flags[`lore:${loreId}`] || flags[loreId] || flags[`lore_${loreId}`]));
}

/** Vừa khai thác: người dẫn đầu quay về phía điểm đó. */
let lastHarvest = 0;
function faceHarvest(rt: OverworldRuntimeState, realm: RealmMapSpec, nowMs: number): void {
  const fx = rt.harvestFx;
  if (!fx || fx.startMs === lastHarvest) return;
  lastHarvest = fx.startMs;
  const node = realm.resourceNodes?.find((n) => n.nodeId === fx.nodeId);
  if (node && nowMs - fx.startMs < 400) rt.dir = dirTo({ x: rt.px, y: rt.py }, node, rt.dir);
}

/** Vòng đe doạ dưới chân Gác Cổng khi nó đã thấy người. */
function threatRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, nowMs: number): void {
  const a = 0.35 + 0.2 * Math.sin(nowMs / 340);
  ctx.fillStyle = `rgba(255,92,72,${a.toFixed(2)})`;
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + nowMs / 1600;
    if (i % 3 === 2) continue;
    ctx.fillRect(Math.round(x + Math.cos(ang) * r) - 1, Math.round(y + Math.sin(ang) * r * 0.42) - 1, 2, 2);
  }
}

/** Người vẽ tạm khi sheet không tải được, để không ai bị vô hình. */
function drawStandIn(ctx: CanvasRenderingContext2D, fx: number, fy: number, color: string, nowMs: number, seed: number): void {
  const b = Math.sin(nowMs / 500 + seed * 6) > 0.2 ? 1 : 0;
  const p = (c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(Math.round(fx + x), Math.round(fy + y), w, h); };
  p('#1a1418', -8, -32 + b, 16, 33 - b); p(color, -7, -22 + b, 14, 20 - b); p('#00000030', 2, -22 + b, 5, 20 - b);
  p('#1a1418', -7, -40 + b, 14, 18); p('#e9c39c', -5, -34 + b, 10, 9); p(color, -6, -39 + b, 12, 6); p('#241a1c', -3, -31 + b, 2, 2); p('#241a1c', 2, -31 + b, 2, 2);
  p('#3a2a22', -6, -3, 5, 4); p('#3a2a22', 1, -3, 5, 4);
}

/** Trùm chưa hạ đứng ở bàn thờ, nhìn theo người chơi khi lại gần. */
function drawBoss(params: { ctx: CanvasRenderingContext2D; nowMs: number; realm: RealmMapSpec; profile: ExpeditionProfile; rt: OverworldRuntimeState },
  camX: number, camY: number, viewW: number, viewH: number, drawables: Drawable[], overlays: (() => void)[], alive: boolean): void {
  const { ctx, nowMs, realm, profile, rt } = params;
  const { bossId, x, y } = realm.bossAltar;
  const fx = Math.round(x * TILE) - camX + 16, fy = Math.round(y * TILE) - camY + 26;
  if (fx < -160 || fy < -60 || fx > viewW + 160 || fy > viewH + 200) return;
  const near = Math.hypot(rt.px - x, rt.py - y);
  const boss = EXPEDITION_BOSSES_BY_ID[bossId];
  if (!alive) {
    overlays.push(() => drawText(ctx, '★ Đã chinh phục', fx, fy - 100, '#8fe6b4', 10, clamp((9 - near) / 2, 0, 1)));
    return;
  }
  const sealMissing = bossSealMissingVi(profile, realm.mapId);
  const gatesLeft = realm.gatekeeperIds.some((id) => !profile.clearedGatekeepers.includes(id));
  const locked = gatesLeft || Boolean(sealMissing);
  const rgb = locked ? ([150, 150, 180] as const) : ([255, 84, 96] as const);
  const dir = near < 8 ? dirTo({ x, y }, { x: rt.px, y: rt.py }, 0) : 0;
  drawables.push({ sortY: y + 0.02, draw: () => {
    drawShadow(ctx, fx, fy + 2, 62);
    drawGlow(ctx, fx, fy - 30, 74, rgb, 0.18 + 0.1 * Math.sin(nowMs / 640));
    const sheet = unitSheet(`units/bosses/${bossId}-movement.png`);
    if (sheet) {
      drawUnit(ctx, sheet, fx, fy, dir, 'idle', 0, nowMs, { seed: 0.4 });
    } else {
      // chưa có sheet đi lại: dùng tranh trận thu nhỏ đúng một nửa
      const battle = lazyImage(`units/bosses/${bossId}-battle.png`);
      if (!battle) return;
      const cell = Math.round(battle.naturalWidth / 6), size = cell / 2;
      const frame = Math.floor(nowMs / 190) % 6;
      ctx.drawImage(battle, frame * cell, 0, cell, cell, Math.round(fx - size / 2), Math.round(fy + 12 - size), size, size);
    }
    for (let i = 0; i < 5; i++) {
      const k = (nowMs / 2300 + i * 0.2) % 1;
      ctx.fillStyle = `rgba(${rgb.join()},${((1 - k) * 0.8).toFixed(2)})`;
      ctx.fillRect(Math.round(fx - 30 + hash(i * 3) * 60), Math.round(fy - k * 70), 2, 3);
    }
  } });
  overlays.push(() => {
    const a = clamp((10 - near) / 3, 0, 1);
    if (a <= 0) return;
    drawText(ctx, boss?.nameVi ?? bossId, fx, fy - 122, locked ? '#c8c4d6' : '#ffb0a8', 12, a);
    if (locked) drawText(ctx, gatesLeft ? 'Còn Gác Cổng chưa hạ' : sealMissing ?? '', fx, fy - 108, '#a8a2b8', 9, a);
  });
}

/** Dấu trên đầu NPC: ! = có việc để nhận, ✔ = trả việc được, … = có chuyện cần nói. */
function drawNpcMarker(ctx: CanvasRenderingContext2D, mark: NpcMarker, cx: number, cy: number, nowMs: number): void {
  const x = Math.round(cx), y = Math.round(cy + Math.sin(nowMs / 360) * 2);
  const f = (color: string, dx: number, dy: number, w: number, h: number) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
  const dark = '#1b1206';
  if (mark === 'talk') {
    f(dark, -8, -7, 16, 12); f(dark, -3, 5, 5, 3); f('#f4ecd8', -7, -6, 14, 10); f('#f4ecd8', -2, 4, 3, 2);
    for (const dx of [-5, -1, 3]) f('#4a3a2a', dx, -2, 2, 2);
  } else if (mark === 'turnin') {
    f(dark, -8, -8, 16, 15); f('#8ff0a0', -7, -7, 14, 13); f('#1d5a30', -5, -1, 2, 3); f('#1d5a30', -3, 1, 2, 3); f('#1d5a30', -1, -1, 2, 3); f('#1d5a30', 1, -3, 2, 3); f('#1d5a30', 3, -5, 2, 3);
  } else {
    f(dark, -5, -10, 10, 18); f('#ffe25e', -3, -8, 6, 8); f('#ffe25e', -2, 0, 4, 2); f('#ffe25e', -2, 4, 4, 3); f('#fff6c8', -3, -8, 2, 6);
  }
}

function drawQuestSpot(ctx: CanvasRenderingContext2D, x: number, y: number, viewW: number, viewH: number, nowMs: number, marked = false): void {
  const bob = Math.round(Math.sin(nowMs / 320) * 3);
  if (x > 12 && y > 30 && x < viewW - 12 && y < viewH - 12) {
    if (marked) return;
    const px = Math.round(x), py = Math.round(y) - 52 + bob;
    ctx.fillStyle = '#1b1206';
    ctx.fillRect(px - 5, py - 13, 10, 20);
    ctx.fillStyle = '#ffe25e';
    ctx.fillRect(px - 3, py - 11, 6, 9); ctx.fillRect(px - 2, py - 2, 4, 2); ctx.fillRect(px - 2, py + 2, 4, 3);
    return;
  }
  const cx = viewW / 2, cy = viewH / 2;
  const a = Math.atan2(y - cy, x - cx);
  const k = Math.min((viewW / 2 - 26) / Math.max(0.01, Math.abs(Math.cos(a))), (viewH / 2 - 26) / Math.max(0.01, Math.abs(Math.sin(a))));
  const ex = Math.round(cx + Math.cos(a) * (k + bob)), ey = Math.round(cy + Math.sin(a) * (k + bob));
  ctx.fillStyle = '#1b1206'; ctx.fillRect(ex - 7, ey - 7, 14, 14);
  ctx.fillStyle = '#ffe25e'; ctx.fillRect(ex - 5, ey - 5, 10, 10);
  ctx.fillStyle = '#1b1206'; ctx.fillRect(ex - 1, ey - 4, 2, 5); ctx.fillRect(ex - 1, ey + 2, 2, 2);
}

/** Vào vùng mới: màn mở kiểu ô vuông và tên vùng. */
function drawEntrance(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, enteredAt: number, controlAt: number, viewW: number, viewH: number, nowMs: number): void {
  const t = (nowMs - enteredAt) / 780;
  if (t >= 0 && t < 1 && !reducedMotion()) {
    const full = Math.hypot(viewW, viewH) / 2;
    const r = full * (1 - (1 - t) ** 2.2);
    const cx = viewW / 2, cy = viewH / 2, step = 8;
    ctx.fillStyle = '#0a0810';
    for (let y = 0; y < viewH; y += step) {
      const dy = y + step / 2 - cy;
      const half = Math.abs(dy) >= r ? 0 : Math.sqrt(r * r - dy * dy);
      const left = Math.floor((cx - half) / step) * step, right = Math.ceil((cx + half) / step) * step;
      if (half <= 0) { ctx.fillRect(0, y, viewW, step); continue; }
      if (left > 0) ctx.fillRect(0, y, left, step);
      if (right < viewW) ctx.fillRect(right, y, viewW - right, step);
    }
  }
  const age = controlAt > 0 ? nowMs - controlAt : -1;
  if (age < 0 || age > 3600) return;
  const a = age < 500 ? age / 500 : age > 2800 ? (3600 - age) / 800 : 1;
  const y = Math.round(viewH * 0.24);
  const title = pixelText(realm.nameVi, '#fff1cf', 22);
  const half = Math.round(lerp(20, title.width / 2 + 26, ease(5, age / 1000)));
  ctx.globalAlpha = a * 0.9;
  ctx.fillStyle = '#e8c98a';
  ctx.fillRect(Math.round(viewW / 2) - half, y + 17, half * 2, 1);
  ctx.globalAlpha = 1;
  drawText(ctx, realm.nameVi, viewW / 2, y, '#fff1cf', 22, a);
  drawText(ctx, realm.subtitleVi, viewW / 2, y + 28, '#d7c6a0', 11, a * 0.95);
}
