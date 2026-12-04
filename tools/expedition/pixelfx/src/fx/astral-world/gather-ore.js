import { world, stage, burstAt, P, B, TAU, WHITE, clamp, flareRays, sparkle } from "./_kit.js";
export const meta = world({ name: "Mine ore", desc: "A pick strike: hard white sparks, stone chunks tumbling and settling, a puff of rock dust, then the vein glinting.", tags: ["gather", "ore", "stone", "one-shot"], size: [104, 96], origin: [52, 80], duration: 1.8,
  options: { palette: ["#0e0e12", "#24222c", "#42404c", "#646272", "#9290a2", "#c4c2d0", "#f0eefa", "#ffffff"], glint: "#ffd450", seed: 4 } });
const Y = -12;
export const create = (o) => stage(o, 8, {
  sparks: ["#ffffff", "#fff0b0", "#ffb84a", "#b0541a"],
  cues: [[0.04, (k) => {
    k.lights.add(0, Y, 34, "#ffd08a", 0.65, 0.22); k.lights.add(0, Y, 12, WHITE, 0.7, 0.08);
    burstAt(k, P.SPARK, 26, 0, Y, { a0: -Math.PI * 1.05, a1: 0.1, v0: 70, v1: 230, life: [0.2, 0.6] });
    for (let i = 0; i < 11; i++) { const a = -Math.PI * k.R.range(0.1, 0.9), v = k.R.range(80, 190); k.bits.add({ kind: B.CHUNK, x: 0, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: k.R.range(0, TAU), va: k.R.range(-14, 14), s: k.R.range(1.6, 3.4), ramp: [k.C[1], k.C[2], k.C[3], k.C[4], k.C[5]], g: 0.8, bounce: 0.32, life: k.R.range(0.8, 1.4) }); }
    burstAt(k, P.DUST, 13, 0, -4, { v0: 14, v1: 56, sy: 0.5, life: [0.4, 0.9], col: k.C[4], size: [2.4, 5] });
    burstAt(k, P.GRIT, 16, 0, Y, { a0: -Math.PI, a1: 0, v0: 60, v1: 150, life: [0.6, 1], col: k.C[3], size: [1, 2] });
  }], [0.5, (k) => { for (let i = 0; i < 5; i++) k.ps.spawn(P.STAR, k.R.range(-13, 13), k.R.range(-20, -2), 0, -4, k.R.range(0.4, 0.8), o.glint, k.R.range(1.5, 3.4), i * 0.13); }]],
  draw(p, t, k) { if (t > 0.03 && t < 0.17) { const u = 1 - clamp((t - 0.05) / 0.12); sparkle(p, 0, Y, 14 * u, 0xffd8f4ff, 0xff60b4f0, 0.7 * u); p.circle(0, Y, 3.4 * u, WHITE); } },
});
