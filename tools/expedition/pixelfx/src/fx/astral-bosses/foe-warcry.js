import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe war cry", desc: "Three hard rings of sound punch outward and the ground jumps under them.",
  size: [256, 192], origin: [128, 140], duration: 1.1, hit: 0.15, options: { palette: ["#1c0508", "#460c10", "#8c1a18", "#d8402c", "#ff7a4c", "#ffb890", "#ffe8d8", "#ffffff"], seed: 304 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.15;
  for (let w = 0; w < 3; w++) k.front(HIT + w * 0.14, HIT + w * 0.14 + 0.42, (p, u) => { const r = 16 + 96 * ease.outCubic(u); for (let g = 0; g < TAU; g += 0.01) { const j = 1 + 0.06 * Math.sin(g * 18 + w), x = Math.cos(g) * r * j, y = -70 + Math.sin(g) * r * 0.62 * j; p.circle(x, y, 2.6 * (1 - u) + 0.5, u < 0.25 ? WHITE : w === 1 ? C[5] : C[4], 1 - u); } p.glowRing(0, -70, r * 0.8, 14, C[4], 0.4 * (1 - u)); });
  k.front(0, HIT + 0.1, (p, u) => { p.circle(0, -70, 20 * u, C[5], 1); p.circle(0, -70, 12 * u, WHITE); }); roll(k, HIT, 0, { n: 24, col: hex("#857a72"), v: [60, 180] }); scraps(k, HIT, "rock", 0, -2, { n: 24, v: [60, 180], spread: 0.6, s: [2, 5], c: ["#2c2c3a", "#4a4a5e", "#74748c", "#a4a4ba"], g: 0.9, jx: 80, life: [0.4, 0.7] }); shock(k, HIT, { r: 120, dur: 0.45, th: 7, sy: 0.24 });
});
