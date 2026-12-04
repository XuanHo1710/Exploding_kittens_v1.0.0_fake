import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan breach", desc: "The sea splits, the whole serpent bursts up through it in an arc, hangs against the light, and dives back in.",
  size: [384, 320], origin: [192, 278], duration: 1.8, hit: 0.6, options: { palette: SEA, accent: CORAL, seed: 76 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.6, FOAM = hex("#c8eef2");
  const arc = bez(-150, 60, -150, -330, 130, -350, 150, 60, 90);
  k.back(0, 1.7, (p, u, t) => { const g = ease.outCubic(clamp(t / 0.3)) * (1 - smooth(1.3, 1.7, t)); whirl(p, -140, 2, 48 * g, 13 * g, C, 1, t); whirl(p, 146, 2, 48 * g, 13 * g, C, 1, -t); pool(p, 0, 2, 186, 34, C[5], 0.7 * g); });
  k.front(0.22, 1.6, (p, u, t) => { const head = ease.inOutQuad(clamp((t - 0.22) / 1.1)) * 1.64, from = clamp(head - 0.62), to = clamp(head); if (to > 0.02 && from < 0.98) { body(p, arc, (q) => { const v = (q - head + 0.62) / 0.62; return 4 + 18 * Math.sin(clamp(v) * PI * 0.86 + 0.1); }, C, A, 1, { from, to }); if (head < 1) { const [x, y] = tipOf(arc, head), [ox, oy] = tipOf(arc, Math.max(0, head - 0.05)), an = Math.atan2(y - oy, x - ox); taper(p, x, y, x + Math.cos(an) * 34, y + Math.sin(an) * 34, 30, (q) => (q < 0.3 ? C[4] : C[6]), 1); for (const s of [-1, 1]) taper(p, x, y, x - Math.cos(an + s * 0.5) * 40, y - Math.sin(an + s * 0.5) * 40, 12, A[4], 1); p.circle(x + Math.cos(an) * 6 - Math.sin(an) * -5, y + Math.sin(an) * 6 - 5, 3, A[6]); p.glow(x, y, 50, C[5], 0.5); } } });
  for (const [x, t0] of [[-140, 0.3], [146, 0.98]]) { flash(k, t0, x, -10, 46, { rays: false }); k.front(t0, t0 + 0.5, (p, u) => sheet(p, x - 44, x + 44, 4, (q) => 110 * Math.sin(Math.min(1, u * 1.3 + 0.12) * PI) * (0.35 + Math.abs(q - x) / 60) * (1 - Math.abs(q - x) / 56), C, 1.1 - u, u, { foam: 8 })); scraps(k, t0, "drop", x, -6, { n: 36, v: [120, 380], spread: 0.8, s: [3, 6], c: DROP, g: 0.9, drag: 0.4, jx: 20, life: [0.5, 0.75] }); roll(k, t0, x, { n: 14, col: FOAM }); }
  k.every(0.3, 1.2, 90, () => { const h = ease.inOutQuad(clamp((k.t - 0.22) / 1.1)) * 1.64 - R.range(0, 0.5); if (h > 0 && h < 1) { const [x, y] = tipOf(arc, h); k.fl.add("drop", x + R.range(-14, 14), y + R.range(-8, 14), R.range(-30, 30), R.range(0, 60), { c: DROP, s: R.range(2, 5), g: 0.9, drag: 0.3, life: 0.8 }); } });
  flash(k, HIT, 0, -220, 60); shock(k, 0.98, { x: 120, r: 110, dur: 0.5, th: 10, sy: 0.2 });
});
