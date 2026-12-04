/**
 * Bảng chọn kèm chiêu (màu, thế, nốt, trả hết / trả nửa…). Mũi tên / WASD di chuyển, E / Enter chốt, số 1..9 chọn nhanh,
 * Esc quay lại, hoặc bấm chuột. Mục khoá vẫn hiện kèm lý do (câu mô tả của engine).
 */

import { useEffect, useRef, useState } from 'react';
import { skillApCost, type CombatSkillDefinition, type CombatantRuntime, type KitChoice } from './shared';
import { playExpeditionSfx } from './sound';

export interface PendingChoice { skill: CombatSkillDefinition; choices: KitChoice[] }

export function ChoicePanel({ actor, pending, onPick, onBack }: {
  actor: CombatantRuntime;
  pending: PendingChoice;
  onPick: (choiceId: string) => void;
  onBack: () => void;
}) {
  const { skill, choices } = pending;
  const cost = (c: KitChoice) => skillApCost(actor, skill, c.id);
  const locked = (c: KitChoice) => Boolean(c.disabled) || actor.ap < cost(c);
  const [at, setAt] = useState(() => Math.max(0, choices.findIndex((c) => !locked(c))));
  const live = useRef({ at, choices, locked, onPick, onBack });
  live.current = { at, choices, locked, onPick, onBack };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const st = live.current;
      const k = e.key.toLowerCase();
      const move = k === 'arrowup' || k === 'w' || k === 'arrowleft' || k === 'a' ? -1 : k === 'arrowdown' || k === 's' || k === 'arrowright' || k === 'd' ? 1 : 0;
      const digit = /^[1-9]$/.test(k) ? Number(k) - 1 : -1;
      const pick = k === 'e' || k === 'enter' || k === ' ';
      const back = k === 'escape' || k === 'backspace';
      if (!move && !pick && !back && digit < 0 && k !== 'j' && k !== 'tab' && k !== 'k' && k !== 'l') return;
      // bảng này giữ hết phím, không để menu phía sau hay phím đánh nhanh chen vào
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && !move) return;
      if (move) { playExpeditionSfx('cursor'); setAt((n) => (n + move + st.choices.length) % st.choices.length); }
      else if (back) st.onBack();
      else {
        const c = st.choices[digit >= 0 ? digit : pick ? st.at : -1];
        if (!c) return;
        if (st.locked(c)) { setAt(st.choices.indexOf(c)); playExpeditionSfx('timed_miss'); return; }
        st.onPick(c.id);
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  const cur = choices[at];
  return (
    <div className={`bh-choice ${choices.length > 4 ? 'many' : ''}`} role="dialog" aria-label={`Chọn cách dùng ${skill.nameVi}`}>
      <header><small>Chọn cách dùng</small><b>{skill.nameVi}</b></header>
      <div className="bh-choice-list" role="listbox" aria-activedescendant={cur ? `bh-c-${cur.id}` : undefined}>
        {choices.map((c, i) => {
          const off = locked(c);
          const ap = cost(c);
          const poor = !c.disabled && actor.ap < ap;
          return (
            <button key={c.id} id={`bh-c-${c.id}`} type="button" role="option" aria-selected={i === at} aria-disabled={off}
              className={`bh-choice-item ${i === at ? 'on' : ''} ${off ? 'off' : ''}`} style={{ ['--c' as string]: c.color ?? '#f2d896' }}
              onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => { if (!off) onPick(c.id); }}>
              <kbd>{i + 1}</kbd>
              <i className="bh-swatch" aria-hidden="true" />
              <span className="bh-choice-name">{c.nameVi}</span>
              {off && <em>{poor ? `Thiếu ${ap - actor.ap} AP` : 'Đang khoá'}</em>}
              {ap > 0 && <b className={`bh-ap ${poor ? 'short' : ''}`} title={`Tốn ${ap} AP`}>{ap}</b>}
              <span className="bh-choice-desc">{c.descVi}</span>
            </button>
          );
        })}
      </div>
      <footer><kbd>↑</kbd><kbd>↓</kbd> chọn <kbd>E</kbd> dùng <kbd>Esc</kbd> quay lại</footer>
    </div>
  );
}
