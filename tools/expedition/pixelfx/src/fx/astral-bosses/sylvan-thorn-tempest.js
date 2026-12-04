import { stage, orbit, flash, burst, scraps, roll, scrap, shock, gather, rise, crackWeb, drawCracks, pool, clamp, ease, smooth, lerp, noise, fit, hex, PI, TAU, WHITE, P } from "./_kit.js";
import { MOSS, SAP, BARK, LEAF, AUTUMN } from "./_sylvan.js";
export const { meta, create } = stage({
  name: "Sylvan thorn tempest", desc: "A leaf cyclone spins up, hurls a volley of long thorns that stab the ground in a fan, and bursts outward.",
  size: [384, 272], origin: [192, 232], duration: 1.7, hit: 0.55, options: { palette: MOSS, seed: 41 },
}, (k) => {
  const HIT = 0.55, S = fit(SAP, 8), R = k.R, B2 = fit(BARK, 8), L = [fit(LEAF, 4), fit(AUTUMN, 4)];
  const thorns = Array.from({ length: 15 }, (_, i) => { const x = ((i + 0.5) / 15 * 2 - 1) * 168 + R.range(-6, 6); return { x, a: R.range(0.15, 0.5) * (x > 0 ? 1 : -1) * 0.8 + 0.25, at: HIT + Math.abs(R.range(-1, 1)) * 0.16, len: R.range(62, 104), y: R.range(-3, 8) }; });
  const gale = (p, back) => {
    const t = k.t, g = ease.outCubic(clamp(t / 0.45)) * (1 - smooth(HIT + 0.1, HIT + 0.5, t)), blow = t > HIT ? 1 + (t - HIT) * 2.4 : 1;
    if (g <= 0) return;
    for (let i = 0; i < 150; i++) { const o = orbit(i, 150, t, { r: 120 * blow, h: 200, lift: 0.8, sy: 0.22, seed: 5, spin: 8 }), rr = 0.28 + 0.72 * (-o.y / 200); if ((o.z < 0) !== back) continue; const x = o.x * rr, y = o.y, q = L[i % 7 === 0 ? 1 : 0], s = (2 + (i % 4)) * g; p.line(x, y, x - Math.sin(o.a) * s * 2.4, y + Math.cos(o.a) * s * 0.5, q[back ? 1 : 2], g); p.px(x, y, q[3]); }
    for (let j = 0; j < 11; j++) { const h = 6 + j * 19, r = (26 + j * 10) * blow, a0 = t * 10 + j * 1.3; for (let q = 0; q < 2.4; q += 0.012) { const a = a0 + q; if ((Math.sin(a) < 0) !== back) continue; const w = 4.2 * Math.sin((q / 2.4) * PI), x = Math.cos(a) * r, y = -h + Math.sin(a) * r * 0.2; for (let d = 0; d < w; d++) p.blend(x, y + d, q > 2 ? WHITE : q > 1.2 ? k.C[6] : k.C[5], 0.6 * g * (q / 2.4)); } }
  };
  k.back(0, 1.1, (p) => gale(p, true));
  k.front(0, 1.1, (p) => gale(p, false));
  const web = crackWeb(R, 9, 150, 0.2, 2);
  k.back(HIT, 1.6, (p, u) => { drawCracks(p, web, ease.outCubic(clamp(u * 4)), clamp(1 - u * 1.6), 1 - smooth(0.7, 1, u), S, { dark: hex("#1a1008") }); pool(p, 0, 2, 170, 26, k.C[4], 0.5 * (1 - u)); });
  for (const n of thorns) {
    k.at(n.at, () => { k.lights.add(n.x, n.y, 26, S[5], 0.5, 0.3); for (let i = 0; i < 5; i++) { const a = -PI / 2 + R.range(-0.8, 0.8), v = R.range(60, 200); k.fl.add("rock", n.x, n.y - 1, Math.cos(a) * v, Math.sin(a) * v, { c: BARK.slice(1, 6), s: R.range(1.5, 3), g: 1, life: 0.6 }); k.ps.spawn(P.SPARK, n.x, n.y - 2, Math.cos(a) * v * 1.4, Math.sin(a) * v * 1.4, R.range(0.2, 0.5)); } });
    k.front(n.at - 0.11, 1.5, (p, u, t) => { const d = clamp((t - n.at + 0.11) / 0.11), f = 1 - smooth(1.15, 1.45, t), ux = Math.sin(n.a), uy = Math.cos(n.a), tail = 1 - d, hx = n.x - ux * tail * 190, hy = n.y - uy * tail * 190, shake = t > n.at ? Math.sin((t - n.at) * 70) * 2 * Math.exp(-(t - n.at) * 9) : 0;
      for (let q = 0; q < n.len; q += 0.5) { const w = 6 * Math.pow(1 - q / n.len, 0.5) * Math.min(1, q / 5 + 0.2), cx = hx - ux * q + shake * (q / n.len), cy = hy - uy * q; for (let v = -w; v <= w; v += 0.5) p.dot(cx + uy * v, cy - ux * v, t - n.at < 0.04 && d >= 1 ? WHITE : Math.abs(v) > w - 0.6 ? B2[1] : v < -w * 0.2 ? B2[6] : v < w * 0.4 ? B2[4] : B2[3], f); }
      if (d < 1) p.glowLine(hx, hy, hx - ux * n.len * 1.5, hy - uy * n.len * 1.5, 9, S[5], 0.5); });
  }
  flash(k, HIT, 0, -60, 70, { ramp: k.C });
  shock(k, HIT, { r: 184, dur: 0.6, th: 11, sy: 0.18, light: 0.7 });
  scraps(k, HIT, "leaf", 0, -90, { n: 46, spread: PI, v: [80, 300], s: [3, 7], c: LEAF, g: 0.12, drag: 1.6, sway: 40, jx: 50, jy: 120, life: [0.7, 1.05] });
  scraps(k, HIT, "leaf", 0, -90, { n: 18, spread: PI, v: [80, 260], s: [3, 6], c: AUTUMN, g: 0.12, drag: 1.6, sway: 40, jx: 50, jy: 120, life: [0.7, 1.05] });
  roll(k, HIT, 0, { n: 26, col: hex("#7f8a5c"), v: [60, 190], s: [5, 11] });
});
