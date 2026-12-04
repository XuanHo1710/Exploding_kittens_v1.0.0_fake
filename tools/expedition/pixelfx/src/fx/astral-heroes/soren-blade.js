// Soren · Song Nguyệt Băng: hai nhát kiếm mảnh lạnh, vệt kiếm đông thành tấm băng rồi nứt rơi.
import { meta as M, PALS, stage, perform, fit, crescent, onArc, tipOf, spray, shatter, groundRing, flake, P, B, clamp, ease, smooth, sparkle, lerp, noise, TAU, WHITE } from "./_lib.js";
export const meta = M("Soren twin frost moons", "Hai nhát kiếm mảnh, vệt chém đông cứng giữa không trung thành tấm băng rồi nứt rơi.", [168, 124], [76, 100], 1.25, PALS.soren, { hit: 0.08, seed: 6 });
export function create(o) {
  const C = fit(o.palette, 8), s = stage(o, { sparks: [C[7], C[6], C[5], C[4]], haze: C[1] });
  const A = { cx: -14, cy: -34, R: 62, sy: 0.42, rot: 0.42, a0: -2.7, a1: 0.5, W: 13, t0: 0.02, sweep: 0.06, hold: 0.34, trail: 0.06, ramp: C }, D = { ...A, cy: -16, R: 56, rot: -0.32, a0: -2.8, a1: 0.45, t0: 0.16, hold: 0.2 }, BR = 0.46;
  for (const q of [A, D]) s.at(q.t0 + 0.05, () => { const e = tipOf(q); s.lights.add(e.x, e.y, 42, C[4], 0.6, 0.25); spray(s, P.SPARK, 10, e.x, e.y, { v0: 80, v1: 240, l0: 0.12, l1: 0.3 }); spray(s, P.MOTE, 8, e.x, e.y, { v0: 20, v1: 90, l0: 0.25, l1: 0.5, cols: [C[6], C[7]] }); });
  s.at(BR, () => { s.lights.add(6, -26, 46, C[5], 0.55, 0.25); for (const q of [A, D]) for (let k = 0.35; k < 1; k += 0.03) { const [x, y] = onArc(q, q.R - 4, lerp(q.a0, q.a1, k)); s.bits.add({ kind: B.SHARD, x, y, vx: s.R.range(-50, 90), vy: -s.R.range(0, 90), g: 0.85, life: s.R.range(0.4, 0.7), a: s.R.range(0, TAU), va: s.R.range(-16, 16), s: s.R.range(1.4, 3), c: s.R.pick([C[5], C[6], C[7]]), bounce: 0.3, drag: 0.5 }); } spray(s, P.STAR, 6, 6, -26, { v0: 4, v1: 20, l0: 0.25, l1: 0.5, cols: [C[7], C[6]], s0: 1, s1: 2.5, jx: 34, jy: 18 }); });
  return perform(s, meta.duration, { front(p, t) {
    crescent(p, A, t); crescent(p, D, t);
    for (const q of [A, D]) { const u = t - q.t0 - 0.05, e = tipOf(q); if (u > 0 && u < 0.24) sparkle(p, e.x, e.y, 11 * (1 - u / 0.24), C[7], C[5], 0.7); if (u > 0.02 && t < BR) for (let k = 0.4; k < 1; k += 0.065) { const g = lerp(q.a0, q.a1, k), L = (3 + 8 * Math.abs(noise(k * 31, 4))) * ease.outBack(clamp((u - 0.02) / 0.12), 2), [x, y] = onArc(q, q.R - 5, g), [x1, y1] = onArc(q, q.R + L, g + 0.04); p.tri(x - 2, y, x + 2, y, x1, y1, C[k % 0.13 < 0.065 ? 6 : 5]); p.line(x, y, x1, y1, C[7], 0.8); } }
    const u = t - BR; if (u > 0 && u < 0.12) for (const q of [A, D]) for (let k = 0.3; k < 1; k += 0.02) { const [x, y] = onArc(q, q.R - 5 + noise(k * 40, 2) * 5, lerp(q.a0, q.a1, k)); p.dot(x, y, WHITE, 1 - u / 0.12); }
  } });
}
