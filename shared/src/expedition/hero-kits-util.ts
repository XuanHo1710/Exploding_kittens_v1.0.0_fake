/** Hàm dùng chung cho 13 lối đánh. Không giữ trạng thái; mọi thứ nằm trong `unit.kit`. */

import { affinityDamageMult, affinityOf } from './combat-rules';
import { kitNum, setKit, type HookCtx } from './combat-hooks';
import { EXP_BALANCE } from './balance';
import type { BattleSessionState, CombatSkillDefinition, CombatantRuntime, ElementType } from './types';

/** Nút cây kỹ năng đổi luật: p1 (tầng 2 nhánh C), p2 (tầng 6 nhánh A), p3 (tầng 6 nhánh C). */
export type PerkId = 'p1' | 'p2' | 'p3';

export function perk(u: CombatantRuntime, id: PerkId): boolean {
  const list = u.kit?.perks;
  return Array.isArray(list) && (list as readonly string[]).includes(id);
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/** Cộng vào một số trong kit, kẹp trong [lo, hi]. Trả về giá trị mới. */
export function bump(u: CombatantRuntime, key: string, n: number, lo: number, hi: number): number {
  const v = clamp(kitNum(u, key) + n, lo, hi);
  setKit(u, key, v);
  return v;
}

/** true đúng một lần trong mỗi hành động của trận (một chuỗi đòn của địch là một hành động). */
export function oncePerAction(u: CombatantRuntime, key: string, session: BattleSessionState): boolean {
  if (u.kit?.[key] === session.round) return false;
  setKit(u, key, session.round);
  return true;
}

export function strList(u: CombatantRuntime, key: string): string[] {
  const v = u.kit?.[key];
  return Array.isArray(v) ? [...(v as readonly string[])] : [];
}

export function numList(u: CombatantRuntime, key: string): number[] {
  const v = u.kit?.[key];
  return Array.isArray(v) ? [...(v as readonly number[])] : [];
}

/** Địch còn sống và chọn được; nếu tất cả đang ẩn thì trả về tất cả. */
export function foes(ctx: HookCtx): CombatantRuntime[] {
  const all = ctx.api.enemies();
  const seen = all.filter((e) => !e.untargetable);
  return seen.length ? seen : all;
}

export function lowestHp(units: readonly CombatantRuntime[]): CombatantRuntime | undefined {
  return [...units].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.unitUid.localeCompare(b.unitUid))[0];
}

export function isOffensive(skill: Pick<CombatSkillDefinition, 'targetScope'>): boolean {
  return skill.targetScope === 'single_enemy' || skill.targetScope === 'all_enemies';
}

/** Đòn phụ của cơ chế: có giáp, tương khắc, Lộ Sơ Hở, Choáng. Không chí mạng, không gọi lại hook đánh trúng. */
export function strike(
  ctx: HookCtx, self: CombatantRuntime, target: CombatantRuntime, power: number, label: string,
  opts: { element?: ElementType; pierce?: number; atk?: number } = {},
): number {
  if (!target.alive || power <= 0) return 0;
  const aff = affinityOf(opts.element ?? self.element, target);
  const mit = 100 / (100 + ctx.api.effDef(target) * (1 - clamp(opts.pierce ?? 0, 0, 1)));
  const vuln = 1 + EXP_BALANCE.status.vuln * ctx.api.stacks(target, 'vuln');
  const stagger = target.staggerTurns > 0 ? 1.5 : 1;
  const guard = target.breakShieldActive && target.staggerTurns === 0 ? 0.55 : 1;
  const amount = (opts.atk ?? ctx.api.effAtk(self)) * power * affinityDamageMult(aff) * mit * vuln * stagger * guard * (self.dmgTune ?? 1);
  return ctx.api.damage(target, amount, self, label);
}

/** Tự mất máu, không bao giờ tự giết mình, không bị khiên chặn. */
export function selfCost(ctx: HookCtx, self: CombatantRuntime, amount: number, label: string): number {
  const real = Math.max(0, Math.min(self.hp - 1, Math.round(amount)));
  self.hp -= real;
  if (real > 0) ctx.events.push({ kind: 'kit_hit', actorUid: self.unitUid, targetUid: self.unitUid, amount: real, labelVi: label });
  return real;
}

export function chargeBasicSkill(skill: CombatSkillDefinition): boolean {
  return skill.slotKind === 'basic';
}
