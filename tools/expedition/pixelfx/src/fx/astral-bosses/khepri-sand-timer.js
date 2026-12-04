import { stage, flash, burst, scraps, roll, shock, rise, pool, clamp, ease, smooth, lerp, fract, fit, PI, TAU, WHITE } from "./_kit.js";
import { GOLD, SAND, LAPIS, hourglass, dial } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri sand timer", desc: "A small golden hourglass lands on the floor, its sand runs out under a ticking dial, then it bursts in a ring of sand.",
  size: [224, 240], origin: [112, 196], duration: 1.6, hit: 1.05, options: { palette: GOLD, accent: LAPIS, seed: 231 },
}, (k) => {
  const C = k.C, A = k.A, HIT = 1.05, S = fit(SAND, 8);
  // ticking dial on the floor: the hand runs once round before it bursts
  k.back(0.05, HIT + 0.05, (p, u, t) => {
    const a = clamp(t / 0.12);
    dial(p, 0, 0, 62, 0.32, -PI / 2, u * TAU - PI / 2, C, a, { ticks: 12, w: 2, hands: true });
    for (let g = 0; g < TAU * u; g += 0.04) p.dot(Math.cos(g - PI / 2) * 54, Math.sin(g - PI / 2) * 54 * 0.32, u > 0.85 ? WHITE : C[5], a);
    pool(p, 0, 0, 46, 14, C[4], 0.35 * u);
  });
  k.front(0, HIT, (p, u, t) => {
    const drop = ease.outBounce(clamp(t / 0.25)), y = lerp(-140, -52, drop), q = clamp((t - 0.25) / (HIT - 0.3));
    hourglass(p, 0, y, 44, q, Math.sin(t * 9) * 0.05 * (t > HIT - 0.25 ? 3 : 0), C, 1, t > HIT - 0.08 ? 1 : 0);
    if (t > HIT - 0.3) p.glow(0, y, 30 + 20 * Math.sin(t * 40), C[5], 0.4);
  });
  flash(k, HIT, 0, -26, 56);
  shock(k, HIT, { r: 96, dur: 0.45, th: 10, sy: 0.32, light: 0.9 });
  shock(k, HIT + 0.06, { r: 70, dur: 0.4, th: 5, sy: 0.32, ramp: A });
  burst(k, HIT, 0, -24, { n: 44, v: [120, 380], spread: 1.6, jx: 10, cols: [C[6], WHITE, C[5]] });
  scraps(k, HIT, "shard", 0, -26, { n: 12, v: [90, 300], s: [3, 6], c: ["#86500c", "#eab232", "#fff3b8", "#ffffff"], g: 0.9, life: [0.4, 0.55] });
  roll(k, HIT, 0, { n: 22, col: S[4], v: [60, 200], s: [4, 9], life: [0.35, 0.55] });
  rise(k, HIT + 0.05, 1.55, 30, { w: 50, cols: [S[5], C[6]], v: [15, 50], life: [0.3, 0.45] });
});
