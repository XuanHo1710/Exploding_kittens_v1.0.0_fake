// Bộ dựng chung cho hiệu ứng của 13 Anh Hùng (Astral Expedition), xây trên lõi pixelfx.
// pixelfx: MIT License, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez (src/core/sim.js).
// Hàm crescent() phỏng theo công thức lưỡi liềm trong "slash" mã nguồn mở của Sprite Fusion
// (https://www.spritefusion.com/pixel-art-vfx/slash), MIT License, Copyright (c) 2026 Hugo Duprez.
//
// Quy ước: gốc (0, 0) là bàn chân của mục tiêu, hướng đánh sang phải, mặt đất ở y = 0, ngực ở y ≈ -24.

import {
  Particles, Bits, Lights, P, PF, B, Rng, fit, hex, mix, scale, sparkle, flare, band, crystal,
  clamp, lerp, smooth, seg, bump, ease, rand, noise, fbm, tileFbm, TAU, WHITE, GRAVITY,
} from "../../core/index.js";

export {
  Particles, Bits, Lights, P, PF, B, Rng, fit, hex, mix, scale, sparkle, flare, band, crystal,
  clamp, lerp, smooth, seg, bump, ease, rand, noise, fbm, tileFbm, TAU, WHITE, GRAVITY,
};

export const CHEST = -24;

/** Bảng màu riêng của từng người, tối → sáng (8 nấc). */
export const PALS = {
  miran: ["#062420", "#0b4a3c", "#12805c", "#22b87a", "#5ee6a0", "#a6ffcf", "#e2fff0", "#ffffff"],
  miranArc: ["#04262e", "#0a4f5c", "#12868e", "#2cc4c0", "#7ff0e2", "#c8fff6", "#f0fffd", "#ffffff"],
  karenRed: ["#3a0a12", "#7c1a22", "#c0362f", "#e8604a", "#ff9a7a", "#ffd2ba"],
  karenGold: ["#3e2206", "#8a5410", "#d08c1c", "#f6bd3c", "#ffe08a", "#fff6d6"],
  karenBlue: ["#0a1a44", "#163c88", "#2a70c8", "#4fa4ee", "#98d4ff", "#dcf2ff"],
  karen: ["#2e1a08", "#6e4210", "#b87a1c", "#eeb038", "#ffd878", "#fff0c0", "#fffaf0", "#ffffff"],
  park: ["#1c0a08", "#4a1a0c", "#8e3a12", "#d0641e", "#f7923c", "#ffc27a", "#ffe8c0", "#ffffff"],
  iron: ["#0e0d12", "#24222c", "#3e3a46", "#5c5662", "#807a82", "#aca6aa", "#d8d4d2"],
  seok: ["#0a1c3e", "#134080", "#2476c2", "#4fb0ea", "#95dcfc", "#cdf2ff", "#effcff", "#ffffff"],
  kai: ["#2e1a0a", "#6a4416", "#a87828", "#d8a844", "#f2cf74", "#fde8a8", "#fff8dc", "#ffffff"],
  sand: ["#4e3a22", "#7c6038", "#a88a56", "#cfb27c", "#e8d4a6"],
  nerio: ["#04222e", "#0a4a5c", "#108094", "#22b6c8", "#62dfe6", "#acf6f4", "#e2fffd", "#ffffff"],
  coral: ["#3a0e22", "#7c2240", "#c24a64", "#ee7c84", "#ffb2a8", "#ffe2d6"],
  corvin: ["#0a0414", "#1c0c34", "#361a62", "#5a309a", "#8a56d4", "#bb8cf6", "#e4ccff", "#fbf4ff"],
  soul: ["#0c1a2c", "#1c4660", "#3a8ca0", "#7ad4d0", "#c8fff0"],
  rhea: ["#220608", "#5c100c", "#a4240e", "#e4521a", "#ff8a2c", "#ffc05a", "#ffe9a8", "#ffffff"],
  mara: ["#0a0c30", "#161c66", "#2a3cae", "#4a6ae2", "#7ea4ff", "#b6d2ff", "#e6f0ff", "#ffffff"],
  maraPink: ["#3a1030", "#86305e", "#d06a98", "#ffa2c6", "#ffd6e6"],
  sun: ["#2e1206", "#74360a", "#c06c12", "#f2a424", "#ffcb58", "#ffe79a", "#fff8dc", "#ffffff"],
  moon: ["#10142e", "#262e5c", "#46528e", "#7482be", "#a8b6e6", "#d4def8", "#f2f6ff", "#ffffff"],
  soren: ["#0a1630", "#17376c", "#2c66ae", "#5a9ede", "#9acaf4", "#cbe6ff", "#eef8ff", "#ffffff"],
  luma: ["#180a34", "#341866", "#5e2ea4", "#9052d8", "#be86f4", "#e0b6ff", "#f6e4ff", "#ffffff"],
  lumaStar: ["#3e0c44", "#8a2a86", "#d85cc4", "#ff9ce6", "#ffd6f6", "#ffffff"],
  jung: ["#2a0a06", "#6e1e0a", "#b8440e", "#f27a1c", "#ffa63e", "#ffd080", "#fff0cc", "#ffffff"],
  neon: ["#2a0630", "#6a1060", "#b8268c", "#f550a8", "#ff94c8", "#ffd6ea"],
};

/** Cụm bụi / hơi mềm: mép lượn theo nhiễu, sáng phía trên trái, nở ra rồi loãng dần. */
class Puffs {
  constructor(R, haze) { this.R = R; this.haze = haze === undefined ? 0 : hex(haze); this.list = []; }
  add(x, y, vx, vy, life, col, size, delay, dense) { this.list.push({ x, y, vx, vy, life, max: life, c: hex(col), size, delay, dense, sd: this.R.int(1, 999) }); }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      if ((q.life -= dt) <= 0) { this.list.splice(i, 1); continue; }
      q.vx -= q.vx * 4 * dt; q.vy -= q.vy * 4 * dt + 7 * dt;
      q.x += q.vx * dt; q.y = Math.min(q.y + q.vy * dt, 0);
    }
  }
  draw(p) {
    for (const q of this.snap ?? this.list) {
      if (q.delay > 0) continue;
      const k = q.life / q.max, age = 1 - k, r = q.size * (0.55 + 1.15 * Math.sqrt(age)), a = Math.pow(k, 1.2) * Math.min(1, age * 9) * (q.dense ? 0.62 : 0.46);
      const lit = mix(q.c, WHITE, q.dense ? 0.18 : 0.3), dim = scale(q.c, 0.7);
      p.disc(q.x, q.y, r * 1.15, (d, g) => (Math.cos(g + 2.2) * d > 0.28 ? lit : Math.cos(g + 2.2) * d < -0.4 ? dim : q.c), (d, g) => {
        const e = 0.78 + 0.22 * noise(g * 1.6 + age * 1.4, q.sd);
        return d > e ? 0 : a * Math.pow(1 - (d / e) ** 2, 0.8);
      });
      if (this.haze) p.glow(q.x, q.y, r * 1.6, this.haze, 0.1 * k);
    }
  }
}

/** Sân khấu mô phỏng: hạt, mảnh vỡ, ánh sáng và lịch sự kiện. `at(t, fn)` một lần, `every(t0, t1, perSec, fn)` liên tục. */
export function stage(o, { sparks, haze, floor = () => 0 } = {}) {
  const R = new Rng(o.seed), ps = new Particles({ rng: R, ground: floor, ...(sparks ? { sparks } : {}), ...(haze !== undefined ? { haze } : {}) });
  const bits = new Bits({ ground: floor }), lights = new Lights(), evs = [], puffs = new Puffs(R, haze);
  // bụi và hơi dùng cụm mềm riêng (mép rách, sáng phía trên) thay cho đĩa tròn của lõi
  const spawn = ps.spawn.bind(ps);
  ps.spawn = (k, x, y, vx, vy, life, col, size, delay = 0, flag = 0) => (k === P.VAPOUR || k === P.DUST ? puffs.add(x, y, vx, vy, life, col, size, delay, k === P.DUST) : spawn(k, x, y, vx, vy, life, col, size, delay, flag));
  const s = {
    R, ps, bits, lights, sims: [], t: 0,
    at(time, fn) { evs.push({ time, fn }); return s; },
    every(t0, t1, rate, fn) { evs.push({ time: t0, until: t1, rate, fn, acc: 0 }); return s; },
    update(dt) {
      s.t += dt;
      for (const e of evs) {
        if (e.done || s.t < e.time) continue;
        if (e.until === undefined) { e.done = true; e.fn(s); continue; }
        if (s.t > e.until) { e.done = true; continue; }
        for (e.acc += dt * e.rate; e.acc >= 1; e.acc--) e.fn(s, (s.t - e.time) / (e.until - e.time));
      }
      ps.update(dt); bits.update(dt); lights.update(dt);
      puffs.update(dt);
      for (const x of s.sims) x.update(dt);
    },
    freeze() { puffs.snap = puffs.list.map((q) => ({ ...q })); },
    back(p) { puffs.draw(p); ps.draw(p, "back"); },
    front(p) { bits.draw(p); for (const x of s.sims) x.draw(p); ps.draw(p, "front"); lights.draw(p); },
  };
  return s;
}

/** Ghép một hiệu ứng từ sân khấu: draw(p, t) và back(p, t) nhận thời gian riêng. */
export const perform = (s, D, { back, front, hold = 0 }) => {
  // hold: lớp sau đổi hình bấy nhiêu lần mỗi giây (tuyệt kỹ), máy nướng gộp được khung trùng
  let tick = -1;
  const tq = () => (hold ? Math.floor(s.t * hold + 1e-6) / hold : s.t);
  // tan dần trong 0,22 giây cuối để khung cuối luôn trống
  const out = (t = s.t) => 1 - smooth(D - 0.24, D - 0.03, t);
  return {
    update: (dt) => s.update(dt),
    drawBack: (p) => {
      const t = tq();
      if (hold && tick !== t) { tick = t; s.freeze(); }
      p.fade *= out(t); back?.(p, t); s.back(p);
    },
    draw: (p) => { p.fade *= out(); front?.(p, s.t); s.front(p); },
  };
};

/** Văng tròn n hạt. a0..a1 góc, v0..v1 tốc độ. */
export function spray(s, kind, n, x, y, { a0 = 0, a1 = TAU, v0 = 40, v1 = 160, l0 = 0.25, l1 = 0.6, cols, s0 = 1, s1 = 1, jx = 0, jy = 0, sy = 1, flag = 0, delay = 0, up = 0 } = {}) {
  const { R, ps } = s;
  for (let i = 0; i < n; i++) {
    const a = R.range(a0, a1), v = R.range(v0, v1);
    ps.spawn(kind, x + R.range(-jx, jx), y + R.range(-jy, jy), Math.cos(a) * v, Math.sin(a) * v * sy - up, R.range(l0, l1), cols ? R.pick(cols) : WHITE, R.range(s0, s1), delay ? R.range(0, delay) : 0, flag);
  }
}
/** Văng mảnh vỡ có trọng lực. */
export function shatter(s, n, x, y, { a0 = -Math.PI, a1 = 0.2, v0 = 80, v1 = 240, cols, kind = B.SHARD, l0 = 0.5, l1 = 1.1, s0 = 1.5, s1 = 3.5, g = 0.8, drag = 0.6, bounce = 0.3, jx = 2, jy = 2, ramp } = {}) {
  const { R, bits } = s;
  for (let i = 0; i < n; i++) {
    const a = R.range(a0, a1), v = R.range(v0, v1);
    bits.add({ kind, x: x + R.range(-jx, jx), y: y + R.range(-jy, jy), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, drag, bounce, life: R.range(l0, l1), a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(s0, s1), c: R.pick(cols), ramp });
  }
}
/** Hút hạt về một điểm (lấy đà), tới nơi sau `T` giây. */
export function gather(s, x, y, { d0 = 20, d1 = 48, T0 = 0.16, T1 = 0.28, cols, sy = 0.8, a0 = 0, a1 = TAU } = {}) {
  const { R, ps } = s, a = R.range(a0, a1), D = R.range(d0, d1), T = R.range(T0, T1), v = (D * 3) / (Math.exp(3 * T) - 1);
  const dx = Math.cos(a) * D, dy = Math.sin(a) * D * sy, l = Math.hypot(dx, dy) || 1;
  ps.spawn(P.STREAK, x + dx, Math.min(y + dy, -1), (-dx / l) * v, (-dy / l) * v, T, R.pick(cols));
}

// ---- nét chém

export function onArc(s, r, a) {
  const lx = Math.cos(a) * r, ly = Math.sin(a) * r * s.sy, c = Math.cos(s.rot), n = Math.sin(s.rot);
  return [s.cx + lx * c - ly * n, s.cy + lx * n + ly * c];
}
/**
 * Một nhát lưỡi liềm. s: { cx, cy, R, sy, rot, a0, a1, W, t0, sweep, hold, trail, ramp, dark }
 * dark: lõi đen viền sáng (Corvin). streaks: sợi tối chạy dọc lưỡi (cát, sơn).
 */
export function crescent(p, s, t) {
  const u0 = t - s.t0;
  if (u0 < 0) return;
  const R = s.ramp, n = R.length, hold = s.hold ?? 0.05, trail = s.trail ?? 0.22, all = s.sweep + hold + trail;
  if (u0 > all + 0.25) return;
  const span = s.a1 - s.a0, head = ease.outExpo(clamp(u0 / s.sweep)), tail = smooth(s.sweep + hold, all, u0), age = clamp(u0 / all);
  const ta = s.a0 + span * tail, L = span * (head - tail), W = s.W * (1 - tail * 0.55);
  if (tail < 1 && Math.abs(L) > 0.02 && W > 0.3) {
    const dir = Math.sign(L), sp = Math.abs(L), c = Math.cos(s.rot), sn = Math.sin(s.rot), box = s.R + 2;
    p.shade(s.cx - box, s.cy - box, s.cx + box, s.cy + box, (x, y, out) => {
      const dx = x - s.cx, dy = y - s.cy, lx = dx * c + dy * sn, ly = (-dx * sn + dy * c) / s.sy, r = Math.hypot(lx, ly);
      if (r > s.R + 0.5 || r < s.R - W - 1) return;
      let u = (dir * (Math.atan2(ly, lx) - ta)) % TAU;
      if (u < 0) u += TAU;
      if (u > sp) return;
      const v = u / sp, w = W * Math.pow(Math.sin(Math.PI * Math.pow(v, 2.2)), 0.6);
      if (w < 0.35) return;
      const q = (s.R - r) / w;
      if (q < 0 || q > 1) return;
      if (s.dark) {
        out.c = q < 0.16 ? R[age < 0.5 ? n - 1 : n - 3] : q < 0.3 ? R[n - 4] : R[Math.max(0, 2 - Math.round(q * 2))];
      } else {
        let ci = q < 0.22 && age < 0.5 ? 0 : Math.round(q * (n - 1) * 0.75 + age * 2.4 - v * 0.8 + 0.4);
        if (s.streaks && q > 0.25 && noise(q * 9 + 4, s.streaks) > 0.25) ci += 2;
        out.c = R[n - 1 - clamp(ci, 0, n - 1)];
      }
      out.a = Math.min(1, v / 0.4);
      if (s.broken && noise(u * s.R * 0.16, s.broken) > 0.1 + q * 0.4 && v < 0.75) out.a *= 0.35;
    });
    for (let u = 0; u <= sp; u += 0.3) {
      const [x, y] = onArc(s, s.R - W * 0.4, ta + dir * u);
      p.glow(x, y, 5 + W, R[n - 3], 0.22 * (1 - age) * (u / sp));
    }
  }
  // vết mờ còn lại của đường chém
  const th = 0.7 * (1 - clamp((u0 - s.sweep - hold) / (trail + 0.2)));
  if (tail > 0.02 && th > 0)
    for (let k = 0; k <= tail; k += 0.6 / (Math.abs(span) * s.R)) {
      const [x, y] = onArc(s, s.R - 0.5, s.a0 + span * k);
      p.dot(x, y, R[Math.min(1, n - 1)], th * (0.4 + 0.6 * k));
    }
  if (u0 < 0.3) {
    const [x, y] = onArc(s, s.R - 4, s.a0 + span * head);
    p.glow(x, y, s.R * 0.9, R[n - 4], 0.45 * (1 - u0 / 0.3) * clamp(head * 1.6 - 0.2));
  }
}
export function tipOf(s) {
  const [x, y] = onArc(s, s.R - s.W * 0.3, s.a1), [x2, y2] = onArc(s, s.R - s.W * 0.3, s.a1 + Math.sign(s.a1 - s.a0) * 0.05);
  const l = Math.hypot(x2 - x, y2 - y) || 1;
  return { x, y, dx: (x2 - x) / l, dy: (y2 - y) / l };
}

/** Một nhát thẳng, hai đầu nhọn. c: { x0, y0, x1, y1, t0, grow, hold, fade, w, ramp, bend } */
export function cut(p, c, t) {
  const u = t - c.t0;
  if (u < 0) return;
  const grow = c.grow ?? 0.05, hold = c.hold ?? 0.06, fade = c.fade ?? 0.2;
  if (u > grow + hold + fade) return;
  const head = ease.outExpo(clamp(u / grow)), out = clamp((u - grow - hold) / fade), tail = c.drain ? ease.inQuad(out) : 0;
  const R = c.ramp, n = R.length, dx = c.x1 - c.x0, dy = c.y1 - c.y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const w = c.w * (1 - out * 0.75), steps = Math.ceil(L * 1.4);
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    if (k > head || k < tail) continue;
    const b = (c.bend ?? 0) * Math.sin(Math.PI * k), cx = c.x0 + dx * k + nx * b, cy = c.y0 + dy * k + ny * b;
    const half = w * Math.pow(Math.sin(Math.PI * clamp(0.02 + k * 0.96)), 0.7) * 0.5;
    for (let q = -half; q <= half; q += 0.5) {
      const v = half > 0 ? Math.abs(q) / half : 0, ci = out < 0.25 ? Math.round(v * 2.6) : Math.round(v * 2 + out * (n - 3));
      p.dot(cx + nx * q, cy + ny * q, R[clamp(n - 1 - ci, 0, n - 1)], 1.15 - out * 0.9);
    }
  }
  const a = 1 - out, ex = c.x0 + dx * head, ey = c.y0 + dy * head;
  p.glowLine(c.x0 + dx * tail, c.y0 + dy * tail, ex, ey, 6 + c.w * 1.6, R[n - 4], 0.5 * a);
  if (u < grow + 0.06) p.glow(ex, ey, 12 + c.w * 2, R[n - 2], 0.7);
}

/** Dải cong dày: pts(u) → [x, y], w(u) bề dày, col(u, v) màu, a(u). */
export function ribbon(p, pts, w, col, a = () => 1, steps = 90, u0 = 0, u1 = 1) {
  let [px, py] = pts(u0);
  for (let i = 1; i <= steps; i++) {
    const u = lerp(u0, u1, i / steps), [x, y] = pts(u), dx = x - px, dy = y - py, L = Math.hypot(dx, dy);
    if (L > 0) {
      const nx = -dy / L, ny = dx / L, half = w(u) / 2, al = a(u);
      if (al > 0) for (let d = 0; d < L; d += 0.7) {
        const bx = px + (dx / L) * d, by = py + (dy / L) * d;
        for (let q = -half; q <= half + 0.01; q += 0.6) p.dot(bx + nx * q, by + ny * q, col(u, half > 0.3 ? q / half : 0), al);
      }
    }
    px = x; py = y;
  }
}

// ---- mặt đất

/** Vết nứt toả ra từ gốc trên mặt đất. */
export function makeCracks(R, n, len, { sy = 0.3, a0 = 0, a1 = TAU, jag = 0.5, fork = 0.5, x = 0, y = 0 } = {}) {
  const out = [];
  const grow = (px, py, ang, L, d0) => {
    const pts = [[px, py]];
    let a = ang, x1 = px, y1 = py, done = 0;
    while (done < L) {
      const st = R.range(4, 9);
      a += R.range(-jag, jag);
      x1 += Math.cos(a) * st; y1 += Math.sin(a) * st * sy; done += st;
      pts.push([x1, y1]);
      if (fork > 0 && R.chance(0.22 * fork) && L - done > 8) grow(x1, y1, a + R.sign() * R.range(0.5, 1), (L - done) * 0.6, d0 + done);
    }
    out.push({ pts, d0, L });
  };
  for (let i = 0; i < n; i++) grow(x, y, a0 + ((a1 - a0) * (i + R.range(0.15, 0.85))) / n, len * R.range(0.6, 1), 0);
  return out;
}
/** Vẽ vết nứt: k = đã lan tới đâu (px), heat 1 → 0 nguội dần. */
export function drawCracks(p, list, reach, ramp, heat, a = 1) {
  const n = ramp.length;
  for (const c of list) {
    let d = c.d0;
    for (let i = 1; i < c.pts.length; i++) {
      const [ax, ay] = c.pts[i - 1], [bx, by] = c.pts[i], L = Math.hypot(bx - ax, by - ay) || 1;
      if (d > reach) break;
      const k = clamp((reach - d) / L), ex = ax + (bx - ax) * k, ey = ay + (by - ay) * k, near = 1 - clamp((d - c.d0) / c.L);
      const hot = heat * (0.45 + 0.55 * near);
      if (near > 0.4) p.line(ax, ay + 1, ex, ey + 1, ramp[0], a);
      p.line(ax, ay, ex, ey, ramp[clamp(Math.round(hot * (n - 1)), 0, n - 1)], a * (0.35 + 0.65 * near));
      if (hot > 0.25) p.glowLine(ax, ay, ex, ey, 5, ramp[n - 3], 0.3 * hot * a);
      d += L;
    }
  }
}
/** Vòng sóng trên mặt đất (nửa xa phía sau, nửa gần phía trước). */
export function groundRing(p, layer, r, th, a, ramp, { x = 0, y = 0, sy = 0.24, hot = false } = {}) {
  band(p, x, y, r, sy, th, a, ramp, (g) => (Math.sin(g) < 0) === (layer === "back"), hot);
}
/** Vòng ấn trên đất: chấm, vạch và ký hiệu quay. */
export function dialRing(p, layer, r, a, ramp, { x = 0, y = 0, sy = 0.28, ticks = 12, spin = 0, len = 4, every = 3, dots = 0 } = {}) {
  const n = ramp.length, keep = (g) => (Math.sin(g) < 0) === (layer === "back"), m = Math.ceil(r * TAU * 0.9);
  for (let j = 0; j < m; j++) {
    const g = (j / m) * TAU;
    if (keep(g)) p.dot(x + Math.cos(g) * r, y + Math.sin(g) * r * sy, ramp[n - 3], a);
  }
  for (let i = 0; i < ticks; i++) {
    const g = spin + (i * TAU) / ticks;
    if (!keep(g)) continue;
    const L = i % every === 0 ? len : len * 0.5;
    for (let d = 0; d <= L; d += 0.5) p.dot(x + Math.cos(g) * (r - d), y + Math.sin(g) * (r - d) * sy, ramp[i % every === 0 ? n - 1 : n - 2], a);
    if (i % every === 0) p.glow(x + Math.cos(g) * r, y + Math.sin(g) * r * sy, 5, ramp[n - 3], 0.3 * a);
  }
  for (let i = 0; i < dots; i++) {
    const g = -spin * 1.6 + (i * TAU) / dots;
    if (keep(g)) p.dot(x + Math.cos(g) * r * 0.7, y + Math.sin(g) * r * 0.7 * sy, ramp[n - 2], a);
  }
}
/** Vũng sáng bẹp trên đất. */
export function pool(p, x, y, rx, c, k, sy = 0.28) {
  for (let i = -3; i <= 3; i++) p.glow(x + (i / 3.5) * rx, y, rx * sy + 6, c, k * (1 - Math.abs(i) / 5));
}
/** Vết xoáy trên đất: tay xoắn logarit. */
export function whirl(p, r, t, ramp, { x = 0, y = 0, sy = 0.3, arms = 3, twist = 3, speed = 6, a = 1, hole = 0.15, layer } = {}) {
  const n = ramp.length;
  p.shade(x - r, y - r * sy, x + r, y + r * sy, (px, py, out) => {
    const dx = (px - x) / r, dy = (py - y) / (r * sy), d = Math.hypot(dx, dy);
    if (d > 1 || d < 0.01 || (layer && (dy < 0) !== (layer === "back"))) return;
    if (d < hole) { out.c = ramp[0]; out.a = a; return; }
    const g = Math.atan2(dy, dx), w = Math.sin(g * arms + Math.log(d) * twist * arms + t * speed) * 0.5 + 0.5, f = w * (1 - d * 0.35) + fbm(px * 0.12 + t * 2, py * 0.3, 3) * 0.18;
    if (f < 0.34 && d > 0.75) return;
    out.c = ramp[clamp(Math.round(f * (n - 1)), 0, n - 1)];
    out.a = a * clamp((1 - d) * 5) * (f < 0.3 ? 0.5 : 1);
    if (f > 0.75) { out.k = 0.25 * a; out.l = ramp[n - 3]; }
  });
}

// ---- cột, tháp, tinh thể

/**
 * Cột năng lượng / nước / lửa mọc từ đất: dùng nhiễu cuộn lên.
 * o: { x, base, w, h, t, seed, ramp, k (độ đậm), flare (xoè chân), speed, rag (mép rách), grain }
 */
export function column(p, o) {
  const { x, base = 0, w, h, t, seed = 1, ramp, k = 1, flare: fl = 0.5, speed = 60, rag = 0.35, sharp = 1, tip = 0.35 } = o, n = ramp.length;
  if (k <= 0.02 || h < 2) return;
  const W = w * (1 + fl) + 3;
  p.shade(x - W, base - h - 2, x + W, base + 1, (px, py, out) => {
    const v = (base - py) / h;
    if (v < 0 || v > 1) return;
    const prof = w * 0.5 * (1 + fl * Math.pow(1 - v, 3)) * (v > 1 - tip ? Math.sqrt(Math.max(0, 1 - (v - 1 + tip) / tip)) : 1) * (0.8 + 0.2 * k);
    const nz = fbm((px - x) / (w * 0.3) + seed * 7, py / (w * 0.9) + (t * speed) / (w * 0.9), seed, 3);
    const edge = prof * (1 + nz * rag);
    const d = Math.abs(px - x) / Math.max(0.5, edge);
    if (d > 1) return;
    const heat = clamp((1 - d * 0.85) * sharp + nz * 0.35 - v * 0.15) * (0.55 + 0.45 * k);
    out.c = ramp[clamp(Math.round(heat * (n - 1)), 0, n - 1)];
    out.a = clamp(k * 1.4 * (1.15 - d * 0.5));
    if (heat > 0.55) { out.k = (heat - 0.5) * 0.7 * k; out.l = ramp[n - 3]; }
  });
}
/** Cụm tinh thể / cọc / san hô mọc từ đất tại nhiều vị trí. spikes: [{ x, h, w, lean, t0, back }] */
export function spikes(p, list, t, ramp, { back, sink = 0, glint = true, pop = 0.1 } = {}) {
  const dim = [ramp[0], ...ramp.slice(0, -1)];
  for (const s of list) {
    if (t < s.t0 || !!s.back !== !!back || sink >= 1) continue;
    const g = ease.outBack(clamp((t - s.t0) / pop), 2.4), gl = (((t - s.t0) * 0.8 + (s.ph ?? 0)) % 1.5) / 0.5;
    crystal(p, s.x, s.y ?? (back ? -1 : 0), s.h * g * (1 - sink), s.w * (1 - sink * 0.3), s.lean * g * (1 - sink), back ? dim : ramp, { white: t < s.t0 + 0.035, glint: glint && gl <= 1 ? gl : -1 });
  }
}

// ---- thiên thể

/** Đĩa sáng có quầng. */
export function orb(p, x, y, r, ramp, { k = 1, rim = 1, bite = 0, biteA = -0.6, halo = 1 } = {}) {
  const n = ramp.length;
  if (r < 0.6) return;
  p.shade(x - r, y - r, x + r, y + r, (px, py, out) => {
    const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) / r;
    if (d > 1) return;
    if (bite > 0) {
      const bx = x + Math.cos(biteA) * r * bite, by = y + Math.sin(biteA) * r * bite;
      if (Math.hypot(px - bx, py - by) < r * 0.96) return;
    }
    const li = clamp(1 - d * 0.75 + (-dx - dy) / r / 5);
    out.c = d > 1 - rim / r ? ramp[n - 2] : ramp[clamp(Math.round((0.35 + li * 0.65) * (n - 1)), 0, n - 1)];
    out.a = k;
  });
  if (halo) { p.glow(x, y, r * 2.6, ramp[n - 4], 0.4 * k * halo); p.glow(x, y, r * 1.4, ramp[n - 2], 0.3 * k * halo); }
}
/** Tia toả dài ngắn xen kẽ, quay chậm. */
export function rays(p, x, y, r0, r1, count, spin, ramp, a, seed = 1, w = 1, halo = 1) {
  const n = ramp.length;
  for (let i = 0; i < count; i++) {
    const g = spin + (i * TAU) / count + (rand(seed, i) - 0.5) * 0.12, L = lerp(r0, r1, i % 2 ? 0.55 + 0.2 * rand(seed, i, 2) : 1);
    const c = Math.cos(g), s = Math.sin(g);
    for (let d = r0; d <= L; d += 0.5) {
      const u = (d - r0) / Math.max(1, L - r0);
      const ww = w * (1 - u);
      for (let q = -ww / 2; q <= ww / 2 + 0.01; q += 0.6) p.dot(x + c * d - s * q, y + s * d + c * q, ramp[u < 0.3 ? n - 1 : u < 0.6 ? n - 2 : n - 3], a * (1.1 - u));
    }
  }
  if (halo > 0) p.glow(x, y, r1 * 0.9, ramp[n - 4], 0.25 * a * halo);
  else p.glowRing(x, y, r0, r1 - r0, ramp[n - 4], 0.4 * a);
}
/** Cánh hoa băng / bông tuyết lớn: sáu nhánh có nhánh con. */
export function flake(p, x, y, L, spin, ramp, a, sy = 1, arms = 6) {
  if (L < 1) return;
  const n = ramp.length;
  for (let i = 0; i < arms; i++) {
    const g = spin + (i * TAU) / arms, c = Math.cos(g), s = Math.sin(g);
    for (let d = 0; d <= L; d += 0.5) p.dot(x + c * d, y + s * d * sy, d < L * 0.45 ? ramp[n - 1] : ramp[n - 2], a);
    for (const [at, len] of [[0.38, 0.3], [0.64, 0.24], [0.85, 0.12]]) for (const sg of [-1, 1]) {
      const bx = x + c * L * at, by = y + s * L * at * sy, g2 = g + sg * 1.0;
      for (let d = 0; d <= L * len; d += 0.5) p.dot(bx + Math.cos(g2) * d, by + Math.sin(g2) * d * sy, ramp[n - 3], a);
    }
    p.glow(x + c * L * 0.6, y + s * L * 0.6 * sy, 5, ramp[n - 4], 0.25 * a);
  }
  p.glow(x, y, 4 + L * 0.7, ramp[n - 3], 0.4 * a);
}

/** Nốt nhạc nhỏ (Nerio, Mara). kind 0: nốt đơn, 1: nốt kép. */
const NOTES = [["..##", "..#.", "..#.", "..#.", "###.", "###."], [".#####", ".#...#", ".#...#", ".#...#", "##..##", "##..##"]];
export const note = (p, x, y, c, kind = 0, a = 1) => p.sprite(NOTES[kind], { "#": c }, Math.round(x), Math.round(y), { a });

/** meta gọn cho mọi hiệu ứng của nhóm này. */
export const meta = (name, desc, size, origin, duration, palette, extra = {}) => ({
  name, desc, tags: ["astral", "hero", "one-shot", ...(extra.tags ?? [])], size, origin, duration, loop: false, fps: extra.fps ?? 24, bg: "ground", anchor: "feet",
  options: { palette, seed: extra.seed ?? 3 }, hit: extra.hit ?? 0, ...(extra.focus ? { focus: extra.focus } : {}),
});

/** Vật mỏng bay lả: lá (leaf), lông quạ (feather), cánh hoa / giấy (petal). Có xoáy, có lật mặt. */
export class Flutter {
  constructor(s, cols, shape = "leaf") { this.R = s.R; this.cols = cols.map(hex); this.shape = shape; this.list = []; s.sims.push(this); }
  add(x, y, vx, vy, life, { g = 60, drag = 2, swirl = 4, size = 1, delay = 0, cx, cy, pull = 0 } = {}) {
    this.list.push({ x, y, vx, vy, life, max: life, g, drag, swirl, size, delay, cx, cy, pull, a: this.R.range(0, TAU), va: this.R.range(-9, 9), f: this.R.range(0, TAU), c: this.R.int(0, this.cols.length - 1) });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      if ((q.life -= dt) <= 0) { this.list.splice(i, 1); continue; }
      q.f += dt * 11; q.a += q.va * dt;
      q.vx += (-q.vx * q.drag + Math.cos(q.f * 0.6) * q.swirl * 14) * dt;
      q.vy += (-q.vy * q.drag + q.g + Math.sin(q.f * 0.5) * q.swirl * 8) * dt;
      if (q.pull) { // quay quanh tâm
        const dx = q.x - q.cx, dy = q.y - q.cy, l = Math.hypot(dx, dy) || 1;
        q.vx += ((-dy / l) * q.pull - (dx / l) * q.pull * 0.8) * dt; q.vy += ((dx / l) * q.pull * 0.4 - (dy / l) * q.pull * 0.6) * dt;
      }
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.y > 0) { q.y = 0; q.vx *= 0.9; q.vy = 0; q.va *= 0.9; }
    }
  }
  draw(p) {
    for (const q of this.list) {
      if (q.delay > 0) continue;
      const k = Math.min(1, q.life / (q.max * 0.3)), flat = 0.25 + 0.75 * Math.abs(Math.cos(q.f)), ca = Math.cos(q.a), sa = Math.sin(q.a);
      const c = this.cols[q.c], lit = Math.cos(q.f) > 0.2, L = (this.shape === "feather" ? 4 : 2.4) * q.size, W = (this.shape === "feather" ? 1 : 1.3) * q.size * flat;
      for (let d = -L; d <= L; d += 0.5) {
        const w = W * Math.sqrt(Math.max(0, 1 - (d / L) ** 2)) * (this.shape === "feather" && d > L * 0.5 ? 0.4 : 1);
        for (let e = -w; e <= w; e += 0.5) p.dot(q.x + ca * d - sa * e, q.y + sa * d + ca * e, Math.abs(e) < 0.3 ? mix(c, WHITE, lit ? 0.45 : 0.15) : lit ? c : scale(c, 0.68), k);
      }
    }
  }
}

/** Vòng gió đứng (elip cao, mỏng) toả quanh một trục ngang. */
export function hoop(p, x, y, rx, ry, a, ramp, { lean = 0, thick = 1, gap = 0, gapA = 0 } = {}) {
  const n = ramp.length, m = Math.ceil((rx + ry) * 4);
  for (let j = 0; j < m; j++) {
    const g = (j / m) * TAU;
    if (gap && Math.cos(g - gapA) > 1 - gap) continue;
    const far = Math.cos(g) < 0;
    for (let q = 0; q < thick; q += 0.6) p.dot(x + Math.cos(g) * (rx - q) + Math.sin(g) * lean, y + Math.sin(g) * (ry - q), ramp[far ? n - 4 : n - 2], a * (far ? 0.55 : 1));
  }
  p.glow(x, y, ry, ramp[n - 4], 0.2 * a);
}
