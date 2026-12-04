/**
 * Bản đồ đi lại (phía client): di chuyển 8 hướng, camera, hướng → hàng sheet, quái đuổi/quay về,
 * tìm vật tương tác, sương khám phá, và vẽ thử một khung hình bằng bút vẽ giả khi thiếu ảnh / thiếu dữ liệu.
 * Không bật game, không mở trình duyệt: gộp mã client bằng esbuild rồi chạy thẳng trong node.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);
const esbuild = require(path.join(ROOT, 'client/node_modules/esbuild'));

// ------------------------------------------------------------------ trình duyệt giả

/** Lỗi vẽ: toạ độ không phải số, ảnh rỗng. Mọi test vẽ đều phải để danh sách này trống. */
const badDraws = [];
let drawnImages = [];
function fakeCanvas() {
  const canvas = { width: 300, height: 150, clientWidth: 0, clientHeight: 0 };
  let ctx;
  canvas.getContext = () => (ctx ??= fakeCtx(canvas));
  return canvas;
}
function fakeCtx(canvas) {
  const stack = [];
  const state = { globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000', imageSmoothingEnabled: true };
  const numbers = (name, list) => { for (const v of list) if (typeof v !== 'number' || !Number.isFinite(v)) { badDraws.push(`${name}(${list.join(', ')})`); return; } };
  const ctx = {
    canvas,
    save() { stack.push({ ...state }); }, restore() { Object.assign(state, stack.pop() ?? {}); },
    setTransform() {}, translate(...a) { numbers('translate', a); }, rotate() {}, scale(...a) { numbers('scale', a); },
    beginPath() {}, moveTo(...a) { numbers('moveTo', a); }, lineTo(...a) { numbers('lineTo', a); }, fill() {}, stroke() {},
    ellipse(...a) { numbers('ellipse', a.slice(0, 7)); }, arc(...a) { numbers('arc', a.slice(0, 5)); }, quadraticCurveTo(...a) { numbers('quadraticCurveTo', a); }, closePath() {}, clearRect() {}, strokeRect(...a) { numbers('strokeRect', a); },
    fillRect(...a) { numbers('fillRect', a); if (/NaN|undefined/.test(String(state.fillStyle))) badDraws.push(`fillStyle ${state.fillStyle}`); },
    drawImage(img, ...a) {
      numbers('drawImage', a);
      const w = img?.naturalWidth ?? img?.width;
      if (!img || !(w > 0)) badDraws.push('drawImage ảnh rỗng');
      drawnImages.push({ img, args: a, alpha: state.globalAlpha, op: state.globalCompositeOperation, canvas });
    },
    fillText() {}, measureText: (t) => ({ width: t.length * 6 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createImageData: (w, h) => { if (!(w > 0 && h > 0)) badDraws.push(`createImageData(${w}, ${h})`); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(...a) { numbers('putImageData', a.slice(1)); },
  };
  for (const key of Object.keys(state)) Object.defineProperty(ctx, key, { get: () => state[key], set: (v) => { if (key === 'globalAlpha' && !Number.isFinite(v)) badDraws.push(`globalAlpha ${v}`); state[key] = v; } });
  return ctx;
}

const saved = new Map();
globalThis.localStorage = { getItem: (k) => (saved.has(k) ? saved.get(k) : null), setItem: (k, v) => { saved.set(k, String(v)); } };
globalThis.document = { createElement: () => fakeCanvas() };
/** Ảnh giả: `imageSize(url)` trả [rộng, cao] nếu có, không có thì báo lỗi tải. */
let imageSize = () => undefined;
globalThis.Image = class {
  set src(url) {
    const size = imageSize(url);
    queueMicrotask(() => {
      if (!size) { this.onerror?.(); return; }
      [this.naturalWidth, this.naturalHeight] = size;
      [this.width, this.height] = size;
      this.onload?.();
    });
  }
};

const FILES = ['core', 'motion', 'camera', 'sprites', 'wildlife', 'places', 'explore', 'light', 'weather', 'groundfx', 'areas'];
function loadClient() {
  const contents = [
    ...FILES.map((f) => `export * as ${f} from './overworld-${f}';`),
    "export * as renderer from './overworldRenderer';",
    "export * as store from './store';",
    "export * as moments from './overworld-fx';",
    "export * as pixelworld from './pixelfx-world';",
    "export * as field from './puzzle-field';",
    "export * as pdraw from './puzzle-draw';",
    "export * as session from './puzzle-session';",
    "export * as bigmap from './overworld-map';",
    "export * as S from '../../../shared/src';",
  ].join('\n');
  const { outputFiles } = esbuild.buildSync({
    stdin: { contents, resolveDir: path.join(ROOT, 'client/src/expedition'), loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', loader: { '.css': 'empty' }, jsx: 'automatic', nodePaths: [path.join(ROOT, 'client/node_modules')], define: { 'import.meta.env': '{"DEV":false}' },
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}
const C = loadClient();
const { S } = C;

// ------------------------------------------------------------------ dữ liệu dựng sẵn

const FRAME = 1 / 60;
function mapOf(width, height, edit = () => 1) {
  const data = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(x === 0 || y === 0 || x === width - 1 || y === height - 1 ? 4 : edit(x, y));
  return { width, height, tilewidth: 32, tileheight: 32, layers: [{ name: 'ground', type: 'tilelayer', width, height, data }] };
}
let serial = 0;
function realmOf(over = {}) {
  return {
    mapId: `test-${++serial}`, order: 1, nameVi: 'Vùng thử', subtitleVi: '', theme: 'meadow', ambientDescVi: '', width: 60, height: 60,
    spawn: { x: 5, y: 5 }, bossAltar: { x: 57, y: 57, bossId: 'sylvan_warden' }, restAnchors: [], chests: [], gatekeeperIds: [], ...over,
  };
}
function profileOf(over = {}) {
  return {
    playerId: `p${++serial}`, activeParty: ['gustave_blade', 'maelle_rapier', 'lune_caster', 'sciel_mage'], clearedGatekeepers: [], clearedBosses: [],
    openedChests: [], unlockedMaps: ['01-dawn-meadow'], currentMapId: '01-dawn-meadow', lastRestAnchorId: '', heroes: {}, ...over,
  };
}
const stateOf = (px, py, over = {}) => ({ px, py, dir: 0, moving: false, immunityUntilMs: 0, promptHint: null, ...over });
function world(over = {}) {
  const tmj = over.tmj ?? mapOf(60, 60), realm = over.realm ?? realmOf(), profile = over.profile ?? profileOf(), rt = over.rt ?? stateOf(30, 30);
  const w = { tmj, realm, profile, rt, now: 1000 };
  w.step = (dx, dy, opts = {}) => {
    const dt = opts.dt ?? FRAME;
    w.now += dt * 1000;
    return C.motion.stepOverworldPhysics({ rt, inputDx: dx, inputDy: dy, sprint: opts.sprint, dtSec: dt, nowMs: w.now, tmj, realm, profile });
  };
  w.run = (seconds, dx, dy, opts = {}) => { for (let t = 0; t < seconds - 1e-9; t += opts.dt ?? FRAME) { const c = w.step(dx, dy, opts); if (c) return c; opts.each?.(); } return undefined; };
  return w;
}
const inside = (w) => C.core.isTileWalkable(w.tmj, Math.round(w.rt.px), Math.round(w.rt.py), w.realm, w.profile.clearedGatekeepers);
/** Đàn quái thử: EXPEDITION_WILD_PACKS trong bản gộp là mảng thường nên thêm vào được. */
function addPack(realm, monsterIds, x, y) {
  const pack = { wildId: `${realm.mapId}_wild`, mapId: realm.mapId, nameVi: '', x, y, monsterIds, level: 1 };
  S.EXPEDITION_WILD_PACKS.push(pack);
  return pack;
}
/** Các phần bị `guard` bỏ qua vì lỗi trong lúc chạy `run`: bình thường phải trống. */
function skipped(run) {
  C.core.skippedParts.clear();
  const seen = [];
  const old = console.warn;
  console.warn = (...a) => seen.push(a.map(String).join(' '));
  try { run(); } finally { console.warn = old; }
  return seen;
}

// ------------------------------------------------------------------ di chuyển 8 hướng

const EIGHT = [[0, 1, 0], [-1, 1, 1], [-1, 0, 2], [-1, -1, 3], [0, -1, 4], [1, -1, 5], [1, 0, 6], [1, 1, 7]];

test('tám hướng: quay đúng hướng và đi chéo không nhanh hơn đi thẳng', () => {
  const speeds = EIGHT.map(([dx, dy, dir]) => {
    const w = world();
    w.run(0.5, dx, dy);
    assert.equal(w.rt.dir, dir);
    const a = { x: w.rt.px, y: w.rt.py };
    w.run(1, dx, dy);
    return Math.hypot(w.rt.px - a.x, w.rt.py - a.y);
  });
  for (const v of speeds) assert.ok(Math.abs(v - C.motion.WALK_SPEED) < 0.1, `tốc độ ${v}`);
});

test('tăng tốc và phanh có độ ì nhẹ, chạy nhanh hơn đi', () => {
  const w = world();
  const x0 = w.rt.px;
  w.step(1, 0);
  assert.ok((w.rt.px - x0) / FRAME < C.motion.WALK_SPEED * 0.5, 'khung đầu chưa đủ tốc độ');
  w.run(0.25, 1, 0);
  const before = w.rt.px;
  w.step(1, 0);
  assert.ok(Math.abs((w.rt.px - before) / FRAME - C.motion.WALK_SPEED) < 0.05);
  w.run(0.15, 0, 0);
  const stopped = w.rt.px;
  w.run(0.2, 0, 0);
  assert.equal(w.rt.px, stopped);
  assert.equal(w.rt.moving, false);
  w.run(0.4, 1, 0, { sprint: true });
  assert.equal(C.core.simOf(w.rt).gait, 'run');
});

test('30 và 120 khung mỗi giây đi được quãng gần bằng nhau', () => {
  const far = [1 / 30, 1 / 60, 1 / 120].map((dt) => { const w = world(); w.run(2, 1, 0, { dt }); return w.rt.px - 30; });
  assert.ok(Math.max(...far) - Math.min(...far) < 0.25, far.join(' '));
});

test('nhả hai phím lệch nhau vài chục mili giây vẫn giữ hướng chéo; giữ thẳng lâu hơn thì mới quay', () => {
  const w = world();
  w.run(0.4, 1, 1);
  w.run(0.05, 1, 0);
  w.run(0.1, 0, 0);
  assert.equal(w.rt.dir, 7);
  w.run(0.2, 1, 0);
  assert.equal(w.rt.dir, 6);
});

test('hướng có độ ì: vận tốc lượn sát ranh giới không làm nhân vật quay qua quay lại', () => {
  let dir = 6, flips = 0;
  for (let i = 0; i < 200; i++) {
    const a = (-67.5 + (i % 2 ? 4 : -4)) * Math.PI / 180; // quanh ranh giới phải / phải-dưới
    const next = C.core.steadyDir(-Math.sin(a), Math.cos(a), dir);
    if (next !== dir) flips++;
    dir = next;
  }
  assert.ok(flips <= 1, `${flips} lần đổi`);
  for (const [dx, dy, want] of EIGHT) for (let from = 0; from < 8; from++) assert.equal(C.core.steadyDir(dx, dy, from), want);
});

test('tường: không xuyên, trượt dọc tường khi đi chéo, lách vào khe khi lệch nửa ô', () => {
  const wall = mapOf(60, 60, (x, y) => (x === 33 && y !== 30 ? 4 : 1));
  const w = world({ tmj: wall, rt: stateOf(30, 20) });
  w.run(2, 1, 1, { each: () => assert.ok(inside(w)) });
  assert.ok(w.rt.px < 32.5 && w.rt.py > 24, 'vẫn trượt xuống dọc tường');
  for (const off of [-0.45, -0.3, 0, 0.3, 0.45]) {
    const g = world({ tmj: wall, rt: stateOf(30, 30 + off) });
    g.run(1.6, 1, 0, { each: () => assert.ok(inside(g)) });
    assert.ok(g.rt.px > 34, `lệch ${off}: dừng ở ${g.rt.px}, ${g.rt.py}`);
  }
  const flat = mapOf(60, 60, (x, y) => (y === 33 && x !== 30 ? 4 : 1));
  for (const off of [-0.45, 0.45]) {
    const g = world({ tmj: flat, rt: stateOf(30 + off, 30) });
    g.run(1.6, 0, 1, { each: () => assert.ok(inside(g)) });
    assert.ok(g.rt.py > 34, `lệch ${off}: dừng ở ${g.rt.py}`);
  }
});

test('mặt tường phẳng không tự kéo người chơi sang bên', () => {
  const w = world({ tmj: mapOf(60, 60, (x) => (x === 33 ? 4 : 1)), rt: stateOf(31, 30.3) });
  w.run(1, 1, 0);
  assert.ok(Math.abs(w.rt.py - 30.3) < 0.001, `trôi tới ${w.rt.py}`);
});

test('nước, vách, rào chưa mở đều chặn; hạ Gác Cổng thì rào mở', () => {
  const gk = S.EXPEDITION_GATEKEEPERS[0];
  const realm = realmOf({ gatekeeperIds: [gk.gkId] });
  const [bx, by] = gk.gateBarrierTiles[0];
  const tmj = mapOf(130, 130, (x, y) => (x === bx && y === by ? 7 : x === 10 && y === 10 ? 5 : 1));
  assert.equal(C.core.isTileWalkable(tmj, 10, 10, realm, []), false);
  assert.equal(C.core.isTileWalkable(tmj, bx, by, realm, []), false);
  assert.equal(C.core.isTileWalkable(tmj, bx, by, realm, [gk.gkId]), true);
  assert.equal(C.core.isTileWalkable(tmj, -1, 5, realm, []), false);
});

test('đồng đội đi theo đúng dấu chân, không đứng trong tường, không rung hướng', () => {
  const w = world({ tmj: mapOf(60, 60, (x, y) => (x % 7 === 0 && y % 5 !== 0 ? 4 : 1)), rt: stateOf(30, 30) });
  const path8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let i = 0; i < 40; i++) {
    const [dx, dy] = path8[(i * 3) % 8];
    w.run(0.35, dx, dy, { sprint: i % 3 === 0, each: () => {
      assert.ok(inside(w));
      for (const f of C.core.simOf(w.rt).followers) assert.ok(C.core.isTileWalkable(w.tmj, Math.round(f.x), Math.round(f.y), w.realm, []), `${f.x},${f.y}`);
    } });
  }
  for (const [dx, dy] of EIGHT) {
    const s = world();
    s.run(1.2, dx, dy);
    let turns = 0;
    const last = C.core.simOf(s.rt).followers.map((f) => f.dir);
    s.run(1.5, dx, dy, { each: () => C.core.simOf(s.rt).followers.forEach((f, i) => { if (f.dir !== last[i]) { turns++; last[i] = f.dir; } }) });
    assert.equal(turns, 0, `hướng ${dx},${dy}`);
    const gaps = C.core.simOf(s.rt).followers.map((f) => Math.hypot(f.x - s.rt.px, f.y - s.rt.py));
    gaps.forEach((g, i) => assert.ok(Math.abs(g - (i + 1) * 0.95) < 0.6, `người ${i}: cách ${g}`));
  }
});

test('nhịp chân theo quãng đường: đứng yên không có bước, chạm đất hai lần mỗi vòng', () => {
  let steps = 0, phase = 0;
  for (let i = 0; i < 100; i++) { const next = (phase + 0.037) % 1; if (C.groundfx.crossedFootfall(phase, next)) steps++; phase = next; }
  assert.ok(Math.abs(steps - 2 * 100 * 0.037) <= 1, String(steps));
  const w = world();
  w.run(0.5, 0, 0);
  assert.equal(C.core.simOf(w.rt).gait, 'idle');
});

test('vị trí hỏng (NaN, trong tường) được đưa về ô an toàn', () => {
  for (const [x, y] of [[Number.NaN, 3], [0, 0], [-50, 900]]) {
    const w = world({ rt: stateOf(x, y) });
    w.run(0.2, 0, 0);
    assert.ok(inside(w), `${x},${y} → ${w.rt.px},${w.rt.py}`);
  }
});

// ------------------------------------------------------------------ hướng → hàng sheet

test('hướng → hàng: sheet 24 hàng, 8 hàng và hai loại 4 hướng cũ', () => {
  const row = (layout, dir, gait) => C.sprites.sheetRow({ layout }, dir, gait);
  for (let d = 0; d < 8; d++) {
    assert.equal(row('full8', d, 'idle'), d);
    assert.equal(row('full8', d, 'walk'), 8 + d);
    assert.equal(row('full8', d, 'run'), 16 + d);
    for (const g of ['idle', 'walk', 'run']) assert.equal(row('walk8', d, g), d);
    assert.equal(row('hero4', d, 'idle'), S.direction4Row(d));
    assert.equal(row('hero4', d, 'run'), 4 + S.direction4Row(d));
    assert.equal(row('walk4', d, 'walk'), S.direction4Row(d));
  }
  assert.equal(C.sprites.movement8Path('units/heroes/a-movement.png'), 'units/heroes/a-movement8.png');
  assert.equal(C.sprites.movement8Path('units/npcs/elder-movement8.png'), 'units/npcs/elder-movement8.png');
  assert.equal(C.sprites.movement4Path('units/npcs/elder-movement8.png'), 'units/npcs/elder-movement.png');
});

test('chọn sheet: có 8 hướng thì dùng, thiếu thì lùi về 4 hướng, hỏng cả hai thì báo thiếu chứ không văng lỗi', async () => {
  imageSize = (url) => (/both-movement8/.test(url) ? [384, 1536] : /both-movement\./.test(url) ? [384, 512] : /old-movement\./.test(url) ? [384, 512] : /mob-movement8/.test(url) ? [384, 512]
    : /boss-movement8/.test(url) ? [576, 768] : /tiny-movement/.test(url) ? [1, 1] : undefined);
  const get = async (p) => { for (let i = 0; i < 4; i++) { C.sprites.unitSheet(p); await new Promise((r) => setImmediate(r)); } return C.sprites.unitSheet(p); };
  assert.equal((await get('u/both-movement.png')).layout, 'full8');
  assert.equal((await get('u/old-movement.png')).layout, 'hero4');
  assert.equal((await get('u/mob-movement.png')).layout, 'walk8');
  const boss = await get('u/boss-movement.png');
  assert.deepEqual([boss.layout, boss.cell], ['walk8', 96]);
  assert.equal(await get('u/none-movement.png'), undefined);
  assert.equal(C.sprites.unitMissing('u/none-movement.png'), true);
  assert.equal(C.sprites.unitMissing('u/old-movement.png'), false);
  assert.equal(await get('u/tiny-movement.png'), undefined);
  imageSize = () => undefined;
});

// ------------------------------------------------------------------ camera

test('camera: nhìn trước hướng đi, dừng ở mép bản đồ, không giật, về giữa khi đứng yên', () => {
  const w = world();
  const sim = C.core.simOf(w.rt);
  const cam = () => C.camera.stepCamera(sim, w.rt, FRAME, 800, 450, 60 * 32, 60 * 32);
  const centre = () => Math.round(w.rt.px * 32) + 16 - 400;
  w.step(0, 0); cam();
  let last = cam();
  let jump = 0;
  w.run(1.5, 1, 0, { each: () => { const c = cam(); jump = Math.max(jump, Math.abs(c.x - last.x), Math.abs(c.y - last.y)); last = c; } });
  assert.ok(last.x > centre() + 15, 'nhìn trước sang phải');
  assert.ok(jump <= 8, `nhảy ${jump} px trong một khung`);
  w.run(4, 0, 0, { each: () => { last = cam(); } });
  assert.ok(Math.abs(last.x - centre()) <= 2, 'về giữa');
  for (const [x, y] of [[1, 1], [58, 58]]) {
    w.rt.px = x; w.rt.py = y;
    const c = cam();
    assert.ok(c.x >= 0 && c.y >= 0 && c.x <= 60 * 32 - 800 && c.y <= 60 * 32 - 450);
  }
  const small = C.camera.stepCamera(sim, w.rt, FRAME, 800, 450, 320, 320);
  assert.deepEqual(small, { x: -240, y: -65 });
});

test('camera bị kéo nhẹ về Trùm khi lại gần', () => {
  const w = world();
  const sim = C.core.simOf(w.rt);
  const at = { x: 30 * 32 + 16 + 120, y: 30 * 32 };
  let c;
  for (let i = 0; i < 240; i++) c = C.camera.stepCamera(sim, w.rt, FRAME, 800, 450, 1920, 1920, at);
  assert.ok(c.x > 30 * 32 + 16 - 400 + 10);
});

// ------------------------------------------------------------------ quái

const CHASER = 'dusk_bat', FLEER = 'rabbit', STALKER = 'hollow_wraith';
function hunt(monster, over = {}) {
  const realm = realmOf(over.realm);
  const pack = addPack(realm, [monster, monster], 30, 30);
  const w = world({ realm, rt: stateOf(over.x ?? 30, over.y ?? 34, { dir: 4, ...over.rt }), tmj: over.tmj, profile: over.profile });
  // bước đầu dựng lại mô phỏng của vùng, nên đặt đàn về trạng thái mong muốn sau bước đó
  w.step(0, 0);
  const s = C.wildlife.packOf(C.core.simOf(w.rt), pack, w.now);
  Object.assign(s, { x: pack.x, y: pack.y, vx: 0, vy: 0, mode: 'roam', mark: '', dir: over.packDir ?? 0, waitUntil: w.now + 1e6 });
  return { w, pack, s };
}

test('tính nết: mỗi loài một kiểu', () => {
  assert.equal(C.wildlife.temperOf({ monsterIds: [CHASER] }), 'chase');
  assert.equal(C.wildlife.temperOf({ monsterIds: [FLEER] }), 'flee');
  assert.equal(C.wildlife.temperOf({ monsterIds: [STALKER] }), 'stalk');
  assert.ok(['chase', 'stalk', 'flee', 'guard'].includes(C.wildlife.temperOf({ monsterIds: ['khong_co_that'] })));
});

test('quái đuổi: thấy người thì hiện "!", rồi đuổi và chạm được', () => {
  const { w, s } = hunt(CHASER);
  w.run(0.1, 0, 0);
  assert.equal(s.mode, 'alert');
  assert.equal(s.mark, '!');
  const contact = w.run(4, 0, 0);
  assert.equal(contact?.kind, 'wild');
  assert.equal(contact.approach, undefined, 'đang nhìn thẳng nó thì không bị đánh lén');
});

test('quái đuổi: bị bắt từ sau lưng thì ghi ambushed; ta chạm từ sau lưng thì ghi ambush', () => {
  const a = hunt(CHASER, { y: 33 });
  a.w.rt.dir = 0; // quay lưng lại
  assert.equal(a.w.run(4, 0, 0)?.approach, 'ambushed');
  // nó nhìn lên, ta ở dưới: đi bộ tới thì lén được, chạy tới thì lộ
  assert.equal(hunt(CHASER, { y: 34, packDir: 4 }).w.run(2, 0, -1)?.approach, 'ambush');
  const loud = hunt(CHASER, { y: 36, packDir: 4 }).w.run(2, 0, -1, { sprint: true });
  assert.equal(loud?.kind, 'wild');
  assert.equal(loud.approach, undefined);
});

test('quái đuổi: chạy xa thì bỏ cuộc, hiện "?", về đúng chỗ cũ', () => {
  const { w, s, pack } = hunt(CHASER);
  let farthest = 0, asked = false;
  const each = () => { farthest = Math.max(farthest, Math.hypot(s.x - pack.x, s.y - pack.y)); asked ||= s.mark === '?'; };
  w.run(0.7, 0, 1, { sprint: true, each });
  assert.equal(w.run(3, 0, 1, { sprint: true, each }), undefined, 'chạy thì thoát được');
  w.run(9, 0, 0, { each });
  assert.ok(asked, 'có dấu ?');
  assert.ok(farthest < 9.5, `đi xa ${farthest}`);
  assert.ok(['roam', 'return'].includes(s.mode), s.mode);
  assert.ok(Math.hypot(s.x - pack.x, s.y - pack.y) < 3, 'đã về');
});

test('kẹt đường về vẫn có lúc được đưa về chỗ cũ', () => {
  for (const [x, y] of [[25, 25], [5, 5]]) { // đứng gần, và đứng xa tới mức ngừng mô phỏng
    const { w, s, pack } = hunt(CHASER, { x, y, tmj: mapOf(60, 60, (tx) => (tx === 40 ? 4 : 1)) });
    s.x = 45; s.y = 30; s.mode = 'return'; s.since = w.now;
    w.run(12, 0, 0);
    const now = C.wildlife.packOf(C.core.simOf(w.rt), pack, w.now);
    assert.ok(Math.hypot(now.x - pack.x, now.y - pack.y) < 3, `${now.x},${now.y}`);
  }
});

test('vùng ấm quanh lửa trại: quái không để ý và không bước vào', () => {
  const { w, s } = hunt(CHASER, { realm: { restAnchors: [{ anchorId: 'a', nameVi: 'Trạm', x: 30, y: 34 }] } });
  s.waitUntil = 0;
  w.run(8, 0, 0, { each: () => {
    assert.ok(!['alert', 'chase'].includes(s.mode), s.mode);
    assert.ok(Math.hypot(s.x - 30, s.y - 34) > 2.5);
  } });
});

test('vừa hết trận (miễn va chạm): không bị đuổi, không vào trận', () => {
  const { w, s } = hunt(CHASER, { y: 31, rt: { immunityUntilMs: 4000 } });
  for (let i = 0; i < 120; i++) { assert.equal(w.step(0, 0), undefined); assert.notEqual(s.mode, 'chase'); }
});

test('cỏ cao che bớt, tường chắn tầm nhìn', () => {
  const open = hunt(CHASER, { y: 34.3 });
  open.w.run(0.2, 0, 0);
  assert.equal(open.s.mode, 'alert');
  const grass = hunt(CHASER, { y: 34.3, tmj: mapOf(60, 60, (x, y) => (y > 32 ? 2 : 1)) });
  grass.w.run(0.2, 0, 0);
  assert.equal(grass.s.mode, 'roam');
  const wall = hunt(CHASER, { y: 34, realm: { spawn: { x: 30, y: 40 } }, tmj: mapOf(60, 60, (x, y) => (y === 32 ? 4 : 1)) });
  wall.w.run(0.2, 0, 0);
  assert.equal(wall.s.mode, 'roam');
});

test('loài nhát bỏ chạy, loài rình đứng im khi bị nhìn', () => {
  const f = hunt(FLEER, { y: 33 });
  const before = Math.hypot(f.s.x - f.w.rt.px, f.s.y - f.w.rt.py);
  f.w.run(1.6, 0, 0);
  assert.ok(Math.hypot(f.s.x - f.w.rt.px, f.s.y - f.w.rt.py) > before + 1.5);
  const k = hunt(STALKER, { y: 34 });
  k.w.run(1.2, 0, 0);
  const still = { x: k.s.x, y: k.s.y };
  k.w.run(1, 0, 0);
  assert.ok(Math.hypot(k.s.x - still.x, k.s.y - still.y) < 0.3, 'bị nhìn thì đứng im');
  k.w.rt.dir = 0;
  k.w.run(0.8, 0, 0);
  assert.ok(Math.hypot(k.s.x - still.x, k.s.y - still.y) > 0.5, 'quay lưng thì áp sát');
});

test('đã hạ thì biến mất; đang hiện lại sau khi nghỉ thì chưa chạm được', () => {
  const gone = hunt(CHASER, { y: 30.5 });
  gone.w.profile.defeatedSinceRest = [gone.pack.wildId];
  assert.equal(gone.w.run(0.5, 0, 0), undefined);
  const soon = hunt(CHASER, { y: 34 });
  soon.w.rt.respawnFx = { startMs: Infinity, ids: [soon.pack.wildId] };
  soon.s.x = soon.w.rt.px; soon.s.y = soon.w.rt.py;
  assert.equal(soon.w.run(0.3, 0, 0), undefined);
});

test('Gác Cổng tuần tra trên đúng đường, thấy người thì dừng và nhìn, chạm thì vào trận', () => {
  const gk = S.EXPEDITION_GATEKEEPERS[0];
  const tmj = mapOf(140, 140);
  const realm = realmOf({ gatekeeperIds: [gk.gkId], spawn: { x: 2, y: 2 } });
  const w = world({ tmj, realm, rt: stateOf(2, 2) });
  const xs = gk.patrolWaypoints.map((p) => p[0]), ys = gk.patrolWaypoints.map((p) => p[1]);
  w.run(12, 0, 0, { each: () => {
    const g = C.wildlife.guardOf(C.core.simOf(w.rt), gk.gkId);
    assert.ok(g.x >= Math.min(...xs) - 0.01 && g.x <= Math.max(...xs) + 0.01 && g.y >= Math.min(...ys) - 0.01 && g.y <= Math.max(...ys) + 0.01);
  } });
  const g = C.wildlife.guardOf(C.core.simOf(w.rt), gk.gkId);
  w.rt.px = g.x; w.rt.py = g.y + 3;
  w.run(0.1, 0, 0);
  assert.ok(g.alertAt > 0);
  assert.equal(g.dir, 0);
  assert.equal(g.moving, false);
  assert.deepEqual(w.run(2, 0, -1), { kind: 'gatekeeper', targetId: gk.gkId });
});

// ------------------------------------------------------------------ vật tương tác

const hintAt = (realm, x, y, over = {}) => C.motion.findPrompt(stateOf(x, y), over.tmj ?? mapOf(60, 60), realm, over.profile ?? profileOf(), ++serial * 1000);

test('mỗi loại vật tương tác đều tìm ra, xa quá thì không', () => {
  const kind = Object.keys(S.RESOURCE_KINDS)[0];
  const cases = {
    anchor: { restAnchors: [{ anchorId: 'a', nameVi: 'Trạm', x: 20, y: 20 }] },
    chest: { chests: [{ chestId: 'c', x: 20, y: 20, astralSealReward: 1, expCrystalReward: 2 }] },
    lore: { loreSpots: [{ loreId: 'l', x: 20, y: 20 }] },
    node: { resourceNodes: [{ nodeId: 'n', kind, x: 20, y: 20 }] },
    boss: { bossAltar: { x: 20, y: 20, bossId: 'sylvan_warden' } },
    exit_portal: { exitPortal: { x: 20, y: 20, toMapId: 'm', requiresBossId: 'sylvan_warden' } },
    back_portal: { backPortal: { x: 20, y: 20, toMapId: 'm' } },
  };
  for (const [want, over] of Object.entries(cases)) {
    const realm = realmOf(over);
    assert.equal(hintAt(realm, 20, 21)?.kind, want);
    assert.ok(hintAt(realm, 20, 21).labelVi.length > 2);
    assert.equal(hintAt(realm, 20, 26), null);
  }
});

test('NPC: có mặt ở chỗ đứng thì nói chuyện được, thiếu chỗ đứng thì bỏ qua', () => {
  const realm = realmOf({ npcSlots: [{ slotId: 'test_slot', x: 20, y: 20, facing: 0 }] });
  S.EXPEDITION_NPCS.push({ npcId: 'npc_test', nameVi: 'Người Thử', roleVi: '', mapId: realm.mapId, slotId: 'test_slot', sheet: 'units/npcs/x-movement8.png', color: '#fff' });
  assert.deepEqual(hintAt(realm, 20, 21), { kind: 'npc', labelVi: 'Nói chuyện · Người Thử', targetId: 'npc_test' });
  assert.equal(hintAt({ ...realm, npcSlots: undefined }, 20, 21), null);
});

test('điểm khai thác đã cạn và rương đã mở thì không mời nữa', () => {
  const [kind, def] = Object.entries(S.RESOURCE_KINDS)[0];
  const realm = realmOf({ resourceNodes: [{ nodeId: 'n', kind, x: 20, y: 20 }], chests: [{ chestId: 'c', x: 40, y: 40, astralSealReward: 1, expCrystalReward: 2 }] });
  const at = (ago) => profileOf({ survival: { harvested: { n: Date.now() - ago } }, openedChests: ['c'] });
  assert.equal(hintAt(realm, 20, 21, { profile: at(1000) }), null);
  assert.equal(hintAt(realm, 20, 21, { profile: at((def.cooldownMin + 1) * 60_000) })?.kind, 'node');
  assert.equal(hintAt(realm, 40, 41, { profile: at(1000) }), null);
});

test('hai vật gần nhau: chọn vật gần hơn; bia ký đọc tên từ dữ liệu cốt truyện', () => {
  const realm = realmOf({ loreSpots: [{ loreId: S.EXPEDITION_LORE[0].loreId, x: 20, y: 20 }], chests: [{ chestId: 'c', x: 20, y: 22, astralSealReward: 1, expCrystalReward: 2 }] });
  const near = hintAt(realm, 20, 20.6);
  assert.equal(near.kind, 'lore');
  assert.ok(near.labelVi.includes(S.EXPEDITION_LORE[0].titleVi));
  assert.equal(hintAt(realm, 20, 21.6).kind, 'chest');
});

test('lối tắt: hiện lời nhắc, đi qua được, tới nơi an toàn', () => {
  const tmj = mapOf(60, 60, (x) => (x === 25 ? 4 : 1));
  tmj.layers.push({ name: 'traversal', type: 'objectgroup', width: 0, height: 0, data: [], objects: [{ name: 'r1', type: 'rope', x: 23 * 32, y: 20 * 32, properties: [{ name: 'toX', value: 27 }, { name: 'toY', value: 20 }] }] });
  const w = world({ tmj, rt: stateOf(23, 20) });
  w.run(0.1, 0, 0);
  assert.equal(w.rt.promptHint?.kind, 'rope');
  assert.equal(C.core.startCrossing(w.rt, tmj, w.realm, w.profile, w.now, 'interact'), true);
  w.run(1.2, 0, 0);
  assert.equal(w.rt.travel, undefined);
  assert.ok(Math.hypot(w.rt.px - 27, w.rt.py - 20) < 0.1);
});

test('thang lên chỗ còn rào Gác Cổng: lời nhắc ghi "bị chặn", nói cần hạ ai, không leo; hạ rồi thì leo được', () => {
  const realm = S.EXPEDITION_REALMS_BY_ID['01-dawn-meadow'];
  const tmj = JSON.parse(fs.readFileSync(path.join(ROOT, 'database-astral-expedition/maps/01-dawn-meadow/01-dawn-meadow.tmj'), 'utf8'));
  const ladder = C.core.mapCrossings(tmj).find((c) => c.id === 'meadow_mine_ladder');
  assert.ok(ladder, 'Dawn Meadow có thang meadow_mine_ladder');
  const [gk1, gk2] = realm.gatekeeperIds;
  const tryAt = (cleared) => {
    const w = world({ tmj, realm, profile: profileOf({ clearedGatekeepers: cleared }), rt: stateOf(ladder.from.x, ladder.from.y) });
    w.rt.promptHint = C.motion.findPrompt(w.rt, tmj, realm, w.profile, w.now);
    return { hint: w.rt.promptHint, climbed: C.core.startCrossing(w.rt, tmj, realm, w.profile, w.now, 'interact') };
  };
  const locked = tryAt([gk1]);
  assert.equal(locked.hint?.kind, 'ladder');
  assert.match(locked.hint.labelVi, /bị chặn/);
  assert.match(locked.hint.lockedVi, new RegExp(S.EXPEDITION_GATEKEEPERS_BY_ID[gk2].nameVi));
  assert.equal(locked.climbed, false);
  const open = tryAt([gk1, gk2]);
  assert.equal(open.hint?.lockedVi, undefined);
  assert.equal(open.hint?.labelVi, 'Leo thang');
  assert.equal(open.climbed, true);
});

test('mọi thang, dây, chỗ bám trên 21 bản đồ: bị chặn thì nói rõ cần làm gì; mở hết thì đi được cả hai chiều', () => {
  const areas = [
    ...S.EXPEDITION_REALMS.map((realm) => ({ id: realm.mapId, realm, profile: (over) => profileOf(over) })),
    ...S.EXPEDITION_ZONES.map((zone) => ({ id: zone.zoneId, realm: zone.spec, profile: (over) => profileOf({ currentMapId: zone.mapId, currentZoneId: zone.zoneId, unlockedMaps: [zone.mapId], ...over }) })),
  ];
  let checked = 0;
  for (const a of areas) {
    const file = path.join(ROOT, 'database-astral-expedition/maps', a.id, `${a.id}.tmj`);
    if (!fs.existsSync(file)) continue;
    const tmj = JSON.parse(fs.readFileSync(file, 'utf8'));
    const allGk = S.EXPEDITION_REALMS_BY_ID[a.realm.mapId]?.gatekeeperIds ?? [];
    const allPuzzles = S.EXPEDITION_ZONES.flatMap((z) => z.puzzles.map((p) => p.puzzleId));
    const fresh = a.profile({}), done = a.profile({ clearedGatekeepers: allGk, solvedPuzzles: allPuzzles });
    for (const link of C.core.mapCrossings(tmj)) {
      for (const end of [link.from, link.to]) {
        checked += 1;
        const why = C.core.crossingLockVi(tmj, a.realm, fresh, link, end);
        if (why) assert.doesNotMatch(why, /Chưa qua được/, `${a.id} ${link.id}: bị chặn mà không nói lý do`);
        assert.equal(C.core.crossingLockVi(tmj, a.realm, done, link, end), undefined, `${a.id} ${link.id}: mở hết rồi vẫn không đi được (dẫn vào tường?)`);
      }
    }
  }
  assert.ok(checked > 0, 'có lối tắt để kiểm');
});

// ------------------------------------------------------------------ sương khám phá

test('sương: đứng đâu thấy quanh đó, lưu lại, mở lại vẫn còn, mỗi người một bản', () => {
  saved.clear();
  const tmj = mapOf(120, 76), realm = realmOf(), other = realmOf(), profile = profileOf();
  let f = C.explore.fogOf(tmj, realm, profile);
  assert.equal(C.explore.isSeen(f, 30, 30), false);
  C.explore.updateFog(f, 30, 30, 10_000);
  assert.equal(C.explore.isSeen(f, 30, 30), true);
  assert.equal(C.explore.isSeen(f, 34, 33), true);
  assert.equal(C.explore.isSeen(f, 80, 30), false);
  C.explore.updateFog(f, 70, 40, 10_100); // chưa tới hạn ghi: phải được ghi khi đổi vùng
  C.explore.fogOf(tmj, other, profile);
  f = C.explore.fogOf(tmj, realm, profile);
  assert.equal(C.explore.isSeen(f, 30, 30), true);
  assert.equal(C.explore.isSeen(f, 70, 40), true);
  assert.equal(C.explore.isSeen(f, 110, 70), false);
  assert.equal(C.explore.isSeen(C.explore.fogOf(tmj, realm, profileOf()), 30, 30), false);
  assert.ok([...saved.values()].every((v) => v.length < 1000), 'bản lưu gọn');
});

test('sương: dữ liệu hỏng, kho bị khoá, toạ độ lạ đều không văng lỗi', () => {
  const tmj = mapOf(40, 40), realm = realmOf(), profile = profileOf();
  saved.set(`astral-expedition.fog.${profile.playerId}.${realm.mapId}.40x40`, '%%% hỏng %%%');
  const f = C.explore.fogOf(tmj, realm, profile);
  assert.equal(C.explore.isSeen(f, 10, 10), false);
  for (const [x, y] of [[Number.NaN, 1], [-5, -5], [999, 999]]) { C.explore.updateFog(f, x, y, 1); assert.equal(C.explore.isSeen(f, x, y), false); }
  const keep = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('khoá'); }, setItem() { throw new Error('khoá'); } };
  try {
    const g = C.explore.fogOf(tmj, realmOf(), profile);
    C.explore.updateFog(g, 10, 10, 99_999);
    assert.equal(C.explore.isSeen(g, 10, 10), true);
    C.explore.fogOf(tmj, realmOf(), profile);
  } finally { globalThis.localStorage = keep; }
});

test('bản đồ nhỏ: rương ẩn và chỗ chưa tới không lộ; Trùm và Gác Cổng luôn có', () => {
  const gk = S.EXPEDITION_GATEKEEPERS[0].gkId;
  const realm = realmOf({ gatekeeperIds: [gk], chests: [{ chestId: 'h', x: 20, y: 20, hidden: true, astralSealReward: 1, expCrystalReward: 1 }, { chestId: 'o', x: 22, y: 20, astralSealReward: 1, expCrystalReward: 1 }, { chestId: 'far', x: 55, y: 55, astralSealReward: 1, expCrystalReward: 1 }] });
  const tmj = mapOf(60, 60), profile = profileOf();
  const f = C.explore.fogOf(tmj, realm, profile);
  C.explore.updateFog(f, 20, 25, 1);
  const marks = (x, y) => C.explore.mapMarkers(tmj, realm, profile, f, stateOf(x, y), [{ x: 3, y: 3 }]);
  assert.deepEqual(marks(20, 27).filter((m) => m.kind === 'chest').map((m) => m.x), [22]);
  assert.deepEqual(marks(20, 21).filter((m) => m.kind === 'chest').map((m) => m.x), [20, 22]);
  for (const kind of ['boss', 'gate', 'quest']) assert.equal(marks(20, 27).filter((m) => m.kind === kind).length, 1, kind);
});

// ------------------------------------------------------------------ vật đứng, ánh sáng

test('rào nhiều cụm rời được tách đúng; rương ẩn hiện dần khi lại gần', () => {
  const groups = C.places.barrierGroups([[1, 1], [1, 2], [9, 9], [10, 9], [1, 3]]);
  assert.deepEqual(groups.map((g) => g.length).sort(), [2, 3]);
  const ch = { hidden: true };
  assert.equal(C.places.chestReveal(ch, false, 8), 0);
  assert.equal(C.places.chestReveal(ch, false, 1), 1);
  assert.ok(C.places.chestReveal(ch, false, 2.8) > 0 && C.places.chestReveal(ch, false, 2.8) < 1);
  assert.equal(C.places.chestReveal(ch, true, 50), 1);
});

test('quầng sáng, bóng, chữ giữ nguyên độ mờ của bên gọi', () => {
  const ctx = fakeCanvas().getContext('2d');
  ctx.globalAlpha = 0.5;
  drawnImages = [];
  C.light.drawGlow(ctx, 10, 10, 20, [255, 0, 0], 0.4);
  assert.ok(Math.abs(drawnImages.at(-1).alpha - 0.2) < 1e-9);
  C.sprites.drawShadow(ctx, 10, 10, 20, 0.5);
  C.sprites.drawText(ctx, 'abc', 10, 10, '#fff', 11, 0.5);
  assert.equal(ctx.globalAlpha, 0.5);
  C.light.drawGlow(ctx, Number.NaN, 10, 20, [255, 0, 0], 0.4);
  assert.deepEqual(badDraws, []);
});

test('màu đèn sai hoặc thiếu không làm hỏng ánh sáng', () => {
  assert.deepEqual(C.light.parseColor('#ff8040'), [255, 128, 64]);
  assert.deepEqual(C.light.parseColor('#f84'), [255, 136, 68]);
  assert.deepEqual(C.light.parseColor('rgb(1, 2, 3)'), [1, 2, 3]);
  for (const v of [undefined, '', 'xanh']) assert.equal(C.light.parseColor(v).length, 3);
});

test('trưa sáng hơn nửa đêm ở cả bảy vùng và đêm không tối đen', () => {
  const real = Date.now;
  const shade = (theme, hour) => {
    Date.now = () => { for (let ms = 1_800_000_000_000; ; ms += 5_000) if (Math.abs(S.worldClock(ms).hour - hour) < 0.2) return ms; };
    return C.light.daylightOf({ theme });
  };
  try {
    for (const { theme } of S.EXPEDITION_REALMS) {
      const noon = shade(theme, 12), night = shade(theme, 1);
      assert.ok(noon.dark < night.dark, theme);
      assert.ok(Math.max(...night.ambient) > 80, `${theme}: ${night.ambient}`);
    }
  } finally { Date.now = real; }
});

// ------------------------------------------------------------------ vẽ thử cả khung hình

const realMaps = S.EXPEDITION_REALMS.map((realm) => {
  const file = path.join(ROOT, 'database-astral-expedition/maps', realm.mapId, `${realm.mapId}.tmj`);
  return { realm, tmj: JSON.parse(fs.readFileSync(file, 'utf8')) };
});
const bareProfile = () => ({ playerId: `cu${++serial}`, heroes: {} }); // hồ sơ cũ thiếu gần hết trường
function paint(w, nowMs, extra = {}) {
  const canvas = fakeCanvas();
  canvas.clientWidth = 1600; canvas.clientHeight = 900;
  C.renderer.renderOverworldFrame({ ctx: canvas.getContext('2d'), nowMs, tmj: w.tmj, realm: w.realm, profile: w.profile, rt: w.rt, ...extra });
  const mini = fakeCanvas();
  mini.clientWidth = 234;
  C.renderer.drawMinimap({ ctx: mini.getContext('2d'), tmj: w.tmj, realm: w.realm, profile: w.profile, rt: w.rt, nowMs });
  return canvas;
}

function tourOf(w) {
  const { realm } = w;
  return [realm.spawn, realm.bossAltar, realm.exitPortal, ...realm.restAnchors, ...realm.chests, ...(realm.npcSlots ?? []), ...(realm.resourceNodes ?? []).slice(0, 6), ...(realm.loreSpots ?? []),
    ...S.EXPEDITION_WILD_PACKS.filter((p) => p.mapId === realm.mapId)].filter(Boolean);
}

for (const [name, profileMaker] of [['hồ sơ mới', profileOf], ['hồ sơ cũ thiếu trường', bareProfile]]) {
  test(`cả bảy vùng vẽ được khi KHÔNG có ảnh nào (${name})`, () => {
    badDraws.length = 0;
    const warnings = skipped(() => {
      for (const { realm, tmj } of realMaps) {
        const w = world({ realm, tmj, profile: { ...profileMaker(), currentMapId: realm.mapId }, rt: stateOf(realm.spawn.x, realm.spawn.y) });
        w.run(0.3, 1, 0);
        paint(w, w.now);
        for (const p of tourOf(w)) { w.rt.px = p.x; w.rt.py = p.y + 1; w.run(0.05, 0, 1); paint(w, w.now); }
      }
    });
    assert.deepEqual(warnings, []);
    assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
  });
}

test('cả bảy vùng vẽ được khi có đủ ảnh 8 hướng, ảnh nền đúng cỡ và lớp che', async () => {
  const sizeOf = new Map(realMaps.map(({ realm, tmj }) => [realm.mapId, [tmj.width * 32, tmj.height * 32]]));
  imageSize = (url) => {
    const terrain = /maps\/([^/]+)\/terrain/.exec(url);
    if (terrain) return sizeOf.get(terrain[1]);
    if (/occluders/.test(url)) return [512, 512];
    if (/bosses\/.*movement8/.test(url)) return [576, 768];
    if (/(heroes|npcs)\/.*movement8/.test(url)) return [384, 1536];
    if (/movement/.test(url)) return [384, 512];
    if (/nodes\//.test(url)) return [96, 48];
    return [1024, 512];
  };
  badDraws.length = 0;
  const seen = [];
  for (const { realm, tmj: source } of realMaps) {
    const tmj = { ...source, layers: [...source.layers.filter((l) => l.name !== 'occluders'), { name: 'occluders', type: 'objectgroup', width: 0, height: 0, data: [], objects: [
      { name: 'o', type: 'canopy', x: realm.spawn.x * 32 - 32, y: realm.spawn.y * 32 - 48, width: 96, height: 96, properties: [{ name: 'sx', value: 0 }, { name: 'sy', value: 0 }, { name: 'sortY', value: realm.spawn.y + 2 }] },
      { name: 'hong', type: 'canopy', x: 0, y: 0 },
    ] }] };
    await C.store.loadExpeditionImage(`maps/${realm.mapId}/terrain.png`);
    await C.store.loadExpeditionImage(`maps/${realm.mapId}/occluders.png`);
    for (const p of ['structures/rest-bonfire/rest-bonfire.png', 'structures/realm-warp-gate/realm-warp-gate.png', `structures/${realm.theme}/monuments.png`, C.store.MEADOW_LANDSCAPE_ATLAS]) await C.store.loadExpeditionImage(p);
    const w = world({ realm, tmj, profile: profileOf({ currentMapId: realm.mapId }), rt: stateOf(realm.spawn.x, realm.spawn.y) });
    const gk = realm.gatekeeperIds[0], pack = S.EXPEDITION_WILD_PACKS.find((p) => p.mapId === realm.mapId);
    for (let i = 0; i < 4; i++) { seen.push(...skipped(() => { w.run(0.1, 1, 1); paint(w, w.now); })); await new Promise((r) => setImmediate(r)); }
    for (const p of tourOf(w)) { w.rt.px = p.x; w.rt.py = p.y + 1; seen.push(...skipped(() => { w.run(0.05, 0, 1, { sprint: true }); paint(w, w.now); })); }
    // các hiệu ứng: mở rương, khai thác, quái hiện lại, leo dây
    const ch = realm.chests[0], node = realm.resourceNodes?.[0];
    for (const t of [50, 250, 600, 1500, 2100]) {
      w.rt.px = ch.x; w.rt.py = ch.y + 1;
      w.rt.chestFx = { chestId: ch.chestId, startMs: w.now - t, seal: 2, crystal: 3 };
      w.rt.respawnFx = { startMs: w.now - t / 3, ids: [gk, pack?.wildId] };
      if (node) w.rt.harvestFx = { nodeId: node.nodeId, startMs: w.now - t, gained: { khong_co: 2, wood: 1 } };
      w.rt.travel = { from: { x: ch.x, y: ch.y }, to: { x: ch.x, y: ch.y + 2 }, kind: 'rope', startedAt: w.now - t / 4 };
      seen.push(...skipped(() => { w.step(0, 0); paint(w, w.now); }));
    }
  }
  imageSize = () => undefined;
  assert.deepEqual(seen, []);
  assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
});

test('mỗi vùng vẽ được ở sáng, trưa, chiều, đêm', () => {
  const real = Date.now;
  badDraws.length = 0;
  const warnings = skipped(() => {
    try {
      for (const hour of [1, 6.5, 12, 18.3, 22]) {
        let ms = 1_800_000_000_000;
        while (Math.abs(S.worldClock(ms).hour - hour) > 0.2) ms += 5_000;
        Date.now = () => ms;
        for (const { realm, tmj } of realMaps) {
          const w = world({ realm, tmj, profile: profileOf(), rt: stateOf(realm.spawn.x, realm.spawn.y) });
          w.run(0.1, 0, 1);
          for (const t of [0, 60_000, 130_000]) paint(w, w.now + t);
        }
      }
    } finally { Date.now = real; }
  });
  assert.deepEqual(warnings, []);
  assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
});

test('ảnh nền sai cỡ: cảnh và bản đồ nhỏ đều không dùng ảnh cũ', async () => {
  imageSize = (url) => (/terrain/.test(url) ? [3200, 1152] : undefined);
  const realm = realmOf(), tmj = mapOf(60, 60);
  const old = await C.store.loadExpeditionImage(`maps/${realm.mapId}/terrain.png`);
  const w = world({ realm, tmj });
  w.run(0.1, 0, 0);
  drawnImages = [];
  paint(w, w.now);
  assert.ok(!drawnImages.some((d) => d.img === old));
  imageSize = () => undefined;
});

test('dữ liệu hỏng giữa chừng: khung hình bỏ phần hỏng, không văng lỗi ra ngoài', () => {
  const broken = [
    { realm: realmOf({ chests: undefined }) },
    { realm: realmOf({ restAnchors: undefined }) },
    { realm: realmOf({ gatekeeperIds: undefined }) },
    { realm: realmOf({ theme: 'khong_co' }) },
    { realm: realmOf({ lights: [{ x: 1, y: 1 }, { x: Number.NaN, y: 2, color: 'x', radius: 9 }] }) },
    { realm: realmOf({ npcSlots: [{}], loreSpots: [{ loreId: 'x' }], resourceNodes: [{ nodeId: 'x', kind: 'khong_co', x: 3, y: 3 }] }) },
    { tmj: { ...mapOf(60, 60), layers: [] } },
    { profile: { ...profileOf(), quests: 'hong', flags: 7, survival: 3, defeatedSinceRest: undefined } },
  ];
  for (const over of broken) {
    const w = world(over);
    skipped(() => { assert.doesNotThrow(() => { w.run(0.1, 1, 0); paint(w, w.now); }); });
  }
  const ok = world();
  const ctxCanvas = fakeCanvas();
  const ctx = ctxCanvas.getContext('2d');
  let calls = 0;
  ctx.fillRect = () => { if (++calls === 40) throw new Error('bút gãy'); };
  skipped(() => assert.doesNotThrow(() => { ok.run(0.1, 0, 0); C.renderer.renderOverworldFrame({ ctx, nowMs: ok.now, tmj: ok.tmj, realm: ok.realm, profile: ok.profile, rt: ok.rt }); }));
  assert.equal(ctx.globalAlpha, 1);
  assert.equal(ctx.globalCompositeOperation, 'source-over');
});

test('đi ngẫu nhiên 40 giây trên mỗi bản đồ thật: luôn đứng trên ô đi được', () => {
  for (const { realm, tmj } of realMaps) {
    const w = world({ realm, tmj, profile: profileOf({ currentMapId: realm.mapId, clearedGatekeepers: [...realm.gatekeeperIds] }), rt: stateOf(realm.spawn.x, realm.spawn.y) });
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const visited = new Set();
    const warnings = skipped(() => {
      for (let i = 0; i < 80; i++) {
        const [dx, dy] = EIGHT[Math.floor(rnd() * 8)];
        w.rt.immunityUntilMs = w.now + 1e6;
        w.run(0.5, dx, dy, { sprint: rnd() < 0.5, dt: 1 / 30, each: () => { assert.ok(inside(w), `${realm.mapId} ${w.rt.px},${w.rt.py}`); visited.add(`${Math.round(w.rt.px)},${Math.round(w.rt.py)}`); } });
      }
    });
    assert.deepEqual(warnings, []);
    assert.ok(visited.size > 25, `${realm.mapId}: chỉ đi được ${visited.size} ô`);
  }
});

// ------------------------------------------------------------------ khu con: cửa, cổng, bẫy, hầm tối, nền cắt mảnh, câu đố, bản đồ lớn

const ZONES = S.EXPEDITION_ZONES;
const zoneNamed = (id) => S.EXPEDITION_ZONES_BY_ID[id];
const PUZZLE_DONE = (zone) => zone.puzzles.map((p) => p.puzzleId);
/** Bản đồ thật của một khu nếu đã có file; chưa có thì dựng bãi cỏ trống đúng cỡ, có cửa ở đúng ô. */
function zoneMap(zone) {
  const file = path.join(ROOT, 'database-astral-expedition/maps', zone.zoneId, `${zone.zoneId}.tmj`);
  if (fs.existsSync(file)) return { tmj: JSON.parse(fs.readFileSync(file, 'utf8')), real: true };
  const doors = new Set(zone.puzzles.flatMap((p) => p.opensTiles ?? []).map(([x, y]) => `${x},${y}`));
  return { tmj: mapOf(zone.spec.width, zone.spec.height, (x, y) => (doors.has(`${x},${y}`) ? 7 : 1)), real: false };
}
const zoneProfile = (zone, over = {}) => profileOf({ currentMapId: zone.mapId, currentZoneId: zone.zoneId, unlockedMaps: [zone.mapId], ...over });
const gotPrompt = (w) => C.motion.findPrompt(w.rt, w.tmj, w.realm, w.profile, w.now);

test('cửa câu đố: chưa giải thì chặn, giải xong thì đi qua được', () => {
  const zone = ZONES.find((z) => z.puzzles.some((p) => p.opensTiles?.length));
  const puzzle = zone.puzzles.find((p) => p.opensTiles?.length);
  const tmj = mapOf(zone.spec.width, zone.spec.height, (x, y) => (puzzle.opensTiles.some(([a, b]) => a === x && b === y) ? 7 : 1));
  const [x, y] = puzzle.opensTiles[0];
  const keys = (p) => S.openKeys(p);
  assert.equal(C.core.isTileWalkable(tmj, x, y, zone.spec, keys(zoneProfile(zone))), false);
  assert.equal(C.core.isTileWalkable(tmj, x, y, zone.spec, keys(zoneProfile(zone, { solvedPuzzles: [puzzle.puzzleId] }))), true);
});

test('cổng, câu đố, Quán Quân: lại gần thì có lời nhắc, còn khoá thì nói rõ vì sao', () => {
  for (const zone of ZONES) {
    const { tmj } = zoneMap(zone);
    for (const solved of [[], PUZZLE_DONE(zone)]) {
      const w = world({ realm: zone.spec, tmj, profile: zoneProfile(zone, { solvedPuzzles: solved }) });
      for (const p of S.areaPortals(zone.zoneId)) {
        Object.assign(w.rt, { px: p.x, py: p.y });
        const hint = gotPrompt(w);
        assert.equal(hint?.kind, 'portal', `${p.portalId}: ${hint?.kind}`);
        assert.equal(hint.targetId, p.portalId);
        assert.equal(hint.lockedVi ?? null, S.blockedVi(w.profile, p));
      }
      for (const p of zone.puzzles) {
        Object.assign(w.rt, { px: p.x, py: p.y });
        const hint = gotPrompt(w);
        if (solved.length) assert.notEqual(hint?.kind, 'puzzle'); else { assert.equal(hint?.kind, 'puzzle', p.puzzleId); assert.equal(hint.targetId, p.puzzleId); }
      }
      if (zone.champion) {
        Object.assign(w.rt, { px: zone.champion.x, py: zone.champion.y });
        assert.equal(gotPrompt(w)?.kind, 'champion');
        assert.equal(Boolean(gotPrompt(w).lockedVi), !solved.length);
        w.profile = { ...w.profile, clearedChampions: [zone.champion.championId] };
        assert.notEqual(gotPrompt(w)?.kind, 'champion', 'hạ rồi thì không còn đứng đó');
      }
    }
  }
});

test('khu con không có bàn thờ Trùm; vùng gốc báo thiếu Ấn Lửa trước khi đánh Trùm', () => {
  const zone = ZONES[0];
  const w = world({ realm: zone.spec, tmj: zoneMap(zone).tmj, profile: zoneProfile(zone) });
  Object.assign(w.rt, { px: zone.spec.bossAltar.x, py: zone.spec.bossAltar.y });
  assert.notEqual(gotPrompt(w)?.kind, 'boss');
  for (const { realm, tmj } of realMaps) {
    const gks = [...realm.gatekeeperIds];
    const at = (over) => { const b = world({ realm, tmj, profile: profileOf({ currentMapId: realm.mapId, clearedGatekeepers: gks, ...over }) }); Object.assign(b.rt, { px: realm.bossAltar.x, py: realm.bossAltar.y }); return gotPrompt(b); };
    assert.match(at({}).lockedVi, /Ấn Lửa/);
    assert.equal(at({ clearedChampions: S.EXPEDITION_CHAMPIONS.map((c) => c.championId) })?.lockedVi, undefined);
    assert.equal(at({ clearedBosses: [realm.bossAltar.bossId] })?.lockedVi, undefined, 'hồ sơ cũ đã hạ Trùm');
  }
});

test('đàn quái: mỗi khu chỉ có đàn của mình, Quán Quân không đi lang thang', () => {
  for (const realm of S.EXPEDITION_REALMS) assert.ok(C.core.wildPacksOf(realm).every((p) => !p.zoneId));
  for (const zone of ZONES) {
    const list = C.core.wildPacksOf(zone.spec);
    assert.equal(list.length, zone.wildSpots.length, zone.zoneId);
    assert.ok(list.every((p) => p.zoneId === zone.zoneId && !/_champion$/.test(p.wildId)));
  }
});

const hazardMap = (kind, props = []) => ({ ...mapOf(60, 60), layers: [...mapOf(60, 60).layers, { name: 'hazards', type: 'objectgroup', width: 0, height: 0, data: [], objects: [{ name: 'h', type: kind, x: 20 * 32, y: 20 * 32, width: 20 * 32, height: 20 * 32, properties: props }] }] });
test('bẫy nhẹ: bùn làm chậm, dòng chảy đẩy đi nhưng không đẩy vào tường, không trừ máu', () => {
  const far = (tmj) => { const w = world({ tmj, rt: stateOf(28, 28) }); w.run(0.8, 1, 0); return w.rt.px - 28; };
  const plain = far(mapOf(60, 60)), mud = far(hazardMap('slow'));
  assert.ok(mud < plain * 0.75 && mud > plain * 0.3, `${mud} so với ${plain}`);
  const push = hazardMap('push', [{ name: 'dx', value: 1 }, { name: 'dy', value: 0 }]);
  const w = world({ tmj: push, rt: stateOf(25, 30) });
  const before = JSON.stringify(w.profile);
  w.run(0.5, 0, 0);
  assert.ok(w.rt.px > 25.3, `${w.rt.px}`);
  assert.equal(JSON.stringify(w.profile), before);
  const wall = hazardMap('push', [{ name: 'dx', value: 1 }]);
  for (let y = 0; y < 60; y++) wall.layers[0].data[y * 60 + 33] = 4;
  const stuck = world({ tmj: wall, rt: stateOf(31, 30) });
  stuck.run(3, 0, 0, { each: () => assert.ok(inside(stuck)) });
  // đi ngược dòng vẫn thoát ra được
  const out = world({ tmj: push, rt: stateOf(22, 30) });
  out.run(2, -1, 0);
  assert.ok(out.rt.px < 20, `không thoát được: ${out.rt.px}`);
});

test('sương riêng từng khu: đi trong khu không làm lộ vùng gốc, hầm tối nhìn gần hơn', () => {
  const [wilds, dungeon] = [ZONES.find((z) => z.kind === 'wilds'), ZONES.find((z) => z.kind === 'dungeon')];
  const base = S.EXPEDITION_REALMS_BY_ID[wilds.mapId];
  const who = `suong${++serial}`;
  const count = (f) => f.seen.reduce((n, v) => n + (v ? 1 : 0), 0);
  const see = (realm, profile, tmj) => { const f = C.explore.fogOf(tmj, realm, profile); C.explore.updateFog(f, 40, 40, 1000); return count(f); };
  const a = see(wilds.spec, zoneProfile(wilds, { playerId: who }), mapOf(90, 90));
  const b = see(dungeon.spec, zoneProfile(dungeon, { playerId: who }), mapOf(90, 90));
  assert.ok(b < a, `hầm ${b}, ngoài trời ${a}`);
  assert.equal(count(C.explore.fogOf(mapOf(90, 90), base, profileOf({ playerId: who }))), 0);
});

test('hầm luôn tối dù giữa trưa; ngoài trời theo giờ', () => {
  const real = Date.now;
  try {
    for (let ms = 1_800_000_000_000; ; ms += 5_000) if (Math.abs(S.worldClock(ms).hour - 12) < 0.2) { Date.now = () => ms; break; }
    for (const zone of ZONES) {
      const day = C.areas.areaDaylight(zone.spec);
      if (zone.kind === 'dungeon') { assert.ok(day.dark > 0.8); assert.ok(Math.max(...day.ambient) > 80, 'vẫn phải nhìn thấy đường'); } else assert.ok(day.dark < 0.5, zone.zoneId);
    }
  } finally { Date.now = real; }
});

test('nền khu lớn được cắt mảnh: chỉ nạp mảnh quanh người chơi, rời khu thì bỏ', async () => {
  const zone = ZONES.find((z) => Math.max(z.spec.width, z.spec.height) > 128);
  const tmj = mapOf(zone.spec.width, zone.spec.height);
  const asked = new Set();
  imageSize = (url) => {
    const m = /maps\/([^/]+)\/terrain-(\d+)-(\d+)\.png/.exec(url);
    if (!m) return undefined;
    asked.add(`${m[2]}-${m[3]}`);
    return [Math.min(1024, tmj.width * 32 - m[2] * 1024), Math.min(1024, tmj.height * 32 - m[3] * 1024)];
  };
  C.areas.terrainPieces(zone.spec, tmj, 0, 0, 1088, 608);
  await new Promise((r) => setImmediate(r));
  const pieces = C.areas.terrainPieces(zone.spec, tmj, 0, 0, 1088, 608);
  assert.ok(pieces.length >= 2 && asked.size <= 4, `${pieces.length} mảnh, hỏi ${[...asked]}`);
  for (const p of pieces) assert.ok(p.tmj.width <= 32 && p.tmj.layers[0].data.length === p.tmj.width * p.tmj.height);
  assert.equal(C.areas.readyPieces(zone.zoneId, zone.spec, tmj).length, pieces.length);
  const other = ZONES.find((z) => z !== zone).spec;
  C.areas.terrainPieces(other, mapOf(other.width, other.height), 0, 0, 100, 100);
  assert.equal(C.areas.readyPieces(zone.zoneId, zone.spec, tmj).length, 0, 'rời khu thì bỏ ảnh');
  imageSize = () => undefined;
  await new Promise((r) => setImmediate(r));
});

for (const withArt of [false, true]) {
  test(`cả 14 khu vẽ được ${withArt ? 'khi có đủ ảnh' : 'khi KHÔNG có ảnh nào'}, kể cả bản đồ nhỏ`, async () => {
    badDraws.length = 0;
    const maps = ZONES.map((zone) => ({ zone, ...zoneMap(zone) }));
    const sizeOf = new Map(maps.map(({ zone, tmj }) => [zone.zoneId, [tmj.width * 32, tmj.height * 32]]));
    imageSize = withArt ? (url) => {
      const piece = /maps\/([^/]+)\/terrain-(\d+)-(\d+)\.png/.exec(url);
      if (piece && sizeOf.has(piece[1])) { const [W, H] = sizeOf.get(piece[1]); return [Math.min(1024, W - piece[2] * 1024), Math.min(1024, H - piece[3] * 1024)]; }
      const whole = /maps\/([^/]+)\/terrain\.png/.exec(url);
      if (whole && sizeOf.has(whole[1])) return sizeOf.get(whole[1]);
      if (/zone-kit\/portal/.test(url)) return [480, 96];
      if (/zone-kit\/door/.test(url)) return [32, 56];
      if (/movement8/.test(url)) return [384, 1536];
      if (/movement/.test(url)) return [384, 512];
      return [1024, 512];
    } : () => undefined;
    const seen = [];
    for (const { zone, tmj } of maps) {
      for (const solved of [[], PUZZLE_DONE(zone)]) {
        const w = world({ realm: zone.spec, tmj, profile: zoneProfile(zone, { solvedPuzzles: solved }), rt: stateOf(zone.spec.spawn.x, zone.spec.spawn.y) });
        const tour = [zone.spec.spawn, ...zone.portals, ...zone.puzzles, zone.champion, ...zone.spec.restAnchors, ...zone.spec.chests, ...(zone.spec.lights ?? []).slice(0, 4), ...zone.wildSpots.slice(0, 3),
          ...zone.puzzles.flatMap((p) => (p.opensTiles ?? []).slice(0, 1).map(([x, y]) => ({ x, y })))].filter(Boolean);
        for (const p of tour) {
          Object.assign(w.rt, { px: p.x, py: p.y });
          w.rt.immunityUntilMs = w.now + 1e6;
          seen.push(...skipped(() => { w.run(0.04, 0, 1); paint(w, w.now); }));
        }
        for (const puzzle of zone.puzzles) for (const t of [10, 300, 900, 1800]) {
          Object.assign(w.rt, { px: puzzle.x, py: puzzle.y + 1, puzzleFx: { puzzleId: puzzle.puzzleId, startMs: w.now - t } });
          seen.push(...skipped(() => paint(w, w.now)));
        }
        await new Promise((r) => setImmediate(r));
      }
    }
    imageSize = () => undefined;
    assert.deepEqual([...new Set(seen)], []);
    assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
  });
}

test('câu đố chơi trên bản đồ: bàn nằm gọn trong bản đồ, vẽ được từ lúc mở tới lúc giải xong', () => {
  badDraws.length = 0;
  const seen = [];
  for (const kind of S.FIELD_PUZZLES) for (const level of [1, 5]) for (const at of [[2, 2], [50, 50], [58, 57]]) {
    const spec = { puzzleId: `x_${kind}_${level}`, zoneId: 'z', kind, level, seed: 31, x: at[0], y: at[1], titleVi: '', hintVi: '' };
    const w = world({ rt: stateOf(Math.min(57, at[0]), Math.min(57, at[1])) });
    let state = S.makePuzzle(spec);
    const board = C.field.openBoard(spec, state, w.tmj, w.now);
    const { w: bw, h: bh } = state;
    assert.ok(board.x >= 0 && board.y >= 0 && board.x + bw <= w.tmj.width && board.y + bh <= w.tmj.height, `${kind} ${at}`);
    w.rt.board = board;
    seen.push(...skipped(() => { w.run(0.1, 0, 0); paint(w, w.now); }));
    for (const m of S.puzzleRules(kind).solve(state)) {
      state = S.applyPuzzleMove(kind, state, m);
      C.field.moveBoard(board, state, m, w.now);
      assert.ok(board.moveMs <= 420);
      w.now += 60;
      seen.push(...skipped(() => paint(w, w.now)));
      w.now += 400;
    }
    assert.ok(S.puzzleRules(kind).solved(board.state));
    C.field.moveBoard(board, null, 1, w.now); // va tường
    board.solvedAt = w.now;
    for (const t of [40, 300, 900]) { w.now += t; seen.push(...skipped(() => paint(w, w.now))); }
  }
  assert.deepEqual([...new Set(seen)], []);
  assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
});

test('bảng câu đố: mọi loại × 5 mức vẽ được ở mọi lúc, phím đi tới được mọi chỗ bấm, chỗ bấm nằm trong bàn', () => {
  badDraws.length = 0;
  for (const kind of S.PUZZLE_KINDS.filter((k) => !S.FIELD_PUZZLES.includes(k))) for (const level of [1, 2, 3, 4, 5]) {
    const spec = { puzzleId: `y_${kind}_${level}`, zoneId: 'z', kind, level, seed: 77 + level, x: 5, y: 5, titleVi: '', hintVi: '' };
    const s = new C.session.PuzzleSession(spec);
    const draw = (prev, now, over = {}) => C.pdraw.paintPuzzle(kind, {
      ctx: fakeCanvas().getContext('2d'), theme: 'meadow', nowMs: now, state: s.state, prev, movedAt: now - 60, lastMove: s.moves.at(-1) ?? -1, cursor: spots()[0].id, hint: s.hint?.cells ?? [], hintMoves: s.hint?.moves ?? [],
      badAt: -1e9, solvedAt: -1, showAt: 0, held: -1, calm: false, ...over,
    });
    const spots = () => C.pdraw.hotspots(kind, s.state);
    const list = spots();
    assert.equal(new Set(list.map((h) => h.id)).size, list.length);
    for (const h of list) assert.ok(h.x >= 0 && h.y >= 0 && h.x + h.w <= C.pdraw.BOARD_W && h.y + h.h <= C.pdraw.BOARD_H, `${kind} ${level} ${h.id}`);
    // hai chỗ bấm không được trùng tâm
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const d = Math.hypot(list[i].x + list[i].w / 2 - list[j].x - list[j].w / 2, list[i].y + list[i].h / 2 - list[j].y - list[j].h / 2);
      assert.ok(d >= 12, `${kind} mức ${level}: ${list[i].id} và ${list[j].id} cách ${d.toFixed(0)} px`);
    }
    const byArrow = new Set([list[0].id]);
    for (const id of byArrow) for (let d = 0; d < 4; d++) byArrow.add(C.pdraw.nextHotspot(list, id, d));
    assert.ok(byArrow.size >= list.length * 0.85, `${kind} mức ${level}: mũi tên chỉ tới ${byArrow.size}/${list.length} chỗ`);
    const reach = new Set([list[0].id]);
    for (const id of reach) for (let d = -1; d < 4; d++) reach.add(C.pdraw.nextHotspot(list, id, d));
    assert.equal(reach.size, list.length, `${kind} mức ${level}: phím không tới được ${list.filter((h) => !reach.has(h.id)).map((h) => h.id)}`);
    draw(s.state, 500);
    for (const tier of [1, 2, 3]) { const h = s.ask(); assert.equal(h.tier, tier); draw(s.state, 900 + tier * 100); }
    let now = 2000;
    for (const m of S.puzzleRules(kind).solve(s.state)) {
      const prev = s.state;
      assert.equal(s.play(m), true);
      now += 130;
      draw(prev, now);
    }
    assert.equal(s.solved, true, kind);
    draw(s.state, now + 500, { solvedAt: now });
    assert.ok(S.verifyPuzzle(spec, s.attempt()));
  }
  assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
});

test('cân thăng bằng: bấm quả rồi bấm móc thì treo, bấm quả đang treo hai lần thì gỡ', () => {
  const spec = { puzzleId: 'can', zoneId: 'z', kind: 'balance_weights', level: 3, seed: 5, x: 5, y: 5, titleVi: '', hintVi: '' };
  const s = new C.session.PuzzleSession(spec);
  const find = (act, pick = () => true) => C.pdraw.hotspots('balance_weights', s.state).find((h) => h.act === act && pick(h));
  const weight = find('weight');
  const r1 = C.pdraw.balanceTap(s.state, -1, weight);
  assert.deepEqual(r1, { move: -1, held: weight.index });
  const hook = find('hook', (h) => !s.state.place.includes(h.index));
  const r2 = C.pdraw.balanceTap(s.state, r1.held, hook);
  assert.ok(s.play(r2.move));
  assert.equal(s.state.place[weight.index], hook.index);
  const r3 = C.pdraw.balanceTap(s.state, -1, hook);
  assert.deepEqual(r3, { move: -1, held: weight.index });
  const r4 = C.pdraw.balanceTap(s.state, r3.held, hook);
  assert.ok(s.play(r4.move));
  assert.ok(s.state.place[weight.index] < 0);
});

test('lượt chơi: lùi, làm lại, mở lại chơi tiếp; đi quá nhiều nước thì tự làm lại chứ không kẹt', () => {
  const spec = { puzzleId: 'luot', zoneId: 'z', kind: 'lights_out', level: 2, seed: 9, x: 5, y: 5, titleVi: '', hintVi: '' };
  const s = C.session.sessionOf(spec);
  const start = JSON.stringify(s.state);
  s.play(0); s.play(1);
  assert.equal(C.session.sessionOf(spec), s, 'đóng rồi mở lại vẫn chơi tiếp');
  s.undo(); s.undo();
  assert.equal(JSON.stringify(s.state), start);
  assert.equal(s.undo(), false);
  for (let i = 0; i < S.PUZZLE_MAX_MOVES * 2 && !s.solved; i++) s.play(0);
  assert.ok(s.moves.length < S.PUZZLE_MAX_MOVES);
  assert.ok(s.resets >= 1);
  s.reset();
  assert.equal(JSON.stringify(s.state), start);
  C.session.forgetSession(spec.puzzleId);
  assert.notEqual(C.session.sessionOf(spec), s);
});

test('bản đồ lớn: chỉ hiện chỗ đã thấy; trạm đã nghỉ luôn hiện; khu con không có Trùm', () => {
  const zone = ZONES.find((z) => z.kind === 'dungeon');
  const { tmj } = zoneMap(zone);
  const none = new Uint8Array(tmj.width * tmj.height), all = new Uint8Array(tmj.width * tmj.height).fill(1);
  const profile = zoneProfile(zone);
  assert.deepEqual(C.bigmap.worldMarkers(zone.spec, profile, none, tmj.width), []);
  const full = C.bigmap.worldMarkers(zone.spec, profile, all, tmj.width);
  assert.equal(full.filter((m) => m.kind === 'puzzle').length, zone.puzzles.length);
  assert.equal(full.filter((m) => m.kind === 'champion').length, 1);
  assert.equal(full.filter((m) => m.kind === 'boss').length, 0);
  const rested = zoneProfile(zone, { flags: { [S.anchorFlag(zone.spec.restAnchors[0].anchorId)]: true } });
  assert.deepEqual(C.bigmap.worldMarkers(zone.spec, rested, none, tmj.width).map((m) => m.kind), ['anchor']);
});

test('khu có bản đồ thật: mọi thứ cần tới đều đi bộ tới được khi đã giải hết câu đố, và đi ngẫu nhiên không kẹt', () => {
  let checked = 0;
  for (const zone of ZONES) {
    const { tmj, real } = zoneMap(zone);
    if (!real) continue;
    checked++;
    assert.equal(tmj.width, zone.spec.width, zone.zoneId);
    assert.equal(tmj.height, zone.spec.height, zone.zoneId);
    const keysDone = S.openKeys(zoneProfile(zone, { solvedPuzzles: PUZZLE_DONE(zone), clearedChampions: S.EXPEDITION_CHAMPIONS.map((c) => c.championId), clearedGatekeepers: S.EXPEDITION_REALMS.flatMap((r) => r.gatekeeperIds) }));
    const cells = C.core.accessibleCells(tmj, zone.spec, keysDone);
    const near = (p, reach = 1) => { for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (cells.has((Math.round(p.y) + dy) * tmj.width + Math.round(p.x) + dx)) return true; return false; };
    for (const [name, list] of [['cổng', zone.portals], ['câu đố', zone.puzzles], ['Quán Quân', [zone.champion]], ['trạm', zone.spec.restAnchors], ['rương', zone.spec.chests], ['đàn quái', zone.wildSpots], ['điểm khai thác', zone.spec.resourceNodes ?? []], ['bia', zone.spec.loreSpots ?? []]]) {
      for (const p of list.filter(Boolean)) assert.ok(near(p), `${zone.zoneId}: không tới được ${name} ở ${p.x},${p.y}`);
    }
    for (const p of zone.puzzles) for (const [x, y] of p.opensTiles ?? []) assert.equal(tmj.layers[0].data[y * tmj.width + x], 7, `${zone.zoneId}: ô cửa ${x},${y} không phải cửa`);
    const w = world({ realm: zone.spec, tmj, profile: zoneProfile(zone, { solvedPuzzles: PUZZLE_DONE(zone) }), rt: stateOf(zone.spec.spawn.x, zone.spec.spawn.y) });
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const keys = S.openKeys(w.profile);
    for (let i = 0; i < 40; i++) {
      const [dx, dy] = EIGHT[Math.floor(rnd() * 8)];
      w.rt.immunityUntilMs = w.now + 1e6;
      w.run(0.5, dx, dy, { dt: 1 / 30, each: () => assert.ok(C.core.isTileWalkable(tmj, Math.round(w.rt.px), Math.round(w.rt.py), zone.spec, keys), `${zone.zoneId} ${w.rt.px},${w.rt.py}`) });
    }
  }
  console.log(`# khu đã có bản đồ thật: ${checked}/${ZONES.length}`);
});

test('mở bàn câu đố ở sát mép bản đồ: bàn nằm giữa phần trống bên trái; đóng bàn thì camera về trong bản đồ', () => {
  for (const at of [[1, 1], [58, 58], [30, 30]]) {
    const spec = { puzzleId: 'cam', zoneId: 'z', kind: 'push_blocks', level: 5, seed: 3, x: at[0], y: at[1], titleVi: '', hintVi: '' };
    const w = world({ rt: stateOf(at[0], at[1]) });
    w.rt.board = C.field.openBoard(spec, S.makePuzzle(spec), w.tmj, w.now);
    const sim = C.core.simOf(w.rt), mid = C.field.boardCenter(w.rt.board);
    const cam = () => C.camera.stepCamera(sim, w.rt, 1 / 60, 1088, 608, 60 * 32, 60 * 32, w.rt.board && mid, Boolean(w.rt.board));
    let c;
    for (let i = 0; i < 240; i++) c = cam();
    const half = (w.rt.board.state.w * 32) / 2;
    assert.ok(mid.x - c.x - half > 0 && mid.x - c.x + half < 1088 * 0.66, `${at}: bàn ở ${mid.x - c.x}`);
    assert.ok(Math.abs(mid.y - c.y - 304) < 40, `${at}: ${mid.y - c.y}`);
    w.rt.board = undefined;
    for (let i = 0; i < 240; i++) c = cam();
    assert.ok(c.x >= 0 && c.y >= 0 && c.x <= 60 * 32 - 1088 && c.y <= 60 * 32 - 608);
  }
});

test('hiệu ứng một lần: nghỉ, thắp trạm, đọc bia, xong nhiệm vụ, giải đố, qua cổng, rương ẩn, đánh lén; mỗi việc chỉ phát một lần', () => {
  const { worldFx } = C.pixelworld;
  const kept = { ...worldFx };
  let played = [];
  Object.assign(worldFx, { spawnTile: (id) => played.push(id), spawn: (id) => played.push(id), loop: () => {} });
  try {
    const zone = ZONES.find((z) => z.spec.loreSpots?.length && z.spec.restAnchors.length) ?? ZONES[0];
    const realm = { ...zone.spec, chests: [{ chestId: 'an', x: 30, y: 30, hidden: true, astralSealReward: 1, expCrystalReward: 1 }] };
    const rt = stateOf(5, 5);
    let p = zoneProfile(zone, { flags: {}, quests: {} });
    const step = (over) => { p = { ...p, ...over }; played = []; for (let i = 0; i < 3; i++) C.moments.watchMoments(p, realm, rt); return played; };
    assert.deepEqual(step({}), [], 'lần xem đầu không phát gì');
    const anchor = realm.restAnchors[0];
    assert.deepEqual(step({ flags: { [S.anchorFlag(anchor.anchorId)]: true }, lastRest: { at: 50, anchorId: anchor.anchorId, respawned: 0 } }), ['anchor-light', 'rest-heal']);
    assert.deepEqual(step({ lastRest: { at: 90, anchorId: anchor.anchorId, respawned: 0 } }), ['rest-heal']);
    if (realm.loreSpots?.length) assert.deepEqual(step({ flags: { ...p.flags, [S.loreFlag(realm.loreSpots[0].loreId)]: true } }), ['lore-read']);
    assert.deepEqual(step({ quests: { q1: { status: 'done', stage: 1, counts: {}, startedAt: 1 } } }), ['quest-complete']);
    assert.deepEqual(step({ solvedPuzzles: [zone.puzzles[0].puzzleId] }), ['torch-ignite']);
    played = [];
    Object.assign(rt, { px: 30, py: 31 });
    for (let i = 0; i < 4; i++) C.moments.watchMoments(p, realm, rt);
    assert.deepEqual(played, ['secret-found']);
    // sang khu khác: chỉ phát khi đứng ở cổng, không phát lại chuyện cũ
    const other = ZONES.find((z) => z !== zone && z.mapId === zone.mapId);
    Object.assign(rt, { px: other.portals[0].x, py: other.portals[0].y });
    played = [];
    C.moments.watchMoments({ ...p, currentZoneId: other.zoneId }, other.spec, rt);
    assert.deepEqual(played, ['portal-burst']);
    played = [];
    C.moments.contactFx({ kind: 'wild', targetId: 'x', approach: 'ambush' }, rt);
    C.moments.contactFx({ kind: 'wild', targetId: 'x' }, rt);
    C.moments.contactFx(undefined, rt);
    assert.deepEqual(played, ['sneak-strike']);
  } finally { Object.assign(worldFx, kept); }
});

test('hiệu ứng phát mãi: trạm đã nghỉ có lửa, bệ giải được có cột chữ, tinh thể ngân; sao băng chỉ ban đêm', () => {
  const { worldFx } = C.pixelworld;
  const kept = { ...worldFx };
  let loops = [], once = [];
  Object.assign(worldFx, { loop: (id) => loops.push(id), spawn: (id) => once.push(id), spawnTile: (id) => once.push(id) });
  try {
    const zone = ZONES.find((z) => z.puzzles.some((p) => !p.requiresPuzzles?.length));
    const anchor = zone.spec.restAnchors[0];
    const realm = { ...zone.spec, resourceNodes: [{ nodeId: 'tt', kind: 'crystal', x: 8, y: 8 }] };
    const view = { camX: 0, camY: 0, viewW: zone.spec.width * 32, viewH: zone.spec.height * 32, nowMs: 5, night: false, questFeet: [{ x: 4, y: 4 }] };
    const run = (over, v = {}) => { loops = []; once = []; C.moments.loopMoments(zoneProfile(zone, over), realm, stateOf(anchor.x, anchor.y + 1), { ...view, ...v }); return loops; };
    const fresh = run({});
    assert.ok(!fresh.includes('campfire'), 'trạm chưa nghỉ thì chưa cháy to');
    for (const id of ['crystal-hum', 'rune-pillar', 'quest-marker']) assert.ok(fresh.includes(id), id);
    const rested = run({ flags: { [S.anchorFlag(anchor.anchorId)]: true } });
    assert.ok(rested.includes('campfire') && rested.includes('anchor-glow'));
    assert.ok(!run({ solvedPuzzles: PUZZLE_DONE(zone) }).includes('rune-pillar'), 'giải hết thì hết cột chữ');
    assert.ok(run({}, { camX: 1e6 }).length === 0, 'ngoài màn hình thì không gọi');
    for (let i = 1; i < 12; i++) { run({}, { nowMs: i * 9000 + 1 }); assert.deepEqual(once, []); }
    let stars = 0;
    for (let i = 20; i < 40; i++) { run({}, { nowMs: i * 9000 + 1, night: true }); stars += once.length; assert.ok(once.every((id) => id === 'weather-falling-star')); }
    assert.ok(stars > 4 && stars < 20, `${stars}`);
  } finally { Object.assign(worldFx, kept); }
});
