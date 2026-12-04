// Aurelia · Tam Trảm Nhật Nguyệt: nhát mặt trời, nhát mặt trăng, nhát thứ ba chập cả hai thành nhật thực.
import { meta as M, PALS, stage, perform, fit, crescent, cut, tipOf, orb, rays, spray, shatter, groundRing, hoop, P, B, clamp, ease, smooth, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Aurelia sun moon triple", "Liềm mặt trời từ trái, liềm mặt trăng từ phải, rồi nhát dọc chẻ đôi: đĩa nhật thực loé vành lửa.", [192, 160], [96, 132], 1.6, PALS.sun, { hit: 0.1, seed: 6 });
export function create(o) {
  const C = fit(o.palette, 8), N = fit(PALS.moon, 8), s = stage(o, { sparks: [C[7], C[6], C[5], N[5]], haze: C[1] }), Y = -36, T = [0.1, 0.32, 0.56];
  const A = { cx: -4, cy: Y, R: 54, sy: 0.62, rot: -0.35, a0: -2.9, a1: 1.0, W: 19, t0: T[0] - 0.06, sweep: 0.08, hold: 0.06, trail: 0.24, ramp: C }, D = { ...A, cx: 4, rot: 0.35, a0: -0.24, a1: -4.2, t0: T[1] - 0.06, ramp: N };
  s.at(T[0], () => { const q = tipOf(A); s.lights.add(q.x, q.y, 50, C[4], 0.65, 0.25); spray(s, P.SPARK, 14, q.x, q.y, { v0: 80, v1: 260, l0: 0.15, l1: 0.35 }); });
  s.at(T[1], () => { const q = tipOf(D); s.lights.add(q.x, q.y, 50, N[4], 0.65, 0.25); spray(s, P.MOTE, 16, q.x, q.y, { v0: 60, v1: 220, l0: 0.15, l1: 0.4, cols: [N[6], N[5], N[7]] }); });
  s.at(T[2], () => { s.lights.add(0, Y, 90, C[4], 0.9, 0.45); s.lights.add(0, Y, 36, WHITE, 0.85, 0.09); spray(s, P.SPARK, 34, 0, Y, { v0: 140, v1: 420, l0: 0.2, l1: 0.5 }); spray(s, P.STAR, 10, 0, Y, { v0: 20, v1: 90, l0: 0.3, l1: 0.6, cols: [N[6], N[7], C[6]], s0: 1, s1: 3, jx: 20, jy: 20 }); shatter(s, 8, 0, -2, { v0: 70, v1: 200, kind: B.CHUNK, cols: [C[3]], ramp: [C[0], C[1], C[2], C[3], C[5]], s0: 1.2, s1: 2.4 }); });
  return perform(s, meta.duration, {
    back(p, t) { const u = t - T[2]; if (u > -0.08) { const a = clamp((u + 0.08) * 10) * (1 - smooth(0.42, 0.75, u)); if (a > 0) { const r = 25 * ease.outBack(clamp((u + 0.08) / 0.18), 1.6); rays(p, 0, Y, r, r + 34 * (1 - 0.4 * clamp(u / 0.7)), 18, u * 0.8, C, a, 4, 5, 0); p.ring(0, Y, r + 2, 4, (d) => C[d > 0.6 ? 7 : 5], a); p.circle(0, Y, r, (d) => (d > 0.86 ? C[1] : "#0a0712"), a); p.glowRing(0, Y, r + 3, 16, C[5], 0.5 * a); } const k = u / 0.5; if (k > 0 && k < 1) groundRing(p, "back", 70 * ease.outCubic(k), 6 * (1 - k) + 1, 1 - k, C, { hot: k < 0.2 }); } },
    front(p, t) {
      crescent(p, A, t); crescent(p, D, t); for (const [q, r, t0] of [[A, C, T[0]], [D, N, T[1]]]) { const u = t - t0, e = tipOf(q); if (u > 0 && u < 0.2) sparkle(p, e.x, e.y, 11 * (1 - u / 0.2), r[7], r[5], 0.8); }
      cut(p, { x0: 0, y0: Y - 72, x1: 0, y1: 4, t0: T[2] - 0.04, grow: 0.05, hold: 0.1, fade: 0.28, w: 9, ramp: C }, t); cut(p, { x0: -80, y0: Y, x1: 80, y1: Y, t0: T[2] + 0.02, grow: 0.06, hold: 0.06, fade: 0.26, w: 5, ramp: N }, t);
      const u = t - T[2]; if (u > 0) { if (u < 0.2) flare(p, 0, Y, 62 * Math.pow(1 - u / 0.2, 1.3), 1 - u / 0.2, C); const k = u / 0.5; if (k < 1) { groundRing(p, "front", 70 * ease.outCubic(k), 6 * (1 - k) + 1, 1 - k, C, { hot: k < 0.2 }); hoop(p, 0, Y, 66 * ease.outCubic(k), 66 * ease.outCubic(k), (1 - k) * 0.8, N, { thick: 1.6 - k }); } }
    },
  });
}
