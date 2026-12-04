/**
 * Lớp vẽ trận đấu (sân đấu, HUD, trình diễn) chạy trong Node: không trình duyệt, không cửa sổ.
 * Nạp thẳng mã client (TypeScript) với canvas giả và WebGL giả, rồi cho engine thật đánh trận thật.
 * Kiểm: không lỗi khi chạy, không toạ độ hỏng, không cắt ảnh ra ngoài sheet, chỗ đứng không trùng, đổi dự bị, đổi pha, triệu hồi, hết trận giữa hoạt ảnh.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

let root = __dirname;
while (!fs.existsSync(path.join(root, 'client/src/expedition')) && path.dirname(root) !== root) root = path.dirname(root);
const SRC = path.join(root, 'client/src/expedition');
const ASSETS = path.join(root, 'database-astral-expedition');
const clientReq = createRequire(path.join(root, 'client/package.json'));
let ts, three, React, renderToString;
try {
  ts = clientReq('typescript');
  three = clientReq('three');
  React = clientReq('react');
  ({ renderToString } = clientReq('react-dom/server'));
} catch { /* máy chỉ cài phần server */ }
const opts = { skip: !ts || !three || !renderToString ? 'thiếu gói của client' : false };

// ---------------------------------------------------------------- môi trường giả

/** canvas giả: bắt toạ độ hỏng, save/restore lệch, cắt ảnh ngoài sheet */
function fakeCtx(report) {
  let depth = 0;
  const store = {};
  const NUMERIC = new Set(['fillRect', 'strokeRect', 'clearRect', 'translate', 'scale', 'rotate', 'moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'quadraticCurveTo', 'bezierCurveTo', 'setTransform']);
  const ctx = new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'canvas') return { width: 780, height: 360, clientWidth: 1280, clientHeight: 720, dataset: t.dataset ??= {} };
      if (k === 'depth') return depth;
      return (...a) => {
        if (k === 'save') depth++;
        if (k === 'restore') { depth--; if (depth < 0) report('restore thừa'); }
        if (NUMERIC.has(k)) for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) report(`${String(k)} nhận ${v}`);
        if (k === 'drawImage') {
          const [img, ...r] = a;
          for (const v of r) if (!Number.isFinite(v)) report(`drawImage nhận ${v}`);
          if (r.length === 8 && img.width) {
            const [sx, sy, sw, sh] = r;
            if (sx < -0.01 || sy < -0.01 || sx + sw > img.width + 0.01 || sy + sh > img.height + 0.01) report(`cắt ngoài ảnh ${img.src}: ${sx},${sy},${sw},${sh} / ${img.width}×${img.height}`);
          }
        }
        if (k === 'fillText' || k === 'strokeText') for (const v of a.slice(1, 3)) if (!Number.isFinite(v)) report(`${String(k)} nhận ${v}`);
        if (k === 'measureText') return { width: String(a[0]).length * 6 };
        if (k === 'getImageData' || k === 'createImageData') { const w = a[k === 'getImageData' ? 2 : 0], h = a[k === 'getImageData' ? 3 : 1]; return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; }
        if (/^create.*Gradient$|createPattern/.test(String(k))) return { addColorStop() {} };
        return undefined;
      };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}

const noop = () => {};
function installGlobals() {
  const canvas = () => { const c = { width: 1, height: 1, style: {}, dataset: {}, addEventListener: noop, removeEventListener: noop }; const g = fakeCtx(noop); c.getContext = () => g; return c; };
  globalThis.window = globalThis.window ?? {
    matchMedia: () => ({ matches: env.calm, addEventListener: noop, removeEventListener: noop }),
    devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener: noop, removeEventListener: noop,
  };
  globalThis.document = globalThis.document ?? { createElement: canvas, createElementNS: canvas, activeElement: null, addEventListener: noop, removeEventListener: noop };
  globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem: noop };
  globalThis.Image = globalThis.Image ?? class { set src(_) {} };
}
const env = { calm: false, missing: new Set(), asked: new Map() };

const sizes = new Map();
function pngSize(rel) {
  if (env.missing.has(rel)) return undefined;
  if (sizes.has(rel)) return sizes.get(rel);
  const file = path.join(ASSETS, rel);
  let out;
  if (fs.existsSync(file)) {
    const b = Buffer.alloc(24);
    const fd = fs.openSync(file, 'r');
    fs.readSync(fd, b, 0, 24, 0);
    fs.closeSync(fd);
    out = { width: b.readUInt32BE(16), height: b.readUInt32BE(20), src: rel };
  }
  sizes.set(rel, out);
  return out;
}

class FakeRenderer {
  constructor() { this.info = { render: { calls: 0, triangles: 0 } }; this.capabilities = { getMaxAnisotropy: () => 4 }; FakeRenderer.alive++; }
  setPixelRatio() {} setClearColor() {} setDrawingBufferSize() {} forceContextLoss() { FakeRenderer.alive--; } dispose() {}
  render(scene, camera) {
    this.info.render.calls++;
    scene.updateMatrixWorld();
    const bad = (v) => !Number.isFinite(v);
    if (bad(camera.position.x) || bad(camera.position.y) || bad(camera.position.z) || bad(camera.fov)) throw new Error('máy quay hỏng toạ độ');
    for (const o of scene.children) if (o.visible && (bad(o.position.x) || bad(o.position.y) || bad(o.position.z) || bad(o.scale.x))) throw new Error(`vật thể hỏng toạ độ: ${o.type}`);
  }
}
FakeRenderer.alive = 0;

const loaded = new Map();
function load(file) {
  const full = path.resolve(file);
  if (loaded.has(full)) return loaded.get(full).exports;
  const mod = { exports: {} };
  loaded.set(full, mod);
  const src = fs.readFileSync(full, 'utf8').replace(/import\.meta\.env/g, '({})');
  const js = ts.transpileModule(src, { compilerOptions: { module: 'CommonJS', target: 'ES2022', jsx: 'react-jsx', esModuleInterop: true }, fileName: full }).outputText;
  new Function('require', 'module', 'exports', js)((id) => resolve(id, full), mod, mod.exports);
  return mod.exports;
}
const sfx = [];
const STUBS = {
  store: () => ({
    __esModule: true,
    STATUS_ICON_ATLAS: 'ui/status-icons.png',
    expeditionAssetUrl: (p) => `/${p}`,
    getCachedImage: (p) => pngSize(p),
    loadExpeditionImage: (p) => { env.asked.set(p, (env.asked.get(p) ?? 0) + 1); const s = pngSize(p); return s ? Promise.resolve(s) : Promise.reject(new Error(p)); },
    getCachedArenaAtlas: (map) => { const f = path.join(ASSETS, `battle-scenes/${map}/arena/props.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : undefined; },
    loadArenaAtlas: () => Promise.reject(new Error('không có')),
  }),
  sound: () => ({ __esModule: true, playExpeditionSfx: (k) => { sfx.push(k); }, playHeroStrike: noop }),
  'menu-ui': () => ({ __esModule: true, SkillGlyph: () => null, portraitUrl: (id) => `/${id}.png`, STAT_SHORT_VI: {} }),
  'progression-ui': () => ({ __esModule: true, CharmIcon: () => null }),
  'weapon-art': () => ({ __esModule: true, EquipmentName: () => null, WeaponIcon: () => null, isMythicWeapon: () => false }),
  'enhance-panel': () => ({ __esModule: true, MaterialChip: ({ id, have }) => React.createElement('i', null, `${id}×${have}`) }),
};
const stubbed = new Map();
function resolve(id, from) {
  if (id.endsWith('.css')) return {};
  if (id === 'three') return { ...three, __esModule: true, WebGLRenderer: FakeRenderer };
  if (!id.startsWith('.')) return clientReq(id);
  const base = path.basename(id);
  const abs = path.resolve(path.dirname(from), id);
  if (abs === path.join(root, 'shared/src')) return S;
  if (abs.startsWith(path.join(root, 'shared/src/'))) return require(path.join('../dist/shared/src', path.relative(path.join(root, 'shared/src'), abs)) + '.js');
  if (STUBS[base] || base === 'assetLoader') {
    const key = base === 'assetLoader' ? 'store' : base;
    if (!stubbed.has(key)) stubbed.set(key, STUBS[key]());
    return stubbed.get(key);
  }
  if (base === 'shared') return { ...S, __esModule: true };
  for (const ext of ['.ts', '.tsx']) if (fs.existsSync(abs + ext)) return load(abs + ext);
  if (abs.endsWith('.json')) return JSON.parse(fs.readFileSync(abs, 'utf8'));
  throw new Error(`không nạp được ${id} từ ${from}`);
}
const client = (name) => { installGlobals(); return load(path.join(SRC, name)); };

// ---------------------------------------------------------------- dựng trận

const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
function profileOf(party, { level = 40, reserve = [] } = {}) {
  const p = createStarterProfile('p_view');
  for (const heroId of [...party, ...reserve]) p.heroes[heroId] = { heroId, level, exp: 0, awakeningRank: 0, shards: 0, skillLevels: {}, treeNodes: [] };
  p.activeParty = [...party];
  p.reserveParty = [...reserve];
  return p;
}
function fight(kind, targetId, mapId, o = {}) {
  return S.createBattleSession({ battleId: `v_${targetId}`, battleSeed: o.seed ?? 4711, profile: profileOf(o.party ?? PARTY, o), encounterKind: kind, targetId, mapId });
}

/** Sân khấu chạy theo đồng hồ giả, mỗi khung 40 ms. */
function stageOf(session, { with3d = true, calm = false } = {}) {
  env.calm = calm;
  const R = client('battleRenderer.ts');
  const problems = [];
  const ctx = fakeCtx((m) => problems.push(m));
  const vis = R.createBattleVisualState();
  let stage;
  if (with3d) {
    const { Battle3DStage } = client('battle3d.ts');
    stage = new Battle3DStage({ clientWidth: 1280, clientHeight: 720, dataset: {}, addEventListener: noop, removeEventListener: noop });
    vis.view3d = stage;
  }
  const V = {
    R, ctx, vis, stage, problems, session, now: 10_000,
    frame(ms = 40) {
      V.now += ms;
      R.renderBattleCanvas({ ctx, nowMs: V.now, session, vis });
      assert.equal(ctx.depth, 0, 'save/restore phải cân');
    },
    run(ms) { for (let t = 0; t < ms; t += 40) V.frame(); },
    /** một lượt đầy đủ như ExpeditionBoard: lao tới, nhịp đánh, engine, trình diễn */
    turn(rng, log, act) {
      const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
      const rec = act ?? S.autoBattleAction(session, { stepIndex: log.length, grade: 'perfect', defense: (_u, i) => (['parry', 'hit', 'dodge'])[i % 3] });
      if (actor.side === 'enemy' && actor.staggerTurns === 0) {
        const move = S.getActiveEnemyMove(session);
        if (move.hitBeatsMs.length) {
          const targetUids = S.getEnemyIntentTargets(session);
          vis.motion = { actorUid: actor.unitUid, targetUids, startMs: V.now + 380, beats: move.hitBeatsMs, melee: ['lunge', 'combo', 'leap', 'feint', 'dash'].includes(move.anim), anim: move.anim };
          vis.telegraphBanner = { moveNameVi: move.nameVi, detailVi: move.telegraphVi };
          V.run(380 + move.hitBeatsMs[0]);
          vis.response = { targetUids, row: 3, at: V.now, landed: true };
          V.run(move.hitBeatsMs.at(-1) - move.hitBeatsMs[0] + 260);
          vis.telegraphBanner = null;
        }
      } else if (rec.kind === 'player_skill') {
        const sk = S.EXPEDITION_SKILLS_BY_ID[rec.skillId];
        const r = S.resolveSkillFor(actor, sk, rec.choice);
        const beats = /enem/.test(r.skill.targetScope) ? r.hits.filter((h) => h.powerMult > 0).map((h) => h.timedHitOffsetMs) : [];
        if (beats.length) {
          vis.motion = { actorUid: actor.unitUid, targetUids: rec.targetUid ? [rec.targetUid] : [], startMs: V.now + 240, beats, melee: true, skillId: rec.skillId };
          V.run(240 + beats.at(-1) + 90);
        }
        vis.castSkillId = rec.skillId;
      }
      const events = S.executeTurnAction(session, rec, rng);
      log.push(rec);
      const dur = R.enqueueEventsIntoVisuals({ vis, session, events, actorUid: rec.actorUid, kind: rec.kind, skillSlotKind: 'active', nowMs: V.now });
      assert.ok(Number.isFinite(dur) && dur > 0 && dur < 12_000, `thời lượng lạ: ${dur}`);
      for (const p of vis.popups) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.bornMs) && p.text !== 'undefined' && p.text !== 'NaN', `chữ nổi hỏng: ${JSON.stringify(p)}`);
      V.run(dur + 120);
      return { events, dur };
    },
    /** mọi địch còn sống đứng chỗ khác nhau */
    checkSpots() {
      const spots = session.combatants.filter((c) => c.side === 'enemy' && c.alive).map((c) => { const a = R.getCombatantScreenAnchor(session, c); return `${a.x},${a.y}`; });
      assert.equal(new Set(spots).size, spots.length, `địch đứng chồng nhau: ${spots.join(' | ')}`);
    },
    clean() { assert.deepEqual([...new Set(problems)], []); },
    end() { stage?.dispose(); },
  };
  return V;
}

// ---------------------------------------------------------------- hàm thuần

test('chỗ đứng: 5 địch không trùng, con mới không giẫm lên xác, hết chỗ thì dùng lại', opts, () => {
  const { getCombatantScreenAnchor } = client('battle-slots.ts');
  for (const boss of [false, true]) {
    const foe = (i) => ({ unitUid: `e${i}`, side: 'enemy', alive: true, isBoss: false });
    const s = { combatants: [...(boss ? [{ unitUid: 'b', side: 'enemy', alive: true, isBoss: true }] : []), ...[0, 1, 2, 3].map(foe)] };
    const at = (u) => { const a = getCombatantScreenAnchor(s, u); return `${a.x},${a.y}`; };
    const live = () => s.combatants.filter((c) => c.alive).map(at);
    assert.equal(new Set(live()).size, live().length);
    const dead = s.combatants.at(-4);
    const spot = at(dead);
    dead.alive = false;
    const fifth = foe(9);
    s.combatants.push(fifth);
    assert.notEqual(at(fifth), spot, 'còn chỗ trống thì không đứng lên xác');
    const sixth = foe(10);
    s.combatants.push(sixth);
    assert.equal(at(sixth), spot, 'hết chỗ thì dùng lại chỗ con đã gục');
    assert.equal(new Set(live()).size, live().length);
    assert.equal(at(dead), spot, 'xác không nhảy chỗ');
  }
});

test('hiện ra và rời sân: triệu hồi hiện dần, gục thì nằm lại rồi tan, rời trận thì tan ngay, Trùm nằm lại', opts, () => {
  const { trackPresence, presenceOf, markSpawn, SPAWN_MS, DEATH_HOLD_MS, DEATH_FADE_MS } = client('battle-slots.ts');
  const a = { unitUid: 'a', side: 'enemy', alive: true };
  const b = { unitUid: 'b', side: 'enemy', alive: true, isBoss: true };
  const s = { combatants: [a, b] };
  trackPresence(s, 0);
  assert.equal(presenceOf(s, a, 0).spawn, 1, 'địch có sẵn từ đầu thì hiện luôn');
  const add = { unitUid: 'c', side: 'enemy', alive: true };
  s.combatants.push(add);
  markSpawn(s, 'c', 500);
  trackPresence(s, 100);
  assert.equal(presenceOf(s, add, 400).spawn, 0);
  assert.ok(presenceOf(s, add, 500 + SPAWN_MS / 2).spawn > 0.4);
  assert.equal(presenceOf(s, add, 500 + SPAWN_MS).spawn, 1);
  a.alive = false; b.alive = false; add.alive = false; add.mech = { gone: true };
  trackPresence(s, 2000);
  assert.equal(presenceOf(s, a, 2000 + DEATH_HOLD_MS - 10).gone, 0);
  assert.equal(presenceOf(s, a, 2000 + DEATH_HOLD_MS + DEATH_FADE_MS + 10).gone, 1);
  assert.ok(presenceOf(s, add, 2000 + 400).gone > 0, 'rời trận thì tan ngay');
  assert.equal(presenceOf(s, b, 9000).gone, 0, 'Trùm nằm lại tới hết trận');
});

test('đổi dự bị: người cũ tan dần, người mới hiện sau, tải lại trang không tính là đổi', opts, () => {
  const { newRoster, trackRoster, leavingShown, enteringShown, SWAP_MS } = client('battle-roster.ts');
  const r = newRoster();
  assert.equal(trackRoster(r, ['a', 'b'], 0), false);
  assert.equal(trackRoster(r, ['a', 'b'], 50), false);
  assert.equal(enteringShown(r, 'a', 50), 1);
  assert.equal(trackRoster(r, ['x', 'y'], 1000), true);
  assert.equal(leavingShown(r, 'a', 1000), 1);
  assert.equal(enteringShown(r, 'x', 1000), 0);
  assert.equal(leavingShown(r, 'a', 1000 + SWAP_MS), undefined);
  assert.equal(enteringShown(r, 'x', 1000 + SWAP_MS), 1);
});

test('chớp sáng không quá 3 lần mỗi giây', opts, () => {
  const { flashAllowed } = client('battle-roster.ts');
  let last = -1e9;
  const shown = [];
  for (let t = 0; t < 3000; t += 60) if (flashAllowed(last, t)) { last = t; shown.push(t); }
  for (const t of shown) assert.ok(shown.filter((x) => x >= t && x < t + 1000).length <= 3);
});

test('khung dừng: giờ vẽ không chạy lùi và bắt kịp giờ thật trước nhịp kế', opts, () => {
  const { warpMotionTime } = client('battle-time.ts');
  for (const beats of [[200], [200, 420, 640], [100, 200, 300, 400, 500]]) {
    for (const skillId of [undefined, 'x']) {
      const vis = { motion: { startMs: 1000, beats, skillId, targetUids: [] } };
      let prev = -1;
      for (let t = 900; t < 3000; t += 4) {
        const w = warpMotionTime(vis, t, true);
        assert.ok(w >= prev - 1e-6 && w <= t + 1e-6, `giờ vẽ lùi ở ${t}`);
        prev = w;
      }
      for (const b of beats) assert.ok(Math.abs(warpMotionTime(vis, 1000 + b, true) - (1000 + b)) < 1, 'nhịp phải khớp giờ thật');
      assert.equal(warpMotionTime(vis, 1111, false), 1111);
    }
  }
});

test('cảnh dựng: bỏ qua được, cảnh giới thiệu nhường đòn, tắt cảnh thì không có, chờ ngắn khi không có Trùm', opts, async () => {
  env.calm = false;
  const D = client('battle-director.ts');
  const { battleOptions } = client('battle-options.ts');
  const boss = { unitUid: 'b', side: 'enemy', alive: true, isBoss: true, hp: 10, maxHp: 10 };
  const s = { combatants: [boss, { unitUid: 'h', side: 'party', alive: true }], activeActorUid: 'h', round: 1 };
  assert.ok(D.battleIntroMs(s) > 3000);
  assert.equal(D.battleIntroMs({ combatants: [{ side: 'enemy', alive: true }] }), D.BASE_ENTER_MS);
  const vis = {};
  D.beginBattle(vis, s, 100);
  assert.equal(vis.cinema.kind, 'intro');
  vis.telegraphBanner = {};
  D.stepCinema(vis, 200);
  assert.equal(vis.cinema, undefined, 'địch ra đòn thì cảnh giới thiệu nhường');
  D.queueCinema(vis, { kind: 'phase', uid: 'b', startedMs: 300, durationMs: 1000 });
  vis.telegraphBanner = undefined;
  D.stepCinema(vis, 310);
  assert.equal(D.cinemaActive(vis, 320)?.kind, 'phase');
  let called = 0;
  D.afterBattleBeat(vis, 60_000, () => { called++; });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(D.skipCinema(vis), true);
  D.stepCinema(vis, 330);
  assert.equal(D.cinemaActive(vis, 330), undefined);
  await new Promise((r) => setTimeout(r, 420));
  assert.equal(called, 1, 'bỏ qua cảnh thì lượt sau tới sớm và chỉ gọi một lần');
  battleOptions.scenes = false;
  assert.equal(D.battleIntroMs(s), D.BASE_ENTER_MS);
  battleOptions.scenes = true;
  const late = {};
  D.beginBattle(late, { ...s, round: 4 }, 100);
  assert.equal(late.cinema, undefined, 'vào lại trận dở thì không giới thiệu lại');
});

// ---------------------------------------------------------------- bảng hiệu ứng

test('mọi fxKey của tài liệu và của engine đều có họ hiệu ứng và chất liệu', opts, () => {
  const K = client('battle-fx-keys.ts');
  const keys = new Set();
  const doc = path.join(root, 'specs/011-expedition-renewal/contracts/boss-fx.md');
  for (const m of fs.readFileSync(doc, 'utf8').matchAll(/`([a-z]+\.[a-z0-9_]+)`/g)) keys.add(m[1]);
  keys.delete('session.arena'); // tên trường, không phải khoá hiệu ứng
  const before = keys.size;
  assert.ok(before > 100, `tài liệu chỉ có ${before} khoá`);
  for (const f of fs.readdirSync(path.join(root, 'shared/src/expedition'))) {
    if (!/^(boss-mechanics|enemy-ai|monster-moves|hero-kits-[abc]|battle-engine)/.test(f)) continue;
    const src = fs.readFileSync(path.join(root, 'shared/src/expedition', f), 'utf8');
    for (const m of src.matchAll(/'((?:open|cut|crack|guard|drain|steal|mark|hurt|warn|shift|hide|show|call|fury|flee|boom|note)\.[a-z0-9_]+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/'((?:miran|karen|park|kai|nerio|corvin|rhea|mara|aurelia|soren|luma|jung|seok)_[a-z_]+)'\)/g)) if (/emit/.test(src.slice(Math.max(0, m.index - 120), m.index))) keys.add(m[1]);
  }
  for (const k of ['negate', 'kai_XDL', 'kai_LXD', 'mara_lull', 'karen_orange']) keys.add(k);
  const bare = [...keys].filter((k) => !K.fxFamily(k));
  assert.deepEqual(bare, [], 'khoá chưa có họ');
  for (const k of [...keys, 'khoa.la_hoac', 'zzz']) {
    const t = K.themeFor(k, 'Pyre');
    assert.ok(t && Number.isFinite(t.a), k);
    assert.match(K.fxTextColor(k, 'Tide'), /^#[0-9a-f]{6}$/);
  }
});

test('mọi fxKey chạy được trên kho hiệu ứng, kể cả khoá lạ và chế độ giảm chuyển động', opts, () => {
  installGlobals();
  const { BattleFx, runFxKey, runSummon, runBreak, runPhase, runDeath } = client('battle-fx.ts');
  const { ParticlePool, GlyphPool } = client('battle-gpu-fx.ts');
  const THREE = resolve('three', '');
  const p = new ParticlePool(300), g = new GlyphPool(60);
  const fx = new BattleFx(p, g, { shake: noop, flash: noop });
  const keys = ['negate', 'kai_XDL', 'zzz', 'khoa.la_hoac'];
  for (const m of fs.readFileSync(path.join(root, 'specs/011-expedition-renewal/contracts/boss-fx.md'), 'utf8').matchAll(/`([a-z]+\.[a-z0-9_]+)`/g)) keys.push(m[1]);
  for (const calm of [false, true]) {
    let now = 1000;
    for (const k of keys) {
      now += 30;
      p.begin(now / 1000); g.begin(now / 1000);
      runFxKey(fx, k, { now, from: new THREE.Vector3(-3, 0, 1), to: new THREE.Vector3(3, 0, -1), fromH: 2, toH: 3, element: 'Frost', calm });
      p.flush(); g.flush();
    }
    runSummon(fx, now, new THREE.Vector3(), 2, undefined, calm);
    runBreak(fx, now, new THREE.Vector3(), 2, calm);
    runPhase(fx, now, new THREE.Vector3(), 2, 'Solar', calm);
    runDeath(fx, new THREE.Vector3(), 2, undefined, true);
  }
  p.dispose(); g.dispose();
});

// ---------------------------------------------------------------- trận thật

for (const boss of S.EXPEDITION_BOSSES) {
  test(`trận Trùm ${boss.nameVi}: vẽ trọn nhiều lượt, đổi pha, triệu hồi, không lỗi`, opts, () => {
    const session = fight('boss', boss.bossId, boss.mapId, { level: 45 });
    const V = stageOf(session);
    const rng = new S.Mulberry32(session.battleSeed);
    const log = [];
    V.run(400);
    assert.equal(V.vis.cinema?.kind, 'intro', 'Trùm phải có cảnh giới thiệu');
    const kinds = new Set();
    const foe = session.combatants.find((c) => c.isBoss);
    const hud = client('battle-mech-hud.tsx');
    let bossHud = 0;
    for (let i = 0; i < 26 && session.state !== 'VICTORY' && session.state !== 'DEFEAT'; i++) {
      // ép sang từng pha để chắc chắn có cảnh chuyển pha
      if (i === 8 || i === 16) { const ph = boss.phases[i === 8 ? 1 : 2]; if (ph && foe.hp > foe.maxHp * ph.hpThresholdRatio) foe.hp = Math.floor(foe.maxHp * ph.hpThresholdRatio); }
      for (const h of session.combatants) if (h.side === 'party' && h.alive) h.hp = Math.max(h.hp, Math.round(h.maxHp * 0.6));
      const { events } = V.turn(rng, log);
      for (const e of events) kinds.add(e.kind);
      V.checkSpots();
      bossHud += hud.foeHuds(foe, session).length;
      for (const c of session.combatants) for (const h of c.side === 'party' ? hud.heroHuds(c, session) : hud.foeHuds(c, session)) assert.ok(h.nameVi && h.color, `MechHud thiếu tên / màu: ${c.templateId}`);
    }
    assert.ok(kinds.has('boss_phase_shift'), 'phải đi qua đổi pha');
    assert.ok(bossHud > 0, 'Trùm phải có HUD cơ chế');
    V.clean();
    V.end();
  });
}

test('bản vẽ 2D dự phòng và chế độ giảm chuyển động: mỗi vùng một trận quái / Gác Cổng, không lỗi', opts, () => {
  for (const realm of S.EXPEDITION_REALMS) {
    const gate = realm.gatekeeperIds[0];
    for (const [with3d, calm] of [[false, false], [true, true]]) {
      const session = fight('gatekeeper', gate, realm.mapId, { level: 30 });
      const V = stageOf(session, { with3d, calm });
      const rng = new S.Mulberry32(session.battleSeed);
      const log = [];
      for (let i = 0; i < 9 && session.state !== 'VICTORY' && session.state !== 'DEFEAT'; i++) { V.turn(rng, log); V.checkSpots(); }
      if (!with3d) assert.ok((V.vis.fxQueue ?? []).length < 60, 'chế độ 2D không được dồn lệnh hiệu ứng');
      V.clean();
      V.end();
    }
  }
  env.calm = false;
});

test('thiếu ảnh: trận vẫn chạy, có dáng thay thế, không hỏi máy chủ mỗi khung', opts, async () => {
  const session = fight('boss', 'sylvan_warden', '01-dawn-meadow');
  // mất cả sheet cũ lẫn sheet tư thế mới (-battle2)
  for (const c of session.combatants) {
    const ref = c.spriteRef ?? `units/heroes/${c.templateId}-battle.png`;
    env.missing.add(ref);
    env.missing.add(ref.replace(/-battle\.png$/, '-battle2.png'));
  }
  env.asked.clear();
  const V = stageOf(session);
  V.run(200);
  await new Promise((r) => setTimeout(r, 5));
  V.run(4000);
  await new Promise((r) => setTimeout(r, 5));
  V.run(400);
  const boss = session.combatants.find((c) => c.isBoss);
  for (const ref of [boss.spriteRef, boss.spriteRef.replace(/-battle\.png$/, '-battle2.png')]) assert.ok((env.asked.get(ref) ?? 0) <= 2, `hỏi ảnh hỏng ${ref} ${env.asked.get(ref)} lần`);
  assert.equal(V.stage.units.get(boss.unitUid).sheet, '#stand-in');
  assert.ok(V.stage.units.get(boss.unitUid).sprite.visible, 'vẫn thấy có ai đứng đó');
  env.missing.clear();
  V.run(200);
  assert.ok([boss.spriteRef, boss.spriteRef.replace(/-battle\.png$/, '-battle2.png')].includes(V.stage.units.get(boss.unitUid).sheet), 'ảnh về thì thay dáng tạm');
  V.clean();
  V.end();
});

test('địch tự rời trận và địch không chọn được: vẽ đúng, mục tiêu chuyển sang con khác', opts, () => {
  const session = fight('wild', '01-dawn-meadow_wild_2', '01-dawn-meadow');
  const V = stageOf(session);
  V.run(300);
  const foes = session.combatants.filter((c) => c.side === 'enemy');
  const first = foes[0];
  first.untargetable = true;
  assert.equal(V.R.isTargetable(first), false);
  V.run(1500);
  assert.ok(V.stage.units.get(first.unitUid).ghost > 0.8, 'con ẩn mình phải mờ đi');
  first.untargetable = false;
  first.alive = false;
  first.hp = 0;
  first.mech = { ...(first.mech ?? {}), gone: true };
  V.run(1200);
  assert.equal(V.stage.units.get(first.unitUid).sprite.visible, false, 'con rời trận phải biến mất');
  V.clean();
  V.end();
});

test('cả đội gục thì đội dự bị vào: số cuối hiện đúng chỗ người cũ, người cũ tan, người mới hiện', opts, () => {
  const session = fight('wild', '01-dawn-meadow_wild_2', '01-dawn-meadow', { party: ['gustave_blade'], reserve: ['celine_prism', 'lyra_frostbow'], level: 5 });
  const V = stageOf(session);
  V.run(300);
  const old = session.combatants.find((c) => c.side === 'party');
  const home = { ...V.R.getCombatantScreenAnchor(session, old) };
  const rng = new S.Mulberry32(3);
  const foe = session.combatants.find((c) => c.side === 'enemy');
  let swapped = false;
  for (let i = 0; i < 60 && !swapped; i++) {
    old.hp = Math.min(old.hp, 1); old.shieldHp = 0; old.eva = 0;
    session.state = 'ENEMY_TELEGRAPH';
    session.activeActorUid = foe.unitUid;
    session.enemyIntent = S.planEnemyIntent(session, foe);
    const move = S.getActiveEnemyMove(session);
    const defenseGrades = Object.fromEntries(S.getEnemyIntentTargets(session).map((u) => [u, move.hitBeatsMs.map(() => 'hit')]));
    const events = S.executeTurnAction(session, { stepIndex: i, actorUid: foe.unitUid, kind: 'enemy_turn', defenseGrades }, rng);
    const dur = V.R.enqueueEventsIntoVisuals({ vis: V.vis, session, events, actorUid: foe.unitUid, kind: 'enemy_turn', nowMs: V.now });
    swapped = !session.combatants.includes(old);
    if (swapped) {
      assert.ok(dur >= 1700, 'lượt sau phải chờ đổi người xong');
      const hit = V.vis.popups.find((p) => p.uid === old.unitUid);
      if (hit) assert.equal(hit.x, home.x);
      V.run(200);
      const gone = V.stage.units.get(old.unitUid);
      assert.ok(gone?.sprite.visible, 'người cũ còn nằm lại một lúc');
      const fresh = session.combatants.filter((c) => c.side === 'party');
      assert.ok(fresh.length >= 1);
      for (const f of fresh) assert.equal(V.stage.units.get(f.unitUid).sprite.visible, false, 'người mới chưa hiện');
      V.run(dur);
      assert.equal(V.stage.units.has(old.unitUid), false, 'người cũ phải được dọn');
      for (const f of fresh) assert.ok(V.stage.units.get(f.unitUid).sprite.visible, 'người mới phải hiện');
    } else V.run(dur);
  }
  assert.ok(swapped, 'phải có đổi dự bị');
  V.clean();
  V.end();
});

test('hết trận hoặc rút lui giữa hoạt ảnh: dọn sạch, trả ngữ cảnh đồ hoạ', opts, () => {
  const before = FakeRenderer.alive;
  for (let i = 0; i < 6; i++) {
    const session = fight('boss', 'sylvan_warden', '01-dawn-meadow', { seed: i + 1 });
    const V = stageOf(session);
    V.run(500);
    const hero = session.combatants.find((c) => c.side === 'party');
    const foe = session.combatants.find((c) => c.isBoss);
    V.vis.motion = { actorUid: hero.unitUid, targetUids: [foe.unitUid], startMs: V.now, beats: [200, 400], melee: true, skillId: S.EXPEDITION_HEROES_BY_ID[hero.templateId].skillIds[0] };
    V.run(240);
    V.end();
    delete V.vis.view3d;
    V.run(400); // canvas 2D còn vẽ thêm vài khung sau khi sân 3D đã đóng
    assert.equal(V.stage.units.size, 0);
    V.clean();
  }
  assert.equal(FakeRenderer.alive, before, 'mỗi trận phải trả lại ngữ cảnh WebGL');
});

test('thắng trận: có cảnh đòn kết; thua trận: có cảnh gục ngã; cả hai chờ đủ', opts, () => {
  for (const won of [true, false]) {
    const session = fight('boss', 'sylvan_warden', '01-dawn-meadow');
    const V = stageOf(session);
    V.run(100);
    const hero = session.combatants.find((c) => c.side === 'party');
    const foe = session.combatants.find((c) => c.isBoss);
    session.state = won ? 'VICTORY' : 'DEFEAT';
    if (won) { foe.hp = 0; foe.alive = false; } else for (const c of session.combatants) if (c.side === 'party') { c.hp = 0; c.alive = false; }
    const dur = V.R.enqueueEventsIntoVisuals({ vis: V.vis, session, events: [{ kind: 'hit', actorUid: hero.unitUid, targetUid: foe.unitUid, amount: 999 }], actorUid: won ? hero.unitUid : foe.unitUid, kind: won ? 'player_skill' : 'enemy_turn', nowMs: V.now });
    V.run(400);
    assert.equal(V.vis.cinema?.kind, won ? 'finish' : 'defeat');
    assert.ok(dur >= 1400);
    V.run(dur);
    V.clean();
    V.end();
  }
});

// ---------------------------------------------------------------- HUD

function hudProps(session, vis, over = {}) {
  return {
    session, vis, cinematic: false, canvasRef: { current: null }, menuOpen: true, defending: false, attackerUid: '', setAttackerUid: noop,
    parryKey: 'K', dodgeKey: 'L', basicKey: 'J', switchKey: 'Tab', counterKey: 'W', targetUid: undefined, setTargetUid: noop, onSkill: noop, onDefense: noop,
    special: null, onItem: noop, onRetreat: noop, cutIn: null, ...over,
  };
}

// ---------------------------------------------------------------- né đòn thời gian thực, Loạn Đả

/** chạy một lượt địch bằng né đòn thời gian thực, bấm phím ngẫu nhiên có hạt giống */
function realtimeTurn(V, session, rnd, { mash = true, onDone } = {}) {
  const RT = client('battle-realtime.ts');
  const move = S.getActiveEnemyMove(session);
  const targetUids = S.getEnemyIntentTargets(session);
  let grades;
  const run = RT.startRealtimeDefense({ session, vis: V.vis, move, actorUid: session.activeActorUid, targetUids, bindings: {}, now: V.now, onDone: (g) => { grades = g; onDone?.(g); } });
  assert.ok(run, `${move.moveId} (${move.hitBeatsMs.length} nhịp, ${targetUids.length} mục tiêu, sân ${Boolean(V.vis.view3d)}) không bắt đầu được`);
  assert.equal(V.vis.realtime, run);
  const keys = ['left', 'right', 'up', 'down', 'dash', 'jump', 'parry', 'counter'];
  for (let i = 0; i < 400 && !grades; i++) {
    if (mash && rnd() < 0.4) run.input(keys[Math.floor(rnd() * keys.length)], rnd() < 0.6, V.now + 5);
    V.frame(16 + Math.floor(rnd() * 30));
  }
  assert.ok(grades, `${move.moveId}: né đòn không kết thúc`);
  assert.equal(grades.length, move.hitBeatsMs.length);
  assert.equal(V.vis.realtime, undefined, 'xong phải gỡ khỏi vis');
  return { grades, targetUids };
}

for (const boss of S.EXPEDITION_BOSSES) {
  test(`né đòn thời gian thực với ${boss.nameVi}: nhiều lượt, đổi pha, hình không hỏng, engine nhận điểm`, opts, () => {
    const session = fight('boss', boss.bossId, boss.mapId, { level: 45 });
    const V = stageOf(session);
    const rng = new S.Mulberry32(session.battleSeed);
    const rnd = new S.Mulberry32(boss.bossId.length * 97 + 5);
    const next = () => rnd.next();
    const log = [];
    const foe = session.combatants.find((c) => c.isBoss);
    V.run(400);
    let played = 0;
    for (let i = 0; i < 60 && played < 5 && session.state !== 'VICTORY' && session.state !== 'DEFEAT'; i++) {
      if (i === 6 || i === 12) { const ph = boss.phases[i === 6 ? 1 : 2]; if (ph && foe.hp > foe.maxHp * ph.hpThresholdRatio) foe.hp = Math.floor(foe.maxHp * ph.hpThresholdRatio); }
      // giữ cả hai bên còn máu để trận đủ dài
      for (const c of session.combatants) if (c.side === 'party' && c.alive) c.hp = c.maxHp;
      if (foe.alive) foe.hp = Math.max(foe.hp, Math.floor(foe.maxHp * (i < 6 ? 0.9 : i < 12 ? 0.5 : 0.25)));
      const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
      if (actor.side !== 'enemy' || actor.staggerTurns > 0 || !S.getActiveEnemyMove(session).hitBeatsMs.length) { V.turn(rng, log); continue; }
      const r = realtimeTurn(V, session, next);
      played++;
      const rec = { stepIndex: log.length, actorUid: actor.unitUid, kind: 'enemy_turn', defenseGrades: Object.fromEntries(r.targetUids.map((u) => [u, r.grades])) };
      const events = S.executeTurnAction(session, rec, rng);
      log.push(rec);
      V.run(V.R.enqueueEventsIntoVisuals({ vis: V.vis, session, events, actorUid: rec.actorUid, kind: rec.kind, nowMs: V.now }) + 120);
    }
    assert.ok(played >= 1, `chỉ né ${played} lượt`);
    V.clean();
    V.end();
  });
}

test('né đòn: giảm chuyển động, không có sân 3D, né kiểu cũ, bỏ ngang giữa chừng', opts, () => {
  const RT = client('battle-realtime.ts');
  const { battleOptions } = client('battle-options.ts');
  const session = fight('boss', 'boreal_chevalier', '02-everfrost-peaks', { level: 45 });
  const foe = session.combatants.find((c) => c.isBoss);
  session.state = 'ENEMY_TELEGRAPH';
  session.activeActorUid = foe.unitUid;
  session.enemyIntent = S.planEnemyIntent(session, foe);
  assert.ok(session.enemyIntent.move.hitBeatsMs.length, 'cần một đòn có nhịp');
  const flat = stageOf(session, { with3d: false });
  const params = (V) => ({ session, vis: V.vis, move: S.getActiveEnemyMove(session), actorUid: foe.unitUid, targetUids: S.getEnemyIntentTargets(session), bindings: {}, now: V.now, onDone: () => assert.fail('bỏ ngang thì không được gọi onDone') });
  assert.equal(RT.startRealtimeDefense(params(flat)), null, 'bản 2D dùng cách cũ');
  const V = stageOf(session, { calm: true });
  V.run(200);
  battleOptions.classicDefense = true;
  assert.equal(RT.startRealtimeDefense(params(V)), null, 'né kiểu cũ dùng cách cũ');
  battleOptions.classicDefense = false;
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  assert.ok(realtimeTurn(V, session, rnd));
  const run = RT.startRealtimeDefense(params(V));
  V.run(300);
  RT.stopRealtime(V.vis);
  assert.equal(V.vis.realtime, undefined);
  V.run(500);
  assert.ok(run.finished);
  // đang dừng (mở menu hệ thống) thì giờ đứng yên
  let paused = true;
  const held = RT.startRealtimeDefense({ ...params(V), isPaused: () => paused, onDone: () => {} });
  V.frame();
  const t0 = held.sim;
  V.run(2000);
  assert.equal(held.sim, t0, 'đang dừng thì đòn không chạy');
  paused = false;
  V.run(400);
  assert.ok(held.sim > t0);
  RT.stopRealtime(V.vis);
  V.clean();
  V.end();
  flat.end();
});

test('vũ đạo địch: chậm hình không làm hiệu ứng phát lại từ đầu', opts, () => {
  const RT = client('battle-realtime.ts');
  const FOE = client('battle-realtime-foe.ts');
  const session = fight('boss', 'boreal_chevalier', '02-everfrost-peaks', { level: 45 });
  const foe = session.combatants.find((c) => c.isBoss);
  session.state = 'ENEMY_TELEGRAPH';
  session.activeActorUid = foe.unitUid;
  session.enemyIntent = S.planEnemyIntent(session, foe);
  const move = session.enemyIntent.move;
  const choreo = FOE.foeChoreo(move.moveId, move.anim, true);
  if (!choreo?.emit) return; // vũ đạo chưa có
  const V = stageOf(session);
  V.run(200);
  const seen = new Set();
  const emit = choreo.emit;
  choreo.emit = (t) => { seen.add(t.beatT.join()); return emit(t); };
  try {
    let done = false;
    const run = RT.startRealtimeDefense({ session, vis: V.vis, move, actorUid: foe.unitUid, targetUids: S.getEnemyIntentTargets(session), bindings: {}, now: V.now, onDone: () => { done = true; } });
    const start = V.vis.motion.startMs;
    let moved = false;
    for (let i = 0; i < 900 && !done; i++) {
      // đỡ đúng nhịp để có chậm hình
      for (const b of run.core.beats) if (run.core.t < b && run.core.t + 20 >= b) { run.input('parry', true, V.now + 1); run.input('parry', false, V.now + 2); }
      V.frame(10);
      if (V.vis.motion && V.vis.motion.startMs !== start) moved = true;
    }
    assert.ok(done && moved, 'phải có lúc chậm hình');
    assert.equal(seen.size, 1, 'mốc nhịp gửi cho vũ đạo phải đứng yên');
  } finally { choreo.emit = emit; }
  V.clean();
  V.end();
});

test('vùng nguy hiểm: mỗi vùng nổ một lần, không trễ, đúng chỗ đã khoá, không nổ thêm lên người', opts, () => {
  const RT = client('battle-realtime.ts');
  let own = 0;
  for (const boss of S.EXPEDITION_BOSSES) {
    const session = fight('boss', boss.bossId, boss.mapId, { level: 45 });
    const foe = session.combatants.find((c) => c.isBoss);
    session.state = 'ENEMY_TELEGRAPH';
    session.activeActorUid = foe.unitUid;
    session.enemyIntent = S.planEnemyIntent(session, foe);
    const target = session.combatants.find((c) => c.side === 'party').unitUid;
    for (const move of boss.phases.flatMap((ph) => ph.moves).filter((mv) => mv.hitBeatsMs.length)) {
      const V = stageOf(session);
      V.run(120);
      const stage = V.vis.view3d;
      const hits = [], body = [];
      let done = false;
      const run = RT.startRealtimeDefense({ session, vis: V.vis, move, actorUid: foe.unitUid, targetUids: [target], bindings: {}, now: V.now, onDone: () => { done = true; } });
      const playAt = stage.playAt, playCues = stage.playCues;
      stage.playAt = function (q, r, x, z, now, pr, ...rest) { if (pr === 1) hits.push({ t: r.core.t, x, z, scale: q.scale, rate: rest[1] ?? 1, hitMs: q.hitMs }); return playAt.call(this, q, r, x, z, now, pr, ...rest); };
      stage.playCues = function (cues, ...rest) { for (const c of cues ?? []) if (V.vis.realtime && ['target', 'targets', 'ground_target'].includes(c.at)) body.push(c.fx); return playCues.call(this, cues, ...rest); };
      for (let i = 0; i < 1200 && !done; i++) { if (i % 9 === 0) run.input(['left', 'right', 'up', 'down'][(i / 9) % 4], i % 18 === 0, V.now + 1); V.frame(16); }
      assert.ok(done, move.moveId);
      assert.deepEqual(body, [], `${move.moveId} nổ thêm lên người`);
      assert.ok(hits.length <= run.core.hazards.length, `${move.moveId}: ${hits.length} cú nổ cho ${run.core.hazards.length} vùng`);
      for (const q of hits) {
        own++;
        assert.ok(q.rate >= 1 && q.rate <= 3 && q.scale > 0 && q.scale < 1.5, `${move.moveId}: cỡ ${q.scale}, tốc độ ${q.rate}`);
        assert.ok([q.x, q.z].every(Number.isFinite));
        const near = run.core.hazards.filter((h) => Math.abs(h.cx - q.x) < 1e-6 && Math.abs(h.cz - q.z) < 1e-6);
        assert.ok(near.length, `${move.moveId}: nổ sai chỗ (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`);
        assert.ok(near.some((h) => q.t <= h.from + 60), `${move.moveId}: nổ trễ`);
      }
      V.clean();
      V.end();
    }
  }
  assert.ok(own > 60, `mới có ${own} cú nổ`);
});

test('Loạn Đả: mọi Anh Hùng, đánh loạn và bỏ qua đều ra điểm hợp lệ, hình không hỏng', opts, () => {
  const RT = client('battle-realtime.ts');
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const h of S.EXPEDITION_HEROES) {
    const session = fight('boss', 'boreal_chevalier', '02-everfrost-peaks', { party: [h.heroId] });
    const V = stageOf(session);
    V.run(120);
    const hero = session.combatants.find((c) => c.side === 'party');
    const foe = session.combatants.find((c) => c.isBoss);
    foe.staggerTurns = 1;
    let result;
    const run = RT.startAssault({ session, vis: V.vis, heroUid: hero.unitUid, targetUid: foe.unitUid, bindings: {}, now: V.now, onDone: (r) => { result = r; } });
    assert.ok(run);
    const keys = ['light', 'light', 'light', 'heavy', 'finisher', 'left', 'right', 'up', 'down', 'dash'];
    for (let i = 0; i < 700 && !result; i++) {
      if (rnd() < 0.5) run.input(keys[Math.floor(rnd() * keys.length)], rnd() < 0.7, V.now + 4);
      V.frame(16);
    }
    assert.ok(result, `${h.heroId}: Loạn Đả không kết thúc`);
    assert.ok(Number.isInteger(result.score) && result.score >= 0 && result.score <= 100 && result.hits >= 0, JSON.stringify(result));
    assert.equal(V.vis.assault, undefined);
    V.run(400);
    result = undefined;
    const second = RT.startAssault({ session, vis: V.vis, heroUid: hero.unitUid, targetUid: foe.unitUid, bindings: {}, now: V.now, onDone: (r) => { result = r; } });
    V.run(300);
    second.skip();
    assert.ok(result && result.score > 0 && result.score <= 100, 'bỏ qua vẫn có điểm máy đánh hộ');
    V.clean();
    V.end();
  }
});

test('Loạn Đả: 13 Anh Hùng dùng nhịp đòn thật, điểm chênh nhau không quá 14', opts, () => {
  const RT = client('battle-realtime.ts');
  const C = client('battle-realtime-core.ts');
  for (const skill of [0, 0.6, 1]) {
    const avg = S.EXPEDITION_HEROES.map((h) => {
      const timings = RT.timingsOf(RT.heroAssaultSet(h.heroId), 3.1);
      assert.ok(timings, `${h.heroId} chưa có bộ đòn Loạn Đả`);
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += C.autoAssault({ seed: i * 31 + 1, timings, bodyR: 0.36 }, skill).score;
      return sum / 24;
    });
    assert.ok(Math.max(...avg) - Math.min(...avg) <= 14, `tay nghề ${skill}: ${avg.map((n) => n.toFixed(0)).join(' ')}`);
  }
});

test('phím: bộ phím cũ đã lưu giữ nguyên, phím mới tự nhường, không trùng khi né', opts, () => {
  const C = client('controls.ts');
  const store = {};
  const keep = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  try {
    // mặc định
    const base = C.loadBindings();
    assert.deepEqual(base, {});
    assert.deepEqual(C.controlCodes(base, 'riposte'), ['KeyQ']);
    assert.equal(C.realtimeKeyMap(base, 'defense').get('Space'), 'dash');
    assert.equal(C.realtimeKeyMap(base, 'assault').get('KeyK'), 'heavy');
    // người chơi cũ đã đặt Đỡ = F, Né = Q, đi lên = J
    store['astral-expedition.controls.v1'] = JSON.stringify({ parry: 'KeyF', dodge: 'KeyQ', up: 'KeyJ' });
    const old = C.loadBindings();
    assert.deepEqual(old, { up: 'KeyJ', parry: 'KeyF', dodge: 'KeyQ' }, 'bộ phím cũ giữ nguyên');
    for (const mode of ['defense', 'assault']) {
      const map = C.realtimeKeyMap(old, mode);
      const acts = [...map.values()];
      for (const a of ['left', 'right', 'up', 'down', 'dash', 'jump', ...(mode === 'defense' ? ['parry', 'counter'] : ['light', 'heavy', 'finisher'])]) assert.ok(acts.includes(a), `${mode} thiếu ${a}`);
    }
    assert.equal(C.realtimeKeyMap(old, 'defense').get('KeyF'), 'parry');
    assert.notDeepEqual(C.controlCodes(old, 'jump'), ['KeyF']);
    // đặt phím mới: không cho trùng
    assert.equal(C.setBinding({}, 'jump', 'KeyE'), null, 'E đang là Đỡ');
    assert.equal(C.setBinding({}, 'riposte', 'KeyW'), null, 'W đang là đi lên');
    assert.deepEqual(C.setBinding({}, 'riposte', 'KeyR'), { riposte: 'KeyR' });
    assert.equal(C.setBinding({ riposte: 'KeyR' }, 'parry', 'KeyR'), null);
    // bản lưu hỏng một chỗ thì chỉ bỏ chỗ đó
    store['astral-expedition.controls.v1'] = JSON.stringify({ parry: 'KeyX', dodge: 'KeyX', jump: 'KeyA', interact: 'KeyT' });
    const fixed = C.loadBindings();
    assert.equal(fixed.parry, 'KeyX');
    assert.equal(fixed.dodge, undefined);
    assert.equal(fixed.jump, undefined, 'A đang là đi trái');
    assert.equal(fixed.interact, 'KeyT');
  } finally { globalThis.localStorage = keep; }
});

test('HUD dựng được cho cả 13 Anh Hùng và 7 Trùm, hiện cơ chế, không còn chữ Cộng hưởng', opts, () => {
  const { BattleHud } = client('battle-hud.tsx');
  const { createBattleVisualState } = client('battleRenderer.ts');
  const ids = S.EXPEDITION_HEROES.map((h) => h.heroId);
  S.EXPEDITION_BOSSES.forEach((boss, i) => {
    const party = [0, 1, 2, 3].map((k) => ids[(i * 2 + k) % ids.length]);
    const session = fight('boss', boss.bossId, boss.mapId, { party: [...new Set(party)] });
    for (const u of session.combatants.filter((c) => c.side === 'party')) {
      session.activeActorUid = u.unitUid;
      session.state = 'PLAYER_MENU_SELECT';
      const html = renderToString(React.createElement(BattleHud, hudProps(session, createBattleVisualState(), { attackerUid: u.unitUid })));
      assert.ok(html.includes(boss.nameVi.split(' ')[0]), 'thiếu tên Trùm');
      assert.ok(html.includes('bh-mech'), 'thiếu cơ chế');
      assert.ok(!/ộng [Hh]ưởng/.test(html), 'còn chữ Cộng hưởng');
      assert.ok(!/undefined|NaN/.test(html), `HUD có giá trị hỏng (${boss.bossId}, ${u.templateId})`);
    }
  });
});

test('HUD ở mọi trạng thái: địch ra đòn, Tuyệt Kỹ, 5 địch, địch ẩn mình, gục hết, có cảnh dựng, người lạ trong hàng lượt', opts, () => {
  const { BattleHud } = client('battle-hud.tsx');
  const { createBattleVisualState, enqueueEventsIntoVisuals } = client('battleRenderer.ts');
  const draw = (session, vis, over) => {
    const html = renderToString(React.createElement(BattleHud, hudProps(session, vis, over)));
    assert.ok(!/undefined|NaN/.test(html), html.match(/.{40}(undefined|NaN).{20}/)?.[0]);
    return html;
  };
  const session = fight('boss', 'sylvan_warden', '01-dawn-meadow');
  const foe = session.combatants.find((c) => c.isBoss);
  const vis = createBattleVisualState();
  session.state = 'ENEMY_TELEGRAPH';
  session.activeActorUid = foe.unitUid;
  session.enemyIntent = S.planEnemyIntent(session, foe);
  assert.ok(draw(session, vis, { menuOpen: false, defending: true }).includes('ui-defense'));
  assert.ok(draw(session, vis, { menuOpen: false, defending: true, special: { beatAt: performance.now() + 500, nameVi: 'Thử', done: false, aoe: true } }).includes('Phản ứng'));
  // đủ năm địch
  for (let i = 0; i < 4; i++) session.combatants.push({ ...structuredClone(foe), unitUid: `add${i}`, nameVi: `Mầm ${i}`, isBoss: false, isMinion: true, isSummon: true });
  const hero = session.combatants.find((c) => c.side === 'party');
  session.activeActorUid = hero.unitUid;
  session.state = 'PLAYER_MENU_SELECT';
  session.enemyIntent = null;
  session.turnOrderPreview = ['khong_co_that', 'add3', ...session.turnOrderPreview];
  const five = draw(session, vis, { targetUid: 'add2' });
  assert.ok(five.includes('bh-foes n1') && five.includes('Mầm 2') && five.includes('3<!-- -->/<!-- -->5') || /Mầm 2/.test(five));
  // con đang nhắm lặn xuống thì tự chuyển sang con khác
  session.combatants.find((c) => c.unitUid === 'add2').untargetable = true;
  assert.ok(!/bh-focus-row.{0,60}Mầm 2/s.test(draw(session, vis, { targetUid: 'add2' })));
  foe.untargetable = true;
  assert.ok(draw(session, vis).includes('Ẩn mình'));
  // địch gục hết, đang chờ kết quả
  for (const c of session.combatants) if (c.side === 'enemy') { c.alive = false; c.hp = 0; }
  session.state = 'VICTORY';
  enqueueEventsIntoVisuals({ vis, session, events: [], actorUid: hero.unitUid, kind: 'player_skill', nowMs: 10 });
  draw(session, vis, { menuOpen: false });
});

test('chữ điện ảnh: giới thiệu, chuyển pha, Phá Thế, đòn kết, gục ngã đều dựng được và bỏ qua được', opts, () => {
  const { CinemaLayer } = client('battle-cinema.tsx');
  const { createBattleVisualState } = client('battleRenderer.ts');
  for (const boss of S.EXPEDITION_BOSSES) {
    const session = fight('boss', boss.bossId, boss.mapId);
    const uid = session.combatants.find((c) => c.isBoss).unitUid;
    for (const kind of ['intro', 'phase', 'break', 'finish', 'defeat']) {
      const html = renderToString(React.createElement(CinemaLayer, { vis: createBattleVisualState(), session, cinema: { kind, uid, startedMs: 0, durationMs: 2600, phase: 2, titleVi: boss.phases[1].phaseTitleVi } }));
      assert.ok(html.includes(`bh-cine ${kind}`) && !/undefined|NaN/.test(html), `${boss.bossId} ${kind}`);
      if (kind === 'intro' || kind === 'phase') assert.ok(html.includes('bh-skip'));
      if (kind === 'intro') assert.ok(html.includes(boss.titleVi), 'thiếu danh hiệu Trùm');
    }
  }
});

test('bảng chọn kèm chiêu: hiện hết lựa chọn, mục khoá có lý do, AP theo từng lựa chọn', opts, () => {
  const { ChoicePanel } = client('battle-choice.tsx');
  let panels = 0;
  let locked = 0;
  for (const h of S.EXPEDITION_HEROES) {
    const session = fight('boss', 'sylvan_warden', '01-dawn-meadow', { party: [h.heroId, ...(h.heroId === 'gustave_blade' ? ['celine_prism'] : ['gustave_blade'])] });
    const u = session.combatants.find((c) => c.templateId === h.heroId);
    for (const ap of [0, 9]) {
      u.ap = ap;
      for (const id of h.skillIds) {
        const skill = S.EXPEDITION_SKILLS_BY_ID[id];
        const choices = S.heroKitOf(h.heroId)?.choices?.(session, u, skill) ?? [];
        if (!choices.length) continue;
        panels++;
        const html = renderToString(React.createElement(ChoicePanel, { actor: u, pending: { skill, choices }, onPick: noop, onBack: noop }));
        for (const c of choices) assert.ok(html.includes(`bh-c-${c.id}`), `thiếu lựa chọn ${c.id}`);
        if (/Đang khoá|Thiếu/.test(html)) locked++;
        assert.ok(!/undefined|NaN/.test(html));
      }
    }
  }
  assert.ok(panels >= 13 && locked > 0, `bảng: ${panels}, có mục khoá: ${locked}`);
});

test('màn kết quả: Tàn lửa, nhiệm vụ nhích (mỗi nhiệm vụ một dòng), thua trận không có', opts, () => {
  const { BattleResultScreen } = client('result-ui.tsx');
  const base = { outcome: 'victory', firstClear: true, sealReward: 5, expReward: 120, drops: [], charms: [], levelUps: [], materials: { ore: 2 }, gains: [{ heroId: 'gustave_blade', fromLevel: 1, fromExp: 0, toLevel: 2, toExp: 5 }] };
  const html = renderToString(React.createElement(BattleResultScreen, { onClose: noop, result: { ...base, questUpdates: [{ questId: 'q1', textVi: 'cũ', status: 'active' }, { questId: 'q1', textVi: 'mới nhất', status: 'ready' }] } }));
  assert.ok(html.includes('Tàn lửa') && html.includes('mới nhất') && !html.includes('cũ'));
  const lose = renderToString(React.createElement(BattleResultScreen, { onClose: noop, result: { ...base, outcome: 'defeat', materials: {} } }));
  assert.ok(!lose.includes('Tàn lửa') && !lose.includes('bh-quests'));
});

test('HUD né đòn và Loạn Đả: có trong HUD trận, ẩn nút né cũ, mọi lớp rt- đều có luật CSS, có công tắc Né kiểu cũ', opts, () => {
  const { BattleHud } = client('battle-hud.tsx');
  const { createBattleVisualState } = client('battleRenderer.ts');
  const session = fight('boss', 'boreal_chevalier', '02-everfrost-peaks', { level: 45 });
  const foe = session.combatants.find((c) => c.isBoss);
  session.state = 'ENEMY_TELEGRAPH';
  session.activeActorUid = foe.unitUid;
  session.enemyIntent = S.planEnemyIntent(session, foe);
  const vis = createBattleVisualState();
  const draw = () => renderToString(React.createElement(BattleHud, hudProps(session, vis, { menuOpen: false, defending: true })));
  const classic = draw();
  assert.ok(classic.includes('rt-hud') && classic.includes('ui-defense'));
  vis.realtime = { mode: 'defense' };
  const live = draw();
  assert.ok(live.includes('rt-hud') && !live.includes('ui-defense'), 'đang chạy né thì ẩn nút né cũ');
  for (const t of ['Lướt', 'Nhảy', 'Đỡ', 'Phản', 'LOẠN ĐẢ', 'Chiêu kết']) assert.ok(live.includes(t), `thiếu chữ ${t}`);
  assert.ok(!/undefined|NaN/.test(live));
  const tsx = fs.readFileSync(path.join(SRC, 'battle-realtime-hud.tsx'), 'utf8');
  const css = fs.readFileSync(path.join(SRC, 'battle-realtime-hud.css'), 'utf8');
  const used = new Set();
  for (const m of tsx.matchAll(/className="([^"]+)"/g)) for (const c of m[1].split(' ')) if (c.startsWith('rt-')) used.add(c);
  assert.ok(used.size > 10);
  assert.deepEqual([...used].filter((c) => !css.includes(`.${c}`)), []);
  let depth = 0;
  for (const ch of css) { if (ch === '{') depth++; if (ch === '}') depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0);
  const hud = fs.readFileSync(path.join(SRC, 'battle-hud.tsx'), 'utf8');
  assert.ok(hud.includes('Né kiểu cũ') && hud.includes("setBattleOption('classicDefense'"));
});

test('mọi lớp CSS bh- mà HUD dùng đều có luật trong battle-hud.css', opts, () => {
  const css = fs.readFileSync(path.join(SRC, 'battle-hud.css'), 'utf8');
  const used = new Set();
  for (const f of ['battle-hud.tsx', 'battle-mech-hud.tsx', 'battle-choice.tsx', 'battle-cinema.tsx', 'result-ui.tsx']) {
    for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/\bbh-[a-z]+(?:-[a-z]+)*\b(?!\$|-\$)/g)) used.add(m[0]);
  }
  const ok = new Set(['bh-c', 'bh-card', 'bh-hud']);
  const missing = [...used].filter((c) => !ok.has(c) && !css.includes(`.${c}`));
  assert.deepEqual(missing, []);
  let depth = 0;
  for (const ch of css) { if (ch === '{') depth++; if (ch === '}') depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0);
});
