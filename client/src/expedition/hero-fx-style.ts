/** Cách nổ, cách văng mảnh và hình đạn của từng Anh Hùng (dữ liệu cho hero-fx.ts). */

export interface HitVariant { fx?: boolean; fy?: boolean; dx?: number; dy?: number; s?: number }

export interface HeroFxStyle {
  /** hình nổ bám mặt đất (sóng, lửa, chấn động) hay giữa thân */
  ground: boolean;
  /** tâm hình lớn cách chân bao nhiêu phần chiều cao hình */
  bigFoot: number;
  /** mỗi nhịp lấy một biến thể, để hai nhát liền nhau không giống nhau */
  variants: readonly HitVariant[];
  /** mảnh văng: độ xa, độ nổi, sức rơi, độ xoáy, có lộn vòng không */
  spread: number; rise: number; gravity: number; swirl: number; tumble: boolean;
}

export const HERO_FX_STYLE: Readonly<Record<string, HeroFxStyle>> = {
  gustave_blade: { ground: false, bigFoot: 0.42, variants: [{}, { fx: true, dy: -6 }, { fy: true, dx: 6 }], spread: 1, rise: 40, gravity: 130, swirl: 5, tumble: true },
  celine_prism: { ground: false, bigFoot: 0.48, variants: [{}, { fx: true }, { fy: true, dy: 6 }], spread: 1.1, rise: 90, gravity: 620, swirl: 0, tumble: false },
  bastian_aegis: { ground: true, bigFoot: 0.34, variants: [{}, { s: 1.2 }, { fx: true, s: 1.1 }], spread: 0.9, rise: 190, gravity: 900, swirl: 0, tumble: true },
  lyra_frostbow: { ground: false, bigFoot: 0.36, variants: [{}, { dy: -10 }, { dy: 8, dx: 4 }], spread: 0.9, rise: 20, gravity: 90, swirl: 1, tumble: false },
  kestrel_dune: { ground: false, bigFoot: 0.42, variants: [{}, { fx: true }, { fy: true }, { fx: true, fy: true }], spread: 1.1, rise: 20, gravity: 60, swirl: 9, tumble: true },
  nereus_tide: { ground: true, bigFoot: 0.4, variants: [{}, { fx: true }, { s: 1.15 }], spread: 0.9, rise: 190, gravity: 820, swirl: 0, tumble: false },
  corvus_night: { ground: false, bigFoot: 0.42, variants: [{}, { fx: true, dy: 6 }, { fy: true }], spread: 0.8, rise: 10, gravity: 120, swirl: 2, tumble: true },
  ignis_valkyrie: { ground: true, bigFoot: 0.4, variants: [{}, { dy: -8, s: 1.1 }, { fx: true }], spread: 0.8, rise: 170, gravity: -40, swirl: 1, tumble: false },
  marina_abyss: { ground: false, bigFoot: 0.4, variants: [{}, { fx: true }, { s: 1.15 }], spread: 0.8, rise: 70, gravity: -60, swirl: 2, tumble: false },
  aurelia_eclipse: { ground: false, bigFoot: 0.46, variants: [{}, { fx: true }, { s: 1.15 }], spread: 1, rise: 30, gravity: 60, swirl: 0, tumble: true },
  seraph_glacier: { ground: false, bigFoot: 0.4, variants: [{}, { fx: true, s: 1.05 }, { s: 1.15 }], spread: 1.1, rise: 80, gravity: 700, swirl: 0, tumble: true },
  lumina_chrono: { ground: false, bigFoot: 0.46, variants: [{}, { fx: true }, { s: 1.15 }], spread: 0.9, rise: 10, gravity: 0, swirl: -6, tumble: false },
  jung_afterglow: { ground: false, bigFoot: 0.36, variants: [{}, { fx: true }, { fy: true, dy: -6 }], spread: 1.3, rise: 20, gravity: 30, swirl: 0, tumble: true },
};

/** nét pixel dày theo góc bất kỳ (không khử răng cưa) */
function bar(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, from: number, to: number, w: number, color: string): void {
  ctx.fillStyle = color;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const n = Math.max(1, Math.ceil(Math.abs(to - from)));
  for (let i = 0; i <= n; i++) {
    const r = from + ((to - from) * i) / n;
    ctx.fillRect(Math.round(x + ca * r - w / 2), Math.round(y + sa * r - w / 2), w, w);
  }
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  for (let j = -r; j <= r; j++) {
    const w = Math.floor(Math.sqrt(r * r - j * j));
    ctx.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1);
  }
}

/** Đạn bay: mỗi người một hình. `a` là hướng bay. */
export function drawShot(ctx: CanvasRenderingContext2D, heroId: string, x: number, y: number, a: number, s: number, now: number, bits: HTMLImageElement | undefined): void {
  const u = Math.max(1, Math.round(s * 1.2));
  const bit = (f: number, dx: number, dy: number, size: number) => {
    if (bits) ctx.drawImage(bits, (f % 8) * 16, 0, 16, 16, Math.round(x + dx - size / 2), Math.round(y + dy - size / 2), size, size);
  };
  switch (heroId) {
    case 'lyra_frostbow': // mũi tên băng dài, đuôi tuyết
      bar(ctx, x, y, a, -54 * u, -20 * u, u, '#5fb8ff');
      bar(ctx, x, y, a, -30 * u, 0, 2 * u, '#bfeaff');
      bar(ctx, x, y, a, -6 * u, 6 * u, 3 * u, '#ffffff');
      bar(ctx, x, y, a + 0.5, -10 * u, 0, u, '#e8f6ff');
      bar(ctx, x, y, a - 0.5, -10 * u, 0, u, '#e8f6ff');
      return;
    case 'seraph_glacier': // thương băng to bản
      bar(ctx, x, y, a, -58 * u, -8 * u, 3 * u, '#4684c0');
      bar(ctx, x, y, a, -56 * u, -8 * u, u, '#dcf2ff');
      bar(ctx, x, y, a, -14 * u, 4 * u, 6 * u, '#a0ccf0');
      bar(ctx, x, y, a, -10 * u, 10 * u, 3 * u, '#ffffff');
      return;
    case 'gustave_blade': // đạn gió: vệt sáng ngắn, hai dải xoáy
      bar(ctx, x, y, a, -34 * u, 0, 2 * u, '#6fe7d8');
      bar(ctx, x, y, a, -16 * u, 4 * u, 4 * u, '#eafffb');
      for (let i = 0; i < 10; i++) {
        const r = -i * 4 * u;
        const w = Math.sin(now / 40 + i * 0.8) * 6 * u;
        ctx.fillStyle = '#8dffb0';
        ctx.fillRect(Math.round(x + Math.cos(a) * r - Math.sin(a) * w), Math.round(y + Math.sin(a) * r + Math.cos(a) * w), u, u);
      }
      return;
    case 'celine_prism': { // ba giọt màu quấn nhau
      const col = ['#e0564a', '#f0b93a', '#3f8fd6'];
      col.forEach((c, i) => {
        const p = now / 70 + i * 2.1;
        for (let g = 4; g >= 0; g--) {
          const r = -g * 7 * u;
          const w = Math.sin(p - g * 0.5) * 7 * u;
          blob(ctx, x + Math.cos(a) * r - Math.sin(a) * w, y + Math.sin(a) * r + Math.cos(a) * w, Math.max(1, (5 - g) * u - 1), c);
        }
      });
      blob(ctx, x, y, 3 * u, '#fff6d8');
      return;
    }
    case 'nereus_tide': // bong bóng lớn lắc lư
      blob(ctx, x, y + Math.sin(now / 90) * 3, 9 * u, '#1f7090');
      blob(ctx, x, y + Math.sin(now / 90) * 3, 8 * u, '#3fb4cc');
      blob(ctx, x + u, y + u + Math.sin(now / 90) * 3, 6 * u, '#2a8ba8');
      blob(ctx, x - 3 * u, y - 3 * u + Math.sin(now / 90) * 3, 2 * u, '#f0ffff');
      bit(1, -18 * u, 5 * u, 16); bit(1, -28 * u, -4 * u, 16);
      return;
    case 'lumina_chrono': // bánh răng xoay kéo theo sao
      bit(0, 0, 0, Math.floor(now / 80) % 2 ? 32 : 28);
      bit(1, -Math.cos(a) * 20, -Math.sin(a) * 20, 24);
      bit(1, -Math.cos(a) * 36, -Math.sin(a) * 36, 16);
      return;
    case 'corvus_night': { // quạ bóng vỗ cánh
      const up = Math.floor(now / 70) % 2 ? -1 : 1;
      blob(ctx, x, y, 4 * u, '#120828');
      bar(ctx, x, y, a, 0, 8 * u, 2 * u, '#120828');
      bar(ctx, x, y, a + Math.PI - 0.9 * up, 0, 14 * u, 3 * u, '#2c1654');
      bar(ctx, x, y, a + Math.PI + 0.5 * up, 0, 11 * u, 2 * u, '#5c30a0');
      ctx.fillStyle = '#d8b8ff';
      ctx.fillRect(Math.round(x + Math.cos(a) * 3 * u), Math.round(y + Math.sin(a) * 3 * u) - u, u, u);
      return;
    }
    case 'ignis_valkyrie': // thương lửa
      bar(ctx, x, y, a, -44 * u, -10 * u, 2 * u, '#8c6228');
      bar(ctx, x, y, a, -20 * u, 4 * u, 5 * u, '#fa7a2a');
      bar(ctx, x, y, a, -10 * u, 10 * u, 3 * u, '#fff0b0');
      return;
    default:
      blob(ctx, x, y, 5 * u, '#ffffff');
  }
}
