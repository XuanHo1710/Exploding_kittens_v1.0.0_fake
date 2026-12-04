import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri scarab tide", desc: "The ground boils, splits, and hundreds of lapis scarabs pour across in a glittering wave and take wing at the end.",
  size: [384, 168], origin: [192, 132], duration: 1.6, hit: 0.6, options: { palette: GOLD, accent: LAPIS, seed: 35 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.6;
  const bugs = Array.from({ length: 150 }, (_, i) => ({ d: R.range(0, 0.4), y: R.range(-9, 12), s: R.range(7, 12), w: R.range(0, 6), v: R.range(0.85, 1.15) })).sort((a, b) => a.y - b.y);
  k.every(0.02, 0.5, 70, () => { const x = -180 + R.range(0, 60); k.fl.add("rock", x, -1, R.range(-40, 120), -R.range(60, 200), { c: SAND.slice(1, 6), s: R.range(2, 4), g: 0.9, life: 0.5 }); });
  const crowd = (p, t, back) => { for (const b of bugs) { if ((b.y < 0) !== back) continue; const u = clamp((t - 0.05 - b.d) / 0.95 * b.v), x = -188 + 376 * u, fly = smooth(0.82, 1, u), hop = Math.abs(Math.sin(t * 26 + b.w)) * 3, f = clamp(u * 12) * (1 - smooth(0.95, 1, u)); if (u <= 0 || u >= 1) continue; const hump = Math.sin(clamp((u - 0.1) / 0.8) * PI) * 26 * rand(b.w * 9 | 0, 3); scrap(p, "scarab", x, b.y - 3 - hop - hump - fly * 40, b.s, -0.1 - fly * 0.6 + Math.sin(t * 20 + b.w) * 0.16, BUG, f, t * 18 + b.w); } };
  k.back(0, 1.55, (p, u, t) => { const x = lerp(-180, 190, clamp((t - 0.2) / 1)); pool(p, x, 2, 130, 26, A[5], 0.7 * clamp(t / 0.2) * (1 - smooth(1.1, 1.5, t))); for (let x = -190; x < 190; x += 1) { const on = clamp((t - 0.1 - (x + 190) / 420) / 0.1) * (1 - smooth(1.15, 1.5, t)); if (on > 0) { p.dot(x, 6 + noise(x * 0.08, 2) * 8, SA[2], on); p.dot(x, 7 + noise(x * 0.08, 2) * 8, SA[5], on * 0.6); if (x % 3 === 0) p.line(x, 4 + noise(x * 0.1, 5) * 9, x + 4, 5 + noise(x * 0.1, 5) * 9, SA[3], on); } } crowd(p, t, true); });
  const SA = fit(SAND, 8);
  k.front(0, 1.55, (p, u, t) => crowd(p, t, false));
  k.every(0.1, 1.1, 90, () => { const x = lerp(-180, 180, clamp((k.t - 0.1) / 0.95)); k.ps.spawn(P.DUST, x + R.range(-60, 10), -R.range(0, 10), R.range(20, 120), -R.range(10, 60), R.range(0.3, 0.6), hex("#d9ae6c"), R.range(3, 8)); k.ps.spawn(P.STAR, x + R.range(-70, 10), -R.range(0, 40), 0, -20, R.range(0.2, 0.5), R.pick([A[6], C[6]]), R.range(0.6, 2.2)); });
  flash(k, HIT, 20, -16, 40); shock(k, HIT, { r: 150, dur: 0.5, th: 7, sy: 0.18, ramp: A });
});
