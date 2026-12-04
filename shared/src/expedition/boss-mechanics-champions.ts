/**
 * Luật riêng của 7 Quán Quân. Mỗi con một luật chưa ai khác dùng, luôn hiện trên HUD.
 * Chỉ số ở `champions.ts`, mẫu hiểm hoạ ở `realtime-patterns-champions.ts`.
 */

import { setArena, type CastSummary, type EncounterMechanic, type HookCtx, type MechHud } from './combat-hooks';
import {
  C, ELEMENT_VI, bar, baseMoveId, breakBy, byUid, castAffinity, castHit, guard, livingHero, livingParty, mechNum, mechStr, note, pct, pips,
  realmTier, setMech, softDamage, stance, strike, tag, withFinisher, withFury,
} from './boss-mechanics-kit';
import { movesSince, pickTactic, setQueue, trimBeats, withScript, type Script } from './boss-mechanics-director';
import type { BattleSessionState, CombatantRuntime, ElementType, EnemyMovePattern } from './types';

// ---------------------------------------------------------------- đòn

const ALL = { targetScope: 'all' as const };

const MOVES: Readonly<Record<string, EnemyMovePattern>> = Object.fromEntries([
  strike('champ_straw_sickle', 'Liềm Gặt', 'Hai nhát liềm.', [420, 760], 1.2, { anim: 'combo' }),
  strike('champ_straw_crow_flock', 'Đuổi Quạ', 'Cả đội: bốn con quạ rơm lao qua, nhịp đều.', [480, 720, 960, 1200], 1.05, { ...ALL, beamStyle: 'ray', anim: 'barrage' }),
  strike('champ_straw_thresh', 'Đập Lúa', 'Cả đội: hai nhát đập, sóng loang ra.', [620, 1040], 1.0, { ...ALL, beamStyle: 'meteor', anim: 'slam' }),
  stance('champ_straw_rattle', 'Gõ Mõ', 'Gõ ba tiếng. Làm đúng ba việc theo thứ tự!'),
  strike('champ_straw_harvest', 'Mùa Gặt', 'Cả đội: bốn nhát gặt dồn, nhát cuối trễ.', [460, 660, 860, 1060, 1500], 1.5, { ...ALL, beamStyle: 'slash', anim: 'spin' }),

  strike('champ_post_ice_letter', 'Thư Băng', 'Hai lá thư băng bay thẳng.', [460, 900], 1.2, { beamStyle: 'ray', anim: 'projectile' }),
  strike('champ_post_cold_breath', 'Hơi Giá', 'Cả đội: hai luồng hơi giá.', [640, 1000], 1.0, { ...ALL, beamStyle: 'wave', anim: 'slam' }),
  strike('champ_post_stamp_wheel', 'Bánh Xe Dấu', 'Bốn con dấu đóng xuống, nhịp đều.', [400, 640, 880, 1320], 1.35, { beamStyle: 'meteor', anim: 'barrage' }),
  stance('champ_post_ledger', 'Mở Sổ', 'Xem máu cả đội. Chênh nhau nhiều thì Đêm Dài thêm nhịp!'),
  strike('champ_post_long_night', 'Đêm Dài', 'Cả đội: bốn nhịp giá rét.', [560, 900, 1240, 1580], 1.5, { ...ALL, beamStyle: 'wave', anim: 'spin' }),

  strike('champ_cook_ladle', 'Muôi Quật', 'Hai nhát muôi.', [500, 820], 1.2, { anim: 'lunge' }),
  strike('champ_cook_fire_sand', 'Cát Lửa', 'Cả đội: ba vốc cát nóng.', [520, 780, 1040], 1.0, { ...ALL, beamStyle: 'ray', anim: 'barrage' }),
  strike('champ_cook_taste', 'Nếm Thử', 'Giơ muôi nếm, nhát thật rất trễ.', [400, 1240], 1.35, { isDelayedFeint: true, anim: 'feint' }),
  stance('champ_cook_stir', 'Khuấy Nồi', 'Thêm hai bọt. Chiêu nhiều nhịp để hớt!'),
  strike('champ_cook_boil_over', 'Trào Nồi', 'Cả đội: mỗi bọt một nhịp.', [420, 640, 860, 1080, 1300, 1520], 1.6, { ...ALL, beamStyle: 'meteor', anim: 'slam' }),

  strike('champ_anchor_chain_whip', 'Roi Xích', 'Hai nhát xích sát nhau.', [520, 760], 1.15, { anim: 'combo' }),
  strike('champ_anchor_swing', 'Vung Neo', 'Cả đội: neo quét hai lượt.', [560, 920], 0.95, { ...ALL, anim: 'spin' }),
  strike('champ_anchor_hook', 'Móc Câu', 'Hai nhát rồi một cú giật trễ.', [440, 680, 1120], 1.3, { anim: 'dash' }),
  stance('champ_anchor_haul', 'Kéo Xích', 'Kéo hai đầu xích cho bằng máu nhau.'),
  strike('champ_anchor_drop', 'Thả Neo', 'Cả đội: hai gợn sóng, rồi neo rơi.', [700, 920, 1400], 1.2, { ...ALL, beamStyle: 'meteor', anim: 'leap' }),

  strike('champ_hollow_greatblade', 'Đại Đao Rỗng', 'Hai nhát đao thưa và nặng.', [620, 1120], 1.3, { anim: 'combo' }),
  strike('champ_hollow_ember_fan', 'Quạt Than', 'Cả đội: ba vạt than xoè ra.', [500, 740, 980], 1.0, { ...ALL, beamStyle: 'ray', anim: 'barrage' }),
  strike('champ_hollow_drag_blade', 'Kéo Đao', 'Kéo lê đao: ba nhịp đuổi theo.', [560, 880, 1200], 1.3, { anim: 'dash' }),
  stance('champ_hollow_pass_ember', 'Trao Than', 'Ném hòn than cho một người. Đừng giữ tới hết giờ!'),
  strike('champ_hollow_last_watch', 'Phiên Canh Cuối', 'Cả đội: hai nhát đao rất nặng, rất trễ.', [980, 1400], 1.45, { ...ALL, beamStyle: 'meteor', anim: 'leap' }),

  strike('champ_patch_paw', 'Bàn Tay Bông', 'Ba cú tát, nhịp đều.', [420, 700, 980], 1.3, { anim: 'combo' }),
  strike('champ_patch_stuffing', 'Tung Bông', 'Cả đội: hai đợt bông nổ.', [640, 1080], 1.0, { ...ALL, beamStyle: 'ray', anim: 'projectile' }),
  strike('champ_patch_hug', 'Ôm Hụt', 'Ôm hụt một cái, cú ôm thật rất trễ.', [440, 1320], 1.45, { isDelayedFeint: true, anim: 'feint' }),
  stance('champ_patch_sew', 'Tự Vá', 'Khâu dày thêm miếng vá dày nhất.'),
  strike('champ_patch_tumble', 'Lăn Nhào', 'Cả đội: lăn ba vòng, vòng cuối trễ.', [520, 780, 1040, 1560], 1.35, { ...ALL, anim: 'dash' }),

  strike('champ_lantern_spark', 'Tàn Đèn', 'Ba tàn lửa đuổi theo.', [440, 680, 920], 1.25, { beamStyle: 'ray', anim: 'projectile' }),
  strike('champ_lantern_flare', 'Bừng Sáng', 'Cả đội: hai lần bừng sáng.', [760, 1240], 1.1, { ...ALL, beamStyle: 'meteor', anim: 'slam' }),
  strike('champ_lantern_halo', 'Quầng Sáng', 'Cả đội: ba vành sáng nở ra.', [560, 840, 1120], 1.1, { ...ALL, beamStyle: 'wave', anim: 'spin' }),
  stance('champ_lantern_trim', 'Khêu Bấc', 'Thắp lại một tim đèn đã tắt.'),
  strike('champ_lantern_seven', 'Bảy Ngọn', 'Cả đội: mỗi tim đèn còn cháy một nhịp.', [420, 640, 860, 1080, 1300, 1520, 1740], 1.7, { ...ALL, beamStyle: 'ray', anim: 'barrage' }),
].map((m) => [m.moveId, m]));

export const CHAMPION_MOVES = MOVES;
const mv = (id: string): EnemyMovePattern => MOVES[id];

/** Vùng III trở đi: cứ ba đòn một người thì một đòn chốt bằng Tuyệt Kỹ. */
function finish(session: BattleSessionState, self: CombatantRuntime, m: EnemyMovePattern): EnemyMovePattern {
  const last = m.hitBeatsMs[m.hitBeatsMs.length - 1] ?? 9999;
  const ok = realmTier(session) >= 3 && mechNum(self, 'n') % 3 === 2 && last <= 1400 && m.hitBeatsMs.length <= 4;
  return ok ? withFinisher(m, m.targetScope === 'all', 1.4) : m;
}

const tired = (self: CombatantRuntime): boolean => pct(self) < 0.5;

/** Khung chung: đếm lượt mở, sát thương khi mở, cuồng nộ chống trận quá dài. */
function champ(script: Script, openTaken: number, mech: EncounterMechanic): EncounterMechanic {
  return withFury({ start: 14, nameVi: 'Sốt Ruột' }, withScript(script, {
    ...mech,
    hud(session, self) {
      const list = mech.hud?.(session, self) ?? [];
      if (mechNum(self, 'open')) list.push(tag('Sơ hở', 'chịu đau hơn', C.gold, 'Dồn sát thương ngay!', { ready: true }));
      return list;
    },
    onMove(ctx, self, move, targets) {
      guard.reset(self);
      mech.onMove?.(ctx, self, move, targets);
    },
    onTurnStart(ctx, self) {
      if (mechNum(self, 'open')) setMech(self, 'open', mechNum(self, 'open') - 1);
      mech.onTurnStart?.(ctx, self);
    },
    onLanded(ctx, self, hero, dealt, move) {
      guard.add(self, 'h', hero);
      mech.onLanded?.(ctx, self, hero, dealt, move);
    },
    onParried(ctx, self, hero, beatIdx, move) {
      guard.add(self, 'p', hero);
      mech.onParried?.(ctx, self, hero, beatIdx, move);
    },
    onDodged(ctx, self, hero, beatIdx, move) {
      guard.add(self, 'd', hero);
      mech.onDodged?.(ctx, self, hero, beatIdx, move);
    },
    onCountered(ctx, self, hero, move) {
      guard.add(self, 'c', hero);
      mech.onCountered?.(ctx, self, hero, move);
    },
    planHitTaken(ctx, self, hero, hit, plan) {
      if (mechNum(self, 'open')) hit.mult *= openTaken;
      mech.planHitTaken?.(ctx, self, hero, hit, plan);
    },
  }));
}

function openUp(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, label: string, fx: string, brk: number): void {
  setMech(self, 'open', 2);
  ctx.api.emit(by, self, label, fx);
  breakBy(ctx, self, brk, by);
}

// =============================================================== 1. STRAW SENTINEL · Tiếng Mõ

const TASKS = ['parry', 'dodge', 'skill', 'basic'] as const;
type Task = (typeof TASKS)[number];
const TASK_VI: Record<Task, string> = { parry: 'Đỡ', dodge: 'Né', skill: 'Chiêu tốn AP', basic: 'Đánh thường' };

function tasksOf(self: CombatantRuntime): Task[] {
  const t = self.mech?.tasks;
  return Array.isArray(t) ? (t as Task[]) : [];
}

/** Làm đúng việc kế tiếp thì rơm bung một bó; đủ ba việc thì Mùa Gặt hỏng. */
function doTask(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, what: Task): void {
  const tasks = tasksOf(self);
  const at = mechNum(self, 'done');
  if (tasks[at] !== what) {
    // chỉ phạt khi tự tay chọn sai loại chiêu; đỡ hay né lệch việc thì không sao
    const pickedWrong = (what === 'skill' && tasks[at] === 'basic') || (what === 'basic' && tasks[at] === 'skill');
    if (!pickedWrong || at === 0) return;
    setMech(self, 'done', at - 1);
    return ctx.api.emit(hero, self, 'Sai tiếng mõ, lùi một việc', 'warn.straw_rattle');
  }
  setMech(self, 'done', at + 1);
  if (at + 1 < tasks.length) return ctx.api.emit(hero, self, `Đúng tiếng mõ: ${at + 1}/3`, 'cut.straw_task');
  setMech(self, 'tasks', []);
  setMech(self, 'wait', 0);
  openUp(ctx, self, hero, 'BUNG RƠM!', 'open.straw_burst', 0.25);
}

const STRAW: Script = {
  tactics: [
    { id: 'champ_straw_sickle', w: 4, tag: 'quick', cd: 1 },
    { id: 'champ_straw_crow_flock', w: 3, tag: 'wide' },
    { id: 'champ_straw_thresh', w: 3, tag: 'heavy' },
  ],
};

const strawSentinel = champ(STRAW, 1.35, {
  id: 'champ_straw_sentinel',
  nameVi: 'Tiếng Mõ',
  descVi: 'Gõ ba tiếng mõ, mỗi tiếng là một việc: đỡ, né, chiêu tốn AP hoặc đánh thường. Hai lượt sau nó gặt cả đội.',
  counterVi: 'Làm đúng ba việc theo thứ tự hiện trên màn hình; chọn sai loại chiêu thì lùi một việc. Đủ ba việc thì rơm bung, nó chịu đau hơn. Làm được mấy việc thì Mùa Gặt bớt mấy nhịp.',
  hud(_session, self) {
    const tasks = tasksOf(self);
    if (!tasks.length) return [];
    const at = mechNum(self, 'done');
    return [{
      nameVi: 'Tiếng mõ', kind: 'sequence', items: tasks.map((t, i) => (i < at ? `${TASK_VI[t]} xong` : TASK_VI[t])), value: at, max: tasks.length, color: C.sand,
      label: `Mùa Gặt sau ${mechNum(self, 'wait')} lượt`, hintVi: `Việc kế tiếp: ${TASK_VI[tasks[at]]}.`, danger: mechNum(self, 'wait') <= 1,
    }];
  },
  planMove(session, self, rng) {
    if (tasksOf(self).length && mechNum(self, 'wait') <= 0) {
      const left = 5 - mechNum(self, 'done');
      return trimBeats(mv('champ_straw_harvest'), left, `Cả đội: còn ${left} nhát gặt.`);
    }
    if (!tasksOf(self).length && mechNum(self, 'n') >= 1 && movesSince(self, 'champ_straw_rattle') >= 4 && !mechNum(self, 'open')) return mv('champ_straw_rattle');
    return finish(session, self, mv(pickTactic(session, self, rng, STRAW)));
  },
  onMove(ctx, self, move) {
    const id = baseMoveId(move.moveId);
    if (id === 'champ_straw_rattle') {
      const first = Math.floor(ctx.rng.next() * 4) % 4;
      const second = (first + 1 + Math.floor(ctx.rng.next() * 3)) % 4;
      const third = (second + 1 + Math.floor(ctx.rng.next() * 3)) % 4;
      setMech(self, 'tasks', [TASKS[first], TASKS[second], TASKS[third]]);
      setMech(self, 'done', 0);
      setMech(self, 'wait', 2);
      ctx.api.emit(self, self, 'Gõ mõ!', 'warn.straw_rattle');
    } else if (id === 'champ_straw_harvest') {
      setMech(self, 'tasks', []);
      ctx.api.emit(self, self, 'MÙA GẶT!', 'boom.straw_harvest');
    } else if (mechNum(self, 'wait') > 0) setMech(self, 'wait', mechNum(self, 'wait') - 1);
  },
  onParried: (ctx, self, hero, beatIdx) => { if (guard.firstOnBeat(self, 'p', beatIdx)) doTask(ctx, self, hero, 'parry'); },
  onDodged: (ctx, self, hero, beatIdx) => { if (guard.firstOnBeat(self, 'd', beatIdx)) doTask(ctx, self, hero, 'dodge'); },
  onHeroCast(ctx, self, hero, summary) {
    if (castHit(summary.targets, self)) doTask(ctx, self, hero, summary.apCost > 0 ? 'skill' : 'basic');
  },
  onStaggered(_ctx, self) {
    setMech(self, 'tasks', []);
  },
});

// =============================================================== 2. FROST POSTMASTER · Sổ Chia Than

/** Chênh lệch máu trong đội, 0..1. Một mình thì tính phần máu đã mất. */
function spreadOf(session: BattleSessionState): number {
  const ratios = livingParty(session).map(pct);
  if (!ratios.length) return 0;
  return ratios.length === 1 ? 1 - ratios[0] : Math.max(...ratios) - Math.min(...ratios);
}

const POST: Script = {
  tactics: [
    { id: 'champ_post_ice_letter', w: 4, tag: 'quick', cd: 1 },
    { id: 'champ_post_cold_breath', w: 3, tag: 'wide' },
    { id: 'champ_post_stamp_wheel', w: 3, tag: 'chase' },
  ],
};

const frostPostmaster = champ(POST, 1.3, {
  id: 'champ_frost_postmaster',
  nameVi: 'Sổ Chia Than',
  descVi: 'Ông chia than theo sổ: máu cả đội càng chênh nhau thì ông đánh càng đau và chịu càng ít. Mở sổ xong là Đêm Dài.',
  counterVi: 'Hồi máu và che giáp cho người yếu nhất. Chênh dưới 15% khi tới lượt ông thì sổ khớp, ông sơ hở. Chênh dưới 25% thì Đêm Dài chỉ còn hai nhịp.',
  hud(session, self) {
    const gap = Math.round(spreadOf(session) * 100);
    const list: MechHud[] = [bar('Chênh máu', gap, 100, gap > 40 ? C.red : C.ice, 'Dưới 15 thì sổ khớp. Hồi máu cho người yếu nhất.', { danger: gap > 40, ready: gap <= 15 })];
    if (mechNum(self, 'ledger')) list.push(note('Đêm Dài', gap <= 25 ? 'lượt sau, hai nhịp' : 'lượt sau, bốn nhịp', C.red, 'Kéo máu cả đội lại gần nhau!', { danger: gap > 25 }));
    return list;
  },
  planMove(session, self, rng) {
    if (mechNum(self, 'ledger')) return spreadOf(session) <= 0.25 ? trimBeats(mv('champ_post_long_night'), 2, 'Cả đội: sổ gần khớp, chỉ còn hai nhịp.') : mv('champ_post_long_night');
    if (mechNum(self, 'n') >= 2 && movesSince(self, 'champ_post_ledger') >= 4) return mv('champ_post_ledger');
    return finish(session, self, mv(pickTactic(session, self, rng, POST)));
  },
  onTurnStart(ctx, self) {
    if (self.staggerTurns > 0 || mechNum(self, 'n') === 0) return;
    if (spreadOf(ctx.session) > 0.15) return setMech(self, 'match', 0);
    if (mechNum(self, 'match')) return; // sổ đang khớp sẵn: không mở liên tục
    setMech(self, 'match', 1);
    openUp(ctx, self, self, 'SỔ KHỚP!', 'open.post_ledger', 0.1);
  },
  onMove(ctx, self, move) {
    const id = baseMoveId(move.moveId);
    if (id === 'champ_post_ledger') {
      setMech(self, 'ledger', 1);
      ctx.api.emit(self, self, 'Mở sổ', 'warn.post_ledger');
    } else if (id === 'champ_post_long_night') {
      setMech(self, 'ledger', 0);
      ctx.api.emit(self, self, 'ĐÊM DÀI!', 'boom.post_night');
    }
  },
  planOutgoing(ctx, _self, _hero, plan) {
    plan.mult *= 1 + 0.45 * Math.min(0.8, spreadOf(ctx.session));
  },
  planHitTaken(ctx, self, _hero, hit) {
    if (!mechNum(self, 'open')) hit.mult *= 1 - 0.4 * Math.min(0.8, spreadOf(ctx.session));
  },
  onStaggered(_ctx, self) {
    setMech(self, 'ledger', 0);
  },
});

// =============================================================== 3. SUNPOT COOK · Nồi Sôi

const POT_MAX = 6;
function setBubbles(ctx: HookCtx, self: CombatantRuntime, n: number): void {
  const v = Math.max(0, Math.min(POT_MAX, n));
  setMech(self, 'bubbles', v);
  setArena(ctx.session, 'bubbles', v);
}

const COOK: Script = {
  tactics: [
    { id: 'champ_cook_ladle', w: 4, tag: 'quick', cd: 1 },
    { id: 'champ_cook_fire_sand', w: 3, tag: 'wide' },
    { id: 'champ_cook_taste', w: 3, tag: 'feint' },
  ],
  follow: (_ctx, _self, id, out) => (id === 'champ_cook_ladle' && out.parry >= 2 && !out.hit ? ['champ_cook_taste'] : undefined),
};

const sunpotCook = champ(COOK, 1.35, {
  id: 'champ_sunpot_cook',
  nameVi: 'Nồi Sôi',
  descVi: 'Nồi sôi thêm một bọt mỗi lượt. Đủ bốn bọt thì cô bưng nồi lên: lượt sau trào nồi, bao nhiêu bọt bấy nhiêu nhịp.',
  counterVi: 'Chiêu tốn AP từ ba nhịp trở lên hớt một bọt, chiêu Băng tốn AP hớt hai. Hớt sạch nồi thì cơm khét, cô đứng sững chịu đau hơn.',
  hud: (_s, self) => [pips('Bọt nồi', mechNum(self, 'bubbles'), POT_MAX, C.fire, mechNum(self, 'lift') ? 'Lượt sau trào nồi! Dùng chiêu tốn AP nhiều nhịp hoặc hệ Băng để hớt.' : 'Bốn bọt thì bưng nồi. Chiêu tốn AP: ba nhịp hớt một, hệ Băng hớt hai.',
    { danger: mechNum(self, 'lift') > 0, ready: mechNum(self, 'bubbles') === 0 })],
  onBattleStart(ctx, self) {
    setBubbles(ctx, self, 1);
  },
  planMove(session, self, rng) {
    const b = mechNum(self, 'bubbles');
    if (mechNum(self, 'lift') && b > 0) return trimBeats(mv('champ_cook_boil_over'), b, `Cả đội: ${b} bọt, ${b} nhịp.`);
    if (!mechNum(self, 'lift') && b >= 4) return mv('champ_cook_stir');
    return finish(session, self, mv(pickTactic(session, self, rng, COOK)));
  },
  onMove(ctx, self, move) {
    const id = baseMoveId(move.moveId);
    if (id === 'champ_cook_stir') {
      setMech(self, 'lift', 1);
      setBubbles(ctx, self, mechNum(self, 'bubbles') + 1);
      ctx.api.emit(self, self, 'Bưng nồi!', 'warn.cook_pot');
    } else if (id === 'champ_cook_boil_over') {
      setMech(self, 'lift', 0);
      ctx.api.emit(self, self, 'TRÀO NỒI!', 'boom.cook_pot');
    }
  },
  onHeroCast(ctx, self, hero, summary) {
    if (!castHit(summary.targets, self) || summary.apCost <= 0 || mechNum(self, 'bubbles') <= 0) return;
    const n = (summary.plan.hits.length >= 3 ? 1 : 0) + (summary.plan.element === 'Frost' ? 2 : 0);
    if (!n) return;
    setBubbles(ctx, self, mechNum(self, 'bubbles') - n);
    if (mechNum(self, 'bubbles') > 0) return ctx.api.emit(hero, self, `Hớt bọt: còn ${mechNum(self, 'bubbles')}`, 'cut.cook_pot');
    setMech(self, 'lift', 0);
    openUp(ctx, self, hero, 'CƠM KHÉT!', 'open.cook_pot', 0.2);
  },
  onStaggered(_ctx, self) {
    setMech(self, 'lift', 0);
  },
  onTurnEnd(ctx, self) {
    const last = mechStr(self, 'last');
    if (last === 'champ_cook_boil_over') setBubbles(ctx, self, 0);
    if (last !== 'champ_cook_stir') setBubbles(ctx, self, mechNum(self, 'bubbles') + (tired(self) ? 2 : 1));
  },
});

// =============================================================== 4. ANCHOR CAPTAIN + IRON ANCHOR · Hai Đầu Xích

const CAPTAIN = 'champ_anchor_captain';
const ANCHOR = 'champ_iron_anchor';
const CHAIN_OK = 0.2;

function otherEnd(session: BattleSessionState, self: CombatantRuntime): CombatantRuntime | undefined {
  const want = self.templateId === CAPTAIN ? ANCHOR : CAPTAIN;
  return session.combatants.find((c) => c.side === 'enemy' && c.alive && c.templateId === want);
}

/** Bên ít máu hơn được xích che; bên nhiều máu hơn bị xích kéo căng, chịu đau hơn. */
function chainHit(ctx: HookCtx, self: CombatantRuntime, hit: { mult: number }): void {
  const mate = otherEnd(ctx.session, self);
  if (!mate) return;
  const diff = pct(self) - pct(mate);
  if (diff < -CHAIN_OK) hit.mult *= 0.45;
  else if (diff > CHAIN_OK) hit.mult *= 1.2;
}

function chainHud(session: BattleSessionState, self: CombatantRuntime): MechHud[] {
  const mate = otherEnd(session, self);
  if (!mate) return [tag('Xích đứt', 'không còn bị che', C.gold, 'Đầu kia đã gục. Dứt điểm!', { ready: true })];
  const diff = Math.round((pct(self) - pct(mate)) * 100);
  const label = Math.abs(diff) <= CHAIN_OK * 100 ? 'đều nhau' : diff < 0 ? 'đang được xích che' : 'xích căng, chịu đau';
  return [bar('Lệch xích', Math.abs(diff), 100, Math.abs(diff) <= CHAIN_OK * 100 ? C.sea : C.red, 'Lệch quá 20 thì bên ít máu được che. Đánh bên nhiều máu.', { danger: diff < -20, ready: diff > 20 }),
    tag('Đầu xích', label, C.sea, 'Giữ hai bên mòn đều.')];
}

const CHAIN: Script = {
  tactics: [
    { id: 'champ_anchor_chain_whip', w: 4, tag: 'quick', cd: 1 },
    { id: 'champ_anchor_hook', w: 3, tag: 'chase' },
    { id: 'champ_anchor_swing', w: 2, tag: 'wide', cd: 3 },
  ],
};

const anchorCaptain = champ(CHAIN, 1.35, {
  id: CAPTAIN,
  nameVi: 'Hai Đầu Xích',
  descVi: 'Thuyền trưởng và mỏ neo nối một sợi xích. Máu hai bên lệch quá 20% thì bên ít máu được che. Ông kéo xích cho hai bên bằng nhau.',
  counterVi: 'Đánh bên nhiều máu hơn, chiêu toàn thể mòn cả hai. Hạ một bên khi bên kia còn dưới 35% thì xích giật ngược, bên kia lảo đảo.',
  hud: chainHud,
  planMove(session, self, rng) {
    const mate = otherEnd(session, self);
    if (mate && Math.abs(pct(self) - pct(mate)) > 0.35 && movesSince(self, 'champ_anchor_haul') >= 4) return mv('champ_anchor_haul');
    return finish(session, self, mv(pickTactic(session, self, rng, CHAIN)));
  },
  onMove(ctx, self, move) {
    const mate = otherEnd(ctx.session, self);
    if (baseMoveId(move.moveId) !== 'champ_anchor_haul' || !mate) return;
    const mean = (self.hp + mate.hp) / (self.maxHp + mate.maxHp);
    self.hp = Math.max(1, Math.round(self.maxHp * mean));
    mate.hp = Math.max(1, Math.round(mate.maxHp * mean));
    ctx.api.emit(self, mate, 'Kéo xích', 'shift.anchor_chain');
  },
  planHitTaken: (ctx, self, _hero, hit) => chainHit(ctx, self, hit),
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== ANCHOR) return;
    if (pct(self) < 0.35) return openUp(ctx, self, self, 'XÍCH GIẬT NGƯỢC!', 'open.anchor_snap', 0.4);
    ctx.api.status(self, 'atk_up', 1, 3, self);
    ctx.api.emit(self, self, 'Đứt neo, ông nổi giận', 'fury.anchor_captain');
  },
});

const ironAnchor: EncounterMechanic = {
  id: ANCHOR,
  nameVi: 'Mỏ Neo',
  descVi: 'Đầu kia của sợi xích. Cứ ba lượt thì rơi xuống cả đội.',
  counterVi: 'Giữ máu nó gần với Thuyền trưởng, rồi hạ cả hai sát nhau.',
  hud: chainHud,
  planMove: (_s, self) => mv(mechNum(self, 'step') % 3 === 2 ? 'champ_anchor_drop' : 'champ_anchor_swing'),
  onMove: (_ctx, self) => setMech(self, 'step', mechNum(self, 'step') + 1),
  planHitTaken: (ctx, self, _hero, hit) => chainHit(ctx, self, hit),
  onAllyFall(ctx, self, fallen) {
    if (fallen.templateId !== CAPTAIN || pct(self) >= 0.35) return;
    ctx.api.emit(self, self, 'XÍCH GIẬT NGƯỢC!', 'open.anchor_snap');
    breakBy(ctx, self, 0.4);
  },
};

// =============================================================== 5. HOLLOW CAPTAIN · Than Chuyền Tay

const FUSE = 3;

function dropEmber(ctx: HookCtx, self: CombatantRuntime): void {
  setMech(self, 'holder', '');
  setMech(self, 'fuse', 0);
  setArena(ctx.session, 'ember', 0);
}

const HOLLOW: Script = {
  tactics: [
    { id: 'champ_hollow_greatblade', w: 4, tag: 'heavy', cd: 1 },
    { id: 'champ_hollow_ember_fan', w: 3, tag: 'wide' },
    { id: 'champ_hollow_drag_blade', w: 3, tag: 'chase' },
    { id: 'champ_hollow_last_watch', w: 3, tag: 'heavy', cd: 3, when: (_s, self) => tired(self) },
  ],
};

const hollowCaptain = champ(HOLLOW, 1.35, {
  id: 'champ_hollow_captain',
  nameVi: 'Than Chuyền Tay',
  descVi: 'Trao hòn than cho một người. Ai vừa ra chiêu thì than sang tay người đó. Ba lượt của nó mà than chưa rời đội thì nổ vào người đang cầm.',
  counterVi: 'Người cầm than đỡ, né hoặc phản sạch một đòn thì ném trả vào ngực giáp. Chiêu Thủy của người cầm làm than tắt, người đó được 1 AP.',
  hud(session, self) {
    const h = livingHero(session, mechStr(self, 'holder'));
    if (!h) return [];
    const left = mechNum(self, 'fuse');
    return [note('Than đang ở', h.nameVi, C.fire, 'Người này đỡ hoặc né sạch một đòn để ném trả.', { danger: left <= 1 }),
      pips('Than còn', left, FUSE, C.red, 'Hết thì nổ. Đổi người ra đòn để chuyền.', { danger: left <= 1 })];
  },
  planMove(session, self, rng) {
    const idle = !livingHero(session, mechStr(self, 'holder'));
    if (idle && mechNum(self, 'n') >= 1 && movesSince(self, 'champ_hollow_pass_ember') >= 3) return mv('champ_hollow_pass_ember');
    const x = mv(pickTactic(session, self, rng, HOLLOW));
    const h = livingHero(session, mechStr(self, 'holder'));
    return finish(session, self, h && x.targetScope === 'single' ? { ...x, aimUid: h.unitUid } : x);
  },
  onMove(ctx, self, move) {
    if (baseMoveId(move.moveId) !== 'champ_hollow_pass_ember') return;
    const party = ctx.api.party();
    if (!party.length) return;
    const hero = party[Math.floor(ctx.rng.next() * party.length) % party.length];
    setMech(self, 'holder', hero.unitUid);
    setMech(self, 'fuse', FUSE + 1); // lượt trao không tính
    setArena(ctx.session, 'ember', 1);
    ctx.api.emit(self, hero, 'Cầm than!', 'mark.hollow_ember');
  },
  onParried: (ctx, self, hero, _b, move) => throwBack(ctx, self, hero, move),
  onDodged: (ctx, self, hero, _b, move) => throwBack(ctx, self, hero, move),
  onCountered: (ctx, self, hero, move) => throwBack(ctx, self, hero, move),
  onHeroCast(ctx, self, hero, summary) {
    const holder = livingHero(ctx.session, mechStr(self, 'holder'));
    if (!holder) return;
    if (hero === holder && summary.plan.element === 'Tide') {
      dropEmber(ctx, self);
      ctx.api.addAp(hero, 1);
      return ctx.api.emit(hero, self, 'Than tắt!', 'cut.hollow_ember');
    }
    if (hero === holder) return;
    setMech(self, 'holder', hero.unitUid);
    ctx.api.emit(holder, hero, 'Chuyền than', 'mark.hollow_ember');
  },
  onTurnEnd(ctx, self) {
    const holder = livingHero(ctx.session, mechStr(self, 'holder'));
    if (!holder) return;
    const left = mechNum(self, 'fuse') - 1;
    setMech(self, 'fuse', left);
    if (left > 0) return;
    ctx.api.emit(self, holder, 'THAN NỔ!', 'boom.hollow_ember');
    softDamage(ctx, holder, holder.maxHp * 0.24, self, 'Than nổ');
    dropEmber(ctx, self);
  },
});

function throwBack(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, move: EnemyMovePattern): void {
  if (hero.unitUid !== mechStr(self, 'holder') || !guard.clean(self, hero, move)) return;
  dropEmber(ctx, self);
  ctx.api.damage(self, self.maxHp * 0.04, hero, 'Ném trả than');
  openUp(ctx, self, hero, 'NÉM TRẢ THAN!', 'open.hollow_ember', 0.18);
}

// =============================================================== 6. PATCHWORK GUARDIAN · Miếng Vá

const ELEMENTS: readonly ElementType[] = ['Verdant', 'Frost', 'Solar', 'Tide', 'Pyre', 'Astral'];
const PATCH_MAX = 3;
const patchOf = (self: CombatantRuntime, el: ElementType): number => mechNum(self, `patch_${el}`);
const thickest = (self: CombatantRuntime): ElementType => [...ELEMENTS].sort((a, b) => patchOf(self, b) - patchOf(self, a))[0];

const PATCH: Script = {
  tactics: [
    { id: 'champ_patch_paw', w: 4, tag: 'quick', cd: 1 },
    { id: 'champ_patch_stuffing', w: 3, tag: 'wide' },
    { id: 'champ_patch_hug', w: 3, tag: 'feint' },
    { id: 'champ_patch_tumble', w: 3, tag: 'wide', cd: 3, when: (_s, self) => tired(self) },
  ],
};

const patchworkGuardian = champ(PATCH, 1.35, {
  id: 'champ_patchwork_guardian',
  nameVi: 'Miếng Vá',
  descVi: 'Bị đánh bằng hệ nào thì nó vá dày hệ đó, mỗi lớp giảm 15% sát thương của hệ ấy. Đánh hệ khác thì các miếng vá cũ mỏng đi một lớp.',
  counterVi: 'Đổi người, đổi hệ liên tục. Đánh trúng hệ chưa vá thì rách toạc: đau thêm 20% và mất thế. Phá Thế xé hết miếng vá.',
  hud(_session, self) {
    const worn = ELEMENTS.filter((el) => patchOf(self, el) > 0);
    return [{ nameVi: 'Miếng vá', kind: 'sequence', items: worn.length ? worn.map((el) => `${ELEMENT_VI[el]} ${patchOf(self, el)}`) : ['chưa có'], color: C.night,
      hintVi: 'Đánh bằng hệ không có trong danh sách.', danger: worn.some((el) => patchOf(self, el) >= PATCH_MAX) }];
  },
  planMove(session, self, rng) {
    if (patchOf(self, thickest(self)) >= 2 && movesSince(self, 'champ_patch_sew') >= 5) return mv('champ_patch_sew');
    return finish(session, self, mv(pickTactic(session, self, rng, PATCH)));
  },
  onMove(ctx, self, move) {
    if (baseMoveId(move.moveId) !== 'champ_patch_sew') return;
    const el = thickest(self);
    setMech(self, `patch_${el}`, Math.min(PATCH_MAX, patchOf(self, el) + 1));
    ctx.api.emit(self, self, `Vá dày ${ELEMENT_VI[el]}`, 'guard.patch_sew');
  },
  planHitTaken(_ctx, self, _hero, hit, plan) {
    const n = patchOf(self, plan.element);
    hit.mult *= n > 0 ? 1 - 0.15 * n : mechNum(self, 'sewn') ? 1.2 : 1;
  },
  onHeroCast(ctx, self, hero, summary) {
    if (!castHit(summary.targets, self)) return;
    const el = summary.plan.element;
    const fresh = patchOf(self, el) === 0;
    if (fresh && mechNum(self, 'sewn')) {
      ctx.api.emit(hero, self, 'Rách toạc!', 'crack.patch_tear');
      breakBy(ctx, self, 0.05, hero);
    }
    for (const x of ELEMENTS) setMech(self, `patch_${x}`, x === el ? Math.min(PATCH_MAX, patchOf(self, x) + 1) : Math.max(0, patchOf(self, x) - 1));
    setMech(self, 'sewn', 1);
  },
  onStaggered(ctx, self, by) {
    for (const x of ELEMENTS) setMech(self, `patch_${x}`, 0);
    ctx.api.emit(by, self, 'Bung hết miếng vá!', 'open.patch_burst');
  },
});

// =============================================================== 7. UNDYING LANTERN · Bảy Tim Đèn

const WICKS = ['parry', 'dodge', 'clean', 'basic', 'skill', 'weak', 'care'] as const;
type Wick = (typeof WICKS)[number];
const WICK_VI: Record<Wick, string> = { parry: 'Đỡ', dodge: 'Né', clean: 'Không trúng đòn', basic: 'Đánh thường', skill: 'Chiêu tốn AP', weak: 'Đúng hệ khắc', care: 'Chiêu giúp đội' };
const wickOut = (self: CombatantRuntime, w: Wick): boolean => Boolean(self.mech?.[`wick_${w}`]);
const wicksLit = (self: CombatantRuntime): Wick[] => WICKS.filter((w) => !wickOut(self, w));

function snuff(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, w: Wick): void {
  if (wickOut(self, w) || mechNum(self, 'open')) return;
  setMech(self, `wick_${w}`, true);
  const left = wicksLit(self).length;
  setArena(ctx.session, 'wicks', left);
  if (left > 0) return ctx.api.emit(hero, self, `Tắt tim "${WICK_VI[w]}", còn ${left}`, 'cut.lantern_wick');
  openUp(ctx, self, hero, 'ĐÈN NGUỘI!', 'open.lantern_cold', 0.3);
  for (const x of WICKS) setMech(self, `wick_${x}`, false);
}

const LANTERN: Script = {
  tactics: [
    { id: 'champ_lantern_spark', w: 4, tag: 'chase', cd: 1 },
    { id: 'champ_lantern_flare', w: 3, tag: 'heavy' },
    { id: 'champ_lantern_halo', w: 3, tag: 'wide' },
  ],
};

const undyingLantern = champ(LANTERN, 1.4, {
  id: 'champ_undying_lantern',
  nameVi: 'Bảy Tim Đèn',
  descVi: 'Bảy tim đèn, mỗi tim tắt bằng một việc khác nhau. Càng nhiều tim cháy thì đèn đánh càng đau. Cứ vài lượt nó phun Bảy Ngọn, mỗi tim còn cháy một nhịp.',
  counterVi: 'Nhìn danh sách tim còn cháy rồi làm đủ bảy việc, mỗi việc một lần. Tắt hết thì đèn nguội, chịu đau hơn hai lượt.',
  hud(_session, self) {
    const lit = wicksLit(self);
    return [
      pips('Tim đèn', lit.length, WICKS.length, C.gold, 'Mỗi tim còn cháy là một nhịp Bảy Ngọn.', { danger: lit.length >= 5, ready: lit.length <= 1 }),
      { nameVi: 'Việc còn lại', kind: 'sequence', items: lit.map((w) => WICK_VI[w]), color: C.sand, hintVi: 'Làm một việc trong danh sách để tắt tim đó.' },
    ];
  },
  planMove(session, self, rng) {
    const lit = wicksLit(self).length;
    if (mechNum(self, 'n') >= 2 && movesSince(self, 'champ_lantern_seven') >= 5) return trimBeats(mv('champ_lantern_seven'), Math.max(1, lit), `Cả đội: ${Math.max(1, lit)} ngọn, nhịp đều.`);
    if (lit <= 4 && movesSince(self, 'champ_lantern_trim') >= 5) return mv('champ_lantern_trim');
    return finish(session, self, mv(pickTactic(session, self, rng, LANTERN)));
  },
  onMove(ctx, self, move) {
    const id = baseMoveId(move.moveId);
    if (id === 'champ_lantern_trim') {
      const w = WICKS.find((x) => wickOut(self, x));
      if (!w) return;
      setMech(self, `wick_${w}`, false);
      setArena(ctx.session, 'wicks', wicksLit(self).length);
      ctx.api.emit(self, self, `Thắp lại tim "${WICK_VI[w]}"`, 'warn.lantern_trim');
    } else if (id === 'champ_lantern_seven') ctx.api.emit(self, self, 'BẢY NGỌN!', 'boom.lantern_seven');
  },
  planOutgoing(_ctx, self, _hero, plan) {
    plan.mult *= 0.86 + 0.035 * wicksLit(self).length;
  },
  onParried(ctx, self, hero, _beatIdx, move) {
    snuff(ctx, self, hero, 'parry');
    if (guard.clean(self, hero, move)) snuff(ctx, self, hero, 'clean');
  },
  onDodged(ctx, self, hero, _beatIdx, move) {
    snuff(ctx, self, hero, 'dodge');
    if (guard.clean(self, hero, move)) snuff(ctx, self, hero, 'clean');
  },
  onHeroCast(ctx, self, hero, summary: CastSummary) {
    const scope = summary.plan.targetScope;
    if (scope !== 'single_enemy' && scope !== 'all_enemies') return snuff(ctx, self, hero, 'care');
    if (!castHit(summary.targets, self)) return;
    snuff(ctx, self, hero, summary.apCost > 0 ? 'skill' : 'basic');
    if (castAffinity(summary.plan.element, self) === 'weak') snuff(ctx, self, hero, 'weak');
  },
  onStaggered(ctx, self, by) {
    const w = wicksLit(self)[0];
    if (w && wicksLit(self).length > 1) snuff(ctx, self, by, w);
    setQueue(self, []);
  },
});

export const CHAMPION_MECHANICS: readonly EncounterMechanic[] = [
  strawSentinel, frostPostmaster, sunpotCook, anchorCaptain, ironAnchor, hollowCaptain, patchworkGuardian, undyingLantern,
];

/** Con Quán Quân còn sống trong trận (để HUD và test tìm nhanh). */
export function championUnit(session: BattleSessionState): CombatantRuntime | undefined {
  const first = session.combatants.find((c) => c.side === 'enemy' && c.templateId.startsWith('champ_'));
  return first && byUid(session, first.unitUid);
}
