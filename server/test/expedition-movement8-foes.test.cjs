// Kiểm tra dáng đi 8 hướng của quái, thú, Gác Cổng, Trùm (đợt 013, agent 11): đúng cỡ sheet, không ô rỗng,
// không điểm ảnh chạm mép ô, và các khung trong mỗi hàng khác nhau đủ rõ (con vật thật sự cử động, không đứng trượt).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');

const UNITS = path.join(ASTRAL_EXPEDITION_ROOT, 'units');
const DIRS = ['down', 'down_left', 'left', 'up_left', 'up', 'up_right', 'right', 'down_right'];
// nhóm -> [số con, cạnh ô px]
const GROUPS = { monsters: [45, 64], animals: [12, 64], gatekeepers: [20, 64], bosses: [7, 96] };
// ngưỡng tính ở ô 64 px; ô to hơn thì nhân theo diện tích
const MIN_PIXELS = 120;      // ô có hình thật, không rỗng, không chỉ còn vài mẩu
const MIN_STEP = 8;          // hai khung liền nhau phải khác nhau ít nhất chừng này điểm ảnh
const MIN_ROW = 40;          // trung bình một hàng: đủ để thấy chân bước, thân nhún
const MIN_SHEET = 50;        // trung bình cả 8 hướng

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

/** Mặt nạ một ô (1 = có điểm ảnh). */
function mask(img, cell, row, col) {
  const m = new Uint8Array(cell * cell);
  for (let y = 0; y < cell; y++) {
    for (let x = 0; x < cell; x++) {
      m[y * cell + x] = img.px[((row * cell + y) * img.width + col * cell + x) * 4 + 3] > 0 ? 1 : 0;
    }
  }
  return m;
}

const sum = (m) => m.reduce((a, v) => a + v, 0);
const xor = (a, b) => a.reduce((n, v, i) => n + (v ^ b[i]), 0);

function sheets(group) {
  return fs.readdirSync(path.join(UNITS, group)).filter((f) => f.endsWith('-movement8.png')).sort();
}

for (const [group, [count, cell]] of Object.entries(GROUPS)) {
  test(`${group}: đủ ${count} sheet movement8, mỗi sheet ${cell * 6}×${cell * 8}`, () => {
    const files = sheets(group);
    assert.equal(files.length, count, files.join(', '));
    for (const f of files) {
      const img = readPng(path.join(UNITS, group, f));
      assert.deepEqual([img.width, img.height], [cell * 6, cell * 8], f);
    }
  });

  test(`${group}: không ô rỗng, không điểm ảnh chạm mép ô`, () => {
    const area = (cell / 64) ** 2;
    for (const f of sheets(group)) {
      const img = readPng(path.join(UNITS, group, f));
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 6; c++) {
          const m = mask(img, cell, r, c);
          const where = `${f} hướng ${DIRS[r]} khung ${c + 1}`;
          assert.ok(sum(m) >= MIN_PIXELS * area, `${where}: chỉ có ${sum(m)} điểm ảnh`);
          let edge = 0;
          for (let i = 0; i < cell; i++) {
            edge += m[i] + m[(cell - 1) * cell + i] + m[i * cell] + m[i * cell + cell - 1];
          }
          assert.equal(edge, 0, `${where}: có điểm ảnh nằm sát mép ô`);
        }
      }
    }
  });

  test(`${group}: các khung trong mỗi hàng khác nhau đủ rõ (đi có hồn, không đứng trượt)`, () => {
    const area = (cell / 64) ** 2;
    for (const f of sheets(group)) {
      const img = readPng(path.join(UNITS, group, f));
      let all = 0;
      for (let r = 0; r < 8; r++) {
        const ms = [0, 1, 2, 3, 4, 5].map((c) => mask(img, cell, r, c));
        const steps = ms.map((m, i) => xor(m, ms[(i + 1) % 6]) / area);
        const mean = steps.reduce((a, v) => a + v, 0) / 6;
        all += mean / 8;
        const where = `${f} hướng ${DIRS[r]}`;
        assert.ok(Math.min(...steps) >= MIN_STEP, `${where}: có hai khung liền nhau gần như trùng (${steps.map((v) => v.toFixed(0)).join(' ')})`);
        assert.ok(mean >= MIN_ROW, `${where}: cả hàng gần như đứng yên (trung bình ${mean.toFixed(1)} px mỗi khung)`);
      }
      assert.ok(all >= MIN_SHEET, `${f}: cả sheet quá ít cử động (${all.toFixed(1)} px mỗi khung)`);
    }
  });
}
