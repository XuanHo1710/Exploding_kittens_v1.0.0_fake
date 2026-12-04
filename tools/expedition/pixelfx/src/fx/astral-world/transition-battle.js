// The clipped screen painter and screen meta come from pixelfx transitions (MIT, Copyright (c) 2026 Patch).
import { screenMeta, clipTo, W, H } from "../transitions/_lib.js";
import { fit, hex, Rng, clamp, ease, TAU, WHITE, Particles, Lights, P } from "../../core/index.js";
import { softRing, thin } from "./_kit.js";
export const meta = screenMeta({ name: "Into battle", desc: "Two blades of light cross the screen, the world cracks along the cut, the halves slide apart into dark and a star ring closes; then the dark burns away from the cut.", tags: ["astral", "battle"], duration: 1.5, options: { palette: ["#0a0614", "#22103e", "#4a1f86", "#8842e6", "#c07cff", "#ffd2f6", "#fff6ff", "#ffffff"], seed: 3 } });
const CUT = 0.2, SHUT = 0.62, OPEN = 0.82;
export function create(o) { const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[3]] }), lights = new Lights(); let t = 0, cut = false;
  const side = (x, y) => (x - W / 2) * 0.42 + (y - H / 2), side2 = (x, y) => -(x - W / 2) * 0.42 + (y - H / 2);
  return { update(dt) { t += dt; if (!cut && t >= CUT) { cut = true; lights.add(W / 2, H / 2, 120, C[4], 0.5, 0.35); for (let i = 0; i < 46; i++) { const u = R.range(-1, 1), s = R.chance(0.5) ? 1 : -1; ps.spawn(P.SPARK, W / 2 + u * 150, H / 2 - u * 150 * 0.42 * s, R.range(-90, 90) + u * 80, R.range(-120, 60), R.range(0.25, 0.6)); } } ps.update(dt); lights.update(dt); },
    draw(p0) { const p = clipTo(p0), ink = C[0];
      // the dark grows out from both cuts as four wedges, then burns off from the middle
      const g = ease.inOutCubic(clamp((t - CUT) / (SHUT - CUT))), off = ease.inCubic(clamp((t - OPEN) / (1.42 - OPEN)));
      if (g > 0 && off < 1) p.shade(0, 0, W, H, (x, y, out) => { const a = Math.abs(side(x, y)), b = Math.abs(side2(x, y)), m = Math.min(a, b), reach = g * 92, d = Math.hypot((x - W / 2) / W, (y - H / 2) / H) + Math.sin(x * 0.11 + y * 0.07) * 0.02 + Math.sin(x * 0.31 - y * 0.23) * 0.012, hole = off * 0.86;
        if (m > reach) return; if (off > 0 && d < hole) return; if (off > 0 && d < hole + 0.03) { out.k = 0.22; out.l = C[4]; return d < hole + 0.005 ? WHITE : d < hole + 0.012 ? C[5] : d < hole + 0.02 ? C[4] : C[2]; }
        const rim = reach - m; if (g < 1 && rim < 3) { out.k = 0.3; out.l = C[4]; return rim < 1 ? C[6] : rim < 2 ? C[4] : C[2]; }
        const grid = Math.sin(a * 0.35) * Math.sin(b * 0.35); return grid > 0.93 ? C[1] : ink; });
      for (const s of [1, -1]) { const st = s > 0 ? 0 : 0.07, u = clamp((t - st) / 0.12), a = clamp(1 - (t - 0.2) / 0.16); if (u > 0 && a > 0) { const x0 = s > 0 ? -10 : W + 10, x1 = s > 0 ? W + 10 : -10, y0 = H / 2 + (W / 2 + 10) * 0.42, y1 = H / 2 - (W / 2 + 10) * 0.42, ex = x0 + (x1 - x0) * u, ey = y0 + (y1 - y0) * u; p.beam(x0, y0, ex, ey, 5 * a + 1, (v, e) => (e < 0.45 ? WHITE : e < 0.8 ? C[6] : C[4])); p.glowLine(x0, y0, ex, ey, 14, C[4], 0.4 * a); } }
      if (t > 0.4 && t < OPEN + 0.1) { const u = clamp((t - 0.4) / 0.2), al = clamp((OPEN + 0.1 - t) / 0.15), r = 60 - 34 * ease.outCubic(u); softRing(p, W / 2, H / 2, r, 1, 2.2, [C[4], C[5], WHITE], al); for (let i = 0; i < 24; i++) { const q = i / 24 * TAU + t * 2, L = i % 3 ? 4 : 9; thin(p, W / 2 + Math.cos(q) * (r + 2), H / 2 + Math.sin(q) * (r + 2), W / 2 + Math.cos(q) * (r + 2 + L), H / 2 + Math.sin(q) * (r + 2 + L), C[4], al); } p.glowRing(W / 2, H / 2, r, 10, C[4], 0.3 * al); for (let i = 0; i < 4; i++) { const q = i * TAU / 4; for (let d = 0; d < 16; d++) p.disc(W / 2 + Math.cos(q) * d, H / 2 + Math.sin(q) * d, Math.max(0.5, 2.6 * (1 - d / 16)), d < 7 ? WHITE : C[5], al * 0.9); } p.glow(W / 2, H / 2, 30, C[4], 0.4 * al); }
      ps.draw(p); lights.draw(p); } }; }
