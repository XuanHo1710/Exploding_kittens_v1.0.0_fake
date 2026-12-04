import { world, GOLD, ASTRAL, fit, pool, rune, core, mix, TAU, WHITE, softRing, dial } from "./_kit.js";
import { looped } from "../fire/_lib.js";
export const meta = world({ name: "Anchor glow", desc: "A lit waystation: a slow star over a floor compass, two counter-turning rings of ticks, gold dust falling upward.", tags: ["anchor", "rest", "loop"], size: [96, 96], origin: [48, 76], duration: 4, loop: true, fps: 12, options: { palette: GOLD, seed: 6 } });
const D = meta.duration;
export function drawBack(p, t, o) { const C = fit(o.palette, 8), w = (t / D) * TAU; pool(p, 0, 0, 34, 13, C[4], 0.2 + 0.04 * Math.sin(w)); softRing(p, 0, 0, 32, 0.42, 1.8, [C[3], C[4], C[5]], 0.7); softRing(p, 0, 0, 21, 0.42, 1.2, [C[3], C[4], C[5]], 0.5); dial(p, 0, 0, 30, 0.42, 24, w / 4, C[4], 0.8); dial(p, 0, 0, 20, 0.42, 12, -w / 4, C[5], 0.8, 3);
  for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2; for (let d = 4; d < 18; d++) p.blend(Math.cos(g) * d, Math.sin(g) * d * 0.42, C[5], 0.8 * (1 - d / 20)); } }
export function draw(p, t, o) { const C = fit(o.palette, 8), w = (t / D) * TAU, y = -26 + Math.sin(w * 2) * 2, s = 0.85 + 0.15 * Math.sin(w * 3);
  for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2 - Math.PI / 2, L = (i % 2 ? 8 : 13) * s; for (let d = 1; d < L; d++) { const hw = Math.max(0, 2.2 * (1 - d / L) - 0.3); for (let q = -hw; q <= hw; q += 0.7) p.blend(Math.cos(g) * d - Math.sin(g) * q, y + Math.sin(g) * d + Math.cos(g) * q, d < 5 ? WHITE : C[5], 0.95); } }
  core(p, 0, y, 2.2, C, 0.75); p.glow(0, y, 30, C[4], 0.3 * s);
  looped(t, D, 14, o.seed, (r) => ({ life: r.range(1.6, 2.8), a: r.range(0, TAU), r: r.range(8, 30), v: r.range(10, 20) }), (q, age) => { const u = age / q.life, al = Math.sin(Math.PI * u), x = Math.cos(q.a + age * 0.5) * q.r * (1 - u * 0.4), yy = Math.sin(q.a) * q.r * 0.42 - q.v * age; p.dot(x, yy, C[6], al * 1.3); p.glow(x, yy, 4, C[4], 0.3 * al); }); }
