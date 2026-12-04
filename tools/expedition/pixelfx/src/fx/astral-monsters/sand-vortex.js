import { stage, flash, roll, scraps, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A whirlwind on the mark: rings of grit spin up into a funnel, pull tight on the hit, then fling the grit outward.
export const { meta, create } = stage({
  name: "Monster sand vortex", desc: "Rings of grit spin up into a funnel on the mark, pull tight on the hit, then fling the grit outward.",
  size: [176, 192], origin: [88, 160], duration: 1.0, hit: 0.32, tags: ["monster", "wind", "one-shot"], options: { palette: SAP, seed: 412 },
}, (k) => {
  const C = k.C, HIT = 0.32, D = ["#55504a", "#6e6862", "#8a847d", "#a8a29b"].map(hex);
  const ring = (p, t, h, a) => {
    // one ring of the funnel at height h: wider at the top, spinning faster near the ground
    const grow = ease.outCubic(clamp(t / HIT)), tight = t < HIT ? 1 : lerp(0.75, 1.25, ease.outCubic(clamp((t - HIT) / 0.5)));
    const r = (8 + h * 0.34) * grow * tight, spin = t * (14 - h * 0.06) + h * 0.05;
    if (r < 1) return;
    // a few curved streaks per ring, not a full band, so the funnel reads as moving air
    for (let i = 0; i < 4; i++) {
      const g0 = spin + (i / 4) * TAU;
      for (let j = 0; j < 6; j++) {
        const g = g0 + j * 0.16, x = Math.cos(g) * r, y = -h + Math.sin(g) * r * 0.28, near = Math.sin(g) > 0;
        p.dot(x, y, near ? (j > 3 ? WHITE : C[5]) : i % 2 ? D[2] : C[3], a * (near ? 1 : 0.55) * (0.4 + j * 0.12));
        if (near) p.dot(x, y + 1, C[4], a * 0.7);
      }
    }
  };
  k.back(0, 0.96, (p, u, t) => { const a = clamp(t / 0.1) * (1 - smooth(0.6, 0.96, t)); for (let h = 0; h <= 120; h += 15) ring(p, t, h, a * (1 - h / 220)); });
  k.back(0, 0.9, (p, u, t) => p.ellipse(0, 0, 40 * ease.outCubic(clamp(t / HIT)), 9, D[1], 0.5 * (1 - smooth(0.5, 0.9, t))));
  k.every(0, HIT + 0.3, 50, () => { const g = k.R.range(0, TAU), r = k.R.range(10, 30); k.ps.spawn(P.GRIT, Math.cos(g) * r, -k.R.range(0, 30), -Math.sin(g) * 60, -k.R.range(60, 140), k.R.range(0.3, 0.6), D[k.R.int(0, 3)], 1.2); });
  flash(k, HIT, 0, -40, 26, { rays: false });
  roll(k, HIT + 0.04, 0, { n: 16, col: D[2], v: [60, 170] });
  scraps(k, HIT + 0.1, "rock", 0, -50, { n: 14, a: -PI / 2, spread: 2.6, v: [80, 200], s: [1.5, 3], c: ["#3c3833", "#55504a", "#6e6862", "#8a847d"], g: 0.8, jx: 20, life: [0.35, 0.55] });
});
