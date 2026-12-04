import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan undertow", desc: "Water races back along the floor into a black whirlpool, dragging foam lines and coral with it.",
  size: [320, 160], origin: [160, 112], duration: 1.5, hit: 0.7, options: { palette: SEA, accent: CORAL, seed: 75 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.7, FOAM = hex("#c8eef2");
  k.back(0, 1.4, (p, u, t) => { const g = ease.outCubic(clamp(t / 0.35)) * (1 - smooth(1.05, 1.4, t)); whirl(p, 0, 2, 136 * g, 40 * g, C, 1, t, 5, 2.4); for (let a = 0; a < TAU; a += 0.015) p.circle(Math.cos(a) * 136 * g, 2 + Math.sin(a) * 40 * g, 1.2, C[6], g); });
  k.every(0, 1.1, 150, () => { const a = R.range(0, TAU), d = R.range(110, 156); k.ps.spawn(P.STREAK, Math.cos(a) * d, Math.sin(a) * d * 0.3, -Math.cos(a) * 190 - Math.sin(a) * 120, (-Math.sin(a) * 190 + Math.cos(a) * 120) * 0.3, 0.5, R.pick([C[6], WHITE, A[4]])); });
  k.front(0.1, 1.15, (p, u, t) => { for (let i = 0; i < 9; i++) { const q = fract(t * 1.3 + i / 9), a = i * 2.4 + q * 5, r = 120 * (1 - q); scrap(p, "shard", Math.cos(a) * r, Math.sin(a) * r * 0.3 - 3, 8 * (1 - q) + 2, a + t * 6, ["#5c1224", "#e04c50", "#ffb896", "#ffffff"], clamp(q * 6) * (1 - q)); } });
  flash(k, HIT, 0, -6, 50, { rays: false }); k.front(HIT, HIT + 0.5, (p, u) => { for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, h = 90 * Math.sin(Math.min(1, u * 1.4) * PI) * (0.6 + 0.4 * rand(i, 4)); taper(p, Math.cos(a) * 18, Math.sin(a) * 6, Math.cos(a) * 40, -h, 9 * (1 - u), (q) => (q > 0.6 ? C[7] : C[4]), 1.1 - u); } }); shock(k, HIT, { r: 140, dur: 0.45, th: 8, sy: 0.28 });
  scraps(k, HIT, "drop", 0, -6, { n: 30, v: [120, 300], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 0, { n: 24, col: FOAM, v: [60, 200] });
});
