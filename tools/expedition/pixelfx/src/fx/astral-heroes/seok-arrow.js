// Se Ok · Tên Băng: mũi tên xé tới, ghim lại rồi nở một bông băng sáu cánh.
import { meta as M, PALS, stage, perform, fit, cut, flake, spray, shatter, gather, crystal, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Se Ok frost arrow", "Vệt tên lạnh găm ngang, thân tên rung, bông băng sáu cánh nở rồi vỡ vụn.", [160, 112], [92, 90], 1.15, PALS.seok, { hit: 0.1, seed: 4 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[3] }), H = 0.1, Y = -28, BR = 0.5;
  s.at(H, () => { s.lights.add(0, Y, 52, C[4], 0.8, 0.35); s.lights.add(0, Y, 20, WHITE, 0.8, 0.08); spray(s, P.SPARK, 12, 0, Y, { a0: 2.2, a1: 4.1, v0: 90, v1: 260, l0: 0.14, l1: 0.35 }); spray(s, P.VAPOUR, 7, 8, Y, { a0: -0.6, a1: 0.6, v0: 50, v1: 140, l0: 0.3, l1: 0.6, cols: [C[6], C[5]], s0: 2, s1: 4 }); });
  s.at(BR, () => { s.lights.add(0, Y, 50, C[5], 0.6, 0.3); shatter(s, 22, 0, Y, { a0: -Math.PI, a1: Math.PI, v0: 50, v1: 180, cols: [C[7], C[6], C[5]], s0: 1.5, s1: 4, jx: 12, jy: 12, l0: 0.35, l1: 0.6 }); spray(s, P.FLAKE, 16, 0, Y, { v0: 15, v1: 80, l0: 0.4, l1: 0.62, cols: [C[7], C[6]], s0: 0.6, s1: 1.8 }); });
  return perform(s, meta.duration, {
    front(p, t) {
      const x = t < H ? lerp(-92, 4, ease.inQuad(t / H)) : 4, u = t - H, rot = u > 0 ? Math.sin(u * 60) * 0.09 * Math.exp(-u * 9) : 0, a = 1 - smooth(BR - 0.04, BR + 0.06, t);
      cut(p, { x0: -90, y0: Y, x1: 34, y1: Y, t0: 0.02, grow: 0.08, hold: 0.04, fade: 0.2, w: 3.4, ramp: C, drain: true }, t);
      if (a > 0) { const c = Math.cos(rot), sn = Math.sin(rot); for (let d = 0; d < 34; d += 0.5) { const px = x - d * c, py = Y - d * sn * (d / 10); p.dot(px, py, d < 5 ? C[7] : d < 26 ? C[5] : C[4], a); if (d > 26) { p.dot(px, py - (d - 25) * 0.4, C[6], a); p.dot(px, py + (d - 25) * 0.4, C[6], a); } if (d < 6) { p.dot(px, py - (6 - Math.abs(d - 4)) * 0.35, C[6], a); p.dot(px, py + (6 - Math.abs(d - 4)) * 0.35, C[5], a); } } p.glow(x, Y, 16, C[4], 0.35 * a); }
      if (u > 0.02) { const g = ease.outBack(clamp((u - 0.02) / 0.16), 1.6), fa = 1 - smooth(BR - H, BR - H + 0.12, u); flake(p, 2, Y, 27 * g, 0.26 + u * 0.4, C, fa * 1.1); flake(p, 2, Y, 13 * g, 0.79 - u * 0.7, C, fa); }
      if (u > 0 && u < 0.14) flare(p, 2, Y, 30 * Math.pow(1 - u / 0.14, 1.3), 1 - u / 0.14, C);
      const b = t - BR; if (b > 0 && b < 0.22) { const r = 20 + 26 * ease.outCubic(b / 0.22); for (let g = 0; g < TAU; g += 0.04) p.dot(2 + Math.cos(g) * r, Y + Math.sin(g) * r, C[6], 1 - b / 0.22); }
    },
  });
}
