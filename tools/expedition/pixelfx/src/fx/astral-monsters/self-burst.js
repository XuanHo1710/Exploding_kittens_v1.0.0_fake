import { stage, flash, shock, burst, scraps, band, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A monster about to blow itself up: a warning circle on the ground closes in, a glowing core swells and throbs
// faster and faster with cracks of light, a beat of stillness, then it bursts in a wide flat ring.
export const { meta, create } = stage({
  name: "Monster self burst", desc: "A ground circle closes in while a glowing core swells and throbs faster with cracks of light, then bursts in a wide flat ring.",
  size: [240, 208], origin: [120, 156], duration: 1.3, hit: 0.8, tags: ["monster", "explosion", "warning", "one-shot"], options: { palette: SAP, seed: 417 },
}, (k) => {
  const C = k.C, HIT = 0.8, Y = -40;
  // warning circle: the danger area, so players see how far to run
  k.back(0, HIT + 0.05, (p, u, t) => {
    const q = clamp(t / HIT), r = lerp(96, 78, ease.inCubic(q)), blink = 0.55 + 0.45 * Math.sin(t * (10 + q * 30));
    band(p, 0, 0, r, 0.3, 3, (0.3 + 0.5 * q) * blink, C.slice(2));
    p.ellipse(0, 0, r, r * 0.3, C[2], 0.12 * q);
  });
  // the core swells and throbs faster, with cracks of light
  k.front(0, HIT + 0.04, (p, u, t) => {
    const q = clamp(t / HIT), beat = Math.sin(t * (8 + q * q * 50)) * 0.5 + 0.5, r = 8 + 16 * q + beat * 3 * q;
    p.glow(0, Y, r * 2.2, C[4], 0.3 + 0.4 * q);
    p.circle(0, Y, r, C[4]); p.circle(0, Y, r * 0.7, C[5]); p.circle(-r * 0.2, Y - r * 0.2, r * 0.35, q > 0.85 ? WHITE : C[6]);
    for (let i = 0; i < 6; i++) { const g = rand(i, 2) * TAU, L = r * (0.6 + 0.6 * q); if (q > i / 8) p.beam(Math.cos(g) * 3, Y + Math.sin(g) * 3, Math.cos(g) * L, Y + Math.sin(g) * L, 1.2, WHITE, 0.6 + 0.4 * beat); }
  });
  // the blast: a white ball, a wide flat ring on the ground and flying bits
  k.front(HIT, HIT + 0.3, (p, u) => { p.circle(0, Y, lerp(30, 52, u), u < 0.3 ? WHITE : C[6], 1 - u); p.ring(0, Y, lerp(30, 70, u), 3, C[5], 1 - u); });
  k.every(0.1, HIT - 0.05, 26, () => { const g = k.R.range(0, TAU), d = k.R.range(30, 60); k.ps.spawn(P.MOTE, Math.cos(g) * d, Y + Math.sin(g) * d, -Math.cos(g) * d * 2, -Math.sin(g) * d * 2, 0.4, C[6], 1); });
  shock(k, HIT, { y: 0, r: 100, dur: 0.45, th: 7, sy: 0.3 });
  flash(k, HIT, 0, Y, 50);
  burst(k, HIT, 0, Y, { n: 36, spread: TAU, v: [100, 300], life: [0.25, 0.45] });
  scraps(k, HIT, "rock", 0, -6, { n: 16, a: -PI / 2, spread: 2.6, v: [80, 220], s: [1.5, 3], c: ["#3c3833", "#55504a", "#6e6862", "#8a847d"], g: 0.9, jx: 30, life: [0.3, 0.45] });
});
