import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan rest", desc: "The great body sinks; rings of dark water close over it, and a glowing sea of lantern fish rises up past where it was.",
  size: [320, 256], origin: [160, 212], duration: 2.8, hit: 0.4, options: { palette: SEA, accent: CORAL, seed: 84 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, FOAM = hex("#c8eef2");
  flash(k, HIT, 0, -70, 80); shock(k, HIT, { r: 150, dur: 0.8, th: 9, sy: 0.24 }); shock(k, HIT + 0.35, { r: 140, dur: 0.8, th: 6, sy: 0.24, hot: false }); shock(k, HIT + 0.75, { r: 120, dur: 0.8, th: 4, sy: 0.24, hot: false });
  k.back(0, 2.6, (p, u, t) => { const g = ease.outCubic(clamp(t / 0.5)) * (1 - smooth(1.9, 2.6, t)); whirl(p, 0, 4, 150 * g, 40 * g, C, 0.9, t * 0.6, 4, 1); });
  k.front(0.2, 1.5, (p, u, t) => { const s = ease.inQuad(clamp((t - 0.4) / 1)); for (let i = 0; i < 3; i++) { const x = -84 + i * 84, h = 74 - i * 10; const pts = bez(x - 34, 10 + s * 100, x - 26, -h * 1.4 + s * 110, x + 26, -h * 1.4 + s * 110, x + 34, 10 + s * 100, 30).filter(([, y]) => y < 6); if (pts.length > 2) body(p, pts, (q) => 15 * Math.sin(q * PI * 0.8 + 0.3), C, A, 1 - smooth(1.2, 1.5, t)); } });
  const fish = Array.from({ length: 26 }, (_, i) => ({ x: R.range(-120, 120), d: R.range(0, 0.7), s: R.range(4, 8), v: R.range(70, 130), w: R.range(0, 6), c: i % 3 === 0 ? A : C }));
  k.front(1.1, 2.75, (p, u, t) => { for (const f of fish) { const q = t - 1.1 - f.d; if (q < 0) continue; const x = f.x + Math.sin(q * 3 + f.w) * 16, y = 4 - q * f.v, a = clamp(q * 4) * (1 - smooth(2.35, 2.7, t)), dir = Math.cos(q * 3 + f.w) > 0 ? 1 : -1; p.ellipse(x, y, f.s, f.s * 0.55, f.c[4], a); p.ellipse(x + dir, y - 1, f.s * 0.6, f.s * 0.28, f.c[6], a); p.tri(x - dir * f.s, y, x - dir * f.s * 1.8, y - f.s * 0.6, x - dir * f.s * 1.8, y + f.s * 0.6, f.c[5], a); p.circle(x + dir * f.s * 0.6, y - 1, 1.2, WHITE, a); p.glow(x, y, f.s * 3.4, f.c[5], 0.6 * a); } });
  for (const x of [-84, 0, 84]) { scraps(k, HIT, "drop", x, -20, { n: 20, v: [60, 240], spread: 1.2, s: [3, 6], c: DROP, g: 0.9, life: [0.5, 0.9] }); roll(k, HIT, x, { n: 8, col: FOAM }); }
  rise(k, 0.8, 2.4, 60, { w: 120, h: 6, v: [30, 90], cols: [C[6], WHITE], kind: P.MOTE, life: [0.5, 1.1] });
});
