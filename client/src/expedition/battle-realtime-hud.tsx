/**
 * HUD của né đòn thời gian thực và Loạn Đả: thanh nhịp, phím trả lời được nhịp kế, nút chạm, chỉ dẫn vài lần đầu,
 * đồng hồ và điểm Loạn Đả. Cập nhật thẳng vào DOM mỗi khung, không dựng lại React.
 */

import { useEffect, useMemo, useRef, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react';
import type { AssaultRunner, RealtimeDefense } from './battle-realtime';
import { ANSWER_BIT, ASSAULT, type LiveHazard, type RtKey } from './battle-realtime-core';
import type { BattleVisualState } from './battleRenderer';
import { controlCodes, keyLabel, loadBindings, type ControlAction } from './controls';
import './battle-realtime-hud.css';

const SPAN = 1900;
const MARKS = 14;
const HINT_KEY = 'astral-expedition.rt-hints';
const HINT_TIMES = 3;

function hintCounts(): { defense: number; assault: number } {
  try {
    const v = JSON.parse(localStorage.getItem(HINT_KEY) ?? '{}');
    return { defense: Number(v.defense) || 0, assault: Number(v.assault) || 0 };
  } catch { return { defense: 0, assault: 0 }; }
}
function countHint(kind: 'defense' | 'assault'): number {
  const c = hintCounts();
  c[kind]++;
  try { localStorage.setItem(HINT_KEY, JSON.stringify(c)); } catch { /* chế độ riêng tư */ }
  return c[kind];
}

/** Nhóm màu của một nhịp (khớp màu trên sàn). */
function toneOf(h: LiveHazard): 'parry' | 'jump' | 'move' | 'special' {
  if (h.special || h.answers === ANSWER_BIT.counter) return 'special';
  if (h.answers & ANSWER_BIT.jump) return 'jump';
  return h.answers & ANSWER_BIT.parry ? 'parry' : 'move';
}

export function assaultRankVi(score: number): string {
  return score >= 85 ? 'TUYỆT ĐỈNH' : score >= 60 ? 'RẤT TỐT' : score >= 35 ? 'TỐT' : 'TẠM ĐƯỢC';
}

function setText(el: HTMLElement | null, text: string): void { if (el && el.textContent !== text) el.textContent = text; }
function setState(el: HTMLElement | null, name: string, value: string): void { if (el && el.dataset[name] !== value) el.dataset[name] = value; }

/** Cần điều khiển chạm: kéo trong vòng tròn. */
function Stick({ runner }: { runner: () => RealtimeDefense | AssaultRunner | undefined }) {
  const knob = useRef<HTMLElement | null>(null);
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), z = (e.clientY - r.top - r.height / 2) / (r.height * 0.36);
    const n = Math.hypot(x, z);
    if (n > 1) { x /= n; z /= n; }
    if (n < 0.18) { x = 0; z = 0; }
    runner()?.stick(x, z);
    if (knob.current) knob.current.style.transform = `translate(${x * 46}%, ${z * 46}%)`;
  };
  const end = () => { runner()?.stick(0, 0); if (knob.current) knob.current.style.transform = ''; };
  return (
    <div className="rt-stick" aria-hidden="true"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pressure > 0) move(e); }} onPointerUp={end} onPointerCancel={end}>
      <i ref={knob} />
    </div>
  );
}

export function RealtimeHud({ vis }: { vis: BattleVisualState }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const marks = useRef<(HTMLElement | null)[]>([]);
  const chips = useRef<Record<string, HTMLElement | null>>({});
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const visRef: MutableRefObject<BattleVisualState> = useRef(vis);
  visRef.current = vis;
  const runner = () => visRef.current.realtime ?? visRef.current.assault;
  const keys = useMemo(() => {
    const b = loadBindings();
    const k = (a: ControlAction) => keyLabel(controlCodes(b, a)[0]);
    return {
      walk: [k('up'), k('left'), k('down'), k('right')].join(' '),
      dash: k('dodge'), parry: k('parry'), counter: k('riposte'), jump: k('jump'), light: k('light'), heavy: k('heavy'), finisher: k('finisher'),
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let seen: unknown;
    let closeAt = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const root = rootRef.current;
      if (!root) return;
      const v = visRef.current;
      const run = v.realtime ?? v.assault;
      const mode = run ? run.mode : 'off';
      setState(root, 'mode', mode);
      root.closest('.bh')?.classList.toggle('rt-on', Boolean(run));
      if (run && run !== seen) {
        const n = hintCounts()[run.mode];
        setState(root, 'hint', n < HINT_TIMES ? run.mode : '');
        countHint(run.mode);
        closeAt = performance.now() + 5200;
      }
      if (root.dataset.hint && performance.now() > closeAt) setState(root, 'hint', '');
      seen = run ?? seen;
      if (!run) return;
      if (run.mode === 'defense') drawDefense(run);
      else drawAssault(run);
    };

    const drawDefense = (run: RealtimeDefense) => {
      const { core } = run;
      let next: LiveHazard | undefined;
      for (let i = 0; i < MARKS; i++) {
        const el = marks.current[i];
        if (!el) continue;
        if (i >= core.beats.length) { setState(el, 'show', '0'); continue; }
        let main: LiveHazard | undefined;
        for (const h of core.hazards) if (h.beat === i) { main = h; break; }
        const left = core.beats[i] - core.t;
        const shown = left > -420 && left < SPAN && main && core.t > main.warnAt - 500;
        setState(el, 'show', shown ? '1' : '0');
        if (shown) el.style.left = `${14 + Math.max(-0.12, left / SPAN) * 84}%`;
        if (main) setState(el, 'tone', toneOf(main));
        setState(el, 'grade', core.grades[i] ?? '');
      }
      for (const h of core.hazards) if (!h.result && core.t >= h.warnAt && (!next || h.t < next.t)) next = h;
      const a = next && next.t - core.t < 1300 ? next.answers : 0;
      const on = (name: string, bit: number) => setState(chips.current[name], 'on', a & bit ? '1' : '0');
      on('walk', ANSWER_BIT.move); on('dash', ANSWER_BIT.dash); on('jump', ANSWER_BIT.jump); on('parry', ANSWER_BIT.parry); on('counter', ANSWER_BIT.counter);
      setState(refs.current.defense ?? null, 'special', next?.special ? '1' : '0');
    };

    const drawAssault = (run: AssaultRunner) => {
      const c = run.core;
      const score = Math.round(c.score);
      setText(refs.current.score, String(score));
      setText(refs.current.hits, `${c.hits} nhát`);
      setText(refs.current.chain, c.chain > 1 ? `Chuỗi ×${c.chain}` : '');
      setText(refs.current.time, run.sim < 0 ? 'Chuẩn bị' : (run.timeLeft / 1000).toFixed(1));
      const bar = refs.current.bar;
      if (bar) bar.style.transform = `scaleX(${Math.max(0, run.timeLeft / ASSAULT.MS).toFixed(3)})`;
      const fill = refs.current.fill;
      if (fill) fill.style.transform = `scaleX(${(score / 100).toFixed(3)})`;
      setState(refs.current.assault, 'ready', c.finisherReady ? '1' : '0');
      setState(refs.current.assault, 'hot', performance.now() - run.lastPointsAt < 120 ? '1' : '0');
      setState(refs.current.assault, 'weak', c.onWeak ? '1' : '0');
      setText(refs.current.need, c.finisherReady ? 'Sẵn sàng!' : c.finisherUsed ? '' : `còn ${Math.max(0, ASSAULT.FINISHER_HITS - c.hits)} nhát`);
      setText(refs.current.rank, c.done ? assaultRankVi(score) : '');
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      rootRef.current?.closest('.bh')?.classList.remove('rt-on');
    };
  }, []);

  const touch = (key: RtKey) => ({
    onPointerDown: (e: ReactPointerEvent) => { e.preventDefault(); runner()?.input(key, true, e.timeStamp); },
    onPointerUp: (e: ReactPointerEvent) => runner()?.input(key, false, e.timeStamp),
    onPointerCancel: (e: ReactPointerEvent) => runner()?.input(key, false, e.timeStamp),
  });
  const chip = (id: string, label: string, key: string) => (
    <span className="rt-chip" data-on="0" ref={(el) => { chips.current[id] = el; }}><kbd>{key}</kbd>{label}</span>
  );

  return (
    <div className="rt-hud" data-mode="off" ref={rootRef}>
      <div className="rt-defense" ref={(el) => { refs.current.defense = el; }}>
        <p className="rt-hint">Chạy khỏi vùng màu bằng <kbd>{keys.walk}</kbd>. Cam: đỡ được. Xanh dương: nhảy qua được. Tím: chỉ Phản. Vòng dưới chân khép lại là lúc trúng đòn.</p>
        <div className="rt-track" aria-hidden="true">
          <b />
          {Array.from({ length: MARKS }, (_, i) => <i key={i} data-show="0" ref={(el) => { marks.current[i] = el; }} />)}
        </div>
        <div className="rt-chips" aria-label="Cách trả lời nhịp kế">
          {chip('walk', 'Chạy', keys.walk)}{chip('dash', 'Lướt', keys.dash)}{chip('jump', 'Nhảy', keys.jump)}{chip('parry', 'Đỡ', keys.parry)}{chip('counter', 'Phản', keys.counter)}
        </div>
      </div>

      <div className="rt-assault" ref={(el) => { refs.current.assault = el; }}>
        <header>
          <b>LOẠN ĐẢ</b>
          <span className="rt-clock" ref={(el) => { refs.current.time = el; }}>6.0</span>
        </header>
        <div className="rt-timebar"><i ref={(el) => { refs.current.bar = el; }} /></div>
        <div className="rt-score">
          <strong ref={(el) => { refs.current.score = el; }}>0</strong>
          <div className="rt-scorebar"><i ref={(el) => { refs.current.fill = el; }} /></div>
          <small><span ref={(el) => { refs.current.hits = el; }}>0 nhát</span> <em ref={(el) => { refs.current.chain = el; }} /></small>
        </div>
        <p className="rt-rank" ref={(el) => { refs.current.rank = el; }} />
        <p className="rt-hint">Chạy quanh địch, đánh vào phía có vòng vàng để được thêm điểm. Đủ {ASSAULT.FINISHER_HITS} nhát thì tung chiêu kết.</p>
        <div className="rt-chips">
          <span className="rt-chip" data-on="1"><kbd>{keys.walk}</kbd>Chạy</span>
          <span className="rt-chip" data-on="1"><kbd>{keys.light}</kbd>Nhanh</span>
          <span className="rt-chip" data-on="1"><kbd>{keys.heavy}</kbd>Nặng</span>
          <span className="rt-chip finisher"><kbd>{keys.finisher}</kbd>Chiêu kết <small ref={(el) => { refs.current.need = el; }} /></span>
          <button type="button" className="rt-skip" onClick={() => visRef.current.assault?.skip()}>Bỏ qua</button>
        </div>
      </div>

      <div className="rt-touch">
        <Stick runner={runner} />
        <div className="rt-pad for-defense">
          <button type="button" {...touch('jump')}>Nhảy</button>
          <button type="button" {...touch('counter')}>Phản</button>
          <button type="button" {...touch('parry')}>Đỡ</button>
          <button type="button" className="big" {...touch('dash')}>Lướt</button>
        </div>
        <div className="rt-pad for-assault">
          <button type="button" {...touch('finisher')}>Kết</button>
          <button type="button" {...touch('heavy')}>Nặng</button>
          <button type="button" {...touch('dash')}>Lướt</button>
          <button type="button" className="big" {...touch('light')}>Nhanh</button>
        </div>
      </div>
    </div>
  );
}
