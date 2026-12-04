/**
 * Đạo diễn cảnh trong trận: giới thiệu Trùm, chuyển pha, Phá Thế, đòn kết.
 * Cảnh nằm trong `vis.cinemaQueue`, tới giờ thì lên `vis.cinema`; sân 3D đọc để đặt máy quay, HUD đọc để vẽ chữ.
 * Bỏ qua được bằng E / Enter / Space / Esc hoặc bấm chuột.
 */

import { battleOptions } from './battle-options';
import { isBossUnit } from './battle-slots';
import { bossCinemaMs } from './foe-choreo-cinema';
import type { BattleCinema, BattleVisualState } from './battleRenderer';
import type { BattleSessionState } from './shared';

/** Cửa vào trận chờ bấy lâu khi không có cảnh giới thiệu (khớp ExpeditionBoard). */
export const BASE_ENTER_MS = 460;
const INTRO_MS = 3600;
/** Địch đi trước và Board chưa chờ cảnh: chỉ kịp hiện tên. */
const INTRO_SHORT_MS = 820;

const waited = new WeakSet<BattleSessionState>();

const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export function calmMotion(): boolean {
  return calmQuery.matches;
}

function hasIntro(session: BattleSessionState): boolean {
  return battleOptions.scenes && !calmMotion() && session.combatants.some((c) => isBossUnit(c) && c.alive);
}

/** Mỗi Trùm một cảnh mở màn dài ngắn khác nhau; Trùm chưa có cảnh riêng thì dùng số chung. */
function introMs(session: BattleSessionState): number {
  const boss = session.combatants.find((c) => isBossUnit(c) && c.alive);
  return (boss && bossCinemaMs(boss.templateId, 'intro')) ?? INTRO_MS;
}

/** Thời gian nên chờ trước lượt đầu. ExpeditionBoard gọi hàm này thì cảnh giới thiệu luôn đủ dài dù địch đi trước. */
export function battleIntroMs(session: BattleSessionState): number {
  if (!hasIntro(session)) return BASE_ENTER_MS;
  waited.add(session);
  return introMs(session);
}

/** Bắt đầu trận: xếp cảnh giới thiệu (một lần). */
export function beginBattle(vis: BattleVisualState, session: BattleSessionState, now: number): void {
  if (vis.began) return;
  vis.began = true;
  const boss = session.combatants.find((c) => isBossUnit(c) && c.alive);
  // trận đang dở (tải lại trang giữa trận) thì không giới thiệu lại
  if (!boss || !hasIntro(session) || session.round > 1 || boss.hp < boss.maxHp) return;
  const first = session.combatants.find((c) => c.unitUid === session.activeActorUid);
  const full = waited.has(session) || first?.side === 'party';
  vis.cinema = { kind: 'intro', uid: boss.unitUid, startedMs: now, durationMs: full ? introMs(session) : INTRO_SHORT_MS };
}

/** Gọi mỗi khung: đưa cảnh tới giờ lên, dọn cảnh đã xong. */
export function stepCinema(vis: BattleVisualState, now: number): void {
  const cur = vis.cinema;
  if (cur && (cur.skipped || now >= cur.startedMs + cur.durationMs)) vis.cinema = undefined;
  // đòn địch / menu ra đòn bắt đầu thì cảnh giới thiệu nhường ngay
  if (vis.cinema?.kind === 'intro' && (vis.motion || vis.telegraphBanner)) vis.cinema = undefined;
  const q = vis.cinemaQueue;
  if (!q?.length) return;
  while (q.length && now >= q[0].startedMs) {
    const next = q.shift()!;
    if (!next.skipped && now < next.startedMs + next.durationMs) vis.cinema = next;
  }
}

export function queueCinema(vis: BattleVisualState, c: BattleCinema): void {
  (vis.cinemaQueue ??= []).push(c);
  vis.cinemaQueue.sort((a, b) => a.startedMs - b.startedMs);
}

export function cinemaActive(vis: BattleVisualState, now: number): BattleCinema | undefined {
  const c = vis.cinema;
  return c && !c.skipped && now >= c.startedMs && now < c.startedMs + c.durationMs ? c : undefined;
}

/** Bỏ qua cảnh đang chiếu và các cảnh chờ. Trả về true nếu có gì để bỏ. */
export function skipCinema(vis: BattleVisualState): boolean {
  const had = Boolean(vis.cinema && !vis.cinema.skipped) || Boolean(vis.cinemaQueue?.length);
  if (vis.cinema) vis.cinema.skipped = true;
  for (const c of vis.cinemaQueue ?? []) c.skipped = true;
  if (had) vis.skippedAt = performance.now();
  return had;
}

/** Chờ `ms` rồi gọi `fn`; nếu người chơi bỏ qua cảnh thì gọi sớm (không sớm hơn 260 ms sau khi bấm). */
export function afterBattleBeat(vis: BattleVisualState, ms: number, fn: () => void): void {
  const end = performance.now() + ms;
  const from = performance.now();
  const tick = () => {
    const now = performance.now();
    const skipped = vis.skippedAt !== undefined && vis.skippedAt >= from && now - vis.skippedAt > 260;
    if (now >= end || skipped) fn();
    else window.setTimeout(tick, Math.min(60, Math.max(8, end - now)));
  };
  tick();
}
