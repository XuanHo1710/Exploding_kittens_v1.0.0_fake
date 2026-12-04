import { world, ASTRAL, fit, pool, rune, mix, TAU, WHITE, seg } from "./_kit.js";
import { looped } from "../fire/_lib.js";
export const meta = world({
  name: "Zone portal", desc: "A stone arch with a slow whirlpool of starlight inside: spiral arms, drifting stars, runes lighting one after another up the frame, light spilling on the ground.",
  tags: ["portal", "gate", "loop"], size: [112, 128], origin: [56, 112], duration: 3.2, loop: true, fps: 16, options: { palette: ASTRAL, seed: 6 },
});
const D = meta.duration, RX = 24, RY = 36, CY = -40;
export function drawBack(p, t, o) {
  const C = fit(o.palette, 8), b = 0.85 + 0.15 * Math.sin((t / D) * TAU);
  pool(p, 0, 2, 44, 13, C[4], 0.26 * b);
}
export function draw(p, t, o) {
  const C = fit(o.palette, 8), w = (t / D) * TAU;
  // the whirlpool inside
  p.shade(-RX, CY - RY, RX, 0, (x, y, out) => {
    const dx = x / RX, dy = (y - CY) / RY, d = y > CY ? Math.max(Math.abs(dx), 0) : Math.hypot(dx, dy);
    if (d > 0.98) return;
    const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    // two spiral arms wound tight round a bright eye, thin streaks between them
    const arm = Math.pow(0.5 + 0.5 * Math.cos(a * 2 - w * 2 + Math.log(r + 0.08) * 4.2), 2.2);
    const streak = Math.pow(0.5 + 0.5 * Math.cos(a * 7 - w * 3 + Math.log(r + 0.08) * 9), 4);
    const rim = d > 0.86 ? (d - 0.86) / 0.12 : 0;
    const v = 0.1 + arm * 0.5 * (1 - r * 0.35) + streak * 0.2 + Math.max(0, 0.3 - r) * 2.2 - rim * 0.12;
    out.k = 0.04 + 0.16 * Math.max(0, v - 0.45); out.l = C[4];
    if (rim > 0.55) return C[5];
    return v > 0.95 ? WHITE : v > 0.78 ? C[6] : v > 0.62 ? C[5] : v > 0.46 ? C[4] : v > 0.32 ? C[3] : v > 0.2 ? C[2] : C[1];
  });
  // stars falling inward
  looped(t, D, 16, o.seed, (r) => ({ life: r.range(1, 2), a: r.range(0, TAU), r: r.range(0.7, 0.95) }), (q, age) => {
    const u = age / q.life, d = q.r * (1 - u), a = q.a + u * 3;
    const x = Math.cos(a) * d * RX, y = CY + Math.sin(a) * d * RY * 0.9;
    p.dot(x, y, u < 0.5 ? C[6] : WHITE, Math.sin(Math.PI * u) * 1.5); p.glow(x, y, 4, C[5], 0.3 * Math.sin(Math.PI * u));
  });
  // the arch: shaped stones round an ellipse top and two pillars, lit from inside
  const block = (x, y, rx, ry, i) => p.ellipse(x, y, rx, ry, (d, g) => (d > 0.84 ? 0xff14101c : (-Math.cos(g) * Math.sign(x || 1) > 0.45 && d > 0.45) ? mix(0xff584a66, C[5], 0.55) : Math.sin(g) < -0.2 ? (i % 2 ? 0xff766c82 : 0xff6a6078) : i % 3 ? 0xff463e54 : 0xff3c3448));
  for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; block(Math.cos(a) * (RX + 5), CY + Math.sin(a) * (RY + 4), 6.2, 5.6, i); }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) block(s * (RX + 5), CY + 9 + i * 10, 6.6, 5.4, i + (s > 0 ? 1 : 0));
  for (const s of [-1, 1]) { p.rect(s * (RX + 5) - 9, -4, 18, 5, 0xff14101c); p.rect(s * (RX + 5) - 8, -4, 16, 3, 0xff5a5068); p.rect(s * (RX + 5) - 8, -4, 16, 1, 0xff82788e); }
  // runes up both sides in turn, meeting at the keystone
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const g = Math.max(0, Math.cos(w - i * 0.9)) ** 2;
    rune(p, i + (s > 0 ? 4 : 0), s * (RX + 5), CY + 30 - i * 13, mix(C[3], WHITE, 0.25 + 0.6 * g), 1, 0.7, 0.12 + 0.4 * g);
  }
  const kg = Math.max(0, Math.cos(w - 3.6)) ** 2;
  p.circle(0, CY - RY - 5, 3.4, (d) => (d > 0.75 ? C[2] : d > 0.4 ? C[5] : WHITE)); p.glow(0, CY - RY - 5, 14, C[5], 0.4 + 0.4 * kg);
  // light spilling on the sill, motes drifting out
  looped(t, D, 10, o.seed + 5, (r) => ({ life: r.range(1.2, 2.2), x: r.range(-20, 20), v: r.range(10, 24), dx: r.range(-10, 10) }), (q, age) => {
    const u = age / q.life, x = q.x + q.dx * u, y = -4 - q.v * age;
    p.dot(x, y, C[6], Math.sin(Math.PI * u) * 1.3); p.glow(x, y, 4, C[4], 0.3 * Math.sin(Math.PI * u));
  });
  p.glow(0, CY, 46, C[4], 0.2); p.glow(0, CY, 14, C[6], 0.22);
}
