#!/usr/bin/env node
/**
 * Mô phỏng tiến trình và kinh tế của Astral Expedition (không đánh trận thật, chỉ cộng trừ phần thưởng bằng đúng hàm của game).
 *
 *   node scripts/expedition/sim-economy.cjs [--runs 200] [--gacha 2000] [--seed 11] [--clears 1.5] [--json file] [--dist <thư mục biên dịch>]
 *
 * Giả định của người chơi mẫu (đổi bằng tham số):
 *   --clears   số lần dọn hết quái nhỏ của mỗi vùng (1 = chỉ dọn một lượt rồi đi tiếp)
 *   --chests   phần rương thường mở được (0..1)
 *   --hidden   phần rương ẩn tìm ra (0..1)
 *   --quests   phần thưởng nhiệm vụ nhận được (0..1)
 *   --zones    phần khu con (đàn quái, rương, câu đố phụ) đã đi (0..1); Quán Quân và câu đố bắt buộc luôn tính. 0 = bỏ hẳn khu con, để so với đợt trước
 *   --bench    số Anh Hùng dự bị được nâng kỹ năng cùng đội chính
 * Tiền tiêu: 50% Ấn vào Khế Ước anh hùng, 15% vào Rương Thiên Văn, 35% để dành cường hoá.
 */
const path = require('node:path');
const fs = require('node:fs');
const { loadShared, arg, mulberry, mean, pct, defaultDist } = require('./sim-lib.cjs');

function questRewards(S) {
  // quests.ts do agent 9 viết; đọc thử các tên thường gặp, không có thì bỏ qua
  const list = S.EXPEDITION_QUESTS ?? S.QUESTS ?? S.QUEST_DEFS ?? [];
  const out = [];
  for (const q of Array.isArray(list) ? list : Object.values(list)) {
    const r = q.reward ?? q.rewards ?? {};
    const mapId = q.mapId ?? q.map ?? (q.giver && q.giver.mapId);
    // quà riêng của lựa chọn: lấy mục đi tiếp đầu tiên
    const gift = (q.stages ?? []).flatMap((x) => x.objectives).filter((o) => o.kind === 'choose').reduce((a, o) => a + (o.choices.filter((c) => !c.wrong)[0].reward?.crystal ?? 0), 0);
    out.push({ questId: q.questId ?? q.id, zoneId: q.zoneId, order: Number(String(mapId ?? '').slice(0, 2)) || q.chapter || 0,
      seal: r.astralSeal ?? r.seal ?? 0, crystal: (r.expCrystal ?? r.crystal ?? 0) + gift, exp: r.exp ?? 0, starlight: r.starlight ?? r.starlightToken ?? 0 });
  }
  return out;
}

function simulate(S, seed, opt) {
  const B = S.EXP_BALANCE;
  const rng = mulberry(seed);
  const rand = () => rng();
  const main = ['gustave_blade', 'celine_prism', 'bastian_aegis'];
  const inst = (heroId) => ({ heroId, level: 1, exp: 0, awakeningRank: 0, shards: 0, skillLevels: Object.fromEntries(S.EXPEDITION_HEROES_BY_ID[heroId].skillIds.map((id) => [id, 1])), statAlloc: {}, elixirBonus: {}, elixirUses: 0, equipment: {} });
  const p = {
    playerId: 'eco', version: 1, currentMapId: '01-dawn-meadow', pos: { x: 0, y: 0 }, lastRestAnchorId: '', unlockedMaps: ['01-dawn-meadow'],
    clearedGatekeepers: [], clearedBosses: [], openedChests: [], activeParty: [...main], heroes: Object.fromEntries(main.map((h) => [h, inst(h)])),
    astralSeal: B.economy.starterSeal, starlightToken: 0, expCrystal: B.economy.starterExpCrystal, inventory: [], itemSeq: 0, itemPity: 0,
    pity: { totalPulls: 0, ssrPityCount: 0, srPityCount: 0 }, summonHistory: [], charms: {}, materials: {}, updatedAt: 0,
  };
  const quests = questRewards(S);
  const led = { seal: {}, crystal: {}, exp: {}, spent: {} };
  const add = (k, src, n) => { if (n) led[k][src] = (led[k][src] ?? 0) + n; };
  const rows = [];
  let battles = 0;
  let sealBanked = 0; // phần để dành cường hoá
  let exchanged = 0;

  const gainSeal = (n, src) => { p.astralSeal += n; add('seal', src, n); sealBanked += n * 0.35; };
  const gainCrystal = (n, src) => { p.expCrystal += n; add('crystal', src, n); };
  const win = (kind, r, exp, minions, firstClear, sealFirst) => {
    battles += 1;
    const before = p.expCrystal;
    const loot = S.rollBattleDrops({ profile: p, encounterKind: kind, realmOrder: r, repeat: !firstClear, rand });
    p.inventory.push(...loot.items);
    gainSeal(loot.seal + (sealFirst ?? 0), kind);
    S.rollCharmDrops({ profile: p, encounterKind: kind, realmOrder: r, firstClear, minionsKilled: minions, rand });
    add('crystal', 'charmDup', p.expCrystal - before);
    gainCrystal(Math.round(exp * 0.5) + (kind === 'wild' ? minions * B.wild.crystalPerEnemy : 0), kind);
    add('exp', kind, exp);
    S.distributeBattleExp(p, exp);
    const mats = S.rollMaterialDrops({ encounterKind: kind, realmOrder: r, rand });
    for (const [id, n] of Object.entries(mats)) p.materials[id] = (p.materials[id] ?? 0) + n;
  };
  // EXP của nhiệm vụ chính, Quán Quân và câu đố (hàm thật của game)
  const questExp = (kind, r) => { const e = S.questExpOf?.(kind, r) ?? 0; if (e) { add('exp', kind, e); S.distributeBattleExp(p, e); } };
  const equip = () => {
    // 4 anh hùng chính mặc món tốt nhất còn trống
    for (const h of Object.values(p.heroes)) h.equipment = {};
    for (const it of p.inventory) it.equippedBy = undefined;
    for (const slot of ['weapon', 'armor', 'charm']) {
      const pool = p.inventory.filter((it) => it.kind === 'equipment' && it.slot === slot && (!it.signatureId || p.activeParty.includes(it.signatureId)))
        .sort((a, b) => S.ITEM_RARITIES.indexOf(b.rarity) * 20 + b.ilvl + (b.enhance ?? 0) * 6 - (S.ITEM_RARITIES.indexOf(a.rarity) * 20 + a.ilvl + (a.enhance ?? 0) * 6));
      for (const id of p.activeParty) {
        const it = pool.find((x) => !x.equippedBy && (!x.signatureId || x.signatureId === id));
        if (it) { it.equippedBy = id; p.heroes[id].equipment[slot] = it.uid; }
      }
    }
  };
  const spend = () => {
    equip();
    // kỹ năng: nâng chiêu thấp nhất trước
    for (let guard = 0; guard < 400; guard++) {
      let best;
      const bench = Object.keys(p.heroes).filter((id) => !p.activeParty.includes(id)).slice(0, opt.bench ?? 0);
      for (const id of [...p.activeParty, ...bench]) {
        const h = p.heroes[id];
        for (const sid of S.EXPEDITION_HEROES_BY_ID[id].skillIds.slice(0, 4)) {
          const lv = h.skillLevels[sid] ?? 1;
          if (lv >= S.skillLevelCap(h.level)) continue;
          const c = S.skillUpgradeCost(lv);
          if (!c || p.expCrystal < c.expCrystal || p.starlightToken < c.starlight || p.astralSeal < c.seal) continue;
          if (!best || lv < best.lv) best = { h, sid, lv, c };
        }
      }
      if (!best) break;
      led.spent.skill = (led.spent.skill ?? 0) + best.c.expCrystal; p.expCrystal -= best.c.expCrystal; p.starlightToken -= best.c.starlight; p.astralSeal -= best.c.seal;
      best.h.skillLevels[best.sid] = best.lv + 1;
    }
    // cường hoá bằng phần Ấn để dành
    for (let guard = 0; guard < 400; guard++) {
      let best;
      for (const it of p.inventory) {
        if (!it.equippedBy || it.slot === 'charm') continue;
        const c = S.enhanceCost(it);
        if (!c || c.seal > sealBanked || c.seal > p.astralSeal || c.crystal > p.expCrystal) continue;
        if (Object.entries(c.mats).some(([id, n]) => (p.materials[id] ?? 0) < n)) continue;
        if (!best || (it.enhance ?? 0) < (best.it.enhance ?? 0)) best = { it, c };
      }
      if (!best) break;
      p.astralSeal -= best.c.seal; sealBanked -= best.c.seal; p.expCrystal -= best.c.crystal; led.spent.enhance = (led.spent.enhance ?? 0) + best.c.crystal;
      for (const [id, n] of Object.entries(best.c.mats)) p.materials[id] -= n;
      best.it.enhance = (best.it.enhance ?? 0) + 1;
    }
    // bùa: giữ lại 400 tinh thể, còn dư thì rèn bùa của bốn người chính, bậc thấp trước
    if (S.forgeCharm) for (let guard = 0; guard < 400; guard++) {
      const owned = Object.entries(p.charms).sort((a, b) => S.CHARM_RARITIES.indexOf(S.EXPEDITION_CHARMS_BY_ID[b[0]].rarity) - S.CHARM_RARITIES.indexOf(S.EXPEDITION_CHARMS_BY_ID[a[0]].rarity) || b[1].rank - a[1].rank);
      const worn = owned.slice(0, p.activeParty.reduce((a, id) => a + S.charmSlotsAtLevel(p.heroes[id].level), 0));
      const pick = worn.map(([id]) => ({ id, cost: S.charmForgeCost(p, id) })).filter((x) => x.cost !== null).sort((a, b) => a.cost - b.cost)[0];
      if (!pick || p.expCrystal - pick.cost < 400) break;
      led.spent.charm = (led.spent.charm ?? 0) + pick.cost;
      S.forgeCharm(p, pick.id);
    }
    while (p.astralSeal - sealBanked >= B.heroGacha.tenCostSeal) {
      S.resolveSummonBatch(p, 10, rand, undefined, 0);
      for (const h of Object.values(p.heroes)) while (h.awakeningRank < 6 && h.shards > 0) { h.shards -= 1; h.awakeningRank += 1; }
      if (p.activeParty.length < 4) {
        const extra = Object.keys(p.heroes).find((id) => !p.activeParty.includes(id));
        if (extra) p.activeParty.push(extra);
      }
      if (p.inventory.length < 280 && p.astralSeal - sealBanked >= B.itemGacha.tenCostSeal && rand() < 0.3) p.inventory.push(...S.resolveItemSummon(p, 10, rand));
    }
    while (p.starlightToken >= 200) { p.starlightToken -= B.economy.exchangeStarlight; p.astralSeal += B.economy.exchangeSealGain; exchanged += B.economy.exchangeSealGain; }
    equip();
  };
  spend();
  for (const realm of S.EXPEDITION_REALMS) {
    const r = realm.order;
    if (!p.unlockedMaps.includes(realm.mapId)) p.unlockedMaps.push(realm.mapId);
    for (const c of realm.chests) if (rand() < (c.hidden ? opt.hidden : opt.chests)) {
      const src = c.hidden ? 'hiddenChest' : 'chest';
      gainSeal(c.astralSealReward, src); gainCrystal(c.expCrystalReward, src);
    }
    const zones = (S.EXPEDITION_ZONES ?? []).filter((z) => z.mapId === realm.mapId && opt.zones > 0);
    for (const z of zones) {
      for (const c of z.spec.chests) if (rand() < (c.hidden ? opt.hidden : opt.chests) * opt.zones) {
        gainSeal(c.astralSealReward, c.hidden ? 'hiddenChest' : 'zoneChest'); gainCrystal(c.expCrystalReward, c.hidden ? 'hiddenChest' : 'zoneChest');
      }
      for (const q of z.puzzles) if (!q.optional || rand() < opt.zones * 0.6) { gainSeal(q.rewardSeal ?? 0, 'puzzle'); gainCrystal(q.rewardCrystal ?? 0, 'puzzle'); questExp('puzzle', r); }
      const champ = (S.EXPEDITION_CHAMPIONS ?? []).find((c) => c.zoneId === z.zoneId);
      if (champ) { win('wild', r, Math.round(B.wild.expPerEnemyBase + B.wild.expPerEnemyPerRealm * r), 1, true, champ.rewardSeal); gainCrystal(champ.rewardCrystal, 'champion'); questExp('champion', r); }
    }
    const mainDef = S.EXPEDITION_QUESTS.find((q) => q.kind === 'main' && q.mapId === realm.mapId);
    const bossAt = mainDef?.stages.findIndex((st) => st.objectives.some((o) => o.kind === 'boss')) ?? -1;
    const stages = bossAt < 0 ? 0 : mainDef.stages.slice(0, bossAt).length;
    for (let i = 0; i < stages; i++) questExp('stage', r);
    const packs = S.EXPEDITION_WILD_PACKS.filter((w) => w.mapId === realm.mapId && (!w.zoneId || rand() < opt.zones));
    const rounds = Math.floor(opt.clears) + (rand() < opt.clears % 1 ? 1 : 0);
    for (let k = 0; k < rounds; k++) for (const w of packs) {
      const n = w.monsterIds.length;
      win('wild', r, Math.round(n * (B.wild.expPerEnemyBase + B.wild.expPerEnemyPerRealm * r)), n, false);
    }
    for (const id of realm.gatekeeperIds) { const g = S.EXPEDITION_GATEKEEPERS_BY_ID[id]; win('gatekeeper', r, g.expReward, g.enemies.length - 1, true, g.firstClearAstralSeal); }
    for (const q of quests) if (q.order === r && (!q.zoneId || opt.zones > 0) && rand() < opt.quests) {
      gainSeal(q.seal, 'quest'); gainCrystal(q.crystal, 'quest');
      if (q.exp) { add('exp', 'quest', q.exp); S.distributeBattleExp(p, q.exp); }
      p.starlightToken += q.starlight;
    }
    spend();
    const eqd = p.inventory.filter((i) => i.equippedBy && i.slot !== 'charm');
    const party = p.activeParty.map((id) => p.heroes[id]);
    rows.push({
      realm: r, battles, level: mean(party.map((h) => h.level)), skill: mean(party.flatMap((h) => S.EXPEDITION_HEROES_BY_ID[h.heroId].skillIds.slice(0, 4).map((s) => h.skillLevels[s]))),
      gear: eqd.length / (2 * p.activeParty.length), ilvl: mean(eqd.map((i) => i.ilvl)), enhance: mean(eqd.map((i) => i.enhance ?? 0)),
      rarity: mean(eqd.map((i) => S.ITEM_RARITIES.indexOf(i.rarity))), charms: Object.keys(p.charms).length,
      charmRank: mean(Object.values(p.charms).map((c) => c.rank)), pulls: p.pity.totalPulls, heroes: Object.keys(p.heroes).length,
      ssr: Object.keys(p.heroes).filter((h) => ['SSR', 'SSS'].includes(S.EXPEDITION_HEROES_BY_ID[h].rarity)).length,
      cap: mean(party.map((h) => S.skillLevelCap(h.level))), awaken: mean(party.map((h) => h.awakeningRank)), seal: p.astralSeal, crystal: p.expCrystal, starlight: p.starlightToken,
    });
    const boss = S.EXPEDITION_BOSSES.find((b) => b.mapId === realm.mapId);
    win('boss', r, boss.expReward, 0, true, boss.firstClearAstralSeal);
    spend();
  }
  return { rows, led, exchanged, final: { crystal: p.expCrystal, seal: p.astralSeal }, finalLevel: mean(p.activeParty.map((id) => p.heroes[id].level)) };
}

/** Quay thật bằng hàm của game: số lượt tới SSR đầu, tới Jung, và số người có sau N lượt. */
function simulateGacha(S, seed, runs, marks) {
  const firstSsr = [];
  const firstSss = [];
  const owned = Object.fromEntries(marks.map((m) => [m, []]));
  const ssrAt = Object.fromEntries(marks.map((m) => [m, []]));
  let ssrCount = 0;
  let total = 0;
  for (let i = 0; i < runs; i++) {
    const rng = mulberry(seed * 7919 + i);
    const p = { playerId: 'g', astralSeal: 1e9, starlightToken: 0, heroes: {}, pity: { totalPulls: 0, ssrPityCount: 0, srPityCount: 0 }, summonHistory: [], expCrystal: 0 };
    for (const id of ['gustave_blade', 'celine_prism', 'bastian_aegis']) p.heroes[id] = { heroId: id, level: 1, exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} };
    let a; let b;
    for (let n = 1; n <= 320; n++) {
      const [r] = S.resolveSummonBatch(p, 1, rng, undefined, 0);
      total += 1;
      if (r.rarity === 'SSR') { ssrCount += 1; a ??= n; }
      if (r.rarity === 'SSS') b ??= n;
      if (owned[n]) {
        owned[n].push(Object.keys(p.heroes).length);
        ssrAt[n].push(Object.keys(p.heroes).filter((h) => ['SSR', 'SSS'].includes(S.EXPEDITION_HEROES_BY_ID[h].rarity)).length);
      }
    }
    firstSsr.push(a ?? 320); firstSss.push(b ?? 320);
  }
  return { runs, ssrRate: ssrCount / total, firstSsr: mean(firstSsr), firstSsrMax: Math.max(...firstSsr), firstSss: mean(firstSss), firstSssMax: Math.max(...firstSss),
    owned: Object.fromEntries(marks.map((m) => [m, +mean(owned[m]).toFixed(2)])), ssr: Object.fromEntries(marks.map((m) => [m, +mean(ssrAt[m]).toFixed(2)])) };
}

if (require.main === module) {
  const runs = Number(arg('runs', 200));
  const seed = Number(arg('seed', 11));
  const opt = { clears: Number(arg('clears', 1.5)), chests: Number(arg('chests', 0.8)), hidden: Number(arg('hidden', 0.5)), quests: Number(arg('quests', 0.8)), zones: Number(arg('zones', 0.8)), bench: Number(arg('bench', 0)) };
  const S = loadShared(arg('dist', defaultDist()));
  const all = Array.from({ length: runs }, (_, i) => simulate(S, seed * 1000 + i, opt));
  const keys = Object.keys(all[0].rows[0]).filter((k) => k !== 'realm');
  const table = all[0].rows.map((row, i) => Object.fromEntries([['realm', row.realm], ...keys.map((k) => [k, +mean(all.map((a) => a.rows[i][k])).toFixed(2)])]));
  console.log(`Kinh tế: ${runs} hồ sơ, seed ${seed}, dọn quái ${opt.clears} lần/vùng, rương ${pct(opt.chests)}, rương ẩn ${pct(opt.hidden)}, nhiệm vụ ${pct(opt.quests)}. Số liệu chụp NGAY TRƯỚC Trùm của mỗi vùng.`);
  console.table(table);
  const src = (k) => { const o = {}; for (const a of all) for (const [s, n] of Object.entries(a.led[k])) o[s] = (o[s] ?? 0) + n / runs; return Object.fromEntries(Object.entries(o).map(([s, n]) => [s, Math.round(n)])); };
  console.log('Nguồn Ấn:', src('seal'), ' Tinh Thể:', src('crystal'), ' EXP:', src('exp'), ' Ấn đổi từ Tinh Huy:', Math.round(mean(all.map((a) => a.exchanged))));
  console.log('Tinh Thể đã tiêu:', src('spent'));
  console.log('Còn dư sau Trùm cuối:', { crystal: Math.round(mean(all.map((a) => a.final.crystal))), seal: Math.round(mean(all.map((a) => a.final.seal))) });
  console.log('Cấp sau Trùm cuối:', mean(all.map((a) => a.finalLevel)).toFixed(1));
  const gacha = simulateGacha(S, seed, Number(arg('gacha', 2000)), [10, 30, 60, 100, 160, 300]);
  console.log('Khế Ước:', JSON.stringify(gacha));
  const out = arg('json');
  if (out) fs.writeFileSync(path.resolve(out), JSON.stringify({ runs, seed, opt, table, seal: src('seal'), crystal: src('crystal'), exp: src('exp'), gacha }, null, 1));
}
module.exports = { simulate, simulateGacha, questRewards };
