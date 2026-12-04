/**
 * Sổ Quái Vật (đợt 014): lưới mọi loài quái thường, xếp theo vùng, biến thể đứng cạnh loài gốc.
 *  - chưa gặp: bóng đen và "???";
 *  - đã gặp: hình, tên, nguyên tố, điểm yếu;
 *  - đã hạ: thêm tính chất, thói quen, 3 đòn và Tuyệt Kỹ, nơi xuất hiện, số lần đã hạ.
 *
 * Phần đầu file là hàm thuần (không React, không DOM) để test chạy thẳng trong node và để HUD trận,
 * bản đồ dùng chung: xếp loài, đọc sổ trong hồ sơ, đếm tiến độ, chọn icon tính chất.
 * Bàn phím: Tab hoặc phím mũi tên để đi giữa các ô, Home / End để về đầu / cuối. Ô đang đứng là ô đang xem.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import {
  ELEMENT_LABELS_VI,
  EXPEDITION_MONSTERS,
  EXPEDITION_MONSTERS_BY_ID,
  EXPEDITION_REALMS,
  EXPEDITION_REALMS_BY_ID,
  EXPEDITION_WILD_PACKS,
  EXPEDITION_ZONES,
  MONSTER_TRAITS,
  REALM_MONSTER_POOLS,
  isMonsterTraitId,
  mechanicOf,
  monsterAttackMoves,
  monsterSpecialMove,
  type ElementType,
  type EnemyMovePattern,
  type ExpeditionProfile,
  type MonsterDef,
  type MonsterTraitId,
  type MonsterTraitInfo,
  type RealmMapId,
} from '../../../shared/src';
import { FOE_MOVE_ATLAS, FOE_MOVE_LABEL_VI, foeIconPosition, foeMoveIconId } from './battle-hud-icons';
import { expeditionAssetUrl } from './store';
import './bestiary.css';

// ================================================================== màu và nhãn

export const ELEMENT_INK: Readonly<Record<ElementType, string>> = {
  Verdant: '#8fe0a2', Frost: '#a9dcff', Solar: '#ffd77a', Tide: '#7fd6e6', Pyre: '#ff9b6a', Astral: '#d4a8ff',
};

/** Màu riêng của từng tính chất: viền huy hiệu, chữ dự phòng, dấu trên bản đồ. */
export const TRAIT_COLORS: Readonly<Record<MonsterTraitId, string>> = {
  armored: '#9fb8d8',
  enraged: '#ff5a4a',
  splitter: '#7fe08a',
  volatile: '#ff9a3c',
  regen: '#b6f06a',
  thorny: '#c9a26a',
  swift: '#7fe6ff',
  leader: '#ffd45e',
  vampiric: '#e06aa8',
};

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const regionLabelVi = (mapId: RealmMapId): string => {
  const r = EXPEDITION_REALMS_BY_ID[mapId];
  return r ? `Vùng ${ROMAN[r.order] ?? r.order} · ${r.nameVi}` : mapId;
};

// ================================================================== icon tính chất

/** Atlas icon tính chất (`ui/trait-icons.json`, agent C vẽ): `{cell, columns, rows, positions: {traitId: [cột, hàng]}}`. */
export interface TraitAtlas { cell: number; columns: number; rows: number; positions: Record<string, readonly number[]> }
export const TRAIT_ICON_ATLAS = 'ui/trait-icons.png';
export const TRAIT_ICON_JSON = 'ui/trait-icons.json';

/** Chữ viết tắt khi chưa có icon: chữ cái đầu của mỗi tiếng trong tên ("Bọc Giáp" → "BG", "Đầu Đàn" → "ĐĐ"). */
export function traitAbbr(traitId: string): string {
  const name = isMonsterTraitId(traitId) ? MONSTER_TRAITS[traitId].nameVi : traitId;
  const letters = name.split(/[\s_-]+/).filter(Boolean).map((w) => w.normalize('NFC')[0]?.toUpperCase() ?? '');
  return letters.join('').slice(0, 2) || '?';
}

export type TraitIcon =
  | { kind: 'atlas'; col: number; row: number; columns: number; rows: number }
  | { kind: 'text'; text: string };

function validAtlas(a: unknown): a is TraitAtlas {
  const x = a as TraitAtlas | null;
  return Boolean(x && x.columns > 0 && x.rows > 0 && x.positions && typeof x.positions === 'object');
}

/** Ô atlas của tính chất; atlas chưa có, chưa nạp xong hay thiếu ô thì trả chữ viết tắt. */
export function traitIconOf(traitId: string, atlas?: TraitAtlas | null): TraitIcon {
  const slot = validAtlas(atlas) ? atlas.positions[traitId] : undefined;
  if (atlas && slot && slot.length >= 2) {
    const [col, row] = slot;
    if (Number.isInteger(col) && Number.isInteger(row) && col >= 0 && row >= 0 && col < atlas.columns && row < atlas.rows) {
      return { kind: 'atlas', col, row, columns: atlas.columns, rows: atlas.rows };
    }
  }
  return { kind: 'text', text: traitAbbr(traitId) };
}

/** Cỡ và vị trí nền CSS cho một ô atlas. */
export function atlasCss(icon: Extract<TraitIcon, { kind: 'atlas' }>): { backgroundSize: string; backgroundPosition: string } {
  const at = (i: number, n: number) => (n > 1 ? (i * 100) / (n - 1) : 0);
  return { backgroundSize: `${icon.columns * 100}% ${icon.rows * 100}%`, backgroundPosition: `${at(icon.col, icon.columns)}% ${at(icon.row, icon.rows)}%` };
}

// atlas nạp lúc chạy: ảnh và JSON do agent C xuất, chưa có thì mọi chỗ hiện chữ viết tắt
let traitAtlas: TraitAtlas | null | undefined;
let traitAtlasAsk: Promise<TraitAtlas | null> | undefined;
const traitAtlasWatchers = new Set<() => void>();

/** Atlas đã nạp (null nếu không có). Lần đầu gọi thì nạp ngầm. */
export function traitAtlasNow(): TraitAtlas | null {
  if (traitAtlas === undefined) void loadTraitAtlas();
  return traitAtlas ?? null;
}

export function loadTraitAtlas(): Promise<TraitAtlas | null> {
  if (traitAtlas !== undefined) return Promise.resolve(traitAtlas);
  traitAtlasAsk ??= (async () => {
    try {
      if (typeof fetch !== 'function') throw new Error('no fetch');
      const res = await fetch(expeditionAssetUrl(TRAIT_ICON_JSON));
      const json: unknown = res.ok ? await res.json() : null;
      traitAtlas = validAtlas(json) ? json : null;
    } catch {
      traitAtlas = null;
    }
    traitAtlasWatchers.forEach((f) => f());
    return traitAtlas;
  })();
  return traitAtlasAsk;
}

/** Atlas icon tính chất cho component React: vẽ lại khi nạp xong. */
export function useTraitAtlas(): TraitAtlas | null {
  const [atlas, setAtlas] = useState<TraitAtlas | null>(() => traitAtlas ?? null);
  useEffect(() => {
    const on = () => setAtlas(traitAtlas ?? null);
    traitAtlasWatchers.add(on);
    void loadTraitAtlas().then(on);
    return () => { traitAtlasWatchers.delete(on); };
  }, []);
  return atlas;
}

const traitAtlasImage = `url("${expeditionAssetUrl(TRAIT_ICON_ATLAS)}")`;

/** Icon một tính chất: ô atlas, hoặc chữ viết tắt trên nền màu của tính chất. */
export function TraitGlyph({ traitId, atlas, className }: { traitId: MonsterTraitId; atlas: TraitAtlas | null; className?: string }) {
  const icon = traitIconOf(traitId, atlas);
  const style = { ['--tc' as string]: TRAIT_COLORS[traitId] } as CSSProperties;
  if (icon.kind === 'atlas') {
    return <i className={`bx-trait-icon ${className ?? ''}`} aria-hidden="true" data-trait={traitId} style={{ ...style, backgroundImage: traitAtlasImage, ...atlasCss(icon) }} />;
  }
  return <i className={`bx-trait-icon text ${className ?? ''}`} aria-hidden="true" data-trait={traitId} style={style}>{icon.text}</i>;
}

// ================================================================== sổ trong hồ sơ

export type BestiaryState = 'unknown' | 'seen' | 'defeated';
export interface BestiaryRecord { seen: boolean; defeated: number }

type RawEntry = { seen?: unknown; defeated?: unknown };
const countOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : v === true ? 1 : 0);

/** Một dòng của `profile.bestiary` (agent R lưu ở máy chủ). Đã hạ thì coi như đã gặp. */
export function bestiaryRecord(profile: Pick<ExpeditionProfile, 'playerId'> | null | undefined, monsterId: string): BestiaryRecord {
  const book = (profile as { bestiary?: Record<string, RawEntry | undefined> } | null | undefined)?.bestiary;
  const raw = book && typeof book === 'object' ? book[monsterId] : undefined;
  const defeated = countOf(raw?.defeated);
  return { seen: defeated > 0 || countOf(raw?.seen) > 0, defeated };
}

export function bestiaryStateOf(rec: BestiaryRecord): BestiaryState {
  return rec.defeated > 0 ? 'defeated' : rec.seen ? 'seen' : 'unknown';
}

export interface BestiaryProgress { seen: number; defeated: number; total: number }

/** "Đã gặp X/57, đã hạ Y/57": chỉ đếm loài có trong danh sách, bỏ id lạ trong sổ. */
export function bestiaryProgress(profile: Pick<ExpeditionProfile, 'playerId'> | null | undefined): BestiaryProgress {
  let seen = 0, defeated = 0;
  for (const m of EXPEDITION_MONSTERS) {
    const r = bestiaryRecord(profile, m.monsterId);
    if (r.seen) seen++;
    if (r.defeated > 0) defeated++;
  }
  return { seen, defeated, total: EXPEDITION_MONSTERS.length };
}

// ================================================================== xếp loài theo vùng

export interface MonsterPlace { mapId: RealmMapId; regionVi: string; zonesVi: string[]; onRegionMap: boolean }

let placesCache: Map<string, Map<RealmMapId, { zones: Set<string>; main: boolean }>> | undefined;
function placeIndex() {
  if (placesCache) return placesCache;
  const out = new Map<string, Map<RealmMapId, { zones: Set<string>; main: boolean }>>();
  const add = (id: string, mapId: RealmMapId, zoneId?: string) => {
    let byMap = out.get(id);
    if (!byMap) out.set(id, byMap = new Map());
    let at = byMap.get(mapId);
    if (!at) byMap.set(mapId, at = { zones: new Set(), main: false });
    if (zoneId) at.zones.add(zoneId);
    else at.main = true;
  };
  for (const p of EXPEDITION_WILD_PACKS) if (!p.championUnitIds) for (const id of p.monsterIds) add(id, p.mapId, p.zoneId);
  // lính hộ vệ của Gác Cổng lấy từ cùng danh sách vùng
  for (const [mapId, ids] of Object.entries(REALM_MONSTER_POOLS) as [RealmMapId, readonly string[]][]) for (const id of ids) add(id, mapId);
  placesCache = out;
  return out;
}

const realmOrder = (mapId: RealmMapId) => EXPEDITION_REALMS_BY_ID[mapId]?.order ?? 99;

/** Nơi một loài xuất hiện: từng vùng (theo thứ tự vùng) và các khu con trong vùng đó. */
export function monsterPlaces(monsterId: string): MonsterPlace[] {
  const byMap = placeIndex().get(monsterId);
  if (!byMap) return [];
  return [...byMap.entries()]
    .sort(([a], [b]) => realmOrder(a) - realmOrder(b))
    .map(([mapId, at]) => ({
      mapId,
      regionVi: regionLabelVi(mapId),
      zonesVi: [...at.zones].map((z) => EXPEDITION_ZONES.find((x) => x.zoneId === z)?.nameVi ?? z).sort((a, b) => a.localeCompare(b, 'vi')),
      onRegionMap: at.main,
    }));
}

/** Vùng "nhà" của một loài: vùng sớm nhất có nó. Không có ở đâu thì undefined. */
export function monsterHomeMap(monsterId: string): RealmMapId | undefined {
  return monsterPlaces(monsterId)[0]?.mapId;
}

export interface BestiaryFamily { baseId: string; ids: string[] }
export interface BestiarySection { key: RealmMapId | 'other'; titleVi: string; families: BestiaryFamily[]; ids: string[] }

/**
 * Lưới của Sổ: mỗi vùng một mục, theo thứ tự vùng. Một "họ" = loài gốc rồi tới các biến thể của nó (theo vùng của biến thể),
 * nằm ở vùng nhà của loài gốc. Loài chưa có chỗ xuất hiện nào nằm ở mục "Nơi khác" cuối cùng.
 */
export function bestiarySections(): BestiarySection[] {
  const families = new Map<string, BestiaryFamily>();
  const roots: MonsterDef[] = [];
  for (const m of EXPEDITION_MONSTERS) {
    if (m.baseId && EXPEDITION_MONSTERS_BY_ID[m.baseId] && !EXPEDITION_MONSTERS_BY_ID[m.baseId].baseId) continue;
    roots.push(m);
    families.set(m.monsterId, { baseId: m.monsterId, ids: [m.monsterId] });
  }
  const variants = EXPEDITION_MONSTERS.filter((m) => !families.has(m.monsterId));
  const variantOrder = (id: string) => { const home = monsterHomeMap(id); return home ? realmOrder(home) : 99; };
  for (const v of [...variants].sort((a, b) => variantOrder(a.monsterId) - variantOrder(b.monsterId))) families.get(v.baseId!)!.ids.push(v.monsterId);

  const sections: BestiarySection[] = [...EXPEDITION_REALMS]
    .sort((a, b) => a.order - b.order)
    .map((r) => ({ key: r.mapId, titleVi: regionLabelVi(r.mapId), families: [], ids: [] }));
  const other: BestiarySection = { key: 'other', titleVi: 'Nơi khác', families: [], ids: [] };
  for (const root of roots) {
    const fam = families.get(root.monsterId)!;
    // loài gốc không ở đâu cả (hiếm) thì theo vùng của biến thể đầu tiên
    const home = monsterHomeMap(root.monsterId) ?? fam.ids.map(monsterHomeMap).find(Boolean);
    const sec = sections.find((s) => s.key === home) ?? other;
    sec.families.push(fam);
    sec.ids.push(...fam.ids);
  }
  return [...sections, other].filter((s) => s.families.length > 0);
}

// ================================================================== xem một loài

export interface BestiaryMove { moveId: string; nameVi: string; tellVi: string; icon: string; kindVi: string; special: boolean }
export interface BestiaryView {
  monsterId: string;
  state: BestiaryState;
  /** "???" khi chưa gặp */
  nameVi: string;
  variant: boolean;
  /** tên loài gốc (biến thể đã gặp) */
  baseNameVi?: string;
  element?: ElementType;
  weakness?: ElementType;
  defeated: number;
  /** chỉ có khi đã hạ */
  traits: MonsterTraitInfo[];
  habit?: { nameVi: string; descVi: string; counterVi: string };
  moves: BestiaryMove[];
  places: MonsterPlace[];
  /** ảnh di chuyển 8 hướng (hàng đầu là đi xuống) */
  sheet: string;
}

export const monsterSheetPath = (monsterId: string): string => {
  const m = EXPEDITION_MONSTERS_BY_ID[monsterId];
  return `units/${m?.dir ?? 'monsters'}/${monsterId}-movement8.png`;
};

function asMove(m: EnemyMovePattern, special: boolean): BestiaryMove {
  const icon = special ? (m.targetScope === 'all' ? 'special_aoe' : 'special') : foeMoveIconId(m);
  return {
    moveId: m.moveId, nameVi: m.nameVi, tellVi: (m.telegraphVi ?? '').replace(/\s*Bấm W để phản!?$/, ' Bấm W để phản.').trim(),
    icon, kindVi: special ? 'Tuyệt Kỹ' : FOE_MOVE_LABEL_VI[icon] ?? FOE_MOVE_LABEL_VI.unknown, special,
  };
}

/** Ba đòn thường và Tuyệt Kỹ của một loài (giống hệt trong trận). */
export function bestiaryMoves(monsterId: string): BestiaryMove[] {
  const def = EXPEDITION_MONSTERS_BY_ID[monsterId];
  if (!def) return [];
  const actor = { templateId: monsterId, aiStyle: def.style, nameVi: def.nameVi };
  try {
    return [...monsterAttackMoves(actor).slice(0, 3).map((m) => asMove(m, false)), asMove(monsterSpecialMove(actor), true)];
  } catch {
    return [];
  }
}

/** Tính chất cố định của loài (biến thể), đã lọc id lạ. */
export function speciesTraits(monsterId: string): MonsterTraitId[] {
  return (EXPEDITION_MONSTERS_BY_ID[monsterId]?.traits ?? []).filter(isMonsterTraitId);
}

/** Thông tin hiện được của một loài, theo mức đã biết. Chưa gặp thì không lộ gì ngoài bóng đen. */
export function bestiaryView(profile: Pick<ExpeditionProfile, 'playerId'> | null | undefined, monsterId: string): BestiaryView {
  const def = EXPEDITION_MONSTERS_BY_ID[monsterId];
  const rec = bestiaryRecord(profile, monsterId);
  const state = def ? bestiaryStateOf(rec) : 'unknown';
  const base: BestiaryView = {
    monsterId, state, nameVi: '???', variant: Boolean(def?.baseId), defeated: 0, traits: [], moves: [], places: [], sheet: monsterSheetPath(monsterId),
  };
  if (!def || state === 'unknown') return base;
  const seen: BestiaryView = {
    ...base, nameVi: def.nameVi, element: def.element, weakness: def.weakness, defeated: rec.defeated,
    baseNameVi: def.baseId ? EXPEDITION_MONSTERS_BY_ID[def.baseId]?.nameVi : undefined,
  };
  if (state !== 'defeated') return seen;
  const mech = mechanicOf({ templateId: monsterId, side: 'enemy' });
  return {
    ...seen,
    traits: speciesTraits(monsterId).map((t) => MONSTER_TRAITS[t]),
    habit: mech?.nameVi ? { nameVi: mech.nameVi, descVi: mech.descVi ?? '', counterVi: mech.counterVi ?? '' } : undefined,
    moves: bestiaryMoves(monsterId),
    places: monsterPlaces(monsterId),
  };
}

// ================================================================== giao diện

// ------------------------------------------------------------------ khung hình: phóng vừa con quái

/** Vùng vẽ trong một ô của sheet (px của ô): góc trên trái và cạnh hình vuông. */
export interface FrameFit { cell: number; x: number; y: number; size: number }

/**
 * Ô vuông vừa khít con quái (hộp bao các khung của hàng đầu), chừa lề nhỏ, chân sát đáy.
 * Không phóng quá 2 lần để loài nhỏ vẫn trông nhỏ hơn loài to. Không đo được thì lấy cả ô.
 */
export function fitFrame(box: { x0: number; y0: number; x1: number; y1: number } | null | undefined, cell: number): FrameFit {
  if (!box || !(box.x1 > box.x0) || !(box.y1 > box.y0) || !(cell > 0)) return { cell, x: 0, y: 0, size: cell };
  const pad = Math.round(cell * 0.06);
  const size = Math.round(Math.min(cell, Math.max(cell / 2, Math.max(box.x1 - box.x0, box.y1 - box.y0) + pad * 2)));
  const clampTo = (v: number) => Math.max(0, Math.min(cell - size, Math.round(v)));
  return { cell, x: clampTo((box.x0 + box.x1) / 2 - size / 2), y: clampTo(Math.min(cell, box.y1 + pad) - size), size };
}

const fits = new Map<string, FrameFit>();
/** Đo hộp bao hàng đầu của sheet 6 cột. Ảnh khác nguồn hay trình duyệt chặn đọc px thì trả cả ô. */
function measureFit(img: HTMLImageElement): FrameFit | undefined {
  const cell = Math.floor(img.naturalWidth / 6);
  if (!(cell > 0)) return undefined;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = cell * 6;
    canvas.height = cell;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) return fitFrame(null, cell);
    g.drawImage(img, 0, 0, cell * 6, cell, 0, 0, cell * 6, cell);
    const { data } = g.getImageData(0, 0, cell * 6, cell);
    let x0 = cell, y0 = cell, x1 = 0, y1 = 0;
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell * 6; x++) {
        if (data[(y * cell * 6 + x) * 4 + 3] < 24) continue;
        const lx = x % cell;
        if (lx < x0) x0 = lx;
        if (lx + 1 > x1) x1 = lx + 1;
        if (y < y0) y0 = y;
        if (y + 1 > y1) y1 = y + 1;
      }
    }
    return fitFrame(x1 > x0 ? { x0, y0, x1, y1 } : null, cell);
  } catch {
    return fitFrame(null, cell);
  }
}

const fitStyle = (f: FrameFit): CSSProperties => ({
  width: `${(600 * f.cell) / f.size}%`, height: `${(800 * f.cell) / f.size}%`, left: `${(-100 * f.x) / f.size}%`, top: `${(-100 * f.y) / f.size}%`,
});

/** Một khung đứng từ sheet di chuyển 8 hướng (hàng 0 = đi xuống), phóng vừa con quái. Thiếu ảnh thì hiện chữ cái đầu. */
function MonsterFrame({ monsterId, sheet, dark, walk, className }: { monsterId: string; sheet: string; dark: boolean; walk?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false);
  const [fit, setFit] = useState<FrameFit | undefined>(() => fits.get(sheet));
  useEffect(() => { setFailed(false); setFit(fits.get(sheet)); }, [sheet]);
  const def = EXPEDITION_MONSTERS_BY_ID[monsterId];
  const onLoad = (img: HTMLImageElement) => {
    const f = fits.get(sheet) ?? measureFit(img);
    if (!f) return;
    fits.set(sheet, f);
    setFit(f);
  };
  return (
    <span className={`bx-frame ${dark ? 'dark' : ''} ${walk ? 'walk' : ''} ${className ?? ''}`} aria-hidden="true">
      {failed
        ? <b className="bx-frame-miss">{dark ? '?' : (def?.nameVi ?? monsterId).slice(0, 1)}</b>
        : <img src={expeditionAssetUrl(sheet)} alt="" draggable={false} style={fit ? fitStyle(fit) : undefined}
            onLoad={(e) => onLoad(e.currentTarget)} onError={() => setFailed(true)} />}
    </span>
  );
}

const foeAtlasImage = `url("${expeditionAssetUrl(FOE_MOVE_ATLAS)}")`;
function MoveIcon({ id }: { id: string }) {
  return <i className="bx-move-icon" aria-hidden="true" data-icon={id} style={{ backgroundImage: foeAtlasImage, ...foeIconPosition(id) }} />;
}

function ElementChip({ el, prefix }: { el: ElementType; prefix?: string }) {
  return <span className="bx-el" style={{ ['--c' as string]: ELEMENT_INK[el] } as CSSProperties}><i />{prefix}{ELEMENT_LABELS_VI[el]}</span>;
}

function Meter({ label, value, total, kind }: { label: string; value: number; total: number; kind: 'seen' | 'defeated' }) {
  const k = total > 0 ? value / total : 0;
  return (
    <div className={`bx-meter ${kind}`} role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-label={`${label} ${value}/${total}`}>
      <span>{label} <b>{value}</b>/{total}</span>
      <i><em style={{ width: `${k * 100}%` }} /></i>
    </div>
  );
}

const STATE_VI: Readonly<Record<BestiaryState, string>> = { unknown: 'Chưa gặp', seen: 'Đã gặp', defeated: 'Đã hạ' };

/** Trang Sổ Quái Vật. Điều phối gắn vào menu: `<BestiaryPage profile={profile} />` trong `PageShell`. */
export function BestiaryPage({ profile }: { profile: ExpeditionProfile }) {
  const sections = useMemo(() => bestiarySections(), []);
  const progress = useMemo(() => bestiaryProgress(profile), [profile]);
  const order = useMemo(() => sections.flatMap((s) => s.ids), [sections]);
  const firstSeen = order.find((id) => bestiaryRecord(profile, id).seen);
  const [picked, setPicked] = useState<string>(() => firstSeen ?? order[0] ?? '');
  const view = useMemo(() => bestiaryView(profile, picked), [profile, picked]);
  const atlas = useTraitAtlas();
  const gridRef = useRef<HTMLDivElement>(null);
  const empty = progress.seen === 0;

  // phím mũi tên: trái / phải theo thứ tự, lên / xuống sang hàng kế (ô gần nhất theo chiều ngang)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cards = [...(gridRef.current?.querySelectorAll<HTMLButtonElement>('button.bx-card') ?? [])];
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight') next = Math.min(cards.length - 1, at + 1);
    else if (e.key === 'ArrowLeft') next = Math.max(0, at - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = cards.length - 1;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const down = e.key === 'ArrowDown';
      const me = cards[at].getBoundingClientRect();
      const cx = me.left + me.width / 2;
      let best = Infinity;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const dy = down ? r.top - me.bottom : me.top - r.bottom;
        if (dy < -2) return;
        const score = dy * 4 + Math.abs(r.left + r.width / 2 - cx);
        if (score < best) { best = score; next = i; }
      });
    } else return;
    e.preventDefault();
    if (next >= 0 && next !== at) cards[next].focus();
  };

  return (
    <div className="bx">
      <header className="bx-head">
        <Meter label="Đã gặp" value={progress.seen} total={progress.total} kind="seen" />
        <Meter label="Đã hạ" value={progress.defeated} total={progress.total} kind="defeated" />
        <ul className="bx-legend" aria-label="Chú thích">
          <li className="unknown">Chưa gặp</li>
          <li className="seen">Đã gặp</li>
          <li className="defeated">Đã hạ</li>
          <li className="var">Biến thể</li>
        </ul>
      </header>
      <div className="bx-cols">
        <div className="bx-grid" ref={gridRef} onKeyDown={onKey}>
          {sections.map((sec) => {
            const seenHere = sec.ids.filter((id) => bestiaryRecord(profile, id).seen).length;
            return (
              <section key={sec.key} className="bx-sec" aria-label={sec.titleVi}>
                <h3>{sec.titleVi}<small>{seenHere}/{sec.ids.length}</small></h3>
                <div className="bx-sec-grid">
                  {sec.families.map((fam) => (
                    <div key={fam.baseId} className={`bx-fam ${fam.ids.length > 1 ? 'has-var' : ''}`}>
                      {fam.ids.map((id) => {
                        const rec = bestiaryRecord(profile, id);
                        const st = bestiaryStateOf(rec);
                        const def = EXPEDITION_MONSTERS_BY_ID[id];
                        const name = st === 'unknown' ? '???' : def.nameVi;
                        return (
                          <button key={id} type="button" className={`bx-card ${st} ${def.baseId ? 'var' : ''}`} aria-pressed={id === picked}
                            aria-label={`${name}${def.baseId ? ', biến thể' : ''}. ${STATE_VI[st]}${rec.defeated > 0 ? ` ${rec.defeated} lần` : ''}.`}
                            onClick={() => setPicked(id)} onFocus={() => setPicked(id)}>
                            <MonsterFrame monsterId={id} sheet={monsterSheetPath(id)} dark={st === 'unknown'} />
                            <span className="bx-card-name">{name}</span>
                            {st !== 'unknown' && <i className="bx-card-el" style={{ background: ELEMENT_INK[def.element] }} title={ELEMENT_LABELS_VI[def.element]} />}
                            {def.baseId && <em className="bx-card-var">Biến thể</em>}
                            {st === 'defeated' && <em className="bx-card-count">×{rec.defeated > 999 ? '999+' : rec.defeated}</em>}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        {empty
          ? (
            <aside className="bx-detail bx-empty" aria-live="polite">
              <span className="bx-empty-mark" aria-hidden="true">?</span>
              <h2>Sổ còn trống</h2>
              <p>Chưa gặp loài quái nào. Đánh một đàn quái trên bản đồ, tên nó sẽ được ghi vào đây.</p>
              <p className="bx-dim">Có {progress.total} loài để tìm, kể cả các biến thể hiếm.</p>
            </aside>
          )
          : <Detail view={view} atlas={atlas} />}
      </div>
    </div>
  );
}

function Detail({ view: v, atlas }: { view: BestiaryView; atlas: TraitAtlas | null }) {
  return (
    <aside className={`bx-detail ${v.state}`} aria-live="polite" key={v.monsterId}>
      <div className="bx-hero">
        <MonsterFrame monsterId={v.monsterId} sheet={v.sheet} dark={v.state === 'unknown'} walk={v.state !== 'unknown'} className="big" />
        <div className="bx-hero-text">
          <small className={`bx-state ${v.state}`}>{STATE_VI[v.state]}{v.state === 'defeated' && ` · ${v.defeated} lần`}</small>
          <h2>{v.nameVi}</h2>
          {v.variant && <p className="bx-var-of">{v.baseNameVi ? <>Biến thể của <b>{v.baseNameVi}</b></> : 'Biến thể'}</p>}
          {v.element && v.weakness && (
            <p className="bx-els"><ElementChip el={v.element} /><ElementChip el={v.weakness} prefix="Yếu " /></p>
          )}
        </div>
      </div>
      {v.state === 'unknown' && <p className="bx-dim">Chưa gặp loài này. Gặp nó trong trận để biết tên.</p>}
      {v.state === 'seen' && <p className="bx-dim">Hạ một con để biết tính chất, đòn đánh và nơi ở của nó.</p>}
      {v.state === 'defeated' && (
        <>
          {v.traits.length > 0 && (
            <section className="bx-block">
              <h4>Tính chất</h4>
              {v.traits.map((t) => (
                <div key={t.traitId} className="bx-trait" style={{ ['--tc' as string]: TRAIT_COLORS[t.traitId] } as CSSProperties}>
                  <TraitGlyph traitId={t.traitId} atlas={atlas} />
                  <div><b>{t.nameVi}</b><p>{t.descVi}</p><p className="bx-counter">Cách xử lý: {t.counterVi}</p></div>
                </div>
              ))}
            </section>
          )}
          {v.habit && (
            <section className="bx-block">
              <h4>Thói quen</h4>
              <div className="bx-habit"><b>{v.habit.nameVi}</b><p>{v.habit.descVi}</p>{v.habit.counterVi && <p className="bx-counter">Cách xử lý: {v.habit.counterVi}</p>}</div>
            </section>
          )}
          {v.moves.length > 0 && (
            <section className="bx-block">
              <h4>Đòn đánh</h4>
              <ul className="bx-moves">
                {v.moves.map((m) => (
                  <li key={m.moveId} className={m.special ? 'special' : ''}>
                    <MoveIcon id={m.icon} />
                    <div><b>{m.nameVi}</b><small>{m.kindVi}</small>{m.tellVi && <p>{m.tellVi}</p>}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="bx-block">
            <h4>Nơi xuất hiện</h4>
            {v.places.length
              ? <ul className="bx-places">{v.places.map((p) => <li key={p.mapId}><b>{p.regionVi}</b>{p.zonesVi.length > 0 && <small>{p.onRegionMap ? 'Ngoài trời, ' : ''}{p.zonesVi.join(', ')}</small>}</li>)}</ul>
              : <p className="bx-dim">Chưa rõ.</p>}
          </section>
        </>
      )}
    </aside>
  );
}
