import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina star blade", desc: "A blade of drawn starlight falls in a long arc, and the stars along its path go off one after another.",
  size: [288, 256], origin: [136, 212], duration: 1.2, hit: 0.22, options: { palette: STAR, accent: ROSE, seed: 142 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.22, V = fit(VIOLET, 8);
  cut(k, { t0: 0.08, cx: -20, cy: -86, R: 112, sy: 0.92, rot: 0.1, a0: -2.1, span: 3.2, W: 30, sweep: 0.14, hold: 0.08, trail: 0.3, shave: 20 });
  cut(k, { t0: 0.1, cx: -22, cy: -86, R: 124, sy: 0.92, rot: 0.1, a0: -2.0, span: 3.0, W: 10, sweep: 0.14, hold: 0.06, trail: 0.34, ramp: A, echo: false }); cut(k, { t0: 0.12, cx: -18, cy: -86, R: 92, sy: 0.92, rot: 0.1, a0: -2.0, span: 2.9, W: 8, sweep: 0.14, hold: 0.06, trail: 0.34, ramp: V, echo: false });
  k.front(0.2, 1.05, (p, u, t) => { for (let i = 0; i < 9; i++) { const g = -2.0 + (i / 8) * 2.9 + 0.1, at = 0.24 + i * 0.05, q = (t - at) / 0.34; if (q < 0 || q > 1) continue; star(p, -20 + Math.cos(g) * 116, -86 + Math.sin(g) * 106, 24 * Math.sin(Math.min(1, q * 1.6) * PI) + 2, q * 1.5, aur(i / 9, 5), 1 - q * q); } });
  scraps(k, HIT, "feather", 70, -40, { n: 16, spread: 1.6, v: [60, 220], s: [6, 11], c: PLUME, g: 0.15, drag: 1.6, sway: 30, life: [0.5, 0.8] });
  flash(k, HIT, 78, -30, 49); shock(k, HIT, { x: 78, r: 90, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 78, -30, { n: 40, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
