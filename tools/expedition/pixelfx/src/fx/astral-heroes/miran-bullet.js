// Miran · Đạn Vỡ Thế: viên đạn ma đạo đóng một ấn lục giác rồi ấn vỡ như kính.
import { meta as M, PALS, stage, perform, fit, cut, spray, shatter, gather, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, rand, TAU, WHITE } from "./_lib.js";
export const meta = M("Miran arcane bullet", "Vệt đạn xoắn găm tới, ấn lục giác hiện trên ngực, nứt rồi vỡ kính.", [152, 112], [84, 90], 1.15, PALS.miranArc, { hit: 0.14, seed: 4 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[3]], haze: C[2] }), Y = -27, H = 0.14, BR = 0.46;
  s.at(H, () => {
    s.lights.add(0, Y, 60, C[4], 0.8, 0.35); s.lights.add(0, Y, 22, WHITE, 0.9, 0.1);
    spray(s, P.SPARK, 16, 0, Y, { a0: 2.3, a1: 4.0, v0: 110, v1: 300, l0: 0.12, l1: 0.35 });
    spray(s, P.VAPOUR, 8, 6, Y, { a0: -0.7, a1: 0.7, v0: 40, v1: 120, l0: 0.3, l1: 0.55, cols: [C[5], C[6]], s0: 2, s1: 4 });
  });
  s.at(BR, () => {
    s.lights.add(0, Y, 74, C[4], 0.85, 0.4); s.lights.add(0, Y, 30, WHITE, 0.8, 0.1);
    shatter(s, 34, 0, Y, { a0: -Math.PI, a1: Math.PI, v0: 60, v1: 220, cols: [C[7], C[6], C[5], C[4]], s0: 2, s1: 6, l0: 0.35, l1: 0.6, g: 0.7, jx: 16, jy: 18 });
    spray(s, P.SPARK, 20, 0, Y, { v0: 120, v1: 330, l0: 0.14, l1: 0.4 });
    spray(s, P.STAR, 8, 0, Y, { v0: 10, v1: 50, l0: 0.25, l1: 0.5, cols: [C[6]], s0: 1, s1: 2.4, jx: 18, jy: 18 });
  });
  const hexPt = (i, r, rot) => [Math.cos(rot + (i * TAU) / 6) * r * 0.82, Y + Math.sin(rot + (i * TAU) / 6) * r];
  const hexa = (p, r, rot, a, c) => { for (let i = 0; i < 6; i++) { const A = hexPt(i, r, rot), Bp = hexPt(i + 1, r, rot); p.line(A[0], A[1], Bp[0], Bp[1], c, a); p.glowLine(A[0], A[1], Bp[0], Bp[1], 4, C[4], 0.25 * a); } };
  const crackLines = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + rand(7, i) * 0.5, pts = [[0, Y]]; let x = 0, y = Y, g = a; for (let k = 0; k < 4; k++) { g += (rand(8, i, k) - 0.5) * 1.1; x += Math.cos(g) * 7 * 0.85; y += Math.sin(g) * 7; pts.push([x, y]); } return pts; });
  return perform(s, meta.duration, {
    front(p, t) {
      if (t < H) { // đạn bay tới, đuôi xoắn đôi
        const k = ease.inQuad(t / H), x = lerp(-78, 0, k);
        for (let d = 0; d < 34; d++) { const a = 1 - d / 34; for (const ph of [0, Math.PI]) p.dot(x - d, Y + Math.sin(d * 0.5 - t * 60 + ph) * (1 + d * 0.12), C[d < 10 ? 6 : 4], a); p.dot(x - d, Y, C[d < 8 ? 7 : 5], a); }
        p.circle(x, Y, 2.4, WHITE); p.glow(x, Y, 18, C[5], 0.8);
      }
      const u = t - H;
      if (u > 0 && t < BR) {
        const g = ease.outBack(clamp(u / 0.12)), a = 1, ch = seg(t, H + 0.12, BR);
        hexa(p, 25 * g, Math.PI / 6 + u * 1.2, a, C[6]); hexa(p, 23.6 * g, Math.PI / 6 + u * 1.2, a, C[4]); p.poly(Array.from({ length: 6 }, (_, i) => hexPt(i, 22 * g, Math.PI / 6 + u * 1.2)), C[2], 0.32); hexa(p, 18 * g, Math.PI / 6 - u * 2, 0.8, C[4]); hexa(p, 9 * g, u * 3, 0.9, C[5]);
        for (let i = 0; i < 6; i++) { const A = hexPt(i, 25 * g, Math.PI / 6 + u * 1.2); sparkle(p, A[0], A[1], 2 + ch * 2, C[6], C[4], 0.4); }
        for (const c of crackLines) for (let i = 1; i < c.length; i++) if (ch * 4.4 > i) p.line(c[i - 1][0], c[i - 1][1], c[i][0], c[i][1], WHITE, 0.5 + ch * 0.5);
        p.glow(0, Y, 24 + 14 * ch, C[4], 0.35 + 0.4 * ch);
        if (u < 0.14) flare(p, 0, Y, 30 * Math.pow(1 - u / 0.14, 1.3), 1 - u / 0.14, C);
      }
      const b = t - BR;
      if (b > 0 && b < 0.3) { const k = b / 0.3; flare(p, 0, Y, 40 * Math.pow(1 - k, 1.4), 1 - k, C); for (let j = 0; j < 160; j++) { const g = (j / 160) * TAU, r = 16 + 30 * ease.outCubic(k); p.dot(Math.cos(g) * r, Y + Math.sin(g) * r, C[6], (1 - k) * 1.1); } if (b < 0.06) hexa(p, 27, Math.PI / 6, 1, WHITE); }
      if (b > 0 && b < 0.24) for (const [dy, L] of [[0, 60], [-9, 34], [9, 34]]) cut(p, { x0: 0, y0: Y, x1: L, y1: Y + dy * 2, t0: BR, grow: 0.06, hold: 0.02, fade: 0.16, w: 3, ramp: C, drain: true }, t);
    },
  });
}
