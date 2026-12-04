import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan chain", desc: "A red-hot chain lashes out link by link, wraps its mark, pulls tight and bites with sparks.",
  size: [352, 192], origin: [250, 140], duration: 1.4, hit: 0.5, options: { palette: LAVA, accent: IRON, seed: 109 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, SMOKE = hex("#4a3a3a");
  const pts = (g) => { const a = bez(-250, -70, -170, -150 + 120 * g, -90, 10 - 60 * g, -26, -52, 50), b = Array.from({ length: 70 }, (_, j) => { const q = j / 69, r = lerp(56, 26, g); return [Math.cos(PI + q * 11) * r, -52 + q * 30 + Math.sin(PI + q * 11) * r * 0.3]; }); return a.concat(b); };
  k.front(0, 1.25, (p, u, t) => { const g = clamp((t - HIT + 0.04) / 0.06), f = 1 - smooth(0.95, 1.22, t), sh = t > HIT && t < HIT + 0.25 ? Math.sin(t * 120) * 2 : 0; chain(p, pts(g).map(([x, y]) => [x, y + sh]), 9, A, C, f, ease.outQuad(clamp(t / (HIT - 0.06))), t > HIT ? 1 - clamp((t - HIT) / 0.6) * 0.5 : 0.5); const [x, y] = tipOf(pts(g), ease.outQuad(clamp(t / (HIT - 0.06)))); if (t < HIT) { p.glow(x, y, 34, C[5], 0.8); taper(p, x, y, x + 16, y + 4, 12, C[6], 1); } });
  k.every(0.02, HIT, 120, () => { const [x, y] = tipOf(pts(0), ease.outQuad(clamp(k.t / (HIT - 0.06)))); k.ps.spawn(P.SPARK, x, y, R.range(-160, 60), R.range(-120, 60), R.range(0.2, 0.4)); });
  flash(k, HIT, 0, -50, 60); shock(k, HIT, { r: 88, dur: 0.4, th: 7, sy: 0.24 }); burst(k, HIT, 0, -44, { n: 60, spread: PI, v: [100, 380], spark: 0.9 }); rise(k, HIT, 1.2, 60, { w: 36, h: 60, v: [30, 110], cols: [C[5], C[6]] });
});
