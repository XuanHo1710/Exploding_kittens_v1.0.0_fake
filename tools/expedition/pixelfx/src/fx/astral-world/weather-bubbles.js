import { world, REGION, fit, TAU, WHITE, clamp, rand } from "./_kit.js";
import { looped } from "../fire/_lib.js";
export const meta = world({ name: "Bubble vent", desc: "A crack on the sea floor breathes out bubbles of many sizes that wobble, catch light and pop, over a shimmer of current.", tags: ["weather", "underwater", "loop"], size: [72, 136], origin: [36, 124], duration: 3.2, loop: true, fps: 14, options: { palette: REGION.underwater, seed: 4 } });
const D = meta.duration;
export function draw(p, t, o) { const C = fit(o.palette, 8), w = (t / D) * TAU;
  p.ellipse(0, 0, 9, 3, (d) => (d > 0.8 ? C[1] : 0xff140a04), 0.85); p.glow(0, -1, 14, C[4], 0.25 + 0.1 * Math.sin(w * 2));
  for (let i = -1; i <= 1; i++) for (let y = 2; y < 86; y++) { const u = y / 86, x = i * (3 + u * 7) + Math.sin(u * 7 - w * 2 + i) * 4 * u; p.blend(x, -y, C[5], 0.16 * (1 - u)); }
  looped(t, D, 24, o.seed, (r) => ({ life: r.range(1.8, 3.1), x: r.range(-5, 5), r: r.pick ? r.pick([0.8, 1.2, 1.8, 2.6, 3.6]) : r.range(0.8, 3.6), a: r.range(2, 8), w: r.range(0, TAU) }), (q, age) => { const u = age / q.life, x = q.x * (1 + u * 2) + Math.sin(age * 3 + q.w) * q.a * u, y = -2 - 108 * Math.pow(u, 1.15), r = q.r * (0.6 + 0.5 * u);
    if (u > 0.95) { for (let i = 0; i < 5; i++) { const g = i / 5 * TAU; p.blend(x + Math.cos(g) * (r + 2), y + Math.sin(g) * (r + 2), WHITE, 0.8); } return; }
    if (r < 1.3) { p.blend(x, y, C[6], 0.9); return; } p.circle(x, y, r, (d, g) => (d > 0.72 ? (Math.cos(g - 0.9) > 0.2 ? C[4] : C[6]) : 0)); p.disc(x, y, r * 0.75, C[4], 0.14); p.px(x - r * 0.4, y - r * 0.45, WHITE); p.glow(x, y, r + 2, C[5], 0.1); }); }
