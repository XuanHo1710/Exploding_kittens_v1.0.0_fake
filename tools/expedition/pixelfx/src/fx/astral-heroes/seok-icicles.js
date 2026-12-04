// Se Ok · Ba Mũi Nhũ Băng: kính ngắm khoá vào, ba nhũ băng xuyên ba góc, nứt rồi nổ.
import { meta as M, PALS, stage, perform, fit, cut, spray, shatter, gather, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Se Ok triple icicle", "Vòng ngắm khép lại, ba nhũ băng xuyên từ ba góc, kẹt trong người rồi nổ tung thành sao băng vụn.", [176, 136], [96, 110], 1.35, PALS.seok, { hit: 0.22, seed: 9 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[3] }), H = 0.22, Y = -30, BR = 0.66, A = [[-0.42, 0], [0.12, 0.09], [0.55, 0.18]];
  A.forEach(([g, d]) => s.at(H + d, () => { const x = Math.cos(g) * 4, y = Y + Math.sin(g) * 4; s.lights.add(x, y, 42, C[4], 0.6, 0.25); spray(s, P.SPARK, 8, x, y, { a0: g + Math.PI - 0.8, a1: g + Math.PI + 0.8, v0: 90, v1: 260, l0: 0.12, l1: 0.32 }); spray(s, P.VAPOUR, 4, x, y, { a0: g - 0.5, a1: g + 0.5, v0: 40, v1: 110, l0: 0.3, l1: 0.5, cols: [C[6]], s0: 2, s1: 3.5 }); }));
  s.at(BR, () => { s.lights.add(0, Y, 80, C[4], 0.85, 0.4); s.lights.add(0, Y, 32, WHITE, 0.9, 0.1); shatter(s, 46, 0, Y, { a0: -Math.PI, a1: Math.PI, v0: 70, v1: 290, cols: [C[7], C[6], C[5], C[4]], s0: 2, s1: 5.5, jx: 22, jy: 14, l0: 0.4, l1: 0.65 }); spray(s, P.FLAKE, 20, 0, Y, { v0: 20, v1: 110, l0: 0.4, l1: 0.65, cols: [C[7], C[6]], s0: 0.6, s1: 2 }); spray(s, P.VAPOUR, 10, 0, Y, { v0: 20, v1: 90, l0: 0.35, l1: 0.6, cols: [C[6], C[5]], s0: 3, s1: 6 }); });
  const shaft = (p, g, d, t) => {
    const u = t - H - d + 0.05; if (u < 0) return; const k = ease.outExpo(clamp(u / 0.09)), a = 1 - smooth(BR - 0.02, BR + 0.03, t); if (a <= 0) return;
    const c = Math.cos(g), sn = Math.sin(g), head = lerp(-100, 26, k), jit = t > BR - 0.16 ? Math.sin(t * 190 + d * 30) * 0.7 : 0;
    for (let q = 0; q < 62; q += 0.5) { const w = q < 12 ? q * 0.34 : 4.1 * (1 - (q - 12) / 60), dd = head - q; for (let v = -w; v <= w; v += 0.5) { const e = v / (w || 1), col = Math.abs(e) > 0.85 ? C[2] : e < -0.3 ? C[7] : e < 0.1 ? C[6] : e < 0.5 ? C[4] : C[3]; p.dot(c * dd - sn * v + jit, Y + sn * dd + c * v, q > 48 ? C[4] : col, a * (q > 44 ? 1 - (q - 44) / 18 : 1.2)); } }
    if (u < 0.25) p.glowLine(-60 * c, Y - 60 * sn, head * c, Y + head * sn, 12, C[4], 0.5 * (1 - u / 0.25));
    if (t > BR - 0.2) { const r = seg(t, BR - 0.2, BR); for (let q = 0; q < 4; q++) { const dd = -20 + q * 12; p.line(c * dd, Y + sn * dd - 3, c * (dd + 4 * r), Y + sn * (dd + 4 * r) + 3, WHITE, r); } }
  };
  return perform(s, meta.duration, {
    front(p, t) {
      const lock = clamp(t / (H - 0.02)), al = t < H + 0.1 ? 1 - seg(t, H, H + 0.1) : 0;
      if (al > 0) { const r = lerp(46, 15, ease.outCubic(lock)); for (let i = 0; i < 4; i++) { const g0 = (i * TAU) / 4 + 0.35 + (1 - lock) * 1.6; for (let g = 0; g < 0.9; g += 0.02) { p.dot(Math.cos(g0 + g) * r, Y + Math.sin(g0 + g) * r, C[6], al * lock * 1.2); p.dot(Math.cos(g0 + g) * (r - 1), Y + Math.sin(g0 + g) * (r - 1), C[4], al * lock); } } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.line(dx * (r - 6), Y + dy * (r - 6), dx * (r + 7), Y + dy * (r + 7), C[6], al * lock); p.dot(0, Y, WHITE, al); p.glow(0, Y, r, C[4], 0.3 * lock); }
      for (const [g, d] of A) { cut(p, { x0: -84 * Math.cos(g), y0: Y - 84 * Math.sin(g), x1: 50 * Math.cos(g), y1: Y + 50 * Math.sin(g), t0: H + d - 0.04, grow: 0.06, hold: 0.02, fade: 0.16, w: 3, ramp: C, drain: true }, t); shaft(p, g, d, t); const u = t - H - d; if (u > 0 && u < 0.12) flare(p, 0, Y, 22 * (1 - u / 0.12), 1 - u / 0.12, C); }
      const b = t - BR; if (b > 0 && b < 0.3) { const k = b / 0.3; flare(p, 0, Y, 50 * Math.pow(1 - k, 1.4), 1 - k, C); if (b < 0.06) p.circle(0, Y, 12 - b * 160, WHITE); for (let g = 0; g < TAU; g += 0.025) { const r = 14 + 46 * ease.outCubic(k); p.dot(Math.cos(g) * r, Y + Math.sin(g) * r * 0.85, C[k < 0.4 ? 7 : 5], (1 - k) * 1.1); } }
    },
  });
}
