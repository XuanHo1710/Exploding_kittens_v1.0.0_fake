// Aurelia · Nhật Hoa Vỡ: mặt trời nhỏ phình lên trên sân rồi vỡ thành vành nhật hoa quét ngang.
import { meta as M, PALS, stage, perform, fit, orb, rays, spray, shatter, gather, groundRing, hoop, ribbon, pool, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, fbm, TAU, WHITE } from "./_lib.js";
export const meta = M("Aurelia corona nova", "Mặt trời nhỏ phình sôi giữa không trung, vỡ thành vành nhật hoa quét khắp sân, lưỡi lửa cong bật ra.", [272, 168], [136, 128], 1.8, PALS.sun, { hit: 0.46, seed: 9 });
export function create(o) {
  const C = fit(o.palette, 8), N = fit(PALS.moon, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[1] }), H = 0.46, Y = -46;
  s.every(0, H - 0.1, 110, () => gather(s, 0, Y, { d0: 34, d1: 80, T0: 0.14, T1: 0.26, cols: [C[6], C[5], N[5]] }));
  s.at(H, () => { s.lights.add(0, Y, 140, C[4], 0.9, 0.55); s.lights.add(0, Y, 54, WHITE, 0.9, 0.1); spray(s, P.SPARK, 50, 0, Y, { v0: 160, v1: 480, l0: 0.2, l1: 0.6 }); spray(s, P.MOTE, 30, 0, Y, { v0: 80, v1: 260, l0: 0.3, l1: 0.7, cols: [C[6], C[7], N[6]] }); spray(s, P.DUST, 16, 0, -4, { v0: 90, v1: 320, l0: 0.45, l1: 0.8, cols: [C[2], C[1]], s0: 4, s1: 7, sy: 0.22 }); });
  const loops = Array.from({ length: 15 }, (_, i) => ({ g: (i / 15) * TAU + s.R.range(-0.2, 0.2), L: s.R.range(44, 84), b: s.R.range(0.25, 0.6) * (i % 2 ? 1 : -1), w: s.R.range(9, 17) }));
  return perform(s, meta.duration, {
    back(p, t) { pool(p, 0, 0, 110, C[3], 0.36 * clamp(t * 4) * (1 - smooth(0.8, 1.4, t))); const u = t - H; if (u > 0) for (const [d, r, R0] of [[0, 128, C], [0.12, 100, N]]) { const k = (u - d) / 0.55; if (k > 0 && k < 1) groundRing(p, "back", r * ease.outCubic(k), 10 * (1 - k) + 1, 1 - k, R0, { hot: k < 0.25 }); } },
    front(p, t) {
      if (t < H) { const k = t / H, r = 3 + 19 * ease.outCubic(k) + (k > 0.7 ? Math.sin(t * 70) * 1.2 : 0) - 7 * seg(t, H - 0.07, H); rays(p, 0, Y, r, r + 12 + 18 * k, 14, t * 1.6, C, 0.8 * clamp(k * 3), 5, 4); p.shade(-r, Y - r, r, Y + r, (x, y, out) => { const d = Math.hypot(x, y - Y) / r; if (d > 1) return; const nz = fbm(x * 0.13, (y - Y) * 0.13 + t * 4, 3, 3); out.c = C[clamp(Math.round(7.2 - d * 2.8 + nz * 2.6), 2, 7)]; }); p.glow(0, Y, r * 3, C[4], 0.6); }
      const u = t - H; if (u <= 0) return;
      for (const q of loops) { const k = clamp(u / 0.6); if (k >= 1) continue; const tl = smooth(0.35, 1.15, k), hd = ease.outExpo(clamp(u / 0.2)); ribbon(p, (v) => { const z = lerp(tl, hd, v), g = q.g + q.b * z * z * 1.3, r = 12 + q.L * z; return [Math.cos(g) * r * 1.2, Y + Math.sin(g) * r * 0.8]; }, (v) => q.w * Math.pow(Math.sin(Math.PI * clamp(0.3 + v * 0.7)), 0.8) * (1 - k * 0.5), (v, e) => C[clamp(Math.round(6.8 - Math.abs(e) * 2 - v * 2 - k * 2.6), 1, 7)], () => 1.2 - k * 0.5, 40); }
      const k = u / 0.42; if (k < 1) { hoop(p, 0, Y, 120 * ease.outCubic(k), 70 * ease.outCubic(k), 1 - k, C, { thick: 5 * (1 - k) + 1 }); hoop(p, 0, Y, 96 * ease.outCubic(k), 56 * ease.outCubic(k), (1 - k) * 0.7, N, { thick: 1.4 }); }
      for (const [d, r, R0] of [[0, 128, C], [0.12, 100, N]]) { const q = (u - d) / 0.55; if (q > 0 && q < 1) groundRing(p, "front", r * ease.outCubic(q), 10 * (1 - q) + 1, 1 - q, R0, { hot: q < 0.25 }); } if (u < 0.2) { flare(p, 0, Y, 84 * Math.pow(1 - u / 0.2, 1.3), 1 - u / 0.2, C); if (u < 0.05) p.circle(0, Y, 17, WHITE); }
    },
  });
}
