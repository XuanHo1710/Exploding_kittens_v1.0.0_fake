/**
 * Luật đi lại giữa vùng gốc và khu con, dùng chung cho client và máy chủ: cổng nào mở, cửa nào đã thông,
 * chỗ nào còn bị chặn, trạm nào đi nhanh tới được.
 */
import { EXPEDITION_CHAMPIONS, EXPEDITION_CHAMPIONS_BY_ID, type ChampionSpec } from './champions';
import { EXPEDITION_GATEKEEPERS_BY_ID } from './gatekeepers';
import { EXPEDITION_REALMS, EXPEDITION_REALMS_BY_ID } from './realms';
import type { ExpeditionProfile, RealmMapId, RealmMapSpec, RestAnchorSpec } from './types';
import * as Zones from './zones';
import type { PuzzleSpec, ZonePortalSpec, ZoneSpec } from './zone-types';

export const EXP_EVT_ENTER_ZONE = 'expedition:enterZone';
export const EXP_EVT_SOLVE_PUZZLE = 'expedition:solvePuzzle';
export const EXP_EVT_FAST_TRAVEL = 'expedition:fastTravel';

type Marks = Partial<Pick<ExpeditionProfile, 'clearedGatekeepers' | 'solvedPuzzles' | 'clearedChampions'>>;
const listOf = (v: unknown): readonly string[] => (Array.isArray(v) ? (v as string[]) : []);

/** Khu con mà người chơi đang đứng (trống = vùng gốc). */
export function zoneOf(profile: Pick<ExpeditionProfile, 'currentMapId' | 'currentZoneId'>): ZoneSpec | undefined {
  const zone = profile.currentZoneId ? Zones.EXPEDITION_ZONES_BY_ID[profile.currentZoneId] : undefined;
  return zone?.mapId === profile.currentMapId ? zone : undefined;
}
export const zoneOfSpec = (spec: Pick<RealmMapSpec, 'zoneId'>): ZoneSpec | undefined => (spec.zoneId ? Zones.EXPEDITION_ZONES_BY_ID[spec.zoneId] : undefined);

/** Cổng sang khu khác trong một khu hoặc một vùng gốc. */
export function areaPortals(areaId: string): readonly ZonePortalSpec[] {
  const base = (Zones as { EXPEDITION_REALM_PORTALS?: Readonly<Record<string, readonly ZonePortalSpec[]>> }).EXPEDITION_REALM_PORTALS;
  return Zones.EXPEDITION_ZONES_BY_ID[areaId]?.portals ?? base?.[areaId] ?? [];
}
export const areaPuzzles = (areaId: string): readonly PuzzleSpec[] => Zones.EXPEDITION_ZONES_BY_ID[areaId]?.puzzles ?? [];

// ------------------------------------------------------------------ điều kiện

interface Gated { requiresGatekeepers?: readonly string[]; requiresPuzzles?: readonly string[]; requiresChampion?: string }

/** Lý do còn bị chặn, hoặc null khi đã thông. */
export function blockedVi(profile: Marks, gate: Gated): string | null {
  const cleared = listOf(profile.clearedGatekeepers), solved = listOf(profile.solvedPuzzles), champions = listOf(profile.clearedChampions);
  const gk = gate.requiresGatekeepers?.find((id) => EXPEDITION_GATEKEEPERS_BY_ID[id] && !cleared.includes(id));
  if (gk) return `Cần hạ ${EXPEDITION_GATEKEEPERS_BY_ID[gk].nameVi} trước.`;
  // câu đố hoặc Quán Quân không có trong dữ liệu thì không tính, để không ai bị chặn mãi
  const left = gate.requiresPuzzles?.filter((id) => puzzleById(id) && !solved.includes(id)) ?? [];
  if (left.length) {
    const title = puzzleById(left[0])?.titleVi;
    return left.length > 1 || !title ? `Còn ${left.length} câu đố chưa giải.` : `Cần giải câu đố ${title}.`;
  }
  const champion = gate.requiresChampion ? EXPEDITION_CHAMPIONS_BY_ID[gate.requiresChampion] : undefined;
  if (champion && !champions.includes(champion.championId)) return `Cần hạ ${champion.nameVi} trước.`;
  return null;
}

const puzzleIndex = new Map<string, PuzzleSpec>();
export function puzzleById(puzzleId: string): PuzzleSpec | undefined {
  if (!puzzleIndex.size) for (const z of Zones.EXPEDITION_ZONES) for (const p of z.puzzles) puzzleIndex.set(p.puzzleId, p);
  return puzzleIndex.get(puzzleId);
}
export const isPuzzleSolved = (profile: Pick<ExpeditionProfile, 'solvedPuzzles'>, puzzleId: string): boolean => listOf(profile.solvedPuzzles).includes(puzzleId);

const keyCache = new WeakMap<object, readonly string[]>();
/** Mọi thứ đã mở, gộp vào một danh sách (Gác Cổng đã hạ, câu đố đã giải, Quán Quân đã hạ) để hỏi ô đi được. */
export function openKeys(profile: Marks): readonly string[] {
  const solved = listOf(profile.solvedPuzzles), champions = listOf(profile.clearedChampions), gates = listOf(profile.clearedGatekeepers);
  if (!solved.length && !champions.length) return gates;
  const known = keyCache.get(profile);
  if (known && known.length === gates.length + solved.length + champions.length) return known;
  const keys = [...gates, ...solved, ...champions];
  keyCache.set(profile, keys);
  return keys;
}

const doorCache = new Map<string, ReadonlyMap<string, string>>();
/** Ô cửa của khu: "x,y" → câu đố mở ô đó. */
export function doorTiles(zoneId: string | undefined): ReadonlyMap<string, string> {
  const id = zoneId ?? '';
  let map = doorCache.get(id);
  if (!map) {
    map = new Map(areaPuzzles(id).flatMap((p) => (p.opensTiles ?? []).map(([x, y]) => [`${x},${y}`, p.puzzleId] as const)));
    doorCache.set(id, map);
  }
  return map;
}

// ------------------------------------------------------------------ Quán Quân, bàn thờ Trùm

export const championByPack = (packId: string): ChampionSpec | undefined => EXPEDITION_CHAMPIONS.find((c) => c.packId === packId);
export const championOfZone = (zoneId: string): ChampionSpec | undefined => EXPEDITION_CHAMPIONS.find((c) => c.zoneId === zoneId);
export const isChampionCleared = (profile: Pick<ExpeditionProfile, 'clearedChampions'>, championId: string): boolean => listOf(profile.clearedChampions).includes(championId);

/** Còn thiếu Ấn Lửa nào để mở bàn thờ Trùm của vùng; null = không bị chặn. Đã hạ Trùm rồi thì không bao giờ bị chặn lại. */
export function bossSealMissingVi(profile: Pick<ExpeditionProfile, 'clearedBosses' | 'clearedChampions'>, mapId: RealmMapId): string | null {
  const altar = EXPEDITION_REALMS_BY_ID[mapId]?.bossAltar;
  if (!altar || listOf(profile.clearedBosses).includes(altar.bossId)) return null;
  for (const zone of Zones.EXPEDITION_ZONES) {
    const champion = zone.mapId === mapId && zone.champion ? EXPEDITION_CHAMPIONS_BY_ID[zone.champion.championId] : undefined;
    if (champion && !isChampionCleared(profile, champion.championId)) return `Thiếu Ấn Lửa. Hạ ${champion.nameVi} ở ${zone.nameVi} để lấy ấn.`;
  }
  return null;
}

/** Khu của một đàn quái; trống = đàn của vùng gốc. */
export function packZoneId(pack: { wildId: string; zoneId?: string }): string | undefined {
  if (pack.zoneId) return pack.zoneId;
  const owner = /^(.+)_pack_\d+$/.exec(pack.wildId)?.[1];
  return owner && Object.hasOwn(Zones.EXPEDITION_ZONES_BY_ID, owner) ? owner : undefined;
}

// ------------------------------------------------------------------ trạm nghỉ, đi nhanh

export interface AnchorPlace { anchor: RestAnchorSpec; area: RealmMapSpec; mapId: RealmMapId; zoneId?: string }
let anchorIndex: Map<string, AnchorPlace> | undefined;
export function anchorPlace(anchorId: string): AnchorPlace | undefined {
  if (!anchorIndex) {
    anchorIndex = new Map();
    for (const area of [...EXPEDITION_REALMS, ...Zones.EXPEDITION_ZONES.map((z) => z.spec)]) {
      for (const anchor of area.restAnchors) anchorIndex.set(anchor.anchorId, { anchor, area, mapId: area.mapId, zoneId: area.zoneId });
    }
  }
  return anchorIndex.get(anchorId);
}
export const anchorFlag = (anchorId: string): string => `anchor:${anchorId}`;

/** Trạm đã từng nghỉ. Hồ sơ cũ chưa ghi cờ: trạm vừa nghỉ, và mọi trạm ở vùng gốc đã hạ Trùm, coi như đã mở. */
export function isAnchorOpen(profile: Pick<ExpeditionProfile, 'flags' | 'lastRestAnchorId' | 'clearedBosses' | 'unlockedMaps'>, anchorId: string): boolean {
  const place = anchorPlace(anchorId);
  if (!place || !listOf(profile.unlockedMaps).includes(place.mapId)) return false;
  if (profile.flags?.[anchorFlag(anchorId)] === true || profile.lastRestAnchorId === anchorId) return true;
  return !place.zoneId && listOf(profile.clearedBosses).includes(place.area.bossAltar.bossId);
}

/** Vùng gốc rồi tới các khu con của nó, theo thứ tự vùng. */
export function areasOfRealm(mapId: RealmMapId): readonly RealmMapSpec[] {
  const base = EXPEDITION_REALMS_BY_ID[mapId];
  return base ? [base, ...Zones.EXPEDITION_ZONES.filter((z) => z.mapId === mapId).map((z) => z.spec)] : [];
}
