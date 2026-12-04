import { stage, grow, gather, flash, shock, scraps, rise, roll, burst, crackWeb, drawCracks, pool, clamp, ease, smooth, lerp, rand, fit, hex, PI, TAU, WHITE, P, crystal } from "./_kit.js";
import { ICE, VIOLET, SHARD, flake, spike, horse } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal awakening", desc: "Snow spirals in, a cathedral of ice rises pillar by pillar with a frost rose window at its heart, then the whole of it shatters outward.",
  size: [384, 336], origin: [192, 300], duration: 2.5, hit: 1.6, options: { palette: ICE, seed: 22 },
}, (k) => {
  const C = k.C, V = fit(VIOLET, 8), R = k.R, HIT = 1.6, web = crackWeb(R, 13, 184, 0.18, 2);
  const list = []; for (let i = 0; i < 19; i++) { const q = i / 9 - 1, d = Math.abs(q); list.push({ x: q * 168, base: i % 2 ? 4 : -3, h: (244 - 150 * d) * R.range(0.9, 1.1), w: 34 - 12 * d, lean: q * 26, at: 0.3 + (1 - d) * 0.0 + d * 0.5 + R.range(0, 0.05), back: i % 2 === 0 }); }
  gather(k, 0, 1.4, 0, -150, { d: [90, 180], rate: 130, cols: [WHITE, C[6], V[5]] });
  k.every(0, 1.5, 120, () => { const a = R.range(0, TAU); k.ps.spawn(P.FLAKE, Math.cos(a) * 180, -R.range(0, 260), -Math.cos(a) * 140, R.range(-30, 60), R.range(0.6, 1.1), R.pick([WHITE, C[6]]), R.range(0.6, 2)); });
  k.back(0, 2.4, (p, u, t) => { drawCracks(p, web, ease.outCubic(clamp(t / 0.6)), t < HIT ? 0.6 : clamp(1 - (t - HIT) / 0.6), 1 - smooth(1.9, 2.4, t), C); pool(p, 0, 2, 186, 36, C[5], 0.6 * clamp(t / 0.4) * (1 - smooth(1.8, 2.3, t))); const a = smooth(0.6, 1.0, t) * (1 - smooth(HIT, HIT + 0.12, t)); if (a > 0) { p.glow(0, -170, 150, V[4], 0.7 * a); flake(p, 0, -170, 88 * ease.outBack(clamp((t - 0.6) / 0.5)), t * 0.8, V, a, 3.4); flake(p, 0, -170, 56 * ease.outBack(clamp((t - 0.7) / 0.5)), -t * 1.1, C, a, 2.6); p.ring(0, -170, 96 * a, 2.4, C[6], a); p.ring(0, -170, 104 * a, 1.4, V[5], a); } });
  grow(k, list, { rise: 0.16, sink: HIT + 0.02, sinkDur: 0.05, draw: (p, s, h, w, m, t) => crystal(p, s.x, s.base, h, s.w, s.lean, s.back ? [C[0], C[0], C[1], C[2], C[3], C[4], C[5], C[6]] : C, { white: w || t > HIT - 0.04, glint: ((t * 0.8 + s.x * 0.003) % 1.4) }), onUp: (s) => { k.lights.add(s.x, -s.h * 0.5, 60, C[5], 0.45, 0.4); for (let i = 0; i < 6; i++) k.fl.add("shard", s.x + R.range(-10, 10), -2, R.range(-120, 120), -R.range(100, 320), { c: SHARD, s: R.range(3, 7), g: 0.9, life: 0.8 }); } });
  flash(k, HIT, 0, -150, 130); shock(k, HIT, { r: 188, dur: 0.6, th: 15, sy: 0.2, light: 1 });
  k.front(HIT, HIT + 0.45, (p, u) => p.glowRing(0, -150, 190 * ease.outCubic(u), 26, C[6], 0.9 * (1 - u)));
  for (const x of [-120, -60, 0, 60, 120]) scraps(k, HIT, "shard", x, -90, { n: 26, spread: PI, v: [80, 340], s: [6, 15], c: SHARD, g: 0.45, jx: 30, jy: 90, life: [0.55, 0.88] });
  burst(k, HIT, 0, -140, { n: 90, spread: PI, v: [120, 480], jx: 60, cols: [WHITE, C[6], V[6]] });
  roll(k, HIT, 0, { n: 40, col: hex("#c0d8ee"), v: [80, 240], s: [6, 13], jx: 60 });
  rise(k, HIT, 2.3, 90, { w: 170, h: 220, cols: [WHITE, C[6]], kind: P.FLAKE, s: [0.6, 2], v: [-40, 10], life: [0.4, 0.9] });
});
