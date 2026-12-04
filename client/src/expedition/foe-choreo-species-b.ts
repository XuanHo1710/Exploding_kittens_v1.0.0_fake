/**
 * Đợt 014: chuyển động riêng của 14 loài mới, và nết riêng của 14 biến thể.
 * Cùng cách viết với foe-choreo-species.ts: mỗi động tác là chuỗi khung [mốc ms, w, độ cao, độ nghiêng, hàng+khung, cách chuyển, thêm].
 * Hàng sheet battle2 của quái: M đi, L lao, S chiêu, B chiêu 2, G thủ, X choáng, T khiêu khích, E nổi giận.
 * Hàng nào vẽ chiêu nào theo tools/expedition/battle2_foe_species_a.py và _b.py (agent A, B): vd bọ giáp gai
 * lăn ở hàng S, sập mai ở hàng T; chó xương tru ở hàng S, đứng hai chân giáng xuống ở hàng B.
 *
 * Biến thể dùng lại bộ động tác của loài gốc (cùng bố cục sheet), chỉ phủ thêm nết theo tính chất:
 * Nhanh Nhẹn lấy đà ngắn và nảy cao, Bọc Giáp nặng và nhún sâu, Dễ Nổ phình to trước cú chạm, Cuồng Nộ ngả mạnh và rung.
 */

import { bluff, sig, type Fx, type Row, type Sig } from './foe-choreo-acts';
import type { Species } from './foe-choreo-species';
import { MONSTER_VARIANT_BASE } from '../../../shared/src';

export const NEWCOMERS: Readonly<Record<string, Species>> = {
  // ---------------------------------------------------------------- Vùng I
  // bọ giáp gai: bò lạch bạch, cuộn tròn lăn húc, cắm sừng bẩy lên, bật lên sập mai cho gai văng
  thorn_beetle: {
    trail: ['nature/thorns', 'actor', 0.4], mark: ['impacts/heavy-landing', undefined, 0.7],
    plan: { any: 'scuttle hornpry', special: 'wheel', special_aoe: 'spinerain' },
    acts: {
      scuttle: sig('rend', [-320, 0.3, 0, 0, 'M13', 's', { z: 0.4 }], [-150, 0.7, 0, 0.1, 'M45', 's', { z: -0.3 }], [0, 1, 0, 0.2, 'L3', 'i', { sx: 1.12 }], [150, 0.8, 0, 0, 'L5', 'o']),
      rollcurl: sig('slam', [-620, -0.1, 0, 0.1, 'S01', 'm', { sy: 0.8 }], [-420, -0.15, 0, 0, 'S2', 'o', { sy: 0.72, sx: 1.15, shake: 0.03 }], [-200, 0.4, 0, 0, 'S3', 'l', { spin: 1, sy: 0.75 }], [0, 1, 0, 0, 'S4', 'i', { spin: 2, sx: 1.2, sy: 0.8 }], [240, 0.75, 0.2, 0, 'S5', 'b', { spin: 2 }]),
      hornpry: sig('rend', [-300, 0.6, 0, 0.3, 'L01', 'm', { sy: 0.85 }], [0, 1, 0.2, -0.35, 'L23', 'i', { sy: 1.15 }], [180, 0.85, 0, -0.1, 'L45', 'o']),
      shelldrop: sig('slam', [-600, 0, 0, 0, 'T01', 'm', { sy: 0.8 }], [-320, 0.1, 1.2, -0.2, 'T2', 'o', { sy: 1.15 }], [-120, 0.15, 1.5, 0.1, 'T3', 'm'], [0, 0.2, 0, 0.2, 'T4', 'i', { sy: 0.7, sx: 1.3, shake: 0.05 }], [260, 0.1, 0, 0, 'T5', 'b']),
      wheel: sig('slam', [-760, -0.2, 0, 0, 'S0', 'm', { sy: 0.8 }], [-520, -0.25, 0, 0, 'S1', 'o', { sy: 0.7, sx: 1.2, shake: 0.03 }], [-300, 0.6, 0.3, 0, 'S23', 'l', { spin: 2 }], [0, 1.1, 0, 0, 'S4', 'i', { spin: 4, sx: 1.25, sy: 0.8, shake: 0.04 }], [280, 0.6, 0.4, 0, 'S5', 'b', { spin: 4 }]),
      spinerain: sig('burst', [-600, 0, 0, 0, 'B0', 'm', { shake: 0.02 }], [-360, 0, 0.1, 0.1, 'B1', 'o', { sx: 1.1, shake: 0.04 }], [-160, 0, 0.3, -0.1, 'B2', 'o', { sy: 1.15 }], [0, 0, 0.1, 0, 'B34', 'i', { s: 1.15, shake: 0.05 }], [280, 0, 0, 0, 'B5', 'b']),
    },
  },
  // tiên phấn: chao cánh lơ lửng, thổi bụm phấn, búng cánh hoa, xoay tròn rải phấn
  pollen_sprite: {
    trail: ['nature/healing-bloom', 'actor', 0.35], mark: ['pickups/collect-burst', undefined, 0.55],
    plan: { any: 'flutter darts', special: 'dream', special_aoe: 'storm' },
    acts: {
      flutter: sig('rend', [-300, 0.3, 1.2, 0, 'M1', 's', { z: 0.5 }], [-140, 0.65, 0.9, 0, 'M3', 's', { z: -0.4 }], [0, 0.95, 0.7, 0.15, 'L3', 'i'], [160, 0.5, 1.1, 0, 'L5', 'o']),
      puff: sig('bolt', [-520, 0, 1, -0.1, 'S01', 'm', { z: 0.4 }], [-300, -0.05, 1.2, -0.2, 'S2', 'o', { s: 1.1 }], [0, 0.05, 1, 0.15, 'S34', 'i', { s: 0.94 }], [220, 0, 1.1, 0, 'S5', 'm']),
      darts: sig('bolt', [-220, 0, 1.1, -0.1, 'L01', 'm', { z: 0.5 }], [0, 0.05, 1, 0.15, 'L23', 'i', { z: -0.3 }], [140, 0, 1.15, 0, 'L4', 'o']),
      drift: sig('burst', [-560, 0, 0.8, 0, 'B01', 'm', { spin: 0.5 }], [-280, 0.1, 1.3, 0, 'B23', 'l', { spin: 1 }], [0, 0.2, 0.9, 0, 'B4', 'o', { spin: 1.5, s: 1.1 }], [260, 0, 1, 0, 'B5', 'm', { spin: 2 }]),
      dream: sig('burst', [-640, 0.2, 1.4, 0, 'S0', 'm'], [-380, 0.8, 2, 0, 'S1', 'o', { s: 0.9 }], [-160, 1, 1.8, 0.1, 'S2', 'm', { shake: 0.02 }], [0, 1, 1.5, 0.2, 'S34', 'i', { s: 1.15 }], [280, 0.5, 1.2, 0, 'S5', 'o']),
      storm: sig('burst', [-600, 0, 0.8, 0, 'B0', 'm'], [-380, 0, 1.4, 0, 'B12', 'l', { spin: 1 }], [-160, 0, 2, 0, 'B3', 'l', { spin: 2, s: 1.1 }], [0, 0.1, 1.6, 0, 'B4', 'i', { spin: 3, s: 1.2 }], [300, 0, 1, 0, 'B5', 'o', { spin: 3 }]),
    },
  },
  // ---------------------------------------------------------------- Vùng II
  // linh miêu tuyết: rạp mình rình, chìm vào tuyết rồi vồ lên, ba vuốt cào, tan vào bão tuyết vồ từ sau
  frost_lynx: {
    trail: ['ice/snowflake-burst', 'actor', 0.3], mark: ['melee/claw-swipe', undefined, 0.75],
    plan: { any: 'rake pounce', special: 'blizzpounce', special_aoe: 'whirl' },
    acts: {
      ambush: sig('slam', [-760, 0, 0, 0.2, 'S01', 'm', { sy: 0.7 }], [-600, 0.1, 0, 0.2, 'S2', 'i', { sy: 0.3, a: 0.4 }], [-300, 0.9, 0, 0, 'S2', 's', { sy: 0.2, a: 0 }], [-80, 1, 0.4, -0.2, 'S3', 'o', { sy: 1.2, a: 1 }], [0, 1.05, 0.9, 0.3, 'S4', 'i', { sx: 1.2 }], [220, 0.85, 0, 0, 'S5', 'b']),
      rake: sig('rend', [-200, 0.8, 0.1, -0.15, 'L01', 'o', { z: 0.4 }], [0, 1.05, 0, 0.2, 'L23', 'i', { z: -0.3, sx: 1.15 }], [130, 0.9, 0, 0, 'L4', 'o']),
      stalk: bluff([-300, 0.2, 0, 0.3, 'T01', 's', { sy: 0.75 }], [0, 0.5, 0.2, 0.1, 'T23', 'o', { sy: 0.85 }], [180, 0.35, 0, 0.2, 'T45', 'm', { sy: 0.78 }]),
      pounce: sig('slam', [-380, 0.3, 0, 0.3, 'L0', 'm', { sy: 0.72 }], [-180, 0.7, 1.1, -0.2, 'L2', 'o', { sy: 1.1 }], [0, 1.05, 0, 0.3, 'L3', 'i', { sx: 1.25, sy: 0.85 }], [200, 0.9, 0, 0, 'L5', 'o']),
      blizzpounce: sig('rend', [-640, 0, 0, 0, 'B0', 'm', { a: 0.7 }], [-460, 0.4, 0, 0, 'B1', 's', { a: 0 }], [-220, 1.4, 0.3, 0, 'B2', 'm', { a: 0.9, spin: 0.5 }], [0, 1.05, 0.2, 0.3, 'B34', 'i', { spin: 0.5, sx: 1.2 }], [260, 0.9, 0, 0, 'B5', 'o', { spin: 1 }]),
      whirl: sig('rend', [-520, 0, 0, 0, 'B01', 'm', { sy: 0.85 }], [-260, 0.2, 0.4, 0, 'B23', 'l', { spin: 1 }], [0, 0.5, 0.2, 0.1, 'B3', 'i', { spin: 2, sx: 1.2 }], [260, 0.3, 0, 0, 'B5', 'o', { spin: 3 }]),
    },
  },
  // người đá băng: bước nặng nề, giơ tay rất lâu rồi đập, đấm chậm từng cú, dậm cho gai băng trồi
  glacier_golem: {
    trail: ['ice/ice-crystal', 'actor', 0.45], mark: ['impacts/ground-slam', undefined, 0.75],
    plan: { any: 'stomp jab', special: 'avalanche', special_aoe: 'iceage' },
    acts: {
      stomp: sig('slam', [-500, 0.3, 0.2, -0.1, 'M13', 's'], [-200, 0.7, 0, 0.1, 'M45', 's'], [0, 0.95, 0, 0.25, 'L3', 'i', { sx: 1.15, shake: 0.04 }], [220, 0.85, 0, 0, 'L5', 'b']),
      overhead: sig('slam', [-900, 0, 0, 0, 'S0', 'm'], [-640, 0.05, 0.1, -0.2, 'S1', 'o', { sy: 1.1 }], [-360, 0.1, 0.15, -0.35, 'S2', 'm', { sy: 1.18, shake: 0.02 }], [-120, 0.5, 0.1, -0.3, 'S2', 'm', { sy: 1.2, shake: 0.03 }], [0, 0.95, 0, 0.35, 'S3', 'i', { sy: 0.75, sx: 1.3, shake: 0.06 }], [320, 0.9, 0, 0.15, 'S45', 'b']),
      jab: sig('slam', [-420, 0.4, 0, -0.15, 'L01', 'm', { z: 0.3 }], [0, 0.95, 0, 0.2, 'L23', 'i', { z: -0.2, sx: 1.15, shake: 0.03 }], [220, 0.8, 0, 0, 'L45', 'o']),
      spikestomp: sig('slam', [-640, 0, 0.3, -0.1, 'B01', 'o', { sy: 1.1 }], [-300, 0, 0.5, -0.2, 'B2', 'm', { sy: 1.12 }], [0, 0.1, 0, 0.15, 'B3', 'i', { sy: 0.78, sx: 1.25, shake: 0.06 }], [300, 0.05, 0, 0, 'B45', 'b']),
      avalanche: sig('slam', [-900, 0, 0, 0, 'T0', 'm'], [-640, 0, 0.2, -0.2, 'T23', 'o', { s: 1.08 }], [-380, 0.4, 0.5, -0.35, 'S2', 'm', { s: 1.12, shake: 0.03 }], [0, 1, 0, 0.4, 'S3', 'i', { sy: 0.7, sx: 1.35, shake: 0.07 }], [340, 0.9, 0, 0.1, 'S45', 'b']),
      iceage: sig('burst', [-900, 0, 0, 0, 'E0', 'm', { shake: 0.02 }], [-600, 0, 0.1, 0, 'E12', 'o', { s: 1.08, shake: 0.03 }], [-300, 0, 0.4, -0.2, 'B2', 'm', { s: 1.12 }], [0, 0.1, 0, 0.2, 'B3', 'i', { sy: 0.75, sx: 1.3, shake: 0.07 }], [340, 0, 0, 0, 'B5', 'b']),
    },
  },
  // ---------------------------------------------------------------- Vùng III
  // bọ cạp cát: bò ngang giật cục, kẹp càng giữ rồi cong đuôi chích, giương đuôi nhử
  dune_scorpion: {
    trail: ['spawn/poof', 'actor', 0.35], mark: ['melee/thrust', undefined, 0.7],
    plan: { any: 'skitter scissor', special: 'sunsting', special_aoe: 'tailstorm' },
    acts: {
      skitter: sig('rend', [-340, 0.25, 0, 0, 'M1', 's', { z: 0.6 }], [-180, 0.6, 0, 0, 'M3', 's', { z: -0.6 }], [0, 1, 0, 0.15, 'L3', 'i'], [140, 0.8, 0, 0, 'L4', 's']),
      pinch: sig('rend', [-280, 0.7, 0, -0.1, 'S01', 'm', { sx: 1.15 }], [0, 1.02, 0, 0.1, 'S2', 'i', { sx: 0.85, shake: 0.03 }], [160, 0.95, 0, 0, 'S2', 's', { sx: 0.85 }]),
      sting: sig('rend', [-320, 0.95, 0.2, -0.3, 'S2', 'm', { sy: 1.15 }], [-140, 0.95, 0.35, -0.4, 'S3', 'o', { sy: 1.2, shake: 0.02 }], [0, 1, 0.1, 0.35, 'S4', 'i', { sy: 0.88 }], [200, 0.8, 0, 0, 'S5', 'o']),
      scissor: sig('rend', [-220, 0.75, 0, 0, 'L01', 'o', { z: 0.35, sx: 1.2 }], [0, 1.02, 0, 0.12, 'L23', 'i', { z: -0.25, sx: 0.85 }], [140, 0.85, 0, 0, 'L4', 'o']),
      raise: bluff([-260, 0.3, 0.1, -0.2, 'T01', 's', { sy: 1.1 }], [0, 0.5, 0.2, -0.3, 'T23', 'o', { sy: 1.18, shake: 0.03 }], [180, 0.35, 0, 0, 'T4', 'm']),
      sunsting: sig('rend', [-620, 0.2, 0, 0.2, 'M03', 's', { z: 0.6 }], [-380, 0.95, 0, -0.1, 'L1', 'o', { sx: 1.2 }], [-180, 1, 0.3, -0.45, 'S2', 'm', { sy: 1.25, shake: 0.03 }], [0, 1.02, 0.05, 0.4, 'S34', 'i', { sy: 0.85, shake: 0.04 }], [260, 0.85, 0, 0, 'S5', 'o']),
      tailstorm: sig('bolt', [-260, 0, 0.1, -0.3, 'B01', 'm', { z: 0.5 }], [0, 0.1, 0.1, 0.3, 'B23', 'i', { z: -0.5 }], [160, 0, 0, 0, 'B45', 'o']),
    },
  },
  // thần đèn cát: lơ lửng, xoay tay gọi lốc, ảo ảnh lao trước rồi thân thật, thu vào đèn rồi phun
  sand_djinn: {
    trail: ['nature/tornado', 'actor', 0.35], mark: ['holy/sunburst', undefined, 0.5],
    plan: { any: 'float conjure', special: 'lamp', special_aoe: 'sandstorm' },
    acts: {
      float: sig('rend', [-320, 0.35, 1.2, 0, 'M1', 's', { z: 0.5 }], [-150, 0.7, 1, 0, 'M3', 's', { z: -0.4 }], [0, 1, 0.8, 0.15, 'L3', 'i', { sx: 1.1 }], [160, 0.6, 1.1, 0, 'L5', 'o']),
      conjure: sig('bolt', [-560, 0, 1, 0.1, 'S01', 'm', { spin: 0.25 }], [-300, -0.05, 1.2, -0.2, 'S2', 'o', { s: 1.1 }], [0, 0.1, 1, 0.25, 'S34', 'i', { s: 0.95 }], [240, 0, 1.1, 0, 'S5', 'm']),
      mirage: bluff([-260, 0.4, 0.8, 0, 'T01', 's', { a: 0.5 }], [0, 0.8, 0.7, 0.2, 'T23', 'o', { a: 0.35, sx: 1.1 }], [180, 0.2, 0.9, 0, 'T4', 'm', { a: 1 }]),
      strike: sig('rend', [-360, -0.1, 1.2, -0.2, 'L0', 'm', { a: 0.6 }], [-180, 1.3, 0.9, 0, 'L1', 's', { a: 0.2 }], [0, 1.02, 0.6, 0.3, 'L23', 'i', { a: 1, sx: 1.15 }], [200, 0.8, 0.9, 0, 'L45', 'o']),
      whirl: sig('burst', [-520, 0, 0.9, 0, 'B01', 'm', { spin: 0.5 }], [-260, 0, 1.3, 0, 'B2', 'l', { spin: 1.5, sy: 1.15 }], [0, 0, 1.1, 0, 'B34', 'i', { spin: 2.5, s: 1.12 }], [260, 0, 1, 0, 'B5', 'o', { spin: 3 }]),
      lamp: sig('burst', [-700, 0, 1, 0, 'G0', 'm'], [-480, 0, 0.6, 0, 'G2', 'i', { s: 0.6, a: 0.7 }], [-240, 0, 0.3, 0, 'G3', 'm', { s: 0.5, shake: 0.03 }], [0, 0.15, 1.5, 0, 'S34', 'o', { s: 1.25, sy: 1.25 }], [280, 0, 1.1, 0, 'S5', 'm']),
      sandstorm: sig('burst', [-620, 0, 1, 0, 'E01', 'm', { spin: 0.5 }], [-360, 0, 1.5, 0, 'E2', 'l', { spin: 1.5, s: 1.1 }], [-140, 0, 2, 0, 'B2', 'l', { spin: 2.5 }], [0, 0, 1.6, 0, 'B34', 'i', { spin: 3.5, s: 1.25 }], [300, 0, 1, 0, 'B5', 'o', { spin: 4 }]),
    },
  },
  // ---------------------------------------------------------------- Vùng IV
  // lươn vực sâu: trườn lượn sóng, co mình tích điện rồi duỗi thẳng phóng, cuộn quấn giật
  abyss_eel: {
    trail: ['water/ripples', 'actor', 0.35, 'a', { loopMs: 360 }], mark: ['lightning/lightning-strike', undefined, 0.5],
    plan: { any: 'slither coilbite', special: 'netlash', special_aoe: 'undercurrent' },
    acts: {
      slither: sig('rend', [-340, 0.25, 0, 0, 'M02', 's', { z: 0.7 }], [-160, 0.6, 0, 0, 'M35', 's', { z: -0.7 }], [0, 1, 0.1, 0.2, 'L3', 'i', { sx: 1.25 }], [150, 0.8, 0, 0, 'L4', 'o']),
      charge: sig('bolt', [-640, -0.1, 0, -0.1, 'S01', 'm', { sx: 0.8, sy: 1.1 }], [-420, -0.15, 0, -0.2, 'S2', 'o', { sx: 0.75, shake: 0.03 }], [-180, -0.18, 0, -0.25, 'S2', 'm', { sx: 0.72, shake: 0.05 }], [0, 0.05, 0, 0.25, 'S34', 'i', { sx: 1.3, sy: 0.85 }], [220, 0, 0, 0, 'S5', 'o']),
      coilbite: sig('rend', [-300, 0.6, 0, -0.2, 'L01', 'm', { sx: 0.8 }], [0, 1.05, 0.15, 0.2, 'L23', 'i', { sx: 1.35, sy: 0.85 }], [160, 0.8, 0, 0, 'L45', 'o', { sx: 1.1 }]),
      wrap: sig('rend', [-480, 0.4, 0, 0, 'M03', 's', { z: 0.6, sx: 1.1 }], [-200, 0.95, 0.2, -0.2, 'L1', 'o', { sx: 1.35 }], [0, 1, 0.1, 0.1, 'B3', 'i', { spin: 1, shake: 0.05 }], [260, 0.9, 0, 0, 'B45', 'm', { spin: 1, shake: 0.04 }]),
      netlash: sig('bolt', [-640, 0, 0, 0, 'B01', 'm', { z: 0.6 }], [-420, 0, 0.2, 0.2, 'B2', 'o', { z: -0.6, shake: 0.03 }], [-200, -0.1, 0.3, -0.3, 'S2', 'm', { shake: 0.05 }], [0, 0.1, 0.1, 0.3, 'S34', 'i', { sx: 1.25 }], [260, 0, 0, 0, 'S5', 'o']),
      undercurrent: sig('burst', [-560, 0, 0, 0, 'E01', 'm', { shake: 0.03 }], [-280, 0, 0.2, 0, 'E2', 'l', { spin: 1, shake: 0.04 }], [0, 0.1, 0.4, 0, 'B3', 'i', { spin: 2, s: 1.15, shake: 0.06 }], [280, 0, 0, 0, 'B5', 'o', { spin: 2 }]),
    },
  },
  // cá nóc mìn: dập dềnh, phình to dần rồi nổ gai, phồng bụng nảy húc, phun gai lên trời
  puffer_mine: {
    trail: ['levia-bubble', 'actor', 0.3], mark: ['explosions/big-explosion', undefined, 0.45],
    plan: { any: 'bob bump', special: 'mine', special_aoe: 'minefield' },
    acts: {
      bob: sig('rend', [-320, 0.3, 0.8, 0, 'M1', 's', { s: 1.05 }], [-150, 0.65, 0.6, 0, 'M3', 's', { s: 0.95 }], [0, 1, 0.5, 0.1, 'L3', 'i', { s: 1.12 }], [160, 0.6, 0.7, 0, 'L5', 'o']),
      inflate: sig('burst', [-860, 0, 0.6, 0, 'S0', 'm'], [-620, 0, 0.6, 0, 'S1', 'm', { s: 1.12 }], [-380, 0, 0.6, 0, 'S2', 'm', { s: 1.26, shake: 0.02 }], [-150, 0, 0.6, 0, 'S2', 'm', { s: 1.4, shake: 0.05 }], [0, 0.05, 0.7, 0, 'S34', 'i', { s: 1.05, sx: 1.2 }], [260, 0, 0.6, 0, 'S5', 'b', { s: 0.9 }]),
      bump: sig('slam', [-460, -0.1, 0.5, 0, 'M02', 'm', { s: 1.15 }], [-160, 0.4, 0.8, 0, 'M3', 'o', { s: 1.2 }], [0, 1, 0.4, 0.1, 'L3', 'i', { sx: 1.25, sy: 0.85 }], [220, 0.6, 0.7, 0, 'L45', 'b', { s: 1.05 }]),
      spout: sig('bolt', [-520, 0, 0.6, 0, 'B01', 'm', { s: 1.1 }], [-240, 0, 0.9, -0.2, 'B2', 'o', { s: 1.2, sy: 1.15 }], [0, 0, 0.7, 0.1, 'B34', 'i', { s: 0.95 }], [240, 0, 0.6, 0, 'B5', 'm']),
      mine: sig('burst', [-860, 0, 0.6, 0, 'E0', 'm', { s: 1.05 }], [-560, 0.3, 0.6, 0, 'E1', 'm', { s: 1.2, shake: 0.02 }], [-280, 0.8, 0.6, 0, 'E2', 'm', { s: 1.35, shake: 0.04 }], [0, 1, 0.5, 0, 'S34', 'i', { s: 1.5, shake: 0.06 }], [300, 0.6, 0.6, 0, 'S5', 'b', { s: 0.9 }]),
      minefield: sig('bolt', [-300, 0, 0.6, 0, 'B01', 'm', { s: 1.15, z: 0.4 }], [0, 0, 0.8, 0, 'B3', 'i', { s: 0.95, z: -0.4 }], [180, 0, 0.6, 0, 'B5', 'o']),
    },
  },
  // ---------------------------------------------------------------- Vùng V
  // sên dung nham: bò dẹt kéo vệt, vươn thành cột rồi đổ ụp, phồng má nhổ xỉ
  magma_slug: {
    trail: ['vulcan-slag', 'actor', 0.3], mark: ['fire/flame-pillar', undefined, 0.4],
    plan: { any: 'crawl rear', special: 'volcano', special_aoe: 'flood' },
    acts: {
      crawl: sig('rend', [-420, 0.2, 0, 0, 'M13', 'l', { sx: 1.15, sy: 0.88 }], [-200, 0.6, 0, 0, 'M45', 'l', { sx: 1.25, sy: 0.82 }], [0, 1, 0, 0.1, 'L3', 'i', { sx: 1.3 }], [180, 0.8, 0, 0, 'L5', 'l']),
      ooze: sig('slam', [-560, 0.1, 0, 0, 'M03', 'l', { sx: 1.2, sy: 0.85 }], [-300, 0.5, 0, 0, 'M45', 'l', { sx: 1.3, sy: 0.8 }], [0, 1, 0, 0.1, 'L23', 'i', { sx: 1.35, sy: 0.8 }], [240, 0.85, 0, 0, 'L45', 'l', { sx: 1.15 }]),
      rear: sig('slam', [-640, 0.3, 0, 0, 'S01', 'm', { sy: 0.7, sx: 1.3 }], [-360, 0.6, 0.6, -0.1, 'S2', 'o', { sy: 1.6, sx: 0.7 }], [-120, 0.9, 0.9, 0.2, 'S2', 'm', { sy: 1.7, sx: 0.65, shake: 0.02 }], [0, 1, 0, 0.3, 'S3', 'i', { sy: 0.5, sx: 1.6, shake: 0.05 }], [260, 0.85, 0, 0, 'S45', 'b', { sy: 1.1 }]),
      hawk: sig('bolt', [-520, 0, 0, -0.1, 'B01', 'm', { sy: 1.1 }], [-260, -0.05, 0.1, -0.25, 'B2', 'o', { s: 1.15, shake: 0.03 }], [0, 0.05, 0, 0.25, 'B34', 'i', { sx: 1.25, sy: 0.8 }], [220, 0, 0, 0, 'B5', 'm']),
      volcano: sig('burst', [-760, 0, 0, 0, 'E0', 'm', { sy: 0.85 }], [-520, 0, 0.1, 0, 'E1', 'o', { sy: 1.2, sx: 0.85, shake: 0.03 }], [-260, 0, 0.2, 0, 'E2', 'm', { sy: 1.4, sx: 0.8, shake: 0.05 }], [0, 0.1, 0.3, 0, 'S34', 'i', { sy: 1.1, sx: 1.2, shake: 0.06 }], [300, 0, 0, 0, 'S5', 'b']),
      flood: sig('slam', [-640, 0, 0, 0, 'G02', 'm', { sy: 0.8, sx: 1.2 }], [-320, 0, 0.3, 0, 'G3', 'o', { sy: 1.3 }], [0, 0.1, 0, 0, 'B3', 'i', { sy: 0.4, sx: 1.8, shake: 0.06 }], [320, 0, 0, 0, 'B45', 'b', { sy: 0.8, sx: 1.3 }]),
    },
  },
  // chim tro: lượn cao, vút lên rồi bổ nhào, lướt qua cào, quạt cánh tung tro
  ash_harpy: {
    trail: ['fire/spirit-flame', 'actor', 0.3], mark: ['impacts/crit-hit', undefined, 0.6],
    plan: { any: 'glide rake', special: 'comet', special_aoe: 'ashstorm' },
    acts: {
      glide: sig('rend', [-340, 0.2, 1.4, 0, 'M1', 'm', { z: 0.6 }], [-160, 0.6, 1, 0.2, 'M4', 'm', { z: -0.4 }], [0, 1, 0.5, 0.3, 'L3', 'i', { sx: 1.15 }], [180, 0.6, 1.2, 0, 'L5', 'o']),
      dive: sig('slam', [-760, -0.1, 1.2, -0.2, 'M02', 'm'], [-480, 0.2, 2.6, -0.3, 'M35', 'o', { s: 0.9 }], [-180, 0.8, 2.2, 0.5, 'S2', 'm', { shake: 0.02 }], [0, 1, 0, 0.6, 'S3', 'i', { sx: 1.25, sy: 0.85, shake: 0.04 }], [260, 0.7, 1, -0.1, 'S45', 'o']),
      rake: sig('rend', [-300, -0.1, 1.2, -0.15, 'L01', 'm', { z: 0.5 }], [0, 1, 0.4, 0.3, 'L23', 'i', { sx: 1.3, z: -0.2 }], [200, 1.5, 1, -0.1, 'L45', 'o', { a: 0.8, z: -0.5 }]),
      fan: sig('burst', [-520, 0, 1, -0.1, 'B01', 'm', { sy: 1.1 }], [-260, 0, 1.3, 0.15, 'B2', 'o', { sx: 1.25 }], [0, 0.05, 1.1, -0.15, 'B34', 'i', { sx: 1.35, shake: 0.03 }], [240, 0, 1, 0, 'B5', 'm']),
      comet: sig('slam', [-800, 0, 1, 0, 'E0', 'm'], [-560, 0.1, 2.8, -0.3, 'E12', 'o', { s: 1.1 }], [-260, 0.7, 2.6, 0.6, 'S2', 'l', { spin: 1, shake: 0.03 }], [0, 1, 0, 0.6, 'S3', 'i', { spin: 1, sx: 1.3, shake: 0.05 }], [300, 0.7, 1, 0, 'S45', 'o', { spin: 1 }]),
      ashstorm: sig('burst', [-620, 0, 1.4, 0, 'B0', 'm'], [-400, 0, 1.8, 0, 'B12', 'o', { sx: 1.2 }], [-180, 0, 1.6, 0, 'B2', 'l', { spin: 1 }], [0, 0, 1.4, 0, 'B34', 'i', { spin: 2, s: 1.15, shake: 0.03 }], [300, 0, 1.2, 0, 'B5', 'o', { spin: 2 }]),
    },
  },
  // ---------------------------------------------------------------- Vùng VI
  // sát thủ bóng: lom khom mờ ảo, tan vào bóng rồi hiện sau lưng, hai dao đâm, hoá bóng lướt xuyên
  shade_stalker: {
    trail: ['shadow/shadow-tendrils', 'actor', 0.25], mark: ['nocturne-crescent', undefined, 0.5],
    plan: { any: 'creep stab', special: 'assassinate', special_aoe: 'knives' },
    acts: {
      creep: sig('rend', [-340, 0.2, 0, 0.2, 'M02', 's', { z: 0.4, a: 0.7 }], [-160, 0.6, 0, 0.25, 'M35', 's', { z: -0.3, a: 0.7 }], [0, 1.02, 0, 0.2, 'S3', 'i', { a: 1, sx: 1.15 }], [150, 0.85, 0, 0, 'S5', 'o']),
      vanish: bluff([-260, 0.2, 0, 0, 'G02', 's', { a: 0.6 }], [0, 0.5, 0, 0.1, 'G3', 'o', { a: 0.15, sx: 1.2 }], [180, 0.9, 0, 0, 'G4', 's', { a: 0 }]),
      backstab: sig('rend', [-420, 1.5, 0, 0, 'L0', 's', { a: 0 }], [-180, 1.4, 0.1, -0.2, 'L1', 'm', { a: 0.95, spin: 0.5 }], [0, 1.05, 0, 0.3, 'L3', 'i', { spin: 0.5, sx: 1.2 }], [220, 0.9, 0, 0, 'L5', 'o', { spin: 1 }]),
      stab: sig('rend', [-200, 0.8, 0, -0.1, 'S01', 'o', { z: 0.35 }], [0, 1.05, 0, 0.18, 'S23', 'i', { z: -0.25, sx: 1.18 }], [130, 0.9, 0, 0, 'S4', 'o']),
      glide: sig('rend', [-460, -0.1, 0, -0.1, 'B01', 'm', { a: 0.7 }], [-200, 0.3, 0, -0.2, 'B2', 'o', { a: 0.35, sx: 0.85 }], [0, 1, 0, 0.2, 'B34', 'i', { a: 0.6, sx: 1.45, sy: 0.85 }], [200, 1.5, 0, 0, 'B5', 'o', { a: 0.9 }]),
      assassinate: sig('rend', [-640, 0, 0, 0, 'T03', 'm', { a: 0.8 }], [-460, 0, 0, 0, 'G4', 'i', { a: 0 }], [-200, 1.35, 0.6, 0.2, 'L1', 's', { a: 0.2 }], [-60, 1.2, 0.3, 0.3, 'L2', 'm', { a: 1 }], [0, 1.02, 0, -0.3, 'L3', 'i', { sx: 1.25 }], [260, 0.7, 0, 0, 'E45', 'o']),
      knives: sig('bolt', [-240, 0, 0.2, -0.2, 'E01', 'm', { z: 0.4 }], [0, 0.05, 0.1, 0.2, 'E23', 'i', { z: -0.4 }], [150, 0, 0, 0, 'E45', 'o']),
    },
  },
  // chó xương: chạy lóc cóc, cắn giật, ngửa cổ tru gọi bầy, nhảy lên khép hàm
  bone_hound: {
    trail: ['nature/earth-spike', 'actor', 0.25], mark: ['foe-bite', undefined, 0.6],
    plan: { any: 'lope snap', special: 'jaws', special_aoe: 'stampede' },
    acts: {
      lope: sig('rend', [-320, 0.3, 0.3, 0, 'M1', 's'], [-150, 0.7, 0.1, 0.1, 'M4', 's'], [0, 1, 0, 0.2, 'L3', 'i'], [150, 0.8, 0, 0, 'L5', 'o']),
      snap: sig('rend', [-220, 0.75, 0.15, -0.2, 'L01', 'o'], [0, 1.05, 0, 0.25, 'L23', 'i', { sx: 1.18 }], [150, 0.85, 0, -0.1, 'L45', 'o', { shake: 0.02 }]),
      howl: sig('burst', [-520, 0, 0, 0.15, 'S01', 'm', { sy: 0.9 }], [-240, 0, 0.1, -0.35, 'S23', 'o', { sy: 1.15 }], [0, 0, 0.05, -0.4, 'S4', 'o', { sy: 1.18, shake: 0.03 }], [240, 0, 0, -0.1, 'S5', 'm']),
      packrun: sig('rend', [-300, 0.3, 0, 0.15, 'M03', 's', { z: 0.5 }], [-130, 0.75, 0.2, 0.1, 'M45', 's', { z: -0.4 }], [0, 1.02, 0, 0.25, 'L3', 'i', { sx: 1.15 }], [160, 0.85, 0, 0, 'L4', 'o']),
      jaws: sig('rend', [-640, 0, 0, 0.3, 'B0', 'm', { sy: 0.8 }], [-380, 0.4, 1.2, -0.3, 'B12', 'o', { sy: 1.15 }], [-140, 0.9, 1.3, 0.2, 'B2', 'm'], [0, 1.02, 0.1, 0.35, 'B3', 'i', { sx: 1.25, shake: 0.04 }], [260, 0.9, 0, 0, 'B45', 'o', { shake: 0.03 }]),
      stampede: sig('slam', [-620, -0.2, 0, 0.2, 'E01', 'm'], [-360, 0, 0, -0.3, 'E23', 'o', { sy: 1.15 }], [-150, 0.6, 0.1, 0.2, 'M35', 's'], [0, 1.1, 0, 0.3, 'L3', 'i', { sx: 1.3 }], [280, 1.4, 0, 0, 'L5', 'o', { a: 0.85 }]),
    },
  },
  // ---------------------------------------------------------------- Vùng VII
  // cá đuối cực quang: bay lượn rộng cánh, vỗ cánh tung sóng sáng, lướt sát cắt, đuôi bắn tia
  aurora_ray: {
    trail: ['sera-ribbon', 'actor', 0.3], mark: ['holy/smite', undefined, 0.5],
    plan: { any: 'soar beam', special: 'curtain', special_aoe: 'northwing' },
    acts: {
      soar: sig('rend', [-360, 0.2, 1.5, 0, 'M02', 'm', { z: 0.6 }], [-170, 0.6, 1.1, 0.1, 'M35', 'm', { z: -0.5 }], [0, 1, 0.6, 0.2, 'L3', 'i', { sx: 1.2 }], [180, 0.6, 1.3, 0, 'L5', 'o']),
      wave: sig('burst', [-560, 0, 1.2, -0.1, 'S01', 'm', { sx: 1.1 }], [-280, 0, 1.6, -0.2, 'S2', 'o', { sx: 1.3, sy: 0.85 }], [0, 0.1, 1, 0.2, 'S34', 'i', { sx: 0.85, sy: 1.1 }], [260, 0, 1.3, 0, 'S5', 'm']),
      sweep: sig('rend', [-300, -0.1, 1.4, -0.1, 'L01', 'm', { z: 0.6, sx: 1.2 }], [0, 1, 0.6, 0.2, 'L23', 'i', { sx: 1.4, sy: 0.8, z: -0.2 }], [200, 1.5, 1.2, 0, 'L45', 'o', { a: 0.85, z: -0.6 }]),
      beam: sig('bolt', [-520, 0, 1.2, 0, 'B01', 'm'], [-260, -0.05, 1.3, -0.2, 'B2', 'o', { s: 1.08 }], [0, 0.05, 1.1, 0.2, 'B34', 'i', { sx: 1.15 }], [240, 0, 1.2, 0, 'B5', 'm']),
      curtain: sig('burst', [-680, 0, 1.2, 0, 'E0', 'm'], [-440, 0.3, 2, 0, 'E12', 'o', { sx: 1.3 }], [-200, 0.8, 2.2, 0.2, 'S2', 'm', { sx: 1.4, sy: 0.8 }], [0, 1, 1.4, 0.3, 'S34', 'i', { sx: 1.2, shake: 0.03 }], [280, 0.5, 1.4, 0, 'S5', 'o']),
      northwing: sig('burst', [-620, 0, 1.2, 0, 'B0', 'm', { z: 0.8 }], [-420, 0.2, 1.8, 0, 'B12', 'l', { z: 0, spin: 1 }], [-200, 0, 2.2, 0, 'B2', 'l', { z: -0.8, spin: 2 }], [0, 0.1, 1.6, 0, 'B34', 'i', { spin: 3, s: 1.2 }], [300, 0, 1.3, 0, 'B5', 'o', { spin: 3 }]),
    },
  },
  // bọ ngựa pha lê: đi rón rén, chém chéo hai lưỡi, vung lưỡi văng mảnh, rình bất động rồi bật nhảy
  crystal_mantis: {
    trail: ['pickups/collect-burst', 'actor', 0.3], mark: ['melee/double-slash', undefined, 0.7],
    plan: { any: 'stride scythe', special: 'shears', special_aoe: 'bladedance' },
    acts: {
      stride: sig('rend', [-360, 0.25, 0.1, 0, 'M02', 's'], [-170, 0.65, 0, 0.1, 'M35', 's'], [0, 1, 0, 0.2, 'L3', 'i'], [150, 0.8, 0, 0, 'L5', 'o']),
      scythe: sig('rend', [-240, 0.8, 0.1, -0.25, 'L01', 'o', { z: 0.4, sy: 1.1 }], [0, 1.05, 0, 0.25, 'L23', 'i', { z: -0.3, sx: 1.2 }], [140, 0.9, 0, 0, 'L4', 'o']),
      backhand: sig('rend', [-200, 0.85, 0.1, 0.2, 'L3', 'o', { z: -0.4 }], [0, 1.05, 0, -0.25, 'L45', 'i', { z: 0.3, sx: 1.2 }], [140, 0.9, 0, 0, 'L5', 'o']),
      fling: sig('bolt', [-240, 0, 0, -0.2, 'S01', 'm', { z: 0.3 }], [0, 0.05, 0, 0.25, 'S23', 'i', { z: -0.3, sx: 1.12 }], [150, 0, 0, 0, 'S4', 'o']),
      prey: sig('slam', [-760, 0, 0, 0.1, 'G03', 's', { sy: 0.85 }], [-460, 0.1, 0, 0.2, 'G4', 's', { sy: 0.78, shake: 0.02 }], [-240, 0.6, 1.6, -0.2, 'L1', 'o', { sy: 1.15 }], [0, 1, 0, 0.35, 'L3', 'i', { sx: 1.25, sy: 0.85, shake: 0.04 }], [240, 0.85, 0, 0, 'L45', 'b']),
      shears: sig('rend', [-620, 0.2, 0, -0.1, 'S02', 'm', { sx: 1.25 }], [-320, 0.9, 0.2, -0.2, 'S3', 'o', { sx: 1.35 }], [0, 1.02, 0, 0.15, 'S4', 'i', { sx: 0.8, shake: 0.05 }], [260, 0.85, 0, 0, 'S5', 'm', { shake: 0.03 }]),
      bladedance: sig('rend', [-500, 0, 0, 0, 'E01', 'm', { sy: 0.9 }], [-260, 0.2, 0.3, 0, 'B12', 'l', { spin: 1 }], [0, 0.5, 0.2, 0.1, 'B3', 'i', { spin: 2, sx: 1.25 }], [260, 0.3, 0, 0, 'B5', 'o', { spin: 3 }]),
    },
  },
};

// ------------------------------------------------------------------ biến thể: bộ động tác của loài gốc + nết riêng

interface Look {
  /** nhân thời gian lấy đà (<1 nhanh hơn) */
  lead: number;
  /** cao thêm lúc lấy đà */
  lift: number;
  /** nhân độ nghiêng */
  lean: number;
  /** nhân độ co giãn */
  squash: number;
  /** phình thêm trước cú chạm (Dễ Nổ) */
  swell?: number;
  /** rung thêm lúc chạm (Cuồng Nộ) */
  shake?: number;
  /** mờ đi (hồn ma) */
  fade?: number;
  trail: Fx;
  mark: Fx;
}

/** Nết riêng của từng biến thể. Loài gốc lấy từ `MONSTER_VARIANT_BASE` (shared). */
const LOOKS: Readonly<Record<string, Look>> = {
  // Nhanh Nhẹn: lấy đà ngắn, nảy cao
  golden_hare: { lead: 0.85, lift: 0.12, lean: 1.1, squash: 1, trail: ['pickups/collect-burst', 'actor', 0.35], mark: ['holy/sunburst', undefined, 0.45] },
  phantom_fox: { lead: 0.85, lift: 0.1, lean: 1.15, squash: 1, fade: 0.82, trail: ['foe-smoke', 'actor', 0.4], mark: ['shadow/life-steal', undefined, 0.6] },
  // Đầu Đàn: đứng thẳng lưng, nện chắc
  briar_chieftain: { lead: 1.1, lift: 0, lean: 0.8, squash: 1.1, trail: ['nature/thorns', 'actor', 0.35], mark: ['melee/thrust', undefined, 0.8] },
  // Phân Thân: co giãn mạnh như sắp tách
  frost_slime: { lead: 1.05, lift: 0, lean: 1, squash: 1.2, trail: ['water/ripples', 'actor', 0.4, 'a', { loopMs: 420 }], mark: ['ice/ice-shatter', undefined, 0.6] },
  void_slime: { lead: 0.95, lift: 0.08, lean: 1, squash: 1.3, trail: ['shadow/black-hole', 'actor', 0.3], mark: ['arcane/star-fall', undefined, 0.5] },
  // Bọc Giáp: nặng, lấy đà lâu
  snow_boar: { lead: 1.15, lift: 0, lean: 0.85, squash: 1.25, trail: ['spawn/poof', 'actor', 0.5], mark: ['ice/frost-nova', undefined, 0.5] },
  crystal_spider: { lead: 1.1, lift: 0, lean: 0.85, squash: 0.9, trail: ['ice/ice-crystal', 'actor', 0.3], mark: ['ice/ice-shatter', undefined, 0.55] },
  // Tự Hồi: nhẹ, bồng bềnh
  sun_moth: { lead: 1, lift: 0.15, lean: 1, squash: 0.9, trail: ['holy/sunburst', 'actor', 0.3], mark: ['fire/spirit-flame', undefined, 0.5] },
  tide_slime: { lead: 1.1, lift: 0.1, lean: 1, squash: 1.1, trail: ['water/ripples', 'actor', 0.45, 'a', { loopMs: 380 }], mark: ['levia-bubble', undefined, 0.5] },
  // Hút Máu: ngả người lao sâu
  sand_bandit: { lead: 0.95, lift: 0, lean: 1.2, squash: 1, trail: ['nature/tornado', 'actor', 0.3], mark: ['melee/sword-slash', undefined, 0.75] },
  // Dễ Nổ: phình to trước cú chạm
  deep_wisp: { lead: 1.05, lift: 0.05, lean: 1, squash: 1, swell: 0.08, trail: ['levia-bubble', 'actor', 0.3], mark: ['water/splash', undefined, 0.6] },
  ember_bat: { lead: 1, lift: 0.1, lean: 1.1, squash: 1, swell: 0.06, trail: ['fire/spirit-flame', 'actor', 0.3], mark: ['explosions/plasma-explosion', undefined, 0.4] },
  // Gai Phản: thu mình, gai dựng
  ash_spider: { lead: 1.05, lift: 0, lean: 0.9, squash: 1.15, trail: ['vulcan-slag', 'actor', 0.25], mark: ['nature/thorns', undefined, 0.6] },
  // Cuồng Nộ: ngả mạnh, rung
  storm_yeti: { lead: 0.95, lift: 0, lean: 1.3, squash: 1.1, shake: 0.02, trail: ['lightning/storm-cloud', 'actor', 0.35], mark: ['lightning/lightning-strike', undefined, 0.55] },
};

const bulge = (v: number | undefined, k: number) => (v === undefined ? v : 1 + (v - 1) * k);

function restyleRow([ms, w, y, tilt, cut, e, more]: Row, k: Look): Row {
  const pre = ms < 0;
  const o: Record<string, unknown> = { ...more };
  o.sx = bulge(more?.sx, k.squash);
  o.sy = bulge(more?.sy, k.squash);
  if (pre && k.swell) o.s = (more?.s ?? 1) * (1 + k.swell);
  if (ms === 0 && k.shake) o.shake = (more?.shake ?? 0) + k.shake;
  if (k.fade) o.a = (more?.a ?? 1) * k.fade;
  for (const key of Object.keys(o)) if (o[key] === undefined) delete o[key];
  return [pre ? Math.round(ms * k.lead) : ms, w, pre ? y + k.lift : y, tilt * k.lean, cut, e, o as Row[6]];
}

const restyle = (s: Sig, k: Look): Sig => ({ ...s, rows: s.rows.map((r) => restyleRow(r, k)) });

/** Bộ động tác của 14 biến thể, dựng từ bộ của loài gốc. */
export function variantsOf(base: Readonly<Record<string, Species>>): Record<string, Species> {
  const out: Record<string, Species> = {};
  for (const [id, k] of Object.entries(LOOKS)) {
    const from = base[MONSTER_VARIANT_BASE[id]];
    if (!from) continue;
    out[id] = { ...from, trail: k.trail, mark: k.mark, acts: Object.fromEntries(Object.entries(from.acts).map(([name, s]) => [name, restyle(s, k)])) };
  }
  return out;
}

// ------------------------------------------------------------------ xác sắp nổ (tính chất Dễ Nổ)

/**
 * Xác của quái Dễ Nổ (`volatile_fuse_t<bậc>`, dùng ảnh của con vừa chết, cùng bố cục sheet). Đứng yên tại chỗ,
 * phình to dần và nháy đỏ ngày càng nhanh: hàng X (choáng, thân tối) xen hàng E (nổi giận, thân sáng rực),
 * khoảng cách giữa hai lần nháy co từ 160 ms xuống 40 ms. Nổ đúng nhịp (900 ms) rồi tan.
 */
export const VOLATILE_FUSE: Species = {
  trail: ['foe-smoke', 'actor', 0.4], mark: ['explosions/big-explosion', undefined, 0.5],
  plan: { any: 'fuse' },
  acts: {
    fuse: sig('burst',
      [-860, 0, 0, 0, 'X0', 'm', { s: 1 }],
      [-700, 0, 0, 0.04, 'E0', 's', { s: 1.04 }],
      [-560, 0, 0, -0.04, 'X1', 's', { s: 1.07, shake: 0.01 }],
      [-440, 0, 0, 0.06, 'E1', 's', { s: 1.1, shake: 0.015 }],
      [-340, 0, 0, -0.06, 'X2', 's', { s: 1.14, shake: 0.02 }],
      [-260, 0, 0, 0.08, 'E2', 's', { s: 1.18, shake: 0.03 }],
      [-190, 0, 0, -0.08, 'X3', 's', { s: 1.22, shake: 0.035 }],
      [-130, 0, 0, 0.1, 'E3', 's', { s: 1.27, shake: 0.04 }],
      [-80, 0, 0, -0.1, 'X4', 's', { s: 1.32, shake: 0.05 }],
      [-40, 0, 0, 0.1, 'E4', 's', { s: 1.38, shake: 0.06 }],
      [0, 0, 0.1, 0, 'E5', 'o', { s: 1.6, a: 0.25, shake: 0.08 }],
      [180, 0, 0, 0, 'X5', 'o', { s: 1, a: 0 }]),
  },
};
