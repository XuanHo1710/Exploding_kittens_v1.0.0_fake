import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe guard", desc: "Plates of hard light snap together into a shield, ring once, and hold.",
  size: [192, 192], origin: [96, 156], duration: 1.1, hit: 0.3, options: { palette: ["#081430", "#123064", "#2058a8", "#4088d8", "#78b8f4", "#b4dcff", "#e8f6ff", "#ffffff"], seed: 305 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.3;
  k.front(0, 1.05, (p, u, t) => { const f = 1 - smooth(0.75, 1.03, t); for (let i = 0; i < 7; i++) { const g = ease.outBack(clamp((t - i * 0.025) / 0.18), 1.5), a = (i / 6 - 0.5) * 2.2, d = 62 + 50 * (1 - g), x = Math.cos(a) * d * 0.7, y = -74 + Math.sin(a) * d; if (t < i * 0.025) continue; const hot = t > HIT && t < HIT + 0.05; p.poly([[x - 12, y - 10], [x + 6, y - 14], [x + 14, y], [x + 6, y + 14], [x - 12, y + 10]], hot ? WHITE : C[6], f); p.poly([[x - 9, y - 7], [x + 4, y - 10], [x + 10, y], [x + 4, y + 10], [x - 9, y + 7]], hot ? WHITE : i % 2 ? C[3] : C[4], f * 0.9); p.glow(x, y, 22, C[4], 0.4 * f); } });
  k.front(HIT, HIT + 0.4, (p, u) => { for (let g = -1.4; g < 1.4; g += 0.012) { const r = 66 + 30 * ease.outCubic(u); p.circle(Math.cos(g) * r * 0.75, -74 + Math.sin(g) * r, 2 * (1 - u) + 0.4, WHITE, 1 - u); } }); flash(k, HIT, 44, -74, 34); burst(k, HIT, 44, -74, { n: 20, a: 0, spread: 1.4, v: [60, 220] }); shock(k, HIT, { r: 70, dur: 0.4, th: 5, sy: 0.24, hot: false });
});
