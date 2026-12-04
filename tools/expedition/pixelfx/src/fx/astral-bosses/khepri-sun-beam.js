import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri sun beam", desc: "A sun disc wheels open behind the mark, its rays turn and lock, and a shaft of noon pours straight down, fusing the sand to glass.",
  size: [224, 336], origin: [112, 300], duration: 1.5, hit: 0.6, options: { palette: GOLD, accent: LAPIS, seed: 33 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.6;
  const web = crackWeb(R, 9, 84, 0.24, 2);
  k.back(0, 1.2, (p, u, t) => { const a = clamp(t / 0.12) * (1 - smooth(0.95, 1.2, t)), g = ease.outBack(clamp(t / 0.3), 1.6); sun(p, 0, -236, 34 * g, t * (t < HIT ? 2.4 : 0.6), C, a); dial(p, 0, -236, 62 * g, 1, t * 2, t * 5, A, a * 0.8, { hands: false, w: 2 }); });
  gather(k, 0, HIT - 0.08, 0, -236, { d: [50, 100], rate: 110, cols: [C[6], C[5], A[5]] });
  k.back(0.1, HIT, (p, u) => { pool(p, 0, 0, 70, 18, C[5], u); for (let g = 0; g < TAU; g += 0.03) { const r = lerp(80, 40, u); p.circle(Math.cos(g) * r, Math.sin(g) * r * 0.24, 1, u > 0.7 ? WHITE : C[6], clamp(u * 5)); } p.glowLine(0, -220, 0, 0, 10, C[5], 0.3 + 0.4 * u); });
  k.front(HIT - 0.04, 1.2, (p, u, t) => { const w = t < HIT + 0.06 ? 40 : 34 * (1 - smooth(HIT + 0.22, 1.1, t)); column(p, 0, -236, 2, w, C, 1 - smooth(1.0, 1.2, t), t, { core: 0.24, taper: 0.2, seed: 3 }); for (let i = 0; i < 5; i++) { const y = -30 - ((t * 320 + i * 46) % 200); band2(p, y, w * 1.25, C, A, clamp(w / 20)); } });
  const band2 = (p, y, w, C, A, a) => { for (let g = 0; g < TAU; g += 0.04) p.dot(Math.cos(g) * w, y + Math.sin(g) * w * 0.22, Math.sin(g) > 0 ? A[6] : A[4], a); };
  k.back(HIT, 1.48, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 4)), clamp(1.2 - u * 1.3), 1 - smooth(0.75, 1, u), C); stain(p, 0, 3, 66, 15, hex("#3a1f08"), 0.8 * (1 - u)); pool(p, 0, 2, 100, 26, C[5], 1.1 * (1 - u)); });
  flash(k, HIT, 0, -10, 66); shock(k, HIT, { r: 104, dur: 0.5, th: 10, sy: 0.24 });
  burst(k, HIT, 0, -4, { n: 54, v: [100, 380], spread: 1.2, jx: 24 }); rise(k, HIT, 1.3, 90, { w: 40, h: 140, v: [40, 130], cols: [C[6], C[5], A[6]], kind: P.MOTE });
  roll(k, HIT, 0, { n: 22, col: hex("#d9ae6c") });
});
