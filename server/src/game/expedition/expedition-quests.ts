/**
 * Hành động nhiệm vụ phía máy chủ: nhận, trả, trò chuyện, đọc bia, chọn lời, ghim theo dõi.
 * Sửa thẳng `profile`; ném GameError khi không hợp lệ (khi đó service không lưu hồ sơ).
 * Đầu vào của client chỉ là mã; mọi điều kiện lấy từ hồ sơ và dữ liệu chung.
 */

import {
  EXPEDITION_LORE_BY_ID,
  EXPEDITION_NPCS_BY_ID,
  EXPEDITION_QUESTS_BY_ID,
  TRACK_FLAG,
  applyChoice,
  areaSpecOf,
  ensureMainQuests,
  finishQuest,
  npcsIn,
  questDeliveries,
  questProgress,
  questStatus,
  startQuest,
  SURVIVAL_RESOURCES_BY_ID,
  type ExpeditionProfile,
  type QuestDef,
  type QuestSignal,
  type QuestUpdate,
} from '../../../../shared/src';
import { GameError } from '../game';
import { requireLore } from './expedition-zones';

export interface QuestOutcome {
  messageVi?: string;
  updates?: QuestUpdate[];
  signals?: QuestSignal[];
}

function idOf(body: Record<string, unknown>, field: string): string {
  const v = body[field];
  if (typeof v !== 'string' || v.length === 0 || v.length > 64) throw new GameError('Yêu cầu nhiệm vụ không hợp lệ.');
  return v;
}

function questOf(body: Record<string, unknown>): QuestDef {
  const id = idOf(body, 'questId');
  if (!Object.hasOwn(EXPEDITION_QUESTS_BY_ID, id)) throw new GameError('Nhiệm vụ không tồn tại.');
  return EXPEDITION_QUESTS_BY_ID[id];
}

/** NPC phải đang đứng ở vùng người chơi đang ở. */
function requireNpc(profile: ExpeditionProfile, npcId: string | undefined): void {
  if (!npcId || !Object.hasOwn(EXPEDITION_NPCS_BY_ID, npcId)) throw new GameError('Không có ai tên như vậy.');
  if (!npcsIn(profile, profile.currentMapId).some((n) => n.npcId === npcId)) {
    throw new GameError(`${EXPEDITION_NPCS_BY_ID[npcId].nameVi} không có ở đây.`);
  }
}

export function runQuestAction(profile: ExpeditionProfile, body: Record<string, unknown>, now: number): QuestOutcome {
  if (!body || typeof body !== 'object') throw new GameError('Yêu cầu nhiệm vụ không hợp lệ.');
  const updates = ensureMainQuests(profile, now);
  switch (body.action) {
    case 'accept': {
      const def = questOf(body);
      if (def.kind !== 'side' || !def.giver) throw new GameError('Nhiệm vụ này tự bắt đầu khi tới lúc.');
      const status = questStatus(profile, def.questId);
      if (status === 'done') throw new GameError('Nhiệm vụ này đã xong.');
      if (status !== 'available') throw new GameError(status === 'locked' ? 'Chưa nhận được nhiệm vụ này.' : 'Đang làm nhiệm vụ này rồi.');
      requireNpc(profile, def.giver);
      updates.push(startQuest(profile, def, now));
      return { updates };
    }
    case 'turn_in': {
      const def = questOf(body);
      if (questStatus(profile, def.questId) === 'done') throw new GameError('Nhiệm vụ này đã trả rồi.');
      if (!profile.quests?.[def.questId] || !def.turnIn) throw new GameError('Chưa nhận nhiệm vụ này.');
      requireNpc(profile, def.turnIn);
      const done = finishQuest(profile, def, now);
      if (!done) {
        const short = Object.entries(questDeliveries(def)).filter(([id, n]) => (profile.survival?.resources?.[id] ?? 0) < n);
        throw new GameError(short.length
          ? `Còn thiếu: ${short.map(([id, n]) => `${n} ${SURVIVAL_RESOURCES_BY_ID[id]?.nameVi ?? id}`).join(', ')}.`
          : 'Nhiệm vụ chưa xong.');
      }
      return { updates: [...updates, done] };
    }
    case 'talk': {
      const npcId = idOf(body, 'npcId');
      requireNpc(profile, npcId);
      return { updates, signals: [{ kind: 'talk', npcId }] };
    }
    case 'read': {
      const loreId = idOf(body, 'loreId');
      const lore = Object.hasOwn(EXPEDITION_LORE_BY_ID, loreId) ? EXPEDITION_LORE_BY_ID[loreId] : undefined;
      const area = areaSpecOf(profile);
      const here = area?.loreSpots;
      if (!lore || lore.mapId !== profile.currentMapId || lore.zoneId !== area?.zoneId || (here && !here.some((s) => s.loreId === loreId))) throw new GameError('Không có gì để đọc ở đây.');
      // bia khoá sau câu đố hoặc Quán Quân thì chưa đọc được
      if (here) requireLore(profile, loreId);
      return { updates, signals: [{ kind: 'lore', loreId }] };
    }
    case 'choose': {
      const npcId = idOf(body, 'npcId');
      const choiceId = idOf(body, 'choiceId');
      requireNpc(profile, npcId);
      const res = applyChoice(profile, npcId, choiceId, now);
      if (!res) throw new GameError('Lựa chọn này không mở, hoặc đã chọn rồi.');
      return { updates: [...updates, ...res.updates, ...ensureMainQuests(profile, now)], messageVi: res.wrong ? 'Chưa đúng. Thử lại xem.' : undefined };
    }
    case 'track': {
      const id = body.questId;
      if (id === '') {
        if (profile.flags) delete profile.flags[TRACK_FLAG];
        return { updates };
      }
      const def = questOf(body);
      const p = questProgress(profile, def.questId);
      if (!p || p.status === 'done') throw new GameError('Chỉ ghim được nhiệm vụ đang làm.');
      profile.flags ??= {};
      profile.flags[TRACK_FLAG] = def.questId;
      return { updates };
    }
    default:
      throw new GameError('Hành động nhiệm vụ không hợp lệ.');
  }
}
