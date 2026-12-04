// Rhea · Mũi Thương Than: một nhát đâm thẳng, đầu thương nung đỏ nở bông lửa năm cánh.
import { meta as M, PALS, stage, perform, fit, cut, ribbon, spray, shatter, groundRing, column, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Rhea ember thrust", "Mũi thương nung đỏ xuyên qua, lửa phụt sau lưng mục tiêu thành bông năm cánh, than rơi.", [176, 112], [80, 92], 1.1, PALS.rhea, { hit: 0.12, seed: 5 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[6], C[5], C[4], C[3]], haze: C[1] }), H = 0.12, Y = -26;
  s.every(0, H, 90, () => s.ps.spawn(P.EMBER, s.R.range(-74, -20), Y + s.R.range(-4, 4), 120, s.R.range(-20, 20), 0.2, s.R.pick([C[5], C[6]]), 1));
  s.at(H, () => { s.lights.add(4, Y, 60, C[4], 0.85, 0.3); s.lights.add(4, Y, 24, WHITE, 0.8, 0.08); spray(s, P.SPARK, 26, 6, Y, { a0: -0.5, a1: 0.5, v0: 200, v1: 480, l0: 0.14, l1: 0.4 }); spray(s, P.EMBER, 22, 10, Y, { a0: -0.9, a1: 0.7, v0: 40, v1: 190, l0: 0.4, l1: 0.85, cols: [C[5], C[4], C[6]] }); shatter(s, 9, 4, Y, { a0: -1.3, a1: 0.5, v0: 70, v1: 210, cols: [C[3]], kind: B.CHUNK, ramp: [C[0], C[1], C[2], C[4], C[6]], s0: 1.2, s1: 2.4 }); spray(s, P.DUST, 6, 24, Y, { a0: -0.6, a1: 0.4, v0: 20, v1: 90, l0: 0.35, l1: 0.6, cols: [C[1], C[0]], s0: 3, s1: 5 }); });
  const petals = [[-0.02, 66, 17], [-0.36, 48, 13], [0.32, 46, 12], [-0.72, 30, 9], [0.66, 28, 8]];
  return perform(s, meta.duration, {
    back(p, t) { const u = t - H; if (u > 0 && u < 0.35) { const k = u / 0.35; groundRing(p, "back", 30 * ease.outCubic(k), 3, 1 - k, C, { x: 10 }); } },
    front(p, t) {
      if (t < H) { const k = t / H; p.beam(-80, Y, lerp(-70, 0, ease.inCubic(k)), Y, 3 * k + 1, (v) => C[clamp(Math.round(2 + v * 5), 0, 7)], 1); }
      const u = t - H; if (u < 0) return;
      cut(p, { x0: -78, y0: Y, x1: 88, y1: Y, t0: H - 0.03, grow: 0.04, hold: 0.06, fade: 0.2, w: 7, ramp: C, drain: true }, t);
      for (const [g, L, w] of petals) { const k = clamp(u / 0.42), len = L * ease.outExpo(clamp(u / 0.14)), tl = smooth(0.25, 1, k); if (k < 1) ribbon(p, (v) => { const q = lerp(tl, 1, v) * len, wob = noise(q * 0.12 - t * 14, g * 9) * 4 * v; return [4 + Math.cos(g) * q - Math.sin(g) * wob, Y + Math.sin(g) * q + Math.cos(g) * wob - k * 6 * v]; }, (v) => w * Math.pow(Math.sin(Math.PI * clamp(0.1 + v * 0.9)), 0.8) * (1 - k * 0.7), (v, e) => C[clamp(Math.round(7 - Math.abs(e) * 2.2 - v * 2.6 - k * 3), 1, 7)], (v) => 1.2 - k * 0.5 - v * 0.2, 40); }
      if (u < 0.2) { flare(p, 4, Y, 40 * Math.pow(1 - u / 0.2, 1.3), 1 - u / 0.2, C); p.glow(20, Y, 50, C[4], 0.5 * (1 - u / 0.2)); }
      if (u < 0.3) for (const [d, r] of [[0, 20], [0.05, 14]]) { const k = clamp((u - d) / 0.25); if (k > 0 && k < 1) for (let g = 0; g < TAU; g += 0.05) p.dot(6 + d * 260 + Math.cos(g) * r * 0.3 * ease.outCubic(k), Y + Math.sin(g) * r * ease.outCubic(k), C[6], 1 - k); }
    },
  });
}
