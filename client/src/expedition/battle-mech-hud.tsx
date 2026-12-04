/**
 * Vẽ `MechHud` mà engine trả về: nguồn lực của Anh Hùng, cơ chế của Trùm và quái.
 * Ba cỡ: `lg` (dưới tên Trùm), `md` (thẻ người đang ra đòn), `sm` (ô đồng đội). Trỏ chuột hoặc focus để xem chú thích.
 */

import type { CSSProperties } from 'react';
import {
  EXPEDITION_WILD_PACKS_BY_ID, MONSTER_TRAITS, TRAIT_MECH_KEYS, eliteTraitOf, heroKitOf, isMonsterTraitId, mechanicOf, monsterKeyOf, monsterTraitsOf,
  type BattleSessionState, type CombatantRuntime, type MechHud, type MonsterTraitId,
} from './shared';
import { TRAIT_COLORS, TraitGlyph, useTraitAtlas } from './bestiary-ui';

export function heroHuds(u: CombatantRuntime, session: BattleSessionState): MechHud[] {
  try {
    return heroKitOf(u.templateId)?.hud?.(u, session) ?? [];
  } catch {
    return []; // cơ chế lỗi thì bỏ qua, HUD vẫn chạy
  }
}

export function foeHuds(u: CombatantRuntime, session: BattleSessionState): MechHud[] {
  try {
    return mechanicOf(u)?.hud?.(session, u) ?? [];
  } catch {
    return [];
  }
}

const round = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10);

function aria(h: MechHud): string {
  const parts = [h.nameVi];
  if (h.value !== undefined) parts.push(h.max ? `${round(h.value)}/${round(h.max)}` : String(round(h.value)));
  if (h.label) parts.push(h.label);
  if (h.items?.length) parts.push(h.items.join(', '));
  if (h.danger) parts.push('nguy hiểm');
  else if (h.ready) parts.push('sẵn sàng');
  return parts.join(' · ');
}

function Pips({ h }: { h: MechHud }) {
  const max = Math.max(1, Math.round(h.max ?? h.value ?? 1));
  const value = Math.max(0, Math.round(h.value ?? 0));
  if (max > 14) return <Bar h={h} />;
  return (
    <span className="bh-pips">
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? 'on' : ''} />)}
    </span>
  );
}

function Bar({ h }: { h: MechHud }) {
  const max = Math.max(1, h.max ?? 100);
  const k = Math.max(0, Math.min(1, (h.value ?? 0) / max));
  return (
    <span className="bh-bar">
      <i style={{ width: `${k * 100}%` }} />
      <em>{round(h.value ?? 0)}{h.max ? ` / ${round(max)}` : ''}</em>
    </span>
  );
}

function Sequence({ h }: { h: MechHud }) {
  const items = h.items ?? [];
  const max = Math.max(items.length, Math.min(8, Math.round(h.max ?? items.length)));
  // `value` nhỏ hơn số món: nghĩa là đã xong bấy nhiêu bước
  const done = h.value ?? items.length;
  return (
    <span className="bh-seq">
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={items[i] === undefined ? 'empty' : i < done ? 'on' : i === done ? 'next' : ''}>{items[i] ?? ''}</i>
      ))}
    </span>
  );
}

export function MechChip({ h, size, tip = 'down' }: { h: MechHud; size: 'lg' | 'md' | 'sm'; tip?: 'down' | 'up' }) {
  const cls = `bh-mech ${size} k-${h.kind} ${h.danger ? 'danger' : h.ready ? 'ready' : ''} tip-${tip}`;
  const value = h.value !== undefined && h.kind !== 'bar' && h.kind !== 'sequence' ? `${round(h.value)}${h.max ? `/${round(h.max)}` : ''}` : '';
  return (
    <span className={cls} style={{ ['--c' as string]: h.color }} role="group" aria-label={aria(h)} tabIndex={h.hintVi && size !== 'sm' ? 0 : undefined}
      title={size === 'sm' ? `${aria(h)}${h.hintVi ? `\n${h.hintVi}` : ''}` : undefined}>
      {size !== 'sm' && <b>{h.nameVi}</b>}
      {h.kind === 'pips' && <Pips h={h} />}
      {h.kind === 'bar' && <Bar h={h} />}
      {h.kind === 'stance' && <span className="bh-stance">{h.label ?? h.nameVi}</span>}
      {h.kind === 'sequence' && <Sequence h={h} />}
      {h.kind === 'note' && size !== 'sm' && <span className="bh-note">{h.label ?? (value || '')}</span>}
      {h.kind === 'note' && size === 'sm' && <span className="bh-note">{h.label ?? (value || h.nameVi)}</span>}
      {size !== 'sm' && h.kind !== 'note' && value && <em className="bh-val">{value}</em>}
      {size !== 'sm' && h.label && h.kind !== 'stance' && h.kind !== 'note' && <em className="bh-label">{h.label}</em>}
      {h.hintVi && size !== 'sm' && <span className="bh-tip" role="tooltip"><b>{h.nameVi}</b>{h.hintVi}</span>}
    </span>
  );
}

export function MechStack({ list, size, tip }: { list: readonly MechHud[]; size: 'lg' | 'md' | 'sm'; tip?: 'down' | 'up' }) {
  if (!list.length) return null;
  const shown = size === 'sm' ? list.slice(0, 2) : list;
  return (
    <span className={`bh-mechs ${size}`}>
      {shown.map((h, i) => <MechChip key={`${h.nameVi}-${i}`} h={h} size={size} tip={tip} />)}
    </span>
  );
}

// ---------------------------------------------------------------- huy hiệu tính chất của quái (đợt 014)

/** Trạng thái huy hiệu. idle: bình thường · hot: đang nguy hiểm (cuồng nộ, sắp nổ) · off: đã bị hoá giải (giáp vỡ, tắt hồi máu). Cờ trong `u.mech` theo `TRAIT_MECH_KEYS`. */
export type TraitBadgeState = 'idle' | 'hot' | 'off';
export interface TraitBadge {
  traitId: MonsterTraitId;
  nameVi: string;
  descVi: string;
  counterVi: string;
  state: TraitBadgeState;
  /** chữ ngắn khi đổi trạng thái: "Giáp vỡ", "Sắp nổ"… */
  stateVi?: string;
  /** tính chất thêm của con đầu đàn tinh anh */
  elite?: boolean;
}

const idsOf = (v: unknown): MonsterTraitId[] => (Array.isArray(v) ? v.filter(isMonsterTraitId) : []);

/** Có cờ trong `u.mech` (số > 0, true, chuỗi khác rỗng). */
function mechOn(u: Pick<CombatantRuntime, 'mech'>, ...keys: string[]): boolean {
  return keys.some((k) => {
    const v = u.mech?.[k];
    return typeof v === 'number' ? v > 0 : typeof v === 'string' ? v.length > 0 : v === true;
  });
}

/** Con đầu đàn của đàn tinh anh: đơn vị số 0 của trận đánh đàn quái có cờ `elite`. */
function eliteTraitFor(u: Pick<CombatantRuntime, 'unitUid' | 'templateId'>, session?: Pick<BattleSessionState, 'encounterKind' | 'targetId'>): MonsterTraitId | undefined {
  if (!session || session.encounterKind !== 'wild' || !u.unitUid.startsWith('wild_0_')) return undefined;
  const pack = EXPEDITION_WILD_PACKS_BY_ID[session.targetId];
  if (!pack?.elite || pack.championUnitIds) return undefined;
  try {
    return pack.eliteTrait ?? eliteTraitOf(pack.wildId, pack.monsterIds[0] ?? monsterKeyOf(u.templateId));
  } catch {
    return undefined;
  }
}

/**
 * Tính chất của một quái trong trận. Luật trận ghi sẵn ở `u.traits`, đã gồm tính chất thêm của con đầu đàn tinh anh;
 * con gọi ra / tách ra không có. Xác sắp nổ (con gọi ra, cờ `volatileFuse`) hiện huy hiệu Dễ Nổ.
 * Trận cũ chưa có trường này thì suy từ loài (`monsterTraitsOf`) cộng tính chất của con đầu đàn tinh anh.
 */
export function unitTraitIds(u: CombatantRuntime, session?: Pick<BattleSessionState, 'encounterKind' | 'targetId'>): MonsterTraitId[] {
  if (u.side !== 'enemy') return [];
  if (mechOn(u, TRAIT_MECH_KEYS.volatileFuse)) return ['volatile'];
  if (Array.isArray(u.traits)) return [...new Set(idsOf(u.traits))];
  if (u.isSummon || u.isBoss) return [];
  const own = idsOf(monsterTraitsOf(monsterKeyOf(u.templateId)));
  const extra = eliteTraitFor(u, session);
  return [...new Set(extra ? [...own, extra] : own)];
}

/** Trạng thái lúc này của một tính chất trên quái `u`. */
export function traitBadgeState(u: CombatantRuntime, traitId: MonsterTraitId): { state: TraitBadgeState; stateVi?: string } {
  switch (traitId) {
    case 'armored':
      return mechOn(u, TRAIT_MECH_KEYS.armorBroken) ? { state: 'off', stateVi: 'Giáp vỡ' } : { state: 'idle' };
    case 'enraged':
      return mechOn(u, TRAIT_MECH_KEYS.enraged) ? { state: 'hot', stateVi: 'Đang cuồng nộ' } : { state: 'idle' };
    case 'volatile':
      // `mech.fuse` là của Quán Quân, không dùng ở đây
      return mechOn(u, TRAIT_MECH_KEYS.volatileFuse) ? { state: 'hot', stateVi: 'Sắp nổ' } : { state: 'idle' };
    case 'regen':
      return mechOn(u, TRAIT_MECH_KEYS.regenOff) ? { state: 'off', stateVi: 'Hết hồi máu' } : { state: 'idle' };
    case 'leader':
      return u.alive ? { state: 'idle' } : { state: 'off', stateVi: 'Đã hạ' };
    default:
      return { state: 'idle' };
  }
}

export function unitTraitBadges(u: CombatantRuntime, session?: Pick<BattleSessionState, 'encounterKind' | 'targetId'>): TraitBadge[] {
  const elite = eliteTraitFor(u, session);
  return unitTraitIds(u, session).map((id) => {
    const info = MONSTER_TRAITS[id];
    return { traitId: id, nameVi: info.nameVi, descVi: info.descVi, counterVi: info.counterVi, ...traitBadgeState(u, id), ...(id === elite ? { elite: true } : {}) };
  });
}

/** Huy hiệu tính chất cạnh tên địch: icon + tên ngắn; trỏ chuột hoặc focus để xem tác dụng và cách xử lý. */
export function TraitBadges({ unit, session }: { unit: CombatantRuntime; session: BattleSessionState }) {
  const atlas = useTraitAtlas();
  const list = unitTraitBadges(unit, session);
  if (!list.length) return null;
  return (
    <span className="bh-traits">
      {list.map((t) => (
        <span key={t.traitId} className={`bh-trait s-${t.state}`} tabIndex={0} style={{ ['--c' as string]: TRAIT_COLORS[t.traitId] } as CSSProperties}
          aria-label={`Tính chất ${t.nameVi}${t.stateVi ? `, ${t.stateVi}` : ''}. ${t.descVi} Cách xử lý: ${t.counterVi}`}>
          <TraitGlyph traitId={t.traitId} atlas={atlas} />
          <em>{t.stateVi ?? t.nameVi}</em>
          <span className="bh-tip" role="tooltip">
            <b>{t.nameVi}{t.elite ? ' · Đầu đàn tinh anh' : ''}</b>
            <span>{t.descVi}</span>
            <span className="bh-trait-counter">Cách xử lý: {t.counterVi}</span>
          </span>
        </span>
      ))}
    </span>
  );
}
