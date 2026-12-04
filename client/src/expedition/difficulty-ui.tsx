/**
 * Chọn độ khó: ô chọn trong Cài đặt và bảng hỏi lần đầu vào game.
 * Con số và luật kiểm tra nằm ở `shared/src/expedition/tuning.ts`; máy chủ kiểm lại mọi thứ gửi lên.
 */

import { useEffect, useId, useRef, useState } from 'react';
import {
  CUSTOM_DIFFICULTY_KEYS,
  CUSTOM_DIFFICULTY_SLIDERS,
  DEFAULT_DIFFICULTY,
  DIFFICULTY_LEVELS,
  DIFFICULTY_TUNING,
  difficultyTuningOf,
  needsDifficultyChoice,
  parseCustomDifficulty,
  type CustomDifficulty,
  type DifficultyLevel,
  type ExpeditionProfile,
} from './shared';
import './difficulty.css';

export interface DifficultyChoice { difficulty: DifficultyLevel; custom?: CustomDifficulty }

export const DIFFICULTY_LABELS_VI: Readonly<Record<DifficultyLevel, { nameVi: string; forVi: string; descVi: string }>> = {
  story: { nameVi: 'Cốt truyện', forVi: 'Cho người mới', descVi: 'Địch ít máu, đánh nhẹ. Cửa sổ đỡ và né rộng hơn. Vẫn phải học đòn của Trùm.' },
  standard: { nameVi: 'Chuẩn', forVi: 'Cho người đã quen', descVi: 'Đỡ và né đúng nhịp mới thắng được Trùm.' },
  hard: { nameVi: 'Khó', forVi: 'Cho người chơi giỏi', descVi: 'Địch nhanh, dai, đánh đau. Sai vài nhịp là ngã.' },
  custom: { nameVi: 'Tự chỉnh', forVi: 'Bạn tự kéo', descVi: 'Kéo từng thanh cho vừa tay. Đổi lúc nào cũng được.' },
};

const SLIDER_VI: Readonly<Record<keyof CustomDifficulty, { nameVi: string; sayVi: (v: number) => string }>> = {
  hp: { nameVi: 'Máu của địch', sayVi: (v) => `${Math.round(v * 100)}% so với Chuẩn` },
  atk: { nameVi: 'Sức đánh của địch', sayVi: (v) => `${Math.round(v * 100)}% so với Chuẩn` },
  spd: { nameVi: 'Tốc độ của địch', sayVi: (v) => (v > 1.001 ? `nhanh hơn ${Math.round((v - 1) * 100)}%` : v < 0.999 ? `chậm hơn ${Math.round((1 - v) * 100)}%` : 'như Chuẩn') },
  window: { nameVi: 'Cửa sổ đỡ và né', sayVi: (v) => `đỡ ${Math.round(130 * v)} ms, né ${Math.round(200 * v)} ms` },
  beatCap: { nameVi: 'Một đòn trúng lấy nhiều nhất', sayVi: (v) => `${Math.round(v * 100)}% máu của người trúng` },
};

/** Kéo về đúng nấc của thanh, giống máy chủ làm. */
const snap = (d: CustomDifficulty): CustomDifficulty => parseCustomDifficulty(d) ?? { ...d };

/** Số bắt đầu của mức Tự chỉnh: số đã lưu, không có thì chép mức đang chơi. */
function startCustom(profile: Pick<ExpeditionProfile, 'difficulty' | 'customDifficulty'>): CustomDifficulty {
  return parseCustomDifficulty(profile.customDifficulty) ?? snap(difficultyTuningOf({ difficulty: profile.difficulty === 'custom' ? 'standard' : profile.difficulty ?? DEFAULT_DIFFICULTY }));
}

function CustomSliders({ value, disabled, onChange }: { value: CustomDifficulty; disabled: boolean; onChange: (v: CustomDifficulty) => void }) {
  const id = useId();
  const copy = (level: 'story' | 'standard' | 'hard') => onChange(snap(DIFFICULTY_TUNING[level]));
  return (
    <div className="df-sliders">
      {CUSTOM_DIFFICULTY_KEYS.map((k) => {
        const lim = CUSTOM_DIFFICULTY_SLIDERS[k];
        const text = SLIDER_VI[k];
        return (
          <label key={k} htmlFor={`${id}${k}`}>
            <b>{text.nameVi}</b>
            <span>{text.sayVi(value[k])}</span>
            <input
              id={`${id}${k}`} type="range" min={lim.min} max={lim.max} step={lim.step} value={value[k]} disabled={disabled}
              aria-valuetext={text.sayVi(value[k])}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) => onChange({ ...value, [k]: Math.round(Number(e.target.value) * 100) / 100 })}
            />
          </label>
        );
      })}
      <p className="df-copy">Chép số của:
        {(['story', 'standard', 'hard'] as const).map((l) => <button key={l} type="button" disabled={disabled} onClick={() => copy(l)}>{DIFFICULTY_LABELS_VI[l].nameVi}</button>)}
      </p>
    </div>
  );
}

const sameCustom = (a: CustomDifficulty, b: CustomDifficulty | undefined): boolean => Boolean(b) && CUSTOM_DIFFICULTY_KEYS.every((k) => Math.abs(a[k] - b![k]) < 0.001);

interface PickerProps {
  profile: Pick<ExpeditionProfile, 'difficulty' | 'customDifficulty'>;
  busy: boolean;
  /** gửi lên máy chủ: `expeditionApi.upgradeHero(socket, { heroId, kind: 'difficulty', ...choice })` */
  onApply: (choice: DifficultyChoice) => void;
}

/** Ô chọn độ khó trong Cài đặt. Bấm mức có sẵn là đổi ngay; mức Tự chỉnh phải bấm "Dùng số này". */
export function DifficultyPicker({ profile, busy, onApply }: PickerProps) {
  const current = profile.difficulty ?? DEFAULT_DIFFICULTY;
  const [open, setOpen] = useState<DifficultyLevel>(current);
  const [custom, setCustom] = useState(() => startCustom(profile));
  useEffect(() => setOpen(current), [current]);
  const pick = (d: DifficultyLevel) => {
    setOpen(d);
    if (d !== 'custom' && d !== current) onApply({ difficulty: d });
  };
  const changed = current !== 'custom' || !sameCustom(custom, profile.customDifficulty);
  return (
    <section className="df" aria-label="Độ khó">
      <h3>Độ khó <small>Đổi lúc nào cũng được ngoài trận. Phần thưởng không đổi.</small></h3>
      <div className="df-cards" role="radiogroup" aria-label="Chọn độ khó">
        {DIFFICULTY_LEVELS.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={open === d} disabled={busy} className={open === d ? 'on' : ''} onClick={() => pick(d)}>
            <b>{DIFFICULTY_LABELS_VI[d].nameVi}</b><small>{DIFFICULTY_LABELS_VI[d].forVi}</small>
            {current === d && <i>Đang dùng</i>}
          </button>
        ))}
      </div>
      <p className="df-desc">{DIFFICULTY_LABELS_VI[open].descVi}</p>
      {open === 'custom' && (
        <>
          <CustomSliders value={custom} disabled={busy} onChange={setCustom} />
          <button type="button" className="df-apply" disabled={busy || !changed} onClick={() => onApply({ difficulty: 'custom', custom })}>{changed ? 'Dùng số này' : 'Đang dùng số này'}</button>
        </>
      )}
    </section>
  );
}

interface FirstProps {
  profile: ExpeditionProfile;
  busy: boolean;
  onApply: (choice: DifficultyChoice) => void;
}

/** Bảng hỏi lần đầu vào game. Cốt truyện được chọn sẵn. Tự ẩn khi người chơi đã từng chọn. */
export function FirstDifficultyDialog({ profile, busy, onApply }: FirstProps) {
  const ask = needsDifficultyChoice(profile);
  const [level, setLevel] = useState<DifficultyLevel>(profile.difficulty ?? DEFAULT_DIFFICULTY);
  const [custom, setCustom] = useState(() => startCustom(profile));
  const start = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { if (ask) start.current?.focus(); }, [ask]);
  // chặn phím đi lại và phím menu của bảng chính; Tab, phím mũi tên và Enter vẫn dùng được trong bảng
  const root = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!ask) return undefined;
    const key = (e: KeyboardEvent) => {
      if (root.current?.contains(e.target as Node)) {
        if (e.code === 'Tab') {
          const items = [...root.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')];
          const at = items.indexOf(document.activeElement as HTMLElement);
          e.preventDefault();
          items[(at + (e.shiftKey ? items.length - 1 : 1)) % items.length]?.focus();
        }
        if (e.code === 'Escape' || e.code === 'Tab') e.stopImmediatePropagation();
      } else {
        e.stopImmediatePropagation();
        e.preventDefault();
        start.current?.focus();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [ask]);
  if (!ask) return null;
  return (
    <div className="df-veil" role="dialog" aria-modal="true" aria-label="Chọn độ khó" ref={root} onKeyDown={(e) => e.stopPropagation()}>
      <article className="df-sheet">
        <h2>Bạn muốn chơi thế nào?</h2>
        <p>Chọn mức vừa sức. Chọn nhầm cũng không sao: đổi lại trong Cài đặt lúc nào cũng được.</p>
        <div className="df-cards big" role="radiogroup" aria-label="Chọn độ khó">
          {DIFFICULTY_LEVELS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={level === d} className={level === d ? 'on' : ''} onClick={() => setLevel(d)}>
              <b>{DIFFICULTY_LABELS_VI[d].nameVi}</b><small>{DIFFICULTY_LABELS_VI[d].forVi}</small><span>{DIFFICULTY_LABELS_VI[d].descVi}</span>
            </button>
          ))}
        </div>
        {level === 'custom' && <CustomSliders value={custom} disabled={busy} onChange={setCustom} />}
        <button ref={start} type="button" className="df-apply" disabled={busy} onClick={() => onApply({ difficulty: level, ...(level === 'custom' ? { custom } : {}) })}>Bắt đầu với mức {DIFFICULTY_LABELS_VI[level].nameVi}</button>
      </article>
    </div>
  );
}
