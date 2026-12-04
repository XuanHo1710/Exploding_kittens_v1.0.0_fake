/**
 * Hành động sinh tồn phía máy chủ. Sửa thẳng `profile`; ném GameError khi không hợp lệ.
 * Gọi trong khoá theo người chơi của ExpeditionService nên không chạy chồng nhau.
 *
 * Nguyên tắc: kiểm hết rồi mới trừ và cộng (không có trạng thái dở dang); giờ lấy từ máy chủ; mọi số lượng là
 * số nguyên không âm có trần. Yêu cầu gửi lặp bị chặn bằng ba lớp: mã `reqId`, thời gian hồi, và cấp mong đợi.
 */

import {
  BATTLE_SUPPLIES,
  CAMP_BUILDINGS_BY_ID,
  EXPEDITION_GATEKEEPERS_BY_ID,
  EXPEDITION_REALMS_BY_ID,
  RESOURCE_KINDS,
  SURVIVAL_GOODS_BY_ID,
  SURVIVAL_MEALS_BY_ID,
  SURVIVAL_RESOURCES_BY_ID,
  SURVIVAL_RULES,
  SURVIVAL_SUPPLY_RECIPES_BY_ID,
  SURVIVAL_TOOLS_BY_ID,
  afterBattleGauges,
  campLevel,
  costTextVi,
  isNodeReady,
  mealBattles,
  missingFor,
  nodeReadyAt,
  nodeResourceId,
  pendingProduction,
  restedGauges,
  rollHarvest,
  settleSurvival,
  toolLevel,
  toolWorkshopNeed,
  worldClock,
  type CampBuildingId,
  type ExpeditionProfile,
  type QuestSignal,
  type SurvivalCost,
  type SurvivalState,
  type ToolId,
} from '../../../../shared/src';
import { GameError } from '../game';
import { requireNode, runHazardToll } from './expedition-zones';

export interface SurvivalOutcome {
  /** lời báo ngắn cho người chơi */
  messageVi?: string;
  /** thứ nhận được, để client bay chữ */
  gained?: Record<string, number>;
  /** tín hiệu chuyển cho hệ nhiệm vụ */
  signals?: QuestSignal[];
}

const own = <T>(table: Readonly<Record<string, T>>, id: unknown): T | undefined =>
  typeof id === 'string' && Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined;

function batchOf(raw: unknown): number {
  if (raw === undefined) return 1;
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1 || raw > SURVIVAL_RULES.maxBatch) {
    throw new GameError(`Số lượng phải từ 1 đến ${SURVIVAL_RULES.maxBatch}.`);
  }
  return raw;
}

function pay(s: SurvivalState, cost: SurvivalCost, times = 1): void {
  const lack = missingFor(s, cost, times);
  if (Object.keys(lack).length) throw new GameError(`Còn thiếu: ${costTextVi(lack)}.`);
  for (const [id, n] of Object.entries(cost.resources)) {
    const left = (s.resources[id] ?? 0) - n * times;
    if (left > 0) s.resources[id] = left;
    else delete s.resources[id];
  }
}

/** Cộng nguyên liệu, trả về phần thật sự nhận (đã cắt theo trần). */
function gain(s: SurvivalState, list: Record<string, number>): Record<string, number> {
  const got: Record<string, number> = {};
  for (const [id, n] of Object.entries(list)) {
    if (!SURVIVAL_RESOURCES_BY_ID[id]) continue;
    const before = s.resources[id] ?? 0;
    const after = Math.min(SURVIVAL_RULES.resourceCap, before + Math.max(0, Math.floor(n)));
    if (after > before) {
      s.resources[id] = after;
      got[id] = after - before;
    }
  }
  return got;
}

const bump = (v: number, add: number): number => Math.round(Math.max(0, Math.min(100, v + add)) * 1000) / 1000;

function waitVi(ms: number): string {
  const sec = Math.max(1, Math.ceil(ms / 1000));
  return sec >= 60 ? `${Math.ceil(sec / 60)} phút` : `${sec} giây`;
}

// ---------------------------------------------------------------- từng hành động

function harvest(profile: ExpeditionProfile, s: SurvivalState, body: Record<string, unknown>, now: number, rand: () => number): SurvivalOutcome {
  const realm = own(EXPEDITION_REALMS_BY_ID, body.mapId);
  if (!realm) throw new GameError('Bản đồ không tồn tại.');
  if (realm.mapId !== profile.currentMapId) throw new GameError('Chỉ khai thác được ở vùng đang đứng.');
  const node = requireNode(profile, typeof body.nodeId === 'string' ? body.nodeId : '');
  const kind = own(RESOURCE_KINDS, node.kind);
  if (!kind) throw new GameError('Không có gì để khai thác ở đây.');
  if (!isNodeReady(profile, node, now)) throw new GameError(`${kind.nodeVi} chưa hồi. Chờ thêm ${waitVi(nodeReadyAt(profile, node) - now)}.`);
  const main = nodeResourceId(kind.kind, realm.mapId);
  if ((s.resources[main] ?? 0) >= SURVIVAL_RULES.resourceCap) {
    throw new GameError(`Túi đã đầy ${SURVIVAL_RESOURCES_BY_ID[main].nameVi} (${SURVIVAL_RULES.resourceCap}).`);
  }
  const roll = rollHarvest(s, kind, realm.mapId, worldClock(now).phase, rand);
  const gained = gain(s, roll.gained);
  s.stamina = bump(s.stamina, -roll.cost);
  s.harvested[node.nodeId] = now;
  const rare = kind.rareId && gained[kind.rareId] ? ` Gặp ${SURVIVAL_RESOURCES_BY_ID[kind.rareId].nameVi}!` : '';
  return {
    messageVi: roll.tired ? `Cả đoàn mệt, chỉ lấy được ${costTextVi(gained)}. Nghỉ ở lửa trại để lại sức.` : `Nhận ${costTextVi(gained)}.${rare}`,
    gained,
    signals: Object.entries(gained).map(([resourceId, amount]) => ({ kind: 'harvest' as const, resourceId, amount })),
  };
}

function cook(s: SurvivalState, body: Record<string, unknown>): SurvivalOutcome {
  const meal = own(SURVIVAL_MEALS_BY_ID, body.recipeId);
  if (!meal) throw new GameError('Không có món này.');
  const times = batchOf(body.count);
  if (campLevel(s, 'kitchen') < meal.kitchen) throw new GameError(`Cần Bếp cấp ${meal.kitchen}.`);
  if ((s.goods[meal.mealId] ?? 0) + times > SURVIVAL_RULES.dishCap) throw new GameError(`Chỉ mang được ${SURVIVAL_RULES.dishCap} phần ${meal.nameVi}.`);
  pay(s, meal, times);
  s.goods[meal.mealId] = (s.goods[meal.mealId] ?? 0) + times;
  return {
    messageVi: `Nấu xong ${meal.nameVi} ×${times}.`,
    gained: { [meal.mealId]: times },
    signals: Array.from({ length: times }, () => ({ kind: 'craft' as const, recipeId: meal.mealId })),
  };
}

function takeGood(s: SurvivalState, id: string): void {
  const left = (s.goods[id] ?? 0) - 1;
  if (left < 0) throw new GameError('Không còn phần nào.');
  if (left > 0) s.goods[id] = left;
  else delete s.goods[id];
}

function eat(s: SurvivalState, body: Record<string, unknown>): SurvivalOutcome {
  const meal = own(SURVIVAL_MEALS_BY_ID, body.itemId);
  if (meal) {
    takeGood(s, meal.mealId);
    s.satiety = bump(s.satiety, meal.satiety);
    s.warmth = bump(s.warmth, meal.warmth);
    s.stamina = bump(s.stamina, meal.stamina);
    const battlesLeft = mealBattles(s, meal);
    s.meal = { mealId: meal.mealId, battlesLeft };
    return { messageVi: `Cả đoàn ăn ${meal.nameVi}. Hiệu lực ${battlesLeft} trận.` };
  }
  const good = own(SURVIVAL_GOODS_BY_ID, body.itemId);
  if (!good) throw new GameError('Không dùng được thứ này.');
  const full = (good.satiety ? s.satiety >= 100 : true) && (good.warmth ? s.warmth >= 100 : true) && (good.stamina ? s.stamina >= 100 : true);
  if (full) throw new GameError('Đang đầy rồi, để dành lúc khác.');
  takeGood(s, good.goodId);
  s.satiety = bump(s.satiety, good.satiety ?? 0);
  s.warmth = bump(s.warmth, good.warmth ?? 0);
  s.stamina = bump(s.stamina, good.stamina ?? 0);
  return { messageVi: `Đã dùng ${good.nameVi}.` };
}

function craft(profile: ExpeditionProfile, s: SurvivalState, body: Record<string, unknown>): SurvivalOutcome {
  const tool = own(SURVIVAL_TOOLS_BY_ID, body.recipeId);
  if (tool) {
    const cur = toolLevel(s, tool.toolId as ToolId);
    if (body.expectedLevel !== cur) throw new GameError('Dụng cụ vừa thay đổi. Hãy xem lại rồi bấm tiếp.');
    if (cur >= SURVIVAL_RULES.toolMax) throw new GameError(`${tool.nameVi} đã ở cấp cao nhất.`);
    const need = toolWorkshopNeed(cur + 1);
    if (campLevel(s, 'workshop') < need) throw new GameError(`Cần Xưởng cấp ${need}.`);
    pay(s, tool.costs[cur]);
    s.goods[tool.toolId] = cur + 1;
    return { messageVi: `${tool.nameVi} lên cấp ${cur + 1}.`, gained: { [tool.toolId]: 1 }, signals: [{ kind: 'craft', recipeId: tool.toolId }] };
  }
  const times = batchOf(body.count);
  const good = own(SURVIVAL_GOODS_BY_ID, body.recipeId);
  if (good) {
    if (good.fromRack) throw new GameError(`${good.nameVi} lấy từ Giá sấy.`);
    if ((s.goods[good.goodId] ?? 0) + times > SURVIVAL_RULES.goodCap) throw new GameError(`Chỉ mang được ${SURVIVAL_RULES.goodCap} ${good.nameVi}.`);
    pay(s, good, times);
    s.goods[good.goodId] = (s.goods[good.goodId] ?? 0) + times;
    return {
      messageVi: `Làm xong ${good.nameVi} ×${times}.`,
      gained: { [good.goodId]: times },
      signals: Array.from({ length: times }, () => ({ kind: 'craft' as const, recipeId: good.goodId })),
    };
  }
  const supply = own(SURVIVAL_SUPPLY_RECIPES_BY_ID, body.recipeId);
  if (!supply) throw new GameError('Không có công thức này.');
  if (campLevel(s, 'workshop') < supply.workshop) throw new GameError(`Cần Xưởng cấp ${supply.workshop}.`);
  const made = times + (campLevel(s, 'workshop') >= 3 ? 1 : 0);
  const have = Math.max(0, Math.floor(Number(profile.supplies?.[supply.supply] ?? 0)) || 0);
  const nameVi = BATTLE_SUPPLIES[supply.supply].nameVi;
  if (have + times > SURVIVAL_RULES.supplyCap) throw new GameError(`Chỉ mang được ${SURVIVAL_RULES.supplyCap} ${nameVi}.`);
  pay(s, supply, times);
  const after = Math.min(SURVIVAL_RULES.supplyCap, have + made);
  profile.supplies = { ...profile.supplies, [supply.supply]: after };
  return {
    messageVi: `Làm xong ${nameVi} ×${after - have}.`,
    gained: { [supply.supply]: after - have },
    signals: Array.from({ length: times }, () => ({ kind: 'craft' as const, recipeId: supply.recipeId })),
  };
}

function build(s: SurvivalState, body: Record<string, unknown>, now: number): SurvivalOutcome {
  const def = own(CAMP_BUILDINGS_BY_ID, body.buildingId);
  if (!def) throw new GameError('Không có công trình này.');
  const cur = campLevel(s, def.buildingId);
  if (body.expectedLevel !== cur) throw new GameError('Công trình vừa thay đổi. Hãy xem lại rồi bấm tiếp.');
  if (cur >= SURVIVAL_RULES.campMax) throw new GameError(`${def.nameVi} đã ở cấp cao nhất.`);
  pay(s, def.costs[cur]);
  s.camp[def.buildingId] = cur + 1;
  if (def.production && cur === 0) s.produced = { ...s.produced, [def.buildingId]: now };
  return { messageVi: `${def.nameVi} lên cấp ${cur + 1}.`, gained: {}, signals: [{ kind: 'craft', recipeId: def.buildingId }] };
}

function collect(s: SurvivalState, body: Record<string, unknown>, now: number): SurvivalOutcome {
  const def = own(CAMP_BUILDINGS_BY_ID, body.buildingId);
  if (!def?.production) throw new GameError('Công trình này không có gì để thu.');
  const id: CampBuildingId = def.buildingId;
  if (campLevel(s, id) <= 0) throw new GameError(`Chưa dựng ${def.nameVi}.`);
  const ready = pendingProduction(s, id, now);
  if (ready <= 0) throw new GameError(`${def.nameVi} chưa có gì. Quay lại sau nhé.`);
  let gained: Record<string, number> = {};
  if (id === 'rack') {
    const have = s.goods.dried_ration ?? 0;
    const n = Math.min(ready, SURVIVAL_RULES.goodCap - have);
    if (n <= 0) throw new GameError('Túi đã đầy Lương khô.');
    s.goods.dried_ration = have + n;
    gained = { dried_ration: n };
  } else {
    gained = gain(s, { herb: ready, ...(campLevel(s, id) >= 3 ? { moonleaf: Math.floor(ready / 6) } : {}) });
    if (!Object.keys(gained).length) throw new GameError('Túi đã đầy Lá thuốc.');
  }
  const step = def.production.minutes * 60_000;
  const full = ready >= def.production.capPerLevel * campLevel(s, id);
  s.produced = { ...s.produced, [id]: full ? now : (s.produced?.[id] ?? now) + ready * step };
  return {
    messageVi: `Thu ${Object.entries(gained).map(([k, n]) => `${SURVIVAL_RESOURCES_BY_ID[k]?.nameVi ?? SURVIVAL_GOODS_BY_ID[k]?.nameVi ?? k} ×${n}`).join(', ')}.`,
    gained,
    signals: Object.entries(gained).filter(([k]) => SURVIVAL_RESOURCES_BY_ID[k]).map(([resourceId, amount]) => ({ kind: 'harvest' as const, resourceId, amount })),
  };
}

// ---------------------------------------------------------------- cửa vào

export function runSurvivalAction(profile: ExpeditionProfile, body: Record<string, unknown>, now: number, rand: () => number): SurvivalOutcome {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const s = settleSurvival(profile, now);
  const reqId = input.reqId;
  if (reqId !== undefined && (typeof reqId !== 'string' || !reqId || reqId.length > 80)) throw new GameError('Mã thao tác không hợp lệ.');
  if (typeof reqId === 'string' && s.ops?.includes(reqId)) return { messageVi: 'Đã ghi nhận trước đó.', gained: {}, signals: [] };

  let out: SurvivalOutcome;
  switch (input.action) {
    case 'sync': return { gained: {}, signals: [] };
    case 'harvest': out = harvest(profile, s, input, now, rand); break;
    case 'cook': out = cook(s, input); break;
    case 'eat': out = eat(s, input); break;
    case 'craft': out = craft(profile, s, input); break;
    case 'build': out = build(s, input, now); break;
    case 'collect': out = collect(s, input, now); break;
    // bẫy trên bản đồ: máy chủ tự tính giá, không kéo Sức dưới 10
    case 'hazard': out = runHazardToll(profile, input, now); break;
    default: throw new GameError('Hành động sinh tồn không hợp lệ.');
  }
  if (typeof reqId === 'string') s.ops = [...(s.ops ?? []), reqId].slice(-12);
  return out;
}

/** Gọi sau khi nghỉ ở lửa trại: ấm lại hẳn, hồi Sức, có bát cháo chung nên không bao giờ kẹt vì đói. */
export function onSurvivalRest(profile: ExpeditionProfile, now: number): void {
  const s = settleSurvival(profile, now);
  Object.assign(s, restedGauges(s));
}

/** Gọi sau mỗi trận: trừ một trận của món ăn, tốn chút Sức; thắng thì giữ lại một Tàn lửa. */
export function onSurvivalBattleEnd(profile: ExpeditionProfile, now: number, won: boolean): void {
  const s = settleSurvival(profile, now);
  // thắng thì tốn chút No và Sức; thua thì tỉnh dậy với No, Ấm, Sức không dưới mức sàn (luật chung ở shared)
  Object.assign(s, afterBattleGauges(s, won));
  if (s.meal) {
    s.meal.battlesLeft -= 1;
    if (s.meal.battlesLeft <= 0) delete s.meal;
  }
  if (won) gain(s, { ember: 1 });
}

