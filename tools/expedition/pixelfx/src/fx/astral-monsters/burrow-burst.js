import { stage, flash, burst, scraps, roll, shock, crackWeb, drawCracks, clamp, ease, smooth, lerp, hex, PI, TAU, WHITE, P, DIRT, SAP } from "./_kit.js";
// The foe comes up out of the ground: the earth humps, splits, and a fountain of clods and the element's light bursts upward.
export const { meta, create } = stage({
  name: "Monster burrow burst", desc: "The ground humps, splits in a star of cracks and throws a fountain of clods and light straight up.",
  size: [144, 144], origin: [72, 116], duration: 1.1, hit: 0.2, tags: ["monster", "burrow", "one-shot"], options: { palette: SAP, seed: 402 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.2, D = DIRT.map(hex), web = crackWeb(R, 9, 56, 0.28, 2);
  // the hump rises before it breaks
  k.back(0, HIT + 0.05, (p, u) => { const h = 14 * ease.inCubic(u); p.ellipse(0, -h * 0.5, 30, 6 + h * 0.6, D[2], 1); p.ellipse(-4, -h * 0.7, 18, 3 + h * 0.4, D[3], 1); });
  k.back(HIT, 1.08, (p, u) => drawCracks(p, web, ease.outCubic(clamp(u * 4)), clamp(1.2 - u * 1.6), 1 - smooth(0.6, 1, u), C));
  // a column of light out of the hole
  k.front(HIT, HIT + 0.4, (p, u) => { const h = 90 * ease.outCubic(clamp(u * 2)), w = 16 * (1 - u); p.beam(0, 0, 0, -h, w, (v) => (v < 0.3 ? WHITE : v < 0.7 ? C[6] : C[4]), (v) => (1 - v) * (1 - u)); });
  flash(k, HIT, 0, -10, 34);
  scraps(k, HIT, "rock", 0, -4, { n: 26, a: -PI / 2, spread: 0.7, v: [120, 300], s: [2, 5], c: DIRT.slice(1, 5), g: 0.9, jx: 14, life: [0.5, 0.85] });
  burst(k, HIT, 0, -8, { n: 22, spread: 0.6, v: [100, 260] });
  roll(k, HIT, 0, { n: 14, col: D[3], v: [40, 140] });
  shock(k, HIT, { r: 58, dur: 0.4, th: 5, sy: 0.26 });
});
