/**
 * HUD trận: icon đòn quái (ui/foe-move-icons), icon trạng thái (ui/status-icons) và logic thuần của thanh chiêu.
 * Không bật game, không mở trình duyệt: đọc PNG bằng zlib, gộp mã client bằng esbuild rồi chạy thẳng trong node.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const S = require('../dist/shared/src/index.js');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);
const ASSETS = path.join(ROOT, 'database-astral-expedition');
const SRC = path.join(ROOT, 'client/src/expedition');
const EXTRA = ['special', 'special_aoe', 'unknown'];
const ANSWERS = ['block', 'dodge', 'counter', 'jump'];

/** Đọc PNG 8 bit (RGBA hoặc bảng màu) ra RGBA. */
function readPng(file) {
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20), depth = buf[24], type = buf[25];
  assert.ok(depth === 8 && (type === 6 || type === 3), `${file}: kiểu PNG ${type}/${depth}`);
  const parts = [];
  let plte = Buffer.alloc(0), trns = Buffer.alloc(0);
  for (let at = 8; at < buf.length;) {
    const size = buf.readUInt32BE(at), name = buf.toString('latin1', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + size);
    if (name === 'IDAT') parts.push(body); else if (name === 'PLTE') plte = body; else if (name === 'tRNS') trns = body;
    at += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const bpp = type === 6 ? 4 : 1, stride = width * bpp;
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      px[y * stride + x] = (row[x] + pred) & 255;
    }
  }
  if (type === 6) return { width, height, data: px };
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const k = px[i];
    plte.copy(data, i * 4, k * 3, k * 3 + 3);
    data[i * 4 + 3] = k < trns.length ? trns[k] : 255;
  }
  return { width, height, data };
}

/** Các ô của atlas: chuỗi byte và số điểm ảnh có màu. */
function cells(png, cell, columns, rows) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const bytes = Buffer.alloc(cell * cell * 4);
    let opaque = 0;
    for (let y = 0; y < cell; y++) {
      const from = ((r * cell + y) * png.width + c * cell) * 4;
      png.data.copy(bytes, y * cell * 4, from, from + cell * 4);
      for (let x = 0; x < cell; x++) if (bytes[(y * cell + x) * 4 + 3] > 200) opaque++;
    }
    out.push({ col: c, row: r, key: bytes.toString('base64'), opaque });
  }
  return out;
}

const atlas = JSON.parse(fs.readFileSync(path.join(ASSETS, 'ui/foe-move-icons.json'), 'utf8'));

test('atlas đòn quái có ô cho mọi kiểu trong ENEMY_ATTACK_ANIMS, cộng Tuyệt Kỹ, đòn lạ và cách đáp trả', () => {
  assert.ok(Array.isArray(S.ENEMY_ATTACK_ANIMS) && S.ENEMY_ATTACK_ANIMS.length >= 9, 'shared chưa xuất ENEMY_ATTACK_ANIMS');
  const missing = [...S.ENEMY_ATTACK_ANIMS, ...EXTRA, ...ANSWERS].filter((id) => !atlas.positions[id]);
  assert.deepEqual(missing, [], `thiếu icon: ${missing.join(', ')} (chạy lại tools/expedition/export_foe_move_icons.py)`);
  // mọi kiểu đòn quái đang dùng thật cũng có trong mảng
  const used = new Set();
  for (const list of Object.values(S.GATE_EXTRA_MOVES ?? {})) for (const m of list) if (m.anim) used.add(m.anim);
  for (const list of Object.values(S.MONSTER_EXTRA_MOVES ?? {})) for (const m of list) if (m.anim) used.add(m.anim);
  assert.deepEqual([...used].filter((a) => !atlas.positions[a]), []);
});

test('JSON khớp PNG: đúng cỡ ô, đúng lưới, mỗi icon một ô riêng', () => {
  const png = readPng(path.join(ASSETS, 'ui/foe-move-icons.png'));
  assert.equal(atlas.cell, 64);
  assert.deepEqual(Object.keys(atlas).sort(), ['cell', 'columns', 'positions', 'rows']);
  assert.equal(png.width, atlas.columns * atlas.cell);
  assert.equal(png.height, atlas.rows * atlas.cell);
  const taken = new Set();
  for (const [id, [c, r]] of Object.entries(atlas.positions)) {
    assert.ok(Number.isInteger(c) && Number.isInteger(r) && c >= 0 && r >= 0 && c < atlas.columns && r < atlas.rows, `${id} ngoài lưới`);
    assert.ok(!taken.has(`${c},${r}`), `${id} đè ô khác`);
    taken.add(`${c},${r}`);
  }
  assert.ok(Object.keys(atlas.positions).length > (atlas.rows - 1) * atlas.columns, 'thừa cả một hàng trống');
});

test('không ô icon nào trùng hệt, không ô nào trống; ô thừa cuối atlas để trống', () => {
  const png = readPng(path.join(ASSETS, 'ui/foe-move-icons.png'));
  const byPos = new Map(Object.entries(atlas.positions).map(([id, [c, r]]) => [`${c},${r}`, id]));
  const seen = new Map();
  for (const cell of cells(png, atlas.cell, atlas.columns, atlas.rows)) {
    const id = byPos.get(`${cell.col},${cell.row}`);
    if (!id) { assert.equal(cell.opaque, 0, `ô trống ${cell.col},${cell.row} có hình`); continue; }
    assert.ok(cell.opaque > atlas.cell * atlas.cell * 0.12, `${id}: hình quá nhỏ (${cell.opaque} điểm ảnh)`);
    assert.ok(!seen.has(cell.key), `${id} trùng hệt ${seen.get(cell.key)}`);
    seen.set(cell.key, id);
  }
});

test('icon trạng thái: giữ bố cục 5 cột × ô 48, đủ mọi STATUS_IDS, không ô nào trùng hay trống', () => {
  const png = readPng(path.join(ASSETS, 'ui/status-icons.png'));
  const rows = Math.ceil(S.STATUS_IDS.length / 5);
  assert.equal(png.width, 240);
  assert.equal(png.height, rows * 48);
  const all = cells(png, 48, 5, rows);
  const seen = new Map();
  S.STATUS_IDS.forEach((id, i) => {
    const cell = all[i];
    assert.ok(cell.opaque > 48 * 48 * 0.15, `${id}: hình quá nhỏ`);
    assert.ok(!seen.has(cell.key), `${id} trùng hệt ${seen.get(cell.key)}`);
    seen.set(cell.key, id);
  });
});

// ---------------------------------------------------------------- logic thuần (gộp mã client bằng esbuild)

let esbuild;
try { esbuild = require(path.join(ROOT, 'client/node_modules/esbuild')); } catch { /* máy chỉ cài phần server */ }
const opts = { skip: esbuild ? false : 'thiếu esbuild của client' };
function loadIcons() {
  const { outputFiles } = esbuild.buildSync({
    stdin: { contents: "export * from './battle-hud-icons';", resolveDir: SRC, loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', nodePaths: [path.join(ROOT, 'client/node_modules')],
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}
const I = esbuild ? loadIcons() : {};

/** Mọi đòn địch tìm được: quái thường mọi kiểu AI, đòn thêm của Gác Cổng / quái, đòn Trùm. */
function allMoves() {
  const out = [];
  for (const style of ['brute', 'skirmisher', 'caster', 'guardian', 'beast', 'swarm']) {
    for (const id of ['slime', 'wolf', 'golem', 'wisp']) out.push(...(S.monsterAttackMoves?.({ templateId: `${id}_${style}`, aiStyle: style }) ?? []));
  }
  for (const list of Object.values(S.GATE_EXTRA_MOVES ?? {})) out.push(...list);
  for (const list of Object.values(S.MONSTER_EXTRA_MOVES ?? {})) out.push(...list);
  for (const boss of S.EXPEDITION_BOSSES ?? []) for (const p of boss.phases ?? []) out.push(...(p.moves ?? []));
  return out.filter((m) => m && Array.isArray(m.hitBeatsMs));
}

test('chọn icon kiểu đòn: đúng kiểu, đoán khi thiếu, kiểu lạ ra đòn lạ, Tuyệt Kỹ ra ô riêng', opts, () => {
  const base = { hitBeatsMs: [400], targetScope: 'single', beamStyle: 'slash' };
  for (const anim of S.ENEMY_ATTACK_ANIMS) assert.equal(I.foeMoveIconId({ ...base, anim }), anim);
  assert.equal(I.foeMoveIconId({ ...base, anim: 'kieu_moi_chua_ve' }), 'unknown');
  assert.equal(I.foeMoveIconId({ ...base, specialFrom: 0 }), 'special');
  assert.equal(I.foeMoveIconId({ ...base, targetScope: 'all', specialFrom: 0, anim: 'slam' }), 'special_aoe');
  assert.equal(I.foeMoveIconId({ ...base, hitBeatsMs: [300, 600, 900] }), 'combo');
  assert.equal(I.foeMoveIconId({ ...base, beamStyle: 'ray' }), 'projectile');
  assert.equal(I.foeMoveIconId({ ...base, beamStyle: 'ray', hitBeatsMs: [1, 2, 3] }), 'barrage');
  assert.equal(I.foeMoveIconId({ ...base, beamStyle: 'meteor', targetScope: 'all' }), 'slam');
  assert.equal(I.foeMoveIconId({ ...base, isDelayedFeint: true }), 'feint');
  assert.equal(I.foeMoveIconId({ ...base, hitBeatsMs: [], targetScope: 'self', beamStyle: 'wave' }), 'roar');
  assert.equal(I.foeMoveIconId({ ...base, beamStyle: 'la' }), 'unknown');
  // vị trí nền khớp JSON
  for (const [id, [c, r]] of Object.entries(atlas.positions)) {
    const st = I.foeIconPosition(id);
    assert.equal(st.backgroundSize, `${atlas.columns * 100}% ${atlas.rows * 100}%`);
    assert.equal(st.backgroundPosition, `${(c * 100) / (atlas.columns - 1)}% ${(r * 100) / (atlas.rows - 1)}%`);
  }
  assert.deepEqual(I.foeIconPosition('khong_co'), I.foeIconPosition('unknown'));
});

test('cách đáp trả: Tuyệt Kỹ chỉ Phản, né kiểu cũ luôn Đỡ / Né, chạy né theo mẫu hiểm hoạ, tụ lực thì không có', opts, () => {
  const plain = { moveId: 'thu_mot', hitBeatsMs: [400, 800], targetScope: 'single', beamStyle: 'slash', anim: 'combo' };
  assert.deepEqual(I.foeCue(plain, { classic: true }).answers, ['block', 'dodge']);
  const tail = I.foeCue({ ...plain, specialFrom: 1 }, { classic: true });
  assert.equal(tail.icon, 'combo');
  assert.equal(tail.special, 'special');
  assert.deepEqual(tail.answers, ['block', 'dodge', 'counter']);
  const whole = I.foeCue({ ...plain, targetScope: 'all', specialFrom: 0 });
  assert.equal(whole.icon, 'special_aoe');
  assert.equal(whole.special, undefined, 'icon chính đã là Tuyệt Kỹ thì khỏi thêm ô phụ');
  assert.deepEqual(whole.answers, ['counter']);
  const charging = I.foeCue(plain, { charging: true });
  assert.ok(charging.charging && charging.answers.length === 0);
  assert.deepEqual(I.foeCue({ ...plain, hitBeatsMs: [] }).answers, []);
  // chạy né: đúng các cách trả lời của mẫu hiểm hoạ (patternFor), đủ cho mọi đòn thật
  const MAP = { parry: 'block', move: 'dodge', dash: 'dodge', jump: 'jump', counter: 'counter' };
  const moves = allMoves();
  assert.ok(moves.length >= 40, `chỉ tìm được ${moves.length} đòn`);
  const kinds = new Set();
  let jumps = 0;
  for (const move of moves) {
    const cue = I.foeCue(move);
    kinds.add(cue.icon);
    assert.ok(atlas.positions[cue.icon], `${move.moveId}: icon ${cue.icon} không có trong atlas`);
    assert.ok(cue.labelVi && !/undefined/.test(cue.labelVi));
    const n = move.hitBeatsMs.length;
    const plainBeats = Math.min(n, move.specialFrom ?? n);
    if (!n) { assert.deepEqual(cue.answers, []); continue; }
    assert.ok(cue.answers.length > 0, `${move.moveId}: không có cách đáp trả`);
    assert.equal(cue.answers.includes('counter'), plainBeats < n || S.patternFor(move).hazards.some((h) => h.beat < plainBeats && h.answers.includes('counter')), `${move.moveId}: Phản`);
    const want = new Set();
    for (const h of S.patternFor(move).hazards) if (h.beat < plainBeats) for (const a of h.answers) if (MAP[a]) want.add(MAP[a]);
    if (plainBeats < n) want.add('counter');
    if (plainBeats > 0 && ![...want].some((a) => a !== 'counter')) { want.add('block'); want.add('dodge'); }
    assert.deepEqual(cue.answers, I.FOE_ANSWERS.filter((a) => want.has(a)), move.moveId);
    if (cue.answers.includes('jump')) jumps++;
  }
  assert.ok(kinds.size >= 6, `đòn thật chỉ ra ${kinds.size} kiểu icon: ${[...kinds]}`);
  assert.ok(jumps > 0, 'không đòn nào gợi ý Nhảy');
});

test('thanh chiêu: phần trăm, số còn thiếu, giây hồi chiêu, vòng tích nộ, chiêu vừa đủ AP', opts, () => {
  const poor = I.skillReadiness(2, 5);
  assert.deepEqual([poor.ready, poor.wait, poor.unit], [false, 3, 'ap']);
  assert.ok(Math.abs(poor.fill - 0.4) < 1e-9);
  assert.match(poor.labelVi, /Thiếu 3 AP/);
  assert.deepEqual([I.skillReadiness(5, 5).ready, I.skillReadiness(5, 5).fill, I.skillReadiness(5, 5).wait], [true, 1, 0]);
  assert.ok(I.skillReadiness(0, 0).ready, 'chiêu không tốn AP luôn sẵn sàng');
  const cd = I.skillReadiness(9, 2, { leftMs: 2400, totalMs: 6000 });
  assert.deepEqual([cd.ready, cd.wait, cd.unit], [false, 3, 's']);
  assert.ok(Math.abs(cd.fill - 0.6) < 1e-9);
  assert.match(cd.labelVi, /3 giây/);
  assert.ok(I.skillReadiness(9, 2, { leftMs: 0, totalMs: 6000 }).ready, 'hồi xong thì quay về xét AP');
  for (const [ap, cost] of [[NaN, 3], [3, NaN], [-2, 4], [Infinity, 2]]) {
    const r = I.skillReadiness(ap, cost);
    assert.ok(Number.isFinite(r.fill) && r.fill >= 0 && r.fill <= 1 && Number.isFinite(r.wait), `${ap}/${cost}`);
  }
  assert.equal(I.ultCharge(3, 6), 0.5);
  assert.equal(I.ultCharge(9, 6), 1);
  assert.equal(I.ultCharge(4, 0), 1);
  assert.equal(I.ultCharge(NaN, 6), 0);
  assert.deepEqual(I.freshlyReady(undefined, new Map([['a', true]])), [], 'lượt đầu không loé');
  assert.deepEqual(I.freshlyReady(new Map([['a', false], ['b', true]]), new Map([['a', true], ['b', true], ['c', true]])), ['a']);
  assert.deepEqual(I.freshlyReady(new Map([['a', true]]), new Map([['a', false]])), []);
});

test('HUD dùng atlas, có vòng quét, vòng tích nộ, trạng thái tắt / focus / giảm chuyển động', () => {
  const tsx = fs.readFileSync(path.join(SRC, 'battle-hud.tsx'), 'utf8');
  const css = fs.readFileSync(path.join(SRC, 'battle-hud.css'), 'utf8');
  for (const cls of ['bh-skill-icon', 'bh-sweep', 'bh-wait', 'bh-ult-ring', 'bh-flash', 'bh-cost', 'bh-skillpips', 'bh-cue', 'bh-cue-answer', 'bh-foe-icon']) {
    assert.ok(tsx.includes(cls), `HUD không dùng ${cls}`);
    assert.ok(css.includes(`.${cls}`), `thiếu luật CSS cho ${cls}`);
  }
  assert.match(css, /\.bh-sweep[^}]*conic-gradient/);
  assert.match(css, /\.bh-ult-ring[^}]*conic-gradient/);
  assert.match(css, /\.bh-skill:focus-visible/);
  assert.match(tsx, /aria-disabled=\{!state\.ready\}/);
  const calm = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  for (const cls of ['bh-ult-ring', 'bh-flash', 'bh-cue', 'bh-skillpips']) assert.ok(calm.includes(cls), `giảm chuyển động chưa tắt ${cls}`);
  let depth = 0;
  for (const ch of css) { if (ch === '{') depth++; if (ch === '}') depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0);
});
