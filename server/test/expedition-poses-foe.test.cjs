// Kiểm tra sheet tư thế thứ hai của Trùm, Gác Cổng, quái, thú (hợp đồng 012): đủ file, đúng cỡ, viền cứng, không ô trống, mỗi khung một dáng.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');

const COLS = 6;
const UNITS = path.join(ASTRAL_EXPEDITION_ROOT, 'units');
const CONTRACT = path.join(ASTRAL_EXPEDITION_ROOT, '..', 'client', 'src', 'expedition', 'battle-contracts.ts');
const COUNT = { bosses: 7, gatekeepers: 20, monsters: 45, animals: 12 };
const MIN_FRAME = 0.1; // hai khung cạnh trong một hàng khác nhau ít nhất 10%
const MIN_ROW = 0.25; // hai hàng cạnh nhau khác nhau ít nhất 25%

/** Tên hàng lấy thẳng từ hợp đồng để vẽ và đọc không lệch nhau. */
function contractRows(name) {
  const text = fs.readFileSync(CONTRACT, 'utf8');
  const m = new RegExp(`${name}\\s*(?::[^=]*)?=\\s*\\[([^\\]]*)\\]`).exec(text);
  assert.ok(m, `không thấy ${name}`);
  return [...m[1].matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]);
}
const ROWS = { boss: contractRows('POSE_ROWS_BOSS'), foe: contractRows('POSE_ROWS_FOE') };

/** Đọc PNG 8 bit, RGBA hoặc bảng màu (tRNS), ra RGBA. */
function readPng(file) {
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const depth = buf[24];
  const type = buf[25];
  assert.ok(type === 3 || (type === 6 && depth === 8), `${file}: kiểu PNG ${type}/${depth}`);
  const parts = [];
  let plte = Buffer.alloc(0), trns = Buffer.alloc(0);
  for (let at = 8; at < buf.length; ) {
    const size = buf.readUInt32BE(at);
    const name = buf.toString('latin1', at + 4, at + 8);
    const body = buf.subarray(at + 8, at + 8 + size);
    if (name === 'IDAT') parts.push(body);
    else if (name === 'PLTE') plte = body;
    else if (name === 'tRNS') trns = body;
    at += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const bpp = type === 6 ? 4 : 1;
  const stride = type === 6 ? width * 4 : Math.ceil((width * depth) / 8);
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const kind = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[y * stride + i - bpp] : 0;
      const b = y ? px[(y - 1) * stride + i] : 0;
      const c = y && i >= bpp ? px[(y - 1) * stride + i - bpp] : 0;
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
  if (type === 6) return { width, height, px, depth, type };
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const bit = x * depth;
      const k = (px[y * stride + (bit >> 3)] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
      const to = (y * width + x) * 4;
      plte.copy(out, to, k * 3, k * 3 + 3);
      out[to + 3] = k < trns.length ? trns[k] : 255;
    }
  }
  return { width, height, px: out, depth, type };
}

const LIST = Object.keys(COUNT).flatMap((kind) =>
  fs.readdirSync(path.join(UNITS, kind)).filter((f) => f.endsWith('-battle.png')).sort().map((f) => {
    const boss = kind === 'bosses';
    return { kind, id: f.replace('-battle.png', ''), cell: boss ? 256 : 192, rows: boss ? ROWS.boss : ROWS.foe, oldRows: boss ? 6 : 4 };
  }));

/** Một ô: màu từng điểm (0 = trong suốt), hộp bao, số điểm, vân tay. */
function cellOf(img, n, row, col) {
  const px = new Uint32Array(n * n);
  let top = n, bottom = -1, count = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = ((row * n + y) * img.width + col * n + x) * 4;
      if (!img.px[i + 3]) continue;
      px[y * n + x] = ((img.px[i] << 16) | (img.px[i + 1] << 8) | img.px[i + 2]) + 1;
      count++;
      if (y < top) top = y;
      bottom = y;
    }
  }
  return { px, top, bottom, count, hash: createHash('md5').update(Buffer.from(px.buffer)).digest('hex') };
}

function difference(a, b) {
  let diff = 0, all = 0;
  for (let i = 0; i < a.px.length; i++) {
    if (!a.px[i] && !b.px[i]) continue;
    all++;
    if (a.px[i] !== b.px[i]) diff++;
  }
  return all ? diff / all : 0;
}

const mid = (v) => [...v].sort((p, q) => p - q)[v.length >> 1];

test('đủ sheet tư thế cho 7 Trùm, 20 Gác Cổng, 45 quái, 12 thú; đúng trong manifest; tổng không quá 20 MB', () => {
  assert.equal(ROWS.boss.length, 20);
  assert.equal(ROWS.foe.length, 8);
  const manifest = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'manifest.json'), 'utf8')).files;
  let total = 0;
  for (const [kind, n] of Object.entries(COUNT)) assert.equal(LIST.filter((u) => u.kind === kind).length, n, kind);
  for (const u of LIST) {
    const rel = `units/${u.kind}/${u.id}-battle2.png`;
    const file = path.join(ASTRAL_EXPEDITION_ROOT, rel);
    assert.ok(fs.existsSync(file), `thiếu ${rel}`);
    const data = fs.readFileSync(file);
    total += data.length;
    const e = manifest[rel];
    assert.ok(e, `${rel} chưa có trong manifest`);
    assert.equal(e.sha256, createHash('sha256').update(data).digest('hex'), rel);
    assert.equal(e.bytes, data.length, rel);
    assert.deepEqual([e.width, e.height], [u.cell * COLS, u.cell * u.rows.length], rel);
  }
  assert.ok(total <= 20 * 1024 * 1024, `tổng ${(total / 1048576).toFixed(2)} MB`);
});

for (const u of LIST) {
  test(`${u.kind}/${u.id}: cỡ, viền cứng, không ô trống, mỗi khung một dáng, không chép khung cũ`, () => {
    const rel = `${u.kind}/${u.id}`;
    const img = readPng(path.join(UNITS, u.kind, `${u.id}-battle2.png`));
    const old = readPng(path.join(UNITS, u.kind, `${u.id}-battle.png`));
    assert.deepEqual([img.width, img.height], [u.cell * COLS, u.cell * u.rows.length], rel);
    for (let i = 3; i < img.px.length; i += 4) if (img.px[i] !== 0 && img.px[i] !== 255) assert.fail(`${rel}: viền mờ alpha ${img.px[i]}`);

    const grid = u.rows.map((_, r) => Array.from({ length: COLS }, (_c, c) => cellOf(img, u.cell, r, c)));
    const oldGrid = Array.from({ length: u.oldRows }, (_, r) => Array.from({ length: COLS }, (_c, c) => cellOf(old, u.cell, r, c)));
    const oldHash = new Set(oldGrid.flat().map((c) => c.hash));
    const seen = new Map();
    grid.forEach((row, r) => row.forEach((cell, c) => {
      const at = `${rel} ${u.rows[r]}${c}`;
      assert.ok(cell.count > u.cell * u.cell * 0.01, `${at}: ô trống`);
      assert.ok(!oldHash.has(cell.hash), `${at}: chép nguyên khung cũ`);
      assert.ok(!seen.has(cell.hash), `${at}: trùng ${seen.get(cell.hash)}`);
      seen.set(cell.hash, at);
      if (c < COLS - 1) assert.ok(difference(cell, row[c + 1]) >= MIN_FRAME, `${at}: quá giống khung sau`);
    }));
    for (let r = 1; r < grid.length; r++) {
      const d = grid[r].reduce((s, cell, c) => s + difference(cell, grid[r - 1][c]), 0) / COLS;
      assert.ok(d >= MIN_ROW, `${rel}: hàng ${u.rows[r - 1]} và ${u.rows[r]} quá giống (${d.toFixed(2)})`);
    }
    // chân cùng mốc với sheet cũ ở hai dáng đứng; dáng khiêu khích có con chồm lên, chỉ còn chân sau chạm đất (cao hơn chân trước trên hình)
    const base = mid(oldGrid[0].map((c) => c.bottom));
    for (const [name, room] of [['guard', 12], ['taunt', 18]]) {
      const r = u.rows.indexOf(name);
      if (r < 0) continue;
      const foot = mid(grid[r].map((c) => c.bottom));
      assert.ok(Math.abs(foot - base) <= room, `${rel}: hàng ${name} chân ở ${foot}, sheet cũ ${base}`);
    }
  });
}

test('mọi Trùm: nổi giận và hai hàng lột xác khác hẳn dáng thường', () => {
  for (const u of LIST.filter((x) => x.kind === 'bosses')) {
    const img = readPng(path.join(UNITS, u.kind, `${u.id}-battle2.png`));
    const row = (name) => Array.from({ length: COLS }, (_c, c) => cellOf(img, u.cell, u.rows.indexOf(name), c));
    const calm = row(u.rows[0]);
    for (const name of u.rows.filter((n) => n === 'enraged' || n.startsWith('transform'))) {
      const d = row(name).reduce((s, cell, c) => s + difference(cell, calm[c]), 0) / COLS;
      assert.ok(d >= 0.5, `${u.id}: ${name} còn giống dáng thường (${d.toFixed(2)})`);
    }
  }
});
