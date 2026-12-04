import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan forge mark", desc: "A furnace grate glows up through the floor inside a toothed iron wheel that grinds shut.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: LAVA, accent: IRON, seed: 101 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.05, SMOKE = hex("#4a3a3a");
  warn(k, { r: 108, hit: HIT, draw: (p, q, t, a) => { gear(p, 0, 0, 92, 18, t * 0.7, A, a, { spokes: 0, hole: 0 }); for (let x = -54; x <= 54; x += 18) { const h = Math.sqrt(60 * 60 - x * x); p.beam(x, -h, x, h, 5 + 3 * q, C[3], a); p.beam(x, -h, x, h, 2 + 2 * q, q > 0.6 ? C[6] : C[5], a); } gear(p, 0, 0, 26 + 12 * q, 10, -t * 1.6, A, a, { spokes: 4 }); p.glow(0, 0, 80, C[4], 0.3 + 0.5 * q); } });
  scraps(k, HIT, "gear", 0, 0, { n: 10, spread: PI, v: [90, 220], s: [5, 8], c: ["#180606", "#6c6268", "#c43c0c", "#ffb438"], g: 0, drag: 2.4, life: [0.3, 0.44], jx: 40 });
});
