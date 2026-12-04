import { stage, warn, stroke, around, hoop, gather, scraps, TAU, PI, WHITE, fit } from "./_kit.js";
import { ICE, VIOLET, SHARD, flake, shoe } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal crest", desc: "A knight's frost crest etches itself into the floor: six arms, six horseshoes, and a ring of lance points closing in.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: ICE, seed: 4 },
}, (k) => {
  const V = fit(VIOLET, 8);
  warn(k, { r: 108, hit: 1.05, draw: (p, q, t, a) => {
    flake(p, 0, 0, 16 + 60 * q, t * 0.5, k.C, a, 2.4);
    around(6, PI / 6 - t * 0.25, (g) => shoe(p, Math.cos(g) * 84, Math.sin(g) * 84, 11, g, V[5], a));
    around(18, t * 0.25, (g, i) => { const r0 = 101 - 10 * q * (i % 3 ? 0.4 : 1); stroke(p, 104, g, r0, g, 2.4, k.C[6], a); });
    hoop(p, 66, 2, V[4], a * 0.9);
  } });
  gather(k, 0.1, 0.95, 0, 0, { d: [60, 112], rate: 50, sy: 1 });
  scraps(k, 1.05, "shard", 0, 0, { n: 26, spread: PI, v: [80, 240], s: [4, 8], c: SHARD, g: 0, drag: 3, life: [0.3, 0.44], jx: 50 });
});
