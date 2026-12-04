/**
 * Chữ nổi trong trận: số sát thương bằng phông pixel vẽ tay (viền tối, hai sắc độ) và nhãn chữ tiếng Việt.
 * Mỗi loại có màu, cỡ và dáng bay riêng để liếc là biết: thường, chí mạng, yếu, kháng, phá thế, hồi máu, giáp, AP, trạng thái.
 * Chữ số được vẽ sẵn một lần rồi dùng lại, không tạo đối tượng mỗi khung.
 */

export type PopupKind =
  | 'hit' | 'crit' | 'weak' | 'resist' | 'hurt' | 'mech' | 'break' | 'heal' | 'shield' | 'ap' | 'status' | 'label' | 'big';

export interface FloatingCombatPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  bornMs: number;
  durationMs: number;
  big?: boolean;
  kind?: PopupKind;
  /** đơn vị mà chữ nổi bám theo */
  uid?: string;
  /** nhãn nhỏ phía trên con số */
  sub?: string;
  /** lệch ngang để các số không chồng nhau */
  dx?: number;
}

// 5×7, mỗi hàng là 5 bit
const GLYPHS: Record<string, readonly number[]> = {
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 6, 8, 16, 31], '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14], '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12], '+': [0, 4, 4, 31, 4, 4, 0], '-': [0, 0, 0, 31, 0, 0, 0],
  '!': [4, 4, 4, 4, 4, 0, 4], '.': [0, 0, 0, 0, 0, 0, 4], '×': [0, 17, 10, 4, 10, 17, 0], '%': [24, 25, 2, 4, 8, 19, 3],
};

interface Face { hi: string; lo: string; edge: string; px: number }
const FACES: Record<PopupKind, Face> = {
  hit: { hi: '#fffaf0', lo: '#e8d9b8', edge: '#1a1014', px: 2 },
  crit: { hi: '#fff3b0', lo: '#ffb02e', edge: '#5a1606', px: 3 },
  weak: { hi: '#c9f6ff', lo: '#3fb9ff', edge: '#06213f', px: 2.5 },
  resist: { hi: '#c3c8d0', lo: '#858d99', edge: '#14161c', px: 1.75 },
  hurt: { hi: '#ffb4a6', lo: '#ee4a3d', edge: '#2d0608', px: 2 },
  mech: { hi: '#f7d7ff', lo: '#c77dff', edge: '#240a3c', px: 2 },
  break: { hi: '#fff0c8', lo: '#ff9d3a', edge: '#4a1602', px: 3 },
  heal: { hi: '#e2ffe6', lo: '#58d878', edge: '#05260f', px: 2 },
  shield: { hi: '#e8f6ff', lo: '#7fb9f5', edge: '#08203c', px: 2 },
  ap: { hi: '#e6f7ff', lo: '#5cc6ff', edge: '#06243a', px: 2 },
  status: { hi: '#ffffff', lo: '#ffffff', edge: '#0c0a12', px: 2 },
  label: { hi: '#ffffff', lo: '#ffffff', edge: '#0c0a12', px: 2 },
  big: { hi: '#fff6d8', lo: '#ffd36a', edge: '#3a1402', px: 3 },
};

const cache = new Map<string, HTMLCanvasElement>();

/** Một con số đã vẽ sẵn (1 điểm = 1 pixel phông, có viền 1 điểm). */
function numberSprite(text: string, kind: PopupKind): HTMLCanvasElement {
  const key = `${kind}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 240) cache.clear();
  const face = FACES[kind];
  const c = document.createElement('canvas');
  c.width = text.length * 6 + 2;
  c.height = 10;
  const g = c.getContext('2d')!;
  const cells: [number, number][] = [];
  for (let i = 0; i < text.length; i++) {
    const rows = GLYPHS[text[i]];
    if (!rows) continue;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y] & (16 >> x)) cells.push([1 + i * 6 + x, 1 + y]);
  }
  g.fillStyle = face.edge;
  for (const [x, y] of cells) g.fillRect(x - 1, y - 1, 3, 4);
  for (const [x, y] of cells) {
    g.fillStyle = y < 5 ? face.hi : face.lo;
    g.fillRect(x, y, 1, 1);
  }
  cache.set(key, c);
  return c;
}

function isNumeric(text: string): boolean {
  for (const ch of text) if (!GLYPHS[ch]) return false;
  return text.length > 0;
}

function easeOutBack(t: number): number {
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}

const LABEL_FONT = 'system-ui, "Segoe UI", sans-serif';

/** Vẽ một chữ nổi quanh gốc toạ độ (x, y). `calm` = giảm chuyển động. */
export function drawPopup(ctx: CanvasRenderingContext2D, p: FloatingCombatPopup, now: number, calm: boolean): void {
  const age = now - p.bornMs;
  if (age < 0 || age > p.durationMs) return;
  const t = age / p.durationMs;
  const kind: PopupKind = p.kind ?? (p.big ? 'big' : 'label');
  const pop = calm ? 1 : age < 170 ? Math.max(0.2, easeOutBack(Math.min(1, age / 170))) : 1;
  const rise = calm ? 14 * t : (kind === 'resist' ? 16 : 30) * (1 - (1 - t) ** 2);
  const jolt = kind === 'crit' && !calm && age < 220 ? Math.sin(age / 18) * 2.2 * (1 - age / 220) : 0;
  const x = Math.round(p.x + (p.dx ?? 0) + jolt);
  const y = Math.round(p.y - rise);
  ctx.globalAlpha = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
  if (isNumeric(p.text)) {
    const img = numberSprite(p.text, kind);
    const k = FACES[kind].px * pop * 0.62;
    const w = img.width * k;
    const h = img.height * k;
    if (kind === 'crit' || kind === 'break') {
      // tia sáng sau lưng con số
      ctx.fillStyle = FACES[kind].lo;
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.4 * (1 - t);
      for (let i = 0; i < 4; i++) {
        const len = (w * 0.62 + 8) * (1 - t * 0.5);
        ctx.save();
        ctx.translate(x, y - h / 2);
        ctx.rotate(0.35 + i * (Math.PI / 4));
        ctx.fillRect(-len, -1, len * 2, 2);
        ctx.restore();
      }
      ctx.globalAlpha = a;
    }
    ctx.drawImage(img, x - w / 2, y - h, w, h);
    if (p.sub) drawLabel(ctx, p.sub, x, y - h - 2, 8.5, FACES[kind].lo, FACES[kind].edge);
  } else {
    drawLabel(ctx, p.text, x, y, (p.big ? 14 : 10.5) * (p.big ? pop : 1), p.color, '#0c0a12');
    if (p.sub) drawLabel(ctx, p.sub, x, y + 11, 8.5, '#efe6d2', '#0c0a12');
  }
  ctx.globalAlpha = 1;
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, edge: string): void {
  ctx.font = `800 ${size}px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.2, size * 0.24);
  ctx.strokeStyle = edge;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
