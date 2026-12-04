/**
 * Dụng cụ chung cho cơ chế địch (Trùm, Gác Cổng, quái).
 * Chỉ có hàm thuần và hàm ghi vào `unit.mech` / `session.arena` (JSON thuần). Không dùng Math.random, Date.now.
 */

import { makeMonsterTemplate } from './bestiary';
import { EXPEDITION_BOSSES_BY_ID } from './bosses';
import { mechNum, mechStr, setMech, type EncounterMechanic, type HookCtx, type MechHud } from './combat-hooks';
import { affinityOf, type Affinity } from './combat-rules';
import type { BattleSessionState, BossMovePattern, CombatantRuntime, ElementType, EnemyMovePattern, EnemyUnitTemplate } from './types';

export const C = {
  green: '#4ade80', ice: '#7dd3fc', sand: '#facc15', sea: '#22d3ee', fire: '#fb923c', night: '#c084fc', aurora: '#f0abfc',
  red: '#ef4444', pink: '#f472b6', gray: '#cbd5e1', gold: '#fde047',
} as const;

export const ELEMENT_VI: Record<ElementType, string> = {
  Pyre: 'Hỏa', Frost: 'Băng', Tide: 'Thủy', Verdant: 'Mộc', Solar: 'Quang', Astral: 'Tinh',
};

// ---------------------------------------------------------------- tìm đơn vị

export function byUid(session: BattleSessionState, uid: string): CombatantRuntime | undefined {
  return uid ? session.combatants.find((c) => c.unitUid === uid) : undefined;
}

export function livingHero(session: BattleSessionState, uid: string): CombatantRuntime | undefined {
  const u = byUid(session, uid);
  return u && u.alive && u.side === 'party' ? u : undefined;
}

export function livingParty(session: BattleSessionState): CombatantRuntime[] {
  return session.combatants.filter((c) => c.side === 'party' && c.alive);
}

export function otherFoes(session: BattleSessionState, self: CombatantRuntime): CombatantRuntime[] {
  return session.combatants.filter((c) => c.side === 'enemy' && c.alive && c.unitUid !== self.unitUid);
}

/** Quái do `self` gọi ra, còn sống, đúng loại. */
export function broodOf(session: BattleSessionState, self: CombatantRuntime, templateId: string): CombatantRuntime[] {
  return session.combatants.filter((c) => c.side === 'enemy' && c.alive && c.summonerUid === self.unitUid && c.templateId === templateId);
}

export function weakestHero(session: BattleSessionState): CombatantRuntime | undefined {
  return [...livingParty(session)].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.unitUid.localeCompare(b.unitUid))[0];
}

export function pct(u: CombatantRuntime): number {
  return u.hp / Math.max(1, u.maxHp);
}

// ---------------------------------------------------------------- sát thương, biến mất

/** Sát thương luật riêng: không bao giờ kết liễu, luôn chừa lại 1 máu. */
export function softDamage(ctx: HookCtx, target: CombatantRuntime, amount: number, source: CombatantRuntime, label: string): number {
  const room = target.shieldHp + target.hp - 1;
  const n = Math.min(Math.round(amount), room);
  return n > 0 ? ctx.api.damage(target, n, source, label) : 0;
}

/** Cho quái rời trận (nở, chạy, tan). `mech.gone` đánh dấu để không tính là bị hạ. */
export function vanish(u: CombatantRuntime): void {
  setMech(u, 'gone', true);
  u.alive = false;
  u.hp = 0;
  u.statuses = [];
  u.untargetable = false;
}

export function wasSlain(u: CombatantRuntime): boolean {
  return !u.alive && u.mech?.gone !== true;
}

/** Cộng Phá Thế theo phần của thanh. */
export function breakBy(ctx: HookCtx, self: CombatantRuntime, ratio: number, by?: CombatantRuntime): void {
  ctx.api.addBreak(self, self.maxBreak * ratio, by ?? ctx.api.party()[0] ?? self);
}

// ---------------------------------------------------------------- theo dõi đỡ / né trong đòn đang tung

type GuardKind = 'p' | 'd' | 'c' | 'h';

/** Đếm nhịp đỡ (p), né (d), phản W (c), trúng (h) của từng Anh Hùng trong đòn đang tung. */
export const guard = {
  reset(self: CombatantRuntime): void {
    for (const k of Object.keys(self.mech ?? {})) if (k.startsWith('g:')) delete self.mech![k];
  },
  add(self: CombatantRuntime, kind: GuardKind, hero: CombatantRuntime): number {
    const n = mechNum(self, `g:${kind}:${hero.unitUid}`) + 1;
    setMech(self, `g:${kind}:${hero.unitUid}`, n);
    setMech(self, `g:${kind}`, mechNum(self, `g:${kind}`) + 1);
    return n;
  },
  of(self: CombatantRuntime, kind: GuardKind, hero: CombatantRuntime): number {
    return mechNum(self, `g:${kind}:${hero.unitUid}`);
  },
  total(self: CombatantRuntime, kind: GuardKind): number {
    return mechNum(self, `g:${kind}`);
  },
  /** true đúng một lần cho mỗi nhịp, dù nhiều người cùng đỡ nhịp đó */
  firstOnBeat(self: CombatantRuntime, kind: GuardKind, beatIdx: number): boolean {
    const key = `g:b:${kind}:${beatIdx}`;
    if (self.mech?.[key]) return false;
    setMech(self, key, true);
    return true;
  },
  /** đỡ (hoặc phản W) đủ mọi nhịp */
  fullParry(self: CombatantRuntime, hero: CombatantRuntime, move: EnemyMovePattern): boolean {
    return move.hitBeatsMs.length > 0 && guard.of(self, 'p', hero) + guard.of(self, 'c', hero) >= move.hitBeatsMs.length;
  },
  /** không trúng nhịp nào: đỡ, né, phản đủ */
  clean(self: CombatantRuntime, hero: CombatantRuntime, move: EnemyMovePattern): boolean {
    return move.hitBeatsMs.length > 0
      && guard.of(self, 'p', hero) + guard.of(self, 'c', hero) + guard.of(self, 'd', hero) >= move.hitBeatsMs.length;
  },
};

// ---------------------------------------------------------------- đòn của Trùm (dữ liệu nằm ở bosses.ts)

const BOSS_ANIM = { slash: 'combo', meteor: 'leap', wave: 'slam', ray: 'barrage' } as const;

/** Đòn `moveId` của Trùm, đã thêm hoạt ảnh và trạng thái hệ mặc định. */
export function bossMoveById(bossId: string, moveId: string): EnemyMovePattern {
  for (const ph of EXPEDITION_BOSSES_BY_ID[bossId]?.phases ?? []) {
    const m: BossMovePattern | EnemyMovePattern | undefined = ph.moves.find((x) => x.moveId === moveId) ?? ph.support?.find((x) => x.moveId === moveId);
    if (!m) continue;
    if (!m.hitBeatsMs.length) return { ...m };
    return { ...m, anim: m.anim ?? BOSS_ANIM[m.beamStyle], applies: m.applies ?? [{ status: 'element', stacks: 1, turns: 2, chance: 0.75 }] };
  }
  throw new Error(`Không có đòn ${moveId} của ${bossId}`);
}

/** Nối thêm nhát Tuyệt Kỹ (chỉ W phản được) vào cuối chuỗi nhịp. */
export function withFinisher(m: EnemyMovePattern, aoe = false, power = 1.6): EnemyMovePattern {
  const last = m.hitBeatsMs[m.hitBeatsMs.length - 1] ?? 400;
  return {
    ...m,
    targetScope: aoe ? 'all' : m.targetScope,
    moveId: `${m.moveId}_finisher${aoe ? '_aoe' : ''}`,
    hitBeatsMs: [...m.hitBeatsMs, last + 760],
    specialFrom: m.hitBeatsMs.length,
    specialPower: power,
  };
}

/** Bỏ đuôi `_finisher` để so với id đòn gốc. */
export function baseMoveId(moveId: string): string {
  return moveId.replace(/_finisher(_aoe)?$/, '');
}

/** Đảo nhịp: nhanh dần thành chậm dần và ngược lại, giữ nguyên nhịp đầu và nhịp cuối. */
export function mirrorBeats(beats: readonly number[]): number[] {
  const first = beats[0];
  const last = beats[beats.length - 1];
  return beats.map((b) => first + last - b).reverse();
}

/** Đòn không gây sát thương. */
export function stance(moveId: string, nameVi: string, telegraphVi: string): EnemyMovePattern {
  return { moveId, nameVi, telegraphVi, targetScope: 'self', hitBeatsMs: [], powerMult: 0, beamStyle: 'wave' };
}

export function strike(
  moveId: string,
  nameVi: string,
  telegraphVi: string,
  hitBeatsMs: readonly number[],
  powerMult: number,
  more: Partial<EnemyMovePattern> = {},
): EnemyMovePattern {
  return { moveId, nameVi, telegraphVi, targetScope: 'single', hitBeatsMs, powerMult, beamStyle: 'slash', aim: 'random', anim: 'combo', ...more };
}

// ---------------------------------------------------------------- mẫu quái gọi ra

export function realmTier(session: BattleSessionState): number {
  return Math.max(1, Number(session.mapId.slice(0, 2)) || 1);
}

/** Dùng sprite và chỉ số của quái có sẵn, đổi id + tên để mang luật riêng. */
export function broodTemplate(
  session: BattleSessionState,
  monsterId: string,
  enemyId: string,
  nameVi: string,
  mod: { hp?: number; atk?: number; spd?: number; element?: ElementType; weakness?: ElementType } = {},
): EnemyUnitTemplate {
  const t = makeMonsterTemplate(monsterId, realmTier(session), { minion: true });
  return {
    ...t,
    enemyId,
    nameVi,
    element: mod.element ?? t.element,
    weakness: mod.weakness ?? t.weakness,
    maxHp: Math.max(1, Math.round(t.maxHp * (mod.hp ?? 1))),
    atk: Math.max(1, Math.round(t.atk * (mod.atk ?? 1))),
    spd: Math.round(t.spd * (mod.spd ?? 1)),
  };
}

/** Gọi bầy một con cùng loài, yếu hơn. */
export function kinTemplate(session: BattleSessionState, monsterId: string, nameVi: string, hp: number, atk = 0.7): EnemyUnitTemplate {
  return broodTemplate(session, monsterId, `${monsterId}_t${realmTier(session)}`, nameVi, { hp, atk });
}

// ---------------------------------------------------------------- hệ của chiêu Anh Hùng

export function castAffinity(element: ElementType, self: CombatantRuntime): Affinity {
  return affinityOf(element, self);
}

export function castHit(summaryTargets: readonly CombatantRuntime[], self: CombatantRuntime): boolean {
  return summaryTargets.some((t) => t.unitUid === self.unitUid);
}

// ---------------------------------------------------------------- cuồng nộ công bằng

export interface FurySpec {
  /** lượt của địch bắt đầu nổi cuồng nộ */
  start: number;
  nameVi: string;
  color?: string;
  /** mỗi bậc: địch đánh đau hơn */
  out?: number;
  /** mỗi bậc: địch cũng chịu đau hơn */
  taken?: number;
  max?: number;
}

/** phần vòng được rút ngắn sau một lượt không gây sát thương */
const QUICK_AFTER_STANCE = 0.5;

export function turnsOf(self: CombatantRuntime): number {
  return mechNum(self, 'turns');
}

export function furyOf(self: CombatantRuntime): number {
  return mechNum(self, 'fury');
}

/**
 * Gắn luật chống kéo dài: tới lượt `start`, địch nổi cuồng nộ, mỗi lượt thêm một bậc.
 * Công bằng: địch đánh đau hơn nhưng cũng chịu đau hơn, và mọi cách hồi máu của nó tắt.
 */
export function withFury(spec: FurySpec, mech: EncounterMechanic): EncounterMechanic {
  const out = spec.out ?? 0.12;
  const taken = spec.taken ?? 0.16;
  const max = spec.max ?? 12;
  return {
    ...mech,
    hud(session, self) {
      const list = mech.hud?.(session, self) ?? [];
      const f = furyOf(self);
      const left = spec.start - turnsOf(self);
      if (f > 0) list.push({ nameVi: spec.nameVi, kind: 'pips', value: Math.min(f, 5), max: 5, color: spec.color ?? C.red, danger: true, hintVi: 'Nó đánh đau hơn nhưng cũng chịu đau hơn, hết hồi máu. Dứt điểm ngay!' });
      else if (left <= 3) list.push({ nameVi: spec.nameVi, kind: 'note', label: `còn ${Math.max(0, left)} lượt`, color: spec.color ?? C.red, hintVi: 'Sắp nổi cuồng nộ.' });
      return list;
    },
    onMove(ctx, self, move, targets) {
      // lượt không gây sát thương thì bù bằng cách tới lượt sau sớm hơn
      if (!move.hitBeatsMs.length) ctx.api.shiftTurn(self, -QUICK_AFTER_STANCE);
      mech.onMove?.(ctx, self, move, targets);
    },
    onTurnStart(ctx, self) {
      const t = turnsOf(self) + 1;
      setMech(self, 'turns', t);
      if (t >= spec.start) {
        const f = Math.min(max, furyOf(self) + 1);
        setMech(self, 'fury', f);
        if (f === 1) ctx.api.emit(self, self, `${spec.nameVi}!`, 'fury.start');
      } else if (t === spec.start - 2) ctx.api.emit(self, self, `${spec.nameVi} sắp tới!`, 'warn.fury');
      mech.onTurnStart?.(ctx, self);
    },
    planOutgoing(ctx, self, hero, plan) {
      plan.mult *= 1 + out * furyOf(self);
      mech.planOutgoing?.(ctx, self, hero, plan);
    },
    planHitTaken(ctx, self, hero, hit, plan) {
      hit.mult *= 1 + taken * furyOf(self);
      mech.planHitTaken?.(ctx, self, hero, hit, plan);
    },
  };
}

/** Vừa đổi pha: Trùm hành động sớm để luật mới hiện ra ngay. */
export function surge(ctx: HookCtx, self: CombatantRuntime): void {
  if (self.staggerTurns === 0) ctx.api.shiftTurn(self, -0.6);
}

/** Hồi máu cho địch. Cuồng nộ thì không hồi được nữa. */
export function foeHeal(ctx: HookCtx, target: CombatantRuntime, ratio: number, source: CombatantRuntime): number {
  if (furyOf(source) > 0 || furyOf(target) > 0 || !target.alive) return 0;
  return ctx.api.heal(target, target.maxHp * ratio, source);
}

// ---------------------------------------------------------------- HUD

export function pips(nameVi: string, value: number, max: number, color: string, hintVi: string, more: Partial<MechHud> = {}): MechHud {
  return { nameVi, kind: 'pips', value: Math.max(0, Math.min(max, value)), max, color, hintVi, ...more };
}
export function bar(nameVi: string, value: number, max: number, color: string, hintVi: string, more: Partial<MechHud> = {}): MechHud {
  return { nameVi, kind: 'bar', value: Math.max(0, Math.min(max, value)), max, color, hintVi, ...more };
}
export function tag(nameVi: string, label: string, color: string, hintVi: string, more: Partial<MechHud> = {}): MechHud {
  return { nameVi, kind: 'stance', label, color, hintVi, ...more };
}
export function note(nameVi: string, label: string, color: string, hintVi: string, more: Partial<MechHud> = {}): MechHud {
  return { nameVi, kind: 'note', label, color, hintVi, ...more };
}

export { mechNum, mechStr, setMech };
