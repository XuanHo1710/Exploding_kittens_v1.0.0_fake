// Karen · Nét Nắng: một nét cọ sơn to bản quét qua, sơn bắn giọt và chảy xuống.
import { meta as M, PALS, stage, perform, fit, ribbon, spray, shatter, gather, P, B, clamp, ease, smooth, seg, sparkle, lerp, rand, noise, mix, TAU, WHITE } from "./_lib.js";
export const meta = M("Karen brush stroke", "Nét cọ ba màu quét chéo, sợi lông cọ hằn rõ, giọt sơn văng và chảy dài.", [152, 120], [72, 98], 1.2, PALS.karen, { hit: 0.16, seed: 6 });
export function create(o) {
  const G = fit(PALS.karenGold, 6), RD = fit(PALS.karenRed, 6), BL = fit(PALS.karenBlue, 6), s = stage(o, { sparks: [WHITE, G[4], G[3], RD[3]] }), H = 0.16;
  const path = (u) => [lerp(-60, 60, u), -56 + 46 * u + 9 * Math.sin(u * 6.2 - 0.6) - 8 * u * u];
  const drips = Array.from({ length: 11 }, (_, i) => ({ u: 0.12 + i * 0.075, off: s.R.range(0, 6), L: s.R.range(8, 26), t0: s.R.range(0.22, 0.45), r: s.R.int(0, 2) }));
  s.at(H, () => {
    s.lights.add(10, -34, 54, G[3], 0.6, 0.35);
    for (const [Rm, n] of [[G, 14], [RD, 9], [BL, 9]]) shatter(s, n, 24, -32, { a0: -1.6, a1: 0.7, v0: 80, v1: 270, kind: B.DRIP, cols: [Rm[3], Rm[4], Rm[2]], g: 0.75, l0: 0.5, l1: 0.9, jx: 26, jy: 8 });
    spray(s, P.MOTE, 12, 30, -32, { a0: -1, a1: 0.6, v0: 60, v1: 190, l0: 0.2, l1: 0.45, cols: [G[4], RD[4], BL[4]] });
    spray(s, P.STAR, 7, 0, -34, { v0: 6, v1: 30, l0: 0.3, l1: 0.6, cols: [G[5]], s0: 1, s1: 2.6, jx: 40, jy: 14 });
  });
  const band3 = [[RD, -7, 11], [BL, 6.5, 10], [G, -0.5, 12]];
  return perform(s, meta.duration, {
    front(p, t) {
      const pre = clamp(t / H);
      if (t < H) { for (const [Rm, off] of band3) { const [x, y] = path(0); p.circle(x - 4 + Math.cos(t * 22 + off) * 9 * (1 - pre), y + off * 0.5 + Math.sin(t * 22 + off) * 9 * (1 - pre), 1.5 + pre * 1.6, Rm[3]); p.glow(x, y, 14, Rm[3], 0.3 * pre); } }
      const u = t - H + 0.05;
      if (u <= 0) return;
      const head = ease.outCubic(clamp(u / 0.13)), dry = smooth(0.55, 1.02, u);
      if (dry < 1) for (const [Rm, off, w] of band3) {
        ribbon(p, (k) => { const [x, y] = path(k); return [x, y + off + Math.sin(k * 7 + off) * 1.2]; }, (k) => w * (0.75 + 0.45 * noise(k * 9, off | 0)) * Math.pow(Math.sin(Math.PI * clamp(k * 0.9 + 0.09)), 0.4), (k, v) => {
          const bristle = noise(v * 3.4 + off, 5) + 0.35 * noise(k * 14, off | 0), shade = clamp(Math.round(3 + bristle * 1.4 - (v > 0.5 ? 1 : 0) + (v < -0.6 ? 1 : 0) + (u < 0.12 && k > head - 0.15 ? 2 : 0)), 1, 5);
          return Rm[shade];
        }, (k) => (k > head ? 0 : (1.2 - dry * (1.1 + 0.5 * noise(k * 22, 9))) * (k > 0.72 && noise(off * 2.7 + k * 2, 3) * 0.5 + (k - 0.72) * 2.6 > 0.55 ? 0.35 : 1)), 120);
      }
      for (const d of drips) { const k = clamp((t - d.t0) / 0.35); if (k <= 0 || d.u > head) continue; const [Rm] = band3[d.r], [x, y0] = path(d.u), y1 = y0 + 8 + d.L * ease.outQuad(k), a = 1 - smooth(0.7, 1.02, t); for (let y = y0 + 6; y < y1; y++) p.dot(x + d.off - 3, y, Rm[3], a); p.dot(x + d.off - 3, y1, Rm[4], a); p.dot(x + d.off - 4, y1, Rm[3], a); p.dot(x + d.off - 2, y1, Rm[2], a); }
      if (head < 1 || u < 0.2) { const [x, y] = path(head); p.glow(x, y, 30, G[3], 0.6 * (1 - u / 0.2)); if (u < 0.16) sparkle(p, x, y, 8 * (1 - u / 0.16), G[5], G[3], 0.7); }
      for (let k = 0; k < head; k += 0.1) { const [x, y] = path(k); p.glow(x, y, 15, G[3], 0.16 * (1 - dry)); }
    },
  });
}
