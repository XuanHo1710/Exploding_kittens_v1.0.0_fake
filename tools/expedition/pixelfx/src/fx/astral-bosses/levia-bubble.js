import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan bubbles", desc: "Great bubbles with a light inside drift down, wobble, and burst two by two into needles of water.",
  size: [224, 224], origin: [112, 184], duration: 1.4, hit: 0.5, options: { palette: SEA, accent: CORAL, seed: 80 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, FOAM = hex("#c8eef2");
  const list = [[-46, -56, 30, HIT], [44, -50, 27, HIT], [0, -108, 24, HIT + 0.22], [-8, -34, 22, HIT + 0.22]];
  k.front(0, HIT + 0.24, (p, u, t) => { for (const [x, y, r, at] of list) { if (t >= at) continue; const g = ease.outBack(clamp(t / 0.3), 1.4), b = y - 40 * (1 - clamp(t / at)), w = 1 + 0.08 * Math.sin(t * 20 + x), rr = r * g; p.shade(x - rr * 1.2, b - rr * 1.2, x + rr * 1.2, b + rr * 1.2, (px, py, o) => { const dx = (px - x) / (rr * w), dy = (py - b) / (rr / w), d = Math.hypot(dx, dy); if (d > 1) return; if (d > 0.9) { o.a = 1; o.c = dx + dy < 0 ? WHITE : C[5]; return; } if (Math.hypot(dx + 0.42, dy + 0.42) < 0.2) { o.a = 1; o.c = WHITE; return; } o.a = 0.3 + 0.35 * d; o.c = dy > 0.3 ? C[3] : C[4]; o.l = C[5]; o.k = 0.25; }); p.circle(x, b, rr * 0.22, at - t < 0.15 ? WHITE : A[4]); p.glow(x, b, rr * 1.6, at - t < 0.15 ? A[5] : C[5], 0.4); } });
  for (const [x, y, r, at] of list) { flash(k, at, x, y, r * 1.5); k.front(at, at + 0.35, (p, u) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = r * (0.8 + 1.4 * ease.outCubic(u)), L = r * 0.7 * (1 - u); taper(p, x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + L), y + Math.sin(a) * (d + L), 4 * (1 - u), C[7], 1 - u); } p.ring(x, y, r * (1 + u), 2 * (1 - u) + 0.5, C[6], 1 - u); }); scraps(k, at, "drop", x, y, { n: 16, spread: PI, v: [80, 260], s: [3, 5], c: DROP, g: 0.7, life: [0.4, 0.6] }); }
  shock(k, HIT, { r: 96, dur: 0.45, th: 7, sy: 0.24 }); roll(k, HIT, 0, { n: 12, col: FOAM });
});
