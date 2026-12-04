// Nerio · Dây Sóng Ngược: năm dây đàn nước căng dọc sân, gảy một tiếng thì sóng dâng theo từng dây.
import { meta as M, PALS, stage, perform, fit, ribbon, column, spray, shatter, groundRing, pool, note, P, B, clamp, ease, smooth, seg, sparkle, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Nerio riptide chord", "Năm dây đàn nước dựng lên, rung bần bật khi gảy, rồi một con sóng cuộn kéo ngược qua sân.", [256, 136], [128, 108], 1.6, PALS.nerio, { hit: 0.34, seed: 9 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[3] }), H = 0.34, xs = [-72, -36, 0, 36, 72];
  xs.forEach((x, i) => s.at(H + i * 0.035, () => { s.lights.add(x, -34, 40, C[4], 0.5, 0.3); shatter(s, 8, x, -40, { a0: -Math.PI, a1: Math.PI, v0: 40, v1: 150, kind: B.DRIP, cols: [C[6], C[5]], jy: 30, g: 0.6 }); }));
  s.every(H + 0.08, 0.95, 120, () => { const k = clamp((s.t - H - 0.06) / 0.62), x = lerp(116, -112, k), v = s.R.next(); s.bits.add({ kind: B.DRIP, x: x + s.R.range(-8, 14), y: -s.R.range(20, 52), vx: -s.R.range(20, 120), vy: -s.R.range(10, 120), g: 0.7, life: 0.9, c: s.R.pick([C[6], C[7], C[5]]) }); if (v < 0.3) s.ps.spawn(P.VAPOUR, x, -4, s.R.range(20, 70), -s.R.range(4, 30), s.R.range(0.4, 0.7), C[6], s.R.range(3, 5)); });
  const wave = (p, t, half) => { // sóng cuộn bạc đầu, chạy từ phải sang trái (kéo ngược về)
    const u = (t - H - 0.06) / 0.72; if (u <= 0 || u >= 1) return; const cx = lerp(104, -104, u) + (half === "back" ? 16 : 0), hh = (half === "back" ? 50 : 62) * Math.sin(Math.PI * Math.pow(u, 0.7)), base = half === "back" ? -5 : 4, dim = half === "back" ? 1 : 0;
    const top = (d) => hh * Math.pow(clamp(1 - d), 1.35), curl = (k) => { const g = -0.25 - k * 3.9, r = 1 - k * 0.42; return [cx + 4 - 15 * (hh / 62) + Math.cos(g) * 15 * r * (hh / 62), base - hh * 0.74 + Math.sin(g) * hh * 0.27 * r]; };
    p.shade(cx - 18, base - hh - 2, cx + 100, base + 1, (x, y, out) => {
      const d = (x - cx) / 96, up = base - y, face = d < 0 ? hh * 0.7 * Math.pow(clamp(1 + (x - cx) / 14), 2.6) : top(d); if (up < 0 || up > face) return;
      const v = up / Math.max(1, hh), flow = noise(v * 9 + d * 5 - t * 9, 4) * 0.5 + noise(x * 0.16 + t * 6, (up / 5) | 0) * 0.4, edge = face - up < 2.4;
      out.c = edge ? C[7 - dim] : C[clamp(Math.round(2.6 - dim + v * 2.2 + flow * 1.7 - d * 1.2), 0, 7)]; out.a = (1.25 - Math.max(0, d) * 1.1) * clamp((126 - x) / 24); if (edge) { out.k = 0.3; out.l = C[4]; }
    });
    ribbon(p, curl, (k) => 7.5 * Math.pow(1 - k, 0.6) * (hh / 62) + 1, (k, v) => C[clamp(Math.round((v < -0.2 ? 7 : v < 0.45 ? 5 : 3) - dim - k * 1.2), 1, 7)], () => 1.1, 60);
    const [fx, fy] = curl(0.25); for (let i = 0; i < 7; i++) { const [x, y] = curl(i * 0.13); p.circle(x + Math.sin(t * 20 + i * 2) * 1.5, y, 2.4 + (i % 2), C[7 - dim]); } p.glow(fx, fy, 26, C[5], 0.4 * (hh / 62));
  };
  const strings = (p, t, half) => xs.forEach((x, i) => { if ((i % 2 === 0) !== (half === "front")) return; const rise = ease.outCubic(clamp((t - i * 0.035) / 0.16)), a = 1 - smooth(0.72 + i * 0.04, 0.95 + i * 0.04, t); if (a <= 0) return; const u = t - H - i * 0.035, amp = u > 0 ? 9 * Math.exp(-u * 5) : t > H - 0.12 ? 5 * seg(t, H - 0.12, H) : 0, top = -86 * rise; ribbon(p, (k) => { const y = lerp(0, top, k), w = Math.sin(Math.PI * k); return [x + w * (u > 0 ? Math.sin(u * 95 + k * 2) * amp : -amp), y]; }, () => 2.6, (k, v) => C[v < -0.1 ? 7 : v < 0.5 ? 5 : 3], () => a, 70); p.glowLine(x, 0, x, top, 9, C[4], 0.3 * a); if (rise >= 1 && u > 0 && u < 0.2) sparkle(p, x, -42, 8 * (1 - u / 0.2), C[7], C[5], 0.6); for (let q = 0; q < 2; q++) { const ph = (t * 2 + q * 0.5 + i * 0.2) % 1; p.dot(x, top * ph, WHITE, a); } });
  return perform(s, meta.duration, {
    back(p, t) { pool(p, 0, 0, 110, C[3], 0.22 * clamp(t * 4) * (1 - smooth(0.9, 1.4, t))); xs.forEach((x, i) => { const k = (t - H - i * 0.035) / 0.5; if (k > 0 && k < 1) groundRing(p, "back", 26 * ease.outCubic(k), 2.5, 1 - k, C, { x }); }); strings(p, t, "back"); wave(p, t, "back"); },
    front(p, t) { strings(p, t, "front"); wave(p, t, "front"); xs.forEach((x, i) => { const u = t - H - i * 0.035; if (u > 0 && u < 0.5) { groundRing(p, "front", 26 * ease.outCubic(u / 0.5), 2.5, 1 - u / 0.5, C, { x }); note(p, x - 2 + Math.sin(u * 8 + i) * 4, -88 - u * 20, C[6], i % 2, 1 - u * 1.6); } }); },
  });
}
