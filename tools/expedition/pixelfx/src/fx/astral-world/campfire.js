// The flame tongues, puffs and embers use the fire recipes adapted from Sprite Fusion's open-source fire
// (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez.
import { hotFirst, noiseFor, flameTongue, BACK_LAYERS, looped } from "../fire/_lib.js";
import { world, FIRE, fit, pool, mix, TAU, WHITE, rand } from "./_kit.js";

export const meta = world({
  name: "Campfire", desc: "A camp fire in a ring of stones: crossed logs with glowing ends, layered tongues, sparks spiralling up, smoke and a warm pool breathing on the ground.",
  tags: ["fire", "camp", "rest", "loop"], size: [96, 112], origin: [48, 92], duration: 2.4, loop: true,
  options: { palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], seed: 4 },
});
const D = meta.duration, NL = noiseFor(D);
const STONES = Array.from({ length: 12 }, (_, i) => [(i / 12) * TAU + 0.15, 2.6 + rand(i, 5) * 1.6, rand(i, 9)]);

const stone = (p, a, r, j, H, fl) => {
  const x = Math.cos(a) * 17, y = Math.sin(a) * 6.5;
  p.ellipse(x, y, r + 0.8, r * 0.78, (d, g) => (d > 0.82 ? 0xff1a1620 : Math.sin(g) < -0.3 ? (Math.cos(g - a - Math.PI) > 0.2 ? mix(0xff6a5c5a, H[4], 0.4 * fl) : 0xff64606c) : j > 0.5 ? 0xff48424c : 0xff3a3642));
};
const log = (p, x0, y0, x1, y1, H, fl) => {
  p.beam(x0, y0, x1, y1, 5, 0xff0e0c16);
  p.beam(x0, y0 - 0.4, x1, y1 - 0.4, 3.4, (u) => (u < 0.2 ? H[5] : u < 0.36 ? H[6] : u < 0.5 ? 0xff1c2a46 : 0xff22364e));
  p.line(x0, y0 - 1.2, x1, y1 - 1.2, (u) => (u < 0.3 ? H[3] : 0xff3a5674));
  p.glow(x0, y0, 6, H[4], 0.3 * fl);
};
export function drawBack(p, t, o) {
  const H = hotFirst(fit(o.palette, 9)), fl = 0.8 + 0.2 * NL(t, 8, o.seed);
  pool(p, 0, 2, 40, 13, mix(H[4], H[3], 0.4), 0.22 * fl);
  p.ellipse(0, 1, 15, 5.4, (d) => (d < 0.7 ? 0xff0e0c12 : 0xff1c1a20), 0.9);
  for (const [a, r, j] of STONES) if (Math.sin(a) < 0.1) stone(p, a, r, j, H, fl);
}
export function draw(p, t, o) {
  const F = fit(o.palette, 9), H = hotFirst(F), N = (r, s, off = 0) => NL(t, r, s, off), fl = 0.8 + 0.2 * NL(t, 8, o.seed);
  log(p, 3, -3, -13, 2, H, fl); log(p, -3, -3, 13, 2, H, fl); log(p, 1, -2, 1, 5, H, fl);
  for (let i = 0; i < 9; i++) {
    const x = (rand(i, 3) - 0.5) * 16, g = 0.5 + 0.5 * Math.sin((t / D) * TAU * 2 + i * 2.1);
    p.px(x, 1 + (i % 3), g > 0.5 ? H[2] : H[5]); p.glow(x, 1, 4, H[4], 0.2 * g);
  }
  for (const [x, h, w, n] of [[-6, 15, 2.4, 1], [6.5, 16, 2.4, 2], [-2.5, 24, 2.8, 3], [3, 22, 2.8, 4]]) flameTongue(p, x, -1, h * (0.85 + 0.25 * N(5, n + 40)), w, N(2, n + 20) * 5, N, n, H, BACK_LAYERS);
  for (const [x, h, w, n] of [[-5, 13, 2.6, 5], [5, 14, 2.6, 6], [0, 27, 4, 7]]) flameTongue(p, x, 1, h * (0.85 + 0.22 * N(6, n + 40)), w, N(2, n + 20) * 4, N, n, H);
  looped(t, D, 9, o.seed + 3, (r) => ({ life: r.range(1.1, 2), x: r.range(-6, 6), v: r.range(20, 36), a: r.range(3, 7), w: r.range(0, TAU) }), (q, age) => {
    const u = age / q.life, x = q.x + Math.sin(age * 4 + q.w) * q.a * u, y = -12 - q.v * age;
    p.dot(x, y, u < 0.4 ? H[1] : u < 0.7 ? H[3] : H[5], 1.4 - u); p.glow(x, y, 4, H[4], 0.35 * (1 - u));
  });
  looped(t, D, 5, o.seed + 9, (r) => ({ life: r.range(1.8, 2.4), x: r.range(-4, 4), w: r.range(0, TAU) }), (q, age) => {
    const u = age / q.life;
    p.disc(q.x + Math.sin(age * 1.6 + q.w) * 5 * u, -26 - age * 18, 2.4 + u * 4.5, 0xff4a4450, 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  });
  for (const [a, r, j] of STONES) if (Math.sin(a) >= 0.1) stone(p, a, r, j, H, fl);
  p.glow(0, -10, 34, mix(H[4], WHITE, 0.15), 0.42 * fl); p.glow(0, -6, 14, H[2], 0.35 * fl);
}
