/**
 * Bộ đòn riêng của 57 loại quái thường và thú (MONSTER_KITS): 29 loài cũ (đợt 013), 14 loài mới và 14 biến thể (đợt 014).
 * Không bật game, không mở trình duyệt: gộp mã client + shared bằng esbuild rồi chạy thẳng trong node.
 *
 * Kiểm: mỗi loài có tên đòn riêng, không hai loài trùng cả bộ 3 đòn, mọi kiểu ra đòn đều có vũ đạo,
 * nhịp đầu không dưới 400 ms, đòn nặng có lấy đà rõ, lời báo nói cách né, kết quả cố định theo id quái,
 * tổng sức đánh không cao hơn trước đợt 013, hiệu ứng astral-monsters có thật và rơi đúng nhịp.
 * Đợt 014: loài mới không mạnh hơn loài cũ cùng vùng, nhịp đầu từ 440 ms; biến thể khác loài gốc ít nhất một đòn,
 * không mạnh hơn loài gốc; vũ đạo loài mới chỉ dùng 8 hàng của sheet battle2.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);
const esbuild = require(path.join(ROOT, 'client/node_modules/esbuild'));

globalThis.window ??= { matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { search: '' } };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };

function load() {
  const contents = [
    "export * as F from './foe-choreo';",
    "export * as W from './foe-choreo-wild';",
    "export { CHOREO_FX } from './foe-choreo-core';",
    "export * as SP from './foe-choreo-species';",
    "export * as SB from './foe-choreo-species-b';",
    "export * as S from '../../../shared/src';",
  ].join('\n');
  const { outputFiles } = esbuild.buildSync({
    stdin: { contents, resolveDir: path.join(ROOT, 'client/src/expedition'), loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', define: { 'import.meta.env': '{"DEV":false}' },
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}
const { F, W, S, SP, SB, CHOREO_FX } = load();

const MONSTERS = 'verdant_slime briar_goblin highway_bandit frost_wisp yeti_brute sand_wyrm tomb_mummy venom_spider lantern_jelly drowned_corsair ember_imp lava_salamander cult_acolyte dusk_bat hollow_wraith prism_moth star_sentinel'.split(' ');
const ANIMALS = 'wild_boar red_fox rabbit chicken sheep snow_owl mountain_goat desert_camel reef_crab sea_turtle cow horse'.split(' ');
const OLD = [...MONSTERS, ...ANIMALS];
/** đợt 014 (danh sách chốt trong specs/014-expedition-bestiary/contracts/ownership.md), kèm vùng xuất hiện */
const NEW_SPECIES = { thorn_beetle: 1, pollen_sprite: 1, frost_lynx: 2, glacier_golem: 2, dune_scorpion: 3, sand_djinn: 3, abyss_eel: 4, puffer_mine: 4, magma_slug: 5, ash_harpy: 5, shade_stalker: 6, bone_hound: 6, aurora_ray: 7, crystal_mantis: 7 };
/** biến thể: [loài gốc, vùng, nguyên tố] */
const VARIANTS = {
  golden_hare: ['rabbit', 1, 'Solar'], briar_chieftain: ['briar_goblin', 1, 'Verdant'], frost_slime: ['verdant_slime', 2, 'Frost'], snow_boar: ['wild_boar', 2, 'Frost'],
  sun_moth: ['prism_moth', 3, 'Solar'], sand_bandit: ['highway_bandit', 3, 'Solar'], tide_slime: ['verdant_slime', 4, 'Tide'], deep_wisp: ['frost_wisp', 4, 'Tide'],
  ember_bat: ['dusk_bat', 5, 'Pyre'], ash_spider: ['venom_spider', 5, 'Pyre'], void_slime: ['verdant_slime', 6, 'Astral'], phantom_fox: ['red_fox', 6, 'Astral'],
  crystal_spider: ['venom_spider', 7, 'Frost'], storm_yeti: ['yeti_brute', 7, 'Astral'],
};
const FRESH = [...Object.keys(NEW_SPECIES), ...Object.keys(VARIANTS)];
const ALL = [...OLD, ...FRESH];
const REGION_OF = { ...NEW_SPECIES, ...Object.fromEntries(Object.entries(VARIANTS).map(([id, [, r]]) => [id, r])) };
const NEW_ANIMS = ['burrow', 'spit', 'roar', 'charge', 'grab', 'summon'];

const styleOf = (key) => { const m = S.EXPEDITION_MONSTERS.find((x) => x.monsterId === key); return m?.style ?? m?.aiStyle ?? 'brute'; };
const actorOf = (key, extra = {}) => ({ templateId: key, aiStyle: styleOf(key), nameVi: key, ...extra });
const SIG = { nameVi: 'Đòn Đầu Đàn', hitBeatsMs: [500], powerMult: 1.2 };
const attacks = (key, extra) => S.monsterAttackMoves(actorOf(key, extra));
/** 3 đòn thường + Tuyệt Kỹ (thường và đầu đàn) + Tuyệt Kỹ cả đội. */
const allMoves = (key) => [...attacks(key), S.monsterSpecialMove(actorOf(key)), S.monsterSpecialMove(actorOf(key, { signatureMove: SIG })), S.monsterAoeSpecialMove(actorOf(key))];

/** Sức đánh trung bình của 3 đòn thường (đòn cả đội nhân 3) trước đợt 013, đo từ bản sao lưu server/tmp/backup-before-013. */
const BUDGET_BEFORE_013 = {
  verdant_slime: 1.185, briar_goblin: 1.385, wild_boar: 1.415, red_fox: 1.24, rabbit: 1.23, chicken: 1.31, sheep: 2.15, highway_bandit: 1.325,
  frost_wisp: 2.405, yeti_brute: 2.225, snow_owl: 1.345, mountain_goat: 1.73, sand_wyrm: 1.305, tomb_mummy: 1.895, desert_camel: 2.495,
  venom_spider: 1.255, lantern_jelly: 2.12, drowned_corsair: 1.325, reef_crab: 1.73, sea_turtle: 1.72, ember_imp: 2.12, lava_salamander: 1.49,
  cult_acolyte: 2.49, cow: 1.325, dusk_bat: 1.33, hollow_wraith: 1.505, prism_moth: 1.27, horse: 1.335, star_sentinel: 1.585,
};
const budget = (mv) => mv.reduce((s, x) => s + x.powerMult * x.weight * (x.targetScope === 'all' ? 3 : 1), 0) / mv.reduce((s, x) => s + x.weight, 0);

test('đủ 57 loại, loại nào cũng có bộ 3 đòn riêng, Tuyệt Kỹ và Tuyệt Kỹ cả đội', () => {
  assert.equal(ALL.length, 57);
  for (const id of FRESH) assert.ok(S.EXPEDITION_MONSTERS_BY_ID[id], `${id}: chưa có trong bestiary`);
  assert.deepEqual(Object.keys(S.MONSTER_KITS).sort(), [...ALL].sort());
  for (const key of ALL) {
    const mv = attacks(key);
    assert.equal(mv.length, 3, key);
    for (const m of mv) assert.ok(m.moveId.startsWith(`${key}_`) && !/_m\d_/.test(m.moveId), `${key}: ${m.moveId} không phải đòn riêng`);
    assert.equal(S.monsterSpecialMove(actorOf(key)).nameVi, S.MONSTER_KITS[key].special[0]);
    assert.equal(S.monsterAoeSpecialMove(actorOf(key)).nameVi, S.MONSTER_KITS[key].aoe[0]);
  }
});

test('tên đòn không lặp: trong một loài và giữa các loài', () => {
  const owner = new Map();
  const clash = [];
  for (const key of ALL) for (const m of allMoves(key)) {
    const was = owner.get(m.nameVi);
    if (was && was !== key) clash.push(`${m.nameVi}: ${was} và ${key}`);
    owner.set(m.nameVi, key);
  }
  assert.deepEqual(clash, []);
  for (const key of ALL) {
    const names = attacks(key).map((m) => m.nameVi);
    assert.equal(new Set(names).size, 3, `${key} có hai đòn trùng tên`);
  }
});

test('không hai loài trùng cả bộ 3 đòn (tên, hay kiểu ra đòn + nhịp)', () => {
  const byName = new Map(), byShape = new Map();
  for (const key of ALL) {
    const mv = attacks(key);
    const names = mv.map((m) => m.nameVi).sort().join('|');
    const shape = mv.map((m) => `${m.anim}:${m.hitBeatsMs.join(',')}:${m.targetScope}`).sort().join('|');
    assert.ok(!byName.has(names), `${key} trùng tên cả bộ với ${byName.get(names)}`);
    assert.ok(!byShape.has(shape), `${key} trùng kiểu và nhịp cả bộ với ${byShape.get(shape)}`);
    byName.set(names, key), byShape.set(shape, key);
  }
});

test('ENEMY_ATTACK_ANIMS: kiểu nào cũng có vũ đạo chung, và 6 kiểu mới đều được loài nào đó dùng', () => {
  for (const anim of S.ENEMY_ATTACK_ANIMS) {
    const c = W.FALLBACK[anim];
    assert.ok(c && typeof c.pose === 'function', `thiếu vũ đạo chung cho '${anim}'`);
    const p = c.pose({ now: 0, rel: 0, beatT: [0], dir: 1, phase: 1, enraged: false });
    assert.ok(Number.isFinite(p.push) && Number.isFinite(p.lift), anim);
  }
  for (const anim of NEW_ANIMS) assert.ok(S.ENEMY_ATTACK_ANIMS.includes(anim), anim);
  const used = new Set(ALL.flatMap((key) => allMoves(key).map((m) => m.anim)));
  for (const anim of NEW_ANIMS) assert.ok(used.has(anim), `chưa loài nào dùng kiểu '${anim}'`);
  for (const key of ALL) for (const m of allMoves(key)) assert.ok(S.ENEMY_ATTACK_ANIMS.includes(m.anim), `${m.moveId}: kiểu '${m.anim}' lạ`);
});

test('mọi đòn của 57 loại có vũ đạo riêng (không rơi về vũ đạo chung) và có vùng nguy hiểm viết tay', () => {
  const fallback = new Set(Object.values(W.FALLBACK));
  const bad = [];
  for (const key of ALL) for (const m of attacks(key)) {
    const c = F.enemyChoreoFor(m.moveId, m.anim);
    if (!c || fallback.has(c)) bad.push(`${m.moveId}: vũ đạo chung`);
    if (!S.REALTIME_PATTERNS[m.moveId]) bad.push(`${m.moveId}: không có vùng nguy hiểm viết tay`);
  }
  assert.deepEqual(bad, []);
});

test('nhịp đầu không dưới 400 ms, nhịp tăng dần, hai nhịp cách nhau ít nhất 200 ms', () => {
  const bad = [];
  for (const key of ALL) for (const m of allMoves(key)) {
    const b = m.hitBeatsMs;
    if (b[0] < 400) bad.push(`${m.moveId}: nhịp đầu ${b[0]}`);
    for (let i = 1; i < b.length; i++) if (b[i] - b[i - 1] < 200) bad.push(`${m.moveId}: nhịp ${i} sát nhịp trước (${b[i - 1]} → ${b[i]})`);
  }
  assert.deepEqual(bad, []);
});

test('đòn nặng lấy đà rõ: đòn một nhịp sức ≥1.35 chạm từ 700 ms, đòn nhử tới nhịp thật từ 1000 ms', () => {
  const bad = [];
  for (const key of ALL) for (const m of attacks(key)) {
    const b = m.hitBeatsMs;
    if (b.length === 1 && m.powerMult >= 1.35 && b[0] < 700) bad.push(`${m.moveId}: sức ${m.powerMult} mà chạm lúc ${b[0]}`);
    if (m.isDelayedFeint && b[b.length - 1] < 1000) bad.push(`${m.moveId}: nhịp thật của đòn nhử tới sớm (${b[b.length - 1]})`);
    if (m.targetScope === 'all' && b[0] < 540) bad.push(`${m.moveId}: đòn cả đội tới sớm (${b[0]})`);
  }
  for (const key of ALL) for (const m of [S.monsterSpecialMove(actorOf(key)), S.monsterAoeSpecialMove(actorOf(key))]) {
    if (m.hitBeatsMs[m.hitBeatsMs.length - 1] < 900) bad.push(`${m.moveId}: Tuyệt Kỹ chạm sớm`);
  }
  assert.deepEqual(bad, []);
});

test('lời báo nói rõ cách tránh (đỡ, lướt, nhảy, bước, lùi, chạy, chờ) và ngắn gọn', () => {
  const how = /đỡ|lướt|nhảy|bước|lùi|chạy|chờ|đứng|phản/i;
  const bad = [];
  for (const key of ALL) for (const m of allMoves(key)) {
    if (!how.test(m.telegraphVi)) bad.push(`${m.moveId}: "${m.telegraphVi}"`);
    if (m.telegraphVi.length > 110) bad.push(`${m.moveId}: lời báo dài ${m.telegraphVi.length} ký tự`);
    if (m.nameVi.length > 22) bad.push(`${m.moveId}: tên dài "${m.nameVi}"`);
  }
  assert.deepEqual(bad, []);
});

test('cố định theo id quái: gọi lại, đổi uid, đổi tên, đổi kiểu AI, đổi bậc _t2 / _lead vẫn ra đúng bộ đòn', () => {
  for (const key of ALL) {
    const a = attacks(key);
    assert.deepEqual(attacks(key), a, key);
    assert.deepEqual(attacks(key, { uid: 'other', nameVi: 'Khác' }), a, `${key}: đổi uid`);
    assert.deepEqual(S.monsterAttackMoves({ templateId: key, aiStyle: 'caster' }), a, `${key}: đổi kiểu AI`);
    assert.deepEqual(S.monsterAttackMoves({ templateId: `${key}_t2`, aiStyle: styleOf(key) }), a, `${key}_t2`);
    assert.deepEqual(S.monsterAttackMoves({ templateId: `${key}_lead`, aiStyle: styleOf(key) }), a, `${key}_lead`);
    assert.deepEqual(S.monsterSpecialMove(actorOf(key)), S.monsterSpecialMove(actorOf(key)), key);
    assert.deepEqual(S.monsterAoeSpecialMove(actorOf(key)), S.monsterAoeSpecialMove(actorOf(key)), key);
  }
});

test('dễ hơn chứ không khó hơn: sức đánh trung bình mỗi loài không cao hơn trước đợt 013', () => {
  const bad = [];
  for (const key of OLD) {
    const now = budget(attacks(key));
    if (now > BUDGET_BEFORE_013[key] + 1e-9) bad.push(`${key}: ${now.toFixed(3)} > ${BUDGET_BEFORE_013[key]}`);
  }
  assert.deepEqual(bad, []);
});

// ------------------------------------------------------------------ đợt 014: loài mới và biến thể

/** Trần của từng vùng, đo từ loài cũ trong `REALM_MONSTER_POOLS`: tổng sức, đòn đánh một người, đòn cả đội. */
const CAP = Object.fromEntries(Object.entries(S.REALM_MONSTER_POOLS).map(([, pool], i) => {
  const kits = pool.filter((k) => OLD.includes(k)).map((k) => attacks(k));
  const top = (scope) => Math.max(0, ...kits.flat().filter((m) => m.targetScope === scope).map((m) => m.powerMult));
  return [i + 1, { budget: Math.max(...kits.map(budget)), single: top('single'), all: top('all') }];
}));

test('loài mới và biến thể không mạnh hơn loài cũ cùng vùng; biến thể không mạnh hơn loài gốc', () => {
  assert.equal(Object.keys(CAP).length, 7);
  const bad = [];
  for (const key of FRESH) {
    const cap = CAP[REGION_OF[key]], mv = attacks(key), now = budget(mv);
    if (now > cap.budget + 1e-9) bad.push(`${key}: tổng sức ${now.toFixed(3)} > ${cap.budget.toFixed(3)} của vùng ${REGION_OF[key]}`);
    for (const m of mv) if (m.powerMult > cap[m.targetScope] + 1e-9) bad.push(`${m.moveId}: sức ${m.powerMult} > ${cap[m.targetScope]} của vùng`);
    const base = VARIANTS[key]?.[0];
    if (base && now > budget(attacks(base)) + 1e-9) bad.push(`${key}: tổng sức ${now.toFixed(3)} > loài gốc ${base}`);
  }
  assert.deepEqual(bad, []);
});

test('loài mới và biến thể: nhịp đầu từ 440 ms, đòn nặng một nhịp từ 700 ms', () => {
  const bad = [];
  for (const key of FRESH) for (const m of allMoves(key)) {
    if (m.hitBeatsMs[0] < 440) bad.push(`${m.moveId}: nhịp đầu ${m.hitBeatsMs[0]}`);
  }
  for (const key of FRESH) for (const m of attacks(key)) {
    if (m.hitBeatsMs.length === 1 && m.powerMult >= 1.35 && m.hitBeatsMs[0] < 700) bad.push(`${m.moveId}: đòn nặng chạm lúc ${m.hitBeatsMs[0]}`);
  }
  assert.deepEqual(bad, []);
});

test('biến thể: đúng loài gốc, đúng nguyên tố, đổi tên mọi chiêu, thay ít nhất một đòn', () => {
  const bad = [];
  for (const [id, [base, , element]] of Object.entries(VARIANTS)) {
    assert.equal(S.MONSTER_VARIANT_BASE[id], base, id);
    assert.equal(S.monsterSpeciesOf(id), base, `${id}: monsterSpeciesOf`);
    assert.equal(S.EXPEDITION_MONSTERS_BY_ID[id].baseId, base, `${id}: baseId trong bestiary`);
    if (S.EXPEDITION_MONSTERS_BY_ID[id].element !== element) bad.push(`${id}: nguyên tố ${S.EXPEDITION_MONSTERS_BY_ID[id].element}, bảng chốt là ${element}`);
    const mine = allMoves(id), theirs = allMoves(base);
    const names = new Set(theirs.map((m) => m.nameVi));
    for (const m of mine) if (names.has(m.nameVi)) bad.push(`${m.moveId}: giữ tên "${m.nameVi}" của loài gốc`);
    const shape = (m, k) => `${m.moveId.slice(k.length)}|${m.anim}|${m.hitBeatsMs}|${m.targetScope}`;
    const own = new Set(attacks(base).map((m) => shape(m, base)));
    if (attacks(id).every((m) => own.has(shape(m, id)))) bad.push(`${id}: không thay đòn nào của ${base}`);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(Object.keys(S.MONSTER_VARIANT_BASE).sort(), Object.keys(VARIANTS).sort());
});

test('biến thể: vùng nguy hiểm của đòn giữ lấy của loài gốc, đúng màu nguyên tố, không thừa mẫu cho đòn đã thay', () => {
  const { VARIANT_PATTERN_OF } = require('../dist/shared/src/expedition/realtime-patterns-wild.js');
  for (const [id, [base, theme, , replaced]] of Object.entries(VARIANT_PATTERN_OF)) {
    assert.equal(base, VARIANTS[id]?.[0], id);
    assert.equal(theme, S.EXPEDITION_MONSTERS_BY_ID[id].element.toLowerCase(), `${id}: màu mẫu`);
    const kept = attacks(id).map((m) => m.moveId.slice(id.length + 1));
    assert.ok(!kept.includes(replaced) && attacks(base).some((m) => m.moveId === `${base}_${replaced}`), `${id}: đuôi đã thay "${replaced}" sai`);
    for (const m of attacks(id)) {
      const p = S.REALTIME_PATTERNS[m.moveId];
      assert.ok(p, `${m.moveId}: không có mẫu`);
      for (const h of p.hazards) if (h.hitFx) assert.ok(h.hitFx.includes(`foe-${theme}-`), `${m.moveId}: ${h.hitFx}`);
    }
    assert.ok(!S.REALTIME_PATTERNS[`${id}_${replaced}`], `${id}_${replaced}: mẫu thừa`);
  }
  assert.deepEqual(Object.keys(VARIANT_PATTERN_OF).sort(), Object.keys(VARIANTS).sort());
});

test('đòn hợp tính chất: Dễ Nổ có đòn tự bùng báo trước dài, Đầu Đàn hô hào, Nhanh Nhẹn có chuỗi bốn nhịp, bọ cạp gây Trúng Độc', () => {
  const traitOf = (id) => S.EXPEDITION_MONSTERS_BY_ID[id].traits?.[0];
  for (const id of Object.keys(VARIANTS)) {
    const mv = attacks(id);
    if (traitOf(id) === 'volatile') assert.ok(mv.some((m) => m.targetScope === 'all' && m.hitBeatsMs[0] >= 1000 && /bùng|nổ/i.test(m.telegraphVi)), `${id}: thiếu đòn tự bùng`);
    if (traitOf(id) === 'leader') assert.ok(mv.some((m) => m.anim === 'roar' && /hô/i.test(m.nameVi)), `${id}: thiếu đòn hô hào`);
    if (traitOf(id) === 'swift') assert.ok(mv.some((m) => m.hitBeatsMs.length === 4), `${id}: thiếu chuỗi nhanh`);
  }
  assert.ok(attacks('dune_scorpion').some((m) => m.applies?.some((a) => a.status === 'poison')), 'bọ cạp không gây Trúng Độc');
});

test('vũ đạo loài mới và biến thể chỉ dùng 8 hàng sheet battle2 của quái, khung 0..5; biến thể dùng bộ động tác của loài gốc', () => {
  const { SPECIES } = SP;
  const bad = [];
  for (const id of FRESH) {
    const sp = SPECIES[id];
    assert.ok(sp, `${id}: chưa có bộ động tác`);
    for (const [name, sig] of Object.entries(sp.acts)) for (const row of sig.rows) {
      if (!/^[MLSBGXTE][0-5][0-5]?$/.test(row[4])) bad.push(`${id}.${name}: ô "${row[4]}"`);
    }
  }
  for (const [id, [base]] of Object.entries(VARIANTS)) {
    assert.deepEqual(Object.keys(SPECIES[id].acts).sort(), Object.keys(SPECIES[base].acts).sort(), `${id}: bộ động tác khác ${base}`);
    for (const [name, sig] of Object.entries(SPECIES[id].acts)) assert.deepEqual(sig.rows.map((r) => r[4]), SPECIES[base].acts[name].rows.map((r) => r[4]), `${id}.${name}: đổi ô sheet`);
  }
  assert.deepEqual(bad, []);
});

test('Gác Cổng vẫn sinh đòn theo khuôn cũ (id <khoá>_m1_<kiểu>), không bị bộ đòn riêng đè', () => {
  const leads = S.EXPEDITION_GATEKEEPERS.map((g) => g.enemies[0]);
  assert.ok(leads.length >= 8, 'không tìm thấy Gác Cổng nào để kiểm');
  for (const u of leads) {
    const key = S.monsterKeyOf(u.enemyId);
    assert.ok(!S.MONSTER_KITS[key], `${key}: Gác Cổng lọt vào bộ đòn riêng`);
    const mv = S.monsterAttackMoves({ templateId: u.enemyId, aiStyle: u.aiStyle, signatureMove: { nameVi: u.attackNameVi, hitBeatsMs: u.hitBeatsMs, powerMult: u.hitPowerMult } });
    assert.ok(mv.some((m) => m.moveId.startsWith(`${key}_m1_`) && m.nameVi === u.attackNameVi), `${key}: ${mv.map((m) => `${m.moveId}=${m.nameVi}`).join(', ')}`);
    for (const m of mv) assert.ok(S.hasPattern(m.moveId), `${m.moveId}: không có vùng nguy hiểm`);
  }
});

test('đòn số 2, 3 của Gác Cổng có tên riêng, không trùng nhau và không trùng tên đòn của 57 loại', () => {
  const kitNames = new Set(ALL.flatMap((key) => allMoves(key).map((m) => m.nameVi)));
  const seen = new Map();
  const bad = [];
  for (const g of S.EXPEDITION_GATEKEEPERS) {
    const u = g.enemies[0];
    const mv = S.monsterAttackMoves({ templateId: u.enemyId, aiStyle: u.aiStyle, signatureMove: { nameVi: u.attackNameVi, hitBeatsMs: u.hitBeatsMs, powerMult: u.hitPowerMult } });
    for (const m of mv.slice(1)) {
      if (seen.has(m.nameVi)) bad.push(`${m.nameVi}: ${seen.get(m.nameVi)} và ${m.moveId}`);
      if (kitNames.has(m.nameVi)) bad.push(`${m.moveId}: "${m.nameVi}" trùng đòn của quái thường`);
      seen.set(m.nameVi, m.moveId);
    }
  }
  assert.deepEqual(bad, []);
});

// ------------------------------------------------------------------ hiệu ứng astral-monsters

const FX_DIR = path.join(ROOT, 'tools/expedition/pixelfx/src/fx/astral-monsters');
const INDEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'database-astral-expedition/vfx/pixelfx/index.json'), 'utf8')).fx;
const MANIFEST = fs.readFileSync(path.join(ROOT, 'database-astral-expedition/manifest.json'), 'utf8');

test('15 hiệu ứng astral-monsters (7 của đợt 013, 8 của đợt 014): có mã vẽ, đã nướng ra ảnh, có trong mục lục và manifest, mốc chạm khớp mã vẽ', () => {
  assert.equal(Object.keys(W.MONSTER_FX).length, 15);
  for (const [id, [hitMs, ms, flat]] of Object.entries(W.MONSTER_FX)) {
    const src = fs.readFileSync(path.join(FX_DIR, `${id}.js`), 'utf8');
    const dur = Number(/duration:\s*([\d.]+)/.exec(src)?.[1]), hit = Number(/hit:\s*([\d.]+)/.exec(src)?.[1]);
    assert.equal(Math.round(dur * 1000), ms, `${id}: độ dài`);
    assert.equal(Math.round(hit * 1000), hitMs, `${id}: mốc chạm`);
    assert.equal(/flat:\s*true/.test(src), flat, `${id}: nằm trên đất`);
    const e = INDEX[`astral-monsters/${id}`];
    assert.ok(e, `${id}: chưa có trong vfx/pixelfx/index.json`);
    assert.equal(e.ms, ms, `${id}: ảnh nướng cũ, độ dài khác mã vẽ`);
    assert.ok(fs.existsSync(path.join(ROOT, `database-astral-expedition/vfx/pixelfx/astral-monsters/${id}.png`)), `${id}: thiếu ảnh`);
    assert.ok(MANIFEST.includes(`astral-monsters/${id}.png`), `${id}: chưa đăng ký manifest`);
  }
});

/** Chạy emit của vũ đạo từ trước nhịp đầu tới sau nhịp cuối, gom các hiệu ứng astral-monsters kèm lúc bắt đầu. */
function monsterCues(c, beatT) {
  const out = [];
  if (!c.emit) return out;
  for (let now = beatT[0] - 1600; now < beatT[beatT.length - 1] + 600; now += 16) {
    for (const cue of c.emit({ now, rel: now - beatT[0], beatT, dir: 1, phase: 1, enraged: false })) {
      if (cue.fx.startsWith('astral-monsters/')) out.push({ id: cue.fx.slice(16).split('@')[0], start: now + (cue.delayMs ?? 0), cue });
    }
  }
  return out;
}

test('đòn kiểu mới phát hiệu ứng riêng của kiểu, cú chạm của hiệu ứng rơi đúng nhịp thật', () => {
  const WANT = { burrow: ['burrow-warn', 'burrow-burst'], spit: ['spit-splat'], roar: ['roar-wave'], charge: ['charge-dust'], grab: ['grab-claws'], summon: ['summon-sigil'] };
  const EVERY = new Set(['burrow', 'spit', 'charge', 'grab']);
  const bad = [];
  let checked = 0;
  for (const key of ALL) for (const m of allMoves(key)) {
    const want = WANT[m.anim];
    if (!want) continue;
    const c = F.enemyChoreoFor(m.moveId, m.anim);
    const beatT = m.hitBeatsMs.map((b) => b + 5000);
    const cues = monsterCues(c, beatT);
    const preload = CHOREO_FX.get(c) ?? [];
    for (const id of want) {
      const mine = cues.filter((q) => q.id === id);
      const need = EVERY.has(m.anim) ? beatT.length : 1;
      if (mine.length !== need) bad.push(`${m.moveId}: ${id} phát ${mine.length} lần, cần ${need}`);
      for (const q of mine) {
        const land = q.start + W.MONSTER_FX[id][0];
        if (!beatT.some((b) => Math.abs(b - land) <= 2)) bad.push(`${m.moveId}: ${id} chạm lúc ${land - 5000}, nhịp ${m.hitBeatsMs.join(',')}`);
        if (!q.cue.fx.includes('@')) bad.push(`${m.moveId}: ${id} không tô màu nguyên tố`);
      }
      if (!preload.some((f) => f.startsWith(`astral-monsters/${id}`))) bad.push(`${m.moveId}: ${id} không có trong danh sách nạp trước`);
    }
    checked++;
  }
  assert.ok(checked >= 30, `chỉ kiểm được ${checked} đòn kiểu mới`);
  assert.deepEqual(bad, []);
});

test('vũ đạo chung của 6 kiểu mới cũng phát hiệu ứng của kiểu', () => {
  for (const anim of NEW_ANIMS) {
    const cues = monsterCues(W.FALLBACK[anim], [5900]);
    assert.ok(cues.length > 0, `vũ đạo chung '${anim}' không phát hiệu ứng astral-monsters`);
  }
});

test('hiệu ứng riêng của đòn (đợt 014): đòn có thật, hiệu ứng nào cũng được dùng, cú chạm rơi đúng nhịp, tô màu, nạp trước', () => {
  // Tuyệt Kỹ thường và Tuyệt Kỹ đầu đàn cùng mã: giữ bản thường (bản đầu tiên)
  const moves = new Map();
  for (const key of ALL) for (const m of allMoves(key)) if (!moves.has(m.moveId)) moves.set(m.moveId, m);
  const used = new Set();
  const bad = [];
  for (const [moveId, list] of Object.entries(W.MOVE_FX)) {
    const m = moves.get(moveId);
    if (!m) { bad.push(`${moveId}: không phải đòn của quái thường`); continue; }
    const c = F.enemyChoreoFor(m.moveId, m.anim);
    // emit giữ hàng đợi theo bộ mốc nhịp: dùng đồng hồ riêng (9000) để không đụng các bài kiểm khác
    const beatT = m.hitBeatsMs.map((b) => b + 9000);
    const cues = monsterCues(c, beatT);
    const preload = CHOREO_FX.get(c) ?? [];
    for (const [id, , , when] of list) {
      used.add(id);
      const mine = cues.filter((q) => q.id === id);
      const need = when === 'a' ? beatT.length : 1;
      if (mine.length < need) bad.push(`${moveId}: ${id} phát ${mine.length} lần, cần ${need}`);
      for (const q of mine) {
        const land = q.start + W.MONSTER_FX[id][0];
        if (!beatT.some((b) => Math.abs(b - land) <= 2)) bad.push(`${moveId}: ${id} chạm lúc ${land - 9000}, nhịp ${m.hitBeatsMs.join(',')}`);
        if (!q.cue.fx.includes('@')) bad.push(`${moveId}: ${id} không tô màu nguyên tố`);
      }
      if (!preload.some((f) => f.startsWith(`astral-monsters/${id}@`))) bad.push(`${moveId}: ${id} không có trong danh sách nạp trước`);
    }
  }
  for (const id of ['volt-line', 'sand-vortex', 'pollen-puff', 'lava-trail', 'spike-burst', 'crystal-slash', 'self-burst', 'aurora-wave']) if (!used.has(id)) bad.push(`${id}: không đòn nào dùng`);
  assert.deepEqual(bad, []);
});

test('đòn tự bùng của Dễ Nổ: vòng báo hiện trước cú nổ ít nhất 700 ms', () => {
  for (const id of ['deep_wisp_deep_flare', 'ember_bat_ember_pop']) {
    const m = allMoves(id.split('_').slice(0, 2).join('_')).find((x) => x.moveId === id);
    const cues = monsterCues(F.enemyChoreoFor(m.moveId, m.anim), m.hitBeatsMs.map((b) => b + 13000)).filter((q) => q.id === 'self-burst');
    assert.equal(cues.length, 1, id);
    assert.ok(m.hitBeatsMs[0] + 13000 - cues[0].start >= 700, `${id}: báo trước ${m.hitBeatsMs[0] + 13000 - cues[0].start} ms`);
    assert.equal(cues[0].cue.priority, 2, `${id}: vòng báo phải vẽ trên cùng`);
  }
});

test('xác sắp nổ (Dễ Nổ): vũ đạo riêng, nháy đỏ nhanh dần, phình to, nổ đúng nhịp 900 ms, vòng báo hiện trước ít nhất 700 ms', () => {
  const id = W.VOLATILE_FUSE_BLAST;
  assert.equal(id, `${S.VOLATILE_FUSE_ID ?? 'volatile_fuse'}_blast_m9_quake`, 'mã đòn khác luật của R');
  const beat = S.MONSTER_TRAIT_TUNING.volatile.fuseMs;
  assert.equal(beat, 900);
  const c = F.enemyChoreoFor(id, 'slam');
  assert.ok(c && c === W.WILD_CHOREO[id], 'đòn nổ đang rơi về vũ đạo chung');
  // thân: chỉ hàng X (thân tối) và E (thân sáng), xen nhau, khoảng nháy co dần, cỡ tăng dần tới cú nổ
  const rows = SB.VOLATILE_FUSE.acts.fuse.rows;
  const pre = rows.filter((r) => r[0] < 0);
  assert.ok(rows.every((r) => /^[XE][0-5][0-5]?$/.test(r[4])), 'chỉ dùng hàng X và E');
  for (let i = 1; i < pre.length; i++) {
    assert.notEqual(pre[i][4][0], pre[i - 1][4][0], 'hai khung liền nhau phải đổi tối / sáng');
    assert.ok((pre[i][6]?.s ?? 1) >= (pre[i - 1][6]?.s ?? 1), 'thân phải phình dần');
  }
  const gaps = pre.slice(1).map((r, i) => r[0] - pre[i][0]);
  assert.ok(gaps.every((g, i) => i === 0 || g <= gaps[i - 1]), `nháy phải nhanh dần: ${gaps}`);
  assert.ok(rows.every((r) => r[1] === 0), 'xác đứng yên tại chỗ');
  // hiệu ứng: vòng báo self-burst chạm đúng nhịp, vẽ trên cùng, có trong danh sách nạp trước
  const beatT = [17000 + beat];
  const cues = monsterCues(c, beatT).filter((q) => q.id === 'self-burst');
  assert.equal(cues.length, 1);
  assert.equal(cues[0].start + W.MONSTER_FX['self-burst'][0], beatT[0], 'cú nổ lệch nhịp');
  assert.ok(beatT[0] - cues[0].start >= 700, 'báo trước quá ngắn');
  assert.equal(cues[0].cue.priority, 2);
  assert.ok(cues[0].cue.fx.endsWith('@pyre'), 'phải là màu lửa (nháy đỏ)');
  assert.ok((CHOREO_FX.get(c) ?? []).some((f) => f.startsWith('astral-monsters/self-burst@')), 'thiếu trong danh sách nạp trước');
});

test('không hai kẻ địch khác nhau nào dùng chung một tên chiêu (quái, Gác Cổng, Tinh Anh, Trùm)', () => {
  const owners = new Map();
  const add = (name, who) => { if (!name) return; if (!owners.has(name)) owners.set(name, new Set()); owners.get(name).add(who); };
  const movesOf = (a) => [...S.monsterAttackMoves(a), S.monsterSpecialMove(a), S.monsterAoeSpecialMove(a), ...S.monsterExtraMoves(a)];
  for (const m of S.EXPEDITION_MONSTERS) {
    const t = S.makeMonsterTemplate(m.monsterId, 3);
    for (const mv of movesOf({ templateId: t.enemyId, aiStyle: t.aiStyle, signatureMove: undefined, nameVi: t.nameVi })) add(mv.nameVi, `quái ${m.monsterId}`);
    add(m.attackNameVi, `quái ${m.monsterId}`);
  }
  for (const g of S.EXPEDITION_GATEKEEPERS) for (const e of g.enemies) {
    if (e.isMinion || S.EXPEDITION_MONSTERS_BY_ID[S.monsterKeyOf(e.enemyId)]) continue; // quái thường đi kèm
    // giống battle-engine: kẻ địch chính mang đòn đặc trưng theo attackNameVi
    const a = { templateId: e.enemyId, aiStyle: e.aiStyle, signatureMove: { nameVi: e.attackNameVi, hitBeatsMs: e.hitBeatsMs, powerMult: e.hitPowerMult }, nameVi: e.nameVi };
    for (const mv of movesOf(a)) add(mv.nameVi, `gác cổng ${g.archetype}`);
  }
  const walk = (o, who, d = 0) => {
    if (!o || typeof o !== 'object' || d > 8) return;
    if (Array.isArray(o)) { o.forEach((x) => walk(x, who, d + 1)); return; }
    if (typeof o.moveId === 'string' && typeof o.nameVi === 'string') add(o.nameVi, who);
    for (const v of Object.values(o)) walk(v, who, d + 1);
  };
  for (const b of S.EXPEDITION_BOSSES) walk(b, `trùm ${b.bossId}`);
  for (const c of S.EXPEDITION_CHAMPIONS ?? []) walk(c, `tinh anh ${c.championId ?? c.unitId}`);
  const dupes = [...owners].filter(([, who]) => who.size > 1).map(([name, who]) => `${name}: ${[...who].join(', ')}`);
  assert.ok(owners.size > 400, `quét quá ít tên (${owners.size}), cách quét có thể đã hỏng`);
  assert.deepEqual(dupes, []);
});
