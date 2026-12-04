/**
 * Điều kiện kể chuyện: dùng chung cho cảnh truyện, lời thoại dân cư, nhiệm vụ.
 * Chịu được hồ sơ cũ thiếu `quests`, `flags`, `reserveParty`.
 */

import type { ExpeditionProfile } from './types';

export interface StoryCond {
  /** Trùm đã hạ / chưa hạ */
  boss?: string;
  notBoss?: string;
  /** Gác Cổng đã hạ */
  gk?: string;
  /** Quán Quân đã hạ / chưa hạ */
  champion?: string;
  notChampion?: string;
  /** đã từng vào khu này */
  zone?: string;
  /** nhiệm vụ đã xong / chưa xong / đang làm (kể cả chờ trả) */
  questDone?: string;
  notQuestDone?: string;
  questOn?: string;
  /** cờ đã đặt (đúng giá trị nếu có ghi) / chưa đặt */
  flag?: string | readonly [string, string | number | boolean];
  notFlag?: string | readonly [string, string | number | boolean];
  /** anh hùng đang trong đội (chính hoặc dự bị) */
  hero?: string;
  /** buổi trong ngày; bỏ qua khi không biết giờ */
  phase?: readonly string[];
}

function flagIs(profile: ExpeditionProfile, want: string | readonly [string, string | number | boolean]): boolean {
  const flags = profile.flags ?? {};
  if (typeof want === 'string') return Object.hasOwn(flags, want) && flags[want] !== false && flags[want] !== '';
  return Object.hasOwn(flags, want[0]) && flags[want[0]] === want[1];
}

export function heroInParty(profile: ExpeditionProfile, heroId: string): boolean {
  return (profile.activeParty ?? []).includes(heroId) || (profile.reserveParty ?? []).includes(heroId);
}

export function meetsCond(profile: ExpeditionProfile, cond: StoryCond | undefined, phase?: string): boolean {
  if (!cond) return true;
  const bosses = profile.clearedBosses ?? [];
  const quest = (id: string) => profile.quests?.[id]?.status;
  if (cond.boss && !bosses.includes(cond.boss)) return false;
  if (cond.notBoss && bosses.includes(cond.notBoss)) return false;
  if (cond.gk && !(profile.clearedGatekeepers ?? []).includes(cond.gk)) return false;
  if (cond.champion && !(profile.clearedChampions ?? []).includes(cond.champion)) return false;
  if (cond.notChampion && (profile.clearedChampions ?? []).includes(cond.notChampion)) return false;
  if (cond.zone && !(profile.visitedZones ?? []).includes(cond.zone)) return false;
  if (cond.questDone && quest(cond.questDone) !== 'done') return false;
  if (cond.notQuestDone && quest(cond.notQuestDone) === 'done') return false;
  if (cond.questOn && !['active', 'ready'].includes(quest(cond.questOn) ?? '')) return false;
  if (cond.flag && !flagIs(profile, cond.flag)) return false;
  if (cond.notFlag && flagIs(profile, cond.notFlag)) return false;
  if (cond.hero && !heroInParty(profile, cond.hero)) return false;
  if (cond.phase && phase && !cond.phase.includes(phase)) return false;
  return true;
}

/** Người nói + câu nói đã tách từ dòng thoại viết tắt. */
export interface SpokenLine {
  /** 'npc' = chính người đang nói chuyện, 'narrator' = lời kể, còn lại là heroId */
  who: string;
  text: string;
}

/**
 * Dòng thoại viết tắt trong dữ liệu:
 *   "chữ"                → người đang nói chuyện
 *   "~chữ"               → lời kể
 *   "@gustave_blade|chữ" → anh hùng nói, luôn hiện
 *   "?lyra_frostbow|chữ" → anh hùng nói, chỉ hiện khi có mặt trong đội
 */
export function parseLines(profile: ExpeditionProfile, lines: readonly string[]): SpokenLine[] {
  const out: SpokenLine[] = [];
  for (const raw of lines) {
    if (raw.startsWith('~')) out.push({ who: 'narrator', text: raw.slice(1) });
    else if (raw.startsWith('@') || raw.startsWith('?')) {
      const cut = raw.indexOf('|');
      const who = raw.slice(1, cut);
      if (raw[0] === '@' || heroInParty(profile, who)) out.push({ who, text: raw.slice(cut + 1) });
    } else out.push({ who: 'npc', text: raw });
  }
  return out;
}
