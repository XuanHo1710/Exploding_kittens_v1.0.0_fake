// Corvin · Chuông Tận (tuyệt kỹ): quả chuông ma từ mặt trăng hạ xuống, ba hồi vòng âm, hồi cuối úp xuống nuốt con mồi.
import { meta as M, PALS, stage, perform, fit, cut, crescent, orb, hoop, groundRing, makeCracks, drawCracks, spray, shatter, gather, ribbon, pool, Flutter, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Corvin abyss bell", "Trăng tím mọc sau lưng, chuông ma lắc ba hồi vòng âm, hồi cuối rơi úp, nứt đất và bầy quạ vỡ ra.", [264, 224], [132, 190], 2.5, PALS.corvin, { hit: 1.18, seed: 16, tags: ["ultimate"] });
export function create(o) {
  const C = fit(o.palette, 8), M2 = fit(PALS.moon, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[2] }), fe = new Flutter(s, [C[1], C[2], C[3], C[4]], "feather"), H = 1.18, TOP = -118, tolls = [0.36, 0.6, 0.84], cr = makeCracks(s.R, 12, 112);
  tolls.forEach((T, i) => s.at(T, () => { s.lights.add(0, TOP + 20, 80, C[4], 0.45, 0.35); spray(s, P.MOTE, 12, (i % 2 ? -1 : 1) * 14, TOP + 34, { v0: 40, v1: 150, l0: 0.25, l1: 0.5, cols: [C[5], C[6]] }); }));
  s.every(0.1, H, 46, () => s.ps.spawn(P.DUST, s.R.range(-70, 70), -s.R.range(0, 6), s.R.range(-30, 30), -s.R.range(8, 40), s.R.range(0.5, 0.9), s.R.pick([C[0], C[1], C[2]]), s.R.range(4, 8)));
  s.at(H, () => { s.lights.add(0, -30, 150, C[4], 0.85, 0.7); s.lights.add(0, -10, 60, WHITE, 0.8, 0.12); spray(s, P.SPARK, 40, 0, -6, { a0: -2.8, a1: -0.35, v0: 160, v1: 460, l0: 0.25, l1: 0.65, jx: 34 }); shatter(s, 16, 0, -4, { v0: 110, v1: 300, kind: B.CHUNK, cols: [C[3]], ramp: [C[0], C[1], C[2], C[4], C[6]], s0: 2, s1: 4, jx: 36 }); for (const a of [-0.15, Math.PI + 0.15]) spray(s, P.DUST, 14, 0, -5, { a0: a - 0.25, a1: a + 0.2, v0: 90, v1: 300, l0: 0.6, l1: 1.1, cols: [C[1], C[2], C[0]], s0: 5, s1: 9 }); for (let i = 0; i < 46; i++) { const g = s.R.range(-2.9, -0.25), v = s.R.range(90, 330); fe.add(s.R.range(-34, 34), -s.R.range(6, 50), Math.cos(g) * v, Math.sin(g) * v, s.R.range(0.7, 1.15), { g: 70, swirl: 6, drag: 1.8, size: s.R.range(0.9, 1.6) }); } });
  const bell = (p, t) => {
    const inn = ease.outCubic(clamp((t - 0.1) / 0.28)), drop = ease.inCubic(seg(t, H - 0.17, H)), lift = ease.inOutQuad(seg(t, 0.98, H - 0.17)), out = smooth(H + 0.5, H + 0.8, t), a = clamp((t - 0.1) * 6) * 1.2 * (1 - out); if (a <= 0) return;
    let sw = 0; tolls.forEach((T, i) => { const u = t - T + 0.12; if (u > 0) sw = (i % 2 ? -1 : 1) * 0.34 * Math.sin(Math.min(u / 0.12, 1) * Math.PI * 0.5) * Math.exp(-Math.max(0, u - 0.12) * 5) * Math.cos(Math.max(0, u - 0.12) * 11); });
    const y0 = lerp(lerp(TOP - 34, TOP, inn) - lift * 12, -62, drop), sc = lerp(0.85, 1.12, drop), sq = t > H ? 1 - 0.12 * Math.exp(-(t - H) * 16) * Math.cos((t - H) * 50) : 1, c = Math.cos(sw), sn = Math.sin(sw);
    const hw = (v) => (v < 0.08 ? 6 + v * 90 : v < 0.75 ? 14 + (v - 0.08) * 17 : 25.4 + Math.pow((v - 0.75) / 0.25, 1.7) * 14) * sc, Ht = 62 * sc * sq;
    p.shade(-64, y0 - 14, 64, y0 + Ht + 30, (x, y, out2) => { const lx = x * c + (y - y0) * sn, ly = -x * sn + (y - y0) * c, v = ly / Ht; if (v < -0.16 || v > 1) return; if (v < 0) { const r = Math.hypot(lx, ly + 5); if (r < 7 && r > 3.6) out2.c = C[5]; out2.a = a; return; } const w = hw(v); if (Math.abs(lx) > w) return; const e = lx / w; let q = e < -0.75 ? 4 : e < -0.35 ? 3 : e < 0.25 ? 2 : e < 0.7 ? 1 : 0; if (Math.abs(e) > 0.95) q = 6; const bandA = (v > 0.2 && v < 0.25) || (v > 0.66 && v < 0.71) || v > 0.94; if (bandA) q = e < 0 ? 6 : 5; const rune = v > 0.34 && v < 0.58 && Math.abs(((e * 3.5 + 10) % 1) - 0.5) < 0.16 + 0.1 * Math.sin(v * 40); if (rune && Math.abs(e) < 0.9) { q = 7; out2.k = 0.4 * a; out2.l = C[4]; } out2.c = C[q]; out2.a = a; });
    const cl = y0 + Ht; p.circle(sn * -(Ht + 4) - sn * 26, cl + 3, 5 * sc, C[6], a * (1 - drop)); p.glow(0, y0 + Ht * 0.5, 60, C[3], 0.32 * Math.min(1, a));
  };
  return perform(s, meta.duration, { hold: 12,
    back(p, t) {
      const ma = clamp(t * 3) * (1 - smooth(H + 0.05, H + 0.5, t)); if (ma > 0) { orb(p, 0, -118, 58 * ease.outCubic(clamp(t / 0.35)), [C[1], C[2], C[3], M2[3], M2[4], M2[5], M2[6]], { k: ma * 0.75, halo: 0.6, bite: t > 0.3 ? 0 : 0 }); for (const [x, y, r] of [[-20, -130, 9], [16, -104, 12], [24, -140, 5], [-30, -98, 6]]) p.ellipse(x, y, r, r * 0.8, C[2], ma * 0.45); }
      pool(p, 0, 0, 80, C[3], 0.35 * clamp(t * 3) * (1 - smooth(1.9, 2.4, t)));
      if (t > H) { drawCracks(p, cr, (t - H) * 560, C, 1 - smooth(H, H + 0.7, t), 1 - smooth(1.9, 2.3, t)); for (const [d, r] of [[0, 122], [0.14, 92]]) { const u = (t - H - d) / 0.55; if (u > 0 && u < 1) groundRing(p, "back", r * ease.outCubic(u), 10 * (1 - u) + 1, 1 - u, C, { hot: u < 0.2 }); } }
    },
    front(p, t) {
      tolls.forEach((T, i) => { for (const d of [0, 0.07]) { const u = (t - T - d) / 0.55; if (u > 0 && u < 1) hoop(p, (i % 2 ? -8 : 8), TOP + 36, 112 * ease.outCubic(u), 66 * ease.outCubic(u), (1 - u) * 0.95, C, { thick: 2.2 - u * 1.4 }); } });
      bell(p, t);
      const u = t - H; if (u > 0) { for (const [d, r] of [[0, 122], [0.14, 92]]) { const k = (u - d) / 0.55; if (k > 0 && k < 1) groundRing(p, "front", r * ease.outCubic(k), 10 * (1 - k) + 1, 1 - k, C, { hot: k < 0.2 }); } if (u < 0.24) flare(p, 0, -8, 92 * Math.pow(1 - u / 0.24, 1.3), 1 - u / 0.24, C); if (u < 0.5) crescent(p, { cx: 0, cy: -34, R: 92, sy: 0.5, rot: -0.15, a0: -3.0, a1: 0.5, W: 26, t0: H, sweep: 0.09, hold: 0.1, trail: 0.28, ramp: C, dark: true }, t); }
    },
  });
}
