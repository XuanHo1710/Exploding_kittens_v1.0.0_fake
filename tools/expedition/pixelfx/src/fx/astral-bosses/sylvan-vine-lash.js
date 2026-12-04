import { stage, tube, bez, tipOf, flash, burst, scraps, roll, shock, stain, rise, clamp, ease, smooth, lerp, WHITE, fit, hex, PI, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, vine } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan vine lash", desc: "A thorned vine coils back over the head, cracks down like a whip and shatters into leaves and splinters, then withers.",
  size: [336, 192], origin: [186, 160], duration: 1.35, hit: 0.42, options: { palette: MOSS, seed: 7 },
}, (k) => {
  const HIT = 0.42, S = fit(SAP, 8);
  const path = (q) => bez(-170, -30 - 18 * (1 - q), lerp(-150, -90, q), lerp(-150, -150, q), lerp(-60, 10, q), lerp(-150, -112, q), lerp(-110, 12, q), lerp(-118, 2, q), 46);
  k.every(0.02, HIT, 40, () => { const [x, y] = path(0)[36]; k.ps.spawn(P.MOTE, x + k.R.range(-18, 18), y + k.R.range(-18, 18), k.R.range(-20, 20), k.R.range(-20, 20), 0.3, S[5], 1); });
  k.front(0, 1.12, (p, u, t) => {
    const sw = ease.inCubic(clamp((t - 0.28) / 0.14)), pts = path(sw), wither = smooth(0.62, 1.1, t);
    vine(p, pts, 9 * (1 - 0.75 * wither), { to: ease.outCubic(clamp(t / 0.26)), from: wither * 0.97, hot: t > HIT - 0.02 && t < HIT + 0.04 });
    // the whip's smear: two after-images of the tip's path
    if (sw > 0.05 && t < HIT + 0.1) for (let j = 1; j < 9; j++) { const q = path(Math.max(0, sw - j * 0.07)), [x, y] = tipOf(q, 0.97), [x2, y2] = tipOf(path(Math.max(0, sw - (j - 1) * 0.07)), 0.97); p.beam(x, y, x2, y2, 12 - j * 1.1, j < 3 ? WHITE : j < 6 ? k.C[6] : k.C[4], 1.1 - j * 0.11); p.glowLine(x, y, x2, y2, 12, k.C[5], 0.16); }
  });
  flash(k, HIT, 10, -6, 46, { ramp: S });
  shock(k, HIT, { x: 10, r: 96, dur: 0.46, th: 7, ramp: S });
  burst(k, HIT, 10, -4, { n: 46, a: -PI / 2 + 0.25, spread: 1.2, v: [90, 340], cols: [S[5], S[6], k.C[6]] });
  scraps(k, HIT, "leaf", 8, -8, { n: 26, v: [70, 260], s: [3, 6.5], c: LEAF, g: 0.28, drag: 2, sway: 34, life: [0.6, 0.9] });
  scraps(k, HIT, "shard", 8, -4, { n: 16, v: [100, 300], s: [3, 6], c: BARK.slice(1, 6), g: 0.8, life: [0.6, 0.9] });
  roll(k, HIT, 10, { n: 16, col: hex("#8a7a58"), s: [4, 9] });
  k.back(HIT, 1.3, (p, u) => stain(p, 10, 2, 46, 8, hex("#241a0c"), 0.75 * (1 - u), 4));
  rise(k, HIT + 0.1, 1.1, 34, { x: 8, w: 46, cols: [S[5], k.C[6]], v: [15, 55] });
  k.at(HIT, () => k.lights.add(10, -20, 90, S[4], 0.5, 0.7));
});
