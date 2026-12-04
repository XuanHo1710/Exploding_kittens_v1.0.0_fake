import { stage, flash, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A wave of light: three ribbons of aurora unroll low over the ground from the monster to the right, ripple as
// they go, and fade into hanging glints.
export const { meta, create } = stage({
  name: "Monster aurora wave", desc: "Three rippling ribbons of light unroll low over the ground from the monster to the right and fade into hanging glints.",
  size: [256, 144], origin: [48, 112], duration: 1.0, hit: 0.22, tags: ["monster", "light", "wave", "one-shot"], options: { palette: SAP, seed: 418 },
}, (k) => {
  const C = k.C, HIT = 0.22;
  const ribbon = (p, t, i) => {
    const t0 = i * 0.07, u = clamp((t - t0) / (HIT + 0.1)), fade = 1 - smooth(0.45 + i * 0.05, 1.02, t);
    if (u <= 0 || fade <= 0) return;
    const head = 10 + 190 * ease.outCubic(u), base = -10 - i * 12;
    for (let x = 10; x < head; x += 2) {
      const w = Math.sin(x * 0.06 - t * 14 + i) * 6, h = 10 + 8 * Math.sin(x * 0.03 + i * 2 + t * 6), v = (x - 10) / 190;
      const y = base + w;
      // a curtain: a bright lower edge and a pale fringe hanging up from it
      p.beam(x, y, x, y - h, 2, i === 1 ? C[5] : C[4], 0.35 * fade * (1 - v * 0.5));
      p.dot(x, y, x > head - 8 ? WHITE : C[6], fade);
      p.dot(x, y + 1, C[5], fade * 0.8);
    }
    p.glowLine(10, base, head, base, 10, C[4], 0.25 * fade);
  };
  k.front(0, 1.0, (p, u, t) => { for (let i = 0; i < 3; i++) ribbon(p, t, i); });
  k.every(HIT, 0.9, 22, () => k.ps.spawn(P.STAR, k.R.range(20, 200), -k.R.range(10, 50), 0, -k.R.range(4, 14), k.R.range(0.3, 0.6), C[6], 1));
  flash(k, 0.02, 0, -20, 20, { rays: false });
});
