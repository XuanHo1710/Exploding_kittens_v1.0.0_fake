/**
 * Chiêu đặc trưng của Trùm, Gác Cổng, Quán Quân: mỗi pha một chiêu riêng, không trùng tên, không trùng dạng,
 * báo trước đủ lâu, và chiêu nào cũng có vũ đạo riêng.
 * Không bật game, không mở trình duyệt: gộp mã client bằng esbuild rồi chạy thẳng trong node.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');
const { CHAMPION_MOVES } = require('../dist/shared/src/expedition/boss-mechanics-champions.js');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);
const esbuild = require(path.join(ROOT, 'client/node_modules/esbuild'));

globalThis.window ??= { matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { search: '' } };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };

function loadChoreo() {
  const { outputFiles } = esbuild.buildSync({
    stdin: { contents: "export * as F from './foe-choreo';", resolveDir: path.join(ROOT, 'client/src/expedition'), loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', define: { 'import.meta.env': '{"DEV":false}' },
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports.F;
}
const F = loadChoreo();

// ---------------------------------------------------------------- gom chiêu

const bossMoves = new Map(S.EXPEDITION_BOSSES.flatMap((b) => b.phases.flatMap((p) => p.moves)).map((m) => [m.moveId, m]));
const gateMoves = new Map(S.EXPEDITION_GATEKEEPERS.flatMap((g) => g.enemies.flatMap((e) => {
  const actor = { templateId: e.enemyId, aiStyle: e.aiStyle, nameVi: e.nameVi, signatureMove: { nameVi: e.attackNameVi, hitBeatsMs: e.hitBeatsMs, powerMult: 1 } };
  return [...S.monsterAttackMoves(actor), ...S.monsterExtraMoves(actor), S.monsterSpecialMove(actor), S.monsterAoeSpecialMove(actor)];
})).map((m) => [m.moveId, m]));
// đòn luật của Gác Cổng được dựng ngay trong cơ chế (strike(...)), nên đọc thẳng từ mã nguồn
const RULE_SRC = fs.readFileSync(path.join(ROOT, 'shared/src/expedition/boss-mechanics-gates.ts'), 'utf8');
const RULE = /strike\(\s*'([a-z0-9_]+)',\s*'([^']*)',\s*'([^']*)',\s*\[([0-9,\s]+)\],\s*([0-9.]+)(?:,\s*\{([^\n]*)\})?/g;
for (const [, moveId, nameVi, telegraphVi, beats, power, more = ''] of RULE_SRC.matchAll(RULE)) {
  gateMoves.set(moveId, {
    moveId, nameVi, telegraphVi, hitBeatsMs: beats.split(',').map(Number), powerMult: Number(power),
    targetScope: /targetScope: 'all'/.test(more) ? 'all' : 'single',
  });
}
const champMoves = new Map((Array.isArray(CHAMPION_MOVES) ? CHAMPION_MOVES : Object.values(CHAMPION_MOVES)).map((m) => [m.moveId, m]));

const BOSS_SIGS = Object.entries(S.BOSS_SIGNATURES);
const GATE_SIGS = Object.entries(S.GATE_SIGNATURES);
const CHAMP_SIGS = Object.entries(S.CHAMPION_SIGNATURES);
/** mọi chiêu đặc trưng, kèm chủ và chiêu thật */
const ALL = [
  ...BOSS_SIGS.flatMap(([owner, list]) => list.map((sig) => ({ owner, sig, move: bossMoves.get(sig.moveId), boss: true }))),
  ...GATE_SIGS.map(([owner, sig]) => ({ owner, sig, move: gateMoves.get(sig.moveId), boss: false })),
  ...CHAMP_SIGS.map(([owner, sig]) => ({ owner, sig, move: champMoves.get(sig.moveId), boss: false })),
];

/** dạng của một chiêu: các hình hiểm hoạ của từng nhịp, ví dụ "line+line > ring > chase" */
function form(move) {
  const beats = new Map();
  for (const h of S.patternFor(move).hazards) (beats.get(h.beat) ?? beats.set(h.beat, []).get(h.beat)).push(h.shape);
  return [...beats.keys()].sort((a, b) => a - b).map((k) => beats.get(k).sort().join('+')).join(' > ');
}

// ---------------------------------------------------------------- dữ liệu

test('đủ chủ: 7 Trùm, 20 Gác Cổng, 7 Quán Quân, chiêu nào cũng có thật và có cách đối phó', () => {
  assert.equal(BOSS_SIGS.length, S.EXPEDITION_BOSSES.length);
  assert.equal(BOSS_SIGS.length, 7);
  const gateIds = new Set(S.EXPEDITION_GATEKEEPERS.flatMap((g) => g.enemies.map((e) => e.enemyId.replace(/_lead$/, ''))));
  assert.equal(GATE_SIGS.length, 20);
  for (const [owner] of GATE_SIGS) assert.ok(gateIds.has(owner), `Gác Cổng lạ: ${owner}`);
  assert.equal(CHAMP_SIGS.length, 7);
  for (const { owner, sig, move } of ALL) {
    assert.ok(move, `${owner}: không có chiêu ${sig.moveId}`);
    assert.ok(move.hitBeatsMs.length > 0, `${sig.moveId}: chiêu đặc trưng phải gây sát thương`);
    assert.ok(S.hasPattern(sig.moveId), `${sig.moveId}: thiếu mẫu né riêng`);
    assert.ok(sig.counterVi && sig.counterVi.length >= 12 && sig.counterVi.length <= 110, `${sig.moveId}: cách đối phó "${sig.counterVi}"`);
  }
});

test('mỗi Trùm có ít nhất 3 pha, mỗi pha một chiêu đặc trưng mới xuất hiện ở đúng pha đó', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    assert.ok(b.phases.length >= 3, `${b.bossId}: ${b.phases.length} pha`);
    const sigs = S.BOSS_SIGNATURES[b.bossId];
    assert.ok(sigs, `${b.bossId}: thiếu bảng chiêu đặc trưng`);
    assert.deepEqual(sigs.map((s) => s.phase), b.phases.map((_, i) => i + 1), `${b.bossId}: mỗi pha đúng một chiêu`);
    for (const s of sigs) {
      const p = s.phase - 1;
      assert.ok(b.phases[p].moves.some((m) => m.moveId === s.moveId), `${s.moveId} không thuộc pha ${s.phase}`);
      for (let q = 0; q < p; q++) assert.ok(!b.phases[q].moves.some((m) => m.moveId === s.moveId), `${s.moveId} đã có từ pha ${q + 1}`);
    }
  }
});

test('không hai chủ nào trùng chiêu, tên chiêu, kiểu đòn hay dạng hiểm hoạ', () => {
  const seen = { id: new Map(), name: new Map(), kind: new Map(), form: new Map() };
  for (const { owner, sig, move } of ALL) {
    const keys = { id: sig.moveId, name: move.nameVi.toLowerCase(), kind: sig.kind, form: form(move) };
    for (const [k, v] of Object.entries(keys)) {
      const had = seen[k].get(v);
      assert.ok(!had, `${k} "${v}" trùng giữa ${had} và ${owner}`);
      seen[k].set(v, owner);
    }
  }
  assert.equal(seen.form.size, ALL.length);
});

test('đòn lớn báo trước ít nhất 600 ms: chiêu đặc trưng, đòn cả đội và đòn nặng của Trùm, Gác Cổng, Quán Quân', () => {
  const sigIds = new Set(ALL.map((x) => x.sig.moveId));
  const bad = [];
  for (const m of [...bossMoves.values(), ...gateMoves.values(), ...champMoves.values()]) {
    if (!m.hitBeatsMs.length) continue;
    if (!(sigIds.has(m.moveId) || m.targetScope === 'all' || (m.powerMult ?? 1) >= 1.4)) continue;
    for (const h of S.patternFor(m).hazards) if (h.warnMs < 600) bad.push(`${m.moveId} nhịp ${h.beat} ${h.shape} ${h.warnMs} ms`);
  }
  assert.deepEqual(bad, []);
});

test('mọi chiêu của Trùm và mọi chiêu đặc trưng có vũ đạo riêng, có tư thế và hiệu ứng nạp được', () => {
  const owned = new Set(
    fs.readdirSync(path.join(ROOT, 'database-astral-expedition/vfx/pixelfx/astral-bosses'))
      .filter((f) => f.endsWith('.png')).map((f) => `astral-bosses/${f.slice(0, -4)}`),
  );
  const ids = new Set([...bossMoves.keys(), ...ALL.map((x) => x.sig.moveId)]);
  for (const id of ids) {
    const boss = bossMoves.has(id);
    const choreo = F.ENEMY_CHOREO[id];
    assert.ok(choreo, `${id}: thiếu vũ đạo riêng`);
    assert.equal(F.enemyChoreoFor(id, undefined, boss), choreo);
    const move = bossMoves.get(id) ?? gateMoves.get(id) ?? champMoves.get(id);
    if (!move.hitBeatsMs.length) continue;
    assert.equal(typeof choreo.pose, 'function', `${id}: thiếu tư thế`);
    const fx = F.choreoFxFor([id], boss);
    assert.ok(fx.length > 0, `${id}: không phát hiệu ứng nào`);
    for (const f of fx) if (f.startsWith('astral-bosses/')) assert.ok(owned.has(f), `${id}: thiếu ảnh ${f}.png`);
  }
});

test('chiêu đặc trưng mới của Trùm dùng hiệu ứng riêng của nó, không mượn của Trùm khác', () => {
  const NEW = {
    syl_bramble_maze: 'sylvan-bramble', bor_frost_cross: 'boreal-frost-cross', chr_sand_timers: 'khepri-sand-timer', lev_maelstrom: 'levia-vortex',
    vul_meteor_hunt: 'vulcan-meteor', noc_mirror_court: 'nocturne-mirror', sera_prism_lighthouse: 'sera-lighthouse',
  };
  for (const [id, fx] of Object.entries(NEW)) {
    assert.ok(bossMoves.has(id), id);
    assert.ok(F.choreoFxFor([id], true).includes(`astral-bosses/${fx}`), `${id} không phát ${fx}`);
  }
});

// ---------------------------------------------------------------- đánh thật

const PARTY = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'];
function battle(bossId, mapId, seed) {
  const p = createStarterProfile('player_sig');
  for (const id of PARTY) p.heroes[id] = { ...(p.heroes[id] ?? { exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level: 26 };
  p.activeParty = [...PARTY];
  const session = S.createBattleSession({ battleId: 's', battleSeed: seed, profile: p, encounterKind: 'boss', targetId: bossId, mapId });
  for (const u of session.combatants) {
    u.maxHp *= u.side === 'party' ? 60 : 4;
    u.hp = u.maxHp;
    if (u.mech?.mark !== undefined) u.mech.mark = u.hp;
  }
  return session;
}

test('đánh thật: Trùm có tung chiêu đặc trưng của từng pha', () => {
  for (const b of S.EXPEDITION_BOSSES) {
    const seen = new Set();
    for (let seed = 1; seed <= 6; seed++) {
      const session = battle(b.bossId, b.mapId, seed * 29);
      const rng = new S.Mulberry32(seed);
      for (let n = 0; session.state !== 'VICTORY' && session.state !== 'DEFEAT' && n < 400; n++) {
        const a = S.autoBattleAction(session, { stepIndex: n, defense: (_u, i) => ['parry', 'dodge', 'hit'][(i + seed) % 3] });
        if (a.kind === 'enemy_turn') {
          const u = session.combatants.find((c) => c.unitUid === a.actorUid);
          if (u?.isBoss) seen.add(`${u.phaseIndex}:${S.getActiveEnemyMove(session).moveId.replace(/_finisher(_aoe)?$/, '')}`);
        }
        S.executeTurnAction(session, a, rng);
      }
    }
    // Giờ Không là chiêu cuối gồng được: đội phá kịp thì thành chr_zero_break, vẫn tính là nó đã ra
    const alias = { chr_zero_hour: ['chr_zero_break'] };
    for (const s of S.BOSS_SIGNATURES[b.bossId]) {
      const any = [s.moveId, ...(alias[s.moveId] ?? [])].some((id) => [...seen].some((k) => k.endsWith(`:${id}`)));
      assert.ok(any, `${b.bossId}: không thấy ${s.moveId} (pha ${s.phase})`);
    }
  }
});
