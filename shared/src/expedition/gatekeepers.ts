/**
 * Danh mục 20 Quái Gác Cổng. Toạ độ lấy từ `realms.ts`, luật riêng ở `boss-mechanics-gates.ts`.
 */

import { REALM_MONSTER_POOLS, makeMonsterTemplate } from './bestiary';
import { GATEKEEPER_SPOTS } from './realms';
import type { FoeSignature } from './bosses';
import type { ElementType, EnemyAiStyle, GatekeeperEncounter, RealmMapId } from './types';

/** Phong cách AI của từng Quái Gác Cổng. */
const GATEKEEPER_AI: Record<string, EnemyAiStyle> = {
  meadow_stag: 'beast',
  moss_sentinel: 'guardian',
  gale_wolf: 'beast',
  frost_golem: 'brute',
  snow_prowler: 'skirmisher',
  glacier_lancer: 'caster',
  dune_scorpio: 'skirmisher',
  sun_ushabti: 'guardian',
  mirage_raider: 'skirmisher',
  abyss_serpent: 'caster',
  coral_warden: 'guardian',
  kraken_spawn: 'brute',
  magma_automaton: 'brute',
  cinder_drake: 'beast',
  forge_executioner: 'brute',
  night_stalker: 'skirmisher',
  luna_kitsune: 'caster',
  eclipse_judge: 'caster',
  aurora_archon_left: 'guardian',
  aurora_archon_right: 'caster',
};

/** Đòn đặc trưng của từng Gác Cổng: tên, nhịp, lực. Không con nào trùng nhịp con nào. */
const GATEKEEPER_SIGNATURE: Record<string, { nameVi: string; beats: readonly number[]; power: number }> = {
  meadow_stag: { nameVi: 'Gạc Đôi', beats: [450, 820], power: 1.15 },
  moss_sentinel: { nameVi: 'Chày Rêu', beats: [560, 1080], power: 1.2 },
  gale_wolf: { nameVi: 'Nanh Gió', beats: [380, 620, 860], power: 1.15 },
  frost_golem: { nameVi: 'Nắm Đấm Băng', beats: [680], power: 1.2 },
  snow_prowler: { nameVi: 'Vuốt Tuyết', beats: [400, 620, 1040], power: 1.2 },
  glacier_lancer: { nameVi: 'Mũi Thương Dài', beats: [520, 980], power: 1.2 },
  dune_scorpio: { nameVi: 'Càng và Đuôi', beats: [420, 660, 1180], power: 1.2 },
  sun_ushabti: { nameVi: 'Gậy Mặt Trời', beats: [500, 900, 1300], power: 1.2 },
  mirage_raider: { nameVi: 'Đao Ảo', beats: [380, 780, 1000], power: 1.2 },
  abyss_serpent: { nameVi: 'Quật Thân', beats: [460, 860, 1060], power: 1.2 },
  coral_warden: { nameVi: 'Mép Vỏ', beats: [600, 1000], power: 1.2 },
  kraken_spawn: { nameVi: 'Ba Vòi', beats: [440, 660, 880], power: 1.2 },
  magma_automaton: { nameVi: 'Quyền Máy', beats: [560, 960, 1360], power: 1.25 },
  cinder_drake: { nameVi: 'Vuốt Lửa', beats: [400, 640, 1140], power: 1.25 },
  forge_executioner: { nameVi: 'Đại Đao', beats: [700, 1240], power: 1.25 },
  night_stalker: { nameVi: 'Song Kiếm Đêm', beats: [400, 600, 1000, 1200], power: 1.25 },
  luna_kitsune: { nameVi: 'Lửa Hồ Ly', beats: [460, 720, 980, 1480], power: 1.25 },
  eclipse_judge: { nameVi: 'Búa Tòa', beats: [620, 1080, 1540], power: 1.25 },
  aurora_archon_left: { nameVi: 'Cánh Trái', beats: [480, 740, 1240], power: 1.25 },
  aurora_archon_right: { nameVi: 'Cánh Phải', beats: [480, 980, 1240], power: 1.25 },
};

function makeRealmGatekeepers(
  mapId: RealmMapId,
  tier: number,
  el: ElementType,
  weak: ElementType,
  specs: readonly { suffix: string; nameVi: string; arch: string }[],
): GatekeeperEncounter[] {
  return specs.map((s, idx) => {
    const scale = 1 + (tier - 1) * 0.42 + idx * 0.12;
    const spot = GATEKEEPER_SPOTS[`${mapId}_gk_${s.suffix}`];
    return {
      gkId: `${mapId}_gk_${s.suffix}`,
      mapId,
      nameVi: s.nameVi,
      archetype: s.arch,
      x: spot.x,
      y: spot.y,
      patrolWaypoints: spot.patrol,
      aggroRadius: 3,
      gateBarrierTiles: spot.barrier,
      enemies: [
        {
          enemyId: `${s.arch}_lead`,
          nameVi: s.nameVi,
          element: el,
          weakness: weak,
          maxHp: Math.round(620 * scale),
          atk: Math.round(58 * scale),
          def: Math.round(28 * scale),
          spd: Math.round(88 + tier * 4 + idx * 2),
          maxBreak: Math.round(90 + tier * 15),
          spriteKey: s.arch,
          cellSize: 192,
          rows: 4,
          attackNameVi: GATEKEEPER_SIGNATURE[s.arch].nameVi,
          hitBeatsMs: GATEKEEPER_SIGNATURE[s.arch].beats,
          hitPowerMult: GATEKEEPER_SIGNATURE[s.arch].power,
          aiStyle: GATEKEEPER_AI[s.arch] ?? 'brute',
        },
        // lính hộ vệ: chốt thứ 2 có 1 lính, chốt thứ 3 có 2 lính (quái nhỏ của vùng)
        ...REALM_MONSTER_POOLS[mapId]
          .slice(idx === 1 ? 0 : 1, idx === 1 ? 1 : idx >= 2 ? 3 : 0)
          .map((mid) => makeMonsterTemplate(mid, tier, { minion: true, scale: 0.9 })),
      ],
      firstClearAstralSeal: 160 + tier * 20,
      expReward: 120 * tier,
    };
  });
}

export const EXPEDITION_GATEKEEPERS: readonly GatekeeperEncounter[] = [
  ...makeRealmGatekeepers('01-dawn-meadow', 1, 'Verdant', 'Pyre', [
    { suffix: '1', nameVi: 'Elder Stag', arch: 'meadow_stag' },
    { suffix: '2', nameVi: 'Moss Sentinel', arch: 'moss_sentinel' },
    { suffix: '3', nameVi: 'Gale Wolf', arch: 'gale_wolf' },
  ]),
  ...makeRealmGatekeepers('02-everfrost-peaks', 2, 'Frost', 'Pyre', [
    { suffix: '1', nameVi: 'Frost Golem', arch: 'frost_golem' },
    { suffix: '2', nameVi: 'Snow Prowler', arch: 'snow_prowler' },
    { suffix: '3', nameVi: 'Glacier Lancer', arch: 'glacier_lancer' },
  ]),
  ...makeRealmGatekeepers('03-sunken-dunes', 3, 'Solar', 'Frost', [
    { suffix: '1', nameVi: 'Golden Scorpion', arch: 'dune_scorpio' },
    { suffix: '2', nameVi: 'Sun Ushabti', arch: 'sun_ushabti' },
    { suffix: '3', nameVi: 'Mirage Raider', arch: 'mirage_raider' },
  ]),
  ...makeRealmGatekeepers('04-abyssal-sanctum', 4, 'Tide', 'Verdant', [
    { suffix: '1', nameVi: 'Crystal Sea Serpent', arch: 'abyss_serpent' },
    { suffix: '2', nameVi: 'Shell Knight', arch: 'coral_warden' },
    { suffix: '3', nameVi: 'Vortex Kraken', arch: 'kraken_spawn' },
  ]),
  ...makeRealmGatekeepers('05-cinder-caldera', 5, 'Pyre', 'Tide', [
    { suffix: '1', nameVi: 'Magma Golem', arch: 'magma_automaton' },
    { suffix: '2', nameVi: 'Fire Drake Guard', arch: 'cinder_drake' },
    { suffix: '3', nameVi: 'Forge Executioner', arch: 'forge_executioner' },
  ]),
  ...makeRealmGatekeepers('06-nocturne-veil', 6, 'Astral', 'Solar', [
    { suffix: '1', nameVi: 'Violet Night Knight', arch: 'night_stalker' },
    { suffix: '2', nameVi: 'Moonlight Fox', arch: 'luna_kitsune' },
    { suffix: '3', nameVi: 'Moonshadow Judge', arch: 'eclipse_judge' },
  ]),
  ...makeRealmGatekeepers('07-aurora-zenith', 7, 'Astral', 'Solar', [
    { suffix: '1', nameVi: 'Nebula Angel', arch: 'aurora_archon_left' },
    { suffix: '2', nameVi: 'Spectrum Angel', arch: 'aurora_archon_right' },
  ]),
];

export const EXPEDITION_GATEKEEPERS_BY_ID: Readonly<Record<string, GatekeeperEncounter>> = Object.fromEntries(
  EXPEDITION_GATEKEEPERS.map((g) => [g.gkId, g]),
);

/**
 * Chiêu đặc trưng của 20 Gác Cổng: đòn của luật riêng (`boss-mechanics-gates.ts`) hoặc một trong hai chiêu riêng thêm
 * (`monster-moves.ts`). Cách ra đòn (mẫu hiểm hoạ) ở `realtime-patterns-gates.ts`, không con nào trùng con nào.
 */
const gsig = (moveId: string, kind: string, counterVi: string): FoeSignature => ({ moveId, kind, counterVi });
export const GATE_SIGNATURES: Readonly<Record<string, FoeSignature>> = {
  meadow_stag: gsig('meadow_stag_antler_toss', 'antler_toss', 'Gạc hất theo hình quạt, rồi rơi xuống chỗ bạn. Lách ra sau lưng nó.'),
  moss_sentinel: gsig('moss_sentinel_log_roll', 'rolling_logs', 'Khúc gỗ lăn chéo qua sân. Nhảy qua khi gỗ tới.'),
  gale_wolf: gsig('gale_wolf_hunt', 'prey_pounce', 'Sói bám theo con mồi, vồ thẳng, rồi bám tiếp. Chạy ngang, đừng chạy lùi.'),
  frost_golem: gsig('frost_golem_burst', 'frost_shelter', 'Cả sân đóng băng trừ một vòng sáng. Chạy vào vòng sáng.'),
  snow_prowler: gsig('snow_prowler_ambush', 'snow_ambush', 'Một vòng tuyết đuổi theo rồi khựng lại. Chạy khỏi vòng khi nó khựng.'),
  glacier_lancer: gsig('glacier_lancer_volley', 'lance_rows', 'Ba ngọn thương cắm thành hàng dọc, dời dần sang phải. Đổi hàng theo nhịp.'),
  dune_scorpio: gsig('dune_scorpio_burrow', 'sand_burrow', 'Bọ cạp chui cát bám theo bạn, trồi lên kèm sóng cát. Chạy rồi nhảy.'),
  sun_ushabti: gsig('sun_ushabti_ray_fan', 'sun_ray_fan', 'Ba tia nắng xoè từ tượng: trái, giữa, phải. Đứng giữa hai tia.'),
  mirage_raider: gsig('mirage_raider_triple_ghost', 'ghost_dashes', 'Hai bóng giả lướt chéo, người thật đến sau. Né hai vệt rồi chạy khỏi vòng.'),
  abyss_serpent: gsig('abyss_serpent_tail_ring', 'tail_coil', 'Đuôi quét vòng ngoài rồi siết vòng trong. Đứng giữa, rồi bước ra.'),
  coral_warden: gsig('coral_warden_shell_spin', 'rolling_shell', 'Vỏ lăn từ trái sang phải, nện ba chỗ. Đi ngược chiều vỏ lăn.'),
  kraken_spawn: gsig('kraken_spawn_frenzy', 'tentacle_frenzy', 'Bốn vòi quật: hai chéo, một dọc, một ngang. Đổi chỗ sau mỗi vòi.'),
  magma_automaton: gsig('magma_automaton_piston', 'piston_rows', 'Pít tông thụt ra thụt vào hai hàng. Đứng ở hàng vừa thụt.'),
  cinder_drake: gsig('cinder_drake_dive', 'fire_dive', 'Rồng bổ nhào theo một đường dài. Bước sang ngang, hoặc đỡ để nó rơi.'),
  forge_executioner: gsig('forge_executioner_execute', 'execution_hunt', 'Vòng án đuổi theo người bị tuyên án, rồi đao chém dọc. Chạy rồi bước ngang.'),
  night_stalker: gsig('night_stalker_late', 'late_crossblades', 'Nhát đầu nhẹ, hai nhát chéo đến rất trễ. Chờ vệt chéo rồi mới né.'),
  luna_kitsune: gsig('luna_kitsune_foxfire_ring', 'foxfire_rings', 'Vòng lửa ngoài, trong, rồi ngoài. Đổi chỗ trong, ngoài theo nhịp.'),
  eclipse_judge: gsig('eclipse_judge_verdict', 'verdict_tiles', 'Ô sáng, ô tối đổi phiên, rồi búa nện chỗ bạn. Đứng ô an toàn.'),
  aurora_archon_left: gsig('aurora_archon_left_feather_spears', 'feather_spears', 'Ba mũi lông vũ bắn thẳng, mũi cuối kèm hàng ngang. Bước ngang mỗi mũi.'),
  aurora_archon_right: gsig('aurora_archon_right_light_lance', 'light_lance', 'Một mũi sáng rất to, bắn rất trễ. Thấy vệt sáng thì bước ngang.'),
};
