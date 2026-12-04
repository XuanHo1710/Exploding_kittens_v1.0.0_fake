import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan abyss jaw", desc: "Two rows of fangs the size of doors slam shut on the mark out of dark water and burst into foam.",
  size: [256, 256], origin: [128, 206], duration: 1.3, hit: 0.4, options: { palette: SEA, accent: CORAL, seed: 78 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, FOAM = hex("#c8eef2");
  k.back(0, 1.2, (p, u, t) => { const a = clamp(t / 0.15) * (1 - smooth(0.8, 1.15, t)); whirl(p, 0, 4, 104 * a, 28 * a, C, 1, t, 5, 2); p.glow(0, -60, 110, C[2], 0.6 * a); });
  k.front(0, 0.95, (p, u, t) => { const rise = ease.outBack(clamp(t / 0.22), 1.4), shut = ease.inExpo ? ease.inCubic(clamp((t - 0.28) / 0.12)) : 1, op = rise * (1 - shut) * 1.0 + (t > HIT ? Math.sin((t - HIT) * 60) * 0.05 * Math.exp(-(t - HIT) * 9) : 0), f = 1 - smooth(0.66, 0.92, t), hot = t > HIT && t < HIT + 0.05 ? 1 : 0; jaw(p, 0, -72, 70 * rise + 1, op, 1, C, A, f, hot); jaw(p, 0, -72, 70 * rise + 1, op, -1, C, A, f, hot); for (const s of [-1, 1]) { const ey = -72 - 70 * 0.75 * op - 28; p.circle(s * 34, ey, 7, A[4], f * rise); p.circle(s * 34, ey, 3, A[6], f * rise); p.glow(s * 34, ey, 26, A[4], 0.8 * f); } });
  flash(k, HIT, 0, -64, 92); shock(k, HIT, { r: 116, dur: 0.5, th: 10, sy: 0.24 }); burst(k, HIT, 0, -64, { n: 60, spread: PI, v: [100, 400], cols: [WHITE, C[6], A[5]] }); scraps(k, HIT, "shard", 0, -64, { n: 22, spread: PI, v: [90, 300], s: [4, 8], c: ["#5c1224", "#e04c50", "#ffb896", "#ffffff"], g: 0.6, jx: 40, life: [0.4, 0.7] });
  scraps(k, HIT, "drop", 0, -6, { n: 44, v: [136, 340], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 0, { n: 24, col: FOAM, v: [60, 200] });
});
