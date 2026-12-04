/**
 * Kiểm tra phần chấm điểm thao tác ra đòn, 13 trò bấm, việc nộp điểm đúng một lần và vũ đạo mọi chiêu (không cần trình duyệt).
 *   node scripts/expedition/test-attack-grading.mjs
 * Biên dịch tạm bằng esbuild vào server/tmp/attack-test rồi chạy các phép thử; thoát mã 1 nếu có phép thử sai.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'server', 'tmp', 'attack-test');
mkdirSync(OUT, { recursive: true });
const bundle = (src, name) => {
  execFileSync(join(ROOT, 'client', 'node_modules', '.bin', 'esbuild'),
    [join(ROOT, src), '--bundle', '--format=esm', '--platform=node', `--outfile=${join(OUT, name)}`, '--log-level=error'], { stdio: 'inherit' });
  return import(pathToFileURL(join(OUT, name)).href);
};
const G = await bundle('client/src/expedition/attack-grading.ts', 'grading.mjs');
const A = await bundle('client/src/expedition/attack-games.ts', 'games.mjs');
const R = await bundle('client/src/expedition/attack-run.ts', 'run.mjs');
/** Chỉ lấy phần dữ liệu cần: danh sách anh hùng, kỹ năng, kiểu bấm (không kéo cả bộ máy trận). */
const entry = (name, body) => { writeFileSync(join(OUT, name), body); return bundle(`server/tmp/attack-test/${name}`, name.replace('.ts', '.mjs')); };
const S = await entry('data.ts', "export { EXPEDITION_HEROES, EXPEDITION_SKILLS_BY_ID } from '../../../shared/src/expedition/heroes';\nexport { HERO_COMMANDS } from '../../../shared/src/expedition/hero-kits-commands';\n");
/** Bộ máy trận cho nhịp thật sau khi đổi theo lối đánh; thiếu thì dùng nhịp gốc của kỹ năng. */
let resolveSkillFor;
let engineNote = 'nhịp thật từ resolveSkillFor';
try { ({ resolveSkillFor } = await entry('engine.ts', "export { resolveSkillFor } from '../../../shared/src/expedition/battle-engine';\n")); } catch { engineNote = 'bộ máy trận chưa biên dịch được, dùng nhịp gốc của kỹ năng'; }

let passed = 0;
const failed = [];
const test = (name, fn) => {
  try { fn(); passed += 1; } catch (e) { failed.push(`${name}: ${e.message}`); }
};
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const isGrade = (g) => g === 'perfect' || g === 'good';

// ------------------------------------------------------------------ hàm thuần
test('không bấm gì thì mọi nhịp là good', () => assert.deepEqual(G.gradeBeats([], [0, 300, 600], 80), ['good', 'good', 'good']));
test('bấm đúng nhịp là perfect', () => assert.deepEqual(G.gradeBeats([{ t: 10 }, { t: 290 }, { t: 900 }], [0, 300, 600], 80), ['perfect', 'perfect', 'good']));
test('mép cửa sổ: đúng bằng thì ăn, quá 1 ms thì không', () => {
  assert.deepEqual(G.gradeBeats([{ t: 80 }], [0], 80), ['perfect']);
  assert.deepEqual(G.gradeBeats([{ t: 81 }], [0], 80), ['good']);
});
test('bấm loạn không ăn điểm: cú đầu tiên chốt nhịp', () => {
  const spam = Array.from({ length: 60 }, (_, i) => ({ t: i * 20 - 100 }));
  assert.ok(G.gradeBeats(spam, [300, 600, 900], 70).every((g) => g === 'good'));
});
test('nhịp không đều và sát nhau vẫn không chồng vùng', () => {
  const b = [100, 180, 640];
  assert.ok(G.beatReach(b, 0) <= 40 && G.beatReach(b, 1) <= 40 && G.beatReach(b, 2) <= 170);
});
test('spreadQuality dồn perfect về cuối', () => {
  assert.deepEqual(G.spreadQuality(0, 3), ['good', 'good', 'good']);
  assert.deepEqual(G.spreadQuality(1, 3), ['perfect', 'perfect', 'perfect']);
  assert.deepEqual(G.spreadQuality(0.5, 2), ['good', 'perfect']);
  assert.deepEqual(G.spreadQuality(NaN, 2), ['good', 'good']);
});
test('spreadSteps chia bước cho nhịp', () => {
  assert.deepEqual(G.spreadSteps([true, true, false, true], 2), ['perfect', 'good']);
  assert.deepEqual(G.spreadSteps([true], 3), ['perfect', 'perfect', 'perfect']);
});
test('giữ – thả: trong vùng, sát vùng, căng quá', () => {
  assert.equal(G.holdQuality(0.86, 0.86, 0.14), 1);
  assert.equal(G.holdQuality(0.76, 0.86, 0.14), 0.5);
  assert.equal(G.holdQuality(1.05, 0.95, 0.4), 0);
});
test('tích đòn: quá tay thì nứt', () => {
  assert.deepEqual(G.chargeStage(1000, 3, 330, 260), { stage: 3, cracked: false });
  assert.deepEqual(G.chargeStage(1300, 3, 330, 260), { stage: 0, cracked: true });
});
test('lò nhiệt: vượt vạch là 0', () => {
  assert.equal(G.heatQuality(0.85, 0.88, 0.13), 1);
  assert.equal(G.heatQuality(0.89, 0.88, 0.13), 0);
});
test('rút kiếm: bấm sớm hoặc không bấm là 0', () => {
  assert.equal(G.drawQuality(null, 270), 0);
  assert.equal(G.drawQuality(-5, 270), 0);
  assert.equal(G.drawQuality(200, 270), 1);
});
test('luân phiên: hai lần cùng bên thì nhịp sau mất perfect', () => {
  assert.deepEqual(G.gradeAlternate([{ t: 0, lane: 0 }, { t: 300, lane: 1 }, { t: 600, lane: 1 }], [0, 300, 600], 80), ['perfect', 'perfect', 'good']);
});
test('hai kim trùng nhau đúng ở các mốc đã tính', () => {
  for (const t of G.clockMeets(700, 5200, 0.72, 3)) {
    const d = t / 700 - (0.72 + t / 5200);
    assert.ok(Math.abs(d - Math.round(d)) < 1e-9);
  }
});
test('đường vẽ luôn nằm trong lưới và không tự cắt', () => {
  for (let s = 1; s < 400; s++) {
    const { start, dirs } = G.paintPath(5, 3, rng(s));
    let x = 0; let y = start; const seen = new Set([`${x},${y}`]);
    for (const d of dirs) {
      if (d === 'right') x += 1; if (d === 'up') y -= 1; if (d === 'down') y += 1;
      assert.ok(y >= 0 && y < 3, `ra ngoài lưới seed ${s}`);
      assert.ok(!seen.has(`${x},${y}`), `tự cắt seed ${s}`);
      seen.add(`${x},${y}`);
    }
  }
});
test('làn nốt hợp lệ, không lặp quá hai lần', () => {
  for (let s = 0; s < 200; s++) {
    const l = G.melodyLanes(9, 3, s);
    assert.ok(l.every((v) => v >= 0 && v < 3));
    for (let i = 2; i < l.length; i++) assert.ok(!(l[i] === l[i - 1] && l[i] === l[i - 2]));
  }
});
test('thời gian chơi luôn 0,8–2,5 giây', () => {
  for (const s of ['basic', 'active', 'ultimate']) assert.ok(G.playMs(s, 1, 99999, 300) >= 800 && G.playMs(s, 1, 99999, 300) <= 2500);
});
test('sanitize cho đúng độ dài và không có miss', () => assert.deepEqual(G.sanitize(['miss', 'perfect', 'xx'], 4), ['good', 'perfect', 'good', 'good']));
test('tham số lạ thì dùng mặc định và kẹp', () => {
  assert.equal(G.num({ a: 'abc' }, 'a', 5, 0, 10), 5);
  assert.equal(G.num({ a: 999 }, 'a', 5, 0, 10), 10);
  assert.equal(G.num(undefined, 'a', 5, 0, 10), 5);
});

// ------------------------------------------------------------------ 13 trò với tham số thật của từng anh hùng
const STEP = 8;
/** chạy một trò tới khi xong; `bot(t, game)` được gọi mỗi bước để bấm */
function play(type, opts, bot = () => {}) {
  const game = A.createAttackGame(type, opts);
  const draw = new Proxy({}, { get: () => () => {} }); // bút giả: chỉ cần vẽ không văng lỗi
  let t = 0;
  for (; game.endedAt < 0 && t < 4000; t += STEP) { bot(t, game); game.step(t); if (t % 80 === 0) game.draw(draw, t); }
  return { game, t, grades: game.grades() };
}
/** người chơi giỏi: đọc trạng thái trong của trò để bấm đúng */
const BOTS = {
  rhythm: (o) => pressAt(o.beats),
  melody: (o) => { const fired = new Set(); return (t, g) => o.beats.forEach((b, i) => { if (t >= b && !fired.has(i)) { fired.add(i); g.down(t, { lane: g.lanes[i] }); } }); },
  alternate: (o) => { const fired = new Set(); return (t, g) => o.beats.forEach((b, i) => { if (t >= b && !fired.has(i)) { fired.add(i); g.down(t, { lane: i % 2 ? 2 : 0 }); } }); },
  hold_release: () => (t, g) => { if (t === 80) g.down(t, {}); else if (g.from >= 0 && g.power < 0 && Math.abs(g.at(t) - g.center) < g.zone / 2 - 0.005) g.up(t, {}); },
  charge: () => (t, g) => { if (t === 80) g.down(t, {}); else if (g.from >= 0 && g.held < 0 && t - g.from > g.steps * g.stepMs + g.grace * 0.4) g.up(t, {}); },
  sequence: () => (t, g) => { if (t % 160 === 0 && t && g.ok.length < g.dirs.length) g.down(t, { dir: g.dirs[g.ok.length] }); },
  paint: () => (t, g) => { if (t % 160 === 0 && t && g.at < g.dirs.length) g.down(t, { dir: g.dirs[g.at] }); },
  sweep: () => (t, g) => { const i = g.idx(t); if (g.hit[i] === undefined && Math.abs(g.pos(t) - g.centers[i]) < g.zone / 3) g.down(t, {}); },
  draw: () => (t, g) => { if (g.react === null && t >= g.signal + 160) g.down(t, {}); },
  balance: () => (t, g) => { if (t < 16) return; const want = g.zoneAt(t + 60) - (g.pos + g.vel * 0.12); g.keys.clear(); if (Math.abs(want) > 0.02) g.down(t, { dir: want > 0 ? 'right' : 'left' }); else { g.touched = true; g.push = 0; } },
  tide: () => { const fired = new Set(); return (t, g) => g.crests.forEach((b, i) => { if (t >= b && !fired.has(i)) { fired.add(i); g.down(t, {}); } }); },
  overheat: () => (t, g) => { if (t === 80) g.down(t, {}); else if (g.holding && g.heat > g.redline - g.band * 0.45) g.up(t, {}); },
  clock: () => { const fired = new Set(); return (t, g) => g.meets.forEach((b, i) => { if (t >= b && !fired.has(i)) { fired.add(i); g.down(t, {}); } }); },
};
function pressAt(times) { const fired = new Set(); return (t, g) => times.forEach((b, i) => { if (t >= b && !fired.has(i)) { fired.add(i); g.down(t, {}); } }); }

/** Mọi hình dạng một chiêu có thể có: con nước lên/xuống, Bão Kiếm, thêm một nhịp từ cây kỹ năng. Chỉ giữ dạng đánh địch. */
function shapesOf(hero, skill) {
  const out = [];
  if (!resolveSkillFor) return [{ tag: 'gốc', beats: skill.hits.filter((h) => h.powerMult > 0).map((h) => h.timedHitOffsetMs), scope: skill.targetScope }];
  for (const tide of ['flood', 'ebb']) for (const choice of [undefined, 'storm', 'stoke', 'hold']) for (const extraHit of [0, 0.2]) {
    const actor = { templateId: hero.heroId, side: 'party', kit: { tide }, skillMods: extraHit ? { [skill.skillId]: { extraHit } } : undefined, unlockedSkillIds: hero.skillIds };
    const rs = resolveSkillFor(actor, skill, choice);
    const beats = rs.hits.filter((h) => h.powerMult > 0).map((h) => h.timedHitOffsetMs);
    if (!['single_enemy', 'all_enemies'].includes(rs.skill.targetScope) || !beats.length) continue;
    if (!out.some((o) => o.beats.join() === beats.join())) out.push({ tag: [hero.heroId === 'nereus_tide' ? (tide === 'ebb' ? 'triều xuống' : 'triều lên') : 'thường', choice, extraHit ? 'thêm nhịp' : ''].filter(Boolean).join(', '), beats, scope: rs.skill.targetScope });
  }
  return out;
}

// ------------------------------------------------------------------ vòng đời: nộp điểm đúng một lần, luôn đúng hạn
/** đồng hồ giả: tiến từng bước, chạy các hẹn giờ theo đúng thứ tự */
function fakeClock(start = 5000) {
  let t = start; let next = 1; const jobs = new Map();
  return {
    now: () => t,
    later: (fn, ms) => { jobs.set(next, { at: t + Math.max(0, ms), fn }); return next++; },
    cancel: (id) => { jobs.delete(id); },
    advance(ms, frame) {
      const end = t + ms;
      for (;;) {
        const due = [...jobs].filter(([, j]) => j.at <= Math.min(end, t + STEP)).sort((a, b) => a[1].at - b[1].at)[0];
        if (due) { t = Math.max(t, due[1].at); jobs.delete(due[0]); due[1].fn(); continue; }
        if (t >= end) return;
        t = Math.min(end, t + STEP);
        frame?.(t);
      }
    },
  };
}
function startRun(spec, beats, slotKind, { gate = { done: false, mounted: true }, clock = fakeClock(), out = [], breakAt } = {}) {
  const game = A.createAttackGame(spec.type, { beats, params: spec.params, slotKind, rand: rng(11), reduced: false, seed: 7 });
  if (breakAt) game[breakAt] = () => { throw new Error('hỏng thử'); };
  const run = new R.AttackRun({ game, during: spec.timing === 'during', startMs: clock.now() + 520, lead: 160, beatCount: beats.length, gate, clock, submit: (g) => out.push({ g, at: clock.now() }) });
  return { game, run, gate, clock, out };
}
function runTests(label, spec, beats, slotKind) {
  const before = spec.timing === 'before';
  const hard = before ? 160 + R.HARD_STOP_MS + 200 : 520 + beats[beats.length - 1] + 90;
  const one = (r, n = 1) => {
    assert.equal(r.out.length, n, `onDone gọi ${r.out.length} lần`);
    for (const o of r.out) { assert.equal(o.g.length, beats.length); assert.ok(o.g.every(isGrade)); }
  };
  const mute = (fn) => { const keep = console.error; console.error = () => {}; try { fn(); } finally { console.error = keep; } };
  test(`${label}: onDone một lần, đúng hạn: không bấm`, () => { const r = startRun(spec, beats, slotKind); r.clock.advance(6000, () => r.run.tick()); one(r); assert.ok(r.out[0].at - 5000 <= hard, `nộp lúc ${r.out[0].at - 5000}`); assert.ok(r.out[0].g.every((g) => g === 'good')); });
  test(`${label}: onDone một lần khi khung hình đứng hẳn`, () => { const r = startRun(spec, beats, slotKind); r.clock.advance(6000); one(r); assert.ok(r.out[0].at - 5000 <= hard, `nộp lúc ${r.out[0].at - 5000}`); });
  test(`${label}: onDone một lần khi bấm loạn rồi bấm tiếp sau khi xong`, () => {
    const r = startRun(spec, beats, slotKind); const rand = rng(5); const dirs = ['up', 'down', 'left', 'right'];
    r.clock.advance(6000, (t) => { if (rand() < 0.3) { const i = { dir: dirs[Math.floor(rand() * 4)], lane: Math.floor(rand() * 3) }; r.run.down(t, i); if (rand() < 0.7) r.run.up(t, i); r.run.move(t, rand() * 256, rand() * 96); } r.run.tick(); });
    one(r); assert.ok(r.out[0].at - 5000 <= hard);
  });
  test(`${label}: onDone một lần khi giữ phím mãi không thả`, () => { const r = startRun(spec, beats, slotKind); r.run.down(0, { lane: 1 }); r.clock.advance(6000, () => r.run.tick()); one(r); assert.ok(r.out[0].at - 5000 <= hard); });
  test(`${label}: onDone một lần khi bấm Esc / mất tiêu điểm nhiều lần`, () => { const r = startRun(spec, beats, slotKind); r.clock.advance(300, () => r.run.tick()); r.run.conclude(); r.run.conclude(); r.clock.advance(6000, () => { r.run.tick(); r.run.conclude(); }); one(r); });
  test(`${label}: bị gỡ giữa chừng: 'before' nộp một lần, 'during' để sân đấu tự lấy điểm thường`, () => { const r = startRun(spec, beats, slotKind); r.clock.advance(300, () => r.run.tick()); r.run.dispose(); r.clock.advance(6000); one(r, before ? 1 : 0); });
  test(`${label}: bị gỡ lúc đang khép lại`, () => { const r = startRun(spec, beats, slotKind); r.clock.advance(300, () => r.run.tick()); r.run.conclude(); r.run.dispose(); r.clock.advance(6000); one(r); });
  test(`${label}: nộp xong rồi bị gỡ: không nộp lần hai`, () => { const r = startRun(spec, beats, slotKind); r.clock.advance(5000, () => r.run.tick()); r.run.dispose(); r.clock.advance(1000); one(r); });
  test(`${label}: StrictMode gỡ rồi gắn lại ngay: vẫn một lần`, () => {
    const r = startRun(spec, beats, slotKind); r.run.dispose(); r.gate.mounted = true;
    const r2 = startRun(spec, beats, slotKind, r); r2.clock.advance(6000, () => r2.run.tick()); one(r2);
  });
  test(`${label}: trò lỗi thì khép lại ngay, không đợi hết giờ`, () => mute(() => {
    const r = startRun(spec, beats, slotKind, { breakAt: 'step' }); r.clock.advance(700, () => r.run.tick()); one(r);
  }));
  for (const breakAt of ['step', 'grades', 'down']) test(`${label}: trò lỗi ở ${breakAt} vẫn nộp đúng một lần`, () => mute(() => {
    const r = startRun(spec, beats, slotKind, { breakAt }); r.clock.advance(6000, (t) => { r.run.tick(); if (t % 400 < STEP) r.run.down(t, { lane: 0, dir: 'right' }); }); one(r);
  }));
}

const rows = [];
const shapeRows = [];
const typesSeen = new Map();
for (const hero of S.EXPEDITION_HEROES) {
  const ids = [...new Set([...hero.skillIds, ...Object.keys(S.EXPEDITION_SKILLS_BY_ID).filter((k) => k.startsWith(`${hero.heroId}_`))])];
  for (const id of ids) {
    const skill = S.EXPEDITION_SKILLS_BY_ID[id];
    if (!skill || skill.slotKind === 'passive') continue;
    const spec = S.HERO_COMMANDS[hero.heroId]?.(skill);
    const shapes = shapesOf(hero, skill);
    for (const { tag, beats } of shapes) {
    const label = shapes.length > 1 ? `${id} (${tag})` : id;
    shapeRows.push({ hero, skill, id, tag, beats });
    if (!spec) continue;
    typesSeen.set(hero.heroId, spec.type);
    const base = { beats, params: spec.params, slotKind: skill.slotKind, reduced: false, seed: 7 };
    const limitOk = spec.timing === 'during' ? beats[beats.length - 1] + 72.01 : 2500.01;

    test(`${label}: không bấm gì → toàn good và tự kết thúc`, () => {
      const r = play(spec.type, { ...base, rand: rng(3) });
      assert.equal(r.grades.length, beats.length);
      assert.ok(r.grades.every((g) => g === 'good'), r.grades.join());
      assert.ok(r.game.endedAt >= 0 && r.game.endedAt <= limitOk, `kết thúc ở ${r.game.endedAt}`);
      if (spec.timing === 'before') assert.ok(r.game.endedAt >= 800, `quá ngắn ${r.game.endedAt}`);
    });
    test(`${label}: bấm giỏi → toàn perfect`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const o = { ...base, rand: rng(seed * 31) };
        const r = play(spec.type, o, BOTS[spec.type](o));
        assert.equal(r.grades.length, beats.length);
        const need = spec.type === 'balance' ? Math.ceil(beats.length / 2) : beats.length;
        assert.ok(r.grades.filter((g) => g === 'perfect').length >= need, `${spec.type} seed ${seed}: ${r.grades.join()}`);
        assert.ok(r.game.endedAt <= limitOk, `kết thúc ở ${r.game.endedAt}`);
        if (seed === 1) rows.push([hero.heroId, label, spec.type, beats.length, Math.round(r.game.endedAt)]);
      }
    });
    test(`${label}: bấm loạn → không dưới good, không quá nửa perfect trung bình`, () => {
      let perfect = 0; let total = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const rand = rng(seed * 97);
        const dirs = ['up', 'down', 'left', 'right'];
        const r = play(spec.type, { ...base, rand: rng(seed) }, (t, g) => {
          if (rand() < 0.25) { const input = { dir: dirs[Math.floor(rand() * 4)], lane: Math.floor(rand() * 3) }; g.down(t, input); if (rand() < 0.5) g.up(t, input); }
        });
        assert.ok(r.grades.every(isGrade) && r.grades.length === beats.length);
        perfect += r.grades.filter((x) => x === 'perfect').length; total += r.grades.length;
      }
      assert.ok(perfect / total <= 0.5, `bấm loạn ăn ${(100 * perfect / total).toFixed(0)}% perfect`);
    });
    if (spec.timing === 'during') test(`${label}: nhịp cách nhau đủ để bấm (từ 160 ms)`, () => {
      for (let i = 1; i < beats.length; i++) assert.ok(beats[i] - beats[i - 1] >= 160, `${beats[i] - beats[i - 1]} ms`);
    });
    runTests(label, spec, beats, skill.slotKind);
    }
  }
}
test('13 người, 13 kiểu khác nhau', () => { assert.equal(typesSeen.size, 13); assert.equal(new Set(typesSeen.values()).size, 13); });

// ------------------------------------------------------------------ vũ đạo: mọi chiêu đánh đều có, chịu được số nhịp bất kỳ, không chiêu nào giống chiêu nào
const V = await bundle('client/src/expedition/hero-choreo.ts', 'choreo.mjs');
const trace = (id, beats) => {
  const beatT = beats.map((b) => 10000 + b);
  const first = beatT[0]; const last = beatT[beatT.length - 1];
  const out = [];
  for (let now = first - 1100; now <= last + 460; now += 20) {
    const p = V.HERO_CHOREO[id].pose({ now, rel: now - first, approach: Math.max(0, Math.min(1, (now - first + 510) / 450)), beatT, dir: 1 });
    out.push({ now, ...p, ...V.heroChoreoFrame(id, now, 10000, beats) });
  }
  return out;
};
test('mọi chiêu, ở mọi hình dạng đánh địch (kể cả Nerio lúc triều xuống), đều có vũ đạo', () => {
  assert.deepEqual([...new Set(shapeRows.map((r) => r.id).filter((id) => !V.HERO_CHOREO[id]))], []);
});
for (const r of shapeRows) if (V.HERO_CHOREO[r.id]) test(`${r.id} (${r.tag}): vũ đạo khớp nhịp thật`, () => {
  const tr = trace(r.id, r.beats);
  assert.ok(tr.every((p) => ['sx', 'sy', 'lift', 'tilt', 'push', 'spin', 'side', 'alpha'].every((k) => Number.isFinite(p[k]))));
  // đúng từng nhịp, thân phải đang hiện hình và ở khung hành động, không phải khung đứng
  for (const b of r.beats) { const at = V.heroChoreoFrame(r.id, 10000 + b + 1, 10000, r.beats); assert.notEqual(at.row, 0, `nhịp ${b} đang ở khung đứng`); }
});
const attackIds = Object.values(S.EXPEDITION_SKILLS_BY_ID)
  .filter((k) => S.EXPEDITION_HEROES.some((h) => k.skillId.startsWith(`${h.heroId}_`) || h.skillIds.includes(k.skillId)))
  .filter((k) => ['single_enemy', 'all_enemies'].includes(k.targetScope) && k.hits.some((h) => h.powerMult > 0)).map((k) => k.skillId);
test('mọi chiêu đánh của 13 người đều có vũ đạo', () => assert.deepEqual(attackIds.filter((id) => !V.HERO_CHOREO[id]), []));
for (const id of Object.keys(V.HERO_CHOREO)) {
  test(`${id}: vũ đạo chạy được với 1–8 nhịp, cả nhịp sát nhau`, () => {
    for (let n = 1; n <= 8; n++) for (const gap of [140, 260, 520]) {
      for (const p of trace(id, Array.from({ length: n }, (_, i) => 300 + i * gap))) {
        for (const k of ['sx', 'sy', 'lift', 'tilt', 'push', 'spin', 'side', 'alpha', 'row', 'frame']) assert.ok(Number.isFinite(p[k]), `${k} hỏng ở nhịp ${n}`);
        assert.ok(p.lift >= 0 && p.lift < 6.5 && Math.abs(p.push) < 5 && p.alpha >= 0 && p.alpha <= 1 && p.row >= 0 && p.row <= 5 && p.frame >= 0 && p.frame <= 5);
      }
      const end = trace(id, [300]).at(-1);
      assert.ok(Math.abs(end.push) < 0.25 && end.lift < 0.25 && end.alpha > 0.9 && Math.abs(end.tilt) < 0.1, 'kết thúc chưa về tư thế đứng');
    }
  });
  test(`${id}: hiệu ứng từng nhịp hợp lệ`, () => { for (let n = 1; n <= 8; n++) for (let i = 0; i < n; i++) assert.ok(V.HERO_CHOREO[id].impact(i, n).length >= 1); });
}
test('không hai chiêu nào có vũ đạo giống nhau', () => {
  const ids = Object.keys(V.HERO_CHOREO);
  const tr = new Map(ids.map((id) => [id, trace(id, [400, 800, 1200])]));
  let closest = [Infinity, '', ''];
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const A1 = tr.get(ids[a]); const B1 = tr.get(ids[b]);
    let d = 0;
    A1.forEach((p, i) => { const q = B1[i]; d += Math.abs(p.push - q.push) + Math.abs(p.lift - q.lift) + Math.abs(p.side - q.side) + Math.abs(p.tilt - q.tilt) + (p.row !== q.row || p.frame !== q.frame ? 0.15 : 0); });
    d /= A1.length;
    if (d < closest[0]) closest = [d, ids[a], ids[b]];
  }
  console.log(`Hai chiêu giống nhau nhất: ${closest[1]} và ${closest[2]} (lệch trung bình ${closest[0].toFixed(2)})`);
  assert.ok(closest[0] > 0.2, `${closest[1]} quá giống ${closest[2]}`);
});

console.log(`(${engineNote})`);
console.log(`Đã thử ${rows.length} dạng kỹ năng có thao tác, ${typesSeen.size} anh hùng.`);
for (const [hero, type] of typesSeen) console.log(`  ${hero.padEnd(18)} ${type.padEnd(13)} ${rows.filter((r) => r[0] === hero).map((r) => `${r[1]}:${r[3]} nhịp/${r[4]}ms`).join('  ')}`);
console.log(`Đạt ${passed}, sai ${failed.length}`);
for (const f of failed) console.log('  SAI', f);
process.exit(failed.length ? 1 : 0);
