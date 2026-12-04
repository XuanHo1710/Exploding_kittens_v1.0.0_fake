import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina ribbon spiral", desc: "A long aurora ribbon whirls round and round the field, skims the floor, and snaps tight into a knot of stars.",
  size: [384, 208], origin: [192, 136], duration: 1.4, hit: 0.45, options: { palette: STAR, accent: ROSE, seed: 149 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.45, V = fit(VIOLET, 8);
  const pts = Array.from({ length: 260 }, (_, j) => { const q = j / 259, a = -2.4 + q * 12.4, r = 176 - q * 130; return [Math.cos(a) * r, -12 - q * 78 + Math.sin(a) * r * 0.26, Math.sin(a)]; });
  k.front(0, 1.2, (p, u, t) => { const h = ease.inOutQuad(clamp(t / 0.8)), f = 1 - smooth(0.9, 1.18, t); ribbon(p, pts, 12, t, f, t * 0.3, clamp(h * 1.3 - 0.75), clamp(h * 1.3)); const [x, y] = tipOf(pts, clamp(h * 1.3)); if (h < 0.77) star(p, x, y, 22, t * 5, aur(t, 5), f); });
  k.every(0, 0.75, 150, () => { const h = ease.inOutQuad(clamp(k.t / 0.8)), [x, y] = tipOf(pts, clamp(h * 1.3 - R.range(0, 0.3))); k.ps.spawn(P.STAR, x, y, R.range(-30, 30), R.range(-40, 20), R.range(0.3, 0.6), aur(R.next(), 6), R.range(0.8, 2.4)); });
  shock(k, HIT, { r: 180, dur: 0.5, th: 6, sy: 0.26, hot: false }); flash(k, 0.78, 0, -90, 54); burst(k, 0.78, 0, -90, { n: 40, spread: PI, v: [70, 300], cols: [WHITE, C[6], A[5]] }); flash(k, HIT, 120, -30, 40, { rays: false });
});
