// Chronos Khepri: gold, lapis violet and amber sand. Clock dials, hourglasses, scarabs, the sun disc.
import { taper, tube, bez, clamp, fit, hex, PI, TAU, WHITE, rand, noise, fract } from "./_kit.js";

export const GOLD = ["#241204", "#4c2708", "#86500c", "#c08016", "#eab232", "#ffdb6a", "#fff3b8", "#ffffff"];
export const LAPIS = ["#0c0a26", "#1c1650", "#362a90", "#5a48cc", "#8a7af4", "#bcb2ff", "#e6e2ff", "#ffffff"];
export const SAND = ["#2c1a0c", "#54351a", "#86592c", "#b58446", "#d9ae6c", "#f0d29a", "#fceccb", "#ffffff"];
export const BUG = ["#1c1650", "#5a48cc", "#eab232", "#fff3b8"];

/** A clock face: n ticks, hands at angles h (hours) and m (minutes). sy squashes it onto the floor. */
export function dial(p, x, y, r, sy, h, m, C, a, { ticks = 12, w = 2, rim = true, hands = true } = {}) {
  const at = (g, d) => [x + Math.cos(g) * d, y + Math.sin(g) * d * sy];
  if (rim) for (let g = 0; g < TAU; g += 0.9 / r) { const [px, py] = at(g, r), [qx, qy] = at(g, r * 0.93); p.circle(px, py, w * 0.5, C[6], a); p.dot(qx, qy, C[4], a); }
  for (let i = 0; i < ticks; i++) { const g = (i / ticks) * TAU - PI / 2, big = i % 3 === 0; p.beam(...at(g, r * (big ? 0.74 : 0.82)), ...at(g, r * 0.91), big ? w * 1.5 : w * 0.8, big ? C[7] : C[5], a); }
  if (!hands) return;
  taper(p, x, y, ...at(m, r * 0.82), w * 2.2, (u) => (u > 0.5 ? WHITE : C[6]), a);
  taper(p, x, y, ...at(h, r * 0.54), w * 3, C[5], a);
  p.circle(x, y, w * 1.8, WHITE, a);
  p.glowLine(x, y, ...at(m, r * 0.8), w * 4 + 4, C[5], 0.4 * a);
}

/** An hourglass standing at (x, y = its middle), half height H, sand level q (0 full on top, 1 all fallen), turned by ang. */
export function hourglass(p, x, y, H, q, ang, C, a, hot = 0) {
  const c = Math.cos(ang), s = Math.sin(ang), W = H * 0.62, L = H * 1.1;
  p.shade(x - L * 1.1, y - L * 1.1, x + L * 1.1, y + L * 1.1, (px, py, o) => {
    const dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c, av = Math.abs(v) / H;
    if (av > 1.08) return;
    if (av > 0.93) { if (Math.abs(u) > W * 1.08) return; o.a = a; o.c = hot ? WHITE : av > 1.03 ? C[2] : u < 0 ? C[6] : C[4]; return; }
    if (Math.abs(Math.abs(u) - W * 0.94) < Math.max(1, H * 0.035)) { o.a = a; o.c = hot ? WHITE : u < 0 ? C[6] : C[3]; return; }
    const g = W * 0.84 * (0.07 + 0.93 * Math.pow(av, 0.75)), e = Math.abs(u) / g;
    if (e > 1) return;
    const up = v < 0, level = up ? -H * 0.9 * (1 - q) * 0.95 : H * 0.9 - H * 0.86 * q, full = up ? v > level : v > level + Math.abs(u) * 0.3 - H * 0.1 * q;
    if (Math.abs(u) < 1 && v > 0 && q < 1) { o.a = a; o.c = C[6]; return; }
    o.a = a * (full ? 1 : 0.4); o.c = hot ? WHITE : e > 0.86 ? C[7] : full ? (e < 0.4 ? C[5] : C[4]) : u < -g * 0.4 ? C[6] : C[2];
    o.k = full ? 0.18 * a : 0.06 * a; o.l = C[5];
  });
}

/** The sun disc: round heart, n rays with hooked tips, turning. */
export function sun(p, x, y, r, t, C, a, n = 16, sy = 1) {
  for (let i = 0; i < n; i++) { const g = (i / n) * TAU + t, L = r * (i % 2 ? 1.34 : 1.62), w = r * 0.11; const cx = Math.cos(g), cy = Math.sin(g); p.tri(x + cx * r * 1.02 - cy * w, y + (cy * r * 1.02 + cx * w) * sy, x + cx * r * 1.02 + cy * w, y + (cy * r * 1.02 - cx * w) * sy, x + cx * L, y + cy * L * sy, i % 2 ? C[4] : C[6], a); }
  p.shade(x - r, y - r * sy, x + r, y + r * sy, (px, py, o) => { const d = Math.hypot(px - x, (py - y) / sy) / r; if (d > 1) return; o.a = a; o.c = d > 0.9 ? C[7] : d > 0.8 ? C[3] : d > 0.5 ? C[5] : d > 0.3 ? C[6] : WHITE; o.l = C[5]; o.k = 0.3 * a; });
  p.glow(x, y, r * 2.6, C[5], 0.6 * a);
}

/** A rolling sand wave: a solid back slope, a steep curling face, its lip hanging forward. x = foot of the face, h height. */
export function dune(p, x, y, h, C, a, t, w = 1.6) {
  if (h < 2) return;
  const L = h * w, top = (dx) => h * Math.pow(Math.sin(clamp((dx + L) / L) * PI * 0.5), 1.4);
  // the lee face: a hollow curve from the lip down to a long sand apron
  const F = h * 0.95, face = (dx) => h * Math.pow(1 - clamp(dx / F), 2.6);
  for (let dx = -L; dx <= F; dx += 1) {
    const hh = dx < 0 ? top(dx) : face(dx), under = 0;
    const n0 = noise((x + dx) * 0.06, 4) * 4;
    for (let d = under; d <= hh; d += 1) {
      const v = d / Math.max(1, hh), s = fract((d * 0.07 - dx * 0.035 - t * 3 + n0 * 0.1)), lip = hh - d;
      p.dot(x + dx, y - d, lip < 2 ? C[7] : lip < 4 ? C[6] : s < 0.16 ? C[6] : s < 0.5 ? C[5] : v < 0.3 ? C[3] : C[4], a * (v < 0.12 ? 0.75 : 1));
    }
  }
  // the curl: a hook of spray thrown over the lip
  for (let g = 0; g < 2.9; g += 0.02) { const r = h * 0.3 * (1 - g * 0.12), th = h * 0.1 * (1 - g / 3.1) + 1; p.circle(x + h * 0.06 + Math.sin(g) * r, y - h + r - Math.cos(g) * r, th, g < 0.8 ? C[6] : C[7], a); }
}
