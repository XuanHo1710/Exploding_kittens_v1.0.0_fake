// Nocturne Weaver: violet, magenta and moon silver. Webs, crescents, needles, silk, moths.
import { taper, tube, bez, clamp, lerp, fit, hex, PI, TAU, WHITE, rand, noise, fract } from "./_kit.js";

export const NIGHT = ["#0c0618", "#1e0e3c", "#3c1c74", "#6a34b4", "#a05ce4", "#d098ff", "#f0d8ff", "#ffffff"];
export const ROSE = ["#1c0418", "#480a38", "#8c1860", "#d03088", "#ff66b0", "#ffa8d2", "#ffe2f0", "#ffffff"];
export const MOON = ["#1a1e36", "#363e64", "#5c6896", "#8c9ac4", "#bac6e6", "#dde6f8", "#f4f8ff", "#ffffff"];
export const WING = ["#1e0e3c", "#6a34b4", "#d098ff", "#ffffff"];

/** A spider's web: n spokes, rings of sagging thread, grown to g. sy lays it on the floor. */
export function web(p, x, y, r, sy, g, spin, C, a, { n = 12, rings = 6, w = 1.4 } = {}) {
  const at = (i, d) => { const q = spin + (i / n) * TAU; return [x + Math.cos(q) * d, y + Math.sin(q) * d * sy]; };
  for (let i = 0; i < n; i++) { const [ex, ey] = at(i, r * Math.min(1, g * 1.5) * (0.92 + 0.08 * rand(i, 3))); p.beam(x, y, ex, ey, w, C[6], a); }
  for (let k = 1; k <= rings; k++) {
    const d = r * (k / rings) * 0.94, on = clamp(g * (rings + 1) - k);
    if (on <= 0) continue;
    for (let i = 0; i < n * on; i++) {
      const [x0, y0] = at(i, d), [x1, y1] = at(i + 1, d), [mx, my] = at(i + 0.5, d * 0.88);
      let px = x0, py = y0;
      for (let j = 1; j <= 6; j++) { const t = j / 6, m = 1 - t, qx = m * m * x0 + 2 * m * t * mx + t * t * x1, qy = m * m * y0 + 2 * m * t * my + t * t * y1; p.beam(px, py, qx, qy, w * 0.8, k % 2 ? C[5] : C[6], a); px = qx; py = qy; }
      if ((i + k) % 3 === 0) p.circle(x0, y0, w * 1.1, WHITE, a);
    }
  }
}

/** A crescent moon of radius r; ph 0 = thin, 1 = full; turned by ang. */
export function moon(p, x, y, r, ph, ang, C, a, glow = 1) {
  const c = Math.cos(ang), s = Math.sin(ang), off = r * (0.25 + 1.75 * ph);
  p.shade(x - r, y - r, x + r, y + r, (px, py, o) => {
    const dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c, d = Math.hypot(u, v);
    if (d > r || (ph < 1 && Math.hypot(u + off - r * 0.0 - (ph < 0.02 ? 0 : 0), v) < r * 0.96 && u < r * 2 && off < r * 1.9)) return;
    let cr = 0; for (let i = 0; i < 7; i++) { const b = i * 2.4 + 0.6, rr = r * (0.2 + 0.6 * ((i * 5) % 7) / 7), q = Math.hypot(u - Math.cos(b) * rr, v - Math.sin(b) * rr) / (r * (0.1 + 0.05 * (i % 3))); if (q < 1) cr = q > 0.72 ? 2 : 1; }
    o.a = a; o.c = d > r - 1.2 ? C[7] : cr === 1 ? C[3] : cr ? C[4] : u + v * 0.4 > r * 0.2 ? C[6] : C[5];
    o.l = C[4]; o.k = 0.04 * a * glow;
  });
  p.glow(x, y, r * 1.9, C[3], 0.26 * a * glow);
}

/** A silver needle from tail to point, with a thread behind it. */
export function needle(p, x, y, ang, L, C, M, a, thread = 0, t = 0, hot = 0) {
  const c = Math.cos(ang), s = Math.sin(ang);
  taper(p, x - c * L, y - s * L, x, y, 4.4, hot ? WHITE : (u) => (u > 0.5 ? M[7] : M[5]), a);
  p.ring(x - c * L, y - s * L, 3, 1.2, M[6], a);
  if (thread > 0) { let px = x - c * L, py = y - s * L; for (let i = 1; i <= 14; i++) { const d = L + (i / 14) * thread, w = Math.sin(i * 0.8 + t * 10) * i * 0.4, qx = x - c * d - s * w, qy = y - s * d + c * w; p.line(px, py, qx, qy, i < 5 ? C[6] : C[4], a * (1 - i / 18)); px = qx; py = qy; } }
  p.glow(x, y, 16, C[5], 0.5 * a);
}

/** A great spider leg reaching from (x0, y0) over a knee down to (x1, y1). */
export function leg(p, x0, y0, x1, y1, h, w, C, a, to = 1, hot = 0) {
  const kx = lerp(x0, x1, 0.45), ky = Math.min(y0, y1) - h;
  tube(p, bez(x0, y0, lerp(x0, kx, 0.5), ky + h * 0.2, kx, ky - 2, kx, ky, 16).concat(bez(kx, ky, lerp(kx, x1, 0.6), ky + h * 0.1, x1, lerp(ky, y1, 0.5), x1, y1, 22)), (u) => w * (1.05 - u * 0.95), [C[0], C[1], C[2], C[3], C[4], C[6]], { a, to, hot, mark: (u, v, i) => (Math.abs(fract(u * 7) - 0.5) < 0.1 ? 5 : i) });
}
