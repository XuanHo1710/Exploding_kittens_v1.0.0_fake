import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri zero hour", desc: "The world stops under a vast clock; its hands close on twelve, and every second that was held back goes off at once.",
  size: [384, 368], origin: [192, 300], duration: 2.0, hit: 0.75, options: { palette: GOLD, accent: LAPIS, seed: 53 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.75;
  const web = crackWeb(R, 15, 184, 0.22, 2);
  k.back(0, 1.9, (p, u, t) => { const a = clamp(t / 0.18) * (1 - smooth(1.1, 1.5, t)), g = ease.outBack(clamp(t / 0.35), 1.3), q = ease.inCubic(clamp(t / HIT)); p.glow(0, -170, 190, A[3], 0.6 * a); dial(p, 0, -170, 122 * g, 1, -PI / 2 - (1 - q) * 2.4, -PI / 2 - (1 - q) * 9, C, a, { w: 3.4 }); dial(p, 0, -170, 84 * g, 1, 0, 0, A, a * 0.9, { hands: false, w: 2.4, ticks: 24 }); around(12, 0, (b, i) => scrap(p, "scarab", Math.cos(b + t) * 104 * g, -170 + Math.sin(b + t) * 104 * g, 6, b + t + PI / 2, BUG, a, t * 10)); dial(p, 0, 2, 176 * g, 0.22, t, -t * 2, A, a * 0.8, { w: 2 }); });
  gather(k, 0, HIT - 0.1, 0, -170, { d: [80, 170], rate: 130, cols: [C[6], A[6], WHITE] });
  k.at(0, () => { for (let i = 0; i < 60; i++) k.ps.spawn(P.STAR, R.range(-180, 180), -R.range(0, 280), 0, 0, R.range(0.4, 0.75), R.pick([C[6], A[6]]), R.range(0.8, 2.4), R.range(0, 0.3)); });
  k.front(HIT - 0.04, 1.4, (p, u, t) => { const w = t < HIT + 0.08 ? 62 : 52 * (1 - smooth(HIT + 0.1, 1.35, t)); column(p, 0, -330, 2, w, C, 1 - smooth(1.2, 1.4, t), t, { taper: -0.2 }); });
  hourglassDrop();
  function hourglassDrop() { k.front(HIT - 0.3, HIT, (p, u) => hourglass(p, 0, lerp(-170, -60, ease.inCubic(u)), 46, u, u * PI, C, 1, u > 0.9)); }
  k.back(HIT, 1.95, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 4)), clamp(1.1 - u * 1.3), 1 - smooth(0.75, 1, u), C); pool(p, 0, 2, 186, 42, C[5], (1 - u)); });
  flash(k, HIT, 0, -60, 120); shock(k, HIT, { r: 186, dur: 0.6, th: 16, sy: 0.22, light: 1 }); shock(k, HIT + 0.12, { r: 160, dur: 0.55, th: 7, sy: 0.22, ramp: A }); k.front(HIT, HIT + 0.5, (p, u) => p.glowRing(0, -120, 180 * ease.outCubic(u), 26, C[6], 0.9 * (1 - u)));
  burst(k, HIT, 0, -40, { n: 90, spread: PI, v: [140, 480], jx: 20, cols: [C[6], WHITE, A[6]] }); scraps(k, HIT, "gear", 0, -100, { n: 26, spread: PI, v: [80, 320], s: [5, 11], c: GOLD.slice(2, 7), g: 0.6, jx: 60, jy: 100, life: [0.7, 1.1] }); roll(k, HIT, 0, { n: 40, col: hex("#d9ae6c"), v: [70, 240], s: [6, 12] }); rise(k, HIT, 1.8, 90, { w: 130, h: 160, v: [20, 90], cols: [C[6], A[6]], kind: P.MOTE });
});
