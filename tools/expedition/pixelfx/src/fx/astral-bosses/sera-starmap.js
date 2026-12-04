import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina star map", desc: "A round star chart lights on the floor; its constellation is drawn line by line until the last star answers.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: STAR, accent: ROSE, seed: 141 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.05, V = fit(VIOLET, 8);
const pts = [[-44, 30], [-70, -30], [-20, -74], [34, -58], [74, -10], [40, 46], [0, 4]], links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 2], [6, 5], [6, 1]];
  warn(k, { r: 108, hit: HIT, draw: (p, q, t, a) => { hoop(p, 90, 2, V[5], a); around(24, t * 0.2, (g, i) => stroke(p, 92, g, i % 4 ? 98 : 103, g, i % 4 ? 1.4 : 2.6, aur(i / 24, 6), a)); constel(p, pts, links, q * 1.1, C[5], a, 7); around(5, -t * 0.7, (g, i) => star(p, Math.cos(g) * 90, Math.sin(g) * 90, 8, t, aur(i / 5, 5), a)); } });
  scraps(k, HIT, "feather", 0, 0, { n: 20, spread: PI, v: [70, 200], s: [7, 12], c: PLUME, g: 0, drag: 2.4, life: [0.3, 0.44], jx: 40 });
});
