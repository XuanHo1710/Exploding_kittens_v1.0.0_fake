/**
 * Phần thưởng riêng của từng Anh Hùng khi cầm đầu Loạn Đả.
 * Điểm từ 50 là "khá" (bậc 1), từ 80 là "đẹp" (bậc 2), dưới 50 không có thưởng.
 * Không gây thêm sát thương: trần sát thương Loạn Đả nằm trong engine.
 */

import { kitNum, kitStr, setKit, type HeroKit, type HookCtx } from './combat-hooks';
import { bump, lowestHp } from './hero-kits-util';
import type { CombatantRuntime } from './types';

interface AssaultReward {
  descVi: string;
  run(ctx: HookCtx, self: CombatantRuntime, target: CombatantRuntime, tier: 1 | 2): void;
}

const ASSAULT_REWARDS: Readonly<Record<string, AssaultReward>> = {
  gustave_blade: {
    descVi: 'Nhận 1 (đẹp: 3) Gió và được đánh lặp chiêu một lần không mất Gió.',
    run(ctx, self, _target, tier) {
      ctx.api.addCharge(self, tier === 2 ? 3 : 1);
      setKit(self, 'easy', 1);
    },
  },
  celine_prism: {
    descVi: 'Chia 1 AP cho người ít AP nhất. Đẹp: thêm một người nữa và 1 Cọ.',
    run(ctx, self, _target, tier) {
      const poor = ctx.api.party().sort((a, b) => a.ap - b.ap || a.unitUid.localeCompare(b.unitUid)).slice(0, tier);
      for (const h of poor) ctx.api.addAp(h, 1);
      if (tier === 2) ctx.api.addCharge(self, 1);
    },
  },
  bastian_aegis: {
    descVi: 'Trả 30% (đẹp: 60%) Nợ Thép, đổi thành giáp cho cả đội.',
    run(ctx, self, _target, tier) {
      const debt = kitNum(self, 'debt');
      const paid = Math.round(debt * (tier === 2 ? 0.6 : 0.3));
      setKit(self, 'debt', debt - paid);
      if (debt - paid <= 0) setKit(self, 'due', 0);
      const base = self.maxHp * (tier === 2 ? 0.05 : 0.03);
      const party = ctx.api.party();
      for (const h of party) ctx.api.shield(h, base + paid / Math.max(1, party.length) * 0.5, self);
    },
  },
  lyra_frostbow: {
    descVi: 'Ngắm sâu thêm 1 (đẹp: 2) nấc vào đúng mục tiêu này.',
    run(ctx, self, target, tier) {
      ctx.api.addCharge(self, tier);
      if (target.alive) setKit(self, 'aimUid', target.unitUid);
    },
  },
  kestrel_dune: {
    descVi: 'Thêm 1 nhịp múa. Đẹp: 2 nhịp và Gia Tốc.',
    run(ctx, self, _target, tier) {
      ctx.api.addCharge(self, tier);
      if (tier === 2) ctx.api.status(self, 'haste', 1, 2, self);
    },
  },
  nereus_tide: {
    descVi: 'Hồi 8% (đẹp: 14%) máu cho người yếu nhất, thêm 1 Sóng.',
    run(ctx, self, _target, tier) {
      const weak = lowestHp(ctx.api.party());
      if (weak) ctx.api.heal(weak, weak.maxHp * (tier === 2 ? 0.14 : 0.08), self);
      ctx.api.addCharge(self, 1);
    },
  },
  corvus_night: {
    descVi: 'Lấy mục tiêu làm con mồi, thêm 1 (đẹp: 2) dấu săn.',
    run(ctx, self, target, tier) {
      if (target.alive) {
        if (kitStr(self, 'prey') !== target.unitUid) setKit(self, 'marks', Math.floor(kitNum(self, 'marks') / 2));
        setKit(self, 'prey', target.unitUid);
      }
      ctx.api.addCharge(self, tier);
    },
  },
  ignis_valkyrie: {
    descVi: 'Thêm 12 (đẹp: 24) nhiệt, mục tiêu cháy 2 (đẹp: 3) tầng.',
    run(ctx, self, target, tier) {
      ctx.api.addCharge(self, tier);
      if (target.alive) ctx.api.status(target, 'burn', tier + 1, 3, self);
    },
  },
  marina_abyss: {
    descVi: 'Khúc đang ngân dài thêm 1 lượt, không có khúc thì thêm 1 hơi. Đẹp: cả đội Tái Sinh.',
    run(ctx, self, _target, tier) {
      if (kitStr(self, 'verse') && kitNum(self, 'verseTurns') > 0) setKit(self, 'verseTurns', Math.min(5, kitNum(self, 'verseTurns') + 1));
      else ctx.api.addCharge(self, 1);
      if (tier === 2) for (const h of ctx.api.party()) ctx.api.status(h, 'regen', 1, 2, self);
    },
  },
  aurelia_eclipse: {
    descVi: 'Thêm 1 (đẹp: 2) vào bên Nhật hoặc Nguyệt đang thiếu. Đẹp: hồi 6% máu.',
    run(ctx, self, _target, tier) {
      ctx.api.addCharge(self, tier);
      if (tier === 2) ctx.api.heal(self, self.maxHp * 0.06, self);
    },
  },
  seraph_glacier: {
    descVi: 'Thêm 1 (đẹp: 2) Mảnh giáp, mục tiêu Tê Cóng 1 (đẹp: 2) tầng.',
    run(ctx, self, target, tier) {
      ctx.api.addCharge(self, tier);
      if (target.alive) ctx.api.status(target, 'frostbite', tier, 3, self);
    },
  },
  lumina_chrono: {
    descVi: 'Vặn kim thêm 1 giờ (không vượt chuông), mục tiêu Trì Hoãn 1 (đẹp: 2) tầng.',
    run(ctx, self, target, tier) {
      ctx.api.addCharge(self, 1);
      if (target.alive) ctx.api.status(target, 'slow', tier, 2, self);
    },
  },
  jung_afterglow: {
    descVi: 'Thêm 1 (đẹp: 2) Dư Quang. Đẹp: Tập Trung 2 lượt.',
    run(ctx, self, _target, tier) {
      bump(self, 'glow', tier, 0, 5);
      if (tier === 2) ctx.api.status(self, 'crit_up', 1, 2, self);
    },
  },
};

export function assaultTier(score: number): 0 | 1 | 2 {
  return score >= 80 ? 2 : score >= 50 ? 1 : 0;
}

/** Gắn phần thưởng Loạn Đả vào một lối đánh. */
export function withAssault(kit: HeroKit): HeroKit {
  const reward = ASSAULT_REWARDS[kit.heroId];
  if (!reward) return kit;
  return {
    ...kit,
    assaultVi: reward.descVi,
    onAssault(ctx, self, target, score, dealt) {
      kit.onAssault?.(ctx, self, target, score, dealt);
      const tier = assaultTier(score);
      if (!tier) return;
      ctx.api.emit(self, self, tier === 2 ? 'LOẠN ĐẢ ĐẸP!' : 'Loạn Đả khá', tier === 2 ? 'assault_great' : 'assault_good');
      reward.run(ctx, self, target, tier);
    },
  };
}
