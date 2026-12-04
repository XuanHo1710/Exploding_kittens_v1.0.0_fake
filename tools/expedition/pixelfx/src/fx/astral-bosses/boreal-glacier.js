import { stage, grow, flash, burst, scraps, roll, shock, pool, rise, crystal, clamp, ease, smooth, lerp, fit, hex, PI, WHITE, P } from "./_kit.js";
import { ICE, SHARD, spike } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal glacier wall", desc: "A wall of glacier blades tears up out of the ground and grinds across the field, ploughing snow before it.",
  size: [384, 224], origin: [192, 186], duration: 1.6, hit: 0.6, options: { palette: ICE, seed: 17 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.6;
  const list = Array.from({ length: 34 }, (_, i) => { const u = i / 33, x = lerp(-178, 178, u), row = i % 3; return { x: x + R.range(-4, 4), base: -5 + row * 5, h: R.range(80, 150) * (row === 1 ? 1 : 0.7), w: R.range(22, 36), lean: R.range(14, 34), at: 0.12 + u * 0.62, back: row === 0, off: u * 0.22 }; });
  grow(k, list, { rise: 0.1, sink: 0.96, sinkDur: 0.3, draw: spike(C), onUp: (s) => { k.lights.add(s.x, -s.h * 0.5, 44, C[5], 0.4, 0.3); for (let i = 0; i < 5; i++) { k.fl.add("shard", s.x, -2, R.range(40, 220), -R.range(80, 300), { c: SHARD, s: R.range(3, 7), g: 0.9, life: 0.7 }); k.ps.spawn(P.DUST, s.x + R.range(0, 20), -R.range(0, 16), R.range(60, 200), -R.range(5, 50), R.range(0.4, 0.8), hex("#d4e6f6"), R.range(4, 9)); } } });
  k.back(0, 1.5, (p, u, t) => { const x = lerp(-178, 178, clamp((t - 0.12) / 0.62)); pool(p, x, 2, 90, 24, C[6], 0.7 * (1 - smooth(0.8, 1.1, t))); pool(p, 0, 2, 190, 24, C[4], 0.4 * clamp(t / 0.3) * (1 - smooth(1.1, 1.5, t))); });
  k.front(0.05, 0.9, (p, u, t) => { const x = lerp(-178, 190, clamp((t - 0.08) / 0.62)); for (let i = 0; i < 18; i++) { const a = -i * 0.16, r = 24 + i * 2.4; p.circle(x + 20 + Math.cos(a) * 12 - i * 0.5, -i * 5 + Math.sin(t * 20 + i) * 2, 9 - i * 0.4, i < 4 ? WHITE : C[6], 0.8 - i * 0.04); } p.glow(x + 16, -30, 50, C[6], 0.5); });
  flash(k, HIT, 60, -60, 70); burst(k, HIT, 60, -20, { n: 40, a: -0.6, spread: 1, v: [120, 380] });
  for (let i = 0; i < 6; i++) roll(k, 0.15 + i * 0.1, -160 + i * 64, { n: 8, col: hex("#c4dcf0"), dir: 1, v: [60, 200], s: [5, 10] });
  shock(k, 0.16, { x: -150, r: 90, dur: 0.4, th: 7, sy: 0.2 });
  rise(k, 0.3, 1.3, 70, { w: 180, h: 120, cols: [WHITE, C[6]], kind: P.FLAKE, s: [0.6, 1.6], v: [-10, 30] });
});
