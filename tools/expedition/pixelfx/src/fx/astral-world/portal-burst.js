import { world, stage, burstAt, gatherAt, core, column, dial, ASTRAL, P, WHITE, ease, TAU, clamp } from "./_kit.js";
export const meta = world({
  name: "Portal burst", desc: "Stepping through a gate: rings of ticks spin up on the ground, starlight is sucked in, a column shoots up and breaks into drifting stars.",
  tags: ["portal", "travel", "one-shot"], size: [144, 144], origin: [72, 120], duration: 2.2, options: { palette: ASTRAL, seed: 5 },
});
const HIT = 0.55, Y = -18;
export const create = (o) => stage(o, 8, {
  haze: "#8842e6",
  cues: [
    [0, (k) => { gatherAt(k, 0, Y, 26, 54, 0.5, k.C[5], 0.8); }],
    [HIT, (k) => {
      k.lights.add(0, Y, 80, k.C[4], 0.8, 0.6); k.lights.add(0, Y, 30, WHITE, 0.8, 0.14);
      k.ring(0, 0, 6, 58, 0.7, 5, 0.4); k.ring(0, 0, 4, 38, 0.5, 2, 0.4);
      burstAt(k, P.MOTE, 34, 0, Y, { v0: 60, v1: 190, up: 20, life: [0.4, 1], col: [k.C[6], k.C[5], k.C[4]] });
      burstAt(k, P.STAR, 18, 0, Y, { v0: 20, v1: 90, up: 26, life: [0.7, 1.4], col: [WHITE, k.C[6]], size: [1, 3] });
      burstAt(k, P.VAPOUR, 9, 0, -3, { v0: 14, v1: 44, sy: 0.35, life: [0.6, 1.1], col: k.C[2], size: [4, 7] });
    }],
  ],
  tick(dt, t, k) { if (t > HIT && t < HIT + 0.5 && k.R.chance(dt * 50)) k.ps.spawn(P.STAR, k.R.range(-9, 9), k.R.range(-70, -6), k.R.range(-4, 4), -k.R.range(20, 60), k.R.range(0.4, 0.9), k.R.chance(0.5) ? WHITE : k.C[6], k.R.range(0.8, 2.4)); },
  back(p, t, k) {
    const a = clamp(t / 0.25) * (t > HIT ? clamp(1 - (t - HIT) / 0.5) : 1);
    if (a > 0) { dial(p, 0, 0, 34, 0.4, 24, t * t * 5, k.C[4], a, 3, (g) => Math.sin(g) < 0); dial(p, 0, 0, 24, 0.4, 12, -t * t * 8, k.C[5], a, 4, (g) => Math.sin(g) < 0); }
    if (t > HIT) column(p, 0, 2, 13 * clamp(1 - (t - HIT) / 0.55), 92 * ease.outCubic(clamp((t - HIT) / 0.14)), k.C, clamp(1 - (t - HIT) / 0.6) * 0.8, t);
  },
  draw(p, t, k) {
    const a = clamp(t / 0.25) * (t > HIT ? clamp(1 - (t - HIT) / 0.5) : 1);
    if (a > 0) { dial(p, 0, 0, 34, 0.4, 24, t * t * 5, k.C[5], a, 3, (g) => Math.sin(g) >= 0); dial(p, 0, 0, 24, 0.4, 12, -t * t * 8, k.C[6], a, 4, (g) => Math.sin(g) >= 0); p.glow(0, 0, 30, k.C[4], 0.22 * a); }
    if (t < HIT) core(p, 0, Y, 0.8 + 3 * (t / HIT) ** 2, k.C, 0.4 + 0.6 * t / HIT);
    else if (t < HIT + 0.13) core(p, 0, Y, 8 * (1 - (t - HIT) / 0.13), k.C, 1);
  },
});
