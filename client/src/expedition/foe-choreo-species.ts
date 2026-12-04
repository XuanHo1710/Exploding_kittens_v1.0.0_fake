/**
 * Chuyển động riêng của 17 loài quái. Mỗi loài có bộ động tác của chính nó, theo thân hình và tính cách.
 * 12 loài thú: foe-choreo-beasts.ts. 14 loài mới và 14 biến thể (đợt 014): foe-choreo-species-b.ts.
 */

import { bluff, sig, type Fx, type Sig } from './foe-choreo-acts';
import { BEASTS } from './foe-choreo-beasts';
import { NEWCOMERS, variantsOf } from './foe-choreo-species-b';

export interface Species {
  acts: Readonly<Record<string, Sig>>;
  /** kiểu đòn sinh tự động → chuỗi động tác (nhiều cách thì ngăn bằng `|`, chọn theo id đòn). Thiếu kiểu nào thì lấy `any`. */
  plan: Readonly<Record<string, string>> & { any: string };
  trail: Fx;
  mark: Fx;
}

const MONSTERS: Readonly<Record<string, Species>> = {
  // thạch: lăn tròn, vươn thành cột rồi đổ ập, phồng lên phun, bẹp thành vũng
  verdant_slime: {
    trail: ['water/ripples', 'actor', 0.45, 'a', { loopMs: 420 }], mark: ['water/splash', undefined, 0.7],
    plan: { any: 'roll pillar', jab: 'roll pillar', bolt: 'spit', feint: 'puddle pillar', special: 'geyser', special_aoe: 'splitburst' },
    acts: {
      roll: sig('slam', [-420, -0.05, 0, -0.1, 'M02', 'm', { sy: 0.78, sx: 1.2 }], [-150, 0.35, 0.08, 0.1, 'L01', 'l', { spin: 0.5, sy: 0.9 }], [0, 1, 0, 0.1, 'L23', 'i', { spin: 1, sx: 1.25, sy: 0.8 }], [170, 0.8, 0.15, 0, 'L45', 'b', { spin: 1, sy: 1.12 }]),
      pillar: sig('slam', [-520, 0.55, 0, 0, 'S01', 'm', { sy: 0.6, sx: 1.4 }], [-220, 0.7, 0.2, -0.1, 'S2', 'o', { sy: 1.75, sx: 0.65, shake: 0.02 }], [0, 1, 0, 0.35, 'S3', 'i', { sy: 0.5, sx: 1.6 }], [240, 0.85, 0, 0, 'S45', 'b', { sy: 1.1, sx: 0.95 }]),
      spit: sig('bolt', [-560, 0, 0, 0, 'S0', 'm', { sx: 0.9, sy: 0.9 }], [-360, -0.02, 0.05, -0.1, 'S1', 'o', { s: 1.1 }], [-200, -0.04, 0.1, -0.16, 'S2', 'o', { s: 1.24, shake: 0.03 }], [0, -0.16, 0.1, 0.18, 'S34', 'i', { s: 0.92, sx: 1.3, sy: 0.75 }], [200, -0.05, 0, 0, 'S5', 'b']),
      puddle: bluff([-380, 0.1, 0, 0, 'G03', 'm', { sy: 0.3, sx: 1.6 }], [0, 0.5, 0, 0, 'G4', 'o', { sy: 0.22, sx: 1.8 }], [200, 0.3, 0.3, 0, 'T03', 'b', { sy: 1.3, sx: 0.8 }]),
      geyser: sig('burst', [-640, 0, 0, 0, 'B0', 'm', { s: 1.08 }], [-480, 0, 0, 0, 'B0', 'm', { s: 0.96 }], [-320, 0, 0, 0, 'B1', 'm', { s: 1.16 }], [-150, 0, 0, 0, 'B2', 'm', { s: 0.9, sy: 0.6, sx: 1.4 }], [0, 0.05, 0.6, 0, 'B34', 'o', { s: 1.25, sy: 1.3, sx: 0.85 }], [280, 0, 0, 0, 'B5', 'b']),
      // tách làm ba rồi nhập lại
      splitburst: sig('burst', [-600, 0, 0, 0, 'B0', 'm', { sy: 0.7, sx: 1.3 }], [-380, 0, 0, 0, 'B1', 'o', { sx: 1.7, sy: 0.6, shake: 0.03 }], [-160, 0, 0.1, 0, 'B2', 'm', { sx: 0.7, sy: 1.25, s: 0.9 }], [0, 0.1, 0, 0, 'B3', 'i', { sx: 1.5, sy: 0.7, s: 1.2 }], [280, 0, 0.2, 0, 'B45', 'b', { sy: 1.1 }]),
      hop: sig('slam', [-200, 0.4, 0, 0, 'M1', 'm', { sy: 0.66, sx: 1.3 }], [-90, 0.7, 1.1, 0, 'M3', 'o', { sy: 1.35, sx: 0.78 }], [0, 0.98, 0, 0, 'L3', 'i', { sy: 0.55, sx: 1.45, z: 0.15 }], [130, 0.7, 0.3, 0, 'M4', 'b', { sy: 1.15, z: -0.3 }]),
    },
  },
  // tiểu yêu: chạy khom ngoằn ngoèo, nhào lộn qua đầu, đâm từ dưới lên, lộn ngược chạy trốn
  briar_goblin: {
    trail: ['spawn/poof', 'actor', 0.3], mark: ['melee/dagger-flurry', undefined, 0.6],
    plan: { any: 'zig jack', combo: 'zig jack zig tumble', syncopate: 'jack jack tumble', feint: 'flipback zig', special: 'ambush', special_aoe: 'whirl' },
    acts: {
      zig: sig('rend', [-260, 0.25, 0, 0.12, 'M03', 'm', { z: 0.7, sy: 0.86 }], [-120, 0.6, 0, 0.16, 'M45', 'l', { z: -0.5, sy: 0.84 }], [0, 1.02, 0.05, 0.22, 'L23', 'i', { z: 0.15, sx: 1.18 }], [110, 0.8, 0.2, -0.1, 'L4', 'o', { z: 0.45 }]),
      jack: sig('rend', [-220, 0.85, 0, 0.3, 'L0', 'm', { sy: 0.7, sx: 1.1 }], [0, 1.05, 0.55, -0.24, 'L24', 'o', { sy: 1.25, sx: 0.9, z: -0.1 }], [150, 0.9, 0.1, 0, 'L5', 'i']),
      tumble: sig('rend', [-380, 0.3, 0, 0.2, 'G02', 'm', { sy: 0.75 }], [-200, 0.7, 1.1, 0.3, 'L1', 'o', { spin: 0.5, sy: 0.82 }], [0, 1.25, 0.1, -0.2, 'B3', 'i', { spin: 1, sx: 1.16 }], [180, 1.1, 0, 0, 'B45', 'o', { spin: 1 }]),
      flipback: bluff([-220, 0.7, 0.05, 0.1, 'L01', 'o', { z: 0.3 }], [0, 0.45, 0.8, -0.3, 'G1', 'o', { spin: -0.5 }], [170, 0.25, 0, 0.1, 'T03', 'i', { spin: -1, sy: 0.85 }]),
      ambush: sig('rend', [-620, 0, 0, 0.3, 'M03', 'm', { sy: 0.7, z: 0.4 }], [-420, 0.2, 0, 0.3, 'M0', 's', { sy: 0.65, z: 0.9, a: 0.35 }], [-200, 1.3, 0.2, 0.2, 'L0', 'm', { z: 0.8, a: 0.35 }], [0, 1.05, 0.35, -0.3, 'L3', 'i', { z: -0.1, sx: 1.2 }], [220, 0.8, 0, 0, 'T03', 'o', { z: -0.4 }]),
      whirl: sig('rend', [-480, 0.1, 0, -0.2, 'B01', 'm', { z: 0.5, sy: 0.85 }], [-240, 0.35, 0.15, 0, 'B12', 'l', { spin: 1, z: -0.4 }], [0, 0.7, 0.2, 0.1, 'B3', 'l', { spin: 3, sx: 1.15 }], [240, 0.5, 0, 0, 'B45', 'o', { spin: 4 }]),
      overarm: sig('burst', [-620, -0.1, 0, -0.1, 'T02', 'm', { z: 0.25 }], [-420, -0.2, 0, -0.34, 'S02', 'o', { sy: 0.9 }], [-260, 0.1, 0.5, 0.25, 'S3', 'i'], [0, -0.05, 0, 0.1, 'G01', 'o', { sy: 0.85 }], [200, -0.12, 0, 0.25, 'G24', 'm', { sy: 0.78 }]),
    },
  },
  // cướp đường: trượt ngửa sát đất, xoay áo choàng chém ngược, tan vào khói hiện trên đầu, quăng lưới
  highway_bandit: {
    trail: ['melee/thrust', 'actor', 0.4], mark: ['melee/sword-slash', undefined, 0.75],
    plan: { any: 'cross twirl', pierce: 'slide slide', combo: 'cross twirl slide', jab: 'cross twirl', special: 'smokecut', special_aoe: 'fan' },
    // `backstab`: chiêu riêng, hiện ra sau lưng rồi quay người đâm
    acts: {
      slide: sig('rend', [-360, -0.2, 0, -0.2, 'M03', 'm'], [-160, 0.2, 0, -0.35, 'L01', 'o', { sy: 0.72, sx: 1.2 }], [0, 1.1, 0, -0.42, 'L23', 'i', { sy: 0.62, sx: 1.4, a: 0.9 }], [190, 1.45, 0, -0.1, 'L45', 'o', { sy: 0.85 }]),
      twirl: sig('rend', [-240, 0.6, 0, -0.06, 'G03', 'm', { z: 0.5 }], [0, 0.95, 0.05, 0.1, 'B23', 'i', { spin: 1, z: -0.25, sx: 1.2 }], [160, 0.75, 0, 0, 'B45', 'o', { spin: 1, z: -0.5 }]),
      cross: sig('rend', [-200, 0.8, 0, -0.15, 'L0', 'm', { z: -0.4 }], [0, 1.05, 0, 0.16, 'L3', 'i', { z: 0.3, sx: 1.14 }], [130, 0.9, 0, 0, 'L4', 'o', { z: 0.5 }]),
      smokecut: sig('rend', [-520, 0, 0, 0, 'G04', 'm'], [-400, 0, 0.1, 0, 'G5', 'm', { a: 0, s: 0.8 }], [-260, 1.45, 0.9, 0.2, 'L0', 's', { a: 0 }], [-150, 1.4, 1.1, 0.25, 'L1', 'm', { a: 0.95 }], [0, 1.02, 0, -0.3, 'L3', 'i', { sx: 1.2 }], [240, 0.6, 0, -0.1, 'B45', 'o']),
      backstab: sig('rend', [-480, 0, 0, 0, 'G03', 'm', { a: 0.6 }], [-300, 1.5, 0, 0, 'G4', 's', { a: 0 }], [-160, 1.45, 0, -0.2, 'L0', 'm', { spin: 0.5 }], [0, 1.05, 0, 0.25, 'L3', 'i', { spin: 0.5, sx: 1.2 }], [220, 0.9, 0, 0, 'L5', 'o', { spin: 1 }]),
      fan: sig('bolt', [-460, -0.15, 0, -0.1, 'S02', 'm', { z: 0.3 }], [-200, -0.05, 0.7, -0.2, 'S2', 'o', { spin: 0.5 }], [0, 0.05, 0.55, 0.1, 'S34', 'i', { spin: 1, sx: 1.1 }], [260, 0, 0, 0, 'S5', 'i', { spin: 1 }]),
      lasso: sig('burst', [-640, 0, 0, -0.1, 'S0', 'm'], [-480, 0, 0.05, 0.1, 'S1', 'm', { z: 0.2 }], [-320, 0, 0.05, -0.14, 'S2', 'm', { z: -0.2 }], [-200, 0.15, 0, 0.26, 'S3', 'i'], [0, -0.1, 0, -0.22, 'S4', 'o', { sx: 0.95 }], [220, -0.18, 0, -0.3, 'S5', 'm']),
    },
  },
  // tinh linh băng: lượn như lá rơi, tụ nhỏ rồi rơi vỡ, nhảy chớp từng nấc, xoay chong chóng
  frost_wisp: {
    trail: ['ice/snowflake-burst', 'actor', 0.35], mark: ['ice/ice-shatter', undefined, 0.7],
    plan: { any: 'flit', sweep: 'drift drift', quake: 'shatterdrop', bolt: 'breathe', jab: 'flit', special: 'pinwheel', special_aoe: 'blizzard' },
    acts: {
      drift: sig('rend', [-520, 0.2, 1.2, -0.2, 'M05', 'm', { z: 0.9 }], [-260, 0.45, 0.8, 0.2, 'B01', 'm', { z: -0.8 }], [0, 0.75, 0.35, -0.1, 'B3', 'm', { z: 0.5, sx: 1.15 }], [180, 0.5, 0.7, 0.1, 'B45', 'm', { z: -0.4 }]),
      shatterdrop: sig('slam', [-560, 0.3, 1.7, 0, 'S01', 'o', { s: 0.85 }], [-180, 0.4, 1.9, 0, 'S2', 'm', { s: 0.8, shake: 0.05 }], [0, 0.5, 0, 0, 'S3', 'i', { s: 1.2, sy: 0.7, sx: 1.3 }], [260, 0.3, 0.6, 0, 'S45', 'b']),
      breathe: sig('bolt', [-420, -0.1, 0.4, -0.15, 'S01', 'm', { s: 1.15 }], [-160, -0.16, 0.5, -0.25, 'S2', 'o', { s: 1.25, shake: 0.02 }], [0, 0.1, 0.3, 0.2, 'S34', 'i', { s: 0.8 }], [220, 0, 0.4, 0, 'S5', 'm']),
      flit: sig('rend', [-360, 0.3, 0.7, 0, 'M1', 's', { z: 0.5 }], [-220, 0.6, 0.5, 0, 'M3', 's', { z: -0.4 }], [0, 1, 0.3, 0.15, 'L23', 'i', { sx: 1.15 }], [150, 0.5, 0.8, -0.1, 'L45', 'o']),
      pinwheel: sig('burst', [-600, 0, 0.5, 0, 'B01', 'm'], [-300, 0.1, 1.3, 0, 'B2', 'l', { spin: 1.5, s: 1.1 }], [0, 0.3, 1, 0, 'B34', 'i', { spin: 4, s: 1.25 }], [280, 0, 0.5, 0, 'B5', 'o', { spin: 5 }]),
      blizzard: sig('burst', [-620, 0, 0.6, 0, 'B0', 'm', { z: 0.9 }], [-420, 0.2, 1, 0, 'B1', 'l', { z: 0, spin: 1 }], [-210, 0, 1.4, 0, 'B2', 'l', { z: -0.9, spin: 2 }], [0, 0.1, 1.8, 0, 'B3', 'l', { spin: 3, s: 1.2 }], [300, 0, 0.5, 0, 'B5', 'i', { spin: 3 }]),
      spiral: sig('bolt', [-220, 0.1, 0.5, 0, 'S1', 'l', { z: 0.6, spin: 0.5 }], [0, 0.2, 1.2, 0.1, 'S3', 'l', { z: -0.6, spin: 1 }], [130, 0.1, 0.8, 0, 'S5', 'm', { spin: 1 }]),
    },
  },
  // người tuyết: vung tay tạt ngang, hai nắm đấm bổ xuống, lấy thịt đè người, ôm bóp
  yeti_brute: {
    trail: ['impacts/heavy-landing', 'actor', 0.45], mark: ['impacts/ground-slam', undefined, 0.6],
    plan: { any: 'haymaker fists', combo: 'haymaker haymaker fists fists', quake: 'chestpound', leap: 'bellyflop', jab: 'haymaker', special: 'bearhug', special_aoe: 'icequake' },
    acts: {
      haymaker: sig('rend', [-380, 0.5, 0, -0.26, 'L0', 'm', { z: 0.5, sx: 0.92 }], [0, 0.98, 0, 0.24, 'L23', 'i', { z: -0.4, sx: 1.2, sy: 0.94 }], [200, 0.85, 0, 0.1, 'L45', 'o', { z: -0.6 }]),
      fists: sig('slam', [-340, 0.7, 0.25, -0.3, 'S01', 'o', { sy: 1.2 }], [0, 0.95, 0, 0.28, 'S3', 'i', { sy: 0.78, sx: 1.2, shake: 0.04 }], [180, 0.9, 0, 0.1, 'S4', 'b']),
      chestpound: sig('slam', [-660, 0, 0, 0, 'T0', 'm'], [-500, 0, 0.05, 0.1, 'T1', 'o', { z: 0.08 }], [-360, 0, 0, -0.1, 'T2', 'o', { z: -0.08 }], [-180, 0.05, 0.5, -0.2, 'S2', 'o', { sy: 1.15 }], [0, 0.15, 0, 0.3, 'B3', 'i', { sy: 0.75, sx: 1.25, shake: 0.05 }], [300, 0.1, 0, 0.15, 'B45', 'b', { sy: 0.92 }]),
      bellyflop: sig('slam', [-640, 0, 0, 0.15, 'M02', 'm', { sy: 0.78, sx: 1.15 }], [-360, 0.5, 1.3, -0.3, 'L1', 'o', { sy: 1.1 }], [-140, 0.85, 1.5, 0.4, 'L2', 'm', { sx: 1.15 }], [0, 1, 0, 0.55, 'L3', 'i', { sy: 0.6, sx: 1.4, shake: 0.05 }], [320, 0.9, 0, 0.3, 'L45', 'b', { sy: 0.85 }]),
      bearhug: sig('slam', [-420, 0.6, 0, -0.1, 'L0', 'm', { sx: 1.2 }], [-120, 0.9, 0.1, -0.2, 'L1', 'o', { sx: 1.25, sy: 1.05 }], [0, 1, 0.2, 0.1, 'L3', 'i', { sx: 0.8, sy: 1.15, shake: 0.06 }], [260, 0.95, 0.1, -0.1, 'L4', 'm', { sx: 0.85, shake: 0.06 }]),
      icequake: sig('slam', [-640, 0.1, 0, -0.1, 'B0', 'm', { sy: 1.1, z: 0.3 }], [-460, 0.15, 0, 0.2, 'B1', 'i', { sy: 0.85, z: 0.3, shake: 0.03 }], [-280, 0.2, 0.2, -0.2, 'B2', 'o', { sy: 1.15, z: -0.3 }], [0, 0.3, 0, 0.25, 'B3', 'i', { sy: 0.72, sx: 1.3, shake: 0.07 }], [320, 0.2, 0, 0, 'B5', 'b']),
      snowroll: sig('slam', [-700, -0.05, 0, 0.3, 'S0', 'm', { sy: 0.8 }], [-540, -0.05, 0, 0.1, 'S1', 'm', { sy: 0.95 }], [-400, -0.1, 0, 0.3, 'S0', 'm', { sy: 0.8 }], [-250, -0.15, 0.1, -0.3, 'S2', 'o', { sy: 1.15 }], [-150, 0.08, 0.1, 0.25, 'S3', 'i'], [0, 0.04, 0, 0.12, 'S4', 'o'], [220, 0, 0, 0, 'S5', 'm']),
    },
  },
  // sâu cát: trườn ngang, cuộn lò xo bật thẳng, chui đất trồi lên, xoáy hố cát, ợ cát
  sand_wyrm: {
    trail: ['nature/quake', 'actor', 0.28], mark: ['nature/earth-spike', undefined, 0.5],
    plan: { any: 'coil', combo: 'sidewind coil sidewind', syncopate: 'sidewind coil tunnel', jab: 'coil', special: 'tunnel', special_aoe: 'sinkhole' },
    acts: {
      sidewind: sig('rend', [-300, 0.2, 0, 0.06, 'M02', 'm', { z: 0.7, sx: 1.12 }], [-130, 0.55, 0, -0.06, 'M35', 'm', { z: -0.6, sx: 1.15 }], [0, 1, 0.1, 0.2, 'L23', 'i', { sx: 1.25 }], [150, 0.75, 0.1, 0, 'L4', 'o', { z: 0.3 }]),
      coil: sig('rend', [-460, -0.15, 0, -0.2, 'G02', 'm', { sx: 0.75, sy: 1.1 }], [-160, -0.2, 0.05, -0.3, 'G3', 'o', { sx: 0.65, sy: 1.2, shake: 0.03 }], [0, 1, 0.2, 0.15, 'L3', 'i', { sx: 1.6, sy: 0.8 }], [200, 0.5, 0.05, 0, 'L45', 'o', { sx: 1.2 }]),
      tunnel: sig('burst', [-620, 0, 0, 0.4, 'B01', 'm', { sy: 0.4, a: 0.9 }], [-460, 0.2, 0, 0.4, 'B2', 'i', { sy: 0.1, a: 0 }], [-200, 0.8, 0, -0.5, 'B2', 's', { sy: 0.1, a: 0 }], [0, 1.02, 1.2, -0.5, 'B3', 'o', { sy: 1.35, sx: 0.9 }], [200, 1.3, 0.6, 0.4, 'B4', 'm'], [340, 1.35, 0, 0.5, 'B5', 'i', { sy: 0.4, a: 0.4 }]),
      sinkhole: sig('slam', [-560, 0.1, 0, 0, 'B0', 'm', { sy: 0.6, sx: 1.25 }], [-240, 0.2, 0, 0, 'B12', 'l', { spin: 1, sy: 0.5 }], [0, 0.4, 0.8, 0, 'B3', 'o', { spin: 2, sy: 1.4, sx: 0.85 }], [300, 0.3, 0, 0, 'B45', 'i', { spin: 2 }]),
      regurgitate: sig('bolt', [-480, -0.1, 0, -0.3, 'S0', 'm', { sy: 1.2 }], [-300, -0.06, 0, -0.1, 'S1', 'm', { sy: 0.95, sx: 1.1 }], [-150, -0.12, 0, -0.35, 'S2', 'o', { sy: 1.25 }], [0, 0.1, 0, 0.25, 'S3', 'i', { sx: 1.25, sy: 0.9 }], [180, 0, 0, 0, 'S45', 'o']),
      swallow: sig('burst', [-700, 0, 0, 0, 'B0', 'm', { sy: 0.7, shake: 0.04 }], [-520, 0.2, 0, 0, 'B1', 'i', { sy: 0.1, a: 0 }], [-260, 1.02, 0, 0, 'B2', 's', { sy: 0.1, a: 0 }], [-120, 1, 0, 0, 'B2', 'm', { sy: 0.3, a: 0.5, sx: 1.4, shake: 0.06 }], [0, 1, 1.4, 0, 'B3', 'o', { sy: 1.6, sx: 1.05 }], [340, 1, 0.2, 0, 'B45', 'i', { sy: 0.9 }]),
      bury: sig('slam', [-320, 0, 0, 0.1, 'B0', 'm', { sy: 0.6, sx: 1.15, shake: 0.03 }], [0, 0, 0, 0.1, 'B1', 'i', { sy: 0.3, sx: 1.3, a: 0.6 }], [320, 0, 0, 0, 'B2', 'm', { sy: 0.5, sx: 1.2, a: 0.7 }]),
    },
  },
  // xác ướp: bước cứng từng nấc, quất băng vải, ngửa ra sau nhả lời nguyền, dựng mình dậy
  tomb_mummy: {
    trail: ['shadow/shadow-tendrils', 'actor', 0.3], mark: ['melee/whip-crack', undefined, 0.8],
    plan: { any: 'shamble', sweep: 'bandagewhip bandagewhip', barrage: 'fling', bolt: 'exhale', jab: 'shamble', special: 'riseup', special_aoe: 'sandtomb' },
    acts: {
      shamble: sig('slam', [-560, 0.2, 0, 0.1, 'M1', 's', { z: 0.1 }], [-400, 0.45, 0, -0.08, 'M2', 's', { z: -0.1 }], [-240, 0.7, 0, 0.12, 'M4', 's', { z: 0.1 }], [0, 0.98, 0, 0.3, 'L3', 'i', { sx: 1.1 }], [220, 0.9, 0, 0.1, 'L5', 's']),
      bandagewhip: sig('rend', [-400, 0, 0, -0.25, 'S01', 'm', { sx: 0.92 }], [-140, 0.1, 0, 0.3, 'S2', 'i', { z: 0.2 }], [0, 0.2, 0, -0.15, 'S34', 'o', { z: -0.3, sx: 1.18 }], [220, 0.1, 0, 0, 'S5', 'm']),
      fling: sig('bolt', [-150, -0.02, 0, -0.12, 'S0', 's', { z: 0.15 }], [0, 0.06, 0, 0.14, 'S3', 'i', { z: -0.1, sx: 1.06 }], [90, 0.02, 0, 0, 'S4', 's']),
      exhale: sig('bolt', [-480, -0.1, 0, -0.45, 'T02', 'm', { sy: 0.9 }], [-180, -0.12, 0, -0.5, 'T3', 'o', { shake: 0.04 }], [0, 0.08, 0, 0.25, 'S3', 'i', { sy: 1.08 }], [260, 0.02, 0, 0, 'S45', 's']),
      riseup: sig('burst', [-680, 0, 0, 0, 'G0', 'm', { sy: 0.4, sx: 1.1, a: 0.8 }], [-420, 0, 0, 0, 'B01', 's', { sy: 0.55 }], [-220, 0, 0.35, -0.1, 'B2', 'o', { sy: 1.15 }], [0, 0, 0.55, 0, 'B34', 'b', { sy: 1.2, s: 1.08 }], [300, 0, 0.1, 0, 'B5', 'm']),
      sandtomb: sig('burst', [-640, 0, 0.1, 0, 'B0', 'm'], [-320, 0, 0.6, 0.06, 'B1', 'm', { z: 0.3, shake: 0.02 }], [0, 0, 0.9, -0.06, 'B3', 'm', { z: -0.1, s: 1.1 }], [320, 0, 0.2, 0, 'B45', 'i']),
      // trói: giơ hai tay, băng vải duỗi dài ra cuốn lấy mục tiêu, rồi ngả người kéo giật về
      wrap: sig('rend', [-640, 0, 0, -0.2, 'T02', 's', { sy: 1.05 }], [-420, 0.1, 0, -0.35, 'S1', 's', { sx: 0.9 }], [-200, 0.3, 0, 0.2, 'S2', 'o', { sx: 1.3, shake: 0.02 }], [0, 0.45, 0, 0.3, 'L3', 'i', { sx: 1.35, sy: 0.92 }], [260, 0.1, 0, -0.3, 'G2', 's', { sx: 0.95, shake: 0.03 }]),
      curse: sig('burst', [-600, 0, 0, 0.2, 'B0', 's', { sy: 0.9 }], [-400, 0, 0, -0.2, 'B1', 's', { sy: 1.05 }], [-200, 0, 0.1, 0.2, 'B2', 's', { shake: 0.04 }], [0, 0.05, 0.25, -0.25, 'B3', 'o', { sy: 1.18 }], [300, 0, 0, 0, 'B5', 's']),
    },
  },
  // nhện độc: bò giật từng nấc, rướn hai chân trước, đu tơ rơi xuống, quay lưng nhả tơ
  venom_spider: {
    trail: ['nature/vine-whip', 'actor', 0.3], mark: ['nature/acid-splash', undefined, 0.55],
    plan: { any: 'skitter rearfang', jab: 'skitter rearfang', feint: 'freeze skitter', combo: 'rearfang rearfang skitter rearfang', special: 'silkdrop', special_aoe: 'webspin' },
    acts: {
      skitter: sig('rend', [-340, 0.2, 0, 0, 'M1', 's', { z: 0.5 }], [-240, 0.45, 0, 0, 'M3', 's', { z: -0.5 }], [-130, 0.75, 0, 0, 'M5', 's', { z: 0.35 }], [0, 1, 0.05, 0.2, 'L23', 'i', { sx: 1.12 }], [120, 0.8, 0, 0, 'L4', 's', { z: -0.2 }]),
      rearfang: sig('rend', [-240, 0.75, 0.15, -0.4, 'L01', 'o', { sy: 1.15 }], [0, 1.05, 0, 0.25, 'L3', 'i', { sy: 0.9, sx: 1.1 }], [140, 0.85, 0, 0, 'L4', 'o']),
      freeze: bluff([-320, 0.3, 0, 0, 'M1', 's', { z: 0.4 }], [-180, 0.55, 0, 0, 'M2', 's', { z: -0.2 }], [0, 0.55, 0, -0.3, 'T1', 'o', { sy: 1.12, shake: 0.05 }], [160, 0.4, 0, 0, 'T3', 's', { z: 0.3 }]),
      silkdrop: sig('slam', [-640, 0.2, 0.4, 0.1, 'M02', 'm'], [-440, 0.7, 3, 0.2, 'G2', 'o', { sy: 1.2, a: 0.85 }], [-200, 1, 2.6, 0, 'G3', 'm', { shake: 0.03 }], [0, 1, 0, 0.1, 'L3', 'i', { sy: 0.7, sx: 1.3, shake: 0.04 }], [240, 0.9, 0.3, 0, 'L45', 'b']),
      webspin: sig('burst', [-480, 0, 0, 0, 'B01', 'm', { spin: 0.5 }], [-200, -0.05, 0.15, 0.25, 'B2', 'o', { spin: 0.5, sy: 0.9 }], [0, 0.1, 0.35, -0.3, 'B34', 'i', { spin: 0.5, sy: 1.1 }], [260, 0, 0, 0, 'B5', 'm', { spin: 1 }]),
      webshot: sig('bolt', [-420, 0, 0, 0, 'S0', 's', { z: 0.25 }], [-260, -0.05, 0, 0.2, 'S1', 's', { z: -0.25, sy: 0.9 }], [-120, -0.08, 0.2, -0.3, 'S2', 'o', { sy: 1.1 }], [0, 0.04, 0.05, 0.2, 'S34', 'i', { sx: 1.1 }], [220, 0, 0, 0, 'S5', 's']),
    },
  },
  // sứa đèn: co bóp để bơi, đung đưa như đèn lồng, chụp xuống ôm đầu, dồn điện bung
  lantern_jelly: {
    trail: ['water/ripples', 'actor', 0.6, 'a', { loopMs: 500 }], mark: ['lightning/zap-hit', undefined, 0.85],
    plan: { any: 'pulse', quake: 'discharge', barrage: 'bubble', bolt: 'pendulum', jab: 'pulse', special: 'engulf', special_aoe: 'stormbell' },
    acts: {
      pulse: sig('rend', [-480, -0.05, 0.6, -0.1, 'M02', 'm', { sx: 1.3, sy: 0.7 }], [-260, 0.3, 1, 0.1, 'M3', 'o', { sx: 0.75, sy: 1.3 }], [-140, 0.4, 0.9, 0.1, 'L0', 'm', { sx: 1.25, sy: 0.75 }], [0, 1, 0.5, 0.35, 'L3', 'o', { sx: 0.8, sy: 1.3 }], [200, 0.6, 0.9, 0, 'L45', 'm', { sx: 1.15, sy: 0.85 }]),
      pendulum: sig('bolt', [-560, 0, 0.9, 0.35, 'S0', 'm', { z: 0.3 }], [-280, 0, 0.9, -0.35, 'S1', 'm', { z: -0.3 }], [0, 0.05, 0.8, 0.4, 'S34', 'm', { z: 0.1, s: 1.08 }], [240, 0, 0.7, 0, 'S5', 'm']),
      bubble: sig('bolt', [-150, 0, 0.6, 0, 'B1', 'm', { sx: 1.15, sy: 0.85 }], [0, 0, 1, 0, 'B3', 'o', { sx: 0.85, sy: 1.18 }], [90, 0, 0.8, 0, 'B4', 'm']),
      discharge: sig('burst', [-620, 0.1, 0.5, 0, 'S01', 'm', { s: 0.85 }], [-320, 0.15, 1.6, 0, 'S2', 'o', { s: 0.95 }], [-120, 0.2, 1.6, 0, 'S2', 'm', { s: 0.8, shake: 0.07 }], [0, 0.25, 1.5, 0, 'S3', 'b', { s: 1.35, sx: 1.15 }], [300, 0.1, 0.6, 0, 'S45', 'm']),
      engulf: sig('burst', [-560, 0.6, 1.8, 0, 'M02', 'm', { sx: 1.2 }], [-240, 1, 2, 0.1, 'L0', 'm', { sx: 1.35, sy: 0.8 }], [0, 1, 0.55, 0, 'L3', 'i', { sx: 0.75, sy: 1.35 }], [280, 1, 1.1, 0, 'L4', 'o', { sx: 1.1 }]),
      stormbell: sig('burst', [-620, 0, 0.7, 0.2, 'B0', 'm', { sx: 1.25, sy: 0.75, z: 0.4 }], [-400, 0.1, 1.3, -0.2, 'B1', 'o', { sx: 0.8, sy: 1.25, z: -0.4 }], [-180, 0.15, 1.1, 0.1, 'B2', 'm', { sx: 1.4, sy: 0.65 }], [0, 0.2, 2, 0, 'B3', 'o', { sx: 0.8, sy: 1.4, s: 1.15 }], [300, 0.1, 0.8, 0, 'B5', 'm']),
      zigarc: sig('burst', [-260, 0.1, 0.8, 0, 'S1', 'm', { z: 0.8 }], [0, 0.15, 1.1, 0, 'S3', 's', { z: -0.2, shake: 0.06, s: 1.12 }], [160, 0.1, 0.8, 0, 'S4', 'm', { z: -0.6 }]),
    },
  },
  // thuỷ thủ chết đuối: đấu kiếm bước dài, lảo đảo say sóng, gạt rồi đâm, cưỡi sóng, vung neo
  drowned_corsair: {
    trail: ['water/splash', 'actor', 0.4], mark: ['melee/thrust', undefined, 0.8],
    plan: { any: 'fence sway', syncopate: 'fence riposte sway', combo: 'fence sway riposte fence', jab: 'sway fence', special: 'tidewalk', special_aoe: 'keelhaul' },
    acts: {
      fence: sig('rend', [-300, 0.5, 0, -0.08, 'L0', 'm', { sx: 0.95 }], [-120, 0.45, 0, -0.16, 'L1', 'o', { sx: 0.9, sy: 1.04 }], [0, 1.05, 0, 0.12, 'L3', 'i', { sx: 1.35, sy: 0.92 }], [170, 0.6, 0, -0.06, 'L5', 'o']),
      sway: sig('rend', [-360, 0.4, 0, 0.24, 'M02', 'm', { z: 0.6 }], [-160, 0.7, 0, -0.24, 'M35', 'm', { z: -0.4 }], [0, 1, 0, 0.28, 'B3', 'i', { z: 0.1, sx: 1.15 }], [160, 0.85, 0, -0.2, 'B4', 'o', { z: -0.35 }]),
      riposte: sig('rend', [-220, 0.7, 0, -0.2, 'G02', 'm', { sx: 0.9 }], [0, 1, 0, 0.2, 'B23', 'i', { sx: 1.2, z: -0.15 }], [130, 0.8, 0, -0.05, 'B4', 'o']),
      tidewalk: sig('slam', [-620, -0.2, 0, -0.1, 'M03', 'm', { sy: 0.85 }], [-360, 0.2, 0.9, -0.25, 'S1', 'o'], [-120, 0.7, 1.2, -0.3, 'S2', 'm'], [0, 1, 0.2, 0.35, 'S3', 'i', { sx: 1.2 }], [280, 1.4, 0, 0.1, 'S45', 'o', { sy: 0.9 }]),
      keelhaul: sig('rend', [-500, 0.1, 0, 0.15, 'B0', 'm', { z: 0.9, sy: 0.9 }], [-200, 0.2, 0, -0.2, 'B1', 'o', { z: 1.1 }], [0, 0.6, 0, 0.2, 'B3', 'i', { z: -0.9, spin: 1, sx: 1.2 }], [260, 0.3, 0, 0, 'B45', 'o', { z: -0.6, spin: 1 }]),
      cock: bluff([-240, 0, 0, 0.15, 'S0', 'm', { z: 0.3 }], [0, -0.02, 0, -0.1, 'S1', 's', { shake: 0.03 }], [150, 0, 0, 0.06, 'T1', 'm']),
      fire: sig('bolt', [-260, 0, 0, 0.1, 'S2', 'm'], [-60, 0.02, 0, 0.12, 'S2', 'l'], [0, -0.1, 0.05, -0.3, 'S3', 'o', { sx: 0.94 }], [180, -0.2, 0, -0.35, 'S45', 'o']),
    },
  },
  // quỷ lửa con: nhảy bánh xe, tung hứng hai bên, lộn ngược phun lửa, múa lửa, lao như sao băng
  ember_imp: {
    trail: ['fire/spirit-flame', 'actor', 0.4, 'a', { loopMs: 420 }], mark: ['fire/fire-ring', undefined, 0.35],
    plan: { any: 'cartwheel', quake: 'firedance', barrage: 'juggle', bolt: 'backspring', jab: 'cartwheel', special: 'cometdive', special_aoe: 'ringdance' },
    acts: {
      cartwheel: sig('rend', [-360, -0.05, 0.1, -0.1, 'T02', 'm', { z: 0.4 }], [-200, 0.35, 0.5, 0, 'M3', 'l', { spin: 0.5 }], [0, 1, 0.15, 0.2, 'L3', 'i', { spin: 1, sx: 1.1 }], [180, 0.7, 0.4, -0.1, 'L45', 'o', { spin: 1, z: -0.4 }]),
      juggle: sig('bolt', [-150, -0.04, 0.35, -0.15, 'S1', 'o', { z: 0.35 }], [0, 0.02, 0.05, 0.2, 'S3', 'i', { z: -0.15 }], [90, 0, 0.25, 0, 'S4', 'o', { z: -0.3 }]),
      backspring: sig('bolt', [-440, 0.1, 0.1, 0.2, 'S0', 'm', { sy: 0.85 }], [-200, -0.15, 1, -0.3, 'S12', 'o', { spin: -1 }], [0, -0.2, 0.6, 0.3, 'S34', 'i', { spin: -1 }], [220, -0.1, 0, 0, 'S5', 'i', { spin: -1 }]),
      firedance: sig('slam', [-600, 0, 0.3, 0, 'T02', 'o', { z: 0.4 }], [-420, 0, 0, 0.1, 'T3', 'i', { z: 0.1, sy: 0.85 }], [-260, 0, 0.4, 0, 'T4', 'o', { z: -0.4 }], [0, 0.1, 0, 0, 'B3', 'i', { spin: 1, sy: 0.8, sx: 1.2 }], [240, 0, 0.3, 0, 'B45', 'o', { spin: 1 }]),
      cometdive: sig('burst', [-620, -0.1, 1.4, -0.1, 'M05', 'o'], [-320, -0.2, 2.2, -0.3, 'L0', 'm'], [0, 0.35, 0.9, 0.45, 'S3', 'i', { sx: 1.2 }], [260, 0.1, 1.2, 0, 'S45', 'o']),
      ringdance: sig('burst', [-600, 0, 0.2, 0, 'B0', 'm'], [-300, 0.1, 0.7, 0, 'B1', 'l', { z: 0.6, spin: 1 }], [0, 0.2, 1, 0, 'B3', 'l', { z: -0.4, spin: 2, s: 1.1 }], [260, 0, 0.2, 0, 'B5', 'o', { spin: 3 }]),
      scorch: sig('rend', [-220, -0.1, 0.05, 0.2, 'M03', 'm', { z: 0.6, sy: 0.85 }], [0, 0.95, 0.05, 0.3, 'L2', 'l', { z: -0.3, sx: 1.3, a: 0.85 }], [170, 1.4, 0.3, -0.1, 'L45', 'o', { z: -0.7 }]),
    },
  },
  // kỳ nhông dung nham: trượt bụng, quay lưng quật đuôi, đớp nhanh, phóng lên từ vũng lửa, lăn bánh xe
  lava_salamander: {
    trail: ['fire/spirit-flame', 'actor', 0.55, 'a', { loopMs: 300 }], mark: ['fire/flame-pillar', undefined, 0.32],
    plan: { any: 'bellyslide snap', leap: 'magmabreach', pierce: 'bellyslide bellyslide', combo: 'snap tailslap snap', special: 'eruption', special_aoe: 'emberspiral' },
    acts: {
      bellyslide: sig('rend', [-380, -0.15, 0, -0.1, 'M02', 'm', { sy: 0.85, sx: 1.1 }], [-160, -0.1, 0, 0.1, 'L0', 'o', { sy: 0.75, sx: 1.2 }], [0, 1.05, 0, 0.06, 'L2', 'l', { sy: 0.66, sx: 1.45 }], [200, 1.5, 0, -0.1, 'L45', 'o', { sy: 0.9, z: 0.5 }]),
      tailslap: sig('rend', [-260, 0.6, 0, 0.12, 'B01', 'm', { spin: 0.5, sy: 0.92 }], [0, 0.85, 0.1, -0.2, 'B3', 'i', { spin: 1, sx: 1.25 }], [170, 0.75, 0, 0, 'B45', 'o', { spin: 1 }]),
      snap: sig('rend', [-220, 0.6, 0, -0.15, 'L0', 'm', { z: 0.25, sy: 1.05 }], [0, 1.02, 0, 0.26, 'L3', 'i', { z: -0.05, sy: 0.85, sx: 1.15 }], [120, 0.85, 0, 0.1, 'L4', 'o', { z: -0.3 }]),
      magmabreach: sig('slam', [-600, 0.1, 0, 0.3, 'M02', 'm', { sy: 0.6, shake: 0.03 }], [-420, 0.3, 0, 0.4, 'L0', 'i', { sy: 0.2, a: 0.1 }], [-200, 0.55, 1.6, -0.4, 'L1', 'o', { sy: 1.1 }], [0, 1, 0, 0.5, 'L3', 'i', { sy: 0.75, sx: 1.25, shake: 0.04 }], [280, 1.15, 0, 0, 'L45', 'o', { sy: 0.9 }]),
      eruption: sig('burst', [-640, -0.1, 0, 0.2, 'S0', 'm', { sy: 0.8 }], [-380, -0.15, 0, -0.35, 'S12', 'o', { sy: 1.2, sx: 0.95 }], [-120, -0.18, 0.05, -0.42, 'S2', 'm', { sy: 1.25, shake: 0.05 }], [0, 0.95, 0, 0.4, 'S34', 'i', { sy: 0.85, sx: 1.2 }], [300, 0.5, 0, 0.1, 'S5', 'm']),
      emberspiral: sig('rend', [-520, 0.2, 0, 0, 'B01', 'l', { spin: 0.5, z: 0.5 }], [-220, 0.4, 0, 0.1, 'B2', 'l', { spin: 1.25, z: -0.5, sy: 0.9 }], [0, 0.6, 0.2, 0, 'B3', 'l', { spin: 2.5, sx: 1.25 }], [260, 0.4, 0, 0, 'B45', 'o', { spin: 3 }]),
      wheel: sig('slam', [-380, -0.1, 0, -0.2, 'G04', 'm', { sy: 0.85 }], [-140, -0.15, 0.1, -0.1, 'G5', 'l', { spin: -0.25 }], [0, 1, 0.05, 0.1, 'G5', 'i', { spin: 2, sy: 0.85 }], [200, 1.4, 0.2, 0, 'L45', 'o', { spin: 2 }]),
    },
  },
  // tín đồ: lướt không bước chân, quỳ khấn rồi bật lên, khua gậy vòng cung, tan thành bóng, rơi từ trời
  cult_acolyte: {
    trail: ['holy/halo', 'actor', 0.4, 'a', { loopMs: 500 }], mark: ['arcane/mana-burst', undefined, 0.6],
    plan: { any: 'glide', quake: 'kneel', leap: 'starfall', sweep: 'staffarc staffarc', jab: 'glide', special: 'shadowstab', special_aoe: 'procession' },
    acts: {
      glide: sig('rend', [-460, 0, 0.15, -0.05, 'M0', 'm', { a: 0.9 }], [-160, 0.55, 0.2, -0.02, 'M0', 'l'], [0, 0.95, 0.1, 0.16, 'L3', 'i', { sx: 1.08 }], [220, 0.6, 0.2, 0, 'L5', 'm']),
      kneel: sig('burst', [-660, 0, 0, 0.25, 'G02', 'm', { sy: 0.78 }], [-300, 0, 0, 0.32, 'G3', 'm', { sy: 0.72, shake: 0.015 }], [0, 0, 0.6, -0.15, 'S3', 'b', { sy: 1.2, s: 1.05 }], [320, 0, 0.1, 0, 'S45', 'm']),
      staffarc: sig('rend', [-420, 0.1, 0.1, -0.2, 'B0', 'm', { z: 0.4 }], [-180, 0.2, 0.35, 0, 'B1', 'm', { z: 0.1 }], [0, 0.3, 0.2, 0.2, 'B3', 'i', { z: -0.45, sx: 1.1 }], [220, 0.15, 0.1, 0, 'B5', 'm', { z: -0.2 }]),
      starfall: sig('slam', [-680, 0, 0.2, 0, 'S0', 'm'], [-440, 0, 2.4, 0, 'S1', 'i', { a: 0, sy: 1.3, sx: 0.8 }], [-220, 1, 2.6, 0, 'S2', 's', { a: 0 }], [-110, 1, 2, 0, 'S2', 'm', { sy: 1.2, sx: 0.85 }], [0, 1, 0.15, 0.1, 'L3', 'i', { sy: 0.85, sx: 1.1 }], [280, 0.8, 0.2, 0, 'L45', 'm']),
      shadowstab: sig('rend', [-560, 0, 0.1, 0.1, 'B0', 'm', { sy: 0.9 }], [-360, 0, 0, 0.2, 'B1', 'i', { sy: 0.1, sx: 1.4, a: 0.4 }], [-170, 0.95, 0, 0, 'B2', 'l', { sy: 0.1, sx: 1.4, a: 0.4 }], [0, 1, 0.25, -0.15, 'L3', 'o', { sy: 1.25, sx: 0.92 }], [260, 0.8, 0.1, 0, 'L45', 'm']),
      procession: sig('burst', [-640, 0, 0.2, 0, 'S0', 'm', { z: 0.5 }], [-420, 0.15, 0.4, 0, 'S1', 'm'], [-200, 0, 0.6, 0, 'S2', 'm', { z: -0.5 }], [0, -0.1, 0.8, 0, 'S3', 'b', { s: 1.1 }], [320, 0, 0.2, 0, 'S5', 'm']),
      summon: sig('burst', [-700, 0, 0.05, 0.15, 'B0', 'm', { sy: 0.92 }], [-440, 0, 0.3, 0, 'B1', 'l', { spin: 0.5 }], [-180, 0, 0.6, 0, 'B2', 'l', { spin: 1, shake: 0.02 }], [0, 0, 1, -0.1, 'B3', 'b', { spin: 1, s: 1.12 }], [320, 0, 0.1, 0, 'B5', 'm', { spin: 1 }]),
    },
  },
  // dơi: bay chao đảo, nhào vòng tròn, đớp sà, giả rơi rồi vút lên, treo ngược thét
  dusk_bat: {
    trail: ['foe-dash', 'actor', 0.5], mark: ['melee/claw-swipe', undefined, 0.65],
    plan: { any: 'flutter nip', jab: 'flutter nip', combo: 'nip loop nip', feint: 'dropfake loop', special: 'hangshriek', special_aoe: 'vortex' },
    acts: {
      flutter: sig('rend', [-400, 0.2, 1.1, 0.1, 'M02', 'm', { z: 0.5 }], [-280, 0.45, 0.5, -0.1, 'M3', 'm', { z: -0.6 }], [-150, 0.75, 1.2, 0.1, 'M5', 'm', { z: 0.4 }], [0, 1, 0.35, 0.3, 'L3', 'i', { z: -0.05 }], [140, 0.8, 1, -0.2, 'L4', 'o', { z: -0.4 }]),
      loop: sig('rend', [-320, 0.4, 0.6, 0.2, 'M03', 'm', { z: 0.2 }], [-160, 0.9, 1.8, -0.3, 'L0', 'm', { spin: -0.5 }], [0, 1, 0.3, 0.3, 'L3', 'm', { spin: -1, sx: 1.1 }], [150, 1.2, 1, -0.1, 'L45', 'o', { spin: -1 }]),
      nip: sig('rend', [-170, 0.8, 0.9, 0.35, 'L1', 'o', { z: 0.3 }], [0, 1.03, 0.4, 0.4, 'L3', 'i', { z: -0.05 }], [110, 0.9, 0.8, 0, 'L4', 'o', { z: -0.35 }]),
      dropfake: bluff([-260, 0.6, 1.6, 0.4, 'L0', 'm', { z: 0.2 }], [0, 0.75, 0.1, 0.5, 'L1', 'i'], [160, 0.4, 1.5, -0.3, 'M3', 'o', { z: -0.5 }]),
      hangshriek: sig('burst', [-560, 0.1, 1.8, 0, 'M05', 'o', { spin: 0.5 }], [-240, 0.15, 1.7, 0, 'S1', 'm', { spin: 0.5, shake: 0.02 }], [0, 0.2, 1.2, 0, 'S3', 'b', { spin: 0.5, s: 1.15 }], [260, 0, 0.7, 0, 'S5', 'm', { spin: 1 }]),
      vortex: sig('burst', [-600, 0.1, 0.5, 0, 'B0', 'm', { z: 0.8 }], [-400, 0.4, 1, 0, 'B1', 'l'], [-200, 0.1, 1.5, 0, 'B2', 'l', { z: -0.8 }], [0, 0.2, 1.9, 0, 'B3', 'l', { s: 1.15 }], [280, 0, 0.6, 0, 'B5', 'i']),
      sonic: sig('burst', [-460, 0, 0.8, 0.2, 'S0', 'm', { sx: 0.75 }], [-180, -0.1, 1, -0.25, 'S2', 'o', { sx: 0.7, sy: 1.1 }], [0, 0.1, 0.8, 0.2, 'S3', 'i', { sx: 1.4, sy: 0.9, shake: 0.06 }], [300, 0, 0.6, 0, 'S45', 'm', { shake: 0.03 }]),
    },
  },
  // hồn rỗng: thấm xuống đất trồi lên, hít hồn giật lùi, run lẩy bẩy bắn, trôi ngang vung lưỡi hái
  hollow_wraith: {
    trail: ['shadow/life-steal', 'actor', 0.45], mark: ['melee/scythe-reap', undefined, 0.65],
    plan: { any: 'phase', barrage: 'tremble', bolt: 'soulpull', sweep: 'reap reap', special: 'seep', special_aoe: 'skullring' },
    acts: {
      phase: sig('rend', [-280, -0.1, 0.5, -0.15, 'L0', 'm', { a: 0.3, z: 0.3 }], [0, 0.95, 0.3, 0.2, 'L2', 'l', { a: 0.55, sx: 1.4 }], [200, 1.6, 0.5, -0.1, 'L4', 'o', { a: 0.2, z: -0.3 }]),
      seep: sig('burst', [-620, 0, 0, 0, 'L0', 'm', { sy: 0.2, a: 0.4 }], [-380, 0.5, 0, 0, 'L0', 'm', { sy: 0.08, a: 0.15, sx: 1.5 }], [-160, 0.95, 0, 0, 'L1', 'm', { sy: 0.1, a: 0.3, sx: 1.4 }], [0, 1, 0.7, -0.2, 'L3', 'o', { sy: 1.5, sx: 0.8 }], [280, 0.7, 0.4, 0, 'L45', 'm', { a: 0.6 }]),
      soulpull: sig('bolt', [-540, 0.1, 0.4, -0.1, 'S0', 'm', { a: 0.7 }], [-260, -0.1, 0.6, -0.4, 'S12', 'm', { s: 1.1 }], [0, -0.25, 0.7, -0.5, 'S3', 'o', { s: 1.2, shake: 0.04 }], [260, 0, 0.4, 0, 'S5', 'm']),
      tremble: sig('bolt', [-150, 0, 0.5, 0.05, 'B1', 's', { z: 0.1, a: 0.7, shake: 0.05 }], [0, 0.04, 0.6, -0.05, 'B3', 's', { z: -0.1, s: 1.06 }], [90, 0, 0.5, 0, 'B4', 'm', { a: 0.8 }]),
      reap: sig('rend', [-440, 0.2, 0.5, 0.3, 'B0', 'm', { z: -0.8, a: 0.6 }], [-160, 0.4, 0.7, 0.1, 'B1', 'm', { z: -1, a: 0.8 }], [0, 0.7, 0.4, -0.25, 'B3', 'i', { z: 0.8, sx: 1.2 }], [240, 0.5, 0.4, 0, 'B5', 'm', { z: 0.9, a: 0.5 }]),
      skullring: sig('burst', [-620, 0, 0.4, 0, 'B0', 'm', { s: 0.9, a: 0.6 }], [-300, 0, 1.2, 0.1, 'B1', 'm', { a: 0.3, s: 1.2 }], [0, 0.2, 0.9, -0.1, 'B34', 'b', { s: 1.35 }], [300, 0, 0.4, 0, 'B5', 'm', { a: 0.7 }]),
    },
  },
  // bướm lăng kính: bay hình số tám, khép mở cánh, khép cánh rơi thẳng, rùng mình rắc phấn, xoắn ốc lên
  prism_moth: {
    trail: ['pickups/collect-burst', 'actor', 0.45], mark: ['holy/smite', undefined, 0.42],
    plan: { any: 'eight', bolt: 'ray', combo: 'eight folddrop eight', feint: 'dazzle folddrop', special: 'aurora', special_aoe: 'shakedust' },
    acts: {
      eight: sig('rend', [-340, 0.5, 0.9, 0.1, 'M02', 'm', { z: 0.7 }], [-220, 0.7, 1.4, 0, 'M3', 'm'], [-110, 0.8, 0.9, -0.1, 'L0', 'm', { z: -0.6 }], [0, 1, 0.6, 0.15, 'L3', 'm', { sx: 1.15 }], [130, 0.85, 1.2, 0, 'L4', 'o', { z: 0.5 }]),
      ray: sig('bolt', [-520, -0.05, 0.7, 0, 'S0', 'm', { sx: 0.6 }], [-340, -0.05, 0.9, 0, 'S1', 'm', { sx: 1.25 }], [-160, -0.1, 1, -0.1, 'S2', 'm', { sx: 0.55 }], [0, -0.1, 1, 0.1, 'S3', 'b', { sx: 1.45, s: 1.05 }], [260, 0, 0.7, 0, 'S5', 'm']),
      dazzle: bluff([-300, 0.4, 1.2, 0, 'T02', 'm', { spin: 1, a: 0.6 }], [0, 0.5, 1.5, 0, 'T3', 'm', { spin: 2, a: 0.35 }], [160, 0.3, 1.1, 0, 'T5', 'm', { spin: 2, z: 0.6 }]),
      folddrop: sig('slam', [-380, 0.7, 1.6, -0.1, 'M05', 'o'], [-150, 0.95, 1.9, 0.1, 'L0', 'm', { sx: 0.45 }], [0, 1, 0.2, 0.3, 'L3', 'i', { sx: 0.7, sy: 1.2 }], [220, 0.8, 1.1, 0, 'L45', 'b', { sx: 1.2 }]),
      shakedust: sig('burst', [-420, 0.2, 1.5, 0.15, 'B0', 'm', { z: 0.6, shake: 0.03 }], [-180, 0.45, 1.6, -0.15, 'B1', 'm', { z: -0.2, shake: 0.09 }], [0, 0.6, 1.4, 0.1, 'B3', 'm', { z: -0.6, shake: 0.09 }], [220, 0.3, 1, 0, 'B5', 'm']),
      aurora: sig('burst', [-640, 0, 0.4, 0, 'S0', 'm', { z: 0.5 }], [-460, 0.1, 0.8, 0, 'S1', 'm', { z: -0.5 }], [-280, 0, 1.3, 0, 'S1', 'm', { z: 0.4 }], [-120, 0, 1.8, 0, 'S2', 'm', { sx: 0.7 }], [0, 0.1, 1.8, 0.1, 'S3', 'b', { sx: 1.35, s: 1.15 }], [300, 0, 0.6, 0, 'S5', 'i']),
      sift: sig('burst', [-300, 0.1, 1.3, -0.1, 'B0', 'm', { z: 0.8, sx: 0.8 }], [0, 0.35, 1.1, 0.2, 'B3', 'm', { z: -0.5, sx: 1.3, shake: 0.06 }], [180, 0.2, 1.4, 0, 'B5', 'm', { z: -0.8 }]),
    },
  },
  // lính gác sao: chỉ đi đường thẳng và góc vuông, đứng khựng như tượng, dịch chỗ rồi giáng xuống
  star_sentinel: {
    trail: ['holy/halo', 'actor', 0.6, 'a', { loopMs: 300 }], mark: ['arcane/star-fall', undefined, 0.5],
    plan: { any: 'rook', jab: 'rook', sweep: 'halo halo', leap: 'meteorlance', special: 'verdict', special_aoe: 'cross' },
    acts: {
      rook: sig('rend', [-460, 0, 0.8, 0, 'M0', 'l'], [-300, 0, 0.8, 0, 'M1', 'l', { z: 0.8 }], [-150, 0.9, 0.8, 0, 'M2', 'l', { z: 0.8 }], [0, 1, 0.2, 0.1, 'L3', 'l', { sx: 1.1 }], [200, 1, 0.9, 0, 'L5', 'l']),
      halo: sig('rend', [-400, 0.3, 0.4, 0, 'B0', 'l', { z: 0.9 }], [-200, 0.6, 0.4, 0, 'B1', 'l', { spin: 0.5 }], [0, 0.3, 0.4, 0, 'B3', 'l', { z: -0.9, spin: 1, s: 1.1 }], [180, 0, 0.4, 0, 'B5', 'l', { spin: 1 }]),
      meteorlance: sig('slam', [-620, 0.1, 0.3, -0.2, 'S0', 'm'], [-400, 0.5, 2.4, -0.1, 'S1', 'o'], [-140, 0.5, 2.4, 0.5, 'L0', 's', { shake: 0.02 }], [0, 1, 0.1, 0.6, 'L3', 'i', { sx: 1.3 }], [280, 0.7, 0.4, 0, 'L45', 'o']),
      verdict: sig('burst', [-620, 0, 0.5, 0, 'T0', 'l', { s: 1.1 }], [-340, 0, 1.2, 0, 'S1', 'l', { s: 1.15 }], [-160, 0.95, 1.6, 0, 'S2', 's', { s: 1.1 }], [0, 1, 0.3, 0, 'S3', 'i', { sy: 1.1 }], [280, 0.8, 0.6, 0, 'S5', 'l']),
      cross: sig('burst', [-560, 0, 1, 0, 'B0', 'l', { z: 0.8 }], [-380, 0, 1, 0, 'B1', 's', { z: -0.8 }], [-200, 0, 1.6, 0, 'B2', 's'], [0, 0, 0.7, 0, 'B3', 's', { s: 1.25 }], [260, 0, 0.4, 0, 'B5', 'l']),
      satellite: sig('bolt', [-260, 0.2, 0.7, 0, 'B1', 'l', { spin: 1, z: 0.6 }], [0, 0.3, 1, 0, 'S3', 'l', { spin: 2, z: -0.6 }], [140, 0.2, 0.7, 0, 'S4', 'l', { spin: 2 }]),
    },
  },
};

/** 17 loài quái, 12 loài thú, 14 loài mới (đợt 014) và 14 biến thể dựng từ loài gốc. */
export const SPECIES: Readonly<Record<string, Species>> = { ...MONSTERS, ...BEASTS, ...NEWCOMERS, ...variantsOf({ ...MONSTERS, ...BEASTS }) };
