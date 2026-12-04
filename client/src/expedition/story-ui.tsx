/**
 * Cảnh truyện: dải đen, thẻ chương, chân dung lớn, chữ chạy theo hơi thở câu nói, nhấn chữ, rung nhẹ, danh đề.
 * Kèm sổ "Hành Trình" để xem lại, và vài mảnh dùng chung với hội thoại dân cư (`quest-ui.tsx`).
 */

import { Component, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  EXPEDITION_BOSSES_BY_ID,
  EXPEDITION_NPCS_BY_ID,
  EXPEDITION_REALMS,
  EXPEDITION_STORY,
  STORY_CHAPTERS,
  STORY_SPEAKERS,
  litFlag,
  storySceneAllowed,
  visibleStoryLines,
  type ExpeditionProfile,
  type StoryScene,
} from './shared';
import { expeditionAssetUrl, loadExpeditionImage } from './store';
import { playExpeditionSfx } from './sound';
import './quest.css';

// ---------------------------------------------------------------- mảnh dùng chung

/** Hồ sơ gần nhất, để cảnh truyện biết ai có trong đội khi bảng chính không truyền `profile`. */
let lastProfile: ExpeditionProfile | null = null;
export function rememberStoryProfile(profile: ExpeditionProfile): void {
  lastProfile = profile;
}

export const reducedMotion = (): boolean => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const plainText = (text: string): string => text.replace(/\*/g, '');

/** Chữ có nhấn `*...*`, hiện dần `shown` ký tự. Phần chưa hiện vẫn giữ chỗ để dòng không nhảy. */
export function RichText({ text, shown = Infinity }: { text: string; shown?: number }) {
  let at = 0;
  return (
    <>
      {text.split('*').map((part, i) => {
        const cut = Math.max(0, Math.min(part.length, shown - at));
        at += part.length;
        const body = (
          <>
            {part.slice(0, cut)}
            {cut < part.length && <span className="st-wait" aria-hidden="true">{part.slice(cut)}</span>}
          </>
        );
        return i % 2 ? <em key={i} className="st-em">{body}</em> : <span key={i}>{body}</span>;
      })}
    </>
  );
}

/** Nhịp gõ: chậm lại ở dấu câu. `pace` > 1 là chậm hơn. */
export function useTypewriter(text: string, pace = 1, startDelay = 0): { shown: number; done: boolean; finish: () => void } {
  const plain = plainText(text);
  // gắn số ký tự với đúng câu của nó, để câu mới không loé nguyên dòng trong một khung hình
  const [at, setAt] = useState({ plain, n: 0 });
  const times = useMemo(() => {
    let t = startDelay;
    return Array.from(plain, (ch) => {
      const when = t;
      t += (/[.!?…]/.test(ch) ? 150 : /[,;:]/.test(ch) ? 80 : 19) * pace;
      return when;
    });
  }, [plain, pace, startDelay]);
  useEffect(() => {
    if (reducedMotion()) {
      setAt({ plain, n: plain.length });
      return;
    }
    setAt({ plain, n: 0 });
    const t0 = performance.now();
    let n = 0;
    const id = window.setInterval(() => {
      const dt = performance.now() - t0;
      while (n < times.length && times[n] <= dt) n += 1;
      setAt((cur) => (cur.plain === plain && cur.n < n ? { plain, n } : cur));
      if (n >= times.length) window.clearInterval(id);
    }, 24);
    return () => window.clearInterval(id);
  }, [plain, times]);
  const shown = at.plain === plain ? at.n : 0;
  return { shown, done: shown >= plain.length, finish: () => setAt({ plain, n: plain.length }) };
}

/** Lỗi vẽ thì đóng màn đang mở, không để người chơi bị kẹt. */
export class CloseOnError extends Component<{ onClose: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onClose(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Phím tắt trình duyệt (Ctrl+R, F5, F12…) không bị hộp thoại nuốt. */
export const isBrowserKey = (e: KeyboardEvent): boolean => e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key);

const PORTRAIT_PX = 64;

/** Bóng nửa người viền sáng, dùng khi sheet của người này chưa có hoặc tải hỏng. */
function drawFallbackBust(ctx: CanvasRenderingContext2D, color: string): void {
  const blob = (cx: number, cy: number, rx: number, ry: number, fill: string) => {
    ctx.fillStyle = fill;
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)));
      ctx.fillRect(cx - w, cy + y, w * 2, 1);
    }
  };
  blob(32, 64, 25, 24, color); blob(32, 24, 14, 15, color);
  blob(33, 65, 24, 23, '#221a20'); blob(33, 25, 13, 14, '#2b2128');
}

function NpcBust({ npcId, className }: { npcId: string; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const npc = EXPEDITION_NPCS_BY_ID[npcId];
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !npc) return;
    let live = true;
    ctx.imageSmoothingEnabled = false;
    const clear = () => ctx.clearRect(0, 0, PORTRAIT_PX, PORTRAIT_PX);
    loadExpeditionImage(npc.sheet).then((img) => {
      if (!live) return;
      // nửa người trên của khung "đứng, nhìn thẳng"
      const cell = Math.round(img.naturalWidth / 6);
      const c = document.createElement('canvas');
      c.width = cell; c.height = cell;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0, cell, cell, 0, 0, cell, cell);
      const a = g.getImageData(0, 0, cell, cell).data;
      let top = cell; let left = cell; let right = 0;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) if (a[(y * cell + x) * 4 + 3] > 40) { top = Math.min(top, y); left = Math.min(left, x); right = Math.max(right, x); }
      if (right <= left) throw new Error('ô trống');
      const side = PORTRAIT_PX / 2;
      const sx = Math.round((left + right + 1) / 2 - side / 2);
      const sy = Math.max(0, top - 2);
      clear();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(c, sx, sy, side, side, 0, 0, PORTRAIT_PX, PORTRAIT_PX);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = npc.ghost ? 0.42 : 0.14;
      ctx.fillStyle = npc.color;
      ctx.fillRect(0, 0, PORTRAIT_PX, PORTRAIT_PX);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }).catch(() => { if (live) { clear(); drawFallbackBust(ctx, npc.color); } });
    return () => { live = false; };
  }, [npc]);
  return <canvas ref={ref} width={PORTRAIT_PX} height={PORTRAIT_PX} className={`${className}${npc?.ghost ? ' ghost' : ''}`} aria-hidden="true" />;
}

/** Chân dung theo mã 'hero:<id>' | 'boss:<spriteKey>' | 'npc:<npcId>'. */
export function StoryPortrait({ portrait, className = '' }: { portrait?: string; className?: string }) {
  if (!portrait) return null;
  const cut = portrait.indexOf(':');
  const kind = portrait.slice(0, cut);
  const id = portrait.slice(cut + 1);
  if (kind === 'hero') return <img className={className} src={expeditionAssetUrl(`units/heroes/${id}-portrait.png`)} alt="" />;
  if (kind === 'npc') return <NpcBust npcId={id} className={className} />;
  const spriteKey = EXPEDITION_BOSSES_BY_ID[id]?.spriteKey ?? id;
  return <div className={`${className} boss`} style={{ backgroundImage: `url(${expeditionAssetUrl(`units/bosses/${spriteKey}-battle.png`)})` }} />;
}

// ---------------------------------------------------------------- cảnh truyện

const MOOD: Record<StoryScene['mood'], string> = {
  dawn: 'linear-gradient(180deg, rgba(245,158,66,.22) 0%, transparent 45%, rgba(26,20,40,.82) 100%)',
  day: 'linear-gradient(180deg, transparent 0%, rgba(15,23,42,.8) 100%)',
  dusk: 'linear-gradient(180deg, rgba(124,45,18,.38) 0%, rgba(26,18,40,.86) 100%)',
  night: 'linear-gradient(180deg, rgba(10,16,46,.66) 0%, rgba(14,18,44,.45) 50%, rgba(6,8,20,.88) 100%)',
  void: 'linear-gradient(180deg, rgba(0,0,0,.72) 0%, rgba(14,12,24,.5) 45%, rgba(6,5,10,.86) 100%)',
  aurora: 'linear-gradient(180deg, rgba(168,120,247,.26) 0%, rgba(34,211,190,.14) 40%, rgba(12,14,32,.88) 100%)',
};

const EMBERS = Array.from({ length: 9 }, (_, i) => ({ left: `${6 + ((i * 37) % 88)}%`, animationDelay: `${(i * 0.83) % 5}s`, animationDuration: `${5 + (i % 4) * 1.3}s` }));

const CHOICE_TEXT: readonly [string, string, string][] = [
  ['water', 'camp', 'Nước giếng về với mấy cụ ở ốc đảo.'],
  ['water', 'caravan', 'Nước giếng theo đoàn đi tìm bảy người lạc.'],
  ['vong', 'truth', 'Vọng nghe sự thật và nổi giận như giận người sống.'],
  ['vong', 'gentle', 'Vọng nhận một câu nói ấm.'],
  ['forge', 'open', 'Lò lửa mở cửa, ai mượn thì ghi tên.'],
  ['forge', 'closed', 'Lò lửa khoá lại, than đi theo đôi vai sư cô Tro.'],
  ['mo', 'wake', 'Bé Mơ dậy ăn sáng.'],
  ['mo', 'sleep', 'Bé Mơ thấy mặt mẹ rồi mới xuống thuyền.'],
  ['grain', 'eat', 'Thóc giống xay cho dân no mùa đông.'],
  ['grain', 'sow', 'Thóc giống gieo xuống đồng.'],
  ['mail', 'deliver', 'Một nghìn hai trăm bức thư tới tay người nhận.'],
  ['mail', 'burn', 'Thư cháy sưởi chín xóm. Bác Tem thuộc lòng.'],
  ['pot', 'share', 'Nồi cơm chia cho cả Chợ Cát.'],
  ['pot', 'keep', 'Miếng cháy để phần thằng út.'],
  ['anchor', 'raise', 'Tàu Cả nhổ neo về bến.'],
  ['anchor', 'stay', 'Tàu Cả nằm yên, có lửa trong khoang.'],
  ['nep', 'sorry', 'Park xin lỗi bà Nếp.'],
  ['nep', 'listen', 'Park ngồi nghe bà Nếp kể hết.'],
  ['order', 'read', 'Tờ lệnh đốt làng được đọc to.'],
  ['order', 'melt', 'Bộ giáp rỗng thành bốn mươi lưỡi cày.'],
  ['bear', 'mo', 'Con gấu vải về với bé Mơ.'],
  ['bear', 'to', 'Con gấu vải về với cô Tơ.'],
  ['lamp', 'lit', 'Cây đèn giữ một ngọn nhỏ ở cửa tháp.'],
  ['lamp', 'rest', 'Cây đèn được nghỉ.'],
];

function Credits({ scene, profile }: { scene: StoryScene; profile: ExpeditionProfile | null }) {
  const ending = scene.trigger.kind === 'ending' ? scene.trigger.value : null;
  const flags = profile?.flags ?? {};
  const choices = CHOICE_TEXT.filter(([k, v]) => flags[k] === v);
  return (
    <div className="st-credits">
      <small>Astral Expedition</small>
      <h1>Lửa Quê</h1>
      {ending && <h2>{ending === 'release' ? 'Kết · Buông' : 'Kết · Chia Lửa'}</h2>}
      {choices.length > 0 && <ul className={choices.length > 6 ? 'two' : ''}>{choices.map(([k, , t]) => <li key={k}>{t}</li>)}</ul>}
      {profile && flags.mother_name === true && <p>Mẹ Miran tên Lam.</p>}
      {profile && <p className="dim">{EXPEDITION_REALMS.filter((r) => flags[litFlag(r.mapId)] === true).length}/7 đài lửa đã cháy lại</p>}
      <p className="dim">Cảm ơn bạn đã đi cùng ngọn lửa tới đây.</p>
      <span className="st-next">Nhấn để về lại bản đồ</span>
    </div>
  );
}

interface StoryPlayerProps { scene: StoryScene; onDone: () => void; profile?: ExpeditionProfile | null }

export function StoryPlayer(props: StoryPlayerProps) {
  return <CloseOnError onClose={props.onDone}><StoryPlayerInner {...props} /></CloseOnError>;
}

function StoryPlayerInner({ scene, onDone, profile }: StoryPlayerProps) {
  // chốt dòng thoại lúc mở cảnh, để hồ sơ cập nhật giữa chừng không làm nhảy dòng
  const [who] = useState<ExpeditionProfile | null>(() => profile ?? lastProfile);
  const lines = useMemo(() => visibleStoryLines(scene, who), [scene, who]);
  const [phase, setPhase] = useState<'card' | 'lines' | 'credits' | 'out'>('card');
  const [idx, setIdx] = useState(0);
  const doneRef = useRef(false);
  const line = lines[idx];
  const speaker = STORY_SPEAKERS[line?.speaker ?? 'narrator'] ?? STORY_SPEAKERS.narrator;
  const typing = useTypewriter(phase === 'lines' ? line?.text ?? '' : '', line?.fx === 'hush' ? 1.7 : 1, line?.fx === 'hush' ? 320 : 60);
  const right = Boolean(speaker.portrait && !speaker.portrait.startsWith('hero:'));

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setPhase('out');
    window.setTimeout(onDone, reducedMotion() ? 0 : 420);
  }, [onDone]);

  useEffect(() => {
    playExpeditionSfx('confirm');
    const t = window.setTimeout(() => setPhase((p) => (p === 'card' ? 'lines' : p)), 2300);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase === 'lines' && line?.fx === 'shake') playExpeditionSfx('hit_impact');
  }, [phase, line]);

  const advance = useCallback(() => {
    if (phase === 'card') return setPhase('lines');
    if (phase === 'credits') return finish();
    if (phase !== 'lines') return;
    if (!typing.done) return typing.finish();
    if (idx + 1 < lines.length) return setIdx(idx + 1);
    if (scene.credits) setPhase('credits');
    else finish();
  }, [phase, typing, idx, lines.length, scene.credits, finish]);

  useEffect(() => {
    if (phase === 'lines' && !line) { if (scene.credits) setPhase('credits'); else finish(); }
  }, [phase, line, scene.credits, finish]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isBrowserKey(e)) return;
      e.stopImmediatePropagation();
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (!e.repeat) advance();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (!e.repeat) finish();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [advance, finish]);

  return (
    <div className={`exp-story st phase-${phase} fx-${phase === 'lines' ? line?.fx ?? 'none' : 'none'}`} role="dialog" aria-modal="true" aria-label={scene.titleVi} onClick={advance}>
      <div className="st-bg" style={{ backgroundImage: `url(${expeditionAssetUrl(`battle-scenes/${scene.bgMapId}/backdrop.png`)})` }} />
      <div className="st-mood" style={{ background: MOOD[scene.mood] }} />
      <div className="st-embers" aria-hidden="true">{EMBERS.map((s, i) => <i key={i} style={s} />)}</div>
      <div className="st-bar top" />
      <div className="st-bar bottom" />
      {phase === 'card' && (
        <div className="st-card">
          <small>{scene.chapter === 0 ? 'Mở đầu' : scene.chapter >= 8 ? 'Hồi kết' : `Chương ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][scene.chapter - 1]}`}</small>
          <h1>{scene.titleVi}</h1>
          {scene.subtitleVi && <p>{scene.subtitleVi}</p>}
        </div>
      )}
      {phase === 'lines' && line && (
        <>
          {speaker.portrait && (
            <div key={speaker.portrait} className={`st-portrait ${right ? 'right' : 'left'}`}>
              <StoryPortrait portrait={speaker.portrait} className="st-portrait-img" />
            </div>
          )}
          <div key={idx} className={`st-line ${speaker.nameVi ? (right ? 'right' : 'left') : 'narration'}${line.fx ? ` ${line.fx}` : ''}${speaker.nameVi && !speaker.portrait ? ' bare' : ''}`} style={{ '--who': speaker.color } as CSSProperties}>
            {speaker.nameVi && <b>{speaker.nameVi}</b>}
            <p aria-live="polite" aria-label={plainText(line.text)}><RichText text={line.text} shown={typing.shown} /></p>
            <span className={`st-next ${typing.done ? 'on' : ''}`} aria-hidden="true">▼</span>
          </div>
        </>
      )}
      {phase === 'credits' && <Credits scene={scene} profile={who} />}
      <div className="st-ui">
        <span>{phase === 'lines' ? `${idx + 1}/${lines.length}` : ''}</span>
        <button type="button" onClick={(e) => { e.stopPropagation(); finish(); }}>Bỏ qua <kbd>Esc</kbd></button>
      </div>
    </div>
  );
}

/** Màn chuyển cảnh ngắn (vào trận / qua vùng). */
export function SceneTransition({ kind, label }: { kind: 'battle' | 'warp' | 'boss'; label?: string }) {
  return (
    <div className={`exp-transition ${kind}`}>
      {label && <div className="exp-transition-label">{label}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- sổ Hành Trình

const SCENE_HINT: Record<StoryScene['trigger']['kind'], string> = {
  start: 'Mở đầu', enter: 'Khi đặt chân tới vùng', pre_boss: 'Trước trận Trùm', post_boss: 'Sau trận Trùm',
  after_gk: 'Sau một Gác Cổng', zone: 'Khi tới một khu mới', pre_champion: 'Trước trận Quán Quân', after_champion: 'Sau trận Quán Quân', lit: 'Bên đài lửa vừa thắp', ending: 'Một cái kết',
};

/** Thứ tự kể chuyện trong một chương. */
const SCENE_ORDER: readonly StoryScene['trigger']['kind'][] = ['start', 'enter', 'after_gk', 'zone', 'pre_champion', 'after_champion', 'pre_boss', 'post_boss', 'lit', 'ending'];

export function JournalView({ profile, onReplay }: { profile: ExpeditionProfile; onReplay: (s: StoryScene) => void }) {
  rememberStoryProfile(profile);
  const seen = new Set(profile.storySeen ?? []);
  const open = (s: StoryScene) => seen.has(s.sceneId) || storySceneAllowed(profile, s);
  return (
    <div className="exp-journal st-journal">
      <section className="exp-card">
        <h3>Lửa Quê <small>{EXPEDITION_STORY.filter(open).length}/{EXPEDITION_STORY.length} cảnh</small></h3>
        <div className="st-fires" aria-label="Các đài lửa">
          {EXPEDITION_REALMS.map((r) => {
            const lit = profile.flags?.[litFlag(r.mapId)] === true;
            return <span key={r.mapId} className={lit ? 'on' : ''}><i aria-hidden="true" />{r.nameVi}<small>{lit ? 'Đã thắp' : profile.unlockedMaps.includes(r.mapId) ? 'Còn lạnh' : 'Chưa tới'}</small></span>;
          })}
        </div>
      </section>
      {STORY_CHAPTERS.map((c) => {
        const scenes = EXPEDITION_STORY.filter((s) => s.chapter === c.chapter).sort((a, b) => SCENE_ORDER.indexOf(a.trigger.kind) - SCENE_ORDER.indexOf(b.trigger.kind));
        const any = scenes.some(open);
        return (
          <section key={c.chapter} className={`exp-card exp-journal-ch ${any ? '' : 'locked'}`}>
            <h3>{any ? c.titleVi : c.titleVi.split(' · ')[0]}</h3>
            <div className="st-journal-scenes">
              {scenes.map((s) => open(s)
                ? <button key={s.sceneId} type="button" onClick={() => onReplay(s)}>{s.titleVi}{!seen.has(s.sceneId) && <small>Chưa xem</small>}</button>
                : <span key={s.sceneId} className="locked">{SCENE_HINT[s.trigger.kind]}</span>)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
