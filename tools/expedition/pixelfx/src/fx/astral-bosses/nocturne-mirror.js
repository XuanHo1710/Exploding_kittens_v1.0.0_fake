import { stage, flash, burst, scraps, shock, clamp, ease, smooth, lerp, fract, fit, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, moon } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne mirror dash", desc: "A shadow double streaks across in a long rose-red line, slices once, and breaks into moths of light. Pale doubles beside it fade away.",
  size: [384, 200], origin: [40, 150], duration: 1.1, hit: 0.3, options: { palette: NIGHT, accent: ROSE, seed: 261 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.3, M = fit(MOON, 8);
  // the red line of the real double: drawn first, it is the warning
  k.back(0, HIT + 0.35, (p, u, t) => { const a = clamp(t / 0.08) * (1 - smooth(HIT + 0.1, HIT + 0.35, t)); for (let x = 0; x < 340; x += 2) p.dot(x, -30 + Math.sin(x * 0.05) * 1.5, x % 10 < 6 ? A[4] : A[3], a); p.glowLine(0, -30, 340, -30, 12, A[3], 0.3 * a); });
  // pale doubles that fade before the strike
  k.front(0, HIT, (p, u, t) => { for (const [dy, s] of [[-40, 0.6], [26, 0.45]]) { const x = lerp(10, 200, ease.inOutCubic(u)), a = 0.5 * (1 - u); for (let j = 0; j < 5; j++) p.glow(x - j * 14, -30 + dy, 10 - j, M[4], a * (1 - j / 5) * s); } });
  // the real one: a dark blade-shape racing along the line
  k.front(0.06, HIT + 0.12, (p, u, t) => { const x = lerp(0, 320, ease.inCubic(clamp((t - 0.06) / (HIT - 0.06)))), f = 1 - smooth(HIT, HIT + 0.12, t); for (let j = 0; j < 9; j++) { const xx = x - j * 12; p.beam(xx - 18, -30, xx + 6, -30, 8 - j * 0.7, j ? C[3 + (j % 2)] : WHITE, f * (1 - j / 10)); } p.glow(x, -30, 22, A[5], 0.6 * f); });
  k.back(HIT, 1.0, (p, u) => moon(p, 300, -46, 40, 0.06 + 0.1 * u, 0.3, C, (1 - u) * 0.8, 0.6));
  flash(k, HIT, 300, -30, 50);
  shock(k, HIT, { x: 300, r: 70, dur: 0.45, th: 8, sy: 0.3, light: 0.7 });
  burst(k, HIT, 300, -30, { n: 40, v: [100, 360], spread: 1.6, jx: 12, cols: [A[5], WHITE, C[6]] });
  scraps(k, HIT, "thread", 300, -30, { n: 12, spread: 1.6, v: [60, 220], s: [8, 14], c: WING, g: 0.2, life: [0.4, 0.65] });
  k.every(HIT, 0.9, 50, () => k.ps.spawn(P.MOTE, 300 + R.range(-30, 30), -30 + R.range(-20, 20), R.range(-60, 60), R.range(-90, -20), R.range(0.3, 0.55), A[R.chance(0.5) ? 5 : 6], R.range(1, 2.2)));
});
