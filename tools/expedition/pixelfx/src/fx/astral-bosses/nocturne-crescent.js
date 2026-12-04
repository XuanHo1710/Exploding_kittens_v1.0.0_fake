import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne crescent", desc: "A moon-silver scythe of light swings through, leaves a thin violet moon hanging, and the moon closes like an eye.",
  size: [288, 240], origin: [130, 198], duration: 1.1, hit: 0.2, options: { palette: NIGHT, accent: ROSE, seed: 122 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.2, M = fit(MOON, 8);
  cut(k, { t0: 0.08, cx: -16, cy: -82, R: 104, sy: 0.9, rot: -0.25, a0: -2.2, span: 3.3, W: 30, sweep: 0.13, hold: 0.06, trail: 0.3, shave: 18, ramp: M });
  cut(k, { t0: 0.11, cx: -18, cy: -82, R: 118, sy: 0.9, rot: -0.25, a0: -2.0, span: 3.0, W: 12, sweep: 0.13, hold: 0.04, trail: 0.3, ramp: A, echo: false });
  k.back(0.2, 0.95, (p, u, t) => moon(p, 12, -84, 60, 0.02 + 0.1 * u, 0.2, C, clamp(u * 6) * (1 - smooth(0.5, 1, u)), 0.7)); scraps(k, HIT, "thread", 70, -40, { n: 14, spread: 1.6, v: [60, 240], s: [8, 16], c: WING, g: 0.2, life: [0.4, 0.7] });
  flash(k, HIT, 76, -30, 46); shock(k, HIT, { x: 76, r: 84, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 76, -30, { n: 36, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
