/**
 * Giao diện sinh tồn: thanh No / Ấm / Sức trên bản đồ và trang Trại (tình trạng, nấu ăn, chế tạo, dựng trại, túi).
 * Mọi con số lấy từ survival.ts; máy chủ là bên quyết định, ở đây chỉ hiện và gửi yêu cầu.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import iconAtlas from '../../../database-astral-expedition/ui/survival/icons.json';
import {
  BATTLE_SUPPLIES,
  CAMP_BUILDINGS,
  DAY_PHASE_VI,
  EXPEDITION_REALMS,
  EXPEDITION_REALMS_BY_ID,
  GAUGE_VI,
  REALM_RELIC,
  RESOURCE_KINDS,
  SURVIVAL_GOODS,
  SURVIVAL_GOODS_BY_ID,
  SURVIVAL_MEALS,
  SURVIVAL_MEALS_BY_ID,
  SURVIVAL_RESOURCES,
  SURVIVAL_RESOURCES_BY_ID,
  SURVIVAL_RULES,
  SURVIVAL_SUPPLY_RECIPES,
  SURVIVAL_TOOLS,
  campLevel,
  gaugeEffectVi,
  gaugeTier,
  mealBattles,
  missingFor,
  pendingProduction,
  readSurvival,
  realmSurvivalNoteVi,
  survivalAt,
  survivalDrain,
  survivalWarnings,
  toolLevel,
  toolWorkshopNeed,
  worldClock,
  type CampBuildingDef,
  type ExpeditionProfile,
  type GaugeId,
  type MealDef,
  type RealmMapSpec,
  type SurvivalCost,
  type SurvivalState,
  type SurvivalWarning,
  type ToolDef,
} from './shared';
import { CharmIcon } from './progression-ui';
import { expeditionApi } from './rpc';
import { expeditionAssetUrl } from './store';
import './survival.css';

export interface SurvivalProps {
  profile: ExpeditionProfile;
  socket: Socket | null;
  busy: boolean;
  run: <T>(fn: () => Promise<T>, onOk?: (r: T) => void) => Promise<void>;
  setProfile: (p: ExpeditionProfile) => void;
  flash: (msg: string) => void;
}

const GAUGES: readonly GaugeId[] = ['satiety', 'warmth', 'stamina'];

// ---------------------------------------------------------------- dùng chung

const iconSlots: Readonly<Record<string, number[]>> = iconAtlas.positions;
const iconImage = `url("${expeditionAssetUrl('ui/survival/icons.png')}")`;
const campImage = `url("${expeditionAssetUrl('ui/survival/camp.png')}")`;

export function SurvivalIcon({ id, className }: { id: string; className?: string }) {
  if (id === 'tonic' || id === 'spark' || id === 'revive') return <span className={`sv-icon sv-icon-supply ${className ?? ''}`}><CharmIcon id={id} /></span>;
  const slot = iconSlots[id];
  if (!slot) return null;
  return (
    <span className={`sv-icon ${className ?? ''}`} aria-hidden="true" style={{
      backgroundImage: iconImage,
      backgroundSize: `${iconAtlas.columns * 100}% ${iconAtlas.rows * 100}%`,
      backgroundPosition: `${(slot[0] * 100) / (iconAtlas.columns - 1)}% ${(slot[1] * 100) / (iconAtlas.rows - 1)}%`,
    }} />
  );
}

function BuildingArt({ id, level }: { id: string; level: number }) {
  const row = CAMP_BUILDINGS.findIndex((b) => b.buildingId === id);
  return <span className="sv-building" aria-hidden="true" style={{ backgroundImage: campImage, backgroundPosition: `${(level * 100) / 3}% ${(row * 100) / (CAMP_BUILDINGS.length - 1)}%` }} />;
}

/** Giờ hiện tại, cập nhật mỗi `ms`. */
function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

/** Trạng thái tính tới lúc này; hồ sơ chưa có thì `undefined`. */
export function liveSurvival(profile: ExpeditionProfile, now: number): SurvivalState | undefined {
  const s = readSurvival(profile);
  return s ? { ...s, ...survivalAt(s, profile.currentMapId, now) } : undefined;
}

let lastSeen: ExpeditionProfile | undefined;
/** Hồ sơ gần nhất mà HUD đã hiện (màn nghỉ dùng để biết ba thanh trước khi nghỉ và ai đang trong đoàn). */
export function lastSurvivalProfile(): ExpeditionProfile | undefined {
  return lastSeen;
}

function waitText(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return sec >= 60 ? `${Math.floor(sec / 60)} phút ${sec % 60 ? `${sec % 60} giây` : ''}`.trim() : `${sec} giây`;
}

const LOW_WORD: Record<GaugeId, string> = { satiety: 'Đói', warmth: 'Lạnh', stamina: 'Mệt' };

function GaugeBar({ id, value }: { id: GaugeId; value: number }) {
  return (
    <span className={`sv-bar sv-${id} t-${gaugeTier(value)}`} role="meter" aria-label={GAUGE_VI[id]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}

function clockText(hour: number): string {
  const h = Math.floor(hour);
  // làm tròn 10 phút để con số không chạy loạn mắt
  const m = Math.floor(((hour - h) * 60) / 10) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- HUD trên bản đồ

/** Lời báo gấp nhất (đã thấp trước, rồi tới sắp thấp). Đọc từ hồ sơ gốc: `survivalWarnings` tự tính tới `now`. */
function urgentWarning(profile: ExpeditionProfile, now: number): SurvivalWarning | undefined {
  const raw = readSurvival(profile);
  if (!raw) return undefined;
  const all = survivalWarnings(raw, profile.currentMapId, now);
  return all.find((w) => w.level === 'low') ?? all[0];
}

export function SurvivalHud({ profile, realm }: { profile: ExpeditionProfile; realm: RealmMapSpec }) {
  const now = useNow(2000);
  useEffect(() => { lastSeen = profile; }, [profile]);
  const s = liveSurvival(profile, now);
  const clock = worldClock(now);
  const meal = s?.meal ? SURVIVAL_MEALS_BY_ID[s.meal.mealId] : undefined;
  const warn = urgentWarning(profile, now);
  return (
    <aside className="sv-hud" aria-label="Sinh tồn">
      <div className="sv-hud-clock" title={realmSurvivalNoteVi(realm.theme)}>
        <SurvivalIcon id={clock.phase} />
        <b>{clockText(clock.hour)}</b>
        <span>{DAY_PHASE_VI[clock.phase]}</span>
      </div>
      {s && GAUGES.map((id) => {
        const tier = gaugeTier(s[id]);
        const soon = warn?.id === id && warn.level === 'soon';
        return (
          <div key={id} className={`sv-hud-row t-${tier}${soon ? ' is-soon' : ''}`} title={gaugeEffectVi(id, s[id], campLevel(s, 'hearth'))}>
            <SurvivalIcon id={id} />
            <span className="sv-hud-name">{tier === 'low' || tier === 'empty' ? LOW_WORD[id] : GAUGE_VI[id]}</span>
            <GaugeBar id={id} value={s[id]} />
          </div>
        );
      })}
      {warn && <p className={`sv-hud-warn is-${warn.level}`} role="status">{warn.textVi}</p>}
      {meal && s?.meal && (
        <div className="sv-hud-meal" title={meal.descVi}>
          <SurvivalIcon id={meal.mealId} />
          <span>{meal.nameVi}</span>
          <em>{s.meal.battlesLeft} trận</em>
        </div>
      )}
    </aside>
  );
}

// ---------------------------------------------------------------- mảnh ghép của trang

/** Lưới chọn: mũi tên để đi, chọn ngay khi tới. */
function PickGrid({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button[data-pick]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0 || !items.length) return;
    e.preventDefault();
    let next = at;
    if (e.key === 'ArrowLeft') next = Math.max(0, at - 1);
    else if (e.key === 'ArrowRight') next = Math.min(items.length - 1, at + 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else {
      const here = items[at].getBoundingClientRect();
      const down = e.key === 'ArrowDown';
      let best = Infinity;
      items.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const dy = down ? r.top - here.top : here.top - r.top;
        if (dy < 4) return;
        const score = dy * 4 + Math.abs(r.left - here.left);
        if (score < best) { best = score; next = i; }
      });
    }
    items[next].focus();
    items[next].click();
  };
  return <div ref={ref} className={`sv-grid ${className ?? ''}`} role="group" aria-label={label} onKeyDown={onKey}>{children}</div>;
}

function Card({ id, art, name, note, badge, on, dim, ready, onPick }: {
  id: string; art?: ReactNode; name: string; note?: string; badge?: string | number; on: boolean; dim?: boolean; ready?: boolean; onPick: () => void;
}) {
  return (
    <button type="button" data-pick aria-pressed={on} className={`sv-card ${on ? 'on' : ''} ${dim ? 'dim' : ''} ${ready ? 'ready' : ''}`} onClick={onPick}>
      {art ?? <SurvivalIcon id={id} />}
      <span className="sv-card-name">{name}</span>
      {note && <small>{note}</small>}
      {badge !== undefined && badge !== 0 && <em className="sv-badge">{badge}</em>}
    </button>
  );
}

/** Danh sách nguyên liệu cần: có / cần, thiếu thì đỏ. */
function CostList({ cost, s }: { cost: SurvivalCost; s: SurvivalState }) {
  const entries = Object.entries(cost.resources);
  if (!entries.length) return null;
  return (
    <ul className="sv-cost" aria-label="Nguyên liệu cần">
      {entries.map(([id, need]) => {
        const have = s.resources[id] ?? 0;
        return (
          <li key={id} className={have >= need ? 'ok' : 'lack'}>
            <SurvivalIcon id={id} />
            <span>{SURVIVAL_RESOURCES_BY_ID[id]?.nameVi ?? id}</span>
            <b>{have}<i>/{need}</i></b>
            <em>{have >= need ? 'Đủ' : `Thiếu ${need - have}`}</em>
          </li>
        );
      })}
    </ul>
  );
}

function Inspector({ art, title, tag, children }: { art: ReactNode; title: string; tag?: string; children: ReactNode }) {
  return (
    <section className="sv-panel sv-inspect" aria-label={title} aria-live="polite">
      <header>
        <span className="sv-inspect-art">{art}</span>
        <div><h2>{title}</h2>{tag && <small>{tag}</small>}</div>
      </header>
      {children}
    </section>
  );
}

const enough = (s: SurvivalState, cost: SurvivalCost, times = 1) => Object.keys(missingFor(s, cost, times)).length === 0;

function maxTimes(s: SurvivalState, cost: SurvivalCost, room: number): number {
  let n = Math.min(SURVIVAL_RULES.maxBatch, Math.max(0, room));
  while (n > 0 && !enough(s, cost, n)) n--;
  return n;
}

const gainText = (g: { satiety?: number; warmth?: number; stamina?: number }) =>
  GAUGES.filter((id) => (g[id] ?? 0) > 0).map((id) => `${GAUGE_VI[id]} +${g[id]}`).join(' · ');

interface TabProps {
  profile: ExpeditionProfile;
  s: SurvivalState;
  now: number;
  busy: boolean;
  act: (body: Record<string, unknown>) => void;
}

// ---------------------------------------------------------------- thẻ: Tình trạng

function StatusTab({ profile, s, now, busy, act, goTo }: TabProps & { goTo: (tab: TabId) => void }) {
  const realm = EXPEDITION_REALMS_BY_ID[profile.currentMapId];
  const clock = worldClock(now);
  const drain = survivalDrain(s, profile.currentMapId);
  const warmthDrain = clock.phase === 'night' ? drain.warmthNight : drain.warmthDay;
  const perHour: Record<GaugeId, string> = {
    satiety: `Mỗi 10 phút tụt ${Math.round(drain.satiety * 10)}`,
    warmth: warmthDrain > 0 ? `Mỗi 10 phút tụt ${(warmthDrain * 10).toFixed(1).replace('.0', '').replace('.', ',')}` : 'Lúc này không tụt',
    stamina: s.stamina >= 100 ? 'Đang đầy' : `Mỗi 10 phút tự hồi ${Math.round(SURVIVAL_RULES.staminaPerMin * 10)}`,
  };
  const meal = s.meal ? SURVIVAL_MEALS_BY_ID[s.meal.mealId] : undefined;
  const dishes = SURVIVAL_MEALS.filter((m) => (s.goods[m.mealId] ?? 0) > 0);
  const goods = SURVIVAL_GOODS.filter((g) => (s.goods[g.goodId] ?? 0) > 0);
  const waiting = CAMP_BUILDINGS.filter((b) => pendingProduction(s, b.buildingId, now) > 0);
  const raw = readSurvival(profile);
  const warnings = raw ? survivalWarnings(raw, profile.currentMapId, now) : [];
  return (
    <div className="sv-two">
      <section className="sv-panel sv-status">
        <div className="sv-sky" data-phase={clock.phase}>
          <SurvivalIcon id={clock.phase} />
          <div><b>{clockText(clock.hour)} · {DAY_PHASE_VI[clock.phase]}</b><small>{realm?.nameVi}: {realmSurvivalNoteVi(realm?.theme ?? 'meadow')}</small></div>
        </div>
        {GAUGES.map((id) => (
          <div key={id} className={`sv-gauge t-${gaugeTier(s[id])}`}>
            <SurvivalIcon id={id} />
            <div>
              <p><b>{GAUGE_VI[id]}</b><span>{Math.round(s[id])}<i>/100</i></span><small>{perHour[id]}</small></p>
              <GaugeBar id={id} value={s[id]} />
              <em>{gaugeEffectVi(id, s[id], campLevel(s, 'hearth'))}</em>
            </div>
          </div>
        ))}
        {warnings.map((w) => <p key={w.id} className={`sv-warn-early is-${w.level}`} role="status">{w.textVi}</p>)}
        <p className="sv-tip">Nghỉ ở lửa trại: Ấm đầy lại, hồi Sức và có bát cháo chung (No lên ít nhất {SURVIVAL_RULES.restSatietyFloor}). Thấp chỉ bị yếu đi chút, không ai gục vì đói hay lạnh. Thua trận thì tỉnh dậy bên lửa, người ấm lại. Vắng mặt bao lâu mỗi thanh cũng chỉ tụt tối đa {SURVIVAL_RULES.maxLossPerGap}.</p>
      </section>
      <section className="sv-panel sv-side">
        <h3>Món đang có hiệu lực</h3>
        {meal && s.meal ? (
          <div className="sv-meal-now"><SurvivalIcon id={meal.mealId} /><div><b>{meal.nameVi}</b><span>{meal.descVi}</span><em>Còn {s.meal.battlesLeft} trận</em></div></div>
        ) : <p className="sv-empty">Chưa ăn gì. Ăn một món trước trận khó để được lợi thế.</p>}
        <h3>Ăn và dùng nhanh</h3>
        {dishes.length + goods.length > 0 ? (
          <ul className="sv-use">
            {dishes.map((m) => (
              <li key={m.mealId}><SurvivalIcon id={m.mealId} /><div><b>{m.nameVi} ×{s.goods[m.mealId]}</b><small>{m.descVi}</small></div>
                <button type="button" className="sv-btn" disabled={busy} onClick={() => act({ action: 'eat', itemId: m.mealId })}>Ăn</button></li>
            ))}
            {goods.map((g) => (
              <li key={g.goodId}><SurvivalIcon id={g.goodId} /><div><b>{g.nameVi} ×{s.goods[g.goodId]}</b><small>{g.descVi}</small></div>
                <button type="button" className="sv-btn" disabled={busy} onClick={() => act({ action: 'eat', itemId: g.goodId })}>Dùng</button></li>
            ))}
          </ul>
        ) : <p className="sv-empty">Chưa có gì để ăn. <button type="button" className="sv-link" onClick={() => goTo('cook')}>Nấu một món</button></p>}
        {waiting.length > 0 && (
          <>
            <h3>Chờ thu ở trại</h3>
            <ul className="sv-use">
              {waiting.map((b) => (
                <li key={b.buildingId}><BuildingArt id={b.buildingId} level={campLevel(s, b.buildingId)} /><div><b>{b.nameVi}</b><small>{b.production?.itemVi} ×{pendingProduction(s, b.buildingId, now)}</small></div>
                  <button type="button" className="sv-btn" disabled={busy} onClick={() => act({ action: 'collect', buildingId: b.buildingId })}>Thu</button></li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- thẻ: Nấu ăn

const KITCHEN_GROUPS = ['Bên lửa trại', 'Bếp cấp 1', 'Bếp cấp 2', 'Bếp cấp 3'] as const;

function CookTab({ s, busy, act }: TabProps) {
  const kitchen = campLevel(s, 'kitchen');
  const [picked, setPicked] = useState<string>(() => SURVIVAL_MEALS.find((m) => kitchen >= m.kitchen && enough(s, m))?.mealId ?? SURVIVAL_MEALS[0].mealId);
  const meal: MealDef = SURVIVAL_MEALS_BY_ID[picked] ?? SURVIVAL_MEALS[0];
  const have = s.goods[meal.mealId] ?? 0;
  const locked = kitchen < meal.kitchen;
  const can = locked ? 0 : maxTimes(s, meal, SURVIVAL_RULES.dishCap - have);
  const current = s.meal ? SURVIVAL_MEALS_BY_ID[s.meal.mealId] : undefined;
  return (
    <div className="sv-two">
      <PickGrid label="Món ăn" className="sv-scroll">
        {KITCHEN_GROUPS.map((group, lv) => (
          <div key={group} className="sv-group">
            <h3>{group}{kitchen < lv && <small>Chưa mở</small>}</h3>
            <div className="sv-cards c4">
              {SURVIVAL_MEALS.filter((m) => m.kitchen === lv).map((m) => (
                <Card key={m.mealId} id={m.mealId} name={m.nameVi} badge={s.goods[m.mealId]} on={m.mealId === meal.mealId}
                  dim={kitchen < lv || !enough(s, m)} ready={kitchen >= lv && enough(s, m)}
                  note={kitchen < lv ? `Cần Bếp cấp ${lv}` : enough(s, m) ? 'Nấu được' : 'Thiếu nguyên liệu'} onPick={() => setPicked(m.mealId)} />
              ))}
            </div>
          </div>
        ))}
      </PickGrid>
      <Inspector art={<SurvivalIcon id={meal.mealId} />} title={meal.nameVi} tag={`Đang có ${have}/${SURVIVAL_RULES.dishCap} phần`}>
        <p className="sv-effect">{meal.descVi}</p>
        <p className="sv-facts"><span>{mealBattles(s, meal)} trận</span>{gainText(meal) && <span>{gainText(meal)}</span>}</p>
        <CostList cost={meal} s={s} />
        {locked && <p className="sv-warn">Cần Bếp cấp {meal.kitchen}. Dựng ở thẻ Dựng trại.</p>}
        {!locked && can <= 0 && <p className="sv-warn">{have >= SURVIVAL_RULES.dishCap ? 'Đã mang đủ phần món này.' : 'Còn thiếu nguyên liệu. Đi khai thác thêm nhé.'}</p>}
        <div className="sv-actions">
          <button type="button" className="sv-btn main" disabled={busy || can < 1} onClick={() => act({ action: 'cook', recipeId: meal.mealId, count: 1 })}>Nấu 1 phần</button>
          {can > 1 && <button type="button" className="sv-btn" disabled={busy} onClick={() => act({ action: 'cook', recipeId: meal.mealId, count: can })}>Nấu {can} phần</button>}
          <button type="button" className="sv-btn" disabled={busy || have < 1} onClick={() => act({ action: 'eat', itemId: meal.mealId })}>
            {current && current.mealId !== meal.mealId ? 'Ăn, thay món cũ' : 'Ăn'}
          </button>
        </div>
        {current && <p className="sv-tip">Đang có hiệu lực: {current.nameVi}, còn {s.meal?.battlesLeft} trận. Mỗi lúc chỉ một món.</p>}
      </Inspector>
    </div>
  );
}

// ---------------------------------------------------------------- thẻ: Chế tạo

function CraftTab({ profile, s, busy, act }: TabProps) {
  const [picked, setPicked] = useState<string>(SURVIVAL_TOOLS[0].toolId);
  const workshop = campLevel(s, 'workshop');
  const tool: ToolDef | undefined = SURVIVAL_TOOLS.find((t) => t.toolId === picked);
  const good = SURVIVAL_GOODS.find((g) => g.goodId === picked);
  const supply = SURVIVAL_SUPPLY_RECIPES.find((r) => r.recipeId === picked);
  let detail: ReactNode = null;
  if (tool) {
    const lv = toolLevel(s, tool.toolId);
    const maxed = lv >= SURVIVAL_RULES.toolMax;
    const cost = tool.costs[Math.min(lv, 2)];
    const need = toolWorkshopNeed(lv + 1);
    const ok = !maxed && workshop >= need && enough(s, cost);
    detail = (
      <Inspector art={<SurvivalIcon id={tool.toolId} />} title={tool.nameVi} tag={lv > 0 ? `Cấp ${lv}/${SURVIVAL_RULES.toolMax}` : 'Chưa có'}>
        <p className="sv-effect">{tool.descVi}</p>
        <Levels lines={tool.levelsVi} level={lv} />
        {maxed ? <p className="sv-tip">Đã ở cấp cao nhất.</p> : (
          <>
            <CostList cost={cost} s={s} />
            {workshop < need && <p className="sv-warn">Cần Xưởng cấp {need}.</p>}
            <div className="sv-actions">
              <button type="button" className="sv-btn main" disabled={busy || !ok} onClick={() => act({ action: 'craft', recipeId: tool.toolId, expectedLevel: lv })}>{lv === 0 ? 'Chế tạo' : `Nâng lên cấp ${lv + 1}`}</button>
            </div>
          </>
        )}
      </Inspector>
    );
  } else if (good) {
    const have = s.goods[good.goodId] ?? 0;
    const can = good.fromRack ? 0 : maxTimes(s, good, SURVIVAL_RULES.goodCap - have);
    detail = (
      <Inspector art={<SurvivalIcon id={good.goodId} />} title={good.nameVi} tag={`Đang có ${have}/${SURVIVAL_RULES.goodCap}`}>
        <p className="sv-effect">{good.descVi}</p>
        <CostList cost={good} s={s} />
        {good.fromRack && <p className="sv-tip">Dựng Giá sấy rồi quay lại thu theo giờ.</p>}
        {!good.fromRack && can < 1 && <p className="sv-warn">{have >= SURVIVAL_RULES.goodCap ? 'Túi đã đầy món này.' : 'Còn thiếu nguyên liệu.'}</p>}
        <div className="sv-actions">
          {!good.fromRack && <button type="button" className="sv-btn main" disabled={busy || can < 1} onClick={() => act({ action: 'craft', recipeId: good.goodId, count: 1 })}>Làm 1</button>}
          {can > 1 && <button type="button" className="sv-btn" disabled={busy} onClick={() => act({ action: 'craft', recipeId: good.goodId, count: can })}>Làm {can}</button>}
          <button type="button" className="sv-btn" disabled={busy || have < 1} onClick={() => act({ action: 'eat', itemId: good.goodId })}>Dùng</button>
        </div>
      </Inspector>
    );
  } else if (supply) {
    const have = profile.supplies?.[supply.supply] ?? 0;
    const can = workshop >= supply.workshop ? maxTimes(s, supply, SURVIVAL_RULES.supplyCap - have) : 0;
    detail = (
      <Inspector art={<SurvivalIcon id={supply.supply} />} title={BATTLE_SUPPLIES[supply.supply].nameVi} tag={`Đang có ${have}/${SURVIVAL_RULES.supplyCap}`}>
        <p className="sv-effect">{BATTLE_SUPPLIES[supply.supply].descriptionVi} Dùng trong trận.</p>
        <CostList cost={supply} s={s} />
        {workshop < supply.workshop && <p className="sv-warn">Cần Xưởng cấp {supply.workshop}.</p>}
        {workshop >= supply.workshop && can < 1 && <p className="sv-warn">{have >= SURVIVAL_RULES.supplyCap ? 'Túi đã đầy món này.' : 'Còn thiếu nguyên liệu.'}</p>}
        {workshop >= 3 && <p className="sv-tip">Xưởng cấp 3: mỗi lần làm nhận thêm 1.</p>}
        <div className="sv-actions">
          <button type="button" className="sv-btn main" disabled={busy || can < 1} onClick={() => act({ action: 'craft', recipeId: supply.recipeId, count: 1 })}>Làm 1</button>
          {can > 1 && <button type="button" className="sv-btn" disabled={busy} onClick={() => act({ action: 'craft', recipeId: supply.recipeId, count: can })}>Làm {can}</button>}
        </div>
      </Inspector>
    );
  }
  return (
    <div className="sv-two">
      <PickGrid label="Đồ chế tạo" className="sv-scroll">
        <div className="sv-group">
          <h3>Dụng cụ</h3>
          <div className="sv-cards c3">
            {SURVIVAL_TOOLS.map((t) => {
              const lv = toolLevel(s, t.toolId);
              const ok = lv < 3 && workshop >= toolWorkshopNeed(lv + 1) && enough(s, t.costs[lv]);
              return <Card key={t.toolId} id={t.toolId} name={t.nameVi} badge={lv ? `Cấp ${lv}` : undefined} on={picked === t.toolId} dim={lv === 0 && !ok} ready={ok}
                note={lv >= 3 ? 'Cao nhất' : workshop < toolWorkshopNeed(lv + 1) ? `Cần Xưởng cấp ${toolWorkshopNeed(lv + 1)}` : ok ? (lv ? 'Nâng được' : 'Làm được') : 'Thiếu nguyên liệu'} onPick={() => setPicked(t.toolId)} />;
            })}
          </div>
        </div>
        <div className="sv-group">
          <h3>Đồ dùng nhanh</h3>
          <div className="sv-cards c3">
            {SURVIVAL_GOODS.map((g) => {
              const ok = !g.fromRack && enough(s, g);
              return <Card key={g.goodId} id={g.goodId} name={g.nameVi} badge={s.goods[g.goodId]} on={picked === g.goodId} dim={!ok && !(s.goods[g.goodId] ?? 0)} ready={ok} note={g.fromRack ? 'Từ Giá sấy' : ok ? 'Làm được' : 'Thiếu nguyên liệu'} onPick={() => setPicked(g.goodId)} />;
            })}
          </div>
        </div>
        <div className="sv-group">
          <h3>Vật phẩm trận</h3>
          <div className="sv-cards c3">
            {SURVIVAL_SUPPLY_RECIPES.map((r) => {
              const ok = workshop >= r.workshop && enough(s, r);
              return <Card key={r.recipeId} id={r.supply} name={BATTLE_SUPPLIES[r.supply].nameVi} badge={profile.supplies?.[r.supply] ?? 0} on={picked === r.recipeId} dim={!ok} ready={ok}
                note={workshop < r.workshop ? `Cần Xưởng cấp ${r.workshop}` : ok ? 'Làm được' : 'Thiếu nguyên liệu'} onPick={() => setPicked(r.recipeId)} />;
            })}
          </div>
        </div>
      </PickGrid>
      {detail}
    </div>
  );
}

function Levels({ lines, level }: { lines: readonly string[]; level: number }) {
  return (
    <ol className="sv-levels">
      {lines.map((line, i) => <li key={line} className={i < level ? 'have' : i === level ? 'next' : ''}><b>Cấp {i + 1}</b>{line}</li>)}
    </ol>
  );
}

// ---------------------------------------------------------------- thẻ: Dựng trại

function CampTab({ s, now, busy, act }: TabProps) {
  const [picked, setPicked] = useState<string>(CAMP_BUILDINGS[0].buildingId);
  const b: CampBuildingDef = CAMP_BUILDINGS.find((x) => x.buildingId === picked) ?? CAMP_BUILDINGS[0];
  const lv = campLevel(s, b.buildingId);
  const maxed = lv >= SURVIVAL_RULES.campMax;
  const cost = b.costs[Math.min(lv, 2)];
  const ready = pendingProduction(s, b.buildingId, now);
  const cap = (b.production?.capPerLevel ?? 0) * lv;
  const nextIn = b.production && lv > 0 && ready < cap ? (s.produced?.[b.buildingId] ?? now) + (ready + 1) * b.production.minutes * 60_000 - now : 0;
  const phase = worldClock(now).phase;
  return (
    <div className="sv-two">
      <PickGrid label="Công trình trại" className="sv-campsite">
        <div className="sv-camp-ground" data-phase={phase} aria-hidden="true" />
        <div className="sv-camp-spots">
          {CAMP_BUILDINGS.map((x) => {
            const level = campLevel(s, x.buildingId);
            const wait = pendingProduction(s, x.buildingId, now);
            const ok = level < 3 && enough(s, x.costs[level]);
            return (
              <button key={x.buildingId} type="button" data-pick aria-pressed={x.buildingId === b.buildingId} className={`sv-spot ${x.buildingId === b.buildingId ? 'on' : ''} ${level ? '' : 'bare'}`} onClick={() => setPicked(x.buildingId)}>
                <BuildingArt id={x.buildingId} level={level} />
                <span>{x.nameVi}<i>{level ? `Cấp ${level}` : 'Chưa dựng'}</i></span>
                {wait > 0 ? <em className="sv-badge">+{wait}</em> : ok ? <em className="sv-badge up">Nâng</em> : null}
              </button>
            );
          })}
        </div>
      </PickGrid>
      <Inspector art={<BuildingArt id={b.buildingId} level={Math.max(1, lv)} />} title={b.nameVi} tag={lv > 0 ? `Cấp ${lv}/${SURVIVAL_RULES.campMax}` : 'Chưa dựng'}>
        <p className="sv-effect">{b.descVi}</p>
        <Levels lines={b.levelsVi} level={lv} />
        {b.production && lv > 0 && (
          <div className="sv-produce">
            <span>{b.production.itemVi} chờ thu: <b>{ready}/{cap}</b>{nextIn > 0 && <small>Phần kế sau {waitText(nextIn)}</small>}</span>
            <button type="button" className="sv-btn" disabled={busy || ready < 1} onClick={() => act({ action: 'collect', buildingId: b.buildingId })}>Thu</button>
          </div>
        )}
        {maxed ? <p className="sv-tip">Đã ở cấp cao nhất.</p> : (
          <>
            <CostList cost={cost} s={s} />
            <div className="sv-actions">
              <button type="button" className="sv-btn main" disabled={busy || !enough(s, cost)} onClick={() => act({ action: 'build', buildingId: b.buildingId, expectedLevel: lv })}>{lv === 0 ? 'Dựng' : `Nâng lên cấp ${lv + 1}`}</button>
            </div>
            {!enough(s, cost) && <p className="sv-warn">Còn thiếu nguyên liệu.</p>}
          </>
        )}
      </Inspector>
    </div>
  );
}

// ---------------------------------------------------------------- thẻ: Túi nguyên liệu

const TIER_GROUPS = [['common', 'Thường gặp'], ['rare', 'Hiếm'], ['relic', 'Di vật từng vùng'], ['ember', 'Lửa Quê']] as const;

function usesOf(id: string): string[] {
  const has = (c: SurvivalCost) => c.resources[id] !== undefined;
  return [
    ...SURVIVAL_MEALS.filter(has).map((m) => m.nameVi),
    ...SURVIVAL_TOOLS.filter((t) => t.costs.some(has)).map((t) => t.nameVi),
    ...SURVIVAL_GOODS.filter(has).map((g) => g.nameVi),
    ...SURVIVAL_SUPPLY_RECIPES.filter(has).map((r) => BATTLE_SUPPLIES[r.supply].nameVi),
    ...CAMP_BUILDINGS.filter((b) => b.costs.some(has)).map((b) => b.nameVi),
  ];
}

function sourceOf(id: string): string {
  if (id === 'ember') return 'Thắng một trận nhận 1 Tàn lửa.';
  const realm = EXPEDITION_REALMS.find((r) => REALM_RELIC[r.mapId] === id);
  if (realm) return `Nhặt ở điểm Di vật cổ trong ${realm.nameVi}.`;
  const kind = Object.values(RESOURCE_KINDS).find((k) => k.kind === id || k.rareId === id);
  if (!kind) return '';
  return kind.kind === id ? `${kind.verbVi} ở ${kind.nodeVi.toLowerCase()}.` : `Đôi khi gặp ở ${kind.nodeVi.toLowerCase()}. Dễ gặp hơn vào ${DAY_PHASE_VI[kind.bestPhase].toLowerCase()}.`;
}

function BagTab({ s }: TabProps) {
  const [picked, setPicked] = useState<string>(() => SURVIVAL_RESOURCES.find((r) => (s.resources[r.id] ?? 0) > 0)?.id ?? SURVIVAL_RESOURCES[0].id);
  const r = SURVIVAL_RESOURCES_BY_ID[picked] ?? SURVIVAL_RESOURCES[0];
  const total = Object.values(s.resources).reduce((a, n) => a + n, 0);
  const uses = usesOf(r.id);
  return (
    <div className="sv-two">
      <PickGrid label="Nguyên liệu" className="sv-scroll">
        {total === 0 && <p className="sv-empty">Túi còn trống. Đi quanh vùng, đứng cạnh cây khô, tảng đá, bụi quả… rồi bấm phím tương tác để khai thác.</p>}
        {TIER_GROUPS.map(([tier, label]) => (
          <div key={tier} className="sv-group">
            <h3>{label}</h3>
            <div className="sv-cards c6">
              {SURVIVAL_RESOURCES.filter((x) => x.tier === tier).map((x) => (
                <Card key={x.id} id={x.id} name={x.nameVi} badge={s.resources[x.id]} on={x.id === r.id} dim={!(s.resources[x.id] ?? 0)} onPick={() => setPicked(x.id)} />
              ))}
            </div>
          </div>
        ))}
      </PickGrid>
      <Inspector art={<SurvivalIcon id={r.id} />} title={r.nameVi} tag={`Đang có ${s.resources[r.id] ?? 0}/${SURVIVAL_RULES.resourceCap}`}>
        <p className="sv-effect">{r.descVi}</p>
        <h3>Tìm ở đâu</h3>
        <p>{sourceOf(r.id)}</p>
        <h3>Dùng để làm</h3>
        {uses.length ? <p className="sv-tags">{uses.map((u) => <span key={u}>{u}</span>)}</p> : <p className="sv-empty">Chưa có công thức nào cần.</p>}
      </Inspector>
    </div>
  );
}

// ---------------------------------------------------------------- trang chính

type TabId = 'status' | 'cook' | 'craft' | 'camp' | 'bag';
const TABS: readonly [TabId, string, string][] = [
  ['status', 'Tình trạng', 'warmth'],
  ['cook', 'Nấu ăn', 'fisher_stew'],
  ['craft', 'Chế tạo', 'tab_craft'],
  ['camp', 'Dựng trại', 'tab_camp'],
  ['bag', 'Túi nguyên liệu', 'tab_bag'],
];

let opSeq = 0;
const makeOp = () => `sv-${Date.now().toString(36)}-${(opSeq++).toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export function SurvivalPage({ profile, socket, busy, run, setProfile, flash }: SurvivalProps) {
  const now = useNow(1000);
  const [tab, setTab] = useState<TabId>('status');
  const [failed, setFailed] = useState(false);
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const has = Boolean(profile.survival);
  const s = useMemo(() => liveSurvival(profile, now), [profile, now]);

  const sync = useCallback(() => {
    setFailed(false);
    void run(
      () => expeditionApi.survival(socket, { action: 'sync' }).catch((e: unknown) => { setFailed(true); throw e; }),
      (r) => setProfile(r.profile),
    );
  }, [run, setProfile, socket]);

  // mở trang: để máy chủ tính lại ba thanh (hồ sơ cũ được khởi tạo ở đây)
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || busy) return;
    asked.current = true;
    sync();
  }, [busy, sync]);
  useEffect(() => { tabRefs.current.status?.focus({ preventScroll: true }); }, []);

  const act = useCallback((body: Record<string, unknown>) => {
    void run(() => expeditionApi.survival(socket, { ...body, reqId: makeOp() }), (r) => {
      setProfile(r.profile);
      for (const u of r.questUpdates) flash(u.textVi);
      if (r.messageVi) flash(r.messageVi);
    });
  }, [flash, run, setProfile, socket]);

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex(([id]) => id === tab) + step + TABS.length) % TABS.length][0];
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  if (!has || !s) {
    return (
      <div className="sv">
        <div className="sv-wait" role="status">
          <SurvivalIcon id="warmth" />
          <p>{failed ? 'Chưa nhóm được lửa. Kiểm tra kết nối rồi thử lại.' : 'Đang nhóm lửa trại…'}</p>
          {failed && <button type="button" className="sv-btn main" disabled={busy} onClick={sync}>Thử lại</button>}
        </div>
      </div>
    );
  }
  const props: TabProps = { profile, s, now, busy, act };
  return (
    <div className="sv" aria-busy={busy}>
      <div className="sv-top">
        <div className="sv-tabs" role="tablist" aria-label="Trại và sinh tồn" onKeyDown={onTabKey}>
          {TABS.map(([id, label, icon]) => (
            <button key={id} ref={(el) => { tabRefs.current[id] = el; }} type="button" role="tab" id={`sv-tab-${id}`} aria-selected={tab === id} aria-controls="sv-body" tabIndex={tab === id ? 0 : -1}
              className={`sv-tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}><SurvivalIcon id={icon} />{label}</button>
          ))}
        </div>
        <div className="sv-mini" aria-hidden="true">
          {GAUGES.map((id) => <span key={id} className={`t-${gaugeTier(s[id])}`}><SurvivalIcon id={id} />{Math.round(s[id])}</span>)}
          <span><SurvivalIcon id="ember" />{s.resources.ember ?? 0}</span>
        </div>
      </div>
      <div className="sv-body" id="sv-body" role="tabpanel" aria-labelledby={`sv-tab-${tab}`}>
        {tab === 'status' && <StatusTab {...props} goTo={setTab} />}
        {tab === 'cook' && <CookTab {...props} />}
        {tab === 'craft' && <CraftTab {...props} />}
        {tab === 'camp' && <CampTab {...props} />}
        {tab === 'bag' && <BagTab {...props} />}
      </div>
      <span className={`sv-busy ${busy ? 'on' : ''}`} role="status">{busy ? 'Đang xử lý…' : ''}</span>
    </div>
  );
}

/** Tên hiển thị của một thứ trong túi sinh tồn (nguyên liệu, món, đồ dùng). */
export function survivalItemName(id: string): string {
  return SURVIVAL_RESOURCES_BY_ID[id]?.nameVi ?? SURVIVAL_MEALS_BY_ID[id]?.nameVi ?? SURVIVAL_GOODS_BY_ID[id]?.nameVi ?? id;
}
