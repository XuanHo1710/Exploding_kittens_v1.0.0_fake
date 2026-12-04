/**
 * Luật riêng của Đại Trùm, Gác Cổng và quái thường:
 * luật chính, cách hoá giải, tất định, không treo trận, không con nào giống con nào.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

const STEP_LIMIT = 400; // server từ chối nhật ký dài hơn
const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
/** người có đòn thường đúng hệ */
const CASTER = { Verdant: 'gustave_blade', Solar: 'celine_prism', Pyre: 'bastian_aegis', Frost: 'lyra_frostbow', Tide: 'nereus_tide', Astral: 'corvus_night' };

function profileOf(party, level) {
  const p = createStarterProfile('player_boss_mech');
  for (const id of party) {
    p.heroes[id] = { ...(p.heroes[id] ?? { heroId: id, exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level };
  }
  p.activeParty = [...party];
  return p;
}

/** Trận dựng sẵn để thử luật: Anh Hùng rất trâu, địch rất trâu. */
function lab(kind, targetId, mapId, { party = PARTY, seed = 20261 } = {}) {
  const session = S.createBattleSession({ battleId: 'lab', battleSeed: seed, profile: profileOf(party, 30), encounterKind: kind, targetId, mapId });
  for (const c of session.combatants) {
    c.maxHp = c.side === 'party' ? 1e7 : 1e6;
    c.hp = c.maxHp;
    c.maxBreak = c.side === 'enemy' ? 1e6 : c.maxBreak;
  }
  const foe = session.combatants.find((c) => c.isBoss) ?? session.combatants.find((c) => c.side === 'enemy' && !c.isMinion) ?? session.combatants.find((c) => c.side === 'enemy');
  if (foe.mech?.mark !== undefined) foe.mech.mark = foe.hp;
  const rng = new S.Mulberry32(seed);
  const all = [];
  const L = {
    session, foe, rng, events: all,
    hero: (id) => session.combatants.find((c) => c.templateId === id && c.side === 'party'),
    foes: (key) => session.combatants.filter((c) => c.side === 'enemy' && c.alive && S.mechanicKeyOf(c.templateId) === key),
    /** lượt của địch; `how`: 'hit' | 'parry' | 'dodge' | hàm (uid, beat) => điểm. Nhát Tuyệt Kỹ dùng `special`. */
    foeTurn(unit = foe, how = 'hit', special = how === 'hit' ? 'hit' : 'counter') {
      session.state = 'ENEMY_TELEGRAPH';
      session.activeActorUid = unit.unitUid;
      session.enemyIntent = S.planEnemyIntent(session, unit);
      const move = S.getActiveEnemyMove(session);
      const defenseGrades = {};
      for (const uid of S.getEnemyIntentTargets(session)) {
        defenseGrades[uid] = move.hitBeatsMs.map((_, i) => (move.specialFrom !== undefined && i >= move.specialFrom ? special : typeof how === 'function' ? how(uid, i) : how));
      }
      const targets = S.getEnemyIntentTargets(session);
      const events = S.executeTurnAction(session, { stepIndex: 0, actorUid: unit.unitUid, kind: 'enemy_turn', defenseGrades }, rng);
      all.push(...events);
      return { move, events, targets };
    },
    /** một Anh Hùng đánh thường vào mục tiêu */
    cast(heroId, target = foe, grade = 'perfect') {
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
    /** hạ ngay một con địch bằng đòn thường */
    kill(unit, heroId = 'gustave_blade') {
      unit.hp = 1;
      unit.shieldHp = 0;
      for (let i = 0; i < 4 && unit.alive; i++) L.cast(heroId, unit);
      assert.ok(!unit.alive, `${unit.nameVi} phải bị hạ`);
    },
    toPhase(n) {
      const phases = S.EXPEDITION_BOSSES_BY_ID[foe.templateId].phases;
      foe.hp = Math.floor(foe.maxHp * phases[n - 1].hpThresholdRatio);
      L.cast('gustave_blade', foe);
      assert.equal(foe.phaseIndex, n, `${foe.nameVi} phải sang pha ${n}`);
      foe.hp = Math.max(foe.hp, Math.round(foe.maxHp * 0.2));
    },
    saw: (fxKey) => all.some((e) => e.fxKey === fxKey),
  };
  return L;
}
const num = (u, k) => Number(u.mech?.[k] ?? 0);
const bossLab = (id, opt) => lab('boss', id, S.EXPEDITION_BOSSES_BY_ID[id].mapId, opt);

// ================================================================ từng Đại Trùm

test('Sylvan Warden: mầm nở thì hồi máu, diệt mầm thì mất thế, Bão Gai không mầm thì kiệt nhựa', () => {
  const a = bossLab('sylvan_warden');
  a.foeTurn();
  const [sprout] = a.foes('sylvan_sprout');
  assert.ok(sprout && sprout.isSummon, 'lượt đầu gieo một mầm');
  a.foe.hp = Math.round(a.foe.maxHp * 0.8);
  const before = a.foe.hp;
  a.foeTurn(sprout);
  a.foeTurn(sprout);
  assert.ok(!sprout.alive && a.foe.hp > before, 'mầm sống đủ hai lượt thì nở và Trùm hồi máu');

  const b = bossLab('sylvan_warden');
  b.foeTurn();
  const s2 = b.foes('sylvan_sprout')[0];
  const gauge = b.foe.breakGauge;
  b.kill(s2, 'bastian_aegis');
  assert.ok(b.foe.breakGauge > gauge && b.saw('cut.sylvan_root'), 'diệt mầm làm Trùm mất thế');

  b.toPhase(2);
  assert.equal(b.foes('sylvan_sprout').length, 2, 'pha 2 mọc hai mầm');
  for (const s of b.foes('sylvan_sprout')) b.kill(s, 'bastian_aegis');
  for (let i = 0; i < 8 && !num(b.foe, 'gather'); i++) { for (const s of b.foes('sylvan_sprout')) b.kill(s, 'bastian_aegis'); b.foeTurn(); }
  assert.ok(num(b.foe, 'gather'), 'Trùm gom gió');
  for (const s of b.foes('sylvan_sprout')) b.kill(s, 'bastian_aegis');
  const storm = b.foeTurn();
  assert.equal(storm.move.moveId, 'syl_thorn_tempest');
  assert.ok(num(b.foe, 'dry') > 0 && b.saw('open.sylvan_dry'), 'không còn mầm thì kiệt nhựa');
});

test('Boreal Chevalier: đỡ đủ nhịp vỡ giáp, pha 2 xuống ngựa, hạ ngựa thì ngã, để ngựa sống thì lên ngựa lại', () => {
  const a = bossLab('boreal_chevalier');
  assert.equal(num(a.foe, 'plates'), 3);
  assert.equal(a.foe.breakShieldActive, true);
  a.foeTurn(a.foe, 'parry');
  assert.equal(num(a.foe, 'plates'), 2, 'ba nhịp đỡ làm vỡ một mảnh');
  a.foeTurn(a.foe, 'hit');
  assert.equal(num(a.foe, 'plates'), 2, 'bị trúng thì không vỡ thêm');
  for (let i = 0; i < 9 && num(a.foe, 'plates'); i++) a.cast('bastian_aegis');
  assert.equal(num(a.foe, 'plates'), 0, 'chiêu Hỏa cũng làm vỡ giáp');
  assert.equal(a.foe.breakShieldActive, false, 'hết giáp thì hết khiên Phá Thế');

  a.toPhase(2);
  const steed = a.foes('boreal_steed')[0];
  assert.ok(num(a.foe, 'foot') && steed, 'xuống ngựa, ngựa ra sân');
  const duelist = num(a.foe, 'foot') && a.foe.mech.duel;
  // vừa xuống ngựa: cả người lẫn ngựa cùng lao vào cả đội một lần
  const charge = a.foeTurn(a.foe, 'hit');
  assert.equal(charge.move.moveId, 'bor_blizzard_charge');
  assert.equal(charge.targets.length, 4);
  a.foe.mech.duel = duelist;
  const t = a.foeTurn(a.foe, 'parry');
  assert.deepEqual(t.targets, [duelist], 'chỉ đánh người bị thách đấu');
  assert.ok(num(a.foe, 'open') && a.saw('open.boreal_duel'), 'người bị thách đỡ trọn thì thắng keo đấu');
  const gauge = a.foe.breakGauge;
  a.kill(steed);
  assert.ok(a.foe.breakGauge > gauge && a.saw('open.boreal_steed'), 'hạ ngựa thì Trùm ngã');

  const b = bossLab('boreal_chevalier');
  b.toPhase(2);
  const horse = b.foes('boreal_steed')[0];
  b.foeTurn(horse);
  assert.equal(num(b.foe, 'foot'), 1, 'mới một lượt thì chưa lên ngựa');
  b.foeTurn(horse);
  assert.equal(num(b.foe, 'foot'), 0, 'ngựa sống đủ hai lượt thì Kỵ Sĩ lên ngựa');
  assert.ok(num(b.foe, 'plates') > 0 && !horse.alive && b.session.state !== 'VICTORY');
});

test('Chronos Khepri: đồng hồ lật thì lấy lại máu, đảo lượt, đảo nhịp; làm kẹt cát thì gãy nhịp', () => {
  const a = bossLab('chronos_khepri');
  const first = S.planEnemyIntent(a.session, a.foe).move;
  a.foeTurn();
  a.cast('gustave_blade');
  a.foe.hp = Math.round(a.foe.maxHp * 0.9);
  const heroes = a.session.combatants.filter((c) => c.side === 'party');
  heroes.forEach((h, i) => { h.actionValue = 100 * (i + 1); });
  const lo = a.foe.hp;
  a.foeTurn();
  assert.ok(a.saw('shift.khepri_flip') && a.foe.hp > lo, 'hết cát thì lật, hồi máu');
  assert.ok(heroes[0].actionValue > heroes[3].actionValue, 'thứ tự lượt đảo ngược');
  assert.equal(num(a.foe, 'dir'), 1);
  const gaps = (b) => b.slice(1).map((x, i) => x - b[i]);
  const later = [];
  for (let i = 0; i < 2; i++) later.push(S.planEnemyIntent(a.session, a.foe).move), a.foeTurn();
  const same = later.find((m) => m.moveId.startsWith(first.moveId.replace(/_finisher.*/, '')));
  assert.ok(same, 'đòn đầu quay lại sau khi lật');
  const n = first.specialFrom ?? first.hitBeatsMs.length;
  assert.deepEqual(gaps(same.hitBeatsMs.slice(0, n)), gaps(first.hitBeatsMs.slice(0, n)).reverse(), 'nhịp đòn đảo');

  const b = bossLab('chronos_khepri');
  for (const h of b.session.combatants) if (h.side === 'party') h.ap = 2;
  b.foeTurn(b.foe, 'parry');
  b.cast('lyra_frostbow');
  b.foe.hp = Math.round(b.foe.maxHp * 0.9);
  const hp = b.foe.hp;
  const ap = b.hero('celine_prism').ap;
  b.foeTurn(b.foe, 'parry');
  assert.ok(b.saw('cut.khepri_jam') && b.saw('open.khepri_stuck') && !b.saw('shift.khepri_flip'), 'kẹt cát thì không lật');
  assert.ok(b.foe.hp <= hp, 'không hồi máu');
  assert.ok(b.hero('celine_prism').ap > ap, 'cả đội được AP');
  assert.ok(num(b.foe, 'stuck'), 'Trùm hở sườn');
});

test('Leviathan Sovereign: nước dâng và rút, lặn thì không chọn được, diệt Xúc Tu kéo lên cạn, nuốt thì đánh từ trong bụng', () => {
  const a = bossLab('leviathan_sovereign');
  const w = num(a.foe, 'water');
  a.foeTurn();
  assert.equal(num(a.foe, 'water'), w + 1, 'nước dâng mỗi lượt');
  assert.equal(a.session.arena.water, w + 1);
  a.cast('gustave_blade');
  assert.equal(num(a.foe, 'water'), w, 'chiêu Mộc làm nước rút');

  a.toPhase(2);
  const dive = a.foeTurn();
  assert.equal(dive.move.moveId, 'lev_dive');
  assert.equal(a.foe.untargetable, true, 'lặn thì không chọn được');
  const arms = a.foes('leviathan_arm');
  assert.equal(arms.length, 2);
  const hp = a.foe.hp;
  a.cast('lyra_frostbow', a.foe);
  assert.equal(a.foe.hp, hp, 'đòn đơn chuyển sang Xúc Tu');
  for (const arm of arms) if (arm.alive) a.kill(arm);
  assert.ok(!a.foe.untargetable && num(a.foe, 'beached') && a.saw('open.leviathan_beached'), 'diệt hết Xúc Tu thì mắc cạn');

  const b = bossLab('leviathan_sovereign');
  b.toPhase(2);
  b.foeTurn();
  for (let i = 0; i < 4 && b.foe.untargetable; i++) b.foeTurn();
  assert.equal(b.foe.untargetable, false, 'không diệt Xúc Tu thì nó tự trồi lên, không lặn mãi');

  const c = bossLab('leviathan_sovereign');
  c.toPhase(2);
  c.toPhase(3);
  const bite = c.foeTurn();
  assert.equal(bite.move.moveId, 'lev_swallow');
  const prey = c.session.combatants.find((u) => u.unitUid === c.foe.mech.belly);
  assert.ok(prey && bite.targets.includes(prey.unitUid), 'trúng đòn thì bị nuốt');
  assert.ok(!c.foeTurn().targets.includes(prey.unitUid), 'đang trong bụng thì không bị đòn khác nhắm');
  c.foe.maxHp = 1e4;
  c.foe.hp = 3000;
  for (let i = 0; i < 12 && c.foe.mech.belly; i++) { c.foe.hp = 3000; c.cast(prey.templateId); }
  assert.ok(c.saw('open.leviathan_spit') && !c.foe.mech.belly, 'đánh đủ từ trong bụng thì bị khạc ra');

  const d = bossLab('leviathan_sovereign');
  d.toPhase(2);
  d.toPhase(3);
  d.foeTurn(d.foe, 'dodge');
  assert.ok(d.saw('cut.leviathan_bite') && !d.foe.mech.belly, 'né được thì táp hụt');
});

test('Vulcan Titan: phá từng bộ phận, nhiệt lò đầy thì nổ rồi nguội, chiêu Thủy hạ nhiệt', () => {
  const a = bossLab('vulcan_titan', { party: ['gustave_blade', 'celine_prism', 'bastian_aegis', 'nereus_tide'] });
  const hammer = S.planEnemyIntent(a.session, a.foe).move;
  for (let i = 0; i < 6 && num(a.foe, 'part_arm') > 0; i++) a.cast('gustave_blade');
  assert.equal(num(a.foe, 'part_arm'), 0, 'đánh liên tục thì vỡ Tay Búa');
  assert.ok(a.saw('open.vulcan_part'));
  const weak = S.planEnemyIntent(a.session, a.foe).move;
  assert.ok(weak.hitBeatsMs.length < hammer.hitBeatsMs.length && weak.powerMult < hammer.powerMult, 'vỡ Tay Búa thì búa yếu, bớt nhịp');
  const heat = num(a.foe, 'heat');
  a.cast('nereus_tide');
  assert.ok(num(a.foe, 'heat') < heat, 'chiêu Thủy hạ nhiệt');
  a.foe.mech.heat = 100;
  const boom = a.foeTurn();
  assert.equal(boom.move.moveId, 'vul_overheat');
  assert.ok(num(a.foe, 'heat') < 60 && num(a.foe, 'cool') > 0 && a.saw('open.vulcan_cool'), 'nổ lò xong thì nguội, chịu đau hơn');

  const b = bossLab('vulcan_titan');
  b.foeTurn(b.foe, 'parry');
  assert.equal(b.foe.mech.exposed, 'plate', 'đỡ trọn một đòn thì lộ Giáp Ngực');
  for (let i = 0; i < 6 && num(b.foe, 'part_plate') > 0; i++) b.cast('gustave_blade');
  assert.equal(b.foe.breakShieldActive, false, 'vỡ Giáp Ngực thì hết giáp');
});

test('Nocturne Weaver: tơ chia đau, cắt tơ, tìm bóng cầm tơ, giật ngược tơ máu', () => {
  const a = bossLab('nocturne_weaver');
  a.foeTurn();
  const [la, lb] = [a.foe.mech.linkA, a.foe.mech.linkB];
  assert.ok(la && lb && la !== lb, 'nối hai người');
  for (let i = 0; i < 4 && !a.saw('hurt.nocturne_share'); i++) a.foeTurn();
  assert.ok(a.saw('hurt.nocturne_share'), 'người này đau thì người kia đau lây');
  a.cast('celine_prism');
  assert.ok(!a.foe.mech.linkA && a.saw('cut.nocturne_thread'), 'chiêu Quang cắt tơ');

  a.toPhase(2);
  const shades = a.foes('weaver_shade');
  assert.equal(shades.length, 2);
  const holder = shades.find((s) => s.unitUid === a.foe.mech.holder);
  const fake = shades.find((s) => s !== holder);
  for (let i = 0; i < 4 && !num(a.foe, 'reveal'); i++) a.foeTurn(a.foe, 'parry');
  assert.ok(num(a.foe, 'reveal') && a.saw('cut.nocturne_reveal'), 'đỡ nhịp cuối thì lộ bóng cầm tơ');
  a.kill(holder);
  assert.ok(!fake.alive && num(a.foe, 'open') && a.saw('open.nocturne_bare'), 'hạ đúng bóng thì Trùm lộ mặt');

  const b = bossLab('nocturne_weaver');
  b.toPhase(2);
  const wrong = b.foes('weaver_shade').find((s) => s.unitUid !== b.foe.mech.holder);
  b.kill(wrong);
  assert.ok(b.saw('warn.nocturne_wrong'), 'hạ sai bóng thì cả đội yếu đi');

  b.toPhase(3);
  b.foeTurn();
  const tied = b.session.combatants.find((u) => u.unitUid === b.foe.mech.blood);
  assert.ok(tied, 'pha 3 buộc tơ máu');
  for (let i = 0; i < 4 && b.foe.mech.blood; i++) b.foeTurn(b.foe, 'parry');
  assert.ok(b.saw('open.nocturne_blood'), 'người bị buộc đỡ trọn thì giật ngược tơ');
});

test('Seraphina: gom tiếng nói, mượn luật cũ, cực quang đổi hệ, đỡ trọn Khúc Tiễn Đưa thì lật ngược', () => {
  const a = bossLab('astral_painter_seraphina', { party: ['gustave_blade', 'celine_prism', 'bastian_aegis', 'nereus_tide'] });
  const v0 = num(a.foe, 'voices');
  a.foeTurn();
  assert.ok(num(a.foe, 'voices') > v0, 'trúng đòn thì mất một tiếng nói');
  const v1 = num(a.foe, 'voices');
  a.cast('celine_prism');
  assert.equal(num(a.foe, 'voices'), v1 - 1, 'chiêu Quang trả tự do một tiếng nói');
  a.foe.mech.voices = 4;
  const b1 = a.foeTurn();
  assert.equal(b1.move.moveId, 'sera_borrow');
  const echo = a.foes('sera_echo')[0];
  assert.ok(echo, 'mượn Giọng Rừng thì có Tiếng Vọng');
  const gauge = a.foe.breakGauge;
  a.kill(echo);
  assert.ok(a.foe.breakGauge > gauge, 'hạ Tiếng Vọng thì nàng mất thế');
  a.foe.mech.voices = 4;
  a.foeTurn();
  assert.equal(num(a.foe, 'plates'), 2, 'lần hai mượn Giọng Băng');
  a.foeTurn(a.foe, 'parry');
  assert.ok(num(a.foe, 'plates') < 2, 'đỡ nhịp thì vỡ băng');

  a.toPhase(2);
  const el = a.foe.element;
  a.foeTurn();
  assert.notEqual(a.foe.element, el, 'pha 2 đổi hệ mỗi lượt');
  a.foe.mech.voices = 3;
  a.foe.weakness = 'Tide';
  a.cast('nereus_tide');
  assert.equal(num(a.foe, 'voices'), 2, 'đánh đúng hệ thì trả tự do một tiếng nói');

  a.toPhase(3);
  for (let i = 0; i < 6 && !num(a.foe, 'breath'); i++) a.foeTurn();
  a.foe.mech.voices = 5;
  const gus = a.hero('gustave_blade');
  gus.alive = false;
  gus.hp = 0;
  const cel = a.hero('celine_prism');
  cel.hp = Math.round(cel.maxHp * 0.2);
  const song = a.foeTurn(a.foe, 'parry');
  assert.equal(song.move.moveId, 'sera_final_symphony');
  assert.equal(song.move.hitBeatsMs.length, 5);
  assert.ok(a.saw('open.seraphina_release') && num(a.foe, 'voices') === 0, 'mọi tiếng nói ra đi');
  assert.ok(cel.hp > cel.maxHp * 0.2, 'cả đội hồi máu');
  assert.ok(gus.alive && gus.hp > 0, 'người ngã trở về');
});

test('Seraphina không còn lời nào về hoạ sĩ', () => {
  const text = JSON.stringify([S.EXPEDITION_BOSSES_BY_ID.astral_painter_seraphina, S.ENCOUNTER_MECHANICS.astral_painter_seraphina.descVi, S.ENCOUNTER_MECHANICS.astral_painter_seraphina.counterVi]).toLowerCase().replaceAll('astral_painter_seraphina', '');
  for (const bad of ['hoạ sĩ', 'họa sĩ', 'painter', 'nét vẽ', 'bức tranh', 'canvas', 'xóa tên']) assert.ok(!text.includes(bad), `còn chữ "${bad}"`);
  assert.equal(S.EXPEDITION_BOSSES_BY_ID.astral_painter_seraphina.titleVi, 'Người Giữ Cực Quang');
});

// ================================================================ vài Gác Cổng và quái tiêu biểu

function gateLab(archetype, opt) {
  const g = S.EXPEDITION_GATEKEEPERS.find((x) => x.archetype === archetype);
  const l = lab('gatekeeper', g.gkId, g.mapId, opt);
  l.foe = undefined;
  const lead = l.session.combatants.find((c) => c.side === 'enemy' && S.mechanicKeyOf(c.templateId) === archetype);
  assert.ok(lead, archetype);
  return { ...l, lead };
}

test('Gác Cổng: luật nhỏ và cách hoá giải', () => {
  const moss = gateLab('moss_sentinel');
  const mate = moss.session.combatants.find((c) => c.side === 'enemy' && c !== moss.lead);
  if (mate) {
    moss.foeTurn(moss.lead);
    assert.ok(num(moss.lead, 'moss') > 0, 'còn lính thì mọc rêu');
    moss.cast('bastian_aegis', moss.lead);
    assert.equal(num(moss.lead, 'moss'), 0, 'chiêu Hỏa đốt rêu');
  }
  const stag = gateLab('meadow_stag');
  stag.foeTurn(stag.lead, 'hit');
  assert.equal(num(stag.lead, 'mom'), 1);
  stag.foeTurn(stag.lead, 'parry');
  assert.equal(num(stag.lead, 'mom'), 0, 'đỡ trọn thì mất đà');

  const golem = gateLab('frost_golem');
  for (let i = 0; i < 4; i++) golem.cast('gustave_blade', golem.lead);
  assert.equal(S.planEnemyIntent(golem.session, golem.lead).move.moveId, 'frost_golem_burst');
  golem.cast('bastian_aegis', golem.lead);
  assert.notEqual(S.planEnemyIntent(golem.session, golem.lead).move.moveId, 'frost_golem_burst', 'chiêu Hỏa làm tan lõi lạnh');

  const drake = gateLab('cinder_drake');
  for (let i = 0; i < 4 && !num(drake.lead, 'air'); i++) drake.foeTurn(drake.lead);
  assert.ok(num(drake.lead, 'air'));
  drake.foeTurn(drake.lead, 'parry');
  assert.ok(!num(drake.lead, 'air') && drake.saw('open.drake_crash'), 'đỡ cú bổ nhào thì nó rơi');

  const ex = gateLab('forge_executioner');
  for (let i = 0; i < 6 && !ex.lead.mech?.doom; i++) ex.foeTurn(ex.lead);
  const doomed = ex.session.combatants.find((c) => c.unitUid === ex.lead.mech.doom);
  doomed.hp = doomed.maxHp * 0.3;
  assert.equal(S.planEnemyIntent(ex.session, ex.lead).move.moveId, 'forge_executioner_execute');
  doomed.hp = doomed.maxHp;
  assert.equal(S.planEnemyIntent(ex.session, ex.lead).move.moveId, 'forge_executioner_stumble', 'hồi máu thì án không thành');

  const kr = gateLab('kraken_spawn');
  for (const h of kr.session.combatants) if (h.side === 'party') h.ap = 5;
  kr.foeTurn(kr.lead, 'hit');
  assert.ok(num(kr.lead, 'loot') > 0, 'trúng đòn thì mất AP');
  const right = gateLab('aurora_archon_right');
  assert.equal(right.lead.weakness, 'Solar');
  right.cast('celine_prism', right.lead);
  right.cast('celine_prism', right.lead);
  assert.ok(right.saw('open.archon_hue'), 'đánh đúng điểm yếu hai lần thì bẻ phổ');
});

function wildLab(monsterId) {
  const w = S.EXPEDITION_WILD_PACKS.find((x) => x.monsterIds.includes(monsterId));
  if (!w) return undefined;
  const l = lab('wild', w.wildId, w.mapId);
  const u = l.session.combatants.find((c) => c.side === 'enemy' && S.mechanicKeyOf(c.templateId) === monsterId);
  return u ? { ...l, u } : undefined;
}

test('Quái thường: thói quen riêng', () => {
  const slime = wildLab('verdant_slime');
  slime.u.hp = Math.round(slime.u.maxHp * 0.3);
  const n = slime.session.combatants.length;
  slime.cast('gustave_blade', slime.u);
  assert.equal(slime.session.combatants.length, n + 1, 'Slime tách đôi');
  assert.ok(slime.session.combatants.at(-1).isSummon);

  const rabbit = wildLab('rabbit');
  if (rabbit) {
    rabbit.u.hp = Math.round(rabbit.u.maxHp * 0.2);
    rabbit.foeTurn(rabbit.u);
    assert.ok(!rabbit.u.alive && rabbit.saw('flee.rabbit'), 'thỏ yếu máu thì bỏ chạy');
  }
  const boar = wildLab('wild_boar');
  for (let i = 0; i < 4 && !num(boar.u, 'paw'); i++) boar.foeTurn(boar.u);
  boar.foeTurn(boar.u, 'parry');
  assert.ok(boar.saw('open.boar_dizzy'), 'đỡ cú húc thì lợn choáng váng');
  const imp = wildLab('ember_imp');
  imp.kill(imp.u);
  assert.ok(imp.saw('boom.imp_burst'), 'quỷ lửa nổ khi chết');
  const moth = wildLab('prism_moth');
  const el = moth.u.element;
  moth.foeTurn(moth.u);
  assert.notEqual(moth.u.element, el, 'bướm đổi hệ');
});

// ================================================================ mọi trận: kết thúc, phát lại, thuần

function encounters() {
  const out = [];
  for (const b of S.EXPEDITION_BOSSES) out.push({ kind: 'boss', id: b.bossId, mapId: b.mapId });
  for (const g of S.EXPEDITION_GATEKEEPERS) out.push({ kind: 'gatekeeper', id: g.gkId, mapId: g.mapId });
  for (const w of S.EXPEDITION_WILD_PACKS) out.push({ kind: 'wild', id: w.wildId, mapId: w.mapId });
  return out;
}

const mechState = (s) => JSON.stringify([s.arena, s.combatants.map((c) => [c.unitUid, c.hp, c.mech, c.statuses, c.actionValue, c.element, c.weakness, c.untargetable, c.breakGauge])]);

/** Đánh trọn một trận bằng chính sách đơn giản, kiểm mọi điều bất biến ở từng bước. */
function play(enc, { policy, level, seed, seen }) {
  const party = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
  const profile = () => profileOf(party, level);
  const session = S.createBattleSession({ battleId: `m_${enc.id}`, battleSeed: seed, profile: profile(), encounterKind: enc.kind, targetId: enc.id, mapId: enc.mapId });
  const rng = new S.Mulberry32(seed);
  const log = [];
  const where = `${enc.id} (${policy})`;
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && log.length < STEP_LIMIT) {
    const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
    const foes = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
    assert.ok(foes.length <= 5, `${where}: quá 5 địch còn sống`);
    for (const c of foes) {
      if (c.mech) assert.deepEqual(JSON.parse(JSON.stringify(c.mech)), c.mech, `${where}: mech phải là JSON thuần`);
      const before = mechState(session);
      const m = S.mechanicOf(c);
      const hud = m?.hud?.(session, c) ?? [];
      assert.equal(mechState(session), before, `${where}: hud() không được sửa trạng thái`);
      for (const h of hud) assert.ok(h.nameVi && h.color && h.kind && !/undefined|NaN/.test(JSON.stringify(h)), `${where}: HUD hỏng ${JSON.stringify(h)}`);
    }
    let rec;
    if (actor.side === 'party') {
      const def = S.EXPEDITION_HEROES_BY_ID[actor.templateId];
      const ids = [def.skillIds[3], def.skillIds[2], def.skillIds[1], def.skillIds[0]];
      const options = ids.flatMap((id) => {
        const skill = S.EXPEDITION_SKILLS_BY_ID[id];
        if (actor.unlockedSkillIds && !actor.unlockedSkillIds.includes(id)) return [];
        const ch = (S.heroKitOf(actor.templateId)?.choices?.(session, actor, skill) ?? []).filter((c) => !c.disabled);
        return (ch.length ? ch.map((c) => c.id) : [undefined]).filter((c) => S.skillApCost(actor, skill, c) <= actor.ap).map((choice) => ({ skill, choice }));
      });
      const o = options[0];
      const visible = foes.filter((f) => !f.untargetable);
      const target = (visible.length ? visible : foes).sort((a, b) => a.hp - b.hp)[0];
      const g = policy === 'parry' ? 'perfect' : 'good';
      rec = { stepIndex: log.length, actorUid: actor.unitUid, kind: 'player_skill', skillId: o.skill.skillId, choice: o.choice, targetUid: target.unitUid, timedHitGrades: Array(8).fill(g) };
    } else {
      const before = mechState(session);
      const plans = [0, 1, 2].map(() => JSON.stringify(S.planEnemyIntent(session, actor)));
      assert.equal(plans[0], plans[1], `${where}: planMove phải ra cùng kết quả`);
      assert.equal(plans[1], plans[2]);
      assert.equal(plans[0], JSON.stringify(session.enemyIntent), `${where}: ý định phải khớp khi lập lại`);
      assert.equal(mechState(session), before, `${where}: planMove không được sửa trạng thái`);
      const move = S.getActiveEnemyMove(session);
      seen.set(`${S.mechanicKeyOf(actor.templateId)}|${move.moveId}`, move);
      const defenseGrades = {};
      for (const uid of S.getEnemyIntentTargets(session)) {
        defenseGrades[uid] = move.hitBeatsMs.map((_, i) => {
          const special = move.specialFrom !== undefined && i >= move.specialFrom;
          if (policy === 'none') return 'hit';
          if (policy === 'parry') return special ? 'counter' : 'parry';
          return special ? (i % 2 ? 'counter' : 'hit') : ['dodge', 'parry', 'hit'][(i + log.length) % 3];
        });
      }
      rec = { stepIndex: log.length, actorUid: actor.unitUid, kind: 'enemy_turn', defenseGrades };
    }
    log.push(rec);
    for (const e of S.executeTurnAction(session, rec, rng)) {
      assert.ok(e.amount === undefined || Number.isFinite(e.amount), `${where}: ${e.kind} amount hỏng`);
    }
    for (const c of session.combatants) assert.ok(Number.isFinite(c.hp) && Number.isFinite(c.actionValue), `${where}: ${c.nameVi} hỏng số`);
  }
  assert.ok(session.state === 'VICTORY' || session.state === 'DEFEAT', `${where}: trận chưa xong sau ${log.length} bước`);
  const verified = S.replayAndVerifyBattle({ battleId: `m_${enc.id}`, battleSeed: seed, profile: profile(), encounterKind: enc.kind, targetId: enc.id, mapId: enc.mapId, actions: log, actionLog: log });
  assert.equal(String(verified.outcome ?? verified.session?.state).toUpperCase(), session.state, `${where}: phát lại phải ra cùng kết quả`);
  return { session, steps: log.length };
}

const seenMoves = new Map();

test('Mọi Trùm, Gác Cổng, bầy quái: đánh tới hết trận, phát lại giống hệt, planMove và hud thuần', () => {
  const met = new Set();
  for (const [i, enc] of encounters().entries()) {
    const realm = Number(enc.mapId.slice(0, 2));
    for (const policy of enc.kind === 'wild' ? ['mixed'] : ['parry', 'mixed', 'none']) {
      const { session } = play(enc, { policy, level: 8 + realm * 5, seed: 7000 + i * 31, seen: seenMoves });
      for (const c of session.combatants) if (c.side === 'enemy') met.add(S.mechanicKeyOf(c.templateId));
    }
  }
  const missing = Object.keys(S.ENCOUNTER_MECHANICS).filter((k) => !met.has(k));
  assert.deepEqual(missing.filter((k) => S.EXPEDITION_BOSSES_BY_ID[k] || S.EXPEDITION_GATEKEEPERS.some((g) => g.archetype === k)), [], 'mọi Trùm và Gác Cổng đều đã gặp');
});

test('Không thể kéo dài mãi: Anh Hùng không bao giờ chết vẫn xong trận vì cuồng nộ công bằng', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const session = S.createBattleSession({ battleId: 'fury', battleSeed: 99, profile: profileOf(PARTY, 10 + Number(b.mapId.slice(0, 2)) * 5), encounterKind: 'boss', targetId: b.bossId, mapId: b.mapId });
    for (const c of session.combatants) if (c.side === 'party') { c.maxHp = 1e8; c.hp = 1e8; }
    const rng = new S.Mulberry32(99);
    let steps = 0;
    while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && steps < STEP_LIMIT) {
      const a = session.combatants.find((c) => c.unitUid === session.activeActorUid);
      if (a.side === 'party') {
        // chỉ đánh thường, luôn nhắm Trùm, không đỡ đòn nào
        const skillId = S.EXPEDITION_HEROES_BY_ID[a.templateId].skillIds[0];
        const choice = (S.heroKitOf(a.templateId)?.choices?.(session, a, S.EXPEDITION_SKILLS_BY_ID[skillId]) ?? []).find((c) => !c.disabled)?.id;
        const boss = session.combatants.find((c) => c.isBoss);
        S.executeTurnAction(session, { stepIndex: steps, actorUid: a.unitUid, kind: 'player_skill', skillId, choice, targetUid: boss.unitUid, timedHitGrades: ['good', 'good', 'good', 'good'] }, rng);
      } else S.executeTurnAction(session, { stepIndex: steps, actorUid: a.unitUid, kind: 'enemy_turn', defenseGrades: {} }, rng);
      steps += 1;
    }
    assert.equal(session.state, 'VICTORY', `${b.bossId}: ${steps} bước chưa xong`);
  }
});

test('Cuồng nộ: địch đánh đau hơn nhưng cũng chịu đau hơn, và thôi hồi máu', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const m = S.ENCOUNTER_MECHANICS[b.bossId];
    const self = { mech: { fury: 5 }, phaseIndex: 1, statuses: [], unitUid: 'x', side: 'enemy', hp: 10, maxHp: 10, breakGauge: 0, maxBreak: 10, staggerTurns: 0 };
    const ctx = { session: { combatants: [self], arena: {} }, api: { stacks: () => 0 } };
    const hit = { mult: 1, brkMult: 1 };
    m.planHitTaken(ctx, self, { unitUid: 'h', mech: {} }, hit, { element: 'Astral', targetScope: 'single_enemy' });
    assert.ok(hit.mult > 1, `${b.bossId}: cuồng nộ phải làm Trùm chịu đau hơn (${hit.mult})`);
  }
});

// ================================================================ nhịp đòn, khác biệt, tài liệu

test('Nhịp đòn đỡ được: nhịp đầu đủ chậm, các nhịp đủ xa, không đòn nào quá dài', () => {
  // cho từng con địch ra đòn nhiều lượt ở mọi pha để gom đủ bộ đòn
  for (const enc of encounters()) {
    for (const how of ['hit', 'parry', 'dodge']) {
      const l = lab(enc.kind, enc.id, enc.mapId, { seed: 31 + enc.id.length });
      const phases = enc.kind === 'boss' ? S.EXPEDITION_BOSSES_BY_ID[enc.id].phases.length : 1;
      for (let ph = 1; ph <= phases; ph++) {
        if (ph > 1) l.toPhase(ph);
        for (let i = 0; i < 12; i++) {
          for (const u of l.session.combatants.filter((c) => c.side === 'enemy' && c.alive)) {
            if (!u.alive) continue;
            const { move } = l.foeTurn(u, how);
            seenMoves.set(`${S.mechanicKeyOf(u.templateId)}|${move.moveId}`, move);
          }
        }
      }
    }
  }
  assert.ok(seenMoves.size > 180, `mới gặp ${seenMoves.size} đòn`);
  for (const [key, m] of seenMoves) {
    const b = m.hitBeatsMs;
    if (!b.length) { assert.equal(m.powerMult, 0, `${key}: đòn không nhịp thì không được gây sát thương`); continue; }
    assert.ok(b[0] >= 320, `${key}: nhịp đầu ${b[0]} quá sớm`);
    for (let i = 1; i < b.length; i++) assert.ok(b[i] - b[i - 1] >= 180, `${key}: hai nhịp cách ${b[i] - b[i - 1]}ms, không kịp phản ứng`);
    assert.ok(b[b.length - 1] <= 2800, `${key}: đòn dài ${b[b.length - 1]}ms`);
    assert.ok(m.nameVi && m.telegraphVi && m.telegraphVi.length <= 90, `${key}: dấu hiệu báo trước phải ngắn: "${m.telegraphVi}"`);
  }
});

test('Dấu vân tay: không hai Trùm nào cùng bộ hook và cùng nhịp; 20 Gác Cổng và mọi loài quái đều có luật riêng', () => {
  const prints = new Map();
  const rhythms = new Map();
  for (const b of S.EXPEDITION_BOSSES) {
    const m = S.ENCOUNTER_MECHANICS[b.bossId];
    assert.ok(m, b.bossId);
    const hooks = Object.keys(m).filter((k) => typeof m[k] === 'function').sort().join(',');
    const beats = b.phases.flatMap((p) => p.moves.map((x) => x.hitBeatsMs.join('-')));
    const print = `${hooks}#${[...new Set(beats)].sort().join('|')}`;
    assert.ok(!prints.has(print), `${b.bossId} giống ${prints.get(print)}`);
    prints.set(print, b.bossId);
    for (const x of new Set(beats)) {
      assert.ok(!rhythms.has(x) || rhythms.get(x) === b.bossId, `${b.bossId} dùng chung nhịp ${x} với ${rhythms.get(x)}`);
      rhythms.set(x, b.bossId);
    }
  }
  const names = new Map();
  const ids = [...S.EXPEDITION_BOSSES.map((b) => b.bossId), ...S.EXPEDITION_GATEKEEPERS.map((g) => g.archetype), ...Object.keys(S.ENCOUNTER_MECHANICS)];
  for (const id of new Set(ids)) {
    const m = S.ENCOUNTER_MECHANICS[id];
    assert.ok(m, `${id} chưa có luật riêng`);
    assert.ok(m.nameVi && m.descVi && m.counterVi, `${id}: thiếu lời giải thích`);
    assert.ok(m.descVi.length <= 260 && m.counterVi.length <= 260, `${id}: lời quá dài`);
    if (!names.has(m.descVi)) names.set(m.descVi, id);
    assert.equal(names.get(m.descVi), id, `${id} trùng luật với ${names.get(m.descVi)}`);
  }
  for (const pack of S.EXPEDITION_WILD_PACKS) {
    const s = S.createBattleSession({ battleId: 'w', battleSeed: 1, profile: profileOf(PARTY, 20), encounterKind: 'wild', targetId: pack.wildId, mapId: pack.mapId });
    for (const c of s.combatants) if (c.side === 'enemy') assert.ok(S.mechanicOf(c), `${c.templateId} chưa có thói quen riêng`);
  }
  // đòn đặc trưng của 20 Gác Cổng: tên và nhịp đều khác nhau
  const sig = new Set();
  for (const g of S.EXPEDITION_GATEKEEPERS) {
    const lead = g.enemies.find((u) => S.mechanicKeyOf(u.enemyId) === g.archetype);
    const k = lead.hitBeatsMs.join('-');
    assert.ok(k && !sig.has(k), `${g.gkId}: nhịp đặc trưng ${k} bị trùng`);
    sig.add(k);
  }
  assert.equal(sig.size, 20);
});

test('boss-fx.md liệt kê đủ mọi fxKey có trong mã', () => {
  let root = __dirname;
  while (root !== path.dirname(root) && !fs.existsSync(path.join(root, 'specs', '011-expedition-renewal'))) root = path.dirname(root);
  const doc = fs.readFileSync(path.join(root, 'specs/011-expedition-renewal/contracts/boss-fx.md'), 'utf8');
  const dir = path.join(root, 'shared/src/expedition');
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('boss-mechanics'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const [, k] of src.matchAll(/'((?:open|cut|crack|guard|drain|steal|mark|hurt|warn|shift|hide|show|call|fury|flee|boom|note)\.\w+)'/g)) {
      assert.ok(doc.includes(`\`${k}\``), `${k} (${f}) chưa có trong boss-fx.md`);
    }
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/Math\.random|Date\.now/.test(code), `${f}: phải tất định`);
  }
});
