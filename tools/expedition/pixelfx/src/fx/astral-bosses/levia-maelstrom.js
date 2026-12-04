import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan maelstrom", desc: "A whirlpool opens in the floor ringed with coral fangs that turn inward as it tightens.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: SEA, accent: CORAL, seed: 71 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.05, FOAM = hex("#c8eef2");
  warn(k, { r: 108, hit: HIT, draw: (p, q, t, a) => { whirl(p, 0, 0, 22 + 62 * q, 22 + 62 * q, C, a * 0.85, t, 5, 1.8); around(12, t * 0.5, (g) => { const r0 = 104, r1 = 104 - 20 * (0.5 + 0.5 * q), c = Math.cos(g), s = Math.sin(g); p.tri(c * r0 - s * 7, s * r0 + c * 7, c * r0 + s * 7, s * r0 - c * 7, c * r1, s * r1, A[4], a); p.tri(c * r0, s * r0, c * r0 + s * 7, s * r0 - c * 7, c * r1, s * r1, A[2], a); }); } });
  scraps(k, HIT, "drop", 0, 0, { n: 40, spread: PI, v: [100, 260], s: [4, 7], c: DROP, g: 0, drag: 2.4, life: [0.3, 0.44], jx: 40 });
});
