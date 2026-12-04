// Kiểm tra atlas icon kỹ năng (đợt 013): đủ icon cho mọi kỹ năng, JSON khớp ảnh, không ô nào trùng, ô nào cũng có hình,
// và thu còn 32 px vẫn phân biệt được.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');
const shared = require('../dist/shared/src/index.js');

const PNG = path.join(ASTRAL_EXPEDITION_ROOT, 'ui', 'skill-icons.png');
const atlas = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'ui', 'skill-icons.json'), 'utf8'));

/** Đọc kích thước từ header PNG (IHDR). */
function pngHeader(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString('latin1', 1, 4), 'PNG', `${file} không phải PNG`);
  assert.equal(buf.toString('latin1', 12, 16), 'IHDR');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), depth: buf[24], colorType: buf[25] };
}

/** Giải mã PNG RGBA 8 bit (kiểu Pillow ghi ra), không cần thư viện ngoài. */
function readPng(file) {
  const buf = fs.readFileSync(file);
  const { width, height, depth, colorType } = pngHeader(file);
  assert.equal(depth, 8, 'ảnh phải 8 bit mỗi kênh');
  assert.equal(colorType, 6, 'ảnh phải là RGBA');
  const parts = [];
  for (let at = 8; at < buf.length; ) {
    const size = buf.readUInt32BE(at);
    if (buf.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(buf.subarray(at + 8, at + 8 + size));
    at += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const kind = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? px[y * stride + i - 4] : 0;
      const b = y ? px[(y - 1) * stride + i] : 0;
      const c = y && i >= 4 ? px[(y - 1) * stride + i - 4] : 0;
      let add = 0;
      if (kind === 1) add = a;
      else if (kind === 2) add = b;
      else if (kind === 3) add = (a + b) >> 1;
      else if (kind === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + i] = (raw[y * (stride + 1) + 1 + i] + add) & 255;
    }
  }
  return { width, height, px };
}

/** Điểm ảnh RGBA của một ô. */
function cellPixels(img, col, row) {
  const n = atlas.cell;
  const out = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) {
    const from = ((row * n + y) * img.width + col * n) * 4;
    img.px.copy(out, y * n * 4, from, from + n * 4);
  }
  return out;
}

/** Thu một ô về 32×32 bằng trung bình khối (giống trình duyệt thu mượt), ghép trên nền tối. */
function shrink32(cell, n) {
  const k = n / 32;
  const out = new Float32Array(32 * 32 * 3);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < k; dy++) {
        for (let dx = 0; dx < k; dx++) {
          const i = ((y * k + dy) * n + x * k + dx) * 4;
          const a = cell[i + 3] / 255;
          r += cell[i] * a + 30 * (1 - a);
          g += cell[i + 1] * a + 28 * (1 - a);
          b += cell[i + 2] * a + 40 * (1 - a);
        }
      }
      const o = (y * 32 + x) * 3;
      out[o] = r / (k * k); out[o + 1] = g / (k * k); out[o + 2] = b / (k * k);
    }
  }
  return out;
}

const allSkillIds = Object.keys(shared.EXPEDITION_SKILLS_BY_ID);
const img = readPng(PNG);
const entries = Object.entries(atlas.positions);

test('mọi kỹ năng của mọi anh hùng đều có icon riêng', () => {
  assert.equal(shared.EXPEDITION_HEROES.length * 8, allSkillIds.length, 'mỗi anh hùng 8 kỹ năng');
  const missing = allSkillIds.filter((id) => !atlas.positions[id]);
  assert.deepEqual(missing, [], `thiếu icon: ${missing.join(', ')}`);
  const unknown = entries.map(([id]) => id).filter((id) => !shared.EXPEDITION_SKILLS_BY_ID[id]);
  assert.deepEqual(unknown, [], `icon thừa không thuộc kỹ năng nào: ${unknown.join(', ')}`);
  for (const hero of shared.EXPEDITION_HEROES) {
    for (const id of [...hero.skillIds, ...shared.heroCombatSkillIds(hero)]) assert.ok(atlas.positions[id], `${hero.heroId}: thiếu icon ${id}`);
  }
});

test('JSON khớp kích thước PNG, mỗi kỹ năng một ô riêng trong lưới', () => {
  const head = pngHeader(PNG);
  assert.ok(atlas.cell >= 64, 'ô icon tối thiểu 64 px');
  assert.equal(head.width, atlas.columns * atlas.cell, 'chiều rộng ảnh = số cột × ô');
  assert.equal(head.height, atlas.rows * atlas.cell, 'chiều cao ảnh = số hàng × ô');
  const used = new Set();
  for (const [id, [col, row]] of entries) {
    assert.ok(Number.isInteger(col) && col >= 0 && col < atlas.columns, `${id}: cột ${col} ngoài lưới`);
    assert.ok(Number.isInteger(row) && row >= 0 && row < atlas.rows, `${id}: hàng ${row} ngoài lưới`);
    assert.ok(!used.has(`${col},${row}`), `${id}: trùng ô ${col},${row} với kỹ năng khác`);
    used.add(`${col},${row}`);
  }
});

test('không có hai ô giống hệt nhau', () => {
  const seen = new Map();
  for (const [id, [col, row]] of entries) {
    const hash = createHash('sha256').update(cellPixels(img, col, row)).digest('hex');
    assert.ok(!seen.has(hash), `${id} giống hệt ${seen.get(hash)}`);
    seen.set(hash, id);
  }
});

test('ô nào cũng có hình (điểm ảnh không trong suốt)', () => {
  const n = atlas.cell;
  for (const [id, [col, row]] of entries) {
    const cell = cellPixels(img, col, row);
    let solid = 0;
    for (let i = 3; i < cell.length; i += 4) if (cell[i] > 0) solid++;
    assert.ok(solid > 0, `${id}: ô trống`);
    assert.ok(solid > n * n * 0.4, `${id}: hình quá ít (${solid} điểm ảnh)`);
  }
});

test('thu còn 32 px, hai icon bất kỳ vẫn khác nhau rõ', () => {
  const small = entries.map(([id, [col, row]]) => [id, shrink32(cellPixels(img, col, row), atlas.cell)]);
  let worst = [Infinity, '', ''];
  for (let i = 0; i < small.length; i++) {
    for (let j = i + 1; j < small.length; j++) {
      const a = small[i][1], b = small[j][1];
      let diff = 0;
      for (let k = 0; k < a.length; k++) diff += Math.abs(a[k] - b[k]);
      diff /= a.length;
      if (diff < worst[0]) worst = [diff, small[i][0], small[j][0]];
    }
  }
  // khung cùng loại ô giống nhau, nên phần khác chỉ nằm ở hình bên trong; dưới ngưỡng này mắt khó phân biệt
  assert.ok(worst[0] > 15, `${worst[1]} và ${worst[2]} gần như giống nhau ở 32 px (lệch trung bình ${worst[0].toFixed(1)})`);
});

test('manifest ghi đúng atlas icon kỹ năng', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'manifest.json'), 'utf8'));
  const entry = manifest.files['ui/skill-icons.png'];
  assert.ok(entry, 'manifest thiếu ui/skill-icons.png');
  assert.equal(entry.sha256, createHash('sha256').update(fs.readFileSync(PNG)).digest('hex'), 'sha256 lệch: chạy lại manifest_patch.py');
  assert.equal(entry.width, img.width);
  assert.equal(entry.height, img.height);
});

test('SkillGlyph giữ chữ ký cũ và nạp CSS icon', () => {
  const src = fs.readFileSync(path.join(path.dirname(ASTRAL_EXPEDITION_ROOT), 'client', 'src', 'expedition', 'skill-glyph.tsx'), 'utf8');
  assert.match(src, /export function SkillGlyph\(\{ skill(, size)? \}: \{ skill: CombatSkillDefinition; size\?: SkillGlyphSize \}\)/);
  assert.match(src, /import '\.\/skill-icons\.css';/);
  assert.match(src, /skill-icon--\$\{skill\.slotKind\}/, 'gắn lớp theo loại ô để tuyệt kỹ có ánh lấp lánh');
});
