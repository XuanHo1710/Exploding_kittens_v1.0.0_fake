import { stage, flash, burst, roll, scraps, shock, clamp, ease, smooth, lerp, rand, hex, PI, WHITE, P, SAP } from "./_kit.js";
// A charge lands: a plough furrow and speed streaks come in from the left, a hard impact star, dust thrown up both ways.
export const { meta, create } = stage({
  name: "Monster charge impact", desc: "A ploughed furrow and speed streaks rush in from the left into a hard impact star and a wall of dust.",
  size: [208, 128], origin: [140, 104], duration: 0.9, hit: 0.18, tags: ["monster", "charge", "one-shot"], options: { palette: SAP, seed: 405 },
}, (k) => {
  const C = k.C, HIT = 0.18;
  // the furrow, drawn on the floor behind the body
  k.back(0, 0.86, (p, u, t) => { const x1 = lerp(-120, 0, ease.outCubic(clamp(t / HIT))), a = 1 - smooth(0.4, 0.86, t); p.beam(-130, 0, x1, 0, 6, hex("#3c3833"), a); p.beam(-130, -2, x1, -2, 2, hex("#6e6862"), a); });
  k.front(0, HIT + 0.2, (p, u, t) => { const a = t < HIT ? 1 : 1 - (t - HIT) / 0.2; for (let i = 0; i < 9; i++) { const y = -10 - i * 7, x = lerp(-130, -6, ease.outCubic(clamp(t / HIT - rand(i, 4) * 0.2))), L = 40 + 50 * rand(i, 6); p.beam(x - L, y, x, y, 2, (v) => (v > 0.7 ? WHITE : C[5]), (v) => v * a); } });
  flash(k, HIT, 0, -40, 40);
  shock(k, HIT, { r: 64, dur: 0.35, th: 6, sy: 0.24 });
  burst(k, HIT, 0, -40, { n: 22, a: 0, spread: 1.2, v: [90, 260] });
  roll(k, HIT, 0, { n: 18, col: hex("#857f78"), v: [50, 180], s: [5, 10] });
  scraps(k, HIT, "rock", 0, -2, { n: 14, a: -PI / 2, spread: 1, v: [80, 220], s: [2, 4], c: ["#3c3833", "#55504a", "#6e6862", "#8a847d"], g: 0.9, jx: 20, life: [0.35, 0.55] });
});
