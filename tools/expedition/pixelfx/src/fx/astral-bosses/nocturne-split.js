import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne split", desc: "She folds into a flock of night moths that breaks left and right and gathers again as two pale shapes.",
  size: [288, 224], origin: [144, 190], duration: 1.5, hit: 0.5, options: { palette: NIGHT, accent: ROSE, seed: 126 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, M = fit(MOON, 8);
  const L = Array.from({ length: 90 }, (_, i) => ({ s: i % 2 ? 1 : -1, x: R.range(-26, 26), y: -R.range(4, 150), a: R.range(0, 6), z: R.range(5, 10), d: R.range(0, 0.2) }));
  k.front(0, 1.45, (p, u, t) => { for (const m of L) { const q = ease.inOutCubic(clamp((t - 0.15 - m.d) / 0.7)), f = clamp(t / 0.1) * (1 - smooth(1.15, 1.42, t)), x = m.x + m.s * q * 92 + Math.sin(t * 9 + m.a) * 14 * Math.sin(q * PI), y = m.y - Math.sin(q * PI) * 46 * Math.sin(m.a) + Math.cos(t * 8 + m.a) * 5; scrap(p, "moth", x, y, m.z, 0, m.s > 0 ? WING : ["#1e0e3c", "#8c1860", "#ff66b0", "#ffe2f0"], f, t * 4 + m.a); } });
  k.back(0, 1.4, (p, u, t) => { for (const s of [-1, 1]) { const q = ease.inOutCubic(clamp((t - 0.2) / 0.7)); p.glow(s * 92 * q, -80, 74, s > 0 ? C[4] : A[3], 0.6 * (1 - smooth(1.1, 1.4, t))); pool(p, s * 92 * q, 2, 62, 16, s > 0 ? C[4] : A[4], 0.8 * (1 - smooth(1.1, 1.4, t))); } });
  flash(k, HIT, 0, -80, 50, { rays: false }); shock(k, HIT, { r: 120, dur: 0.5, th: 6, sy: 0.22, hot: false }); rise(k, 0.2, 1.2, 70, { w: 110, h: 120, v: [10, 40], cols: [C[6], A[5]], kind: P.STAR });
});
