import { taper, stage, warn, cut, grow, spread, gather, flash, burst, scraps, roll, shock, rise, crackWeb, drawCracks, pool, stain, column, ray, hoop, around, stroke, orbit, streamer, scrap, tube, bez, tipOf, arcLine, clamp, ease, smooth, lerp, rand, noise, fbm, fract, fit, hex, mix, PI, TAU, WHITE, P } from "./_kit.js";
import { STAR, ROSE, VIOLET, PLUME, aur, star, constel, aurora, ribbon, wing } from "./_sera.js";
export const { meta, create } = stage({
  name: "Seraphina goes home", desc: "Her feathers let go one at a time and rise; where she stood a small warm door of light opens and the stars walk through it.",
  size: [304, 304], origin: [152, 260], duration: 2.8, hit: 0.4, options: { palette: STAR, accent: ROSE, seed: 154 },
}, (k) => {
  const C = k.C, A = k.A, R = k.R, HIT = 0.4, V = fit(VIOLET, 8);
  flash(k, HIT, 0, -100, 84); shock(k, HIT, { r: 136, dur: 0.8, th: 7, sy: 0.22 });
  k.back(0, 1.5, (p, u, t) => { for (const s of [-1, 1]) wing(p, s * 12, -96, s, 120, 1 - 0.7 * smooth(0.5, 1.4, t), t, clamp(t / 0.15) * (1 - smooth(0.7, 1.5, t)), 0.1, 12); });
  k.every(HIT, 1.8, 46, () => k.fl.add("feather", R.range(-70, 70), -R.range(30, 170), R.range(-40, 40), -R.range(20, 90), { c: PLUME, s: R.range(6, 12), g: -0.06, drag: 0.8, sway: 40, life: 1.1 }));
  k.front(0.9, 2.72, (p, u, t) => { const g = ease.outBack(clamp((t - 0.9) / 0.5), 1.2) * (1 - smooth(2.3, 2.68, t)), W = 30 * g + 0.5, H = 112 * Math.min(1, g); p.shade(-34, -H, 34, 0, (x, y, o) => { const dx = Math.abs(x) / W, dy = -y / H, top = dy > 0.7 ? Math.sqrt(Math.max(0, 1 - ((dy - 0.7) / 0.3) ** 2)) : 1; if (dx > top) return; o.a = 1; o.c = dx > top - 0.14 ? WHITE : dy < 0.12 + Math.abs(x) * 0.004 ? hex("#e88a50") : dy < 0.34 ? hex("#ffb870") : dy < 0.6 ? hex("#ffd898") : hex("#fff0c8"); o.l = hex("#ffc090"); o.k = 0.06; }); p.glow(0, -60, 130, hex("#ff9a60"), 0.4 * g); for (let i = 0; i < 16; i++) { const q = clamp((t - 1.2 - i * 0.06) / 0.8), a = (i / 16) * TAU, x = Math.cos(a) * 120 * (1 - ease.inOutCubic(q)), y = -70 + Math.sin(a) * 100 * (1 - ease.inOutCubic(q)); if (q > 0 && q < 1) star(p, x, y, 13 * (1 - q * 0.5), t * 2, aur(i / 16, 5), 1); } });
  k.back(0.9, 2.75, (p, u, t) => pool(p, 0, 2, 130, 32, hex("#ffc8a0"), 0.8 * smooth(0.9, 1.5, t) * (1 - smooth(2.2, 2.72, t)))); rise(k, 0.6, 2.4, 40, { w: 90, h: 120, v: [10, 50], cols: [WHITE, A[5], hex("#ffd8b8")], kind: P.STAR });
});
