import { stage, flash, sparkle, crystal, clamp, ease, smooth, lerp, rand, hex, PI, TAU, WHITE, P, SAP } from "./_kit.js";
// Two crystal blades cross: a sharp-edged crescent cuts down from the left, a second cuts back from the right,
// shards of crystal spin off the crossing and glint as they fall.
export const { meta, create } = stage({
  name: "Monster crystal slash", desc: "Two sharp crystal crescents cut across each other on the mark; crystal shards spin off the crossing and glint as they fall.",
  size: [192, 176], origin: [96, 136], duration: 0.8, hit: 0.14, tags: ["monster", "slash", "crystal", "one-shot"], options: { palette: SAP, seed: 416 },
}, (k) => {
  const C = k.C, HIT = 0.14, Y = -40;
  // one straight crystal blade from top to bottom across the mark; side 1 cuts down to the right, -1 down to the left
  const cut = (p, t0, side) => {
    const t = k.t - t0;
    if (t < -0.06 || t > 0.4) return;
    const u = clamp((t + 0.06) / 0.12), fade = 1 - smooth(0.12, 0.4, t);
    const head = lerp(-1, 1, ease.outCubic(u)), tail = lerp(-1, head, clamp(t / 0.3));
    const dx = 46 * side, dy = 36, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    for (let s = tail; s < head; s += 0.03) {
      const v = (s - tail) / Math.max(0.01, head - tail), w = 1 + 6 * Math.sin(v * PI), bow = (1 - s * s) * 6;
      const x = s * dx + nx * bow, y = Y + s * dy + ny * bow;
      // the edge is cut in facets: bright and pale bands across the blade
      p.beam(x - nx * w / 2, y - ny * w / 2, x + nx * w / 2, y + ny * w / 2, 2.2, (Math.floor(s * 18) & 1) ? C[5] : C[6], fade);
      p.dot(x - nx * w / 2, y - ny * w / 2, WHITE, fade);
    }
  };
  k.front(0, 0.5, (p) => { cut(p, HIT - 0.02, 1); cut(p, HIT + 0.1, -1); });
  // shards: little crystals spinning down from the crossing
  k.front(HIT, 0.78, (p, u, t) => {
    for (let i = 0; i < 9; i++) {
      const s = t - HIT, vx = (rand(i, 3) - 0.5) * 140, vy = -40 - rand(i, 5) * 80, x = vx * s, y = Y + vy * s + 180 * s * s, a = 1 - smooth(0.45, 0.78, t);
      crystal(p, x, y + 4, 6 + rand(i, 7) * 4, 4, Math.sin(s * 20 + i) * 3, C.slice(1), { a });
      if (((t * 30) | 0) % 4 === i % 4) sparkle(p, x, y - 3, 3, C[6], C[5], 0.5);
    }
  });
  flash(k, HIT, 0, Y, 22);
  flash(k, HIT + 0.12, 0, Y, 18, { rays: false });
});
