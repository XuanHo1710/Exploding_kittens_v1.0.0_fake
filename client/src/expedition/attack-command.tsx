/**
 * Thao tác ra đòn: mỗi Anh Hùng một kiểu bấm (xem AttackCommandSpec trong shared/combat-hooks.ts).
 * Gọi `onDone` đúng một lần với điểm của từng nhịp đánh. Không bao giờ tệ hơn 'good'.
 *
 * Phần này chỉ lo vỏ: nhận phím / chuột / chạm, chạy trò, chặn phím lọt ra ngoài, tự kết thúc đúng hạn.
 * Luật từng trò ở attack-games.ts, cách chấm ở attack-grading.ts, vòng đời và nộp điểm một lần ở attack-run.ts.
 */

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { AttackCommandSpec, CombatSkillDefinition, TimedHitGrade } from './shared';
import { TYPE_UI, createAttackGame, type AttackGame, type GameInput, type Mark } from './attack-games';
import type { Dir } from './attack-grading';
import { PH, PW, Pen } from './attack-pen';
import { AttackRun, type RunGate } from './attack-run';
import { playExpeditionSfx } from './sound';
import './attack-command.css';

export interface AttackCommandProps {
  spec: AttackCommandSpec;
  heroId: string;
  skill: CombatSkillDefinition;
  /** mốc ms của từng nhịp đánh, tính từ startMs */
  beats: readonly number[];
  /** performance.now() lúc bắt đầu chuỗi đòn (chỉ dùng khi spec.timing = 'during') */
  startMs: number;
  /** nhãn phím chính để hiện gợi ý */
  keyHint: string;
  onDone: (grades: TimedHitGrade[]) => void;
}

const HINT_KEY = 'astral-expedition.attack-hints';
/** số lần hiện câu gợi ý cho mỗi kiểu bấm */
const HINT_TIMES = 2;

function seenCount(type: string): number {
  try { return Number(JSON.parse(localStorage.getItem(HINT_KEY) ?? '{}')[type]) || 0; } catch { return 0; }
}
function bumpSeen(type: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(HINT_KEY) ?? '{}');
    all[type] = (Number(all[type]) || 0) + 1;
    localStorage.setItem(HINT_KEY, JSON.stringify(all));
  } catch { /* chế độ riêng tư */ }
}

const CODE_DIR: Record<string, Dir> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const CODE_LANE: Record<string, 0 | 1 | 2> = { KeyJ: 0, KeyK: 1, KeyL: 2, KeyF: 0, KeyH: 2 };

function inputOf(code: string): GameInput {
  const dir = CODE_DIR[code];
  if (dir) return { dir, lane: dir === 'left' ? 0 : dir === 'right' ? 2 : 1 };
  return { lane: CODE_LANE[code] };
}

const IGNORED = /^(Shift|Control|Alt|Meta|CapsLock|NumLock|ScrollLock|ContextMenu|OS|AltGraph|Fn)/;

const MARK_VI: Record<Mark, string> = { perfect: 'Hoàn hảo', good: 'Được', off: 'Lệch' };

export function AttackCommand({ spec, heroId, skill, beats, startMs, keyHint, onDone }: AttackCommandProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gate = useRef<RunGate>({ done: false, mounted: false }).current;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const api = useRef<AttackRun | null>(null);
  const [scale, setScale] = useState(2);
  const [mark, setMark] = useState<{ id: number; mark: Mark } | null>(null);
  const [result, setResult] = useState<{ text: string; tone: Mark } | null>(null);
  const ui = TYPE_UI[spec.type] ?? TYPE_UI.rhythm;
  const [firstTime] = useState(() => seenCount(spec.type) < HINT_TIMES);
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const during = spec.timing === 'during';

  // cỡ điểm ảnh nguyên theo chiều cao sân khấu, để pixel luôn đều
  useEffect(() => {
    const fit = () => setScale(Math.max(1, Math.min(4, Math.round((rootRef.current?.clientHeight ?? 900) / 420))));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    gate.mounted = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const game: AttackGame = createAttackGame(spec.type, {
      beats, params: spec.params, slotKind: skill.slotKind, rand: Math.random, reduced, seed: Math.floor(startMs) % 9973,
    });
    game.onMark = (m) => {
      if (m === 'tick') { playExpeditionSfx('cmd_tick'); return; }
      playExpeditionSfx(m === 'perfect' ? 'cmd_perfect' : m === 'good' ? 'cmd_good' : 'cmd_miss');
      setMark({ id: performance.now(), mark: m });
    };
    const run = new AttackRun({
      game, during, startMs, lead: firstTime ? 620 : 160, beatCount: beats.length, gate,
      clock: { now: () => performance.now(), later: (fn, ms) => window.setTimeout(fn, ms), cancel: (id) => window.clearTimeout(id) },
      submit: (grades) => onDoneRef.current(grades),
      onConclude: (grades, pressed) => {
        if (!pressed) return;
        const k = grades.filter((g) => g === 'perfect').length;
        setResult(k === grades.length ? { text: grades.length > 1 ? `Hoàn hảo ×${k}` : 'Hoàn hảo', tone: 'perfect' }
          : k ? { text: `Hoàn hảo ${k}/${grades.length}`, tone: 'perfect' } : { text: 'Đòn thường', tone: 'good' });
      },
    });
    api.current = run;
    const heldCodes = new Map<string, GameInput>();

    let raf = 0;
    const paint = () => {
      raf = requestAnimationFrame(paint);
      run.tick();
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, PW, PH);
      const pen = new Pen(ctx);
      pen.plate(0, 0, PW, PH, 'rgba(9, 8, 13, .84)', 'rgba(236, 227, 207, .28)');
      game.draw(pen, during ? run.time() : Math.max(0, run.time()));
    };
    raf = requestAnimationFrame(paint);

    // ---------- bàn phím: bắt ở pha capture để phím không lọt xuống chọn kỹ năng
    const keyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || IGNORED.test(e.key) || /^F\d+$/.test(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || heldCodes.has(e.code)) return;
      if (e.code === 'Escape') { run.conclude(); return; }
      const input = inputOf(e.code);
      heldCodes.set(e.code, input);
      run.down(e.timeStamp, input);
    };
    const keyUp = (e: KeyboardEvent) => {
      const input = heldCodes.get(e.code);
      if (!input) return; // phím đã giữ từ trước (phím chọn chiêu): không tính
      heldCodes.delete(e.code);
      run.up(e.timeStamp, input);
    };
    // mất tiêu điểm / ẩn thẻ: chốt luôn, không để trận treo
    const away = () => { if (document.hidden || !document.hasFocus()) run.conclude(); };
    window.addEventListener('keydown', keyDown, true);
    window.addEventListener('keyup', keyUp, true);
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', away);

    return () => {
      api.current = null;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', keyDown, true);
      window.removeEventListener('keyup', keyUp, true);
      window.removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', away);
      run.dispose();
    };
    // thao tác chạy trọn một vòng đời; đổi chiêu thì ExpeditionBoard đổi key và gắn lại
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => { if (gate.mounted) bumpSeen(spec.type); }, 400);
    return () => window.clearTimeout(id);
  }, [gate, spec.type]);

  // ---------- chuột / chạm: cả màn hình là vùng bấm
  const swipe = useRef<{ id: number; x: number; y: number; moved: boolean; input: GameInput } | null>(null);
  const toLocal = (e: ReactPointerEvent): { x: number; y: number } => {
    const r = canvasRef.current?.getBoundingClientRect();
    if (!r || !r.width) return { x: PW / 2, y: PH / 2 };
    return { x: ((e.clientX - r.left) / r.width) * PW, y: ((e.clientY - r.top) / r.height) * PH };
  };
  const laneOf = (e: ReactPointerEvent, p: { x: number; y: number }): 0 | 1 | 2 => {
    const r = rootRef.current?.getBoundingClientRect();
    const u = r && r.width ? (e.clientX - r.left) / r.width : 0.5;
    if (spec.type === 'alternate') return u < 0.5 ? 0 : 2;
    const inside = p.x >= 0 && p.x <= PW && p.y >= 0 && p.y <= PH;
    const v = inside ? p.y / PH : u;
    return v < 1 / 3 ? 0 : v < 2 / 3 ? 1 : 2;
  };
  const pointerDown = (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.button > 0) return;
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* con trỏ đã rời */ }
    const p = toLocal(e);
    const input: GameInput = { lane: laneOf(e, p), x: p.x, y: p.y };
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, input };
    if (spec.type !== 'sequence') api.current?.down(e.timeStamp, input);
  };
  const pointerMove = (e: ReactPointerEvent) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    if (spec.type === 'sequence') {
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
      const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      // vuốt liền nhiều hướng: lấy điểm hiện tại làm gốc mới
      s.x = e.clientX;
      s.y = e.clientY;
      if (s.moved) return;
      s.moved = true;
      api.current?.down(e.timeStamp, { dir });
      return;
    }
    const p = toLocal(e);
    api.current?.move(e.timeStamp, p.x, p.y);
  };
  const pointerUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    swipe.current = null;
    if (spec.type !== 'sequence') api.current?.up(e.timeStamp, s.input);
  };
  const pad = (dir: Dir, label: string) => (
    <button type="button" tabIndex={-1} className={`atk-pad-${dir}`} aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); api.current?.down(e.timeStamp, { dir }); }} />
  );

  const keys = ui.keys === 'dirs' ? ['↑', '←', '↓', '→'] : ui.keys === 'lr' ? ['←', '→'] : ui.keys === 'lanes' ? ['←', '↓', '→'] : [keyHint, 'Space'];
  const hint = coarse ? ui.hintTouchVi : spec.howVi || ui.hintVi;

  return (
    <div ref={rootRef} className={`atk-root atk-${spec.type} ${during ? 'during' : 'before'}`} style={{ ['--atk' as string]: ui.color }}
      data-attack-command={spec.type} data-hero={heroId}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
      onContextMenu={(e) => e.preventDefault()}>
      <div className="atk-panel" role="group" aria-label={`${spec.nameVi}. ${hint}`}>
        <div className="atk-head">
          <b>{spec.nameVi}</b>
          {result
            ? <em className={`tone-${result.tone}`}>{result.text}</em>
            : mark && <em key={mark.id} className={`tone-${mark.mark} pop`}>{MARK_VI[mark.mark]}</em>}
          {!coarse && <span className="atk-keys">{ui.keys === 'hold' && <i>giữ</i>}{keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>}
        </div>
        <canvas ref={canvasRef} width={PW} height={PH} style={{ width: PW * scale, height: PH * scale }} aria-hidden="true" />
        {spec.type === 'sequence' && (
          <div className="atk-pad" aria-hidden="true">{pad('up', 'Lên')}{pad('left', 'Trái')}{pad('down', 'Xuống')}{pad('right', 'Phải')}</div>
        )}
        {firstTime && <p className="atk-hint">{hint}</p>}
      </div>
    </div>
  );
}
