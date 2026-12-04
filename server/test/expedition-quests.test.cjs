const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const S = require('../dist/shared/src/index.js');
const { runQuestAction } = require('../dist/server/src/game/expedition/expedition-quests.js');

const NOW = 1_800_000_000_000;
const MAPS = S.EXPEDITION_REALMS.map((r) => r.mapId);

function profile(over = {}) {
  return {
    playerId: 'q', version: 1, currentMapId: MAPS[0], pos: { x: 1, y: 1 }, lastRestAnchorId: '', unlockedMaps: [MAPS[0]],
    clearedGatekeepers: [], clearedBosses: [], openedChests: [], activeParty: ['gustave_blade', 'celine_prism', 'bastian_aegis'],
    heroes: {}, astralSeal: 0, starlightToken: 0, expCrystal: 0, pity: { totalPulls: 0, ssrPityCount: 0, srPityCount: 0 },
    summonHistory: [], updatedAt: 0, ...over,
  };
}
/** Giống ExpeditionService.questAction: chạy hành động rồi chuyển tín hiệu. */
function act(p, body) {
  const out = runQuestAction(p, body, NOW);
  return [...(out.updates ?? []), ...(out.signals ?? []).flatMap((s) => S.questSignal(p, s, NOW))];
}
const st = (p, id) => S.questStatus(p, id);
/** Đi tới vùng gốc, hoặc tới khu con (giống ExpeditionService.enterZone: ghi nơi đứng, ghi đã tới, báo tín hiệu). */
const go = (p, mapId, zoneId) => {
  if (!p.unlockedMaps.includes(mapId)) p.unlockedMaps.push(mapId);
  p.currentMapId = mapId;
  delete p.currentZoneId;
  S.questSignal(p, { kind: 'enter', mapId }, NOW);
  if (!zoneId) return;
  p.currentZoneId = zoneId;
  p.visitedZones = [...new Set([...(p.visitedZones ?? []), zoneId])];
  S.questSignal(p, { kind: 'zone', zoneId, mapId }, NOW);
};
const goNpc = (p, npcId) => { const n = S.EXPEDITION_NPCS_BY_ID[npcId]; go(p, n.mapId, n.zoneId); };
/** Tới bia như người chơi thật: bia khoá sau câu đố hay Quán Quân thì giải hay hạ trước. */
const goLore = (p, loreId) => {
  const l = S.EXPEDITION_LORE_BY_ID[loreId];
  go(p, l.mapId, l.zoneId);
  const spot = S.areaSpecOf(p).loreSpots?.find((x) => x.loreId === loreId);
  for (const id of spot?.requiresPuzzles ?? []) if (!(p.solvedPuzzles ?? []).includes(id)) solve(p, id, l.zoneId);
  if (spot?.requiresChampion && !(p.clearedChampions ?? []).includes(spot.requiresChampion)) { killChampion(p, spot.requiresChampion); go(p, l.mapId, l.zoneId); }
};
/** Một mốc giờ có đúng buổi cần. */
const timeOf = (phases) => { for (let t = NOW; t < NOW + S.WORLD_DAY_MS; t += 10_000) if (!phases || phases.includes(S.worldClock(t).phase)) return t; assert.fail('không có buổi này'); };
const solve = (p, puzzleId, zoneId) => { p.solvedPuzzles = [...new Set([...(p.solvedPuzzles ?? []), puzzleId])]; S.questSignal(p, { kind: 'puzzle', puzzleId, zoneId }, NOW); };
const openChest = (p, chestId) => { p.openedChests = [...new Set([...p.openedChests, chestId])]; S.questSignal(p, { kind: 'chest', chestId }, NOW); };
function killChampion(p, championId) {
  const z = S.EXPEDITION_ZONES.find((x) => x.champion?.championId === championId);
  go(p, z.mapId, z.zoneId);
  for (const q of z.puzzles.filter((x) => !x.optional)) solve(p, q.puzzleId, z.zoneId);
  p.clearedChampions = [...new Set([...(p.clearedChampions ?? []), championId])];
  S.questSignal(p, { kind: 'champion', championId, zoneId: z.zoneId }, NOW);
}
const rest = (p, mapId) => S.questSignal(p, { kind: 'rest', anchorId: S.EXPEDITION_REALMS_BY_ID[mapId].restAnchors[0].anchorId }, NOW);
function killBoss(p, mapId) {
  const bossId = S.EXPEDITION_REALMS_BY_ID[mapId].bossAltar.bossId;
  if (!p.clearedBosses.includes(bossId)) p.clearedBosses.push(bossId);
  return S.questSignal(p, { kind: 'defeat', encounterKind: 'boss', targetId: bossId, mapId, unitIds: [bossId] }, NOW);
}
function killGates(p, mapId) {
  for (const id of S.EXPEDITION_REALMS_BY_ID[mapId].gatekeeperIds) if (!p.clearedGatekeepers.includes(id)) p.clearedGatekeepers.push(id);
  S.questSignal(p, { kind: 'defeat', encounterKind: 'gatekeeper', targetId: 'x', mapId, unitIds: [] }, NOW);
}

test('dữ liệu: mọi tham chiếu của nhiệm vụ đều tồn tại', () => {
  const ids = S.EXPEDITION_QUESTS.map((q) => q.questId);
  assert.equal(new Set(ids).size, ids.length, 'questId trùng');
  assert.equal(S.EXPEDITION_QUESTS.filter((q) => q.kind === 'main').length, 8);
  assert.ok(ids.length >= 30, `cần ≥ 30 nhiệm vụ, có ${ids.length}`);
  const choiceIds = new Set();
  const champions = new Set(S.EXPEDITION_ZONES.map((z) => z.champion?.championId).filter(Boolean));
  const units = new Set(Object.keys(S.EXPEDITION_MONSTERS_BY_ID));
  const recipes = new Set([...S.SURVIVAL_MEALS.map((m) => m.mealId), ...S.SURVIVAL_GOODS.map((g) => g.goodId), ...S.SURVIVAL_SUPPLY_RECIPES.map((r) => r.recipeId)]);
  const condOk = (c, at) => {
    if (!c) return;
    for (const b of [c.boss, c.notBoss]) if (b) assert.ok(S.EXPEDITION_BOSSES_BY_ID[b], `${at}: Trùm ${b}`);
    if (c.gk) assert.ok(S.EXPEDITION_GATEKEEPERS_BY_ID[c.gk], `${at}: Gác Cổng ${c.gk}`);
    for (const q of [c.questDone, c.notQuestDone, c.questOn]) if (q) assert.ok(S.EXPEDITION_QUESTS_BY_ID[q], `${at}: nhiệm vụ ${q}`);
    if (c.hero) assert.ok(S.EXPEDITION_HEROES_BY_ID[c.hero], `${at}: anh hùng ${c.hero}`);
    for (const id of [c.champion, c.notChampion]) if (id) assert.ok(champions.has(id), `${at}: Quán Quân ${id}`);
    if (c.zone) assert.ok(S.EXPEDITION_ZONES_BY_ID[c.zone], `${at}: khu ${c.zone}`);
  };
  for (const q of S.EXPEDITION_QUESTS) {
    const at = q.questId;
    assert.ok(S.EXPEDITION_REALMS_BY_ID[q.mapId], at);
    for (const n of [q.giver, q.turnIn]) if (n) assert.ok(S.EXPEDITION_NPCS_BY_ID[n], `${at}: NPC ${n}`);
    if (q.kind === 'side') assert.ok(q.giver && q.turnIn && q.offer?.length && q.thanks?.length && q.remind?.length, `${at}: thiếu lời giao/nhắc/cảm ơn`);
    condOk(q.when, at);
    assert.ok(q.stages.length > 0, at);
    for (const s of q.stages) {
      condOk(s.skipIf, at);
      assert.ok(s.objectives.length > 0, at);
      for (const o of s.objectives) {
        if (o.npcId) assert.ok(S.EXPEDITION_NPCS_BY_ID[o.npcId], `${at}: NPC ${o.npcId}`);
        if (o.bossId) assert.ok(S.EXPEDITION_BOSSES_BY_ID[o.bossId], at);
        if (o.gkId) assert.ok(S.EXPEDITION_GATEKEEPERS_BY_ID[o.gkId], at);
        if (o.mapId) assert.ok(S.EXPEDITION_REALMS_BY_ID[o.mapId], at);
        if (o.championId) assert.ok(champions.has(o.championId), `${at}: ${o.championId}`);
        if (o.zoneId) {
          const z = S.EXPEDITION_ZONES_BY_ID[o.zoneId];
          assert.ok(z && z.mapId === q.mapId, `${at}: khu ${o.zoneId}`);
          if (o.kind === 'puzzle') assert.ok(z.puzzles.filter((x) => !x.optional).length >= o.count, `${at}: khu chỉ có ${z.puzzles.length} câu đố`);
          if (o.kind === 'chest') assert.ok(z.spec.chests.length >= o.count + 3, `${at}: khu chỉ có ${z.spec.chests.length} rương`);
          if (o.kind === 'rest') assert.ok(z.spec.restAnchors.length > 0, at);
        }
        // hạn giờ chỉ tính từ lúc nhận việc, nên phải nằm ở chặng đầu
        if (o.maxMinutes) assert.equal(q.stages.indexOf(s), 0, at);
        if (o.kind === 'lore' && o.ordered) assert.equal(new Set(o.loreIds.map((l) => S.EXPEDITION_LORE_BY_ID[l].zoneId)).size, 1, `${at}: bia đọc theo thứ tự phải cùng một khu`);
        if (o.loreIds) for (const l of o.loreIds) assert.ok(S.EXPEDITION_LORE_BY_ID[l], `${at}: bia ${l}`);
        if (o.resourceId) assert.ok(S.SURVIVAL_RESOURCES_BY_ID[o.resourceId], `${at}: ${o.resourceId}`);
        if (o.unitIds) for (const u of o.unitIds) assert.ok(units.has(u), `${at}: quái ${u}`);
        if (o.recipeIds) for (const r of o.recipeIds) assert.ok(recipes.has(r), `${at}: công thức ${r}`);
        if (o.choices) {
          assert.ok(o.choices.some((c) => !c.wrong), `${at}: phải có lựa chọn đi tiếp`);
          for (const c of o.choices) {
            for (const r of Object.keys(c.reward?.resources ?? {})) assert.ok(S.SURVIVAL_RESOURCES_BY_ID[r], `${at}: ${r}`);
            for (const r of Object.keys(c.reward?.materials ?? {})) assert.ok(S.MATERIALS[r], `${at}: ${r}`);
            if (c.reward) assert.ok(!c.wrong && c.set, `${at}: quà của lựa chọn chỉ dành cho lựa chọn có hệ quả`);
 assert.ok(!choiceIds.has(c.id), `choiceId trùng ${c.id}`); choiceIds.add(c.id); }
        }
      }
    }
    for (const m of Object.keys(q.reward.materials ?? {})) assert.ok(S.MATERIALS[m], `${at}: ${m}`);
    for (const r of Object.keys(q.reward.resources ?? {})) assert.ok(S.SURVIVAL_RESOURCES_BY_ID[r], `${at}: ${r}`);
    for (const r of Object.keys(q.reward.supplies ?? {})) assert.ok(S.BATTLE_SUPPLIES[r], `${at}: ${r}`);
  }
  for (const n of S.EXPEDITION_NPCS) {
    condOk(n.when, n.npcId);
    const script = S.npcScriptOf(n.npcId);
    assert.ok(script, `${n.npcId}: thiếu lời thoại`);
    assert.ok(!script.greet.at(-1).when, `${n.npcId}: câu chào cuối phải luôn khớp`);
    for (const g of script.greet) condOk(g.when, n.npcId);
    for (const t of script.topics) condOk(t.when, n.npcId);
    assert.equal(new Set(script.topics.map((t) => t.id)).size, script.topics.length);
  }
});

test('quái phải săn thật sự xuất hiện ở vùng của nhiệm vụ', () => {
  for (const q of S.EXPEDITION_QUESTS) {
    for (const o of q.stages.flatMap((s) => s.objectives)) {
      if (o.kind !== 'hunt') continue;
      if (q.zoneId) assert.fail(`${q.questId}: khu con không dùng nhiệm vụ săn`);
      const inPacks = new Set(S.EXPEDITION_WILD_PACKS.filter((w) => w.mapId === q.mapId).flatMap((w) => w.monsterIds));
      assert.ok(o.unitIds.some((u) => inPacks.has(u)), `${q.questId}: ${o.unitIds} không có trong đàn quái vùng`);
    }
  }
});

test('đồ phải mang và món phải nấu đều làm được ở vùng đó hoặc vùng trước', () => {
  for (const q of S.EXPEDITION_QUESTS) {
    const order = S.EXPEDITION_REALMS_BY_ID[q.mapId].order;
    const kinds = new Set(S.EXPEDITION_REALMS.filter((r) => r.order <= order).flatMap((r) => (r.resourceNodes ?? []).map((n) => n.kind)));
    for (const o of q.stages.flatMap((s) => s.objectives)) {
      if (o.kind === 'deliver' || o.kind === 'harvest') assert.ok(kinds.has(o.resourceId), `${q.questId}: không nhặt được ${o.resourceId}`);
      if (o.kind === 'craft') assert.ok(o.recipeIds.some((id) => S.SURVIVAL_MEALS.find((m) => m.mealId === id)?.kitchen === 0), `${q.questId}: cần món nấu được ngay từ bếp đầu`);
    }
  }
});

test('trận thật: mã quái trong trận khớp loài mà nhiệm vụ săn đếm', () => {
  for (const q of S.EXPEDITION_QUESTS) {
    for (const o of q.stages.flatMap((s) => s.objectives).filter((x) => x.kind === 'hunt')) {
      const tier = S.EXPEDITION_REALMS_BY_ID[q.mapId].order;
      const p = profile({ currentMapId: q.mapId, unlockedMaps: [...MAPS], quests: { [q.questId]: { status: 'active', stage: 0, counts: {}, startedAt: 1 } } });
      const enemyId = S.makeMonsterTemplate(o.unitIds[0], tier).enemyId;
      S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: q.mapId, unitIds: [enemyId] }, NOW);
      assert.equal(S.questView(p, q.questId).objectives[0].have, 1, `${q.questId}: ${enemyId}`);
      // quái gọi thêm và quái bỏ chạy không nằm trong unitIds: không được tính
      S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: q.mapId, unitIds: [] }, NOW);
      assert.equal(S.questView(p, q.questId).objectives[0].have, 1);
    }
  }
});

test('biến thể tính cho nhiệm vụ săn loài gốc: hạ Thỏ Vàng được tính như hạ thỏ', () => {
  const variants = S.EXPEDITION_MONSTERS.filter((m) => m.baseId);
  assert.ok(variants.length >= 14, 'phải có biến thể');
  for (const q of S.EXPEDITION_QUESTS) {
    for (const o of q.stages.flatMap((s) => s.objectives).filter((x) => x.kind === 'hunt')) {
      const v = variants.find((m) => o.unitIds.includes(m.baseId) && !o.unitIds.includes(m.monsterId));
      if (!v) continue;
      const tier = S.EXPEDITION_REALMS_BY_ID[q.mapId].order;
      const p = profile({ currentMapId: q.mapId, unlockedMaps: [...MAPS], quests: { [q.questId]: { status: 'active', stage: 0, counts: {}, startedAt: 1 } } });
      S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: q.mapId, unitIds: [S.makeMonsterTemplate(v.monsterId, tier).enemyId] }, NOW);
      assert.equal(S.questView(p, q.questId).objectives[0].have, 1, `${q.questId}: ${v.monsterId} phải tính cho ${v.baseId}`);
    }
  }
  // loài khác hẳn thì vẫn không được tính
  const q = S.EXPEDITION_QUESTS.find((x) => x.stages[0].objectives[0]?.kind === 'hunt' && x.stages[0].objectives[0].unitIds.includes('rabbit'));
  assert.ok(q, 'có nhiệm vụ săn thỏ');
  const p = profile({ currentMapId: q.mapId, unlockedMaps: [...MAPS], quests: { [q.questId]: { status: 'active', stage: 0, counts: {}, startedAt: 1 } } });
  S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: q.mapId, unitIds: [S.makeMonsterTemplate('golden_hare', 1).enemyId, S.makeMonsterTemplate('frost_lynx', 1).enemyId] }, NOW);
  assert.equal(S.questView(p, q.questId).objectives[0].have, 1);
});

test('dân cư: 4 chỗ mỗi vùng gốc, 3 ở khu hoang, tối đa 2 trong hầm; chỗ đứng và bia khớp bản đồ', () => {
  const root = path.resolve(__dirname, '../dist/../../../..');
  for (const spec of [...S.EXPEDITION_REALMS, ...S.EXPEDITION_ZONES.map((z) => z.spec)]) {
    const id = S.areaIdOf(spec);
    const here = S.EXPEDITION_NPCS.filter((n) => n.mapId === spec.mapId && n.zoneId === spec.zoneId);
    const slots = new Set(here.map((n) => n.slotId)).size;
    if (!spec.zoneId) assert.equal(slots, 4, id);
    else if (S.EXPEDITION_ZONES_BY_ID[spec.zoneId].kind === 'wilds') assert.equal(slots, 3, id);
    else assert.ok(slots >= 1 && slots <= 2, id);
    const lores = S.EXPEDITION_LORE.filter((l) => l.mapId === spec.mapId && l.zoneId === spec.zoneId);
    assert.equal(lores.length, 4, id);
    for (const n of here) assert.ok(spec.npcSlots.some((s) => s.slotId === n.slotId), n.slotId);
    for (const l of lores) assert.ok(spec.loreSpots.some((s) => s.loreId === l.loreId), l.loreId);
    // mọi bia trên bản đồ đều có chữ
    for (const l of spec.loreSpots) assert.ok(S.EXPEDITION_LORE_BY_ID[l.loreId], l.loreId);
  }
  assert.ok(S.EXPEDITION_NPCS.length >= 28);
  const keys = new Set(S.NPC_SHEETS);
  for (const n of S.EXPEDITION_NPCS) assert.ok(keys.has(n.sheet.match(/npcs\/(\w+)-movement8\.png$/)?.[1]), n.sheet);
  assert.ok(fs.existsSync(root));
  for (const p of [profile(), profile({ clearedBosses: S.EXPEDITION_BOSSES.map((b) => b.bossId) }), profile({ clearedBosses: S.EXPEDITION_BOSSES.map((b) => b.bossId), flags: { ending: 'release' } })]) {
    for (const mapId of MAPS) {
      const slots = S.npcsIn(p, mapId).map((n) => n.slotId);
      assert.equal(new Set(slots).size, slots.length, `${mapId}: hai người đứng một chỗ`);
    }
  }
});

test('NPC tới và đi theo tiến độ; người mà nhiệm vụ đang cần thì ở lại', () => {
  const has = (p, mapId, id) => S.npcsIn(p, mapId).some((n) => n.npcId === id);
  const p = profile();
  assert.ok(!has(p, MAPS[0], 'npc_ma'));
  p.clearedBosses.push('sylvan_warden');
  assert.ok(has(p, MAPS[0], 'npc_ma'));
  p.clearedBosses = S.EXPEDITION_BOSSES.map((b) => b.bossId);
  assert.ok(has(p, MAPS[6], 'npc_sera') && has(p, MAPS[6], 'npc_me'));
  p.flags = { ending: 'release' };
  assert.ok(!has(p, MAPS[6], 'npc_sera') && !has(p, MAPS[6], 'npc_me') && has(p, MAPS[0], 'npc_sera_home'));
  p.flags = { ending: 'share' };
  assert.ok(has(p, MAPS[6], 'npc_me') && has(p, MAPS[0], 'npc_sera_home'));
  // đang làm nhiệm vụ của Giọng Mẹ mà chọn Buông: vẫn gặp được để trả
  p.flags = { ending: 'release' };
  p.quests = { s7_mother: { status: 'active', stage: 0, counts: {}, startedAt: 0 } };
  assert.ok(has(p, MAPS[6], 'npc_me'));
});

/** Chơi trọn mọi nhiệm vụ. Trả về hồ sơ cuối. */
function playAll(ending) {
  const p = profile();
  const stock = () => { p.survival = { ...(p.survival ?? S.freshSurvival(NOW)), resources: { ...(p.survival?.resources ?? {}), wood: 30, herb: 30, berry: 30, mushroom: 30, fish: 30, ore: 30, fiber: 30, stone: 30 } }; };
  // cách làm từng loại mục tiêu, đúng như trong game
  const doObjective = (q, o) => {
    switch (o.kind) {
      case 'talk': case 'carry': goNpc(p, o.npcId); act(p, { action: 'talk', npcId: o.npcId }); break;
      case 'choose': {
        goNpc(p, o.npcId);
        for (const c of o.choices.filter((x) => x.wrong)) { act(p, { action: 'choose', npcId: o.npcId, choiceId: c.id }); assert.equal(st(p, q.questId), 'active', 'chọn sai không được qua'); }
        const ok = o.choices.filter((x) => !x.wrong);
        act(p, { action: 'choose', npcId: o.npcId, choiceId: (q.questId === 'main_8' ? ok.find((c) => c.set[1] === ending) : ok[0]).id });
        break;
      }
      case 'hunt': S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: q.mapId, unitIds: Array.from({ length: o.count }, () => `${o.unitIds[0]}_t1`) }, NOW); break;
      case 'lore': for (const l of o.loreIds) { goLore(p, l); act(p, { action: 'read', loreId: l }); } break;
      case 'craft': for (let i = 0; i < o.count; i++) S.questSignal(p, { kind: 'craft', recipeId: o.recipeIds[0] }, NOW); break;
      case 'harvest': S.questSignal(p, { kind: 'harvest', resourceId: o.resourceId, amount: o.count }, NOW); break;
      case 'deliver': stock(); S.questSignal(p, { kind: 'harvest', resourceId: o.resourceId, amount: 1 }, NOW); break;
      case 'rest': {
        if (!o.zoneId) { go(p, o.mapId); rest(p, o.mapId); break; }
        go(p, o.mapId, o.zoneId);
        const anchorId = S.EXPEDITION_ZONES_BY_ID[o.zoneId].spec.restAnchors[0].anchorId;
        // nghỉ sai chỗ hoặc sai buổi thì không tính
        S.questSignal(p, { kind: 'rest', anchorId: S.EXPEDITION_REALMS_BY_ID[o.mapId].restAnchors[0].anchorId }, timeOf(o.phase));
        const other = ['dawn', 'day', 'dusk', 'night'].filter((x) => o.phase && !o.phase.includes(x));
        if (other.length) S.questSignal(p, { kind: 'rest', anchorId }, timeOf(other));
        assert.equal(st(p, q.questId), 'active', `${q.questId}: nghỉ sai mà vẫn tính`);
        S.questSignal(p, { kind: 'rest', anchorId }, timeOf(o.phase));
        break;
      }
      case 'light': go(p, o.mapId); rest(p, o.mapId); break;
      case 'zone': killGates(p, q.mapId); go(p, q.mapId, o.zoneId); break;
      case 'champion': killChampion(p, o.championId); break;
      case 'puzzle': go(p, q.mapId, o.zoneId); for (const z of S.EXPEDITION_ZONES_BY_ID[o.zoneId].puzzles.slice(0, o.count)) solve(p, z.puzzleId, o.zoneId); break;
      case 'chest': go(p, q.mapId, o.zoneId); for (const c of S.EXPEDITION_ZONES_BY_ID[o.zoneId].spec.chests.slice(0, o.count)) openChest(p, c.chestId); break;
      case 'gatekeeper': killGates(p, S.EXPEDITION_GATEKEEPERS_BY_ID[o.gkId].mapId); break;
      case 'boss': killGates(p, S.EXPEDITION_BOSSES_BY_ID[o.bossId].mapId); killBoss(p, S.EXPEDITION_BOSSES_BY_ID[o.bossId].mapId); break;
      default: assert.fail(o.kind);
    }
  };
  go(p, MAPS[0]);
  const open = () => S.EXPEDITION_QUESTS.filter((q) => ['available', 'active', 'ready'].includes(st(p, q.questId)));
  for (let guard = 0; guard < 900; guard++) {
    const next = S.EXPEDITION_REALMS.find((r) => !p.unlockedMaps.includes(r.mapId));
    if (next && p.clearedBosses.includes(S.EXPEDITION_REALMS[next.order - 2].bossAltar.bossId)) { go(p, next.mapId); continue; }
    const q = open().find((x) => x.questId !== 'main_8') ?? open()[0];
    if (!q) break;
    const status = st(p, q.questId);
    if (status === 'available') { goNpc(p, q.giver); act(p, { action: 'accept', questId: q.questId }); continue; }
    if (status === 'ready') { goNpc(p, q.turnIn); act(p, { action: 'turn_in', questId: q.questId }); continue; }
    const view = S.questView(p, q.questId);
    const o = view.objectives.find((x) => !x.done);
    assert.ok(o, `${q.questId} kẹt: đang làm mà không còn mục tiêu`);
    // bia ở vùng chưa mở: đi mở vùng trước bằng chính tuyến
    const needMap = o.objective.loreIds ? S.EXPEDITION_LORE_BY_ID[o.objective.loreIds[0]].mapId : o.objective.npcId ? S.EXPEDITION_NPCS_BY_ID[o.objective.npcId].mapId : q.mapId;
    if (!p.unlockedMaps.includes(needMap)) {
      const main = S.EXPEDITION_QUESTS.find((m) => m.kind === 'main' && st(p, m.questId) === 'active');
      doObjective(main, S.questView(p, main.questId).objectives.find((x) => !x.done).objective);
      continue;
    }
    doObjective(q, o.objective);
  }
  return p;
}

for (const ending of ['release', 'share']) {
  test(`không nhiệm vụ nào kẹt: làm trọn ${S.EXPEDITION_QUESTS.length} nhiệm vụ, kết "${ending}"`, () => {
    const p = playAll(ending);
    const left = S.EXPEDITION_QUESTS.filter((q) => st(p, q.questId) !== 'done').map((q) => `${q.questId}:${st(p, q.questId)}`);
    assert.deepEqual(left, []);
    assert.equal(S.storyEndingOf(p), ending);
    const sum = S.EXPEDITION_QUESTS.reduce((a, q) => a + (q.reward.seal ?? 0), 0);
    // quà riêng của lựa chọn: playAll luôn chọn mục đầu
    const gift = S.EXPEDITION_QUESTS.flatMap((q) => q.stages.flatMap((x) => x.objectives)).filter((o) => o.kind === 'choose').map((o) => o.choices.filter((c) => !c.wrong)[0].reward?.crystal ?? 0).reduce((a, b) => a + b, 0);
    const crystal = S.EXPEDITION_QUESTS.reduce((a, q) => a + (q.reward.crystal ?? 0), 0) + gift;
    assert.equal(p.astralSeal, sum, 'thưởng Ấn đúng một lần');
    assert.equal(p.expCrystal, crystal);
    // 35 nhiệm vụ cũ: tối đa 2.400. Nội dung khu mới thêm 35 nhiệm vụ, mỗi cái tối đa 50 Ấn.
    const old = S.EXPEDITION_QUESTS.filter((q) => !q.zoneId).reduce((a, q) => a + (q.reward.seal ?? 0), 0);
    assert.ok(old <= 2400, `tổng Ấn nhiệm vụ cũ ${old} quá nhiều`);
    for (const q of S.EXPEDITION_QUESTS.filter((x) => x.zoneId)) assert.ok((q.reward.seal ?? 0) <= 50 && (q.reward.crystal ?? 0) <= 100, q.questId);
    for (const n of Object.values(p.survival.resources)) assert.ok(n >= 0 && n <= S.SURVIVAL_RULES.resourceCap);
    // kết đã chốt thì không đổi được
    const sera = S.EXPEDITION_NPCS_BY_ID.npc_sera;
    p.currentMapId = sera.mapId;
    delete p.currentZoneId;
    assert.throws(() => act(p, { action: 'choose', npcId: 'npc_sera', choiceId: 'ending_release' }));
    assert.throws(() => act(p, { action: 'choose', npcId: 'npc_canh', choiceId: 'ending_share' }));
    assert.equal(S.storyEndingOf(p), ending);
    // không nhiệm vụ nào nhận hay trả lại được
    for (const q of S.EXPEDITION_QUESTS.filter((x) => x.kind === 'side')) {
      p.currentMapId = S.EXPEDITION_NPCS_BY_ID[q.giver].mapId;
      p.currentZoneId = S.EXPEDITION_NPCS_BY_ID[q.giver].zoneId;
      assert.throws(() => act(p, { action: 'accept', questId: q.questId }));
      assert.throws(() => act(p, { action: 'turn_in', questId: q.questId }));
    }
    assert.equal(p.astralSeal, sum);
  });
}

test('nhận, trả, nhận trùng, trả trùng, trả sai chỗ', () => {
  const p = profile();
  go(p, MAPS[0]);
  act(p, { action: 'accept', questId: 's1_wood' });
  assert.throws(() => act(p, { action: 'accept', questId: 's1_wood' }), /Đang làm/);
  assert.throws(() => act(p, { action: 'turn_in', questId: 's1_wood' }), /Còn thiếu: 6 Củi khô/);
  p.survival = S.freshSurvival(NOW);
  p.survival.resources.wood = 7;
  assert.equal(st(p, 's1_wood'), 'ready');
  p.currentMapId = MAPS[1];
  assert.throws(() => act(p, { action: 'turn_in', questId: 's1_wood' }), /không có ở đây/);
  p.currentMapId = MAPS[0];
  act(p, { action: 'turn_in', questId: 's1_wood' });
  assert.equal(p.survival.resources.wood, 1);
  assert.equal(p.survival.resources.berry, 3);
  assert.equal(p.astralSeal, 40);
  assert.throws(() => act(p, { action: 'turn_in', questId: 's1_wood' }), /đã trả/);
  assert.throws(() => act(p, { action: 'accept', questId: 's1_wood' }), /đã xong/);
  assert.equal(p.astralSeal, 40);
  // người giao ở vùng khác, nhiệm vụ chưa mở
  assert.throws(() => act(p, { action: 'accept', questId: 's2_soup' }), /không có ở đây/);
  assert.throws(() => act(p, { action: 'accept', questId: 's1_coal' }), /Chưa nhận được/);
  assert.throws(() => act(p, { action: 'accept', questId: 'main_1' }), /tự bắt đầu/);
});

test('dùng mất đồ sau khi đủ thì nhiệm vụ quay lại đang làm', () => {
  const p = profile();
  go(p, MAPS[0]);
  act(p, { action: 'accept', questId: 's1_wood' });
  p.survival = S.freshSurvival(NOW);
  p.survival.resources.wood = 6;
  S.questSignal(p, { kind: 'harvest', resourceId: 'wood', amount: 6 }, NOW);
  assert.equal(p.quests.s1_wood.status, 'ready');
  p.survival.resources.wood = 2;
  assert.equal(st(p, 's1_wood'), 'active');
  assert.equal(S.questView(p, 's1_wood').objectives[0].have, 2);
  assert.throws(() => act(p, { action: 'turn_in', questId: 's1_wood' }), /Còn thiếu/);
});

test('mang lửa: nghỉ quá số lần thì tắt, về người giao nhen lại', () => {
  const p = profile({ unlockedMaps: MAPS.slice(0, 2), currentMapId: MAPS[1] });
  act(p, { action: 'accept', questId: 's2_carry' });
  rest(p, MAPS[1]);
  assert.equal(S.questView(p, 's2_carry').objectives[0].restsLeft, 0);
  rest(p, MAPS[1]);
  assert.equal(S.questView(p, 's2_carry').objectives[0].out, true);
  act(p, { action: 'talk', npcId: 'npc_vong' });
  assert.equal(st(p, 's2_carry'), 'active', 'lửa tắt thì đưa không được');
  act(p, { action: 'talk', npcId: 'npc_sui' });
  assert.equal(S.questView(p, 's2_carry').objectives[0].out, false);
  rest(p, MAPS[1]);
  act(p, { action: 'talk', npcId: 'npc_vong' });
  assert.equal(st(p, 's2_carry'), 'ready');
  act(p, { action: 'turn_in', questId: 's2_carry' });
  assert.equal(st(p, 's2_carry'), 'done');
});

test('đọc bia theo thứ tự: sai thì về đầu, đọc lại bia vừa đọc thì không sao', () => {
  const p = profile();
  go(p, MAPS[0]);
  act(p, { action: 'accept', questId: 's1_seasons' });
  const read = (n) => act(p, { action: 'read', loreId: `${MAPS[0]}_lore_${n}` });
  const have = () => S.questView(p, 's1_seasons').objectives[0].have;
  read(3); assert.equal(have(), 1);
  read(3); assert.equal(have(), 1);
  read(1); assert.equal(have(), 2);
  read(2); assert.equal(have(), 0);
  read(3); read(1); read(4); read(2);
  assert.equal(st(p, 's1_seasons'), 'ready');
  assert.equal(p.flags[S.loreFlag(`${MAPS[0]}_lore_2`)], true);
});

test('đầu vào bẩn bị từ chối và không đổi hồ sơ', () => {
  const p = profile();
  go(p, MAPS[0]);
  const before = JSON.stringify(p);
  const bad = [
    {}, { action: 'x' }, { action: 'accept' }, { action: 'accept', questId: 5 }, { action: 'accept', questId: '__proto__' },
    { action: 'accept', questId: 'constructor' }, { action: 'accept', questId: 'a'.repeat(500) }, { action: 'turn_in', questId: null },
    { action: 'talk', npcId: 'toString' }, { action: 'talk', npcId: 'npc_sera' }, { action: 'talk', npcId: ['npc_nhen'] },
    { action: 'read', loreId: '__proto__' }, { action: 'read', loreId: `${MAPS[3]}_lore_1` }, { action: 'read' },
    { action: 'choose', npcId: 'npc_nhen', choiceId: 'ending_release' }, { action: 'choose', npcId: 'npc_sera', choiceId: 'ending_release' },
    { action: 'track', questId: 'main_8' }, { action: 'track', questId: { a: 1 } }, { action: 'track' },
  ];
  for (const body of bad) assert.throws(() => runQuestAction(p, body, NOW), undefined, JSON.stringify(body));
  for (const body of [null, undefined, 'x', 3]) assert.throws(() => runQuestAction(p, body, NOW));
  assert.equal(JSON.stringify(p), before);
});

test('ghim theo dõi và bỏ ghim', () => {
  const p = profile();
  go(p, MAPS[0]);
  assert.equal(S.trackedQuest(p).def.questId, 'main_1');
  act(p, { action: 'accept', questId: 's1_hare' });
  act(p, { action: 'track', questId: 's1_hare' });
  assert.equal(S.trackedQuest(p).def.questId, 's1_hare');
  act(p, { action: 'track', questId: '' });
  assert.equal(S.trackedQuest(p).def.questId, 'main_1');
});

test('săn quái đếm đúng loài, dừng ở mức cần', () => {
  const p = profile();
  go(p, MAPS[0]);
  act(p, { action: 'accept', questId: 's1_hare' });
  const hit = (unitIds) => S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: MAPS[0], unitIds }, NOW);
  hit(['rabbit_t1', 'wild_boar_t1', 'chicken_t1']);
  assert.equal(S.questView(p, 's1_hare').objectives[0].have, 2);
  const up = hit(Array(9).fill('rabbit_t1'));
  assert.equal(st(p, 's1_hare'), 'ready');
  assert.ok(up.some((u) => u.questId === 's1_hare' && u.status === 'ready'));
});

test('hồ sơ cũ: thiếu quests, flags, survival vẫn chơi được và được ghi nhận đúng', () => {
  const p = profile({
    unlockedMaps: [...MAPS], currentMapId: MAPS[6],
    clearedGatekeepers: S.EXPEDITION_GATEKEEPERS.map((g) => g.gkId), clearedBosses: S.EXPEDITION_BOSSES.map((b) => b.bossId),
    storySeen: S.EXPEDITION_STORY.map((s) => s.sceneId),
  });
  assert.equal(S.questStatus(p, 'main_1'), 'active', 'xem trước khi máy chủ ghi');
  assert.ok(S.trackedQuest(p));
  S.questSignal(p, { kind: 'chest', chestId: 'x' }, NOW);
  for (let i = 1; i <= 7; i++) assert.equal(st(p, `main_${i}`), 'done', `main_${i}`);
  assert.equal(st(p, 'main_8'), 'active');
  assert.equal(p.astralSeal, 600);
  S.questSignal(p, { kind: 'chest', chestId: 'x' }, NOW);
  assert.equal(p.astralSeal, 600, 'không thưởng lại');
  act(p, { action: 'talk', npcId: 'npc_sera' });
  act(p, { action: 'choose', npcId: 'npc_sera', choiceId: 'ending_share' });
  assert.equal(S.storyEndingOf(p), 'share');
  // tiến độ bẩn
  const dirty = profile({ quests: { main_1: { status: 'weird', stage: 'x' }, nope: { status: 'active', stage: 0, counts: {}, startedAt: 0 }, s1_hare: { status: 'active', stage: 99, counts: null, startedAt: 0 }, s1_wood: null } });
  for (const q of S.EXPEDITION_QUESTS) S.questView(dirty, q.questId);
  S.questSignal(dirty, { kind: 'rest', anchorId: 'meadow_anchor_1' }, NOW);
  for (const mapId of MAPS) { S.npcsIn(dirty, mapId); S.questSpots(dirty, mapId, (id) => S.EXPEDITION_NPCS_BY_ID[id]); }
});

test('questSignal thuần: cùng đầu vào cho cùng kết quả', () => {
  const a = profile(); const b = profile();
  const run = (p) => { go(p, MAPS[0]); act(p, { action: 'accept', questId: 's1_hare' }); return JSON.stringify([S.questSignal(p, { kind: 'defeat', encounterKind: 'wild', targetId: 'w', mapId: MAPS[0], unitIds: ['rabbit_t1'] }, NOW), p]); };
  assert.equal(run(a), run(b));
});

test('tin báo nói đúng việc kế tiếp, không nhắc việc vừa xong', () => {
  const p = profile();
  go(p, MAPS[0]);
  const up = act(p, { action: 'talk', npcId: 'npc_nhen' }).find((u) => u.questId === 'main_1');
  assert.match(up.textVi, /Nghỉ ở một lửa trại/);
});

test('dấu trên đầu NPC: nhận, trả, nói chuyện', () => {
  const p = profile();
  go(p, MAPS[0]);
  assert.equal(S.npcMarker(p, 'npc_nhen'), 'talk');
  assert.equal(S.npcMarker(p, 'npc_lung'), 'offer');
  act(p, { action: 'talk', npcId: 'npc_nhen' });
  assert.equal(S.npcMarker(p, 'npc_nhen'), 'offer');
  act(p, { action: 'accept', questId: 's1_wood' });
  assert.equal(S.npcMarker(p, 'npc_nhen'), null);
  p.survival = S.freshSurvival(NOW); p.survival.resources.wood = 6;
  assert.equal(S.npcMarker(p, 'npc_nhen'), 'turnin');
  assert.equal(S.questSpots(p, MAPS[0], (id) => S.EXPEDITION_NPCS_BY_ID[id]).length > 0, true);
});

test('mũi tên nhiệm vụ: việc ở khu khác thì chỉ tới cổng, cổng khoá thì chỉ tới thứ đang khoá', () => {
  const spots = (p) => S.questSpots(p, p.currentMapId, (id) => S.EXPEDITION_NPCS_BY_ID[id]).map((s) => `${s.x},${s.y}`);
  const at = (o) => `${o.x},${o.y}`;
  for (const r of S.EXPEDITION_REALMS) {
    const wilds = S.EXPEDITION_ZONES_BY_ID[`${r.mapId}-wilds`];
    const dungeon = S.EXPEDITION_ZONES_BY_ID[`${r.mapId}-dungeon`];
    const portals = S.EXPEDITION_REALM_PORTALS[r.mapId];
    const p = profile({ unlockedMaps: [...MAPS] });
    go(p, r.mapId);
    const def = S.EXPEDITION_QUESTS_BY_ID[`main_${r.order}`];
    const zoneStage = def.stages.findIndex((x) => x.objectives.some((o) => o.kind === 'zone'));
    const champStage = def.stages.findIndex((x) => x.objectives.some((o) => o.kind === 'champion'));
    p.quests = { [def.questId]: { status: 'active', stage: zoneStage, counts: {}, startedAt: NOW } };
    p.flags = { track: def.questId };
    const gates = portals[0].requiresGatekeepers;
    const need = def.stages[zoneStage].objectives.filter((o) => o.kind === 'gatekeeper').map((o) => o.gkId);
    assert.deepEqual(need, [...gates], `${r.mapId}: chặng phải kể đủ Gác Cổng chặn cổng`);
    for (const g of gates) assert.ok(spots(p).includes(at(S.EXPEDITION_GATEKEEPERS_BY_ID[g])), `${r.mapId}: chỉ tới ${g}`);
    p.clearedGatekeepers.push(...r.gatekeeperIds);
    assert.deepEqual(spots(p), [at(portals[0])], `${r.mapId}: chỉ tới cổng khu hoang, không chỉ lối tắt còn khoá`);
    // trong khu hoang, việc ở hầm
    p.quests[def.questId].stage = champStage;
    go(p, r.mapId, wilds.zoneId);
    assert.deepEqual(spots(p), [at(wilds.puzzles[0])], `${r.mapId}: cổng hầm còn khoá bằng câu đố`);
    solve(p, wilds.puzzles[0].puzzleId, wilds.zoneId);
    assert.deepEqual(spots(p), [at(wilds.portals[1])]);
    go(p, r.mapId, dungeon.zoneId);
    assert.deepEqual(spots(p), [at(dungeon.puzzles[0])]);
    for (const q of dungeon.puzzles.filter((x) => !x.optional)) solve(p, q.puzzleId, dungeon.zoneId);
    assert.deepEqual(spots(p), [at(dungeon.champion)]);
    // hạ rồi: về vùng gốc bằng lối tắt
    killChampion(p, dungeon.champion.championId);
    const tell = S.questView(p, def.questId).objectives[0].objective;
    assert.equal(tell.kind, 'talk', 'lấy Ấn xong thì về báo tin');
    assert.equal(S.EXPEDITION_NPCS_BY_ID[tell.npcId].zoneId, undefined);
    assert.ok([at(dungeon.portals[0]), at(dungeon.portals[1])].includes(spots(p)[0]));
  }
});

test('mang đồ có hạn giờ: quá giờ thì nguội, về người giao làm lại', () => {
  const p = profile({ unlockedMaps: MAPS.slice(0, 2) });
  const talk = (npcId, now) => { goNpc(p, npcId); const out = runQuestAction(p, { action: 'talk', npcId }, now); (out.signals ?? []).forEach((s) => S.questSignal(p, s, now)); };
  goNpc(p, 'npc_xe');
  runQuestAction(p, { action: 'accept', questId: 'z2_soup' }, NOW);
  const limit = S.EXPEDITION_QUESTS_BY_ID.z2_soup.stages[0].objectives[0].maxMinutes * 60_000;
  assert.equal(S.questView(p, 'z2_soup').objectives[0].deadline, NOW + limit);
  talk('npc_tem', NOW + limit + 1);
  assert.equal(S.questView(p, 'z2_soup').objectives[0].out, true);
  talk('npc_tem', NOW + limit + 2);
  assert.equal(st(p, 'z2_soup'), 'active');
  talk('npc_xe', NOW + limit + 60_000);
  assert.equal(S.questView(p, 'z2_soup').objectives[0].out, false);
  talk('npc_tem', NOW + limit + 60_000 + limit - 1);
  assert.equal(st(p, 'z2_soup'), 'ready');
});

test('hồ sơ cũ đang dở chính tuyến không bị lùi và không bị bắt đi tìm Ấn khi Trùm đã hạ', () => {
  for (const r of S.EXPEDITION_REALMS) {
    const def = S.EXPEDITION_QUESTS_BY_ID[`main_${r.order}`];
    const boss = def.stages.findIndex((x) => x.objectives.some((o) => o.kind === 'boss'));
    const added = def.stages.filter((x) => x.objectives.some((o) => o.kind === 'zone' || o.kind === 'champion' || (o.npcId && S.EXPEDITION_NPCS_BY_ID[o.npcId].zoneId) || o.loreIds?.some((l) => S.EXPEDITION_LORE_BY_ID[l].zoneId))).length + 2; // thêm hai chặng ở vùng gốc: đọc bia, báo tin
    assert.equal(added, 8, def.questId);
    // chỉ số cũ của chặng "thắp đài" (Trùm đã hạ) giờ trỏ vào giữa các chặng mới: phải tự nhảy qua hết
    const p = profile({ unlockedMaps: [...MAPS], currentMapId: r.mapId, clearedBosses: [r.bossAltar.bossId], clearedGatekeepers: [...r.gatekeeperIds], quests: { [def.questId]: { status: 'active', stage: boss - added + 1, counts: {}, startedAt: 1 } } });
    const v = S.questView(p, def.questId);
    if (def.stages[boss + 1]) assert.equal(v.objectives[0].objective.kind, 'light', def.questId);
    else assert.equal(v.status, 'done', def.questId);
  }
});

test('EXP của chính tuyến, Quán Quân và câu đố: trao một lần, không trao cho chặng bị bỏ qua', () => {
  const hero = (id) => ({ heroId: id, level: 1, exp: 0, awakeningRank: 0, shards: 0, skillLevels: {}, statAlloc: {}, elixirBonus: {}, elixirUses: 0, equipment: {} });
  const withHeroes = (over) => profile({ unlockedMaps: [...MAPS], heroes: Object.fromEntries(['gustave_blade', 'celine_prism', 'bastian_aegis'].map((id) => [id, hero(id)])), ...over });
  const total = (p) => { const h = p.heroes.gustave_blade; let n = h.exp; for (let l = 1; l < h.level; l++) n += S.expToNextLevel(l); return n; };
  const z = S.EXPEDITION_ZONES.find((x) => x.champion && x.mapId === MAPS[0]);
  const q = z.puzzles.find((x) => !x.optional);

  // câu đố và Quán Quân: gửi tín hiệu lần hai không cộng nữa
  const p = withHeroes();
  solve(p, q.puzzleId, z.zoneId);
  const afterPuzzle = total(p);
  assert.equal(afterPuzzle, S.questExpOf('puzzle', 1));
  solve(p, q.puzzleId, z.zoneId);
  assert.equal(total(p), afterPuzzle, 'giải lại không cộng');
  S.questSignal(p, { kind: 'champion', championId: z.champion.championId, zoneId: z.zoneId }, NOW);
  assert.equal(total(p), afterPuzzle + S.questExpOf('champion', 1));
  S.questSignal(p, { kind: 'champion', championId: z.champion.championId, zoneId: z.zoneId }, NOW);
  assert.equal(total(p), afterPuzzle + S.questExpOf('champion', 1));

  // hồ sơ đã hạ Trùm: chặng bị bỏ qua không trao EXP
  const boss = S.EXPEDITION_REALMS[0];
  const old = withHeroes({ clearedBosses: [boss.bossAltar.bossId], clearedGatekeepers: [...boss.gatekeeperIds] });
  S.questSignal(old, { kind: 'enter', mapId: MAPS[0] }, NOW);
  assert.equal(total(old), 0);

  // một chặng làm thật: cộng đúng một lần, có báo trong thông báo
  const walk = withHeroes();
  const def = S.EXPEDITION_QUESTS_BY_ID.main_1;
  S.ensureMainQuests(walk, NOW);
  const from = walk.quests.main_1.stage;
  const updates = [];
  for (const o of def.stages[from].objectives) {
    assert.equal(o.kind, 'talk', 'chặng đầu chỉ nói chuyện');
    goNpc(walk, o.npcId);
    updates.push(...act(walk, { action: 'talk', npcId: o.npcId }));
  }
  assert.ok(walk.quests.main_1.stage > from, 'đã qua chặng đầu');
  const gain = S.questExpOf('stage', 1) * (walk.quests.main_1.stage - from);
  assert.equal(total(walk), gain);
  assert.ok(updates.some((u) => u.textVi.includes('EXP')), 'báo số EXP cho người chơi');
  S.questSignal(walk, { kind: 'talk', npcId: def.stages[from].objectives[0].npcId }, NOW);
  assert.equal(total(walk), gain, 'nói chuyện lại không cộng nữa');
});

test('EXP tăng theo vùng, không vùng nào trao ít hơn vùng trước', () => {
  for (const kind of ['stage', 'champion', 'puzzle']) for (let r = 2; r <= 7; r++) assert.ok(S.questExpOf(kind, r) > S.questExpOf(kind, r - 1), `${kind} ${r}`);
  assert.equal(S.questExpOf('stage', 99), S.questExpOf('stage', 7));
  assert.equal(S.questExpOf('stage', 0), S.questExpOf('stage', 1));
});
