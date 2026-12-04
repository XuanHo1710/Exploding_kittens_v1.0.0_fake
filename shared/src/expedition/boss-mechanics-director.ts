/**
 * Bộ não ra đòn chung của Đại Trùm và Quán Quân.
 *
 * - Chọn đòn theo tình huống: pha, hồi chiêu, điều kiện riêng, không lặp một đòn hai lượt liền.
 * - Đọc cách chơi: người chơi hay đỡ thì ra đòn nhử, hay né (chạy) thì ra đòn đuổi, hay trúng thì bớt đòn nặng.
 * - Chuỗi chiêu: đòn này trúng (hoặc hụt) thì đòn kế là gì, do `follow` quyết định.
 * - Chiêu cuối: một lượt gồng (`gatherUltimate`), cả đội có một vòng để phá.
 *
 * Tất định: chỉ dùng rng được truyền vào. Trạng thái nằm trong `unit.mech`:
 *   n (số đòn đã tung), u:<id> (lần dùng gần nhất), last, q (hàng đợi chuỗi chiêu), hb:p|d|h (thói quen), o:p|d|h (kết quả đòn vừa rồi), ult.
 */

import type { EncounterMechanic, HookCtx, MechHud } from './combat-hooks';
import { C, baseMoveId, furyOf, mechNum, mechStr, setMech, tag, withFinisher } from './boss-mechanics-kit';
import type { Mulberry32 } from './rng';
import type { BattleSessionState, CombatantRuntime, EnemyMovePattern } from './types';

export type TacticTag = 'feint' | 'chase' | 'heavy' | 'wide' | 'quick';

export interface Tactic {
  /** moveId gốc */
  id: string;
  /** dùng được từ pha nào tới pha nào */
  from?: number;
  to?: number;
  w: number;
  /** phải cách ít nhất chừng này đòn mới dùng lại (mặc định 2) */
  cd?: number;
  tag?: TacticTag;
  when?(session: BattleSessionState, self: CombatantRuntime): boolean;
}

export interface Outcome { parry: number; dodge: number; hit: number; counter: number }

export interface Script {
  tactics: readonly Tactic[];
  /** chuỗi chiêu: trả về các đòn kế tiếp sau đòn vừa tung */
  follow?(ctx: HookCtx, self: CombatantRuntime, moveId: string, out: Outcome): readonly string[] | undefined;
  /** đòn mở màn của pha */
  opener?: Readonly<Partial<Record<number, readonly string[]>>>;
}

// ---------------------------------------------------------------- thói quen người chơi

export type Habit = 'parry' | 'dodge' | 'hit' | '';
/** phải thấy ít nhất chừng này nhịp mới dám đoán */
const HABIT_MIN = 4;

export function habitOf(self: CombatantRuntime): Habit {
  const p = mechNum(self, 'hb:p');
  const d = mechNum(self, 'hb:d');
  const h = mechNum(self, 'hb:h');
  const all = p + d + h;
  if (all < HABIT_MIN) return '';
  if (p * 2 >= all) return 'parry';
  if (d * 2 >= all) return 'dodge';
  return h * 5 >= all * 3 ? 'hit' : '';
}

const HABIT_WEIGHT: Record<Exclude<Habit, ''>, Partial<Record<TacticTag, number>>> = {
  parry: { feint: 3, heavy: 1.3 },
  dodge: { chase: 3, wide: 1.6 },
  hit: { heavy: 0.5, feint: 0.6, quick: 1.4 },
};

function note(self: CombatantRuntime, kind: 'p' | 'd' | 'h' | 'c'): void {
  const slot = kind === 'c' ? 'p' : kind;
  setMech(self, `hb:${slot}`, mechNum(self, `hb:${slot}`) + 1);
  setMech(self, `o:${kind}`, mechNum(self, `o:${kind}`) + 1);
}

export function outcomeOf(self: CombatantRuntime): Outcome {
  return { parry: mechNum(self, 'o:p'), dodge: mechNum(self, 'o:d'), hit: mechNum(self, 'o:h'), counter: mechNum(self, 'o:c') };
}

/** Dòng HUD cho người chơi biết địch đang để ý điều gì. */
export function habitHud(self: CombatantRuntime): MechHud[] {
  const h = habitOf(self);
  if (h === 'parry') return [tag('Nó để ý', 'bạn hay đỡ', C.gray, 'Coi chừng đòn nhử: chờ nhịp thật rồi hãy đỡ.')];
  if (h === 'dodge') return [tag('Nó để ý', 'bạn hay né', C.gray, 'Coi chừng đòn đuổi: thử đứng lại mà đỡ.')];
  return [];
}

// ---------------------------------------------------------------- chọn đòn

function queueOf(self: CombatantRuntime): string[] {
  const q = self.mech?.q;
  return Array.isArray(q) ? q.filter((x): x is string => typeof x === 'string') : [];
}

export function setQueue(self: CombatantRuntime, ids: readonly string[]): void {
  setMech(self, 'q', [...ids]);
}

/** Bỏ một đòn khỏi hàng đợi khi nó không còn làm được nữa. */
export function dropQueued(self: CombatantRuntime, id: string): void {
  const q = queueOf(self);
  if (q.includes(id)) setQueue(self, q.filter((x) => x !== id));
}

/** Đã dùng đòn `id` cách đây bao nhiêu đòn (chưa dùng = rất lâu). */
export function movesSince(self: CombatantRuntime, id: string): number {
  const used = mechNum(self, `u:${id}`, -1);
  return used < 0 ? 999 : mechNum(self, 'n') - used;
}

/** Chọn id đòn kế. Thuần: không sửa trạng thái. */
export function pickTactic(session: BattleSessionState, self: CombatantRuntime, rng: Mulberry32, script: Script): string {
  const queued = queueOf(self)[0];
  if (queued) return queued;
  const inPhase = script.tactics.filter((t) => self.phaseIndex >= (t.from ?? 1) && self.phaseIndex <= (t.to ?? 9) && (t.when?.(session, self) ?? true));
  const last = mechStr(self, 'last');
  const fresh = inPhase.filter((t) => t.id !== last && movesSince(self, t.id) >= (t.cd ?? 2));
  const pool = fresh.length ? fresh : inPhase.filter((t) => t.id !== last);
  const list = pool.length ? pool : inPhase;
  const habit = habitOf(self);
  const weigh = (t: Tactic): number => t.w * (habit && t.tag ? HABIT_WEIGHT[habit][t.tag] ?? 1 : 1);
  let r = rng.next() * list.reduce((s, t) => s + weigh(t), 0);
  for (const t of list) {
    r -= weigh(t);
    if (r < 0) return t.id;
  }
  return list[list.length - 1].id;
}

/** Nối nhát Tuyệt Kỹ cuối đòn (vùng III trở đi, cách một đòn một lần). Đòn quá dài thì thôi. */
export function finishSometimes(session: BattleSessionState, m: EnemyMovePattern, aoe: boolean): EnemyMovePattern {
  const last = m.hitBeatsMs[m.hitBeatsMs.length - 1] ?? 9999;
  if (session.bossMoveCursor % 2 === 0 || last > 1950 || m.hitBeatsMs.length > 4) return m;
  return withFinisher(m, aoe);
}

// ---------------------------------------------------------------- chiêu cuối

/** Đang gồng chiêu cuối: lượt sau tung. */
export function ultimatePending(self: CombatantRuntime): boolean {
  return mechNum(self, 'ult') > 0;
}

/**
 * Tới lúc gọi chiêu cuối chưa? Lần đầu của trận luôn được gọi (kể cả đang nổi giận), để ai tới pha cuối cũng thấy.
 * Những lần sau phải cách ít nhất `cd` đòn và Trùm chưa nổi giận.
 */
export function ultimateDue(self: CombatantRuntime, callId: string, cd: number, step = 1): boolean {
  if (mechNum(self, 'step') < step) return false;
  const since = movesSince(self, callId);
  return since >= 999 || (since >= cd && furyOf(self) === 0);
}

/**
 * Bắt đầu gồng: dời lượt của Trùm ra đủ để mỗi Anh Hùng còn sống có khoảng một lượt mà phá.
 * Gọi trong onMove của đòn `*_call`. (withFury kéo sớm nửa vòng cho đòn không đánh, ở đây bù lại.)
 */
export function gatherUltimate(ctx: HookCtx, self: CombatantRuntime): void {
  setMech(self, 'ult', 1);
  const party = ctx.api.party();
  if (!party.length) return;
  const heroLap = 10000 / (party.reduce((s, h) => s + h.spd, 0) / party.length);
  const bossLap = 10000 / Math.max(1, self.spd);
  ctx.api.shiftTurn(self, Math.max(0, heroLap * 0.8 / bossLap - 1) + 0.5);
}

export function dropUltimate(self: CombatantRuntime): void {
  setMech(self, 'ult', 0);
}

/** Giữ `n` nhịp đầu của đòn, lực giảm theo phần nhịp bị bỏ. */
export function trimBeats(m: EnemyMovePattern, n: number, telegraphVi?: string): EnemyMovePattern {
  const keep = Math.max(1, Math.min(m.hitBeatsMs.length, n));
  if (keep === m.hitBeatsMs.length) return m;
  return { ...m, hitBeatsMs: m.hitBeatsMs.slice(0, keep), powerMult: +((m.powerMult * keep) / m.hitBeatsMs.length).toFixed(2), telegraphVi: telegraphVi ?? m.telegraphVi };
}

// ---------------------------------------------------------------- gắn vào cơ chế

/** Gắn bộ não ra đòn vào một cơ chế. `planMove` của cơ chế vẫn quyết định, gọi `pickTactic` khi không có đòn bắt buộc. */
export function withScript(script: Script, mech: EncounterMechanic): EncounterMechanic {
  return {
    ...mech,
    hud: (session, self) => [...(mech.hud?.(session, self) ?? []), ...habitHud(self)],
    onMove(ctx, self, move, targets) {
      const id = baseMoveId(move.moveId);
      const n = mechNum(self, 'n') + 1;
      setMech(self, 'n', n);
      setMech(self, `u:${id}`, n);
      setMech(self, 'last', id);
      const q = queueOf(self);
      if (q[0] === id) setQueue(self, q.slice(1));
      for (const k of ['p', 'd', 'h', 'c'] as const) setMech(self, `o:${k}`, 0);
      for (const k of ['p', 'd', 'h'] as const) setMech(self, `hb:${k}`, Math.floor(mechNum(self, `hb:${k}`) * 0.75));
      mech.onMove?.(ctx, self, move, targets);
    },
    onParried(ctx, self, hero, beatIdx, move) {
      note(self, 'p');
      mech.onParried?.(ctx, self, hero, beatIdx, move);
    },
    onDodged(ctx, self, hero, beatIdx, move) {
      note(self, 'd');
      mech.onDodged?.(ctx, self, hero, beatIdx, move);
    },
    onLanded(ctx, self, hero, dealt, move) {
      note(self, 'h');
      mech.onLanded?.(ctx, self, hero, dealt, move);
    },
    onCountered(ctx, self, hero, move) {
      note(self, 'c');
      mech.onCountered?.(ctx, self, hero, move);
    },
    onStaggered(ctx, self, by) {
      setQueue(self, []);
      mech.onStaggered?.(ctx, self, by);
    },
    onPhase(ctx, self, phaseIndex) {
      dropUltimate(self);
      setQueue(self, script.opener?.[phaseIndex] ?? []);
      mech.onPhase?.(ctx, self, phaseIndex);
    },
    onTurnEnd(ctx, self) {
      mech.onTurnEnd?.(ctx, self);
      if (!self.alive || self.staggerTurns > 0 || queueOf(self).length) return;
      const next = script.follow?.(ctx, self, mechStr(self, 'last'), outcomeOf(self));
      if (next?.length) setQueue(self, next);
    },
  };
}
