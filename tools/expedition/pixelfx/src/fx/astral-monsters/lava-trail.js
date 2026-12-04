import { stage, flash, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// A molten streak on the ground: it pours from the left to the mark, glows, bubbles pop and small flames lick up,
// then it cools from the edges into a dark crust.
export const { meta, create } = stage({
  name: "Monster lava trail", desc: "A molten streak pours along the ground to the mark, glows and bubbles, small flames lick up, then it cools into a dark crust.",
  size: [240, 112], origin: [176, 64], duration: 1.2, hit: 0.22, flat: true, tags: ["monster", "fire", "trail", "one-shot"], options: { palette: SAP, seed: 414 },
}, (k) => {
  const C = k.C, HIT = 0.22, X0 = -150, crust = hex("#2a2420");
  const wob = (x) => Math.sin(x * 0.09) * 3 + Math.sin(x * 0.23 + 1) * 1.5;
  k.back(0, 1.18, (p, u, t) => {
    const head = lerp(X0, 14, ease.outCubic(clamp(t / HIT))), cool = smooth(0.5, 1.15, t);
    for (let x = X0; x < head; x += 2) {
      const w = (7 + 3 * Math.sin(x * 0.05)) * clamp((head - x) / 20 + 0.3), y = wob(x);
      p.ellipse(x, y, 2.6, w, crust, 0.9 * (1 - smooth(0.9, 1.18, t)));
      const hot = 1 - cool * (0.6 + 0.4 * rand(Math.floor(x / 6), 2));
      if (hot > 0.05) { p.ellipse(x, y, 2.2, w * 0.75, hot > 0.6 ? C[5] : C[4], hot); p.ellipse(x, y, 1.6, w * 0.3, hot > 0.7 ? WHITE : C[6], hot * 0.8); }
    }
    // a round pool where it stops on the mark
    if (t > HIT * 0.8) { const g = ease.outBack(clamp((t - HIT * 0.8) / 0.2)), hot = 1 - cool; p.ellipse(4, 0, 22 * g, 12 * g, crust, 0.9 * (1 - smooth(0.9, 1.18, t))); p.ellipse(4, 0, 18 * g, 9 * g, C[4], hot); p.ellipse(2, -1, 9 * g, 4 * g, C[6], hot); }
    // bubbles popping along the streak
    for (let i = 0; i < 9; i++) { const ph = (t * 2.2 + rand(i, 4)) % 1, x = lerp(X0 + 20, 10, rand(i, 6)); if (x < head && cool < 0.8) p.ring(x, wob(x), 1 + ph * 3, 1, C[6], (1 - ph) * (1 - cool)); }
    p.glowLine(X0, 0, head, 0, 14, C[4], 0.35 * (1 - cool));
  });
  k.every(0.05, 0.9, 30, () => { const x = k.R.range(X0 + 10, 10); k.ps.spawn(P.FIRE, x, wob(x), k.R.range(-6, 6), -k.R.range(30, 60), k.R.range(0.25, 0.45), C[5], k.R.range(1.5, 3)); });
  k.every(0.4, 1.1, 14, () => k.ps.spawn(P.SMOKE, k.R.range(X0 + 10, 10), 0, k.R.range(-4, 4), -k.R.range(10, 24), k.R.range(0.4, 0.6), hex("#55504a"), k.R.range(3, 6)));
  flash(k, HIT, 4, 0, 22, { rays: false, light: 0.6 });
});
