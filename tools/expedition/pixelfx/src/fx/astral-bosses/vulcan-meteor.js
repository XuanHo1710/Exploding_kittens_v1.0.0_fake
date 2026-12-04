import { stage, flash, burst, scraps, roll, shock, rise, pool, crackWeb, drawCracks, clamp, ease, smooth, lerp, fbm, fract, rand, fit, hex, PI, TAU, WHITE } from "./_kit.js";
import { LAVA, IRON, ROCK, slag, flame } from "./_vulcan.js";
export const { meta, create } = stage({
  name: "Vulcan meteor", desc: "A burning rock streaks down at a slant with a long tail of fire, punches a glowing crater and throws molten rock around.",
  size: [256, 320], origin: [140, 280], duration: 1.6, hit: 0.5, options: { palette: LAVA, accent: IRON, seed: 251 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.5, web = crackWeb(R, 11, 110, 0.28, 2), SMOKE = hex("#4a3a3a");
  // the landing ring shows where it falls
  k.back(0, HIT, (p, u) => { for (let g = 0; g < TAU; g += 0.03) { const r = lerp(70, 36, u); p.circle(Math.cos(g) * r, Math.sin(g) * r * 0.28, 1, u > 0.75 ? WHITE : C[5], clamp(u * 5)); } });
  k.front(0, HIT + 0.01, (p, u, t) => {
    const q = ease.inCubic(u), x = lerp(-120, 0, q), y = lerp(-300, -20, q);
    for (let j = 16; j > 0; j--) flame(p, x - j * 6, y - j * 14 + 20, 26, 12 * (1 - j / 18), t, C, 0.95 - j * 0.05, j);
    p.glowLine(x - 90, y - 210, x, y, 30, C[5], 0.35);
    slag(p, x, y, 26, t * 4, C, A, 1, 7);
  });
  k.back(HIT, 1.55, (p, u, t) => {
    const f = 1 - smooth(0.55, 1, u);
    drawCracks(p, web, ease.outCubic(clamp(u * 3)), 1, f, C, { dark: A[1], glow: 7 });
    p.shade(-58, -14, 58, 18, (x, y, o) => { const d = Math.hypot(x / 58, (y - 2) / 16); if (d > 1) return; const n = fbm(x * 0.08 + t, y * 0.2 - t); o.a = f; o.c = d > 0.85 ? A[2] : n > 0.55 ? C[6] : n > 0.45 ? C[5] : C[3]; o.l = C[4]; o.k = 0.3 * f; });
  });
  flash(k, HIT, 0, -10, 64);
  shock(k, HIT, { r: 120, dur: 0.5, th: 13, sy: 0.26, light: 1 });
  burst(k, HIT, 0, -10, { n: 60, v: [140, 460], spread: 1.3, jx: 20 });
  scraps(k, HIT, "rock", 0, -10, { n: 28, v: [120, 420], spread: 1.25, s: [3, 8], c: ROCK, g: 0.9, jx: 26, life: [0.6, 0.95] });
  roll(k, HIT, 0, { n: 26, col: SMOKE, v: [60, 220] });
  rise(k, HIT + 0.1, 1.5, 40, { w: 50, cols: [C[5], C[6]], v: [20, 70] });
});
