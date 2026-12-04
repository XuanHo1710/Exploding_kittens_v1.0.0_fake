import { stage, flash, burst, bolt, Rng, clamp, ease, smooth, lerp, hex, PI, WHITE, P, SAP } from "./_kit.js";
// A straight line of lightning: a spark runs low along the ground from the left to the mark, the line flickers
// between three jagged paths, then cracks white on the mark and leaves crawling sparks.
export const { meta, create } = stage({
  name: "Monster volt line", desc: "A spark runs straight along the ground to the mark, the line flickers, cracks white on the mark and leaves crawling sparks.",
  size: [224, 128], origin: [176, 100], duration: 0.8, hit: 0.2, tags: ["monster", "lightning", "one-shot"], options: { palette: SAP, seed: 411 },
}, (k) => {
  const C = k.C, HIT = 0.2, Y = -14, X0 = -160;
  // three paths made once, then picked by time so the line flickers without changing from bake to bake
  const paths = [0, 1, 2].map((i) => bolt(new Rng(4110 + i), X0, Y, 0, Y, { jag: 0.09, depth: 5 }));
  k.front(0, 0.62, (p, u, t) => {
    const head = lerp(X0, 0, ease.inCubic(clamp(t / HIT))), path = paths[Math.floor(t * 40) % 3];
    const a = t < HIT ? 1 : 1 - smooth(HIT, 0.62, t);
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1], [x1, y1] = path[i];
      if (x0 > head) break;
      p.beam(x0, y0, Math.min(x1, head), y1, 5, C[4], a * 0.8);
      p.beam(x0, y0, Math.min(x1, head), y1, 2, t < HIT + 0.06 ? WHITE : C[6], a);
    }
    if (t < HIT) { p.circle(head, Y, 5, C[6]); p.circle(head, Y, 2.5, WHITE); p.glow(head, Y, 22, C[5], 0.6); }
    p.glowLine(X0, Y, head, Y, 10, C[4], 0.3 * a);
  });
  // sparks that crawl on the mark after the hit
  k.front(HIT, 0.78, (p, u) => {
    for (let i = 0; i < 5; i++) {
      const g = i * 1.3 + u * 6, r = 6 + 14 * u;
      const pts = bolt(new Rng(4200 + i + Math.floor(u * 12) * 7), 0, Y, Math.cos(g) * r, Y + Math.sin(g) * r * 0.5, { jag: 0.35, depth: 3 });
      p.polyline(pts, i % 2 ? C[6] : C[5], 1 - u);
    }
  });
  flash(k, HIT, 0, Y, 30);
  burst(k, HIT, 0, Y, { n: 22, spread: PI, v: [80, 240], life: [0.15, 0.4] });
  k.at(HIT, () => { for (let i = 0; i < 10; i++) k.ps.spawn(P.SPARK, 0, Y, k.R.range(-160, 160), k.R.range(-140, 20), k.R.range(0.15, 0.35), i % 2 ? C[6] : WHITE, 1); });
});
