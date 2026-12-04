/**
 * Đợt 014: chín tính chất quái. Từng tính chất chạy đúng, số nằm trong giới hạn nhẹ tay, trận tất định.
 * Cách thử: dựng đàn thử trong EXPEDITION_WILD_PACKS_BY_ID, so với một trận sinh đôi bỏ tính chất.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../dist/shared/src/index.js');
const W = require('../dist/shared/src/expedition/boss-mechanics-wild.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
const T = S.MONSTER_TRAIT_TUNING;

function profileOf(party, level) {
  const p = createStarterProfile('player_traits');
  for (const id of party) {
    p.heroes[id] = { ...(p.heroes[id] ?? { heroId: id, exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level };
  }
  p.activeParty = [...party];
  return p;
}

/** đòn đo số: một nhịp, một mục tiêu */
const PLAIN_HIT = { moveId: 'lab_plain_hit', nameVi: 'Đòn thử', telegraphVi: 'Thử', targetScope: 'single', hitBeatsMs: [500], powerMult: 1, beamStyle: 'slash' };

let seq = 0;
/** Trận thử với một đàn tự chọn. `tough`: Anh Hùng và địch rất trâu để đo số cho dễ. */
function lab(monsterIds, { mapId = '01-dawn-meadow', seed = 4242, elite = false, eliteTrait, tough = true, strip = [] } = {}) {
  const wildId = `trait_lab_${++seq}`;
  S.EXPEDITION_WILD_PACKS_BY_ID[wildId] = { wildId, mapId, nameVi: 'Lab', x: 0, y: 0, monsterIds, ...(elite ? { elite: true, eliteTrait } : {}) };
  const session = S.createBattleSession({ battleId: wildId, battleSeed: seed, profile: profileOf(PARTY, 30), encounterKind: 'wild', targetId: wildId, mapId });
  const foes = session.combatants.filter((c) => c.side === 'enemy');
  for (const c of session.combatants) {
    if (c.side === 'party') {
      c.critRate = 0;
      if (tough) { c.maxHp = 1e7; c.hp = 1e7; }
    } else if (tough) {
      c.maxHp = 1e6; c.hp = 1e6; c.maxBreak = 1e6;
    }
  }
  // trận sinh đôi: bỏ tính chất của các con được chọn
  for (const i of strip) delete foes[i].traits;
  const rng = new S.Mulberry32(seed);
  const all = [];
  const L = {
    session, foes, rng, events: all,
    hero: (id) => session.combatants.find((c) => c.templateId === id && c.side === 'party'),
    /** lượt của địch; `how`: 'hit' | 'parry' | 'dodge'. `plain`: ép một đòn đơn giản một nhịp vào Anh Hùng đầu tiên, để đo số. */
    foeTurn(unit, how = 'hit', plain = false) {
      session.state = 'ENEMY_TELEGRAPH';
      session.activeActorUid = unit.unitUid;
      session.enemyIntent = plain
        ? { actorUid: unit.unitUid, move: PLAIN_HIT, targetUids: [session.combatants.find((c) => c.side === 'party' && c.alive).unitUid] }
        : S.planEnemyIntent(session, unit);
      const move = S.getActiveEnemyMove(session);
      const defenseGrades = {};
      for (const uid of S.getEnemyIntentTargets(session)) {
        defenseGrades[uid] = move.hitBeatsMs.map((_, i) => (move.specialFrom !== undefined && i >= move.specialFrom ? (how === 'hit' ? 'hit' : 'counter') : how));
      }
      const events = S.executeTurnAction(session, { stepIndex: 0, actorUid: unit.unitUid, kind: 'enemy_turn', defenseGrades }, rng);
      all.push(...events);
      return { move, events };
    },
    /** một Anh Hùng đánh thường vào mục tiêu */
    cast(heroId, target, grade = 'good') {
      const u = L.hero(heroId);
      session.state = 'PLAYER_MENU_SELECT';
      session.activeActorUid = u.unitUid;
      session.enemyIntent = null;
      const skillId = S.EXPEDITION_HEROES_BY_ID[heroId].skillIds[0];
      const skill = S.EXPEDITION_SKILLS_BY_ID[skillId];
      const choice = (S.heroKitOf(heroId)?.choices?.(session, u, skill) ?? []).find((c) => !c.disabled)?.id;
      const events = S.executeTurnAction(session, { stepIndex: 0, actorUid: u.unitUid, kind: 'player_skill', skillId, choice, targetUid: target.unitUid, timedHitGrades: [grade, grade, grade, grade] }, rng);
      all.push(...events);
      return events;
    },
    /** hạ ngay một con bằng đòn thường */
    kill(unit, heroId = 'gustave_blade') {
      unit.hp = 1;
      unit.shieldHp = 0;
      for (let i = 0; i < 4 && unit.alive; i++) L.cast(heroId, unit);
      assert.ok(!unit.alive, `${unit.nameVi} phải bị hạ`);
    },
    saw: (fxKey) => all.some((e) => e.fxKey === fxKey),
    summons: () => session.combatants.filter((c) => c.side === 'enemy' && c.alive && c.isSummon),
  };
  return L;
}

/** Tổng sát thương đòn đánh từ `uid` (hoặc vào `uid`). */
const dealtBy = (events, uid) => events.filter((e) => e.kind === 'hit' && e.actorUid === uid).reduce((n, e) => n + (e.amount ?? 0), 0);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} so với ${b}`);

// ================================================================ dữ liệu và giới hạn

test('chín tính chất: đủ chữ tiếng Việt, số nằm trong giới hạn nhẹ tay', () => {
  assert.deepEqual([...S.MONSTER_TRAIT_IDS].sort(), ['armored', 'enraged', 'leader', 'regen', 'splitter', 'swift', 'thorny', 'vampiric', 'volatile']);
  for (const id of S.MONSTER_TRAIT_IDS) {
    const t = S.MONSTER_TRAITS[id];
    assert.equal(t.traitId, id);
    assert.ok(t.nameVi && t.descVi && t.counterVi, `${id}: thiếu chữ`);
    assert.ok(t.descVi.length <= 90 && t.counterVi.length <= 60, `${id}: chữ quá dài`);
    assert.ok(!/undefined|NaN/.test(t.descVi), `${id}: số hỏng trong chữ`);
    assert.ok(W.TRAIT_RULES[id], `${id}: chưa có luật`);
  }
  assert.ok(T.armored.damageTakenCut > 0 && T.armored.damageTakenCut <= 0.35);
  assert.ok(T.enraged.hpThreshold <= 0.4 && T.enraged.atkBonus > 0 && T.enraged.atkBonus <= 0.25);
  assert.ok(T.splitter.count <= 2 && T.splitter.hpFrac <= 0.3 && T.splitter.atkFrac <= 0.7);
  assert.ok(T.volatile.powerMult <= 0.8 && T.volatile.fuseMs >= 700 && T.volatile.fuseHpFrac <= 0.25);
  assert.ok(T.regen.healFrac > 0 && T.regen.healFrac <= 0.05);
  assert.ok(T.thorny.reflectFrac <= 0.15 && T.thorny.capFracOfAttackerHp <= 0.06);
  assert.ok(T.swift.hpMult < 1 && T.swift.spdMult > 1 && T.swift.spdMult <= 1.25);
  assert.ok(T.leader.allyAtkBonus > 0 && T.leader.allyAtkBonus <= 0.15);
  assert.ok(T.vampiric.lifestealFrac > 0 && T.vampiric.lifestealFrac <= 0.25);
});

test('địch mang tính chất lộ ra cho client: `traits` trên combatant, huy hiệu đọc được', () => {
  const L = lab(['snow_boar', 'rabbit']);
  assert.deepEqual(L.foes[0].traits, ['armored']);
  assert.equal(L.foes[1].traits, undefined, 'loài thường không có tính chất');
  assert.deepEqual(S.monsterTraitBadges(L.foes[0]).map((b) => [b.traitId, b.active]), [['armored', true]]);
});

// ================================================================ từng tính chất

test('Bọc Giáp: nhận ít hơn 30% cho tới khi bị Phá Thế, vỡ giáp thì hết', () => {
  const A = lab(['snow_boar', 'rabbit']);
  const B = lab(['snow_boar', 'rabbit'], { strip: [0] });
  const dA = dealtBy(A.cast('bastian_aegis', A.foes[0]), A.hero('bastian_aegis').unitUid);
  const dB = dealtBy(B.cast('bastian_aegis', B.foes[0]), B.hero('bastian_aegis').unitUid);
  assert.ok(dB > 50, `cần sát thương đủ lớn để đo (${dB})`);
  near(dA / dB, 1 - T.armored.damageTakenCut, 0.02, 'giáp giảm sát thương');
  // Phá Thế: giáp vỡ, rồi đánh như thường
  const boar = A.foes[0];
  boar.breakGauge = boar.maxBreak - 1;
  A.foeTurn(boar, 'parry', true); // đỡ trọn thì phản đòn, đầy thanh Phá Thế
  assert.ok(boar.staggerTurns > 0 && boar.mech.armorBroken === 1 && A.saw('crack.trait_armor'), 'bị Phá Thế thì vỡ giáp');
  assert.equal(S.monsterTraitBadges(boar)[0].active, false);
});

test('Cuồng Nộ: dưới 40% máu thì đỏ lên và đánh mạnh hơn 20%', () => {
  const A = lab(['storm_yeti', 'rabbit'], { mapId: '07-aurora-zenith' });
  const B = lab(['storm_yeti', 'rabbit'], { mapId: '07-aurora-zenith', strip: [0] });
  for (const L of [A, B]) L.foes[0].hp = Math.round(L.foes[0].maxHp * 0.5);
  A.cast('gustave_blade', A.foes[0]);
  assert.equal(A.foes[0].mech?.enraged, undefined, 'còn trên 40% thì chưa đỏ');
  for (const L of [A, B]) L.foes[0].hp = Math.round(L.foes[0].maxHp * 0.3);
  A.cast('gustave_blade', A.foes[0]);
  B.cast('gustave_blade', B.foes[0]);
  assert.ok(A.foes[0].mech.enraged === 1 && A.saw('fury.trait_rage'), 'dưới 40% thì đỏ');
  const dA = dealtBy(A.foeTurn(A.foes[0], 'hit', true).events, A.foes[0].unitUid);
  const dB = dealtBy(B.foeTurn(B.foes[0], 'hit', true).events, B.foes[0].unitUid);
  assert.ok(dB > 0);
  near(dA / dB, 1 + T.enraged.atkBonus, 0.02, 'cuồng nộ tăng sát thương');
});

test('Phân Thân: chết thì tách đúng 2 con nhỏ 25% máu, con tách không tách tiếp, con cuối thì không tách', () => {
  const ref = lab(['frost_slime', 'rabbit'], { tough: false });
  const fullHp = ref.foes[0].maxHp;
  const L = lab(['frost_slime', 'rabbit'], { tough: false });
  L.kill(L.foes[0]);
  const kids = L.summons();
  assert.equal(kids.length, T.splitter.count);
  for (const k of kids) {
    assert.ok(k.isSummon && !k.traits, 'con tách là con gọi ra, không mang tính chất');
    near(k.maxHp, fullHp * T.splitter.hpFrac, 2, 'máu con tách');
  }
  assert.ok(L.saw('call.trait_split'));
  for (const k of kids) L.kill(k);
  assert.equal(L.summons().length, 0, 'con tách bị hạ thì không tách tiếp');
  assert.notEqual(L.session.state, 'VICTORY', 'thỏ còn sống thì trận chưa xong');
  // còn mỗi nó: hạ là thắng luôn, không tách
  const solo = lab(['frost_slime', 'rabbit'], { tough: false });
  solo.kill(solo.foes[1]);
  solo.kill(solo.foes[0]);
  assert.equal(solo.summons().length, 0);
  assert.equal(solo.session.state, 'VICTORY');
});

test('Phân Thân: không bao giờ quá 5 địch còn sống', () => {
  const L = lab(['frost_slime', 'void_slime', 'frost_slime', 'rabbit', 'rabbit'], { tough: false });
  L.kill(L.foes[0]);
  L.kill(L.foes[1]);
  L.kill(L.foes[2]);
  const alive = L.session.combatants.filter((c) => c.side === 'enemy' && c.alive);
  assert.ok(alive.length <= S.MAX_LIVE_ENEMIES, `${alive.length} địch còn sống`);
});

test('Dễ Nổ: chết thì để lại xác sắp nổ, tới lượt ngay, nổ cả đội một nhịp; Đỡ thì không mất máu', () => {
  const L = lab(['deep_wisp', 'rabbit'], { mapId: '04-abyssal-sanctum', tough: false });
  for (const h of L.session.combatants.filter((c) => c.side === 'party')) { h.maxHp = 1e7; h.hp = 1e7; }
  L.kill(L.foes[0]);
  const [fuse] = L.summons();
  assert.ok(fuse && fuse.mech.volatileFuse === 1 && /^volatile_fuse_t\d+$/.test(fuse.templateId), 'có xác sắp nổ');
  assert.equal(fuse.spriteRef, 'units/monsters/deep_wisp-battle.png', 'xác dùng ảnh của con vừa chết');
  assert.ok(L.saw('warn.trait_fuse'));
  assert.equal(L.session.activeActorUid, fuse.unitUid, 'xác tới lượt ngay sau đó');
  const intent = S.planEnemyIntent(L.session, fuse);
  assert.equal(intent.move.targetScope, 'all');
  assert.deepEqual(intent.move.hitBeatsMs, [T.volatile.fuseMs]);
  assert.ok(S.hasPattern(intent.move.moveId), 'đòn nổ có mẫu né');
  const { events } = L.foeTurn(fuse, 'parry');
  assert.equal(dealtBy(events, fuse.unitUid), 0, 'Đỡ thì không mất máu');
  assert.ok(!fuse.alive && L.saw('boom.trait_blast'), 'nổ xong thì tan (hoặc bị phản đòn hạ luôn)');
  // không đỡ: trúng cả đội, mỗi người không quá trần một nhịp
  const M = lab(['ember_bat', 'rabbit'], { mapId: '05-cinder-caldera', tough: false });
  M.kill(M.foes[0]);
  const [f2] = M.summons();
  const hit = M.foeTurn(f2, 'hit').events.filter((e) => e.kind === 'hit' && e.actorUid === f2.unitUid);
  assert.equal(hit.length, M.session.combatants.filter((c) => c.side === 'party' && c.alive).length, 'nổ trúng cả đội');
  for (const e of hit) {
    const h = M.session.combatants.find((c) => c.unitUid === e.targetUid);
    assert.ok(e.amount > 0 && e.amount <= h.maxHp * 0.35, `nổ vừa phải: ${e.amount}/${h.maxHp}`);
  }
});

test('Dễ Nổ: hạ xác trước lượt của nó thì khỏi nổ; con cuối thì không để lại xác', () => {
  const L = lab(['deep_wisp', 'rabbit'], { mapId: '04-abyssal-sanctum', tough: false });
  L.kill(L.foes[0]);
  const [fuse] = L.summons();
  L.kill(fuse);
  assert.ok(!L.saw('boom.trait_blast'), 'hạ xác rồi thì không nổ');
  const solo = lab(['deep_wisp', 'rabbit'], { mapId: '04-abyssal-sanctum', tough: false });
  solo.kill(solo.foes[1]);
  solo.kill(solo.foes[0]);
  assert.equal(solo.summons().length, 0);
  assert.equal(solo.session.state, 'VICTORY');
});

test('Tự Hồi: mỗi lượt hồi 4% máu, trúng hệ khắc thì tắt hẳn', () => {
  const L = lab(['sun_moth', 'rabbit'], { mapId: '03-sunken-dunes' });
  const moth = L.foes[0];
  moth.hp = Math.round(moth.maxHp * 0.5);
  const heal = (events) => events.filter((e) => e.kind === 'heal' && e.targetUid === moth.unitUid).reduce((n, e) => n + e.amount, 0);
  assert.equal(heal(L.foeTurn(moth).events), Math.round(moth.maxHp * T.regen.healFrac));
  assert.ok(L.saw('drain.trait_regen'));
  L.cast('gustave_blade', moth);
  assert.notEqual(moth.mech.regenOff, 1, 'đánh hệ không khắc thì vẫn hồi');
  L.cast('lyra_frostbow', moth);
  assert.ok(moth.mech.regenOff === 1 && L.saw('cut.trait_regen'), 'trúng hệ Băng thì tắt');
  assert.equal(heal(L.foeTurn(moth).events), 0, 'đã tắt thì không hồi nữa');
});

test('Gai Phản: đánh gần bị dội lại 12% (có trần, không làm ngã), đánh xa thì không', () => {
  const L = lab(['ash_spider', 'rabbit'], { mapId: '05-cinder-caldera' });
  const spider = L.foes[0];
  const gus = L.hero('gustave_blade');
  const ev = L.cast('gustave_blade', spider);
  const dealt = dealtBy(ev, gus.unitUid);
  const back = ev.filter((e) => e.kind === 'kit_hit' && e.targetUid === gus.unitUid && e.labelVi === 'Gai Phản').reduce((n, e) => n + e.amount, 0);
  near(back, Math.min(dealt * T.thorny.reflectFrac, gus.maxHp * T.thorny.capFracOfAttackerHp), 1, 'lượng dội lại');
  assert.ok(L.saw('hurt.trait_thorns'));
  // đánh xa: không dội
  const lyra = L.hero('lyra_frostbow');
  const ev2 = L.cast('lyra_frostbow', spider);
  assert.ok(!ev2.some((e) => e.kind === 'kit_hit' && e.targetUid === lyra.unitUid), 'đòn tia không bị dội');
  // trần theo máu người đánh, và không bao giờ làm ngã
  gus.maxHp = 1000; gus.hp = 1; gus.shieldHp = 0;
  L.cast('gustave_blade', spider);
  assert.ok(gus.alive && gus.hp === 1, 'gai không làm ngã');
  gus.hp = 1000;
  const ev3 = L.cast('gustave_blade', spider);
  const back3 = ev3.filter((e) => e.kind === 'kit_hit' && e.targetUid === gus.unitUid).reduce((n, e) => n + e.amount, 0);
  assert.ok(back3 <= 1000 * T.thorny.capFracOfAttackerHp, `trần dội lại: ${back3}`);
});

test('Nhanh Nhẹn: máu ×0,8, tốc ×1,2 so với cùng loài không có tính chất', () => {
  for (const tier of [1, 4, 7]) {
    const plain = S.makeMonsterTemplate('rabbit', tier);
    const fast = S.makeMonsterTemplate('rabbit', tier, { traits: ['swift'] });
    near(fast.maxHp, plain.maxHp * T.swift.hpMult, 1, 'máu');
    near(fast.spd, plain.spd * T.swift.spdMult, 1, 'tốc');
    assert.deepEqual(fast.traits, ['swift']);
  }
  assert.deepEqual(S.makeMonsterTemplate('golden_hare', 1).traits, ['swift']);
});

test('Đầu Đàn: đồng đội đánh mạnh hơn 12% khi nó còn sống, nó ngã thì hết', () => {
  const A = lab(['briar_chieftain', 'rabbit']);
  const B = lab(['briar_chieftain', 'rabbit'], { strip: [0] });
  const dA = dealtBy(A.foeTurn(A.foes[1], 'hit', true).events, A.foes[1].unitUid);
  const dB = dealtBy(B.foeTurn(B.foes[1], 'hit', true).events, B.foes[1].unitUid);
  assert.ok(dB > 0);
  near(dA / dB, 1 + T.leader.allyAtkBonus, 0.02, 'hào quang Đầu Đàn');
  // chính nó không được cộng
  const cA = dealtBy(A.foeTurn(A.foes[0], 'hit', true).events, A.foes[0].unitUid);
  const cB = dealtBy(B.foeTurn(B.foes[0], 'hit', true).events, B.foes[0].unitUid);
  assert.ok(cB > 0);
  near(cA / cB, 1, 0.02, 'Đầu Đàn không tự cộng cho mình');
  A.kill(A.foes[0]);
  assert.ok(A.saw('cut.trait_leader'));
  const C = lab(['briar_chieftain', 'rabbit']);
  C.kill(C.foes[0]);
  const D = lab(['briar_chieftain', 'rabbit'], { strip: [0] });
  D.kill(D.foes[0]);
  near(dealtBy(C.foeTurn(C.foes[1], 'hit', true).events, C.foes[1].unitUid), dealtBy(D.foeTurn(D.foes[1], 'hit', true).events, D.foes[1].unitUid), 1, 'Đầu Đàn ngã thì hết cộng');
});

test('Hút Máu: hồi 20% sát thương gây ra', () => {
  const L = lab(['sand_bandit', 'rabbit'], { mapId: '03-sunken-dunes' });
  const bandit = L.foes[0];
  bandit.hp = Math.round(bandit.maxHp * 0.5);
  const { events } = L.foeTurn(bandit, 'hit', true);
  const hits = events.filter((e) => e.kind === 'hit' && e.actorUid === bandit.unitUid).map((e) => e.amount);
  const healed = events.filter((e) => e.kind === 'heal' && e.targetUid === bandit.unitUid).reduce((n, e) => n + e.amount, 0);
  assert.ok(hits.length && hits.every((n) => n > 0));
  const expect = hits.reduce((n, d) => n + Math.round(d * T.vampiric.lifestealFrac), 0);
  near(healed, expect, hits.length, 'lượng hút máu');
  assert.ok(L.saw('drain.trait_lifesteal'));
  // Đỡ hết thì không hút được gì
  const M = lab(['sand_bandit', 'rabbit'], { mapId: '03-sunken-dunes' });
  M.foes[0].hp = Math.round(M.foes[0].maxHp * 0.5);
  const parried = M.foeTurn(M.foes[0], 'parry', true).events;
  assert.equal(parried.filter((e) => e.kind === 'heal' && e.targetUid === M.foes[0].unitUid).length, 0);
});

// ================================================================ con đầu đàn tinh anh

test('con đầu đàn tinh anh: một tính chất tất định theo id đàn, không trùng tính chất sẵn có, không Phân Thân', () => {
  const elites = S.EXPEDITION_WILD_PACKS.filter((p) => p.elite && !p.championUnitIds);
  assert.ok(elites.length >= 14);
  const kinds = new Set();
  for (const p of elites) {
    const own = S.EXPEDITION_MONSTERS_BY_ID[p.monsterIds[0]].traits ?? [];
    assert.ok(p.eliteTrait && S.ELITE_TRAIT_POOL.includes(p.eliteTrait), p.wildId);
    assert.notEqual(p.eliteTrait, 'splitter');
    assert.ok(!own.includes(p.eliteTrait), `${p.wildId}: trùng tính chất sẵn có`);
    assert.equal(S.eliteTraitOf(p.wildId, p.monsterIds[0]), p.eliteTrait, 'tất định');
    kinds.add(p.eliteTrait);
    const s = S.createBattleSession({ battleId: 'e', battleSeed: 3, profile: profileOf(PARTY, 20), encounterKind: 'wild', targetId: p.wildId, mapId: p.mapId });
    const lead = s.combatants.find((c) => c.side === 'enemy');
    assert.deepEqual(lead.traits, [...own, p.eliteTrait], `${p.wildId}: con đầu đàn mang tính chất`);
    assert.deepEqual(S.wildPackTraits(p)[0], [...own, p.eliteTrait]);
    for (const c of s.combatants.filter((x) => x.side === 'enemy').slice(1)) assert.deepEqual(c.traits ?? [], S.EXPEDITION_MONSTERS_BY_ID[S.mechanicKeyOf(c.templateId)].traits ?? []);
  }
  assert.ok(kinds.size >= 5, `tính chất tinh anh đa dạng (${[...kinds]})`);
});

test('con đầu đàn tinh anh không mạnh hơn trước: chỉ số thấp hơn mức 1,25 cũ', () => {
  const p = S.EXPEDITION_WILD_PACKS.find((x) => x.elite && !x.championUnitIds && x.eliteTrait !== 'swift');
  const s = S.createBattleSession({ battleId: 'e', battleSeed: 3, profile: profileOf(PARTY, 20), encounterKind: 'wild', targetId: p.wildId, mapId: p.mapId });
  const lead = s.combatants.find((c) => c.side === 'enemy');
  const tier = Number(p.mapId.slice(0, 2));
  const old = S.makeMonsterTemplate(p.monsterIds[0], tier, { scale: 1.25 });
  const plain = S.makeMonsterTemplate(p.monsterIds[0], tier);
  const kHp = lead.maxHp / plain.maxHp;
  assert.ok(kHp < old.maxHp / plain.maxHp, `máu con đầu đàn: ×${kHp.toFixed(2)}`);
});

// ================================================================ tất định, phát lại, bất biến

/** Đánh trọn một trận bằng chính sách cố định. Trả về phiên cuối và nhật ký. */
function play(pack, seed) {
  const profile = profileOf(PARTY, 8 + Number(pack.mapId.slice(0, 2)) * 5);
  const session = S.createBattleSession({ battleId: `t_${pack.wildId}`, battleSeed: seed, profile, encounterKind: 'wild', targetId: pack.wildId, mapId: pack.mapId });
  const start = structuredClone(session);
  const rng = new S.Mulberry32(seed);
  const log = [];
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && log.length < 400) {
    const foes = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
    assert.ok(foes.length <= 5, `${pack.wildId}: quá 5 địch`);
    for (const c of foes) {
      if (c.isSummon) assert.equal(c.traits, undefined, `${pack.wildId}: con gọi ra không mang tính chất`);
      if (c.mech) assert.deepEqual(JSON.parse(JSON.stringify(c.mech)), c.mech, 'mech là JSON thuần');
    }
    const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
    let rec;
    if (actor.side === 'party') {
      const def = S.EXPEDITION_HEROES_BY_ID[actor.templateId];
      const visible = foes.filter((f) => !f.untargetable);
      const target = (visible.length ? visible : foes).sort((a, b) => a.hp - b.hp || a.unitUid.localeCompare(b.unitUid))[0];
      const skills = def.skillIds.filter((id) => actor.unlockedSkillIds.includes(id)).map((id) => S.EXPEDITION_SKILLS_BY_ID[id])
        .filter((sk) => sk.slotKind !== 'passive' && S.skillApCost(actor, sk) <= actor.ap && !(S.heroKitOf(actor.templateId)?.choices?.(session, actor, sk) ?? []).length);
      const skill = skills[skills.length - 1] ?? S.EXPEDITION_SKILLS_BY_ID[def.skillIds[0]];
      rec = { stepIndex: log.length, actorUid: actor.unitUid, kind: 'player_skill', skillId: skill.skillId, targetUid: target.unitUid, timedHitGrades: Array(8).fill('good') };
    } else {
      const move = S.getActiveEnemyMove(session);
      const defenseGrades = {};
      for (const uid of S.getEnemyIntentTargets(session)) {
        defenseGrades[uid] = move.hitBeatsMs.map((_, i) => (move.specialFrom !== undefined && i >= move.specialFrom ? 'counter' : ['parry', 'dodge', 'hit'][(i + log.length) % 3]));
      }
      rec = { stepIndex: log.length, actorUid: actor.unitUid, kind: 'enemy_turn', defenseGrades };
    }
    log.push(rec);
    S.executeTurnAction(session, rec, rng);
  }
  return { session, log, start, profile };
}

test('trận có tính chất: tất định, phát lại ở máy chủ ra cùng kết quả', () => {
  const packs = S.EXPEDITION_WILD_PACKS.filter((p) => S.wildPackTraits(p).some((t) => t.length));
  assert.ok(packs.length >= 40, `chỉ ${packs.length} đàn có tính chất`);
  const traitsMet = new Set();
  for (const [i, pack] of packs.filter((_, i) => i % 3 === 0).entries()) {
    const seed = 900 + i * 17;
    const a = play(pack, seed);
    const b = play(pack, seed);
    assert.equal(JSON.stringify(a.session.combatants), JSON.stringify(b.session.combatants), `${pack.wildId}: hai lần đánh phải giống hệt`);
    assert.ok(a.session.state === 'VICTORY' || a.session.state === 'DEFEAT', `${pack.wildId}: trận chưa xong`);
    const v = S.replayAndVerifyBattle({ battleId: a.start.battleId, battleSeed: seed, profile: a.profile, encounterKind: 'wild', targetId: pack.wildId, mapId: pack.mapId, actionLog: a.log, initialSession: a.start });
    assert.equal(v.finalSession.state, a.session.state, `${pack.wildId}: phát lại lệch`);
    for (const t of S.wildPackTraits(pack).flat()) traitsMet.add(t);
  }
  assert.ok(traitsMet.size >= 8, `mới thử ${[...traitsMet]}`);
});

test('luật tính chất tất định: không dùng Math.random hay Date.now', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  let root = __dirname;
  while (root !== path.dirname(root) && !fs.existsSync(path.join(root, 'shared/src/expedition'))) root = path.dirname(root);
  for (const f of ['monster-traits.ts', 'boss-mechanics-wild.ts', 'bestiary.ts']) {
    const code = fs.readFileSync(path.join(root, 'shared/src/expedition', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/Math\.random|Date\.now/.test(code), `${f}: phải tất định`);
  }
});
