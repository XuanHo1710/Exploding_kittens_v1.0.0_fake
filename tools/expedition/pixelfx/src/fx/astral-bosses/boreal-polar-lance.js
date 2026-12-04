import { stage, grow, flash, burst, scraps, roll, shock, crackWeb, drawCracks, pool, column, gather, rise, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, lance, flake, spike } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal polar lance", desc: "The pole star opens overhead as a frost crest; a lance of pure cold light falls from it and the ground flowers into a giant ice rose.",
  size: [320, 384], origin: [160, 344], duration: 1.9, hit: 0.7, options: { palette: ICE, seed: 19 },
}, (k) => {
  const C = k.C, V = fit(VIOLET, 8), R = k.R, HIT = 0.7, web = crackWeb(R, 14, 150, 0.22, 2);
  k.back(0, 1.2, (p, u, t) => { const a = clamp(t / 0.2) * (1 - smooth(0.9, 1.2, t)), g = ease.outBack(clamp(t / 0.45)); flake(p, 0, -284, 52 * g, t * 1.2, C, a, 3); flake(p, 0, -284, 34 * g, -t * 1.6, V, a, 2); p.glow(0, -284, 110, V[4], 0.6 * a); p.ring(0, -284, 56 * g, 2, C[6], a); });
  gather(k, 0, HIT - 0.1, 0, -284, { d: [50, 130], rate: 110, cols: [C[6], V[5], WHITE] });
  k.back(0.2, HIT, (p, u) => { for (let g = 0; g < TAU; g += 0.02) { const r = lerp(120, 60, u); p.dot(Math.cos(g) * r, Math.sin(g) * r * 0.24, u > 0.7 ? WHITE : C[6], clamp(u * 5)); } pool(p, 0, 0, 110, 28, C[5], 0.8 * u); });
  k.front(HIT - 0.12, 1.25, (p, u, t) => { const d = ease.inCubic(clamp((t - HIT + 0.12) / 0.12)), y = lerp(-300, 8, d), a = 1 - smooth(1.0, 1.24, t); column(p, 0, -284, Math.min(0, y), 18 * (1 - smooth(HIT, HIT + 0.34, t)) + 1, C, 1, t, { taper: -0.1 }); lance(p, 0, y - 190, 0, y, 18, a, t > HIT - 0.04 && t < HIT + 0.06 ? 1 : 0); });
  const list = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 8 + r * 4; i++) { const g = (i / (8 + r * 4)) * TAU + r, rr = 30 + r * 42, h = (104 - r * 30) * R.range(0.85, 1.1); list.push({ x: Math.cos(g) * rr, base: Math.sin(g) * rr * 0.26, h, w: h * 0.34, lean: Math.cos(g) * h * 0.55, at: HIT + r * 0.06 + R.range(0, 0.03), back: Math.sin(g) < 0, off: 0.12 - r * 0.05 }); }
  grow(k, list.sort((a, b) => a.base - b.base), { sink: 1.3, sinkDur: 0.42, draw: spike(C) });
  k.back(HIT, 1.85, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 5)), clamp(1 - u * 1.4), 1 - smooth(0.7, 1, u), C); pool(p, 0, 2, 156, 38, C[5], 0.8 * (1 - u)); });
  flash(k, HIT, 0, -30, 110); shock(k, HIT, { r: 156, dur: 0.55, th: 14, sy: 0.24, light: 1 }); shock(k, HIT + 0.1, { r: 140, dur: 0.5, th: 6, sy: 0.24, ramp: V });
  burst(k, HIT, 0, -10, { n: 80, v: [140, 480], spread: 1.2, jx: 24, cols: [WHITE, C[6], V[6]] });
  scraps(k, HIT, "shard", 0, -20, { n: 44, v: [100, 380], spread: 1.3, s: [4, 9], c: SHARD, g: 0.7, jx: 50, life: [0.6, 1] });
  roll(k, HIT, 0, { n: 34, col: hex("#b4d0ea"), v: [60, 210], s: [5, 12] });
  rise(k, HIT, 1.7, 70, { w: 110, h: 120, cols: [WHITE, C[6], V[6]], kind: P.FLAKE, s: [0.6, 1.8], v: [-10, 40] });
});
