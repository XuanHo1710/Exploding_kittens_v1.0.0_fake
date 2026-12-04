// Shared by the astral-bosses effects (files starting with _ are helpers, not effects).
// A small stage: an effect is a list of timed events, emitters and draw layers on one timeline, over the core's
// particles, debris and lights. Boss effects add their own motifs on top (_sylvan.js, _boreal.js, ...).
// The crescent comes from ../melee/_lib.js (adapted from Sprite Fusion, MIT License, Copyright (c) 2026 Hugo Duprez).

import {
  Particles, Bits, Lights, P, PF, B, Rng, fit, band, sparkle, crystal, flare, clamp, lerp, smooth, ease, seg, bump, noise, fbm, rand, fract, TAU, WHITE, hex, mix, scale, bolt, blend,
} from "../../core/index.js";
import { swing, slash, onSwing, shavings, smear } from "../melee/_lib.js";

export { P, PF, B, Rng, fit, band, sparkle, crystal, flare, clamp, lerp, smooth, ease, seg, bump, noise, fbm, rand, fract, TAU, WHITE, hex, mix, scale, bolt, blend, swing, slash, onSwing, shavings, smear };

export const PI = Math.PI;
const FAR = (g) => Math.sin(g) < 0, NEAR = (g) => Math.sin(g) >= 0;

// ------------------------------------------------------------------ the stage

/**
 * stage(meta, build): build(k) lays the effect out. k.at(t, fn) runs once; k.every(t0, t1, perSecond, fn(u)) emits;
 * k.back(t0, t1, fn(p, u, t)) and k.front(...) draw while t is in the window (u: 0..1 through it).
 * meta.hit: the moment of impact (s), which the battle lines up with the beat. meta.flat: drawn from above, laid on the floor.
 */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const EDGE = 24, SOFT = 38;

// big shapes sweep in from beyond the frame: let them dissolve at its left, right and top instead of being cut straight
function soften(p, meta) {
  if (!p.C || !p.L || meta.flat) return;
  const [sw] = meta.size, [ox, oy] = meta.origin, x0 = p.toX(-ox, 0), y0 = p.toY(0, -oy), left = Math.min(x0, p.toX(sw - ox, 0)) - EDGE - p.ox, right = Math.max(x0, p.toX(sw - ox, 0)) + EDGE - p.ox, top = y0 - EDGE - p.oy;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const e = Math.min(x - left, right - 1 - x, y - top);
    if (e >= SOFT) { if (y - top >= SOFT && x - left >= SOFT) x = Math.max(x, Math.floor(right - SOFT) - 2); continue; }
    const i = y * p.w + x;
    if (!p.C[i] && !p.L[i]) continue;
    const u = clamp((e + 0.5) / SOFT), a = u * u * (3 - 2 * u);
    if (a <= DITHER[((y & 3) << 2) | (x & 3)]) p.C[i] = 0;
    const d = p.L[i];
    if (d) p.L[i] = ((255 << 24) | ((((d >>> 16) & 255) * a) << 16) | ((((d >>> 8) & 255) * a) << 8) | ((d & 255) * a)) >>> 0;
  }
}

export function stage(meta, build) {
  meta = { tags: ["boss", "one-shot"], loop: false, fps: 24, bg: "dark", dens: 1, ...meta };
  meta.options = { seed: 1, ...meta.options };
  const create = (o) => {
    const C = fit(o.palette, 8), A = fit(o.accent ?? o.palette, 8), R = new Rng(o.seed), floor = meta.flat || meta.air ? () => Infinity : () => 0;
    const ps = new Particles({ rng: R, ground: floor, sparks: [C[7], C[6], C[5], C[3]], haze: C[5] });
    const bits = new Bits({ ground: floor }), lights = new Lights(), fl = new Flakes(R, meta.flat || meta.air ? Infinity : 0);
    const ev = [], em = [], backs = [], fronts = [];
    const k = {
      o, C, A, R, ps, bits, lights, fl, t: 0, D: meta.duration, hit: meta.hit ?? 0,
      at: (t, fn) => ev.push({ t, fn }),
      every: (t0, t1, rate, fn) => em.push({ t0, t1, rate, fn, acc: 0 }),
      back: (t0, t1, fn) => backs.push({ t0, t1, fn }),
      front: (t0, t1, fn) => fronts.push({ t0, t1, fn }),
    };
    build(k);
    ev.sort((a, b) => a.t - b.t);
    // everything must be gone by the end: particles never outlive the effect
    const trim = (list) => { for (const q of list) { const left = meta.duration - 0.03 - k.t - (q.delay > 0 ? q.delay : 0); if (q.life > left) q.life = Math.max(0.001, left); } };
    const run = (list, p) => { for (const l of list) if (k.t >= l.t0 && k.t < l.t1) l.fn(p, (k.t - l.t0) / (l.t1 - l.t0), k.t); };
    return {
      update(dt) {
        k.t += dt;
        while (ev.length && ev[0].t <= k.t) ev.shift().fn();
        for (const e of em) {
          if (k.t < e.t0 || k.t > e.t1) continue;
          for (e.acc += dt * e.rate; e.acc >= 1; e.acc--) e.fn((k.t - e.t0) / (e.t1 - e.t0));
        }
        trim(ps.list), trim(bits.list), trim(fl.list), trim(lights.list);
        ps.update(dt), bits.update(dt), fl.update(dt), lights.update(dt);
      },
      drawBack(p) { if (k.t < meta.duration - 1e-6) run(backs, p), fl.draw(p, true), ps.draw(p, "back"), soften(p, meta); },
      draw(p) { if (k.t < meta.duration - 1e-6) run(fronts, p), bits.draw(p), fl.draw(p, false), ps.draw(p, "front"), lights.draw(p), soften(p, meta); },
    };
  };
  return { meta, create };
}

// ------------------------------------------------------------------ tumbling scraps

const rot = (p, f, L, fn) => {
  const c = Math.cos(f.a), s = Math.sin(f.a);
  p.shade(f.x - L - 1, f.y - L - 1, f.x + L + 1, f.y + L + 1, (x, y, o) => fn((x - f.x) * c + (y - f.y) * s, -(x - f.x) * s + (y - f.y) * c, o));
};
const turnW = (f, w) => w * Math.max(0.18, Math.abs(Math.cos(f.roll)));
const NOTE = ["..##.", "..#.#", "..#..", "###..", "###.."];
/** How each scrap is drawn: (p, f, a) with ramp f.c (dark to bright, 4 steps), size f.s, angle f.a, alpha a. */
export const SCRAP = {
  leaf(p, f, a) {
    const L = f.s, W = turnW(f, L * 0.5);
    rot(p, f, L, (u, v, o) => {
      const e = 1 - (u / L) ** 2, q = v / W;
      if (e < 0 || Math.abs(q) > e) return;
      o.a = a; o.c = Math.abs(v) < 0.55 ? f.c[3] : Math.abs(q) > e * 0.8 ? f.c[0] : q < 0 ? f.c[2] : f.c[1];
    });
  },
  petal(p, f, a) {
    const L = f.s, W = turnW(f, L * 0.75);
    rot(p, f, L, (u, v, o) => {
      const e = Math.sqrt(Math.max(0, 1 - (u / L) ** 2)) * (0.55 + 0.45 * (u / L)), q = v / W;
      if (Math.abs(q) > e) return;
      o.a = a; o.c = u > L * 0.45 ? f.c[3] : q < 0 ? f.c[2] : f.c[1];
    });
  },
  feather(p, f, a) {
    const L = f.s, W = turnW(f, L * 0.3);
    rot(p, f, L, (u, v, o) => {
      const vv = v + (u / L) ** 2 * L * 0.16, e = Math.min(1, (1 - u / L) * 1.1) * Math.min(1, (1 + u / L) * 2), q = vv / W;
      if (Math.abs(u) > L) return;
      if (Math.abs(vv) < 0.6) { o.a = a; o.c = f.c[1]; return; }
      if (Math.abs(q) > e || u < -L * 0.55 || (Math.floor(u * 0.5 + Math.abs(v)) % 4 === 0 && Math.abs(q) > e * 0.55)) return;
      o.a = a; o.c = q < 0 ? f.c[3] : f.c[2];
    });
  },
  shard(p, f, a) {
    const L = f.s, W = turnW(f, L * 0.42);
    rot(p, f, L, (u, v, o) => {
      const d = Math.abs(u) / L + Math.abs(v) / W;
      if (d > 1) return;
      o.a = a; o.c = d > 0.8 ? (v < 0 ? f.c[3] : f.c[0]) : v < -0.4 ? f.c[3] : v < 0.6 ? f.c[2] : f.c[1];
    });
  },
  rock(p, f, a) {
    const L = f.s;
    rot(p, f, L, (u, v, o) => {
      const an = Math.atan2(v, u), r = L * (0.72 + 0.28 * Math.sin(an * 3 + f.seed) * Math.cos(an * 2 + f.seed * 2)), d = Math.hypot(u, v);
      if (d > r) return;
      const lit = (u * Math.sin(f.a) + v * Math.cos(f.a)) / L; // world up
      o.a = a; o.c = d > r - 0.9 ? f.c[0] : lit < -0.25 ? f.c[3] : lit < 0.25 ? f.c[2] : f.c[1];
    });
  },
  drop(p, f, a) {
    const sp = Math.hypot(f.vx, f.vy) || 1, ux = f.vx / sp, uy = f.vy / sp, n = Math.min(f.s * 2.4, 1 + sp * 0.02 * f.s);
    for (let d = 0; d <= n; d += 0.5) {
      const w = f.s * 0.45 * (1 - d / n);
      for (let q = -w; q <= w; q += 0.5) p.dot(f.x - ux * d - uy * q, f.y - uy * d + ux * q, d < 1 ? f.c[3] : Math.abs(q) > w - 0.5 ? f.c[1] : f.c[2], a);
    }
    p.light(f.x, f.y, f.c[2], 0.35 * a);
  },
  gear(p, f, a) {
    const L = f.s, sq = Math.max(0.25, Math.abs(Math.cos(f.roll)));
    rot(p, f, L, (u, v, o) => {
      const d = Math.hypot(u, v / sq), an = Math.atan2(v / sq, u), r = L * (Math.cos(an * 8) > 0 ? 1 : 0.8);
      if (d > r || d < L * 0.34) return;
      o.a = a; o.c = d > r - 0.9 ? f.c[0] : d < L * 0.5 ? f.c[1] : v < 0 ? f.c[3] : f.c[2];
    });
  },
  scarab(p, f, a) {
    const L = f.s, open = 0.5 + 0.5 * Math.sin(f.roll * 2.2);
    rot(p, f, L * 1.7, (u, v, o) => {
      const body = (u / L) ** 2 + (v / (L * 0.62)) ** 2;
      if (body <= 1) { o.a = a; o.c = body > 0.7 ? f.c[0] : Math.abs(v) < 0.5 && u < L * 0.35 ? f.c[0] : u > L * 0.45 ? f.c[1] : v < 0 ? f.c[3] : f.c[2]; return; }
      const w = (u + L * 0.2) / (L * 0.9), h = (Math.abs(v) - L * 0.5) / (L * (0.35 + open * 0.75));
      if (h > 0 && w * w + h * h < 1) { o.a = a * 0.75; o.c = f.c[3]; }
    });
    p.glow(f.x, f.y, L * 1.6, f.c[2], 0.05 * a);
  },
  thread(p, f, a) {
    let px = f.x, py = f.y;
    for (let i = 1; i <= 8; i++) {
      const d = (i / 8) * f.s, x = f.x + Math.cos(f.a) * d - Math.sin(f.a) * Math.sin(i * 0.9 + f.roll) * 1.8, y = f.y + Math.sin(f.a) * d + Math.cos(f.a) * Math.sin(i * 0.9 + f.roll) * 1.8;
      p.line(px, py, x, y, i < 3 ? f.c[3] : i < 6 ? f.c[2] : f.c[1], a);
      px = x; py = y;
    }
  },
  note(p, f, a) {
    p.sprite(NOTE, { "#": f.c[3] }, f.x - 2, f.y - 4, { a });
    p.glow(f.x, f.y - 2, 8, f.c[2], 0.45 * a);
  },
  moth(p, f, a) {
    const L = f.s, open = Math.abs(Math.sin(f.roll * 3));
    for (const s of [-1, 1]) p.shade(f.x - L * 1.4, f.y - L, f.x + L * 1.4, f.y + L, (x, y, o) => {
      const u = ((x - f.x) * s) / (L * (0.25 + open)), v = (y - f.y + u * L * 0.3) / (L * 0.6);
      if (u < 0 || (u - 0.5) ** 2 * 4 + v * v > 1) return;
      o.a = a; o.c = (u - 0.5) ** 2 * 4 + v * v > 0.6 ? f.c[3] : f.c[2];
    });
    p.line(f.x, f.y - L * 0.5, f.x, f.y + L * 0.4, f.c[0], a);
    p.glow(f.x, f.y, L * 2, f.c[2], 0.1 * a);
  },
};

export class Flakes {
  constructor(R, floor) { this.R = R; this.floor = floor; this.list = []; }
  /** o: { c: ramp of 4+, s size, g gravity scale, drag, va, life, delay, sway, back, orbit } */
  add(kind, x, y, vx, vy, o = {}) {
    const R = this.R;
    this.list.push({ kind, x, y, vx, vy, g: o.g ?? 0.5, drag: o.drag ?? 1.2, a: o.a ?? R.range(0, TAU), va: o.va ?? R.range(-9, 9), roll: R.range(0, TAU), vr: R.range(-9, 9), s: o.s ?? 3, c: fit(o.c, 4), life: o.life ?? 1, max: o.life ?? 1, delay: o.delay ?? 0, sway: o.sway ?? 0, back: !!o.back, seed: R.range(0, TAU), bounce: o.bounce ?? 0.25, aim: !!o.aim });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      if (f.delay > 0) { f.delay -= dt; continue; }
      if ((f.life -= dt) <= 0) { this.list.splice(i, 1); continue; }
      if (f.rest) continue;
      f.vy += 620 * f.g * dt;
      f.vx -= f.vx * f.drag * dt; f.vy -= f.vy * f.drag * dt;
      f.seed += dt * 5;
      f.x += (f.vx + Math.sin(f.seed) * f.sway) * dt; f.y += (f.vy + Math.cos(f.seed * 0.7) * f.sway * 0.35) * dt;
      f.a = f.aim ? Math.atan2(f.vy, f.vx) : f.a + f.va * dt; f.roll += f.vr * dt;
      if (f.g > 0 && f.y >= this.floor && f.vy > 0) {
        f.y = this.floor - 0.2;
        if (f.kind === "drop") f.life = Math.min(f.life, 0.02);
        else if (f.vy > 60 && f.bounce > 0) (f.vy *= -f.bounce), (f.vx *= 0.6), (f.va *= 0.6);
        else (f.rest = true), (f.life = Math.min(f.life, 0.55));
      }
    }
  }
  draw(p, back) { for (const f of this.list) if (f.delay <= 0 && f.back === back) SCRAP[f.kind](p, f, Math.min(1, f.life / Math.min(0.3, f.max * 0.4))); }
}

// ------------------------------------------------------------------ recipes on a timeline

/** Energy drawn in to (x, y): accelerating streaks from a ring d px away. sy squashes the ring. */
export function gather(k, t0, t1, x, y, { d = [30, 70], rate = 70, sy = 0.8, cols, spin = 0, up = 0 } = {}) {
  const c = cols ?? [k.C[5], k.C[6], k.C[4]], R = k.R;
  k.every(t0, t1, rate, () => {
    const a = R.range(0, TAU), D = R.range(...d), T = R.range(0.2, 0.34), v = (D * 3) / (Math.exp(3 * T) - 1);
    const px = x + Math.cos(a) * D, py = y + Math.sin(a) * D * sy - up, dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1;
    k.ps.spawn(P.STREAK, px, py, (dx / l) * v - (dy / l) * v * spin, (dy / l) * v + (dx / l) * v * spin, T, R.pick(c));
  });
}

/** A shock ring on the floor: far half behind, near half in front, its light and the floor lit under it. */
export function shock(k, t0, { x = 0, y = 0, r = 90, r0 = 6, dur = 0.5, sy = 0.2, th = 8, ramp, hot = true, light = 0.5 } = {}) {
  const C = ramp ?? k.C, at = (u) => r0 + (r - r0) * ease.outCubic(u), thick = (u) => Math.max(1, th * Math.pow(1 - u, 0.8)), al = (u) => (u < 0.6 ? 1 : (1 - u) / 0.4);
  k.back(t0, t0 + dur, (p, u) => band(p, x, y, at(u), sy, thick(u), al(u), C, FAR, hot && u < 0.2));
  k.front(t0, t0 + dur, (p, u) => {
    band(p, x, y, at(u), sy, thick(u), al(u), C, NEAR, hot && u < 0.2);
    for (const s of [-1, 1]) p.glow(x + s * at(u), y, 10 + r * 0.14, C[5], light * (1 - u));
  });
}

/** The one or two hero frames of an impact: a white star flare with light. */
export function flash(k, t0, x, y, size, { ramp, rays = true, dur = 0.12, light = 1 } = {}) {
  const C = ramp ?? k.C;
  k.at(t0, () => { k.lights.add(x, y, size * 1.1, WHITE, 0.75 * light, dur); k.lights.add(x, y, size * 2.1, C[5], 0.6 * light, dur * 4); });
  k.front(t0, t0 + dur, (p, u) => {
    if (rays) flare(p, x, y, size * (1 - u * 0.35), 1 - u, C);
    p.circle(x, y, size * 0.2 * (1 - u), WHITE);
  });
}

/** Sparks, motes and stars thrown out of (x, y) around angle a (default up), over spread radians. */
export function burst(k, t0, x, y, { n = 30, a = -PI / 2, spread = 1.6, v = [80, 300], cols, spark = 0.6, size = 1, life = [0.25, 0.7], jx = 4 } = {}) {
  const R = k.R, C = cols ?? [k.C[6], k.C[5], k.C[7]];
  k.at(t0, () => {
    for (let i = 0; i < n; i++) {
      const an = a + R.range(-spread, spread), sp = R.range(...v), kind = R.next() < spark ? P.SPARK : P.MOTE;
      k.ps.spawn(kind, x + R.range(-jx, jx), y - R.range(0, 2), Math.cos(an) * sp, Math.sin(an) * sp, R.range(...life), R.pick(C), size);
    }
    for (let i = 0; i < n * 0.25; i++) k.ps.spawn(P.STAR, x + R.range(-jx, jx) * 4, y - R.range(0, 24), R.range(-30, 30), -R.range(5, 30), R.range(0.3, 0.8), R.pick(C), R.range(0.6, 2.4), R.range(0, 0.2));
  });
}

/** Tumbling scraps of one kind thrown out of (x, y). */
export function scraps(k, t0, kind, x, y, { n = 12, a = -PI / 2, spread = 1.4, v = [60, 220], s = [2, 4], c, g = 0.5, drag = 1.2, life = [0.7, 1.3], sway = 0, jx = 6, jy = 4, back = 0.3, delay = 0, va } = {}) {
  const R = k.R;
  k.at(t0, () => {
    for (let i = 0; i < n; i++) {
      const an = a + R.range(-spread, spread), sp = R.range(...v);
      k.fl.add(kind, x + R.range(-jx, jx), y - R.range(0, jy), Math.cos(an) * sp, Math.sin(an) * sp, { c: c ?? k.C.slice(2, 7), s: R.range(...s), g, drag, life: R.range(...life), sway, back: R.chance(back), delay: R.range(0, delay), ...(va === undefined ? {} : { va }) });
    }
  });
}

/** Dust or mist rolling out along the floor both ways: a low bank of many small puffs, faster ones further out. */
export function roll(k, t0, x, { n = 18, v = [40, 150], s = [4, 9], col, life = [0.5, 1], kind = P.DUST, dir = 0, jx = 8, up = [2, 14] } = {}) {
  const R = k.R, c = col ?? mix(k.C[3], hex("#8a8490"), 0.4), hi = mix(c, WHITE, 0.22), lo = scale(c, 0.62);
  k.at(t0, () => {
    for (let i = 0; i < n * 2.4; i++) {
      const sd = dir || (i % 2 ? -1 : 1), q = R.next();
      k.ps.spawn(kind, x + sd * R.range(0, jx * 2.2), -R.range(0, 5), sd * lerp(v[0], v[1], q), -R.range(...up) * (0.4 + q), R.range(...life), R.pick([c, c, hi, lo]), R.range(s[0], s[1]) * (0.35 + 0.4 * (1 - q)), R.range(0, 0.08));
    }
  });
}

/** Motes that rise and wander: the afterglow. */
export function rise(k, t0, t1, rate, { x = 0, y = 0, w = 30, h = 6, v = [10, 40], cols, kind = P.EMBER, life = [0.5, 1], s = [0.8, 2] } = {}) {
  const R = k.R, C = cols ?? [k.C[5], k.C[6]];
  k.every(t0, t1, rate, () => k.ps.spawn(kind, x + R.range(-w, w), y - R.range(0, h), R.range(-14, 14), -R.range(...v), R.range(...life), R.pick(C), R.range(...s)));
}

/** A slash crescent along an arc: { t0, cx, cy, R, a0, span, dir, W, sy, rot, sweep, hold, trail, ramp, lens, half }. */
export function cut(k, o) {
  const s = { ...swing({ cx: o.cx ?? 0, cy: o.cy ?? -30, R: o.R ?? 50, sy: o.sy ?? 0.8, rot: o.rot ?? 0, a0: o.a0 ?? -2.2, dir: o.dir ?? 1 }), span: o.span ?? 2.6, W: o.W ?? 14, t0: o.t0, sweep: o.sweep ?? 0.12, hold: o.hold ?? 0.05, trail: o.trail ?? 0.26, ramp: o.ramp ?? k.C, hot: 0, lens: o.lens ?? true };
  const end = o.t0 + s.sweep + s.hold + s.trail + 0.22;
  (o.behind ? k.back : k.front)(o.t0, end, (p, u, t) => { s.hot = clamp(1 - (t - o.t0) / 0.07); slash(p, s, t); });
  // a thinner echo of the cut, further in and later
  if (o.echo !== false) {
    const e = { ...s, R: s.R * 0.74, W: s.W * 0.4, t0: o.t0 + 0.03, hot: 0 };
    k.front(e.t0, end + 0.03, (p, u, t) => slash(p, e, t));
  }
  k.at(o.t0 + 0.04, () => {
    shavings(k.ps, k.R, s, o.shave ?? 10, [k.C[6], k.C[5], k.C[7]]);
    const [x, y] = onSwing(s, s.R, s.span * 0.7);
    k.lights.add(x, y, s.R * 0.9, s.ramp[5], 0.5, 0.3);
  });
  return s;
}

// ------------------------------------------------------------------ shapes

/** Points on a cubic bezier. */
export function bez(x0, y0, x1, y1, x2, y2, x3, y3, n = 40) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, m = 1 - t;
    return [m * m * m * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * x3, m * m * m * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t * y3];
  });
}

/**
 * A shaded tube along points: width w(u) px (half-width), lit from the upper left, a dark rim.
 * o: { to (0..1 how much of it is out), from, a, band(u, q, idx) => idx to mark scales or rings, hot (white) }.
 */
export function tube(p, pts, w, ramp, { to = 1, from = 0, a = 1, mark, hot = 0 } = {}) {
  const C = fit(ramp, 6), N = pts.length - 1, seen = Math.min(N, to * N), s0 = from * N;
  for (let i = Math.floor(s0); i < seen; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[Math.min(N, i + 1)], l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l;
    for (let d = 0; d < l; d += 0.5) {
      const ii = i + d / l;
      if (ii > seen) break;
      const u = ii / N, tip = to < 1 ? Math.min(1, (seen - ii) / (N * 0.12)) : 1, hw = w(u) * (0.15 + 0.85 * Math.sqrt(Math.max(0, tip)));
      if (hw < 0.2) continue;
      for (let q = -hw; q <= hw; q += 0.5) {
        const v = q / hw, shade = -v * (-uy * 0.45 + ux * 0.9); // > 0 faces the light
        let idx = Math.abs(v) > 1 - 0.9 / hw ? 0 : shade > 0.55 ? 5 : shade > 0.15 ? 4 : shade > -0.3 ? 3 : shade > -0.65 ? 2 : 1;
        if (mark && idx) idx = mark(u, v, idx, ii);
        p.dot(x0 + ux * d - uy * q, y0 + uy * d + ux * q, hot > 0.5 && idx ? WHITE : C[clamp(idx, 0, 5)], a);
      }
    }
  }
}

/** Where a tube's tip is at `to`. */
export function tipOf(pts, to) {
  const f = clamp(to) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), g = f - i;
  return [lerp(pts[i][0], pts[i + 1][0], g), lerp(pts[i][1], pts[i + 1][1], g)];
}

/** Draw one still scrap: x, y, size, angle, ramp, alpha. */
const RAMPS = new Map();
export function scrap(p, kind, x, y, s, a, c, al = 1, roll = 0) { let q = c; if (typeof c[0] === "string") { q = RAMPS.get(c); if (!q) RAMPS.set(c, (q = fit(c, 4))); } SCRAP[kind](p, { x, y, s, a, c: q, roll, vx: Math.cos(a) * 100, vy: Math.sin(a) * 100, seed: s * 3 }, al); }

/** A tapering blade of light from (x0, y0) to a point at (x1, y1), w px wide at its root. */
export function taper(p, x0, y0, x1, y1, w, c, a = 1, n = 8) { for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; p.beam(lerp(x0, x1, u), lerp(y0, y1, u), lerp(x0, x1, v), lerp(y0, y1, v), Math.max(0.8, w * (1 - u)), typeof c === "function" ? c(u) : c, a); } }

/** A flying ribbon of light: pts newest first, w px at the head, tapering and cooling down the ramp. */
export function streamer(p, pts, w, C, a = 1) {
  const n = pts.length;
  for (let i = 1; i < n; i++) {
    const u = i / n, [x0, y0] = pts[i - 1], [x1, y1] = pts[i], ww = w * (1 - u);
    p.beam(x0, y0, x1, y1, Math.max(1, ww), u < 0.2 ? WHITE : u < 0.45 ? C[6] : u < 0.7 ? C[5] : C[4], a * (1.2 - u));
    if (i % 2) p.glow(x0, y0, w * 2 + 4, C[5], 0.3 * a * (1 - u));
  }
}

/** Jagged cracks from the centre of a floor ellipse (sy squash). flat effects pass sy 1. */
export function crackWeb(R, n, reach, sy = 0.3, forks = 2, x0 = 0, y0 = 0, jag = 0.5) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + R.range(-0.25, 0.25), x = 0, y = 0;
    const L = reach * R.range(0.65, 1), pts = [[x0, y0]];
    while (Math.hypot(x, y) < L) {
      const st = R.range(3, 8);
      a += R.range(-jag, jag);
      x += Math.cos(a) * st; y += Math.sin(a) * st;
      pts.push([x0 + x, y0 + y * sy]);
      if (forks && R.chance(0.16) && pts.length > 2) {
        const f = [[x0 + x, y0 + y * sy]];
        let fa = a + R.sign() * R.range(0.5, 1), fx = x, fy = y;
        for (let j = R.int(2, 2 + forks); j > 0; j--) (fx += Math.cos(fa) * R.range(3, 6)), (fy += Math.sin(fa) * R.range(3, 6)), (fa += R.range(-0.4, 0.4)), f.push([x0 + fx, y0 + fy * sy]);
        out.push({ pts: f, at: Math.hypot(x, y) / reach });
      }
    }
    out.push({ pts, at: 0 });
  }
  return out;
}

/** Draw cracks grown to g (0..1), glowing with heat h (0..1), alpha a, w px wide (2+ for flat ones). */
export function drawCracks(p, web, g, h, a, C, { w = 1, dark = C[0], glow = 5 } = {}) {
  for (const c of web) {
    const q = clamp((g - c.at * 0.8) / Math.max(0.1, 1 - c.at * 0.8)), n = c.pts.length - 1, m = q * n;
    for (let i = 0; i < m; i++) {
      const f = Math.min(1, m - i), [x0, y0] = c.pts[i], [ax, ay] = c.pts[i + 1], x1 = x0 + (ax - x0) * f, y1 = y0 + (ay - y0) * f, u = i / n, hh = h * (1.15 - u * 0.7);
      const col = hh > 0.75 ? WHITE : hh > 0.5 ? C[6] : hh > 0.3 ? C[5] : hh > 0.12 ? C[3] : dark;
      if (w > 1) p.beam(x0, y0, x1, y1, w + 1.4, dark, a * 0.9);
      if (w > 1) p.beam(x0, y0, x1, y1, w, col, a); else (p.line(x0, y0 + 1, x1, y1 + 1, dark, a * 0.7), p.line(x0, y0, x1, y1, col, a));
      if (hh > 0.1 && i % 2 === 0) p.glow(x1, y1, glow, C[5], 0.4 * hh * a);
    }
  }
}

/** A soft pool of light on the floor. */
export function pool(p, x, y, rx, ry, c, k) {
  if (k <= 0.004) return;
  p.shade(x - rx, y - ry, x + rx, y + ry, (px, py, o) => {
    const d = Math.hypot((px - x) / rx, (py - y) / ry);
    if (d < 1) (o.l = c), (o.k = (1 - d) * (1 - d) * k);
  });
}

/** A scorch or stain on the floor: ragged edge, a over its life. */
export function stain(p, x, y, rx, ry, c, a, seed = 1) {
  if (a <= 0.02) return;
  p.shade(x - rx, y - ry, x + rx, y + ry, (px, py, o) => {
    const dx = (px - x) / rx, dy = (py - y) / ry, d = Math.hypot(dx, dy), e = 0.78 + 0.22 * Math.sin(Math.atan2(dy, dx) * 7 + seed) * rand(Math.floor(px / 3), Math.floor(py), seed);
    if (d > e) return;
    o.c = c; o.a = a * (1.15 - d);
  });
}

/** A column of light: white heart, tinted skirts, edges crackling upward. w half-width. k strength. */
export function column(p, x, y0, y1, w, C, k, t, { seed = 1, taper = 0, rate = 9, core = 0.3 } = {}) {
  if (w < 0.6 || k <= 0.02) return;
  const top = Math.min(y0, y1), bot = Math.max(y0, y1);
  for (let y = Math.floor(top); y < bot; y++) {
    const u = (bot - y) / (bot - top), ww = w * (1 - taper * u) * (0.86 + 0.14 * noise(y * 0.13 + t * rate, seed)), ff = u > 0.85 ? (1 - u) / 0.15 : 1;
    for (let dx = -Math.ceil(ww); dx <= ww; dx++) {
      const v = Math.abs(dx + 0.5) / ww;
      if (v > 1) continue;
      const s = noise(dx * 0.5 + seed * 9, seed + 3) * 0.2;
      p.dot(x + dx, y, v < core ? WHITE : v < core + 0.22 + s ? C[6] : v < 0.78 + s ? C[5] : C[4], k * ff * (v < core ? 1.3 : v < 0.78 ? 0.95 : 0.5));
    }
  }
  p.glowLine(x, bot, x, top, w * 2.6 + 6, C[5], 0.34 * k);
  p.glowLine(x, bot, x, top, w * 0.9 + 3, WHITE, 0.22 * k);
}

/** A straight beam of energy between two points, w half-width, with a crackling edge. */
export function ray(p, x0, y0, x1, y1, w, C, k, t, seed = 1) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  if (L < 1 || w < 0.5 || k <= 0.02) return;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (let d = 0; d <= L; d += 0.5) {
    const ww = w * (0.85 + 0.15 * noise(d * 0.12 - t * 22, seed)) * Math.min(1, d / 6 + 0.35);
    for (let q = -ww; q <= ww; q += 0.5) {
      const v = Math.abs(q) / ww;
      p.dot(x0 + ux * d - uy * q, y0 + uy * d + ux * q, v < 0.34 ? WHITE : v < 0.6 ? C[6] : v < 0.82 ? C[5] : C[4], k * (v > 0.82 ? 0.55 : 1.2));
    }
  }
  p.glowLine(x0, y0, x1, y1, w * 3 + 5, C[5], 0.4 * k);
}

/** A thick circle line (w px) in effect space: the stroke of flat marks. a may be fn(angle). */
export function hoop(p, r, w, c, a = 1, cx = 0, cy = 0) { if (r > 0.5) p.ring(cx, cy, r, w, c, typeof a === "function" ? (v, g) => a(g) : a); }

/** A mark on the floor seen from above: n copies of fn(i, angle) round a circle. */
export function around(n, spin, fn) { for (let i = 0; i < n; i++) fn(spin + (i / n) * TAU, i); }

/** A straight stroke w px wide between polar points (r0, a0) and (r1, a1). */
export function stroke(p, r0, a0, r1, a1, w, c, a = 1) { p.beam(Math.cos(a0) * r0, Math.sin(a0) * r0, Math.cos(a1) * r1, Math.sin(a1) * r1, w, c, a); }

/**
 * The danger mark every boss telegraph is built on (flat): a dim disc, a bright rim that stays readable, and a second
 * ring closing in on it. Reaches the rim at `hit`, then bursts outwards. draw(p, u, t, a) adds the boss's own crest.
 */
export function warn(k, { r = 104, hit = 1.0, C = k.C, draw, burstR = 1.18 }) {
  const end = k.D;
  k.back(0, hit + 0.1, (p, u, t) => {
    const i = smooth(0, 0.16, t), a = i * (t > hit ? 1 - (t - hit) / 0.1 : 1);
    p.disc(0, 0, r * (0.7 + 0.3 * i), (d) => (d > 0.9 ? C[4] : d > 0.6 ? C[3] : C[2]), (d) => a * (0.12 + 0.26 * d * d + 0.12 * u));
  });
  k.front(0, hit + 0.1, (p, u, t) => {
    const i = ease.outBack(clamp(t / 0.2), 1.6), a = clamp(t / 0.1) * (t > hit ? 1 - (t - hit) / 0.1 : 1), q = clamp(t / hit);
    hoop(p, r * i, 3, C[5], a);
    hoop(p, r * i - 4, 1.6, C[3], a * 0.8);
    const close = r * (0.06 + 0.94 * q);
    hoop(p, close, 2.4, (v) => (v > 0.5 ? WHITE : C[6]), a * 0.95);
    p.glowRing(0, 0, close, 9, C[5], 0.5 * a);
    p.glowRing(0, 0, r, 12, C[4], (0.3 + 0.35 * q) * a);
    draw?.(p, q, t, a);
  });
  // release: the rim flies outwards and breaks into sparks
  k.front(hit, Math.min(end, hit + 0.34), (p, u) => {
    hoop(p, r * lerp(0.96, burstR, ease.outCubic(u)), Math.max(1, 7 * (1 - u)), u < 0.3 ? WHITE : C[6], 1 - u);
    p.glowRing(0, 0, r, 20, C[5], 0.8 * (1 - u));
  });
  k.at(hit, () => {
    for (let i = 0; i < 46; i++) {
      const an = k.R.range(0, TAU), sp = k.R.range(20, 150);
      k.ps.spawn(P.MOTE, Math.cos(an) * r * 0.92, Math.sin(an) * r * 0.92, Math.cos(an) * sp, Math.sin(an) * sp, k.R.range(0.2, 0.5), k.R.pick([C[6], C[5], WHITE]), 1.4);
    }
  });
}

/** Spikes standing up out of the floor one after another: list of { x, h, w, lean, at, back }. draw(p, s, h, white) draws one. */
export function grow(k, list, { rise: up = 0.1, sink, sinkDur = 0.34, draw, onUp }) {
  for (const s of list) k.at(s.at, () => onUp?.(s));
  const layer = (back) => (p, u, t) => {
    for (const s of list) {
      if (!!s.back !== back || t < s.at) continue;
      const g = ease.outBack(clamp((t - s.at) / up), 2.2), m = smooth(sink + (s.off ?? 0), sink + (s.off ?? 0) + sinkDur, t);
      if (m < 1) draw(p, s, s.h * g * (1 - m), t - s.at < 0.05, m, t);
    }
  };
  const t0 = Math.min(...list.map((s) => s.at)), t1 = sink + sinkDur + Math.max(0, ...list.map((s) => s.off ?? 0));
  k.back(t0, t1, layer(true));
  k.front(t0, t1, layer(false));
}

/** Two short lists of evenly spread spikes along x, small at the rim, tall in the middle. */
export function spread(R, n, reach, h, w, at, gap, lean = 0.2) {
  return Array.from({ length: n }, (_, i) => {
    const q = (i + 0.5) / n * 2 - 1, d = Math.abs(q), x = q * reach + R.range(-3, 3), hh = h * (1 - d * 0.62) * R.range(0.8, 1.15);
    return { x, h: hh, w: w * (0.7 + 0.3 * (hh / h)) * R.range(0.9, 1.1), lean: Math.sign(q) * hh * lean * R.range(0.4, 1.2), at: at + d * gap + R.range(0, 0.03), back: i % 2 === 1, off: R.range(0, 0.12), seed: R.int(1, 999) };
  });
}

/** A jagged lightning or fracture line with light. */
export function arcLine(p, pts, C, a, w = 1) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (w > 1) p.beam(x0, y0, x1, y1, w, C[5], a);
    p.line(x0, y0, x1, y1, WHITE, a);
  }
  for (let i = 0; i < pts.length; i += 3) p.glow(pts[i][0], pts[i][1], 9, C[5], 0.5 * a);
}

/** Swirl of scraps around a vertical axis: position of mote i at time t. */
export function orbit(i, n, t, { r, h, turns = 1, lift = 0, sy = 0.28, seed = 1, spin = 4 }) {
  const a = rand(i, seed) * TAU + t * spin * (0.8 + 0.4 * rand(i, seed, 2)), v = rand(i, seed, 3), y = -h * fract(v + t * lift), rr = r * (0.55 + 0.45 * rand(i, seed, 4));
  return { x: Math.cos(a) * rr, y: y + Math.sin(a) * rr * sy, z: Math.sin(a), a };
}

export const jitter = (R, v) => R.range(-v, v);
