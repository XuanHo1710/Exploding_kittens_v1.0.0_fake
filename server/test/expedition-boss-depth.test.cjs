/** Chiều sâu của Trùm, Gác Cổng, quái thường: đủ chiêu, đổi cách đánh theo pha, đọc cách chơi, chiêu cuối phá được. */
const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
const CALL = { sylvan_warden: 'syl_worldroot_call', boreal_chevalier: 'bor_polar_call', chronos_khepri: 'chr_zero_call', leviathan_sovereign: 'lev_deluge_call', vulcan_titan: 'vul_forge_call', nocturne_weaver: 'noc_last_call', astral_painter_seraphina: 'sera_dawn_call' };
const ULT = { sylvan_warden: 'syl_worldroot', boreal_chevalier: 'bor_polar_lance', chronos_khepri: 'chr_zero_hour', leviathan_sovereign: 'lev_deluge', vulcan_titan: 'vul_sun_forge', nocturne_weaver: 'noc_last_night', astral_painter_seraphina: 'sera_first_light' };

function profileOf(level) {
  const p = createStarterProfile('player_depth');
  for (const id of PARTY) p.heroes[id] = { ...(p.heroes[id] ?? { exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level };
  p.activeParty = [...PARTY];
  return p;
}
function battle(kind, targetId, mapId, seed, { hero = 60, foe = 1 } = {}) {
  const session = S.createBattleSession({ battleId: 'd', battleSeed: seed, profile: profileOf(26), encounterKind: kind, targetId, mapId });
  for (const u of session.combatants) {
    u.maxHp *= u.side === 'party' ? hero : foe;
    u.hp = u.maxHp;
    if (u.mech?.mark !== undefined) u.mech.mark = u.hp;
  }
  return session;
}
/** chạy hết trận, gọi `see(move, boss)` mỗi lần địch ra đòn */
function run(session, seed, defense, see, limit = 400) {
  const rng = new S.Mulberry32(seed);
  let n = 0;
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && n < limit) {
    const a = S.autoBattleAction(session, { stepIndex: n++, defense });
    if (a.kind === 'enemy_turn') see(S.getActiveEnemyMove(session), session.combatants.find((c) => c.unitUid === a.actorUid));
    S.executeTurnAction(session, a, rng);
  }
  return n;
}
const base = (id) => id.replace(/_finisher(_aoe)?$/, '');

test('mỗi Trùm có 9 tới 13 chiêu, ba pha (Seraphina bốn), pha sau thêm chiêu mới', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const all = new Map(b.phases.flatMap((p) => [...p.moves, ...(p.support ?? [])]).map((m) => [m.moveId, m]));
    const striking = [...all.values()].filter((m) => m.hitBeatsMs.length);
    // đợt 013: mỗi Trùm thêm một chiêu đặc trưng, nên trần là 13
    assert.ok(all.size >= 9 && all.size <= 13, `${b.bossId}: ${all.size} chiêu`);
    assert.ok(striking.length >= 8, `${b.bossId}: ${striking.length} chiêu đánh`);
    assert.equal(b.phases.length, b.bossId === 'astral_painter_seraphina' ? 4 : 3, b.bossId);
    const known = new Set();
    b.phases.forEach((p, i) => {
      const fresh = p.moves.filter((m) => !known.has(m.moveId));
      assert.ok(fresh.length >= 1, `${b.bossId} pha ${i + 1} không có chiêu mới`);
      p.moves.forEach((m) => known.add(m.moveId));
    });
    assert.ok(all.has(CALL[b.bossId]) && all.has(ULT[b.bossId]), `${b.bossId}: thiếu chiêu cuối riêng`);
    assert.equal(all.get(CALL[b.bossId]).hitBeatsMs.length, 0, 'phải có một lượt gồng để người chơi đọc');
  }
});

test('đánh thật: mỗi pha ra bộ đòn khác pha trước', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const perPhase = {};
    for (let seed = 1; seed <= 6; seed++) {
      run(battle('boss', b.bossId, b.mapId, seed * 31, { foe: 3 }), seed, (_u, i) => ['parry', 'dodge', 'hit'][(i + seed) % 3], (m, u) => { if (u.isBoss) (perPhase[u.phaseIndex] ??= new Set()).add(base(m.moveId)); });
    }
    for (let p = 2; p <= b.phases.length; p++) {
      assert.ok(perPhase[p], `${b.bossId}: không thấy pha ${p}`);
      const fresh = [...perPhase[p]].filter((id) => !perPhase[p - 1].has(id));
      assert.ok(fresh.length >= 2, `${b.bossId} pha ${p} chỉ thêm ${fresh}`);
    }
  }
});

test('chiêu cuối của cả bảy Trùm có xuất hiện, kể cả khi trận kéo dài tới lúc Trùm nổi giận', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const seen = new Set();
    for (let seed = 1; seed <= 8; seed++) run(battle('boss', b.bossId, b.mapId, seed * 17, { foe: 6 }), seed, (_u, i) => ['parry', 'dodge'][(i + seed) % 2], (m) => seen.add(base(m.moveId)));
    assert.ok(seen.has(CALL[b.bossId]), `${b.bossId}: không gọi chiêu cuối`);
    assert.ok(seen.has(ULT[b.bossId]) || (b.bossId === 'chronos_khepri' && seen.has('chr_zero_break')), `${b.bossId}: không tung chiêu cuối`);
  }
});

test('gồng chiêu cuối: cả đội có lượt để phá trước khi nó rơi xuống', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    let checked = 0;
    for (let seed = 1; seed <= 10 && checked < 2; seed++) {
      const session = battle('boss', b.bossId, b.mapId, seed * 13, { foe: 6 });
      const rng = new S.Mulberry32(seed);
      let between = -1;
      for (let n = 0; n < 400 && session.state !== 'VICTORY' && session.state !== 'DEFEAT'; n++) {
        const a = S.autoBattleAction(session, { stepIndex: n, defense: 'dodge' });
        if (a.kind === 'enemy_turn') {
          const id = base(S.getActiveEnemyMove(session).moveId);
          if (id === CALL[b.bossId]) between = 0;
          else if (id === ULT[b.bossId] && between >= 0) {
            assert.ok(between >= 2, `${b.bossId}: chỉ có ${between} lượt để phá`);
            checked++;
            between = -1;
          }
        } else if (between >= 0) between++;
        S.executeTurnAction(session, a, rng);
      }
    }
  }
});

test('Phá Thế lúc gồng thì chiêu cuối bị huỷ', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const session = battle('boss', b.bossId, b.mapId, 3);
    const boss = session.combatants.find((c) => c.isBoss);
    boss.phaseIndex = b.phases.length;
    boss.mech = { ...boss.mech, ult: 1 };
    const ctxEvents = [];
    boss.breakShieldActive = false;
    boss.maxBreak = 1;
    boss.staggerTurns = 0;
    session.state = 'PLAYER_MENU_SELECT';
    const hero = session.combatants.find((c) => c.templateId === 'gustave_blade');
    session.activeActorUid = hero.unitUid;
    for (let i = 0; i < 4 && boss.staggerTurns === 0; i++) {
      session.state = 'PLAYER_MENU_SELECT';
      session.activeActorUid = hero.unitUid;
      ctxEvents.push(...S.executeTurnAction(session, { stepIndex: 0, actorUid: hero.unitUid, kind: 'player_skill', skillId: S.EXPEDITION_HEROES_BY_ID.gustave_blade.skillIds[0], targetUid: boss.unitUid, timedHitGrades: ['perfect', 'perfect', 'perfect', 'perfect'] }, new S.Mulberry32(1)));
    }
    if (boss.staggerTurns > 0) assert.equal(Number(boss.mech.ult ?? 0), 0, b.bossId);
  }
});

test('Trùm đọc cách chơi: hay đỡ gặp nhiều đòn nhử hơn, hay né gặp nhiều đòn đuổi hơn', () => {
  const FEINT = /feint|mirage|anvil|delayed|petal|halt|needle|crescent/;
  let parryFeint = 0, dodgeFeint = 0, total = [0, 0];
  for (const b of S.EXPEDITION_BOSSES) {
    for (let seed = 1; seed <= 8; seed++) {
      for (const [k, how] of [[0, 'parry'], [1, 'dodge']]) {
        run(battle('boss', b.bossId, b.mapId, seed * 41, { foe: 4 }), seed, how, (m, u) => {
          if (!u.isBoss || !m.hitBeatsMs.length) return;
          total[k]++;
          if (FEINT.test(m.moveId)) { if (k === 0) parryFeint++; else dodgeFeint++; }
        });
      }
    }
  }
  assert.ok(parryFeint / total[0] > dodgeFeint / total[1] * 1.1, `đỡ ${(parryFeint / total[0]).toFixed(3)} né ${(dodgeFeint / total[1]).toFixed(3)}`);
});

test('thói quen hiện lên bảng thông tin', () => {
  const b = S.EXPEDITION_BOSSES[0];
  const session = battle('boss', b.bossId, b.mapId, 2);
  const boss = session.combatants.find((c) => c.isBoss);
  boss.mech = { ...boss.mech, 'hb:p': 8, 'hb:d': 0, 'hb:h': 1 };
  assert.ok(S.mechanicOf(boss).hud(session, boss).some((h) => /hay đỡ/.test(h.label ?? '')));
  boss.mech = { ...boss.mech, 'hb:p': 0, 'hb:d': 8, 'hb:h': 1 };
  assert.ok(S.mechanicOf(boss).hud(session, boss).some((h) => /hay né/.test(h.label ?? '')));
});

test('20 Gác Cổng mỗi con thêm đúng 2 chiêu, tên và nhịp không trùng', () => {
  const ids = new Set();
  const gates = new Set(Object.keys(S.GATE_EXTRA_MOVES));
  assert.equal(gates.size, 20);
  for (const id of gates) {
    const extra = S.monsterExtraMoves({ templateId: id });
    assert.equal(extra.length, 2, id);
    for (const m of extra) {
      assert.ok(!ids.has(m.moveId), m.moveId);
      ids.add(m.moveId);
      assert.ok(m.hitBeatsMs.length && m.telegraphVi.length <= 90);
    }
  }
});

test('17 quái thường mỗi con thêm 1 tới 2 chiêu', () => {
  const ids = new Set(S.EXPEDITION_WILD_PACKS.flatMap((p) => p.monsterIds));
  let n = 0;
  for (const id of ids) {
    const extra = S.monsterExtraMoves({ templateId: id });
    if (!extra.length) continue;
    n++;
    assert.ok(extra.length <= 2, id);
  }
  assert.ok(n >= 16, `mới có ${n} loài có chiêu thêm`);
});

test('bầy quái có chiêu chung, và đỡ trọn thì cả bầy chùn lại', () => {
  const packs = new Set();
  let calls = 0;
  for (const p of S.EXPEDITION_WILD_PACKS.filter((x) => x.monsterIds.length >= 2).slice(0, 40)) {
    for (let seed = 1; seed <= 4; seed++) {
      const session = S.createBattleSession({ battleId: 'p', battleSeed: seed * 7, profile: profileOf(10), encounterKind: 'wild', targetId: p.wildId, mapId: p.mapId });
      for (const u of session.combatants) { u.maxHp *= u.side === 'party' ? 60 : 6; u.hp = u.maxHp; }
      run(session, seed, 'parry', (m) => { if (m.moveId.startsWith('pack_')) { packs.add(m.moveId); calls++; assert.ok(m.mateUids?.length, 'chiêu chung phải có đồng bọn'); } }, 200);
    }
  }
  assert.ok(calls > 10 && packs.size >= 4, `${calls} lần, ${[...packs]}`);
});

test('phiên cũ (thiếu ô mới trong mech) vẫn đánh hết trận Trùm', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const session = battle('boss', b.bossId, b.mapId, 9, { hero: 1 });
    for (const u of session.combatants) {
      delete u.assaultOpen;
      if (u.side === 'enemy' && u.mech) for (const k of Object.keys(u.mech)) if (/^(n|q|last|ult|u:|hb:|o:)/.test(k)) delete u.mech[k];
    }
    const n = run(session, 9, (_u, i) => (i % 2 ? 'parry' : 'dodge'), () => {});
    assert.ok(['VICTORY', 'DEFEAT'].includes(session.state), `${b.bossId} treo ${n}`);
  }
});

test('Boreal pha 2: ngựa còn sống thì có Vó Bão Tuyết, hạ ngựa thì chiêu đó mất', () => {
  const b = S.EXPEDITION_BOSSES_BY_ID.boreal_chevalier;
  const toPhase2 = () => {
    const session = battle('boss', b.bossId, b.mapId, 5, { foe: 4 });
    const boss = session.combatants.find((c) => c.isBoss);
    const hero = session.combatants.find((c) => c.templateId === 'gustave_blade');
    boss.maxBreak = 1e6;
    boss.hp = Math.floor(boss.maxHp * b.phases[1].hpThresholdRatio);
    const strike = (target) => {
      session.state = 'PLAYER_MENU_SELECT';
      session.activeActorUid = hero.unitUid;
      session.enemyIntent = null;
      S.executeTurnAction(session, { stepIndex: 0, actorUid: hero.unitUid, kind: 'player_skill', skillId: S.EXPEDITION_HEROES_BY_ID.gustave_blade.skillIds[0], targetUid: target.unitUid, timedHitGrades: ['good', 'good', 'good', 'good'] }, new S.Mulberry32(2));
    };
    strike(boss);
    assert.equal(boss.phaseIndex, 2);
    return { session, boss, strike, steed: session.combatants.find((c) => c.alive && S.mechanicKeyOf(c.templateId) === 'boreal_steed') };
  };
  const a = toPhase2();
  assert.ok(a.steed, 'vào pha 2 phải có Ngựa Băng');
  assert.equal(S.planEnemyIntent(a.session, a.boss).move.moveId, 'bor_blizzard_charge');
  const c = toPhase2();
  c.steed.hp = 1;
  c.strike(c.steed);
  assert.ok(!c.steed.alive);
  for (let turn = 0; turn < 20; turn++) {
    c.session.bossMoveCursor = turn;
    assert.notEqual(S.planEnemyIntent(c.session, c.boss).move.moveId, 'bor_blizzard_charge');
  }
});
