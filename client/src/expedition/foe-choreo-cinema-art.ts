/**
 * Hoạ tiết điện ảnh 2D của từng Trùm, vẽ trên canvas thấp 320×180 rồi phóng to.
 * Luôn chừa giữa khung cho Trùm và chữ, không có chớp trắng toàn màn.
 */

type Ctx = CanvasRenderingContext2D;
export interface ArtTime { t: number; phase: number; kind: 'intro' | 'phase' }
type Art = (g: Ctx, w: number, h: number, q: ArtTime) => void;

const TAU = Math.PI * 2;
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const px = (g: Ctx, x: number, y: number, s: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), s, s); };
/** hiện dần đầu cảnh, lui dần cuối cảnh */
const veil = (t: number) => ease(0, 0.14, t) * (1 - ease(0.86, 1, t));

function line(g: Ctx, x0: number, y0: number, x1: number, y1: number, c: string, s = 1): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / s));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), s, s);
}

// dây leo mọc từ bốn góc, lá rơi; đổi pha thì lá ngả vàng
const sylvan: Art = (g, w, h, { t, phase, kind }) => {
  const grow = ease(0.05, 0.6, t), warm = kind === 'phase';
  const stem = ['#2c4a22', '#3f6a2c'], leaf = warm ? (phase > 2 ? ['#c8451f', '#f0a030', '#8a2a1a'] : ['#d08a2a', '#f2c84a', '#8a5a1c']) : ['#5fa83a', '#a8d85a', '#2f6a30'];
  for (let k = 0; k < 8; k++) {
    const side = k % 2 ? 1 : -1, top = k < 4;
    let x = side < 0 ? -4 : w + 4, y = top ? 6 + rnd(k) * 30 : h - 6 - rnd(k) * 30, a = side < 0 ? 0.1 : Math.PI - 0.1;
    a += (top ? 1 : -1) * 0.3 * (side < 0 ? 1 : -1);
    const len = (34 + rnd(k + 9) * 26) * grow;
    for (let i = 0; i < len; i++) {
      a += Math.sin(i * 0.22 + k * 1.7 + t * 2) * 0.09;
      x += Math.cos(a) * 1.7; y += Math.sin(a) * 1.7;
      const th = i < len * 0.3 ? 6 : i < len * 0.6 ? 4 : 3;
      px(g, x, y, th, stem[0]); px(g, x, y, Math.max(1, th - 3), stem[1]);
      if (i % 5 === 3) for (const d of [1.2, -1.2]) for (let j = 2; j < 9; j++) { const ww = j < 5 ? 3 : j < 7 ? 2 : 1; px(g, x + j * Math.cos(a + d), y + j * Math.sin(a + d), ww, j < 4 ? leaf[2] : j % 2 ? leaf[0] : leaf[1]); }
    }
  }
  for (let i = 0; i < 46; i++) {
    const f = (rnd(i) + t * (0.5 + rnd(i + 50) * 0.6)) % 1, x = rnd(i + 100) * w + Math.sin(f * 9 + i) * 9;
    const y = f * (h + 10) - 5, turn = Math.floor(f * 12 + i) % 2, s = 2 + (i % 2);
    px(g, x, y, s, leaf[i % 3]); px(g, x + (turn ? s : 0), y + (turn ? 0 : s), s - 1, leaf[(i + 1) % 3]); px(g, x + 1, y + 1, 1, leaf[2]);
  }
};

// sương giá bò vào từ mép, vệt thương xẹt ngang; đổi pha thì mặt băng nứt rồi rụng
const boreal: Art = (g, w, h, { t, kind }) => {
  const grow = ease(0, 0.4, t) * (kind === 'phase' ? 1 - ease(0.6, 0.9, t) : 1);
  for (let i = 0; i < 64; i++) {
    const edge = i % 4, p = rnd(i), len = (10 + rnd(i + 7) * 30) * grow;
    const x = edge === 0 ? p * w : edge === 1 ? p * w : edge === 2 ? 0 : w, y = edge === 0 ? 0 : edge === 1 ? h : p * h;
    const a = (edge === 0 ? Math.PI / 2 : edge === 1 ? -Math.PI / 2 : edge === 2 ? 0 : Math.PI) + (rnd(i + 3) - 0.5) * 1.3;
    const c = ['#9ad4f4', '#d8f2ff', '#5f9cd0'][i % 3];
    line(g, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, c);
    for (const d of [-0.7, 0.7]) line(g, x + Math.cos(a) * len * 0.55, y + Math.sin(a) * len * 0.55, x + Math.cos(a) * len * 0.55 + Math.cos(a + d) * len * 0.3, y + Math.sin(a) * len * 0.55 + Math.sin(a + d) * len * 0.3, c);
  }
  for (let i = 0; i < 900; i++) { const e = rnd(i * 2.3) ** 2 * 22 * grow, q4 = i % 4, p = rnd(i * 5.1); px(g, q4 === 2 ? e : q4 === 3 ? w - e - 2 : p * w, q4 === 0 ? e : q4 === 1 ? h - e - 2 : p * h, 2, ['#cfeeff', '#8fc8ec', '#f4fcff'][i % 3]); }
  for (let i = 0; i < 60; i++) { const f = (rnd(i + 20) + t * (0.5 + rnd(i) * 0.8)) % 1; px(g, ((rnd(i + 40) + f * 0.3) % 1) * w, f * h, 1 + (i % 3 === 0 ? 1 : 0), i % 2 ? '#eaf8ff' : '#a8d8f4'); }
  if (kind === 'intro') {
    const k = ease(0.3, 0.44, t), out = 1 - ease(0.46, 0.62, t);
    if (k > 0 && out > 0) { g.globalAlpha *= out; for (let j = 0; j < 4; j++) line(g, -20, h * 0.78 + j * 2, -20 + (w + 40) * k, h * 0.7 + j, ['#ffffff', '#bfe8ff', '#7fc0ee', '#4f88c0'][j]); g.globalAlpha /= out; }
  } else {
    const k = ease(0.3, 0.56, t), fall = ease(0.58, 0.95, t);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3, r0 = 34, r1 = r0 + 150 * k;
      let x = w / 2 + Math.cos(a) * r0, y = h / 2 + Math.sin(a) * r0 * 0.6;
      for (let s = 0; s < 5; s++) { const r = r0 + ((r1 - r0) * (s + 1)) / 5, b = a + (rnd(i * 7 + s) - 0.5) * 0.22; const nx = w / 2 + Math.cos(b) * r, ny = h / 2 + Math.sin(b) * r * 0.6 + fall * fall * 120 * rnd(i); line(g, x, y, nx, ny, s % 2 ? '#ffffff' : '#a8dcff'); x = nx; y = ny; }
    }
  }
};

// mặt đồng hồ mặt trời xoay sau lưng, cát chảy hai bên; đổi pha thì quay ngược, cát bay lên
const khepri: Art = (g, w, h, { t, kind }) => {
  const back = kind === 'phase' ? -1 : 1, cx = w / 2, cy = h * 0.44, R = 70 * (0.8 + 0.2 * ease(0, 0.4, t));
  for (let i = 0; i < 180; i++) { const a = (i / 180) * TAU; if (i % 3) { px(g, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 2, '#e0a83a'); px(g, cx + Math.cos(a) * (R + 10), cy + Math.sin(a) * (R + 10), 2, '#b07a24'); } }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + back * t * 0.5; line(g, cx + Math.cos(a) * (R + 16), cy + Math.sin(a) * (R + 16), cx + Math.cos(a) * (R + (i % 2 ? 22 : 32)), cy + Math.sin(a) * (R + (i % 2 ? 22 : 32)), i % 2 ? '#8a5f1c' : '#e8b850', i % 2 ? 1 : 2); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - Math.PI / 2 + back * t * 0.9; line(g, cx + Math.cos(a) * (R + 2), cy + Math.sin(a) * (R + 2), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), i % 3 ? '#c8902c' : '#fff0b0', i % 3 ? 1 : 2); }
  const step = Math.floor(t * 14) / 14;
  for (const [sp, len, c] of [[5, R - 6, '#fff0b0'], [1.4, R * 0.7, '#9a86ff']] as const) { const a = -Math.PI / 2 + back * step * sp * TAU * 0.3; line(g, cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, cx + Math.cos(a) * len, cy + Math.sin(a) * len, c, 2); }
  for (let i = 0; i < 620; i++) {
    const side = i % 2 ? w - 16 : 16, f = (rnd(i) + t * (1 + rnd(i + 3)) * 1.2) % 1, y = back > 0 ? f * h : (1 - f) * h;
    px(g, side + (rnd(i + 9) - 0.5) * (6 + 34 * f * f), y, 1, ['#e8c07a', '#ffe0a0', '#b8803a'][i % 3]);
  }
};

// nước dâng từ đáy, bọt nổi; đổi pha thì chìm hẳn rồi rút
const levia: Art = (g, w, h, { t, kind }) => {
  const up = kind === 'phase' ? ease(0, 0.35, t) * (1 - ease(0.5, 0.85, t)) : ease(0.05, 0.5, t) * 0.36;
  const level = h - h * (kind === 'phase' ? up * 0.92 : up);
  for (let x = 0; x < w; x += 2) {
    const y = level + Math.sin(x * 0.06 + t * 14) * 4 + Math.sin(x * 0.021 - t * 9) * 6;
    g.globalAlpha *= 0.5; g.fillStyle = '#0c3a6a'; g.fillRect(x, y, 2, h - y); g.globalAlpha *= 2;
    px(g, x, y, 2, '#dff8ff'); px(g, x, y + 2, 2, '#5fc8f0');
    if ((x >> 1) % 7 === 0) px(g, x, y + 9 + Math.sin(x + t * 10) * 3, 2, '#2a86c8');
  }
  for (let i = 0; i < 44; i++) { const f = (rnd(i) + t * (0.6 + rnd(i + 2))) % 1, y = h - f * h; if (y > level) { const x = rnd(i + 8) * w + Math.sin(f * 12 + i) * 5, R = 1 + (i % 4); for (let k = 0; k < R * 8; k++) { const a = (k / (R * 8)) * TAU; px(g, x + Math.cos(a) * R, y + Math.sin(a) * R, 1, '#a8ecff'); } px(g, x - R * 0.4, y - R * 0.4, 1, '#ffffff'); } }
  for (let k = 0; k < 7; k++) { const x0 = (k + 0.3 + Math.sin(t * 2 + k) * 0.2) * (w / 7); g.globalAlpha *= 0.16; for (let y = level + 8; y < h; y += 2) px(g, x0 + (y - level) * 0.35, y, 9 - (k % 3) * 2, '#8fe0ff'); g.globalAlpha /= 0.16; }
  // hai đốm mắt dưới sâu trước khi trồi lên
  if (kind === 'intro') { const e = ease(0.04, 0.16, t) * (1 - ease(0.26, 0.36, t)); g.globalAlpha *= e; for (const d of [-1, 1]) for (let j = 0; j < 3; j++) px(g, w / 2 + d * 26 - 3 + j, h - 26 + j, 6 - j * 2, ['#7a1c1c', '#ff6a4a', '#ffe0c0'][j]); g.globalAlpha /= e || 1; }
};

// hơi lò từ dưới, tàn lửa; đúng hai nhát búa; đổi pha thì nền nứt ra dung nham
const vulcan: Art = (g, w, h, { t, kind }) => {
  const heat = kind === 'phase' ? ease(0.1, 0.5, t) : 0.4 + 0.3 * ease(0.2, 0.7, t);
  for (let y = 0; y < 60; y += 2) for (let x = 0; x < w; x += 4) { const k = (1 - y / 60) * heat; if (rnd(x * 3.1 + y * 7.7 + Math.floor(t * 18)) < k * 0.5) px(g, x, h - y, 2, y < 14 ? '#ffb04a' : y < 34 ? '#e0541c' : '#7a2010'); }
  for (let i = 0; i < 70; i++) { const f = (rnd(i) + t * (0.7 + rnd(i + 5))) % 1; px(g, rnd(i + 60) * w + Math.sin(f * 8 + i) * 8, h - f * h, 1 + (i % 4 === 0 ? 1 : 0), f < 0.4 ? '#ffe08a' : f < 0.7 ? '#ff8a3c' : '#a83018'); }
  if (kind === 'intro') for (const hit of [0.28, 0.62]) {
    const k = clamp((t - hit) / 0.2); if (k <= 0 || k >= 1) continue;
    for (let i = 0; i < 34; i++) { const a = -Math.PI * (0.08 + 0.84 * rnd(i + hit * 100)), r = k * (50 + 90 * rnd(i + 4)); px(g, w / 2 + Math.cos(a) * r, h * 0.8 + Math.sin(a) * r * 0.6 + k * k * 40, k < 0.5 ? 2 : 1, k < 0.4 ? '#fff0b0' : '#ff8a3c'); }
  } else {
    const k = ease(0.15, 0.55, t);
    for (let i = 0; i < 8; i++) { let x = ((i + 0.5) / 8) * w, y = h + 2; const dir = rnd(i + 2) - 0.5; for (let s = 0; s < 14 * k; s++) { const nx = x + dir * 12 + (rnd(i * 9 + s) - 0.5) * 20, ny = y - (2 + rnd(i * 5 + s) * (i === 0 || i === 7 ? 12 : 5)); line(g, x, y, nx, ny, '#5a1408', 3); line(g, x, y, nx, ny, s % 3 ? '#ff7a2a' : '#ffd86a'); x = nx; y = ny; } }
  }
};

// tơ giăng từ góc, trăng bị ăn dần; đổi pha thì bướm đêm ùa ra
const nocturne: Art = (g, w, h, { t, kind }) => {
  const mx = w * 0.78, my = h * 0.24, R = 24, bite = kind === 'phase' ? 1 : ease(0.1, 0.75, t);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = x * x + y * y; if (d > R * R) continue; const ex = x - (1 - bite) * 52, dark = ex * ex + y * y < (R - 1) * (R - 1); if (dark && d < (R - 2) * (R - 2)) continue; px(g, mx + x, my + y, 1, dark ? '#c04a8a' : (x * 3 + y * 5) % 11 === 0 ? '#b8b4d8' : '#e8e4fa'); }
  const grow = ease(0, 0.5, t);
  for (const [ox, oy, a0] of [[0, 0, 0.1], [w, 0, Math.PI / 2 + 0.1], [0, h, -Math.PI / 2 + 0.1], [w, h, Math.PI + 0.1]] as const) {
    for (let i = 0; i < 6; i++) { const a = a0 + i * 0.27; line(g, ox, oy, ox + Math.cos(a) * 96 * grow, oy + Math.sin(a) * 96 * grow, '#8a74c8'); }
    for (let r = 16; r < 90 * grow; r += 14) for (let i = 0; i < 5; i++) { const a = a0 + i * 0.27, b = a + 0.27; line(g, ox + Math.cos(a) * r, oy + Math.sin(a) * r, ox + Math.cos(b) * r, oy + Math.sin(b) * r, r % 28 ? '#5a4890' : '#c8b8f0'); }
  }
  if (kind === 'phase') for (let i = 0; i < 40; i++) {
    const k = clamp((t - 0.3 - rnd(i) * 0.3) / 0.45); if (k <= 0 || k >= 1) continue;
    const a = rnd(i + 5) * TAU, r = 20 + k * 170, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r * 0.6 + Math.sin(k * 20 + i) * 5, f = Math.floor(t * 26 + i) % 2 ? 3 : 1;
    px(g, x - f - 1, y - 2, 3, '#7a5cd0'); px(g, x + f, y - 2, 3, '#7a5cd0'); px(g, x - f, y - 1, 2, '#c8a8ff'); px(g, x + f, y - 1, 2, '#c8a8ff'); px(g, x, y - 1, 1, '#f4e6ff'); px(g, x, y, 1, '#f4e6ff');
  }
};

// chòm sao nối nét, dải cực quang; pha 4 thì sao tắt dần, chỉ còn một ngôi và rạng đông
const seraphina: Art = (g, w, h, { t, phase, kind }) => {
  const alone = kind === 'phase' && phase >= 4, shift = kind === 'phase' ? phase : 1;
  if (!alone) for (let x = 0; x < w; x += 2) { const y = 16 + shift * 4 + Math.sin(x * 0.03 + t * 5) * 9 + Math.sin(x * 0.011 - t * 3) * 7; const len = 16 + 12 * rnd(Math.floor(x / 6) + shift * 9) + 6 * Math.sin(x * 0.05 + t * 7); for (let j = 0; j < len; j += 2) { const k = j / len; if (rnd(x * 3.7 + j * 1.9) < k * 0.9) continue; px(g, x, y + j, 2, ['#f0d8ff', '#c08cff', '#ff9ad8', '#7fb0ff', '#5f6ce0'][Math.min(4, Math.floor(k * 4) + (shift % 2))]); } }
  const n = 26, pts = Array.from({ length: n }, (_, i): [number, number] => { const a = (i / n) * TAU + (rnd(i + shift * 31) - 0.5) * 0.3, r = 92 + rnd(i + shift * 17) * 60; return [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.55]; });
  const lit = alone ? n * (1 - ease(0.1, 0.65, t)) : n * ease(0.05, 0.6, t);
  for (let i = 0; i < n; i++) {
    if (i >= lit) continue;
    const [x, y] = pts[i];
    const big = i % 4 === 0 ? 3 : 1;
    line(g, x - big, y, x + big, y, '#b89cff'); line(g, x, y - big, x, y + big, '#b89cff'); px(g, x - (big > 1 ? 1 : 0), y - (big > 1 ? 1 : 0), big > 1 ? 3 : 2, i % 4 ? '#f4e6ff' : '#ffe9a0');
    if (i && i < lit - 1 && i % 5) { g.globalAlpha *= 0.5; line(g, pts[i - 1][0], pts[i - 1][1], x, y, '#8f7cd8'); g.globalAlpha *= 2; }
  }
  if (alone) {
    const k = ease(0.45, 0.95, t);
    for (let y = 0; y < 46; y += 2) for (let x = 0; x < w; x += 4) if (rnd(x * 1.7 + y * 3.3) < (1 - y / 46) * k * 0.8) px(g, x, h - y, 2, y < 12 ? '#ffe0a8' : y < 28 ? '#ff9c8a' : '#a86ca8');
    const s = 2 + Math.round(2 * ease(0.2, 0.6, t)), x = w / 2, y = h * 0.16;
    line(g, x - s * 3, y, x + s * 3, y, '#fff4d8'); line(g, x, y - s * 3, x, y + s * 3, '#fff4d8'); px(g, x - 1, y - 1, 3, '#ffffff');
  }
};

const ART: Readonly<Record<string, Art>> = {
  sylvan_warden: sylvan, boreal_chevalier: boreal, chronos_khepri: khepri, leviathan_sovereign: levia,
  vulcan_titan: vulcan, nocturne_weaver: nocturne, astral_painter_seraphina: seraphina,
};

export const hasCinemaArt = (templateId: string): boolean => templateId in ART;

export function drawCinemaArt(g: Ctx, w: number, h: number, templateId: string, q: ArtTime): void {
  g.clearRect(0, 0, w, h);
  g.globalAlpha = veil(q.t) * 0.92;
  ART[templateId]?.(g, w, h, q);
  g.globalAlpha = 1;
}
