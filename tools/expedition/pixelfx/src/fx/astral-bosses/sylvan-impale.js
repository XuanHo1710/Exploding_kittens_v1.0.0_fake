import { stage, grow, flash, burst, scraps, roll, shock, pool, gather, stain, rise, clamp, smooth, fit, hex, PI, TAU, WHITE, P, hoop, band } from "./_kit.js";
import { MOSS, SAP, BARK, root } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan impale", desc: "Sap boils in a ring underfoot, then a fist of roots stabs straight up and twists shut, dripping gold.",
  size: [192, 208], origin: [96, 182], duration: 1.45, hit: 0.5, options: { palette: MOSS, seed: 21 },
}, (k) => {
  const HIT = 0.5, S = fit(SAP, 8), R = k.R;
  k.back(0, HIT, (p, u, t) => { pool(p, 0, 2, 56, 18, S[4], 0.8 * u); for (let i = 0; i < 3; i++) band(p, 0, 2, 52 * (1 - ((u * 2 + i / 3) % 1)), 0.26, 2, 0.9 * u, S); });
  k.every(0, HIT, 36, () => k.ps.spawn(P.MOTE, R.range(-40, 40), R.range(-4, 6), 0, -R.range(40, 110), R.range(0.2, 0.4), S[5], 1));
  const list = [[0, 150, 20, 10, 0, 0], [-16, 112, 15, 26, 0.02, 1], [17, 118, 15, -22, 0.03, 0], [-32, 74, 12, 30, 0.06, 0], [33, 70, 12, -30, 0.07, 1], [-46, 42, 9, 16, 0.1, 1], [47, 44, 9, -16, 0.1, 0], [8, 94, 11, -20, 0.05, 1]].map(([x, h, w, lean, d, back], i) => ({ x, h, w, lean, at: HIT + d, back, seed: i + 2, base: 5 + (back ? -3 : 1) }));
  grow(k, list, { rise: 0.09, sink: 1.0, sinkDur: 0.34, draw: (p, s, h, w) => root(p, s, h, w), onUp: (s) => k.lights.add(s.x, -s.h * 0.5, 36, S[5], 0.5, 0.3) });
  flash(k, HIT, 0, -60, 54, { ramp: S });
  k.front(HIT, HIT + 0.12, (p, u) => p.glowLine(0, 0, 0, -150, 40, WHITE, 0.6 * (1 - u)));
  shock(k, HIT, { r: 84, dur: 0.45, th: 8, sy: 0.28, ramp: S });
  burst(k, HIT, 0, -10, { n: 50, v: [140, 420], spread: 0.7, jx: 24, cols: [S[6], S[5], k.C[6]] });
  scraps(k, HIT, "rock", 0, -4, { n: 18, v: [120, 320], spread: 1, s: [2.5, 5], c: BARK.slice(1, 6), g: 1, jx: 26, life: [0.6, 0.9] });
  scraps(k, HIT + 0.08, "drop", 0, -90, { n: 18, v: [20, 150], spread: 2, s: [2, 3.6], c: SAP.slice(2, 6), g: 0.8, jx: 26, jy: 60, life: [0.5, 0.8] });
  roll(k, HIT, 0, { n: 20, col: hex("#8a7a58") });
  k.back(HIT, 1.4, (p, u) => stain(p, 0, 3, 58, 16, hex("#1c1208"), 0.8 * (1 - u), 8));
  rise(k, HIT + 0.1, 1.25, 40, { w: 48, h: 60, cols: [S[5], S[6]] });
});
