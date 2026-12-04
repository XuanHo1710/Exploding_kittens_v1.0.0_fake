/**
 * HUD trận đấu toàn màn hình: thứ tự lượt bên trái, thanh máu mục tiêu ở giữa trên, menu lệnh chéo cạnh
 * nhân vật đang hành động, thẻ nhân vật đang hành động ở góc dưới phải. Chỉ hiện thứ đang cần cho lượt hiện tại.
 *
 * Phím: 1 Tấn công · 2/K Kỹ năng · 3/L Vật phẩm · ↑/↓ hoặc W/S rồi E để chọn · 1..9 chọn nhanh · ←/→ hoặc A/D đổi mục tiêu · Esc quay lại.
 * Chiêu có lựa chọn kèm (`HeroKit.choices`) mở thêm bảng chọn (battle-choice.tsx).
 * Đánh thường nhanh, đổi người ra đòn, Đỡ / Né dùng phím người chơi tự gán (xử lý ở ExpeditionBoard).
 */

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  AFFINITY_LABELS_VI,
  BATTLE_SUPPLIES,
  ELEMENT_LABELS_VI,
  EXPEDITION_BOSSES_BY_ID,
  EXPEDITION_HEROES_BY_ID,
  EXPEDITION_SKILLS_BY_ID,
  affinityOf,
  heroCombatSkillIds,
  heroKitOf,
  resolveSkillFor,
  selectablePartyActors,
  skillApCost,
  type BattleSessionState,
  type BattleSupply,
  type CombatSkillDefinition,
  type CombatantRuntime,
  type KitChoice,
} from './shared';
import { BATTLE_CANVAS_H, BATTLE_CANVAS_W, getCombatantScreenAnchor, isBigEnemy, isTargetable, type BattleVisualState } from './battleRenderer';
import type { Battle3DStage } from './battle3d';
import { CinemaLayer, HurtEdge, TelegraphBanner, useVisPulse } from './battle-cinema';
import { ChoicePanel, type PendingChoice } from './battle-choice';
import { MechStack, TraitBadges, foeHuds, heroHuds } from './battle-mech-hud';
import { battleOptions, setBattleOption } from './battle-options';
import { RealtimeHud } from './battle-realtime-hud';
import { CharmIcon } from './progression-ui';
import { expeditionAssetUrl } from './store';
import { playExpeditionSfx } from './sound';
import { SkillGlyph, portraitUrl } from './menu-ui';
import { BattleStatusRow, battleStatusTitle } from './battle-status';
import { FOE_ANSWER_LABEL_VI, FOE_MOVE_ATLAS, foeCue, foeIconPosition, freshlyReady, skillReadiness, ultCharge, type FoeAnswer, type SkillReadiness } from './battle-hud-icons';
import { controlCodes, keyLabel, loadBindings } from './controls';
import { BOSS_SIGNATURES, CHAMPION_SIGNATURES, GATE_SIGNATURES } from './shared';

/** Câu chỉ cách đối phó chiêu đặc trưng của Trùm, Gác Cổng, Quán Quân, tra theo moveId. */
const COUNTER_BY_MOVE: ReadonlyMap<string, string> = new Map([
  ...Object.values(BOSS_SIGNATURES).flat(),
  ...Object.values(GATE_SIGNATURES),
  ...Object.values(CHAMPION_SIGNATURES),
].map((sig) => [sig.moveId, sig.counterVi] as const));
import './battle-hud.css';

type Command = 'main' | 'skills' | 'items';

export interface SkillCutIn {
  id: number;
  heroId: string;
  nameVi: string;
  element: string;
  ult: boolean;
}

const ELEMENT_INK: Record<string, string> = {
  Verdant: '#8fe0a2', Frost: '#a9dcff', Solar: '#ffd77a', Tide: '#7fd6e6', Pyre: '#ff9b6a', Astral: '#d4a8ff',
};

/** Cut-in kiểu manga: hai dải đen khép lại chỉ chừa khung hẹp giữa màn, tia tốc độ, chân dung cắt mắt và tên chiêu. */
function MangaCutIn({ cut }: { cut: SkillCutIn }) {
  const ink = ELEMENT_INK[cut.element] ?? '#f2d896';
  return (
    <div className={`ui-manga ${cut.ult ? 'ult' : ''}`} key={cut.id} aria-hidden="true" style={{ ['--ink-c' as string]: ink }}>
      <div className="ui-manga-bar top">
        <span className="ui-manga-eyes" style={{ backgroundImage: `url("${portraitUrl(cut.heroId)}")` }} />
        <span className="ui-manga-dots" />
      </div>
      <div className="ui-manga-speed" />
      <div className="ui-manga-flash" />
      <div className="ui-manga-bar bottom">
        <span className="ui-manga-dots" />
        <strong data-text={cut.nameVi}>{cut.nameVi}</strong>
        {cut.ult && <em>Tuyệt kỹ</em>}
      </div>
    </div>
  );
}

/** Lựa chọn kèm chiêu lúc này (rỗng: chiêu ra đòn luôn). */
function choicesOf(s: BattleSessionState, actor: CombatantRuntime | undefined, skill: CombatSkillDefinition): KitChoice[] {
  if (!actor || actor.side !== 'party') return [];
  try {
    return heroKitOf(actor.templateId)?.choices?.(s, actor, skill) ?? [];
  } catch {
    return [];
  }
}

function costOf(actor: CombatantRuntime, skill: CombatSkillDefinition, choices: readonly KitChoice[]): number {
  const open = choices.filter((c) => !c.disabled);
  return open.length ? Math.min(...open.map((c) => skillApCost(actor, skill, c.id))) : skillApCost(actor, skill);
}

const SCOPE_VI: Record<string, string> = { single_enemy: 'Một địch', all_enemies: 'Mọi địch', single_ally: 'Một đồng đội', all_allies: 'Cả đội', self: 'Bản thân' };

/** Một dòng của thanh chiêu: AP cần, đã sẵn sàng chưa, vòng tích nộ (tuyệt kỹ). */
interface SkillRow { sk: CombatSkillDefinition; list: KitChoice[]; ap: number; state: SkillReadiness; ult: boolean; charge: number }

const foeAtlasImage = `url("${expeditionAssetUrl(FOE_MOVE_ATLAS)}")`;

/** Một ô của atlas icon đòn quái / cách đáp trả. */
function FoeIcon({ id, sub }: { id: string; sub?: boolean }) {
  return <i className={`bh-foe-icon ${sub ? 'sub' : ''}`} aria-hidden="true" data-icon={id} style={{ backgroundImage: foeAtlasImage, ...foeIconPosition(id) }} />;
}

export function BattleHud(props: {
  session: BattleSessionState;
  vis: BattleVisualState;
  /** camera điện ảnh 3D khi ra đòn (tắt được trong Cài đặt) */
  cinematic: boolean;
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  menuOpen: boolean;
  defending: boolean;
  attackerUid: string;
  setAttackerUid: (uid: string) => void;
  parryKey: string;
  dodgeKey: string;
  basicKey: string;
  switchKey: string;
  targetUid?: string;
  setTargetUid: (u: string) => void;
  onSkill: (s: CombatSkillDefinition, choice?: string) => void;
  onDefense: (a: 'parry' | 'dodge' | 'counter', at?: number) => void;
  counterKey: string;
  /** Tuyệt Kỹ của quái: nền xám đen + nhắc bấm W đúng lúc */
  special: { beatAt: number; nameVi: string; done: boolean; aoe?: boolean } | null;
  onItem: (item: BattleSupply, targetUid: string) => void;
  onRetreat: () => void;
  cutIn: SkillCutIn | null;
}) {
  const { session: s, canvasRef, menuOpen, defending, attackerUid, setAttackerUid, targetUid, setTargetUid, onSkill, onDefense, onItem } = props;
  const pulse = useVisPulse(props.vis, s);
  const cinema = pulse.cinema;
  const ready = menuOpen ? selectablePartyActors(s) : [];
  const actor = ready.find((u) => u.unitUid === attackerUid) ?? ready[0] ?? s.combatants.find((c) => c.unitUid === s.activeActorUid);
  const party = s.combatants.filter((c) => c.side === 'party');
  const alive = s.combatants.filter((c) => c.side === 'enemy' && c.alive);
  const open = alive.filter(isTargetable);
  const bigs = alive.filter((e) => isBigEnemy(s, e)).slice(0, 3);
  const focus = open.find((e) => e.unitUid === targetUid) ?? open[0] ?? alive[0];
  const def = actor?.side === 'party' ? EXPEDITION_HEROES_BY_ID[actor.templateId] : undefined;
  const basic = def ? EXPEDITION_SKILLS_BY_ID[def.skillIds[0]] : undefined;
  const skills = def && actor
    ? heroCombatSkillIds(def)
      .filter((id) => actor.unlockedSkillIds?.includes(id) && (!actor.equippedSkillIds || actor.equippedSkillIds.includes(id)))
      .map((id) => EXPEDITION_SKILLS_BY_ID[id])
      .filter(Boolean)
    : [];
  const [command, setCommand] = useState<Command>('main');
  const [hover, setHover] = useState(0);
  const [allyId, setAllyId] = useState('');
  const [pending, setPending] = useState<PendingChoice | null>(null);
  const [confirmRetreat, setConfirmRetreat] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [aim, setAim] = useState<string>();
  // màn xám đen + nhắc W chỉ bật ~0,95 s trước nhát Tuyệt Kỹ (đòn chốt của Trùm không báo trước)
  const [specialOn, setSpecialOn] = useState(false);
  const specialBeat = props.special?.beatAt;
  useEffect(() => {
    setSpecialOn(false);
    if (specialBeat === undefined) return;
    const t = window.setTimeout(() => { setSpecialOn(true); playExpeditionSfx('boss_phase'); }, Math.max(0, specialBeat - 950 - performance.now()));
    return () => window.clearTimeout(t);
  }, [specialBeat]);

  // sân khấu 3D three.js: renderBattleCanvas gọi stage.frame() mỗi khung rồi vẽ lớp phủ lên canvas 2D trong suốt
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const [is3d, setIs3d] = useState(false);
  useEffect(() => {
    const gl = glRef.current;
    if (!props.cinematic || !gl) return;
    const vis = props.vis;
    let stage: Battle3DStage | undefined;
    let cancelled = false;
    // máy thu hồi ngữ cảnh đồ hoạ giữa trận: lùi về bản vẽ 2D, trận vẫn chạy tiếp
    const onLost = (e: Event) => {
      e.preventDefault();
      if (cancelled) return;
      if (stage && vis.view3d === stage) delete vis.view3d;
      setIs3d(false);
    };
    gl.addEventListener('webglcontextlost', onLost);
    void import('./battle3d').then(({ Battle3DStage: Stage }) => {
      if (cancelled) return;
      stage = new Stage(gl);
      vis.view3d = stage;
      setIs3d(true);
    }).catch(() => {
      // Nếu WebGL hoặc module 3D không khởi tạo được, canvas 2D tiếp tục hiển thị trận đấu.
    });
    return () => {
      cancelled = true;
      gl.removeEventListener('webglcontextlost', onLost);
      if (stage && vis.view3d === stage) delete vis.view3d;
      setIs3d(false);
      stage?.dispose();
    };
  }, [props.cinematic, props.vis]);
  useEffect(() => { setCommand('main'); setHover(0); setAllyId(''); setPending(null); setOptionsOpen(false); setConfirmRetreat(false); }, [s.round, s.activeActorUid, attackerUid, menuOpen]);

  // mục tiêu đang chọn vừa gục hoặc vừa lặn: chuyển sang địch chọn được
  const focusUid = focus?.unitUid;
  useEffect(() => {
    if (menuOpen && focusUid && focusUid !== targetUid) setTargetUid(focusUid);
  }, [menuOpen, focusUid, targetUid, setTargetUid]);

  const introOn = cinema?.kind === 'intro';
  const playerTurn = Boolean(menuOpen && actor?.side === 'party' && !introOn);
  // Camera chỉ theo mục tiêu ĐÃ CHỌN (bấm / phím), không theo chuột đang rê: rê chuột làm camera xoay
  // → quái dưới con trỏ dịch đi → mất "ngắm" → camera quay lại … thành vòng lặp giật hình.
  props.vis.cameraFocus = {
    actorUid: actor?.side === 'party' ? actor.unitUid : undefined,
    targetUid: focusUid,
    menu: playerTurn,
    mode: command === 'skills' ? 'skills' : command === 'items' ? 'items' : 'command',
  };
  props.vis.hoverUid = aim;

  // thanh chiêu: AP cần, sẵn sàng chưa; tuyệt kỹ có vòng tích nộ
  const skillRows: SkillRow[] = playerTurn && actor ? skills.map((sk) => {
    const list = choicesOf(s, actor, sk);
    const ap = costOf(actor, sk, list);
    const ult = sk.slotKind === 'ultimate';
    return { sk, list, ap, state: skillReadiness(actor.ap, ap), ult, charge: ult ? ultCharge(actor.ap, ap) : 0 };
  }) : [];
  // chiêu vừa đủ AP so với lượt trước của chính Anh Hùng này thì loé sáng một lần
  const lastReady = useRef(new Map<string, ReadonlyMap<string, boolean>>());
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const turnSig = playerTurn && actor ? `${s.battleId}|${actor.unitUid}|${s.round}|${actor.ap}` : '';
  useEffect(() => {
    if (!turnSig || !actor) return;
    const now = new Map(skillRows.map((r) => [r.sk.skillId, r.state.ready]));
    const key = `${s.battleId}|${actor.unitUid}`;
    setFresh(new Set(freshlyReady(lastReady.current.get(key), now)));
    lastReady.current.set(key, now);
    // chỉ chạy khi sang lượt mới hoặc AP đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnSig]);
  const readyCount = skillRows.filter((r) => r.state.ready).length;

  // phím trả lời đòn quái (Nhảy chỉ có ở chế độ chạy né)
  const jumpKey = useMemo(() => keyLabel(controlCodes(loadBindings(), 'jump')[0] ?? ''), []);
  const answerKeys: Record<FoeAnswer, string> = { block: props.parryKey, dodge: props.dodgeKey, counter: props.counterKey, jump: jumpKey };
  const supplies = (Object.keys(BATTLE_SUPPLIES) as BattleSupply[]).map((id) => {
    const stock = s.supplies?.[id] ?? 0;
    const eligible = party.filter((h) => (id === 'revive' ? !h.alive : h.alive));
    const target = eligible.find((h) => h.unitUid === allyId) ?? (id === 'tonic'
      ? [...eligible].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
      : eligible.find((h) => h.unitUid === actor?.unitUid) ?? eligible[0]);
    return { id, stock, target };
  });

  const cycleTarget = (dir: number) => {
    if (!open.length) return;
    const i = Math.max(0, open.findIndex((e) => e.unitUid === focusUid));
    setTargetUid(open[(i + dir + open.length) % open.length].unitUid);
    if (open.length > 1) playExpeditionSfx('cursor');
  };

  /** Chọn chiêu: có lựa chọn kèm thì mở bảng, không thì ra đòn luôn. */
  const pick = (skill: CombatSkillDefinition) => {
    if (!actor || !playerTurn) return;
    const list = choicesOf(s, actor, skill);
    if (actor.ap < costOf(actor, skill, list)) { playExpeditionSfx('timed_miss'); return; }
    // chỉ một cách dùng và không khoá: khỏi hỏi
    if (list.length === 1 && !list[0].disabled) { onSkill(skill, list[0].id); return; }
    if (list.length) { playExpeditionSfx('cursor'); setPending({ skill, choices: list }); return; }
    onSkill(skill);
  };

  // các mục của danh sách đang mở, theo thứ tự từ trên xuống
  const rows: { run: () => void }[] = command === 'main'
    ? [
      { run: () => { setCommand('items'); setHover(0); } },
      { run: () => { if (skills.length) { setCommand('skills'); setHover(0); } } },
      { run: () => { if (basic) pick(basic); } },
    ]
    : command === 'skills'
      ? skills.map((sk) => ({ run: () => pick(sk) }))
      : supplies.map((it) => ({ run: () => { if (it.stock && it.target) onItem(it.id, it.target.unitUid); } }));
  const hot = command === 'main' ? 2 - (hover % 3) : Math.min(hover, rows.length - 1);

  // bàn phím cho menu lệnh (chỉ khi tới lượt người chơi)
  const live = useRef({ command, skills, supplies, basic, playerTurn, cycleTarget, rows, hot, pick, blocked: false, basicChoices: false, confirmRetreat, optionsOpen });
  live.current = {
    command, skills, supplies, basic, playerTurn, cycleTarget, rows, hot, pick,
    blocked: Boolean(pending) || confirmRetreat,
    confirmRetreat,
    optionsOpen,
    basicChoices: Boolean(playerTurn && basic && choicesOf(s, actor, basic).length),
  };
  const basicKey = props.basicKey.toLowerCase();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const st = live.current;
      if (!st.playerTurn || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      const take = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (k === 'escape' && (st.confirmRetreat || st.optionsOpen)) {
        take();
        setConfirmRetreat(false);
        setOptionsOpen(false);
        return;
      }
      if (st.blocked) return;
      if (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd') {
        take();
        if (!e.repeat) st.cycleTarget(k === 'arrowright' || k === 'd' ? 1 : -1);
        return;
      }
      if (k === 'arrowup' || k === 'arrowdown' || k === 'w' || k === 's') {
        take();
        const dir = k === 'arrowdown' || k === 's' ? 1 : -1;
        const n = Math.max(1, st.rows.length);
        playExpeditionSfx('cursor');
        setHover(st.command === 'main' ? (2 - ((st.hot + dir + 3) % 3)) : (st.hot + dir + n) % n);
        return;
      }
      if (e.repeat) return;
      if (k === 'e' || k === 'enter') {
        // nút đang được focus bằng Tab thì để nút tự xử lý Enter
        if (k === 'enter' && (document.activeElement as HTMLElement | null)?.tagName === 'BUTTON') return;
        take();
        st.rows[st.hot]?.run();
        return;
      }
      if (st.command === 'main') {
        if (k === '1' && st.basic) st.pick(st.basic);
        else if (k === basicKey && st.basic && st.basicChoices) st.pick(st.basic);
        else if ((k === '2' || k === 'k') && st.skills.length) { setCommand('skills'); setHover(0); }
        else if (k === '3' || k === 'l') { setCommand('items'); setHover(0); }
        else return;
        take();
        return;
      }
      if (k === 'escape' || k === 'backspace') {
        take();
        setCommand('main');
        setHover(0);
        return;
      }
      if (/^[1-9]$/.test(k)) {
        take();
        st.rows[Number(k) - 1]?.run();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [basicKey]);

  const hovered = playerTurn && !pending && command === 'skills' ? skills[hot] : undefined;

  /** Đổi tọa độ chuột sang tọa độ canvas (canvas phủ kín sân khấu kiểu object-fit: cover) rồi tìm quái gần nhất. */
  const enemyAt = (clientX: number, clientY: number, keep?: string) => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    const k = Math.max(r.width / BATTLE_CANVAS_W, r.height / BATTLE_CANVAS_H);
    const x = (clientX - r.left - (r.width - BATTLE_CANVAS_W * k) / 2) / k;
    const y = (clientY - r.top - (r.height - BATTLE_CANVAS_H * k) / 2) / k;
    let best: CombatantRuntime | undefined;
    let bestD = Infinity;
    for (const e of open) {
      const p3 = props.vis.view3d?.project(e.unitUid);
      const a = p3 ?? getCombatantScreenAnchor(s, e);
      const head = props.vis.view3d?.headOffset(e.unitUid) ?? 88;
      // vùng bấm là elip quanh thân; quái đang được ngắm có vùng bám rộng hơn (trễ) để không nhảy qua lại ở mép
      const d = Math.hypot((x - a.x) / (head * 0.46 + 22), (y - (a.y - head * 0.5)) / (head * 0.6 + 18)) * (e.unitUid === keep ? 0.8 : 1);
      if (d < 1 && d < bestD) { best = e; bestD = d; }
    }
    return best;
  };

  const focusSmall = focus && !isBigEnemy(s, focus) && playerTurn ? focus : undefined;
  const intentTargets = s.enemyIntent && s.enemyIntent.actorUid === s.activeActorUid ? s.enemyIntent.targetUids : [];

  return (
    <div className={`ui-battle bh ${props.special && specialOn && !props.special.done ? 'special-on' : ''} ${cinema ? `cine-on cine-${cinema.kind}` : ''} ${props.cutIn ? 'cut-on' : ''}`}>
      {props.special && specialOn && <SpecialPrompt key={props.special.beatAt} special={props.special} counterKey={props.counterKey} />}
      {/* mỗi lần dựng lại sân 3D cần một canvas mới: ngữ cảnh cũ đã trả cho máy */}
      <canvas key={`${s.battleId}-${props.cinematic}`} ref={glRef} className={`ui-gl3d ${is3d ? 'on' : ''}`} aria-hidden="true" />
      <canvas ref={canvasRef} width={BATTLE_CANVAS_W} height={BATTLE_CANVAS_H} className={`ui-canvas ${aim ? 'aiming' : ''} ${is3d ? 'overlay' : ''}`}
        aria-label="Chiến trường. Bấm vào quái hoặc dùng mũi tên trái phải để chọn mục tiêu."
        onPointerMove={(e) => { const next = enemyAt(e.clientX, e.clientY, aim)?.unitUid; if (next !== aim) setAim(next); }}
        onPointerLeave={() => setAim(undefined)}
        onClick={(e) => { const hit = enemyAt(e.clientX, e.clientY); if (hit) setTargetUid(hit.unitUid); }} />
      <div className="ui-battle-vignette bh-vignette" aria-hidden="true" />
      <HurtEdge at={pulse.hurtAt} />
      {props.cutIn && <MangaCutIn cut={props.cutIn} />}

      {/* thứ tự lượt */}
      <ol className="ui-turns bh-turns" aria-label="Thứ tự lượt">
        {s.turnOrderPreview.slice(0, 7).map((uid, i) => {
          const c = s.combatants.find((x) => x.unitUid === uid);
          if (!c) return null;
          return (
            <li key={uid + i} className={`${c.side} ${i === 0 ? 'now' : ''} ${c.untargetable ? 'hidden-foe' : ''} ${uid === focusUid && playerTurn ? 'aimed' : ''}`} title={c.nameVi}>
              {c.side === 'party'
                ? <img src={portraitUrl(c.templateId)} alt={c.nameVi} />
                : c.spriteRef
                  ? <span className="ui-turn-face" role="img" aria-label={c.nameVi}
                      style={{ backgroundImage: `url("${expeditionAssetUrl(c.spriteRef)}")`, backgroundSize: `600% ${(c.spriteRef.startsWith('units/bosses/') ? 6 : 4) * 100}%` }} />
                  : <span>{c.nameVi.slice(0, 1)}</span>}
            </li>
          );
        })}
      </ol>

      {/* cột giữa phía trên: Trùm / Gác Cổng (quái thường có thanh trên đầu trong canvas), quái đang nhắm, báo đòn */}
      <div className="bh-top">
        {bigs.length > 0 && (
          <div className={`bh-foes n${bigs.length}`} aria-live="polite">
            {bigs.map((e) => (
              <FoeBar key={e.unitUid} unit={e} session={s} on={e.unitUid === focusUid} aim={aim === e.unitUid} solo={bigs.length === 1} onPick={() => { if (isTargetable(e)) setTargetUid(e.unitUid); }} />
            ))}
          </div>
        )}
        {focusSmall && <FocusPlate unit={focusSmall} session={s} count={open.length} index={open.indexOf(focusSmall)} />}
        <TelegraphBanner pulse={pulse} session={s} vis={props.vis} />
        {!cinema && (pulse.telegraph || defending) && <FoeMoveCue session={s} keys={answerKeys} />}
        {pulse.phaseTitle && !cinema && <div className="bh-phase-strip" role="status">{pulse.phaseTitle}</div>}
      </div>
      <CinemaLayer cinema={cinema} vis={props.vis} session={s} />

      {/* menu lệnh */}
      {playerTurn && actor && (
        <div className={`ui-commands ${command} ${pending ? 'behind' : ''}`} key={`${actor.unitUid}-${s.round}-${command}`}>
          {command === 'main' ? (
            <>
              <button type="button" className={`ui-cmd ${hot === 0 ? 'hot' : ''}`} onMouseEnter={() => setHover(2)} onClick={() => { setCommand('items'); setHover(0); }}><kbd>3</kbd><span>Vật phẩm</span></button>
              <button type="button" className={`ui-cmd ${hot === 1 ? 'hot' : ''}`} disabled={!skills.length} onMouseEnter={() => setHover(1)} onClick={() => { setCommand('skills'); setHover(0); }}>
                <kbd>2</kbd><span>Kỹ năng</span>
                {skillRows.length > 0 && (
                  <small className="bh-skillpips" aria-label={`${readyCount}/${skillRows.length} chiêu sẵn sàng`}>
                    {skillRows.map((r) => <i key={r.sk.skillId} className={`${r.state.ready ? 'on' : ''} ${r.ult ? 'ult' : ''} ${fresh.has(r.sk.skillId) ? 'fresh' : ''}`} />)}
                  </small>
                )}
              </button>
              <button type="button" className={`ui-cmd ${hot === 2 ? 'hot' : ''}`} disabled={!basic} onMouseEnter={() => setHover(0)} onClick={() => basic && pick(basic)}><kbd>1</kbd><span>Tấn công</span><small>{props.basicKey} · +{basic?.apGain ?? 1} AP</small></button>
            </>
          ) : (
            <>
              <button type="button" className="ui-cmd back" onClick={() => { setCommand('main'); setHover(0); }}><kbd>Esc</kbd><span>Quay lại</span></button>
              {command === 'skills' && skillRows.map(({ sk, list, ap, state, ult, charge }, i) => {
                const r = resolveSkillFor(actor, sk);
                const offensive = r.skill.targetScope === 'single_enemy' || r.skill.targetScope === 'all_enemies';
                const aff = focus && offensive ? affinityOf(r.element, focus) : null;
                const lit = fresh.has(sk.skillId);
                // chiêu thiếu AP vẫn rê chuột / chọn được để đọc thẻ chiêu; bấm thì kêu "chưa được"
                return (
                  <button key={sk.skillId} type="button" aria-disabled={!state.ready}
                    className={`ui-cmd skill bh-skill ${hot === i ? 'hot' : ''} ${ult ? 'ult' : ''} ${state.ready ? 'ready' : 'short'} ${lit ? 'fresh' : ''}`}
                    aria-label={`${sk.nameVi}. ${state.labelVi}.`} title={state.labelVi}
                    onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => pick(sk)}>
                    <kbd>{i + 1}</kbd>
                    <span className={`bh-skill-icon ${ult && charge >= 1 ? 'full' : ''}`} style={{ ['--fill' as string]: state.fill.toFixed(3), ['--charge' as string]: charge.toFixed(3) }}>
                      <SkillGlyph skill={sk} />
                      {!state.ready && <i className="bh-sweep" aria-hidden="true" />}
                      {!state.ready && <b className="bh-wait" aria-hidden="true">{state.wait}<small>{state.unit === 's' ? 's' : 'AP'}</small></b>}
                      {ult && <i className="bh-ult-ring" aria-hidden="true" />}
                      {lit && <i className="bh-flash" aria-hidden="true" />}
                    </span>
                    <span>{sk.nameVi}</span>
                    {aff === 'weak' && <em className="bh-aff weak" title={AFFINITY_LABELS_VI.weak}>▲</em>}
                    {aff === 'resist' && <em className="bh-aff resist" title={AFFINITY_LABELS_VI.resist}>▼</em>}
                    {list.length > 0 && <em className="bh-more" title={`${list.length} cách dùng`}>{list.map((c) => <i key={c.id} style={{ background: c.color ?? '#f2d896' }} className={c.disabled ? 'off' : ''} />)}</em>}
                    <b className={`ui-cost bh-cost ${ap > 0 ? '' : 'gain'} ${state.ready ? '' : 'short'}`} aria-hidden="true">{ap > 0 ? ap : `+${sk.apGain}`}<small>AP</small></b>
                  </button>
                );
              })}
              {command === 'items' && supplies.map((it, i) => (
                <button key={it.id} type="button" className={`ui-cmd ${hot === i ? 'hot' : ''}`} disabled={!it.stock || !it.target} title={BATTLE_SUPPLIES[it.id].descriptionVi}
                  onMouseEnter={() => setHover(i)} onClick={() => it.target && onItem(it.id, it.target.unitUid)}>
                  <kbd>{i + 1}</kbd>
                  <CharmIcon id={it.id} />
                  <span>{BATTLE_SUPPLIES[it.id].nameVi}</span>
                  <b className="ui-cost">×{it.stock}</b>
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {playerTurn && pending && actor && (
        <ChoicePanel key={pending.skill.skillId} actor={actor} pending={pending} onBack={() => setPending(null)}
          onPick={(id) => { const sk = pending.skill; setPending(null); onSkill(sk, id); }} />
      )}

      {hovered && actor && (
        <aside className="ui-skill-card bh-skill-card" key={hovered.skillId}>
          <small>{ELEMENT_LABELS_VI[resolveSkillFor(actor, hovered).element]} · {SCOPE_VI[resolveSkillFor(actor, hovered).skill.targetScope] ?? ''} · {costOf(actor, hovered, choicesOf(s, actor, hovered))} AP</small>
          <b>{hovered.nameVi}</b>
          <p>{hovered.summaryVi}</p>
          {choicesOf(s, actor, hovered).length > 0 && <p className="bh-ways">Chọn một trong {choicesOf(s, actor, hovered).length} cách: {choicesOf(s, actor, hovered).map((c) => c.nameVi).join(', ')}.</p>}
        </aside>
      )}

      {playerTurn && !confirmRetreat && (
        <div className="bh-corner">
          <button type="button" className="bh-gear" aria-expanded={optionsOpen} aria-label="Cảm giác trận đấu" onClick={() => setOptionsOpen((v) => !v)}><span>Rung &amp; cảnh</span></button>
          <button type="button" className="ui-retreat bh-retreat" onClick={() => setConfirmRetreat(true)}><span>Rút lui</span></button>
          {optionsOpen && <FeelOptions onClose={() => setOptionsOpen(false)} />}
        </div>
      )}
      {confirmRetreat && (
        <div className="ui-confirm" role="dialog" aria-label="Rút lui">
          <div>
            <b>Rút lui khỏi trận?</b>
            <p>Đội sẽ quay lại bản đồ. Trận này không được tính thưởng.</p>
            <div>
              <button type="button" className="ui-plate" onClick={() => { setConfirmRetreat(false); props.onRetreat(); }}><span>Rút lui</span></button>
              <button type="button" className="ui-plate dim" onClick={() => setConfirmRetreat(false)}><span>Ở lại chiến đấu</span></button>
            </div>
          </div>
        </div>
      )}

      <RealtimeHud vis={props.vis} />
      {defending && !props.vis.realtime && (
        <div className="ui-defense" aria-label="Phản ứng">
          <button type="button" onPointerDown={(e) => onDefense('parry', e.timeStamp)}><FoeIcon id="block" /><kbd>{props.parryKey}</kbd><span>Đỡ đòn</span></button>
          <button type="button" onPointerDown={(e) => onDefense('dodge', e.timeStamp)}><FoeIcon id="dodge" /><kbd>{props.dodgeKey}</kbd><span>Né</span></button>
          {props.special && specialOn && <button type="button" className="counter" onPointerDown={(e) => onDefense('counter', e.timeStamp)}><FoeIcon id="counter" /><kbd>{props.counterKey}</kbd><span>Phản Tuyệt Kỹ</span></button>}
          <small className="ui-defense-help">Vòng dưới chân khép lại là lúc trúng đòn</small>
        </div>
      )}

      {/* đồng đội */}
      <div className="ui-allies bh-allies" aria-label="Đồng đội">
        {party.filter((h) => h.unitUid !== (actor?.side === 'party' ? actor.unitUid : '')).map((h) => {
          const pickable = playerTurn && (command === 'items' || ready.some((u) => u.unitUid === h.unitUid));
          const huds = heroHuds(h, s);
          return (
            <button key={h.unitUid} type="button" disabled={!pickable} title={[`${h.nameVi} · ${h.hp}/${h.maxHp}`, battleStatusTitle(h)].filter(Boolean).join('\n')}
              className={`ui-ally bh-ally ${h.alive ? '' : 'dead'} ${pickable ? 'pickable' : ''} ${command === 'items' && allyId === h.unitUid ? 'on' : ''} ${intentTargets.includes(h.unitUid) && h.alive ? 'hunted' : ''} ${h.alive && h.hp / h.maxHp < 0.3 ? 'low' : ''}`}
              onClick={() => (command === 'items' ? setAllyId(h.unitUid) : setAttackerUid(h.unitUid))}>
              <img src={portraitUrl(h.templateId)} alt="" />
              <span className="ui-mini-hp"><i style={{ width: `${(h.hp / h.maxHp) * 100}%` }} /></span>
              <span className="bh-mini-ap" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} className={i < h.ap ? 'on' : ''} />)}</span>
              <small>{h.ap}</small>
              {h.shieldHp > 0 && <em className="ui-shield-chip" title={`Khiên ${h.shieldHp}`}>{h.shieldHp}</em>}
              {h.alive && <MechStack list={huds} size="sm" />}
            </button>
          );
        })}
        {playerTurn && ready.length > 1 && command !== 'items' && <span className="ui-allies-hint bh-hint"><kbd>{props.switchKey}</kbd> Đổi người</span>}
        {playerTurn && command === 'items' && <span className="ui-allies-hint bh-hint">Bấm chân dung để chọn người dùng</span>}
      </div>

      {actor?.side === 'party' && <ActiveCard unit={actor} session={s} />}
    </div>
  );
}

const ELEMENT_INK_OF = (e: string | undefined) => ELEMENT_INK[e ?? ''] ?? '#f2d896';

/** Thanh Trùm / Gác Cổng: tên, pha, máu, thế, điểm yếu, trạng thái và cơ chế riêng. */
function FoeBar({ unit: e, session, on, aim, solo, onPick }: { unit: CombatantRuntime; session: BattleSessionState; on: boolean; aim: boolean; solo: boolean; onPick: () => void }) {
  const boss = e.isBoss ? EXPEDITION_BOSSES_BY_ID[e.templateId] : undefined;
  const phases = boss?.phases.length ?? 0;
  const huds = foeHuds(e, session);
  const hp = Math.max(0, e.hp / e.maxHp);
  const brk = Math.max(0, Math.min(1, e.breakGauge / Math.max(1, e.maxBreak)));
  return (
    <div className={`bh-foe ${boss ? 'boss' : 'gate'} ${on ? 'on' : ''} ${aim ? 'aim' : ''} ${e.untargetable ? 'gone' : ''} ${e.staggerTurns > 0 ? 'staggered' : ''}`}>
      <button type="button" className="bh-foe-main" onClick={onPick} aria-label={`${e.nameVi} · ${Math.max(0, Math.round(e.hp))}/${e.maxHp}`}>
        <span className="bh-foe-row">
          <b className="bh-foe-name">{e.nameVi}</b>
          <TraitBadges unit={e} session={session} />
          {phases > 1 && <span className="bh-foe-phases" title={`Pha ${e.phaseIndex}/${phases}`}>{Array.from({ length: phases }, (_, i) => <i key={i} className={i < e.phaseIndex ? 'lit' : ''} />)}</span>}
          {e.untargetable && <em className="bh-tag hide">Ẩn mình</em>}
          {e.staggerTurns > 0 && <em className="bh-tag stun">Choáng</em>}
          {e.breakShieldActive && <em className="bh-tag guard">Giữ thế</em>}
          {e.weakness && <span className="bh-weak" style={{ ['--c' as string]: ELEMENT_INK_OF(e.weakness) }}><i />Yếu {ELEMENT_LABELS_VI[e.weakness]}</span>}
        </span>
        <span className="bh-foe-hp">
          <i className="trail" style={{ width: `${hp * 100}%` }} />
          <i className="fill" style={{ width: `${hp * 100}%` }} />
          {boss?.phases.slice(1).map((p) => <u key={p.phaseIndex} style={{ left: `${p.hpThresholdRatio * 100}%` }} className={e.phaseIndex >= p.phaseIndex ? 'past' : ''} />)}
          {solo && <small>{Math.max(0, Math.round(e.hp)).toLocaleString('vi-VN')} / {e.maxHp.toLocaleString('vi-VN')}</small>}
        </span>
        <span className="bh-foe-break" title="Thanh Phá Thế: đầy là địch mất lượt"><i style={{ width: `${(e.staggerTurns > 0 ? 1 : brk) * 100}%` }} className={brk > 0.8 ? 'near' : ''} /></span>
      </button>
      <span className="bh-foe-extra">
        <MechStack list={huds} size={solo ? 'lg' : 'md'} tip="down" />
        <BattleStatusRow unit={e} />
      </span>
    </div>
  );
}

/** Bảng nhỏ của quái thường đang được nhắm. */
function FocusPlate({ unit, session, count, index }: { unit: CombatantRuntime; session: BattleSessionState; count: number; index: number }) {
  const huds = foeHuds(unit, session);
  return (
    <div className="bh-focus" key={unit.unitUid} aria-live="polite">
      <span className="bh-focus-row">
        {count > 1 && <kbd>←</kbd>}
        <b>{unit.nameVi}</b>
        <TraitBadges unit={unit} session={session} />
        <small>{Math.max(0, Math.round(unit.hp))} / {unit.maxHp}</small>
        {unit.weakness && <span className="bh-weak" style={{ ['--c' as string]: ELEMENT_INK_OF(unit.weakness) }}><i />Yếu {ELEMENT_LABELS_VI[unit.weakness]}</span>}
        {unit.staggerTurns > 0 && <em className="bh-tag stun">Choáng</em>}
        {count > 1 && <><em className="bh-count">{index + 1}/{count}</em><kbd>→</kbd></>}
      </span>
      <MechStack list={huds} size="md" tip="down" />
      <BattleStatusRow unit={unit} />
    </div>
  );
}

function ActiveCard({ unit, session }: { unit: CombatantRuntime; session: BattleSessionState }) {
  const huds = heroHuds(unit, session);
  return (
    <div className="bh-active" key={unit.unitUid}>
      <MechStack list={huds} size="md" tip="up" />
      <div className={`ui-active bh-card ${unit.hp / unit.maxHp < 0.3 ? 'low' : ''}`}>
        <img src={portraitUrl(unit.templateId)} alt="" />
        <div>
          <b>{unit.nameVi}</b>
          <span className="ui-active-hp"><i style={{ width: `${(unit.hp / unit.maxHp) * 100}%` }} /></span>
          <small>{unit.shieldHp > 0 && <em className="ui-shield-chip inline">{unit.shieldHp}</em>}{unit.hp} / {unit.maxHp}</small>
          <span className="ui-ap" aria-label={`${unit.ap} AP`}>
            {Array.from({ length: 9 }, (_, i) => <i key={i} className={i < unit.ap ? 'on' : ''} />)}
            <em>{unit.ap}</em>
          </span>
          <BattleStatusRow unit={unit} />
        </div>
      </div>
    </div>
  );
}

/** Công tắc cảm giác trận đấu. */
function FeelOptions({ onClose }: { onClose: () => void }) {
  const [, bump] = useState(0);
  const shakes = useMemo(() => [[0, 'Tắt'], [0.5, 'Nhẹ'], [1, 'Đủ']] as const, []);
  return (
    <div className="bh-options" role="dialog" aria-label="Cảm giác trận đấu">
      <span>Rung màn hình</span>
      <div>{shakes.map(([v, label]) => <button key={v} type="button" aria-pressed={battleOptions.shake === v} onClick={() => { setBattleOption('shake', v); bump((n) => n + 1); }}>{label}</button>)}</div>
      <span>Khung dừng khi trúng đòn</span>
      <div>{([true, false] as const).map((v) => <button key={String(v)} type="button" aria-pressed={battleOptions.hitStop === v} onClick={() => { setBattleOption('hitStop', v); bump((n) => n + 1); }}>{v ? 'Bật' : 'Tắt'}</button>)}</div>
      <span>Cảnh Trùm và Phá Thế</span>
      <div>{([true, false] as const).map((v) => <button key={String(v)} type="button" aria-pressed={battleOptions.scenes === v} onClick={() => { setBattleOption('scenes', v); bump((n) => n + 1); }}>{v ? 'Bật' : 'Tắt'}</button>)}</div>
      <span>Né đòn của địch</span>
      <div>{([false, true] as const).map((v) => <button key={String(v)} type="button" aria-pressed={battleOptions.classicDefense === v} title={v ? 'Đứng yên, canh Đỡ / Né / Phản theo nhịp như trước' : 'Tự chạy, lướt, nhảy để tránh vùng nguy hiểm'} onClick={() => { setBattleOption('classicDefense', v); bump((n) => n + 1); }}>{v ? 'Né kiểu cũ' : 'Chạy né'}</button>)}</div>
      <span>Chất lượng hình</span>
      <div>{([['auto', 'Tự chỉnh'], ['high', 'Cao'], ['low', 'Thấp']] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={battleOptions.quality === v} onClick={() => { setBattleOption('quality', v); bump((n) => n + 1); }}>{label}</button>)}</div>
      <button type="button" className="bh-options-close" onClick={onClose}>Xong</button>
    </div>
  );
}

/** Băng icon dưới bảng báo đòn: quái sắp đánh kiểu gì, và bấm gì để Đỡ / Né / Nhảy / Phản. */
function FoeMoveCue({ session, keys }: { session: BattleSessionState; keys: Record<FoeAnswer, string> }) {
  const intent = session.enemyIntent?.actorUid === session.activeActorUid ? session.enemyIntent : undefined;
  if (!intent) return null;
  const cue = foeCue(intent.move, { classic: battleOptions.classicDefense, charging: intent.charging });
  const said = cue.charging ? `${cue.labelVi}: đang tụ lực, Phá Thế để ngắt.`
    : `${cue.labelVi}${cue.special ? ', có Tuyệt Kỹ' : ''}. ${cue.answers.map((a) => `${FOE_ANSWER_LABEL_VI[a]} (${keys[a]})`).join(', ')}`;
  const special = Boolean(cue.special) || cue.icon.startsWith('special');
  const counterVi = COUNTER_BY_MOVE.get(intent.move.moveId);
  return (
    <div className={`bh-cue ${special ? 'special' : ''}`} key={`${intent.move.moveId}-${session.round}`} role="note" aria-label={counterVi ? `${said} ${counterVi}` : said}>
      <span className="bh-cue-kind">
        <FoeIcon id={cue.icon} />
        {cue.special && <FoeIcon id={cue.special} sub />}
        <b>{cue.charging ? 'Tụ lực' : cue.labelVi}</b>
      </span>
      {cue.answers.length > 0 && <i className="bh-cue-arrow" aria-hidden="true" />}
      {cue.answers.map((a) => (
        <span key={a} className={`bh-cue-answer ${a}`}>
          <FoeIcon id={a} />
          {keys[a] && <kbd>{keys[a]}</kbd>}
          <small>{FOE_ANSWER_LABEL_VI[a]}</small>
        </span>
      ))}
      {cue.charging && <small className="bh-cue-note">Phá Thế để ngắt</small>}
      {!cue.charging && counterVi && <small className="bh-cue-note bh-cue-counter">{counterVi}</small>}
    </div>
  );
}

/** Lời nhắc Tuyệt Kỹ: tên chiêu, phím W khổng lồ, vòng co dần chạm đúng nhịp phản đòn. */
function SpecialPrompt({ special, counterKey }: { special: { beatAt: number; nameVi: string; done: boolean; aoe?: boolean }; counterKey: string }) {
  const [lead] = useState(() => Math.max(240, special.beatAt - performance.now()));
  return (
    <div className={`ui-special ${special.done ? 'done' : ''}`} aria-live="assertive">
      <div className={`ui-special-banner ${special.aoe ? 'aoe' : ''}`}>
        <small>{special.aoe ? 'TUYỆT KỸ · ĐÁNH TOÀN ĐỘI' : 'TUYỆT KỸ'}</small><b>{special.nameVi}</b>
      </div>
      <div className="ui-special-key" style={{ ['--lead' as string]: `${lead}ms` }}>
        <i className="ring" aria-hidden="true" />
        <kbd>{counterKey}</kbd>
        <span>{special.done ? (special.aoe ? 'CẢ ĐỘI PHẢN DAMAGE!' : 'PHẢN DAMAGE!') : special.aoe ? `${counterKey} để phản: cả đội phản sát thương` : `Bấm ${counterKey} khi vòng sáng khép lại để phản`}</span>
      </div>
    </div>
  );
}
