// The flame tongues and embers use the fire recipes adapted from Sprite Fusion's open-source fire
// (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez.
import { hotFirst, noiseFor, flameTongue, looped } from "../fire/_lib.js";
import { world, fit, pool, mix, TAU, WHITE } from "./_kit.js";

export const meta = world({
  name: "Torch", desc: "A carved stone post with a bronze cage holding a tall flame; light runs down the carving and pools on the floor.",
  tags: ["fire", "torch", "dungeon", "loop"], size: [64, 96], origin: [32, 86], duration: 2, loop: true,
  options: { palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], seed: 2 },
});
const D = meta.duration, NL = noiseFor(D);
export function drawBack(p, t, o) {
  const H = hotFirst(fit(o.palette, 9)), fl = 0.8 + 0.2 * NL(t, 8, o.seed);
  pool(p, 0, 1, 26, 9, mix(H[4], H[3], 0.4), 0.2 * fl);
  p.ellipse(0, 0, 9, 3, 0xff100e16, 0.55);
}
export function draw(p, t, o) {
  const H = hotFirst(fit(o.palette, 9)), N = (r, s, off = 0) => NL(t, r, s, off), fl = 0.8 + 0.2 * NL(t, 8, o.seed);
  // post: base, shaft with a lit groove, collar
  p.poly([[-7, 1], [7, 1], [5, -4], [-5, -4]], (x, y) => (y < -2.5 ? 0xff6c6470 : x > 2 ? 0xff2c2834 : 0xff4a4450));
  p.poly([[-3.5, -4], [3.5, -4], [2.6, -28], [-2.6, -28]], (x) => (x < -1.6 ? 0xff5e5864 : x < 1.2 ? 0xff48424e : 0xff2a2632));
  for (let y = -25; y < -5; y += 1) { const g = 0.5 + 0.5 * Math.sin(y * 0.5 - (t / D) * TAU * 2); p.px(-0.5, y, mix(H[6], H[3], g)); if (y % 3 === 0) p.glow(0, y, 4, H[4], 0.1 + 0.16 * g); }
  p.rect(-5, -30, 10, 2, 0xff241c16); p.rect(-5, -30, 10, 1, mix(0xff3c6a9a, H[4], 0.5 * fl));
  p.line(-6, -30, -5, -36, 0xff2a4a6e); p.line(6, -30, 5, -36, 0xff1c3048); p.line(0, -30, 0, -32, 0xff3c6a9a);
  for (const [x, h, w, n] of [[-3, 12, 2.2, 1], [3, 13, 2.2, 2], [0, 21, 3.2, 3]]) flameTongue(p, x, -31, h * (0.85 + 0.25 * N(6, n + 40)), w, N(2, n + 20) * 4, N, n + o.seed, H);
  p.line(-6, -30, -5, -34, 0xff3c6a9a); p.line(5, -30, 5, -34, 0xff22405e);
  looped(t, D, 6, o.seed + 3, (r) => ({ life: r.range(0.9, 1.6), x: r.range(-3, 3), v: r.range(18, 30), w: r.range(0, TAU) }), (q, age) => {
    const u = age / q.life, x = q.x + Math.sin(age * 5 + q.w) * 4 * u, y = -42 - q.v * age;
    p.dot(x, y, u < 0.5 ? H[2] : H[5], 1.3 - u); p.glow(x, y, 4, H[4], 0.3 * (1 - u));
  });
  p.glow(0, -40, 30, mix(H[4], WHITE, 0.15), 0.45 * fl); p.glow(0, -37, 12, H[2], 0.35 * fl);
}
