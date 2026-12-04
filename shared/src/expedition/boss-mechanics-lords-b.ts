/**
 * Luật riêng của ba Đại Trùm cuối: Vulcan Titan, Nocturne Weaver, Seraphina, cùng các quái do chúng gọi ra.
 * Đòn đánh (nhịp, lực) nằm ở `bosses.ts`.
 */

import { setArena, type EncounterMechanic, type HookCtx, type MechHud } from './combat-hooks';
import {
  C, ELEMENT_VI, bar, baseMoveId, bossMoveById, breakBy, broodOf, broodTemplate, byUid, castAffinity, castHit, foeHeal, furyOf, guard,
  livingHero, livingParty, mechNum, mechStr, note, pips, setMech, softDamage, stance, strike, surge, tag, vanish, wasSlain,
  withFinisher, withFury,
} from './boss-mechanics-kit';
import {
  dropUltimate, finishSometimes, gatherUltimate, pickTactic, trimBeats, ultimateDue, ultimatePending, withScript, type Script,
} from './boss-mechanics-director';
import type { BattleSessionState, CombatantRuntime, ElementType, EnemyMovePattern } from './types';

// =============================================================== VULCAN TITAN · nhiệt lò, phá bộ phận

const VUL = {
  partHp: 5, heatStart: 20, heatTurn: 12, heatTurnVent: 5, heatPyre: 6, heatTide: -14, heatParry: -4, hot: 60, cold: 30,
  hotTaken: 1.3, coldTaken: 0.75, coolTaken: 1.5, coolTurns: 2, radiate: 0.14, partBreak: 0.28,
};
const PARTS = ['arm', 'vent', 'plate'] as const;
type Part = (typeof PARTS)[number];
const PART_VI: Record<Part, string> = { arm: 'Tay Búa', vent: 'Ống Xả', plate: 'Giáp Ngực' };

const VUL_SCRIPT: Script = {
  tactics: [
    { id: 'vul_hammer', w: 5, tag: 'heavy', cd: 1 },
    { id: 'vul_eruption', to: 1, w: 3, tag: 'wide', cd: 2 },
    { id: 'vul_slag_rain', w: 3, tag: 'wide', cd: 3 },
    { id: 'vul_anvil_feint', w: 3, tag: 'feint', cd: 3 },
    { id: 'vul_furnace_blast', from: 2, w: 4, tag: 'wide', cd: 2 },
    { id: 'vul_chain_drag', from: 2, w: 3, tag: 'chase', cd: 3 },
    { id: 'vul_molten_wave', from: 2, w: 3, tag: 'wide', cd: 3 },
    { id: 'vul_meteor_hunt', from: 2, w: 3, tag: 'chase', cd: 3 },
  ],
  opener: { 2: ['vul_furnace_blast'] },
  // kéo xích trúng thì bổ búa; búa bị đỡ hết thì đổi sang búa hờ
  follow(_ctx, _self, id, out) {
    if (id === 'vul_chain_drag' && out.hit > 0) return ['vul_hammer'];
    if (id === 'vul_hammer' && out.parry >= 2 && !out.hit) return ['vul_anvil_feint'];
    if (id === 'vul_slag_rain' && out.dodge > out.parry + out.hit) return ['vul_hammer'];
    return undefined;
  },
};

function partHp(self: CombatantRuntime, p: Part): number {
  return mechNum(self, `part_${p}`, VUL.partHp);
}
function brokenParts(self: CombatantRuntime): number {
  return PARTS.filter((p) => partHp(self, p) <= 0).length;
}
function setHeat(ctx: HookCtx, self: CombatantRuntime, n: number): void {
  const h = Math.max(0, Math.min(100, Math.round(n)));
  setMech(self, 'heat', h);
  setArena(ctx.session, 'heat', h);
}
function exposePart(ctx: HookCtx, self: CombatantRuntime, want: Part): void {
  const p = partHp(self, want) > 0 ? want : PARTS.find((x) => partHp(self, x) > 0);
  if (!p) return setMech(self, 'exposed', '');
  if (mechStr(self, 'exposed') === p) return;
  setMech(self, 'exposed', p);
  ctx.api.emit(self, self, `Lộ ${PART_VI[p]}`, 'note.vulcan_expose');
}
function chipPart(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, n: number): void {
  const p = mechStr(self, 'exposed') as Part | '';
  if (!p || partHp(self, p) <= 0) return;
  const left = Math.max(0, partHp(self, p) - n);
  setMech(self, `part_${p}`, left);
  if (left > 0) return ctx.api.emit(by, self, `${PART_VI[p]} nứt: ${left}`, 'crack.vulcan_part');
  ctx.api.emit(by, self, `VỠ ${PART_VI[p].toUpperCase()}!`, 'open.vulcan_part');
  if (p === 'plate') self.breakShieldActive = false;
  breakBy(ctx, self, VUL.partBreak, by);
  if (ultimatePending(self)) {
    setMech(self, 'ultCut', 1);
    ctx.api.emit(by, self, 'Búa hụt lửa!', 'cut.vulcan_forge');
  }
  const next = PARTS.find((x) => partHp(self, x) > 0);
  setMech(self, 'exposed', next ?? '');
}

const vulcan: EncounterMechanic = withFury({ start: 15, nameVi: 'Lò Cháy Rụi', color: '#f87171' }, withScript(VUL_SCRIPT, {
  id: 'vulcan_titan',
  nameVi: 'Nhiệt Lò và Bộ Phận',
  descVi: 'Lò nóng dần, nóng thì đánh đau. Đầy 100 thì nổ lò rồi nguội. Mỗi đòn làm lộ một bộ phận. Pha 2: lò nóng thì tim lộ, lò nguội thì đóng kín. Pha 3: hơi nóng đốt cả đội, Trùm rèn mặt trời.',
  counterVi: 'Đánh liên tục vào bộ phận đang lộ. Vỡ Tay Búa: búa yếu đi. Vỡ Ống Xả: lò nóng chậm. Vỡ Giáp Ngực: mất giáp. Chiêu Thủy và đỡ đòn để hạ nhiệt. Đang Đốt Lò Trời: phá một bộ phận thì búa hụt lửa.',
  hud(_session, self) {
    const heat = mechNum(self, 'heat');
    const exp = mechStr(self, 'exposed') as Part | '';
    const list: MechHud[] = [
      bar('Nhiệt lò', heat, 100, C.fire, self.phaseIndex === 2 ? 'Trên 60: tim lộ, đánh đau hơn. Dưới 30: lò đóng kín.' : 'Đầy 100 thì nổ lò. Chiêu Thủy và đỡ đòn để hạ nhiệt.',
        { danger: heat >= 85, ready: self.phaseIndex === 2 && heat >= VUL.hot && heat < 85 }),
      { nameVi: 'Bộ phận', kind: 'sequence', items: PARTS.map((p) => `${PART_VI[p]} ${partHp(self, p) > 0 ? partHp(self, p) : 'vỡ'}`), label: exp ? `Đang lộ: ${PART_VI[exp]}` : 'Vỡ hết', color: C.sand, hintVi: 'Mỗi chiêu trúng làm nứt bộ phận đang lộ. Hệ khắc nứt nhanh gấp đôi.' },
    ];
    if (mechNum(self, 'cool')) list.push(tag('Lò nguội', 'chịu đau hơn', C.gold, 'Dồn sát thương!', { ready: true }));
    if (ultimatePending(self)) list.push(note('Rèn Mặt Trời', mechNum(self, 'ultCut') ? 'lượt sau, búa đã hụt' : 'lượt sau', C.red, 'Phá một bộ phận hoặc hạ nhiệt dưới 30.', { danger: !sunCold(self), ready: sunCold(self) }));
    if (mechNum(self, 'raised')) list.push(note('Nâng búa', heat <= VUL.cold ? 'búa nguội, yếu' : 'lượt sau đập', C.red, 'Hạ nhiệt xuống dưới 30 để búa nguội.', { danger: heat > VUL.cold }));
    return list;
  },
  onBattleStart(ctx, self) {
    for (const p of PARTS) setMech(self, `part_${p}`, VUL.partHp);
    setMech(self, 'exposed', 'arm');
    setMech(self, 'step', 0);
    setHeat(ctx, self, VUL.heatStart);
  },
  planMove(session, self, rng) {
    const m = (id: string) => bossMoveById('vulcan_titan', id);
    const step = mechNum(self, 'step');
    const heat = mechNum(self, 'heat');
    const weak = (x: EnemyMovePattern): EnemyMovePattern =>
      partHp(self, 'arm') > 0 ? x : { ...x, hitBeatsMs: x.hitBeatsMs.slice(0, Math.max(1, x.hitBeatsMs.length - 1)), powerMult: +(x.powerMult * 0.72).toFixed(2), telegraphVi: `${x.telegraphVi} Tay búa đã vỡ!` };
    if (ultimatePending(self)) return sunCold(self) ? trimBeats(m('vul_sun_forge'), 2, 'CHIÊU CUỐI hụt lửa, cả đội: chỉ còn hai nhát búa.') : m('vul_sun_forge');
    if (mechNum(self, 'raised')) {
      const x = weak(m('vul_cataclysm'));
      return withFinisher(heat <= VUL.cold ? { ...x, powerMult: +(x.powerMult * 0.6).toFixed(2), telegraphVi: 'Búa nguội: ba búa yếu.' } : x, true, 1.9);
    }
    if (heat >= 100) return m('vul_overheat');
    if (self.phaseIndex === 3 && ultimateDue(self, 'vul_forge_call', 7, 2)) return m('vul_forge_call');
    if (self.phaseIndex === 3 && step % 3 === 1) return m('vul_raise');
    const id = step === 0 && self.phaseIndex === 1 ? 'vul_hammer' : pickTactic(session, self, rng, VUL_SCRIPT);
    const x = id === 'vul_hammer' ? weak(m(id)) : m(id);
    const y = partHp(self, 'vent') <= 0 && id !== 'vul_hammer' ? { ...x, applies: [] } : x;
    return finishSometimes(session, y, step % 3 === 1);
  },
  onTurnStart(ctx, self) {
    if (mechNum(self, 'cool')) setMech(self, 'cool', mechNum(self, 'cool') - 1);
    if (self.staggerTurns > 0) return setHeat(ctx, self, mechNum(self, 'heat') - 20);
    setHeat(ctx, self, mechNum(self, 'heat') + (partHp(self, 'vent') > 0 ? VUL.heatTurn : VUL.heatTurnVent));
    if (self.phaseIndex < 3) return;
    const ratio = VUL.radiate * (mechNum(self, 'heat') / 100) * (1 - brokenParts(self) / 3);
    if (ratio <= 0.005) return;
    for (const h of ctx.api.party()) {
      ctx.api.emit(self, h, 'Hơi nóng', 'hurt.vulcan_radiate');
      softDamage(ctx, h, h.maxHp * ratio, self, 'Hơi nóng');
    }
  },
  onMove(ctx, self, move) {
    const id = baseMoveId(move.moveId);
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    setMech(self, 'raised', 0);
    if (id === 'vul_raise') {
      setMech(self, 'raised', 1);
      ctx.api.emit(self, self, 'NÂNG BÚA!', 'warn.vulcan_raise');
    } else if (id === 'vul_overheat') ctx.api.emit(self, self, 'NỔ LÒ!', 'boom.vulcan_overheat');
    else if (id === 'vul_forge_call') {
      setMech(self, 'ultCut', 0);
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'ĐỐT LÒ TRỜI!', 'warn.vulcan_forge');
    } else if (id === 'vul_sun_forge') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'RÈN MẶT TRỜI!', 'boom.vulcan_sun');
    }
  },
  planOutgoing(_ctx, self, _hero, plan) {
    plan.mult *= 1 + mechNum(self, 'heat') / 250;
  },
  onParried(ctx, self, hero, beatIdx, move) {
    guard.add(self, 'p', hero);
    if (guard.firstOnBeat(self, 'p', beatIdx)) setHeat(ctx, self, mechNum(self, 'heat') + VUL.heatParry);
    if (guard.fullParry(self, hero, move)) exposePart(ctx, self, 'plate');
  },
  onCountered(ctx, self, hero, move) {
    guard.add(self, 'c', hero);
    if (guard.fullParry(self, hero, move)) exposePart(ctx, self, 'plate');
  },
  planHitTaken(_ctx, self, _hero, hit) {
    if (partHp(self, 'plate') <= 0) hit.mult *= 1.12;
    if (mechNum(self, 'cool')) {
      hit.mult *= VUL.coolTaken;
      hit.brkMult *= 1.4;
    } else if (self.phaseIndex === 2) hit.mult *= mechNum(self, 'heat') >= VUL.hot ? VUL.hotTaken : mechNum(self, 'heat') < VUL.cold ? VUL.coldTaken : 1;
  },
  onHeroCast(ctx, self, hero, summary) {
    if (!castHit(summary.targets, self)) return;
    const el = summary.plan.element;
    if (el === 'Pyre') setHeat(ctx, self, mechNum(self, 'heat') + VUL.heatPyre);
    else if (el === 'Tide') setHeat(ctx, self, mechNum(self, 'heat') + VUL.heatTide);
    chipPart(ctx, self, hero, 1 + (castAffinity(el, self) === 'weak' ? 1 : 0) + (summary.broke ? 1 : 0));
  },
  onStaggered(ctx, self, by) {
    setMech(self, 'raised', 0);
    if (ultimatePending(self)) {
      dropUltimate(self);
      ctx.api.emit(by, self, 'Lò trời tắt!', 'cut.vulcan_forge');
    }
    chipPart(ctx, self, by, 2);
  },
  onPhase(ctx, self, phaseIndex) {
    setMech(self, 'step', 0);
    setMech(self, 'raised', 0);
    if (partHp(self, 'plate') <= 0) self.breakShieldActive = false;
    setHeat(ctx, self, Math.max(mechNum(self, 'heat'), phaseIndex === 2 ? 45 : 55));
    ctx.api.emit(self, self, phaseIndex === 2 ? 'Cửa lò mở!' : 'Tim lò cháy đỏ!', 'shift.vulcan_phase');
    surge(ctx, self);
  },
  onTurnEnd(ctx, self) {
    const id = baseMoveId(ctx.session.enemyIntent?.move.moveId ?? '');
    if (id === 'vul_overheat') {
      setHeat(ctx, self, 25);
      setMech(self, 'cool', VUL.coolTurns);
      ctx.api.emit(self, self, 'LÒ NGUỘI!', 'open.vulcan_cool');
    }
    const stayPlate = mechStr(self, 'exposed') === 'plate' && guard.total(self, 'p') + guard.total(self, 'c') > 0;
    if (!stayPlate) exposePart(ctx, self, ARM_MOVES.has(id) ? 'arm' : 'vent');
  },
}));

const ARM_MOVES: ReadonlySet<string> = new Set(['vul_hammer', 'vul_cataclysm', 'vul_anvil_feint', 'vul_chain_drag', 'vul_sun_forge']);

/** Chiêu cuối đã bị làm hụt: vỡ thêm bộ phận trong lúc gồng, hoặc lò nguội. */
function sunCold(self: CombatantRuntime): boolean {
  return mechNum(self, 'ultCut') > 0 || mechNum(self, 'heat') <= VUL.cold;
}

// =============================================================== NOCTURNE WEAVER · tơ nối, bóng giả, tơ máu

const NOC = { share: 0.5, feintFirst: 0.6, feintLast: 1.25, coverTaken: 0.35, openTaken: 1.6, splitEvery: 5, shadeHp: 0.55, bloodHeal: 0.5, bloodDeal: 1.35, snap: 0.06 };
const SHADE = 'weaver_shade';

const NOC_SCRIPT: Script = {
  tactics: [
    { id: 'noc_crescent', w: 4, tag: 'quick', cd: 1 },
    { id: 'noc_moon_rain', to: 2, w: 3, tag: 'wide', cd: 2 },
    { id: 'noc_needle_fan', w: 3, tag: 'wide', cd: 3 },
    { id: 'noc_silk_snare', w: 3, tag: 'chase', cd: 3 },
    { id: 'noc_delayed_feint', from: 2, w: 4, tag: 'feint', cd: 2 },
    { id: 'noc_moth_dance', from: 2, w: 3, tag: 'wide', cd: 3 },
    { id: 'noc_eclipse_storm', from: 3, w: 4, tag: 'heavy', cd: 2 },
    { id: 'noc_mirror_court', from: 2, w: 3, tag: 'feint', cd: 3 },
  ],
  opener: { 2: ['noc_delayed_feint'] },
  follow(_ctx, self, id, out) {
    if (id === 'noc_silk_snare' && out.hit > 0) return ['noc_crescent'];
    if (id === 'noc_crescent' && out.parry >= 2 && !out.hit && self.phaseIndex > 1) return ['noc_delayed_feint'];
    if (id === 'noc_needle_fan' && out.dodge > out.parry + out.hit) return ['noc_silk_snare'];
    return undefined;
  },
};

/** Đang Tắt Trăng: một vệt trăng sáng lại, Đêm Cuối ngắn đi hai nhịp. */
function relight(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime): void {
  if (!ultimatePending(self) || mechNum(self, 'lit') >= 2) return;
  setMech(self, 'lit', mechNum(self, 'lit') + 1);
  ctx.api.emit(by, self, 'Trăng sáng lại!', 'cut.nocturne_moon');
}

function cutThread(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, label: string): void {
  if (!mechStr(self, 'linkA')) return;
  setMech(self, 'linkA', '');
  setMech(self, 'linkB', '');
  ctx.api.emit(by, self, label, 'cut.nocturne_thread');
  breakBy(ctx, self, 0.1, by);
}

function linkedPartner(session: BattleSessionState, self: CombatantRuntime, hero: CombatantRuntime): CombatantRuntime | undefined {
  const a = mechStr(self, 'linkA');
  const b = mechStr(self, 'linkB');
  if (hero.unitUid === a) return livingHero(session, b);
  if (hero.unitUid === b) return livingHero(session, a);
  return undefined;
}

function splitShades(ctx: HookCtx, self: CombatantRuntime): void {
  const uids: string[] = [];
  for (const name of ['Bóng Trái', 'Bóng Phải']) {
    const s = ctx.api.summon(broodTemplate(ctx.session, 'hollow_wraith', SHADE, name, { hp: NOC.shadeHp, atk: 0.55, element: 'Astral', weakness: 'Solar' }), self);
    if (!s) continue;
    s.spriteRef = self.spriteRef;
    uids.push(s.unitUid);
    ctx.api.emit(self, s, name, 'call.nocturne_shade');
  }
  if (!uids.length) return;
  const n = mechNum(self, 'splits') + 1;
  setMech(self, 'splits', n);
  setMech(self, 'holder', uids[((ctx.session.battleSeed >>> 4) + n * 3) % uids.length]);
  setMech(self, 'reveal', 0);
  setMech(self, 'sinceSplit', 0);
}

function shadeRevealed(session: BattleSessionState, self: CombatantRuntime): CombatantRuntime | undefined {
  const h = byUid(session, mechStr(self, 'holder'));
  return h?.alive ? h : undefined;
}

function snapBlood(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime): void {
  setMech(self, 'blood', '');
  setMech(self, 'bloodWait', 2);
  ctx.api.emit(hero, self, 'GIẬT NGƯỢC TƠ!', 'open.nocturne_blood');
  ctx.api.damage(self, self.maxHp * NOC.snap, hero, 'Giật tơ');
  breakBy(ctx, self, 0.2, hero);
  relight(ctx, self, hero);
}

const nocturne: EncounterMechanic = withFury({ start: 15, nameVi: 'Đêm Không Sáng', color: '#a855f7' }, withScript(NOC_SCRIPT, {
  id: 'nocturne_weaver',
  nameVi: 'Tơ Nối và Bóng Giả',
  descVi: 'Nối tơ hai Anh Hùng: một người đau thì người kia đau lây. Pha 2: hai bóng giả, một bóng cầm tơ che cho Trùm. Pha 3: tơ máu nối Trùm với một người, Trùm đánh người đó thì hồi máu.',
  counterVi: 'Người bị nối né trọn một đòn, hoặc dùng chiêu Quang, là đứt tơ. Đỡ hoặc né được nhịp cuối thì lộ bóng cầm tơ: hạ đúng bóng đó. Pha 3: người bị buộc đỡ trọn một đòn để giật ngược. Đang Tắt Trăng: chiêu Quang làm trăng sáng lại.',
  hud(session, self) {
    const list: MechHud[] = [];
    const a = livingHero(session, mechStr(self, 'linkA'));
    const b = livingHero(session, mechStr(self, 'linkB'));
    if (a && b) list.push({ nameVi: 'Tơ nối', kind: 'sequence', items: [a.nameVi, b.nameVi], label: 'chia đau', color: C.night, hintVi: 'Một trong hai né trọn đòn, hoặc dùng chiêu Quang, để cắt tơ.', danger: true });
    const holder = shadeRevealed(session, self);
    if (holder) list.push(note('Bóng cầm tơ', mechNum(self, 'reveal') ? holder.nameVi : 'chưa rõ', C.aurora, mechNum(self, 'reveal') ? 'Hạ đúng bóng này!' : 'Đỡ hoặc né nhịp cuối của Trùm để lộ bóng thật.', { ready: mechNum(self, 'reveal') > 0 }));
    const blood = livingHero(session, mechStr(self, 'blood'));
    if (blood) list.push(note('Tơ máu', blood.nameVi, C.red, 'Người này đánh Trùm rất đau. Đỡ trọn một đòn để giật ngược tơ.', { danger: true }));
    if (ultimatePending(self)) list.push(pips('Vệt trăng', mechNum(self, 'lit'), 2, C.gold, 'Đêm Cuối ở lượt sau. Chiêu Quang, giật tơ máu hoặc chiêu phá thế để trăng sáng lại.', { danger: mechNum(self, 'lit') === 0, ready: mechNum(self, 'lit') >= 2 }));
    if (mechNum(self, 'open')) list.push(tag('Lộ mặt', 'chịu đau hơn', C.gold, 'Dồn sát thương!', { ready: true }));
    return list;
  },
  onBattleStart(ctx, self) {
    setMech(self, 'step', 0);
    setMech(self, 'pair', 0);
    setArena(ctx.session, 'moon', 1);
  },
  planMove(session, self, rng) {
    const m = (id: string) => bossMoveById('nocturne_weaver', id);
    const step = mechNum(self, 'step');
    const linked = livingHero(session, mechStr(self, 'linkA')) && livingHero(session, mechStr(self, 'linkB'));
    const party = livingParty(session);
    if (ultimatePending(self)) {
      const beats = 5 - 2 * mechNum(self, 'lit');
      return trimBeats(m('noc_last_night'), beats, `CHIÊU CUỐI, cả đội: nhử, rồi ${beats - 1} nhịp. Chỉ vệt trăng là an toàn.`);
    }
    if (self.phaseIndex >= 2 && self.phaseIndex < 3 && !furyOf(self) && !broodOf(session, self, SHADE).length && mechNum(self, 'sinceSplit') >= NOC.splitEvery) return m('noc_split');
    if (self.phaseIndex === 3 && !livingHero(session, mechStr(self, 'blood')) && mechNum(self, 'bloodWait') <= 0 && step % 3 === 0) return m('noc_blood_tie');
    if (self.phaseIndex === 3 && ultimateDue(self, 'noc_last_call', 7)) return m('noc_last_call');
    if (!linked && party.length > 1 && step % 3 === 0) return m('noc_weave');
    const x = m(pickTactic(session, self, rng, NOC_SCRIPT));
    const blood = self.phaseIndex === 3 ? livingHero(session, mechStr(self, 'blood')) : undefined;
    const y = blood && x.targetScope === 'single' ? { ...x, aimUid: blood.unitUid } : x;
    return finishSometimes(session, y, step % 3 === 2);
  },
  onTurnStart(_ctx, self) {
    setMech(self, 'open', 0);
    setMech(self, 'sinceSplit', mechNum(self, 'sinceSplit') + 1);
    if (mechNum(self, 'bloodWait') > 0) setMech(self, 'bloodWait', mechNum(self, 'bloodWait') - 1);
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    const party = ctx.api.party();
    if (move.moveId === 'noc_weave' && party.length > 1) {
      const n = mechNum(self, 'pair');
      const a = party[n % party.length];
      const b = party[(n + 1) % party.length];
      setMech(self, 'pair', n + 1);
      setMech(self, 'linkA', a.unitUid);
      setMech(self, 'linkB', b.unitUid);
      ctx.api.emit(self, a, 'Bị nối tơ', 'mark.nocturne_thread');
      ctx.api.emit(self, b, 'Bị nối tơ', 'mark.nocturne_thread');
    } else if (move.moveId === 'noc_split') splitShades(ctx, self);
    else if (move.moveId === 'noc_blood_tie') {
      const hero = [...party].sort((x, y) => y.hp - x.hp || x.unitUid.localeCompare(y.unitUid))[0];
      if (!hero) return;
      setMech(self, 'blood', hero.unitUid);
      ctx.api.emit(self, hero, 'TƠ MÁU!', 'mark.nocturne_blood');
    } else if (move.moveId === 'noc_last_call') {
      setMech(self, 'lit', 0);
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'TẮT TRĂNG!', 'warn.nocturne_dark');
    } else if (move.moveId === 'noc_last_night') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'ĐÊM CUỐI!', 'boom.nocturne_night');
    }
  },
  planOutgoing(_ctx, _self, _hero, plan) {
    if (!plan.move.isDelayedFeint) return;
    const lastPlain = (plan.move.specialFrom ?? plan.move.hitBeatsMs.length) - 1;
    if (plan.beatIdx === 0) plan.mult *= NOC.feintFirst;
    else if (plan.beatIdx === lastPlain) plan.mult *= NOC.feintLast;
  },
  onLanded(ctx, self, hero, dealt) {
    guard.add(self, 'h', hero);
    const mate = linkedPartner(ctx.session, self, hero);
    if (mate && dealt > 0) {
      ctx.api.emit(hero, mate, 'Đau lây', 'hurt.nocturne_share');
      ctx.api.damage(mate, dealt * NOC.share, self, 'Tơ nối');
    }
    if (hero.unitUid === mechStr(self, 'blood') && dealt > 0) {
      ctx.api.emit(hero, self, 'Hút máu', 'drain.nocturne_blood');
      foeHeal(ctx, self, (dealt * NOC.bloodHeal) / self.maxHp, self);
    }
  },
  onParried(ctx, self, hero, beatIdx, move) {
    guard.add(self, 'p', hero);
    const mate = linkedPartner(ctx.session, self, hero);
    if (mate && guard.firstOnBeat(self, 'p', 0)) ctx.api.addAp(mate, 1);
    revealIfLast(ctx, self, hero, beatIdx, move);
    if (hero.unitUid === mechStr(self, 'blood') && guard.fullParry(self, hero, move)) snapBlood(ctx, self, hero);
  },
  onDodged(ctx, self, hero, beatIdx, move) {
    const n = guard.add(self, 'd', hero);
    revealIfLast(ctx, self, hero, beatIdx, move);
    const plain = move.specialFrom ?? move.hitBeatsMs.length;
    if (n >= plain && linkedPartner(ctx.session, self, hero)) cutThread(ctx, self, hero, 'Đứt tơ!');
  },
  onCountered(ctx, self, hero, move) {
    guard.add(self, 'c', hero);
    if (hero.unitUid === mechStr(self, 'blood') && guard.fullParry(self, hero, move)) snapBlood(ctx, self, hero);
  },
  planHitTaken(ctx, self, hero, hit) {
    if (mechNum(self, 'open')) hit.mult *= NOC.openTaken;
    else if (shadeRevealed(ctx.session, self)) hit.mult *= NOC.coverTaken;
    if (hero.unitUid === mechStr(self, 'blood')) hit.mult *= NOC.bloodDeal;
  },
  onHeroCast(ctx, self, hero, summary) {
    if (summary.plan.element === 'Solar' && summary.targets.length) cutThread(ctx, self, hero, 'Ánh sáng cắt tơ!');
    if (castHit(summary.targets, self) && (summary.plan.element === 'Solar' || castAffinity(summary.plan.element, self) === 'weak')) relight(ctx, self, hero);
  },
  onStaggered(ctx, self, by) {
    dropUltimate(self);
    cutThread(ctx, self, by, 'Đứt tơ!');
    if (shadeRevealed(ctx.session, self)) setMech(self, 'reveal', 1);
  },
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== SHADE || !wasSlain(fallen)) return;
    if (fallen.unitUid === mechStr(self, 'holder')) {
      setMech(self, 'holder', '');
      for (const s of broodOf(ctx.session, self, SHADE)) vanish(s);
      setMech(self, 'open', 1);
      ctx.api.emit(self, self, 'LỘ MẶT!', 'open.nocturne_bare');
      breakBy(ctx, self, 0.3);
      return;
    }
    setMech(self, 'reveal', 1);
    for (const h of ctx.api.party()) ctx.api.status(h, 'atk_down', 1, 2, self);
    ctx.api.emit(self, self, 'Nhầm bóng!', 'warn.nocturne_wrong');
  },
  onPhase(ctx, self, phaseIndex) {
    setArena(ctx.session, 'moon', phaseIndex);
    setMech(self, 'step', phaseIndex === 2 ? 1 : 0);
    for (const s of broodOf(ctx.session, self, SHADE)) vanish(s);
    setMech(self, 'holder', '');
    if (phaseIndex === 2) splitShades(ctx, self);
    ctx.api.emit(self, self, phaseIndex === 2 ? 'Đâu là bóng thật?' : 'Trăng máu lên!', 'shift.nocturne_phase');
    surge(ctx, self);
  },
}));

function revealIfLast(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, beatIdx: number, move: EnemyMovePattern): void {
  const lastPlain = (move.specialFrom ?? move.hitBeatsMs.length) - 1;
  const holder = shadeRevealed(ctx.session, self);
  if (!holder || mechNum(self, 'reveal') || beatIdx !== lastPlain) return;
  setMech(self, 'reveal', 1);
  ctx.api.emit(hero, holder, 'Bóng cầm tơ!', 'cut.nocturne_reveal');
}

const weaverShade: EncounterMechanic = {
  id: SHADE,
  nameVi: 'Bóng Giả',
  descVi: 'Một trong hai bóng cầm tơ che cho Nocturne Weaver.',
  counterVi: 'Đỡ hoặc né nhịp cuối của Trùm để biết bóng nào cầm tơ.',
  hud(session, self) {
    const boss = byUid(session, self.summonerUid ?? '');
    const known = boss && mechNum(boss, 'reveal') && mechStr(boss, 'holder') === self.unitUid;
    return [note('Bóng', known ? 'cầm tơ' : '?', known ? C.gold : C.night, known ? 'Hạ bóng này!' : 'Chưa rõ thật hay giả.', { ready: Boolean(known) })];
  },
  planMove: () => strike('shade_cut', 'Nhát Bóng', 'Nhử nhẹ rồi chém trễ.', [400, 1100], 0.7, { isDelayedFeint: true, anim: 'feint' }),
};

// =============================================================== SERAPHINA · tiếng nói của người đã mất

const SER = {
  voicesMax: 7, borrowAt: 4, echoHeal: 0.03, plateCut: 0.18, rewindTurns: 2, rewindShare: 0.6, rewindCap: 0.05, rewindNeed: 3,
  freeDamage: 0.016, perVoice: 0.05, symphonyPerVoice: 0.1, flipDamage: 0.02, flipHeal: 0.25, flipBreak: 0.4, returnHp: 0.25,
};
const ECHO = 'sera_echo';
/** pha 4: số đài lửa cần thắp (không quá số người còn sống) */
const SER_LAMPS = 3;

const SER_SCRIPT: Script = {
  tactics: [
    { id: 'sera_starblade', to: 2, w: 4, tag: 'quick', cd: 1 },
    { id: 'sera_nebula_wave', to: 2, w: 3, tag: 'wide', cd: 2 },
    { id: 'sera_ribbon_spiral', w: 3, tag: 'wide', cd: 3 },
    { id: 'sera_star_feint', w: 3, tag: 'feint', cd: 3 },
    { id: 'sera_prism_ray', from: 2, w: 4, tag: 'chase', cd: 1 },
    { id: 'sera_lost_call', from: 2, w: 4, tag: 'quick', cd: 1 },
    { id: 'sera_comet_choir', from: 2, w: 3, tag: 'wide', cd: 3 },
    { id: 'sera_prism_lighthouse', from: 3, to: 3, w: 3, tag: 'wide', cd: 3 },
  ],
  opener: { 4: ['sera_comet_choir'] },
  follow(_ctx, _self, id, out) {
    if (id === 'sera_starblade' && out.parry >= 2 && !out.hit) return ['sera_star_feint'];
    if (id === 'sera_ribbon_spiral' && out.hit > 1) return ['sera_starblade'];
    if (id === 'sera_lost_call' && out.dodge > out.parry + out.hit) return ['sera_ribbon_spiral'];
    return undefined;
  },
};

/** Pha 4: mỗi Anh Hùng ra chiêu trúng hoặc thắng một đòn thì thắp đài lửa của mình. */
function lampsNeeded(session: BattleSessionState): number {
  return Math.max(1, Math.min(SER_LAMPS, livingParty(session).length));
}
function lampsLit(session: BattleSessionState, self: CombatantRuntime): number {
  return livingParty(session).filter((h) => self.mech?.[`lamp:${h.unitUid}`]).length;
}
function lightLamp(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime): void {
  if (self.phaseIndex < 4 || self.mech?.[`lamp:${hero.unitUid}`]) return;
  setMech(self, `lamp:${hero.unitUid}`, true);
  setArena(ctx.session, 'lamps', lampsLit(ctx.session, self));
  ctx.api.emit(hero, self, `Thắp đài lửa: ${lampsLit(ctx.session, self)}`, 'cut.seraphina_lamp');
}
function douseLamps(ctx: HookCtx, self: CombatantRuntime): void {
  for (const k of Object.keys(self.mech ?? {})) if (k.startsWith('lamp:')) delete self.mech![k];
  setArena(ctx.session, 'lamps', 0);
}
const AURORA: readonly ElementType[] = ['Frost', 'Pyre', 'Tide', 'Verdant'];
const AURORA_WEAK: Partial<Record<ElementType, ElementType>> = { Frost: 'Pyre', Pyre: 'Tide', Tide: 'Verdant', Verdant: 'Pyre' };
const VOICE_VI = { forest: 'Giọng Rừng', ice: 'Giọng Băng', sand: 'Giọng Cát' } as const;
type Voice = keyof typeof VOICE_VI;
const VOICE_HINT: Record<Voice, string> = {
  forest: 'Tiếng Vọng hồi máu cho nàng. Diệt nó!',
  ice: 'Hai mảnh băng che nàng. Đỡ hai nhịp để vỡ một mảnh.',
  sand: 'Nàng sắp lấy lại máu. Đỡ ba nhịp hoặc Phá Thế để chặn.',
};

function setVoices(ctx: HookCtx, self: CombatantRuntime, n: number): void {
  const v = Math.max(0, Math.min(SER.voicesMax, n));
  setMech(self, 'voices', v);
  setArena(ctx.session, 'voices', v);
}

/** Trả tự do một tiếng nói: nàng nhói đau, không hồi lại được. */
function freeVoice(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime): void {
  if (mechNum(self, 'voices') <= 0) return;
  setVoices(ctx, self, mechNum(self, 'voices') - 1);
  ctx.api.emit(by, self, 'Một tiếng nói ra đi', 'cut.seraphina_voice');
  ctx.api.damage(self, self.maxHp * SER.freeDamage, by, 'Buông tay');
}

function tuneAurora(self: CombatantRuntime, i: number): void {
  const el = AURORA[i % AURORA.length];
  setMech(self, 'aurora', i % AURORA.length);
  self.element = el;
  self.resists = [el];
  self.weakness = AURORA_WEAK[el];
}

/** Đỡ trọn Khúc Tiễn Đưa: mọi tiếng nói được ra đi cùng lúc. */
function letGo(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime): void {
  const v = mechNum(self, 'voices');
  setMech(self, 'released', 1);
  ctx.api.emit(hero, self, 'HỌ ĐƯỢC RA ĐI!', 'open.seraphina_release');
  ctx.api.damage(self, self.maxHp * SER.flipDamage * Math.max(1, v), hero, 'Tiễn đưa');
  for (const h of ctx.api.party()) ctx.api.heal(h, h.maxHp * SER.flipHeal, hero);
  const back = v >= 3 && !mechNum(self, 'returned')
    ? ctx.session.combatants.find((c) => c.side === 'party' && !c.alive) : undefined;
  if (back) {
    setMech(self, 'returned', 1);
    back.alive = true;
    back.statuses = [];
    back.hp = 0;
    back.actionValue = Math.round(10000 / Math.max(20, back.spd));
    ctx.api.heal(back, back.maxHp * SER.returnHp, hero);
    ctx.api.emit(hero, back, 'Tiếng nói trở về', 'open.seraphina_return');
  }
  setVoices(ctx, self, 0);
  breakBy(ctx, self, SER.flipBreak, hero);
}

function borrow(ctx: HookCtx, self: CombatantRuntime): void {
  const order: readonly Voice[] = ['forest', 'ice', 'sand'];
  const n = mechNum(self, 'borrows');
  const v = order[n % order.length];
  setMech(self, 'borrows', n + 1);
  setMech(self, 'voice', v);
  setVoices(ctx, self, 0);
  ctx.api.emit(self, self, VOICE_VI[v], 'shift.seraphina_borrow');
  if (v === 'forest') {
    const e = ctx.api.summon(broodTemplate(ctx.session, 'hollow_wraith', ECHO, 'Tiếng Vọng', { hp: 0.6, atk: 0.4, element: 'Verdant', weakness: 'Pyre' }), self);
    if (e) ctx.api.emit(self, e, 'Tiếng Vọng', 'call.seraphina_echo');
  } else if (v === 'ice') {
    setMech(self, 'plates', 2);
    setMech(self, 'crack', 0);
  } else {
    setMech(self, 'mark', self.hp);
    setMech(self, 'rewind', SER.rewindTurns);
    setMech(self, 'jam', 0);
  }
}

const seraphina: EncounterMechanic = withFury({ start: 17, nameVi: 'Trời Hạ Thấp', color: '#f472b6' }, withScript(SER_SCRIPT, {
  id: 'astral_painter_seraphina',
  nameVi: 'Tiếng Nói Người Đã Mất',
  descVi: 'Đội trúng đòn thì nàng gom tiếng nói. Pha 1: đủ bốn tiếng thì mượn luật người giữ lửa cũ. Pha 2: cực quang đổi hệ từng lượt. Pha 3: Khúc Tiễn Đưa năm nhịp. Pha 4: nàng một mình, gọi Ánh Đầu Ngày.',
  counterVi: 'Chiêu Quang, đúng hệ khắc hoặc phản đòn trả tự do từng tiếng nói. Pha 3: một người đỡ trọn năm nhịp thì mọi tiếng nói ra đi. Pha 4: mỗi người ra chiêu trúng thì thắp một đài lửa, đủ đài thì nàng buông tay.',
  hud(session, self) {
    const v = mechNum(self, 'voices');
    const list: MechHud[] = [pips('Tiếng nói', v, SER.voicesMax, C.aurora,
      self.phaseIndex === 1 ? 'Đủ bốn thì nàng mượn giọng. Chiêu Quang hoặc phản W để trả tự do.' : self.phaseIndex === 2 ? 'Đánh đúng hệ khắc để trả tự do từng tiếng.' : 'Đỡ trọn năm nhịp Khúc Tiễn Đưa để trả tự do tất cả.',
      { danger: v >= (self.phaseIndex === 1 ? SER.borrowAt - 1 : 5) })];
    const voice = mechStr(self, 'voice') as Voice | '';
    if (voice && self.phaseIndex === 1) list.push(tag(VOICE_VI[voice], voice === 'ice' ? `${mechNum(self, 'plates')} mảnh` : voice === 'sand' ? `chặn ${mechNum(self, 'jam')}/${SER.rewindNeed}` : broodOf(session, self, ECHO).length ? 'đang hồi máu' : 'đã tắt', C.sand, VOICE_HINT[voice]));
    if (self.phaseIndex === 2) {
      const i = mechNum(self, 'aurora');
      list.push(tag('Cực quang', `${ELEMENT_VI[AURORA[i]]}, rồi ${ELEMENT_VI[AURORA[(i + 1) % 4]]}`, C.sea, `Bây giờ đánh ${ELEMENT_VI[self.weakness ?? 'Solar']} để trả tự do tiếng nói.`));
    }
    if (self.phaseIndex === 4) {
      const need = lampsNeeded(session);
      const lit = Math.min(need, lampsLit(session, self));
      list.push(pips('Đài lửa', lit, need, C.gold, 'Mỗi Anh Hùng ra chiêu trúng hoặc thắng một đòn thì thắp một đài. Đủ đài thì Ánh Đầu Ngày ngắn lại.', { ready: lit >= need, danger: ultimatePending(self) && lit < need }));
      if (ultimatePending(self)) list.push(note('Ánh Đầu Ngày', 'lượt sau', C.red, 'Cho người chưa thắp đài ra chiêu!', { danger: lit < need }));
    }
    if (mechNum(self, 'dawn')) list.push(tag('Buông tay', 'chịu đau hơn', C.gold, 'Dồn sát thương!', { ready: true }));
    if (mechNum(self, 'breath')) list.push(note('Khúc Tiễn Đưa', 'lượt sau', C.pink, 'Năm nhịp: ngắn, dài, ngắn, dài. Đỡ trọn để lật ngược!', { danger: true }));
    return list;
  },
  onBattleStart(ctx, self) {
    setMech(self, 'step', 0);
    setMech(self, 'voice', '');
    setVoices(ctx, self, 1);
  },
  planMove(session, self, rng) {
    const m = (id: string) => bossMoveById('astral_painter_seraphina', id);
    const step = mechNum(self, 'step');
    const pick = () => m(pickTactic(session, self, rng, SER_SCRIPT));
    if (ultimatePending(self)) {
      const full = lampsLit(session, self) >= lampsNeeded(session);
      return full ? trimBeats(m('sera_first_light'), 3, 'CHIÊU CUỐI, cả đội: đèn đã sáng, chỉ còn ba cột.') : m('sera_first_light');
    }
    if (self.phaseIndex === 1) {
      // lượt thứ ba luôn mượn giọng một lần, để người chơi được thấy luật
      if ((mechNum(self, 'voices') >= SER.borrowAt || (step === 2 && !mechNum(self, 'borrows'))) && !furyOf(self)) return m('sera_borrow');
      return finishSometimes(session, pick(), step % 3 === 1);
    }
    if (self.phaseIndex === 2) return finishSometimes(session, pick(), step % 2 === 1);
    if (self.phaseIndex === 4) {
      if (ultimateDue(self, 'sera_dawn_call', 5)) return m('sera_dawn_call');
      return finishSometimes(session, pick(), step % 2 === 1);
    }
    if (mechNum(self, 'breath')) {
      const x = m('sera_final_symphony');
      const v = mechNum(self, 'voices');
      return { ...x, powerMult: +(x.powerMult + v * SER.symphonyPerVoice).toFixed(2), telegraphVi: `${x.telegraphVi} (${v} tiếng nói)` };
    }
    if (step % 3 === 0) return m('sera_gather_breath');
    return finishSometimes(session, pick(), step % 2 === 0);
  },
  onTurnStart(ctx, self) {
    if (mechNum(self, 'dawn')) setMech(self, 'dawn', mechNum(self, 'dawn') - 1);
    for (const h of ctx.session.combatants) {
      if (h.side !== 'party' || h.alive || self.mech?.[`kept:${h.unitUid}`]) continue;
      setMech(self, `kept:${h.unitUid}`, true);
      setVoices(ctx, self, mechNum(self, 'voices') + 2);
      ctx.api.emit(self, self, `Nàng giữ tiếng nói của ${h.nameVi}`, 'steal.seraphina_keep');
    }
    const left = mechNum(self, 'rewind');
    if (left > 0 && self.staggerTurns === 0) {
      setMech(self, 'rewind', left - 1);
      if (left === 1) {
        if (mechNum(self, 'jam') >= SER.rewindNeed) ctx.api.emit(self, self, 'Không quay lại được!', 'cut.seraphina_rewind');
        else {
          const lost = Math.max(0, mechNum(self, 'mark') - self.hp);
          ctx.api.emit(self, self, 'Thời gian quay lại', 'drain.seraphina_rewind');
          foeHeal(ctx, self, Math.min(SER.rewindCap, (lost * SER.rewindShare) / self.maxHp), self);
        }
      }
    }
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
    setMech(self, 'breath', 0);
    setMech(self, 'released', 0);
    if (move.moveId === 'sera_borrow') borrow(ctx, self);
    else if (move.moveId === 'sera_gather_breath') {
      setMech(self, 'breath', 1);
      ctx.api.emit(self, self, 'LẤY HƠI…', 'warn.seraphina_breath');
    } else if (move.moveId === 'sera_final_symphony') ctx.api.emit(self, self, 'Khúc Tiễn Đưa', 'note.seraphina_symphony');
    else if (move.moveId === 'sera_dawn_call') {
      gatherUltimate(ctx, self);
      ctx.api.emit(self, self, 'NHÌN VỀ LÀNG…', 'warn.seraphina_dawn');
    } else if (move.moveId === 'sera_first_light') {
      dropUltimate(self);
      ctx.api.emit(self, self, 'ÁNH ĐẦU NGÀY!', 'boom.seraphina_dawn');
      if (lampsLit(ctx.session, self) >= lampsNeeded(ctx.session)) {
        setMech(self, 'dawn', 2);
        ctx.api.emit(self, self, 'NÀNG BUÔNG TAY', 'open.seraphina_dawn');
      }
      douseLamps(ctx, self);
    }
  },
  planOutgoing(_ctx, self, _hero, plan) {
    plan.mult *= 1 + SER.perVoice * mechNum(self, 'voices');
  },
  onLanded(ctx, self, hero) {
    if (guard.add(self, 'h', hero) > 1 || guard.total(self, 'h') > 2) return;
    setVoices(ctx, self, mechNum(self, 'voices') + 1);
    ctx.api.emit(hero, self, 'Gom một tiếng nói', 'steal.seraphina_voice');
  },
  onParried(ctx, self, hero, beatIdx, move) {
    guard.add(self, 'p', hero);
    if (guard.firstOnBeat(self, 'p', beatIdx)) {
      if (mechNum(self, 'rewind')) setMech(self, 'jam', mechNum(self, 'jam') + 1);
      if (mechNum(self, 'plates') > 0) {
        const crack = mechNum(self, 'crack') + 1;
        setMech(self, 'crack', crack % 2);
        if (crack >= 2) {
          setMech(self, 'plates', mechNum(self, 'plates') - 1);
          ctx.api.emit(hero, self, 'Vỡ băng!', 'crack.seraphina_plate');
        }
      }
    }
    if (move.moveId === 'sera_final_symphony' && !mechNum(self, 'released') && guard.fullParry(self, hero, move)) letGo(ctx, self, hero);
    if (guard.clean(self, hero, move)) lightLamp(ctx, self, hero);
  },
  onDodged(ctx, self, hero, _beatIdx, move) {
    guard.add(self, 'd', hero);
    if (guard.clean(self, hero, move)) lightLamp(ctx, self, hero);
  },
  onCountered(ctx, self, hero, move) {
    guard.add(self, 'c', hero);
    if (guard.firstOnBeat(self, 'c', 0)) freeVoice(ctx, self, hero);
    if (guard.clean(self, hero, move)) lightLamp(ctx, self, hero);
  },
  planHitTaken(_ctx, self, _hero, hit) {
    if (mechNum(self, 'dawn')) hit.mult *= 1.4;
    if (mechNum(self, 'plates') > 0) hit.mult *= 1 - SER.plateCut * mechNum(self, 'plates');
  },
  onHeroCast(ctx, self, hero, summary) {
    if (!castHit(summary.targets, self)) return;
    lightLamp(ctx, self, hero);
    const aff = castAffinity(summary.plan.element, self);
    if (self.phaseIndex === 2) {
      if (aff === 'weak') freeVoice(ctx, self, hero);
      else if (aff === 'resist') {
        setVoices(ctx, self, mechNum(self, 'voices') + 1);
        ctx.api.emit(self, self, 'Sai hệ: thêm một tiếng nói', 'steal.seraphina_resist');
      }
    } else if (summary.plan.element === 'Solar') freeVoice(ctx, self, hero);
  },
  onStaggered(ctx, self, by) {
    setMech(self, 'plates', 0);
    if (mechNum(self, 'rewind')) setMech(self, 'jam', SER.rewindNeed);
    if (mechNum(self, 'breath')) {
      setMech(self, 'breath', 0);
      ctx.api.emit(by, self, 'Đứt hơi!', 'cut.seraphina_breath');
    }
    if (ultimatePending(self)) {
      dropUltimate(self);
      ctx.api.emit(by, self, 'Ánh sáng tắt!', 'cut.seraphina_dawn');
    }
    freeVoice(ctx, self, by);
  },
  onPhase(ctx, self, phaseIndex) {
    setMech(self, 'step', 0);
    setMech(self, 'voice', '');
    setMech(self, 'plates', 0);
    setMech(self, 'rewind', 0);
    for (const e of broodOf(ctx.session, self, ECHO)) vanish(e);
    if (phaseIndex === 2) {
      tuneAurora(self, 0);
      ctx.api.emit(self, self, 'Cực quang đổi màu!', 'shift.seraphina_aurora');
    } else if (phaseIndex === 3) {
      self.weakness = 'Solar';
      ctx.api.emit(self, self, 'Đêm tiễn đưa', 'shift.seraphina_farewell');
    } else {
      setMech(self, 'breath', 0);
      self.weakness = 'Solar';
      douseLamps(ctx, self);
      ctx.api.emit(self, self, 'Nàng chỉ còn một mình', 'shift.seraphina_alone');
    }
    surge(ctx, self);
  },
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== ECHO || !wasSlain(fallen)) return;
    ctx.api.emit(self, self, 'Tiếng Vọng tan', 'cut.seraphina_echo');
    breakBy(ctx, self, 0.15);
  },
  onTurnEnd(ctx, self) {
    if (!self.alive || self.phaseIndex !== 2) return;
    tuneAurora(self, mechNum(self, 'aurora') + 1);
    ctx.api.emit(self, self, `Hệ ${ELEMENT_VI[self.element]}`, 'shift.seraphina_color');
  },
}));

const seraEcho: EncounterMechanic = {
  id: ECHO,
  nameVi: 'Tiếng Vọng',
  descVi: 'Một tiếng nói mượn hình. Mỗi lượt hồi máu cho Seraphina.',
  counterVi: 'Hạ nó để nàng mất thế.',
  hud: () => [note('Tiếng Vọng', 'hồi máu cho Seraphina', C.aurora, 'Hạ nó trước.')],
  planMove: () => stance('echo_sing', 'Hát Ru', 'Hồi máu cho Seraphina.'),
  onMove(ctx, self) {
    const boss = byUid(ctx.session, self.summonerUid ?? '');
    if (!boss?.alive) return vanish(self);
    ctx.api.emit(self, boss, 'Lời ru', 'drain.seraphina_echo');
    foeHeal(ctx, boss, SER.echoHeal, boss);
  },
};

export const LORD_MECHANICS_B: readonly EncounterMechanic[] = [vulcan, nocturne, weaverShade, seraphina, seraEcho];
