import { stage, rise, flash, shock, scraps, pool, gather, clamp, ease, smooth, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, lance, flake } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal fury", desc: "Violet cold boils off the armour; a ring of phantom lances rises round the body, points inward, and locks.",
  size: [256, 272], origin: [128, 238], duration: 1.6, hit: 0.5, options: { palette: VIOLET, accent: ICE, seed: 23 },
}, (k) => {
  const C = k.C, I = k.A, R = k.R, HIT = 0.5;
  const layer = (back) => (p, u, t) => { for (let i = 0; i < 10; i++) { const g = (i / 10) * TAU + t * 1.1, s = Math.sin(g); if (s < 0 !== back) continue; const up = ease.outBack(clamp((t - 0.05 - i * 0.02) / 0.3), 1.6), f = 1 - smooth(1.2, 1.5, t), x = Math.cos(g) * 92, y = -20 + s * 22; if (up <= 0) continue; lance(p, x, y - 150 * up + 40, x * 0.72, y + 14 - 10 * up, back ? 6 : 8, f * (back ? 0.75 : 1), t > HIT && t < HIT + 0.05 ? 1 : 0, C); } };
  k.back(0, 1.55, (p, u, t) => { pool(p, 0, 2, 120, 32, C[4], 0.8 * clamp(t / 0.3) * (1 - smooth(1.1, 1.5, t))); layer(true)(p, u, t); flake(p, 0, -100, 92 * ease.outCubic(clamp((t - 0.3) / 0.3)), t * 0.7, C, 0.8 * clamp((t - 0.3) / 0.1) * (1 - smooth(1.1, 1.5, t)), 2.4); });
  k.front(0, 1.55, layer(false));
  gather(k, 0, HIT, 0, -110, { d: [70, 120], rate: 100, cols: [C[5], C[6], I[6]] });
  flash(k, HIT, 0, -110, 74); shock(k, HIT, { r: 120, dur: 0.5, th: 10, sy: 0.24 });
  scraps(k, HIT, "shard", 0, -100, { n: 30, spread: PI, v: [80, 260], s: [4, 8], c: ["#26154c", "#6a44ac", "#c4a4fa", "#ffffff"], g: 0.4, jx: 30, jy: 80, life: [0.5, 0.8] });
  rise(k, 0, 1.3, 100, { w: 80, h: 10, v: [60, 170], cols: [C[5], C[6], I[6]], kind: P.MOTE, life: [0.4, 0.9] });
  k.every(0.1, 1.2, 40, () => k.ps.spawn(P.VAPOUR, R.range(-70, 70), -R.range(0, 20), R.range(-20, 20), -R.range(30, 90), R.range(0.5, 0.9), C[4], R.range(4, 9)));
});
