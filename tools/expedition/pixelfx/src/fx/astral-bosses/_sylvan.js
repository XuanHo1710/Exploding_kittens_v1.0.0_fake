// Sylvan Warden: bark, moss and gold sap. Growth rings, roots, antlers.
import { tube, bez, clamp, ease, rand, WHITE, TAU, PI, fit } from "./_kit.js";

export const MOSS = ["#0e140a", "#1f3010", "#39581a", "#5c8a26", "#8cc03c", "#c6e86c", "#f2ffba", "#ffffff"];
export const BARK = ["#120b07", "#2b1a0f", "#4c3019", "#714a27", "#98693a", "#c09158", "#e2be88", "#f8e7c4"];
export const SAP = ["#241004", "#572c08", "#98590e", "#d8921a", "#ffc23a", "#ffe488", "#fff8d6", "#ffffff"];
export const LEAF = ["#1d3a12", "#3f7a22", "#7cbc3a", "#e2f78a"];
export const AUTUMN = ["#4a1a0a", "#9a3c10", "#e08a1e", "#ffe27a"];

/** A root claw: a tapering, bent tube out of the floor at (x, base) with two side shoots. */
export function root(p, s, h, white) {
  if (h < 2) return;
  const b = s.lean, base = s.base ?? 3, pts = bez(s.x, base, s.x - b * 0.3, base - h * 0.45, s.x + b * 0.2, base - h * 0.8, s.x + b, base - h, 18);
  tube(p, pts, (u) => (s.w / 2) * Math.pow(1 - u, 0.75) + 0.3, BARK.slice(1, 7), { hot: white ? 1 : 0, mark: (u, v, i, n) => (rand(Math.floor(n * 1.7), Math.round(v * 3), s.seed) < 0.16 ? Math.max(1, i - 2) : i) });
  if (h > 18) for (const [q, d] of [[0.42, -1], [0.62, 1]]) {
    const [x, y] = pts[Math.round(q * 18)], L = h * 0.24;
    tube(p, bez(x, y, x + d * L * 0.5, y, x + d * L * 0.8, y - L * 0.4, x + d * L, y - L, 8), (u) => s.w * 0.16 * (1 - u) + 0.3, BARK.slice(1, 7), { hot: white ? 1 : 0 });
  }
}

/** A vine with hooked thorns and leaves along it. */
export function vine(p, pts, w, o = {}) {
  const N = pts.length - 1, to = o.to ?? 1, from = o.from ?? 0;
  for (let i = 3; i < N - 1; i += 4) {
    const u = i / N;
    if (u > to || u < from) continue;
    const [x, y] = pts[i], [x2, y2] = pts[i + 1], l = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / l, ny = (x2 - x) / l, sd = i % 8 === 3 ? 1 : -1, L = w * 1.5 * (1 - u * 0.4);
    p.tri(x + (x2 - x) * 0.7, y + (y2 - y) * 0.7, x - (x2 - x) * 0.7, y - (y2 - y) * 0.7, x + nx * sd * (w + L) + ((x2 - x) / l) * L * 0.8, y + ny * sd * (w + L) + ((y2 - y) / l) * L * 0.8, o.hot ? WHITE : fit(SAP, 8)[5]);
  }
  tube(p, pts, (u) => w * (1 - u * 0.65), ["#0e1a08", "#24400f", "#3f6a1a", "#69a02c", "#a2d250", "#e4f79a"], { to, from, hot: o.hot ? 1 : 0, mark: (u, v, i, n) => (Math.floor(n) % 5 === 0 ? Math.max(1, i - 1) : i) });
}

/** Growth rings seen from above: wobbly hoops round (0, 0). */
export function rings(p, r, n, C, a, seed = 3, w = 1.6) {
  for (let j = 1; j <= n; j++) {
    const rr = (r * j) / n, m = Math.ceil(rr * 2.2);
    for (let i = 0; i < m; i++) {
      const g = (i / m) * TAU, q = rr + Math.sin(g * 3 + seed + j * 0.5) * rr * 0.035 + Math.sin(g * 7 + j) * 1.2;
      p.circle(Math.cos(g) * q, Math.sin(g) * q, w * 0.5, C[j % 2 ? 3 : 4], a * (0.5 + 0.5 * rand(i >> 2, j, seed)));
    }
  }
}

/** A pair of antlers standing on (x, y), h tall, grown to g. */
export function antlers(p, x, y, h, g, C, a = 1, w = 2) {
  const line = (pts, ww) => { for (let i = 1; i < pts.length; i++) (p.beam(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], ww + 1.4, C[1], a), p.beam(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], ww, C[5], a)); };
  for (const s of [-1, 1]) {
    const main = bez(x + s * 2, y, x + s * h * 0.2, y - h * 0.2, x + s * h * 0.75, y - h * 0.35, x + s * h * 0.55, y - h, 14), n = Math.max(2, Math.round(14 * clamp(g)));
    line(main.slice(0, n), w);
    for (const [q, dx, dy] of [[0.35, 0.18, -0.32], [0.55, 0.42, -0.2], [0.75, 0.34, -0.22], [0.8, -0.16, -0.24]]) {
      const gg = clamp((g - q) / 0.3);
      if (gg <= 0) continue;
      const [bx, by] = main[Math.round(q * 14)];
      line([[bx, by], [bx + s * dx * h * gg, by + dy * h * gg]], w * 0.7);
    }
    p.glow(main[n - 1][0], main[n - 1][1], h * 0.3, C[5], 0.4 * a);
  }
}
export { ease };
