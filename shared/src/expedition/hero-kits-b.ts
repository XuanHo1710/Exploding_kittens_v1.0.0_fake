/** Lối đánh: Kai, Nerio, Corvin, Rhea. */

import { kitNum, kitStr, setKit, type HeroKit, type KitChoice, type MechHud, type SkillShape } from './combat-hooks';
import { HERO_COMMANDS } from './hero-kits-commands';
import { bump, foes, isOffensive, lowestHp, oncePerAction, perk, selfCost, strList, strike } from './hero-kits-util';
import type { BattleSessionState, CombatantRuntime, SkillHitBeat } from './types';

const beats = (...rows: readonly (readonly [number, number, number])[]): SkillHitBeat[] =>
  rows.map(([powerMult, breakDamage, timedHitOffsetMs]) => ({ powerMult, breakDamage, timedHitOffsetMs }));
const NO_BEATS: readonly SkillHitBeat[] = [{ powerMult: 0, breakDamage: 0, timedHitOffsetMs: 320 }];

// ================================================================ Kai · Điệu Múa Cát

type Step = 'L' | 'X' | 'D';
const STEP_VI: Record<Step, string> = { L: 'Lướt', X: 'Xoay', D: 'Đạp' };
const STEP_DESC: Record<Step, string> = { L: 'dễ chí mạng hơn 15%', X: 'mạnh thêm 12%', D: 'Phá Thế thêm 40%' };
const STEP_HEX: Record<Step, string> = { L: '#8fe3ff', X: '#ffd24a', D: '#ff9b6a' };

export interface DanceEnding { id: string; nameVi: string; descVi: string }
/** Thứ tự ba bước khác nhau ra sáu kết điệu khác nhau. Bước lặp, hoặc lặp đúng kết điệu vừa múa, thì chỉ thành Bước Vấp. */
export const DANCE_ENDINGS: Readonly<Record<string, DanceEnding>> = {
  LXD: { id: 'LXD', nameVi: 'Lốc Cát', descVi: 'chém lan mọi địch' },
  LDX: { id: 'LDX', nameVi: 'Lưỡi Trăng', descVi: 'chắc chắn chí mạng, Xuất Huyết' },
  XLD: { id: 'XLD', nameVi: 'Ảo Ảnh', descVi: 'chặn một đòn, Gia Tốc' },
  XDL: { id: 'XDL', nameVi: 'Gió Ngược', descVi: 'đánh tiếp ngay' },
  DLX: { id: 'DLX', nameVi: 'Cát Lún', descVi: 'đẩy lùi lượt địch, Phá Thế lớn' },
  DXL: { id: 'DXL', nameVi: 'Mưa Vàng', descVi: 'cả đội nhận 1 AP' },
};
const STUMBLE: DanceEnding = { id: 'stumble', nameVi: 'Bước Vấp', descVi: 'chỉ mạnh thêm 10%' };

export function danceEnding(steps: readonly string[], self?: CombatantRuntime): DanceEnding | undefined {
  if (steps.length < 3) return undefined;
  const found = DANCE_ENDINGS[steps.join('')];
  if (found) return self && kitStr(self, 'lastEnd') === found.id ? STUMBLE : found;
  if (self && perk(self, 'p2')) {
    const seen = strList(self, 'seen');
    return Object.values(DANCE_ENDINGS).find((e) => !seen.includes(e.id) && e.id !== kitStr(self, 'lastEnd')) ?? STUMBLE;
  }
  return STUMBLE;
}

export const KAI_KIT: HeroKit = {
  heroId: 'kestrel_dune',
  styleVi: 'Điệu Múa Cát',
  descVi: 'Mỗi chiêu chọn một bước: Lướt, Xoay, Đạp. Ba bước KHÁC nhau theo thứ tự nào thì ra kết điệu nấy (sáu kết điệu: chém lan, chí mạng, chặn đòn, đánh tiếp, đẩy lượt, chia AP). '
    + 'Bước lặp, hoặc múa lại đúng kết điệu vừa rồi, thì thành Bước Vấp. Nanh Vàng mạnh thêm 12% cho mỗi kết điệu khác nhau đã múa. Trúng đòn thì trượt mất bước cuối.',
  command: HERO_COMMANDS.kestrel_dune,
  speedBonus: 12,
  hud(u) {
    const steps = strList(u, 'steps') as Step[];
    const out: MechHud[] = [{
      nameVi: 'Bước múa', kind: 'sequence', items: steps.map((s) => STEP_VI[s]), value: steps.length, max: 3, color: '#eab308', ready: steps.length === 2,
      hintVi: steps.length === 2 ? 'Bước kế là bước kết điệu.' : DANCE_ENDINGS[kitStr(u, 'lastEnd')] ? `Vừa múa ${DANCE_ENDINGS[kitStr(u, 'lastEnd')].nameVi}: đừng múa lại ngay.` : 'Ba bước khác nhau mới ra kết điệu đẹp.',
    }, { nameVi: 'Kết điệu đã múa', kind: 'pips', value: strList(u, 'seen').length, max: 6, color: '#ffe9a8', hintVi: 'Nanh Vàng mạnh thêm theo số này.' }];
    if (kitNum(u, 'tempo')) out.push({ nameVi: 'Nhịp', kind: 'pips', value: kitNum(u, 'tempo'), max: 3, color: '#8fe3ff', hintVi: 'Kết điệu kế mạnh gấp rưỡi.' });
    return out;
  },
  choices(_s, self) {
    const steps = strList(self, 'steps');
    return (['L', 'X', 'D'] as Step[]).map((s): KitChoice => {
      const end = danceEnding([...steps, s], self);
      return { id: s, nameVi: STEP_VI[s], color: STEP_HEX[s], descVi: end ? `Kết: ${end.nameVi} — ${end.descVi}.` : `Bước ${steps.length + 1}: ${STEP_DESC[s]}.` };
    });
  },
  planCast(ctx, self, plan) {
    const step = (plan.choice ?? 'L') as Step;
    const firm = kitNum(self, 'firm') > 0 ? 2 : 1;
    setKit(self, 'firm', 0);
    if (step === 'X') plan.power *= 1 + 0.12 * firm;
    if (step === 'D') plan.brk *= 1 + 0.4 * firm;
    setKit(self, 'critStep', step === 'L' ? 0.15 * firm : 0);
    const steps = [...strList(self, 'steps'), step];
    const end = danceEnding(steps, self);
    setKit(self, 'end', end?.id ?? '');
    if (!end) { setKit(self, 'steps', steps); return; }
    setKit(self, 'steps', []);
    setKit(self, 'lastEnd', end.id);
    const k = end !== STUMBLE && kitNum(self, 'tempo') > 0 ? 1.5 : 1;
    if (k > 1) bump(self, 'tempo', -1, 0, 3);
    setKit(self, 'endK', k);
    if (end === STUMBLE) { plan.power *= 1.1; ctx.api.emit(self, self, 'Bước Vấp', 'kai_stumble'); return; }
    const seen = strList(self, 'seen');
    if (!seen.includes(end.id)) {
      setKit(self, 'seen', [...seen, end.id]);
      if (perk(self, 'p3')) ctx.api.addAp(self, 1);
    }
    const hitting = isOffensive({ targetScope: plan.targetScope });
    if (end.id === 'LXD') {
      if (plan.targetScope === 'single_enemy') plan.cleave = 0.6 * k;
      else if (hitting) plan.power *= 1 + 0.25 * k;
      else for (const e of foes(ctx)) strike(ctx, self, e, 0.6 * k, 'Lốc Cát');
    }
    if (end.id === 'LDX') {
      plan.power *= 1 + 0.15 * k;
      if (hitting) plan.effects = [...plan.effects, { kind: 'status', status: 'bleed', stacks: 2, turns: 3, to: 'target' }];
      else ctx.api.status(self, 'crit_up', 2, 2, self);
    }
    if (end.id === 'XLD') { self.wardHits = Math.min(2, (self.wardHits ?? 0) + 1); ctx.api.status(self, 'haste', 1, Math.round(2 * k), self); }
    if (end.id === 'XDL') plan.keepTurn = true;
    if (end.id === 'DLX') plan.brk *= 1 + 0.3 * k;
    if (end.id === 'DXL') for (const p of ctx.api.party()) ctx.api.addAp(p, k > 1 ? 2 : 1);
    plan.burst = Math.max(plan.burst, 3);
    ctx.api.emit(self, self, `${end.nameVi}!`, `kai_${end.id}`);
  },
  planHit(_ctx, self, _t, hit, plan) {
    hit.critBonus += kitNum(self, 'critStep');
    if (kitStr(self, 'end') === 'LDX') hit.forceCrit = true;
    if (plan.skill.slotKind === 'ultimate') hit.mult *= 1 + 0.12 * strList(self, 'seen').length;
  },
  afterCast(ctx, self, sum) {
    if (kitStr(self, 'end') === 'DLX') {
      const list = sum.targets.length ? sum.targets : foes(ctx);
      for (const t of list) if (t.alive) ctx.api.shiftTurn(t, 0.3 * kitNum(self, 'endK', 1) / (list.length > 1 ? 2 : 1));
    }
    if (sum.plan.skill.slotKind === 'ultimate') setKit(self, 'seen', []);
    if (sum.plan.skill.skillId === 'kestrel_dune_ward') self.wardHits = Math.min(2, (self.wardHits ?? 0) + 1);
    setKit(self, 'end', '');
    setKit(self, 'critStep', 0);
  },
  onCharge(_ctx, self, n) { bump(self, 'tempo', n, 0, 3); },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) bump(self, 'tempo', 1, 0, 3); },
  onParry(_ctx, self) { setKit(self, 'firm', 1); },
  onHurt(ctx, self) {
    const steps = strList(self, 'steps');
    if (!steps.length || perk(self, 'p1') || !oncePerAction(self, 'hurtAt', ctx.session)) return;
    setKit(self, 'steps', steps.slice(0, -1));
    ctx.api.emit(self, self, 'Trượt bước', 'kai_slip');
  },
  onFall(_ctx, self) { setKit(self, 'steps', []); setKit(self, 'lastEnd', ''); setKit(self, 'tempo', 0); setKit(self, 'firm', 0); },
};

// ================================================================ Nerio · Con Nước

const flood = (u: CombatantRuntime) => kitStr(u, 'tide', 'flood') === 'flood';
const swellMax = (u: CombatantRuntime) => (perk(u, 'p2') ? 3 : 4);

export const NERIO_KIT: HeroKit = {
  heroId: 'nereus_tide',
  styleVi: 'Con Nước',
  descVi: 'Con nước tự đổi sau mỗi lượt của Nerio. Triều lên: chiêu thành hồi máu, giáp. Triều xuống: cũng chiêu đó thành đòn công phá. '
    + 'Mỗi chiêu dồn thêm một bậc sóng (mỗi bậc mạnh thêm 6%); từ 2 bậc cả đội hưởng con nước (lên: Tái Sinh, xuống: Cường Lực). '
    + 'Đủ 4 bậc, kỹ năng kế thành Sóng Thần: vừa chữa vừa đánh. Trúng đòn vỡ một bậc sóng.',
  command: HERO_COMMANDS.nereus_tide,
  hud(u) {
    const up = flood(u);
    const swell = kitNum(u, 'swell');
    return [
      { nameVi: 'Con nước', kind: 'stance', label: up ? 'Triều lên' : 'Triều xuống', color: up ? '#5fd6e6' : '#2f7fd0',
        hintVi: `${up ? 'Chiêu đang là hồi máu, giáp.' : 'Chiêu đang là công phá.'} ${kitNum(u, 'hold') ? 'Nước đang đứng: lượt sau không đổi.' : 'Lượt sau đổi.'}` },
      { nameVi: 'Sóng dồn', kind: 'pips', value: swell, max: swellMax(u), color: '#9ff0ff', ready: swell >= swellMax(u),
        hintVi: swell >= swellMax(u) ? 'Kỹ năng kế là Sóng Thần!' : 'Dùng chiêu hoặc né để dồn sóng.' },
    ];
  },
  choices(_s, self, skill) {
    if (skill.skillId !== 'nereus_tide_focus') return [];
    return [
      { id: 'hold', nameVi: 'Giữ con nước', descVi: 'Lượt sau con nước không đổi.', color: '#5fd6e6' },
      { id: 'turn', nameVi: 'Đổi ngay', descVi: `Lượt sau là ${flood(self) ? 'triều xuống' : 'triều lên'}, và được đứng lại thêm một lượt.`, color: '#2f7fd0' },
    ];
  },
  shape(self, skill): SkillShape | undefined {
    const up = flood(self);
    switch (skill.skillId) {
      case 'ner_basic':
        return up ? { hits: beats([0.6, 12, 420]) } : { hits: beats([1.2, 22, 420]) };
      case 'ner_coral_grace':
        return up ? undefined : {
          targetScope: 'single_enemy', healRatio: undefined, hits: beats([0.65, 16, 360], [1.15, 24, 820]), canTriggerBreak: true,
          vfxSpec: { ...skill.vfxSpec, beamStyle: 'wave' }, effects: [{ kind: 'status', status: 'slow', stacks: 1, turns: 2, to: 'target' }],
        };
      case 'ner_riptide_chord':
        return up ? {
          targetScope: 'all_allies', shieldRatio: 0.34, hits: NO_BEATS, vfxSpec: { ...skill.vfxSpec, beamStyle: 'sigil' }, effects: [{ kind: 'cleanse', to: 'allies' }],
        } : undefined;
      case 'ner_ult_leviathan_hymn':
        return up ? undefined : {
          targetScope: 'all_enemies', healRatio: undefined, speedBuffTurns: undefined, apGrantAlly: 1, canTriggerBreak: true,
          hits: beats([0.55, 16, 380], [0.65, 18, 800], [0.75, 20, 1220], [1.05, 26, 1640]), effects: [{ kind: 'status', status: 'atk_down', stacks: 1, turns: 2, to: 'enemies' }],
        };
      case 'nereus_tide_ward':
        return up ? { shieldRatio: 0.32 } : undefined;
      default:
        return undefined;
    }
  },
  planCast(ctx, self, plan) {
    const swell = kitNum(self, 'swell');
    const tsunami = plan.skill.slotKind !== 'basic' && plan.skill.skillId !== 'nereus_tide_focus' && swell >= swellMax(self);
    setKit(self, 'tsunami', tsunami);
    plan.power *= 1 + 0.06 * swell;
    plan.support *= 1 + 0.06 * swell;
    if (!tsunami) return;
    plan.burst = swell;
    plan.power *= 1.25;
    plan.support *= 1.25;
    ctx.api.emit(self, self, 'SÓNG THẦN!', 'nerio_tsunami');
  },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    const hitting = isOffensive({ targetScope: sum.plan.targetScope });
    if (id === 'ner_basic' && flood(self)) {
      const weak = lowestHp(ctx.api.party());
      if (weak) ctx.api.heal(weak, ctx.api.effAtk(self) * 0.4, self);
    }
    if (id === 'nereus_tide_surge') for (const p of ctx.api.party()) ctx.api.heal(p, sum.totalDealt * 0.1, self);
    if (id === 'nereus_tide_focus') {
      if (sum.plan.choice === 'turn') setKit(self, 'tide', flood(self) ? 'ebb' : 'flood');
      setKit(self, 'hold', sum.plan.choice === 'turn' ? 2 : 1);
    }
    if (self.kit?.tsunami) {
      // nửa còn lại của Sóng Thần: đang đánh thì chữa thêm, đang chữa thì đánh thêm
      if (hitting) for (const p of ctx.api.party()) ctx.api.heal(p, ctx.api.effAtk(self) * 0.7, self);
      else for (const e of foes(ctx)) { strike(ctx, self, e, 1.2, 'Sóng Thần'); ctx.api.addBreak(e, 24, self); }
      if (perk(self, 'p3')) for (const p of ctx.api.party()) ctx.api.addAp(p, 1);
      setKit(self, 'swell', perk(self, 'p3') ? 1 : 0);
      setKit(self, 'tsunami', false);
    } else bump(self, 'swell', 1, 0, swellMax(self));
  },
  onTurnEnd(ctx, self) {
    const hold = kitNum(self, 'hold');
    if (hold > 0) bump(self, 'hold', -1, 0, 2);
    else setKit(self, 'tide', flood(self) ? 'ebb' : 'flood');
    if (kitNum(self, 'swell') >= 2) for (const p of ctx.api.party()) ctx.api.status(p, flood(self) ? 'regen' : 'atk_up', 1, 1, self);
  },
  onCharge(_ctx, self, n) { bump(self, 'swell', n, 0, swellMax(self)); },
  onDodge(ctx, self) {
    if (!oncePerAction(self, 'dodgeAt', ctx.session)) return;
    ctx.api.heal(self, self.maxHp * 0.08, self);
    bump(self, 'swell', 1, 0, swellMax(self));
  },
  onParry(ctx, self) {
    if (!oncePerAction(self, 'parryAt', ctx.session)) return;
    setKit(self, 'hold', Math.max(1, kitNum(self, 'hold')));
    if (perk(self, 'p1')) bump(self, 'swell', 1, 0, swellMax(self));
  },
  onHurt(ctx, self) { if (oncePerAction(self, 'hurtAt', ctx.session)) bump(self, 'swell', -1, 0, swellMax(self)); },
  onFall(_ctx, self) { setKit(self, 'swell', 0); setKit(self, 'hold', 0); },
};

// ================================================================ Corvin · Bóng Săn

const MARK_MAX = 5;
export function isVeiled(u: CombatantRuntime, session: BattleSessionState): boolean {
  const pend = kitNum(u, 'veilPend', -1);
  return kitNum(u, 'veil') > 0 || (pend >= 0 && session.round > pend);
}
const unveil = (u: CombatantRuntime) => { setKit(u, 'veil', 0); setKit(u, 'veilPend', -1); setKit(u, 'veilUse', -1); };
const weakLine = (u: CombatantRuntime) => (perk(u, 'p1') ? 0.35 : 0.25);

export const CORVIN_KIT: HeroKit = {
  heroId: 'corvus_night',
  styleVi: 'Bóng Săn',
  descVi: 'Corvin săn một con mồi: mỗi dấu săn (tối đa 5) làm đòn lên con mồi mạnh thêm 7%. Ẩn mình thì đòn địch nhắm riêng vào Corvin đánh trúng bóng, '
    + 'và đòn đầu từ bóng chắc chắn chí mạng, mạnh thêm 25%. Địch dưới 25% máu nhận thêm 30% sát thương; hạ gục bằng Vòng Gặt (gặt dấu) hoặc Chuông Tận thì đánh tiếp ngay. '
    + 'Đánh kẻ khác hoặc trúng đòn thì mất dấu, lộ mình.',
  command: HERO_COMMANDS.corvus_night,
  staggerMult: 1.75,
  hud(u, session) {
    const prey = session.combatants.find((c) => c.unitUid === kitStr(u, 'prey') && c.alive);
    const veiled = isVeiled(u, session);
    return [
      { nameVi: 'Dấu săn', kind: 'pips', value: kitNum(u, 'marks'), max: MARK_MAX, color: '#c084fc', ready: Boolean(prey && prey.hp / prey.maxHp < weakLine(u)),
        label: prey?.nameVi, hintVi: prey ? (prey.hp / prey.maxHp < weakLine(u) ? 'Con mồi đã yếu: kết liễu!' : `Con mồi: ${prey.nameVi}`) : 'Đánh một kẻ để chọn con mồi.' },
      { nameVi: 'Bóng', kind: 'stance', label: veiled ? 'Đang ẩn' : 'Lộ mình', color: veiled ? '#7c3aed' : '#9a8fb0', danger: !veiled && kitNum(u, 'marks') >= 3,
        hintVi: veiled ? 'Đòn kế chắc chắn chí mạng.' : 'Né đòn hoặc Tan Vào Đêm để ẩn.' },
    ];
  },
  choices(_s, self, skill) {
    if (skill.skillId !== 'cor_reaper_arc') return [];
    const n = kitNum(self, 'marks');
    return [
      { id: 'stalk', nameVi: 'Rình thêm', descVi: 'Đánh thường và thêm 1 dấu lên con mồi.', color: '#a78bfa' },
      { id: 'reap', nameVi: `Gặt ${n} dấu`, descVi: `Con mồi nhận thêm ${n * 18}% sát thương, mất hết dấu. Hạ gục thì đánh tiếp.`, color: '#e879f9', disabled: n <= 0 },
    ];
  },
  planCast(ctx, self, plan) {
    const hitting = isOffensive({ targetScope: plan.targetScope });
    const veiled = hitting && isVeiled(self, ctx.session);
    setKit(self, 'ambush', veiled);
    if (veiled) plan.power *= 1.25;
    const reap = plan.choice === 'reap' || plan.skill.slotKind === 'ultimate';
    setKit(self, 'reap', reap && hitting);
    if (reap && hitting) plan.burst = kitNum(self, 'marks');
  },
  planHit(ctx, self, target, hit, plan) {
    if (self.kit?.ambush && hit.beatIdx === 0) hit.forceCrit = true;
    const marks = kitNum(self, 'marks');
    if (target.unitUid === kitStr(self, 'prey')) hit.mult *= 1 + marks * 0.07 + (self.kit?.reap ? marks * 0.11 : 0);
    if (target.hp / target.maxHp < weakLine(self) || (plan.skill.slotKind === 'ultimate' && target.staggerTurns > 0)) {
      hit.mult *= plan.skill.slotKind === 'ultimate' ? 1.5 : 1.3;
    }
    if (plan.skill.skillId === 'corvus_night_surge' && target.unitUid === lowestHp(foes(ctx))?.unitUid) hit.mult *= 1.25;
  },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    if (id === 'corvus_night_ward') setKit(self, 'veil', 1);
    if (!isOffensive({ targetScope: sum.plan.targetScope })) return;
    const main = sum.targets[0];
    const single = sum.plan.targetScope === 'single_enemy';
    if (single && main?.alive) {
      const prey = kitStr(self, 'prey');
      const preyAlive = ctx.api.enemies().some((e) => e.unitUid === prey);
      if (id === 'cor_umbra_mark') {
        if (prey !== main.unitUid && preyAlive) setKit(self, 'marks', 0);
        setKit(self, 'prey', main.unitUid);
        bump(self, 'marks', 2, 0, MARK_MAX);
      } else if (!preyAlive) {
        setKit(self, 'prey', main.unitUid);
        bump(self, 'marks', 1, 0, MARK_MAX);
      } else if (prey === main.unitUid) { if (!self.kit?.reap) bump(self, 'marks', 1, 0, MARK_MAX); }
      else bump(self, 'marks', -1, 0, MARK_MAX);
    }
    if (sum.plan.choice === 'stalk') bump(self, 'marks', 1, 0, MARK_MAX);
    if (id === 'corvus_night_focus' && main?.alive) ctx.api.shiftTurn(main, main.unitUid === kitStr(self, 'prey') ? 0.2 : 0.1);
    if (self.kit?.reap) {
      if (!ctx.api.enemies().some((e) => e.unitUid === kitStr(self, 'prey'))) setKit(self, 'carry', kitNum(self, 'marks'));
      setKit(self, 'marks', 0);
      if (sum.kills > 0) { sum.plan.keepTurn = true; ctx.api.emit(self, self, 'KẾT LIỄU!', 'corvin_execute'); }
    }
    if (self.kit?.ambush && !(perk(self, 'p2') && sum.kills > 0)) unveil(self);
    setKit(self, 'ambush', false);
    setKit(self, 'reap', false);
  },
  onEnemyFall(ctx, self, enemy, byMe) {
    if (byMe) ctx.api.addAp(self, perk(self, 'p3') ? 2 : 1);
    if (enemy.unitUid !== kitStr(self, 'prey')) return;
    const left = Math.max(kitNum(self, 'marks'), kitNum(self, 'carry'));
    setKit(self, 'carry', 0);
    const next = lowestHp(foes(ctx));
    setKit(self, 'prey', next?.unitUid ?? '');
    setKit(self, 'marks', next ? (perk(self, 'p3') ? left : Math.ceil(left / 2)) : 0);
  },
  planIncoming(ctx, self, _attacker, plan) {
    if (!isVeiled(self, ctx.session)) return;
    const use = kitNum(self, 'veilUse', -1);
    if (plan.move.targetScope !== 'single' || (use >= 0 && use !== ctx.session.round)) { unveil(self); return; }
    setKit(self, 'veilUse', ctx.session.round);
    plan.negate = true;
    plan.negateLabelVi = 'Đánh vào bóng';
  },
  onCharge(_ctx, self, n) { bump(self, 'marks', n, 0, MARK_MAX); },
  onDodge(ctx, self) { if (!isVeiled(self, ctx.session) && kitNum(self, 'veilPend', -1) < 0) setKit(self, 'veilPend', ctx.session.round); },
  onParry(ctx, self, attacker) {
    if (!oncePerAction(self, 'parryAt', ctx.session)) return;
    unveil(self);
    const prey = kitStr(self, 'prey');
    if (!ctx.api.enemies().some((e) => e.unitUid === prey)) setKit(self, 'prey', attacker.unitUid);
    if (kitStr(self, 'prey') === attacker.unitUid) bump(self, 'marks', 1, 0, MARK_MAX);
  },
  onHurt(ctx, self) {
    unveil(self);
    if (oncePerAction(self, 'hurtAt', ctx.session)) bump(self, 'marks', -1, 0, MARK_MAX);
  },
  onFall(_ctx, self) { unveil(self); setKit(self, 'marks', 0); setKit(self, 'prey', ''); },
};

// ================================================================ Rhea · Lò Nhiệt

const RED = 70;

export const RHEA_KIT: HeroKit = {
  heroId: 'ignis_valkyrie',
  styleVi: 'Lò Nhiệt',
  descVi: 'Mỗi điểm nhiệt thêm 0,4% sát thương. Khi ra đòn chọn "Giữ lửa" (tăng ít nhiệt) hoặc "Thổi lò" (đòn mạnh thêm 25%, tăng nhiều nhiệt). '
    + 'Từ 70 nhiệt: chí mạng thêm 25% nhưng chịu thêm 20% sát thương. Chạm 100 nhiệt thì QUÁ NHIỆT: nổ lớn lên mọi địch, Rhea mất 14% máu, nhiệt về 0 và lượt sau yếu đi. '
    + 'Sao Nữ Chiến xả hết nhiệt an toàn.',
  command: HERO_COMMANDS.ignis_valkyrie,
  hud(u) {
    const heat = kitNum(u, 'heat');
    return [{
      nameVi: 'Nhiệt', kind: 'bar', value: heat, max: 100, color: heat >= RED ? '#ff4d2e' : '#ff9b4a', ready: heat >= RED, danger: heat >= RED, label: `${heat}`,
      hintVi: kitNum(u, 'cold') ? 'Lò nguội: lượt này đánh yếu 15%.' : heat >= RED ? 'Đỏ rực! Thổi lò nữa có thể quá nhiệt.' : 'Thổi lò để mạnh hơn. 100 là nổ.',
    }];
  },
  choices(_s, self, skill) {
    if (!isOffensive(skill) || skill.slotKind === 'ultimate') return [];
    const heat = kitNum(self, 'heat');
    const add = skill.skillId === 'ignis_valkyrie_surge' ? 18 : 0;
    return [
      { id: 'steady', nameVi: 'Giữ lửa', descVi: `+${8 + add} nhiệt.${heat + 8 + add >= 100 ? ' SẼ QUÁ NHIỆT!' : ''}`, color: '#ff9b4a' },
      { id: 'stoke', nameVi: 'Thổi lò', descVi: `Đòn mạnh thêm 25%, +${28 + add} nhiệt.${heat + 28 + add >= 100 ? ' SẼ QUÁ NHIỆT: nổ lớn, mất 14% máu!' : ''}`, color: '#ff4d2e' },
    ];
  },
  shape(self, skill) {
    return skill.skillId === 'ignis_valkyrie_ward' ? { shieldRatio: +(0.08 + kitNum(self, 'heat') * 0.0032).toFixed(4) } : undefined;
  },
  planCast(_ctx, self, plan) {
    const heat = kitNum(self, 'heat');
    if (!isOffensive({ targetScope: plan.targetScope })) return;
    if (kitNum(self, 'cold') > 0) plan.power *= 0.85;
    plan.power *= 1 + heat * 0.004;
    if (plan.choice === 'stoke') plan.power *= 1.25;
    if (plan.skill.slotKind === 'ultimate') {
      plan.power *= 1 + heat * 0.003;
      plan.burst = Math.ceil(heat / 20);
      if (heat < RED) plan.effects = plan.effects.filter((e) => e.kind !== 'detonate');
    }
  },
  planHit(_ctx, self, _t, hit) { if (kitNum(self, 'heat') >= RED) hit.critBonus += 0.25; },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    setKit(self, 'cold', 0);
    if (id === 'ignis_valkyrie_focus') { bump(self, 'heat', 35, 0, 99); return; }
    if (id === 'ignis_valkyrie_ward') { setKit(self, 'heat', 0); return; }
    if (sum.plan.skill.slotKind === 'ultimate') { setKit(self, 'heat', perk(self, 'p3') ? 35 : 10); return; }
    if (!isOffensive({ targetScope: sum.plan.targetScope })) return;
    const add = (sum.plan.choice === 'stoke' ? 28 : 8) + (id === 'ignis_valkyrie_surge' ? 18 : 0);
    if (bump(self, 'heat', add, 0, 100) < 100) return;
    const p2 = perk(self, 'p2');
    ctx.api.emit(self, self, 'QUÁ NHIỆT!', 'rhea_overheat');
    for (const e of foes(ctx)) { strike(ctx, self, e, p2 ? 2.2 : 1.6, 'Quá nhiệt'); ctx.api.status(e, 'burn', 1, 3, self); }
    selfCost(ctx, self, self.maxHp * (p2 ? 0.07 : 0.14), 'Tự bỏng');
    setKit(self, 'heat', perk(self, 'p3') ? 35 : 0);
    setKit(self, 'cold', 1);
  },
  planIncoming(_ctx, self, _a, plan) { if (kitNum(self, 'heat') >= RED) plan.mult *= 1.2; },
  onCharge(_ctx, self, n) { bump(self, 'heat', 12 * n, 0, 99); },
  onParry(ctx, self) { if (oncePerAction(self, 'parryAt', ctx.session)) bump(self, 'heat', 10, 0, 99); },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) bump(self, 'heat', perk(self, 'p1') ? -4 : -12, 0, 99); },
  onHurt(ctx, self) { if (oncePerAction(self, 'hurtAt', ctx.session)) bump(self, 'heat', 6, 0, 99); },
  onFall(_ctx, self) { setKit(self, 'heat', 0); setKit(self, 'cold', 0); },
};
