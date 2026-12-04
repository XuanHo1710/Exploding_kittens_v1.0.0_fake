import { world, stage, burstAt, gatherAt, core, flareRays, column, dial, ASTRAL, GOLD, P, WHITE, ease, clamp, TAU, fit } from "./_kit.js";
export const meta = world({
  name: "Rare chest", desc: "A chest with something precious: orbiting stars tighten, the lid bursts, a pillar of starlight stands up, a wheel of rays turns behind it, petals of light rain down.",
  tags: ["chest", "loot", "rare", "one-shot"], size: [176, 176], origin: [88, 146], duration: 3.2, options: { palette: ASTRAL, gold: GOLD, seed: 7 },
});
const HIT = 0.7, Y = -16;
export const create = (o) => {
  const G = fit(o.gold, 8);
  return stage(o, 8, {
    cues: [
      [0, (k) => gatherAt(k, 0, Y, 30, 60, 0.65, k.C[5])],
      [0.2, (k) => gatherAt(k, 0, Y, 14, 40, 0.48, G[5])],
      [HIT, (k) => {
        k.lights.add(0, Y, 90, k.C[4], 0.75, 0.9); k.lights.add(0, Y, 32, WHITE, 0.85, 0.15);
        k.ring(0, 0, 10, 68, 0.8, 5, 0.4); k.ring(0, 0, 6, 44, 0.6, 3, 0.4, G[4]);
        burstAt(k, P.STAR, 34, 0, Y, { a0: -Math.PI, a1: 0, v0: 40, v1: 150, life: [0.9, 1.8], col: [WHITE, k.C[6], G[5]], size: [1, 4] });
        burstAt(k, P.MOTE, 28, 0, Y, { a0: -Math.PI, a1: 0, v0: 80, v1: 220, life: [0.4, 0.9], col: [k.C[5], G[4], WHITE] });
        for (let i = 0; i < 12; i++) k.bits.add({ kind: 1, x: k.R.range(-6, 6), y: Y, vx: k.R.range(-90, 90), vy: -k.R.range(160, 280), a: k.R.range(0, TAU), va: k.R.range(-12, 12), s: 2.2, ramp: [G[1], G[2], G[3], G[4], G[6]], g: 0.5, bounce: 0.4, life: k.R.range(1.2, 1.9) });
        burstAt(k, P.DUST, 12, 0, -1, { v0: 24, v1: 60, sy: 0.25, life: [0.5, 0.9], col: "#6a5a80", size: [3, 5] });
      }],
    ],
    tick(dt, t, k) { if (t > HIT + 0.1 && t < 2.3 && k.R.chance(dt * 30)) k.ps.spawn(P.STAR, k.R.range(-40, 40), k.R.range(-110, -60), k.R.range(-8, 8), k.R.range(18, 36), k.R.range(0.7, 1.2), k.R.chance(0.5) ? G[5] : k.C[6], k.R.range(0.8, 2.2)); },
    back(p, t, k) {
      const a = clamp((t - HIT) / 0.12) * clamp(1 - (t - HIT - 1.1) / 1);
      if (a > 0) {
        flareRays(p, 0, Y - 8, 14, 86 * ease.outCubic(clamp((t - HIT) / 0.3)), -Math.PI - 0.1, 0.1, G, a * 0.5, t * 0.8);
        column(p, 0, 0, 15 * (0.4 + 0.6 * a), 130 * ease.outCubic(clamp((t - HIT) / 0.2)), k.C, a * 0.6, t);
      }
      const r = clamp(t / 0.3) * clamp(1 - (t - HIT - 1) / 0.8);
      if (r > 0) { dial(p, 0, 0, 40, 0.4, 36, t, k.C[5], r, 3, (g) => Math.sin(g) < 0); p.glowRing(0, 0, 24, 14, k.C[4], 0.12 * r); }
    },
    draw(p, t, k) {
      const r = clamp(t / 0.3) * clamp(1 - (t - HIT - 1) / 0.8);
      if (r > 0) dial(p, 0, 0, 40, 0.4, 36, t, k.C[5], r, 3, (g) => Math.sin(g) >= 0);
      if (t < HIT) {
        const u = t / HIT, w = 14 * u;
        p.line(-w, Y, w, Y, (v) => (Math.abs(v - 0.5) < 0.3 ? WHITE : k.C[5]), 0.4 + u); p.glowLine(-w, Y, w, Y, 9, k.C[4], 0.4 * u);
        for (let i = 0; i < 6; i++) { const g = i * TAU / 6 + t * 5 + u * u * 4, d = 34 * (1 - u * 0.75); const x = Math.cos(g) * d, y = Y + Math.sin(g) * d * 0.5; core(p, x, y, 1.1 + u, i % 2 ? G : k.C, 0.8); }
      } else if (t < HIT + 0.14) core(p, 0, Y, 11 * (1 - (t - HIT) / 0.14), k.C, 1);
      const a = clamp((t - HIT) / 0.1) * clamp(1 - (t - HIT - 1.2) / 1);
      if (a > 0) { p.glow(0, Y, 40, k.C[4], 0.35 * a); p.line(-11, Y + 1, 11, Y + 1, WHITE, a); }
    },
  });
};
