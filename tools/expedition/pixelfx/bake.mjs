#!/usr/bin/env node
// Nướng hiệu ứng pixelfx thành ảnh cho game Astral Expedition.
// Máy nướng của dự án, dựng trên pixelfx (MIT, Copyright (c) 2026 Patch; Copyright (c) 2026 Hugo Duprez).
//
//   node tools/expedition/pixelfx/bake.mjs fire/meteor fire/meteor@frost astral-heroes/ten
//   node tools/expedition/pixelfx/bake.mjs --recipe agent2            (recipes/agent2.json)
//   node tools/expedition/pixelfx/bake.mjs --recipe agent2 --only ten (chỉ id có chữ "ten")
//   node tools/expedition/pixelfx/bake.mjs --look fire/meteor@astral  (thêm ảnh liền khung ở server/tmp/pixelfx-look/)
//   node tools/expedition/pixelfx/bake.mjs --look-only fire/meteor    (chỉ ảnh liền khung, không ghi vào game)
//
// Cờ: --jobs 2  số tiến trình · --force  nướng cả thứ không đổi · --no-manifest  không ghi manifest.json
//
// Mỗi hiệu ứng ra một PNG 8 bit: nửa trên là phần màu (đã cắt sát từng khung), nửa dưới là ánh sáng cộng thêm ở nửa độ phân giải.
// Toạ độ từng khung nằm ở vfx/pixelfx/index.json.

import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, rmSync, renameSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { loadEffect, isScreen, canvas, FX_DIR } from "./tools/lib/fxlib.mjs";
import { createFx, stockActor, hex, createHdFrame, clearHdFrame, roundCorners } from "./src/core/index.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const BUNDLE = join(REPO, "database-astral-expedition");
const OUT = join(BUNDLE, "vfx", "pixelfx");
const INDEX = join(OUT, "index.json");
const LOOK = join(REPO, "server", "tmp", "pixelfx-look");
const VERSION = 4;

// ---------------------------------------------------------------- biến thể màu
/** Thang màu 6 nguyên tố (tối → sáng). Biến thể ánh xạ màu rực theo độ sáng; màu xám (khói, đá) giữ gần nguyên. */
export const ELEMENTS = {
  verdant: ["#07160c", "#0f3a1c", "#1c6b2c", "#35a63e", "#72d24c", "#b6f26c", "#eaffbe", "#ffffff"],
  frost: ["#0a1230", "#14295c", "#1f4f94", "#2f86d4", "#5cbcf0", "#a0e2ff", "#dcf6ff", "#ffffff"],
  solar: ["#241304", "#6a3306", "#b4640c", "#ee9f1c", "#ffd048", "#ffea92", "#fffbe0", "#ffffff"],
  tide: ["#03122a", "#07335a", "#0a6488", "#1299b0", "#3acfd2", "#88f2e6", "#d6fff8", "#ffffff"],
  pyre: ["#1c0708", "#560e10", "#a41e14", "#e6461a", "#ff7c28", "#ffb84a", "#ffe9a0", "#fffbe8"],
  astral: ["#10061f", "#2c0f5c", "#5621a4", "#8842e6", "#b676ff", "#deaeff", "#f7e2ff", "#ffffff"],
};
const ALIAS = { Verdant: "verdant", Frost: "frost", Solar: "solar", Tide: "tide", Pyre: "pyre", Astral: "astral" };
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function mapper(list) {
  const R = list.map(hex).map((c) => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255]);
  const lumOf = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  const keys = R.map(lumOf);
  const atL = (l) => {
    let i = 0;
    while (i < keys.length - 2 && l > keys[i + 1]) i++;
    const u = clamp((l - keys[i]) / Math.max(1e-4, keys[i + 1] - keys[i]));
    return [0, 1, 2].map((k) => R[i][k] + (R[i + 1][k] - R[i][k]) * u);
  };
  const hot = R[4], hm = Math.max(...hot);
  const memo = new Map();
  return {
    color(c) {
      const known = memo.get(c);
      if (known !== undefined) return known;
      const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const k = step(14, 60, mx - mn);
      let out = c;
      if (k > 0) {
        // độ sáng pha giữa độ sáng mắt thấy và kênh mạnh nhất, để đỏ sẫm không hoá đen
        const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255 * 0.6 + (mx / 255) * 0.4 * (0.55 + 0.45 * (mn / 255));
        const m = atL(clamp(l));
        out = ((c >>> 24) << 24) | (Math.round(b + (m[2] - b) * k) << 16) | (Math.round(g + (m[1] - g) * k) << 8) | Math.round(r + (m[0] - r) * k);
        out >>>= 0;
      }
      memo.set(c, out);
      return out;
    },
    light(L, i) {
      const r = L[i], g = L[i + 1], b = L[i + 2], mx = Math.max(r, g, b);
      if (mx <= 0) return;
      const mn = Math.min(r, g, b), sat = (mx - mn) / mx, k = step(0.08, 0.4, sat);
      L[i] = r + ((hot[0] / hm) * mx - r) * k; L[i + 1] = g + ((hot[1] / hm) * mx - g) * k; L[i + 2] = b + ((hot[2] / hm) * mx - b) * k;
    },
  };
}

// ---------------------------------------------------------------- dựng khung
/**
 * Đoạn cần nhiều khung nhất [từ, đến] (giây): `spec.focus`, rồi `meta.focus`, rồi quanh `meta.hit`.
 * Chỉ nhóm astral-* dùng `meta.hit`, để hiệu ứng gốc giữ nguyên cách nướng cũ.
 */
function focusOf(id, meta, spec) {
  if (meta.loop) return null;
  const f = spec.focus ?? meta.focus;
  if (Array.isArray(f) && f.length === 2 && f[1] > f[0]) return f;
  return id.startsWith("astral-") && meta.hit > 0 ? [meta.hit - 0.25, meta.hit + 0.55] : null;
}
const inFocus = (focus, t) => t >= focus[0] - 1e-6 && t <= focus[1] + 1e-6;

/** Mốc thời gian các khung (giây): dày lúc ra đòn, thưa lúc tan. */
function frameTimes(meta, spec, focus) {
  // chiêu một lần dài quá 3,6 giây thì cho tan sớm (đặt "cut" trong công thức hoặc meta.cut để đổi)
  const end = Math.min(meta.duration, spec.cut ?? meta.cut ?? 3.6);
  if (meta.loop) {
    const want = spec.fps ?? Math.min(meta.fps, meta.duration > 2.5 ? 15 : 20);
    const n = Math.max(2, Math.round(meta.duration * want));
    return { ts: Array.from({ length: n }, (_, i) => (i * meta.duration) / n), end: meta.duration };
  }
  const ts = [];
  for (let t = 0; t < end - 1e-6; ) {
    ts.push(t);
    const fps = spec.fps ?? (focus ? (inFocus(focus, t) ? 30 : 15) : t < 0.8 ? 30 : t < 1.6 ? 20 : t < 2.6 ? 14 : 10);
    const step = 1 / Math.min(fps, 60);
    // bước thưa không được nhảy qua mốc đầu của đoạn cần dày
    t = focus && !spec.fps && t < focus[0] - 1e-6 && t + step > focus[0] ? focus[0] : t + step;
  }
  return { ts, end };
}

/** Nhân vật mẫu: mặc định chỉ giữ kích thước, bỏ hình, để hiệu ứng không in hình người mẫu vào ảnh. */
function bakeActor(mode) {
  const a = stockActor(2);
  if (mode === "mask") return { ...a, pixels: new Uint32Array(a.pixels.length) };
  if (mode === "full") return a;
  return { ...a, pixels: new Uint32Array(a.pixels.length), mask: { ...a.mask, data: a.mask.data.map(() => 0) } };
}

/** Dựng mọi khung của một hiệu ứng ở độ phân giải `dens`. */
export async function bakeFrames(id, spec = {}) {
  const fx = await loadEffect(id), { meta, mod } = fx;
  const screen = isScreen(meta);
  // lề quanh ảnh gốc để quầng sáng và tia lửa văng xa không bị cắt cụt (lề trống được cắt bỏ khi xếp ảnh)
  const M = screen ? 0 : spec.margin ?? meta.margin ?? 24;
  const W = meta.size[0] + M * 2, H = meta.size[1] + M * 2, OX = meta.origin[0] + M, OY = meta.origin[1] + M;
  // độ mịn: ảnh toàn màn hình giữ nguyên, hiệu ứng nhỏ mịn gấp 3 (khớp hạt ảnh nhân vật trong trận), hiệu ứng lớn gấp 2
  const dens = spec.dens ?? meta.dens ?? (screen ? 1 : meta.size[0] * meta.size[1] <= 24000 ? 3 : 2);
  const opts = { x: OX, y: OY, ...(spec.options ?? {}) };
  if (meta.actor) opts.actor = bakeActor(spec.actor ?? meta.bakeActor);
  const inst = createFx(mod, opts);
  const focus = focusOf(id, meta, spec);
  const { ts, end } = frameTimes(meta, spec, focus);
  const variant = spec.variant ? mapper(spec.ramp ?? ELEMENTS[spec.variant] ?? ELEMENTS[ALIAS[spec.variant]]) : null;
  const makeFrame = () => (dens > 1 ? createHdFrame(W, H, dens) : { ...createHdFrame(W, H, 1), dens: 1, light: new Uint32Array(W * H) });
  const front = makeFrame(), back = makeFrame();
  // hai lớp chung một lớp sáng, để hình đen (hố đen, mặt trăng) che được quầng vẽ ở lớp sau
  back.lightF = front.lightF; back.light = front.light;
  const hasBackImpl = !!(mod.drawBack || mod.create);
  const fadeFrom = end < meta.duration && !meta.loop ? end - 0.3 : Infinity;
  let now = 0;
  const frames = [];
  for (const t of ts) {
    while (now < t - 1e-9) {
      const dt = Math.min(1 / 60, t - now);
      inst.update(dt);
      now += dt;
      if (now >= fadeFrom) inst.stop();
    }
    clearHdFrame(front); clearHdFrame(back); front.light.fill(0); back.light.fill(0);
    if (hasBackImpl) inst.draw(back, "back");
    inst.draw(front, "front");
    const LF = new Float32Array(W * H * 3);
    for (const f of [front]) {
      if (dens > 1) for (let i = 0; i < LF.length; i++) LF[i] += f.lightF[i];
      else for (let i = 0; i < W * H; i++) { const l = f.light[i]; LF[i * 3] += l & 255; LF[i * 3 + 1] += (l >>> 8) & 255; LF[i * 3 + 2] += (l >>> 16) & 255; }
    }
    // quầng sáng chạm mép ảnh thì tắt dần, khỏi lộ khung chữ nhật
    if (!screen) {
      const E = 8;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const e = Math.min(x, y, W - 1 - x, H - 1 - y);
        if (e >= E) continue;
        const u = (e + 0.5) / E, k = u * u * (3 - 2 * u), i = (y * W + x) * 3;
        LF[i] *= k; LF[i + 1] *= k; LF[i + 2] *= k;
      }
    }
    if (dens > 1 && !spec.noRound) { for (let k = 1; k < dens; k++) { roundCorners(front); roundCorners(back); } }
    if (variant) {
      for (const f of [front, back]) for (let i = 0; i < f.color.length; i++) if (f.color[i]) f.color[i] = variant.color(f.color[i]);
      for (let i = 0; i < LF.length; i += 3) variant.light(LF, i);
    }
    const light = new Uint32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      // rìa quầng tắt êm: bớt dần phần rất tối
      const m = Math.max(LF[i * 3], LF[i * 3 + 1], LF[i * 3 + 2]);
      if (m < 7) continue;
      const q = m < 48 ? (m - 7) / m / (41 / 48) : 1;
      const r = Math.min(255, LF[i * 3] * q) | 0, g = Math.min(255, LF[i * 3 + 1] * q) | 0, b = Math.min(255, LF[i * 3 + 2] * q) | 0;
      if (r + g + b > 6) light[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }
    frames.push({ t, front: front.color.slice(), back: back.color.slice(), light });
  }
  // bỏ khung trống ở đuôi
  const blank = (f) => !f.front.some((c) => c) && !f.back.some((c) => c) && !f.light.some((c) => c);
  if (!meta.loop) while (frames.length > 1 && blank(frames[frames.length - 1])) frames.pop();
  return { fx, meta, focus, dens, W, H, OX, OY, frames, end: meta.loop ? meta.duration : Math.min(end, (frames[frames.length - 1]?.t ?? 0) + 0.1), screen };
}

// ---------------------------------------------------------------- gộp màu
/** Cắt trung vị trên các màu RGBA có trọng số. Trả về hàm màu → chỉ số và bảng màu. */
function quantize(counts, max, first) {
  let cols = [...counts.entries()].map(([c, n]) => ({ c, n, v: [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, (c >>> 24) * 0.8] }));
  let boxes = [];
  if (cols.length <= max) boxes = cols.map((x) => [x]);
  else {
    const spread = (b) => {
      let best = -1, axis = 0, n = 0;
      for (const x of b) n += x.n;
      for (let k = 0; k < 4; k++) {
        let lo = 1e9, hi = -1;
        for (const x of b) { if (x.v[k] < lo) lo = x.v[k]; if (x.v[k] > hi) hi = x.v[k]; }
        if (hi - lo > best) { best = hi - lo; axis = k; }
      }
      return { score: b.length < 2 ? -1 : best * Math.pow(n, 0.3), axis };
    };
    let list = [{ b: cols, ...spread(cols) }];
    while (list.length < max) {
      let m = 0;
      for (let i = 1; i < list.length; i++) if (list[i].score > list[m].score) m = i;
      if (list[m].score <= 0) break;
      const { b, axis } = list[m];
      b.sort((p, q) => p.v[axis] - q.v[axis]);
      const lo = b[0].v[axis], hi = b[b.length - 1].v[axis], mid = (lo + hi) / 2;
      let cut = b.findIndex((x) => x.v[axis] > mid);
      if (cut <= 0) cut = b.length >> 1;
      const L = b.slice(0, cut), R = b.slice(cut);
      list.splice(m, 1, { b: L, ...spread(L) }, { b: R, ...spread(R) });
    }
    boxes = list.map((x) => x.b);
  }
  const pal = [], of = new Map();
  boxes.forEach((b, i) => {
    let n = 0, s = [0, 0, 0, 0], a = 0;
    for (const x of b) {
      const w = x.n, al = (x.c >>> 24) / 255;
      n += w; a += w * al;
      s[0] += x.v[0] * w * al; s[1] += x.v[1] * w * al; s[2] += x.v[2] * w * al; s[3] += (x.c >>> 24) * w;
    }
    pal.push([Math.round(s[0] / a), Math.round(s[1] / a), Math.round(s[2] / a), Math.round(s[3] / n)]);
    for (const x of b) of.set(x.c, first + i);
  });
  return { pal, of };
}

// ---------------------------------------------------------------- PNG bảng màu
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (buf) => { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, "ascii"), data]), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
}
function indexedPNG(w, h, idx, pal) {
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) idx.subarray(y * w, (y + 1) * w).forEach((v, x) => { raw[y * (w + 1) + 1 + x] = v; });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  const plte = Buffer.from(pal.flatMap((c) => c.slice(0, 3))), trns = Buffer.from(pal.map((c) => c[3]));
  const note = Buffer.from("Copyright\0pixelfx (MIT) (c) 2026 Patch, (c) 2026 Hugo Duprez", "latin1");
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("PLTE", plte), chunk("tRNS", trns), chunk("tEXt", note), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- xếp ảnh
function bounds(buf, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (buf[y * w + x] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** Xếp các hình vào dải rộng W, trả về chiều cao. */
function shelf(items, W) {
  let x = 0, y = 0, row = 0;
  for (const it of [...items].sort((a, b) => b.h - a.h || b.w - a.w || a.key - b.key)) {
    if (x + it.w > W) { x = 0; y += row; row = 0; }
    it.x = x; it.y = y; x += it.w; row = Math.max(row, it.h);
  }
  return y + row;
}

const BUDGET = 8.5e6; // điểm ảnh trên một hiệu ứng: 8,5 triệu ≈ 34 MB bộ nhớ đồ hoạ
/** Xếp ảnh; quá lớn thì bớt khung ở đoạn tan trước, đoạn ra đòn giữ dày. */
export function pack(baked, budget = BUDGET) {
  let r = null, err = null;
  for (let k = 0; k <= 16; k++) {
    let frames = baked.frames;
    if (k) {
      let last = -1;
      const gap = (t) => (baked.meta.loop ? 1 / 22 : baked.focus ? (inFocus(baked.focus, t) ? 1 / 24 : 1 / 10) : t < 0.35 ? 1 / 30 : t < 0.8 ? 1 / 24 : t < 1.6 ? 1 / 15 : t < 2.6 ? 1 / 10 : 1 / 7) * (0.6 + 0.13 * k) - 1e-3;
      frames = frames.filter((f) => { if (last >= 0 && f.t - last < gap(f.t)) return false; last = f.t; return true; });
    }
    try { r = packFrames({ ...baked, frames }); err = null; } catch (e) { err = e; continue; }
    if (r.entry.size[0] * r.entry.size[1] <= budget) return r;
  }
  if (!r) throw err;
  return r;
}
function packFrames(baked) {
  const { meta, dens, W, H, OX, OY, frames, end, screen } = baked;
  const CW = W * dens, CH = H * dens;
  const items = [], lights = [], seen = new Map();
  const add = (buf, w, h, list) => {
    const b = bounds(buf, w, h);
    if (!b) return null;
    const cut = new Uint32Array(b.w * b.h);
    for (let y = 0; y < b.h; y++) cut.set(buf.subarray((b.y + y) * w + b.x, (b.y + y) * w + b.x + b.w), y * b.w);
    const key = createHash("md5").update(Buffer.from(cut.buffer)).digest("hex") + `${b.w}x${b.h}${list === lights ? "l" : "c"}`;
    let it = seen.get(key);
    if (!it) { it = { w: b.w, h: b.h, buf: cut, key: list.length }; seen.set(key, it); list.push(it); }
    return { it, dx: b.x, dy: b.y };
  };
  const refs = frames.map((f) => ({ f: add(f.front, CW, CH, items), b: add(f.back, CW, CH, items), l: add(f.light, W, H, lights) }));
  const all = [...items, ...lights];
  const maxW = Math.max(16, ...all.map((i) => i.w));
  let best = null;
  for (const w of [128, 256, 512, 768, 1024, 1536, 2048, 3072, 4096]) {
    if (w < maxW) continue;
    const h1 = shelf(items, w), h2 = shelf(lights, w), h = h1 + h2;
    if (h > 4096 || !h) continue;
    const score = w * h * (1 + 0.12 * Math.abs(Math.log2(w / h)));
    if (!best || score < best.score) best = { w, h, h1, score };
  }
  if (!best) throw new Error(`quá lớn: không xếp vừa 4096×4096 (giảm fps, cut hoặc dens)`);
  const { w: AW, h: AH, h1 } = best;
  shelf(items, AW); shelf(lights, AW);
  for (const l of lights) l.y += h1;
  const colorCounts = new Map(), lightCounts = new Map();
  // gộp nhẹ trước khi đếm: độ trong 4 bit, màu của điểm mờ 6 bit
  const soft = (c) => {
    const a = c >>> 24;
    if (a === 255) return c;
    const A = Math.max(8, Math.round(a / 17) * 17);
    return ((A << 24) | (c & 0x00fcfcfc)) >>> 0;
  };
  for (const it of items) for (let i = 0; i < it.buf.length; i++) { const c = it.buf[i]; if (c >>> 24) { const s = (it.buf[i] = soft(c)); colorCounts.set(s, (colorCounts.get(s) ?? 0) + 1); } }
  for (const it of lights) for (let i = 0; i < it.buf.length; i++) { const c = it.buf[i]; if (c) { const s = (it.buf[i] = (c & 0xfffcfcfc) >>> 0); lightCounts.set(s, (lightCounts.get(s) ?? 0) + 1); } }
  const colorMax = lights.length ? 170 : 254, q1 = quantize(colorCounts, colorMax, 1), q2 = quantize(lightCounts, 255 - 1 - q1.pal.length, 1 + q1.pal.length);
  const pal = [[0, 0, 0, 0], ...q1.pal, ...q2.pal];
  const px = new Uint8Array(AW * AH);
  for (const it of items) for (let y = 0; y < it.h; y++) for (let x = 0; x < it.w; x++) { const c = it.buf[y * it.w + x]; if (c >>> 24) px[(it.y + y) * AW + it.x + x] = q1.of.get(c); }
  for (const it of lights) for (let y = 0; y < it.h; y++) for (let x = 0; x < it.w; x++) { const c = it.buf[y * it.w + x]; if (c) px[(it.y + y) * AW + it.x + x] = q2.of.get(c); }
  const png = indexedPNG(AW, AH, px, pal);
  const flat = (k) => refs.flatMap((r) => (r[k] ? [r[k].it.x, r[k].it.y, r[k].it.w, r[k].it.h, r[k].dx, r[k].dy] : [0, 0, 0, 0, 0, 0]));
  const hasBack = refs.some((r) => r.b), hasLight = refs.some((r) => r.l), hasFront = refs.some((r) => r.f);
  const ms = frames.map((f) => Math.round(f.t * 1000));
  const uniform = meta.loop && frames.every((f, i) => Math.abs(f.t - (i * meta.duration) / frames.length) < 1e-3);
  const entry = {
    frames: frames.length, cols: 0, cell: [CW, CH], dens, fps: meta.loop ? +(frames.length / meta.duration).toFixed(3) : 30, loop: !!meta.loop,
    ms: Math.round(end * 1000), origin: [OX * dens, OY * dens], hasLight, size: [AW, AH],
    ...(screen ? { screen: true } : {}),
    ...(hasBack ? { hasBack } : {}),
    ...(uniform ? {} : { t: ms }),
    ...(hasFront ? { f: flat("f") } : {}), ...(hasBack ? { b: flat("b") } : {}), ...(hasLight ? { l: flat("l") } : {}),
  };
  return { png, entry };
}

// ---------------------------------------------------------------- ảnh liền khung
export function look(id, baked, { max = 18, width = 2000 } = {}) {
  const { W, H, OX, OY, dens, frames, meta, screen } = baked, CW = W * dens, CH = H * dens;
  const pick = frames.length <= max ? [...frames.keys()] : Array.from({ length: max }, (_, i) => Math.round((i * (frames.length - 1)) / (max - 1)));
  const k = CW < 150 ? 2 : 1;
  const cols = Math.max(1, Math.min(pick.length, Math.floor((width - 8) / (CW * k + 8)))), rows = Math.ceil(pick.length / cols);
  const img = canvas(8 + cols * (CW * k + 8), 26 + rows * (CH * k + 22) + 8);
  img.text(`${id}  ${CW}x${CH}  dens ${dens}  ${frames.length}f  ${(baked.end).toFixed(2)}s ${meta.loop ? "loop" : ""}`, 8, 6, 2);
  const oy = OY * dens, ox = OX * dens, rgba = new Uint8ClampedArray(CW * CH * 4);
  pick.forEach((fi, j) => {
    const f = frames[fi];
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x;
      let r = 21, g = 19, b = 29;
      if (!screen && meta.bg === "ground" && y >= oy) { r = 43; g = 38; b = 57; }
      // cột mốc: thân người mẫu (24×38 đơn vị)
      if (meta.actor && Math.abs(x - ox) < 8 * dens && y < oy && y > oy - 38 * dens) { r = 58; g = 56; b = 70; }
      for (const c of [f.back[i], f.front[i]]) { const a = (c >>> 24) / 255; if (a) { r = (c & 255) * a + r * (1 - a); g = ((c >>> 8) & 255) * a + g * (1 - a); b = ((c >>> 16) & 255) * a + b * (1 - a); } }
      const l = f.light[Math.floor(y / dens) * W + Math.floor(x / dens)];
      rgba[i * 4] = r + (l & 255); rgba[i * 4 + 1] = g + ((l >>> 8) & 255); rgba[i * 4 + 2] = b + ((l >>> 16) & 255); rgba[i * 4 + 3] = 255;
    }
    const X = 8 + (j % cols) * (CW * k + 8), Y = 26 + Math.floor(j / cols) * (CH * k + 22);
    img.text(`${fi} ${f.t.toFixed(2)}`, X, Y, 2, [140, 134, 160]);
    if (k === 1) img.paste(rgba, CW, CH, X, Y + 14);
    else {
      const up = new Uint8ClampedArray(CW * k * CH * k * 4), s = new Uint32Array(rgba.buffer), d = new Uint32Array(up.buffer);
      for (let y = 0; y < CH * k; y++) for (let x = 0; x < CW * k; x++) d[y * CW * k + x] = s[((y / k) | 0) * CW + ((x / k) | 0)];
      img.paste(up, CW * k, CH * k, X, Y + 14);
    }
  });
  return img.png();
}

// ---------------------------------------------------------------- mục lục
function withLock(fn) {
  const lock = join(REPO, "server", "tmp", ".pixelfx-index.lock");
  mkdirSync(dirname(lock), { recursive: true });
  for (let i = 0; ; i++) {
    try { mkdirSync(lock); break; } catch {
      let old = false;
      try { old = Date.now() - statSync(lock).mtimeMs > 20000; } catch { /* vừa được nhả */ }
      if (old) rmSync(lock, { recursive: true, force: true });
      if (i > 600) throw new Error("không lấy được khoá index.json");
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try { return fn(); } finally { rmSync(lock, { recursive: true, force: true }); }
}
export function readIndex() {
  if (!existsSync(INDEX)) return { version: VERSION, credit: "pixelfx (MIT) © 2026 Patch, © 2026 Hugo Duprez", fx: {} };
  return JSON.parse(readFileSync(INDEX, "utf8"));
}
function writeEntries(entries) {
  withLock(() => {
    const idx = readIndex();
    idx.version = VERSION;
    Object.assign(idx.fx, entries);
    const keys = Object.keys(idx.fx).sort();
    const body = keys.map((k) => `${JSON.stringify(k)}:${JSON.stringify(idx.fx[k])}`).join(",\n");
    const tmp = INDEX + ".tmp" + process.pid;
    writeFileSync(tmp, `{"version":${VERSION},"credit":${JSON.stringify(idx.credit)},"fx":{\n${body}\n}}\n`);
    renameSync(tmp, INDEX);
  });
}

/** Chỗ đặt mặc định: chân (hiệu ứng đứng trên sàn) hay thân (điểm va chạm). */
function anchorOf(meta, spec) {
  if (spec.anchor) return spec.anchor;
  if (meta.anchor) return meta.anchor;
  const room = meta.size[1] - meta.origin[1];
  return meta.actor || room < meta.size[1] * 0.36 ? "feet" : "body";
}

function sourceHash(id, spec) {
  const h = createHash("md5");
  h.update(`v${VERSION}`).update(JSON.stringify(spec)).update(readFileSync(join(FX_DIR, id + ".js")));
  // mọi file dùng chung của nhóm (_lib.js, _kit.js…): sửa một file thì cả nhóm nướng lại
  const group = join(FX_DIR, dirname(id));
  for (const f of readdirSync(group).filter((n) => n.startsWith("_") && n.endsWith(".js")).sort()) h.update(readFileSync(join(group, f)));
  for (const f of ["sim.js", "hd.js", "painter.js", "fx.js"]) h.update(readFileSync(join(HERE, "src", "core", f)));
  return h.digest("hex").slice(0, 10);
}

async function bakeOne(spec, flags) {
  const name = spec.variant ? `${spec.id}@${spec.variant}` : spec.as ?? spec.id;
  const src = sourceHash(spec.id, spec), file = join(OUT, name + ".png");
  if (!flags.force && !flags.look && !flags.lookOnly && existsSync(file) && readIndex().fx[name]?.src === src) return { name, skipped: true };
  const t0 = Date.now(), baked = await bakeFrames(spec.id, spec);
  if (flags.look || flags.lookOnly) {
    mkdirSync(LOOK, { recursive: true });
    writeFileSync(join(LOOK, name.replace(/\//g, "__") + ".png"), look(name, baked, flags.max ? { max: flags.max } : {}));
  }
  if (flags.lookOnly) return { name, look: true };
  const { png, entry } = pack(baked, spec.budget ? spec.budget * 1e6 : undefined);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, png);
  entry.anchor = anchorOf(baked.meta, spec);
  if (spec.by) entry.by = spec.by;
  entry.src = src;
  return { name, entry, bytes: png.length, ms: Date.now() - t0 };
}

function expand(list) {
  const out = [];
  for (const raw of list) {
    const s = typeof raw === "string" ? { id: raw } : { ...raw };
    if (s.id.includes("@")) { const [id, v] = s.id.split("@"); out.push({ ...s, id, variant: v }); continue; }
    const { variants, base, ...rest } = s;
    if (base !== false) out.push(rest);
    for (const v of variants ?? []) out.push({ ...rest, variant: v });
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2), flags = { jobs: 2 }, ids = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--recipe") flags.recipe = argv[++i];
    else if (a === "--only") flags.only = argv[++i];
    else if (a === "--jobs") flags.jobs = Math.max(1, Math.min(4, +argv[++i]));
    else if (a === "--max") flags.max = +argv[++i];
    else if (a === "--force") flags.force = true;
    else if (a === "--look") flags.look = true;
    else if (a === "--look-only") flags.lookOnly = true;
    else if (a === "--no-manifest") flags.noManifest = true;
    else if (a === "--worker") flags.worker = JSON.parse(readFileSync(argv[++i], "utf8"));
    else ids.push(a);
  }
  let specs;
  if (flags.worker) specs = flags.worker;
  else {
    specs = expand(ids);
    if (flags.recipe) {
      const file = existsSync(flags.recipe) ? flags.recipe : join(HERE, "recipes", flags.recipe.replace(/\.json$/, "") + ".json");
      const rec = JSON.parse(readFileSync(file, "utf8"));
      specs.push(...expand(rec.fx ?? rec));
    }
    // id trần đã có trong công thức nào thì dùng luôn các tuỳ chọn ở đó
    if (ids.length) {
      const known = new Map();
      for (const f of ["agent1", "agent2", "agent3"]) {
        const p = join(HERE, "recipes", f + ".json");
        if (!existsSync(p)) continue;
        try { const r = JSON.parse(readFileSync(p, "utf8")); for (const s of expand(r.fx ?? r)) known.set(s.variant ? `${s.id}@${s.variant}` : s.id, s); } catch { /* công thức đang sửa dở */ }
      }
      specs = specs.map((s) => ({ ...(known.get(s.variant ? `${s.id}@${s.variant}` : s.id) ?? known.get(s.id) ?? {}), ...s }));
    }
    if (flags.only) specs = specs.filter((s) => `${s.id}@${s.variant ?? ""}`.includes(flags.only));
  }
  if (!specs.length) { console.log("không có gì để nướng; xem đầu file bake.mjs"); process.exit(1); }
  if (!flags.worker && flags.jobs > 1 && specs.length > 3) {
    const files = [];
    const n = Math.min(flags.jobs, specs.length), tmp = join(REPO, "server", "tmp", "pixelfx-bake");
    mkdirSync(tmp, { recursive: true });
    const pass = [flags.force && "--force", flags.look && "--look", flags.lookOnly && "--look-only"].filter(Boolean);
    if (flags.max) pass.push("--max", String(flags.max));
    let fail = 0;
    await Promise.all(Array.from({ length: n }, (_, j) => new Promise((done) => {
      const f = join(tmp, `${process.pid}-${j}.json`);
      files.push(f);
      writeFileSync(f, JSON.stringify(specs.filter((_, i) => i % n === j)));
      const c = spawn(process.execPath, [fileURLToPath(import.meta.url), "--worker", f, "--no-manifest", ...pass], { stdio: "inherit" });
      c.on("exit", (code) => { if (code) fail++; done(); });
    })));
    for (const f of files) rmSync(f, { force: true });
    if (!flags.noManifest && !flags.lookOnly) manifest(specs);
    process.exit(fail ? 1 : 0);
  }
  let fail = 0, total = 0, skipped = 0, batch = {};
  for (const s of specs) {
    const label = s.variant ? `${s.id}@${s.variant}` : s.id;
    try {
      const r = await bakeOne(s, flags);
      if (r.skipped) { skipped++; continue; }
      if (r.entry) {
        writeEntries({ [r.name]: r.entry });
        total += r.bytes;
        const mp = (r.entry.size[0] * r.entry.size[1]) / 1e6;
        console.log(`${r.name.padEnd(40)} ${String(r.entry.frames).padStart(3)}f ${r.entry.cell.join("x").padEnd(9)} ảnh ${r.entry.size.join("x").padEnd(9)} ${(r.bytes / 1024).toFixed(0).padStart(5)} KB ${mp > 8 ? "  (ảnh rất lớn)" : ""}`);
      } else console.log(`${r.name}  -> ${LOOK}`);
    } catch (e) {
      fail++;
      console.error(`LỖI ${label}: ${String(e.stack ?? e).split("\n").slice(0, 3).join(" | ")}`);
    }
  }
  if (!flags.lookOnly) console.log(`xong ${specs.length - fail - skipped}, bỏ qua ${skipped} (không đổi), lỗi ${fail}, ${(total / 1048576).toFixed(1)} MB`);
  if (!flags.noManifest && !flags.lookOnly) manifest(specs);
  process.exit(fail ? 1 : 0);
}
function manifest(specs) {
  const rels = specs.map((s) => `vfx/pixelfx/${s.variant ? `${s.id}@${s.variant}` : s.as ?? s.id}.png`).filter((r) => existsSync(join(BUNDLE, r)));
  const r = spawnSync("python3", [join(REPO, "tools", "expedition", "manifest_patch.py"), "vfx/pixelfx/index.json", ...rels], { encoding: "utf8" });
  process.stdout.write(r.stdout || r.stderr || "");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
