/**
 * Luật nhỏ riêng của 20 Quái Gác Cổng (khoá theo `archetype`).
 * Đòn thường và Tuyệt Kỹ đặc trưng (phản bằng W) vẫn do `monster-moves.ts` và AI chọn; ở đây chỉ thêm luật và vài đòn gắn với luật.
 */

import type { EncounterMechanic, HookCtx } from './combat-hooks';
import {
  C, ELEMENT_VI, breakBy, castAffinity, castHit, foeHeal, guard, livingHero, livingParty, mechNum, mechStr, note, otherFoes, pct, pips,
  setMech, softDamage, stance, strike, tag, weakestHero, withFury,
} from './boss-mechanics-kit';
import type { CombatantRuntime, ElementType } from './types';

const gate = (mech: EncounterMechanic, start = 14): EncounterMechanic => withFury({ start, nameVi: 'Sốt Ruột' }, mech);

/** Giảm dần một bộ đếm tới 0. */
function tick(self: CombatantRuntime, key: string): void {
  const n = mechNum(self, key);
  if (n > 0) setMech(self, key, n - 1);
}

// =============================================================== VÙNG I

/** Đà: mỗi đòn trúng thêm đà, bị đỡ trọn thì vấp ngã. */
const meadowStag = gate({
  id: 'meadow_stag',
  nameVi: 'Đà Húc',
  descVi: 'Mỗi lượt đánh trúng thì thêm một nấc đà, húc càng đau.',
  counterVi: 'Đỡ một nhịp mất một nấc. Đỡ trọn đòn thì nó vấp ngã, mất sạch đà.',
  hud: (_s, self) => [pips('Đà', mechNum(self, 'mom'), 3, C.green, 'Đỡ trọn một đòn để nó vấp ngã.', { danger: mechNum(self, 'mom') >= 3 })],
  onMove: (_ctx, self) => guard.reset(self),
  planOutgoing(_ctx, self, _hero, plan) {
    plan.mult *= 1 + 0.2 * mechNum(self, 'mom');
  },
  onLanded: (_ctx, self, hero) => void guard.add(self, 'h', hero),
  onParried(ctx, self, hero, _b, move) {
    guard.add(self, 'p', hero);
    tick(self, 'mom');
    if (!guard.fullParry(self, hero, move)) return;
    setMech(self, 'mom', 0);
    ctx.api.emit(hero, self, 'VẤP NGÃ!', 'open.stag_trip');
    breakBy(ctx, self, 0.18, hero);
    ctx.api.status(self, 'slow', 1, 2, hero);
  },
  onTurnEnd(ctx, self) {
    if (!guard.total(self, 'h')) return;
    const n = Math.min(3, mechNum(self, 'mom') + 1);
    setMech(self, 'mom', n);
    if (n === 3) ctx.api.emit(self, self, 'Đủ đà!', 'warn.stag_run');
  },
});

/** Rêu: còn lính thì mọc rêu dày, chiêu Hỏa đốt sạch. */
const mossSentinel = gate({
  id: 'moss_sentinel',
  nameVi: 'Áo Rêu',
  descVi: 'Còn lính bên cạnh thì mỗi lượt mọc thêm một lớp rêu che thân.',
  counterVi: 'Chiêu Hỏa đốt sạch rêu. Hạ lính thì rêu thôi mọc.',
  hud: (_s, self) => [pips('Lớp rêu', mechNum(self, 'moss'), 3, C.green, 'Chiêu Hỏa đốt sạch rêu.', { ready: mechNum(self, 'moss') === 0 })],
  onTurnStart(ctx, self) {
    if (!otherFoes(ctx.session, self).length || mechNum(self, 'moss') >= 3) return;
    setMech(self, 'moss', mechNum(self, 'moss') + 1);
    ctx.api.emit(self, self, 'Mọc rêu', 'guard.moss_coat');
  },
  planHitTaken(_ctx, self, _hero, hit) {
    hit.mult *= 1 - 0.17 * mechNum(self, 'moss');
  },
  onHeroCast(ctx, self, hero, sum) {
    if (sum.plan.element !== 'Pyre' || !castHit(sum.targets, self) || !mechNum(self, 'moss')) return;
    setMech(self, 'moss', 0);
    ctx.api.emit(hero, self, 'Cháy rêu!', 'crack.moss_burn');
    breakBy(ctx, self, 0.12, hero);
  },
});

/** Đánh hơi: bám một con mồi, con mồi né trọn thì mất dấu. */
const galeWolf = gate({
  id: 'gale_wolf',
  nameVi: 'Đánh Hơi',
  descVi: 'Bám theo người yếu nhất, cắn người đó đau hơn.',
  counterVi: 'Người bị bám né trọn một đòn thì sói mất dấu, chịu đau hơn một lượt. Khiêu Khích cũng kéo được nó.',
  hud(session, self) {
    const prey = livingHero(session, mechStr(self, 'prey'));
    if (mechNum(self, 'lost')) return [tag('Mất dấu', 'chịu đau hơn', C.gold, 'Đánh ngay!', { ready: true })];
    return [note('Con mồi', prey?.nameVi ?? 'chưa có', C.red, 'Người này né trọn một đòn để sói mất dấu.', { danger: Boolean(prey) })];
  },
  planMove(session, self, rng) {
    const prey = livingHero(session, mechStr(self, 'prey'));
    if (!prey || rng.next() > 0.6) return undefined;
    return strike('gale_wolf_hunt', 'Vồ Con Mồi', 'Ba nhịp vồ vào con mồi.', [420, 700, 1120], 1.35, { aimUid: prey.unitUid, anim: 'dash' });
  },
  onTurnStart(ctx, self) {
    tick(self, 'lost');
    if (livingHero(ctx.session, mechStr(self, 'prey')) || mechNum(self, 'lost')) return;
    const prey = weakestHero(ctx.session);
    if (!prey) return;
    setMech(self, 'prey', prey.unitUid);
    ctx.api.emit(self, prey, 'Bị đánh hơi', 'mark.wolf_prey');
  },
  onMove: (_ctx, self) => guard.reset(self),
  planOutgoing(_ctx, self, hero, plan) {
    if (hero.unitUid === mechStr(self, 'prey')) plan.mult *= 1.25;
  },
  onDodged(ctx, self, hero, _b, move) {
    guard.add(self, 'd', hero);
    if (hero.unitUid !== mechStr(self, 'prey') || guard.of(self, 'd', hero) < (move.specialFrom ?? move.hitBeatsMs.length)) return;
    setMech(self, 'prey', '');
    setMech(self, 'lost', 2);
    ctx.api.emit(hero, self, 'MẤT DẤU!', 'open.wolf_lost');
  },
  planHitTaken(_ctx, self, _hero, hit) {
    if (mechNum(self, 'lost')) hit.mult *= 1.3;
  },
});

// =============================================================== VÙNG II

/** Lõi lạnh: bị đánh thì tích lạnh, đủ thì nổ lạnh; Hỏa làm tan. */
const frostGolem = gate({
  id: 'frost_golem',
  nameVi: 'Lõi Lạnh',
  descVi: 'Mỗi chiêu đánh trúng làm lõi lạnh thêm. Đủ bốn nấc thì nổ giá rét cả đội.',
  counterVi: 'Chiêu Hỏa làm tan hai nấc. Phá Thế làm tan hết.',
  hud: (_s, self) => [pips('Lõi lạnh', mechNum(self, 'core'), 4, C.ice, 'Đầy thì nổ. Chiêu Hỏa làm tan hai nấc.', { danger: mechNum(self, 'core') >= 4 })],
  planMove: (_s, self) => mechNum(self, 'core') >= 4
    ? strike('frost_golem_burst', 'Nổ Giá Rét', 'Cả đội: một nhịp nặng, rất trễ.', [940], 1.35, { targetScope: 'all', beamStyle: 'wave', anim: 'slam', applies: [{ status: 'frostbite', stacks: 2, turns: 3 }] })
    : undefined,
  onMove(ctx, self, move) {
    if (move.moveId !== 'frost_golem_burst') return;
    setMech(self, 'core', 0);
    ctx.api.emit(self, self, 'NỔ GIÁ RÉT!', 'boom.golem_burst');
  },
  onHeroCast(ctx, self, hero, sum) {
    if (!castHit(sum.targets, self)) return;
    const fire = sum.plan.element === 'Pyre';
    const n = Math.max(0, Math.min(4, mechNum(self, 'core') + (fire ? -2 : 1)));
    if (n === mechNum(self, 'core')) return;
    setMech(self, 'core', n);
    if (fire) ctx.api.emit(hero, self, 'Tan lạnh', 'crack.golem_melt');
    else if (n === 4) ctx.api.emit(self, self, 'Lõi sắp nổ!', 'warn.golem_core');
  },
  onStaggered: (_ctx, self) => setMech(self, 'core', 0),
});

/** Ẩn tuyết: còn đồng bọn thì ẩn sau khi đánh rồi phục kích. */
const snowProwler = gate({
  id: 'snow_prowler',
  nameVi: 'Ẩn Tuyết',
  descVi: 'Còn đồng bọn thì ẩn vào tuyết sau mỗi đòn, rồi phục kích rất đau.',
  counterVi: 'Đỡ hoặc né cú phục kích thì nó lộ hẳn, chịu đau hơn. Hạ hết lính thì nó hết chỗ ẩn.',
  hud: (_s, self) => self.untargetable ? [note('Ẩn mình', 'sắp phục kích', C.gray, 'Đỡ hoặc né một nhịp rất trễ.', { danger: true })]
    : mechNum(self, 'bare') ? [tag('Lộ hẳn', 'chịu đau hơn', C.gold, 'Đánh ngay!', { ready: true })] : [],
  planMove: (_s, self) => self.untargetable
    ? strike('snow_prowler_ambush', 'Phục Kích Tuyết', 'Từ trong tuyết lao ra: một nhịp rất trễ.', [1020], 1.55, { aim: 'lowest_hp', anim: 'leap' })
    : undefined,
  onTurnStart: (_ctx, self) => tick(self, 'bare'),
  onMove(ctx, self) {
    guard.reset(self);
    if (!self.untargetable) return;
    self.untargetable = false;
    setMech(self, 'ambush', 1);
    ctx.api.emit(self, self, 'Lao ra!', 'show.prowler_ambush');
  },
  onParried: (_ctx, self, hero) => void guard.add(self, 'p', hero),
  onDodged: (_ctx, self, hero) => void guard.add(self, 'd', hero),
  planHitTaken(_ctx, self, _hero, hit) {
    if (self.untargetable) hit.mult *= 0.3;
    else if (mechNum(self, 'bare')) hit.mult *= 1.35;
  },
  onStaggered: (_ctx, self) => { self.untargetable = false; },
  onAllyFall(ctx, self) {
    if (!self.untargetable || otherFoes(ctx.session, self).length) return;
    self.untargetable = false;
    ctx.api.emit(self, self, 'Hết chỗ ẩn!', 'show.prowler_bare');
  },
  onTurnEnd(ctx, self) {
    if (!self.alive) return;
    if (mechNum(self, 'ambush')) {
      setMech(self, 'ambush', 0);
      if (guard.total(self, 'p') + guard.total(self, 'd') > 0) {
        setMech(self, 'bare', 2);
        ctx.api.emit(self, self, 'LỘ HẲN!', 'open.prowler_bare');
      }
      return;
    }
    if (mechNum(self, 'bare') || !otherFoes(ctx.session, self).some((f) => !f.untargetable)) return;
    self.untargetable = true;
    ctx.api.emit(self, self, 'Ẩn vào tuyết', 'hide.prowler_snow');
  },
});

/** Cắm thương: mỗi lượt thêm một ngọn, đủ ba thì phóng loạt. */
const glacierLancer = gate({
  id: 'glacier_lancer',
  nameVi: 'Cắm Thương',
  descVi: 'Mỗi lượt đúc thêm một ngọn thương băng. Đủ ba ngọn thì phóng loạt cả đội.',
  counterVi: 'Một chiêu có hai nhịp hoàn hảo sẽ bẻ gãy một ngọn. Phá Thế bẻ hết.',
  hud: (_s, self) => [pips('Ngọn thương', mechNum(self, 'spears'), 3, C.ice, 'Đánh hai nhịp hoàn hảo trong một chiêu để bẻ một ngọn.', { danger: mechNum(self, 'spears') >= 3 })],
  planMove: (_s, self) => mechNum(self, 'spears') >= 3
    ? strike('glacier_lancer_volley', 'Loạt Thương Băng', 'Cả đội: ba ngọn thương, nhịp đều.', [520, 820, 1120], 1.35, { targetScope: 'all', beamStyle: 'ray', anim: 'barrage' })
    : undefined,
  onMove(ctx, self, move) {
    if (move.moveId !== 'glacier_lancer_volley') return;
    setMech(self, 'spears', -1);
    ctx.api.emit(self, self, 'Phóng loạt!', 'boom.lancer_volley');
  },
  onHeroCast(ctx, self, hero, sum) {
    if (sum.perfects < 2 || !castHit(sum.targets, self) || mechNum(self, 'spears') <= 0) return;
    tick(self, 'spears');
    ctx.api.emit(hero, self, 'Gãy thương!', 'crack.lancer_spear');
  },
  onStaggered: (_ctx, self) => setMech(self, 'spears', 0),
  onTurnEnd(ctx, self) {
    const n = Math.min(3, mechNum(self, 'spears') + 1);
    setMech(self, 'spears', n);
    if (n === 3) ctx.api.emit(self, self, 'Đủ ba ngọn!', 'warn.lancer_ready');
  },
});

// =============================================================== VÙNG III

/** Nọc hẹn giờ: trúng đòn thì nọc phát sau hai lượt, đỡ được đòn của nó là hết. */
const duneScorpio = gate({
  id: 'dune_scorpio',
  nameVi: 'Nọc Hẹn Giờ',
  descVi: 'Ai trúng đòn sẽ dính nọc. Sau hai lượt của bọ cạp, nọc phát tác.',
  counterVi: 'Người dính nọc đỡ được một nhịp của nó thì hết nọc. Đang có Tái Sinh thì nọc không phát. Phá Thế xóa hết nọc.',
  hud(session, self) {
    const items = livingParty(session).filter((h) => mechNum(self, `v:${h.unitUid}`) > 0).map((h) => `${h.nameVi} ${mechNum(self, `v:${h.unitUid}`)}`);
    return items.length ? [{ nameVi: 'Nọc', kind: 'sequence', items, color: C.green, hintVi: 'Đỡ một nhịp của bọ cạp để giải nọc.', danger: items.some((x) => x.endsWith(' 1')) }] : [];
  },
  onTurnStart(ctx, self) {
    for (const h of ctx.api.party()) {
      const k = `v:${h.unitUid}`;
      const n = mechNum(self, k);
      if (n <= 0) continue;
      setMech(self, k, n - 1);
      if (n > 1) continue;
      if (ctx.api.stacks(h, 'regen') > 0) ctx.api.emit(self, h, 'Kháng nọc', 'cut.scorpio_resist');
      else {
        ctx.api.emit(self, h, 'Nọc phát!', 'hurt.scorpio_venom');
        softDamage(ctx, h, h.maxHp * 0.13, self, 'Nọc');
      }
    }
  },
  onLanded(ctx, self, hero) {
    const k = `v:${hero.unitUid}`;
    if (mechNum(self, k) > 0) return;
    setMech(self, k, 2);
    ctx.api.emit(self, hero, 'Dính nọc', 'mark.scorpio_venom');
  },
  onParried(ctx, self, hero) {
    const k = `v:${hero.unitUid}`;
    if (mechNum(self, k) <= 0) return;
    setMech(self, k, 0);
    ctx.api.emit(hero, hero, 'Giải nọc', 'cut.scorpio_venom');
  },
  onStaggered(_ctx, self) {
    for (const k of Object.keys(self.mech ?? {})) if (k.startsWith('v:')) delete self.mech![k];
  },
});

/** Đĩa mặt trời: ngày thì đánh đau và mềm, đêm thì cứng và hồi. */
const sunUshabti = gate({
  id: 'sun_ushabti',
  nameVi: 'Đĩa Mặt Trời',
  descVi: 'Mỗi lượt đổi thế. Ngày: đánh đau, thân mềm. Đêm: đánh nhẹ, thân cứng, hồi máu.',
  counterVi: 'Dồn chiêu mạnh lúc Ngày. Lúc Đêm thì giữ AP, hoặc dùng chiêu Băng để dập đĩa về Ngày.',
  hud: (_s, self) => [tag('Đĩa mặt trời', mechNum(self, 'night') ? 'Đêm: thân cứng' : 'Ngày: thân mềm', C.sand, 'Dồn chiêu mạnh lúc Ngày.', { ready: !mechNum(self, 'night') })],
  onTurnStart(ctx, self) {
    if (mechNum(self, 'night')) foeHeal(ctx, self, 0.025, self);
  },
  planOutgoing(_ctx, self, _hero, plan) {
    plan.mult *= mechNum(self, 'night') ? 0.75 : 1.25;
  },
  planHitTaken(_ctx, self, _hero, hit) {
    hit.mult *= mechNum(self, 'night') ? 0.65 : 1.25;
  },
  onHeroCast(ctx, self, hero, sum) {
    if (!mechNum(self, 'night') || sum.plan.element !== 'Frost' || !castHit(sum.targets, self)) return;
    setMech(self, 'night', 0);
    ctx.api.emit(hero, self, 'Dập về Ngày!', 'cut.ushabti_disc');
  },
  onTurnEnd(ctx, self) {
    setMech(self, 'night', mechNum(self, 'night') ? 0 : 1);
    ctx.api.emit(self, self, mechNum(self, 'night') ? 'Đêm' : 'Ngày', 'shift.ushabti_disc');
  },
});

/** Ảo ảnh: hai ảo ảnh đỡ hai chiêu đơn, chiêu toàn thể quét sạch. */
const mirageRaider = gate({
  id: 'mirage_raider',
  nameVi: 'Ảo Ảnh',
  descVi: 'Hai ảo ảnh. Chiêu đơn mục tiêu đánh nhầm ảo ảnh nên rất nhẹ.',
  counterVi: 'Chiêu toàn thể quét sạch ảo ảnh. Đỡ trọn một đòn cũng làm tan. Mỗi chiêu đơn mất một ảo ảnh.',
  hud: (_s, self) => [pips('Ảo ảnh', mechNum(self, 'img'), 2, C.sand, 'Chiêu toàn thể quét sạch ảo ảnh.', { ready: mechNum(self, 'img') === 0 })],
  onBattleStart: (_ctx, self) => setMech(self, 'img', 2),
  onMove: (_ctx, self) => guard.reset(self),
  onParried(ctx, self, hero, _b, move) {
    guard.add(self, 'p', hero);
    if (guard.fullParry(self, hero, move) && mechNum(self, 'img')) {
      setMech(self, 'img', 0);
      ctx.api.emit(hero, self, 'Tan ảo ảnh!', 'cut.mirage_parry');
    }
  },
  planHitTaken(_ctx, self, _hero, hit, plan) {
    if (mechNum(self, 'img') > 0 && plan.targetScope === 'single_enemy') hit.mult *= 0.35;
  },
  onHeroCast(ctx, self, hero, sum) {
    if (!castHit(sum.targets, self) || !mechNum(self, 'img')) return;
    setMech(self, 'img', sum.plan.targetScope === 'all_enemies' ? 0 : mechNum(self, 'img') - 1);
    ctx.api.emit(hero, self, sum.plan.targetScope === 'all_enemies' ? 'Quét sạch ảo ảnh!' : 'Đánh nhầm ảo ảnh', 'crack.mirage_image');
  },
  onTurnEnd(ctx, self) {
    const n = mechNum(self, 'wait') + 1;
    setMech(self, 'wait', n % 3);
    if (n < 3) return;
    setMech(self, 'img', 2);
    ctx.api.emit(self, self, 'Tạo ảo ảnh', 'guard.mirage_image');
  },
});

// =============================================================== VÙNG IV

/** Siết: quấn một người, càng lâu càng đau. */
const abyssSerpent = gate({
  id: 'abyss_serpent',
  nameVi: 'Siết',
  descVi: 'Đánh trúng ai thì quấn người đó. Mỗi lượt siết mạnh hơn, tối đa ba lượt.',
  counterVi: 'Người bị quấn đánh một nhịp hoàn hảo vào nó, hoặc ai đó dùng chiêu Mộc, hoặc Phá Thế, là thoát.',
  hud(session, self) {
    const h = livingHero(session, mechStr(self, 'coil'));
    return h ? [pips(`Siết ${h.nameVi}`, mechNum(self, 'sq'), 3, C.sea, 'Người bị quấn đánh một nhịp hoàn hảo để thoát.', { danger: true })] : [];
  },
  onTurnStart(ctx, self) {
    const h = livingHero(ctx.session, mechStr(self, 'coil'));
    if (!h) return setMech(self, 'coil', '');
    const n = mechNum(self, 'sq') + 1;
    setMech(self, 'sq', n);
    ctx.api.emit(self, h, 'Siết!', 'hurt.serpent_coil');
    softDamage(ctx, h, h.maxHp * 0.04 * n, self, 'Siết');
    if (n >= 3) setMech(self, 'coil', '');
  },
  onLanded(ctx, self, hero) {
    if (mechStr(self, 'coil') || mechNum(self, 'coilWait') > 0) return;
    setMech(self, 'coil', hero.unitUid);
    setMech(self, 'sq', 0);
    setMech(self, 'coilWait', 3);
    ctx.api.emit(self, hero, 'Bị quấn', 'mark.serpent_coil');
  },
  onHitTaken(ctx, self, hero, r) {
    if (r.grade === 'perfect' && hero.unitUid === mechStr(self, 'coil')) uncoil(ctx, self, hero);
  },
  onHeroCast(ctx, self, hero, sum) {
    if (sum.plan.element === 'Verdant' && castHit(sum.targets, self)) uncoil(ctx, self, hero);
  },
  onStaggered: (ctx, self, by) => uncoil(ctx, self, by),
  onTurnEnd: (_ctx, self) => tick(self, 'coilWait'),
});

function uncoil(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime): void {
  if (!mechStr(self, 'coil')) return;
  setMech(self, 'coil', '');
  ctx.api.emit(by, self, 'Thoát!', 'cut.serpent_coil');
  breakBy(ctx, self, 0.08, by);
}

/** Vỏ sò: bị gõ ba nhịp thì đóng vỏ tới lượt nó. */
const coralWarden = gate({
  id: 'coral_warden',
  nameVi: 'Vỏ Sò',
  descVi: 'Bị đánh trúng ba nhịp thì đóng vỏ, gần như không đau cho tới lượt nó.',
  counterVi: 'Dùng ít nhịp mà nặng. Chiêu Mộc cạy được vỏ và không làm nó giật mình.',
  hud: (_s, self) => [mechNum(self, 'shut') ? tag('Vỏ sò', 'đang đóng', C.gray, 'Chờ tới lượt nó, hoặc dùng chiêu Mộc để cạy.')
    : pips('Giật mình', mechNum(self, 'tap'), 3, C.sea, 'Ba nhịp trúng là đóng vỏ. Dùng chiêu ít nhịp.', { danger: mechNum(self, 'tap') >= 2 })],
  onTurnStart(ctx, self) {
    if (mechNum(self, 'shut')) ctx.api.emit(self, self, 'Mở vỏ', 'shift.coral_open');
    setMech(self, 'shut', 0);
    setMech(self, 'tap', 0);
  },
  planHitTaken(_ctx, self, _hero, hit, plan) {
    if (mechNum(self, 'shut') && plan.element !== 'Verdant') hit.mult *= 0.35;
  },
  onHitTaken(ctx, self, hero, _r, plan) {
    if (plan.element === 'Verdant') {
      if (!mechNum(self, 'shut')) return;
      setMech(self, 'shut', 0);
      setMech(self, 'tap', 0);
      ctx.api.emit(hero, self, 'Cạy vỏ!', 'crack.coral_pry');
      return;
    }
    if (mechNum(self, 'shut') || self.staggerTurns > 0) return;
    const n = mechNum(self, 'tap') + 1;
    setMech(self, 'tap', n);
    if (n < 3) return;
    setMech(self, 'shut', 1);
    ctx.api.emit(self, self, 'Đóng vỏ!', 'guard.coral_shut');
  },
  onStaggered(_ctx, self) {
    setMech(self, 'shut', 0);
    setMech(self, 'tap', 0);
  },
});

/** Cuỗm sức: cướp AP, đủ bốn thì quật loạn; Phá Thế trả lại. */
const krakenSpawn = gate({
  id: 'kraken_spawn',
  nameVi: 'Cuỗm Sức',
  descVi: 'Mỗi đòn trúng cướp 1 AP (tối đa hai mỗi lượt). Đủ bốn thì quật loạn cả đội.',
  counterVi: 'Đỡ trọn đòn để giật lại 1 AP. Phá Thế trả lại hết cho cả đội.',
  hud: (_s, self) => [pips('AP bị cuỗm', mechNum(self, 'loot'), 4, C.sea, 'Đủ bốn thì quật loạn. Phá Thế để lấy lại.', { danger: mechNum(self, 'loot') >= 4 })],
  planMove: (_s, self) => mechNum(self, 'loot') >= 4
    ? strike('kraken_spawn_frenzy', 'Quật Loạn', 'Cả đội: bốn vòi, hai nhanh hai chậm.', [440, 680, 1080, 1480], 1.5, { targetScope: 'all', beamStyle: 'wave', anim: 'spin' })
    : undefined,
  onMove(_ctx, self, move) {
    guard.reset(self);
    if (move.moveId === 'kraken_spawn_frenzy') setMech(self, 'loot', 0);
  },
  onLanded(ctx, self, hero, _d, move) {
    if (move.moveId === 'kraken_spawn_frenzy' || guard.total(self, 'h') >= 2 || hero.ap <= 0) return;
    guard.add(self, 'h', hero);
    ctx.api.addAp(hero, -1);
    setMech(self, 'loot', Math.min(4, mechNum(self, 'loot') + 1));
    ctx.api.emit(self, hero, 'Mất 1 AP', 'steal.kraken_ap');
  },
  onParried(ctx, self, hero, _b, move) {
    guard.add(self, 'p', hero);
    if (!guard.fullParry(self, hero, move) || mechNum(self, 'loot') <= 0) return;
    tick(self, 'loot');
    ctx.api.addAp(hero, 1);
    ctx.api.emit(hero, hero, 'Giật lại AP', 'cut.kraken_ap');
  },
  onStaggered(ctx, self, by) {
    const n = mechNum(self, 'loot');
    if (n <= 0) return;
    setMech(self, 'loot', 0);
    for (const h of ctx.api.party()) ctx.api.addAp(h, Math.max(1, Math.round(n / 2)));
    ctx.api.emit(by, self, 'Nhả hết AP!', 'open.kraken_drop');
  },
});

// =============================================================== VÙNG V

/** Van xả: khóa van rồi nổ; đánh đủ mạnh trong một lượt thì bật van. */
const magmaAutomaton = gate({
  id: 'magma_automaton',
  nameVi: 'Van Xả',
  descVi: 'Cứ ba lượt thì khóa van dồn hơi, lượt sau nổ hơi cả đội.',
  counterVi: 'Trong lúc van khóa, gây đủ 8% máu của nó hoặc dùng hai chiêu Thủy để bật van. Van bật thì nó mất thế.',
  hud: (_s, self) => mechNum(self, 'seal') ? [{ nameVi: 'Van khóa', kind: 'bar', value: mechNum(self, 'acc'), max: Math.round(self.maxHp * 0.08), color: C.fire, hintVi: 'Đánh đầy thanh để bật van, nếu không nó nổ hơi.', danger: true }]
    : [pips('Dồn hơi', mechNum(self, 'step') % 3, 3, C.fire, 'Đầy thì khóa van.')],
  planMove(_s, self) {
    if (mechNum(self, 'seal')) return strike('magma_automaton_blast', 'Nổ Hơi', 'Cả đội: một nhịp rất nặng.', [960], 1.7, { targetScope: 'all', beamStyle: 'meteor', anim: 'slam' });
    if (mechNum(self, 'step') % 3 === 2) return stance('magma_automaton_seal', 'Khóa Van', 'Dồn hơi. Đánh đủ mạnh để bật van!');
    return undefined;
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'seal', 0);
    if (move.moveId === 'magma_automaton_seal') {
      setMech(self, 'seal', 1);
      setMech(self, 'acc', 0);
      ctx.api.emit(self, self, 'KHÓA VAN!', 'warn.automaton_seal');
    } else if (move.moveId === 'magma_automaton_blast') ctx.api.emit(self, self, 'NỔ HƠI!', 'boom.automaton_blast');
  },
  onHitTaken(ctx, self, hero, r) {
    if (mechNum(self, 'seal')) popValve(ctx, self, hero, r.dealt);
  },
  onHeroCast(ctx, self, hero, sum) {
    if (mechNum(self, 'seal') && sum.plan.element === 'Tide' && castHit(sum.targets, self)) popValve(ctx, self, hero, self.maxHp * 0.04);
  },
  onStaggered: (_ctx, self) => setMech(self, 'seal', 0),
});

function popValve(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime, n: number): void {
  const acc = mechNum(self, 'acc') + n;
  setMech(self, 'acc', Math.round(acc));
  if (acc < self.maxHp * 0.08) return;
  setMech(self, 'seal', 0);
  ctx.api.emit(by, self, 'BẬT VAN!', 'open.automaton_valve');
  breakBy(ctx, self, 0.35, by);
}

/** Bay lượn: bay lên thì chỉ nhịp hoàn hảo mới tới, đỡ cú bổ nhào thì rơi. */
const cinderDrake = gate({
  id: 'cinder_drake',
  nameVi: 'Bay Lượn',
  descVi: 'Cứ ba lượt thì bay lên rồi bổ nhào. Đang bay, chỉ nhịp hoàn hảo mới đánh đủ đau.',
  counterVi: 'Đỡ cú bổ nhào thì nó rơi, mất thế nặng. Né cũng an toàn nhưng nó đáp êm.',
  hud: (_s, self) => mechNum(self, 'air') ? [note('Đang bay', 'sắp bổ nhào', C.fire, 'Đánh nhịp hoàn hảo. Đỡ cú bổ nhào để nó rơi.', { danger: true })] : [],
  planMove(_s, self) {
    if (mechNum(self, 'air')) return strike('cinder_drake_dive', 'Bổ Nhào Lửa', 'Một nhịp rất nặng, rất trễ. Đỡ được thì nó rơi!', [1040], 1.8, { aim: 'highest_atk', beamStyle: 'meteor', anim: 'leap', applies: [{ status: 'burn', stacks: 2, turns: 3 }] });
    if (mechNum(self, 'step') % 3 === 2) return stance('cinder_drake_rise', 'Cất Cánh', 'Bay lên cao. Lượt sau bổ nhào!');
    return undefined;
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    if (move.moveId === 'cinder_drake_rise') {
      setMech(self, 'air', 1);
      ctx.api.emit(self, self, 'CẤT CÁNH!', 'shift.drake_rise');
    } else setMech(self, 'air', 0);
  },
  onParried(ctx, self, hero, _b, move) {
    if (move.moveId !== 'cinder_drake_dive') return;
    ctx.api.emit(hero, self, 'RƠI!', 'open.drake_crash');
    breakBy(ctx, self, 0.4, hero);
    ctx.api.status(self, 'vuln', 1, 2, hero);
  },
  planHitTaken(_ctx, self, _hero, hit) {
    if (mechNum(self, 'air') && hit.grade !== 'perfect') hit.mult *= 0.5;
  },
  onStaggered: (_ctx, self) => setMech(self, 'air', 0),
});

/** Án tử: tuyên án người yếu nhất, hồi máu người đó là án không thành. */
const forgeExecutioner = gate({
  id: 'forge_executioner',
  nameVi: 'Án Tử',
  descVi: 'Cứ bốn lượt thì tuyên án người yếu máu nhất, lượt sau chém một nhát rất nặng.',
  counterVi: 'Hồi người bị tuyên án lên trên 70% máu thì án không thành, đao phủ mất thế. Đỡ, né hoặc Khiêu Khích cũng thoát.',
  hud(session, self) {
    const h = livingHero(session, mechStr(self, 'doom'));
    return h ? [{ nameVi: `Án tử: ${h.nameVi}`, kind: 'bar', value: Math.round(pct(h) * 100), max: 70, color: C.red, hintVi: 'Hồi người này lên trên 70% máu để xóa án.', danger: pct(h) < 0.7, ready: pct(h) >= 0.7 }] : [];
  },
  planMove(session, self) {
    const h = livingHero(session, mechStr(self, 'doom'));
    if (h && pct(h) >= 0.7) return stance('forge_executioner_stumble', 'Án Không Thành', 'Người bị tuyên án đã khỏe lại. Đao phủ lúng túng!');
    if (h) return strike('forge_executioner_execute', 'Hành Quyết', 'Một nhát rất nặng, rất trễ vào người bị tuyên án.', [1120], 2.1, { aimUid: h.unitUid, beamStyle: 'meteor', anim: 'leap' });
    if (mechNum(self, 'step') % 4 === 3) return stance('forge_executioner_sentence', 'Tuyên Án', 'Nhắm người yếu máu nhất. Hãy hồi máu cho người đó!');
    return undefined;
  },
  onMove(ctx, self, move) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    setMech(self, 'doom', '');
    if (move.moveId === 'forge_executioner_sentence') {
      const h = weakestHero(ctx.session);
      if (!h) return;
      setMech(self, 'doom', h.unitUid);
      ctx.api.emit(self, h, 'BỊ TUYÊN ÁN', 'mark.executioner_doom');
    } else if (move.moveId === 'forge_executioner_stumble') {
      ctx.api.emit(self, self, 'ÁN KHÔNG THÀNH!', 'open.executioner_stumble');
      breakBy(ctx, self, 0.35);
    }
  },
});

// =============================================================== VÙNG VI

/** Đọc thói quen: hay đỡ thì ra đòn trễ, hay né thì ra đòn kép; làm khác đi thì nó đoán sai. */
const nightStalker = gate({
  id: 'night_stalker',
  nameVi: 'Đọc Thói Quen',
  descVi: 'Nhớ cách đội phòng thủ lần trước. Hay đỡ thì nó chém thật trễ, hay né thì nó chém ba nhịp lệch.',
  counterVi: 'Đổi cách phòng thủ: nó rình kẻ đỡ thì hãy né, rình kẻ né thì hãy đỡ. Đoán sai là nó hở sườn.',
  hud(_s, self) {
    if (mechNum(self, 'miss')) return [tag('Đoán sai', 'chịu đau hơn', C.gold, 'Đánh ngay!', { ready: true })];
    const r = mechStr(self, 'read');
    return r ? [tag('Đang rình', r === 'p' ? 'kẻ hay đỡ' : 'kẻ hay né', C.night, r === 'p' ? 'Lần này hãy né.' : 'Lần này hãy đỡ.')] : [];
  },
  planMove(_s, self) {
    const r = mechStr(self, 'read');
    if (mechNum(self, 'step') % 2 === 0 || !r) return undefined;
    return r === 'p'
      ? strike('night_stalker_late', 'Nhát Chờ', 'Rình kẻ đỡ: hai nhịp, nhịp sau rất trễ.', [520, 1380], 1.5, { anim: 'feint' })
      : strike('night_stalker_pair', 'Nhát Đuổi', 'Rình kẻ né: ba nhịp lệch nhau.', [440, 800, 1300], 1.5, { anim: 'combo' });
  },
  onTurnStart: (_ctx, self) => tick(self, 'miss'),
  onMove(_ctx, self) {
    setMech(self, 'step', mechNum(self, 'step') + 1);
    guard.reset(self);
  },
  onParried: (_ctx, self, hero) => void guard.add(self, 'p', hero),
  onDodged: (_ctx, self, hero) => void guard.add(self, 'd', hero),
  planHitTaken(_ctx, self, _hero, hit) {
    if (mechNum(self, 'miss')) hit.mult *= 1.3;
  },
  onTurnEnd(ctx, self) {
    const p = guard.total(self, 'p');
    const d = guard.total(self, 'd');
    if (!p && !d) return;
    const now = p >= d ? 'p' : 'd';
    const id = ctx.session.enemyIntent?.move.moveId;
    if ((id === 'night_stalker_late' && now === 'd') || (id === 'night_stalker_pair' && now === 'p')) {
      setMech(self, 'miss', 2);
      ctx.api.emit(self, self, 'ĐOÁN SAI!', 'open.stalker_miss');
      breakBy(ctx, self, 0.15);
    }
    setMech(self, 'read', now);
  },
});

/** Ba đuôi: mất một phần tư máu thì rụng một đuôi, đổi hệ. */
const KITSUNE: readonly { el: ElementType; weak: ElementType }[] = [
  { el: 'Astral', weak: 'Solar' }, { el: 'Pyre', weak: 'Tide' }, { el: 'Frost', weak: 'Pyre' }, { el: 'Tide', weak: 'Verdant' },
];
const lunaKitsune = gate({
  id: 'luna_kitsune',
  nameVi: 'Ba Đuôi',
  descVi: 'Mất một phần tư máu thì rụng một đuôi, đổi hệ và gột sạch hiệu ứng xấu.',
  counterVi: 'Xem hệ mới trên thanh trạng thái rồi đổi chiêu cho khắc. Giữ hiệu ứng xấu cho lúc nó vừa đổi đuôi.',
  hud: (_s, self) => [
    pips('Đuôi', 3 - mechNum(self, 'tail'), 3, C.aurora, 'Mỗi đuôi rụng là một lần đổi hệ.'),
    tag('Hệ', ELEMENT_VI[self.element], C.night, `Sợ ${ELEMENT_VI[self.weakness ?? 'Solar']}.`),
  ],
  onHeroCast(ctx, self) {
    const want = pct(self) <= 0.25 ? 3 : pct(self) <= 0.5 ? 2 : pct(self) <= 0.75 ? 1 : 0;
    if (want <= mechNum(self, 'tail')) return;
    setMech(self, 'tail', want);
    self.element = KITSUNE[want].el;
    self.weakness = KITSUNE[want].weak;
    self.resists = [];
    ctx.api.cleanse(self, self);
    ctx.api.emit(self, self, `Rụng đuôi: hệ ${ELEMENT_VI[self.element]}`, 'shift.kitsune_tail');
  },
});

/** Cán cân: chiêu tốn AP nghiêng một bên, đòn thường nghiêng bên kia. */
const eclipseJudge = gate({
  id: 'eclipse_judge',
  nameVi: 'Cán Cân',
  descVi: 'Chiêu tốn AP làm cân nghiêng phải, đòn thường làm cân nghiêng trái. Nghiêng hết thì phán quyết cả đội.',
  counterVi: 'Đánh xen kẽ đòn thường và chiêu tốn AP. Cân giữ giữa thì nó chịu đau hơn. Chiêu Quang đưa cân về giữa.',
  hud(_s, self) {
    const t = mechNum(self, 'tilt');
    const a = Math.abs(t);
    return [tag('Cán cân', t === 0 ? 'cân bằng' : t > 0 ? `nghiêng chiêu ${a}/3` : `nghiêng đòn thường ${a}/3`, C.night,
      a >= 2 ? (t > 0 ? 'Dùng đòn thường để kéo lại.' : 'Dùng chiêu tốn AP để kéo lại.') : 'Giữ cân ở giữa để đánh đau hơn.', { danger: a >= 2, ready: a <= 1 })];
  },
  planMove: (_s, self) => Math.abs(mechNum(self, 'tilt')) >= 3
    ? strike('eclipse_judge_verdict', 'Phán Quyết', 'Cả đội: ba nhịp phán quyết.', [560, 920, 1280], 1.5, { targetScope: 'all', beamStyle: 'meteor', anim: 'barrage', apDrain: 1 })
    : undefined,
  onMove(ctx, self, move) {
    if (move.moveId !== 'eclipse_judge_verdict') return;
    setMech(self, 'tilt', 0);
    ctx.api.emit(self, self, 'PHÁN QUYẾT!', 'boom.judge_verdict');
  },
  planOutgoing(_ctx, self, _hero, plan) {
    if (Math.abs(mechNum(self, 'tilt')) >= 2) plan.mult *= 1.2;
  },
  planHitTaken(_ctx, self, _hero, hit) {
    hit.mult *= Math.abs(mechNum(self, 'tilt')) <= 1 ? 1.15 : 0.8;
  },
  onHeroCast(ctx, self, _hero, sum) {
    const before = mechNum(self, 'tilt');
    const solar = sum.plan.element === 'Solar' && castHit(sum.targets, self);
    const t = solar ? Math.sign(before) * Math.max(0, Math.abs(before) - 1) : Math.max(-3, Math.min(3, before + (sum.plan.skill.apCost > 0 ? 1 : -1)));
    setMech(self, 'tilt', t === 0 ? 0 : t);
    if (Math.abs(t) === 3 && Math.abs(before) < 3) ctx.api.emit(self, self, 'Cân lệch hẳn!', 'warn.judge_tilt');
  },
});

// =============================================================== VÙNG VII

/** Lời nguyện: mỗi lượt cấm một điều. */
const VOWS = ['basic', 'skill', 'same'] as const;
const VOW_VI: Record<(typeof VOWS)[number], string> = { basic: 'cấm đòn thường', skill: 'cấm chiêu tốn AP', same: 'cấm một người đánh liền hai lần' };
const archonLeft = gate({
  id: 'aurora_archon_left',
  nameVi: 'Lời Nguyện',
  descVi: 'Mỗi lượt đọc một lời cấm. Phạm lời cấm thì Thiên Sứ dựng thêm giáp.',
  counterVi: 'Giữ đúng lời cấm tới lượt nó thì nó mất thế. Không giữ được cũng chỉ mất công đánh qua lớp giáp mỏng.',
  hud: (_s, self) => [note('Lời nguyện', VOW_VI[VOWS[mechNum(self, 'vow') % VOWS.length]], C.aurora, 'Giữ đúng tới lượt nó thì nó mất thế.', { danger: mechNum(self, 'sin') > 0 })],
  onBattleStart(_ctx, self) {
    setMech(self, 'vow', 2);
    setMech(self, 'casts', 0);
  },
  onTurnStart(ctx, self) {
    if (self.staggerTurns > 0 || !mechNum(self, 'casts')) return;
    if (!mechNum(self, 'sin')) {
      ctx.api.emit(self, self, 'Lời nguyện được giữ', 'open.archon_kept');
      breakBy(ctx, self, 0.18);
    }
  },
  onHeroCast(ctx, self, hero, sum) {
    const vow = VOWS[mechNum(self, 'vow') % VOWS.length];
    const paid = sum.plan.skill.apCost > 0;
    const bad = vow === 'basic' ? !paid : vow === 'skill' ? paid : mechStr(self, 'last') === hero.unitUid;
    setMech(self, 'last', hero.unitUid);
    setMech(self, 'casts', mechNum(self, 'casts') + 1);
    if (!bad || mechNum(self, 'sin')) return;
    setMech(self, 'sin', 1);
    ctx.api.shield(self, self.maxHp * 0.04, self);
    ctx.api.emit(self, self, 'Phạm lời nguyện', 'guard.archon_sin');
  },
  onTurnEnd(ctx, self) {
    setMech(self, 'vow', (mechNum(self, 'vow') + 1) % VOWS.length);
    setMech(self, 'sin', 0);
    setMech(self, 'casts', 0);
    ctx.api.emit(self, self, VOW_VI[VOWS[mechNum(self, 'vow')]], 'shift.archon_vow');
  },
});

/** Phổ quang: điểm yếu xoay vòng từng lượt. */
const SPECTRUM: readonly ElementType[] = ['Solar', 'Pyre', 'Tide', 'Verdant', 'Frost'];
const archonRight = gate({
  id: 'aurora_archon_right',
  nameVi: 'Phổ Quang',
  descVi: 'Điểm yếu xoay vòng mỗi lượt của nó.',
  counterVi: 'Đánh hai chiêu đúng điểm yếu đang sáng để bẻ phổ: nó bị đẩy lùi lượt và lộ sơ hở.',
  hud(_s, self) {
    const i = mechNum(self, 'hue');
    return [
      tag('Điểm yếu', `${ELEMENT_VI[SPECTRUM[i]]}, rồi ${ELEMENT_VI[SPECTRUM[(i + 1) % SPECTRUM.length]]}`, C.aurora, 'Đánh đúng hệ đang sáng.'),
      pips('Bẻ phổ', mechNum(self, 'cracks'), 2, C.gold, 'Hai chiêu đúng hệ là bẻ phổ.'),
    ];
  },
  onBattleStart(_ctx, self) {
    setMech(self, 'hue', 0);
    self.weakness = SPECTRUM[0];
  },
  onHeroCast(ctx, self, hero, sum) {
    if (!castHit(sum.targets, self) || castAffinity(sum.plan.element, self) !== 'weak') return;
    const n = mechNum(self, 'cracks') + 1;
    setMech(self, 'cracks', n % 2);
    if (n < 2) return ctx.api.emit(hero, self, 'Phổ rạn', 'crack.archon_hue');
    ctx.api.emit(hero, self, 'BẺ PHỔ!', 'open.archon_hue');
    ctx.api.shiftTurn(self, 0.35);
    ctx.api.status(self, 'vuln', 1, 2, hero);
  },
  onTurnEnd(ctx, self) {
    const i = (mechNum(self, 'hue') + 1) % SPECTRUM.length;
    setMech(self, 'hue', i);
    setMech(self, 'cracks', 0);
    self.weakness = SPECTRUM[i];
    ctx.api.emit(self, self, `Điểm yếu: ${ELEMENT_VI[SPECTRUM[i]]}`, 'shift.archon_hue');
  },
});

export const GATE_MECHANICS: readonly EncounterMechanic[] = [
  meadowStag, mossSentinel, galeWolf, frostGolem, snowProwler, glacierLancer, duneScorpio, sunUshabti, mirageRaider,
  abyssSerpent, coralWarden, krakenSpawn, magmaAutomaton, cinderDrake, forgeExecutioner, nightStalker, lunaKitsune, eclipseJudge,
  archonLeft, archonRight,
];
