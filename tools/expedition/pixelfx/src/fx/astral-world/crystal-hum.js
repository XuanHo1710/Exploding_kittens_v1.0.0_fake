import { world, REGION, fit, pool, mix, TAU, WHITE, softRing } from "./_kit.js";
import { crystal, sparkle } from "../../core/index.js";
import { looped } from "../fire/_lib.js";
export const meta = world({ name: "Crystal hum", desc: "A resonating crystal cluster: light climbs each facet in turn, rings of sound lie out on the floor, dust turns round it.", tags: ["crystal", "puzzle", "loop"], size: [88, 88], origin: [44, 68], duration: 2.4, loop: true, fps: 16, options: { palette: REGION.aurora, seed: 3 } });
const D = meta.duration, S = [[-11, 1, 15, 7, -4, 1], [10, 1, 18, 7, 4, 2], [-5, 3, 24, 8, -2, 3], [5, 4, 20, 8, 3, 4], [0, 5, 34, 10, 0, 0]];
export function drawBack(p, t, o) { const C = fit(o.palette, 8); pool(p, 0, 3, 28, 10, C[4], 0.24); for (let i = 0; i < 2; i++) { const u = ((t / D) * 2 + i * 0.5) % 1; softRing(p, 0, 3, 8 + 26 * u, 0.42, 2, [C[3], C[4], C[5]], (1 - u) * 0.6); } }
export function draw(p, t, o) { const C = fit(o.palette, 8), w = (t / D) * TAU;
  for (const [x, y, h, ww, l, i] of S) { const g = (t / D + i * 0.2) % 1; crystal(p, x, y, h, ww, l, C, { glint: g < 0.5 ? g * 2 : -1 }); p.glow(x + l * 0.5, y - h * 0.5, 10, C[4], 0.16 + 0.16 * Math.max(0, Math.sin(w + i))); }
  looped(t, D, 9, o.seed, (r) => ({ life: r.range(1.4, 2.2), a: r.range(0, TAU), r: r.range(16, 26), y: r.range(2, 8) }), (q, age) => { const u = age / q.life, a = q.a + age * 1.8, al = Math.sin(Math.PI * u), x = Math.cos(a) * q.r, y = -q.y - 32 * u + Math.sin(a) * 6; p.dot(x, y, C[6], al * 1.4); p.glow(x, y, 4, C[5], 0.35 * al); });
  const b = Math.max(0, Math.sin(w)) ** 6; if (b > 0.05) sparkle(p, 0, -27, 7 * b, C[6], C[4], 0.5 * b); p.glow(0, -18, 26, C[4], 0.18 + 0.08 * Math.sin(w)); }
