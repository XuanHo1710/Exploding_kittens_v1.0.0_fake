import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina gathered breath", desc: "Aurora folds in from every side, wings half close, and a held breath glows brighter and brighter.",
  size: [256, 272], origin: [128, 232], duration: 1.7, hit: 1.1, options: { palette: STAR, accent: ROSE, seed: 147 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 1.1, V = fit(VIOLET, 8);
  k.back(0, 1.6, (p, u, t) => { const f = clamp(t / 0.2) * (1 - smooth(1.3, 1.6, t)); aurora(p, 0, -30, 116, 190, t, 0.9 * f, t * 0.2); for (const s of [-1, 1]) wing(p, s * 14, -90, s, 108, 0.35 + 0.35 * Math.sin(t * 3) ** 2 + (t > HIT ? 0.4 * ease.outCubic(clamp((t - HIT) / 0.2)) : 0), t, f, 0.1 + t * 0.1, 11, t > HIT && t < HIT + 0.05 ? 1 : 0); pool(p, 0, 2, 110, 28, V[4], 0.7 * f); });
  gather(k, 0, HIT - 0.05, 0, -104, { d: [60, 120], rate: 150, cols: [C[6], A[5], V[5], WHITE], spin: 0.4 }); k.front(0, HIT + 0.2, (p, u, t) => { const r = 4 + 20 * ease.inQuad(clamp(t / HIT)), f = 1 - smooth(HIT, HIT + 0.2, t); p.circle(0, -104, r, aur(t, 5), f); p.circle(0, -104, r * 0.62, WHITE, f); p.glow(0, -104, r * 4, V[4], 0.8 * f); star(p, 0, -104, r * 2.4, t * 2, aur(t, 6), f); });
  scraps(k, HIT, "feather", 0, -104, { n: 26, spread: PI, v: [60, 220], s: [7, 12], c: PLUME, g: 0.1, drag: 1.8, sway: 30, jx: 30, life: [0.4, 0.58] });
  flash(k, HIT, 0, -104, 61); shock(k, HIT, { x: 0, r: 112, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -104, { n: 50, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
