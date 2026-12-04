// Karen · Ấn Nắng: cọ vẽ một mặt trời tròn trên đất, nét khép lại thì cột nắng dựng lên.
import { meta as M, PALS, stage, perform, fit, ribbon, spray, shatter, gather, column, groundRing, pool, rays, P, B, clamp, ease, smooth, seg, sparkle, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Karen sun seal", "Cọ lửa vẽ vòng mặt trời tám tia trên đất, khép nét là cột nắng dựng lên, tàn nắng bay.", [168, 168], [84, 138], 1.55, PALS.karen, { hit: 0.42, seed: 9 });
export function create(o) {
  const C = fit(o.palette, 8), RD = fit(PALS.karenRed, 6), BL = fit(PALS.karenBlue, 6), s = stage(o, { sparks: [C[7], C[6], C[4], RD[3]], haze: C[2] }), H = 0.42, R0 = 46, SY = 0.3;
  const pt = (g, r) => [Math.cos(g) * r, Math.sin(g) * r * SY];
  s.every(0.02, H, 70, () => { const g = -2 + 6.6 * ease.inOutQuad(clamp(s.t / 0.34)), [x, y] = pt(g, R0); s.ps.spawn(P.MOTE, x, y, s.R.range(-30, 30), -s.R.range(20, 80), 0.35, s.R.pick([C[5], RD[4], BL[4]]), 0.7); });
  s.at(H, () => {
    s.lights.add(0, -30, 96, C[4], 0.8, 0.6); s.lights.add(0, -20, 40, WHITE, 0.8, 0.12);
    spray(s, P.SPARK, 24, 0, -6, { a0: -2.6, a1: -0.5, v0: 120, v1: 330, l0: 0.2, l1: 0.5, jx: 20 });
    for (const Rm of [RD, BL]) shatter(s, 10, 0, -2, { a0: -2.7, a1: -0.4, v0: 100, v1: 260, kind: B.DRIP, cols: [Rm[3], Rm[4]], jx: 34, g: 0.7 });
  });
  s.every(H, H + 0.5, 46, () => s.ps.spawn(P.EMBER, s.R.range(-16, 16), -s.R.range(0, 30), s.R.range(-14, 14), -s.R.range(60, 130), s.R.range(0.4, 0.75), C[5], s.R.range(1, 2)));
  const seal = (p, t, half) => {
    const draw = ease.inOutQuad(clamp(t / 0.34)), out = smooth(H + 0.3, H + 0.85, t), hot = t > H ? 1 - smooth(H, H + 0.6, t) : 0.2, a = 1 - out;
    if (a <= 0) return;
    const side = (y) => (y < 0) === (half === "back");
    for (const [Rm, r, off] of [[C, R0, 0], [RD, R0 - 5, 0.06], [BL, R0 + 5, 0.12]]) {
      const d = clamp(draw * 1.15 - off), n = Rm.length;
      for (let g = 0; g < d * TAU; g += 0.5 / r) { const [x, y] = pt(g - 2, r); if (!side(y)) continue; const th = r === R0 ? 3 : 1; for (let q = 0; q < th; q++) p.dot(x, y + q - 1, Rm[clamp(n - 2 - (q > 1 ? 2 : 0) + (noise(g * 9, r) > 0.4 ? -1 : 0) + Math.round(hot), 0, n - 1)], a); }
    }
    for (let i = 0; i < 8; i++) { const k = clamp((t - 0.16 - i * 0.028) / 0.1); if (k <= 0) continue; const g = (i * TAU) / 8 + 0.2, A = pt(g, 14), Bp = pt(g, 14 + 24 * k); if (side((A[1] + Bp[1]) / 2)) { p.line(A[0], A[1], Bp[0], Bp[1], C[6], a); p.line(A[0], A[1] + 1, Bp[0], Bp[1] + 1, C[3], a); p.glowLine(A[0], A[1], Bp[0], Bp[1], 6, C[4], 0.3 * a); } }
    for (let g = 0; g < TAU; g += 0.06) { const [x, y] = pt(g, 11); if (side(y)) p.dot(x, y, C[6], a * clamp(t * 6 - 1)); }
    if (half === "back") pool(p, 0, 0, R0, C[3], (0.12 + 0.35 * hot) * a, SY);
  };
  return perform(s, meta.duration, {
    back(p, t) {
      seal(p, t, "back");
      const u = (t - H) / 0.5; if (u > 0 && u < 1) groundRing(p, "back", R0 + 28 * ease.outCubic(u), 6 * (1 - u) + 1, 1 - u, C, { sy: SY, hot: u < 0.2 });
    },
    front(p, t) {
      const u = t - H, rise = ease.outExpo(clamp(u / 0.14)), k = u > 0 ? 1 - smooth(0.2, 0.62, u) : 0;
      if (k > 0) { column(p, { x: 0, base: 2, w: 34 * (0.5 + 0.5 * k), h: 128 * rise, t, seed: 4, ramp: C, k: k * 0.9, flare: 0.5, speed: 190, rag: 0.22, tip: 0.5 }); column(p, { x: 0, base: 2, w: 13 * k + 2, h: 132 * rise, t, seed: 8, ramp: C.slice(4), k, flare: 0.2, speed: 220, rag: 0.15, tip: 0.5 }); p.glowLine(0, 0, 0, -120 * rise, 30, C[4], 0.32 * k); }
      seal(p, t, "front");
      if (t < 0.36) { const [x, y] = pt(-2 + TAU * ease.inOutQuad(clamp(t / 0.34)), R0); sparkle(p, x, y, 6, C[6], C[4], 0.8); }
      if (u > 0 && u < 0.5) { groundRing(p, "front", R0 + 28 * ease.outCubic(u / 0.5), 6 * (1 - u / 0.5) + 1, 1 - u / 0.5, C, { sy: SY, hot: u < 0.1 }); rays(p, 0, -30, 10, 46 * ease.outCubic(clamp(u / 0.2)), 12, u * 0.8, C, 1 - u / 0.5, 4, 2); }
    },
  });
}
