// Kai · Loạn Đao Cát: sáu nhát liên hoàn từ mọi góc quay thành đoá hoa đao, cát xoáy bên trong, nhát cuối xé ngang.
import { meta as M, PALS, stage, perform, fit, crescent, cut, tipOf, onArc, spray, ribbon, P, B, clamp, ease, smooth, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Kai sand flurry", "Sáu nhát liềm xoay kín vòng thành hoa đao, xoáy cát nhốt ở giữa, nhát cuối xé ngang bung cát.", [184, 136], [92, 106], 1.45, PALS.kai, { hit: 0.06, seed: 12 });
export function create(o) {
  const C = fit(o.palette, 8), S = fit(PALS.sand, 5), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]] }), Y = -32, F = 0.62, cuts = [];
  for (let i = 0; i < 6; i++) { const f = i % 2 ? -1 : 1; cuts.push({ cx: Math.cos(i * 2.2) * 8, cy: Y + Math.sin(i * 2.2) * 6, R: 36 + (i % 3) * 6, sy: 0.42 + 0.12 * (i % 2), rot: i * 1.13 - 0.5, a0: -1.9 * f, a1: 1.3 * f, W: 9, t0: i * 0.085, sweep: 0.05, hold: 0.02, trail: 0.17, ramp: C, streaks: i + 3 }); }
  for (const q of cuts) s.at(q.t0 + 0.04, () => { const tip = tipOf(q); s.lights.add(tip.x, tip.y, 30, C[4], 0.45, 0.2); spray(s, P.SPARK, 5, tip.x, tip.y, { v0: 100, v1: 280, l0: 0.1, l1: 0.28 }); spray(s, P.GRIT, 12, q.cx, q.cy, { v0: 60, v1: 190, l0: 0.3, l1: 0.7, cols: [S[2], S[3], S[4]], jx: 18, jy: 12, up: 40 }); });
  s.at(F, () => { s.lights.add(0, Y, 80, C[4], 0.8, 0.4); s.lights.add(0, Y, 30, WHITE, 0.8, 0.1); spray(s, P.SPARK, 20, 10, Y, { a0: -0.5, a1: 0.5, v0: 160, v1: 420, l0: 0.15, l1: 0.4 }); spray(s, P.GRIT, 60, 0, Y, { v0: 60, v1: 300, l0: 0.4, l1: 0.8, cols: [S[2], S[3], S[4], C[5]], up: 60, s0: 1, s1: 2.2 }); spray(s, P.DUST, 14, 0, Y, { v0: 20, v1: 130, l0: 0.4, l1: 0.75, cols: [S[3], S[2]], s0: 4, s1: 7 }); });
  const vor = (p, t, half) => { const a = clamp(t * 5) * (1 - smooth(F, F + 0.14, t)); if (a <= 0) return; for (let i = 0; i < 11; i++) { const v = (i * 0.37) % 1, r = 12 + 19 * Math.sin(v * 2.6 + 0.3), y = -2 - v * 58; ribbon(p, (k) => { const g = k * 2 + t * 17 + i * 1.9; return [Math.cos(g) * r, y + Math.sin(g) * r * 0.3 - k * 10]; }, (k) => 0.6 + (3 + (i % 3) * 2) * Math.sin(Math.PI * k), (k, w) => S[clamp(Math.round((half === "back" ? 0.6 : 1.8) - w * 0.9 + (i % 2) * 0.8), 0, 4)], (k) => ((Math.sin(k * 2 + t * 17 + i * 1.9) < 0) === (half === "back") ? a : 0), 26); } };
  return perform(s, meta.duration, {
    back(p, t) { vor(p, t, "back"); },
    front(p, t) {
      vor(p, t, "front"); for (const q of cuts) crescent(p, q, t); for (const q of cuts) { const u = t - q.t0 - 0.03; if (u > 0 && u < 0.12) { const tip = tipOf(q); sparkle(p, tip.x, tip.y, 6 * (1 - u / 0.12), C[6], C[4], 0.5); } }
      cut(p, { x0: -86, y0: Y + 10, x1: 86, y1: Y - 10, t0: F - 0.02, grow: 0.05, hold: 0.08, fade: 0.28, w: 9, ramp: C, bend: 7 }, t); cut(p, { x0: -70, y0: Y + 4, x1: 78, y1: Y - 18, t0: F + 0.03, grow: 0.05, hold: 0.02, fade: 0.22, w: 3, ramp: C, bend: 9 }, t);
      const u = t - F; if (u > 0 && u < 0.18) flare(p, 0, Y, 44 * Math.pow(1 - u / 0.18, 1.3), 1 - u / 0.18, C);
    },
  });
}
