import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { SEA, CORAL, DROP, sheet, wave, whirl, jaw, body } from "./_levia.js";
export const { meta, create } = stage({
  name: "Leviathan dive", desc: "Fins slice a wake across the floor, then the water closes over with a ring of bubbles and a red glint below.",
  size: [320, 144], origin: [160, 108], duration: 1.4, hit: 0.5, options: { palette: SEA, accent: CORAL, seed: 77 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, FOAM = hex("#c8eef2");
  const xAt = (t) => lerp(-150, 130, ease.inOutQuad(clamp(t / 0.95)));
  k.back(0, 1.3, (p, u, t) => { const x = xAt(t); for (let j = 0; j < 70; j++) { const q = j / 70, px = x - q * 150, w = 4 + q * 26; if (px < -156) break; const a = (1 - q) * (1 - smooth(0.9, 1.25, t)); for (const s of [-1, 1]) p.beam(px, 4 + s * w * 0.4, px - 3, 4 + s * (w + 1) * 0.4, 3 * (1 - q) + 1, q < 0.25 ? WHITE : C[6], a); } pool(p, x, 4, 70, 20, C[5], 0.7 * (1 - smooth(0.9, 1.25, t))); });
  k.front(0, 1.05, (p, u, t) => { const x = xAt(t), f = 1 - smooth(0.85, 1.05, t), b = Math.sin(t * 16) * 3; for (let i = 0; i < 4; i++) { const fx = x - i * 26, h = (58 - i * 11) * clamp(t / 0.15) * (1 - smooth(0.7, 1.0, t) ** 1); p.poly([[fx - 22, 4], [fx + 10, 4], [fx - 12, -h + b]], C[2], f); p.poly([[fx - 6, 4], [fx + 10, 4], [fx - 12, -h + b]], C[4], f); p.beam(fx + 10, 4, fx - 12, -h + b, 2.4, A[4], f); } });
  k.every(0, 0.95, 110, () => { const x = xAt(k.t); k.fl.add("drop", x + R.range(0, 16), -2, R.range(-120, 160), -R.range(60, 200), { c: DROP, s: R.range(2, 5), g: 0.9, drag: 0.4, life: 0.6 }); });
  flash(k, HIT, 0, -8, 34, { rays: false }); k.front(0.9, 1.35, (p, u) => { for (let i = 0; i < 14; i++) { const r = 2 + rand(i, 2) * 4, x = 128 + (rand(i, 3) - 0.5) * 90, y = 2 - u * (20 + rand(i, 4) * 40); p.arc?.(x, y, r, 1, 0, TAU, C[6], 1 - u); } }); shock(k, 0.92, { x: 128, r: 80, dur: 0.4, th: 6, sy: 0.24, hot: false });
});
