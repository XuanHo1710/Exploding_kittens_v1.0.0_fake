import { stage, grow, spread, flash, burst, scraps, roll, shock, crackWeb, drawCracks, pool, rise, clamp, ease, smooth, fit, hex, PI, WHITE } from "./_kit.js";
import { ICE, SHARD, shoe, spike } from "./_boreal.js";
export const { meta, create } = stage({
  name: "Boreal hoof beat", desc: "A giant spectral hoof stamps down; its shoe brands the floor white-hot cold and a crown of ice jumps up round the print.",
  size: [304, 192], origin: [152, 150], duration: 1.4, hit: 0.26, options: { palette: ICE, seed: 8 },
}, (k) => {
  const HIT = 0.26, R = k.R, C = k.C, web = crackWeb(R, 11, 130, 0.24, 2);
  k.front(0, HIT + 0.2, (p, u, t) => { const d = ease.inCubic(clamp(t / HIT)), y = -150 * (1 - d), a = clamp(t / 0.08) * (1 - smooth(HIT + 0.04, HIT + 0.2, t)), w = 25; p.shade(-w - 14, y - 96, w + 14, y, (x, yy, o) => { const v = (y - yy) / 96, hw = v < 0.3 ? w * (1 - v * 0.35) : w * (0.62 - (v - 0.3) * 0.12), e = Math.abs(x) / hw; if (e > 1) return; o.a = a * (1 - v * 0.75); o.c = e > 0.86 ? WHITE : v < 0.06 ? WHITE : v < 0.3 ? (x < 0 ? C[5] : C[3]) : x < -hw * 0.3 ? C[4] : C[2]; o.k = 0.25 * a; o.l = C[5]; }); if (d < 1) for (let i = -3; i <= 3; i++) p.line(i * 8, y - 70, i * 8, y - 130, C[6], a * 0.5); });
  k.back(HIT, 1.34, (p, u, t) => { drawCracks(p, web, ease.outCubic(clamp(u * 5)), clamp(1 - u * 1.5), 1 - smooth(0.7, 1, u), C); pool(p, 0, 2, 140, 34, C[5], 0.7 * (1 - u)); const f = 1 - smooth(0.6, 1, u); shoe(p, 0, 3, 34, -PI / 2 + PI, u < 0.1 ? WHITE : u < 0.4 ? C[6] : C[4], f, 0.42); p.glow(0, 3, 60, C[5], 0.5 * f); });
  const list = [...Array.from({ length: 16 }, (_, i) => { const g = (i / 16) * 6.283 + 0.2, r = 66 + R.range(-8, 14), h = R.range(34, 66) * (0.75 + 0.25 * Math.sin(g)); return { x: Math.cos(g) * r, base: 3 + Math.sin(g) * r * 0.26, h, w: h * 0.34, lean: Math.cos(g) * h * 0.35, at: HIT + 0.02 + R.range(0, 0.06), back: Math.sin(g) < 0, off: R.range(0, 0.1) }; })].sort((a, b) => a.base - b.base);
  grow(k, list, { sink: 0.82, sinkDur: 0.36, draw: spike(C), onUp: (s) => k.lights.add(s.x, s.base - s.h * 0.5, 22, C[5], 0.4, 0.3) });
  flash(k, HIT, 0, -10, 60); shock(k, HIT, { r: 140, dur: 0.5, th: 11, sy: 0.24, light: 0.8 });
  burst(k, HIT, 0, -4, { n: 46, v: [120, 380], spread: 1.35, jx: 24 });
  scraps(k, HIT, "shard", 0, -6, { n: 30, v: [100, 320], spread: 1.3, s: [3, 8], c: SHARD, g: 0.8, jx: 40, life: [0.6, 0.9] });
  roll(k, HIT, 0, { n: 26, col: hex("#b4d0ea"), v: [60, 190] });
  rise(k, HIT + 0.1, 1.2, 50, { w: 90, h: 30, cols: [C[6], WHITE], kind: 3, s: [0.6, 1.6], v: [10, 50] });
});
