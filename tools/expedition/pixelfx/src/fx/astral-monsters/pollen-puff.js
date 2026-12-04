import { stage, flash, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A sleepy cloud: soft puffs of pollen bloom on the mark one after another, motes swirl lazily in them, then drift up and thin out.
export const { meta, create } = stage({
  name: "Monster pollen puff", desc: "Soft puffs of pollen bloom on the mark one after another, motes swirl lazily inside, then drift up and thin out.",
  size: [176, 160], origin: [88, 124], duration: 1.1, hit: 0.24, tags: ["monster", "poison", "slow", "one-shot"], options: { palette: SAP, seed: 413 },
}, (k) => {
  const C = k.C, HIT = 0.24;
  const puffs = [[0, -26, 26, 0], [-24, -18, 18, 0.06], [22, -16, 19, 0.1], [-8, -44, 16, 0.14], [14, -40, 15, 0.18]];
  k.back(0, 1.08, (p, u, t) => {
    for (const [x, y, r, d] of puffs) {
      const q = clamp((t - HIT + 0.12 - d) / 0.24), out = smooth(0.55, 1.08, t), rr = r * ease.outBack(q) * (1 + 0.25 * out);
      if (rr < 1) continue;
      const yy = y - out * 22, a = 1 - out;
      p.circle(x, yy, rr, C[3], 0.35 * a); p.circle(x - rr * 0.2, yy - rr * 0.2, rr * 0.75, C[4], 0.4 * a); p.circle(x - rr * 0.35, yy - rr * 0.35, rr * 0.35, C[6], 0.45 * a);
    }
  });
  // motes swirling slowly in the cloud
  k.front(HIT - 0.06, 1.06, (p, u, t) => {
    for (let i = 0; i < 26; i++) {
      const g = rand(i, 3) * TAU + t * (1.5 + rand(i, 5) * 2), r = 6 + rand(i, 7) * 34, x = Math.cos(g) * r, y = -28 + Math.sin(g) * r * 0.55 - u * 30 * rand(i, 9);
      const a = clamp(u * 6) * (1 - smooth(0.6, 1, u));
      p.dot(x, y, i % 4 ? C[6] : WHITE, a); if (i % 3 === 0) p.glow(x, y, 4, C[5], 0.3 * a);
    }
  });
  // a stream of pollen floating in from the left before the cloud opens
  k.front(0, HIT, (p, u) => { for (let i = 0; i < 10; i++) { const s = clamp(u * 1.3 - i * 0.03), x = lerp(-80, 0, s), y = -26 - Math.sin(s * PI + i) * 10; p.circle(x, y, 2.2 - i * 0.15, i % 2 ? C[5] : C[6], s > 0 ? 1 : 0); } });
  flash(k, HIT, 0, -26, 20, { rays: false, light: 0.5 });
  k.every(HIT, 0.9, 16, () => k.ps.spawn(P.MOTE, k.R.range(-30, 30), -k.R.range(10, 40), k.R.range(-8, 8), -k.R.range(10, 30), k.R.range(0.4, 0.7), C[6], 1));
});
