import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina whisper wave", desc: "Rings of hushed voices roll out as ribbons of aurora, each crest breaking into notes of light.",
  size: [352, 192], origin: [176, 140], duration: 1.5, hit: 0.5, options: { palette: STAR, accent: ROSE, seed: 143 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, V = fit(VIOLET, 8);
  for (let w = 0; w < 3; w++) for (const [side, back] of [[k.back, true], [k.front, false]]) side(0.1 + w * 0.16, 0.95 + w * 0.16, (p, u, t) => { const r = 14 + 156 * ease.outCubic(u), h = (64 - w * 10) * Math.sin(Math.min(1, u * 1.3) * PI) ** 0.7 + 4, f = 1.1 - u; for (let i = 0; i < 420; i++) { const g = (i / 420) * TAU; if ((Math.sin(g) < 0) !== back) continue; const n = noise(i * 0.06 + w * 9, t * 2), hh = h * (0.35 + 0.8 * n), x = Math.cos(g) * r, y = Math.sin(g) * r * 0.26; for (let d = 0; d < hh; d += 1) { const v = d / hh; p.blend(x, y - d, aur(i / 420 * 2 + w / 3 + v * 0.4, v < 0.1 ? 7 : 5), f * (1 - v) * (back ? 0.5 : 0.75)); } p.dot(x, y, WHITE, f); } for (let i = 0; i < 10; i++) { const g = (i / 10) * TAU + t * 0.6 + w; if ((Math.sin(g) < 0) === back) scrap(p, "note", Math.cos(g) * r, Math.sin(g) * r * 0.26 - h * 0.8 - 8, 5, 0, ["#ffffff", "#ffffff", "#b8f4f4", "#ffffff"], f); } });
  gather(k, 0, 0.3, 0, -20, { d: [40, 80], rate: 80, cols: [C[6], A[5], V[5]] }); flash(k, HIT, 0, -20, 46, { rays: false }); rise(k, 0.3, 1.3, 70, { w: 140, h: 40, v: [10, 60], cols: [C[6], A[5], V[5]], kind: P.STAR });
});
