/**
 * Bẫy, câu đố mới và quái tinh anh đi tuần (phía client và luật chung).
 * Kiểm: từng loại bẫy có tác dụng, không bao giờ bị đẩy vào tường hay ra ngoài bản đồ, Sức không âm và không chết vì bẫy,
 * đá rơi và mạch phun theo nhịp có báo trước, câu đố mới giải được và tất định, quái tuần đi đúng đường và bắt được người.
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

const badDraws = [];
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
    drawImage(img, ...a) { numbers('drawImage', a); if (!img || !((img.naturalWidth ?? img.width) > 0)) badDraws.push('drawImage ảnh rỗng'); },
    fillText() {}, measureText: (t) => ({ width: t.length * 6 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
    putImageData() {},
  };
  for (const key of Object.keys(state)) Object.defineProperty(ctx, key, { get: () => state[key], set: (v) => { if (key === 'globalAlpha' && !Number.isFinite(v)) badDraws.push(`globalAlpha ${v}`); state[key] = v; } });
  return ctx;
}
const saved = new Map();
globalThis.localStorage = { getItem: (k) => (saved.has(k) ? saved.get(k) : null), setItem: (k, v) => { saved.set(k, String(v)); }, removeItem: (k) => saved.delete(k) };
globalThis.document = { createElement: () => fakeCanvas() };
globalThis.Image = class { set src(_url) { queueMicrotask(() => this.onerror?.()); } };

function loadClient() {
  const contents = [
    ...['core', 'motion', 'areas', 'places', 'explore', 'wildlife'].map((f) => `export * as ${f} from './overworld-${f}';`),
    "export * as renderer from './overworldRenderer';",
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
const R = S.HAZARD_RULES;

// ------------------------------------------------------------------ dữ liệu dựng sẵn

const FRAME = 1 / 60;
/** Bản đồ cỏ có viền tường; `edit(x, y)` đổi từng ô (4 = tường). */
function mapOf(width, height, edit = () => 1) {
  const data = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(x === 0 || y === 0 || x === width - 1 || y === height - 1 ? 4 : edit(x, y));
  return { width, height, tilewidth: 32, tileheight: 32, layers: [{ name: 'ground', type: 'tilelayer', width, height, data }] };
}
/** Thêm vùng bẫy (toạ độ ô). */
function withHazards(tmj, list) {
  const objects = list.map((h, i) => ({
    name: `h${i}`, type: h.kind, x: h.x * 32, y: h.y * 32, width: h.w * 32, height: h.h * 32,
    properties: Object.entries(h.props ?? {}).map(([name, value]) => ({ name, value })),
  }));
  return { ...tmj, layers: [...tmj.layers, { name: 'hazards', type: 'objectgroup', width: 0, height: 0, data: [], objects }] };
}
let serial = 0;
function realmOf(over = {}) {
  return {
    mapId: `haz-${++serial}`, order: 1, nameVi: 'Vùng thử', subtitleVi: '', theme: 'meadow', ambientDescVi: '', width: 60, height: 60,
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
  const tmj = over.tmj ?? mapOf(60, 60), realm = over.realm ?? realmOf({ width: tmj.width, height: tmj.height }), profile = over.profile ?? profileOf(), rt = over.rt ?? stateOf(30, 30);
  const w = { tmj, realm, profile, rt, now: over.now ?? 1000 };
  w.step = (dx, dy, opts = {}) => {
    const dt = opts.dt ?? FRAME;
    w.now += dt * 1000;
    return C.motion.stepOverworldPhysics({ rt, inputDx: dx, inputDy: dy, sprint: opts.sprint, dtSec: dt, nowMs: w.now, tmj, realm, profile });
  };
  w.run = (seconds, dx, dy, opts = {}) => {
    for (let t = 0; t < seconds - 1e-9; t += opts.dt ?? FRAME) { const c = w.step(dx, dy, opts); if (c) return c; opts.each?.(); }
    return undefined;
  };
  w.inside = () => C.core.isTileWalkable(tmj, Math.round(rt.px), Math.round(rt.py), realm, profile.clearedGatekeepers);
  return w;
}
/** Chạy, đếm phần bị `guard` bỏ qua vì lỗi: phải trống. */
function quiet(run) {
  C.core.skippedParts.clear();
  const seen = [];
  const old = console.warn;
  console.warn = (...a) => seen.push(a.map(String).join(' '));
  try { run(); } finally { console.warn = old; }
  return seen;
}
const toll = (w) => C.areas.takeHazardToll(w.rt);

// ------------------------------------------------------------------ đọc bản đồ

test('lớp bẫy: đọc đủ tám loại, loại lạ và vật hỏng bị bỏ qua, nhịp sai được sửa về mức an toàn', () => {
  const kinds = [...S.HAZARD_KINDS];
  const tmj = withHazards(mapOf(60, 60), [
    ...kinds.map((kind, i) => ({ kind, x: 2 + i * 6, y: 2, w: 4, h: 4 })),
    { kind: 'lava', x: 2, y: 20, w: 4, h: 4 }, { kind: 'ice', x: 2, y: 30, w: 0, h: 4 }, { kind: '', x: 2, y: 40, w: 4, h: 4 },
    { kind: 'rockfall', x: 30, y: 30, w: 3, h: 3, props: { periodMs: 50 } }, { kind: 'geyser', x: 40, y: 40, w: 2, h: 2, props: { periodMs: 'abc', offsetMs: 'x' } },
  ]);
  tmj.layers[1].objects.push({ name: 'bad', type: 'ice', x: NaN, y: 0, width: 32, height: 32 });
  const list = C.areas.hazardsOf(tmj);
  assert.deepEqual(list.map((h) => h.kind), [...kinds, 'rockfall', 'geyser']);
  const fast = list.at(-2), odd = list.at(-1);
  assert.ok(fast.periodMs >= R.minWarnMs + R.rockStrikeMs + 300, `nhịp ${fast.periodMs}`);
  assert.equal(odd.periodMs, R.geyserPeriodMs);
  assert.equal(odd.offsetMs, 0);
  // bản đồ không có lớp bẫy, hay lớp rỗng
  assert.deepEqual(C.areas.hazardsOf(mapOf(10, 10)), []);
  assert.equal(C.areas.hazardAt(mapOf(10, 10), 3, 3), undefined);
});

// ------------------------------------------------------------------ từng loại bẫy

test('băng: trượt theo đà khi nhả phím, khó rẽ, nhưng vẫn ra khỏi băng được và không trượt xuyên tường', () => {
  const slideAfter = (tmj) => {
    const w = world({ tmj, rt: stateOf(22, 30) });
    w.run(0.8, 1, 0);
    const x = w.rt.px;
    w.run(1.2, 0, 0);
    return w.rt.px - x;
  };
  const ice = withHazards(mapOf(60, 60), [{ kind: 'ice', x: 20, y: 20, w: 20, h: 20 }]);
  const plain = slideAfter(mapOf(60, 60)), slick = slideAfter(ice);
  assert.ok(plain < 0.6, `cỏ: trượt ${plain}`);
  assert.ok(slick > 1.2 && slick > plain * 3, `băng: trượt ${slick} (cỏ ${plain})`);
  // rẽ: đang chạy ngang mà bấm lên thì vẫn còn trôi ngang một đoạn
  const turn = world({ tmj: ice, rt: stateOf(22, 30) });
  turn.run(0.8, 1, 0);
  const x0 = turn.rt.px;
  turn.run(0.3, 0, -1);
  assert.ok(turn.rt.px - x0 > 0.4, `rẽ trên băng quá gắt: ${turn.rt.px - x0}`);
  // luôn đi ra được: đi ngược đà
  const out = world({ tmj: ice, rt: stateOf(30, 30) });
  out.run(4, -1, 0);
  assert.ok(out.rt.px < 20, `không ra khỏi băng: ${out.rt.px}`);
  // tường giữa băng
  const walled = withHazards(mapOf(60, 60, (x) => (x === 33 ? 4 : 1)), [{ kind: 'ice', x: 20, y: 20, w: 20, h: 20 }]);
  const wall = world({ tmj: walled, rt: stateOf(24, 30) });
  wall.run(1, 1, 0, { each: () => assert.ok(wall.inside()) });
  wall.run(2, 0, 0, { each: () => assert.ok(wall.inside()) });
  assert.ok(wall.rt.px < 33);
});

test('bụi gai: đi chậm hơn, đi trong gai mất chút Sức theo nhịp, đứng yên thì không; báo lần đầu một câu ngắn', () => {
  const tmj = withHazards(mapOf(60, 60), [{ kind: 'thorns', x: 20, y: 20, w: 20, h: 20 }]);
  const w = world({ tmj, rt: stateOf(21, 22) });
  const before = JSON.stringify(w.profile);
  let flip = 1;
  w.run(3.4, 0, 0);
  assert.equal(toll(w), null, 'đứng yên trong gai không mất gì');
  for (let i = 0; i < 4; i++) { w.run(0.9, flip, 0); flip = -flip; }
  const got = toll(w);
  assert.ok(got && got.action === 'hazard' && got.hits.thorns >= 2 && got.hits.thorns <= 4, JSON.stringify(got));
  assert.equal(toll(w), null, 'lấy rồi thì xoá');
  assert.equal(w.rt.hazardNote.textVi, S.HAZARD_NOTE_VI.thorns);
  assert.ok(w.rt.hazardNote.atMs > 0);
  assert.ok(saved.get('astral-expedition.hazards-seen').includes('thorns'), 'đã báo thì ghi nhớ');
  const again = world({ tmj, rt: stateOf(25, 25) });
  again.run(0.5, 0, 0);
  assert.equal(again.rt.hazardNote, undefined, 'đã báo rồi thì không báo lại');
  assert.equal(JSON.stringify(w.profile), before, 'client không tự sửa hồ sơ');
  const far = (map) => { const q = world({ tmj: map, rt: stateOf(22, 30) }); q.run(1, 1, 0); return q.rt.px - 22; };
  const plain = far(mapOf(60, 60)), slow = far(tmj);
  assert.ok(slow < plain * 0.85 && slow > plain * 0.5, `${slow} so với ${plain}`);
});

test('hơi nóng: đứng lâu thì mất Sức chậm và ấm lên; vừa hết trận (đang miễn) thì không tính', () => {
  const tmj = withHazards(mapOf(60, 60), [{ kind: 'heat', x: 20, y: 20, w: 10, h: 10 }]);
  const w = world({ tmj, rt: stateOf(25, 25) });
  w.run(R.heatTickMs * 2.2 / 1000, 0, 0);
  assert.deepEqual(toll(w)?.hits, { thorns: 0, rockfall: 0, geyser: 0, heat: 2 });
  assert.equal(C.areas.pendingHazardStamina(w.rt), 0);
  const calm = world({ tmj, rt: stateOf(25, 25, { immunityUntilMs: 1e12 }) });
  calm.run(7, 0, 0);
  assert.equal(toll(calm), null);
});

test('vùng tối: darkAt = 1 ở giữa, 0 ở xa, mờ dần ở mép; không làm chậm bước', () => {
  const tmj = withHazards(mapOf(60, 60), [{ kind: 'dark', x: 20, y: 20, w: 10, h: 10 }]);
  assert.equal(C.areas.darkAt(tmj, 25, 25), 1);
  assert.equal(C.areas.darkAt(tmj, 5, 5), 0);
  assert.equal(C.areas.darkAt(mapOf(10, 10), 3, 3), 0);
  const edge = [17, 18, 19, 20, 21, 22].map((x) => C.areas.darkAt(tmj, x, 25));
  for (let i = 1; i < edge.length; i++) assert.ok(edge[i] >= edge[i - 1], edge.join(' '));
  assert.ok(edge[2] > 0 && edge[2] < 1, `mép: ${edge.join(' ')}`);
  const far = (map) => { const w = world({ tmj: map, rt: stateOf(21, 25) }); w.run(1, 1, 0); return w.rt.px; };
  assert.ok(Math.abs(far(tmj) - far(mapOf(60, 60))) < 0.01);
});

/** Chờ tới đầu pha báo trước của một vùng có nhịp. Có `at` thì đợi lúc nghỉ, đặt người vào chỗ đó và xoá phí cũ trước. */
function untilWarn(w, zone, kind, at) {
  const beat = () => S.hazardBeat(kind, zone.periodMs, zone.offsetMs, w.now);
  if (at) {
    for (let i = 0; i < 2000 && beat().phase !== 'rest'; i++) w.step(0, 0);
    w.rt.px = at[0]; w.rt.py = at[1];
    toll(w);
  }
  for (let i = 0; i < 2000; i++) {
    const b = beat();
    if (b.phase === 'warn' && b.k < 0.05) return b;
    w.step(0, 0);
  }
  throw new Error('không thấy pha báo trước');
}

test('đá rơi: đứng im thì bị trúng sau lúc báo trước, bị đẩy lùi vào ô đi được; bước ra khi thấy bóng thì tránh được', () => {
  const tmj = withHazards(mapOf(60, 60), [{ kind: 'rockfall', x: 24, y: 24, w: 3, h: 3 }]);
  const zone = C.areas.hazardsOf(tmj)[0];
  assert.equal(zone.periodMs, R.rockfallPeriodMs, 'nhịp mặc định 2400');
  // đứng im
  const still = world({ tmj, rt: stateOf(25, 25) });
  const beat = untilWarn(still, zone, 'rockfall', [25, 25]);
  const warnAt = still.now;
  let hitAt = -1;
  const x0 = still.rt.px, y0 = still.rt.py;
  still.run(beat.periodMs / 1000, 0, 0, { each: () => {
    assert.ok(still.inside());
    if (hitAt < 0 && C.areas.pendingHazardStamina(still.rt) > 0) hitAt = still.now;
  } });
  assert.ok(hitAt > 0, 'đứng im mà không trúng');
  assert.ok(hitAt - warnAt >= R.minWarnMs, `chỉ báo trước ${hitAt - warnAt} ms`);
  assert.ok(Math.hypot(still.rt.px - x0, still.rt.py - y0) > 0.8, 'trúng mà không bị đẩy lùi');
  assert.equal(toll(still).hits.rockfall, 1);
  // né: thấy bóng là bước sang phải ra khỏi vùng
  const dodge = world({ tmj, rt: stateOf(25, 25) });
  untilWarn(dodge, zone, 'rockfall', [25, 25]);
  dodge.run(0.6, 1, 0);
  dodge.run(2.4, 0, 0);
  assert.equal(toll(dodge), null, 'đã né mà vẫn trúng');
});

test('đá rơi sát tường và góc bản đồ: bị đẩy lùi vẫn đứng trong ô đi được, vừa trúng thì được miễn một lúc', () => {
  const tmj = withHazards(mapOf(30, 30, (x, y) => (x === 4 && y < 6 ? 4 : 1)), [{ kind: 'rockfall', x: 1, y: 1, w: 3, h: 3, props: { periodMs: 1500, offsetMs: 300 } }]);
  for (const [x, y, dir] of [[1, 1, 0], [1, 1, 4], [3, 1, 2], [3, 3, 6], [1, 3, 1]]) {
    const w = world({ tmj, rt: stateOf(x, y, { dir }) });
    let hits = 0, last = -1e9;
    w.run(6, 0, 0, { each: () => {
      assert.ok(w.inside(), `ra ngoài ô đi được ở ${w.rt.px},${w.rt.py}`);
      assert.ok(w.rt.px >= 0.5 && w.rt.py >= 0.5 && w.rt.px <= 28.5 && w.rt.py <= 28.5);
      const t = toll(w);
      if (t) { hits += t.hits.rockfall; assert.ok(w.now - last >= R.graceMs, 'trúng liền hai lần'); last = w.now; }
    } });
    assert.ok(hits >= 1, `đứng ở ${x},${y} không trúng lần nào`);
  }
});

test('mạch phun: nước sủi báo trước rồi phun, hất người ra mép vào ô đi được; bị vây kín thì không hất mà chỉ tính một lần', () => {
  const tmj = withHazards(mapOf(60, 60), [{ kind: 'geyser', x: 30, y: 30, w: 2, h: 2 }]);
  const zone = C.areas.hazardsOf(tmj)[0];
  const w = world({ tmj, rt: stateOf(20, 20) });
  untilWarn(w, zone, 'geyser', [30, 30]);
  const warnAt = w.now;
  let hitAt = -1;
  w.run(zone.periodMs / 1000, 0, 0, { each: () => {
    assert.ok(w.inside());
    if (hitAt < 0 && C.areas.pendingHazardStamina(w.rt) > 0) hitAt = w.now;
  } });
  assert.ok(hitAt - warnAt >= R.minWarnMs, `báo trước ${hitAt - warnAt} ms`);
  assert.equal(S.hazardBeat('geyser', zone.periodMs, zone.offsetMs, hitAt).phase, 'strike');
  const inZone = w.rt.px + 0.5 >= 30 && w.rt.px + 0.5 < 32 && w.rt.py + 0.5 >= 30 && w.rt.py + 0.5 < 32;
  assert.equal(inZone, false, `vẫn đứng trong miệng mạch: ${w.rt.px},${w.rt.py}`);
  assert.equal(toll(w).hits.geyser, 1);
  // miệng mạch bị tường vây kín: không hất vào tường
  const boxed = withHazards(mapOf(20, 20, (x, y) => (x >= 4 && x <= 7 && y >= 4 && y <= 7 && !(x >= 5 && x <= 6 && y >= 5 && y <= 6) ? 4 : 1)), [{ kind: 'geyser', x: 5, y: 5, w: 2, h: 2 }]);
  const b = world({ tmj: boxed, rt: stateOf(5, 5) });
  let hits = 0;
  b.run(8, 0, 0, { each: () => { assert.ok(b.inside()); const t = toll(b); if (t) hits += t.hits.geyser; } });
  assert.ok(hits >= 1 && hits <= 3, `${hits} lần`);
});

test('nhịp: mỗi nhịp đều báo trước ≥ 900 ms rồi mới trúng, rồi nghỉ; offsetMs dời đúng nhịp; nhịp sai không làm hỏng', () => {
  for (const kind of ['rockfall', 'geyser']) {
    for (const period of [undefined, 0, -5, 300, 1500, 2400, 3400, 9000, 'abc', 1e9]) {
      const first = S.hazardBeat(kind, period, 0, 0);
      assert.ok(first.warnMs >= R.minWarnMs, `${kind} ${period}: báo ${first.warnMs}`);
      assert.ok(first.periodMs >= first.warnMs + first.strikeMs + 300);
      let prev = first, order = [first.phase];
      for (let t = 10; t < first.periodMs * 3; t += 10) {
        const b = S.hazardBeat(kind, period, 0, t);
        if (b.phase !== prev.phase) {
          order.push(b.phase);
          const next = { warn: 'strike', strike: 'rest', rest: 'warn' }[prev.phase];
          assert.equal(b.phase, next, `${kind} ${period}: ${prev.phase} → ${b.phase}`);
          if (b.phase === 'warn') assert.equal(b.cycle, prev.cycle + 1);
        }
        prev = b;
      }
      assert.ok(order.filter((p) => p === 'strike').length >= 3);
    }
    const a = S.hazardBeat(kind, 2400, 700, 5000), b = S.hazardBeat(kind, 2400, 0, 5700);
    assert.deepEqual(a, b);
  }
  // ô đá rơi tất định, nằm trong vùng, không chồng nhau
  const zone = { x: 10, y: 20, w: 5, h: 4 };
  for (let cycle = 0; cycle < 50; cycle++) {
    const spots = S.rockSpots(zone, cycle);
    assert.deepEqual(spots, S.rockSpots(zone, cycle));
    assert.ok(spots.length >= 1 && spots.length <= 6);
    for (const p of spots) assert.ok(p.x >= 10 && p.x < 15 && p.y >= 20 && p.y < 24, JSON.stringify(p));
  }
});

// ------------------------------------------------------------------ không kẹt, không chết

test('đi bừa 40 giây qua đủ loại bẫy xen tường và nước: luôn trên ô đi được, trong bản đồ, hồ sơ không đổi, không phần nào lỗi', () => {
  const kinds = S.HAZARD_KINDS;
  const base = mapOf(48, 48, (x, y) => ((x * 7 + y * 13) % 23 === 0 ? 4 : (x * 5 + y * 3) % 31 === 0 ? 5 : 1));
  const zones = [];
  for (let i = 0; i < 16; i++) zones.push({ kind: kinds[i % kinds.length], x: 1 + (i % 4) * 11, y: 1 + Math.floor(i / 4) * 11, w: 9, h: 9, props: kinds[i % kinds.length] === 'push' ? { dx: i % 2 ? 1 : -1, dy: 0.5 } : { periodMs: 1400 + i * 100, offsetMs: i * 333 } });
  const tmj = withHazards(base, zones);
  let rand = 12345;
  const roll = () => { rand = (Math.imul(rand, 1103515245) + 12345) >>> 0; return rand / 4294967296; };
  for (let run = 0; run < 3; run++) {
    const w = world({ tmj, rt: stateOf(6 + run * 12, 6 + run * 12) });
    if (!w.inside()) { w.rt.px = 2; w.rt.py = 2; }
    const before = JSON.stringify(w.profile);
    let dx = 0, dy = 0;
    const seen = quiet(() => w.run(40, 0, 0, { each: () => {
      if (roll() < 0.03) { dx = Math.round(roll() * 2 - 1); dy = Math.round(roll() * 2 - 1); }
      w.step(dx, dy, { sprint: roll() < 0.3 });
      assert.ok(w.inside(), `ra ngoài ô đi được ở ${w.rt.px},${w.rt.py}`);
      assert.ok(Number.isFinite(w.rt.px) && Number.isFinite(w.rt.py));
    } }));
    assert.deepEqual(seen, []);
    assert.equal(JSON.stringify(w.profile), before);
    const t = toll(w);
    if (t) for (const k of S.HAZARD_TOLL_KINDS) assert.ok(t.hits[k] >= 0 && t.hits[k] <= R.maxHits);
  }
});

test('Sức: 3000 lần trừ ngẫu nhiên không bao giờ âm, không kéo xuống dưới mức sàn, không trừ quá mức mỗi lần, Ấm không quá 100', () => {
  let rand = 99;
  const roll = (n) => { rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0; return Math.floor((rand / 4294967296) * n); };
  for (let i = 0; i < 3000; i++) {
    const start = [0, 3, R.staminaFloor, R.staminaFloor + 1, roll(101), 100, NaN, -20, 400][i % 9];
    const g = { stamina: start, warmth: [0, 50, 99, 100, NaN][i % 5] };
    const hits = { thorns: roll(60) - 5, rockfall: roll(60), geyser: roll(3) ? roll(60) : 'x', heat: roll(60), slow: 9 };
    const out = S.applyHazardHits(g, i % 50 ? hits : [1, 2]);
    const clean = Number.isFinite(start) ? Math.max(0, Math.min(100, start)) : 100;
    assert.ok(g.stamina >= 0 && Number.isFinite(g.stamina), `Sức ${g.stamina}`);
    assert.ok(g.stamina >= Math.min(clean, R.staminaFloor), `từ ${start} xuống ${g.stamina}`);
    assert.ok(out.staminaLost >= 0 && out.staminaLost <= R.maxPerToll);
    assert.ok(g.warmth >= 0 && g.warmth <= 100);
  }
});

// ------------------------------------------------------------------ vẽ

test('vẽ bẫy và lớp trên (đá rơi, cột nước, chữ bay, câu báo) suốt một nhịp ở cả bảy vùng: không lỗi, không số hỏng', () => {
  badDraws.length = 0;
  const tmj = withHazards(mapOf(60, 60), S.HAZARD_KINDS.map((kind, i) => ({ kind, x: 4 + (i % 4) * 12, y: 4 + Math.floor(i / 4) * 12, w: 6, h: 5, props: { dx: 1 } })));
  for (const theme of ['meadow', 'snow', 'desert', 'underwater', 'volcano', 'night', 'aurora']) {
    const w = world({ tmj, realm: realmOf({ theme }), rt: stateOf(30, 10) });
    const seen = quiet(() => {
      for (let t = 0; t < 3600; t += 120) {
        w.run(0.12, (t / 120) % 2 ? 1 : -1, 0);
        const canvas = fakeCanvas();
        canvas.clientWidth = 1600; canvas.clientHeight = 900;
        C.renderer.renderOverworldFrame({ ctx: canvas.getContext('2d'), nowMs: w.now, tmj: w.tmj, realm: w.realm, profile: w.profile, rt: w.rt });
        C.areas.drawHazards(fakeCanvas().getContext('2d'), tmj, theme, 0, 0, 1920, 1920, w.now);
      }
    });
    assert.deepEqual(seen, [], theme);
  }
  assert.deepEqual([...new Set(badDraws)].slice(0, 5), []);
});

// ------------------------------------------------------------------ quái tinh anh đi tuần

/** Đàn tinh anh thử, loài hay đuổi (EXPEDITION_WILD_PACKS trong bản gộp là mảng thường nên thêm vào được). */
const CHASER = S.EXPEDITION_WILD_PACKS.find((p) => C.wildlife.temperOf(p) === 'chase').monsterIds[0];
function addElite(realm, x, y) {
  const pack = { wildId: `${realm.mapId}_elite`, mapId: realm.mapId, nameVi: '', x, y, monsterIds: [CHASER], level: 1, elite: true };
  S.EXPEDITION_WILD_PACKS.push(pack);
  return pack;
}

test('tầm nhìn vẽ ra khớp đúng tầm phát hiện thật của quái (cùng con số trong overworld-wildlife.ts)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'client/src/expedition/overworld-wildlife.ts'), 'utf8');
  const body = src.slice(src.indexOf('function sees('), src.indexOf('function stepPack('));
  const P = C.core.PACK_SIGHT;
  assert.match(body, new RegExp(`hiddenByGrass \\? ${P.grass} : 1`));
  assert.match(body, new RegExp(`> ${P.cone};`));
  assert.match(body, new RegExp(`\\(ahead \\? ${P.runAhead} : ${P.runBehind}\\) : sim\\.gait === 'idle' \\? ${P.idle} : 1`));
  assert.match(body, new RegExp(`\\(ahead \\? ${P.ahead} : ${P.behind}\\)`));
  assert.ok(src.includes(`SAFE_RADIUS = ${P.safe}`), 'bán kính vùng an toàn');
  assert.equal(C.core.packSightReach('walk', false, true), P.ahead);
  assert.ok(C.core.packSightReach('run', false, false) > C.core.packSightReach('walk', false, false));
  assert.ok(C.core.packSightReach('walk', true, true) < P.ahead);
});

test('quái tinh anh đi tuần đúng đường, dừng ở góc; người đứng trước mặt thì bị thấy và vào trận như gặp quái thường', () => {
  const tmj = mapOf(60, 60);
  const realm = realmOf();
  const pack = addElite(realm, 30, 30);
  const route = C.core.patrolRouteOf(tmj, realm, pack);
  assert.ok(route && route.points.length >= 2, 'không tìm được đường tuần');
  const xs = route.points.map((p) => p.x), ys = route.points.map((p) => p.y);
  // người đứng xa ngoài tầm nhìn nhưng trong vòng 30 ô (xa hơn thì quái đứng yên chờ)
  const w = world({ tmj, realm, rt: stateOf(12, 12) });
  const corners = new Set();
  let paused = 0;
  w.run(20, 0, 0, { each: () => {
    const s = C.core.simOf(w.rt).packs.get(pack.wildId);
    if (!s) return;
    assert.ok(s.x >= Math.min(...xs) - 0.6 && s.x <= Math.max(...xs) + 0.6 && s.y >= Math.min(...ys) - 0.6 && s.y <= Math.max(...ys) + 0.6, `lạc đường: ${s.x},${s.y}`);
    route.points.forEach((p, i) => { if (Math.hypot(p.x - s.x, p.y - s.y) < 0.4) corners.add(i); });
    if (w.now < s.waitUntil) paused++;
  } });
  assert.ok(corners.size >= Math.min(3, route.points.length), `chỉ tới ${corners.size} góc`);
  assert.ok(paused > 30, 'không dừng ngó quanh');
  // đứng ngay trước mặt
  const s = C.core.simOf(w.rt).packs.get(pack.wildId);
  const look = C.core.dirVector(s.dir);
  w.rt.px = Math.round(s.x + look.x * 3); w.rt.py = Math.round(s.y + look.y * 3);
  assert.deepEqual(w.run(5, 0, 0), { kind: 'wild', targetId: pack.wildId });
});

test('quái tinh anh: lén đi sau lưng thì không bị thấy; ít đàn tinh anh trên mỗi khu thật', () => {
  const tmj = mapOf(60, 60);
  const realm = realmOf();
  const pack = addElite(realm, 30, 30);
  const w = world({ tmj, realm, rt: stateOf(12, 12) });
  w.run(0.05, 0, 0);
  const s = C.core.simOf(w.rt).packs.get(pack.wildId);
  // giữ quái đứng yên một lúc, nhìn sang phải; người đứng sau lưng cách 3 ô
  s.waitUntil = w.now + 1e9; s.dir = 6; s.tx = s.x; s.ty = s.y;
  const look = C.core.dirVector(6);
  w.rt.px = Math.round(s.x - look.x * 3); w.rt.py = Math.round(s.y - look.y * 3);
  w.run(0.5, 0, 0);
  assert.equal(s.mode, 'roam', 'sau lưng 3 ô mà vẫn bị thấy');
  // dữ liệu thật: mỗi khu chỉ vài đàn tinh anh
  const perArea = new Map();
  for (const p of S.EXPEDITION_WILD_PACKS) {
    if (!p.elite || p.wildId.startsWith('haz-')) continue;
    const key = `${p.mapId}/${S.packZoneId(p) ?? ''}`;
    perArea.set(key, (perArea.get(key) ?? 0) + 1);
  }
  assert.ok(perArea.size > 0, 'dữ liệu thật không có đàn tinh anh nào');
  for (const [area, n] of perArea) assert.ok(n <= 3, `${area}: ${n} đàn tinh anh`);
});

test('bản đồ nhỏ và bản đồ lớn (220×150): có dấu bẫy và quái tinh anh đã thấy, chỗ chưa thấy thì không lộ', () => {
  const tmj = withHazards(mapOf(220, 150), [{ kind: 'rockfall', x: 100, y: 70, w: 4, h: 4 }, { kind: 'slow', x: 10, y: 10, w: 4, h: 4 }, { kind: 'heat', x: 200, y: 140, w: 4, h: 4 }]);
  const seen = new Uint8Array(220 * 150);
  for (let y = 60; y < 80; y++) for (let x = 90; x < 110; x++) seen[y * 220 + x] = 1;
  const see = (p) => seen[p.y * 220 + p.x] === 1;
  const marks = C.explore.hazardMarkers(tmj, see);
  assert.equal(marks.length, 1, 'chỉ bẫy đã thấy, bỏ bùn');
  assert.equal(marks[0].kind, 'hazard');
  assert.match(marks[0].tone, /^rgb\(/);
  const realm = realmOf({ width: 220, height: 150 });
  const pack = addElite(realm, 100, 70);
  assert.deepEqual(C.explore.eliteMarkers(tmj, realm, profileOf(), see).map((m) => m.kind), ['elite']);
  assert.deepEqual(C.explore.eliteMarkers(tmj, realm, profileOf({ defeatedSinceRest: [pack.wildId] }), see), [], 'đã hạ thì không hiện');
  assert.deepEqual(C.explore.eliteMarkers(tmj, realm, profileOf(), () => false), [], 'chưa thấy thì không hiện');
  badDraws.length = 0;
  for (const kind of ['hazard', 'elite']) for (const edge of [false, true]) C.explore.drawMarker(fakeCanvas().getContext('2d'), { x: 3, y: 3, kind, tone: 'rgb(1,2,3)' }, 10, 10, edge, 500);
  assert.deepEqual(badDraws, []);
});

// ------------------------------------------------------------------ câu đố mới

test('câu đố mới (công tắc pha lê, xoay tượng, khối rune): 5 mức × 60 hạt giống đều giải được, tất định, máy chủ phát lại nhận', () => {
  for (const kind of S.TRIAL_PUZZLE_KINDS) {
    const rules = S.puzzleRules(kind);
    for (const level of [1, 2, 3, 4, 5]) {
      for (let i = 0; i < 60; i++) {
        const sp = { puzzleId: `t_${kind}`, zoneId: 'z', kind, level, seed: 7 + i * 104729, x: 0, y: 0, titleVi: '', hintVi: '' };
        const a = S.makePuzzle(sp), b = S.makePuzzle(sp);
        assert.deepEqual(a, b, `${kind} mức ${level}: cùng hạt ra đề khác`);
        assert.equal(rules.solved(a), false);
        const moves = rules.solve(a);
        assert.ok(moves && moves.length >= 3, `${kind} mức ${level} hạt ${sp.seed}: lời giải ${moves?.length}`);
        assert.deepEqual(S.skipMoves(sp), moves);
        assert.equal(S.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves }), true);
        assert.equal(S.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves: moves.slice(0, -1) }), false);
      }
    }
  }
});

test('công tắc pha lê: cột đang dựng chặn đường, giẫm quả cầu thì đổi màu cột; tới cửa rồi thì thôi', () => {
  const rules = S.puzzleRules('crystal_switch');
  const { CRYSTAL } = S;
  // hàng ngang: người · cột đỏ · cửa ; quả cầu ở dưới người
  const s = { w: 3, h: 2, cell: [CRYSTAL.floor, CRYSTAL.red, CRYSTAL.floor, CRYSTAL.orb, CRYSTAL.floor, CRYSTAL.rock], up: 0, player: 0, exit: 2 };
  assert.equal(S.crystalRaised(s, 1), true);
  assert.equal(rules.apply(s, 1), null, 'cột đỏ đang dựng mà đi qua được');
  const onOrb = rules.apply(s, 2);
  assert.equal(onOrb.up, 1);
  assert.equal(S.crystalRaised(onOrb, 1), false);
  const back = rules.apply(onOrb, 0);
  assert.equal(back.up, 1, 'rời cầu không đổi lại');
  const through = rules.apply(rules.apply(back, 1), 1);
  assert.equal(rules.solved(through), true);
  for (const m of [0, 1, 2, 3]) assert.equal(rules.apply(through, m), null);
  assert.deepEqual(s.up, 0, 'không sửa thế cũ');
});

test('xoay tượng: bấm một tượng thì nó quay 1/4 vòng và các tượng nối xích quay theo; bốn lần là về chỗ cũ', () => {
  const rules = S.puzzleRules('statue_gaze');
  const s = rules.make(31, 3);
  for (let i = 0; i < s.face.length; i++) {
    const next = rules.apply(s, i);
    assert.equal(next.face[i], (s.face[i] + 1) % 4);
    for (const [j, k] of s.links[i]) assert.equal(next.face[j], (s.face[j] + k + (j === i ? 1 : 0)) % 4);
    let cur = s;
    for (let n = 0; n < 4; n++) cur = rules.apply(cur, i);
    // xích một chiều: bốn lần bấm thì mọi tượng liên quan đều quay bội số của 4
    assert.deepEqual(cur.face, s.face);
  }
  assert.equal(rules.apply(s, -1), null);
  assert.equal(rules.apply(s, s.face.length), null);
  assert.ok(s.face.every((_, i) => S.statueNameVi(s, i).length > 2));
});

test('khối rune: lăn bốn lần một hướng thì rune về mặt cũ; lăn vào tường thì không đi; đóng ấn khi rune ở đáy', () => {
  const rules = S.puzzleRules('rune_cube');
  for (const face of [0, 1, 2, 3, 4, 5]) for (const dir of [0, 1, 2, 3]) {
    let f = face;
    for (let n = 0; n < 4; n++) f = S.rollFace(f, dir);
    assert.equal(f, face);
    assert.equal(S.rollFace(S.rollFace(face, dir), (dir + 2) % 4), face, 'lăn đi rồi lăn về phải về mặt cũ');
  }
  // rune ở mặt sau: lăn ngang không đổi mặt sau, tới ô ấn mà rune không ở đáy thì chưa đóng; ô kế là tường
  const s = { w: 4, h: 1, wall: [0, 0, 0, 1], seals: [2], done: [0], player: 0, rune: 1 };
  assert.equal(rules.apply(s, 0), null, 'lăn ra ngoài bàn');
  assert.equal(rules.apply(s, 3), null);
  const atSeal = rules.apply(rules.apply(s, 1), 1);
  assert.equal(atSeal.player, 2);
  assert.equal(atSeal.rune, 1);
  assert.equal(atSeal.done[0], 0, 'rune không ở đáy mà vẫn đóng ấn');
  assert.equal(rules.apply(atSeal, 1), null, 'lăn vào tường');
  // rune ở trên: lăn phải hai lần thì rune xuống đáy đúng lúc tới ô ấn
  const stamp = rules.apply(rules.apply({ ...s, rune: 0 }, 1), 1);
  assert.equal(stamp.rune, 5);
  assert.equal(stamp.done[0], 1);
  assert.equal(rules.solved(stamp), true);
  assert.equal(S.CUBE_FACE_VI.length, 6);
});
