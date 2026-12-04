import { stage, bez, tube, rise, flash, shock, scraps, pool, gather, clamp, ease, smooth, noise, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, AUTUMN, antlers } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan fury", desc: "Red sap bleeds up out of the floor, briars whip round the body, and a crown of burning thorns snaps into place.",
  size: [240, 272], origin: [120, 240], duration: 1.6, hit: 0.5, options: { palette: ["#1a0806", "#4a120a", "#8c2410", "#cc4a14", "#f5832a", "#ffbe52", "#ffeeb0", "#ffffff"], seed: 71 },
}, (k) => {
  const HIT = 0.5, C = k.C, R = k.R;
  const briars = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU, x = 0, z = Math.sin(a); return { x, z, back: z < 0, pts: Array.from({ length: 41 }, (_, j) => { const q = j / 40, g = a + q * 4.2, r = 66 * (1 - q * 0.55) + 8 * Math.sin(q * 9 + i); return [Math.cos(g) * r, -q * 184 + Math.sin(g) * r * 0.22]; }), at: 0.08 + i * 0.05 }; });
  const layer = (back) => (p, u, t) => { for (const b of briars) { if (b.back !== back) continue; const g = ease.outCubic(clamp((t - b.at) / 0.4)), f = smooth(1.1, 1.5, t); if (g <= 0) continue; tube(p, b.pts, (q) => 4.4 * (1 - q * 0.8), ["#120504", "#3a0e08", "#6e1c0c", "#a83a12", "#ea7a24", "#ffd06a"], { to: g, from: f, mark: (q, v, i, n) => (Math.abs(v) < 0.3 && Math.sin(n * 0.5 - t * 12) > 0.3 ? 5 : i) }); for (let i = 3; i < 40 * g; i += 4) if (i / 40 > f) { const [x, y] = b.pts[i], s = i % 8 === 3 ? 1 : -1; p.tri(x, y - 2.5, x, y + 2.5, x + s * 10, y - 8, C[5]); } } };
  k.back(0, 1.55, (p, u, t) => { pool(p, 0, 2, 110, 30, C[4], 0.8 * clamp(t / 0.3) * (1 - smooth(1, 1.5, t))); layer(true)(p, u, t); });
  k.front(0, 1.55, layer(false));
  k.front(HIT - 0.1, 1.55, (p, u, t) => { const f = 1 - smooth(1.25, 1.52, t), b = 1 + 0.05 * Math.sin(t * 18); antlers(p, 0, -176, 56 * b, ease.outBack(clamp((t - HIT + 0.1) / 0.18)), C, f, 3); p.glow(0, -190, 90, C[4], 0.5 * f); });
  gather(k, 0, HIT, 0, -150, { d: [60, 110], rate: 80, cols: [C[5], C[4]] });
  flash(k, HIT, 0, -180, 56); shock(k, HIT, { r: 112, dur: 0.5, th: 10, sy: 0.24 });
  scraps(k, HIT, "leaf", 0, -120, { n: 34, spread: PI, v: [60, 240], s: [3, 6], c: AUTUMN, g: 0.15, sway: 36, jx: 40, jy: 120, life: [0.6, 0.95] });
  rise(k, 0, 1.3, 90, { w: 80, h: 10, cols: [C[5], C[4], C[6]], v: [50, 160] });
});
