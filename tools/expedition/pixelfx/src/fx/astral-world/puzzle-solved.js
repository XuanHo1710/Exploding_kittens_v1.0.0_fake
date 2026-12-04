import { world, stage, burstAt, gatherAt, core, column, dial, flareRays, rune, softRing, P, WHITE, GOLD, REGION, fit, ease, clamp, TAU } from "./_kit.js";
export const meta = world({ name: "Puzzle solved", desc: "Eight runes light one by one round a floor dial, fly into the centre, a column of light rises, rings roll out and glints rain.", tags: ["puzzle", "solved", "one-shot"], size: [192, 176], origin: [96, 136], duration: 3, options: { palette: REGION.aurora, gold: GOLD, seed: 4 } });
const IN = 0.8, HIT = 1.05;
export const create = (o) => { const G = fit(o.gold, 8); return stage(o, 8, {
  cues: [[0.5, (k) => gatherAt(k, 0, -14, 24, 60, 0.52, k.C[5], 0.8)],
    [HIT, (k) => { k.lights.add(0, -14, 96, k.C[4], 0.7, 0.8); k.lights.add(0, -14, 30, WHITE, 0.8, 0.14); k.ring(0, 0, 8, 80, 0.9, 6, 0.42); k.ring(0, 0, 6, 50, 0.7, 3, 0.42, G[4]);
      burstAt(k, P.STAR, 30, 0, -14, { v0: 30, v1: 120, up: 34, life: [0.8, 1.6], col: [WHITE, k.C[6], G[5]], size: [1, 3.8] }); burstAt(k, P.MOTE, 30, 0, -14, { v0: 70, v1: 220, life: [0.4, 0.8], col: [k.C[5], G[4]] }); }],
    [HIT + 0.15, (k) => k.ring(0, 0, 6, 62, 0.8, 2.5, 0.42)]],
  tick(dt, t, k) { if (t > HIT && t < 2.2 && k.R.chance(dt * 34)) k.ps.spawn(P.STAR, k.R.range(-46, 46), k.R.range(-100, -20), k.R.range(-4, 4), k.R.range(10, 30), k.R.range(0.4, 0.9), k.R.chance(0.5) ? G[5] : k.C[6], k.R.range(0.8, 2.6)); },
  back(p, t, k) { const a = clamp(t / 0.15) * clamp(1 - (t - 2) / 0.8); if (a > 0) { softRing(p, 0, 0, 46, 0.42, 1.6, [k.C[3], k.C[4], k.C[5]], a * 0.8); softRing(p, 0, 0, 30, 0.42, 1.2, [k.C[3], k.C[4], k.C[5]], a * 0.6); dial(p, 0, 0, 44, 0.42, 32, t * 0.5, k.C[4], a * 0.9); }
    const b = clamp((t - HIT) / 0.12) * clamp(1 - (t - HIT - 0.7) / 0.9); if (b > 0) { flareRays(p, 0, -20, 12, 74 * ease.outCubic(clamp((t - HIT) / 0.3)), -Math.PI, 0, G, b * 0.45, t * 0.7); column(p, 0, 2, 18 * (0.35 + 0.65 * b), 122 * ease.outCubic(clamp((t - HIT) / 0.2)), k.C, b * 0.75, t); } },
  draw(p, t, k) {
    for (let i = 0; i < 8; i++) { const on = 0.04 + i * 0.075, g = -Math.PI / 2 + i / 8 * TAU; if (t < on) continue; const f = ease.inCubic(clamp((t - IN) / (HIT - IN))), r = 38 * (1 - f); if (f >= 1) continue;
      const x = Math.cos(g + f * 2) * r, y = Math.sin(g + f * 2) * r * 0.42 - 14 * f - 2; rune(p, i, x, y, t - on < 0.1 ? WHITE : k.C[6], 1, 1.1, t - on < 0.14 ? 0.8 : 0.35); }
    if (t > HIT - 0.3 && t < HIT) core(p, 0, -14, 4 * clamp((t - HIT + 0.3) / 0.3), k.C, 1); else if (t >= HIT && t < HIT + 0.14) core(p, 0, -14, 10 * (1 - (t - HIT) / 0.14), k.C, 1); } }); };
