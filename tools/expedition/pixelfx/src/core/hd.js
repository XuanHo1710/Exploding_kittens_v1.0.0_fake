// Fine painter: the same effects, drawn on a grid K times finer, so they hold up next to 192 px character sheets.
// Part of the Astral Expedition game; builds on pixelfx's Painter (MIT, Copyright (c) 2026 Patch; Copyright (c) 2026 Hugo Duprez).
//
// Colour lives at K pixels per unit, light stays at 1 pixel per unit (it is soft anyway, and a quarter of the size).
// Anything computed per pixel (shade, discs, rings, arcs, beams) simply gets more detail. Single pixels become K x K
// blocks that can sit on half steps, so motion is smoother. Core helpers check `p.dens` to draw extra fine detail.

import { Painter } from "./painter.js";

export class HdPainter extends Painter {
  reset() {
    super.reset();
    const f = this.frame;
    this.K = f.dens; this.dens = f.dens;
    this.lw = f.lw; this.lh = f.lh;
    this.ltx = 0; this.lty = 0;
    return this;
  }
  place(x, y, flip = false, angle = 0) {
    super.place(x * this.K, y * this.K, flip, angle);
    this.ltx = x; this.lty = y;
    return this;
  }
  toX(x, y) { return this.tx + this.K * (x * this.fx * this.cs - y * this.sn); }
  toY(x, y) { return this.ty + this.K * (x * this.fx * this.sn + y * this.cs); }
  fromX(sx, sy) { const dx = sx - this.tx, dy = sy - this.ty; return ((dx * this.cs + dy * this.sn) * this.fx) / this.K; }
  fromY(sx, sy) { const dx = sx - this.tx, dy = sy - this.ty; return (-dx * this.sn + dy * this.cs) / this.K; }
  // top-left fine pixel of the block holding (x, y)
  cellX(x, y) { const K = this.K, hx = Math.floor(x * K) / K + 0.5, hy = Math.floor(y * K) / K + 0.5; return Math.round(this.toX(hx, hy) - K / 2); }
  cellY(x, y) { const K = this.K, hx = Math.floor(x * K) / K + 0.5, hy = Math.floor(y * K) / K + 0.5; return Math.round(this.toY(hx, hy) - K / 2); }

  block(sx, sy, c, a) { for (let j = 0; j < this.K; j++) for (let i = 0; i < this.K; i++) this.put(sx + i, sy + j, c, a); }
  px(x, y, c) { this.block(this.cellX(x, y), this.cellY(x, y), c, 1); }
  dot(x, y, c, a = 1) { if (a > 0) this.block(this.cellX(x, y), this.cellY(x, y), c, a); }
  blend(x, y, c, a) {
    const sx = this.cellX(x, y), sy = this.cellY(x, y);
    for (let j = 0; j < this.K; j++) for (let i = 0; i < this.K; i++) this.blendPx(sx + i, sy + j, c, a);
  }
  /** One fine pixel (1 / K of a unit wide). */
  sub(x, y, c, a = 1) {
    const K = this.K, hx = (Math.floor(x * K) + 0.5) / K, hy = (Math.floor(y * K) + 0.5) / K;
    this.put(Math.floor(this.toX(hx, hy)), Math.floor(this.toY(hx, hy)), c, a);
  }
  /** A hairline: one fine pixel wide. */
  hair(x0, y0, x1, y1, c, a = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * this.K));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      this.sub(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, typeof c === "function" ? c(u) : c, typeof a === "function" ? a(u) : a);
    }
  }
  line(x0, y0, x1, y1, c, a = 1) {
    let sx = this.cellX(x0, y0), sy = this.cellY(x0, y0);
    const ex = this.cellX(x1, y1), ey = this.cellY(x1, y1);
    const dx = Math.abs(ex - sx), dy = -Math.abs(ey - sy), stepx = sx < ex ? 1 : -1, stepy = sy < ey ? 1 : -1;
    const n = Math.max(dx, -dy) || 1, fc = typeof c === "function", fa = typeof a === "function";
    let err = dx + dy, i = 0;
    for (;;) {
      const u = i++ / n;
      this.block(sx, sy, fc ? c(u) : c, fa ? a(u) : a);
      if (sx === ex && sy === ey) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; sx += stepx; }
      if (e2 <= dx) { err += dx; sy += stepy; }
    }
  }
  rect(x, y, w, h, c, a = 1) {
    if (this.sn === 0) {
      const K = this.K, X0 = Math.round(x * K), Y0 = Math.round(y * K), X1 = Math.round((x + w) * K), Y1 = Math.round((y + h) * K);
      for (let yy = Y0; yy < Y1; yy++) for (let xx = X0; xx < X1; xx++) this.sub((xx + 0.5) / K, (yy + 0.5) / K, c, a);
      return;
    }
    super.rect(x, y, w, h, c, a);
  }
  get(x, y) {
    const sx = Math.floor(this.toX(x, y)) - this.ox, sy = Math.floor(this.toY(x, y)) - this.oy;
    return sx < 0 || sy < 0 || sx >= this.w || sy >= this.h ? 0 : this.C[sy * this.w + sx];
  }

  // ---- light: one pixel per unit
  addL(x, y, c, k) {
    k *= this.fade * this.lightK;
    if (k <= 0.001 || x < 0 || y < 0 || x >= this.lw || y >= this.lh) return;
    const L = this.frame.lightF, i = (y * this.lw + x) * 3;
    L[i] += (c & 255) * k; L[i + 1] += ((c >>> 8) & 255) * k; L[i + 2] += ((c >>> 16) & 255) * k;
  }
  // per fine pixel, from shade(): each is worth 1 / K² of a light pixel
  add(sx, sy, c, k = 1) { this.addL(Math.floor((sx - this.ox) / this.K), Math.floor((sy - this.oy) / this.K), c, k / (this.K * this.K)); }
  unlightPx(sx, sy, keep = 0) {
    const x = Math.floor((sx - this.ox) / this.K), y = Math.floor((sy - this.oy) / this.K);
    if (x < 0 || y < 0 || x >= this.lw || y >= this.lh) return;
    const L = this.frame.lightF, i = (y * this.lw + x) * 3, q = Math.pow(Math.max(keep, 1e-4), 1 / (this.K * this.K));
    L[i] *= q; L[i + 1] *= q; L[i + 2] *= q;
  }
  lx(x, y) { return this.ltx + x * this.fx * this.cs - y * this.sn; }
  ly(x, y) { return this.lty + x * this.fx * this.sn + y * this.cs; }
  light(x, y, c, k = 1) { const X = Math.floor(x) + 0.5, Y = Math.floor(y) + 0.5; this.addL(Math.floor(this.lx(X, Y)), Math.floor(this.ly(X, Y)), c, k); }
  glow(x, y, r, c, k = 0.5) {
    if (r < 1 || k <= 0.004) return;
    const cx = this.lx(x, y), cy = this.ly(x, y);
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(this.lw - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(this.lh - 1, Math.ceil(cy + r));
    for (let sy = y0; sy <= y1; sy++) {
      const dy = (sy + 0.5 - cy) / r;
      for (let sx = x0; sx <= x1; sx++) {
        const dx = (sx + 0.5 - cx) / r, d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const f = 1 - Math.sqrt(d);
        this.addL(sx, sy, c, f * f * k);
      }
    }
  }
  glowLine(x0, y0, x1, y1, r, c, k = 0.5) {
    if (r < 1 || k <= 0.004) return;
    const ax = this.lx(x0, y0), ay = this.ly(x0, y0), bx = this.lx(x1, y1), by = this.ly(x1, y1);
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    const X0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), X1 = Math.min(this.lw - 1, Math.ceil(Math.max(ax, bx) + r));
    const Y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), Y1 = Math.min(this.lh - 1, Math.ceil(Math.max(ay, by) + r));
    for (let sy = Y0; sy <= Y1; sy++)
      for (let sx = X0; sx <= X1; sx++) {
        const px = sx + 0.5, py = sy + 0.5, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
        const ex = ax + dx * u - px, ey = ay + dy * u - py, d = Math.sqrt(ex * ex + ey * ey) / r;
        if (d >= 1) continue;
        const f = 1 - d;
        this.addL(sx, sy, c, f * f * k);
      }
  }
  glowRing(x, y, R, r, c, k = 0.5) {
    if (r < 1 || k <= 0.004) return;
    const cx = this.lx(x, y), cy = this.ly(x, y), E = R + r;
    for (let sy = Math.max(0, Math.floor(cy - E)); sy <= Math.min(this.lh - 1, Math.ceil(cy + E)); sy++)
      for (let sx = Math.max(0, Math.floor(cx - E)); sx <= Math.min(this.lw - 1, Math.ceil(cx + E)); sx++) {
        const d = Math.abs(Math.hypot(sx + 0.5 - cx, sy + 0.5 - cy) - R) / r;
        if (d >= 1) continue;
        const f = 1 - d;
        this.addL(sx, sy, c, f * f * k);
      }
  }
}

/** A frame whose colour is `dens` times finer than its light. Size in units. */
export function createHdFrame(w, h, dens = 2) {
  return { w: w * dens, h: h * dens, ox: 0, oy: 0, dens, lw: w, lh: h, color: new Uint32Array(w * dens * h * dens), light: new Uint32Array(0), lightF: new Float32Array(w * h * 3) };
}
export function clearHdFrame(f) {
  f.color.fill(0);
  f.lightF.fill(0);
  return f;
}

/** Round off the two-step staircases that K x K blocks leave: fill inner corners between two equal neighbours. */
export function roundCorners(f) {
  const { w, h, color: C } = f, src = C.slice();
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, c = src[i], l = src[i - 1], r = src[i + 1], u = src[i - w], d = src[i + w];
      const side = l !== c && (l === u || l === d) ? l : r !== c && (r === u || r === d) ? r : 0;
      if (!side || side >>> 24 !== 255) continue;
      const hz = l === side ? -1 : 1, vt = u === side ? -1 : 1;
      if ((l === side && r === side) || (u === side && d === side)) continue;
      // both arms at least two long, and the diagonal between them belongs to the same shape
      if (src[i + hz + vt * w] !== side || src[i + hz * 2] !== side || src[i + vt * 2 * w] !== side) continue;
      // the far arms must turn away: a real staircase, not the inside of a big square corner
      if (src[i + hz - vt * w] === side && src[i - hz + vt * w] === side) { C[i] = side; continue; }
      if (src[i + hz - vt * w] !== side && src[i - hz + vt * w] !== side) continue;
      C[i] = side;
    }
}
