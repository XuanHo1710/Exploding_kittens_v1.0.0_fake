// Shared by the foe effects: six elements, each with its own matter (thorns, ice, sand light, water, flame, starlight).
import { stage, taper, cut, grow, flash, burst, scraps, scrap, roll, shock, rise, gather, pool, stain, crackWeb, drawCracks, crystal, streamer, tube, bez, column, clamp, ease, smooth, lerp, rand, noise, fract, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF } from "./_sylvan.js";
import { ICE, VIOLET, SHARD } from "./_boreal.js";
import { GOLD, LAPIS, SAND } from "./_khepri.js";
import { SEA, CORAL, DROP, sheet } from "./_levia.js";
import { LAVA, IRON, ROCK, flame, slag } from "./_vulcan.js";
import { NIGHT, ROSE } from "./_nocturne.js";
import { star } from "./_sera.js";

const E = {
  verdant: { pal: MOSS, acc: SAP, scrap: "leaf", c: LEAF, g: 0.16, dust: "#857352", word: "thorn and leaf" },
  frost: { pal: ICE, acc: VIOLET, scrap: "shard", c: SHARD, g: 0.6, dust: "#b4d0ea", word: "ice" },
  solar: { pal: GOLD, acc: SAND, scrap: "rock", c: SAND.slice(1, 6), g: 0.8, dust: "#d9ae6c", word: "sun and sand" },
  tide: { pal: SEA, acc: CORAL, scrap: "drop", c: DROP, g: 0.9, dust: "#c8eef2", word: "seawater" },
  pyre: { pal: LAVA, acc: IRON, scrap: "rock", c: ROCK, g: 0.9, dust: "#4a3a3a", word: "fire" },
  astral: { pal: NIGHT, acc: ROSE, scrap: "shard", c: ["#1e0e3c", "#6a34b4", "#d098ff", "#ffffff"], g: 0.2, dust: "#6a5a90", word: "starlight" },
};
/** A spike of the element's own matter. */
function horn(el, p, s, h, hot, t, C, A) {
  if (h < 2) return;
  const x = s.x, y = s.base ?? 0;
  if (el === "verdant") tube(p, bez(x, y + 3, x + s.lean * 0.2, y - h * 0.4, x + s.lean * 1.1, y - h * 0.7, x + s.lean * 0.5, y - h, 14), (u) => s.w * 0.36 * (1 - u), BARK.slice(s.back ? 0 : 1, 7), { hot });
  else if (el === "frost") crystal(p, x, y, h, s.w, s.lean, s.back ? [C[0], C[0], C[1], C[2], C[3], C[4], C[5], C[6]] : C, { white: hot });
  else if (el === "solar") { taper(p, x, y, x + s.lean, y - h, s.w * 0.8, (u) => (hot ? WHITE : u < 0.35 ? A[3] : u < 0.7 ? A[5] : C[6]), 1); taper(p, x - s.w * 0.2, y, x + s.lean - 1, y - h * 0.9, s.w * 0.3, A[6], 1); }
  else if (el === "tide") { taper(p, x, y, x + s.lean, y - h, s.w, (u) => (hot ? WHITE : u < 0.3 ? C[2] : u < 0.6 ? C[4] : C[6]), 1); taper(p, x - s.w * 0.22, y, x + s.lean - 1, y - h * 0.94, s.w * 0.34, C[6], 1); }
  else if (el === "pyre") flame(p, x, y + 2, h * 1.15, s.w * 0.5, t, C, 1, (s.seed ?? 1) * 0.7);
  else { taper(p, x, y, x + s.lean, y - h, s.w * 0.8, (u) => (hot ? WHITE : u < 0.4 ? C[3] : u < 0.75 ? C[5] : A[5]), 1); star(p, x + s.lean, y - h, s.w * 0.6, 0, A[4], 1); }
}
/** The head of a missile. */
function head(el, p, x, y, r, t, C, A) {
  if (el === "verdant") { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t * 14; scrap(p, "leaf", x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.7, a, LEAF, 1); } p.circle(x, y, r * 0.5, fit(SAP, 8)[6]); }
  else if (el === "frost") { scrap(p, "shard", x, y, r * 1.7, 0, SHARD, 1); for (const s of [-1, 1]) scrap(p, "shard", x - r * 0.7, y + s * r * 0.5, r, s * 0.5, SHARD, 1); }
  else if (el === "solar") { p.circle(x, y, r * 0.8, C[5]); p.circle(x, y, r * 0.5, WHITE); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 10; taper(p, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, 4, C[6], 1); } }
  else if (el === "tide") { p.circle(x, y, r, (d, a) => (d > 0.85 ? C[6] : Math.sin(a * 2 + t * 20 + d * 5) > 0.3 ? C[5] : C[3])); p.circle(x - r * 0.35, y - r * 0.35, r * 0.22, WHITE); }
  else if (el === "pyre") slag(p, x, y, r, t * 4, C, A, 1, 3);
  else star(p, x, y, r * 2, t * 8, A[4], 1);
  p.glow(x, y, r * 2.4, C[5], 0.5);
}
const kick = (k, el, e, x, y, n, r, HIT) => {
  flash(k, HIT, x, y, r * 0.6); shock(k, HIT, { x, r, dur: 0.42, th: 7, sy: 0.23 });
  burst(k, HIT, x, y, { n, v: [80, 320], spread: 1.5, jx: 10, cols: [k.C[6], WHITE, el === "frost" ? k.C[5] : k.A[5]] });
  scraps(k, HIT, e.scrap, x, y, { n: n >> 1, v: [70, 280], spread: 1.5, s: [3, 7], c: e.c, g: e.g, drag: e.g < 0.3 ? 1.6 : 1, sway: e.g < 0.3 ? 30 : 0, jx: 16, life: [0.4, 0.7] });
  roll(k, HIT, x, { n: 12, col: hex(e.dust) });
};
const opt = (e, seed) => ({ palette: e.pal, accent: e.acc, seed });

/** A rending cut: one big crescent, its twin crossing it, and the element's matter flung off the edge. */
export function rend(el, seed) {
  const e = E[el], HIT = 0.16;
  return stage({ name: `Foe ${el} rend`, desc: `A crossing pair of claw cuts made of ${e.word}, with scraps of it thrown off both edges.`, size: [208, 192], origin: [98, 152], duration: 0.95, hit: HIT, options: opt(e, seed) }, (k) => {
    const A = k.A, C = k.C;
    cut(k, { t0: 0.06, cx: -8, cy: -62, R: 70, sy: 0.9, rot: -0.3, a0: -2.1, span: 3, W: 22, sweep: 0.1, hold: 0.05, trail: 0.26, shave: 12 });
    cut(k, { t0: 0.13, cx: 4, cy: -56, R: 58, sy: 0.9, rot: 0.9, a0: 2.2, dir: -1, span: 2.7, W: 12, sweep: 0.1, hold: 0.04, trail: 0.26, ramp: A, echo: false });
    k.front(0.1, 0.7, (p, u, t) => { for (let i = 0; i < 5; i++) { const q = -1.6 + i * 0.6, g = ease.outBack(clamp((t - 0.12 - i * 0.02) / 0.1)) * (1 - smooth(0.35, 0.65, t)); if (g <= 0) continue; const x = -8 + Math.cos(q) * 70, y = -62 + Math.sin(q) * 63; if (el === "pyre") flame(p, x, y + 6, 34 * g, 8, t, C, 1, i); else if (el === "astral") star(p, x, y, 13 * g, t * 2, A[4], 1); else if (el === "frost") scrap(p, "shard", x, y, 14 * g, q, SHARD, 1); else if (el === "verdant") scrap(p, "leaf", x, y, 14 * g, q + 1, LEAF, 1); else if (el === "tide") p.circle(x, y, 6 * g, i % 2 ? C[6] : C[4]); else taper(p, x, y, x + Math.cos(q) * 22 * g, y + Math.sin(q) * 22 * g, 7, (v) => (v < 0.4 ? C[6] : A[4]), 1); } });
    kick(k, el, e, 34, -44, 22, 70, HIT);
  });
}
/** A missile that flies in from the left, trailing matter, and bursts. */
export function bolt(el, seed) {
  const e = E[el], HIT = 0.3;
  return stage({ name: `Foe ${el} bolt`, desc: `A missile of ${e.word} streaks in from the left with a long tail and bursts on the mark.`, size: [288, 160], origin: [220, 118], duration: 1.05, hit: HIT, options: opt(e, seed) }, (k) => {
    const A = k.A, C = k.C, R = k.R, at = (t) => { const u = clamp(t / HIT); return [lerp(-210, 0, u), -50 - Math.sin(u * PI) * 22]; };
    k.front(0, HIT + 0.12, (p, u, t) => { const f = t > HIT ? 1 - (t - HIT) / 0.12 : 1; streamer(p, Array.from({ length: 18 }, (_, j) => { const [x, y] = at(t - j * 0.012); return [x, y + Math.sin(j * 0.9 + t * 30) * Math.min(5, j * 0.6) * (el === "tide" || el === "astral" ? 1 : 0.3)]; }), 17, C, f); if (t < HIT) { const [x, y] = at(t); head(el, p, x, y, 12, t, C, A); } });
    k.every(0, HIT, 110, () => { const [x, y] = at(k.t); if (R.chance(0.4)) k.fl.add(e.scrap, x, y, R.range(-60, 40), R.range(-60, 40), { c: e.c, s: R.range(2, 4), g: e.g, life: 0.4 }); else k.ps.spawn(P.MOTE, x, y + R.range(-6, 6), R.range(-120, 0), R.range(-30, 30), 0.35, R.pick([C[5], C[6]]), 1.2); });
    k.front(HIT, HIT + 0.3, (p, u) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.2, d = 14 + 40 * ease.outCubic(u); if (el === "pyre") flame(p, Math.cos(a) * d, -50 + Math.sin(a) * d * 0.8 + 8, 30 * (1 - u), 8, k.t, C, 1 - u, i); else taper(p, Math.cos(a) * d * 0.5, -50 + Math.sin(a) * d * 0.5, Math.cos(a) * d * 1.3, -50 + Math.sin(a) * d * 1.3, 9 * (1 - u), (v) => (v < 0.4 ? WHITE : i % 2 ? C[5] : A[5]), 1 - u); } });
    kick(k, el, e, 0, -50, 30, 70, HIT);
  });
}
/** A heavy slam: cracks run out and a crown of the element's matter stands up. */
export function slam(el, seed) {
  const e = E[el], HIT = 0.28;
  return stage({ name: `Foe ${el} slam`, desc: `A heavy blow on the ground: light drops in, cracks run out, and a crown of ${e.word} stands up and sinks.`, size: [272, 176], origin: [136, 138], duration: 1.25, hit: HIT, options: opt(e, seed) }, (k) => {
    const A = k.A, C = k.C, R = k.R, web = crackWeb(R, 11, 100, 0.24, 2);
    k.front(0.1, HIT + 0.04, (p, u) => { const y = lerp(-120, 0, u * u); p.beam(0, y - 80, 0, y, 10, (v) => (v > 0.7 ? WHITE : C[5]), (v) => v); p.glow(0, y, 36, C[5], 0.7); });
    k.back(HIT, 1.2, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 5)), clamp(1.1 - u * 1.5), 1 - smooth(0.65, 1, u), C); pool(p, 0, 2, 112, 28, C[el === "pyre" ? 4 : 5], 0.9 * (1 - u)); if (el === "pyre") stain(p, 0, 3, 56, 13, C[0], 0.8 * (1 - u)); });
    const list = []; for (let i = 0; i < 18; i++) { const g = (i / 18) * TAU + 0.2, r = 46 + (i % 3) * 16, h = (62 - (i % 3) * 14) * R.range(0.8, 1.15); list.push({ x: Math.cos(g) * r, base: 3 + Math.sin(g) * r * 0.26, h, w: h * 0.34, lean: Math.cos(g) * h * 0.4, at: HIT + (i % 3) * 0.04, back: Math.sin(g) < 0, off: R.range(0, 0.1), seed: i + 1 }); }
    grow(k, list.sort((a, b) => a.base - b.base), { sink: 0.72, sinkDur: 0.34, draw: (p, s, h, hot, m, t) => horn(el, p, s, h, hot, t, C, A) });
    kick(k, el, e, 0, -6, 40, 116, HIT);
  });
}
/** A ring that swells out of the caster: gathering, a held beat, then a wall of matter running outward. */
export function surge(el, seed) {
  const e = E[el], HIT = 0.45;
  return stage({ name: `Foe ${el} burst`, desc: `Power drawn in, held, then let go as a running ring of ${e.word} with light at its heart.`, size: [320, 208], origin: [160, 150], duration: 1.35, hit: HIT, options: opt(e, seed) }, (k) => {
    const A = k.A, C = k.C, R = k.R;
    gather(k, 0, HIT - 0.06, 0, -50, { d: [50, 110], rate: 110, cols: [C[5], C[6], A[5]] });
    k.front(0, HIT + 0.04, (p, u, t) => { const r = 6 + 20 * ease.inQuad(u); head(el, p, 0, -50, r * 0.8, t, C, A); p.ring(0, -50, r + 16 * (1 - u), 2, C[6], u); });
    const n = 26, list = Array.from({ length: n * 2 }, (_, i) => { const w = i >= n ? 1 : 0, g = ((i % n) / n) * TAU + w * 0.12; return { g, w, h: R.range(40, 62) - w * 14, at: HIT + 0.02 + w * 0.12, seed: i + 1 }; }).sort((a, b) => Math.sin(a.g) - Math.sin(b.g));
    for (const [side, back] of [[k.back, true], [k.front, false]]) side(HIT, 1.2, (p, u, t) => { for (const s of list) { if ((Math.sin(s.g) < 0) !== back) continue; const q = (t - s.at) / 0.56; if (q < 0 || q > 1) continue; const r = 30 + 112 * ease.outCubic(q), h = s.h * Math.sin(Math.min(1, q * 1.4 + 0.15) * PI) ** 0.8; horn(el, p, { x: Math.cos(s.g) * r, base: 2 + Math.sin(s.g) * r * 0.26, h, w: 15 * (1 - q * 0.5), lean: Math.cos(s.g) * 18, back, seed: s.seed }, h, q < 0.06, t, C, A); } });
    k.back(0, 1.3, (p, u, t) => pool(p, 0, 2, 150, 38, C[el === "pyre" ? 4 : 5], (t < HIT ? t / HIT : 1 - (t - HIT) / 0.85) * 0.8));
    k.front(HIT, HIT + 0.3, (p, u) => p.glowRing(0, -50, 100 * ease.outCubic(u), 18, C[5], 0.8 * (1 - u)));
    kick(k, el, e, 0, -30, 44, 156, HIT);
  });
}
