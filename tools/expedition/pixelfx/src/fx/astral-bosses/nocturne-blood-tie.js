import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne blood tie", desc: "A red thread loops round the heart, is drawn tight, and beads of light run back along it.",
  size: [256, 176], origin: [190, 130], duration: 1.4, hit: 0.5, options: { palette: NIGHT, accent: ROSE, seed: 128 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, M = fit(MOON, 8);
  const pts = (t) => { const s = t > HIT ? 4 : 18; return Array.from({ length: 70 }, (_, j) => { const q = j / 69; return [lerp(-180, 0, q), -62 + Math.sin(q * PI) * s + Math.sin(q * 14 + t * 8) * s * 0.4]; }); };
  k.front(0, 1.3, (p, u, t) => { const g = ease.outCubic(clamp(t / 0.35)), f = 1 - smooth(1.0, 1.28, t), L = pts(t), n = Math.floor(69 * g); for (let j = 1; j <= n; j++) { p.beam(L[j - 1][0], L[j - 1][1], L[j][0], L[j][1], 2.4, t > HIT && t < HIT + 0.06 ? WHITE : A[4], f); if (j % 4 === 0) p.glow(L[j][0], L[j][1], 10, A[4], 0.5 * f); } if (g > 0.95) { const r = t > HIT ? 22 + Math.sin(t * 30) * 1.5 : lerp(44, 30, clamp((t - 0.3) / 0.2)); for (let a = 0; a < TAU * 2; a += 0.03) p.circle(Math.cos(a) * r, -62 + Math.sin(a) * r * 0.4 + (a / TAU - 1) * 12, 1.4, Math.sin(a) > 0 ? A[5] : A[3], f); } if (t > HIT) for (let i = 0; i < 6; i++) { const q = 1 - fract((t - HIT) * 1.7 + i / 6), [x, y] = L[Math.floor(q * 69)]; p.circle(x, y, 4.5, WHITE, f); p.circle(x, y, 3, A[5], f); p.glow(x, y, 20, A[4], 0.8 * f); } });
  flash(k, HIT, 0, -62, 48, { ramp: A }); shock(k, HIT, { r: 70, dur: 0.4, th: 6, sy: 0.24, ramp: A }); burst(k, HIT, 0, -62, { n: 30, spread: PI, v: [60, 240], cols: [A[5], A[6], WHITE] }); scraps(k, HIT, "petal", 0, -62, { n: 14, spread: PI, v: [40, 160], s: [3, 5], c: ["#480a38", "#d03088", "#ff66b0", "#ffe2f0"], g: 0.2, life: [0.5, 0.75] });
});
