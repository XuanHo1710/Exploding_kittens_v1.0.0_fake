import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri dial", desc: "A clock face of gold and lapis opens on the floor; its long hand sweeps one full turn and strikes twelve.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: GOLD, accent: LAPIS, seed: 31 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.05;
  warn(k, { r: 108, hit: HIT, draw: (p, q, t, a) => { dial(p, 0, 0, 92, 1, -PI / 2 + q * 1.3, -PI / 2 + q * TAU, C, a, { w: 2.6 }); hoop(p, 46, 2, A[4], a); around(12, -t * 0.4, (g, i) => p.circle(Math.cos(g) * 58, Math.sin(g) * 58, i % 2 ? 2 : 4, A[5], a)); for (let g = -PI / 2; g < -PI / 2 + q * TAU; g += 0.012) p.beam(Math.cos(g) * 48, Math.sin(g) * 48, Math.cos(g) * 54, Math.sin(g) * 54, 1, A[5], a); } });
  scraps(k, HIT, "scarab", 0, 0, { n: 14, spread: PI, v: [90, 220], s: [4, 6], c: BUG, g: 0, drag: 2, life: [0.3, 0.44], jx: 30 });
});
