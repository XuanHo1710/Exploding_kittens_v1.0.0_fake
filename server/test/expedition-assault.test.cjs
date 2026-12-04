/**
 * Loạn Đả: một lần mỗi lần Phá Thế, có trần, tất định, phát lại được, không tốn lượt;
 * 13 người có phần thưởng khác nhau; bot tự đánh cũng dùng được.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];

function profileOf(party, level = 12) {
  const p = createStarterProfile('player_assault');
  for (const id of party) p.heroes[id] = { ...(p.heroes[id] ?? { exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level };
  p.activeParty = [...party];
  return p;
}
const BOSS = { encounterKind: 'boss', targetId: 'sylvan_warden', mapId: '01-dawn-meadow' };

function fresh(party = PARTY, over = {}) {
  const session = S.createBattleSession({ battleId: 'a', battleSeed: 77, profile: profileOf(party), ...BOSS, ...over });
  session.activeActorUid = session.combatants.find((c) => c.side === 'party').unitUid;
  session.state = 'PLAYER_MENU_SELECT';
  const foe = session.combatants.find((c) => c.side === 'enemy');
  const hero = session.combatants.find((c) => c.side === 'party');
  return { session, foe, hero };
}
function open(foe) {
  foe.staggerTurns = 1;
  foe.assaultOpen = true;
}
const hit = (session, hero, foe, score, seed = 5) =>
  S.executeTurnAction(session, { stepIndex: 0, actorUid: hero.unitUid, kind: 'assault', targetUid: foe.unitUid, score }, new S.Mulberry32(seed));

test('chỉ mở sau khi Phá Thế, dùng một lần rồi đóng', () => {
  const { session, foe, hero } = fresh();
  assert.deepEqual(S.assaultTargets(session), []);
  assert.throws(() => hit(session, hero, foe, 80), /Chưa thể Loạn Đả/);
  open(foe);
  assert.equal(S.canAssault(session, hero.unitUid, foe.unitUid), true);
  const events = hit(session, hero, foe, 80);
  const ev = events.find((e) => e.kind === 'assault');
  assert.equal(ev.score, 80);
  assert.ok(ev.amount > 0);
  assert.throws(() => hit(session, hero, foe, 80), /Chưa thể Loạn Đả/, 'không được đánh lần hai');
  assert.throws(() => hit(session, foe, hero, 80), /Chưa thể Loạn Đả/, 'địch không được Loạn Đả');
});

test('hết Choáng thì cửa Loạn Đả đóng lại, dù chưa dùng', () => {
  const { session, foe } = fresh();
  open(foe);
  for (const u of session.combatants) if (u.side === 'party') { u.maxHp = 1e6; u.hp = 1e6; }
  foe.maxHp = 1e7; foe.hp = 1e7; foe.maxBreak = 1e6;
  const rng = new S.Mulberry32(4);
  for (let i = 0; i < 12 && foe.staggerTurns > 0; i++) S.executeTurnAction(session, S.autoBattleAction(session, { stepIndex: i, defense: 'dodge' }), rng);
  assert.equal(foe.staggerTurns, 0);
  assert.deepEqual(S.assaultTargets(session), []);
});

test('không tốn lượt: người đang tới lượt, thứ tự và tài nguyên trận giữ nguyên', () => {
  const { session, foe, hero } = fresh();
  open(foe);
  const before = { actor: session.activeActorUid, state: session.state, order: session.combatants.map((c) => c.actionValue) };
  hit(session, hero, foe, 60);
  assert.equal(session.activeActorUid, before.actor);
  assert.equal(session.state, before.state);
  assert.deepEqual(session.combatants.map((c) => c.actionValue), before.order);
});

test('không lấy số ngẫu nhiên của trận', () => {
  const { session, foe, hero } = fresh();
  open(foe);
  const rng = new S.Mulberry32(9);
  const twin = new S.Mulberry32(9);
  S.executeTurnAction(session, { stepIndex: 0, actorUid: hero.unitUid, kind: 'assault', targetUid: foe.unitUid, score: 100 }, rng);
  assert.equal(rng.next(), twin.next());
});

test('điểm cao hơn thì đau hơn, điểm hỏng hay gian thì kẹp trong 0..100', () => {
  const dealt = (score) => {
    const { session, foe, hero } = fresh();
    foe.maxHp = 1e6; foe.hp = 1e6;
    open(foe);
    return hit(session, hero, foe, score).find((e) => e.kind === 'assault');
  };
  assert.ok(dealt(30).amount < dealt(60).amount && dealt(60).amount < dealt(100).amount);
  assert.equal(dealt(99999).amount, dealt(100).amount);
  for (const bad of [-5, NaN, Infinity, '100', null, undefined, {}]) assert.equal(dealt(bad).score, 0, String(bad));
  assert.equal(dealt(0).amount, 0);
});

test('có trần theo máu: Trùm ít nhất, rồi Gác Cổng, rồi quái thường', () => {
  const t = S.ASSAULT_TUNING;
  assert.ok(t.capBoss < t.capElite && t.capElite < t.capFoe && t.capFoe < 0.5);
  const { session, foe, hero } = fresh();
  hero.atk = 1e7;
  assert.ok(S.assaultDamage(hero, foe, 100) <= foe.maxHp * t.capBoss + 1);
  const hp = foe.hp;
  open(foe);
  hit(session, hero, foe, 100);
  assert.ok(hp - foe.hp <= Math.ceil(foe.maxHp * t.capBoss) + 1);
  const gk = S.EXPEDITION_GATEKEEPERS[0];
  const g = S.createBattleSession({ battleId: 'g', battleSeed: 1, profile: profileOf(PARTY), encounterKind: 'gatekeeper', targetId: gk.gkId, mapId: gk.mapId });
  const lead = g.combatants.find((c) => c.side === 'enemy');
  assert.ok(S.assaultDamage(hero, lead, 100) <= lead.maxHp * t.capElite + 1);
});

test('hạ địch cuối bằng Loạn Đả thì thắng ngay', () => {
  const { session, foe, hero } = fresh();
  foe.hp = 1;
  foe.phaseIndex = 3;
  open(foe);
  hit(session, hero, foe, 100);
  assert.equal(foe.alive, false);
  assert.equal(session.state, 'VICTORY');
});

test('không vượt khoá pha: Trùm còn máu khoá pha thì chỉ sang pha kế', () => {
  const { session, foe, hero } = fresh();
  const phases = S.EXPEDITION_BOSSES_BY_ID[foe.templateId].phases;
  foe.hp = Math.ceil(foe.maxHp * phases[1].hpThresholdRatio) + 1;
  open(foe);
  hit(session, hero, foe, 100);
  assert.equal(foe.phaseIndex, 2);
  assert.ok(foe.alive);
});

test('13 Anh Hùng có phần thưởng riêng, khác nhau, nói được bằng một câu ngắn', () => {
  const ids = S.EXPEDITION_HEROES.map((h) => h.heroId);
  assert.equal(ids.length, 13);
  const texts = new Set();
  const marks = new Map();
  for (const id of ids) {
    const kit = S.heroKitOf(id);
    assert.ok(kit.assaultVi && kit.assaultVi.length <= 120, `${id}: thiếu câu mô tả`);
    texts.add(kit.assaultVi);
    const shape = (score) => {
      const mates = ids.filter((x) => x !== id).slice(0, 3);
      const { session, foe, hero } = fresh([id, ...mates]);
      foe.maxHp = 1e7; foe.hp = 1e7;
      session.combatants.filter((c) => c.side === 'party').forEach((c, i) => { c.maxHp = 10000; c.hp = 4000 + i * 700; c.ap = 3; });
      open(foe);
      const before = structuredClone(session);
      const events = hit(session, hero, foe, score);
      const diff = session.combatants.map((c, i) => {
        const o = before.combatants[i];
        return JSON.stringify([c.ap - o.ap, c.side === 'party' ? c.hp - o.hp : 0, c.shieldHp - o.shieldHp, c.statuses, c.kit ?? null, c.breakGauge - o.breakGauge]);
      });
      return { key: diff.join('|'), events: events.filter((e) => e.kind !== 'assault' && e.kind !== 'damage').length };
    };
    const low = shape(20).key;
    const good = shape(60).key;
    const great = shape(95).key;
    assert.notEqual(good, low, `${id}: điểm khá phải có thưởng`);
    assert.notEqual(great, good, `${id}: điểm đẹp phải hơn điểm khá`);
    const twin = [...marks].find(([, v]) => v === great);
    assert.equal(twin, undefined, `${id} giống ${twin?.[0]}`);
    marks.set(id, great);
  }
  assert.equal(texts.size, 13);
});

test('phần thưởng tất định: cùng trạng thái cùng kết quả', () => {
  for (const h of S.EXPEDITION_HEROES) {
    const run = () => {
      const { session, foe, hero } = fresh([h.heroId, ...PARTY.filter((x) => x !== h.heroId).slice(0, 3)]);
      foe.maxHp = 1e7; foe.hp = 1e7;
      open(foe);
      hit(session, hero, foe, 88);
      return JSON.stringify([session.combatants, session.arena, session.state, session.activeActorUid]);
    };
    assert.equal(run(), run(), h.heroId);
  }
});

function playOut(opts, over = {}) {
  const profile = profileOf(PARTY, over.level ?? 14);
  const init = { battleId: 'r', battleSeed: 4242, profile, ...BOSS, ...over.init };
  const session = S.createBattleSession(init);
  const start = structuredClone(session);
  const rng = new S.Mulberry32(init.battleSeed);
  const log = [];
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && log.length < 400) {
    const a = S.autoBattleAction(session, { stepIndex: log.length, grade: 'perfect', defense: 'parry', ...opts });
    log.push(a);
    S.executeTurnAction(session, a, rng);
  }
  return { init, start, log, session };
}

test('nhật ký có Loạn Đả phát lại ra đúng kết quả cũ', () => {
  const r = playOut({ assaultScore: 75 });
  assert.ok(r.log.some((a) => a.kind === 'assault'), 'trận thử phải có Loạn Đả');
  assert.ok(['VICTORY', 'DEFEAT'].includes(r.session.state));
  const again = S.replayAndVerifyBattle({ ...r.init, actionLog: JSON.parse(JSON.stringify(r.log)), initialSession: r.start });
  assert.equal(JSON.stringify(again.finalSession.combatants), JSON.stringify(r.session.combatants));
});

test('chèn Loạn Đả gian vào nhật ký thì bị từ chối', () => {
  const r = playOut({ assaultScore: 75 });
  const first = r.log.findIndex((a) => a.kind === 'assault');
  const cheat = r.log.slice(0, first + 1).concat([{ ...r.log[first], stepIndex: first + 1 }], r.log.slice(first + 1).map((a) => ({ ...a, stepIndex: a.stepIndex + 1 })));
  assert.throws(() => S.replayAndVerifyBattle({ ...r.init, actionLog: cheat, initialSession: r.start }), /Chưa thể Loạn Đả/);
});

test('phiên cũ không có ô mới vẫn đánh hết trận được', () => {
  const r = playOut({});
  assert.ok(!r.log.some((a) => a.kind === 'assault'));
  const old = structuredClone(r.start);
  for (const c of old.combatants) { delete c.assaultOpen; delete c.mech; }
  const rng = new S.Mulberry32(11);
  let n = 0;
  while (old.state !== 'VICTORY' && old.state !== 'DEFEAT' && n < 400) S.executeTurnAction(old, S.autoBattleAction(old, { stepIndex: n++, defense: 'parry' }), rng);
  assert.ok(['VICTORY', 'DEFEAT'].includes(old.state));
});

test('bot: tay nghề cao điểm cao, bỏ trống thì không Loạn Đả, điểm vượt thì kẹp', () => {
  const a = S.AUTO_ASSAULT_SCORE;
  assert.ok(0 < a.moi && a.moi < a.quen && a.quen < a.gioi && a.gioi <= 100);
  const { session, foe } = fresh();
  assert.equal(S.autoAssaultAction(session, { stepIndex: 0, score: 50 }), undefined);
  open(foe);
  const act = S.autoAssaultAction(session, { stepIndex: 3, score: 50 });
  assert.equal(act.kind, 'assault');
  assert.equal(act.stepIndex, 3);
  assert.equal(S.autoBattleAction(session, { stepIndex: 0 }).kind === 'assault', false);
  assert.equal(S.autoBattleAction(session, { stepIndex: 0, assaultScore: 50 }).kind, 'assault');
});

test('bot có dùng tuyệt kỹ khi đã mở, trong trận dài', () => {
  // máu Trùm đặt tay để không phụ thuộc số trong tuning.ts
  let used = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const session = S.createBattleSession({ battleId: 'u', battleSeed: seed, profile: profileOf(PARTY, 60), encounterKind: 'boss', targetId: 'vulcan_titan', mapId: '05-cinder-caldera' });
    for (const c of session.combatants) { c.maxHp *= c.side === 'party' ? 20 : 4; c.hp = c.maxHp; }
    assert.ok(session.combatants.some((c) => c.side === 'party' && c.unlockedSkillIds.some((id) => /_ult_/.test(id))), 'đội thử phải mở tuyệt kỹ');
    const rng = new S.Mulberry32(seed);
    for (let n = 0; n < 400 && session.state !== 'VICTORY' && session.state !== 'DEFEAT'; n++) {
      const a = S.autoBattleAction(session, { stepIndex: n, grade: 'good', defense: 'parry', assaultScore: 65 });
      if (a.kind === 'player_skill' && /_ult_/.test(a.skillId)) used++;
      S.executeTurnAction(session, a, rng);
    }
  }
  assert.ok(used >= 4, `bot chỉ tung ${used} tuyệt kỹ trong bốn trận`);
});
