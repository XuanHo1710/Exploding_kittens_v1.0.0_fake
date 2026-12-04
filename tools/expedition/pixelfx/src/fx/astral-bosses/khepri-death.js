import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri rest", desc: "The dial stops, its hands fall off, and the priest runs out like sand; one gold scarab climbs out of the pile and flies up into the light.",
  size: [288, 272], origin: [144, 236], duration: 2.8, hit: 0.4, options: { palette: GOLD, accent: LAPIS, seed: 61 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4;
  const SA = fit(SAND, 8);
  flash(k, HIT, 0, -110, 84); shock(k, HIT, { r: 130, dur: 0.7, th: 8, sy: 0.22 });
  scraps(k, HIT, "gear", 0, -110, { n: 16, spread: PI, v: [40, 240], s: [5, 10], c: GOLD.slice(2, 7), g: 0.8, jx: 30, jy: 60, life: [0.9, 1.4] });
  k.back(0, 1.4, (p, u, t) => { const a = clamp(t / 0.1) * (1 - smooth(0.9, 1.4, t)), d = ease.inQuad(clamp((t - HIT) / 0.8)); dial(p, 0, -110 + d * 60, 74 * (1 - d * 0.3), 1, -1 + d * 2, 1 - d * 2, C, a, { w: 2.4 }); });
  k.every(HIT, 1.6, 330, () => k.ps.spawn(P.EMBER, R.range(-30, 30), -R.range(20, 170), R.range(-10, 10), R.range(60, 150), R.range(0.5, 0.9), R.pick([SA[4], SA[5], C[5]]), R.range(1, 2)));
  k.front(HIT, 2.7, (p, u, t) => { const g = ease.outCubic(clamp((t - HIT) / 1.1)), f = 1 - smooth(2.3, 2.65, t); for (let x = -70; x < 70; x += 0.5) { const h = 38 * g * Math.max(0, 1 - Math.abs(x) / 70) ** 0.9 + noise(x * 0.2, 3) * 2; for (let d = 0; d < h; d++) p.dot(x, -d + 3, d > h - 2 ? SA[6] : noise(x * 0.3, d * 0.3) > 0.55 ? SA[4] : x < 0 ? SA[4] : SA[3], f); } });
  k.back(HIT, 2.7, (p, u, t) => { const a = smooth(1.5, 1.8, t) * (1 - smooth(2.4, 2.68, t)); column(p, 0, -232, -10, 22 * a, C, 0.32 * a, t, { taper: -0.3 }); pool(p, 0, 2, 110, 26, C[5], 0.6 * (1 - smooth(2.2, 2.7, t))); });
  k.front(1.5, 2.7, (p, u, t) => { const c = clamp((t - 1.5) / 0.3), fly = ease.inQuad(clamp((t - 1.85) / 0.75)), x = Math.sin(fly * 9) * 26 * (1 - fly), y = lerp(-26, -40, c) - fly * 190; scrap(p, "scarab", x, y, 11 * ease.outBack(c), -PI / 2 + Math.cos(fly * 9) * 0.3, ["#86500c", "#eab232", "#ffdb6a", "#ffffff"], 1 - smooth(2.5, 2.68, t), fly > 0 ? t * 24 : 0); p.glow(x, y, 46, C[5], 0.8 * c * (1 - fly * 0.6)); });
  k.every(1.85, 2.6, 60, () => { const fly = ease.inQuad(clamp((k.t - 1.85) / 0.75)); k.ps.spawn(P.STAR, Math.sin(fly * 9) * 26 * (1 - fly) + R.range(-6, 6), -40 - fly * 190, R.range(-14, 14), R.range(0, 40), R.range(0.2, 0.5), R.pick([C[6], WHITE]), R.range(0.6, 2)); });
});
