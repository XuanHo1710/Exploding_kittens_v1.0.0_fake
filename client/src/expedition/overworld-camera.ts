/**
 * Camera: bám theo người dẫn đầu, nhìn trước hướng đi, chuyển động êm, dừng ở mép bản đồ.
 * Thêm thu phóng nhẹ: ở chỗ trống trải hoặc điểm ngắm cảnh (`vista` trong lớp `landmarks`) thì kéo ra xa một chút.
 * Phần toán (đích thu phóng, độ trống trải, cỡ khung nhìn) tách thành hàm thuần để test chạy được không cần trình duyệt.
 */

import { TILE, clamp, ease, lerp, reducedMotion, type OverworldRuntimeState, type OverworldSim, type Point } from './overworld-core';
import type { TiledTmjMap } from './store';

const LOOK_WALK = 34;
const LOOK_RUN = 74;
/** tốc độ đi bộ và chạy (ô/giây), để nhìn trước tăng dần theo tốc độ thay vì nhảy bậc */
const WALK = 5.2, RUN = 8.4;

export interface Camera { x: number; y: number }

/** Nhìn trước bao xa (px) theo tốc độ: đứng yên 0, đi bộ ~34, chạy ~74. */
export function lookAhead(speed: number): number {
  if (!(speed > 0.6)) return 0;
  if (speed <= WALK) return LOOK_WALK * clamp((speed - 0.6) / (WALK - 0.6), 0.55, 1);
  return lerp(LOOK_WALK, LOOK_RUN, clamp((speed - WALK) / (RUN - WALK), 0, 1));
}

/** Vận tốc riêng của độ lệch camera (lò xo tắt dần), giữ ngoài kiểu OverworldSim. */
const springs = new WeakMap<OverworldSim, { vx: number; vy: number }>();

/**
 * Lò xo tắt dần tới hạn: đi tới đích mượt, không vọt qua, không giật khi đích đổi đột ngột.
 * `omega` càng lớn càng bám nhanh. Trả về [vị trí mới, vận tốc mới].
 */
export function springStep(pos: number, vel: number, target: number, omega: number, dt: number): [number, number] {
  if (!(dt > 0)) return [pos, vel];
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const diff = pos - target;
  const temp = (vel + omega * diff) * dt;
  const nextVel = (vel - omega * temp) * decay;
  const nextPos = target + (diff + temp) * decay;
  return [nextPos, nextVel];
}

/** Bao xa được nhìn vượt mép bắc của bản đồ có chân trời (xem `horizonOf`). */
const HORIZON_SHARE = 0.32;

/** `focus` = điểm thế giới (px) kéo nhẹ camera về phía nó, ví dụ Trùm ở bàn thờ. `hold` = đưa hẳn điểm đó vào giữa phần khung còn trống (cột hướng dẫn câu đố nằm bên phải, màn hình dọc thì nằm dưới). */
export function stepCamera(sim: OverworldSim, rt: OverworldRuntimeState, dt: number, viewW: number, viewH: number, worldW: number, worldH: number, focus?: Point, hold = false, horizon = 0): Camera {
  // tính theo vị trí đã làm tròn của nhân vật để cảnh và nhân vật không rung lệch nhau 1 px
  const cx = Math.round(rt.px * TILE) + 16, cy = Math.round(rt.py * TILE) + 6;
  const cam = sim.cam;
  const speed = Math.hypot(sim.vx, sim.vy);
  const calm = reducedMotion();
  let tx = 0, ty = 0;
  if (!calm && speed > 0.6) {
    const reach = lookAhead(speed);
    tx = (sim.vx / speed) * reach;
    ty = (sim.vy / speed) * reach * 0.72;
  }
  let pull = false;
  if (focus && hold) {
    tx = focus.x - cx + (viewW > viewH ? Math.round(viewW * 0.16) : 0);
    ty = focus.y - cy + (viewW > viewH ? 0 : Math.round(viewH * 0.2));
    pull = true;
  } else if (focus) {
    const dx = focus.x - cx, dy = focus.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < 250) {
      const k = 0.36 * (1 - (d / 250) ** 2);
      tx = tx * 0.5 + dx * k; ty = ty * 0.5 + dy * k;
      pull = true;
    }
  }
  let spring = springs.get(sim);
  if (!spring) { spring = { vx: 0, vy: 0 }; springs.set(sim, spring); }
  if (!cam.ready) { cam.ox = pull ? tx : 0; cam.oy = pull ? ty : 0; cam.ready = true; spring.vx = 0; spring.vy = 0; }
  // bàn câu đố sát mép bản đồ: cho camera nhìn vượt mép, đóng bàn thì về dần
  cam.loose = calm ? Number(hold) : (cam.loose ?? 0) + (Number(hold) - (cam.loose ?? 0)) * ease(5, dt);
  if (cam.loose < 0.004) cam.loose = 0;
  const overX = Math.round(viewW * 0.5 * cam.loose), overY = Math.round(viewH * 0.4 * cam.loose);
  if (calm) {
    // giảm chuyển động: không lò xo, chỉ tiến dần
    const k = ease(speed > 0.6 || pull ? 2.3 : 1.25, dt);
    cam.ox += (tx - cam.ox) * k;
    cam.oy += (ty - cam.oy) * k;
  } else {
    const omega = speed > 0.6 || pull ? 3.4 : 2.6;
    [cam.ox, spring.vx] = springStep(cam.ox, spring.vx, tx, omega, dt);
    [cam.oy, spring.vy] = springStep(cam.oy, spring.vy, ty, omega, dt);
  }
  const x = cx - Math.round(viewW / 2) + Math.round(cam.ox), y = cy - Math.round(viewH / 2) + Math.round(cam.oy);
  // mép bắc có chân trời: đứng gần mép thì được nhìn thêm ra bầu trời phía xa
  const top = Math.max(overY, Math.round(viewH * HORIZON_SHARE * clamp(horizon, 0, 1)));
  return {
    x: worldW <= viewW ? Math.round((worldW - viewW) / 2) : clamp(x, -overX, worldW - viewW + overX),
    y: worldH <= viewH ? Math.round((worldH - viewH) / 2) : clamp(y, top > 0 ? -top : 0, worldH - viewH + overY),
  };
}

// ------------------------------------------------------------------ thu phóng

/** Kéo ra xa nhất được phép (0,8 = thấy rộng hơn 25%). */
export const ZOOM_MIN = 0.8;
/** Chỗ trống trải: kéo ra nhẹ thế này. */
const ZOOM_OPEN = 0.93;
/** Gần Trùm chưa hạ: kéo ra một chút cho thấy cả bàn thờ. */
const ZOOM_BOSS = 0.92;

export interface Vista { x: number; y: number; w: number; h: number; zoom: number; radius: number }

const prop = (o: { properties?: { name: string; value: unknown }[] }, name: string): unknown => o.properties?.find((p) => p.name === name)?.value;

const vistaCache = new WeakMap<TiledTmjMap, Vista[]>();
/**
 * Điểm ngắm cảnh trong lớp `landmarks`: object `type` (hoặc `class`) = `vista`, thuộc tính `zoom` từ 0,8 tới 0,9.
 * Hình chữ nhật: đứng trong là đủ. Điểm: tính theo `radius` (ô, mặc định 7).
 */
export function vistasOf(tmj: TiledTmjMap): readonly Vista[] {
  let list = vistaCache.get(tmj);
  if (list) return list;
  list = [];
  for (const layer of tmj.layers) {
    if (layer.name !== 'landmarks' || !layer.objects) continue;
    for (const o of layer.objects as (typeof layer.objects[number] & { class?: string })[]) {
      if (o.type !== 'vista' && o.class !== 'vista') continue;
      const raw = Number(prop(o, 'zoom'));
      const zoom = clamp(Number.isFinite(raw) && raw > 0 ? raw : 0.86, ZOOM_MIN, 0.9);
      const r = Number(prop(o, 'radius'));
      if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      list.push({ x: o.x, y: o.y, w: Math.max(0, o.width ?? 0), h: Math.max(0, o.height ?? 0), zoom, radius: (Number.isFinite(r) && r > 0 ? r : 7) * TILE });
    }
  }
  vistaCache.set(tmj, list);
  return list;
}

/** Điểm ngắm cảnh gần nhất và độ "vào hẳn" (0..1, mép mềm 3 ô). `px`,`py` là px thế giới. */
export function vistaAt(tmj: TiledTmjMap, px: number, py: number): { zoom: number; weight: number } | undefined {
  let best: { zoom: number; weight: number } | undefined;
  const feather = 3 * TILE;
  for (const v of vistasOf(tmj)) {
    let weight: number;
    if (v.w > 0 && v.h > 0) {
      // trong hình chữ nhật là vào hẳn; ra ngoài thì nhạt dần trong 3 ô
      const dx = Math.max(v.x - px, 0, px - (v.x + v.w)), dy = Math.max(v.y - py, 0, py - (v.y + v.h));
      weight = clamp(1 - Math.hypot(dx, dy) / feather, 0, 1);
    } else {
      weight = clamp((v.radius + feather - Math.hypot(px - v.x, py - v.y)) / feather, 0, 1);
    }
    if (weight > 0 && (!best || weight > best.weight)) best = { zoom: v.zoom, weight };
  }
  return best;
}

/** Ô nhìn xuyên được (đất, cỏ, đường, nước): dùng để đo độ trống trải. */
const OPEN_GID = new Set([1, 2, 3, 5, 6, 8]);
const RING = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)] as const);

/** Độ trống trải quanh một ô (0..1): lấy mẫu 48 điểm trên ba vòng 4, 7 và 10 ô. Chỉ 48 lần đọc ô. */
export function opennessAt(tmj: TiledTmjMap, tx: number, ty: number): number {
  const grid = tmj.layers[0]?.data;
  if (!grid) return 0;
  let open = 0, total = 0;
  for (const r of [4, 7, 10]) {
    for (const [cx, cy] of RING) {
      const x = Math.round(tx + cx * r), y = Math.round(ty + cy * r * 0.8);
      total++;
      if (x < 0 || y < 0 || x >= tmj.width || y >= tmj.height) continue;
      if (OPEN_GID.has(grid[y * tmj.width + x])) open++;
    }
  }
  return open / total;
}

export interface ZoomInput {
  /** điểm ngắm cảnh đang đứng (nếu có) */
  vista?: { zoom: number; weight: number };
  /** 0..1 */
  openness: number;
  /** đang gần Trùm chưa hạ */
  boss?: boolean;
  /** bàn câu đố đang mở */
  hold?: boolean;
  dungeon?: boolean;
  reduced?: boolean;
}

/** Đích thu phóng: 1 = bình thường, nhỏ hơn = kéo ra xa. Luôn trong [ZOOM_MIN, 1]. */
export function zoomTarget(i: ZoomInput): number {
  if (i.hold || i.reduced || i.dungeon) return 1;
  let z = 1;
  // trống trải từ 60% trở lên mới kéo ra, đủ 90% thì kéo hết mức "trống trải"
  const open = clamp((i.openness - 0.6) / 0.3, 0, 1);
  z = Math.min(z, lerp(1, ZOOM_OPEN, open));
  if (i.boss) z = Math.min(z, ZOOM_BOSS);
  if (i.vista && i.vista.weight > 0) z = Math.min(z, lerp(1, clamp(i.vista.zoom, ZOOM_MIN, 0.9), clamp(i.vista.weight, 0, 1)));
  return clamp(z, ZOOM_MIN, 1);
}

/** Tiến dần tới đích thu phóng, chậm và đều (khoảng 1,5 giây), bước mỗi khung có giới hạn. */
export function stepZoom(current: number, target: number, dt: number): number {
  if (!Number.isFinite(current)) return target;
  const next = current + (target - current) * ease(1.8, dt);
  const limit = 0.2 * Math.max(0, dt); // tối đa 0,2 mỗi giây
  const moved = clamp(next - current, -limit, limit);
  const out = current + moved;
  return Math.abs(target - out) < 0.0015 ? target : out;
}

interface ZoomState { zoom: number; open: number; tile: number; at: number }
const zooms = new WeakMap<OverworldSim, ZoomState>();

/** Thu phóng của khung này. Độ trống trải chỉ đo lại khi người dẫn đầu sang ô khác. */
export function cameraZoom(sim: OverworldSim, rt: OverworldRuntimeState, tmj: TiledTmjMap, dt: number, opts: { boss?: boolean; hold?: boolean; dungeon?: boolean }): number {
  let s = zooms.get(sim);
  if (!s) { s = { zoom: 1, open: 0, tile: -1, at: 0 }; zooms.set(sim, s); }
  const tx = Math.round(rt.px), ty = Math.round(rt.py);
  const tile = ty * tmj.width + tx;
  if (tile !== s.tile) { s.tile = tile; s.open = opennessAt(tmj, tx, ty); }
  const target = zoomTarget({
    vista: vistaAt(tmj, rt.px * TILE + 16, rt.py * TILE + 16), openness: s.open, boss: opts.boss, hold: opts.hold, dungeon: opts.dungeon, reduced: reducedMotion(),
  });
  // giảm chuyển động hoặc bàn câu đố: đổi ngay, không trượt
  s.zoom = reducedMotion() || opts.hold ? target : stepZoom(s.zoom, target, dt);
  return s.zoom;
}

/** Quên thu phóng (vào bản đồ mới thì bắt đầu ở 1). */
export function resetZoom(sim: OverworldSim): void { zooms.delete(sim); }

// ------------------------------------------------------------------ cỡ khung nhìn

/**
 * Chọn tỉ lệ phóng sao cho mỗi px game thành số nguyên px màn hình (2×, 3×…); màn nhỏ dùng 1,5×.
 * `zoom` < 1 thì khung nhìn rộng hơn theo tỉ lệ đó. Kết quả luôn là số chẵn.
 */
export function fitViewSize(screenW: number, screenH: number, zoom = 1, fallbackW = 1088, fallbackH = 608): { w: number; h: number; scale: number } {
  if (!(screenW > 200 && screenH > 150)) return { w: fallbackW, h: fallbackH, scale: 1 };
  let best = { cost: Infinity, scale: 1 };
  for (const scale of [1, 1.5, 2, 3, 4, 5, 6]) {
    const cost = Math.abs(Math.log(screenH / scale / 500)) + (Number.isInteger(scale) ? 0 : 0.12);
    if (cost < best.cost) best = { cost, scale };
  }
  const z = clamp(Number.isFinite(zoom) ? zoom : 1, ZOOM_MIN, 1);
  let w = clamp(Math.ceil(screenW / best.scale / z), 320, 1600);
  let h = clamp(Math.ceil(screenH / best.scale / z), 240, 900);
  w += w % 2;
  h += h % 2;
  return { w, h, scale: best.scale };
}

// ------------------------------------------------------------------ chân trời

const horizonCache = new WeakMap<TiledTmjMap, boolean>();
/**
 * Bản đồ có thuộc tính `horizon` = `north` (hoặc `true`): mép bắc nhìn ra trời xa.
 * Trả về 0..1: đứng càng gần mép bắc (trong 9 ô) thì camera càng được nhìn vượt mép, thấy cảnh xa.
 */
export function horizonOf(tmj: TiledTmjMap, py: number): number {
  let on = horizonCache.get(tmj);
  if (on === undefined) {
    const raw = (tmj as TiledTmjMap & { properties?: { name: string; value: unknown }[] }).properties?.find((p) => p.name === 'horizon')?.value;
    on = raw === true || (typeof raw === 'string' && /^(north|n|true|bắc)$/i.test(raw.trim()));
    horizonCache.set(tmj, on);
  }
  if (!on) return 0;
  return clamp(1 - (py - 2) / 9, 0, 1);
}
