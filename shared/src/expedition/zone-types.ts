/**
 * Kiểu dữ liệu chung của đợt 012: khu vực mới (zone), câu đố, và đòn thời gian thực. Điều phối giữ file này.
 */

import type { RealmMapId, RealmMapSpec } from './types';

/** 'wilds' = vùng hoang rộng; 'dungeon' = hầm nhiều phòng, có câu đố và một Quán Quân canh cuối hầm. */
export type ZoneKind = 'wilds' | 'dungeon';

export interface ZonePortalSpec {
  portalId: string;
  x: number;
  y: number;
  /** id vùng gốc (RealmMapId) hoặc zoneId */
  to: string;
  /** portalId bên kia; người chơi đứng cạnh cổng đó khi sang */
  toPortalId: string;
  labelVi: string;
  requiresGatekeepers?: readonly string[];
  /** mở khi đã giải các câu đố này */
  requiresPuzzles?: readonly string[];
  /** mở khi đã hạ Quán Quân này */
  requiresChampion?: string;
}

export interface ZoneSpec {
  zoneId: string;
  kind: ZoneKind;
  mapId: RealmMapId;
  nameVi: string;
  subtitleVi: string;
  /** cùng dạng với vùng gốc, để mã đi lại dùng chung; spec.zoneId = zoneId, gatekeeperIds rỗng */
  spec: RealmMapSpec;
  portals: readonly ZonePortalSpec[];
  /** ô đứng của từng đàn quái trong khu */
  wildSpots: readonly { x: number; y: number; elite?: boolean; requiresPuzzles?: readonly string[] }[];
  champion?: { championId: string; x: number; y: number; requiresPuzzles?: readonly string[] };
  puzzles: readonly PuzzleSpec[];
  /** thứ tự mốc của đường chính, để đo thời gian chơi */
  mainPath: readonly { x: number; y: number; labelVi: string }[];
}

export type PuzzleKind =
  | 'push_blocks' | 'light_beam' | 'pressure_plates' | 'rune_memory' | 'lights_out' | 'ice_slide'
  | 'water_valves' | 'echo_melody' | 'constellation' | 'rotating_path' | 'wind_channels' | 'balance_weights'
  | 'crystal_switch' | 'statue_gaze' | 'rune_cube';

export interface PuzzleSpec {
  puzzleId: string;
  zoneId: string;
  kind: PuzzleKind;
  x: number;
  y: number;
  /** mức 1..5 */
  level: number;
  titleVi: string;
  hintVi: string;
  /** hạt giống sinh đề; cùng seed luôn cùng đề và chắc chắn giải được */
  seed: number;
  /** giải xong thì mở: các ô chặn này biến thành đi được */
  opensTiles?: readonly (readonly [number, number])[];
  rewardSeal?: number;
  rewardCrystal?: number;
  optional?: boolean;
  /** câu đố phải giải trước mới tới được bệ này */
  requiresPuzzles?: readonly string[];
}

/** Nước đi người chơi gửi lên; máy chủ phát lại để tự kết luận đúng hay sai. */
export interface PuzzleAttempt { puzzleId: string; moves: readonly number[] }

// ------------------------------------------------------------------ đòn thời gian thực

/** Cách trả lời một hiểm hoạ. */
export type HazardAnswer = 'move' | 'jump' | 'dash' | 'parry' | 'counter';

/**
 * Một hiểm hoạ trên sân, gắn với đúng một nhịp (`beat`) của đòn. Né được thì nhịp đó là 'dodge' hoặc 'parry', trúng thì 'hit'.
 * Toạ độ theo hệ sân người chơi: x -1..1 (trái sang phải), z -1..1 (xa tới gần), người chơi đứng giữa (0, 0).
 */
export interface Hazard {
  beat: number;
  shape: 'circle' | 'line' | 'cone' | 'ring' | 'sweep' | 'projectile' | 'wall' | 'safe_zone' | 'chase' | 'grid' | 'shockwave' | 'beam';
  /** báo trước bao lâu (ms) trước nhịp */
  warnMs: number;
  x?: number;
  z?: number;
  /** nhắm vào chỗ người chơi đứng lúc bắt đầu báo */
  aimed?: boolean;
  radius?: number;
  width?: number;
  /** hướng, độ */
  angle?: number;
  /** tốc độ đạn / sóng, đơn vị sân mỗi giây */
  speed?: number;
  /** quét từ góc này tới góc kia */
  sweepTo?: number;
  count?: number;
  answers: readonly HazardAnswer[];
  /** id hiệu ứng pixelfx cho báo đòn và lúc nổ */
  warnFx?: string;
  hitFx?: string;
}

export interface RealtimePattern {
  moveId: string;
  hazards: readonly Hazard[];
  /** đòn chỉ có ở pha này trở đi */
  fromPhase?: number;
}

/** Loạn Đả: khi địch bị Phá Thế, người chơi tự do tấn công trong `ms`. Điểm 0..100, máy chủ kẹp lại. */
export interface AssaultResult { score: number; hits: number; ms: number }
