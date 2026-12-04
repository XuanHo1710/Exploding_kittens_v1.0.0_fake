/** Câu đố chơi bằng cách đi trên bàn: đẩy khối, trượt băng, bệ áp lực, kênh gió. Nước đi: 0 lên, 1 phải, 2 xuống, 3 trái. */
import { DIR_VI, PuzzleRng, beside, bfsAll, bfsSolve, cellVi, flood, levelOf, offBand, walkPath, type PuzzleRules } from './puzzles-kit';

// ------------------------------------------------------------------ đẩy khối

export interface PushBlocksState { w: number; h: number; wall: readonly number[]; goals: readonly number[]; blocks: readonly number[]; player: number }

interface PushTable { depth: Map<number, number>; list: { blocks: number[]; region: number; depth: number }[] }
const pushTables = new WeakMap<readonly number[], PushTable>();

function pushKey(blocks: readonly number[], region: number): number {
  let key = region;
  for (const b of blocks) key = key * 100 + b;
  return key;
}
function regionOf(w: number, h: number, wall: readonly number[], blocks: readonly number[], from: number): { seen: Uint8Array; min: number } {
  const seen = flood(w, h, from, (c) => !wall[c] && !blocks.includes(c));
  return { seen, min: seen.indexOf(1) };
}

/** Kéo ngược từ lúc xong: mọi thế còn giải được, kèm số lần đẩy ít nhất. */
function pushTable(w: number, h: number, wall: readonly number[], goals: readonly number[]): PushTable {
  const known = pushTables.get(wall);
  if (known) return known;
  const depth = new Map<number, number>();
  const list: PushTable['list'] = [];
  const add = (blocks: number[], player: number, d: number) => {
    const { min } = regionOf(w, h, wall, blocks, player);
    const key = pushKey(blocks, min);
    if (depth.has(key)) return;
    depth.set(key, d);
    list.push({ blocks, region: min, depth: d });
  };
  const start = [...goals].sort((a, b) => a - b);
  for (let c = 0; c < w * h; c++) if (!wall[c] && !start.includes(c)) add(start, c, 0);
  for (let i = 0; i < list.length && list.length < 30_000; i++) {
    const s = list[i];
    const { seen } = regionOf(w, h, wall, s.blocks, s.region);
    s.blocks.forEach((b, k) => {
      for (let d = 0; d < 4; d++) {
        const back = beside(w, h, b, (d + 2) % 4);
        if (back < 0 || !seen[back]) continue;
        const stand = beside(w, h, back, (d + 2) % 4);
        if (stand < 0 || wall[stand] || s.blocks.includes(stand)) continue;
        const blocks = [...s.blocks];
        blocks[k] = back;
        blocks.sort((x, y) => x - y);
        add(blocks, stand, s.depth + 1);
      }
    });
  }
  const table = { depth, list };
  pushTables.set(wall, table);
  return table;
}

const PUSH_LEVELS = [
  { w: 7, h: 6, blocks: 2, walls: 2, lo: 5, hi: 8 },
  { w: 8, h: 6, blocks: 2, walls: 3, lo: 9, hi: 13 },
  { w: 8, h: 7, blocks: 3, walls: 4, lo: 13, hi: 18 },
  { w: 9, h: 7, blocks: 3, walls: 6, lo: 18, hi: 24 },
  { w: 9, h: 7, blocks: 3, walls: 8, lo: 25, hi: 36 },
] as const;

export const PUSH_BLOCKS: PuzzleRules<PushBlocksState> = {
  kind: 'push_blocks',
  nameVi: 'Đẩy khối',
  goalVi: (s) => `Đẩy ${s.blocks.length} khối đá vào ${s.goals.length} ô sáng.`,
  howVi: ['Đi bằng phím mũi tên hoặc WASD.', 'Đi vào khối để đẩy. Chỉ đẩy được, không kéo được.', 'Mỗi lần chỉ đẩy được một khối.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = PUSH_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, level);
    let best: { s: PushBlocksState; off: number } | undefined;
    for (let attempt = 0; attempt < 30; attempt++) {
      const wall: number[] = Array.from({ length: L.w * L.h }, (_, c) => {
        const x = c % L.w, y = Math.floor(c / L.w);
        return x === 0 || y === 0 || x === L.w - 1 || y === L.h - 1 ? 1 : 0;
      });
      const inner = rng.shuffle(wall.flatMap((v, c) => (v ? [] : [c])));
      const walls = attempt > 22 ? 1 : L.walls;
      for (const c of inner.slice(0, walls)) wall[c] = 1;
      const floor = inner.slice(walls);
      if (flood(L.w, L.h, floor[0], (c) => !wall[c]).reduce((a, b) => a + b, 0) !== floor.length) continue;
      const goals = rng.shuffle(floor).slice(0, L.blocks).sort((a, b) => a - b);
      const { list } = pushTable(L.w, L.h, wall, goals);
      // không để khối nào nằm sẵn trên ô sáng (nếu tìm được thế như vậy)
      const fresh = list.filter((e) => e.depth >= L.lo && e.depth <= L.hi && !e.blocks.some((b) => goals.includes(b)));
      const pool = fresh.length ? fresh : list.filter((e) => e.depth >= L.lo && e.depth <= L.hi);
      const entry = pool.length ? rng.pick(pool) : list[list.length - 1];
      if (!entry || entry.depth < 1) continue;
      const { seen } = regionOf(L.w, L.h, wall, entry.blocks, entry.region);
      const player = rng.pick([...seen].flatMap((v, c) => (v ? [c] : [])));
      const off = offBand(entry.depth, L.lo, L.hi);
      const s: PushBlocksState = { w: L.w, h: L.h, wall, goals, blocks: entry.blocks, player };
      if (!best || off < best.off) best = { s, off };
      if (best.off === 0) break;
    }
    if (best) return best.s;
    // đề dự phòng: một khối, một lần đẩy
    const wall = Array.from({ length: 25 }, (_, c) => (c % 5 === 0 || c % 5 === 4 || c < 5 || c > 19 ? 1 : 0));
    return { w: 5, h: 5, wall, goals: [13], blocks: [12], player: 11 };
  },
  moveCount: () => 4,
  apply(s, dir) {
    const to = beside(s.w, s.h, s.player, dir);
    if (to < 0 || s.wall[to]) return null;
    const k = s.blocks.indexOf(to);
    if (k < 0) return { ...s, player: to };
    const next = beside(s.w, s.h, to, dir);
    if (next < 0 || s.wall[next] || s.blocks.includes(next)) return null;
    const blocks = [...s.blocks];
    blocks[k] = next;
    return { ...s, blocks, player: to };
  },
  solved: (s) => s.blocks.every((b) => s.goals.includes(b)),
  solve(s) {
    const { depth } = pushTable(s.w, s.h, s.wall, s.goals);
    const keyOf = (blocks: readonly number[], player: number) => pushKey([...blocks].sort((a, b) => a - b), regionOf(s.w, s.h, s.wall, blocks, player).min);
    const out: number[] = [];
    let blocks = [...s.blocks], player = s.player;
    for (let d = depth.get(keyOf(blocks, player)); ; d--) {
      if (d === undefined) return null;
      if (d === 0) return out;
      let stepped = false;
      const open = (c: number) => !s.wall[c] && !blocks.includes(c);
      const { seen } = regionOf(s.w, s.h, s.wall, blocks, player);
      for (let k = 0; k < blocks.length && !stepped; k++) {
        for (let dir = 0; dir < 4 && !stepped; dir++) {
          const stand = beside(s.w, s.h, blocks[k], (dir + 2) % 4), next = beside(s.w, s.h, blocks[k], dir);
          if (stand < 0 || next < 0 || !seen[stand] || !open(next)) continue;
          const moved = [...blocks];
          moved[k] = next;
          if (depth.get(keyOf(moved, blocks[k])) !== d - 1) continue;
          out.push(...walkPath(s.w, s.h, player, stand, open)!, dir);
          player = blocks[k];
          blocks = moved;
          stepped = true;
        }
      }
      if (!stepped) return null;
    }
  },
  methodVi: () => 'Khối vào góc thì không lấy ra được. Hãy nghĩ ngược: muốn khối vào ô sáng thì phải đứng ở đâu để đẩy?',
  focus(s, dir) {
    const push = firstPush(s);
    return push ? [push.block] : [beside(s.w, s.h, s.player, dir)];
  },
  whereVi(s) {
    const push = firstPush(s);
    return push ? `Nhìn khối ở ${cellVi(s.w, push.block)}. Khối này nên đi trước.` : 'Còn một bước cuối thôi.';
  },
  moveVi(s) {
    const push = firstPush(s);
    return push ? `Đứng ở ${cellVi(s.w, push.stand)}, đẩy khối ${DIR_VI[push.dir]}.` : 'Xong rồi.';
  },
};

function firstPush(s: PushBlocksState): { block: number; dir: number; stand: number } | undefined {
  const path = PUSH_BLOCKS.solve(s);
  let cur = s;
  for (const dir of path ?? []) {
    const to = beside(s.w, s.h, cur.player, dir);
    if (cur.blocks.includes(to)) return { block: to, dir, stand: cur.player };
    cur = PUSH_BLOCKS.apply(cur, dir)!;
  }
  return undefined;
}

// ------------------------------------------------------------------ trượt băng

export interface IceSlideState { w: number; h: number; rock: readonly number[]; player: number; goal: number; runes: readonly number[]; got: number }

const ICE_LEVELS = [
  { w: 8, h: 7, rocks: 8, runes: 0, lo: 6, hi: 8 },
  { w: 9, h: 7, rocks: 10, runes: 0, lo: 8, hi: 11 },
  { w: 10, h: 8, rocks: 13, runes: 1, lo: 10, hi: 13 },
  { w: 11, h: 8, rocks: 15, runes: 2, lo: 13, hi: 17 },
  { w: 12, h: 9, rocks: 19, runes: 3, lo: 17, hi: 24 },
] as const;
const iceKey = (s: IceSlideState) => s.player * 16 + s.got;
const iceDone = (s: IceSlideState) => s.player === s.goal && s.got === (1 << s.runes.length) - 1;
function iceMove(s: IceSlideState, dir: number): IceSlideState | null {
  let at = s.player, got = s.got;
  for (;;) {
    const n = beside(s.w, s.h, at, dir);
    if (n < 0 || s.rock[n]) break;
    at = n;
    const k = s.runes.indexOf(at);
    if (k >= 0) got |= 1 << k;
  }
  return at === s.player ? null : { ...s, player: at, got };
}
const iceSolve = (s: IceSlideState) => bfsSolve(s, { key: iceKey, moves: 4, apply: iceMove, done: iceDone, cap: 4000 });

export const ICE_SLIDE: PuzzleRules<IceSlideState> = {
  kind: 'ice_slide',
  nameVi: 'Trượt băng',
  goalVi: (s) => (s.runes.length ? `Nhặt đủ ${s.runes.length} mảnh băng sáng rồi dừng đúng ở bệ đích.` : 'Dừng đúng ở bệ đích.'),
  howVi: ['Chọn hướng là trượt tới khi gặp đá.', 'Trượt qua mảnh băng là nhặt được.', 'Phải dừng lại ở bệ đích, trượt qua không tính.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = ICE_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 10 + level);
    let best: { s: IceSlideState; off: number } | undefined;
    for (let attempt = 0; attempt < 160; attempt++) {
      const cells = rng.shuffle(Array.from({ length: L.w * L.h }, (_, c) => c));
      const rock: number[] = new Array(L.w * L.h).fill(0);
      for (const c of cells.slice(0, L.rocks)) rock[c] = 1;
      const player = cells[L.rocks];
      const base: IceSlideState = { w: L.w, h: L.h, rock, player, goal: -1, runes: [], got: 0 };
      const stops = bfsAll(base, { key: iceKey, moves: 4, apply: iceMove, cap: 400 });
      if (stops.length < 6) continue;
      let goal = rng.pick(stops.slice(Math.floor(stops.length / 2))).s.player;
      let runes: number[] = [];
      if (!L.runes) {
        const inBand = stops.filter((n) => n.depth >= L.lo && n.depth <= L.hi);
        goal = inBand.length ? rng.pick(inBand).s.player : stops[stops.length - 1].s.player;
      } else {
        runes = cells.slice(L.rocks + 1).filter((c) => c !== goal).slice(0, L.runes);
      }
      const s = { ...base, goal, runes };
      const path = iceSolve(s);
      if (!path || path.length < 2) continue;
      const off = offBand(path.length, L.lo, L.hi);
      if (!best || off < best.off) best = { s, off };
      if (off === 0) break;
    }
    return best?.s ?? { w: 5, h: 5, rock: new Array(25).fill(0), player: 0, goal: 24, runes: [], got: 0 };
  },
  moveCount: () => 4,
  apply: iceMove,
  solved: iceDone,
  solve: iceSolve,
  methodVi: () => 'Nghĩ ngược từ bệ đích: muốn dừng ở đó thì phải có đá chắn phía nào? Rồi tìm chỗ xuất phát của cú trượt cuối.',
  focus(s, dir) {
    const n = iceMove(s, dir);
    return n ? [n.player] : [];
  },
  whereVi: (s, dir) => {
    const n = iceMove(s, dir);
    return n ? `Cú trượt tới nên dừng ở ${cellVi(s.w, n.player)}.` : 'Nhìn quanh chỗ đang đứng.';
  },
  moveVi: (_s, dir) => `Trượt ${DIR_VI[dir]}.`,
};

// ------------------------------------------------------------------ bệ áp lực

export interface PressurePlatesState {
  w: number; h: number;
  /** số lần còn phải giẫm; 0 = đã chìm hoặc không có bệ */
  need: readonly number[];
  /** hình bàn lúc đầu (để vẽ ô đã chìm) */
  base: readonly number[];
  player: number; exit: number;
  /** lời giải gốc và số nước đầu đang khớp với lời giải đó (-1 = đã rẽ lối khác) */
  route: readonly number[]; at: number;
}

const PLATE_LEVELS = [
  { w: 5, h: 4, len: 14, twice: 0 }, { w: 6, h: 5, len: 20, twice: 0 }, { w: 7, h: 5, len: 27, twice: 3 },
  { w: 8, h: 6, len: 36, twice: 5 }, { w: 9, h: 6, len: 46, twice: 8 },
] as const;
const platesLeft = (s: PressurePlatesState) => s.need.reduce((a, b) => a + b, 0);

function plateMove(s: PressurePlatesState, dir: number): PressurePlatesState | null {
  const to = beside(s.w, s.h, s.player, dir);
  if (to < 0 || s.need[to] <= 0) return null;
  // bệ cửa chỉ mở khi mọi bệ khác đã chìm
  if (to === s.exit && platesLeft(s) > 1) return null;
  const need = [...s.need];
  need[to] -= 1;
  return { ...s, need, player: to, at: s.at >= 0 && s.route[s.at] === dir ? s.at + 1 : -1 };
}

function plateSearch(s: PressurePlatesState): number[] | null {
  const need = [...s.need];
  const path: number[] = [];
  let left = platesLeft(s), nodes = 0;
  const dead = (player: number): boolean => {
    const seen = flood(s.w, s.h, player, (c) => c === player || need[c] > 0);
    for (let c = 0; c < need.length; c++) {
      if (need[c] <= 0) continue;
      if (!seen[c]) return true;
      if (c === s.exit) continue;
      let deg = 0;
      for (let d = 0; d < 4; d++) { const n = beside(s.w, s.h, c, d); if (n >= 0) deg += need[n] + (n === player ? 1 : 0); }
      // vào được mà không có lối ra
      if (deg < 2) return true;
    }
    return false;
  };
  const walk = (player: number): boolean => {
    if (left === 0) return player === s.exit;
    if (++nodes > 20_000 || dead(player)) return false;
    const options: { d: number; to: number; deg: number }[] = [];
    for (let d = 0; d < 4; d++) {
      const to = beside(s.w, s.h, player, d);
      if (to < 0 || need[to] <= 0 || (to === s.exit && left > 1)) continue;
      let deg = 0;
      for (let e = 0; e < 4; e++) { const n = beside(s.w, s.h, to, e); if (n >= 0 && need[n] > 0) deg++; }
      options.push({ d, to, deg });
    }
    options.sort((a, b) => a.deg - b.deg);
    for (const o of options) {
      need[o.to]--; left--; path.push(o.d);
      if (walk(o.to)) return true;
      need[o.to]++; left++; path.pop();
    }
    return false;
  };
  return walk(s.player) ? path : null;
}

export const PRESSURE_PLATES: PuzzleRules<PressurePlatesState> = {
  kind: 'pressure_plates',
  nameVi: 'Bệ áp lực',
  goalVi: () => 'Giẫm hết mọi bệ, rồi bước vào bệ cửa cuối cùng.',
  howVi: ['Bước khỏi bệ thì bệ chìm xuống, không quay lại được.', 'Bệ có hai chấm phải giẫm hai lần mới chìm.', 'Bệ cửa chỉ mở khi mọi bệ khác đã chìm.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = PLATE_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 20 + level);
    let best: { cells: number[]; dirs: number[]; score: number } | undefined;
    for (let attempt = 0; attempt < 80; attempt++) {
      const visits = new Uint8Array(L.w * L.h);
      let at = rng.int(0, L.w * L.h - 1), twice = 0;
      const cells = [at], dirs: number[] = [];
      visits[at] = 1;
      while (cells.length < L.len) {
        const prev = cells[cells.length - 2] ?? -1;
        const options: { d: number; to: number; w: number }[] = [];
        for (let d = 0; d < 4; d++) {
          const to = beside(L.w, L.h, at, d);
          if (to < 0 || to === prev) continue;
          if (visits[to] === 0) {
            let deg = 0;
            for (let e = 0; e < 4; e++) { const n = beside(L.w, L.h, to, e); if (n >= 0 && !visits[n]) deg++; }
            options.push({ d, to, w: deg });
          } else if (visits[to] === 1 && twice < L.twice && to !== cells[0]) options.push({ d, to, w: 2.5 });
        }
        if (!options.length) break;
        // thường đi sát rìa để đường dài, thỉnh thoảng rẽ bất ngờ
        options.sort((a, b) => a.w - b.w);
        const pick = rng.chance(0.72) ? options[0] : rng.pick(options);
        if (visits[pick.to]) twice++;
        visits[pick.to]++;
        at = pick.to;
        cells.push(at);
        dirs.push(pick.d);
      }
      // bệ cửa chỉ được giẫm một lần, nằm cuối đường
      while (cells.length > 4 && visits[cells[cells.length - 1]] > 1) { visits[cells.pop()!]--; dirs.pop(); }
      const doubles = visits.reduce((n, v) => n + (v > 1 ? 1 : 0), 0);
      const score = Math.min(cells.length, L.len) * 4 + doubles - offBand(cells.length, L.len - 2, L.len);
      if (!best || score > best.score) best = { cells, dirs, score };
      if (cells.length >= L.len - 1 && doubles >= Math.floor(L.twice * 0.6)) break;
    }
    const { cells, dirs } = best!;
    const base: number[] = new Array(L.w * L.h).fill(0);
    for (const c of cells) base[c]++;
    const need = [...base];
    need[cells[0]]--;
    return { w: L.w, h: L.h, need, base, player: cells[0], exit: cells[cells.length - 1], route: dirs, at: 0 };
  },
  moveCount: () => 4,
  apply: plateMove,
  solved: (s) => s.player === s.exit && platesLeft(s) === 0,
  solve: (s) => (s.at >= 0 ? s.route.slice(s.at) : plateSearch(s)),
  methodVi: () => 'Tìm bệ chỉ còn một lối vào: bệ đó phải đi sớm, nếu không sẽ bị bỏ lại. Đừng cắt bàn thành hai nửa.',
  focus(s, dir) {
    const to = beside(s.w, s.h, s.player, dir);
    const next = PRESSURE_PLATES.solve(s) ?? [dir];
    // chỉ ra chặng đi sắp tới, không chỉ một ô
    const out: number[] = [];
    let cur: PressurePlatesState | null = s;
    for (const d of next.slice(0, 4)) { cur = cur && plateMove(cur, d); if (cur) out.push(cur.player); }
    return out.length ? [out[out.length - 1]] : [to];
  },
  whereVi(s, dir) {
    const [cell] = PRESSURE_PLATES.focus(s, dir);
    return `Vài bước nữa nên có mặt ở ${cellVi(s.w, cell)}.`;
  },
  moveVi: (_s, dir) => `Bước ${DIR_VI[dir]}.`,
};

// ------------------------------------------------------------------ kênh gió

export interface WindChannelsState { w: number; h: number; rock: readonly number[]; seeds: readonly number[]; nests: readonly number[] }

const WIND_LEVELS = [
  { w: 6, h: 6, rocks: 5, seeds: 2, lo: 5, hi: 6 }, { w: 7, h: 6, rocks: 7, seeds: 2, lo: 7, hi: 9 }, { w: 8, h: 7, rocks: 10, seeds: 2, lo: 9, hi: 12 },
  { w: 7, h: 7, rocks: 8, seeds: 3, lo: 10, hi: 13 }, { w: 8, h: 7, rocks: 10, seeds: 3, lo: 14, hi: 19 },
] as const;
const windKey = (s: WindChannelsState) => s.seeds.reduce((k, c) => k * 128 + c, 0);
const windDone = (s: WindChannelsState) => s.seeds.every((c, i) => c === s.nests[i]);
function windMove(s: WindChannelsState, dir: number): WindChannelsState | null {
  // hạt ở đầu gió bay trước, hạt sau dừng sát hạt trước
  const order = s.seeds.map((_, i) => i).sort((a, b) => {
    const pos = (c: number) => (dir === 0 ? Math.floor(c / s.w) : dir === 2 ? -Math.floor(c / s.w) : dir === 1 ? -(c % s.w) : c % s.w);
    return pos(s.seeds[a]) - pos(s.seeds[b]);
  });
  const seeds = [...s.seeds];
  let moved = false;
  for (const i of order) {
    for (;;) {
      const n = beside(s.w, s.h, seeds[i], dir);
      if (n < 0 || s.rock[n] || seeds.includes(n)) break;
      seeds[i] = n;
      moved = true;
    }
  }
  return moved ? { ...s, seeds } : null;
}

export const WIND_CHANNELS: PuzzleRules<WindChannelsState> = {
  kind: 'wind_channels',
  nameVi: 'Kênh gió',
  goalVi: (s) => `Thổi ${s.seeds.length} hạt giống về đúng tổ cùng màu, cùng một lúc.`,
  howVi: ['Chọn hướng gió. Mọi hạt cùng bay tới khi gặp đá hoặc gặp nhau.', 'Dùng hạt này chặn hạt kia.', 'Xong khi mọi hạt nằm đúng tổ cùng lúc.'],
  make(seed, rawLevel) {
    const level = levelOf(rawLevel);
    const L = WIND_LEVELS[level - 1];
    const rng = new PuzzleRng(seed, 30 + level);
    let best: { s: WindChannelsState; off: number } | undefined;
    for (let attempt = 0; attempt < 60; attempt++) {
      const cells = rng.shuffle(Array.from({ length: L.w * L.h }, (_, c) => c));
      const rock: number[] = new Array(L.w * L.h).fill(0);
      for (const c of cells.slice(0, L.rocks)) rock[c] = 1;
      const base: WindChannelsState = { w: L.w, h: L.h, rock, seeds: cells.slice(L.rocks, L.rocks + L.seeds), nests: [] };
      const all = bfsAll(base, { key: windKey, moves: 4, apply: windMove, cap: 6000 });
      const pool = all.filter((n) => n.depth >= L.lo && n.depth <= L.hi);
      const pick = pool.length ? rng.pick(pool) : all[all.length - 1];
      if (pick.depth < 1) continue;
      const off = offBand(pick.depth, L.lo, L.hi);
      if (!best || off < best.off) best = { s: { ...base, nests: pick.s.seeds }, off };
      if (off === 0) break;
    }
    return best?.s ?? { w: 4, h: 4, rock: new Array(16).fill(0), seeds: [0, 5], nests: [3, 7] };
  },
  moveCount: () => 4,
  apply: windMove,
  solved: windDone,
  solve: (s) => bfsSolve(s, { key: windKey, moves: 4, apply: windMove, done: windDone, cap: 20_000 }),
  methodVi: () => 'Xem tổ nào khó vào nhất (không có đá chắn cạnh tổ). Hạt còn lại phải làm vật chắn cho nó.',
  focus(s, dir) {
    const n = windMove(s, dir);
    return n ? n.seeds.filter((c, i) => c !== s.seeds[i]) : [];
  },
  whereVi(s, dir) {
    const n = windMove(s, dir);
    const moved = n ? n.seeds.filter((c, i) => c !== s.seeds[i]) : [];
    return moved.length ? `Sau cơn gió tới, có hạt phải nằm ở ${cellVi(s.w, moved[0])}.` : 'Nhìn lại vị trí các hạt.';
  },
  moveVi: (_s, dir) => `Cho gió thổi ${DIR_VI[dir]}.`,
};
