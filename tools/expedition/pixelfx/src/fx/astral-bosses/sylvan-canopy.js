import { stage, tube, bez, flash, burst, scraps, roll, shock, pool, stain, scrap, clamp, ease, smooth, lerp, rand, fit, hex, PI, WHITE } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan canopy fall", desc: "A shadow spreads on the ground, then a heavy broken bough crashes down leaves first and bursts apart.",
  size: [224, 256], origin: [112, 218], duration: 1.5, hit: 0.55, options: { palette: MOSS, seed: 99 },
}, (k) => {
  const HIT = 0.55, R = k.R, S = fit(SAP, 8), L = fit(LEAF, 4), B2 = BARK.slice(1, 7);
  const tw = Array.from({ length: 46 }, (_, i) => ({ u: 0.15 + R.next() * 0.85, s: R.sign(), d: R.range(8, 44), a: R.range(0, 6.3), z: R.range(8, 13) }));
  k.back(0, HIT + 0.1, (p, u, t) => { stain(p, 0, 2, 20 + 64 * clamp(t / HIT), 6 + 12 * clamp(t / HIT), hex("#06090a"), 0.85 * clamp(t / 0.3), 2); for (let a = 0; a < 6.28; a += 0.02) { const r = lerp(120, 70, clamp(t / HIT)); p.dot(Math.cos(a) * r, 2 + Math.sin(a) * r * 0.2, k.C[5], 0.9 * clamp(t / 0.15)); } });
  k.every(0.05, HIT, 34, () => k.fl.add("leaf", R.range(-70, 70), -210, R.range(-20, 20), R.range(60, 160), { c: LEAF, s: R.range(3, 5), g: 0.2, sway: 30, life: 0.6 }));
  k.front(0.36, HIT + 0.7, (p, u, t) => {
    const d = ease.inQuad(clamp((t - 0.36) / (HIT - 0.36))), y = lerp(-250, 0, d), f = 1 - smooth(HIT + 0.35, HIT + 0.65, t), sq = t > HIT ? 1 - 0.25 * Math.exp(-(t - HIT) * 12) : 1, hot = t > HIT && t < HIT + 0.05 ? 1 : 0;
    const pts = bez(-58, y - 92 * sq, -24, y - 80 * sq, 4, y - 40 * sq, 22, y - 2, 24);
    tube(p, pts, (q) => 14 - 6 * q, B2, { a: f, hot, mark: (q, v, i, n) => (rand(Math.floor(n), Math.floor(v * 4), 8) < 0.15 ? Math.max(1, i - 2) : i) });
    for (const w of tw) { const [x, yy] = pts[Math.round(w.u * 24)]; scrap(p, "leaf", x + Math.cos(w.a) * w.d, yy + Math.sin(w.a) * w.d * 0.7 * sq, w.z, w.a, hot ? [WHITE, WHITE, WHITE, WHITE] : w.a > 3.1 ? [L[0], L[0], L[1], L[2]] : L, f); }
    if (d < 1) for (let i = -3; i < 4; i++) p.line(i * 16, y - 100, i * 16 - 3, y - 160 - Math.abs(i) * 8, k.C[5], 0.5);
  });
  flash(k, HIT, 0, -12, 62, { ramp: S });
  shock(k, HIT, { r: 104, dur: 0.5, th: 10, sy: 0.22, ramp: S });
  burst(k, HIT, 0, -8, { n: 44, v: [100, 380], spread: 1.3, jx: 30, cols: [S[5], S[6], k.C[5]] });
  scraps(k, HIT, "leaf", 0, -30, { n: 44, spread: PI, v: [60, 260], s: [4, 8], c: LEAF, g: 0.16, drag: 1.6, sway: 40, jx: 50, jy: 50, life: [0.6, 0.9] });
  scraps(k, HIT, "shard", 0, -10, { n: 24, v: [100, 320], s: [4, 8], c: BARK.slice(2, 7), g: 0.9, jx: 30, life: [0.55, 0.85] });
  roll(k, HIT, 0, { n: 26, col: hex("#857352"), v: [50, 160], s: [5, 11] });
});
