import { stage, flash, burst, scraps, shock, rise, pool, clamp, ease, smooth, lerp, fract, fit, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, whirl } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan vortex", desc: "Three rings of foam spiral inward over a whirlpool, the water drains to a dark eye, then a column of sea bursts out of it.",
  size: [320, 320], origin: [160, 220], duration: 1.8, hit: 1.2, options: { palette: SEA, accent: CORAL, seed: 241 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.2;
  k.back(0, HIT + 0.3, (p, u, t) => {
    const a = clamp(t / 0.2) * (1 - smooth(HIT, HIT + 0.3, t)), r = lerp(150, 110, ease.inCubic(clamp(t / HIT)));
    whirl(p, 0, 0, r, r * 0.34, C, a * 0.55, t * 1.4, 5, 2.2);
    for (let j = 0; j < 3; j++) {
      const rr = r * (1 - fract(t * 0.9 + j / 3)) + 10;
      for (let g = 0; g < TAU; g += 1.6 / rr) p.circle(Math.cos(g + t * 3) * rr, Math.sin(g + t * 3) * rr * 0.34, 1, C[7], a * 0.75 * clamp(rr / 40));
    }
  });
  // spray pulled inward along the spiral
  k.every(0.1, HIT - 0.05, 60, () => { const g = R.range(0, TAU), d = R.range(90, 150); k.ps.spawn(P.MOTE, Math.cos(g) * d, Math.sin(g) * d * 0.34 - 4, -Math.cos(g) * d * 1.4 - Math.sin(g) * 80, -Math.sin(g) * d * 0.4, R.range(0.4, 0.7), C[R.chance(0.5) ? 6 : 5], R.range(1, 2.4)); });
  // the burst: a column of water out of the eye
  k.front(HIT - 0.05, 1.75, (p, u, t) => {
    const g = ease.outExpo(clamp((t - HIT + 0.05) / 0.12)), f = 1 - smooth(1.35, 1.75, t), h = 170 * g * f, w = 34 * (0.7 + 0.3 * g);
    for (let y = 0; y < h; y += 1) { const v = y / Math.max(1, h), ww = w * (1 - v * 0.45) + Math.sin(y * 0.2 + t * 30) * 2; for (let x = -ww; x <= ww; x += 1) { const q = Math.abs(x) / ww; p.dot(x, -y, q < 0.3 ? C[7] : q < 0.6 ? C[6] : q < 0.85 ? C[5] : C[3], f * (q < 0.95 ? 1 : 0.6)); } }
    pool(p, 0, 0, 90, 26, C[5], 0.5 * f);
  });
  flash(k, HIT, 0, -20, 70);
  shock(k, HIT, { r: 140, dur: 0.55, th: 12, sy: 0.34, light: 0.9 });
  shock(k, HIT + 0.08, { r: 100, dur: 0.5, th: 6, sy: 0.34, ramp: A });
  burst(k, HIT, 0, -40, { n: 60, v: [140, 420], spread: 1.2, jx: 20, cols: [C[7], WHITE, C[6]] });
  scraps(k, HIT, "drop", 0, -60, { n: 24, v: [120, 360], spread: 1.3, s: [3, 6], c: DROP, g: 0.9, life: [0.4, 0.55] });
  rise(k, HIT + 0.1, 1.7, 40, { w: 60, cols: [C[6], C[7]], v: [20, 70], life: [0.3, 0.45] });
});
