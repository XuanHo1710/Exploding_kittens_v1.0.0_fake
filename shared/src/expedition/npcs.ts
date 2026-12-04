/**
 * Dân cư và lữ khách đứng trên bản đồ: ai, ở đâu, khi nào có mặt. Toạ độ lấy từ `npcSlots` của vùng hoặc của khu con.
 * Lời thoại ở `npc-dialogue.ts`.
 */

import { NPC_SCRIPTS, type NpcReply, type NpcScript, type NpcTopic } from './npc-dialogue';
import { questsNeedingNpc } from './quests';
import { meetsCond, type StoryCond } from './story-cond';
import type { ExpeditionProfile, RealmMapId } from './types';
import { areaSpecOf } from './zones';

export { NPC_SCRIPTS, type NpcReply, type NpcScript, type NpcTopic } from './npc-dialogue';

export const NPC_SHEETS = ['elder', 'smith', 'herbalist', 'hunter', 'cook', 'scholar', 'child', 'merchant', 'soldier', 'fisher', 'nomad', 'lamplighter', 'granny', 'matron'] as const;
export type NpcSheet = (typeof NPC_SHEETS)[number];

export interface NpcDef {
  npcId: string;
  nameVi: string;
  roleVi: string;
  mapId: RealmMapId;
  /** khu con người này ở (trống = vùng gốc) */
  zoneId?: string;
  slotId: string;
  /** ảnh di chuyển (sheet 4 hoặc 8 hướng) dùng để vẽ trên bản đồ, đường dẫn trong database-astral-expedition */
  sheet: string;
  /** màu riêng, dùng để nhuộm sheet và viền tên */
  color: string;
  /** điều kiện có mặt */
  when?: StoryCond;
  /** linh hồn / tiếng nói: vẽ mờ và sáng */
  ghost?: boolean;
}

const npc = (
  npcId: string, nameVi: string, roleVi: string, mapId: RealmMapId, slot: 1 | 2 | 3 | 4, sheet: NpcSheet, color: string,
  when?: StoryCond, ghost?: boolean,
): NpcDef => ({ npcId, nameVi, roleVi, mapId, slotId: `${mapId}_npc_${slot}`, sheet: `units/npcs/${sheet}-movement8.png`, color, when, ghost });

/** Dân trong khu con: `slot` là số chỗ đứng `<zoneId>_npc_N`. */
const zoneNpc = (
  npcId: string, nameVi: string, roleVi: string, mapId: RealmMapId, area: 'wilds' | 'dungeon', slot: number, sheet: NpcSheet, color: string,
  when?: StoryCond, ghost?: boolean,
): NpcDef => ({ npcId, nameVi, roleVi, mapId, zoneId: `${mapId}-${area}`, slotId: `${mapId}-${area}_npc_${slot}`, sheet: `units/npcs/${sheet}-movement8.png`, color, when, ghost });

const MEADOW: RealmMapId = '01-dawn-meadow';
const SNOW: RealmMapId = '02-everfrost-peaks';
const DUNES: RealmMapId = '03-sunken-dunes';
const SEA: RealmMapId = '04-abyssal-sanctum';
const FORGE: RealmMapId = '05-cinder-caldera';
const NIGHT: RealmMapId = '06-nocturne-veil';
const ZENITH: RealmMapId = '07-aurora-zenith';

export const EXPEDITION_NPCS: readonly NpcDef[] = [
  npc('npc_nhen', 'Bà Nhen', 'Trưởng làng Lò Cũ', MEADOW, 1, 'granny', '#e8b27a'),
  npc('npc_lung', 'Lũng', 'Thợ săn', MEADOW, 2, 'hunter', '#8fb36b'),
  npc('npc_than', 'Bé Than', 'Đứa nhặt than', MEADOW, 3, 'child', '#f08a5d'),
  npc('npc_ma', 'Mạ', 'Người giữ lửa đồng', MEADOW, 4, 'herbalist', '#7bd66f', { boss: 'sylvan_warden', notFlag: 'ending' }),
  npc('npc_sera_home', 'Seraphina', 'Chị Đèn đã về làng', MEADOW, 4, 'lamplighter', '#f3c7ff', { flag: 'ending' }),

  npc('npc_sui', 'Súi', 'Lính gác đèo', SNOW, 1, 'soldier', '#9fb8d8'),
  npc('npc_tam', 'Bà Tằm', 'Nấu cháo đầu đèo', SNOW, 2, 'granny', '#e6c9a8'),
  npc('npc_vong', 'Vọng', 'Người đợi ở đèo', SNOW, 3, 'hunter', '#b9c6ff'),
  npc('npc_bach', 'Bạch', 'Người đưa lửa', SNOW, 4, 'soldier', '#f4f7ff', { boss: 'boreal_chevalier' }),

  npc('npc_ganh', 'Lão Gánh', 'Buôn rong', DUNES, 1, 'merchant', '#d98f4e'),
  npc('npc_sa', 'Sa', 'Dẫn đoàn lạc đà', DUNES, 2, 'hunter', '#f0c25e'),
  npc('npc_nghien', 'Thầy Nghiên', 'Đọc chữ cổ', DUNES, 3, 'scholar', '#b59b7a'),
  npc('npc_khe', 'Ông Khê', 'Người giữ giờ', DUNES, 4, 'elder', '#ffd35c', { boss: 'chronos_khepri' }),

  npc('npc_chai', 'Ông Chài', 'Đánh cá đáy', SEA, 1, 'fisher', '#6fc1d6'),
  npc('npc_oc', 'Ốc', 'Giữ bong bóng', SEA, 2, 'child', '#8ee3e0'),
  npc('npc_lan', 'Chị Lặn', 'Thợ mò đồ chìm', SEA, 3, 'hunter', '#4fa3c7'),
  npc('npc_vinh', 'Bà Vịnh', 'Người coi đèn biển', SEA, 4, 'lamplighter', '#9be7ff', { boss: 'leviathan_sovereign' }),

  npc('npc_de', 'Đe', 'Thợ rèn trẻ', FORGE, 1, 'smith', '#ff9a4d'),
  npc('npc_tro', 'Sư cô Tro', 'Dạy người ta tắt lửa', FORGE, 2, 'matron', '#a8a0a0'),
  npc('npc_khoai', 'Khoai', 'Nướng khoai trên đá', FORGE, 3, 'cook', '#e0a860'),
  npc('npc_duc', 'Thầy Đúc', 'Thợ cả', FORGE, 4, 'smith', '#ff6d3a', { boss: 'vulcan_titan' }),

  npc('npc_dom', 'Đóm', 'Thắp đèn đêm', NIGHT, 1, 'lamplighter', '#ffe27a'),
  npc('npc_mo', 'Bé Mơ', 'Đứa trẻ ngủ mà đi', NIGHT, 2, 'child', '#c9a7ff', { notFlag: ['mo', 'wake'] }, true),
  npc('npc_hoai', 'Hoài', 'Người tìm vợ trong mơ', NIGHT, 3, 'nomad', '#a58fd0', { notQuestDone: 's6_hoai' }),
  npc('npc_to', 'Tơ', 'Người trông trẻ', NIGHT, 4, 'herbalist', '#d6a8ff', { boss: 'nocturne_weaver' }),

  npc('npc_canh', 'Canh', 'Tiếng người lính', ZENITH, 1, 'soldier', '#a9c4ff', { notFlag: ['ending', 'release'] }, true),
  npc('npc_me', 'Giọng Mẹ', 'Người nhóm bếp', ZENITH, 2, 'matron', '#8fb7ff', { notFlag: ['ending', 'release'] }, true),
  npc('npc_tuyen', 'Tuyền', 'Người đo tiếng vang', ZENITH, 3, 'scholar', '#9fe0c0'),
  npc('npc_sera', 'Seraphina', 'Người thắp đèn', ZENITH, 4, 'lamplighter', '#f0abfc', { boss: 'astral_painter_seraphina', notFlag: 'ending' }),

  // Dân trong khu hoang và hầm: 3 người ngoài hoang, 1 người trong hầm
  zoneNpc('npc_rom', 'Ông Rơm', 'Bện bù nhìn', MEADOW, 'wilds', 1, 'elder', '#e0c36a'),
  zoneNpc('npc_ngong', 'Chị Ngỗng', 'Chăn ngỗng', MEADOW, 'wilds', 2, 'matron', '#f2efe2'),
  zoneNpc('npc_cuoc', 'Cuốc', 'Đào mương', MEADOW, 'wilds', 3, 'hunter', '#a8845c'),
  zoneNpc('npc_vua', 'Ông Vựa', 'Giữ kho thóc', MEADOW, 'dungeon', 1, 'merchant', '#c9a24a'),

  zoneNpc('npc_xe', 'Xế', 'Kéo xe trượt', SNOW, 'wilds', 1, 'nomad', '#8fb0c9'),
  zoneNpc('npc_gung', 'Cô Gừng', 'Làm mứt gừng', SNOW, 'wilds', 2, 'cook', '#e0a04a'),
  zoneNpc('npc_cong', 'Bé Cóng', 'Đứa nghe băng', SNOW, 'wilds', 3, 'child', '#bfe6ff'),
  zoneNpc('npc_tem', 'Bác Tem', 'Phân thư', SNOW, 'dungeon', 1, 'merchant', '#b7a7d6'),

  zoneNpc('npc_bot', 'Dì Bột', 'Bán bánh', DUNES, 'wilds', 1, 'cook', '#f0dfc0'),
  zoneNpc('npc_can', 'Ông Cân', 'Cân hàng', DUNES, 'wilds', 2, 'merchant', '#c98f4e'),
  zoneNpc('npc_ri', 'Bé Rí', 'Đứa đợi ngày mai', DUNES, 'wilds', 3, 'child', '#ffcf6b'),
  zoneNpc('npc_vung', 'Vung', 'Phụ bếp', DUNES, 'dungeon', 1, 'matron', '#d9b08c'),

  zoneNpc('npc_buom', 'Bà Buồm', 'Vá buồm', SEA, 'wilds', 1, 'granny', '#d8d2c0'),
  zoneNpc('npc_moc', 'Lão Mốc', 'Nhặt chai', SEA, 'wilds', 2, 'fisher', '#7fae8a'),
  zoneNpc('npc_say', 'Say', 'Cậu bé say sóng', SEA, 'wilds', 3, 'child', '#a6d8a0'),
  zoneNpc('npc_lai', 'Lái', 'Người cầm lái', SEA, 'dungeon', 1, 'soldier', '#9fd0ff', undefined, true),

  zoneNpc('npc_muoi', 'Muội', 'Đốt than', FORGE, 'wilds', 1, 'child', '#8c8c94'),
  zoneNpc('npc_han', 'Bác Hàn', 'Vá giáp', FORGE, 'wilds', 2, 'smith', '#d07a4a'),
  zoneNpc('npc_nep', 'Bà Nếp', 'Người làng Vãi', FORGE, 'wilds', 3, 'granny', '#e8e0c0'),
  zoneNpc('npc_khoa', 'Khoá', 'Giữ chìa kho', FORGE, 'dungeon', 1, 'merchant', '#b0a090'),

  zoneNpc('npc_goi', 'Bà Gối', 'Nhồi gối', NIGHT, 'wilds', 1, 'granny', '#d9b8e8'),
  zoneNpc('npc_the', 'Thẻ', 'Đổi thẻ mơ', NIGHT, 'wilds', 2, 'child', '#ffb3d1'),
  zoneNpc('npc_chuong', 'Anh Chuông', 'Gõ giờ', NIGHT, 'wilds', 3, 'lamplighter', '#b0a8ff'),
  zoneNpc('npc_men', 'Mền', 'Giấc mơ của một đứa trẻ', NIGHT, 'dungeon', 1, 'child', '#e6d6ff', undefined, true),

  zoneNpc('npc_vang', 'Vang', 'Trò của Tuyền', ZENITH, 'wilds', 1, 'scholar', '#a8e0d0'),
  zoneNpc('npc_khan', 'Bà Khàn', 'Giọng sắp mất', ZENITH, 'wilds', 2, 'matron', '#a9b8e8', { notFlag: ['ending', 'release'] }, true),
  zoneNpc('npc_dem', 'Đếm', 'Đứa hay đếm', ZENITH, 'wilds', 3, 'child', '#c4f0ff', { notFlag: ['ending', 'release'] }, true),
  zoneNpc('npc_postmaster', 'Trưởng trạm', 'Đã đóng cửa', SNOW, 'dungeon', 2, 'soldier', '#b7d4f2', { champion: '02-everfrost-peaks-dungeon_champion' }),
  zoneNpc('npc_khecook', 'Chị Khê', 'Người nấu cơm', DUNES, 'dungeon', 2, 'cook', '#f3b95c', { champion: '03-sunken-dunes-dungeon_champion' }),
  zoneNpc('npc_captain', 'Thuyền trưởng', 'Người giữ neo', SEA, 'dungeon', 2, 'fisher', '#7cc4d8', { champion: '04-abyssal-sanctum-dungeon_champion' }),
  zoneNpc('npc_bac', 'Ông Bấc', 'Se bấc đèn', ZENITH, 'dungeon', 1, 'elder', '#ffe6a8'),
];

export const EXPEDITION_NPCS_BY_ID: Readonly<Record<string, NpcDef>> = Object.fromEntries(EXPEDITION_NPCS.map((n) => [n.npcId, n]));

/**
 * NPC đang có mặt nơi người chơi đứng (vùng gốc, hoặc khu con nếu đang ở trong khu của vùng này) theo tiến độ.
 * NPC mà nhiệm vụ đang làm cần tới thì luôn ở lại.
 */
export function npcsIn(profile: ExpeditionProfile, mapId: RealmMapId): NpcDef[] {
  const needed = questsNeedingNpc(profile);
  const zoneId = profile.currentMapId === mapId ? areaSpecOf(profile).zoneId : undefined;
  const here = EXPEDITION_NPCS.filter((n) => n.mapId === mapId && n.zoneId === zoneId);
  const present = here.filter((n) => needed.has(n.npcId) || meetsCond(profile, n.when));
  // mỗi chỗ đứng một người: người đang được nhiệm vụ cần giữ chỗ trước
  const bySlot = new Map<string, NpcDef>();
  for (const n of present) {
    const cur = bySlot.get(n.slotId);
    if (!cur || (needed.has(n.npcId) && !needed.has(cur.npcId))) bySlot.set(n.slotId, n);
  }
  return here.filter((n) => bySlot.get(n.slotId) === n);
}

export function npcScriptOf(npcId: string): NpcScript | undefined {
  return Object.hasOwn(NPC_SCRIPTS, npcId) ? NPC_SCRIPTS[npcId] : undefined;
}

/** Câu chào hợp với tiến độ và giờ trong ngày. */
export function npcGreeting(profile: ExpeditionProfile, npcId: string, phase?: string): readonly string[] {
  const script = npcScriptOf(npcId);
  return script?.greet.find((g) => meetsCond(profile, g.when, phase))?.lines ?? ['…'];
}

export function npcTopics(profile: ExpeditionProfile, npcId: string, phase?: string): NpcTopic[] {
  return (npcScriptOf(npcId)?.topics ?? []).filter((t) => meetsCond(profile, t.when, phase));
}
