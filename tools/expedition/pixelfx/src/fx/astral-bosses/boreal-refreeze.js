import { stage, gather, flash, shock, scraps, rise, pool, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, plate, flake } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal refreeze", desc: "Cold is called in from every side; hex plates of ice tumble out of the air, lock round the body one by one and ring like steel.",
  size: [224, 256], origin: [112, 226], duration: 1.7, hit: 1.0, options: { palette: ICE, seed: 9 },
}, (k) => {
  const C = k.C, R = k.R, list = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const s = i - 1.5 + (r % 2 ? 0.5 : 0); list.push({ x: s * 33, y: -38 - r * 42, at: 0.25 + R.range(0, 0.55), fx: R.range(-100, 100), fy: -R.range(10, 210), sp: R.range(4, 9) * R.sign(), back: (i + r) % 3 === 0 }); }
  gather(k, 0, 0.95, 0, -96, { d: [80, 120], rate: 120, cols: [C[6], C[5], WHITE] });
  k.every(0, 1, 50, () => { const s = R.sign(); k.ps.spawn(P.VAPOUR, s * R.range(60, 100), -R.range(0, 6), -s * R.range(50, 110), -R.range(0, 8), R.range(0.5, 0.8), C[5], R.range(3, 6)); });
  k.back(0, 1.6, (p, u, t) => { pool(p, 0, 2, 100, 26, C[5], 0.6 * clamp(t / 0.4) * (1 - smooth(1.2, 1.6, t))); flake(p, 0, -96, 70 * ease.outCubic(clamp(t / 0.8)), t * 0.6, C, 0.35 * (1 - smooth(1.0, 1.2, t)), 2); });
  const layer = (back) => (p, u, t) => { for (const q of list) { if (q.back !== back) continue; const g = ease.inOutCubic(clamp((t - q.at + 0.25) / 0.3)), a = clamp((t - q.at + 0.25) / 0.1) * (1 - smooth(1.35, 1.65, t)); if (a <= 0) continue; const x = lerp(q.fx, q.x, g), y = lerp(q.fy, q.y, g), sx = g < 1 ? Math.max(0.15, Math.abs(Math.cos((1 - g) * q.sp))) : 1; plate(p, x, y, 22, sx, C, a, t > q.at + 0.05 && t < q.at + 0.1 ? 1 : 0); } };
  k.back(0, 1.66, layer(true)); k.front(0, 1.66, layer(false));
  for (const q of list) k.at(q.at + 0.05, () => { k.lights.add(q.x, q.y, 34, C[6], 0.5, 0.3); for (let i = 0; i < 4; i++) k.ps.spawn(P.STAR, q.x + R.range(-16, 16), q.y + R.range(-16, 16), 0, -6, R.range(0.2, 0.5), WHITE, R.range(1, 2.6)); });
  flash(k, 1.0, 0, -96, 80); shock(k, 1.0, { r: 106, dur: 0.5, th: 10, sy: 0.24 });
  k.front(1.0, 1.4, (p, u) => p.glowRing(0, -96, 110 * ease.outCubic(u), 16, C[6], 0.8 * (1 - u)));
  scraps(k, 1.0, "shard", 0, -96, { n: 30, spread: PI, v: [60, 220], s: [3, 6], c: SHARD, g: 0.4, jx: 50, jy: 60, life: [0.4, 0.6] });
  rise(k, 0.4, 1.4, 50, { w: 70, h: 160, cols: [WHITE, C[6]], kind: P.FLAKE, v: [-40, 0], s: [0.6, 1.6] });
});
