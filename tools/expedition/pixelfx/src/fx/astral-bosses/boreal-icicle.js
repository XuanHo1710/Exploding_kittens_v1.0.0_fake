import { stage, flash, burst, scraps, roll, shock, pool, stain, crystal, clamp, ease, smooth, lerp, fit, hex, PI, WHITE, P } from "./_kit.js";
import { ICE, SHARD } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal icicle", desc: "A frost ring marks the spot, a great icicle drops point first, buries itself, rings, cracks and bursts.",
  size: [176, 240], origin: [88, 210], duration: 1.35, hit: 0.46, options: { palette: ICE, seed: 16 },
}, (k) => {
  const C = k.C, HIT = 0.46, R = k.R;
  k.back(0, HIT, (p, u) => { pool(p, 0, 0, 64, 18, C[5], 0.7 * u); for (let g = 0; g < 6.28; g += 0.025) { const r = lerp(76, 44, u); p.dot(Math.cos(g) * r, Math.sin(g) * r * 0.26, u > 0.7 ? WHITE : C[6], clamp(u * 6)); p.dot(Math.cos(g) * (r - 2), Math.sin(g) * (r - 2) * 0.26, C[4], clamp(u * 6)); } });
  const spike = (p, y, h, w, white, a) => { p.shade(-w - 1, y - h, w + 1, y, (x, yy, o) => { const u = (y - yy) / h, hw = w * Math.pow(u, 0.8) * (u > 0.86 ? (1 - u) / 0.14 : 1) + 0.4, e = x / hw; if (Math.abs(e) > 1) return; o.a = a; o.c = white ? WHITE : Math.abs(e) > 1 - 1 / Math.max(1.2, hw) ? (e < 0 ? WHITE : C[1]) : e < -0.45 ? C[6] : e < -0.1 ? C[7] : e < 0.4 ? C[4] : C[3]; }); };
  k.front(0.26, 0.98, (p, u, t) => { const d = ease.inCubic(clamp((t - 0.26) / (HIT - 0.26))), y = lerp(-220, 12, d), q = t > HIT ? Math.sin((t - HIT) * 80) * 2.4 * Math.exp(-(t - HIT) * 10) : 0; if (d < 1) { p.glowLine(0, y, 0, y - 190, 20, C[5], 0.5); for (const i of [-2, -1, 1, 2]) p.line(i * 9, y - 70, i * 9, y - 190, C[6], 0.6); } spike(p, y, 150, 21, t > HIT - 0.02 && t < HIT + 0.05, 1 - smooth(0.86, 0.98, t)); if (t > HIT + 0.2) for (let i = 0; i < 4; i++) { let x = q, yy = -20 - i * 26; for (let j = 0; j < 5 * clamp((t - HIT - 0.2) / 0.2); j++) { const nx = x + (i % 2 ? 1 : -1) * 4, ny = yy - 3 + (j % 2) * 6; p.line(x, yy, nx, ny, WHITE); x = nx; yy = ny; } } });
  flash(k, HIT, 0, -8, 52); shock(k, HIT, { r: 84, dur: 0.45, th: 8, sy: 0.26 });
  burst(k, HIT, 0, -2, { n: 36, v: [100, 340], spread: 1.1 }); roll(k, HIT, 0, { n: 18, col: hex("#b4d0ea") });
  scraps(k, HIT, "shard", 0, -4, { n: 20, v: [80, 260], spread: 1.2, s: [3, 6], c: SHARD, g: 0.8 });
  flash(k, 0.92, 0, -60, 44); scraps(k, 0.92, "shard", 0, -70, { n: 40, spread: PI, v: [60, 260], s: [4, 10], c: SHARD, g: 0.6, jx: 12, jy: 60, life: [0.3, 0.41] });
});
