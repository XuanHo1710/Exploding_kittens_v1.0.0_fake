import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan slag", desc: "A glowing lump of slag drops trailing smoke, bursts on the floor and leaves a bubbling pool.",
  size: [192, 256], origin: [96, 222], duration: 1.5, hit: 0.45, options: { palette: LAVA, accent: IRON, seed: 108 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.45, SMOKE = hex("#4a3a3a");
  k.back(0, HIT, (p, u) => { for (let g = 0; g < TAU; g += 0.028) { const r = lerp(80, 42, u); p.circle(Math.cos(g) * r, Math.sin(g) * r * 0.26, 1, u > 0.7 ? WHITE : C[5], clamp(u * 6)); } pool(p, 0, 0, 66, 18, C[4], u); });
  k.front(0, HIT + 0.01, (p, u, t) => { const y = lerp(-250, -18, u * u), x = lerp(-34, 0, u); for (let j = 12; j > 0; j--) flame(p, x - j * 2.6 + Math.sin(j + t * 20) * 3, y - j * 9 + 22, 20, 9 * (1 - j / 14), t, C, 0.9 - j * 0.06, j); slag(p, x, y, 22, t * 3, C, A, 1, 4); });
  k.back(HIT, 1.45, (p, u, t) => { const f = 1 - smooth(0.6, 1, u), rx = 66 * ease.outCubic(clamp(u * 4)), ry = rx * 0.27; p.shade(-rx, 2 - ry, rx, 2 + ry, (x, y, o) => { const dx = x / rx, dy = (y - 2) / ry, an = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / (0.86 + 0.14 * Math.sin(an * 7 + 2)); if (d > 1) return; const n = fbm(x * 0.07 + t * 0.6, y * 0.16 - t * 0.5); o.a = f; o.c = d > 0.88 ? A[1] : n > 0.5 + u * 0.12 ? (n > 0.56 + u * 0.12 ? C[6] : C[5]) : n > 0.44 ? C[4] : u > 0.5 ? A[2] : C[2]; o.l = C[4]; o.k = 0.3 * f * (1 - u); }); for (let i = 0; i < 5; i++) { const q = fract(t * 1.6 + i * 0.37), x = (rand(i, 6) - 0.5) * 80; p.ring(x, 2 + (rand(i, 7) - 0.5) * 12, 5 * q, 1.4, C[6], f * (1 - q)); } });
  flash(k, HIT, 0, -8, 50); shock(k, HIT, { x: 0, r: 92, dur: 0.5, th: 12, sy: 0.22, light: 0.9 }); burst(k, HIT, 0, -8, { n: 50, v: [120, 440], spread: 1.3, jx: 20 }); scraps(k, HIT, "rock", 0, -8, { n: 25, v: [100, 400], spread: 1.2, s: [3, 8], c: ROCK, g: 0.9, jx: 30, life: [0.6, 0.95] }); roll(k, HIT, 0, { n: 25, col: SMOKE, v: [60, 210] });
});
