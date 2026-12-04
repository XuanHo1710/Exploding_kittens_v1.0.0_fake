/**
 * Mỗi loài quái và thú ra đòn theo cách của riêng nó, không chỉ khác màu.
 * Không bật game, không mở trình duyệt: gộp mã client bằng esbuild rồi chạy thẳng trong node.
 *
 * Cách đo: mọi đòn được diễn trên CÙNG một bộ nhịp (theo số nhịp của đòn), lấy mẫu mỗi 20 ms
 * toàn bộ tư thế (đi tới đâu, cao thấp, nghiêng, co giãn, xoay, mờ, lạng ngang) và ô hình trên sheet.
 * Hai loài trùng nhau khi cả chuỗi đó giống hệt nhau.
 * Đợt 014: thêm 14 loài mới và 14 biến thể. Biến thể dùng lại động tác của loài gốc (cùng bố cục sheet) nên được phép
 * gần giống loài gốc, nhưng phải có nết riêng: không được trùng hệt.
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
    "export { SPECIES } from './foe-choreo-species';",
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
const { F, S, SPECIES } = load();

const MONSTERS = 'verdant_slime briar_goblin highway_bandit frost_wisp yeti_brute sand_wyrm tomb_mummy venom_spider lantern_jelly drowned_corsair ember_imp lava_salamander cult_acolyte dusk_bat hollow_wraith prism_moth star_sentinel'.split(' ');
const ANIMALS = 'wild_boar red_fox rabbit chicken sheep snow_owl mountain_goat desert_camel reef_crab sea_turtle cow horse'.split(' ');
const NEW_SPECIES = 'thorn_beetle pollen_sprite frost_lynx glacier_golem dune_scorpion sand_djinn abyss_eel puffer_mine magma_slug ash_harpy shade_stalker bone_hound aurora_ray crystal_mantis'.split(' ');
const VARIANTS = 'golden_hare briar_chieftain frost_slime snow_boar sun_moth sand_bandit tide_slime deep_wisp ember_bat ash_spider void_slime phantom_fox crystal_spider storm_yeti'.split(' ');
const ALL = [...MONSTERS, ...ANIMALS, ...NEW_SPECIES, ...VARIANTS];
/** họ của một loài: biến thể thuộc họ loài gốc */
const family = (sp) => S.monsterSpeciesOf?.(sp) ?? sp;

/** Mọi đòn thật của một loài: 3 đòn thường (có và không có đòn đặc trưng), Tuyệt Kỹ, Tuyệt Kỹ cả đội, chiêu riêng. */
function movesOf(key) {
  const m = S.EXPEDITION_MONSTERS.find((x) => x.monsterId === key);
  const actor = { templateId: key, aiStyle: m?.style ?? m?.aiStyle ?? 'brute' };
  const out = new Map();
  const add = (mv) => { if (mv?.moveId && mv.hitBeatsMs?.length) out.set(mv.moveId, mv); };
  for (const sig of [undefined, { nameVi: 'x', hitBeatsMs: [400], powerMult: 1 }]) for (const mv of S.monsterAttackMoves({ ...actor, signatureMove: sig })) add(mv);
  add(S.monsterSpecialMove(actor));
  add(S.monsterAoeSpecialMove(actor));
  for (const mv of [].concat(S.MONSTER_EXTRA_MOVES?.[key] ?? [])) add(mv);
  return [...out.values()];
}

/** Cùng một bộ nhịp cho mọi loài, chỉ theo số nhịp. */
const BEATS = { 1: [900], 2: [600, 1100], 3: [420, 640, 1160], 4: [480, 680, 880, 1080] };
const beatsFor = (n) => BEATS[Math.min(4, n)] ?? BEATS[1];

/** Chuỗi tư thế + ô hình của một đòn, lấy mẫu mỗi 20 ms. */
function trace(moveId, n) {
  const c = F.enemyChoreoFor(moveId);
  assert.ok(c?.pose, `${moveId}: không có vũ đạo`);
  const beatT = beatsFor(n).map((b) => 50_000 + b);
  const rows = [];
  for (let now = beatT[0] - 900; now <= beatT.at(-1) + 500; now += 20) {
    const t = { now, rel: now - beatT[0], beatT, dir: -1, phase: 1, enraged: false };
    const p = c.pose(t), q = c.cell?.(t);
    rows.push([p.toward, p.lift, p.tilt, p.sx, p.sy, p.spin, p.alpha, p.side, p.scale, q ? q.row * 6 + q.frame : -1]);
  }
  return rows;
}
const key = (rows) => rows.map((r) => r.map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join(',')).join('|');
/** độ khác nhau trung bình của hai chuỗi (0 = y hệt) */
function distance(a, b) {
  let d = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    for (let k = 0; k < 9; k++) d += Math.abs((a[i][k] ?? 0) - (b[i][k] ?? 0));
    if (a[i][9] !== b[i][9]) d += 0.5;
  }
  return d / len;
}

const TRACES = new Map();
for (const sp of ALL) for (const mv of movesOf(sp)) TRACES.set(mv.moveId, { sp, kind: mv.moveId.slice(sp.length + 1).replace(/^m\d_/, ''), rows: trace(mv.moveId, mv.hitBeatsMs.length) });

test('đủ 57 loại, loại nào cũng có bộ động tác, vệt lấy đà và dấu chạm riêng', () => {
  assert.equal(ALL.length, 57);
  const pairs = new Set();
  for (const sp of ALL) {
    const s = SPECIES[sp];
    assert.ok(s, `${sp}: chưa có bộ động tác riêng`);
    assert.ok(Object.keys(s.acts).length >= 5, `${sp}: ít động tác quá`);
    for (const plan of Object.values(s.plan)) for (const a of plan.split(/[ |]/)) assert.ok(s.acts[a], `${sp}: kế hoạch gọi động tác lạ "${a}"`);
    const pair = `${s.trail[0]}|${s.mark[0]}`;
    assert.ok(!pairs.has(pair), `${sp}: trùng cặp vệt + dấu chạm với loài khác`);
    pairs.add(pair);
  }
});

test('mọi đòn thật của 57 loại đều có vũ đạo riêng (không rơi về vũ đạo chung)', () => {
  const missing = [];
  for (const sp of ALL) {
    const s = SPECIES[sp];
    for (const mv of movesOf(sp)) {
      const c = F.enemyChoreoFor(mv.moveId);
      if (!c) missing.push(mv.moveId);
    }
    assert.ok(s);
  }
  assert.deepEqual(missing, []);
  assert.ok(TRACES.size >= 57 * 5, `chỉ có ${TRACES.size} đòn`);
});

test('không có hai loài nào trùng nhau toàn bộ chuỗi tư thế và đường đi', () => {
  const seen = new Map();
  const clash = [];
  for (const [id, t] of TRACES) {
    const k = key(t.rows);
    const other = seen.get(k);
    if (other && TRACES.get(other).sp !== t.sp) clash.push(`${other} = ${id}`);
    else seen.set(k, id);
  }
  assert.deepEqual(clash, []);
});

test('cùng kiểu đòn, hai loài khác họ vẫn khác nhau rõ (không chỉ lệch vài phần trăm)', () => {
  let worst = [Infinity, ''];
  for (const [ia, a] of TRACES) for (const [ib, b] of TRACES) {
    if (ia >= ib || family(a.sp) === family(b.sp) || a.kind !== b.kind || a.rows.length !== b.rows.length) continue;
    const d = distance(a.rows, b.rows);
    if (d < worst[0]) worst = [d, `${ia} ~ ${ib}`];
  }
  console.log(`# cặp gần nhau nhất: ${worst[1]} (độ khác ${worst[0].toFixed(3)})`);
  assert.ok(worst[0] > 0.15, `hai đòn giống nhau quá: ${worst[1]} (${worst[0].toFixed(3)})`);
});

test('cú chạm rơi đúng nhịp thật: đòn đánh gần áp sát mục tiêu ngay tại nhịp', () => {
  const far = [];
  for (const sp of ALL) for (const mv of movesOf(sp)) {
    if (mv.targetScope !== 'single' || !/_m\d_(jab|combo|pierce|syncopate)$/.test(mv.moveId)) continue;
    const c = F.enemyChoreoFor(mv.moveId);
    const beatT = mv.hitBeatsMs.map((b) => 90_000 + b);
    const close = beatT.filter((bt) => c.pose({ now: bt + 1, rel: bt - beatT[0], beatT, dir: -1, phase: 1, enraged: false }).toward >= 0.75).length;
    if (close === 0) far.push(mv.moveId);
  }
  assert.deepEqual(far, []);
});

test('biến thể có nết riêng: đòn giữ của loài gốc vẫn khác loài gốc, khác cả biến thể cùng gốc', () => {
  const same = [];
  for (const [ia, a] of TRACES) for (const [ib, b] of TRACES) {
    if (ia >= ib || a.sp === b.sp || family(a.sp) !== family(b.sp) || a.kind !== b.kind || a.rows.length !== b.rows.length) continue;
    if (distance(a.rows, b.rows) < 0.01) same.push(`${ia} ~ ${ib}`);
  }
  assert.deepEqual(same, []);
});
