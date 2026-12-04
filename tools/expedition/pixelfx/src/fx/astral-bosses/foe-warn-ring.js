import { taper, stage, warn, cut, gather, flash, burst, scraps, scrap, roll, shock, rise, pool, hoop, around, stroke, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
export const { meta, create } = stage({
  name: "Foe warning ring", desc: "A plain danger ring on the floor: four arrowheads turn inward as a bright band closes.",
  size: [224, 224], origin: [112, 112], duration: 1.3, hit: 0.9, flat: true, options: { palette: ["#1c0508", "#460c10", "#8c1a18", "#d8402c", "#ff7a4c", "#ffb890", "#ffe8d8", "#ffffff"], seed: 301 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.9;
  warn(k, { r: 88, hit: HIT, draw: (p, q, t, a) => { around(4, t * 0.6, (g) => { const r0 = 84, r1 = 62 - 14 * q, c = Math.cos(g), s = Math.sin(g); p.tri(c * r0 - s * 13, s * r0 + c * 13, c * r0 + s * 13, s * r0 - c * 13, c * r1, s * r1, C[6], a); }); around(16, -t * 0.4, (g, i) => stroke(p, 94, g, 100, g, i % 4 ? 1.6 : 3, C[5], a)); } });
});
