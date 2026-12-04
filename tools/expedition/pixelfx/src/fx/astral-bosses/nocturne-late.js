import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne late cut", desc: "The blade has already passed. Nothing. Then a hairline of magenta opens in the air and the dark spills out of it.",
  size: [240, 208], origin: [120, 164], duration: 1.3, hit: 0.55, options: { palette: NIGHT, accent: ROSE, seed: 125 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.55, M = fit(MOON, 8);
  k.front(0, 0.16, (p, u) => { p.beam(lerp(-110, 110, clamp(u * 1.4)) - 60, -100 + u * 40, lerp(-110, 110, clamp(u * 1.4)), -104 + u * 60, 2, M[6], 0.6 * (1 - u)); });
  k.front(0.3, 1.2, (p, u, t) => { const o = t < HIT ? 1 + 2 * smooth(0.3, HIT, t) : 26 * (1 - smooth(HIT + 0.05, 1.1, t)), L = t < HIT ? smooth(0.3, 0.42, t) : 1; for (let j = -104; j <= 104; j += 0.5) { if (Math.abs(j) > 104 * L) continue; const e = Math.sqrt(1 - (j / 104.5) ** 2), hw = o * e * (0.9 + 0.1 * noise(j * 0.1, t * 9)), cx = j, cy = -72 + j * 0.36; for (let q = -hw; q <= hw; q += 0.5) { const v = Math.abs(q) / Math.max(0.6, hw); p.dot(cx - q * 0.3, cy + q, v > 0.82 ? WHITE : v > 0.62 ? A[5] : v > 0.45 ? A[3] : rand(j | 0, q | 0, 3) > 0.985 ? WHITE : hex("#0c0618"), 1.2 - smooth(0.85, 1.2, t)); } } p.glowLine(-100, -108, 100, -36, 20 + o, A[4], 0.5 * (1 - smooth(0.7, 1.15, t))); });
  k.every(HIT, 0.95, 60, () => { const j = R.range(-90, 90); k.ps.spawn(P.STAR, j, -72 + j * 0.36, R.range(-30, 30), R.range(-60, 60), R.range(0.2, 0.5), R.pick([A[5], C[6]]), R.range(0.8, 2.4)); }); scraps(k, HIT, "moth", 0, -72, { n: 12, spread: PI, v: [60, 200], s: [5, 8], c: ["#1e0e3c", "#8c1860", "#ff66b0", "#ffe2f0"], g: -0.1, jx: 60, life: [0.5, 0.7] });
  flash(k, HIT, 0, -72, 52); shock(k, HIT, { x: 0, r: 96, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -72, { n: 46, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
