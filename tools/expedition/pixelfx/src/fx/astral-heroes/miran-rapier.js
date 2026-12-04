// Miran · Song Phong: mũi kiếm mảnh xé gió, hai vòng gió và lá cuốn theo.
import { meta as M, PALS, stage, perform, fit, cut, hoop, ribbon, spray, gather, Flutter, P, clamp, ease, smooth, sparkle, TAU, WHITE } from "./_lib.js";
export const meta = M("Miran rapier", "Mũi kiếm mảnh xuyên ngang, vòng gió nở dọc trục, lá xoáy theo rồi lả tả rơi.", [160, 104], [84, 84], 0.95, PALS.miran, { hit: 0.14, seed: 5 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[3]], haze: C[2] }), leaf = new Flutter(s, [C[3], C[4], "#c8e87a"]), Y = -25, H = 0.14;
  s.every(0, H - 0.02, 90, () => gather(s, -40, Y, { d0: 14, d1: 36, T0: 0.07, T1: 0.12, cols: [C[5], C[6]], a0: 1.9, a1: 4.4 }));
  s.at(H, () => {
    s.lights.add(6, Y, 46, C[4], 0.75, 0.3); s.lights.add(6, Y, 20, WHITE, 0.8, 0.1);
    spray(s, P.SPARK, 12, 6, Y, { a0: -0.9, a1: 0.9, v0: 120, v1: 330, l0: 0.12, l1: 0.34 });
    spray(s, P.VAPOUR, 9, 2, Y, { a0: -0.5, a1: 0.5, v0: 40, v1: 130, l0: 0.25, l1: 0.5, cols: [C[5], C[6]], s0: 2, s1: 4.5 });
    for (let i = 0; i < 13; i++) leaf.add(s.R.range(-30, 26), Y + s.R.range(-7, 7), s.R.range(30, 170), s.R.range(-70, 45), s.R.range(0.45, 0.8), { swirl: 6, g: 70, size: s.R.range(0.7, 1.2) });
  });
  return perform(s, meta.duration, {
    back(p, t) {
      for (const [x, d, r] of [[-22, 0.0, 13], [0, 0.03, 18], [20, 0.06, 13]]) { const u = (t - H - d) / 0.3; if (u > 0 && u < 1) hoop(p, x + u * 12, Y, 3 + u * 3, r * ease.outCubic(u), (1 - u) * 0.9, C, { lean: 1.5 }); }
    },
    front(p, t) {
      const pre = clamp(t / H);
      if (t < H) { sparkle(p, -42 + pre * 4, Y, 2 + pre * 5, C[6], C[4], 0.5); p.line(-74, Y, -42, Y, C[5], (u) => u * pre * 0.8); }
      cut(p, { x0: -62, y0: Y - 1, x1: 66, y1: Y + 1, t0: H - 0.02, grow: 0.05, hold: 0.05, fade: 0.24, w: 6.5, ramp: C, drain: true }, t);
      const u = t - H;
      if (u > 0 && u < 0.5) for (const ph of [0, Math.PI]) {
        const a = 1 - (u / 0.5) ** 2, go = ease.outCubic(clamp(u / 0.26));
        ribbon(p, (k) => [-46 + k * 96 * go + u * 24, Y + Math.sin(k * 9 + ph + u * 16) * (3 + 13 * u + 5 * k)], (k) => 1 + 2.4 * Math.sin(Math.PI * k) * a, (k, v) => C[v < 0 ? 6 : 4], (k) => a * 0.95, 70, clamp(u * 1.6), 1);
      }
      if (u > 0 && u < 0.18) { sparkle(p, 8, Y, 10 * (1 - u / 0.18), C[6], C[4], 0.8); if (u < 0.05) p.circle(8, Y, 5 - u * 60, WHITE); }
    },
  });
}
