import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne silk snare", desc: "A web drops over the mark and draws shut to a bud of silk that bursts with magenta light.",
  size: [224, 208], origin: [112, 160], duration: 1.4, hit: 0.6, options: { palette: NIGHT, accent: ROSE, seed: 130 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.6, M = fit(MOON, 8);
  k.back(0, 0.7, (p, u, t) => web(p, 0, 2, 110 * (1 - 0.6 * ease.inQuad(clamp(t / HIT))), 0.28, 1, t * 2, C, clamp(t / 0.1) * (1 - smooth(0.6, 0.7, t)), { w: 1.4 }));
  k.front(0.1, 1.15, (p, u, t) => { const g = ease.outCubic(clamp((t - 0.1) / 0.4)), f = 1 - smooth(0.62, 0.7, t), W = 52 * (1 - 0.35 * g), H = 124 * g; if (t < 0.72) for (let i = -7; i <= 7; i++) { let px, py; for (let j = 0; j <= 20; j++) { const q = j / 20, x = Math.sin(i / 7 * 1.5 + q * 0.9) * W * Math.sin(0.25 + q * 2.7), y = -q * H; if (j) p.line(px, py, x, y, i % 3 ? C[5] : M[7], f); px = x; py = y; } } if (t < 0.72) for (let k2 = 1; k2 < 9; k2++) { const q = k2 / 9, w = W * Math.sin(0.25 + q * 2.7); let px, py; for (let j = -10; j <= 10; j++) { const x = (j / 10) * w, y = -q * H + Math.cos((j / 10) * 1.5) * 7; if (j > -10) p.line(px, py, x, y, C[6], f * g); px = x; py = y; } } p.glow(0, -60, 70, A[4], 0.6 * g * f); });
  scraps(k, HIT, "thread", 0, -60, { n: 40, spread: PI, v: [80, 280], s: [10, 20], c: WING, g: 0.25, jx: 24, jy: 60, life: [0.45, 0.75] });
  flash(k, HIT, 0, -60, 52); shock(k, HIT, { x: 0, r: 96, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -60, { n: 50, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
