import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe bite", desc: "A spectral pair of jaws snaps shut on the mark, leaving two rows of glowing tooth prints.",
  size: [160, 160], origin: [80, 124], duration: 0.9, hit: 0.2, options: { palette: ["#1c0508", "#460c10", "#8c1a18", "#d8402c", "#ff7a4c", "#ffb890", "#ffe8d8", "#ffffff"], seed: 302 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.2;
  const row = (p, y, d, a, hot) => { for (let i = 0; i < 7; i++) { const u = i / 3 - 1, x = u * 44, L = 26 * (1 - Math.abs(u) * 0.35) * (i % 2 ? 0.75 : 1), yy = y - d * u * u * 14; p.tri(x - 7, yy, x + 7, yy, x + u * 2, yy + d * L, hot ? WHITE : C[7], a); p.tri(x, yy, x + 7, yy, x + u * 2, yy + d * L, hot ? WHITE : C[5], a); } };
  k.front(0, 0.6, (p, u, t) => { const g = t < HIT ? lerp(58, 14, ease.inCubic(clamp((t - 0.06) / (HIT - 0.06)))) : 14, f = clamp(t / 0.06) * (1 - smooth(0.3, 0.58, t)); row(p, -56 - g - 6, 1, f, t > HIT && t < HIT + 0.05); row(p, -56 + g + 6, -1, f, t > HIT && t < HIT + 0.05); });
  k.front(HIT, 0.85, (p, u) => { for (let i = 0; i < 7; i++) { const x = (i / 3 - 1) * 40; for (const d of [-1, 1]) p.beam(x, -56 + d * 6, x + 2, -56 + d * 18, 3 * (1 - u), u < 0.2 ? WHITE : C[4], 1 - u); } });
  flash(k, HIT, 0, -56, 44); burst(k, HIT, 0, -56, { n: 30, spread: PI, v: [70, 280] }); shock(k, HIT, { r: 60, dur: 0.35, th: 5, sy: 0.24 });
});
