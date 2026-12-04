import { stage, flash, burst, scraps, roll, shock, rise, band, streamer, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, lance } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal lance thrust", desc: "Cold light runs up the lance, it drives straight through in one snap, and three cones of broken air burst off its point.",
  size: [352, 176], origin: [210, 138], duration: 1.1, hit: 0.3, options: { palette: ICE, seed: 5 },
}, (k) => {
  const HIT = 0.3, R = k.R, V = fit(VIOLET, 8), Y = -54;
  k.every(0, HIT - 0.06, 60, () => { const x = R.range(-190, -70); k.ps.spawn(P.STREAK, x, Y + R.range(-26, 26), R.range(60, 160), R.range(-8, 8), 0.2, R.pick([k.C[5], k.C[6], V[5]])); });
  k.front(0, 0.95, (p, u, t) => {
    const draw = ease.outCubic(clamp(t / 0.2)), go = ease.outExpo(clamp((t - 0.24) / 0.1)), back = smooth(0.55, 0.9, t), x = lerp(lerp(-96, -128, draw), 34, go) - 70 * back, a = clamp(t / 0.08) * (1 - smooth(0.6, 0.92, t));
    if (go > 0) for (let i = 0; i < 5; i++) { const yy = Y + (i - 2) * 11, w = (1 - smooth(HIT, HIT + 0.3, t)) * (6 - Math.abs(i - 2) * 1.6); if (w > 0.5) { p.beam(x - 180, yy + (i - 2) * 4, x - 14, yy, w, (q) => (q > 0.8 ? WHITE : q > 0.5 ? k.C[6] : q > 0.25 ? k.C[4] : V[3]), (q) => q * 1.2); } }
    lance(p, x - 170, Y, x, Y, 15, a, t > HIT - 0.04 && t < HIT + 0.04 ? 1 : 0);
  });
  // cones of broken air: rings standing on edge, left behind one after another
  for (let i = 0; i < 4; i++) k.front(HIT + i * 0.03, HIT + i * 0.03 + 0.3, (p, u) => { const r = (14 + i * 9) * (0.4 + 0.9 * ease.outCubic(u)), x = 40 - i * 34; for (let g = 0; g < TAU; g += 0.03) { const w = 3.4 * (1 - u); p.beam(x + Math.cos(g) * r * 0.3, Y + Math.sin(g) * r, x + Math.cos(g) * r * 0.3 - w * 2, Y + Math.sin(g) * r, w, u < 0.3 ? WHITE : k.C[5], 1.1 - u); } p.glow(x, Y, r * 1.4, k.C[5], 0.25 * (1 - u)); });
  flash(k, HIT, 32, Y, 62);
  burst(k, HIT, 34, Y, { n: 50, a: 0, spread: 0.7, v: [160, 520], cols: [k.C[6], k.C[5], V[5]] });
  burst(k, HIT, 34, Y, { n: 20, a: PI, spread: 1.1, v: [60, 200] });
  scraps(k, HIT, "shard", 34, Y, { n: 26, a: 0, spread: 1.1, v: [90, 340], s: [4, 9], c: SHARD, g: 0.6, life: [0.45, 0.75] });
  shock(k, HIT, { x: 30, r: 86, dur: 0.4, th: 6, sy: 0.2 });
  roll(k, HIT, 20, { n: 12, col: hex("#a8c8e8"), dir: 1, v: [60, 190], s: [4, 8] });
  rise(k, HIT, 0.9, 40, { x: 10, y: Y, w: 60, h: 20, v: [-10, 20], cols: [k.C[6], WHITE], kind: P.FLAKE, s: [0.6, 1.6] });
});
