import { world, stage, burstAt, gatherAt, P, TAU, WHITE, clamp, REGION, softRing } from "./_kit.js";
export const meta = world({ name: "Pick herb", desc: "Stems part, leaves spiral up in a ring, pollen glows and gathers into one bright seed that blinks out.", tags: ["gather", "herb", "berry", "mushroom", "one-shot"], size: [96, 104], origin: [48, 84], duration: 1.7, options: { palette: REGION.meadow, pollen: "#fff0a0", seed: 6 } });
export const create = (o) => { const L = [];
  return stage(o, 8, { sparks: ["#fff6c0", "#ffe07a", "#c0c850", "#6a8a30"],
    setup(k) { for (let i = 0; i < 11; i++) L.push({ g: i / 11 * TAU, r0: k.R.range(3, 8), r1: k.R.range(12, 24), h: k.R.range(18, 44), d: k.R.range(0, 0.18), w: k.R.range(3, 5.5), s: i % 3 }); },
    cues: [[0.04, (k) => { k.lights.add(0, -8, 30, k.C[4], 0.45, 0.4); k.ring(0, 0, 3, 22, 0.45, 2.5, 0.4); burstAt(k, P.DUST, 5, 0, -1, { v0: 10, v1: 28, sy: 0.3, life: [0.3, 0.5], col: "#7c6a44", size: [1.6, 3] }); }],
      [0.3, (k) => burstAt(k, P.EMBER, 12, 0, -14, { v0: 6, v1: 26, up: 14, life: [0.6, 1.1], col: o.pollen, size: 1 })],
      [0.75, (k) => gatherAt(k, 0, -34, 14, 22, 0.38, k.C[6])],
      [1.13, (k) => { k.lights.add(0, -34, 20, o.pollen, 0.4, 0.25); burstAt(k, P.STAR, 7, 0, -34, { v0: 14, v1: 46, life: [0.25, 0.45], col: [WHITE, k.C[6]], size: [1, 2.4] }); }]],
    draw(p, t, k) {
      for (const l of L) { const a = t - l.d; if (a < 0 || a > 1.05) continue; const u = a / 1.05, e = 1 - (1 - u) ** 2.2, g = l.g + e * 4.2, r = l.r0 + (l.r1 - l.r0) * e * (1 - u * 0.5), x = Math.cos(g) * r, y = -4 - l.h * e + Math.sin(g) * r * 0.35, al = clamp((1 - u) * 3), tw = Math.sin(a * 9 + l.g);
        const dx = Math.cos(g + 1.4) * l.w * 0.5, dy = Math.sin(g + 1.4) * l.w * 0.3 + tw;
        p.line(x - dx, y - dy, x + dx, y + dy, k.C[3 + l.s], al); p.line(x - dx * 0.6, y - dy * 0.6 - 1, x + dx, y + dy - 1, k.C[4 + l.s], al); p.dot(x + dx, y + dy, k.C[6], al); }
      if (t > 0.72 && t < 1.2) { const u = clamp((t - 0.72) / 0.4); p.circle(0, -34, 0.8 + 1.4 * u, (d) => (d < 0.5 ? WHITE : k.C[6])); p.glow(0, -34, 14, k.C[5], 0.5 * u); }
    } }); };
