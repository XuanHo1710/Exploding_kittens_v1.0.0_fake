/**
 * Khu con phía máy chủ: qua cổng, giải câu đố, đi nhanh, thách Quán Quân, và điều kiện của trạm / rương / điểm khai thác.
 * Các hàm sửa thẳng `profile` và ném GameError khi không hợp lệ (khi đó service không lưu hồ sơ).
 * Client chỉ gửi mã và dãy nước đi. Mọi điều kiện và phần thưởng đều lấy từ hồ sơ và dữ liệu chung.
 */

import {
  EXPEDITION_REALMS_BY_ID,
  EXPEDITION_WILD_PACKS_BY_ID,
  EXPEDITION_ZONES_BY_ID,
  PUZZLE_SKIP_REWARD,
  anchorFlag,
  applyHazardHits,
  anchorPlace,
  areaIdOf,
  areaPortals,
  areaSpecOf,
  blockedVi,
  bossSealMissingVi,
  championByPack,
  isAnchorOpen,
  isChampionCleared,
  isPuzzleSolved,
  openKeys,
  packZoneId,
  settleSurvival,
  verifyPuzzle,
  zoneOf,
  EXPEDITION_GATEKEEPERS_BY_ID,
  type EncounterKind,
  type ExpeditionProfile,
  type QuestSignal,
  type RealmChestSpec,
  type RealmMapSpec,
  type ResourceNodeSpec,
  type RestAnchorSpec,
} from '../../../../shared/src';
import { GameError } from '../game';

export interface ZoneOutcome {
  messageVi?: string;
  signals: QuestSignal[];
  /** thứ nhận được, để client bay chữ */
  reward?: { seal: number; crystal: number };
  /** lần đầu (vào khu mới, giải xong câu đố) */
  first?: boolean;
}

const MAX_ID = 80;
function idOf(body: unknown, field: string): string {
  const v = body && typeof body === 'object' ? (body as Record<string, unknown>)[field] : undefined;
  if (typeof v !== 'string' || !v || v.length > MAX_ID) throw new GameError('Yêu cầu không hợp lệ.');
  return v;
}
const addTo = (list: string[] | undefined, id: string): string[] => [...new Set([...(Array.isArray(list) ? list : []), id])];

/** Vùng hoặc khu người chơi đang đứng. */
export const areaOfProfile = (profile: ExpeditionProfile): RealmMapSpec => areaSpecOf(profile);

// ---------------------------------------------------------------- cổng, đi nhanh

/** body: { portalId }. Cổng phải nằm trong khu đang đứng và đã mở. */
export function enterZone(profile: ExpeditionProfile, body: unknown): ZoneOutcome {
  const portalId = idOf(body, 'portalId');
  const here = areaIdOf(areaSpecOf(profile));
  const portal = areaPortals(here).find((p) => p.portalId === portalId);
  if (!portal) throw new GameError('Không có cổng này ở đây.');
  const stop = blockedVi(profile, portal);
  if (stop) throw new GameError(stop);

  const zone = Object.hasOwn(EXPEDITION_ZONES_BY_ID, portal.to) ? EXPEDITION_ZONES_BY_ID[portal.to] : undefined;
  const realm = !zone && Object.hasOwn(EXPEDITION_REALMS_BY_ID, portal.to) ? EXPEDITION_REALMS_BY_ID[portal.to as RealmMapSpec['mapId']] : undefined;
  const target = zone?.spec ?? realm;
  if (!target) throw new GameError('Cổng này chưa nối tới đâu.');
  if (!profile.unlockedMaps.includes(target.mapId)) throw new GameError('Vùng này chưa mở.');

  const exit = areaPortals(areaIdOf(target)).find((p) => p.portalId === portal.toPortalId);
  const changed = profile.currentMapId !== target.mapId;
  profile.currentMapId = target.mapId;
  if (zone) profile.currentZoneId = zone.zoneId;
  else delete profile.currentZoneId;
  profile.pos = exit ? { x: exit.x, y: exit.y } : { ...target.spawn };

  const signals: QuestSignal[] = changed ? [{ kind: 'enter', mapId: target.mapId }] : [];
  const first = Boolean(zone && !(profile.visitedZones ?? []).includes(zone.zoneId));
  if (zone) {
    profile.visitedZones = addTo(profile.visitedZones, zone.zoneId);
    signals.push({ kind: 'zone', zoneId: zone.zoneId, mapId: zone.mapId });
  }
  return { messageVi: `Đã tới ${target.nameVi}.`, signals, first };
}

/** body: { anchorId }. Chỉ tới được trạm đã từng nghỉ. Không hồi máu, không hồi sinh quái. */
export function fastTravel(profile: ExpeditionProfile, body: unknown): ZoneOutcome {
  const anchorId = idOf(body, 'anchorId');
  const place = anchorPlace(anchorId);
  if (!place || !isAnchorOpen(profile, anchorId)) throw new GameError('Chưa từng nghỉ ở trạm này.');
  const changed = profile.currentMapId !== place.mapId;
  profile.currentMapId = place.mapId;
  if (place.zoneId) profile.currentZoneId = place.zoneId;
  else delete profile.currentZoneId;
  profile.pos = { x: place.anchor.x, y: place.anchor.y };
  profile.lastRestAnchorId = anchorId;
  return { messageVi: `Đã tới ${place.anchor.nameVi}.`, signals: changed ? [{ kind: 'enter', mapId: place.mapId }] : [] };
}

// ---------------------------------------------------------------- câu đố

/**
 * body: { puzzleId, moves, skipped? }. Máy chủ phát lại dãy nước đi; thưởng đúng một lần.
 * `skipped: true` = người chơi đã thử vài lần rồi chọn bỏ qua (client tự giải hộ): vẫn phát lại như thường, nhưng chỉ nhận nửa phần thưởng.
 */
export function solvePuzzle(profile: ExpeditionProfile, body: unknown): ZoneOutcome {
  const puzzleId = idOf(body, 'puzzleId');
  const zone = zoneOf(profile);
  const puzzle = zone?.puzzles.find((p) => p.puzzleId === puzzleId);
  if (!zone || !puzzle) throw new GameError('Không có câu đố này ở đây.');
  if (isPuzzleSolved(profile, puzzleId)) return { messageVi: 'Câu đố này đã giải rồi.', signals: [], reward: { seal: 0, crystal: 0 } };
  const stop = blockedVi(profile, { requiresPuzzles: puzzle.requiresPuzzles });
  if (stop) throw new GameError(stop);
  const moves = (body as { moves?: unknown }).moves;
  if (!verifyPuzzle(puzzle, { puzzleId, moves: moves as readonly number[] })) throw new GameError('Lời giải chưa đúng.');

  const skipped = (body as { skipped?: unknown }).skipped === true;
  const k = skipped ? PUZZLE_SKIP_REWARD : 1;
  const seal = Math.floor(whole(puzzle.rewardSeal) * k), crystal = Math.floor(whole(puzzle.rewardCrystal) * k);
  profile.solvedPuzzles = addTo(profile.solvedPuzzles, puzzleId);
  profile.astralSeal += seal;
  profile.expCrystal += crystal;
  const done = skipped ? `Đã bỏ qua ${puzzle.titleVi}, nhận nửa phần thưởng.` : `Giải xong ${puzzle.titleVi}.`;
  return {
    messageVi: puzzle.opensTiles?.length ? `${done} Có cửa vừa mở.` : done,
    signals: [{ kind: 'puzzle', puzzleId, zoneId: zone.zoneId }],
    reward: { seal, crystal },
    first: true,
  };
}
const whole = (n: number | undefined): number => Math.max(0, Math.floor(Number(n ?? 0)) || 0);

// ---------------------------------------------------------------- bẫy trên bản đồ

/**
 * body: { hits: { thorns, rockfall, geyser, heat } } = số lần dính từng loại bẫy kể từ lần gửi trước (client gom lại).
 * Máy chủ tự tính giá theo luật chung, chặn mức trừ mỗi lần, không bao giờ kéo Sức xuống dưới mức sàn, không làm Sức âm.
 * Bẫy chỉ làm người chơi thiệt nên không cần chống gian lận thêm; hồ sơ chưa có sinh tồn thì được khởi tạo như mọi hành động sinh tồn.
 * Trả về dạng giống kết quả hành động sinh tồn, để nối vào `runSurvivalAction` (action: 'hazard') hay một sự kiện riêng đều được.
 */
export function runHazardToll(profile: ExpeditionProfile, body: unknown, now: number): { messageVi?: string; gained: Record<string, number>; signals: QuestSignal[] } {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const s = settleSurvival(profile, now);
  const { staminaLost, warmthGained } = applyHazardHits(s, input.hits);
  const parts = [staminaLost ? `−${Math.round(staminaLost)} Sức` : '', warmthGained ? `+${Math.round(warmthGained)} Ấm` : ''].filter(Boolean);
  return { ...(parts.length ? { messageVi: `Bẫy: ${parts.join(', ')}.` } : {}), gained: {}, signals: [] };
}

// ---------------------------------------------------------------- trạm, rương, điểm khai thác

interface Placed { x: number; requiresGatekeepers?: readonly string[]; requiresPuzzles?: readonly string[]; requiresChampion?: string }
/** Vùng gốc chưa ghi điều kiện thì giữ luật cũ: phải hạ mọi Gác Cổng có x nhỏ hơn. Khu con không có luật đó. */
function checkPlace(profile: ExpeditionProfile, area: RealmMapSpec, place: Placed): void {
  const requiresGatekeepers = place.requiresGatekeepers
    ?? (area.zoneId ? [] : area.gatekeeperIds.filter((id) => (EXPEDITION_GATEKEEPERS_BY_ID[id]?.x ?? 0) < place.x));
  const stop = blockedVi(profile, { ...place, requiresGatekeepers });
  if (stop) throw new GameError(stop.replace('Cần hạ', 'Cần đánh bại')); // trạm và rương giữ câu báo cũ
}

export function requireAnchor(profile: ExpeditionProfile, anchorId: string): RestAnchorSpec {
  const area = areaSpecOf(profile);
  const anchor = area.restAnchors.find((a) => a.anchorId === anchorId);
  if (!anchor) throw new GameError('Không có trạm nghỉ này ở đây.');
  checkPlace(profile, area, anchor);
  return anchor;
}

/** Ghi nhớ trạm đã nghỉ, để đi nhanh tới được. */
export function rememberAnchor(profile: ExpeditionProfile, anchorId: string): void {
  profile.flags = { ...profile.flags, [anchorFlag(anchorId)]: true };
}

export function requireChest(profile: ExpeditionProfile, chestId: string): RealmChestSpec {
  const area = areaSpecOf(profile);
  const chest = area.chests.find((c) => c.chestId === chestId);
  if (!chest) throw new GameError('Không có rương này ở đây.');
  checkPlace(profile, area, chest);
  return chest;
}

export function requireNode(profile: ExpeditionProfile, nodeId: string): ResourceNodeSpec {
  const area = areaSpecOf(profile);
  const node = area.resourceNodes?.find((n) => n.nodeId === nodeId);
  if (!node) throw new GameError('Không có gì để khai thác ở đây.');
  const stop = blockedVi(profile, node);
  if (stop) throw new GameError(stop);
  return node;
}

/** Bia ký trong khu đang đứng (máy chủ nhiệm vụ gọi trước khi cho đọc). */
export function requireLore(profile: ExpeditionProfile, loreId: string): void {
  const spot = areaSpecOf(profile).loreSpots?.find((l) => l.loreId === loreId);
  if (!spot) throw new GameError('Không có gì để đọc ở đây.');
  const stop = blockedVi(profile, spot);
  if (stop) throw new GameError(stop);
}

// ---------------------------------------------------------------- trận đấu

/** Trận này có mở được ở chỗ đang đứng không. Gọi trong startBattle, sau các bước kiểm cũ. */
export function assertBattleHere(profile: ExpeditionProfile, kind: EncounterKind, targetId: string): void {
  const zone = zoneOf(profile);
  if (kind !== 'wild') {
    if (zone) throw new GameError('Hãy quay về vùng chính trước.');
    if (kind === 'boss') {
      const missing = bossSealMissingVi(profile, profile.currentMapId);
      if (missing) throw new GameError(missing);
    }
    return;
  }
  const champion = championByPack(targetId);
  if (champion) {
    if (zone?.zoneId !== champion.zoneId) throw new GameError(`${champion.nameVi} không ở đây.`);
    if (isChampionCleared(profile, champion.championId)) throw new GameError(`${champion.nameVi} đã bị hạ rồi.`);
    const stop = blockedVi(profile, { requiresPuzzles: zone.champion?.requiresPuzzles });
    if (stop) throw new GameError(stop);
    return;
  }
  const pack = EXPEDITION_WILD_PACKS_BY_ID[targetId];
  if (!pack) return;
  if (packZoneId(pack) !== zone?.zoneId) throw new GameError('Đàn quái này không ở đây.');
  const spot = zone?.wildSpots[Number(/_pack_(\d+)$/.exec(pack.wildId)?.[1]) - 1];
  const stop = spot ? blockedVi(profile, { requiresPuzzles: spot.requiresPuzzles }) : null;
  if (stop) throw new GameError(stop);
}

/** Thắng trận: nếu là Quán Quân thì ghi Ấn Lửa và thưởng lần đầu. Trả về null khi không phải trận Quán Quân. */
export function onChampionWon(profile: ExpeditionProfile, targetId: string): { seal: number; crystal: number; signals: QuestSignal[] } | null {
  const champion = championByPack(targetId);
  if (!champion) return null;
  if (isChampionCleared(profile, champion.championId)) return { seal: 0, crystal: 0, signals: [] };
  profile.clearedChampions = addTo(profile.clearedChampions, champion.championId);
  const seal = whole(champion.rewardSeal), crystal = whole(champion.rewardCrystal);
  profile.expCrystal += crystal; // seal cộng chung với thưởng trận
  return { seal, crystal, signals: [{ kind: 'champion', championId: champion.championId, zoneId: champion.zoneId }] };
}

/** Thua trận: về trạm nghỉ gần nhất, kể cả khi trạm đó ở khu khác. */
export function respawnAtAnchor(profile: ExpeditionProfile): void {
  const known = anchorPlace(profile.lastRestAnchorId);
  const place = known && profile.unlockedMaps.includes(known.mapId) ? known : undefined;
  const area = place?.area ?? EXPEDITION_REALMS_BY_ID[profile.currentMapId] ?? EXPEDITION_REALMS_BY_ID['01-dawn-meadow'];
  const anchor = place?.anchor ?? area.restAnchors[0];
  profile.currentMapId = area.mapId;
  if (area.zoneId) profile.currentZoneId = area.zoneId;
  else delete profile.currentZoneId;
  profile.pos = { x: anchor.x, y: anchor.y };
  profile.lastRestAnchorId = anchor.anchorId;
}

/** Hồ sơ trỏ tới một khu không còn nữa thì đưa về vùng gốc, để không bao giờ kẹt ở chỗ không tồn tại. */
export function healZone(profile: ExpeditionProfile): void {
  if (!profile.currentZoneId || zoneOf(profile)) return;
  delete profile.currentZoneId;
  respawnAtAnchor(profile);
}

/** Danh sách thứ đã mở (xuất lại cho test và service). */
export const keysOf = (profile: ExpeditionProfile): readonly string[] => openKeys(profile);
