import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe dash", desc: "Speed lines and a skid of dust left behind a body that has already gone.",
  size: [256, 112], origin: [150, 84], duration: 0.8, hit: 0.1, options: { palette: ["#14141c", "#2c2c3a", "#4a4a5e", "#74748c", "#a4a4ba", "#ccccdc", "#f0f0f6", "#ffffff"], seed: 303 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.1;
  k.front(0, 0.5, (p, u, t) => { for (let i = 0; i < 16; i++) { const y = -8 - i * 4.4, x = lerp(-140, 100, ease.outCubic(clamp(u * 1.2 - rand(i, 2) * 0.2))), L = (50 + 70 * rand(i, 3)) * (1 - u); p.beam(x - L, y, x, y, 2.4 * (1 - u) + 0.4, (v) => (v > 0.7 ? WHITE : v > 0.35 ? C[6] : C[4]), (v) => v * (1.1 - u)); } });
  for (let i = 0; i < 5; i++) roll(k, i * 0.04, -110 + i * 46, { n: 7, col: hex("#a49a90"), dir: -1, v: [20, 120], s: [4, 9] }); scraps(k, 0.04, "rock", -60, -2, { n: 12, a: -2.4, spread: 0.6, v: [60, 220], s: [2, 4], c: ["#2c2c3a", "#4a4a5e", "#74748c", "#a4a4ba"], g: 0.9, jx: 40, life: [0.4, 0.6] }); shock(k, 0, { x: -100, r: 44, dur: 0.35, th: 5, sy: 0.26, hot: false });
});
