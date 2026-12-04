import { stage, flash, burst, scraps, roll, shock, rise, pool, clamp, ease, smooth, lerp, rand, fract, fit, hex, PI, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, horse } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal blizzard charge", desc: "Three ghost horses of ice gallop through in a wall of driven snow, trampling a white road across the field.",
  size: [384, 192], origin: [192, 156], duration: 1.5, hit: 0.55, options: { palette: ICE, seed: 12 },
}, (k) => {
  const C = k.C, R = k.R, V = fit(VIOLET, 8);
  const H = [{ z: -14, s: 0.92, d: 0.1, ph: 0 }, { z: 0, s: 1.15, d: 0, ph: 1.7 }, { z: 14, s: 1.3, d: 0.16, ph: 3.2 }];
  const xAt = (h, t) => lerp(-280, 300, clamp((t - 0.05 - h.d) / 0.95));
  k.every(0, 1.05, 320, () => { const y = -R.range(2, 130); k.ps.spawn(P.MOTE, -192, y, R.range(420, 780), R.range(-20, 24), R.range(0.35, 0.8), R.pick([WHITE, C[6], C[5], V[6]]), R.range(0.8, 2)); });
  k.every(0, 1.0, 46, () => k.ps.spawn(P.VAPOUR, -186, -R.range(0, 80), R.range(300, 640), R.range(-10, 10), R.range(0.5, 0.9), R.pick([C[5], C[6]]), R.range(6, 13)));
  k.back(0, 1.4, (p, u, t) => { pool(p, 0, 2, 190, 26, C[5], 0.6 * clamp(t / 0.3) * (1 - smooth(1, 1.4, t))); for (let x = -190; x < 190; x++) { const on = clamp((t - 0.1 - (x + 190) / 900) / 0.1) * (1 - smooth(1.1, 1.4, t)); if (on > 0) { p.dot(x, 1 + rand(x, 2) * 8, WHITE, on * 0.9); p.dot(x, 3 + rand(x, 3) * 12, C[6], on * 0.7); if (rand(x, 4) < 0.4) p.line(x, 2, x, 2 - rand(x, 5) * 10 * on, C[6], on); } } });
  for (const h of H) (h.z < 0 ? k.back : k.front)(0, 1.45, (p, u, t) => { const x = xAt(h, t); if (x < -260 || x > 290) return; for (let j = 2; j > 0; j--) horse(p, xAt(h, t - j * 0.045), h.z * 0.4, h.s, (t - j * 0.045) * 24 + h.ph, [C[0], C[1], C[1], C[2], C[3], C[3], C[4], C[5]], 0.28 / j); horse(p, x, h.z * 0.4, h.s, t * 24 + h.ph, C, 0.96); });
  k.every(0.1, 1.05, 90, () => { const h = R.pick(H), x = xAt(h, k.t); if (Math.abs(x) < 200) { k.fl.add("shard", x - R.range(0, 40), -2, -R.range(20, 160), -R.range(60, 260), { c: SHARD, s: R.range(2, 5), g: 0.9, life: 0.6 }); k.ps.spawn(P.DUST, x - R.range(10, 50), -R.range(0, 8), -R.range(30, 120), -R.range(5, 50), R.range(0.3, 0.6), hex("#cfe4f6"), R.range(3, 7)); } });
  flash(k, 0.55, 24, -30, 60); shock(k, 0.55, { x: 20, r: 160, dur: 0.5, th: 10, sy: 0.18 });
});
