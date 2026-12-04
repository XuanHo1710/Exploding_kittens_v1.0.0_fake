// Luma · Tích Tắc: kim đồng hồ sao quét một góc, điểm chạm bật vòng số và hạt sao dừng lại giữa chừng.
import { meta as M, PALS, stage, perform, fit, cut, dialRing, hoop, ribbon, orb, spray, gather, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Luma star tick", "Mặt đồng hồ sao hiện lên, kim giật hai nấc, mỗi nấc nổ một ngôi sao, hạt sao đứng yên rồi rơi.", [144, 120], [72, 98], 1.2, PALS.luma, { hit: 0.12, seed: 5 });
export function create(o) {
  const C = fit(o.palette, 8), K = fit(PALS.lumaStar, 6), s = stage(o, { sparks: [C[7], K[4], K[3], C[4]], haze: C[1] }), Y = -32, T = [0.12, 0.3], dots = [];
  T.forEach((T0, i) => { s.at(T0, () => { const x = i ? 16 : -14, y = Y + (i ? 10 : -12); s.lights.add(x, y, 40, K[2], 0.6, 0.25); spray(s, P.SPARK, 10, x, y, { v0: 90, v1: 260, l0: 0.14, l1: 0.32 }); spray(s, P.STAR, 5, x, y, { v0: 10, v1: 60, l0: 0.3, l1: 0.6, cols: [K[4], C[6]], s0: 1, s1: 2.5 }); }); for (let k = 0; k < 12; k++) { const g = s.R.range(0, TAU), v = s.R.range(14, 40); dots.push({ x: i ? 16 : -14, y: Y + (i ? 10 : -12), g, v, t0: T0, c: s.R.pick([K[3], K[4], C[6], C[7]]), big: s.R.chance(0.3) }); } });
  return perform(s, meta.duration, {
    back(p, t) { const a = clamp(t * 14) * (1 - smooth(0.55, 0.85, t)), r = 30 * ease.outBack(clamp(t / 0.14), 1.6); if (a <= 0) return; for (let g = 0; g < TAU; g += 0.5 / r) { p.dot(Math.cos(g) * r, Y + Math.sin(g) * r, C[6], a); p.dot(Math.cos(g) * r * 0.82, Y + Math.sin(g) * r * 0.82, C[4], a * 0.6); } for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU, c = Math.cos(g), n = Math.sin(g), L = i % 3 ? 4 : 8; p.line(c * (r - 1), Y + n * (r - 1), c * (r - L), Y + n * (r - L), i % 3 ? C[5] : C[7], a); if (i % 3 === 0) sparkle(p, c * r, Y + n * r, 3, K[4], K[2], 0.4 * a); } p.glow(0, Y, r * 1.4, C[3], 0.35 * a); },
    front(p, t) {
      const a = clamp(t * 14) * (1 - smooth(0.5, 0.75, t)), step = ease.outBack(clamp((t - T[0] + 0.05) / 0.07), 2) + ease.outBack(clamp((t - T[1] + 0.05) / 0.07), 2), g = -Math.PI / 2 - 0.9 + step * 0.9;
      if (a > 0) { for (const [ang, L, w, c] of [[g, 27, 3.4, C], [g * 0.5 + 0.9, 17, 4, K]]) ribbon(p, (k) => [Math.cos(ang) * lerp(-5, L, k), Y + Math.sin(ang) * lerp(-5, L, k)], (k) => w * (k < 0.8 ? 0.35 + k * 0.7 : (1 - k) * 4.4), (k, v) => c[c.length - (Math.abs(v) < 0.4 ? 1 : 3)], () => a, 30); p.circle(0, Y, 2.4, WHITE); }
      for (const [i, T0] of T.entries()) { const u = t - T0, x = i ? 16 : -14, y = Y + (i ? 10 : -12); if (u > 0 && u < 0.22) flare(p, x, y, 32 * Math.pow(1 - u / 0.22, 1.3), 1 - u / 0.22, C); if (u > 0 && u < 0.3) hoop(p, x, y, 22 * ease.outCubic(u / 0.3), 22 * ease.outCubic(u / 0.3), 1 - u / 0.3, C, { thick: 1.4 }); }
      for (const d of dots) { const u = t - d.t0; if (u < 0 || u > 0.75) continue; const r = d.v * ease.outExpo(clamp(u / 0.18)), fall = u > 0.42 ? (u - 0.42) ** 2 * 300 : 0, x = d.x + Math.cos(d.g) * r, y = d.y + Math.sin(d.g) * r + fall, k = 1.2 - u * 1.4; if (d.big) sparkle(p, x, y, 3, d.c, C[4], 0.4 * k); else { p.dot(x, y, d.c, k); p.glow(x, y, 4, C[4], 0.3 * k); } }
    },
  });
}
