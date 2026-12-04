import { stage, flash, shock, scraps, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A burst of spines: the spines bristle in a tight ball, then all shoot out at once in a flat ring, stick in the
// ground around the mark for a moment and crumble.
export const { meta, create } = stage({
  name: "Monster spike burst", desc: "Spines bristle in a tight ball, shoot out at once in a flat ring, stick in the ground for a moment and crumble.",
  size: [208, 160], origin: [104, 112], duration: 0.9, hit: 0.14, tags: ["monster", "spikes", "one-shot"], options: { palette: SAP, seed: 415 },
}, (k) => {
  const C = k.C, HIT = 0.14, N = 16, SY = 0.42, Y = -22, bone = ["#3c3833", "#6e6862", "#a8a29b", "#e8e2da"].map(hex);
  const spine = (p, x, y, g, L, a) => {
    const dx = Math.cos(g), dy = Math.sin(g) * SY;
    p.beam(x - dx * L, y - dy * L, x, y, 3, bone[1], a); p.beam(x - dx * L * 0.8, y - dy * L * 0.8, x, y, 1.6, bone[3], a);
    p.dot(x, y, WHITE, a);
  };
  // bristling ball before the burst
  k.front(0, HIT + 0.02, (p, u) => { const r = lerp(16, 10, u); p.circle(0, Y, r, C[3], 0.5); for (let i = 0; i < N; i++) { const g = (i / N) * TAU; spine(p, Math.cos(g) * (r + 6), Y + Math.sin(g) * (r + 6), g, 7, 1); } });
  // the spines fly out, then sit stuck in the ground and crumble
  k.front(HIT, 0.86, (p, u, t) => {
    const fly = ease.outCubic(clamp((t - HIT) / 0.22)), a = 1 - smooth(0.55, 0.86, t);
    for (let i = 0; i < N; i++) {
      const g = (i / N) * TAU + rand(i, 3) * 0.15, d = lerp(14, 62 + rand(i, 5) * 20, fly), h = Math.sin(fly * PI) * 10 * (1 - fly);
      spine(p, Math.cos(g) * d, Y * (1 - fly) + Math.sin(g) * d * SY - h, g, 10, a);
    }
  });
  shock(k, HIT, { y: 0, r: 80, dur: 0.35, th: 4, sy: SY });
  flash(k, HIT, 0, Y, 28, { rays: true });
  scraps(k, 0.6, "rock", 0, -4, { n: 14, a: -PI / 2, spread: 2.8, v: [20, 70], s: [1, 2], c: ["#3c3833", "#55504a", "#6e6862", "#8a847d"], g: 0.9, jx: 60, jy: 18, life: [0.2, 0.28] });
});
