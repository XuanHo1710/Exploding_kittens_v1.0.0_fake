// Shared by the Astral Expedition world effects (the leading _ keeps the tools from listing it as an effect).
// Copyright (c) 2026 Astral Expedition. Built on pixelfx (MIT, Copyright (c) 2026 Patch; Copyright (c) 2026 Hugo Duprez).
// Scale: a map tile is 32 px and one unit is one map pixel, so everything here bakes at dens 1.

import { Particles, Bits, Lights, P, PF, B, Rng, fit, mix, clamp, seg, smooth, ease, TAU, WHITE, hex, band, sparkle, rand } from "../../core/index.js";

/** Ramps of the seven regions, dark to bright. */
export const REGION = {
  meadow: ["#0c1a0e", "#1a3a1c", "#2c6a2c", "#4f9a3a", "#86c850", "#c0ea7a", "#f0ffc8", "#ffffff"],
  snow: ["#0a1230", "#16305c", "#285a9c", "#4a94d4", "#80c8f2", "#b8e6ff", "#e6f8ff", "#ffffff"],
  desert: ["#241304", "#573008", "#96600f", "#d4962a", "#f2c254", "#ffe292", "#fff6d8", "#ffffff"],
  underwater: ["#03122a", "#07335a", "#0a6488", "#1299b0", "#3acfd2", "#88f2e6", "#d6fff8", "#ffffff"],
  volcano: ["#1c0708", "#560e10", "#a41e14", "#e6461a", "#ff7c28", "#ffb84a", "#ffe9a0", "#fffbe8"],
  night: ["#0c0620", "#22104c", "#43238a", "#6c44c4", "#9a78ea", "#c6b0ff", "#ecdfff", "#ffffff"],
  aurora: ["#04141e", "#0a3a48", "#12706e", "#2cae96", "#66e0b8", "#b0f6dc", "#e4fff4", "#ffffff"],
};
export const GOLD = ["#2a1608", "#5e360c", "#a46a14", "#e0a428", "#ffd450", "#ffec96", "#fffae0", "#ffffff"];
export const ASTRAL = ["#10061f", "#2c0f5c", "#5621a4", "#8842e6", "#b676ff", "#deaeff", "#f7e2ff", "#ffffff"];
export const FIRE = ["#1c0708", "#560e10", "#a41e14", "#e6461a", "#ff7c28", "#ffb84a", "#ffe9a0", "#ffffff"];

/** The meta every world effect shares. */
export const world = (m) => ({ loop: false, fps: 20, bg: "ground", dens: 1, ...m, tags: ["astral", "world", ...(m.tags ?? [])], options: { seed: 1, ...m.options } });

/**
 * A simulated one-shot. cues: [[time, fn(k)]] each run once; tick(dt, t, k) every step; back/draw(p, t, k).
 * k = { C, R, ps, bits, lights, o, rings }: particles, debris and lights are stepped and drawn for you.
 */
export function stage(o, n, { sparks, haze, ground = () => 0, cues = [], tick, back, draw, setup, onLand } = {}) {
  const C = fit(o.palette, n), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground, sparks: sparks ?? [C[n - 2], C[n - 3], C[n - 4], C[n - 5]], haze, onLand });
  const bits = new Bits({ ground }), lights = new Lights(), rings = [];
  const k = { C, R, ps, bits, lights, o, rings, ring: (x, y, r0, r1, life, th = 3, sy = 0.4, col = 0) => rings.push({ x, y, r0, r1, life, max: life, th, sy, col }) };
  setup?.(k);
  let t = 0;
  const queue = cues.map((c) => [...c]).sort((a, b) => a[0] - b[0]);
  const fire = () => { while (queue.length && t >= queue[0][0]) queue.shift()[1](k); };
  fire();
  const ringDraw = (p, far) => {
    for (const g of rings) {
      const u = 1 - g.life / g.max, r = g.r0 + (g.r1 - g.r0) * ease.outCubic(u), hot = g.col || C[n - 3];
      softRing(p, g.x, g.y, r, g.sy, Math.max(1.2, g.th * (1.25 - u)), [hot, mix(hot, C[n - 2], 0.5), u < 0.15 ? WHITE : mix(hot, WHITE, 0.5)], Math.pow(1 - u, 0.8), far ? -1 : 1);
      if (!far) p.glowRing(g.x, g.y, r * 0.7, 10, C[n - 3], 0.12 * (1 - u));
    }
  };
  return {
    update(dt) {
      t += dt; fire(); tick?.(dt, t, k);
      ps.update(dt); bits.update(dt); lights.update(dt);
      for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].life -= dt) <= 0) rings.splice(i, 1);
    },
    drawBack(p) { ringDraw(p, true); back?.(p, t, k); ps.draw(p, "back"); },
    draw(p) { draw?.(p, t, k); ringDraw(p, false); bits.draw(p); ps.draw(p, "front"); lights.draw(p); },
  };
}

/** Sparks, motes and dust thrown from a point. */
export function burstAt(k, kind, n, x, y, { v0 = 30, v1 = 110, a0 = 0, a1 = TAU, up = 0, life = [0.3, 0.8], col, size = 1, sy = 1, delay = 0, flag = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = k.R.range(a0, a1), v = k.R.range(v0, v1);
    const c = Array.isArray(col) ? col[i % col.length] : col ?? WHITE;
    k.ps.spawn(kind, x, y, Math.cos(a) * v, Math.sin(a) * v * sy - up, k.R.range(life[0], life[1]), c, Array.isArray(size) ? k.R.range(size[0], size[1]) : size, delay ? k.R.range(0, delay) : 0, flag);
  }
}

/** Motes rushing in to a point: the wind-up. */
export function gatherAt(k, x, y, n, r, life, col, sy = 1) {
  for (let i = 0; i < n; i++) {
    const a = k.R.range(0, TAU), d = r * k.R.range(0.6, 1), T = life * k.R.range(0.6, 1);
    // STREAK accelerates by e^(3t): pick the speed so it lands on the point
    const v = (d * 3) / (Math.exp(3 * T) - 1);
    k.ps.spawn(P.STREAK, x + Math.cos(a) * d, y + Math.sin(a) * d * sy, -Math.cos(a) * v, -Math.sin(a) * v * sy, T, col, 1, k.R.range(0, life * 0.35));
  }
}

/** A hot point of light: white heart, cross of rays. */
export function core(p, x, y, r, C, k = 1) {
  const n = C.length;
  if (r < 0.6 || k <= 0) return;
  p.circle(x, y, r, (d) => (d < 0.45 ? WHITE : d < 0.75 ? C[n - 2] : C[n - 3]), k);
  p.glow(x, y, r * 5 + 6, C[n - 3], 0.55 * k);
  p.glow(x, y, r * 2 + 3, WHITE, 0.5 * k);
}

/** A 1 px line that fades by real translucency. c may be a function of u. */
export function thin(p, x0, y0, x1, y1, c, a = 1) {
  const f = typeof c === "function";
  if (a >= 0.98) return p.line(x0, y0, x1, y1, c);
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  let lx = NaN, ly = NaN;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = Math.floor(x0 + (x1 - x0) * u), y = Math.floor(y0 + (y1 - y0) * u);
    if (x === lx && y === ly) continue;
    p.blend(x, y, f ? c(u) : c, a); lx = x; ly = y;
  }
}

/** Runes as strokes in a 6x8 box, centred. Original shapes. */
const RUNES = [
  [[0, 0, 0, 8], [0, 0, 5, 3], [5, 3, 0, 5]],
  [[3, 0, 3, 8], [0, 3, 3, 0], [6, 3, 3, 0], [0, 7, 6, 7]],
  [[0, 0, 6, 8], [6, 0, 0, 8], [3, 1, 3, 7]],
  [[0, 2, 3, 0], [3, 0, 6, 2], [6, 2, 3, 8], [3, 8, 0, 2]],
  [[0, 0, 6, 0], [3, 0, 3, 8], [1, 5, 5, 5]],
  [[0, 8, 0, 2], [0, 2, 3, 0], [3, 0, 6, 2], [6, 2, 6, 8], [2, 5, 4, 5]],
  [[0, 0, 4, 4], [4, 4, 0, 8], [6, 0, 6, 8]],
  [[3, 0, 0, 4], [0, 4, 3, 8], [3, 8, 6, 4], [6, 4, 3, 0], [3, 3, 3, 5]],
];
export function rune(p, i, x, y, c, a = 1, s = 1, lit = 0) {
  for (const [x0, y0, x1, y1] of RUNES[((i % 8) + 8) % 8]) thin(p, x + (x0 - 3) * s, y + (y0 - 4) * s, x + (x1 - 3) * s, y + (y1 - 4) * s, c, a);
  if (lit > 0) p.glow(x, y, 9 * s, c, lit);
}

/** A soft pool of light lying on the floor. */
export function pool(p, x, y, rx, ry, c, k) {
  for (let i = -2; i <= 2; i++) p.glow(x + (i * rx) / 3.2, y, ry * (1.6 - Math.abs(i) * 0.35), c, k * (1 - Math.abs(i) * 0.25));
}

/** A column of light standing on (x, y): bright edges, a thin core, fading upward. */
export function column(p, x, y, w, h, C, k, t = 0) {
  if (k <= 0.02 || w < 0.5) return;
  const n = C.length;
  const foot = w * 0.36;
  p.each(x - w, y - h, x + w, y + foot, (px, py, sx, sy) => {
    const v = Math.abs(px - x) / w;
    if (v > 1 || py > y + foot * Math.sqrt(1 - v * v)) return;
    const u = Math.max(0, (y - py) / h);
    const streak = 0.5 + 0.5 * Math.sin(Math.floor(px) * 2.1 + t * 7 + Math.sin(py * 0.045 + t * 3) * 1.6);
    const e = v < 0.2 ? 0.95 : v < 0.78 ? 0.2 + 0.28 * streak : v < 0.93 ? 0.6 : 0.25;
    p.blendPx(sx, sy, v < 0.2 ? WHITE : v > 0.78 ? C[n - 2] : C[n - 3], e * k * Math.pow(1 - u, 0.9));
    p.add(sx, sy, C[n - 3], 0.2 * k * (1 - u) * (1 - v * 0.6));
  });
}

/** A ring lying on the floor (sy squashes it), truly translucent. half: -1 the far half, 1 the near half, 0 all. */
export function softRing(p, x, y, r, sy, th, cols, k, half = 0) {
  if (r < 1 || k <= 0.01) return;
  const R = r + 1;
  p.each(x - R, y - R * sy - 1, x + R, y + R * sy + 1, (px, py, sx, syy) => {
    const dy = (py - y) / sy;
    if (half && (dy < 0 ? -1 : 1) !== half) return;
    const d = Math.hypot(px - x, dy), o = r - d;
    if (o < -1 || o > th) return;
    const u = o < 0 ? -o : o / th;
    p.blendPx(sx, syy, u < 0.25 ? cols[2] : u < 0.55 ? cols[1] : cols[0], k * (1 - u * 0.75));
  });
}

/** Soft wedges of light fanning out of a point between two angles, turning slowly. */
export function flareRays(p, x, y, n, len, a0, a1, C, k, t = 0) {
  const m = C.length;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, wob = Math.sin(t * 1.3 + i * 2.4) * 0.09, g = a0 + (a1 - a0) * f + wob, L = len * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.9 + t * 0.9)));
    const w = 0.055 + 0.04 * Math.abs(Math.sin(i * 3.7)), ca = Math.cos(g), sa = Math.sin(g);
    for (let d = 3; d < L; d += 1) {
      const u = d / L, hw = Math.max(0.5, d * w), al = k * Math.pow(1 - u, 1.1);
      for (let q = -hw; q <= hw; q += 0.8) {
        const e = 1 - Math.abs(q) / (hw + 0.5);
        p.blend(x + ca * d - sa * q, y + sa * d + ca * q, e > 0.65 ? C[m - 2] : C[m - 3], al * (0.25 + 0.45 * e));
      }
    }
    p.glowLine(x, y, x + ca * L * 0.7, y + sa * L * 0.7, 5, C[m - 4], 0.1 * k);
  }
}

/** A ring of ticks lying on the floor, turning. */
export function dial(p, x, y, r, sy, n, turn, c, a = 1, len = 3, keep = () => true) {
  for (let i = 0; i < n; i++) {
    const g = turn + (i / n) * TAU;
    if (!keep(g)) continue;
    const L = i % 3 === 0 ? len * 1.8 : len;
    thin(p, x + Math.cos(g) * r, y + Math.sin(g) * r * sy, x + Math.cos(g) * (r - L), y + Math.sin(g) * (r - L) * sy, c, a);
  }
}

export { Particles, Bits, Lights, P, PF, B, Rng, fit, mix, clamp, seg, smooth, ease, TAU, WHITE, hex, band, sparkle, rand };
