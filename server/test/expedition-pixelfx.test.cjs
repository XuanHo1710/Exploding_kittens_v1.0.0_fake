/** Kho hiệu ứng pixelfx đã nướng: mục lục khớp ảnh, khung nằm trong ảnh, giấy phép còn nguyên, dung lượng trong trần. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = [path.resolve(__dirname, '..', '..'), path.resolve(__dirname, '..', '..', '..', '..')].find((p) => fs.existsSync(path.join(p, 'database-astral-expedition')));
const BUNDLE = path.join(ROOT, 'database-astral-expedition');
const DIR = path.join(BUNDLE, 'vfx', 'pixelfx');
const TOOL = path.join(ROOT, 'tools', 'expedition', 'pixelfx');
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const entries = Object.entries(index.fx);
const recipe = JSON.parse(fs.readFileSync(path.join(TOOL, 'recipes', 'agent1.json'), 'utf8'));

function png(file) {
  const b = fs.readFileSync(file);
  return { ok: b.readUInt32BE(0) === 0x89504e47, w: b.readUInt32BE(16), h: b.readUInt32BE(20), depth: b[24], color: b[25], bytes: b.length, b };
}
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

test('mục lục có đủ hiệu ứng và ghi công tác giả', () => {
  assert.match(index.credit, /Patch/);
  assert.match(index.credit, /Hugo Duprez/);
  assert.ok(entries.length >= 170, `mới có ${entries.length} hiệu ứng`);
  assert.ok(entries.filter(([id]) => id.startsWith('astral-world/')).length >= 30, 'thiếu hiệu ứng thế giới');
});

test('mọi hiệu ứng trong recipes/agent1.json đều đã nướng', () => {
  const missing = recipe.fx.map((x) => (typeof x === 'string' ? x : x.id)).filter((id) => !index.fx[id]);
  assert.deepEqual(missing, []);
});

test('mỗi mục có đúng một ảnh 8 bit bảng màu, kích thước khớp', () => {
  for (const [id, e] of entries) {
    const file = path.join(DIR, `${id}.png`);
    assert.ok(fs.existsSync(file), `thiếu ảnh ${id}`);
    const p = png(file);
    assert.ok(p.ok, `${id} không phải PNG`);
    assert.deepEqual([p.w, p.h], e.size, `${id} sai kích thước`);
    assert.equal(p.depth, 8, `${id} không phải 8 bit`);
    assert.equal(p.color, 3, `${id} không dùng bảng màu`);
    assert.ok(p.w <= 4096 && p.h <= 4096, `${id} cạnh quá 4096`);
  }
});

test('không có ảnh mồ côi ngoài mục lục', () => {
  const known = new Set(entries.map(([id]) => `${id}.png`));
  const extra = walk(DIR).filter((f) => f.endsWith('.png')).map((f) => path.relative(DIR, f).split(path.sep).join('/')).filter((f) => !known.has(f));
  assert.deepEqual(extra, []);
});

test('khung nằm gọn trong ảnh, mốc giờ tăng dần, neo nằm trong ô', () => {
  for (const [id, e] of entries) {
    assert.ok(e.frames > 0 && e.ms > 0, `${id} rỗng`);
    assert.ok(e.dens >= 1 && e.dens <= 4, `${id} độ mịn lạ`);
    assert.ok(e.f && e.f.length === e.frames * 6, `${id} sai số khung`);
    for (const key of ['f', 'b', 'l']) {
      const r = e[key];
      if (!r) continue;
      assert.equal(r.length, e.frames * 6, `${id}.${key} sai độ dài`);
      for (let i = 0; i < r.length; i += 6) {
        const [x, y, w, h] = r.slice(i, i + 4);
        if (!w) continue;
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= e.size[0] && y + h <= e.size[1], `${id}.${key} khung ${i / 6} ra ngoài ảnh`);
      }
    }
    if (e.t) {
      assert.equal(e.t.length, e.frames, `${id} sai số mốc giờ`);
      for (let i = 1; i < e.t.length; i++) assert.ok(e.t[i] > e.t[i - 1], `${id} mốc giờ lùi`);
      assert.ok(e.t[e.t.length - 1] < e.ms + 1, `${id} mốc cuối quá dài`);
    }
    assert.ok(['feet', 'body'].includes(e.anchor), `${id} thiếu neo`);
    assert.ok(e.origin[0] >= 0 && e.origin[0] <= e.cell[0] && e.origin[1] >= 0 && e.origin[1] <= e.cell[1], `${id} neo ra ngoài ô`);
  }
});

test('tổng dung lượng hiệu ứng không quá 60 MB', () => {
  const total = walk(DIR).reduce((s, f) => s + fs.statSync(f).size, 0);
  assert.ok(total <= 60 * 1024 * 1024, `${(total / 1048576).toFixed(1)} MB`);
});

test('giấy phép và ghi công còn nguyên, không chép phông không phải MIT', () => {
  const license = fs.readFileSync(path.join(TOOL, 'LICENSE'), 'utf8');
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 Patch/);
  const notice = fs.readFileSync(path.join(TOOL, 'NOTICE.md'), 'utf8');
  assert.match(notice, /Hugo Duprez/);
  assert.match(notice, /Hollow Crown/);
  assert.ok(!fs.existsSync(path.join(TOOL, 'gallery', 'fonts')), 'không được chép gallery/fonts');
  assert.match(fs.readFileSync(path.join(TOOL, 'src', 'core', 'sim.js'), 'utf8'), /Hugo Duprez/);
});

test('hiệu ứng mới chỉ dùng ngẫu nhiên có hạt giống', () => {
  for (const group of ['astral-world', 'astral-heroes', 'astral-bosses']) {
    const dir = path.join(TOOL, 'src', 'fx', group);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
      assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /Math\.random|Date\.now|new Date/, `${group}/${f}`);
    }
  }
});

test('manifest khớp sha256 với ảnh của nhóm gốc và nhóm thế giới', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8'));
  for (const item of recipe.fx) {
    const id = typeof item === 'string' ? item : item.id;
    const m = manifest.files[`vfx/pixelfx/${id}.png`];
    assert.ok(m, `manifest thiếu ${id}`);
    const b = fs.readFileSync(path.join(DIR, `${id}.png`));
    assert.equal(m.sha256, crypto.createHash('sha256').update(b).digest('hex'), `${id} sai sha256`);
  }
});
