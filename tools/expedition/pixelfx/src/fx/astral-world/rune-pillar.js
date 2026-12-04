import { world, REGION, fit, pool, rune, mix, TAU, WHITE, softRing } from "./_kit.js";
import { looped } from "../fire/_lib.js";
export const meta = world({ name: "Rune pillar", desc: "A standing stone with runes breathing up its face, a broken ring of glyphs turning round it, motes lifting.", tags: ["puzzle", "rune", "loop"], size: [88, 104], origin: [44, 84], duration: 3, loop: true, fps: 14, options: { palette: REGION.night, seed: 5 } });
const D = meta.duration;
const orbit = (p, C, w, near) => { for (let i = 0; i < 6; i++) { const g = w + i / 6 * TAU, f = Math.sin(g); if ((f >= 0) !== near) continue; rune(p, i, Math.cos(g) * 26, -13 + f * 11, near ? C[5] : C[3], near ? 0.9 : 0.6, 0.7, near ? 0.25 : 0.1); } };
export function drawBack(p, t, o) { const C = fit(o.palette, 8), w = (t / D) * TAU; pool(p, 0, 2, 26, 9, C[4], 0.2); softRing(p, 0, 2, 22, 0.4, 1.5, [C[3], C[4], C[5]], 0.45 + 0.15 * Math.sin(w)); orbit(p, C, w, false); }
export function draw(p, t, o) { const C = fit(o.palette, 8), w = (t / D) * TAU;
  p.poly([[-10, 2], [10, 2], [8, -4], [-8, -4]], (x, y) => (y < -2.6 ? 0xff7a7086 : x > 3 ? 0xff2e2838 : 0xff4c4458));
  p.poly([[-7, -4], [7, -4], [6, -44], [0, -50], [-5, -46]], (x, y) => { const r = Math.sin(y * 0.7 + x * 0.4) * 0.6; return x < -4 + r ? 0xff8a8098 : x < 2.5 + r ? 0xff5c5268 : x < 5 ? 0xff423a4e : 0xff282232; });
  p.line(-7, -4, -5, -46, 0xff1a1622); p.line(7, -4, 6, -44, 0xff120e18); p.line(-5, -46, 0, -50, 0xffa89eb4); p.line(0, -50, 6, -44, 0xff332c3e);
  for (let i = 0; i < 3; i++) { const g = 0.5 + 0.5 * Math.sin(w * 1 - i * 1.2); rune(p, i * 2 + 1, 0, -14 - i * 12, mix(C[3], WHITE, g * 0.8), 1, 1, 0.15 + 0.4 * g); }
  orbit(p, C, w, true);
  looped(t, D, 7, o.seed, (r) => ({ life: r.range(1.2, 2), x: r.range(-12, 12), v: r.range(14, 26) }), (q, age) => { const u = age / q.life, al = Math.sin(Math.PI * u); p.dot(q.x + Math.sin(age * 3 + q.x) * 2, -q.v * age, C[5], al * 1.3); p.glow(q.x, -q.v * age, 4, C[4], 0.3 * al); }); }
