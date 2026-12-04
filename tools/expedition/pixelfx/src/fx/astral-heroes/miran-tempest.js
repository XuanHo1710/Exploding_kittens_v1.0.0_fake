// Miran · Bão Chữ Thập (tuyệt kỹ): lốc gió cao ngút, hai nhát chữ thập khổng lồ, lá bay kín rồi bung.
import { meta as M, PALS, stage, perform, fit, crescent, cut, hoop, ribbon, spray, shatter, gather, groundRing, pool, makeCracks, drawCracks, Flutter, P, clamp, ease, smooth, seg, sparkle, flare, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Miran tempest", "Lốc gió dựng cao, hai nhát chữ thập trắng xé qua, lốc vỡ thành vòng sóng và cơn mưa lá.", [264, 208], [132, 176], 2.1, PALS.miran, { hit: 0.72, seed: 11, tags: ["ultimate"] });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[3]], haze: C[2] }), leaf = new Flutter(s, [C[2], C[3], C[4], "#d8f08a"]), Y = -58, H = 0.72, cracks = makeCracks(s.R, 9, 92);
  s.every(0, H, 70, () => { const a = s.R.range(0, TAU), d = s.R.range(50, 112); leaf.add(Math.cos(a) * d, -s.R.range(0, 120), -Math.cos(a) * 60, s.R.range(-60, 20), H - s.t + s.R.range(0.05, 0.3), { cx: 0, cy: -50, pull: 900, swirl: 2, g: -60, drag: 1.4, size: s.R.range(0.8, 1.4) }); });
  s.every(0.1, H, 60, () => s.ps.spawn(P.DUST, s.R.range(-34, 34), -1, s.R.range(-60, 60), -s.R.range(2, 20), 0.5, C[5], s.R.range(2, 4)));
  for (const [T, x] of [[0.5, -1], [0.62, 1]]) s.at(T, () => { s.lights.add(0, Y, 90, C[4], 0.5, 0.3); spray(s, P.SPARK, 14, x * 10, Y, { v0: 140, v1: 380, l0: 0.15, l1: 0.4 }); });
  s.at(H, () => {
    s.lights.add(0, Y, 130, C[4], 0.85, 0.6); s.lights.add(0, Y, 50, WHITE, 0.9, 0.14);
    spray(s, P.SPARK, 40, 0, Y, { v0: 160, v1: 460, l0: 0.2, l1: 0.6 });
    spray(s, P.VAPOUR, 16, 0, -6, { a0: -0.35, a1: 0.05, v0: 80, v1: 260, l0: 0.5, l1: 1, cols: [C[6], C[5]], s0: 4, s1: 8 });
    spray(s, P.VAPOUR, 16, 0, -6, { a0: Math.PI - 0.05, a1: Math.PI + 0.35, v0: 80, v1: 260, l0: 0.5, l1: 1, cols: [C[6], C[5]], s0: 4, s1: 8 });
    for (let i = 0; i < 80; i++) { const a = s.R.range(0, TAU), v = s.R.range(60, 330); leaf.add(Math.cos(a) * 12, Y + Math.sin(a) * 30, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 60, s.R.range(0.7, 1.35), { swirl: 7, g: 80, drag: 2.2, size: s.R.range(0.8, 1.6) }); }
    shatter(s, 16, 0, -2, { v0: 90, v1: 260, cols: [C[4], C[2]], s0: 1.5, s1: 3 });
  });
  // thân lốc: nhiều vòng elip lệch tâm, quay
  const funnel = (p, t, half) => {
    const up = ease.outCubic(clamp(t / 0.5)), out = smooth(H, H + 0.22, t);
    if (out >= 1) return;
    const rows = 20;
    for (let i = 0; i < rows * up; i++) {
      const v = i / rows, y = -2 - v * 138, r = (9 + 42 * Math.pow(v, 1.15)) * (1 + out * 1.6), sway = Math.sin(t * 7 + v * 4) * 7 * v, a = (1 - out) * clamp(t * 4) * 1.15;
      ribbon(p, (k) => { const g = k * 3.6 + t * (15 - v * 5) + i * 1.7; return [sway + Math.cos(g) * r, y + Math.sin(g) * r * 0.2]; }, (k) => 1 + 4.6 * Math.sin(Math.PI * k), (k, vv) => C[vv < -0.45 ? 6 : vv < 0.1 ? 5 - (i % 3) : vv < 0.6 ? 3 - (i % 2) : 2], (k) => {
        const g = k * 3.6 + t * (15 - v * 5) + i * 1.7;
        return (Math.sin(g) < 0) === (half === "back") ? a * (half === "back" ? 0.5 : 1) : 0;
      }, 34);
      if (half === "front" && i % 4 === 0) p.glow(sway, y, r * 1.3, C[3], 0.16 * a);
    }
  };
  const X = (p, t) => {
    crescent(p, { cx: 6, cy: Y - 4, R: 92, sy: 0.4, rot: -0.72, a0: -3.0, a1: 0.35, W: 20, t0: 0.5, sweep: 0.07, hold: 0.12, trail: 0.3, ramp: C }, t);
    crescent(p, { cx: -6, cy: Y - 4, R: 92, sy: 0.4, rot: 0.72 + Math.PI, a0: 3.0, a1: -0.35, W: 20, t0: 0.62, sweep: 0.07, hold: 0.12, trail: 0.3, ramp: C }, t);
    cut(p, { x0: -80, y0: Y - 62, x1: 80, y1: Y + 46, t0: H, grow: 0.04, hold: 0.1, fade: 0.34, w: 9, ramp: C }, t);
    cut(p, { x0: 80, y0: Y - 62, x1: -80, y1: Y + 46, t0: H, grow: 0.04, hold: 0.1, fade: 0.34, w: 9, ramp: C }, t);
  };
  return perform(s, meta.duration, { hold: 12,
    back(p, t) {
      pool(p, 0, -2, 70, C[3], 0.25 * clamp(t * 3) * (1 - smooth(1.2, 1.9, t)));
      if (t > H) drawCracks(p, cracks, (t - H) * 520, C, 1 - smooth(H, H + 0.7, t), 1 - smooth(1.3, 1.9, t));
      const u = (t - H) / 0.55; if (u > 0 && u < 1) groundRing(p, "back", 118 * ease.outCubic(u), 9 * (1 - u) + 2, 1 - u, C, { hot: u < 0.2 });
      funnel(p, t, "back");
    },
    front(p, t) {
      funnel(p, t, "front");
      X(p, t);
      const u = (t - H) / 0.55; if (u > 0 && u < 1) { groundRing(p, "front", 118 * ease.outCubic(u), 9 * (1 - u) + 2, 1 - u, C, { hot: u < 0.2 }); hoop(p, 0, Y, 60 * ease.outCubic(u), 64 * ease.outCubic(u), (1 - u) * 0.8, C, { thick: 2 }); }
      if (t > H && t < H + 0.24) { const k = (t - H) / 0.24; flare(p, 0, Y, 78 * Math.pow(1 - k, 1.3), 1 - k, C); if (k < 0.2) p.circle(0, Y, 13 * (1 - k * 3), WHITE); }
      if (t > 0.3 && t < H) sparkle(p, 0, Y, 3 + 8 * seg(t, 0.3, H), C[6], C[4], 0.6);
    },
  });
}
