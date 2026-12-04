/**
 * Luật chiến đấu mở rộng (dùng chung client / server, tất cả tất định):
 *  - Hiệu ứng trạng thái có cộng dồn (buff / debuff / sát thương theo lượt / khống chế).
 *  - Tương khắc nguyên tố hai chiều (Khắc / Kháng) cho cả anh hùng và quái.
 *  - Bộ hiệu ứng kỹ năng của từng anh hùng: gây trạng thái, kích nổ trạng thái, thanh tẩy.
 *  - Tên nguồn lực riêng của từng anh hùng (luật nằm ở `hero-kits*.ts`).
 * Con số cân bằng lấy từ `EXP_BALANCE.status / affinity`.
 */

import { EXP_BALANCE } from './balance';
import { ELEMENT_ADVANTAGE, type ElementType } from './types';

// ---------------------------------------------------------------- statuses

export const STATUS_IDS = [
  'atk_up',
  'def_up',
  'crit_up',
  'haste',
  'regen',
  'taunt',
  'atk_down',
  'def_down',
  'vuln',
  'slow',
  'burn',
  'bleed',
  'frostbite',
  'mark',
  'stun',
  // thêm ở cuối để ô icon cũ trên ui/status-icons.png giữ nguyên chỗ
  'poison',
] as const;
export type StatusId = (typeof STATUS_IDS)[number];

/**
 * Trúng Độc: mất máu đầu lượt = ATK người gây × perStack × số lớp (Đại Trùm chịu ít hơn như mọi đòn theo lượt).
 * Khác Xuất Huyết ở ba chỗ, đều làm độc nhẹ hơn: hệ số thấp hơn (0,12 so với 0,16), chỉ dồn tới 3 lớp (Xuất Huyết 5),
 * và trúng đòn không rỉ thêm máu. Trúng thêm thì cộng lớp và làm mới số lượt.
 */
export const POISON = { perStack: 0.12, maxStacks: 3 } as const;

export interface StatusDef {
  id: StatusId;
  nameVi: string;
  icon: string;
  kind: 'buff' | 'debuff';
  maxStacks: number;
  color: string;
  descVi: string;
}

export const STATUS_DEFS: Record<StatusId, StatusDef> = {
  atk_up: { id: 'atk_up', nameVi: 'Cường Lực', icon: '⚔', kind: 'buff', maxStacks: 3, color: '#f97316', descVi: '+15% ATK mỗi tầng.' },
  def_up: { id: 'def_up', nameVi: 'Kiên Thủ', icon: '⛨', kind: 'buff', maxStacks: 3, color: '#60a5fa', descVi: '+20% DEF mỗi tầng.' },
  crit_up: { id: 'crit_up', nameVi: 'Tập Trung', icon: '✦', kind: 'buff', maxStacks: 3, color: '#facc15', descVi: '+12% Tỉ lệ chí mạng mỗi tầng.' },
  haste: { id: 'haste', nameVi: 'Gia Tốc', icon: '»', kind: 'buff', maxStacks: 1, color: '#22d3ee', descVi: '+25% Tốc độ, hành động sớm hơn.' },
  regen: { id: 'regen', nameVi: 'Tái Sinh', icon: '✚', kind: 'buff', maxStacks: 3, color: '#4ade80', descVi: 'Đầu lượt hồi 5% HP tối đa mỗi tầng.' },
  taunt: { id: 'taunt', nameVi: 'Khiêu Khích', icon: '☉', kind: 'buff', maxStacks: 1, color: '#fb7185', descVi: 'Địch buộc phải nhắm vào nhân vật này.' },
  atk_down: { id: 'atk_down', nameVi: 'Suy Yếu', icon: '↓', kind: 'debuff', maxStacks: 3, color: '#a78bfa', descVi: '-12% ATK mỗi tầng.' },
  def_down: { id: 'def_down', nameVi: 'Phá Giáp', icon: '⛉', kind: 'debuff', maxStacks: 3, color: '#f472b6', descVi: '-15% DEF mỗi tầng.' },
  vuln: { id: 'vuln', nameVi: 'Lộ Sơ Hở', icon: '◎', kind: 'debuff', maxStacks: 2, color: '#fde047', descVi: 'Nhận thêm 20% sát thương mỗi tầng.' },
  slow: { id: 'slow', nameVi: 'Trì Hoãn', icon: '⌛', kind: 'debuff', maxStacks: 2, color: '#94a3b8', descVi: '-15% Tốc độ mỗi tầng.' },
  burn: { id: 'burn', nameVi: 'Thiêu Đốt', icon: '🔥', kind: 'debuff', maxStacks: 5, color: '#fb923c', descVi: 'Đầu lượt mất máu theo số tầng (bỏ qua giáp).' },
  bleed: { id: 'bleed', nameVi: 'Xuất Huyết', icon: '🩸', kind: 'debuff', maxStacks: 5, color: '#ef4444', descVi: 'Đầu lượt mất máu, mỗi đòn trúng làm vết thương rỉ thêm.' },
  frostbite: { id: 'frostbite', nameVi: 'Tê Cóng', icon: '❄', kind: 'debuff', maxStacks: 3, color: '#7dd3fc', descVi: '-8% Tốc độ mỗi tầng; đủ 3 tầng sẽ Đóng Băng 1 lượt.' },
  mark: { id: 'mark', nameVi: 'Ấn Săn', icon: '✜', kind: 'debuff', maxStacks: 1, color: '#e879f9', descVi: 'Đòn kế tiếp nhận vào +35% sát thương rồi tiêu ấn.' },
  poison: { id: 'poison', nameVi: 'Trúng Độc', icon: '☠', kind: 'debuff', maxStacks: POISON.maxStacks, color: '#84cc16', descVi: 'Đầu lượt mất máu theo số lớp, nhẹ hơn Xuất Huyết. Dồn tối đa 3 lớp, trúng đòn không rỉ thêm.' },
  stun: { id: 'stun', nameVi: 'Đóng Băng / Choáng', icon: '✸', kind: 'debuff', maxStacks: 1, color: '#e2e8f0', descVi: 'Mất lượt kế tiếp. Đại Trùm miễn nhiễm (chuyển thành Trì Hoãn).' },
};

export interface StatusInstance {
  id: StatusId;
  stacks: number;
  turns: number;
  /** ATK của người gây hiệu ứng (để tính sát thương theo lượt), chốt lúc áp */
  power?: number;
}

/** Trạng thái do nguyên tố của đòn đánh quái / trùm gây ra khi trúng. */
export const ELEMENT_STATUS: Record<ElementType, StatusId> = {
  Pyre: 'burn',
  Frost: 'frostbite',
  Tide: 'slow',
  Verdant: 'bleed',
  Solar: 'def_down',
  Astral: 'atk_down',
};

// ---------------------------------------------------------------- affinity

export type Affinity = 'weak' | 'resist' | 'neutral';

/**
 * Đòn mang nguyên tố `attackEl` đánh vào mục tiêu:
 *  - Khắc (weak): đúng điểm yếu, hoặc nguyên tố tấn công khắc nguyên tố mục tiêu trên vòng tương khắc.
 *  - Kháng (resist): mục tiêu khắc ngược nguyên tố tấn công, hoặc nằm trong danh sách kháng riêng.
 */
export function affinityOf(
  attackEl: ElementType,
  defender: { element: ElementType; weakness?: ElementType; resists?: readonly ElementType[] },
): Affinity {
  if (defender.weakness === attackEl || ELEMENT_ADVANTAGE[attackEl] === defender.element) return 'weak';
  if (ELEMENT_ADVANTAGE[defender.element] === attackEl || defender.resists?.includes(attackEl)) return 'resist';
  return 'neutral';
}

export function affinityDamageMult(a: Affinity): number {
  const af = EXP_BALANCE.affinity;
  return a === 'weak' ? af.weakDamage : a === 'resist' ? af.resistDamage : 1;
}

export function affinityBreakMult(a: Affinity): number {
  const af = EXP_BALANCE.affinity;
  return a === 'weak' ? af.weakBreak : a === 'resist' ? af.resistBreak : 1;
}

export const AFFINITY_LABELS_VI: Record<Affinity, string> = {
  weak: 'KHẮC',
  resist: 'KHÁNG',
  neutral: '',
};

// ---------------------------------------------------------------- nguồn lực riêng

export interface HeroMechanic {
  heroId: string;
  /** tên lối đánh */
  nameVi: string;
  /** tên đơn vị nguồn lực mà bùa và cây kỹ năng cộng thêm */
  unitVi: string;
  /** 1 đơn vị (bùa, cây kỹ năng) đổi ra cái gì */
  unitDescVi: string;
}

const M = (heroId: string, nameVi: string, unitVi: string, unitDescVi: string): [string, HeroMechanic] =>
  [heroId, { heroId, nameVi, unitVi, unitDescVi }];

export const HERO_MECHANICS: Readonly<Record<string, HeroMechanic>> = Object.fromEntries([
  M('gustave_blade', 'Gió Nối', 'Gió', '1 Gió'),
  M('celine_prism', 'Bảng Màu', 'Cọ no màu', '1 lần cọ no màu'),
  M('bastian_aegis', 'Nợ Thép', 'Nợ Thép', 'khoản nợ bằng 5% máu tối đa'),
  M('lyra_frostbow', 'Đường Ngắm', 'nấc ngắm', '1 nấc ngắm'),
  M('kestrel_dune', 'Điệu Múa Cát', 'Nhịp', '1 Nhịp làm kết điệu mạnh hơn'),
  M('nereus_tide', 'Con Nước', 'sóng dồn', '1 bậc sóng dồn'),
  M('corvus_night', 'Bóng Săn', 'dấu săn', '1 dấu săn'),
  M('ignis_valkyrie', 'Lò Nhiệt', 'nhiệt', '12 nhiệt'),
  M('marina_abyss', 'Khúc Ca Vực Sâu', 'hơi', '1 hơi giữ khúc'),
  M('aurelia_eclipse', 'Nhật – Nguyệt', 'nấc quỹ đạo', '1 nấc cho bên đang vơi hơn'),
  M('seraph_glacier', 'Giáp Băng', 'mảnh giáp', '1 mảnh giáp'),
  M('lumina_chrono', 'Kim Đồng Hồ', 'giờ', 'kim nhích 1 giờ'),
  M('jung_afterglow', 'Tàn Ảnh', 'Dư Quang', '1 Dư Quang làm tàn ảnh nổ mạnh hơn'),
]);

export function heroMechanicOf(heroId: string): HeroMechanic {
  return HERO_MECHANICS[heroId] ?? { heroId, nameVi: 'Lối đánh', unitVi: 'nguồn lực', unitDescVi: '1 đơn vị' };
}

// ---------------------------------------------------------------- skill kits

export type EffectTarget = 'target' | 'enemies' | 'self' | 'allies' | 'ally';

export type SkillEffect =
  | { kind: 'status'; status: StatusId; stacks: number; turns: number; to: EffectTarget; chance?: number }
  | { kind: 'cleanse'; to: 'allies' | 'self' | 'ally' }
  | { kind: 'dispel'; to: 'target' | 'enemies' }
  | { kind: 'detonate'; status: 'burn' | 'bleed' | 'frostbite'; mult: number };

export interface SkillKit {
  effects?: SkillEffect[];
}

const st = (status: StatusId, stacks: number, turns: number, to: EffectTarget, chance?: number): SkillEffect => ({
  kind: 'status',
  status,
  stacks,
  turns,
  to,
  chance,
});

/** Hiệu ứng cố định của kỹ năng (ghép thêm vào dữ liệu gốc ở heroes.ts). Phần đổi theo cơ chế nằm ở hero-kits. */
export const SKILL_KITS: Record<string, SkillKit> = {
  // Miran — xuất huyết, phá giáp
  gus_gale_lunge: { effects: [st('bleed', 2, 3, 'target')] },
  gus_overcharge: { effects: [st('def_down', 1, 2, 'target')] },
  gus_ult_tempest: { effects: [{ kind: 'detonate', status: 'bleed', mult: 0.6 }] },
  // Karen — nuôi đội, mở đòn cho người khác
  cel_radiant_mend: { effects: [st('regen', 1, 3, 'allies')] },
  cel_sun_brand: { effects: [st('mark', 1, 3, 'target')] },
  celine_prism_ward: { effects: [st('def_up', 1, 2, 'allies')] },
  // Park — chịu đòn thay
  bas_bulwark: { effects: [st('def_up', 1, 2, 'allies')] },
  bas_anvil_crush: { effects: [st('def_down', 1, 2, 'target')] },
  bas_ult_bastion: { effects: [st('burn', 1, 3, 'enemies')] },
  bastian_aegis_focus: { effects: [st('taunt', 1, 2, 'self'), st('def_up', 1, 2, 'self')] },
  bastian_aegis_ward: { effects: [st('def_up', 1, 2, 'allies')] },
  bastian_aegis_surge: { effects: [st('slow', 1, 2, 'enemies')] },
  // Se Ok — tê cóng, phá thế
  lyr_basic: { effects: [st('frostbite', 1, 3, 'target', 0.5)] },
  lyr_triple_icicle: { effects: [st('frostbite', 1, 3, 'target')] },
  lyr_hail_volley: { effects: [st('slow', 1, 2, 'enemies')] },
  lyr_ult_zero_arrow: { effects: [st('frostbite', 2, 3, 'target')] },
  lyra_frostbow_focus: { effects: [st('crit_up', 1, 2, 'self')] },
  // Kai — tốc độ, xuất huyết
  kes_mirage_step: { effects: [st('crit_up', 1, 3, 'allies')] },
  kes_sand_flurry: { effects: [st('bleed', 2, 3, 'target')] },
  kes_ult_golden_fang: { effects: [{ kind: 'detonate', status: 'bleed', mult: 0.5 }] },
  // Nerio — hiệu ứng theo con nước nằm ở hero-kits (shape)
  ner_coral_grace: { effects: [st('regen', 1, 3, 'allies')] },
  ner_riptide_chord: { effects: [st('atk_down', 1, 2, 'enemies')] },
  ner_ult_leviathan_hymn: { effects: [{ kind: 'cleanse', to: 'allies' }] },
  // Corvin — suy yếu, xoá phép, kéo chậm con mồi
  cor_umbra_mark: { effects: [st('atk_down', 1, 2, 'target')] },
  cor_reaper_arc: { effects: [st('bleed', 1, 3, 'enemies')] },
  cor_ult_abyss_Bell: { effects: [st('def_down', 1, 3, 'target'), { kind: 'dispel', to: 'target' }] },
  // Rhea — thiêu đốt cộng dồn, kích nổ
  ign_basic: { effects: [st('burn', 1, 3, 'target', 0.5)] },
  ign_magma_dive: { effects: [st('burn', 2, 3, 'target')] },
  ign_cinder_sweep: { effects: [st('burn', 1, 3, 'enemies')] },
  ign_ult_valkyrie_star: { effects: [{ kind: 'detonate', status: 'burn', mult: 0.8 }] },
  ignis_valkyrie_focus: { effects: [st('atk_up', 1, 2, 'self')] },
  ignis_valkyrie_ward: { effects: [st('burn', 1, 3, 'enemies')] },
  // Mara — trói chân, làm yếu
  mar_vortex_bind: { effects: [st('slow', 1, 2, 'target')] },
  mar_abyss_geyser: { effects: [st('atk_down', 1, 2, 'enemies')] },
  // Aurelia — phá giáp (phần còn lại theo thế, nằm ở hero-kits)
  aur_solar_cleave: { effects: [st('def_down', 1, 3, 'target')] },
  // Soren — khiêu khích, tê cóng
  ser_glacier_crown: { effects: [st('taunt', 1, 2, 'self'), st('def_up', 1, 2, 'allies')] },
  ser_shatter_lance: { effects: [st('frostbite', 1, 3, 'target')] },
  ser_ult_eternal_winter: { effects: [st('frostbite', 2, 3, 'enemies'), st('def_up', 1, 2, 'allies')] },
  seraph_glacier_surge: { effects: [st('frostbite', 1, 3, 'enemies')] },
  // Luma — cường lực, thanh tẩy, trì hoãn
  lum_astral_surge: { effects: [st('atk_up', 1, 2, 'allies')] },
  lum_ult_symphony: { effects: [{ kind: 'cleanse', to: 'allies' }, st('crit_up', 1, 2, 'allies')] },
  lumina_chrono_surge: { effects: [st('slow', 1, 2, 'enemies')] },
};

export function describeEffect(e: SkillEffect): string {
  const who: Record<EffectTarget, string> = {
    target: 'mục tiêu',
    enemies: 'toàn phe địch',
    self: 'bản thân',
    allies: 'cả đội',
    ally: 'đồng minh',
  };
  if (e.kind === 'status') {
    const d = STATUS_DEFS[e.status];
    return `${d.icon} ${d.nameVi} ×${e.stacks} (${e.turns} lượt) → ${who[e.to]}${e.chance && e.chance < 1 ? ` · ${Math.round(e.chance * 100)}%` : ''}`;
  }
  if (e.kind === 'cleanse') return '✧ Thanh tẩy debuff';
  if (e.kind === 'dispel') return '✂ Xóa buff của địch';
  return `💥 Kích nổ ${STATUS_DEFS[e.status].nameVi} (×${e.mult}/tầng)`;
}
