import { stage, grow, flash, burst, scraps, roll, shock, crystal, gather, pool, clamp, ease, smooth, lerp, rand, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { ICE, VIOLET, SHARD, lance, spike } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal shatter thrust", desc: "The target freezes inside a block of blue ice; a beat later the lance goes through it and the block explodes into blades.",
  size: [288, 208], origin: [150, 172], duration: 1.5, hit: 0.62, options: { palette: ICE, seed: 14 },
}, (k) => {
  const C = k.C, R = k.R, HIT = 0.62, V = fit(VIOLET, 8);
  const pieces = [[0, 118, 56, 4], [-30, 84, 40, -14], [30, 88, 42, 14], [-50, 48, 28, -14], [50, 50, 28, 16]];
  gather(k, 0, 0.26, 0, -50, { d: [50, 100], rate: 120 });
  k.front(0.12, HIT + 0.04, (p, u, t) => { const g = ease.outBack(clamp((t - 0.12) / 0.16), 1.8), sh = t > 0.5 ? Math.sin(t * 160) * 1.2 : 0; for (const [x, h, w, l] of pieces) crystal(p, x + sh, 2, h * g, w, l * g, C, { white: t < 0.16 || t > HIT - 0.01, glint: ((t * 1.6) % 1), a: 0.92 }); if (t > 0.48) for (let i = 0; i < 5; i++) { const a = rand(i, 3) * TAU; let x = 0, y = -54; for (let j = 0; j < 6 * clamp((t - 0.48) / 0.14); j++) { const nx = x + Math.cos(a + rand(i, j) * 1.6 - 0.8) * 9, ny = y + Math.sin(a + rand(i, j) * 1.6 - 0.8) * 9; p.line(x, y, nx, ny, WHITE); x = nx; y = ny; } } });
  k.front(0.4, 1.1, (p, u, t) => { const go = ease.outExpo(clamp((t - HIT + 0.07) / 0.09)), x = lerp(-150, 96, go), a = clamp((t - 0.4) / 0.06) * (1 - smooth(0.85, 1.08, t)); if (go > 0 && t < HIT + 0.2) p.beam(x - 190, -56, x, -56, 12 * (1 - smooth(HIT, HIT + 0.2, t)), (q) => (q > 0.7 ? WHITE : C[5]), (q) => q); lance(p, x - 180, -56, x, -56, 14, a, t > HIT - 0.02 && t < HIT + 0.04 ? 1 : 0); });
  flash(k, HIT, 0, -56, 92); shock(k, HIT, { r: 138, dur: 0.5, th: 10, sy: 0.2 });
  scraps(k, HIT, "shard", 0, -56, { n: 66, spread: PI, v: [90, 420], s: [5, 13], c: SHARD, g: 0.55, jx: 30, jy: 50, life: [0.5, 0.85] });
  burst(k, HIT, 10, -56, { n: 60, spread: PI, v: [120, 460], cols: [WHITE, C[6], V[6]], spark: 0.75 });
  roll(k, HIT, 0, { n: 24, col: hex("#b4d0ea"), v: [60, 200] });
  k.back(HIT, 1.45, (p, u) => pool(p, 0, 2, 130, 28, C[5], 0.8 * (1 - u)));
  k.every(HIT, 1.2, 60, () => k.ps.spawn(P.FLAKE, R.range(-90, 90), -R.range(10, 110), R.range(-20, 20), R.range(0, 20), R.range(0.3, 0.8), R.pick([WHITE, C[6]]), R.range(0.6, 1.8)));
});
