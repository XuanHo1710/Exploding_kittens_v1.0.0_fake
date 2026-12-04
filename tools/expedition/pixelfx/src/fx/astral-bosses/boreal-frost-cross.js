import { stage, flash, burst, scraps, shock, crackWeb, drawCracks, clamp, ease, smooth, lerp, fit, PI, TAU, WHITE } from "./_kit.js";
import { ICE, STEEL, SHARD, lance } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal frost cross", desc: "Four ice lances drop out of the sky into a cross on the floor, crack it in a star and burst into shards.",
  size: [320, 288], origin: [160, 200], duration: 1.3, hit: 0.42, options: { palette: ICE, accent: STEEL, seed: 223 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.42, web = crackWeb(R, 10, 150, 0.32, 2);
  const arms = [0, PI / 2, PI, PI * 1.5].map((a, i) => ({ a: a + PI / 4 * (i % 2 ? 0.08 : -0.08), d: 70 + 8 * i, at: HIT - 0.04 + i * 0.012 }));
  // cross mark glowing on the floor while the lances fall
  k.back(0, HIT + 0.5, (p, u, t) => {
    const a = clamp(t / 0.15) * (1 - smooth(HIT + 0.2, HIT + 0.5, t));
    for (const s of arms) for (let r = 6; r < 120; r += 2) p.dot(Math.cos(s.a) * r, Math.sin(s.a) * r * 0.34, r % 8 < 4 ? C[5] : C[4], a * 0.8);
    if (t > HIT) drawCracks(p, web, ease.outCubic(clamp((t - HIT) / 0.25)), 1, a, C, { dark: C[1], glow: 6 });
  });
  k.front(0, HIT + 0.02, (p, u, t) => {
    for (const s of arms) {
      const q = clamp((t - s.at + 0.32) / 0.32), x = Math.cos(s.a) * s.d, y = Math.sin(s.a) * s.d * 0.34, top = lerp(-260, y - 60, ease.inCubic(q));
      if (q <= 0) continue;
      lance(p, x, top, x, top + 64, 5, 1, q > 0.9 ? 1 : 0, ICE);
      p.glowLine(x, top - 30, x, top + 64, 10, C[5], 0.3);
    }
  });
  for (const s of arms) {
    const x = Math.cos(s.a) * s.d, y = Math.sin(s.a) * s.d * 0.34;
    flash(k, s.at, x, y - 6, 34);
    burst(k, s.at, x, y - 4, { n: 18, v: [90, 280], spread: 1.4, jx: 6, cols: [C[6], WHITE, C[5]] });
    scraps(k, s.at, "shard", x, y - 6, { n: 8, v: [80, 260], s: [3, 6], c: SHARD, g: 0.8, life: [0.5, 0.8] });
  }
  flash(k, HIT, 0, -8, 60);
  shock(k, HIT, { r: 150, dur: 0.5, th: 9, sy: 0.32, light: 0.8 });
});
