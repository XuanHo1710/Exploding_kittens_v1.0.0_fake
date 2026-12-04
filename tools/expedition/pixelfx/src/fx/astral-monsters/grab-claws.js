import { stage, flash, burst, shock, clamp, ease, smooth, lerp, hex, PI, WHITE, P, SAP } from "./_kit.js";
// A grab: two great shadow hands close in from both sides on the mark, squeeze with a jolt, then let go and fade.
export const { meta, create } = stage({
  name: "Monster grab", desc: "Two great hands close in from both sides, squeeze the mark with a jolt, then open and fade.",
  size: [160, 144], origin: [80, 120], duration: 0.9, hit: 0.26, tags: ["monster", "grab", "one-shot"], options: { palette: SAP, seed: 406 },
}, (k) => {
  const C = k.C, HIT = 0.26, dark = hex("#1e1b26");
  const hand = (p, s, gap, a, hot) => {
    const x = s * gap, y = -52;
    // palm and four fingers curling toward the centre
    p.ellipse(x + s * 10, y, 12, 18, dark, a); p.ellipse(x + s * 10, y, 9, 15, hot ? WHITE : C[3], a);
    for (let i = 0; i < 4; i++) { const fy = y - 18 + i * 12, fx = x - s * 2; p.beam(x + s * 6, fy, fx - s * 10, fy + 3, 5, dark, a); p.beam(x + s * 6, fy, fx - s * 9, fy + 3, 3, hot ? WHITE : C[5], a); }
  };
  k.front(0, 0.86, (p, u, t) => {
    const close = t < HIT ? lerp(62, 18, ease.inCubic(clamp(t / HIT))) : t < 0.5 ? 18 + Math.sin((t - HIT) * 80) * 1.5 : lerp(18, 44, ease.outCubic(clamp((t - 0.5) / 0.3)));
    const a = clamp(t / 0.08) * (1 - smooth(0.6, 0.86, t)), hot = t > HIT && t < HIT + 0.05;
    for (const s of [-1, 1]) hand(p, s, close, a, hot);
    if (t > HIT && t < 0.55) p.ring(0, -52, 22 - (t - HIT) * 30, 2, C[6], 1 - (t - HIT) / 0.3);
  });
  flash(k, HIT, 0, -52, 30, { rays: false });
  burst(k, HIT, 0, -52, { n: 18, spread: PI, v: [60, 200] });
  shock(k, HIT, { r: 40, dur: 0.3, th: 4, sy: 0.24, hot: false });
});
