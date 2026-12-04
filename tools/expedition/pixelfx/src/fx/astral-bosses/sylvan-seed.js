import { stage, tube, bez, flash, burst, gather, rise, shock, pool, roll, scraps, clamp, ease, smooth, lerp, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan seed", desc: "A glowing seed drops, drills into the soil with a spray of earth, beats twice like a heart, and a two-leaf sprout curls up.",
  size: [144, 160], origin: [72, 134], duration: 1.7, hit: 0.38, options: { palette: MOSS, seed: 31 },
}, (k) => {
  const HIT = 0.38, S = fit(SAP, 8), L = fit(LEAF, 4);
  k.front(0, HIT, (p, u, t) => { const y = lerp(-124, -6, ease.inQuad(u)); for (let j = 0; j < 9; j++) p.circle(Math.sin(t * 22 + j) * 1.5, y - j * 4, 4.4 - j * 0.45, j < 2 ? S[6] : j < 5 ? S[4] : S[3], 1 - j * 0.1); p.ellipse(0, y, 5, 7, (d) => (d < 0.35 ? WHITE : d < 0.7 ? S[6] : S[4])); p.glow(0, y, 34, S[4], 0.7); });
  flash(k, HIT, 0, -4, 30, { ramp: S });
  shock(k, HIT, { r: 58, dur: 0.45, th: 6, sy: 0.24, ramp: S });
  shock(k, 0.78, { r: 44, dur: 0.4, th: 4, sy: 0.24, ramp: k.C, hot: false });
  shock(k, 1.06, { r: 50, dur: 0.4, th: 4, sy: 0.24, ramp: k.C, hot: false });
  scraps(k, HIT, "rock", 0, -2, { n: 16, v: [60, 200], s: [1.8, 3.6], c: BARK.slice(1, 6), g: 1, life: [0.5, 0.8] });
  roll(k, HIT, 0, { n: 12, col: hex("#7c6a48"), s: [3, 6], v: [20, 70] });
  k.back(HIT, 1.6, (p, u, t) => { const b = Math.max(0, Math.sin((t - HIT) * 11)) * (1 - u); pool(p, 0, 2, 50, 14, S[4], 0.3 + 0.5 * b); p.ellipse(0, 1, 12, 4, hex("#24160a"), 0.9 * (1 - smooth(0.75, 1, u))); p.ellipse(0, 1, 6, 2, S[4], 0.6 + b); });
  k.front(0.62, 1.62, (p, u, t) => {
    const g = ease.outBack(clamp((t - 0.62) / 0.4), 1.6), f = 1 - smooth(1.36, 1.6, t), sway = Math.sin(t * 5) * 3, pts = bez(0, 1, -8 * g, -14 * g, 10 * g, -26 * g, 2 + sway, -40 * g, 20);
    tube(p, pts, (q) => 2.8 * (1 - q * 0.6), ["#14240a", "#2f5a16", "#4f8a24", "#7cbc3a", "#b4e260", "#f0ffb0"], { a: f });
    const [x, y] = pts[20];
    for (const s of [-1, 1]) { const o = clamp((t - 0.8) / 0.3), len = 22 * ease.outBack(o, 2), an = -0.5 - 0.35 * Math.sin(t * 6 + s); for (let d = 0; d < len; d += 0.5) { const q = d / Math.max(1, len), w = Math.sin(q * PI) * 6 * o, cx = x + s * Math.cos(an) * d, cy = y + Math.sin(an) * d * (1 - q * 0.8); for (let v = -w; v <= w; v += 0.5) p.dot(cx, cy + v, Math.abs(v) < 0.5 ? L[3] : v < 0 ? L[2] : L[1], f); } }
    p.circle(x, y - 2, 3.4 + Math.sin(t * 12), S[6], f); p.glow(x, y - 2, 30, S[4], 0.6 * f);
  });
  rise(k, HIT, 1.4, 30, { w: 26, cols: [S[5], k.C[6]], v: [15, 50] });
  gather(k, 0.7, 1.2, 0, -20, { d: [30, 60], rate: 40, cols: [k.C[5], S[5]] });
});
