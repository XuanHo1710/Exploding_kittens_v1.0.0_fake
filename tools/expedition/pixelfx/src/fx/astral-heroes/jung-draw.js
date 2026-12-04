// Jung · Rút Kiếm: một vạch ngang gần như vô hình, nửa nhịp sau vết cắt cam mới bung.
import { meta as M, PALS, stage, perform, fit, cut, spray, shatter, groundRing, P, B, clamp, ease, smooth, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Jung iaido draw", "Vạch trắng mảnh lướt ngang, nín nửa nhịp rồi vết cắt cam hồng bung nghiêng, tàn lửa bay ngang.", [192, 104], [92, 84], 1.1, PALS.jung, { hit: 0.2, seed: 7 });
export function create(o) {
  const C = fit(o.palette, 8), K = fit(PALS.neon, 6), s = stage(o, { sparks: [C[6], C[5], K[3], C[4]], haze: C[1] }), H = 0.2, Y = -28;
  s.at(0.05, () => spray(s, P.MOTE, 10, -70, Y + 4, { a0: -0.3, a1: 0.3, v0: 160, v1: 340, l0: 0.12, l1: 0.26, cols: [WHITE, K[4]] }));
  s.at(H, () => { s.lights.add(0, Y, 70, C[4], 0.8, 0.3); s.lights.add(0, Y, 30, WHITE, 0.75, 0.07); spray(s, P.SPARK, 28, 0, Y, { a0: -0.75, a1: 0.35, v0: 180, v1: 460, l0: 0.15, l1: 0.4, jx: 40 }); spray(s, P.EMBER, 16, 0, Y, { a0: -0.9, a1: 0.3, v0: 60, v1: 200, l0: 0.35, l1: 0.7, jx: 40, cols: [C[5]] }); shatter(s, 8, 4, Y, { a0: -1.2, a1: 0.4, v0: 90, v1: 240, cols: [K[3], C[5], C[6]], s0: 1, s1: 2.4 }); });
  return perform(s, meta.duration, { back(p, t) { const u = (t - 0.02) / 0.3; if (u > 0 && u < 1) for (let x = -86; x < 88; x += 1) p.dot(x, 1 + noise(x * 0.2, 3) * 1.5, C[4], (1 - u) * 0.9 * Math.sin(Math.PI * ((x + 88) / 178))); }, front(p, t) {
    cut(p, { x0: -94, y0: Y + 8, x1: 96, y1: Y - 6, t0: 0.02, grow: 0.05, hold: 0.13, fade: 0.1, w: 1.8, ramp: [C[4], C[5], C[6], WHITE, WHITE, WHITE, WHITE, WHITE] }, t);
    if (t > 0.1 && t < H) sparkle(p, 78, Y - 5, 10 * Math.sin(Math.PI * (t - 0.1) / 0.1), WHITE, C[6], 0.9);
    cut(p, { x0: -92, y0: Y + 14, x1: 94, y1: Y - 12, t0: H, grow: 0.035, hold: 0.07, fade: 0.26, w: 12, ramp: C, bend: -4 }, t); cut(p, { x0: -80, y0: Y + 18, x1: 88, y1: Y - 4, t0: H + 0.03, grow: 0.04, hold: 0.04, fade: 0.2, w: 4, ramp: K, bend: -3 }, t); cut(p, { x0: -70, y0: Y + 4, x1: 90, y1: Y - 20, t0: H + 0.02, grow: 0.04, hold: 0.03, fade: 0.18, w: 3, ramp: K, bend: -6 }, t);
    const u = t - H; if (u > 0) { if (u < 0.16) flare(p, 0, Y, 44 * Math.pow(1 - u / 0.16, 1.3), 1 - u / 0.16, C); if (u < 0.3) groundRing(p, "front", 34 * ease.outCubic(u / 0.3), 2.5, 1 - u / 0.3, C); }
  } });
}
