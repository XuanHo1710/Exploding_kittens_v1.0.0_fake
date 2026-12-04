// Kai · Vòng Cát Lớn: vòng đao nằm ngang nở dần, sóng cát dựng như vành cồn.
import { meta as M, PALS, stage, perform, fit, crescent, groundRing, spray, ribbon, pool, P, B, clamp, ease, smooth, sparkle, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Kai great sand ring", "Hai lưỡi đao chạy vòng quanh mặt đất, vành cát dựng lên như cồn rồi sập ra ngoài.", [256, 128], [128, 96], 1.5, PALS.kai, { hit: 0.3, seed: 8 });
export function create(o) {
  const C = fit(o.palette, 8), S = fit(PALS.sand, 5), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]] }), H = 0.3, SY = 0.3;
  const rad = (t) => 26 + 84 * ease.outCubic(clamp((t - 0.02) / 0.55));
  s.every(0, 0.62, 190, () => { const g = s.t * 13 + (s.R.chance(0.5) ? Math.PI : 0) - s.R.range(0, 0.6), r = rad(s.t); s.ps.spawn(P.GRIT, Math.cos(g) * r, Math.sin(g) * r * SY - 2, -Math.sin(g) * 90 + Math.cos(g) * 60, -s.R.range(30, 150), s.R.range(0.4, 0.8), s.R.pick([S[2], S[3], S[4], C[5]]), s.R.chance(0.25) ? 2 : 1); });
  s.every(0.02, 0.62, 40, () => { const g = s.R.range(0, TAU), r = rad(s.t); s.ps.spawn(P.DUST, Math.cos(g) * r, Math.sin(g) * r * SY - 3, Math.cos(g) * 70, -s.R.range(5, 26), s.R.range(0.5, 0.85), s.R.pick([S[3], S[2]]), s.R.range(3, 6)); });
  s.at(H, () => { s.lights.add(0, -8, 96, C[4], 0.5, 0.4); spray(s, P.SPARK, 20, 0, -6, { v0: 180, v1: 360, l0: 0.2, l1: 0.5, sy: 0.35 }); });
  const wall = (p, t, half) => {
    const u = t / 0.95; if (u >= 1) return; const r = rad(t), a = 1 - smooth(0.55, 1, u), hh = 20 * Math.sin(Math.PI * Math.pow(u, 0.55));
    for (let g = 0; g < TAU; g += 0.55 / r) { if ((Math.sin(g) < 0) !== (half === "back")) continue; const lead = ((g - t * 13) % Math.PI + Math.PI * 4) % Math.PI, h = hh * (0.5 + 0.75 * Math.exp(-(Math.PI - lead) * 1.1) + 0.3 * noise(g * 7, 3)), x = Math.cos(g) * r, y = Math.sin(g) * r * SY; for (let q = 0; q < h; q++) { const v = q / h; p.dot(x + Math.cos(g) * v * v * 5, y - q, half === "back" ? S[v > 0.8 ? 3 : 1] : S[clamp(Math.round(v * 3.4 + noise(g * 22, q >> 2) * 0.9), 0, 4)], a * (1.25 - v * 0.8)); } }
  };
  const blades = (p, t, half) => { if (t > 0.66) return; for (const off of [0, Math.PI]) { const r = rad(t), g1 = t * 13 + off; ribbon(p, (k) => { const g = g1 - 1.7 * (1 - k); return [Math.cos(g) * r, Math.sin(g) * r * SY - 13]; }, (k) => 9 * Math.pow(Math.sin(Math.PI * Math.pow(k, 2)), 0.7), (k, v) => C[clamp(Math.round(6.6 - (1 - k) * 4 - (v + 1) * 0.9), 1, 7)], (k) => ((Math.sin(g1 - 1.7 * (1 - k)) < 0) === (half === "back") ? clamp(k * 2.4) * (1 - smooth(0.52, 0.66, t)) : 0), 60); if ((Math.sin(g1) < 0) === (half === "back")) { const x = Math.cos(g1) * r, y = Math.sin(g1) * r * SY - 13; p.glow(x, y, 22, C[5], 0.5); if (half === "front") sparkle(p, x, y, 6, C[7], C[5], 0.6); } } };
  return perform(s, meta.duration, { back(p, t) { pool(p, 0, 0, 100, C[2], 0.25 * clamp(t * 4) * (1 - smooth(0.6, 1.1, t))); wall(p, t, "back"); blades(p, t, "back"); }, front(p, t) { wall(p, t, "front"); blades(p, t, "front"); for (const half of ["back", "front"]) { const u = (t - 0.6) / 0.4; if (u > 0 && u < 1) groundRing(p, half, 112 + 14 * u, 5 * (1 - u) + 1, 1 - u, C, { sy: SY }); } } });
}
