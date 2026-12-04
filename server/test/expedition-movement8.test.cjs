// Kiểm tra sheet đi lại 8 hướng (hợp đồng 011, mục 4.1): đủ file, đúng cỡ, chân đúng mốc, 8 hướng khác nhau thật.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

const { ASTRAL_EXPEDITION_ROOT } = require('../dist/server/src/app.module.js');
const shared = require('../dist/shared/src/index.js');

const UNITS = path.join(ASTRAL_EXPEDITION_ROOT, 'units');
const DIRS = ['down', 'down_left', 'left', 'up_left', 'up', 'up_right', 'right', 'down_right'];
const NPCS = ['elder', 'smith', 'herbalist', 'hunter', 'cook', 'scholar', 'child', 'merchant', 'soldier', 'fisher', 'nomad', 'lamplighter', 'granny', 'matron'];
const STATES = ['idle', 'walk', 'run'];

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

/** Một ô: mặt nạ, hàng trên cùng, hàng dưới cùng, số điểm ảnh. */
function cellOf(img, cell, row, col) {
  const mask = new Uint8Array(cell * cell);
  const rgb = new Uint32Array(cell * cell);
  let top = cell, bottom = -1, count = 0;
  const wide = [];
  for (let y = 0; y < cell; y++) {
    let n = 0;
    for (let x = 0; x < cell; x++) {
      const i = ((row * cell + y) * img.width + col * cell + x) * 4;
      if (!img.px[i + 3]) continue;
      mask[y * cell + x] = 1;
      rgb[y * cell + x] = (img.px[i] << 16) | (img.px[i + 1] << 8) | img.px[i + 2];
      n++;
    }
    wide.push(n);
    count += n;
    if (n) { top = Math.min(top, y); bottom = y; }
  }
  // đỉnh thân: hàng đầu tiên đủ rộng, để mũi giáo hay cần câu không tính vào chiều cao người
  let head = wide.findIndex((n, y) => n >= 7 && (wide[y + 1] ?? 0) >= 7);
  if (head < 0) head = top;
  return { mask, rgb, top, bottom, head, count };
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

/** Như trên, nhưng chỉ tính điểm ảnh khác hẳn màu (hoặc một bên trống). */
function clearDifference(a, b) {
  let diff = 0, all = 0;
  for (let i = 0; i < a.mask.length; i++) {
    if (!a.mask[i] && !b.mask[i]) continue;
    all++;
    const gap = [16, 8, 0].reduce((sum, s) => sum + Math.abs(((a.rgb[i] >> s) & 255) - ((b.rgb[i] >> s) & 255)), 0);
    if (a.mask[i] !== b.mask[i] || gap > 60) diff++;
  }
  return all ? diff / all : 0;
}

const median = (list) => [...list].sort((x, y) => x - y)[list.length >> 1];
const ids = (dir) => fs.readdirSync(path.join(UNITS, dir)).filter((f) => f.endsWith('-movement.png')).map((f) => f.replace('-movement.png', '')).sort();

function expected() {
  const list = [];
  const push = (dir, id, kind) => list.push({ rel: `units/${dir}/${id}-movement8.png`, dir, id, ...kind });
  const human = { cell: 64, rows: 24, foot: 57, human: true };
  const beast = { cell: 64, rows: 8, foot: 57 };
  for (const hero of shared.EXPEDITION_HEROES) push('heroes', hero.heroId, human);
  for (const id of ids('heroes/variants')) push('heroes/variants', id, human);
  for (const id of NPCS) push('npcs', id, human);
  for (const dir of ['gatekeepers', 'animals']) for (const id of ids(dir)) push(dir, id, beast);
  for (const id of ids('monsters')) push('monsters', id, { ...beast, floats: true });
  for (const boss of shared.EXPEDITION_BOSSES) push('bosses', boss.spriteKey, { cell: 96, rows: 8, foot: 86 });
  return list;
}

const LIST = expected();
const sheets = new Map();
function load(u) {
  if (!sheets.has(u.rel)) {
    const img = readPng(path.join(ASTRAL_EXPEDITION_ROOT, u.rel));
    const rows = [];
    if (img.width === u.cell * 6 && img.height === u.cell * u.rows) {
      for (let r = 0; r < u.rows; r++) rows.push(Array.from({ length: 6 }, (_, c) => cellOf(img, u.cell, r, c)));
    }
    sheets.set(u.rel, { img, rows });
  }
  return sheets.get(u.rel);
}

test('đủ sheet 8 hướng cho mọi đơn vị, đúng kích thước và đúng trong manifest', () => {
  assert.deepEqual([...shared.DIRECTIONS_8], DIRS);
  const manifest = JSON.parse(fs.readFileSync(path.join(ASTRAL_EXPEDITION_ROOT, 'manifest.json'), 'utf8')).files;
  const count = (dir) => LIST.filter((u) => u.dir === dir).length;
  assert.deepEqual(
    ['heroes', 'heroes/variants', 'npcs', 'gatekeepers', 'monsters', 'animals', 'bosses'].map(count),
    [13, 3, 14, 20, 45, 12, 7],
  );
  for (const u of LIST) {
    const file = path.join(ASTRAL_EXPEDITION_ROOT, u.rel);
    assert.ok(fs.existsSync(file), `thiếu ${u.rel}`);
    const { img } = load(u);
    assert.deepEqual([img.width, img.height], [u.cell * 6, u.cell * u.rows], u.rel);
    assert.deepEqual([manifest[u.rel]?.width, manifest[u.rel]?.height], [img.width, img.height], `manifest ${u.rel}`);
    assert.equal(manifest[u.rel].sha256, createHash('sha256').update(fs.readFileSync(file)).digest('hex'), `manifest ${u.rel}`);
  }
});

test('mọi NPC trong cốt truyện trỏ tới sheet có thật', () => {
  for (const key of shared.NPC_SHEETS) assert.ok(NPCS.includes(key), `chưa có sheet cho ${key}`);
  assert.ok(shared.EXPEDITION_NPCS.length > 0);
  for (const npc of shared.EXPEDITION_NPCS) assert.ok(fs.existsSync(path.join(ASTRAL_EXPEDITION_ROOT, npc.sheet)), `${npc.npcId}: ${npc.sheet}`);
});

test('viền cứng, không còn nền hồng', () => {
  for (const u of LIST) {
    const { img } = load(u);
    let pink = 0;
    for (let i = 0; i < img.px.length; i += 4) {
      const [r, g, b, a] = [img.px[i], img.px[i + 1], img.px[i + 2], img.px[i + 3]];
      if (a !== 0 && a !== 255) assert.fail(`${u.rel} có alpha ${a}`);
      // nền gốc là #FF00FF: đỏ và lam đều rất cao, gần như không có lục
      if (a && r > 200 && b > 200 && g < 70) pink++;
    }
    assert.equal(pink, 0, `${u.rel} còn ${pink} điểm hồng`);
  }
});

test('chân chạm cùng một mốc trong mọi ô', () => {
  for (const u of LIST) {
    const { rows } = load(u);
    rows.forEach((row, r) => {
      const lows = row.map((c) => c.bottom);
      const where = `${u.rel} hàng ${r}: ${lows}`;
      // quái bay và lơ lửng nhấp nhô, nhưng ô thấp nhất của mỗi hướng vẫn phải ở đúng mốc
      if (u.floats) assert.equal(Math.max(...lows), u.foot, where);
      else if (u.human && r >= 16) {
        // chạy: khung bay cả hai chân rời đất (nhấc tối đa 3 px), khung tiếp đất vẫn đúng mốc
        assert.equal(Math.max(...lows), u.foot, where);
        assert.ok(lows.every((y) => y >= u.foot - 3), where);
        assert.ok(lows.some((y) => y < u.foot), `${where}: chạy phải có khung bay`);
      } else assert.ok(lows.every((y) => y === u.foot), where);
    });
  }
});

test('không có ô trống hay ô bị cụt', () => {
  for (const u of LIST) {
    const { rows } = load(u);
    for (const [r, row] of rows.entries()) {
      const mid = median(row.map((c) => c.count));
      for (const [c, cell] of row.entries()) {
        assert.ok(cell.count > 120, `${u.rel} ô ${r}/${c} chỉ có ${cell.count} điểm`);
        assert.ok(cell.count > mid * 0.6 && cell.count < mid * 1.6, `${u.rel} ô ${r}/${c}: ${cell.count} so với ${mid}`);
      }
    }
  }
});

test('chiều cao người không nhảy giữa các hướng và giữa đứng, đi, chạy', () => {
  for (const u of LIST.filter((x) => x.human)) {
    const { rows } = load(u);
    const tall = (r) => u.foot + 1 - median(rows[r].map((c) => c.head));
    for (let s = 0; s < 3; s++) {
      const line = DIRS.map((_, d) => tall(s * 8 + d));
      assert.ok(Math.max(...line) - Math.min(...line) <= 5, `${u.rel} ${STATES[s]} theo hướng: ${line}`);
    }
    rows.forEach((row, r) => {
      const mid = median(row.map((c) => c.head));
      const limit = r < 8 ? 2 : 6; // đứng gần như không nhúc nhích; đi và chạy được nhún
      row.forEach((c, f) => assert.ok(Math.abs(c.head - mid) <= limit, `${u.rel} ô ${r}/${f}: đỉnh đầu ${c.head}, cả hàng ${mid}`));
    });
    for (let d = 0; d < 8; d++) {
      const [idle, walk, run] = [tall(d), tall(8 + d), tall(16 + d)];
      assert.ok(Math.abs(idle - walk) <= 3, `${u.rel} ${DIRS[d]} đứng ${idle}, đi ${walk}`);
      assert.ok(Math.abs(walk - run) <= 6, `${u.rel} ${DIRS[d]} đi ${walk}, chạy ${run}`);
    }
  }
});

test('trẻ con thấp hơn người lớn rõ rệt', () => {
  const tall = (id) => {
    const u = LIST.find((x) => x.dir === 'npcs' && x.id === id);
    return u.foot + 1 - median(load(u).rows[0].map((c) => c.head));
  };
  for (const id of NPCS.filter((x) => x !== 'child')) assert.ok(tall(id) - tall('child') >= 6, `${id} ${tall(id)} / child ${tall('child')}`);
  // bà cụ thấp hơn người lớn, nhưng vẫn cao hơn trẻ con
  assert.ok(tall('matron') > tall('granny'), `matron ${tall('matron')} / granny ${tall('granny')}`);
});

test('tám hướng khác nhau thật, không phải chép lại', () => {
  for (const u of LIST) {
    const { rows } = load(u);
    for (let s = 0; s < u.rows / 8; s++) {
      for (let a = 0; a < 8; a++) {
        for (let b = a + 1; b < 8; b++) {
          const d = median(Array.from({ length: 6 }, (_, f) => difference(rows[s * 8 + a][f], rows[s * 8 + b][f])));
          assert.ok(d > 0.15, `${u.rel} nhóm ${s}: ${DIRS[a]} và ${DIRS[b]} chỉ khác ${(d * 100).toFixed(0)}%`);
        }
      }
    }
  }
});

test('trùm: chéo lên trái, lên thẳng, chéo lên phải khác nhau rõ ở từng khung', () => {
  for (const u of LIST.filter((x) => x.rel.includes('bosses'))) {
    const { rows } = load(u);
    for (const [a, b] of [[3, 4], [4, 5], [3, 5]]) {
      for (let f = 0; f < 6; f++) {
        const d = clearDifference(rows[a][f], rows[b][f]);
        assert.ok(d > 0.4, `${u.rel} khung ${f}: ${DIRS[a]} và ${DIRS[b]} chỉ khác ${(d * 100).toFixed(0)}%`);
      }
    }
  }
});

test('có chuyển động: khung đi khác nhau, chạy khác đi', () => {
  for (const u of LIST) {
    const { rows } = load(u);
    const first = u.rows === 24 ? 8 : 0;
    for (let d = 0; d < 8; d++) {
      const row = rows[first + d];
      const move = Math.max(...row.slice(1).map((c) => difference(row[0], c)));
      assert.ok(move > 0.05, `${u.rel} ${DIRS[d]} gần như đứng yên khi đi (${move.toFixed(3)})`);
      if (!u.human) continue;
      const gap = median(rows[16 + d].map((c, f) => Math.min(...row.map((w) => difference(c, w)))));
      assert.ok(gap > 0.12, `${u.rel} ${DIRS[d]} chạy giống đi (${gap.toFixed(3)})`);
    }
  }
});

/** Cột có đoạn liền rộng >= 3 px (bàn chân; mũi kiếm, gậy chạm đất thì hẹp hơn) ở các hàng y0..y1 của ô. */
function feetColumns(cells, y0, y1) {
  const on = new Uint8Array(64);
  for (const c of cells) {
    for (let y = y0(c); y <= y1(c); y++) {
      for (let x = 0; x < 64;) {
        if (!c.mask[y * 64 + x]) { x++; continue; }
        let e = x;
        while (e + 1 < 64 && c.mask[y * 64 + e + 1]) e++;
        if (e - x + 1 >= 3) on.fill(1, x, e + 1);
        x = e + 1;
      }
    }
  }
  return [...on.keys()].filter((x) => on[x]);
}

test('đi, chạy nhìn trước và sau: hai chân nhấc lên hạ xuống luân phiên, chênh ít nhất 3 px', () => {
  // hàng thấp nhất có đoạn liền rộng >= 3 px trong khoảng cột [a, b): gậy chống, mũi giáo (hẹp hơn) không tính là chân
  const lowest = (c, a, b) => {
    for (let y = 63; y >= 0; y--) {
      let run = 0;
      for (let x = a; x < b; x++) {
        run = c.mask[y * 64 + x] ? run + 1 : 0;
        if (run >= 3) return y;
      }
    }
    return -1;
  };
  for (const u of LIST.filter((x) => x.human)) {
    const { rows } = load(u);
    for (const r of [8, 12, 16, 20]) {
      const row = rows[r];
      // khung 0 và 3 là lúc chạm đất: lấy bề ngang hai bàn chân, chia đôi thành chân trái, chân phải màn hình
      const xs = feetColumns([row[0], row[3]], (c) => c.bottom - 2, (c) => c.bottom);
      const [a, b] = [xs[0], xs[xs.length - 1] + 1];
      const mid = (a + b) >> 1;
      const gap = row.map((c) => lowest(c, a, mid) - lowest(c, mid, b));
      assert.ok(Math.max(...gap) >= 3 && Math.min(...gap) <= -3, `${u.rel} hàng ${r}: chân trái thấp hơn chân phải ${gap}`);
    }
  }
});

test('chạy nhìn trước và sau: người cúi, đầu thấp hơn lúc đứng và lúc đi', () => {
  // đỉnh đầu = hai hàng liền nhau có một đoạn liền rộng >= 7 px (cần câu, cây gậy, chiếc đèn đầu gậy hẹp hơn, không tính)
  const head = (c) => {
    const wide = (y) => {
      let run = 0;
      for (let x = 0; x < 64; x++) {
        run = c.mask[y * 64 + x] ? run + 1 : 0;
        if (run >= 7) return true;
      }
      return false;
    };
    for (let y = 0; y < 63; y++) if (wide(y) && wide(y + 1)) return y;
    return c.top;
  };
  for (const u of LIST.filter((x) => x.human)) {
    const { rows } = load(u);
    for (const [idle, walk, run] of [[0, 8, 16], [4, 12, 20]]) {
      const [h0, h1, h2] = [idle, walk, run].map((r) => median(rows[r].map(head)));
      assert.ok(h2 - h0 >= 2, `${u.rel} hàng ${run}: chạy chỉ cúi ${h2 - h0} px so với đứng`);
      assert.ok(h2 - h1 >= 1.5, `${u.rel} hàng ${run}: chạy chỉ cúi hơn đi ${h2 - h1} px`);
    }
  }
});

test('đi, chạy nhìn ngang và chéo: đầu đứng yên một chỗ giữa 6 khung, không rung qua lại', () => {
  for (const u of LIST.filter((x) => x.human)) {
    const { rows } = load(u);
    for (const s of [1, 2]) {
      for (const d of [1, 2, 3, 5, 6, 7]) {
        // tâm đầu = trung vị cột của 8 hàng đầu (khiên, vũ khí ló cạnh đầu không kéo lệch như trung bình)
        const xs = rows[s * 8 + d].map((c) => {
          const v = [];
          for (let y = c.head; y < c.head + 8; y++) for (let x = 0; x < 64; x++) if (c.mask[y * 64 + x]) v.push(x);
          v.sort((p, q) => p - q);
          return (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;
        });
        const spread = Math.max(...xs) - Math.min(...xs);
        assert.ok(spread <= 1, `${u.rel} ${STATES[s]} ${DIRS[d]}: tâm đầu xê dịch ${spread.toFixed(2)} px (${xs.map((x) => x.toFixed(1))})`);
      }
    }
  }
});

test('dân làng không phải Anh Hùng tô lại màu: dáng khác hẳn', () => {
  const heroes = LIST.filter((u) => u.dir.startsWith('heroes'));
  for (const npc of LIST.filter((u) => u.dir === 'npcs')) {
    for (const hero of heroes) {
      const gap = median([0, 2, 4].map((d) => {
        const a = load(npc).rows[d][0], b = load(hero).rows[d][0];
        let diff = 0, all = 0;
        for (let i = 0; i < a.mask.length; i++) if (a.mask[i] || b.mask[i]) { all++; if (a.mask[i] !== b.mask[i]) diff++; }
        return diff / all;
      }));
      assert.ok(gap > 0.12, `${npc.id} trùng dáng ${hero.id} (${(gap * 100).toFixed(0)}% khác)`);
    }
  }
});

// ------------------------------------------------------------------ cảm giác điều khiển (mã client, gộp bằng esbuild, không mở trình duyệt)

const client = (() => {
  let root = __dirname;
  while (!fs.existsSync(path.join(root, 'client/src/expedition')) && root !== path.dirname(root)) root = path.dirname(root);
  const esbuild = require(path.join(root, 'client/node_modules/esbuild'));
  const ctx = new Proxy({}, { get: (_, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  globalThis.Image ??= class { set src(_) { queueMicrotask(() => this.onerror?.()); } };
  const contents = [
    "export * as motion from './overworld-motion';",
    "export * as sprites from './overworld-sprites';",
    "export * as core from './overworld-core';",
  ].join('\n');
  const { outputFiles } = esbuild.buildSync({
    stdin: { contents, resolveDir: path.join(root, 'client/src/expedition'), loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', loader: { '.css': 'empty' }, jsx: 'automatic',
    nodePaths: [path.join(root, 'client/node_modules')], define: { 'import.meta.env': '{"DEV":false}' },
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
})();
const { motion: M, sprites: SP, core: CORE } = client;

const FRAME = 1 / 60;
let serial = 0;
function field() {
  const width = 60, height = 60, data = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(x === 0 || y === 0 || x === width - 1 || y === height - 1 ? 4 : 1);
  const tmj = { width, height, tilewidth: 32, tileheight: 32, layers: [{ name: 'ground', type: 'tilelayer', width, height, data }] };
  const realm = {
    mapId: `m8-${++serial}`, order: 1, nameVi: 'Thử', subtitleVi: '', theme: 'meadow', ambientDescVi: '', width, height,
    spawn: { x: 5, y: 5 }, bossAltar: { x: 57, y: 57, bossId: 'sylvan_warden' }, restAnchors: [], chests: [], gatekeeperIds: [],
  };
  const profile = {
    playerId: `m8p${serial}`, activeParty: ['gustave_blade', 'celine_prism', 'lyra_frostbow', 'bastian_aegis'], clearedGatekeepers: [], clearedBosses: [],
    openedChests: [], unlockedMaps: ['01-dawn-meadow'], currentMapId: '01-dawn-meadow', lastRestAnchorId: '', heroes: {},
  };
  const rt = { px: 30, py: 30, dir: 0, moving: false, immunityUntilMs: 0, promptHint: null };
  const w = { rt, now: 1000, sim: () => CORE.simOf(rt) };
  w.step = (dx, dy, sprint = false) => {
    w.now += FRAME * 1000;
    M.stepOverworldPhysics({ rt, inputDx: dx, inputDy: dy, sprint, dtSec: FRAME, nowMs: w.now, tmj, realm, profile });
  };
  w.run = (sec, dx, dy, sprint = false, each = () => {}) => { for (let t = 0; t < sec - 1e-9; t += FRAME) { w.step(dx, dy, sprint); each(); } };
  return w;
}

test('quay hướng: mỗi nấc 45°, quay ngược thì vòng qua phía mặt nhìn ra màn hình', () => {
  const path8 = (from, to) => { const out = []; let d = from; for (let i = 0; i < 8 && d !== to; i++) { d = M.turnStep(d, to); out.push(d); } return out; };
  assert.deepEqual(path8(2, 6), [1, 0, 7, 6]);   // trái → phải: qua xuống-trái, xuống, xuống-phải
  assert.deepEqual(path8(6, 2), [7, 0, 1, 2]);
  assert.deepEqual(path8(0, 1), [1]);
  assert.equal(path8(0, 4).length, 4);
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    let d = a;
    for (const next of path8(a, b)) { assert.equal(M.turnGap(d, next), 1, `${a}→${b}`); d = next; }
    assert.equal(d, b);
  }
});

test('đổi hướng đi qua hướng trung gian, nấc cách nhau 45–90 ms, nhưng bấm là đi ngay', () => {
  const w = field();
  w.run(0.6, -1, 0);
  assert.equal(w.rt.dir, 2);
  const changes = [];
  let last = w.rt.dir;
  const x0 = w.rt.px;
  w.step(1, 0);
  assert.notEqual(w.rt.dir, 2, 'nấc quay đầu tiên phải có ngay khung đầu');
  for (let t = 0; t < 0.4; t += FRAME) {
    if (w.rt.dir !== last) { changes.push({ at: w.now, dir: w.rt.dir }); last = w.rt.dir; }
    w.step(1, 0);
  }
  assert.ok(w.rt.px > x0, 'đã đi về bên phải');
  assert.equal(w.rt.dir, 6);
  assert.deepEqual(changes.map((c) => c.dir).slice(-3), [0, 7, 6], 'quay qua phía trước mặt');
  for (let i = 1; i < changes.length; i++) {
    const gap = changes[i].at - changes[i - 1].at;
    assert.ok(gap >= M.TURN_STEP_FAST_MS - 1 && gap <= 95, `nấc ${i}: ${gap.toFixed(0)} ms`);
  }
  // quay 90°: hai nấc, nấc sau cách nấc đầu chừng TURN_STEP_MS
  const v = field();
  v.run(0.6, 0, 1);
  const seen = [];
  for (let t = 0; t < 0.3; t += FRAME) { v.step(1, 0); if (seen.at(-1)?.dir !== v.rt.dir) seen.push({ at: v.now, dir: v.rt.dir }); }
  assert.deepEqual(seen.map((s) => s.dir), [7, 6]);
  assert.ok(Math.abs(seen[1].at - seen[0].at - M.TURN_STEP_MS) <= 17, `${seen[1].at - seen[0].at} ms`);
  // gõ nhanh rồi nhả: vẫn quay nốt, không kẹt ở hướng giữa chừng
  const tap = field();
  tap.run(0.6, -1, 0);
  tap.step(1, 0);
  tap.run(0.4, 0, 0);
  assert.equal(tap.rt.dir, 6);
});

test('bấm là đi ngay, tăng tốc mượt, chạy tăng dần lên', () => {
  const w = field();
  const x0 = w.rt.px;
  w.step(1, 0);
  const first = (w.rt.px - x0) / FRAME;
  assert.ok(first > M.WALK_SPEED * 0.2 && first < M.WALK_SPEED * 0.5, `khung đầu ${first.toFixed(2)} ô/giây`);
  const speeds = [];
  let before = w.rt.px;
  w.run(0.5, 1, 0, true, () => { speeds.push((w.rt.px - before) / FRAME); before = w.rt.px; });
  for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] >= speeds[i - 1] - 1e-6, 'tốc độ không tụt khi đang tăng');
  assert.ok(Math.abs(speeds.at(-1) - M.RUN_SPEED) < 0.05, `tốc độ chạy ${speeds.at(-1)}`);
  const walkAt = speeds.findIndex((v) => v >= M.WALK_SPEED - 0.01), runAt = speeds.findIndex((v) => v >= M.RUN_SPEED - 0.01);
  assert.ok(runAt - walkAt >= 4, 'từ đi lên chạy có đà, không bật ngay');
});

test('nhịp khung theo quãng đường thật: chân không trượt khi đổi tốc độ, chạy nhịp nhanh hơn đi', () => {
  const cycles = (sprint) => {
    const w = field();
    w.run(0.6, 1, 0, sprint);
    let turns = 0, phase = w.sim().phase, x = w.rt.px;
    w.run(1, 1, 0, sprint, () => { const p = w.sim().phase; if (p < phase) turns++; phase = p; });
    const px = (w.rt.px - x) * 32;
    return { turns: turns + phase - 0, px, gait: w.sim().gait };
  };
  const walk = cycles(false), run = cycles(true);
  assert.equal(walk.gait, 'walk');
  assert.equal(run.gait, 'run');
  // một vòng 6 khung = STRIDE px; sai số trong một vòng
  assert.ok(Math.abs(walk.px / SP.STRIDE.walk - walk.turns) < 1.05, `${walk.px / SP.STRIDE.walk} / ${walk.turns}`);
  assert.ok(Math.abs(run.px / SP.STRIDE.run - run.turns) < 1.05, `${run.px / SP.STRIDE.run} / ${run.turns}`);
  assert.ok(run.px / SP.STRIDE.run > walk.px / SP.STRIDE.walk, 'chạy bước nhanh hơn đi');
  assert.ok(SP.STRIDE.run > SP.STRIDE.walk, 'chạy sải dài hơn đi');
  // đi chậm (cần gạt nghiêng ít) thì chân bước chậm theo
  assert.ok(M.advancePhase(0, 10, 'walk', FRAME) > M.advancePhase(0, 5, 'walk', FRAME));
  assert.equal(M.advancePhase(0.3, 50, 'idle', FRAME), 0.3);
  // đẩy vào tường: vẫn bước tại chỗ nhưng rất chậm
  const slow = M.advancePhase(0, 0, 'walk', FRAME);
  assert.ok(slow > 0 && slow < 0.01, String(slow));
});

test('dừng sau khi chạy: trượt nhẹ trong dáng phanh rồi mới đứng', () => {
  const w = field();
  w.run(1, 1, 0, true);
  assert.equal(w.sim().gait, 'run');
  const x0 = w.rt.px;
  let skid = 0;
  for (let t = 0; t < 0.6; t += FRAME) {
    w.step(0, 0);
    if (w.rt.moving) { skid++; assert.equal(w.sim().gait, 'walk'); assert.equal(w.sim().phase, M.SKID_PHASE); }
  }
  const slid = w.rt.px - x0;
  assert.ok(skid >= 4, `chỉ ${skid} khung phanh`);
  assert.ok(slid > 0.3 && slid < 1.0, `trượt ${slid.toFixed(2)} ô`);
  assert.equal(w.sim().gait, 'idle');
  // dừng sau khi đi: gần như đứng ngay
  const v = field();
  v.run(1, 1, 0);
  const x1 = v.rt.px;
  v.run(0.6, 0, 0);
  assert.ok(v.rt.px - x1 < 0.3, `đi mà trượt ${(v.rt.px - x1).toFixed(2)} ô`);
});

test('đồng đội giữ hàng: khi chạy giãn ra chút, khi đi khép lại, không đổi dáng liên tục', () => {
  const w = field();
  const gaps = () => w.sim().followers.map((f) => Math.hypot(f.x - w.rt.px, f.y - w.rt.py));
  w.run(2, 1, 0);
  const walkGap = gaps();
  let flips = 0;
  let last = w.sim().followers.map((f) => f.gait);
  w.run(2, 0, 1, true, () => w.sim().followers.forEach((f, i) => { if (f.gait !== last[i]) { flips++; last[i] = f.gait; } }));
  const runGap = gaps();
  walkGap.forEach((g, i) => assert.ok(Math.abs(g - (i + 1) * 0.95) < 0.35, `đi: người ${i} cách ${g.toFixed(2)}`));
  runGap.forEach((g, i) => assert.ok(g > walkGap[i] - 0.05 && g < (i + 1) * 1.08 + 0.45, `chạy: người ${i} cách ${g.toFixed(2)}`));
  assert.ok(flips <= 6, `${flips} lần đổi dáng`);
  assert.ok(w.sim().followers.every((f) => f.gait === 'run'), 'cả đội cùng chạy');
});

test('khung đứng thở chậm, khung đi theo nhịp bước; nghiêng nhẹ lúc bắt đầu đi và lúc dừng sau khi chạy', () => {
  const idle = Array.from({ length: 12 }, (_, i) => SP.frameOf('idle', 0, i * SP.IDLE_FRAME_MS + 1, 0, true));
  assert.deepEqual(idle, [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
  assert.ok(SP.IDLE_FRAME_MS >= 300, 'thở chậm, không rung');
  assert.equal(SP.frameOf('idle', 0, 5000, 0, false), 0);
  assert.deepEqual([0, 0.17, 0.34, 0.5, 0.67, 0.99].map((p) => SP.frameOf('walk', p, 0, 0, true)), [0, 1, 2, 3, 4, 5]);
  const key = {};
  assert.deepEqual(SP.leanOf(key, 0, 2, 'idle', 1000), [0, 0]);
  assert.deepEqual(SP.leanOf(key, 0, 2, 'walk', 1016), [-1, 0], 'vừa bước sang trái: nghiêng trái');
  assert.deepEqual(SP.leanOf(key, 0, 2, 'walk', 1016 + SP.LEAN_START_MS + 20), [0, 0]);
  SP.leanOf(key, 0, 2, 'run', 1300);
  assert.deepEqual(SP.leanOf(key, 0, 2, 'idle', 1316), [-1, 0], 'dừng sau khi chạy: còn trớn');
  assert.deepEqual(SP.leanOf(key, 0, 2, 'idle', 1316 + SP.LEAN_STOP_MS + 20), [0, 0]);
  const up = {};
  SP.leanOf(up, 0, 4, 'idle', 0);
  assert.deepEqual(SP.leanOf(up, 0, 4, 'walk', 16), [0, 0], 'nhìn lên: không dời (tránh hở eo)');
  const other = {};
  SP.leanOf(other, 0.5, 6, 'idle', 0);
  assert.deepEqual(SP.leanOf(other, 0.5, 6, 'walk', 2000), [0, 0], 'lâu không vẽ thì không nghiêng');
});
