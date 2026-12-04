import { world, stage, burstAt, P, B, TAU, WHITE, REGION, clamp, thin } from "./_kit.js";
export const meta = world({ name: "Fish strike", desc: "A float dips, rings spread, then the line pulls a fish out in an arc of water: crown splash, droplets, a glint on its side.", tags: ["gather", "fish", "water", "one-shot"], size: [112, 112], origin: [56, 88], duration: 1.8, options: { palette: REGION.underwater, seed: 5 } });
const HIT = 0.42;
export const create = (o) => stage(o, 8, {
  cues: [[0, (k) => k.ring(0, 0, 2, 14, 0.5, 1.6, 0.4)], [0.2, (k) => k.ring(0, 0, 2, 18, 0.5, 1.6, 0.4)],
    [HIT, (k) => { k.lights.add(0, -8, 34, k.C[5], 0.45, 0.35); k.ring(0, 0, 4, 34, 0.7, 3, 0.4); k.ring(0, 0, 3, 22, 0.6, 2, 0.4);
      for (let i = 0; i < 26; i++) { const g = k.R.range(0, TAU), v = k.R.range(18, 60); k.bits.add({ kind: B.DRIP, x: Math.cos(g) * 5, y: Math.sin(g) * 2, vx: Math.cos(g) * v, vy: -k.R.range(90, 210), c: [k.C[6], k.C[5], WHITE][i % 3], g: 0.55, life: 1 }); }
      burstAt(k, P.VAPOUR, 6, 0, -2, { v0: 12, v1: 34, sy: 0.4, life: [0.4, 0.8], col: k.C[6], size: [2, 4] }); }],
    [1.12, (k) => { k.ring(12, 1, 2, 18, 0.55, 2, 0.4); burstAt(k, P.STAR, 5, 12, -8, { v0: 10, v1: 30, life: [0.3, 0.5], col: WHITE, size: [1, 2] }); }]],
  back(p, t, k) { // crown of water
    const a = t - HIT; if (a > 0 && a < 0.4) { const u = a / 0.4, h = 15 * Math.sin(Math.PI * Math.min(1, u * 1.15)), r = 7 + 9 * u; for (let i = 0; i < 18; i++) { const g = i / 18 * TAU, x = Math.cos(g) * r, y = Math.sin(g) * r * 0.4; p.line(x, y, x * 1.15, y - h * (0.7 + 0.3 * (i % 2)), (v) => (v > 0.7 ? WHITE : v > 0.35 ? k.C[6] : k.C[5]), 0.9 - u * 0.7); } } },
  draw(p, t, k) {
    if (t < HIT) { const b = Math.sin(t * 22) * 1.4 + (t > 0.3 ? (t - 0.3) * 40 : 0); if (b < 4) { p.circle(0, -2 + b, 2, (d, g) => (Math.sin(g) < 0 ? 0xff4a5cf2 : WHITE)); } }
    const a = (t - HIT) / 0.7;
    if (a > 0 && a < 1) { // the fish leaping
      const x = -8 + 20 * a, y = -44 * Math.sin(Math.PI * a), ang = Math.atan2(-44 * Math.PI * Math.cos(Math.PI * a), 20), ca = Math.cos(ang), sa = Math.sin(ang), wag = Math.sin(t * 34) * 0.5;
      p.shade(x - 11, y - 11, x + 11, y + 11, (px, py, out) => { const u = (px - x) * ca + (py - y) * sa, v = -(px - x) * sa + (py - y) * ca - (u < 0 ? u * u * 0.03 * wag : 0);
        const body = (u / 7) ** 2 + (v / 3.1) ** 2, tail = u < -5 && u > -10 && Math.abs(v) < (-u - 5) * 0.8 + 0.6;
        if (body > 1.12 && !tail) return; if (body > 0.86 && !tail) return k.C[1]; if (tail) return u < -8.4 ? k.C[4] : k.C[3];
        if (u > 3.4 && u < 5 && v > -1.4 && v < 0) return 0xff140a08; out.k = 0.1; return v < -1 ? k.C[3] : v < 0.4 ? k.C[4] : k.C[6]; });
      if (a > 0.4 && a < 0.55) p.glow(x, y, 14, WHITE, 0.7);
      thin(p, x + ca * 7, y + sa * 7, 26, -60, 0xffe8f6ff, 0.35);
    }
  },
});
