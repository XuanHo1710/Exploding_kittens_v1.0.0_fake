// Se Ok · Dệt Tên: chín mũi tên băng đan chéo nhau như khung cửi, chỗ giao nhau nở bông tuyết.
import { meta as M, PALS, stage, perform, fit, cut, flake, crystal, spray, shatter, groundRing, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Se Ok woven volley", "Mũi tên băng lao đan chéo như khung cửi, điểm giao nở bông tuyết, tên cắm đất mọc gai băng.", [256, 136], [128, 108], 1.1, PALS.seok, { hit: 0.18, seed: 8 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[1] }), A = [];
  for (let i = 0; i < 9; i++) { const x = -92 + i * 23, up = i % 2; A.push({ x0: x - 92, y0: up ? -96 : -60 - i * 3, x1: x + s.R.range(-4, 4), y1: s.R.range(-6, 7), t0: 0.02 + i * 0.018 + up * 0.03, T: 0.13, sd: i }); }
  for (const q of A) s.at(q.t0 + q.T, () => { s.lights.add(q.x1, q.y1 - 6, 26, C[4], 0.45, 0.22); spray(s, P.SPARK, 5, q.x1, q.y1 - 2, { a0: -2.2, a1: -0.4, v0: 90, v1: 260, l0: 0.12, l1: 0.32 }); shatter(s, 3, q.x1, q.y1 - 2, { v0: 60, v1: 190, cols: [C[4], C[5], C[6]], s0: 1, s1: 2.2, l0: 0.3, l1: 0.6 }); });
  const nodes = [[-64, -44], [-18, -38], [28, -46], [70, -36]];
  return perform(s, meta.duration, {
    back(p, t) { for (const q of A) { const u = t - q.t0 - q.T; if (u > 0 && u < 0.36) groundRing(p, "back", 15 * ease.outCubic(u / 0.36), 2, 1 - u / 0.36, C, { x: q.x1, y: q.y1 }); } },
    front(p, t) {
      for (const q of A) { const u = (t - q.t0) / q.T; if (u < 0) continue; if (u < 1) { const h = ease.inQuad(u), x = lerp(q.x0, q.x1, h), y = lerp(q.y0, q.y1, h), dx = q.x1 - q.x0, dy = q.y1 - q.y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L; p.beam(x - ux * 46, y - uy * 46, x, y, 2.4, (v) => C[clamp(Math.round(1 + v * 6), 0, 7)], 1); p.tri(x + ux * 6, y + uy * 6, x - ux * 5 - uy * 3.4, y - uy * 5 + ux * 3.4, x - ux * 5 + uy * 3.4, y - uy * 5 - ux * 3.4, C[7]); p.glow(x, y, 12, C[5], 0.6); } else { const k = t - q.t0 - q.T, th = 1 - smooth(0.06, 0.32, k); if (th > 0) p.line(q.x0, q.y0, q.x1, q.y1, C[4], 0.55 * th); const g = ease.outBack(clamp(k / 0.09), 2) * (1 - ease.inCubic(seg(k, 0.36, 0.52))); if (g > 0) { crystal(p, q.x1, q.y1 + 1, 17 * g, 7, -7 * g, C, { white: k < 0.035 }); crystal(p, q.x1 + 5, q.y1 + 2, 10 * g, 5, 5 * g, C, {}); } } }
      nodes.forEach(([x, y], i) => { const u = t - 0.14 - i * 0.04; if (u > 0 && u < 0.5) { flake(p, x, y, 15 * ease.outBack(clamp(u / 0.14), 1.6), u * 1.4 + i, C, 1.1 - u * 2, 1); if (u < 0.1) sparkle(p, x, y, 9, WHITE, C[6], 0.6); } });
    },
  });
}
