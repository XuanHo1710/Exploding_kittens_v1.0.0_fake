// Seraphina: aurora teal, rose and violet over starlight. Constellations, feathers, ribbons, voices.
import { taper, scrap, clamp, lerp, fit, hex, mix, PI, TAU, WHITE, rand, noise, fbm, fract } from "./_kit.js";

export const STAR = ["#0c1030", "#1a2c66", "#2c5ca8", "#48a4d8", "#7ad8ec", "#b8f4f4", "#ecfffa", "#ffffff"];
export const ROSE = ["#260a2c", "#541a52", "#94347e", "#d85ca0", "#ff92b8", "#ffc4d4", "#fff0f2", "#ffffff"];
export const VIOLET = ["#160a3c", "#2e1c74", "#5438b0", "#8464e0", "#b098ff", "#d6c8ff", "#f2ecff", "#ffffff"];
export const PLUME = ["#94347e", "#d6c8ff", "#f4f2ff", "#ffffff"];
const T = fit(STAR, 8), RO = fit(ROSE, 8), V = fit(VIOLET, 8);
/** Aurora colour at q 0..1 (teal, violet, rose), ramp step i. */
const STEP = [0, 1, 2, 2, 3, 4, 5, 7];
export const aur = (q, n) => { const i = STEP[n]; const u = fract(q) * 3; return u < 1 ? mix(T[i], V[i], u) : u < 2 ? mix(V[i], RO[i], u - 1) : mix(RO[i], T[i], u - 2); };

/** A four-pointed star with a soft heart. */
export function star(p, x, y, r, ang, c, a) {
  for (let i = 0; i < 4; i++) { const g = ang + (i * PI) / 2, L = i % 2 ? r * 0.72 : r; taper(p, x, y, x + Math.cos(g) * L, y + Math.sin(g) * L, r * 0.3, (u) => (u < 0.5 ? WHITE : c), a); }
  p.circle(x, y, r * 0.2, WHITE, a); p.glow(x, y, r * 1.5, c, 0.6 * a);
}

/** A constellation: pts joined by thin light, grown to g. */
export function constel(p, pts, links, g, c, a, r = 4) {
  links.forEach(([i, j], k) => { const q = clamp(g * links.length - k); if (q <= 0) return; const [x0, y0] = pts[i], [x1, y1] = pts[j]; p.line(x0, y0, lerp(x0, x1, q), lerp(y0, y1, q), WHITE, a * 0.9); p.glowLine(x0, y0, lerp(x0, x1, q), lerp(y0, y1, q), 5, c, 0.4 * a); });
  pts.forEach(([x, y], i) => { const q = clamp(g * pts.length * 1.2 - i); if (q > 0) star(p, x, y, r * (1.4 - 0.4 * q) * (i % 3 ? 1 : 1.5), 0, c, a * q); });
}

/** An aurora curtain hanging from (x, y) across w, h tall: folds wave with t; q0 shifts its colour. */
export function aurora(p, x, y, w, h, t, a, q0 = 0, seed = 1) {
  for (let dx = -w; dx <= w; dx += 1) {
    const e = 1 - Math.pow(Math.abs(dx) / w, 2.4), yy = y + Math.sin(dx * 0.035 + t * 1.6 + seed) * h * 0.1 + Math.sin(dx * 0.011 + seed) * h * 0.12, fold = noise(dx * 0.09 + Math.sin(dx * 0.03 + t) * 2, t * 0.7 + seed), hh = h * (0.6 + 0.5 * fold) * e;
    for (let d = 0; d < hh; d += 1) { const v = d / hh, k = a * e * (0.2 + 0.8 * fold) * (1 - v) * (v < 0.06 ? 0.6 : 1); if (k < 0.04) continue; p.blend(x + dx, yy - d, aur(q0 + dx / w * 0.3 + v * 0.45, v < 0.12 ? 6 : 5), k); if (((dx + d) & 3) === 0) p.light(x + dx, yy - d, aur(q0 + dx / w * 0.3 + v * 0.45, 3), 0.35 * k); }
  }
}

/** A silk ribbon through points: two faces, aurora-coloured, w half-width. */
export function ribbon(p, pts, w, t, a, q0 = 0, from = 0, to = 1) {
  const n = pts.length - 1;
  for (let i = Math.floor(from * n); i < to * n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, u = i / n, tw = Math.sin(u * 11 + t * 5), ww = w * (0.25 + 0.75 * Math.abs(tw)) * Math.sin(clamp((u - from) / Math.max(0.01, to - from)) * PI) ** 0.5;
    for (let d = 0; d < l; d += 0.6) for (let q = -ww; q <= ww; q += 0.6) { const v = q / Math.max(0.5, ww); p.dot(x0 + (x1 - x0) * d / l + nx * q, y0 + (y1 - y0) * d / l + ny * q, Math.abs(v) > 0.86 ? WHITE : aur(q0 + u * 0.8, tw > 0 ? (v < -0.2 ? 6 : 5) : v < 0 ? 4 : 3), a); }
    if (i % 4 === 0) p.glow(x0, y0, w * 2.4, aur(q0 + u * 0.8, 4), 0.22 * a);
  }
}

/** A great wing of feathers opening from (x, y) to the side s, spread 0..1. */
export function wing(p, x, y, s, R, open, t, a, q0 = 0, n = 13, hot = 0) {
  for (let i = n - 1; i >= 0; i--) { const u = i / (n - 1), g = -PI / 2 + s * (0.2 + (1.75 * u) * open) + Math.sin(t * 5 + i) * 0.02, L = R * (1 - 0.42 * u) * (0.35 + 0.65 * open); const c = hot ? [WHITE, WHITE, WHITE, WHITE] : [aur(q0 + u * 0.6, 2), aur(q0 + u * 0.6, 4), aur(q0 + u * 0.6, 5), aur(q0 + u * 0.6 + 0.06, 6)]; const mx = x + Math.cos(g) * L * 0.62, my = y + Math.sin(g) * L * 0.62; scrap(p, "feather", mx, my, L * 0.42, g, c, a); if (i % 3 === 0) p.glow(mx, my, L * 0.4, aur(q0 + u * 0.5, 4), 0.1 * a); }
}
