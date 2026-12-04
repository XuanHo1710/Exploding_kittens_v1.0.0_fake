/**
 * Logic thuần cho icon của HUD trận (không React, không DOM), để test chạy thẳng trong node:
 *  - chọn icon kiểu đòn của quái và icon cách đáp trả (Đỡ / Né / Nhảy / Phản) cho đòn sắp đánh;
 *  - tính chiêu đã sẵn sàng chưa: vòng quét, số còn thiếu, vòng tích nộ của tuyệt kỹ, chiêu vừa đủ AP;
 *  - vị trí ô trong atlas ui/foe-move-icons.png (vẽ bởi tools/expedition/export_foe_move_icons.py).
 */

import foeAtlas from '../../../database-astral-expedition/ui/foe-move-icons.json';
// nạp thẳng luật chung (không qua ./shared để khỏi kéo theo bộ vẽ trận)
import { patternFor, type EnemyMovePattern } from '../../../shared/src';

export const FOE_MOVE_ATLAS = 'ui/foe-move-icons.png';

interface IconAtlas { cell: number; columns: number; rows: number; positions: Record<string, number[]> }
const ATLAS = foeAtlas as IconAtlas;

export type FoeAnswer = 'block' | 'dodge' | 'jump' | 'counter';
/** Thứ tự hiện trên băng báo đòn. */
export const FOE_ANSWERS: readonly FoeAnswer[] = ['block', 'dodge', 'jump', 'counter'];
export const FOE_ANSWER_LABEL_VI: Readonly<Record<FoeAnswer, string>> = { block: 'Đỡ', dodge: 'Né', jump: 'Nhảy', counter: 'Phản' };

export const FOE_MOVE_LABEL_VI: Readonly<Record<string, string>> = {
  lunge: 'Đâm tới', combo: 'Liên hoàn', leap: 'Nhảy bổ', feint: 'Đòn nhử', spin: 'Xoáy tròn', dash: 'Lao qua',
  projectile: 'Bắn', barrage: 'Mưa đạn', slam: 'Nện đất', burrow: 'Độn thổ', spit: 'Phun', roar: 'Gầm',
  charge: 'Húc', grab: 'Vồ', summon: 'Gọi bầy', special: 'Tuyệt Kỹ', special_aoe: 'Tuyệt Kỹ cả đội', unknown: 'Đòn lạ',
};

export function hasFoeIcon(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(ATLAS.positions, id);
}

/** Cỡ và vị trí nền CSS để hiện một ô của atlas (id lạ thì dùng ô `unknown`). */
export function foeIconPosition(id: string): { backgroundSize: string; backgroundPosition: string } {
  const [col, row] = ATLAS.positions[hasFoeIcon(id) ? id : 'unknown'] ?? [0, 0];
  const at = (i: number, n: number) => (n > 1 ? (i * 100) / (n - 1) : 0);
  return {
    backgroundSize: `${ATLAS.columns * 100}% ${ATLAS.rows * 100}%`,
    backgroundPosition: `${at(col, ATLAS.columns)}% ${at(row, ATLAS.rows)}%`,
  };
}

type MoveLike = Pick<EnemyMovePattern, 'hitBeatsMs' | 'targetScope' | 'beamStyle'> & Partial<Pick<EnemyMovePattern, 'moveId' | 'specialFrom' | 'isDelayedFeint'>> & { anim?: string };

/** Id icon kiểu đòn. Đòn không ghi kiểu thì đoán theo hình hiệu ứng; kiểu chưa có icon thì dùng `unknown`. */
export function foeMoveIconId(move: MoveLike): string {
  const n = move.hitBeatsMs.length;
  if (n > 0 && move.specialFrom !== undefined && move.specialFrom <= 0) return move.targetScope === 'all' ? 'special_aoe' : 'special';
  if (move.anim) return hasFoeIcon(move.anim) ? move.anim : 'unknown';
  let guess = 'unknown';
  if (!n) guess = move.targetScope === 'self' || move.targetScope === 'allies' ? 'roar' : 'unknown';
  else if (move.isDelayedFeint) guess = 'feint';
  else if (move.beamStyle === 'slash') guess = n >= 3 ? 'combo' : 'lunge';
  else if (move.beamStyle === 'ray') guess = n >= 3 ? 'barrage' : 'projectile';
  else if (move.beamStyle === 'meteor') guess = move.targetScope === 'all' ? 'slam' : 'leap';
  else if (move.beamStyle === 'wave') guess = 'spin';
  return hasFoeIcon(guess) ? guess : 'unknown';
}

export interface FoeCue {
  /** icon kiểu đòn */
  icon: string;
  labelVi: string;
  /** đòn có nhịp Tuyệt Kỹ phía sau (icon chính chưa phải Tuyệt Kỹ) */
  special?: 'special' | 'special_aoe';
  /** cách đáp trả được, theo thứ tự FOE_ANSWERS */
  answers: FoeAnswer[];
  /** lượt tụ lực: chưa đánh, Phá Thế để ngắt */
  charging: boolean;
}

const ANSWER_OF: Readonly<Record<string, FoeAnswer>> = { parry: 'block', move: 'dodge', dash: 'dodge', jump: 'jump', counter: 'counter' };

/**
 * Icon kiểu đòn và cách đáp trả cho một đòn sắp đánh.
 * - Né kiểu cũ (`classic`): nhịp thường luôn Đỡ hoặc Né được, nhịp Tuyệt Kỹ chỉ Phản.
 * - Chạy né: lấy đúng các cách trả lời của mẫu hiểm hoạ (`patternFor`), nhịp Tuyệt Kỹ chỉ Phản.
 */
export function foeCue(move: MoveLike, opts: { classic?: boolean; charging?: boolean } = {}): FoeCue {
  const n = move.hitBeatsMs.length;
  const icon = foeMoveIconId(move);
  const plain = Math.max(0, Math.min(n, move.specialFrom ?? n));
  const special = plain < n ? (move.targetScope === 'all' ? 'special_aoe' : 'special') : undefined;
  const set = new Set<FoeAnswer>();
  if (!opts.charging && n > 0) {
    if (plain > 0 && !opts.classic) {
      try {
        for (const h of patternFor(move as EnemyMovePattern).hazards) {
          if (h.beat >= plain) continue;
          for (const a of h.answers) if (ANSWER_OF[a]) set.add(ANSWER_OF[a]);
        }
      } catch {
        // đòn thiếu dữ liệu: coi như đòn thường
      }
    }
    if (plain > 0 && (opts.classic || !set.size)) { set.add('block'); set.add('dodge'); }
    if (special) set.add('counter');
  }
  return {
    icon,
    labelVi: FOE_MOVE_LABEL_VI[icon] ?? FOE_MOVE_LABEL_VI.unknown,
    special: special && icon !== special ? special : undefined,
    answers: FOE_ANSWERS.filter((a) => set.has(a)),
    charging: Boolean(opts.charging),
  };
}

// ---------------------------------------------------------------- chiêu của người chơi

export interface SkillReadiness {
  ready: boolean;
  /** 0..1: phần đã có. Vòng quét tối che phần còn lại. */
  fill: number;
  /** số hiện giữa icon khi chưa sẵn sàng: số giây hồi chiêu còn lại, hoặc số AP còn thiếu */
  wait: number;
  unit: 's' | 'ap' | '';
  labelVi: string;
}

const num = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);

/**
 * Chiêu đã dùng được chưa. Trận đánh theo lượt nên chiêu chờ AP (đánh thường để tích);
 * `cooldown` (mili giây) dùng khi một chiêu có hồi chiêu theo thời gian thật, lúc đó số ở giữa là số giây.
 */
export function skillReadiness(ap: number, cost: number, cooldown?: { leftMs: number; totalMs: number }): SkillReadiness {
  const have = num(ap);
  const need = num(cost);
  if (cooldown && num(cooldown.leftMs) > 0 && num(cooldown.totalMs) > 0) {
    const left = Math.min(cooldown.leftMs, cooldown.totalMs);
    const sec = Math.ceil(left / 1000);
    return { ready: false, fill: 1 - left / cooldown.totalMs, wait: sec, unit: 's', labelVi: `Đang hồi chiêu: còn ${sec} giây` };
  }
  if (have >= need) return { ready: true, fill: 1, wait: 0, unit: '', labelVi: need > 0 ? `Sẵn sàng, tốn ${need} AP` : 'Sẵn sàng' };
  const missing = Math.ceil(need - have);
  return { ready: false, fill: have / need, wait: missing, unit: 'ap', labelVi: `Thiếu ${missing} AP. Đánh thường để tích thêm` };
}

/** Vòng tích nộ của tuyệt kỹ: AP hiện có so với AP cần, 0..1. */
export function ultCharge(ap: number, cost: number): number {
  const need = num(cost);
  return need <= 0 ? 1 : Math.min(1, num(ap) / need);
}

/** Chiêu vừa đủ AP so với lượt trước của chính Anh Hùng đó (để loé sáng). Chưa có lượt trước thì không loé. */
export function freshlyReady(before: ReadonlyMap<string, boolean> | undefined, now: ReadonlyMap<string, boolean>): string[] {
  if (!before) return [];
  return [...now].filter(([id, ready]) => ready && before.get(id) === false).map(([id]) => id);
}
