/**
 * Giao diện nhiệm vụ: theo dõi trên bản đồ, trang Nhiệm vụ, hội thoại với dân cư, đọc bia ký.
 * Luật nằm ở `shared/src/expedition/quests.ts`; mọi thay đổi đều do máy chủ quyết.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Socket } from 'socket.io-client';
import {
  EXPEDITION_LORE,
  EXPEDITION_LORE_BY_ID,
  EXPEDITION_NPCS_BY_ID,
  EXPEDITION_QUESTS,
  EXPEDITION_QUESTS_BY_ID,
  EXPEDITION_REALMS,
  EXPEDITION_REALMS_BY_ID,
  EXPEDITION_ZONES,
  EXPEDITION_ZONES_BY_ID,
  STORY_SPEAKERS,
  TRACK_FLAG,
  championZoneOf,
  loreFlag,
  npcGreeting,
  npcScriptOf,
  npcTopics,
  npcsIn,
  openChoices,
  parseLines,
  questOffers,
  questReminders,
  questRewardTextVi,
  questStatus,
  questTalks,
  questTurnIns,
  questView,
  storyEndingOf,
  storySceneFor,
  trackedQuest,
  worldClock,
  type ExpeditionProfile,
  type LoreEntry,
  type QuestChoice,
  type QuestDef,
  type QuestObjectiveView,
  type QuestUpdate,
  type QuestView,
  type RealmMapId,
  type SpokenLine,
  type StoryScene,
} from './shared';
import { expeditionApi } from './rpc';
import { playExpeditionSfx } from './sound';
import { CloseOnError, RichText, StoryPlayer, StoryPortrait, isBrowserKey, rememberStoryProfile, useTypewriter } from './story-ui';
import './quest.css';

export interface QuestProps {
  profile: ExpeditionProfile;
  socket: Socket | null;
  busy: boolean;
  run: <T>(fn: () => Promise<T>, onOk?: (r: T) => void) => Promise<void>;
  setProfile: (p: ExpeditionProfile) => void;
  flash: (msg: string) => void;
}

const realmName = (mapId: RealmMapId): string => EXPEDITION_REALMS_BY_ID[mapId]?.nameVi ?? mapId;
const zoneName = (zoneId?: string): string => (zoneId ? EXPEDITION_ZONES_BY_ID[zoneId]?.nameVi ?? '' : '');
/** Tên nơi chốn: khu con nếu có, không thì tên vùng. */
const placeName = (x: { mapId: RealmMapId; zoneId?: string }): string => zoneName(x.zoneId) || realmName(x.mapId);
const npcName = (npcId?: string): string => (npcId ? EXPEDITION_NPCS_BY_ID[npcId]?.nameVi ?? npcId : '');

function objectiveNote(o: QuestObjectiveView, now = Date.now()): string {
  if (o.out) return 'Lửa tắt. Về gặp người giao để nhen lại.';
  if (o.deadline !== undefined && !o.done) {
    const left = Math.ceil((o.deadline - now) / 60_000);
    return left > 0 ? `Còn khoảng ${left} phút. Đừng nghỉ.` : 'Nguội mất rồi. Về gặp người giao để làm lại.';
  }
  if (o.restsLeft !== undefined && !o.done) return o.restsLeft > 0 ? `Còn được nghỉ ${o.restsLeft} lần` : 'Đừng nghỉ nữa, lửa sẽ tắt';
  return o.need > 1 ? `${o.have}/${o.need}` : '';
}

// ---------------------------------------------------------------- theo dõi trên bản đồ

export function QuestTracker(props: { profile: ExpeditionProfile; mapId: RealmMapId }) {
  return <CloseOnError onClose={() => undefined}><TrackerInner {...props} /></CloseOnError>;
}

function TrackerInner({ profile, mapId }: { profile: ExpeditionProfile; mapId: RealmMapId }) {
  useEffect(() => rememberStoryProfile(profile), [profile]);
  const view = useMemo(() => trackedQuest(profile), [profile]);
  const waiting = useMemo(() => npcsIn(profile, mapId).reduce((n, npc) => n + questOffers(profile, npc.npcId).length, 0), [profile, mapId]);
  const stamp = view ? `${view.def.questId}|${view.status}|${view.stageIndex}|${view.objectives.map((o) => o.have).join()}` : '';
  const hereZone = profile.currentZoneId;
  // nhiệm vụ có hạn giờ: vẽ lại mỗi 20 giây để đồng hồ chạy
  const timed = view?.objectives.some((o) => o.deadline !== undefined && !o.done) ?? false;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!timed) return undefined;
    const id = window.setInterval(() => tick((n) => n + 1), 20_000);
    return () => window.clearInterval(id);
  }, [timed]);
  if (!view && !waiting) return null;
  return (
    <aside className="qt" aria-label="Nhiệm vụ đang theo dõi">
      {view && (
        <div key={stamp} className={`qt-box ${view.status}`}>
          <b>{view.def.kind === 'main' && <i aria-hidden="true" />}{view.def.titleVi}</b>
          {view.status === 'ready'
            ? <p className="ready">Về gặp {npcName(view.def.turnIn)}{view.def.turnIn && (EXPEDITION_NPCS_BY_ID[view.def.turnIn].mapId !== mapId || EXPEDITION_NPCS_BY_ID[view.def.turnIn].zoneId !== hereZone) ? ` · ${placeName(EXPEDITION_NPCS_BY_ID[view.def.turnIn])}` : ''}</p>
            : view.objectives.map((o) => (
              <p key={o.textVi} className={o.done ? 'done' : ''}>{o.textVi}{objectiveNote(o) && <span>{objectiveNote(o)}</span>}</p>
            ))}
          {view.status === 'active' && (view.def.mapId !== mapId || (view.def.zoneId && view.def.zoneId !== hereZone)) && <small>{placeName(view.def)}</small>}
        </div>
      )}
      {waiting > 0 && <div className="qt-wait">{waiting} việc có người nhờ ở đây</div>}
    </aside>
  );
}

// ---------------------------------------------------------------- hội thoại

/** Bắt phím trước bảng chính để nhân vật không đi và menu không mở khi đang trò chuyện. */
function useModalKeys(active: boolean, handle: (e: KeyboardEvent) => void): void {
  const ref = useRef(handle);
  ref.current = handle;
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (isBrowserKey(e)) return;
      e.stopImmediatePropagation();
      if (e.key !== 'Tab') e.preventDefault();
      ref.current(e);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [active]);
}

const withGift = (c: QuestChoice): readonly string[] => (c.reward && !c.wrong ? [...c.lines, `~Nhận ${questRewardTextVi(c.reward)}.`] : c.lines);

const isConfirm = (e: KeyboardEvent): boolean => e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space' || e.code === 'KeyE';

type Menu =
  | { at: 'root' }
  | { at: 'offer'; questId: string }
  | { at: 'choose'; questId: string }
  | { at: 'confirm'; questId: string; choiceId: string }
  | { at: 'reply'; topicId: string };

interface Option {
  id: string;
  textVi: string;
  tag?: 'turnin' | 'quest' | 'offer' | 'bye';
  noteVi?: string;
  asked?: boolean;
  act: () => void;
}

/** Hội thoại với dân cư. Chặn phím di chuyển khi mở; gọi onClose khi xong. */
export function NpcDialog(props: QuestProps & { npcId: string; onClose: () => void }) {
  return <CloseOnError onClose={props.onClose}><NpcDialogInner {...props} /></CloseOnError>;
}

function NpcDialogInner({ npcId, profile, socket, setProfile, flash, onClose }: QuestProps & { npcId: string; onClose: () => void }) {
  const npc = Object.hasOwn(EXPEDITION_NPCS_BY_ID, npcId) ? EXPEDITION_NPCS_BY_ID[npcId] : undefined;
  const script = npcScriptOf(npcId);
  const [phase] = useState(() => worldClock(Date.now()).phase);
  const [lines, setLines] = useState<SpokenLine[]>([]);
  const [idx, setIdx] = useState(0);
  const [lastLine, setLastLine] = useState<SpokenLine | null>(null);
  const [menu, setMenu] = useState<Menu>({ at: 'root' });
  const [cursor, setCursor] = useState(0);
  const [pending, setPending] = useState(false);
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  const [scene, setScene] = useState<StoryScene | null>(null);
  const [news, setNews] = useState<QuestUpdate[]>([]);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const after = useRef<() => void>(() => undefined);
  const started = useRef(false);
  const sending = useRef(false);
  const closed = useRef(false);
  const endingChosen = useRef<StoryScene | null>(null);

  const close = useCallback(() => {
    if (closed.current) return;
    // đã chọn kết mà bấm thoát giữa chừng: vẫn cho xem cảnh kết
    if (endingChosen.current) {
      setScene(endingChosen.current);
      endingChosen.current = null;
      return;
    }
    closed.current = true;
    onClose();
  }, [onClose]);

  const say = useCallback((raw: readonly string[], then: () => void) => {
    const parsed = parseLines(profileRef.current, raw);
    if (!parsed.length) return then();
    after.current = then;
    setLastLine(parsed[parsed.length - 1]);
    setLines(parsed);
    setIdx(0);
  }, []);

  const goMenu = useCallback((m: Menu) => {
    setLines([]);
    setMenu(m);
    setCursor(0);
  }, []);
  const goRoot = useCallback(() => goMenu({ at: 'root' }), [goMenu]);

  const send = useCallback(async (body: Record<string, unknown>) => {
    if (sending.current) return null;
    sending.current = true;
    setPending(true);
    try {
      const res = await expeditionApi.quest(socket, body);
      profileRef.current = res.profile;
      setProfile(res.profile);
      // mỗi nhiệm vụ chỉ báo tin mới nhất
      const fresh = [...new Map((res.questUpdates ?? []).map((u) => [u.questId, u])).values()];
      if (fresh.length) setNews(fresh);
      if (fresh.some((u) => u.status === 'done')) playExpeditionSfx('chest_open');
      return res;
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Không gửi được, thử lại nhé.');
      return null;
    } finally {
      sending.current = false;
      setPending(false);
    }
  }, [socket, setProfile, flash]);

  useEffect(() => {
    if (!npc || !script) { close(); return; }
    if (started.current) return;
    started.current = true;
    const talks = questTalks(profile, npcId).flatMap((t) => t.lines);
    say(talks.length ? talks : npcGreeting(profile, npcId, phase), goRoot);
    void send({ action: 'talk', npcId });
  }, [npc, script, npcId, profile, phase, say, goRoot, send, close]);

  useEffect(() => {
    if (!news.length) return;
    const t = window.setTimeout(() => setNews([]), 4200);
    return () => window.clearTimeout(t);
  }, [news]);

  const line = lines[idx];
  const typing = useTypewriter(line?.text ?? '');

  const advance = useCallback(() => {
    if (!line) return;
    if (!typing.done) return typing.finish();
    playExpeditionSfx('cursor');
    if (idx + 1 < lines.length) return setIdx(idx + 1);
    const then = after.current;
    after.current = () => undefined;
    then();
  }, [line, typing, idx, lines.length]);

  // ---- lựa chọn
  const options = useMemo<Option[]>(() => {
    const back: Option = { id: 'back', textVi: 'Để sau', tag: 'bye', act: goRoot };
    const choicesOf = (questId: string) => openChoices(profile, npcId).find((c) => c.def.questId === questId)?.objective;
    if (menu.at === 'offer') {
      const def = EXPEDITION_QUESTS_BY_ID[menu.questId];
      return [
        {
          id: 'accept', textVi: 'Để tôi lo', tag: 'offer', noteVi: questRewardTextVi(def.reward),
          act: () => void send({ action: 'accept', questId: def.questId }).then((r) => {
            if (!r) return;
            playExpeditionSfx('confirm');
            goRoot();
          }),
        },
        back,
      ];
    }
    if (menu.at === 'choose') {
      const o = choicesOf(menu.questId);
      const pick = (choiceId: string) => {
        const choice = o?.choices.find((c) => c.id === choiceId);
        if (!choice) return;
        if (choice.confirmVi) return goMenu({ at: 'confirm', questId: menu.questId, choiceId });
        void send({ action: 'choose', npcId, choiceId }).then((r) => {
          if (r) say(withGift(choice), choice.wrong ? () => goMenu(menu) : goRoot);
        });
      };
      return [...(o?.choices ?? []).map((c) => ({ id: c.id, textVi: c.textVi, tag: 'quest' as const, act: () => pick(c.id) })), back];
    }
    if (menu.at === 'confirm') {
      const choice = choicesOf(menu.questId)?.choices.find((c) => c.id === menu.choiceId);
      return [
        { id: 'no', textVi: 'Nghĩ lại đã', tag: 'bye', act: () => goMenu({ at: 'choose', questId: menu.questId }) },
        {
          id: 'yes', textVi: 'Chắc chắn', tag: 'quest',
          act: () => void send({ action: 'choose', npcId, choiceId: menu.choiceId }).then((r) => {
            if (!r || !choice) return;
            const ending = choice.set?.[0] === 'ending' ? storyEndingOf(r.profile) : null;
            const next = ending ? storySceneFor({ kind: 'ending', value: ending }) : undefined;
            endingChosen.current = next ?? null;
            say(withGift(choice), next ? () => { endingChosen.current = null; setScene(next); } : goRoot);
          }),
        },
      ];
    }
    if (menu.at === 'reply') {
      const topic = script?.topics.find((t) => t.id === menu.topicId);
      return (topic?.replies ?? []).map((r) => ({ id: r.id, textVi: r.textVi, act: () => say(r.lines, goRoot) }));
    }
    const out: Option[] = [];
    for (const def of questTurnIns(profile, npcId)) {
      out.push({
        id: `t:${def.questId}`, textVi: `Báo tin: ${def.titleVi}`, tag: 'turnin',
        act: () => void send({ action: 'turn_in', questId: def.questId }).then((r) => { if (r) say([...(def.thanks ?? []), `~Nhận ${questRewardTextVi(def.reward)}.`], goRoot); }),
      });
    }
    const heard = new Set<string>();
    for (const { def, objective } of openChoices(profile, npcId)) {
      heard.add(def.questId);
      out.push({ id: `c:${def.questId}`, textVi: objective.textVi, tag: 'quest', act: () => say(objective.lines, () => goMenu({ at: 'choose', questId: def.questId })) });
    }
    for (const def of questOffers(profile, npcId)) {
      out.push({ id: `o:${def.questId}`, textVi: def.titleVi, tag: 'offer', noteVi: 'Việc nhờ', act: () => say(def.offer ?? [def.summaryVi], () => goMenu({ at: 'offer', questId: def.questId })) });
    }
    for (const def of questReminders(profile, npcId)) {
      if (heard.has(def.questId)) continue;
      out.push({ id: `r:${def.questId}`, textVi: `Về chuyện "${def.titleVi}"`, act: () => say(def.remind ?? [], goRoot) });
    }
    for (const t of npcTopics(profile, npcId, phase)) {
      out.push({
        id: `p:${t.id}`, textVi: t.textVi, asked: asked.has(t.id),
        act: () => {
          setAsked((s) => new Set([...s, t.id]));
          say(t.lines, t.replies?.length ? () => goMenu({ at: 'reply', topicId: t.id }) : goRoot);
        },
      });
    }
    out.push({ id: 'bye', textVi: 'Chào tạm biệt', tag: 'bye', act: () => (script ? say([script.bye], close) : close()) });
    return out;
  }, [menu, profile, npcId, script, phase, asked, send, say, goMenu, goRoot, close]);

  const at = Math.min(cursor, Math.max(0, options.length - 1));
  const choose = (i: number) => {
    if (pending || line) return;
    const o = options[i];
    if (!o) return;
    playExpeditionSfx('confirm');
    o.act();
  };

  useModalKeys(!scene, (e) => {
    if (e.code === 'Escape') { if (!e.repeat) close(); return; }
    if (line) { if (isConfirm(e) && !e.repeat) advance(); return; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { setCursor((at + 1) % options.length); playExpeditionSfx('cursor'); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { setCursor((at + options.length - 1) % options.length); playExpeditionSfx('cursor'); }
    else if (isConfirm(e) && !e.repeat) choose(at);
    else if (/^Digit[1-9]$/.test(e.code) && !e.repeat) choose(Number(e.code.slice(5)) - 1);
  });

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { listRef.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [at, menu]);

  if (!npc) return null;
  if (scene) {
    return (
      <StoryPlayer
        scene={scene} profile={profileRef.current}
        onDone={() => {
          // đánh dấu đã xem ngay trên máy rồi đóng liền; máy chủ ghi sau, mạng chậm cũng không giữ người chơi lại
          const now = profileRef.current;
          if (!now.storySeen?.includes(scene.sceneId)) setProfile({ ...now, storySeen: [...(now.storySeen ?? []), scene.sceneId] });
          void expeditionApi.markStorySeen(socket, scene.sceneId).catch((e: Error) => flash(e.message));
          if (closed.current) return;
          closed.current = true;
          onClose();
        }}
      />
    );
  }

  // lúc chọn lời vẫn giữ câu vừa nghe để đọc lại
  const spoken = line ?? (menu.at === 'offer' || pending ? null : lastLine);
  const hero = spoken && spoken.who !== 'npc' && spoken.who !== 'narrator' ? STORY_SPEAKERS[spoken.who] : undefined;
  const narrating = spoken?.who === 'narrator';
  const color = hero?.color ?? npc.color;
  const confirmText = menu.at === 'confirm' && !line
    ? openChoices(profile, npcId).find((c) => c.def.questId === menu.questId)?.objective.choices.find((c) => c.id === menu.choiceId)?.confirmVi
    : undefined;
  return (
    <div className="qd" role="dialog" aria-modal="true" aria-label={`Nói chuyện với ${npc.nameVi}`} style={{ '--who': color } as CSSProperties}>
      <div className="qd-shade" onClick={() => line && advance()} />
      {news.length > 0 && <div className="qd-news" role="status">{news.map((u) => <span key={u.questId + u.textVi} className={u.status}>{u.textVi}</span>)}</div>}
      {!line && (
        <div className="qd-options" ref={listRef} role="menu">
          {confirmText && <p className="qd-confirm">{confirmText}</p>}
          {options.map((o, i) => (
            <button key={o.id} type="button" role="menuitem" className={`qd-opt ${o.tag ?? ''} ${i === at ? 'on' : ''} ${o.asked ? 'asked' : ''}`} disabled={pending}
              onMouseEnter={() => setCursor(i)} onClick={() => choose(i)}>
              <kbd>{i + 1}</kbd><span>{o.textVi}</span>{o.noteVi && <small>{o.noteVi}</small>}
            </button>
          ))}
        </div>
      )}
      <div className={`qd-box ${narrating ? 'narrating' : ''}`} onClick={() => line && advance()}>
        <div className={`qd-face ${hero ? 'hero' : ''}`} key={hero ? spoken?.who : 'npc'}>
          <StoryPortrait portrait={hero ? hero.portrait : `npc:${npcId}`} className="qd-face-img" />
        </div>
        <div className="qd-text">
          <header><b>{hero ? hero.nameVi : npc.nameVi}</b>{!hero && <small>{npc.roleVi}</small>}</header>
          {line
            ? <p className={narrating ? 'narr' : ''} aria-live="polite" aria-label={line.text.replace(/\*/g, '')}><RichText text={line.text} shown={typing.shown} /></p>
            : spoken
              ? <p className={narrating ? 'narr past' : 'past'}><RichText text={spoken.text} /></p>
              : <p className="wait">{pending ? 'Đang chờ…' : menu.at === 'offer' ? EXPEDITION_QUESTS_BY_ID[menu.questId].summaryVi : ''}</p>}
          <footer>
            <span><kbd>E</kbd> {line ? 'Tiếp' : 'Chọn'}</span>
            {!line && <span><kbd>↑</kbd><kbd>↓</kbd> Đổi</span>}
            <button type="button" onClick={(e) => { e.stopPropagation(); close(); }}><kbd>Esc</kbd> Rời đi</button>
            {line && <i className={`qd-next ${typing.done ? 'on' : ''}`} aria-hidden="true">▼</i>}
          </footer>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- bia ký

const LOOK_VI: Record<LoreEntry['look'], string> = { stone: 'Bia ký', page: 'Trang giấy', thing: 'Dấu vết', bubble: 'Bong bóng tiếng' };

/** Đọc bia ký / nhật ký rơi. */
export function LoreReader(props: QuestProps & { loreId: string; onClose: () => void }) {
  return <CloseOnError onClose={props.onClose}><LoreReaderInner {...props} /></CloseOnError>;
}

function LoreReaderInner({ loreId, profile, socket, setProfile, flash, onClose }: QuestProps & { loreId: string; onClose: () => void }) {
  const lore = Object.hasOwn(EXPEDITION_LORE_BY_ID, loreId) ? EXPEDITION_LORE_BY_ID[loreId] : undefined;
  const [news, setNews] = useState<QuestUpdate[]>([]);
  const [remarks] = useState(() => (lore?.remark ? parseLines(profile, lore.remark) : []));
  const sent = useRef(false);

  useEffect(() => {
    if (!lore) { onClose(); return; }
    if (sent.current) return;
    sent.current = true;
    playExpeditionSfx('card_reveal');
    expeditionApi.quest(socket, { action: 'read', loreId })
      .then((r) => { setProfile(r.profile); setNews([...new Map((r.questUpdates ?? []).map((u) => [u.questId, u])).values()]); })
      .catch((e: Error) => flash(e.message));
  }, [lore, loreId, socket, setProfile, flash, onClose]);

  useModalKeys(true, (e) => { if (!e.repeat && (e.code === 'Escape' || isConfirm(e))) onClose(); });

  if (!lore) return null;
  return (
    <div className="ql" role="dialog" aria-modal="true" aria-label={lore.titleVi} onClick={onClose}>
      <article className={`ql-slab ${lore.look}`} onClick={(e) => e.stopPropagation()}>
        <small>{LOOK_VI[lore.look]} · {placeName(lore)}</small>
        <h2>{lore.titleVi}</h2>
        <div className="ql-lines">{lore.lines.map((l, i) => <p key={i} style={{ animationDelay: `${250 + i * 420}ms` }}><RichText text={l.replace(/^~/, '')} /></p>)}</div>
        {remarks.length > 0 && (
          <div className="ql-remarks" style={{ animationDelay: `${400 + lore.lines.length * 420}ms` }}>
            {remarks.map((r, i) => {
              const sp = STORY_SPEAKERS[r.who];
              return (
                <p key={i} className={sp?.nameVi ? '' : 'narr'} style={{ '--who': sp?.color } as CSSProperties}>
                  {sp?.portrait && <StoryPortrait portrait={sp.portrait} className="ql-face" />}
                  <span>{sp?.nameVi && <b>{sp.nameVi}</b>}<RichText text={r.text} /></span>
                </p>
              );
            })}
          </div>
        )}
        {news.length > 0 && <div className="ql-news" role="status">{news.map((u) => <span key={u.questId + u.textVi}>{u.textVi}</span>)}</div>}
        <button type="button" className="ql-close" onClick={onClose}><kbd>E</kbd> Gấp lại</button>
      </article>
    </div>
  );
}

// ---------------------------------------------------------------- trang Nhiệm vụ

type Tab = 'on' | 'open' | 'done' | 'log';
const TAB_VI: Record<Tab, string> = { on: 'Đang làm', open: 'Chưa nhận', done: 'Đã xong', log: 'Nhật ký thế giới' };

export function QuestPage({ profile, socket, busy, run, setProfile }: QuestProps) {
  useEffect(() => rememberStoryProfile(profile), [profile]);
  const views = useMemo(() => {
    const all = EXPEDITION_QUESTS.map((q) => questView(profile, q.questId)!);
    return {
      on: all.filter((v) => v.status === 'active' || v.status === 'ready'),
      open: all.filter((v) => (v.status === 'available' || v.status === 'locked') && profile.unlockedMaps.includes(v.def.mapId) && v.def.kind === 'side' && (!v.def.zoneId || (profile.visitedZones ?? []).includes(v.def.zoneId))),
      done: all.filter((v) => v.status === 'done'),
    };
  }, [profile]);
  const [tab, setTab] = useState<Tab>('on');
  const [picked, setPicked] = useState<string | null>(null);
  const tracked = trackedQuest(profile)?.def.questId;
  const list = tab === 'log' ? [] : views[tab];
  const view = list.find((v) => v.def.questId === picked) ?? list.find((v) => v.def.questId === tracked) ?? list.find((v) => v.status !== 'locked') ?? list[0];
  const track = (questId: string) => void run(() => expeditionApi.quest(socket, { action: 'track', questId }), (r) => setProfile(r.profile));
  const loreRead = EXPEDITION_LORE.filter((l) => profile.flags?.[loreFlag(l.loreId)] === true).length;

  return (
    <div className="qp">
      <nav className="qp-tabs" role="tablist">
        {(Object.keys(TAB_VI) as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); setPicked(null); }}>
            {TAB_VI[t]} <small>{t === 'log' ? `${loreRead}/${EXPEDITION_LORE.length}` : views[t].length}</small>
          </button>
        ))}
      </nav>
      {tab === 'log' ? <WorldLog profile={profile} /> : list.length === 0 ? (
        <p className="qp-empty">{tab === 'on' ? 'Chưa có việc nào. Hỏi chuyện dân cư trên bản đồ xem ai cần giúp.' : tab === 'open' ? 'Không còn ai nhờ việc ở những vùng đã tới.' : 'Chưa xong việc nào.'}</p>
      ) : (
        <div className="qp-cols">
          <div className="qp-list">
            {EXPEDITION_REALMS.filter((r) => list.some((v) => v.def.mapId === r.mapId)).map((r) => (
              <section key={r.mapId}>
                <h4>{r.nameVi}</h4>
                {list.filter((v) => v.def.mapId === r.mapId).map((v) => (
                  <button key={v.def.questId} type="button" className={`qp-row ${v.status} ${v === view ? 'on' : ''}`} onClick={() => setPicked(v.def.questId)}>
                    <i className={v.def.kind} aria-hidden="true" />
                    <span>{v.status === 'locked' ? 'Chưa tới lúc' : v.def.titleVi}</span>
                    {v.status === 'ready' && <small>Về báo tin</small>}
                    {v.def.questId === tracked && tab === 'on' && <small>Theo dõi</small>}
                  </button>
                ))}
              </section>
            ))}
          </div>
          {view && <QuestDetail view={view} pinned={profile.flags?.[TRACK_FLAG] === view.def.questId} busy={busy} onTrack={track} />}
        </div>
      )}
    </div>
  );
}

function lockedHint(def: QuestDef): string {
  const w = def.when;
  if (w?.boss) return `Mở sau khi hạ Trùm ${realmName(EXPEDITION_REALMS.find((r) => r.bossAltar.bossId === w.boss)?.mapId ?? def.mapId)}.`;
  if (w?.champion) return `Mở sau khi hạ Quán Quân ở ${zoneName(championZoneOf(w.champion))}.`;
  if (w?.zone) return `Mở sau khi tới ${zoneName(w.zone)}.`;
  if (w?.gk) return 'Mở sau khi vượt thêm Gác Cổng.';
  if (w?.questDone) return `Mở sau nhiệm vụ "${EXPEDITION_QUESTS_BY_ID[w.questDone]?.titleVi}".`;
  return 'Chưa tới lúc.';
}

function QuestDetail({ view, pinned, busy, onTrack }: { view: QuestView; pinned: boolean; busy: boolean; onTrack: (questId: string) => void }) {
  const { def, status } = view;
  if (status === 'locked') return <article className="qp-detail"><h3>Chưa tới lúc</h3><p className="qp-sum">{lockedHint(def)}</p></article>;
  return (
    <article className="qp-detail">
      <small>{def.kind === 'main' ? 'Chính tuyến' : 'Việc nhờ'} · {placeName(def)}</small>
      <h3>{def.titleVi}</h3>
      <p className="qp-sum">{status === 'done' ? def.doneVi : def.summaryVi}</p>
      {status === 'available' && def.giver && <p className="qp-who"><StoryPortrait portrait={`npc:${def.giver}`} className="qp-face" /><span>Gặp <b>{npcName(def.giver)}</b><small>{EXPEDITION_NPCS_BY_ID[def.giver].roleVi} · {placeName(EXPEDITION_NPCS_BY_ID[def.giver])}</small></span></p>}
      {status === 'ready' && def.turnIn && <p className="qp-who"><StoryPortrait portrait={`npc:${def.turnIn}`} className="qp-face" /><span>Về báo tin cho <b>{npcName(def.turnIn)}</b><small>{placeName(EXPEDITION_NPCS_BY_ID[def.turnIn])}</small></span></p>}
      {status === 'active' && (
        <>
          <p className="qp-stage">{view.stageTextVi}</p>
          <ul className="qp-objs">
            {view.objectives.map((o) => <li key={o.textVi} className={o.done ? 'done' : ''}><span>{o.textVi}</span>{objectiveNote(o) && <small>{objectiveNote(o)}</small>}{o.need > 1 && <i className="qp-bar" style={{ '--p': `${(100 * o.have) / o.need}%` } as CSSProperties} />}</li>)}
          </ul>
          <ol className="qp-steps" aria-label={`Chặng ${view.stageIndex + 1} trên ${def.stages.length}`}>{def.stages.map((s, i) => <li key={i} className={i < view.stageIndex ? 'done' : i === view.stageIndex ? 'on' : ''} />)}</ol>
        </>
      )}
      <p className="qp-reward"><small>{status === 'done' ? 'Đã nhận' : 'Thưởng'}</small>{questRewardTextVi(def.reward)}</p>
      {(status === 'active' || status === 'ready') && (
        <button type="button" className={pinned ? 'on' : ''} disabled={busy} onClick={() => onTrack(pinned ? '' : def.questId)}>{pinned ? 'Bỏ ghim' : 'Ghim lên bản đồ'}</button>
      )}
    </article>
  );
}

function WorldLog({ profile }: { profile: ExpeditionProfile }) {
  const [open, setOpen] = useState<string | null>(null);
  const done = EXPEDITION_QUESTS.filter((q) => questStatus(profile, q.questId) === 'done');
  return (
    <div className="qp-log">
      {EXPEDITION_REALMS.filter((r) => profile.unlockedMaps.includes(r.mapId)).map((r) => {
        const places = [{ zoneId: undefined, nameVi: '' }, ...EXPEDITION_ZONES.filter((z) => z.mapId === r.mapId && (profile.visitedZones ?? []).includes(z.zoneId))];
        return (
          <section key={r.mapId}>
            <h3>{r.nameVi}</h3>
            {done.filter((q) => q.mapId === r.mapId).map((q) => <p key={q.questId} className="qp-done">{q.doneVi}</p>)}
            {places.map((z) => (
              <div key={z.zoneId ?? r.mapId}>
                {z.nameVi && <h4>{z.nameVi}</h4>}
                <div className="qp-lores">
                  {EXPEDITION_LORE.filter((l) => l.mapId === r.mapId && l.zoneId === z.zoneId).map((l) => profile.flags?.[loreFlag(l.loreId)] === true ? (
                    <div key={l.loreId} className="qp-lore">
                      <button type="button" aria-expanded={open === l.loreId} className={open === l.loreId ? 'on' : ''} onClick={() => setOpen(open === l.loreId ? null : l.loreId)}>{l.titleVi}</button>
                      {open === l.loreId && <blockquote>{l.lines.map((t, i) => <p key={i}><RichText text={t.replace(/^~/, '')} /></p>)}</blockquote>}
                    </div>
                  ) : <span key={l.loreId} className="locked">Chưa tìm thấy</span>)}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
