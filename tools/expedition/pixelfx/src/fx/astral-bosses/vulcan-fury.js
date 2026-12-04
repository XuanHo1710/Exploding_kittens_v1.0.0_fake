import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan fury", desc: "Chains of fire snap off one after another as the furnace heart beats brighter, ringed in roaring flame.",
  size: [272, 272], origin: [136, 236], duration: 1.6, hit: 0.5, options: { palette: LAVA, accent: IRON, seed: 113 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, SMOKE = hex("#4a3a3a");
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.5, (p, u, t) => { const f = clamp(t / 0.2) * (1 - smooth(1.1, 1.48, t)); for (let i = 0; i < 34; i++) { const g = (i / 34) * TAU + t * 1.4; if ((Math.sin(g) < 0) === back) flame(p, Math.cos(g) * 92, 2 + Math.sin(g) * 25, (54 + 40 * rand(i, 2)) * f * (t < HIT ? 0.7 : 1.1), 12, t + i, C, f, i + 1); } for (let r = 0; r < 2; r++) { const cut2 = t > HIT + r * 0.14, a = cut2 ? 1 - clamp((t - HIT - r * 0.14) / 0.25) : 1; if (a <= 0) continue; const pts = Array.from({ length: 60 }, (_, j) => { const g = (j / 59) * PI + (back ? PI : 0), rad = 66 + (cut2 ? (1 - a) * 50 : 0); return [Math.cos(g) * rad, -70 - r * 60 + Math.sin(g) * rad * 0.26]; }); chain(p, pts, 8, A, C, a, 1, clamp(t / HIT)); } });
  k.back(0, 1.5, (p, u, t) => { pool(p, 0, 2, 124, 34, C[4], clamp(t / 0.3) * (1 - smooth(1.1, 1.5, t))); const b = 1 + 0.25 * Math.max(0, Math.sin(t * 14)); p.glow(0, -100, 80 * b, C[4], 0.8 * (1 - smooth(1.1, 1.5, t))); });
  flash(k, HIT, 0, -70, 80); shock(k, HIT, { r: 126, dur: 0.5, th: 10, sy: 0.26 }); for (const [t0, y] of [[HIT, -70], [HIT + 0.14, -130]]) scraps(k, t0, "gear", 0, y, { n: 12, spread: PI, v: [100, 300], s: [4, 7], c: ["#180606", "#6c6268", "#f07814", "#ffe890"], g: 0.8, jx: 60, life: [0.5, 0.8] });
  burst(k, HIT, 0, -90, { n: 60, spread: PI, v: [90, 360] }); rise(k, 0, 1.3, 130, { w: 90, h: 10, v: [80, 240], cols: [C[5], C[6]] });
});
