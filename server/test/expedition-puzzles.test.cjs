/**
 * Câu đố của các khu: 15 loại × 5 mức × 200 hạt giống đều giải được, lời giải sai bị từ chối,
 * sinh đề không bao giờ kéo dài, gợi ý luôn dùng được, không có thế kẹt vĩnh viễn.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../dist/shared/src/expedition/puzzles');

const SEEDS = 200;
const spec = (kind, level, seed, over = {}) => ({ puzzleId: 'z_puzzle_1', zoneId: 'z', kind, x: 0, y: 0, level, titleVi: '', hintVi: '', seed, ...over });
const LEVELS = [1, 2, 3, 4, 5];
/** Bộ số ngẫu nhiên riêng của test, cho ra cùng kết quả mỗi lần chạy. */
function dice(seed) {
  let t = seed >>> 0;
  return (n) => { t = (Math.imul(t, 1664525) + 1013904223) >>> 0; return Math.floor((t / 4294967296) * n); };
}

test('đủ 15 loại câu đố, loại nào cũng có tên, việc phải làm và cách chơi', () => {
  assert.equal(P.PUZZLE_KINDS.length, 15);
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    assert.equal(rules.kind, kind);
    assert.ok(rules.nameVi && rules.howVi.length >= 2);
    const s = P.makePuzzle(spec(kind, 2, 5));
    assert.ok(rules.goalVi(s).length > 8);
    assert.ok(rules.methodVi(s).length > 20);
  }
});

for (const kind of P.PUZZLE_KINDS) {
  test(`${kind}: ${SEEDS} đề mỗi mức đều giải được, không đề nào xong sẵn, không treo`, () => {
    const rules = P.puzzleRules(kind);
    for (const level of LEVELS) {
      let longest = 0, solveMin = Infinity;
      for (let i = 0; i < SEEDS; i++) {
        const seed = 101 + i * 7919;
        const at = process.hrtime.bigint();
        const s = rules.make(seed, level);
        longest = Math.max(longest, Number(process.hrtime.bigint() - at) / 1e6);
        assert.equal(rules.solved(s), false, `mức ${level} hạt ${seed}: xong sẵn`);
        const path = rules.solve(s);
        assert.ok(path?.length, `mức ${level} hạt ${seed}: không giải được`);
        assert.ok(path.length <= P.PUZZLE_MAX_MOVES);
        assert.ok(path.every((m) => Number.isInteger(m) && m >= 0 && m < rules.moveCount(s)));
        solveMin = Math.min(solveMin, path.length);
        let cur = s;
        for (const m of path) { cur = rules.apply(cur, m); assert.ok(cur, `mức ${level} hạt ${seed}: nước giải không đi được`); }
        assert.ok(rules.solved(cur), `mức ${level} hạt ${seed}: đi hết lời giải mà chưa xong`);
      }
      assert.ok(longest < 4000, `mức ${level}: sinh đề lâu nhất ${longest.toFixed(0)} ms`);
      assert.ok(solveMin >= 3, `mức ${level}: có đề chỉ cần ${solveMin} nước`);
    }
  });
}

test('cùng hạt giống ra cùng đề; hạt giống khác thường ra đề khác', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    const seen = new Set();
    for (let i = 0; i < 30; i++) {
      const a = JSON.stringify(rules.make(400 + i, 3));
      assert.equal(a, JSON.stringify(rules.make(400 + i, 3)), kind);
      seen.add(a);
    }
    assert.ok(seen.size >= 20, `${kind}: chỉ có ${seen.size} đề khác nhau trong 30 hạt`);
  }
});

test('mức cao khó hơn mức thấp (lời giải dài hơn hoặc phải nhớ, suy luận nhiều hơn)', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    const mean = (level) => { let sum = 0; for (let i = 0; i < 25; i++) sum += rules.solve(rules.make(900 + i, level)).length; return sum / 25; };
    assert.ok(mean(5) > mean(1), kind);
  }
});

test('máy chủ chỉ nhận lời giải đúng của đúng câu đố', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    for (const level of LEVELS) {
      const sp = spec(kind, level, 77 + level);
      const moves = rules.solve(P.makePuzzle(sp));
      assert.equal(P.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves }), true, `${kind} mức ${level}`);
      assert.equal(P.verifyPuzzle(sp, { puzzleId: 'khac', moves }), false);
      assert.equal(P.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves: [] }), false);
      assert.equal(P.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves: moves.slice(0, -1) }), false, `${kind} mức ${level}: thiếu nước cuối`);
      assert.equal(P.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves: [...moves, moves[0]] }), false, `${kind}: thừa nước sau khi xong`);
    }
  }
});

test('đầu vào bậy bị từ chối êm, không văng lỗi', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const sp = spec(kind, 2, 9);
    const bad = [undefined, null, {}, { puzzleId: sp.puzzleId }, { puzzleId: sp.puzzleId, moves: 'x' }, { puzzleId: sp.puzzleId, moves: [Number.NaN] }, { puzzleId: sp.puzzleId, moves: [-1] },
      { puzzleId: sp.puzzleId, moves: [1e9] }, { puzzleId: sp.puzzleId, moves: ['0'] }, { puzzleId: sp.puzzleId, moves: [0.5] }, { puzzleId: sp.puzzleId, moves: [null] }, { puzzleId: sp.puzzleId, moves: new Array(5000).fill(0) }];
    for (const b of bad) assert.equal(P.verifyPuzzle(sp, b), false, `${kind} ${JSON.stringify(b)?.slice(0, 60)}`);
  }
  assert.equal(P.verifyPuzzle(spec('khong_co', 1, 1), { puzzleId: 'z_puzzle_1', moves: [0] }), false);
  for (const level of [Number.NaN, -3, 0, 99, undefined]) assert.ok(P.makePuzzle(spec('ice_slide', level, 3)));
});

test('bấm bừa hầu như không bao giờ trúng', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    const roll = dice(31);
    let lucky = 0;
    for (let i = 0; i < 40; i++) {
      let cur = rules.make(5000 + i, 3);
      // bấm bừa số nước gấp đôi lời giải
      for (let k = rules.solve(cur).length * 2; k > 0 && !rules.solved(cur); k--) cur = rules.apply(cur, roll(rules.moveCount(cur))) ?? cur;
      if (rules.solved(cur)) lucky++;
    }
    assert.ok(lucky <= 4, `${kind}: ${lucky}/40 lần bấm bừa vẫn xong`);
  }
});

test('không sửa trạng thái cũ khi đi nước', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    const s = rules.make(321, 4), before = JSON.stringify(s);
    for (let m = 0; m < rules.moveCount(s); m++) rules.apply(s, m);
    assert.equal(JSON.stringify(s), before, kind);
  }
});

test('gợi ý: ba bậc có lời, đi theo bậc 3 luôn tới đích dù trước đó bấm lung tung', () => {
  for (const kind of P.PUZZLE_KINDS) {
    const rules = P.puzzleRules(kind);
    for (const level of [1, 3, 5]) {
      const sp = spec(kind, level, 60 + level);
      const roll = dice(level * 13 + 5);
      const history = [];
      let cur = P.makePuzzle(sp);
      for (let k = 0; k < 6; k++) { const m = roll(rules.moveCount(cur)); const n = rules.apply(cur, m); if (n && !rules.solved(n)) { cur = n; history.push(m); } }
      for (const tier of [1, 2, 3]) {
        const h = P.puzzleHint(sp, history, tier);
        assert.ok(h.textVi.length > 8 && h.cells.every((c) => Number.isInteger(c)), `${kind} bậc ${tier}`);
      }
      const states = [P.makePuzzle(sp)];
      for (const m of history) states.push(rules.apply(states[states.length - 1], m));
      let guard = 0;
      while (!rules.solved(states[states.length - 1])) {
        assert.ok(++guard < 400, `${kind} mức ${level}: theo gợi ý mãi không xong`);
        const h = P.puzzleHint(sp, history, 3);
        if (h.back) { history.splice(history.length - h.back); states.splice(states.length - h.back); continue; }
        history.push(h.moves[0]);
        states.push(rules.apply(states[states.length - 1], h.moves[0]));
        assert.ok(states[states.length - 1], `${kind}: gợi ý nước không đi được`);
      }
      assert.equal(P.verifyPuzzle(sp, { puzzleId: sp.puzzleId, moves: history }), true);
    }
  }
});

test('thế kẹt: đẩy khối vào góc, trượt vào ngõ cụt thì gợi ý bảo lùi, và lùi xong lại giải được', () => {
  let seen = 0;
  for (const kind of ['push_blocks', 'pressure_plates', 'ice_slide']) {
    const rules = P.puzzleRules(kind);
    for (let seed = 1; seed < 60 && seen < 12; seed++) {
      const sp = spec(kind, 2, seed), roll = dice(seed);
      const history = [];
      let cur = P.makePuzzle(sp);
      for (let k = 0; k < 40; k++) { const m = roll(4); const n = rules.apply(cur, m); if (n && !rules.solved(n)) { cur = n; history.push(m); } }
      const h = P.puzzleHint(sp, history, 2);
      if (!h.back) continue;
      seen++;
      let back = P.makePuzzle(sp);
      for (const m of history.slice(0, history.length - h.back)) back = rules.apply(back, m);
      assert.ok(rules.solve(back), `${kind} hạt ${seed}: lùi rồi vẫn kẹt`);
    }
  }
  assert.ok(seen >= 3, `chỉ gặp ${seen} thế kẹt`);
});

test('ký tự cổ: bấm sai thì đổi dãy mới nên không dò được; tiếng vọng đếm đúng', () => {
  const rules = P.puzzleRules('rune_memory');
  const s = rules.make(12, 3);
  assert.ok(!s.want.includes(0) && s.show.includes(0), 'luật bỏ ký tự Lửa');
  const wrong = rules.apply(s, (s.want[0] + 1) % s.kinds);
  assert.notDeepEqual(wrong.show, s.show);
  assert.equal(wrong.pos, 0);
  assert.deepEqual(P.echoOf([1, 2, 3, 4], [1, 3, 5, 5]), { exact: 1, near: 1 });
  assert.deepEqual(P.echoOf([1, 1, 2, 3], [1, 2, 1, 1]), { exact: 1, near: 2 });
  assert.deepEqual(P.echoOf([0, 0], [1, 1]), { exact: 0, near: 0 });
});

test('chòm sao: vạch cắt nhau bị chặn; đèn và cân tính đúng', () => {
  const star = P.puzzleRules('constellation');
  const s = { w: 5, h: 5, stars: [{ x: 0, y: 2, need: 1 }, { x: 4, y: 2, need: 1 }, { x: 2, y: 0, need: 1 }, { x: 2, y: 4, need: 1 }], edges: [[0, 1], [2, 3]], n: [1, 0], goal: [1, 0] };
  assert.equal(star.apply(s, 1), null);
  assert.ok(star.apply({ ...s, n: [0, 0] }, 1));
  const lamp = P.puzzleRules('lights_out');
  assert.deepEqual(lamp.apply({ w: 3, h: 3, v: [1, 1, 1, 1, 1, 1, 1, 1, 1] }, 4).v, [1, 0, 1, 0, 0, 0, 1, 0, 1]);
  assert.deepEqual(P.torques({ hooks: [{ beam: 0, arm: -2 }, { beam: 0, arm: 3 }], beams: 1, weights: [3, 2], place: [0, 1], fixed: [] }), [0]);
});

// ------------------------------------------------------------------ máy chủ: khu, cổng, câu đố, đi nhanh, Quán Quân

const S = require('../dist/shared/src');
const Z = require('../dist/server/src/game/expedition/expedition-zones');

const REALM = '01-dawn-meadow', WILDS = `${REALM}-wilds`, DUNGEON = `${REALM}-dungeon`;
const GKS = S.EXPEDITION_REALMS_BY_ID[REALM].gatekeeperIds;
const hero = (over = {}) => S.normalizeProfile({
  playerId: 'p', username: 'p', activeParty: ['gustave_blade', 'maelle_rapier', 'lune_caster', 'sciel_mage'], inventory: [], heroes: {}, characters: {}, equipment: [],
  clearedGatekeepers: [...GKS], clearedBosses: [], openedChests: [], unlockedMaps: [REALM], currentMapId: REALM, lastRestAnchorId: S.EXPEDITION_REALMS_BY_ID[REALM].restAnchors[0].anchorId,
  astralSeal: 0, expCrystal: 0, flags: {}, defeatedWildPacks: [], ...over,
});
const solutionOf = (puzzle) => P.puzzleRules(puzzle.kind).solve(P.makePuzzle(puzzle));
const refuses = (fn, pattern) => assert.throws(fn, (e) => { assert.match(String(e.message), pattern); return true; });
const puzzlesIn = (zoneId) => S.EXPEDITION_ZONES_BY_ID[zoneId].puzzles;
/** Giải mọi câu đố của một khu theo thứ tự mở. */
function solveAll(profile, zoneId) {
  Object.assign(profile, { currentMapId: S.EXPEDITION_ZONES_BY_ID[zoneId].mapId, currentZoneId: zoneId });
  for (let pass = 0; pass < 6; pass++) for (const p of puzzlesIn(zoneId)) {
    if (S.isPuzzleSolved(profile, p.puzzleId) || S.blockedVi(profile, { requiresPuzzles: p.requiresPuzzles })) continue;
    Z.solvePuzzle(profile, { puzzleId: p.puzzleId, moves: solutionOf(p) });
  }
}

test('cổng: đúng chỗ và đủ điều kiện mới qua được, qua rồi ghi khu đã ghé và đứng ở cửa bên kia', () => {
  const p = hero({ clearedGatekeepers: [] });
  const gate = S.areaPortals(REALM).find((q) => q.to === WILDS);
  refuses(() => Z.enterZone(p, { portalId: gate.portalId }), /Cần hạ/);
  assert.equal(p.currentZoneId, undefined, 'bị từ chối thì hồ sơ không đổi');
  p.clearedGatekeepers = [...GKS];
  const went = Z.enterZone(p, { portalId: gate.portalId });
  assert.equal(p.currentZoneId, WILDS);
  assert.equal(went.first, true);
  assert.deepEqual(went.signals, [{ kind: 'zone', zoneId: WILDS, mapId: REALM }]);
  const exit = S.areaPortals(WILDS).find((q) => q.portalId === gate.toPortalId);
  assert.deepEqual(p.pos, { x: exit.x, y: exit.y });
  assert.deepEqual(p.visitedZones, [WILDS]);
  refuses(() => Z.enterZone(p, { portalId: gate.portalId }), /Không có cổng/); // cổng này ở vùng gốc, người đang ở khu con
  Z.enterZone(p, { portalId: exit.portalId });
  assert.equal(p.currentZoneId, undefined);
  assert.equal(Z.enterZone(p, { portalId: gate.portalId }).first, false);
  assert.deepEqual(p.visitedZones, [WILDS], 'ghé lại không ghi trùng');
  for (const bad of [null, {}, { portalId: 5 }, { portalId: '__proto__' }, { portalId: 'x'.repeat(200) }]) assert.throws(() => Z.enterZone(p, bad));
});

test('câu đố: máy chủ phát lại nước đi, thưởng đúng một lần, không giải được từ khu khác', () => {
  const p = hero();
  const puzzle = puzzlesIn(WILDS)[0];
  const moves = solutionOf(puzzle);
  refuses(() => Z.solvePuzzle(p, { puzzleId: puzzle.puzzleId, moves }), /Không có câu đố này ở đây/);
  p.currentZoneId = WILDS;
  for (const bad of [[], moves.slice(0, -1), [...moves, 0, 0, 0, 1], 'abc', undefined, [NaN], Array(5000).fill(0)]) {
    const before = JSON.stringify(p);
    let ok = false;
    try { Z.solvePuzzle(p, { puzzleId: puzzle.puzzleId, moves: bad }); ok = true; } catch { /* bị từ chối */ }
    if (!ok) assert.equal(JSON.stringify(p), before, 'bị từ chối thì không đổi gì');
    else assert.fail(`nhận lời giải sai: ${JSON.stringify(bad)?.slice(0, 60)}`);
  }
  const seal = p.astralSeal, crystal = p.expCrystal;
  const out = Z.solvePuzzle(p, { puzzleId: puzzle.puzzleId, moves });
  assert.deepEqual(out.signals, [{ kind: 'puzzle', puzzleId: puzzle.puzzleId, zoneId: WILDS }]);
  assert.equal(p.astralSeal - seal, out.reward.seal);
  assert.equal(p.expCrystal - crystal, out.reward.crystal);
  const after = JSON.stringify(p);
  Z.solvePuzzle(p, { puzzleId: puzzle.puzzleId, moves });
  assert.equal(JSON.stringify(p), after, 'gửi lại không được thưởng thêm');
});

test('bỏ qua câu đố: lời giải dựng sẵn vẫn được phát lại, chỉ nhận nửa phần thưởng, chỉ hiện sau vài lần thử', () => {
  assert.equal(P.canSkipPuzzle({ resets: 0, hintsUsed: 0, minutes: 0 }), false);
  assert.equal(P.canSkipPuzzle({ resets: 1, hintsUsed: 1, minutes: 1 }), false);
  assert.equal(P.canSkipPuzzle({ resets: 2, hintsUsed: 0, minutes: 0 }), true);
  assert.equal(P.canSkipPuzzle({ resets: 1, hintsUsed: 2, minutes: 0 }), true);
  assert.equal(P.canSkipPuzzle({ resets: 0, hintsUsed: 0, minutes: P.PUZZLE_SKIP_MINUTES }), true);
  const p = hero();
  p.currentZoneId = WILDS;
  const puzzle = puzzlesIn(WILDS)[0];
  const moves = P.skipMoves(puzzle);
  assert.ok(moves.length > 0);
  refuses(() => Z.solvePuzzle(p, { puzzleId: puzzle.puzzleId, moves: moves.slice(0, -1), skipped: true }), /chưa đúng/);
  const seal = p.astralSeal, crystal = p.expCrystal;
  const out = Z.solvePuzzle(p, { puzzleId: puzzle.puzzleId, moves, skipped: true });
  assert.equal(out.reward.seal, Math.floor((puzzle.rewardSeal ?? 0) * P.PUZZLE_SKIP_REWARD));
  assert.equal(out.reward.crystal, Math.floor((puzzle.rewardCrystal ?? 0) * P.PUZZLE_SKIP_REWARD));
  assert.equal(p.astralSeal - seal, out.reward.seal);
  assert.equal(p.expCrystal - crystal, out.reward.crystal);
  assert.match(out.messageVi, /nửa phần thưởng/);
  assert.ok(S.isPuzzleSolved(p, puzzle.puzzleId), 'bỏ qua vẫn tính là đã qua (cửa mở, câu sau mở)');
  // `skipped` lạ không cho thêm gì: chỉ đúng `true` mới là bỏ qua, còn lại là giải thường
  const q = hero(); q.currentZoneId = WILDS;
  assert.equal(Z.solvePuzzle(q, { puzzleId: puzzle.puzzleId, moves, skipped: 'yes' }).reward.seal, Math.floor(puzzle.rewardSeal ?? 0));
});

test('bẫy trên máy chủ: trừ Sức theo luật chung, không âm, không dưới mức sàn, chặn mức trừ mỗi lần, đầu vào bậy thì thôi', () => {
  const now = Date.now();
  const p = hero();
  const first = Z.runHazardToll(p, { hits: { thorns: 2, rockfall: 1 } }, now);
  assert.ok(p.survival, 'hồ sơ chưa có sinh tồn thì được khởi tạo');
  assert.match(first.messageVi, /Sức/);
  // mỗi lần máy chủ đọc lại sinh tồn thành một bản mới, nên luôn đọc p.survival sau khi gọi
  const toll = (start, warmth, body) => { p.survival.stamina = start; if (warmth !== undefined) p.survival.warmth = warmth; Z.runHazardToll(p, body, now); return p.survival; };
  const floor = P.HAZARD_RULES.staminaFloor;
  for (const start of [100, 50, floor + 1, floor, 3, 0]) {
    const after = toll(start, undefined, { hits: { thorns: 40, rockfall: 40, geyser: 40, heat: 40 } }).stamina;
    assert.ok(after >= 0, `Sức âm từ ${start}`);
    assert.ok(after >= Math.min(start, floor), `Sức ${after} dưới mức sàn (bắt đầu ${start})`);
    assert.ok(start - after <= P.HAZARD_RULES.maxPerToll, `trừ ${start - after} một lần`);
    if (start > floor + P.HAZARD_RULES.maxPerToll) assert.equal(after, start - P.HAZARD_RULES.maxPerToll, 'có trừ thật');
  }
  const heat = toll(80, 40, { hits: { heat: 3 } });
  assert.equal(heat.stamina, 80 - 3 * P.HAZARD_RULES.cost.heat);
  assert.equal(heat.warmth, 40 + 3 * P.HAZARD_RULES.heatWarmth, 'hơi nóng làm ấm lên');
  for (const bad of [null, 'x', [], { hits: 'x' }, { hits: { thorns: -5, rockfall: NaN, slow: 9, __proto__: 1 } }, { hits: { thorns: 1e9 } }]) {
    let after;
    assert.doesNotThrow(() => { after = toll(70, undefined, bad).stamina; });
    assert.ok(after >= 70 - P.HAZARD_RULES.maxPerToll && after <= 70, `${JSON.stringify(bad)}: ${after}`);
  }
});

test('câu đố nối tiếp: chưa giải câu trước thì máy chủ không nhận câu sau', () => {
  const chained = S.EXPEDITION_ZONES.flatMap((z) => z.puzzles).filter((q) => q.requiresPuzzles?.length);
  assert.ok(chained.length > 0);
  for (const q of chained) {
    const zone = S.EXPEDITION_ZONES_BY_ID[q.zoneId];
    const p = hero({ unlockedMaps: [zone.mapId], currentMapId: zone.mapId, currentZoneId: zone.zoneId });
    refuses(() => Z.solvePuzzle(p, { puzzleId: q.puzzleId, moves: solutionOf(q) }), /câu đố/);
  }
});

test('Quán Quân: phải ở đúng khu, giải đủ câu đố, hạ một lần; Trùm mở sau đó', () => {
  const champion = S.EXPEDITION_CHAMPIONS.find((c) => c.zoneId === DUNGEON);
  const p = hero();
  refuses(() => Z.assertBattleHere(p, 'wild', champion.packId), /không ở đây/);
  refuses(() => Z.assertBattleHere(p, 'boss', 'sylvan_warden'), /Thiếu Ấn Lửa/);
  p.currentZoneId = DUNGEON;
  refuses(() => Z.assertBattleHere(p, 'wild', champion.packId), /câu đố/);
  solveAll(p, DUNGEON);
  Z.assertBattleHere(p, 'wild', champion.packId);
  const first = Z.onChampionWon(p, champion.packId);
  assert.deepEqual(first.signals, [{ kind: 'champion', championId: champion.championId, zoneId: DUNGEON }]);
  assert.ok(first.seal > 0);
  assert.deepEqual(Z.onChampionWon(p, champion.packId), { seal: 0, crystal: 0, signals: [] }, 'không thưởng lần hai');
  assert.equal(Z.onChampionWon(p, 'khong-co'), null);
  refuses(() => Z.assertBattleHere(p, 'wild', champion.packId), /đã bị hạ/);
  refuses(() => Z.assertBattleHere(p, 'boss', 'sylvan_warden'), /quay về vùng chính/);
  delete p.currentZoneId;
  Z.assertBattleHere(p, 'boss', 'sylvan_warden');
});

test('hồ sơ cũ đã hạ Trùm không bị bàn thờ chặn lại, dù chưa có trường mới nào', () => {
  for (const realm of S.EXPEDITION_REALMS) {
    const old = { currentMapId: realm.mapId, unlockedMaps: [realm.mapId], clearedGatekeepers: [], clearedBosses: [realm.bossAltar.bossId] };
    assert.equal(S.bossSealMissingVi(old, realm.mapId), null);
    Z.assertBattleHere(old, 'boss', realm.bossAltar.bossId);
    assert.match(S.bossSealMissingVi({ ...old, clearedBosses: [] }, realm.mapId), /Thiếu Ấn Lửa/);
  }
});

test('đàn quái của khu chỉ đánh được trong khu đó', () => {
  const pack = S.EXPEDITION_WILD_PACKS.find((q) => q.zoneId === WILDS && !S.EXPEDITION_ZONES_BY_ID[WILDS].wildSpots[0].requiresPuzzles);
  const p = hero();
  refuses(() => Z.assertBattleHere(p, 'wild', pack.wildId), /không ở đây/);
  p.currentZoneId = WILDS;
  Z.assertBattleHere(p, 'wild', pack.wildId);
  const home = S.EXPEDITION_WILD_PACKS.find((q) => q.mapId === REALM && !q.zoneId);
  refuses(() => Z.assertBattleHere(p, 'wild', home.wildId), /không ở đây/);
  refuses(() => Z.assertBattleHere(p, 'gatekeeper', GKS[0]), /quay về vùng chính/);
  delete p.currentZoneId;
  Z.assertBattleHere(p, 'wild', home.wildId);
});

test('trạm, rương, điểm khai thác: đúng khu mới dùng được; trạm đã nghỉ thì đi nhanh tới được', () => {
  for (const zone of S.EXPEDITION_ZONES) {
    const p = hero({ unlockedMaps: [zone.mapId], currentMapId: zone.mapId, currentZoneId: zone.zoneId });
    p.solvedPuzzles = zone.puzzles.map((q) => q.puzzleId);
    if (zone.champion) p.clearedChampions = [zone.champion.championId];
    for (const a of zone.spec.restAnchors) {
      refuses(() => Z.fastTravel(p, { anchorId: a.anchorId }), /Chưa từng nghỉ/);
      Z.requireAnchor(p, a.anchorId);
      Z.rememberAnchor(p, a.anchorId);
      const far = { ...p, currentMapId: zone.mapId };
      delete far.currentZoneId;
      refuses(() => Z.requireAnchor(far, a.anchorId), /Không có trạm/);
      Z.fastTravel(far, { anchorId: a.anchorId });
      assert.equal(far.currentZoneId, zone.zoneId);
      assert.deepEqual(far.pos, { x: a.x, y: a.y });
      assert.equal(far.lastRestAnchorId, a.anchorId);
    }
    for (const c of zone.spec.chests) { Z.requireChest(p, c.chestId); const out = { ...p }; delete out.currentZoneId; refuses(() => Z.requireChest(out, c.chestId), /Không có rương/); }
    for (const n of zone.spec.resourceNodes ?? []) Z.requireNode(p, n.nodeId);
  }
  refuses(() => Z.fastTravel(hero(), { anchorId: 'khong-co' }), /Chưa từng nghỉ/);
});

test('vùng gốc giữ luật cũ: rương và trạm sau Gác Cổng vẫn bị chặn như trước', () => {
  const base = S.EXPEDITION_REALMS_BY_ID[REALM];
  const p = hero({ clearedGatekeepers: [] });
  const first = Math.min(...GKS.map((id) => S.EXPEDITION_GATEKEEPERS_BY_ID[id].x));
  for (const c of base.chests) {
    const blocked = (c.requiresGatekeepers ?? (c.x > first ? GKS : [])).length > 0 || Boolean(c.requiresPuzzles?.length || c.requiresChampion);
    if (blocked) assert.throws(() => Z.requireChest(p, c.chestId)); else Z.requireChest(p, c.chestId);
  }
});

test('thua trận về trạm gần nhất kể cả trạm ở khu khác; khu không còn thì được đưa về', () => {
  const anchor = S.EXPEDITION_ZONES_BY_ID[DUNGEON].spec.restAnchors[0];
  const p = hero({ currentZoneId: WILDS, lastRestAnchorId: anchor.anchorId });
  Z.respawnAtAnchor(p);
  assert.equal(p.currentZoneId, DUNGEON);
  assert.deepEqual(p.pos, { x: anchor.x, y: anchor.y });
  const lost = hero({ currentZoneId: 'khu-da-bo', lastRestAnchorId: 'tram-da-bo' });
  Z.healZone(lost);
  assert.equal(lost.currentZoneId, undefined);
  assert.equal(lost.currentMapId, REALM);
  assert.ok(Number.isFinite(lost.pos.x));
  assert.equal(Z.areaOfProfile(hero({ currentZoneId: '02-everfrost-peaks-wilds' })).zoneId, undefined, 'khu của vùng khác thì bỏ qua');
});

test('đi hết bảy vùng: không có vòng khoá lẫn nhau, câu đố nào cũng mở được, Quán Quân nào cũng tới được', () => {
  for (const realm of S.EXPEDITION_REALMS) {
    const p = hero({ currentMapId: realm.mapId, unlockedMaps: [realm.mapId], clearedGatekeepers: [...realm.gatekeeperIds] });
    // khu nào tới được: lan theo cổng đã mở, giải hết câu đố, hạ Quán Quân, lặp tới khi không mở thêm
    const reached = new Set([realm.mapId]);
    for (let pass = 0; pass < 8; pass++) {
      for (const id of [...reached]) {
        for (const gate of S.areaPortals(id)) {
          if (S.blockedVi(p, gate)) continue;
          Object.assign(p, { currentMapId: realm.mapId });
          if (id === realm.mapId) delete p.currentZoneId; else p.currentZoneId = id;
          const went = Z.enterZone(p, { portalId: gate.portalId });
          assert.ok(went.messageVi);
          reached.add(p.currentZoneId ?? realm.mapId);
        }
        if (id === realm.mapId) continue;
        solveAll(p, id);
        const champion = S.EXPEDITION_CHAMPIONS.find((c) => c.zoneId === id);
        if (champion && !S.isChampionCleared(p, champion.championId) && !S.blockedVi(p, { requiresPuzzles: S.EXPEDITION_ZONES_BY_ID[id].champion?.requiresPuzzles })) {
          Z.assertBattleHere(p, 'wild', champion.packId);
          Z.onChampionWon(p, champion.packId);
        }
      }
    }
    for (const zone of S.EXPEDITION_ZONES.filter((z) => z.mapId === realm.mapId)) {
      assert.ok(reached.has(zone.zoneId), `không tới được ${zone.zoneId}`);
      for (const q of zone.puzzles) assert.ok(S.isPuzzleSolved(p, q.puzzleId), `không mở được ${q.puzzleId}`);
    }
    assert.equal(S.bossSealMissingVi(p, realm.mapId), null);
    delete p.currentZoneId;
    Z.assertBattleHere(p, 'boss', realm.bossAltar.bossId);
    for (const gate of [realm.mapId, ...reached].flatMap((id) => S.areaPortals(id))) assert.equal(S.blockedVi(p, gate), null, `cổng ${gate.portalId} không bao giờ mở`);
  }
});

test('cổng hai chiều khớp nhau: đi qua rồi quay lại đúng chỗ, và không cổng nào trỏ vào hư không', () => {
  const ids = [...S.EXPEDITION_REALMS.map((r) => r.mapId), ...S.EXPEDITION_ZONES.map((z) => z.zoneId)];
  for (const id of ids) for (const gate of S.areaPortals(id)) {
    const back = S.areaPortals(gate.to).find((q) => q.portalId === gate.toPortalId);
    assert.ok(back, `${gate.portalId} → ${gate.toPortalId} không có`);
    assert.equal(back.to, id);
    assert.equal(back.toPortalId, gate.portalId);
  }
});
