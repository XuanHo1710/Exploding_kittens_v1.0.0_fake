/**
 * Luật nhiệm vụ. Server gọi `questSignal` mỗi khi có việc xảy ra trong game; hàm cập nhật tiến độ ngay trên hồ sơ.
 * Dữ liệu ở `quest-data.ts`. Mọi hàm ở đây thuần: không đọc đồng hồ, không random, chịu được hồ sơ cũ thiếu trường.
 */

import { EXPEDITION_LORE_BY_ID, loreFlag } from './lore';
import { EXPEDITION_QUESTS, EXPEDITION_QUESTS_BY_ID, type QuestDef, type QuestObjective, type QuestReward } from './quest-data';
import { EXPEDITION_REALMS, EXPEDITION_REALMS_BY_ID } from './realms';
import { areaSpecOf, EXPEDITION_REALM_PORTALS, EXPEDITION_ZONES, EXPEDITION_ZONES_BY_ID } from './zones';
import type { ZonePortalSpec } from './zone-types';
import { EXPEDITION_GATEKEEPERS_BY_ID } from './gatekeepers';
import { litFlag } from './story';
import { meetsCond } from './story-cond';
import { distributeBattleExp, questExpOf } from './progression';
import { SURVIVAL_RESOURCES_BY_ID, SURVIVAL_RULES, freshSurvival, worldClock } from './survival';
import type { EncounterKind, ExpeditionProfile, QuestProgress, RealmMapId } from './types';
import { MATERIALS, type MaterialId } from './weapons';
import { monsterSpeciesOf } from './monster-traits';

export * from './lore';
export * from './quest-data';

export type QuestSignal =
  | { kind: 'defeat'; encounterKind: EncounterKind; targetId: string; mapId: RealmMapId; unitIds: readonly string[] }
  | { kind: 'chest'; chestId: string }
  | { kind: 'harvest'; resourceId: string; amount: number }
  | { kind: 'craft'; recipeId: string }
  | { kind: 'talk'; npcId: string }
  | { kind: 'lore'; loreId: string }
  | { kind: 'enter'; mapId: RealmMapId }
  | { kind: 'rest'; anchorId: string }
  /** vào khu con; giải xong một câu đố lần đầu; hạ một Quán Quân */
  | { kind: 'zone'; zoneId: string; mapId: RealmMapId }
  | { kind: 'puzzle'; puzzleId: string; zoneId: string }
  | { kind: 'champion'; championId: string; zoneId: string };

export interface QuestUpdate {
  questId: string;
  textVi: string;
  status: 'active' | 'ready' | 'done';
}

export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'done';

const RESOURCE_CAP = SURVIVAL_RULES.resourceCap;
const key = (stage: number, i: number): string => `${stage}:${i}`;
/** Mã đơn vị trong trận có thể kèm bậc vùng (`rabbit_t1`); nhiệm vụ săn chỉ quan tâm loài. */
const speciesOf = (unitId: string): string => unitId.replace(/_t\d+$/, '');
/** Hạ biến thể (`golden_hare`) cũng tính cho nhiệm vụ săn loài gốc (`rabbit`). */
const huntMatches = (wanted: readonly string[], unitId: string): boolean => {
  const id = speciesOf(unitId);
  return wanted.includes(id) || wanted.includes(monsterSpeciesOf(id));
};

// ---------------------------------------------------------------- tiến độ

function cleanProgress(raw: QuestProgress | undefined): QuestProgress | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const status = raw.status === 'ready' || raw.status === 'done' ? raw.status : 'active';
  const stage = Number.isInteger(raw.stage) && raw.stage >= 0 ? raw.stage : 0;
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw.counts ?? {})) if (Number.isFinite(v)) counts[k] = Number(v);
  return { ...raw, status, stage, counts, startedAt: Number.isFinite(raw.startedAt) ? raw.startedAt : 0 };
}

function resourceHeld(profile: ExpeditionProfile, resourceId: string): number {
  const n = Math.floor(Number(profile.survival?.resources?.[resourceId] ?? 0));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** Đã đạt bao nhiêu trên bao nhiêu của một mục tiêu. */
function objectiveCount(profile: ExpeditionProfile, p: QuestProgress, stage: number, i: number, o: QuestObjective): { have: number; need: number } {
  const c = p.counts[key(stage, i)] ?? 0;
  switch (o.kind) {
    case 'boss':
      return { have: profile.clearedBosses.includes(o.bossId) ? 1 : 0, need: 1 };
    case 'gatekeeper':
      return { have: profile.clearedGatekeepers.includes(o.gkId) ? 1 : 0, need: 1 };
    case 'champion':
      return { have: (profile.clearedChampions ?? []).includes(o.championId) ? 1 : 0, need: 1 };
    case 'zone':
      return { have: (profile.visitedZones ?? []).includes(o.zoneId) ? 1 : 0, need: 1 };
    case 'puzzle':
      return { have: Math.min(o.count, new Set((profile.solvedPuzzles ?? []).filter((id) => id.startsWith(`${o.zoneId}_puzzle_`))).size), need: o.count };
    case 'chest':
      return { have: Math.min(o.count, new Set((profile.openedChests ?? []).filter((id) => id.startsWith(`${o.zoneId}_chest_`))).size), need: o.count };
    case 'light':
      return { have: profile.flags?.[litFlag(o.mapId)] === true ? 1 : 0, need: 1 };
    case 'lore':
      return {
        have: o.ordered ? Math.min(c, o.loreIds.length) : o.loreIds.filter((id) => profile.flags?.[loreFlag(id)] === true).length,
        need: o.loreIds.length,
      };
    case 'deliver':
      return { have: Math.min(o.count, resourceHeld(profile, o.resourceId)), need: o.count };
    case 'hunt':
    case 'harvest':
    case 'craft':
      return { have: Math.min(o.count, c), need: o.count };
    default:
      return { have: Math.min(1, c), need: 1 };
  }
}

/** Đẩy tiến độ qua mọi chặng đã xong. Chỉ sửa `p`. */
function advance(profile: ExpeditionProfile, def: QuestDef, p: QuestProgress): void {
  if (p.status === 'done') return;
  p.status = 'active';
  while (p.stage < def.stages.length) {
    const stage = def.stages[p.stage];
    const skip = stage.skipIf && meetsCond(profile, stage.skipIf);
    const at = p.stage;
    if (!skip && !stage.objectives.every((o, i) => { const n = objectiveCount(profile, p, at, i, o); return n.have >= n.need; })) return;
    p.stage += 1;
  }
  // chặng có đồ phải mang: hết đồ thì quay lại chặng đó
  const short = def.stages.findIndex((s, si) => s.objectives.some((o, i) => o.kind === 'deliver' && objectiveCount(profile, p, si, i, o).have < o.count));
  if (short >= 0) { p.stage = short; return; }
  p.status = def.turnIn ? 'ready' : 'done';
}

/** Chính tuyến tự bắt đầu khi vùng đã mở; nhiệm vụ phụ phải nhận ở người giao. */
function canStart(profile: ExpeditionProfile, def: QuestDef): boolean {
  if (def.kind === 'main' && !profile.unlockedMaps.includes(def.mapId)) return false;
  return meetsCond(profile, def.when);
}

/** Bản sao tiến độ đã đẩy tới hiện tại; chính tuyến chưa ghi vào hồ sơ cũng có tiến độ ảo. Không sửa hồ sơ. */
export function questProgress(profile: ExpeditionProfile, questId: string): QuestProgress | undefined {
  const def = EXPEDITION_QUESTS_BY_ID[questId];
  if (!def) return undefined;
  let p = cleanProgress(profile.quests?.[questId]);
  if (!p && def.kind === 'main' && canStart(profile, def)) p = { status: 'active', stage: 0, counts: {}, startedAt: 0 };
  if (p) advance(profile, def, p);
  return p;
}

export function questStatus(profile: ExpeditionProfile, questId: string): QuestStatus {
  const def = EXPEDITION_QUESTS_BY_ID[questId];
  if (!def) return 'locked';
  const p = questProgress(profile, questId);
  if (p) return p.status;
  return canStart(profile, def) ? 'available' : 'locked';
}

export interface QuestObjectiveView {
  objective: QuestObjective;
  textVi: string;
  have: number;
  need: number;
  done: boolean;
  /** lửa mang theo đã tắt */
  out?: boolean;
  /** còn được nghỉ mấy lần (nhiệm vụ mang lửa) */
  restsLeft?: number;
  /** lửa tắt lúc nào (giờ máy chủ, ms) nếu nhiệm vụ có hạn giờ */
  deadline?: number;
}

export interface QuestView {
  def: QuestDef;
  status: QuestStatus;
  stageIndex: number;
  stageTextVi: string;
  objectives: QuestObjectiveView[];
}

export function questView(profile: ExpeditionProfile, questId: string): QuestView | undefined {
  const def = EXPEDITION_QUESTS_BY_ID[questId];
  if (!def) return undefined;
  const p = questProgress(profile, questId);
  const status = questStatus(profile, questId);
  if (!p) return { def, status, stageIndex: 0, stageTextVi: def.summaryVi, objectives: [] };
  const stage = def.stages[p.stage];
  if (status === 'done' || status === 'ready' || !stage) return { def, status, stageIndex: p.stage, stageTextVi: status === 'done' ? def.doneVi : 'Về báo tin.', objectives: [] };
  return {
    def, status, stageIndex: p.stage, stageTextVi: stage.textVi,
    objectives: stage.objectives.map((o, i) => {
      const n = objectiveCount(profile, p, p.stage, i, o);
      const k = key(p.stage, i);
      return {
        objective: o, textVi: o.textVi, ...n, done: n.have >= n.need,
        ...(o.kind === 'carry' ? { out: Boolean(p.counts[`${k}:out`]), restsLeft: Math.max(0, o.maxRests - (p.counts[`${k}:rests`] ?? 0)), ...(o.maxMinutes && n.have < n.need ? { deadline: carryStart(p, k) + o.maxMinutes * 60_000 } : {}) } : {}),
      };
    }),
  };
}

/** Mốc bắt đầu mang lửa: lúc nhen lại gần nhất, hoặc lúc nhận việc. */
const carryStart = (p: QuestProgress, k: string): number => p.counts[`${k}:t0`] ?? p.startedAt;

// ---------------------------------------------------------------- thưởng

export function questRewardTextVi(r: QuestReward): string {
  const parts: string[] = [];
  if (r.seal) parts.push(`${r.seal} Ấn Tinh Tú`);
  if (r.crystal) parts.push(`${r.crystal} Tinh Thể EXP`);
  for (const [id, n] of Object.entries(r.materials ?? {})) parts.push(`${n} ${MATERIALS[id as MaterialId]?.nameVi ?? id}`);
  for (const [id, n] of Object.entries(r.resources ?? {})) parts.push(`${n} ${SURVIVAL_RESOURCES_BY_ID[id]?.nameVi ?? id}`);
  const supplyVi = { tonic: 'Potion', spark: 'AP Crystal', revive: 'Revive Seal' } as const;
  for (const [id, n] of Object.entries(r.supplies ?? {})) parts.push(`${n} ${supplyVi[id as keyof typeof supplyVi]}`);
  return parts.join(' · ');
}

function grantReward(profile: ExpeditionProfile, r: QuestReward, now: number): void {
  profile.astralSeal += r.seal ?? 0;
  profile.expCrystal += r.crystal ?? 0;
  if (r.materials) {
    profile.materials ??= {};
    for (const [id, n] of Object.entries(r.materials)) profile.materials[id] = (profile.materials[id] ?? 0) + n;
  }
  if (r.supplies) {
    profile.supplies ??= {};
    for (const [id, n] of Object.entries(r.supplies) as ['tonic' | 'spark' | 'revive', number][]) profile.supplies[id] = Math.min(30, (profile.supplies[id] ?? 0) + n);
  }
  if (r.resources) {
    profile.survival ??= freshSurvival(now);
    profile.survival.resources ??= {};
    for (const [id, n] of Object.entries(r.resources)) profile.survival.resources[id] = Math.min(RESOURCE_CAP, resourceHeld(profile, id) + n);
  }
}

// ---------------------------------------------------------------- cập nhật

function stageText(profile: ExpeditionProfile, def: QuestDef): string {
  const v = questView(profile, def.questId);
  const open = v?.objectives.find((o) => !o.done);
  return open ? `${open.textVi}${open.need > 1 ? ` (${open.have}/${open.need})` : ''}` : v?.stageTextVi ?? '';
}

function finish(profile: ExpeditionProfile, def: QuestDef, p: QuestProgress, now: number): QuestUpdate {
  p.status = 'done';
  p.doneAt = now;
  grantReward(profile, def.reward, now);
  return { questId: def.questId, status: 'done', textVi: `Xong nhiệm vụ "${def.titleVi}". Nhận ${questRewardTextVi(def.reward)}.` };
}

const REALM_ORDER: Readonly<Record<string, number>> = Object.fromEntries(EXPEDITION_REALMS.map((r) => [r.mapId, r.order]));
const expFlag = (id: string): string => `exp:${id}`;

/** EXP trao đúng một lần cho một việc; gọi lại không cộng thêm. */
function grantQuestExp(profile: ExpeditionProfile, id: string, exp: number): number {
  profile.flags ??= {};
  if (exp <= 0 || profile.flags[expFlag(id)]) return 0;
  profile.flags[expFlag(id)] = true;
  distributeBattleExp(profile, exp);
  return exp;
}

/** Chặng chính tuyến vừa xong (đã làm thật, không tính chặng bỏ qua) và trước chặng hạ Trùm thì được trao EXP. */
function stageExp(profile: ExpeditionProfile, def: QuestDef, from: number, to: number): number {
  const bossAt = def.stages.findIndex((s) => s.objectives.some((o) => o.kind === 'boss'));
  let total = 0;
  for (let i = from; i < Math.min(to, bossAt < 0 ? def.stages.length : bossAt); i++) {
    const s = def.stages[i];
    if (s.skipIf && meetsCond(profile, s.skipIf)) continue;
    total += grantQuestExp(profile, `${def.questId}:${i}`, questExpOf('stage', REALM_ORDER[def.mapId] ?? 1));
  }
  return total;
}

/** Đẩy một nhiệm vụ đã ghi trong hồ sơ; trả về thông báo khi có thay đổi đáng nói. */
function refresh(profile: ExpeditionProfile, def: QuestDef, p: QuestProgress, now: number, before: string): QuestUpdate | null {
  if (p.status === 'done') return null;
  advance(profile, def, p);
  if ((p.status as QuestStatus) === 'done') return finish(profile, def, p, now);
  const after = `${p.status}|${p.stage}|${JSON.stringify(p.counts)}`;
  if (after === before) return null;
  if ((p.status as QuestStatus) === 'ready') return { questId: def.questId, status: 'ready', textVi: `"${def.titleVi}": về báo tin.` };
  return { questId: def.questId, status: 'active', textVi: `"${def.titleVi}": ${stageText(profile, def)}` };
}

const snapshot = (p: QuestProgress): string => `${p.status}|${p.stage}|${JSON.stringify(p.counts)}`;

/** Ghi chính tuyến đã mở vào hồ sơ. Hồ sơ cũ đã hạ Trùm từ trước được coi như đã thắp đài vùng đó. */
export function ensureMainQuests(profile: ExpeditionProfile, now: number): QuestUpdate[] {
  if (!profile.quests) {
    profile.quests = {};
    profile.flags ??= {};
    for (const r of EXPEDITION_REALMS) if (profile.clearedBosses.includes(r.bossAltar.bossId)) profile.flags[litFlag(r.mapId)] = true;
  }
  const out: QuestUpdate[] = [];
  for (const def of EXPEDITION_QUESTS) {
    if (def.kind !== 'main' || profile.quests[def.questId] || !canStart(profile, def)) continue;
    const p: QuestProgress = { status: 'active', stage: 0, counts: {}, startedAt: now };
    profile.quests[def.questId] = p;
    const done = refresh(profile, def, p, now, '');
    out.push(done?.status === 'done' ? done : { questId: def.questId, status: 'active', textVi: `Nhiệm vụ mới: "${def.titleVi}".` });
  }
  return out;
}

/** Trạm nghỉ này có thuộc nơi nhiệm vụ đòi không. */
function anchorFits(o: Extract<QuestObjective, { kind: 'rest' }>, anchorId: string): boolean {
  const anchors = o.zoneId ? EXPEDITION_ZONES_BY_ID[o.zoneId]?.spec.restAnchors : EXPEDITION_REALMS_BY_ID[o.mapId].restAnchors;
  return Boolean(anchors?.some((a) => a.anchorId === anchorId));
}

function applyToObjective(p: QuestProgress, stage: number, i: number, o: QuestObjective, def: QuestDef, s: QuestSignal, now: number): void {
  const k = key(stage, i);
  const add = (n: number, max: number) => { p.counts[k] = Math.min(max, (p.counts[k] ?? 0) + n); };
  switch (o.kind) {
    case 'talk':
      if (s.kind === 'talk' && s.npcId === o.npcId) p.counts[k] = 1;
      break;
    case 'hunt':
      if (s.kind === 'defeat') add(s.unitIds.filter((id) => huntMatches(o.unitIds, id)).length, o.count);
      break;
    case 'harvest':
      if (s.kind === 'harvest' && s.resourceId === o.resourceId) add(Math.max(0, Math.floor(s.amount) || 0), o.count);
      break;
    case 'craft':
      if (s.kind === 'craft' && o.recipeIds.includes(s.recipeId)) add(1, o.count);
      break;
    case 'rest':
      if (s.kind === 'rest' && anchorFits(o, s.anchorId) && (!o.phase || o.phase.includes(worldClock(now).phase))) p.counts[k] = 1;
      break;
    case 'lore':
      if (s.kind === 'lore' && o.ordered && o.loreIds.includes(s.loreId)) {
        const at = p.counts[k] ?? 0;
        if (o.loreIds[at] === s.loreId) p.counts[k] = at + 1;
        else if (o.loreIds[at - 1] !== s.loreId) p.counts[k] = s.loreId === o.loreIds[0] ? 1 : 0;
      }
      break;
    case 'carry':
      if (s.kind === 'rest' && !p.counts[k]) {
        const rests = (p.counts[`${k}:rests`] ?? 0) + 1;
        p.counts[`${k}:rests`] = rests;
        if (rests > o.maxRests) p.counts[`${k}:out`] = 1;
      } else if (s.kind === 'talk' && s.npcId === def.giver && p.counts[`${k}:out`]) {
        p.counts[`${k}:out`] = 0;
        p.counts[`${k}:rests`] = 0;
        p.counts[`${k}:t0`] = now;
      } else if (s.kind === 'talk' && s.npcId === o.npcId && !p.counts[`${k}:out`]) {
        if (o.maxMinutes && now - carryStart(p, k) > o.maxMinutes * 60_000) p.counts[`${k}:out`] = 1;
        else p.counts[k] = 1;
      }
      break;
    default:
      break;
  }
}

/** Báo một việc vừa xảy ra. Sửa thẳng hồ sơ, trả về các thay đổi để báo người chơi. */
export function questSignal(profile: ExpeditionProfile, signal: QuestSignal, now: number): QuestUpdate[] {
  const out = ensureMainQuests(profile, now);
  profile.flags ??= {};
  if (signal.kind === 'lore' && EXPEDITION_LORE_BY_ID[signal.loreId]) profile.flags[loreFlag(signal.loreId)] = true;
  if (signal.kind === 'rest') {
    const realm = EXPEDITION_REALMS.find((r) => r.restAnchors.some((a) => a.anchorId === signal.anchorId));
    if (realm && profile.clearedBosses.includes(realm.bossAltar.bossId)) profile.flags[litFlag(realm.mapId)] = true;
  }
  for (const [questId, raw] of Object.entries(profile.quests ?? {})) {
    const def = EXPEDITION_QUESTS_BY_ID[questId];
    const p = cleanProgress(raw);
    if (!def || !p || p.status === 'done') continue;
    const before = snapshot(p);
    const at = p.stage;
    def.stages[at]?.objectives.forEach((o, i) => applyToObjective(p, at, i, o, def, signal, now));
    profile.quests![questId] = p;
    const update = refresh(profile, def, p, now, before);
    const gained = def.kind === 'main' ? stageExp(profile, def, at, p.stage) : 0;
    if (update) out.push(gained ? { ...update, textVi: `${update.textVi} +${gained} EXP.` } : update);
  }
  if (signal.kind === 'champion' || signal.kind === 'puzzle') {
    const zone = EXPEDITION_ZONES_BY_ID[signal.zoneId];
    const id = signal.kind === 'champion' ? signal.championId : signal.puzzleId;
    const gained = zone ? grantQuestExp(profile, id, questExpOf(signal.kind, REALM_ORDER[zone.mapId] ?? 1)) : 0;
    // báo cho người chơi biết cả đội vừa nhận EXP (chỉ để hiện chữ, không phải nhiệm vụ thật)
    if (gained) out.push({ questId: `exp:${id}`, status: 'done', textVi: `Cả đội nhận ${gained} EXP.` });
  }
  return [...out, ...ensureMainQuests(profile, now)];
}

// ---------------------------------------------------------------- nhận, trả, chọn (máy chủ kiểm thêm chỗ đứng của NPC)

export function startQuest(profile: ExpeditionProfile, def: QuestDef, now: number): QuestUpdate {
  profile.quests ??= {};
  const p: QuestProgress = { status: 'active', stage: 0, counts: {}, startedAt: now };
  profile.quests[def.questId] = p;
  const update = refresh(profile, def, p, now, '');
  return update ?? { questId: def.questId, status: 'active', textVi: `Nhận nhiệm vụ "${def.titleVi}".` };
}

/** Tổng đồ phải mang khi trả. */
export function questDeliveries(def: QuestDef): Record<string, number> {
  const need: Record<string, number> = {};
  for (const s of def.stages) for (const o of s.objectives) if (o.kind === 'deliver') need[o.resourceId] = (need[o.resourceId] ?? 0) + o.count;
  return need;
}

/** Trả nhiệm vụ. Trả về null nếu chưa đủ điều kiện (không sửa gì). */
export function finishQuest(profile: ExpeditionProfile, def: QuestDef, now: number): QuestUpdate | null {
  const p = questProgress(profile, def.questId);
  if (!p || !profile.quests?.[def.questId] || p.status !== 'ready') return null;
  const need = questDeliveries(def);
  if (Object.entries(need).some(([id, n]) => resourceHeld(profile, id) < n)) return null;
  for (const [id, n] of Object.entries(need)) profile.survival!.resources[id] = resourceHeld(profile, id) - n;
  profile.quests[def.questId] = p;
  return finish(profile, def, p, now);
}

/** Mục tiêu "chọn" đang mở ở NPC này (nếu có), kèm chỉ số để ghi tiến độ. */
export function openChoices(profile: ExpeditionProfile, npcId: string): { def: QuestDef; objective: Extract<QuestObjective, { kind: 'choose' }>; stage: number; index: number }[] {
  const out: ReturnType<typeof openChoices> = [];
  for (const def of EXPEDITION_QUESTS) {
    const p = questProgress(profile, def.questId);
    if (!p || p.status !== 'active') continue;
    def.stages[p.stage]?.objectives.forEach((o, i) => {
      if (o.kind === 'choose' && o.npcId === npcId && !p.counts[key(p.stage, i)]) out.push({ def, objective: o, stage: p.stage, index: i });
    });
  }
  return out;
}

/** Chốt một lựa chọn. Câu đố chọn sai thì không đổi gì. Trả về null khi lựa chọn không mở. */
export function applyChoice(profile: ExpeditionProfile, npcId: string, choiceId: string, now: number): { updates: QuestUpdate[]; wrong: boolean } | null {
  for (const { def, objective, stage, index } of openChoices(profile, npcId)) {
    const choice = objective.choices.find((c) => c.id === choiceId);
    if (!choice) continue;
    if (choice.wrong) return { updates: [], wrong: true };
    profile.quests ??= {};
    const p = questProgress(profile, def.questId)!;
    const before = snapshot(p);
    p.counts[key(stage, index)] = 1;
    profile.quests[def.questId] = p;
    if (choice.set) {
      profile.flags ??= {};
      profile.flags[choice.set[0]] = choice.set[1];
    }
    if (choice.reward) grantReward(profile, choice.reward, now);
    const update = refresh(profile, def, p, now, before);
    return { updates: update ? [update] : [], wrong: false };
  }
  return null;
}

// ---------------------------------------------------------------- tra cứu cho giao diện và bản đồ

/** NPC mà nhiệm vụ đang làm còn cần gặp: không được rời chỗ. */
export function questsNeedingNpc(profile: ExpeditionProfile): Set<string> {
  const out = new Set<string>();
  for (const questId of Object.keys(profile.quests ?? {})) {
    const def = EXPEDITION_QUESTS_BY_ID[questId];
    const p = cleanProgress(profile.quests![questId]);
    if (!def || !p || p.status === 'done') continue;
    if (def.turnIn) out.add(def.turnIn);
    def.stages.slice(p.stage).forEach((s) => s.objectives.forEach((o) => {
      if (o.kind === 'talk' || o.kind === 'choose' || o.kind === 'carry') out.add(o.npcId);
      if (o.kind === 'carry' && def.giver) out.add(def.giver);
    }));
  }
  return out;
}

export const questOffers = (profile: ExpeditionProfile, npcId: string): QuestDef[] =>
  EXPEDITION_QUESTS.filter((q) => q.giver === npcId && questStatus(profile, q.questId) === 'available');

export const questTurnIns = (profile: ExpeditionProfile, npcId: string): QuestDef[] =>
  EXPEDITION_QUESTS.filter((q) => q.turnIn === npcId && questStatus(profile, q.questId) === 'ready');

/** Lời kể của nhiệm vụ khi gặp NPC này đúng chặng (talk / carry). */
export function questTalks(profile: ExpeditionProfile, npcId: string): { def: QuestDef; lines: readonly string[] }[] {
  const out: { def: QuestDef; lines: readonly string[] }[] = [];
  for (const def of EXPEDITION_QUESTS) {
    const v = questView(profile, def.questId);
    if (v?.status !== 'active') continue;
    for (const o of v.objectives) {
      const obj = o.objective;
      if (o.done) continue;
      if (obj.kind === 'talk' && obj.npcId === npcId) out.push({ def, lines: obj.lines });
      if (obj.kind === 'carry' && obj.npcId === npcId && !o.out) out.push({ def, lines: obj.lines });
      if (obj.kind === 'carry' && def.giver === npcId && o.out) out.push({ def, lines: ['Tắt rồi à? Không sao. Nhen lại, đi lại.', '~Lửa được nhen lại. Lần này đừng nghỉ nhiều.'] });
    }
  }
  return out;
}

/** Nhiệm vụ đang nhận ở NPC này mà chưa xong (để NPC nhắc). */
export const questReminders = (profile: ExpeditionProfile, npcId: string): QuestDef[] =>
  EXPEDITION_QUESTS.filter((q) => (q.turnIn === npcId || q.giver === npcId) && questStatus(profile, q.questId) === 'active' && Boolean(q.remind));

export type NpcMarker = 'turnin' | 'talk' | 'offer';

/** Dấu trên đầu NPC: có việc để trả, có chuyện cần nói, có việc để nhận. */
export function npcMarker(profile: ExpeditionProfile, npcId: string): NpcMarker | null {
  if (questTurnIns(profile, npcId).length) return 'turnin';
  if (questTalks(profile, npcId).length || openChoices(profile, npcId).length) return 'talk';
  return questOffers(profile, npcId).length ? 'offer' : null;
}

export const TRACK_FLAG = 'track';

/** Nhiệm vụ đang theo dõi: người chơi ghim, nếu không thì chính tuyến của vùng đang đứng, rồi chính tuyến sớm nhất. */
export function trackedQuest(profile: ExpeditionProfile): QuestView | undefined {
  const live = (id: string) => { const s = questStatus(profile, id); return s === 'active' || s === 'ready'; };
  const pinned = profile.flags?.[TRACK_FLAG];
  if (typeof pinned === 'string' && live(pinned)) return questView(profile, pinned);
  const open = EXPEDITION_QUESTS.filter((q) => live(q.questId));
  const pick = open.find((q) => q.kind === 'main' && q.mapId === profile.currentMapId) ?? open.find((q) => q.kind === 'main') ?? open[0];
  return pick ? questView(profile, pick.questId) : undefined;
}

/** Mã nơi chốn trong một vùng: id vùng gốc hoặc zoneId. */
type AreaId = string;
const portalsOf = (areaId: AreaId) => EXPEDITION_ZONES_BY_ID[areaId]?.portals ?? EXPEDITION_REALM_PORTALS[areaId as RealmMapId] ?? [];

/** Cổng đầu tiên phải đi qua để từ `from` tới `to` (trong cùng một vùng). Lối tắt chưa mở thì không tính. */
function portalToward(profile: ExpeditionProfile, from: AreaId, to: AreaId): ZonePortalSpec | undefined {
  const usable = (p: ZonePortalSpec) => !p.requiresChampion || (profile.clearedChampions ?? []).includes(p.requiresChampion);
  const seen = new Set<AreaId>([from]);
  let edge: { area: AreaId; first: ZonePortalSpec }[] = portalsOf(from).filter(usable).map((p) => ({ area: p.to, first: p }));
  while (edge.length) {
    const hit = edge.find((e) => e.area === to);
    if (hit) return hit.first;
    edge.forEach((e) => seen.add(e.area));
    edge = edge.flatMap((e) => portalsOf(e.area).filter((p) => usable(p) && !seen.has(p.to)).map((p) => ({ area: p.to, first: e.first })));
  }
  return undefined;
}

/**
 * Điểm cần tới của nhiệm vụ đang theo dõi, ở nơi người chơi đang đứng (toạ độ ô). `npcSlot` cho biết chỗ đứng của NPC.
 * Việc ở khu khác thì chỉ tới cổng; cổng còn khoá thì chỉ tới thứ đang khoá nó (câu đố, Gác Cổng).
 */
export function questSpots(profile: ExpeditionProfile, mapId: RealmMapId, npcSlot: (npcId: string) => { mapId: RealmMapId; slotId: string; zoneId?: string } | undefined): { x: number; y: number }[] {
  const realm = EXPEDITION_REALMS_BY_ID[mapId];
  const view = trackedQuest(profile);
  if (!realm || !view) return [];
  const area = profile.currentMapId === mapId ? areaSpecOf(profile) : realm;
  const here: AreaId = area.zoneId ?? mapId;
  const out: { x: number; y: number }[] = [];
  const push = (p?: { x: number; y: number }) => { if (p && !out.some((q) => q.x === p.x && q.y === p.y)) out.push({ x: p.x, y: p.y }); };
  const gate = (gkId: string) => { const g = EXPEDITION_GATEKEEPERS_BY_ID[gkId]; if (g && g.mapId === mapId && here === mapId) push(g); };
  const puzzleLeft = (zoneId: string) => EXPEDITION_ZONES_BY_ID[zoneId]?.puzzles.filter((z) => !(profile.solvedPuzzles ?? []).includes(z.puzzleId)) ?? [];
  /** đang ở đúng nơi thì gọi `then`, không thì chỉ đường */
  const at = (target: AreaId, then: () => void) => {
    if (target === here) return then();
    const p = portalToward(profile, here, target);
    if (!p) return;
    const locked = (p.requiresGatekeepers ?? []).filter((id) => !profile.clearedGatekeepers.includes(id));
    const puzzles = puzzleLeft(here).filter((z) => p.requiresPuzzles?.includes(z.puzzleId));
    if (locked.length) locked.forEach(gate);
    else if (puzzles.length) push(puzzles[0]);
    else push(p);
  };
  const npcAt = (npcId?: string) => {
    const n = npcId ? npcSlot(npcId) : undefined;
    if (n?.mapId === mapId) at(n.zoneId ?? mapId, () => push(area.npcSlots?.find((s) => s.slotId === n.slotId)));
  };
  if (view.status === 'ready') npcAt(view.def.turnIn);
  for (const o of view.objectives) {
    if (o.done) continue;
    const obj = o.objective;
    switch (obj.kind) {
      case 'talk': case 'choose': npcAt(obj.npcId); break;
      case 'carry': npcAt(o.out ? view.def.giver : obj.npcId); break;
      case 'gatekeeper': if (EXPEDITION_GATEKEEPERS_BY_ID[obj.gkId]?.mapId === mapId) at(mapId, () => gate(obj.gkId)); break;
      case 'boss': if (realm.bossAltar.bossId === obj.bossId) at(mapId, () => push(realm.bossAltar)); break;
      case 'light': if (obj.mapId === mapId) at(mapId, () => push(realm.restAnchors[0])); break;
      case 'rest': if (obj.mapId === mapId) at(obj.zoneId ?? mapId, () => push(area.restAnchors[0])); break;
      case 'zone': if (EXPEDITION_ZONES_BY_ID[obj.zoneId]?.mapId === mapId) at(obj.zoneId, () => undefined); break;
      case 'champion': {
        const z = EXPEDITION_ZONES.find((q) => q.champion?.championId === obj.championId);
        if (z?.mapId === mapId) at(z.zoneId, () => { const left = z.puzzles.filter((q) => !q.optional && !(profile.solvedPuzzles ?? []).includes(q.puzzleId)); push(left[0] ?? z.champion); });
        break;
      }
      case 'puzzle': if (EXPEDITION_ZONES_BY_ID[obj.zoneId]?.mapId === mapId) at(obj.zoneId, () => push(puzzleLeft(obj.zoneId)[0])); break;
      // rương là thứ để người chơi tự tìm: chỉ đưa tới khu
      case 'chest': if (EXPEDITION_ZONES_BY_ID[obj.zoneId]?.mapId === mapId) at(obj.zoneId, () => undefined); break;
      case 'lore': {
        const ids = obj.loreIds.filter((id) => obj.ordered || profile.flags?.[loreFlag(id)] !== true);
        // đọc theo thứ tự là câu đố nên không chỉ chỗ từng bia, chỉ đưa tới khu
        const where = ids.map((id) => EXPEDITION_LORE_BY_ID[id]).filter((l) => l?.mapId === mapId);
        for (const l of where) at(l.zoneId ?? mapId, () => { if (!obj.ordered) push(area.loreSpots?.find((x) => x.loreId === l.loreId)); });
        break;
      }
      default: break;
    }
  }
  return out;
}
