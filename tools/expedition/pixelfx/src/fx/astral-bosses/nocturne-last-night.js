import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne last night", desc: "Every light goes out. A web the size of the sky is drawn over the field, moon caught in it, and is pulled shut.",
  size: [384, 352], origin: [192, 290], duration: 2.0, hit: 0.8, options: { palette: NIGHT, accent: ROSE, seed: 132 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.8, M = fit(MOON, 8);
  k.back(0, 1.7, (p, u, t) => { const a = clamp(t / 0.15) * (1 - smooth(1.2, 1.6, t)), g = ease.outCubic(clamp(t / 0.6)), pull = ease.inCubic(clamp((t - HIT + 0.14) / 0.14)); web(p, 0, -150, 176 * (1 - 0.75 * pull), 0.82, g, 0.1 + t * 0.1, C, a, { n: 18, rings: 10, w: 1.8 }); moon(p, 0, -150, 46 * (1 - 0.4 * pull), 0.45 - 0.4 * clamp(t / HIT), 0.4, M, a); web(p, 0, 2, 184, 0.22, g, -t * 0.2, A, a * 0.8, { n: 16, rings: 8, w: 1.4 }); pool(p, 0, 2, 190, 42, C[3], 0.8 * a); });
  for (const [i, s] of [-1, 1, -1, 1, -1, 1].entries()) (i < 2 ? k.back : k.front)(0.1, 1.4, (p, u, t) => { const g = ease.outCubic(clamp((t - 0.1 - (i >> 1) * 0.06) / 0.35)), f = 1 - smooth(1.1, 1.4, t); leg(p, s * 14, -150, s * (70 + (i >> 1) * 52), 6 - (i < 2 ? 12 : 0), 40 + (i >> 1) * 26, 8, C, f, g, t > HIT && t < HIT + 0.05 ? 1 : 0); });
  k.front(HIT, 1.5, (p, u, t) => { const q = t - HIT, f = 1 - smooth(0.3, 0.7, q); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + 0.1, L = 190 * ease.outCubic(clamp(q / 0.12)); taper(p, 0, -110, Math.cos(a) * L, -110 + Math.sin(a) * L * 0.8, 9 * f, (v) => (v < 0.4 ? WHITE : i % 2 ? A[4] : C[5]), f); } p.circle(0, -110, 40 * (1 - clamp(q / 0.4)), WHITE, f); });
  k.front(HIT, HIT + 0.5, (p, u) => p.glowRing(0, -110, 186 * ease.outCubic(u), 28, A[4], 0.9 * (1 - u))); shock(k, HIT + 0.1, { r: 170, dur: 0.55, th: 8, sy: 0.22, ramp: A });
  scraps(k, HIT, "thread", 0, -110, { n: 60, spread: PI, v: [90, 340], s: [12, 24], c: WING, g: 0.15, jx: 40, jy: 40, life: [0.6, 1.1] }); scraps(k, HIT, "moth", 0, -110, { n: 34, spread: PI, v: [60, 260], s: [5, 9], c: ["#1e0e3c", "#8c1860", "#ff66b0", "#ffe2f0"], g: -0.08, jx: 60, life: [0.7, 1.1] });
  flash(k, HIT, 0, -30, 103); shock(k, HIT, { x: 0, r: 188, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -30, { n: 90, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
