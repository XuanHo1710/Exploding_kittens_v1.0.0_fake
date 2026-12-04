// Miran · Lướt Gió Đâm: mũi khoan gió xuyên qua người rồi sập lại thành một cú hút.
import { meta as M, PALS, stage, perform, fit, cut, hoop, ribbon, spray, shatter, gather, Flutter, P, clamp, ease, smooth, seg, sparkle, flare, lerp, TAU, WHITE } from "./_lib.js";
export const meta = M("Miran gale lunge", "Mũi khoan gió ba dải xoáy xuyên qua mục tiêu, hút không khí lại rồi bung vòng lá.", [208, 124], [104, 100], 1.25, PALS.miran, { hit: 0.2, seed: 8 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[3]], haze: C[2] }), leaf = new Flutter(s, [C[2], C[3], C[4], "#d8f08a"]), Y = -26, H = 0.2, IN = 0.5;
  s.every(0, H, 120, () => gather(s, -62, Y, { d0: 16, d1: 34, T0: 0.08, T1: 0.14, cols: [C[5], C[6], C[4]] }));
  s.at(H, () => {
    s.lights.add(0, Y, 70, C[4], 0.7, 0.4); s.lights.add(4, Y, 26, WHITE, 0.8, 0.1);
    spray(s, P.SPARK, 18, 4, Y, { a0: -0.6, a1: 0.6, v0: 180, v1: 420, l0: 0.14, l1: 0.4 });
    spray(s, P.DUST, 12, -10, -2, { a0: -0.4, a1: 0.1, v0: 60, v1: 170, l0: 0.3, l1: 0.6, cols: [C[5], C[4]], s0: 2, s1: 4 });
    for (let i = 0; i < 16; i++) leaf.add(s.R.range(-60, 40), Y + s.R.range(-12, 12), s.R.range(60, 240), s.R.range(-60, 60), s.R.range(0.3, 0.5), { swirl: 9, g: 20, size: s.R.range(0.7, 1.2) });
  });
  s.every(H + 0.14, IN - 0.04, 150, () => gather(s, 0, Y, { d0: 26, d1: 58, T0: 0.1, T1: 0.2, cols: [C[6], C[5]] }));
  s.at(IN, () => {
    s.lights.add(0, Y, 84, C[4], 0.8, 0.45); s.lights.add(0, Y, 30, WHITE, 0.9, 0.12);
    spray(s, P.MOTE, 26, 0, Y, { v0: 60, v1: 200, l0: 0.25, l1: 0.6, cols: [C[5], C[6], C[4]] });
    spray(s, P.VAPOUR, 14, 0, Y, { v0: 30, v1: 120, l0: 0.35, l1: 0.7, cols: [C[6], C[5]], s0: 3, s1: 5 });
    for (let i = 0; i < 26; i++) { const a = s.R.range(0, TAU), v = s.R.range(60, 190); leaf.add(Math.cos(a) * 4, Y + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 20, s.R.range(0.45, 0.72), { swirl: 6, g: 70, size: s.R.range(0.7, 1.4) }); }
  });
  const drill = (p, t, half) => {
    const u = (t - H + 0.06) / 0.42;
    if (u <= 0 || u >= 1) return;
    const head = lerp(-88, 92, ease.outCubic(clamp(u * 1.8))), tail = lerp(-92, 80, ease.inQuad(u)), a = 1 - smooth(0.6, 1, u);
    for (let i = 0; i < 3; i++) ribbon(p, (k) => {
      const x = lerp(tail, head, k), r = 15 * Math.pow(1 - k, 0.6) + 1.5;
      return [x, Y + Math.sin(k * 11 - t * 34 + (i * TAU) / 3) * r];
    }, (k) => (1.2 + 3.2 * Math.sin(Math.PI * k)) * a, (k, v) => C[k > 0.82 ? 7 : v < -0.2 ? 6 : v < 0.4 ? 5 - (i % 2) : 3], (k) => {
      const z = Math.cos(k * 11 - t * 34 + (i * TAU) / 3);
      return (z < 0) === (half === "back") ? a * (half === "back" ? 0.55 : 1) : 0;
    }, 110);
    if (half === "front") { p.glowLine(tail, Y, head, Y, 18, C[4], 0.4 * a); p.glow(head, Y, 16, C[6], 0.6 * a); cut(p, { x0: -84, y0: Y, x1: 92, y1: Y, t0: H - 0.05, grow: 0.06, hold: 0.04, fade: 0.14, w: 3.4, ramp: C, drain: true }, t); }
  };
  return perform(s, meta.duration, {
    back(p, t) {
      drill(p, t, "back");
      const u = (t - IN) / 0.4;
      if (u > 0 && u < 1) { hoop(p, 0, Y, 46 * ease.outCubic(u), 34 * ease.outCubic(u), (1 - u), C, { thick: 2 - u }); hoop(p, 0, Y, 26 * ease.outCubic(u), 40 * ease.outCubic(u), (1 - u) * 0.6, C, { lean: 5 }); }
      const g = (t - H) / 0.5; if (g > 0 && g < 1) { for (let x = -70; x < 70; x += 2) p.dot(x + ((t * 300) % 8), 1 + (x % 3), C[3], (1 - g) * 0.5 * (1 - Math.abs(x) / 80)); }
    },
    front(p, t) {
      const pre = clamp(t / H);
      if (t < H) { sparkle(p, -62, Y, 3 + pre * 8, C[6], C[4], 0.6 * pre); hoop(p, -62, Y, 4, 16 * (1 - pre) + 3, pre, C); }
      drill(p, t, "front");
      if (t > H + 0.14 && t < IN) { const k = seg(t, H + 0.14, IN); p.circle(0, Y, 2 + k * 2, C[6]); p.glow(0, Y, 22 * k, C[5], 0.6 * k); hoop(p, 0, Y, 30 * (1 - k) + 2, 24 * (1 - k) + 2, k * 0.8, C); }
      const u = t - IN;
      if (u > 0 && u < 0.2) { flare(p, 0, Y, 34 * Math.pow(1 - u / 0.2, 1.3), 1 - u / 0.2, C); if (u < 0.06) p.circle(0, Y, 8 - u * 80, WHITE); }
    },
  });
}
