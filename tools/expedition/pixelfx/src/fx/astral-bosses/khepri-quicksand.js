import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri quicksand", desc: "The sand turns like a whirlpool, darkens at its heart, and gold bands wind down into it before it spits everything back.",
  size: [256, 176], origin: [128, 124], duration: 1.6, hit: 0.6, options: { palette: GOLD, accent: LAPIS, seed: 43 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.6;
  const SA = fit(SAND, 8);
  k.back(0, 1.55, (p, u, t) => { const g = ease.outCubic(clamp(t / 0.3)) * (1 - smooth(1.2, 1.5, t)), rx = 112 * g, ry = 38 * g; if (rx < 3) return; p.shade(-rx, -ry, rx, ry, (x, y, o) => { const dx = x / rx, dy = y / ry, d = Math.hypot(dx, dy); if (d > 1) return; const an = Math.atan2(dy, dx), s = fract(an / TAU * 4 + Math.log(d + 0.06) * 1.5 + t * 1.4), n = noise(x * 0.1, y * 0.2 + t); o.a = d > 0.94 ? 0.9 : 1; o.c = d < 0.16 ? SA[0] : s < 0.12 ? C[6] : s < 0.34 ? SA[5] : s < 0.6 ? SA[3] : n > 0.5 ? SA[2] : SA[1]; if (s < 0.12) { o.l = C[5]; o.k = 0.25; } }); for (let a = 0; a < TAU; a += 0.015) p.circle(Math.cos(a) * rx, Math.sin(a) * ry, 1.2, t < HIT ? C[6] : C[4], g); });
  k.every(0, 1.1, 110, () => { const a = R.range(0, TAU), d = R.range(70, 110); k.ps.spawn(P.MOTE, Math.cos(a) * d, Math.sin(a) * d * 0.34, -Math.cos(a) * 120 - Math.sin(a) * 90, (-Math.sin(a) * 120 + Math.cos(a) * 90) * 0.34, 0.5, R.pick([SA[5], C[6]]), 1.3); });
  for (let i = 0; i < 3; i++) k.front(0.1 + i * 0.12, HIT + i * 0.1 + 0.1, (p, u) => { for (let a = 0; a < TAU; a += 0.02) { const r = 70 * (1 - u * 0.8), y = -70 + 72 * u; if (Math.sin(a * 5 + i) > -0.5) p.circle(Math.cos(a + u * 8) * r, y + Math.sin(a + u * 8) * r * 0.3, 1.4, Math.sin(a + u * 8) > 0 ? C[6] : C[3], Math.sin(u * PI)); } });
  flash(k, HIT, 0, -8, 56); shock(k, HIT, { r: 120, dur: 0.45, th: 8, sy: 0.32 });
  k.front(HIT, HIT + 0.5, (p, u) => { for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, h = 74 * Math.sin(Math.min(1, u * 1.4) * PI) * (0.6 + 0.4 * rand(i, 4)), x = Math.cos(a) * 30 * (1 + u), y = Math.sin(a) * 10; p.beam(x, y, x * 1.3, y - h, 6 * (1 - u), (q) => (q > 0.6 ? SA[6] : SA[4]), 1.1 - u); } });
  burst(k, HIT, 0, -6, { n: 50, v: [100, 340], spread: 0.9, jx: 24 }); scraps(k, HIT, "rock", 0, -6, { n: 24, v: [90, 320], spread: 1, s: [2, 5], c: SA.slice(1, 6), g: 0.9, jx: 24, life: [0.5, 0.8] }); roll(k, HIT, 0, { n: 20, col: SA[4] });
});
