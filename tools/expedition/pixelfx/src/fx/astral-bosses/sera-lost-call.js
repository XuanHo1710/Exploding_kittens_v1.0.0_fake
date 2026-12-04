import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina lost call", desc: "She calls; a lonely ring of notes goes out, and far doors of light open one by one and answer.",
  size: [320, 224], origin: [160, 184], duration: 1.7, hit: 0.7, options: { palette: STAR, accent: ROSE, seed: 146 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.7, V = fit(VIOLET, 8);
  k.back(0.2, 1.55, (p, u, t) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * 62, d = 0.2 + Math.abs(i - 2) * 0.14, g = ease.outCubic(clamp((t - d) / 0.3)) * (1 - smooth(1.2, 1.5, t)), H = 92 - Math.abs(i - 2) * 10, y0 = Math.abs(i - 2) * -8; if (g <= 0.02) continue; p.shade(x - 22, y0 - H, x + 22, y0, (px, py, o) => { const dx = Math.abs(px - x) / (20 * g), dy = (y0 - py) / H, top = dy > 0.72 ? Math.sqrt(Math.max(0, 1 - ((dy - 0.72) / 0.28) ** 2)) : 1; if (dx > top) return; o.a = dx > top - 0.16 ? 1 : 0.85; o.c = dx > top - 0.16 ? aur(i / 5, 7) : dy < 0.24 ? aur(i / 5 + 0.1, 6) : dy < 0.55 ? aur(i / 5 + dy * 0.4, 5) : aur(i / 5 + dy * 0.4, 4); o.l = aur(i / 5, 4); o.k = 0.05; }); p.glow(x, y0 - H * 0.4, 60, aur(i / 5, 4), 0.3 * g); } });
  for (let w = 0; w < 4; w++) k.front(w * 0.18, w * 0.18 + 0.7, (p, u) => { const r = 10 + 140 * ease.outQuad(u); for (let g = 0; g < TAU; g += 0.012) p.circle(Math.cos(g) * r, -80 + Math.sin(g) * r * 0.6, 1.3 * (1 - u) + 0.4, aur(g / TAU + w * 0.2, 6), 1 - u); });
  k.every(0.1, 1.2, 26, () => k.fl.add("note", R.range(-20, 20), -80, R.range(-140, 140), -R.range(20, 120), { c: ["#8464e0", "#d6c8ff", "#b8f4f4", "#ffffff"], s: 5, g: -0.05, drag: 0.8, sway: 30, life: 0.9, va: 0 })); flash(k, HIT, 0, -60, 60, { rays: false }); rise(k, 0.3, 1.5, 60, { w: 150, h: 60, v: [10, 60], cols: [C[6], A[5], V[5]], kind: P.STAR });
});
