// Corvin · Khắc Dấu Đêm: ba vuốt cào, rồi ấn mắt quạ mở ra trên con mồi, cháy tím.
import { meta as M, PALS, stage, perform, fit, cut, hoop, spray, shatter, gather, Flutter, ribbon, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Corvin night mark", "Ba vệt vuốt cào chéo, mắt quạ mở trong vòng ấn, con ngươi co lại rồi cháy tan.", [152, 136], [76, 110], 1.45, PALS.corvin, { hit: 0.1, seed: 4 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[6], C[5], C[4], C[3]], haze: C[2] }), fe = new Flutter(s, [C[1], C[2], C[3]], "feather"), Y = -34, H = 0.1, EY = 0.32, OUT = 0.98;
  s.at(H, () => { s.lights.add(0, Y, 54, C[4], 0.6, 0.3); spray(s, P.SPARK, 14, 8, Y + 8, { a0: -0.3, a1: 1.4, v0: 110, v1: 300, l0: 0.14, l1: 0.36 }); spray(s, P.DUST, 9, 0, Y, { v0: 10, v1: 80, l0: 0.35, l1: 0.65, cols: [C[1], C[0], C[2]], s0: 3, s1: 5, jx: 16, jy: 16 }); });
  s.every(0.2, EY + 0.06, 120, () => gather(s, 0, Y, { d0: 26, d1: 50, T0: 0.1, T1: 0.18, cols: [C[5], C[4], C[6]] }));
  s.at(EY + 0.04, () => { s.lights.add(0, Y, 70, C[4], 0.7, 0.45); for (let i = 0; i < 12; i++) { const g = s.R.range(0, TAU); fe.add(Math.cos(g) * 26, Y + Math.sin(g) * 26, Math.cos(g) * 60, Math.sin(g) * 60 - 20, s.R.range(0.5, 0.9), { g: 50, swirl: 4, size: s.R.range(0.7, 1.2) }); } });
  s.every(EY, OUT + 0.1, 60, () => { const g = s.R.range(0, TAU); s.ps.spawn(P.EMBER, Math.cos(g) * 30, Y + Math.sin(g) * 30, 0, -s.R.range(20, 60), s.R.range(0.3, 0.6), C[5], 1); });
  return perform(s, meta.duration, {
    back(p, t) { const u = t - EY; if (u > 0) { const a = clamp(u * 8) * (1 - smooth(OUT - EY, OUT - EY + 0.22, u)); p.disc(0, Y, 36, C[0], (d) => 0.6 * a * (1 - d * d)); hoop(p, 0, Y, 33 + Math.sin(t * 6), 33 + Math.sin(t * 6), a, C, { thick: 2 }); for (let i = 0; i < 16; i++) { const g = (i / 16) * TAU + t * 0.9, L = i % 4 === 0 ? 9 : 4; p.line(Math.cos(g) * 35, Y + Math.sin(g) * 35, Math.cos(g) * (35 + L), Y + Math.sin(g) * (35 + L), C[i % 4 === 0 ? 6 : 4], a); } } },
    front(p, t) {
      for (const [dx, d, b] of [[-15, 0, 4], [0, 0.035, 5], [15, 0.07, 4]]) cut(p, { x0: -26 + dx, y0: Y - 34, x1: 22 + dx, y1: Y + 30, t0: H - 0.06 + d, grow: 0.05, hold: 0.08, fade: 0.3, w: 6.5, ramp: C, bend: b }, t);
      const u = t - EY; if (u <= 0) return; const a = 1.2 * (1 - smooth(OUT - EY, OUT - EY + 0.2, u)), open = ease.outBack(clamp(u / 0.14), 1.3) * (1 - 0.0), blink = u > 0.4 && u < 0.5 ? 0.15 + 0.85 * Math.abs((u - 0.45) / 0.05) : 1, hy = 13 * open * blink * (1 - smooth(OUT - EY - 0.02, OUT - EY + 0.14, u));
      p.shade(-28, Y - 16, 28, Y + 16, (x, y, out) => { const k = Math.abs(x) / 27, lim = hy * Math.pow(Math.max(0, 1 - k * k), 0.9), d = Math.abs(y - Y); if (k > 1 || d > lim) return; const r = Math.hypot(x, (y - Y) * 1.0), pw = lerp(6, 1.8, smooth(0.16, 0.36, u)); if (lim - d < 1.2) out.c = C[7]; else if (Math.hypot(x / pw, d / 12) < 1) out.c = C[0]; else if (r < 11) out.c = C[clamp(Math.round(6.4 - r * 0.28 + noise(Math.atan2(y - Y, x) * 7, 3) * 0.8), 3, 7)]; else out.c = C[r > 17 ? 1 : 2]; out.a = a; if (r < 11 && out.c !== C[0]) { out.k = 0.35; out.l = C[4]; } });
      for (const sx of [-1, 1]) ribbon(p, (k) => [sx * (26 + 13 * k), Y + 1 - 7 * k * k], (k) => 3.4 * (1 - k), () => C[6], () => a, 20);
      ribbon(p, (k) => [lerp(-4, -10, k), Y + hy + 24 * k], (k) => 3.6 * (1 - k), (k, v) => C[v < 0 ? 6 : 4], () => a * clamp(u * 5), 24);
      if (u < 0.18) flare(p, 0, Y, 42 * Math.pow(1 - u / 0.18, 1.3), 1 - u / 0.18, C); p.glow(0, Y, 34, C[4], 0.3 * Math.max(0, a));
    },
  });
}
