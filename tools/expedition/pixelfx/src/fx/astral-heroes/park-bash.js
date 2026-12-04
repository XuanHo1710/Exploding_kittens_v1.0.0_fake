// Park · Nện Khiên: mặt khiên nung đỏ in vào không khí, sóng dội hình nón, than văng.
import { meta as M, PALS, stage, perform, fit, spray, shatter, gather, groundRing, makeCracks, drawCracks, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Park shield bash", "Dấu khiên nung đỏ dội ra phía trước ba lớp, đất nứt, than và vảy sắt văng.", [160, 120], [66, 98], 1.15, PALS.park, { hit: 0.14, seed: 7 });
export function create(o) {
  const C = fit(o.palette, 8), I = fit(PALS.iron, 7), s = stage(o, { sparks: [C[7], C[6], C[4], C[3]] }), H = 0.14, Y = -27, cr = makeCracks(s.R, 6, 58, { a0: -0.7, a1: 0.7 });
  const shield = (p, x, k, a, c, w = 1) => { // khiên tháp nhìn nghiêng
    const hh = 27 * k, ww = 15 * k, pts = [[0, -hh], [ww, -hh * 0.72], [ww, hh * 0.35], [0, hh], [-ww * 0.55, hh * 0.35], [-ww * 0.55, -hh * 0.72]];
    for (let i = 0; i < 6; i++) { const A = pts[i], D = pts[(i + 1) % 6]; for (let q = 0; q < w; q++) p.line(x + A[0] - q, Y + A[1], x + D[0] - q, Y + D[1], c, a); p.glowLine(x + A[0], Y + A[1], x + D[0], Y + D[1], 5, C[3], 0.2 * a); }
    p.line(x, Y - hh * 0.8, x, Y + hh * 0.8, c, a * 0.7); p.line(x - ww * 0.5, Y - 2, x + ww * 0.9, Y - 4, c, a * 0.7);
  };
  s.every(0, H, 60, () => gather(s, -18, Y, { d0: 16, d1: 36, T0: 0.07, T1: 0.12, cols: [C[4], C[5]], a0: 1.8, a1: 4.5 }));
  s.at(H, () => {
    s.lights.add(4, Y, 64, C[4], 0.85, 0.4); s.lights.add(4, Y, 28, WHITE, 0.9, 0.1);
    spray(s, P.SPARK, 24, 6, Y, { a0: -1.1, a1: 1.1, v0: 140, v1: 400, l0: 0.18, l1: 0.5 });
    shatter(s, 9, 6, -2, { a0: -1.5, a1: -0.2, v0: 90, v1: 240, kind: B.CHUNK, cols: [I[3]], ramp: I, s0: 2, s1: 3.6, l0: 0.6, l1: 0.95 });
    spray(s, P.SMOKE, 9, 4, -4, { a0: -0.7, a1: 0.1, v0: 50, v1: 150, l0: 0.5, l1: 0.9, cols: [C[2]], s0: 4, s1: 7 });
    spray(s, P.EMBER, 16, 10, Y, { a0: -1.2, a1: 0.6, v0: 40, v1: 150, l0: 0.5, l1: 0.95, cols: [C[5]], s0: 1, s1: 2 });
  });
  return perform(s, meta.duration, {
    back(p, t) { const u = t - H; if (u > 0) { drawCracks(p, cr, u * 420, C, 1 - smooth(0.05, 0.6, u), 1 - smooth(0.55, 0.95, u)); if (u < 0.4) groundRing(p, "back", 50 * ease.outCubic(u / 0.4), 6 * (1 - u / 0.4) + 1, 1 - u / 0.4, C, { x: 10 }); } },
    front(p, t) {
      if (t < H) { const k = t / H; shield(p, lerp(-44, -8, k * k), 0.95, 0.5 + 0.5 * k, I[4 + Math.round(k * 2)], 2); p.glow(-10, Y, 24 * k, C[4], 0.4 * k); }
      const u = t - H; if (u <= 0) return;
      for (const [d, v, c] of [[0, 1, 7], [0.05, 0.85, 5], [0.11, 0.7, 4]]) { const k = (u - d) / 0.34; if (k > 0 && k < 1) shield(p, -6 + 62 * ease.outCubic(k), 0.95 + 0.4 * k, (1 - k) * 1.2 * v, C[Math.max(2, c - Math.round(k * 2))], 3 - Math.round(k * 2)); }
      if (u < 0.36) for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) { const k = u / 0.36, g = sg * (0.28 + i * 0.16), r0 = 14 + 40 * ease.outCubic(k), r1 = r0 + 20 * (1 - k); p.line(Math.cos(g) * r0, Y + Math.sin(g) * r0, Math.cos(g) * r1, Y + Math.sin(g) * r1, C[6 - i], 1 - k); }
      if (u < 0.16) { flare(p, 6, Y, 34 * Math.pow(1 - u / 0.16, 1.3), 1 - u / 0.16, C); p.circle(6, Y, 8 * (1 - u / 0.16), WHITE); }
      if (u < 0.4) groundRing(p, "front", 50 * ease.outCubic(u / 0.4), 6 * (1 - u / 0.4) + 1, 1 - u / 0.4, C, { x: 10, hot: u < 0.08 });
    },
  });
}
