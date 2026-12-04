import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina alone", desc: "Her wings go dark at the edges, the stars round her fall out of tune, and broken rings of voice circle her like glass.",
  size: [272, 272], origin: [136, 232], duration: 1.6, hit: 0.5, options: { palette: STAR, accent: ROSE, seed: 153 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, V = fit(VIOLET, 8);
  k.back(0, 1.5, (p, u, t) => { const f = clamp(t / 0.2) * (1 - smooth(1.15, 1.48, t)); for (const s of [-1, 1]) { wing(p, s * 14, -96, s, 120, 0.5 + 0.5 * ease.outBack(clamp(t / 0.5)), t * 2, f, 0.45, 12, t > HIT && t < HIT + 0.05 ? 1 : 0); } p.glow(0, -100, 110, A[3], 0.5 * f); pool(p, 0, 2, 118, 32, A[3], 0.8 * f); });
  for (const [side, back] of [[k.back, true], [k.front, false]]) side(0, 1.5, (p, u, t) => { const f = clamp(t / 0.15) * (1 - smooth(1.15, 1.48, t)); for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + t * (r % 2 ? -3 : 3.6) + r; if ((Math.sin(a) < 0) !== back || rand(i, r, 5) < 0.4) continue; scrap(p, "shard", Math.cos(a) * (88 + r * 6), -36 - r * 40 + Math.sin(a) * 24, 7 + rand(i, r) * 5, a * 2, r % 2 ? ["#541a52", "#d85ca0", "#ffc4d4", "#ffffff"] : ["#2e1c74", "#8464e0", "#d6c8ff", "#ffffff"], f); } });
  rise(k, 0, 1.3, 80, { w: 90, h: 10, v: [40, 160], cols: [A[5], V[5], C[6]], kind: P.STAR }); scraps(k, HIT, "feather", 0, -110, { n: 30, spread: PI, v: [70, 260], s: [7, 13], c: ["#260a2c", "#94347e", "#ff92b8", "#fff0f2"], g: 0.12, drag: 1.6, sway: 30, jx: 40, life: [0.5, 0.9] });
  flash(k, HIT, 0, -110, 69); shock(k, HIT, { x: 0, r: 126, dur: 0.5, th: 9, sy: 0.24, light: 0.7 }); burst(k, HIT, 0, -110, { n: 50, v: [90, 380], spread: 1.5, jx: 14, cols: [C[6], WHITE, A[5]] });
});
