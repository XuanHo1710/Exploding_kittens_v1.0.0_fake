import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan swell", desc: "The whole floor heaves up as one round swell of dark water, bulges, and breaks outward in a ring of foam.",
  size: [352, 192], origin: [176, 150], duration: 1.5, hit: 0.55, options: { palette: SEA, accent: CORAL, seed: 73 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.55, FOAM = hex("#c8eef2");
  for (const [side, back] of [[k.back, true], [k.front, false]]) { side(0, HIT + 0.12, (p, u, t) => { if (back) return; const g = ease.inOutCubic(clamp(t / HIT)), W = 60 + 84 * g, f = 1 - smooth(HIT, HIT + 0.12, t); sheet(p, -W, W, 6, (x) => 96 * g * Math.pow(Math.cos((x / W) * PI * 0.5), 0.8) + Math.sin(x * 0.12 + t * 16) * 3, C, f, t, { foam: 5 }); }); side(HIT, 1.35, (p, u) => { const r = 40 + 128 * ease.outCubic(u), h = 70 * (1 - u) * Math.min(1, u * 8 + 0.4); for (let i = 0; i < 360; i++) { const g = (i / 360) * TAU; if ((Math.sin(g) < 0) !== back) continue; const n = noise(i * 0.14, u * 4), hh = h * (0.5 + 0.7 * n), x = Math.cos(g) * r, y = Math.sin(g) * r * 0.26; for (let d = 0; d < hh; d++) { const v = d / hh; p.dot(x - Math.cos(g) * d * 0.16, y - d, v > 0.78 ? C[7] : v > 0.6 ? C[6] : n > 0.55 ? C[4] : back ? C[2] : C[3], 1.15 - u * 0.9); } } }); }
  k.back(0, 1.4, (p, u, t) => { whirl(p, 0, 2, 150 * clamp(t / 0.3), 38 * clamp(t / 0.3), C, 0.8 * (1 - smooth(0.9, 1.35, t)), t, 5, 1.2); });
  flash(k, HIT, 0, -50, 76); shock(k, HIT, { r: 170, dur: 0.55, th: 12, sy: 0.26, light: 0.8 });
  scraps(k, HIT, "drop", 0, -6, { n: 80, v: [168, 420], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 0, { n: 24, col: FOAM, v: [60, 200] });
});
