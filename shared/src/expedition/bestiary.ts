/**
 * Bestiary — quái nhỏ (units/monsters và thư mục tương thích units/animals) dùng cho:
 *  - đàn quái dạo chơi trên bản đồ (đánh lại được, rớt Bùa Hộ Mệnh),
 *  - lính hộ vệ đi kèm Quái Gác Cổng.
 * Chỉ phụ thuộc types + balance để catalog có thể import mà không vòng lặp.
 */

import { EXP_BALANCE } from './balance';
import { EXPEDITION_CHAMPIONS } from './champions';
import { WILD_SPOTS } from './realms';
import { EXPEDITION_ZONES } from './zones';
import type { BattleSessionState, ElementType, EnemyAiStyle, EnemyUnitTemplate, ExpeditionProfile, RealmMapId } from './types';
import { MONSTER_TRAIT_TUNING, type MonsterTraitId } from './monster-traits';

export interface MonsterDef {
  monsterId: string;
  nameVi: string;
  dir: 'monsters' | 'animals';
  element: ElementType;
  weakness: ElementType;
  style: EnemyAiStyle;
  /** hệ số HP / ATK / tốc độ so với chuẩn quái nhỏ của vùng */
  hp: number;
  atk: number;
  spd: number;
  attackNameVi: string;
  /** biến thể: id loài gốc (dùng chung kiểu thân và bộ chiêu) */
  baseId?: string;
  /** tính chất cố định của loài (xem monster-traits.ts) */
  traits?: readonly MonsterTraitId[];
}

const MD = (
  monsterId: string,
  nameVi: string,
  dir: MonsterDef['dir'],
  element: ElementType,
  weakness: ElementType,
  style: EnemyAiStyle,
  hp: number,
  atk: number,
  spd: number,
  attackNameVi: string,
  extra?: { baseId?: string; traits?: readonly MonsterTraitId[] },
): MonsterDef => ({ monsterId, nameVi, dir, element, weakness, style, hp, atk, spd, attackNameVi, ...extra });

/** biến thể của `baseId`, mang một tính chất */
const VAR = (baseId: string, trait: MonsterTraitId) => ({ baseId, traits: [trait] as const });

export const EXPEDITION_MONSTERS: readonly MonsterDef[] = [
  // Vùng I — Đồng Cỏ
  MD('verdant_slime', 'Emerald Slime', 'monsters', 'Verdant', 'Pyre', 'swarm', 0.85, 0.8, 0.9, 'Phun Nhớt'),
  MD('briar_goblin', 'Briar Goblin', 'monsters', 'Verdant', 'Pyre', 'skirmisher', 0.9, 1.05, 1.1, 'Dao Gai'),
  MD('wild_boar', 'Stonetusk Boar', 'animals', 'Verdant', 'Frost', 'brute', 1.25, 1.1, 0.85, 'Húc Nanh'),
  MD('red_fox', 'Fire Fox', 'animals', 'Pyre', 'Tide', 'beast', 0.8, 1.0, 1.25, 'Cắn'),
  MD('rabbit', 'Windfang Hare', 'animals', 'Verdant', 'Pyre', 'swarm', 0.6, 0.7, 1.35, 'Đá Gió'),
  MD('chicken', 'Hook Cockatrice', 'animals', 'Verdant', 'Pyre', 'beast', 0.85, 0.92, 1.1, 'Mổ Gai'),
  MD('sheep', 'Moss Horn', 'animals', 'Verdant', 'Pyre', 'guardian', 1.04, 0.9, 0.92, 'Húc Rễ'),
  MD('highway_bandit', 'Highway Bandit', 'monsters', 'Pyre', 'Tide', 'skirmisher', 1.0, 1.1, 1.05, 'Chém Cướp'),
  // Vùng II — Đỉnh Tuyết
  MD('frost_wisp', 'Frost Wisp', 'monsters', 'Frost', 'Pyre', 'caster', 0.75, 1.15, 1.1, 'Tia Giá'),
  MD('yeti_brute', 'Yeti Brute', 'monsters', 'Frost', 'Pyre', 'brute', 1.4, 1.2, 0.8, 'Đập Băng'),
  MD('snow_owl', 'Snow Owl', 'animals', 'Verdant', 'Astral', 'skirmisher', 0.7, 0.95, 1.3, 'Vuốt Gió'),
  MD('mountain_goat', 'Mountain Goat', 'animals', 'Frost', 'Pyre', 'guardian', 1.15, 0.9, 1.0, 'Húc Sừng'),
  // Vùng III — Sa Mạc
  MD('sand_wyrm', 'Sand Wyrm', 'monsters', 'Solar', 'Frost', 'brute', 1.35, 1.15, 0.85, 'Táp Cát'),
  MD('tomb_mummy', 'Tomb Mummy', 'monsters', 'Astral', 'Solar', 'caster', 1.0, 1.05, 0.9, 'Băng Nguyền'),
  MD('desert_camel', 'Desert Camel', 'animals', 'Solar', 'Tide', 'guardian', 1.25, 0.85, 0.95, 'Đá Hậu'),
  MD('venom_spider', 'Venom Spider', 'monsters', 'Verdant', 'Pyre', 'skirmisher', 0.85, 1.1, 1.2, 'Nanh Độc'),
  // Vùng IV — Thủy Cung
  MD('lantern_jelly', 'Lantern Jelly', 'monsters', 'Tide', 'Verdant', 'caster', 0.8, 1.1, 1.05, 'Tua Điện'),
  MD('drowned_corsair', 'Drowned Corsair', 'monsters', 'Tide', 'Verdant', 'skirmisher', 1.05, 1.15, 1.05, 'Đao Cướp Biển'),
  MD('reef_crab', 'Reef Crab', 'animals', 'Tide', 'Verdant', 'guardian', 1.3, 0.9, 0.85, 'Kẹp Càng'),
  MD('sea_turtle', 'Ancient Sea Turtle', 'animals', 'Tide', 'Verdant', 'guardian', 1.5, 0.75, 0.75, 'Đập Mai'),
  // Vùng V — Núi Lửa
  MD('ember_imp', 'Ember Imp', 'monsters', 'Pyre', 'Tide', 'caster', 0.75, 1.2, 1.2, 'Cầu Lửa'),
  MD('lava_salamander', 'Lava Salamander', 'monsters', 'Pyre', 'Tide', 'beast', 1.1, 1.15, 1.05, 'Lưỡi Lửa'),
  MD('cult_acolyte', 'Cult Acolyte', 'monsters', 'Astral', 'Solar', 'guardian', 1.0, 1.0, 1.0, 'Nghi Thức Tối'),
  MD('cow', 'Basalt Bull', 'animals', 'Pyre', 'Tide', 'brute', 1.18, 1.05, 0.85, 'Húc Đá'),
  // Vùng VI — Đêm Huyền Ảo
  MD('dusk_bat', 'Dusk Bat', 'monsters', 'Astral', 'Solar', 'swarm', 0.65, 0.95, 1.4, 'Cắn Máu'),
  MD('hollow_wraith', 'Hollow Wraith', 'monsters', 'Astral', 'Solar', 'caster', 0.9, 1.2, 1.05, 'Lửa Ma'),
  MD('prism_moth', 'Prism Moth', 'monsters', 'Solar', 'Astral', 'swarm', 0.7, 0.9, 1.25, 'Bụi Sáng'),
  MD('horse', 'Night Steed', 'animals', 'Astral', 'Solar', 'skirmisher', 1.0, 1.0, 1.12, 'Vó Đêm'),
  // Vùng VII — Cực Quang
  MD('star_sentinel', 'Star Sentinel', 'monsters', 'Astral', 'Solar', 'guardian', 1.35, 1.1, 0.95, 'Thương Sao'),

  // ---- Đợt 014: loài mới (2 loài mỗi vùng). Chỉ số không vượt loài cũ cùng vùng.
  MD('thorn_beetle', 'Thorn Beetle', 'monsters', 'Verdant', 'Pyre', 'guardian', 1.1, 0.85, 0.85, 'Lăn Gai'),
  MD('pollen_sprite', 'Pollen Sprite', 'monsters', 'Verdant', 'Pyre', 'caster', 0.7, 0.85, 1.1, 'Phấn Ngủ'),
  MD('frost_lynx', 'Frost Lynx', 'monsters', 'Frost', 'Pyre', 'beast', 0.85, 1.05, 1.2, 'Vồ Tuyết'),
  MD('glacier_golem', 'Glacier Golem', 'monsters', 'Frost', 'Pyre', 'guardian', 1.35, 1.05, 0.75, 'Đập Băng Hà'),
  MD('dune_scorpion', 'Dune Scorpion', 'monsters', 'Solar', 'Frost', 'skirmisher', 0.9, 1.05, 1.1, 'Chích Đuôi'),
  MD('sand_djinn', 'Sand Djinn', 'monsters', 'Solar', 'Frost', 'caster', 0.8, 1.05, 1.05, 'Lốc Cát'),
  MD('abyss_eel', 'Abyss Eel', 'monsters', 'Tide', 'Verdant', 'beast', 0.85, 1.1, 1.15, 'Phóng Điện'),
  MD('puffer_mine', 'Puffer Mine', 'monsters', 'Tide', 'Verdant', 'swarm', 0.75, 0.9, 0.95, 'Nổ Gai'),
  MD('magma_slug', 'Magma Slug', 'monsters', 'Pyre', 'Tide', 'brute', 1.15, 1.0, 0.75, 'Vệt Dung Nham'),
  MD('ash_harpy', 'Ash Harpy', 'monsters', 'Pyre', 'Tide', 'skirmisher', 0.85, 1.05, 1.2, 'Bổ Nhào Tro'),
  MD('shade_stalker', 'Shade Stalker', 'monsters', 'Astral', 'Solar', 'skirmisher', 0.85, 1.1, 1.2, 'Đâm Bóng'),
  MD('bone_hound', 'Bone Hound', 'monsters', 'Astral', 'Solar', 'beast', 0.85, 1.0, 1.2, 'Cắn Xương'),
  MD('aurora_ray', 'Aurora Ray', 'monsters', 'Frost', 'Pyre', 'caster', 0.85, 1.05, 1.1, 'Sóng Cực Quang'),
  MD('crystal_mantis', 'Crystal Mantis', 'monsters', 'Solar', 'Frost', 'skirmisher', 0.9, 1.1, 1.15, 'Chém Pha Lê'),

  // ---- Đợt 014: biến thể (dùng chung kiểu thân và bộ chiêu với loài gốc, có một tính chất)
  MD('golden_hare', 'Golden Hare', 'monsters', 'Solar', 'Frost', 'swarm', 0.6, 0.7, 1.35, 'Đá Gió Vàng', VAR('rabbit', 'swift')),
  MD('briar_chieftain', 'Briar Chieftain', 'monsters', 'Verdant', 'Pyre', 'skirmisher', 1.0, 1.0, 1.05, 'Giáo Gai', VAR('briar_goblin', 'leader')),
  MD('frost_slime', 'Frost Slime', 'monsters', 'Frost', 'Pyre', 'swarm', 0.85, 0.8, 0.9, 'Phun Băng', VAR('verdant_slime', 'splitter')),
  MD('snow_boar', 'Snowtusk Boar', 'monsters', 'Frost', 'Pyre', 'brute', 1.15, 1.0, 0.85, 'Húc Băng', VAR('wild_boar', 'armored')),
  MD('sun_moth', 'Sun Moth', 'monsters', 'Solar', 'Frost', 'swarm', 0.7, 0.85, 1.25, 'Bụi Nắng', VAR('prism_moth', 'regen')),
  MD('sand_bandit', 'Sand Bandit', 'monsters', 'Solar', 'Frost', 'skirmisher', 0.95, 1.0, 1.05, 'Chém Cát', VAR('highway_bandit', 'vampiric')),
  MD('tide_slime', 'Tide Slime', 'monsters', 'Tide', 'Verdant', 'swarm', 0.85, 0.8, 0.9, 'Phun Bọt Biển', VAR('verdant_slime', 'regen')),
  MD('deep_wisp', 'Deep Wisp', 'monsters', 'Tide', 'Verdant', 'caster', 0.7, 1.05, 1.1, 'Tia Biển Sâu', VAR('frost_wisp', 'volatile')),
  MD('ember_bat', 'Ember Bat', 'monsters', 'Pyre', 'Tide', 'swarm', 0.65, 0.9, 1.4, 'Cắn Than', VAR('dusk_bat', 'volatile')),
  MD('ash_spider', 'Ash Spider', 'monsters', 'Pyre', 'Tide', 'skirmisher', 0.85, 1.0, 1.15, 'Nanh Tro', VAR('venom_spider', 'thorny')),
  MD('void_slime', 'Void Slime', 'monsters', 'Astral', 'Solar', 'swarm', 0.85, 0.8, 0.9, 'Phun Hư Không', VAR('verdant_slime', 'splitter')),
  MD('phantom_fox', 'Phantom Fox', 'monsters', 'Astral', 'Solar', 'beast', 0.8, 0.95, 1.25, 'Cắn Hồn', VAR('red_fox', 'swift')),
  MD('crystal_spider', 'Crystal Spider', 'monsters', 'Frost', 'Pyre', 'skirmisher', 0.85, 1.0, 1.1, 'Nanh Băng Tinh', VAR('venom_spider', 'armored')),
  MD('storm_yeti', 'Storm Yeti', 'monsters', 'Astral', 'Solar', 'brute', 1.3, 1.1, 0.8, 'Đập Cực Quang', VAR('yeti_brute', 'enraged')),
];

export const EXPEDITION_MONSTERS_BY_ID: Readonly<Record<string, MonsterDef>> = Object.fromEntries(
  EXPEDITION_MONSTERS.map((m) => [m.monsterId, m]),
);

/**
 * Quái nhỏ theo vùng. Đàn quái lấy liên tiếp từ danh sách này (xoay vòng), nên loài mới và biến thể được xen giữa loài cũ để đàn trộn lẫn.
 * Ba con đầu giữ nguyên như trước đợt 014: lính hộ vệ của Gác Cổng lấy từ đây (gatekeepers.ts).
 * `golden_hare` không nằm trong danh sách: chỉ có ở vài đàn (`RARE_PACK_SWAPS`).
 */
export const REALM_MONSTER_POOLS: Record<RealmMapId, readonly string[]> = {
  '01-dawn-meadow': ['rabbit', 'chicken', 'briar_goblin', 'thorn_beetle', 'wild_boar', 'sheep', 'pollen_sprite', 'red_fox', 'verdant_slime', 'briar_chieftain', 'highway_bandit'],
  '02-everfrost-peaks': ['frost_wisp', 'mountain_goat', 'snow_owl', 'frost_lynx', 'yeti_brute', 'frost_slime', 'glacier_golem', 'snow_boar'],
  '03-sunken-dunes': ['venom_spider', 'desert_camel', 'tomb_mummy', 'dune_scorpion', 'sand_wyrm', 'sun_moth', 'sand_djinn', 'sand_bandit'],
  '04-abyssal-sanctum': ['lantern_jelly', 'reef_crab', 'drowned_corsair', 'abyss_eel', 'sea_turtle', 'tide_slime', 'puffer_mine', 'deep_wisp'],
  '05-cinder-caldera': ['ember_imp', 'lava_salamander', 'cow', 'magma_slug', 'cult_acolyte', 'ember_bat', 'highway_bandit', 'ash_harpy', 'ash_spider'],
  '06-nocturne-veil': ['dusk_bat', 'prism_moth', 'horse', 'shade_stalker', 'hollow_wraith', 'void_slime', 'snow_owl', 'bone_hound', 'phantom_fox'],
  '07-aurora-zenith': ['prism_moth', 'star_sentinel', 'hollow_wraith', 'aurora_ray', 'frost_wisp', 'crystal_spider', 'crystal_mantis', 'storm_yeti'],
};

/** Quái hiếm: thay con cuối của đúng các đàn này (không bao giờ là con đầu đàn). */
export const RARE_PACK_SWAPS: Readonly<Record<string, string>> = {
  '01-dawn-meadow_wild_5': 'golden_hare',
  '01-dawn-meadow-wilds_pack_8': 'golden_hare',
};

/** Thưởng thêm cho mỗi con quái hiếm bị hạ (không tính con gọi ra, con bỏ chạy). */
export const RARE_MONSTER_BONUS: Readonly<Record<string, { seal: number; expEnemies: number }>> = {
  /** 20 Ấn Tinh Tú (một trận quái thường rơi 4–14) và EXP bằng hai con quái nữa */
  golden_hare: { seal: 20, expEnemies: 2 },
};

/**
 * Tính chất con đầu đàn tinh anh nhận thêm, tất định theo id đàn.
 * Bỏ `splitter` (con đầu đàn đã to, tách ra thì dài trận), bỏ tính chất loài đã có sẵn.
 */
export const ELITE_TRAIT_POOL: readonly MonsterTraitId[] = ['armored', 'enraged', 'regen', 'thorny', 'swift', 'leader', 'vampiric', 'volatile'];

export function eliteTraitOf(packId: string, leadMonsterId: string): MonsterTraitId {
  let h = 2166136261;
  for (let i = 0; i < packId.length; i++) h = Math.imul(h ^ packId.charCodeAt(i), 16777619) >>> 0;
  const own = EXPEDITION_MONSTERS_BY_ID[leadMonsterId]?.traits ?? [];
  const pool = ELITE_TRAIT_POOL.filter((t) => !own.includes(t));
  return pool[h % pool.length];
}

/** Chỉ số chuẩn quái nhỏ theo vùng (cùng đường cong với Quái Gác Cổng, nhân `wild.statScale`). */
export function makeMonsterTemplate(
  monsterId: string,
  tier: number,
  opts?: { minion?: boolean; scale?: number; traits?: readonly MonsterTraitId[] },
): EnemyUnitTemplate {
  const m = EXPEDITION_MONSTERS_BY_ID[monsterId];
  if (!m) throw new Error(`Không có quái ${monsterId}`);
  const scale = (1 + (tier - 1) * 0.42) * (opts?.scale ?? 1);
  const k = EXP_BALANCE.wild.statScale;
  const traits = [...new Set([...(m.traits ?? []), ...(opts?.traits ?? [])])];
  // Nhanh Nhẹn: mỏng hơn, nhanh hơn (số ở monster-traits.ts)
  const sw = traits.includes('swift') ? MONSTER_TRAIT_TUNING.swift : { hpMult: 1, spdMult: 1 };
  return {
    enemyId: `${monsterId}_t${tier}`,
    nameVi: m.nameVi,
    element: m.element,
    weakness: m.weakness,
    maxHp: Math.round(620 * scale * k * m.hp * 1.25 * sw.hpMult),
    atk: Math.round(58 * scale * (0.62 + k * 0.4) * m.atk),
    def: Math.round(28 * scale * 0.7),
    spd: Math.round((84 + tier * 4) * m.spd * sw.spdMult),
    maxBreak: Math.round((60 + tier * 10) * m.hp),
    spriteKey: monsterId,
    spriteDir: m.dir,
    cellSize: 192,
    rows: 4,
    attackNameVi: m.attackNameVi,
    hitBeatsMs: [460, 820],
    hitPowerMult: 1.0,
    aiStyle: m.style,
    isMinion: true,
    ...(traits.length ? { traits } : {}),
  };
}

export interface WildPackSpec {
  wildId: string;
  mapId: RealmMapId;
  nameVi: string;
  x: number;
  y: number;
  monsterIds: readonly string[];
  /** đàn của khu con; trống = đàn của vùng gốc */
  zoneId?: string;
  /** ô này có con đầu đàn mạnh hơn */
  elite?: boolean;
  /** tính chất con đầu đàn tinh anh nhận thêm (chỉ đàn `elite` thường, không có ở Quán Quân) */
  eliteTrait?: MonsterTraitId;
  /** trận Quán Quân: các đơn vị trong `champions.ts`, dùng thay `monsterIds` */
  championUnitIds?: readonly string[];
}

/** Đàn có quái hiếm: thay con cuối (đàn ít nhất hai con, con đầu đàn giữ nguyên). */
function withRare(wildId: string, ids: string[]): string[] {
  const rare = RARE_PACK_SWAPS[wildId];
  if (rare && ids.length >= 2) ids[ids.length - 1] = rare;
  return ids;
}

function buildWildPacks(): WildPackSpec[] {
  const out: WildPackSpec[] = [];
  for (const [mapId, spots] of Object.entries(WILD_SPOTS) as [RealmMapId, readonly (readonly [number, number])[]][]) {
    const pool = REALM_MONSTER_POOLS[mapId];
    spots.forEach(([x, y], i) => {
      const size = i === 0 ? 2 : 3;
      const start = i === 0 ? 0 : 2 + (i - 1) * 3;
      const ids = withRare(`${mapId}_wild_${i + 1}`, Array.from({ length: size }, (_, k) => pool[(start + k) % pool.length]));
      out.push({
        wildId: `${mapId}_wild_${i + 1}`,
        mapId,
        nameVi: `${EXPEDITION_MONSTERS_BY_ID[ids[0]].nameVi} Pack`,
        x,
        y,
        monsterIds: ids,
      });
    });
  }
  return out;
}

/** Đàn của các khu con: mỗi ô trong `wildSpots` một đàn, id `<zoneId>_pack_<thứ tự>`. */
function buildZonePacks(): WildPackSpec[] {
  return EXPEDITION_ZONES.flatMap((zone) => {
    const pool = REALM_MONSTER_POOLS[zone.mapId];
    return zone.wildSpots.map((spot, i): WildPackSpec => {
      const size = spot.elite || i % 3 !== 0 ? 3 : 2;
      const wildId = `${zone.zoneId}_pack_${i + 1}`;
      const ids = withRare(wildId, Array.from({ length: size }, (_, k) => pool[(i * 2 + k) % pool.length]));
      return {
        wildId, mapId: zone.mapId, zoneId: zone.zoneId, x: spot.x, y: spot.y, monsterIds: ids,
        nameVi: `${EXPEDITION_MONSTERS_BY_ID[ids[0]].nameVi} Pack`,
        ...(spot.elite ? { elite: true, eliteTrait: eliteTraitOf(wildId, ids[0]) } : {}),
      };
    });
  });
}

/** Trận Quán Quân. Không nằm trong `EXPEDITION_WILD_PACKS`: Quán Quân đứng yên ở cuối hầm, không đi dạo. */
const CHAMPION_PACKS: readonly WildPackSpec[] = EXPEDITION_CHAMPIONS.map((c) => {
  const at = EXPEDITION_ZONES.find((z) => z.zoneId === c.zoneId)?.champion;
  return {
    wildId: c.packId, mapId: c.mapId, zoneId: c.zoneId, nameVi: c.nameVi, x: at?.x ?? 0, y: at?.y ?? 0,
    monsterIds: [c.lookalikeId], championUnitIds: c.units.map((u) => u.unitId), elite: true,
  };
});

export const EXPEDITION_WILD_PACKS: readonly WildPackSpec[] = [...buildWildPacks(), ...buildZonePacks()];
export const EXPEDITION_WILD_PACKS_BY_ID: Readonly<Record<string, WildPackSpec>> = Object.fromEntries(
  [...EXPEDITION_WILD_PACKS, ...CHAMPION_PACKS].map((w) => [w.wildId, w]),
);

/** Tính chất của từng con trong đàn (cùng thứ tự `monsterIds`): tính chất của loài, con đầu đàn tinh anh thêm `eliteTrait`. */
export function wildPackTraits(pack: Pick<WildPackSpec, 'monsterIds' | 'eliteTrait'>): (readonly MonsterTraitId[])[] {
  return pack.monsterIds.map((id, idx) => {
    const own = EXPEDITION_MONSTERS_BY_ID[id]?.traits ?? [];
    return idx === 0 && pack.eliteTrait && !own.includes(pack.eliteTrait) ? [...own, pack.eliteTrait] : own;
  });
}

// ---------------------------------------------------------------- Sổ Quái Vật (máy chủ ghi lúc quyết toán trận)

export interface BestiaryEntry {
  seen: number;
  defeated: number;
}

/** `rabbit_t3` / `rabbit_lead` → `rabbit`; trả undefined nếu không phải quái trong sổ. */
export function bestiaryIdOf(templateId: string): string | undefined {
  const id = templateId.replace(/_(lead|t\d+)$/, '');
  return EXPEDITION_MONSTERS_BY_ID[id] ? id : undefined;
}

/**
 * Đếm quái trong một trận đã xong: mỗi con có mặt từ đầu trận `seen` +1, con bị hạ `defeated` +1.
 * Bỏ qua con được gọi ra / tách ra (`isSummon`). Con bỏ chạy (`mech.gone`) chỉ tính đã gặp.
 */
export function bestiaryTallyOf(session: Pick<BattleSessionState, 'combatants'>): Record<string, BestiaryEntry> {
  const out: Record<string, BestiaryEntry> = {};
  for (const c of session.combatants) {
    if (c.side !== 'enemy' || c.isSummon) continue;
    const id = bestiaryIdOf(c.templateId);
    if (!id) continue;
    const e = (out[id] ??= { seen: 0, defeated: 0 });
    e.seen += 1;
    if (!c.alive && c.mech?.gone !== true) e.defeated += 1;
  }
  return out;
}

/** Cộng kết quả một trận vào `profile.bestiary`. Chỉ máy chủ gọi; số cũ hỏng thì coi như 0. */
export function recordBestiary(profile: ExpeditionProfile, session: Pick<BattleSessionState, 'combatants'>): Record<string, BestiaryEntry> {
  const tally = bestiaryTallyOf(session);
  const book = (profile.bestiary ??= {});
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  for (const [id, t] of Object.entries(tally)) {
    const cur = book[id];
    book[id] = { seen: n(cur?.seen) + t.seen, defeated: n(cur?.defeated) + t.defeated };
  }
  return tally;
}

/** Thưởng thêm vì hạ quái hiếm trong trận (con gọi ra, con bỏ chạy không tính). */
export function rareBonusOf(session: Pick<BattleSessionState, 'combatants'>): { seal: number; expEnemies: number; monsterIds: string[] } {
  const out = { seal: 0, expEnemies: 0, monsterIds: [] as string[] };
  for (const c of session.combatants) {
    if (c.side !== 'enemy' || c.isSummon || c.alive || c.mech?.gone === true) continue;
    const id = bestiaryIdOf(c.templateId);
    const bonus = id ? RARE_MONSTER_BONUS[id] : undefined;
    if (!bonus || !id) continue;
    out.seal += bonus.seal;
    out.expEnemies += bonus.expEnemies;
    out.monsterIds.push(id);
  }
  return out;
}
