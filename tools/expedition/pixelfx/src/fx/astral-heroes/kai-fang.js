// Kai · Nanh Vàng (tuyệt kỹ): bão cát cuộn thành đầu linh cẩu ánh vàng, hai hàm nanh khép lại, bung bão.
import { meta as M, PALS, stage, perform, fit, crescent, cut, groundRing, makeCracks, drawCracks, spray, shatter, ribbon, pool, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, fbm, TAU, WHITE } from "./_lib.js";
export const meta = M("Kai golden fang", "Bão cát dựng cột xoáy, hai hàm nanh vàng khổng lồ khép sập từ trên và dưới, sáu vệt đao rồi bão cát bung.", [272, 208], [136, 172], 2.2, PALS.kai, { hit: 0.74, seed: 10, tags: ["ultimate"] });
export function create(o) {
  const C = fit(o.palette, 8), S = fit(PALS.sand, 5), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]] }), H = 0.74, Y = -60, cr = makeCracks(s.R, 10, 110);
  s.every(0, H, 170, () => { const g = s.R.range(0, TAU), r = s.R.range(50, 120); s.ps.spawn(P.GRIT, Math.cos(g) * r, -s.R.range(4, 110), -Math.cos(g) * s.R.range(60, 150), -s.R.range(60, 190), s.R.range(0.35, 0.7), s.R.pick([S[2], S[3], S[4], C[5]]), s.R.chance(0.2) ? 2 : 1); });
  s.every(0, H, 34, () => s.ps.spawn(P.DUST, s.R.range(-80, 80), -s.R.range(0, 10), s.R.range(-70, 70), -s.R.range(10, 40), s.R.range(0.5, 0.9), s.R.pick([S[1], S[2], S[3]]), s.R.range(4, 8)));
  s.at(H, () => { s.lights.add(0, Y, 140, C[4], 0.9, 0.6); s.lights.add(0, Y, 56, WHITE, 0.95, 0.13); spray(s, P.SPARK, 50, 0, Y, { v0: 160, v1: 480, l0: 0.2, l1: 0.65 }); spray(s, P.GRIT, 130, 0, Y, { v0: 80, v1: 380, l0: 0.5, l1: 1.0, cols: [S[2], S[3], S[4], C[5]], s0: 1, s1: 2.2, jx: 20, jy: 20, up: 40 }); spray(s, P.DUST, 30, 0, -8, { v0: 60, v1: 260, l0: 0.6, l1: 1.1, cols: [S[3], S[2], S[1]], s0: 5, s1: 10, sy: 0.35 }); shatter(s, 18, 0, Y, { v0: 90, v1: 300, kind: B.CHUNK, cols: [C[4]], ramp: [C[1], C[2], C[4], C[5], C[7]], s0: 1.8, s1: 3.6 }); });
  const cuts = [0, 1, 2, 3, 4, 5].map((i) => ({ g: i * 1.05 + 0.35, t0: 0.26 + i * 0.07 }));
  // một hàm nanh: sống hàm cong và bốn nanh
  const jaw = (p, up, t) => {
    const shut = ease.inCubic(seg(t, H - 0.14, H)), open = ease.outBack(clamp((t - 0.16) / 0.3), 1.3), a = clamp((t - 0.16) * 6) * (1 - smooth(H + 0.14, H + 0.34, t)); if (a <= 0) return;
    const gap = lerp(56 * open, 6, shut), y0 = Y - up * gap;
    ribbon(p, (k) => [lerp(-86, 86, k), y0 - up * (24 * Math.sin(Math.PI * k) - 6)], (k) => 15 * Math.pow(Math.sin(Math.PI * clamp(k * 0.94 + 0.03)), 0.6), (k, v) => C[clamp(Math.round(4 - v * up * 2 + noise(k * 18, 3) * 0.8), 1, 7)], () => a * 1.1, 110);
    for (const [k, L, w] of [[0.16, 20, 9], [0.31, 42, 13], [0.5, 22, 9], [0.69, 42, 13], [0.84, 20, 9]]) { const bx = lerp(-86, 86, k), by = y0 - up * (24 * Math.sin(Math.PI * k) - 8); for (let q = 0; q < L; q += 0.6) { const v = q / L, hw = (w / 2) * Math.pow(1 - v, 0.75), cx = bx + (0 - bx) * 0.16 * v * v; for (let e = -hw; e <= hw; e += 0.6) p.dot(cx + e, by + up * q, v > 0.9 ? C[7] : Math.abs(e) > hw - 0.9 ? C[2] : e < -hw * 0.2 ? C[7] : e < hw * 0.35 ? C[6] : C[4], a * 1.1); } p.glow(bx, by + up * L * 0.6, 16, C[4], 0.22 * a); }
    if (up > 0) for (const sx of [-1, 1]) { const ex = sx * 34, ey = y0 - 30; ribbon(p, (k) => [ex + sx * lerp(-12, 12, k), ey - sx * 0 - k * 5 + Math.sin(k * 3.1) * -2], (k) => 6 * Math.sin(Math.PI * k), (k, v) => (Math.abs(v) < 0.4 ? C[7] : C[5]), () => a, 30); p.glow(ex, ey - 3, 18, C[5], 0.6 * a); }
  };
  const storm = (p, t, half) => { const a = clamp(t * 3) * (1 - smooth(H, H + 0.25, t)); if (a <= 0) return; for (let i = 0; i < 24; i++) { const v = (i * 0.37) % 1, r = 26 + 44 * v + 8 * Math.sin(t * 8 + i), y = -2 - v * 124; ribbon(p, (k) => { const g = k * 1.3 + t * (13 - v * 4) + i * 1.9; return [Math.cos(g) * r, y + Math.sin(g) * r * 0.2 - k * 7]; }, (k) => 0.6 + (3 + (i % 4) * 2.6) * Math.sin(Math.PI * k), (k, w) => S[clamp(Math.round((half === "back" ? 0.2 : 1.5) - w * 0.9 + (i % 2) * 0.8), 0, 4)], (k) => ((Math.sin(k * 1.3 + t * (13 - v * 4) + i * 1.9) < 0) === (half === "back") ? a * 0.95 : 0), 30); } };
  return perform(s, meta.duration, { hold: 12,
    back(p, t) { pool(p, 0, 0, 100, C[3], 0.3 * clamp(t * 3) * (1 - smooth(1.2, 1.9, t))); if (t > H) { drawCracks(p, cr, (t - H) * 520, C, 1 - smooth(H, H + 0.6, t), 1 - smooth(1.4, 1.9, t)); const u = (t - H) / 0.55; if (u < 1) groundRing(p, "back", 126 * ease.outCubic(u), 10 * (1 - u) + 1, 1 - u, C, { hot: u < 0.2 }); } storm(p, t, "back"); },
    front(p, t) {
      storm(p, t, "front"); for (const q of cuts) cut(p, { x0: -Math.cos(q.g) * 70, y0: Y - Math.sin(q.g) * 46, x1: Math.cos(q.g) * 70, y1: Y + Math.sin(q.g) * 46, t0: q.t0, grow: 0.05, hold: 0.02, fade: 0.16, w: 4, ramp: C, bend: 8 }, t);
      jaw(p, 1, t); jaw(p, -1, t);
      const u = t - H; if (u > 0) { cut(p, { x0: -132, y0: Y + 4, x1: 132, y1: Y - 4, t0: H - 0.01, grow: 0.05, hold: 0.12, fade: 0.34, w: 11, ramp: C }, t); if (u < 0.24) { flare(p, 0, Y, 96 * Math.pow(1 - u / 0.24, 1.3), 1 - u / 0.24, C); if (u < 0.06) p.ellipse(0, Y, 34, 12, WHITE); } if (u < 0.55) groundRing(p, "front", 126 * ease.outCubic(u / 0.55), 10 * (1 - u / 0.55) + 1, 1 - u / 0.55, C, { hot: u < 0.1 }); }
    },
  });
}
