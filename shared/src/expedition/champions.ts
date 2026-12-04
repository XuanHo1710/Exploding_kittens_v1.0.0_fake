/**
 * Quán Quân: Trùm nhỏ canh cuối mỗi hầm, giữ Ấn Lửa. Luật riêng ở `boss-mechanics-champions.ts`.
 * Vào trận dạng 'wild' với `packId` (= championId). Dùng sprite có sẵn, đổi màu bằng `tintHex`.
 */
import type { FoeSignature } from './bosses';
import type { ElementType, EnemyAiStyle, EnemyUnitTemplate, RealmMapId } from './types';

/** Một đơn vị trong trận Quán Quân. Chỉ số nhân với chuẩn Gác Cổng của vùng. */
export interface ChampionUnitSpec {
  unitId: string;
  nameVi: string;
  element: ElementType;
  weakness: ElementType;
  spriteDir: 'gatekeepers' | 'monsters' | 'animals';
  spriteKey: string;
  style: EnemyAiStyle;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  brk: number;
  signatureVi: string;
  beats: readonly number[];
  power: number;
}

export interface ChampionSpec {
  championId: string;
  nameVi: string;
  mapId: RealmMapId;
  zoneId: string;
  /** đàn quái dùng khi vào trận; con đầu là Quán Quân */
  packId: string;
  loreVi: string;
  rewardSeal: number;
  rewardCrystal: number;
  /** câu luật ngắn, hiện trước khi thách đấu */
  ruleVi: string;
  /** màu nhuộm sprite mượn */
  tintHex: string;
  /** sheet đi lại trên bản đồ */
  spritePath: string;
  /** quái gần giống nhất, cho chỗ nào chỉ biết quái thường */
  lookalikeId: string;
  units: readonly ChampionUnitSpec[];
}

type UnitRow = Omit<ChampionUnitSpec, 'brk' | 'def' | 'spd'> & Partial<Pick<ChampionUnitSpec, 'brk' | 'def' | 'spd'>>;
const unit = (r: UnitRow): ChampionUnitSpec => ({ def: 1.1, spd: 1, brk: 1.35, ...r });

function champion(
  order: number, mapId: RealmMapId, nameVi: string, tintHex: string, lookalikeId: string, ruleVi: string, loreVi: string, units: readonly ChampionUnitSpec[],
): ChampionSpec {
  const id = `${mapId}-dungeon_champion`;
  return {
    championId: id, packId: id, zoneId: `${mapId}-dungeon`, mapId, nameVi, ruleVi, loreVi, tintHex, lookalikeId, units,
    spritePath: `units/${units[0].spriteDir}/${units[0].spriteKey}-movement.png`,
    rewardSeal: 50 + order * 10,
    rewardCrystal: 60 + order * 20,
  };
}

export const EXPEDITION_CHAMPIONS: readonly ChampionSpec[] = [
  champion(1, '01-dawn-meadow', 'Straw Sentinel', '#eab308', 'briar_goblin',
    'Nó gõ ba tiếng mõ. Làm đúng ba việc theo thứ tự.',
    'Bù nhìn của Mạ. Nó ôm Ấn Lửa xuống kho thóc, đợi Mạ nhớ ra mình.', [
      unit({ unitId: 'champ_straw_sentinel', nameVi: 'Straw Sentinel', element: 'Verdant', weakness: 'Pyre', spriteDir: 'gatekeepers', spriteKey: 'moss_sentinel', style: 'guardian', hp: 1.9, atk: 1.08, signatureVi: 'Liềm Gặt', beats: [420, 760], power: 1.2 }),
    ]),
  champion(2, '02-everfrost-peaks', 'Frost Postmaster', '#93c5fd', 'frost_wisp',
    'Máu cả đội càng chênh nhau, nó càng mạnh. Giữ cho đều.',
    'Trưởng trạm thư. Ông ngồi chờ Bạch về ký sổ, băng phủ kín hai vai.', [
      unit({ unitId: 'champ_frost_postmaster', nameVi: 'Frost Postmaster', element: 'Frost', weakness: 'Pyre', spriteDir: 'gatekeepers', spriteKey: 'glacier_lancer', style: 'caster', hp: 1.85, atk: 1.06, signatureVi: 'Thư Băng', beats: [460, 900], power: 1.2 }),
    ]),
  champion(3, '03-sunken-dunes', 'Sunpot Cook', '#fb923c', 'desert_camel',
    'Nồi sôi bao nhiêu bọt, lượt sau bấy nhiêu muôi. Chiêu nhiều nhịp hớt bọt.',
    'Người nấu cơm của vua Khê. Cơm khê đã lâu, cô vẫn khuấy.', [
      unit({ unitId: 'champ_sunpot_cook', nameVi: 'Sunpot Cook', element: 'Solar', weakness: 'Frost', spriteDir: 'gatekeepers', spriteKey: 'mirage_raider', style: 'skirmisher', hp: 1.85, atk: 1.33, signatureVi: 'Muôi Quật', beats: [500, 820], power: 1.2 }),
    ]),
  champion(4, '04-abyssal-sanctum', 'Anchor Captain', '#22d3ee', 'drowned_corsair',
    'Người và neo nối một sợi xích. Đánh hai bên cho mòn đều.',
    'Thuyền trưởng không về bến. Xích neo quấn quanh tay, ông không gỡ.', [
      unit({ unitId: 'champ_anchor_captain', nameVi: 'Anchor Captain', element: 'Tide', weakness: 'Verdant', spriteDir: 'monsters', spriteKey: 'drowned_corsair', style: 'skirmisher', hp: 1.2, atk: 1.7, signatureVi: 'Roi Xích', beats: [520, 760], power: 1.2 }),
      unit({ unitId: 'champ_iron_anchor', nameVi: 'Iron Anchor', element: 'Tide', weakness: 'Verdant', spriteDir: 'animals', spriteKey: 'reef_crab', style: 'guardian', hp: 1.0, atk: 1.28, def: 1.2, spd: 0.85, signatureVi: 'Nện Neo', beats: [560, 1120], power: 1.15 }),
    ]),
  champion(5, '05-cinder-caldera', 'Hollow Captain', '#f87171', 'cult_acolyte',
    'Hòn than nằm ở người vừa ra đòn. Đừng để nó hết giờ.',
    'Bộ giáp của đội trưởng hai mươi ba người lính. Bên trong không còn ai.', [
      unit({ unitId: 'champ_hollow_captain', nameVi: 'Hollow Captain', element: 'Pyre', weakness: 'Tide', spriteDir: 'gatekeepers', spriteKey: 'forge_executioner', style: 'brute', hp: 1.9, atk: 2.08, signatureVi: 'Đại Đao Rỗng', beats: [620, 1120], power: 1.2 }),
    ]),
  champion(6, '06-nocturne-veil', 'Patchwork Guardian', '#c084fc', 'hollow_wraith',
    'Đánh hệ nào, nó vá dày hệ đó. Đổi hệ luôn tay.',
    'Gấu vải Tơ khâu cho bọn trẻ. Nó lớn bằng cái nhà, vẫn canh cửa.', [
      unit({ unitId: 'champ_patchwork_guardian', nameVi: 'Patchwork Guardian', element: 'Astral', weakness: 'Solar', spriteDir: 'monsters', spriteKey: 'yeti_brute', style: 'brute', hp: 1.85, atk: 2.31, signatureVi: 'Bàn Tay Bông', beats: [420, 700, 980], power: 1.25 }),
    ]),
  champion(7, '07-aurora-zenith', 'Undying Lantern', '#fde68a', 'star_sentinel',
    'Bảy tim đèn, bảy việc khác nhau. Làm đủ thì đèn nguội.',
    'Cây đèn thầy Đúc rèn cho Seraphina. Trên thân khắc hai chữ: đừng tắt.', [
      unit({ unitId: 'champ_undying_lantern', nameVi: 'Undying Lantern', element: 'Astral', weakness: 'Solar', spriteDir: 'monsters', spriteKey: 'lantern_jelly', style: 'caster', hp: 1.9, atk: 2.52, signatureVi: 'Tàn Đèn', beats: [440, 680, 920], power: 1.25 }),
    ]),
];

export const EXPEDITION_CHAMPIONS_BY_ID: Readonly<Record<string, ChampionSpec>> = Object.fromEntries(EXPEDITION_CHAMPIONS.map((c) => [c.championId, c]));

const UNITS_BY_ID: Readonly<Record<string, ChampionUnitSpec>> = Object.fromEntries(EXPEDITION_CHAMPIONS.flatMap((c) => c.units.map((u) => [u.unitId, u])));

/** Màu nhuộm hình mượn của một đơn vị Quán Quân (undefined nếu không phải Quán Quân). */
const TINT_BY_UNIT: Readonly<Record<string, string>> = Object.fromEntries(EXPEDITION_CHAMPIONS.flatMap((c) => c.units.map((u) => [u.unitId, c.tintHex])));
export const championTintOf = (unitId: string): string | undefined => TINT_BY_UNIT[unitId];

/** Mẫu trận của một đơn vị Quán Quân: chuẩn Gác Cổng thứ ba của vùng nhân hệ số riêng. */
export function makeChampionTemplate(unitId: string, tier: number): EnemyUnitTemplate {
  const u = UNITS_BY_ID[unitId];
  if (!u) throw new Error(`Không có Quán Quân ${unitId}`);
  const scale = 1 + (tier - 1) * 0.42 + 0.24;
  return {
    enemyId: u.unitId, nameVi: u.nameVi, element: u.element, weakness: u.weakness,
    maxHp: Math.round(620 * scale * u.hp), atk: Math.round(58 * scale * u.atk), def: Math.round(28 * scale * u.def),
    spd: Math.round((92 + tier * 4) * u.spd), maxBreak: Math.round((90 + tier * 15) * u.brk),
    spriteKey: u.spriteKey, spriteDir: u.spriteDir, cellSize: 192, rows: 4,
    attackNameVi: u.signatureVi, hitBeatsMs: u.beats, hitPowerMult: u.power, aiStyle: u.style,
  };
}

/** Chiêu đặc trưng của 7 Quán Quân (khoá theo championId). Mẫu hiểm hoạ ở `realtime-patterns-champions.ts`. */
const csig = (moveId: string, kind: string, counterVi: string): FoeSignature => ({ moveId, kind, counterVi });
export const CHAMPION_SIGNATURES: Readonly<Record<string, FoeSignature>> = {
  '01-dawn-meadow-dungeon_champion': csig('champ_straw_harvest', 'harvest_rows', 'Liềm gặt từng luống từ trái sang phải, rồi một nhát dọc. Đi theo luống đã gặt.'),
  '02-everfrost-peaks-dungeon_champion': csig('champ_post_long_night', 'long_night_shelters', 'Chỉ chỗ có đèn là ấm, đèn dời bốn lần. Đi theo đèn.'),
  '03-sunken-dunes-dungeon_champion': csig('champ_cook_boil_over', 'boiling_bubbles', 'Bọt nồi nổ vòng quanh sân, rồi nổ dưới chân. Đi ngược vòng bọt.'),
  '04-abyssal-sanctum-dungeon_champion': csig('champ_anchor_drop', 'anchor_drop', 'Gợn sóng trong, rồi ngoài, rồi neo rơi đúng chỗ bạn. Đổi chỗ rồi chạy.'),
  '05-cinder-caldera-dungeon_champion': csig('champ_hollow_drag_blade', 'drag_blade', 'Đao kéo lê đuổi theo hai lần, rồi chém thẳng. Chạy vòng rồi bước ngang.'),
  '06-nocturne-veil-dungeon_champion': csig('champ_patch_tumble', 'tumble_rolls', 'Gấu bông lăn ba vòng từ ba hướng, rồi nhảy đè. Nhảy qua, rồi chạy khỏi vòng.'),
  '07-aurora-zenith-dungeon_champion': csig('champ_lantern_seven', 'seven_wicks', 'Mỗi tim đèn quét một quạt lửa. Đứng ở khe giữa hai quạt.'),
};
