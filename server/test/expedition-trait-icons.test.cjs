// Kiểm tra atlas icon tính chất quái (đợt 014): đủ 9 icon cho MONSTER_TRAIT_IDS, JSON khớp ảnh,
// không hai ô nào giống hệt, ô nào cũng có hình, và thu còn 20 px vẫn phân biệt được.
// Ảnh do tools/expedition/export_trait_icons.py vẽ ra.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');
const shared = require('../dist/shared/src/index.js');

const PNG = path.join(ASTRAL_EXPEDITION_ROOT, 'ui', 'trait-icons.png');
const JSON_PATH = path.join(ASTRAL_EXPEDITION_ROOT, 'ui', 'trait-icons.json');
const atlas = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
const TRAIT_IDS = [...shared.MONSTER_TRAIT_IDS];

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

/** Thu một ô về size×size bằng trung bình vùng (như trình duyệt thu mượt), ghép trên nền tối. Trả về RGB số thực. */
function shrink(cell, n, size) {
  const out = new Float32Array(size * size * 3);
  const k = n / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, w = 0;
      for (let sy = Math.floor(y * k); sy < Math.ceil((y + 1) * k); sy++) {
        const wy = Math.min(sy + 1, (y + 1) * k) - Math.max(sy, y * k);
        for (let sx = Math.floor(x * k); sx < Math.ceil((x + 1) * k); sx++) {
          const wx = Math.min(sx + 1, (x + 1) * k) - Math.max(sx, x * k);
          const i = (sy * n + sx) * 4;
          const a = cell[i + 3] / 255;
          const ww = wx * wy;
          r += ww * (cell[i] * a + 30 * (1 - a));
          g += ww * (cell[i + 1] * a + 26 * (1 - a));
          b += ww * (cell[i + 2] * a + 40 * (1 - a));
          w += ww;
        }
      }
      const o = (y * size + x) * 3;
      out[o] = r / w; out[o + 1] = g / w; out[o + 2] = b / w;
    }
  }
  return out;
}

const img = readPng(PNG);
const entries = Object.entries(atlas.positions);

test('đủ 9 icon, đúng các id trong MONSTER_TRAIT_IDS', () => {
  assert.equal(TRAIT_IDS.length, 9, 'hợp đồng đợt 014: 9 tính chất');
  assert.deepEqual(Object.keys(atlas.positions).sort(), [...TRAIT_IDS].sort(), 'id icon khác danh sách tính chất');
});

test('JSON khớp kích thước PNG, mỗi tính chất một ô riêng trong lưới', () => {
  const head = pngHeader(PNG);
  assert.ok(atlas.cell === 48 || atlas.cell === 64, `ô icon phải 48 hoặc 64 px (đang ${atlas.cell})`);
  assert.equal(head.width, atlas.columns * atlas.cell, 'chiều rộng ảnh = số cột × ô');
  assert.equal(head.height, atlas.rows * atlas.cell, 'chiều cao ảnh = số hàng × ô');
  const used = new Set();
  for (const [id, [col, row]] of entries) {
    assert.ok(Number.isInteger(col) && col >= 0 && col < atlas.columns, `${id}: cột ${col} ngoài lưới`);
    assert.ok(Number.isInteger(row) && row >= 0 && row < atlas.rows, `${id}: hàng ${row} ngoài lưới`);
    assert.ok(!used.has(`${col},${row}`), `${id}: trùng ô ${col},${row} với tính chất khác`);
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

test('ô nào cũng có hình đủ to và không chạm mép ô', () => {
  const n = atlas.cell;
  for (const [id, [col, row]] of entries) {
    const cell = cellPixels(img, col, row);
    let solid = 0;
    for (let i = 3; i < cell.length; i += 4) if (cell[i] > 0) solid++;
    assert.ok(solid > n * n * 0.3, `${id}: hình quá ít (${solid} điểm ảnh)`);
    for (let k = 0; k < n; k++) {
      for (const [x, y] of [[k, 0], [k, n - 1], [0, k], [n - 1, k]]) {
        assert.equal(cell[(y * n + x) * 4 + 3], 0, `${id}: hình chạm mép ô tại (${x}, ${y})`);
      }
    }
  }
});

test('thu còn 20 px, hai icon bất kỳ vẫn khác nhau rõ', () => {
  const small = entries.map(([id, [col, row]]) => [id, shrink(cellPixels(img, col, row), atlas.cell, 20)]);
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
  assert.ok(worst[0] > 20, `${worst[1]} và ${worst[2]} gần như giống nhau ở 20 px (lệch trung bình ${worst[0].toFixed(1)})`);
});

test('manifest ghi đúng atlas và JSON icon tính chất', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'manifest.json'), 'utf8'));
  const entry = manifest.files['ui/trait-icons.png'];
  assert.ok(entry, 'manifest thiếu ui/trait-icons.png');
  assert.equal(entry.sha256, createHash('sha256').update(fs.readFileSync(PNG)).digest('hex'), 'sha256 lệch: chạy lại export_trait_icons.py');
  assert.equal(entry.width, img.width);
  assert.equal(entry.height, img.height);
  const js = manifest.files['ui/trait-icons.json'];
  assert.ok(js, 'manifest thiếu ui/trait-icons.json');
  assert.equal(js.sha256, createHash('sha256').update(fs.readFileSync(JSON_PATH)).digest('hex'), 'sha256 JSON lệch');
});
