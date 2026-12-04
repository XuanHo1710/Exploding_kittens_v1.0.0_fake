import { stage, grow, tube, bez, flash, burst, scraps, roll, shock, crackWeb, drawCracks, pool, gather, column, rise, clamp, ease, smooth, lerp, rand, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, vine } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan worldroot", desc: "The whole floor cracks gold; hundred-year roots as thick as towers heave up in a wall, coil, shed light from their seams and drag back under.",
  size: [384, 304], origin: [192, 262], duration: 2.0, hit: 0.6, options: { palette: MOSS, seed: 103 },
}, (k) => {
  const HIT = 0.6, S = fit(SAP, 8), R = k.R, web = crackWeb(R, 16, 186, 0.2, 3);
  const list = Array.from({ length: 9 }, (_, i) => { const q = (i - 4) / 4, h = (236 - 96 * Math.abs(q)) * R.range(0.85, 1.05), x = q * 148, b = (q >= 0 ? 1 : -1) * R.range(30, 60); return { x, at: HIT + Math.abs(q) * 0.16, back: i % 2 === 1, w: 22 - 7 * Math.abs(q), seed: i + 3, pts: bez(x, 10, x - b, -h * 0.4, x + b * 1.3, -h * 0.75, x - b * 0.6 - q * 20, -h, 46) }; });
  k.back(0, 1.95, (p, u, t) => { const h = t < HIT ? 0.35 + 0.5 * (t / HIT) : clamp(1.15 - (t - HIT) / 0.9); drawCracks(p, web, t < HIT ? 0.6 * ease.outCubic(t / HIT) : 1, h, 1 - smooth(1.5, 1.95, t), S, { dark: hex("#1a1008"), glow: 11 }); pool(p, 0, 2, 188, 40, S[4], 0.8 * h); });
  gather(k, 0, HIT - 0.05, 0, -6, { d: [70, 180], rate: 110, sy: 0.22, cols: [S[4], S[5], k.C[5]] });
  rise(k, 0, HIT, 70, { w: 160, v: [40, 150], cols: [S[5], S[6]], kind: P.MOTE, life: [0.3, 0.6] });
  const layer = (back) => (p, u, t) => { for (const s of list) { if (s.back !== back || t < s.at) continue; const g = ease.outCubic(clamp((t - s.at) / 0.22)), m = smooth(1.3 + s.seed * 0.02, 1.85, t), to = g * (1 - m); if (to < 0.02) continue; const hot = t - s.at < 0.05 ? 1 : 0, seam = clamp(1.2 - (t - s.at) / 0.7); tube(p, s.pts, (q) => s.w * (1 - q * 0.8) + 0.6, back ? BARK.slice(0, 6) : BARK.slice(1, 7), { to, hot, mark: (q, v, i, n) => (Math.abs(v - Math.sin(n * 0.35) * 0.45) < 0.14 && seam > 0.1 ? 5 : rand(Math.floor(n * 0.9), Math.floor(v * 4), s.seed) < 0.14 ? Math.max(1, i - 2) : i) }); for (let i = 4; i < 46 * to; i += 6) { const [x, y] = s.pts[i]; p.glow(x, y, 20, S[4], 0.4 * seam); } } };
  k.back(HIT, 1.95, layer(true));
  k.front(HIT, 1.95, layer(false));
  for (const s of list) k.at(s.at, () => { k.lights.add(s.x, -40, 70, S[5], 0.6, 0.5); for (let i = 0; i < 9; i++) { const a = -PI / 2 + R.range(-1, 1), v = R.range(120, 380); k.fl.add("rock", s.x + R.range(-14, 14), -2, Math.cos(a) * v, Math.sin(a) * v, { c: BARK.slice(1, 6), s: R.range(3, 7), g: 1, life: R.range(0.7, 1.1) }); k.ps.spawn(P.SPARK, s.x, -4, Math.cos(a) * v * 1.2, Math.sin(a) * v * 1.2, R.range(0.3, 0.7)); } });
  flash(k, HIT, 0, -50, 110, { ramp: S });
  shock(k, HIT, { r: 188, dur: 0.6, th: 16, sy: 0.2, ramp: S, light: 1 });
  shock(k, HIT + 0.14, { r: 170, dur: 0.6, th: 8, sy: 0.2 });
  for (const x of [-140, -70, 0, 70, 140]) roll(k, HIT + Math.abs(x) / 900, x, { n: 14, col: hex("#857352"), v: [40, 170], s: [7, 14], life: [0.7, 1.2] });
  scraps(k, HIT + 0.05, "leaf", 0, -120, { n: 60, spread: PI, v: [60, 300], s: [4, 8], c: LEAF, g: 0.12, drag: 1.4, sway: 46, jx: 130, jy: 120, life: [0.8, 1.25] });
});
