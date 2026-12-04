import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan fury", desc: "Coral-red currents wind round the body, the scales flare, and spines of water stab up in a ring.",
  size: [256, 272], origin: [128, 236], duration: 1.6, hit: 0.5, options: { palette: SEA, accent: CORAL, seed: 83 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, FOAM = hex("#c8eef2");
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.5, (p, u, t) => { const f = clamp(t / 0.15) * (1 - smooth(1.15, 1.48, t)); for (let i = 0; i < 4; i++) { for (let j = 0; j < 60; j++) { const q = j / 60, a = t * 7 + (i / 4) * TAU - q * 3.4, h = 12 + q * 170 * clamp(t / 0.4), r = 84 - 24 * q; if ((Math.sin(a) < 0) !== back) continue; p.circle(Math.cos(a) * r, -h + Math.sin(a) * r * 0.22, 7 * (1 - q) + 1, i % 2 ? A[q < 0.15 ? 7 : q < 0.4 ? 5 : back ? 2 : 3] : C[q < 0.15 ? 7 : q < 0.4 ? 5 : back ? 2 : 3], f); } } });
  k.back(0, 1.5, (p, u, t) => { whirl(p, 0, 2, 110, 30, A, 0.6 * clamp(t / 0.3) * (1 - smooth(1.1, 1.5, t)), t, 5, 2.2); pool(p, 0, 2, 120, 32, A[4], 0.6 * (1 - smooth(1.1, 1.5, t))); });
  const list = Array.from({ length: 16 }, (_, i) => { const g = (i / 16) * TAU, r = 92, h = R.range(50, 84); return { x: Math.cos(g) * r, base: Math.sin(g) * r * 0.24, h, w: 16, lean: Math.cos(g) * 22, at: HIT + R.range(0, 0.06), back: Math.sin(g) < 0 }; }); grow(k, list.sort((a, b) => a.base - b.base), { sink: 0.95, sinkDur: 0.4, draw: (p, s, h, hot) => { taper(p, s.x, s.base, s.x + s.lean, s.base - h, s.w, (q) => (hot ? WHITE : q < 0.3 ? C[3] : q < 0.6 ? C[4] : C[6]), 1); taper(p, s.x - 3, s.base, s.x + s.lean - 1, s.base - h * 0.9, s.w * 0.4, C[6], 1); } });
  flash(k, HIT, 0, -110, 76, { ramp: A }); shock(k, HIT, { r: 120, dur: 0.5, th: 10, sy: 0.26, ramp: A }); burst(k, HIT, 0, -100, { n: 50, spread: PI, v: [80, 320], cols: [A[5], A[6], C[6]] }); rise(k, 0, 1.3, 100, { w: 84, h: 10, v: [60, 190], cols: [A[5], C[6], A[4]], kind: P.MOTE });
});
