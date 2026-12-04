import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri time cut", desc: "A gold cut lands and stops; its violet twin opens inside it like a minute hand, then both shatter into clock ticks.",
  size: [208, 208], origin: [104, 164], duration: 1.1, hit: 0.18, options: { palette: GOLD, accent: LAPIS, seed: 51 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.18;
  cut(k, { t0: 0.08, cx: -6, cy: -72, R: 82, sy: 0.9, rot: -0.3, a0: -2.1, span: 3.0, W: 24, sweep: 0.11, hold: 0.22, trail: 0.2, shave: 16 });
  cut(k, { t0: 0.12, cx: -6, cy: -72, R: 60, sy: 0.9, rot: 0.9, a0: -2.1, span: 2.6, W: 12, sweep: 0.1, hold: 0.22, trail: 0.2, ramp: A, echo: false });
  k.back(0.08, 0.9, (p, u, t) => dial(p, -6, -72, 74, 1, -1.2, -PI / 2 + Math.min(1, u * 4) * TAU * 0.7, A, 0.8 * clamp(u * 8) * (1 - smooth(0.6, 1, u)), { w: 2 }));
  flash(k, HIT, 50, -60, 52); burst(k, HIT, 44, -60, { n: 34, spread: PI, v: [80, 320], cols: [C[6], WHITE, A[6]] });
  k.at(0.5, () => { for (let i = 0; i < 36; i++) { const g = (i / 36) * TAU; k.ps.spawn(P.STREAK, -6 + Math.cos(g) * 60, -72 + Math.sin(g) * 60, Math.cos(g) * 130, Math.sin(g) * 130, 0.35, i % 2 ? C[6] : A[6]); } }); flash(k, 0.5, -6, -72, 36, { rays: false }); shock(k, HIT, { r: 84, dur: 0.4, th: 5, sy: 0.24 });
});
