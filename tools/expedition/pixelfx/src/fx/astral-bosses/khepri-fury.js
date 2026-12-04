import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri fury", desc: "Two suns, gold and violet, rise at the shoulders and circle faster and faster, dragging rings of sand.",
  size: [256, 272], origin: [128, 236], duration: 1.6, hit: 0.5, options: { palette: GOLD, accent: LAPIS, seed: 59 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5;
  const SA = fit(SAND, 8);
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.5, (p, u, t) => { const a = clamp(t / 0.2) * (1 - smooth(1.2, 1.5, t)), g0 = t * t * 5 + 1; for (let i = 0; i < 2; i++) { const g = g0 + i * PI; const x = Math.cos(g) * 88, y = -118 + Math.sin(g) * 22; if ((Math.sin(g) < 0) === back) sun(p, x, y, 15 * ease.outBack(clamp(t / 0.3)), t * 5, i ? A : C, a, 12); for (let j = 1; j < 40; j++) { const q = g - j * 0.04; if ((Math.sin(q) < 0) === back) p.circle(Math.cos(q) * 88, -118 + Math.sin(q) * 22, 8 * (1 - j / 40), (i ? A : C)[j < 12 ? 6 : 5 - (j >> 4)], a * (1 - j / 40)); } } for (let r = 0; r < 3; r++) for (let i = 0; i < 130; i++) { const g = (i / 130) * TAU + t * (6 - r); if ((Math.sin(g) < 0) !== back || noise(i * 0.2, r * 5 + t * 2) < 0.4) continue; p.circle(Math.cos(g) * (70 + r * 18), -20 - r * 10 + Math.sin(g) * (18 + r * 5), 1.4, SA[back ? 3 : 5], a); } });
  k.back(0, 1.5, (p, u, t) => pool(p, 0, 2, 118, 32, C[5], 0.8 * clamp(t / 0.3) * (1 - smooth(1.1, 1.5, t))));
  flash(k, HIT, 0, -118, 80); shock(k, HIT, { r: 120, dur: 0.5, th: 10, sy: 0.26 }); burst(k, HIT, 0, -110, { n: 50, spread: PI, v: [80, 320], cols: [C[6], A[6], WHITE] }); rise(k, 0, 1.3, 110, { w: 80, h: 10, v: [60, 190], cols: [C[5], C[6], A[5]], kind: P.MOTE, life: [0.4, 0.8] });
});
