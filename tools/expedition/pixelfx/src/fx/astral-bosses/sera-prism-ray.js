import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina aurora ray", desc: "Four mirrors of light catch one beam and throw it across the field as a river of teal, violet and rose.",
  size: [384, 192], origin: [60, 140], duration: 1.4, hit: 0.4, options: { palette: STAR, accent: ROSE, seed: 145 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, V = fit(VIOLET, 8);
  gather(k, 0, HIT - 0.06, 0, -62, { d: [40, 90], rate: 120, cols: [C[6], A[5], V[5]] });
  k.back(0, 1.2, (p, u, t) => { for (let i = 0; i < 4; i++) { const g = t * 3 + (i / 4) * TAU, a = clamp(t / 0.2) * (1 - smooth(0.9, 1.2, t)), x = Math.cos(g) * 30, y = -62 + Math.sin(g) * 34; scrap(p, "shard", x, y, 17, g + PI / 2, ["#2e1c74", "#8464e0", "#d6c8ff", "#ffffff"], a); p.glow(x, y, 26, aur(i / 4, 4), 0.6 * a); } pool(p, 150, 6, 200, 34, V[4], 0.7 * smooth(0.36, 0.5, t) * (1 - smooth(0.8, 1.2, t))); });
  k.front(HIT - 0.05, 1.15, (p, u, t) => { const g = ease.outExpo(clamp((t - HIT + 0.05) / 0.1)), f = 1 - smooth(0.8, 1.12, t), L = 318 * g; for (let d = 0; d < L; d += 1) for (let b = 0; b < 5; b++) { const cy = -62 + Math.sin(d * 0.02 + b * 1.26 + t * 10) * 17 * Math.min(1, d / 80) * f + (b - 2) * 5 * Math.min(1, d / 120), hw = (b === 2 ? 11 : 6) * f * (0.8 + 0.3 * noise(d * 0.06 - t * 20, b)); for (let q = -hw; q <= hw; q += 1) { const v = Math.abs(q) / hw; p.dot(d, cy + q, v < (b === 2 ? 0.4 : 0.16) ? WHITE : aur(b / 5 + d * 0.0016 - t * 0.6, v < 0.6 ? 6 : 5), v < 0.7 ? 1 : 0.75); } } p.glowLine(0, -62, L, -62, 46, V[3], 0.4 * f); p.circle(0, -62, 22 * f, WHITE); });
  k.every(HIT, 0.95, 130, () => k.ps.spawn(R.chance(0.3) ? P.STAR : P.MOTE, R.range(0, 318), -62 + R.range(-26, 26), R.range(60, 240), R.range(-40, 40), R.range(0.3, 0.6), aur(R.next(), 6), R.range(0.8, 2.2))); flash(k, HIT, 0, -62, 60); flash(k, HIT + 0.06, 300, -62, 60); shock(k, HIT + 0.06, { x: 270, r: 46, dur: 0.4, th: 6, sy: 0.24 });
});
