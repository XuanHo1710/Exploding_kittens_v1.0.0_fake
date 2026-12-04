/**
 * Bản đồ lớn: xem từng vùng và khu con đã tới, và đi nhanh giữa các trạm đã nghỉ.
 * Chỗ chưa tới thì tối. Máy chủ kiểm lại trước khi đưa người chơi đi.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EXPEDITION_REALMS, areaIdOf, areaPortals, areaPuzzles, areaSpecOf, areasOfRealm, blockedVi, isAnchorOpen, isPuzzleSolved,
  type ExpeditionProfile, type RealmMapSpec,
} from '../../../shared/src';
import { HAZARD_RGB, championHere, hazardsOf } from './overworld-areas';
import { simOf, tidyProfile, type OverworldRuntimeState } from './overworld-core';
import { MINI_SCALE, drawMarker, eliteMarkers, groundMap, hazardMarkers, rareMarkers, seenTiles, type MapMarker } from './overworld-explore';
import { loadExpeditionImage, loadRealmTmj, terrainIsChunked, type TiledTmjMap } from './store';
import { playExpeditionSfx } from './sound';
import './puzzle.css';

export interface WorldMapProps {
  profile: ExpeditionProfile;
  rt: OverworldRuntimeState;
  busy: boolean;
  /** đi nhanh tới trạm */
  onTravel: (anchorId: string) => void;
  onClose: () => void;
}

const LEGEND: readonly [string, string][] = [
  ['#fff2b8', 'Bạn đang ở đây'], ['#ff9b45', 'Trạm nghỉ'], ['#8fd6ff', 'Cổng'], ['#c9a6ff', 'Câu đố'], ['#ff8a3d', 'Quán Quân'], ['#ff6a4a', 'Quái tinh anh đi tuần'],
  ['#ffd27a', 'Bẫy (màu theo loại)'], ['#f0c14e', 'Rương'], ['#ff3d7f', 'Đại Trùm'],
];

/** Các điểm được hiện: chỉ những chỗ đã thấy. Có bản đồ ô thì thêm bẫy và quái tinh anh. */
export function worldMarkers(area: RealmMapSpec, profile: ExpeditionProfile, seen: Uint8Array, width: number, tmj?: TiledTmjMap, rt?: OverworldRuntimeState): MapMarker[] {
  const see = (p: { x: number; y: number }) => seen[Math.round(p.y) * width + Math.round(p.x)] === 1;
  const out: MapMarker[] = [];
  for (const c of area.chests) if (!c.hidden && !profile.openedChests.includes(c.chestId) && see(c)) out.push({ x: c.x, y: c.y, kind: 'chest' });
  for (const p of areaPuzzles(areaIdOf(area))) if (see(p)) out.push({ x: p.x, y: p.y, kind: 'puzzle', done: isPuzzleSolved(profile, p.puzzleId) });
  for (const p of areaPortals(areaIdOf(area))) if (see(p)) out.push({ x: p.x, y: p.y, kind: 'portal', done: Boolean(blockedVi(profile, p)) });
  for (const a of area.restAnchors) if (see(a) || isAnchorOpen(profile, a.anchorId)) out.push({ x: a.x, y: a.y, kind: 'anchor' });
  const champion = championHere(area, profile);
  if (champion && see(champion)) out.push({ x: champion.x, y: champion.y, kind: 'champion' });
  if (tmj && tmj.width === width) {
    out.push(...hazardMarkers(tmj, see));
    const packs = rt && areaIdOf(areaSpecOf(profile)) === areaIdOf(area) ? simOf(rt).packs : undefined;
    out.push(...eliteMarkers(tmj, area, profile, see, (id) => packs?.get(id)));
    out.push(...rareMarkers(area, profile, see, (id) => packs?.get(id)));
  }
  if (!area.zoneId) out.push({ x: area.bossAltar.x, y: area.bossAltar.y, kind: 'boss', done: profile.clearedBosses.includes(area.bossAltar.bossId) });
  return out;
}

export function WorldMap({ profile: raw, rt, busy, onTravel, onClose }: WorldMapProps) {
  const profile = tidyProfile(raw);
  const hereId = areaIdOf(areaSpecOf(profile));
  const areas = useMemo(() => EXPEDITION_REALMS.filter((r) => profile.unlockedMaps.includes(r.mapId))
    .flatMap((r) => areasOfRealm(r.mapId).filter((a) => !a.zoneId || a.zoneId === hereId || profile.visitedZones?.includes(a.zoneId))), [profile, hereId]);
  const [pick, setPick] = useState(hereId);
  const area = areas.find((a) => areaIdOf(a) === pick) ?? areas[0];
  const areaId = area ? areaIdOf(area) : '';
  const [tmj, setTmj] = useState<{ id: string; map: TiledTmjMap } | null>(null);
  const [failed, setFailed] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!areaId) return;
    let live = true;
    setFailed('');
    loadRealmTmj(areaId).then((map) => {
      if (!live) return;
      setTmj({ id: areaId, map });
      // bản đồ lớn cắt mảnh không có terrain.png: dùng ảnh thu nhỏ của cả vùng (nếu có)
      const art = area?.zoneId || terrainIsChunked(map.width, map.height) ? 'map-small.png' : 'terrain.png';
      loadExpeditionImage(`maps/${areaId}/${art}`).catch(() => undefined);
    }, () => { if (live) setFailed(areaId); });
    return () => { live = false; };
  }, [area, areaId]);

  useEffect(() => {
    let raf = 0, drawn = -1e9;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const ctx = canvas.current?.getContext('2d');
      if (!ctx || !area || tmj?.id !== areaId || now - drawn < 250) return;
      drawn = now;
      const map = tmj.map;
      const w = map.width * MINI_SCALE, h = map.height * MINI_SCALE;
      if (ctx.canvas.width !== w || ctx.canvas.height !== h) { ctx.canvas.width = w; ctx.canvas.height = h; }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(groundMap(area, map), 0, 0);
      const seen = seenTiles(map, area, profile);
      ctx.fillStyle = 'rgba(10,8,16,.86)';
      for (let y = 0; y < map.height; y++) {
        // gộp các ô tối liền nhau trên một hàng
        for (let x = 0; x < map.width; x++) {
          if (seen[y * map.width + x]) continue;
          let end = x + 1;
          while (end < map.width && !seen[y * map.width + end]) end++;
          ctx.fillRect(x * MINI_SCALE, y * MINI_SCALE, (end - x) * MINI_SCALE, MINI_SCALE);
          x = end;
        }
      }
      // vùng bẫy đã thấy: viền chấm theo màu loại bẫy
      for (const hz of hazardsOf(map)) {
        if (hz.kind === 'slow' || hz.kind === 'push' || !seen[Math.floor(hz.y + hz.h / 2) * map.width + Math.floor(hz.x + hz.w / 2)]) continue;
        ctx.fillStyle = `rgba(${HAZARD_RGB[hz.kind].join(',')},.55)`;
        const x0 = Math.round(hz.x * MINI_SCALE), y0 = Math.round(hz.y * MINI_SCALE), w = Math.round(hz.w * MINI_SCALE), h = Math.round(hz.h * MINI_SCALE);
        for (let i = 0; i < w; i += 3) { ctx.fillRect(x0 + i, y0, 1, 1); ctx.fillRect(x0 + i, y0 + h - 1, 1, 1); }
        for (let j = 0; j < h; j += 3) { ctx.fillRect(x0, y0 + j, 1, 1); ctx.fillRect(x0 + w - 1, y0 + j, 1, 1); }
      }
      for (const m of worldMarkers(area, profile, seen, map.width, map, rt)) drawMarker(ctx, m, Math.round((m.x + 0.5) * MINI_SCALE), Math.round((m.y + 0.5) * MINI_SCALE), false, now);
      if (areaId === hereId) {
        const x = Math.round((rt.px + 0.5) * MINI_SCALE), y = Math.round((rt.py + 0.5) * MINI_SCALE);
        ctx.fillStyle = '#0b0910'; ctx.fillRect(x - 6, y - 6, 12, 12);
        ctx.fillStyle = Math.sin(now / 500) > 0 ? '#fff2b8' : '#ffd257'; ctx.fillRect(x - 4, y - 4, 8, 8);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [area, areaId, hereId, profile, rt, tmj]);

  const step = useCallback((by: number) => {
    const i = areas.findIndex((a) => areaIdOf(a) === areaId);
    const next = areas[(i + by + areas.length) % areas.length];
    if (next) { setPick(areaIdOf(next)); playExpeditionSfx('cursor'); }
  }, [areaId, areas]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab' || /^F\d+$/.test(e.code)) return;
      e.stopImmediatePropagation();
      if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); if (!e.repeat) onClose(); return; }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); step(1); } else if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); step(-1); }
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [onClose, step]);

  return (
    <div className="wm" role="dialog" aria-modal="true" aria-label="Bản đồ lớn">
      <nav className="wm-list" aria-label="Các vùng">
        {areas.map((a) => {
          const id = areaIdOf(a);
          return (
            <button type="button" key={id} className={`wm-area ${a.zoneId ? 'sub' : ''} ${id === areaId ? 'on' : ''}`} aria-pressed={id === areaId} aria-current={id === hereId ? 'location' : undefined}
              onClick={() => { setPick(id); playExpeditionSfx('cursor'); }}>
              {id === hereId && <i className="here" aria-hidden="true" />}<span>{a.nameVi}</span>
            </button>
          );
        })}
      </nav>
      <div className="wm-view">
        {tmj?.id === areaId ? <canvas ref={canvas} aria-label={`Bản đồ ${area?.nameVi ?? ''}`} /> : <p>{failed === areaId ? 'Không tải được bản đồ này.' : 'Đang mở bản đồ…'}</p>}
      </div>
      <aside className="wm-side">
        <h2>{area?.nameVi}</h2>
        <h3>Trạm nghỉ</h3>
        {area?.restAnchors.map((a) => {
          const open = isAnchorOpen(profile, a.anchorId);
          const here = areaId === hereId && Math.hypot(rt.px - a.x, rt.py - a.y) < 3;
          return (
            <div className="wm-anchor" key={a.anchorId}>
              <span>{open ? a.nameVi : 'Trạm chưa tìm thấy'}</span>
              <button type="button" className="pz-btn" disabled={!open || here || busy} onClick={() => onTravel(a.anchorId)}>Đi tới</button>
              {(here || !open) && <small>{here ? 'Bạn đang ở đây.' : 'Nghỉ ở trạm một lần để đi nhanh tới được.'}</small>}
            </div>
          );
        })}
        <h3>Ký hiệu</h3>
        <dl className="wm-legend">{LEGEND.map(([c, t]) => [<i key={`${t}i`} style={{ background: c }} />, <span key={t}>{t}</span>])}</dl>
        <h3>Phím</h3>
        <p><kbd>↑↓</kbd> đổi vùng · <kbd>Esc</kbd> đóng</p>
      </aside>
    </div>
  );
}
