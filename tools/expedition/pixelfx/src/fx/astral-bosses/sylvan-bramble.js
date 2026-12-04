import { stage, flash, burst, scraps, roll, shock, rise, bez, clamp, ease, smooth, lerp, rand, fit, hex, PI } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, vine } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan bramble", desc: "A hedge of thorn vines bursts out of the soil in one long row, curls, glows gold at the tips and sinks back.",
  size: [384, 168], origin: [192, 140], duration: 1.4, hit: 0.38, options: { palette: MOSS, seed: 211 },
}, (k) => {
  const HIT = 0.38, S = fit(SAP, 8), R = k.R, list = [];
  for (let i = 0; i < 13; i++) {
    const q = (i / 12) * 2 - 1, x = q * 170 + R.range(-6, 6), h = R.range(54, 92) * (1 - 0.25 * Math.abs(q));
    list.push({ x, h, bend: R.range(-0.6, 0.6) * h, at: HIT - 0.12 + Math.abs(q) * 0.08, w: R.range(4, 6.5), seed: i + 3 });
  }
  // seam of gold opening along the row before it bursts
  k.back(0, HIT + 0.05, (p, u) => { for (let x = -180; x <= 180; x += 2) { const y = Math.sin(x * 0.11) * 1.5; p.dot(x, y, u > 0.8 ? S[6] : S[4], clamp(u * 2.5) * (0.6 + 0.4 * rand(x >> 2, 1, 3))); } p.glowLine(-180, 0, 180, 0, 10, S[4], 0.35 * u); });
  k.front(0.1, 1.35, (p, u, t) => {
    for (const s of list) {
      const g = ease.outBack(clamp((t - s.at) / 0.18)), sink = 1 - smooth(0.95, 1.3, t);
      const h = s.h * g * sink;
      if (h < 3) continue;
      const pts = bez(s.x, 0, s.x + s.bend * 0.2, -h * 0.4, s.x + s.bend * 0.8, -h * 0.75, s.x + s.bend, -h, 22);
      vine(p, pts, s.w, { hot: t > s.at && t < s.at + 0.06 });
      p.glow(s.x + s.bend, -h, 7, S[5], 0.5 * sink);
    }
  });
  flash(k, HIT, 0, -10, 46, { ramp: S });
  shock(k, HIT, { r: 190, dur: 0.5, th: 7, sy: 0.12, ramp: S, light: 0.6 });
  burst(k, HIT, 0, -6, { n: 40, v: [100, 320], spread: 1.2, jx: 160, cols: [S[5], S[6], k.C[5]] });
  scraps(k, HIT, "leaf", 0, -30, { n: 26, v: [60, 200], s: [3, 6], c: LEAF, g: 0.22, drag: 1.8, sway: 40, jx: 160, life: [0.7, 1] });
  for (const x of [-140, -60, 20, 100, 160]) roll(k, HIT + 0.04, x, { n: 6, col: hex("#857352"), s: [4, 9], life: [0.5, 0.8] });
  rise(k, HIT + 0.1, 1.1, 30, { w: 170, cols: [S[5], k.C[6]], v: [15, 50] });
});
