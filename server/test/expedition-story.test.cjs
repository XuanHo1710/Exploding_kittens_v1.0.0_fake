const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../dist/shared/src/index.js');

const OLD_IDS = [
  'prologue',
  ...S.EXPEDITION_REALMS.map((r) => `enter:${r.mapId}`),
  ...S.EXPEDITION_BOSSES.flatMap((b) => [`pre_boss:${b.bossId}`, `post_boss:${b.bossId}`]),
];
/** Bảy lựa chọn cuối hầm, mỗi vùng một: phải vọng lại ở cả hai kết. */
const ZONE_CHOICES = [['grain', 'eat'], ['grain', 'sow'], ['mail', 'deliver'], ['mail', 'burn'], ['pot', 'share'], ['pot', 'keep'], ['anchor', 'raise'], ['anchor', 'stay'], ['order', 'read'], ['order', 'melt'], ['bear', 'mo'], ['bear', 'to'], ['lamp', 'lit'], ['lamp', 'rest']];
const base = (over = {}) => ({
  playerId: 's', currentMapId: '01-dawn-meadow', unlockedMaps: ['01-dawn-meadow'], clearedGatekeepers: [], clearedBosses: [], openedChests: [],
  activeParty: ['gustave_blade', 'celine_prism', 'bastian_aegis'], heroes: {}, storySeen: [], ...over,
});

test('giữ nguyên 22 sceneId cũ, không trùng id, thêm cảnh mới', () => {
  for (const id of OLD_IDS) assert.ok(S.EXPEDITION_STORY_BY_ID[id], id);
  assert.equal(OLD_IDS.length, 22);
  assert.equal(new Set(S.EXPEDITION_STORY.map((s) => s.sceneId)).size, S.EXPEDITION_STORY.length);
  assert.ok(S.EXPEDITION_STORY.length > 22);
  for (const s of S.EXPEDITION_STORY) assert.equal(S.storySceneIdFor(s.trigger), s.sceneId, 'id khớp cách kích hoạt');
});

test('mọi tham chiếu trong cảnh đều tồn tại', () => {
  for (const s of S.EXPEDITION_STORY) {
    const t = s.trigger;
    if (t.bossId) assert.ok(S.EXPEDITION_BOSSES_BY_ID[t.bossId], s.sceneId);
    if (t.gkId) assert.ok(S.EXPEDITION_GATEKEEPERS_BY_ID[t.gkId], s.sceneId);
    if (t.mapId) assert.ok(S.EXPEDITION_REALMS_BY_ID[t.mapId], s.sceneId);
    if (t.zoneId) assert.equal(S.EXPEDITION_ZONES_BY_ID[t.zoneId]?.mapId, s.bgMapId, s.sceneId);
    if (t.championId) assert.ok(S.EXPEDITION_ZONES.some((z) => z.champion?.championId === t.championId && S.championZoneOf(t.championId) === z.zoneId), s.sceneId);
    assert.ok(S.EXPEDITION_REALMS_BY_ID[s.bgMapId], s.sceneId);
    assert.ok(S.STORY_CHAPTERS.some((c) => c.chapter === s.chapter), s.sceneId);
    for (const l of s.lines) {
      assert.ok(S.STORY_SPEAKERS[l.speaker], `${s.sceneId}: người nói ${l.speaker}`);
      assert.ok(l.text.trim().length > 0);
      assert.equal((l.text.match(/\*/g) ?? []).length % 2, 0, `${s.sceneId}: dấu nhấn lẻ: ${l.text}`);
      if (l.when?.hero) assert.ok(S.EXPEDITION_HEROES_BY_ID[l.when.hero], l.when.hero);
    }
  }
  for (const [id, sp] of Object.entries(S.STORY_SPEAKERS)) {
    if (!sp.portrait) continue;
    const [kind, ref] = sp.portrait.split(':');
    if (kind === 'hero') assert.ok(S.EXPEDITION_HEROES_BY_ID[ref], id);
    if (kind === 'boss') assert.ok(S.EXPEDITION_BOSSES_BY_ID[ref], id);
    if (kind === 'npc') assert.ok(S.EXPEDITION_NPCS_BY_ID[ref], id);
  }
});

test('lời thoại dân cư, nhiệm vụ, bia: dấu nhấn chẵn, người nói hợp lệ, không ô trống', () => {
  const check = (raw, at) => {
    assert.ok(typeof raw === 'string' && raw.trim().length > 0, at);
    assert.equal((raw.match(/\*/g) ?? []).length % 2, 0, `${at}: ${raw}`);
    if (raw[0] === '@' || raw[0] === '?') {
      const who = raw.slice(1, raw.indexOf('|'));
      assert.ok(S.EXPEDITION_HEROES_BY_ID[who], `${at}: ${who}`);
    }
  };
  for (const [id, script] of Object.entries(S.NPC_SCRIPTS)) {
    assert.ok(S.EXPEDITION_NPCS_BY_ID[id], id);
    for (const g of script.greet) g.lines.forEach((l) => check(l, id));
    for (const t of script.topics) { t.lines.forEach((l) => check(l, id)); (t.replies ?? []).forEach((r) => r.lines.forEach((l) => check(l, id))); }
    check(script.bye, id);
  }
  for (const q of S.EXPEDITION_QUESTS) {
    for (const part of ['offer', 'remind', 'thanks']) (q[part] ?? []).forEach((l) => check(l, q.questId));
    for (const o of q.stages.flatMap((s) => s.objectives)) { (o.lines ?? []).forEach((l) => check(l, q.questId)); (o.choices ?? []).forEach((c) => c.lines.forEach((l) => check(l, c.id))); }
  }
  for (const l of S.EXPEDITION_LORE) { l.lines.forEach((x) => check(x, l.loreId)); (l.remark ?? []).forEach((x) => check(x, l.loreId)); }
});

test('cốt truyện mới không còn dấu vết cũ', () => {
  const all = JSON.stringify([S.EXPEDITION_STORY, S.NPC_SCRIPTS, S.EXPEDITION_QUESTS, S.EXPEDITION_LORE]).toLowerCase();
  for (const w of ['họa sư', 'hoạ sư', 'hoạ sĩ', 'họa sĩ', 'bức họa', 'bức tranh', 'cây cọ', 'nét cọ', 'sắc ấn', 'celesta', 'hóa tro', 'vĩnh dạ']) assert.ok(!all.includes(w), `còn chữ "${w}"`);
});

test('lời riêng của anh hùng chỉ hiện khi có trong đội', () => {
  const scene = S.storySceneFor({ kind: 'enter', mapId: '02-everfrost-peaks' });
  const without = S.visibleStoryLines(scene, base());
  const withSeOk = S.visibleStoryLines(scene, base({ reserveParty: ['lyra_frostbow'] }));
  assert.equal(withSeOk.length, without.length + 1);
  assert.ok(withSeOk.some((l) => l.speaker === 'lyra_frostbow'));
  assert.ok(S.visibleStoryLines(scene, null).length > 0, 'thiếu hồ sơ vẫn phát được');
  for (const heroId of Object.keys(S.EXPEDITION_HEROES_BY_ID)) {
    assert.ok(S.EXPEDITION_STORY.some((s) => s.lines.some((l) => l.speaker === heroId)), `${heroId} chưa có lời nào`);
  }
  for (const s of S.EXPEDITION_STORY) assert.ok(S.visibleStoryLines(s, base()).length >= 3, s.sceneId);
});

test('thứ tự phát cảnh trên bản đồ', () => {
  const p = base();
  const next = () => S.nextStoryScene(p, p.currentMapId)?.sceneId;
  const see = () => { const id = next(); p.storySeen.push(id); return id; };
  assert.equal(see(), 'prologue');
  assert.equal(see(), 'enter:01-dawn-meadow');
  assert.equal(next(), undefined);
  p.clearedGatekeepers.push('01-dawn-meadow_gk_1');
  assert.equal(see(), 'gk:01-dawn-meadow_gk_1');
  p.clearedBosses.push('sylvan_warden');
  assert.equal(see(), 'post_boss:sylvan_warden');
  assert.equal(next(), undefined);
  // người chơi cũ: đã xem 22 cảnh, không bị dồn cảnh Gác Cổng
  const old = base({
    currentMapId: '06-nocturne-veil', unlockedMaps: S.EXPEDITION_REALMS.map((r) => r.mapId), storySeen: [...OLD_IDS],
    clearedGatekeepers: S.EXPEDITION_GATEKEEPERS.map((g) => g.gkId), clearedBosses: S.EXPEDITION_BOSSES.map((b) => b.bossId),
  });
  assert.equal(S.nextStoryScene(old, old.currentMapId), undefined);
  assert.equal(S.storySceneAllowed(old, S.storySceneFor({ kind: 'after_gk', gkId: '06-nocturne-veil_gk_2' })), true);
});

test('hai kết khác nhau, đều có danh đề, và phản ánh lựa chọn phụ', () => {
  const p = base({ flags: { ending: 'release' } });
  const all = { ...p, storySeen: [...OLD_IDS] };
  assert.equal(S.nextStoryScene(all, '01-dawn-meadow').sceneId, 'ending:release');
  assert.equal(S.storySceneAllowed(all, S.EXPEDITION_STORY_BY_ID['ending:share']), false);
  assert.equal(S.storySceneAllowed(base(), S.EXPEDITION_STORY_BY_ID['ending:release']), false);
  const rel = S.visibleStoryLines(S.EXPEDITION_STORY_BY_ID['ending:release'], p).map((l) => l.text);
  const sha = S.visibleStoryLines(S.EXPEDITION_STORY_BY_ID['ending:share'], p).map((l) => l.text);
  assert.ok(rel.filter((t) => sha.includes(t)).length < rel.length / 3);
  for (const e of ['release', 'share']) {
    const scene = S.EXPEDITION_STORY_BY_ID[`ending:${e}`];
    assert.equal(scene.credits, true);
    for (const [k, v] of [['water', 'camp'], ['water', 'caravan'], ['forge', 'open'], ['forge', 'closed'], ['vong', 'truth'], ['vong', 'gentle'], ['mo', 'wake'], ['mo', 'sleep'], ...ZONE_CHOICES]) {
      const plain = S.visibleStoryLines(scene, base({ flags: { ending: e } })).length;
      assert.equal(S.visibleStoryLines(scene, base({ flags: { ending: e, [k]: v } })).length, plain + 1, `${e} ${k}=${v}`);
    }
    assert.ok(S.visibleStoryLines(scene, base({ flags: { ending: e, mother_name: true } })).some((l) => l.text.includes('Lam')));
  }
});

test('cờ kết lạ bị bỏ qua', () => {
  for (const v of ['x', true, 1, '']) assert.equal(S.storyEndingOf(base({ flags: { ending: v } })), null);
});

test('mỗi khu có cảnh mở, mỗi Quán Quân có cảnh trước và sau; phát đúng lúc', () => {
  for (const z of S.EXPEDITION_ZONES) assert.ok(S.storySceneFor({ kind: 'zone', zoneId: z.zoneId }), z.zoneId);
  for (const z of S.EXPEDITION_ZONES.filter((x) => x.champion)) {
    assert.ok(S.storySceneFor({ kind: 'pre_champion', championId: z.champion.championId }), z.zoneId);
    assert.ok(S.storySceneFor({ kind: 'after_champion', championId: z.champion.championId }), z.zoneId);
  }
  const seen = ['prologue', 'enter:01-dawn-meadow', 'gk:01-dawn-meadow_gk_1'];
  const p = base({ storySeen: [...seen] });
  const next = () => S.nextStoryScene(p, p.currentMapId)?.sceneId;
  assert.equal(next(), undefined);
  p.visitedZones = ['01-dawn-meadow-wilds'];
  assert.equal(next(), undefined, 'ra khỏi khu rồi thì không phát cảnh của khu');
  p.currentZoneId = '01-dawn-meadow-wilds';
  assert.equal(next(), 'zone:01-dawn-meadow-wilds');
  p.storySeen.push('zone:01-dawn-meadow-wilds');
  p.currentZoneId = '01-dawn-meadow-dungeon';
  p.visitedZones.push('01-dawn-meadow-dungeon');
  assert.equal(next(), 'zone:01-dawn-meadow-dungeon');
  p.storySeen.push('zone:01-dawn-meadow-dungeon');
  const pre = S.storySceneFor({ kind: 'pre_champion', championId: '01-dawn-meadow-dungeon_champion' });
  assert.equal(S.storySceneAllowed(p, pre), true);
  assert.equal(S.storySceneAllowed(base(), pre), false);
  assert.equal(next(), undefined);
  p.clearedChampions = ['01-dawn-meadow-dungeon_champion'];
  assert.equal(next(), 'after_champion:01-dawn-meadow-dungeon_champion');
  // máy chủ không cho ghi nhận bừa cảnh khu chưa tới
  assert.equal(S.storySceneAllowed(base(), S.storySceneFor({ kind: 'zone', zoneId: '07-aurora-zenith-wilds' })), false);
});

test('hồ sơ cũ đã hạ Trùm: cảnh khu không bắt đi tìm Ấn nữa mà vẫn có chuyện để nghe', () => {
  for (const s of S.EXPEDITION_STORY.filter((x) => x.trigger.kind === 'zone')) {
    const boss = S.EXPEDITION_REALMS_BY_ID[s.bgMapId].bossAltar.bossId;
    const fresh = S.visibleStoryLines(s, base());
    const old = S.visibleStoryLines(s, base({ clearedBosses: [boss] }));
    assert.ok(old.length >= 3, s.sceneId);
    assert.ok(!old.some((l) => /đài lửa.*(đóng|bị vùi|ấn)/i.test(l.text) && l.when?.notBoss), s.sceneId);
    assert.ok(fresh.length >= old.length, s.sceneId);
  }
});
