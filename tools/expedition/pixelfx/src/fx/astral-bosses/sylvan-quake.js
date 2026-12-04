import { stage, grow, shock, flash, burst, scraps, roll, crackWeb, drawCracks, pool, rise, gather, clamp, ease, smooth, fit, hex, PI, WHITE } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, root } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan quake", desc: "The floor bulges, splits along golden seams, and rows of root claws burst out of it from the middle to the edges before sinking back.",
  size: [384, 184], origin: [192, 152], duration: 1.7, hit: 0.4, options: { palette: MOSS, seed: 11 },
}, (k) => {
  const HIT = 0.4, S = fit(SAP, 8), R = k.R, web = crackWeb(R, 13, 180, 0.16, 2);
  const list = [];
  for (let i = 0; i < 17; i++) { const q = (i / 16) * 2 - 1, d = Math.abs(q), x = q * 168 + R.range(-5, 5), h = (108 - 62 * d) * R.range(0.75, 1.15); list.push({ x, h, w: 13 + 9 * (1 - d) * R.range(0.8, 1.2), lean: (q * 0.5 + R.range(-0.25, 0.25)) * h * 0.7, at: HIT + d * 0.22 + R.range(0, 0.03), back: i % 2 === 1, off: d * 0.1, seed: i + 5 }); }
  k.front(0, HIT, (p, u, t) => { for (let i = 0; i < 26; i++) { const x = (i - 12.5) * 12, h = Math.max(0, Math.sin(t * 34 + i * 1.7)) * 3 * u; p.line(x - 4, -h, x + 4, -h, hex("#4c3019")); p.px(x, -h - 1, S[4]); } });
  k.back(0.05, 1.6, (p, u, t) => { const h = t < HIT ? 0.3 + t : clamp(1.1 - (t - HIT) / 0.8); drawCracks(p, web, t < HIT ? (t / HIT) * 0.4 : 0.4 + 0.6 * ease.outCubic(clamp((t - HIT) / 0.3)), h, 1 - smooth(1.2, 1.6, t), S, { dark: hex("#1a1008"), glow: 9 }); pool(p, 0, 2, 180, 24, S[4], 0.4 * h); });
  gather(k, 0, HIT - 0.04, 0, -4, { d: [60, 150], rate: 60, sy: 0.16, cols: [S[4], S[5]] });
  grow(k, list, { sink: 1.02, sinkDur: 0.4, draw: (p, s, h, w) => root(p, s, h, w), onUp: (s) => { for (let i = 0; i < 4; i++) { const a = -PI / 2 + R.range(-0.9, 0.9), v = R.range(80, 240); k.fl.add("rock", s.x + R.range(-4, 4), -2, Math.cos(a) * v, Math.sin(a) * v, { c: BARK.slice(1, 6), s: R.range(2, 4.5), g: 1, life: R.range(0.5, 0.9) }); } k.lights.add(s.x, -s.h * 0.4, 26, S[5], 0.4, 0.3); } });
  flash(k, HIT, 0, -14, 52, { ramp: S });
  shock(k, HIT, { r: 182, dur: 0.6, th: 12, sy: 0.16, ramp: S, light: 0.8 });
  shock(k, HIT + 0.1, { r: 130, dur: 0.55, th: 6, sy: 0.16, ramp: k.C });
  burst(k, HIT, 0, -4, { n: 50, v: [120, 380], spread: 1.1, jx: 30, cols: [S[5], S[6], k.C[5]] });
  scraps(k, HIT, "leaf", 0, -20, { n: 30, v: [60, 240], s: [3, 6], c: LEAF, g: 0.22, drag: 1.8, sway: 40, jx: 120, life: [0.8, 1.1] });
  for (const x of [-110, -40, 40, 110]) roll(k, HIT + Math.abs(x) / 700, x, { n: 9, col: hex("#857352"), s: [5, 11], life: [0.6, 1] });
  rise(k, HIT + 0.2, 1.4, 46, { w: 150, cols: [S[5], k.C[6], k.C[5]], v: [15, 60] });
});
