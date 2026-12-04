// Karen · Bình Minh Trên Vải (tuyệt kỹ): cọ khổng lồ kéo một dải bình minh sau lưng đội, mặt trời mọc, mưa giọt màu lành.
import { meta as M, PALS, stage, perform, fit, ribbon, spray, shatter, gather, pool, orb, rays, groundRing, P, B, clamp, ease, smooth, seg, sparkle, lerp, rand, noise, fbm, TAU, WHITE, hex, mix } from "./_lib.js";
export const meta = M("Karen dawn canvas", "Cọ kéo bốn dải màu bình minh lên không, mặt trời vẽ tay mọc lên giữa tia nắng, giọt màu rơi thành mưa ấm.", [288, 192], [144, 166], 2.7, PALS.karen, { hit: 0.8, seed: 3, tags: ["ultimate"] });
export function create(o) {
  const C = fit(o.palette, 8), RD = fit(PALS.karenRed, 6), G = fit(PALS.karenGold, 6), BL = fit(PALS.karenBlue, 6), VI = ["#24104a", "#4a2684", "#7e4cc0", "#b082e6", "#dcbcfa", "#f6eaff"].map(hex);
  const s = stage(o, { sparks: [WHITE, G[4], G[3], RD[3]], haze: C[2] }), H = 0.8, OUT = 1.75;
  const rows = [[VI, -116, 0.0], [BL, -100, 0.1], [RD, -84, 0.2], [G, -68, 0.3]];
  const path = (i) => (u) => { const x = lerp(-118, 118, i % 2 ? 1 - u : u); return [x, rows[i][1] - 22 * Math.cos((x / 118) * 1.2) + 14 + Math.sin(x * 0.06 + i * 2) * 2.5]; };
  rows.forEach(([Rm, , t0], i) => s.every(t0, t0 + 0.24, 80, (_, k) => { const [x, y] = path(i)(k); s.ps.spawn(P.MOTE, x, y, s.R.range(-50, 50), s.R.range(-30, 70), 0.4, s.R.pick([Rm[3], Rm[4], Rm[5]]), 0.8); if (s.R.chance(0.5)) s.bits.add({ kind: B.DRIP, x, y: y + 6, vx: s.R.range(-20, 20), vy: 20, g: 0.5, life: 0.9, c: Rm[3] }); }));
  s.at(H, () => { s.lights.add(0, -70, 130, C[4], 0.7, 0.9); s.lights.add(0, -70, 60, WHITE, 0.6, 0.16); spray(s, P.SPARK, 30, 0, -70, { v0: 110, v1: 330, l0: 0.25, l1: 0.6 }); spray(s, P.STAR, 16, 0, -80, { v0: 4, v1: 30, l0: 0.5, l1: 1, cols: [C[6], WHITE], s0: 1, s1: 3, jx: 100, jy: 34 }); });
  s.every(H + 0.1, OUT + 0.1, 60, () => { const Rm = s.R.pick([RD, G, BL, VI]); s.ps.spawn(P.MOTE, s.R.range(-116, 116), -s.R.range(70, 120), s.R.range(-6, 6), s.R.range(80, 130), s.R.range(0.5, 0.8), s.R.pick([Rm[3], Rm[4]]), 0.8); });
  s.every(H + 0.3, OUT + 0.3, 30, () => s.ps.spawn(P.STAR, s.R.range(-110, 110), -s.R.range(2, 26), 0, -s.R.range(14, 34), s.R.range(0.4, 0.8), s.R.pick([G[4], RD[4], BL[4]]), s.R.range(0.6, 1.8)));
  return perform(s, meta.duration, { hold: 12,
    back(p, t) {
      const out = smooth(OUT, OUT + 0.6, t);
      // bầu trời vẽ tay giữa các dải: rất mờ
      rows.forEach(([Rm, , t0], i) => {
        const u = t - t0; if (u <= 0 || out >= 1) return;
        const head = ease.inOutQuad(clamp(u / 0.26)), P2 = path(i);
        ribbon(p, P2, (k) => (22 + 5 * noise(k * 7, i * 3 + 1)) * Math.pow(Math.sin(Math.PI * clamp(k * 0.96 + 0.02)), 0.3), (k, v) => Rm[clamp(Math.round(3.1 + noise(v * 4 + i * 3, 11) * 1.5 + noise(k * 26, i + 4) * 0.7 - v * 0.7 + (t > H ? 0.7 * Math.exp(-(((k - 0.5) * 3.2) ** 2)) : 0)), 1, 5)], (k) => (k > head ? 0 : 1.3 - out * (1.35 + 0.5 * noise(k * 14, i)) - (k > 0.9 || k < 0.1 ? 0.6 : 0)), 120);
        if (head < 1) { const [x, y] = P2(head); p.glow(x, y, 34, Rm[4], 0.6); }
      });
      const rise = ease.outBack(clamp((t - H + 0.12) / 0.4), 1.4), a = 1 - out;
      if (t > H - 0.12 && a > 0) {
        const y = lerp(-40, -78, rise);
        rays(p, 0, y, 27, 92 * clamp(rise), 14, t * 0.35, C.slice(0, 7), a * 0.9, 6, 7);
        orb(p, 0, y, 22 * clamp(rise, 0, 1.1), G, { k: a * 1.2, rim: 2, halo: 0.45 });
        for (let g = 0; g < TAU; g += 0.02) { const r = 27 + Math.sin(g * 9 + t * 3) * 1.6; p.dot(Math.cos(g) * r, y + Math.sin(g) * r, RD[3], a * clamp(rise)); }
      }
      pool(p, 0, 0, 120, C[3], 0.2 * a * clamp((t - H) * 4));
    },
    front(p, t) {
      rows.forEach(([Rm, , t0], i) => { const u = t - t0; if (u > 0 && u < 0.26) { const [x, y] = path(i)(ease.inOutQuad(u / 0.26)); const d = i % 2 ? 1 : -1; // đầu cọ
        p.beam(x, y, x - d * -10, y - 20, 4, C[2]); p.beam(x, y + 4, x - d * -3, y - 5, 9, Rm[3]); p.circle(x, y + 2, 5, Rm[4]); sparkle(p, x, y, 6, Rm[5], Rm[3], 0.6); } });
      const u = (t - H) / 0.6;
      if (u > 0 && u < 1) for (const half of ["back", "front"]) groundRing(p, half, 124 * ease.outCubic(u), 7 * (1 - u) + 1.5, (1 - u) * 0.9, C, { hot: u < 0.15 });
    },
  });
}
