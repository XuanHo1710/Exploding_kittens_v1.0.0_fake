/**
 * Thư viện chung cho các script mô phỏng (`sim-balance.cjs`, `sim-economy.cjs`) và test `expedition-balance.test.cjs`.
 * Không ghi file, không đọc hồ sơ người chơi. Cùng seed thì cùng kết quả.
 */
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(__dirname, '..', '..');

function defaultDist() {
  return path.join(ROOT, 'server', 'tmp', 'agent10', 'dist');
}

/** `dist` là thư mục biên dịch (chứa shared/src/expedition.js). */
function loadShared(dist) {
  for (const f of ['shared/src/expedition.js', 'shared/src/index.js']) {
    const full = path.join(path.resolve(dist), f);
    if (fs.existsSync(full)) return require(full);
  }
  throw new Error(`Không thấy bản biên dịch trong ${dist}. Chạy scripts/expedition/check.sh agent10 trước.`);
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}

function mulberry(a) {
  let s = a >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (x) => `${(x * 100).toFixed(0)}%`;
const median = (xs) => {
  const a = [...xs].sort((x, y) => x - y);
  return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : 0;
};

// ---------------------------------------------------------------- mô hình người chơi

/**
 * def: tỉ lệ đỡ/né trúng mỗi nhịp; parryShare: trong số trúng, phần là Đỡ (còn lại là Né);
 * special: tỉ lệ bấm đúng phím W cho Tuyệt Kỹ; perfect/good: điểm bấm khi ra đòn; noise: tỉ lệ chọn chiêu tuỳ hứng;
 * item: tỉ lệ nhớ dùng vật phẩm khi cần; assault: điểm Loạn Đả (0..100); think: giây suy nghĩ mỗi lượt (để ước lượng thời gian trận).
 */
const SKILL_TIERS = {
  moi: { def: 0.35, parryShare: 0.3, special: 0.3, perfect: 0.2, good: 0.5, noise: 0.25, item: 0.5, assault: 35, think: 6 },
  quen: { def: 0.65, parryShare: 0.5, special: 0.55, perfect: 0.5, good: 0.38, noise: 0.1, item: 0.9, assault: 65, think: 4 },
  gioi: { def: 0.88, parryShare: 0.75, special: 0.8, perfect: 0.8, good: 0.17, noise: 0.02, item: 1, assault: 90, think: 3 },
};

/** Phân vị chuẩn (Acklam rút gọn, sai số < 1e-3), đủ cho mô hình dưới. */
function probit(p) {
  const t = Math.sqrt(-2 * Math.log(p < 0.5 ? p : 1 - p));
  const x = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
  return p < 0.5 ? -x : x;
}
function phi(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - d : d;
}
/**
 * GIẢ ĐỊNH: sai số bấm theo phân bố chuẩn. Tỉ lệ `p` đo ở cửa sổ 1; cửa sổ rộng `w` lần thì trúng P(|sai số| < w).
 * Ví dụ người mới 35% ở Chuẩn thành khoảng 45% ở Cốt truyện (1,3), 32% ở Khó (0,9).
 */
const atWindow = (p, w) => (w === 1 || p <= 0 || p >= 1 ? p : 2 * phi(probit((1 + p) / 2) * w) - 1);

/**
 * Mức đầu tư theo vùng ngay trước Trùm, lấy khoảng giữa hai lần chạy `sim-economy.cjs` (đợt 012, 14 khu mới):
 * người đi đường chính (--zones 0.25 --chests 0.5 --hidden 0.1 --quests 0.3) và người đi kha khá (--zones 0.6).
 * level: cấp; skill: cấp kỹ năng; gear: phần ô vũ khí/giáp có đồ; ilvl, rarity (0 thường..4 thần thoại), enhance; charmRank.
 */
const INVEST = {
  1: { level: 6, skill: 1.9, gear: 0.4, ilvl: 6, rarity: 0.7, enhance: 2, charmRank: 2, awaken: 2 },
  2: { level: 10, skill: 2.1, gear: 0.8, ilvl: 9, rarity: 1, enhance: 2, charmRank: 2, awaken: 3 },
  3: { level: 14, skill: 3, gear: 0.95, ilvl: 13, rarity: 1.2, enhance: 3, charmRank: 2, awaken: 3 },
  4: { level: 18, skill: 3.5, gear: 1, ilvl: 17, rarity: 1.4, enhance: 3, charmRank: 3, awaken: 3 },
  5: { level: 22, skill: 4.3, gear: 1, ilvl: 23, rarity: 1.6, enhance: 3, charmRank: 3, awaken: 4 },
  6: { level: 27, skill: 4.9, gear: 1, ilvl: 29, rarity: 1.7, enhance: 3, charmRank: 3, awaken: 4 },
  7: { level: 31, skill: 5.4, gear: 1, ilvl: 35, rarity: 1.8, enhance: 3, charmRank: 3, awaken: 4 },
};

/** 'thieu' bớt, 'du' thêm so với 'dung' (mức tiến trình tự nhiên). */
function investAt(realm, invest) {
  const b = { ...INVEST[Math.max(1, Math.min(7, realm))] };
  if (invest === 'thieu') return { ...b, level: Math.max(1, Math.round(b.level * 0.8 - 0.5)), skill: Math.max(1, b.skill - 0.75), gear: b.gear * 0.6, ilvl: Math.max(1, b.ilvl - 6), rarity: Math.max(0, b.rarity - 0.5), enhance: Math.max(0, b.enhance - 2), awaken: Math.max(0, b.awaken - 1) };
  if (invest === 'du') return { ...b, level: Math.round(b.level * 1.2 + 1), skill: b.skill + 1, gear: Math.min(1, b.gear + 0.3), ilvl: b.ilvl + 4, rarity: Math.min(4, b.rarity + 0.8), enhance: b.enhance + 2, charmRank: b.charmRank + 1, awaken: Math.min(6, b.awaken + 1) };
  return b;
}

const ROLE_POINTS = {
  Striker: { atk: 0.45, critRate: 0.2, hp: 0.2, spd: 0.15 },
  Breaker: { atk: 0.4, spd: 0.2, hp: 0.25, critRate: 0.15 },
  Vanguard: { hp: 0.4, def: 0.35, atk: 0.15, spd: 0.1 },
  Luminary: { atk: 0.35, hp: 0.3, spd: 0.2, def: 0.15 },
};
const CHARM_POOLS = {
  atk: ['ch_iron_edge', 'ch_edge', 'ch_breaker', 'ch_weak_power', 'ch_hawk', 'ch_kill_ap', 'ch_courage', 'ch_sharp_glass', 'ch_feather', 'ch_stagger', 'ch_windstep', 'ch_ult_power'],
  def: ['ch_guard_plate', 'ch_bark', 'ch_vigor', 'ch_ward', 'ch_soft_parry', 'ch_heart_knot', 'ch_dodge_heal', 'ch_opening_ward', 'ch_titan'],
  sup: ['ch_dawn_ap', 'ch_sprout', 'ch_windstep', 'ch_heal_power', 'ch_feather', 'ch_rally_ap', 'ch_vigor', 'ch_resonance', 'ch_ward', 'ch_bark', 'ch_guard_mend'],
};
const ROLE_POOL = { Striker: 'atk', Breaker: 'atk', Vanguard: 'def', Luminary: 'sup' };

/** Hồ sơ giả cho một đội ở một vùng với mức đầu tư cho trước. Mọi đội cùng đầu tư nhận cùng ngân sách. */
function makeProfile(S, { party, realm, invest = 'dung', reserve = [], difficulty, level, awaken, survival }) {
  const B = S.EXP_BALANCE;
  const inv = investAt(realm, invest);
  const lv = level ?? inv.level;
  const heroes = {};
  const inventory = [];
  const charms = {};
  const usedCharm = new Set();
  const all = [...party, ...reserve];
  const rarities = S.ITEM_RARITIES;
  const rarityAt = (k) => rarities[Math.min(4, Math.floor(inv.rarity) + (k % 10 < Math.round((inv.rarity % 1) * 10) ? 1 : 0))];
  const slots = all.length * 2;
  const filled = Math.round(slots * inv.gear);
  // ô đồ được lấp theo thứ tự: giáp và vũ khí xen kẽ để không ai bị bỏ trống cả hai
  let slotNo = 0;
  all.forEach((heroId, idx) => {
    const def = S.EXPEDITION_HEROES_BY_ID[heroId];
    const sp = S.statPointsAtLevel(lv);
    const weights = ROLE_POINTS[def.role];
    const statAlloc = {};
    for (const [k, w] of Object.entries(weights)) statAlloc[k] = Math.floor(sp * w);
    const cap = S.skillLevelCap(lv);
    const skillLevels = {};
    def.skillIds.forEach((sid, i) => { skillLevels[sid] = Math.max(1, Math.min(cap, Math.floor(inv.skill) + (i < Math.round((inv.skill % 1) * 4) ? 1 : 0))); });
    const h = { heroId, level: lv, exp: 0, awakeningRank: awaken ?? inv.awaken, shards: 0, skillLevels, statAlloc, elixirBonus: {}, elixirUses: 0, equipment: {}, treeNodes: [], charmIds: [] };
    // cây kỹ năng: đi nhánh A (nhánh tự nhiên nhất) theo số điểm có
    let pts = S.treePointsAtLevel(lv);
    const costs = B.skillTree.tierCosts;
    for (let t = 1; t <= 6; t++) {
      if (lv < B.skillTree.tierLevels[t - 1] || pts < costs[t - 1]) break;
      pts -= costs[t - 1];
      const branch = t === 1 ? 'R' : t === 4 && (def.role === 'Vanguard' || def.role === 'Luminary') ? 'B' : 'A';
      h.treeNodes.push(`${heroId}:t${t}${branch}`);
    }
    for (const id of CHARM_POOLS[ROLE_POOL[def.role]]) {
      if (h.charmIds.length >= S.charmSlotsAtLevel(lv)) break;
      const c = S.EXPEDITION_CHARMS_BY_ID[id];
      if (!c || c.tier > realm || usedCharm.has(id)) continue;
      usedCharm.add(id);
      charms[id] = { rank: Math.min(B.charms.maxRank, inv.charmRank), obtainedAt: 0 };
      h.charmIds.push(id);
    }
    for (const slot of ['weapon', 'armor']) {
      const want = Math.floor(((slotNo + 1) * filled) / slots) > Math.floor((slotNo * filled) / slots);
      slotNo += 1;
      if (!want) continue;
      const rarity = rarityAt(idx * 3 + (slot === 'armor' ? 5 : 0));
      const m = B.equipment.mainStat[slot][slot === 'armor' && (def.role === 'Vanguard') ? 1 : 0];
      const uid = `sim_${heroId}_${slot}`;
      const subs = Array.from({ length: B.equipment.subStatCount[rarity] }, (_, i) => {
        const stat = (slot === 'weapon' ? ['critRate', 'atk', 'spd', 'hp'] : ['def', 'hp', 'spd', 'eva']).filter((x) => x !== m.stat)[i] ?? 'hp';
        const d = B.equipment.subStat[stat];
        return { stat, value: (d.base + d.perIlvl * inv.ilvl) * 0.8 };
      });
      inventory.push({ uid, kind: 'equipment', rarity, ilvl: inv.ilvl, slot, nameVi: uid, main: { stat: m.stat, value: (m.base + m.perIlvl * inv.ilvl) * B.equipment.rarityMult[rarity] }, subs, obtainedAt: 0, equippedBy: heroId, enhance: inv.enhance });
      h.equipment[slot] = uid;
    }
    heroes[heroId] = h;
  });
  const p = {
    playerId: 'sim', version: 1, currentMapId: S.EXPEDITION_REALMS[realm - 1].mapId, pos: { x: 0, y: 0 }, lastRestAnchorId: '', unlockedMaps: S.EXPEDITION_REALMS.slice(0, realm).map((r) => r.mapId),
    clearedGatekeepers: [], clearedBosses: [], openedChests: [], activeParty: [...party], reserveParty: [...reserve], heroes,
    astralSeal: 0, starlightToken: 0, expCrystal: 0, inventory, itemSeq: 0, itemPity: 0, pity: { totalPulls: 0, ssrPityCount: 0, srPityCount: 0 },
    summonHistory: [], updatedAt: 0, charms, defeatedSinceRest: [], supplies: { tonic: 2, spark: 1, revive: 1 },
  };
  if (difficulty) p.difficulty = difficulty;
  if (survival) p.survival = survival;
  return p;
}

// ---------------------------------------------------------------- chính sách ra chiêu

function usableSkills(S, session, actor) {
  const def = S.EXPEDITION_HEROES_BY_ID[actor.templateId];
  const ids = [def.skillIds[0], ...(actor.equippedSkillIds ?? S.heroCombatSkillIds(def))];
  const out = [];
  for (const id of new Set(ids)) {
    const skill = S.EXPEDITION_SKILLS_BY_ID[id];
    if (!skill || skill.slotKind === 'passive' || (actor.unlockedSkillIds && !actor.unlockedSkillIds.includes(id))) continue;
    const choices = S.heroKitOf?.(actor.templateId)?.choices?.(session, actor, skill) ?? [];
    const open = choices.filter((c) => !c.disabled);
    if (!open.length) {
      if (S.skillApCost(actor, skill) <= actor.ap) out.push({ skill, choice: undefined });
    } else for (const c of open) if (S.skillApCost(actor, skill, c.id) <= actor.ap) out.push({ skill, choice: c.id });
  }
  return out;
}

/** Chính sách tham lam: chấm điểm từng chiêu theo sát thương, hồi máu, giáp, AP; không biết cơ chế riêng. */
function greedyPolicy(S, session, actor) {
  const B = S.EXP_BALANCE;
  const party = session.combatants.filter((c) => c.side === 'party' && c.alive);
  const foes = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
  const visible = foes.filter((e) => !e.untargetable);
  const pool = visible.length ? visible : foes;
  const atk = S.effAtk(actor);
  const apValue = atk * 0.22;
  let best;
  for (const { skill, choice } of usableSkills(S, session, actor)) {
    const r = S.resolveSkillFor(actor, skill, choice);
    const cost = S.skillApCost(actor, skill, choice);
    const lvMult = S.skillPowerMult(actor.skillLevels?.[skill.skillId] ?? 1) * r.power;
    const power = r.hits.reduce((s, h) => s + h.powerMult, 0);
    const brk = r.hits.reduce((s, h) => s + h.breakDamage, 0);
    const one = (t) => {
      const aff = S.affinityOf(r.element, t);
      const dmg = Math.min(t.hp * 1.05, atk * power * lvMult * S.affinityDamageMult(aff) * (t.staggerTurns > 0 ? 1.5 : 1) * (t.breakShieldActive && t.staggerTurns === 0 ? 0.55 : 1) * (100 / (100 + S.effDef(t))));
      const b = t.staggerTurns > 0 ? 0 : Math.min(1, (brk * S.affinityBreakMult(aff)) / Math.max(1, t.maxBreak));
      const kill = dmg >= t.hp ? atk * 0.8 : 0;
      return dmg + b * atk * (skill.canTriggerBreak ? 1.6 : 1) + kill;
    };
    let score = -cost * apValue + skill.apGain * apValue;
    let target;
    if (r.skill.targetScope === 'single_enemy') {
      for (const t of pool) { const v = one(t); if (!target || v > target.v) target = { t, v }; }
      score += target ? target.v : 0;
    } else if (r.skill.targetScope === 'all_enemies') score += pool.reduce((s, t) => s + one(t), 0);
    if (skill.healRatio) {
      const per = atk * skill.healRatio * lvMult;
      for (const a of party) { const ratio = a.hp / a.maxHp; score += Math.min(a.maxHp - a.hp, per) * (ratio < 0.4 ? 2.2 : ratio < 0.65 ? 1.1 : 0.35); }
    }
    if (skill.shieldRatio) {
      const per = actor.maxHp * skill.shieldRatio * lvMult * B.combat.shieldScale;
      for (const a of party) score += Math.max(0, per - a.shieldHp) * (a.hp / a.maxHp < 0.5 ? 0.7 : 0.35);
    }
    if (skill.apGrantAlly) for (const a of party) if (a !== actor) score += Math.min(9 - a.ap, skill.apGrantAlly) * 0.2 * a.atk;
    if (skill.speedBuffTurns) for (const a of party) if (!S.stacksOf(a, 'haste')) score += a.atk * 0.25;
    for (const e of r.effects) {
      if (e.kind !== 'status') continue;
      if (e.to === 'allies' && ['atk_up', 'def_up', 'crit_up', 'regen'].includes(e.status)) score += party.filter((a) => !S.stacksOf(a, e.status)).length * atk * 0.12;
      if ((e.to === 'target' || e.to === 'enemies') && target) score += S.stacksOf(target.t, e.status) ? 0 : atk * 0.15;
    }
    if (!best || score > best.score) best = { score, skillId: skill.skillId, choice, targetUid: target?.t.unitUid };
  }
  if (!best) throw new Error(`${actor.templateId} không có chiêu nào dùng được`);
  if (!best.targetUid) best.targetUid = pool[0]?.unitUid;
  return best;
}

function randomPolicy(S, session, actor, rng) {
  const list = usableSkills(S, session, actor);
  const pick = list[Math.floor(rng() * list.length)];
  const foes = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
  const vis = foes.filter((e) => !e.untargetable);
  const pool = vis.length ? vis : foes;
  return { skillId: pick.skill.skillId, choice: pick.choice, targetUid: pool[Math.floor(rng() * pool.length)]?.unitUid };
}

// ---------------------------------------------------------------- biết luật Trùm hay không

/** Việc nên làm theo `counterVi` của từng Trùm: nhắm ai, dùng hệ nào, tránh hệ nào, ai nên ra đòn. */
function counterPlan(session) {
  const boss = session.combatants.find((c) => c.isBoss && c.alive);
  if (!boss) return null;
  const m = boss.mech ?? {};
  const num = (k) => Number(m[k] ?? 0);
  const brood = (id) => session.combatants.filter((c) => c.side === 'enemy' && c.alive && c.templateId === id);
  const weakest = (list) => [...list].sort((a, b) => a.hp - b.hp)[0];
  const out = { boss, want: undefined, target: undefined, avoid: undefined };
  switch (boss.templateId) {
    case 'sylvan_warden': out.target = weakest(brood('sylvan_sprout')); out.wantVs = 'Pyre'; break;
    case 'boreal_chevalier': out.target = weakest(brood('boreal_steed')); if (num('plates') > 0 || num('freezing')) out.want = 'Pyre'; break;
    case 'chronos_khepri': out.want = 'Frost'; break;
    case 'leviathan_sovereign': out.target = weakest(brood('leviathan_arm')); if (num('water') >= 3) out.want = 'Verdant'; break;
    case 'vulcan_titan': if (num('heat') >= 70) { out.want = 'Tide'; out.avoid = 'Pyre'; } break;
    case 'nocturne_weaver': {
      const holder = session.combatants.find((c) => c.unitUid === m.holder && c.alive);
      if (holder && num('reveal')) out.target = holder; else if (holder) out.onlyBoss = true;
      if (m.linkA) out.want = 'Solar';
      break;
    }
    case 'astral_painter_seraphina':
      out.target = weakest(brood('sera_echo'));
      if (boss.phaseIndex === 2) { out.want = boss.weakness; out.avoid = boss.resists?.[0]; } else out.want = 'Solar';
      break;
    default: return null;
  }
  return out;
}

/**
 * Sửa lựa chọn theo mức hiểu luật. 'aware': làm theo counterPlan. 'ignore': luôn đánh thẳng vào Trùm, không để ý lính và hệ.
 * Không cho biết trước kết quả ngẫu nhiên nào.
 */
function applyRules(S, session, actor, act, rules) {
  const plan = counterPlan(session);
  if (!plan || !act) return act;
  const list = usableSkills(S, session, actor);
  const info = (u) => ({ ...u, r: S.resolveSkillFor(actor, u.skill, u.choice) });
  const cur = list.map(info).find((u) => u.skill.skillId === act.skillId && u.choice === act.choice);
  const offensive = (u) => ['single_enemy', 'all_enemies'].includes(u.r.skill.targetScope) && u.r.hits.length > 0;
  if (rules === 'ignore') {
    if (cur && offensive(cur) && !plan.boss.untargetable) return { ...act, targetUid: plan.boss.unitUid };
    return act;
  }
  let pick = cur;
  let targetUid = act.targetUid;
  const want = plan.target && plan.wantVs ? plan.wantVs : plan.want;
  if (cur && offensive(cur) && want && cur.r.element !== want) {
    const alt = list.map(info).filter((u) => offensive(u) && u.r.element === want).sort((a, b) => S.skillApCost(actor, b.skill, b.choice) - S.skillApCost(actor, a.skill, a.choice))[0];
    if (alt) pick = alt;
  }
  if (pick && offensive(pick) && plan.avoid && pick.r.element === plan.avoid) {
    const alt = list.map(info).find((u) => offensive(u) && u.r.element !== plan.avoid) ?? list.map(info).find((u) => !offensive(u));
    if (alt) pick = alt;
  }
  if (pick && pick.r.skill.targetScope === 'single_enemy') {
    if (plan.target) targetUid = plan.target.unitUid;
    else if (plan.onlyBoss && !plan.boss.untargetable) targetUid = plan.boss.unitUid;
  }
  return pick ? { skillId: pick.skill.skillId, choice: pick.choice, targetUid } : act;
}

function autoOf(S) {
  return S.autoPolicy ?? S.heroAutoPolicy ?? S.autoAction;
}

/** policy: 'auto' (autoPolicy của hero-auto.ts nếu có), 'greedy', 'random'. */
function chooseAction(S, session, actor, tier, rng, policy, stats, rules) {
  const sup = session.supplies ?? {};
  const party = session.combatants.filter((c) => c.side === 'party');
  if (policy !== 'random' && rng() < tier.item) {
    const dead = party.find((c) => !c.alive);
    if (dead && sup.revive > 0) return { kind: 'player_item', itemId: 'revive', targetUid: dead.unitUid };
    const low = party.filter((c) => c.alive && c.hp / c.maxHp < 0.3).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (low && sup.tonic > 0) return { kind: 'player_item', itemId: 'tonic', targetUid: low.unitUid };
  }
  const noisy = policy === 'random' || rng() < tier.noise;
  let act;
  if (noisy) act = randomPolicy(S, session, actor, rng);
  else if (policy === 'auto' && autoOf(S)) {
    try { act = autoOf(S)(session, actor); } catch (e) { stats.autoErrors = (stats.autoErrors ?? 0) + 1; stats.autoError = `${actor.templateId}: ${e.message}`; }
    const ok = act && usableSkills(S, session, actor).some((u) => u.skill.skillId === act.skillId);
    if (!ok) { stats.autoFallback = (stats.autoFallback ?? 0) + 1; act = greedyPolicy(S, session, actor); }
  } else act = greedyPolicy(S, session, actor);
  if (rules && !noisy) act = applyRules(S, session, actor, act, rules);
  return { kind: 'player_skill', skillId: act.skillId, targetUid: act.targetUid, choice: act.choice };
}

// ---------------------------------------------------------------- chạy một trận

/** một lần Loạn Đả dài bao lâu trên màn hình (ms), kể cả vào và ra */
const ASSAULT_MS = 8000;
/** trò bấm trước khi ra đòn ('before'): thời gian theo loại chiêu, đúng bằng playMs trong attack-games.ts */
const COMMAND_MS = { basic: 1500, active: 1800, ultimate: 2100 };
/** Địch báo đòn bao lâu trước nhịp đầu (giống startT trong battle-realtime-core.ts). */
function leadMs(S, move, w) {
  const pat = S.patternFor?.(move) ?? S.REALTIME_PATTERNS?.[move.moveId];
  const warn = Math.max(0.95, Math.min(1.25, 0.75 + w * 0.25));
  let first = 0;
  for (const h of pat?.hazards ?? move.hitBeatsMs.map((_, beat) => ({ beat, warnMs: 600 }))) {
    const t = move.hitBeatsMs[h.beat];
    if (t !== undefined) first = Math.min(first, t - h.warnMs * warn);
  }
  return Math.max(380, 140 - first);
}
const STEP_LIMIT = 400; // server từ chối nhật ký dài hơn (replayAndVerifyBattle)

/**
 * Đánh hết một trận. Client nộp CÙNG một chuỗi điểm cho mọi người bị nhắm khi đòn đánh toàn đội, nên mô hình cũng vậy.
 */
function playBattle(S, { profile, kind, targetId, mapId, tier = 'quen', seed, policy = 'auto', rules, record = false, tweak }) {
  const base = typeof tier === 'string' ? SKILL_TIERS[tier] : tier;
  const session = S.createBattleSession({ battleId: 'sim', battleSeed: seed, profile, encounterKind: kind, targetId, mapId });
  const w = S.difficultyTuningOf ? S.difficultyTuningOf(session).window : 1;
  const T = { ...base, def: atWindow(base.def, w), special: atWindow(base.special, w) };
  if (tweak) tweak(session);
  const rng = new S.Mulberry32(seed);
  const hand = mulberry(hashStr(`hand:${seed}`));
  const stats = { steps: 0, heroTurns: 0, enemyTurns: 0, ms: 0, heroes: {}, skills: {}, kept: 0, maxEnemySkip: 0, maxPartyRun: 0, summons: 0, phaseShifts: 0, mechFx: {} };
  const hstat = (u) => (stats.heroes[u.templateId] ??= { dealt: 0, healed: 0, shield: 0, taken: 0, parry: 0, dodge: 0, turns: 0, dead: 0 });
  const skip = {};
  let partyRun = 0;
  const log = [];
  while (session.state !== 'VICTORY' && session.state !== 'DEFEAT' && stats.steps < STEP_LIMIT + 1) {
    const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
    let rec;
    let beats = 0;
    const assault = S.autoAssaultAction?.(session, { stepIndex: stats.steps, score: T.assault });
    if (assault) {
      rec = assault;
      stats.assaults = (stats.assaults ?? 0) + 1;
      stats.ms += ASSAULT_MS;
    } else if (actor.side === 'party') {
      const a = chooseAction(S, session, actor, T, hand, policy, stats, rules);
      rec = { stepIndex: stats.steps, actorUid: actor.unitUid, ...a };
      if (a.kind === 'player_skill') {
        const sk = S.EXPEDITION_SKILLS_BY_ID[a.skillId];
        const r = S.resolveSkillFor(actor, sk, a.choice);
        rec.timedHitGrades = Array.from({ length: Math.max(1, r.hits.length) }, () => { const x = hand(); return x < T.perfect ? 'perfect' : x < T.perfect + T.good ? 'good' : 'miss'; });
        const key = a.skillId;
        (stats.skills[actor.templateId] ??= {})[key] = (stats.skills[actor.templateId][key] ?? 0) + 1;
        if (a.choice) { const ck = `${a.skillId}#${a.choice}`; (stats.choices ??= {})[ck] = (stats.choices[ck] ?? 0) + 1; }
        beats = r.hits.length ? r.hits[r.hits.length - 1].timedHitOffsetMs : 300;
        const cmd = r.hits.length ? S.attackCommandFor?.(actor.templateId, sk) : undefined;
        if (cmd?.timing === 'before') stats.ms += COMMAND_MS[sk.slotKind] ?? 1800;
        stats.ms += T.think * 1000 + (sk.slotKind === 'ultimate' ? 820 : sk.slotKind === 'active' ? 520 : 240) + beats + 1200;
      } else stats.ms += T.think * 1000 + 1000;
      stats.heroTurns += 1;
      hstat(actor).turns += 1;
      partyRun += 1;
      stats.maxPartyRun = Math.max(stats.maxPartyRun, partyRun);
    } else {
      partyRun = 0;
      rec = { stepIndex: stats.steps, actorUid: actor.unitUid, kind: 'enemy_turn', defenseGrades: {} };
      const skipped = actor.staggerTurns > 0 || S.stacksOf(actor, 'stun') > 0;
      if (!skipped) {
        const move = S.getActiveEnemyMove(session);
        const targets = S.getEnemyIntentTargets(session);
        if (move.hitBeatsMs.length && targets.length) {
          const grades = move.hitBeatsMs.map((_, i) => {
            if (move.specialFrom !== undefined && i >= move.specialFrom) return hand() < T.special ? 'counter' : 'hit';
            const p = T.def * (move.isDelayedFeint ? 0.88 : 1);
            if (hand() >= p) return 'hit';
            return hand() < T.parryShare ? 'parry' : 'dodge';
          });
          for (const uid of targets) rec.defenseGrades[uid] = grades;
          beats = move.hitBeatsMs[move.hitBeatsMs.length - 1];
        }
        stats.ms += (beats ? leadMs(S, move, w) + 260 : 380) + beats + (beats ? 1300 : 1660);
      } else stats.ms += 1000;
      skip[actor.unitUid] = skipped ? (skip[actor.unitUid] ?? 0) + 1 : 0;
      stats.maxEnemySkip = Math.max(stats.maxEnemySkip, skip[actor.unitUid]);
      stats.enemyTurns += 1;
    }
    const byUid = new Map([...session.combatants, ...(session.reserves ?? [])].map((c) => [c.unitUid, c]));
    const before = !assault && actor.side === 'enemy' ? new Map(session.combatants.filter((c) => c.side === 'party' && c.alive).map((c) => [c.unitUid, c.hp / c.maxHp])) : null;
    const hitsOn = {};
    const linkOn = {}; // sát thương nối (đỡ thay, tơ nối…) địch gây lên từng người trong lượt này, theo nhãn
    const events = S.executeTurnAction(session, rec, rng);
    if (record) log.push(rec);
    stats.steps += 1;
    if (actor.kit?.__kept) stats.kept += 1;
    for (const c of session.combatants) if (!byUid.has(c.unitUid)) byUid.set(c.unitUid, c);
    for (const e of events) {
      const a = byUid.get(e.actorUid);
      const t = e.targetUid ? byUid.get(e.targetUid) : undefined;
      if (e.kind === 'summon') stats.summons += 1;
      if (e.kind === 'boss_phase_shift') stats.phaseShifts += 1;
      if (e.kind === 'mech_fx' || e.kind === 'kit_hit') { const k = `${a?.templateId ?? '?'}|${e.labelVi ?? e.fxKey ?? ''}`; stats.mechFx[k] = (stats.mechFx[k] ?? 0) + 1; }
      if (!a) continue;
      const n = e.amount ?? 0;
      if (a.side === 'party') {
        if (['hit', 'kit_hit', 'detonate', 'parry_counter', 'thorns', 'assault'].includes(e.kind) && t?.side === 'enemy') hstat(a).dealt += n;
        if (e.kind === 'assault') { stats.assaultDealt = (stats.assaultDealt ?? 0) + n; if (t) stats.assaultPart = (stats.assaultPart ?? 0) + n / t.maxHp; }
        else if (e.kind === 'heal') hstat(a).healed += n;
        else if (e.kind === 'shield') hstat(a).shield += n;
        else if (e.kind === 'parry') hstat(a).parry += 1;
        else if (e.kind === 'dodge') hstat(a).dodge += 1;
        else if (e.kind === 'death') hstat(a).dead += 1;
      } else if ((e.kind === 'hit' || e.kind === 'kit_hit') && t?.side === 'party') {
        hstat(t).taken += n;
        if (e.kind === 'kit_hit') (linkOn[t.unitUid] ??= []).push([e.labelVi ?? e.fxKey ?? '?', n / t.maxHp]);
        if (e.kind === 'hit') {
          (hitsOn[t.unitUid] ??= []).push(n / t.maxHp);
          if (a.isBoss) (stats.beatRatios ??= []).push(+(n / t.maxHp).toFixed(3));
          stats.hits = (stats.hits ?? 0) + 1; stats.hitRatio = (stats.hitRatio ?? 0) + n / t.maxHp; if (n >= t.maxHp * 0.8) stats.bigHits = (stats.bigHits ?? 0) + 1;
        }
      }
      if (e.kind === 'status_tick' && a.side === 'enemy') stats.dot = (stats.dot ?? 0) + n;
    }
    if (before) for (const [uid, r] of before) {
      const u = byUid.get(uid);
      if (u && !u.alive && r >= 0.95) {
        stats.fullKills = (stats.fullKills ?? 0) + 1;
        if ((hitsOn[uid]?.length ?? 0) <= 1) {
          stats.oneMissKills = (stats.oneMissKills ?? 0) + 1;
          (stats.oneMissCases ??= []).push({ hero: u.templateId, before: +r.toFixed(2), direct: (hitsOn[uid] ?? []).map((x) => +x.toFixed(2)), link: (linkOn[uid] ?? []).map(([k, x]) => `${k} ${x.toFixed(2)}`) });
        }
      }
    }
    if (actor.side === 'enemy') for (const [uid, list] of Object.entries(linkOn)) {
      const sum = list.reduce((a, [, x]) => a + x, 0);
      stats.linkMax ??= {};
      for (const [k] of list) stats.linkMax[k] = Math.max(stats.linkMax[k] ?? 0, +sum.toFixed(3));
      const all = sum + (hitsOn[uid] ?? []).reduce((a, x) => a + x, 0);
      stats.turnMax = Math.max(stats.turnMax ?? 0, +all.toFixed(3));
      if ((hitsOn[uid]?.length ?? 0) <= 1 && all > 1) stats.overTurns = (stats.overTurns ?? 0) + 1;
    }
  }
  const party = session.combatants.filter((c) => c.side === 'party');
  return {
    win: session.state === 'VICTORY',
    timeout: session.state !== 'VICTORY' && session.state !== 'DEFEAT',
    hpLeft: mean(party.map((c) => (c.alive ? c.hp / c.maxHp : 0))),
    bossHpLeft: (() => { const b = session.combatants.find((c) => c.isBoss) ?? session.combatants.find((c) => c.side === 'enemy'); return b ? b.hp / b.maxHp : 0; })(),
    ...stats,
    ...(record ? { log, session } : {}),
  };
}

/** Chạy `runs` trận cùng cấu hình, gộp số. */
function playMany(S, cfg) {
  if (cfg.tuning) {
    // thử hệ số mà không cần biên dịch lại: ghi đè bảng tuning trong bộ nhớ
    for (const [table, next] of [[S.HERO_TUNING, cfg.tuning.hero], [S.ENEMY_TUNING, cfg.tuning.enemy]]) {
      if (!next) continue;
      for (const k of Object.keys(table)) delete table[k];
      Object.assign(table, next);
    }
  }
  if (cfg.combat) Object.assign(S.EXP_BALANCE.combat, cfg.combat);
  if (cfg.difficultyTuning) for (const [k, v] of Object.entries(cfg.difficultyTuning)) Object.assign(S.DIFFICULTY_TUNING[k], v);
  const rs = [];
  for (let i = 0; i < cfg.runs; i++) {
    const profile = makeProfile(S, { party: cfg.party, realm: cfg.realm, invest: cfg.invest, level: cfg.level, awaken: cfg.awaken, reserve: cfg.reserve, survival: cfg.survival, difficulty: cfg.difficulty });
    rs.push(playBattle(S, { ...cfg, profile, seed: (hashStr(`${cfg.seed}|${cfg.kind}|${cfg.targetId}|${i}`) & 0x7fffffff) || 1 }));
  }
  return aggregate(rs);
}

/** Tên lúc cuồng nộ bắt đầu, lấy từ boss-mechanics-lords-*.ts */
const FURY_NAMES = ['Mùa Khô', 'Bão Vĩnh Đông', 'Cát Cạn', 'Thủy Triều Chết', 'Lò Cháy Rụi', 'Đêm Không Sáng', 'Trời Hạ Thấp'];

function aggregate(rs) {
  const n = rs.length;
  const out = {
    n, win: mean(rs.map((r) => (r.win ? 1 : 0))), timeout: rs.filter((r) => r.timeout).length, steps: mean(rs.map((r) => r.steps)),
    heroTurns: mean(rs.map((r) => r.heroTurns)), enemyTurns: mean(rs.map((r) => r.enemyTurns)), maxSteps: Math.max(...rs.map((r) => r.steps)),
    hpLeft: mean(rs.filter((r) => r.win).map((r) => r.hpLeft)), bossHpLeft: mean(rs.filter((r) => !r.win).map((r) => r.bossHpLeft)), minutes: mean(rs.map((r) => r.ms)) / 60000,
    kept: mean(rs.map((r) => r.kept)), maxEnemySkip: Math.max(...rs.map((r) => r.maxEnemySkip)), maxPartyRun: Math.max(...rs.map((r) => r.maxPartyRun)),
    hitRatio: rs.reduce((a, r) => a + (r.hitRatio ?? 0), 0) / Math.max(1, rs.reduce((a, r) => a + (r.hits ?? 0), 0)), bigHits: rs.reduce((a, r) => a + (r.bigHits ?? 0), 0) / Math.max(1, rs.reduce((a, r) => a + (r.hits ?? 0), 0)),
    fury: mean(rs.map((r) => (Object.keys(r.mechFx).some((k) => FURY_NAMES.some((f) => k.endsWith(`|${f}!`))) ? 1 : 0))),
    beat: (() => { const b = rs.flatMap((r) => r.beatRatios ?? []).sort((x, y) => x - y); return { avg: mean(b), p95: b[Math.floor(b.length * 0.95)] ?? 0, max: b[b.length - 1] ?? 0 }; })(),
    oneMissCases: rs.flatMap((r) => r.oneMissCases ?? []).slice(0, 12), linkMax: rs.reduce((m, r) => { for (const [k, v] of Object.entries(r.linkMax ?? {})) m[k] = Math.max(m[k] ?? 0, v); return m; }, {}), turnMax: Math.max(0, ...rs.map((r) => r.turnMax ?? 0)), overTurns: rs.reduce((a, r) => a + (r.overTurns ?? 0), 0),
    fullKills: mean(rs.map((r) => r.fullKills ?? 0)), oneMissKills: rs.reduce((a, r) => a + (r.oneMissKills ?? 0), 0),
    turnShare: mean(rs.map((r) => r.enemyTurns / Math.max(1, r.heroTurns))),
    summons: mean(rs.map((r) => r.summons)), assaults: mean(rs.map((r) => r.assaults ?? 0)), assaultPart: mean(rs.map((r) => r.assaultPart ?? 0)), autoFallback: rs.reduce((a, r) => a + (r.autoFallback ?? 0), 0), autoErrors: rs.reduce((a, r) => a + (r.autoErrors ?? 0), 0),
    autoError: rs.find((r) => r.autoError)?.autoError,
    heroes: {}, skills: {}, choices: {}, mechFx: {},
  };
  for (const r of rs) {
    for (const [id, h] of Object.entries(r.heroes)) {
      const o = (out.heroes[id] ??= { dealt: 0, healed: 0, shield: 0, taken: 0, parry: 0, dodge: 0, turns: 0, dead: 0 });
      for (const k of Object.keys(o)) o[k] += h[k] / n;
    }
    for (const [id, m] of Object.entries(r.skills)) for (const [sid, c] of Object.entries(m)) { (out.skills[id] ??= {})[sid] = (out.skills[id][sid] ?? 0) + c; }
    for (const [k, c] of Object.entries(r.choices ?? {})) out.choices[k] = (out.choices[k] ?? 0) + c;
    for (const [k, c] of Object.entries(r.mechFx)) out.mechFx[k] = (out.mechFx[k] ?? 0) + c / n;
  }
  return out;
}

module.exports = {
  ROOT, defaultDist, loadShared, arg, mulberry, hashStr, mean, median, pct, SKILL_TIERS, INVEST, investAt, makeProfile, usableSkills, greedyPolicy,
  randomPolicy, counterPlan, applyRules, playBattle, playMany, aggregate, STEP_LIMIT, atWindow, ASSAULT_MS,
};
