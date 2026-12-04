import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne weave", desc: "Threads shoot up from the floor, cross over and under, pull into a cage of light, and cut inward.",
  size: [224, 240], origin: [112, 200], duration: 1.4, hit: 0.7, options: { palette: NIGHT, accent: ROSE, seed: 124 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.7, M = fit(MOON, 8);
  const th = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return { a, d: R.range(0, 0.2), z: Math.sin(a) }; });
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.3, (p, u, t) => { const f = 1 - smooth(0.95, 1.25, t), sq = t > HIT - 0.08 ? 1 - 0.55 * ease.outCubic(clamp((t - HIT + 0.08) / 0.1)) : 1; for (const h of th) { if ((h.z < 0) !== back) continue; const g = ease.outCubic(clamp((t - h.d) / 0.3)); for (const tw of [-1, 1]) { let px, py; for (let j = 0; j <= 26 * g; j++) { const q = j / 26, an = h.a + tw * q * 2.2, r = 86 * Math.sin(0.5 + q * 2.1) * sq + 6, x = Math.cos(an) * r, y = -q * 168 + Math.sin(an) * r * 0.22; if (j) { p.line(px, py, x, y, t > HIT - 0.03 && t < HIT + 0.05 ? WHITE : q > 0.8 ? WHITE : tw > 0 ? C[back ? 4 : 6] : A[back ? 3 : 5], f); if (j % 5 === 0) p.glow(x, y, 8, tw > 0 ? C[5] : A[4], 0.4 * f); } px = x; py = y; } } } });
  k.back(0, 1.3, (p, u, t) => web(p, 0, 2, 104, 0.24, clamp(t / 0.5), 0.2, C, 0.9 * (1 - smooth(0.95, 1.25, t)), { w: 1.2 })); scraps(k, HIT, "thread", 0, -80, { n: 30, spread: PI, v: [60, 260], s: [10, 18], c: WING, g: 0.2, jx: 20, jy: 60, life: [0.35, 0.6] });
  flash(k, HIT, 0, -80, 55); shock(k, HIT, { x: 0, r: 100, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -80, { n: 50, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
