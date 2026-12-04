// Cây kỹ năng (đợt 013): mỗi nút có icon riêng trong atlas ui/tree-icons, atlas khớp ảnh PNG, không ô nào trùng,
// nút khác nhau vẫn nhìn khác nhau khi thu còn 32 px, và nodeId, mods, con số không đổi so với trước đợt.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');
const S = require('../dist/shared/src/index.js');

const REPO = path.dirname(ASTRAL_EXPEDITION_ROOT);
const PNG = path.join(ASTRAL_EXPEDITION_ROOT, 'ui', 'tree-icons.png');
const JSON_FILE = path.join(ASTRAL_EXPEDITION_ROOT, 'ui', 'tree-icons.json');
const TAILS = ['t1R', 't2A', 't2B', 't2C', 't3A', 't3B', 't3C', 't4A', 't4B', 't4C', 't5A', 't5B', 't5C', 't6A', 't6B', 't6C'];
const atlas = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
const NODES = Object.values(S.EXPEDITION_SKILL_TREES).flat();

/** Đọc PNG RGBA 8 bit (kiểu Pillow ghi ra). */
function readPng(file) {
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.equal(buf[24], 8, file);
  assert.equal(buf[25], 6, `${file} phải là RGBA`);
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

/** Điểm ảnh của một ô (RGBA, hàng nối hàng). */
function cellPixels(img, col, row) {
  const c = atlas.cell;
  const out = Buffer.alloc(c * c * 4);
  for (let y = 0; y < c; y++) {
    const from = ((row * c + y) * img.width + col * c) * 4;
    img.px.copy(out, y * c * 4, from, from + c * 4);
  }
  return out;
}

/** Thu ô về 32 px (trung bình 2×2), chỉ giữ phần giữa (bỏ khung) để so hình chính. */
function inner32(cell) {
  const c = atlas.cell;
  const k = c / 32;
  const out = [];
  for (let y = 6; y < 26; y++) {
    for (let x = 6; x < 26; x++) {
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += cell[((y * k + dy) * c + x * k + dx) * 4 + ch];
        out.push(s / (k * k));
      }
    }
  }
  return out;
}

test('cây kỹ năng: đủ 208 nút, đủ 16 nút mỗi Anh Hùng, nodeId như cũ', () => {
  assert.equal(S.EXPEDITION_HEROES.length, 13);
  assert.equal(NODES.length, 208);
  for (const h of S.EXPEDITION_HEROES) {
    const ids = S.EXPEDITION_SKILL_TREES[h.heroId].map((n) => n.nodeId).sort();
    assert.deepEqual(ids, TAILS.map((t) => `${h.heroId}:${t}`).sort(), h.heroId);
  }
  for (const n of NODES) {
    assert.ok(n.nameVi && n.descVi, `${n.nodeId} thiếu chữ`);
    assert.ok(n.descVi.length <= 140, `${n.nodeId}: lời giải thích quá dài`);
  }
});

test('cây kỹ năng: mods, con số và nodeId không đổi so với bản sao lưu trước đợt 013', (t) => {
  const backup = path.join(REPO, 'server', 'tmp', 'backup-before-013', 'shared-expedition', 'skill-tree.ts');
  if (!fs.existsSync(backup)) return t.skip('không còn bản sao lưu trước đợt 013');
  // bỏ chữ hiển thị (nameVi, descVi, icon) và chú thích, phần còn lại (id, tầng, nhánh, mods, con số) phải y hệt
  const logic = (file) => fs.readFileSync(file, 'utf8').split('\n')
    .filter((line) => !/^\s*(nameVi|descVi|icon):/.test(line) && !/^\s*(\/\/|\/\*\*|\*)/.test(line))
    .join('\n');
  assert.equal(logic(path.join(REPO, 'shared', 'src', 'expedition', 'skill-tree.ts')), logic(backup));
});

test('atlas icon cây kỹ năng: JSON khớp kích thước PNG, ô từ 64 px trở lên', () => {
  const img = readPng(PNG);
  assert.ok(atlas.cell >= 64, 'ô phải từ 64 px trở lên');
  assert.equal(img.width, atlas.columns * atlas.cell);
  assert.equal(img.height, atlas.rows * atlas.cell);
  for (const [id, [col, row]] of Object.entries(atlas.positions)) {
    assert.ok(Number.isInteger(col) && col >= 0 && col < atlas.columns, `${id}: cột ngoài atlas`);
    assert.ok(Number.isInteger(row) && row >= 0 && row < atlas.rows, `${id}: hàng ngoài atlas`);
  }
});

test('atlas icon cây kỹ năng: mọi nút có icon, có hình thật, hai ô không trùng nhau', () => {
  const img = readPng(PNG);
  const cells = new Map();
  const hashes = new Map();
  for (const n of NODES) {
    const slot = atlas.positions[n.nodeId];
    assert.ok(slot, `${n.nodeId} chưa có icon trong atlas`);
    const key = slot.join(',');
    assert.ok(!cells.has(key), `${n.nodeId} dùng chung ô với ${cells.get(key)}`);
    cells.set(key, n.nodeId);
    const px = cellPixels(img, slot[0], slot[1]);
    let opaque = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 0) opaque++;
    assert.ok(opaque > atlas.cell * atlas.cell * 0.5, `${n.nodeId}: ô gần như trống`);
    const h = createHash('sha1').update(px).digest('hex');
    assert.ok(!hashes.has(h), `${n.nodeId} trùng hệt ${hashes.get(h)}`);
    hashes.set(h, n.nodeId);
  }
  const extra = Object.keys(atlas.positions).filter((id) => !S.TREE_NODES_BY_ID[id]);
  assert.deepEqual(extra, [], 'atlas có ô cho nút không còn tồn tại');
});

test('atlas icon cây kỹ năng: trong một cây, hai nút vẫn khác nhau rõ khi thu còn 32 px', () => {
  const img = readPng(PNG);
  for (const h of S.EXPEDITION_HEROES) {
    const tiles = S.EXPEDITION_SKILL_TREES[h.heroId].map((n) => [n.nodeId, inner32(cellPixels(img, ...atlas.positions[n.nodeId]))]);
    for (let i = 0; i < tiles.length; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        const a = tiles[i][1], b = tiles[j][1];
        let d = 0;
        for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - b[k]);
        d /= a.length;
        assert.ok(d > 5, `${tiles[i][0]} và ${tiles[j][0]} nhìn gần như giống nhau ở 32 px (lệch ${d.toFixed(1)})`);
      }
    }
  }
});

test('atlas icon cây kỹ năng: đã ghi vào manifest đúng mã băm, giao diện cây dùng atlas và skill-tree.css', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'manifest.json'), 'utf8'));
  for (const rel of ['ui/tree-icons.png', 'ui/tree-icons.json']) {
    const entry = manifest.files[rel];
    assert.ok(entry, `${rel} chưa có trong manifest`);
    const sha = createHash('sha256').update(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, rel))).digest('hex');
    assert.equal(entry.sha256, sha, `${rel}: manifest cũ, chạy lại tools/expedition/manifest_patch.py`);
  }
  const ui = fs.readFileSync(path.join(REPO, 'client', 'src', 'expedition', 'skill-tree-ui.tsx'), 'utf8');
  assert.match(ui, /ui\/tree-icons\.json/);
  assert.match(ui, /expeditionAssetUrl\('ui\/tree-icons\.png'\)/);
  assert.match(ui, /import '\.\/skill-tree\.css'/);
  const css = fs.readFileSync(path.join(REPO, 'client', 'src', 'expedition', 'skill-tree.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /:disabled/);
});
