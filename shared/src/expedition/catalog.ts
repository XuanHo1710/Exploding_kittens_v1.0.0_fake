/**
 * Single Source of Truth Content Catalog for Astral Expedition Pixel:
 * - 13 Playable Gacha Heroes (R / SR / SSR / SSS)
 * - 60 Vertical-Menu Combat Skills (5 per Hero)
 * - 7 Connected Animated Realms
 * - 20 Patrolling Gatekeeper Encounters
 * - 6 Regional Bosses + 1 Multi-Phase Final Boss (Seraphina, Người Giữ Cực Quang)
 * - Gacha Banner Configuration (Hard Pity 80)
 */

import { EXP_BALANCE } from './balance';
import type { SummonBannerConfig } from './types';

export * from './heroes';
export * from './gatekeepers';
export * from './bosses';
export * from './realms';

// Mọi tỉ lệ / chi phí lấy từ balance.ts (EXP_BALANCE.heroGacha) để chỉnh ở một chỗ.
export const DEFAULT_SUMMON_BANNER: SummonBannerConfig = {
  bannerId: 'astral_chronicle_standard',
  nameVi: 'Khế Ước Quang Phổ Tinh Hà',
  singleCostSeal: EXP_BALANCE.heroGacha.singleCostSeal,
  tenCostSeal: EXP_BALANCE.heroGacha.tenCostSeal,
  rates: { ...EXP_BALANCE.heroGacha.rates },
  softPityStart: EXP_BALANCE.heroGacha.softPityStart,
  softPityStepBonus: EXP_BALANCE.heroGacha.softPityStepBonus,
  hardPitySsr: EXP_BALANCE.heroGacha.hardPitySsr,
  guaranteedSrEvery: EXP_BALANCE.heroGacha.guaranteedSrEvery,
  featuredSsrIds: ['aurelia_eclipse', 'seraph_glacier', 'lumina_chrono'],
};
