// Jung · Tàn Ảnh: tám vạch kiếm hồng đông cứng giữa không trung rồi nổ lần lượt theo tay tra kiếm.
import { meta as M, PALS, stage, perform, fit, cut, spray, shatter, groundRing, hoop, P, B, clamp, ease, smooth, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Jung afterimage", "Tám vạch kiếm neon vạch chéo rồi đông cứng, một nhịp lặng, tất cả nổ lần lượt thành cam rực.", [192, 152], [96, 120], 1.6, PALS.jung, { hit: 0.1, seed: 11 });
export function create(o) {
  const C = fit(o.palette, 8), K = fit(PALS.neon, 6), s = stage(o, { sparks: [C[6], C[5], K[3], C[4]], haze: C[1] }), Y = -40, BO = 0.66, L = [];
  for (let i = 0; i < 8; i++) { const g = -0.5 + i * 2.39, len = s.R.range(56, 80), ox = s.R.range(-12, 12), oy = s.R.range(-14, 14); L.push({ x0: ox - Math.cos(g) * len, y0: Y + oy - Math.sin(g) * len * 0.55, x1: ox + Math.cos(g) * len, y1: Y + oy + Math.sin(g) * len * 0.55, t0: 0.05 + i * 0.055, tb: BO + i * 0.03, ox, oy }); }
  for (const q of L) { s.at(q.t0 + 0.03, () => { s.lights.add(q.ox, Y + q.oy, 34, K[2], 0.5, 0.16); spray(s, P.MOTE, 4, q.x1, q.y1, { v0: 20, v1: 90, l0: 0.15, l1: 0.35, cols: [K[4], K[3]] }); }); s.at(q.tb, () => { s.lights.add(q.ox, Y + q.oy, 54, C[4], 0.6, 0.25); spray(s, P.SPARK, 7, q.ox, Y + q.oy, { v0: 130, v1: 380, l0: 0.15, l1: 0.4 }); for (let k = 0; k < 5; k++) { const v = s.R.next(); s.ps.spawn(P.EMBER, lerp(q.x0, q.x1, v), lerp(q.y0, q.y1, v), s.R.range(-50, 50), -s.R.range(10, 90), s.R.range(0.3, 0.6), C[5], 1); } shatter(s, 2, q.ox, Y + q.oy, { v0: 90, v1: 240, cols: [K[3], C[5], C[6]], s0: 1, s1: 2.6 }); }); }
  return perform(s, meta.duration, {
    back(p, t) { const u = t - BO - 0.2; if (u > 0 && u < 0.45) groundRing(p, "back", 64 * ease.outCubic(u / 0.45), 5 * (1 - u / 0.45) + 1, 1 - u / 0.45, C); },
    front(p, t) {
      for (const [i, q] of L.entries()) { if (t < q.t0) continue; if (t < q.tb) { const w = t < q.t0 + 0.08 ? 5.5 : 2.6 + 0.5 * Math.sin(t * 40 + i); cut(p, { ...q, grow: 0.04, hold: 9, fade: 1, w, ramp: i % 2 ? K : [K[0], K[1], K[2], K[3], K[4], K[5], WHITE] }, t); if (t - q.t0 < 0.12) sparkle(p, q.x1, q.y1, 7 * (1 - (t - q.t0) / 0.12), WHITE, K[3], 0.6); if (t > 0.5) { const z = ((t * 2.2 + i * 0.13) % 1); sparkle(p, lerp(q.x0, q.x1, z), lerp(q.y0, q.y1, z), 3, WHITE, K[4], 0.4); } } else cut(p, { ...q, t0: q.tb, grow: 0.01, hold: 0.06, fade: 0.26, w: 11, ramp: C }, t); }
      const a = t - BO + 0.05; if (a > 0 && a < 0.22) sparkle(p, 0, Y, 16 * Math.sin(Math.PI * a / 0.22), WHITE, C[6], 1); const u = t - BO - 0.1; if (u > 0 && u < 0.24) flare(p, 0, Y, 70 * Math.pow(1 - u / 0.24, 1.3), 1 - u / 0.24, C); if (u > 0 && u < 0.4) hoop(p, 0, Y, 80 * ease.outCubic(u / 0.4), 54 * ease.outCubic(u / 0.4), 1 - u / 0.4, C, { thick: 2 }); if (u > 0.1 && u < 0.55) groundRing(p, "front", 64 * ease.outCubic((u - 0.1) / 0.45), 5 * (1 - (u - 0.1) / 0.45) + 1, 1 - (u - 0.1) / 0.45, C);
    },
  });
}
