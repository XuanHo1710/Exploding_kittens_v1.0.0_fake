import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan rest", desc: "The fire goes out plate by plate; the titan cools into a black stone forge, and one small ember stays lit on the anvil.",
  size: [288, 256], origin: [144, 220], duration: 2.8, hit: 0.4, options: { palette: LAVA, accent: IRON, seed: 114 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, SMOKE = hex("#4a3a3a");
  flash(k, HIT, 0, -90, 90); shock(k, HIT, { r: 138, dur: 0.7, th: 9, sy: 0.22 });
  scraps(k, HIT, "shard", 0, -90, { n: 44, spread: PI, v: [60, 320], s: [6, 13], c: ["#1c191f", "#4b444c", "#948a8c", "#f07814"], g: 0.9, jx: 40, jy: 90, life: [0.8, 1.3] }); scraps(k, HIT, "gear", 0, -90, { n: 12, spread: PI, v: [60, 260], s: [6, 11], c: ["#0c0a0e", "#312c34", "#6c6268", "#c4bab6"], g: 0.9, jx: 30, jy: 60, life: [0.8, 1.3] }); burst(k, HIT, 0, -90, { n: 60, spread: PI, v: [80, 340] });
  k.every(0.4, 1.5, 60, () => k.ps.spawn(P.VAPOUR, R.range(-60, 60), -R.range(0, 40), R.range(-14, 14), -R.range(30, 80), R.range(0.6, 1.1), R.pick([hex("#8a7e7a"), hex("#5c5252")]), R.range(5, 11)));
  k.front(0.7, 2.68, (p, u, t) => { const g = ease.outBounce ? ease.outCubic(clamp((t - 0.7) / 0.4)) : clamp((t - 0.7) / 0.4), f = 1 - smooth(2.35, 2.66, t), y = lerp(-60, 0, g), c = clamp((t - 0.9) / 0.9); const hot = (i) => mix(C[4], A[i], c); p.poly([[-40, y], [40, y], [30, y - 10], [-30, y - 10]], hot(2), f); p.poly([[-18, y - 10], [18, y - 10], [14, y - 34], [-14, y - 34]], hot(1), f); p.poly([[-46, y - 34], [40, y - 34], [40, y - 52], [-64, y - 50]], hot(3), f); p.beam(-62, y - 50, 40, y - 52, 3, hot(6), f); p.beam(-40, y - 1, 40, y - 1, 2, hot(0), f); });
  k.front(1.6, 2.72, (p, u, t) => { const f = 1 - smooth(2.4, 2.7, t), b = 1 + 0.2 * Math.sin(t * 9); flame(p, -6, -54, 34 * b * ease.outBack(clamp((t - 1.6) / 0.3)), 8, t, C, f, 3); p.glow(-6, -64, 70 * b, C[5], 0.8 * f); });
  k.back(0.4, 2.7, (p, u, t) => pool(p, 0, 2, 130, 30, C[4], 0.8 * (1 - smooth(1.2, 2.4, t)) + 0.2 * (1 - smooth(2.3, 2.7, t)))); rise(k, 1.6, 2.5, 16, { x: -6, y: -60, w: 8, h: 4, v: [24, 60], cols: [C[5], C[6]] }); roll(k, 0.75, 0, { n: 20, col: SMOKE });
});
