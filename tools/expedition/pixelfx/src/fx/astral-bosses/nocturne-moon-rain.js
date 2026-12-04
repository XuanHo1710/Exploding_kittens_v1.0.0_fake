import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { NIGHT, ROSE, MOON, WING, web, moon, needle, leg } from "./_nocturne.js";
export const { meta, create } = stage({
  name: "Nocturne moon rain", desc: "A pale moon opens above and lets fall splinters of itself; each lands as a burst of silver and a violet ring.",
  size: [304, 320], origin: [152, 272], duration: 1.7, hit: 0.6, options: { palette: NIGHT, accent: ROSE, seed: 123 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.6, M = fit(MOON, 8);
  const drops = Array.from({ length: 11 }, (_, i) => ({ x: lerp(-120, 120, ((i * 4) % 11) / 10) + R.range(-8, 8), y: R.range(-10, 18), at: i === 0 ? HIT : 0.42 + i * 0.06 }));
  k.back(0, 1.4, (p, u, t) => { const a = clamp(t / 0.2) * (1 - smooth(1.1, 1.4, t)); moon(p, 0, -212, 40, 0.5 * clamp(t / 0.5), -0.5, M, a); p.ring(0, -212, 50 + 4 * Math.sin(t * 8), 1.6, C[5], a); pool(p, 0, 2, 150, 36, C[4], 0.5 * a); });
  k.front(0.2, 1.3, (p, u, t) => { for (const d of drops) { const q = clamp((t - d.at + 0.22) / 0.22); if (q <= 0 || t > d.at) continue; const x = lerp(d.x * 0.3 - 20, d.x, q), y = lerp(-212, d.y, q * q), ang = Math.atan2(212 + d.y, d.x * 0.7 + 20); streamer(p, Array.from({ length: 10 }, (_, j) => { const z = Math.max(0, q - j * 0.06); return [lerp(d.x * 0.3 - 20, d.x, z), lerp(-212, d.y, z * z)]; }), 8, C, 0.9); scrap(p, "shard", x, y, 15, ang, ["#363e64", "#8c9ac4", "#dde6f8", "#ffffff"], 1); } });
  for (const d of drops) { flash(k, d.at, d.x, d.y - 6, 26, { rays: d.at === HIT, ramp: M }); shock(k, d.at, { x: d.x, y: d.y, r: 46, dur: 0.4, th: 5, sy: 0.26 }); scraps(k, d.at, "shard", d.x, d.y - 4, { n: 8, v: [60, 220], spread: 1.1, s: [3, 6], c: ["#363e64", "#8c9ac4", "#dde6f8", "#ffffff"], g: 0.8, life: [0.35, 0.55] }); burst(k, d.at, d.x, d.y - 4, { n: 8, v: [60, 220], cols: [WHITE, C[6], A[5]] }); }
});
