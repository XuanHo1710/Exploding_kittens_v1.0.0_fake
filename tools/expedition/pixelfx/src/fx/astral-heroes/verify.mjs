/**
 * Kiểm vũ đạo và hiệu ứng của 13 Anh Hùng (không cần trình duyệt):  node tools/expedition/pixelfx/src/fx/astral-heroes/verify.mjs
 * Mọi chiêu có vũ đạo và hiệu ứng, mọi hiệu ứng có thật trong index, mọi hàng/khung hợp lệ, mốc va chạm khớp nguồn, Loạn Đả đủ 13 người.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../../../../..');
const OUT = join(ROOT, 'server/tmp/agent2/verify');
mkdirSync(OUT, { recursive: true });
const bundle = async (name, body) => {
  writeFileSync(join(OUT, name + '.ts'), body);
  execFileSync(join(ROOT, 'client/node_modules/.bin/esbuild'), [join(OUT, name + '.ts'), '--bundle', '--format=esm', '--platform=node', `--outfile=${join(OUT, name + '.mjs')}`, '--log-level=error'], { stdio: 'inherit' });
  return import(pathToFileURL(join(OUT, name + '.mjs')).href);
};
const C = "../../../../client/src/expedition/", S = "../../../../shared/src/expedition/";
const choreoSrc = `export * from '${C}hero-choreo';\nexport { FX_HIT, BASE_HIT, HERO_SIDE, baseMark } from '${C}hero-choreo-cues';\nexport { POSE_TRACKS, skillCell } from '${C}hero-choreo-cells';\n`;
const H = await bundle('choreo', choreoSrc);
globalThis.window = { matchMedia: () => ({ matches: true, addEventListener() {} }) };
const CALM = await bundle('calm', choreoSrc + '// giảm chuyển động\n');
delete globalThis.window;
const D = await bundle('data', `export { EXPEDITION_HEROES, EXPEDITION_SKILLS_BY_ID } from '${S}heroes';\nexport { HERO_COMMANDS } from '${S}hero-kits-commands';\n`);
let resolveSkillFor;
try { ({ resolveSkillFor } = await bundle('engine', `export { resolveSkillFor } from '${S}battle-engine';\n`)); } catch { console.log('bộ máy trận chưa biên dịch được: dùng nhịp gốc'); }

const fails = [], notes = [];
let checks = 0;
const ok = (cond, text) => { checks++; if (!cond) fails.push(text); };
const index = JSON.parse(readFileSync(join(ROOT, 'database-astral-expedition/vfx/pixelfx/index.json'), 'utf8')).fx;
const TINTS = new Set(['verdant', 'frost', 'solar', 'tide', 'pyre', 'astral']);
const known = (full) => {
  const [id, tint] = full.split('@');
  return Boolean(index[id]) && existsSync(join(ROOT, 'database-astral-expedition/vfx/pixelfx', id + '.png')) && (!tint || TINTS.has(tint)) && (id.startsWith('astral-heroes/') || H.BASE_HIT[id] !== undefined);
};
const markOf = (full) => (full.startsWith('astral-heroes/') ? H.FX_HIT[full.split('/')[1]] : H.baseMark(full));
const validCell = (c) => c && c.sheet === 'battle2' && Number.isInteger(c.row) && c.row >= 0 && c.row <= 15 && Number.isInteger(c.frame) && c.frame >= 0 && c.frame <= 5;
const key = (c) => `${c.row}:${c.frame}`;

// mốc va chạm khớp nguồn
const names = readdirSync(HERE).filter((f) => f.endsWith('.js') && !f.startsWith('_')).map((f) => f.slice(0, -3));
for (const n of names) {
  const { meta } = await import(pathToFileURL(join(HERE, n + '.js')).href);
  ok(H.FX_HIT[n] !== undefined, `${n}: thiếu mốc trong FX_HIT`);
  ok(Math.abs((H.FX_HIT[n] ?? 0) - meta.hit * 1000) < 1, `${n}: FX_HIT ${H.FX_HIT[n]} khác meta.hit ${meta.hit * 1000}`);
  ok(known('astral-heroes/' + n), `${n}: chưa nướng`);
}
for (const n of Object.keys(H.FX_HIT)) ok(names.includes(n), `FX_HIT có ${n} nhưng không có file`);

const LEAD = { basic: 240, active: 520, ultimate: 820 };
const owner = {}, sides = new Set();
let shapes = 0;
const heroes = Array.isArray(D.EXPEDITION_HEROES) ? D.EXPEDITION_HEROES : Object.values(D.EXPEDITION_HEROES);
const sigs = new Map(), tried = new Set();
for (const hero of heroes) {
  ok(H.heroFxIds(hero.heroId).length >= 5 && H.heroFxIds(hero.heroId).every(known), `${hero.heroId}: danh sách nạp trước sai`);
  const used = new Set();
  const extra = Object.keys(D.EXPEDITION_SKILLS_BY_ID).filter((id) => id.startsWith(hero.heroId + '_') && !hero.skillIds.includes(id));
  for (const sid of [...hero.skillIds, ...extra]) {
    tried.add(sid);
    const skill = D.EXPEDITION_SKILLS_BY_ID[sid];
    const list = [];
    if (!resolveSkillFor) { const b = skill.hits.filter((h) => h.powerMult > 0).map((h) => h.timedHitOffsetMs); if (b.length) list.push(b); }
    else for (const tide of ['flood', 'ebb']) for (const extraHit of [0, 0.2]) {
      const rs = resolveSkillFor({ templateId: hero.heroId, side: 'party', kit: { tide }, skillMods: extraHit ? { [sid]: { extraHit } } : undefined, unlockedSkillIds: hero.skillIds }, skill, undefined);
      const b = rs.hits.filter((h) => h.powerMult > 0).map((h) => h.timedHitOffsetMs);
      if (['single_enemy', 'all_enemies'].includes(rs.skill.targetScope) && b.length && !list.some((o) => o.join() === b.join())) list.push(b);
    }
    if (!list.length) {
      const cues = H.heroSupportCues(hero.heroId, sid);
      ok(cues.length > 0 && cues.every((c) => known(c.fx)), `${sid}: hỗ trợ thiếu hiệu ứng`);
      ok(CALM.heroSupportCues(hero.heroId, sid).length === 1, `${sid}: hỗ trợ khi giảm chuyển động phải gọn`);
      cues.forEach((c) => c.fx.startsWith('astral-heroes/') && used.add(c.fx));
      continue;
    }
    const ch = H.HERO_CHOREO[sid];
    ok(ch?.cues && ch.cell && ch.recoil && ch.hitStopMs, `${sid}: thiếu vũ đạo mới`);
    if (!ch) continue;
    for (const b of [...list, [320], [240, 360], [200, 340, 480, 620, 760, 900, 1040]]) {
      shapes++;
      const real = list.includes(b);
      const at = `${sid} [${b}]`;
      const cells = [], hits = [];
      const T = 10000, bt = b.map((x) => T + x);
      for (let t = -1000; t <= b[b.length - 1] + 620; t += 16) {
        const c = ch.cell(T + t, bt);
        if (c) { ok(validCell(c), `${at}: khung sai ${JSON.stringify(c)}`); if (cells[cells.length - 1] !== key(c)) cells.push(key(c)); }
      }
      for (const t of bt) { const c = ch.cell(t + 30, bt); ok(validCell(c), `${at}: nhịp không có tư thế`); if (c) hits.push(key(c)); }
      ok(ch.cell(bt[0] - 2000, bt) === undefined && ch.cell(bt[bt.length - 1] + 600, bt) === undefined, `${at}: không về tư thế chờ`);
      ok(new Set(cells).size >= 4, `${at}: chỉ ${new Set(cells).size} tư thế`);
      for (let i = 1; i < hits.length; i++) if (real) ok(hits[i] !== hits[i - 1], `${at}: nhịp ${i} và ${i + 1} cùng dáng ${hits[i]}`);
      ok(H.heroChoreoCell(sid, T + b[0] + 30, T, b)?.row === ch.cell(bt[0] + 30, bt)?.row, `${at}: heroChoreoCell lệch`);
      if (real) sigs.set(sid, cells.join(' '));
      // hiệu ứng
      const cues = ch.cues(b);
      ok(cues.length >= 1, `${at}: không có hiệu ứng`);
      let lastHit = -Infinity;
      for (const c of cues) {
        ok(known(c.fx), `${at}: ${c.fx} không có trong index`);
        ok(Number.isFinite(c.delayMs) && Number.isFinite(c.scale ?? 1) && (c.rate ?? 1) > 0, `${at}: số lạ ở ${c.fx}`);
        ok(['target', 'targets', 'ground_center', 'actor', 'ground_target'].includes(c.at), `${at}: điểm neo lạ`);
        if (c.fx.startsWith('astral-heroes/')) used.add(c.fx); else { sides.add(c.fx); ok(c.priority === 0, `${at}: lớp phụ ${c.fx} phải ưu tiên 0`); }
        const hit = c.delayMs + markOf(c.fx) / (c.rate ?? 1);
        lastHit = Math.max(lastHit, hit);
        if (real && c.delayMs < -LEAD[skill.slotKind === 'basic' ? 'basic' : skill.slotKind === 'ultimate' ? 'ultimate' : 'active']) notes.push(`${at}: ${c.fx} bắt đầu ${c.delayMs} ms, mất đoạn đầu`);
      }
      ok(lastHit <= b[b.length - 1] + 260, `${at}: va chạm trễ ${Math.round(lastHit - b[b.length - 1])} ms`);
      // 4 địch cùng lúc: tổng số tấm hình không được chạm trần 48 của trình phát
      ok(cues.reduce((n, c) => n + (c.at === 'targets' ? 4 : 1), 0) <= 40 || !real, `${at}: quá nhiều hiệu ứng cùng lúc`);
      const calm = CALM.HERO_CHOREO[sid].cues(b);
      ok(calm.length >= 1 && calm.length <= 2, `${at}: giảm chuyển động có ${calm.length} hiệu ứng`);
      for (let i = 0; i < b.length; i++) {
        ok(ch.recoil(i, b.length) >= 0 && ch.recoil(i, b.length) <= 1.2, `${at}: giật lùi lạ`);
        ok(ch.hitStopMs(i, b.length) >= 20 && ch.hitStopMs(i, b.length) <= 150, `${at}: khựng hình lạ`);
      }
    }
  }
  ok(used.size >= 4, `${hero.heroId}: chỉ dùng ${used.size} hiệu ứng`);
  for (const f of used) { ok(!owner[f] || owner[f] === hero.heroId, `${f} dùng chung cho ${owner[f]} và ${hero.heroId}`); owner[f] = hero.heroId; }
  // Loạn Đả
  const A = H.HERO_ASSAULT[hero.heroId];
  ok(A && A.light.length === 3 && A.heavy && A.finisher, `${hero.heroId}: thiếu Loạn Đả`);
  if (!A) continue;
  const cycle = A.light.reduce((s, m) => s + m.ms, 0), n = A.light.reduce((s, m) => s + m.hitAt.length, 0);
  ok((n / cycle) * 1000 >= 3 && (n / cycle) * 1000 <= 5.6, `${hero.heroId}: ${((n / cycle) * 1000).toFixed(1)} nhát/giây`);
  for (const [tag, m] of [['nhẹ 1', A.light[0]], ['nhẹ 2', A.light[1]], ['nhẹ 3', A.light[2]], ['nặng', A.heavy], ['kết', A.finisher]]) {
    const at = `${hero.heroId} Loạn Đả ${tag}`;
    ok(m.hitAt.every((t, i) => t > 0 && t < m.ms * 0.9 && (i === 0 || t > m.hitAt[i - 1])), `${at}: mốc chạm lạ`);
    const set = new Set();
    for (let k = 0; k <= 1.0001; k += 0.02) {
      const c = m.cell(k), f = m.frame(k);
      ok(validCell(c), `${at}: khung sai`); set.add(key(c));
      ok(f.row >= 0 && f.row <= 5 && f.frame >= 0 && f.frame <= 5, `${at}: khung cũ sai`);
      for (const dir of [1, -1]) { const q = m.pose(k, dir); ok(Object.values(q).every(Number.isFinite) && q.sx > 0.3 && q.sy > 0.3 && q.lift < 3.5 && Math.abs(q.push) < 1.6, `${at}: dáng lạ ở ${k}`); }
    }
    ok(set.size >= 4, `${at}: chỉ ${set.size} tư thế`);
    const end = m.pose(1, 1); ok(Math.abs(end.push) < 1e-6 && end.lift === 0 && Math.abs(end.tilt) < 1e-6, `${at}: không về đứng`);
    m.hitAt.forEach((_, i) => { const l = m.hit(i); ok(l.length >= 1 && l.every((c) => known(c.fx) && c.fx.includes('/') && Number.isFinite(c.delayMs)), `${at}: hiệu ứng nhát ${i}`); });
    m.swing().forEach((c) => ok(known(c.fx), `${at}: ${c.fx}`));
  }
}
const seen = new Map();
for (const [sid, sig] of sigs) { ok(!seen.has(sig), `${sid} trùng y hệt dáng với ${seen.get(sig)}`); seen.set(sig, sid); }
for (const id of Object.keys(H.HERO_CHOREO)) ok(tried.has(id), `${id}: có vũ đạo nhưng chưa được kiểm`);
ok(H.choreoWithoutCues().length === 0, `chiêu chưa có hiệu ứng: ${H.choreoWithoutCues()}`);

for (const s of Object.values(H.HERO_SIDE)) for (const f of Object.values(s)) if (typeof f === 'string') { ok(known(f), `lớp phụ ${f} không có`); sides.add(f); }
for (const n of notes) console.log('lưu ý:', n);
for (const f of [...new Set(fails)].slice(0, 60)) console.log('SAI:', f);
console.log(`${heroes.length} Anh Hùng, ${sigs.size} chiêu, ${shapes} kiểu nhịp, ${names.length} hiệu ứng riêng, ${new Set([...sides].map((f) => f.split('@')[0])).size} hiệu ứng gốc làm lớp phụ: ${checks - fails.length}/${checks} phép kiểm đạt`);
process.exit(fails.length ? 1 : 0);
