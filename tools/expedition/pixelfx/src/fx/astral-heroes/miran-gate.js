// Miran · Gió Lùa Năm Cửa: một khung cửa gió dựng đứng, luồng gió lùa xuyên qua thành mũi xoắn.
import { meta as M, PALS, stage, perform, fit, hoop, ribbon, cut, spray, groundRing, Flutter, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Miran wind gate", "Vòng cửa gió bật mở, luồng gió xoắn lùa xuyên qua, lá bị cuốn theo rồi cửa khép.", [200, 120], [100, 96], 1.0, PALS.miran, { hit: 0.16, seed: 6 });
export function create(o) {
  const C = fit(o.palette, 8), A = fit(PALS.miranArc, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[1] }), fl = new Flutter(s, [C[3], C[4], "#c8e07a"], "leaf"), H = 0.16, Y = -32;
  s.at(0.08, () => { for (let i = 0; i < 14; i++) fl.add(-60 + s.R.range(-30, 10), Y + s.R.range(-22, 22), s.R.range(160, 380), s.R.range(-40, 40), s.R.range(0.4, 0.75), { g: 20, drag: 2.2, swirl: 5, size: s.R.range(0.7, 1.1) }); });
  s.at(H, () => { s.lights.add(0, Y, 60, C[4], 0.6, 0.25); spray(s, P.SPARK, 18, 4, Y, { a0: -0.5, a1: 0.5, v0: 160, v1: 400, l0: 0.14, l1: 0.36, jy: 12 }); spray(s, P.STREAK, 12, 0, Y, { a0: -0.25, a1: 0.25, v0: 120, v1: 240, l0: 0.14, l1: 0.26, cols: [A[5], C[6]], jy: 22 }); });
  return perform(s, meta.duration, {
    back(p, t) { const op = ease.outBack(clamp(t / 0.14), 1.6), a = clamp(t * 12) * (1 - smooth(0.45, 0.75, t)); hoop(p, -14, Y, 11 * op, 36 * op, a, C, { thick: 2 }); hoop(p, -14, Y, 8 * op, 29 * op, a * 0.7, A, { thick: 1 }); for (let i = 0; i < 8; i++) { const g = (i / 8) * TAU + t * 3; ribbon(p, (k) => [-14 + Math.cos(g + k * 0.5) * (11 + k * 5) * op, Y + Math.sin(g + k * 0.5) * (36 + k * 7) * op], (k) => 4 * (1 - k), () => C[5], () => a * 0.8, 10); } const u = (t - H) / 0.4; if (u > 0 && u < 1) groundRing(p, "back", 46 * ease.outCubic(u), 3 * (1 - u) + 0.8, 1 - u, C); },
    front(p, t) {
      const h = ease.outExpo(clamp((t - 0.06) / 0.16)), tl = smooth(0.2, 0.6, t); if (h > 0 && tl < 1) for (let i = 0; i < 4; i++) ribbon(p, (k) => { const z = lerp(tl, h, k), x = lerp(-96, 92, z), r = 4 + 17 * Math.sin(Math.PI * clamp(z * 0.9 + 0.05)), g = z * 13 - t * 20 + i * 1.57; return [x, Y + Math.sin(g) * r]; }, (k) => 4.4 * Math.sin(Math.PI * k), (k, v) => (i % 2 ? A : C)[clamp(Math.round(6 - Math.abs(v) * 2 - (1 - k) * 1.5), 2, 7)], (k) => k * 1.2 * (1 - tl * 0.5), 100);
      cut(p, { x0: -92, y0: Y, x1: 94, y1: Y, t0: H - 0.06, grow: 0.06, hold: 0.04, fade: 0.2, w: 5, ramp: C, drain: true }, t); const u = t - H; if (u > 0 && u < 0.16) flare(p, 2, Y, 40 * Math.pow(1 - u / 0.16, 1.3), 1 - u / 0.16, C);
      if (u > 0 && u < 0.4) hoop(p, 10 + u * 130, Y, 6 + u * 18, 14 + 40 * ease.outCubic(u / 0.4), 1 - u / 0.4, C, { thick: 1.6 }); const op = ease.outBack(clamp(t / 0.14), 1.6), a = clamp(t * 12) * (1 - smooth(0.45, 0.75, t)); for (let g = -1.4; g < 1.4; g += 0.02) p.dot(-14 + Math.cos(g) * 11 * op, Y + Math.sin(g) * 36 * op, C[7], a * 0.8);
    },
  });
}
