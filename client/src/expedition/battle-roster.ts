/**
 * Đổi người trong trận: cả đội gục thì engine thay thẳng bằng đội dự bị (người cũ biến khỏi `session.combatants`).
 * Hàm thuần ở đây tính ai đang rời sân, ai đang vào sân để lớp vẽ cho người cũ tan dần rồi người mới hiện ra.
 */

/** người cũ nằm lại bấy lâu trước khi tan (đợi số sát thương cuối hiện xong) */
export const LEAVE_HOLD_MS = 620;
export const LEAVE_FADE_MS = 520;
/** người mới bắt đầu hiện sau mốc đổi người */
export const ENTER_DELAY_MS = 1050;
export const ENTER_FADE_MS = 480;
/** lượt sau phải chờ ít nhất bấy lâu */
export const SWAP_MS = ENTER_DELAY_MS + ENTER_FADE_MS + 260;

export interface RosterState {
  known: Set<string>;
  /** uid rời sân → mốc */
  left: Map<string, number>;
  /** uid vào sân → mốc */
  entered: Map<string, number>;
}

export function newRoster(): RosterState {
  return { known: new Set(), left: new Map(), entered: new Map() };
}

/**
 * Cập nhật theo đội hiện tại. Trả về true nếu vừa có đổi người.
 * Lần gọi đầu chỉ ghi nhớ đội, không tính là đổi.
 */
export function trackRoster(r: RosterState, partyUids: readonly string[], now: number): boolean {
  const first = r.known.size === 0;
  let swapped = false;
  for (const uid of r.known) {
    if (partyUids.includes(uid)) continue;
    r.known.delete(uid);
    r.left.set(uid, now);
    swapped = true;
  }
  for (const uid of partyUids) {
    if (r.known.has(uid)) continue;
    r.known.add(uid);
    r.left.delete(uid);
    if (!first) { r.entered.set(uid, now + ENTER_DELAY_MS); swapped = true; }
  }
  return swapped;
}

/** 0..1: phần còn thấy được của người vừa rời sân; undefined khi đã tan hẳn hoặc không rời. */
export function leavingShown(r: RosterState, uid: string, now: number): number | undefined {
  const at = r.left.get(uid);
  if (at === undefined) return undefined;
  const k = (now - at - LEAVE_HOLD_MS) / LEAVE_FADE_MS;
  if (k >= 1) return undefined;
  return k <= 0 ? 1 : 1 - k;
}

/** 0..1: phần đã hiện ra của người vừa vào sân. */
export function enteringShown(r: RosterState, uid: string, now: number): number {
  const at = r.entered.get(uid);
  if (at === undefined) return 1;
  const k = (now - at) / ENTER_FADE_MS;
  if (k >= 1) { r.entered.delete(uid); return 1; }
  return k <= 0 ? 0 : k;
}

/** Chớp sáng lớn cách nhau ít nhất bấy lâu (không quá 3 lần mỗi giây). */
export const FLASH_GAP_MS = 350;
export function flashAllowed(lastAt: number, now: number): boolean {
  return now - lastAt >= FLASH_GAP_MS;
}
