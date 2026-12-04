import { stage, flash, burst, scraps, shock, rise, clamp, ease, smooth, fit, hex, PI, WHITE } from "./_kit.js";
import { ICE, STEEL, SHARD, plate } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal armour break", desc: "A hex plate of ice armour shows its cracks, flashes white and blows apart into steel and glass.",
  size: [192, 208], origin: [96, 172], duration: 1.1, hit: 0.2, options: { palette: ICE, seed: 20 },
}, (k) => {
  const C = k.C, HIT = 0.2;
  k.front(0, HIT + 0.03, (p, u, t) => { for (const [x, y] of [[0, -84], [-34, -64], [34, -64], [-34, -104], [34, -104], [0, -124], [0, -44]]) plate(p, x, y, 20, 1, C, clamp(t / 0.06), t > HIT - 0.03); for (let i = 0; i < 6; i++) { let x = 0, y = -84; for (let j = 0; j < 7 * u; j++) { const a = i + Math.sin(i * 9 + j * 3) * 0.7, nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; p.line(x, y, nx, ny, WHITE); x = nx; y = ny; } } });
  flash(k, HIT, 0, -84, 80); shock(k, HIT, { r: 90, dur: 0.45, th: 8, sy: 0.24 });
  k.front(HIT, HIT + 0.35, (p, u) => p.glowRing(0, -84, 92 * ease.outCubic(u), 14, C[6], 0.9 * (1 - u)));
  scraps(k, HIT, "shard", 0, -84, { n: 60, spread: PI, v: [80, 360], s: [5, 12], c: SHARD, g: 0.6, jx: 40, jy: 50, life: [0.5, 0.8] });
  scraps(k, HIT, "shard", 0, -84, { n: 18, spread: PI, v: [80, 300], s: [5, 9], c: STEEL.slice(2, 7), g: 0.8, jx: 30, jy: 50, life: [0.5, 0.8] });
  burst(k, HIT, 0, -84, { n: 50, spread: PI, v: [100, 380], spark: 0.8 });
  rise(k, HIT, 0.95, 60, { w: 60, h: 140, y: 0, cols: [WHITE, C[6]], kind: 3, s: [0.6, 1.8], v: [-20, 20] });
});
