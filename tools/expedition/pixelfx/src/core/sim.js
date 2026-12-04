// Simulated particles, debris and lights, for effects that want real physics: sparks that streak and bounce
// off the floor, shards that tumble and settle, vapour and smoke that swell and thin, lights that flare and die.
// Adapted from Sprite Fusion's open-source pixel art VFX (https://www.spritefusion.com/pixel-art-vfx),
// MIT License, Copyright (c) 2026 Hugo Duprez. Units here are art pixels and seconds; draw through a Painter,
// so effects stay in local space and mirror or rotate like any other.

import { Rng, clamp, TAU } from "./math.js";
import { hex, scale, mix, rgb, WHITE } from "./color.js";

export const GRAVITY = 950; // px/s²
const CROSS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const HOT = ["#fff3a6", "#ffe26b", "#ff8a2a", "#f2561d"].map(hex);
/** Fire from white-hot to smouldering, and smoke from fresh to thin: the ramps FIRE puffs and SMOKE walk down. */
export const FIRE_RAMP = ["#ffffff", "#fff3a6", "#ffe26b", "#ffc23d", "#ff8a2a", "#f2561d", "#c9281f", "#8a1f17", "#4a1712"].map(hex);
export const SMOKE_RAMP = ["#7b6f72", "#5d5660", "#433d48", "#2b2630", "#1a171e"].map(hex);
const rampAt = (r, t) => r[Math.min(r.length - 1, Math.max(0, Math.floor(t * r.length)))];

// ---- fine detail, used only on the fine painter (p.dens > 1, see hd.js)
/** A tapered stroke: w0 units wide at its start, w1 at its end. c may be a function of u. */
export function needle(p, x0, y0, x1, y1, w0, w1, c, a = 1) {
  const K = p.dens, L = Math.hypot(x1 - x0, y1 - y0) || 1e-6, n = Math.max(1, Math.ceil(L * K)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
  for (let i = 0; i <= n; i++) {
    const u = i / n, w = w0 + (w1 - w0) * u, m = Math.max(0, Math.round((w * K - 1) / 2)), cc = typeof c === "function" ? c(u) : c, aa = typeof a === "function" ? a(u) : a;
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    for (let j = -m; j <= m; j++) p.sub(x + (nx * j) / K, y + (ny * j) / K, cc, aa);
  }
}
const soft4 = (a) => (d) => a * Math.min(1, Math.ceil((1 - d) * 2.6 * 4) / 4);
/** A billow: a soft body with smaller lobes round its rim, lit from the upper left, dark underneath. */
function billow(p, x, y, r, c, a, seed, lit) {
  if (r < 1.4) return p.disc(x, y, r, c, soft4(a));
  p.disc(x, y, r * 0.92, c, soft4(a * 0.62));
  const n = r > 5 ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const g = seed * 1.7 + (i * TAU) / n + Math.sin(seed * 3.1 + i * 2.3) * 0.5, q = r * (0.5 + 0.16 * Math.sin(seed * 5.3 + i * 4.1));
    const lx = x + Math.cos(g) * q, ly = y + Math.sin(g) * q * 0.85, lr = r * (0.36 + 0.12 * Math.sin(seed * 2.2 + i * 3.7));
    const top = -Math.sin(g) * 0.6 - Math.cos(g) * 0.35;
    p.disc(lx, ly, lr, top > 0 ? mix(c, WHITE, 0.1 * top * (0.4 + lit)) : scale(c, 1 + 0.3 * top), soft4(a * 0.55));
    if (lit > 0 && top > 0.25 && lr > 1.2) p.disc(lx - lr * 0.22, ly - lr * 0.3, lr * 0.55, mix(c, WHITE, 0.2 * top), soft4(a * 0.45 * lit));
  }
}
/** A ball of flame with a licking rim and four tones inside. hot..cold: colours from the heart to the rim. */
export function flameBall(p, x, y, r, tones, seed, t, tx = 0, ty = -1) {
  const n = tones.length, R = r * 1.5;
  p.shade(x - R, y - R, x + R, y + R, (px, py, o) => {
    const dx = px - x, dy = py - y, along = (dx * tx + dy * ty) / r, ang = Math.atan2(dy, dx);
    const wob = 0.9 + 0.1 * Math.sin(ang * 3 + seed * 7 + t * 9) + 0.07 * Math.sin(ang * 7 - seed * 11 - t * 13) + Math.max(0, along) * 0.32;
    const d = Math.hypot(dx, dy) / (r * wob);
    if (d > 1) return;
    // the heart sits back from the tongue, up and to the left
    const h = Math.hypot(dx + r * 0.16, dy + r * 0.2) / (r * wob) + 0.1 * Math.sin(dx * 1.7 + seed * 9) * Math.sin(dy * 1.9 - t * 11);
    o.c = tones[h < 0.36 ? 0 : h < 0.66 ? Math.min(1, n - 1) : h < 0.9 ? Math.min(2, n - 1) : n - 1];
  });
}

/** Particle kinds. */
export const P = { SPARK: 0, MOTE: 1, STREAK: 2, FLAKE: 3, VAPOUR: 4, DUST: 5, STAR: 6, EMBER: 7, SMOKE: 8, FIRE: 9, BRAND: 10, GRIT: 11 };
/** Particle flags: SMOKES (a FIRE puff leaves smoke when it dies), BIG (bigger, slower smoke), BACK (draw behind). */
export const PF = { SMOKES: 1, BIG: 2, BACK: 4 };
const SOFT = new Set([P.VAPOUR, P.DUST, P.SMOKE]);

/**
 * A particle system. opts: { seed, ground: (x) => floor y (local px; sparks bounce on it), sparks: [head..tail]
 * colors for SPARK, haze: color vapour glows with }.
 * spawn(kind, x, y, vx, vy, life, color, size); update(dt); draw(p, layer): "back" draws the soft kinds
 * (vapour, dust, smoke), "front" the rest, nothing for both.
 */
export class Particles {
  constructor(opts = {}) {
    this.R = opts.rng ?? new Rng(opts.seed ?? 1);
    this.list = [];
    this.t = 0;
    this.ground = opts.ground ?? (() => Infinity);
    this.sparks = (opts.sparks ?? HOT).map(hex);
    this.haze = opts.haze === undefined ? null : hex(opts.haze);
    this.onLand = opts.onLand ?? null; // (x, y) when a BRAND hits the floor
  }
  /** delay: seconds before it appears; flag: PF bits. col 0 lets FIRE and SMOKE use their own ramps. */
  spawn(k, x, y, vx, vy, life, col = WHITE, size = 1, delay = 0, flag = 0) {
    this.list.push({ k, x, y, vx, vy, life, max: life, col: col ? hex(col) : 0, size, seed: this.R.next() * 100, delay, flag });
  }
  get count() {
    return this.list.length;
  }
  update(dt) {
    this.t += dt;
    const R = this.R, t = this.t;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      if ((p.life -= dt) <= 0) {
        if (p.k === P.FIRE && p.flag & PF.SMOKES) {
          const big = p.flag & PF.BIG;
          this.spawn(P.SMOKE, p.x, p.y, p.vx * 0.6, p.vy * 0.6 - 6, big ? R.range(1.3, 2.3) : R.range(0.8, 1.4), 0, p.size * (big ? 0.85 : 0.7), 0, big ? PF.BIG : 0);
        }
        this.list.splice(i, 1);
        continue;
      }
      switch (p.k) {
        case P.FIRE:
          p.vy -= 95 * dt;
          p.vx += Math.sin(t * 17 + p.seed) * 30 * dt;
          p.vx -= p.vx * 5 * dt;
          p.vy -= p.vy * 3.2 * dt;
          break;
        case P.GRIT: {
          p.vy += GRAVITY * dt;
          p.vx -= p.vx * 0.8 * dt;
          const g = this.ground(p.x), ny = p.y + p.vy * dt;
          p.x += p.vx * dt;
          if (p.vy > 0 && p.y <= g && ny >= g) {
            p.y = g - 0.25;
            if (p.vy > 130 && R.chance(0.4)) (p.vy = -p.vy * 0.25), (p.vx = p.vx * 0.5 + R.range(-10, 10));
            else (p.vx = p.vy = 0), (p.life = Math.min(p.life, 0.5));
          } else p.y = ny;
          continue;
        }
        case P.BRAND: {
          // a burning chunk: arcs, trails flame, and starts a little fire where it lands
          p.vy += GRAVITY * 0.8 * dt;
          p.vx -= p.vx * 0.9 * dt;
          if (R.chance(0.9 * Math.min(1, dt * 60))) this.spawn(P.FIRE, p.x, p.y, p.vx * 0.1 + R.range(-7, 7), p.vy * 0.1 - 10, R.range(0.16, 0.32), 0, R.range(0.9, 1.7) * (0.5 + (p.life / p.max) * 0.6), 0, R.chance(0.4) ? PF.SMOKES : 0);
          const g = this.ground(p.x), ny = p.y + p.vy * dt;
          p.x += p.vx * dt;
          if (p.vy > 0 && p.y <= g && ny >= g) {
            this.onLand?.(p.x, g);
            this.list.splice(i, 1);
          } else p.y = ny;
          continue;
        }
        case P.SPARK: {
          p.vy += GRAVITY * 0.45 * dt;
          p.vx -= p.vx * 2.2 * dt;
          p.vy -= p.vy * 2.2 * dt;
          const g = this.ground(p.x), ny = p.y + p.vy * dt;
          p.x += p.vx * dt;
          if (p.vy > 0 && p.y <= g && ny >= g) (p.vy = -p.vy * 0.45), (p.vx *= 0.7), (p.y = g - 0.25);
          else p.y = ny;
          continue;
        }
        case P.STREAK: (p.vx += p.vx * 3 * dt), (p.vy += p.vy * 3 * dt); break;
        case P.FLAKE:
          p.vx -= p.vx * 2.2 * dt;
          p.vy -= p.vy * 2.2 * dt - 35 * dt;
          p.x += Math.sin(this.t * 2.5 + p.seed) * 7 * dt;
          break;
        case P.EMBER:
          p.vy += (-30 + Math.sin(t * 3 + p.seed) * 20) * dt;
          p.vx += Math.cos(t * 2.3 + p.seed) * 45 * dt;
          p.vx -= p.vx * 1.6 * dt;
          p.vy -= p.vy * 1.6 * dt;
          break;
        case P.SMOKE: {
          const big = p.flag & PF.BIG;
          p.vy -= (big ? 23 : 16) * dt;
          p.vx += Math.sin(t * 1.3 + p.seed) * 8 * dt;
          p.vx -= p.vx * 1.6 * dt;
          p.vy -= p.vy * 1.2 * dt;
          break;
        }
        case P.MOTE: p.vx -= p.vx * 0.6 * dt; p.vy -= p.vy * 0.6 * dt; break;
        default: {
          const drag = SOFT.has(p.k) ? 4 : 1.6;
          p.vx -= p.vx * drag * dt;
          p.vy -= p.vy * drag * dt + 5 * dt;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  draw(p, layer) {
    for (const q of this.list) {
      if (q.delay > 0) continue;
      if (layer && (SOFT.has(q.k) || q.flag & PF.BACK ? "back" : "front") !== layer) continue;
      const k = q.life / q.max, x = q.x, y = q.y, sp = Math.hypot(q.vx, q.vy) || 1, ux = q.vx / sp, uy = q.vy / sp;
      switch (q.k) {
        case P.SPARK: {
          const S = this.sparks, head = k > 0.6 ? S[0] : k > 0.3 ? S[1] : S[2], len = Math.min(9, 1 + sp * 0.022);
          if (p.dens > 1) {
            const tail = len * 1.45;
            needle(p, x - ux * tail, y - uy * tail, x, y, 0, 0.5 + 0.7 * k, (u) => (u < 0.45 ? S[S.length - 1] : u < 0.75 ? S[2] : head), (u) => 0.35 + u);
            if (k > 0.35) p.sub(x, y, WHITE);
            p.glow(x, y, 3, head, 0.45 * k);
            break;
          }
          p.line(x - ux * len, y - uy * len, x - ux * len * 0.4, y - uy * len * 0.4, k > 0.5 ? head : S[S.length - 1]);
          p.line(x - ux * len * 0.45, y - uy * len * 0.45, x, y, head);
          p.glow(x, y, 3, head, 0.45 * k);
          break;
        }
        case P.MOTE: {
          const len = Math.min(16, 0.5 + sp * 0.026) * q.size, a = k < 0.35 ? k / 0.35 : 1;
          if (p.dens > 1) {
            needle(p, x - ux * len * 1.2, y - uy * len * 1.2, x, y, 0, 0.8, (u) => (u < 0.55 ? scale(q.col, 0.55) : u < 0.92 ? q.col : mix(q.col, WHITE, 0.6)), (u) => a * (0.25 + u));
            p.glow(x, y, 2.5 + q.size, q.col, 0.4 * k);
            break;
          }
          p.line(x - ux * len, y - uy * len, x - ux * len * 0.35, y - uy * len * 0.35, scale(q.col, 0.55), a);
          p.line(x - ux * len * 0.4, y - uy * len * 0.4, x, y, q.col, a);
          p.glow(x, y, 2.5 + q.size, q.col, 0.4 * k);
          break;
        }
        case P.STREAK: {
          const L = clamp(sp / 30, 1, 7);
          if (p.dens > 1) {
            needle(p, x - ux * L * 1.25, y - uy * L * 1.25, x, y, 0, 0.9, (u) => (u > 0.84 ? WHITE : u > 0.45 ? q.col : scale(q.col, 0.6)), (u) => 0.2 + u * 1.1);
            p.glow(x, y, 4, q.col, 0.4);
            break;
          }
          for (let d = L; d >= 0; d -= 0.5) p.dot(x - ux * d, y - uy * d, d < 1 ? WHITE : d < L * 0.5 ? q.col : scale(q.col, 0.6), d < L * 0.5 ? 1 : 1.2 - d / L);
          p.glow(x, y, 4, q.col, 0.4);
          break;
        }
        case P.FLAKE: {
          const a = Math.min(1, k * 3);
          if (p.dens > 1) {
            // a little six-armed flake, turning as it falls
            const arm = q.size > 1.3 ? 1.5 : 0.75, spin = q.seed + this.t * 1.4;
            for (let i = 0; i < 6; i++) p.hair(x, y, x + Math.cos(spin + (i * TAU) / 6) * arm, y + Math.sin(spin + (i * TAU) / 6) * arm, scale(q.col, 0.85), a);
            p.sub(x, y, WHITE, a);
            break;
          }
          p.dot(x, y, q.col, a);
          if (q.size > 1.3) for (const [dx, dy] of CROSS) p.dot(x + dx, y + dy, scale(q.col, 0.8), a * 0.8);
          break;
        }
        case P.VAPOUR: {
          const r = q.size * (0.6 + (1 - k) * 0.9);
          if (p.dens > 1) billow(p, x, y, r * 1.06, q.col, Math.pow(k, 1.3) * 0.5, q.seed, 0.4);
          else p.disc(x, y, r, q.col, Math.pow(k, 1.3) * 0.45);
          if (this.haze) p.glow(x, y, r * 1.8, this.haze, 0.16 * k);
          break;
        }
        case P.DUST: p.dens > 1 ? billow(p, x, y, q.size * (0.6 + (1 - k) * 0.9) * 1.06, q.col, Math.pow(k, 1.3) * 0.72, q.seed, 0.7) : p.disc(x, y, q.size * (0.6 + (1 - k) * 0.9), q.col, Math.pow(k, 1.3) * 0.7); break;
        case P.SMOKE: {
          // three soft discs: a body, a denser core sitting low, a lit cap while it's young
          const age = 1 - k, big = q.flag & PF.BIG;
          const r = q.size * (0.65 + Math.min(1, age * 2.5) * 0.45 + age * (big ? 0.5 : 0.4));
          const a = Math.min(1, age * 12) * Math.min(1, k * 2.4) * (big ? 0.7 : 0.58);
          const c = q.col ? mix(q.col, rampAt(SMOKE_RAMP, age), age) : rampAt(SMOKE_RAMP, age * 1.05);
          if (p.dens > 1) {
            billow(p, x, y, r * 1.04, c, a * 0.8, q.seed, age < 0.6 ? 1 - age : 0.2);
            break;
          }
          p.disc(x, y, r, c, a * 0.45);
          p.disc(x + r * 0.05, y + r * 0.06, r * 0.74, c, a * 0.62);
          if (age < 0.5) p.disc(x - r * 0.22, y - r * 0.3, r * 0.5, mix(c, WHITE, 0.12), a * 0.4 * (1 - age * 2));
          break;
        }
        case P.FIRE: {
          // a ball of flame that cools down the ramp as it rises: a darker rim, a lit core, a tongue on top
          const age = 1 - k, heat = Math.min(0.999, Math.pow(age, 0.62) + (q.seed % 1) * 0.1), F = FIRE_RAMP, n = F.length;
          const idx = Math.min(n - 2, Math.floor(heat * (n - 1)));
          const r = q.size * (0.55 + 0.45 * Math.min(1, age * 7)) * (1 - age * 0.55), c = F[idx];
          if (idx >= n - 2) p.disc(x, y, r, c, p.dens > 1 ? soft4(Math.min(1, k * 3) * 0.85) : Math.min(1, k * 3) * 0.85);
          else if (p.dens > 1) {
            flameBall(p, x, y, r * 1.02, [F[Math.max(0, idx - 1)], c, F[Math.min(n - 1, idx + 1)], F[Math.min(n - 1, idx + 2)]], q.seed, this.t);
            if (idx < 6) p.glow(x, y, r * 2.4 + 2, c, 0.18 * k);
          } else {
            p.circle(x, y, r, F[Math.min(n - 1, idx + 2)]);
            p.circle(x - r * 0.16, y - r * 0.22, r * 0.78, c);
            if (r > 1.6) p.circle(x, y - r * 0.9, r * 0.42, c);
            if (idx <= 3 && r > 1.8) p.circle(x - r * 0.28, y - r * 0.34, r * 0.36, F[Math.max(0, idx - 1)]);
            if (idx < 6) p.glow(x, y, r * 2.4 + 2, c, 0.18 * k);
          }
          break;
        }
        case P.BRAND:
          p.circle(x, y, 1.6, HOT[3]);
          p.px(x, y, Math.sin(this.t * 40 + q.seed) > 0 ? HOT[0] : HOT[1]);
          p.px(x + 1, y, HOT[1]);
          p.glow(x, y, 7, HOT[2], 0.45);
          break;
        case P.GRIT:
          if (p.dens > 1 && (k > 0.25 || k * 4 > 0.5)) {
            const w = q.size >= 2 ? 1 : 0.5;
            p.circle(x, y, w, (d, g) => (d > 0.72 && Math.sin(g) > 0 ? scale(q.col, 0.55) : Math.sin(g + 0.8) < -0.2 ? mix(q.col, WHITE, 0.25) : q.col));
          } else if (k > 0.25 || k * 4 > 0.5) {
            p.px(x, y, q.col);
            if (q.size >= 2) p.px(x + 1, y, q.col), p.px(x, y + 1, scale(q.col, 0.8)), p.px(x + 1, y + 1, scale(q.col, 0.7));
          }
          break;
        case P.EMBER: {
          const c = k > 0.6 ? this.sparks[0] : k > 0.3 ? this.sparks[1] : this.sparks[2];
          if (k < 0.25 && Math.sin(this.t * 40 + q.seed) < 0) break;
          if (p.dens > 1) {
            p.circle(x, y, 0.42 + 0.24 * q.size * k, (d) => (d < 0.5 && k > 0.4 ? mix(c, WHITE, 0.55) : d < 0.8 ? c : this.sparks[this.sparks.length - 1]));
            p.sub(x - q.vx * 0.012, y - q.vy * 0.012 + 0.6, this.sparks[this.sparks.length - 1], k);
            p.glow(x, y, 3 + q.size, c, 0.35 * k);
            break;
          }
          p.px(x, y, c);
          if (q.size > 1.5) p.px(x, y + 1, this.sparks[this.sparks.length - 1]);
          p.glow(x, y, 3 + q.size, c, 0.35 * k);
          break;
        }
        default: {
          // STAR: a twinkling cross, arms set by size
          const tw = 0.6 + 0.4 * Math.sin(this.t * (8 + (q.seed % 5)) + q.seed);
          if (q.size < 1) {
            if (tw * k > 0.25) p.px(x, y, tw > 0.8 ? WHITE : q.col);
            p.glow(x, y, 3, q.col, 0.4 * k * tw);
            break;
          }
          sparkle(p, x, y, q.size * tw * Math.min(1, k * 3), q.col, scale(q.col, 0.75), 0.5 * k * tw);
        }
      }
    }
  }
}

/**
 * Little fires burning where something landed: add(x, y, life, power) feeds FIRE puffs (and the odd ember)
 * into a particle system, fading over its life. update(dt); drawBack(p) adds a hot pixel and a glow at its foot.
 */
export class Blazes {
  constructor(ps) {
    this.ps = ps;
    this.list = [];
  }
  add(x, y, life, power) {
    this.list.push({ x, y, life, max: life, acc: this.ps.R.next(), power });
  }
  get count() {
    return this.list.length;
  }
  update(dt) {
    const ps = this.ps, R = ps.R;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if ((b.life -= dt) <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      const k = b.life / b.max, intensity = b.power * (k > 0.7 ? 1 : 0.35 + (k / 0.7) * 0.65);
      for (b.acc += dt * (6 + 16 * intensity); b.acc > 1; b.acc--) {
        const s = R.range(1.2, 2.8) * intensity;
        ps.spawn(P.FIRE, b.x + R.range(-1.5, 1.5), b.y - s * 0.6, R.range(-6, 6), R.range(-30, -12), R.range(0.28, 0.6), 0, s, 0, PF.BACK | (R.chance(0.3) ? PF.SMOKES : 0));
        if (R.chance(0.06)) ps.spawn(P.EMBER, b.x, b.y - 1.5, R.range(-15, 15), R.range(-45, -15), R.range(0.6, 1.4), HOT[2], 1, 0, PF.BACK);
      }
    }
  }
  drawBack(p) {
    for (const b of this.list) {
      const k = b.life / b.max;
      p.px(b.x, b.y, k > 0.4 ? (Math.sin(b.life * 31 + b.x) > 0 ? HOT[1] : HOT[2]) : HOT[3]);
      p.glow(b.x, b.y, 6 + 5 * k * b.power, HOT[2], 0.3 * k * b.power);
    }
  }
}

/** Debris kinds. */
export const B = { SHARD: 0, CHUNK: 1, DRIP: 2 };

/**
 * Rigid debris that tumbles, bounces and settles. add({ kind, x, y, vx, vy, a, va, s (size), c (color), ramp
 * (chunk shading, dark to bright), g (gravity scale), drag, bounce, life }); update(dt); draw(p).
 */
export class Bits {
  constructor(opts = {}) {
    this.list = [];
    this.ground = opts.ground ?? (() => Infinity);
  }
  add(b) {
    const life = b.life ?? 1;
    this.list.push({ kind: B.SHARD, vx: 0, vy: 0, a: 0, va: 0, s: 1, c: WHITE, g: 1, drag: 0, bounce: 0, rest: false, ...b, life, max: life });
  }
  get count() {
    return this.list.length;
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if ((b.life -= dt) <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      if (b.rest) continue;
      b.vy += GRAVITY * b.g * dt;
      b.vx -= b.vx * b.drag * dt;
      b.vy -= b.vy * b.drag * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
      const floor = this.ground(b.x), sp = b.vy;
      if (b.g <= 0 || b.y < floor || sp <= 0) continue;
      b.y = floor - 0.01;
      if (b.kind === B.DRIP) b.life = 0;
      else if (b.bounce > 0 && sp > 70) (b.vy = -sp * b.bounce), (b.vx *= 0.7), (b.va *= 0.6);
      else (b.rest = true), (b.vx = b.vy = 0);
    }
  }
  draw(p) {
    for (const b of this.list) {
      const a = Math.min(1, b.life / 0.4), ca = Math.cos(b.a), sa = Math.sin(b.a);
      if (b.kind === B.SHARD) {
        if (p.dens > 1) {
          // a sliver with a lit edge and a dark one
          const h = b.s / 2, nx = -sa, ny = ca;
          needle(p, b.x - ca * h * 1.1, b.y - sa * h * 1.1, b.x + ca * h * 1.1, b.y + sa * h * 1.1, 0.9, 0.2, (u) => (u > 0.8 ? WHITE : hex(b.c)), a);
          p.hair(b.x - ca * h + nx * 0.4, b.y - sa * h + ny * 0.4, b.x + ca * h * 0.4 + nx * 0.4, b.y + sa * h * 0.4 + ny * 0.4, mix(hex(b.c), WHITE, 0.45), a);
          p.hair(b.x - ca * h - nx * 0.4, b.y - sa * h - ny * 0.4, b.x + ca * h * 0.4 - nx * 0.4, b.y + sa * h * 0.4 - ny * 0.4, scale(hex(b.c), 0.6), a);
          continue;
        }
        for (let d = -b.s / 2; d <= b.s / 2; d += 0.5) p.dot(b.x + ca * d, b.y + sa * d, d > b.s / 2 - 0.6 ? WHITE : hex(b.c), a);
      } else if (b.kind === B.DRIP) {
        p.dot(b.x, b.y, hex(b.c), a);
        p.dot(b.x, b.y - 1, hex(b.c), a * 0.5);
      } else {
        // a shaded chunk: lit top-left, dark bottom-right, a dark rim
        const R = (b.ramp ?? ["#1c2030", "#3a4a66", "#6e86a8", "#a8c0dc", "#e8f2ff"]).map(hex), n = R.length;
        if (p.dens > 1) {
          p.shade(b.x - b.s - 1, b.y - b.s - 1, b.x + b.s + 1, b.y + b.s + 1, (px, py, o) => {
            const u = (px - b.x) * ca + (py - b.y) * sa, v = -(px - b.x) * sa + (py - b.y) * ca, d = Math.abs(u) / b.s + Math.abs(v) / (b.s * 0.62);
            if (d > 1.15) return;
            const edge = Math.abs(u * 0.62 - Math.abs(v)) < 0.28;
            o.c = d > 0.98 ? R[0] : edge ? R[n - 1] : v < 0 ? (u < 0 ? R[n - 1] : R[n - 2]) : u < 0 ? R[n - 3] : R[Math.max(1, n - 4)];
            o.a = a;
          });
          continue;
        }
        const x = Math.round(b.x), y = Math.round(b.y), r = Math.ceil(b.s) + 1;
        for (let py = -r; py <= r; py++)
          for (let px = -r; px <= r; px++) {
            const u = (px + 0.5) * ca + (py + 0.5) * sa, v = -(px + 0.5) * sa + (py + 0.5) * ca;
            const d = Math.abs(u) / b.s + Math.abs(v) / (b.s * 0.62);
            if (d > 1.3) continue;
            p.dot(x + px, y + py, d > 1 ? R[0] : v < 0 ? (u < 0 ? R[n - 1] : R[n - 2]) : u < 0 ? R[n - 3] : R[Math.max(1, n - 4)], a);
          }
      }
    }
  }
}

/** Lights that flare and die: add(x, y, r, color, k, life); update(dt); draw(p). */
export class Lights {
  constructor() {
    this.list = [];
  }
  add(x, y, r, color, k, life) {
    this.list.push({ x, y, r, color: hex(color), k, life, max: life });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i].life -= dt) <= 0) this.list.splice(i, 1);
  }
  draw(p) {
    for (const l of this.list) {
      const k = l.life / l.max;
      p.glow(l.x, l.y, l.r * (0.55 + 0.45 * k), l.color, l.k * k * k);
    }
  }
}

/** A star glint: arms of length arm in color c with tips in tip, a white heart, light. */
export function sparkle(p, x, y, arm, c, tip = c, k = 0.6) {
  const n = Math.round(arm);
  if (n < 1) return;
  if (p.dens > 1) {
    const K = p.dens;
    for (const [dx, dy] of CROSS) needle(p, x, y, x + dx * (n + 0.5), y + dy * (n + 0.5), n >= 4 ? 1 : 0.67, 0, (u) => (u < 0.3 ? WHITE : u < 0.62 ? c : tip));
    if (n >= 3) for (const [dx, dy] of DIAG) needle(p, x, y, x + dx * (n >= 6 ? 2.6 : 1.4), y + dy * (n >= 6 ? 2.6 : 1.4), 0.67, 0, (u) => (u < 0.5 ? c : tip));
    p.shade(x - 1.2, y - 1.2, x + 1.2, y + 1.2, (px, py, o) => { if (Math.abs(px - x) + Math.abs(py - y) < 0.55 + Math.min(0.6, n / 12) + 0.5 / K) o.c = WHITE; });
    p.glow(x, y, 4 + n * 2, c, k);
    return;
  }
  const X = Math.floor(x), Y = Math.floor(y);
  for (let d = 1; d <= n; d++) {
    const cc = d > n * 0.6 ? tip : c;
    for (const [dx, dy] of CROSS) p.px(X + dx * d, Y + dy * d, cc);
  }
  if (n >= 3) for (const [dx, dy] of DIAG) p.px(X + dx, Y + dy, c);
  if (n >= 6) for (const [dx, dy] of DIAG) p.px(X + dx * 2, Y + dy * 2, tip);
  p.px(X, Y, WHITE);
  p.glow(x, y, 4 + n * 2, c, k);
}

/** An 8-ray flare: long rays on the axes, shorter between, fading out along their length. ramp dark to bright. */
export function flare(p, x, y, L, k, ramp) {
  if (L < 1) return;
  const R = ramp.map(hex), n = R.length;
  for (let i = 0; i < 8; i++) {
    const an = (i * Math.PI) / 4, len = i % 4 === 0 ? L : i % 2 === 0 ? L * 0.6 : L * 0.3, ca = Math.cos(an), sa = Math.sin(an);
    if (p.dens > 1) {
      needle(p, x, y, x + ca * len, y + sa * len, Math.min(2.2, 0.9 + L * 0.03), 0, (u) => (u < 0.35 ? WHITE : u < 0.7 ? R[n - 2] : R[n - 3]), (u) => (u < 0.6 ? 1 : k * 1.5 * (1 - u) + 0.2));
      if (len > 8) needle(p, x, y, x + Math.cos(an + 0.2) * len * 0.45, y + Math.sin(an + 0.2) * len * 0.45, 0.6, 0, (u) => (u < 0.4 ? R[n - 2] : R[n - 3]), (u) => k * 1.4 * (1 - u));
      continue;
    }
    for (let d = 0; d <= len; d += 0.5) {
      const u = d / len;
      p.dot(x + ca * d, y + sa * d, u < 0.35 ? WHITE : u < 0.7 ? R[n - 2] : R[n - 3], u < 0.6 ? 1 : k * 1.5 * (1 - u) + 0.2);
    }
  }
}

/**
 * A ring on a tilted plane (sy squashes it: 0.16 lies on the floor, 1 stands up), thickness th inward, alpha k,
 * colored by depth through the band with ramp (dark to bright). keep(angle) picks which part to draw, so the
 * far half can go behind things and the near half in front: (g) => Math.sin(g) < 0 is the far half.
 */
export function band(p, cx, cy, r, sy, th, k, ramp, keep = () => true, hot = false) {
  if (r <= 0 || k <= 0) return;
  const R = ramp.map(hex), n = R.length;
  const K = p.dens;
  for (let j = 0, m = Math.ceil(r * TAU * 1.2 * K); j < m; j++) {
    const ang = (j / m) * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
    if (!keep(ang)) continue;
    if (K > 1) {
      // fine: a bright hairline rim, then a body that breaks up into streaks
      const fray = 0.75 + 0.35 * Math.sin(ang * 23 + r * 0.6) * Math.sin(ang * 9 - r * 0.25);
      for (let o = th * fray; o >= 0; o -= 1 / K) {
        const u = o / th, c = u < 0.1 ? (hot ? WHITE : R[n - 1]) : u < 0.35 ? R[n - 2] : u < 0.65 ? R[n - 3] : R[n - 4];
        p.sub(cx + ca * (r - o), cy + sa * (r - o) * sy, c, k * (u < 0.35 ? 1.2 : 1.1 - u));
        if (sy < 0.6) p.sub(cx + ca * (r - o), cy + sa * (r - o) * sy + 1 / K, c, k * (u < 0.35 ? 1.2 : 1.1 - u));
      }
      continue;
    }
    for (let o = th; o >= 0; o -= 0.5) {
      const u = o / th, c = u < 0.15 ? (hot ? WHITE : R[n - 1]) : u < 0.4 ? R[n - 2] : u < 0.7 ? R[n - 3] : R[n - 4];
      p.dot(cx + ca * (r - o), cy + sa * (r - o) * sy, c, k * (u < 0.4 ? 1.2 : 1.15 - u));
    }
  }
}

/**
 * A faceted crystal spike standing on (x, base), height h, base width w, leaning lean px at the tip, shaded in
 * ramp (dark to bright, 6+ steps): a lit ridge, a bright left face, a darker right face, a dark rim.
 * opts: { a (alpha), white (flash it white), glint (0..1 height of a sweeping highlight, or -1) }.
 */
export function crystal(p, x, base, h, w, lean, ramp, opts = {}) {
  if (h < 1.5) return;
  const R = ramp.map(hex), n = R.length, C = (i) => R[Math.max(0, n - 1 - i)];
  const a = opts.a ?? 1, top = base - h, ridge0 = x - w * 0.14, glint = opts.glint ?? -1;
  const inside = (px, py) => {
    const u = (base - (py + 0.5)) / h;
    return u >= 0 && u <= 1 && Math.abs(px + 0.5 - (x + lean * u)) <= (w / 2) * (1 - u) + 0.35;
  };
  if (p.dens > 1) {
    // fine: the same spike with a beveled rim, inner fracture lines and a lit base
    const K = p.dens, q = 1 / K, fs = x * 7.13 + h * 3.7;
    for (let py = Math.floor(top) - 1; py < Math.ceil(base); py += q)
      for (let px = Math.floor(x - w / 2 - Math.abs(lean) - 2); px <= Math.ceil(x + w / 2 + Math.abs(lean) + 2); px += q) {
        const fx = px + q / 2, u = (base - (py + q / 2)) / h;
        if (u < 0 || u > 1) continue;
        const c = x + lean * u, hw = (w / 2) * (1 - u) + 0.22, off = fx - c;
        if (Math.abs(off) > hw) { if (Math.abs(off) < hw + q * 1.3) p.sub(fx, py + q / 2, R[0], a); continue; }
        if (opts.white) { p.sub(fx, py + q / 2, WHITE, a); continue; }
        const rx = ridge0 + (x + lean - ridge0) * u, side = fx - rx, rim = hw - Math.abs(off);
        let col = u > 0.94 ? WHITE : Math.abs(side) < q * 1.1 ? C(1) : side < 0 ? (rim < q * 1.6 ? C(1) : side / Math.min(-0.01, c - hw - rx) < 0.45 ? C(3) : C(2)) : rim < q * 1.6 ? C(Math.min(n - 2, 6)) : side / Math.max(0.01, c + hw - rx) > 0.55 ? C(5) : C(4);
        const crack = Math.abs(Math.sin(u * h * 0.55 + fs) * w * 0.22 - off + Math.sin(u * 9 + fs) * w * 0.1);
        if (w > 4 && crack < q * 0.8 && u > 0.1 && u < 0.85) col = side < 0 ? C(1) : C(3);
        if (u < 0.12 && ((px * K + py * K) & 1)) col = C(2);
        if (glint >= 0 && side <= 0.6) { const g = Math.abs(u - glint + off * 0.01); if (g < 0.04) col = WHITE; else if (g < 0.09) col = C(1); }
        p.sub(fx, py + q / 2, col, a);
      }
    return;
  }
  for (let py = Math.floor(top) - 1; py < Math.ceil(base); py++)
    for (let px = Math.floor(x - w / 2 - Math.abs(lean) - 2); px <= Math.ceil(x + w / 2 + Math.abs(lean) + 2); px++) {
      if (!inside(px, py)) {
        if (inside(px - 1, py) || inside(px + 1, py) || inside(px, py + 1) || (inside(px, py - 1) && py < base - 1)) p.dot(px, py, R[0], a);
        continue;
      }
      if (opts.white) {
        p.dot(px, py, WHITE, a);
        continue;
      }
      const u = (base - (py + 0.5)) / h, rx = ridge0 + (x + lean - ridge0) * u, c = x + lean * u, hw = (w / 2) * (1 - u) + 0.35, fx = px + 0.5;
      let col = u > 0.9 ? WHITE : Math.abs(fx - rx) < 0.55 ? C(1)
        : fx < rx ? (fx - (c - hw) < 1 ? C(1) : (fx - (c - hw)) / Math.max(1, rx - (c - hw)) > 0.55 ? C(2) : C(3))
        : c + hw - fx < 1.2 ? C(Math.min(n - 2, 6)) : (fx - rx) / Math.max(1, c + hw - rx) > 0.5 ? C(5) : C(4);
      if (glint >= 0 && fx <= rx + 0.6) {
        const g = Math.abs(u - glint);
        if (g < 0.05) col = WHITE;
        else if (g < 0.1) col = C(1);
      }
      p.dot(px, py, col, a);
    }
}
