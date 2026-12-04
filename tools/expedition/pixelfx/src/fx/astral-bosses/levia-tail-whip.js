import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan tail whip", desc: "A finned tail arcs over out of the water, cracks down on its mark and throws a crown of spray.",
  size: [352, 224], origin: [220, 186], duration: 1.3, hit: 0.42, options: { palette: SEA, accent: CORAL, seed: 72 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.42, FOAM = hex("#c8eef2");
  const tail = (g) => bez(-200, 10, lerp(-190, -130, g), lerp(-150, -190, g), lerp(-120, 10, g), lerp(-210, -170, g), lerp(-70, 6, g), lerp(-150, 2, g), 44);
  k.front(0, 1.1, (p, u, t) => { const up = ease.outCubic(clamp(t / 0.22)), g = ease.inCubic(clamp((t - 0.24) / 0.18)), f = 1 - smooth(0.8, 1.08, t), pts = tail(g); if (g > 0.1 && t < HIT + 0.1) for (let j = 1; j < 6; j++) { const [x, y] = tail(Math.max(0, g - j * 0.12))[44], [x2, y2] = tail(Math.max(0, g - (j - 1) * 0.12))[44]; p.beam(x, y, x2, y2, 24 - j * 3, j < 3 ? C[6] : C[4], 0.7 - j * 0.1); } body(p, pts, (q) => 17 * (1 - q * 0.8) + 1, C, A, f, { to: up, hot: t > HIT && t < HIT + 0.05 ? 1 : 0 }); if (up > 0.95) { const [x, y] = pts[44], [ox, oy] = pts[38], an = Math.atan2(y - oy, x - ox); for (const s of [-0.7, 0, 0.7]) taper(p, x - Math.cos(an) * 8, y - Math.sin(an) * 8, x + Math.cos(an + s) * 34, y + Math.sin(an + s) * 34, 16, (q) => (q < 0.4 ? A[3] : A[5]), f); } });
  k.every(0.05, 0.4, 70, () => { const pts = tail(ease.inCubic(clamp((k.t - 0.24) / 0.18))), [x, y] = pts[R.int(8, 43)]; k.fl.add("drop", x, y, R.range(-60, 60), R.range(-80, 20), { c: DROP, s: R.range(2, 5), g: 0.9, life: 0.5 }); });
  flash(k, HIT, 2, -10, 56); shock(k, HIT, { r: 112, dur: 0.5, th: 10, sy: 0.22 }); burst(k, HIT, 0, -6, { n: 40, v: [100, 360], spread: 1.2, cols: [WHITE, C[6], A[5]] });
  k.back(HIT, 1.25, (p, u) => pool(p, 0, 2, 120, 28, C[5], 0.8 * (1 - u)));
  k.front(HIT, HIT + 0.5, (p, u) => sheet(p, -56, 56, 4, (x) => 92 * Math.sin(Math.min(1, u * 1.3 + 0.12) * PI) * Math.pow(Math.abs(x) / 56, 0.8) * (1 - Math.abs(x) / 70) * 2, C, 1.1 - u, u, { foam: 8 }));
  scraps(k, HIT, "drop", 0, -6, { n: 50, v: [152, 380], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 0, { n: 24, col: FOAM, v: [60, 200] });
});
