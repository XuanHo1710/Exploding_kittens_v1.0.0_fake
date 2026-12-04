// Se Ok · Mũi Tên Độ Không (tuyệt kỹ): mọi thứ đứng hình, một vạch trắng xuyên màn, bông tuyết khổng lồ nở rồi vỡ.
import { meta as M, PALS, stage, perform, fit, cut, flake, spikes, spray, shatter, gather, groundRing, makeCracks, drawCracks, pool, crystal, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Se Ok absolute zero arrow", "Ba vòng ngắm khép, tuyết treo đứng giữa không trung, vạch tên trắng xuyên cả khung, bông tuyết khổng lồ nở và vỡ.", [320, 200], [172, 164], 2.35, PALS.seok, { hit: 0.62, seed: 7, tags: ["ultimate"] });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[3] }), H = 0.62, BR = 1.36, Y = -52;
  const still = Array.from({ length: 70 }, () => ({ x: s.R.range(-150, 130), y: s.R.range(-150, 0), r: s.R.range(0.5, 2), v: s.R.range(10, 40) }));
  const ice = Array.from({ length: 17 }, (_, i) => { const d = (i - 8) * 12 + s.R.range(-3, 3); return { x: d, h: s.R.range(14, 50) * (1 - Math.abs(d) / 150), w: s.R.range(7, 13), lean: d * 0.12, t0: H + 0.03 + Math.abs(d) * 0.0016, back: i % 2 === 0, ph: s.R.next() }; });
  const cr = makeCracks(s.R, 10, 120);
  s.every(0.1, H - 0.08, 100, () => gather(s, 0, Y, { d0: 40, d1: 100, T0: 0.16, T1: 0.28, cols: [C[6], C[5], C[4]] }));
  s.at(H, () => { s.lights.add(0, Y, 150, C[4], 0.9, 0.6); s.lights.add(0, Y, 60, WHITE, 0.95, 0.14); spray(s, P.SPARK, 34, 0, Y, { a0: -1.2, a1: 1.2, v0: 160, v1: 460, l0: 0.2, l1: 0.6 }); for (let i = 0; i < 18; i++) s.ps.spawn(P.VAPOUR, s.R.range(-20, 20), Y + s.R.range(-12, 12), s.R.range(40, 280), s.R.range(-30, 30), s.R.range(0.4, 0.9), C[6], s.R.range(4, 8)); });
  s.at(BR, () => { s.lights.add(0, Y, 160, C[4], 0.85, 0.6); s.lights.add(0, Y, 60, WHITE, 0.8, 0.12); shatter(s, 90, 0, Y, { a0: -Math.PI, a1: Math.PI, v0: 80, v1: 380, cols: [C[7], C[6], C[5], C[4]], s0: 2, s1: 7, jx: 50, jy: 46, l0: 0.5, l1: 0.9, g: 0.6 }); for (const q of ice) shatter(s, 4, q.x, -q.h * 0.5, { v0: 50, v1: 200, cols: [C[7], C[5]], s0: 1.5, s1: 4, l0: 0.4, l1: 0.8 }); spray(s, P.FLAKE, 50, 0, Y, { v0: 30, v1: 220, l0: 0.5, l1: 0.95, cols: [C[7], C[6]], s0: 0.6, s1: 2, jx: 30, jy: 30 }); spray(s, P.VAPOUR, 20, 0, -6, { a0: -0.3, a1: 0.3, v0: 60, v1: 240, l0: 0.5, l1: 0.9, cols: [C[6], C[5]], s0: 4, s1: 8 }); spray(s, P.VAPOUR, 20, 0, -6, { a0: 2.84, a1: 3.44, v0: 60, v1: 240, l0: 0.5, l1: 0.9, cols: [C[6], C[5]], s0: 4, s1: 8 }); });
  return perform(s, meta.duration, { hold: 12,
    back(p, t) {
      const on = clamp(t * 4) * (1 - smooth(BR, BR + 0.5, t));
      pool(p, 0, 0, 130, C[3], 0.3 * on);
      if (t > H) { drawCracks(p, cr, (t - H) * 560, C, 0.55, 1 - smooth(BR, BR + 0.5, t)); for (const [T, r] of [[H, 110], [BR, 148]]) { const u = (t - T) / 0.5; if (u > 0 && u < 1) groundRing(p, "back", r * ease.outCubic(u), 9 * (1 - u) + 1, 1 - u, C, { hot: u < 0.2 }); } }
      if (t < BR) { const g = ease.outBack(clamp((t - H - 0.04) / 0.3), 1.2); if (t > H) { flake(p, 0, Y, 78 * g, 0.26 + (t - H) * 0.1, C, 1); flake(p, 0, Y, 78 * g, 0.26 + 0.02 + (t - H) * 0.1, C.slice(0, 6), 0.8); flake(p, 0, Y, 44 * g, 0.78 - (t - H) * 0.25, C, 0.9); } spikes(p, ice, t, C, { back: true }); }
    },
    front(p, t) {
      // tuyết treo: rơi chậm rồi đứng hẳn cho tới lúc vỡ
      const frozen = smooth(0.1, 0.42, t), a = clamp(t * 5) * (1 - smooth(BR - 0.02, BR + 0.16, t));
      if (a > 0) for (const f of still) { const y = f.y + f.v * Math.min(t, 0.1 + 0.16 * (1 - Math.exp(-t * 6))), b = t > BR ? (t - BR) * 220 : 0, dx = f.x, dy = y - Y, l = Math.hypot(dx, dy) || 1; p.dot(f.x + (dx / l) * b, y + (dy / l) * b, C[f.r > 1.3 ? 7 : 5], a); if (f.r > 1.2 && frozen > 0.6) { p.dot(f.x + 1, y, C[5], a); p.dot(f.x - 1, y, C[5], a); p.dot(f.x, y + 1, C[5], a); p.dot(f.x, y - 1, C[5], a); } }
      const al = t < H ? 1 : 1 - seg(t, H, H + 0.12);
      if (al > 0) [[92, 0.1, 1], [66, 0.2, -1], [42, 0.3, 1]].forEach(([r0, d, dir], i) => { const k = ease.outCubic(seg(t, d - 0.1, d + 0.22)); if (k <= 0) return; const r = lerp(r0, 13 + i * 2, ease.inQuad(seg(t, 0.36, H - 0.02))) * (1.3 - 0.3 * k); for (let g = 0; g < TAU; g += 0.5 / r) { const q = ((g * 6) / TAU + dir * t * 0.9) % 1; if (Math.abs(q) < 0.72) p.dot(Math.cos(g) * r, Y + Math.sin(g) * r, C[6 - i], al * k); } for (let j = 0; j < 4; j++) { const g = (j * TAU) / 4 + dir * t * 1.2; p.line(Math.cos(g) * (r - 5), Y + Math.sin(g) * (r - 5), Math.cos(g) * (r + 5), Y + Math.sin(g) * (r + 5), C[7], al * k); } });
      if (t < H) { p.line(-172, Y - 6, 0, Y, C[6], (u) => u * 0.6 * seg(t, 0.3, H)); sparkle(p, 0, Y, 2 + 8 * seg(t, 0.2, H), C[7], C[5], 0.7); }
      cut(p, { x0: -170, y0: Y - 7, x1: 146, y1: Y + 6, t0: H - 0.03, grow: 0.06, hold: 0.16, fade: 0.4, w: 9, ramp: C, drain: true }, t);
      if (t > H && t < H + 0.5) for (const dy of [-9, 9, -17, 17]) cut(p, { x0: -140 + Math.abs(dy) * 3, y0: Y + dy * 0.9 - 6, x1: 140 - Math.abs(dy) * 2, y1: Y + dy + 6, t0: H + Math.abs(dy) * 0.002, grow: 0.08, hold: 0.04, fade: 0.2, w: 1.6, ramp: C, drain: true }, t);
      if (t > H && t < H + 0.26) { const k = (t - H) / 0.26; flare(p, 0, Y, 100 * Math.pow(1 - k, 1.3), 1 - k, C); if (k < 0.25) p.circle(0, Y, 14 * (1 - k * 3), WHITE); }
      if (t < BR) { spikes(p, ice, t, C, { back: false }); if (t > BR - 0.3) { const k = seg(t, BR - 0.3, BR); for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU; p.line(Math.cos(g) * 10, Y + Math.sin(g) * 10, Math.cos(g + 0.15) * (10 + 66 * k), Y + Math.sin(g + 0.15) * (10 + 66 * k), WHITE, 0.6 * k); } } }
      for (const [T, r] of [[H, 110], [BR, 148]]) { const u = (t - T) / 0.5; if (u > 0 && u < 1) groundRing(p, "front", r * ease.outCubic(u), 9 * (1 - u) + 1, 1 - u, C, { hot: u < 0.2 }); }
      const b = t - BR; if (b > 0 && b < 0.22) flare(p, 0, Y, 88 * Math.pow(1 - b / 0.22, 1.4), 1 - b / 0.22, C);
    },
  });
}
