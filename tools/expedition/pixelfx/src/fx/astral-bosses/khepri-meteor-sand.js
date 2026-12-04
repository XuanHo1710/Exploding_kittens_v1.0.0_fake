import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri sand meteor", desc: "A ball of compressed sand ringed with gold hieroglyph bands falls like a star, bursts into a crater and a ring of standing sand.",
  size: [288, 288], origin: [144, 250], duration: 1.6, hit: 0.5, options: { palette: GOLD, accent: LAPIS, seed: 37 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5;
  const SA = fit(SAND, 8), web = crackWeb(R, 12, 124, 0.24, 2);
  const posAt = (t) => { const u = clamp(t / HIT), e = u * u; return [lerp(-124, 0, e), lerp(-280, -14, e)]; };
  k.back(0, HIT, (p, u) => { for (let g = 0; g < TAU; g += 0.025) { const r = lerp(120, 60, u); p.circle(Math.cos(g) * r, Math.sin(g) * r * 0.24, 0.9, u > 0.7 ? WHITE : C[6], clamp(u * 5)); } pool(p, 0, 0, 100, 26, C[4], u); });
  k.front(0, HIT + 0.02, (p, u, t) => { const tr = Array.from({ length: 22 }, (_, j) => posAt(t - j * 0.011)); streamer(p, tr, 30, SA, 0.8); const [x, y] = posAt(t), r = 23; p.shade(x - r, y - r, x + r, y + r, (px, py, o) => { const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) / r; if (d > 1) return; const n = noise(dx * 0.22 + t * 8, dy * 0.22 - t * 3), b = Math.abs(dy - dx * 0.4 + Math.sin(dx * 0.1 + t * 8) * 2); o.a = 1; o.c = d > 0.92 ? SA[1] : b < 3 ? (Math.floor(dx * 0.6 + t * 30) % 3 ? C[6] : A[3]) : dx + dy < -r * 0.5 ? SA[6] : n > 0.55 ? SA[4] : SA[3]; }); p.glow(x, y, 60, C[5], 0.25); });
  k.every(0, HIT, 150, () => { const [x, y] = posAt(k.t); k.ps.spawn(P.EMBER, x + R.range(-14, 14), y + R.range(-14, 14), R.range(-90, 0), -R.range(40, 160), R.range(0.3, 0.6), R.pick([C[5], SA[5]]), R.range(0.8, 2)); });
  k.back(HIT, 1.55, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 4)), clamp(1 - u * 1.4), 1 - smooth(0.75, 1, u), C); stain(p, 0, 3, 78, 18, SA[0], 0.9 * (1 - u)); pool(p, 0, 2, 138, 34, C[5], 0.9 * (1 - u)); });
  for (let w = 0; w < 2; w++) for (const side of [k.back, k.front]) side(HIT + w * 0.08, HIT + 0.75 + w * 0.08, (p, u) => { const r = 30 + (96 + w * 14) * ease.outCubic(u), h = (92 - w * 30) * Math.sin(Math.min(1, u * 1.25) * PI) ** 0.7; for (let i = 0; i < 250; i++) { const g = (i / 250) * TAU; if ((Math.sin(g) < 0) !== (side === k.back)) continue; const hh = h * (0.4 + 0.6 * noise(i * 0.12, w * 9 + u * 3)), x = Math.cos(g) * r, y = Math.sin(g) * r * 0.24; for (let d = 0; d < hh; d += 1) { const v = d / hh; if (noise(x * 0.14, d * 0.12 - u * 10) < v * 0.8) continue; p.dot(x + d * 0.14 * Math.cos(g), y - d, v > 0.7 ? SA[6] : v > 0.35 ? SA[5] : Math.sin(g) < 0 ? SA[2] : SA[4], 1.15 - u); } } });
  flash(k, HIT, 0, -20, 88); shock(k, HIT, { r: 140, dur: 0.5, th: 12, sy: 0.24, light: 0.9 });
  burst(k, HIT, 0, -8, { n: 64, v: [120, 430], spread: 1.3, jx: 20 }); scraps(k, HIT, "rock", 0, -10, { n: 40, v: [120, 400], spread: 1.3, s: [3, 8], c: SA.slice(1, 6), g: 0.9, life: [0.6, 1] }); roll(k, HIT, 0, { n: 34, col: SA[4], v: [60, 210] });
});
