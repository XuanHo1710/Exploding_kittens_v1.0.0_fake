/**
 * Lõi né đòn thời gian thực và Loạn Đả, chạy trong Node: không trình duyệt, không three.js.
 *  - Máy dò đường chứng minh mọi mẫu đòn đều né được bằng đi, lướt, nhảy (không cần đỡ), kể cả khi đứng lệch.
 *  - Cùng phím cùng kết quả, dù khung hình dài ngắn khác nhau. Không bao giờ treo.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const S = require('../dist/shared/src/index.js');
let P;
try { P = require('../dist/shared/src/expedition/realtime-patterns.js'); } catch { P = { patternFor: S.patternFor, REALTIME_PATTERNS: S.REALTIME_PATTERNS }; }

let root = __dirname;
while (!fs.existsSync(path.join(root, 'client/src/expedition')) && path.dirname(root) !== root) root = path.dirname(root);
const CORE = path.join(root, 'client/src/expedition/battle-realtime-core.ts');
let ts;
for (const dir of ['client', 'server']) { try { ts ??= createRequire(path.join(root, dir, 'package.json'))('typescript'); } catch { /* thử chỗ khác */ } }
const opts = { skip: !ts ? 'thiếu typescript' : false };

let core;
function load() {
  if (core) return core;
  const src = fs.readFileSync(CORE, 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: 'CommonJS', target: 'ES2022' }, fileName: CORE }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', js)((id) => { throw new Error(`lõi không được nạp ${id}`); }, mod, mod.exports);
  return (core = mod.exports);
}

// ---------------------------------------------------------------- gom đòn của địch

const DIST = path.join(__dirname, '../dist/shared/src/expedition');
const SRC = path.join(root, 'shared/src/expedition');
let gathered;
/**
 * Mọi đòn có nhịp trong game: Trùm, Gác Cổng, Quán Quân, quái thường, chiêu bầy, đòn do luật riêng sinh ra,
 * và một số đòn nối Tuyệt Kỹ. Mẫu hiểm hoạ nào chưa tìm thấy đòn thì tự đặt nhịp đều để vẫn được thử.
 */
function allMoves() {
  if (gathered) return gathered;
  const out = new Map();
  const add = (m) => { if (m?.hitBeatsMs?.length && !out.has(m.moveId)) out.set(m.moveId, m); };
  const seen = new Set();
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || seen.has(v) || depth > 7) return;
    seen.add(v);
    if (typeof v.moveId === 'string' && Array.isArray(v.hitBeatsMs)) add(v);
    for (const c of Array.isArray(v) ? v : Object.values(v)) walk(c, depth + 1);
  };
  walk(Object.entries(S).filter(([k, v]) => /BOSS|GATE|MOVE|WILD|BESTIARY|CHAMPION|MONSTER|ENEMY|PACK/i.test(k) && typeof v === 'object').map(([, v]) => v), 0);
  for (const f of fs.readdirSync(DIST)) if (/^(monster-moves|boss-mechanics-|bosses|champions|data).*\.js$/.test(f)) { try { walk(require(path.join(DIST, f)), 0); } catch { /* bỏ qua */ } }
  // đòn sinh theo loài
  const M = (() => { try { return require(path.join(DIST, 'monster-moves.js')); } catch { return {}; } })();
  const actors = [];
  for (const g of S.EXPEDITION_GATEKEEPERS) {
    const e = g.enemies[0];
    actors.push({ templateId: e.enemyId, nameVi: e.nameVi, aiStyle: e.aiStyle, signatureMove: { nameVi: e.attackNameVi, hitBeatsMs: e.hitBeatsMs, powerMult: e.hitPowerMult } });
  }
  for (const m of Object.values(S.EXPEDITION_MONSTERS_BY_ID ?? {})) actors.push({ templateId: m.monsterId ?? m.enemyId ?? m.id, nameVi: m.nameVi, aiStyle: m.aiStyle });
  for (const a of actors) {
    if (!a.templateId) continue;
    for (const fn of ['monsterAttackMoves', 'monsterExtraMoves']) for (const m of M[fn]?.(a) ?? []) add(m);
    for (const fn of ['monsterSpecialMove', 'monsterAoeSpecialMove']) if (M[fn]) add(M[fn](a));
  }
  // đòn do luật riêng dựng lúc chạy: đọc nhịp từ mã nguồn
  const code = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => f.endsWith('.ts') && !f.startsWith('realtime')).map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') : '';
  const invented = [];
  for (const [id, pattern] of Object.entries(P.REALTIME_PATTERNS ?? {})) {
    if (out.has(id)) continue;
    const m = code.match(new RegExp(`'${id}'[^\\n]{0,240}?\\[(\\d+(?:, *\\d+)*)\\]`));
    const beats = m ? m[1].split(',').map(Number) : Array.from({ length: 1 + Math.max(...pattern.hazards.map((h) => h.beat)) }, (_, i) => 520 + i * 300);
    if (!m) invented.push(id);
    add({ moveId: id, hitBeatsMs: beats });
  }
  // nối Tuyệt Kỹ vào vài đòn
  const kit = (() => { try { return require(path.join(DIST, 'boss-mechanics-kit.js')); } catch { return {}; } })();
  if (kit.withFinisher) [...out.values()].filter((m, i) => m.specialFrom === undefined && i % 9 === 0).forEach((m, i) => add(kit.withFinisher(m, i % 2 === 1)));
  allMoves.invented = invented;
  return (gathered = [...out.values()]);
}

/** máy dò đường: tìm theo chùm, giữ nhiều trạng thái khác nhau, chỉ đi / lướt / nhảy; nhịp Tuyệt Kỹ thì bấm Phản */
function solve(C, o, { start, beam = 110, slice = 72 } = {}) {
  const first = new C.RealtimeDefenseCore(o);
  if (start) { first.x = start[0]; first.z = start[1]; }
  let states = [first];
  const DIRS = [[0, 0]];
  for (let i = 0; i < 8; i++) DIRS.push([Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
  const counters = [];
  o.beats.forEach((b, i) => { if (o.specialFrom !== undefined && i >= o.specialFrom) counters.push(b); });
  let at = first.t;
  // chưa có gì để né thì khỏi dò
  const idleUntil = Math.min(...first.hazards.map((h) => h.warnAt)) - 40;
  while (at < idleUntil) { for (const s of states) s.advance(at + slice); at += slice; }
  while (at < first.endT + 40) {
    const next = new Map();
    for (const s of states) {
      if (s.done) { return s; }
      for (let d = 0; d < DIRS.length; d++) {
        for (const act of [undefined, 'dash', 'jump']) {
          if (act === 'dash' && (d === 0 || s.dashReady < 1 || s.airborne)) continue;
          if (act === 'jump' && (s.airborne || s.dashing)) continue;
          const c = s.fork();
          c.axis(DIRS[d][0], DIRS[d][1], at);
          if (act) c.press(act, true, at + 1);
          for (const b of counters) if (b - 20 > at && b - 20 <= at + slice) c.press('counter', true, b - 20);
          c.advance(at + slice);
          if (c.hits) continue;
          if (c.hazards.some((h) => !h.result && h.contactAt > -1e8 && !h.special)) continue; // đã chạm, coi như trúng
          const key = `${Math.round(c.x * 9)},${Math.round(c.z * 9)},${c.airborne ? 1 : 0},${Math.floor(c.dashReady * 3)}`;
          const cost = Math.hypot(c.x, c.z) + (act ? 0.05 : 0);
          const old = next.get(key);
          if (!old || cost < old.cost) next.set(key, { c, cost });
        }
      }
    }
    if (!next.size) return undefined;
    states = [...next.values()].sort((a, b) => a.cost - b.cost);
    if (states.length > beam) {
      // giữ cả gần tâm lẫn rải đều, để không kẹt một góc
      const near = states.slice(0, beam / 2 | 0);
      const rest = states.slice(beam / 2 | 0);
      const step = Math.max(1, rest.length / (beam / 2));
      for (let i = 0; i < rest.length; i += step) near.push(rest[Math.floor(i)]);
      states = near;
    }
    states = states.map((e) => e.c);
    at += slice;
  }
  return states.find((s) => s.done) ?? states[0];
}

function optionsFor(move, seed = 7, window = 1) {
  return { beats: move.hitBeatsMs, pattern: P.patternFor(move), specialFrom: move.specialFrom, seed, window };
}

test('mọi đòn trong game: mẫu hợp lệ, mỗi nhịp có hiểm hoạ, báo trước đủ lâu', opts, () => {
  const C = load();
  const moves = allMoves();
  assert.ok(moves.length > 60, `chỉ gom được ${moves.length} đòn`);
  const have = new Set(moves.map((m) => m.moveId));
  assert.deepEqual(Object.keys(P.REALTIME_PATTERNS ?? {}).filter((id) => !have.has(id)), [], 'mẫu chưa được thử');
  for (const m of moves) {
    const c = new C.RealtimeDefenseCore(optionsFor(m));
    assert.equal(c.grades.length, m.hitBeatsMs.length, m.moveId);
    for (let i = 0; i < m.hitBeatsMs.length; i++) assert.ok(c.hazards.some((h) => h.beat === i), `${m.moveId} nhịp ${i} không có hiểm hoạ`);
    for (const h of c.hazards) {
      for (const k of ['t', 'warnAt', 'from', 'to', 'lockAt', 'x', 'z', 'r', 'w', 'a0', 'a1', 'speed', 'n']) assert.ok(Number.isFinite(h[k]), `${m.moveId} ${k} = ${h[k]}`);
      assert.ok(h.from - h.warnAt >= 240, `${m.moveId} nhịp ${h.beat}: báo trước ${h.from - h.warnAt} ms`);
      assert.ok(h.warnAt >= c.startT, `${m.moveId}: báo đòn trước lúc bắt đầu`);
      assert.ok(h.answers, `${m.moveId}: không có cách trả lời`);
    }
    assert.ok(c.leadMs >= 380 && c.leadMs < 4500, `${m.moveId}: chờ ${c.leadMs} ms trước đòn`);
  }
});

test('đứng yên thì trúng, mà không bao giờ treo: mọi đòn đều tự kết thúc', opts, () => {
  const C = load();
  for (const m of allMoves()) {
    const c = new C.RealtimeDefenseCore(optionsFor(m));
    c.advance(c.endT + 2000);
    assert.ok(c.done, `${m.moveId} không kết thúc`);
    assert.ok(c.result().every((g) => ['hit', 'dodge', 'parry', 'counter'].includes(g)));
    assert.ok(c.endT < m.hitBeatsMs.at(-1) + 3200, `${m.moveId} kéo quá dài`);
  }
});

for (const [label, start] of [['giữa sân', undefined], ['góc trái gần', [-0.7, 0.7]], ['góc phải xa', [0.7, -0.6]]]) {
  test(`máy dò đường né được mọi đòn khi đứng ${label}`, opts, () => {
    const C = load();
    const bad = [];
    for (const m of allMoves()) {
      const o = optionsFor(m, 11);
      // chùm nhỏ trước cho nhanh; không ra thì dò kỹ dần
      let ok = solve(C, o, { start, beam: 14 });
      if (!ok || ok.hits) ok = solve(C, o, { start, beam: 70 });
      if (!ok || ok.hits) ok = solve(C, o, { start, beam: 260, slice: 48 });
      if (!ok || ok.hits) bad.push(m.moveId);
    }
    assert.deepEqual(bad, [], `không né được: ${bad.join(', ')}`);
  });
}

test('đối chứng: đòn phủ kín sân chỉ đỡ được thì máy dò đường phải chịu thua', opts, () => {
  const C = load();
  const o = { beats: [900], pattern: { moveId: 'x', hazards: [{ beat: 0, shape: 'circle', warnMs: 800, radius: 3, answers: ['parry'] }] }, seed: 1 };
  assert.equal(solve(C, o, { beam: 60 }), undefined);
});

test('mọi hình hiểm hoạ chuẩn đều né được và đều chạm được người đứng yên', opts, () => {
  const C = load();
  const A = ['move', 'dash', 'jump', 'parry'];
  const base = {
    circle: { aimed: true }, line: { aimed: true, angle: 90 }, cone: { aimed: true }, ring: { radius: 0.2, width: 0.3 }, sweep: {}, projectile: { aimed: true, count: 3 }, wall: { radius: 0.3, x: 0.5 },
    safe_zone: { x: 0.5, z: 0.3 }, chase: {}, grid: { count: 0 }, shockwave: {}, beam: { aimed: true },
  };
  for (const [shape, extra] of Object.entries(base)) {
    const o = { beats: [900], pattern: { moveId: shape, hazards: [{ beat: 0, shape, warnMs: 800, answers: A, ...extra }] }, seed: 3 };
    const still = new C.RealtimeDefenseCore(o);
    still.advance(6000);
    if (shape !== 'grid') assert.deepEqual(still.result(), ['hit'], `${shape}: đứng yên phải trúng`);
    const moveOnly = { ...o, pattern: { moveId: shape, hazards: [{ ...o.pattern.hazards[0], answers: shape === 'shockwave' || shape === 'sweep' ? ['jump'] : ['move'] }] } };
    const s = solve(C, moveOnly, { beam: 200, slice: 48 });
    assert.ok(s && !s.hits, `${shape}: không né được`);
  }
});

test('đỡ, phản, lướt, nhảy: đúng cửa sổ thì ăn, sai thì trúng; bấm trễ chút vẫn tính', opts, () => {
  const C = load();
  const one = (answers, extra = {}) => ({ beats: [1000], pattern: { moveId: 'x', hazards: [{ beat: 0, shape: 'circle', warnMs: 800, radius: 0.5, answers, ...extra }] }, seed: 1 });
  const run = (o, presses) => {
    const c = new C.RealtimeDefenseCore(o);
    for (const [k, at] of presses) { c.press(k, true, at); c.press(k, false, at + 20); }
    c.advance(5000);
    return c.result()[0];
  };
  assert.equal(run(one(['parry']), [['parry', 1000]]), 'parry');
  assert.equal(run(one(['parry']), [['parry', 890]]), 'parry');
  assert.equal(run(one(['parry']), [['parry', 1110]]), 'parry', 'bấm trễ 110 ms');
  assert.equal(run(one(['parry']), [['parry', 820]]), 'hit', 'đỡ quá sớm');
  assert.equal(run(one(['parry']), [['parry', 1180]]), 'hit', 'đỡ quá trễ');
  assert.equal(run(one(['move']), [['parry', 1000]]), 'hit', 'đòn không đỡ được');
  assert.equal(run(one(['dash']), [['dash', 900]]), 'dodge');
  assert.equal(run(one(['dash'], { radius: 1.6 }), [['dash', 1060]]), 'dodge', 'lướt trễ 60 ms');
  assert.equal(run(one(['move'], { radius: 1.6 }), [['dash', 900]]), 'hit', 'đòn phủ sân không cho lướt');
  assert.equal(run(one(['jump'], { radius: 1.6 }), [['jump', 800]]), 'dodge');
  assert.equal(run(one(['jump'], { radius: 1.6 }), [['jump', 500]]), 'hit', 'đã chạm đất');
  assert.equal(run(one(['parry']), [['counter', 1000]]), 'parry', 'Phản sát nhịp thường tính là đỡ hoàn hảo');
  assert.equal(run(one(['parry']), [['counter', 880]]), 'hit', 'Phản nhịp thường cửa sổ hẹp');
  assert.equal(run({ ...one(['parry']), window: 1.6 }, [['parry', 820]]), 'parry', 'mức dễ nới cửa sổ');
  // bấm loạn: khoá sau mỗi lần hụt nên không thể giữ cửa sổ mở mãi
  const spam = [];
  for (let t = 300; t < 820; t += 30) spam.push(['parry', t]);
  assert.equal(run(one(['parry']), spam), 'hit', 'bấm loạn không được tính');
});

test('Tuyệt Kỹ: chỉ Phản mới ăn, chạy hay đỡ đều trúng', opts, () => {
  const C = load();
  const o = { beats: [900, 1800], specialFrom: 1, pattern: { moveId: 'x', hazards: [{ beat: 0, shape: 'circle', warnMs: 600, radius: 0.3, answers: ['move', 'dash', 'parry'] }, { beat: 1, shape: 'circle', warnMs: 600, radius: 0.1, answers: ['move'] }] }, seed: 1 };
  const run = (key) => { const c = new C.RealtimeDefenseCore(o); c.axis(1, 0, 0); c.press(key, true, 1800); c.advance(6000); return c.result(); };
  assert.deepEqual(run('counter'), ['dodge', 'counter']);
  assert.deepEqual(run('parry'), ['dodge', 'hit']);
  assert.deepEqual(run('dash'), ['dodge', 'hit']);
});

test('cùng phím cùng kết quả: khung 8, 16, 33, 100 ms và phát lại nhật ký đều khớp', opts, () => {
  const C = load();
  const rnd = C.mulberry(99);
  for (const m of allMoves().slice(0, 40)) {
    const o = optionsFor(m, 5);
    const script = [];
    const probe = new C.RealtimeDefenseCore(o);
    for (let t = probe.startT; t < probe.endT; t += 60 + rnd() * 160) {
      const keys = ['left', 'right', 'up', 'down', 'dash', 'jump', 'parry', 'counter'];
      script.push([keys[Math.floor(rnd() * keys.length)], rnd() < 0.6, t]);
    }
    let want;
    for (const frame of [8, 16, 33, 100]) {
      const c = new C.RealtimeDefenseCore(o);
      let i = 0;
      for (let t = c.startT; t < c.endT + 300; t += frame) {
        while (i < script.length && script[i][2] <= t + frame) { c.press(...script[i]); i++; }
        c.advance(t + frame);
      }
      const got = JSON.stringify([c.result(), c.x.toFixed(9), c.z.toFixed(9)]);
      want ??= got;
      assert.equal(got, want, `${m.moveId} lệch ở khung ${frame}`);
      const again = C.replayDefense(o, c.log);
      assert.deepEqual(again.result(), c.result(), `${m.moveId}: phát lại không khớp`);
    }
  }
});

test('phím tới trễ (giật khung) vẫn chấm theo mốc bấm thật', opts, () => {
  const C = load();
  const o = { beats: [1000], pattern: { moveId: 'x', hazards: [{ beat: 0, shape: 'circle', warnMs: 800, radius: 0.5, answers: ['parry'] }] }, seed: 1 };
  const c = new C.RealtimeDefenseCore(o);
  c.advance(1090);
  c.press('parry', true, 1005);
  c.advance(4000);
  assert.deepEqual(c.result(), ['parry']);
});

test('bỏ dở giữa chừng và bấm bừa 400 lượt: không treo, không số hỏng', opts, () => {
  const C = load();
  const rnd = C.mulberry(2024);
  const moves = allMoves();
  for (let n = 0; n < 400; n++) {
    const m = moves[Math.floor(rnd() * moves.length)];
    const c = new C.RealtimeDefenseCore({ ...optionsFor(m, n), window: 0.7 + rnd() * 1.3 });
    let t = c.startT;
    while (!c.done && t < c.endT + 1500) {
      const keys = ['left', 'right', 'up', 'down', 'dash', 'jump', 'parry', 'counter'];
      if (rnd() < 0.4) c.press(keys[Math.floor(rnd() * 8)], rnd() < 0.5, t + rnd() * 30 - 20);
      if (rnd() < 0.1) c.axis(rnd() * 4 - 2, rnd() * 4 - 2, t);
      t += 5 + rnd() * 60;
      c.advance(t);
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z) && Math.abs(c.x) <= 1 && Math.abs(c.z) <= 1, 'ra ngoài sân');
      while (c.events.next()) { /* đọc hết */ }
    }
    assert.ok(c.done, m.moveId);
  }
});

test('Loạn Đả: vụng vẫn có điểm, giỏi gần tối đa, không quá 100, luôn kết thúc, cùng hạt giống cùng điểm', opts, () => {
  const C = load();
  const avg = (skill) => { let s = 0; for (let i = 0; i < 24; i++) s += C.autoAssault({ seed: i * 31 + 1 }, skill).score; return s / 24; };
  const bad = avg(0), mid = avg(0.6), good = avg(1);
  assert.ok(bad > 18 && bad < 62, `vụng ${bad}`);
  assert.ok(mid > bad + 3, `khá ${mid} / vụng ${bad}`);
  assert.ok(good >= 70 && good <= 100, `giỏi ${good}`);
  assert.deepEqual(C.autoAssault({ seed: 5 }, 0.7), C.autoAssault({ seed: 5 }, 0.7));
  const idle = new C.AssaultCore({ seed: 4 });
  idle.advance(20000);
  assert.ok(idle.done);
  assert.deepEqual(idle.result(), { score: 0, hits: 0, ms: 6000 });
  const spam = new C.AssaultCore({ seed: 4 });
  for (let t = 0; t < 9000; t += 16) { spam.press(['light', 'heavy', 'finisher'][Math.floor(t / 16) % 3], true, t); spam.advance(t + 16); }
  const r = spam.result();
  assert.ok(spam.done && r.score <= 100 && r.score > 10 && r.ms <= 6000, JSON.stringify(r));
});

test('Loạn Đả dùng nhịp đòn riêng của từng Anh Hùng mà điểm không lệch quá xa', opts, () => {
  const C = load();
  const fast = { light: [{ ms: 200, hitAt: [80] }, { ms: 200, hitAt: [80] }, { ms: 260, hitAt: [90, 160] }], heavy: { ms: 520, hitAt: [260] }, finisher: { ms: 900, hitAt: [300, 500] } };
  const slow = { light: [{ ms: 420, hitAt: [210] }, { ms: 460, hitAt: [220] }, { ms: 520, hitAt: [260] }], heavy: { ms: 900, hitAt: [520] }, finisher: { ms: 1300, hitAt: [800] } };
  const avg = (timings) => { let s = 0; for (let i = 0; i < 20; i++) s += C.autoAssault({ seed: i + 1, timings }, 0.8).score; return s / 20; };
  const a = avg(fast), b = avg(slow);
  assert.ok(Math.abs(a - b) < 30, `nhanh ${a}, chậm ${b}`);
});
