/**
 * Danh mục 7 Đại Trùm: chỉ số, pha, bộ đòn. Luật riêng của từng Trùm ở `boss-mechanics-lords-*.ts`.
 *
 * Mỗi Trùm có một "điệu" ra đòn riêng để người chơi nhận ra bằng tay:
 *   Sylvan Warden        đều          (khoảng cách bằng nhau)
 *   Boreal Chevalier     phi ngựa     (chùm ba nhịp sát nhau, nghỉ, chùm ba)
 *   Chronos Khepri       chậm dần     (lật đồng hồ thì thành nhanh dần)
 *   Leviathan Sovereign  sóng đôi     (hai nhịp dính nhau, chờ, hai nhịp dính nhau)
 *   Vulcan Titan         búa thưa     (ít nhịp, rất nặng, cách xa nhau)
 *   Nocturne Weaver      nhử          (nhịp đầu nhẹ, chờ lâu, nhịp thật nặng)
 *   Seraphina            xen kẽ       (ngắn, dài, ngắn, dài)
 * `moves` là đòn gây sát thương, `support` là đòn đổi luật. Cơ chế chọn đòn theo `moveId`.
 * Đòn khai ở pha nào thì dùng được từ pha đó trở đi; pha sau luôn thêm đòn mới và đổi luật.
 * `*_call` là lượt gồng chiêu cuối: người chơi có đúng một vòng để phá nó theo luật của Trùm đó.
 */

import type { BossDefinition, EnemyMovePattern } from './types';

/** Đòn không gây sát thương, dùng để đổi luật. */
const act = (moveId: string, nameVi: string, telegraphVi: string): EnemyMovePattern => ({
  moveId, nameVi, telegraphVi, targetScope: 'self', hitBeatsMs: [], powerMult: 0, beamStyle: 'wave',
});

export const EXPEDITION_BOSSES: readonly BossDefinition[] = [
  {
    bossId: 'sylvan_warden',
    mapId: '01-dawn-meadow',
    nameVi: 'Sylvan Warden',
    titleVi: 'Người giữ lửa của rừng',
    isFinalBoss: false,
    element: 'Verdant',
    weakness: 'Pyre',
    maxHp: 1950,
    atk: 78,
    def: 36,
    spd: 96,
    maxBreak: 140,
    spriteKey: 'sylvan_warden',
    battleSceneId: '01-dawn-meadow',
    unlocksMapId: '02-everfrost-peaks',
    firstClearAstralSeal: 480,
    expReward: 420,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Rễ thức dậy',
        auraHex: '#4ade80',
        atkMult: 1.0,
        spdBonus: 0,
        moves: [
          { moveId: 'syl_vine_lash', nameVi: 'Roi Dây Leo', telegraphVi: 'Hai roi, nhịp đều.', targetScope: 'single', hitBeatsMs: [460, 880], powerMult: 1.25, beamStyle: 'slash' },
          { moveId: 'syl_quake', nameVi: 'Rung Đồng Cỏ', telegraphVi: 'Cả đội: hai đợt rung, nhịp đều.', targetScope: 'all', hitBeatsMs: [520, 940], powerMult: 1.1, beamStyle: 'wave' },
          { moveId: 'syl_root_snare', nameVi: 'Rễ Quấn Chân', telegraphVi: 'Rễ chạy dưới đất theo một người. Trúng thì bị quật tiếp!', targetScope: 'single', hitBeatsMs: [540, 960], powerMult: 0.95, beamStyle: 'wave' },
          { moveId: 'syl_trunk_slam', nameVi: 'Quật Thân Cây', telegraphVi: 'Giơ cao thân cây: một nhát nặng.', targetScope: 'single', hitBeatsMs: [900], powerMult: 1.4, beamStyle: 'meteor' },
        ],
        support: [
          act('syl_seed', 'Gieo Mầm', 'Gieo một Mầm Rễ. Mầm lớn đủ sẽ hồi máu cho Trùm: hãy diệt mầm!'),
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.55,
        phaseTitleVi: 'Pha 2: Rừng nổi giận',
        auraHex: '#10b981',
        atkMult: 1.22,
        spdBonus: 8,
        moves: [
          { moveId: 'syl_thorn_tempest', nameVi: 'Bão Gai', telegraphVi: 'Cả đội: ba đợt gai, nhịp đều.', targetScope: 'all', hitBeatsMs: [460, 880, 1300], powerMult: 1.25, beamStyle: 'meteor' },
          { moveId: 'syl_petal_feint', nameVi: 'Cánh Hoa Nhử', telegraphVi: 'Cánh hoa bay trước, rễ đâm sau rất trễ.', targetScope: 'single', hitBeatsMs: [420, 1260], powerMult: 1.3, beamStyle: 'slash', isDelayedFeint: true, anim: 'feint' },
          { moveId: 'syl_spore_ring', nameVi: 'Vòng Bào Tử', telegraphVi: 'Cả đội: ba vòng bào tử, nhịp đều. Trúng thì đánh yếu đi.', targetScope: 'all', hitBeatsMs: [500, 920, 1340], powerMult: 1.15, beamStyle: 'wave', applies: [{ status: 'atk_down', stacks: 1, turns: 2, chance: 0.6 }] },
          { moveId: 'syl_bramble_maze', nameVi: 'Mê Cung Gai', telegraphVi: 'Cả đội: ba lượt hàng rào gai. Đứng vào lối trống giữa hai hàng.', targetScope: 'all', hitBeatsMs: [620, 1100, 1580], powerMult: 1.1, beamStyle: 'wave', anim: 'slam' },
        ],
        support: [
          act('syl_gather', 'Gom Gió', 'Lượt sau nổi Bão Gai. Mỗi mầm còn sống làm bão mạnh hơn!'),
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.25,
        phaseTitleVi: 'Pha 3: Cây cổ thụ',
        auraHex: '#84cc16',
        atkMult: 1.3,
        spdBonus: 10,
        moves: [
          { moveId: 'syl_canopy_fall', nameVi: 'Tán Rừng Sụp', telegraphVi: 'Cả đội: bốn cành gãy rơi, nhịp đều.', targetScope: 'all', hitBeatsMs: [560, 980, 1400, 1820], powerMult: 1.35, beamStyle: 'meteor' },
          { moveId: 'syl_worldroot', nameVi: 'Rễ Trăm Năm', telegraphVi: 'CHIÊU CUỐI, cả đội: năm hàng rễ, nhịp đều.', targetScope: 'all', hitBeatsMs: [480, 900, 1320, 1740, 2160], powerMult: 1.8, beamStyle: 'wave' },
        ],
        support: [
          act('syl_worldroot_call', 'Gọi Rễ Cổ', 'Lượt sau là Rễ Trăm Năm. Phá hết mắt gỗ để chặn!'),
        ],
      },
    ],
  },
  {
    bossId: 'boreal_chevalier',
    mapId: '02-everfrost-peaks',
    nameVi: 'Boreal Chevalier',
    titleVi: 'Người giữ lửa trên đèo tuyết',
    isFinalBoss: false,
    element: 'Frost',
    weakness: 'Pyre',
    maxHp: 2850,
    atk: 98,
    def: 48,
    spd: 104,
    maxBreak: 170,
    spriteKey: 'boreal_chevalier',
    battleSceneId: '02-everfrost-peaks',
    unlocksMapId: '03-sunken-dunes',
    firstClearAstralSeal: 480,
    expReward: 600,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Giáp băng',
        auraHex: '#38bdf8',
        atkMult: 1.0,
        spdBonus: 0,
        breakShieldActive: true,
        moves: [
          { moveId: 'bor_triple_thrust', nameVi: 'Tam Thương', telegraphVi: 'Chùm ba nhịp phi ngựa. Đỡ đủ ba nhịp thì một mảnh giáp vỡ!', targetScope: 'single', hitBeatsMs: [420, 640, 860], powerMult: 1.35, beamStyle: 'ray' },
          { moveId: 'bor_hoof_beat', nameVi: 'Vó Băng', telegraphVi: 'Cả đội: ba tiếng vó dồn.', targetScope: 'all', hitBeatsMs: [520, 740, 960], powerMult: 1.0, beamStyle: 'wave' },
          { moveId: 'bor_lance_sweep', nameVi: 'Quét Thương', telegraphVi: 'Cả đội: thương quét sát đất, ba nhịp dồn.', targetScope: 'all', hitBeatsMs: [560, 780, 1000], powerMult: 1.0, beamStyle: 'slash', anim: 'spin' },
          { moveId: 'bor_halt_feint', nameVi: 'Ghìm Cương', telegraphVi: 'Hai tiếng vó rồi ghìm ngựa, nhát đâm thật rất trễ.', targetScope: 'single', hitBeatsMs: [420, 640, 1500], powerMult: 1.35, beamStyle: 'ray', isDelayedFeint: true, anim: 'feint' },
        ],
        support: [
          act('bor_refreeze', 'Gọi Giá Rét', 'Lượt sau đúc lại giáp. Đánh Hỏa hoặc Phá Thế để chặn!'),
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.5,
        phaseTitleVi: 'Pha 2: Xuống ngựa',
        auraHex: '#0ea5e9',
        atkMult: 1.25,
        spdBonus: 12,
        moves: [
          { moveId: 'bor_blizzard_charge', nameVi: 'Vó Bão Tuyết', telegraphVi: 'Cả đội: hai chùm vó dồn.', targetScope: 'all', hitBeatsMs: [420, 640, 860, 1460, 1680], powerMult: 0.75, beamStyle: 'wave' },
          { moveId: 'bor_duel_thrust', nameVi: 'Đấu Thương', telegraphVi: 'Chỉ đâm người bị thách đấu: ba nhịp dồn rồi một nhịp trễ.', targetScope: 'single', hitBeatsMs: [420, 640, 860, 1460], powerMult: 1.5, beamStyle: 'slash' },
          { moveId: 'bor_moon_cleave', nameVi: 'Nhát Bán Nguyệt', telegraphVi: 'Đi bộ, ba nhát cong rất rộng vào người bị thách đấu.', targetScope: 'single', hitBeatsMs: [760, 980, 1200], powerMult: 1.45, beamStyle: 'slash', anim: 'spin' },
          { moveId: 'bor_icicle_volley', nameVi: 'Mưa Băng Nhọn', telegraphVi: 'Cả đội: bốn hàng băng rơi sát nhau.', targetScope: 'all', hitBeatsMs: [480, 700, 920, 1140], powerMult: 1.25, beamStyle: 'ray' },
          { moveId: 'bor_glacier_wall', nameVi: 'Tường Băng', telegraphVi: 'Cả đội: hai bức tường băng, mỗi bức một khe hở.', targetScope: 'all', hitBeatsMs: [900, 1120], powerMult: 1.2, beamStyle: 'wave' },
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.22,
        phaseTitleVi: 'Pha 3: Đêm không lửa',
        auraHex: '#e0f2fe',
        atkMult: 1.3,
        spdBonus: 12,
        moves: [
          { moveId: 'bor_polar_lance', nameVi: 'Thương Cực Bắc', telegraphVi: 'CHIÊU CUỐI, cả đội: hai chùm ba ngọn thương sáng.', targetScope: 'all', hitBeatsMs: [460, 680, 900, 1500, 1720, 1940], powerMult: 1.85, beamStyle: 'ray' },
          { moveId: 'bor_frost_cross', nameVi: 'Thập Tự Băng', telegraphVi: 'Cả đội: dấu thập, dấu chéo rồi hình sao. Bước chéo ra khỏi dấu.', targetScope: 'all', hitBeatsMs: [760, 1420, 2080], powerMult: 1.25, beamStyle: 'ray', anim: 'leap' },
        ],
        support: [
          act('bor_polar_call', 'Gọi Cực Bắc', 'Lượt sau là Thương Cực Bắc. Đánh Hỏa hoặc Phá Thế để giữ đuốc!'),
        ],
      },
    ],
  },
  {
    bossId: 'chronos_khepri',
    mapId: '03-sunken-dunes',
    nameVi: 'Chronos Khepri',
    titleVi: 'Người giữ lửa dưới cát',
    isFinalBoss: false,
    element: 'Solar',
    weakness: 'Frost',
    maxHp: 3900,
    atk: 118,
    def: 56,
    spd: 108,
    maxBreak: 200,
    spriteKey: 'chronos_khepri',
    battleSceneId: '03-sunken-dunes',
    unlocksMapId: '04-abyssal-sanctum',
    firstClearAstralSeal: 640,
    expReward: 820,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Cát rơi',
        auraHex: '#facc15',
        atkMult: 1.0,
        spdBonus: 0,
        moves: [
          { moveId: 'chr_sun_beam', nameVi: 'Tia Nắng Cổ', telegraphVi: 'Ba tia, càng về sau càng chậm.', targetScope: 'single', hitBeatsMs: [440, 690, 1070], powerMult: 1.4, beamStyle: 'ray' },
          { moveId: 'chr_scarab_tide', nameVi: 'Bầy Bọ Nắng', telegraphVi: 'Cả đội: ba đợt bọ, chậm dần.', targetScope: 'all', hitBeatsMs: [420, 670, 1050], powerMult: 1.15, beamStyle: 'wave' },
          { moveId: 'chr_dune_wave', nameVi: 'Sóng Cồn Cát', telegraphVi: 'Cả đội: hai đợt sóng cát sát đất.', targetScope: 'all', hitBeatsMs: [560, 940], powerMult: 1.1, beamStyle: 'wave' },
          { moveId: 'chr_quicksand', nameVi: 'Cát Lún', telegraphVi: 'Hố cát bám theo chân: ba nhịp chậm dần. Trúng thì chậm lại.', targetScope: 'single', hitBeatsMs: [520, 860, 1340], powerMult: 1.2, beamStyle: 'wave', applies: [{ status: 'slow', stacks: 1, turns: 2, chance: 0.7 }] },
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.55,
        phaseTitleVi: 'Pha 2: Đồng hồ lật ngược',
        auraHex: '#f59e0b',
        atkMult: 1.28,
        spdBonus: 16,
        moves: [
          { moveId: 'chr_meteor_sand', nameVi: 'Mưa Đá Cát', telegraphVi: 'Cả đội: bốn khối đá, chậm dần.', targetScope: 'all', hitBeatsMs: [390, 640, 1020, 1520], powerMult: 1.6, beamStyle: 'meteor' },
          { moveId: 'chr_echo_staff', nameVi: 'Trượng Vọng', telegraphVi: 'Ba nhát, chậm dần. Vết thương sẽ dội lại khi lật đồng hồ.', targetScope: 'single', hitBeatsMs: [420, 670, 1050], powerMult: 1.5, beamStyle: 'slash' },
          { moveId: 'chr_hourglass_spin', nameVi: 'Xoay Đồng Hồ', telegraphVi: 'Cả đội: kim khổng lồ quét quanh sân, chậm dần.', targetScope: 'all', hitBeatsMs: [400, 620, 960, 1420], powerMult: 1.45, beamStyle: 'slash', anim: 'spin' },
          { moveId: 'chr_mirage_tick', nameVi: 'Nhịp Giả', telegraphVi: 'Tích một tiếng giả, nhát thật rất trễ.', targetScope: 'single', hitBeatsMs: [420, 1300], powerMult: 1.4, beamStyle: 'ray', isDelayedFeint: true, anim: 'feint' },
          { moveId: 'chr_solar_ring', nameVi: 'Vành Nhật Thực', telegraphVi: 'Cả đội: bốn vành lửa co vào rồi nở ra, chậm dần.', targetScope: 'all', hitBeatsMs: [480, 740, 1140, 1680], powerMult: 1.5, beamStyle: 'ray' },
          { moveId: 'chr_sand_timers', nameVi: 'Cát Đếm Ngược', telegraphVi: 'Cả đội: hạt cát rơi theo bước chân, nổ chậm dần. Đừng quay lại chỗ cũ.', targetScope: 'all', hitBeatsMs: [600, 980, 1460, 2040], powerMult: 1.2, beamStyle: 'meteor', anim: 'barrage' },
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.24,
        phaseTitleVi: 'Pha 3: Giờ đứng',
        auraHex: '#fb923c',
        atkMult: 1.34,
        spdBonus: 18,
        moves: [
          { moveId: 'chr_time_split', nameVi: 'Chẻ Giờ', telegraphVi: 'Năm vết chém theo mặt đồng hồ, chậm dần.', targetScope: 'single', hitBeatsMs: [360, 600, 960, 1440, 2040], powerMult: 1.75, beamStyle: 'slash' },
          { moveId: 'chr_zero_hour', nameVi: 'Giờ Không', telegraphVi: 'CHIÊU CUỐI, cả đội: năm số giờ rơi, chậm dần.', targetScope: 'all', hitBeatsMs: [420, 680, 1060, 1560, 2180], powerMult: 1.9, beamStyle: 'meteor' },
        ],
        support: [
          act('chr_zero_call', 'Gom Giờ', 'Lượt sau là Giờ Không. Kẹt đủ cát thì kim gãy!'),
        ],
      },
    ],
  },
  {
    bossId: 'leviathan_sovereign',
    mapId: '04-abyssal-sanctum',
    nameVi: 'Leviathan Sovereign',
    titleVi: 'Người giữ lửa đáy biển',
    isFinalBoss: false,
    element: 'Tide',
    weakness: 'Verdant',
    maxHp: 5100,
    atk: 138,
    def: 66,
    spd: 110,
    maxBreak: 230,
    spriteKey: 'leviathan_sovereign',
    battleSceneId: '04-abyssal-sanctum',
    unlocksMapId: '05-cinder-caldera',
    firstClearAstralSeal: 640,
    expReward: 1050,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Nước dâng',
        auraHex: '#06b6d4',
        atkMult: 1.0,
        spdBonus: 0,
        moves: [
          { moveId: 'lev_tidal_whip', nameVi: 'Song Vòi', telegraphVi: 'Hai nhịp dính nhau, chờ, rồi hai nhịp nữa.', targetScope: 'single', hitBeatsMs: [430, 650, 1230, 1450], powerMult: 1.5, beamStyle: 'slash' },
          { moveId: 'lev_swell', nameVi: 'Sóng Đôi', telegraphVi: 'Cả đội: hai con sóng liền nhau.', targetScope: 'all', hitBeatsMs: [540, 760], powerMult: 1.1, beamStyle: 'wave' },
          { moveId: 'lev_bubble_burst', nameVi: 'Chùm Bong Bóng', telegraphVi: 'Cả đội: bong bóng trôi rồi nổ từng cặp.', targetScope: 'all', hitBeatsMs: [500, 720, 1140, 1360], powerMult: 1.2, beamStyle: 'ray' },
          { moveId: 'lev_tail_feint', nameVi: 'Đuôi Nhử', telegraphVi: 'Hai nhịp nhẹ dính nhau, rồi đuôi quật rất trễ.', targetScope: 'single', hitBeatsMs: [460, 680, 1560], powerMult: 1.45, beamStyle: 'slash', isDelayedFeint: true, anim: 'feint' },
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.65,
        phaseTitleVi: 'Pha 2: Lặn sâu',
        auraHex: '#2563eb',
        atkMult: 1.2,
        spdBonus: 10,
        moves: [
          { moveId: 'lev_tsunami', nameVi: 'Sóng Thần', telegraphVi: 'Cả đội: hai cặp sóng. Trúng thì mất AP!', targetScope: 'all', hitBeatsMs: [440, 660, 1240, 1460], powerMult: 1.5, beamStyle: 'wave', apDrain: 1 },
          { moveId: 'lev_undertow', nameVi: 'Dòng Ngầm', telegraphVi: 'Cả đội: hai nhịp từ dưới nước.', targetScope: 'all', hitBeatsMs: [560, 780], powerMult: 0.8, beamStyle: 'wave' },
          { moveId: 'lev_breach', nameVi: 'Trồi Lên', telegraphVi: 'Cả đội: nhảy khỏi mặt nước, hai nhịp nặng.', targetScope: 'all', hitBeatsMs: [620, 840], powerMult: 1.6, beamStyle: 'meteor', anim: 'leap' },
        ],
        support: [
          act('lev_dive', 'Lặn', 'Lặn xuống, không đánh được. Diệt hết Xúc Tu để kéo nó lên!'),
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.3,
        phaseTitleVi: 'Pha 3: Cơn đói',
        auraHex: '#1d4ed8',
        atkMult: 1.35,
        spdBonus: 16,
        moves: [
          { moveId: 'lev_abyss_quad', nameVi: 'Xoáy Nước', telegraphVi: 'Cả đội: hai cặp nhịp nhanh.', targetScope: 'all', hitBeatsMs: [380, 600, 1080, 1300], powerMult: 1.7, beamStyle: 'wave' },
          { moveId: 'lev_swallow', nameVi: 'Nuốt', telegraphVi: 'Há miệng táp hai nhịp. Đỡ hoặc né đủ hai nhịp để khỏi bị nuốt!', targetScope: 'single', hitBeatsMs: [560, 780], powerMult: 1.1, beamStyle: 'slash', anim: 'lunge' },
          { moveId: 'lev_maelstrom', nameVi: 'Xoáy Hút Đáy Biển', telegraphVi: 'Cả đội: ba vòng xoáy siết vào giữa, rồi tâm xoáy nổ. Vào trong, rồi bước ra.', targetScope: 'all', hitBeatsMs: [520, 740, 1320, 1540], powerMult: 1.35, beamStyle: 'wave', anim: 'spin' },
          { moveId: 'lev_deluge', nameVi: 'Đại Hồng Thủy', telegraphVi: 'CHIÊU CUỐI, cả đội: ba cặp tường nước. Trúng thì mất AP!', targetScope: 'all', hitBeatsMs: [460, 680, 1160, 1380, 1860, 2080], powerMult: 1.8, beamStyle: 'wave', apDrain: 1 },
        ],
        support: [
          act('lev_deluge_call', 'Gọi Hồng Thủy', 'Lượt sau là Đại Hồng Thủy. Rút nước xuống dưới 2 để sóng cạn!'),
        ],
      },
    ],
  },
  {
    bossId: 'vulcan_titan',
    mapId: '05-cinder-caldera',
    nameVi: 'Vulcan Titan',
    titleVi: 'Người giữ lửa lò rèn',
    isFinalBoss: false,
    element: 'Pyre',
    weakness: 'Tide',
    maxHp: 6400,
    atk: 160,
    def: 80,
    spd: 102,
    maxBreak: 260,
    spriteKey: 'vulcan_titan',
    battleSceneId: '05-cinder-caldera',
    unlocksMapId: '06-nocturne-veil',
    firstClearAstralSeal: 800,
    expReward: 1350,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Vỏ đá nóng',
        auraHex: '#f97316',
        atkMult: 1.0,
        spdBonus: 0,
        breakShieldActive: true,
        moves: [
          { moveId: 'vul_hammer', nameVi: 'Búa Dung Nham', telegraphVi: 'Hai búa nặng, cách xa nhau.', targetScope: 'single', hitBeatsMs: [640, 1300], powerMult: 1.6, beamStyle: 'slash', anim: 'lunge' },
          { moveId: 'vul_eruption', nameVi: 'Phun Trào', telegraphVi: 'Cả đội: hai cột lửa nặng.', targetScope: 'all', hitBeatsMs: [660, 1320], powerMult: 1.4, beamStyle: 'meteor' },
          { moveId: 'vul_overheat', nameVi: 'Nổ Lò', telegraphVi: 'Lò quá nóng: hai cột lửa rất nặng, sau đó lò nguội.', targetScope: 'all', hitBeatsMs: [660, 1320], powerMult: 1.89, beamStyle: 'meteor' },
          { moveId: 'vul_slag_rain', nameVi: 'Mưa Xỉ Nóng', telegraphVi: 'Cả đội: ba tảng xỉ rơi, thưa và nặng.', targetScope: 'all', hitBeatsMs: [700, 1360, 2020], powerMult: 1.45, beamStyle: 'meteor' },
          { moveId: 'vul_anvil_feint', nameVi: 'Búa Hờ', telegraphVi: 'Dừng búa giữa chừng, nhát thật rất trễ.', targetScope: 'single', hitBeatsMs: [640, 1640], powerMult: 1.55, beamStyle: 'slash', isDelayedFeint: true, anim: 'feint' },
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.65,
        phaseTitleVi: 'Pha 2: Mở cửa lò',
        auraHex: '#ef4444',
        atkMult: 1.22,
        spdBonus: 8,
        moves: [
          { moveId: 'vul_furnace_blast', nameVi: 'Thổi Bễ', telegraphVi: 'Cả đội: ba hơi lửa, thưa và nặng.', targetScope: 'all', hitBeatsMs: [640, 1300, 1960], powerMult: 1.6, beamStyle: 'wave' },
          { moveId: 'vul_chain_drag', nameVi: 'Xích Kéo', telegraphVi: 'Quăng xích theo một người: hai nhịp thưa.', targetScope: 'single', hitBeatsMs: [720, 1380], powerMult: 1.5, beamStyle: 'slash', anim: 'dash' },
          { moveId: 'vul_molten_wave', nameVi: 'Sóng Nham', telegraphVi: 'Cả đội: hai sóng nham sát đất.', targetScope: 'all', hitBeatsMs: [680, 1340], powerMult: 1.45, beamStyle: 'wave' },
          { moveId: 'vul_meteor_hunt', nameVi: 'Thiên Thạch Truy Đuổi', telegraphVi: 'Cả đội: ba thiên thạch bám theo bạn, khựng lại rồi rơi. Chạy vòng.', targetScope: 'all', hitBeatsMs: [760, 1440, 2120], powerMult: 1.4, beamStyle: 'meteor', anim: 'slam' },
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.3,
        phaseTitleVi: 'Pha 3: Tim mặt trời đỏ',
        auraHex: '#dc2626',
        atkMult: 1.38,
        spdBonus: 14,
        breakShieldActive: true,
        moves: [
          { moveId: 'vul_cataclysm', nameVi: 'Đập Vỡ Đất', telegraphVi: 'Cả đội: ba búa thật nặng.', targetScope: 'all', hitBeatsMs: [640, 1300, 1960], powerMult: 1.9, beamStyle: 'meteor' },
          { moveId: 'vul_sun_forge', nameVi: 'Rèn Mặt Trời', telegraphVi: 'CHIÊU CUỐI, cả đội: ba nhát búa rèn mặt trời.', targetScope: 'all', hitBeatsMs: [700, 1380, 2060], powerMult: 2, beamStyle: 'meteor' },
        ],
        support: [
          act('vul_forge_call', 'Đốt Lò Trời', 'Lượt sau là Rèn Mặt Trời. Phá một bộ phận để búa hụt lửa!'),
          act('vul_raise', 'Nâng Búa', 'Lượt sau đập vỡ đất. Hạ nhiệt xuống dưới 30 thì búa nguội!'),
        ],
      },
    ],
  },
  {
    bossId: 'nocturne_weaver',
    mapId: '06-nocturne-veil',
    nameVi: 'Nocturne Weaver',
    titleVi: 'Người giữ lửa đêm trăng',
    isFinalBoss: false,
    element: 'Astral',
    weakness: 'Solar',
    maxHp: 7800,
    atk: 182,
    def: 76,
    spd: 118,
    maxBreak: 280,
    spriteKey: 'nocturne_weaver',
    battleSceneId: '06-nocturne-veil',
    unlocksMapId: '07-aurora-zenith',
    firstClearAstralSeal: 800,
    expReward: 1650,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Tơ trăng',
        auraHex: '#a855f7',
        atkMult: 1.0,
        spdBonus: 0,
        moves: [
          { moveId: 'noc_crescent', nameVi: 'Song Nguyệt', telegraphVi: 'Nhịp đầu chỉ là nhử. Nhịp sau mới nặng.', targetScope: 'single', hitBeatsMs: [360, 1140], powerMult: 1.5, beamStyle: 'slash', isDelayedFeint: true, anim: 'feint' },
          { moveId: 'noc_moon_rain', nameVi: 'Mưa Trăng', telegraphVi: 'Cả đội: nhử nhẹ, chờ, rồi hai nhịp thật.', targetScope: 'all', hitBeatsMs: [360, 1140, 1400], powerMult: 1.25, beamStyle: 'ray', isDelayedFeint: true },
          { moveId: 'noc_needle_fan', nameVi: 'Quạt Kim', telegraphVi: 'Cả đội: kim nhử rồi quạt kim thật xoè ra.', targetScope: 'all', hitBeatsMs: [400, 1240], powerMult: 1.2, beamStyle: 'ray', isDelayedFeint: true, anim: 'barrage' },
          { moveId: 'noc_silk_snare', nameVi: 'Lưới Tơ', telegraphVi: 'Lưới tơ thu nhỏ quanh một người: nhử, rồi hai nhịp thật.', targetScope: 'single', hitBeatsMs: [360, 980, 1240], powerMult: 1.4, beamStyle: 'wave', isDelayedFeint: true, applies: [{ status: 'slow', stacks: 1, turns: 2, chance: 0.6 }] },
        ],
        support: [
          act('noc_weave', 'Nối Tơ', 'Nối hai Anh Hùng. Một người đau thì người kia đau lây!'),
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.65,
        phaseTitleVi: 'Pha 2: Bóng giả',
        auraHex: '#9333ea',
        atkMult: 1.22,
        spdBonus: 12,
        moves: [
          { moveId: 'noc_delayed_feint', nameVi: 'Nhát Đêm Trễ', telegraphVi: 'Cả đội: hai nhát nhử rồi nhát thật rất trễ.', targetScope: 'all', hitBeatsMs: [360, 620, 1400], powerMult: 1.6, beamStyle: 'slash', isDelayedFeint: true, anim: 'feint' },
          { moveId: 'noc_moth_dance', nameVi: 'Vũ Điệu Bướm Đêm', telegraphVi: 'Cả đội: nhử, rồi hai lượt ô sáng đổi chỗ.', targetScope: 'all', hitBeatsMs: [380, 1060, 1700], powerMult: 1.45, beamStyle: 'ray', isDelayedFeint: true, anim: 'spin' },
          { moveId: 'noc_mirror_court', nameVi: 'Bóng Thật Bóng Giả', telegraphVi: 'Cả đội: nhiều bóng lao tới. Chỉ bóng có vệt đỏ là thật.', targetScope: 'all', hitBeatsMs: [400, 1120, 1420, 2040], powerMult: 1.35, beamStyle: 'slash', anim: 'dash' },
        ],
        support: [
          act('noc_split', 'Tách Bóng', 'Tách hai bóng. Một bóng cầm tơ che cho Trùm: tìm đúng bóng!'),
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.3,
        phaseTitleVi: 'Pha 3: Trăng máu',
        auraHex: '#c026d3',
        atkMult: 1.38,
        spdBonus: 18,
        moves: [
          { moveId: 'noc_eclipse_storm', nameVi: 'Vũ Điệu Nguyệt Thực', telegraphVi: 'Cả đội: nhử, chờ, ba nhịp lệch.', targetScope: 'all', hitBeatsMs: [360, 1020, 1280, 1940], powerMult: 1.85, beamStyle: 'wave', isDelayedFeint: true },
          { moveId: 'noc_last_night', nameVi: 'Đêm Cuối', telegraphVi: 'CHIÊU CUỐI, cả đội: nhử, rồi bốn nhịp. Chỉ vệt trăng là an toàn.', targetScope: 'all', hitBeatsMs: [360, 1000, 1260, 1900, 2160], powerMult: 1.9, beamStyle: 'meteor', isDelayedFeint: true },
        ],
        support: [
          act('noc_last_call', 'Tắt Trăng', 'Lượt sau là Đêm Cuối. Giật tơ máu hoặc chiêu Quang để trăng sáng lại!'),
          act('noc_blood_tie', 'Tơ Máu', 'Buộc một Anh Hùng vào mình. Đỡ trọn một đòn để giật ngược sợi tơ!'),
        ],
      },
    ],
  },
  {
    bossId: 'astral_painter_seraphina',
    mapId: '07-aurora-zenith',
    nameVi: 'Seraphina',
    titleVi: 'Người Giữ Cực Quang',
    isFinalBoss: true,
    element: 'Astral',
    weakness: 'Solar',
    maxHp: 10500,
    atk: 205,
    def: 88,
    spd: 124,
    maxBreak: 340,
    spriteKey: 'astral_painter_seraphina',
    battleSceneId: '07-aurora-zenith',
    firstClearAstralSeal: 1600,
    expReward: 2500,
    phases: [
      {
        phaseIndex: 1,
        hpThresholdRatio: 1.0,
        phaseTitleVi: 'Pha 1: Gom tiếng nói',
        auraHex: '#c084fc',
        atkMult: 1.0,
        spdBonus: 0,
        moves: [
          { moveId: 'sera_starblade', nameVi: 'Lưỡi Sao Nhớ', telegraphVi: 'Ba nhát: ngắn rồi dài.', targetScope: 'single', hitBeatsMs: [390, 630, 1070], powerMult: 1.55, beamStyle: 'slash' },
          { moveId: 'sera_nebula_wave', nameVi: 'Sóng Thì Thầm', telegraphVi: 'Cả đội: hai đợt sóng tiếng nói.', targetScope: 'all', hitBeatsMs: [460, 900], powerMult: 1.45, beamStyle: 'wave' },
          { moveId: 'sera_ribbon_spiral', nameVi: 'Dải Lụa Xoắn', telegraphVi: 'Cả đội: dải lụa quét vòng, ngắn rồi dài.', targetScope: 'all', hitBeatsMs: [420, 660, 1100], powerMult: 1.4, beamStyle: 'slash', anim: 'spin' },
          { moveId: 'sera_star_feint', nameVi: 'Sao Lặng', telegraphVi: 'Một ngôi sao nhử, ngôi sao thật rơi rất trễ.', targetScope: 'single', hitBeatsMs: [400, 1280], powerMult: 1.55, beamStyle: 'ray', isDelayedFeint: true, anim: 'feint' },
        ],
        support: [
          act('sera_borrow', 'Giọng Mượn', 'Nàng mượn giọng một người giữ lửa cũ. Xem luật mới trên đầu Trùm!'),
        ],
      },
      {
        phaseIndex: 2,
        hpThresholdRatio: 0.65,
        phaseTitleVi: 'Pha 2: Chân trời cực quang',
        auraHex: '#38bdf8',
        atkMult: 1.25,
        spdBonus: 12,
        breakShieldActive: true,
        shiftElement: 'Frost',
        moves: [
          { moveId: 'sera_prism_ray', nameVi: 'Dải Cực Quang', telegraphVi: 'Cả đội: bốn nhịp ngắn, dài xen nhau. Trúng thì mất AP!', targetScope: 'all', hitBeatsMs: [380, 620, 1060, 1300], powerMult: 1.65, beamStyle: 'ray', apDrain: 1 },
          { moveId: 'sera_lost_call', nameVi: 'Tiếng Gọi Lạc', telegraphVi: 'Ba nhịp ngắn, dài vào một người.', targetScope: 'single', hitBeatsMs: [400, 640, 1080], powerMult: 1.6, beamStyle: 'slash' },
          { moveId: 'sera_comet_choir', nameVi: 'Bầy Sao Chổi', telegraphVi: 'Cả đội: năm sao chổi rơi chéo, ngắn dài xen nhau.', targetScope: 'all', hitBeatsMs: [440, 680, 1120, 1360, 1800], powerMult: 1.7, beamStyle: 'meteor' },
        ],
      },
      {
        phaseIndex: 3,
        hpThresholdRatio: 0.3,
        phaseTitleVi: 'Pha 3: Đêm tiễn đưa',
        auraHex: '#f472b6',
        atkMult: 1.45,
        spdBonus: 20,
        breakShieldActive: true,
        shiftElement: 'Astral',
        moves: [
          { moveId: 'sera_final_symphony', nameVi: 'Khúc Tiễn Đưa', telegraphVi: 'Cả đội: năm nhịp xen kẽ. Đỡ trọn cả năm để trả tự do cho mọi tiếng nói!', targetScope: 'all', hitBeatsMs: [380, 620, 1060, 1300, 1740], powerMult: 1.7, beamStyle: 'meteor', isDelayedFeint: true },
          { moveId: 'sera_prism_lighthouse', nameVi: 'Hải Đăng Lăng Kính', telegraphVi: 'Cả đội: tia sáng xoay qua sân hai lượt, rồi bắn thẳng. Nhảy qua tia.', targetScope: 'all', hitBeatsMs: [760, 1640, 2360], powerMult: 1.35, beamStyle: 'ray', anim: 'spin' },
        ],
        support: [
          act('sera_gather_breath', 'Lấy Hơi', 'Lượt sau là Khúc Tiễn Đưa năm nhịp: ngắn, dài, ngắn, dài. Chuẩn bị đỡ trọn!'),
        ],
      },
      {
        phaseIndex: 4,
        hpThresholdRatio: 0.14,
        phaseTitleVi: 'Pha 4: Một mình',
        auraHex: '#fef3c7',
        atkMult: 1.3,
        spdBonus: 12,
        shiftElement: 'Astral',
        moves: [
          { moveId: 'sera_first_light', nameVi: 'Ánh Đầu Ngày', telegraphVi: 'CHIÊU CUỐI, cả đội: sáu cột sáng, vùng an toàn dời theo nhịp.', targetScope: 'all', hitBeatsMs: [420, 660, 1100, 1340, 1780, 2020], powerMult: 1.8, beamStyle: 'ray' },
        ],
        support: [
          act('sera_dawn_call', 'Nhìn Về Làng', 'Nàng nhìn về bảy đài lửa. Lượt sau là Ánh Đầu Ngày!'),
        ],
      },
    ],
  },
];

export const EXPEDITION_BOSSES_BY_ID: Readonly<Record<string, BossDefinition>> = Object.fromEntries(
  EXPEDITION_BOSSES.map((b) => [b.bossId, b]),
);

// ---------------------------------------------------------------- chiêu đặc trưng

/**
 * Một chiêu đặc trưng: cách ra đòn không ai khác có.
 * `kind` là tên kiểu đòn (không hai chủ nào trùng). `counterVi` nói ngắn cách đáp trả để HUD hay lời nhắc dùng.
 */
export interface FoeSignature {
  moveId: string;
  kind: string;
  counterVi: string;
  /** chỉ Trùm: pha mở ra chiêu này */
  phase?: number;
}

const sig = (phase: number, moveId: string, kind: string, counterVi: string): FoeSignature => ({ phase, moveId, kind, counterVi });

/** Mỗi pha của mỗi Trùm có một chiêu đặc trưng, ra lần đầu ở chính pha đó. */
export const BOSS_SIGNATURES: Readonly<Record<string, readonly FoeSignature[]>> = {
  sylvan_warden: [
    sig(1, 'syl_trunk_slam', 'felled_trunk', 'Thân cây đổ theo một đường dài. Bước sang ngang.'),
    sig(2, 'syl_bramble_maze', 'shifting_lanes', 'Đứng vào lối trống giữa hai hàng gai. Lối trống đổi chỗ mỗi nhịp.'),
    sig(3, 'syl_worldroot', 'marching_roots', 'Rễ mọc thành hàng, tiến dần về phía bạn. Lùi theo nhịp, nhịp cuối bước chéo.'),
  ],
  boreal_chevalier: [
    sig(1, 'bor_lance_sweep', 'low_lance_sweep', 'Thương quét sát đất ba lượt. Nhảy qua đúng lúc thương tới.'),
    sig(2, 'bor_moon_cleave', 'crescent_cleaves', 'Ba nhát cong rất rộng: trái, giữa, phải. Đứng ở phía nhát không chém.'),
    sig(3, 'bor_frost_cross', 'cross_star', 'Dấu thập rồi dấu chéo rơi đúng chỗ bạn đứng. Bước chéo, nhịp cuối chạy xa.'),
  ],
  chronos_khepri: [
    sig(1, 'chr_sun_beam', 'slowing_sunrays', 'Ba tia nắng, tia sau chậm hơn tia trước. Đứng giữa hai tia.'),
    sig(2, 'chr_sand_timers', 'delayed_trail', 'Cát rơi theo bước chân rồi mới nổ. Cứ đi tiếp, đừng quay lại chỗ cũ.'),
    sig(3, 'chr_zero_hour', 'noon_wedges', 'Kim giờ chém theo hình quạt, nhịp cuối chỉ vòng nắng là an toàn.'),
  ],
  leviathan_sovereign: [
    sig(1, 'lev_swell', 'twin_swells', 'Hai con sóng tròn từ hai góc. Nhảy qua từng vòng sóng.'),
    sig(2, 'lev_tsunami', 'tidal_walls', 'Tường nước tràn qua sân. Nhảy qua tường thấp, chui qua khe của tường cao.'),
    sig(3, 'lev_maelstrom', 'vortex', 'Vòng xoáy siết dần vào giữa. Vào trong vòng, rồi bước ra khi tâm sắp nổ.'),
  ],
  vulcan_titan: [
    sig(1, 'vul_eruption', 'twin_eruptions', 'Cột lửa phun ở chỗ cố định và dưới chân bạn. Rời chỗ có vòng đỏ.'),
    sig(2, 'vul_meteor_hunt', 'meteor_chase', 'Thiên thạch bám theo bạn rồi khựng lại. Thấy nó khựng thì chạy khỏi vòng.'),
    sig(3, 'vul_cataclysm', 'ground_shatter', 'Búa nện tạo sóng đất. Nhảy qua sóng, nhịp cuối đứng gần giữa.'),
  ],
  nocturne_weaver: [
    sig(1, 'noc_needle_fan', 'needle_fan', 'Một kim nhử, rồi quạt kim xoè ra. Đứng vào khe giữa hai kim.'),
    sig(2, 'noc_mirror_court', 'true_false_clones', 'Nhiều bóng lao tới, chỉ bóng có vệt đỏ là thật. Né vệt đỏ, mặc kệ bóng mờ.'),
    sig(3, 'noc_eclipse_storm', 'eclipse_inout', 'Trăng che giữa sân, rồi vành ngoài, rồi nhát chéo. Đổi chỗ trong, ngoài theo nhịp.'),
  ],
  astral_painter_seraphina: [
    sig(1, 'sera_star_feint', 'falling_star_feint', 'Sao nhỏ là nhử. Chờ sao thật cùng vành sáng rồi mới né.'),
    sig(2, 'sera_comet_choir', 'comet_diagonals', 'Sao chổi rơi chéo hai hướng. Đổi hướng né sau mỗi cặp.'),
    sig(3, 'sera_prism_lighthouse', 'rotating_beam', 'Tia sáng xoay quanh lăng kính. Nhảy qua tia, hoặc đứng sau lăng kính.'),
    sig(4, 'sera_first_light', 'moving_dawn', 'Chỉ cột sáng là an toàn, và nó dời đi mỗi nhịp. Đi theo cột sáng.'),
  ],
};
