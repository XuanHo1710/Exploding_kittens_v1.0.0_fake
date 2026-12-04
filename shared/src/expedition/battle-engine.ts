/**
 * Deterministic Active Turn-Based Combat Engine (`ExpeditionBattleEngine`):
 * - CTB Action Value turn order (`10000 / effectiveSpeed`), AP 0..9, vertical skill menu.
 * - Offensive Timed Hit (perfect / good / miss) + defensive Parry / Dodge, full-parry Counter Riposte.
 * - Break / Stagger gauge, multi-phase bosses, break shields.
 * - Statuses with stacks (buff / debuff / DoT / control), two-way elemental affinity (weak / resist).
 * - Mỗi Anh Hùng một cơ chế riêng (`hero-kits.ts`), mỗi địch một cơ chế riêng (`boss-mechanics.ts`), gọi qua hook.
 * - Skill tree modifiers (power / break / AP / extra beat / extra effects) and Charm effects.
 * - Enemy AI intents planned deterministically before each enemy turn (telegraph, targets, charge-up).
 * - Authoritative server replay verification (`replayAndVerifyBattle`).
 */

import { EXPEDITION_BOSSES_BY_ID, EXPEDITION_GATEKEEPERS_BY_ID, EXPEDITION_HEROES_BY_ID, EXPEDITION_SKILLS_BY_ID } from './catalog';
import { EXP_BALANCE, skillBreakMult, skillPowerMult } from './balance';
import { EXPEDITION_REALMS_BY_ID } from './catalog';
import { EXPEDITION_WILD_PACKS_BY_ID, makeMonsterTemplate } from './bestiary';
import { makeChampionTemplate } from './champions';
import { buildCharmLoadout } from './charms';
import {
  POISON,
  STATUS_DEFS,
  SKILL_KITS,
  affinityBreakMult,
  affinityDamageMult,
  affinityOf,
  type Affinity,
  type SkillEffect,
  type StatusId,
} from './combat-rules';
import { mechanicKeyOf, mechanicOf as baseMechanicOf } from './boss-mechanics';
import { callKin, traitOnFall, withMonsterTraits } from './boss-mechanics-wild';
import type { CastPlan, CastSummary, EncounterMechanic, EngineApi, HeroKit, HitPlan, HookCtx, IncomingPlan } from './combat-hooks';
import { planEnemyIntent, resolveAppliedStatus } from './enemy-ai';
import { heroKitOf } from './hero-kits';
import { applySurvivalToParty } from './survival';
import { ASSAULT_TUNING, ENEMY_TUNING, HERO_TUNING, difficultySnapshot, difficultyTuningOf, type DifficultyTuning } from './tuning';
import { computeHeroFinalStats, normalizeProfile, unlockedSkillIds } from './progression';
import { equipmentLimitFx } from './weapons';
import { Mulberry32 } from './rng';
export { autoPolicy, autoBattleAction, autoAssaultAction, AUTO_ASSAULT_SCORE } from './hero-auto';
import { collectTreeBonuses } from './skill-tree';
import {
  ELEMENT_ADVANTAGE,
  type BattleSessionState,
  type BattleSupply,
  type CombatSkillDefinition,
  type CombatantRuntime,
  type DefenseGrade,
  type ElementType,
  type EncounterKind,
  type EnemyMovePattern,
  type EnemyUnitTemplate,
  type ExpeditionProfile,
  type RealmMapId,
  type SkillHitBeat,
  type TimedHitGrade,
  type TurnActionRecord,
} from './types';

export { Mulberry32 };

export interface TurnResolutionEvent {
  kind:
    | 'skill_cast'
    | 'hit'
    | 'heal'
    | 'shield'
    | 'ap_grant'
    | 'dodge'
    | 'parry'
    | 'parry_counter'
    | 'break_stagger'
    | 'boss_phase_shift'
    | 'stagger_skip'
    | 'evade'
    | 'status_apply'
    | 'status_tick'
    | 'cleanse'
    | 'dispel'
    | 'detonate'
    | 'charge_gain'
    | 'charge_burst'
    | 'freeze'
    | 'charging'
    | 'charge_interrupt'
    | 'last_stand'
    | 'thorns'
    | 'death'
    /** sát thương từ cơ chế riêng (hero-kits / boss-mechanics) */
    | 'kit_hit'
    /** chữ nổi + hiệu ứng từ cơ chế riêng */
    | 'mech_fx'
    /** địch mới xuất hiện giữa trận: targetUid là đơn vị mới */
    | 'summon'
    /** Loạn Đả: actorUid là người cầm đầu, score 0..100 */
    | 'assault';
  actorUid: string;
  targetUid?: string;
  skillNameVi?: string;
  amount?: number;
  breakAdded?: number;
  grade?: TimedHitGrade | DefenseGrade;
  isWeakness?: boolean;
  isCrit?: boolean;
  affinity?: Affinity;
  phaseTitleVi?: string;
  statusId?: string;
  stacks?: number;
  /** chữ nổi của cơ chế riêng */
  labelVi?: string;
  /** khoá hiệu ứng của cơ chế riêng (client tra bảng để vẽ) */
  fxKey?: string;
  /** điểm Loạn Đả */
  score?: number;
}

const S = EXP_BALANCE.status;
/** con đầu đàn ở ô `elite` của khu con to khoẻ hơn chừng này (đợt 014: hạ từ 1,25 vì nó có thêm một tính chất) */
const ELITE_LEAD_SCALE = 1.15;

/** Cơ chế riêng của đơn vị, đã gộp luật tính chất quái (đợt 014, boss-mechanics-wild.ts). */
function mechanicOf(u: CombatantRuntime): EncounterMechanic | undefined {
  return withMonsterTraits(u, baseMechanicOf(u));
}
/** chiêu chung của bầy: con phụ bị lùi chừng này vòng lượt; bị đỡ trọn thì tăng chừng này thanh Phá Thế */
const PACK_TIRED = 0.35;
const PACK_PARRY_BREAK = 0.15;
/** số địch còn sống tối đa cùng lúc trên sân */
export const MAX_LIVE_ENEMIES = 5;

export function clampAp(ap: number): number {
  return Math.max(0, Math.min(9, Math.round(ap)));
}

// ---------------------------------------------------------------- status helpers

export function stacksOf(u: CombatantRuntime, id: StatusId): number {
  return u.statuses?.find((s) => s.id === id)?.stacks ?? 0;
}

function removeStatus(u: CombatantRuntime, id: StatusId): void {
  if (u.statuses) u.statuses = u.statuses.filter((s) => s.id !== id);
}

function fx(u: CombatantRuntime, key: string): number {
  return u.charmFx?.[key] ?? 0;
}

export function effAtk(u: CombatantRuntime): number {
  const m = 1 + S.atkUp * stacksOf(u, 'atk_up') - S.atkDown * stacksOf(u, 'atk_down');
  return u.atk * Math.max(0.4, m) * (u.hp < u.maxHp * .6 ? 1 + fx(u, 'low_atk_60') : 1);
}

export function effDef(u: CombatantRuntime): number {
  const m = 1 + S.defUp * stacksOf(u, 'def_up') - S.defDown * stacksOf(u, 'def_down');
  return Math.max(0, u.def * Math.max(0.2, m));
}

export function effectiveSpeed(u: CombatantRuntime): number {
  let mult = u.spdBuffTurns > 0 ? 1.25 : 1.0;
  mult += S.haste * stacksOf(u, 'haste') - S.slow * stacksOf(u, 'slow') - S.frostbiteSlow * stacksOf(u, 'frostbite');
  return Math.max(20, Math.round(u.spd * Math.max(0.4, mult)));
}

function debuffCount(u: CombatantRuntime): number {
  return (u.statuses ?? []).filter((s) => STATUS_DEFS[s.id as StatusId]?.kind === 'debuff').length;
}

export function computeTurnOrderPreview(combatants: readonly CombatantRuntime[], count = 8, activeUid?: string): string[] {
  const alive = combatants.filter((c) => c.alive);
  if (!alive.length) return [];
  const sim = alive.map((c) => ({ uid: c.unitUid, av: c.unitUid === activeUid ? -1 : c.actionValue, spd: effectiveSpeed(c) }));
  const order: string[] = [];
  for (let i = 0; i < count; i++) {
    sim.sort((a, b) => a.av - b.av || b.spd - a.spd || a.uid.localeCompare(b.uid));
    const next = sim[0];
    const elapsed = Math.max(0, next.av);
    for (const s of sim) s.av = Math.max(0, s.av - elapsed);
    order.push(next.uid);
    next.av = Math.round(10000 / next.spd);
  }
  return order;
}

function advanceToNextActor(session: BattleSessionState): CombatantRuntime | undefined {
  const alive = session.combatants.filter((c) => c.alive);
  if (!alive.length) return undefined;
  alive.sort((a, b) => a.actionValue - b.actionValue || effectiveSpeed(b) - effectiveSpeed(a));
  const actor = alive[0];
  const delta = Math.max(0, actor.actionValue);
  for (const c of alive) {
    c.actionValue = Math.max(0, c.actionValue - delta);
  }
  session.activeActorUid = actor.unitUid;
  session.turnOrderPreview = computeTurnOrderPreview(session.combatants, 8, actor.unitUid);
  session.state = actor.side === 'party' ? 'PLAYER_MENU_SELECT' : 'ENEMY_TELEGRAPH';
  session.enemyIntent = actor.side === 'enemy' ? planEnemyIntent(session, actor) : null;
  return actor;
}

// ---------------------------------------------------------------- session creation

function enemyUnit(e: EnemyUnitTemplate, idx: number, prefix = 'enemy'): CombatantRuntime {
  const dir = e.spriteDir ?? 'gatekeepers';
  const k = EXP_BALANCE.enemy;
  const hp = Math.round(e.maxHp * (e.isMinion ? k.minionHp : k.gatekeeperHp));
  const atk = Math.round(e.atk * (e.isMinion ? k.minionAtk : k.gatekeeperAtk));
  return tuneUnit({
    unitUid: `${prefix}_${idx}_${e.enemyId}`,
    side: 'enemy',
    templateId: e.enemyId,
    nameVi: e.nameVi,
    element: e.element,
    weakness: e.weakness,
    resists: e.resists,
    hp,
    maxHp: hp,
    atk,
    def: Math.round(e.def * k.def),
    spd: e.spd,
    critRate: 0.08,
    critDmg: 1.4,
    ap: 0,
    breakGauge: 0,
    maxBreak: e.maxBreak,
    staggerTurns: 0,
    shieldHp: 0,
    spdBuffTurns: 0,
    vulnDebuffTurns: 0,
    actionValue: Math.round(10000 / e.spd) + idx * 37,
    phaseIndex: 1,
    breakShieldActive: false,
    alive: true,
    statuses: [],
    spriteRef: `units/${dir}/${e.spriteKey}-battle.png`,
    isMinion: Boolean(e.isMinion),
    aiStyle: e.aiStyle ?? 'brute',
    aiCooldowns: {},
    signatureMove: e.isMinion ? undefined : { nameVi: e.attackNameVi, hitBeatsMs: e.hitBeatsMs, powerMult: e.hitPowerMult },
    ...(e.traits?.length ? { traits: [...e.traits] } : {}),
  }, ENEMY_TUNING[mechanicKeyOf(e.enemyId)]);
}

function applyDifficulty(u: CombatantRuntime, d: DifficultyTuning): void {
  u.atk = Math.round(u.atk * d.atk);
  u.maxHp = Math.max(1, Math.round(u.maxHp * d.hp));
  u.hp = u.maxHp;
  if (d.spd === 1) return;
  // thang lượt tính từ tốc độ, nên đổi tốc độ thì dời lượt đầu theo cùng tỉ lệ
  const before = u.spd;
  u.spd = Math.round(before * d.spd);
  u.actionValue = Math.round(u.actionValue * before / u.spd);
}

function tuneUnit(u: CombatantRuntime, t: (typeof ENEMY_TUNING)[string] | undefined): CombatantRuntime {
  if (!t) return u;
  const hpRatio = u.hp / u.maxHp;
  u.maxHp = Math.max(1, Math.round(u.maxHp * (t.hp ?? 1)));
  u.hp = Math.max(1, Math.round(u.maxHp * hpRatio));
  u.atk = Math.round(u.atk * (t.atk ?? 1));
  u.def = Math.round(u.def * (t.def ?? 1));
  u.spd = Math.round(u.spd * (t.spd ?? 1));
  u.maxBreak = Math.round(u.maxBreak * (t.maxBreak ?? 1));
  if (t.dmg !== undefined) u.dmgTune = t.dmg;
  return u;
}

// ---------------------------------------------------------------- cơ chế riêng (hook)

/** Đơn vị đang xử lý onHurt do api.damage (chống gọi vòng). Rỗng giữa hai lệnh. */
const hurtLock = new Set<CombatantRuntime>();
/** Đẩy / kéo lượt của chính người đang hành động: cộng vào sau khi lượt kết thúc (actionValue của họ lúc đó mới được đặt lại). */
const pendingShift = new WeakMap<CombatantRuntime, number>();
/** Ai vừa kết liễu đơn vị này (kể cả bằng phản đòn, gai, tàn ảnh nổ chậm). */
const killedBy = new WeakMap<CombatantRuntime, CombatantRuntime>();

function makeCtx(session: BattleSessionState, events: TurnResolutionEvent[], rng: Mulberry32): HookCtx {
  const ctx = { session, events, rng } as HookCtx;
  // sát thương dồn từ cơ chế địch (đỡ thay, tơ nối) trong một lượt: cộng dồn rồi mới áp trần, để không lách luật trần mỗi nhịp
  const linkedTaken = new Map<string, number>();
  const api: EngineApi = {
    stacks: stacksOf,
    effAtk,
    effDef,
    party: () => session.combatants.filter((c) => c.side === 'party' && c.alive),
    enemies: () => session.combatants.filter((c) => c.side === 'enemy' && c.alive),
    damage(target, amount, source, label) {
      if (!target.alive || amount <= 0) return 0;
      if (target.side === 'party' && source.side === 'enemy') {
        const used = linkedTaken.get(target.unitUid) ?? 0;
        amount = Math.min(amount, Math.max(0, target.maxHp * difficultyTuningOf(session).beatCap - used));
        if (amount <= 0) return 0;
        linkedTaken.set(target.unitUid, used + amount);
      }
      const dealt = applyDamageToUnit(target, amount, events, source);
      events.push({ kind: 'kit_hit', actorUid: source.unitUid, targetUid: target.unitUid, amount: dealt, labelVi: label });
      if (target.side === 'party') {
        wardAfterFall(session, target);
        // cơ chế địch gây sát thương cũng tính là bị thương; khoá lồng nhau để hook không gọi vòng lại chính nó
        if (source.side === 'enemy' && dealt > 0 && target.alive && !hurtLock.has(target)) {
          hurtLock.add(target);
          try {
            kitOf(target)?.onHurt?.(ctx, target, source, dealt);
            for (const mate of session.combatants) {
              if (mate.side === 'party' && mate.alive && mate !== target) kitOf(mate)?.onAllyHurt?.(ctx, mate, target, source, dealt);
            }
          } finally { hurtLock.delete(target); }
        }
      }
      return dealt;
    },
    heal(target, amount, source) {
      if (!target.alive) return 0;
      const real = Math.max(0, Math.min(target.maxHp - target.hp, Math.round(amount)));
      target.hp += real;
      if (real > 0) events.push({ kind: 'heal', actorUid: source.unitUid, targetUid: target.unitUid, amount: real });
      return real;
    },
    shield(target, amount, source) {
      if (!target.alive) return;
      const sh = Math.max(0, Math.round(amount));
      target.shieldHp = Math.min(target.maxHp, target.shieldHp + sh);
      events.push({ kind: 'shield', actorUid: source.unitUid, targetUid: target.unitUid, amount: sh });
    },
    status: (target, id, stacks, turns, source) => applyStatus(session, target, id, stacks, turns, source, events),
    removeStatus,
    cleanse: (target, source) => cleanseUnit(target, source, events),
    addAp(u, n) {
      const before = u.ap;
      u.ap = clampAp(u.ap + n);
      if (u.ap !== before) events.push({ kind: 'ap_grant', actorUid: u.unitUid, targetUid: u.unitUid, amount: u.ap - before });
    },
    addCharge: (u, n) => gainCharge(ctx, u, n),
    addBreak(target, n, source) {
      if (!target.alive || target.staggerTurns > 0 || target.side === source.side) return;
      target.breakGauge = Math.max(0, Math.min(target.maxBreak, target.breakGauge + Math.round(n)));
      if (target.breakGauge >= target.maxBreak) triggerStagger(session, target, source, events, rng);
    },
    stagger: (target, source) => {
      if (target.alive && target.staggerTurns === 0) triggerStagger(session, target, source, events, rng);
    },
    shiftTurn(u, rounds) {
      if (!u.alive) return;
      const delta = Math.round((10000 / effectiveSpeed(u)) * rounds);
      if (u.unitUid === session.activeActorUid && session.state !== 'INIT_SCENE') pendingShift.set(u, (pendingShift.get(u) ?? 0) + delta);
      else u.actionValue = Math.max(0, u.actionValue + delta);
    },
    summon(template, by, opts) {
      if (session.combatants.filter((c) => c.side === 'enemy' && c.alive).length >= MAX_LIVE_ENEMIES) return undefined;
      session.summonSeq = (session.summonSeq ?? 0) + 1;
      const u = enemyUnit(template, 0, `summon${session.summonSeq}`);
      // con gọi ra / tách ra không mang tính chất (không tách tiếp, không nổ tiếp)
      delete u.traits;
      u.isSummon = !opts?.countsForVictory;
      u.summonerUid = by.unitUid;
      applyDifficulty(u, difficultyTuningOf(session));
      if (opts?.hpRatio) u.hp = Math.max(1, Math.round(u.maxHp * opts.hpRatio));
      u.actionValue = Math.round(10000 / effectiveSpeed(u));
      session.combatants.push(u);
      events.push({ kind: 'summon', actorUid: by.unitUid, targetUid: u.unitUid, labelVi: u.nameVi });
      mechanicOf(u)?.onBattleStart?.(ctx, u);
      return u;
    },
    emit(actor, target, labelVi, fxKey, amount) {
      events.push({ kind: 'mech_fx', actorUid: actor.unitUid, targetUid: target.unitUid, labelVi, fxKey, amount });
    },
  };
  ctx.api = api;
  return ctx;
}

function kitOf(u: CombatantRuntime): HeroKit | undefined {
  return u.side === 'party' ? heroKitOf(u.templateId) : undefined;
}

/**
 * Báo cho cả hai phe khi có người ngã. Mỗi đơn vị đúng một lần cho mỗi lần ngã.
 * Lặp tới khi không còn ai ngã thêm, vì chính các hook này có thể hạ người khác. `deadBefore` = đã ngã từ trước lượt này.
 */
function notifyFalls(ctx: HookCtx, deadBefore: Set<string>): void {
  for (let guard = 0; guard < 24; guard++) {
    const fallen = ctx.session.combatants.find((c) => !c.alive && !deadBefore.has(c.unitUid));
    if (!fallen) return;
    deadBefore.add(fallen.unitUid);
    const killer = killedBy.get(fallen);
    kitOf(fallen)?.onFall?.(ctx, fallen);
    for (const u of [...ctx.session.combatants]) {
      if (!u.alive || u === fallen) continue;
      if (u.side === 'party') {
        const kit = kitOf(u);
        if (fallen.side === 'party') kit?.onAllyFall?.(ctx, u, fallen);
        else kit?.onEnemyFall?.(ctx, u, fallen, killer === u);
      } else if (fallen.side === 'enemy') {
        mechanicOf(u)?.onAllyFall?.(ctx, u, fallen);
      }
    }
    // tính chất của chính con vừa ngã (Phân Thân, Dễ Nổ, Đầu Đàn)
    if (fallen.side === 'enemy') traitOnFall(ctx, fallen);
  }
}

function deadSet(session: BattleSessionState): Set<string> {
  return new Set(session.combatants.filter((c) => !c.alive).map((c) => c.unitUid));
}

export function createBattleSession(params: {
  battleId: string;
  battleSeed: number;
  profile: ExpeditionProfile;
  encounterKind: EncounterKind;
  targetId: string;
  mapId: RealmMapId;
}): BattleSessionState {
  const { battleId, battleSeed, encounterKind, targetId, mapId } = params;
  const profile = normalizeProfile(params.profile);
  const partyIds = [...new Set(profile.activeParty)].filter((id) => profile.heroes[id] && EXPEDITION_HEROES_BY_ID[id]).slice(0, 4);
  const reserveIds = [...new Set(profile.reserveParty ?? [])].filter((id) => !partyIds.includes(id) && profile.heroes[id] && EXPEDITION_HEROES_BY_ID[id]).slice(0, 4);
  if (!partyIds.length) throw new Error('Đội hình ra trận phải có ít nhất 1 Anh Hùng.');

  const partyUnits: CombatantRuntime[] = [...partyIds, ...reserveIds].map((heroId, idx) => {
    const def = EXPEDITION_HEROES_BY_ID[heroId];
    const inst = profile.heroes[heroId];
    const st = computeHeroFinalStats(def, inst, profile.inventory, profile.charms);
    const finalSpd = st.spd + (heroKitOf(heroId)?.speedBonus ?? 0);
    const tree = collectTreeBonuses(inst);
    const charms = buildCharmLoadout(inst.charmIds ?? [], profile.charms);
    // buff phá giới hạn của vũ khí / giáp (+7 / +10 / +15) cộng chung vào hiệu ứng trận
    for (const [k, v] of Object.entries(equipmentLimitFx(heroId, profile.inventory))) {
      const fxMap = charms.fx as Record<string, number>;
      fxMap[k] = (fxMap[k] ?? 0) + v;
    }
    const u: CombatantRuntime = {
      unitUid: `hero_${idx}_${heroId}`,
      side: 'party',
      templateId: heroId,
      nameVi: def.nameVi,
      element: def.element,
      role: def.role,
      hp: st.hp,
      maxHp: st.hp,
      atk: st.atk,
      def: st.def,
      spd: finalSpd,
      critRate: st.critRate,
      critDmg: st.critDmg,
      eva: st.eva,
      skillLevels: { ...inst.skillLevels },
      unlockedSkillIds: unlockedSkillIds(def, inst.level),
      equippedSkillIds: inst.equippedSkillIds,
      ap: clampAp(3 + (charms.fx.start_ap ?? 0)),
      breakGauge: 0,
      maxBreak: 100,
      staggerTurns: 0,
      shieldHp: Math.round(st.hp * (charms.fx.start_shield ?? 0)),
      wardHits: charms.fx.opening_ward ?? 0,
      spdBuffTurns: 0,
      vulnDebuffTurns: 0,
      actionValue: Math.round((10000 / finalSpd) * (1 - Math.min(0.8, charms.fx.first_strike ?? 0))),
      phaseIndex: 1,
      breakShieldActive: false,
      alive: true,
      statuses: [],
      kit: { perks: tree.perks, basicGain: tree.chargeBasic, startGain: tree.startCharge + (charms.fx.start_charge ?? 0) },
      skillMods: tree.skillMods,
      charmFx: charms.fx as Record<string, number>,
      basicStatuses: charms.basicStatuses,
      imbue: charms.imbue,
      lastStandUsed: false,
      spriteRef: `units/heroes/${heroId}-battle.png`,
    };
    if (charms.fx.start_regen) u.statuses!.push({ id: 'regen', stacks: 1, turns: Math.round(charms.fx.start_regen) });
    return tuneUnit(u, HERO_TUNING[heroId]);
  });
  applySurvivalToParty(profile, partyUnits);

  const enemyUnits: CombatantRuntime[] = [];
  if (encounterKind === 'gatekeeper') {
    const gk = EXPEDITION_GATEKEEPERS_BY_ID[targetId];
    if (!gk || gk.mapId !== mapId) throw new Error('Chốt Quái Gác Cổng không hợp lệ.');
    gk.enemies.forEach((e, idx) => enemyUnits.push(enemyUnit(e, idx)));
  } else if (encounterKind === 'wild') {
    const pack = EXPEDITION_WILD_PACKS_BY_ID[targetId];
    if (!pack || pack.mapId !== mapId) throw new Error('Đàn quái không hợp lệ.');
    const tier = EXPEDITION_REALMS_BY_ID[mapId]?.order ?? 1;
    if (pack.championUnitIds) pack.championUnitIds.forEach((id, idx) => enemyUnits.push(enemyUnit(makeChampionTemplate(id, tier), idx, 'champion')));
    else {
      pack.monsterIds.forEach((mid, idx) => {
        // con đầu đàn tinh anh: to hơn và có thêm một tính chất (tất định theo id đàn)
        const lead = pack.elite && idx === 0 ? { scale: ELITE_LEAD_SCALE, traits: pack.eliteTrait ? [pack.eliteTrait] : [] } : undefined;
        enemyUnits.push(enemyUnit(makeMonsterTemplate(mid, tier, lead), idx, 'wild'));
      });
    }
  } else {
    const boss = EXPEDITION_BOSSES_BY_ID[targetId];
    if (!boss || boss.mapId !== mapId) throw new Error('Đại Trùm không hợp lệ.');
    const p1 = boss.phases[0];
    const k = EXP_BALANCE.enemy;
    const bossHp = Math.round(boss.maxHp * k.bossHp);
    enemyUnits.push(tuneUnit({
      unitUid: `boss_0_${boss.bossId}`,
      side: 'enemy',
      templateId: boss.bossId,
      nameVi: boss.nameVi,
      element: boss.element,
      weakness: boss.weakness,
      resists: [boss.element],
      hp: bossHp,
      maxHp: bossHp,
      atk: Math.round(boss.atk * k.bossAtk),
      def: Math.round(boss.def * k.def),
      spd: boss.spd,
      critRate: 0.12,
      critDmg: 1.5,
      ap: 0,
      breakGauge: 0,
      maxBreak: boss.maxBreak,
      staggerTurns: 0,
      shieldHp: 0,
      spdBuffTurns: 0,
      vulnDebuffTurns: 0,
      actionValue: Math.round(10000 / boss.spd),
      phaseIndex: 1,
      breakShieldActive: Boolean(p1?.breakShieldActive),
      alive: true,
      statuses: [],
      spriteRef: `units/bosses/${boss.spriteKey}-battle.png`,
      isBoss: true,
      aiStyle: 'brute',
      aiCooldowns: {},
    }, ENEMY_TUNING[boss.bossId]));
  }

  const diff = difficultySnapshot(profile);
  for (const enemy of enemyUnits) applyDifficulty(enemy, difficultyTuningOf(diff));
  const session: BattleSessionState = {
    battleId,
    battleSeed,
    mapId,
    encounterKind,
    targetId,
    ...diff,
    state: 'INIT_SCENE',
    round: 1,
    combatants: [...partyUnits.slice(0, partyIds.length), ...enemyUnits],
    reserves: partyUnits.slice(partyIds.length),
    supplies: { ...(profile.supplies ?? { tonic: 2, spark: 1, revive: 1 }) },
    turnOrderPreview: [],
    activeActorUid: '',
    bossMoveCursor: 0,
    createdAt: Date.now(),
    enemyIntent: null,
  };

  // cơ chế riêng được đặt trạng thái đầu trận bằng rng tách khỏi rng của trận (client và server cùng nhận phiên này từ server)
  const startCtx = makeCtx(session, [], new Mulberry32((battleSeed ^ 0x5f356495) >>> 0));
  for (const u of [...session.combatants, ...(session.reserves ?? [])]) {
    if (u.side === 'party') {
      kitOf(u)?.onBattleStart?.(startCtx, u);
      // bùa, cây kỹ năng: vào trận đã có sẵn nguồn lực riêng
      gainCharge(startCtx, u, Number(u.kit?.startGain ?? 0));
    } else mechanicOf(u)?.onBattleStart?.(startCtx, u);
  }

  advanceToNextActor(session);
  return session;
}

// ---------------------------------------------------------------- skill resolution (shared with client UI)

export interface ResolvedSkill {
  skill: CombatSkillDefinition;
  apCost: number;
  power: number;
  brk: number;
  hits: SkillHitBeat[];
  effects: SkillEffect[];
  element: ElementType;
}

/**
 * Kỹ năng sau khi áp cơ chế riêng (`HeroKit.shape`), cây kỹ năng và bùa: AP, phạm vi, nhịp đánh, hiệu ứng.
 * `skill` trả về đã mang hình dạng lúc này; client lấy nhịp và phạm vi từ đây, không lấy thẳng từ danh mục.
 */
export function resolveSkillFor(actor: CombatantRuntime, baseSkill: CombatSkillDefinition, choice?: string): ResolvedSkill {
  const mod = actor.skillMods?.[baseSkill.skillId];
  const shaped = actor.side === 'party' ? heroKitOf(actor.templateId)?.shape?.(actor, baseSkill, choice) : undefined;
  const { effects: shapedEffects, ...shapeDef } = shaped ?? {};
  const skill: CombatSkillDefinition = shaped ? { ...baseSkill, ...shapeDef } : baseSkill;
  const hits: SkillHitBeat[] = skill.hits.map((h) => ({ ...h }));
  const offensive = skill.targetScope === 'single_enemy' || skill.targetScope === 'all_enemies';
  if (mod?.extraHit && offensive && hits.length) {
    const totalPow = hits.reduce((s, h) => s + h.powerMult, 0);
    const avgBrk = hits.reduce((s, h) => s + h.breakDamage, 0) / hits.length;
    const last = hits[hits.length - 1];
    hits.push({ powerMult: +(totalPow * mod.extraHit).toFixed(2), breakDamage: Math.round(avgBrk), timedHitOffsetMs: last.timedHitOffsetMs + 240 });
  }
  const apCost = skill.apCost > 0 ? Math.max(1, skill.apCost + (mod?.ap ?? 0)) : 0;
  return {
    skill,
    apCost,
    power: 1 + (mod?.power ?? 0),
    brk: 1 + (mod?.brk ?? 0),
    hits,
    effects: [...(shapedEffects ?? SKILL_KITS[skill.skillId]?.effects ?? []), ...((mod?.effects as SkillEffect[] | undefined) ?? [])],
    element: skill.slotKind === 'basic' && actor.imbue ? actor.imbue : skill.element,
  };
}

/** AP thật phải trả cho chiêu (cây kỹ năng + cơ chế riêng). HUD và engine cùng dùng hàm này. */
export function skillApCost(actor: CombatantRuntime, skill: CombatSkillDefinition, choice?: string): number {
  const base = resolveSkillFor(actor, skill, choice).apCost;
  const delta = (actor.side === 'party' ? heroKitOf(actor.templateId)?.apCostDelta?.(actor, skill, choice) : 0) ?? 0;
  return base <= 0 && delta <= 0 ? 0 : Math.max(0, base + delta);
}

// ---------------------------------------------------------------- core helpers

function applyDamageToUnit(target: CombatantRuntime, rawDmg: number, events?: TurnResolutionEvent[], source?: CombatantRuntime): number {
  if ((target.wardHits ?? 0) > 0) {
    target.wardHits = (target.wardHits ?? 0) - 1;
    return 0;
  }
  let dmg = Math.max(1, Math.round(rawDmg));
  if (target.shieldHp > 0) {
    const absorbed = Math.min(target.shieldHp, dmg);
    target.shieldHp -= absorbed;
    dmg -= absorbed;
  }
  if (target.side === 'party' && target.hp - dmg <= 0 && fx(target, 'last_stand') > 0 && !target.lastStandUsed) {
    target.lastStandUsed = true;
    const dealt = target.hp - 1;
    target.hp = 1;
    events?.push({ kind: 'last_stand', actorUid: target.unitUid, targetUid: target.unitUid });
    return dealt;
  }
  // khoá giai đoạn Trùm: một lượt đánh không thể vượt qua mốc máu của giai đoạn kế (Trùm phải đổi giai đoạn trước)
  if (target.isBoss && target.side === 'enemy') {
    const next = EXPEDITION_BOSSES_BY_ID[target.templateId]?.phases
      .filter((p) => p.phaseIndex > target.phaseIndex)
      .sort((a, b) => b.hpThresholdRatio - a.hpThresholdRatio)[0];
    if (next) {
      const floor = Math.floor(target.maxHp * next.hpThresholdRatio);
      dmg = Math.min(dmg, Math.max(0, target.hp - floor));
    }
  }
  target.hp = Math.max(0, target.hp - dmg);
  if (target.hp === 0 && target.alive && fx(target, 'revive_once') && !target.reviveCharmUsed) {
    target.hp = Math.max(1, Math.round(target.maxHp * fx(target, 'revive_once')));
    target.reviveCharmUsed = true;
    events?.push({ kind: 'last_stand', actorUid: target.unitUid, targetUid: target.unitUid });
    return dmg;
  }
  if (target.hp > 0 && target.hp < target.maxHp * .3 && fx(target, 'low_ward') && !target.lowWardUsed) {
    target.wardHits = (target.wardHits ?? 0) + 1;
    target.lowWardUsed = true;
  }
  if (target.hp === 0 && target.alive) {
    target.alive = false;
    target.statuses = [];
    if (source) killedBy.set(target, source); else killedBy.delete(target);
    events?.push({ kind: 'death', actorUid: target.unitUid, targetUid: target.unitUid });
  }
  return dmg;
}

function wardAfterFall(session: BattleSessionState, fallen: CombatantRuntime): void {
  if (fallen.side !== 'party' || fallen.alive) return;
  for (const ally of session.combatants) {
    if (ally.side === 'party' && ally.alive && fx(ally, 'fall_ward')) ally.wardHits = (ally.wardHits ?? 0) + 1;
  }
}

/** Cộng nguồn lực riêng. Kit tự quy đổi `n` trong onCharge. */
function gainCharge(ctx: HookCtx, u: CombatantRuntime, n: number): void {
  if (u.side !== 'party' || n <= 0 || !u.alive) return;
  kitOf(u)?.onCharge?.(ctx, u, n);
  ctx.events.push({ kind: 'charge_gain', actorUid: u.unitUid, amount: n });
}

/** Áp một trạng thái (có cộng dồn). Trả về true nếu áp thành công. */
function applyStatus(
  session: BattleSessionState,
  target: CombatantRuntime,
  id: StatusId,
  stacks: number,
  turns: number,
  source: CombatantRuntime,
  events: TurnResolutionEvent[],
): boolean {
  if (!target.alive) return false;
  let sid: StatusId = id;
  let st = stacks;
  if (sid === 'stun' && target.isBoss) {
    sid = 'slow';
    st = 2;
  }
  const def = STATUS_DEFS[sid];
  if (!def) return false;
  target.statuses ??= [];
  const extraTurns = source.side === 'party' ? Math.round(fx(source, 'status_turns')) : 0;
  const t = Math.max(1, turns + extraTurns);
  let power = effAtk(source) * (1 + fx(source, 'dot_power'));
  if (sid === 'burn' || sid === 'bleed' || sid === 'poison') power = Math.round(power);
  const fresh = target.unitUid === session.activeActorUid;
  const cur = target.statuses.find((s) => s.id === sid);
  if (cur) {
    cur.stacks = Math.min(def.maxStacks, cur.stacks + st);
    cur.turns = Math.max(cur.turns, t);
    cur.power = Math.max(cur.power ?? 0, power);
    if (fresh) cur.fresh = true;
  } else {
    target.statuses.push({ id: sid, stacks: Math.min(def.maxStacks, st), turns: t, power, ...(fresh ? { fresh: true } : {}) });
  }
  events.push({ kind: 'status_apply', actorUid: source.unitUid, targetUid: target.unitUid, statusId: sid, stacks: stacksOf(target, sid) });

  // Tê Cóng đủ tầng -> Đóng Băng
  if (sid === 'frostbite' && stacksOf(target, 'frostbite') >= S.freezeAtStacks) {
    removeStatus(target, 'frostbite');
    if (target.isBoss) {
      applyStatus(session, target, 'slow', 2, 2, source, events);
    } else {
      target.statuses.push({ id: 'stun', stacks: 1, turns: 1 });
      if (target.aiCharging) {
        target.aiCharging = undefined;
        events.push({ kind: 'charge_interrupt', actorUid: source.unitUid, targetUid: target.unitUid });
      }
    }
    events.push({ kind: 'freeze', actorUid: source.unitUid, targetUid: target.unitUid });
  }
  if (sid === 'stun' && target.aiCharging) {
    target.aiCharging = undefined;
    events.push({ kind: 'charge_interrupt', actorUid: source.unitUid, targetUid: target.unitUid });
  }
  return true;
}

function triggerStagger(session: BattleSessionState, tgt: CombatantRuntime, by: CombatantRuntime, events: TurnResolutionEvent[], rng: Mulberry32): void {
  tgt.staggerTurns = 1;
  tgt.breakShieldActive = false;
  if (tgt.side === 'enemy') tgt.assaultOpen = true;
  tgt.actionValue += Math.round(5000 / effectiveSpeed(tgt));
  events.push({ kind: 'break_stagger', actorUid: by.unitUid, targetUid: tgt.unitUid });
  if (tgt.aiCharging) {
    tgt.aiCharging = undefined;
    events.push({ kind: 'charge_interrupt', actorUid: by.unitUid, targetUid: tgt.unitUid });
  }
  mechanicOf(tgt)?.onStaggered?.(makeCtx(session, events, rng), tgt, by);
}

function checkBossPhaseTransitions(session: BattleSessionState, events: TurnResolutionEvent[], rng: Mulberry32): void {
  if (session.encounterKind !== 'boss') return;
  const bossDef = EXPEDITION_BOSSES_BY_ID[session.targetId];
  const bossUnit = session.combatants.find((c) => c.side === 'enemy' && c.alive && c.isBoss);
  if (!bossDef || !bossUnit) return;

  const hpRatio = bossUnit.hp / bossUnit.maxHp;
  for (const ph of bossDef.phases) {
    if (ph.phaseIndex > bossUnit.phaseIndex && hpRatio <= ph.hpThresholdRatio) {
      const prevPhase = bossUnit.phaseIndex;
      bossUnit.phaseIndex = ph.phaseIndex;
      const prevMult = bossDef.phases.find((p) => p.phaseIndex === prevPhase)?.atkMult ?? 1;
      const prevSpd = bossDef.phases.find((p) => p.phaseIndex === prevPhase)?.spdBonus ?? 0;
      bossUnit.atk = Math.round((bossUnit.atk / prevMult) * ph.atkMult);
      bossUnit.spd = bossUnit.spd - prevSpd + ph.spdBonus;
      bossUnit.breakShieldActive = Boolean(ph.breakShieldActive);
      if (ph.shiftElement) {
        bossUnit.element = ph.shiftElement;
        bossUnit.resists = [ph.shiftElement];
      }
      events.push({
        kind: 'boss_phase_shift',
        actorUid: bossUnit.unitUid,
        phaseTitleVi: ph.phaseTitleVi,
      });
      mechanicOf(bossUnit)?.onPhase?.(makeCtx(session, events, rng), bossUnit, ph.phaseIndex);
    }
  }
}

function evaluateEndState(session: BattleSessionState): void {
  const anyPartyAlive = session.combatants.some((c) => c.side === 'party' && c.alive);
  const anyEnemyAlive = session.combatants.some((c) => c.side === 'enemy' && c.alive && !c.isSummon);
  if (!anyEnemyAlive) {
    session.state = 'VICTORY';
    session.enemyIntent = null;
  } else if (!anyPartyAlive) {
    const substitutes = session.reserves?.splice(0) ?? [];
    if (!substitutes.length) {
      session.state = 'DEFEAT';
      session.enemyIntent = null;
    } else {
      session.combatants = [...substitutes, ...session.combatants.filter((unit) => unit.side === 'enemy')];
      session.round += 1;
      advanceToNextActor(session);
    }
  } else {
    session.round += 1;
    advanceToNextActor(session);
  }
}

/** Đòn kẻ địch đang tới lượt sẽ dùng (đã chốt ý đồ). */
export function getActiveEnemyMove(session: BattleSessionState): EnemyMovePattern {
  const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
  if (session.enemyIntent && session.enemyIntent.actorUid === session.activeActorUid) return session.enemyIntent.move;
  if (actor && actor.side === 'enemy') {
    session.enemyIntent = planEnemyIntent(session, actor);
    return session.enemyIntent.move;
  }
  return { moveId: 'none', nameVi: '—', telegraphVi: '', targetScope: 'single', hitBeatsMs: [], powerMult: 0, beamStyle: 'slash' };
}

/** Ai đang bị nhắm trong lượt địch hiện tại. */
export function getEnemyIntentTargets(session: BattleSessionState): string[] {
  getActiveEnemyMove(session);
  return session.enemyIntent?.targetUids ?? [];
}

/** A party slot can be swapped only with an ally whose turn also precedes the next enemy. */
export function selectablePartyActors(session: BattleSessionState): CombatantRuntime[] {
  const scheduled = session.combatants.find((unit) => unit.unitUid === session.activeActorUid && unit.alive);
  if (session.state !== 'PLAYER_MENU_SELECT' || scheduled?.side !== 'party') return [];
  const enemyTime = Math.min(...session.combatants.filter((unit) => unit.side === 'enemy' && unit.alive).map((unit) => unit.actionValue));
  return [scheduled, ...session.combatants.filter((unit) => unit !== scheduled && unit.side === 'party' && unit.alive
    && unit.actionValue < enemyTime && unit.staggerTurns === 0 && stacksOf(unit, 'stun') === 0)];
}

function endOfTurnTick(actor: CombatantRuntime): void {
  if (actor.spdBuffTurns > 0) actor.spdBuffTurns -= 1;
  if (actor.vulnDebuffTurns > 0) actor.vulnDebuffTurns -= 1;
  if (actor.statuses?.length) {
    for (const s of actor.statuses) {
      if (s.fresh) delete s.fresh;
      else s.turns -= 1;
    }
    actor.statuses = actor.statuses.filter((s) => s.turns > 0 && s.stacks > 0);
  }
  if (actor.aiCooldowns) {
    for (const k of Object.keys(actor.aiCooldowns)) {
      actor.aiCooldowns[k] = Math.max(0, actor.aiCooldowns[k] - 1);
    }
  }
  actor.actionValue = Math.max(0, Math.round(10000 / effectiveSpeed(actor)) + (pendingShift.get(actor) ?? 0));
  pendingShift.delete(actor);
}

/** Đầu lượt: hồi Tái Sinh, sát thương Thiêu Đốt / Xuất Huyết / Trúng Độc. */
function startOfTurnTick(session: BattleSessionState, actor: CombatantRuntime, events: TurnResolutionEvent[]): void {
  if (actor.shieldHp > 0) actor.shieldHp = Math.floor(actor.shieldHp * (1 - EXP_BALANCE.combat.shieldDecay));
  const regen = stacksOf(actor, 'regen');
  if (regen > 0 && actor.hp < actor.maxHp) {
    const amt = Math.round(actor.maxHp * S.regenPct * regen);
    actor.hp = Math.min(actor.maxHp, actor.hp + amt);
    events.push({ kind: 'heal', actorUid: actor.unitUid, targetUid: actor.unitUid, amount: amt, statusId: 'regen' });
  }
  for (const id of ['burn', 'bleed', 'poison'] as const) {
    const s = actor.statuses?.find((x) => x.id === id);
    if (!s || !actor.alive) continue;
    const per = id === 'burn' ? S.burnPerStack : id === 'bleed' ? S.bleedPerStack : POISON.perStack;
    const dmg = (s.power ?? 50) * per * s.stacks * (actor.isBoss ? S.bossDotMult : 1);
    const dealt = applyDamageToUnit(actor, dmg, events);
    wardAfterFall(session, actor);
    events.push({ kind: 'status_tick', actorUid: actor.unitUid, targetUid: actor.unitUid, amount: dealt, statusId: id, stacks: s.stacks });
  }
}

// ---------------------------------------------------------------- turn execution

// ---------------------------------------------------------------- Loạn Đả

/** Các địch đang mở cho Loạn Đả (vừa Phá Thế, chưa hết Choáng, chưa bị Loạn Đả lần này). */
export function assaultTargets(session: BattleSessionState): CombatantRuntime[] {
  if (session.state === 'VICTORY' || session.state === 'DEFEAT') return [];
  return session.combatants.filter((c) => c.side === 'enemy' && c.alive && c.staggerTurns > 0 && c.assaultOpen === true);
}

export function canAssault(session: BattleSessionState, actorUid: string, targetUid: string): boolean {
  return session.combatants.some((c) => c.unitUid === actorUid && c.side === 'party' && c.alive)
    && assaultTargets(session).some((c) => c.unitUid === targetUid);
}

/** Điểm máy chủ chấp nhận: số thật, kẹp 0..100. */
export function assaultScore(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
}

/** Sát thương Loạn Đả (trước giáp ảo, khoá pha): có trần theo máu tối đa của mục tiêu. */
export function assaultDamage(hero: CombatantRuntime, target: CombatantRuntime, score: number): number {
  const t = ASSAULT_TUNING;
  const cap = target.maxHp * (target.isBoss ? t.capBoss : target.signatureMove ? t.capElite : t.capFoe);
  const raw = effAtk(hero) * t.mult * (assaultScore(score) / 100) * affinityDamageMult(affinityOf(hero.element, target)) * (100 / (100 + effDef(target)));
  return Math.min(cap, raw);
}

/**
 * Loạn Đả: một lần mỗi lần Phá Thế, không tốn lượt, không dùng rng của trận.
 * Gọi được từ lúc có `break_stagger` tới khi địch hết Choáng, kể cả khi lượt kế là của địch.
 */
function executeAssault(session: BattleSessionState, action: TurnActionRecord, rng: Mulberry32): TurnResolutionEvent[] {
  const targetUid = action.targetUid ?? '';
  if (!canAssault(session, action.actorUid, targetUid)) throw new Error('Chưa thể Loạn Đả.');
  const hero = session.combatants.find((c) => c.unitUid === action.actorUid)!;
  const target = session.combatants.find((c) => c.unitUid === targetUid)!;
  const score = assaultScore(action.score);
  const events: TurnResolutionEvent[] = [];
  const ctx = makeCtx(session, events, rng);
  const deadBefore = deadSet(session);
  const stateBefore = session.state;
  hurtLock.clear();
  target.assaultOpen = false;
  const dealt = score > 0 ? applyDamageToUnit(target, assaultDamage(hero, target, score), events, hero) : 0;
  events.push({ kind: 'assault', actorUid: hero.unitUid, targetUid: target.unitUid, amount: dealt, score, affinity: affinityOf(hero.element, target) });
  kitOf(hero)?.onAssault?.(ctx, hero, target, score, dealt);
  if (target.alive) mechanicOf(target)?.onAssaulted?.(ctx, target, hero, score, dealt);

  notifyFalls(ctx, deadBefore);
  session.state = 'CHECK_BREAK_AND_PHASE';
  checkBossPhaseTransitions(session, events, rng);
  notifyFalls(ctx, deadBefore);
  const active = session.combatants.find((c) => c.unitUid === session.activeActorUid);
  const over = !session.combatants.some((c) => c.side === 'enemy' && c.alive && !c.isSummon) || !session.combatants.some((c) => c.side === 'party' && c.alive);
  if (over || !active?.alive) evaluateEndState(session);
  else {
    // lượt đang chờ vẫn là lượt đó; địch sắp ra đòn thì chọn lại theo tình thế mới
    session.state = stateBefore;
    pendingShift.delete(active);
    if (active.side === 'enemy') session.enemyIntent = planEnemyIntent(session, active);
  }
  return events;
}

export function executeTurnAction(
  session: BattleSessionState,
  action: TurnActionRecord,
  rng: Mulberry32,
): TurnResolutionEvent[] {
  if (session.state === 'VICTORY' || session.state === 'DEFEAT') {
    throw new Error('Trận đấu đã kết thúc.');
  }
  if (action.kind === 'assault') return executeAssault(session, action, rng);
  const scheduled = session.combatants.find((c) => c.unitUid === session.activeActorUid && c.alive);
  const actor = scheduled?.unitUid === action.actorUid ? scheduled
    : (action.kind === 'player_skill' || action.kind === 'player_item') ? selectablePartyActors(session).find((unit) => unit.unitUid === action.actorUid) : undefined;
  if (!scheduled || !actor) {
    throw new Error(`Sai thứ tự lượt hành động (kỳ vọng ${session.activeActorUid}).`);
  }
  // Kiểm tra lệnh TRƯỚC khi sửa bất cứ thứ gì: lệnh sai không được làm lệch phiên so với bản phát lại của server.
  if (actor.side === 'party' && stacksOf(actor, 'stun') === 0 && actor.staggerTurns === 0) {
    if (action.kind === 'player_item') checkItem(session, actor, action);
    else checkHeroSkill(session, actor, action);
  }
  if (actor !== scheduled) {
    [actor.actionValue, scheduled.actionValue] = [scheduled.actionValue, actor.actionValue];
    session.activeActorUid = actor.unitUid;
    // nhường lượt đánh tiếp cho đồng đội: lượt sau của người nhường là một lượt bình thường
    if (scheduled.kit?.__kept) scheduled.kit.__kept = false;
  }

  const events: TurnResolutionEvent[] = [];
  const ctx = makeCtx(session, events, rng);
  const deadBefore = deadSet(session);
  hurtLock.clear();
  pendingShift.delete(actor);
  const finish = () => {
    notifyFalls(ctx, deadBefore);
    session.state = 'CHECK_BREAK_AND_PHASE';
    checkBossPhaseTransitions(session, events, rng);
    notifyFalls(ctx, deadBefore); // đổi giai đoạn cũng có thể hạ người
    // dời lượt của chính mình xin SAU khi đã chốt lượt (đổi giai đoạn, đồng bọn ngã ngay trong lượt mình): áp luôn, không để mất
    const late = pendingShift.get(actor);
    if (late) {
      pendingShift.delete(actor);
      if (actor.alive && actor.actionValue >= 0) actor.actionValue = Math.max(0, actor.actionValue + late);
    }
    evaluateEndState(session);
    return events;
  };

  // lượt đánh tiếp (keepTurn) không tính là một lượt mới: không chịu thêm cháy / chảy máu, không chạy lại onTurnStart
  const keptTurn = actor.kit?.__kept === true;
  if (!keptTurn) startOfTurnTick(session, actor, events);
  if (!actor.alive) return finish();

  // Đóng Băng / Choáng: mất lượt
  if (stacksOf(actor, 'stun') > 0) {
    removeStatus(actor, 'stun');
    events.push({ kind: 'stagger_skip', actorUid: actor.unitUid, statusId: 'stun' });
    endOfTurnTick(actor);
    return finish();
  }

  if (!keptTurn) {
    kitOf(actor)?.onTurnStart?.(ctx, actor);
    mechanicOf(actor)?.onTurnStart?.(ctx, actor);
    if (!actor.alive) return finish();
  }

  // Staggered unit skips turn cleanly
  if (actor.staggerTurns > 0) {
    actor.staggerTurns -= 1;
    if (actor.staggerTurns === 0) {
      actor.breakGauge = 0;
      if (actor.assaultOpen) actor.assaultOpen = false;
    }
    actor.aiCharging = undefined;
    events.push({ kind: 'stagger_skip', actorUid: actor.unitUid });
    endOfTurnTick(actor);
    return finish();
  }

  // đòn đầu lượt (tàn ảnh nổ, khúc ca…) có thể đã hạ kẻ cuối cùng: trận xong, khỏi tung chiêu
  if (actor.side === 'party' && !session.combatants.some((c) => c.side === 'enemy' && c.alive && !c.isSummon)) {
    endOfTurnTick(actor);
    return finish();
  }

  let keepTurn = false;
  if (actor.side === 'party') {
    if (action.kind === 'player_item') {
      const { item, target } = checkItem(session, actor, action);
      session.supplies![item] = (session.supplies![item] ?? 0) - 1;
      if (item === 'spark') target.ap = clampAp(target.ap + 3);
      else {
        const previous = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + Math.max(1, Math.round(target.maxHp * .4)));
        if (!target.alive) {
          target.actionValue = 10000 / target.spd;
          if (target.kit?.__kept) target.kit.__kept = false;
        }
        target.alive = true;
        deadBefore.delete(target.unitUid);
        events.push({ kind: 'heal', actorUid: actor.unitUid, targetUid: target.unitUid, amount: target.hp - previous });
      }
    } else keepTurn = executeHeroSkill(session, actor, action, rng, events, ctx);
  } else {
    executeEnemyTurn(session, actor, action, rng, events, ctx);
  }

  if (actor.alive) {
    kitOf(actor)?.onTurnEnd?.(ctx, actor);
    mechanicOf(actor)?.onTurnEnd?.(ctx, actor);
  }
  // đánh tiếp ngay (tối đa 1 lần liên tiếp). Thời hạn trạng thái chỉ trừ khi lượt thật sự kết thúc.
  if (keepTurn && actor.alive && !keptTurn) {
    (actor.kit ??= {}).__kept = true;
    actor.actionValue = -1;
    pendingShift.delete(actor);
  } else {
    if (actor.kit?.__kept) actor.kit.__kept = false;
    endOfTurnTick(actor);
    if (actor.side === 'party' && actor.alive && fx(actor, 'opening_extra') && !actor.openingExtraUsed) {
      actor.openingExtraUsed = true;
      actor.actionValue = -1;
    }
  }
  return finish();
}

function checkItem(session: BattleSessionState, actor: CombatantRuntime, action: TurnActionRecord): { item: BattleSupply; target: CombatantRuntime } {
  const item = action.itemId;
  if (item !== 'tonic' && item !== 'spark' && item !== 'revive') throw new Error('Vật phẩm không hợp lệ.');
  if (!session.supplies?.[item]) throw new Error('Đã hết vật phẩm.');
  const target = action.targetUid ? session.combatants.find((unit) => unit.side === 'party' && unit.unitUid === action.targetUid) : actor;
  if (!target || (item === 'revive' ? target.alive : !target.alive)) throw new Error('Mục tiêu không hợp lệ.');
  return { item, target };
}

/** Kiểm tra chiêu + lựa chọn kèm chiêu + AP. Ném lỗi nếu sai; không sửa trạng thái. */
function checkHeroSkill(session: BattleSessionState, actor: CombatantRuntime, action: TurnActionRecord): { skill: CombatSkillDefinition; choice?: string; apCost: number } {
  if (action.kind !== 'player_skill' || !action.skillId) {
    throw new Error('Lượt Anh Hùng bắt buộc chọn một kỹ năng hợp lệ.');
  }
  const skill: CombatSkillDefinition | undefined = EXPEDITION_SKILLS_BY_ID[action.skillId];
  if (!skill || skill.heroId !== actor.templateId || skill.slotKind === 'passive') {
    throw new Error(`Kỹ năng ${action.skillId} không thuộc về ${actor.nameVi}.`);
  }
  if (actor.unlockedSkillIds && !actor.unlockedSkillIds.includes(skill.skillId)) {
    throw new Error(`Kỹ năng ${skill.nameVi} chưa được mở khóa.`);
  }
  if (skill.slotKind !== 'basic' && actor.equippedSkillIds && !actor.equippedSkillIds.includes(skill.skillId)) {
    throw new Error('Kỹ năng chưa được gắn.');
  }
  const choices = kitOf(actor)?.choices?.(session, actor, skill) ?? [];
  const open = choices.filter((c) => !c.disabled);
  if (choices.length && !open.length) throw new Error('Lúc này chưa dùng được chiêu này.');
  const picked = action.choice === undefined || action.choice === null ? open[0] : open.find((c) => c.id === action.choice);
  if (choices.length && !picked) throw new Error('Lựa chọn kèm chiêu không hợp lệ.');
  const apCost = skillApCost(actor, skill, picked?.id);
  if (actor.ap < apCost) throw new Error(`Không đủ AP (cần ${apCost}, hiện có ${actor.ap}).`);
  return { skill, choice: picked?.id, apCost };
}

function executeHeroSkill(
  session: BattleSessionState,
  actor: CombatantRuntime,
  action: TurnActionRecord,
  rng: Mulberry32,
  events: TurnResolutionEvent[],
  ctx: HookCtx,
): boolean {
  const { skill: baseSkill, choice, apCost } = checkHeroSkill(session, actor, action);
  const rs = resolveSkillFor(actor, baseSkill, choice);
  const skill = rs.skill;
  const kit = kitOf(actor);
  const sLv = actor.skillLevels?.[skill.skillId] ?? 1;

  session.state = 'PLAYER_TIMED_HIT_EXEC';
  actor.ap = clampAp(actor.ap - apCost + skill.apGain);

  // chiêu vừa đổi hình thành đòn đánh mà client chưa gửi điểm nhịp: coi như 'good'
  const turnedOffensive = skill.targetScope !== baseSkill.targetScope && (skill.targetScope === 'single_enemy' || skill.targetScope === 'all_enemies');
  const grades: TimedHitGrade[] = [...(action.timedHitGrades ?? [])];
  if (turnedOffensive && !grades.length) grades.push(...rs.hits.map((): TimedHitGrade => 'good'));

  events.push({ kind: 'skill_cast', actorUid: actor.unitUid, skillNameVi: skill.nameVi });

  const plan: CastPlan = {
    skill, element: rs.element, power: 1, brk: 1, hits: rs.hits, effects: rs.effects, grades, choice,
    burst: 0, cleave: 0, targetScope: skill.targetScope, keepTurn: false, support: 1,
  };
  kit?.planCast?.(ctx, actor, plan);
  if (plan.burst > 0) events.push({ kind: 'charge_burst', actorUid: actor.unitUid, amount: plan.burst, stacks: 1 });
  rs.hits = plan.hits;
  rs.effects = plan.effects;
  rs.element = plan.element;
  const sPow = skillPowerMult(sLv) * rs.power * plan.power * (actor.dmgTune ?? 1);
  const sBrk = skillBreakMult(sLv) * rs.brk * plan.brk;
  const supPow = skillPowerMult(sLv) * rs.power * plan.support;

  const partyAlive = () => session.combatants.filter((c) => c.side === 'party' && c.alive);
  /** địch còn sống và chọn được (đang lặn / ẩn thì bỏ qua, trừ khi không còn ai khác) */
  const enemiesAlive = () => {
    const all = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
    const visible = all.filter((e) => !e.untargetable);
    return visible.length ? visible : all;
  };

  // Support / Heal / Shield / AP grant effects
  const allies =
    plan.targetScope === 'all_allies'
      ? partyAlive()
      : plan.targetScope === 'single_ally'
        ? partyAlive().filter((c) => !action.targetUid || c.unitUid === action.targetUid).slice(0, 1)
        : plan.targetScope === 'self'
          ? [actor]
          : [];
  const supportTargets = allies.length ? allies : partyAlive();
  let supported = false;
  const healMult = 1 + fx(actor, 'heal_power');
  if (skill.healRatio) {
    const bonus = grades[0] === 'perfect' ? 1.2 : grades[0] === 'good' ? 1.1 : 1.0;
    for (const ally of supportTargets) {
      const amt = Math.round(effAtk(actor) * skill.healRatio * bonus * supPow * healMult * EXP_BALANCE.combat.healScale);
      ally.hp = Math.min(ally.maxHp, ally.hp + amt);
      events.push({ kind: 'heal', actorUid: actor.unitUid, targetUid: ally.unitUid, amount: amt, grade: grades[0] });
    }
    supported = true;
  }
  if (skill.shieldRatio) {
    const shMult = 1 + fx(actor, 'heal_power');
    for (const ally of plan.targetScope === 'self' ? [actor] : partyAlive()) {
      const sh = Math.round(actor.maxHp * skill.shieldRatio * supPow * shMult * EXP_BALANCE.combat.shieldScale);
      ally.shieldHp = Math.max(ally.shieldHp, sh);
      events.push({ kind: 'shield', actorUid: actor.unitUid, targetUid: ally.unitUid, amount: sh });
    }
    supported = true;
  }
  if (skill.apGrantAlly) {
    for (const ally of partyAlive().filter((c) => c.unitUid !== actor.unitUid)) {
      ally.ap = clampAp(ally.ap + skill.apGrantAlly);
      events.push({ kind: 'ap_grant', actorUid: actor.unitUid, targetUid: ally.unitUid, amount: skill.apGrantAlly });
    }
    supported = true;
  }
  if (skill.speedBuffTurns) {
    for (const ally of plan.targetScope === 'self' ? [actor] : partyAlive()) applyStatus(session, ally, 'haste', 1, skill.speedBuffTurns, actor, events);
    supported = true;
  }

  // ---- Offensive hits
  const offensive = plan.targetScope === 'single_enemy' || plan.targetScope === 'all_enemies';
  let totalDealt = 0;
  let crits = 0;
  let kills = 0;
  let primaryTargets: CombatantRuntime[] = [];
  let anyWeak = false;
  let anyStaggeredHit = false;
  let causedBreak = false;
  let perfectBeats = 0;
  if (offensive) {
    const aliveEnemies = enemiesAlive();
    primaryTargets =
      plan.targetScope === 'all_enemies'
        ? aliveEnemies
        : [aliveEnemies.find((e) => e.unitUid === action.targetUid) ?? aliveEnemies[0]].filter(Boolean);
    const cleaveTargets = plan.cleave > 0 && plan.targetScope === 'single_enemy' ? aliveEnemies.filter((e) => !primaryTargets.includes(e)) : [];
    const hitTargets = [...primaryTargets, ...cleaveTargets];

    rs.hits.forEach((beat, beatIdx) => {
      if (beat.powerMult <= 0 || !actor.alive) return;
      const g: TimedHitGrade = plan.grades[beatIdx] ?? 'miss';
      if (g === 'perfect') perfectBeats += 1;
      const timedDmgMult =
        g === 'perfect' ? kit?.perfectMult ?? 1.25 : g === 'good' ? 1.12 : 1.0;
      const timedBreakMult = g === 'perfect' ? 1.3 : g === 'good' ? 1.1 : 1.0;

      for (const tgt of hitTargets) {
        if (!tgt.alive || !actor.alive) continue;
        const primary = primaryTargets.includes(tgt);
        const aff = affinityOf(rs.element, tgt);
        const hp: HitPlan = {
          beatIdx, grade: g, affinity: aff, mult: primary ? 1 : plan.cleave,
          critBonus: 0, forceCrit: false, critDmgBonus: 0, pierce: 0, flat: 0, brkMult: primary ? 1 : plan.cleave,
        };
        kit?.planHit?.(ctx, actor, tgt, hp, plan);
        mechanicOf(tgt)?.planHitTaken?.(ctx, tgt, actor, hp, plan);
        const weak = aff === 'weak';
        if (weak) anyWeak = true;
        const critBonus = S.critUp * stacksOf(actor, 'crit_up');
        const critRoll = rng.next() < Math.min(1.0, actor.critRate + critBonus + hp.critBonus);
        const isCrit =
          critRoll || hp.forceCrit || (g === 'perfect' && fx(actor, 'perfect_crit') > 0);
        if (isCrit) crits += 1;
        const staggerMult = tgt.staggerTurns > 0 ? (kit?.staggerMult ?? 1.5) + fx(actor, 'stagger_power') : 1.0;
        const vulnMult = 1 + S.vuln * stacksOf(tgt, 'vuln') + (tgt.vulnDebuffTurns > 0 ? 0.25 : 0);
        const markMult = stacksOf(tgt, 'mark') > 0 ? 1 + S.markBonus : 1;
        if (markMult > 1) removeStatus(tgt, 'mark');
        const shieldDampen = tgt.breakShieldActive && tgt.staggerTurns === 0 && !hp.ignoreGuard ? 0.55 : 1.0;
        const elemMult = affinityDamageMult(aff) + (weak ? fx(actor, 'weak_power') : 0);
        const pierce = 1 - Math.max(0, Math.min(1, hp.pierce));
        const defMitigation = 100 / (100 + effDef(tgt) * pierce);
        const lowHp = actor.hp / actor.maxHp < 0.5 ? fx(actor, 'low_hp_power') : 0;
        const situational =
          1 + lowHp + fx(actor, 'debuff_power') * Math.min(4, debuffCount(tgt)) + (skill.slotKind === 'ultimate' ? fx(actor, 'ult_power') : 0);
        const critMult = isCrit ? actor.critDmg
          + hp.critDmgBonus + (actor.hp < actor.maxHp * .3 ? fx(actor, 'low_crit_30') : 0) : 1.0;

        let raw =
          effAtk(actor) *
          beat.powerMult *
          sPow *
          timedDmgMult *
          elemMult *
          staggerMult *
          vulnMult *
          markMult *
          shieldDampen *
          critMult *
          situational *
          hp.mult *
          defMitigation + hp.flat * (actor.dmgTune ?? 1);
        const bleed = tgt.statuses?.find((s) => s.id === 'bleed');
        if (bleed) raw += (bleed.power ?? 0) * S.bleedOnHitPerStack * bleed.stacks;

        if (tgt.staggerTurns > 0) anyStaggeredHit = true;
        if (tgt.statuses?.some((status) => status.id === 'burn')) raw *= 1 + fx(actor, 'burn_power');
        const dealt = applyDamageToUnit(tgt, raw, events, actor);
        totalDealt += dealt;
        const brkAdd =
          tgt.staggerTurns > 0
            ? 0
            : Math.round(
                beat.breakDamage *
                  timedBreakMult *
                  affinityBreakMult(aff) *
                  sBrk *
                  hp.brkMult *
                  (1 + fx(actor, 'break_power')),
              );
        tgt.breakGauge = Math.min(tgt.maxBreak, tgt.breakGauge + brkAdd);

        events.push({
          kind: 'hit',
          actorUid: actor.unitUid,
          targetUid: tgt.unitUid,
          amount: dealt,
          breakAdded: brkAdd,
          grade: g,
          isWeakness: weak,
          affinity: aff,
          isCrit,
        });

        const ls = fx(actor, 'lifesteal');
        if (ls > 0 && dealt > 0) {
          const heal = Math.round(dealt * ls);
          actor.hp = Math.min(actor.maxHp, actor.hp + heal);
          events.push({ kind: 'heal', actorUid: actor.unitUid, targetUid: actor.unitUid, amount: heal });
        }

        let brokeNow = false;
        if (tgt.alive && tgt.staggerTurns === 0 && tgt.breakGauge >= tgt.maxBreak && skill.canTriggerBreak) {
          triggerStagger(session, tgt, actor, events, rng);
          causedBreak = true;
          brokeNow = true;
        } else if (!tgt.alive) {
          if (fx(actor, 'kill_ap') > 0) actor.ap = clampAp(actor.ap + fx(actor, 'kill_ap'));
        }
        const result = { beatIdx, grade: g, dealt, isCrit, affinity: aff, killed: !tgt.alive, broke: brokeNow };
        if (result.killed) kills += 1;
        kit?.onHit?.(ctx, actor, tgt, result, plan);
        mechanicOf(tgt)?.onHitTaken?.(ctx, tgt, actor, result, plan);
      }
    });
  }

  // ---- Hiệu ứng kỹ năng (trạng thái, thanh tẩy, kích nổ)
  const effectList: SkillEffect[] = [...rs.effects];
  if (skill.vulnDebuffTurns) effectList.push({ kind: 'status', status: 'vuln', stacks: 1, turns: skill.vulnDebuffTurns, to: offensive ? 'target' : 'enemies' });
  if (skill.slotKind === 'basic') {
    for (const sid of actor.basicStatuses ?? []) effectList.push({ kind: 'status', status: sid as StatusId, stacks: 1, turns: 3, to: 'target' });
  }
  const resolveTargets = (to: string): CombatantRuntime[] => {
    switch (to) {
      case 'target':
        return (offensive ? primaryTargets : enemiesAlive().slice(0, 1)).filter((t) => t.alive);
      case 'enemies':
        return enemiesAlive();
      case 'self':
        return [actor];
      case 'allies':
        return partyAlive();
      case 'ally': {
        const sel = partyAlive().find((p) => p.unitUid === action.targetUid);
        return [sel ?? [...partyAlive()].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]].filter(Boolean);
      }
      default:
        return [];
    }
  };
  for (const e of actor.alive ? effectList : []) {
    if (e.kind === 'status') {
      if (e.chance !== undefined && e.chance < 1 && rng.next() >= e.chance) continue;
      for (const t of resolveTargets(e.to)) {
        applyStatus(session, t, e.status, e.stacks, e.turns, actor, events);
      }
    } else if (e.kind === 'cleanse') {
      for (const t of resolveTargets(e.to)) cleanseUnit(t, actor, events);
      supported = true;
    } else if (e.kind === 'dispel') {
      for (const t of resolveTargets(e.to)) {
        const before = t.statuses?.length ?? 0;
        t.statuses = (t.statuses ?? []).filter((s) => STATUS_DEFS[s.id as StatusId]?.kind !== 'buff');
        if ((t.statuses.length ?? 0) < before) events.push({ kind: 'dispel', actorUid: actor.unitUid, targetUid: t.unitUid });
      }
    } else if (e.kind === 'detonate') {
      const pool = primaryTargets.length ? primaryTargets : enemiesAlive();
      for (const t of pool) {
        const s = t.statuses?.find((x) => x.id === e.status);
        if (!s || !t.alive) continue;
        const dmg = Math.max(effAtk(actor), s.power ?? 0) * e.mult * s.stacks * (t.isBoss ? 0.8 : 1);
        removeStatus(t, e.status);
        const dealt = applyDamageToUnit(t, dmg, events, actor);
        totalDealt += dealt;
        if (!t.alive) kills += 1;
        events.push({ kind: 'detonate', actorUid: actor.unitUid, targetUid: t.unitUid, amount: dealt, statusId: e.status, stacks: s.stacks });
      }
    }
  }

  // ---- bùa: AP và hồi máu theo kết quả đòn đánh
  const charmAp = (anyWeak ? fx(actor, 'weak_ap') : 0) + (anyStaggeredHit ? fx(actor, 'stagger_ap') : 0);
  if (charmAp > 0) {
    const oldAp = actor.ap;
    actor.ap = clampAp(actor.ap + charmAp);
    if (actor.ap > oldAp) events.push({ kind: 'ap_grant', actorUid: actor.unitUid, targetUid: actor.unitUid, amount: actor.ap - oldAp });
  }
  if (causedBreak && actor.alive && fx(actor, 'break_heal') > 0) {
    const heal = Math.min(actor.maxHp - actor.hp, Math.round(actor.maxHp * fx(actor, 'break_heal')));
    actor.hp += heal;
    if (heal > 0) events.push({ kind: 'heal', actorUid: actor.unitUid, targetUid: actor.unitUid, amount: heal });
  }
  // cây kỹ năng: đòn thường nạp thêm nguồn lực riêng
  if (skill.slotKind === 'basic' && actor.alive) gainCharge(ctx, actor, Number(actor.kit?.basicGain ?? 0));

  const summary: CastSummary = { plan, targets: primaryTargets, totalDealt, crits, perfects: perfectBeats, kills, broke: causedBreak, supported, apCost };
  if (actor.alive) {
    kit?.afterCast?.(ctx, actor, summary);
    for (const mate of session.combatants) {
      if (mate.side === 'party' && mate.alive && mate !== actor) kitOf(mate)?.onAllyCast?.(ctx, mate, actor, summary);
    }
  }
  for (const e of [...session.combatants]) if (e.side === 'enemy' && e.alive) mechanicOf(e)?.onHeroCast?.(ctx, e, actor, summary);
  return plan.keepTurn;
}

function cleanseUnit(t: CombatantRuntime, by: CombatantRuntime, events: TurnResolutionEvent[]): void {
  const before = t.statuses?.length ?? 0;
  t.statuses = (t.statuses ?? []).filter((s) => STATUS_DEFS[s.id as StatusId]?.kind !== 'debuff');
  t.vulnDebuffTurns = 0;
  if ((t.statuses.length ?? 0) < before) events.push({ kind: 'cleanse', actorUid: by.unitUid, targetUid: t.unitUid });
}

function executeEnemyTurn(
  session: BattleSessionState,
  actor: CombatantRuntime,
  action: TurnActionRecord,
  rng: Mulberry32,
  events: TurnResolutionEvent[],
  ctx: HookCtx,
): void {
  const mechDef: EncounterMechanic | undefined = mechanicOf(actor);
  session.state = 'DEFENSE_DODGE_PARRY_WINDOW';
  const intent =
    session.enemyIntent && session.enemyIntent.actorUid === actor.unitUid ? session.enemyIntent : planEnemyIntent(session, actor);
  const move = intent.move;
  if (actor.isBoss) session.bossMoveCursor += 1;
  if (move.cooldown) {
    actor.aiCooldowns ??= {};
    actor.aiCooldowns[move.moveId] = move.cooldown + 1;
  }
  if (!actor.isBoss && move.hitBeatsMs.length) actor.aiHistory = [...(actor.aiHistory ?? []).slice(-1), move.moveId];

  events.push({ kind: 'skill_cast', actorUid: actor.unitUid, skillNameVi: move.nameVi });

  if (intent.charging) {
    actor.aiCharging = move.moveId;
    events.push({ kind: 'charging', actorUid: actor.unitUid, skillNameVi: move.nameVi });
    return;
  }
  actor.aiCharging = undefined;

  mechDef?.onMove?.(ctx, actor, move, intent.targetUids
    .map((uid) => session.combatants.find((c) => c.unitUid === uid))
    .filter((c): c is CombatantRuntime => Boolean(c?.alive)));

  // Đòn hỗ trợ (buff bản thân / đồng minh, hồi máu)
  if (move.targetScope === 'self' || move.targetScope === 'allies') {
    const mates = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
    const recips = move.targetScope === 'self' ? [actor] : mates;
    for (const s of move.selfApplies ?? []) {
      for (const r of recips) applyStatus(session, r, s.status as StatusId, s.stacks, s.turns, actor, events);
    }
    if (move.healRatio) {
      const weakest = [...mates].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (weakest) {
        const amt = Math.round(weakest.maxHp * move.healRatio);
        weakest.hp = Math.min(weakest.maxHp, weakest.hp + amt);
        events.push({ kind: 'heal', actorUid: actor.unitUid, targetUid: weakest.unitUid, amount: amt });
      }
    }
    return;
  }

  const aliveParty = session.combatants.filter((c) => c.side === 'party' && c.alive);
  let targets = intent.targetUids
    .map((uid) => aliveParty.find((p) => p.unitUid === uid))
    .filter((x): x is CombatantRuntime => Boolean(x));
  if (!targets.length) {
    targets = move.targetScope === 'all' ? aliveParty : [aliveParty[Math.floor(rng.next() * aliveParty.length)]].filter(Boolean);
  }

  // chiêu chung của bầy: các con cùng lao vào, đánh xong thì hụt hơi; đỡ trọn thì cả bọn lảo đảo
  const mates = (move.mateUids ?? []).map((uid) => session.combatants.find((c) => c.unitUid === uid)).filter((c): c is CombatantRuntime => Boolean(c?.alive));
  for (const mate of mates) {
    ctx.api.emit(actor, mate, 'Cùng lên!', 'call.pack');
    ctx.api.shiftTurn(mate, PACK_TIRED);
  }

  let anyLanded = false;
  for (const hero of targets) {
    const heroDefenses = action.defenseGrades?.[hero.unitUid] ?? [];
    let parriedAllBeats = move.hitBeatsMs.length > 0;
    let landed = 0;
    let parryApGiven = false;
    let evadeApGiven = false;
    let parryChargeGiven = false;
    let dodgeShieldGiven = false;

    move.hitBeatsMs.forEach((_, beatIdx) => {
      if (!hero.alive || !actor.alive) return;
      const raw: DefenseGrade = heroDefenses[beatIdx] ?? 'hit';
      const special = move.specialFrom !== undefined && beatIdx >= move.specialFrom;
      // Tuyệt Kỹ: chỉ 'counter' (phím W) có tác dụng; nhịp thường: 'counter' coi như bấm sai (trúng đòn)
      const dGrade: DefenseGrade = special ? (raw === 'counter' ? 'counter' : 'hit') : raw === 'counter' ? 'hit' : raw;
      const heroKit = kitOf(hero);
      if (dGrade === 'counter') {
        // PHẢN DAMAGE: không mất máu, trả ngược sát thương Tuyệt Kỹ (× 1,25) lên chính con quái + lực tay của anh hùng.
        // Tuyệt Kỹ đánh toàn đội: mỗi anh hùng counter đều phản damage riêng → cả đội cùng phản.
        hero.ap = clampAp(hero.ap + 2);
        const aff = affinityOf(hero.element, actor);
        const defMitC = 100 / (100 + effDef(actor));
        const incoming = effAtk(actor) * (move.powerMult / Math.max(1, move.hitBeatsMs.length)) * (move.specialPower ?? 1.6);
        // giới hạn mỗi lần phản: tối đa 8% máu Trùm / 25% máu quái thường (tránh Trùm cuối tự hạ mình bằng chính đòn của nó)
        const reflectCap = actor.maxHp * (actor.isBoss ? 0.08 : 0.25);
        const dmg = applyDamageToUnit(actor, Math.min(reflectCap, (incoming * 1.25 + effAtk(hero) * 0.6 * affinityDamageMult(aff)) * defMitC), events, hero);
        events.push({ kind: 'parry_counter', actorUid: hero.unitUid, targetUid: actor.unitUid, amount: dmg, affinity: aff });
        heroKit?.onCounter?.(ctx, hero, actor);
        mechDef?.onCountered?.(ctx, actor, hero, move);
        return;
      }
      if (dGrade === 'parry') {
        const recovery = fx(hero, 'parry_heal');
        if (recovery > 0) hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(1, Math.round(hero.maxHp * recovery)));
        hero.ap = clampAp(hero.ap + 1);
        if (!parryApGiven && fx(hero, 'parry_ap') > 0) {
          hero.ap = clampAp(hero.ap + fx(hero, 'parry_ap'));
          parryApGiven = true;
        }
        if (!parryChargeGiven && fx(hero, 'parry_charge') > 0) {
          gainCharge(ctx, hero, fx(hero, 'parry_charge'));
          parryChargeGiven = true;
        }
        events.push({ kind: 'parry', actorUid: hero.unitUid, targetUid: actor.unitUid, grade: 'parry' });
        heroKit?.onParry?.(ctx, hero, actor, beatIdx);
        mechDef?.onParried?.(ctx, actor, hero, beatIdx, move);
      } else if (dGrade === 'dodge') {
        parriedAllBeats = false;
        const dh = fx(hero, 'dodge_heal');
        if (dh > 0) hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(hero.maxHp * dh));
        if (!dodgeShieldGiven && fx(hero, 'dodge_shield') > 0) {
          const shield = Math.min(hero.maxHp - hero.shieldHp, Math.round(hero.maxHp * fx(hero, 'dodge_shield')));
          if (shield > 0) {
            hero.shieldHp += shield;
            events.push({ kind: 'shield', actorUid: hero.unitUid, targetUid: hero.unitUid, amount: shield });
          }
          dodgeShieldGiven = true;
        }
        events.push({ kind: 'dodge', actorUid: hero.unitUid, targetUid: actor.unitUid, grade: 'dodge' });
        heroKit?.onDodge?.(ctx, hero, actor, beatIdx);
        mechDef?.onDodged?.(ctx, actor, hero, beatIdx, move);
      } else {
        parriedAllBeats = false;
        // automatic evasion (EVA stat) on beats the player did not defend
        const pierce =
          session.encounterKind === 'boss' ? EXP_BALANCE.evasion.enemyEvaPierceBoss : EXP_BALANCE.evasion.enemyEvaPierceGatekeeper;
        if (rng.next() < Math.max(0, (hero.eva ?? 0) - pierce)) {
          if (!evadeApGiven && fx(hero, 'evade_ap') > 0) {
            hero.ap = clampAp(hero.ap + fx(hero, 'evade_ap'));
            evadeApGiven = true;
          }
          events.push({ kind: 'evade', actorUid: hero.unitUid, targetUid: actor.unitUid, grade: 'dodge' });
          return;
        }
        const perBeatMult = (move.powerMult / Math.max(1, move.hitBeatsMs.length)) * (special ? move.specialPower ?? 1.6 : 1);
        const defMit = 100 / (100 + effDef(hero));
        const af = EXP_BALANCE.affinity;
        const elemTaken =
          ELEMENT_ADVANTAGE[actor.element] === hero.element ? af.heroWeakTaken : ELEMENT_ADVANTAGE[hero.element] === actor.element ? af.heroResistTaken : 1;
        const vulnMult = 1 + S.vuln * stacksOf(hero, 'vuln');
        const shielded = (hero.wardHits ?? 0) > 0;
        const base = effAtk(actor) * perBeatMult * defMit * elemTaken * vulnMult * (actor.dmgTune ?? 1);
        const inc: IncomingPlan = { mult: 1, flat: 0, beatIdx, grade: dGrade, move, base };
        mechDef?.planOutgoing?.(ctx, actor, hero, inc);
        // đồng đội đỡ thay trước: đã có người đỡ thì người bị nhắm không tốn giáp / bóng của mình
        for (const mate of session.combatants) {
          if (!inc.negate && mate.side === 'party' && mate.alive && mate !== hero) kitOf(mate)?.planAllyIncoming?.(ctx, mate, hero, actor, inc);
        }
        if (!inc.negate) heroKit?.planIncoming?.(ctx, hero, actor, inc);
        if (inc.negate) {
          events.push({ kind: 'mech_fx', actorUid: hero.unitUid, targetUid: hero.unitUid, labelVi: inc.negateLabelVi ?? 'Không trúng', fxKey: 'negate' });
          return;
        }
        // trần mỗi nhịp: hụt một nhịp thì đau, nhưng không ngã ngay từ đầy máu
        const beatCap = hero.maxHp * difficultyTuningOf(session).beatCap;
        const dealt = applyDamageToUnit(hero, Math.min(beatCap, base * inc.mult + inc.flat), events, actor);
        wardAfterFall(session, hero);
        if (shielded) {
          events.push({ kind: 'shield', actorUid: hero.unitUid, targetUid: hero.unitUid });
          return;
        }
        landed += 1;
        if (move.apDrain) hero.ap = clampAp(hero.ap - move.apDrain);
        events.push({ kind: 'hit', actorUid: actor.unitUid, targetUid: hero.unitUid, amount: dealt, grade: 'hit' });
        const th = fx(hero, 'thorns');
        if (th > 0 && dealt > 0 && actor.alive) {
          const back = applyDamageToUnit(actor, dealt * th, events, hero);
          events.push({ kind: 'thorns', actorUid: hero.unitUid, targetUid: actor.unitUid, amount: back });
        }
        mechDef?.onLanded?.(ctx, actor, hero, dealt, move);
        if (hero.alive) heroKit?.onHurt?.(ctx, hero, actor, dealt);
        for (const mate of session.combatants) {
          if (mate.side === 'party' && mate.alive && mate !== hero) kitOf(mate)?.onAllyHurt?.(ctx, mate, hero, actor, dealt);
        }
      }
    });

    if (landed > 0) anyLanded = true;
    if (landed > 0 && hero.alive) {
      for (const ap of move.applies ?? []) {
        if (ap.chance !== undefined && ap.chance < 1 && rng.next() >= ap.chance) continue;
        applyStatus(session, hero, resolveAppliedStatus(ap.status, actor) as StatusId, ap.stacks, ap.turns, actor, events);
      }
    }

    // Full-combo Parry Counter Riposte
    if (parriedAllBeats && hero.alive && actor.alive) {
      const riposteMult = (kitOf(hero)?.riposteMult ?? 1.35) * (1 + fx(hero, 'counter_power'));
      const aff = affinityOf(hero.element, actor);
      const defMit = 100 / (100 + effDef(actor));
      const counterDmg = applyDamageToUnit(actor, effAtk(hero) * riposteMult * affinityDamageMult(aff) * defMit, events, hero);
      const counterBrk = Math.round((aff === 'weak' ? 52 : 38) * (aff === 'resist' ? 0.6 : 1));
      actor.breakGauge = Math.min(actor.maxBreak, actor.breakGauge + counterBrk);
      events.push({
        kind: 'parry_counter',
        actorUid: hero.unitUid,
        targetUid: actor.unitUid,
        amount: counterDmg,
        breakAdded: counterBrk,
        affinity: aff,
      });
      kitOf(hero)?.onRiposte?.(ctx, hero, actor, counterDmg);
      for (const mate of mates) if (mate.alive) ctx.api.addBreak(mate, mate.maxBreak * PACK_PARRY_BREAK, hero);
      if (actor.alive && actor.staggerTurns === 0 && actor.breakGauge >= actor.maxBreak) {
        triggerStagger(session, actor, hero, events, rng);
      }
    }
  }

  // đòn gọi bầy của quái thường: gọi thêm một con thật, yếu, sau nhịp cuối (luật ở boss-mechanics-wild.ts)
  if (actor.alive && actor.staggerTurns === 0) callKin(ctx, actor, move, anyLanded);
}

export function replayAndVerifyBattle(params: {
  battleId: string;
  battleSeed: number;
  profile: ExpeditionProfile;
  encounterKind: EncounterKind;
  targetId: string;
  mapId: RealmMapId;
  actionLog: readonly TurnActionRecord[];
  /** Ảnh chụp phiên do server tạo lúc bắt đầu trận. Phát lại từ đây để kết quả không đổi khi hồ sơ hoặc số liệu cân bằng đổi giữa trận. */
  initialSession?: BattleSessionState;
}): { outcome: 'victory' | 'defeat'; finalSession: BattleSessionState } {
  const { actionLog, initialSession, ...init } = params;
  if (!Array.isArray(actionLog) || actionLog.length === 0 || actionLog.length > 400) {
    throw new Error('Nhật ký lượt đánh không hợp lệ.');
  }
  const session = initialSession && initialSession.battleId === init.battleId && initialSession.battleSeed === init.battleSeed
    ? structuredClone(initialSession)
    : createBattleSession(init);
  const rng = new Mulberry32(init.battleSeed);

  for (let i = 0; i < actionLog.length; i++) {
    const rec = actionLog[i];
    if (rec.stepIndex !== i) throw new Error(`Thứ tự bước hành động bị lệch tại bước ${i}.`);
    executeTurnAction(session, rec, rng);
    if (session.state === 'VICTORY' || session.state === 'DEFEAT') break;
  }

  if (session.state !== 'VICTORY' && session.state !== 'DEFEAT') {
    throw new Error('Trận đấu chưa đi tới kết quả cuối cùng.');
  }
  return {
    outcome: session.state === 'VICTORY' ? 'victory' : 'defeat',
    finalSession: session,
  };
}
