import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan raise", desc: "The forge arm rises: gears climb out of the floor, mesh, spin up, and stand glowing behind it like a halo.",
  size: [288, 272], origin: [144, 236], duration: 1.7, hit: 1.0, options: { palette: LAVA, accent: IRON, seed: 106 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.0, SMOKE = hex("#4a3a3a");
  k.back(0, 1.6, (p, u, t) => { const f = 1 - smooth(1.25, 1.58, t), spin = t * t * 3.4; for (const [x, y, r, n, s, d] of [[0, -110, 66, 20, 1, 0], [-86, -62, 42, 14, -1.5, 0.12], [86, -62, 42, 14, -1.5, 0.2], [-60, -186, 30, 10, -2, 0.32], [60, -186, 30, 10, -2, 0.4]]) { const g = ease.outBack(clamp((t - d) / 0.4), 1.2); if (g <= 0) continue; const yy = lerp(60, y, g); gear(p, x, yy, r, n, spin * s + d * 9, t > HIT && t < HIT + 0.06 ? fit(["#ffffff"], 8) : A, f, { hot: t > HIT && t < HIT + 0.06 ? 1 : 0 }); p.ring(x, yy, r * 0.8, 2, mix(A[3], C[5], clamp(t / HIT)), f); p.glow(x, yy, r * 1.3, C[4], 0.5 * clamp(t / HIT) * f); } pool(p, 0, 2, 130, 32, C[4], 0.8 * f); });
  rise(k, 0.1, 1.4, 120, { w: 110, h: 20, v: [60, 190], cols: [C[5], C[6]], life: [0.4, 0.8] }); gather(k, 0.3, 0.95, 0, -110, { d: [60, 120], rate: 80 });
  flash(k, HIT, 0, -110, 80); shock(k, HIT, { r: 134, dur: 0.5, th: 10, sy: 0.24 }); burst(k, HIT, 0, -110, { n: 50, spread: PI, v: [80, 330] }); k.every(0.5, 1.3, 70, () => k.ps.spawn(P.SPARK, R.pick([-44, 44]), -R.range(70, 100), R.range(-120, 120), R.range(-140, 20), R.range(0.2, 0.5)));
});
