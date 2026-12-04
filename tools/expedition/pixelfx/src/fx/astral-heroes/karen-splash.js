// Karen · Vẩy Sơn: ba vại sơn đỏ, vàng, lam đập xuống, vương miện sơn bung lên rồi đổ xuống.
import { meta as M, PALS, stage, perform, fit, ribbon, spray, shatter, pool, P, B, clamp, ease, smooth, seg, sparkle, lerp, rand, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Karen paint splash", "Ba khối sơn màu ập tới, vương miện sơn mọc lưỡi cao thấp, giọt văng và vũng loang trên đất.", [176, 128], [88, 104], 1.3, PALS.karen, { hit: 0.16, seed: 12 });
export function create(o) {
  const T = [fit(PALS.karenRed, 6), fit(PALS.karenGold, 6), fit(PALS.karenBlue, 6)], s = stage(o, { sparks: [WHITE, T[1][4], T[0][3], T[2][3]] }), H = 0.16;
  const tongues = Array.from({ length: 20 }, (_, i) => ({ g: (i / 20) * TAU + s.R.range(-0.1, 0.1), h: s.R.range(18, 56), w: s.R.range(10, 15), c: i % 3, d: s.R.range(0, 0.05) }));
  const blobs = Array.from({ length: 9 }, (_, i) => ({ x: s.R.range(-52, 52), r: s.R.range(9, 22), c: i % 3, d: s.R.range(0.05, 0.2) }));
  s.at(H, () => {
    for (let c = 0; c < 3; c++) { shatter(s, 22, (c - 1) * 12, -6, { a0: -2.8, a1: -0.35, v0: 110, v1: 310, kind: B.DRIP, cols: [T[c][2], T[c][3], T[c][4]], g: 0.8, l0: 0.5, l1: 0.95, jx: 20 }); s.lights.add((c - 1) * 22, -18, 44, T[c][3], 0.5, 0.4); }
    spray(s, P.STAR, 8, 0, -30, { v0: 4, v1: 24, l0: 0.3, l1: 0.6, cols: [WHITE], s0: 1, s1: 2.4, jx: 44, jy: 18 });
  });
  const crown = (p, t, half) => {
    const u = t - H; if (u < 0 || u > 0.72) return;
    for (const q of tongues) {
      if ((Math.sin(q.g) < 0) !== (half === "back")) continue;
      const k = clamp((u - q.d) / 0.62); if (k <= 0 || k >= 1) continue;
      const h = q.h * Math.sin(Math.PI * Math.pow(k, 0.55)), r0 = 16 + 22 * ease.outCubic(k), r1 = r0 + 14 * k + 4, Rm = T[q.c], bx = Math.cos(q.g) * r0, by = Math.sin(q.g) * r0 * 0.28, tx = Math.cos(q.g) * r1, ty = Math.sin(q.g) * r1 * 0.28 - h;
      ribbon(p, (v) => [lerp(bx, tx, v) + Math.cos(q.g) * 5 * v * v, lerp(by, ty, 1 - (1 - v) ** 1.7)], (v) => (q.w * Math.pow(1 - v, 1.2) + 2.2 + (v > 0.9 ? 1.6 : 0)) * (1 - k * 0.35), (v, w) => Rm[clamp(Math.round((half === "back" ? 2 : 3) - w * 1.3 + (v > 0.85 ? 1 : 0) + noise(v * 5 + q.g * 3, 2) * 0.5), 1, 5)], () => 1, 24);
    }
  };
  const floor = (p, t) => {
    const u = t - H; if (u < 0) return; const out = smooth(0.7, 1.12, u);
    for (const b of blobs) { const k = ease.outCubic(clamp((u - b.d * 0.4) / 0.25)); if (k <= 0 || out >= 1) continue; const Rm = T[b.c]; p.ellipse(b.x * k, 2, b.r * k, b.r * 0.3 * k, (d, g) => (d > 0.8 + 0.2 * Math.sin(g * 5 + b.x) ? 0 : Math.sin(g) < -0.4 && d > 0.45 ? Rm[4] : Rm[d > 0.7 ? 2 : 3]), 1 - out); }
  };
  return perform(s, meta.duration, {
    back(p, t) { floor(p, t); crown(p, t, "back"); },
    front(p, t) {
      if (t < H) { const k = ease.inQuad(t / H); T.forEach((Rm, c) => { const x = lerp(-78 + c * 8, (c - 1) * 12, k), y = lerp(-74 + c * 10, -8, k); for (let d = 0; d < 6; d++) p.circle(x - d * 4, y - d * 3.4, 6 - d * 0.9, Rm[clamp(3 - (d >> 1), 1, 5)]); p.circle(x - 1.5, y - 2, 2, Rm[5]); p.glow(x, y, 14, Rm[3], 0.35); }); }
      crown(p, t, "front");
      const u = t - H;
      if (u > 0 && u < 0.24) for (let c = 0; c < 3; c++) { const k = u / 0.24, r = (18 + c * 9) * ease.outCubic(k) + 8; for (let g = 0; g < TAU; g += 0.5 / r) p.dot(Math.cos(g) * r, -14 + Math.sin(g) * r * 0.75, T[c][4], (1 - k) * 1.1); }
      if (u > 0 && u < 0.1) { p.circle(0, -12, 7 * (1 - u / 0.1), WHITE); p.glow(0, -14, 40, T[1][4], 0.5 * (1 - u / 0.1)); }
    },
  });
}
