// Park · Thành Lũy Nung (tuyệt kỹ): ba tháp luỹ sắt nung mọc lên, cổng sập, sóng lửa tràn ra.
import { meta as M, PALS, stage, perform, fit, spray, shatter, gather, groundRing, makeCracks, drawCracks, pool, column, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, rand, fbm, TAU, WHITE } from "./_lib.js";
export const meta = M("Park forged bastion", "Năm tháp luỹ sắt nung mọc từ đất theo nhịp búa, ấn khiên sáng trên cổng, sóng lửa thấp tràn hai phía.", [288, 200], [144, 172], 2.4, PALS.park, { hit: 0.86, seed: 21, tags: ["ultimate"] });
const PF_SMOKE = 1;
export function create(o) {
  const C = fit(o.palette, 8), I = fit(PALS.iron, 7), s = stage(o, { sparks: [C[7], C[6], C[4], C[3]] }), H = 0.86, OUT = 1.75, cr = makeCracks(s.R, 13, 132);
  const towers = [[0, 46, 104, 0.12], [-52, 34, 78, 0.34], [52, 34, 78, 0.34], [-96, 26, 54, 0.56], [96, 26, 54, 0.56]].map(([x, w, h, t0]) => ({ x, w, h, t0 }));
  for (const q of towers) s.at(q.t0, () => { s.lights.add(q.x, -10, 50, C[4], 0.6, 0.4); shatter(s, 9, q.x, -2, { a0: -2.5, a1: -0.6, v0: 120, v1: 300, kind: B.CHUNK, cols: [I[2]], ramp: [C[0], I[1], I[3], C[4], C[6]], s0: 1.6, s1: 3.6, l0: 0.7, l1: 1.1, jx: q.w / 2 }); spray(s, P.SMOKE, 6, q.x, -3, { a0: -2.6, a1: -0.5, v0: 30, v1: 110, l0: 0.6, l1: 1, cols: [C[2]], s0: 4, s1: 8, jx: q.w / 2 }); spray(s, P.SPARK, 8, q.x, -4, { a0: -2.4, a1: -0.7, v0: 140, v1: 330, l0: 0.2, l1: 0.5, jx: q.w / 2 }); });
  s.at(H, () => { s.lights.add(0, -50, 140, C[4], 0.85, 0.7); s.lights.add(0, -50, 56, WHITE, 0.9, 0.14); spray(s, P.SPARK, 46, 0, -50, { v0: 160, v1: 460, l0: 0.25, l1: 0.7 }); for (const d of [-1, 1]) for (let i = 0; i < 22; i++) s.ps.spawn(P.FIRE, d * s.R.range(0, 20), -s.R.range(1, 8), d * s.R.range(120, 520), -s.R.range(0, 30), s.R.range(0.4, 0.75), 0, s.R.range(3, 6.5), s.R.range(0, 0.06), PF_SMOKE); });
  s.every(H, OUT, 90, () => { const x = s.R.range(-130, 130); s.ps.spawn(P.FIRE, x, -1, s.R.range(-8, 8), -s.R.range(20, 60), s.R.range(0.25, 0.5), 0, s.R.range(1.6, 3.6)); });
  s.every(0.2, OUT, 40, () => s.ps.spawn(P.EMBER, s.R.range(-120, 120), -s.R.range(0, 80), s.R.range(-14, 14), -s.R.range(30, 90), s.R.range(0.5, 0.9), C[5], s.R.range(1, 2)));
  const tower = (p, q, t) => {
    const u = t - q.t0; if (u < 0) return; const sink = smooth(OUT, OUT + 0.4, t), g = ease.outBack(clamp(u / 0.16), 1.5) * (1 - sink), h = q.h * g; if (h < 2) return; const heat = clamp(1 - u / 0.7) * 0.6 + 0.4 * (t > H ? 1 - smooth(H + 0.2, OUT, t) : 0.3);
    p.shade(q.x - q.w, 1 - q.h * 1.15, q.x + q.w, 1, (x, y, out) => {
      const yy = 1 - y, v = yy / q.h; if (yy > h || yy < 0) return; const full = yy + (q.h - h), top = full / q.h; // phần nhô lên khỏi đất
      let hw = q.w / 2 * (top > 0.8 ? 1.12 : 1 - top * 0.12); const d = x - q.x; if (Math.abs(d) > hw) return;
      const mer = Math.floor((d + hw) / (hw * 2 / 5)); if (top > 0.9 && mer % 2 === 1) return; // răng thành
      const bx = Math.floor((d + 400 + (Math.floor(full / 7) % 2) * 5) / 10), by = Math.floor(full / 7), seam = (((d + 400 + (by % 2) * 5) % 10) < 1) || (full % 7 < 1), side = d / hw;
      let c = side < -0.5 ? 5 : side < 0.1 ? 4 : side < 0.6 ? 3 : 2; if (rand(bx, by, q.x | 0) < 0.25) c -= 1; if (Math.abs(d) > hw - 1.1 || top > 0.975) c = 0; if (top > 0.78 && top < 0.81) c = 1;
      if (seam) { const hh = clamp(heat * (1.15 - top) + 0.2 * fbm(x * 0.1, y * 0.1 + t * 2, 3)); out.c = hh > 0.16 ? C[clamp(Math.round(1 + hh * 6), 1, 7)] : I[0]; out.k = hh * 0.35; out.l = C[4]; return; }
      out.c = I[clamp(c, 0, 6)];
      if (Math.abs(d) < q.w * 0.07 && top > 0.5 && top < 0.66) out.c = C[6], out.k = 0.5, out.l = C[4];
      if (Math.abs(d) < q.w * 0.2 && top < 0.3 && Math.hypot(d / (q.w * 0.2), top < 0.18 ? 0 : (top - 0.18) / 0.12) < 1) out.c = C[clamp(Math.round(4 + 2 * (1 - top * 3) + fbm(x * 0.2, y * 0.15 + t * 6, 9)), 2, 7)], out.k = 0.3, out.l = C[4];
    });
  };
  const emblem = (p, t) => { const u = t - H + 0.2; const a = 1 - smooth(OUT - 0.3, OUT, t); if (u < 0 || a <= 0) return; const g = ease.outBack(clamp(u / 0.2)), Y = -62, hh = 26 * g, ww = 19 * g, pts = [[0, -hh], [ww, -hh * 0.7], [ww, hh * 0.25], [0, hh], [-ww, hh * 0.25], [-ww, -hh * 0.7]]; for (let i = 0; i < 6; i++) { const A = pts[i], D = pts[(i + 1) % 6]; for (let q = 0; q < 2; q++) p.line(A[0], Y + A[1] + q, D[0], Y + D[1] + q, q ? C[4] : C[7], a); p.glowLine(A[0], Y + A[1], D[0], Y + D[1], 8, C[4], 0.35 * a); } p.line(0, Y - hh + 3, 0, Y + hh - 3, C[6], a); p.line(-ww + 2, Y - 3, ww - 2, Y - 3, C[6], a); sparkle(p, 0, Y - 3, 5 * a, C[7], C[5], 0.6 * a); };
  const wave = (p, t, half) => { const u = (t - H) / 0.7; if (u <= 0 || u >= 1) return; for (const [d, r] of [[0, 138], [0.16, 104]]) { const k = clamp((u - d) / (1 - d)); if (k > 0) groundRing(p, half, r * ease.outCubic(k), 12 * (1 - k) + 2, (1 - k) * 1.2, C, { sy: 0.2, hot: k < 0.2 }); } };
  return perform(s, meta.duration, { hold: 12,
    back(p, t) { pool(p, 0, 0, 120, C[3], 0.3 * clamp(t * 3) * (1 - smooth(OUT, OUT + 0.4, t))); drawCracks(p, cr, t * 260, C, (1 - smooth(H, OUT, t)) * 0.9, 1 - smooth(OUT, OUT + 0.45, t)); wave(p, t, "back"); for (const q of [...towers].reverse()) tower(p, q, t); },
    front(p, t) { wave(p, t, "front"); emblem(p, t); const u = t - H; if (u > 0 && u < 0.24) { flare(p, 0, -62, 86 * Math.pow(1 - u / 0.24, 1.3), 1 - u / 0.24, C); } },
  });
}
