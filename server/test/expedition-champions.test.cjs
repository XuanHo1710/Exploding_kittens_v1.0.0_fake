/** 7 Quán Quân: vào trận được, luật riêng, không treo, tất định, không con nào trùng luật con nào. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
let root = __dirname;
while (!fs.existsSync(path.join(root, 'database-astral-expedition')) && path.dirname(root) !== root) root = path.dirname(root);

function profileOf(level, party = PARTY) {
  const p = createStarterProfile('player_champ');
  for (const id of party) p.heroes[id] = { ...(p.heroes[id] ?? { exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level };
  p.activeParty = [...party];
  return p;
}
const start = (c, seed = 5, level = 20) => S.createBattleSession({ battleId: 'c', battleSeed: seed, profile: profileOf(level), encounterKind: 'wild', targetId: c.packId, mapId: c.mapId });

function play(session, seed, defense) {
  const rng = new S.Mulberry32(seed);
  const seen = new Set();
  let n = 0;
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && n < 400) {
    const a = S.autoBattleAction(session, { stepIndex: n, defense, assaultScore: 65 });
    if (a.kind === 'enemy_turn') seen.add(S.getActiveEnemyMove(session).moveId);
    S.executeTurnAction(session, a, rng);
    n++;
  }
  return { n, seen };
}

test('bảy Quán Quân, mỗi vùng một con, dữ liệu đủ và dùng hình có sẵn', () => {
  const list = S.EXPEDITION_CHAMPIONS;
  assert.equal(list.length, 7);
  assert.equal(new Set(list.map((c) => c.mapId)).size, 7);
  assert.equal(new Set(list.map((c) => c.nameVi)).size, 7);
  for (const c of list) {
    assert.equal(c.packId, `${c.zoneId}_champion`);
    assert.equal(c.championId, c.packId);
    assert.match(c.tintHex, /^#[0-9a-f]{6}$/);
    assert.ok(c.ruleVi.length <= 120 && c.loreVi.length <= 220, c.championId);
    assert.ok(fs.existsSync(path.join(root, 'database-astral-expedition', c.spritePath)), c.spritePath);
    for (const u of c.units) {
      const dir = path.join(root, 'database-astral-expedition/units', u.spriteDir);
      assert.ok(fs.readdirSync(dir).some((f) => f.startsWith(u.spriteKey)), `${u.unitId}: thiếu hình ${u.spriteKey}`);
    }
    assert.ok(S.EXPEDITION_WILD_PACKS_BY_ID[c.packId], 'phải vào trận được bằng packId');
    assert.equal(S.EXPEDITION_WILD_PACKS.some((w) => w.wildId === c.packId), false, 'không lẫn vào đàn quái trên bản đồ');
  }
});

test('mỗi Quán Quân có luật riêng, mô tả khác nhau, có cách hoá giải', () => {
  const keys = S.EXPEDITION_CHAMPIONS.flatMap((c) => c.units.map((u) => u.unitId));
  const descs = new Set();
  for (const c of S.EXPEDITION_CHAMPIONS) {
    const session = start(c);
    const lead = session.combatants.find((u) => u.side === 'enemy');
    const info = S.mechanicOf(lead);
    assert.equal(lead.templateId, c.units[0].unitId);
    assert.ok(info, `${c.championId}: thiếu luật riêng`);
    assert.ok(info.descVi.length <= 260 && info.counterVi.length <= 260, c.championId);
    descs.add(info.descVi);
    assert.ok(lead.signatureMove, 'Quán Quân là tinh anh');
  }
  assert.equal(descs.size, 7);
  assert.equal(new Set(keys).size, keys.length);
});

test('mọi trận Quán Quân kết thúc trong 400 bước, với mọi cách thủ', () => {
  for (const c of S.EXPEDITION_CHAMPIONS) {
    for (const defense of ['hit', 'parry', 'dodge', (_u, i) => (i % 2 ? 'parry' : 'hit')]) {
      for (const level of [8, 24]) {
        const session = start(c, 31, level);
        const r = play(session, 31, defense);
        assert.ok(['VICTORY', 'DEFEAT'].includes(session.state), `${c.championId} treo sau ${r.n} bước`);
        assert.ok(session.combatants.filter((u) => u.side === 'enemy' && u.alive).length <= 5);
      }
    }
  }
});

test('mỗi Quán Quân tung ít nhất ba đòn khác nhau và có lượt lấy đà đọc được', () => {
  for (const c of S.EXPEDITION_CHAMPIONS) {
    const seen = new Set();
    for (let seed = 1; seed <= 6; seed++) {
      const session = start(c, seed, 16);
      // thanh choáng dày để đo luật, không đo độ khoẻ của đội
      for (const u of session.combatants) { u.maxHp *= u.side === 'party' ? 20 : 4; u.hp = u.maxHp; if (u.side === 'enemy') u.maxBreak *= 20; }
      for (const id of play(session, seed, (_u, i) => ['parry', 'hit', 'dodge'][i % 3]).seen) seen.add(id.replace(/_finisher(_aoe)?$/, ''));
    }
    assert.ok([...seen].filter((id) => id.startsWith('champ_')).length >= 4, `${c.championId}: ${[...seen]}`);
  }
});

test('tất định và phát lại được', () => {
  for (const c of S.EXPEDITION_CHAMPIONS) {
    const run = () => {
      const session = start(c, 88);
      play(session, 88, (_u, i) => (i % 2 ? 'dodge' : 'parry'));
      return JSON.stringify(session.combatants);
    };
    assert.equal(run(), run(), c.championId);
  }
});

test('xem ý đồ và bảng thông tin không đổi trạng thái trận', () => {
  for (const c of S.EXPEDITION_CHAMPIONS) {
    const session = start(c, 12);
    const lead = session.combatants.find((u) => u.side === 'enemy');
    const snap = JSON.stringify(session);
    S.planEnemyIntent(session, lead);
    S.mechanicOf(lead).hud?.(session, lead);
    assert.equal(JSON.stringify(session), snap, c.championId);
    assert.doesNotThrow(() => JSON.parse(JSON.stringify(lead.mech ?? {})));
  }
});

test('hầm chưa mở vùng: packId lạ hoặc sai vùng bị từ chối', () => {
  const c = S.EXPEDITION_CHAMPIONS[0];
  assert.throws(() => S.createBattleSession({ battleId: 'c', battleSeed: 1, profile: profileOf(10), encounterKind: 'wild', targetId: c.packId, mapId: '02-everfrost-peaks' }), /không hợp lệ/);
  assert.throws(() => S.createBattleSession({ battleId: 'c', battleSeed: 1, profile: profileOf(10), encounterKind: 'wild', targetId: 'khong_co_champion', mapId: c.mapId }), /không hợp lệ/);
});
