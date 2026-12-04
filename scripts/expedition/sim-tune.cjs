#!/usr/bin/env node
/**
 * Dò hệ số cho tuning.ts bằng chia đôi. Chỉ in ra gợi ý, không tự sửa file.
 *
 *   node scripts/expedition/sim-tune.cjs --what boss|gate|champion|wild [--runs 200] [--seed 7] [--jobs 3] [--dist thư_mục]
 *        [--spd 2] [--target 0.66] [--only id,id] [--base file.json]
 *
 * champion: như gate, gộp các đơn vị cùng trận (--what champion --hit 0.16). boss: giữ spd, chỉnh hp để trận "quen, đúng cấp" dài đúng số lượt mong muốn, rồi chỉnh atk để tỉ lệ thắng chạm đích.
 * gate: giống boss, đích thắng cao hơn. wild: chỉnh atk theo từng loài quái để đội còn khoảng --left máu sau trận.
 */
const L = require('./sim-lib.cjs');
const B = require('./sim-balance.cjs');

async function main() {
  const dist = require('node:path').resolve(String(L.arg('dist', L.defaultDist())));
  const S = L.loadShared(dist);
  const runs = Number(L.arg('runs', 200));
  const seed = Number(L.arg('seed', 7));
  const nJobs = Math.min(4, Number(L.arg('jobs', 3)));
  const what = L.arg('what', 'boss');
  const only = String(L.arg('only', '')).split(',').filter(Boolean);
  const basePath = L.arg('base', '');
  const base = basePath ? JSON.parse(require('node:fs').readFileSync(basePath, 'utf8')) : { hero: { ...S.HERO_TUNING }, enemy: { ...S.ENEMY_TUNING } };
  const targetArg = L.arg('target');
  // hai Trùm đầu nhẹ tay hơn cho người mới
  const targetOf = (realm) => (targetArg !== undefined ? Number(targetArg) : what === 'gate' ? 0.85 : 0.67);
  // hai Trùm đầu: người mới là người chơi chính nên dò theo người mới
  const tierOf = (realm) => (what === 'boss' && realm <= 2 ? 'moi' : 'quen');
  const moiTarget = Number(L.arg('moi', 0.3));
  const maxAtk = Number(L.arg('maxAtk', 9));
  // --hit 0.17: chỉnh atk để một nhịp trúng lấy trung bình 17% máu tối đa, thay vì chỉnh theo tỉ lệ thắng
  const hitTarget = Number(L.arg('hit', 0));
  const combat = L.arg('combat') ? JSON.parse(String(L.arg('combat'))) : undefined;

  // Quán Quân: gộp các đơn vị cùng trận, dùng chung một bộ hệ số
  const groupUnits = {};
  for (const c of S.EXPEDITION_CHAMPIONS ?? []) groupUnits[c.units[0].unitId] = c.units.map((u) => u.unitId);
  const list = what === 'champion'
    ? S.EXPEDITION_CHAMPIONS.map((c) => ({ id: c.units[0].unitId, kind: 'wild', targetId: c.packId, mapId: c.mapId, realm: Number(c.mapId.slice(0, 2)), level: Math.max(1, L.INVEST[Number(c.mapId.slice(0, 2))].level - 1) }))
    : what === 'boss'
    ? S.EXPEDITION_BOSSES.map((b) => ({ id: b.bossId, kind: 'boss', targetId: b.bossId, mapId: b.mapId, realm: Number(b.mapId.slice(0, 2)) }))
    : S.EXPEDITION_GATEKEEPERS.map((g) => {
      const realm = Number(g.mapId.slice(0, 2));
      const idx = Number(g.gkId.slice(-1));
      return { id: g.archetype, kind: 'gatekeeper', targetId: g.gkId, mapId: g.mapId, realm, level: Math.max(1, L.INVEST[realm].level - (4 - idx)), idx };
    });
  // một archetype có thể canh nhiều vùng: gộp lại, đo trung bình
  const groups = new Map();
  for (const x of list) if (!only.length || only.includes(x.id)) groups.set(x.id, [...(groups.get(x.id) ?? []), x]);

  const state = {};
  for (const [id, xs] of groups) {
    const t = base.enemy[id] ?? {};
    const realm = L.mean(xs.map((x) => x.realm));
    state[id] = {
      xs,
      spd: t.spd ?? Number(L.arg('spd', what === 'boss' ? 2 : 1.6)),
      hp: t.hp ?? 1,
      atk: t.atk ?? 4,
      brk: t.maxBreak ?? Number(L.arg('break', what === 'boss' ? 1.8 : 1.4)),
      lo: 0.5,
      hi: maxAtk,
      turns: Number(L.arg('turns', 0)) || (what === 'boss' ? 24 + realm * 0.6 : what === 'champion' ? 17 + realm * 0.5 : 12 + realm),
    };
  }
  const cfgOf = (id, x, tier, s) => ({
    key: { id, tier }, cfg: {
      ...x, invest: 'dung', tier, seed, policy: 'auto', runs, combat, difficulty: L.arg('difficulty'),
      party: x.kind === 'gatekeeper' && x.realm === 1 && x.idx === 1 ? B.standardTeam().slice(0, 3) : B.standardTeam(),
      tuning: { hero: base.hero, enemy: { ...base.enemy, ...Object.fromEntries((groupUnits[id] ?? [id]).map((u) => [u, { ...(base.enemy[u] ?? {}), hp: s.hp, spd: s.spd, atk: s.atk, maxBreak: s.brk }])) } },
    },
  });
  const measure = async (tiers) => {
    const jobs = [];
    for (const id of Object.keys(state)) for (const x of state[id].xs) for (const t of tiers) jobs.push(cfgOf(id, x, t, state[id]));
    const rs = await B.runJobs(jobs, dist, nJobs);
    const out = {};
    jobs.forEach((j, i) => { (out[j.key.id] ??= {})[j.key.tier] = [...(out[j.key.id][j.key.tier] ?? []), rs[i]]; });
    return out;
  };
  const avg = (rs, f) => L.mean(rs.map(f));
  for (let round = 0; round < 12; round++) {
    const out = await measure(what === 'boss' ? ['moi', 'quen'] : ['quen']);
    for (const [id, s] of Object.entries(state)) {
      const tier = tierOf(s.xs[0].realm);
      const target = tier === 'moi' ? moiTarget : targetOf(s.xs[0].realm);
      const win = avg(out[id][tier], (r) => r.win);
      const turns = avg(out[id].quen, (r) => r.heroTurns + r.enemyTurns);
      if (hitTarget) {
        const hit = avg(out[id].quen, (r) => (what === 'boss' ? r.beat.avg : r.hitRatio));
        s.hp = Math.min(3, Math.max(0.4, s.hp * Math.min(1.4, Math.max(0.7, s.turns / turns)) ** 0.7));
        s.atk = Math.min(maxAtk, Math.max(0.4, s.atk * Math.min(1.4, Math.max(0.7, hitTarget / Math.max(0.02, hit))) ** 0.7));
        continue;
      }
      if (round < 4) { // đầu tiên chỉnh hp theo độ dài
        s.hp = Math.min(3, Math.max(0.4, s.hp * Math.min(1.6, Math.max(0.6, s.turns / turns))));
        if (win > target + 0.1) s.atk = Math.min(maxAtk, s.atk * 1.2); else if (win < target - 0.1) s.atk = Math.max(0.5, s.atk / 1.2);
        s.lo = s.atk / 1.6; s.hi = Math.min(maxAtk, s.atk * 1.6);
      } else {
        if (win > target) s.lo = s.atk; else s.hi = s.atk;
        s.atk = (s.lo + s.hi) / 2;
      }
    }
  }
  for (const s of Object.values(state)) { s.hp = Math.round(s.hp * 20) / 20; s.atk = Math.round(s.atk * 20) / 20; }
  const fin = await measure(['moi', 'quen', 'gioi']);
  for (const [id, s] of Object.entries(state)) {
    const row = ['moi', 'quen', 'gioi'].map((t) => `${t} ${(avg(fin[id][t], (r) => r.win) * 100).toFixed(0)}% [${avg(fin[id][t], (r) => r.heroTurns + r.enemyTurns).toFixed(0)}, địch ${avg(fin[id][t], (r) => r.enemyTurns).toFixed(1)}] đòn ${(avg(fin[id][t], (r) => r.hitRatio) * 100).toFixed(0)}% p95 ${((avg(fin[id][t], (r) => r.beat.p95)) * 100).toFixed(0)}% địch:ta ${avg(fin[id][t], (r) => r.turnShare).toFixed(2)}`);
    console.log(`  ${id}: { hp: ${s.hp}, atk: ${s.atk}, spd: ${s.spd}, maxBreak: ${s.brk} },`.padEnd(78), '//', row.join(' | '));
  }
}
if (require.main === module) main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
