/**
 * Vật đứng yên trên bản đồ: điểm khai thác, bia ký, rương (kể cả rương ẩn), rào Gác Cổng, lối tắt.
 */

import {
  EXPEDITION_LORE_BY_ID,
  EXPEDITION_MONSTERS_BY_ID,
  MONSTER_TRAITS,
  RARE_MONSTER_BONUS,
  RESOURCE_KINDS,
  isMonsterTraitId,
  wildPackTraits,
  openKeys,
  SURVIVAL_RESOURCES_BY_ID,
  isNodeReady,
  nodeHintVi,
  nodeReadyAt,
  type ExpeditionProfile,
  type RealmChestSpec,
  type RealmMapSpec,
  type ResourceNodeSpec,
  type MonsterTraitId,
  type WildPackSpec,
} from '../../../shared/src';
import {
  BAYER4, CROSSING_STYLE, PACK_SIGHT, TILE, clamp, dirVector, hash, isEncounterPresent, lineOpen, makeCanvas, packSightReach, patrolRouteOf, reducedMotion, simOf, wildPacksOf,
  type Crossing, type Drawable, type OverworldRuntimeState, type Theme,
} from './overworld-core';
import type { TiledTmjMap } from './store';
import { drawGlow } from './overworld-light';
import { drawShadow, drawText, lazyImage } from './overworld-sprites';
import { pixelFxReady } from './pixelfx-core';
import { TRAIT_COLORS, TRAIT_ICON_ATLAS, traitAtlasNow, traitIconOf } from './bestiary-ui';

export type PixelFill = (color: string, x: number, y: number, w: number, h: number) => void;
export function fillOf(ctx: CanvasRenderingContext2D): PixelFill {
  return (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
}

// ------------------------------------------------------------------ điểm khai thác

export function nodeReady(profile: ExpeditionProfile, node: ResourceNodeSpec): boolean {
  return isNodeReady(profile, node, Date.now());
}
export function nodeLabel(node: ResourceNodeSpec): string {
  return nodeHintVi(node);
}

/** Màu mảnh vỡ theo loại. */
const CHIP: Record<string, readonly string[]> = {
  wood: ['#8a5a30', '#c08a4e', '#5c3a1e'], stone: ['#8d8a94', '#c3c0c8', '#5c5965'], ore: ['#7f6a5c', '#e0a35a', '#4c3f3a'],
  herb: ['#4f9d4a', '#9ad46a', '#2f6a37'], berry: ['#c33f55', '#f08a90', '#3f7a3a'], mushroom: ['#c8705a', '#f0d8bd', '#7b4a3c'],
  fiber: ['#b7a75a', '#e5dc98', '#73803e'], fish: ['#7fc4e0', '#e2f6ff', '#3d7fa6'], crystal: ['#8fd8f2', '#f0fcff', '#5c7fd0'],
  relic: ['#f0c96a', '#fff3c0', '#a0702c'],
};

/** Hình tạm khi chưa có ảnh `overworld/nodes/<kind>.png`. Hai khung: sẵn sàng, đã cạn. */
const stubs = new Map<string, HTMLCanvasElement>();
function nodeStub(kind: string): HTMLCanvasElement {
  let img = stubs.get(kind);
  if (img) return img;
  const [c, g] = makeCanvas(64, 32);
  const f = fillOf(g);
  const [mid, hi, lo] = CHIP[kind] ?? CHIP.stone;
  const dark = '#1b1410';
  if (kind === 'wood') {
    f(dark, 12, 3, 8, 25); f(mid, 13, 4, 6, 23); f(hi, 14, 4, 2, 20); f(lo, 10, 25, 12, 3); f(dark, 18, 8, 7, 3); f(mid, 18, 9, 6, 1); f(dark, 7, 12, 6, 3); f(mid, 8, 13, 5, 1);
    f(dark, 44, 20, 8, 8); f(mid, 45, 21, 6, 6); f(hi, 45, 20, 6, 3); f(lo, 46, 21, 3, 1);
  } else if (kind === 'stone' || kind === 'ore') {
    for (const [ox, h] of [[0, 18], [32, 7]] as const) {
      f(dark, ox + 5, 28 - h, 22, h); f(mid, ox + 6, 29 - h, 20, h - 2); f(hi, ox + 8, 29 - h, 10, 3); f(lo, ox + 6, 24, 20, 3);
    }
    if (kind === 'ore') for (const [x, y] of [[10, 17], [17, 20], [21, 15], [13, 23]]) { f('#e8a34c', x, y, 3, 2); f('#ffe0a0', x, y, 1, 1); }
  } else if (kind === 'crystal' || kind === 'relic') {
    for (const [x, h, w] of [[8, 14, 5], [14, 22, 6], [21, 12, 5]]) { f(dark, x - 1, 27 - h, w + 2, h + 1); f(mid, x, 28 - h, w, h - 1); f(hi, x, 28 - h, 2, h - 2); f(lo, x + w - 1, 30 - h, 1, h - 3); }
    f(dark, 41, 23, 14, 5); f(lo, 42, 24, 12, 3);
  } else if (kind === 'fish') {
    f('#dff4ff', 9, 18, 14, 1); f('#a9dcf2', 6, 22, 20, 1); f(lo, 12, 19, 9, 4); f(mid, 13, 20, 7, 2); f(hi, 19, 20, 1, 1); f(lo, 10, 19, 2, 4);
    f('#a9dcf2', 40, 22, 16, 1);
  } else {
    f(dark, 6, 14, 20, 13); f(lo, 7, 13, 18, 13); f(mid, 8, 11, 16, 11); f(hi, 10, 12, 5, 4);
    for (const [x, y] of [[9, 18], [15, 15], [20, 19], [13, 21], [22, 14]]) f(kind === 'berry' || kind === 'mushroom' ? hi : mid, x, y, 2, 2);
    f(lo, 40, 24, 12, 3); f(mid, 42, 23, 3, 2); f(mid, 49, 23, 3, 2);
  }
  img = c;
  stubs.set(kind, c);
  return img;
}

const HARVEST_MS = 1700;
/** Hiệu ứng `pixelfx-world` phát khi khai thác từng loại; có rồi thì không vẽ mảnh vụn cũ. */
const GATHER_FX: Record<string, string> = { wood: 'gather-wood', stone: 'gather-ore', ore: 'gather-ore', fish: 'gather-fish', crystal: 'gather-crystal', relic: 'gather-relic' };

export function drawNodes(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[]): void {
  const wall = Date.now();
  for (const node of realm.resourceNodes ?? []) {
    const fx = rt.harvestFx?.nodeId === node.nodeId ? rt.harvestFx : undefined;
    const t = fx ? nowMs - fx.startMs : Infinity;
    const x = node.x * TILE - camX + 16, y = node.y * TILE - camY + 28;
    if (x < -70 || y < -20 || x > viewW + 70 || y > viewH + 90) continue;
    const readyAt = nodeReadyAt(profile, node);
    const ready = readyAt <= wall;
    const near = Math.hypot(rt.px - node.x, rt.py - node.y);
    drawables.push({
      sortY: node.y + 0.12,
      draw: () => {
        const art = lazyImage(`overworld/nodes/${node.kind}.png`);
        const img = art ?? nodeStub(node.kind);
        const iw = 'naturalWidth' in img ? img.naturalWidth : img.width, ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
        const frames = Math.max(1, Math.round(iw / ih));
        const cell = iw / frames;
        // khung đầu = còn, khung cuối = đã cạn; ở giữa (nếu có) là nhịp lung linh
        const alive = Math.max(1, frames - 1);
        const frame = ready || t < 320 ? (alive > 1 ? Math.floor(nowMs / 220 + hash(node.x * 7 + node.y)) % alive : 0) : frames - 1;
        const shake = t < 420 ? Math.round(Math.sin(t / 22) * 2.4 * (1 - t / 420)) : 0;
        if (!art) drawShadow(ctx, x, y, Math.min(30, cell * 0.7), ready ? 0.9 : 0.55);
        if (!ready && frames === 1) ctx.globalAlpha = 0.45;
        ctx.drawImage(img, frame * cell, 0, cell, ih, Math.round(x - cell / 2) + shake, Math.round(y + 3 - ih), cell, ih);
        ctx.globalAlpha = 1;
        if (ready && near < 6.5) {
          // một chấm lấp lánh chạy chậm để mắt bắt được vật khai thác
          const k = (nowMs / 1500 + hash(node.x * 3 + node.y * 5)) % 1;
          if (k < 0.3) {
            const a = Math.sin((k / 0.3) * Math.PI);
            const sx = Math.round(x - 8 + hash(node.x + node.y * 11) * 16), sy = Math.round(y - 10 - hash(node.x * 13) * 10);
            ctx.fillStyle = `rgba(255,252,225,${a.toFixed(2)})`;
            ctx.fillRect(sx - 2, sy, 5, 1); ctx.fillRect(sx, sy - 2, 1, 5);
          }
        }
        if (!ready && near < 2.2 && t > HARVEST_MS) {
          const mins = Math.max(1, Math.ceil((readyAt - wall) / 60_000));
          drawText(ctx, `hồi sau ${mins} phút`, x, y - ih - 2, '#c9c3b4', 10, clamp((2.2 - near) * 2, 0, 0.9));
        }
      },
    });
    if (t < HARVEST_MS && fx) drawables.push({ sortY: node.y + 60, draw: () => drawHarvest(ctx, node, fx.gained, x, y - 12, t, pixelFxReady(`astral-world/${GATHER_FX[node.kind] ?? 'gather-herb'}`)) });
  }
}

/** `textOnly`: hiệu ứng pixelfx đã lo mảnh vụn, chỉ còn chữ phần thưởng. */
function drawHarvest(ctx: CanvasRenderingContext2D, node: ResourceNodeSpec, gained: Record<string, number>, x: number, y: number, t: number, textOnly: boolean): void {
  const chips = CHIP[node.kind] ?? CHIP.stone;
  const u = t / 1000;
  for (let i = 0; i < (textOnly ? 0 : 14); i++) {
    const a = -Math.PI / 2 + (hash(i * 3.1 + node.x) - 0.5) * 2.4;
    const sp = 46 + hash(i * 7.7) * 60;
    const px = x + Math.cos(a) * sp * u;
    const py = y + Math.sin(a) * sp * u + 210 * u * u;
    if (py > y + 18 || u > 0.75) continue;
    const size = 1 + (i % 3);
    ctx.fillStyle = chips[i % chips.length];
    ctx.fillRect(Math.round(px), Math.round(py), size, size);
  }
  const fade = t > HARVEST_MS - 400 ? (HARVEST_MS - t) / 400 : 1;
  const rise = 1 - (1 - Math.min(1, t / 700)) ** 3;
  Object.entries(gained).slice(0, 4).forEach(([id, n], i) => {
    const def = SURVIVAL_RESOURCES_BY_ID[id];
    const color = def?.tier === 'relic' ? '#ffd56a' : def?.tier === 'rare' ? '#9fd8ff' : '#f4efdc';
    drawText(ctx, `+${n} ${def?.nameVi ?? RESOURCE_KINDS[id]?.nodeVi ?? id}`, x, y - 16 - rise * 22 + i * 15, color, 11, fade * Math.min(1, t / 140));
  });
}

// ------------------------------------------------------------------ bia ký

const STONE: Record<Theme, readonly [string, string, string, string]> = {
  meadow: ['#6f7a6c', '#97a48f', '#465046', '#9ff0b8'], snow: ['#8494a8', '#b9c8d8', '#516078', '#a8e6ff'],
  desert: ['#a88a5c', '#d8bd88', '#6e5638', '#ffd98a'], underwater: ['#4f7d86', '#83b4b8', '#2c4f5c', '#7ff0e4'],
  volcano: ['#5a4c4e', '#85716e', '#332a30', '#ff9b5c'], night: ['#594f7c', '#8577ac', '#33294f', '#d9a6ff'],
  aurora: ['#5d7590', '#93b3c8', '#364862', '#9dffd9'],
};
const steles = new Map<Theme, HTMLCanvasElement>();
function steleArt(theme: Theme): HTMLCanvasElement {
  let img = steles.get(theme);
  if (img) return img;
  const [c, g] = makeCanvas(28, 40);
  const f = fillOf(g);
  const [mid, hi, lo, rune] = STONE[theme];
  const dark = '#15121a';
  f(dark, 2, 33, 24, 7); f(lo, 3, 34, 22, 5); f(mid, 3, 34, 22, 2);
  f(dark, 6, 3, 16, 31); f(dark, 8, 1, 12, 3); f(mid, 7, 4, 14, 30); f(mid, 9, 2, 10, 3); f(hi, 8, 4, 3, 28); f(hi, 9, 2, 8, 1); f(lo, 18, 5, 3, 29);
  for (let i = 0; i < 5; i++) f(rune, 11 + (i * 5) % 3, 8 + i * 5, 5 - (i % 2) * 2, 1);
  f(dark, 16, 12, 1, 4); f(dark, 17, 15, 1, 5); // vết nứt
  img = c;
  steles.set(theme, c);
  return img;
}

type LoreLook = 'stone' | 'page' | 'thing' | 'bubble';
const loreArts = new Map<string, HTMLCanvasElement>();
/** Trang giấy, món đồ, bọt nước kể chuyện; bia đá dùng `steleArt`. */
function loreArt(theme: Theme, look: LoreLook): HTMLCanvasElement {
  if (look === 'stone') return steleArt(theme);
  const key = look === 'bubble' ? 'bubble' : `${theme}:${look}`;
  let img = loreArts.get(key);
  if (img) return img;
  const [c, g] = makeCanvas(28, 28);
  const f = fillOf(g);
  const dark = '#15121a', rune = STONE[theme][3];
  if (look === 'page') {
    f(dark, 5, 13, 18, 13); f('#e9d9ae', 6, 14, 16, 11); f('#fff3cf', 6, 14, 16, 2); f('#c9b27c', 6, 23, 16, 2); f('#c9b27c', 19, 14, 3, 3); f(dark, 22, 13, 1, 2);
    for (let i = 0; i < 4; i++) f('#7d6844', 8, 17 + i * 2, 11 - (i * 3) % 5, 1);
  } else if (look === 'thing') {
    // bọc vải buộc dây, hé ra một vệt sáng
    f(dark, 5, 14, 18, 12); f(dark, 8, 11, 12, 4); f('#8a5a3c', 6, 15, 16, 10); f('#b27c52', 7, 15, 6, 3); f('#5f3a28', 6, 22, 16, 3); f('#8a5a3c', 9, 12, 10, 3);
    f('#e8cf8a', 12, 11, 4, 4); f('#e8cf8a', 13, 15, 2, 10); f(rune, 17, 17, 3, 2);
  } else {
    for (const [x, y, w, h] of [[10, 3, 8, 1], [7, 4, 3, 1], [18, 4, 3, 1], [5, 6, 1, 3], [22, 6, 1, 3], [4, 9, 1, 8], [23, 9, 1, 8], [5, 17, 1, 3], [22, 17, 1, 3], [7, 21, 3, 1], [18, 21, 3, 1], [10, 22, 8, 1], [6, 5, 1, 1], [21, 5, 1, 1], [6, 20, 1, 1], [21, 20, 1, 1]] as const) f('#bdf6ff', x, y, w, h);
    f('rgba(140,230,255,.22)', 6, 6, 16, 14); f('#ffffff', 8, 7, 3, 2); f('#ffffff', 7, 9, 1, 2); f('#8fe0f0', 18, 17, 2, 2);
  }
  img = c;
  loreArts.set(key, c);
  return img;
}

export function drawLore(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, rt: OverworldRuntimeState, seen: (id: string) => boolean,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[]): void {
  for (const spot of realm.loreSpots ?? []) {
    const x = spot.x * TILE - camX + 16, y = spot.y * TILE - camY + 28;
    if (x < -40 || y < -10 || x > viewW + 40 || y > viewH + 60) continue;
    const read = seen(spot.loreId);
    const look: LoreLook = EXPEDITION_LORE_BY_ID?.[spot.loreId]?.look ?? 'stone';
    const float = look === 'bubble' ? 8 + Math.round(Math.sin(nowMs / 560 + spot.x) * 3) : 0;
    drawables.push({
      sortY: spot.y + 0.1,
      draw: () => {
        drawShadow(ctx, x + (look === 'stone' ? 2 : 0), y, look === 'stone' ? 28 : 20, float ? 0.5 : 1);
        const art = loreArt(realm.theme, look);
        ctx.drawImage(art, Math.round(x - art.width / 2), Math.round(y + 3 - art.height) - float);
        if (!read) {
          const pulse = 0.5 + 0.5 * Math.sin(nowMs / 620 + spot.x);
          const rgb = RUNE_RGB[realm.theme];
          drawGlow(ctx, x, y - 20, 22, rgb, 0.16 + pulse * 0.2);
          const near = Math.hypot(rt.px - spot.x, rt.py - spot.y) < 5;
          for (let i = 0; i < (near ? 4 : 2); i++) {
            const k = (nowMs / 2100 + i * 0.27 + spot.y * 0.13) % 1;
            ctx.fillStyle = `rgba(${rgb.join()},${((1 - k) * 0.9).toFixed(2)})`;
            ctx.fillRect(Math.round(x - 8 + hash(i + spot.x) * 16), Math.round(y - 12 - k * 34), 2, 2);
          }
        }
      },
    });
  }
}
const RUNE_RGB: Record<Theme, readonly [number, number, number]> = {
  meadow: [140, 240, 180], snow: [160, 225, 255], desert: [255, 214, 130], underwater: [110, 240, 228],
  volcano: [255, 150, 80], night: [214, 160, 255], aurora: [150, 255, 215],
};
export const themeRgb = (theme: Theme) => RUNE_RGB[theme];

// ------------------------------------------------------------------ rương

const CHEST_FX_MS = 2200;
const GOLD = [255, 214, 110] as const;

/** Rương pixel 32×32. `fxT` = ms từ lúc mở (Infinity nếu không có hiệu ứng). */
function drawChest(ctx: CanvasRenderingContext2D, cx: number, cy: number, opened: boolean, fxT: number, nowMs: number): void {
  const f = fillOf(ctx);
  const shake = fxT < 260 ? Math.sin(fxT / 18) * 1.5 : 0; // rung nhẹ trước khi bật nắp
  const x = cx + shake;
  f('#0d0a12aa', cx + 3, cy + 25, 27, 4);
  if (!opened) drawGlow(ctx, cx + 16, cy + 20, 26, GOLD, 0.24 + 0.16 * Math.sin(nowMs / 420));
  const wood = opened ? '#4b3f3a' : '#7a4a26';
  const woodHi = opened ? '#5d514b' : '#a0652f';
  const trim = opened ? '#7d7469' : '#e8b84a';
  const trimHi = opened ? '#958c80' : '#fff0a8';
  f('#1c1210', x + 4, cy + 13, 24, 13);
  f(wood, x + 5, cy + 14, 22, 11);
  f(woodHi, x + 5, cy + 14, 22, 2);
  f(trim, x + 5, cy + 18, 22, 2);
  f(trim, x + 8, cy + 14, 2, 11);
  f(trim, x + 22, cy + 14, 2, 11);
  if (opened) {
    const pop = fxT < CHEST_FX_MS ? Math.max(0, Math.sin(Math.min(1, (fxT - 200) / 260) * Math.PI)) * 6 : 0;
    f('#1c1210', x + 4, cy + 3 - pop, 24, 8);
    f(wood, x + 5, cy + 4 - pop, 22, 6);
    f(trim, x + 5, cy + 8 - pop, 22, 2);
    f('#0b0709', x + 6, cy + 11, 20, 4);
    if (fxT < CHEST_FX_MS && fxT > 200) f(`rgba(255, 226, 130, ${1 - (fxT - 200) / (CHEST_FX_MS - 200)})`, x + 6, cy + 11, 20, 4);
    else f('#2a2024', x + 9, cy + 13, 3, 1);
  } else {
    f('#1c1210', x + 4, cy + 7, 24, 7);
    f(wood, x + 5, cy + 8, 22, 5);
    f(woodHi, x + 6, cy + 8, 20, 1);
    f(trim, x + 8, cy + 8, 2, 6);
    f(trim, x + 22, cy + 8, 2, 6);
    f(trim, x + 14, cy + 11, 4, 5);
    f(trimHi, x + 15, cy + 12, 2, 1);
    const tw = Math.floor(nowMs / 220) % 14;
    if (tw < 3) f('#fffbe0', x + 9 + tw * 6, cy + 8 + (tw % 2) * 7, 1, 1);
    const my = cy - 9 + Math.round(Math.sin(nowMs / 320) * 2); // dấu ✦ báo còn vật phẩm
    f('#3b2508', x + 13, my - 1, 6, 8);
    f('#ffd257', x + 15, my - 2, 2, 10);
    f('#ffd257', x + 12, my + 2, 8, 2);
    f('#fff6c8', x + 15, my + 2, 2, 2);
  }
}

/** Màn bùng nổ khi mở rương: cột sáng, tia quay, vòng sóng, xu văng, chữ phần thưởng. */
function drawChestBurst(ctx: CanvasRenderingContext2D, ox: number, oy: number, t: number, fx: { seal: number; crystal: number }, textOnly: boolean): void {
  if (t < 200) return;
  const u = (t - 200) / (CHEST_FX_MS - 200);
  const fade = u < .75 ? 1 : 1 - (u - .75) / .25;
  if (!textOnly) drawChestLight(ctx, ox, oy, t, u, fade);
  const rise = Math.min(1, u * 2.2);
  const ty = oy - 58 - rise * 30;
  const alpha = fade * Math.min(1, u * 6);
  if (fx.seal > 0) drawText(ctx, `+${fx.seal} Ấn Tinh Tú`, ox, ty, '#ffd66b', 13, alpha);
  if (fx.crystal > 0) drawText(ctx, `+${fx.crystal} Tinh Thể EXP`, ox, ty + 18, '#8fe8ff', 13, alpha);
}

/** Cột sáng, tia quay, xu văng vẽ tay (khi ảnh hiệu ứng chưa nạp). */
function drawChestLight(ctx: CanvasRenderingContext2D, ox: number, oy: number, t: number, u: number, fade: number): void {
  const f = fillOf(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamH = 150 * Math.min(1, u * 5);
  const beamW = 18 * (1 - u * .6);
  const beam = ctx.createLinearGradient(0, oy - beamH, 0, oy);
  beam.addColorStop(0, 'rgba(255, 220, 120, 0)');
  beam.addColorStop(.6, `rgba(255, 214, 100, ${.55 * fade})`);
  beam.addColorStop(1, `rgba(255, 250, 220, ${.9 * fade})`);
  ctx.fillStyle = beam;
  ctx.fillRect(ox - beamW / 2, oy - beamH, beamW, beamH);
  ctx.save();
  ctx.translate(ox, oy - 6);
  ctx.rotate(u * 1.6);
  for (let i = 0; i < 10; i++) {
    ctx.rotate(Math.PI / 5);
    const len = (46 + (i % 3) * 14) * Math.min(1, u * 4);
    ctx.fillStyle = `rgba(255, 205, 90, ${.32 * fade})`;
    ctx.beginPath();
    ctx.moveTo(0, -2); ctx.lineTo(len, -5); ctx.lineTo(len, 5); ctx.lineTo(0, 2);
    ctx.fill();
  }
  ctx.restore();
  const ring = 8 + u * 70;
  ctx.strokeStyle = `rgba(255, 230, 150, ${.6 * (1 - u)})`;
  ctx.lineWidth = 3 * (1 - u) + 1;
  ctx.beginPath();
  ctx.ellipse(ox, oy + 6, ring, ring * .45, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const tt = (t - 200) / 1000;
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i - 7.5) * .16 + Math.sin(i * 12.9) * .08;
    const sp = 95 + (i * 37) % 60;
    const x = ox + Math.cos(a) * sp * tt * 1.3;
    const y = oy - 8 + Math.sin(a) * sp * tt * 1.6 + 260 * tt * tt;
    if (y > oy + 14) continue;
    const crystal = i % 4 === 0;
    const spin = Math.floor(t / 70 + i) % 4;
    const w = crystal ? 3 : spin === 1 || spin === 3 ? 2 : 4;
    f(crystal ? '#7fe3ff' : '#c7861c', x - w / 2, y - 2, w, 4);
    f(crystal ? '#e6fbff' : '#ffe27a', x - w / 2, y - 2, Math.max(1, w - 1), 2);
  }
}

/** Rương ẩn chỉ hiện khi lại gần; từ xa chỉ thấy một đốm lấp lánh thưa. */
export function chestReveal(ch: RealmChestSpec, opened: boolean, dist: number): number {
  return !ch.hidden || opened ? 1 : clamp((3.4 - dist) / 1.2, 0, 1);
}

export function drawChests(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number, drawables: Drawable[]): void {
  for (const ch of realm.chests) {
    const cx = ch.x * TILE - camX, cy = ch.y * TILE - camY;
    if (cx < -96 || cy < -128 || cx > viewW + 64 || cy > viewH + 64) continue;
    const fx = rt.chestFx?.chestId === ch.chestId ? rt.chestFx : undefined;
    const fxT = fx ? nowMs - fx.startMs : Infinity;
    const opened = profile.openedChests.includes(ch.chestId) || fxT < CHEST_FX_MS;
    const dist = Math.hypot(rt.px - ch.x, rt.py - ch.y);
    const show = chestReveal(ch, opened, dist);
    drawables.push({
      sortY: ch.y + .05,
      draw: () => {
        if (show > 0) {
          ctx.globalAlpha = show;
          drawChest(ctx, cx, cy, opened, fxT, nowMs);
          ctx.globalAlpha = 1;
        } else if (dist < 10) {
          const k = (nowMs / 2600 + ch.x * 0.31) % 1;
          if (k < 0.22) {
            const a = Math.sin((k / 0.22) * Math.PI) * 0.9;
            ctx.fillStyle = `rgba(255,240,180,${a.toFixed(2)})`;
            ctx.fillRect(cx + 12, cy + 17, 7, 1); ctx.fillRect(cx + 15, cy + 14, 1, 7);
          }
        }
      },
    });
    if (fx && fxT < CHEST_FX_MS) drawables.push({ sortY: ch.y + 50, draw: () => drawChestBurst(ctx, cx + 16, cy + 18, fxT, fx, pixelFxReady(`astral-world/${ch.hidden ? 'chest-rare' : 'chest-open'}`)) });
  }
}

// ------------------------------------------------------------------ rào Gác Cổng

const groupCache = new WeakMap<object, (readonly (readonly [number, number])[])[]>();
/** Tách ô rào thành các cụm liền nhau. */
export function barrierGroups(tiles: readonly (readonly [number, number])[]): readonly (readonly (readonly [number, number])[])[] {
  const cached = groupCache.get(tiles);
  if (cached) return cached;
  const left = [...tiles];
  const groups: (readonly [number, number])[][] = [];
  while (left.length) {
    const group = [left.pop()!];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) {
        if (Math.abs(left[j][0] - group[i][0]) + Math.abs(left[j][1] - group[i][1]) === 1) group.push(...left.splice(j, 1));
      }
    }
    groups.push(group);
  }
  groupCache.set(tiles, groups);
  return groups;
}

/** Màn ánh sáng phong ấn, theo đúng chiều rào (dọc hoặc ngang). */
export function drawBarrier(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], theme: Theme, camX: number, camY: number,
  viewW: number, viewH: number, nowMs: number, drawables: Drawable[]): void {
  if (!tiles.length) return;
  const xs = tiles.map((t) => t[0]), ys = tiles.map((t) => t[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const px = x0 * TILE - camX, py = y0 * TILE - camY;
  const w = (x1 - x0 + 1) * TILE, h = (y1 - y0 + 1) * TILE;
  if (px > viewW + 40 || py > viewH + 60 || px + w < -40 || py + h < -60) return;
  const rgb = themeRgb(theme);
  const horizontal = x1 - x0 >= y1 - y0;
  const post = (x: number, y: number) => {
    const f = fillOf(ctx);
    f('#100c16', x - 5, y - 26, 10, 30); f('#3d3648', x - 4, y - 25, 8, 28); f('#5d5470', x - 4, y - 25, 3, 28);
    f(`rgb(${rgb.join()})`, x - 1, y - 20, 2, 10); f('#100c16', x - 7, y + 2, 14, 4); f('#4b4258', x - 6, y + 2, 12, 2);
    drawGlow(ctx, x, y - 16, 16, rgb, 0.3 + 0.12 * Math.sin(nowMs / 700));
  };
  const slab = (x: number, y: number, length: number, tall: number, along: 'x' | 'y') => {
    for (let i = 0; i < length; i += 4) {
      const wave = Math.sin(nowMs / 480 + i * 0.16) * 0.5 + 0.5;
      const tallNow = Math.round(tall * (0.72 + wave * 0.28));
      const bx = along === 'x' ? x + i : x, by = along === 'x' ? y : y + i;
      ctx.fillStyle = `rgba(${rgb.join()},${(0.16 + wave * 0.1).toFixed(2)})`;
      ctx.fillRect(Math.round(bx), Math.round(by - tallNow), along === 'x' ? 4 : 6, along === 'x' ? tallNow : 4);
      if (along === 'y') ctx.fillRect(Math.round(bx), Math.round(by - tallNow), 6, 1);
      ctx.fillStyle = `rgba(255,255,255,${(0.25 + wave * 0.3).toFixed(2)})`;
      ctx.fillRect(Math.round(bx), Math.round(by - 2), along === 'x' ? 4 : 2, along === 'x' ? 1 : 3);
    }
  };
  if (horizontal) {
    const y = py + h / 2 + 8;
    drawables.push({ sortY: y0 + 0.3, draw: () => {
      slab(px, y, w, 30, 'x');
      post(px + 2, y); post(px + w - 2, y);
      for (let i = 0; i < tiles.length; i++) rune(ctx, px + i * TILE + 16, y - 15 + Math.round(Math.sin(nowMs / 620 + i) * 2), rgb, nowMs + i * 400);
    } });
  } else {
    const x = px + w / 2;
    drawables.push({ sortY: y0 - 0.3, draw: () => { post(x, py + 4); slab(x - 3, py + 8, h - 12, 14, 'y'); } });
    drawables.push({ sortY: y1 + 0.4, draw: () => {
      post(x, py + h - 2);
      for (let i = 0; i < tiles.length; i++) rune(ctx, x, py + i * TILE + 12 + Math.round(Math.sin(nowMs / 620 + i) * 2), rgb, nowMs + i * 400);
    } });
  }
}

function rune(ctx: CanvasRenderingContext2D, x: number, y: number, rgb: readonly number[], t: number): void {
  const a = 0.6 + 0.3 * Math.sin(t / 520);
  ctx.fillStyle = `rgba(${rgb.join()},${a.toFixed(2)})`;
  const cx = Math.round(x), cy = Math.round(y);
  for (const [dx, dy] of [[0, -5], [1, -4], [2, -3], [3, -2], [4, -1], [5, 0], [4, 1], [3, 2], [2, 3], [1, 4], [0, 5], [-1, 4], [-2, 3], [-3, 2], [-4, 1], [-5, 0], [-4, -1], [-3, -2], [-2, -3], [-1, -4]]) {
    ctx.fillRect(cx + dx, cy + dy, 1, 1);
  }
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
}

// ------------------------------------------------------------------ thang, dây, mấu bám

export function drawCrossing(ctx: CanvasRenderingContext2D, link: Crossing, camX: number, camY: number): void {
  const start = { x: link.from.x * TILE - camX + 16, y: link.from.y * TILE - camY + 16 };
  const end = { x: link.to.x * TILE - camX + 16, y: link.to.y * TILE - camY + 16 };
  const { color, icon } = CROSSING_STYLE[link.kind];
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const nx = -dy / length, ny = dx / length;
  const line = (ax: number, ay: number, bx: number, by: number, width: number, tint: string) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = tint;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  };
  if (link.kind === 'ladder') {
    for (const side of [-1, 1]) {
      line(start.x + nx * 9 * side, start.y + ny * 9 * side, end.x + nx * 9 * side, end.y + ny * 9 * side, 7, '#2a1d1b');
      line(start.x + nx * 9 * side, start.y + ny * 9 * side, end.x + nx * 9 * side, end.y + ny * 9 * side, 3, color);
    }
    for (let distance = 10; distance < length - 4; distance += 13) {
      const x = start.x + dx * distance / length, y = start.y + dy * distance / length;
      line(x - nx * 8, y - ny * 8, x + nx * 8, y + ny * 8, 3, '#c28955');
    }
  } else if (link.kind === 'rope') {
    for (const pass of [{ width: 6, color: '#1d2722' }, { width: 2, color }]) {
      ctx.lineWidth = pass.width; ctx.strokeStyle = pass.color;
      ctx.beginPath(); ctx.moveTo(start.x, start.y - 12);
      ctx.quadraticCurveTo((start.x + end.x) / 2, (start.y + end.y) / 2 + 14, end.x, end.y - 12);
      ctx.stroke();
    }
    for (const p of [start, end]) {
      ctx.fillStyle = '#342920'; ctx.fillRect(p.x - 5, p.y - 10, 10, 15);
      ctx.fillStyle = color; ctx.fillRect(p.x - 4, p.y - 11, 8, 3);
    }
  } else {
    [start, end].forEach((p, i) => {
      const face = i === 0 ? 1 : -1;
      for (let j = -1; j <= 1; j += 1) {
        const x = p.x + dx / length * face * 10 + nx * j * 8, y = p.y + dy / length * face * 10 + ny * j * 8;
        ctx.fillStyle = '#142b39'; ctx.fillRect(x - 4, y - 4, 9, 8);
        ctx.fillStyle = color; ctx.fillRect(x - 3, y - 3, 7, 3);
      }
    });
  }
  for (const p of [start, end]) {
    ctx.fillStyle = '#17161e';
    ctx.fillRect(p.x - 8, p.y + 1, 16, 16);
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.strokeRect(p.x - 7.5, p.y + 1.5, 15, 15);
    drawText(ctx, icon, p.x, p.y + 9, color, 10);
  }
}

// ------------------------------------------------------------------ vòng nhìn của quái tinh anh đi tuần

/**
 * Vùng phát hiện của đàn tinh anh đang tuần tra, vẽ trên mặt đất: hình nón phía trước và vòng nghe nhỏ quanh mình.
 * Đúng bằng tầm phát hiện thật lúc này: chạy thì nón dài ra, đứng yên hay nấp trong cỏ cao thì ngắn lại, tường chắn thì nón bị cắt.
 */
export function drawPatrolSight(ctx: CanvasRenderingContext2D, realm: RealmMapSpec, profile: ExpeditionProfile, rt: OverworldRuntimeState, tmj: TiledTmjMap,
  camX: number, camY: number, viewW: number, viewH: number, nowMs: number): void {
  const sim = simOf(rt);
  const opened = openKeys(profile);
  const ahead = packSightReach(sim.gait, sim.hiddenByGrass, true), behind = packSightReach(sim.gait, sim.hiddenByGrass, false);
  const SUB = 4, px = TILE / SUB;
  for (const pack of wildPacksOf(realm)) {
    if (!pack.elite || !isEncounterPresent(profile, pack.wildId) || !patrolRouteOf(tmj, realm, pack)) continue;
    const s = sim.packs.get(pack.wildId);
    if (!s || s.mode === 'flee' || s.mode === 'rest' || s.mode === 'return') continue;
    const cx = s.x * TILE - camX + 16, cy = s.y * TILE - camY + 16;
    if (cx < -ahead * TILE || cy < -ahead * TILE || cx > viewW + ahead * TILE || cy > viewH + ahead * TILE) continue;
    const hunting = s.mode !== 'roam';
    const rgb = hunting ? '255,92,72' : '255,236,170';
    const look = dirVector(s.dir);
    const R = Math.ceil(ahead);
    const visible = new Map<number, boolean>();
    const sees = (tx: number, ty: number) => {
      const key = ty * 4096 + tx;
      let v = visible.get(key);
      if (v === undefined) visible.set(key, v = lineOpen(tmj, realm, opened, s, { x: tx, y: ty }));
      return v;
    };
    const breathe = reducedMotion() ? 0 : 0.03 * Math.sin(nowMs / 700 + s.seed * 6);
    for (let ty = Math.round(s.y) - R; ty <= Math.round(s.y) + R; ty++) {
      for (let tx = Math.round(s.x) - R; tx <= Math.round(s.x) + R; tx++) {
        let tileSeen: boolean | undefined;
        for (let j = 0; j < SUB; j++) {
          for (let i = 0; i < SUB; i++) {
            const ux = tx - 0.5 + (i + 0.5) / SUB - s.x, uy = ty - 0.5 + (j + 0.5) / SUB - s.y;
            const d = Math.hypot(ux, uy);
            const front = d < 0.01 || (ux * look.x + uy * look.y) / d > PACK_SIGHT.cone;
            const reach = front ? ahead : behind;
            if (d > reach) continue;
            tileSeen ??= sees(tx, ty);
            if (!tileSeen) continue;
            const edge = d > reach - 0.3;
            // mép mờ dần theo ô Bayer cho hợp kiểu pixel
            const fade = clamp(1 - d / reach, 0, 1);
            const gx = Math.round((tx - 0.5) * TILE - camX + 16) + i * px, gy = Math.round((ty - 0.5) * TILE - camY + 16) + j * px;
            if (!edge && BAYER4[((gy / px) & 3) * 4 + ((gx / px) & 3)] / 16 > 0.35 + fade * 0.65) continue;
            ctx.fillStyle = `rgba(${rgb},${(edge ? 0.34 : (front ? 0.13 : 0.08) + fade * 0.08 + breathe).toFixed(3)})`;
            ctx.fillRect(gx, gy, px, px);
          }
        }
      }
    }
  }
}

// ------------------------------------------------------------------ dấu của đàn quái đặc biệt (đợt 014)

/** Quái hiếm (thỏ vàng…): loài có thưởng thêm khi hạ (`RARE_MONSTER_BONUS`). */
export function isRareMonster(monsterId: string): boolean {
  return Object.prototype.hasOwnProperty.call(RARE_MONSTER_BONUS, monsterId);
}

export interface PackBadge {
  leadId: string;
  /** tính chất của con đầu đàn: của loài, cộng một tính chất nếu là đàn tinh anh */
  traits: MonsterTraitId[];
  /** id biến thể hiếm có trong đàn (trống nếu không có) */
  rareId?: string;
  /** chữ hiện khi lại gần */
  labelVi: string;
  color: string;
}

/** Đàn có con đầu đàn mang tính chất hoặc có biến thể hiếm thì có dấu; đàn thường thì undefined. Quán Quân có bảng riêng nên bỏ qua. */
export function packBadgeOf(pack: WildPackSpec): PackBadge | undefined {
  const leadId = pack.monsterIds[0];
  if (!leadId || pack.championUnitIds) return undefined;
  const traits = [...new Set((wildPackTraits(pack)[0] ?? []).filter(isMonsterTraitId))];
  const rareId = pack.monsterIds.find(isRareMonster);
  if (!traits.length && !rareId) return undefined;
  const parts: string[] = [];
  if (rareId) parts.push(`${EXPEDITION_MONSTERS_BY_ID[rareId]?.nameVi ?? rareId} hiếm`);
  if (traits.length) parts.push(`${EXPEDITION_MONSTERS_BY_ID[leadId]?.nameVi ?? leadId}: ${traits.map((t) => MONSTER_TRAITS[t].nameVi).join(', ')}`);
  return { leadId, traits, ...(rareId ? { rareId } : {}), labelVi: parts.join(' · '), color: rareId ? '#ffd45e' : TRAIT_COLORS[traits[0]] };
}

/** Ở gần hơn chừng này ô thì hiện chữ. */
export const PACK_LABEL_NEAR = 5;

/**
 * Dấu nhỏ chéo trên đầu con đầu đàn (không đè dấu "!" / "?" ở giữa): icon tính chất, sao vàng nếu có biến thể hiếm.
 * Lại gần thì hiện thêm tên và tính chất. `x, y` là chân con đầu đàn trên màn hình, `near` là khoảng cách tới người chơi (ô).
 */
export function drawPackBadge(ctx: CanvasRenderingContext2D, badge: PackBadge, x: number, y: number, near: number, nowMs: number): void {
  const bx = Math.round(x + 13), by = Math.round(y - 50);
  const still = reducedMotion();
  const bob = still ? 0 : Math.round(Math.sin(nowMs / 520) * 1);
  const f = fillOf(ctx);
  let cx = bx;
  if (badge.rareId) {
    // sao vàng 4 cánh, nhấp nháy nhẹ
    const tw = still ? 1 : 0.75 + 0.25 * Math.sin(nowMs / 260);
    const before = ctx.globalAlpha;
    f('#2a1a06', cx - 5, by - 5 + bob, 11, 11);
    ctx.globalAlpha = before * tw;
    f('#ffd45e', cx - 1, by - 4 + bob, 3, 9);
    f('#ffd45e', cx - 4, by - 1 + bob, 9, 3);
    f('#fff6c8', cx, by + bob, 1, 1);
    ctx.globalAlpha = before;
    cx += 13;
  }
  const atlas = traitAtlasNow();
  const sheet = atlas ? lazyImage(TRAIT_ICON_ATLAS) : undefined;
  for (const t of badge.traits.slice(0, 2)) {
    const icon = traitIconOf(t, atlas);
    if (icon.kind === 'atlas' && sheet && atlas) {
      // icon 64 px thu về 16 px: bật làm mịn khi thu nhỏ cho khỏi vỡ nét
      const prev = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sheet, icon.col * atlas.cell, icon.row * atlas.cell, atlas.cell, atlas.cell, cx - 8, by - 8 + bob, 16, 16);
      ctx.imageSmoothingEnabled = prev;
    } else {
      f('#0c0910', cx - 6, by - 6 + bob, 13, 13);
      f(TRAIT_COLORS[t], cx - 5, by - 5 + bob, 11, 11);
      drawText(ctx, icon.kind === 'text' ? icon.text.slice(0, 1) : '?', cx, by + bob, '#0c0910', 9);
    }
    cx += 17;
  }
  if (near < PACK_LABEL_NEAR) drawText(ctx, badge.labelVi, x, y - 72, badge.color, 10, clamp((PACK_LABEL_NEAR - near) / 1.5, 0, 1));
}
