import { stage, flash, scraps, pool, stain, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A glob arcs in from the left, splats on the mark and leaves a bubbling puddle that steams away.
export const { meta, create } = stage({
  name: "Monster spit splat", desc: "A glob of the element's matter arcs in, splats on the mark and leaves a bubbling, steaming puddle.",
  size: [160, 128], origin: [96, 104], duration: 1.2, hit: 0.24, tags: ["monster", "spit", "poison", "one-shot"], options: { palette: SAP, seed: 403 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.24;
  const at = (t) => { const u = clamp(t / HIT); return [lerp(-90, 0, u), -10 - Math.sin(u * PI) * 46 - (1 - u) * 20]; };
  k.front(0, HIT, (p, u, t) => {
    for (let j = 6; j >= 0; j--) { const [x, y] = at(t - j * 0.018); p.circle(x, y, 7 - j * 0.8, j ? C[3 + (j % 2)] : C[5], 1 - j * 0.12); }
    const [x, y] = at(t); p.circle(x - 2, y - 2, 2.4, WHITE); p.glow(x, y, 16, C[5], 0.4);
  });
  // the puddle: spreads fast, bubbles, then shrinks
  k.back(HIT, 1.18, (p, u, t) => {
    const g = ease.outBack(clamp(u * 5)) * (1 - smooth(0.7, 1, u)), rx = 34 * g, ry = 9 * g;
    if (rx < 1) return;
    p.ellipse(0, 0, rx + 2, ry + 1.5, C[1], 0.9); p.ellipse(0, 0, rx, ry, (d) => (d < 0.5 ? C[4] : C[3]), 0.95); p.ellipse(-rx * 0.3, -ry * 0.3, rx * 0.35, ry * 0.3, C[5], 0.8);
    for (let i = 0; i < 6; i++) { const ph = (t * 3 + rand(i, 3)) % 1, x = (rand(i, 5) - 0.5) * rx * 1.4, y = (rand(i, 9) - 0.5) * ry; p.ring(x, y - ph * 3, 1 + ph * 3, 1, C[6], 1 - ph); }
    pool(p, 0, 0, rx * 1.4, ry * 2, C[5], 0.35 * g);
  });
  k.every(HIT + 0.1, 1.0, 22, () => k.ps.spawn(P.VAPOUR, R.range(-26, 26), -R.range(0, 6), R.range(-6, 6), -R.range(14, 34), R.range(0.4, 0.7), C[5], R.range(4, 8)));
  flash(k, HIT, 0, -6, 26, { rays: false });
  scraps(k, HIT, "drop", 0, -4, { n: 18, a: -PI / 2, spread: 1.3, v: [60, 200], s: [2, 4], c: C.slice(3, 7), g: 0.9, jx: 6, life: [0.35, 0.6] });
});
