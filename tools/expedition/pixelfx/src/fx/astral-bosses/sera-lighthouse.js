import { stage, flash, burst, gather, shock, scrap, clamp, ease, smooth, lerp, noise, fract, fit, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, aur } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina prism lighthouse", desc: "A crystal prism turns on its point and throws a long fan of aurora light that swings across the field like a lighthouse beam.",
  size: [384, 288], origin: [192, 230], duration: 1.6, hit: 0.7, options: { palette: STAR, accent: ROSE, seed: 271 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.7, V = fit(VIOLET, 8), PY = -120;
  gather(k, 0, HIT - 0.2, 0, PY, { d: [40, 90], rate: 110, cols: [C[6], A[5], V[5]] });
  // the prism
  k.front(0, 1.5, (p, u, t) => {
    const a = clamp(t / 0.15) * (1 - smooth(1.3, 1.5, t)), g = t * 5;
    for (let i = 0; i < 3; i++) scrap(p, "shard", Math.cos(g + i * 2.1) * 10, PY + Math.sin(g + i * 2.1) * 4, 22, g + i * 2.1 + PI / 2, ["#2e1c74", "#8464e0", "#d6c8ff", "#ffffff"], a);
    p.glow(0, PY, 36, aur(t * 0.5, 5), 0.6 * a);
  });
  // the swinging beam: from far left of the floor to far right
  k.back(HIT - 0.25, 1.45, (p, u, t) => {
    const q = clamp((t - HIT + 0.25) / 0.6), ang = lerp(PI * 0.86, PI * 0.14, ease.inOutCubic(q)), f = clamp((t - HIT + 0.25) / 0.08) * (1 - smooth(1.2, 1.45, t));
    const L = 300, ex = Math.cos(ang) * L, ey = PY + Math.sin(ang) * L * 0.62;
    for (let d = 0; d < L; d += 1) { const x = Math.cos(ang) * d, y = PY + Math.sin(ang) * d * 0.62, hw = (4 + d * 0.06) * f; for (let s = -hw; s <= hw; s += 1) { const v = Math.abs(s) / hw; p.dot(x - Math.sin(ang) * s, y + Math.cos(ang) * s * 0.62, v < 0.3 ? WHITE : aur(d * 0.003 - t * 0.8 + s * 0.01, v < 0.65 ? 6 : 5), v < 0.8 ? 1 : 0.7); } }
    p.glowLine(0, PY, ex, ey, 40, V[3], 0.35 * f);
    p.glow(ex, Math.min(0, ey), 30, aur(t, 6), 0.6 * f);
  });
  k.every(HIT - 0.2, 1.3, 120, () => k.ps.spawn(R.chance(0.3) ? P.STAR : P.MOTE, R.range(-170, 170), R.range(-60, 0), R.range(-40, 40), R.range(-60, -10), R.range(0.3, 0.6), aur(R.next(), 6), R.range(0.8, 2.2)));
  flash(k, HIT - 0.25, 0, PY, 60);
  flash(k, HIT, 0, -10, 70);
  shock(k, HIT, { r: 170, dur: 0.6, th: 8, sy: 0.24, light: 0.7 });
  burst(k, HIT, 0, -12, { n: 40, v: [100, 340], spread: 1.4, jx: 120, cols: [C[6], WHITE, A[5]] });
});
