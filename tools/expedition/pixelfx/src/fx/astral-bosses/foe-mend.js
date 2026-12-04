import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe mend", desc: "Soft green rings climb the body while leaves of light drift up and settle.",
  size: [176, 208], origin: [88, 176], duration: 1.3, hit: 0.5, options: { palette: ["#06180e", "#0e3a20", "#1c6c38", "#3ca858", "#74dc84", "#b4f6b4", "#e8ffe4", "#ffffff"], seed: 306 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.5;
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.25, (p, u, t) => { const f = clamp(t / 0.15) * (1 - smooth(0.95, 1.22, t)); for (let r = 0; r < 4; r++) { const q = fract(t * 0.9 + r / 4), y = -q * 140, w = 56 * Math.sin(0.5 + q * 2.1); for (let g = 0; g < TAU; g += 0.02) if ((Math.sin(g) < 0) === back) p.circle(Math.cos(g) * w, y + Math.sin(g) * w * 0.26, 1.6, back ? C[3] : C[6], f * Math.sin(q * PI)); } });
  k.back(0, 1.25, (p, u, t) => pool(p, 0, 2, 72, 20, C[4], 0.8 * clamp(t / 0.2) * (1 - smooth(0.9, 1.22, t)))); k.every(0, 1.0, 30, () => k.fl.add("leaf", R.range(-50, 50), -R.range(0, 20), R.range(-10, 10), -R.range(50, 120), { c: ["#1c6c38", "#3ca858", "#74dc84", "#e8ffe4"], s: R.range(3, 6), g: -0.05, sway: 30, life: 0.9 })); rise(k, 0, 1.0, 70, { w: 50, h: 100, v: [20, 70], cols: [C[6], C[5]], kind: P.STAR }); flash(k, HIT, 0, -80, 40, { rays: false });
});
