import { stage, flash, burst, scraps, shock, rise, gather, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE } from "./_kit.js";
import { ICE, VIOLET, SHARD, lance, flake } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal duel", desc: "Two crossed lances slam down over the challenged one, a frost crest flares behind them, and they grind apart in sparks.",
  size: [192, 208], origin: [96, 172], duration: 1.3, hit: 0.34, options: { palette: ICE, seed: 13 },
}, (k) => {
  const C = k.C, V = fit(VIOLET, 8), HIT = 0.34;
  k.back(HIT - 0.1, 1.2, (p, u, t) => { const a = clamp((t - HIT + 0.1) / 0.1) * (1 - smooth(0.9, 1.2, t)); flake(p, 0, -84, 54 + 4 * Math.sin(t * 12), t * 0.4, V, a * 0.9, 2.4); p.glow(0, -84, 90, V[4], 0.5 * a); });
  k.front(0, 1.22, (p, u, t) => { const g = ease.inCubic(clamp(t / HIT)), f = 1 - smooth(1.0, 1.2, t), o = smooth(0.85, 1.2, t) * 30; for (const s of [-1, 1]) { const y = lerp(-150, 0, g); lance(p, s * (62 + o), y - 164, -s * (42 - o * 0.3), y - 6, 11, f, t > HIT && t < HIT + 0.05 ? 1 : 0); } });
  gather(k, 0, HIT, 0, -84, { d: [40, 90], rate: 70, cols: [V[5], C[6]] });
  flash(k, HIT, 0, -82, 60); flash(k, HIT, 0, -4, 40, { rays: false });
  burst(k, HIT, 0, -82, { n: 44, spread: PI, v: [80, 340], cols: [WHITE, C[6], V[6]], spark: 0.8 });
  burst(k, HIT, 0, -4, { n: 24, v: [80, 240], spread: 1.3, jx: 40 });
  scraps(k, HIT, "shard", 0, -10, { n: 18, v: [60, 220], s: [3, 6], c: SHARD, g: 0.7, jx: 40 });
  shock(k, HIT, { r: 90, dur: 0.45, th: 8, sy: 0.24 });
  rise(k, HIT, 1.1, 40, { w: 50, h: 120, cols: [WHITE, V[5]], kind: 6, v: [4, 20], s: [0.6, 2], life: [0.2, 0.5] });
});
