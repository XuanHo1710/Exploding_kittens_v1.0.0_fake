import { world, stage, burstAt, P, B, WHITE, TAU, softRing, clamp, sparkle } from "./_kit.js";
export const meta = world({ name: "Chop wood", desc: "An axe bite: a bright cut mark, chips flying off in an arc, bark dust, leaves shaken loose and drifting down.", tags: ["gather", "wood", "one-shot"], size: [96, 96], origin: [48, 80], duration: 1.7,
  options: { palette: ["#160c06", "#2e1a0c", "#4a2c14", "#6a421e", "#8e5c2c", "#b47c40", "#e2b878", "#fff2d0"], leaf: ["#2c6a2c", "#86c850", "#c0ea7a"], seed: 2 } });
const Y = -14;
export const create = (o) => stage(o, 8, {
  cues: [[0.05, (k) => {
    k.lights.add(0, Y, 24, k.C[6], 0.5, 0.16);
    for (let i = 0; i < 14; i++) { const a = -Math.PI * k.R.range(0.08, 0.6), v = k.R.range(90, 210); k.bits.add({ kind: B.CHUNK, x: 0, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: k.R.range(0, TAU), va: k.R.range(-18, 18), s: k.R.range(1.4, 2.6), ramp: [k.C[1], k.C[3], k.C[4], k.C[5], k.C[6]], g: 0.7, bounce: 0.35, life: k.R.range(0.7, 1.2) }); }
    burstAt(k, P.DUST, 9, 0, Y, { v0: 12, v1: 46, up: 8, life: [0.35, 0.7], col: "#a07c50", size: [2, 4.4] });
    for (let i = 0; i < 12; i++) k.bits.add({ kind: B.SHARD, x: k.R.range(-22, 22), y: -k.R.range(24, 46), vx: k.R.range(-20, 20), vy: k.R.range(-10, 10), a: k.R.range(0, TAU), va: k.R.range(-6, 6), s: 3, c: o.leaf[i % 3], g: 0.07, drag: 0.8, life: k.R.range(0.9, 1.5) });
  }]],
  draw(p, t) { if (t > 0.03 && t < 0.2) { const u = clamp((t - 0.03) / 0.05), a = 1 - clamp((t - 0.1) / 0.1); p.beam(-12 + 2 * u, Y - 8, -12 + 22 * u, Y - 8 + 13 * u, 2.2, (v, e) => (e < 0.5 ? WHITE : 0xffa8e0ff), a); p.glowLine(-10, Y - 7, 8, Y + 4, 6, 0xffa8e0ff, 0.28 * a); if (t < 0.12) sparkle(p, 2, Y, 7, 0xffd0f2ff, 0xff78b8e2, 0.6); } },
});
