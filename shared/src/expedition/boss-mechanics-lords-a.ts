/**
 * Luật riêng của bốn Đại Trùm đầu: Sylvan Warden, Boreal Chevalier, Chronos Khepri, Leviathan Sovereign,
 * cùng các quái do chúng gọi ra. Đòn đánh (nhịp, lực) nằm ở `bosses.ts`.
 */

import { setArena, type EncounterMechanic, type HookCtx } from './combat-hooks';
import {
  C, bar, baseMoveId, bossMoveById, breakBy, broodOf, broodTemplate, byUid, castHit, foeHeal, furyOf, guard, livingHero, livingParty,
  mechNum, mechStr, mirrorBeats, note, pips, setMech, softDamage, stance, strike, surge, tag, turnsOf, vanish, wasSlain, withFinisher, withFury,
} from './boss-mechanics-kit';
import {
  dropQueued, dropUltimate, finishSometimes, gatherUltimate, pickTactic, trimBeats, ultimateDue, ultimatePending, withScript, type Script,
} from './boss-mechanics-director';
import type { BattleSessionState, CombatantRuntime, EnemyMovePattern } from './types';

// =============================================================== SYLVAN WARDEN · mầm rễ

const SYL = {
  maxSprouts: 2, bloomAge: 2, bloomHeal: 0.1, sproutHp: 0.14, killBreak: 0.2, pyreOnSprout: 2.5,
  coverPerSprout: 0.28, stormPerSprout: 0.25, stormHeal: 0.06, dryTaken: 1.5,
};
const SPROUT = 'sylvan_sprout';
const SYL_KNOTS = 3;

const SYL_SCRIPT: Script = {
  tactics: [
    { id: 'syl_vine_lash', w: 4, tag: 'quick', cd: 1 },
    { id: 'syl_quake', w: 4, tag: 'wide', cd: 1 },
    { id: 'syl_root_snare', w: 3, tag: 'chase', cd: 3 },
    { id: 'syl_trunk_slam', w: 2, tag: 'heavy', cd: 3 },
    { id: 'syl_petal_feint', from: 2, w: 3, tag: 'feint', cd: 3 },
    { id: 'syl_spore_ring', from: 2, w: 3, tag: 'wide', cd: 3 },
    { id: 'syl_canopy_fall', from: 3, w: 4, tag: 'wide', cd: 3 },
    { id: 'syl_bramble_maze', from: 2, w: 3, tag: 'wide', cd: 3 },
  ],
  opener: { 2: ['syl_bramble_maze'], 3: ['syl_canopy_fall'] },
  // rễ quấn trúng thì quật liền; bị đỡ hết thì đổi sang nhử
  follow(_ctx, self, id, out) {
    if (id === 'syl_root_snare' && out.hit > 0) return ['syl_trunk_slam'];
    if (id === 'syl_vine_lash' && out.parry >= 2 && !out.hit && self.phaseIndex > 1) return ['syl_petal_feint'];
    if (id === 'syl_petal_feint' && out.hit > 0) return ['syl_quake'];
    return undefined;
  },
};

/** Pha 3: nứt một mắt gỗ. Nứt hết thì Rễ Trăm Năm không lên được. */
function crackKnot(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, n: number): void {
  const before = mechNum(self, 'knots');
  if (self.phaseIndex < 3 || before <= 0) return;
  const left = Math.max(0, before - n);
  setMech(self, 'knots', left);
  if (left > 0) return ctx.api.emit(by, self, `Nứt mắt gỗ: còn ${left}`, 'crack.sylvan_knot');
  ctx.api.emit(by, self, 'MẮT GỖ VỠ HẾT!', 'open.sylvan_knot');
  setMech(self, 'dry', 2);
  dropUltimate(self);
  breakBy(ctx, self, 0.2, by);
}

function plantSprouts(ctx: HookCtx, self: CombatantRuntime, n: number): void {
  for (let i = 0; i < n && broodOf(ctx.session, self, SPROUT).length < SYL.maxSprouts; i++) {
    const s = ctx.api.summon(broodTemplate(ctx.session, 'verdant_slime', SPROUT, 'Mầm Rễ', { hp: SYL.sproutHp, atk: 0.3 }), self);
    if (s) ctx.api.emit(self, s, 'Mầm Rễ', 'call.sylvan_sprout');
  }
  countSprouts(ctx.session, self);
}

function countSprouts(session: BattleSessionState, self: CombatantRuntime): number {
  const n = broodOf(session, self, SPROUT).length;
  setArena(session, 'sprouts', n);
  return n;
}

const sylvanWarden: EncounterMechanic = withFury({ start: 13, nameVi: 'Mùa Khô', color: '#f59e0b' }, withScript(SYL_SCRIPT, {
  id: 'sylvan_warden',
  nameVi: 'Mầm Rễ',
  descVi: 'Pha 1: gieo Mầm Rễ. Mầm sống đủ hai lượt thì nở, Trùm hồi máu. Pha 2: mầm còn sống che cho Trùm và tiếp sức cho Bão Gai. Pha 3: ba mắt gỗ nuôi Rễ Trăm Năm.',
  counterVi: 'Diệt mầm (chiêu Hỏa hạ ngay). Bão Gai nổi lên mà không còn mầm thì Trùm kiệt nhựa. Pha 3: chiêu tốn AP nứt một mắt gỗ, chiêu Hỏa nứt hai, né hoặc đỡ sạch một đòn nứt một.',
  hud(session, self) {
    const n = broodOf(session, self, SPROUT).length;
    const list = [pips('Mầm Rễ', n, SYL.maxSprouts, C.green,
      self.phaseIndex === 1 ? 'Mầm nở thì Trùm hồi máu. Diệt mầm!' : 'Mầm che cho Trùm và tiếp sức Bão Gai.', { danger: n > 0 })];
    if (mechNum(self, 'gather')) list.push(note('Bão Gai', n ? `lượt sau, thêm ${n * 25}% lực` : 'lượt sau, đã hụt sức', C.sand, 'Diệt hết mầm trước khi bão nổi.', { danger: n > 0, ready: n === 0 }));
    if (self.phaseIndex > 2) list.push(pips('Mắt gỗ', mechNum(self, 'knots'), SYL_KNOTS, C.sand, 'Chiêu tốn AP, chiêu Hỏa, đỡ hoặc né sạch một đòn làm nứt.', { danger: ultimatePending(self), ready: mechNum(self, 'knots') === 0 }));
    if (ultimatePending(self)) list.push(note('Rễ Trăm Năm', 'lượt sau', C.red, 'Phá hết mắt gỗ để chặn!', { danger: true }));
    if (mechNum(self, 'dry')) list.push(tag('Kiệt Nhựa', 'chịu đau hơn', C.gold, 'Dồn sát thương ngay!', { ready: true }));
    return list;
  },
  onBattleStart(ctx, self) {
    setMech(self, 'step', 0);
    setArena(ctx.session, 'sprouts', 0);
  },
  planMove(session, self, rng) {
    const m = (id: string) => bossMoveById('sylvan_warden', id);
    const step = mechNum(self, 'step');
    const n = broodOf(session, self, SPROUT).length;
    const dryWeather = furyOf(self) > 0;
    if (ultimatePending(self)) {
      const knots = mechNum(self, 'knots');
      return trimBeats(m('syl_worldroot'), 2 + knots, `CHIÊU CUỐI, cả đội: chỉ còn ${2 + knots} hàng rễ.`);
    }
    if (self.phaseIndex === 3) {
      if (ultimateDue(self, 'syl_worldroot_call', 6)) return m('syl_worldroot_call');
      return m(pickTactic(session, self, rng, SYL_SCRIPT));
    }
    if (self.phaseIndex === 1) {
      if (step % 4 === 0 && n < SYL.maxSprouts && !dryWeather) return m('syl_seed');
      return m(pickTactic(session, self, rng, SYL_SCRIPT));
    }
    if (mechNum(self, 'gather')) {
      const storm = m('syl_thorn_tempest');
      return { ...storm, powerMult: +(storm.powerMult + n * SYL.stormPerSprout).toFixed(2), telegraphVi: n ? `${storm.telegraphVi} ${n} mầm tiếp sức!` : `${storm.telegraphVi} Không còn mầm tiếp sức.` };
    }
    const k = step % 4;
    if (k === 0 && n < SYL.maxSprouts && !dryWeather) return m('syl_seed');
    if (k === 2) return m('syl_gather');
    return m(pickTactic(session, self, rng, SYL_SCRIPT));
  },
  onTurnStart(_ctx, self) {
    if (mechNum(self, 'dry')) setMech(self, 'dry', mechNum(self, 'dry') - 1);
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    if (move.moveId === 'syl_seed') plantSprouts(ctx, self, self.phaseIndex === 1 ? 1 : 2);
    else if (move.moveId === 'syl_gather') {
      setMech(self, 'gather', 1);
      ctx.api.emit(self, self, 'Gom gió!', 'warn.sylvan_gather');
    } else if (move.moveId === 'syl_worldroot_call') {
      if (mechNum(self, 'knots') === 0) setMech(self, 'knots', SYL_KNOTS);
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'GỌI RỄ CỔ!', 'warn.sylvan_worldroot');
    } else if (move.moveId === 'syl_worldroot') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'RỄ TRĂM NĂM!', 'boom.sylvan_worldroot');
    } else if (move.moveId === 'syl_thorn_tempest') {
      setMech(self, 'gather', 0);
      const brood = broodOf(ctx.session, self, SPROUT);
      for (const s of brood) {
        vanish(s);
        ctx.api.emit(s, self, 'Mầm hóa gai', 'drain.sylvan_absorb');
        foeHeal(ctx, self, SYL.stormHeal, self);
      }
      if (!brood.length) {
        setMech(self, 'dry', 2);
        ctx.api.emit(self, self, 'KIỆT NHỰA!', 'open.sylvan_dry');
      }
      countSprouts(ctx.session, self);
    }
  },
  onParried(ctx, self, hero, _beatIdx, move) {
    guard.add(self, 'p', hero);
    if (move.moveId === 'syl_thorn_tempest' && guard.fullParry(self, hero, move)) {
      breakBy(ctx, self, 0.1, hero);
      ctx.api.emit(hero, self, 'Bẻ gai!', 'cut.sylvan_thorn');
    }
    if (guard.clean(self, hero, move) && guard.firstOnBeat(self, 'p', 99)) crackKnot(ctx, self, hero, 1);
  },
  onDodged(ctx, self, hero, _beatIdx, move) {
    guard.add(self, 'd', hero);
    if (guard.clean(self, hero, move) && guard.firstOnBeat(self, 'p', 99)) crackKnot(ctx, self, hero, 1);
  },
  onHeroCast(ctx, self, hero, summary) {
    if (!castHit(summary.targets, self)) return;
    const n = summary.plan.element === 'Pyre' ? 2 : summary.apCost > 0 ? 1 : 0;
    if (n) crackKnot(ctx, self, hero, n);
  },
  onStaggered(ctx, self, by) {
    if (self.phaseIndex > 2 && ultimatePending(self)) {
      dropUltimate(self);
      ctx.api.emit(by, self, 'Đứt mạch rễ!', 'cut.sylvan_worldroot');
    }
  },
  planHitTaken(ctx, self, _hero, hit) {
    if (mechNum(self, 'dry')) hit.mult *= SYL.dryTaken;
    else if (self.phaseIndex > 1) hit.mult *= 1 - SYL.coverPerSprout * Math.min(2, broodOf(ctx.session, self, SPROUT).length);
  },
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== SPROUT || !wasSlain(fallen)) return;
    countSprouts(ctx.session, self);
    breakBy(ctx, self, SYL.killBreak);
    ctx.api.emit(self, self, 'Đứt rễ!', 'cut.sylvan_root');
  },
  onPhase(ctx, self, phaseIndex) {
    setMech(self, 'step', 1);
    setMech(self, 'gather', 0);
    if (phaseIndex === 2) {
      plantSprouts(ctx, self, 2);
      ctx.api.emit(self, self, 'Rừng nổi giận!', 'shift.sylvan_wrath');
    } else {
      for (const s of broodOf(ctx.session, self, SPROUT)) vanish(s);
      countSprouts(ctx.session, self);
      setMech(self, 'knots', SYL_KNOTS);
      setArena(ctx.session, 'elder', 1);
      ctx.api.emit(self, self, 'CÂY CỔ THỤ!', 'shift.sylvan_elder');
    }
    surge(ctx, self);
  },
}));

const sylvanSprout: EncounterMechanic = {
  id: SPROUT,
  nameVi: 'Mầm Rễ',
  descVi: 'Không tấn công. Lớn dần mỗi lượt.',
  counterVi: 'Đánh hạ trước khi nở. Chiêu Hỏa rất đau với mầm.',
  hud(session, self) {
    const boss = byUid(session, self.summonerUid ?? '');
    if (boss && boss.phaseIndex > 1) return [note('Tiếp sức', 'cho Bão Gai', C.green, 'Diệt trước khi bão nổi.')];
    return [pips('Lớn', mechNum(self, 'age'), SYL.bloomAge, C.green, 'Đầy là nở.', { danger: mechNum(self, 'age') >= SYL.bloomAge - 1 })];
  },
  planMove: () => stance('sprout_grow', 'Hút Nhựa', 'Mầm đang lớn.'),
  onMove(ctx, self) {
    const boss = byUid(ctx.session, self.summonerUid ?? '');
    if (!boss?.alive) return vanish(self);
    if (boss.phaseIndex > 1) return;
    const age = mechNum(self, 'age') + 1;
    setMech(self, 'age', age);
    if (age < SYL.bloomAge) return ctx.api.emit(self, self, 'Mầm sắp nở!', 'warn.sylvan_sprout');
    ctx.api.emit(self, boss, 'Mầm nở!', 'drain.sylvan_bloom');
    foeHeal(ctx, boss, SYL.bloomHeal, boss);
    vanish(self);
    countSprouts(ctx.session, boss);
  },
  planHitTaken(_ctx, _self, _hero, hit, plan) {
    if (plan.element === 'Pyre') hit.mult *= SYL.pyreOnSprout;
  },
};

// =============================================================== BOREAL CHEVALIER · giáp băng, xuống ngựa, thách đấu

const BOR = { plates: 3, beatsPerPlate: 3, platePerCut: 0.1, plateBreak: 0.06, duelTaken: 1.3, othersTaken: 0.88, steedTurns: 2, openTaken: 1.4, torch: 3 };
const STEED = 'boreal_steed';

const BOR_SCRIPT: Script = {
  tactics: [
    { id: 'bor_triple_thrust', to: 1, w: 5, tag: 'quick', cd: 1 },
    { id: 'bor_hoof_beat', to: 1, w: 3, tag: 'wide' },
    { id: 'bor_lance_sweep', w: 3, tag: 'wide', cd: 3, when: (_s, self) => !mechNum(self, 'foot') || self.phaseIndex === 3 },
    { id: 'bor_halt_feint', to: 2, w: 2, tag: 'feint', cd: 3, when: (_s, self) => !mechNum(self, 'foot') },
    // cưỡi ngựa ở pha 2
    { id: 'bor_triple_thrust', from: 2, to: 2, w: 3, tag: 'quick', cd: 1, when: (_s, self) => !mechNum(self, 'foot') },
    // cùng Ngựa Băng lao tới: đang cưỡi, hoặc đi bộ mà ngựa còn sống (hạ ngựa là chặn được)
    { id: 'bor_blizzard_charge', from: 2, to: 2, w: 4, tag: 'wide', cd: 2, when: (s, self) => !mechNum(self, 'foot') || broodOf(s, self, STEED).length > 0 },
    // đi bộ, thách đấu: ưu tiên đòn vào người bị thách
    { id: 'bor_duel_thrust', from: 2, w: 5, tag: 'quick', cd: 1, when: (_s, self) => mechNum(self, 'foot') > 0 },
    { id: 'bor_moon_cleave', from: 2, w: 3, tag: 'chase', cd: 2, when: (_s, self) => mechNum(self, 'foot') > 0 },
    { id: 'bor_icicle_volley', from: 2, w: 2, tag: 'wide', cd: 4 },
    { id: 'bor_glacier_wall', from: 2, w: 2, tag: 'heavy', cd: 4 },
    { id: 'bor_frost_cross', from: 3, w: 3, tag: 'wide', cd: 3 },
  ],
  opener: { 2: ['bor_blizzard_charge', 'bor_duel_thrust'], 3: ['bor_frost_cross'] },
  follow(_ctx, self, id, out) {
    if (id === 'bor_hoof_beat') return out.parry > out.hit ? ['bor_halt_feint'] : ['bor_triple_thrust'];
    if (id === 'bor_moon_cleave' && out.dodge >= 2 && mechNum(self, 'foot')) return ['bor_duel_thrust'];
    return undefined;
  },
};

/** Pha 3: ba ngọn đuốc của đội. Đuốc còn nhiều thì Thương Cực Bắc càng ít ngọn. */
function setTorch(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, n: number): void {
  if (self.phaseIndex < 3) return;
  const before = mechNum(self, 'torch');
  const now = Math.max(0, Math.min(BOR.torch, n));
  if (now === before) return;
  setMech(self, 'torch', now);
  setArena(ctx.session, 'torch', now);
  ctx.api.emit(by, self, now > before ? `Nhóm đuốc: ${now}` : `Gió tạt đuốc: còn ${now}`, now > before ? 'cut.boreal_torch' : 'steal.boreal_torch');
}

function plateHit(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, n: number): void {
  if (mechNum(self, 'plates') <= 0) return;
  let crack = mechNum(self, 'crack') + n;
  if (crack >= BOR.beatsPerPlate) {
    crack = 0;
    const left = mechNum(self, 'plates') - 1;
    setMech(self, 'plates', left);
    ctx.api.emit(by, self, left ? `Vỡ giáp! Còn ${left}` : 'GIÁP TAN!', left ? 'crack.boreal_plate' : 'open.boreal_bare');
    if (left === 0) {
      self.breakShieldActive = false;
      setMech(self, 'bare', turnsOf(self));
    }
    setMech(self, 'crack', crack);
    breakBy(ctx, self, BOR.plateBreak, by);
    return;
  }
  setMech(self, 'crack', crack);
}

function forgePlates(ctx: HookCtx, self: CombatantRuntime, n: number): void {
  setMech(self, 'plates', n);
  setMech(self, 'crack', 0);
  self.breakShieldActive = true;
  ctx.api.emit(self, self, 'Đúc lại giáp băng', 'guard.boreal_plate');
}

function pickDuelist(session: BattleSessionState, self: CombatantRuntime): string {
  const party = livingParty(session);
  if (!party.length) return '';
  const n = mechNum(self, 'duels');
  return [...party].sort((a, b) => b.atk - a.atk || a.unitUid.localeCompare(b.unitUid))[n % party.length].unitUid;
}

function dismount(ctx: HookCtx, self: CombatantRuntime): void {
  setMech(self, 'foot', 1);
  setMech(self, 'plates', 0);
  self.breakShieldActive = false;
  setArena(ctx.session, 'blizzard', 1);
  setMech(self, 'duel', pickDuelist(ctx.session, self));
  setMech(self, 'rideTurns', 0);
  ctx.api.emit(self, self, 'XUỐNG NGỰA!', 'shift.boreal_dismount');
  if (!mechNum(self, 'noSteed')) {
    const s = ctx.api.summon(broodTemplate(ctx.session, 'horse', STEED, 'Ngựa Băng', { hp: 0.75, atk: 0.7, element: 'Frost', weakness: 'Pyre' }), self);
    if (s) ctx.api.emit(self, s, 'Ngựa Băng', 'call.boreal_steed');
  }
}

const borealChevalier: EncounterMechanic = withFury({ start: 13, nameVi: 'Bão Vĩnh Đông', color: '#60a5fa' }, withScript(BOR_SCRIPT, {
  id: 'boreal_chevalier',
  nameVi: 'Giáp Băng',
  descVi: 'Pha 1: ba mảnh giáp băng. Pha 2: xuống ngựa, thách đấu một người, người đó đánh đau hơn. Ngựa sống đủ lâu thì Kỵ Sĩ lên ngựa lại. Pha 3: bão dập đuốc của đội.',
  counterVi: 'Ba vết nứt vỡ một mảnh giáp: đỡ một nhịp, né sạch một đòn hoặc một chiêu tốn AP thêm một vết, chiêu Hỏa hai vết. Pha 2: người bị thách không trúng nhịp nào là thắng keo. Pha 3: chiêu Hỏa nhóm đuốc.',
  hud(session, self) {
    const list = [];
    if (mechNum(self, 'foot')) {
      const duelist = livingHero(session, mechStr(self, 'duel'));
      list.push(tag('Thách Đấu', duelist?.nameVi ?? 'không ai', C.ice, 'Người này đánh đau hơn. Không để trúng nhịp nào là thắng keo.', { ready: mechNum(self, 'open') > 0 }));
      if (mechNum(self, 'open')) list.push(tag('Thắng keo', 'chịu đau hơn', C.gold, 'Cả đội dồn sát thương!', { ready: true }));
      const steed = broodOf(session, self, STEED)[0];
      if (steed) list.push(pips('Lên ngựa lại', mechNum(steed, 'age'), BOR.steedTurns, C.sea, 'Hạ Ngựa Băng trước khi đầy!', { danger: mechNum(steed, 'age') >= BOR.steedTurns - 1 }));
    } else {
      list.push(pips('Giáp Băng', mechNum(self, 'plates'), BOR.plates, C.ice, 'Ba vết nứt thì vỡ một mảnh.', { ready: mechNum(self, 'plates') === 0 }));
      if (mechNum(self, 'plates') > 0) list.push(pips('Vết nứt', mechNum(self, 'crack'), BOR.beatsPerPlate, C.gray, 'Đỡ, né sạch, chiêu tốn AP: một vết. Chiêu Hỏa: hai vết.'));
      if (mechNum(self, 'freezing')) list.push(note('Đúc giáp', 'lượt sau', C.ice, 'Đánh Hỏa hoặc Phá Thế để chặn!', { danger: true }));
    }
    if (self.phaseIndex > 2) list.push(pips('Đuốc của đội', mechNum(self, 'torch'), BOR.torch, C.fire, 'Chiêu Hỏa hoặc thắng một đòn để nhóm đuốc. Đuốc nhiều thì chiêu cuối ngắn.', { danger: mechNum(self, 'torch') === 0 }));
    if (ultimatePending(self)) list.push(note('Thương Cực Bắc', 'lượt sau', C.red, 'Giữ đuốc sáng hoặc Phá Thế!', { danger: true }));
    return list;
  },
  onBattleStart(ctx, self) {
    setMech(self, 'plates', BOR.plates);
    setMech(self, 'crack', 0);
    setMech(self, 'step', 0);
    setArena(ctx.session, 'blizzard', 0);
  },
  planMove(session, self, rng) {
    const m = (id: string) => bossMoveById('boreal_chevalier', id);
    if (ultimatePending(self)) {
      const beats = 6 - mechNum(self, 'torch');
      return trimBeats(m('bor_polar_lance'), beats, `CHIÊU CUỐI, cả đội: ${beats} ngọn thương sáng.`);
    }
    if (self.phaseIndex === 3 && ultimateDue(self, 'bor_polar_call', 6)) return m('bor_polar_call');
    if (self.phaseIndex === 1 && mechNum(self, 'plates') === 0 && !mechNum(self, 'freezing') && turnsOf(self) - mechNum(self, 'bare') >= 3 && !furyOf(self)) return m('bor_refreeze');
    const x = m(pickTactic(session, self, rng, BOR_SCRIPT));
    return mechNum(self, 'foot') && x.targetScope === 'single' ? { ...x, aimUid: mechStr(self, 'duel') } : x;
  },
  onTurnStart(ctx, self) {
    setMech(self, 'open', 0);
    if (mechNum(self, 'freezing') === 1 && self.staggerTurns === 0) {
      setMech(self, 'freezing', 0);
      forgePlates(ctx, self, 2);
    }
    if (mechNum(self, 'foot') && !livingHero(ctx.session, mechStr(self, 'duel'))) setMech(self, 'duel', pickDuelist(ctx.session, self));
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    if (move.moveId === 'bor_refreeze') {
      setMech(self, 'freezing', 1);
      ctx.api.emit(self, self, 'Gọi giá rét!', 'warn.boreal_refreeze');
    } else if (move.moveId === 'bor_polar_call') {
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'GỌI CỰC BẮC!', 'warn.boreal_polar');
    } else if (move.moveId === 'bor_polar_lance') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'THƯƠNG CỰC BẮC!', 'boom.boreal_polar');
    }
  },
  planOutgoing(_ctx, self, hero, plan) {
    if (mechNum(self, 'foot') && hero.unitUid !== mechStr(self, 'duel')) plan.mult *= 0.7;
  },
  onLanded(ctx, self, hero) {
    guard.add(self, 'h', hero);
    if (guard.total(self, 'h') === 2) setTorch(ctx, self, self, mechNum(self, 'torch') - 1);
  },
  onParried(ctx, self, hero, beatIdx, move) {
    guard.add(self, 'p', hero);
    if (!mechNum(self, 'foot') && guard.firstOnBeat(self, 'p', beatIdx)) plateHit(ctx, self, hero, 1);
    wonExchange(ctx, self, hero, move);
  },
  onDodged(ctx, self, hero, _beatIdx, move) {
    guard.add(self, 'd', hero);
    if (!mechNum(self, 'foot') && guard.of(self, 'd', hero) === move.hitBeatsMs.length && guard.firstOnBeat(self, 'd', 0)) plateHit(ctx, self, hero, 1);
    wonExchange(ctx, self, hero, move);
  },
  planHitTaken(_ctx, self, hero, hit) {
    if (mechNum(self, 'open')) hit.mult *= BOR.openTaken;
    else if (mechNum(self, 'foot')) hit.mult *= hero.unitUid === mechStr(self, 'duel') ? BOR.duelTaken : BOR.othersTaken;
    else hit.mult *= 1 - BOR.platePerCut * mechNum(self, 'plates');
  },
  onHeroCast(ctx, self, hero, summary) {
    if (!castHit(summary.targets, self)) return;
    if (summary.plan.element !== 'Pyre') {
      if (summary.apCost > 0) plateHit(ctx, self, hero, 1);
      return;
    }
    if (mechNum(self, 'freezing')) {
      setMech(self, 'freezing', 0);
      setMech(self, 'bare', turnsOf(self));
      ctx.api.emit(hero, self, 'Lửa chặn đúc giáp!', 'cut.boreal_refreeze');
      breakBy(ctx, self, 0.1, hero);
    } else plateHit(ctx, self, hero, 2);
    setTorch(ctx, self, hero, mechNum(self, 'torch') + 1);
  },
  onStaggered(ctx, self, by) {
    if (mechNum(self, 'plates') > 0) ctx.api.emit(by, self, 'GIÁP TAN!', 'open.boreal_bare');
    setMech(self, 'plates', 0);
    setMech(self, 'crack', 0);
    setMech(self, 'freezing', 0);
    setMech(self, 'bare', turnsOf(self));
    if (ultimatePending(self)) {
      dropUltimate(self);
      ctx.api.emit(by, self, 'Cực Bắc tắt ngấm!', 'cut.boreal_polar');
    }
  },
  onPhase(ctx, self, phaseIndex) {
    setMech(self, 'freezing', 0);
    if (phaseIndex === 3) {
      // không lên ngựa nữa: đứng giữa bão, dập đuốc của đội
      setMech(self, 'noSteed', 1);
      for (const s of broodOf(ctx.session, self, STEED)) vanish(s);
      setMech(self, 'step', 0);
      setMech(self, 'torch', BOR.torch);
      setArena(ctx.session, 'torch', BOR.torch);
    }
    dismount(ctx, self);
    if (phaseIndex === 3) {
      setArena(ctx.session, 'blizzard', 2);
      ctx.api.emit(self, self, 'ĐÊM KHÔNG LỬA!', 'shift.boreal_night');
    }
    surge(ctx, self);
  },
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== STEED || !wasSlain(fallen)) return;
    setMech(self, 'noSteed', 1);
    dropQueued(self, 'bor_blizzard_charge'); // mất ngựa thì không còn cú lao chung
    ctx.api.emit(self, self, 'NGỰA GỤC!', 'open.boreal_steed');
    breakBy(ctx, self, 0.35);
    ctx.api.shiftTurn(self, 0.35);
  },
  onTurnEnd(ctx, self) {
    if (mechNum(self, 'foot')) {
      setMech(self, 'duels', mechNum(self, 'duels') + 1);
      setMech(self, 'duel', pickDuelist(ctx.session, self));
      const next = livingHero(ctx.session, mechStr(self, 'duel'));
      if (next) ctx.api.emit(self, next, 'Bị thách đấu', 'mark.boreal_duel');
    } else if (self.phaseIndex > 1) {
      const n = mechNum(self, 'rideTurns') + 1;
      setMech(self, 'rideTurns', n);
      if (n >= 3 || mechNum(self, 'plates') === 0) dismount(ctx, self);
    }
  },
}));

/** Người bị thách đấu (pha 2) không trúng nhịp nào: thắng keo. Pha 3: ai làm được cũng nhóm lại được một ngọn đuốc. */
function wonExchange(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, move: EnemyMovePattern): void {
  if (!guard.clean(self, hero, move)) return;
  if (mechNum(self, 'foot') && hero.unitUid === mechStr(self, 'duel') && !mechNum(self, 'open')) {
    setMech(self, 'open', 1);
    ctx.api.emit(hero, self, 'THẮNG KEO ĐẤU!', 'open.boreal_duel');
    breakBy(ctx, self, 0.12, hero);
  }
  if (guard.firstOnBeat(self, 'c', 99)) setTorch(ctx, self, hero, mechNum(self, 'torch') + 1);
}

const borealSteed: EncounterMechanic = {
  id: STEED,
  nameVi: 'Ngựa Băng',
  descVi: 'Chạy quanh sân, húc cả đội. Sống đủ hai lượt thì đón Kỵ Sĩ lên lưng.',
  counterVi: 'Hạ ngựa để Kỵ Sĩ mất thế, mất Vó Bão Tuyết và không lên ngựa được nữa.',
  hud: (_s, self) => [pips('Đón chủ', mechNum(self, 'age'), BOR.steedTurns, C.ice, 'Đầy thì Kỵ Sĩ lên ngựa.')],
  planMove: () => strike('steed_gallop', 'Vó Dồn', 'Cả đội: chùm ba vó.', [460, 680, 900], 0.75, { targetScope: 'all', beamStyle: 'wave', anim: 'dash' }),
  onTurnEnd(ctx, self) {
    const boss = byUid(ctx.session, self.summonerUid ?? '');
    if (!boss?.alive || !self.alive) return;
    const age = mechNum(self, 'age') + 1;
    setMech(self, 'age', age);
    if (age < BOR.steedTurns || !mechNum(boss, 'foot') || furyOf(boss)) return;
    vanish(self);
    setMech(boss, 'foot', 0);
    setMech(boss, 'rideTurns', 0);
    setArena(ctx.session, 'blizzard', 0);
    ctx.api.emit(self, boss, 'LÊN NGỰA!', 'shift.boreal_mount');
    forgePlates(ctx, boss, 2);
  },
};

// =============================================================== CHRONOS KHEPRI · đồng hồ cát

const CHR = { sand: 2, sand2: 2, jamNeed: 4, jamNeed2: 5, heal: 0.08, healShare: 0.5, heal2: 0.04, echo: 0.25, echoCap: 0.2, stuckTaken: 1.5 };

const CHR_SCRIPT: Script = {
  tactics: [
    { id: 'chr_sun_beam', to: 1, w: 4, tag: 'quick', cd: 1 },
    { id: 'chr_scarab_tide', to: 2, w: 3, tag: 'wide', cd: 2 },
    { id: 'chr_dune_wave', to: 2, w: 2, tag: 'wide', cd: 3 },
    { id: 'chr_quicksand', w: 3, tag: 'chase', cd: 3 },
    { id: 'chr_meteor_sand', from: 2, w: 4, tag: 'heavy', cd: 1 },
    { id: 'chr_echo_staff', from: 2, w: 4, tag: 'quick', cd: 1 },
    { id: 'chr_hourglass_spin', from: 2, w: 3, tag: 'wide', cd: 3 },
    { id: 'chr_mirage_tick', from: 2, w: 3, tag: 'feint', cd: 3 },
    { id: 'chr_solar_ring', from: 2, w: 3, tag: 'wide', cd: 3 },
    { id: 'chr_time_split', from: 3, w: 4, tag: 'heavy', cd: 3 },
    { id: 'chr_sand_timers', from: 2, w: 3, tag: 'chase', cd: 3 },
  ],
  opener: { 2: ['chr_hourglass_spin'], 3: ['chr_time_split'] },
  follow(_ctx, self, id, out) {
    if (id === 'chr_quicksand' && out.hit > 0) return [self.phaseIndex === 1 ? 'chr_sun_beam' : 'chr_echo_staff'];
    if (id === 'chr_scarab_tide' && out.dodge > out.parry) return ['chr_dune_wave'];
    if (id === 'chr_echo_staff' && out.parry >= 2 && !out.hit) return ['chr_mirage_tick'];
    return undefined;
  },
};

/** Pha 3: kim giờ chỉ vào một người. Người đó ra chiêu kịp thì cát kẹt thêm, không kịp thì mất AP. */
function pointHand(ctx: HookCtx, self: CombatantRuntime): void {
  const party = ctx.api.party();
  if (self.phaseIndex < 3 || !party.length) return setMech(self, 'hand', '');
  const n = mechNum(self, 'hands');
  const hero = party[n % party.length];
  setMech(self, 'hands', n + 1);
  setMech(self, 'hand', hero.unitUid);
  ctx.api.emit(self, hero, 'Kim giờ chỉ vào', 'mark.khepri_hand');
}

function jamSand(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, n: number): void {
  const need = self.phaseIndex > 1 ? CHR.jamNeed2 : CHR.jamNeed;
  const before = mechNum(self, 'jam');
  if (before >= need) return;
  const now = Math.min(need, before + n);
  setMech(self, 'jam', now);
  if (now >= need) ctx.api.emit(by, self, 'CÁT ĐÃ KẸT!', 'cut.khepri_jam');
}

/** Đảo thứ tự lượt: người sắp tới lượt lùi về sau, người ở xa tiến lên. */
function reverseOrder(session: BattleSessionState, self: CombatantRuntime): void {
  const others = session.combatants.filter((c) => c.alive && c.unitUid !== self.unitUid);
  if (others.length < 2) return;
  const avs = others.map((c) => c.actionValue);
  const lo = Math.min(...avs);
  const hi = Math.max(...avs);
  for (const c of others) c.actionValue = lo + hi - c.actionValue;
}

function flipGlass(ctx: HookCtx, self: CombatantRuntime): void {
  const s = ctx.session;
  const two = self.phaseIndex > 1;
  const need = two ? CHR.jamNeed2 : CHR.jamNeed;
  if (mechNum(self, 'jam') >= need) {
    ctx.api.emit(self, self, 'ĐỒNG HỒ GÃY NHỊP!', 'open.khepri_stuck');
    setMech(self, 'stuck', 1);
    ctx.api.status(self, 'slow', 2, 2, self);
    for (const h of ctx.api.party()) ctx.api.addAp(h, 1);
    breakBy(ctx, self, 0.25);
  } else {
    ctx.api.emit(self, self, 'LẬT ĐỒNG HỒ!', 'shift.khepri_flip');
    const lost = Math.max(0, mechNum(self, 'mark', self.hp) - self.hp);
    if (lost > 0) foeHeal(ctx, self, Math.min((lost * CHR.healShare) / self.maxHp, two ? CHR.heal2 : CHR.heal), self);
    if (two) {
      for (const h of ctx.api.party()) {
        const dmg = mechNum(self, `w:${h.unitUid}`);
        if (dmg <= 0 || self.mech?.[`s:${h.unitUid}`]) continue;
        ctx.api.emit(self, h, 'Vết thương dội lại', 'hurt.khepri_echo');
        softDamage(ctx, h, Math.min(dmg * CHR.echo, h.maxHp * CHR.echoCap), self, 'Dội lại');
      }
    }
    reverseOrder(s, self);
  }
  for (const k of Object.keys(self.mech ?? {})) if (k.startsWith('w:') || k.startsWith('s:')) delete self.mech![k];
  const dir = mechNum(self, 'dir') ? 0 : 1;
  setMech(self, 'dir', dir);
  setMech(self, 'jam', 0);
  setMech(self, 'mark', self.hp);
  setSand(s, self, two ? CHR.sand2 : CHR.sand);
}

function setSand(session: BattleSessionState, self: CombatantRuntime, n: number): void {
  setMech(self, 'sand', n);
  setArena(session, 'sand', n);
  setArena(session, 'sandMax', self.phaseIndex > 1 ? CHR.sand2 : CHR.sand);
  setArena(session, 'sandDir', mechNum(self, 'dir'));
}

const chronosKhepri: EncounterMechanic = withFury({ start: 13, nameVi: 'Cát Cạn', color: '#f59e0b' }, withScript(CHR_SCRIPT, {
  id: 'chronos_khepri',
  nameVi: 'Đồng Hồ Cát',
  descVi: 'Cát chảy hết thì đồng hồ lật: Trùm lấy lại máu, thứ tự lượt và nhịp đòn đảo ngược. Pha 2: vết thương của đội dội lại. Pha 3: kim giờ chỉ vào một người, không ra chiêu kịp thì mất AP.',
  counterVi: 'Làm kẹt cát trước khi lật: đỡ, né, chiêu Băng. Cát kẹt thì Trùm mất thế, cả đội được AP. Pha 3: cho người bị kim chỉ ra chiêu. Kẹt đủ cát thì Giờ Không gãy.',
  hud(session, self) {
    const two = self.phaseIndex > 1;
    const need = two ? CHR.jamNeed2 : CHR.jamNeed;
    const jam = mechNum(self, 'jam');
    const sand = mechNum(self, 'sand');
    return [
      bar(mechNum(self, 'dir') ? 'Cát ngược' : 'Cát xuôi', sand, two ? CHR.sand2 : CHR.sand, C.sand, 'Hết cát thì đồng hồ lật.', { danger: sand <= 1 && jam < need }),
      pips('Kẹt cát', jam, need, C.ice, 'Đỡ, né hoặc chiêu Băng để làm kẹt.', { ready: jam >= need }),
      tag('Nhịp', mechNum(self, 'dir') ? 'nhanh dần' : 'chậm dần', C.gray, 'Lật đồng hồ thì nhịp đòn đảo.'),
      ...(livingHero(session, mechStr(self, 'hand')) ? [note('Kim giờ', livingHero(session, mechStr(self, 'hand'))!.nameVi, C.pink, 'Cho người này ra chiêu để kẹt thêm cát.', { danger: true })] : []),
      ...(ultimatePending(self) ? [note('Giờ Không', 'lượt sau', C.red, 'Kẹt đủ cát thì kim gãy!', { danger: jam < need, ready: jam >= need })] : []),
    ];
  },
  onBattleStart(ctx, self) {
    setMech(self, 'dir', 0);
    setMech(self, 'jam', 0);
    setMech(self, 'mark', self.hp);
    setMech(self, 'step', 0);
    setSand(ctx.session, self, CHR.sand);
  },
  planMove(session, self, rng) {
    const step = mechNum(self, 'step');
    const at = (x: string) => bossMoveById('chronos_khepri', x);
    if (ultimatePending(self)) {
      if (mechNum(self, 'jam') >= CHR.jamNeed2) return stance('chr_zero_break', 'Kim Gãy', 'Cát đã kẹt, Giờ Không gãy ngang!');
      return at('chr_zero_hour');
    }
    if (self.phaseIndex === 3 && ultimateDue(self, 'chr_zero_call', 6)) return at('chr_zero_call');
    let m: EnemyMovePattern = at(pickTactic(session, self, rng, CHR_SCRIPT));
    if (mechNum(self, 'dir') && m.hitBeatsMs.length > 2) m = { ...m, hitBeatsMs: mirrorBeats(m.hitBeatsMs), telegraphVi: m.telegraphVi.replace('chậm dần', 'nhanh dần').replace('càng về sau càng chậm', 'càng về sau càng nhanh') };
    return finishSometimes(session, m, step % 3 === 1);
  },
  onTurnStart(ctx, self) {
    setMech(self, 'stuck', 0);
    const late = livingHero(ctx.session, mechStr(self, 'hand'));
    setMech(self, 'hand', '');
    if (!late || self.staggerTurns > 0 || late.ap <= 0) return;
    ctx.api.addAp(late, -1);
    ctx.api.emit(self, late, 'Trễ giờ: mất 1 AP', 'steal.khepri_hand');
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    if (move.moveId === 'chr_zero_call') {
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'GOM GIỜ!', 'warn.khepri_zero');
    } else if (move.moveId === 'chr_zero_hour') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'GIỜ KHÔNG!', 'boom.khepri_zero');
    } else if (move.moveId === 'chr_zero_break') {
      dropUltimate(self);
      setMech(self, 'stuck', 1);
      ctx.api.emit(self, self, 'KIM GÃY!', 'open.khepri_hand');
      breakBy(ctx, self, 0.2);
    }
  },
  onLanded(_ctx, self, hero, dealt) {
    const k = `w:${hero.unitUid}`;
    setMech(self, k, mechNum(self, k) + dealt);
  },
  onParried(ctx, self, hero, beatIdx) {
    setMech(self, `s:${hero.unitUid}`, true);
    if (guard.firstOnBeat(self, 'p', beatIdx)) jamSand(ctx, self, hero, 1);
  },
  onDodged(ctx, self, hero) {
    setMech(self, `s:${hero.unitUid}`, true);
    if (guard.firstOnBeat(self, 'd', 0)) jamSand(ctx, self, hero, 1);
  },
  onCountered(ctx, self, hero) {
    setMech(self, `s:${hero.unitUid}`, true);
    if (guard.firstOnBeat(self, 'c', 0)) jamSand(ctx, self, hero, 2);
  },
  planHitTaken(_ctx, self, _hero, hit) {
    if (mechNum(self, 'stuck')) hit.mult *= CHR.stuckTaken;
  },
  onHeroCast(ctx, self, hero, summary) {
    if (summary.plan.element === 'Frost' && castHit(summary.targets, self)) jamSand(ctx, self, hero, 2);
    if (hero.unitUid !== mechStr(self, 'hand')) return;
    setMech(self, 'hand', '');
    ctx.api.emit(hero, self, 'Kịp giờ!', 'cut.khepri_hand');
    jamSand(ctx, self, hero, 1);
  },
  onStaggered(ctx, self, by) {
    jamSand(ctx, self, by, 2);
  },
  onPhase(ctx, self, phaseIndex) {
    setMech(self, 'mark', self.hp);
    setMech(self, 'jam', 0);
    setMech(self, 'step', 0);
    setSand(ctx.session, self, phaseIndex === 2 ? 1 : CHR.sand2); // pha 2: lật ngay sau đòn đầu
    ctx.api.emit(self, self, phaseIndex === 2 ? 'Thời gian dội ngược!' : 'GIỜ ĐỨNG!', phaseIndex === 2 ? 'shift.khepri_phase' : 'shift.khepri_still');
    surge(ctx, self);
  },
  onTurnEnd(ctx, self) {
    if (!self.alive) return;
    pointHand(ctx, self);
    if (ultimatePending(self)) return; // đang gom giờ thì cát không chảy
    const sand = mechNum(self, 'sand') - 1;
    if (sand <= 0) return flipGlass(ctx, self);
    setSand(ctx.session, self, sand);
    if (sand === 1) ctx.api.emit(self, self, 'Cát sắp cạn!', 'warn.khepri_sand');
  },
}));

// =============================================================== LEVIATHAN SOVEREIGN · mực nước, lặn, nuốt

const LEV = { waterMax: 5, perWater: 0.09, diveTurns: 2, beachTaken: 1.6, acid: 0.08, bellyDeal: 1.8, bellyNeed: 0.05, bellyTurns: 3, spitSelf: 0.03 };
const ARM = 'leviathan_arm';

const LEV_SCRIPT: Script = {
  tactics: [
    { id: 'lev_tidal_whip', w: 4, tag: 'quick', cd: 1 },
    { id: 'lev_swell', to: 2, w: 4, tag: 'wide', cd: 1 },
    { id: 'lev_bubble_burst', w: 3, tag: 'chase', cd: 3 },
    { id: 'lev_tail_feint', w: 3, tag: 'feint', cd: 3 },
    { id: 'lev_tsunami', from: 2, w: 4, tag: 'wide', cd: 2 },
    { id: 'lev_abyss_quad', from: 3, w: 4, tag: 'heavy', cd: 1 },
    { id: 'lev_maelstrom', from: 3, w: 3, tag: 'wide', cd: 3 },
  ],
  // pha 3 mở bằng chiêu đặc trưng: xoáy hút báo cho đội biết nước đã đổi cách đánh
  opener: { 3: ['lev_maelstrom'] },
  follow(_ctx, self, id, out) {
    if (id === 'lev_bubble_burst') return out.dodge > out.parry ? ['lev_tidal_whip'] : undefined;
    if (id === 'lev_swell' && out.parry >= 2 && !out.hit) return ['lev_tail_feint'];
    if (id === 'lev_tail_feint' && out.hit > 0) return [self.phaseIndex > 2 ? 'lev_abyss_quad' : 'lev_swell'];
    return undefined;
  },
};

function setWater(ctx: HookCtx, self: CombatantRuntime, n: number, by: CombatantRuntime = self): void {
  const before = mechNum(self, 'water');
  const now = Math.max(0, Math.min(LEV.waterMax, n));
  if (now === before) return;
  setMech(self, 'water', now);
  setArena(ctx.session, 'water', now);
  ctx.api.emit(by, self, now > before ? 'Nước dâng' : 'Nước rút', now > before ? 'shift.leviathan_rise' : 'cut.leviathan_ebb');
}

function surface(ctx: HookCtx, self: CombatantRuntime): void {
  self.untargetable = false;
  setMech(self, 'dive', 0);
  for (const a of broodOf(ctx.session, self, ARM)) vanish(a);
}

function spitOut(ctx: HookCtx, self: CombatantRuntime, forced: boolean): void {
  const hero = byUid(ctx.session, mechStr(self, 'belly'));
  setMech(self, 'belly', '');
  setMech(self, 'bellyDmg', 0);
  setMech(self, 'bellyAge', 0);
  setMech(self, 'bellyWait', 2);
  if (!hero) return;
  if (forced) {
    ctx.api.emit(hero, self, 'KHẠC RA!', 'open.leviathan_spit');
    ctx.api.damage(self, self.maxHp * LEV.spitSelf, hero, 'Vỡ bụng');
    breakBy(ctx, self, 0.25, hero);
  } else {
    ctx.api.emit(self, hero, 'Bị nhả ra', 'note.leviathan_release');
  }
}

const leviathan: EncounterMechanic = withFury({ start: 15, nameVi: 'Thủy Triều Chết', color: '#38bdf8' }, withScript(LEV_SCRIPT, {
  id: 'leviathan_sovereign',
  nameVi: 'Mực Nước',
  descVi: 'Mỗi lượt nước dâng một nấc, đòn mạnh hơn, đầy thì cả đội mất AP. Pha 2: lặn xuống, để lại Xúc Tu. Pha 3: nuốt một người, gọi Đại Hồng Thủy.',
  counterVi: 'Chiêu Mộc, đỡ sóng và Phá Thế làm nước rút. Diệt hết Xúc Tu để kéo Trùm lên cạn. Người bị nuốt đánh từ trong bụng rất đau, đủ sức thì Trùm khạc ra. Nước càng thấp, Đại Hồng Thủy càng ngắn.',
  hud(session, self) {
    const w = mechNum(self, 'water');
    const list = [bar('Mực nước', w, LEV.waterMax, C.sea, 'Chiêu Mộc, đỡ sóng, Phá Thế làm nước rút.', { danger: w >= LEV.waterMax - 1 })];
    if (mechNum(self, 'dive')) list.push(note('Đang lặn', `${broodOf(session, self, ARM).length} Xúc Tu còn sống`, C.gray, 'Diệt hết Xúc Tu để kéo nó lên.', { danger: true }));
    if (ultimatePending(self)) list.push(note('Đại Hồng Thủy', `lượt sau, ${delugeBeats(w)} bức tường nước`, C.red, 'Rút nước để sóng ngắn lại!', { danger: w > 1 }));
    if (mechNum(self, 'beached')) list.push(tag('Mắc cạn', 'chịu đau hơn', C.gold, 'Dồn sát thương!', { ready: true }));
    const hero = livingHero(session, mechStr(self, 'belly'));
    if (hero) list.push(bar(`${hero.nameVi} trong bụng`, mechNum(self, 'bellyDmg'), Math.round(self.maxHp * LEV.bellyNeed), C.pink, 'Cho người bị nuốt ra đòn để Trùm khạc ra.', { danger: true }));
    return list;
  },
  onBattleStart(ctx, self) {
    setMech(self, 'water', 1);
    setMech(self, 'step', 0);
    setMech(self, 'belly', '');
    setArena(ctx.session, 'water', 1);
  },
  planMove(session, self, rng) {
    const m = (id: string) => bossMoveById('leviathan_sovereign', id);
    const step = mechNum(self, 'step');
    if (mechNum(self, 'dive') > 1) return m('lev_undertow');
    if (mechNum(self, 'dive') === 1) return withFinisher(m('lev_breach'), true, 1.8);
    if (ultimatePending(self)) {
      const beats = delugeBeats(mechNum(self, 'water'));
      return trimBeats(m('lev_deluge'), beats, `CHIÊU CUỐI, cả đội: ${beats} bức tường nước.`);
    }
    if (self.phaseIndex === 2 && step % 5 === 0 && !furyOf(self)) return m('lev_dive');
    const belly = self.phaseIndex === 3 ? livingHero(session, mechStr(self, 'belly')) : undefined;
    if (self.phaseIndex === 3) {
      if (!belly && mechNum(self, 'bellyWait') <= 0 && livingParty(session).length > 1) return m('lev_swallow');
      if (!belly && ultimateDue(self, 'lev_deluge_call', 6)) return m('lev_deluge_call');
    }
    const a = m(pickTactic(session, self, rng, LEV_SCRIPT));
    const out = finishSometimes(session, a, self.phaseIndex === 1 && step % 3 === 1);
    return belly && livingParty(session).length > 1 ? { ...out, skipUid: belly.unitUid } : out;
  },
  onTurnStart(ctx, self) {
    setMech(self, 'beached', 0);
    if (self.staggerTurns === 0) setWater(ctx, self, mechNum(self, 'water') + 1);
    if (mechNum(self, 'water') >= LEV.waterMax) {
      for (const h of ctx.api.party()) if (h.ap > 0) {
        ctx.api.addAp(h, -1);
        ctx.api.emit(self, h, 'Ngập nước: mất 1 AP', 'steal.leviathan_flood');
      }
      setWater(ctx, self, 3);
    }
    if (mechNum(self, 'bellyWait') > 0) setMech(self, 'bellyWait', mechNum(self, 'bellyWait') - 1);
    const hero = livingHero(ctx.session, mechStr(self, 'belly'));
    if (!mechStr(self, 'belly')) return;
    if (!hero || livingParty(ctx.session).length < 2) return spitOut(ctx, self, false);
    const age = mechNum(self, 'bellyAge') + 1;
    setMech(self, 'bellyAge', age);
    ctx.api.emit(self, hero, 'Dịch bụng', 'hurt.leviathan_acid');
    softDamage(ctx, hero, hero.maxHp * LEV.acid, self, 'Dịch bụng');
    if (age >= LEV.bellyTurns) spitOut(ctx, self, false);
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    const id = baseMoveId(move.moveId);
    if (id === 'lev_dive') {
      let n = 0;
      for (const name of ['Xúc Tu Trái', 'Xúc Tu Phải']) {
        const arm = ctx.api.summon(broodTemplate(ctx.session, 'lantern_jelly', ARM, name, { hp: 0.5, atk: 0.8 }), self);
        if (arm) { n++; ctx.api.emit(self, arm, name, 'call.leviathan_arm'); }
      }
      if (n) {
        self.untargetable = true;
        setMech(self, 'dive', LEV.diveTurns + 1);
        ctx.api.emit(self, self, 'LẶN!', 'hide.leviathan_dive');
      }
    } else if (id === 'lev_breach') {
      surface(ctx, self);
      ctx.api.emit(self, self, 'TRỒI LÊN!', 'show.leviathan_breach');
    } else if (id === 'lev_deluge_call') {
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'GỌI HỒNG THỦY!', 'warn.leviathan_deluge');
    } else if (id === 'lev_deluge') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'ĐẠI HỒNG THỦY!', 'boom.leviathan_deluge');
    }
    if (mechNum(self, 'dive') > 1 && id !== 'lev_breach') setMech(self, 'dive', mechNum(self, 'dive') - 1);
  },
  planOutgoing(_ctx, self, _hero, plan) {
    plan.mult *= 1 + LEV.perWater * mechNum(self, 'water');
  },
  onLanded(_ctx, self, hero) {
    guard.add(self, 'h', hero);
  },
  onParried(ctx, self, hero, _beatIdx, move) {
    guard.add(self, 'p', hero);
    if (move.targetScope === 'all' && guard.of(self, 'p', hero) >= 2 && guard.firstOnBeat(self, 'p', 0)) setWater(ctx, self, mechNum(self, 'water') - 1, hero);
  },
  onDodged(_ctx, self, hero) {
    guard.add(self, 'd', hero);
  },
  onCountered(ctx, self, hero) {
    if (guard.firstOnBeat(self, 'c', 0)) setWater(ctx, self, mechNum(self, 'water') - 1, hero);
  },
  planHitTaken(_ctx, self, hero, hit) {
    if (self.untargetable) hit.mult *= 0.15;
    if (mechNum(self, 'beached')) hit.mult *= LEV.beachTaken;
    if (hero.unitUid === mechStr(self, 'belly')) hit.mult *= LEV.bellyDeal;
  },
  onHitTaken(ctx, self, hero, result) {
    if (hero.unitUid !== mechStr(self, 'belly') || !self.alive) return;
    const sum = mechNum(self, 'bellyDmg') + result.dealt;
    setMech(self, 'bellyDmg', sum);
    if (sum >= self.maxHp * LEV.bellyNeed) spitOut(ctx, self, true);
  },
  onHeroCast(ctx, self, hero, summary) {
    if (summary.plan.element === 'Verdant' && summary.targets.length) setWater(ctx, self, mechNum(self, 'water') - 1, hero);
  },
  onStaggered(ctx, self, by) {
    setWater(ctx, self, 0, by);
    if (mechNum(self, 'dive')) surface(ctx, self);
    if (mechStr(self, 'belly')) spitOut(ctx, self, true);
    if (ultimatePending(self)) {
      dropUltimate(self);
      ctx.api.emit(by, self, 'Nước rút sạch!', 'cut.leviathan_deluge');
    }
  },
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== ARM || !wasSlain(fallen) || !mechNum(self, 'dive')) return;
    if (broodOf(ctx.session, self, ARM).length) return;
    surface(ctx, self);
    setMech(self, 'beached', 1);
    ctx.api.emit(self, self, 'MẮC CẠN!', 'open.leviathan_beached');
    ctx.api.shiftTurn(self, 0.4);
    breakBy(ctx, self, 0.35);
  },
  onPhase(ctx, self, phaseIndex) {
    if (mechNum(self, 'dive')) surface(ctx, self);
    setMech(self, 'step', 0);
    setMech(self, 'bellyWait', 0);
    ctx.api.emit(self, self, phaseIndex === 2 ? 'Nó sắp lặn!' : 'Cơn đói thức dậy!', 'shift.leviathan_phase');
    surge(ctx, self);
  },
  onTurnEnd(ctx, self) {
    const bite = ctx.session.enemyIntent?.move;
    if (!self.alive || bite?.moveId !== 'lev_swallow') return;
    const victim = ctx.api.party().find((h) => guard.of(self, 'h', h) > 0);
    if (!victim || ctx.api.party().length < 2) {
      setMech(self, 'bellyWait', 2);
      ctx.api.emit(self, self, 'Táp hụt!', 'cut.leviathan_bite');
      return;
    }
    setMech(self, 'belly', victim.unitUid);
    setMech(self, 'bellyAge', 0);
    setMech(self, 'bellyDmg', 0);
    ctx.api.emit(self, victim, 'BỊ NUỐT!', 'mark.leviathan_swallow');
  },
}));

/** Số bức tường nước của Đại Hồng Thủy theo mực nước. */
function delugeBeats(water: number): number {
  return water <= 1 ? 2 : water <= 3 ? 4 : 6;
}

const leviathanArm: EncounterMechanic = {
  id: ARM,
  nameVi: 'Xúc Tu',
  descVi: 'Canh cho Leviathan lặn.',
  counterVi: 'Diệt cả hai để kéo Leviathan lên cạn.',
  hud: () => [note('Xúc Tu', 'giữ Trùm dưới nước', C.sea, 'Diệt cả hai Xúc Tu.')],
  planMove: () => strike('arm_lash', 'Quất Nước', 'Hai nhịp dính nhau.', [520, 740], 0.8, { aim: 'lowest_hp', anim: 'lunge' }),
};

export const LORD_MECHANICS_A: readonly EncounterMechanic[] = [
  sylvanWarden, sylvanSprout, borealChevalier, borealSteed, chronosKhepri, leviathan, leviathanArm,
];
