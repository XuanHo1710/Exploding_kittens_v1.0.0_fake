/**
 * Cây kỹ năng dạng sơ đồ: kỹ năng (đòn thường, chủ động, tuyệt kỹ, nội tại, kỹ năng phụ) và các nút cường hóa
 * nối với nhau bằng đường sáng. Gốc là đòn thường; ba làn A / B / C chạy qua 6 tầng; kỹ năng treo phía trên làn,
 * nối vào tầng cường hóa của chính nó; kỹ năng phụ xếp thành chuỗi phía dưới theo cấp mở khóa.
 * Mỗi nút cường hóa có icon vẽ riêng (atlas ui/tree-icons.png, tools/expedition/export_tree_icons.py):
 * khung đổi màu theo tầng, nền ánh màu theo nhánh. Giao diện nằm trong skill-tree.css.
 * Bàn phím: Tab hoặc phím mũi tên để đi giữa các nút, Enter để chọn.
 */

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Socket } from 'socket.io-client';
import treeAtlas from '../../../database-astral-expedition/ui/tree-icons.json';
import {
  ELEMENT_LABELS_VI,
  EXPEDITION_HEROES_BY_ID,
  EXPEDITION_SKILLS_BY_ID,
  EXPEDITION_SKILL_TREES,
  EXP_BALANCE,
  canUnlockTreeNode,
  configuredSkillIds,
  heroCombatSkillIds,
  skillLevelCap,
  skillUnlockLevel,
  skillUpgradeCost,
  treeNodeCost,
  treeNodeReqLevel,
  treePointsUnspent,
  unlockedSkillIds,
  type ExpeditionProfile,
} from './shared';
import { expeditionApi } from './rpc';
import { SkillGlyph } from './menu-ui';
import { expeditionAssetUrl } from './store';
import './skill-tree.css';

type RunFn = <T>(fn: () => Promise<T>, onOk?: (r: T) => void) => Promise<void>;
type Branch = 'R' | 'A' | 'B' | 'C';

const GX = 150; // khoảng cách cột (đơn vị sơ đồ; 10 đơn vị = 1cqh)
const GY = 106;
const PAD = 60;
const LANE_ROW = { A: 2, C: 3, B: 4, R: 3 } as const;
const BAND_W = 124; // dải nền của mỗi tầng
const BAND_BOTTOM = PAD + 4.62 * GY;
const LANE_LABEL_X = PAD + 6 * GX + 50;
const LANE_LABEL_W = 132;

const TIER_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const BRANCH_INFO: Readonly<Record<Branch, { name: string; hint: string }>> = {
  R: { name: 'Gốc', hint: 'Mở đầu cây' },
  A: { name: 'Nhánh Công', hint: 'Đánh mạnh hơn' },
  B: { name: 'Nhánh Mưu', hint: 'Ít AP, thêm hiệu ứng, trâu hơn' },
  C: { name: 'Nhánh Kỹ', hint: 'Lối đánh riêng, nhanh nhẹn' },
};

const treeIconSlots = treeAtlas.positions as Readonly<Record<string, number[]>>;
const treeIconImage = `url("${expeditionAssetUrl('ui/tree-icons.png')}")`;

/** Icon vẽ riêng của một nút cường hóa; thiếu trong atlas thì hiện ký tự dự phòng. */
export function TreeIcon({ nodeId, fallback }: { nodeId: string; fallback?: string }) {
  const slot = treeIconSlots[nodeId];
  if (!slot) return <i className="st-fallback" aria-hidden="true">{fallback}</i>;
  const [column, row] = slot;
  return <span className="st-icon" aria-hidden="true" data-node-id={nodeId} style={{
    backgroundImage: treeIconImage,
    backgroundSize: `${treeAtlas.columns * 100}% ${treeAtlas.rows * 100}%`,
    backgroundPosition: `${column * 100 / (treeAtlas.columns - 1)}% ${row * 100 / (treeAtlas.rows - 1)}%`,
  }} />;
}

interface GNode {
  key: string;
  kind: 'skill' | 'mod';
  id: string;
  x: number;
  y: number;
  state: 'owned' | 'ready' | 'locked';
  badge?: string;
  size: 'root' | 'skill' | 'mod';
  tier?: number;
  branch?: Branch;
}

interface GEdge {
  a: string;
  b: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dashed: boolean;
  /** on: hai đầu đã mở; next: đầu kia mở được ngay; off: còn khóa */
  state: 'on' | 'next' | 'off';
  branch: Branch;
}

const pos = (col: number, row: number) => ({ x: PAD + col * GX, y: PAD + row * GY });
const cq = (v: number) => `${v / 10}cqh`;
const STATE_VI = { owned: 'Đã mở', ready: 'Mở được', locked: 'Đang khóa' } as const;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function SkillTreeGraph({ profile, heroId, socket, run, setProfile, busy }: {
  profile: ExpeditionProfile;
  heroId: string;
  socket: Socket | null;
  run: RunFn;
  setProfile: (p: ExpeditionProfile) => void;
  busy: boolean;
}) {
  const def = EXPEDITION_HEROES_BY_ID[heroId];
  const inst = profile.heroes[heroId];
  const tree = EXPEDITION_SKILL_TREES[heroId] ?? [];
  const learned = unlockedSkillIds(def, inst.level);
  const combat = heroCombatSkillIds(def);
  const equipped = configuredSkillIds(def, inst, learned);
  const owned = new Set(inst.treeNodes ?? []);
  const sp = treePointsUnspent(inst);
  const gridRef = useRef<HTMLDivElement>(null);

  const { nodes, edges, width, height } = useMemo(() => {
    const out: GNode[] = [];
    const at: Record<string, { x: number; y: number }> = {};
    const skillNode = (sid: string, col: number, row: number, size: GNode['size'] = 'skill') => {
      const p = pos(col, row);
      const ok = learned.includes(sid);
      out.push({ key: `s:${sid}`, kind: 'skill', id: sid, ...p, size, state: ok ? 'owned' : 'locked', badge: ok ? undefined : `Cấp ${skillUnlockLevel(def, sid)}` });
      at[`s:${sid}`] = p;
    };
    const [basic, a1, a2, ult, passive] = def.skillIds;
    skillNode(basic, 0, 3, 'root');
    skillNode(a1, 2, 0.55);
    skillNode(a2, 3, 0.55);
    skillNode(ult, 5, 0.55);
    skillNode(passive, 6.2, 0.55);
    const extras = combat.slice(3).sort((x, y) => skillUnlockLevel(def, x) - skillUnlockLevel(def, y));
    extras.forEach((sid, i) => skillNode(sid, 1.2 + i * 1.35, 5.6));
    for (const n of tree) {
      const col = n.tier === 1 ? 1 : n.tier;
      const p = pos(col, LANE_ROW[n.branch]);
      const mine = owned.has(n.nodeId);
      const ready = !mine && canUnlockTreeNode(inst, n.nodeId).ok;
      const req = treeNodeReqLevel(inst, n);
      out.push({
        key: `m:${n.nodeId}`, kind: 'mod', id: n.nodeId, ...p, size: 'mod', tier: n.tier, branch: n.branch,
        state: mine ? 'owned' : ready ? 'ready' : 'locked',
        badge: mine ? undefined : !ready && inst.level < req ? `Cấp ${req}` : `${treeNodeCost(inst, n)} điểm`,
      });
      at[`m:${n.nodeId}`] = p;
    }
    const stateOf = (k: string) => out.find((n) => n.key === k)?.state;
    const branchOf = (k: string): Branch => out.find((n) => n.key === k)?.branch ?? 'R';
    const e: { a: string; b: string; dashed: boolean }[] = [];
    const link = (a: string, b: string, dashed = false) => { if (at[a] && at[b]) e.push({ a, b, dashed }); };
    const m = (t: number, br: string) => `m:${heroId}:t${t}${br}`;
    link(`s:${basic}`, m(1, 'R'));
    for (const br of ['A', 'B', 'C']) {
      link(m(1, 'R'), m(2, br));
      for (let t = 2; t < 6; t++) link(m(t, br), m(t + 1, br));
    }
    link(`s:${a1}`, m(2, 'A'), true);
    link(`s:${a2}`, m(3, 'A'), true);
    link(`s:${ult}`, m(5, 'A'), true);
    link(`s:${passive}`, m(6, 'A'), true);
    link(`s:${a1}`, `s:${a2}`, true);
    let prev = `s:${basic}`;
    for (const sid of extras) { link(prev, `s:${sid}`); prev = `s:${sid}`; }
    const edgesOut: GEdge[] = e.map((ed) => {
      const sa = stateOf(ed.a);
      const sb = stateOf(ed.b);
      return {
        ...ed, x1: at[ed.a].x, y1: at[ed.a].y, x2: at[ed.b].x, y2: at[ed.b].y, branch: branchOf(ed.b),
        state: sa === 'owned' && sb === 'owned' ? 'on' : sa === 'owned' && sb === 'ready' ? 'next' : 'off',
      };
    });
    const maxX = Math.max(Math.max(...out.map((n) => n.x)) + PAD, LANE_LABEL_X + LANE_LABEL_W);
    const maxY = Math.max(...out.map((n) => n.y)) + PAD;
    return { nodes: out, edges: edgesOut, width: maxX, height: maxY };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroId, inst.level, inst.treeNodes, tree]);

  const [sel, setSel] = useState<string>(`m:${heroId}:t1R`);
  // đổi Anh Hùng thì nút đang chọn của người cũ không còn: quay về gốc cây
  const selKey = nodes.some((n) => n.key === sel) ? sel : `m:${heroId}:t1R`;
  const selected = nodes.find((n) => n.key === selKey) ?? nodes[0];
  const tierLevels = EXP_BALANCE.skillTree.tierLevels;
  const ownedTiers = new Set(tree.filter((n) => owned.has(n.nodeId)).map((n) => n.tier));
  const readyCount = nodes.filter((n) => n.kind === 'mod' && n.state === 'ready').length;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = ARROWS[e.key];
    const cur = selected;
    if (!dir || !cur) return;
    let best: GNode | undefined;
    let bestScore = Infinity;
    for (const n of nodes) {
      if (n === cur) continue;
      const dx = n.x - cur.x;
      const dy = n.y - cur.y;
      const along = dx * dir[0] + dy * dir[1];
      if (along <= 4) continue;
      const score = along + Math.abs(dx * dir[1] - dy * dir[0]) * 2.2;
      if (score < bestScore) { best = n; bestScore = score; }
    }
    if (!best) return;
    e.preventDefault();
    e.stopPropagation();
    gridRef.current?.querySelector<HTMLElement>(`[data-key="${best.key}"]`)?.focus();
  };

  return (
    <div className="ui-tg-wrap st-tree">
      <header className="ui-tg-head st-head">
        <h2>Cây kỹ năng</h2>
        <span className={`ui-tg-sp st-sp ${sp > 0 ? 'has' : ''}`}><b>{sp}</b> điểm kỹ năng</span>
        <ul className="st-legend" aria-label="Chú thích">
          <li className="owned">Đã mở</li>
          <li className="ready">Mở được{readyCount ? ` (${readyCount})` : ''}</li>
          <li className="locked">Đang khóa</li>
        </ul>
      </header>
      <div ref={gridRef} className="ui-tg st-grid" style={{ width: cq(width), height: cq(height) }} onKeyDown={onKey}>
        {TIER_ROMAN.map((roman, i) => {
          const tier = i + 1;
          const x = PAD + (tier === 1 ? 1 : tier) * GX;
          const reach = inst.level >= (tierLevels[i] ?? 1);
          return (
            <div key={roman} className={`st-band t${tier} ${reach ? 'reach' : 'shut'} ${ownedTiers.has(tier) ? 'held' : ''}`}
              style={{ left: cq(x), top: cq(6), width: cq(BAND_W), height: cq(BAND_BOTTOM - 6) }}>
              <b>Tầng {roman}</b>
              <small>{reach ? `Cấp ${tierLevels[i]}` : `Mở ở cấp ${tierLevels[i]}`}</small>
            </div>
          );
        })}
        {(['A', 'C', 'B'] as const).map((br) => (
          <div key={br} className={`st-lane br-${br}`} style={{ left: cq(LANE_LABEL_X), top: cq(PAD + LANE_ROW[br] * GY), width: cq(LANE_LABEL_W) }}>
            <b>{BRANCH_INFO[br].name}</b>
            <small>{BRANCH_INFO[br].hint}</small>
          </div>
        ))}
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          {edges.map((ed) => (
            <g key={`${ed.a}-${ed.b}`} className={`st-edge ${ed.state} br-${ed.branch} ${ed.dashed ? 'dash' : ''}`}>
              <line className="groove" x1={ed.x1} y1={ed.y1} x2={ed.x2} y2={ed.y2} />
              <line className="core" x1={ed.x1} y1={ed.y1} x2={ed.x2} y2={ed.y2} />
              {ed.state !== 'off' && <line className="flow" x1={ed.x1} y1={ed.y1} x2={ed.x2} y2={ed.y2} />}
            </g>
          ))}
        </svg>
        {nodes.map((n, i) => {
          const skill = n.kind === 'skill' ? EXPEDITION_SKILLS_BY_ID[n.id] : undefined;
          const mod = n.kind === 'mod' ? tree.find((t) => t.nodeId === n.id) : undefined;
          const name = skill?.nameVi ?? mod?.nameVi ?? '';
          return (
            <button key={n.key} data-key={n.key} type="button" aria-pressed={selKey === n.key}
              aria-label={`${name}. ${STATE_VI[n.state]}${n.badge ? `, ${n.badge}` : ''}`}
              className={`ui-tg-node st-node ${n.size} ${n.state} ${selKey === n.key ? 'sel' : ''} ${n.branch ? `br-${n.branch}` : ''}`}
              style={{ left: cq(n.x), top: cq(n.y), animationDelay: `${i * 18}ms` }}
              title={name}
              onClick={() => setSel(n.key)}
              onFocus={() => setSel(n.key)}>
              <span className="face">{skill ? <SkillGlyph skill={skill} /> : <TreeIcon nodeId={n.id} fallback={mod?.icon} />}</span>
              {n.badge && <em>{n.badge}</em>}
            </button>
          );
        })}
      </div>
      {selected && <Detail key={selected.key} node={selected} heroId={heroId} profile={profile} socket={socket} run={run} setProfile={setProfile}
        busy={busy} equipped={equipped} combat={combat} />}
    </div>
  );
}

function Detail({ node, heroId, profile, socket, run, setProfile, busy, equipped, combat }: {
  node: GNode;
  heroId: string;
  profile: ExpeditionProfile;
  socket: Socket | null;
  run: RunFn;
  setProfile: (p: ExpeditionProfile) => void;
  busy: boolean;
  equipped: string[];
  combat: string[];
}) {
  const def = EXPEDITION_HEROES_BY_ID[heroId];
  const inst = profile.heroes[heroId];
  if (node.kind === 'mod') {
    const n = EXPEDITION_SKILL_TREES[heroId].find((t) => t.nodeId === node.id)!;
    const mine = node.state === 'owned';
    const access = canUnlockTreeNode(inst, n.nodeId);
    return (
      <aside className={`ui-tg-detail st-detail ui-in-right br-${n.branch}`}>
        <div className="st-detail-head">
          <span className={`st-detail-icon ${node.state}`}><TreeIcon nodeId={n.nodeId} fallback={n.icon} /></span>
          <div>
            <small className="kind">Tầng {TIER_ROMAN[n.tier - 1]} · {BRANCH_INFO[n.branch].name}</small>
            <h2>{n.nameVi}</h2>
          </div>
        </div>
        <p>{n.descVi}</p>
        <div className="ui-sk-meta three">
          <span><small>Điểm</small><b>{treeNodeCost(inst, n, mine)}</b></span>
          <span><small>Cần cấp</small><b>{treeNodeReqLevel(inst, n)}</b></span>
          <span className={`st-state ${node.state}`}><small>Trạng thái</small><b>{STATE_VI[node.state]}</b></span>
        </div>
        {!mine && !access.ok && <small className="ui-note st-reason">{access.reason}</small>}
        {!mine && (
          <button type="button" className="ui-plate st-unlock" disabled={busy || !access.ok}
            onClick={() => void run(() => expeditionApi.unlockTreeNode(socket, heroId, n.nodeId), setProfile)}>
            <span>Mở nút · {treeNodeCost(inst, n)} điểm</span>
          </button>
        )}
        {!!inst.treeNodes?.length && (
          <button type="button" className="ui-plate small dim" disabled={busy}
            onClick={() => void run(() => expeditionApi.resetTree(socket, heroId), setProfile)}>
            <span>Tẩy cây · {EXP_BALANCE.skillTree.resetCostSeal} ◈</span>
          </button>
        )}
      </aside>
    );
  }
  const s = EXPEDITION_SKILLS_BY_ID[node.id];
  const lv = inst.skillLevels[node.id] ?? 1;
  const cost = skillUpgradeCost(lv);
  const capped = lv >= skillLevelCap(inst.level) || lv >= EXP_BALANCE.skills.maxLevel;
  const ok = node.state === 'owned';
  const kind = s.slotKind === 'basic' ? 'Đòn thường' : s.slotKind === 'ultimate' ? 'Tuyệt kỹ' : s.slotKind === 'passive' ? 'Nội tại' : 'Kỹ năng';
  const toggle = () => {
    const next = equipped.includes(node.id) ? equipped.filter((v) => v !== node.id) : [...equipped, node.id];
    if (next.length <= 6) void run(() => expeditionApi.upgradeHero(socket, { heroId, kind: 'loadout', skillIds: next }), setProfile);
  };
  return (
    <aside className="ui-tg-detail st-detail ui-in-right">
      <div className="st-detail-head">
        <span className={`st-detail-icon skill ${node.state}`}><SkillGlyph skill={s} /></span>
        <div>
          <small className="kind">{kind} · {ELEMENT_LABELS_VI[s.element]}</small>
          <h2>{s.nameVi}</h2>
        </div>
      </div>
      <p>{s.summaryVi}</p>
      <div className="ui-sk-meta three">
        <span><small>AP</small><b>{s.apCost > 0 ? s.apCost : `+${s.apGain}`}</b></span>
        <span><small>Số đòn</small><b>{s.hits.length}</b></span>
        <span><small>Cấp</small><b>{ok ? `${lv}/${EXP_BALANCE.skills.maxLevel}` : '—'}</b></span>
      </div>
      {!ok && <small className="ui-note">Lĩnh hội khi {def.nameVi} đạt cấp {skillUnlockLevel(def, node.id)}.</small>}
      {ok && combat.includes(node.id) && (
        <button type="button" className="ui-plate" disabled={busy || (!equipped.includes(node.id) && equipped.length >= 6)} onClick={toggle}>
          <span>{equipped.includes(node.id) ? 'Tháo khỏi bộ kỹ năng' : 'Gắn vào bộ kỹ năng'}</span>
        </button>
      )}
      {ok && (cost && !capped ? (
        <button type="button" className="ui-plate" disabled={busy}
          onClick={() => void run(() => expeditionApi.upgradeHero(socket, { heroId, kind: 'skill', skillId: node.id }), setProfile)}>
          <span>Nâng cấp · {cost.expCrystal}⬢{cost.starlight ? ` ${cost.starlight}✦` : ''}{cost.seal ? ` ${cost.seal}◈` : ''}</span>
        </button>
      ) : (
        <small className="ui-note">{lv >= EXP_BALANCE.skills.maxLevel ? 'Đã đạt cấp tối đa.' : `Cần nhân vật cấp ${lv * EXP_BALANCE.skills.levelPerSkillRank} để nâng tiếp.`}</small>
      ))}
    </aside>
  );
}
