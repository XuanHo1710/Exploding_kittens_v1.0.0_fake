import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne fury", desc: "Magenta threads whip round her like a storm, red eyes open in the dark, and crescents circle at her waist.",
  size: [256, 272], origin: [128, 236], duration: 1.6, hit: 0.5, options: { palette: NIGHT, accent: ROSE, seed: 134 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, M = fit(MOON, 8);
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.5, (p, u, t) => { const f = clamp(t / 0.15) * (1 - smooth(1.15, 1.48, t)); for (let i = 0; i < 7; i++) { let px, py; for (let j = 0; j <= 40; j++) { const q = j / 40, a = t * 6 + (i / 7) * TAU + q * 3.6, r = 70 + 24 * Math.sin(q * 5 + i + t * 4), x = Math.cos(a) * r, y = -8 - q * 176 + Math.sin(a) * r * 0.22; if (j && (Math.sin(a) < 0) === back) { p.beam(px, py, x, y, 2.4, i % 2 ? A[back ? 3 : 5] : C[back ? 4 : 6], f); if (j % 6 === 0) p.glow(x, y, 12, A[4], 0.4 * f); } px = x; py = y; } } for (let i = 0; i < 4; i++) { const a = -t * 4 + (i / 4) * TAU; if ((Math.sin(a) < 0) === back) moon(p, Math.cos(a) * 96, -70 + Math.sin(a) * 24, 18, 0.1, a, i % 2 ? M : A, f); } });
  k.back(0, 1.5, (p, u, t) => { const f = clamp((t - 0.1) / 0.2) * (1 - smooth(1.1, 1.45, t)); for (let i = 0; i < 8; i++) { const x = (i % 2 ? 1 : -1) * (12 + (i >> 1) * 12), y = -190 - (i >> 1) * 11 + (i >> 1) * (i >> 1) * 3, o = ease.outBack(clamp((t - 0.15 - (i >> 1) * 0.06) / 0.15)); p.ellipse(x, y, 6, 3.6 * o, A[4], f); p.circle(x, y, 1.8 * o, WHITE, f); p.glow(x, y, 20, A[4], 0.7 * f * o); } pool(p, 0, 2, 118, 32, A[3], 0.8 * f); });
  rise(k, 0, 1.3, 90, { w: 90, h: 10, v: [40, 160], cols: [A[5], C[6]], kind: P.MOTE });
  flash(k, HIT, 0, -110, 67); shock(k, HIT, { x: 0, r: 122, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -110, { n: 50, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
