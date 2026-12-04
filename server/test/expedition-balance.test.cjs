/**
 * Canh giới hạn cân bằng bằng mô phỏng nhỏ (seed cố định, dưới 60 giây).
 * Ngưỡng ở đây rất rộng: chỉ bắt lỗi nặng (vòng lặp vô tận, Anh Hùng vô dụng, Trùm bất khả thi hoặc quá dễ).
 * Số đo đầy đủ: `node scripts/expedition/sim-balance.cjs`. Mô hình người chơi: scripts/expedition/sim-lib.cjs.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const shared = require('../dist/shared/src/index.js');

function findScripts() {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    const full = path.join(dir, 'scripts', 'expedition', 'sim-lib.cjs');
    if (fs.existsSync(full)) return path.dirname(full);
    dir = path.dirname(dir);
  }
  throw new Error('Không thấy scripts/expedition/sim-lib.cjs');
}
const SCRIPTS = findScripts();
const L = require(path.join(SCRIPTS, 'sim-lib.cjs'));
const { standardTeam, swapTeam } = require(path.join(SCRIPTS, 'sim-balance.cjs'));

const SEED = 20261203;
const bosses = shared.EXPEDITION_BOSSES.map((b) => ({ kind: 'boss', targetId: b.bossId, mapId: b.mapId, realm: Number(b.mapId.slice(0, 2)) }));
const run = (cfg) => L.playMany(shared, { seed: SEED, invest: 'dung', tier: 'quen', party: standardTeam(), runs: 20, ...cfg });

test('mọi trận đều kết thúc trong giới hạn nhật ký của server, kể cả khi bấm bừa', () => {
  const cases = [
    ...bosses,
    ...shared.EXPEDITION_GATEKEEPERS.map((g) => ({ kind: 'gatekeeper', targetId: g.gkId, mapId: g.mapId, realm: Number(g.mapId.slice(0, 2)) })),
    ...shared.EXPEDITION_WILD_PACKS.map((w) => ({ kind: 'wild', targetId: w.wildId, mapId: w.mapId, realm: Number(w.mapId.slice(0, 2)) })),
  ];
  for (const c of cases) {
    for (const extra of [{ tier: 'moi' }, { tier: 'gioi', policy: 'random' }]) {
      const r = run({ ...c, runs: c.kind === 'boss' ? 8 : 3, ...extra });
      assert.equal(r.timeout, 0, `${c.targetId} ${JSON.stringify(extra)}: ${r.timeout}/${r.n} trận quá ${L.STEP_LIMIT} bước`);
    }
  }
});

test('đội thủ và đội hồi máu không kéo trận thành vô tận', () => {
  for (const party of [['bastian_aegis', 'seraph_glacier', 'nereus_tide', 'lumina_chrono'], ['celine_prism', 'nereus_tide', 'lumina_chrono', 'bastian_aegis']]) {
    for (const b of bosses) {
      const r = run({ ...b, party, runs: 5, tier: 'gioi', invest: 'du' });
      assert.equal(r.timeout, 0, `${party.join('+')} với ${b.targetId}: ${r.timeout} trận quá hạn`);
    }
  }
});

test('không khoá cứng được địch và phe ta không đi mãi một mình', () => {
  for (const party of [['lyra_frostbow', 'seraph_glacier', 'marina_abyss', 'corvus_night'], ['lumina_chrono', 'kestrel_dune', 'jung_afterglow', 'gustave_blade'], standardTeam()]) {
    for (const b of bosses) {
      const r = run({ ...b, party, runs: 8, tier: 'gioi' });
      assert.ok(r.maxEnemySkip <= 6, `${party.join('+')} khoá ${b.targetId} ${r.maxEnemySkip} lượt liên tiếp`);
      assert.ok(r.maxPartyRun <= 45, `${party.join('+')} đi ${r.maxPartyRun} lượt liên tiếp trước ${b.targetId}`);
    }
  }
});

test('không Anh Hùng nào vô dụng hoặc vượt trội hẳn khi thay vào đội chuẩn', () => {
  const rows = shared.EXPEDITION_HEROES.map((h) => {
    const rs = bosses.map((b) => run({ ...b, party: swapTeam(shared, h.heroId), runs: 24 }));
    const mine = rs.map((r) => r.heroes[h.heroId]).filter(Boolean);
    return { id: h.heroId, win: L.mean(rs.map((r) => r.win)), worth: L.mean(mine.map((x) => x.dealt + x.healed + x.shield)) };
  });
  const med = L.median(rows.map((r) => r.win));
  for (const r of rows) {
    assert.ok(r.worth > 0, `${r.id} không gây sát thương, không hồi máu, không dựng giáp`);
    assert.ok(Math.abs(r.win - med) <= 0.25, `${r.id} thắng ${L.pct(r.win)}, trung vị ${L.pct(med)}`);
  }
});

test('mỗi Trùm đều thắng được và không quá dễ', () => {
  for (const b of bosses) {
    const good = run({ ...b, tier: 'gioi', runs: 40 });
    const usual = run({ ...b, tier: 'quen', runs: 60 });
    const weak = run({ ...b, tier: 'moi', invest: 'thieu', runs: 40 });
    assert.ok(good.win >= 0.6, `${b.targetId}: người giỏi đúng cấp chỉ thắng ${L.pct(good.win)}`);
    assert.ok(usual.win >= 0.3, `${b.targetId}: người quen đúng cấp chỉ thắng ${L.pct(usual.win)}`);
    assert.ok(usual.win <= 0.95, `${b.targetId}: người quen đúng cấp thắng tới ${L.pct(usual.win)}`);
    assert.ok(weak.win <= 0.6, `${b.targetId}: người mới thiếu cấp vẫn thắng ${L.pct(weak.win)}`);
    assert.ok(good.win >= weak.win, `${b.targetId}: tay nghề không có tác dụng`);
  }
});

test('đội R không thua đội SSR/SSS quá xa khi cùng đầu tư', () => {
  const avg = (party) => L.mean(bosses.map((b) => run({ ...b, party, runs: 30 }).win));
  const r = avg(['bastian_aegis', 'kestrel_dune', 'nereus_tide', 'gustave_blade']);
  const ssr = avg(['seraph_glacier', 'jung_afterglow', 'lumina_chrono', 'gustave_blade']);
  assert.ok(ssr - r <= 0.35, `đội R ${L.pct(r)}, đội SSR/SSS ${L.pct(ssr)}`);
});

test('phát lại nhật ký mô phỏng cho ra đúng kết quả (tất định)', () => {
  for (const b of bosses) {
    const profile = L.makeProfile(shared, { party: standardTeam(), realm: b.realm });
    const seed = 4242 + b.realm;
    const r = L.playBattle(shared, { profile, ...b, tier: 'quen', seed, record: true });
    const again = shared.replayAndVerifyBattle({ battleId: 'sim', battleSeed: seed, profile: L.makeProfile(shared, { party: standardTeam(), realm: b.realm }), encounterKind: 'boss', targetId: b.targetId, mapId: b.mapId, actionLog: r.log });
    assert.equal(again.outcome === 'victory', r.win, b.targetId);
    assert.deepEqual(again.finalSession.combatants.map((c) => c.hp), r.session.combatants.map((c) => c.hp), b.targetId);
  }
});

test('tuning chỉ chứa id có thật và hệ số trong khoảng hợp lý', () => {
  const heroIds = new Set(shared.EXPEDITION_HEROES.map((h) => h.heroId));
  const enemyIds = new Set([
    ...shared.EXPEDITION_BOSSES.map((b) => b.bossId),
    ...shared.EXPEDITION_GATEKEEPERS.flatMap((g) => g.enemies.map((e) => shared.mechanicKeyOf(e.enemyId))),
    ...shared.EXPEDITION_MONSTERS.map((m) => m.monsterId),
    ...shared.EXPEDITION_CHAMPIONS.flatMap((c) => c.units.map((u) => u.unitId)),
    ...['sylvan_sprout', 'boreal_steed', 'leviathan_arm', 'weaver_shade', 'sera_echo'], // đơn vị Trùm gọi thêm (boss-mechanics-lords)
  ]);
  for (const [table, ids] of [[shared.HERO_TUNING, heroIds], [shared.ENEMY_TUNING, enemyIds]]) {
    for (const [id, t] of Object.entries(table)) {
      assert.ok(ids.has(id), `id lạ trong tuning: ${id}`);
      for (const [k, v] of Object.entries(t)) assert.ok(v >= 0.4 && v <= 4, `${id}.${k} = ${v}`);
    }
  }
});
