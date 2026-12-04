import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri solar ring", desc: "A hoop of fire closes to a point, the sky darkens to an eclipse, and the hoop bursts outward as a corona.",
  size: [352, 208], origin: [176, 136], duration: 1.4, hit: 0.5, options: { palette: GOLD, accent: LAPIS, seed: 49 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5;
  const ring = (p, r, w, hot, back, t) => { for (let i = 0; i < 420; i++) { const g = (i / 420) * TAU; if ((Math.sin(g) < 0) !== back) continue; const n = noise(i * 0.11, t * 7), h = (10 + 26 * n) * w, x = Math.cos(g) * r, y = Math.sin(g) * r * 0.34; for (let d = 0; d < h; d += 1) { const v = d / h; p.dot(x + Math.sin(d * 0.2 + t * 12 + i) * 1.2, y - d, v < 0.2 ? WHITE : v < 0.45 ? C[6] : v < 0.75 ? C[5] : back ? C[2] : C[3], 1.1 - v * 0.8); } if (i % 14 === 0) p.glow(x, y - 6, 22, C[5], 0.5 * w); } };
  for (const [side, back] of [[k.back, true], [k.front, false]]) { side(0, HIT, (p, u, t) => ring(p, lerp(150, 14, ease.inCubic(u)), clamp(u * 5) * 0.8, 1, back, t)); side(HIT, 1.1, (p, u, t) => ring(p, lerp(14, 168, ease.outCubic(u)), (1 - smooth(0.55, 1, u)) * 1.1, 1, back, t)); }
  k.back(0.2, 1.1, (p, u, t) => { const a = smooth(0.2, 0.46, t) * (1 - smooth(0.7, 1.05, t)); for (let i = 0; i < 20; i++) { const g = (i / 20) * TAU + t * 1.6, L = (i % 2 ? 42 : 56) * (0.8 + 0.2 * Math.sin(t * 14 + i)); taper(p, Math.cos(g) * 24, -86 + Math.sin(g) * 24, Math.cos(g) * L, -86 + Math.sin(g) * L, 6, (u) => (u > 0.5 ? C[4] : C[6]), a); } p.circle(0, -86, 26, C[6], a); const o = lerp(34, 0, smooth(0.2, 0.44, t)); p.circle(o, -86, 23.5, hex("#0c0a26"), a); p.glowRing(0, -86, 30, 18, C[5], 0.6 * a); });
  flash(k, HIT, 0, -10, 70); shock(k, HIT, { r: 170, dur: 0.55, th: 10, sy: 0.34, light: 0.9 }); burst(k, HIT, 0, -8, { n: 60, v: [120, 380], spread: 1.4, cols: [C[6], C[5], A[6]] }); roll(k, HIT, 0, { n: 26, col: hex("#d9ae6c"), v: [70, 230] });
});
