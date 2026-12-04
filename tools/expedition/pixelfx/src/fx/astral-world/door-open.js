import { world, stage, burstAt, column, core, rune, P, B, WHITE, REGION, softRing, clamp, ease, TAU } from "./_kit.js";
export const meta = world({ name: "Door open", desc: "A sealed door gives: runes flare down the seam, the seam splits into a widening slit of light, stones shake and dust rolls out.", tags: ["puzzle", "door", "one-shot"], size: [144, 136], origin: [72, 112], duration: 2.4, options: { palette: REGION.night, seed: 3 } });
const HIT = 0.6;
export const create = (o) => stage(o, 8, {
  cues: [[0.15, (k) => burstAt(k, P.GRIT, 10, 0, -60, { v0: 10, v1: 40, sy: 0.3, life: [0.6, 0.9], col: "#6a6478" })], [0.36, (k) => burstAt(k, P.GRIT, 10, 0, -56, { v0: 10, v1: 50, sy: 0.3, life: [0.6, 0.9], col: "#6a6478" })],
    [HIT, (k) => { k.lights.add(0, -30, 80, k.C[4], 0.65, 0.8); k.ring(0, 0, 8, 56, 0.7, 4, 0.36);
      for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1; k.ps.spawn(P.DUST, s * k.R.range(4, 20), -k.R.range(0, 8), s * k.R.range(20, 80), -k.R.range(0, 14), k.R.range(0.6, 1.2), ["#9a92a8", "#7a728a"][i % 3 ? 0 : 1], k.R.range(3, 6), k.R.range(0, 0.2)); }
      for (let i = 0; i < 12; i++) k.bits.add({ kind: B.CHUNK, x: k.R.range(-18, 18), y: -k.R.range(30, 62), vx: k.R.range(-60, 60), vy: -k.R.range(0, 60), a: k.R.range(0, TAU), va: k.R.range(-12, 12), s: k.R.range(1.5, 3), ramp: ["#16121e", "#3a3448", "#5a5068", "#82788e", "#b0a8bc"], g: 0.8, bounce: 0.3, life: k.R.range(0.9, 1.5) }); }]],
  tick(dt, t, k) { if (t > HIT && t < 1.7 && k.R.chance(dt * 30)) k.ps.spawn(P.EMBER, k.R.range(-16, 16), -k.R.range(4, 54), k.R.range(-18, 18), k.R.range(-6, 14), k.R.range(0.5, 1), k.C[5], 1); },
  back(p, t, k) { const u = ease.outCubic(clamp((t - HIT) / 0.7)), a = clamp((t - HIT) / 0.08) * clamp(1 - (t - 1.4) / 0.9); if (a > 0) {
      p.each(-20 * u - 2, -64, 20 * u + 2, 0, (x, y, sx, sy) => { const v = Math.abs(x) / (20 * u + 1), top = -64 + 14 * v * v; if (v > 1 || y < top) return; const e = 0.45 + 0.3 * Math.sin(x * 0.9 + t * 5) * Math.sin(y * 0.1 - t * 3); p.blendPx(sx, sy, v < 0.2 ? WHITE : v < 0.6 ? k.C[6] : k.C[5], a * (v < 0.2 ? 0.9 : e + 0.1)); p.add(sx, sy, k.C[4], 0.22 * a); });
      for (let i = -3; i <= 3; i++) p.glowLine(i * 3 * u, -2, i * 15 * u, 18, 7, k.C[5], 0.14 * a); } },
  draw(p, t, k) { const a = clamp(t / 0.1) * clamp(1 - (t - HIT) / 0.35); if (a > 0) { const len = 62 * clamp(t / HIT); p.line(0, -64, 0, -64 + len, WHITE, a); p.line(-1, -64, -1, -64 + len, k.C[5], a); p.line(1, -64, 1, -64 + len, k.C[5], a); p.glowLine(0, -64, 0, -64 + len, 8, k.C[4], 0.4 * a);
      for (let i = 0; i < 4; i++) { const on = (i + 0.6) * 0.13; if (t > on) for (const s of [-1, 1]) rune(p, i * 2 + (s > 0 ? 1 : 0), s * 10, -54 + i * 14, t - on < 0.1 ? WHITE : k.C[6], a, 1, 0.45 * a); } } } });
