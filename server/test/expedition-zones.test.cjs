// Kiểm 14 khu con bằng loang theo đúng thứ tự giải câu đố: mọi thứ tới được, cổng khớp hai chiều, đủ số lượng, ảnh đúng cỡ.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const shared = require('../dist/shared/src/index.js');

function findBundle() {
  for (let dir = __dirname; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const hit = path.join(dir, 'database-astral-expedition');
    if (fs.existsSync(hit)) return hit;
  }
  throw new Error('Không thấy database-astral-expedition');
}

const BUNDLE = findBundle();
const MAPS = path.join(BUNDLE, 'maps');
const T = 32;
const WALKABLE = new Set([1, 2, 3, 6, 7, 8]);
const WATER = 5;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => `${x},${y}`;
const pngSize = (file) => {
  const b = fs.readFileSync(file).subarray(0, 24);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};
const loadTmj = (id) => JSON.parse(fs.readFileSync(path.join(MAPS, id, `${id}.tmj`), 'utf8'));
const between = (n, lo, hi, what) => assert.ok(n >= lo && n <= hi, `${what}: ${n}, cần ${lo}–${hi}`);

const ZONES = shared.EXPEDITION_ZONES;
const REALM_IDS = shared.EXPEDITION_REALMS.map((r) => r.mapId);
const WORLDS = new Map(ZONES.map((zone) => {
  const tmj = loadTmj(zone.zoneId);
  const layer = (name) => tmj.layers.find((l) => l.name === name);
  const data = layer('ground').data;
  const gid = (x, y) => (x < 0 || y < 0 || x >= tmj.width || y >= tmj.height ? 0 : data[y * tmj.width + x]);
  const doorOf = new Map();
  for (const p of zone.puzzles) for (const [x, y] of p.opensTiles ?? []) doorOf.set(key(x, y), [...(doorOf.get(key(x, y)) ?? []), p.puzzleId]);
  const links = new Map(); // thang, dây leo: đi được cả hai chiều
  for (const o of layer('traversal')?.objects ?? []) {
    const prop = (n) => o.properties.find((p) => p.name === n).value;
    const from = [Math.floor(o.x / T), Math.floor(o.y / T)];
    const to = [prop('toX'), prop('toY')];
    links.set(key(...from), to);
    links.set(key(...to), from);
  }
  return [zone.zoneId, { zone, tmj, layer, gid, doorOf, links }];
}));

/** Các ô tới được từ điểm xuất phát khi đã giải `solved`. */
function flood({ zone, gid, doorOf, links }, solved) {
  const from = zone.spec.spawn;
  const open = (x, y) => WALKABLE.has(gid(x, y)) && (!doorOf.has(key(x, y)) || doorOf.get(key(x, y)).some((id) => solved.has(id)));
  const seen = new Set([key(from.x, from.y)]);
  const queue = [[from.x, from.y]];
  for (let i = 0; i < queue.length; i++) {
    const link = links.get(key(...queue[i]));
    const near = SIDES.map(([dx, dy]) => [queue[i][0] + dx, queue[i][1] + dy]);
    for (const [x, y] of link ? [...near, link] : near) {
      if (!seen.has(key(x, y)) && open(x, y)) {
        seen.add(key(x, y));
        queue.push([x, y]);
      }
    }
  }
  return seen;
}

/** Giải hết câu đố tới được, trừ `ban`; trả lại vùng tới được và các câu đã giải. */
function solveAll(world, ban) {
  const solved = new Set();
  for (;;) {
    const seen = flood(world, solved);
    const next = world.zone.puzzles.filter((p) => p.puzzleId !== ban && !solved.has(p.puzzleId) && seen.has(key(p.x, p.y)) && (p.requiresPuzzles ?? []).every((id) => solved.has(id)));
    if (!next.length) return { seen, solved };
    next.forEach((p) => solved.add(p.puzzleId));
  }
}

function spots(zone) {
  const s = zone.spec;
  return [
    ...zone.portals.map((o) => [o.portalId, o]), ...s.restAnchors.map((o) => [o.anchorId, o]), ...s.chests.map((o) => [o.chestId, o]), ...(s.npcSlots ?? []).map((o) => [o.slotId, o]),
    ...(s.loreSpots ?? []).map((o) => [o.loreId, o]), ...(s.resourceNodes ?? []).map((o) => [o.nodeId, o]), ...zone.puzzles.map((o) => [o.puzzleId, o]),
    ...zone.wildSpots.map((o, i) => [`${zone.zoneId}_pack_${i + 1}`, o]), ...(zone.champion ? [[zone.champion.championId, zone.champion]] : []),
  ];
}
const touches = (seen, o) => (o.kind === 'fish' && o.nodeId ? SIDES.some(([a, b]) => seen.has(key(o.x + a, o.y + b))) : seen.has(key(o.x, o.y)));

test('đủ 14 khu, mỗi vùng gốc một vùng hoang và một hầm', () => {
  assert.equal(ZONES.length, 14);
  for (const m of REALM_IDS) {
    for (const kind of ['wilds', 'dungeon']) {
      const zone = shared.EXPEDITION_ZONES_BY_ID[`${m}-${kind}`];
      assert.ok(zone, `thiếu ${m}-${kind}`);
      assert.equal(zone.kind, kind);
      assert.equal(zone.mapId, m);
      assert.equal(zone.spec.zoneId, zone.zoneId);
      assert.equal(zone.spec.mapId, m);
      assert.deepEqual([...zone.spec.gatekeeperIds], []);
    }
  }
  const names = ZONES.map((z) => z.nameVi);
  assert.equal(new Set(names).size, 14, 'tên khu bị trùng');
});

test('id không trùng ở cả 14 khu và 7 vùng gốc', () => {
  const seen = new Set();
  const add = (id) => {
    assert.ok(!seen.has(id), `trùng id ${id}`);
    seen.add(id);
  };
  for (const r of shared.EXPEDITION_REALMS) {
    r.restAnchors.forEach((o) => add(o.anchorId));
    r.chests.forEach((o) => add(o.chestId));
    (r.npcSlots ?? []).forEach((o) => add(o.slotId));
    (r.loreSpots ?? []).forEach((o) => add(o.loreId));
    (r.resourceNodes ?? []).forEach((o) => add(o.nodeId));
    (shared.EXPEDITION_REALM_PORTALS[r.mapId] ?? []).forEach((o) => add(o.portalId));
  }
  for (const zone of ZONES) {
    for (const [id] of spots(zone)) {
      assert.ok(id.startsWith(`${zone.zoneId}_`), `${id} không theo mẫu tên`);
      add(id);
    }
  }
});

test('cổng khớp hai chiều và điều kiện có thật', () => {
  const all = new Map();
  for (const m of REALM_IDS) for (const p of shared.EXPEDITION_REALM_PORTALS[m]) all.set(p.portalId, { ...p, area: m });
  for (const zone of ZONES) for (const p of zone.portals) all.set(p.portalId, { ...p, area: zone.zoneId });
  const gatekeepers = new Set(shared.EXPEDITION_REALMS.flatMap((r) => r.gatekeeperIds));
  const champions = new Set(ZONES.map((z) => z.champion?.championId).filter(Boolean));
  const puzzles = new Set(ZONES.flatMap((z) => z.puzzles.map((p) => p.puzzleId)));
  for (const p of all.values()) {
    const other = all.get(p.toPortalId);
    assert.ok(other, `${p.portalId} trỏ tới cổng không có: ${p.toPortalId}`);
    assert.equal(other.area, p.to, `${p.portalId} ghi sai khu đích`);
    assert.equal(other.toPortalId, p.portalId, `${p.portalId} và ${other.portalId} không khớp hai chiều`);
    assert.equal(other.to, p.area);
    (p.requiresGatekeepers ?? []).forEach((id) => assert.ok(gatekeepers.has(id), `${p.portalId}: ${id}`));
    (p.requiresPuzzles ?? []).forEach((id) => assert.ok(puzzles.has(id), `${p.portalId}: ${id}`));
    if (p.requiresChampion) assert.ok(champions.has(p.requiresChampion), p.requiresChampion);
    assert.ok(p.labelVi.length > 0);
  }
  for (const m of REALM_IDS) {
    const tos = shared.EXPEDITION_REALM_PORTALS[m].map((p) => p.to).sort();
    assert.deepEqual(tos, [`${m}-dungeon`, `${m}-wilds`], `${m} phải nối với vùng hoang và hầm của nó`);
    const wilds = shared.EXPEDITION_ZONES_BY_ID[`${m}-wilds`];
    assert.ok(wilds.portals.some((p) => p.to === `${m}-dungeon`), `${m}: vùng hoang phải có cửa xuống hầm`);
    // lối tắt từ hầm về chỉ mở sau khi hạ Quán Quân, nên không ai vào hầm bằng cửa sau
    const short = shared.EXPEDITION_REALM_PORTALS[m].find((p) => p.to === `${m}-dungeon`);
    assert.equal(short.requiresChampion, `${m}-dungeon_champion`);
  }
});

test('đủ 15 loại câu đố (013 thêm crystal_switch, statue_gaze, rune_cube), rải khắp 7 vùng và khó dần', () => {
  const kinds = new Set(ZONES.flatMap((z) => z.puzzles.map((p) => p.kind)));
  assert.deepEqual([...kinds].sort(), ['balance_weights', 'constellation', 'crystal_switch', 'echo_melody', 'ice_slide', 'light_beam', 'lights_out', 'pressure_plates', 'push_blocks',
    'rotating_path', 'rune_cube', 'rune_memory', 'statue_gaze', 'water_valves', 'wind_channels']);
  const mean = REALM_IDS.map((m) => {
    const list = ZONES.filter((z) => z.mapId === m).flatMap((z) => z.puzzles);
    list.forEach((p) => between(p.level, 1, 5, `${p.puzzleId} mức`));
    return list.reduce((a, p) => a + p.level, 0) / list.length;
  });
  for (let i = 1; i < mean.length; i++) assert.ok(mean[i] >= mean[i - 1], `câu đố vùng ${i + 1} (${mean[i].toFixed(2)}) dễ hơn vùng ${i} (${mean[i - 1].toFixed(2)})`);
  assert.equal(new Set(ZONES.flatMap((z) => z.puzzles.map((p) => p.seed))).size, ZONES.flatMap((z) => z.puzzles).length, 'hai câu đố trùng hạt giống');
});

for (const world of WORLDS.values()) {
  const { zone, tmj, layer, gid, doorOf, links } = world;
  const spec = zone.spec;
  const id = zone.zoneId;
  const wilds = zone.kind === 'wilds';
  const { seen: full, solved } = solveAll(world);

  test(`${id}: kích thước, lớp và ảnh nền`, () => {
    assert.equal(tmj.width, spec.width);
    assert.equal(tmj.height, spec.height);
    if (wilds) assert.ok(tmj.width >= 144 && tmj.height >= 96);
    else assert.ok(tmj.width >= 96 && tmj.height >= 72);
    assert.equal(tmj.properties.find((p) => p.name === 'mapId').value, id);
    assert.equal(layer('ground').data.length, tmj.width * tmj.height);
    assert.ok(layer('ground').data.every((g) => g >= 1 && g <= 8), 'gid ngoài 1..8');
    const W = tmj.width * T;
    const H = tmj.height * T;
    assert.ok(Math.max(W, H) <= 8192);
    const dir = path.join(MAPS, id);
    if (Math.max(W, H) > 4096) {
      for (let cy = 0; cy * 1024 < H; cy++) {
        for (let cx = 0; cx * 1024 < W; cx++) {
          assert.deepEqual(pngSize(path.join(dir, `terrain-${cx}-${cy}.png`)), [Math.min(1024, W - cx * 1024), Math.min(1024, H - cy * 1024)], `mảnh ${cx}-${cy}`);
        }
      }
    } else assert.deepEqual(pngSize(path.join(dir, 'terrain.png')), [W, H]);
    const [sw, sh] = pngSize(path.join(dir, 'map-small.png'));
    assert.ok(Math.abs(sw / sh - W / H) < 0.01, 'ảnh thu nhỏ sai tỉ lệ');
    const [aw, ah] = pngSize(path.join(dir, 'occluders.png'));
    assert.ok(Math.max(aw, ah) <= 8192);
    assert.ok(layer('occluders').objects.length > 0, 'chưa có lớp che');
    for (const o of layer('occluders').objects) {
      const prop = (n) => o.properties.find((p) => p.name === n).value;
      assert.ok(prop('sx') + o.width <= aw && prop('sy') + o.height <= ah, `${o.name} nằm ngoài ảnh lớp che`);
      assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.width <= W && o.y + o.height <= H, `${o.name} nằm ngoài bản đồ`);
      assert.ok(Number.isFinite(prop('sortY')));
    }
  });

  test(`${id}: đủ số lượng`, () => {
    between(spec.restAnchors.length, wilds ? 4 : 2, wilds ? 9 : 6, 'trạm nghỉ (013: thêm trạm dọc đường chính, cách nhau khoảng 40 bước)');
    between(spec.chests.length, 10, 14, 'rương');
    assert.ok(spec.chests.some((c) => c.hidden), 'thiếu rương ẩn');
    between(spec.npcSlots.length, 2, 3, 'dân');
    between(spec.loreSpots.length, 3, 5, 'bia đá');
    between(spec.resourceNodes.length, 12, 16, 'điểm khai thác');
    between(zone.wildSpots.length, wilds ? 10 : 6, wilds ? 14 : 8, 'đàn quái');
    between(zone.puzzles.length, wilds ? 1 : 3, wilds ? 3 : 6, 'câu đố (013: thêm một câu phụ loại mới của agent 9)');
    if (!wilds) assert.ok(zone.champion, 'hầm phải có Quán Quân');
    assert.ok(zone.mainPath.length >= 5, 'đường chính quá ít mốc');
  });

  test(`${id}: id đánh số liền mạch từ 1`, () => {
    const lists = { anchor: spec.restAnchors.map((o) => o.anchorId), chest: spec.chests.map((o) => o.chestId), npc: spec.npcSlots.map((o) => o.slotId), lore: spec.loreSpots.map((o) => o.loreId),
      node: spec.resourceNodes.map((o) => o.nodeId), portal: zone.portals.map((o) => o.portalId), puzzle: zone.puzzles.map((o) => o.puzzleId) };
    for (const [kind, ids] of Object.entries(lists)) {
      ids.forEach((v, i) => assert.match(v, new RegExp(`^${id}_${kind}_0*${i + 1}$`), `${v} phải là số ${i + 1}`));
    }
  });

  test(`${id}: mọi câu đố giải được theo thứ tự, câu bắt buộc mở đường thật`, () => {
    for (const p of zone.puzzles) {
      assert.ok(solved.has(p.puzzleId), `${p.puzzleId} không tới được`);
      assert.ok(p.titleVi && p.hintVi, p.puzzleId);
      const doors = p.opensTiles ?? [];
      assert.ok(doors.length || p.optional, `${p.puzzleId} bắt buộc mà không mở gì`);
      for (const [x, y] of doors) {
        assert.equal(gid(x, y), 7, `${p.puzzleId}: ô cửa (${x},${y}) phải là gid 7`);
        assert.ok(full.has(key(x, y)), `${p.puzzleId}: ô cửa (${x},${y}) không chạm tới`);
      }
      if (doors.length) {
        const gain = full.size - solveAll(world, p.puzzleId).seen.size;
        assert.ok(gain >= 12, `${p.puzzleId} chỉ mở thêm ${gain} ô`);
      }
    }
    // ô gid 7 nào cũng thuộc về một câu đố
    for (let y = 0; y < tmj.height; y++) for (let x = 0; x < tmj.width; x++) if (gid(x, y) === 7) assert.ok(doorOf.has(key(x, y)), `cửa (${x},${y}) không có chủ`);
  });

  test(`${id}: hai bên mỗi cửa đều dẫn tới đâu đó`, () => {
    // Bắt lỗi cầu cụt: cửa mở ra một mẩu đất không có gì.
    const items = new Set(spots(zone).map(([, o]) => key(o.x, o.y)));
    const left = new Set(doorOf.keys());
    const pocket = (start) => {
      const seen = new Set([start]);
      const queue = [start.split(',').map(Number)];
      for (let i = 0; i < queue.length; i++) {
        for (const [dx, dy] of SIDES) {
          const k = key(queue[i][0] + dx, queue[i][1] + dy);
          if (!seen.has(k) && !doorOf.has(k) && WALKABLE.has(gid(queue[i][0] + dx, queue[i][1] + dy))) {
            seen.add(k);
            queue.push([queue[i][0] + dx, queue[i][1] + dy]);
          }
        }
      }
      return seen;
    };
    while (left.size) {
      const first = left.values().next().value;
      const group = [first];
      left.delete(first);
      for (let i = 0; i < group.length; i++) {
        const [gx, gy] = group[i].split(',').map(Number);
        for (const [dx, dy] of SIDES) if (left.delete(key(gx + dx, gy + dy))) group.push(key(gx + dx, gy + dy));
      }
      const sides = new Set(group.flatMap((k) => {
        const [gx, gy] = k.split(',').map(Number);
        return SIDES.map(([dx, dy]) => key(gx + dx, gy + dy)).filter((n) => !doorOf.has(n) && WALKABLE.has(gid(...n.split(',').map(Number))));
      }));
      for (const n of sides) {
        const area = pocket(n);
        assert.ok(area.size >= 40 || [...area].some((k) => items.has(k)), `cửa (${first}) mở sang (${n}) là chỗ cụt, chỉ ${area.size} ô và không có gì`);
      }
    }
  });

  test(`${id}: mọi thứ tới được, đứng trên ô đi được, ghi đúng câu đố cần giải trước`, () => {
    assert.ok(WALKABLE.has(gid(spec.spawn.x, spec.spawn.y)));
    const without = new Map(zone.puzzles.map((p) => [p.puzzleId, solveAll(world, p.puzzleId).seen]));
    for (const [name, o] of spots(zone)) {
      const fish = o.kind === 'fish' && o.nodeId;
      if (fish) assert.equal(gid(o.x, o.y), WATER, `${name} phải nằm trên nước`);
      else assert.ok(WALKABLE.has(gid(o.x, o.y)), `${name} (${o.x},${o.y}) nằm trên ô chặn`);
      assert.ok(!doorOf.has(key(o.x, o.y)), `${name} nằm trên cửa`);
      assert.ok(touches(full, o), `${name} (${o.x},${o.y}) không tới được`);
      const need = zone.puzzles.map((p) => p.puzzleId).filter((q) => q !== o.puzzleId && !touches(without.get(q), o));
      const said = new Set(o.requiresPuzzles ?? []);
      need.forEach((q) => assert.ok(said.has(q), `${name} cần ${q} mà dữ liệu không ghi`));
      if (!o.puzzleId) assert.deepEqual([...said].sort(), need.sort(), `${name}: câu đố cần giải trước không khớp bản đồ`);
    }
    for (const a of spec.restAnchors) for (const [dx, dy] of SIDES) assert.ok(full.has(key(a.x + dx, a.y + dy)), `${a.anchorId} bị vướng cạnh`);
  });

  test(`${id}: không hai vật nào chồng lên nhau`, () => {
    const at = new Map();
    for (const [name, o] of spots(zone)) {
      assert.ok(!at.has(key(o.x, o.y)), `${name} trùng ô với ${at.get(key(o.x, o.y))}`);
      at.set(key(o.x, o.y), name);
    }
    for (const a of [...zone.portals, ...zone.puzzles]) {
      for (const [name, o] of spots(zone)) if (o !== a) assert.ok(Math.max(Math.abs(o.x - a.x), Math.abs(o.y - a.y)) >= 2, `${name} quá sát ${a.portalId ?? a.puzzleId}`);
    }
  });

  test(`${id}: đường chính đi được từ đầu tới cuối`, () => {
    let from = spec.spawn;
    let total = 0;
    for (const step of zone.mainPath) {
      assert.ok(full.has(key(step.x, step.y)), `mốc "${step.labelVi}" (${step.x},${step.y}) không tới được`);
      const far = new Map([[key(from.x, from.y), 0]]);
      const queue = [[from.x, from.y]];
      for (let i = 0; i < queue.length && !far.has(key(step.x, step.y)); i++) {
        for (const [dx, dy] of SIDES) {
          const k = key(queue[i][0] + dx, queue[i][1] + dy);
          if (!far.has(k) && full.has(k)) {
            far.set(k, far.get(key(...queue[i])) + 1);
            queue.push([queue[i][0] + dx, queue[i][1] + dy]);
          }
        }
      }
      assert.ok(far.has(key(step.x, step.y)), `không có đường tới "${step.labelVi}"`);
      total += far.get(key(step.x, step.y));
      from = step;
    }
    assert.ok(total >= 200, `đường chính chỉ dài ${total} ô`);
  });

  if (!wilds) {
    test(`${id}: Quán Quân chỉ tới được khi đã giải mọi câu bắt buộc`, () => {
      for (const p of zone.puzzles.filter((q) => !q.optional)) {
        assert.ok(!solveAll(world, p.puzzleId).seen.has(key(zone.champion.x, zone.champion.y)), `bỏ ${p.puzzleId} vẫn tới được Quán Quân`);
      }
      const back = zone.portals.at(-1);
      assert.equal(back.to, zone.mapId);
      assert.equal(back.requiresChampion, zone.champion.championId);
    });
  }

  test(`${id}: hai đầu thang, dây leo đều đứng được`, () => {
    for (const k of links.keys()) assert.ok(full.has(k), `đầu thang (${k}) không tới được`);
  });

  test(`${id}: bẫy nằm trên chỗ đi được, không đè điểm mốc`, () => {
    for (const h of layer('hazards').objects) {
      // hợp đồng 4.2: slow, push có từ trước; đợt 013 thêm 6 loại
      assert.ok(['slow', 'push', 'ice', 'thorns', 'rockfall', 'geyser', 'dark', 'heat'].includes(h.type), h.type);
      for (const k of ['x', 'y', 'width', 'height']) assert.equal(h[k] % T, 0, `${h.name}: ${k} phải là bội số ${T}`);
      if (['rockfall', 'geyser'].includes(h.type)) assert.ok(h.properties.find((p) => p.name === 'periodMs').value >= 1200, `${h.name}: nhịp quá nhanh`);
      let open = 0;
      const n = (h.width / T) * (h.height / T);
      for (let y = h.y / T; y < (h.y + h.height) / T; y++) for (let x = h.x / T; x < (h.x + h.width) / T; x++) if (full.has(key(x, y))) open++;
      assert.ok(open / n >= 0.4, `${h.name} chỉ có ${open}/${n} ô đi được`);
      for (const a of [...spec.restAnchors, ...zone.portals]) {
        assert.ok(!(a.x * T >= h.x && a.x * T < h.x + h.width && a.y * T >= h.y && a.y * T < h.y + h.height), `${h.name} đè lên điểm mốc (${a.x},${a.y})`);
      }
      if (h.type === 'push') for (const k of ['dx', 'dy']) between(h.properties.find((p) => p.name === k).value, -1, 1, `${h.name} ${k}`);
    }
  });

  test(`${id}: điểm ngắm cảnh đứng được, zoom 0.8–0.9`, () => {
    const vistas = layer('landmarks').objects.filter((o) => o.type === 'vista');
    assert.ok(vistas.length >= 2, 'cần ít nhất 2 điểm ngắm cảnh');
    for (const v of vistas) {
      between(v.properties.find((p) => p.name === 'zoom').value, 0.8, 0.9, `${v.name} zoom`);
      assert.ok(full.has(key(Math.floor(v.x / T), Math.floor(v.y / T))), `${v.name} không đứng được`);
    }
  });
}

test('cổng ở 7 vùng gốc đứng trên ô đi được, không đè điểm mốc cũ', () => {
  for (const realm of shared.EXPEDITION_REALMS) {
    const tmj = loadTmj(realm.mapId);
    const data = tmj.layers.find((l) => l.name === 'ground').data;
    const marks = [realm.spawn, realm.bossAltar, ...realm.restAnchors, ...realm.chests, ...(realm.npcSlots ?? []), ...(realm.loreSpots ?? []), ...(realm.resourceNodes ?? [])];
    for (const p of shared.EXPEDITION_REALM_PORTALS[realm.mapId]) {
      assert.ok(WALKABLE.has(data[p.y * tmj.width + p.x]), `${p.portalId} nằm trên ô chặn`);
      marks.forEach((o) => assert.ok(Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) >= 2, `${p.portalId} đè lên điểm mốc (${o.x},${o.y})`));
    }
  }
});

test('ảnh cổng, cửa dùng chung đủ 7 vùng', () => {
  for (const realm of shared.EXPEDITION_REALMS) {
    assert.deepEqual(pngSize(path.join(MAPS, 'zone-kit', `portal-${realm.theme}.png`)), [480, 96]);
    assert.deepEqual(pngSize(path.join(MAPS, 'zone-kit', `door-${realm.theme}.png`)), [32, 56]);
  }
  assert.deepEqual(pngSize(path.join(MAPS, 'zone-kit', 'door.png')), [32, 56]);
});

test('14 khu và ảnh chung nặng không quá 120 MB', () => {
  let bytes = 0;
  for (const d of [...ZONES.map((z) => z.zoneId), 'zone-kit']) for (const f of fs.readdirSync(path.join(MAPS, d))) bytes += fs.statSync(path.join(MAPS, d, f)).size;
  assert.ok(bytes <= 120 * 1024 * 1024, `${(bytes / 1048576).toFixed(1)} MB`);
});
