/** Lối đánh: Mara, Aurelia, Soren, Luma, Jung. */

import { kitNum, kitStr, setKit, type HeroKit, type HookCtx, type KitChoice, type MechHud } from './combat-hooks';
import { HERO_COMMANDS } from './hero-kits-commands';
import { bump, clamp, foes, isOffensive, lowestHp, numList, oncePerAction, perk, selfCost, strList, strike } from './hero-kits-util';
import type { CombatantRuntime, ElementType } from './types';

// ================================================================ Mara · Khúc Ca Vực Sâu

type Note = 'T' | 'N' | 'D';
type Verse = 'lull' | 'swell' | 'hammer' | 'choir';
const NOTE_VI: Record<Note, string> = { T: 'Trầm', N: 'Ngân', D: 'Dội' };
const NOTE_HEX: Record<Note, string> = { T: '#4f7df0', N: '#5fe0c8', D: '#f07a5f' };
const VERSE_VI: Record<Verse, string> = { lull: 'Ru Vực', swell: 'Triều Ngân', hammer: 'Búa Nước', choir: 'Hợp Xướng' };
const VERSE_DESC: Record<Verse, string> = {
  lull: 'mọi địch Trì Hoãn và Suy Yếu', swell: 'chữa cả đội', hammer: 'mọi địch trúng sát thương và Phá Thế', choir: 'một ít của cả ba',
};
const VERSE_OF: Record<Note, Verse> = { T: 'lull', N: 'swell', D: 'hammer' };
const VERSE_TURNS_MAX = 5;

/** Ba nốt ghép thành khúc: tính theo số nốt giống nhau, không theo thứ tự. */
export function verseOf(notes: readonly string[]): { verse: Verse; power: number } | undefined {
  if (notes.length < 3) return undefined;
  const count = (n: Note) => notes.filter((x) => x === n).length;
  for (const n of ['T', 'N', 'D'] as Note[]) {
    if (count(n) === 3) return { verse: VERSE_OF[n], power: 2 };
    if (count(n) === 2) return { verse: VERSE_OF[n], power: 1 };
  }
  return { verse: 'choir', power: 1 };
}

function playVerse(ctx: HookCtx, self: CombatantRuntime, mult = 1): void {
  const verse = kitStr(self, 'verse') as Verse | '';
  if (!verse) return;
  const p = kitNum(self, 'versePower', 1);
  const lull = verse === 'lull' ? 1 : 0;
  const choir = verse === 'choir';
  if (lull || choir) for (const e of foes(ctx)) {
    ctx.api.status(e, 'slow', 1, 1, self);
    if (lull) ctx.api.status(e, 'atk_down', Math.min(2, p), 1, self);
  }
  if (verse === 'swell' || choir) for (const m of ctx.api.party()) ctx.api.heal(m, ctx.api.effAtk(self) * (choir ? 0.14 : 0.26) * p * mult, self);
  if (verse === 'hammer' || choir) for (const e of foes(ctx)) {
    strike(ctx, self, e, (choir ? 0.16 : 0.3) * p * mult, VERSE_VI[verse]);
    if (verse === 'hammer') ctx.api.addBreak(e, 6 * p, self);
  }
  ctx.api.emit(self, self, VERSE_VI[verse], `mara_${verse}`);
}

function endVerse(self: CombatantRuntime): void {
  const old = kitStr(self, 'verse') as Verse | '';
  setKit(self, 'verse', '');
  setKit(self, 'verseTurns', 0);
  setKit(self, 'versePower', 0);
  if (!old || !perk(self, 'p2') || strList(self, 'notes').length) return;
  const note = (Object.keys(VERSE_OF) as Note[]).find((n) => VERSE_OF[n] === old);
  if (note) setKit(self, 'notes', [note]);
}

export const MARA_KIT: HeroKit = {
  heroId: 'marina_abyss',
  styleVi: 'Khúc Ca Vực Sâu',
  descVi: 'Mỗi chiêu hát một nốt: Trầm, Ngân, Dội. Ba nốt ghép thành khúc theo nốt nhiều hơn (ba nốt giống nhau thì mạnh gấp đôi, ba nốt khác nhau thành Hợp Xướng). '
    + 'Khúc tự ngân 3 lượt, đầu mỗi lượt của Mara phát tác dụng. Hát lại đúng khúc đang ngân thì dài và mạnh thêm. Kết Khúc dứt khúc thành đòn lớn. '
    + 'Trúng đòn mất từ 12% máu thì khúc đứt một lượt và rơi hết nốt, trừ khi còn hơi.',
  command: HERO_COMMANDS.marina_abyss,
  hud(u) {
    const notes = strList(u, 'notes') as Note[];
    const verse = kitStr(u, 'verse') as Verse | '';
    const out: MechHud[] = [{ nameVi: 'Nốt', kind: 'sequence', items: notes.map((n) => NOTE_VI[n]), value: notes.length, max: 3, color: '#6f9bff', ready: notes.length === 2,
      danger: notes.length > 0 && kitNum(u, 'breath') === 0, hintVi: notes.length === 2 ? 'Nốt kế sẽ thành khúc.' : 'Hát đủ ba nốt để thành khúc.' }];
    if (verse) out.push({ nameVi: VERSE_VI[verse], kind: 'pips', value: kitNum(u, 'verseTurns'), max: VERSE_TURNS_MAX, label: `bậc ${kitNum(u, 'versePower')}`, color: '#3fd0ff',
      hintVi: `${VERSE_DESC[verse]}. Còn ${kitNum(u, 'verseTurns')} lượt.` });
    if (kitNum(u, 'breath')) out.push({ nameVi: 'Hơi', kind: 'pips', value: kitNum(u, 'breath'), max: 3, color: '#d5f3ff', hintVi: 'Mỗi hơi đỡ cho khúc một lần khỏi đứt.' });
    return out;
  },
  choices(_s, self, skill) {
    if (skill.slotKind === 'ultimate') return [];
    const notes = strList(self, 'notes');
    return (['T', 'N', 'D'] as Note[]).map((n): KitChoice => {
      const v = verseOf([...notes, n]);
      const same = v && kitStr(self, 'verse') === v.verse;
      return { id: n, nameVi: NOTE_VI[n], color: NOTE_HEX[n],
        descVi: v ? `Thành ${VERSE_VI[v.verse]} bậc ${v.power}: ${VERSE_DESC[v.verse]}${same ? ' (nối dài khúc đang ngân)' : ''}.` : `Nốt ${notes.length + 1}/3, hướng tới ${VERSE_VI[VERSE_OF[n]]}.` };
    });
  },
  onTurnStart(ctx, self) {
    if (!kitStr(self, 'verse')) return;
    playVerse(ctx, self);
    if (bump(self, 'verseTurns', -1, 0, VERSE_TURNS_MAX) === 0) endVerse(self);
  },
  planCast(_ctx, self, plan) {
    const verse = kitStr(self, 'verse');
    const left = kitNum(self, 'verseTurns') * kitNum(self, 'versePower');
    if (plan.skill.skillId === 'mar_abyss_geyser' && verse) plan.power *= 1.2;
    if (plan.skill.slotKind === 'ultimate') {
      plan.power *= verse ? 1 + 0.09 * left : 0.85;
      plan.burst = left;
    }
  },
  onHit(ctx, self, _t, r) {
    if (r.affinity === 'weak' && oncePerAction(self, 'weakAt', ctx.session)) ctx.api.addAp(self, 1);
  },
  afterCast(ctx, self, sum) {
    if (sum.plan.skill.slotKind === 'ultimate') {
      if (kitStr(self, 'verse')) { playVerse(ctx, self, 2); endVerse(self); ctx.api.emit(self, self, 'KẾT KHÚC!', 'mara_finale'); }
      return;
    }
    if (sum.plan.skill.skillId === 'marina_abyss_focus') bump(self, 'breath', 2, 0, 3);
    const beats = sum.plan.hits.filter((h) => h.powerMult > 0).length;
    if (kitStr(self, 'verse') && beats >= 2 && sum.perfects >= beats) bump(self, 'verseTurns', 1, 0, VERSE_TURNS_MAX);
    const notes = [...strList(self, 'notes'), sum.plan.choice ?? 'T'];
    const made = verseOf(notes);
    if (!made) { setKit(self, 'notes', notes); return; }
    setKit(self, 'notes', []);
    if (kitStr(self, 'verse') === made.verse) {
      bump(self, 'verseTurns', 2, 0, VERSE_TURNS_MAX);
      bump(self, 'versePower', 1, 1, 3);
    } else {
      if (kitStr(self, 'verse') && perk(self, 'p3')) playVerse(ctx, self, 2);
      setKit(self, 'verse', made.verse);
      setKit(self, 'versePower', made.power);
      setKit(self, 'verseTurns', 3);
    }
    ctx.api.emit(self, self, `${VERSE_VI[made.verse]}!`, `mara_${made.verse}`);
  },
  onCharge(_ctx, self, n) { bump(self, 'breath', n, 0, 3); },
  onParry(ctx, self) { if (oncePerAction(self, 'parryAt', ctx.session)) bump(self, 'breath', 1, 0, 3); },
  onDodge(ctx, self) {
    const notes = strList(self, 'notes');
    if (notes.length && oncePerAction(self, 'dodgeAt', ctx.session)) setKit(self, 'notes', notes.slice(0, -1));
  },
  onHurt(ctx, self, _a, dealt) {
    if (dealt < self.maxHp * (perk(self, 'p1') ? 0.2 : 0.12) || (!strList(self, 'notes').length && !kitStr(self, 'verse'))) return;
    if (!oncePerAction(self, 'hurtAt', ctx.session)) return;
    if (kitNum(self, 'breath') > 0) { bump(self, 'breath', -1, 0, 3); return; }
    setKit(self, 'notes', []);
    if (kitStr(self, 'verse') && bump(self, 'verseTurns', -1, 0, VERSE_TURNS_MAX) === 0) { setKit(self, 'verse', ''); setKit(self, 'versePower', 0); }
    ctx.api.emit(self, self, 'Đứt khúc', 'mara_break');
  },
  onFall(_ctx, self) { for (const k of ['verseTurns', 'versePower', 'breath']) setKit(self, k, 0); setKit(self, 'verse', ''); setKit(self, 'notes', []); },
};

// ================================================================ Aurelia · Nhật – Nguyệt

const ORBIT_MAX = 4;
const inSun = (u: CombatantRuntime) => kitStr(u, 'stance', 'sun') === 'sun';
const eclipsed = (u: CombatantRuntime) => kitNum(u, 'ecl') > 0;
/** mức Nhật Thực nếu đổi thế ngay với hai nấc này; 0 = chưa mở được */
function eclipseLevel(u: CombatantRuntime, sun: number, moon: number): number {
  if (sun < 1 || moon < 1) return 0;
  if (sun === moon) return Math.min(3, sun);
  return perk(u, 'p3') && Math.abs(sun - moon) === 1 ? Math.min(3, Math.min(sun, moon)) : 0;
}
function afterGain(u: CombatantRuntime, offensive: boolean): [number, number] {
  const sun = kitNum(u, 'sun');
  const moon = kitNum(u, 'moon');
  if (!offensive || eclipsed(u)) return [sun, moon];
  return inSun(u) ? [Math.min(ORBIT_MAX, sun + 1), moon] : [sun, Math.min(ORBIT_MAX, moon + 1)];
}

export const AURELIA_KIT: HeroKit = {
  heroId: 'aurelia_eclipse',
  styleVi: 'Nhật – Nguyệt',
  descVi: 'Hai thế kiếm. Nhật: đánh mạnh thêm 18% nhưng chịu thêm 15%. Nguyệt: đánh yếu 10%, hút 18% máu, chịu ít hơn 15%. '
    + 'Mỗi đòn đánh đầy một nấc cho thế đang đứng. Đổi thế đúng lúc HAI BÊN BẰNG NHAU thì mở Nhật Thực 2 lượt (mức 1–3 theo số nấc). '
    + 'Phán Quyết trong Nhật Thực là đòn kết. Để lệch 3 nấc thì Lệch Quỹ: mất 6% máu và bên đầy về 0.',
  command: HERO_COMMANDS.aurelia_eclipse,
  hud(u) {
    const sun = kitNum(u, 'sun');
    const moon = kitNum(u, 'moon');
    const next = eclipseLevel(u, ...afterGain(u, true));
    const out: MechHud[] = [
      { nameVi: 'Thế kiếm', kind: 'stance', label: eclipsed(u) ? `NHẬT THỰC ${kitNum(u, 'eclPow')}` : inSun(u) ? 'Nhật' : 'Nguyệt',
        color: eclipsed(u) ? '#ffb020' : inSun(u) ? '#ffd75a' : '#9fb4ff', ready: eclipsed(u) || next > 0,
        hintVi: eclipsed(u) ? `Còn ${kitNum(u, 'ecl')} lượt. Phán Quyết ngay!` : next > 0 ? `Đánh rồi đổi thế lượt này sẽ mở Nhật Thực mức ${next}.` : 'Cân hai bên cho bằng nhau rồi đổi thế.' },
      { nameVi: 'Nhật', kind: 'pips', value: sun, max: ORBIT_MAX, color: '#ffd75a', danger: sun - moon >= 2 },
      { nameVi: 'Nguyệt', kind: 'pips', value: moon, max: ORBIT_MAX, color: '#9fb4ff', danger: moon - sun >= 2 },
    ];
    return out;
  },
  choices(_s, self, skill) {
    const [sun, moon] = afterGain(self, isOffensive(skill));
    const lv = eclipsed(self) ? 0 : eclipseLevel(self, sun, moon);
    return [
      { id: 'stay', nameVi: inSun(self) ? 'Giữ thế Nhật' : 'Giữ thế Nguyệt', descVi: `Sau chiêu: Nhật ${sun}, Nguyệt ${moon}.`, color: inSun(self) ? '#ffd75a' : '#9fb4ff' },
      { id: 'turn', nameVi: inSun(self) ? 'Chuyển sang Nguyệt' : 'Chuyển sang Nhật', descVi: lv > 0 ? `MỞ NHẬT THỰC mức ${lv}!` : 'Đổi thế sau chiêu này.', color: lv > 0 ? '#ffb020' : inSun(self) ? '#9fb4ff' : '#ffd75a' },
    ];
  },
  planCast(ctx, self, plan) {
    const ecl = eclipsed(self);
    if (isOffensive({ targetScope: plan.targetScope })) {
      if (ecl) plan.power *= 1.18 * (1 + 0.1 * kitNum(self, 'eclPow'));
      else plan.power *= inSun(self) ? 1.18 : 0.9;
    }
    if (plan.skill.slotKind === 'ultimate' && ecl) {
      plan.power *= 1 + 0.16 * kitNum(self, 'eclPow');
      plan.burst = kitNum(self, 'eclPow');
    }
    if (plan.skill.skillId === 'aur_eclipse_nova') {
      if (inSun(self) || ecl) plan.effects = [...plan.effects, { kind: 'status', status: 'burn', stacks: 1, turns: 3, to: 'enemies' }];
      if (!inSun(self) || ecl) plan.effects = [...plan.effects, { kind: 'status', status: 'atk_down', stacks: 1, turns: 2, to: 'enemies' }];
    }
    if (plan.skill.skillId === 'aurelia_eclipse_ward') {
      for (const p of ctx.api.party()) {
        if (inSun(self) || ecl) ctx.api.status(p, 'atk_up', 1, 2, self);
        if (!inSun(self) || ecl) ctx.api.status(p, 'regen', 1, 2, self);
      }
    }
  },
  planHit(_ctx, self, _t, hit, plan) {
    hit.critDmgBonus += 0.25 + (eclipsed(self) ? 0.15 * kitNum(self, 'eclPow') : 0);
    if (plan.skill.slotKind === 'ultimate' && eclipsed(self) && hit.beatIdx === plan.hits.length - 1) hit.forceCrit = true;
  },
  onHit(ctx, self, _t, r) { if (r.killed || r.broke) ctx.api.addAp(self, 1); },
  afterCast(ctx, self, sum) {
    const offensive = isOffensive({ targetScope: sum.plan.targetScope });
    const ecl = eclipsed(self);
    const suck = ecl ? 0.12 : inSun(self) ? 0 : perk(self, 'p1') ? 0.3 : 0.18;
    if (suck > 0 && sum.totalDealt > 0) ctx.api.heal(self, sum.totalDealt * suck, self);
    if (!inSun(self) && sum.plan.skill.slotKind === 'basic') ctx.api.addAp(self, 1);
    if (ecl && sum.plan.skill.slotKind === 'ultimate') { setKit(self, 'ecl', 0); setKit(self, 'eclPow', 0); }
    const [sun, moon] = ecl ? [kitNum(self, 'sun'), kitNum(self, 'moon')] : afterGain(self, offensive);
    setKit(self, 'sun', sun);
    setKit(self, 'moon', moon);
    if (sum.plan.skill.skillId === 'aurelia_eclipse_focus') bump(self, sun <= moon ? 'sun' : 'moon', 1, 0, ORBIT_MAX);
    if (sum.plan.choice === 'turn') {
      const lv = eclipsed(self) ? 0 : eclipseLevel(self, kitNum(self, 'sun'), kitNum(self, 'moon'));
      setKit(self, 'stance', inSun(self) ? 'moon' : 'sun');
      if (lv > 0) {
        setKit(self, 'ecl', perk(self, 'p2') ? 4 : 3); // lượt này tính là một
        setKit(self, 'eclPow', lv);
        setKit(self, 'sun', 0);
        setKit(self, 'moon', 0);
        ctx.api.emit(self, self, `NHẬT THỰC ${lv}!`, 'aurelia_eclipse');
      }
    }
    if (Math.abs(kitNum(self, 'sun') - kitNum(self, 'moon')) >= 3) {
      setKit(self, kitNum(self, 'sun') > kitNum(self, 'moon') ? 'sun' : 'moon', 0);
      selfCost(ctx, self, self.maxHp * 0.06, 'Lệch quỹ');
    }
  },
  onTurnEnd(_ctx, self) {
    if (kitNum(self, 'ecl') > 0 && bump(self, 'ecl', -1, 0, 9) === 0) setKit(self, 'eclPow', 0);
  },
  planIncoming(_ctx, self, _a, plan) { if (!eclipsed(self)) plan.mult *= inSun(self) ? 1.15 : 0.85; },
  onCharge(_ctx, self, n) { for (let i = 0; i < n; i++) bump(self, kitNum(self, 'sun') <= kitNum(self, 'moon') ? 'sun' : 'moon', 1, 0, ORBIT_MAX); },
  onParry(ctx, self) { if (oncePerAction(self, 'parryAt', ctx.session) && !eclipsed(self)) bump(self, inSun(self) ? 'sun' : 'moon', 1, 0, ORBIT_MAX); },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session) && !eclipsed(self)) bump(self, inSun(self) ? 'moon' : 'sun', 1, 0, ORBIT_MAX); },
  onHurt(ctx, self) { if (oncePerAction(self, 'hurtAt', ctx.session)) bump(self, inSun(self) ? 'sun' : 'moon', -1, 0, ORBIT_MAX); },
  onFall(_ctx, self) { for (const k of ['sun', 'moon', 'ecl', 'eclPow']) setKit(self, k, 0); },
};

// ================================================================ Soren · Giáp Băng

const plateMax = (u: CombatantRuntime) => (perk(u, 'p2') ? 8 : 6);
const plates = (u: CombatantRuntime) => kitNum(u, 'plates');

/** Bắn `n` mảnh giáp: sát thương theo công và giáp của Soren. */
function firePlates(ctx: HookCtx, self: CombatantRuntime, target: CombatantRuntime, n: number, scale: number, label: string): number {
  if (n <= 0 || !target.alive) return 0;
  const atk = ctx.api.effAtk(self) * 0.2 + ctx.api.effDef(self) * 0.4;
  return strike(ctx, self, target, n * scale, label, { atk });
}

export const SOREN_KIT: HeroKit = {
  heroId: 'seraph_glacier',
  styleVi: 'Giáp Băng',
  descVi: 'Mảnh giáp (tối đa 6) vừa đỡ vừa làm đạn. Mỗi nhịp trúng đòn làm vỡ một mảnh và giảm 40% sát thương. '
    + 'Thương Vỡ Băng phóng kèm 0, 2 hoặc hết mảnh giáp, mỗi mảnh gây Tê Cóng. Mục tiêu đã Tê Cóng 2 tầng, đóng băng hoặc Choáng thì bị ĐẬP VỠ: mảnh giáp nặng gấp 1,6. '
    + 'Hết giáp thì Soren trần trụi, chịu thêm 15%.',
  command: HERO_COMMANDS.seraph_glacier,
  riposteMult: 1.6,
  onBattleStart(_ctx, self) { setKit(self, 'plates', perk(self, 'p2') ? 4 : 2); },
  hud(u) {
    const n = plates(u);
    return [{ nameVi: 'Mảnh giáp', kind: 'pips', value: n, max: plateMax(u), color: '#9fd8ff', ready: n >= 4, danger: n === 0,
      hintVi: n === 0 ? 'Trần trụi: chịu thêm 15%. Kết băng ngay.' : n >= 4 ? 'Đủ giáp để phóng.' : 'Giữ để đỡ hay phóng làm đạn?' }];
  },
  choices(_s, self, skill) {
    if (skill.skillId !== 'ser_shatter_lance') return [];
    const n = plates(self);
    return [
      { id: 'hold', nameVi: 'Giữ giáp', descVi: 'Chỉ đâm, không phóng mảnh nào.', color: '#cfe9ff' },
      { id: 'two', nameVi: 'Phóng 2 mảnh', descVi: 'Phóng hai mảnh, vẫn còn giáp.', color: '#7cc4ff', disabled: n < 2 },
      { id: 'all', nameVi: `Phóng hết (${n})`, descVi: 'Phóng sạch. Rất mạnh nhưng trần trụi.', color: '#3f9bff', disabled: n < 1 },
    ];
  },
  planCast(ctx, self, plan) {
    const id = plan.skill.skillId;
    const n = id === 'ser_shatter_lance' ? (plan.choice === 'all' ? plates(self) : plan.choice === 'two' ? 2 : 0) : id === 'ser_ult_eternal_winter' ? plates(self) : 0;
    setKit(self, 'fire', n);
    setKit(self, 'frozenUid', '');
    if (n > 0) { bump(self, 'plates', -n, 0, plateMax(self)); plan.burst = n; }
    if (id === 'seraph_glacier_ward') {
      const weak = lowestHp(ctx.api.party().filter((p) => p !== self));
      if (weak && plates(self) >= 2) {
        bump(self, 'plates', -2, 0, plateMax(self));
        weak.wardHits = Math.min(2, (weak.wardHits ?? 0) + 1);
        ctx.api.emit(self, weak, 'Nhận giáp băng', 'soren_share');
      }
    }
  },
  planHit(ctx, self, target, hit) {
    // ghi lại mục tiêu đang giòn TRƯỚC khi chiêu này thêm Tê Cóng hay làm Choáng
    if (hit.beatIdx === 0 && (ctx.api.stacks(target, 'frostbite') >= 2 || ctx.api.stacks(target, 'stun') > 0 || target.staggerTurns > 0)) {
      setKit(self, 'frozenUid', `${kitStr(self, 'frozenUid')}|${target.unitUid}`);
    }
  },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    const n = kitNum(self, 'fire');
    setKit(self, 'fire', 0);
    const brittle = (t: CombatantRuntime) => kitStr(self, 'frozenUid').split('|').includes(t.unitUid);
    if (n > 0) {
      let smashed = false;
      for (const t of sum.targets) {
        if (!t.alive) continue;
        const smash = brittle(t);
        smashed ||= smash;
        firePlates(ctx, self, t, n, (id === 'ser_shatter_lance' ? 0.62 : 0.36) * (smash ? 1.6 : 1), smash ? 'ĐẬP VỠ' : 'Mảnh giáp');
        if (smash) { ctx.api.removeStatus(t, 'frostbite'); ctx.api.addBreak(t, 4 * n, self); }
        else ctx.api.status(t, 'frostbite', Math.min(2, n), 3, self);
      }
      if (smashed) {
        ctx.api.emit(self, sum.targets[0], 'ĐẬP VỠ!', 'soren_shatter');
        if (perk(self, 'p3')) bump(self, 'plates', Math.ceil(n / 2), 0, plateMax(self));
      }
    }
    if (id === 'ser_basic') bump(self, 'plates', 1, 0, plateMax(self));
    if (id === 'ser_glacier_crown') bump(self, 'plates', 2, 0, plateMax(self));
    if (id === 'seraph_glacier_focus') bump(self, 'plates', 3, 0, plateMax(self));
    if (id === 'ser_ult_eternal_winter') bump(self, 'plates', Math.min(3, sum.targets.length), 0, plateMax(self));
  },
  planIncoming(ctx, self, _a, plan) {
    if ((self.wardHits ?? 0) > 0) return; // khiên chặn đòn đỡ rồi, giáp băng không vỡ
    if (plates(self) <= 0) { plan.mult *= 1.15; return; }
    plan.mult *= perk(self, 'p1') ? 0.45 : 0.6;
    bump(self, 'plates', -1, 0, plateMax(self));
    ctx.api.emit(self, self, 'Vỡ một mảnh', 'soren_crack');
  },
  onCharge(_ctx, self, n) { bump(self, 'plates', n, 0, plateMax(self)); },
  onParry(ctx, self) {
    if (kitNum(self, 'parryAt', -1) !== ctx.session.round) { setKit(self, 'parryAt', ctx.session.round); setKit(self, 'parryN', 0); }
    if (bump(self, 'parryN', 1, 0, 99) <= 2) bump(self, 'plates', 1, 0, plateMax(self));
  },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) bump(self, 'plates', -1, 0, plateMax(self)); },
  onRiposte(ctx, self, attacker) {
    if (plates(self) <= 0) return;
    bump(self, 'plates', -1, 0, plateMax(self));
    firePlates(ctx, self, attacker, 1, 0.8, 'Trận kiếm băng');
    ctx.api.status(attacker, 'frostbite', 1, 3, self);
  },
  onFall(_ctx, self) { setKit(self, 'plates', 0); setKit(self, 'fire', 0); },
};

// ================================================================ Luma · Kim Đồng Hồ

function addWound(self: CombatantRuntime, uid: string, amount: number): void {
  const ids = strList(self, 'wUid');
  const ns = numList(self, 'wAmt');
  const i = ids.indexOf(uid);
  if (i < 0) { ids.push(uid); ns.push(Math.round(amount)); } else ns[i] = Math.round(ns[i] + amount);
  setKit(self, 'wUid', ids);
  setKit(self, 'wAmt', ns);
}
const woundSum = (u: CombatantRuntime) => numList(u, 'wAmt').reduce((a, b) => a + b, 0);

export const LUMA_KIT: HeroKit = {
  heroId: 'lumina_chrono',
  styleVi: 'Kim Đồng Hồ',
  descVi: 'Mỗi chiêu vặn kim 1, 2 hoặc 3 giờ. Dừng ĐÚNG 6 giờ: chuông nhỏ, cả đội nhận 1 AP. Dừng ĐÚNG 12 giờ: chuông lớn, cả đội được kéo lượt lên và nhận 1 AP, địch bị đẩy lùi. '
    + 'Vặn 3 giờ thì địch sắp tới lượt cũng nhanh lên. Vọng Âm lặp lại đòn gần nhất của đồng đội. Tua Ngược Thiên Hà trả lại máu cả đội vừa mất. Trúng đòn thì kim giật lùi.',
  command: HERO_COMMANDS.lumina_chrono,
  hud(u) {
    const hand = kitNum(u, 'hand');
    const left6 = hand < 6 ? 6 - hand : 12 - hand;
    const out: MechHud[] = [{ nameVi: 'Kim giờ', kind: 'bar', value: hand, max: 12, label: `${hand} giờ`, color: '#e879f9', ready: left6 <= 3,
      hintVi: left6 <= 3 ? `Vặn đúng ${left6} giờ để đánh chuông ${hand < 6 ? 'nhỏ' : 'lớn'}.` : `Còn ${left6} giờ tới chuông ${hand < 6 ? 'nhỏ' : 'lớn'}.` }];
    if (kitNum(u, 'echo')) out.push({ nameVi: 'Vọng Âm', kind: 'note', label: kitStr(u, 'echoName'), color: '#c9b4ff', hintVi: 'Đòn sẽ được Vọng Âm lặp lại.' });
    const w = woundSum(u);
    if (w > 0) out.push({ nameVi: 'Vết thương nhớ', kind: 'note', label: `${w} máu`, color: '#ff9bb3', hintVi: 'Tua Ngược Thiên Hà sẽ trả lại phần lớn. Phai dần mỗi lượt.' });
    return out;
  },
  choices(_s, self, skill) {
    const hand = kitNum(self, 'hand');
    const max = skill.skillId === 'lumina_chrono_focus' ? 5 : 3;
    return Array.from({ length: max }, (_, i): KitChoice => {
      const n = i + 1;
      const at = hand + n;
      const bell = at === 6 ? 'CHUÔNG NHỎ: cả đội 1 AP.' : at === 12 ? 'CHUÔNG LỚN: kéo lượt cả đội, đẩy lùi địch.' : at > 12 || (hand < 6 && at > 6) ? 'Vượt qua chuông.' : `Kim tới ${at} giờ.`;
      const hurry = n === 3 && max === 3 && !perk(self, 'p1') ? ' Địch kế tiếp nhanh lên.' : '';
      return { id: `h${n}`, nameVi: `Vặn ${n} giờ`, descVi: bell + hurry, color: at === 6 || at === 12 ? '#ffd76a' : '#e879f9' };
    });
  },
  onTurnStart(ctx, self) { for (const p of ctx.api.party()) ctx.api.heal(p, p.maxHp * 0.05, self); },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    if (id === 'lum_basic') for (const t of sum.targets) if (t.alive) ctx.api.shiftTurn(t, 0.08);
    if (id === 'lum_astral_surge') {
      const slow = ctx.api.party().filter((p) => p !== self).sort((a, b) => b.actionValue - a.actionValue || a.unitUid.localeCompare(b.unitUid))[0];
      if (slow) { ctx.api.shiftTurn(slow, -0.5); ctx.api.addAp(slow, 2); ctx.api.emit(self, slow, 'Lượt tới sớm', 'luma_haste'); }
    }
    if (id === 'lum_starfall_prism' && kitNum(self, 'echo') > 0) {
      const ally = ctx.api.party().find((p) => p.unitUid === kitStr(self, 'echoUid'));
      const target = sum.targets.find((t) => t.alive);
      if (ally && target) {
        const power = Math.min(1.6, kitNum(self, 'echo') * (perk(self, 'p2') ? 0.75 : 0.5));
        const list = kitStr(self, 'echoScope') === 'all' ? sum.targets.filter((t) => t.alive) : [target];
        for (const t of list) strike(ctx, self, t, power, `Vọng: ${kitStr(self, 'echoName')}`, { element: kitStr(self, 'echoEl') as ElementType, atk: ctx.api.effAtk(ally) });
        ctx.api.emit(self, target, 'VỌNG ÂM!', 'luma_echo');
        sum.plan.burst = 1;
      }
      setKit(self, 'echo', 0);
    }
    if (id === 'lum_ult_symphony') {
      const ids = strList(self, 'wUid');
      const ns = numList(self, 'wAmt');
      for (const p of ctx.api.party()) {
        const i = ids.indexOf(p.unitUid);
        if (i >= 0) ctx.api.heal(p, ns[i] * 0.7, self);
      }
      setKit(self, 'wUid', []);
      setKit(self, 'wAmt', []);
      ctx.api.emit(self, self, 'TUA NGƯỢC!', 'luma_rewind');
    }
    if (id === 'lumina_chrono_ward') for (const e of foes(ctx)) ctx.api.shiftTurn(e, 0.15);
    // vặn kim
    const n = clamp(Number((sum.plan.choice ?? 'h1').slice(1)) || 1, 1, 5);
    const before = kitNum(self, 'hand');
    const at = before + n;
    setKit(self, 'hand', at >= 12 ? at - 12 : at);
    if (n === 3 && id !== 'lumina_chrono_focus' && !perk(self, 'p1')) {
      const next = [...ctx.api.enemies()].sort((a, b) => a.actionValue - b.actionValue || a.unitUid.localeCompare(b.unitUid))[0];
      if (next) ctx.api.shiftTurn(next, -0.12);
    }
    if (at === 6) {
      for (const p of ctx.api.party()) ctx.api.addAp(p, 1);
      ctx.api.emit(self, self, 'Chuông nhỏ', 'luma_bell_small');
    }
    if (at === 12) {
      for (const p of ctx.api.party()) { ctx.api.addAp(p, 1); if (p !== self) ctx.api.shiftTurn(p, -0.3); }
      for (const e of foes(ctx)) ctx.api.shiftTurn(e, 0.2);
      if (perk(self, 'p3')) sum.plan.keepTurn = true;
      ctx.api.emit(self, self, 'CHUÔNG LỚN!', 'luma_bell_big');
    }
  },
  onAllyCast(_ctx, self, ally, sum) {
    if (!isOffensive({ targetScope: sum.plan.targetScope }) || sum.totalDealt <= 0) return;
    setKit(self, 'echo', +sum.plan.hits.reduce((n, h) => n + h.powerMult, 0).toFixed(3));
    setKit(self, 'echoUid', ally.unitUid);
    setKit(self, 'echoEl', sum.plan.element);
    setKit(self, 'echoName', sum.plan.skill.nameVi);
    setKit(self, 'echoScope', sum.plan.targetScope === 'all_enemies' ? 'all' : 'one');
  },
  onTurnEnd(_ctx, self) { setKit(self, 'wAmt', numList(self, 'wAmt').map((n) => Math.round(n * 0.6))); },
  onCharge(_ctx, self, n) { bump(self, 'hand', n, 0, kitNum(self, 'hand') < 6 ? 5 : 11); },
  onParry(ctx, self, attacker) { if (oncePerAction(self, 'parryAt', ctx.session)) ctx.api.shiftTurn(attacker, 0.12); },
  onDodge(ctx, self) { if (oncePerAction(self, 'dodgeAt', ctx.session)) bump(self, 'hand', 1, 0, kitNum(self, 'hand') < 6 ? 5 : 11); },
  onHurt(ctx, self, _a, dealt) {
    addWound(self, self.unitUid, dealt);
    if (oncePerAction(self, 'hurtAt', ctx.session)) bump(self, 'hand', -1, 0, 11);
  },
  onAllyHurt(_ctx, self, ally, _a, dealt) { addWound(self, ally.unitUid, dealt); },
  onFall(_ctx, self) { setKit(self, 'hand', 0); setKit(self, 'echo', 0); setKit(self, 'wUid', []); setKit(self, 'wAmt', []); },
};

// ================================================================ Jung · Tàn Ảnh

interface Trace { uid: string; val: number; left: number }
function traces(u: CombatantRuntime): Trace[] {
  const v = numList(u, 'trVal');
  const t = numList(u, 'trLeft');
  return strList(u, 'trUid').map((uid, i) => ({ uid, val: v[i] ?? 0, left: t[i] ?? 0 }));
}
function saveTraces(u: CombatantRuntime, list: readonly Trace[]): void {
  const keep = list.slice(-12);
  setKit(u, 'trUid', keep.map((t) => t.uid));
  setKit(u, 'trVal', keep.map((t) => Math.round(t.val)));
  setKit(u, 'trLeft', keep.map((t) => t.left));
}
const missing = (u: CombatantRuntime) => 1 - u.hp / u.maxHp;

function blow(ctx: HookCtx, self: CombatantRuntime, list: readonly Trace[], mult: number): void {
  const lost = missing(self) * (perk(self, 'p2') ? 1.2 : 0.8);
  const glow = 1 + kitNum(self, 'glow') * 0.06;
  let any = false;
  for (const t of list) {
    const target = ctx.session.combatants.find((c) => c.unitUid === t.uid && c.alive);
    if (!target || t.val <= 0) continue;
    ctx.api.damage(target, t.val * (1 + lost) * glow * mult, self, 'Tàn ảnh');
    any = true;
  }
  if (!any) return;
  bump(self, 'glow', -1, 0, 5);
  ctx.api.emit(self, self, 'Tàn ảnh nổ', 'jung_blow');
}

export const JUNG_KIT: HeroKit = {
  heroId: 'jung_afterglow',
  styleVi: 'Tàn Ảnh',
  descVi: 'Khi ra đòn chọn "Chém thật" hoặc "Để tàn ảnh". Để tàn ảnh: đòn chỉ còn 70% nhưng 55% sát thương được cất lên mục tiêu, hai lượt sau mới nổ. '
    + 'Lúc nổ, Jung càng ít máu thì càng mạnh (tối đa thêm 80%). Mất máu cũng làm mọi đòn mạnh thêm (tối đa 30%). '
    + 'Rạng Đông Seoul làm mọi tàn ảnh nổ cùng lúc, mạnh hơn 25%. Mục tiêu chết trước thì tàn ảnh tan.',
  command: HERO_COMMANDS.jung_afterglow,
  hud(u, session) {
    const list = traces(u).filter((t) => session.combatants.some((c) => c.unitUid === t.uid && c.alive));
    const soon = list.filter((t) => t.left <= 1).length;
    return [
      { nameVi: 'Tàn ảnh', kind: 'pips', value: Math.min(6, list.length), max: 6, color: '#ff9a2e', ready: list.length >= 3, label: list.length ? `${list.reduce((n, t) => n + t.val, 0)}` : undefined,
        hintVi: soon ? `${soon} vết sẽ nổ đầu lượt tới.` : list.length ? 'Né để thêm vết, đỡ để nổ sớm.' : 'Chọn Để tàn ảnh để cất sát thương.' },
      { nameVi: 'Dư Quang', kind: 'pips', value: kitNum(u, 'glow'), max: 5, color: '#ffe0a8', danger: u.hp / u.maxHp < 0.35, hintVi: u.hp / u.maxHp < 0.35 ? 'Rất nguy, nhưng đang mạnh nhất.' : 'Mỗi Dư Quang làm tàn ảnh nổ mạnh thêm 6%.' },
    ];
  },
  choices(_s, _self, skill) {
    if (!isOffensive(skill)) return [];
    return [
      { id: 'cut', nameVi: 'Chém thật', descVi: 'Trọn sát thương ngay.', color: '#fff0c0' },
      { id: 'leave', nameVi: 'Để tàn ảnh', descVi: '70% ngay, 55% của đòn nổ sau hai lượt. Càng ít máu nổ càng lớn.', color: '#ff9a2e' },
    ];
  },
  planCast(_ctx, self, plan) {
    plan.power *= 1 + missing(self) * 0.3;
    setKit(self, 'leave', plan.choice === 'leave');
    setKit(self, 'acUid', []);
    setKit(self, 'acVal', []);
    if (plan.choice === 'leave') plan.power *= 0.7;
    if (plan.skill.slotKind === 'ultimate') plan.burst = traces(self).length;
  },
  onHit(ctx, self, target, r) {
    if (r.isCrit && oncePerAction(self, 'critAt', ctx.session)) { ctx.api.addAp(self, 1); bump(self, 'glow', 1, 0, 5); }
    if (!self.kit?.leave || r.dealt <= 0) return;
    const ids = strList(self, 'acUid');
    const ns = numList(self, 'acVal');
    const i = ids.indexOf(target.unitUid);
    const add = (r.dealt / 0.7) * 0.55;
    if (i < 0) { ids.push(target.unitUid); ns.push(add); } else ns[i] += add;
    setKit(self, 'acUid', ids);
    setKit(self, 'acVal', ns);
  },
  afterCast(ctx, self, sum) {
    const id = sum.plan.skill.skillId;
    const ids = strList(self, 'acUid');
    const ns = numList(self, 'acVal');
    let list = traces(self);
    if (ids.length) list = [...list, ...ids.map((uid, i) => ({ uid, val: ns[i], left: 2 }))].filter((t) => ctx.session.combatants.some((c) => c.unitUid === t.uid && (c.alive || perk(self, 'p1'))));
    setKit(self, 'acUid', []);
    setKit(self, 'acVal', []);
    setKit(self, 'leave', false);
    if (sum.plan.skill.slotKind === 'ultimate') {
      saveTraces(self, []);
      blow(ctx, self, list, 1.25);
      return;
    }
    if (perk(self, 'p3')) {
      for (const uid of ids) {
        const mine = list.filter((t) => t.uid === uid);
        if (mine.length < 3) continue;
        list = list.filter((t) => t.uid !== uid);
        blow(ctx, self, mine, 1.2);
      }
    }
    saveTraces(self, list);
    if (id === 'jung_afterglow_focus') { selfCost(ctx, self, self.hp * 0.1, 'Đốt nhịp tim'); bump(self, 'glow', 1, 0, 5); }
    if (id === 'jung_afterglow_ward') self.wardHits = Math.min(2, (self.wardHits ?? 0) + 1);
  },
  onTurnStart(ctx, self) {
    const list = traces(self).map((t) => ({ ...t, left: t.left - 1 }));
    saveTraces(self, list.filter((t) => t.left > 0));
    blow(ctx, self, list.filter((t) => t.left <= 0), 1);
  },
  onCharge(_ctx, self, n) { bump(self, 'glow', n, 0, 5); },
  onParry(ctx, self) { if (oncePerAction(self, 'parryAt', ctx.session)) saveTraces(self, traces(self).map((t) => ({ ...t, left: Math.max(1, t.left - 1) }))); },
  onDodge(ctx, self, attacker) {
    if (!oncePerAction(self, 'dodgeAt', ctx.session)) return;
    saveTraces(self, [...traces(self), { uid: attacker.unitUid, val: ctx.api.effAtk(self) * 0.4 * (100 / (100 + ctx.api.effDef(attacker))) * (self.dmgTune ?? 1), left: 2 }]);
    ctx.api.emit(self, attacker, 'Tàn ảnh', 'jung_trace');
  },
  onHurt(ctx, self) {
    if (!oncePerAction(self, 'hurtAt', ctx.session)) return;
    const list = traces(self);
    if (!list.length) return;
    list[list.length - 1].val *= 0.7;
    saveTraces(self, list);
  },
  onEnemyFall(ctx, self, enemy) {
    const next = perk(self, 'p1') ? lowestHp(foes(ctx)) : undefined;
    saveTraces(self, traces(self).flatMap((t) => (t.uid !== enemy.unitUid ? [t] : next ? [{ ...t, uid: next.unitUid }] : [])));
  },
  onFall(_ctx, self) { saveTraces(self, []); setKit(self, 'glow', 0); },
};
