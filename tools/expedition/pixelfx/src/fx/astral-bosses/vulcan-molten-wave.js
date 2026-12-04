import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, crystal, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { LAVA, IRON, SLAG, ROCK, hammer, gear, slag, flame, chain, melt } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan molten wave", desc: "A low bank of melt rolls out along the floor, black crust breaking over white fire.",
  size: [384, 144], origin: [192, 112], duration: 1.4, hit: 0.5, options: { palette: LAVA, accent: IRON, seed: 110 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, SMOKE = hex("#4a3a3a");
  const xAt = (t) => lerp(-190, 200, clamp((t - 0.02) / 1.05)), hAt = (t) => 74 * Math.sin(clamp((t + 0.14) / 1.2) * PI) ** 0.6;
  k.back(0, 1.35, (p, u, t) => { for (let x = -190; x < 190; x += 1) { const age = t - 0.02 - (x + 190) / 370, on = clamp(age * 8) * (1 - smooth(0.3, 0.75, age)); if (on > 0) { const n = fbm(x * 0.05, 3); p.dot(x, 4 + n * 8, n > 0.5 ? C[5] : C[3], on); p.dot(x, 6 + n * 10, C[2], on); if (x % 3 === 0) p.line(x, 5, x + 5, 10, A[1], on); } } pool(p, xAt(t), 2, 150, 26, C[4], 0.8 * (1 - smooth(1, 1.35, t))); });
  k.front(0, 1.3, (p, u, t) => { const f = 1 - smooth(1.0, 1.28, t); melt(p, xAt(t) - 50, 2, hAt(t) * 0.6, C, A, f, t + 2); melt(p, xAt(t), 6, hAt(t), C, A, f, t); for (let i = 0; i < 6; i++) flame(p, xAt(t) - 6 - i * 13, 4 - hAt(t) * (0.9 - i * 0.12), 26, 7, t + i, C, 0.9 * f, i + 1); });
  k.every(0, 1.1, 170, () => { const x = xAt(k.t); k.ps.spawn(R.chance(0.5) ? P.SPARK : P.EMBER, x + R.range(-20, 34), -R.range(0, 50), R.range(60, 260), -R.range(30, 190), R.range(0.3, 0.6), R.pick([C[5], C[6]]), R.range(1, 2)); });
  flash(k, HIT, 20, -24, 44, { rays: false }); shock(k, HIT, { r: 150, dur: 0.45, th: 6, sy: 0.18, hot: false });
});
