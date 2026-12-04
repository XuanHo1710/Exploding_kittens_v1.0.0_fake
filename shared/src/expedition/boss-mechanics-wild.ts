/**
 * Thói quen riêng của quái thường và thú (khoá theo `monsterId`). Mỗi loài một ý đơn giản, nhìn là hiểu.
 * Bộ ba đòn của từng loài vẫn do `monster-moves.ts` sinh ra.
 */

import type { EncounterMechanic, HookCtx, IncomingPlan, MechHud } from './combat-hooks';
import { ELEMENT_STATUS, affinityOf } from './combat-rules';
import {
  C, ELEMENT_VI, breakBy, castAffinity, castHit, foeHeal, guard, kinTemplate, livingHero, mechNum, mechStr, note, otherFoes, pct, pips,
  realmTier, setMech, softDamage, stance, strike, tag, vanish, withFury,
} from './boss-mechanics-kit';
import { EXPEDITION_MONSTERS_BY_ID, bestiaryIdOf, makeMonsterTemplate } from './bestiary';
import { MONSTER_TRAITS, MONSTER_TRAIT_TUNING, TRAIT_MECH_KEYS, type MonsterTraitId } from './monster-traits';
import { monsterKeyOf } from './monster-moves';
import type { CombatantRuntime, ElementType, EnemyMovePattern } from './types';

const wild = (mech: EncounterMechanic): EncounterMechanic => withFury({ start: 16, nameVi: 'Sốt Ruột' }, mech);

function tick(self: CombatantRuntime, key: string): void {
  const n = mechNum(self, key);
  if (n > 0) setMech(self, key, n - 1);
}

/** Phần tử yếu máu nhất phe địch (kể cả chính nó). */
function weakestMate(ctx: HookCtx, self: CombatantRuntime): CombatantRuntime {
  return [self, ...otherFoes(ctx.session, self)].sort((a, b) => pct(a) - pct(b) || a.unitUid.localeCompare(b.unitUid))[0];
}

/** Đòn gây sát thương một lần khi bị hạ bởi `hero`. */
function burstOnDeath(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, label: string, fx: string, ratio: number): void {
  ctx.api.emit(self, hero, label, fx);
  softDamage(ctx, hero, hero.maxHp * ratio, self, label);
}

// =============================================================== VÙNG I

/** Tách đôi khi mất nửa máu (một lần). */
const verdantSlime = wild({
  id: 'verdant_slime',
  nameVi: 'Tách Đôi',
  descVi: 'Mất nửa máu thì tách thêm một con nhỏ.',
  counterVi: 'Đánh thật mạnh để hạ luôn, hoặc dùng chiêu toàn thể.',
  onHeroCast(ctx, self) {
    if (pct(self) > 0.5 || self.isSummon || mechNum(self, 'split')) return;
    setMech(self, 'split', 1);
    const k = ctx.api.summon(kinTemplate(ctx.session, 'verdant_slime', 'Slime Con', 0.4), self);
    if (k) ctx.api.emit(self, k, 'Tách đôi', 'call.slime_split');
  },
});

/** Móc túi: đòn trúng đầu tiên mỗi lượt trộm 1 AP, bị Choáng thì trả. */
const briarGoblin = wild({
  id: 'briar_goblin',
  nameVi: 'Móc Túi',
  descVi: 'Đánh trúng thì trộm 1 AP (giữ tối đa hai).',
  counterVi: 'Đỡ hoặc né để khỏi mất. Phá Thế hoặc hạ nó để lấy lại.',
  hud: (_s, self) => mechNum(self, 'loot') ? [pips('AP trộm', mechNum(self, 'loot'), 2, C.gold, 'Hạ nó để lấy lại.')] : [],
  onMove: (_ctx, self) => setMech(self, 'done', 0),
  onLanded(ctx, self, hero) {
    if (mechNum(self, 'done') || hero.ap <= 0 || mechNum(self, 'loot') >= 2) return;
    setMech(self, 'done', 1);
    setMech(self, 'loot', mechNum(self, 'loot') + 1);
    ctx.api.addAp(hero, -1);
    ctx.api.emit(self, hero, 'Bị móc túi', 'steal.goblin_ap');
  },
  onHitTaken(ctx, self, hero, r) {
    if ((!r.killed && !r.broke) || !mechNum(self, 'loot')) return;
    ctx.api.addAp(hero, mechNum(self, 'loot'));
    setMech(self, 'loot', 0);
    ctx.api.emit(hero, hero, 'Lấy lại AP', 'cut.goblin_ap');
  },
});

/** Cào đất rồi húc; đỡ được thì choáng váng. */
const wildBoar = wild({
  id: 'wild_boar',
  nameVi: 'Cào Đất',
  descVi: 'Cào đất một lượt rồi húc rất mạnh.',
  counterVi: 'Đỡ cú húc thì nó choáng váng.',
  hud: (_s, self) => mechNum(self, 'paw') ? [note('Cào đất', 'sắp húc', C.fire, 'Đỡ cú húc!', { danger: true })] : [],
  planMove(_s, self) {
    if (mechNum(self, 'paw')) return strike('wild_boar_ram', 'Húc Thẳng', 'Một nhịp húc rất nặng.', [780], 1.6, { aim: 'highest_atk', anim: 'dash' });
    return mechNum(self, 'step') % 3 === 1 ? stance('wild_boar_paw', 'Cào Đất', 'Lượt sau húc thẳng!') : undefined;
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'paw', move.moveId === 'wild_boar_paw' ? 1 : 0);
    if (mechNum(self, 'paw')) ctx.api.emit(self, self, 'Cào đất!', 'warn.boar_paw');
  },
  onParried(ctx, self, hero, _b, move) {
    if (move.moveId !== 'wild_boar_ram') return;
    ctx.api.emit(hero, self, 'Choáng váng!', 'open.boar_dizzy');
    breakBy(ctx, self, 0.4, hero);
  },
});

/** Lanh lẹ: nhịp trúng đầu tiên sau lượt của nó chỉ sượt qua. */
const redFox = wild({
  id: 'red_fox',
  nameVi: 'Lanh Lẹ',
  descVi: 'Nhịp đầu tiên đánh vào nó mỗi vòng chỉ sượt qua.',
  counterVi: 'Mở đầu bằng đòn nhẹ, hoặc làm nó Trì Hoãn.',
  hud: (_s, self) => mechNum(self, 'nimble') ? [note('Lanh lẹ', 'nhịp đầu sượt', C.fire, 'Đánh nhẹ trước rồi đánh mạnh.')] : [],
  onBattleStart: (_ctx, self) => setMech(self, 'nimble', 1),
  onTurnStart: (_ctx, self) => setMech(self, 'nimble', 1),
  planHitTaken(ctx, self, _hero, hit) {
    if (mechNum(self, 'nimble') && ctx.api.stacks(self, 'slow') === 0 && self.staggerTurns === 0) hit.mult *= 0.4;
  },
  onHitTaken(ctx, self) {
    if (!mechNum(self, 'nimble')) return;
    setMech(self, 'nimble', 0);
    ctx.api.emit(self, self, 'Sượt qua', 'note.fox_nimble');
  },
});

/** Nhát gan: yếu máu thì bỏ chạy. */
const rabbit = wild({
  id: 'rabbit',
  nameVi: 'Nhát Gan',
  descVi: 'Còn dưới 35% máu thì tới lượt sẽ bỏ chạy.',
  counterVi: 'Cứ để nó chạy, hoặc hạ nhanh trước lượt nó.',
  hud: (_s, self) => pct(self) < 0.35 ? [note('Nhát gan', 'sắp chạy', C.gray, 'Tới lượt nó sẽ chạy.')] : [],
  planMove: (_s, self) => pct(self) < 0.35 ? stance('rabbit_flee', 'Bỏ Chạy', 'Nó chạy mất!') : undefined,
  onMove(ctx, self, move) {
    if (move.moveId !== 'rabbit_flee') return;
    ctx.api.emit(self, self, 'Chạy mất!', 'flee.rabbit');
    vanish(self);
  },
});

/** Gáy gọi bầy (một lần). */
const chicken = wild({
  id: 'chicken',
  nameVi: 'Gáy Gọi Bầy',
  descVi: 'Lượt thứ hai gáy gọi một con nữa.',
  counterVi: 'Hạ nó trước khi gáy, hoặc làm nó Choáng.',
  hud: (_s, self) => !self.isSummon && !mechNum(self, 'called') ? [pips('Sắp gáy', mechNum(self, 'step'), 1, C.sand, 'Hạ trước khi nó gáy.')] : [],
  planMove: (_s, self) => !self.isSummon && !mechNum(self, 'called') && mechNum(self, 'step') >= 1 ? stance('chicken_call', 'Gáy Gọi Bầy', 'Gọi thêm một con!') : undefined,
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    if (move.moveId !== 'chicken_call') return;
    setMech(self, 'called', 1);
    const k = ctx.api.summon(kinTemplate(ctx.session, 'chicken', 'Gà Con', 0.4), self);
    if (k) ctx.api.emit(self, k, 'Gọi bầy', 'call.chicken_kin');
  },
});

/** Áo rêu cho đồng bọn yếu nhất. */
const sheep = wild({
  id: 'sheep',
  nameVi: 'Rụng Rêu',
  descVi: 'Hai lượt một lần, choàng rêu che cho đồng bọn yếu nhất.',
  counterVi: 'Hạ nó trước, hoặc đánh vào con không được choàng rêu.',
  onTurnEnd(ctx, self) {
    const n = mechNum(self, 'step') + 1;
    setMech(self, 'step', n);
    if (n % 2 || n > 8 || !self.alive) return;
    const m = weakestMate(ctx, self);
    ctx.api.shield(m, m.maxHp * 0.1, self);
    ctx.api.emit(self, m, 'Choàng rêu', 'guard.sheep_moss');
  },
});

/** Giả chết rồi đâm lén (một lần). */
const highwayBandit = wild({
  id: 'highway_bandit',
  nameVi: 'Giả Chết',
  descVi: 'Yếu máu thì nằm im giả chết, rồi bật dậy đâm lén.',
  counterVi: 'Đỡ nhát đâm lén thì nó lộ sơ hở. Chiêu Hỏa hoặc Choáng làm nó bật dậy ngay.',
  hud: (_s, self) => mechNum(self, 'down') ? [note('Nằm im', 'sắp đâm lén', C.gray, 'Chuẩn bị đỡ một nhịp trễ.', { danger: true })] : [],
  planMove: (_s, self) => mechNum(self, 'down') ? strike('bandit_backstab', 'Đâm Lén', 'Bật dậy: một nhịp rất trễ.', [980], 1.6, { aim: 'lowest_hp', anim: 'dash' }) : undefined,
  onMove(ctx, self) {
    if (!mechNum(self, 'down')) return;
    self.untargetable = false;
    ctx.api.emit(self, self, 'Bật dậy!', 'show.bandit_rise');
  },
  onParried(ctx, self, hero, _b, move) {
    if (move.moveId === 'bandit_backstab') ctx.api.status(self, 'vuln', 1, 2, hero);
  },
  onStaggered: (_ctx, self) => { self.untargetable = false; setMech(self, 'down', 0); },
  onHeroCast(ctx, self) {
    if (pct(self) > 0.35 || mechNum(self, 'used') || self.staggerTurns > 0 || !otherFoes(ctx.session, self).some((f) => !f.untargetable)) return;
    setMech(self, 'used', 1);
    setMech(self, 'down', 1);
    self.untargetable = true;
    ctx.api.emit(self, self, 'Giả chết', 'hide.bandit_feign');
  },
  onAllyFall(ctx, self) {
    if (self.untargetable && !otherFoes(ctx.session, self).length) self.untargetable = false;
  },
  onTurnEnd: (_ctx, self) => setMech(self, 'down', 0),
});

// =============================================================== VÙNG II

/** Vỡ lạnh: ai hạ nó thì tê cóng. */
const frostWisp = wild({
  id: 'frost_wisp',
  nameVi: 'Vỡ Lạnh',
  descVi: 'Chết thì vỡ ra, làm người hạ nó Tê Cóng.',
  counterVi: 'Hạ bằng chiêu Hỏa thì không vỡ.',
  onHitTaken(ctx, self, hero, r, plan) {
    if (!r.killed || plan.element === 'Pyre') return;
    ctx.api.emit(self, hero, 'Vỡ lạnh', 'boom.wisp_shatter');
    ctx.api.status(hero, 'frostbite', 1, 3, self);
  },
});

/** Nổi khùng: bị đánh bốn chiêu thì đòn sau rất đau. */
const yetiBrute = wild({
  id: 'yeti_brute',
  nameVi: 'Nổi Khùng',
  descVi: 'Bị trúng bốn chiêu thì đòn kế rất đau.',
  counterVi: 'Đỡ đòn khùng thì nó nguôi. Phá Thế xóa hết.',
  hud: (_s, self) => [pips('Khùng', mechNum(self, 'rage'), 4, C.red, 'Đầy thì đòn kế rất đau.', { danger: mechNum(self, 'rage') >= 4 })],
  planOutgoing(_ctx, self, _h, plan) {
    if (mechNum(self, 'rage') >= 4) plan.mult *= 1.5;
  },
  onHeroCast(ctx, self, _h, sum) {
    if (!castHit(sum.targets, self) || mechNum(self, 'rage') >= 4) return;
    const n = mechNum(self, 'rage') + 1;
    setMech(self, 'rage', n);
    if (n === 4) ctx.api.emit(self, self, 'Nổi khùng!', 'warn.yeti_rage');
  },
  onStaggered: (_ctx, self) => setMech(self, 'rage', 0),
  onTurnEnd(_ctx, self) {
    if (mechNum(self, 'rage') >= 4) setMech(self, 'rage', 0);
  },
});

/** Bay cao: chỉ đỡ được đòn mới kéo nó xuống. */
const snowOwl = wild({
  id: 'snow_owl',
  nameVi: 'Bay Cao',
  descVi: 'Bay cao nên chịu ít sát thương.',
  counterVi: 'Đỡ một nhịp của nó, hoặc đánh nhịp hoàn hảo, thì nó sà xuống.',
  hud: (_s, self) => [mechNum(self, 'low') ? tag('Sà thấp', 'đánh được', C.gold, 'Đánh ngay!', { ready: true }) : tag('Bay cao', 'chịu ít đau', C.ice, 'Đỡ một nhịp để kéo xuống.')],
  onTurnStart: (_ctx, self) => tick(self, 'low'),
  onParried(ctx, self, hero) {
    if (!mechNum(self, 'low')) ctx.api.emit(hero, self, 'Sà xuống', 'open.owl_low');
    setMech(self, 'low', 2);
  },
  planHitTaken(_ctx, self, _h, hit) {
    if (!mechNum(self, 'low') && hit.grade !== 'perfect') hit.mult *= 0.7;
  },
});

/** Đứng vững: khó phá thế cho tới khi bị đỡ. */
const mountainGoat = wild({
  id: 'mountain_goat',
  nameVi: 'Đứng Vững',
  descVi: 'Chân bám chắc, rất khó Phá Thế.',
  counterVi: 'Đỡ một nhịp của nó là nó trượt chân.',
  hud: (_s, self) => [mechNum(self, 'slip') ? tag('Trượt chân', 'dễ phá thế', C.gold, 'Phá Thế ngay!', { ready: true }) : tag('Đứng vững', 'khó phá thế', C.gray, 'Đỡ một nhịp để nó trượt chân.')],
  onTurnStart: (_ctx, self) => tick(self, 'slip'),
  onParried(ctx, self, hero) {
    if (!mechNum(self, 'slip')) ctx.api.emit(hero, self, 'Trượt chân', 'open.goat_slip');
    setMech(self, 'slip', 2);
  },
  planHitTaken(_ctx, self, _h, hit) {
    hit.brkMult *= mechNum(self, 'slip') ? 1.5 : 0.5;
  },
});

// =============================================================== VÙNG III

/** Chui cát: ba lượt một lần lặn xuống rồi trồi lên. */
const sandWyrm = wild({
  id: 'sand_wyrm',
  nameVi: 'Chui Cát',
  descVi: 'Còn đồng bọn thì cứ ba lượt chui xuống cát, lượt sau trồi lên táp.',
  counterVi: 'Đỡ hoặc né cú táp. Hạ hết đồng bọn thì nó hết chỗ chui.',
  hud: (_s, self) => self.untargetable ? [note('Dưới cát', 'sắp trồi lên', C.sand, 'Đỡ hoặc né một nhịp trễ.', { danger: true })] : [],
  planMove(session, self) {
    if (self.untargetable) return strike('sand_wyrm_gulp', 'Trồi Táp', 'Từ dưới cát: một nhịp trễ rất nặng.', [960], 1.6, { aim: 'random', anim: 'leap', beamStyle: 'meteor' });
    return mechNum(self, 'step') % 3 === 2 && otherFoes(session, self).some((f) => !f.untargetable) ? stance('sand_wyrm_dig', 'Chui Cát', 'Chui xuống cát!') : undefined;
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    const dig = move.moveId === 'sand_wyrm_dig';
    if (dig) ctx.api.emit(self, self, 'Chui cát', 'hide.wyrm_dig');
    else if (self.untargetable) ctx.api.emit(self, self, 'Trồi lên!', 'show.wyrm_gulp');
    self.untargetable = dig;
  },
  onStaggered: (_ctx, self) => { self.untargetable = false; },
  onAllyFall(ctx, self) {
    if (self.untargetable && !otherFoes(ctx.session, self).length) self.untargetable = false;
  },
});

/** Quấn băng: đủ ba vòng thì trói chân. */
const tombMummy = wild({
  id: 'tomb_mummy',
  nameVi: 'Quấn Băng',
  descVi: 'Mỗi đòn trúng quấn một vòng băng. Ba vòng thì bị trói chân.',
  counterVi: 'Đỡ một nhịp của nó để gỡ sạch băng của mình.',
  hud(session, self) {
    const items = session.combatants.filter((h) => h.side === 'party' && h.alive && mechNum(self, `w:${h.unitUid}`) > 0).map((h) => `${h.nameVi} ${mechNum(self, `w:${h.unitUid}`)}/3`);
    return items.length ? [{ nameVi: 'Quấn băng', kind: 'sequence', items, color: C.sand, hintVi: 'Đỡ một nhịp để gỡ.' }] : [];
  },
  onLanded(ctx, self, hero) {
    const k = `w:${hero.unitUid}`;
    const n = mechNum(self, k) + 1;
    setMech(self, k, n >= 3 ? 0 : n);
    if (n < 3) return;
    ctx.api.emit(self, hero, 'Bị trói chân', 'mark.mummy_wrap');
    ctx.api.status(hero, 'slow', 2, 2, self);
  },
  onParried: (_ctx, self, hero) => setMech(self, `w:${hero.unitUid}`, 0),
});

/** Bướu nước: cứu đồng bọn một lần. */
const desertCamel = wild({
  id: 'desert_camel',
  nameVi: 'Bướu Nước',
  descVi: 'Một lần trong trận, nhả nước cứu đồng bọn dưới nửa máu.',
  counterVi: 'Hạ lạc đà trước, hoặc dồn hạ một con thật nhanh.',
  hud: (_s, self) => mechNum(self, 'dry') ? [] : [note('Bướu nước', 'còn một lần', C.sea, 'Nó sẽ cứu đồng bọn yếu.')],
  planMove(session, self) {
    if (mechNum(self, 'dry')) return undefined;
    return [self, ...otherFoes(session, self)].some((u) => pct(u) < 0.5) ? stance('camel_water', 'Nhả Nước', 'Cứu đồng bọn yếu nhất.') : undefined;
  },
  onMove(ctx, self, move) {
    if (move.moveId !== 'camel_water') return;
    setMech(self, 'dry', 1);
    const m = weakestMate(ctx, self);
    foeHeal(ctx, m, 0.22, self);
    ctx.api.emit(self, m, 'Nhả nước', 'drain.camel_water');
  },
});

/** Dính tơ: đòn thường đánh vào nó bị dính. */
const venomSpider = wild({
  id: 'venom_spider',
  nameVi: 'Lông Dính Tơ',
  descVi: 'Ai dùng đòn thường đánh nó thì dính tơ, bị Trì Hoãn.',
  counterVi: 'Đánh nó bằng chiêu, hoặc để người khác chịu dính.',
  onHeroCast(ctx, self, hero, sum) {
    if (!castHit(sum.targets, self) || sum.plan.skill.slotKind !== 'basic' || mechNum(self, 'stuck')) return;
    setMech(self, 'stuck', 1);
    ctx.api.emit(self, hero, 'Dính tơ', 'mark.spider_web');
    ctx.api.status(hero, 'slow', 1, 1, self);
  },
  onTurnStart: (_ctx, self) => setMech(self, 'stuck', 0),
});

// =============================================================== VÙNG IV

/** Giật điện: từ nhịp thứ ba trở đi người đánh bị giật. */
const lanternJelly = wild({
  id: 'lantern_jelly',
  nameVi: 'Giật Điện',
  descVi: 'Chiêu nhiều nhịp đánh vào nó thì người đánh bị giật từ nhịp thứ ba.',
  counterVi: 'Dùng chiêu một hoặc hai nhịp.',
  onHitTaken(ctx, self, hero, r) {
    if (r.beatIdx < 2 || !self.alive) return;
    ctx.api.emit(self, hero, 'Giật!', 'hurt.jelly_shock');
    softDamage(ctx, hero, hero.maxHp * 0.02, self, 'Giật điện');
  },
});

/** Cướp bùa lợi. */
const drownedCorsair = wild({
  id: 'drowned_corsair',
  nameVi: 'Cướp Bùa Lợi',
  descVi: 'Đánh trúng ai thì cướp một bùa lợi của người đó.',
  counterVi: 'Đỡ, né, hoặc chưa vội dùng bùa lợi khi nó còn sống.',
  onMove: (_ctx, self) => setMech(self, 'done', 0),
  onLanded(ctx, self, hero) {
    if (mechNum(self, 'done')) return;
    const id = (['atk_up', 'haste', 'def_up', 'crit_up', 'regen'] as const).find((b) => ctx.api.stacks(hero, b) > 0);
    if (!id) return;
    setMech(self, 'done', 1);
    ctx.api.removeStatus(hero, id);
    if (id !== 'regen') ctx.api.status(self, id, 1, 2, self);
    ctx.api.emit(self, hero, 'Mất bùa lợi', 'steal.corsair_buff');
  },
});

/** Giơ càng: thanh phá thế chưa tới nửa thì cứng. */
const reefCrab = wild({
  id: 'reef_crab',
  nameVi: 'Giơ Càng',
  descVi: 'Khi thanh Phá Thế chưa tới nửa, nó giơ càng che nên chịu ít đau.',
  counterVi: 'Đánh đầy nửa thanh Phá Thế rồi mới dồn chiêu mạnh.',
  hud: (_s, self) => [self.breakGauge * 2 >= self.maxBreak || self.staggerTurns > 0 ? tag('Càng hạ', 'đánh được', C.gold, 'Dồn chiêu mạnh!', { ready: true }) : tag('Giơ càng', 'chịu ít đau', C.gray, 'Đánh nửa thanh Phá Thế trước.')],
  planHitTaken(_ctx, self, _h, hit) {
    if (self.staggerTurns === 0 && self.breakGauge * 2 < self.maxBreak) {
      hit.mult *= 0.7;
      hit.brkMult *= 1.25;
    }
  },
});

/** Che chắn: còn rùa thì đồng bọn cứng hơn. */
const seaTurtle = wild({
  id: 'sea_turtle',
  nameVi: 'Che Chắn',
  descVi: 'Mỗi lượt che cho đồng bọn, cả bọn cứng hơn.',
  counterVi: 'Choáng hoặc hạ rùa trước.',
  onTurnEnd(ctx, self) {
    const mates = otherFoes(ctx.session, self);
    if (!mates.length || !self.alive) return;
    for (const m of mates) ctx.api.status(m, 'def_up', 1, 2, self);
    ctx.api.emit(self, self, 'Che chắn', 'guard.turtle_shell');
  },
});

// =============================================================== VÙNG V

/** Nổ khi chết, trừ khi bị Thủy dập. */
const emberImp = wild({
  id: 'ember_imp',
  nameVi: 'Nổ Khi Chết',
  descVi: 'Chết thì nổ vào người hạ nó.',
  counterVi: 'Hạ bằng chiêu Thủy thì không nổ. Hoặc để người khỏe máu kết liễu.',
  hud: () => [note('Bụng lửa', 'chết sẽ nổ', C.fire, 'Hạ bằng chiêu Thủy để khỏi nổ.')],
  onHitTaken(ctx, self, hero, r, plan) {
    if (!r.killed) return;
    if (plan.element === 'Tide') return ctx.api.emit(hero, self, 'Dập tắt', 'cut.imp_doused');
    burstOnDeath(ctx, self, hero, 'Nổ!', 'boom.imp_burst', 0.1);
    ctx.api.status(hero, 'burn', 1, 2, self);
  },
});

/** Tắm lửa: Hỏa làm nó mạnh, Thủy làm nó yếu. */
const lavaSalamander = wild({
  id: 'lava_salamander',
  nameVi: 'Tắm Lửa',
  descVi: 'Trúng chiêu Hỏa thì khỏe thêm và hồi chút máu.',
  counterVi: 'Dùng chiêu Thủy: nó co lại, đánh yếu đi.',
  onHeroCast(ctx, self, hero, sum) {
    if (!castHit(sum.targets, self)) return;
    if (sum.plan.element === 'Pyre') {
      ctx.api.status(self, 'atk_up', 1, 3, self);
      foeHeal(ctx, self, 0.04, self);
      ctx.api.emit(self, self, 'Tắm lửa', 'drain.salamander_fire');
    } else if (sum.plan.element === 'Tide') {
      ctx.api.status(self, 'atk_down', 1, 2, hero);
      ctx.api.emit(hero, self, 'Co lại', 'cut.salamander_wet');
    }
  },
});

/** Hiến tế: đồng bọn chết thì mạnh lên. */
const cultAcolyte = wild({
  id: 'cult_acolyte',
  nameVi: 'Hiến Tế',
  descVi: 'Mỗi đồng bọn chết làm nó hồi máu và đánh đau hơn.',
  counterVi: 'Hạ nó trước tiên.',
  hud: () => [note('Hiến tế', 'hạ nó trước', C.night, 'Đồng bọn chết thì nó mạnh lên.')],
  onAllyFall(ctx, self, fallen) {
    // con do đòn gọi bầy sinh ra không tính, để gọi rồi hiến tế không thành vòng lặp
    if (fallen.isSummon) return;
    ctx.api.status(self, 'atk_up', 1, 3, self);
    foeHeal(ctx, self, 0.15, self);
    ctx.api.emit(self, self, 'Hiến tế', 'drain.acolyte_rite');
  },
});

/** Thấy đỏ: húc người vừa đánh nó. */
const cow = wild({
  id: 'cow',
  nameVi: 'Thấy Đỏ',
  descVi: 'Húc đúng người vừa đánh nó, đau hơn.',
  counterVi: 'Để người giỏi đỡ đánh nó sau cùng. Đỡ được cú húc thì nó tự đập đầu.',
  hud(session, self) {
    const h = livingHero(session, mechStr(self, 'foe'));
    return h ? [note('Thấy đỏ', h.nameVi, C.red, 'Người này sẽ bị húc.', { danger: true })] : [];
  },
  planMove(session, self) {
    const h = livingHero(session, mechStr(self, 'foe'));
    return h ? strike('cow_red_charge', 'Húc Kẻ Thù', 'Hai nhịp húc vào người vừa đánh nó.', [560, 980], 1.35, { aimUid: h.unitUid, anim: 'dash' }) : undefined;
  },
  onHitTaken: (_ctx, self, hero) => setMech(self, 'foe', hero.unitUid),
  onMove: (_ctx, self) => guard.reset(self),
  onParried(ctx, self, hero, _b, move) {
    guard.add(self, 'p', hero);
    if (move.moveId !== 'cow_red_charge' || !guard.fullParry(self, hero, move)) return;
    ctx.api.emit(hero, self, 'Đập đầu!', 'open.cow_bonk');
    ctx.api.damage(self, self.maxHp * 0.06, hero, 'Đập đầu');
    breakBy(ctx, self, 0.2, hero);
  },
  onTurnEnd: (_ctx, self) => setMech(self, 'foe', ''),
});

// =============================================================== VÙNG VI

/** Hút máu: đỡ thì không hút được. */
const duskBat = wild({
  id: 'dusk_bat',
  nameVi: 'Hút Máu',
  descVi: 'Đánh trúng thì hồi máu bằng nửa sát thương.',
  counterVi: 'Đỡ hoặc né là nó không hút được.',
  onLanded(ctx, self, _hero, dealt) {
    if (dealt <= 0) return;
    ctx.api.emit(self, self, 'Hút máu', 'drain.bat_blood');
    foeHeal(ctx, self, Math.min(0.2, (dealt * 0.5) / self.maxHp), self);
  },
});

/** Vô hình: lượt có lượt không. */
const hollowWraith = wild({
  id: 'hollow_wraith',
  nameVi: 'Lúc Có Lúc Không',
  descVi: 'Cứ một lượt hiện, một lượt mờ. Lúc mờ chịu ít đau.',
  counterVi: 'Đợi lúc hiện, hoặc dùng chiêu Quang.',
  hud: (_s, self) => [mechNum(self, 'faint') ? tag('Mờ', 'chịu ít đau', C.night, 'Dùng chiêu Quang hoặc đợi.') : tag('Hiện', 'đánh được', C.gold, 'Đánh ngay!', { ready: true })],
  planHitTaken(_ctx, self, _h, hit, plan) {
    if (mechNum(self, 'faint') && plan.element !== 'Solar') hit.mult *= 0.5;
  },
  onTurnEnd(ctx, self) {
    setMech(self, 'faint', mechNum(self, 'faint') ? 0 : 1);
    ctx.api.emit(self, self, mechNum(self, 'faint') ? 'Mờ đi' : 'Hiện ra', mechNum(self, 'faint') ? 'shift.wraith_faint' : 'shift.wraith_solid');
  },
});

/** Đổi hệ mỗi lượt. */
const MOTH: readonly { el: ElementType; weak: ElementType }[] = [
  { el: 'Solar', weak: 'Frost' }, { el: 'Verdant', weak: 'Pyre' }, { el: 'Tide', weak: 'Verdant' },
];
const prismMoth = wild({
  id: 'prism_moth',
  nameVi: 'Cánh Đổi Màu',
  descVi: 'Mỗi lượt đổi một hệ.',
  counterVi: 'Xem hệ đang hiện rồi đánh hệ khắc. Khắc đúng thì phấn cánh rụng, nó yếu đi.',
  hud: (_s, self) => [tag('Hệ', ELEMENT_VI[self.element], C.aurora, `Sợ ${ELEMENT_VI[self.weakness ?? 'Frost']}.`)],
  onHeroCast(ctx, self, hero, sum) {
    if (!castHit(sum.targets, self) || castAffinity(sum.plan.element, self) !== 'weak') return;
    ctx.api.status(self, 'atk_down', 1, 2, hero);
  },
  onTurnEnd(ctx, self) {
    const i = (mechNum(self, 'i') + 1) % MOTH.length;
    setMech(self, 'i', i);
    self.element = MOTH[i].el;
    self.weakness = MOTH[i].weak;
    ctx.api.emit(self, self, `Hệ ${ELEMENT_VI[self.element]}`, 'shift.moth_color');
  },
});

/** Càng chạy càng nhanh: không ai đỡ được thì tăng tốc. */
const horse = wild({
  id: 'horse',
  nameVi: 'Càng Chạy Càng Nhanh',
  descVi: 'Đánh trúng thì lượt sau tới sớm hơn.',
  counterVi: 'Đỡ một nhịp là nó chùn chân.',
  onMove: (_ctx, self) => guard.reset(self),
  onLanded: (_ctx, self, hero) => void guard.add(self, 'h', hero),
  onParried(ctx, self, hero) {
    guard.add(self, 'p', hero);
    ctx.api.removeStatus(self, 'haste');
  },
  onTurnEnd(ctx, self) {
    if (!guard.total(self, 'h') || guard.total(self, 'p')) return;
    ctx.api.status(self, 'haste', 1, 1, self);
    ctx.api.emit(self, self, 'Nhanh hơn!', 'shift.horse_fast');
  },
});

// =============================================================== VÙNG VII

/** Soi gương: bắt chước hệ và số nhịp của chiêu vừa dùng lên nó. */
const starSentinel = wild({
  id: 'star_sentinel',
  nameVi: 'Soi Gương',
  descVi: 'Bắt chước chiêu vừa đánh nó: cùng hệ, cùng số nhịp.',
  counterVi: 'Đánh nó bằng chiêu ít nhịp thì nó trả lại cũng ít nhịp. Đỡ trọn đòn bắt chước thì gương nứt.',
  hud(_s, self) {
    const n = mechNum(self, 'beats');
    return n ? [tag('Soi gương', `${ELEMENT_VI[(mechStr(self, 'el') || 'Astral') as ElementType]}, ${n} nhịp`, C.aurora, 'Nó sắp trả lại chiêu này.')] : [];
  },
  planMove(_s, self) {
    const n = mechNum(self, 'beats');
    if (!n || mechNum(self, 'step') % 2) return undefined;
    const el = (mechStr(self, 'el') || 'Astral') as ElementType;
    return strike('star_mirror', 'Soi Gương', `Trả lại ${n} nhịp hệ ${ELEMENT_VI[el]}, đều tay.`, Array.from({ length: n }, (_, i) => 480 + i * 300), +(0.9 + n * 0.18).toFixed(2),
      { beamStyle: 'ray', anim: 'barrage', applies: [{ status: ELEMENT_STATUS[el], stacks: 1, turns: 2, chance: 0.6 }] });
  },
  onMove(_ctx, self) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
  },
  onParried(ctx, self, hero, _b, move) {
    guard.add(self, 'p', hero);
    if (move.moveId !== 'star_mirror' || !guard.fullParry(self, hero, move)) return;
    ctx.api.emit(hero, self, 'Gương nứt!', 'open.sentinel_mirror');
    breakBy(ctx, self, 0.3, hero);
  },
  onHeroCast(_ctx, self, _hero, sum) {
    if (!castHit(sum.targets, self)) return;
    setMech(self, 'el', sum.plan.element);
    setMech(self, 'beats', Math.max(1, Math.min(4, sum.plan.hits.filter((h) => h.powerMult > 0).length)));
  },
});

// =============================================================== ĐỢT 014: LOÀI MỚI

/** Đòn của luật riêng mang đuôi `_m9_<kiểu>` để có mẫu né theo kiểu đánh (realtime-patterns-wild.ts). */
const BEETLE_ROLL = 'thorn_beetle_roll_m9_pierce';
const LYNX_POUNCE = 'frost_lynx_pounce_m9_leap';
const GOLEM_SLAM = 'glacier_golem_slam_m9_quake';
const SCORPION_STING = 'dune_scorpion_sting_m9_jab';
const EEL_BOLT = 'abyss_eel_bolt_m9_pierce';
const PUFFER_BURST = 'puffer_mine_burst_m9_quake';
const HARPY_DIVE = 'ash_harpy_dive_m9_leap';
const RAY_WAVE = 'aurora_ray_wave_m9_sweep';

/** Chiêu đánh gần: hình chém (`slash`). Đánh xa, phép là tia, sóng, thiên thạch. */
export function isMeleeSkill(skill: { vfxSpec?: { beamStyle?: string } }): boolean {
  return (skill.vfxSpec?.beamStyle ?? 'slash') === 'slash';
}

/** Cuộn tròn một lượt (chịu ít đòn) rồi lăn húc; đỡ cú lăn thì nó lật ngửa. */
const thornBeetle = wild({
  id: 'thorn_beetle',
  nameVi: 'Cuộn Tròn',
  descVi: 'Cứ ba lượt cuộn tròn một lần: chịu ít sát thương hơn, lượt sau lăn húc.',
  counterVi: `Lúc nó cuộn, đánh hệ ${ELEMENT_VI.Pyre}. Đỡ cú lăn thì nó lật ngửa.`,
  hud: (_s, self) => mechNum(self, 'curl') ? [note('Cuộn tròn', 'sắp lăn', C.green, 'Đỡ cú lăn!', { danger: true })] : [],
  planMove(_s, self) {
    if (mechNum(self, 'curl')) return strike(BEETLE_ROLL, 'Lăn Gai', 'Lăn thẳng tới. Đỡ là nó lật ngửa!', [760], 1.4, { aim: 'highest_atk', anim: 'dash' });
    return mechNum(self, 'step') % 3 === 1 ? stance('thorn_beetle_curl', 'Cuộn Tròn', 'Cuộn tròn: lượt sau lăn húc!') : undefined;
  },
  onMove(ctx, self, move) {
    guard.reset(self);
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'curl', move.moveId === 'thorn_beetle_curl' ? 1 : 0);
    if (mechNum(self, 'curl')) ctx.api.emit(self, self, 'Cuộn tròn!', 'guard.beetle_curl');
  },
  planHitTaken(_ctx, self, _hero, hit) {
    if (mechNum(self, 'curl') && hit.affinity !== 'weak') hit.mult *= 0.6;
  },
  onParried(ctx, self, hero, beatIdx, move) {
    if (move.moveId !== BEETLE_ROLL || !guard.firstOnBeat(self, 'p', beatIdx)) return;
    ctx.api.emit(hero, self, 'Lật ngửa!', 'open.beetle_flip');
    breakBy(ctx, self, 0.4, hero);
  },
});

/** Đòn trúng đầu tiên mỗi lượt gây một trạng thái nhẹ lên Anh Hùng. */
function firstLandApplies(self: CombatantRuntime, ctx: HookCtx, hero: CombatantRuntime, status: 'slow' | 'burn', turns: number, label: string, fx: string): void {
  if (mechNum(self, 'done') || !hero.alive) return;
  setMech(self, 'done', 1);
  if (ctx.api.status(hero, status, 1, turns, self)) ctx.api.emit(self, hero, label, fx);
}

/** Rắc phấn: đòn trúng đầu tiên mỗi lượt làm chậm. */
const pollenSprite = wild({
  id: 'pollen_sprite',
  nameVi: 'Phấn Ngủ',
  descVi: 'Đòn trúng đầu tiên mỗi lượt rắc phấn: Anh Hùng bị Trì Hoãn một lượt.',
  counterVi: 'Né hoặc Đỡ để khỏi buồn ngủ. Hạ nó trước.',
  onMove: (_ctx, self) => setMech(self, 'done', 0),
  onLanded: (ctx, self, hero) => firstLandApplies(self, ctx, hero, 'slow', 1, 'Buồn ngủ', 'mark.pollen_sleep'),
});

/** Vùi mình vào tuyết (không ai nhắm được) rồi vồ người yếu nhất. */
const frostLynx = wild({
  id: 'frost_lynx',
  nameVi: 'Nấp Tuyết',
  descVi: 'Cứ ba lượt vùi mình vào tuyết, không nhắm được, rồi lao ra vồ người yếu máu nhất.',
  counterVi: 'Đánh con khác trong lúc nó nấp. Đỡ cú vồ thì nó ngã nhào.',
  hud: (_s, self) => mechNum(self, 'hid') ? [note('Nấp tuyết', 'sắp vồ', C.ice, 'Đỡ cú vồ!', { danger: true })] : [],
  planMove(_s, self) {
    if (mechNum(self, 'hid')) return strike(LYNX_POUNCE, 'Vồ Từ Tuyết', 'Lao ra vồ người yếu nhất!', [700], 1.4, { aim: 'lowest_hp', anim: 'leap' });
    return mechNum(self, 'step') % 3 === 1 ? stance('frost_lynx_hide', 'Nấp Tuyết', 'Vùi mình vào tuyết: lượt sau vồ!') : undefined;
  },
  onMove(ctx, self, move) {
    guard.reset(self);
    setMech(self, 'step', mechNum(self, 'step') + 1);
    const was = mechNum(self, 'hid');
    const hide = move.moveId === 'frost_lynx_hide';
    setMech(self, 'hid', hide ? 1 : 0);
    self.untargetable = hide;
    if (hide) ctx.api.emit(self, self, 'Nấp tuyết', 'hide.lynx_snow');
    else if (was) ctx.api.emit(self, self, 'Lao ra!', 'show.lynx_pounce');
  },
  onParried(ctx, self, hero, beatIdx, move) {
    if (move.moveId !== LYNX_POUNCE || !guard.firstOnBeat(self, 'p', beatIdx)) return;
    ctx.api.emit(hero, self, 'Ngã nhào!', 'open.lynx_tumble');
    breakBy(ctx, self, 0.35, hero);
  },
});

/** Giơ búa băng một lượt rồi đập rất nặng, rất chậm. */
const glacierGolem = wild({
  id: 'glacier_golem',
  nameVi: 'Búa Băng',
  descVi: 'Cứ ba lượt giơ búa băng một lần. Lượt sau đập rất nặng, nhưng chậm, dễ thấy.',
  counterVi: 'Đỡ nhát đập thì búa nứt, nó choáng váng. Phá Thế lúc nó giơ búa thì nó đánh rơi búa.',
  hud: (_s, self) => mechNum(self, 'raise') ? [note('Giơ búa', 'sắp đập', C.ice, 'Đỡ nhát đập!', { danger: true })] : [],
  planMove(_s, self) {
    if (mechNum(self, 'raise')) return strike(GOLEM_SLAM, 'Đập Băng Hà', 'Nhát đập chậm và rất nặng. Đỡ!', [1100], 1.6, { anim: 'slam', beamStyle: 'meteor' });
    return mechNum(self, 'step') % 3 === 1 ? stance('glacier_golem_raise', 'Giơ Búa Băng', 'Giơ búa: lượt sau đập rất nặng!') : undefined;
  },
  onMove(ctx, self, move) {
    guard.reset(self);
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'raise', move.moveId === 'glacier_golem_raise' ? 1 : 0);
    if (mechNum(self, 'raise')) ctx.api.emit(self, self, 'Giơ búa!', 'warn.golem_raise');
  },
  onParried(ctx, self, hero, beatIdx, move) {
    if (move.moveId !== GOLEM_SLAM || !guard.firstOnBeat(self, 'p', beatIdx)) return;
    ctx.api.emit(hero, self, 'Búa nứt!', 'open.golem_crack');
    breakBy(ctx, self, 0.5, hero);
  },
  onStaggered(ctx, self, by) {
    if (!mechNum(self, 'raise')) return;
    setMech(self, 'raise', 0);
    ctx.api.emit(by, self, 'Rơi búa', 'cut.golem_drop');
  },
});

/** Kẹp người vừa bị trúng, lượt sau chích đuôi đúng người đó. */
const duneScorpion = wild({
  id: 'dune_scorpion',
  nameVi: 'Kẹp Rồi Chích',
  descVi: 'Đánh trúng thì kẹp người đó. Lượt sau chích đuôi đúng người bị kẹp, gây Trúng Độc.',
  counterVi: 'Né hoặc Đỡ để khỏi bị kẹp. Đỡ cú chích thì nó cụp đuôi.',
  hud(s, self) {
    const h = livingHero(s, mechStr(self, 'grab'));
    return h ? [tag('Đang kẹp', h.nameVi, C.sand, 'Lượt sau nó chích người này.', { danger: true })] : [];
  },
  planMove(s, self) {
    const h = livingHero(s, mechStr(self, 'grab'));
    if (!h) return undefined;
    return strike(SCORPION_STING, 'Chích Đuôi', 'Chích người đang bị kẹp. Né hoặc Đỡ!', [820], 1.2,
      { aimUid: h.unitUid, anim: 'lunge', applies: [{ status: 'poison', stacks: 1, turns: 2 }] });
  },
  onMove(_ctx, self, move) {
    guard.reset(self);
    if (move.moveId === SCORPION_STING) setMech(self, 'grab', '');
  },
  onLanded(ctx, self, hero, _dealt, move) {
    if (move.moveId === SCORPION_STING || livingHero(ctx.session, mechStr(self, 'grab')) || !hero.alive) return;
    setMech(self, 'grab', hero.unitUid);
    ctx.api.emit(self, hero, 'Bị kẹp', 'mark.scorpion_grab');
  },
  onParried(ctx, self, hero, beatIdx, move) {
    if (move.moveId !== SCORPION_STING || !guard.firstOnBeat(self, 'p', beatIdx)) return;
    ctx.api.emit(hero, self, 'Cụp đuôi', 'open.scorpion_tail');
    breakBy(ctx, self, 0.3, hero);
  },
});

/** Ảo ảnh: cả chiêu đơn đầu tiên đánh vào nó chỉ trúng ảo ảnh. Ba lượt dựng lại một lần. */
const sandDjinn = wild({
  id: 'sand_djinn',
  nameVi: 'Ảo Ảnh Cát',
  descVi: 'Có một ảo ảnh che thân: chiêu đánh một mục tiêu đầu tiên chỉ sượt qua. Ba lượt dựng lại một lần.',
  counterVi: 'Mở đầu bằng đòn nhẹ cho tan ảo ảnh, hoặc dùng chiêu toàn thể.',
  hud: (_s, self) => mechNum(self, 'mirage') ? [note('Ảo ảnh', 'đòn đơn sượt', C.sand, 'Đánh nhẹ trước, hoặc đánh toàn thể.')] : [],
  onBattleStart: (_ctx, self) => setMech(self, 'mirage', 1),
  planHitTaken(_ctx, self, _hero, hit, plan) {
    if (mechNum(self, 'mirage') && plan.targetScope === 'single_enemy') hit.mult *= 0.2;
  },
  onHeroCast(ctx, self, hero, sum) {
    if (!mechNum(self, 'mirage') || sum.plan.targetScope !== 'single_enemy' || !castHit(sum.targets, self)) return;
    setMech(self, 'mirage', 0);
    ctx.api.emit(hero, self, 'Ảo ảnh tan', 'cut.djinn_mirage');
  },
  onTurnEnd(ctx, self) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    if (mechNum(self, 'mirage') || mechNum(self, 'step') % 3) return;
    setMech(self, 'mirage', 1);
    ctx.api.emit(self, self, 'Ảo ảnh', 'shift.djinn_mirage');
  },
});

/** Tích điện một lượt rồi phóng điện qua cả đội. */
const abyssEel = wild({
  id: 'abyss_eel',
  nameVi: 'Tích Điện',
  descVi: 'Cứ ba lượt tích điện một lần. Lượt sau phóng một luồng điện qua cả đội.',
  counterVi: 'Phá Thế lúc nó tích điện thì điện xả mất. Không thì Né hoặc Đỡ luồng điện.',
  hud: (_s, self) => mechNum(self, 'charged') ? [note('Tích điện', 'sắp phóng', C.sea, 'Né hoặc Đỡ, hoặc Phá Thế ngay!', { danger: true })] : [],
  planMove(_s, self) {
    if (mechNum(self, 'charged')) return strike(EEL_BOLT, 'Luồng Điện', 'Luồng điện qua cả đội. Né hoặc Đỡ!', [900], 0.9, { targetScope: 'all', anim: 'projectile', beamStyle: 'ray' });
    return mechNum(self, 'step') % 3 === 1 ? stance('abyss_eel_charge', 'Tích Điện', 'Tích điện: lượt sau phóng cả đội!') : undefined;
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'charged', move.moveId === 'abyss_eel_charge' ? 1 : 0);
    if (mechNum(self, 'charged')) ctx.api.emit(self, self, 'Tích điện!', 'warn.eel_charge');
  },
  onStaggered(ctx, self, by) {
    if (!mechNum(self, 'charged')) return;
    setMech(self, 'charged', 0);
    ctx.api.emit(by, self, 'Xả mất điện', 'cut.eel_discharge');
  },
});

/** Mất nửa máu thì phồng lên, lượt sau nổ gai cả đội rồi xẹp. */
const pufferMine = wild({
  id: 'puffer_mine',
  nameVi: 'Phồng Gai',
  descVi: 'Mất nửa máu thì phồng lên. Lượt sau nổ gai vào cả đội rồi xẹp xuống (một lần).',
  counterVi: 'Hạ nó trước lượt nổ. Không thì Né hoặc Đỡ cú nổ gai.',
  hud: (_s, self) => mechNum(self, 'puff') ? [note('Phồng gai', 'sắp nổ', C.sea, 'Né hoặc Đỡ!', { danger: true })] : [],
  planMove: (_s, self) => mechNum(self, 'puff')
    ? strike(PUFFER_BURST, 'Nổ Gai', 'Gai bắn ra cả đội. Né hoặc Đỡ!', [820], 0.8, { targetScope: 'all', anim: 'slam', beamStyle: 'wave' })
    : undefined,
  onHeroCast(ctx, self) {
    if (mechNum(self, 'used') || pct(self) > 0.5) return;
    setMech(self, 'used', 1);
    setMech(self, 'puff', 1);
    ctx.api.emit(self, self, 'Phồng lên!', 'warn.puffer_swell');
  },
  onMove(_ctx, self, move) {
    if (move.moveId === PUFFER_BURST) setMech(self, 'puff', 0);
  },
});

/** Bò để lại vệt lửa: đòn trúng đầu tiên mỗi lượt gây Thiêu Đốt. */
const magmaSlug = wild({
  id: 'magma_slug',
  nameVi: 'Vệt Lửa',
  descVi: 'Đòn trúng đầu tiên mỗi lượt để lại vệt lửa: Anh Hùng bị Thiêu Đốt hai lượt.',
  counterVi: `Né hoặc Đỡ để khỏi cháy. Dùng hệ ${ELEMENT_VI.Tide} hạ nhanh.`,
  onMove: (_ctx, self) => setMech(self, 'done', 0),
  onLanded: (ctx, self, hero) => firstLandApplies(self, ctx, hero, 'burn', 2, 'Vệt lửa', 'hurt.slug_trail'),
});

/** Bay cao (đòn đánh gần chỉ nửa sức) rồi bổ nhào. */
const ashHarpy = wild({
  id: 'ash_harpy',
  nameVi: 'Bay Cao',
  descVi: 'Cứ hai lượt bay lên cao một lần: đòn đánh gần chỉ trúng nửa sức. Lượt sau bổ nhào.',
  counterVi: 'Lúc nó bay cao, dùng đòn đánh xa hoặc phép. Đỡ cú bổ nhào thì nó rơi xuống.',
  hud: (_s, self) => mechNum(self, 'high') ? [note('Bay cao', 'đánh gần nửa sức', C.fire, 'Dùng đòn đánh xa hoặc phép.')] : [],
  planMove(_s, self) {
    if (mechNum(self, 'high')) return strike(HARPY_DIVE, 'Bổ Nhào', 'Bổ nhào xuống người yếu nhất!', [720], 1.35, { aim: 'lowest_hp', anim: 'leap' });
    return mechNum(self, 'step') % 2 === 1 ? stance('ash_harpy_rise', 'Bay Cao', 'Bay lên cao: lượt sau bổ nhào!') : undefined;
  },
  onMove(ctx, self, move) {
    guard.reset(self);
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'high', move.moveId === 'ash_harpy_rise' ? 1 : 0);
    if (mechNum(self, 'high')) ctx.api.emit(self, self, 'Bay cao', 'shift.harpy_rise');
  },
  planHitTaken(_ctx, self, _hero, hit, plan) {
    if (mechNum(self, 'high') && isMeleeSkill(plan.skill)) hit.mult *= 0.5;
  },
  onParried(ctx, self, hero, beatIdx, move) {
    if (move.moveId !== HARPY_DIVE || !guard.firstOnBeat(self, 'p', beatIdx)) return;
    ctx.api.emit(hero, self, 'Rơi xuống!', 'open.harpy_fall');
    breakBy(ctx, self, 0.4, hero);
  },
});

/** Nấp bóng sau mỗi lượt; không bị đánh trúng thì đòn sau đau hơn. */
const shadeStalker = wild({
  id: 'shade_stalker',
  nameVi: 'Nấp Bóng',
  descVi: 'Hết lượt thì nấp vào bóng. Không ai đánh trúng nó trước lượt sau thì nó đâm đau hơn 30%.',
  counterVi: 'Mỗi vòng đánh trúng nó ít nhất một lần cho nó lộ ra.',
  hud: (_s, self) => mechNum(self, 'lurk') ? [note('Nấp bóng', 'đòn sau +30%', C.night, 'Đánh trúng nó để lộ ra.', { danger: true })] : [],
  planOutgoing(_ctx, self, _hero, plan) {
    if (mechNum(self, 'lurk')) plan.mult *= 1.3;
  },
  onHitTaken(ctx, self, hero, r) {
    if (!mechNum(self, 'lurk') || r.dealt <= 0) return;
    setMech(self, 'lurk', 0);
    if (self.alive) ctx.api.emit(hero, self, 'Lộ ra!', 'cut.stalker_shade');
  },
  onTurnEnd(ctx, self) {
    setMech(self, 'lurk', 1);
    ctx.api.emit(self, self, 'Nấp bóng', 'shift.stalker_shade');
  },
});

/** Đồng bọn ngã thì tru lên, đánh mạnh hơn hai lượt (một lần). */
const boneHound = wild({
  id: 'bone_hound',
  nameVi: 'Tru Gọi Hồn',
  descVi: 'Một đồng bọn ngã thì nó tru lên: Cường Lực hai lượt (một lần mỗi trận).',
  counterVi: 'Hạ nó trước, hoặc phòng thủ kỹ hai lượt sau tiếng tru.',
  onAllyFall(ctx, self) {
    if (mechNum(self, 'howled') || !self.alive) return;
    setMech(self, 'howled', 1);
    ctx.api.status(self, 'atk_up', 1, 2, self);
    ctx.api.emit(self, self, 'Tru lên!', 'warn.hound_howl');
  },
});

/** Tích ba tia sáng rồi quét sóng cực quang qua cả đội. */
const auroraRay = wild({
  id: 'aurora_ray',
  nameVi: 'Tích Cực Quang',
  descVi: 'Mỗi lượt tích một tia sáng. Đủ ba tia thì quét sóng cực quang qua cả đội.',
  counterVi: `Đánh hệ ${ELEMENT_VI.Pyre} trúng nó thì nó mất một tia sáng.`,
  hud: (_s, self) => [pips('Ánh sáng', mechNum(self, 'light'), 3, C.aurora, 'Đủ 3 tia thì quét cả đội.', { danger: mechNum(self, 'light') >= 2 })],
  planMove: (_s, self) => mechNum(self, 'light') >= 3
    ? strike(RAY_WAVE, 'Sóng Cực Quang', 'Sóng sáng quét cả đội, hai nhịp. Né hoặc Đỡ!', [620, 1040], 1.1, { targetScope: 'all', anim: 'barrage', beamStyle: 'wave' })
    : undefined,
  onMove(_ctx, self, move) {
    setMech(self, 'fired', move.moveId === RAY_WAVE ? 1 : 0);
    if (move.moveId === RAY_WAVE) setMech(self, 'light', 0);
  },
  onTurnEnd(ctx, self) {
    if (mechNum(self, 'fired')) return;
    setMech(self, 'light', Math.min(3, mechNum(self, 'light') + 1));
    if (mechNum(self, 'light') === 3) ctx.api.emit(self, self, 'Đủ sáng!', 'warn.ray_full');
  },
  onHeroCast(ctx, self, hero, sum) {
    if (!mechNum(self, 'light') || !castHit(sum.targets, self) || castAffinity(sum.plan.element, self) !== 'weak') return;
    setMech(self, 'light', mechNum(self, 'light') - 1);
    ctx.api.emit(hero, self, 'Mờ đi', 'cut.ray_dim');
  },
});

/** Lưỡi hái pha lê giòn: đỡ trúng hai nhịp thì lưỡi mẻ. */
const crystalMantis = wild({
  id: 'crystal_mantis',
  nameVi: 'Lưỡi Pha Lê',
  descVi: 'Lưỡi hái pha lê sắc nhưng giòn. Đỡ trúng hai nhịp thì lưỡi mẻ: nó Suy Yếu và lảo đảo.',
  counterVi: 'Đỡ đòn của nó, đừng chỉ né.',
  hud: (_s, self) => [pips('Lưỡi mẻ', mechNum(self, 'chip'), 2, C.ice, 'Đỡ đủ 2 nhịp là lưỡi mẻ.')],
  onParried(ctx, self, hero) {
    const n = mechNum(self, 'chip') + 1;
    if (n < 2) return setMech(self, 'chip', n);
    setMech(self, 'chip', 0);
    ctx.api.status(self, 'atk_down', 1, 2, hero);
    ctx.api.emit(hero, self, 'Lưỡi mẻ!', 'crack.mantis_blade');
    breakBy(ctx, self, 0.3, hero);
  },
});

// =============================================================== ĐỢT 014: BIẾN THỂ
// Biến thể dùng chung bộ đòn với loài gốc (monster-moves.ts). Thói quen của nó chính là tính chất của nó:
// luật chạy ở phần TÍNH CHẤT bên dưới, ở đây chỉ có lời giải thích và thanh trạng thái.

function variant(id: string, trait: MonsterTraitId, descVi: string): EncounterMechanic {
  return wild({ id, nameVi: MONSTER_TRAITS[trait].nameVi, descVi, counterVi: MONSTER_TRAITS[trait].counterVi, hud: (_s, self) => traitHud(self) });
}

const TT = MONSTER_TRAIT_TUNING;
const P = (x: number) => `${Math.round(x * 100)}%`;
const VARIANT_MECHANICS: readonly EncounterMechanic[] = [
  variant('golden_hare', 'swift', 'Thỏ vàng hiếm: chạy rất nhanh nhưng máu mỏng. Hạ được thì có thưởng thêm.'),
  variant('briar_chieftain', 'leader', `Tù trưởng goblin: khi nó còn đứng, cả bọn đánh mạnh hơn ${P(TT.leader.allyAtkBonus)}.`),
  variant('frost_slime', 'splitter', `Bị hạ thì vỡ thành ${TT.splitter.count} mảnh băng nhỏ, mỗi mảnh ${P(TT.splitter.hpFrac)} máu.`),
  variant('snow_boar', 'armored', `Lưng phủ giáp băng: chịu ít hơn ${P(TT.armored.damageTakenCut)} sát thương cho tới khi bị Phá Thế.`),
  variant('sun_moth', 'regen', `Phấn nắng tự chữa: mỗi lượt hồi ${P(TT.regen.healFrac)} máu, tới khi trúng hệ ${ELEMENT_VI.Frost}.`),
  variant('sand_bandit', 'vampiric', `Dao cong hút máu: hồi máu bằng ${P(TT.vampiric.lifestealFrac)} sát thương nó gây ra.`),
  variant('tide_slime', 'regen', `Thân nước tự liền: mỗi lượt hồi ${P(TT.regen.healFrac)} máu, tới khi trúng hệ ${ELEMENT_VI.Verdant}.`),
  variant('deep_wisp', 'volatile', 'Bị hạ thì phình sáng, rồi nổ vào cả đội ở lượt kế tiếp.'),
  variant('ember_bat', 'volatile', 'Bị hạ thì bùng cháy, rồi nổ lửa vào cả đội ở lượt kế tiếp.'),
  variant('ash_spider', 'thorny', `Thân phủ gai lửa: đánh gần nó bị dội lại ${P(TT.thorny.reflectFrac)} sát thương.`),
  variant('void_slime', 'splitter', `Bị hạ thì tách thành ${TT.splitter.count} đốm hư không nhỏ, mỗi đốm ${P(TT.splitter.hpFrac)} máu.`),
  variant('phantom_fox', 'swift', 'Cáo hồn lướt nhanh: ra đòn thường hơn nhưng máu mỏng.'),
  variant('crystal_spider', 'armored', `Vỏ pha lê cứng: chịu ít hơn ${P(TT.armored.damageTakenCut)} sát thương cho tới khi bị Phá Thế.`),
  variant('storm_yeti', 'enraged', `Dưới ${P(TT.enraged.hpThreshold)} máu thì lông ánh tím rực lên, đánh mạnh hơn ${P(TT.enraged.atkBonus)}.`),
];


// =============================================================== TÍNH CHẤT QUÁI (đợt 014)
// Tính chất nằm ở `unit.traits` (biến thể, con đầu đàn tinh anh). Engine gộp luật ở đây vào cơ chế của từng con
// (`withMonsterTraits`) và gọi `traitOnFall` khi một con ngã. Tất định: không dùng rng. Số ở MONSTER_TRAIT_TUNING.

const K = TRAIT_MECH_KEYS;

/** Tính chất đang có tác dụng: chỉ địch thật (con gọi ra, con tách ra không có). */
export function activeTraitsOf(u: Pick<CombatantRuntime, 'side' | 'isSummon' | 'traits'>): readonly MonsterTraitId[] {
  return u.side === 'enemy' && !u.isSummon ? (u.traits ?? []) : [];
}

/** Địch thật khác còn đứng (không tính con gọi ra). */
function standingFoes(ctx: HookCtx, self: CombatantRuntime): CombatantRuntime[] {
  return ctx.session.combatants.filter((c) => c !== self && c.side === 'enemy' && c.alive && !c.isSummon);
}

/** Thanh trạng thái tính chất (dùng cho biến thể). Thuần. */
export function traitHud(self: CombatantRuntime): MechHud[] {
  const out: MechHud[] = [];
  for (const t of activeTraitsOf(self)) {
    if (t === 'armored' && !mechNum(self, K.armorBroken)) out.push(note('Bọc Giáp', `−${P(TT.armored.damageTakenCut)}`, C.ice, 'Phá Thế để vỡ giáp.'));
    if (t === 'enraged' && mechNum(self, K.enraged)) out.push(note('Cuồng Nộ', `+${P(TT.enraged.atkBonus)}`, C.red, 'Nó đang đỏ: phòng thủ hoặc dồn sát thương.', { danger: true }));
    if (t === 'regen' && !mechNum(self, K.regenOff)) out.push(note('Tự Hồi', `+${P(TT.regen.healFrac)}/lượt`, C.green, 'Đánh đúng điểm yếu để tắt.'));
  }
  return out;
}

function rage(ctx: HookCtx, self: CombatantRuntime): void {
  if (!self.alive || mechNum(self, K.enraged) || pct(self) >= TT.enraged.hpThreshold) return;
  setMech(self, K.enraged, 1);
  ctx.api.emit(self, self, 'Cuồng Nộ!', 'fury.trait_rage');
}

function stopRegen(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime): void {
  if (!self.alive || mechNum(self, K.regenOff)) return;
  setMech(self, K.regenOff, 1);
  ctx.api.emit(hero, self, 'Hết tự hồi', 'cut.trait_regen');
}

type TraitRule = Pick<EncounterMechanic, 'onTurnStart' | 'planOutgoing' | 'onLanded' | 'planHitTaken' | 'onHitTaken' | 'onStaggered' | 'onAssaulted' | 'onHeroCast'> & {
  /** chính con này vừa ngã (đã chết hoặc biến mất) */
  onFall?(ctx: HookCtx, self: CombatantRuntime): void;
};

export const TRAIT_RULES: Readonly<Record<MonsterTraitId, TraitRule>> = {
  armored: {
    planHitTaken(_ctx, self, _hero, hit) {
      if (!mechNum(self, K.armorBroken) && self.staggerTurns === 0) hit.mult *= 1 - TT.armored.damageTakenCut;
    },
    onStaggered(ctx, self, by) {
      if (mechNum(self, K.armorBroken)) return;
      setMech(self, K.armorBroken, 1);
      ctx.api.emit(by, self, 'Vỡ giáp!', 'crack.trait_armor');
    },
  },
  enraged: {
    onTurnStart: rage,
    onHitTaken: (ctx, self) => rage(ctx, self),
    onAssaulted: (ctx, self) => rage(ctx, self),
    onHeroCast: (ctx, self) => rage(ctx, self),
    planOutgoing(_ctx, self, _hero, plan) {
      if (mechNum(self, K.enraged)) plan.mult *= 1 + TT.enraged.atkBonus;
    },
  },
  splitter: {
    onFall(ctx, self) {
      // con cuối cùng thì trận xong luôn, khỏi tách
      if (self.mech?.gone === true || !standingFoes(ctx, self).length) return;
      const id = bestiaryIdOf(self.templateId);
      if (!id) return;
      for (let i = 0; i < TT.splitter.count; i++) {
        const kid = ctx.api.summon(kinTemplate(ctx.session, id, `${self.nameVi} Con`, TT.splitter.hpFrac, TT.splitter.atkFrac), self);
        if (!kid) break;
        ctx.api.emit(self, kid, 'Phân thân', 'call.trait_split');
      }
    },
  },
  volatile: {
    onFall(ctx, self) {
      if (self.mech?.gone === true || !standingFoes(ctx, self).length) return;
      const id = bestiaryIdOf(self.templateId);
      if (!id) return;
      const tier = realmTier(ctx.session);
      const t = makeMonsterTemplate(id, tier, { minion: true });
      const fuse = ctx.api.summon({
        ...t, enemyId: `${VOLATILE_FUSE_ID}_t${tier}`, nameVi: `${self.nameVi} sắp nổ`,
        maxHp: Math.max(1, Math.round(t.maxHp * TT.volatile.fuseHpFrac)), maxBreak: Math.max(1, Math.round(t.maxBreak * 0.5)), traits: undefined,
      }, self);
      if (!fuse) return;
      setMech(fuse, K.volatileFuse, 1);
      // tới lượt ngay sau lượt đang chạy (trước cả người đang tới lượt cùng lúc): lượt của nó là nhịp báo trước để Né / Đỡ
      fuse.actionValue = -1;
      ctx.api.emit(self, fuse, 'Sắp nổ!', 'warn.trait_fuse');
    },
  },
  regen: {
    onTurnStart(ctx, self) {
      if (mechNum(self, K.regenOff) || self.hp >= self.maxHp || ctx.session.round > 60) return;
      if (foeHeal(ctx, self, TT.regen.healFrac, self) > 0) ctx.api.emit(self, self, 'Tự hồi', 'drain.trait_regen');
    },
    onHitTaken(ctx, self, hero, r) {
      if (r.affinity === 'weak') stopRegen(ctx, self, hero);
    },
    onAssaulted(ctx, self, hero) {
      if (affinityOf(hero.element, self) === 'weak') stopRegen(ctx, self, hero);
    },
  },
  thorny: {
    // cộng dồn sát thương đánh gần trong một chiêu, dội lại một lần sau chiêu (có trần, không bao giờ làm ngã)
    onHitTaken(_ctx, self, hero, r, plan) {
      if (r.dealt > 0 && hero.side === 'party' && isMeleeSkill(plan.skill)) setMech(self, K.thornAcc, mechNum(self, K.thornAcc) + r.dealt);
    },
    onHeroCast(ctx, self, hero) {
      const acc = mechNum(self, K.thornAcc);
      if (!acc) return;
      setMech(self, K.thornAcc, 0);
      if (!hero.alive) return;
      const back = Math.min(acc * TT.thorny.reflectFrac, hero.maxHp * TT.thorny.capFracOfAttackerHp);
      if (softDamage(ctx, hero, back, self, 'Gai Phản') > 0) ctx.api.emit(self, hero, 'Gai phản', 'hurt.trait_thorns');
    },
  },
  // chỉ đổi chỉ số lúc tạo quái (makeMonsterTemplate)
  swift: {},
  leader: {
    onFall(ctx, self) {
      if (standingFoes(ctx, self).length) ctx.api.emit(self, self, 'Mất đầu đàn', 'cut.trait_leader');
    },
  },
  vampiric: {
    onLanded(ctx, self, _hero, dealt) {
      if (dealt <= 0 || !self.alive) return;
      if (foeHeal(ctx, self, (dealt * TT.vampiric.lifestealFrac) / Math.max(1, self.maxHp), self) > 0) ctx.api.emit(self, self, 'Hút máu', 'drain.trait_lifesteal');
    },
  },
};

/** Đầu Đàn: đồng đội của một con Đầu Đàn còn đứng đánh mạnh hơn (không cộng dồn nhiều con). */
function leaderAura(ctx: HookCtx, self: CombatantRuntime, plan: IncomingPlan): void {
  if (ctx.session.combatants.some((c) => c !== self && c.side === 'enemy' && c.alive && !c.isSummon && c.traits?.includes('leader'))) {
    plan.mult *= 1 + TT.leader.allyAtkBonus;
  }
}

const NO_MECH: EncounterMechanic = { id: '', nameVi: '', descVi: '', counterVi: '' };
const composedCache = new Map<EncounterMechanic, Map<string, EncounterMechanic>>();

function composeTraits(b: EncounterMechanic, traits: readonly MonsterTraitId[]): EncounterMechanic {
  const rules = traits.map((t) => TRAIT_RULES[t]);
  const planOutgoing: EncounterMechanic['planOutgoing'] = (ctx, self, hero, plan) => {
    b.planOutgoing?.(ctx, self, hero, plan);
    for (const r of rules) r.planOutgoing?.(ctx, self, hero, plan);
    leaderAura(ctx, self, plan);
  };
  if (!rules.length) return { ...b, planOutgoing };
  return {
    ...b,
    planOutgoing,
    onTurnStart(ctx, self) {
      b.onTurnStart?.(ctx, self);
      for (const r of rules) r.onTurnStart?.(ctx, self);
    },
    onLanded(ctx, self, hero, dealt, move) {
      b.onLanded?.(ctx, self, hero, dealt, move);
      for (const r of rules) r.onLanded?.(ctx, self, hero, dealt, move);
    },
    planHitTaken(ctx, self, hero, hit, plan) {
      b.planHitTaken?.(ctx, self, hero, hit, plan);
      for (const r of rules) r.planHitTaken?.(ctx, self, hero, hit, plan);
    },
    onHitTaken(ctx, self, hero, result, plan) {
      b.onHitTaken?.(ctx, self, hero, result, plan);
      for (const r of rules) r.onHitTaken?.(ctx, self, hero, result, plan);
    },
    onStaggered(ctx, self, by) {
      b.onStaggered?.(ctx, self, by);
      for (const r of rules) r.onStaggered?.(ctx, self, by);
    },
    onAssaulted(ctx, self, hero, score, dealt) {
      b.onAssaulted?.(ctx, self, hero, score, dealt);
      for (const r of rules) r.onAssaulted?.(ctx, self, hero, score, dealt);
    },
    onHeroCast(ctx, self, hero, summary) {
      b.onHeroCast?.(ctx, self, hero, summary);
      for (const r of rules) r.onHeroCast?.(ctx, self, hero, summary);
    },
  };
}

/**
 * Cơ chế của một địch sau khi gộp luật tính chất (engine dùng thay `mechanicOf`). Phe Anh Hùng giữ nguyên.
 * Mọi địch đều được gộp hào quang Đầu Đàn. Kết quả được nhớ theo (cơ chế gốc, bộ tính chất).
 */
export function withMonsterTraits(u: CombatantRuntime, base: EncounterMechanic | undefined): EncounterMechanic | undefined {
  if (u.side !== 'enemy') return base;
  const b = base ?? NO_MECH;
  const traits = activeTraitsOf(u);
  let byKey = composedCache.get(b);
  if (!byKey) composedCache.set(b, (byKey = new Map()));
  const key = traits.join(',');
  let m = byKey.get(key);
  if (!m) byKey.set(key, (m = composeTraits(b, traits)));
  return m;
}

/** Engine gọi khi một địch vừa ngã (sau khi đã báo cho đồng bọn). */
export function traitOnFall(ctx: HookCtx, fallen: CombatantRuntime): void {
  for (const t of activeTraitsOf(fallen)) TRAIT_RULES[t].onFall?.(ctx, fallen);
}

// ---------------------------------------------------------------- xác sắp nổ (Dễ Nổ)

export const VOLATILE_FUSE_ID = 'volatile_fuse';
const FUSE_BLAST = 'volatile_fuse_blast_m9_quake';

/** Xác của quái Dễ Nổ: tới lượt là nổ cả đội một nhịp (báo trước, Né / Đỡ được), rồi tan. */
const volatileFuse: EncounterMechanic = {
  id: VOLATILE_FUSE_ID,
  nameVi: 'Sắp Nổ',
  descVi: 'Xác của quái Dễ Nổ. Tới lượt là nổ vào cả đội một nhịp rồi tan.',
  counterVi: 'Né hoặc Đỡ lúc nó nổ. Hạ xác trước lượt của nó thì khỏi nổ.',
  hud: () => [note('Sắp nổ', 'lượt tới', C.fire, 'Né hoặc Đỡ!', { danger: true })],
  planMove: () => strike(FUSE_BLAST, 'Nổ Tung', 'Sắp nổ cả đội! Né hoặc Đỡ.', [TT.volatile.fuseMs], TT.volatile.powerMult,
    { targetScope: 'all', anim: 'slam', beamStyle: 'meteor' }),
  onMove: (ctx, self) => ctx.api.emit(self, self, 'Nổ tung!', 'boom.trait_blast'),
  // nổ xong thì tan (nếu chưa bị phản đòn hạ luôn)
  onTurnEnd: (_ctx, self) => vanish(self),
};

// =============================================================== GỌI BẦY THẬT

/**
 * Đòn kiểu `summon` của quái thường (đòn gọi bầy và Tuyệt Kỹ gọi bầy) gọi thêm một con thật sau nhịp cuối.
 * Luật cho dễ chịu:
 * - con gọi ra yếu: 35% máu, 60% sức đánh, không có Tuyệt Kỹ, không tự gọi tiếp;
 * - trên sân tối đa 2 con được gọi ra cùng lúc, và không gọi khi sân đã đủ 5 địch;
 * - đỡ, né hoặc phản trọn đòn (không nhịp nào trúng) thì không con nào ở lại;
 * - con gọi ra không cho EXP, đồ hay tiến độ nhiệm vụ (máy chủ bỏ qua mọi con `isSummon`), và hạ hết địch chính là thắng.
 */
export const KIN_CALL = { hp: 0.35, atk: 0.6, maxOnField: 2 } as const;
/** Con được gọi ra của từng loài. Loài khác có đòn gọi bầy thì gọi một con nhỏ cùng loài. */
const KIN_OF: Readonly<Record<string, readonly [monsterId: string, nameVi: string]>> = {
  verdant_slime: ['verdant_slime', 'Slime Con'],
  wild_boar: ['wild_boar', 'Heo Con'],
  tomb_mummy: ['tomb_mummy', 'Xác Ướp Hầu'],
  cult_acolyte: ['cult_acolyte', 'Bóng Tín Đồ'],
  dusk_bat: ['dusk_bat', 'Dơi Con'],
};

/** Gọi một con thật nếu đủ điều kiện. Tất định: không dùng rng, mã con theo `summonSeq` của trận. */
export function callKin(ctx: HookCtx, self: CombatantRuntime, move: EnemyMovePattern, landed: boolean): CombatantRuntime | undefined {
  if (move.anim !== 'summon' || !landed || !self.alive || self.isBoss || self.isSummon || self.signatureMove) return undefined;
  if (ctx.session.encounterKind === 'boss') return undefined;
  const called = ctx.session.combatants.filter((c) => c.side === 'enemy' && c.alive && c.isSummon).length;
  if (called >= KIN_CALL.maxOnField) return undefined;
  const key = monsterKeyOf(self.templateId);
  const [id, nameVi] = KIN_OF[key] ?? [key, `${self.nameVi} Con`];
  if (!EXPEDITION_MONSTERS_BY_ID[id]) return undefined;
  const kin = ctx.api.summon(kinTemplate(ctx.session, id, nameVi, KIN_CALL.hp, KIN_CALL.atk), self);
  if (kin) ctx.api.emit(self, kin, 'Gọi bầy', 'call.kin_swarm');
  return kin;
}

export const WILD_MECHANICS: readonly EncounterMechanic[] = [
  verdantSlime, briarGoblin, wildBoar, redFox, rabbit, chicken, sheep, highwayBandit,
  frostWisp, yetiBrute, snowOwl, mountainGoat,
  sandWyrm, tombMummy, desertCamel, venomSpider,
  lanternJelly, drownedCorsair, reefCrab, seaTurtle,
  emberImp, lavaSalamander, cultAcolyte, cow,
  duskBat, hollowWraith, prismMoth, horse, starSentinel,
  // đợt 014
  thornBeetle, pollenSprite, frostLynx, glacierGolem, duneScorpion, sandDjinn, abyssEel, pufferMine,
  magmaSlug, ashHarpy, shadeStalker, boneHound, auroraRay, crystalMantis,
  ...VARIANT_MECHANICS, volatileFuse,
];
