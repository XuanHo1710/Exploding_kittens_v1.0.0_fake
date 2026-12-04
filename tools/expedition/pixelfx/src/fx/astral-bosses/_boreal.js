// Boreal Chevalier: blue steel, ice and a violet cloak. Lances, horseshoes, six-armed frost, hex plates.
import { tube, bez, clamp, crystal, scrap, rand, WHITE, TAU, PI, fit, hex, mix } from "./_kit.js";

export const ICE = ["#0b1233", "#17285c", "#22499a", "#3480d4", "#62b8f2", "#a4e2ff", "#dcf8ff", "#ffffff"];
export const STEEL = ["#10121f", "#22273f", "#3a4262", "#5c678c", "#8a96b8", "#b8c4de", "#e2ebf8", "#ffffff"];
export const VIOLET = ["#120a26", "#26154c", "#432878", "#6a44ac", "#9670dc", "#c4a4fa", "#eadcff", "#ffffff"];
export const SHARD = ["#22499a", "#62b8f2", "#a4e2ff", "#ffffff"];

/** A six-armed frost crest seen face on, arms L long, w px thick. */
export function flake(p, x, y, L, spin, C, a, w = 2) {
  for (let i = 0; i < 6; i++) {
    const g = spin + (i * TAU) / 6, c = Math.cos(g), s = Math.sin(g);
    p.beam(x, y, x + c * L, y + s * L, w, (u) => (u < 0.4 ? WHITE : C[6]), a);
    for (const [q, l] of [[0.4, 0.26], [0.62, 0.32], [0.82, 0.18]]) for (const d of [-1, 1]) {
      const bx = x + c * L * q, by = y + s * L * q, ga = g + d * 1.0;
      p.beam(bx, by, bx + Math.cos(ga) * L * l, by + Math.sin(ga) * L * l, w * 0.75, C[5], a);
    }
    p.glowLine(x, y, x + c * L, y + s * L, w * 3 + 4, C[5], 0.25 * a);
  }
}

/** A horseshoe of radius r opening towards angle g (face on). */
export function shoe(p, x, y, r, g, c, a, sy = 1, w = 0.34) {
  for (let q = 0.7; q < TAU - 0.7; q += 1.2 / r) {
    const an = g + q, rr = r * (1 + 0.08 * Math.cos(q));
    p.circle(x + Math.cos(an) * rr, y + Math.sin(an) * rr * sy, Math.max(1, r * w * 0.5 * (sy < 1 ? 0.7 : 1)), c, a);
  }
}

/** A cavalry lance lying from (x0, y0) to its point (x1, y1): shaft, vamplate, long fluted head. */
export function lance(p, x0, y0, x1, y1, w, a = 1, hot = 0, C = ICE) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, S = fit(STEEL, 8), I = fit(C, 8);
  for (let d = 0; d <= L; d += 0.5) {
    const u = d / L, hw = u < 0.4 ? w * 0.28 : u < 0.45 ? w * 1.25 * (1 - Math.abs(u - 0.425) / 0.04) + w * 0.3 : w * 0.85 * (1 - (u - 0.45) / 0.55);
    for (let q = -hw; q <= hw; q += 0.5) {
      const v = hw ? q / hw : 0, R = u < 0.45 ? S : I;
      p.dot(x0 + ux * d - uy * q, y0 + uy * d + ux * q, hot ? WHITE : Math.abs(v) > 1 - 0.9 / Math.max(1, hw) ? R[1] : v < -0.35 ? R[6] : v < 0.1 ? R[7] : v < 0.5 ? R[4] : R[3], a);
    }
  }
  p.glowLine(x0 + ux * L * 0.45, y0 + uy * L * 0.45, x1, y1, w * 2.2, I[5], 0.35 * a);
}

/** A hexagonal ice plate at (x, y), radius r, squash sx. */
export function plate(p, x, y, r, sx, C, a, hot = 0) {
  p.shade(x - r * sx - 1, y - r - 1, x + r * sx + 1, y + r + 1, (px, py, o) => {
    const dx = Math.abs(px - x) / Math.max(0.1, sx), dy = Math.abs(py - y), d = Math.max(dy, dy * 0.5 + dx * 0.866) / (r * 0.94);
    if (d > 1) return;
    o.a = a * (d > 0.86 ? 1 : 0.62);
    o.c = hot ? WHITE : d > 0.86 ? C[7] : d > 0.78 ? C[3] : px - x + (py - y) < -r * 0.2 ? C[5] : px - x + py - y < r * 0.35 ? C[4] : C[3];
    o.k = d > 0.86 ? 0.4 * a : 0.1 * a; o.l = C[5];
  });
}

/** A galloping horse of ice light: feet at y, s scale (1 = about 70 px tall), ph gallop phase, facing right. */
export function horse(p, x, y, s, ph, C, a = 1, hot = 0) {
  const R = [C[1], C[2], C[3], C[4], C[5], C[7]], t = (pts, w) => tube(p, pts.map(([u, v]) => [x + u * s, y + v * s]), (q) => w(q) * s, R, { a, hot });
  const b = Math.sin(ph) * 3, hy = -44 + b;
  for (const [ox, off, back] of [[-22, 0, 1], [20, 1.4, 1], [-18, 2.4, 0], [24, 3.8, 0]]) {
    const g = Math.sin(ph + off), k = Math.max(0, Math.cos(ph + off)), kx = ox + g * 13, fy = -k * 14;
    t(bez(ox, hy + 8, ox + g * 4, hy + 18, kx + 3 - k * 6, hy + 26, kx + 4 - k * 7, hy + 30, 8), (q) => 5.4 - q * 2.2);
    t(bez(kx + 4 - k * 7, hy + 30, kx + 2 - k * 10, hy + 34, kx - 2 - k * 4, fy - 6, kx + g * 5, fy, 8), (q) => 3.2 - q * 1 + (q > 0.85 ? 1.6 : 0));
  }
  t(bez(-30, hy, -14, hy - 4, 10, hy - 3, 30, hy - 2, 18), (q) => 11.5 + Math.sin(q * PI) * 2 - (q > 0.9 ? (q - 0.9) * 40 : 0));
  t(bez(26, hy - 2, 36, hy - 12, 40, hy - 22, 46, hy - 32, 14), (q) => 9 - q * 3.4);
  t(bez(44, hy - 33, 50, hy - 32, 56, hy - 26, 62, hy - 20, 10), (q) => 5.6 - q * 2);
  p.tri(x + 45 * s, y + (hy - 36) * s, x + 49 * s, y + (hy - 36) * s, x + 46 * s, y + (hy - 46) * s, C[6], a);
  p.circle(x + 51 * s, y + (hy - 30) * s, 1.6 * s, WHITE, a);
  // mane and tail of blown frost
  for (let i = 0; i < 9; i++) { const u = i / 8, mx = 44 - 18 * u, my = hy - 38 + 26 * u; t(bez(mx, my, mx - 8, my - 4, mx - 16, my + Math.sin(ph + i) * 4, mx - 24 - rand(i, 2) * 8, my + 2 + Math.sin(ph * 1.3 + i) * 5, 8), (q) => 2.4 * (1 - q)); }
  for (let i = 0; i < 6; i++) t(bez(-31, hy - 2, -44, hy - 10, -52, hy + Math.sin(ph + i) * 6, -62 - i * 3, hy + 6 + i * 3 + Math.sin(ph * 1.4 + i) * 5, 8), (q) => 2.8 * (1 - q));
  p.glow(x, y + hy * s, 60 * s, C[5], 0.4 * a);
}

/** Ice spike for grow(). */
export function spike(C) { const DIM = [C[0], C[0], C[1], C[2], C[3], C[4], C[5], C[6]]; return (p, s, h, white) => crystal(p, s.x, s.base ?? 0, h, s.w, s.lean * (h / Math.max(1, s.h)), s.back ? DIM : C, { white }); }
