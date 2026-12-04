import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina comet", desc: "A comet with a braided tail of teal, violet and rose slants down and bursts into a star that hangs and fades.",
  size: [304, 288], origin: [176, 246], duration: 1.5, hit: 0.5, options: { palette: STAR, accent: ROSE, seed: 150 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, V = fit(VIOLET, 8);
  const at = (t) => { const u = clamp(t / HIT); return [lerp(-190, 0, u * (0.5 + 0.5 * u)), lerp(-270, -12, u * u)]; };
  k.back(0, HIT, (p, u) => { for (let g = 0; g < TAU; g += 0.028) { const r = lerp(90, 46, u); p.circle(Math.cos(g) * r, Math.sin(g) * r * 0.25, 1, u > 0.7 ? WHITE : aur(g / TAU, 5), clamp(u * 6)); } pool(p, 0, 0, 74, 20, V[4], u); });
  k.front(0, HIT + 0.16, (p, u, t) => { const f = t > HIT ? 1 - (t - HIT) / 0.16 : 1; for (let b = 0; b < 3; b++) streamer(p, Array.from({ length: 26 }, (_, j) => { const [x, y] = at(t - j * 0.013), w = Math.sin(j * 0.55 + b * 2.1 + t * 16) * Math.min(12, j); return [x + w * 0.7, y - w * 0.7]; }), 13, b === 0 ? C : b === 1 ? V : A, 0.9 * f); if (t < HIT) { const [x, y] = at(t); star(p, x, y, 34, t * 6, C[5], 1); p.circle(x, y, 11, WHITE); } });
  k.every(0, HIT, 120, () => { const [x, y] = at(k.t); k.ps.spawn(P.STAR, x + R.range(-10, 10), y + R.range(-10, 10), R.range(-80, 0), -R.range(20, 100), R.range(0.3, 0.6), aur(R.next(), 6), R.range(0.8, 2.6)); });
  k.front(HIT, 1.2, (p, u) => star(p, 0, -44, 84 * (1 - 0.6 * u), 0, aur(0.2 + u * 0.5, 5), 1 - u * u)); scraps(k, HIT, "feather", 0, -30, { n: 16, spread: 1.6, v: [60, 220], s: [6, 11], c: PLUME, g: 0.15, drag: 1.6, sway: 30, life: [0.5, 0.9] }); roll(k, HIT, 0, { n: 14, col: hex("#b8c4ea") });
  flash(k, HIT, 0, -12, 60); shock(k, HIT, { x: 0, r: 110, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -12, { n: 54, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
