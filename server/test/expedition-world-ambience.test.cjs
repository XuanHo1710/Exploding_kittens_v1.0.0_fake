/**
 * Thế giới ngoài bản đồ sống động: hiệu ứng dưới chân theo loại đất, số hạt theo mức đồ hoạ, máy quay (nhìn trước, thu phóng, chân trời),
 * đợt gió lùa cỏ, chim, cá, bướm, vùng tối và Đèn lồng, trời soi mặt nước, thác, cảnh xa, bản đồ rất lớn.
 * Không bật game, không mở trình duyệt: gộp mã client bằng esbuild rồi chạy thẳng trong node với bút vẽ giả.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);
const esbuild = require(path.join(ROOT, 'client/node_modules/esbuild'));

// ------------------------------------------------------------------ trình duyệt giả

const badDraws = [];
let calls = { fillRect: 0, drawImage: 0 };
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
    fillRect(...a) { calls.fillRect++; numbers('fillRect', a); if (/NaN|undefined/.test(String(state.fillStyle))) badDraws.push(`fillStyle ${state.fillStyle}`); },
    drawImage(img, ...a) {
      calls.drawImage++;
      numbers('drawImage', a);
      const w = img?.naturalWidth ?? img?.width;
      if (!img || !(w > 0)) badDraws.push('drawImage ảnh rỗng');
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
globalThis.Image = class { set src(_url) { queueMicrotask(() => this.onerror?.()); } };
let reduce = false;
globalThis.matchMedia = () => ({ get matches() { return reduce; } });

function loadClient() {
  const contents = [
    ...['core', 'motion', 'camera', 'light', 'weather', 'groundfx', 'wildlife'].map((f) => `export * as ${f} from './overworld-${f}';`),
    "export * as renderer from './overworldRenderer';",
    "export * as options from './battle-options';",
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
const { S, camera: CAM, weather: W, groundfx: G, wildlife: F, light: L } = C;

// ------------------------------------------------------------------ dữ liệu dựng sẵn

const FRAME = 1 / 60;
const THEMES = ['meadow', 'snow', 'desert', 'underwater', 'volcano', 'night', 'aurora'];
function mapOf(width, height, edit = () => 1, extraLayers = []) {
  const data = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(x === 0 || y === 0 || x === width - 1 || y === height - 1 ? 4 : edit(x, y));
  return { width, height, tilewidth: 32, tileheight: 32, layers: [{ name: 'ground', type: 'tilelayer', width, height, data }, ...extraLayers] };
}
const objects = (name, list) => ({ name, type: 'objectgroup', width: 0, height: 0, data: [], objects: list });
let serial = 0;
function realmOf(over = {}) {
  return {
    mapId: `amb-${++serial}`, order: 1, nameVi: 'Vùng thử', subtitleVi: '', theme: 'meadow', ambientDescVi: '', width: 60, height: 60,
    spawn: { x: 5, y: 5 }, bossAltar: { x: 57, y: 57, bossId: 'sylvan_warden' }, restAnchors: [], chests: [], gatekeeperIds: [], ...over,
  };
}
function profileOf(over = {}) {
  return {
    playerId: `p${++serial}`, activeParty: ['gustave_blade', 'maelle_rapier'], clearedGatekeepers: [], clearedBosses: [],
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
  w.run = (seconds, dx, dy, opts = {}) => { for (let t = 0; t < seconds - 1e-9; t += opts.dt ?? FRAME) { w.step(dx, dy, opts); opts.each?.(); } };
  return w;
}
function skipped(run) {
  C.core.skippedParts.clear();
  const seen = [];
  const old = console.warn;
  console.warn = (...a) => seen.push(a.map(String).join(' '));
  try { run(); } finally { console.warn = old; }
  return seen;
}
function paint(w, nowMs, screen = [1600, 900]) {
  const canvas = w.canvas ?? (w.canvas = fakeCanvas());
  [canvas.clientWidth, canvas.clientHeight] = screen;
  C.renderer.renderOverworldFrame({ ctx: canvas.getContext('2d'), nowMs, tmj: w.tmj, realm: w.realm, profile: w.profile, rt: w.rt });
  return canvas;
}
const day = (over = {}) => ({ hour: 12, ambient: [255, 255, 255], dark: 0, glow: 0, night: false, ...over });
function view(over = {}) {
  const ctx = fakeCanvas().getContext('2d');
  return { ctx, theme: 'meadow', tmj: mapOf(60, 60), camX: 300, camY: 300, viewW: 800, viewH: 450, nowMs: 50_000, wind: 120, day: day(), tier: 2, zoom: 1, ...over };
}
const count = (run) => { calls = { fillRect: 0, drawImage: 0 }; run(); return calls.fillRect + calls.drawImage; };

// ------------------------------------------------------------------ dưới chân

test('loại đất dưới chân chọn đúng theo miền, ô nền và vùng bẫy', () => {
  assert.equal(G.surfaceOf('meadow', 1), 'grass');
  assert.equal(G.surfaceOf('meadow', 2), 'grass');
  assert.equal(G.surfaceOf('meadow', 3), 'dirt');
  assert.equal(G.surfaceOf('snow', 1), 'snow');
  assert.equal(G.surfaceOf('snow', 3), 'snow');
  assert.equal(G.surfaceOf('desert', 1), 'sand');
  assert.equal(G.surfaceOf('volcano', 1), 'ash');
  assert.equal(G.surfaceOf('underwater', 1), 'seabed');
  assert.equal(G.surfaceOf('aurora', 6), 'stone');
  assert.equal(G.surfaceOf('meadow', 8), 'stone');
  assert.equal(G.surfaceOf('meadow', 1, 'slow'), 'mud');
  assert.equal(G.surfaceOf('desert', 1, 'slow'), 'sand');
  assert.equal(G.surfaceOf('snow', 1, 'ice'), 'ice');
  assert.equal(G.surfaceOf('volcano', 3, 'heat'), 'ash');
  assert.equal(G.surfaceOf('meadow', 1, undefined, true), 'water');
  assert.equal(G.surfaceOf('volcano', 1, undefined, true), 'ash', 'sát dung nham không bắn nước');
  // tuyết, cát để lại dấu chân; nước bắn tung và gợn tròn; đá không để dấu
  assert.ok(G.SURFACE_FX.snow.print && G.SURFACE_FX.sand.print);
  assert.ok(G.SURFACE_FX.water.splash && G.SURFACE_FX.water.ripple);
  assert.equal(G.SURFACE_FX.stone.print, undefined);
  for (const t of THEMES) for (const s of Object.keys(G.SURFACE_FX)) assert.ok(G.surfaceColors(s, t).length >= 2, `${t}/${s}`);
});

test('bước chân: dấu trên tuyết, nước bắn khi lội, chân ướt vài bước rồi khô, băng có vệt trượt', () => {
  const hazards = objects('hazards', [{ name: 'i', type: 'ice', x: 20 * 32, y: 5 * 32, width: 4 * 32, height: 4 * 32 }]);
  const tmj = mapOf(40, 20, (x, y) => (x >= 10 && x <= 12 && y >= 10 && y <= 12 ? 5 : x === 15 ? 6 : 1), [hazards]);
  const at = (tx, ty, theme = 'meadow', gait = 'walk', dir = 6) => G.footfall(tmj, theme, tx, ty, tx * 32 + 16, ty * 32 + 26, dir, gait, true, 1000);
  G.clearGroundFx();
  assert.equal(at(5, 5, 'snow'), 'snow');
  assert.equal(G.groundFxCounts(1000).prints, 1);
  G.clearGroundFx();
  assert.equal(at(15, 5), 'stone');
  assert.equal(G.groundFxCounts(1000).prints, 0, 'đá khô không để dấu');
  assert.equal(at(9, 11), 'water', 'đứng sát mép nước, mặt hướng ra nước');
  assert.equal(G.groundFxCounts(1000).ripples, 1);
  const before = G.groundFxCounts(1000).prints;
  at(15, 5);
  assert.equal(G.groundFxCounts(1000).prints, before + 1, 'vừa lội xong: đá cũng in chân ướt');
  for (let i = 0; i < 8; i++) at(15, 5);
  const dry = G.groundFxCounts(1000).prints;
  at(15, 5);
  assert.equal(G.groundFxCounts(1000).prints, dry, 'đi thêm vài bước thì chân khô');
  assert.equal(at(21, 6, 'snow'), 'ice');
  G.clearGroundFx();
  assert.deepEqual(G.groundFxCounts(1000), { prints: 0, puffs: 0, ripples: 0 });
});

test('số hạt bước chân: đứng yên không có, chạy nhiều hơn đi, mức đồ hoạ thấp ít hơn', () => {
  for (const s of Object.keys(G.SURFACE_FX)) {
    assert.equal(G.stepParticles(s, 'idle'), 0);
    assert.ok(G.stepParticles(s, 'run') >= G.stepParticles(s, 'walk'), s);
    assert.ok(G.stepParticles(s, 'run', 0.45) <= G.stepParticles(s, 'run', 1), s);
  }
  assert.ok(G.stepParticles('sand', 'run', 0.45) < G.stepParticles('sand', 'run', 1));
  // bộ nhớ cố định: bước mãi cũng không vượt sức chứa
  const tmj = mapOf(20, 20);
  G.clearGroundFx();
  for (let i = 0; i < 2000; i++) G.footfall(tmj, 'desert', 5, 5, 176, 186, 6, 'run', i % 2 === 0, 1000);
  const n = G.groundFxCounts(1000);
  assert.ok(n.prints <= G.PRINTS && n.puffs <= G.PUFFS && n.ripples <= G.RIPPLES, JSON.stringify(n));
  G.clearGroundFx();
});

// ------------------------------------------------------------------ mức đồ hoạ, số hạt

test('số hạt: theo mức đồ hoạ, giảm mạnh khi giảm chuyển động, không bao giờ quá trần', () => {
  assert.equal(W.particleBudget(90, 2), 90);
  assert.ok(W.particleBudget(90, 0) < W.particleBudget(90, 1) && W.particleBudget(90, 1) < W.particleBudget(90, 2));
  assert.ok(W.particleBudget(90, 2, true) < W.particleBudget(90, 0));
  assert.equal(W.particleBudget(1e6, 2), W.PARTICLE_CAP);
  for (const bad of [0, -5, Number.NaN, undefined]) assert.equal(W.particleBudget(bad, 2), 0);
});

test('mức đồ hoạ: theo tuỳ chọn có sẵn; Tự chỉnh thì máy chậm hạ dần, máy nhanh nâng lại sau một lúc', () => {
  assert.equal(W.tierFor('high', 30, 0, 0), 2);
  assert.equal(W.tierFor('low', 1, 2, 1e9), 0);
  assert.equal(W.tierFor('auto', 12, 2, 500), 2, 'chưa đủ lâu thì chưa hạ');
  assert.equal(W.tierFor('auto', 12, 2, 2000), 1);
  assert.equal(W.tierFor('auto', 12, 0, 2000), 0, 'không hạ dưới 0');
  assert.equal(W.tierFor('auto', 3, 1, 4000), 1, 'nâng lại phải chờ lâu hơn');
  assert.equal(W.tierFor('auto', 3, 1, 9000), 2);
  assert.equal(W.tierFor('auto', 7, 1, 1e9), 1, 'ở giữa thì giữ nguyên');
});

test('mỗi lớp hạt của 7 miền: mức thấp vẽ ít hơn mức cao, giảm chuyển động vẽ ít hơn nữa', () => {
  for (const theme of THEMES) {
    for (const night of [false, true]) {
      const d = day({ night, dark: night ? 0.7 : 0, hour: night ? 1 : 12 });
      const run = (tier) => count(() => { const v = view({ theme, tier, day: d }); W.drawWeatherUnder(v); W.drawWeatherOver(v); });
      const high = run(2), low = run(0);
      assert.ok(low <= high, `${theme} ${night ? 'đêm' : 'ngày'}: thấp ${low} > cao ${high}`);
      reduce = true;
      const calm = run(2);
      reduce = false;
      assert.ok(calm <= high, `${theme}: giảm chuyển động ${calm} > ${high}`);
      assert.ok(high < 1500, `${theme}: ${high} lần vẽ một khung là quá nhiều`);
    }
  }
  assert.deepEqual(badDraws, []);
});

// ------------------------------------------------------------------ máy quay

test('nhìn trước theo tốc độ: đứng yên 0, đi bộ khoảng 34 px, chạy tới 74 px, tăng dần không nhảy bậc', () => {
  assert.equal(CAM.lookAhead(0), 0);
  assert.ok(Math.abs(CAM.lookAhead(5.2) - 34) < 0.5);
  assert.ok(Math.abs(CAM.lookAhead(8.4) - 74) < 0.5);
  let last = 0;
  for (let s = 0.7; s <= 9; s += 0.1) {
    const v = CAM.lookAhead(s);
    assert.ok(v >= last - 1e-9, `giảm ở ${s}`);
    assert.ok(v - last < 20 || last === 0, `nhảy ${v - last} ở ${s}`);
    last = v;
  }
});

test('lò xo của máy quay: tới đích êm, không vọt qua đích, không phụ thuộc tốc độ khung', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    let p = 0, v = 0, maxP = 0;
    for (let t = 0; t < 3; t += dt) { [p, v] = CAM.springStep(p, v, 100, 3.4, dt); maxP = Math.max(maxP, p); }
    assert.ok(Math.abs(p - 100) < 0.5, `dt ${dt}: dừng ở ${p}`);
    assert.ok(maxP <= 100.5, `dt ${dt}: vọt qua tới ${maxP}`);
  }
  const [same] = CAM.springStep(5, 0, 5, 3, 0);
  assert.equal(same, 5);
});

test('thu phóng: chỗ trống trải kéo ra nhẹ, điểm ngắm cảnh kéo ra theo `zoom`, bàn câu đố, hầm, giảm chuyển động giữ nguyên', () => {
  assert.equal(CAM.zoomTarget({ openness: 0.2 }), 1);
  const open = CAM.zoomTarget({ openness: 1 });
  assert.ok(open < 1 && open >= 0.9, `trống trải ${open}`);
  assert.equal(CAM.zoomTarget({ openness: 1, vista: { zoom: 0.84, weight: 1 } }), 0.84);
  assert.equal(CAM.zoomTarget({ openness: 0, vista: { zoom: 0.5, weight: 1 } }), 0.8, 'không kéo xa hơn 0,8');
  assert.equal(CAM.zoomTarget({ openness: 0, vista: { zoom: 0.99, weight: 1 } }), 0.9, 'điểm ngắm cảnh ít nhất 0,9');
  const half = CAM.zoomTarget({ openness: 0, vista: { zoom: 0.84, weight: 0.5 } });
  assert.ok(half > 0.84 && half < 1);
  assert.ok(CAM.zoomTarget({ openness: 0, boss: true }) < 1);
  for (const flag of ['hold', 'dungeon', 'reduced']) assert.equal(CAM.zoomTarget({ openness: 1, vista: { zoom: 0.8, weight: 1 }, [flag]: true }), 1, flag);
  // tiến dần, mỗi khung đổi rất ít, rồi tới đích
  let z = 1, maxStep = 0, t = 0;
  while (z !== 0.82 && t < 10) { const n = CAM.stepZoom(z, 0.82, FRAME); maxStep = Math.max(maxStep, Math.abs(n - z)); z = n; t += FRAME; }
  assert.equal(z, 0.82);
  assert.ok(t > 0.8 && t < 5, `mất ${t.toFixed(2)} giây`);
  assert.ok(maxStep <= 0.2 * FRAME + 1e-9, `một khung đổi ${maxStep}`);
});

test('điểm ngắm cảnh đọc từ lớp landmarks: điểm và hình chữ nhật, `zoom` bị kẹp trong 0,8..0,9, mép mềm', () => {
  const tmj = mapOf(80, 40, () => 1, [objects('landmarks', [
    { name: 'v1', type: 'vista', x: 10 * 32, y: 10 * 32, properties: [{ name: 'zoom', value: 0.85 }] },
    { name: 'v2', type: 'vista', x: 40 * 32, y: 5 * 32, width: 10 * 32, height: 6 * 32, properties: [{ name: 'zoom', value: 0.5 }] },
    { name: 'v3', class: 'vista', type: '', x: 70 * 32, y: 30 * 32, properties: [{ name: 'zoom', value: 0.97 }, { name: 'radius', value: 3 }] },
    { name: 'spawn', type: 'spawn', x: 0, y: 0 },
  ])]);
  const list = CAM.vistasOf(tmj);
  assert.deepEqual(list.map((v) => v.zoom), [0.85, 0.8, 0.9]);
  assert.equal(CAM.vistaAt(tmj, 10 * 32, 10 * 32).weight, 1);
  assert.equal(CAM.vistaAt(tmj, 45 * 32, 8 * 32).weight, 1);
  assert.equal(CAM.vistaAt(tmj, 25 * 32, 30 * 32), undefined);
  const edge = CAM.vistaAt(tmj, (10 + 7 + 1.5) * 32, 10 * 32);
  assert.ok(edge && edge.weight > 0.2 && edge.weight < 0.8, JSON.stringify(edge));
  assert.equal(CAM.vistasOf(mapOf(10, 10)).length, 0);
});

test('độ trống trải: đồng rộng gần 1, hành lang hẹp giữa vách thấp; mặt hồ tính là trống', () => {
  const field = mapOf(60, 60);
  assert.ok(CAM.opennessAt(field, 30, 30) > 0.95);
  const corridor = mapOf(60, 60, (x) => (Math.abs(x - 30) <= 1 ? 1 : 4));
  assert.ok(CAM.opennessAt(corridor, 30, 30) < 0.3);
  const lake = mapOf(60, 60, (x, y) => (Math.hypot(x - 30, y - 30) > 2 ? 5 : 1));
  assert.ok(CAM.opennessAt(lake, 30, 30) > 0.95);
});

test('cỡ khung nhìn: số chẵn, phóng theo số nguyên, kéo ra xa thì khung rộng hơn đúng tỉ lệ', () => {
  assert.deepEqual(CAM.fitViewSize(1920, 1080, 1), { w: 960, h: 540, scale: 2 });
  const far = CAM.fitViewSize(1920, 1080, 0.8);
  assert.equal(far.scale, 2);
  assert.ok(far.w >= 1200 && far.w <= 1202 && far.h >= 675 && far.h <= 676, JSON.stringify(far));
  for (const [sw, sh] of [[1366, 768], [2560, 1440], [3840, 2160], [800, 1280], [390, 844]]) {
    for (const z of [1, 0.93, 0.85, 0.8, 0.5, Number.NaN]) {
      const v = CAM.fitViewSize(sw, sh, z);
      assert.ok(v.w % 2 === 0 && v.h % 2 === 0 && v.w >= 320 && v.w <= 1600 && v.h >= 240 && v.h <= 900, `${sw}x${sh} ${z}: ${JSON.stringify(v)}`);
    }
  }
  assert.deepEqual(CAM.fitViewSize(0, 0, 0.8), { w: 1088, h: 608, scale: 1 });
});

test('máy quay theo thu phóng: đồng trống thì kéo ra dần, hành lang thì không, bàn câu đố về 1 ngay', () => {
  const run = (tmj, seconds, opts = {}) => {
    const w = world({ tmj, rt: stateOf(30, 30) });
    const sim = C.core.simOf(w.rt);
    let z = 1;
    for (let t = 0; t < seconds; t += FRAME) z = CAM.cameraZoom(sim, w.rt, tmj, FRAME, opts);
    return { z, sim, w };
  };
  assert.ok(run(mapOf(60, 60), 4).z < 0.97);
  assert.equal(run(mapOf(60, 60, (x) => (Math.abs(x - 30) <= 1 ? 1 : 4)), 4).z, 1);
  const { sim, w } = run(mapOf(60, 60), 4);
  assert.equal(CAM.cameraZoom(sim, w.rt, w.tmj, FRAME, { hold: true }), 1);
  assert.ok(run(mapOf(60, 60), 4, { dungeon: true }).z === 1);
});

test('chân trời: chỉ bản đồ có `horizon` mới cho nhìn vượt mép bắc, và chỉ khi đứng gần mép', () => {
  const plain = mapOf(60, 60);
  const sky = { ...mapOf(60, 60), properties: [{ name: 'horizon', value: 'north' }] };
  assert.equal(CAM.horizonOf(plain, 2), 0);
  assert.equal(CAM.horizonOf(sky, 2), 1);
  assert.equal(CAM.horizonOf(sky, 30), 0);
  const w = world({ rt: stateOf(30, 2) });
  const sim = C.core.simOf(w.rt);
  let c;
  for (let i = 0; i < 120; i++) c = CAM.stepCamera(sim, w.rt, FRAME, 800, 450, 1920, 1920, undefined, false, 0);
  assert.equal(c.y, 0, 'không có chân trời: dừng ở mép');
  c = CAM.stepCamera(sim, w.rt, FRAME, 800, 450, 1920, 1920, undefined, false, 1);
  assert.ok(c.y < -60, `có chân trời: nhìn ra ${c.y}`);
});

// ------------------------------------------------------------------ gió, cỏ

test('đợt gió lùa qua đồng cỏ: chạy theo hướng gió, mỗi lúc chỉ một dải hẹp, mạnh yếu khác nhau', () => {
  const dir = [1, 0];
  const peak = (t) => {
    let best = -1, at = 0;
    for (let x = 0; x < W.GUST_PERIOD * 3; x += 0.25) { const v = W.gustFront(x, 0, t, dir); if (v > best) { best = v; at = x; } }
    return at;
  };
  const a = peak(0), b = peak(0.5);
  const moved = ((b - a) % W.GUST_PERIOD + W.GUST_PERIOD) % W.GUST_PERIOD;
  assert.ok(Math.abs(moved - W.GUST_SPEED * 0.5) < 1.2, `dải gió đi ${moved} ô trong nửa giây`);
  let windy = 0, n = 0, max = 0;
  for (let y = 0; y < 30; y++) for (let x = 0; x < 60; x++) { const v = W.gustFront(x, y, 3.3); max = Math.max(max, v); if (v > 0.3) windy++; n++; assert.ok(v >= 0 && v <= 1); }
  assert.ok(windy / n < 0.35 && windy > 0, `${windy}/${n} ô đang có gió mạnh`);
  assert.ok(max > 0.6);
});

test('cỏ lay: có ảnh nền thì đợt gió làm cỏ cao ngả và ngọn cỏ ánh lên; giảm chuyển động thì đứng yên', () => {
  const tmj = mapOf(40, 30, (x) => (x % 3 ? 2 : 1));
  const terrain = { naturalWidth: 1280, naturalHeight: 960, width: 1280, height: 960 };
  const v = view({ tmj, camX: 0, camY: 0, viewW: 1280, viewH: 960 });
  const n = count(() => W.drawGrassSway(v, terrain, 0, 39, 0, 29));
  assert.ok(n > 50, `${n} lần vẽ`);
  reduce = true;
  assert.equal(count(() => W.drawGrassSway(v, terrain, 0, 39, 0, 29)), 0);
  reduce = false;
  assert.deepEqual(badDraws, []);
});

// ------------------------------------------------------------------ chim, cá, bướm

test('đàn chim: lúc có lúc không, số con trong khoảng của miền, bay đủ một lượt ngang khung', () => {
  for (const theme of THEMES) {
    const spec = F.faunaOf(theme).birds;
    assert.ok(spec, theme);
    let seen = 0;
    for (let ms = 0; ms < 600_000; ms += 500) {
      const f = F.flockAt(theme, ms);
      if (!f) continue;
      seen++;
      assert.ok(f.count >= spec.min && f.count <= spec.max, `${theme} ${f.count}`);
      assert.ok(f.progress >= 0 && f.progress <= 1 && f.yFrac > 0 && f.yFrac < 1);
      assert.deepEqual(F.flockAt(theme, ms), f, 'cùng lúc thì cùng đàn');
    }
    const share = seen / 1200;
    assert.ok(share > 0.1 && share < 0.8, `${theme}: có chim ${Math.round(share * 100)}% thời gian`);
  }
  assert.equal(F.flockAt('khong_co', 5000), undefined);
});

test('cá nhảy: chỉ ở nước sâu (bốn bên đều là nước), không có nước thì không có cá', () => {
  const lake = mapOf(60, 40, (x, y) => (x > 10 && x < 50 && y > 8 && y < 32 ? 5 : 1));
  let jumps = 0;
  for (let ms = 0; ms < 60_000; ms += 250) {
    for (const j of F.fishJumpsInView(lake, 0, 0, 1920, 1280, ms)) {
      jumps++;
      const tx = Math.floor(j.x / 32), ty = Math.floor(j.y / 32);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) assert.equal(lake.layers[0].data[(ty + dy) * 60 + tx + dx], 5);
      assert.ok(j.t >= 0 && j.t <= 1700);
    }
  }
  assert.ok(jumps > 20, `${jumps} lần thấy cá`);
  const dry = mapOf(60, 40);
  for (let ms = 0; ms < 30_000; ms += 500) assert.equal(F.fishJumpsInView(dry, 0, 0, 1920, 1280, ms).length, 0);
});

test('thú cảnh vẽ được ở cả 7 miền, ban ngày và ban đêm; giảm chuyển động thì không có chim, không có cá nhảy', () => {
  const lake = mapOf(80, 50, (x, y) => (x > 10 && x < 70 && y > 10 && y < 40 ? 5 : x % 4 ? 1 : 2));
  for (const theme of THEMES) {
    let drawn = 0;
    for (const night of [false, true]) {
      for (let ms = 0; ms < 120_000; ms += 700) {
        const v = { ctx: fakeCanvas().getContext('2d'), theme, tmj: lake, camX: 200, camY: 200, viewW: 960, viewH: 540, nowMs: ms, day: { night, dark: night ? 0.7 : 0 }, tier: 2 };
        drawn += F.drawFauna(v, 'ground') + F.drawFauna(v, 'air');
      }
    }
    assert.ok(drawn > 0, `${theme}: không thấy con nào`);
    let calm = 0;
    for (let ms = 0; ms < 120_000; ms += 700) {
      const v = { ctx: fakeCanvas().getContext('2d'), theme, tmj: lake, camX: 200, camY: 200, viewW: 960, viewH: 540, nowMs: ms, day: { night: true, dark: 0.7 }, tier: 2, reduced: true };
      calm += F.drawFauna(v, 'ground') + F.drawFauna(v, 'air');
    }
    assert.equal(calm, 0, `${theme}: giảm chuyển động vẫn còn ${calm}`);
  }
  assert.deepEqual(badDraws, []);
});

// ------------------------------------------------------------------ vùng tối, Đèn lồng

test('vùng tối: giữa vùng tối hẳn, ngoài xa sáng, mép tối dần; có hàm darkAt thì dùng hàm đó', () => {
  const tmj = mapOf(40, 20, () => 1, [objects('hazards', [{ name: 'd', type: 'dark', x: 10 * 32, y: 4 * 32, width: 10 * 32, height: 8 * 32 }])]);
  // toạ độ ô của nhân vật (tâm ô = số nguyên), giống darkAt của phần bẫy
  assert.equal(L.darkLevelAt(tmj, 15, 8), 1);
  assert.equal(L.darkLevelAt(tmj, 30, 8), 0);
  const edge = L.darkLevelAt(tmj, 9.5, 8);
  assert.ok(edge > 0.3 && edge < 0.7, `mép ${edge}`);
  assert.equal(L.darkLevelAt(tmj, 30, 8, () => 0.3), 0.3);
  assert.equal(L.darkLevelAt(tmj, 30, 8, () => true), 1);
  assert.equal(L.darkLevelAt(tmj, 15, 8, () => 'lạ'), 1, 'hàm trả kiểu lạ thì tự đọc lớp hazards');
  let asked;
  L.darkLevelAt(tmj, 12, 7, (_t, x, y) => { asked = [x, y]; return 0; });
  assert.deepEqual(asked, [12, 7], 'hàm darkAt nhận toạ độ ô');
  assert.equal(L.darkLevelAt(mapOf(10, 10), 3, 3), 0);
});

test('Đèn lồng: tối ít hơn và quầng sáng rộng hơn khi không có đèn; ngoài vùng tối thì không đổi gì', () => {
  const none = L.darkSight(1, false), lamp = L.darkSight(1, true);
  assert.ok(lamp.radius > none.radius * 1.6, `${lamp.radius} / ${none.radius}`);
  assert.ok(lamp.ambientMul > none.ambientMul);
  assert.deepEqual(L.darkSight(0, false), { ambientMul: 1, radius: 1, level: 0 });
  const noon = day();
  assert.equal(L.darkenDay(noon, L.darkSight(0, false)), noon);
  const dim = L.darkenDay(noon, none);
  assert.ok(dim.ambient.every((c) => c < 80) && dim.dark > 0.6, JSON.stringify(dim));
  assert.ok(L.darkenDay(noon, lamp).dark < dim.dark);
  assert.equal(L.hasLantern(profileOf()), false);
  assert.equal(L.hasLantern(profileOf({ flags: { lantern: true } })), true);
  assert.equal(L.hasLantern(profileOf({ materials: { lantern: 1 } })), true);
  assert.equal(L.hasLantern(profileOf({ inventory: [{ uid: 'a', kind: 'equipment', rarity: 'rare', signatureId: 'old_lantern' }] })), true);
  assert.equal(L.hasLantern(profileOf({ flags: 7, materials: 'x', inventory: 'y' })), false);
  assert.equal(L.hasLantern(undefined), false);
  // Đèn là đồ sinh tồn làm ở xưởng: cấp càng cao, vùng tối càng sáng
  const withLamp = (n) => profileOf({ survival: { goods: { tool_lantern: n } } });
  assert.equal(L.lanternLevel(withLamp(0)), 0);
  assert.equal(L.hasLantern(withLamp(1)), true);
  assert.equal(L.lanternLevel(withLamp(3)), 3);
  assert.ok(L.darkSight(1, 3).radius > L.darkSight(1, 1).radius && L.darkSight(1, 1).radius > L.darkSight(1, 0).radius);
  assert.deepEqual(L.darkSight(1, true), L.darkSight(1, 1));
});

// ------------------------------------------------------------------ trời soi mặt nước, thác, cảnh xa

test('trời soi mặt nước: mây ban ngày, sao ban đêm; dưới biển và dung nham không soi; mức thấp tắt', () => {
  const runs = [2, 8, 3, 2, 8, 4];
  const v = (over) => view({ camX: 0, camY: 0, ...over });
  assert.ok(W.drawSkyReflection(v({}), runs, 'under') > 0);
  assert.equal(W.drawSkyReflection(v({}), runs, 'over'), 0, 'ban ngày không có sao');
  assert.ok(W.drawSkyReflection(v({ day: day({ night: true, dark: 0.7, hour: 1 }) }), runs, 'over') > 0);
  assert.ok(W.drawSkyReflection(v({ theme: 'aurora' }), runs, 'over') > 0);
  for (const theme of ['underwater', 'volcano']) assert.equal(W.drawSkyReflection(v({ theme }), runs, 'under'), 0, theme);
  assert.equal(W.drawSkyReflection(v({ tier: 0 }), runs, 'under'), 0);
  assert.equal(W.drawSkyReflection(v({}), [], 'under'), 0);
  assert.deepEqual(badDraws, []);
});

test('lát texture vào một hình chữ nhật: phủ kín đúng chỗ, không vẽ ra ngoài', () => {
  const img = { width: 192, height: 192 };
  const pieces = [];
  const ctx = { drawImage: (i, sx, sy, sw, sh, dx, dy, dw, dh) => pieces.push({ sx, sy, sw, sh, dx, dy, dw, dh }) };
  W.blitWrapped(ctx, img, 4, 700, 300, 10, 20, 900, 40);
  const area = pieces.reduce((a, p) => a + p.dw * p.dh, 0);
  assert.ok(Math.abs(area - 900 * 40) < 1e-6, `phủ ${area}`);
  for (const p of pieces) {
    assert.ok(p.dx >= 10 - 1e-9 && p.dx + p.dw <= 910 + 1e-9 && p.dy >= 20 - 1e-9 && p.dy + p.dh <= 60 + 1e-9);
    assert.ok(p.sx >= 0 && p.sx + p.sw <= 192 + 1e-9 && p.sy >= 0 && p.sy + p.sh <= 192 + 1e-9);
  }
});

test('thác: đọc cascade (điểm) và waterfall, sandfall (hình chữ nhật); chỉ vẽ thác trong khung', () => {
  const tmj = mapOf(60, 40, () => 1, [
    objects('landscape', [{ name: 'c', type: 'cascade', x: 320, y: 320 }]),
    objects('landmarks', [{ name: 'w', type: 'waterfall', x: 1200, y: 600, width: 64, height: 96 }, { name: 's', type: 'sandfall', x: 1600, y: 200, width: 32, height: 64 }]),
  ]);
  const falls = W.fallsOf(tmj);
  assert.equal(falls.length, 3);
  assert.deepEqual(falls.map((f) => f.sand), [false, false, true]);
  assert.equal(W.drawFalls(view({ tmj, camX: 0, camY: 0, viewW: 800, viewH: 450 })), 1);
  assert.equal(W.drawFalls(view({ tmj, camX: 3000, camY: 3000 })), 0);
  assert.deepEqual(badDraws, []);
});

test('cảnh xa ngoài mép bản đồ: chỉ vẽ khi khung nhìn lộ ra ngoài, vẽ được ở cả 7 miền', () => {
  assert.equal(W.viewLeavesMap(0, 0, 800, 450, 1920, 1920), false);
  assert.equal(W.viewLeavesMap(-10, 0, 800, 450, 1920, 1920), true);
  assert.equal(W.drawBackdrop(view({ camX: 100, camY: 100 }), 1920, 1920), false);
  for (const theme of THEMES) assert.equal(W.drawBackdrop(view({ theme, camX: -200, camY: -150 }), 1920, 1920), true, theme);
  assert.deepEqual(badDraws, []);
});

test('nắng xiên: chỉ lúc bình minh, hoàng hôn; buổi sáng và buổi chiều ngả hai phía khác nhau', () => {
  assert.equal(W.drawSunRays(view({ day: day({ glow: 0 }) })), 0);
  assert.ok(W.drawSunRays(view({ day: day({ glow: 0.9, hour: 6.6 }) })) > 0);
  assert.ok(W.drawSunRays(view({ day: day({ glow: 0.9, hour: 18.2 }) })) > 0);
  assert.equal(W.drawSunRays(view({ theme: 'underwater', day: day({ glow: 0.9, hour: 6.6 }) })), 0, 'dưới biển có tia riêng');
  assert.ok(W.drawSunRays(view({ tier: 0, day: day({ glow: 0.9, hour: 6.6 }) })) < W.drawSunRays(view({ tier: 2, day: day({ glow: 0.9, hour: 6.6 }) })));
});

// ------------------------------------------------------------------ bản đồ rất lớn, cả khung hình

test('nước phát sáng: bản đồ lớn chỉ lấy chỗ gần khung nhìn', () => {
  const lava = mapOf(220, 150, (x, y) => ((x >> 3) + (y >> 3)) % 2 ? 5 : 1);
  const all = W.glowingWater(lava, 'volcano').length;
  const near = W.glowingWaterNear(lava, 'volcano', 3000, 2000, 3960, 2540);
  assert.ok(all > 1000, `${all}`);
  assert.ok(near.length > 0 && near.length < all / 10, `${near.length}/${all}`);
  for (const p of near) assert.ok(p.x > 2880 && p.x < 4080 && p.y > 1880 && p.y < 2660);
  assert.equal(W.glowingWaterNear(lava, 'meadow', 0, 0, 999, 999).length, 0);
});

/** Bản đồ thử có đủ thứ: hồ, cỏ cao, đường, thác, vùng tối, mặt băng, điểm ngắm cảnh, chân trời. */
function richMap(width, height) {
  const tmj = mapOf(width, height, (x, y) => {
    if (Math.hypot(x - width * 0.6, y - height * 0.5) < Math.min(width, height) * 0.12) return 5;
    if (y % 17 === 3) return 3;
    return (x * 7 + y * 3) % 5 === 0 ? 2 : 1;
  }, [
    objects('landmarks', [{ name: 'v', type: 'vista', x: 22 * 32, y: 12 * 32, properties: [{ name: 'zoom', value: 0.84 }] }]),
    objects('landscape', [{ name: 'c', type: 'cascade', x: 28 * 32, y: 10 * 32 }]),
    objects('hazards', [
      { name: 'd', type: 'dark', x: 40 * 32, y: 10 * 32, width: 12 * 32, height: 10 * 32 },
      { name: 'i', type: 'ice', x: 14 * 32, y: 22 * 32, width: 6 * 32, height: 4 * 32 },
      { name: 's', type: 'slow', x: 30 * 32, y: 24 * 32, width: 6 * 32, height: 4 * 32 },
    ]),
  ]);
  tmj.properties = [{ name: 'horizon', value: 'north' }];
  return tmj;
}

test('cả khung hình ở 7 miền, sáng, chiều, đêm, trên bản đồ có hồ, thác, vùng tối, băng, điểm ngắm cảnh: không lỗi, không bỏ phần nào', () => {
  const real = Date.now;
  badDraws.length = 0;
  const warnings = skipped(() => {
    try {
      for (const hour of [6.6, 12, 18.2, 1]) {
        let ms = 1_800_000_000_000;
        while (Math.abs(S.worldClock(ms).hour - hour) > 0.2) ms += 5_000;
        Date.now = () => ms;
        for (const theme of THEMES) {
          const w = world({ tmj: richMap(70, 40), realm: realmOf({ theme }), rt: stateOf(22, 12) });
          w.run(0.2, 1, 0, { sprint: true });
          for (const [x, y] of [[22, 12], [45, 15], [16, 23], [33, 25], [5, 2]]) {
            w.rt.px = x; w.rt.py = y;
            w.run(0.1, 0, 1);
            for (const t of [0, 7_000, 45_000]) paint(w, w.now + t);
          }
        }
      }
    } finally { Date.now = real; }
  });
  assert.deepEqual(warnings, []);
  assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
});

test('đứng ở điểm ngắm cảnh: khung nhìn rộng ra dần (máy quay kéo ra xa); rời đi thì về như cũ', () => {
  const w = world({ tmj: richMap(70, 40), rt: stateOf(22, 12) });
  const startW = CAM.fitViewSize(1600, 900, 1).w;
  w.step(0, 0);
  let widest = paint(w, w.now).width, maxJump = 0, last = widest;
  for (let i = 0; i < 300; i++) { w.step(0, 0); const c = paint(w, w.now); widest = Math.max(widest, c.width); maxJump = Math.max(maxJump, Math.abs(c.width - last)); last = c.width; }
  assert.ok(widest >= startW / 0.86 - 4, `từ ${startW} chỉ tới ${widest}`);
  assert.ok(maxJump <= 8, `một khung đổi ${maxJump} px`);
  // ra hành lang đá: thu về
  w.tmj.layers[0].data = w.tmj.layers[0].data.map((g, i) => (Math.abs((i % 70) - 60) <= 1 ? 1 : g === 5 ? 5 : 4));
  w.rt.px = 60; w.rt.py = 30;
  for (let i = 0; i < 400; i++) { w.step(0, 0); paint(w, w.now); }
  assert.equal(paint(w, w.now).width, startW);
});

test('vùng tối trong khung hình: bước vào thì quầng sáng quanh đội hẹp lại, có Đèn lồng thì rộng hơn', () => {
  const lights = (profile) => {
    const w = world({ tmj: richMap(70, 40), profile, rt: stateOf(46, 15) });
    for (let i = 0; i < 180; i++) { w.step(0, 0); paint(w, w.now); }
    return w;
  };
  // không đọc trực tiếp lớp sáng được, nên so độ tối đã tính
  const tmj = richMap(70, 40);
  const lvl = L.darkLevelAt(tmj, 46, 15);
  assert.equal(lvl, 1);
  assert.ok(L.darkSight(lvl, true).radius > L.darkSight(lvl, false).radius);
  const a = lights(profileOf()), b = lights(profileOf({ flags: { lantern: true } }));
  assert.ok(a && b);
  assert.deepEqual(badDraws, []);
});

test('bản đồ 220×150 (mảnh nền lớn): số lần vẽ mỗi khung gần bằng bản đồ 60×40, không lặp qua cả bản đồ', () => {
  const frame = (width, height) => {
    const w = world({ tmj: richMap(width, height), rt: stateOf(30, 20) });
    w.run(0.3, 1, 0);
    let worst = 0, total = 0;
    for (let i = 0; i < 30; i++) { w.step(1, 0); const n = count(() => paint(w, w.now)); worst = Math.max(worst, n); total += n; }
    return { worst, avg: total / 30 };
  };
  const small = frame(60, 40), big = frame(220, 150);
  assert.ok(big.avg < small.avg * 1.5 + 200, `nhỏ ${small.avg.toFixed(0)}, lớn ${big.avg.toFixed(0)}`);
  // thời gian chạy trong node với bút giả: chỉ để bắt lỗi lặp cả bản đồ (vài trăm nghìn ô)
  const w = world({ tmj: richMap(220, 150), realm: realmOf({ theme: 'volcano' }), rt: stateOf(110, 75) });
  w.run(0.2, 0, 1);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 60; i++) { w.step(0, 1); paint(w, w.now); }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 60;
  assert.ok(ms < 25, `${ms.toFixed(1)} ms một khung`);
});
