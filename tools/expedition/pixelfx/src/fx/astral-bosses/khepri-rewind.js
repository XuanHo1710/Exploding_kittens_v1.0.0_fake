import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri rewind", desc: "Sand runs upward, dial rings spin backwards round the body and wounds close in a swirl of gold.",
  size: [224, 256], origin: [112, 220], duration: 1.6, hit: 1.0, options: { palette: GOLD, accent: LAPIS, seed: 55 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.0;
  k.back(0, 1.5, (p, u, t) => { const a = clamp(t / 0.2) * (1 - smooth(1.2, 1.5, t)); dial(p, 0, 2, 96, 0.26, -t * 3, -t * 9, C, a, { w: 2 }); pool(p, 0, 2, 104, 28, C[5], 0.6 * a); });
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.5, (p, u, t) => { const a = clamp(t / 0.2) * (1 - smooth(1.15, 1.45, t)); for (let r = 0; r < 3; r++) { const y = -46 - r * 52, rad = 62 - Math.abs(r - 1) * 10; for (let i = 0; i < 160; i++) { const g = (i / 160) * TAU; if ((Math.sin(g) < 0) !== back) continue; const on = (i + Math.floor(-t * 90) + 1000) % 13; p.circle(Math.cos(g) * rad, y + Math.sin(g) * rad * 0.26, on < 2 ? 2.4 : 1, on < 2 ? WHITE : r % 2 ? A[back ? 3 : 5] : C[back ? 3 : 6], a); } } });
  k.every(0, 1.2, 160, () => { const a = R.range(0, TAU), r = R.range(30, 80); k.ps.spawn(P.MOTE, Math.cos(a) * r, Math.sin(a) * r * 0.25, -Math.cos(a) * 30 + Math.sin(a) * 60, -R.range(120, 260), R.range(0.4, 0.8), R.pick([C[5], C[6], A[6]]), R.range(0.8, 1.8)); });
  flash(k, HIT, 0, -100, 70); shock(k, HIT, { r: 104, dur: 0.5, th: 8, sy: 0.26 }); burst(k, HIT, 0, -100, { n: 40, spread: PI, v: [60, 260], cols: [C[6], WHITE, A[6]], spark: 0.2 });
});
