import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne rest", desc: "Her threads are cut one by one; she loosens into silver moths that fly up and settle round a full moon like a wreath.",
  size: [288, 304], origin: [144, 256], duration: 2.8, hit: 0.4, options: { palette: NIGHT, accent: ROSE, seed: 135 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, M = fit(MOON, 8);
  flash(k, HIT, 0, -90, 80); shock(k, HIT, { r: 130, dur: 0.7, th: 7, sy: 0.22 }); scraps(k, HIT, "thread", 0, -90, { n: 50, spread: PI, v: [50, 240], s: [10, 22], c: ["#5c6896", "#bac6e6", "#f4f8ff", "#ffffff"], g: 0.25, jx: 30, jy: 90, life: [0.8, 1.4] });
  const L = Array.from({ length: 70 }, (_, i) => ({ x: R.range(-34, 34), y: -R.range(6, 160), a: (i / 70) * TAU, r: 62 + R.range(-8, 8), d: 0.5 + R.range(0, 0.8), z: R.range(4, 8) }));
  k.back(0.5, 2.7, (p, u, t) => { const a = smooth(0.8, 1.6, t) * (1 - smooth(2.35, 2.68, t)); moon(p, 0, -182, 46, 1, 0, M, a, 0.8); pool(p, 0, 2, 110, 26, M[5], 0.5 * a); });
  k.front(HIT, 2.72, (p, u, t) => { for (const m of L) { const q = ease.inOutCubic(clamp((t - m.d) / 1.1)), g = m.a + t * 0.8, x = lerp(m.x, Math.cos(g) * m.r, q) + Math.sin(t * 6 + m.a * 3) * 6, y = lerp(m.y, -182 + Math.sin(g) * m.r, q) + Math.cos(t * 5 + m.a * 5) * 4, f = clamp((t - HIT) * 5) * (1 - smooth(2.4, 2.7, t)); scrap(p, "moth", x, y, m.z, 0, ["#363e64", "#8c9ac4", "#dde6f8", "#ffffff"], f, t * 3 + m.a); } });
  rise(k, 0.6, 2.4, 40, { w: 60, h: 150, v: [20, 60], cols: [M[6], C[6]], kind: P.STAR });
});
