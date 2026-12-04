import { stage, tube, bez, gather, flash, shock, scraps, rise, roll, pool, clamp, ease, smooth, lerp, rand, fit, hex, PI, TAU, WHITE, P, sparkle } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan rest", desc: "The bark giant crumbles into splinters and leaves; warm light sinks into the soil, and one sapling opens a single glowing flower.",
  size: [288, 256], origin: [144, 222], duration: 2.8, hit: 0.35, options: { palette: MOSS, seed: 81 },
}, (k) => {
  const S = fit(SAP, 8), R = k.R, L = fit(LEAF, 4), P2 = fit(["#7a3a10", "#d88a24", "#ffd86a", "#fff8d8"], 4);
  flash(k, 0.35, 0, -70, 80, { ramp: S });
  scraps(k, 0.35, "rock", 0, -50, { n: 46, spread: PI, v: [40, 240], s: [3, 7], c: BARK.slice(1, 6), g: 0.9, jx: 40, jy: 90, life: [0.9, 1.5], back: 0.5 });
  scraps(k, 0.35, "shard", 0, -60, { n: 24, spread: PI, v: [60, 260], s: [4, 8], c: BARK.slice(2, 7), g: 0.8, jx: 30, jy: 80, life: [0.8, 1.2] });
  scraps(k, 0.4, "leaf", 0, -80, { n: 60, spread: PI, v: [30, 200], s: [3, 7], c: LEAF, g: 0.1, drag: 1.4, sway: 44, jx: 50, jy: 110, life: [1.2, 1.9], delay: 0.4 });
  roll(k, 0.4, 0, { n: 28, col: hex("#857352"), v: [30, 130], s: [6, 12], life: [0.9, 1.4] });
  shock(k, 0.35, { r: 136, dur: 0.7, th: 9, sy: 0.2, ramp: S });
  k.every(0.5, 1.3, 70, () => { const a = R.range(0, TAU), d = R.range(60, 140), T = R.range(0.4, 0.7); k.ps.spawn(P.MOTE, Math.cos(a) * d, -R.range(10, 120), (-Math.cos(a) * d) / T, R.range(20, 100), T, R.pick([S[5], S[6], k.C[6]]), 1); });
  k.back(0.6, 2.7, (p, u, t) => pool(p, 0, 2, 120, 28, S[4], 0.7 * smooth(0.6, 1.2, t) * (1 - smooth(2.2, 2.7, t))));
  k.front(1.2, 2.72, (p, u, t) => {
    const g = ease.outCubic(clamp((t - 1.2) / 0.6)), f = 1 - smooth(2.45, 2.7, t), sw = Math.sin(t * 2.6) * 4, pts = bez(0, 2, -12 * g, -26 * g, 14 * g, -56 * g, sw, -84 * g, 26);
    tube(p, pts, (q) => 3.6 * (1 - q * 0.6), ["#14240a", "#2f5a16", "#4f8a24", "#7cbc3a", "#b4e260", "#f0ffb0"], { a: f });
    for (const [q, s] of [[0.4, 1], [0.62, -1]]) { const o = clamp((g - q) / 0.3); if (o <= 0) continue; const [x, y] = pts[Math.round(q * 26)]; for (let d = 0; d < 26 * o; d += 0.5) { const v = d / 26, w = Math.sin(v * PI) * 5.5 * o; for (let j = -w; j <= w; j += 0.5) p.dot(x + s * d, y - 8 * Math.sin(v * 2) + j, Math.abs(j) < 0.5 ? L[3] : j < 0 ? L[2] : L[1], f); } }
    const bl = ease.outBack(clamp((t - 1.75) / 0.35), 1.8), [x, y] = pts[26];
    for (let i = 0; i < 8 && bl > 0; i++) { const a = (i / 8) * TAU + 0.2; for (let d = 0; d < 20 * bl; d += 0.5) { const w = Math.sin((d / 20) * PI) * 4.6; for (let j = -w; j <= w; j += 0.5) p.dot(x + Math.cos(a) * d - Math.sin(a) * j, y + (Math.sin(a) * d + Math.cos(a) * j) * 0.8, d > 14 ? P2[3] : j < 0 ? P2[2] : P2[1], f); } }
    if (bl > 0) { p.circle(x, y, 4.5 * bl, WHITE, f); p.glow(x, y, 74, S[4], 0.75 * bl * f); p.glow(x, y, 22, WHITE, 0.6 * bl * f); }
  });
  flash(k, 1.78, 0, -84, 44, { ramp: S, dur: 0.16 });
  rise(k, 1.7, 2.5, 40, { y: -70, w: 40, h: 30, cols: [S[5], S[6], WHITE], v: [20, 60], life: [0.4, 0.8] });
});
