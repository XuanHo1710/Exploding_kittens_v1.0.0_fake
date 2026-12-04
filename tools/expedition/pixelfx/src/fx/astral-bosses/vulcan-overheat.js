import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan overheat", desc: "Pressure builds: the body glows through every seam, vents howl steam on both sides, and the casing bursts white-hot.",
  size: [272, 256], origin: [136, 220], duration: 1.6, hit: 0.95, options: { palette: LAVA, accent: IRON, seed: 107 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.95, SMOKE = hex("#4a3a3a");
  k.back(0, 1.5, (p, u, t) => { const h = clamp(t / HIT), f = 1 - smooth(1.2, 1.5, t); p.glow(0, -84, 60 + 60 * h, C[4], h * f); pool(p, 0, 2, 110, 28, C[4], h * f); for (let i = 0; i < 9; i++) { const g = (i / 9) * TAU + t; taper(p, Math.cos(g) * 30, -84 + Math.sin(g) * 30, Math.cos(g) * (50 + 50 * h), -84 + Math.sin(g) * (50 + 50 * h), 9 * h, C[5], 0.5 * f); } });
  k.every(0.2, 1.1, 170, () => { const s = R.sign(), y = -R.pick([40, 90, 140]); k.ps.spawn(P.VAPOUR, s * 34, y + R.range(-4, 4), s * R.range(90, 260), -R.range(10, 50), R.range(0.3, 0.6), R.pick([hex("#e8dcd4"), hex("#c4b4ac")]), R.range(4, 9)); });
  k.front(0, HIT + 0.04, (p, u, t) => { const h = t / HIT; for (let i = 0; i < 7; i++) { let x = (rand(i, 2) - 0.5) * 40, y = -10 - rand(i, 3) * 30; for (let j = 0; j < 9 * h; j++) { const nx = x + (rand(i, j, 5) - 0.5) * 18, ny = y - 12; p.beam(x, y, nx, ny, 2 + h * 2, h > 0.7 ? WHITE : C[6], 1); p.glow(nx, ny, 12, C[5], 0.5 * h); x = nx; y = ny; } } });
  rise(k, 0, 1.3, 110, { w: 60, h: 120, v: [40, 160], cols: [C[5], C[6]] }); scraps(k, HIT, "shard", 0, -84, { n: 34, spread: PI, v: [100, 380], s: [5, 10], c: ["#1c191f", "#4b444c", "#948a8c", "#ffb438"], g: 0.8, jx: 30, jy: 60, life: [0.4, 0.62] }); k.front(HIT, HIT + 0.4, (p, u) => p.glowRing(0, -84, 120 * ease.outCubic(u), 22, C[5], 0.9 * (1 - u)));
  flash(k, HIT, 0, -84, 71); shock(k, HIT, { x: 0, r: 130, dur: 0.5, th: 12, sy: 0.22, light: 0.9 }); burst(k, HIT, 0, -84, { n: 60, v: [120, 440], spread: 1.3, jx: 20 }); scraps(k, HIT, "rock", 0, -8, { n: 30, v: [100, 400], spread: 1.2, s: [3, 8], c: ROCK, g: 0.9, jx: 30, life: [0.6, 0.95] }); roll(k, HIT, 0, { n: 30, col: SMOKE, v: [60, 210] });
});
