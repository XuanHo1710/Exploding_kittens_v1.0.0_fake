/** Lối đánh riêng của 13 Anh Hùng + các móc của engine mà lối đánh dùng. */
const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../dist/shared/src/index.js');
const { createStarterProfile } = require('../dist/server/src/game/expedition/expedition-store.js');

const IDS = S.EXPEDITION_HEROES.map((h) => h.heroId);
const PERK_NODE = { p1: 't2C', p2: 't6A', p3: 't6C' };

function profileOf(party, { level = 40, perks = [], tree = [], reserve = [] } = {}) {
  const p = createStarterProfile('p_kits');
  for (const heroId of [...party, ...reserve]) {
    p.heroes[heroId] = { heroId, level, exp: 0, awakeningRank: 0, shards: 0, skillLevels: {}, treeNodes: [...perks.map((k) => `${heroId}:${PERK_NODE[k]}`), ...tree.map((t) => `${heroId}:${t}`)] };
  }
  p.activeParty = [...party];
  p.reserveParty = [...reserve];
  return p;
}
const FIGHT = { encounterKind: 'wild', targetId: '01-dawn-meadow_wild_2', mapId: '01-dawn-meadow' };
const BOSS = { encounterKind: 'boss', targetId: 'sylvan_warden', mapId: '01-dawn-meadow' };

/** Phiên để thử: địch dai, không chết vì một đòn, không có cơ chế đầu trận cản trở. */
function start(party, opts = {}) {
  const s = S.createBattleSession({ battleId: 'b_kit', battleSeed: opts.seed ?? 7, profile: profileOf(party, opts), ...(opts.fight ?? FIGHT) });
  if (!opts.raw) {
    for (const e of s.combatants) {
      if (e.side === 'enemy') { e.maxHp = 9e6; e.hp = 9e6; e.maxBreak = 9e6; e.atk = opts.enemyAtk ?? 60; }
      else { e.eva = 0; e.critRate = opts.critRate ?? 0; e.ap = 9; }
    }
  }
  return s;
}
const heroOf = (s, id) => s.combatants.find((c) => c.templateId === id);
const enemiesOf = (s) => s.combatants.filter((c) => c.side === 'enemy');

function act(s, id, skillId, { choice, target, grade = 'good', rng = new S.Mulberry32(3) } = {}) {
  const u = heroOf(s, id);
  s.activeActorUid = u.unitUid;
  s.state = 'PLAYER_MENU_SELECT';
  s.enemyIntent = null;
  const r = S.resolveSkillFor(u, S.EXPEDITION_SKILLS_BY_ID[skillId], choice);
  return S.executeTurnAction(s, {
    stepIndex: 0, actorUid: u.unitUid, kind: 'player_skill', skillId, targetUid: (target ?? enemiesOf(s)[0]).unitUid,
    timedHitGrades: r.hits.map(() => grade), ...(choice ? { choice } : {}),
  }, rng);
}

/** Một lượt địch đánh `ids`, `grades` cho từng nhịp. */
function foe(s, ids, grades, { power = 1, scope = 'single', enemy = enemiesOf(s)[0], rng = new S.Mulberry32(9) } = {}) {
  const heroes = ids.map((id) => heroOf(s, id));
  enemy.statuses = []; // đóng băng thì nó mất lượt, phép thử sẽ rỗng
  enemy.staggerTurns = 0;
  s.activeActorUid = enemy.unitUid;
  s.state = 'ENEMY_TELEGRAPH';
  s.enemyIntent = {
    actorUid: enemy.unitUid, targetUids: heroes.map((h) => h.unitUid),
    move: { moveId: 'probe', nameVi: 'Thử', telegraphVi: '', targetScope: scope, hitBeatsMs: grades.map((_, i) => 400 + i * 300), powerMult: power * grades.length, beamStyle: 'slash' },
  };
  return S.executeTurnAction(s, { stepIndex: 0, actorUid: enemy.unitUid, kind: 'enemy_turn', defenseGrades: Object.fromEntries(heroes.map((h) => [h.unitUid, grades])) }, rng);
}
const labels = (ev) => ev.filter((e) => e.kind === 'mech_fx').map((e) => e.fxKey);
const dealtTo = (ev, u) => ev.filter((e) => e.kind === 'hit' && e.targetUid === u.unitUid).reduce((n, e) => n + e.amount, 0);

/** Đánh hết trận bằng autoPolicy, phòng thủ xen kẽ tất định. */
function autoBattle(session, { max = 400, seed = session.battleSeed, onStep } = {}) {
  const rng = new S.Mulberry32(seed);
  const log = [];
  const events = [];
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && log.length < max) {
    const step = log.length;
    const a = S.autoBattleAction(session, {
      stepIndex: step, grade: step % 3 === 0 ? 'perfect' : 'good',
      defense: (_uid, beat) => ['parry', 'dodge', 'hit', 'parry', 'hit', 'dodge', 'parry'][(step + beat) % 7],
    });
    log.push(a);
    events.push(...S.executeTurnAction(session, a, rng));
    onStep?.(session);
  }
  return { log, events };
}

// ================================================================ dấu vân tay

const HOOKS = ['onBattleStart', 'onTurnStart', 'planCast', 'planHit', 'onHit', 'afterCast', 'onAllyCast', 'onTurnEnd', 'shape', 'onRiposte', 'planIncoming', 'planAllyIncoming', 'onAllyHurt', 'onAllyFall', 'onEnemyFall'];

test('13 người 13 lối đánh: không hai người nào trùng kiểu bấm, nguồn lực, lựa chọn hay bộ móc', () => {
  assert.equal(IDS.length, 13);
  const seen = { command: new Map(), resource: new Map(), style: new Map(), hooks: new Map(), choices: new Map() };
  const put = (kind, key, id) => {
    assert.ok(!seen[kind].has(key), `${kind} trùng: ${id} và ${seen[kind].get(key)} (${key})`);
    seen[kind].set(key, id);
  };
  for (const id of IDS) {
    const kit = S.heroKitOf(id);
    assert.ok(kit, `${id} chưa có lối đánh`);
    const s = start([id]);
    const u = heroOf(s, id);
    assert.ok(kit.styleVi && kit.descVi.length > 80, `${id} thiếu lời giải thích`);
    for (const h of ['hud', 'onCharge', 'onParry', 'onDodge', 'onFall', 'choices']) assert.equal(typeof kit[h], 'function', `${id} thiếu ${h}`);
    assert.ok(kit.onHurt || kit.planIncoming, `${id}: trúng đòn không đổi gì`);
    const basic = S.EXPEDITION_SKILLS_BY_ID[S.EXPEDITION_HEROES_BY_ID[id].skillIds[0]];
    put('command', S.attackCommandFor(id, basic).type, id);
    put('style', kit.styleVi, id);
    put('resource', kit.hud(u, s)[0].nameVi, id);
    put('hooks', HOOKS.filter((h) => typeof kit[h] === 'function').join(',') + `|${kit.riposteMult ?? ''}|${kit.perfectMult ?? ''}|${kit.staggerMult ?? ''}|${kit.speedBonus ?? ''}`, id);
    // đủ nguồn lực thì ai cũng có quyết định phải chốt; bộ lựa chọn không ai giống ai
    kit.onCharge({ session: s, events: [], rng: null, api: { effAtk: S.effAtk } }, u, 9);
    const opts = new Set();
    for (const sid of [basic.skillId, ...S.heroCombatSkillIds(S.EXPEDITION_HEROES_BY_ID[id])]) {
      for (const c of kit.choices(s, u, S.EXPEDITION_SKILLS_BY_ID[sid])) {
        assert.ok(c.nameVi && c.descVi, `${id}/${sid}/${c.id} thiếu chữ`);
        opts.add(c.id);
      }
    }
    assert.ok(opts.size >= 2, `${id} không có quyết định nào`);
    put('choices', [...opts].sort().join(','), id);
  }
});

test('mỗi người: kiểu bấm hợp lệ cho mọi chiêu, nhịp tăng dần, kiểu bấm lúc đánh có nhịp cách nhau từ 180ms', () => {
  for (const id of IDS) {
    const def = S.EXPEDITION_HEROES_BY_ID[id];
    const own = Object.values(S.EXPEDITION_SKILLS_BY_ID).filter((k) => k.heroId === id);
    assert.equal(own.length, 8, `${id} đủ 8 chiêu`);
    const pattern = new Set();
    for (const k of own) {
      if (k.slotKind === 'passive') continue;
      const c = S.attackCommandFor(id, k);
      assert.ok(c.nameVi && c.howVi && ['before', 'during'].includes(c.timing));
      const off = k.hits.filter((h) => h.powerMult > 0).map((h) => h.timedHitOffsetMs);
      for (let i = 1; i < off.length; i++) {
        assert.ok(off[i] > off[i - 1], `${k.skillId} nhịp lùi`);
        if (c.timing === 'during') assert.ok(off[i] - off[i - 1] >= 180, `${k.skillId} nhịp quá sát`);
      }
      if (off.length) pattern.add(off.join('-'));
      assert.ok(k.nameVi && k.summaryVi.length > 10);
    }
    assert.ok(def.skillIds.length === 5);
    // ba chiêu thêm không phải bản sao của người khác
    for (const tail of ['focus', 'ward', 'surge']) {
      const k = S.EXPEDITION_SKILLS_BY_ID[`${id}_${tail}`];
      const key = JSON.stringify([k.apCost, k.targetScope, k.hits, k.shieldRatio ?? 0, S.SKILL_KITS[k.skillId] ?? null]);
      for (const other of IDS) {
        if (other === id) continue;
        const o = S.EXPEDITION_SKILLS_BY_ID[`${other}_${tail}`];
        const same = key === JSON.stringify([o.apCost, o.targetScope, o.hits, o.shieldRatio ?? 0, S.SKILL_KITS[o.skillId] ?? null]);
        // chiêu chỉ đổi nguồn lực (không đánh, không giáp) được phép cùng giá; luật riêng nằm ở kit
        if (same) assert.ok(k.targetScope === 'self' || !k.hits.some((h) => h.powerMult > 0), `${k.skillId} giống hệt ${o.skillId}`);
      }
    }
  }
});

test('trạng thái lối đánh là JSON thuần và HUD đọc được ở mọi bước của mọi trận', () => {
  for (const id of IDS) {
    const mates = ['celine_prism', 'bastian_aegis'].filter((x) => x !== id);
    const s = start([id, ...mates], { raw: true, perks: ['p1', 'p2', 'p3'] });
    autoBattle(s, {
      max: 120,
      onStep(x) {
        assert.equal(JSON.stringify(JSON.parse(JSON.stringify(x))), JSON.stringify(x), `${id}: phiên không phải JSON thuần`);
        for (const c of x.combatants) if (c.kit) assert.deepEqual(JSON.parse(JSON.stringify(c.kit)), c.kit, `${c.templateId}: kit không phải JSON thuần`);
        for (const c of x.combatants) {
          assert.ok(Number.isFinite(c.hp) && c.hp >= 0 && c.hp <= c.maxHp && c.ap >= 0 && c.ap <= 9 && Number.isFinite(c.actionValue), `${c.unitUid} lệch biên`);
          if (c.side !== 'party') continue;
          const before = JSON.stringify(x);
          for (const h of S.heroKitOf(c.templateId).hud(c, x)) {
            assert.ok(h.nameVi && h.color);
            if (h.kind === 'pips' || h.kind === 'bar') assert.ok(Number.isFinite(h.value) && h.value >= 0 && h.value <= h.max, `${c.templateId} ${h.nameVi}=${h.value}/${h.max}`);
          }
          for (const k of Object.values(S.EXPEDITION_SKILLS_BY_ID)) if (k.heroId === c.templateId) { S.heroKitOf(c.templateId).choices(x, c, k); S.resolveSkillFor(c, k); }
          assert.equal(JSON.stringify(x), before, 'hud / choices / shape không được sửa phiên');
        }
      },
    });
  }
});

// ================================================================ phát lại

for (const id of IDS) {
  test(`phát lại tất định: ${id}`, () => {
    for (const [fi, fight] of [FIGHT, BOSS, { encounterKind: 'gatekeeper', targetId: '01-dawn-meadow_gk_1', mapId: '01-dawn-meadow' }].entries()) {
      const mates = ['lumina_chrono', 'bastian_aegis', 'kestrel_dune'].filter((x) => x !== id).slice(0, 2);
      const params = { battleId: `b_${id}_${fi}`, battleSeed: 1000 + fi * 17, profile: profileOf([id, ...mates], { level: 26, perks: fi ? ['p1', 'p2', 'p3'] : [] }), ...fight };
      const first = S.createBattleSession(params);
      const initialSession = structuredClone(first);
      const { log } = autoBattle(first);
      assert.ok(['VICTORY', 'DEFEAT'].includes(first.state), `${id}/${fight.targetId}: trận không kết thúc sau ${log.length} bước`);
      // server phát lại từ ảnh chụp
      const v = S.replayAndVerifyBattle({ ...params, initialSession, actionLog: log });
      assert.equal(JSON.stringify(v.finalSession), JSON.stringify(first), 'phát lại ra kết quả khác');
      // phiên bị lưu rồi đọc lại giữa chừng (Redis) vẫn ra đúng kết quả đó
      let s = structuredClone(initialSession);
      const rng = new S.Mulberry32(params.battleSeed);
      for (const a of log) { s = JSON.parse(JSON.stringify(s)); S.executeTurnAction(s, JSON.parse(JSON.stringify(a)), rng); }
      assert.equal(JSON.stringify(s), JSON.stringify(first), 'lưu và đọc giữa trận làm lệch kết quả');
      // tự đánh là hàm thuần
      const again = structuredClone(initialSession);
      const u = again.combatants.find((c) => c.side === 'party');
      const snap = JSON.stringify(again);
      assert.deepEqual(S.autoPolicy(again, u), S.autoPolicy(again, u));
      assert.equal(JSON.stringify(again), snap, 'autoPolicy sửa phiên');
    }
  });
}

test('người cấp 1 (chỉ có đòn thường và chiêu đầu) vẫn đánh được hết trận', () => {
  for (const id of IDS) {
    const s = S.createBattleSession({ battleId: 'b1', battleSeed: 5, profile: profileOf([id], { level: 1 }), encounterKind: 'wild', targetId: '01-dawn-meadow_wild_1', mapId: '01-dawn-meadow' });
    const { log } = autoBattle(s);
    assert.ok(['VICTORY', 'DEFEAT'].includes(s.state), id);
    assert.ok(log.filter((a) => a.kind === 'player_skill').every((a) => heroOf(s, id).unlockedSkillIds.includes(a.skillId)));
  }
});

// ================================================================ từng lối đánh

test('Miran: đổi chiêu thêm Gió, lặp chiêu tan nửa, đủ 5 Gió mở Bão Kiếm rồi về 0', () => {
  const id = 'gustave_blade';
  const s = start([id]);
  const u = heroOf(s, id);
  act(s, id, 'gus_basic');
  act(s, id, 'gus_gale_lunge');
  assert.equal(u.kit.wind, 2);
  act(s, id, 'gus_gale_lunge');
  assert.equal(u.kit.wind, 1, 'lặp chiêu tan nửa Gió');
  act(s, id, 'gus_basic', { grade: 'perfect' });
  assert.equal(u.kit.wind, 3, 'hoàn hảo trọn chiêu được 2 Gió');
  foe(s, [id], ['hit', 'hit']);
  assert.equal(u.kit.wind, 2, 'trúng cả chuỗi chỉ mất 1 Gió');
  foe(s, [id], ['parry']);
  assert.equal(u.kit.wind, 3);
  foe(s, [id], ['dodge']);
  act(s, id, 'gus_basic');
  assert.equal(u.kit.wind, 3, 'né đòn cho lặp chiêu một lần');
  u.kit.wind = 5;
  u.ap = 9;
  assert.deepEqual(S.heroKitOf(id).choices(s, u, S.EXPEDITION_SKILLS_BY_ID.gus_basic), []);
  assert.throws(() => act(s, id, 'gus_gale_lunge', { choice: 'nope' }), /không hợp lệ/);
  const normal = S.resolveSkillFor(u, S.EXPEDITION_SKILLS_BY_ID.gus_gale_lunge, 'flow').hits.length;
  assert.equal(S.resolveSkillFor(u, S.EXPEDITION_SKILLS_BY_ID.gus_gale_lunge, 'storm').hits.length, normal + 2);
  const ev = act(s, id, 'gus_gale_lunge', { choice: 'storm' });
  assert.equal(u.kit.wind, 0);
  assert.ok(labels(ev).includes('miran_storm') && ev.some((e) => e.kind === 'charge_burst' && e.amount === 5));
  assert.ok(dealtTo(ev, enemiesOf(s)[1]) > 0, 'bão chém lan');
});

test('Karen: trộn màu, màu dày bị khoá ở lần thứ ba, trúng đòn trôi màu, đủ ba màu vẽ Bức Tranh Trọn', () => {
  const id = 'celine_prism';
  const s = start([id, 'bastian_aegis']);
  const u = heroOf(s, id);
  const pick = (c) => act(s, id, 'cel_basic', { choice: c });
  pick('red');
  assert.equal(u.kit.wet, 'red');
  assert.ok(labels(pick('gold')).includes('karen_orange'));
  assert.ok(S.stacksOf(heroOf(s, 'bastian_aegis'), 'atk_up') > 0);
  pick('gold');
  assert.throws(() => pick('gold'), /không hợp lệ/, 'lớp thứ ba bị khoá');
  foe(s, [id], ['hit']);
  assert.equal(u.kit.wet, '', 'trúng đòn trôi màu');
  pick('red'); pick('blue'); pick('gold');
  assert.deepEqual([...u.kit.canvas].sort(), ['green', 'orange', 'violet']);
  u.ap = 9;
  const ev = act(s, id, 'cel_ult_aurora_canvas', { choice: 'gold' });
  assert.ok(labels(ev).includes('karen_masterpiece'));
  assert.deepEqual(u.kit.canvas, []);
  u.kit.load = 1; u.kit.wet = 'red';
  foe(s, [id], ['hit']);
  assert.equal(u.kit.wet, 'red', 'cọ no màu giữ được màu');
  assert.equal(u.kit.load, 0);
});

test('Park: ghi nợ khi chịu đòn, lãi mỗi lượt, trả đúng hạn nặng gấp rưỡi, quá hạn Vỡ Nợ, đỡ thay đồng đội', () => {
  const id = 'bastian_aegis';
  const s = start([id, 'celine_prism']);
  const u = heroOf(s, id);
  foe(s, [id], ['hit']);
  const d0 = u.kit.debt;
  assert.ok(d0 > 0 && u.kit.due === 4);
  act(s, id, 'bas_bulwark', { choice: heroOf(s, 'celine_prism').unitUid });
  assert.ok(u.kit.debt > d0, 'nợ sinh lãi');
  const karen = heroOf(s, 'celine_prism');
  karen.shieldHp = 0; u.shieldHp = 0;
  const hpK = karen.hp; const hpP = u.hp; const before = u.kit.debt;
  foe(s, ['celine_prism'], ['hit']);
  assert.equal(karen.hp, hpK, 'đồng đội được chắn');
  assert.ok(u.hp < hpP && u.kit.debt > before, 'Park chịu thay và ghi nợ');
  // đúng hạn và chưa tới hạn
  const pay = (due) => {
    const x = start([id]);
    const p = heroOf(x, id);
    p.kit.debt = 400; p.kit.due = due;
    return dealtTo(act(x, id, 'bas_anvil_crush', { choice: 'all' }), enemiesOf(x)[0]);
  };
  const none = (() => { const x = start([id]); return dealtTo(act(x, id, 'bas_anvil_crush', { choice: 'all' }), enemiesOf(x)[0]); })();
  assert.ok(Math.abs((pay(1) - none) / (pay(3) - none) - 1.5) < 0.05, 'trả lượt cuối nặng gấp rưỡi');
  // quá hạn
  u.kit.debt = 300; u.kit.due = 1; u.hp = u.maxHp; u.shieldHp = 0;
  const ev = act(s, id, 'bastian_aegis_focus');
  assert.ok(labels(ev).includes('park_default'));
  assert.equal(u.kit.debt, 0);
  assert.ok(u.hp < u.maxHp);
  u.hp = 1; u.kit.debt = 300; u.kit.due = 1;
  act(s, id, 'bastian_aegis_focus');
  assert.equal(u.hp, 1, 'Vỡ Nợ không tự giết');
});

test('Se Ok: ngắm sâu dần, buông tên mạnh và chắc chí mạng ở 4 nấc, trúng đòn mất sạch, đổi mục tiêu mất nửa', () => {
  const id = 'lyra_frostbow';
  const s = start([id]);
  const u = heroOf(s, id);
  const [a, b] = enemiesOf(s);
  act(s, id, 'lyr_basic', { target: a });
  act(s, id, 'lyr_basic', { target: a, choice: 'snap' });
  assert.equal(u.kit.aim, 2);
  act(s, id, 'lyr_basic', { target: b, choice: 'snap' });
  assert.equal(u.kit.aim, 2, 'đổi mục tiêu: 2 còn 1, cuối lượt ngắm lại 1');
  foe(s, [id], ['dodge', 'dodge']);
  assert.equal(u.kit.aim, 3, 'né cả chuỗi thêm đúng 1 nấc');
  foe(s, [id], ['parry']);
  assert.equal(u.kit.aim, 2);
  u.kit.aim = 4; u.kit.aimUid = a.unitUid;
  a.breakShieldActive = true;
  const snap = structuredClone(s);
  const weak = dealtTo(act(snap, id, 'lyr_basic', { target: snap.combatants.find((c) => c.unitUid === a.unitUid), choice: 'snap' }), a);
  const ev = act(s, id, 'lyr_basic', { target: a, choice: 'loose' });
  assert.ok(ev.some((e) => e.kind === 'hit' && e.isCrit));
  assert.ok(dealtTo(ev, a) > weak * 3, 'buông tên xuyên khiên Phá Thế');
  assert.equal(u.kit.aim, 0, 'buông tên xong lượt đó không ngắm thêm');
  act(s, id, 'lyr_triple_icicle', { target: a, grade: 'perfect' });
  assert.equal(u.kit.weakN[u.kit.weakUid.indexOf(a.unitUid)], 3, 'ba nhịp hoàn hảo để lại ba điểm yếu');
  foe(s, [id], ['hit']);
  assert.equal(u.kit.aim, 0);
  assert.deepEqual(S.heroKitOf(id).choices(s, u, S.EXPEDITION_SKILLS_BY_ID.lyr_basic), [], 'chưa ngắm thì không có gì để buông');
});

test('Kai: sáu thứ tự ra sáu kết điệu, lặp bước thì vấp, không múa lại kết điệu vừa rồi, Gió Ngược đánh tiếp', () => {
  const id = 'kestrel_dune';
  const made = new Set();
  for (const order of ['LXD', 'LDX', 'XLD', 'XDL', 'DLX', 'DXL']) {
    const s = start([id, 'bastian_aegis']);
    const u = heroOf(s, id);
    for (const c of order) act(s, id, 'kes_basic', { choice: c });
    assert.deepEqual(u.kit.seen, [order]);
    assert.equal(u.kit.__kept === true, order === 'XDL');
    made.add(order);
    u.kit.__kept = false;
    let ev;
    for (const c of order) ev = act(s, id, 'kes_basic', { choice: c });
    assert.ok(labels(ev).includes('kai_stumble'), `${order}: múa lại ngay thì vấp`);
  }
  assert.equal(made.size, 6);
  const s = start([id]);
  const u = heroOf(s, id);
  act(s, id, 'kes_basic', { choice: 'L' });
  act(s, id, 'kes_basic', { choice: 'L' });
  assert.ok(labels(act(s, id, 'kes_basic', { choice: 'X' })).includes('kai_stumble'));
  act(s, id, 'kes_basic', { choice: 'L' });
  foe(s, [id], ['hit', 'hit']);
  assert.deepEqual(u.kit.steps, [], 'trúng đòn trượt bước cuối');
  foe(s, [id], ['dodge']);
  assert.equal(u.kit.tempo, 1);
  foe(s, [id], ['parry']);
  assert.equal(u.kit.firm, 1);
  assert.throws(() => act(s, id, 'kes_basic', { choice: 'Q' }), /không hợp lệ/);
});

test('Nerio: con nước đổi mỗi lượt, cùng chiêu hai mặt, đủ sóng thành Sóng Thần vừa đánh vừa chữa', () => {
  const id = 'nereus_tide';
  const s = start([id, 'bastian_aegis']);
  const u = heroOf(s, id);
  const park = heroOf(s, 'bastian_aegis');
  const coral = S.EXPEDITION_SKILLS_BY_ID.ner_coral_grace;
  assert.equal(S.resolveSkillFor(u, coral).skill.targetScope, 'all_allies');
  act(s, id, 'ner_basic');
  assert.equal(u.kit.tide, 'ebb');
  assert.equal(S.resolveSkillFor(u, coral).skill.targetScope, 'single_enemy');
  const ev = act(s, id, 'ner_coral_grace');
  assert.ok(dealtTo(ev, enemiesOf(s)[0]) > 0 && !ev.some((e) => e.kind === 'heal' && e.grade));
  assert.equal(u.kit.tide, 'flood');
  foe(s, [id], ['parry']);
  act(s, id, 'ner_basic');
  assert.equal(u.kit.tide, 'flood', 'đỡ đòn giữ con nước');
  assert.equal(u.kit.swell, 3);
  foe(s, [id], ['hit']);
  assert.equal(u.kit.swell, 2);
  u.kit.swell = 4; u.ap = 9; park.hp = 100;
  const t = act(s, id, 'ner_coral_grace');
  assert.ok(labels(t).includes('nerio_tsunami'));
  assert.ok(park.hp > 100 && t.some((e) => e.kind === 'kit_hit' && e.labelVi === 'Sóng Thần'));
  assert.equal(u.kit.swell, 0);
  u.kit.hold = 0; u.kit.tide = 'ebb';
  act(s, id, 'nereus_tide_focus', { choice: 'turn' });
  assert.equal(u.kit.tide, 'flood');
});

test('Corvin: chọn con mồi, ẩn thì đòn đơn đánh vào bóng, đòn từ bóng chí mạng, kết liễu thì đánh tiếp', () => {
  const id = 'corvus_night';
  const s = start([id]);
  const u = heroOf(s, id);
  const [a, b] = enemiesOf(s);
  act(s, id, 'cor_umbra_mark', { target: b });
  assert.equal(u.kit.prey, b.unitUid);
  assert.equal(u.kit.marks, 2);
  act(s, id, 'cor_basic', { target: b });
  assert.equal(u.kit.marks, 3);
  act(s, id, 'cor_basic', { target: a });
  assert.equal(u.kit.marks, 2, 'đánh kẻ khác mất dấu');
  act(s, id, 'corvus_night_ward');
  const hp = u.hp;
  const ev = foe(s, [id], ['hit', 'hit', 'hit']);
  assert.equal(u.hp, hp, 'cả chuỗi đánh vào bóng');
  assert.ok(labels(ev).includes('negate'));
  const amb = act(s, id, 'cor_basic', { target: b });
  assert.ok(amb.find((e) => e.kind === 'hit').isCrit, 'đòn đầu từ bóng chí mạng');
  assert.ok(!S.isVeiled || !S.isVeiled(u, s));
  act(s, id, 'corvus_night_ward');
  foe(s, [id], ['hit'], { scope: 'all' });
  assert.ok(u.hp < hp, 'đòn toàn đội vẫn trúng');
  assert.equal(u.kit.veil, 0);
  b.hp = 1; u.kit.marks = 4; u.ap = 9;
  act(s, id, 'cor_ult_abyss_Bell', { target: b });
  assert.equal(b.alive, false);
  assert.equal(u.kit.__kept, true, 'kết liễu đánh tiếp');
  assert.ok(u.kit.prey && u.kit.prey !== b.unitUid && u.kit.marks === 2, 'con mồi mới giữ nửa dấu');
});

test('Rhea: thổi lò mạnh hơn, chạm 100 thì Quá Nhiệt tự bỏng, tuyệt kỹ xả nhiệt an toàn, né thì nguội', () => {
  const id = 'ignis_valkyrie';
  const s = start([id]);
  const u = heroOf(s, id);
  act(s, id, 'ign_basic', { choice: 'steady' });
  assert.equal(u.kit.heat, 8);
  act(s, id, 'ign_basic', { choice: 'stoke' });
  assert.equal(u.kit.heat, 36);
  foe(s, [id], ['dodge', 'dodge']);
  assert.equal(u.kit.heat, 24);
  foe(s, [id], ['parry', 'parry']);
  assert.equal(u.kit.heat, 34);
  u.kit.heat = 99; u.hp = u.maxHp;
  const ev = act(s, id, 'ign_basic', { choice: 'steady' });
  assert.ok(labels(ev).includes('rhea_overheat'));
  assert.equal(u.kit.heat, 0);
  assert.equal(u.kit.cold, 1);
  assert.equal(u.hp, u.maxHp - Math.round(u.maxHp * 0.14));
  u.hp = 1; u.kit.heat = 99;
  act(s, id, 'ign_basic', { choice: 'stoke' });
  assert.equal(u.hp, 1, 'quá nhiệt không tự giết');
  u.kit.heat = 95; u.ap = 9;
  const ult = act(s, id, 'ign_ult_valkyrie_star');
  assert.ok(!labels(ult).includes('rhea_overheat') && u.kit.heat === 10);
  u.ap = 9; u.kit.heat = 80;
  const cold = S.resolveSkillFor({ ...u, kit: { ...u.kit, heat: 0 } }, S.EXPEDITION_SKILLS_BY_ID.ignis_valkyrie_ward).skill.shieldRatio;
  assert.ok(S.resolveSkillFor(u, S.EXPEDITION_SKILLS_BY_ID.ignis_valkyrie_ward).skill.shieldRatio > cold * 2);
});

test('Mara: ba nốt thành khúc theo nốt nhiều, khúc tự ngân đầu lượt, đòn nặng làm đứt, Kết Khúc dứt khúc', () => {
  const id = 'marina_abyss';
  const s = start([id]);
  const u = heroOf(s, id);
  for (const n of ['D', 'T', 'D']) act(s, id, 'mar_basic', { choice: n });
  assert.equal(u.kit.verse, 'hammer');
  assert.equal(u.kit.versePower, 1);
  const ev = act(s, id, 'mar_basic', { choice: 'D' });
  assert.ok(ev.some((e) => e.kind === 'kit_hit' && e.labelVi === 'Búa Nước'), 'khúc vang đầu lượt');
  assert.equal(u.kit.verseTurns, 2);
  act(s, id, 'mar_basic', { choice: 'D' });
  act(s, id, 'mar_basic', { choice: 'D' });
  assert.equal(u.kit.verse, 'hammer');
  foe(s, [id], ['hit'], { power: 0.05 });
  const notes = [...u.kit.notes];
  act(s, id, 'mar_basic', { choice: 'T' });
  foe(s, [id], ['hit'], { power: 0.05 });
  assert.ok(u.kit.notes.length >= notes.length, 'đòn nhẹ không làm đứt');
  u.kit.verse = 'hammer'; u.kit.verseTurns = 2; u.kit.notes = ['T']; u.kit.breath = 0; u.hp = u.maxHp;
  enemiesOf(s)[0].atk = 3200;
  foe(s, [id], ['hit'], { power: 0.5 });
  assert.ok(u.alive && u.kit.notes.length === 0 && u.kit.verseTurns === 1, 'đòn nặng: rơi nốt, khúc ngắn đi');
  u.hp = u.maxHp; u.kit.breath = 1;
  foe(s, [id], ['hit'], { power: 0.5 });
  assert.equal(u.kit.verseTurns, 1, 'còn hơi thì không đứt');
  assert.equal(u.kit.breath, 0);
  u.kit.verseTurns = 4; u.kit.versePower = 2; u.ap = 9;
  const fin = act(s, id, 'mar_ult_maelstrom');
  assert.ok(labels(fin).includes('mara_finale') && u.kit.verse === '');
  for (const n of ['T', 'N', 'D']) act(s, id, 'mar_basic', { choice: n });
  assert.equal(u.kit.verse, 'choir');
});

test('Aurelia: cân hai bên rồi đổi thế mở Nhật Thực, lệch 3 nấc tự mất máu, Phán Quyết kết thực', () => {
  const id = 'aurelia_eclipse';
  const s = start([id]);
  const u = heroOf(s, id);
  act(s, id, 'aur_basic', { choice: 'stay' });
  act(s, id, 'aur_basic', { choice: 'turn' });
  assert.equal(u.kit.stance, 'moon');
  assert.equal(u.kit.sun, 2);
  act(s, id, 'aur_basic', { choice: 'stay' });
  const ev = act(s, id, 'aur_basic', { choice: 'turn' });
  assert.ok(labels(ev).includes('aurelia_eclipse'));
  assert.equal(u.kit.eclPow, 2);
  assert.equal(u.kit.ecl, 2, 'còn hai lượt');
  u.ap = 9;
  const ult = act(s, id, 'aur_ult_judgement', { choice: 'stay' });
  assert.ok(ult.some((e) => e.kind === 'charge_burst') && u.kit.ecl === 0);
  assert.ok(ult.filter((e) => e.kind === 'hit').at(-1).isCrit, 'nhát cuối chắc chắn chí mạng');
  u.kit.stance = 'sun'; u.kit.sun = 2; u.kit.moon = 0; u.hp = u.maxHp;
  act(s, id, 'aur_basic', { choice: 'stay' });
  assert.equal(u.kit.sun, 0, 'lệch quỹ: bên đầy về 0');
  assert.ok(u.hp < u.maxHp);
  const take = (stance) => { const x = start([id]); heroOf(x, id).kit.stance = stance; const h = heroOf(x, id).hp; foe(x, [id], ['hit']); return h - heroOf(x, id).hp; };
  assert.ok(take('sun') > take('moon') * 1.2, 'thế Nhật chịu đau hơn');
  foe(s, [id], ['parry']); assert.equal(u.kit.sun, 1);
  foe(s, [id], ['dodge']); assert.equal(u.kit.moon, 1);
});

test('Soren: mảnh giáp giảm đòn rồi vỡ, hết giáp chịu thêm, phóng mảnh, Đập Vỡ mục tiêu tê cóng', () => {
  const id = 'seraph_glacier';
  const s = start([id]);
  const u = heroOf(s, id);
  assert.equal(u.kit.plates, 2);
  const lose = (n) => { const x = start([id]); heroOf(x, id).kit.plates = n; const h = heroOf(x, id).hp; foe(x, [id], ['hit']); return h - heroOf(x, id).hp; };
  assert.ok(lose(1) < lose(0) * 0.6);
  foe(s, [id], ['hit']);
  assert.equal(u.kit.plates, 1);
  foe(s, [id], ['parry', 'parry', 'parry', 'dodge']);
  assert.equal(u.kit.plates, 2, 'đỡ kết tối đa 2 mảnh mỗi lượt địch, né rơi 1');
  u.ap = 9;
  act(s, id, 'ser_shatter_lance', { choice: 'hold' });
  assert.equal(u.kit.plates, 2);
  const [a] = enemiesOf(s);
  const fire = (stacks) => {
    const x = start([id]);
    const h = heroOf(x, id); h.kit.plates = 4;
    const t = enemiesOf(x)[0];
    t.statuses = stacks ? [{ id: 'frostbite', stacks, turns: 5, power: 10 }] : [];
    const ev = act(x, id, 'ser_shatter_lance', { choice: 'all', target: t });
    assert.equal(h.kit.plates, 0);
    return { n: ev.filter((e) => e.kind === 'kit_hit').reduce((k, e) => k + e.amount, 0), smash: labels(ev).includes('soren_shatter') };
  };
  const cold = fire(0); const hot = fire(2);
  assert.ok(!cold.smash && hot.smash && hot.n > cold.n * 1.5);
  u.kit.plates = 1;
  assert.throws(() => act(s, id, 'ser_shatter_lance', { choice: 'two', target: a }), /không hợp lệ/);
  u.kit.plates = 6;
  act(s, id, 'ser_basic');
  assert.equal(u.kit.plates, 6, 'không vượt tối đa');
});

test('Luma: dừng đúng 6 và 12 giờ đánh chuông, quá giờ thì hụt, Vọng Âm lặp đòn đồng đội, tua lại máu đã mất', () => {
  const id = 'lumina_chrono';
  const s = start([id, 'gustave_blade']);
  const u = heroOf(s, id);
  const miran = heroOf(s, 'gustave_blade');
  act(s, id, 'lum_basic', { choice: 'h3' });
  miran.ap = 2;
  assert.ok(labels(act(s, id, 'lum_basic', { choice: 'h3' })).includes('luma_bell_small'));
  assert.equal(miran.ap, 3);
  u.kit.hand = 5;
  assert.ok(!labels(act(s, id, 'lum_basic', { choice: 'h2' })).includes('luma_bell_small'), 'vượt qua 6 giờ không có chuông');
  u.kit.hand = 11;
  const foeBefore = enemiesOf(s)[0].actionValue;
  assert.ok(labels(act(s, id, 'lum_basic', { choice: 'h1', target: enemiesOf(s)[1] })).includes('luma_bell_big'));
  assert.equal(u.kit.hand, 0);
  assert.ok(Number.isFinite(foeBefore));
  foe(s, [id], ['hit']);
  assert.equal(u.kit.hand, 0, 'kim không âm');
  act(s, 'gustave_blade', 'gus_overcharge');
  assert.equal(u.kit.echoName, 'Đạn Vỡ Thế');
  u.ap = 9;
  const ev = act(s, id, 'lum_starfall_prism', { choice: 'h1' });
  assert.ok(ev.some((e) => e.kind === 'kit_hit' && e.labelVi === 'Vọng: Đạn Vỡ Thế' && e.amount > 0));
  assert.equal(u.kit.echo, 0);
  foe(s, ['gustave_blade'], ['hit'], { power: 3 });
  const lost = miran.maxHp - miran.hp;
  assert.ok(lost > 0 && u.kit.wUid.includes(miran.unitUid));
  u.ap = 9;
  act(s, id, 'lum_ult_symphony', { choice: 'h1' });
  assert.ok(miran.maxHp - miran.hp < lost);
  assert.deepEqual(u.kit.wUid, []);
  assert.throws(() => act(s, id, 'lum_basic', { choice: 'h5' }), /không hợp lệ/);
});

test('Jung: để tàn ảnh nổ sau hai lượt, càng ít máu càng mạnh, tuyệt kỹ nổ hết, mục tiêu chết thì tan', () => {
  const id = 'jung_afterglow';
  const s = start([id]);
  const u = heroOf(s, id);
  const [a, b] = enemiesOf(s);
  act(s, id, 'jung_basic', { choice: 'leave', target: a });
  assert.equal(u.kit.trUid.length, 1);
  assert.equal(u.kit.trLeft[0], 2);
  act(s, id, 'jung_basic', { choice: 'cut', target: a });
  const ev = act(s, id, 'jung_basic', { choice: 'cut', target: b });
  assert.ok(ev.some((e) => e.kind === 'kit_hit' && e.labelVi === 'Tàn ảnh' && e.targetUid === a.unitUid));
  assert.equal(u.kit.trUid.length, 0);
  const blow = (ratio) => {
    const x = start([id]);
    const h = heroOf(x, id);
    h.kit.trUid = [enemiesOf(x)[0].unitUid]; h.kit.trVal = [1000]; h.kit.trLeft = [1];
    h.hp = Math.round(h.maxHp * ratio);
    return act(x, id, 'jung_basic', { choice: 'cut' }).find((e) => e.kind === 'kit_hit').amount;
  };
  assert.ok(blow(0.1) > blow(1) * 1.6);
  foe(s, [id], ['dodge', 'dodge']);
  assert.equal(u.kit.trUid.length, 1, 'né để lại đúng một vết');
  foe(s, [id], ['parry']);
  assert.equal(u.kit.trLeft[0], 1, 'đỡ làm nổ sớm');
  u.ap = 9;
  act(s, id, 'jung_ult_daybreak', { choice: 'cut' });
  assert.equal(u.kit.trUid.length, 0);
  act(s, id, 'jung_basic', { choice: 'leave', target: a });
  a.hp = 1;
  act(s, id, 'jung_basic', { choice: 'cut', target: a });
  assert.equal(a.alive, false);
  assert.equal(u.kit.trUid.length, 0, 'mục tiêu chết thì tàn ảnh tan');
});

test('nguồn lực từ bùa, cây, trang bị: addCharge làm gì đó thật với cả 13 người và không vượt biên', () => {
  for (const id of IDS) {
    const s = start([id], { tree: ['t6B'] });
    const u = heroOf(s, id);
    assert.equal(u.kit.startGain, 2);
    assert.equal(u.kit.basicGain, 1);
    const plain = heroOf(start([id]), id);
    assert.notEqual(JSON.stringify({ ...u.kit, startGain: 0, basicGain: 0 }), JSON.stringify({ ...plain.kit, startGain: 0, basicGain: 0 }), `${id}: vào trận không được gì`);
    for (let i = 0; i < 30; i++) S.heroKitOf(id).onCharge({ session: s, events: [], rng: null, api: { effAtk: S.effAtk } }, u, 3);
    for (const h of S.heroKitOf(id).hud(u, s)) if (h.max !== undefined && h.value !== undefined) assert.ok(h.value <= h.max, `${id} ${h.nameVi} vượt biên`);
  }
});

// ================================================================ cây kỹ năng

test('cây kỹ năng giữ đủ id cũ và mỗi người có 3 nút đổi luật', () => {
  const tails = ['t1R', ...[2, 3, 4, 5, 6].flatMap((t) => ['A', 'B', 'C'].map((b) => `t${t}${b}`))];
  const texts = new Set();
  for (const id of IDS) {
    assert.deepEqual(S.EXPEDITION_SKILL_TREES[id].map((n) => n.nodeId).sort(), tails.map((t) => `${id}:${t}`).sort());
    const rule = S.EXPEDITION_SKILL_TREES[id].filter((n) => n.mods.some((m) => m.kind === 'kit_perk'));
    assert.equal(rule.length, 3);
    for (const n of rule) { assert.ok(n.nameVi && n.descVi.length > 15); assert.ok(!texts.has(n.descVi), n.descVi); texts.add(n.descVi); }
  }
});

test('39 nút đổi luật đều làm trận đấu khác đi (cùng nhật ký, chỉ bật thêm nút)', () => {
  // người chơi ngẫu nhiên có hạt giống: đi qua nhiều tình huống hơn bot khôn
  const randomAction = (s, step, rng) => {
    const u = s.combatants.find((c) => c.unitUid === s.activeActorUid);
    if (u.side !== 'party') {
      return S.autoBattleAction(s, { stepIndex: step, defense: () => ['parry', 'dodge', 'hit', 'hit'][Math.floor(rng.next() * 4)] });
    }
    const def = S.EXPEDITION_HEROES_BY_ID[u.templateId];
    const list = [];
    for (const sid of [def.skillIds[0], ...S.heroCombatSkillIds(def)]) {
      const skill = S.EXPEDITION_SKILLS_BY_ID[sid];
      const all = S.heroKitOf(u.templateId).choices(s, u, skill);
      for (const c of all.length ? all.filter((x) => !x.disabled) : [{ id: undefined }]) if (S.skillApCost(u, skill, c.id) <= u.ap) list.push([skill, c.id]);
    }
    const [skill, choice] = list[Math.floor(rng.next() * list.length)];
    const alive = s.combatants.filter((c) => c.side === 'enemy' && c.alive);
    const r = S.resolveSkillFor(u, skill, choice);
    return { stepIndex: step, actorUid: u.unitUid, kind: 'player_skill', skillId: skill.skillId, targetUid: alive[0].unitUid, timedHitGrades: r.hits.map(() => (rng.next() < 0.6 ? 'perfect' : 'good')), ...(choice ? { choice } : {}) };
  };
  const strip = (x) => JSON.stringify({ ...x, combatants: x.combatants.map((c) => ({ ...c, kit: { ...c.kit, perks: [] } })) });
  const dead = [];
  // hai nút chỉ chạy trong tình huống hiếm: thử thẳng ở dưới thay vì chờ may mắn
  const direct = new Set(['celine_prism.p3', 'marina_abyss.p1']);
  for (const id of IDS) {
    for (const p of ['p1', 'p2', 'p3']) {
      if (direct.has(`${id}.${p}`)) continue;
      let changed = false;
      for (let seed = 1; seed <= 160 && !changed; seed++) {
        const fight = seed % 2 ? BOSS : FIGHT;
        const base = start([id, id === 'celine_prism' ? 'bastian_aegis' : 'celine_prism'], { seed, raw: true, fight, perks: [] });
        for (const e of base.combatants) if (e.side === 'party') { e.maxHp *= 4; e.hp = e.maxHp; } else { e.maxHp *= seed % 2 ? 4 : 2; e.hp = e.maxHp; e.atk *= 3; }
        const other = structuredClone(base);
        heroOf(other, id).kit.perks = [p];
        const hand = new S.Mulberry32(seed * 31);
        const r1 = new S.Mulberry32(seed);
        const r2 = new S.Mulberry32(seed);
        for (let step = 0; step < 140 && base.state !== 'VICTORY' && base.state !== 'DEFEAT'; step++) {
          const a = randomAction(base, step, hand);
          S.executeTurnAction(base, a, r1);
          try { S.executeTurnAction(other, a, r2); } catch { changed = true; }
          if (changed || strip(base) !== strip(other)) { changed = true; break; }
        }
      }
      if (!changed) dead.push(`${id}.${p}`);
    }
  }
  // Áo Băng Dày của Soren còn cho thêm mảnh lúc vào trận
  assert.equal(heroOf(start(['seraph_glacier'], { perks: ['p2'] }), 'seraph_glacier').kit.plates, 4);
  assert.deepEqual(dead, []);
  const painting = (perks) => {
    const s = start(['celine_prism'], { perks });
    heroOf(s, 'celine_prism').kit.canvas = ['orange', 'green', 'violet'];
    act(s, 'celine_prism', 'cel_ult_aurora_canvas', { choice: 'red' });
    return heroOf(s, 'celine_prism').kit.__kept === true;
  };
  assert.deepEqual([painting([]), painting(['p3'])], [false, true], 'Karen p3: vẽ xong được đánh tiếp');
  const song = (perks) => {
    const s = start(['marina_abyss'], { perks });
    const u = heroOf(s, 'marina_abyss');
    u.kit.notes = ['T', 'N'];
    const real = (100 + S.effDef(u)) / 100;
    enemiesOf(s)[0].atk = Math.round(u.maxHp * 0.15 * real);
    enemiesOf(s)[0].element = u.element;
    foe(s, ['marina_abyss'], ['hit']);
    const ratio = (u.maxHp - u.hp) / u.maxHp;
    assert.ok(ratio >= 0.12 && ratio < 0.2, `đòn thử lấy ${ratio}`);
    return u.kit.notes.length;
  };
  assert.deepEqual([song([]), song(['p1'])], [0, 2], 'Mara p1: đòn 12–20% máu không còn làm rơi nốt');
});

// ================================================================ móc của engine

test('lệnh sai không sửa phiên (sai lựa chọn, thiếu AP, chiêu người khác, sai lượt)', () => {
  const s = start(['ignis_valkyrie', 'celine_prism']);
  const u = heroOf(s, 'ignis_valkyrie');
  s.activeActorUid = u.unitUid;
  s.state = 'PLAYER_MENU_SELECT';
  u.statuses = [{ id: 'burn', stacks: 2, turns: 3, power: 50 }];
  const snap = JSON.stringify(s);
  const bad = (o) => assert.throws(() => S.executeTurnAction(s, { stepIndex: 0, actorUid: u.unitUid, kind: 'player_skill', timedHitGrades: [], ...o }, new S.Mulberry32(1)));
  bad({ skillId: 'ign_basic', choice: 'boil' });
  bad({ skillId: 'cel_basic' });
  bad({ skillId: 'ign_passive' });
  bad({ skillId: 'ign_basic', actorUid: 'hero_9_x' });
  assert.equal(JSON.stringify(s), snap);
  u.ap = 0;
  const snap2 = JSON.stringify(s);
  bad({ skillId: 'ign_ult_valkyrie_star' });
  assert.equal(JSON.stringify(s), snap2);
});

test('đánh tiếp (keepTurn): một lần liên tiếp, không chịu cháy hai lần, không tốn thời hạn trạng thái', () => {
  const s = start(['kestrel_dune']);
  const u = heroOf(s, 'kestrel_dune');
  act(s, 'kestrel_dune', 'kes_basic', { choice: 'X' });
  act(s, 'kestrel_dune', 'kes_basic', { choice: 'D' });
  u.statuses = [{ id: 'burn', stacks: 1, turns: 3, power: 80 }, { id: 'atk_up', stacks: 1, turns: 2 }];
  const ev = act(s, 'kestrel_dune', 'kes_basic', { choice: 'L' });
  assert.equal(ev.filter((e) => e.kind === 'status_tick').length, 1);
  assert.equal(s.activeActorUid, u.unitUid, 'đánh tiếp ngay');
  assert.equal(u.statuses.find((x) => x.id === 'atk_up').turns, 2, 'chưa hết lượt');
  const ev2 = S.executeTurnAction(s, { stepIndex: 1, actorUid: u.unitUid, kind: 'player_skill', skillId: 'kes_basic', choice: 'L', timedHitGrades: ['good', 'good'], targetUid: enemiesOf(s)[0].unitUid }, new S.Mulberry32(2));
  assert.equal(ev2.filter((e) => e.kind === 'status_tick').length, 0, 'lượt đánh tiếp không cháy thêm');
  assert.equal(u.kit.__kept, false);
  assert.equal(u.statuses.find((x) => x.id === 'atk_up').turns, 1);
  // hai lần đánh tiếp liền nhau thì lần hai bị chặn
  u.kit.__kept = true; u.kit.steps = ['X', 'D']; u.kit.lastEnd = '';
  act(s, 'kestrel_dune', 'kes_basic', { choice: 'L' });
  assert.equal(u.kit.__kept, false);
});

test('untargetable: không chọn được, không dính đòn lan; chỉ còn kẻ ẩn thì đánh được', () => {
  const s = start(['gustave_blade']);
  const [a, b, c] = enemiesOf(s);
  a.untargetable = true;
  const hp = a.hp;
  act(s, 'gustave_blade', 'gus_basic', { target: a });
  assert.equal(a.hp, hp);
  heroOf(s, 'gustave_blade').kit.wind = 5;
  heroOf(s, 'gustave_blade').ap = 9;
  act(s, 'gustave_blade', 'gus_gale_lunge', { target: b, choice: 'storm' });
  assert.equal(a.hp, hp, 'đòn lan bỏ qua kẻ ẩn');
  assert.ok(c.hp < c.maxHp);
  b.alive = false; b.hp = 0; c.alive = false; c.hp = 0;
  act(s, 'gustave_blade', 'gus_basic', { target: a });
  assert.ok(a.hp < hp);
});

test('shiftTurn: đẩy / kéo lượt thật sự đổi thứ tự, kể cả với người đang đánh', () => {
  const s = start(['lumina_chrono', 'bastian_aegis']);
  const park = heroOf(s, 'bastian_aegis');
  park.actionValue = 9000;
  heroOf(s, 'lumina_chrono').ap = 9;
  act(s, 'lumina_chrono', 'lum_astral_surge', { choice: 'h1' });
  assert.ok(park.actionValue < 9000 && park.actionValue >= 0);
});

test('pendingShift: địch tự kéo lượt mình tới sớm, xin trong lượt hay sau khi chốt lượt đều được tính', () => {
  // Gác Cổng và Trùm bù lượt đứng yên bằng cách tới lượt sau sớm hơn; Trùm vừa đổi giai đoạn cũng lao lên sớm
  const run = (setup) => {
    const s = start(['bastian_aegis'], { fight: BOSS, raw: true, seed: 11 });
    const boss = enemiesOf(s).find((e) => e.isBoss);
    boss.statuses = [];
    boss.staggerTurns = 0;
    boss.atk = 1;
    heroOf(s, 'bastian_aegis').actionValue = 50000; // để giá trị của Trùm không bị trừ về 0
    setup?.(s, boss);
    foe(s, ['bastian_aegis'], ['hit'], { enemy: boss });
    const gap = heroOf(s, 'bastian_aegis').actionValue - boss.actionValue;
    return { gap, boss, s };
  };
  const plain = run();
  // Park phản kích làm Trùm tụt qua mốc máu ngay trong lượt của Trùm: đổi giai đoạn -> xin kéo lượt sau khi lượt đã chốt
  const next = S.EXPEDITION_BOSSES_BY_ID.sylvan_warden.phases.filter((p) => p.phaseIndex > 1).sort((a, b) => b.hpThresholdRatio - a.hpThresholdRatio)[0];
  const phased = run((_s, boss) => { boss.hp = Math.floor(boss.maxHp * next.hpThresholdRatio); });
  assert.equal(phased.boss.phaseIndex, next.phaseIndex);
  assert.ok(phased.gap > plain.gap, 'đổi giai đoạn trong lượt mình vẫn được tới lượt sau sớm hơn');
});

test('người ngã giữa chuỗi đòn: không chịu thêm nhịp, hook báo đúng một lần, trạng thái lối đánh được xoá', () => {
  const s = start(['bastian_aegis', 'corvus_night']);
  const corvin = heroOf(s, 'corvus_night');
  corvin.hp = 5; corvin.kit.marks = 4; corvin.kit.veil = 0;
  const ev = foe(s, ['corvus_night'], ['hit', 'hit', 'hit'], { power: 5 });
  assert.equal(ev.filter((e) => e.kind === 'death' && e.targetUid === corvin.unitUid).length, 1);
  assert.equal(ev.filter((e) => e.kind === 'hit' && e.targetUid === corvin.unitUid).length, 1);
  assert.equal(corvin.kit.marks, 0);
  assert.equal(corvin.kit.prey, '');
});

test('Park đỡ thay tới chết giữa chuỗi: đồng đội chịu các nhịp còn lại, trận không vỡ', () => {
  const s = start(['bastian_aegis', 'celine_prism']);
  const park = heroOf(s, 'bastian_aegis');
  const karen = heroOf(s, 'celine_prism');
  act(s, 'bastian_aegis', 'bas_bulwark', { choice: karen.unitUid });
  park.hp = 1; park.shieldHp = 0; karen.shieldHp = 0;
  const hp = karen.hp;
  foe(s, ['celine_prism'], ['hit', 'hit'], { power: 2 });
  assert.equal(park.alive, false);
  assert.ok(karen.hp < hp && karen.alive);
});

test('đỡ thay được xét trước: người được chắn không mất mảnh giáp hay bóng', () => {
  const s = start(['bastian_aegis', 'seraph_glacier']);
  const soren = heroOf(s, 'seraph_glacier');
  act(s, 'bastian_aegis', 'bas_bulwark', { choice: soren.unitUid });
  const n = soren.kit.plates;
  foe(s, ['seraph_glacier'], ['hit']);
  assert.equal(soren.kit.plates, n);
});

test('cơ chế địch gây sát thương qua api.damage cũng tính là bị thương, không gọi vòng vô hạn', () => {
  const s = start(['lyra_frostbow', 'bastian_aegis']);
  const park = heroOf(s, 'bastian_aegis');
  const lyra = heroOf(s, 'lyra_frostbow');
  act(s, 'bastian_aegis', 'bas_bulwark', { choice: lyra.unitUid });
  lyra.kit.aim = 3;
  const d = park.kit.debt ?? 0;
  foe(s, ['lyra_frostbow'], ['hit']); // Park đỡ thay: đi qua api.damage -> onHurt của Park
  assert.equal(lyra.kit.aim, 3, 'được chắn thì không mất ngắm');
  assert.ok(park.kit.debt > d);
});

test('quân dự bị vào trận giữ lối đánh đã dựng sẵn và đánh tiếp được', () => {
  const s = start(['gustave_blade'], { reserve: ['seraph_glacier', 'jung_afterglow'], raw: true, seed: 3 });
  assert.equal(s.reserves.length, 2);
  const miran = heroOf(s, 'gustave_blade');
  miran.hp = 1; miran.eva = 0; miran.shieldHp = 0;
  foe(s, ['gustave_blade'], ['hit'], { power: 9 });
  assert.notEqual(s.state, 'DEFEAT');
  assert.equal(heroOf(s, 'seraph_glacier').kit.plates, 2);
  autoBattle(s);
  assert.ok(['VICTORY', 'DEFEAT'].includes(s.state));
});

test('hồi sinh: lối đánh bắt đầu lại từ trống, không giữ nguồn lực cũ', () => {
  for (const id of IDS) {
    const s = start([id, id === 'bastian_aegis' ? 'celine_prism' : 'bastian_aegis']);
    const u = heroOf(s, id);
    S.heroKitOf(id).onCharge({ session: s, events: [], rng: null, api: { effAtk: S.effAtk } }, u, 4);
    u.hp = 1; u.shieldHp = 0; u.wardHits = 0; u.kit.plates = id === 'seraph_glacier' ? 3 : u.kit.plates;
    foe(s, [id], ['hit', 'hit'], { power: 30 });
    assert.equal(u.alive, false, id);
    for (const h of S.heroKitOf(id).hud(u, s)) if (h.kind === 'pips' || h.kind === 'bar') assert.equal(h.value, 0, `${id} ${h.nameVi}`);
  }
});
