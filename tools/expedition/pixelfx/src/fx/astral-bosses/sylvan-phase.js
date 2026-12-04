import { stage, tube, bez, gather, flash, shock, scraps, rise, roll, burst, crackWeb, drawCracks, pool, column, clamp, ease, smooth, lerp, rand, scrap, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, AUTUMN, root } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan awakening", desc: "A colossal tree of light tears out of the ground, spreads its crown, turns from green to burning gold, and bursts into a storm of leaves.",
  size: [384, 368], origin: [192, 330], duration: 2.6, hit: 1.7, options: { palette: MOSS, seed: 61 },
}, (k) => {
  const S = fit(SAP, 8), R = k.R, web = crackWeb(R, 12, 180, 0.18, 2), B2 = BARK.slice(1, 7), L = fit(LEAF, 4), AU = fit(AUTUMN, 4), HIT = 1.7;
  const trunk = bez(0, 6, -14, -60, 16, -120, 0, -190, 40);
  const limbs = []; for (let i = 0; i < 14; i++) { const q = 0.36 + 0.6 * (i / 13), s = i % 2 ? 1 : -1, [x, y] = trunk[Math.round(q * 40)], len = (112 - 50 * q) * R.range(0.8, 1.1), up = R.range(0.3, 0.8); limbs.push({ q, pts: bez(x, y, x + s * len * 0.4, y - len * 0.1, x + s * len * 0.8, y - len * up * 0.5, x + s * len, y - len * up, 22), w: 7 - 4 * q }); }
  const crown = Array.from({ length: 620 }, (_, i) => { const a = rand(i, 1) * TAU, r = Math.sqrt(rand(i, 2)), x = Math.cos(a) * r * 168, y = -206 + Math.sin(a) * r * 84 - (1 - (x / 168) ** 2) * 22; return { x, y, d: Math.hypot(x, y + 190) / 190, s: 5 + rand(i, 3) * 5, sh: (y + 206) / 84 }; }).sort((a, b) => b.sh - a.sh);
  k.back(0, 2.5, (p, u, t) => { drawCracks(p, web, ease.outCubic(clamp(t / 0.6)), t < HIT ? 0.5 + 0.3 * Math.sin(t * 9) : clamp(1 - (t - HIT) / 0.6), 1 - smooth(2, 2.5, t), S, { dark: hex("#1a1008"), glow: 10 }); pool(p, 0, 2, 186, 34, S[4], 0.6 * clamp(t / 0.4) * (1 - smooth(1.9, 2.4, t))); });
  gather(k, 0, 0.5, 0, -10, { d: [80, 180], rate: 90, sy: 0.3, cols: [S[5], k.C[5]] });
  const life = (t) => 1 - smooth(HIT, HIT + 0.35, t);
  k.front(0.3, HIT + 0.4, (p, u, t) => {
    const g = ease.outCubic(clamp((t - 0.3) / 0.6)), f = life(t), gold = smooth(1.2, HIT, t), hot = t > HIT && t < HIT + 0.08 ? 1 : 0;
    p.glowLine(0, 0, 0, -220, 60, gold > 0.5 ? S[4] : k.C[4], 0.3 * f);
    tube(p, trunk, (q) => 17 * (1 - q * 0.75) + (q < 0.1 ? (0.1 - q) * 110 : 0), B2, { to: g, a: f, hot, mark: (q, v, i, n) => (Math.abs(Math.sin(v * 5 + n * 0.22)) < 0.14 ? (gold > 0.2 || t < 0.6 ? 5 : 1) : i) });
    for (const l of limbs) tube(p, l.pts, (q) => l.w * (1 - q * 0.8) + 0.5, B2, { to: clamp((g - l.q) / (1 - l.q * 0.8)), a: f, hot });
    for (const c of crown) { const b = clamp((t - 0.62 - c.d * 0.5) / 0.22); if (b <= 0 || rand(c.x | 0, 7) > f + 0.05) continue; const Q = rand(c.x | 0, c.y | 0) < gold * 1.2 ? AU : L, s = c.s * 1.25 * ease.outBack(b, 2.2), tone = c.sh + (rand(c.x | 0, 5) - 0.5) * 0.7, ramp = hot ? [WHITE, WHITE, WHITE, WHITE] : tone > 0.45 ? [Q[0], Q[0], Q[0], Q[1]] : tone > -0.1 ? [Q[0], Q[0], Q[1], Q[2]] : [Q[0], Q[1], Q[2], Q[3]]; scrap(p, "leaf", c.x + Math.sin(t * 3 + c.y * 0.1) * 2, c.y, s, rand(c.y | 0, 9) * 6.3, ramp); }
    p.glow(0, -206, 190, gold > 0.4 ? S[4] : k.C[4], (0.25 + 0.5 * gold) * f * clamp((t - 0.7) / 0.4));
  });
  for (let i = 0; i < 12; i++) k.at(0.35 + i * 0.05, () => { const x = R.range(-60, 60); for (let j = 0; j < 4; j++) k.fl.add("rock", x, -2, R.range(-120, 120), -R.range(120, 300), { c: BARK.slice(1, 6), s: R.range(2.5, 5), g: 1, life: 0.9 }); });
  roll(k, 0.36, 0, { n: 26, col: hex("#857352"), v: [60, 180], s: [6, 12] });
  flash(k, 0.34, 0, -20, 60, { ramp: S });
  flash(k, HIT, 0, -210, 110, { ramp: S });
  shock(k, HIT, { r: 188, dur: 0.6, th: 14, sy: 0.2, ramp: S, light: 1 });
  k.front(HIT, HIT + 0.5, (p, u) => { p.glowRing(0, -210, 190 * ease.outCubic(u), 26, S[5], 0.8 * (1 - u)); });
  for (const [c, n] of [[LEAF, 46], [AUTUMN, 60]]) scraps(k, HIT, "leaf", 0, -220, { n, spread: PI, v: [60, 280], s: [4, 8], c, g: 0.1, drag: 1.3, sway: 46, jx: 130, jy: 70, life: [0.6, 0.88] });
  burst(k, HIT, 0, -210, { n: 70, spread: PI, v: [120, 380], jx: 60, cols: [S[6], S[5], WHITE], spark: 0.4 });
  rise(k, 0.6, 2.2, 60, { w: 160, h: 40, cols: [S[5], k.C[6]], v: [30, 110] });
});
