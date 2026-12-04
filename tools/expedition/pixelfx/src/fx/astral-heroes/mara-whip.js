// Mara · Roi Nước: sợi roi nước uốn chữ S quất một cái, đầu roi vỡ thành chùm giọt và vòng hồng.
import { meta as M, PALS, stage, perform, fit, ribbon, spray, shatter, groundRing, hoop, P, B, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Mara water whip", "Roi nước uốn chữ S vút tới, đầu roi nổ thành vương miện nước, vòng âm hồng toả ra.", [184, 128], [100, 104], 1.1, PALS.mara, { hit: 0.16, seed: 7 });
export function create(o) {
  const C = fit(o.palette, 8), K = fit(PALS.maraPink, 5), s = stage(o, { sparks: [C[7], C[6], C[5], K[3]], haze: C[2] }), H = 0.16, Y = -28;
  s.at(H, () => { s.lights.add(0, Y, 54, C[4], 0.75, 0.3); spray(s, P.SPARK, 16, 0, Y, { a0: -1, a1: 1, v0: 130, v1: 340, l0: 0.14, l1: 0.36 }); shatter(s, 26, 0, Y, { a0: -2.2, a1: 0.9, v0: 70, v1: 250, kind: B.DRIP, cols: [C[6], C[5], C[7]], g: 0.7 }); spray(s, P.STAR, 6, 0, Y, { v0: 8, v1: 40, l0: 0.3, l1: 0.6, cols: [K[3], K[4]], s0: 1, s1: 2.5, jx: 16, jy: 14 }); });
  s.every(H, 0.5, 60, () => { const k = s.R.next(), [x, y] = pt(k, s.t); s.bits.add({ kind: B.DRIP, x, y, vx: s.R.range(-30, 60), vy: s.R.range(-40, 20), g: 0.6, life: 0.6, c: s.R.pick([C[6], C[5]]) }); });
  const pt = (k, t) => { const u = clamp(t / H), v = ease.inOutQuad(u), after = Math.max(0, t - H), amp = lerp(46, 8, v) * Math.sin(Math.PI * Math.pow(k, 0.8)) + after * 70 * Math.sin(k * 3.1); return [lerp(-98, lerp(-60, 12, v), k) + Math.sin(k * 5 + t * 6) * 3, Y + 4 - Math.sin(k * TAU * lerp(0.62, 1.05, v) - v * 2.6) * amp * (1 - k * 0.5) * (after ? 1 - clamp(after * 2) * 0.4 : 1) + (1 - v) * -30 * k]; };
  return perform(s, meta.duration, {
    back(p, t) { const u = t - H; if (u > 0) { for (const [d, r] of [[0, 30], [0.08, 40]]) { const k = (u - d) / 0.35; if (k > 0 && k < 1) hoop(p, 2, Y, r * 0.55 * ease.outCubic(k), r * ease.outCubic(k), 1 - k, d ? C : [...K, ...K.slice(2)], { thick: 2 - k * 1.2 }); } if (u < 0.4) groundRing(p, "back", 34 * ease.outCubic(u / 0.4), 3, 1 - u / 0.4, C); } },
    front(p, t) {
      const out = smooth(H + 0.05, H + 0.4, t), show = clamp(t / 0.08); if (out < 1) ribbon(p, (k) => pt(k, t), (k) => (9 - k * 4.5) * Math.sin(Math.PI * clamp(0.1 + k * 0.82)) * (1 - out * 0.7), (k, v) => (v < -0.45 ? C[7] : Math.abs(noise(k * 22 - t * 12, 3)) > 0.55 && v > 0 ? K[3] : C[clamp(Math.round(5.4 - (v + 1) * 1.5 + noise(k * 12 - t * 9, 6)), 1, 7)]), (k) => (k < show ? (k > out * 0.9 ? 1.1 - out * 0.6 : 0.12) : 0), 110);
      const [hx, hy] = pt(1, t); if (t < H) { p.glow(hx, hy, 18, C[5], 0.5); sparkle(p, hx, hy, 5, C[7], K[3], 0.6); }
      const u = t - H; if (u > 0) { if (u < 0.4) for (let i = 0; i < 9; i++) { const g = -1.9 + i * 0.36, k = u / 0.4, L = 26 * Math.sin(Math.PI * Math.pow(k, 0.55)), r0 = 4 + 20 * k; p.beam(4 + Math.cos(g) * r0, Y + Math.sin(g) * r0, 4 + Math.cos(g) * (r0 + L), Y + Math.sin(g) * (r0 + L) + 8 * k, 3.4 * (1 - k) + 0.5, (v) => (v > 0.8 ? C[7] : i % 3 === 1 ? K[2] : C[5 - (i % 2)]), 1.1 - k * 0.3); } if (u < 0.16) flare(p, 2, Y, 38 * Math.pow(1 - u / 0.16, 1.3), 1 - u / 0.16, C); }
    },
  });
}
