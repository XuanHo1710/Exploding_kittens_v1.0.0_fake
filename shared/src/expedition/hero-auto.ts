/**
 * Tự đánh: chọn chiêu, lựa chọn kèm chiêu và mục tiêu cho một Anh Hùng. Thuần: không sửa phiên, không ngẫu nhiên.
 * Dùng cho nút tự đánh, mô phỏng cân bằng và test phát lại.
 *
 * Cách chấm: điểm chung (sát thương, Phá Thế, hồi máu, giáp, AP, trạng thái) rồi cộng / nhân phần riêng của từng lối đánh (`JUDGE`).
 * Điểm tính theo đơn vị "một nhịp ATK của chính mình" để các nhân vật so được với nhau.
 */

import { EXP_BALANCE, skillPowerMult } from './balance';
import { affinityBreakMult, affinityDamageMult, affinityOf } from './combat-rules';
import { EXPEDITION_HEROES_BY_ID, EXPEDITION_SKILLS_BY_ID } from './catalog';
import { assaultDamage, assaultTargets, effAtk, effDef, getActiveEnemyMove, getEnemyIntentTargets, resolveSkillFor, skillApCost, stacksOf, type ResolvedSkill } from './battle-engine';
import { kitNum, kitStr } from './combat-hooks';
import { heroKitOf } from './hero-kits';
import { danceEnding, isVeiled } from './hero-kits-b';
import { mixOf } from './hero-kits-a';
import { verseOf } from './hero-kits-c';
import { isOffensive, lowestHp, numList, perk, strList } from './hero-kits-util';
import { heroCombatSkillIds } from './heroes';
import type { BattleSessionState, CombatSkillDefinition, CombatantRuntime, DefenseGrade, TimedHitGrade, TurnActionRecord } from './types';

export interface AutoPick { skillId: string; targetUid?: string; choice?: string }

interface Cand {
  skill: CombatSkillDefinition;
  choice?: string;
  r: ResolvedSkill;
  /** điểm sát thương + Phá Thế lên mục tiêu tốt nhất / cả đám */
  hit: number;
  /** điểm còn lại: hồi máu, giáp, AP, trạng thái */
  other: number;
  target?: CombatantRuntime;
  offensive: boolean;
}

interface View {
  session: BattleSessionState;
  self: CombatantRuntime;
  party: CombatantRuntime[];
  mates: CombatantRuntime[];
  foes: CombatantRuntime[];
  atk: number;
  /** tổng máu thiếu của đội, 0..1 mỗi người */
  hurt: number;
  foe(uid: string): CombatantRuntime | undefined;
}

const mitigation = (t: CombatantRuntime) => 100 / (100 + effDef(t));

function hitScore(v: View, r: ResolvedSkill, t: CombatantRuntime): number {
  const pow = r.hits.reduce((n, h) => n + h.powerMult, 0) * skillPowerMult(v.self.skillLevels?.[r.skill.skillId] ?? 1) * r.power;
  const brk = r.hits.reduce((n, h) => n + h.breakDamage, 0);
  const aff = affinityOf(r.element, t);
  const raw = v.atk * pow * affinityDamageMult(aff) * mitigation(t) * (t.staggerTurns > 0 ? 1.5 : 1) * (t.breakShieldActive && t.staggerTurns === 0 ? 0.55 : 1);
  const dealt = Math.min(raw, t.hp * 1.05);
  const breakPart = t.staggerTurns > 0 || !r.skill.canTriggerBreak ? 0 : Math.min(1, (brk * affinityBreakMult(aff)) / Math.max(1, t.maxBreak));
  return dealt / v.atk + breakPart * 1.2 + (raw >= t.hp ? 0.7 : 0);
}

function scoreBase(v: View, skill: CombatSkillDefinition, choice: string | undefined): Cand {
  const r = resolveSkillFor(v.self, skill, choice);
  const off = isOffensive(r.skill) && r.hits.some((h) => h.powerMult > 0);
  let hit = 0;
  let target: CombatantRuntime | undefined;
  if (off) {
    let best = -1;
    for (const t of v.foes) {
      const s = hitScore(v, r, t);
      if (s > best) { best = s; target = t; }
      if (r.skill.targetScope === 'all_enemies') hit += s;
    }
    if (r.skill.targetScope === 'single_enemy') hit = Math.max(0, best);
  }
  const lv = skillPowerMult(v.self.skillLevels?.[skill.skillId] ?? 1) * r.power;
  let other = (r.skill.apGain - skillApCost(v.self, skill, choice)) * 0.22;
  if (r.skill.healRatio) {
    const per = v.atk * r.skill.healRatio * lv * EXP_BALANCE.combat.healScale;
    for (const a of v.party) {
      const ratio = a.hp / a.maxHp;
      other += (Math.min(a.maxHp - a.hp, per) / v.atk) * (ratio < 0.4 ? 2.4 : ratio < 0.7 ? 1.2 : 0.4);
    }
  }
  if (r.skill.shieldRatio) {
    const per = v.self.maxHp * r.skill.shieldRatio * lv * EXP_BALANCE.combat.shieldScale;
    for (const a of r.skill.targetScope === 'self' ? [v.self] : v.party) other += (Math.max(0, per - a.shieldHp) / v.atk) * (a.hp / a.maxHp < 0.5 ? 0.8 : 0.35);
  }
  if (r.skill.apGrantAlly) for (const a of v.mates) other += Math.min(9 - a.ap, r.skill.apGrantAlly) * 0.2;
  if (r.skill.speedBuffTurns) for (const a of v.party) if (!stacksOf(a, 'haste')) other += 0.2;
  for (const e of r.effects) {
    if (e.kind === 'cleanse') other += 0.15;
    if (e.kind !== 'status') continue;
    if (e.to === 'allies') other += v.party.filter((a) => !stacksOf(a, e.status)).length * 0.12;
    else if (e.to === 'self') other += stacksOf(v.self, e.status) ? 0 : 0.15;
    else for (const t of e.to === 'enemies' ? v.foes : target ? [target] : []) other += stacksOf(t, e.status) ? 0 : 0.15;
  }
  return { skill, choice, r, hit, other, target, offensive: off };
}

const total = (u: CombatantRuntime, key: string) => numList(u, key).reduce((a, b) => a + b, 0);
/** mục tiêu tốt nhất sắp ngã: kết liễu nó trước, đừng đổi sang mục tiêu khác */
const dead = (c: Cand) => Boolean(c.target && c.hit > 0 && c.target.hp / c.target.maxHp < 0.12);

/** Phần riêng của từng lối đánh: trả về điểm cuối. Có thể đổi `c.target`. */
const JUDGE: Readonly<Record<string, (v: View, c: Cand) => number>> = {
  gustave_blade(v, c) {
    const wind = kitNum(v.self, 'wind');
    const last = kitStr(v.self, 'last') === c.skill.skillId && !kitNum(v.self, 'easy');
    if (c.choice === 'storm') {
      const lan = c.r.skill.targetScope === 'single_enemy' ? 0.5 * (v.foes.length - 1) : 0;
      return c.hit * (1 + wind * 0.11) * 1.2 * (1 + lan) + c.other;
    }
    const keepFree = perk(v.self, 'p1') && c.skill.slotKind === 'basic';
    return c.hit * (1 + wind * 0.06) + c.other + (last && !keepFree ? -0.16 * wind : 0.18) - (c.choice === 'flow' ? 0.3 : 0);
  },
  celine_prism(v, c) {
    const wet = kitStr(v.self, 'wet');
    const canvas = strList(v.self, 'canvas');
    const mix = wet && c.choice ? mixOf(wet, c.choice) : undefined;
    let s = c.hit * (c.choice === 'red' ? 1.15 : 1) + c.other;
    if (c.choice === 'blue') s += v.hurt > 0.5 ? 0.35 : 0.12;
    if (c.choice === 'gold') s += v.mates.some((m) => m.ap <= 4) ? 0.35 : 0.05;
    if (mix === 'orange') s += 0.14 * v.party.length;
    if (mix === 'green') s += Math.min(1.6, v.hurt) * 0.9;
    if (mix === 'violet') s += 0.4 * v.foes.length;
    if (mix && !canvas.includes(mix)) s += 0.7;
    if (wet === c.choice) s -= 0.25;
    if (c.skill.slotKind === 'ultimate') {
      const n = new Set([...canvas, ...(mix ? [mix] : [])]).size;
      s += n >= 3 ? 1.2 * v.foes.length + 0.8 : v.hurt > 1.4 ? 0 : -1.2;
    }
    if (c.skill.skillId === 'celine_prism_focus') s += kitNum(v.self, 'load') >= 1 ? -0.1 : 0.1;
    return s;
  },
  bastian_aegis(v, c) {
    const d = kitNum(v.self, 'debt') / v.atk;
    const onTime = d > 0 && kitNum(v.self, 'due') === 1 ? 1.5 : 1;
    const rush = onTime > 1 ? 1.4 : kitNum(v.self, 'due') === 2 ? 1.15 : 1; // sắp đáo hạn: trả được bao nhiêu hay bấy nhiêu
    let s = c.hit + c.other;
    switch (c.skill.skillId) {
      case 'bas_basic': s += d * 0.15 * 0.9 * onTime; break;
      case 'bas_anvil_crush': s += d * (c.choice === 'half' ? 0.5 * 0.95 : onTime > 1 ? 0.95 : 0.8) * onTime * rush; break;
      case 'bas_ult_bastion': s += d * 0.5 * v.foes.length * onTime * rush - (d < 1 ? 0.8 : 0); break;
      case 'bastian_aegis_ward': s += Math.min(d * 0.4, 1.2) * (v.hurt > 0.8 ? 0.8 : 0.3); break;
      case 'bastian_aegis_focus': s += d < 0.5 && v.self.hp / v.self.maxHp > 0.5 ? 0.3 : -0.2; break;
      case 'bas_bulwark': {
        const ally = v.mates.find((m) => m.unitUid === c.choice);
        const weak = lowestHp(v.mates);
        if (kitNum(v.self, 'guardTurns') > 0) s -= 0.6;
        if (ally) s += (ally === weak ? 0.35 : 0) + (v.self.hp / v.self.maxHp > 0.45 ? 0.25 : -0.8);
        else s += v.mates.length ? -0.1 : 0.2;
        break;
      }
      default: break;
    }
    return s;
  },
  lyra_frostbow(v, c) {
    const aim = kitNum(v.self, 'aim');
    const aimed = v.foe(kitStr(v.self, 'aimUid'));
    if (c.offensive && c.r.skill.targetScope === 'single_enemy' && aimed && aim > 0 && !(c.target && c.target.hp < c.target.maxHp * 0.15)) c.target = aimed;
    if (c.choice === 'loose') {
      const k = c.r.skill.targetScope === 'all_enemies' ? aim / 2 : aim;
      return c.hit * (1 + 0.2 * k) * (1 + 0.05 * k) * (aim >= 4 ? 1.3 : 1) + c.other - (aim < 3 ? 0.9 : 0);
    }
    if (c.skill.skillId === 'lyra_frostbow_focus') return c.other + (aim <= 2 ? 0.9 : -0.6);
    if (c.skill.skillId === 'lyra_frostbow_ward') return c.other + (aim >= 3 && !v.self.wardHits ? 0.5 : 0);
    return c.hit + c.other - (c.skill.slotKind === 'ultimate' ? 1.2 : 0);
  },
  kestrel_dune(v, c) {
    const steps = strList(v.self, 'steps');
    const seen = strList(v.self, 'seen');
    const next = [...steps, c.choice ?? 'L'];
    const worth = (id: string): number => {
      const fresh = id !== 'stumble' && !seen.includes(id) ? 0.35 : 0;
      const base: Record<string, number> = {
        LXD: 0.6 * Math.max(0, v.foes.length - 1) * Math.max(0.5, c.hit * 0.5), LDX: c.offensive ? c.hit * 0.5 : 0.3,
        XLD: v.self.hp / v.self.maxHp < 0.6 ? 0.9 : 0.4, XDL: 1.2, DLX: c.offensive ? 0.8 : 0.5, DXL: 0.22 * v.party.filter((p) => p.ap <= 7).length + 0.1,
      };
      return (base[id] ?? 0) + fresh;
    };
    let s = c.hit * (c.choice === 'X' ? 1.12 : c.choice === 'L' ? 1.1 : 1.06) + c.other;
    const end = danceEnding(next, v.self);
    if (end) s += worth(end.id);
    else {
      // nhìn trước: kết điệu tốt nhất còn mở được từ các bước này
      const tails = next.length === 2 ? ['L', 'X', 'D'] : ['LX', 'LD', 'XL', 'XD', 'DL', 'DX'];
      s += 0.5 * Math.max(...tails.map((t) => worth(danceEnding([...next, ...t], v.self)?.id ?? '')));
    }
    if (c.skill.slotKind === 'ultimate') s += c.hit * 0.12 * seen.length - (seen.length < 2 ? 1 : 0);
    return s;
  },
  nereus_tide(v, c) {
    const swell = kitNum(v.self, 'swell');
    const full = swell >= (perk(v.self, 'p2') ? 3 : 4);
    const ebb = kitStr(v.self, 'tide', 'flood') === 'ebb';
    let s = c.hit * (1 + 0.06 * swell) + c.other;
    if (c.skill.skillId === 'ner_basic' && !ebb) s += Math.min(0.5, v.hurt * 0.5);
    if (c.skill.skillId === 'nereus_tide_surge') s += Math.min(0.6, v.hurt * 0.5);
    if (full && c.skill.slotKind !== 'basic' && c.skill.skillId !== 'nereus_tide_focus') s += c.offensive ? 0.4 + v.hurt * 0.6 : 0.9 * v.foes.length;
    if (c.skill.skillId === 'nereus_tide_focus') s += c.choice === 'turn' ? (ebb && v.hurt > 1 ? 0.7 : -0.2) : !ebb && v.hurt > 1 ? 0.3 : -0.1;
    return s;
  },
  corvus_night(v, c) {
    const marks = kitNum(v.self, 'marks');
    const prey = v.foe(kitStr(v.self, 'prey'));
    const veiled = isVeiled(v.self, v.session);
    const line = perk(v.self, 'p1') ? 0.35 : 0.25;
    if (prey && c.offensive && c.r.skill.targetScope === 'single_enemy' && !dead(c)) c.target = prey;
    const onPrey = prey && c.offensive && (c.target === prey || c.r.skill.targetScope === 'all_enemies');
    const low = Boolean(prey && prey.hp / prey.maxHp < line);
    let s = c.hit * (onPrey ? 1 + marks * 0.07 : 1) * (veiled ? 1.3 : 1) * (low && onPrey ? 1.3 : 1) + c.other;
    if (c.skill.skillId === 'cor_umbra_mark') s += marks <= 2 ? 0.7 : 0.1;
    if (c.choice === 'reap') s += low ? 1.2 : marks >= 4 ? 0.5 : -0.8;
    if (c.choice === 'stalk' && marks < 5) s += 0.3;
    if (c.skill.slotKind === 'ultimate') s += low ? 1.5 : prey && prey.staggerTurns > 0 ? 1 : marks >= 4 ? 0.5 : -1.4;
    if (c.skill.skillId === 'corvus_night_ward') s += veiled ? -0.6 : marks >= 2 ? 0.75 : 0.35;
    return s;
  },
  ignis_valkyrie(v, c) {
    const heat = kitNum(v.self, 'heat');
    const hp = v.self.hp / v.self.maxHp;
    let s = c.hit * (1 + heat * 0.004) * (heat >= 70 ? 1.15 : 1) * (c.choice === 'stoke' ? 1.25 : 1) + c.other;
    const add = c.offensive && c.skill.slotKind !== 'ultimate' ? (c.choice === 'stoke' ? 28 : 8) + (c.skill.skillId === 'ignis_valkyrie_surge' ? 18 : 0) : 0;
    if (add && heat + add >= 100) s += 1.2 * v.foes.length - (hp < 0.35 ? 4 : perk(v.self, 'p2') ? 0.4 : 1.3);
    else if (add) s += (add / 28) * 0.25 - (hp < 0.35 && heat + add >= 70 ? 0.5 : 0);
    if (c.skill.slotKind === 'ultimate') s += heat >= 70 ? c.hit * heat * 0.003 : -1.4;
    if (c.skill.skillId === 'ignis_valkyrie_focus') s += heat <= 45 ? 0.45 : -0.5;
    if (c.skill.skillId === 'ignis_valkyrie_ward') s += heat >= 70 && hp < 0.4 ? 1 : -0.4;
    return s;
  },
  marina_abyss(v, c) {
    const notes = strList(v.self, 'notes');
    const verse = kitStr(v.self, 'verse');
    const left = kitNum(v.self, 'verseTurns') * kitNum(v.self, 'versePower');
    let s = c.hit * (c.skill.skillId === 'mar_abyss_geyser' && verse ? 1.2 : 1) + c.other;
    if (c.skill.slotKind === 'ultimate') return verse ? s * (1 + 0.09 * left) + (left >= 4 ? 0.6 : -0.9) : s - 1.8;
    // khúc muốn hát: đội đau thì Ngân, đông địch hoặc đang khoẻ thì Dội, không thì Trầm
    const want = v.hurt > 0.9 ? 'N' : v.foes.length >= 2 || v.foes.some((f) => f.isBoss) ? 'D' : 'T';
    if (c.choice === want) s += 0.3;
    const made = c.choice ? verseOf([...notes, c.choice]) : undefined;
    if (made) s += 0.2 * made.power + (made.verse === verse ? 0.4 : 0);
    if (c.skill.skillId === 'marina_abyss_focus') s += kitNum(v.self, 'breath') === 0 && verse ? 0.4 : 0;
    return s;
  },
  aurelia_eclipse(v, c) {
    const sunny = kitStr(v.self, 'stance', 'sun') === 'sun';
    const ecl = kitNum(v.self, 'ecl') > 0;
    const pow = kitNum(v.self, 'eclPow');
    let s = c.hit * (ecl ? 1.18 * (1 + 0.1 * pow) : sunny ? 1.18 : 0.95) + c.other;
    if (c.skill.slotKind === 'ultimate') s += ecl ? c.hit * 0.16 * pow + 0.8 : -1.6;
    const gain = c.offensive && !ecl ? 1 : 0;
    const sun = Math.min(4, kitNum(v.self, 'sun') + (sunny ? gain : 0));
    const moon = Math.min(4, kitNum(v.self, 'moon') + (sunny ? 0 : gain));
    const cur = sunny ? sun : moon;
    const oth = sunny ? moon : sun;
    if (!ecl) {
      const level = sun === moon ? Math.min(3, sun) : 0;
      const wantTurn = level >= 2 || (level === 0 && cur >= 2 && cur > oth);
      s += (c.choice === 'turn') === wantTurn ? 0.5 + (wantTurn ? 0.4 * level : 0) : 0;
      if (Math.abs(sun - moon) >= 3) s -= 0.6;
    }
    if (c.skill.skillId === 'aurelia_eclipse_focus') s += cur !== oth && Math.abs(cur - oth) === 1 && !ecl ? 0.4 : -0.3;
    return s;
  },
  seraph_glacier(v, c) {
    const n = kitNum(v.self, 'plates');
    const brittle = (t: CombatantRuntime) => stacksOf(t, 'frostbite') >= 2 || stacksOf(t, 'stun') > 0 || t.staggerTurns > 0;
    let s = c.hit + c.other;
    const plate = (0.2 + (0.4 * effDef(v.self)) / v.atk);
    if (c.skill.skillId === 'ser_shatter_lance') {
      const weak = v.foes.find(brittle);
      if (weak && c.choice !== 'hold') c.target = weak;
      const k = c.choice === 'all' ? n : c.choice === 'two' ? 2 : 0;
      s += k * plate * 0.62 * (weak ? 1.6 : 1) * 0.6 - (c.choice === 'all' && !weak && v.self.hp / v.self.maxHp < 0.6 ? 1 : 0);
    }
    if (c.skill.skillId === 'ser_ult_eternal_winter') s += n * plate * 0.36 * v.foes.length * 0.6 - (n < 4 ? 0.8 : 0);
    if (c.skill.skillId === 'seraph_glacier_focus') s += n <= 1 ? 0.9 : n <= 3 ? 0.2 : -0.5;
    if (c.skill.skillId === 'ser_glacier_crown') s += n <= 2 ? 0.5 : 0;
    if (c.skill.skillId === 'ser_basic') s += n <= 4 ? 0.2 : 0;
    if (c.skill.skillId === 'seraph_glacier_ward') s += n >= 4 && v.mates.some((m) => m.hp / m.maxHp < 0.4) ? 0.6 : -0.2;
    return s;
  },
  lumina_chrono(v, c) {
    const hand = kitNum(v.self, 'hand');
    const at = hand + (Number((c.choice ?? 'h1').slice(1)) || 1);
    let s = c.hit + c.other;
    const gap = (from: number) => (from < 6 ? 6 - from : 12 - from);
    if (at === 6) s += 0.22 * v.party.length;
    else if (at === 12) s += 0.5 * v.party.length;
    else if (at > 12 || (hand < 6 && at > 6)) s -= 0.5;
    else s += gap(at) <= 3 ? 0.25 : 0.05;
    if (c.choice === 'h3' && c.skill.skillId !== 'lumina_chrono_focus' && !perk(v.self, 'p1')) s -= 0.25;
    if (c.skill.skillId === 'lum_starfall_prism' && kitNum(v.self, 'echo') > 0) {
      s += Math.min(1.6, kitNum(v.self, 'echo') * (perk(v.self, 'p2') ? 0.75 : 0.5)) * (kitStr(v.self, 'echoScope') === 'all' ? v.foes.length : 1) * 0.6;
    }
    if (c.skill.skillId === 'lum_ult_symphony') s += Math.min(3, (total(v.self, 'wAmt') * 0.7) / v.atk) * (v.hurt > 1 ? 0.9 : 0.4) - 0.8;
    if (c.skill.skillId === 'lum_astral_surge') s += v.mates.length ? 0.4 : 0;
    return s;
  },
  jung_afterglow(v, c) {
    const miss = 1 - v.self.hp / v.self.maxHp;
    const kept = total(v.self, 'trVal') / v.atk;
    let s = c.hit * (1 + miss * 0.3) + c.other;
    if (c.choice === 'leave') {
      const t = c.target;
      const soonDead = v.foes.length === 1 && t ? c.hit * v.atk * 1.6 >= t.hp : Boolean(t && t.hp / t.maxHp < 0.2);
      s = c.hit * (1 + miss * 0.3) * (soonDead ? 0.6 : 0.7 + 0.5 * (1 + miss * 0.8)) + c.other;
    }
    if (c.skill.slotKind === 'ultimate') s += kept * 1.25 * (1 + miss * 0.8) * 0.5 + (strList(v.self, 'trUid').length < 2 ? -1 : 0);
    if (c.skill.skillId === 'jung_afterglow_focus') s += v.self.ap <= 3 && v.self.hp / v.self.maxHp > 0.5 ? 0.3 : -0.6;
    if (c.skill.skillId === 'jung_afterglow_ward') s += miss > 0.5 && !v.self.wardHits ? 0.9 : 0;
    return s;
  },
};

/** Nguồn lực riêng đã sẵn cho tuyệt kỹ: nên để dành AP. */
const ULT_READY: Readonly<Record<string, (v: View) => boolean>> = {
  gustave_blade: (v) => kitNum(v.self, 'wind') >= 3 && v.foes.length >= 2,
  celine_prism: (v) => strList(v.self, 'canvas').length >= 2,
  bastian_aegis: (v) => kitNum(v.self, 'debt') > v.atk * 1.5 && v.foes.length >= 2,
  lyra_frostbow: (v) => kitNum(v.self, 'aim') >= 2,
  kestrel_dune: (v) => strList(v.self, 'seen').length >= 2,
  nereus_tide: (v) => kitNum(v.self, 'swell') >= 2,
  corvus_night: (v) => kitNum(v.self, 'marks') >= 3,
  ignis_valkyrie: (v) => kitNum(v.self, 'heat') >= 45,
  marina_abyss: (v) => kitNum(v.self, 'verseTurns') * kitNum(v.self, 'versePower') >= 3,
  aurelia_eclipse: (v) => kitNum(v.self, 'ecl') > 0 || kitNum(v.self, 'sun') + kitNum(v.self, 'moon') >= 3,
  seraph_glacier: (v) => kitNum(v.self, 'plates') >= 4,
  lumina_chrono: (v) => total(v.self, 'wAmt') > v.atk * 2,
  jung_afterglow: (v) => strList(v.self, 'trUid').length >= 2,
};

/** Chiêu hợp lệ lúc này (đủ AP, đã mở, lựa chọn không bị khoá). */
function candidates(session: BattleSessionState, self: CombatantRuntime): { skill: CombatSkillDefinition; choice?: string }[] {
  const def = EXPEDITION_HEROES_BY_ID[self.templateId];
  if (!def) return [];
  const ids = [...new Set([def.skillIds[0], ...(self.equippedSkillIds ?? heroCombatSkillIds(def))])];
  const out: { skill: CombatSkillDefinition; choice?: string }[] = [];
  for (const id of ids) {
    const skill = EXPEDITION_SKILLS_BY_ID[id];
    if (!skill || skill.heroId !== self.templateId || skill.slotKind === 'passive') continue;
    if (self.unlockedSkillIds && !self.unlockedSkillIds.includes(id)) continue;
    const all = heroKitOf(self.templateId)?.choices?.(session, self, skill) ?? [];
    const open = all.filter((c) => !c.disabled);
    if (all.length) for (const c of open) { if (skillApCost(self, skill, c.id) <= self.ap) out.push({ skill, choice: c.id }); }
    else if (skillApCost(self, skill) <= self.ap) out.push({ skill });
  }
  return out;
}

export function autoPolicy(session: BattleSessionState, self: CombatantRuntime): AutoPick {
  const party = session.combatants.filter((c) => c.side === 'party' && c.alive);
  const all = session.combatants.filter((c) => c.side === 'enemy' && c.alive);
  const seen = all.filter((e) => !e.untargetable);
  const foes = seen.length ? seen : all;
  const v: View = {
    session, self, party, mates: party.filter((p) => p !== self), foes, atk: Math.max(1, effAtk(self)),
    hurt: party.reduce((n, p) => n + (1 - p.hp / p.maxHp), 0),
    foe: (uid) => foes.find((f) => f.unitUid === uid),
  };
  const ultId = EXPEDITION_HEROES_BY_ID[self.templateId]?.skillIds[3];
  const ult = ultId && (!self.unlockedSkillIds || self.unlockedSkillIds.includes(ultId)) && (!self.equippedSkillIds || self.equippedSkillIds.includes(ultId))
    ? EXPEDITION_SKILLS_BY_ID[ultId] : undefined;
  const ultCost = ult ? skillApCost(self, ult) : 99;
  const saving = Boolean(ult) && self.ap >= ultCost - 4 && (ULT_READY[self.templateId]?.(v) ?? false);
  let best: Cand | undefined;
  let bestScore = -Infinity;
  for (const { skill, choice } of candidates(session, self)) {
    const c = scoreBase(v, skill, choice);
    let s = JUDGE[self.templateId]?.(v, c) ?? c.hit + c.other;
    const cost = skillApCost(self, skill, choice);
    // gần đủ AP cho tuyệt kỹ và cơ chế đã sẵn: tiêu AP vào chiêu khác thì tiếc; AP đã đầy thì đừng đánh thường nữa
    if (saving && skill.slotKind !== 'ultimate' && cost > 0) s -= cost * 0.35;
    if (saving && skill.slotKind === 'ultimate') s += 1.2;
    if (cost === 0 && self.ap >= 9) s -= 0.6;
    if (s > bestScore) { bestScore = s; best = c; }
  }
  if (!best) throw new Error(`${self.nameVi} không có chiêu nào dùng được.`);
  const targetUid = best.target?.unitUid ?? foes[0]?.unitUid;
  return { skillId: best.skill.skillId, ...(targetUid ? { targetUid } : {}), ...(best.choice ? { choice: best.choice } : {}) };
}

/** Điểm Loạn Đả của bot theo tay nghề (dùng cho nút tự đánh và mô phỏng cân bằng). */
export const AUTO_ASSAULT_SCORE: Readonly<Record<'moi' | 'quen' | 'gioi', number>> = { moi: 35, quen: 65, gioi: 90 };

/**
 * Loạn Đả nếu đang mở: chọn người và mục tiêu cho nhiều sát thương nhất (không tính phần thừa quá máu còn lại).
 * Hoà nhau thì người có lối đánh cần nguồn lực nhất (ít AP nhất) cầm đầu. undefined = chưa có ai để Loạn Đả.
 */
export function autoAssaultAction(session: BattleSessionState, opts: { stepIndex: number; score: number }): TurnActionRecord | undefined {
  const party = session.combatants.filter((c) => c.side === 'party' && c.alive);
  let best: { actorUid: string; targetUid: string } | undefined;
  let bestScore = -Infinity;
  for (const target of assaultTargets(session)) {
    for (const hero of party) {
      const dealt = Math.min(target.hp, assaultDamage(hero, target, opts.score));
      const s = dealt / Math.max(1, target.maxHp) + (target.isSummon ? 0 : 0.05) - hero.ap * 0.001;
      if (s > bestScore) { bestScore = s; best = { actorUid: hero.unitUid, targetUid: target.unitUid }; }
    }
  }
  return best && { stepIndex: opts.stepIndex, kind: 'assault', ...best, score: opts.score };
}

export interface AutoBattleOpts {
  /** có thì bot Loạn Đả với điểm này mỗi khi địch mở; bỏ trống = không Loạn Đả */
  assaultScore?: number;
  stepIndex: number;
  /** điểm bấm cho mọi nhịp đánh */
  grade?: TimedHitGrade;
  /** kết quả phòng thủ; hàm thì tính theo người và nhịp */
  defense?: DefenseGrade | ((heroUid: string, beatIdx: number) => DefenseGrade);
}

/** Hành động đầy đủ cho lượt đang chờ (của đội hoặc của địch). Không sửa phiên, trừ việc chốt sẵn ý đồ của địch. */
export function autoBattleAction(session: BattleSessionState, opts: AutoBattleOpts): TurnActionRecord {
  const assault = opts.assaultScore === undefined ? undefined : autoAssaultAction(session, { stepIndex: opts.stepIndex, score: opts.assaultScore });
  if (assault) return assault;
  const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid && c.alive);
  if (!actor) throw new Error('Không có ai tới lượt.');
  if (actor.side === 'party') {
    const pick = autoPolicy(session, actor);
    const r = resolveSkillFor(actor, EXPEDITION_SKILLS_BY_ID[pick.skillId], pick.choice);
    const timedHitGrades = isOffensive(r.skill) ? r.hits.map(() => opts.grade ?? 'good') : [];
    return { stepIndex: opts.stepIndex, actorUid: actor.unitUid, kind: 'player_skill', ...pick, timedHitGrades };
  }
  const move = getActiveEnemyMove(session);
  const defenseGrades: Record<string, DefenseGrade[]> = {};
  for (const uid of getEnemyIntentTargets(session)) {
    defenseGrades[uid] = move.hitBeatsMs.map((_, i) => (typeof opts.defense === 'function' ? opts.defense(uid, i) : opts.defense ?? 'hit'));
  }
  return { stepIndex: opts.stepIndex, actorUid: actor.unitUid, kind: 'enemy_turn', defenseGrades };
}
