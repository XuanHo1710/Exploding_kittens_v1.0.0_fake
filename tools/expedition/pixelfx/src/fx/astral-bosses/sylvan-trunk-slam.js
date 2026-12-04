import { stage, tube, bez, flash, burst, scraps, roll, shock, crackWeb, drawCracks, pool, rise, clamp, ease, smooth, lerp, rand, fit, hex, PI, WHITE } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan trunk slam", desc: "A whole tree trunk swings up over the shoulder, hangs for a beat, and comes down flat on the ground, splitting along its grain.",
  size: [384, 248], origin: [246, 214], duration: 1.6, hit: 0.62, options: { palette: MOSS, seed: 91 },
}, (k) => {
  const HIT = 0.62, S = fit(SAP, 8), R = k.R, B2 = BARK.slice(1, 7), web = crackWeb(R, 12, 110, 0.22, 2, 10, 2);
  const log = (p, ang, a, hot) => { // pivot at the attacker's hands, left of the anchor
    const px = -150, py = -26, ux = Math.cos(ang), uy = Math.sin(ang), x0 = px + ux * 20, y0 = py + uy * 20, x1 = px + ux * 186, y1 = py + uy * 186;
    tube(p, bez(x0, y0, lerp(x0, x1, 0.33), lerp(y0, y1, 0.33), lerp(x0, x1, 0.66), lerp(y0, y1, 0.66), x1, y1, 30), (u) => 13 + 5 * u + Math.sin(u * 21) * 0.8, B2, { a, hot, mark: (u, v, i, n) => (rand(Math.floor(v * 5), Math.floor(n / 4), 3) < 0.2 ? Math.max(1, i - 1) : Math.abs(Math.sin(v * 6)) < 0.1 ? 1 : i) });
    p.circle(x1, y1, 17, (d) => (Math.sin(d * 16) > 0.2 ? fit(BARK, 8)[6] : fit(BARK, 8)[4]), a);
    for (const [u, s] of [[0.35, 1], [0.6, -1], [0.8, 1]]) { const bx = lerp(x0, x1, u), by = lerp(y0, y1, u); tube(p, bez(bx, by, bx - uy * s * 14, by + ux * s * 14, bx - uy * s * 24, by + ux * s * 24, bx - uy * s * 26 + ux * 12, by + ux * s * 26 + uy * 12, 8), (q) => 4 * (1 - q), B2, { a }); }
  };
  const angAt = (t) => t < 0.4 ? lerp(-0.5, -1.82, ease.outCubic(t / 0.4)) : t < 0.5 ? -1.82 + Math.sin((t - 0.4) * 60) * 0.02 : lerp(-1.82, 0.07, ease.inCubic(clamp((t - 0.5) / 0.12)));
  k.front(0, 1.3, (p, u, t) => { const f = clamp(t / 0.1) * (1 - smooth(0.95, 1.25, t));
    if (t > 0.5 && t < HIT + 0.06) for (let j = 6; j > 0; j--) { const g = angAt(t - j * 0.014), x = -150 + Math.cos(g) * 186, y = -26 + Math.sin(g) * 186, h = angAt(t - (j - 1) * 0.014); p.beam(x, y, -150 + Math.cos(h) * 186, -26 + Math.sin(h) * 186, 30 - j * 3, j < 3 ? S[6] : j < 5 ? k.C[5] : k.C[3], 0.9 - j * 0.12); }
    log(p, angAt(t) , f, t > HIT && t < HIT + 0.05 ? 1 : 0); });
  k.back(HIT, 1.55, (p, u, t) => { drawCracks(p, web, ease.outCubic(clamp(u * 5)), clamp(1 - u * 1.7), 1 - smooth(0.7, 1, u), S, { dark: hex("#1a1008") }); pool(p, 10, 2, 120, 26, S[4], 0.7 * (1 - u)); });
  flash(k, HIT, 12, -10, 70, { ramp: S });
  shock(k, HIT, { x: 8, r: 116, dur: 0.5, th: 12, sy: 0.2, ramp: S, light: 0.9 });
  burst(k, HIT, 10, -8, { n: 60, v: [120, 420], spread: 1.3, jx: 40, cols: [S[5], S[6], k.C[5]] });
  scraps(k, HIT, "shard", 0, -14, { n: 34, v: [100, 360], s: [4, 9], c: BARK.slice(2, 7), g: 0.8, jx: 70, life: [0.6, 0.9] });
  scraps(k, HIT, "leaf", 10, -30, { n: 30, spread: PI, v: [60, 240], s: [4, 7], c: LEAF, g: 0.15, drag: 1.6, sway: 40, jx: 60, life: [0.7, 0.95] });
  roll(k, HIT, 8, { n: 30, col: hex("#857352"), v: [60, 200], s: [6, 13] });
});
