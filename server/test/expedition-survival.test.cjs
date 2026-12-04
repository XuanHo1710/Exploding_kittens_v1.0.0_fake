const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.EXPEDITION_FORCE_MEMORY_REDIS = '1';
const { ExpeditionRedisService } = require('../dist/server/src/game/expedition/expedition-redis.service.js');
const { ExpeditionService } = require('../dist/server/src/game/expedition/expedition.service.js');
const { runSurvivalAction, onSurvivalRest, onSurvivalBattleEnd } = require('../dist/server/src/game/expedition/expedition-survival.js');
const { GameError } = require('../dist/server/src/game/game.js');
const sh = require('../dist/shared/src/index.js');

const MAP = '01-dawn-meadow';
const MIN = 60_000;
/** đúng giữa trưa của một ngày trong game */
const NOON = 1_000_000 * sh.WORLD_DAY_MS + sh.WORLD_DAY_MS / 2;
const R = sh.SURVIVAL_RULES;
const mid = () => 0.5;

function service() {
  process.env.EXPEDITION_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-surv-'));
  return new ExpeditionService(new ExpeditionRedisService());
}

async function profileAt(now = NOON, patch = {}) {
  const { profile } = await service().getProfile('sv_player');
  profile.survival = { ...sh.freshSurvival(now), ...patch };
  return profile;
}

const act = (p, body, now = NOON, rand = mid) => runSurvivalAction(p, body, now, rand);
const refuse = (fn, re) => assert.throws(fn, (e) => e instanceof GameError && (!re || re.test(e.message)));
// ưu tiên điểm không nằm sau Gác Cổng: luật khoá có test riêng ('test_locked')
const nodeOf = (kind, map = MAP) => {
  const all = sh.EXPEDITION_REALMS_BY_ID[map].resourceNodes.filter((n) => n.kind === kind);
  return all.find((n) => !n.requiresGatekeepers?.length) ?? all[0];
};
const rich = () => Object.fromEntries(sh.SURVIVAL_RESOURCES.map((r) => [r.id, R.resourceCap]));

function assertSane(p) {
  const s = p.survival;
  for (const g of ['satiety', 'warmth', 'stamina']) assert.ok(s[g] >= 0 && s[g] <= 100 && Number.isFinite(s[g]), `${g} = ${s[g]}`);
  for (const [id, n] of Object.entries(s.resources)) assert.ok(Number.isInteger(n) && n > 0 && n <= R.resourceCap, `${id} = ${n}`);
  for (const [id, n] of Object.entries(s.goods)) assert.ok(Number.isInteger(n) && n > 0 && n <= sh.goodCapOf(id), `${id} = ${n}`);
  for (const [id, n] of Object.entries(s.camp)) assert.ok(Number.isInteger(n) && n > 0 && n <= R.campMax, `${id} = ${n}`);
  for (const [id, n] of Object.entries(p.supplies ?? {})) assert.ok(Number.isInteger(n) && n >= 0 && n <= R.supplyCap, `${id} = ${n}`);
}

// ---------------------------------------------------------------- dữ liệu

test('danh mục: 16 món, mỗi món một hiệu ứng, mọi nguyên liệu có thật và tìm được', () => {
  assert.equal(sh.SURVIVAL_MEALS.length, 16);
  assert.equal(new Set(sh.SURVIVAL_MEALS.map((m) => JSON.stringify(m.effect))).size, 16, 'hai món trùng hiệu ứng');
  assert.equal(sh.CAMP_BUILDINGS.length, 6);
  const costs = [
    ...sh.SURVIVAL_MEALS, ...sh.SURVIVAL_GOODS, ...sh.SURVIVAL_SUPPLY_RECIPES,
    ...sh.SURVIVAL_TOOLS.flatMap((t) => t.costs), ...sh.CAMP_BUILDINGS.flatMap((b) => b.costs),
  ];
  const found = new Set(['ember', ...Object.values(sh.REALM_RELIC), ...Object.values(sh.RESOURCE_KINDS).flatMap((k) => [k.kind, k.rareId])]);
  for (const c of costs) {
    for (const [id, n] of Object.entries(c.resources)) {
      assert.ok(sh.SURVIVAL_RESOURCES_BY_ID[id], `nguyên liệu lạ: ${id}`);
      assert.ok(found.has(id), `không có chỗ lấy: ${id}`);
      assert.ok(Number.isInteger(n) && n > 0 && n <= R.resourceCap);
    }
  }
  // thứ nào làm ra cũng có ích: mọi nguyên liệu đều được ít nhất một công thức cần tới
  for (const r of sh.SURVIVAL_RESOURCES) assert.ok(costs.some((c) => c.resources[r.id]), `${r.id} không dùng vào đâu`);
});

test('bản đồ: mọi điểm khai thác có loại hợp lệ, id không trùng, vùng nào cũng có di vật', () => {
  const ids = new Set();
  for (const realm of sh.EXPEDITION_REALMS) {
    assert.ok(realm.resourceNodes?.length >= 16, `${realm.mapId} thiếu điểm khai thác`);
    assert.ok(realm.resourceNodes.some((n) => n.kind === 'relic'), `${realm.mapId} thiếu di vật`);
    for (const n of realm.resourceNodes) {
      assert.ok(sh.RESOURCE_KINDS[n.kind], `${n.nodeId}: loại lạ ${n.kind}`);
      assert.ok(!ids.has(n.nodeId), `${n.nodeId} trùng`);
      ids.add(n.nodeId);
    }
  }
});

test('ảnh: mọi loại điểm khai thác và mọi món đều có ảnh', () => {
  let root = __dirname;
  while (!fs.existsSync(path.join(root, 'database-astral-expedition'))) root = path.dirname(root);
  const dir = path.join(root, 'database-astral-expedition');
  for (const kind of Object.keys(sh.RESOURCE_KINDS)) assert.ok(fs.existsSync(path.join(dir, 'overworld/nodes', `${kind}.png`)), kind);
  const icons = JSON.parse(fs.readFileSync(path.join(dir, 'ui/survival/icons.json'), 'utf8')).positions;
  for (const id of [...sh.SURVIVAL_RESOURCES.map((r) => r.id), ...sh.SURVIVAL_MEALS.map((m) => m.mealId), ...sh.SURVIVAL_TOOLS.map((t) => t.toolId), ...sh.SURVIVAL_GOODS.map((g) => g.goodId), 'satiety', 'warmth', 'stamina', 'dawn', 'day', 'dusk', 'night']) assert.ok(icons[id], `thiếu icon ${id}`);
});

// ---------------------------------------------------------------- thời gian

test('thời gian: tụt theo phút, đêm lạnh hơn ngày, vùng lạnh tụt nhanh hơn', async () => {
  const s = sh.freshSurvival(NOON);
  const day = sh.survivalAt(s, MAP, NOON + 2 * MIN);
  assert.ok(day.satiety < 100 && day.satiety > 98);
  const night = NOON + sh.WORLD_DAY_MS / 2;
  const cold = { ...s, updatedAt: night };
  assert.ok(sh.survivalAt(cold, MAP, night + 2 * MIN).warmth < day.warmth);
  assert.ok(sh.survivalAt(s, '02-everfrost-peaks', NOON + 2 * MIN).warmth < day.warmth);
  assert.ok(sh.survivalAt(s, '03-sunken-dunes', NOON + 2 * MIN).satiety < day.satiety);
  assert.equal(sh.survivalAt(s, '05-cinder-caldera', NOON + 2 * MIN).warmth, 100);
  // tính một lần hay nhiều lần nhỏ cho cùng kết quả (không lách được bằng cách bấm liên tục)
  let step = { ...s };
  for (let i = 1; i <= 60; i++) step = { ...step, ...sh.survivalAt(step, MAP, NOON + i * 10_000), updatedAt: NOON + i * 10_000 };
  const once = sh.survivalAt(s, MAP, NOON + 600_000);
  assert.ok(Math.abs(step.warmth - once.warmth) < 0.1 && Math.abs(step.satiety - once.satiety) < 0.1);
});

test('vắng mặt: dù một năm cũng chỉ mất tối đa 20 điểm mỗi thanh, Sức hồi đầy', () => {
  for (const realm of sh.EXPEDITION_REALMS) {
    const s = { ...sh.freshSurvival(NOON), stamina: 10 };
    const g = sh.survivalAt(s, realm.mapId, NOON + 365 * 86_400_000);
    assert.ok(g.satiety >= 100 - R.maxLossPerGap, realm.mapId);
    assert.ok(g.warmth >= 100 - R.maxLossPerGap, realm.mapId);
    assert.equal(g.stamina, 100);
  }
  const empty = { ...sh.freshSurvival(NOON), satiety: 0, warmth: 3 };
  const g = sh.survivalAt(empty, '02-everfrost-peaks', NOON + 86_400_000);
  assert.equal(g.satiety, 0);
  assert.equal(g.warmth, 0);
});

test('đồng hồ lùi không làm hỏng gì', async () => {
  const p = await profileAt(NOON, { satiety: 50 });
  act(p, { action: 'sync' }, NOON - 10 * MIN);
  assert.equal(p.survival.satiety, 50);
  assertSane(p);
});

// ---------------------------------------------------------------- hồ sơ cũ và dữ liệu bẩn

test('hồ sơ cũ: chưa có survival thì trận đấu không đổi; lần đầu chạm tới thì được 100/100/100', async () => {
  const { profile } = await service().getProfile('old_player');
  delete profile.survival;
  const opts = { battleId: 'b', battleSeed: 7, encounterKind: 'wild', targetId: Object.keys(sh.EXPEDITION_WILD_PACKS_BY_ID)[0], mapId: MAP };
  const base = sh.createBattleSession({ ...opts, profile: structuredClone(profile) });
  profile.survival = { ...sh.freshSurvival(NOON), satiety: 50, warmth: 50, stamina: 50 };
  const neutral = sh.createBattleSession({ ...opts, profile: structuredClone(profile) });
  delete base.createdAt; delete neutral.createdAt;
  assert.deepEqual(neutral, base, 'mức trung bình phải giống hệt khi không có sinh tồn');
  delete profile.survival;
  act(profile, { action: 'sync' });
  assert.deepEqual([profile.survival.satiety, profile.survival.warmth, profile.survival.stamina], [100, 100, 100]);
  for (const hook of [(p) => onSurvivalRest(p, NOON), (p) => onSurvivalBattleEnd(p, NOON, true)]) {
    delete profile.survival;
    hook(profile);
    assertSane(profile);
  }
});

test('dữ liệu bẩn trong hồ sơ được làm sạch, không ra số âm hay NaN', async () => {
  const p = await profileAt();
  p.survival = {
    satiety: -40, warmth: 'abc', stamina: 900, updatedAt: 'x', resources: { wood: -3, stone: 2.9, ore: 1e9, lạ: 5, herb: null }, goods: { grilled_fish: 99, nope: 3, tool_axe: 7 },
    harvested: { a: 'b' }, camp: { kitchen: 12, castle: 3 }, meal: { mealId: 'nope', battlesLeft: 5 }, ops: [1, 'x', null],
  };
  act(p, { action: 'sync' });
  assertSane(p);
  assert.deepEqual(p.survival.resources, { stone: 2, ore: R.resourceCap });
  assert.deepEqual(p.survival.goods, { grilled_fish: R.dishCap, tool_axe: 3 });
  assert.deepEqual(p.survival.camp, { kitchen: 3 });
  assert.equal(p.survival.meal, undefined);
  for (const bad of [undefined, null, {}, 5, 'x', []]) {
    const q = { ...p, survival: bad };
    assert.doesNotThrow(() => act(q, { action: 'sync' }));
    assertSane(q);
  }
});

// ---------------------------------------------------------------- khai thác

test('khai thác: nhận nguyên liệu, tốn Sức, phát tín hiệu nhiệm vụ, phải chờ hồi', async () => {
  const p = await profileAt();
  const node = nodeOf('wood');
  const out = act(p, { action: 'harvest', mapId: MAP, nodeId: node.nodeId });
  assert.ok(out.gained.wood >= 1);
  assert.deepEqual(out.signals, [{ kind: 'harvest', resourceId: 'wood', amount: out.gained.wood }]);
  assert.equal(p.survival.resources.wood, out.gained.wood);
  assert.equal(p.survival.stamina, 100 - sh.RESOURCE_KINDS.wood.stamina);
  refuse(() => act(p, { action: 'harvest', mapId: MAP, nodeId: node.nodeId }, NOON + 1), /chưa hồi/);
  refuse(() => act(p, { action: 'harvest', mapId: MAP, nodeId: node.nodeId }, NOON + sh.RESOURCE_KINDS.wood.cooldownMin * MIN - 1));
  assert.ok(act(p, { action: 'harvest', mapId: MAP, nodeId: node.nodeId }, NOON + sh.RESOURCE_KINDS.wood.cooldownMin * MIN).gained.wood >= 1);
  assertSane(p);
});

test('khai thác: sai vùng, sai điểm, đầu vào bẩn đều bị từ chối và không đổi hồ sơ', async () => {
  const p = await profileAt();
  const other = nodeOf('wood', '02-everfrost-peaks') ?? sh.EXPEDITION_REALMS_BY_ID['02-everfrost-peaks'].resourceNodes[0];
  const before = JSON.stringify(p.survival);
  for (const body of [
    { mapId: '02-everfrost-peaks', nodeId: other.nodeId }, { mapId: MAP, nodeId: other.nodeId }, { mapId: MAP, nodeId: 'nope' }, { mapId: MAP }, {},
    { mapId: '__proto__', nodeId: 'x' }, { mapId: 'constructor', nodeId: 'name' }, { mapId: MAP, nodeId: { x: 1 } }, { mapId: [MAP], nodeId: [nodeOf('wood').nodeId] },
  ]) refuse(() => act(p, { action: 'harvest', ...body }));
  assert.equal(JSON.stringify(p.survival), before);
});

test('khai thác: điểm sau Gác Cổng chỉ mở khi đã hạ', async () => {
  const p = await profileAt();
  const realm = sh.EXPEDITION_REALMS_BY_ID[MAP];
  const gk = realm.gatekeeperIds[0];
  const orig = realm.resourceNodes;
  try {
    realm.resourceNodes = [...orig, { nodeId: 'test_locked', kind: 'stone', x: 1, y: 1, requiresGatekeepers: [gk] }];
    p.clearedGatekeepers = [];
    refuse(() => act(p, { action: 'harvest', mapId: MAP, nodeId: 'test_locked' }), /Cần hạ/);
    p.clearedGatekeepers = [gk];
    assert.ok(act(p, { action: 'harvest', mapId: MAP, nodeId: 'test_locked' }).gained.stone >= 1);
  } finally {
    realm.resourceNodes = orig;
  }
});

test('khai thác: mọi điểm thật trên bản đồ khoá và mở đúng theo Gác Cổng', async () => {
  const base = await profileAt();
  for (const realm of sh.EXPEDITION_REALMS) {
    for (const node of realm.resourceNodes) {
      const need = node.requiresGatekeepers ?? [];
      for (const gk of need) assert.ok(realm.gatekeeperIds.includes(gk), `${node.nodeId}: Gác Cổng lạ ${gk}`);
      const go = (cleared) => act({ ...structuredClone(base), currentMapId: realm.mapId, clearedGatekeepers: cleared }, { action: 'harvest', mapId: realm.mapId, nodeId: node.nodeId });
      if (need.length) refuse(() => go([]), /Cần hạ/);
      assert.ok(Object.keys(go([...need]).gained).length, node.nodeId);
    }
    // vùng nào cũng có chỗ khai thác ngay từ đầu
    assert.ok(realm.resourceNodes.some((n) => !n.requiresGatekeepers?.length), realm.mapId);
  }
});

test('khai thác: hết Sức vẫn lấy được 1 (không chặn cứng), túi đầy thì báo và không mất Sức', async () => {
  const p = await profileAt(NOON, { stamina: 0 });
  const out = act(p, { action: 'harvest', mapId: MAP, nodeId: nodeOf('stone').nodeId }, NOON, () => 0);
  assert.deepEqual(out.gained, { stone: 1 });
  assert.equal(p.survival.stamina, 0);
  const q = await profileAt(NOON, { resources: { wood: R.resourceCap } });
  refuse(() => act(q, { action: 'harvest', mapId: MAP, nodeId: nodeOf('wood').nodeId }), /đầy/);
  assert.equal(q.survival.stamina, 100);
  assert.deepEqual(q.survival.harvested, {});
});

test('khai thác: dụng cụ cho nhiều hơn, tốn ít Sức hơn, dễ gặp đồ hiếm hơn; di vật theo vùng', async () => {
  const bare = sh.freshSurvival(NOON);
  const tooled = { ...bare, goods: { tool_axe: 3 } };
  const k = sh.RESOURCE_KINDS.wood;
  assert.ok(sh.rollHarvest(tooled, k, MAP, 'dusk', mid).gained.wood > sh.rollHarvest(bare, k, MAP, 'dusk', mid).gained.wood);
  assert.ok(sh.harvestStaminaCost(tooled, k) < sh.harvestStaminaCost(bare, k));
  assert.ok(sh.harvestRareChance(tooled, k, 'dusk') > sh.harvestRareChance(bare, k, 'dusk'));
  assert.ok(sh.harvestRareChance(bare, k, k.bestPhase) > sh.harvestRareChance(bare, k, 'dusk'));
  for (const realm of sh.EXPEDITION_REALMS) {
    const p = await profileAt();
    p.currentMapId = realm.mapId;
    p.clearedGatekeepers = [...realm.gatekeeperIds]; // di vật có thể nằm sau Gác Cổng
    const out = act(p, { action: 'harvest', mapId: realm.mapId, nodeId: nodeOf('relic', realm.mapId).nodeId });
    assert.deepEqual(Object.keys(out.gained), [sh.REALM_RELIC[realm.mapId]]);
  }
});

// ---------------------------------------------------------------- nấu ăn

test('nấu rồi ăn: trừ đúng nguyên liệu, có hiệu lực đúng số trận rồi hết', async () => {
  const p = await profileAt(NOON, { satiety: 40, resources: { fish: 2, wood: 1 } });
  const out = act(p, { action: 'cook', recipeId: 'grilled_fish', count: 1 });
  assert.deepEqual(out.signals, [{ kind: 'craft', recipeId: 'grilled_fish' }]);
  assert.deepEqual(p.survival.resources, {});
  assert.equal(p.survival.goods.grilled_fish, 1);
  act(p, { action: 'eat', itemId: 'grilled_fish' });
  assert.equal(p.survival.goods.grilled_fish, undefined);
  assert.equal(p.survival.satiety, 40 + sh.SURVIVAL_MEALS_BY_ID.grilled_fish.satiety);
  assert.deepEqual(p.survival.meal, { mealId: 'grilled_fish', battlesLeft: 3 });
  for (const left of [2, 1]) {
    onSurvivalBattleEnd(p, NOON, true);
    assert.equal(p.survival.meal.battlesLeft, left);
  }
  onSurvivalBattleEnd(p, NOON, false);
  assert.equal(p.survival.meal, undefined);
  refuse(() => act(p, { action: 'eat', itemId: 'grilled_fish' }), /Không còn/);
  assertSane(p);
});

test('nấu: thiếu nguyên liệu, thiếu Bếp, số lượng bậy, đầy túi đều bị từ chối', async () => {
  const p = await profileAt(NOON, { resources: { fish: 1, wood: 1 } });
  const before = JSON.stringify(p.survival);
  refuse(() => act(p, { action: 'cook', recipeId: 'grilled_fish' }), /Còn thiếu: Cá tươi ×1/);
  for (const count of [0, -1, 1.5, 6, NaN, Infinity, '2', null, {}, [1]]) refuse(() => act(p, { action: 'cook', recipeId: 'grilled_fish', count }), /Số lượng/);
  for (const recipeId of ['nope', '__proto__', 'constructor', null, 3, ['grilled_fish']]) refuse(() => act(p, { action: 'cook', recipeId }));
  assert.equal(JSON.stringify(p.survival), before);
  const q = await profileAt(NOON, { resources: rich() });
  refuse(() => act(q, { action: 'cook', recipeId: 'honey_cake' }), /Bếp cấp 1/);
  refuse(() => act(q, { action: 'cook', recipeId: 'homefire_feast' }), /Bếp cấp 3/);
  q.survival.goods.grilled_fish = R.dishCap;
  refuse(() => act(q, { action: 'cook', recipeId: 'grilled_fish' }), /Chỉ mang được/);
  assert.deepEqual(q.survival.resources, rich());
});

// ---------------------------------------------------------------- chế tạo, dựng trại

test('chế tạo: dụng cụ lên cấp theo Xưởng, đồ dùng nhanh, vật phẩm trận', async () => {
  const p = await profileAt(NOON, { resources: rich(), satiety: 50, warmth: 50, stamina: 50 });
  act(p, { action: 'craft', recipeId: 'tool_axe', expectedLevel: 0 });
  assert.equal(p.survival.goods.tool_axe, 1);
  refuse(() => act(p, { action: 'craft', recipeId: 'tool_axe', expectedLevel: 1 }), /Xưởng cấp 1/);
  p.survival.camp.workshop = 2;
  act(p, { action: 'craft', recipeId: 'tool_axe', expectedLevel: 1 });
  act(p, { action: 'craft', recipeId: 'tool_axe', expectedLevel: 2 });
  refuse(() => act(p, { action: 'craft', recipeId: 'tool_axe', expectedLevel: 3 }), /cao nhất/);
  act(p, { action: 'craft', recipeId: 'hand_warmer', count: 2 });
  act(p, { action: 'eat', itemId: 'hand_warmer' });
  assert.equal(p.survival.warmth, 50 + sh.SURVIVAL_GOODS_BY_ID.hand_warmer.warmth);
  refuse(() => act(p, { action: 'craft', recipeId: 'dried_ration' }), /Giá sấy/);
  p.survival.warmth = 100;
  refuse(() => act(p, { action: 'eat', itemId: 'hand_warmer' }), /đầy rồi/);
  assert.equal(p.survival.goods.hand_warmer, 1);
  p.supplies = { tonic: 0, spark: 0, revive: 30 };
  act(p, { action: 'craft', recipeId: 'craft_tonic', count: 3 });
  assert.equal(p.supplies.tonic, 3);
  refuse(() => act(p, { action: 'craft', recipeId: 'craft_revive' }), /Chỉ mang được/);
  assertSane(p);
});

test('dựng trại: lên từng cấp, mở món, không vượt cấp 3', async () => {
  const p = await profileAt(NOON, { resources: rich() });
  for (const b of sh.CAMP_BUILDINGS) {
    for (let lv = 0; lv < 3; lv++) {
      p.survival.resources = rich();
      const out = act(p, { action: 'build', buildingId: b.buildingId, expectedLevel: lv });
      assert.deepEqual(out.signals, [{ kind: 'craft', recipeId: b.buildingId }]);
      assert.equal(p.survival.camp[b.buildingId], lv + 1);
    }
    refuse(() => act(p, { action: 'build', buildingId: b.buildingId, expectedLevel: 3 }), /cao nhất/);
  }
  p.survival.resources = rich();
  act(p, { action: 'cook', recipeId: 'homefire_feast' });
  assert.equal(act(p, { action: 'eat', itemId: 'homefire_feast' }) && p.survival.meal.battlesLeft, 4, 'Bếp cấp 2 trở lên cộng 1 trận');
  for (const body of [{ buildingId: 'castle', expectedLevel: 0 }, { buildingId: '__proto__', expectedLevel: 0 }, {}]) refuse(() => act(p, { action: 'build', ...body }));
  assertSane(p);
});

test('vườn và giá sấy: ra theo giờ máy chủ, có trần, thu hai lần không được gấp đôi', async () => {
  const p = await profileAt(NOON, { resources: rich() });
  act(p, { action: 'build', buildingId: 'rack', expectedLevel: 0 });
  act(p, { action: 'build', buildingId: 'garden', expectedLevel: 0 });
  p.survival.resources = {};
  refuse(() => act(p, { action: 'collect', buildingId: 'rack' }), /chưa có gì/);
  const later = NOON + 20 * MIN;
  assert.deepEqual(act(p, { action: 'collect', buildingId: 'rack' }, later).gained, { dried_ration: 1 });
  refuse(() => act(p, { action: 'collect', buildingId: 'rack' }, later), /chưa có gì/);
  // 5 phút dư được giữ lại cho phần sau
  assert.deepEqual(act(p, { action: 'collect', buildingId: 'rack' }, NOON + 30 * MIN).gained, { dried_ration: 1 });
  const year = NOON + 365 * 86_400_000;
  assert.deepEqual(act(p, { action: 'collect', buildingId: 'rack' }, year).gained, { dried_ration: 2 });
  refuse(() => act(p, { action: 'collect', buildingId: 'rack' }, year));
  assert.deepEqual(act(p, { action: 'collect', buildingId: 'garden' }, year).gained, { herb: 4 });
  refuse(() => act(p, { action: 'collect', buildingId: 'kitchen' }));
  assertSane(p);
});

// ---------------------------------------------------------------- gửi lặp

test('gửi lặp: cùng mã thao tác chỉ tính một lần; cấp mong đợi sai thì từ chối', async () => {
  const p = await profileAt(NOON, { resources: rich() });
  act(p, { action: 'cook', recipeId: 'grilled_fish', reqId: 'op-1' });
  const after = JSON.stringify(p.survival);
  const again = act(p, { action: 'cook', recipeId: 'grilled_fish', reqId: 'op-1' });
  assert.deepEqual(again.signals, []);
  assert.equal(JSON.stringify(p.survival), after);
  act(p, { action: 'cook', recipeId: 'grilled_fish', reqId: 'op-2' });
  assert.equal(p.survival.goods.grilled_fish, 2);
  act(p, { action: 'build', buildingId: 'tent', expectedLevel: 0 });
  refuse(() => act(p, { action: 'build', buildingId: 'tent', expectedLevel: 0 }), /vừa thay đổi/);
  refuse(() => act(p, { action: 'craft', recipeId: 'tool_rod', expectedLevel: 2 }), /vừa thay đổi/);
  // thao tác hỏng không chiếm mã, sửa xong gửi lại được
  p.survival.resources = {};
  refuse(() => act(p, { action: 'cook', recipeId: 'grilled_fish', reqId: 'op-3' }));
  p.survival.resources = rich();
  act(p, { action: 'cook', recipeId: 'grilled_fish', reqId: 'op-3' });
  assert.equal(p.survival.goods.grilled_fish, 3);
  for (const reqId of ['', 5, {}, 'x'.repeat(81)]) refuse(() => act(p, { action: 'sync', reqId }));
  for (let i = 0; i < 40; i++) act(p, { action: 'eat', itemId: 'trail_tea', reqId: `n${i}` }, NOON, mid, (p.survival.goods.trail_tea = 1, p.survival.stamina = 10));
  assert.ok(p.survival.ops.length <= 12);
});

test('hành động lạ bị từ chối', async () => {
  const p = await profileAt();
  for (const body of [{}, { action: 'nope' }, { action: 5 }, { action: '__proto__' }, null, 'x', []]) refuse(() => act(p, body));
});

// ---------------------------------------------------------------- nghỉ và trận

test('nghỉ ở lửa trại: ấm đầy, hồi Sức theo Lều, có bát cháo chung; không làm tụt thanh nào', async () => {
  const p = await profileAt(NOON, { satiety: 5, warmth: 2, stamina: 10 });
  onSurvivalRest(p, NOON);
  assert.deepEqual([p.survival.satiety, p.survival.warmth, p.survival.stamina], [R.restSatietyFloor, 100, 10 + R.restStamina]);
  const q = await profileAt(NOON, { satiety: 90, stamina: 0, camp: { tent: 3 } });
  onSurvivalRest(q, NOON);
  assert.deepEqual([q.survival.satiety, q.survival.stamina], [90, 100]);
});

test('sau trận: thắng được Tàn lửa, thua thì tỉnh dậy bên lửa; không bao giờ âm', async () => {
  const p = await profileAt(NOON, { satiety: 0, warmth: 0, stamina: 0 });
  onSurvivalBattleEnd(p, NOON, true);
  assert.equal(p.survival.resources.ember, 1);
  onSurvivalBattleEnd(p, NOON, false);
  assert.equal(p.survival.resources.ember, 1);
  assert.equal(p.survival.warmth, R.defeatWarmthFloor);
  p.survival.resources.ember = R.resourceCap;
  onSurvivalBattleEnd(p, NOON, true);
  assert.equal(p.survival.resources.ember, R.resourceCap);
  assertSane(p);
});

// ---------------------------------------------------------------- đợt 013: dễ hơn một chút

/** Tốc độ tụt mỗi phút trước đợt 013, theo thứ tự No / Ấm ngày / Ấm đêm. */
const DRAIN_BEFORE_013 = {
  meadow: [0.45, 0.15, 0.4], snow: [0.5, 0.8, 1.2], desert: [0.75, 0.1, 0.9], underwater: [0.5, 0.6, 0.7],
  volcano: [0.75, 0, 0.2], night: [0.5, 0.7, 1.0], aurora: [0.5, 0.8, 1.1],
};

test('đợt 013: No và Ấm tụt chậm hơn 35–45% so với trước, phạt nhẹ đi một nửa, nghỉ hồi nhiều hơn', () => {
  const bare = sh.freshSurvival(NOON);
  for (const realm of sh.EXPEDITION_REALMS) {
    const d = sh.survivalDrain(bare, realm.mapId);
    const before = DRAIN_BEFORE_013[realm.theme];
    assert.ok(before, `thiếu số cũ của ${realm.theme}`);
    [d.satiety, d.warmthDay, d.warmthNight].forEach((now, i) => {
      if (before[i] === 0) return assert.equal(now, 0);
      const slower = 1 - now / before[i];
      assert.ok(slower >= 0.35 && slower <= 0.45, `${realm.mapId} chỉ số ${i}: chậm hơn ${Math.round(slower * 100)}%`);
    });
  }
  assert.ok(R.lowPenalty <= 0.02 && R.emptyPenalty <= 0.04, 'phạt cũ là 4% và 8%');
  assert.ok(R.restSatietyFloor >= R.warnAt + 15, 'nghỉ xong phải còn xa mức báo trước');
  assert.ok(R.restStamina > 40 && sh.restStaminaGain(bare) === R.restStamina);
  assert.ok(R.battleStamina < 4 && R.battleSatiety < 1);
  // món cơ bản rẻ hơn: không món nào bên lửa trại cần quá 2 phần một nguyên liệu
  for (const m of sh.SURVIVAL_MEALS.filter((x) => x.kitchen === 0)) for (const [id, n] of Object.entries(m.resources)) assert.ok(n <= 2, `${m.mealId} cần ${n} ${id}`);
  // đồ giữ ấm không cần đồ hiếm
  for (const [id] of Object.entries(sh.SURVIVAL_GOODS_BY_ID.hand_warmer.resources)) assert.equal(sh.SURVIVAL_RESOURCES_BY_ID[id].tier, 'common', id);
});

test('đợt 013: sau trận, thắng tốn rất ít, thua thì tỉnh dậy với ba thanh không dưới mức sàn và không tụt thanh nào', () => {
  for (const v of [0, 5, 20, 44, 60, 100]) {
    const g = { satiety: v, warmth: v, stamina: v };
    const win = sh.afterBattleGauges(g, true);
    assert.equal(win.warmth, v);
    assert.ok(v - win.satiety <= R.battleSatiety + 1e-9 && v - win.stamina <= R.battleStamina + 1e-9);
    assert.ok(win.satiety >= 0 && win.stamina >= 0);
    const lose = sh.afterBattleGauges(g, false);
    assert.ok(lose.satiety >= Math.max(v, R.defeatSatietyFloor) && lose.warmth >= Math.max(v, R.defeatWarmthFloor) && lose.stamina >= Math.max(v, R.defeatStaminaFloor), JSON.stringify(lose));
    // mức sàn khi thua đều trên mức thấp: thua không đẩy người chơi vào vòng đói, lạnh, thua tiếp
    for (const k of ['satiety', 'warmth', 'stamina']) assert.ok(lose[k] >= R.warnAt, `${k} = ${lose[k]}`);
  }
});

test('đợt 013: báo trước ít nhất 10 phút trước khi xuống mức thấp, ở mọi vùng, ngày cũng như đêm', () => {
  const fresh = sh.freshSurvival(NOON);
  assert.deepEqual(sh.survivalWarnings(fresh, MAP, NOON), [], 'đầy thì không báo gì');
  for (const realm of sh.EXPEDITION_REALMS) {
    for (const start of [NOON, NOON + sh.WORLD_DAY_MS / 2]) {
      // máy chủ tính lại từng phút (giống khi đang chơi), nên trần vắng mặt không che mất đoạn tụt
      let s = { ...sh.freshSurvival(start), satiety: 60, warmth: 60, stamina: 60 };
      const first = {};
      for (let m = 0; m <= 600; m++) {
        const now = start + m * MIN;
        s = { ...s, ...sh.survivalAt(s, realm.mapId, now), updatedAt: now };
        const g = s;
        for (const w of sh.survivalWarnings(s, realm.mapId, now)) first[`${w.id}:${w.level}`] ??= m;
        for (const id of ['satiety', 'warmth']) {
          if (g[id] < R.lowAt && first[`${id}:low`] === undefined) assert.fail(`${realm.mapId}: ${id} thấp mà không báo`);
        }
      }
      for (const id of ['satiety', 'warmth']) {
        const low = first[`${id}:low`];
        if (low === undefined) continue; // chưa tụt tới (vùng nóng, hoặc chênh trần vắng mặt)
        assert.ok(first[`${id}:soon`] !== undefined && low - first[`${id}:soon`] >= 10, `${realm.mapId} ${id}: báo trước ${low - (first[`${id}:soon`] ?? low)} phút`);
      }
    }
  }
  const low = sh.survivalWarnings({ ...fresh, satiety: 10, warmth: 30, stamina: 35 }, MAP, NOON);
  assert.deepEqual(low.map((w) => `${w.id}:${w.level}`), ['satiety:low', 'warmth:soon', 'stamina:soon']);
  for (const w of low) assert.match(w.textVi, /lửa trại/, 'lời báo phải chỉ cách gỡ');
});

/**
 * Người mới, hai giờ đầu (theo sim-playtime: vùng 1 khoảng 66 phút, rồi sang vùng tuyết).
 * Chơi bình thường: cứ 3,5 phút một trận, thua một trận trong mỗi tám trận, KHÔNG nấu ăn lần nào.
 */
function firstTwoHours({ restEvery, start, traps }) {
  const p = { currentMapId: MAP, survival: { ...sh.freshSurvival(start) } };
  let worst = { satiety: 100, warmth: 100, stamina: 100 };
  let fights = 0;
  for (let m = 1; m <= 120; m++) {
    const now = start + m * MIN;
    p.currentMapId = m <= 66 ? MAP : '02-everfrost-peaks';
    sh.settleSurvival(p, now);
    for (const k of ['satiety', 'warmth', 'stamina']) worst[k] = Math.min(worst[k], p.survival[k]);
    if (m % 3.5 < 1) {
      // giữa hai trận: đi qua bẫy (máy chủ trừ Sức bằng đúng luật của agent 9) và khai thác một điểm
      if (traps) {
        sh.applyHazardHits(p.survival, traps);
        p.survival.stamina = Math.max(0, p.survival.stamina - sh.harvestStaminaCost(p.survival, sh.RESOURCE_KINDS.berry));
      }
      fights += 1;
      Object.assign(p.survival, sh.afterBattleGauges(p.survival, fights % 8 !== 0));
      if (restEvery && fights % restEvery === 0) Object.assign(p.survival, sh.restedGauges(p.survival));
    }
  }
  return worst;
}

test('đợt 013: người mới không bị kẹt vòng đói, lạnh trong 2 giờ đầu, kể cả không nấu ăn', () => {
  for (let k = 0; k < 24; k++) {
    const start = NOON + k * (sh.WORLD_DAY_MS / 24); // thử mọi giờ bắt đầu trong ngày
    // biết nghỉ ở lửa trại (cứ 6 trận một lần, thưa hơn mức 4 trận của sim-playtime): No và Ấm không xuống tới mức thấp
    const rested = firstTwoHours({ restEvery: 6, start });
    assert.ok(rested.satiety >= R.warnAt && rested.warmth >= R.warnAt, `nghỉ đều, bắt đầu giờ ${k}: ${JSON.stringify(rested)}`);
    // quên nghỉ cả hai giờ: vẫn không chạm mức rỗng
    const never = firstTwoHours({ restEvery: 0, start });
    assert.ok(never.satiety > R.emptyAt && never.warmth > R.emptyAt, `không nghỉ, bắt đầu giờ ${k}: ${JSON.stringify(never)}`);
  }
});

test('đợt 013: người mới đi đường phụ nhiều bẫy vẫn không bị kẹt vòng mệt nếu biết nghỉ ở lửa trại', () => {
  // bi quan: giữa MỖI hai trận đều trúng một hòn đá rơi, một lần mạch phun, bốn nhịp bụi gai, và khai thác một điểm
  const traps = { rockfall: 1, geyser: 1, thorns: 4 };
  for (let k = 0; k < 24; k += 3) {
    const start = NOON + k * (sh.WORLD_DAY_MS / 24);
    // nghỉ theo nhịp của sim-playtime (cứ 4 trận): Sức không xuống tới mức báo trước
    const usual = firstTwoHours({ restEvery: 4, start, traps });
    assert.ok(usual.stamina >= R.warnAt, `nghỉ mỗi 4 trận, bắt đầu giờ ${k}: Sức thấp nhất ${usual.stamina}`);
    // nghỉ thưa hơn (cứ 6 trận): có lúc hơi mệt (đo được khoảng 24, phạt phòng thủ 2%), nhưng không bao giờ chạm mức rỗng
    const sparse = firstTwoHours({ restEvery: 6, start, traps });
    assert.ok(sparse.stamina > R.emptyAt + 10, `nghỉ mỗi 6 trận, bắt đầu giờ ${k}: Sức thấp nhất ${sparse.stamina}`);
    assert.ok(sparse.satiety >= R.warnAt && sparse.warmth >= R.warnAt, JSON.stringify(sparse));
  }
  // bẫy không bao giờ tự kéo Sức xuống dưới mức sàn của luật bẫy
  const g = { stamina: 12, warmth: 50 };
  sh.applyHazardHits(g, { rockfall: 40, geyser: 40, thorns: 40 });
  assert.equal(g.stamina, sh.HAZARD_RULES.staminaFloor);
  assert.ok(sh.HAZARD_RULES.staminaFloor > R.emptyAt, 'mức sàn của bẫy phải trên mức rỗng');
});

test('đợt 013: vùng nào cũng nấu được món cơ bản và làm được Túi sưởi ngay từ đầu, không cần hạ Gác Cổng', () => {
  for (const realm of sh.EXPEDITION_REALMS) {
    const zones = sh.EXPEDITION_ZONES.filter((z) => z.mapId === realm.mapId);
    const kinds = new Set([...realm.resourceNodes.filter((n) => !n.requiresGatekeepers?.length), ...zones.flatMap((z) => z.spec.resourceNodes ?? [])].map((n) => n.kind));
    const can = (cost) => Object.keys(cost.resources).every((id) => kinds.has(id));
    assert.ok(sh.SURVIVAL_MEALS.some((m) => m.kitchen === 0 && can(m)), `${realm.mapId}: không nấu được món nào`);
    assert.ok(can(sh.SURVIVAL_GOODS_BY_ID.hand_warmer), `${realm.mapId}: không làm được Túi sưởi`);
  }
});

const unit = () => ({
  unitUid: 'u', side: 'party', templateId: 'x', nameVi: 'x', element: 'Pyre', hp: 1000, maxHp: 1000, atk: 200, def: 150, spd: 100, critRate: 0.1, critDmg: 1.5, eva: 0.05,
  ap: 3, breakGauge: 0, maxBreak: 100, staggerTurns: 0, shieldHp: 0, spdBuffTurns: 0, vulnDebuffTurns: 0, actionValue: 100, phaseIndex: 1, breakShieldActive: false, alive: true, statuses: [], charmFx: { thorns: 0.1 },
});

test('applySurvivalToParty: tất định, không sửa hồ sơ, thưởng và phạt trong giới hạn', async () => {
  const levels = [0, 5, 8, 20, 25, 50, 70, 100];
  const meals = [undefined, ...sh.SURVIVAL_MEALS.map((m) => m.mealId)];
  for (const satiety of levels) for (const warmth of levels) for (const mealId of meals) {
    const survival = { ...sh.freshSurvival(NOON), satiety, warmth, stamina: levels[(satiety + warmth) % levels.length], ...(mealId ? { meal: { mealId, battlesLeft: 1 } } : {}) };
    const profile = { survival };
    const snap = JSON.stringify(profile);
    const a = [unit(), unit()];
    const b = [unit(), unit()];
    sh.applySurvivalToParty(profile, a);
    sh.applySurvivalToParty(JSON.parse(snap), b);
    assert.deepEqual(a, b);
    assert.equal(JSON.stringify(profile), snap);
    const base = unit();
    for (const u of a) {
      for (const k of ['maxHp', 'atk', 'def', 'spd']) {
        assert.ok(Number.isInteger(u[k]) && u[k] >= base[k] * 0.9 && u[k] <= base[k] * 1.15, `${k} = ${u[k]}`);
      }
      assert.equal(u.hp, u.maxHp);
      assert.ok(u.ap >= 0 && u.ap <= 9 && u.shieldHp >= 0 && u.actionValue >= 1 && u.critRate <= 0.8 && u.eva <= 0.45);
    }
  }
});

test('applySurvivalToParty: món ăn tác dụng thật vào trận, không đụng hiệu ứng bùa của người khác', async () => {
  const run = (mealId, gauges = { satiety: 50, warmth: 50, stamina: 50 }) => {
    const u = unit();
    const fx = u.charmFx;
    sh.applySurvivalToParty({ survival: { ...sh.freshSurvival(NOON), ...gauges, meal: { mealId, battlesLeft: 2 } } }, [u]);
    assert.deepEqual(fx, { thorns: 0.1 }, 'không được sửa vào bảng gốc');
    return u;
  };
  assert.deepEqual(run('berry_porridge').statuses, [{ id: 'regen', stacks: 1, turns: 3 }]);
  assert.equal(run('grilled_fish').atk, 212);
  assert.equal(run('mushroom_soup').shieldHp, 100);
  assert.equal(run('herb_tea').ap, 4);
  assert.equal(run('smoked_fish').charmFx.thorns, 0.22);
  assert.equal(run('glow_skewer').actionValue, 70);
  assert.equal(run('homefire_feast').charmFx.revive_once, 0.2);
  const strong = unit();
  strong.charmFx = { revive_once: 0.3 };
  sh.applySurvivalToParty({ survival: { ...sh.freshSurvival(NOON), meal: { mealId: 'homefire_feast', battlesLeft: 1 } } }, [strong]);
  assert.equal(strong.charmFx.revive_once, 0.3, 'không cộng dồn hồi sinh');
  const gone = unit();
  sh.applySurvivalToParty({ survival: { ...sh.freshSurvival(NOON), satiety: 50, warmth: 50, stamina: 50, meal: { mealId: 'herb_tea', battlesLeft: 0 } } }, [gone]);
  assert.equal(gone.ap, 3, 'món đã hết trận thì không còn tác dụng');
  // mọi hiệu ứng `fx` phải là khoá mà engine thật sự đọc
  let root = __dirname;
  while (!fs.existsSync(path.join(root, 'shared/src/expedition'))) root = path.dirname(root);
  const dir = path.join(root, 'shared/src/expedition');
  const source = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'survival.ts' && f !== 'charms.ts').map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  for (const m of sh.SURVIVAL_MEALS) for (const k of Object.keys(m.effect.fx ?? {})) assert.ok(new RegExp(`['.]${k}\\b`).test(source), `${m.mealId}: engine không đọc ${k}`);
});

// ---------------------------------------------------------------- qua service

test('service: khai thác, nấu, ăn được lưu lại; hai yêu cầu cùng lúc chỉ ăn một lần', async () => {
  const svc = service();
  const id = 'sv_service';
  await svc.getProfile(id);
  const node = nodeOf('berry');
  const [a, b] = await Promise.allSettled([
    svc.survivalAction(id, { action: 'harvest', mapId: MAP, nodeId: node.nodeId }),
    svc.survivalAction(id, { action: 'harvest', mapId: MAP, nodeId: node.nodeId }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), ['fulfilled', 'rejected']);
  const { profile } = await svc.getProfile(id);
  assert.ok(profile.survival.resources.berry >= 1);
  assertSane(profile);
  const rested = await svc.reachAnchor(id, { mapId: MAP, anchorId: sh.EXPEDITION_REALMS_BY_ID[MAP].restAnchors[0].anchorId });
  assert.equal(rested.survival.warmth, 100);
});

test('đợt 013: bảng Chương mới giải thích đủ 6 loại bẫy mới, mỗi loại xuất hiện ở ít nhất một chương', () => {
  let root = __dirname;
  while (!fs.existsSync(path.join(root, 'client/src/expedition'))) root = path.dirname(root);
  const src = fs.readFileSync(path.join(root, 'client/src/expedition/chapter-tips.tsx'), 'utf8');
  const table = src.slice(src.indexOf('HAZARD_TIPS_VI'), src.indexOf('HAZARD_SAFE_VI'));
  const used = [...src.matchAll(/hazards: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
  for (const kind of ['ice', 'thorns', 'rockfall', 'geyser', 'dark', 'heat']) {
    assert.match(table, new RegExp(`\\b${kind}: \\{ icon: '[^']+', head: '[^']+', text: '[^']{12,}' \\}`), `thiếu lời giải thích cho ${kind}`);
    assert.ok(used.includes(kind), `không chương nào nhắc tới ${kind}`);
  }
  for (const kind of used) assert.match(table, new RegExp(`\\b${kind}: \\{`), `chương nhắc bẫy lạ ${kind}`);
});
