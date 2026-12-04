import { stage, cut, flash, burst, scraps, roll, shock, pool, grow, spread, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, lance, spike } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal lance sweep", desc: "A lance sweeps flat along the ground in one great ring, peeling up a curling skin of ice behind it.",
  size: [384, 144], origin: [192, 96], duration: 1.15, hit: 0.3, options: { palette: ICE, seed: 15 },
}, (k) => {
  const C = k.C, HIT = 0.3, R = k.R, V = fit(VIOLET, 8), ang = (t) => -2.6 + 4.9 * ease.inOutCubic(clamp((t - 0.08) / 0.34));
  const list = Array.from({ length: 26 }, (_, i) => { const g = -2.6 + 4.9 * (i / 25), r = 150 + R.range(-8, 8), h = R.range(16, 34); return { g, x: Math.cos(g) * r, base: Math.sin(g) * r * 0.2, h, w: h * 0.4, lean: Math.cos(g) * h * 0.5, at: 0.14 + 0.3 * (i / 25), back: Math.sin(g) < 0 }; });
  grow(k, list.sort((a, b) => a.base - b.base), { sink: 0.66, sinkDur: 0.3, draw: spike(C) });
  k.back(0, 1.05, (p, u, t) => pool(p, 0, 0, 180, 40, C[5], 0.5 * clamp(t / 0.1) * (1 - smooth(0.6, 1.05, t))));
  for (const [r, w, d] of [[164, 15, 0], [140, 9, 0.02], [114, 5, 0.04]]) { const s = { t0: 0.08 + d, cx: 0, cy: -14, R: r, sy: 0.2, a0: -2.6, dir: 1, span: 4.9, W: w, sweep: 0.3, hold: 0.06, trail: 0.3, lens: false, echo: false }; cut(k, { ...s, ramp: d ? V : C }); }
  k.front(0.06, 0.62, (p, u, t) => { const g = ang(t), a = clamp((t - 0.06) / 0.05) * (1 - smooth(0.45, 0.6, t)); lance(p, Math.cos(g) * 40, -14 + Math.sin(g) * 8, Math.cos(g) * 182, -14 + Math.sin(g) * 36, 11, a); });
  flash(k, HIT, 150, -16, 44); shock(k, HIT, { r: 184, dur: 0.45, th: 7, sy: 0.2, hot: false });
  k.every(0.1, 0.45, 160, () => { const g = ang(k.t), x = Math.cos(g) * 165, y = Math.sin(g) * 33; k.fl.add("shard", x, y - 4, Math.cos(g) * R.range(20, 140), -R.range(60, 220), { c: SHARD, s: R.range(3, 6), g: 0.8, life: 0.6 }); k.ps.spawn(P.SPARK, x, y - 6, -Math.sin(g) * 200, -R.range(40, 160), R.range(0.2, 0.5)); });
  roll(k, HIT, 0, { n: 26, col: hex("#b4d0ea"), v: [80, 210], jx: 60 });
});
