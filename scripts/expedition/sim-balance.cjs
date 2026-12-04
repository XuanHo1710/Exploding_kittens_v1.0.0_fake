#!/usr/bin/env node
/**
 * Đo cân bằng trận đấu của Astral Expedition bằng chính engine của game.
 *
 *   scripts/expedition/check.sh agent10                      # biên dịch vào server/tmp/agent10/dist
 *   node scripts/expedition/sim-balance.cjs [--runs 200] [--seed 7] [--only A,B,C,D,E,F,G] [--difficulty story|standard|hard] [--policy auto|greedy|random]
 *                                           [--jobs 4] [--json file] [--dist thư_mục]
 *
 * A Trùm × tay nghề × đầu tư   B 13 Anh Hùng × 7 Trùm (thay vào đội chuẩn)   C mọi cặp Anh Hùng
 * D đội R và đội SSR/SSS        E 20 Gác Cổng                                   F quái thường từng vùng
 * G ba mức độ khó × tay nghề (không theo --difficulty): thắng, độ nặng của đòn, ngã vì một nhịp, lượt địch : lượt ta
 *
 * Mô hình người chơi ở sim-lib.cjs. Đây là người chơi giả: kết quả dùng để so sánh tương đối, không thay người thật.
 */
const fs = require('node:fs');
const path = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const L = require('./sim-lib.cjs');

/** Đội chuẩn: mỗi vai một người. Anh Hùng khác thay đúng người cùng vai. */
const STANDARD = { Striker: 'gustave_blade', Luminary: 'celine_prism', Vanguard: 'bastian_aegis', Breaker: 'corvus_night' };
const standardTeam = () => Object.values(STANDARD);
function swapTeam(S, heroId) {
  const role = S.EXPEDITION_HEROES_BY_ID[heroId].role;
  return standardTeam().map((id) => (id === STANDARD[role] ? heroId : id));
}

function buildJobs(S, opt) {
  const jobs = [];
  const heroIds = S.EXPEDITION_HEROES.map((h) => h.heroId);
  const bosses = S.EXPEDITION_BOSSES.map((b) => ({ kind: 'boss', targetId: b.bossId, mapId: b.mapId, realm: Number(b.mapId.slice(0, 2)) }));
  const push = (group, key, cfg) => jobs.push({ group, key, cfg: { seed: opt.seed, policy: opt.policy, difficulty: opt.difficulty, ...cfg } });
  if (opt.only.includes('A')) for (const b of bosses) for (const invest of ['thieu', 'dung', 'du']) for (const tier of ['moi', 'quen', 'gioi'])
    push('A', { boss: b.targetId, invest, tier }, { ...b, invest, tier, party: standardTeam(), runs: opt.runs });
  if (opt.only.includes('B')) for (const b of bosses) for (const h of heroIds)
    push('B', { boss: b.targetId, hero: h }, { ...b, invest: 'dung', tier: 'quen', party: swapTeam(S, h), runs: opt.runs });
  if (opt.only.includes('C')) {
    const r = Math.max(6, Math.round(opt.runs / 10));
    for (let i = 0; i < heroIds.length; i++) for (let j = i + 1; j < heroIds.length; j++) for (const b of bosses) for (let k = 0; k < 2; k++) {
      // hai người còn lại bốc theo hạt giống cố định
      const rest = heroIds.filter((h) => h !== heroIds[i] && h !== heroIds[j]);
      const rng = L.mulberry(L.hashStr(`${opt.seed}|${k}|${heroIds[i]}|${heroIds[j]}`));
      const f = [];
      while (f.length < 2) { const x = rest.splice(Math.floor(rng() * rest.length), 1)[0]; f.push(x); }
      push('C', { pair: [heroIds[i], heroIds[j]], boss: b.targetId }, { ...b, invest: 'dung', tier: 'quen', party: [heroIds[i], heroIds[j], ...f], runs: r });
    }
  }
  if (opt.only.includes('D')) for (const b of bosses) for (const tier of ['quen']) for (const [name, party] of [
    ['R (Park Kai Nerio + Miran)', ['bastian_aegis', 'kestrel_dune', 'nereus_tide', 'gustave_blade']],
    ['SSR/SSS (Soren Jung Luma + Miran)', ['seraph_glacier', 'jung_afterglow', 'lumina_chrono', 'gustave_blade']],
    ['SSR (Soren Aurelia Luma + Miran)', ['seraph_glacier', 'aurelia_eclipse', 'lumina_chrono', 'gustave_blade']],
    ['R 3 người', ['bastian_aegis', 'kestrel_dune', 'nereus_tide']],
    ['SSR/SSS 3 người', ['seraph_glacier', 'jung_afterglow', 'lumina_chrono']],
    ['Bộ ba khởi đầu', ['gustave_blade', 'celine_prism', 'bastian_aegis']],
  ]) push('D', { team: name, boss: b.targetId, tier }, { ...b, invest: 'dung', tier, party, runs: opt.runs });
  if (opt.only.includes('E')) for (const g of S.EXPEDITION_GATEKEEPERS) for (const tier of ['moi', 'quen', 'gioi']) {
    const realm = Number(g.mapId.slice(0, 2));
    const idx = Number(g.gkId.slice(-1));
    // Gác Cổng gặp trước Trùm: đội thấp hơn mức của Trùm một chút
    const level = Math.max(1, L.INVEST[realm].level - (4 - idx) + (realm === 1 ? 0 : 0));
    push('E', { gk: g.gkId, arch: g.archetype, tier }, { kind: 'gatekeeper', targetId: g.gkId, mapId: g.mapId, realm, level, invest: 'dung', tier, party: realm === 1 && idx === 1 ? standardTeam().slice(0, 3) : standardTeam(), runs: opt.runs });
  }
  if (opt.only.includes('F')) for (const w of S.EXPEDITION_WILD_PACKS) for (const tier of ['moi', 'quen']) {
    const realm = Number(w.mapId.slice(0, 2));
    const level = Math.max(1, realm === 1 ? Math.min(5, Number(w.wildId.split('_').pop())) : L.INVEST[realm].level - 2);
    push('F', { wild: w.wildId, realm, tier }, { kind: 'wild', targetId: w.wildId, mapId: w.mapId, realm, level, invest: 'dung', tier, party: realm === 1 ? standardTeam().slice(0, 3) : standardTeam(), runs: Math.max(20, Math.round(opt.runs / 4)) });
  }
  if (opt.only.includes('G')) for (const b of bosses) for (const difficulty of ['story', 'standard', 'hard']) for (const tier of ['moi', 'quen', 'gioi'])
    push('G', { boss: b.targetId, difficulty, tier }, { ...b, difficulty, tier, invest: 'dung', party: standardTeam(), runs: opt.runs });
  return jobs;
}

/** Chạy danh sách việc trên nhiều luồng. */
function runJobs(jobs, dist, nJobs) {
  return new Promise((resolve, reject) => {
    const results = new Array(jobs.length);
    let next = 0;
    let done = 0;
    const launch = () => {
      const w = new Worker(__filename, { workerData: { dist } });
      const give = () => { if (next < jobs.length) { const i = next++; w.postMessage({ i, cfg: jobs[i].cfg }); } else w.terminate(); };
      w.on('message', (m) => {
        if (m.error) { reject(new Error(`${JSON.stringify(jobs[m.i].key)}: ${m.error}`)); return; }
        results[m.i] = m.res;
        done += 1;
        if (done === jobs.length) resolve(results);
        give();
      });
      w.on('error', reject);
      give();
    };
    if (!jobs.length) return resolve(results);
    for (let k = 0; k < Math.min(nJobs, jobs.length); k++) launch();
  });
}

if (!isMainThread && workerData?.dist) {
  const S = L.loadShared(workerData.dist);
  parentPort.on('message', ({ i, cfg }) => {
    try { parentPort.postMessage({ i, res: L.playMany(S, cfg) }); } catch (e) { parentPort.postMessage({ i, error: e.stack }); }
  });
}

const p0 = (x) => `${Math.round(x * 100)}`.padStart(3);
const short = (S, id) => S.EXPEDITION_HEROES_BY_ID[id]?.nameVi ?? id;

function report(S, jobs, results, opt) {
  const by = (g) => jobs.map((j, i) => ({ ...j.key, r: results[i], cfg: j.cfg, group: j.group })).filter((x) => x.group === g);
  const lines = [];
  const say = (s = '') => lines.push(s);
  const summary = { config: { runs: opt.runs, seed: opt.seed, policy: opt.policy, dist: opt.dist, battles: results.reduce((a, r) => a + r.n, 0) } };
  const bosses = S.EXPEDITION_BOSSES.map((b) => b.bossId);

  const A = by('A');
  if (A.length) {
    say('## A. Trùm × đầu tư × tay nghề (đội chuẩn) — thắng %, [lượt], phút ước lượng');
    summary.A = {};
    for (const b of bosses) {
      say(`### ${b}`);
      for (const inv of ['thieu', 'dung', 'du']) {
        const c = ['moi', 'quen', 'gioi'].map((t) => A.find((x) => x.boss === b && x.invest === inv && x.tier === t).r);
        say(`${inv.padEnd(6)} ` + c.map((r, i) => `${['mới', 'quen', 'giỏi'][i]} ${p0(r.win)}% [${(r.heroTurns + r.enemyTurns).toFixed(0)} lượt, địch ${r.enemyTurns.toFixed(1)}] ${r.minutes.toFixed(1)}p còn máu ${p0(r.hpLeft)}%`).join('  |  '));
        (summary.A[b] ??= {})[inv] = c.map((r) => ({ win: r.win, turns: r.heroTurns + r.enemyTurns, enemyTurns: r.enemyTurns, minutes: r.minutes, hpLeft: r.hpLeft, timeout: r.timeout }));
      }
    }
    say();
  }
  const B = by('B');
  if (B.length) {
    say('## B. Anh Hùng × Trùm (thay vào đội chuẩn, quen, đúng cấp) — thắng %');
    const heroes = S.EXPEDITION_HEROES.map((h) => h.heroId);
    say(`${'hero'.padEnd(10)} ${bosses.map((b) => b.slice(0, 8).padStart(8)).join(' ')} |  TB  lệch  máu%  lượt`);
    const rows = heroes.map((h) => {
      const rs = bosses.map((b) => B.find((x) => x.boss === b && x.hero === h).r);
      return { h, win: rs.map((r) => r.win), avg: L.mean(rs.map((r) => r.win)), turns: L.mean(rs.map((r) => r.heroTurns + r.enemyTurns)), hp: L.mean(rs.map((r) => r.hpLeft)), rs };
    });
    const med = L.median(rows.map((x) => x.avg));
    for (const x of rows) {
      const tot = {};
      for (const r of x.rs) for (const [k, v] of Object.entries(r.heroes[x.h] ?? {})) tot[k] = (tot[k] ?? 0) + v / x.rs.length;
      const teamDealt = L.mean(x.rs.map((r) => Object.values(r.heroes).reduce((a, y) => a + y.dealt, 0)));
      x.share = tot.dealt / Math.max(1, teamDealt);
      x.tot = tot;
      const dev = x.avg - med;
      say(`${short(S, x.h).padEnd(10)} ${x.win.map((w) => `${p0(w)}%`.padStart(8)).join(' ')} | ${p0(x.avg)}% ${(dev >= 0 ? '+' : '') + Math.round(dev * 100)}${Math.abs(dev) > 0.12 ? ' LỆCH' : ''}`.padEnd(95) + ` ${p0(x.hp)} ${x.turns.toFixed(0).padStart(4)}  ST ${(x.share * 100).toFixed(0)}% đỡ ${tot.parry.toFixed(1)} né ${tot.dodge.toFixed(1)} hồi ${tot.healed.toFixed(0)} giáp ${tot.shield.toFixed(0)} ngã ${tot.dead.toFixed(2)}`);
    }
    say(`trung vị ${p0(med)}%`);
    summary.B = { median: med, heroes: Object.fromEntries(rows.map((x) => [x.h, { avg: x.avg, dev: x.avg - med, byBoss: x.win, turns: x.turns, hpLeft: x.hp, dmgShare: x.share }])) };
    say();
    say('### Tỉ lệ dùng chiêu (gộp mọi trận ở bảng B)');
    summary.usage = {};
    for (const h of heroes) {
      const m = {};
      for (const x of B) for (const [sid, c] of Object.entries(x.r.skills[h] ?? {})) m[sid] = (m[sid] ?? 0) + c;
      const total = Object.values(m).reduce((a, c) => a + c, 0) || 1;
      const ent = [...new Set([S.EXPEDITION_HEROES_BY_ID[h].skillIds[0], ...S.heroCombatSkillIds(S.EXPEDITION_HEROES_BY_ID[h])])].map((id) => [id, (m[id] ?? 0) / total]).sort((a, b2) => b2[1] - a[1]);
      summary.usage[h] = Object.fromEntries(ent);
      say(`${short(S, h).padEnd(10)} ${ent.map(([id, v]) => `${id.split('_').slice(1).join('_')} ${(v * 100).toFixed(0)}%${v > 0.6 || v < 0.03 ? '!' : ''}`).join('  ')}`);
    }
    const ch = {};
    for (const x of B) for (const [k, c] of Object.entries(x.r.choices)) ch[k] = (ch[k] ?? 0) + c;
    if (Object.keys(ch).length) { say('### Lựa chọn kèm chiêu'); summary.choices = ch; const bySkill = {}; for (const [k, c] of Object.entries(ch)) { const [s, o] = k.split('#'); (bySkill[s] ??= {})[o] = c; } for (const [s, o] of Object.entries(bySkill)) { const t = Object.values(o).reduce((a, c) => a + c, 0); say(`${s.padEnd(26)} ${Object.entries(o).map(([k, c]) => `${k} ${((c / t) * 100).toFixed(0)}%`).join('  ')}`); } }
    const fx = {};
    for (const x of B) for (const [k, c] of Object.entries(x.r.mechFx)) fx[k] = (fx[k] ?? 0) + c / B.length;
    summary.mechFx = fx;
    if (Object.keys(fx).length) { say('### Cơ chế đã kích hoạt (trung bình mỗi trận, gộp bảng B)'); for (const [k, c] of Object.entries(fx).sort((a, b2) => b2[1] - a[1]).slice(0, 70)) say(`${k.padEnd(56)} ${c.toFixed(2)}`); }
    say();
  }
  const C = by('C');
  if (C.length) {
    say('## C. Mọi cặp Anh Hùng (hai người còn lại bốc ngẫu nhiên cố định; quen, đúng cấp; trung bình 7 Trùm)');
    const pair = {};
    for (const x of C) { const k = x.pair.join('+'); (pair[k] ??= []).push(x.r.win); }
    const rows = Object.entries(pair).map(([k, v]) => ({ k, w: L.mean(v) })).sort((a, b2) => b2.w - a.w);
    const med = L.median(rows.map((x) => x.w));
    say(`trung vị cặp ${p0(med)}%. Mạnh nhất: ${rows.slice(0, 6).map((x) => `${x.k.split('+').map((i) => short(S, i)).join('+')} ${p0(x.w)}%`).join(', ')}`);
    say(`Yếu nhất: ${rows.slice(-6).map((x) => `${x.k.split('+').map((i) => short(S, i)).join('+')} ${p0(x.w)}%`).join(', ')}`);
    const heroes = S.EXPEDITION_HEROES.map((h) => h.heroId);
    const score = heroes.map((h) => ({ h, w: L.mean(rows.filter((x) => x.k.split('+').includes(h)).map((x) => x.w)) }));
    const m2 = L.median(score.map((x) => x.w));
    say(`Điểm cặp trung bình từng người (trung vị ${p0(m2)}%): ${score.sort((a, b2) => b2.w - a.w).map((x) => `${short(S, x.h)} ${p0(x.w)}%`).join(', ')}`);
    summary.C = { median: med, pairs: Object.fromEntries(rows.map((x) => [x.k, x.w])), hero: Object.fromEntries(score.map((x) => [x.h, x.w])) };
    say();
  }
  const D = by('D');
  if (D.length) {
    say('## D. Đội theo độ hiếm (quen, đúng cấp, cùng đầu tư)');
    summary.D = {};
    for (const t of [...new Set(D.map((x) => x.team))]) {
      const ws = bosses.map((b) => D.find((x) => x.team === t && x.boss === b).r.win);
      summary.D[t] = { byBoss: ws, avg: L.mean(ws) };
      say(`${t.padEnd(36)} ${ws.map((w) => `${p0(w)}%`).join(' ')} | TB ${p0(L.mean(ws))}%`);
    }
    say();
  }
  const E = by('E');
  if (E.length) {
    say('## E. Gác Cổng (đội chuẩn, thấp hơn mức Trùm 1–3 cấp)');
    summary.E = {};
    for (const g of S.EXPEDITION_GATEKEEPERS) {
      const c = ['moi', 'quen', 'gioi'].map((t) => E.find((x) => x.gk === g.gkId && x.tier === t).r);
      summary.E[g.gkId] = c.map((r) => ({ win: r.win, turns: r.heroTurns + r.enemyTurns, minutes: r.minutes }));
      say(`${g.gkId.padEnd(26)} ${g.archetype.padEnd(20)} lv${E.find((x) => x.gk === g.gkId).cfg.level} ` + c.map((r, i) => `${['mới', 'quen', 'giỏi'][i]} ${p0(r.win)}% [${(r.heroTurns + r.enemyTurns).toFixed(0)}] ${r.minutes.toFixed(1)}p`).join(' | '));
    }
    say();
  }
  const F = by('F');
  if (F.length) {
    say('## F. Quái thường (trung bình theo vùng)');
    summary.F = {};
    for (let realm = 1; realm <= 7; realm++) {
      const line = ['moi', 'quen'].map((t) => { const rs = F.filter((x) => x.realm === realm && x.tier === t).map((x) => x.r); const low = F.filter((x) => x.realm === realm && x.tier === t).sort((a, b2) => a.r.win - b2.r.win)[0]; (summary.F[realm] ??= {})[t] = { win: L.mean(rs.map((r) => r.win)), worst: low.r.win, worstId: low.wild, turns: L.mean(rs.map((r) => r.steps)), minutes: L.mean(rs.map((r) => r.minutes)) }; return `${t} ${p0(L.mean(rs.map((r) => r.win)))}% (thấp nhất ${p0(low.r.win)}% ${low.wild}) ${L.mean(rs.map((r) => r.steps)).toFixed(0)} lượt ${L.mean(rs.map((r) => r.minutes)).toFixed(1)}p còn máu ${p0(L.mean(rs.map((r) => r.hpLeft)))}%`; });
      say(`vùng ${realm}: ${line.join(' | ')}`);
    }
    say();
  }
  const G = by('G');
  if (G.length) {
    say('## G. Độ khó × tay nghề (đội chuẩn, đúng cấp)');
    say('thắng % [lượt] | nhịp trung bình / 95% dưới / nặng nhất (phần máu tối đa) | ngã từ đầy máu vì một nhịp / số trận | lượt địch : ta | trận có cuồng nộ');
    summary.G = {};
    for (const d of ['story', 'standard', 'hard']) {
      say(`### ${d}`);
      for (const b of bosses) for (const t of ['moi', 'quen', 'gioi']) {
        const r = G.find((x) => x.boss === b && x.difficulty === d && x.tier === t).r;
        say(`${b.slice(0, 12).padEnd(13)}${t.padEnd(5)} ${p0(r.win)}% [${(r.heroTurns + r.enemyTurns).toFixed(0)}] | ${p0(r.beat.avg)} / ${p0(r.beat.p95)} / ${p0(r.beat.max)} | ${r.oneMissKills}/${r.n} | ${r.turnShare.toFixed(2)} | ${p0(r.fury)}%`);
        ((summary.G[d] ??= {})[b] ??= {})[t] = { win: r.win, turns: r.heroTurns + r.enemyTurns, beat: r.beat, oneMissKills: r.oneMissKills, n: r.n, turnShare: r.turnShare, fury: r.fury, fullKills: r.fullKills, oneMissCases: r.oneMissCases, linkMax: r.linkMax, turnMax: r.turnMax, overTurns: r.overTurns };
      }
    }
    say();
  }
  const bad = jobs.map((j, i) => ({ j, r: results[i] })).filter(({ r }) => r.timeout || r.maxSteps > 250 || r.maxEnemySkip >= 4 || r.maxPartyRun >= 25);
  say(`## Vòng lặp và giới hạn: ${jobs.reduce((a, _, i) => a + results[i].timeout, 0)} trận quá ${L.STEP_LIMIT} bước; địch bị khoá lượt liên tiếp tối đa ${Math.max(...results.map((r) => r.maxEnemySkip))}; phe ta đi liên tiếp tối đa ${Math.max(...results.map((r) => r.maxPartyRun))} lượt; lượt đánh tiếp tối đa ${Math.max(...results.map((r) => r.kept)).toFixed(1)}/trận.`);
  for (const { j, r } of bad.slice(0, 25)) say(`- ${j.group} ${JSON.stringify(j.key)} quá hạn ${r.timeout}/${r.n}, bước dài nhất ${r.maxSteps}, khoá ${r.maxEnemySkip}, chuỗi ta ${r.maxPartyRun}`);
  const fb = results.reduce((a, r) => a + r.autoFallback, 0);
  if (fb) say(`autoPolicy không dùng được ${fb} lượt (lùi về chính sách tham lam), lỗi: ${results.find((r) => r.autoError)?.autoError ?? 'không ném lỗi'}`);
  summary.limits = { timeout: results.reduce((a, r) => a + r.timeout, 0), maxSteps: Math.max(...results.map((r) => r.maxSteps)), maxEnemySkip: Math.max(...results.map((r) => r.maxEnemySkip)), maxPartyRun: Math.max(...results.map((r) => r.maxPartyRun)), autoFallback: fb, flagged: bad.map(({ j, r }) => ({ ...j.key, group: j.group, timeout: r.timeout, maxSteps: r.maxSteps, maxEnemySkip: r.maxEnemySkip, maxPartyRun: r.maxPartyRun })) };
  return { text: lines.join('\n'), summary };
}

async function main() {
  const opt = {
    runs: Number(L.arg('runs', 200)), seed: Number(L.arg('seed', 7)), policy: String(L.arg('policy', 'auto')), difficulty: L.arg('difficulty'), jobs: Math.min(4, Number(L.arg('jobs', 3))),
    only: String(L.arg('only', 'A,B,C,D,E,F')).split(','), dist: path.resolve(String(L.arg('dist', L.defaultDist()))),
  };
  const S = L.loadShared(opt.dist);
  const jobs = buildJobs(S, opt);
  const t0 = Date.now();
  const results = await runJobs(jobs, opt.dist, opt.jobs);
  const { text, summary } = report(S, jobs, results, opt);
  console.log(`# Mô phỏng cân bằng: ${summary.config.battles} trận, seed ${opt.seed}, ${opt.runs} trận/ô, chính sách ${opt.policy}${opt.policy === 'auto' && !S.autoPolicy ? ' (chưa có autoPolicy, dùng tham lam)' : ''}, ${((Date.now() - t0) / 1000).toFixed(0)} giây`);
  console.log(text);
  const out = L.arg('json');
  if (out) fs.writeFileSync(path.resolve(String(out)), JSON.stringify(summary, null, 1));
  process.exit(0);
}

if (isMainThread && require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { STANDARD, standardTeam, swapTeam, buildJobs, runJobs, report };
