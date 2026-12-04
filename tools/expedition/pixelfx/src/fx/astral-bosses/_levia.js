// Leviathan Sovereign: abyss blue, teal, coral red, foam. Whirlpools, wave curls, fangs, scales.
import { taper, tube, bez, clamp, lerp, fit, hex, PI, TAU, WHITE, rand, noise, fbm, fract } from "./_kit.js";

export const SEA = ["#04122a", "#0a2a54", "#10528a", "#1884b4", "#34b8cc", "#7ae4e0", "#ccfaf2", "#ffffff"];
export const CORAL = ["#2a0814", "#5c1224", "#a0283a", "#e04c50", "#ff8268", "#ffb896", "#ffe6d2", "#ffffff"];
export const DROP = ["#10528a", "#34b8cc", "#ccfaf2", "#ffffff"];

/** A standing sheet of water from x0 to x1: height h(x), foam on top, streaks running up it. */
export function sheet(p, x0, x1, y, h, C, a, t, { foam = 4, seed = 1 } = {}) {
  for (let x = Math.ceil(x0); x < x1; x += 1) {
    const hh = h(x);
    if (hh < 1) continue;
    const j = noise(x * 0.16, t * 4 + seed) * 4;
    for (let d = 0; d <= hh + j; d += 1) {
      const top = hh + j - d, v = d / (hh + j), s = fract(d * 0.035 - t * 2.2 + noise(x * 0.07, seed) * 2), n = fbm(x * 0.045 + d * 0.02 + seed, d * 0.03 - t * 3);
      p.dot(x, y - d, top < foam * (0.5 + n) ? C[7] : top < foam * 2.4 * n + 2 ? C[6] : s < 0.1 ? C[5] : n > 0.62 ? C[4] : v < 0.25 ? C[2] : n < 0.3 ? C[2] : C[3], a * (0.82 + 0.18 * v));
    }
  }
}

/** A breaking wave moving right: x = its foot, h its height. Hollow face, ribs of light, a lip that throws foam. */
export function wave(p, x, y, h, C, a, t, { w = 2, seed = 1 } = {}) {
  if (h < 3) return;
  const L = h * w;
  for (let d = 0; d <= h; d += 1) {
    const v = d / h, xl = x - L * (1 - Math.pow(v, 0.62)) - h * 0.2 * v, xr = x - h * 0.42 * Math.sin(Math.min(1, v * 1.12) * PI) * (1 - v * 0.2) + h * 0.34 * Math.pow(v, 3);
    for (let px = xl; px <= xr; px += 1) {
      const q = (px - xl) / Math.max(1, xr - xl), near = xr - px, s = fract(d * 0.03 + px * 0.012 - t * 2 + noise(px * 0.05, seed) * 1.2), n = fbm(px * 0.04 + seed, d * 0.03 - t * 2.4), topd = (px - xl) * 0.5;
      p.dot(px, y - d, topd < 3 + n * 5 ? C[7] : topd < 7 + n * 8 ? C[6] : near < h * 0.07 ? C[5] : near < h * 0.2 ? (s < 0.3 ? C[6] : C[4]) : s < 0.1 ? C[5] : n > 0.56 ? C[4] : n < 0.42 ? C[2] : C[3], a * (v < 0.06 ? 0.7 : 1));
    }
  }
  // the lip: a hook falling over the hollow
  for (let g = -0.5; g < 2.5; g += 0.01) {
    const r = h * 0.3, th = h * 0.085 * Math.pow(1 - Math.max(0, g) / 2.7, 0.7) + 1.2, cx = x + h * 0.08 + Math.sin(g) * r * 1.2, cy = y - h * 0.98 + r - Math.cos(g) * r, nx = Math.sin(g), ny = -Math.cos(g);
    for (let d = -th; d <= th * 0.5; d += 0.7) { const v = (d + th) / (th * 1.5); p.dot(cx + nx * d, cy + ny * d, v > 0.6 ? C[7] : v > 0.35 ? C[6] : C[4], a); }
  }
  for (let i = 0; i < 26; i++) { const g = 1.5 + rand(i, seed) * 1.1, r = h * 0.3, q = fract(t * 2.2 + rand(i, seed, 2)); p.circle(x + h * 0.08 + Math.sin(g) * r * 1.2 + q * h * 0.16, y - h * 0.98 + r - Math.cos(g) * r + q * q * h * 0.5, 2.6 * (1 - q) + 0.6, i % 3 ? C[7] : C[6], a * (1 - q)); }
  p.glow(x, y - h * 0.5, h * 0.6, C[5], 0.25 * a);
}

/** A whirlpool lying on the floor. */
export function whirl(p, x, y, rx, ry, C, a, t, arms = 4, speed = 1.6) {
  p.shade(x - rx, y - ry, x + rx, y + ry, (px, py, o) => {
    const dx = (px - x) / rx, dy = (py - y) / ry, d = Math.hypot(dx, dy);
    if (d > 1) return;
    const s = fract((Math.atan2(dy, dx) / TAU) * arms + Math.log(d + 0.05) * 1.6 + t * speed), n = noise(px * 0.14, py * 0.2 + t * 2);
    o.a = a * (d > 0.93 ? 0.8 : 1);
    o.c = d < 0.15 ? C[0] : s < 0.1 ? C[7] : s < 0.2 ? C[6] : s < 0.42 ? C[4] : s < 0.7 ? (n > 0.5 ? C[3] : C[2]) : C[1];
    if (s < 0.2) { o.l = C[5]; o.k = 0.22 * a; }
  });
}

/** A fanged jaw (upper dir -1, lower dir 1) closing on (x, y): open 0..1 wide, W half-width. */
export function jaw(p, x, y, W, open, dir, C, F, a, hot = 0) {
  const gap = open * W * 0.75, base = y + dir * gap;
  p.shade(x - W * 1.1, Math.min(base, base + dir * W * 0.75) - 2, x + W * 1.1, Math.max(base, base + dir * W * 0.75) + 2, (px, py, o) => {
    const u = (px - x) / W, v = ((py - base) * dir) / W;
    const arc = 0.62 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.08;
    if (v < -0.02 || v > arc || Math.abs(u) > 1) return;
    const sc = fract(u * 6 + (Math.floor(v * 12) % 2) * 0.5), sv = fract(v * 12);
    o.a = a; o.c = hot ? WHITE : v > arc - 0.05 ? C[0] : v < 0.1 ? F[3] : v < 0.16 ? F[4] : Math.hypot(sc - 0.5, sv - 0.2) > 0.52 ? C[2] : u < 0 ? C[4] : C[3];
  });
  for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9 * 2 - 1, big = i % 2 === 0 ? 1 : 0.6, tx = x + u * W * 0.9, L = W * 0.34 * big * (1 - Math.abs(u) * 0.35), hw = W * 0.085; p.tri(tx - hw, base, tx + hw, base, tx + u * 3, base - dir * L, hot ? WHITE : C[7], a); p.tri(tx, base, tx + hw, base, tx + u * 3, base - dir * L, hot ? WHITE : C[5], a); }
}

/** The serpent's body along points: teal scales, coral belly and fins. */
export function body(p, pts, w, C, F, a, { to = 1, from = 0, hot = 0, fins = true } = {}) {
  const N = pts.length - 1;
  if (fins) for (let i = Math.ceil(from * N) + 2; i < to * N - 2; i += 3) { const [x, y] = pts[i], [x2, y2] = pts[i + 1], l = Math.hypot(x2 - x, y2 - y) || 1, nx = (y2 - y) / l, ny = -(x2 - x) / l, s = ny < 0 ? 1 : -1, ww = w(i / N); p.tri(x + nx * s * ww * 0.7, y + ny * s * ww * 0.7, x2 + nx * s * ww * 0.7, y2 + ny * s * ww * 0.7, x + nx * s * ww * 1.9 - (x2 - x), y + ny * s * ww * 1.9 - (y2 - y), hot ? WHITE : F[3], a); }
  tube(p, pts, w, [C[0], C[1], C[2], C[3], C[4], C[6]], { a, to, from, hot, mark: (u, v, i, n) => (v > 0.62 && i > 0 ? i : Math.hypot(fract(n * 0.8 + (Math.floor((v + 1) * 4) % 2) * 0.5) - 0.5, fract((v + 1) * 4) - 0.5) > 0.5 ? Math.max(1, i - 1) : i) });
}
