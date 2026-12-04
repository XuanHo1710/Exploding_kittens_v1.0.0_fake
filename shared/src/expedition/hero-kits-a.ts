/** Lối đánh: Miran, Karen, Park, Se Ok. */

import { kitNum, kitStr, setKit, type HeroKit, type HookCtx, type KitChoice, type MechHud } from './combat-hooks';
import { HERO_COMMANDS } from './hero-kits-commands';
import { bump, clamp, foes, isOffensive, lowestHp, numList, oncePerAction, perk, selfCost, strList, strike } from './hero-kits-util';
import type { CombatantRuntime } from './types';

// ================================================================ Miran · Gió Nối

const WIND_MAX = 5;
const WIND_SHORT: Record<string, string> = {
  gus_basic: 'Song', gus_gale_lunge: 'Lướt', gus_overcharge: 'Đạn', gus_ult_tempest: 'Bão',
  gustave_blade_focus: 'Nhử', gustave_blade_ward: 'Màn', gustave_blade_surge: 'Lùa',
};
const stormNeed = (u: CombatantRuntime) => (perk(u, 'p2') ? 4 : WIND_MAX);

export const MIRAN_KIT: HeroKit = {
  heroId: 'gustave_blade',
  styleVi: 'Gió Nối',
  descVi: 'Mỗi lần dùng chiêu KHÁC chiêu trước, Miran được 1 Gió (mỗi Gió thêm 6% sát thương). Lặp lại chiêu vừa dùng thì mất nửa số Gió. '
    + 'Đủ 5 Gió, chọn "Mở Bão Kiếm" khi ra đòn: tiêu hết Gió, thêm hai nhịp, xuyên giáp và chém lan. Trúng đòn mất 1 Gió.',
  command: HERO_COMMANDS.gustave_blade,
  perfectMult: 1.4,
  hud(u) {
    const wind = kitNum(u, 'wind');
    const out: MechHud[] = [{
      nameVi: 'Gió', kind: 'pips', value: wind, max: WIND_MAX, color: '#7ff0b4', ready: wind >= stormNeed(u),
      hintVi: wind >= stormNeed(u) ? 'Đủ gió: chọn Mở Bão Kiếm khi ra đòn.' : 'Đổi chiêu để thêm Gió. Lặp chiêu thì tan nửa Gió.',
    }];
    const chain = strList(u, 'chain');
    if (chain.length) out.push({ nameVi: 'Mạch chiêu', kind: 'sequence', items: chain.map((id) => WIND_SHORT[id] ?? '?'), color: '#c8ffe0',
      hintVi: kitNum(u, 'easy') ? 'Thuận gió: được lặp chiêu một lần.' : `Đừng dùng lại ngay: ${WIND_SHORT[chain[chain.length - 1]] ?? ''}` });
    return out;
  },
  choices(_s, self, skill) {
    if (skill.slotKind === 'basic' || !isOffensive(skill) || kitNum(self, 'wind') < stormNeed(self)) return [];
    return [
      { id: 'flow', nameVi: 'Giữ gió', descVi: 'Ra đòn thường, giữ lại Gió.', color: '#7ff0b4' },
      { id: 'storm', nameVi: 'Mở Bão Kiếm', descVi: 'Tiêu hết Gió: mạnh hơn nhiều, thêm 2 nhịp, xuyên 30% giáp, chém lan.', color: '#e8fff0' },
    ];
  },
  shape(_self, skill, choice) {
    if (choice !== 'storm') return undefined;
    const total = skill.hits.reduce((n, h) => n + h.powerMult, 0);
    const brk = Math.round(skill.hits.reduce((n, h) => n + h.breakDamage, 0) / skill.hits.length);
    const last = skill.hits[skill.hits.length - 1].timedHitOffsetMs;
    return { hits: [...skill.hits, ...[1, 2].map((i) => ({ powerMult: +(total * 0.14).toFixed(2), breakDamage: brk, timedHitOffsetMs: last + i * 230 }))] };
  },
  planCast(_ctx, self, plan) {
    const wind = kitNum(self, 'wind');
    setKit(self, 'storm', plan.choice === 'storm');
    if (plan.choice === 'storm') {
      plan.power *= 1 + wind * 0.11;
      if (plan.targetScope === 'single_enemy') plan.cleave = 0.5;
      plan.burst = wind;
    } else plan.power *= 1 + wind * 0.06;
  },
  planHit(_ctx, self, _t, hit) {
    if (self.kit?.storm) hit.pierce += 0.3;
  },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    if (self.kit?.storm) {
      setKit(self, 'storm', false);
      setKit(self, 'wind', perk(self, 'p2') ? 1 : 0);
      setKit(self, 'chain', [id]);
      setKit(self, 'last', id);
      ctx.api.emit(self, self, 'BÃO KIẾM!', 'miran_storm');
      if (perk(self, 'p3') && sum.kills > 0) sum.plan.keepTurn = true;
      return;
    }
    if (kitStr(self, 'last') === id) {
      if (kitNum(self, 'easy') > 0) setKit(self, 'easy', 0);
      else if (!(perk(self, 'p1') && sum.plan.skill.slotKind === 'basic')) {
        setKit(self, 'wind', Math.floor(kitNum(self, 'wind') / 2));
        setKit(self, 'chain', [id]);
        ctx.api.emit(self, self, 'Gió tan', 'miran_fade');
      }
    } else {
      const beats = sum.plan.hits.filter((h) => h.powerMult > 0).length;
      bump(self, 'wind', beats >= 2 && sum.perfects >= beats ? 2 : 1, 0, WIND_MAX);
      setKit(self, 'chain', [...strList(self, 'chain'), id].slice(-5));
    }
    if (id === 'gustave_blade_ward') setKit(self, 'easy', 1);
    setKit(self, 'last', id);
  },
  onCharge(_ctx, self, n) { bump(self, 'wind', n, 0, WIND_MAX); },
  onParry(ctx, self) { if (oncePerAction(self, 'parryAt', ctx.session)) bump(self, 'wind', 1, 0, WIND_MAX); },
  onDodge(_ctx, self) { setKit(self, 'easy', 1); },
  onHurt(ctx, self) { if (oncePerAction(self, 'hurtAt', ctx.session)) bump(self, 'wind', -1, 0, WIND_MAX); },
  onFall(_ctx, self) { setKit(self, 'wind', 0); setKit(self, 'chain', []); setKit(self, 'last', ''); setKit(self, 'easy', 0); },
};

// ================================================================ Karen · Bảng Màu

type Paint = 'red' | 'blue' | 'gold';
type Mix = 'orange' | 'violet' | 'green';
const PAINT_VI: Record<Paint, string> = { red: 'Đỏ', blue: 'Lam', gold: 'Vàng' };
const PAINT_HEX: Record<Paint, string> = { red: '#ff6b5e', blue: '#5aa9ff', gold: '#ffd24a' };
const MIX_VI: Record<Mix, string> = { orange: 'Cam', violet: 'Tím', green: 'Lục' };
const MIX_DESC: Record<Mix, string> = {
  orange: 'cả đội Cường Lực', violet: 'mọi địch trúng sát thương và Suy Yếu', green: 'hồi máu cả đội, thanh tẩy một người',
};
export function mixOf(a: string, b: string): Mix | undefined {
  const key = [a, b].sort().join('+');
  return key === 'gold+red' ? 'orange' : key === 'blue+red' ? 'violet' : key === 'blue+gold' ? 'green' : undefined;
}

function karenPaint(ctx: HookCtx, self: CombatantRuntime, color: Paint, times: number): void {
  const mates = ctx.api.party();
  if (color === 'blue') {
    const weak = lowestHp(mates);
    if (weak) ctx.api.shield(weak, self.maxHp * 0.07 * times, self);
  } else if (color === 'gold') {
    const low = mates.filter((m) => m !== self).sort((a, b) => a.ap - b.ap || a.unitUid.localeCompare(b.unitUid))[0];
    if (low) ctx.api.addAp(low, times);
  } else {
    const top = [...mates].sort((a, b) => b.atk - a.atk || a.unitUid.localeCompare(b.unitUid))[0];
    if (top) ctx.api.status(top, 'crit_up', times, 1, self);
  }
}

export const KAREN_KIT: HeroKit = {
  heroId: 'celine_prism',
  styleVi: 'Bảng Màu',
  descVi: 'Mỗi chiêu chọn một màu: Đỏ (đòn mạnh thêm 15%, người công cao nhất được Tập Trung), Lam (giáp cho người yếu nhất), Vàng (AP cho người ít AP nhất). '
    + 'Màu còn ướt trộn với màu kế: Đỏ+Vàng = Cam, Đỏ+Lam = Tím, Lam+Vàng = Lục. Cùng màu thì thành Lớp Dày, hiệu ứng gấp đôi nhưng không trộn. '
    + 'Đủ ba màu trộn trên tranh, Bình Minh Trên Vải thành Bức Tranh Trọn. Trúng đòn thì màu ướt trôi mất.',
  command: HERO_COMMANDS.celine_prism,
  onBattleStart(ctx, self) {
    if (ctx.session.combatants.includes(self)) for (const m of ctx.api.party()) m.ap = Math.min(9, m.ap + 1);
  },
  hud(u) {
    const wet = kitStr(u, 'wet') as Paint | '';
    const canvas = strList(u, 'canvas') as Mix[];
    return [
      { nameVi: 'Màu ướt', kind: 'stance', label: wet ? `${PAINT_VI[wet]}${kitNum(u, 'layers') > 1 ? ' (dày)' : ''}` : 'Chưa có', color: wet ? PAINT_HEX[wet] : '#d8d0c0',
        danger: Boolean(wet) && kitNum(u, 'load') === 0, hintVi: wet ? 'Chiêu sau dùng màu khác để trộn. Trúng đòn sẽ trôi màu.' : 'Chọn màu đầu tiên.' },
      { nameVi: 'Tranh', kind: 'sequence', items: canvas.map((m) => MIX_VI[m]), value: canvas.length, max: 3, color: '#fbbf24', ready: canvas.length >= 3,
        hintVi: canvas.length >= 3 ? 'Đủ ba màu: dùng Bình Minh Trên Vải.' : 'Trộn đủ Cam, Tím, Lục.' },
      ...(kitNum(u, 'load') ? [{ nameVi: 'Cọ no màu', kind: 'pips' as const, value: kitNum(u, 'load'), max: 3, color: '#fff2b8' }] : []),
    ];
  },
  choices(_s, self) {
    const wet = kitStr(self, 'wet');
    const layers = kitNum(self, 'layers');
    return (['red', 'blue', 'gold'] as Paint[]).map((c): KitChoice => {
      const m = wet ? mixOf(wet, c) : undefined;
      return {
        id: c, nameVi: PAINT_VI[c], color: PAINT_HEX[c], disabled: wet === c && layers >= 2,
        descVi: m ? `Trộn thành ${MIX_VI[m]}: ${MIX_DESC[m]}.` : wet === c ? (layers >= 2 ? 'Đã quá dày, phải đổi màu.' : 'Lớp Dày: hiệu ứng màu gấp đôi, không trộn.')
          : c === 'red' ? 'Đòn mạnh thêm 15%, người công cao nhất Tập Trung.' : c === 'blue' ? 'Giáp cho người yếu nhất.' : '1 AP cho người ít AP nhất.',
      };
    });
  },
  planCast(ctx, self, plan) {
    const color = (plan.choice ?? 'red') as Paint;
    const wet = kitStr(self, 'wet');
    const mix = wet ? mixOf(wet, color) : undefined;
    const thick = wet === color;
    if (color === 'red') plan.power *= thick ? 1.3 : 1.15;
    karenPaint(ctx, self, color, thick ? 2 : 1);
    setKit(self, 'layers', thick ? kitNum(self, 'layers') + 1 : 1);
    setKit(self, 'wet', color);
    if (plan.skill.skillId === 'celine_prism_surge') {
      plan.effects = [...plan.effects, { kind: 'status', status: color === 'red' ? 'burn' : color === 'blue' ? 'slow' : 'mark', stacks: 1, turns: 2, to: 'enemies' }];
    }
    if (mix) {
      const full = kitNum(self, 'load') > 0;
      if (full) bump(self, 'load', -1, 0, 3);
      const m = full ? 1.5 : 1;
      if (mix === 'orange') for (const p of ctx.api.party()) ctx.api.status(p, 'atk_up', 1, full ? 2 : 1, self);
      if (mix === 'green') {
        for (const p of ctx.api.party()) ctx.api.heal(p, ctx.api.effAtk(self) * 0.3 * m, self);
        const sick = ctx.api.party().find((p) => (p.statuses ?? []).some((s) => ['burn', 'bleed', 'poison', 'frostbite', 'atk_down', 'def_down', 'vuln', 'slow', 'mark'].includes(s.id)));
        if (sick) ctx.api.cleanse(sick, self);
      }
      if (mix === 'violet') for (const e of foes(ctx)) { strike(ctx, self, e, 0.35 * m, 'Tím'); ctx.api.status(e, 'atk_down', 1, 2, self); }
      const canvas = strList(self, 'canvas');
      if (!canvas.includes(mix)) {
        setKit(self, 'canvas', [...canvas, mix]);
        if (perk(self, 'p2')) ctx.api.addAp(self, 1);
      }
      ctx.api.emit(self, self, `Trộn ${MIX_VI[mix]}`, `karen_${mix}`);
    }
    if (plan.skill.slotKind === 'ultimate') {
      const n = strList(self, 'canvas').length;
      plan.support *= 1 + 0.15 * n;
      plan.burst = n;
    }
  },
  afterCast(ctx, self, sum) {
    if (sum.plan.skill.skillId === 'celine_prism_focus') bump(self, 'load', 1, 0, 3);
    if (sum.plan.skill.slotKind !== 'ultimate') return;
    if (strList(self, 'canvas').length >= 3) {
      for (const p of ctx.api.party()) ctx.api.status(p, 'atk_up', 2, 2, self);
      for (const e of foes(ctx)) { strike(ctx, self, e, 1.3, 'Bức Tranh Trọn'); ctx.api.status(e, 'vuln', 1, 2, self); }
      ctx.api.emit(self, self, 'BỨC TRANH TRỌN!', 'karen_masterpiece');
      if (perk(self, 'p3')) sum.plan.keepTurn = true;
    }
    setKit(self, 'canvas', []);
  },
  onCharge(_ctx, self, n) { bump(self, 'load', n, 0, 3); },
  onParry(ctx, self) {
    if (!oncePerAction(self, 'parryAt', ctx.session)) return;
    const low = ctx.api.party().filter((m) => m !== self).sort((a, b) => a.ap - b.ap || a.unitUid.localeCompare(b.unitUid))[0];
    if (low) ctx.api.addAp(low, 1);
  },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) bump(self, 'load', 1, 0, 3); },
  onHurt(ctx, self, _a, dealt) {
    if (!kitStr(self, 'wet') || !oncePerAction(self, 'hurtAt', ctx.session)) return;
    if (perk(self, 'p1') && dealt < self.maxHp * 0.15) return;
    if (kitNum(self, 'load') > 0) { bump(self, 'load', -1, 0, 3); return; }
    setKit(self, 'wet', '');
    setKit(self, 'layers', 0);
    ctx.api.emit(self, self, 'Màu trôi', 'karen_wash');
  },
  onFall(_ctx, self) { setKit(self, 'wet', ''); setKit(self, 'layers', 0); setKit(self, 'canvas', []); setKit(self, 'load', 0); },
};

// ================================================================ Park · Nợ Thép

const debtCap = (u: CombatantRuntime) => Math.round(u.maxHp * (perk(u, 'p2') ? 1.2 : 0.9));
const dueMax = (u: CombatantRuntime) => (perk(u, 'p1') ? 6 : 4);
const debt = (u: CombatantRuntime) => kitNum(u, 'debt');

function borrow(self: CombatantRuntime, amount: number): void {
  if (amount <= 0) return;
  if (debt(self) <= 0) setKit(self, 'due', dueMax(self));
  setKit(self, 'debt', Math.round(clamp(debt(self) + amount, 0, debtCap(self))));
}
/** Lấy ra một phần nợ để trả. Trả về số nợ đã lấy. */
function payDebt(self: CombatantRuntime, ratio: number): number {
  const paid = Math.round(debt(self) * ratio);
  const left = debt(self) - paid;
  setKit(self, 'debt', left);
  if (left <= 0) setKit(self, 'due', 0);
  return paid;
}

export const PARK_KIT: HeroKit = {
  heroId: 'bastian_aegis',
  styleVi: 'Nợ Thép',
  descVi: 'Sát thương Park chịu, đỡ, và đỡ thay đồng đội được ghi thành Nợ Thép. Mỗi lượt nợ sinh lãi 12%. '
    + 'Nện Khiên trả góp 15%, Đe Đòi Nợ trả nửa hoặc hết. Nợ có hạn 4 lượt: trả đúng lượt cuối thì nặng gấp rưỡi, quá hạn thì Vỡ Nợ, Park tự mất nửa số nợ thành máu.',
  command: HERO_COMMANDS.bastian_aegis,
  riposteMult: 1.65,
  hud(u, session) {
    const d = debt(u);
    const due = kitNum(u, 'due');
    const guard = session.combatants.find((c) => c.unitUid === kitStr(u, 'guard') && c.alive);
    return [
      { nameVi: 'Nợ Thép', kind: 'bar', value: d, max: debtCap(u), color: '#f97316', ready: d > 0 && due === 1, danger: d > 0 && due === 1, label: `${d}`,
        hintVi: d <= 0 ? 'Chịu đòn hoặc đỡ để ghi nợ.' : due === 1 ? 'Đáo hạn lượt này! Trả ngay để đòi gấp rưỡi.' : `Còn ${due} lượt nữa tới hạn.` },
      ...(guard && kitNum(u, 'guardTurns') > 0 ? [{ nameVi: 'Đang chắn', kind: 'note' as const, label: guard.nameVi, color: '#ffb37a', hintVi: 'Đòn vào người này sẽ dồn sang Park.' }] : []),
    ];
  },
  choices(session, self, skill) {
    if (skill.skillId === 'bas_anvil_crush') {
      return [
        { id: 'all', nameVi: 'Trả hết', descVi: `Dồn toàn bộ ${debt(self)} Nợ Thép vào địch.`, color: '#f97316' },
        { id: 'half', nameVi: 'Trả nửa', descVi: 'Trả một nửa, phần còn lại tiếp tục sinh lãi.', color: '#ffb37a' },
      ];
    }
    if (skill.skillId === 'bas_bulwark') {
      const mates = session.combatants.filter((c) => c.side === 'party' && c.alive && c.unitUid !== self.unitUid);
      return [
        ...mates.map((m): KitChoice => ({ id: m.unitUid, nameVi: `Chắn cho ${m.nameVi}`, descVi: `Hai lượt: đòn vào ${m.nameVi} dồn sang Park.`, color: '#ffb37a' })),
        { id: 'taunt', nameVi: 'Khiêu Khích', descVi: 'Không chắn riêng ai, buộc địch đánh Park.', color: '#fb7185' },
      ];
    }
    return [];
  },
  planCast(ctx, self, plan) {
    const id = plan.skill.skillId;
    const onTime = debt(self) > 0 && kitNum(self, 'due') === 1 ? 1.5 : 1;
    setKit(self, 'pay', 0);
    if (id === 'bas_basic') setKit(self, 'pay', payDebt(self, 0.15) * 0.9 * onTime);
    if (id === 'bas_anvil_crush') {
      const paid = payDebt(self, plan.choice === 'half' ? 0.5 : 1);
      plan.burst = paid > 0 ? Math.ceil(paid / Math.max(1, self.maxHp * 0.1)) : 0;
      setKit(self, 'pay', paid * 0.95 * onTime);
    }
    if (id === 'bas_ult_bastion') {
      const paid = payDebt(self, 1);
      plan.burst = paid > 0 ? Math.ceil(paid / Math.max(1, self.maxHp * 0.1)) : 0;
      setKit(self, 'pay', paid * 0.55 * onTime);
      for (const p of ctx.api.party()) ctx.api.shield(p, paid * 0.2, self);
    }
    if (id === 'bas_bulwark') {
      if (plan.choice && plan.choice !== 'taunt') { setKit(self, 'guard', plan.choice); setKit(self, 'guardTurns', 3); }
      else { setKit(self, 'guard', ''); ctx.api.status(self, 'taunt', 1, 2, self); }
    }
    if (id === 'bastian_aegis_focus') borrow(self, self.maxHp * 0.12);
    if (id === 'bastian_aegis_ward') {
      const paid = payDebt(self, 0.4);
      for (const p of ctx.api.party()) ctx.api.shield(p, paid * 0.6, self);
    }
  },
  planHit(_ctx, self, _t, hit, plan) {
    // chia tiền nợ theo uy lực từng nhịp
    const total = plan.hits.reduce((n, h) => n + h.powerMult, 0) || 1;
    hit.flat += kitNum(self, 'pay') * ((plan.hits[hit.beatIdx]?.powerMult ?? 0) / total) * (hit.grade === 'perfect' ? 1.15 : 1);
  },
  afterCast(_ctx, self) { setKit(self, 'pay', 0); },
  onTurnEnd(ctx, self) {
    if (kitNum(self, 'guardTurns') > 0 && bump(self, 'guardTurns', -1, 0, 9) === 0) setKit(self, 'guard', '');
    if (debt(self) <= 0) return;
    setKit(self, 'debt', Math.min(debtCap(self), Math.round(debt(self) * (perk(self, 'p2') ? 1.2 : 1.12))));
    if (bump(self, 'due', -1, 0, 9) > 0) return;
    const bad = payDebt(self, 1);
    ctx.api.emit(self, self, 'VỠ NỢ!', 'park_default');
    selfCost(ctx, self, bad * 0.5, 'Vỡ nợ');
    if (perk(self, 'p3')) for (const e of foes(ctx)) ctx.api.damage(e, bad * 0.5 * (self.dmgTune ?? 1), self, 'Vỡ nợ');
  },
  onCharge(_ctx, self, n) { borrow(self, self.maxHp * 0.05 * n); },
  onParry(ctx, self, attacker) { borrow(self, ctx.api.effAtk(attacker) * 0.3 * (100 / (100 + ctx.api.effDef(self)))); },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) setKit(self, 'debt', Math.round(debt(self) * 0.85)); },
  onRiposte(ctx, self, attacker) {
    const paid = payDebt(self, 0.2);
    if (paid > 0 && attacker.alive) ctx.api.damage(attacker, paid * 0.9 * (self.dmgTune ?? 1), self, 'Trả ngay');
  },
  planAllyIncoming(ctx, self, ally, attacker, plan) {
    if (kitStr(self, 'guard') !== ally.unitUid || kitNum(self, 'guardTurns') <= 0) return;
    const amount = plan.base * plan.mult + plan.flat;
    plan.negate = true;
    plan.negateLabelVi = 'Park đỡ thay';
    const ratio = (100 + ctx.api.effDef(ally)) / (100 + ctx.api.effDef(self));
    borrow(self, amount * 0.35);
    ctx.api.damage(self, amount * 0.7 * ratio, attacker, 'Đỡ thay');
  },
  onHurt(_ctx, self, _a, dealt) { borrow(self, dealt); },
  onAllyFall(_ctx, self, ally) { if (kitStr(self, 'guard') === ally.unitUid) { setKit(self, 'guard', ''); setKit(self, 'guardTurns', 0); } },
  onFall(_ctx, self) { for (const k of ['debt', 'due', 'guardTurns', 'pay']) setKit(self, k, 0); setKit(self, 'guard', ''); },
};

// ================================================================ Se Ok · Đường Ngắm

const aimMax = (u: CombatantRuntime) => (perk(u, 'p2') ? 5 : 4);

function weakOn(u: CombatantRuntime, uid: string): number {
  const i = strList(u, 'weakUid').indexOf(uid);
  return i < 0 ? 0 : numList(u, 'weakN')[i] ?? 0;
}
function setWeak(u: CombatantRuntime, uid: string, n: number): void {
  const ids = strList(u, 'weakUid');
  const ns = numList(u, 'weakN');
  const i = ids.indexOf(uid);
  if (i >= 0) { ids.splice(i, 1); ns.splice(i, 1); }
  if (n > 0) { ids.push(uid); ns.push(Math.min(3, n)); }
  setKit(u, 'weakUid', ids);
  setKit(u, 'weakN', ns);
}

export const SEOK_KIT: HeroKit = {
  heroId: 'lyra_frostbow',
  styleVi: 'Đường Ngắm',
  descVi: 'Cuối mỗi lượt chưa buông tên, Se Ok ngắm sâu thêm một nấc (tối đa 4). Chọn "Buông tên" để dùng hết nấc: mỗi nấc thêm 20% sát thương và 12% xuyên giáp; '
    + 'đủ 4 nấc thì chắc chắn chí mạng và xuyên khiên Phá Thế. Nhịp hoàn hảo khi bắn nhanh để lại điểm yếu (tối đa 3), buông tên vào điểm yếu thì Phá Thế lớn. '
    + 'Trúng một đòn là mất sạch đường ngắm. Đổi mục tiêu mất nửa.',
  command: HERO_COMMANDS.lyra_frostbow,
  hud(u, session) {
    const aim = kitNum(u, 'aim');
    const tgt = session.combatants.find((c) => c.unitUid === kitStr(u, 'aimUid') && c.alive);
    const weak = tgt ? weakOn(u, tgt.unitUid) : 0;
    return [
      { nameVi: 'Đường ngắm', kind: 'pips', value: aim, max: aimMax(u), color: '#8fd8ff', ready: aim >= 4, danger: aim > 0,
        hintVi: aim >= 4 ? 'Ngắm đủ sâu: Buông tên!' : aim > 0 ? 'Trúng đòn sẽ mất sạch. Nên né.' : 'Đừng để trúng đòn để ngắm sâu hơn.' },
      ...(tgt ? [{ nameVi: 'Đang nhắm', kind: 'note' as const, label: `${tgt.nameVi}${weak ? ` · ${weak} điểm yếu` : ''}`, color: '#c9ecff' }] : []),
    ];
  },
  choices(_s, self, skill) {
    if (!isOffensive(skill) || kitNum(self, 'aim') <= 0) return [];
    const k = kitNum(self, 'aim');
    return [
      { id: 'snap', nameVi: 'Bắn nhanh', descVi: 'Giữ đường ngắm. Nhịp hoàn hảo để lại điểm yếu.', color: '#c9ecff' },
      { id: 'loose', nameVi: `Buông tên (${k} nấc)`, descVi: `Thêm ${k * 20}% sát thương, xuyên ${k * 12}% giáp${k >= 4 ? ', chắc chắn chí mạng, xuyên khiên' : ''}.`, color: '#38bdf8' },
    ];
  },
  planCast(_ctx, self, plan) {
    const loose = plan.choice === 'loose';
    setKit(self, 'loose', loose);
    if (!loose) return;
    plan.burst = kitNum(self, 'aim');
    if (perk(self, 'p3') && plan.burst >= 4 && plan.targetScope === 'single_enemy') plan.cleave = 0.45;
  },
  planHit(_ctx, self, target, hit, plan) {
    hit.brkMult *= 1.3;
    if (!self.kit?.loose) return;
    const aimUid = kitStr(self, 'aimUid');
    let k = kitNum(self, 'aim');
    if (plan.targetScope === 'all_enemies' || (aimUid && aimUid !== target.unitUid)) k = k / 2;
    hit.mult *= 1 + 0.2 * k;
    hit.pierce += 0.12 * k;
    if (k >= 4) { hit.forceCrit = true; hit.ignoreGuard = true; }
    const w = weakOn(self, target.unitUid);
    hit.brkMult *= 1 + 0.25 * w;
    hit.critDmgBonus += 0.12 * w;
  },
  onHit(_ctx, self, target, r) {
    if (!self.kit?.loose && r.grade === 'perfect' && r.dealt > 0 && !r.killed) setWeak(self, target.unitUid, weakOn(self, target.unitUid) + 1);
  },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    const main = sum.targets[0];
    if (self.kit?.loose) {
      for (const t of sum.targets) {
        const w = weakOn(self, t.unitUid);
        if (w > 0) { ctx.api.addBreak(t, 8 * w, self); setWeak(self, t.unitUid, 0); }
      }
      setKit(self, 'aim', perk(self, 'p2') ? 1 : 0);
      setKit(self, 'released', true);
    } else if (main && sum.plan.targetScope === 'single_enemy') {
      if (kitStr(self, 'aimUid') && kitStr(self, 'aimUid') !== main.unitUid) setKit(self, 'aim', Math.floor(kitNum(self, 'aim') / 2));
    }
    if (main && sum.plan.targetScope === 'single_enemy') setKit(self, 'aimUid', main.alive ? main.unitUid : '');
    setKit(self, 'loose', false);
    if (id === 'lyra_frostbow_focus') bump(self, 'aim', 1, 0, aimMax(self));
    if (id === 'lyra_frostbow_ward') self.wardHits = Math.min(2, (self.wardHits ?? 0) + 1);
  },
  onTurnEnd(_ctx, self) {
    if (!self.kit?.released) bump(self, 'aim', 1, 0, aimMax(self));
    setKit(self, 'released', false);
  },
  onCharge(_ctx, self, n) { bump(self, 'aim', n, 0, aimMax(self)); },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) bump(self, 'aim', 1, 0, aimMax(self)); },
  onParry(ctx, self) { if (!perk(self, 'p1') && oncePerAction(self, 'parryAt', ctx.session)) bump(self, 'aim', -1, 0, aimMax(self)); },
  onHurt(ctx, self) {
    if (kitNum(self, 'aim') <= 0) return;
    setKit(self, 'aim', 0);
    ctx.api.emit(self, self, 'Mất ngắm', 'seok_break');
  },
  onEnemyFall(_ctx, self, enemy) {
    setWeak(self, enemy.unitUid, 0);
    if (kitStr(self, 'aimUid') === enemy.unitUid) setKit(self, 'aimUid', '');
  },
  onFall(_ctx, self) { setKit(self, 'aim', 0); setKit(self, 'aimUid', ''); setKit(self, 'weakUid', []); setKit(self, 'weakN', []); },
};
