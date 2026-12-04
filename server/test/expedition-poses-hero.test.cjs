// Kiểm tra sheet tư thế thứ hai của Anh Hùng (hợp đồng 012): đủ file, đúng cỡ, viền cứng, chân cùng mốc, mỗi khung một dáng.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');
const shared = require('../dist/shared/src/index.js');

const CELL = 192;
const COLS = 6;
const FOOT = 164;
const ROWS = [
  'run', 'dash', 'jump', 'air_attack', 'attack_b', 'attack_c', 'heavy', 'cast_b',
  'guard', 'parry', 'dodge_side', 'roll', 'hurt_heavy', 'get_up', 'low_hp', 'victory',
];
// hàng thở/lặp: hai khung cạnh nhau chỉ cần nhích nhẹ
const CALM = new Set(['low_hp', 'guard']);
const HEROES = path.join(ASTRAL_EXPEDITION_ROOT, 'units', 'heroes');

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

function cellOf(img, row, col) {
  const mask = new Uint8Array(CELL * CELL);
  const rgb = new Uint32Array(CELL * CELL);
  let top = CELL, bottom = -1, left = CELL, right = -1, count = 0;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const i = ((row * CELL + y) * img.width + col * CELL + x) * 4;
      if (!img.px[i + 3]) continue;
      mask[y * CELL + x] = 1;
      rgb[y * CELL + x] = (img.px[i] << 16) | (img.px[i + 1] << 8) | img.px[i + 2];
      count++;
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      left = Math.min(left, x); right = Math.max(right, x);
    }
  }
  return { mask, rgb, top, bottom, left, right, count };
}

/** Tỉ lệ điểm ảnh khác nhau giữa hai ô (0 = giống hệt). */
function difference(a, b) {
  let diff = 0, all = 0;
  for (let i = 0; i < a.mask.length; i++) {
    if (!a.mask[i] && !b.mask[i]) continue;
    all++;
    if (a.mask[i] !== b.mask[i] || a.rgb[i] !== b.rgb[i]) diff++;
  }
  return all ? diff / all : 0;
}

const colours = (img) => {
  const set = new Set();
  for (let i = 0; i < img.px.length; i += 4) if (img.px[i + 3]) set.add((img.px[i] << 16) | (img.px[i + 1] << 8) | img.px[i + 2]);
  return set;
};

// Anh Hùng cùng mọi trang phục đang có sheet trận
const LIST = [
  ...shared.EXPEDITION_HEROES.map((h) => h.heroId),
  ...fs.readdirSync(path.join(HEROES, 'variants')).filter((f) => f.endsWith('-battle.png')).sort().map((f) => `variants/${f.replace('-battle.png', '')}`),
];
const cache = new Map();
function load(id) {
  if (!cache.has(id)) {
    const img = readPng(path.join(HEROES, `${id}-battle2.png`));
    const old = readPng(path.join(HEROES, `${id}-battle.png`));
    const grid = (pic, rows) => Array.from({ length: rows }, (_, r) => Array.from({ length: COLS }, (_c, c) => cellOf(pic, r, c)));
    cache.set(id, { img, old, rows: grid(img, ROWS.length), oldRows: grid(old, 6) });
  }
  return cache.get(id);
}

test('đủ sheet tư thế cho 13 Anh Hùng và mọi trang phục, đúng cỡ, có trong manifest, tổng không quá 20 MB', () => {
  assert.equal(shared.EXPEDITION_HEROES.length, 13);
  assert.equal(LIST.length, 16);
  const manifest = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'manifest.json'), 'utf8')).files;
  let total = 0;
  for (const id of LIST) {
    const rel = `units/heroes/${id}-battle2.png`;
    const file = path.join(ASTRAL_EXPEDITION_ROOT, rel);
    assert.ok(fs.existsSync(file), `thiếu ${rel}`);
    const { img } = load(id);
    assert.deepEqual([img.width, img.height], [CELL * COLS, CELL * ROWS.length], rel);
    const data = fs.readFileSync(file);
    total += data.length;
    assert.deepEqual([manifest[rel]?.width, manifest[rel]?.height], [img.width, img.height], `manifest ${rel}`);
    assert.equal(manifest[rel].sha256, createHash('sha256').update(data).digest('hex'), `manifest ${rel}`);
  }
  assert.ok(total <= 20 * 1024 * 1024, `tổng ${total} byte`);
});

test('thứ tự hàng khớp hợp đồng POSE_ROWS_HERO của client', () => {
  const source = fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, '..', 'client', 'src', 'expedition', 'battle-contracts.ts'), 'utf8');
  const block = /POSE_ROWS_HERO = \[([^\]]+)\]/.exec(source);
  assert.ok(block, 'không thấy POSE_ROWS_HERO');
  assert.deepEqual([...block[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]), ROWS);
});

test('viền cứng và chỉ dùng màu có sẵn trong sheet cũ', () => {
  for (const id of LIST) {
    const { img, old } = load(id);
    for (let i = 3; i < img.px.length; i += 4) if (img.px[i] !== 0 && img.px[i] !== 255) assert.fail(`${id} có alpha ${img.px[i]}`);
    const had = colours(old);
    for (const c of colours(img)) assert.ok(had.has(c), `${id}: màu lạ #${c.toString(16).padStart(6, '0')}`);
  }
});

test('không ô trống, không ô cụt, không tràn mép trên và mép dưới', () => {
  for (const id of LIST) {
    const { rows } = load(id);
    for (const [r, row] of rows.entries()) {
      for (const [c, cell] of row.entries()) {
        const where = `${id} ${ROWS[r]}${c}`;
        assert.ok(cell.count > 500, `${where} chỉ có ${cell.count} điểm`);
        assert.ok(cell.top >= 1, `${where} chạm mép trên`);
        assert.ok(cell.bottom <= FOOT, `${where} thấp hơn mốc chân (${cell.bottom})`);
      }
    }
  }
});

test('điểm thấp nhất của mọi khung nằm đúng mốc chân', () => {
  for (const id of LIST) {
    const { rows } = load(id);
    for (const [r, row] of rows.entries()) {
      assert.ok(row.every((cell) => cell.bottom === FOOT), `${id} ${ROWS[r]}: ${row.map((cell) => cell.bottom)}`);
    }
  }
});

test('hai khung cạnh nhau khác nhau đủ mức', () => {
  for (const id of LIST) {
    const { rows } = load(id);
    for (const [r, row] of rows.entries()) {
      for (let c = 1; c < COLS; c++) {
        const d = difference(row[c - 1], row[c]);
        assert.ok(d >= (CALM.has(ROWS[r]) ? 0.1 : 0.25), `${id} ${ROWS[r]}${c - 1}-${c}: ${d.toFixed(3)}`);
      }
    }
  }
});

test('mỗi khung khác mọi khung của sheet cũ, và hai khung bất kỳ trong sheet không trùng nhau', () => {
  for (const id of LIST) {
    const { rows, oldRows } = load(id);
    const before = oldRows.flat();
    const seen = new Map();
    for (const [r, row] of rows.entries()) {
      for (const [c, cell] of row.entries()) {
        const where = `${ROWS[r]}${c}`;
        const near = Math.min(...before.map((o) => difference(o, cell)));
        assert.ok(near >= 0.08, `${id} ${where} gần y nguyên khung cũ (${near.toFixed(3)})`);
        const key = createHash('sha256').update(cell.mask).update(Buffer.from(cell.rgb.buffer)).digest('hex');
        assert.ok(!seen.has(key), `${id}: ${where} trùng ${seen.get(key)}`);
        seen.set(key, where);
      }
    }
  }
});

test('chiều cao không nhảy: chạy và thủ giữ đầu trong một khoảng hẹp', () => {
  for (const id of LIST) {
    const { rows } = load(id);
    for (const name of ['run', 'guard', 'low_hp']) {
      const row = rows[ROWS.indexOf(name)];
      // hàng trên cùng có ít nhất 8 điểm liền nhau: đầu hoặc mũ, không phải mũi vũ khí
      const heads = row.map((cell) => {
        for (let y = 0; y < CELL; y++) {
          let run = 0;
          for (let x = 0; x < CELL; x++) {
            run = cell.mask[y * CELL + x] ? run + 1 : 0;
            if (run >= 8) return y;
          }
        }
        return CELL;
      });
      for (let c = 1; c < COLS; c++) {
        assert.ok(Math.abs(heads[c] - heads[c - 1]) <= 24, `${id} ${name}: đầu ở ${heads}`);
      }
    }
  }
});

test('13 người có dáng khác nhau: cùng hàng cùng khung không ai trùng bóng ai', () => {
  const ids = shared.EXPEDITION_HEROES.map((h) => h.heroId);
  for (const name of ['dash', 'attack_b', 'heavy', 'dodge_side', 'victory']) {
    const r = ROWS.indexOf(name);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        let worst = 0;
        for (let c = 0; c < COLS; c++) {
          const a = load(ids[i]).rows[r][c], b = load(ids[j]).rows[r][c];
          let diff = 0, all = 0;
          for (let k = 0; k < a.mask.length; k++) {
            if (!a.mask[k] && !b.mask[k]) continue;
            all++;
            if (a.mask[k] !== b.mask[k]) diff++;
          }
          worst = Math.max(worst, diff / all);
        }
        assert.ok(worst >= 0.3, `${ids[i]} và ${ids[j]} quá giống nhau ở ${name} (${worst.toFixed(3)})`);
      }
    }
  }
});
