/**
 * Mẫu né đòn: đủ cho mọi đòn, đúng số nhịp, mỗi chiêu một mẫu riêng, người đứng yên đỡ được.
 * Máy dò đường (né được bằng chân) nằm ở expedition-realtime.test.cjs.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const S = require('../dist/shared/src/index.js');

let root = __dirname;
while (!fs.existsSync(path.join(root, 'client/src/expedition')) && path.dirname(root) !== root) root = path.dirname(root);
let ts;
for (const dir of ['client', 'server']) { try { ts ??= createRequire(path.join(root, dir, 'package.json'))('typescript'); } catch { /* thử chỗ khác */ } }
const opts = { skip: !ts ? 'thiếu typescript' : false };
/** lõi chấm điểm của client, chạy trong Node */
function loadCore() {
  const file = path.join(root, 'client/src/expedition/battle-realtime-core.ts');
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'CommonJS', target: 'ES2022' }, fileName: file }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', js)(() => ({}), mod, mod.exports);
  return mod.exports;
}

const SHAPES = new Set(['circle', 'line', 'cone', 'ring', 'sweep', 'projectile', 'wall', 'safe_zone', 'chase', 'grid', 'shockwave', 'beam']);
const ANSWERS = new Set(['move', 'jump', 'dash', 'parry', 'counter']);

const bossMoves = S.EXPEDITION_BOSSES.flatMap((b) => b.phases.flatMap((p) => p.moves)).filter((m) => m.hitBeatsMs.length);
const gateMoves = S.EXPEDITION_GATEKEEPERS.flatMap((g) => {
  const lead = g.enemies[0];
  const actor = { templateId: lead.enemyId, aiStyle: lead.aiStyle, nameVi: lead.nameVi, signatureMove: { nameVi: lead.attackNameVi, hitBeatsMs: lead.hitBeatsMs, powerMult: 1 } };
  return [...S.monsterAttackMoves(actor), ...S.monsterExtraMoves(actor), S.monsterSpecialMove(actor), S.monsterAoeSpecialMove(actor)];
});
const monsterMoves = S.EXPEDITION_MONSTERS
  ? Object.values(S.EXPEDITION_MONSTERS).flatMap((t) => {
    const actor = { templateId: t.monsterId ?? t.enemyId, aiStyle: t.aiStyle ?? t.style, nameVi: t.nameVi };
    return [...S.monsterAttackMoves(actor), ...S.monsterExtraMoves(actor)];
  })
  : [];
const { CHAMPION_MOVES } = require('../dist/shared/src/expedition/boss-mechanics-champions.js');
const championMoves = Array.isArray(CHAMPION_MOVES) ? CHAMPION_MOVES : Object.values(CHAMPION_MOVES);
const packMoves = (S.PACK_RULES ?? []).map((r) => r.move);
const own = new Map([...bossMoves, ...gateMoves, ...monsterMoves, ...championMoves, ...packMoves].filter((m) => m.hitBeatsMs.length).map((m) => [m.moveId, m]));

test('mọi chiêu gây sát thương đều có mẫu, không phải dùng mẫu dự phòng', () => {
  assert.ok(championMoves.length >= 24 && packMoves.length === 6, `${championMoves.length} đòn Quán Quân, ${packMoves.length} đòn bầy`);
  assert.ok(own.size > 130, `chỉ gom được ${own.size} đòn`);
  const missing = [...own.keys()].filter((id) => !S.hasPattern(id));
  assert.deepEqual(missing, []);
});

test('đúng số nhịp, mỗi nhịp có hiểm hoạ, dữ liệu hợp lệ', () => {
  for (const m of own.values()) {
    const p = S.patternFor(m);
    const beats = new Set(p.hazards.map((h) => h.beat));
    assert.equal(p.moveId, m.moveId);
    assert.deepEqual([...beats].sort((a, b) => a - b), m.hitBeatsMs.map((_, i) => i), m.moveId);
    for (const h of p.hazards) {
      assert.ok(SHAPES.has(h.shape), `${m.moveId}: ${h.shape}`);
      assert.ok(h.warnMs >= 420 && h.warnMs <= 1400, `${m.moveId}: báo trước ${h.warnMs}`);
      assert.ok(h.answers.length && h.answers.every((a) => ANSWERS.has(a)), m.moveId);
      for (const k of ['x', 'z', 'radius', 'width', 'angle', 'speed', 'sweepTo', 'count']) if (h[k] !== undefined) assert.ok(Number.isFinite(h[k]), `${m.moveId} ${k}`);
    }
  }
});

test('mẫu viết tay khớp số nhịp gốc của đòn', () => {
  for (const m of own.values()) {
    const p = S.REALTIME_PATTERNS[m.moveId];
    if (!p) continue;
    const last = Math.max(...p.hazards.map((h) => h.beat));
    assert.ok(last === (m.specialFrom ?? m.hitBeatsMs.length) - 1, `${m.moveId}: mẫu ${last + 1} nhịp, đòn ${m.specialFrom ?? m.hitBeatsMs.length}`);
  }
});

test('nhịp thường luôn cho đỡ và cho né; nhịp Tuyệt Kỹ chỉ cho phản', () => {
  for (const m of own.values()) {
    for (const move of [m, { ...m, moveId: `${m.moveId}_finisher`, hitBeatsMs: [...m.hitBeatsMs, m.hitBeatsMs.at(-1) + 620], specialFrom: m.specialFrom ?? m.hitBeatsMs.length }]) {
      for (const h of S.patternFor(move).hazards) {
        if (h.beat >= (move.specialFrom ?? Infinity)) assert.deepEqual(h.answers, ['counter'], move.moveId);
        else assert.ok(h.answers.includes('parry') && h.answers.includes('dash'), move.moveId);
      }
    }
  }
});

test('mỗi chiêu Trùm, Gác Cổng, Quán Quân một mẫu riêng, không hai mẫu nào giống nhau', () => {
  const seen = new Map();
  for (const [id, p] of Object.entries(S.REALTIME_PATTERNS)) {
    const key = JSON.stringify(p.hazards.map(({ warnFx: _w, hitFx: _h, ...rest }) => rest));
    assert.ok(!seen.has(key) || /_special$/.test(id), `${id} giống ${seen.get(key)}`);
    seen.set(key, id);
  }
});

test('cắt bớt nhịp, đảo nhịp, đổi tên theo Tuyệt Kỹ: mẫu vẫn khớp', () => {
  for (const id of ['syl_worldroot', 'bor_polar_lance', 'lev_deluge', 'sera_first_light']) {
    const m = bossMoves.find((x) => x.moveId === id);
    for (let n = 1; n <= m.hitBeatsMs.length; n++) {
      const p = S.patternFor({ ...m, hitBeatsMs: m.hitBeatsMs.slice(0, n) });
      assert.equal(new Set(p.hazards.map((h) => h.beat)).size, n, `${id} ${n} nhịp`);
      assert.ok(p.hazards.every((h) => h.beat < n));
    }
  }
  const a = S.patternFor(bossMoves.find((x) => x.moveId === 'vul_hammer'));
  const b = S.patternFor({ ...bossMoves.find((x) => x.moveId === 'vul_hammer'), moveId: 'vul_hammer_finisher_aoe', hitBeatsMs: [640, 1300, 1960], specialFrom: 2 });
  assert.deepEqual(b.hazards.filter((h) => h.beat < 2), a.hazards);
});

test('đòn lạ vẫn có mẫu an toàn, gọi nhiều lần vẫn ra một kết quả', () => {
  const odd = { moveId: 'đòn_chưa_ai_biết', hitBeatsMs: [400, 900, 1500] };
  assert.equal(S.patternFor(odd).hazards.length, 3);
  assert.deepEqual(S.patternFor({ moveId: 'x', hitBeatsMs: [] }).hazards, []);
  for (const m of own.values()) assert.deepEqual(S.patternFor(m), S.patternFor(m));
});

test('mỗi Trùm dùng ít nhất năm hình hiểm hoạ khác nhau', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const shapes = new Set(b.phases.flatMap((p) => p.moves).filter((m) => m.hitBeatsMs.length).flatMap((m) => S.patternFor(m).hazards.map((h) => h.shape)));
    assert.ok(shapes.size >= 5, `${b.bossId}: ${[...shapes]}`);
  }
});

/** lúc hiểm hoạ của một nhịp chạm người đứng yên giữa sân, so với nhịp (ms); undefined = không chạm */
function contactOf(C, move, beat, seed) {
  const hazards = S.patternFor(move).hazards.filter((h) => h.beat === beat).map((h) => ({ ...h, beat: 0 }));
  const c = new C.RealtimeDefenseCore({ beats: [move.hitBeatsMs[beat]], pattern: { moveId: 'x', hazards }, seed, window: 1 });
  c.advance(c.endT + 2000);
  const at = c.hazards.filter((h) => h.contactAt > -1e8).map((h) => h.contactAt);
  return at.length ? Math.min(...at) - move.hitBeatsMs[beat] : undefined;
}

test('đứng yên giữa sân thì nhịp nào cũng bị nhắm, và bị chạm đúng nhịp', opts, () => {
  const C = loadCore();
  const bad = [];
  for (const m of own.values()) {
    for (let i = 0; i < (m.specialFrom ?? m.hitBeatsMs.length); i++) {
      for (const seed of [3, 29]) {
        const off = contactOf(C, m, i, seed);
        if (off === undefined || Math.abs(off) > 90) bad.push(`${m.moveId} nhịp ${i + 1}: ${off ?? 'không chạm'}`);
      }
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('đứng yên bấm đỡ đúng mọi nhịp thì đỡ trọn đòn', opts, () => {
  const C = loadCore();
  const bad = [];
  for (const m of own.values()) {
    const c = new C.RealtimeDefenseCore({ beats: m.hitBeatsMs, pattern: S.patternFor(m), specialFrom: m.specialFrom, seed: 11, window: 1 });
    m.hitBeatsMs.forEach((b, i) => {
      const key = i >= (m.specialFrom ?? Infinity) ? 'counter' : 'parry';
      c.press(key, true, b - 8);
      c.press(key, false, b + 15);
    });
    c.advance(c.endT + 2000);
    if (!c.result().every((g) => g === 'parry' || g === 'counter')) bad.push(`${m.moveId}: ${c.result()}`);
  }
  assert.deepEqual(bad, []);
});

test('mọi mã hiệu ứng trong mẫu đều có ảnh thật', () => {
  const dir = path.join(root, 'database-astral-expedition/vfx/pixelfx');
  const used = new Set(Object.values(S.REALTIME_PATTERNS).flatMap((p) => p.hazards).flatMap((h) => [h.hitFx, h.warnFx]).filter(Boolean));
  assert.ok(used.size >= 10);
  assert.deepEqual([...used].filter((id) => !fs.existsSync(path.join(dir, `${id}.png`))), []);
});
