/**
 * Bảng chơi câu đố. Câu đố "đi trên bàn" (đẩy khối, bệ áp lực, trượt băng) chơi ngay trên bản đồ, bảng chỉ còn cột bên phải;
 * các loại khác vẽ trên mặt bàn giữa màn hình. Chơi được bằng phím hoặc chuột. Máy chủ phát lại lời giải rồi mới tính là xong.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ARROW_PUZZLES, FIELD_PUZZLES, blockedVi, puzzleById, puzzleRules, type PuzzleAttempt, type PuzzleSpec, type RuneMemoryState } from '../../../shared/src';
import { warmPuzzleFx } from './overworld-fx';
import { reducedMotion, type OverworldRuntimeState, type Theme } from './overworld-core';
import { BOARD_H, BOARD_W, balanceTap, hotspots, nextHotspot, paintPuzzle, runeShowing, type Hotspot } from './puzzle-draw';
import { boardBusy, moveBoard, openBoard } from './puzzle-field';
import { forgetSession, sessionOf } from './puzzle-session';
import { playExpeditionSfx } from './sound';
import './puzzle.css';

export interface PuzzlePanelProps {
  spec: PuzzleSpec;
  theme: Theme;
  /** trạng thái bản đồ: câu đố đi trên bàn dựng ngay tại bệ */
  rt: OverworldRuntimeState;
  map: { width: number; height: number };
  /** gửi lời giải; trả về true khi máy chủ nhận */
  onSolved: (attempt: PuzzleAttempt) => Promise<boolean>;
  onClose: () => void;
}

const MOVE_KEYS: Record<string, number> = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
const DONE_MS = 1500;

export function PuzzlePanel({ spec, theme, rt, map, onSolved, onClose }: PuzzlePanelProps) {
  const session = useMemo(() => sessionOf(spec), [spec]);
  const rules = puzzleRules(spec.kind);
  const field = FIELD_PUZZLES.includes(spec.kind);
  const walk = field || ARROW_PUZZLES.includes(spec.kind);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [phase, setPhase] = useState<'play' | 'sending' | 'done' | 'refused'>('play');
  const [howOpen, setHowOpen] = useState(session.moves.length === 0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(2);
  // những thứ chỉ dùng để vẽ
  const view = useRef({ prev: session.state, movedAt: -1e9, lastMove: -1, cursor: '', badAt: -1e9, solvedAt: -1, showAt: performance.now(), held: -1 });
  const queued = useRef(-1);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  // bên gọi có thể tạo hàm và đối tượng mới mỗi lần vẽ lại; giữ trong ref để bàn và đồng hồ không chạy lại từ đầu
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const { width: mapW, height: mapH } = map;
  // dựng bàn trên bản đồ
  useEffect(() => {
    if (!field) return;
    rt.board = openBoard(spec, session.state, { width: mapW, height: mapH }, performance.now());
    return () => { rt.board = undefined; };
  }, [field, mapW, mapH, rt, session, spec]);

  useEffect(() => { root.current?.focus(); warmPuzzleFx(); }, []);
  useEffect(() => {
    const list = hotspots(spec.kind, session.state);
    view.current.cursor = list[0]?.id ?? '';
  }, [session, spec.kind]);

  // phóng theo số nguyên px màn hình cho nét đều
  useLayoutEffect(() => {
    const box = stage.current;
    if (!box) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const k = Math.floor(Math.min((box.clientWidth * dpr) / BOARD_W, (box.clientHeight * dpr) / BOARD_H));
      setScale(Math.max(1, k) / dpr);
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const send = useCallback(async () => {
    setPhase('sending');
    const ok = await onSolved(session.attempt()).catch(() => false);
    if (!ok) { setPhase('refused'); return; }
    setPhase('done');
    forgetSession(spec.puzzleId);
    rt.puzzleFx = { puzzleId: spec.puzzleId, startMs: performance.now() };
  }, [onSolved, rt, session, spec.puzzleId]);

  const finish = useCallback(() => {
    view.current.solvedAt = performance.now();
    if (rt.board) { rt.board.solvedAt = performance.now(); rt.board.hint = []; }
    playExpeditionSfx('victory');
    window.setTimeout(() => void send(), 900);
  }, [rt, send]);

  useEffect(() => {
    if (phase !== 'done') return;
    const id = window.setTimeout(() => closeRef.current(), DONE_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  const sync = useCallback((dir = -1) => {
    if (!rt.board) return;
    const next = session.state;
    if (rt.board.state !== next) moveBoard(rt.board, next, dir, performance.now());
    rt.board.hint = session.hint?.cells ?? [];
  }, [rt, session]);

  /** Một nước đi. */
  const play = useCallback((move: number, dir = -1) => {
    if (phaseRef.current !== 'play' || session.solved || view.current.solvedAt >= 0) return;
    const now = performance.now();
    if (field && rt.board && boardBusy(rt.board, now)) { queued.current = move; return; }
    const before = session.state;
    const roundBefore = (before as unknown as RuneMemoryState).round, missBefore = (before as unknown as RuneMemoryState).miss;
    if (!session.play(move)) {
      view.current.badAt = now;
      if (rt.board) moveBoard(rt.board, null, dir, now);
      playExpeditionSfx('timed_miss');
      redraw();
      return;
    }
    Object.assign(view.current, { prev: before, movedAt: now, lastMove: move });
    sync(dir);
    if (spec.kind === 'rune_memory') {
      const s = session.state as unknown as RuneMemoryState;
      if (s.miss !== missBefore || s.round !== roundBefore) {
        view.current.showAt = now + 500;
        playExpeditionSfx(s.round !== roundBefore ? 'timed_perfect' : 'timed_miss');
      } else playExpeditionSfx('cmd_tick');
    } else playExpeditionSfx(field ? 'cursor' : 'cmd_tick');
    if (session.solved) finish();
    redraw();
  }, [field, finish, rt, session, spec.kind, sync]);

  const tap = useCallback((h: Hotspot | undefined) => {
    if (!h || phaseRef.current !== 'play' || view.current.solvedAt >= 0) return;
    view.current.cursor = h.id;
    if (h.act === 'replay') { view.current.showAt = performance.now(); playExpeditionSfx('confirm'); redraw(); return; }
    if (h.act) {
      const r = balanceTap(session.state, view.current.held, h);
      view.current.held = r.held;
      if (r.move >= 0) play(r.move); else playExpeditionSfx('cursor');
      redraw();
      return;
    }
    // đang chiếu dãy ký tự thì chưa bấm được
    if (spec.kind === 'rune_memory' && runeShowing(session.state as unknown as RuneMemoryState, performance.now() - view.current.showAt) >= 0) return;
    play(h.move);
  }, [play, session, spec.kind]);

  const undo = useCallback((steps = 1) => {
    if (phaseRef.current !== 'play' || view.current.solvedAt >= 0) return;
    if (!session.undo(steps)) return;
    Object.assign(view.current, { prev: session.state, movedAt: -1e9, lastMove: -1, held: -1 });
    queued.current = -1;
    sync();
    playExpeditionSfx('cursor');
    redraw();
  }, [session, sync]);
  const reset = useCallback(() => {
    if (phaseRef.current === 'sending' || phaseRef.current === 'done') return;
    session.reset();
    Object.assign(view.current, { prev: session.state, movedAt: -1e9, lastMove: -1, solvedAt: -1, held: -1, showAt: performance.now() });
    queued.current = -1;
    if (rt.board) rt.board.solvedAt = -1;
    setPhase('play');
    sync();
    playExpeditionSfx('confirm');
    redraw();
  }, [rt, session, sync]);
  const hint = useCallback(() => {
    if (phaseRef.current !== 'play' || session.solved) return;
    session.ask();
    sync();
    playExpeditionSfx('confirm');
    redraw();
  }, [session, sync]);

  // vẽ mặt bàn
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      if (queued.current >= 0 && rt.board && !boardBusy(rt.board, now)) {
        const m = queued.current;
        queued.current = -1;
        play(m, m);
      }
      const ctx = canvas.current?.getContext('2d');
      if (ctx) {
        const v = view.current;
        paintPuzzle(spec.kind, {
          ctx, theme, nowMs: now, state: session.state, calm: reducedMotion(), hint: session.hint?.cells ?? [], hintMoves: session.hint?.moves ?? [], ...v,
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [play, rt, session, spec.kind, theme]);

  // phím: bắt ở tầng đầu để bản đồ phía sau không nhận
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab' || /^F\d+$/.test(e.code)) return;
      e.stopImmediatePropagation();
      const onButton = (document.activeElement as HTMLElement | null)?.tagName === 'BUTTON';
      if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat && phaseRef.current !== 'sending') closeRef.current(); return; }
      if (onButton && (e.code === 'Enter' || e.code === 'Space')) return;
      e.preventDefault();
      const dir = MOVE_KEYS[e.code];
      if (dir !== undefined) {
        if (walk) { if (field || !e.repeat) play(dir, dir); return; }
        view.current.cursor = nextHotspot(hotspots(spec.kind, session.state), view.current.cursor, dir);
        playExpeditionSfx('cursor');
        return;
      }
      if (e.code === 'KeyQ' && !walk) {
        view.current.cursor = nextHotspot(hotspots(spec.kind, session.state), view.current.cursor, -1);
        playExpeditionSfx('cursor');
        return;
      }
      if (e.repeat) return;
      if (e.code === 'KeyH') hint();
      else if (e.code === 'KeyZ' || e.code === 'Backspace') undo();
      else if (e.code === 'KeyR') reset();
      else if (/^Digit[1-9]$/.test(e.code)) {
        const n = Number(e.code.slice(5)) - 1;
        const list = hotspots(spec.kind, session.state);
        if (spec.kind === 'rune_memory' || spec.kind === 'echo_melody' || spec.kind === 'water_valves') tap(list.find((h) => h.move === n));
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
        if (!walk) tap(hotspots(spec.kind, session.state).find((h) => h.id === view.current.cursor));
      }
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [field, hint, play, reset, session, spec.kind, tap, undo, walk]);

  const spotAt = (e: { clientX: number; clientY: number }): Hotspot | undefined => {
    const box = canvas.current?.getBoundingClientRect();
    if (!box || !box.width) return undefined;
    const x = ((e.clientX - box.left) / box.width) * BOARD_W, y = ((e.clientY - box.top) / box.height) * BOARD_H;
    const list = hotspots(spec.kind, session.state);
    return list.find((h) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h)
      // chạm hơi lệch vẫn nhận
      ?? list.find((h) => x >= h.x - 5 && y >= h.y - 5 && x < h.x + h.w + 5 && y < h.y + h.h + 5);
  };

  // bỏ qua: hỏi lại một lần cho chắc, rồi máy tự đi hết lời giải và gửi lên (nửa phần thưởng)
  const [skipAsk, setSkipAsk] = useState(false);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    // mở bàn lâu thì nút bỏ qua tự hiện: xem lại mỗi 15 giây
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);
  const skip = useCallback(() => {
    if (phaseRef.current !== 'play' || !session.skip()) return;
    setSkipAsk(false);
    view.current.prev = session.state;
    view.current.movedAt = performance.now();
    sync();
    redraw();
    finish();
  }, [finish, session, sync]);

  const h = session.hint;
  const stuckBack = h?.back ?? 0;
  const keys: [string, string][] = walk ? [['↑↓←→', field ? 'Đi' : 'Thổi gió']] : [['↑↓←→', 'Chọn'], ['Q', 'Chỗ kế'], ['Enter', 'Bấm']];

  return (
    <div className={`pz ${field ? 'on-field' : ''}`} role="dialog" aria-modal="true" aria-label={`Câu đố: ${spec.titleVi}`} ref={root} tabIndex={-1}>
      <div className="pz-stage" ref={stage}>
        {!field && (
          <canvas ref={canvas} width={BOARD_W} height={BOARD_H} className="pz-board" aria-label={rules.goalVi(session.state)}
            style={{ width: BOARD_W * scale, height: BOARD_H * scale }}
            onPointerMove={(e) => { const s = spotAt(e); if (s) view.current.cursor = s.id; e.currentTarget.style.cursor = s ? 'pointer' : 'default'; }}
            onPointerDown={(e) => { e.preventDefault(); root.current?.focus(); tap(spotAt(e)); }} />
        )}
        {phase === 'done' && <div className="pz-done" role="status">Đã giải xong</div>}
      </div>
      <aside className="pz-side">
        <header>
          <small>{rules.nameVi}</small>
          <h2>{spec.titleVi}</h2>
          <span className="pz-level" role="img" aria-label={`Mức ${spec.level} trên 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= spec.level ? 'on' : ''} />)}</span>
        </header>
        <p className="pz-goal">{rules.goalVi(session.state)}</p>
        <p className="pz-mood">{spec.hintVi}</p>
        <button type="button" className="pz-fold" aria-expanded={howOpen} onClick={() => setHowOpen((v) => !v)}>Cách chơi</button>
        {howOpen && <ul className="pz-how">{rules.howVi.map((t) => <li key={t}>{t}</li>)}</ul>}
        <div className="pz-hint" aria-live="polite">
          {h && <><b>Gợi ý {h.tier}/3</b><span>{h.textVi}</span></>}
          {stuckBack > 0 && session.canUndo && <button type="button" className="pz-btn" onClick={() => undo(stuckBack)}>Lùi {stuckBack} nước</button>}
        </div>
        {walk && (
          <div className="pz-pad" role="group" aria-label={field ? 'Đi' : 'Hướng gió'}>
            {([[0, '↑', 'Lên'], [3, '←', 'Sang trái'], [2, '↓', 'Xuống'], [1, '→', 'Sang phải']] as const).map(([d, mark, label]) => (
              <button type="button" key={d} className={`pz-btn d${d}`} aria-label={label} onClick={() => play(d, d)}>{mark}</button>
            ))}
          </div>
        )}
        <div className="pz-tools">
          <button type="button" className="pz-btn" onClick={hint} disabled={phase !== 'play'}><kbd>H</kbd> Gợi ý</button>
          <button type="button" className="pz-btn" onClick={() => undo()} disabled={!session.canUndo || phase !== 'play'}><kbd>Z</kbd> Lùi</button>
          <button type="button" className="pz-btn" onClick={reset} disabled={phase === 'sending' || phase === 'done'}><kbd>R</kbd> Làm lại</button>
          <button type="button" className="pz-btn" onClick={onClose} disabled={phase === 'sending'}><kbd>Esc</kbd> Để sau</button>
        </div>
        {phase === 'play' && session.canSkip() && (
          <div className="pz-skip">
            {skipAsk ? (
              <>
                <p>Bỏ qua? Phần thưởng còn một nửa.</p>
                <button type="button" className="pz-btn main" onClick={skip}>Bỏ qua</button>
                <button type="button" className="pz-btn" onClick={() => setSkipAsk(false)}>Chơi tiếp</button>
              </>
            ) : (
              <button type="button" className="pz-btn" onClick={() => setSkipAsk(true)}>Khó quá? Bỏ qua</button>
            )}
          </div>
        )}
        {phase === 'sending' && <p className="pz-note" role="status">Đang kiểm lời giải…</p>}
        {phase === 'refused' && (
          <div className="pz-note bad" role="alert">
            <p>Chưa gửi được lời giải. Lời giải của bạn vẫn còn.</p>
            <button type="button" className="pz-btn main" onClick={() => void send()}>Gửi lại</button>
          </div>
        )}
        <footer>{keys.map(([k, t]) => <span key={k}><kbd>{k}</kbd> {t}</span>)}<span>{session.moves.length} nước</span></footer>
      </aside>
    </div>
  );
}

/** Câu đố có mở được lúc này không; trả lý do nếu chưa. */
export function puzzleBlockedVi(profile: Parameters<typeof blockedVi>[0], puzzleId: string): string | null {
  const spec = puzzleById(puzzleId);
  return spec ? blockedVi(profile, { requiresPuzzles: spec.requiresPuzzles }) : 'Không tìm thấy câu đố này.';
}
