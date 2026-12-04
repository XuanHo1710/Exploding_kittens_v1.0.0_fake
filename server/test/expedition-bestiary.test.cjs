/**
 * Đợt 014: 57 loài quái, biến thể, nơi xuất hiện, quái hiếm, Sổ Quái Vật lưu ở máy chủ.
 * Danh sách chốt: specs/014-expedition-bestiary/contracts/ownership.md mục 3.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const S = require('../dist/shared/src/index.js');
const { ExpeditionRedisService } = require('../dist/server/src/game/expedition/expedition-redis.service.js');
const { ExpeditionService } = require('../dist/server/src/game/expedition/expedition.service.js');

const OLD = [
  'verdant_slime', 'briar_goblin', 'wild_boar', 'red_fox', 'rabbit', 'chicken', 'sheep', 'highway_bandit',
  'frost_wisp', 'yeti_brute', 'snow_owl', 'mountain_goat',
  'sand_wyrm', 'tomb_mummy', 'desert_camel', 'venom_spider',
  'lantern_jelly', 'drowned_corsair', 'reef_crab', 'sea_turtle',
  'ember_imp', 'lava_salamander', 'cult_acolyte', 'cow',
  'dusk_bat', 'hollow_wraith', 'prism_moth', 'horse',
  'star_sentinel',
];
/** loài mới: id → [vùng, nguyên tố, lối đánh] (hợp đồng mục 3.1) */
const SPECIES = {
  thorn_beetle: ['01-dawn-meadow', 'Verdant', 'guardian'],
  pollen_sprite: ['01-dawn-meadow', 'Verdant', 'caster'],
  frost_lynx: ['02-everfrost-peaks', 'Frost', 'beast'],
  glacier_golem: ['02-everfrost-peaks', 'Frost', 'guardian'],
  dune_scorpion: ['03-sunken-dunes', 'Solar', 'skirmisher'],
  sand_djinn: ['03-sunken-dunes', 'Solar', 'caster'],
  abyss_eel: ['04-abyssal-sanctum', 'Tide', 'beast'],
  puffer_mine: ['04-abyssal-sanctum', 'Tide', 'swarm'],
  magma_slug: ['05-cinder-caldera', 'Pyre', 'brute'],
  ash_harpy: ['05-cinder-caldera', 'Pyre', 'skirmisher'],
  shade_stalker: ['06-nocturne-veil', 'Astral', 'skirmisher'],
  bone_hound: ['06-nocturne-veil', 'Astral', 'beast'],
  aurora_ray: ['07-aurora-zenith', 'Frost', 'caster'],
  crystal_mantis: ['07-aurora-zenith', 'Solar', 'skirmisher'],
};
/** biến thể: id → [loài gốc, vùng, nguyên tố, tính chất] (hợp đồng mục 3.2) */
const VARIANTS = {
  golden_hare: ['rabbit', '01-dawn-meadow', 'Solar', 'swift'],
  briar_chieftain: ['briar_goblin', '01-dawn-meadow', 'Verdant', 'leader'],
  frost_slime: ['verdant_slime', '02-everfrost-peaks', 'Frost', 'splitter'],
  snow_boar: ['wild_boar', '02-everfrost-peaks', 'Frost', 'armored'],
  sun_moth: ['prism_moth', '03-sunken-dunes', 'Solar', 'regen'],
  sand_bandit: ['highway_bandit', '03-sunken-dunes', 'Solar', 'vampiric'],
  tide_slime: ['verdant_slime', '04-abyssal-sanctum', 'Tide', 'regen'],
  deep_wisp: ['frost_wisp', '04-abyssal-sanctum', 'Tide', 'volatile'],
  ember_bat: ['dusk_bat', '05-cinder-caldera', 'Pyre', 'volatile'],
  ash_spider: ['venom_spider', '05-cinder-caldera', 'Pyre', 'thorny'],
  void_slime: ['verdant_slime', '06-nocturne-veil', 'Astral', 'splitter'],
  phantom_fox: ['red_fox', '06-nocturne-veil', 'Astral', 'swift'],
  crystal_spider: ['venom_spider', '07-aurora-zenith', 'Frost', 'armored'],
  storm_yeti: ['yeti_brute', '07-aurora-zenith', 'Astral', 'enraged'],
};
/** ba con đầu của mỗi vùng giữ như cũ: lính hộ vệ Gác Cổng lấy từ đây */
const POOL_HEAD = {
  '01-dawn-meadow': ['rabbit', 'chicken', 'briar_goblin'],
  '02-everfrost-peaks': ['frost_wisp', 'mountain_goat', 'snow_owl'],
  '03-sunken-dunes': ['venom_spider', 'desert_camel', 'tomb_mummy'],
  '04-abyssal-sanctum': ['lantern_jelly', 'reef_crab', 'drowned_corsair'],
  '05-cinder-caldera': ['ember_imp', 'lava_salamander', 'cow'],
  '06-nocturne-veil': ['dusk_bat', 'prism_moth', 'horse'],
  '07-aurora-zenith': ['prism_moth', 'star_sentinel', 'hollow_wraith'],
};
const NEW = [...Object.keys(SPECIES), ...Object.keys(VARIANTS)];
const regionOf = (id) => SPECIES[id]?.[0] ?? VARIANTS[id]?.[1];

// ================================================================ danh mục

test('đủ 57 loài, id khớp hợp đồng, không trùng; 28 id mới nằm trong units/monsters', () => {
  const ids = S.EXPEDITION_MONSTERS.map((m) => m.monsterId);
  assert.equal(ids.length, 57);
  assert.equal(new Set(ids).size, 57);
  assert.deepEqual([...ids].sort(), [...OLD, ...NEW].sort());
  for (const id of NEW) {
    const m = S.EXPEDITION_MONSTERS_BY_ID[id];
    assert.equal(m.dir, 'monsters', id);
    assert.ok(/^[A-Z][A-Za-z]+( [A-Z][A-Za-z]+)*$/.test(m.nameVi), `${id}: tên kiểu tên riêng tiếng Anh "${m.nameVi}"`);
    assert.ok(m.attackNameVi && m.weakness !== m.element, id);
  }
  for (const id of OLD) assert.equal(S.EXPEDITION_MONSTERS_BY_ID[id].baseId, undefined, `${id}: loài cũ không phải biến thể`);
});

test('loài mới đúng nguyên tố, lối đánh; biến thể có baseId trỏ đúng loài gốc và đúng tính chất', () => {
  for (const [id, [, element, style]] of Object.entries(SPECIES)) {
    const m = S.EXPEDITION_MONSTERS_BY_ID[id];
    assert.deepEqual([m.element, m.style, m.baseId, m.traits], [element, style, undefined, undefined], id);
    assert.equal(S.monsterSpeciesOf(id), id);
  }
  for (const [id, [baseId, , element, trait]] of Object.entries(VARIANTS)) {
    const m = S.EXPEDITION_MONSTERS_BY_ID[id];
    const base = S.EXPEDITION_MONSTERS_BY_ID[baseId];
    assert.ok(base && !base.baseId, `${id}: loài gốc ${baseId} phải là loài thường`);
    assert.equal(m.baseId, baseId, id);
    assert.equal(S.monsterSpeciesOf(id), baseId);
    assert.equal(m.element, element, id);
    assert.deepEqual(m.traits, [trait], id);
    assert.equal(m.style, base.style, `${id}: dùng chung lối đánh với loài gốc`);
  }
});

test('loài mới và biến thể không khó hơn loài cũ cùng vùng (máu, sức đánh)', () => {
  for (const id of NEW) {
    const region = regionOf(id);
    const old = S.REALM_MONSTER_POOLS[region].filter((x) => OLD.includes(x)).map((x) => S.EXPEDITION_MONSTERS_BY_ID[x]);
    const m = S.EXPEDITION_MONSTERS_BY_ID[id];
    assert.ok(m.hp <= Math.max(...old.map((o) => o.hp)), `${id}: máu ${m.hp}`);
    assert.ok(m.atk <= Math.max(...old.map((o) => o.atk)), `${id}: sức đánh ${m.atk}`);
  }
  for (const [id, [baseId]] of Object.entries(VARIANTS)) {
    const m = S.EXPEDITION_MONSTERS_BY_ID[id];
    const b = S.EXPEDITION_MONSTERS_BY_ID[baseId];
    assert.ok(m.atk <= b.atk + 0.001, `${id}: biến thể không đánh mạnh hơn loài gốc`);
  }
});

test('mỗi vùng có loài mới và biến thể của vùng đó trong pool; ba con đầu giữ nguyên cho lính hộ vệ', () => {
  for (const [region, head] of Object.entries(POOL_HEAD)) {
    const pool = S.REALM_MONSTER_POOLS[region];
    assert.deepEqual(pool.slice(0, 3), head, region);
    const mine = NEW.filter((id) => regionOf(id) === region && id !== 'golden_hare');
    assert.ok(mine.length >= 3, region);
    for (const id of mine) assert.ok(pool.includes(id), `${region}: thiếu ${id}`);
    for (const id of pool) assert.ok(S.EXPEDITION_MONSTERS_BY_ID[id], `${region}: ${id} lạ`);
    assert.ok(!pool.includes('golden_hare'), 'thỏ vàng không nằm trong pool');
  }
});

test('đàn quái: số đàn và cỡ đàn như cũ, mỗi loài mới đều có mặt ở vùng của nó, đàn trộn lẫn cũ và mới', () => {
  const packs = S.EXPEDITION_WILD_PACKS;
  assert.equal(packs.length, 203);
  for (const p of packs) {
    assert.ok(p.monsterIds.length >= 2 && p.monsterIds.length <= 3, `${p.wildId}: ${p.monsterIds.length} con`);
    for (const id of p.monsterIds) assert.ok(S.EXPEDITION_MONSTERS_BY_ID[id], `${p.wildId}: ${id}`);
  }
  for (const id of NEW) {
    const at = packs.filter((p) => p.monsterIds.includes(id));
    assert.ok(at.length >= (id === 'golden_hare' ? 1 : 3), `${id}: có ở ${at.length} đàn`);
    assert.ok(at.every((p) => p.mapId === regionOf(id)), `${id}: chỉ ở vùng của nó`);
  }
  const mixed = packs.filter((p) => p.monsterIds.some((id) => OLD.includes(id)) && p.monsterIds.some((id) => NEW.includes(id)));
  assert.ok(mixed.length >= 80, `chỉ ${mixed.length} đàn trộn cũ và mới`);
});

test('quái hiếm Golden Hare: chỉ ở vài đàn, không bao giờ làm đầu đàn, có thưởng thêm', () => {
  const at = S.EXPEDITION_WILD_PACKS.filter((p) => p.monsterIds.includes('golden_hare'));
  assert.deepEqual(at.map((p) => p.wildId).sort(), Object.keys(S.RARE_PACK_SWAPS).sort());
  assert.ok(at.length >= 1 && at.length <= 3);
  for (const p of at) assert.notEqual(p.monsterIds[0], 'golden_hare', `${p.wildId}: thỏ vàng không làm đầu đàn`);
  const b = S.RARE_MONSTER_BONUS.golden_hare;
  assert.ok(b.seal > 0 && b.seal <= 30 && b.expEnemies > 0 && b.expEnemies <= 3, 'thưởng hợp lý');
});

test('nhiệm vụ săn quái vẫn làm được: loài cần săn vẫn có trong đàn của vùng', () => {
  for (const q of S.EXPEDITION_QUESTS ?? []) {
    for (const st of q.stages ?? []) for (const o of st.objectives ?? []) {
      if (o.kind !== 'hunt') continue;
      const inPacks = new Set(S.EXPEDITION_WILD_PACKS.filter((w) => w.mapId === q.mapId).flatMap((w) => w.monsterIds));
      const n = o.unitIds.filter((id) => inPacks.has(id)).length;
      assert.ok(n >= 1, `${q.questId}: không còn loài nào để săn`);
    }
  }
});

test('loài nào trong đàn cũng có thói quen riêng và lời giải thích không trùng', () => {
  const seen = new Map();
  for (const id of NEW) {
    const m = S.ENCOUNTER_MECHANICS[id];
    assert.ok(m && m.nameVi && m.descVi && m.counterVi, `${id}: chưa có thói quen`);
    assert.ok(!seen.has(m.descVi), `${id} trùng lời với ${seen.get(m.descVi)}`);
    seen.set(m.descVi, id);
  }
  assert.ok(S.ENCOUNTER_MECHANICS.volatile_fuse, 'xác sắp nổ có luật');
});

// ================================================================ Sổ Quái Vật

/** phiên giả: chỉ cần combatants */
const foe = (templateId, more = {}) => ({ side: 'enemy', templateId, alive: true, ...more });

test('Sổ Quái Vật: có mặt thì seen +1, bị hạ thì defeated +1; con gọi ra, con tách ra không tính; con bỏ chạy chỉ tính đã gặp', () => {
  const session = {
    combatants: [
      { side: 'party', templateId: 'gustave_blade', alive: true },
      foe('rabbit_t1', { alive: false }),
      foe('rabbit_t1'),
      foe('frost_slime_t2', { alive: false }),
      foe('frost_slime_t2', { alive: false, isSummon: true }),
      foe('volatile_fuse_t4', { alive: false, isSummon: true }),
      foe('golden_hare_t1', { alive: false, mech: { gone: true } }),
      foe('meadow_stag_lead', { alive: false }),
    ],
  };
  assert.deepEqual(S.bestiaryTallyOf(session), {
    rabbit: { seen: 2, defeated: 1 },
    frost_slime: { seen: 1, defeated: 1 },
    golden_hare: { seen: 1, defeated: 0 },
  });
  const profile = { bestiary: { rabbit: { seen: 3, defeated: 2 }, frost_slime: { seen: 'x', defeated: -4 } } };
  S.recordBestiary(profile, session);
  assert.deepEqual(profile.bestiary.rabbit, { seen: 5, defeated: 3 });
  assert.deepEqual(profile.bestiary.frost_slime, { seen: 1, defeated: 1 }, 'số hỏng coi như 0');
  S.recordBestiary(profile, session);
  assert.deepEqual(profile.bestiary.rabbit, { seen: 7, defeated: 4 }, 'cộng dồn qua nhiều trận');
  const fresh = {};
  S.recordBestiary(fresh, session);
  assert.deepEqual(Object.keys(fresh.bestiary).sort(), ['frost_slime', 'golden_hare', 'rabbit']);
});

test('thưởng quái hiếm: chỉ khi thật sự hạ được (không tính con gọi ra, con bỏ chạy)', () => {
  const b = S.RARE_MONSTER_BONUS.golden_hare;
  assert.deepEqual(S.rareBonusOf({ combatants: [foe('golden_hare_t1', { alive: false })] }), { seal: b.seal, expEnemies: b.expEnemies, monsterIds: ['golden_hare'] });
  assert.equal(S.rareBonusOf({ combatants: [foe('golden_hare_t1')] }).seal, 0, 'còn sống');
  assert.equal(S.rareBonusOf({ combatants: [foe('golden_hare_t1', { alive: false, isSummon: true })] }).seal, 0, 'con gọi ra');
  assert.equal(S.rareBonusOf({ combatants: [foe('golden_hare_t1', { alive: false, mech: { gone: true } })] }).seal, 0, 'bỏ chạy');
  assert.equal(S.rareBonusOf({ combatants: [foe('rabbit_t1', { alive: false })] }).seal, 0, 'thỏ thường');
});

/** Đánh hết một trận thật qua dịch vụ, theo đúng luật (phát lại ở máy chủ). */
async function playThrough(svc, pid, targetId, mapId, extraBody = {}) {
  const session = await svc.startBattle(pid, { encounterKind: 'wild', targetId, mapId });
  const sim = structuredClone(session);
  const rng = new S.Mulberry32(sim.battleSeed);
  const actionLog = [];
  while (sim.state !== 'VICTORY' && sim.state !== 'DEFEAT' && actionLog.length < 350) {
    const actor = sim.combatants.find((c) => c.unitUid === sim.activeActorUid);
    let rec;
    if (actor.side === 'party') {
      const def = S.EXPEDITION_HEROES_BY_ID[actor.templateId];
      const foes = sim.combatants.filter((c) => c.side === 'enemy' && c.alive);
      const visible = foes.filter((f) => !f.untargetable);
      const target = (visible.length ? visible : foes).sort((a, b) => a.hp - b.hp)[0];
      const skills = def.skillIds.filter((id) => actor.unlockedSkillIds.includes(id))
        .map((id) => S.resolveSkillFor(actor, S.EXPEDITION_SKILLS_BY_ID[id]))
        .filter((sk) => sk.apCost <= actor.ap && (sk.skill.targetScope === 'single_enemy' || sk.skill.targetScope === 'all_enemies')
          && !(S.heroKitOf(actor.templateId)?.choices?.(sim, actor, sk.skill) ?? []).length);
      const best = skills.sort((a, b) => b.hits.reduce((n, h) => n + h.powerMult, 0) - a.hits.reduce((n, h) => n + h.powerMult, 0))[0];
      // không chiêu nào dùng được: đánh thường, có lựa chọn thì lấy lựa chọn đầu
      const basic = S.EXPEDITION_SKILLS_BY_ID[def.skillIds[0]];
      const choice = best ? undefined : (S.heroKitOf(actor.templateId)?.choices?.(sim, actor, basic) ?? []).find((c) => !c.disabled)?.id;
      const skillId = best ? best.skill.skillId : basic.skillId;
      rec = { stepIndex: actionLog.length, actorUid: actor.unitUid, kind: 'player_skill', skillId, choice, targetUid: target.unitUid, timedHitGrades: Array(8).fill('perfect') };
    } else {
      const move = S.getActiveEnemyMove(sim);
      const defenseGrades = {};
      for (const h of sim.combatants.filter((c) => c.side === 'party' && c.alive)) {
        defenseGrades[h.unitUid] = move.hitBeatsMs.map((_, i) => (move.specialFrom !== undefined && i >= move.specialFrom ? 'counter' : 'parry'));
      }
      rec = { stepIndex: actionLog.length, actorUid: actor.unitUid, kind: 'enemy_turn', defenseGrades };
    }
    actionLog.push(rec);
    S.executeTurnAction(sim, rec, rng);
  }
  const result = await svc.commitBattle(pid, { battleId: session.battleId, reqId: `req_${targetId}`, actionLog, ...extraBody });
  return { session, sim, result };
}

test('máy chủ ghi Sổ Quái Vật lúc quyết toán; thỏ vàng cho thêm Ấn; client không tự khai được', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-bestiary-'));
  process.env.EXPEDITION_DATA_DIR = tmpDir;
  const redis = new ExpeditionRedisService();
  await redis.onModuleInit();
  const svc = new ExpeditionService(redis);
  const pid = `player_bestiary_${Date.now().toString(36)}`;
  const { profile: start } = await svc.getProfile(pid);
  assert.equal(start.bestiary, undefined, 'hồ sơ mới chưa có sổ');

  const target = Object.keys(S.RARE_PACK_SWAPS).find((id) => !S.EXPEDITION_WILD_PACKS_BY_ID[id].zoneId);
  const pack = S.EXPEDITION_WILD_PACKS_BY_ID[target];
  // client gửi kèm sổ giả: máy chủ bỏ qua
  const forged = { bestiary: { star_sentinel: { seen: 999, defeated: 999 } }, profile: { bestiary: { rabbit: { seen: 50, defeated: 50 } } } };
  const { sim, result } = await playThrough(svc, pid, target, pack.mapId, forged);
  assert.equal(result.outcome, sim.state === 'VICTORY' ? 'victory' : 'defeat');
  const expect = {};
  for (const id of pack.monsterIds) expect[id] = { seen: (expect[id]?.seen ?? 0) + 1, defeated: 0 };
  for (const c of sim.combatants) {
    if (c.side !== 'enemy' || c.isSummon || c.alive || c.mech?.gone === true) continue;
    expect[S.bestiaryIdOf(c.templateId)].defeated += 1;
  }
  assert.deepEqual(result.profile.bestiary, expect, 'sổ khớp với trận đã phát lại');
  assert.equal(result.profile.bestiary.star_sentinel, undefined, 'không nhận số client tự khai');
  if (result.outcome === 'victory' && expect.golden_hare.defeated) {
    assert.ok(result.sealReward >= S.RARE_MONSTER_BONUS.golden_hare.seal, `hạ thỏ vàng có thêm Ấn (${result.sealReward})`);
  }

  // gửi lại cùng trận: không cộng lần hai
  const again = await svc.commitBattle(pid, { battleId: result.battleId, reqId: 'req_again', actionLog: [] });
  assert.deepEqual(again.profile.bestiary, expect, 'quyết toán lại không cộng thêm');
  // các lệnh khác mang theo trường lạ cũng không sửa được sổ
  await svc.updateParty(pid, { activeHeroIds: start.activeParty, bestiary: { rabbit: { seen: 77, defeated: 77 } } }).catch(() => {});
  const { profile: after } = await svc.getProfile(pid);
  assert.deepEqual(after.bestiary, expect, 'sổ chỉ đổi khi quyết toán trận');
});
