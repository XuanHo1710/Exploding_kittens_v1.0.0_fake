import { stage, gather, orbit, rise, pool, flash, shock, scraps, clamp, ease, smooth, noise, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, LEAF, antlers } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan gather", desc: "Wind and leaves spiral up from the meadow into a crown of shining antlers that swells, pulses and holds its breath.",
  size: [256, 272], origin: [128, 240], duration: 1.7, hit: 1.1, options: { palette: MOSS, seed: 51 },
}, (k) => {
  const S = fit(SAP, 8), L = fit(LEAF, 4);
  const swirl = (p, back) => { const t = k.t, g = clamp(t / 0.3) * (1 - smooth(1.15, 1.5, t)); for (let i = 0; i < 90; i++) { const o = orbit(i, 90, t, { r: 112, h: 190, lift: 0.9, sy: 0.24, seed: 9, spin: 6 }), q = 1 - 0.75 * (-o.y / 190); if ((o.z < 0) !== back) continue; p.line(o.x * q, o.y, o.x * q - Math.sin(o.a) * 7 * q, o.y + 3, L[back ? 1 : 2], g); p.px(o.x * q, o.y, L[3]); } };
  k.back(0, 1.5, (p, u, t) => { swirl(p, true); pool(p, 0, 2, 120, 34, k.C[4], 0.5 * clamp(t / 0.4) * (1 - smooth(1.2, 1.6, t))); for (let j = 0; j < 4; j++) { const q = (t * 1.1 + j / 4) % 1;  for (let a = 0; a < TAU; a += 0.03) p.dot(Math.cos(a) * 118 * (1 - q), Math.sin(a) * 118 * (1 - q) * 0.22, k.C[5], q * 0.8 * (1 - smooth(1.1, 1.3, t))); } });
  k.front(0, 1.5, (p) => swirl(p, false));
  k.front(0.2, 1.64, (p, u, t) => { const g = ease.outCubic(clamp((t - 0.2) / 0.8)), b = 1 + 0.06 * Math.sin(t * 16), f = 1 - smooth(1.4, 1.62, t); antlers(p, 0, -120, 78 * b, g, S, f, 3.4); p.glow(0, -150, 100, S[4], 0.45 * g * f); });
  gather(k, 0.1, 1.05, 0, -130, { d: [70, 120], rate: 110, sy: 0.9, cols: [k.C[5], S[5], k.C[6]] });
  flash(k, 1.1, 0, -150, 54, { ramp: S });
  shock(k, 1.1, { y: 2, r: 120, dur: 0.5, th: 8, sy: 0.22, ramp: S });
  scraps(k, 1.1, "leaf", 0, -150, { n: 22, spread: PI, v: [60, 180], s: [3, 5.5], c: LEAF, g: 0.1, sway: 30, life: [0.45, 0.58] });
  rise(k, 0.2, 1.3, 40, { w: 70, cols: [S[5], k.C[6]], v: [40, 110] });
});
