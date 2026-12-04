import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan deluge", desc: "The sky opens: two walls of sea rise on both sides with serpents of light inside them and crash together over the field.",
  size: [384, 336], origin: [192, 296], duration: 2.0, hit: 0.85, options: { palette: SEA, accent: CORAL, seed: 81 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.85, FOAM = hex("#c8eef2");
  k.back(0, 1.9, (p, u, t) => { const a = clamp(t / 0.2) * (1 - smooth(1.4, 1.85, t)); pool(p, 0, 4, 190, 38, C[5], 0.8 * a); whirl(p, 0, 2, 180 * ease.outCubic(clamp(t / 0.5)), 36 * ease.outCubic(clamp(t / 0.5)), C, a, t, 6, 1.4); });
  for (const [side, dim] of [[k.back, true], [k.front, false]]) side(0, 1.7, (p, u, t) => { const g = ease.outCubic(clamp(t / 0.55)), m = ease.inCubic(clamp((t - 0.55) / 0.3)), f = 1 - smooth(1.2, 1.6, t), h = (dim ? 210 : 170) * g * (1 - 0.75 * smooth(HIT, 1.4, t)), Q = dim ? [C[0], C[0], C[1], C[1], C[2], C[3], C[4], C[5]] : C; for (const s of [-1, 1]) { const inner = lerp(96, -6, m) + (dim ? 16 : 0); sheet(p, s < 0 ? -190 : inner, s < 0 ? -inner : 190, 8, (x) => h * Math.pow(clamp((Math.abs(x) - inner + 20) / 70), 0.5) * (0.86 + 0.14 * Math.sin(x * 0.06 + t * 6)), Q, f, t * s, { seed: s + 3, foam: 7 }); if (!dim && t < HIT + 0.2) { const pts = Array.from({ length: 40 }, (_, j) => { const q = j / 39; return [s * (170 - q * (170 - inner) + Math.sin(q * 8 + t * 10) * 10), -20 - q * h * 0.8]; }); streamer(p, pts.reverse(), 12, A, 0.9 * g); } } });
  flash(k, HIT, 0, -90, 120); shock(k, HIT, { r: 188, dur: 0.6, th: 16, sy: 0.22, light: 1 }); k.front(HIT, HIT + 0.6, (p, u) => sheet(p, -80, 80, 6, (x) => 280 * Math.sin(Math.min(1, u * 1.15 + 0.2) * PI) ** 0.8 * Math.pow(Math.cos((x / 80) * PI * 0.5), 1.8) * (0.8 + 0.2 * Math.sin(x * 0.5)), C, 1.15 - u, u * 2, { foam: 12 }));
  burst(k, HIT, 0, -60, { n: 90, spread: PI, v: [140, 480], cols: [WHITE, C[6], A[5]] }); rise(k, HIT, 1.8, 80, { w: 150, h: 160, v: [-60, 20], cols: [WHITE, C[6]], kind: P.MOTE });
  scraps(k, HIT, "drop", 0, -6, { n: 100, v: [192, 480], spread: 1.1, s: [3, 7], c: DROP, g: 0.9, drag: 0.4, jx: 30, life: [0.6, 1] }); roll(k, HIT, 0, { n: 24, col: FOAM, v: [60, 200] });
});
