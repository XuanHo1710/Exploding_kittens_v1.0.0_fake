import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri clock hand", desc: "A giant clock stands on the floor and its long hand sweeps the whole field like a blade of noon light.",
  size: [384, 168], origin: [192, 96], duration: 1.2, hit: 0.36, options: { palette: GOLD, accent: LAPIS, seed: 45 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.36;
  const ang = (t) => -2.5 + 5.0 * ease.inOutCubic(clamp((t - 0.1) / 0.5));
  k.back(0, 1.1, (p, u, t) => { const a = clamp(t / 0.12) * (1 - smooth(0.8, 1.1, t)); dial(p, 0, 0, 176, 0.36, 0, 0, C, a, { hands: false, w: 2.4 }); dial(p, 0, 0, 104, 0.36, 0, 0, A, a * 0.8, { hands: false, w: 1.8, ticks: 24 }); pool(p, 0, 0, 180, 64, C[4], 0.4 * a); });
  k.front(0.04, 1.0, (p, u, t) => { const g = ang(t), a = clamp((t - 0.04) / 0.08) * (1 - smooth(0.72, 0.95, t)), at = (q, r) => [Math.cos(q) * r, Math.sin(q) * r * 0.36]; for (let j = 46; j > 0; j--) { const q = ang(t - j * 0.0045), s = 1 - j / 46; p.beam(...at(q, 30), ...at(q, 178), 4, j < 8 ? C[6] : j < 22 ? C[5] : A[4], a * s * 0.7); } const [hx, hy] = at(g, 182), nx = -Math.sin(g), ny = Math.cos(g) * 0.36; p.poly([[hx, hy - 8], [Math.cos(g) * 120 + nx * 13, Math.sin(g) * 120 * 0.36 + ny * 13 - 8], [0, -8], [Math.cos(g) * 120 - nx * 13, Math.sin(g) * 120 * 0.36 - ny * 13 - 8]], C[6], a); p.beam(0, -8, hx, hy - 8, 3, WHITE, a); p.circle(0, -8, 10, C[5], a); p.circle(0, -8, 5, WHITE, a); p.glowLine(0, -8, hx, hy - 8, 26, C[5], 0.7 * a); });
  k.every(0.1, 0.6, 190, () => { const g = ang(k.t), r = R.range(60, 180); k.ps.spawn(P.SPARK, Math.cos(g) * r, Math.sin(g) * r * 0.36, -Math.sin(g) * 160, -R.range(40, 160), R.range(0.2, 0.5)); });
  flash(k, HIT, 150, -8, 40); shock(k, HIT, { r: 184, dur: 0.45, th: 6, sy: 0.36, hot: false }); roll(k, HIT, 0, { n: 24, col: hex("#d9ae6c"), v: [80, 220], jx: 50 });
});
