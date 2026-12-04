/**
 * Kiểu dữ liệu chung giữa các phần của trận đấu 3D. Điều phối giữ file này; mọi bên chỉ import.
 *
 *   agent 1  viết PixelFxLayer (pixelfx-player.ts)
 *   agent 2  viết vũ đạo Anh Hùng, agent 3 viết vũ đạo địch (ENEMY_CHOREO), cùng trả về FxCue và PoseCell
 *   agent 4, 5  vẽ sheet thứ hai (`-battle2.png`) theo POSE_ROWS_*
 *   agent 6  dựng sân khấu: đọc mọi thứ ở đây rồi vẽ
 */

/** Sheet trận: 'battle' là sheet cũ 6×6 (hoặc 6×4), 'battle2' là sheet nhiều tư thế mới. Cột luôn 0..5. */
export interface PoseCell { sheet: 'battle' | 'battle2'; row: number; frame: number }

/** Hàng của `units/heroes/<id>-battle2.png` (ô 192×192, 6 cột). */
export const POSE_ROWS_HERO = [
  'run', 'dash', 'jump', 'air_attack', 'attack_b', 'attack_c', 'heavy', 'cast_b',
  'guard', 'parry', 'dodge_side', 'roll', 'hurt_heavy', 'get_up', 'low_hp', 'victory',
] as const;
/** Hàng của `units/bosses/<id>-battle2.png` (ô 256×256, 6 cột). */
export const POSE_ROWS_BOSS = [
  'walk', 'dash', 'leap', 'slam', 'roar', 'windup_a', 'swing_a', 'windup_b', 'swing_b', 'special_a', 'special_a2',
  'special_b', 'special_b2', 'guard', 'grab', 'stagger', 'get_up', 'transform', 'transform2', 'enraged',
] as const;
/** Hàng của `units/gatekeepers|monsters|animals/<id>-battle2.png` (ô 192×192, 6 cột). */
export const POSE_ROWS_FOE = ['move', 'lunge', 'special', 'special_b', 'guard', 'stagger', 'taunt', 'enraged'] as const;

export type HeroPose = (typeof POSE_ROWS_HERO)[number];
export type BossPose = (typeof POSE_ROWS_BOSS)[number];
export type FoePose = (typeof POSE_ROWS_FOE)[number];

/** Nơi phát hiệu ứng. 'path' = bay từ người tung tới mục tiêu. */
export type FxAnchor = 'actor' | 'target' | 'targets' | 'ground_target' | 'ground_center' | 'path' | 'sky_target' | 'screen';

/** Lệnh phát một hiệu ứng pixelfx đã nướng sẵn. */
export interface FxCue {
  /** id trong vfx/pixelfx/index.json, ví dụ 'fire/meteor', 'astral-bosses/vulcan-forge-rain' */
  fx: string;
  at: FxAnchor;
  /** ms so với nhịp / mốc gọi */
  delayMs?: number;
  scale?: number;
  flip?: boolean;
  angle?: number;
  /** cao độ so với mặt đất, đơn vị thế giới */
  height?: number;
  /** lệch ngang / sâu so với điểm neo */
  dx?: number;
  dz?: number;
  /** tốc độ phát, 1 = chuẩn */
  rate?: number;
  /** nằm bẹp trên mặt đất (vòng ấn, vết nứt) thay vì quay mặt về máy quay */
  flat?: boolean;
  /** lặp tới khi gọi stop (hào quang) */
  loopMs?: number;
  /** ưu tiên khi quá tải: 0 trang trí, 1 thường, 2 không được bỏ (báo đòn) */
  priority?: 0 | 1 | 2;
}

export interface FxHandle { stop(): void }

export interface FoeChoreoTime {
  now: number;
  /** ms so với nhịp đầu tiên (âm = trước nhịp) */
  rel: number;
  beatT: readonly number[];
  dir: number;
  phase: number;
  enraged: boolean;
}
export interface FoeChoreoPose {
  sx: number; sy: number; lift: number; tilt: number; push: number; spin: number; side?: number; alpha?: number; scale?: number;
  /** 0 = đứng ở nhà, 1 = áp sát mục tiêu (chỗ dừng của lunge cũ), > 1 = xuyên qua, < 0 = lùi. Có trường này thì thay hẳn lunge cũ; `push`, `side` cộng thêm. */
  toward?: number;
}

/** Bóng phân thân cạnh người ra đòn (đơn vị thế giới so với chỗ đứng hiện tại; dx dương = về phía mục tiêu). */
export interface FoeClone { dx: number; dz: number; lift?: number; alpha: number; flip?: boolean; cell?: PoseCell }

/** Vũ đạo một đòn của địch. Thiếu thì sân khấu dùng cách cũ. */
export interface EnemyChoreo {
  pose?(t: FoeChoreoTime): FoeChoreoPose;
  cell?(t: FoeChoreoTime): PoseCell | undefined;
  /** báo đòn: gọi một lần khi bắt đầu lấy đà */
  windup?(): FxCue[];
  /** gọi mỗi ~60 ms trong lúc ra đòn */
  emit?(t: FoeChoreoTime): FxCue[];
  impact?(beat: number, count: number): FxCue[];
  finish?(): FxCue[];
  /** máy quay gợi ý: 'wide' thấy cả sân, 'low' ngước lên, 'close' sát mặt, 'orbit' lượn vòng */
  camera?: 'wide' | 'low' | 'close' | 'orbit';
  /** tối sân trong lúc ra đòn 0..1 */
  dim?: number;
  /** bóng phân thân (tuỳ chọn); sân khấu dùng kho ghost sẵn có để vẽ */
  clones?(t: FoeChoreoTime): readonly FoeClone[];
}
