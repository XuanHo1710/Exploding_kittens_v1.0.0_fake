import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan tsunami", desc: "A towering wall of water curls over with coral in its belly, hangs, and folds across the whole field.",
  size: [384, 304], origin: [192, 270], duration: 1.7, hit: 0.75, options: { palette: SEA, accent: CORAL, seed: 74 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.75, FOAM = hex("#c8eef2");
  const xAt = (t) => lerp(-250, 130, ease.inOutCubic(clamp((t - 0.02) / 1.1))), hAt = (t) => 214 * ease.outCubic(clamp(t / 0.5)) * (1 - 0.72 * smooth(HIT, 1.35, t));
  k.back(0, 1.6, (p, u, t) => { const x = xAt(t), f = 1 - smooth(1.2, 1.5, t); wave(p, x - 40, 2, hAt(t) * 0.86, [C[0], C[0], C[1], C[1], C[2], C[3], C[4], C[5]], f, t + 1, { w: 1.6, seed: 5 }); pool(p, x, 4, 180, 30, C[5], 0.7 * f); });
  k.front(0, 1.6, (p, u, t) => wave(p, xAt(t), 8, hAt(t), C, 1 - smooth(1.2, 1.52, t), t, { w: 1.5 }));
  k.every(0.1, 1.3, 190, () => { const x = xAt(k.t), h = hAt(k.t); k.fl.add("drop", x + R.range(0, h * 0.4), -h * R.range(0.5, 1), R.range(40, 220), R.range(-120, 60), { c: DROP, s: R.range(2, 6), g: 0.9, drag: 0.4, life: 0.7 }); k.ps.spawn(P.DUST, x + R.range(-20, 60), -R.range(0, 14), R.range(60, 220), -R.range(10, 60), R.range(0.4, 0.8), FOAM, R.range(4, 9)); });
  flash(k, HIT, 60, -60, 80); shock(k, HIT, { x: 40, r: 150, dur: 0.5, th: 12, sy: 0.2 }); burst(k, HIT, 60, -20, { n: 50, v: [120, 420], spread: 1.2, cols: [WHITE, C[6], A[5]] });
  scraps(k, HIT, "drop", 50, -6, { n: 70, v: [168, 420], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 50, { n: 24, col: FOAM, v: [60, 200] });
});
