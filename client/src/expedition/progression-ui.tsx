/**
 * Giao diện Cây Kỹ Năng (6 tầng, chọn nhánh A/B) và Bùa Hộ Mệnh (ô theo cấp + bộ sưu tập).
 */

import { OwnerTag } from './owner-tag';
import { useState } from 'react';
import type { Socket } from 'socket.io-client';
import charmAtlas from '../../../database-astral-expedition/ui/charm-icons.json';
import {
  CHARM_RARITY_COLORS,
  CHARM_RARITY_LABELS_VI,
  EXPEDITION_CHARMS,
  EXPEDITION_CHARMS_BY_ID,
  EXPEDITION_HEROES_BY_ID,
  EXP_BALANCE,
  charmForgeCost,
  STAT_LABELS_VI,
  charmEffectValueAt,
  charmSlotsAtLevel,
  charmStatsAt,
  formatStatValue,
  type CharmDef,
  type ExpeditionProfile,
  type StatKey,
} from '../../../shared/src';
import { expeditionApi } from './rpc';
import { expeditionAssetUrl } from './store';

const charmIconSlots: Readonly<Record<string, number[]>> = charmAtlas.positions;
const charmIconImage = `url("${expeditionAssetUrl('ui/charm-icons.png')}")`;

export function CharmIcon({ id }: { id: string }) {
  const slot = charmIconSlots[id];
  if (!slot) return null;
  const [column, row] = slot;
  return <span className="exp-charm-icon" aria-hidden="true" data-charm-id={id}
    style={{
      backgroundImage: charmIconImage,
      backgroundSize: `${charmAtlas.columns * 100}% ${charmAtlas.rows * 100}%`,
      backgroundPosition: `${column * 100 / (charmAtlas.columns - 1)}% ${row * 100 / (charmAtlas.rows - 1)}%`,
    }} />;
}

type RunFn = <T>(fn: () => Promise<T>, onOk?: (r: T) => void) => Promise<void>;

interface Common {
  profile: ExpeditionProfile;
  heroId: string;
  socket: Socket | null;
  run: RunFn;
  setProfile: (p: ExpeditionProfile) => void;
  busy: boolean;
}

export function charmSummary(def: CharmDef, rank: number): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(charmStatsAt(def, rank))) {
    parts.push(`${STAT_LABELS_VI[k as StatKey].split(' (')[0]} +${formatStatValue(k as StatKey, v ?? 0)}`);
  }
  if (def.effect && def.effect.scales) {
    const v = charmEffectValueAt(def, rank);
    parts.push(`hiệu ứng ${v < 1 ? `${Math.round(v * 100)}%` : v}`);
  }
  return parts.join(' · ');
}

export function CharmSlots({ profile, heroId, socket, run, setProfile, busy }: Common) {
  const inst = profile.heroes[heroId];
  const slots = charmSlotsAtLevel(inst.level);
  const owners = new Map<string, string>();
  for (const h of Object.values(profile.heroes)) for (const c of h.charmIds ?? []) owners.set(c, h.heroId);
  const ownedIds = Object.keys(profile.charms ?? {});
  const levels = EXP_BALANCE.charms.slotUnlockLevels;
  return (
    <section className="exp-card">
      <h3>
        Bùa Hộ Mệnh · {slots}/{levels.length} ô <small>(ô mở ở Lv.{levels.join(' / ')} · nhặt bùa khi hạ quái nhỏ, Gác Cổng, Đại Trùm)</small>
      </h3>
      <div className="exp-charm-slots">
        {levels.map((lv, i) => {
          const cid = inst.charmIds?.[i];
          const def = cid ? EXPEDITION_CHARMS_BY_ID[cid] : undefined;
          const open = i < slots;
          return (
            <div key={i} className={`exp-charm-slot ${open ? '' : 'locked'}`} style={def ? { borderColor: CHARM_RARITY_COLORS[def.rarity] } : undefined}>
              {!open ? (
                <em>🔒 Lv.{lv}</em>
              ) : (
                <>
                  {def ? (
                    <>
                      <b style={{ color: CHARM_RARITY_COLORS[def.rarity] }}>
                        <CharmIcon id={def.charmId} />{def.nameVi} <small>R{profile.charms?.[def.charmId]?.rank ?? 1}</small>
                      </b>
                      <small>{def.descVi}</small>
                    </>
                  ) : (
                    <em>Ô trống</em>
                  )}
                  <select
                    value=""
                    disabled={busy}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (!v) return;
                      void run(() => expeditionApi.equipCharm(socket, heroId, Math.min(i, inst.charmIds?.length ?? 0), v === '__none' ? null : v), setProfile);
                    }}
                  >
                    <option value="">— Chọn bùa —</option>
                    {def && <option value="__none">Tháo ra</option>}
                    {ownedIds
                      .filter((id) => id !== cid)
                      .map((id) => EXPEDITION_CHARMS_BY_ID[id])
                      .filter(Boolean)
                      .sort((a, b) => b.tier - a.tier)
                      .map((c) => (
                        <option key={c.charmId} value={c.charmId}>
                          [{CHARM_RARITY_LABELS_VI[c.rarity]}] {c.nameVi} R{profile.charms?.[c.charmId]?.rank}
                          {owners.get(c.charmId) && owners.get(c.charmId) !== heroId ? ` (đang ở ${EXPEDITION_HEROES_BY_ID[owners.get(c.charmId)!]?.nameVi})` : ''}
                        </option>
                      ))}
                  </select>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CharmsView({ profile, busy, onForge }: { profile: ExpeditionProfile; busy?: boolean; onForge?: (charmId: string) => void }) {
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const owners = new Map<string, string>();
  for (const h of Object.values(profile.heroes)) for (const c of h.charmIds ?? []) owners.set(c, h.heroId);
  const C = EXP_BALANCE.charms;
  const owned = (id: string) => profile.charms?.[id];
  const collected = EXPEDITION_CHARMS.filter((charm) => owned(charm.charmId));
  const entries = onlyOwned ? collected : [...collected, ...EXPEDITION_CHARMS.filter((charm) => !owned(charm.charmId))];
  const selected = entries.find((charm) => charm.charmId === selectedId) ?? entries[0];
  const rank = selected ? owned(selected.charmId)?.rank : undefined;
  const wearer = selected ? owners.get(selected.charmId) : undefined;
  const forgeCost = selected && rank ? charmForgeCost(profile, selected.charmId) : null;
  return (
    <div className="exp-charms">
      <div className="exp-charm-directory">
        <div className="exp-charm-toolbar">
          <div className="ui-summon-tabs" role="group" aria-label="Lọc bùa">
            <button type="button" className={!onlyOwned ? 'on' : ''} aria-pressed={!onlyOwned} onClick={() => setOnlyOwned(false)}>Tất cả</button>
            <button type="button" className={onlyOwned ? 'on' : ''} aria-pressed={onlyOwned} onClick={() => setOnlyOwned(true)}>Đã có</button>
          </div>
          <small>{collected.length}/{EXPEDITION_CHARMS.length} đã có</small>
        </div>
        <div className="exp-charm-grid" aria-label="Danh sách bùa">
          {entries.map((charm) => {
            const item = owned(charm.charmId);
            return <button type="button" key={charm.charmId} className={`exp-charm-card ${item ? '' : 'unknown'}`}
              title={charm.nameVi} aria-pressed={selected?.charmId === charm.charmId}
              onClick={() => setSelectedId(charm.charmId)}>
              <CharmIcon id={charm.charmId} />
              <OwnerTag heroId={owners.get(charm.charmId)} />
              <span className="exp-charm-name">{charm.nameVi}</span>
              {item ? <small style={{ color: CHARM_RARITY_COLORS[charm.rarity] }}>R{item.rank}</small>
                : <small aria-label="Chưa sở hữu">◇</small>}
            </button>;
          })}
        </div>
        {!entries.length && <p className="ui-empty">Bạn chưa nhặt được bùa nào.</p>}
      </div>
      {selected && <aside className="exp-charm-inspector" aria-label="Chi tiết bùa">
        <CharmIcon id={selected.charmId} />
        <h2 style={{ color: CHARM_RARITY_COLORS[selected.rarity] }}>{selected.nameVi}</h2>
        <small>{CHARM_RARITY_LABELS_VI[selected.rarity]} · {rank ? `R${rank}` : 'Chưa sở hữu'}</small>
        <p>{selected.descVi}</p>
        {(rank !== undefined && (rank > 1 || selected.stats)) && <em>{charmSummary(selected, rank)}</em>}
        {wearer ? <OwnerTag heroId={wearer} /> : rank ? null : <small className="exp-charm-mystery">Ẩn đâu đó trên hành trình… hãy tiếp tục chiến đấu để tìm ra.</small>}
        {onForge && forgeCost !== null && <button type="button" disabled={busy || profile.expCrystal < forgeCost} onClick={() => onForge(selected.charmId)}>Rèn lên R{(rank ?? 0) + 1} · {forgeCost} Tinh Thể EXP</button>}
      </aside>}
    </div>
  );
}
