#!/usr/bin/env node
/**
 * Ước lượng giờ chơi của Astral Expedition từ dữ liệu thật. Không bật game, không ghi file (trừ --json).
 *
 *   node scripts/expedition/sim-playtime.cjs [--runs 60] [--seed 61] [--json file] [--dist thư_mục]
 *
 * ĐO ĐƯỢC: quãng đường (tìm đường trên tmj, đi chéo tính √2), tốc độ chạy (overworld-motion.ts), số trận bắt buộc, thời lượng và
 *   tỉ lệ thắng của từng trận (engine thật, người chơi giả), số câu đố và mức của nó, số chữ phải đọc.
 * GIẢ ĐỊNH (bảng ASSUME): đi lạc, tốc độ đọc, phút mỗi câu đố, nghỉ trại, mở túi đồ, màn chờ. Chưa đo với người thật.
 * ĐỢT 013: tính thêm bẫy trên đường (lớp `hazards` của tmj: đi chậm, chờ đá rơi, chờ mạch phun) và vết sinh tồn
 *   (No, Ấm thấp nhất dọc đường chính khi chỉ nghỉ ở lửa trại, không nấu ăn). Hệ số bẫy chưa có luật thật thì là giả định.
 */
const fs = require('node:fs');
const path = require('node:path');
const L = require('./sim-lib.cjs');
const { standardTeam } = require('./sim-balance.cjs');

/** Mọi con số không đo được nằm ở đây. */
const ASSUME = {
  /** nhân quãng đường ngắn nhất, vì người chơi chưa thuộc đường */
  detour: { base: 1.35, wilds: 1.6, dungeon: 1.4 },
  /** người đi hết mọi điểm đã mở bản đồ nên ít lạc hơn */
  detourAll: 1.25,
  /** phần đường chạy (còn lại đi bộ) */
  runShare: 0.85,
  /** âm tiết mỗi phút khi đọc lời thoại */
  readPerMin: { moi: 200, quen: 240, gioi: 280 },
  /** phần lời thoại người chơi thật sự đọc */
  readShare: { moi: 1, quen: 0.9, gioi: 0.7 },
  /** nhân số phút câu đố của puzzles.ts */
  puzzleMult: { moi: 1.25, quen: 1, gioi: 0.75 },
  /** vào trận, màn kết quả, nhận thưởng */
  battleOverheadSec: 14,
  /** thua: xem màn thua, về trại, quay lại */
  retrySec: 45,
  /** số lần thử tối đa được tính (tỉ lệ thắng quá thấp thì người chơi đi nâng cấp hoặc hạ độ khó) */
  maxTries: 6,
  /** đàn quái đứng cách đường đi không quá chừng này ô thì coi là đụng (ô; tầm thấy của quái là 4,6) */
  packReach: 4.6,
  /** phần số đàn đó thành trận đánh thật (còn lại là lẩn qua được) */
  packFight: 0.75,
  /** ở bản đồ chưa có: coi mọi đàn có tên trong mainPath là phải đánh */
  /** cứ ngần này trận thì nghỉ trại một lần (nghỉ, nấu ăn, trò chuyện) */
  fightsPerRest: 4, restSec: 45,
  /** nâng cấp, đổi đồ, quay thưởng ở mỗi vùng (phút) */
  menuMin: { moi: 5, quen: 4, gioi: 3 },
  /** phần trên của thời lượng trận mà trận thua kéo dài */
  lossLength: 0.8,
  /** mở một rương, nhặt đồ, đọc tên */
  chestSec: 5,
  /** nhận, trả và chọn lời ở một nhiệm vụ phụ, chưa kể đọc và đi lại */
  sideQuestSec: 35,
  /**
   * Bẫy trên đường (đợt 013). `tile`: nhân thời gian đi qua mỗi ô của bẫy. Bẫy có nhịp: chờ nửa nhịp mỗi lần đi vào.
   * `slow` và `thorns` được ghi đè bằng số thật của HAZARD_RULES (puzzles-hazards.ts) khi chạy `build`.
   * `push`, `ice`, `dark` không có hệ số tốc độ cố định trong luật (tuỳ hướng gió, đà trượt, tầm nhìn): số dưới đây là giả định.
   */
  hazard: {
    slow: { tile: 1 / 0.55 }, push: { tile: 1.15 }, thorns: { tile: 1 / 0.7 }, ice: { tile: 1.25 }, dark: { tile: 1.2 }, heat: { tile: 1 },
    rockfall: { tile: 1, waitHalfPeriod: true }, geyser: { tile: 1, waitHalfPeriod: true },
  },
  /** chu kỳ mặc định của bẫy có nhịp (ms), ghi đè bằng HAZARD_RULES khi có */
  hazardPeriodMs: { rockfall: 2400, geyser: 3400 },
  /** người mới bị đá rơi, mạch phun trúng ở bao nhiêu phần số lần đi qua (giả định bi quan) */
  hazardHitShare: 1,
  /** người mới khai thác bao nhiêu điểm mỗi vùng, mỗi điểm tốn bao nhiêu Sức (chưa có dụng cụ, giả định) */
  harvestPerRealm: 8, harvestStamina: 4.5,
};

/** Lấy số thật của luật bẫy (agent 9) nếu bản biên dịch có. */
function useHazardRules(S) {
  const H = S.HAZARD_RULES;
  if (!H) return;
  ASSUME.hazard.slow.tile = 1 / H.slowSpeed;
  ASSUME.hazard.thorns.tile = 1 / H.thornSpeed;
  ASSUME.hazardPeriodMs = { rockfall: H.rockfallPeriodMs, geyser: H.geyserPeriodMs };
}
// Vùng 1: 3 người đầu và người hay ra nhất trong lượt ×10 quà khởi đầu (96% có, đo 2.000 lần). Chưa rút quà thì chỉ 3 người, và trận Trùm khó hơn nhiều.
const R1_TEAM = ['gustave_blade', 'celine_prism', 'bastian_aegis', 'nereus_tide'];
const PROFILES = [
  { id: 'story-moi', nameVi: 'Người mới, mức Cốt truyện', tier: 'moi', difficulty: 'story' },
  { id: 'standard-quen', nameVi: 'Người quen, mức Chuẩn', tier: 'quen', difficulty: 'standard' },
  { id: 'hard-gioi', nameVi: 'Người giỏi, mức Khó', tier: 'gioi', difficulty: 'hard' },
];

// ---------------------------------------------------------------- bản đồ

const BUNDLE = path.join(L.ROOT, 'database-astral-expedition', 'maps');
const maps = new Map();
function loadMap(areaId) {
  if (maps.has(areaId)) return maps.get(areaId);
  const file = path.join(BUNDLE, areaId, `${areaId}.tmj`);
  let map = null;
  if (fs.existsSync(file)) {
    const tmj = JSON.parse(fs.readFileSync(file, 'utf8'));
    const links = new Map();
    for (const o of tmj.layers.find((l) => l.name === 'traversal')?.objects ?? []) {
      const prop = (n) => o.properties?.find((p) => p.name === n)?.value;
      const a = Math.floor(o.y / 32) * tmj.width + Math.floor(o.x / 32);
      const b = prop('toY') * tmj.width + prop('toX');
      (links.get(a) ?? links.set(a, []).get(a)).push(b);
      (links.get(b) ?? links.set(b, []).get(b)).push(a);
    }
    const hazards = [];
    for (const o of tmj.layers.find((l) => l.name === 'hazards')?.objects ?? []) {
      const prop = (n) => o.properties?.find((p) => p.name === n)?.value;
      const type = o.type || o.class || prop('type');
      if (!ASSUME.hazard[type] || !(o.width > 0) || !(o.height > 0)) continue;
      hazards.push({ type, x0: Math.floor(o.x / 32), y0: Math.floor(o.y / 32), x1: Math.ceil((o.x + o.width) / 32), y1: Math.ceil((o.y + o.height) / 32), periodMs: Number(prop('periodMs')) || undefined });
    }
    map = { w: tmj.width, h: tmj.height, data: tmj.layers.find((l) => l.name === 'ground').data, links, hazards };
  }
  maps.set(areaId, map);
  return map;
}

/** Khoảng cách (ô) từ một ô tới mọi ô. Rào và cửa coi như đã mở. Đi chéo không cắt góc tường. Đu dây tính như 5 ô chạy. */
function distances(map, from) {
  const { w, h, data, links } = map;
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && [1, 2, 3, 6, 7, 8].includes(data[y * w + x]);
  const D = new Float64Array(w * h).fill(Infinity);
  const prev = new Int32Array(w * h).fill(-1);
  let cur = -1;
  // hàng đợi theo xô: bước 1 và √2 ≈ 10 và 14 phần mười
  const buckets = [];
  const push = (i, d) => { if (d < D[i]) { D[i] = d; prev[i] = cur; (buckets[d] ??= []).push(i); } };
  let start = Math.round(from.y) * w + Math.round(from.x);
  if (!open(start % w, Math.floor(start / w))) {
    // điểm mốc nằm trên vật thể: lấy ô đi được gần nhất
    let best = Infinity;
    for (let i = 0; i < w * h; i++) if (open(i % w, Math.floor(i / w))) { const d = Math.hypot((i % w) - from.x, Math.floor(i / w) - from.y); if (d < best) { best = d; start = i; } }
  }
  push(start, 0);
  for (let d = 0; d < buckets.length; d++) for (const i of buckets[d] ?? []) {
    if (D[i] !== d) continue;
    cur = i;
    const x = i % w; const y = Math.floor(i / w);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (!open(x + dx, y + dy) || (dx && dy && (!open(x + dx, y) || !open(x, y + dy)))) continue;
      push((y + dy) * w + x + dx, d + (dx && dy ? 14 : 10));
    }
    for (const j of links.get(i) ?? []) push(j, d + 50);
  }
  const nearest = (p) => {
    let best = -1;
    // đứng cạnh là chạm được
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = Math.round(p.x) + dx; const y = Math.round(p.y) + dy;
      if (x >= 0 && y >= 0 && x < w && y < h && Number.isFinite(D[y * w + x]) && (best < 0 || D[y * w + x] < D[best])) best = y * w + x;
    }
    return best;
  };
  const dist = (p) => { const i = nearest(p); return i < 0 ? Infinity : D[i] / 10; };
  dist.path = (p) => { const out = []; for (let i = nearest(p); i >= 0; i = prev[i]) out.push({ x: i % w, y: Math.floor(i / w) }); return out; };
  return dist;
}

const distCache = new Map();
function distFrom(areaId, at) {
  const map = loadMap(areaId);
  if (!map) return Object.assign((p) => Math.hypot(p.x - at.x, p.y - at.y) * 1.4, { path: () => [] });
  const key = `${areaId}|${Math.round(at.x)},${Math.round(at.y)}`;
  if (!distCache.has(key)) distCache.set(key, distances(map, at));
  return distCache.get(key);
}

/**
 * Bẫy trên một đoạn đường (các ô theo thứ tự đi): `extraTiles` là số ô cộng thêm vì đi chậm,
 * `waitSec` là giây đứng chờ bẫy có nhịp, `cells` là số ô nằm trong bẫy. Đường vẫn là đường ngắn nhất, không né bẫy.
 */
function hazardCost(map, path) {
  const out = { extraTiles: 0, waitSec: 0, cells: 0, byType: {}, tollTiles: { thorns: 0, heat: 0 }, crossings: { rockfall: 0, geyser: 0 } };
  if (!map?.hazards?.length) return out;
  let inside = new Set();
  for (const c of path) {
    const now = new Set();
    for (let k = 0; k < map.hazards.length; k++) {
      const h = map.hazards[k];
      if (c.x < h.x0 || c.y < h.y0 || c.x >= h.x1 || c.y >= h.y1) continue;
      now.add(k);
      const rule = ASSUME.hazard[h.type];
      out.extraTiles += rule.tile - 1;
      out.cells += 1;
      out.byType[h.type] = (out.byType[h.type] ?? 0) + 1;
      // thời gian đứng trong gai, hơi nóng (đơn vị: ô đi thường) để tính số lần mất Sức
      if (h.type in out.tollTiles) out.tollTiles[h.type] += rule.tile;
      if (rule.waitHalfPeriod && !inside.has(k)) {
        out.waitSec += (h.periodMs ?? ASSUME.hazardPeriodMs[h.type] ?? 2400) / 2000;
        out.crossings[h.type] += 1;
      }
    }
    inside = now;
  }
  return out;
}

/** Quãng đường và các ô đi qua, theo thứ tự điểm. */
function walkRoute(areaId, points, problems) {
  let tiles = 0;
  const cells = [];
  const hazard = { extraTiles: 0, waitSec: 0, cells: 0, tollTiles: { thorns: 0, heat: 0 }, crossings: { rockfall: 0, geyser: 0 } };
  for (let i = 1; i < points.length; i++) {
    const d = distFrom(areaId, points[i - 1]);
    const n = d(points[i]);
    if (Number.isFinite(n)) {
      tiles += n;
      // đường trả về đi ngược (từ đích về nguồn): lật lại cho đúng chiều đi
      const seg = d.path(points[i]).reverse();
      cells.push(...seg);
      const hc = hazardCost(loadMap(areaId), seg);
      hazard.extraTiles += hc.extraTiles; hazard.waitSec += hc.waitSec; hazard.cells += hc.cells;
      for (const k of Object.keys(hazard.tollTiles)) hazard.tollTiles[k] += hc.tollTiles[k];
      for (const k of Object.keys(hazard.crossings)) hazard.crossings[k] += hc.crossings[k];
    } else {
      problems.push(`${areaId}: không tới được (${points[i].x},${points[i].y}) ${points[i].labelVi ?? points[i].loreId ?? points[i].slotId ?? ''}`);
      tiles += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) * 1.4;
    }
  }
  return { tiles, cells, hazard };
}

/** Chèn các điểm phụ vào đường chính, chỗ nào thêm ít bước nhất; không chèn trước điểm đầu và sau điểm cuối. */
function withStops(areaId, points, stops) {
  const out = [...points];
  for (const s of stops) {
    let best = { k: out.length - 1, add: Infinity };
    for (let k = 1; k < out.length; k++) {
      const add = distFrom(areaId, out[k - 1])(s) + distFrom(areaId, s)(out[k]) - distFrom(areaId, out[k - 1])(out[k]);
      if (add < best.add) best = { k, add };
    }
    out.splice(best.k, 0, s);
  }
  return out;
}
const routeLength = (areaId, points, problems) => walkRoute(areaId, points, problems).tiles;

/** Đi hết mọi điểm: luôn tới điểm gần nhất còn lại. */
function tourLength(areaId, start, points, problems) {
  const rest = [...points];
  let at = start;
  let total = 0;
  while (rest.length) {
    const dist = distFrom(areaId, at);
    const ds = rest.map(dist);
    let k = 0;
    for (let i = 1; i < rest.length; i++) if (ds[i] < ds[k]) k = i;
    if (Number.isFinite(ds[k])) total += ds[k]; else { problems.push(`${areaId}: điểm không tới được (${rest[k].x},${rest[k].y})`); total += Math.hypot(rest[k].x - at.x, rest[k].y - at.y) * 1.4; }
    [at] = rest.splice(k, 1);
  }
  return total;
}

// ---------------------------------------------------------------- chữ phải đọc

const syllables = (t) => String(t ?? '').replace(/^[^|]*\|/, '').replace(/[*~]/g, ' ').split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
const linesOf = (xs) => (xs ?? []).reduce((a, t) => a + syllables(typeof t === 'string' ? t : t.text), 0);

function readingWork(S) {
  const p = { clearedBosses: [], clearedGatekeepers: [], clearedChampions: [], visitedZones: [], flags: {}, quests: {}, unlockedMaps: S.EXPEDITION_REALMS.map((r) => r.mapId), heroes: {}, activeParty: [], storySeen: [] };
  const scenes = {};
  for (const r of S.EXPEDITION_REALMS) scenes[r.order] = 0;
  for (const s of S.EXPEDITION_STORY) {
    if (s.trigger.kind === 'ending') continue;
    scenes[Number((s.bgMapId ?? '01').slice(0, 2)) || 1] += linesOf(S.visibleStoryLines(s, p));
  }
  // hai cái kết: người chơi xem một
  const endings = S.EXPEDITION_STORY.filter((s) => s.trigger.kind === 'ending').map((s) => linesOf(S.visibleStoryLines(s, p)));
  const questText = (q) => linesOf(q.offer) + linesOf(q.thanks) + linesOf(q.remind) + q.stages.flatMap((s) => s.objectives).reduce((a, o) => a + linesOf(o.lines) + (o.choices ? linesOf(o.choices[0].lines) + o.choices.reduce((b, c) => b + syllables(c.textVi ?? c.labelVi), 0) : 0), 0);
  const npcOf = (n) => { const s = S.npcScriptOf(n.npcId); return linesOf(s.greet[s.greet.length - 1].lines); };
  const topicsOf = (n) => S.npcScriptOf(n.npcId).topics.reduce((a, t) => a + linesOf(t.lines), 0);
  const main = {}; const extra = {};
  for (const r of S.EXPEDITION_REALMS) {
    const mq = S.EXPEDITION_QUESTS.filter((q) => q.kind === 'main' && q.mapId === r.mapId);
    const talk = new Set(mq.flatMap((q) => q.stages.flatMap((s) => s.objectives)).map((o) => o.npcId).filter(Boolean));
    const mainLore = mq.flatMap((q) => q.stages.flatMap((s) => s.objectives)).flatMap((o) => o.loreIds ?? []);
    main[r.order] = scenes[r.order] + mq.reduce((a, q) => a + questText(q), 0) + mainLore.reduce((a, id) => a + linesOf(S.EXPEDITION_LORE_BY_ID[id].lines), 0) + [...talk].reduce((a, id) => a + npcOf(S.EXPEDITION_NPCS_BY_ID[id]), 0);
    const sides = S.EXPEDITION_QUESTS.filter((q) => q.kind === 'side' && q.mapId === r.mapId);
    const lores = S.EXPEDITION_LORE.filter((l) => l.mapId === r.mapId);
    const npcs = S.EXPEDITION_NPCS.filter((n) => n.mapId === r.mapId);
    extra[r.order] = { side: sides.reduce((a, q) => a + questText(q), 0), lore: lores.reduce((a, l) => a + linesOf(l.lines), 0), npc: npcs.reduce((a, n) => a + topicsOf(n) + npcOf(n), 0), sideCount: sides.length };
  }
  main[7] += Math.min(...endings, Infinity) === Infinity ? 0 : L.mean(endings);
  return { main, extra };
}

// ---------------------------------------------------------------- tính giờ

function build(S, opt) {
  useHazardRules(S);
  const motion = fs.readFileSync(path.join(L.ROOT, 'client/src/expedition/overworld-motion.ts'), 'utf8');
  const num = (name) => Number(motion.match(new RegExp(`${name} = ([\\d.]+)`))?.[1]);
  const RUN = num('RUN_SPEED'); const WALK = num('WALK_SPEED');
  const tilesPerSec = 1 / (ASSUME.runShare / RUN + (1 - ASSUME.runShare) / WALK);
  const reading = readingWork(S);
  const problems = [];
  const missing = [];
  const realms = S.EXPEDITION_REALMS.map((r) => {
    const gks = r.gatekeeperIds.map((id) => ({ ...S.EXPEDITION_GATEKEEPERS_BY_ID[id], labelVi: id }));
    const portals = S.EXPEDITION_REALM_PORTALS[r.mapId] ?? [];
    const toWilds = portals.find((p) => p.to.endsWith('-wilds'));
    const back = portals.find((p) => p.to.endsWith('-dungeon'));
    const wilds = S.EXPEDITION_ZONES_BY_ID[`${r.mapId}-wilds`];
    const dungeon = S.EXPEDITION_ZONES_BY_ID[`${r.mapId}-dungeon`];
    const mq = S.EXPEDITION_QUESTS.find((q) => q.questId === `main_${r.order}`);
    const spotOfNpc = (id) => { const n = S.EXPEDITION_NPCS_BY_ID[id]; return n && !n.zoneId ? r.npcSlots.find((s) => s.slotId === n.slotId) : undefined; };
    const talkFirst = mq.stages[0].objectives.map((o) => o.npcId && spotOfNpc(o.npcId)).filter(Boolean);
    const gate = gks.filter((g) => toWilds.requiresGatekeepers?.includes(g.gkId));
    const later = gks.filter((g) => !gate.includes(g));
    // vùng gốc: tới nơi → người dân → Gác Cổng giữ cổng → sang khu hoang; về bằng lối tắt → Gác Cổng còn lại → Trùm → đài lửa → cổng sang vùng sau
    const beacon = r.restAnchors[r.restAnchors.length - 1];
    // chỗ phải ghé của chính tuyến trong khu con: người dân và bia
    const stopsIn = (z) => mq.stages.flatMap((st) => st.objectives).flatMap((o) => {
      if (o.npcId && S.EXPEDITION_NPCS_BY_ID[o.npcId]?.zoneId === z.zoneId) return z.spec.npcSlots.filter((x) => x.slotId === S.EXPEDITION_NPCS_BY_ID[o.npcId].slotId);
      return (o.loreIds ?? []).filter((id) => S.EXPEDITION_LORE_BY_ID[id]?.zoneId === z.zoneId).map((id) => z.spec.loreSpots.find((x) => x.loreId === id));
    });
    const baseLore = mq.stages.flatMap((st) => st.objectives).flatMap((o) => o.loreIds ?? []).map((id) => r.loreSpots.find((x) => x.loreId === id)).filter(Boolean);
    const b1 = walkRoute(r.mapId, withStops(r.mapId, [r.spawn, ...talkFirst, ...gate, toWilds], baseLore), problems);
    const b2 = walkRoute(r.mapId, [back, ...later, r.bossAltar, beacon, ...(r.exitPortal && r.order < 7 ? [r.exitPortal] : [])], problems);
    const w1 = walkRoute(wilds.zoneId, withStops(wilds.zoneId, [wilds.portals[0], ...wilds.mainPath], stopsIn(wilds)), problems);
    const d1 = walkRoute(dungeon.zoneId, withStops(dungeon.zoneId, [dungeon.portals[0], ...dungeon.mainPath], stopsIn(dungeon)), problems);
    const baseRoute = b1.tiles + b2.tiles; const wildsRoute = w1.tiles; const dungeonRoute = d1.tiles;
    const hz = (...xs) => xs.reduce((a, x) => ({
      extraTiles: a.extraTiles + x.hazard.extraTiles, waitSec: a.waitSec + x.hazard.waitSec, cells: a.cells + x.hazard.cells,
      tollTiles: { thorns: a.tollTiles.thorns + x.hazard.tollTiles.thorns, heat: a.tollTiles.heat + x.hazard.tollTiles.heat },
      crossings: { rockfall: a.crossings.rockfall + x.hazard.crossings.rockfall, geyser: a.crossings.geyser + x.hazard.crossings.geyser },
    }), { extraTiles: 0, waitSec: 0, cells: 0, tollTiles: { thorns: 0, heat: 0 }, crossings: { rockfall: 0, geyser: 0 } });
    const hazards = { base: hz(b1, b2), wilds: hz(w1), dungeon: hz(d1) };
    for (const z of [wilds, dungeon]) if (!loadMap(z.zoneId)) missing.push(z.zoneId);
    const near = (cells, packs) => packs.filter((w) => cells.some((c) => Math.hypot(c.x - w.x, c.y - w.y) <= ASSUME.packReach));
    const named = (z) => z.mainPath.filter((m) => m.labelVi.startsWith('Đàn')).map((m) => {
      const list = S.EXPEDITION_WILD_PACKS.filter((w) => w.zoneId === z.zoneId);
      return list.reduce((acc, w) => (!acc || Math.hypot(w.x - m.x, w.y - m.y) < Math.hypot(acc.x - m.x, acc.y - m.y) ? w : acc), undefined);
    });
    // đàn có tên trong đường chính: chắc chắn đánh. Đàn khác ở gần đường: đánh một phần.
    const packsOn = (z, cells) => {
      const sure = named(z);
      const also = near(cells, S.EXPEDITION_WILD_PACKS.filter((w) => w.zoneId === z.zoneId && !sure.includes(w)));
      return [...sure.map((w) => ({ w, share: 1 })), ...also.map((w) => ({ w, share: ASSUME.packFight }))];
    };
    const basePacks = S.EXPEDITION_WILD_PACKS.filter((w) => w.mapId === r.mapId && !w.zoneId);
    const lv = L.INVEST[r.order].level;
    const fight = (kind, targetId, level, share = 1) => ({ kind, targetId, mapId: r.mapId, realm: r.order, level, share });
    const mainFights = [
      ...near([...b1.cells, ...b2.cells], basePacks).map((w) => fight('wild', w.wildId, Math.max(1, lv - 3), ASSUME.packFight)),
      ...gks.map((g, i) => fight('gatekeeper', g.gkId, Math.max(1, lv - (4 - (i + 1))))),
      ...[...packsOn(wilds, w1.cells), ...packsOn(dungeon, d1.cells)].map(({ w, share }) => fight('wild', w.wildId, Math.max(1, lv - 2), share)),
      { ...fight('wild', dungeon.champion.championId, Math.max(1, lv - 1)), champion: true },
      fight('boss', r.bossAltar.bossId, lv),
    ];
    const shareOf = new Map(mainFights.map((f) => [f.targetId, f.share]));
    const sideFights = S.EXPEDITION_WILD_PACKS.filter((w) => w.mapId === r.mapId && (shareOf.get(w.wildId) ?? 0) < 1).map((w) => fight('wild', w.wildId, Math.max(1, lv - 1), 1 - (shareOf.get(w.wildId) ?? 0)));
    const puzzles = [...wilds.puzzles, ...dungeon.puzzles];
    // đi hết mọi điểm
    const pointsOf = (spec) => [...spec.chests, ...(spec.loreSpots ?? []), ...(spec.npcSlots ?? []), ...spec.restAnchors];
    const allTiles = tourLength(r.mapId, r.spawn, [...pointsOf(r), ...basePacks], problems)
      + [wilds, dungeon].reduce((a, z) => a + tourLength(z.zoneId, z.portals[0], [...pointsOf(z.spec), ...z.wildSpots, ...z.puzzles], problems), 0);
    return {
      order: r.order, mapId: r.mapId, nameVi: r.nameVi, tiles: { base: baseRoute, wilds: wildsRoute, dungeon: dungeonRoute }, hazards, allTiles, mainFights, sideFights,
      puzzles: puzzles.filter((p) => !p.optional), optional: puzzles.filter((p) => p.optional), chests: r.chests.length + wilds.spec.chests.length + dungeon.spec.chests.length,
      read: reading.main[r.order], extra: reading.extra[r.order],
    };
  });
  const cache = new Map();
  const battle = (f, prof) => {
    const key = `${prof.id}|${f.targetId}`;
    if (!cache.has(key)) cache.set(key, L.playMany(S, { ...f, tier: prof.tier, difficulty: prof.difficulty, party: f.realm === 1 ? R1_TEAM : standardTeam(), runs: f.kind === 'wild' && !f.champion ? Math.max(6, Math.round(opt.runs / 5)) : opt.runs, seed: opt.seed }));
    return cache.get(key);
  };
  const fightMin = (f, prof) => {
    const r = battle(f, prof);
    const tries = Math.min(ASSUME.maxTries, 1 / Math.max(0.01, r.win));
    return { n: f.share, min: f.share * (r.minutes + ASSUME.battleOverheadSec / 60 + (tries - 1) * (r.minutes * ASSUME.lossLength + ASSUME.retrySec / 60)), again: f.share * (tries - 1), pure: r.minutes };
  };
  const walk = (tiles) => tiles / tilesPerSec / 60;
  const out = PROFILES.map((prof) => {
    const rows = realms.map((r) => {
      const fights = r.mainFights.map((f) => fightMin(f, prof));
      const sum = (xs) => xs.reduce((a, b) => a + b, 0);
      const row = {
        realm: r.order, fights: sum(fights.map((x) => x.n)),
        travel: walk((r.tiles.base + r.hazards.base.extraTiles) * ASSUME.detour.base + (r.tiles.wilds + r.hazards.wilds.extraTiles) * ASSUME.detour.wilds + (r.tiles.dungeon + r.hazards.dungeon.extraTiles) * ASSUME.detour.dungeon)
          + (r.hazards.base.waitSec + r.hazards.wilds.waitSec + r.hazards.dungeon.waitSec) / 60,
        battle: sum(fights.map((x) => x.min)), retries: sum(fights.map((x) => x.again)),
        puzzle: sum(r.puzzles.map((p) => S.puzzleMinutes(p))) * ASSUME.puzzleMult[prof.tier],
        read: (r.read * ASSUME.readShare[prof.tier]) / ASSUME.readPerMin[prof.tier],
        rest: (sum(fights.map((x) => x.n + x.again)) / ASSUME.fightsPerRest) * (ASSUME.restSec / 60), menu: ASSUME.menuMin[prof.tier],
      };
      row.total = row.travel + row.battle + row.puzzle + row.read + row.rest + row.menu;
      const side = r.sideFights.map((f) => fightMin(f, prof));
      row.all = {
        travel: walk(r.allTiles * ASSUME.detourAll), battle: sum(side.map((x) => x.min)), puzzle: sum(r.optional.map((p) => S.puzzleMinutes(p))) * ASSUME.puzzleMult[prof.tier],
        read: (r.extra.side + r.extra.lore + r.extra.npc) / ASSUME.readPerMin[prof.tier], quest: (r.extra.sideCount * ASSUME.sideQuestSec) / 60, chest: (r.chests * ASSUME.chestSec) / 60,
        rest: (sum(side.map((x) => x.n)) / ASSUME.fightsPerRest) * (ASSUME.restSec / 60),
      };
      row.allTotal = sum(Object.values(row.all));
      return row;
    });
    return { ...prof, rows, hours: rows.reduce((a, r) => a + r.total, 0) / 60, allHours: rows.reduce((a, r) => a + r.total + r.allTotal, 0) / 60, survival: survivalTrace(S, realms, rows, tilesPerSec) };
  });
  return { tilesPerSec, RUN, WALK, realms, out, problems: [...new Set(problems)], missing };
}

/**
 * Vết sinh tồn dọc đường chính, dùng đúng hàm của game (survival.ts, puzzles-hazards.ts): mỗi vùng kéo dài `row.total` phút,
 * các trận rải đều, trận thua là phần đánh lại, cứ `fightsPerRest` trận thì nghỉ ở lửa trại. KHÔNG nấu ăn lần nào.
 * Sức còn bị trừ bởi: bẫy trên đường chính (gai, hơi nóng theo thời gian đứng trong đó; đá rơi, mạch phun mỗi lần đi qua
 * nhân `hazardHitShare`), và khai thác `harvestPerRealm` điểm mỗi vùng. Quãng đi nhân thêm hệ số đi lạc.
 * Thử 12 giờ bắt đầu khác nhau trong ngày, lấy mức thấp nhất.
 */
function survivalTrace(S, realms, rows, tilesPerSec = 7.7) {
  if (!S.afterBattleGauges || !S.settleSurvival) return null;
  const MIN = 60_000;
  const H = S.HAZARD_RULES;
  const R = S.SURVIVAL_RULES;
  // số lần dính bẫy có tính Sức của mỗi vùng, theo đường chính đo được
  const hitsOf = (r) => {
    const parts = [['base', ASSUME.detour.base], ['wilds', ASSUME.detour.wilds], ['dungeon', ASSUME.detour.dungeon]];
    const out = { thorns: 0, heat: 0, rockfall: 0, geyser: 0 };
    if (!H) return out;
    for (const [k, detour] of parts) {
      const h = r.hazards[k];
      out.thorns += (h.tollTiles.thorns * detour / tilesPerSec) * 1000 / H.thornTickMs;
      out.heat += (h.tollTiles.heat * detour / tilesPerSec) * 1000 / H.heatTickMs;
      out.rockfall += h.crossings.rockfall * detour * ASSUME.hazardHitShare;
      out.geyser += h.crossings.geyser * detour * ASSUME.hazardHitShare;
    }
    return out;
  };
  const worst = { satiety: 100, warmth: 100, stamina: 100, lowMin: 0, tiredMin: 0, staminaLostToHazards: 0, fullHour: { satiety: 100, warmth: 100, stamina: 100 } };
  for (let k = 0; k < 12; k++) {
    const start = 1_000_000 * S.WORLD_DAY_MS + (k * S.WORLD_DAY_MS) / 12;
    const p = { currentMapId: realms[0].mapId, survival: S.freshSurvival(start) };
    let t = 0; let low = 0; let tired = 0; let lostToHazards = 0;
    for (let i = 0; i < rows.length; i++) {
      p.currentMapId = realms[i].mapId;
      const minutes = Math.max(1, Math.round(rows[i].total));
      const fights = Math.round(rows[i].fights + rows[i].retries);
      const losses = Math.round(rows[i].retries);
      const hits = hitsOf(realms[i]);
      const owed = { thorns: 0, heat: 0, rockfall: 0, geyser: 0 };
      let done = 0; let harvested = 0;
      for (let m = 1; m <= minutes; m++) {
        t += 1;
        S.settleSurvival(p, start + t * MIN);
        // bẫy: rải đều theo phút, gửi số lần nguyên như client
        const send = {};
        for (const kind of Object.keys(owed)) { owed[kind] += hits[kind] / minutes; send[kind] = Math.floor(owed[kind]); owed[kind] -= send[kind]; }
        if (S.applyHazardHits) lostToHazards += S.applyHazardHits(p.survival, send).staminaLost;
        // khai thác rải đều trong vùng
        while (harvested < ASSUME.harvestPerRealm && (harvested + 1) * minutes / (ASSUME.harvestPerRealm + 1) <= m) {
          harvested += 1;
          p.survival.stamina = Math.max(0, p.survival.stamina - ASSUME.harvestStamina);
        }
        const g = p.survival;
        for (const key of ['satiety', 'warmth', 'stamina']) {
          worst[key] = Math.min(worst[key], g[key]);
          if (t <= 120) worst.fullHour[key] = Math.min(worst.fullHour[key], g[key]);
        }
        if (g.satiety < R.lowAt || g.warmth < R.lowAt) low += 1;
        if (g.stamina < R.lowAt) tired += 1;
        while (done < fights && (done + 1) * minutes / (fights + 1) <= m) {
          done += 1;
          // trận thua rải đều trong số trận của vùng
          const lost = losses > 0 && done % Math.max(1, Math.round(fights / losses)) === 0;
          Object.assign(p.survival, S.afterBattleGauges(p.survival, !lost));
          if (done % ASSUME.fightsPerRest === 0) Object.assign(p.survival, S.restedGauges(p.survival));
        }
      }
    }
    worst.lowMin = Math.max(worst.lowMin, low);
    worst.tiredMin = Math.max(worst.tiredMin, tired);
    worst.staminaLostToHazards = Math.max(worst.staminaLostToHazards, Math.round(lostToHazards));
  }
  return worst;
}

function report(S, res) {
  const say = console.log;
  const f1 = (x) => x.toFixed(1);
  say(`Tốc độ đo: chạy ${res.RUN} ô/giây, đi ${res.WALK} ô/giây. Dùng ${res.tilesPerSec.toFixed(2)} ô/giây (${Math.round(ASSUME.runShare * 100)}% chạy).`);
  say(res.missing.length ? `CHƯA CÓ BẢN ĐỒ (ước lượng đường thẳng × 1,4, không đếm được đàn quái gần đường): ${res.missing.join(', ')}` : 'Đủ bản đồ của 21 khu.');
  for (const p of res.problems) say(`! ${p}`);
  say('\n## Đo được theo vùng');
  say('vùng | đường chính gốc/hoang/hầm (ô) | đi hết (ô) | trận chính | trận phụ | câu đố bắt buộc/phụ | chữ chính | chữ phụ | rương');
  for (const r of res.realms) say(`${r.order} | ${Math.round(r.tiles.base)}/${Math.round(r.tiles.wilds)}/${Math.round(r.tiles.dungeon)} | ${Math.round(r.allTiles)} | ${f1(r.mainFights.reduce((a, f) => a + f.share, 0))} | ${f1(r.sideFights.reduce((a, f) => a + f.share, 0))} | ${r.puzzles.length}/${r.optional.length} | ${Math.round(r.read)} | ${Math.round(r.extra.side + r.extra.lore + r.extra.npc)} | ${r.chests}`);
  const hzRow = (h) => `${h.cells}/${Math.round(h.extraTiles)}/${Math.round(h.waitSec)}`;
  say('\n## Bẫy trên đường chính (ô trong bẫy / ô cộng thêm vì chậm / giây chờ), gốc | hoang | hầm');
  for (const r of res.realms) say(`${r.order} | ${hzRow(r.hazards.base)} | ${hzRow(r.hazards.wilds)} | ${hzRow(r.hazards.dungeon)}`);
  for (const p of res.out) {
    say(`\n## ${p.nameVi}: đường chính ${f1(p.hours)} giờ; làm hết ${f1(p.allHours)} giờ`);
    if (p.survival) {
      const v = p.survival;
      say(`Sinh tồn (chỉ nghỉ lửa trại, không nấu): thấp nhất No ${f1(v.satiety)}, Ấm ${f1(v.warmth)}, Sức ${f1(v.stamina)}; 2 giờ đầu: No ${f1(v.fullHour.satiety)}, Ấm ${f1(v.fullHour.warmth)}, Sức ${f1(v.fullHour.stamina)}`);
      say(`  phút đói hoặc lạnh: ${v.lowMin}; phút mệt: ${v.tiredMin}; Sức mất vì bẫy cả game: ${v.staminaLostToHazards}`);
    }
    say('vùng | trận | thua thử lại | đi | đánh | câu đố | đọc | nghỉ | túi đồ | tổng phút || thêm khi làm hết');
    for (const r of p.rows) say(`${r.realm} | ${f1(r.fights)} | ${f1(r.retries)} | ${f1(r.travel)} | ${f1(r.battle)} | ${f1(r.puzzle)} | ${f1(r.read)} | ${f1(r.rest)} | ${f1(r.menu)} | ${f1(r.total)} || ${f1(r.allTotal)}`);
    const t = (k) => p.rows.reduce((a, r) => a + r[k], 0);
    say(`tổng | ${f1(t('fights'))} | ${f1(t('retries'))} | ${f1(t('travel'))} | ${f1(t('battle'))} | ${f1(t('puzzle'))} | ${f1(t('read'))} | ${f1(t('rest'))} | ${f1(t('menu'))} | ${f1(t('total'))} || ${f1(t('allTotal'))}`);
  }
}

if (require.main === module) {
  const S = L.loadShared(L.arg('dist', L.defaultDist()));
  const res = build(S, { runs: Number(L.arg('runs', 60)), seed: Number(L.arg('seed', 61)) });
  report(S, res);
  const out = L.arg('json');
  if (out) fs.writeFileSync(path.resolve(String(out)), JSON.stringify({ assume: ASSUME, tilesPerSec: res.tilesPerSec, missing: res.missing, problems: res.problems, out: res.out }, null, 1));
}
module.exports = { build, ASSUME, PROFILES, distances, loadMap, routeLength, tourLength, readingWork, syllables, hazardCost, survivalTrace };
