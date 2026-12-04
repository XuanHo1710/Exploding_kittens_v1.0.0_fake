import { stage, flash, shock, scraps, rise, roll, pool, burst, crystal, clamp, ease, smooth, lerp, rand, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, STEEL, SHARD, lance, horse } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal rest", desc: "The armour bursts; the lance falls and plants itself in the snow, and a pale riderless horse lifts its head and gallops off into starlight.",
  size: [352, 256], origin: [150, 216], duration: 2.8, hit: 0.3, options: { palette: ICE, seed: 24 },
}, (k) => {
  const C = k.C, V = fit(VIOLET, 8), R = k.R;
  flash(k, 0.3, 0, -80, 86); shock(k, 0.3, { r: 140, dur: 0.7, th: 9, sy: 0.2 });
  scraps(k, 0.3, "shard", 0, -80, { n: 60, spread: PI, v: [50, 300], s: [5, 12], c: SHARD, g: 0.6, jx: 40, jy: 80, life: [0.8, 1.4] });
  scraps(k, 0.3, "shard", 0, -80, { n: 24, spread: PI, v: [50, 260], s: [5, 10], c: STEEL.slice(2, 7), g: 0.9, jx: 30, jy: 80, life: [0.8, 1.4] });
  burst(k, 0.3, 0, -80, { n: 50, spread: PI, v: [80, 360] }); roll(k, 0.36, 0, { n: 26, col: hex("#c0d8ee"), v: [40, 150], s: [5, 11] });
  k.front(0.5, 2.65, (p, u, t) => { const d = ease.inQuad(clamp((t - 0.5) / 0.36)), q = t > 0.86 ? Math.sin((t - 0.86) * 60) * 3 * Math.exp(-(t - 0.86) * 7) : 0, y = lerp(-240, 10, d), f = 1 - smooth(2.4, 2.64, t); lance(p, -46 + q - 10, y - 150, -40, y, 11, f, t > 0.86 && t < 0.9 ? 1 : 0); });
  flash(k, 0.86, -40, -4, 34); roll(k, 0.86, -40, { n: 12, col: hex("#c0d8ee") }); shock(k, 0.86, { x: -40, r: 60, dur: 0.4, th: 5, sy: 0.22 });
  k.every(0.9, 1.4, 90, () => { const a = R.range(0, TAU), d = R.range(40, 100); k.ps.spawn(P.MOTE, 20 + Math.cos(a) * d, -50 + Math.sin(a) * d * 0.7, -Math.cos(a) * d * 2, -Math.sin(a) * d * 1.4, 0.45, R.pick([WHITE, C[6], V[6]]), 1); });
  k.front(1.2, 2.7, (p, u, t) => { const a = clamp((t - 1.2) / 0.3) * (1 - smooth(2.3, 2.66, t)), run = ease.inQuad(clamp((t - 1.65) / 0.95)), x = 20 + run * 130, y = -run * run * 120; for (let j = 3; j > 0 && run > 0; j--) horse(p, x - j * 16 * run, y + j * 10 * run * run, 1.05, t * 18 - j * 0.6, [C[1], C[2], C[3], C[3], C[4], C[5], C[5], C[6]], a * 0.2); horse(p, x, y, 1.05, run > 0 ? t * 18 : 1.2 + Math.sin(t * 3) * 0.2, C, a); });
  k.every(1.7, 2.5, 80, () => { const run = ease.inQuad(clamp((k.t - 1.65) / 0.95)); k.ps.spawn(P.STAR, 20 + run * 130 + R.range(-60, 20), -run * run * 120 - R.range(0, 60), R.range(-30, 10), R.range(-10, 30), R.range(0.3, 0.8), R.pick([WHITE, C[6], V[6]]), R.range(0.6, 2.4)); });
  k.back(0.3, 2.7, (p, u, t) => pool(p, 0, 2, 140, 26, C[5], 0.6 * (1 - smooth(2, 2.7, t))));
  rise(k, 0.4, 2.4, 50, { w: 130, h: 180, cols: [WHITE, C[6]], kind: P.FLAKE, s: [0.6, 1.8], v: [-30, 5], life: [0.5, 1] });
});
