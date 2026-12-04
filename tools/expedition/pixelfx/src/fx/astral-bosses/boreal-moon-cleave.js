import { stage, cut, flash, burst, scraps, roll, shock, crackWeb, drawCracks, pool, clamp, ease, smooth, fit, hex, PI, WHITE } from "./_kit.js";
import { ICE, VIOLET, SHARD } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal half-moon cleave", desc: "A wide half-moon of blue steel, violet along its back, carved from sky to floor; the cut hangs in the air and frosts over.",
  size: [304, 240], origin: [140, 204], duration: 1.1, hit: 0.2, options: { palette: ICE, seed: 18 },
}, (k) => {
  const HIT = 0.2, V = fit(VIOLET, 8), C = k.C, web = crackWeb(k.R, 8, 90, 0.2, 2, 70, 2);
  cut(k, { t0: 0.08, cx: -20, cy: -86, R: 112, sy: 0.96, rot: 0.2, a0: -2.0, span: 3.1, W: 40, sweep: 0.14, hold: 0.1, trail: 0.36, shave: 26 });
  cut(k, { t0: 0.1, cx: -22, cy: -86, R: 124, sy: 0.96, rot: 0.2, a0: -1.8, span: 2.9, W: 12, sweep: 0.14, hold: 0.04, trail: 0.3, ramp: V, echo: false });
  k.back(HIT, 1.05, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 6)), clamp(1 - u * 1.6), 1 - smooth(0.6, 1, u), C); pool(p, 70, 2, 100, 22, C[5], 0.7 * (1 - u)); });
  flash(k, HIT, 72, -14, 56); shock(k, HIT, { x: 68, r: 94, dur: 0.45, th: 8, sy: 0.22 });
  burst(k, HIT, 72, -8, { n: 40, a: -0.9, spread: 1, v: [100, 400], cols: [WHITE, C[6], V[6]] });
  scraps(k, HIT, "shard", 70, -10, { n: 26, v: [80, 300], spread: 1.3, s: [4, 8], c: SHARD, g: 0.7, jx: 30 });
  roll(k, HIT, 70, { n: 16, col: hex("#b4d0ea") });
});
