export const CONTROL_LIST = [
  { id: 'up', label: 'Đi lên', key: 'KeyW', alt: 'ArrowUp', group: 'field' },
  { id: 'left', label: 'Sang trái', key: 'KeyA', alt: 'ArrowLeft', group: 'field' },
  { id: 'down', label: 'Đi xuống', key: 'KeyS', alt: 'ArrowDown', group: 'field' },
  { id: 'right', label: 'Sang phải', key: 'KeyD', alt: 'ArrowRight', group: 'field' },
  { id: 'sprint', label: 'Chạy', key: 'ShiftLeft', alt: 'ShiftRight', group: 'field' },
  { id: 'interact', label: 'Tương tác / đu dây / leo thang', key: 'KeyE', group: 'field' },
  { id: 'grip', label: 'Nhảy bám', key: 'Space', group: 'field' },
  { id: 'parry', label: 'Đỡ', key: 'KeyE', group: 'battle' },
  { id: 'dodge', label: 'Né', key: 'Space', group: 'battle' },
  { id: 'counter', label: 'Phản Tuyệt Kỹ (từ vùng III)', key: 'KeyW', group: 'battle' },
  { id: 'basic', label: 'Đánh thường', key: 'KeyJ', group: 'battle' },
  { id: 'attacker', label: 'Chọn đồng đội tiếp theo', key: 'Tab', group: 'battle' },
  // né đòn thời gian thực và Loạn Đả; đi lại dùng phím 'field', lướt dùng 'dodge', đỡ dùng 'parry'
  { id: 'riposte', label: 'Phản đòn', key: 'KeyQ', group: 'realtime' },
  { id: 'jump', label: 'Nhảy', key: 'KeyF', group: 'realtime' },
  { id: 'light', label: 'Loạn Đả: đòn nhanh', key: 'KeyJ', group: 'realtime' },
  { id: 'heavy', label: 'Loạn Đả: đòn nặng', key: 'KeyK', group: 'realtime' },
  { id: 'finisher', label: 'Loạn Đả: chiêu kết', key: 'KeyL', group: 'realtime' },
] as const;

export type ControlAction = typeof CONTROL_LIST[number]['id'];
export type ControlBindings = Partial<Record<ControlAction, string>>;
const STORAGE_KEY = 'astral-expedition.controls.v1';
const VALID_CODE = /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Tab|Enter|Backspace|Bracket(Left|Right)|Semicolon|Comma|Period|Slash)$/;

type Entry = (typeof CONTROL_LIST)[number];
const entryOf = (id: ControlAction): Entry => CONTROL_LIST.find((candidate) => candidate.id === id)!;

/** Phím dùng chung với né đòn thời gian thực (khác nhóm nhưng bấm cùng lúc). */
const SHARED_IN_FIGHT: readonly ControlAction[] = ['up', 'left', 'down', 'right', 'parry', 'dodge'];
/** phím thay khi mặc định mới đụng phím người chơi đã đặt từ trước */
const SPARE = ['KeyG', 'KeyR', 'KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyT', 'KeyY', 'KeyH', 'KeyN', 'KeyB', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyM'];

function ownCodes(bindings: ControlBindings, entry: Entry): string[] {
  const own = bindings[entry.id];
  return own ? [own] : 'alt' in entry ? [entry.key, entry.alt] : [entry.key];
}

export function controlCodes(bindings: ControlBindings, action: ControlAction): string[] {
  const entry = entryOf(action);
  if (entry.group !== 'realtime' || bindings[action]) return ownCodes(bindings, entry);
  // phím mới chưa ai đặt: tránh mọi phím người chơi đã đặt, để bộ phím cũ vẫn chạy y nguyên
  const taken = new Set<string>();
  for (const id of SHARED_IN_FIGHT) for (const c of ownCodes(bindings, entryOf(id))) taken.add(c);
  for (const e of CONTROL_LIST) {
    if (e.group !== 'realtime') continue;
    if (e.id === action) break;
    for (const c of controlCodes(bindings, e.id)) taken.add(c);
  }
  for (const e of CONTROL_LIST) if (e.group === 'realtime' && bindings[e.id]) taken.add(bindings[e.id]!);
  if (!taken.has(entry.key)) return [entry.key];
  const spare = SPARE.find((c) => !taken.has(c) && !CONTROL_LIST.some((e) => e.group === 'realtime' && e.key === c));
  return [spare ?? entry.key];
}

export function keyLabel(code: string): string {
  const arrows: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  return arrows[code] ?? code.replace(/^(Key|Digit)/, '').replace(/(Left|Right)$/, '');
}

function clashes(current: ControlBindings, entry: Entry, code: string): boolean {
  for (const other of CONTROL_LIST) {
    if (other.id === entry.id) continue;
    if (other.group === entry.group) {
      if (controlCodes(current, other.id).includes(code)) return true;
    } else if (entry.group === 'realtime' && SHARED_IN_FIGHT.includes(other.id)) {
      if (ownCodes(current, other).includes(code)) return true;
    } else if (other.group === 'realtime' && SHARED_IN_FIGHT.includes(entry.id)) {
      // phím mới chưa ai đặt sẽ tự nhường, chỉ phím đã đặt mới chặn
      if (current[other.id] === code) return true;
    }
  }
  return false;
}

export function setBinding(current: ControlBindings, action: ControlAction, code: string): ControlBindings | null {
  if (!VALID_CODE.test(code)) return null;
  if (clashes(current, entryOf(action), code)) return null;
  return { ...current, [action]: code };
}

/** Đọc bộ phím đã lưu. Phím nào đụng nhau thì chỉ bỏ phím đó, không xoá cả bộ. */
export function loadBindings(): ControlBindings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const result: ControlBindings = {};
    for (const entry of CONTROL_LIST) {
      const key = saved?.[entry.id];
      if (typeof key === 'string' && VALID_CODE.test(key)) result[entry.id] = key;
    }
    // nhóm mới xét trước nên luôn nhường bộ phím cũ; trong một nhóm, phím đặt sau nhường phím đặt trước
    for (const group of ['realtime', 'battle', 'field'] as const) {
      const list = CONTROL_LIST.filter((e) => e.group === group && result[e.id]);
      for (let i = list.length - 1; i >= 0; i--) {
        const { [list[i].id]: code, ...rest } = result;
        const same = CONTROL_LIST.some((o) => o.id !== list[i].id && o.group === group && ownCodes(result, o).includes(code!));
        const shared = group === 'realtime' && SHARED_IN_FIGHT.some((id) => ownCodes(result, entryOf(id)).includes(code!));
        if (same || shared) { for (const id of Object.keys(result) as ControlAction[]) if (!(id in rest)) delete result[id]; }
      }
    }
    return result;
  } catch {
    return {};
  }
}

export type RealtimeKey = 'left' | 'right' | 'up' | 'down' | 'dash' | 'jump' | 'parry' | 'counter' | 'light' | 'heavy' | 'finisher';

/** Mã phím → động tác trong né đòn thời gian thực / Loạn Đả. Đụng phím cũ thì động tác thắng, đi lại luôn còn phím mũi tên. */
export function realtimeKeyMap(bindings: ControlBindings, mode: 'defense' | 'assault'): Map<string, RealtimeKey> {
  const map = new Map<string, RealtimeKey>();
  const arrows: Record<string, RealtimeKey> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  for (const [code, k] of Object.entries(arrows)) map.set(code, k);
  for (const id of ['left', 'right', 'up', 'down'] as const) for (const c of controlCodes(bindings, id)) map.set(c, id);
  for (const c of controlCodes(bindings, 'dodge')) map.set(c, 'dash');
  for (const c of controlCodes(bindings, 'jump')) map.set(c, 'jump');
  if (mode === 'defense') {
    for (const c of controlCodes(bindings, 'parry')) map.set(c, 'parry');
    for (const c of controlCodes(bindings, 'riposte')) map.set(c, 'counter');
  } else {
    for (const id of ['light', 'heavy', 'finisher'] as const) for (const c of controlCodes(bindings, id)) map.set(c, id);
  }
  return map;
}

export function saveBindings(bindings: ControlBindings): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings)); } catch { /* storage unavailable */ }
}
