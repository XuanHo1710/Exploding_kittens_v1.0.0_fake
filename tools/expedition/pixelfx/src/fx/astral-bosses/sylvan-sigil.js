import { stage, warn, stroke, hoop, gather, crackWeb, drawCracks, scraps, TAU, PI, WHITE, hex, fit, clamp } from "./_kit.js";
import { MOSS, SAP, LEAF, rings } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan root seal", desc: "Growth rings of a felled tree open on the floor; roots crawl out from the heart until the bark ring closes.",
  size: [272, 272], origin: [136, 136], duration: 1.5, hit: 1.05, flat: true, options: { palette: MOSS, seed: 4 },
}, (k) => {
  const S = fit(SAP, 8), web = crackWeb(k.R, 11, 100, 1, 3, 0, 0, 0.42);
  warn(k, { r: 108, hit: 1.05, draw: (p, q, t, a) => {
    rings(p, 78, 7, k.C, a * (0.35 + 0.5 * q), 3, 2);
    drawCracks(p, web, q * 1.1, 0.25 + 0.5 * q, a, S, { w: 2, dark: hex("#2b1a0f"), glow: 8 });
    for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU + t * 0.25; stroke(p, 92, g, 103, g, 2.4, S[4], a); stroke(p, 96, g - 0.06, 96, g + 0.1, 2, S[5], a); }
    p.circle(0, 0, 7 + 2 * Math.sin(t * 9), S[5], a); p.circle(0, 0, 4, WHITE, a); p.glow(0, 0, 46, S[4], 0.5 * a * q);
  } });
  gather(k, 0.1, 0.95, 0, 0, { d: [60, 112], rate: 50, sy: 1, cols: [S[4], k.C[5]] });
  scraps(k, 1.05, "leaf", 0, 0, { n: 26, spread: PI, v: [60, 200], s: [3, 6], c: LEAF, g: 0, drag: 3, life: [0.3, 0.45], jx: 60, jy: -60 });
});
