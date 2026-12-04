// The flame puffs use the fire recipe adapted from Sprite Fusion's open-source fire
// (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez.
import { hotFirst, noiseFor, flameTongue } from "../fire/_lib.js";
import { world, fit, stage, burstAt, gatherAt, core, FIRE, P, WHITE } from "./_kit.js";
export const meta = world({
  name: "Torch ignite", desc: "Sparks are drawn to a cold wick, it catches with a pop, a ball of flame rolls up and the light settles.",
  tags: ["fire", "torch", "one-shot"], size: [88, 112], origin: [44, 96], duration: 1.8, options: { palette: FIRE, seed: 3 },
});
const Y = -34, HIT = 0.34;
export const create = (o) => stage(o, 8, {
  sparks: ["#ffffff", "#ffe9a0", "#ff9a3a", "#b02a14"],
  cues: [
    [0, (k) => gatherAt(k, 0, Y, 16, 26, HIT, k.C[5])],
    [HIT, (k) => {
      k.lights.add(0, Y, 46, k.C[4], 0.6, 0.5); k.lights.add(0, Y, 14, WHITE, 0.6, 0.1);
      burstAt(k, P.SPARK, 22, 0, Y, { v0: 50, v1: 150, up: 30, life: [0.25, 0.6] });
      burstAt(k, P.FIRE, 16, 0, Y, { v0: 6, v1: 40, up: 24, life: [0.3, 0.75], size: [1.8, 3.4], col: 0 });
      k.ring(0, Y, 3, 17, 0.35, 2, 1); for (let i = 0; i < 3; i++) k.ps.spawn(P.VAPOUR, k.R.range(-4, 4), Y - 10, k.R.range(-6, 6), -22, k.R.range(0.6, 1), "#5a4c50", k.R.range(2, 3.4));
    }],
    [HIT + 0.12, (k) => burstAt(k, P.EMBER, 14, 0, Y - 6, { v0: 8, v1: 40, up: 20, life: [0.5, 1.1], size: [1, 2], col: k.C[5] })],
  ],
  draw(p, t, k) {
    if (t < HIT) { const u = t / HIT; core(p, 0, Y, 0.6 + 1.6 * u, k.C, u); }
    else if (t < HIT + 0.1) { const u = 1 - (t - HIT) / 0.1; core(p, 0, Y, 4 * u, k.C, u); }
    // the wick's flame leaps up past its size, then settles and dies back as the lit torch takes over
    if (t > HIT) {
      const H = hotFirst(fit(["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], 9)), N = noiseFor(0), a = t - HIT, n = (r, s, f = 0) => N(t, r, s, f);
      const g = Math.min(1, a / 0.14) * (1 + 0.55 * Math.exp(-a * 6)) * Math.max(0, 1 - Math.max(0, a - 0.75) / 0.65);
      for (const [x, h, w, q] of [[-3.4, 11, 2.2, 1], [3.4, 12, 2.2, 2], [0, 21, 3.3, 3]]) flameTongue(p, x, Y + 3, h * g * (0.85 + 0.25 * n(6, q + 40)), w * Math.min(1, g), n(2, q + 20) * 4, n, q, H);
    }
    const u = (t - HIT) / 1.1;
    if (u > 0 && u < 1) p.glow(0, Y, 34, k.C[4], 0.4 * (1 - u) * (0.85 + 0.15 * Math.sin(t * 31)));
  },
});
