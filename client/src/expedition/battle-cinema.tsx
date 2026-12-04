/**
 * Lớp chữ điện ảnh của trận đấu: giới thiệu Trùm, chuyển pha, Phá Thế, đòn kết, gục ngã, bảng báo đòn, viền đỏ khi trúng đòn.
 * Máy quay do battle3d.ts lo; ở đây chỉ có chữ, dải đen và lớp phủ. Mọi cảnh dài đều bỏ qua được.
 */

import { useEffect, useRef, useState } from 'react';
import { EXPEDITION_BOSSES_BY_ID, EXPEDITION_REALMS_BY_ID, mechanicOf, type BattleSessionState } from './shared';
import { calmMotion, cinemaActive, skipCinema } from './battle-director';
import type { BattleCinema, BattleVisualState } from './battleRenderer';
import { drawCinemaArt, hasCinemaArt } from './foe-choreo-cinema-art';

export interface VisPulse {
  cinema?: BattleCinema;
  telegraph?: { moveNameVi: string; detailVi: string };
  phaseTitle?: string;
  hurtAt: number;
  /** số đổi mỗi khi có gì cần vẽ lại */
  sig: string;
}

const EMPTY: VisPulse = { hurtAt: 0, sig: '' };

/** Đọc `vis` đều đặn (ExpeditionBoard đổi `vis` mà không phải lúc nào cũng vẽ lại React). */
export function useVisPulse(vis: BattleVisualState, session: BattleSessionState): VisPulse {
  const [pulse, setPulse] = useState<VisPulse>(EMPTY);
  useEffect(() => {
    let last = '';
    const read = () => {
      const now = performance.now();
      const cinema = cinemaActive(vis, now);
      const sig = [cinema ? `${cinema.kind}:${cinema.startedMs}` : '', vis.telegraphBanner?.moveNameVi ?? '', vis.phaseBanner?.titleVi ?? '', vis.hurtPulseAt ?? 0,
        session.activeActorUid, session.round].join('|');
      if (sig === last) return;
      last = sig;
      setPulse({ cinema, telegraph: vis.telegraphBanner ?? undefined, phaseTitle: vis.phaseBanner?.titleVi, hurtAt: vis.hurtPulseAt ?? 0, sig });
    };
    read();
    const t = window.setInterval(read, 70);
    return () => window.clearInterval(t);
  }, [vis, session]);
  return pulse;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

/** "Pha 2: Rừng nổi giận" → "Rừng nổi giận" */
function phaseName(title: string): string {
  return title.replace(/^\s*(pha|giai đoạn)\s*\d+\s*[:·-]\s*/i, '');
}

const ART_W = 320;
const ART_H = 180;

/** Hoạ tiết riêng của Trùm phủ quanh khung hình. Chế độ ít chuyển động chỉ vẽ một khung tĩnh. */
function BossArt({ templateId, cinema, kind }: { templateId: string; cinema: BattleCinema; kind: 'intro' | 'phase' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { startedMs, durationMs, phase = 1 } = cinema;
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const draw = (t: number) => drawCinemaArt(g, ART_W, ART_H, templateId, { t, phase, kind });
    if (calmMotion()) { draw(0.6); return; }
    let id = 0, last = -1;
    const frame = (now: number) => {
      const step = Math.floor((now - startedMs) / 40); // 25 hình/giây, hợp nét điểm ảnh
      if (step !== last) { last = step; draw(Math.max(0, Math.min(1, (now - startedMs) / durationMs))); }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [templateId, startedMs, durationMs, phase, kind]);
  return <canvas ref={ref} width={ART_W} height={ART_H} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', imageRendering: 'pixelated' }} />;
}

export function CinemaLayer({ cinema, vis, session }: { cinema?: BattleCinema; vis: BattleVisualState; session: BattleSessionState }) {
  const skippable = cinema && cinema.kind !== 'defeat';
  const ref = useRef(cinema);
  ref.current = cinema;
  useEffect(() => {
    if (!skippable) return;
    const key = (e: KeyboardEvent) => {
      const c = ref.current;
      if (!c || e.repeat) return;
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape' && e.key.toLowerCase() !== 'e') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      skipCinema(vis);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [skippable, vis]);
  if (!cinema) return null;
  const unit = session.combatants.find((c) => c.unitUid === cinema.uid);
  if (!unit) return null;
  const boss = unit.isBoss ? EXPEDITION_BOSSES_BY_ID[unit.templateId] : undefined;
  const style = { ['--t' as string]: `${cinema.durationMs}ms`, ['--aura' as string]: boss?.phases[Math.min(boss.phases.length, cinema.phase ?? 1) - 1]?.auraHex ?? '#f2d896' };
  const art = hasCinemaArt(unit.templateId);
  const skip = <button type="button" className="bh-skip" onClick={() => skipCinema(vis)}><kbd>E</kbd> Bỏ qua</button>;
  if (cinema.kind === 'intro') {
    if (cinema.durationMs < 1200) return null;
    const mech = mechanicOf(unit);
    return (
      <div className="bh-cine intro" key={cinema.startedMs} style={style} aria-live="polite">
        {art && <BossArt templateId={unit.templateId} cinema={cinema} kind="intro" />}
        <i className="bh-letter top" /><i className="bh-letter bottom" />
        <div className="bh-intro-card">
          <small>{EXPEDITION_REALMS_BY_ID[session.mapId]?.nameVi}</small>
          <h2>{[...unit.nameVi].map((ch, i) => <span key={i} style={{ ['--i' as string]: i }}>{ch === ' ' ? ' ' : ch}</span>)}</h2>
          <b>{boss?.titleVi}</b>
          {mech && <p>{mech.descVi}</p>}
        </div>
        {skip}
      </div>
    );
  }
  if (cinema.kind === 'phase') {
    return (
      <div className="bh-cine phase" key={cinema.startedMs} style={style} aria-live="assertive">
        <i className="bh-letter top" /><i className="bh-letter bottom" />
        <i className="bh-wash" />
        {art && <BossArt templateId={unit.templateId} cinema={cinema} kind="phase" />}
        <div className="bh-phase-card">
          <small>{unit.nameVi}</small>
          <strong>{ROMAN[cinema.phase ?? 2] ?? ''}</strong>
          <h2>{phaseName(cinema.titleVi ?? '')}</h2>
        </div>
        {skip}
      </div>
    );
  }
  if (cinema.kind === 'break') {
    return (
      <div className="bh-cine break" key={cinema.startedMs} style={style} aria-live="polite">
        <i className="bh-crack a" /><i className="bh-crack b" /><i className="bh-crack c" />
        <div className="bh-break-card"><h2>Phá Thế</h2><small>{unit.nameVi} mất lượt, chịu thêm sát thương</small></div>
      </div>
    );
  }
  if (cinema.kind === 'finish') {
    return (
      <div className="bh-cine finish" key={cinema.startedMs} style={style} aria-live="polite">
        <i className="bh-letter top" /><i className="bh-letter bottom" />
        <div className="bh-finish-card"><h2>{boss ? 'Trùm đã ngã' : 'Kết trận'}</h2>{boss && <small>{unit.nameVi}</small>}</div>
      </div>
    );
  }
  return (
    <div className="bh-cine defeat" key={cinema.startedMs} style={style} aria-live="assertive">
      <i className="bh-fall" />
      <div className="bh-finish-card"><h2>Đội hình gục ngã</h2></div>
    </div>
  );
}

/** Bảng báo đòn của địch: tên đòn to, cách đánh bằng một câu, số nhịp. */
export function TelegraphBanner({ pulse, session, vis }: { pulse: VisPulse; session: BattleSessionState; vis: BattleVisualState }) {
  if (!pulse.telegraph || pulse.cinema) return null;
  const actor = session.combatants.find((c) => c.unitUid === session.activeActorUid);
  const move = session.enemyIntent?.actorUid === session.activeActorUid ? session.enemyIntent.move : undefined;
  const beats = vis.motion?.actorUid === session.activeActorUid ? vis.motion.beats : [];
  const special = move?.specialFrom;
  return (
    <div className={`bh-telegraph ${special !== undefined ? 'special' : ''}`} key={pulse.telegraph.moveNameVi + session.round} role="status">
      <small>{actor?.nameVi}{move?.targetScope === 'all' ? ' · cả đội' : ''}</small>
      <b>{pulse.telegraph.moveNameVi}</b>
      {pulse.telegraph.detailVi && <p>{pulse.telegraph.detailVi}</p>}
      {beats.length > 0 && (
        <span className="bh-beats" aria-label={`${beats.length} nhịp`}>
          {beats.map((b, i) => <i key={i} className={special !== undefined && i >= special ? 'sp' : ''} />)}
        </span>
      )}
    </div>
  );
}

/** Viền đỏ chớp một lần khi đội trúng đòn. */
export function HurtEdge({ at }: { at: number }) {
  if (!at) return null;
  return <i className="bh-hurt" key={at} aria-hidden="true" />;
}
