import { world, stage, burstAt, gatherAt, core, rune, flareRays, softRing, P, B, WHITE, GOLD, clamp, ease, TAU } from "./_kit.js";
export const meta = world({ name: "Lift relic", desc: "Soil falls away, an old disc floats up turning edge-on, its runes wake in gold, it hums and folds into a point of light.", tags: ["gather", "relic", "one-shot"], size: [112, 120], origin: [56, 92], duration: 2.6, options: { palette: GOLD, seed: 3 } });
const END = 1.9;
export const create = (o) => stage(o, 8, {
  cues: [[0, (k) => { burstAt(k, P.DUST, 12, 0, -1, { v0: 10, v1: 40, sy: 0.35, life: [0.4, 0.8], col: "#8a744e", size: [2, 4] }); for (let i = 0; i < 12; i++) k.bits.add({ kind: B.CHUNK, x: k.R.range(-8, 8), y: -2, vx: k.R.range(-60, 60), vy: -k.R.range(50, 130), a: k.R.range(0, TAU), va: k.R.range(-9, 9), s: k.R.range(1.2, 2.2), ramp: ["#1a1208", "#3a2a14", "#5e4624", "#86683a", "#b4935c"], g: 0.8, bounce: 0.3, life: k.R.range(0.6, 1.1) }); }],
    [0.75, (k) => { k.lights.add(0, -32, 44, k.C[4], 0.5, 0.6); k.ring(0, -32, 10, 34, 0.6, 2.5, 1); }], [1.35, (k) => gatherAt(k, 0, -32, 20, 34, 0.52, k.C[5])],
    [END, (k) => { k.lights.add(0, -32, 46, k.C[5], 0.65, 0.4); k.lights.add(0, -32, 16, WHITE, 0.7, 0.1); burstAt(k, P.STAR, 16, 0, -32, { v0: 20, v1: 80, life: [0.35, 0.65], col: [WHITE, k.C[6], k.C[5]], size: [1, 3] }); }]],
  tick(dt, t, k) { if (t < 0.9 && k.R.chance(dt * 24)) k.ps.spawn(P.GRIT, k.R.range(-9, 9), -6 - 24 * t, k.R.range(-6, 6), 10, 0.5, "#86683a", 1); },
  back(p, t, k) { const a = clamp((t - 0.7) / 0.3) * clamp(1 - (t - END) / 0.1); if (a > 0) flareRays(p, 0, -32, 9, 34, 0, TAU * 0.9, k.C, a * 0.4, t); },
  draw(p, t, k) { if (t >= END) { if (t < END + 0.1) core(p, 0, -32, 6 * (1 - (t - END) / 0.1), k.C, 1); return; }
    const y = -6 - 26 * ease.outCubic(clamp(t / 0.8)), sh = clamp((END - t) / 0.2), tw = Math.cos(t * 5.5 * Math.max(0.15, 1 - t * 0.5)), rx = 12 * sh * Math.max(0.16, Math.abs(tw)), ry = 12 * sh, lit = clamp((t - 0.6) / 0.3);
    if (ry > 1) { p.ellipse(0, y, rx + 1, ry + 1, k.C[0]); p.ellipse(0, y, rx, ry, (d, g) => (d > 0.84 ? (Math.sin(g) < -0.2 ? k.C[6] : Math.sin(g) < 0.5 ? k.C[4] : k.C[2]) : d > 0.7 ? k.C[2] : d > 0.34 ? (Math.cos(g + 2.2) > 0.2 ? k.C[4] : k.C[3]) : d > 0.22 ? k.C[1] : lit > 0.3 ? WHITE : k.C[5]));
      if (lit > 0 && rx > 8) for (let i = 0; i < 6; i++) { const g = i / 6 * TAU + t, x = Math.cos(g) * rx * 0.53, yy = y + Math.sin(g) * ry * 0.53; p.px(x, yy, WHITE); p.glow(x, yy, 5, k.C[6], 0.5 * lit); } p.glow(0, y, 18, k.C[4], 0.15 + 0.35 * lit); } } });
