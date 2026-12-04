import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe smoke", desc: "A fist of grey smoke pops and rolls low, with a last glint where the body was.",
  size: [192, 160], origin: [96, 124], duration: 1.2, hit: 0.1, options: { palette: ["#14141c", "#2c2c3a", "#4a4a5e", "#74748c", "#a4a4ba", "#ccccdc", "#f0f0f6", "#ffffff"], seed: 307 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.1;
  k.at(HIT, () => { for (let i = 0; i < 70; i++) { const a = R.range(0, TAU), v = R.range(10, 120); k.ps.spawn(P.DUST, R.range(-14, 14), -R.range(10, 90), Math.cos(a) * v, Math.sin(a) * v * 0.6 - 10, R.range(0.5, 1.05), R.pick([hex("#4a4a5e"), hex("#5c5c72"), hex("#34343f"), hex("#74748c")]), R.range(5, 13)); } }); roll(k, HIT, 0, { n: 20, col: hex("#5c5c72"), v: [40, 140], s: [6, 12] });
  flash(k, HIT, 0, -56, 40, { rays: false }); k.front(0.5, 0.95, (p, u) => { const r = 20 * Math.sin(u * PI); for (let i = 0; i < 4; i++) { const g = (i * PI) / 2; taper(p, 14, -70, 14 + Math.cos(g) * r, -70 + Math.sin(g) * r, 4, WHITE, 1); } });
});
