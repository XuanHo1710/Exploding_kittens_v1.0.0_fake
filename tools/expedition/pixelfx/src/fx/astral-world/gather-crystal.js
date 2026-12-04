import { world, stage, burstAt, gatherAt, core, P, B, TAU, WHITE, REGION, clamp, sparkle, flareRays } from "./_kit.js";
export const meta = world({ name: "Split crystal", desc: "The crystal rings: light climbs inside, a crack flashes, slivers fly out turning in the light, and stardust hangs.", tags: ["gather", "crystal", "relic", "one-shot"], size: [120, 112], origin: [60, 88], duration: 2.1, options: { palette: REGION.snow, seed: 8 } });
const HIT = 0.34, Y = -16;
export const create = (o) => stage(o, 8, {
  cues: [[0, (k) => gatherAt(k, 0, Y, 14, 30, HIT, k.C[5])],
    [HIT, (k) => { k.lights.add(0, Y, 52, k.C[4], 0.7, 0.5); k.lights.add(0, Y, 18, WHITE, 0.8, 0.1); k.ring(0, 0, 4, 38, 0.55, 3, 0.4);
      for (let i = 0; i < 18; i++) { const a = -Math.PI * k.R.range(-0.05, 1.05), v = k.R.range(70, 220); k.bits.add({ kind: B.SHARD, x: 0, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: k.R.range(0, TAU), va: k.R.range(-16, 16), s: k.R.range(3, 6.5), c: [k.C[4], k.C[5], k.C[6]][i % 3], g: 0.5, bounce: 0.4, life: k.R.range(0.8, 1.5) }); }
      burstAt(k, P.MOTE, 18, 0, Y, { v0: 60, v1: 170, life: [0.3, 0.6], col: [k.C[5], k.C[6]] });
      burstAt(k, P.STAR, 12, 0, Y, { v0: 12, v1: 54, up: 10, life: [0.8, 1.5], col: [WHITE, k.C[6], k.C[5]], size: [1, 3.4] }); }]],
  back(p, t, k) { const a = clamp((t - HIT) / 0.06) * clamp(1 - (t - HIT) / 0.5); if (a > 0) flareRays(p, 0, Y, 10, 40, 0, TAU * 0.9, k.C, a * 0.55, t); },
  draw(p, t, k) {
    if (t < HIT) { const u = t / HIT; for (let i = 0; i < 3; i++) { const y = -2 - 26 * u - i * 5; p.line(-4 + i, y, 4 - i, y - 2, i ? k.C[5] : WHITE, u); } p.glow(0, -2 - 26 * u, 14, k.C[5], 0.5 * u); if (u > 0.6) p.polyline([[-2, -30], [1, -22], [-2, -15], [2, -8], [0, -1]], WHITE, 1); }
    else if (t < HIT + 0.12) { const u = 1 - (t - HIT) / 0.12; core(p, 0, Y, 6 * u, k.C, 1); sparkle(p, 0, Y, 18 * u, k.C[6], k.C[4], 0.7); }
  },
});
