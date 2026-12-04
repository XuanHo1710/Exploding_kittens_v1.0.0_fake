/**
 * Trúng Độc và gọi bầy thật.
 * - Độc: nhẹ hơn Xuất Huyết, dồn tối đa 3 lớp, gây đúng sát thương mỗi lượt, hết hạn đúng lúc, có icon.
 * - Gọi bầy: đòn kiểu `summon` của quái thường gọi thêm con thật, yếu, tối đa 2 con, đỡ trọn thì không gọi được,
 *   con gọi ra không có Tuyệt Kỹ và không cho thưởng; chạy lại cùng nhật ký thì ra đúng trận đó (máy khách và máy chủ khớp).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const S = require('../dist/shared/src/index.js');
const W = require('../dist/shared/src/expedition/boss-mechanics-wild.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);

const PACKS = S.EXPEDITION_WILD_PACKS_BY_ID;
const BAT_PACK = '06-nocturne-veil_wild_1'; // dusk_bat + prism_moth
const SPIDER_PACK = '03-sunken-dunes_wild_1'; // venom_spider + desert_camel

/** máu tối đa lúc vào trận của từng quái (trước khi phép thử nhân máu lên) */
const startHp = new WeakMap();
function battle(packId, seed, party = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'lyra_frostbow'], foeHp = 8) {
  const p = createStarterProfile('player_ps');
  for (const id of party) p.heroes[id] = { ...(p.heroes[id] ?? { exp: 0, awakeningRank: 0, shards: 0, skillLevels: {} }), heroId: id, level: 30 };
  p.activeParty = [...party];
  const s = S.createBattleSession({ battleId: 'ps', battleSeed: seed, profile: p, encounterKind: 'wild', targetId: packId, mapId: PACKS[packId].mapId });
  // trận dài, không ai ngã: để đủ lượt mà xem luật
  for (const u of s.combatants) {
    startHp.set(u, u.maxHp);
    u.maxHp *= u.side === 'party' ? 60 : foeHp;
    u.hp = u.maxHp;
  }
  return s;
}
const unit = (s, uid) => s.combatants.find((c) => c.unitUid === uid);
const liveSummons = (s) => s.combatants.filter((c) => c.side === 'enemy' && c.alive && c.isSummon);

/** chạy tự động tới khi `pred(actor)` đúng với người đang tới lượt */
function runUntil(s, rng, step, pred, limit = 200) {
  for (let n = 0; n < limit; n++) {
    if (s.state === 'VICTORY' || s.state === 'DEFEAT') return false;
    if (pred(unit(s, s.activeActorUid))) return true;
    S.executeTurnAction(s, S.autoBattleAction(s, { stepIndex: step.n++, defense: 'hit' }), rng);
  }
  return false;
}

/** ép con địch đang tới lượt ra đúng `move`, vào `hero`, với cách đỡ `grade(beat, special)` */
function force(s, rng, step, move, hero, grade = () => 'hit') {
  const actorUid = s.activeActorUid;
  s.enemyIntent = { actorUid, move, targetUids: [hero.unitUid] };
  const grades = move.hitBeatsMs.map((_, i) => grade(i, move.specialFrom !== undefined && i >= move.specialFrom));
  return S.executeTurnAction(s, { stepIndex: step.n++, actorUid, kind: 'enemy_turn', defenseGrades: { [hero.unitUid]: grades } }, rng);
}

const movesOf = (templateId) => [
  ...S.monsterAttackMoves({ templateId, aiStyle: 'beast' }),
  S.monsterSpecialMove({ templateId, aiStyle: 'beast', nameVi: '' }),
  S.monsterAoeSpecialMove({ templateId, aiStyle: 'beast' }),
];
const moveOf = (templateId, suffix) => movesOf(templateId).find((m) => m.moveId.endsWith(suffix));

/** Đọc PNG 8 bit RGBA (atlas icon do PIL ghi) ra mảng điểm ảnh. */
function readPng(file) {
  const zlib = require('node:zlib');
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
  assert.ok(buf[24] === 8 && buf[25] === 6, `${file}: không phải PNG RGBA 8 bit`);
  const parts = [];
  for (let at = 8; at < buf.length;) {
    const size = buf.readUInt32BE(at), name = buf.toString('latin1', at + 4, at + 8);
    if (name === 'IDAT') parts.push(buf.subarray(at + 8, at + 8 + size));
    at += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const stride = width * 4, data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? data[y * stride + x - 4] : 0, b = y ? data[(y - 1) * stride + x] : 0, c = x >= 4 && y ? data[(y - 1) * stride + x - 4] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      data[y * stride + x] = (row[x] + pred) & 255;
    }
  }
  return { width, height, data };
}

// ================================================================ Trúng Độc

test('Trúng Độc: có trong danh sách trạng thái, tên tiếng Việt, tối đa 3 lớp, nhẹ hơn Xuất Huyết', () => {
  assert.equal(S.STATUS_IDS[S.STATUS_IDS.length - 1], 'poison', 'thêm ở cuối để ô icon cũ giữ chỗ');
  const d = S.STATUS_DEFS.poison;
  assert.equal(d.nameVi, 'Trúng Độc');
  assert.equal(d.kind, 'debuff');
  assert.equal(d.maxStacks, 3);
  assert.ok(S.POISON.perStack < S.EXP_BALANCE.status.bleedPerStack, 'độc phải nhẹ hơn Xuất Huyết mỗi lớp');
  assert.ok(d.maxStacks < S.STATUS_DEFS.bleed.maxStacks);
});

test('đòn nọc của Nhện Độc gây Trúng Độc, không còn mượn Xuất Huyết, và không nặng hơn bản cũ', () => {
  const spider = movesOf('venom_spider_t3');
  const spit = spider.find((m) => m.moveId.endsWith('poison_spit'));
  const fang = spider.find((m) => m.moveId.endsWith('fang_strike'));
  for (const m of [spit, fang]) {
    assert.ok(m, 'thiếu đòn của nhện');
    assert.deepEqual(m.applies.map((a) => a.status), ['poison'], m.moveId);
  }
  // bản cũ: Xuất Huyết 1 lớp, 3 lượt, 60%. Bản mới cùng số lượt và tỉ lệ, mỗi lượt nhẹ hơn, không rỉ thêm khi trúng đòn
  const [a] = spit.applies;
  assert.equal(a.turns, 3);
  assert.equal(a.chance, 0.6);
  assert.ok(a.stacks * S.POISON.perStack * a.turns < 1 * S.EXP_BALANCE.status.bleedPerStack * 3);
});

test('đòn nọc trúng thì áp độc, trúng nhiều lần cũng chỉ dồn tới 3 lớp', () => {
  const s = battle(SPIDER_PACK, 11, ['gustave_blade'], 60);
  const rng = new S.Mulberry32(5);
  const step = { n: 0 };
  const spit = moveOf('venom_spider_t3', 'poison_spit');
  let applied = 0;
  for (let k = 0; k < 30 && applied < 6; k++) {
    if (!runUntil(s, rng, step, (u) => u.side === 'enemy' && u.templateId.startsWith('venom_spider'))) break;
    const hero = s.combatants.find((c) => c.side === 'party' && c.alive);
    const ev = force(s, rng, step, spit, hero);
    for (const e of ev.filter((x) => x.kind === 'status_apply' && x.statusId === 'poison')) {
      applied++;
      assert.ok(e.stacks >= 1 && e.stacks <= 3, `số lớp ${e.stacks}`);
    }
    assert.ok(!ev.some((x) => x.kind === 'status_apply' && x.statusId === 'bleed'), 'không còn Xuất Huyết');
  }
  assert.ok(applied >= 4, `chỉ áp được ${applied} lần`);
  const most = Math.max(...s.combatants.filter((c) => c.side === 'party').map((c) => (c.statuses ?? []).find((x) => x.id === 'poison')?.stacks ?? 0));
  assert.ok(most <= 3);
});

test('độc gây đúng sát thương mỗi lượt và hết hạn đúng lúc', () => {
  // một Anh Hùng, để không ai giải độc giùm
  const s = battle(BAT_PACK, 21, ['gustave_blade']);
  const rng = new S.Mulberry32(9);
  const step = { n: 0 };
  const hero = s.combatants.find((c) => c.side === 'party');
  hero.statuses = [...(hero.statuses ?? []).filter((x) => x.id !== 'poison'), { id: 'poison', stacks: 2, turns: 2, power: 300 }];
  const ticks = [];
  for (let turn = 0; turn < 3; turn++) {
    assert.ok(runUntil(s, rng, step, (u) => u === hero), 'Anh Hùng không tới lượt');
    hero.shieldHp = 0;
    hero.wardHits = 0;
    // địch có thể đã cho thêm độc: chỉ đo khi còn đúng ván độc đặt tay
    const ev = S.executeTurnAction(s, S.autoBattleAction(s, { stepIndex: step.n++, defense: 'hit' }), rng);
    ticks.push(ev.filter((e) => e.kind === 'status_tick' && e.statusId === 'poison' && e.targetUid === hero.unitUid).map((e) => e.amount));
  }
  // 300 × 0,12 × 2 lớp = 72 mỗi lượt, hai lượt, lượt ba hết độc
  assert.deepEqual(ticks, [[72], [72], []]);
  assert.ok(!(hero.statuses ?? []).some((x) => x.id === 'poison'), 'độc phải hết sau 2 lượt');
});

test('Trúng Độc bị giải như mọi trạng thái bất lợi', () => {
  const src = fs.readFileSync(path.join(ROOT, 'shared/src/expedition/hero-kits-a.ts'), 'utf8');
  assert.match(src, /\['burn', 'bleed', 'poison',/);
});

test('icon Trúng Độc: atlas đủ ô cho mọi trạng thái, ô độc có hình, khác mọi ô khác', () => {
  const png = readPng(path.join(ROOT, 'database-astral-expedition/ui/status-icons.png'));
  assert.equal(png.width, 240);
  assert.equal(png.height, Math.ceil(S.STATUS_IDS.length / 5) * 48);
  const cell = (i) => {
    const x0 = (i % 5) * 48, y0 = Math.floor(i / 5) * 48;
    let opaque = 0, key = '';
    for (let y = y0; y < y0 + 48; y++) for (let x = x0; x < x0 + 48; x++) {
      const k = (y * png.width + x) * 4;
      if (png.data[k + 3] > 0) opaque++;
      key += png.data.subarray(k, k + 4).join(',') + ';';
    }
    return { opaque, key };
  };
  const i = S.STATUS_IDS.indexOf('poison');
  const mine = cell(i);
  assert.ok(mine.opaque > 48 * 48 * 0.15, 'ô Trúng Độc gần như trống');
  for (let j = 0; j < S.STATUS_IDS.length; j++) if (j !== i) assert.notEqual(cell(j).key, mine.key, `trùng icon ${S.STATUS_IDS[j]}`);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'database-astral-expedition/manifest.json'), 'utf8'));
  const entry = JSON.stringify(manifest).includes('"ui/status-icons.png"');
  assert.ok(entry, 'manifest thiếu ui/status-icons.png');
});

// ================================================================ gọi bầy thật

test('mọi đòn gọi bầy của quái thường đều gọi được con thật (đúng loài có trong sổ quái)', () => {
  const callers = ['tomb_mummy', 'cult_acolyte', 'dusk_bat', 'verdant_slime', 'wild_boar'];
  for (const id of callers) {
    const moves = movesOf(`${id}_t3`).filter((m) => m.anim === 'summon');
    assert.ok(moves.length > 0, `${id}: không có đòn gọi bầy`);
  }
  for (const id of ['tomb_mummy_scarab_swarm', 'cult_acolyte_call_shades', 'dusk_bat_bat_call']) {
    const key = id.split('_').slice(0, 2).join('_');
    assert.ok(movesOf(`${key}_t3`).some((m) => m.moveId === id && m.anim === 'summon'), id);
  }
});

test('gọi bầy: con gọi ra yếu, tối đa 2 con trên sân, gọi thêm khi đã đủ thì không có gì', () => {
  const s = battle(BAT_PACK, 31);
  const rng = new S.Mulberry32(3);
  const step = { n: 0 };
  const call = moveOf('dusk_bat_t6', 'bat_call');
  assert.ok(call, 'thiếu đòn Gọi Đàn Dơi');
  const before = s.combatants.filter((c) => c.side === 'enemy').length;
  let calls = 0;
  for (let k = 0; k < 6; k++) {
    if (!runUntil(s, rng, step, (u) => u.side === 'enemy' && u.templateId.startsWith('dusk_bat') && !u.isSummon)) break;
    const hero = s.combatants.find((c) => c.side === 'party' && c.alive);
    const ev = force(s, rng, step, call, hero);
    calls++;
    const added = ev.filter((e) => e.kind === 'summon').length;
    assert.ok(added <= 1, 'một đòn chỉ gọi một con');
    assert.ok(liveSummons(s).length <= W.KIN_CALL.maxOnField, `${liveSummons(s).length} con gọi ra cùng lúc`);
    assert.ok(s.combatants.filter((c) => c.side === 'enemy' && c.alive).length <= (S.MAX_LIVE_ENEMIES ?? 5));
  }
  assert.ok(calls >= 3, `chỉ gọi được ${calls} lần`);
  assert.equal(liveSummons(s).length, 2, 'gọi đủ lần thì phải có đúng 2 con');
  assert.equal(s.combatants.filter((c) => c.side === 'enemy').length, before + 2, 'không gọi quá 2 con');
  // yếu: khoảng 35% máu và 60% sức đánh so với con dơi thường lúc vào trận
  const bat = s.combatants.find((c) => c.side === 'enemy' && !c.isSummon && c.templateId.startsWith('dusk_bat'));
  const base = { maxHp: startHp.get(bat), atk: bat.atk };
  for (const kin of liveSummons(s)) {
    assert.equal(kin.isSummon, true);
    assert.equal(kin.nameVi, 'Dơi Con');
    assert.ok(!kin.signatureMove, 'con gọi ra không phải con đầu đàn');
    const r = kin.maxHp / base.maxHp;
    assert.ok(r >= 0.3 && r <= 0.4, `máu bằng ${r.toFixed(2)} con thường`);
    assert.ok(kin.atk <= base.atk * 0.65, `sức đánh ${kin.atk} so với ${base.atk}`);
  }
});

test('đỡ hoặc phản trọn đòn gọi bầy thì không con nào ở lại', () => {
  const s = battle(BAT_PACK, 41);
  const rng = new S.Mulberry32(4);
  const step = { n: 0 };
  for (const suffix of ['bat_call', 'special_aoe']) {
    const move = moveOf('dusk_bat_t6', suffix);
    assert.equal(move.anim, 'summon', suffix);
    assert.ok(runUntil(s, rng, step, (u) => u.side === 'enemy' && u.templateId.startsWith('dusk_bat') && !u.isSummon));
    const hero = s.combatants.find((c) => c.side === 'party' && c.alive);
    const ev = force(s, rng, step, move, hero, (_i, special) => (special ? 'counter' : 'parry'));
    assert.equal(ev.filter((e) => e.kind === 'summon').length, 0, `${suffix}: đỡ trọn mà vẫn gọi được`);
  }
  assert.equal(liveSummons(s).length, 0);
});

test('con gọi ra không có Tuyệt Kỹ, không tự gọi tiếp, và hạ hết địch chính là thắng dù con gọi ra còn sống', () => {
  const s = battle(BAT_PACK, 51);
  const rng = new S.Mulberry32(6);
  const step = { n: 0 };
  const call = moveOf('dusk_bat_t6', 'bat_call');
  assert.ok(runUntil(s, rng, step, (u) => u.side === 'enemy' && u.templateId.startsWith('dusk_bat') && !u.isSummon));
  force(s, rng, step, call, s.combatants.find((c) => c.side === 'party' && c.alive));
  const kin = liveSummons(s)[0];
  assert.ok(kin, 'không gọi được con nào');
  // ý đồ của con gọi ra qua nhiều vòng: không bao giờ là Tuyệt Kỹ
  const saved = s.round;
  for (let r = 1; r <= 60; r++) {
    s.round = r;
    const m = S.planEnemyIntent(s, kin).move;
    assert.ok(!/_special(_aoe)?$/.test(m.moveId), `con gọi ra dùng ${m.moveId}`);
  }
  s.round = saved;
  // con gọi ra tung đúng đòn gọi bầy, trúng hết: vẫn không gọi thêm
  assert.ok(runUntil(s, rng, step, (u) => u === kin));
  const ev = force(s, rng, step, call, s.combatants.find((c) => c.side === 'party' && c.alive));
  assert.equal(ev.filter((e) => e.kind === 'summon').length, 0);
  // hạ hết địch chính: thắng ngay, con gọi ra không tính
  assert.ok(runUntil(s, rng, step, (u) => u.side === 'party'));
  for (const e of s.combatants.filter((c) => c.side === 'enemy' && !c.isSummon)) { e.hp = 0; e.alive = false; }
  S.executeTurnAction(s, S.autoBattleAction(s, { stepIndex: step.n++, defense: 'hit' }), rng);
  assert.equal(s.state, 'VICTORY');
  assert.ok(liveSummons(s).length > 0, 'phép thử cần con gọi ra còn sống lúc thắng');
});

test('con gọi ra không cho EXP, đồ hay tiến độ nhiệm vụ', () => {
  const src = fs.readFileSync(path.join(ROOT, 'server/src/game/expedition/expedition.service.ts'), 'utf8');
  // số quái bị hạ (tính EXP và Tinh Thể) và danh sách quái bị hạ (nhiệm vụ) đều bỏ qua con `isSummon`
  assert.match(src, /minionsKilled = [^\n]*!c\.isSummon/);
  assert.match(src, /unitIds: [^\n]*!c\.isSummon/);
});

test('tất định: chơi một trận có gọi bầy rồi máy chủ phát lại nhật ký thì ra đúng trận đó', () => {
  let checked = 0;
  for (let seed = 1; seed <= 8 && checked < 2; seed++) {
    const s = battle(BAT_PACK, seed * 7);
    const start = structuredClone(s);
    const rng = new S.Mulberry32(s.battleSeed);
    const log = [];
    for (let n = 0; s.state !== 'VICTORY' && s.state !== 'DEFEAT' && n < 400; n++) {
      const a = S.autoBattleAction(s, { stepIndex: n, defense: (_u, i) => ['hit', 'parry', 'hit', 'dodge'][(i + n) % 4] });
      log.push(a);
      S.executeTurnAction(s, a, rng);
    }
    if (!s.combatants.some((c) => c.isSummon) || (s.state !== 'VICTORY' && s.state !== 'DEFEAT')) continue;
    const replay = S.replayAndVerifyBattle({
      battleId: s.battleId, battleSeed: s.battleSeed, profile: null, encounterKind: 'wild', targetId: BAT_PACK, mapId: PACKS[BAT_PACK].mapId,
      actionLog: log, initialSession: start,
    });
    assert.equal(replay.outcome, s.state === 'VICTORY' ? 'victory' : 'defeat');
    assert.deepEqual(replay.finalSession.combatants, s.combatants);
    checked++;
  }
  assert.ok(checked >= 1, 'không trận nào có gọi bầy để so');
});
