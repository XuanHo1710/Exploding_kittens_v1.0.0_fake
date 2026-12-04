// Park · Rung Nền: một hàng phiến đá bật dậy lan ra hai phía, khe đất loé đỏ, bụi dày.
import { meta as M, PALS, stage, perform, fit, spray, shatter, groundRing, makeCracks, drawCracks, pool, P, B, clamp, ease, smooth, seg, flare, lerp, rand, TAU, WHITE } from "./_lib.js";
export const meta = M("Park ground quake", "Phiến đá bật dậy lan từ giữa ra hai bên, khe nứt loé đỏ, bụi cuộn và đá rơi.", [256, 128], [128, 104], 1.7, PALS.park, { hit: 0.12, seed: 18 });
export function create(o) {
  const C = fit(o.palette, 8), I = ["#1a1210", "#33261f", "#54402f", "#7a5f45", "#a58662", "#cfb28a", "#efdcba"], S = fit(I, 7), s = stage(o, { sparks: [C[7], C[6], C[4], C[3]] }), H = 0.12, cr = makeCracks(s.R, 8, 118, { jag: 0.35 });
  const slabs = [];
  for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) slabs.push({ x: sd * (12 + i * 15.5 + s.R.range(-2, 2)), w: s.R.range(12, 17) * (1 - i * 0.04), h: (44 - i * 4.4) * s.R.range(0.8, 1.12), lean: sd * s.R.range(3, 9), t0: H + 0.03 + i * 0.045, back: i % 2 === 1, sd });
  s.at(H, () => { s.lights.add(0, -8, 90, C[4], 0.7, 0.5); spray(s, P.SPARK, 20, 0, -6, { a0: -2.7, a1: -0.4, v0: 120, v1: 340, l0: 0.2, l1: 0.6 }); });
  for (const q of slabs) s.at(q.t0, () => { s.lights.add(q.x, -6, 26, C[4], 0.45, 0.3); shatter(s, 4, q.x, -2, { a0: -2.4, a1: -0.7, v0: 90, v1: 230, kind: B.CHUNK, cols: [S[3]], ramp: S, s0: 1.4, s1: 3, l0: 0.6, l1: 1.1 }); spray(s, P.DUST, 4, q.x, -2, { a0: -2.4, a1: -0.7, v0: 20, v1: 90, l0: 0.5, l1: 0.95, cols: [S[3], S[4]], s0: 3, s1: 5.5 }); });
  const slab = (p, q, t) => {
    const u = t - q.t0; if (u < 0) return; const sink = smooth(0.75, 1.15, u), g = ease.outBack(clamp(u / 0.11), 2) * (1 - sink), h = q.h * g; if (h < 1) return;
    const D = q.back ? 1 : 0, base = q.back ? -2 : 1;
    p.shade(q.x - q.w, base - h - 2, q.x + q.w, base, (x, y, out) => {
      const v = (base - y) / h; if (v < 0 || v > 1) return; const cx = q.x + q.lean * v, hw = (q.w / 2) * (1 - v * 0.28), d = x - cx, cut = v > 0.82 + 0.14 * (d / hw) * q.sd; if (Math.abs(d) > hw || cut) return;
      const L = d * q.sd; let c = L < -hw * 0.25 ? 5 : L < hw * 0.35 ? 4 : 2; if (Math.abs(d) > hw - 1) c = 0; else if (v > 0.74) c = 6; else if (rand(Math.floor(x), Math.floor(y / 3), 4) < 0.14) c -= 1; if (v < 0.16) c -= 1;
      out.c = S[clamp(c - D, 0, 6)];
      const hot = clamp(1 - u / 0.55) * clamp(0.35 - v) * 3; if (hot > 0.2 && Math.abs(d) < hw - 1) out.c = C[clamp(Math.round(2 + hot * 5), 2, 7)], out.k = hot * 0.5, out.l = C[4];
    });
  };
  return perform(s, meta.duration, {
    back(p, t) { const u = t - H; if (u > 0) { pool(p, 0, 0, 100, C[3], 0.35 * (1 - smooth(0.1, 0.8, u))); drawCracks(p, cr, u * 700, C, 1 - smooth(0.2, 0.8, u), 1 - smooth(0.9, 1.4, u)); if (u < 0.5) groundRing(p, "back", 122 * ease.outCubic(u / 0.5), 8 * (1 - u / 0.5) + 1, 1 - u / 0.5, S, { sy: 0.18 }); } for (const q of slabs) if (q.back) slab(p, q, t); },
    front(p, t) { for (const q of slabs) if (!q.back) slab(p, q, t); const u = t - H; if (u < 0) { p.ellipse(0, 0, 26 * (1 - t / H) + 3, 5, C[3], 0.5); return; } if (u < 0.5) groundRing(p, "front", 122 * ease.outCubic(u / 0.5), 8 * (1 - u / 0.5) + 1, 1 - u / 0.5, S, { sy: 0.18 }); if (u < 0.18) flare(p, 0, -6, 46 * Math.pow(1 - u / 0.18, 1.3), 1 - u / 0.18, C); },
  });
}
