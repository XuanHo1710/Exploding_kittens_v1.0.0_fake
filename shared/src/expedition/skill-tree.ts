/**
 * Cây Kỹ Năng (Skill Tree) của từng anh hùng — 6 tầng, mỗi tầng (trừ gốc) có 3 nhánh A / B / C để chọn.
 *  - Tầng mở theo cấp anh hùng (`EXP_BALANCE.skillTree.tierLevels`), tốn Điểm Kỹ Năng (SP).
 *  - Muốn mở tầng t phải có ít nhất 1 nút ở tầng t-1.
 *  - Nhánh thứ 2 của cùng một tầng mở được về sau (cần thêm cấp và tốn gấp đôi) -> lựa chọn sớm có ý nghĩa.
 *  - Nút sửa thẳng kỹ năng: uy lực, Phá Thế, AP, thêm nhịp đánh, thêm hiệu ứng, chỉ số %.
 *  - Mỗi Anh Hùng có 3 nút ĐỔI LUẬT (t2C = p1, t6A = p2, t6C = p3), luật nằm ở hero-kits; t6B cho sẵn nguồn lực riêng.
 */

import { EXP_BALANCE, treePointsAtLevel, type StatKey } from './balance';
import { EXPEDITION_HEROES, EXPEDITION_SKILLS_BY_ID } from './catalog';
import { ELEMENT_STATUS, STATUS_DEFS, heroMechanicOf, type SkillEffect } from './combat-rules';
import type { CombatSkillDefinition, HeroDefinition, HeroInstance } from './types';

export type TreeMod =
  | { kind: 'skill_power'; skillId: string; value: number }
  | { kind: 'skill_break'; skillId: string; value: number }
  | { kind: 'skill_ap'; skillId: string; value: number }
  | { kind: 'skill_hit'; skillId: string; value: number }
  | { kind: 'skill_effect'; skillId: string; effect: SkillEffect }
  | { kind: 'stat_pct'; stat: StatKey; value: number }
  /** nút đổi luật của lối đánh riêng (hero-kits đọc qua `perk`) */
  | { kind: 'kit_perk'; perk: 'p1' | 'p2' | 'p3' }
  | { kind: 'charge_basic'; value: number }
  | { kind: 'start_charge'; value: number };

export interface TreeNode {
  nodeId: string;
  heroId: string;
  tier: number; // 1..6
  branch: 'R' | 'A' | 'B' | 'C';
  nameVi: string;
  descVi: string;
  /** ký tự dự phòng; icon vẽ thật nằm trong atlas ui/tree-icons.png (tools/expedition/export_tree_icons.py), tra theo nodeId */
  icon: string;
  mods: TreeMod[];
}

function isOffensive(s: CombatSkillDefinition): boolean {
  return s.targetScope === 'single_enemy' || s.targetScope === 'all_enemies';
}

type PerkText = readonly [nameVi: string, descVi: string];

/** Ba nút đổi luật của từng Anh Hùng. Luật thật nằm ở hero-kits-a/b/c.ts (tìm `perk(`). */
export const HERO_PERKS: Readonly<Record<string, Readonly<Record<'p1' | 'p2' | 'p3', PerkText>>>> = {
  gustave_blade: {
    p1: ['Tay Quen Gió', 'Lặp lại Song Phong không làm tan Gió.'],
    p2: ['Bão Đến Sớm', 'Bão Kiếm mở được từ 4 Gió, và giữ lại 1 Gió sau khi mở.'],
    p3: ['Mắt Bão', 'Bão Kiếm hạ gục được địch thì Miran đánh tiếp ngay.'],
  },
  celine_prism: {
    p1: ['Sơn Bền', 'Màu ướt chỉ trôi khi một nhịp lấy từ 15% máu trở lên.'],
    p2: ['Nét Đầu Tiên', 'Lần đầu trộn ra một màu mới trên tranh, Karen nhận 1 AP.'],
    p3: ['Tay Không Rời Cọ', 'Vẽ xong Bức Tranh Trọn, Karen đánh tiếp ngay.'],
  },
  bastian_aegis: {
    p1: ['Gia Hạn', 'Nợ Thép có hạn 6 lượt thay vì 4.'],
    p2: ['Lãi Nặng', 'Lãi mỗi lượt tăng lên 20%, nợ tối đa tăng thêm 30% máu.'],
    p3: ['Cùng Phá Sản', 'Khi Vỡ Nợ, mọi địch cũng chịu sát thương bằng nửa số nợ.'],
  },
  lyra_frostbow: {
    p1: ['Đỡ Mà Vẫn Nhìn', 'Đỡ đòn không làm tụt nấc ngắm.'],
    p2: ['Hơi Thở Sâu', 'Ngắm tối đa 5 nấc, và giữ lại 1 nấc sau khi buông tên.'],
    p3: ['Tên Xuyên Hàng', 'Buông tên từ 4 nấc vào một địch thì lan 45% sang mọi địch khác.'],
  },
  kestrel_dune: {
    p1: ['Chân Vững Trên Cát', 'Trúng đòn không làm trượt bước múa.'],
    p2: ['Ngẫu Hứng', 'Bước lặp vẫn ra kết điệu đầu tiên chưa múa thay vì Bước Vấp.'],
    p3: ['Điệu Mới', 'Mỗi kết điệu múa lần đầu cho Kai 1 AP.'],
  },
  nereus_tide: {
    p1: ['Đê Chắn Sóng', 'Đỡ đòn còn dồn thêm 1 bậc sóng.'],
    p2: ['Biển Động', 'Sóng Thần chỉ cần 3 bậc sóng.'],
    p3: ['Sóng Nối Sóng', 'Sóng Thần giữ lại 1 bậc sóng và cho cả đội 1 AP.'],
  },
  corvus_night: {
    p1: ['Ngửi Thấy Máu', 'Mức kết liễu tăng từ 25% lên 35% máu.'],
    p2: ['Không Rời Bóng', 'Đòn từ bóng mà hạ gục được địch thì vẫn ẩn mình.'],
    p3: ['Săn Liên Hoàn', 'Con mồi ngã: giữ trọn dấu săn cho con mồi mới. Tự tay hạ gục hồi 2 AP.'],
  },
  ignis_valkyrie: {
    p1: ['Bước Trên Than', 'Né đòn chỉ mất 4 nhiệt thay vì 12.'],
    p2: ['Nổ Có Chủ Đích', 'Quá Nhiệt mạnh hơn gần 40%, Rhea chỉ mất 7% máu.'],
    p3: ['Than Không Tắt', 'Sau Sao Nữ Chiến hoặc Quá Nhiệt vẫn còn 35 nhiệt.'],
  },
  marina_abyss: {
    p1: ['Giọng Dày', 'Khúc ca chỉ đứt khi một nhịp lấy từ 20% máu trở lên.'],
    p2: ['Dư Âm', 'Khúc ca ngân hết hoặc được kết thì để lại sẵn một nốt của khúc đó.'],
    p3: ['Chuyển Điệu', 'Đổi sang khúc khác: khúc cũ phát tác dụng gấp đôi một lần rồi mới dứt.'],
  },
  aurelia_eclipse: {
    p1: ['Trăng Khát', 'Thế Nguyệt hút 30% máu thay vì 18%.'],
    p2: ['Thực Dài', 'Nhật Thực kéo dài thêm 1 lượt.'],
    p3: ['Thực Lệch', 'Hai bên lệch nhau 1 nấc vẫn mở được Nhật Thực, tính theo bên thấp.'],
  },
  seraph_glacier: {
    p1: ['Băng Đặc', 'Mỗi mảnh giáp giảm 55% sát thương thay vì 40%.'],
    p2: ['Áo Băng Dày', 'Mang tối đa 8 mảnh giáp, vào trận thêm 2 mảnh.'],
    p3: ['Nhặt Vụn', 'Đập Vỡ thành công thì thu lại nửa số mảnh đã phóng.'],
  },
  lumina_chrono: {
    p1: ['Kim Êm', 'Vặn 3 giờ không còn làm địch nhanh lên.'],
    p2: ['Tiếng Vọng Rõ', 'Vọng Âm lặp lại 75% sức đòn thay vì 50%.'],
    p3: ['Nửa Đêm', 'Đánh chuông lớn thì Luma đánh tiếp ngay.'],
  },
  jung_afterglow: {
    p1: ['Bóng Không Tan', 'Mục tiêu ngã thì tàn ảnh chuyển sang kẻ yếu nhất.'],
    p2: ['Sát Vực', 'Càng ít máu, tàn ảnh nổ càng lớn: tối đa thêm 120% thay vì 80%.'],
    p3: ['Vết Thứ Ba', 'Vết tàn ảnh thứ ba trên cùng mục tiêu làm cả ba nổ ngay, mạnh hơn 20%.'],
  },
};

function buildTree(def: HeroDefinition): TreeNode[] {
  const [bId, a1Id, a2Id, uId] = def.skillIds;
  const b = EXPEDITION_SKILLS_BY_ID[bId];
  const a1 = EXPEDITION_SKILLS_BY_ID[a1Id];
  const a2 = EXPEDITION_SKILLS_BY_ID[a2Id];
  const u = EXPEDITION_SKILLS_BY_ID[uId];
  const mech = heroMechanicOf(def.heroId);
  const perks = HERO_PERKS[def.heroId];
  const elemStatus = ELEMENT_STATUS[def.element];
  const sName = STATUS_DEFS[elemStatus].nameVi;
  const id = (t: number, br: string) => `${def.heroId}:t${t}${br}`;
  const nodes: TreeNode[] = [];

  nodes.push({
    nodeId: id(1, 'R'),
    heroId: def.heroId,
    tier: 1,
    branch: 'R',
    icon: '◆',
    nameVi: `Căn Cơ · ${b.nameVi}`,
    descVi: `${b.nameVi}: mạnh hơn 15%, Phá Thế nhiều hơn 15%.`,
    mods: [
      { kind: 'skill_power', skillId: bId, value: 0.15 },
      { kind: 'skill_break', skillId: bId, value: 0.15 },
    ],
  });

  // tier 2 — active 1
  nodes.push({
    nodeId: id(2, 'A'),
    heroId: def.heroId,
    tier: 2,
    branch: 'A',
    icon: '▲',
    nameVi: `Cường Hóa · ${a1.nameVi}`,
    descVi: isOffensive(a1) ? `${a1.nameVi}: mạnh hơn 25%.` : `${a1.nameVi}: hồi máu và tạo giáp nhiều hơn 25%.`,
    mods: [{ kind: 'skill_power', skillId: a1Id, value: 0.25 }],
  });
  nodes.push({
    nodeId: id(2, 'B'),
    heroId: def.heroId,
    tier: 2,
    branch: 'B',
    icon: '▼',
    nameVi: `Tinh Giản · ${a1.nameVi}`,
    descVi: `${a1.nameVi}: tốn ít hơn 1 AP.`,
    mods: [{ kind: 'skill_ap', skillId: a1Id, value: -1 }],
  });

  // tier 3 — active 2
  if (isOffensive(a2)) {
    nodes.push({
      nodeId: id(3, 'A'),
      heroId: def.heroId,
      tier: 3,
      branch: 'A',
      icon: '✚',
      nameVi: `Liên Kích · ${a2.nameVi}`,
      descVi: `${a2.nameVi}: đánh thêm 1 nhịp (bấm đúng lúc), bằng 30% sức đòn gốc.`,
      mods: [{ kind: 'skill_hit', skillId: a2Id, value: 0.3 }],
    });
    nodes.push({
      nodeId: id(3, 'B'),
      heroId: def.heroId,
      tier: 3,
      branch: 'B',
      icon: '☄',
      nameVi: `Nguyên Tố · ${a2.nameVi}`,
      descVi: `${a2.nameVi}: gây thêm ${sName} ×2, kéo dài 3 lượt.`,
      mods: [
        {
          kind: 'skill_effect',
          skillId: a2Id,
          effect: { kind: 'status', status: elemStatus, stacks: 2, turns: 3, to: a2.targetScope === 'all_enemies' ? 'enemies' : 'target' },
        },
      ],
    });
  } else {
    nodes.push({
      nodeId: id(3, 'A'),
      heroId: def.heroId,
      tier: 3,
      branch: 'A',
      icon: '✚',
      nameVi: `Ân Điển · ${a2.nameVi}`,
      descVi: `${a2.nameVi}: hiệu quả hơn 30%.`,
      mods: [{ kind: 'skill_power', skillId: a2Id, value: 0.3 }],
    });
    nodes.push({
      nodeId: id(3, 'B'),
      heroId: def.heroId,
      tier: 3,
      branch: 'B',
      icon: '⚔',
      nameVi: `Hiệu Triệu · ${a2.nameVi}`,
      descVi: `${a2.nameVi}: cả đội được thêm Cường Lực ×1 trong 2 lượt.`,
      mods: [{ kind: 'skill_effect', skillId: a2Id, effect: { kind: 'status', status: 'atk_up', stacks: 1, turns: 2, to: 'allies' } }],
    });
  }

  // tier 4 — stats
  nodes.push({
    nodeId: id(4, 'A'),
    heroId: def.heroId,
    tier: 4,
    branch: 'A',
    icon: '⚔',
    nameVi: 'Sát Ý',
    descVi: '+8% Tấn công, +5% tỉ lệ chí mạng, +10% sát thương chí mạng.',
    mods: [
      { kind: 'stat_pct', stat: 'atk', value: 0.08 },
      { kind: 'stat_pct', stat: 'critRate', value: 0.05 },
      { kind: 'stat_pct', stat: 'critDmg', value: 0.1 },
    ],
  });
  nodes.push({
    nodeId: id(4, 'B'),
    heroId: def.heroId,
    tier: 4,
    branch: 'B',
    icon: '⛨',
    nameVi: 'Kiên Định',
    descVi: '+12% Máu, +12% Phòng thủ, +3% Né tránh.',
    mods: [
      { kind: 'stat_pct', stat: 'hp', value: 0.12 },
      { kind: 'stat_pct', stat: 'def', value: 0.12 },
      { kind: 'stat_pct', stat: 'eva', value: 0.03 },
    ],
  });

  // tier 5 — ultimate
  nodes.push({
    nodeId: id(5, 'A'),
    heroId: def.heroId,
    tier: 5,
    branch: 'A',
    icon: '✸',
    nameVi: `Khai Thiên · ${u.nameVi}`,
    descVi: isOffensive(u) ? `${u.nameVi}: mạnh hơn 30%.` : `${u.nameVi}: hiệu quả hơn 30%.`,
    mods: [{ kind: 'skill_power', skillId: uId, value: 0.3 }],
  });
  nodes.push({
    nodeId: id(5, 'B'),
    heroId: def.heroId,
    tier: 5,
    branch: 'B',
    icon: '⌁',
    nameVi: `Tốc Thành · ${u.nameVi}`,
    descVi: `${u.nameVi}: tốn ít hơn 1 AP, Phá Thế nhiều hơn 25%.`,
    mods: [
      { kind: 'skill_ap', skillId: uId, value: -1 },
      { kind: 'skill_break', skillId: uId, value: 0.25 },
    ],
  });

  // tier 6 — mechanic capstone
  nodes.push({
    nodeId: id(6, 'A'),
    heroId: def.heroId,
    tier: 6,
    branch: 'A',
    icon: '❖',
    nameVi: perks.p2[0],
    descVi: perks.p2[1],
    mods: [{ kind: 'kit_perk', perk: 'p2' }],
  });
  nodes.push({
    nodeId: id(6, 'B'),
    heroId: def.heroId,
    tier: 6,
    branch: 'B',
    icon: '✺',
    nameVi: `Dòng Chảy · ${mech.nameVi}`,
    descVi: `Vào trận được cộng ngay 2 lần (mỗi lần: ${mech.unitDescVi}). Mỗi đòn ${b.nameVi} cộng thêm 1 lần.`,
    mods: [
      { kind: 'charge_basic', value: 1 },
      { kind: 'start_charge', value: 2 },
    ],
  });
  // nhánh C — lối chơi thứ ba cho mỗi tầng (nhịp, phá thế, thân pháp, dư chấn, khai mở)
  nodes.push({
    nodeId: id(2, 'C'),
    heroId: def.heroId,
    tier: 2,
    branch: 'C',
    icon: '◇',
    nameVi: perks.p1[0],
    descVi: perks.p1[1],
    mods: [{ kind: 'kit_perk', perk: 'p1' }],
  });
  nodes.push({
    nodeId: id(3, 'C'),
    heroId: def.heroId,
    tier: 3,
    branch: 'C',
    icon: '✦',
    nameVi: `Thuần Thục · ${a2.nameVi}`,
    descVi: isOffensive(a2) ? `${a2.nameVi}: mạnh hơn 20%, Phá Thế nhiều hơn 20%.` : `${a2.nameVi}: tốn ít hơn 1 AP.`,
    mods: isOffensive(a2)
      ? [{ kind: 'skill_power', skillId: a2Id, value: 0.2 }, { kind: 'skill_break', skillId: a2Id, value: 0.2 }]
      : [{ kind: 'skill_ap', skillId: a2Id, value: -1 }],
  });
  nodes.push({
    nodeId: id(4, 'C'),
    heroId: def.heroId,
    tier: 4,
    branch: 'C',
    icon: '➶',
    nameVi: 'Thân Pháp',
    descVi: '+8% Tốc độ, +4% Né tránh.',
    mods: [
      { kind: 'stat_pct', stat: 'spd', value: 0.08 },
      { kind: 'stat_pct', stat: 'eva', value: 0.04 },
    ],
  });
  nodes.push({
    nodeId: id(5, 'C'),
    heroId: def.heroId,
    tier: 5,
    branch: 'C',
    icon: '✹',
    nameVi: `Dư Chấn · ${u.nameVi}`,
    descVi: isOffensive(u) ? `${u.nameVi}: thêm 1 nhịp dư chấn, bằng 25% sức đòn gốc.` : `${u.nameVi}: hiệu quả hơn 25%.`,
    mods: [isOffensive(u) ? { kind: 'skill_hit', skillId: uId, value: 0.25 } : { kind: 'skill_power', skillId: uId, value: 0.25 }],
  });
  nodes.push({
    nodeId: id(6, 'C'),
    heroId: def.heroId,
    tier: 6,
    branch: 'C',
    icon: '❂',
    nameVi: perks.p3[0],
    descVi: perks.p3[1],
    mods: [{ kind: 'kit_perk', perk: 'p3' }],
  });
  return nodes;
}

export const EXPEDITION_SKILL_TREES: Readonly<Record<string, readonly TreeNode[]>> = Object.fromEntries(
  EXPEDITION_HEROES.map((h) => [h.heroId, buildTree(h)]),
);

export const TREE_NODES_BY_ID: Readonly<Record<string, TreeNode>> = Object.fromEntries(
  Object.values(EXPEDITION_SKILL_TREES)
    .flat()
    .map((n) => [n.nodeId, n]),
);

export function treePointsSpent(inst: HeroInstance): number {
  return (inst.treeNodes ?? []).reduce((s, id) => {
    const n = TREE_NODES_BY_ID[id];
    return n ? s + treeNodeCost(inst, n, true) : s;
  }, 0);
}

export function treePointsUnspent(inst: HeroInstance): number {
  return Math.max(0, treePointsAtLevel(inst.level) - treePointsSpent(inst));
}

/** Nút này có phải nhánh thứ 2 của tầng không (đã có nút khác cùng tầng được mở trước). */
function isSecondBranch(inst: HeroInstance, node: TreeNode): boolean {
  if (node.branch === 'R') return false;
  const owned = inst.treeNodes ?? [];
  const idx = owned.indexOf(node.nodeId);
  const sameTier = owned.filter((id) => TREE_NODES_BY_ID[id]?.tier === node.tier && id !== node.nodeId);
  if (!sameTier.length) return false;
  if (idx < 0) return true;
  // đã sở hữu: là nhánh 2 nếu nút cùng tầng kia được mở trước
  return sameTier.some((id) => owned.indexOf(id) < idx);
}

export function treeNodeCost(inst: HeroInstance, node: TreeNode, owned = false): number {
  const t = EXP_BALANCE.skillTree;
  const base = t.tierCosts[node.tier - 1] ?? 1;
  const second = owned ? isSecondBranch(inst, node) : isSecondBranch(inst, node);
  return second ? base * t.secondBranchCostMult : base;
}

export function treeNodeReqLevel(inst: HeroInstance, node: TreeNode): number {
  const t = EXP_BALANCE.skillTree;
  const base = t.tierLevels[node.tier - 1] ?? 1;
  return isSecondBranch(inst, node) ? base + t.secondBranchExtraLevel : base;
}

/** Kiểm tra mở được nút không; trả về lý do nếu không. */
export function canUnlockTreeNode(inst: HeroInstance, nodeId: string): { ok: true; cost: number } | { ok: false; reason: string } {
  const node = TREE_NODES_BY_ID[nodeId];
  if (!node || node.heroId !== inst.heroId) return { ok: false, reason: 'Nút kỹ năng không thuộc anh hùng này.' };
  const owned = inst.treeNodes ?? [];
  if (owned.includes(nodeId)) return { ok: false, reason: 'Đã mở nút này.' };
  if (node.tier > 1) {
    const prev = owned.some((id) => TREE_NODES_BY_ID[id]?.tier === node.tier - 1);
    if (!prev) return { ok: false, reason: `Cần mở 1 nút ở tầng ${node.tier - 1} trước.` };
  }
  const req = treeNodeReqLevel(inst, node);
  if (inst.level < req) return { ok: false, reason: `Cần anh hùng cấp ${req}.` };
  const cost = treeNodeCost(inst, node);
  const free = treePointsUnspent(inst);
  if (free < cost) return { ok: false, reason: `Cần ${cost} SP (đang có ${free}).` };
  return { ok: true, cost };
}

/** Các sửa đổi kỹ năng đã gộp — engine lưu vào combatant để client và server tính giống nhau. */
export interface ResolvedSkillMod {
  power: number;
  brk: number;
  ap: number;
  extraHit: number;
  effects: SkillEffect[];
}

export interface HeroTreeBonuses {
  skillMods: Record<string, ResolvedSkillMod>;
  statPct: Partial<Record<StatKey, number>>;
  /** nút đổi luật đã mở: 'p1' | 'p2' | 'p3' */
  perks: string[];
  /** nguồn lực riêng nhận thêm mỗi đòn thường / lúc vào trận */
  chargeBasic: number;
  startCharge: number;
}

export function collectTreeBonuses(inst: Pick<HeroInstance, 'treeNodes'>): HeroTreeBonuses {
  const out: HeroTreeBonuses = { skillMods: {}, statPct: {}, perks: [], chargeBasic: 0, startCharge: 0 };
  const mod = (sid: string) => (out.skillMods[sid] ??= { power: 0, brk: 0, ap: 0, extraHit: 0, effects: [] });
  for (const nid of inst.treeNodes ?? []) {
    const n = TREE_NODES_BY_ID[nid];
    if (!n) continue;
    for (const m of n.mods) {
      if (m.kind === 'skill_power') mod(m.skillId).power += m.value;
      else if (m.kind === 'skill_break') mod(m.skillId).brk += m.value;
      else if (m.kind === 'skill_ap') mod(m.skillId).ap += m.value;
      else if (m.kind === 'skill_hit') mod(m.skillId).extraHit += m.value;
      else if (m.kind === 'skill_effect') mod(m.skillId).effects.push(m.effect);
      else if (m.kind === 'stat_pct') out.statPct[m.stat] = (out.statPct[m.stat] ?? 0) + m.value;
      else if (m.kind === 'kit_perk') out.perks.push(m.perk);
      else if (m.kind === 'charge_basic') out.chargeBasic += m.value;
      else if (m.kind === 'start_charge') out.startCharge += m.value;
    }
  }
  return out;
}
