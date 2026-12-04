import { stage, flash, burst, shock, roll, rise, gather, pool, scrap, orbit, clamp, ease, smooth, lerp, rand, noise, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan spore ring", desc: "Mushrooms pop up in a wide fairy ring, puff their caps and blow a rolling wall of glowing spores outward.",
  size: [384, 176], origin: [192, 132], duration: 1.6, hit: 0.5, options: { palette: ["#101a0a", "#26400e", "#4c6e12", "#86a01c", "#c4d838", "#eef27a", "#fdffc8", "#ffffff"], accent: ["#2a0c1c", "#5a1836", "#9c2c54", "#d85478", "#ff90a4", "#ffc8cc", "#fff0ee", "#ffffff"], seed: 97 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5;
  const caps = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU + R.range(-0.08, 0.08), r = 96 + R.range(-6, 6); return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.26, z: Math.sin(a), h: R.range(20, 36), w: R.range(9, 14), at: 0.04 + R.range(0, 0.22) }; }).sort((a, b) => a.y - b.y);
  const cap = (p, c, t) => { const g = ease.outBack(clamp((t - c.at) / 0.16), 2.4), f = smooth(1.05, 1.4, t), sq = t > HIT - 0.12 && t < HIT ? 0.75 : t < HIT + 0.1 && t >= HIT ? 1.25 : 1, h = c.h * g * (1 - f) * sq, w = c.w * g * (1 - f) / Math.sqrt(sq); if (h < 1) return; p.beam(c.x, c.y, c.x, c.y - h, 5 * g, hex("#f3e6c8")); p.beam(c.x + 1.5, c.y, c.x + 1.5, c.y - h, 2, hex("#c9b48c")); p.shade(c.x - w, c.y - h - w, c.x + w, c.y - h + 3, (x, y, o) => { const dx = (x - c.x) / w, dy = (y - c.y + h) / (w * 0.8); if (dy > 0.18 || dx * dx + dy * dy > 1) return; const spot = rand(Math.floor((x - c.x + 40) / 4), Math.floor((y - c.y + 80) / 4), 4) > 0.78; o.c = dx * dx + dy * dy > 0.82 ? A[1] : spot ? C[6] : dx + dy < -0.7 ? A[5] : dx < 0.2 ? A[4] : A[3]; }); if (t < HIT + 0.2) p.glow(c.x, c.y - h, 18, C[5], 0.5 * g); };
  k.back(0, 1.42, (p, u, t) => { pool(p, 0, 0, 150, 40, C[4], 0.35 * clamp(t / 0.3) * (1 - smooth(1, 1.4, t))); for (const c of caps) if (c.z < 0) cap(p, c, t); });
  k.front(0, 1.42, (p, u, t) => { for (const c of caps) if (c.z >= 0) cap(p, c, t); });
  k.at(HIT, () => { for (const c of caps) { k.lights.add(c.x, c.y - c.h, 26, C[5], 0.4, 0.5); for (let i = 0; i < 7; i++) { const s = Math.sign(c.x) || 1; k.ps.spawn(P.VAPOUR, c.x, c.y - c.h, c.x * R.range(0.3, 1.1), c.z * 20 - R.range(2, 40), R.range(0.5, 0.95), R.pick([C[4], C[5], C[3]]), R.range(4, 9)); if (i < 4) k.ps.spawn(P.STAR, c.x + R.range(-8, 8), c.y - c.h - R.range(0, 14), c.x * R.range(0.2, 0.8), -R.range(10, 50), R.range(0.4, 0.9), R.pick([C[6], C[5]]), R.range(0.6, 2)); } } });
  shock(k, HIT, { r: 186, r0: 96, dur: 0.55, th: 13, sy: 0.26, light: 0.7 });
  shock(k, HIT + 0.07, { r: 160, r0: 80, dur: 0.5, th: 5, sy: 0.26, hot: false });
  rise(k, 0.2, 1.3, 70, { w: 130, h: 30, v: [8, 36], cols: [C[5], C[6]], kind: P.STAR, s: [0.5, 1.6], life: [0.4, 0.8] });
});
