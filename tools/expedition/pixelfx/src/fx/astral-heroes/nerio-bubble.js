// Nerio · Nốt Bọt: bong bóng lớn chứa một nốt nhạc chạm vào vỡ, ba vòng âm lan, bọt nhỏ bay.
import { meta as M, PALS, stage, perform, fit, spray, shatter, groundRing, note, hoop, P, B, clamp, ease, smooth, seg, sparkle, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Nerio bubble note", "Bong bóng mang nốt nhạc lắc lư tới nơi, vỡ thành vương miện nước và ba vòng âm, bọt nhỏ trôi lên.", [144, 120], [72, 100], 1.25, PALS.nerio, { hit: 0.24, seed: 5 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[3] }), H = 0.24, Y = -28, pops = [];
  for (let i = 0; i < 13; i++) pops.push({ x: s.R.range(-22, 22), y: Y + s.R.range(-12, 14), r: s.R.range(1.5, 4.6), vx: s.R.range(-20, 20), vy: -s.R.range(16, 44), t0: H + s.R.range(0, 0.2), L: s.R.range(0.3, 0.7), w: s.R.range(0, 6) });
  s.at(H, () => { s.lights.add(0, Y, 54, C[4], 0.7, 0.35); shatter(s, 26, 0, Y, { a0: -Math.PI, a1: Math.PI, v0: 70, v1: 200, kind: B.DRIP, cols: [C[6], C[5], C[4]], g: 0.6, jx: 14, jy: 14, l0: 0.4, l1: 0.8 }); spray(s, P.MOTE, 14, 0, Y, { v0: 80, v1: 190, l0: 0.2, l1: 0.45, cols: [C[6], C[5]] }); spray(s, P.STAR, 5, 0, Y, { v0: 4, v1: 20, l0: 0.3, l1: 0.6, cols: [C[7]], s0: 1, s1: 2.5, jx: 18, jy: 14 }); });
  const bubble = (p, x, y, r, a, full) => { for (let g = 0; g < TAU; g += 0.5 / r) { const w = r > 8 ? Math.sin(g * 3 + s.t * 18) * 0.7 : 0; p.dot(x + Math.cos(g) * (r + w), y + Math.sin(g) * (r - w), g > 2.4 && g < 5 ? C[6] : C[4], a); } if (full) p.disc(x, y, r - 1, C[4], (d) => 0.06 + 0.22 * d * d); if (r > 2) { p.dot(x - r * 0.45, y - r * 0.5, WHITE, a); if (r > 5) { p.line(x - r * 0.6, y - r * 0.3, x - r * 0.35, y - r * 0.62, C[7], a); p.dot(x + r * 0.4, y + r * 0.5, C[6], a); } } };
  return perform(s, meta.duration, {
    back(p, t) { const u = t - H; if (u > 0) for (const [d, r] of [[0, 34], [0.1, 44], [0.2, 54]]) { const k = (u - d) / 0.4; if (k > 0 && k < 1) hoop(p, 0, Y, r * ease.outCubic(k), r * 0.8 * ease.outCubic(k), 1 - k, C, { thick: 1.6 - k }); } if (u > 0 && u < 0.5) groundRing(p, "back", 34 * ease.outCubic(u / 0.5), 3, 1 - u / 0.5, C); },
    front(p, t) {
      if (t < H) { const k = t / H, x = lerp(-56, 0, ease.outSine(k)), y = Y - Math.sin(k * 5) * 6; bubble(p, x, y, lerp(6, 14, k), 1.2, true); note(p, x - 3, y - 4, C[7], 1); p.glow(x, y, 24, C[4], 0.4); }
      const u = t - H; if (u <= 0) return;
      if (u < 0.1) { const k = u / 0.1; for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU; p.line(Math.cos(g) * (12 + 8 * k), Y + Math.sin(g) * (12 + 8 * k), Math.cos(g) * (18 + 14 * k), Y + Math.sin(g) * (18 + 14 * k), WHITE, 1 - k * 0.5); } p.glow(0, Y, 36, C[6], 0.7 * (1 - k)); }
      for (let i = 0; i < 9; i++) { const g = -2.7 + i * 0.29, k = u / 0.4; if (k < 1) { const L = 22 * Math.sin(Math.PI * Math.pow(k, 0.6)), r0 = 8 + 14 * k; p.beam(Math.cos(g) * r0, Y + 8 + Math.sin(g) * r0, Math.cos(g) * (r0 + L), Y + 8 + Math.sin(g) * (r0 + L), 2.6 * (1 - k) + 0.6, (v) => C[v > 0.8 ? 7 : 5 - (i % 2)], 1); } }
      const ny = Y - 8 - 34 * ease.outCubic(clamp(u / 0.8)); if (u < 0.85) { note(p, -3 + Math.sin(u * 9) * 5, ny, C[6], 1, 1 - smooth(0.5, 0.85, u)); p.glow(0, ny + 3, 14, C[4], 0.4 * (1 - u / 0.85)); }
      for (const b of pops) { const k = (t - b.t0) / b.L; if (k > 0 && k < 1) bubble(p, b.x + b.vx * k * b.L + Math.sin(k * 8 + b.w) * 2, b.y + b.vy * k * b.L, b.r, 1.1 - k * 0.4); else if (k >= 1 && k < 1.15) sparkle(p, b.x + b.vx * b.L, b.y + b.vy * b.L, b.r * 0.8, C[6], C[4], 0.3); }
    },
  });
}
