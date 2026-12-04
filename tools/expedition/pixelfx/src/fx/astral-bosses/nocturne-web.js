import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne web", desc: "A web spins itself outward across the floor thread by thread while a crescent turns at its heart.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: NIGHT, accent: ROSE, seed: 121 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.05, M = fit(MOON, 8);
  warn(k, { r: 108, hit: HIT, draw: (p, q, t, a) => { web(p, 0, 0, 102, 1, 0.15 + 0.85 * ease.outCubic(q), t * 0.2, C, a, { n: 14, rings: 7, w: 2 }); moon(p, 0, 0, 20, 0.1, t * 3, M, a); around(7, -t * 0.6, (g) => p.circle(Math.cos(g) * 84, Math.sin(g) * 84, 3.4, A[4], a)); } });
  scraps(k, HIT, "thread", 0, 0, { n: 30, spread: PI, v: [80, 220], s: [10, 18], c: WING, g: 0, drag: 2.6, life: [0.3, 0.44], jx: 50 });
});
