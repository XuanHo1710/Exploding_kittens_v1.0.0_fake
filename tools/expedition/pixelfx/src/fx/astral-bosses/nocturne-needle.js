import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne needle fan", desc: "A fan of silver needles opens in the air, aims, and drives through with violet thread trailing behind each.",
  size: [336, 192], origin: [190, 136], duration: 1.2, hit: 0.4, options: { palette: NIGHT, accent: ROSE, seed: 129 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, M = fit(MOON, 8);
  const L = Array.from({ length: 11 }, (_, i) => ({ a: (i - 5) * 0.13, d: Math.abs(i - 5) * 0.012 }));
  k.front(0, 1.05, (p, u, t) => { for (const n of L) { const o = ease.outBack(clamp((t - n.d) / 0.2), 1.5), go = ease.inCubic(clamp((t - 0.28 - n.d) / 0.12)), f = clamp(t / 0.08) * (1 - smooth(0.7, 1.0, t)), bx = -150, by = -62, r = 40 + 14 * o - 12 * clamp((t - 0.18) / 0.1) + 250 * go, g = n.a * o; needle(p, bx + Math.cos(g) * r + 26, by + Math.sin(g) * r, g, 40, C, M, f, go > 0 ? 70 + 120 * go : 10, t, t > HIT && t < HIT + 0.05 ? 1 : 0); if (go > 0.1 && t < HIT + 0.15) p.beam(bx + Math.cos(g) * (r - 190), by + Math.sin(g) * (r - 190), bx + Math.cos(g) * r, by + Math.sin(g) * r, 3, C[5], 0.6 * (1 - clamp((t - HIT) / 0.15))); } });
  scraps(k, HIT, "thread", 10, -60, { n: 18, a: 0, spread: 1, v: [80, 260], s: [8, 16], c: WING, g: 0.2, life: [0.4, 0.6] });
  flash(k, HIT, 6, -58, 49); shock(k, HIT, { x: 6, r: 90, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 6, -58, { n: 40, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
