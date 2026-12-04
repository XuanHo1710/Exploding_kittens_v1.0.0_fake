import { stage, roll, scraps, clamp, ease, smooth, lerp, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A roar: three thick arcs of sound open out to the right from the mouth, the air shimmers and the ground dust jumps.
export const { meta, create } = stage({
  name: "Monster roar wave", desc: "Three thick arcs of sound open out from the mouth, with shimmer lines and dust jumping off the ground.",
  size: [176, 128], origin: [48, 100], duration: 1.0, hit: 0.16, tags: ["monster", "roar", "one-shot"], options: { palette: SAP, seed: 404 },
}, (k) => {
  const C = k.C, HIT = 0.16;
  for (let w = 0; w < 3; w++) k.front(HIT + w * 0.13, HIT + w * 0.13 + 0.5, (p, u) => {
    const r = 14 + 110 * ease.outCubic(u), a = 1 - u, th = 4.5 * (1 - u) + 1;
    p.arc(0, -50, r, th, -0.75, 0.75, (v) => (u < 0.2 ? WHITE : v > 0.5 ? C[6] : C[4]), a);
    p.arc(0, -50, r - th - 2, 1, -0.6, 0.6, C[5], a * 0.6);
    for (const g of [-0.5, 0, 0.5]) p.glow(Math.cos(g) * r, -50 + Math.sin(g) * r, 10, C[4], 0.3 * a);
  });
  // shimmer lines running along the cone
  k.front(HIT, HIT + 0.55, (p, u) => { for (let i = 0; i < 7; i++) { const g = -0.6 + i * 0.2, d0 = 20 + 90 * u, d1 = d0 + 16; p.beam(Math.cos(g) * d0, -50 + Math.sin(g) * d0, Math.cos(g) * d1, -50 + Math.sin(g) * d1, 1.6, C[6], 1 - u); } });
  k.front(0, HIT + 0.05, (p, u) => { p.circle(0, -50, 10 * u, C[5], 1); p.circle(0, -50, 5 * u, WHITE); });
  roll(k, HIT + 0.05, 30, { n: 14, dir: 1, col: hex("#857f78"), v: [50, 170] });
  scraps(k, HIT + 0.08, "rock", 40, -2, { n: 10, a: -PI / 2, spread: 0.5, v: [40, 110], s: [1.5, 3], c: ["#3c3833", "#55504a", "#6e6862", "#8a847d"], g: 0.9, jx: 40, life: [0.3, 0.5] });
});
