import { stage, around, stroke, burst, rise, clamp, ease, smooth, lerp, rand, hex, TAU, WHITE, P, SAP } from "./_kit.js";
// A call to the pack: a ring of paw marks lights up one by one around the caster, then pairs of eyes open over them.
export const { meta, create } = stage({
  name: "Monster summon sigil", desc: "A ring of paw marks lights up one by one around the caster, then pairs of glowing eyes open above them.",
  size: [176, 112], origin: [88, 56], duration: 1.2, hit: 0.52, flat: true, tags: ["monster", "summon", "one-shot"], options: { palette: SAP, seed: 407 },
}, (k) => {
  const C = k.C, HIT = 0.52, N = 6;
  k.back(0, 1.18, (p, u, t) => {
    const a = clamp(t / 0.1) * (1 - smooth(0.85, 1.18, t)), r = lerp(30, 60, ease.outCubic(clamp(t / HIT)));
    p.ring(0, 0, r + 2, 2, C[4], a * 0.8); p.ring(0, 0, r - 8, 1, C[3], a * 0.6);
    around(24, t * 0.8, (g, i) => stroke(p, r + 4, g, r + 8, g, i % 4 ? 1 : 2, C[5], a));
    around(N, 0.2, (g, i) => {
      const on = clamp((t - i * 0.06) / 0.1), x = Math.cos(g) * (r - 3), y = Math.sin(g) * (r - 3), c = on >= 1 && t < HIT + 0.08 ? C[6] : C[4];
      if (on <= 0) return;
      // a paw: one pad and three toes
      p.ellipse(x, y + 1, 4, 3, c, a * on); for (let j = -1; j <= 1; j++) p.circle(x + j * 3.4, y - 3.4, 1.6, c, a * on);
    });
    if (t > HIT) around(N, 0.2, (g) => { const x = Math.cos(g) * (r + 14), y = Math.sin(g) * (r + 14) - 8, b = clamp((t - HIT) / 0.08) * a; for (const s of [-1, 1]) p.ellipse(x + s * 3, y, 2.2, 1.2 + Math.sin(t * 9) * 0.4, WHITE, b); p.glow(x, y, 10, C[5], 0.35 * b); });
  });
  burst(k, HIT, 0, 0, { n: 20, spread: 3.1, v: [40, 140] });
  rise(k, 0.1, 1.0, 26, { w: 50, h: 4, cols: [C[5], C[6]] });
});
