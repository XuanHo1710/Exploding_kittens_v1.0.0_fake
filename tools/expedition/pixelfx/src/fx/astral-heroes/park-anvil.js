// Park · Đe Đòi Nợ: cái đe sắt nung rơi xuống, búa sáng bổ vào, đất nứt chảy đỏ và hoa lửa vọt như suối.
import { meta as M, PALS, stage, perform, fit, spray, shatter, gather, groundRing, makeCracks, drawCracks, pool, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Park anvil debt", "Đe nung hiện dưới chân địch, búa ánh sáng bổ xuống, đất nứt chảy đỏ, hoa lửa vọt lên như suối.", [192, 168], [96, 138], 1.75, PALS.park, { hit: 0.36, seed: 15 });
export function create(o) {
  const C = fit(o.palette, 8), I = fit(PALS.iron, 7), s = stage(o, { sparks: [C[7], C[6], C[4], C[3]] }), H = 0.36, cr = makeCracks(s.R, 11, 84);
  s.every(0, H - 0.04, 60, () => gather(s, 0, -92, { d0: 24, d1: 50, T0: 0.1, T1: 0.18, cols: [C[5], C[6], C[4]] }));
  s.at(H, () => {
    s.lights.add(0, -14, 110, C[4], 0.9, 0.6); s.lights.add(0, -14, 46, WHITE, 0.95, 0.13);
    spray(s, P.SPARK, 46, 0, -12, { a0: -2.7, a1: -0.45, v0: 180, v1: 480, l0: 0.3, l1: 0.8, jx: 14 });
    shatter(s, 16, 0, -4, { a0: -2.8, a1: -0.35, v0: 110, v1: 290, kind: B.CHUNK, cols: [I[3]], ramp: [C[0], C[1], C[2], C[4], C[6]], s0: 2, s1: 4.4, l0: 0.8, l1: 1.2, jx: 26 });
    for (const a of [-0.2, Math.PI + 0.2]) spray(s, P.SMOKE, 9, 0, -3, { a0: a - 0.25, a1: a + 0.2, v0: 80, v1: 220, l0: 0.6, l1: 1.1, cols: [C[2]], s0: 5, s1: 9 });
  });
  s.every(H + 0.03, H + 0.55, 70, (q, k) => spray(s, P.SPARK, 1, s.R.range(-12, 12), -8, { a0: -2.1, a1: -1.0, v0: 140 * (1 - k * 0.5), v1: 330 * (1 - k * 0.5), l0: 0.3, l1: 0.6 }));
  s.every(H, H + 0.8, 30, () => s.ps.spawn(P.EMBER, s.R.range(-50, 50), -2, s.R.range(-12, 12), -s.R.range(40, 100), s.R.range(0.5, 0.95), C[5], s.R.range(1, 2)));
  const anvil = (p, k, hot, a) => { // đe: mặt trên có sừng, eo thắt, chân xoè
    const rows = [[-30, 20, -20], [-34, 20, -19], [-30, 19, -18], [-20, 17, -17], [-12, 12, -16], [-10, 10, -15], [-9, 9, -14], [-9, 9, -13], [-9, 9, -12], [-10, 10, -11], [-11, 11, -10], [-13, 13, -9], [-15, 15, -8], [-18, 18, -7], [-19, 19, -6], [-20, 20, -5], [-20, 20, -4], [-20, 20, -3]];
    for (const [x0, x1, y0] of rows) { const y = y0 + 4 - (1 - k) * 14; for (let x = x0; x <= x1; x++) { const top = y0 <= -19, edge = x === x0 || x === x1, h = clamp(hot * (1.2 - (y0 + 20) / 22)); p.dot(x, y, edge ? (h > 0.4 ? C[2] : I[0]) : h > 0.12 ? C[clamp(Math.round(2 + h * 5 - (x + 14) / 40), 1, 7)] : top ? I[5] : x < -4 ? I[4] : x < 6 ? I[3] : I[2], a); } }
  };
  const hammer = (p, y, rot, a) => { // búa ánh sáng
    const c = Math.cos(rot), sn = Math.sin(rot), at = (u, v) => [u * c - v * sn, y + u * sn + v * c];
    for (let v = -40; v < -8; v++) for (let u = -2; u <= 2; u++) { const [x, yy] = at(u, v); p.dot(x, yy, u < 0 ? C[5] : C[3], a); }
    for (let v = -10; v <= 9; v += 0.7) for (let u = -19; u <= 19; u += 0.7) { const [x, yy] = at(u, v); const e = Math.abs(u) > 17.2 || Math.abs(v) > 8; p.dot(x, yy, e ? C[7] : Math.abs(u) > 13 ? C[5] : v < -3 ? C[6] : v > 4 ? C[3] : C[4], a); }
    const [gx, gy] = at(0, 0); p.glow(gx, gy, 44, C[4], 0.5 * a);
  };
  return perform(s, meta.duration, {
    back(p, t) {
      const u = t - H;
      pool(p, 0, 0, 60, C[3], u > 0 ? 0.4 * (1 - smooth(0.2, 1.1, u)) : 0.2 * clamp(t * 4));
      if (u > 0) { drawCracks(p, cr, u * 620, C, 1 - smooth(0.25, 1.0, u), 1 - smooth(0.9, 1.3, u)); for (const [d, r] of [[0, 92], [0.1, 66]]) { const k = (u - d) / 0.5; if (k > 0 && k < 1) groundRing(p, "back", r * ease.outCubic(k), 8 * (1 - k) + 1, 1 - k, C, { hot: k < 0.15 }); } }
      anvil(p, ease.outBack(clamp(t / 0.16)), u > 0 ? 1 - smooth(0.3, 0.9, u) : 0.1, clamp(t * 8) * (1 - smooth(0.85, 1.15, u)));
    },
    front(p, t) {
      const u = t - H;
      if (t < H + 0.08) { const k = t < H - 0.1 ? ease.outCubic(t / (H - 0.1)) : 1, fall = ease.inCubic(seg(t, H - 0.1, H)); hammer(p, lerp(lerp(-76, -98, k), -26, fall), lerp(-0.5, 0, fall) * k, (t < H ? clamp(t * 7) : 1 - (t - H) / 0.08) * 1.2); if (fall > 0 && fall < 1) for (let i = -2; i <= 2; i++) p.line(i * 8, -110, i * 8, lerp(-98, -40, fall), C[4], 0.5); }
      if (u > 0) { for (const [d, r] of [[0, 92], [0.1, 66]]) { const k = (u - d) / 0.5; if (k > 0 && k < 1) groundRing(p, "front", r * ease.outCubic(k), 8 * (1 - k) + 1, 1 - k, C, { hot: k < 0.15 }); } if (u < 0.22) { flare(p, 0, -17, 60 * Math.pow(1 - u / 0.22, 1.3), 1 - u / 0.22, C); if (u < 0.07) p.ellipse(0, -15, 30 * (1 - u / 0.1), 10, WHITE); } }
    },
  });
}
