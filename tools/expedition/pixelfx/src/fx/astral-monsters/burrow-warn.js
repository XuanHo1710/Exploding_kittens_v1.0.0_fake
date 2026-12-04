import { stage, around, stroke, clamp, ease, smooth, lerp, rand, hex, TAU, WHITE, P, DIRT, SAP } from "./_kit.js";
// The ground where a burrowing foe will come up: a ring of cracks closes in, small mounds shake, then the centre bursts white.
export const { meta, create } = stage({
  name: "Monster burrow warning", desc: "Cracks close in on a ring of shaking mounds where a burrowing foe is about to come up.",
  size: [128, 128], origin: [64, 64], duration: 1.0, hit: 0.7, flat: true, tags: ["monster", "warning", "one-shot"], options: { palette: SAP, seed: 401 },
}, (k) => {
  const C = k.C, HIT = 0.7, D = DIRT.map(hex);
  k.back(0, 0.98, (p, u, t) => {
    const q = clamp(t / HIT), a = t < HIT ? 0.35 + 0.65 * q : 1 - smooth(HIT, 0.98, t);
    // the band closes in and gets brighter
    const r = lerp(56, 30, ease.inCubic(q));
    p.ring(0, 0, r + 3, 4, (v) => (v > 0.5 ? C[5] : C[3]), a * 0.9);
    // cracks running from the band toward the centre
    around(9, 0.3, (g, i) => {
      const r0 = r + 2, r1 = lerp(r0, 6, ease.outCubic(clamp((t - i * 0.03) / HIT)));
      const bend = (rand(i, 7) - 0.5) * 0.5;
      stroke(p, r0, g, (r0 + r1) / 2, g + bend, 2, D[1], a);
      stroke(p, (r0 + r1) / 2, g + bend, r1, g, 1.6, D[0], a);
    });
    // little mounds that tremble before the burst
    around(6, 0.5, (g, i) => {
      const s = Math.sin(t * 60 + i * 2) * 1.4 * q, x = Math.cos(g) * (r * 0.62) + s, y = Math.sin(g) * (r * 0.62);
      p.ellipse(x, y, 5, 3.5, D[3], a); p.ellipse(x - 1, y - 1, 3, 2, D[4], a);
    });
    if (t > HIT - 0.06 && t < HIT + 0.12) { const f = 1 - Math.abs(t - HIT) / 0.12; p.circle(0, 0, 14 * f, WHITE, f); p.glow(0, 0, 40, C[5], 0.6 * f); }
  });
  k.at(HIT, () => { for (let i = 0; i < 18; i++) { const g = (i / 18) * TAU; k.ps.spawn(P.GRIT, Math.cos(g) * 10, Math.sin(g) * 10, Math.cos(g) * 90, Math.sin(g) * 90, 0.25, D[3 + (i % 3)], 1.4); } });
});
