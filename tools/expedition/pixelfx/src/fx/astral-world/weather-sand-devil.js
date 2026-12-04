import { world, REGION, fit, TAU, WHITE, clamp, rand } from "./_kit.js";
export const meta = world({ name: "Sand devil", desc: "A dust devil wanders up: dark bands of sand wind round a swaying funnel, grit orbits, the skirt of dust drags on the ground.", tags: ["weather", "desert", "loop"], size: [112, 136], origin: [56, 120], duration: 2, loop: true, fps: 16, options: { palette: REGION.desert, seed: 2 } });
const D = meta.duration;
const shape = (u, w) => [6 + 26 * Math.pow(u, 1.25), Math.sin(w + u * 3) * 7 * u - Math.sin(w * 2 + u * 5) * 2];
const pass = (p, C, t, near) => { const w = (t / D) * TAU;
  p.each(-48, -108, 48, 10, (px, py, sx, sy) => {
    // the point on the near (or far) wall of the funnel this pixel looks at
    let u = -py / 100; const s0 = near ? 1 : -1;
    for (let q = 0; q < 2; q++) { const [r, cx] = shape(clamp(u), w), c = clamp((px - cx) / r, -1, 1); u = (-py + s0 * Math.sqrt(1 - c * c) * r * 0.22) / 100; }
    if (u < 0 || u > 1) return;
    const [r, cx] = shape(u, w), c = (px - cx) / r; if (Math.abs(c) > 1) return;
    const g = s0 * Math.acos(c), s = Math.sin(g * 2 - w * 3 + u * 15) * 0.55 + Math.sin(g * 3 + w * 2 - u * 24) * 0.3 + Math.abs(c) ** 6 * 0.35; if (s < 0.02) return;
    p.blendPx(sx, sy, s > 0.62 ? C[5] : s > 0.34 ? C[4] : C[3], 0.62 * clamp((1 - u) * 2.2) * clamp(u * 12 + 0.3) * (near ? 0.95 : 0.4) * clamp(0.35 + s));
  });
  for (let i = 0; i < 22; i++) { const u = (rand(i, 2) + t / D) % 1, [r, cx] = shape(u, w), g = i * 2.4 + w * 3; if ((Math.sin(g) >= 0) !== near) continue; const x = cx + Math.cos(g) * r * 1.15, y = -u * 100 + Math.sin(g) * r * 0.25, al = Math.sin(Math.PI * u); p.blend(x, y, C[6], al); p.blend(x - Math.sign(Math.sin(g)) * 1, y, C[4], al * 0.7); } };
const skirt = (p, C, t, near) => { const w = (t / D) * TAU; for (let i = 0; i < 14; i++) { const g = i / 14 * TAU + w; if ((Math.sin(g) >= 0) !== near) continue; const r = 15 + 5 * Math.sin(i * 2 + w); p.disc(Math.cos(g) * r, Math.sin(g) * r * 0.36 - 3, 7 + (i % 3) * 2, i % 2 ? C[4] : C[3], (d) => 0.3 * (1 - d)); } };
export function drawBack(p, t, o) { const C = fit(o.palette, 8); skirt(p, C, t, false); pass(p, C, t, false); }
export function draw(p, t, o) { const C = fit(o.palette, 8); pass(p, C, t, true); skirt(p, C, t, true); }
