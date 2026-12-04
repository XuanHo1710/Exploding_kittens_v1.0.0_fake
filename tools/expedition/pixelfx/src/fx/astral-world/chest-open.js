import { world, stage, burstAt, gatherAt, core, flareRays, GOLD, P, WHITE, ease, clamp, sparkle, TAU } from "./_kit.js";
export const meta = world({
  name: "Chest open", desc: "A seam of light leaks from the lid, the lid pops, rays fan out of the chest, coins and stars leap up and a glow hangs over it.",
  tags: ["chest", "loot", "one-shot"], size: [128, 128], origin: [64, 104], duration: 2.1, options: { palette: GOLD, seed: 2 },
});
const HIT = 0.36, Y = -14;
export const create = (o) => stage(o, 8, {
  cues: [
    [0, (k) => gatherAt(k, 0, Y, 12, 22, HIT, k.C[5])],
    [HIT, (k) => {
      k.lights.add(0, Y, 62, k.C[4], 0.75, 0.7); k.lights.add(0, Y, 24, WHITE, 0.8, 0.14);
      k.ring(0, 0, 8, 40, 0.55, 3, 0.4);
      for (let i = 0; i < 9; i++) k.bits.add({ kind: 1, x: k.R.range(-6, 6), y: Y, vx: k.R.range(-70, 70), vy: -k.R.range(120, 230), a: k.R.range(0, TAU), va: k.R.range(-12, 12), s: 2.1, ramp: [k.C[1], k.C[2], k.C[3], k.C[4], k.C[6]], g: 0.55, bounce: 0.4, life: k.R.range(0.9, 1.4) });
      burstAt(k, P.STAR, 18, 0, Y, { a0: -Math.PI * 0.9, a1: -Math.PI * 0.1, v0: 30, v1: 110, life: [0.6, 1.3], col: [WHITE, k.C[6], k.C[5]], size: [1, 3.2] });
      burstAt(k, P.MOTE, 16, 0, Y, { a0: -Math.PI * 0.95, a1: -Math.PI * 0.05, v0: 60, v1: 150, life: [0.3, 0.7], col: [k.C[5], k.C[4]] });
      burstAt(k, P.DUST, 8, 0, -1, { v0: 18, v1: 40, sy: 0.25, life: [0.4, 0.7], col: "#8a7658", size: [2, 4] });
    }],
  ],
  tick(dt, t, k) { if (t > HIT && t < 1.4 && k.R.chance(dt * 26)) k.ps.spawn(P.EMBER, k.R.range(-9, 9), Y + k.R.range(-4, 2), k.R.range(-5, 5), -k.R.range(16, 40), k.R.range(0.5, 1), k.C[5], 1); },
  back(p, t, k) {
    const a = clamp((t - HIT) / 0.12) * clamp(1 - (t - HIT - 0.5) / 0.8);
    if (a > 0) flareRays(p, 0, Y, 9, 62 * ease.outCubic(clamp((t - HIT) / 0.3)), -Math.PI * 0.86, -Math.PI * 0.14, k.C, a * 0.6, t);
  },
  draw(p, t, k) {
    if (t < HIT) { const u = t / HIT, w = 13 * u; p.line(-w, Y, w, Y, (v) => (Math.abs(v - 0.5) < 0.3 ? WHITE : k.C[5]), 0.4 + u); p.glowLine(-w, Y, w, Y, 7, k.C[4], 0.35 * u); }
    else if (t < HIT + 0.1) core(p, 0, Y, 7 * (1 - (t - HIT) / 0.1), k.C, 1);
    const a = clamp((t - HIT) / 0.1) * clamp(1 - (t - HIT - 0.8) / 0.9);
    if (a > 0) { p.glow(0, Y, 30, k.C[4], 0.4 * a); p.line(-10, Y + 1, 10, Y + 1, k.C[6], a); }
  },
});
