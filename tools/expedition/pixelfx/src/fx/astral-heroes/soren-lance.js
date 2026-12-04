// Soren · Băng Thương Điểm Huyệt: sáu mảnh băng hội tụ thành thương, đâm xuyên, đóng băng rồi vỡ.
import { meta as M, PALS, stage, perform, fit, cut, crystal, spikes, spray, shatter, gather, groundRing, hoop, flake, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Soren frost lance", "Sáu mảnh băng hội tụ thành ngọn thương, xuyên thẳng qua, băng mọc ngang thân rồi vỡ vụn.", [216, 124], [108, 100], 1.45, PALS.soren, { hit: 0.34, seed: 9 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[1] }), H = 0.34, Y = -30, BR = 0.82;
  s.every(0, 0.22, 90, () => gather(s, -74, Y, { d0: 18, d1: 40, T0: 0.1, T1: 0.18, cols: [C[6], C[7], C[5]] }));
  s.at(H, () => { s.lights.add(0, Y, 70, C[4], 0.8, 0.35); s.lights.add(0, Y, 26, WHITE, 0.8, 0.08); spray(s, P.SPARK, 26, 4, Y, { a0: -0.5, a1: 0.5, v0: 180, v1: 460, l0: 0.15, l1: 0.4 }); shatter(s, 12, 10, Y, { a0: -0.9, a1: 0.7, v0: 100, v1: 280, cols: [C[5], C[6], C[7]], s0: 1.4, s1: 2.8 }); spray(s, P.VAPOUR, 6, 6, Y, { a0: -0.8, a1: 0.8, v0: 30, v1: 100, l0: 0.35, l1: 0.6, cols: [C[5]], s0: 3, s1: 5 }); });
  s.at(BR, () => { s.lights.add(4, Y, 60, C[5], 0.7, 0.3); shatter(s, 34, 4, Y, { a0: -Math.PI, a1: 0.6, v0: 70, v1: 260, cols: [C[5], C[6], C[7]], s0: 1.4, s1: 3.6, jx: 22, jy: 14 }); spray(s, P.MOTE, 22, 4, Y, { v0: 40, v1: 170, l0: 0.25, l1: 0.6, cols: [C[6], C[7]] }); });
  const thorns = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * TAU + s.R.range(-0.15, 0.15), L: s.R.range(17, 38), w: s.R.range(5, 9), d: s.R.range(0, 0.07) }));
  const spear = (p, x, L, a) => { for (let q = 0; q < L; q += 0.6) { const v = q / L, hw = v < 0.2 ? v * 16 : v < 0.72 ? 2.1 : 2.1 + 5.2 * Math.sin(Math.PI * (v - 0.72) / 0.28) * 0.9; if (v > 0.97) continue; for (let e = -hw; e <= hw; e += 0.5) p.dot(x - L + q, Y + e, Math.abs(e) < 0.5 ? C[7] : e < 0 ? C[6] : e > hw - 1 ? C[3] : C[4], a); } };
  return perform(s, meta.duration, {
    back(p, t) { const u = t - H; if (u > 0 && u < 0.4) for (const [d, x] of [[0, 6], [0.05, 30], [0.1, 54]]) { const k = (u - d) / 0.26; if (k > 0 && k < 1) hoop(p, x, Y, 7 * ease.outCubic(k), (25 - x * 0.2) * ease.outCubic(k), 1 - k, C, { thick: 1.6 }); } if (u > 0) { const a = 1.1 - smooth(BR - H, BR - H + 0.1, u); if (a > 0) for (const q of thorns) if (Math.sin(q.a) < 0) thorn(p, q, u, a, true); } },
    front(p, t) {
      if (t < 0.24) { const k = t / 0.24; for (let i = 0; i < 6; i++) { const g = (i / 6) * TAU + k * 2.4, r = 34 * (1 - ease.inCubic(k)); const x = -74 + Math.cos(g) * r, y = Y + Math.sin(g) * r * 0.8; p.tri(x - 4, y + 2, x + 4, y + 2, x + Math.cos(g) * 6, y - 8, C[i % 2 ? 5 : 6]); p.glow(x, y, 9, C[4], 0.4); } }
      const form = clamp((t - 0.12) / 0.12); if (form > 0 && t < H + 0.42) { const dash = ease.inCubic(seg(t, 0.25, H)), x = lerp(-40, 70, dash); spear(p, x - (t < 0.25 ? 4 * seg(t, 0.16, 0.25) : 0), 78 * form, 1.2 - smooth(H + 0.22, H + 0.42, t) * 1.2); if (t < 0.28) sparkle(p, -40, Y, 9 * form, C[7], C[5], 0.8); }
      cut(p, { x0: -104, y0: Y, x1: 104, y1: Y, t0: H - 0.04, grow: 0.05, hold: 0.06, fade: 0.22, w: 7, ramp: C, drain: true }, t);
      const u = t - H; if (u > 0) { const a = 1.1 - smooth(BR - H, BR - H + 0.1, u); if (a > 0) for (const q of thorns) if (Math.sin(q.a) >= 0) thorn(p, q, u, a, false); if (u < 0.2) flare(p, 2, Y, 50 * Math.pow(1 - u / 0.2, 1.3), 1 - u / 0.2, C); const b = t - BR; if (b > 0 && b < 0.14) flare(p, 4, Y, 40 * (1 - b / 0.14), 1 - b / 0.14, C); }
    },
  });
  function thorn(p, q, u, a, dim) { const g = ease.outBack(clamp((u - q.d) / 0.11), 1.8), L = q.L * g; if (L < 2) return; const c = Math.cos(q.a), n = Math.sin(q.a) * 0.85, x0 = 4, y0 = Y; for (let d = 0; d < L; d += 0.6) { const w = (q.w / 2) * (1 - d / L); for (let e = -w; e <= w; e += 0.6) p.dot(x0 + c * d - n * e, y0 + n * d + c * e, e < -w * 0.3 ? C[dim ? 5 : 7] : e < w * 0.4 ? C[dim ? 3 : 5] : C[dim ? 2 : 3], a); } }
}
