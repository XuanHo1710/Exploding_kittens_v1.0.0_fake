import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan furnace blast", desc: "A furnace door clangs open and breathes one long roaring cone of white fire across the field.",
  size: [384, 192], origin: [60, 140], duration: 1.4, hit: 0.35, options: { palette: LAVA, accent: IRON, seed: 104 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.35, SMOKE = hex("#4a3a3a");
  k.back(0, 1.25, (p, u, t) => { pool(p, 120, 6, 190, 34, C[4], 0.8 * smooth(0.2, 0.4, t) * (1 - smooth(0.9, 1.25, t))); });
  k.front(0, 1.2, (p, u, t) => { const o = ease.outBack(clamp((t - 0.05) / 0.2)), f = clamp(t / 0.06) * (1 - smooth(0.95, 1.18, t)); for (const s of [-1, 1]) { const x = -6, y0 = -60, hh = 40; p.shade(x - 34, y0 - hh, x + 34, y0 + hh, (px, py, q) => { const dx = (px - x - s * 26 * o) * s, dy = (py - y0) / hh; if (dx < 0 || dx > 22 * Math.sqrt(Math.max(0, 1 - dy * dy)) + 4 || Math.abs(dy) > 1) return; q.a = f; q.c = Math.abs(dy) > 0.9 || dx > 22 * Math.sqrt(1 - dy * dy) + 1 ? A[0] : Math.abs(dy * 5 - Math.round(dy * 5)) < 0.12 ? A[1] : dx < 5 ? A[5] : A[3]; }); } p.glow(-6, -60, 60, C[5], o * f); p.circle(-6, -60, 24 * o, C[6], f); p.circle(-6, -60, 14 * o, WHITE, f); });
  k.front(HIT - 0.06, 1.15, (p, u, t) => { const g = ease.outCubic(clamp((t - HIT + 0.06) / 0.16)), f = 1 - smooth(0.82, 1.14, t), L = 300 * g; for (let d = 0; d < L; d += 1) { const v = d / 300, hw = (10 + 58 * Math.pow(v, 0.8)) * f * (0.82 + 0.3 * noise(d * 0.04 - t * 14, 3)); const cy = -60 + v * 18 + Math.sin(d * 0.03 - t * 16) * 5 * v; for (let q = -hw; q <= hw; q += 1) { const n = noise(d * 0.06 - t * 18, q * 0.09 + 5), e = Math.abs(q) / hw * 0.7 + v * 0.35 + v * v * v * 0.5 + n * 0.42; if (e > 1.15) continue; p.dot(d + 4, cy + q, e < 0.42 ? WHITE : e < 0.62 ? C[6] : e < 0.82 ? C[5] : e < 1 ? C[4] : C[3], 1); } } p.glowLine(0, -60, L, -46, 70, C[4], 0.5 * f); });
  k.every(HIT, 0.95, 150, () => k.ps.spawn(P.EMBER, R.range(60, 290), -R.range(10, 90), R.range(60, 260), -R.range(10, 90), R.range(0.3, 0.6), R.pick([C[5], C[6]]), R.range(1, 2)));
  k.every(HIT + 0.1, 1.0, 30, () => k.ps.spawn(P.SMOKE ?? P.DUST, R.range(120, 290), -R.range(60, 110), R.range(30, 80), -R.range(20, 60), R.range(0.4, 0.7), SMOKE, R.range(6, 12)));
  flash(k, HIT, 0, -60, 70); roll(k, HIT + 0.05, 120, { n: 26, col: SMOKE, dir: 1, v: [80, 260], jx: 40 });
});
