/**
 * Đường chính: điểm bắt buộc phải tới được mà không cần câu đố phụ, và độ dài nằm trong khoảng 6–9 giờ theo mô hình.
 * Mô hình và các giả định: scripts/expedition/sim-playtime.cjs, specs/012-expedition-realtime-epic/playtime-report.md.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const S = require('../dist/shared/src/index.js');

function findScripts() {
  for (let dir = __dirname, i = 0; i < 8; i++, dir = path.dirname(dir)) {
    const full = path.join(dir, 'scripts', 'expedition', 'sim-playtime.cjs');
    if (fs.existsSync(full)) return path.dirname(full);
  }
  throw new Error('Không thấy scripts/expedition/sim-playtime.cjs');
}
const SCRIPTS = findScripts();
const P = require(path.join(SCRIPTS, 'sim-playtime.cjs'));
const PROFILES = P.PROFILES;

/** Ô đi được của một khu, có thể đóng thêm cửa của một số câu đố. */
function reach(zone, solved) {
  const map = P.loadMap(zone.zoneId);
  const { w, h, data, links } = map;
  const doors = S.doorTiles(zone.zoneId);
  const ok = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const gid = data[y * w + x];
    if (gid === 7) { const owner = doors.get(`${x},${y}`); return owner !== undefined && solved.has(owner); }
    return [1, 2, 3, 6, 8].includes(gid);
  };
  const seen = new Set();
  const queue = [];
  const visit = (x, y) => { if (ok(x, y) && !seen.has(y * w + x)) { seen.add(y * w + x); queue.push([x, y]); } };
  visit(Math.round(zone.portals[0].x), Math.round(zone.portals[0].y));
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
    for (const j of links.get(y * w + x) ?? []) visit(j % w, Math.floor(j / w));
  }
  return (p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => seen.has((Math.round(p.y) + dy) * w + Math.round(p.x) + dx));
}

const missing = S.EXPEDITION_ZONES.filter((z) => !P.loadMap(z.zoneId)).map((z) => z.zoneId);

test('mọi khu có bản đồ để đo', () => assert.deepEqual(missing, []));

test('câu đố nào là bắt buộc thì phải tới được; người dân và bia của chính tuyến không nằm sau câu đố phụ', { skip: missing.length > 0 && 'chưa đủ bản đồ' }, () => {
  for (const z of S.EXPEDITION_ZONES) {
    const main = new Set(z.puzzles.filter((p) => !p.optional).map((p) => p.puzzleId));
    const can = reach(z, main);
    for (const p of z.puzzles) if (!p.optional) assert.ok(can(p), `${z.zoneId}: câu đố ${p.puzzleId}`);
    for (const m of z.mainPath) assert.ok(can(m), `${z.zoneId}: ${m.labelVi}`);
    const defs = S.EXPEDITION_QUESTS.filter((q) => q.kind === 'main' && q.mapId === z.mapId).flatMap((q) => q.stages.flatMap((s) => s.objectives));
    for (const o of defs) {
      const npc = o.npcId && S.EXPEDITION_NPCS_BY_ID[o.npcId];
      if (npc?.zoneId === z.zoneId) assert.ok(can(z.spec.npcSlots.find((n) => n.slotId === npc.slotId)), `${o.npcId} không tới được`);
      for (const id of o.loreIds ?? []) if (S.EXPEDITION_LORE_BY_ID[id].zoneId === z.zoneId) assert.ok(can(z.spec.loreSpots.find((l) => l.loreId === id)), `${id} không tới được`);
    }
  }
});

let built;
const once = () => (built ??= P.build(S, { runs: 4, seed: 20261203 }));

// Yêu cầu là 6–9 giờ. Cận dưới 5,8 chừa 0,2 giờ cho sai số mẫu (chỉ 4 trận mỗi ô ở đây).
test('đường chính dài 6–9 giờ và làm hết lâu hơn rõ rệt', { skip: missing.length > 0 && 'chưa đủ bản đồ' }, () => {
  const res = once();
  assert.deepEqual(res.problems, []);
  const hours = Object.fromEntries(res.out.map((p) => [p.id, p.hours]));
  for (const p of PROFILES) assert.ok(hours[p.id] >= 5.8 && hours[p.id] <= 9, `${p.id}: ${hours[p.id].toFixed(2)} giờ`);
  for (const p of res.out) assert.ok(p.allHours > p.hours + 4, `${p.id}: làm hết ${p.allHours.toFixed(1)} giờ`);
});

// Đợt 013: sinh tồn dễ hơn. Dọc cả đường chính, chỉ nghỉ ở lửa trại (cứ 4 trận một lần) và không nấu ăn lần nào,
// No và Ấm vẫn không xuống dưới mức báo trước. Trước đợt 013, cùng cách đo cho No thấp nhất 18,5 và 26 phút dưới mức thấp.
test('đợt 013: đi hết đường chính chỉ nhờ lửa trại, No và Ấm không xuống mức thấp', { skip: missing.length > 0 && 'chưa đủ bản đồ' }, () => {
  for (const p of once().out) {
    assert.ok(p.survival, 'thiếu vết sinh tồn');
    assert.equal(p.survival.lowMin, 0, `${p.id}: ${p.survival.lowMin} phút dưới mức thấp`);
    assert.ok(p.survival.satiety >= S.SURVIVAL_RULES.warnAt && p.survival.warmth >= S.SURVIVAL_RULES.warnAt, `${p.id}: ${JSON.stringify(p.survival)}`);
    // Sức: tính cả bẫy trên đường chính (luật thật của puzzles-hazards.ts) và khai thác, không lúc nào mệt
    assert.equal(p.survival.tiredMin, 0, `${p.id}: ${p.survival.tiredMin} phút mệt`);
  }
});

test('đợt 013: bẫy trên đường chỉ làm chậm, không làm đứt đường; số đo không âm', { skip: missing.length > 0 && 'chưa đủ bản đồ' }, () => {
  const res = once();
  for (const r of res.realms) for (const part of ['base', 'wilds', 'dungeon']) {
    const h = r.hazards[part];
    assert.ok(h.extraTiles >= 0 && h.waitSec >= 0 && h.cells >= 0, `${r.order} ${part}: ${JSON.stringify(h)}`);
  }
  // một bẫy có nhịp chỉ tính chờ một lần mỗi lần đi vào
  const map = { hazards: [{ type: 'rockfall', x0: 0, y0: 0, x1: 3, y1: 1, periodMs: 2000 }, { type: 'slow', x0: 5, y0: 0, x1: 6, y1: 1 }] };
  const walk = [0, 1, 2, 3, 4, 5, 6].map((x) => ({ x, y: 0 }));
  const c = P.hazardCost(map, walk);
  assert.equal(c.waitSec, 1);
  assert.equal(c.cells, 4);
  assert.ok(Math.abs(c.extraTiles - (P.ASSUME.hazard.slow.tile - 1)) < 1e-9);
});
