import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan hammer", desc: "The hammer heats white on the way down; the anvil blow rings out, splits the floor and leaves its glowing square brand.",
  size: [336, 288], origin: [206, 250], duration: 1.5, hit: 0.5, options: { palette: LAVA, accent: IRON, seed: 102 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, SMOKE = hex("#4a3a3a");
  const web = crackWeb(R, 12, 118, 0.22, 2, 0, 2, 0.5), ang = (t) => t < 0.36 ? lerp(-0.7, -1.75, ease.outCubic(t / 0.3 > 1 ? 1 : t / 0.3)) : lerp(-1.75, 0.02, ease.inCubic(clamp((t - 0.36) / 0.14)));
  k.back(HIT, 1.45, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 5)), clamp(1.2 - u * 1.3), 1 - smooth(0.75, 1, u), C); stain(p, 0, 3, 72, 16, C[0], 0.9 * (1 - u)); const g = 1 - u; p.poly([[-42, 2], [0, -9], [42, 2], [0, 13]], u < 0.12 ? WHITE : u < 0.4 ? C[5] : C[3], g); p.poly([[-30, 2], [0, -6], [30, 2], [0, 10]], C[1], g); p.poly([[-22, 2], [0, -4], [22, 2], [0, 8]], u < 0.3 ? C[6] : C[4], g); pool(p, 0, 2, 140, 34, C[4], g); });
  k.front(0, 1.15, (p, u, t) => { const g = ang(t), f = clamp(t / 0.1) * (1 - smooth(0.85, 1.12, t)), x = -140, y = -34, L = 136; if (t > 0.36 && t < HIT + 0.1) for (let j = 9; j > 0; j--) { const q = ang(t - j * 0.012), q2 = ang(t - (j - 1) * 0.012); p.beam(x + Math.cos(q) * L, y + Math.sin(q) * L, x + Math.cos(q2) * L, y + Math.sin(q2) * L, 56 - j * 4, j < 3 ? C[6] : j < 6 ? C[5] : C[3], 0.9 - j * 0.08); } hammer(p, x, y, g, L, 1.15, C, A, f, t > HIT && t < HIT + 0.05 ? 1 : 0); });
  k.every(0.05, 0.48, 90, () => { const g = ang(k.t); k.ps.spawn(P.EMBER, -140 + Math.cos(g) * 136 + R.range(-24, 24), -34 + Math.sin(g) * 136 + R.range(-24, 24), R.range(-30, 30), R.range(-60, 10), R.range(0.3, 0.6), R.pick([C[5], C[6]]), R.range(1, 2)); });
  flash(k, HIT, 0, -8, 71); shock(k, HIT, { x: 0, r: 130, dur: 0.5, th: 12, sy: 0.22, light: 0.9 }); burst(k, HIT, 0, -8, { n: 70, v: [120, 440], spread: 1.3, jx: 20 }); scraps(k, HIT, "rock", 0, -8, { n: 35, v: [100, 400], spread: 1.2, s: [3, 8], c: ROCK, g: 0.9, jx: 30, life: [0.6, 0.95] }); roll(k, HIT, 0, { n: 35, col: SMOKE, v: [60, 210] });
});
