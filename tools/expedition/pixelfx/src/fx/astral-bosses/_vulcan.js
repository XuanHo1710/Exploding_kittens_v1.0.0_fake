// Vulcan Titan: black iron and molten orange. Hammer, anvil, gears, furnace grates, slag.
import { taper, tube, bez, clamp, lerp, fit, hex, PI, TAU, WHITE, rand, noise, fbm, fract } from "./_kit.js";

export const LAVA = ["#180606", "#3c0c06", "#7a1a08", "#c43c0c", "#f07814", "#ffb438", "#ffe890", "#ffffff"];
export const IRON = ["#0c0a0e", "#1c191f", "#312c34", "#4b444c", "#6c6268", "#948a8c", "#c4bab6", "#f4ece4"];
export const SLAG = ["#180606", "#4b444c", "#c43c0c", "#ffb438"];
export const ROCK = ["#141014", "#2a242a", "#463c42", "#6c6064"];

/** The great hammer: haft end at (x, y), pointing along ang (head at the far end), s scale. Iron with a hot face. */
export function hammer(p, x, y, ang, L, s, C, I, a, hot = 0) {
  const c = Math.cos(ang), n = Math.sin(ang), hx = x + c * L, hy = y + n * L;
  p.beam(x, y, hx, hy, 7 * s, I[1], a); p.beam(x, y, hx, hy, 4 * s, I[4], a); p.beam(x - n * -1.2, y - 1.2, hx, hy - 1.2, 1.4 * s, I[6], a);
  const W = 34 * s, H = 21 * s;
  p.shade(hx - W * 1.3, hy - W * 1.3, hx + W * 1.3, hy + W * 1.3, (px, py, o) => {
    const dx = px - hx, dy = py - hy, u = dx * c + dy * n, v = -dx * n + dy * c, au = Math.abs(u) / H, av = Math.abs(v) / W;
    const chamfer = au > 1 || av > 1 || au + av > 1.62;
    if (chamfer) return;
    const face = av > 0.8, edge = au > 0.9 || av > 0.95 || au + av > 1.5, band = Math.abs(av - 0.42) < 0.07;
    o.a = a; o.c = hot ? WHITE : edge ? I[0] : face ? (v > 0 ? C[6] : C[5]) : band ? C[4] : u < -H * 0.3 ? I[5] : u < H * 0.25 ? I[3] : I[2];
    if (face || band) { o.l = C[5]; o.k = 0.5 * a; }
    if (!hot && !edge && !face && Math.abs(u) < H * 0.3 && av < 0.3 && (Math.abs(u) < 1.4 || Math.abs(v) < 1.4)) { o.c = C[5]; o.l = C[5]; o.k = 0.4; }
  });
  p.glow(hx, hy, W * 1.7, C[4], 0.35 * a);
}

/** A cog of radius r with n teeth, turned by g. sy squashes it. */
export function gear(p, x, y, r, n, g, C, a, { sy = 1, hole = 0.42, spokes = 5, hot = 0 } = {}) {
  p.shade(x - r, y - r * sy, x + r, y + r * sy, (px, py, o) => {
    const dx = px - x, dy = (py - y) / sy, d = Math.hypot(dx, dy) / r, an = Math.atan2(dy, dx) - g, tooth = Math.cos(an * n) > 0 ? 1 : 0.86;
    if (d > tooth) return;
    const rim = d > 0.7, hub = d < hole * 0.62, sp = Math.abs(Math.sin(an * spokes * 0.5)) < 0.2 / Math.max(0.25, d);
    if (!rim && !hub && !sp) return;
    if (d < 0.1) return;
    o.a = a; o.c = hot ? WHITE : d > tooth - 0.06 || (rim && d < 0.74) ? C[1] : dx + dy < 0 ? C[5] : C[3];
  });
}

/** A lump of molten slag: black crust over fire. */
export function slag(p, x, y, r, t, C, I, a, seed = 1) {
  p.shade(x - r, y - r, x + r, y + r, (px, py, o) => {
    const dx = px - x, dy = py - y, an = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / (r * (0.84 + 0.16 * Math.sin(an * 5 + seed) * Math.cos(an * 3 + seed * 2)));
    if (d > 1) return;
    const n = fbm(dx * 0.16 + seed * 7, dy * 0.16 + t * 0.8);
    o.a = a;
    if (n > 0.5 && n < 0.58) { o.c = WHITE; o.l = C[5]; o.k = 0.7; } else if (n > 0.45 && n < 0.63) { o.c = C[5]; o.l = C[4]; o.k = 0.5; } else o.c = d > 0.9 ? I[0] : dx + dy < -r * 0.3 ? I[4] : I[2];
  });
  p.glow(x, y, r * 2, C[4], 0.2 * a);
}

/** A tongue of fire standing at (x, y): height h, width w, seed. */
export function flame(p, x, y, h, w, t, C, a, seed = 1) {
  for (let d = 0; d < h; d += 1) {
    const v = d / h, sw = Math.sin(d * 0.08 - t * 12 + seed) * w * 0.35 * v, hw = w * Math.pow(1 - v, 0.6) * (0.5 + 0.7 * noise(d * 0.09 - t * 9, seed)) * (v < 0.15 ? 0.7 + v * 2 : 1);
    for (let q = -hw; q <= hw; q += 1) { const e = Math.abs(q) / Math.max(0.6, hw) + v * 0.75; p.dot(x + sw + q, y - d, e < 0.35 ? WHITE : e < 0.65 ? C[6] : e < 0.95 ? C[5] : e < 1.3 ? C[4] : C[3], a * (1.25 - v * 0.5)); }
  }
  p.glow(x, y - h * 0.35, h * 0.6 + w, C[4], 0.35 * a);
}

/** A chain along points: links alternate face and edge. hot 0..1 glows. */
export function chain(p, pts, r, I, C, a, to = 1, hot = 0) {
  let acc = 0, k = 0;
  const N = (pts.length - 1) * to;
  for (let i = 1; i < N; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0);
    acc += l;
    while (acc > r * 1.5) { acc -= r * 1.5; k++; const an = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(an), s = Math.sin(an);
      if (k % 2) p.shade(x1 - r * 1.3, y1 - r * 1.3, x1 + r * 1.3, y1 + r * 1.3, (px, py, o) => { const u = ((px - x1) * c + (py - y1) * s) / (r * 1.15), v = (-(px - x1) * s + (py - y1) * c) / (r * 0.8), d = Math.hypot(u, v); if (d > 1 || d < 0.5) return; o.a = a; o.c = hot > 0.6 ? C[6] : d > 0.88 ? I[0] : v < 0 ? (hot ? C[5] : I[6]) : hot ? C[3] : I[3]; });
      else { p.beam(x1 - c * r * 0.9, y1 - s * r * 0.9, x1 + c * r * 0.9, y1 + s * r * 0.9, r * 0.75, I[0], a); p.beam(x1 - c * r * 0.8, y1 - s * r * 0.8, x1 + c * r * 0.8, y1 + s * r * 0.8, r * 0.4, hot ? C[5] : I[5], a); } }
  }
}

/** A wall of melt rolling right: like a wave, but crusted black with fire in the cracks. */
export function melt(p, x, y, h, C, I, a, t) {
  if (h < 3) return;
  for (let dx = -h * 1.8; dx <= h * 0.5; dx += 1) {
    const u = dx < 0 ? 1 + dx / (h * 1.8) : 1 - Math.pow(dx / (h * 0.5), 2), hh = h * Math.pow(Math.max(0, u), 0.7) * (0.9 + 0.14 * noise((x + dx) * 0.09, t * 2));
    for (let d = 0; d <= hh; d += 1) { const n = fbm((x + dx) * 0.05 - t * 2.4, d * 0.07 + t), v = hh - d, f = n > 0.46 && n < 0.56; p.dot(x + dx, y - d, v < 2.5 ? C[6] : f ? (n > 0.49 && n < 0.53 ? WHITE : C[5]) : n >= 0.56 ? C[4] : dx > 0 ? I[3] : I[1], a); if (f && ((dx + d) & 7) === 0) p.light(x + dx, y - d, C[5], 0.5 * a); }
  }
  p.glow(x, y - h * 0.4, h * 1.3, C[4], 0.5 * a);
}
