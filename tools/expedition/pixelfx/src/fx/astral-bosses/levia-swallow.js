import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan swallow", desc: "A round throat of black water lined with teeth irises open beneath, sucks everything down and shuts with a thud of spray.",
  size: [288, 208], origin: [144, 140], duration: 1.5, hit: 0.75, options: { palette: SEA, accent: CORAL, seed: 79 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.75, FOAM = hex("#c8eef2");
  k.back(0, 1.35, (p, u, t) => { const g = ease.outBack(clamp(t / 0.35), 1.3) * (1 - ease.inCubic(clamp((t - HIT + 0.1) / 0.16)) * 0.9), rx = 118 * g, ry = 44 * g; if (rx < 2) return; whirl(p, 0, 2, rx, ry, C, 1, t, 6, 2.6); p.shade(-rx * 0.62, 2 - ry * 0.62, rx * 0.62, 2 + ry * 0.62, (x, y, o) => { const d = Math.hypot(x / (rx * 0.62), (y - 2) / (ry * 0.62)); if (d > 1) return; o.a = 1; o.c = d > 0.9 ? A[3] : d > 0.78 ? A[1] : hex("#02060f"); }); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + t * 0.6, c = Math.cos(a), s = Math.sin(a), q = 0.34 - 0.12 * Math.sin(t * 9); p.tri((c * 0.62 - s * 0.07) * rx, 2 + (s * 0.62 + c * 0.07) * ry, (c * 0.62 + s * 0.07) * rx, 2 + (s * 0.62 - c * 0.07) * ry, c * q * rx, 2 + s * q * ry, s < 0 ? C[5] : C[7], 1); } });
  k.every(0, HIT, 170, () => { const a = R.range(0, TAU), d = R.range(100, 140); k.ps.spawn(P.STREAK, Math.cos(a) * d, -R.range(0, 90), -Math.cos(a) * 240, R.range(60, 200), 0.4, R.pick([C[6], C[5], A[4]])); });
  flash(k, HIT, 0, -8, 70); shock(k, HIT, { r: 140, dur: 0.5, th: 11, sy: 0.3 }); k.front(HIT, HIT + 0.55, (p, u) => sheet(p, -70, 70, 6, (x) => 120 * Math.sin(Math.min(1, u * 1.25 + 0.14) * PI) * Math.pow(Math.cos((x / 70) * PI * 0.5), 1.6) * (0.8 + 0.2 * Math.sin(x * 0.7)), C, 1.1 - u, u, { foam: 9 })); burst(k, HIT, 0, -10, { n: 40, v: [100, 360], spread: 1, cols: [WHITE, C[6], A[5]] });
  scraps(k, HIT, "drop", 0, -6, { n: 50, v: [152, 380], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 0, { n: 24, col: FOAM, v: [60, 200] });
});
