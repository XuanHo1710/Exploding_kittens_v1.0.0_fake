// Se Ok · Mưa Đá: bầy tên băng rơi nghiêng, ghim xuống đất thành rừng nhũ, sương lan.
import { meta as M, PALS, stage, perform, fit, spikes, spray, shatter, groundRing, pool, P, B, clamp, ease, smooth, seg, sparkle, lerp, rand, TAU, WHITE } from "./_lib.js";
export const meta = M("Se Ok hail volley", "Mưa tên băng rơi nghiêng thành ba đợt, mỗi mũi cắm đất bật vòng lạnh, nhũ băng mọc rồi vỡ.", [224, 160], [112, 134], 1.65, PALS.seok, { hit: 0.2, seed: 14 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[3] }), H = 0.2, BR = 1.12, arrows = [];
  for (let i = 0; i < 26; i++) { const wave = i % 3, t1 = H + wave * 0.16 + s.R.range(0, 0.12) - (i < 3 ? 0.04 : 0); arrows.push({ x: s.R.range(-88, 88), z: s.R.range(-9, 8), t1, T: s.R.range(0.14, 0.19), big: s.R.chance(0.35) }); }
  const ice = arrows.map((a) => ({ x: a.x + 3, h: s.R.range(10, a.big ? 34 : 20), w: s.R.range(5, a.big ? 10 : 7), lean: s.R.range(-4, 7), t0: a.t1, back: a.z < 0, y: a.z * 0.5, ph: s.R.next() }));
  for (const a of arrows) s.at(a.t1, () => { s.lights.add(a.x, a.z * 0.5 - 4, 24, C[4], 0.5, 0.25); shatter(s, 4, a.x, a.z * 0.5 - 2, { a0: -2.6, a1: -0.5, v0: 70, v1: 200, cols: [C[7], C[6], C[5]], l0: 0.35, l1: 0.8, s0: 1.4, s1: 3 }); s.ps.spawn(P.VAPOUR, a.x, a.z * 0.5 - 2, s.R.range(-30, 30), -s.R.range(2, 14), s.R.range(0.5, 0.9), C[6], s.R.range(2.5, 4.5)); });
  s.at(BR, () => { for (const q of ice) { shatter(s, 4, q.x, q.y - q.h * 0.5, { a0: -2.8, a1: -0.3, v0: 50, v1: 170, cols: [C[7], C[6], C[5]], s0: 1.5, s1: 4, l0: 0.25, l1: 0.46 }); s.lights.add(q.x, -8, 22, C[5], 0.4, 0.2); } });
  s.every(H, BR, 26, () => s.ps.spawn(P.FLAKE, s.R.range(-100, 100), -s.R.range(20, 100), s.R.range(-6, 10), 12, s.R.range(0.5, 0.9), C[6], s.R.range(0.5, 1.6)));
  return perform(s, meta.duration, {
    back(p, t) { pool(p, 0, 0, 96, C[3], 0.28 * clamp((t - H) * 4) * (1 - smooth(BR, BR + 0.4, t))); for (const a of arrows) { const u = (t - a.t1) / 0.32; if (u > 0 && u < 1) groundRing(p, "back", (a.big ? 18 : 11) * ease.outCubic(u), 2, 1 - u, C, { x: a.x, y: a.z * 0.5, sy: 0.3 }); } if (t < BR) spikes(p, ice, t, C, { back: true }); },
    front(p, t) {
      if (t < BR) spikes(p, ice, t, C, { back: false });
      for (const a of arrows) { const u = (t - a.t1 + a.T) / a.T; if (u > 0 && u < 1) { const ex = a.x, ey = a.z * 0.5, x = lerp(ex - 56, ex, u), y = lerp(ey - 150, ey, u), n = a.big ? 34 : 24; for (let d = 0; d < n; d += 0.7) { const k = d / n; p.dot(x - d * 0.35, y - d * 0.94, k < 0.18 ? C[7] : k < 0.5 ? C[6] : C[4], 1.15 - k); if (a.big && d < 8) { p.dot(x - d * 0.35 + 1, y - d * 0.94, C[6], 1); p.dot(x - d * 0.35 - 1, y - d * 0.94, C[5], 1); } } p.glow(x, y, 9, C[5], 0.5); } const v = (t - a.t1) / 0.32; if (v > 0 && v < 1) { groundRing(p, "front", (a.big ? 18 : 11) * ease.outCubic(v), 2, 1 - v, C, { x: a.x, y: a.z * 0.5, sy: 0.3 }); if (v < 0.3) sparkle(p, a.x, a.z * 0.5 - 2, 6 * (1 - v / 0.3), C[6], C[4], 0.5); } }
    },
  });
}
