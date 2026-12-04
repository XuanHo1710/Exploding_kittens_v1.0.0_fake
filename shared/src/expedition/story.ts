/**
 * Cốt truyện "Lửa Quê": kiểu dữ liệu cảnh truyện, người nói và luật phát cảnh.
 * Lời thoại nằm ở `story-scenes.ts` và `story-scenes-zones.ts`, dân cư ở `npcs.ts`, nhiệm vụ ở `quests.ts`.
 *
 * Mỗi cảnh có `trigger`. Client phát cảnh khi điều kiện đúng lần đầu rồi gửi `exp:story_seen` để máy chủ ghi nhận.
 * Các sceneId `prologue`, `enter:*`, `pre_boss:*`, `post_boss:*` có từ bản cũ: người đã xem không bị bắt xem lại.
 */

import { EXPEDITION_REALMS_BY_ID } from './realms';
import { meetsCond, type StoryCond } from './story-cond';
import { STORY_SCENES } from './story-scenes';
import { ZONE_SCENES } from './story-scenes-zones';
import type { ExpeditionProfile, RealmMapId } from './types';

export { heroInParty, meetsCond, parseLines, type SpokenLine, type StoryCond } from './story-cond';

export interface StorySpeaker {
  nameVi: string;
  /** chân dung: 'hero:<heroId>' | 'boss:<spriteKey>' | 'npc:<npcId>' | undefined (chỉ chữ) */
  portrait?: string;
  color: string;
}

export const STORY_SPEAKERS: Record<string, StorySpeaker> = {
  narrator: { nameVi: '', color: '#cbd5e1' },
  gustave_blade: { nameVi: 'Miran', portrait: 'hero:gustave_blade', color: '#6ee7a8' },
  celine_prism: { nameVi: 'Karen', portrait: 'hero:celine_prism', color: '#fde047' },
  bastian_aegis: { nameVi: 'Park', portrait: 'hero:bastian_aegis', color: '#fb923c' },
  lyra_frostbow: { nameVi: 'Se Ok', portrait: 'hero:lyra_frostbow', color: '#a5e3ff' },
  kestrel_dune: { nameVi: 'Kai', portrait: 'hero:kestrel_dune', color: '#f5c451' },
  nereus_tide: { nameVi: 'Nerio', portrait: 'hero:nereus_tide', color: '#5eead4' },
  corvus_night: { nameVi: 'Corvin', portrait: 'hero:corvus_night', color: '#c4a5f7' },
  ignis_valkyrie: { nameVi: 'Rhea', portrait: 'hero:ignis_valkyrie', color: '#ff8a5c' },
  marina_abyss: { nameVi: 'Mara', portrait: 'hero:marina_abyss', color: '#7cc4ff' },
  aurelia_eclipse: { nameVi: 'Aurelia', portrait: 'hero:aurelia_eclipse', color: '#ffd98a' },
  seraph_glacier: { nameVi: 'Soren', portrait: 'hero:seraph_glacier', color: '#c9dcff' },
  lumina_chrono: { nameVi: 'Luma', portrait: 'hero:lumina_chrono', color: '#f6a6d6' },
  jung_afterglow: { nameVi: 'Jung', portrait: 'hero:jung_afterglow', color: '#ff9db0' },
  npc_nhen: { nameVi: 'Bà Nhen', portrait: 'npc:npc_nhen', color: '#e8b27a' },
  npc_me: { nameVi: 'Giọng Mẹ', portrait: 'npc:npc_me', color: '#8fb7ff' },
  child_twins: { nameVi: 'Hai Đứa Trẻ', color: '#d9c9ff' },
  sylvan_warden: { nameVi: 'Sylvan Warden', portrait: 'boss:sylvan_warden', color: '#4ade80' },
  boreal_chevalier: { nameVi: 'Boreal Chevalier', portrait: 'boss:boreal_chevalier', color: '#7dd3fc' },
  chronos_khepri: { nameVi: 'Chronos Khepri', portrait: 'boss:chronos_khepri', color: '#facc15' },
  leviathan_sovereign: { nameVi: 'Leviathan Sovereign', portrait: 'boss:leviathan_sovereign', color: '#38bdf8' },
  vulcan_titan: { nameVi: 'Vulcan Titan', portrait: 'boss:vulcan_titan', color: '#f97316' },
  nocturne_weaver: { nameVi: 'Nocturne Weaver', portrait: 'boss:nocturne_weaver', color: '#c084fc' },
  seraphina: { nameVi: 'Seraphina', portrait: 'boss:astral_painter_seraphina', color: '#f0abfc' },
  champ_straw_sentinel: { nameVi: 'Straw Sentinel', color: '#e0c36a' },
  champ_frost_postmaster: { nameVi: 'Frost Postmaster', color: '#b7d4f2' },
  champ_sunpot_cook: { nameVi: 'Sunpot Cook', color: '#f3b95c' },
  champ_anchor_captain: { nameVi: 'Anchor Captain', color: '#7cc4d8' },
  champ_hollow_captain: { nameVi: 'Hollow Captain', color: '#e2704a' },
  champ_patchwork_guardian: { nameVi: 'Patchwork Guardian', color: '#d6a8ff' },
  champ_undying_lantern: { nameVi: 'Undying Lantern', color: '#ffe6a8' },
};

export type StoryEnding = 'release' | 'share';

export type StoryTrigger =
  | { kind: 'start' }
  | { kind: 'enter'; mapId: RealmMapId }
  | { kind: 'pre_boss'; bossId: string }
  | { kind: 'post_boss'; bossId: string }
  /** sau khi hạ một Gác Cổng */
  | { kind: 'after_gk'; gkId: string }
  /** lần đầu vào một khu hoang hoặc hầm */
  | { kind: 'zone'; zoneId: string }
  /** trước và sau khi đánh Quán Quân của hầm */
  | { kind: 'pre_champion'; championId: string }
  | { kind: 'after_champion'; championId: string }
  /** nghỉ bên đài lửa của vùng sau khi đã hạ Trùm (cờ `lit:<mapId>`) */
  | { kind: 'lit'; mapId: RealmMapId }
  /** người chơi đã chọn kết (cờ `ending`) */
  | { kind: 'ending'; value: StoryEnding };

export interface StoryLine {
  speaker: string;
  text: string;
  /** shake: rung nhẹ · hush: chậm, lặng · warm: ánh lửa ấm */
  fx?: 'shake' | 'hush' | 'warm';
  when?: StoryCond;
}

export interface StoryScene {
  sceneId: string;
  chapter: number;
  /** thẻ tiêu đề hiện ở đầu cảnh */
  titleVi: string;
  subtitleVi?: string;
  trigger: StoryTrigger;
  bgMapId: RealmMapId;
  mood: 'dawn' | 'day' | 'dusk' | 'night' | 'void' | 'aurora';
  lines: readonly StoryLine[];
  /** cảnh kết: hiện danh đề sau cùng */
  credits?: boolean;
}

export const EXPEDITION_STORY: readonly StoryScene[] = [...STORY_SCENES, ...ZONE_SCENES];

export const EXPEDITION_STORY_BY_ID: Readonly<Record<string, StoryScene>> = Object.fromEntries(
  EXPEDITION_STORY.map((s) => [s.sceneId, s]),
);

export function storySceneIdFor(t: StoryTrigger): string {
  switch (t.kind) {
    case 'start':
      return 'prologue';
    case 'enter':
      return `enter:${t.mapId}`;
    case 'pre_boss':
      return `pre_boss:${t.bossId}`;
    case 'post_boss':
      return `post_boss:${t.bossId}`;
    case 'after_gk':
      return `gk:${t.gkId}`;
    case 'zone':
      return `zone:${t.zoneId}`;
    case 'pre_champion':
      return `pre_champion:${t.championId}`;
    case 'after_champion':
      return `after_champion:${t.championId}`;
    case 'lit':
      return `camp:${t.mapId}`;
    case 'ending':
      return `ending:${t.value}`;
  }
}

export function storySceneFor(t: StoryTrigger): StoryScene | undefined {
  return EXPEDITION_STORY_BY_ID[storySceneIdFor(t)];
}

/** Cờ đánh dấu đài lửa của vùng đã được thắp lại. */
export const litFlag = (mapId: string): string => `lit:${mapId}`;
/** Cờ lưu cái kết đã chọn: 'release' hoặc 'share'. */
export const ENDING_FLAG = 'ending';

export function storyEndingOf(profile: ExpeditionProfile): StoryEnding | null {
  const v = profile.flags?.[ENDING_FLAG];
  return v === 'release' || v === 'share' ? v : null;
}

/** Quán Quân `<zoneId>_champion` ở khu nào. */
export const championZoneOf = (championId: string): string => championId.replace(/_champion$/, '');

/** Cảnh này đã được phép xem theo tiến độ chưa (máy chủ dùng để chặn ghi nhận bừa, sổ Hành Trình dùng để cho xem lại). */
export function storySceneAllowed(profile: ExpeditionProfile, scene: StoryScene): boolean {
  const t = scene.trigger;
  switch (t.kind) {
    case 'start':
      return true;
    case 'enter':
      return profile.unlockedMaps.includes(t.mapId);
    case 'pre_boss': {
      const realm = Object.values(EXPEDITION_REALMS_BY_ID).find((r) => r.bossAltar.bossId === t.bossId);
      return Boolean(realm) && realm!.gatekeeperIds.every((id) => profile.clearedGatekeepers.includes(id));
    }
    case 'post_boss':
      return profile.clearedBosses.includes(t.bossId);
    case 'after_gk':
      return profile.clearedGatekeepers.includes(t.gkId);
    case 'zone':
      return (profile.visitedZones ?? []).includes(t.zoneId);
    case 'pre_champion':
      return (profile.visitedZones ?? []).includes(championZoneOf(t.championId));
    case 'after_champion':
      return (profile.clearedChampions ?? []).includes(t.championId);
    case 'lit':
      return profile.flags?.[litFlag(t.mapId)] === true;
    case 'ending':
      return storyEndingOf(profile) === t.value;
  }
}

/**
 * Cảnh kế tiếp cần phát khi người chơi đang đứng trên bản đồ, theo đúng thứ tự kể chuyện.
 * Cảnh sau Gác Cổng chỉ tự phát khi Trùm vùng đó chưa hạ, để người chơi cũ không bị dồn cảnh (vẫn xem lại được trong sổ).
 */
export function nextStoryScene(profile: ExpeditionProfile, mapId: RealmMapId): StoryScene | undefined {
  const realm = EXPEDITION_REALMS_BY_ID[mapId];
  if (!realm) return undefined;
  const seen = new Set(profile.storySeen ?? []);
  const bossId = realm.bossAltar.bossId;
  const ending = storyEndingOf(profile);
  const zoneId = profile.currentMapId === mapId ? profile.currentZoneId : undefined;
  const order: StoryTrigger[] = [
    { kind: 'start' },
    { kind: 'enter', mapId },
    ...(profile.clearedBosses.includes(bossId) ? [] : realm.gatekeeperIds.map((gkId) => ({ kind: 'after_gk', gkId }) as const)),
    ...(zoneId ? [{ kind: 'zone', zoneId } as const] : []),
    { kind: 'after_champion', championId: `${mapId}-dungeon_champion` },
    { kind: 'post_boss', bossId },
    { kind: 'lit', mapId },
    ...(ending ? [{ kind: 'ending', value: ending } as const] : []),
  ];
  for (const t of order) {
    const scene = storySceneFor(t);
    if (scene && !seen.has(scene.sceneId) && storySceneAllowed(profile, scene)) return scene;
  }
  return undefined;
}

/** Những dòng thoại thật sự hiện ra với hồ sơ này (bỏ lời của anh hùng không có trong đội, nhánh chưa chọn). */
export function visibleStoryLines(scene: StoryScene, profile: ExpeditionProfile | null | undefined): StoryLine[] {
  return scene.lines.filter((line) => !line.when || (profile ? meetsCond(profile, line.when) : false));
}

export const STORY_CHAPTERS: readonly { chapter: number; titleVi: string }[] = [
  { chapter: 0, titleVi: 'Mở Đầu · Ngọn Lửa Cuối' },
  { chapter: 1, titleVi: 'Chương I · Cây Ôm Lửa' },
  { chapter: 2, titleVi: 'Chương II · Người Tới Muộn' },
  { chapter: 3, titleVi: 'Chương III · Đêm Lặp Lại' },
  { chapter: 4, titleVi: 'Chương IV · Đèn Dưới Đáy' },
  { chapter: 5, titleVi: 'Chương V · Lửa Có Tên' },
  { chapter: 6, titleVi: 'Chương VI · Lời Ru' },
  { chapter: 7, titleVi: 'Chương VII · Nơi Cất Tiếng Người' },
  { chapter: 8, titleVi: 'Hồi Kết · Lửa Quê' },
];
