import { stage, flash, burst, scraps, shock, scrap, rise, pool, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE } from "./_kit.js";
import { SAP } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan petal feint", desc: "A pretty pinwheel of pink petals drifts in and opens right before your eyes, then snaps shut to nothing.",
  size: [192, 176], origin: [96, 140], duration: 1.0, hit: 0.4, options: { palette: ["#2a0a1c", "#5a1238", "#9a2258", "#d84a80", "#ff82aa", "#ffb8cc", "#ffe6ea", "#ffffff"], seed: 95 },
}, (k) => {
  const C = k.C, S = fit(SAP, 8);
  k.front(0, 0.86, (p, u, t) => { const g = ease.outBack(clamp(t / 0.4), 1.4) * (1 - smooth(0.6, 0.85, t)), x = lerp(-50, 0, ease.outCubic(clamp(t / 0.4))); p.glow(x, -56, 80, C[4], 0.4 * g); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + t * (5 - r * 1.4) + r, d = (16 + r * 17) * g; scrap(p, "petal", x + Math.cos(a) * d, -56 + Math.sin(a) * d * 0.9, (15 - r * 2.5) * g + 0.5, a, [C[1], C[3 + (r % 2)], C[4], C[6]]); } p.circle(x, -56, 9 * g, S[5]); p.circle(x, -56, 5 * g, WHITE); });
  flash(k, 0.4, 0, -56, 40);
  scraps(k, 0.4, "petal", 0, -56, { n: 34, spread: PI, v: [50, 210], s: [4, 7], c: [C[2], C[4], C[5], C[6]], g: 0.1, drag: 1.8, sway: 36, life: [0.4, 0.56] });
  burst(k, 0.4, 0, -56, { n: 24, spread: PI, v: [60, 220], cols: [C[5], C[6], S[5]], spark: 0.2, life: [0.25, 0.5] });
  shock(k, 0.4, { r: 70, dur: 0.4, th: 5, sy: 0.22, hot: false });
});
