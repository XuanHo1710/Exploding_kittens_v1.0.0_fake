/** Bút vẽ pixel cho thao tác ra đòn: mọi hình đều là ô vuông nguyên, không làm mờ. */

export type C2D = CanvasRenderingContext2D;

export const PW = 256;
export const PH = 96;

export class Pen {
  constructor(readonly c: C2D) {}

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.c.fillStyle = color;
    this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  dot(x: number, y: number, color: string, s = 1): void {
    this.c.fillStyle = color;
    this.c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, w = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    this.c.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      this.c.fillRect(Math.round(x0 + (x1 - x0) * k - w / 2), Math.round(y0 + (y1 - y0) * k - w / 2), w, w);
    }
  }

  disc(cx: number, cy: number, r: number, color: string): void {
    this.c.fillStyle = color;
    const R = Math.ceil(r);
    for (let y = -R; y <= R; y++) {
      const half = Math.sqrt(Math.max(0, r * r - y * y));
      if (Math.abs(y) > r) continue;
      const x0 = Math.round(cx - half);
      this.c.fillRect(x0, Math.round(cy + y), Math.max(1, Math.round(cx + half) - x0), 1);
    }
  }

  /** cung tròn; góc tính bằng vòng (0 = phải, 0.25 = xuống), w = bề dày */
  arc(cx: number, cy: number, r: number, color: string, a0 = 0, a1 = 1, w = 1, sy = 1): void {
    if (r <= 0) return;
    const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.PI * 2 * r * 1.3));
    this.c.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const a = (a0 + ((a1 - a0) * i) / n) * Math.PI * 2;
      this.c.fillRect(Math.round(cx + Math.cos(a) * r - w / 2), Math.round(cy + Math.sin(a) * r * sy - w / 2), w, w);
    }
  }

  diamond(cx: number, cy: number, r: number, color: string): void {
    this.c.fillStyle = color;
    for (let y = -r; y <= r; y++) {
      const half = r - Math.abs(y);
      this.c.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  }

  /** vẽ bitmap chữ: mỗi ký tự là một màu trong `pal`, '.' = trong suốt */
  bits(x: number, y: number, rows: readonly string[], pal: Readonly<Record<string, string>>, s = 1): void {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const col = pal[row[i]];
        if (!col) continue;
        this.c.fillStyle = col;
        this.c.fillRect(Math.round(x + i * s), Math.round(y + j * s), s, s);
      }
    });
  }

  /** tấm nền tối khuyết góc, viền một pixel */
  plate(x: number, y: number, w: number, h: number, fill: string, edge: string): void {
    this.rect(x + 2, y, w - 4, h, fill);
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
    this.rect(x, y + 2, w, h - 4, fill);
    this.rect(x + 2, y, w - 4, 1, edge);
    this.rect(x + 2, y + h - 1, w - 4, 1, edge);
    this.rect(x, y + 2, 1, h - 4, edge);
    this.rect(x + w - 1, y + 2, 1, h - 4, edge);
    this.rect(x + 1, y + 1, 1, 1, edge);
    this.rect(x + w - 2, y + 1, 1, 1, edge);
    this.rect(x + 1, y + h - 2, 1, 1, edge);
    this.rect(x + w - 2, y + h - 2, 1, 1, edge);
  }

  /** mũi tên hướng: 0 lên, 1 phải, 2 xuống, 3 trái */
  arrow(cx: number, cy: number, dir: number, color: string, shade: string, s = 2): void {
    const up = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..%%%..'];
    const grid = up.map((r) => r.split(''));
    for (let k = 0; k < dir; k++) {
      const copy = grid.map((r) => [...r]);
      for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) grid[y][x] = copy[6 - x][y];
    }
    this.bits(cx - 3.5 * s, cy - 3.5 * s, grid.map((r) => r.join('')), { '#': color, '%': shade }, s);
  }
}

/** Nội suy màu #rrggbb theo bậc, giữ chất pixel. */
export function mix(a: string, b: string, k: number): string {
  const p = (s: string, i: number) => Number.parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const t = Math.max(0, Math.min(1, k));
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}
