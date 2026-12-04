/**
 * Hợp đồng giữa engine trận đấu và các cơ chế riêng.
 *
 * - `HeroKit` (hero-kits.ts): lối đánh riêng của từng Anh Hùng.
 * - `EncounterMechanic` (boss-mechanics.ts): cơ chế riêng của Trùm, Gác Cổng, quái.
 *
 * Luật bắt buộc:
 * - Tất định: chỉ dùng `ctx.rng`, không dùng Math.random / Date.now. Client và server phải ra cùng kết quả.
 * - Trạng thái chỉ nằm ở `unit.kit`, `unit.mech`, `session.arena` và là JSON thuần (phiên trận bị structuredClone / lưu Redis).
 * - `planMove`, `choices`, `hud`, `shape`, `apCostDelta` KHÔNG được sửa trạng thái (được gọi nhiều lần).
 *
 * Thứ tự trong một lượt Anh Hùng (`executeTurnAction`):
 *   kiểm tra lệnh (sai thì ném lỗi, CHƯA sửa gì) → trạng thái đầu lượt (hồi máu, cháy, chảy máu) → onTurnStart
 *   → planCast → [planHit → sát thương → onHit] từng nhịp, từng mục tiêu → hiệu ứng chiêu → afterCast → onAllyCast của đồng đội
 *   → onHeroCast của địch → onTurnEnd → báo người ngã (onFall, onAllyFall, onEnemyFall) → đổi giai đoạn Trùm → xét thắng thua.
 * Menu chiêu hiện TRƯỚC onTurnStart, nên thứ làm đổi lựa chọn của người chơi phải đổi ở onTurnEnd.
 * Thứ tự khi trúng một nhịp đòn của địch:
 *   planOutgoing (địch) → planAllyIncoming (đồng đội đỡ thay) → planIncoming (người chịu, nếu chưa ai đỡ thay) → mất máu → onLanded (địch) → onHurt → onAllyHurt.
 * `api.damage` lên Anh Hùng cũng gọi onHurt / onAllyHurt, nhưng không lồng nhau quá một tầng cho mỗi người.
 */

import type { Affinity, SkillEffect, StatusId } from './combat-rules';
import type { Mulberry32 } from './rng';
import type {
  BattleSessionState,
  CombatSkillDefinition,
  CombatantRuntime,
  DefenseGrade,
  ElementType,
  EnemyMovePattern,
  EnemyUnitTemplate,
  MechValue,
  SkillHitBeat,
  TimedHitGrade,
} from './types';
import type { TurnResolutionEvent } from './battle-engine';

// ---------------------------------------------------------------- API engine cấp cho cơ chế

export interface EngineApi {
  stacks(u: CombatantRuntime, id: StatusId): number;
  effAtk(u: CombatantRuntime): number;
  effDef(u: CombatantRuntime): number;
  party(): CombatantRuntime[];
  enemies(): CombatantRuntime[];
  /** Gây sát thương thẳng (đã tính xong). Trả về lượng thật sự mất máu. Tự phát sự kiện `kit_hit`. */
  damage(target: CombatantRuntime, amount: number, source: CombatantRuntime, label?: string): number;
  heal(target: CombatantRuntime, amount: number, source: CombatantRuntime): number;
  shield(target: CombatantRuntime, amount: number, source: CombatantRuntime): void;
  status(target: CombatantRuntime, id: StatusId, stacks: number, turns: number, source: CombatantRuntime): boolean;
  removeStatus(target: CombatantRuntime, id: StatusId): void;
  cleanse(target: CombatantRuntime, source: CombatantRuntime): void;
  addAp(u: CombatantRuntime, n: number): void;
  /** Cộng `n` đơn vị nguồn lực riêng của Anh Hùng (bùa, cây kỹ năng, trang bị). Mỗi kit tự quy đổi trong `onCharge`. */
  addCharge(u: CombatantRuntime, n: number): void;
  /** Cộng điểm Phá Thế; đầy thanh thì Choáng luôn. */
  addBreak(target: CombatantRuntime, n: number, source: CombatantRuntime): void;
  stagger(target: CombatantRuntime, source: CombatantRuntime): void;
  /** Đẩy lùi (+) hoặc kéo tới (−) lượt kế tiếp, tính theo phần của một vòng (0.5 = nửa vòng). */
  shiftTurn(u: CombatantRuntime, rounds: number): void;
  /** Triệu hồi địch mới. Tối đa 5 địch còn sống; quá thì trả về undefined. */
  summon(template: EnemyUnitTemplate, by: CombatantRuntime, opts?: { hpRatio?: number; countsForVictory?: boolean }): CombatantRuntime | undefined;
  /** Phát sự kiện hiển thị: client vẽ chữ nổi `labelVi` lên `target`, `fx` là khoá hiệu ứng. */
  emit(actor: CombatantRuntime, target: CombatantRuntime, labelVi: string, fx?: string, amount?: number): void;
}

export interface HookCtx {
  session: BattleSessionState;
  events: TurnResolutionEvent[];
  rng: Mulberry32;
  api: EngineApi;
}

// ---------------------------------------------------------------- hiển thị trên HUD

/** Thứ engine trả cho HUD vẽ. HUD không cần biết cơ chế bên trong. */
export interface MechHud {
  /** tên nguồn lực / cơ chế */
  nameVi: string;
  kind: 'pips' | 'bar' | 'stance' | 'sequence' | 'note';
  value?: number;
  max?: number;
  /** stance: nhãn thế hiện tại; sequence: danh sách biểu tượng / chữ ngắn */
  label?: string;
  items?: readonly string[];
  color: string;
  hintVi?: string;
  /** đã đầy / sẵn sàng: HUD làm nổi bật */
  ready?: boolean;
  /** nguy hiểm: HUD tô cảnh báo */
  danger?: boolean;
}

// ---------------------------------------------------------------- Anh Hùng

/**
 * Cách người chơi bấm khi ra đòn. Chỉ THƯỞNG khi làm tốt (perfect), không bao giờ phạt dưới mức "good" khi tắt trong Cài đặt.
 * - rhythm: bấm theo từng nhịp đánh (trong lúc ra đòn)
 * - hold_release: giữ rồi thả đúng vùng sáng (cung, súng)
 * - charge: giữ lâu dần nặng tay, quá tay thì hụt (búa, đại kiếm)
 * - sequence: bấm chuỗi hướng hiện trên màn hình (múa đao, võ)
 * - sweep: kim quét qua cung tròn, bấm khi vào vùng (lưỡi hái, roi)
 * - paint: vạch nét theo mẫu bằng phím hướng (cọ)
 * - melody: bấm nốt theo làn (nhạc cụ)
 * - draw: chờ tín hiệu rồi bấm thật nhanh (rút kiếm)
 * - alternate: bấm luân phiên hai phím (song đao, liên kích)
 * - balance: giữ con trỏ trong vùng đang trôi (khiên, trượng)
 * - tide: bấm đúng đỉnh sóng đang dâng
 * - overheat: giữ để tăng nhiệt, dừng sát vạch đỏ mà không vượt
 * - clock: bấm khi hai kim đồng hồ trùng nhau
 */
export type AttackCommandType =
  | 'rhythm' | 'hold_release' | 'charge' | 'sequence' | 'sweep' | 'paint' | 'melody' | 'draw' | 'alternate' | 'balance'
  | 'tide' | 'overheat' | 'clock';

export interface AttackCommandSpec {
  type: AttackCommandType;
  /** 'before': chơi xong rồi mới ra đòn. 'during': chơi trong lúc nhân vật đang đánh, theo nhịp đòn. */
  timing: 'before' | 'during';
  nameVi: string;
  howVi: string;
  /** tham số riêng của từng loại (độ khó, số bước, bề rộng vùng…) */
  params?: Readonly<Record<string, number | string>>;
}

export interface KitChoice {
  id: string;
  nameVi: string;
  descVi: string;
  color?: string;
  disabled?: boolean;
}

export interface CastPlan {
  skill: CombatSkillDefinition;
  element: ElementType;
  power: number;
  brk: number;
  hits: SkillHitBeat[];
  effects: SkillEffect[];
  grades: TimedHitGrade[];
  choice?: string;
  /** lượng nguồn lực riêng kit vừa tiêu cho chiêu này (kit tự ghi). > 0 thì engine phát `charge_burst` cho client vẽ bùng nổ. */
  burst: number;
  /** đánh lan thêm sang mọi địch khác với hệ số này (0 = không) */
  cleave: number;
  /** đổi phạm vi mục tiêu */
  targetScope: CombatSkillDefinition['targetScope'];
  /** hành động ngay lần nữa sau chiêu này (engine giới hạn 1 lần liên tiếp) */
  keepTurn: boolean;
  /** nhân hồi máu / giáp */
  support: number;
}

export interface HitPlan {
  beatIdx: number;
  grade: TimedHitGrade;
  affinity: Affinity;
  mult: number;
  critBonus: number;
  forceCrit: boolean;
  critDmgBonus: number;
  /** 0..1 phần giáp bỏ qua */
  pierce: number;
  /** sát thương cộng thẳng, không bị giáp trừ */
  flat: number;
  brkMult: number;
  /** bỏ qua khiên Phá Thế của Trùm */
  ignoreGuard?: boolean;
}

export interface HitResult {
  beatIdx: number;
  grade: TimedHitGrade;
  dealt: number;
  isCrit: boolean;
  affinity: Affinity;
  killed: boolean;
  broke: boolean;
}

export interface CastSummary {
  plan: CastPlan;
  targets: CombatantRuntime[];
  totalDealt: number;
  crits: number;
  perfects: number;
  kills: number;
  broke: boolean;
  supported: boolean;
  /** AP đã trả */
  apCost: number;
}

export interface IncomingPlan {
  mult: number;
  flat: number;
  beatIdx: number;
  grade: DefenseGrade;
  move: EnemyMovePattern;
  /** sát thương dự kiến trước khi nhân `mult` (đã trừ giáp) */
  base: number;
  /** đòn này không chạm được người chịu (đỡ thay, đánh vào bóng…): không mất máu, không gọi onHurt */
  negate?: boolean;
  negateLabelVi?: string;
}

/** Hình dạng thật của chiêu lúc này. Thuần: client gọi nhiều lần để vẽ menu và lấy nhịp đánh. */
export type SkillShape = Partial<Omit<CombatSkillDefinition, 'skillId' | 'heroId' | 'slotKind' | 'apCost'>> & {
  effects?: readonly SkillEffect[];
};

export interface HeroKit {
  heroId: string;
  /** tên lối đánh, hiện trong hồ sơ nhân vật */
  styleVi: string;
  descVi: string;
  /** cách bấm khi ra đòn; có thể khác theo kỹ năng */
  command?: AttackCommandSpec | ((skill: CombatSkillDefinition) => AttackCommandSpec | undefined);
  hud?(u: CombatantRuntime, session: BattleSessionState): MechHud[];
  /** lựa chọn phải chốt trước khi tung chiêu (màu, thế, nốt…). Rỗng = không có. */
  choices?(session: BattleSessionState, self: CombatantRuntime, skill: CombatSkillDefinition): KitChoice[];
  /** đổi hình dạng chiêu theo cơ chế (phạm vi, nhịp đánh, hồi máu…). Thuần, không sửa trạng thái. */
  shape?(self: CombatantRuntime, skill: CombatSkillDefinition, choice?: string): SkillShape | undefined;
  /** hệ số phản kích sau khi đỡ trọn chuỗi (mặc định 1.35) */
  riposteMult?: number;
  /** hệ số sát thương của nhịp 'perfect' (mặc định 1.25) */
  perfectMult?: number;
  /** hệ số khi đánh mục tiêu đang Choáng Phá Thế (mặc định 1.5) */
  staggerMult?: number;
  /** tốc độ cộng thẳng khi vào trận */
  speedBonus?: number;
  /** cộng / trừ AP của chiêu (trả về lượng thay đổi) */
  apCostDelta?(self: CombatantRuntime, skill: CombatSkillDefinition, choice?: string): number;

  onBattleStart?(ctx: HookCtx, self: CombatantRuntime): void;
  onTurnStart?(ctx: HookCtx, self: CombatantRuntime): void;
  planCast?(ctx: HookCtx, self: CombatantRuntime, plan: CastPlan): void;
  planHit?(ctx: HookCtx, self: CombatantRuntime, target: CombatantRuntime, hit: HitPlan, plan: CastPlan): void;
  onHit?(ctx: HookCtx, self: CombatantRuntime, target: CombatantRuntime, result: HitResult, plan: CastPlan): void;
  afterCast?(ctx: HookCtx, self: CombatantRuntime, summary: CastSummary): void;
  /** đồng đội khác vừa tung chiêu xong */
  onAllyCast?(ctx: HookCtx, self: CombatantRuntime, ally: CombatantRuntime, summary: CastSummary): void;
  /** nhận `n` đơn vị nguồn lực từ bùa / cây kỹ năng / trang bị */
  onCharge?(ctx: HookCtx, self: CombatantRuntime, n: number): void;
  onTurnEnd?(ctx: HookCtx, self: CombatantRuntime): void;

  onParry?(ctx: HookCtx, self: CombatantRuntime, attacker: CombatantRuntime, beatIdx: number): void;
  onDodge?(ctx: HookCtx, self: CombatantRuntime, attacker: CombatantRuntime, beatIdx: number): void;
  onCounter?(ctx: HookCtx, self: CombatantRuntime, attacker: CombatantRuntime): void;
  /** sau khi đỡ trọn cả chuỗi và phản kích */
  onRiposte?(ctx: HookCtx, self: CombatantRuntime, attacker: CombatantRuntime, dealt: number): void;
  planIncoming?(ctx: HookCtx, self: CombatantRuntime, attacker: CombatantRuntime, plan: IncomingPlan): void;
  /** đồng đội `ally` sắp trúng đòn. Đặt plan.negate để đỡ thay. */
  planAllyIncoming?(ctx: HookCtx, self: CombatantRuntime, ally: CombatantRuntime, attacker: CombatantRuntime, plan: IncomingPlan): void;
  /** mất máu thật. Cũng được gọi khi cơ chế địch gây sát thương qua api.damage. */
  onHurt?(ctx: HookCtx, self: CombatantRuntime, attacker: CombatantRuntime, dealt: number): void;
  onAllyHurt?(ctx: HookCtx, self: CombatantRuntime, ally: CombatantRuntime, attacker: CombatantRuntime, dealt: number): void;
  onAllyFall?(ctx: HookCtx, self: CombatantRuntime, ally: CombatantRuntime): void;
  onEnemyFall?(ctx: HookCtx, self: CombatantRuntime, enemy: CombatantRuntime, byMe: boolean): void;
  /** phần thưởng riêng khi người này cầm đầu Loạn Đả, hiện cho người chơi đọc */
  assaultVi?: string;
  /** vừa Loạn Đả xong lên `target`. `score` 0..100, `dealt` là sát thương thật */
  onAssault?(ctx: HookCtx, self: CombatantRuntime, target: CombatantRuntime, score: number, dealt: number): void;
  /** chính mình vừa ngã: xoá trạng thái không được giữ qua hồi sinh */
  onFall?(ctx: HookCtx, self: CombatantRuntime): void;
}

// ---------------------------------------------------------------- Địch

export interface EncounterMechanic {
  /** bossId / archetype Gác Cổng / monsterId */
  id: string;
  nameVi: string;
  /** cơ chế và cách hoá giải, hiện trong sổ tay */
  descVi: string;
  counterVi: string;
  hud?(session: BattleSessionState, self: CombatantRuntime): MechHud[];

  onBattleStart?(ctx: HookCtx, self: CombatantRuntime): void;
  /** Chọn đòn. undefined = để AI mặc định chọn. Không sửa trạng thái, không dùng ctx.rng của trận. */
  planMove?(session: BattleSessionState, self: CombatantRuntime, rng: Mulberry32): EnemyMovePattern | undefined;
  onTurnStart?(ctx: HookCtx, self: CombatantRuntime): void;
  /** gọi khi đòn đã chốt và sắp tung; có thể dùng cho đòn không gây sát thương (triệu hồi, đổi thế, lặn…) */
  onMove?(ctx: HookCtx, self: CombatantRuntime, move: EnemyMovePattern, targets: CombatantRuntime[]): void;
  planOutgoing?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, plan: IncomingPlan): void;
  onLanded?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, dealt: number, move: EnemyMovePattern): void;
  onParried?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, beatIdx: number, move: EnemyMovePattern): void;
  onDodged?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, beatIdx: number, move: EnemyMovePattern): void;
  onCountered?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, move: EnemyMovePattern): void;
  /** Anh Hùng sắp đánh trúng mình */
  planHitTaken?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, hit: HitPlan, plan: CastPlan): void;
  onHitTaken?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, result: HitResult, plan: CastPlan): void;
  onStaggered?(ctx: HookCtx, self: CombatantRuntime, by: CombatantRuntime): void;
  /** vừa bị Loạn Đả (đang Phá Thế) */
  onAssaulted?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, score: number, dealt: number): void;
  onPhase?(ctx: HookCtx, self: CombatantRuntime, phaseIndex: number): void;
  onAllyFall?(ctx: HookCtx, self: CombatantRuntime, fallen: CombatantRuntime): void;
  onHeroCast?(ctx: HookCtx, self: CombatantRuntime, hero: CombatantRuntime, summary: CastSummary): void;
  onTurnEnd?(ctx: HookCtx, self: CombatantRuntime): void;
}

// ---------------------------------------------------------------- tiện ích đọc / ghi trạng thái

export function kitNum(u: CombatantRuntime, key: string, fallback = 0): number {
  const v = u.kit?.[key];
  return typeof v === 'number' ? v : fallback;
}
export function kitStr(u: CombatantRuntime, key: string, fallback = ''): string {
  const v = u.kit?.[key];
  return typeof v === 'string' ? v : fallback;
}
export function setKit(u: CombatantRuntime, key: string, value: MechValue): void {
  (u.kit ??= {})[key] = value;
}
export function mechNum(u: CombatantRuntime, key: string, fallback = 0): number {
  const v = u.mech?.[key];
  return typeof v === 'number' ? v : fallback;
}
export function mechStr(u: CombatantRuntime, key: string, fallback = ''): string {
  const v = u.mech?.[key];
  return typeof v === 'string' ? v : fallback;
}
export function setMech(u: CombatantRuntime, key: string, value: MechValue): void {
  (u.mech ??= {})[key] = value;
}
export function arenaNum(s: BattleSessionState, key: string, fallback = 0): number {
  const v = s.arena?.[key];
  return typeof v === 'number' ? v : fallback;
}
export function setArena(s: BattleSessionState, key: string, value: MechValue): void {
  (s.arena ??= {})[key] = value;
}
