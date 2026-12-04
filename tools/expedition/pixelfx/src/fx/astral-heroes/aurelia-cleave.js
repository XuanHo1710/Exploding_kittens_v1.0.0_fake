// Aurelia · Nhát Trảm Bình Minh: đại đao vàng bổ chéo, rìa nhật hoa bong thành vảy sáng.
import { meta as M, PALS, stage, perform, fit, crescent, cut, tipOf, onArc, spray, shatter, groundRing, makeCracks, drawCracks, P, B, clamp, ease, smooth, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Aurelia dawn cleave", "Đại đao bổ một cung nặng, rìa nhật hoa rực vàng bong vảy sáng, đất rạn một đường.", [184, 136], [80, 108], 1.25, PALS.sun, { hit: 0.14, seed: 8 });
export function create(o) {
  const C = fit(o.palette, 8), N = fit(PALS.moon, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[2] }), H = 0.14, A = { cx: -8, cy: -38, R: 66, sy: 0.82, rot: 0.1, a0: -2.5, a1: 1.02, W: 25, t0: 0.05, sweep: 0.1, hold: 0.07, trail: 0.28, ramp: C }, cr = makeCracks(s.R, 4, 66, { a0: -0.5, a1: 0.5, x: 24, jag: 0.35 });
  s.at(H, () => { const q = tipOf(A); s.lights.add(q.x, q.y, 80, C[4], 0.85, 0.35); s.lights.add(16, -20, 30, WHITE, 0.75, 0.08); spray(s, P.SPARK, 26, 22, -6, { a0: -2.2, a1: 0.1, v0: 130, v1: 380, l0: 0.16, l1: 0.45 }); shatter(s, 10, 26, -2, { a0: -2.4, a1: -0.5, v0: 70, v1: 220, kind: B.CHUNK, cols: [C[3]], ramp: [C[0], C[1], C[2], C[3], C[5]], s0: 1.4, s1: 2.8 }); spray(s, P.DUST, 8, 26, -3, { a0: -0.5, a1: 0.1, v0: 60, v1: 190, l0: 0.35, l1: 0.65, cols: [C[2], C[1]], s0: 3, s1: 6 }); });
  s.every(0.1, 0.45, 110, () => { const [x, y] = onArc(A, A.R - s.R.range(0, 14), lerp(A.a0, A.a1, s.R.range(0.3, 1))); s.ps.spawn(P.MOTE, x, y, s.R.range(0, 60), -s.R.range(10, 70), s.R.range(0.25, 0.55), s.R.pick([C[5], C[6], C[7]]), 1); });
  return perform(s, meta.duration, {
    back(p, t) { if (t > H) { drawCracks(p, cr, (t - H) * 500, C, 1 - smooth(H, H + 0.5, t), 1 - smooth(0.75, 1.05, t)); const u = (t - H) / 0.4; if (u < 1) groundRing(p, "back", 48 * ease.outCubic(u), 5 * (1 - u) + 1, 1 - u, C, { x: 20, hot: u < 0.2 }); } },
    front(p, t) {
      if (t < 0.07) { p.glow(-58, -78, 28, C[5], 0.8 * (t / 0.07)); sparkle(p, -58, -78, 9, C[7], C[5], 0.7); }
      crescent(p, { ...A, R: A.R + 7, W: 7, t0: 0.08, ramp: N }, t); crescent(p, A, t);
      const u = t - A.t0 - 0.08; if (u > 0 && u < 0.42) for (let k = 0.25; k < 1; k += 0.05) { const g = lerp(A.a0, A.a1, k), L = 13 * Math.abs(noise(k * 23, 5)) * (1 - u / 0.42) + 1, r = A.R + 2 + u * 46; const [x0, y0] = onArc(A, r, g), [x1, y1] = onArc(A, r + L * 2.4, g); p.line(x0, y0, x1, y1, C[u < 0.15 ? 7 : 5], 1.1 - u * 2.4); }
      const v = t - H; if (v > 0) { if (v < 0.4) groundRing(p, "front", 48 * ease.outCubic(v / 0.4), 5 * (1 - v / 0.4) + 1, 1 - v / 0.4, C, { x: 20, hot: v < 0.1 }); if (v < 0.18) flare(p, 14, -16, 46 * Math.pow(1 - v / 0.18, 1.3), 1 - v / 0.18, C); }
    },
  });
}
