import { stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { GOLD, LAPIS, SAND, BUG, dial, hourglass, sun, dune } from "./_khepri.js";
export const { meta, create } = stage({
  name: "Khepri dune wave", desc: "A curling dune rolls low along the floor with gold sparks riding its lip, then crumbles.",
  size: [384, 144], origin: [192, 112], duration: 1.4, hit: 0.5, options: { palette: GOLD, accent: LAPIS, seed: 41 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5;
  const SA = fit(SAND, 8), xAt = (t) => lerp(-200, 210, clamp((t - 0.02) / 1.05));
  k.back(0, 1.3, (p, u, t) => { const x = xAt(t); pool(p, x, 2, 120, 22, C[5], 0.6 * clamp(t / 0.15) * (1 - smooth(1, 1.3, t))); for (let j = 3; j > 0; j--) dune(p, x - j * 44, 2, 64 - j * 14, [SA[0], SA[0], SA[1], SA[1], SA[2], SA[3], SA[4], SA[5]], 0.8 * (1 - smooth(0.95, 1.2, t)), t + j); });
  k.front(0, 1.3, (p, u, t) => { const x = xAt(t), h = 92 * Math.sin(clamp((t + 0.16) / 1.2) * PI) ** 0.6; dune(p, x, 4, h, SA, 1 - smooth(1.0, 1.25, t), t); p.glow(x + 20, -h + 10, 50, C[5], 0.5 * (1 - smooth(0.9, 1.2, t))); });
  k.every(0, 1.05, 240, () => { const x = xAt(k.t); k.ps.spawn(P.MOTE, x + R.range(-30, 30), -R.range(0, 66), R.range(120, 340), -R.range(0, 110), R.range(0.25, 0.6), R.pick([SA[5], SA[6], C[6]]), R.range(0.8, 2)); });
  k.every(0, 1.05, 50, () => { const x = xAt(k.t); k.ps.spawn(P.DUST, x - R.range(0, 70), -R.range(0, 8), R.range(-30, 60), -R.range(10, 50), R.range(0.4, 0.8), SA[4], R.range(4, 9)); });
  flash(k, HIT, 20, -30, 40, { rays: false }); shock(k, HIT, { r: 150, dur: 0.45, th: 6, sy: 0.18, hot: false });
});
