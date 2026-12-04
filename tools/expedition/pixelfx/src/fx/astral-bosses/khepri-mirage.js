import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri mirage", desc: "Heat haze wavers into the outline of a blow that never lands; the picture tears like cloth and drifts off as sand.",
  size: [176, 192], origin: [88, 160], duration: 1.0, hit: 0.42, options: { palette: GOLD, accent: LAPIS, seed: 47 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.42;
  const SA = fit(SAND, 8);
  k.front(0, 0.9, (p, u, t) => { const f = clamp(t / 0.15) * (1 - smooth(0.46, 0.8, t)), wob = (y) => Math.sin(y * 0.16 + t * 22) * (4 + smooth(0.4, 0.8, t) * 26); for (let i = 0; i < 3; i++) for (let y = -136; y < -8; y += 1) { const w = 22 * Math.sin(((y + 136) / 128) * PI) ** 0.6; for (const s of [-1, 1]) p.dot(s * w + wob(y + i * 20) * (1 + i * 0.4), y, i ? A[4] : C[6], f * (1 - i * 0.3)); } hourglass(p, wob(0) * 0.4, -74, 34, t * 1.4, t * 3, C, f * 0.9); p.glow(0, -74, 80, C[5], 0.4 * f); });
  k.every(0.05, 0.75, 110, () => { const y = -R.range(8, 136); k.ps.spawn(P.MOTE, R.range(-28, 28), y, R.range(20, 120), -R.range(0, 40), R.range(0.2, 0.4), R.pick([SA[5], C[6]]), 1.2); });
  burst(k, HIT, 0, -74, { n: 26, spread: PI, v: [50, 200], cols: [SA[5], C[6], A[5]], spark: 0.1, life: [0.25, 0.5] }); shock(k, HIT, { r: 70, dur: 0.4, th: 4, sy: 0.24, hot: false });
});
