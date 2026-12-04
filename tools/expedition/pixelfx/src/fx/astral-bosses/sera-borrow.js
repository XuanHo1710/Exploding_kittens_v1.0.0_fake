import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina borrow", desc: "A mirror of starlight lifts, shows an echo of someone else, and folds it into a feathered spark.",
  size: [192, 224], origin: [96, 184], duration: 1.5, hit: 0.9, options: { palette: STAR, accent: ROSE, seed: 144 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.9, V = fit(VIOLET, 8);
  k.front(0, HIT + 0.05, (p, u, t) => { const o = ease.outBack(clamp(t / 0.3), 1.3), sx = t > 0.6 ? Math.cos(clamp((t - 0.6) / 0.3) * PI * 1.5) : 1, W = 44 * o * Math.abs(sx) + 1, H = 70 * o; p.shade(-60, -164, 60, -10, (x, y, q) => { const d = (x / W) ** 2 + ((y + 86) / H) ** 2; if (d > 1) return; const rim = d > 0.8, n = fbm(x * 0.03 + t, y * 0.03 - t * 0.6); q.a = 1; q.c = d > 0.94 ? WHITE : rim ? aur(Math.atan2(y + 86, x) / TAU + t, 5) : rand(x | 0, y | 0, 3) > 0.988 ? WHITE : aur(n * 1.3 + t * 0.2, n > 0.5 ? 2 : 1); q.l = C[4]; q.k = rim ? 0.4 : 0.08; }); const f = smooth(0.25, 0.5, t) * (1 - smooth(0.75, 0.9, t)); p.ellipse(0, -112, 9, 10, aur(t, 5), f * Math.abs(sx)); p.poly([[-16 * sx, -50], [16 * sx, -50], [10 * sx, -100], [-10 * sx, -100]], aur(t + 0.2, 4), f); p.glow(0, -86, 100, V[4], 0.4 * o); });
  k.back(0.1, 1.2, (p, u, t) => { for (const s of [-1, 1]) wing(p, s * 30, -70, s, 74, ease.outCubic(clamp((t - 0.1) / 0.5)), t, 0.9 * (1 - smooth(0.9, 1.15, t)), 0.1, 9); });
  scraps(k, HIT, "feather", 0, -86, { n: 24, spread: PI, v: [60, 220], s: [6, 11], c: PLUME, g: 0.1, drag: 1.8, sway: 30, life: [0.4, 0.58] });
  flash(k, HIT, 0, -86, 44); shock(k, HIT, { x: 0, r: 80, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -86, { n: 40, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
