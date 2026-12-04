// Kiểm 7 bản đồ vùng bằng loang từ điểm xuất phát: mọi điểm mốc tới được đúng lúc, Gác Cổng chặn thật.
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
const WALKABLE = new Set([1, 2, 3, 6, 7, 8]); // 7 = rào Gác Cổng, chỉ đi được khi con gác đã bị hạ
const WATER = 5;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => `${x},${y}`;

function loadMap(realm) {
  const tmj = JSON.parse(fs.readFileSync(path.join(BUNDLE, 'maps', realm.mapId, `${realm.mapId}.tmj`), 'utf8'));
  const layer = (name) => tmj.layers.find((l) => l.name === name);
  const data = layer('ground').data;
  const barrierOwner = new Map();
  for (const id of realm.gatekeeperIds) {
    for (const [x, y] of shared.GATEKEEPER_SPOTS[id].barrier) barrierOwner.set(key(x, y), id);
  }
  const links = new Map();
  for (const o of layer('traversal')?.objects ?? []) {
    const prop = (n) => o.properties.find((p) => p.name === n).value;
    const from = [Math.floor(o.x / 32), Math.floor(o.y / 32)];
    const to = [prop('toX'), prop('toY')];
    links.set(key(...from), to);
    links.set(key(...to), from);
  }
  const gid = (x, y) => (x < 0 || y < 0 || x >= tmj.width || y >= tmj.height ? 0 : data[y * tmj.width + x]);
  return { tmj, layer, gid, barrierOwner, links };
}

/** Các ô tới được từ điểm xuất phát khi đã hạ `cleared`. */
function flood(map, realm, cleared, { useLinks = true } = {}) {
  const open = (x, y) => {
    if (!WALKABLE.has(map.gid(x, y))) return false;
    const owner = map.barrierOwner.get(key(x, y));
    return !owner || cleared.has(owner);
  };
  const seen = new Set();
  const queue = [];
  const push = (x, y) => {
    if (!seen.has(key(x, y)) && open(x, y)) {
      seen.add(key(x, y));
      queue.push([x, y]);
    }
  };
  push(realm.spawn.x, realm.spawn.y);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of SIDES) push(x + dx, y + dy);
    const link = useLinks && map.links.get(key(x, y));
    if (link) push(link[0], link[1]);
  }
  return seen;
}

const REALMS = shared.EXPEDITION_REALMS.map((realm) => {
  const map = loadMap(realm);
  const ids = realm.gatekeeperIds;
  // stages[i] = vùng đi được khi đã hạ i Gác Cổng đầu tiên
  const stages = ids.map((_, i) => flood(map, realm, new Set(ids.slice(0, i))));
  stages.push(flood(map, realm, new Set(ids)));
  return { realm, map, ids, stages };
});

for (const { realm, map, ids, stages } of REALMS) {
  const m = realm.mapId;
  const full = stages[ids.length];
  const spotOf = (id) => shared.GATEKEEPER_SPOTS[id];

  test(`${m}: kích thước và ảnh nền khớp realms.ts`, () => {
    assert.equal(map.tmj.width, realm.width);
    assert.equal(map.tmj.height, realm.height);
    const W = realm.width * 32;
    const H = realm.height * 32;
    assert.ok(Math.max(W, H) <= 8192, 'bản đồ quá lớn');
    const dir = path.join(BUNDLE, 'maps', m);
    if (Math.max(W, H) > 4096) {
      // hợp đồng 4.3: cạnh hơn 128 ô thì chỉ có mảnh nền 1024 px, không có terrain.png nguyên khối
      assert.ok(!fs.existsSync(path.join(dir, 'terrain.png')), 'bản đồ lớn không được có terrain.png nguyên khối');
      for (let cy = 0; cy * 1024 < H; cy++) {
        for (let cx = 0; cx * 1024 < W; cx++) {
          const png = fs.readFileSync(path.join(dir, `terrain-${cx}-${cy}.png`));
          assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Math.min(1024, W - cx * 1024), Math.min(1024, H - cy * 1024)], `mảnh ${cx}-${cy}`);
        }
      }
    } else {
      const png = fs.readFileSync(path.join(dir, 'terrain.png'));
      assert.equal(png.readUInt32BE(16), W, 'terrain.png phải đúng 32 px mỗi ô');
      assert.equal(png.readUInt32BE(20), H);
    }
  });

  test(`${m}: bẫy, điểm ngắm cảnh và chỗ nghỉ dọc đường`, () => {
    const TRAPS = ['slow', 'push', 'ice', 'thorns', 'rockfall', 'geyser', 'dark', 'heat'];
    const marks = [realm.spawn, realm.bossAltar, ...realm.restAnchors, ...realm.chests, ...(realm.npcSlots ?? []), ...(realm.loreSpots ?? [])];
    for (const h of map.layer('hazards')?.objects ?? []) {
      assert.ok(TRAPS.includes(h.type), `bẫy lạ ${h.type}`);
      for (const k of ['x', 'y', 'width', 'height']) assert.equal(h[k] % 32, 0, `${h.name}: ${k} phải là bội số 32`);
      let open = 0;
      const n = (h.width / 32) * (h.height / 32);
      for (let y = h.y / 32; y < (h.y + h.height) / 32; y++) for (let x = h.x / 32; x < (h.x + h.width) / 32; x++) if (full.has(key(x, y))) open++;
      assert.ok(open / n >= 0.4, `${h.name} chỉ có ${open}/${n} ô đi được`);
      for (const o of marks) assert.ok(!(o.x * 32 >= h.x && o.x * 32 < h.x + h.width && o.y * 32 >= h.y && o.y * 32 < h.y + h.height), `${h.name} đè điểm mốc (${o.x},${o.y})`);
      if (h.type === 'push') for (const k of ['dx', 'dy']) {
        const v = h.properties.find((p) => p.name === k).value;
        assert.ok(v >= -1 && v <= 1, `${h.name} ${k}=${v}`);
      }
    }
    const vistas = map.layer('landmarks').objects.filter((o) => o.type === 'vista');
    if (Math.max(realm.width, realm.height) > 128) assert.ok(vistas.length >= 3, 'bản đồ lớn cần ít nhất 3 điểm ngắm cảnh');
    for (const v of vistas) {
      const zoom = v.properties.find((p) => p.name === 'zoom').value;
      assert.ok(zoom >= 0.8 && zoom <= 0.9, `${v.name}: zoom ${zoom}`);
      assert.ok(full.has(key(Math.floor(v.x / 32), Math.floor(v.y / 32))), `${v.name} không đứng được`);
    }
  });

  test(`${m}: Gác Cổng chặn thật và tới được đúng thứ tự`, () => {
    ids.forEach((id, i) => {
      const g = spotOf(id);
      assert.ok(stages[i].has(key(g.x, g.y)), `${id} phải tới được sau khi hạ ${i} con trước`);
      assert.ok(g.barrier.length > 0, `${id} phải có rào`);
      for (const [x, y] of g.barrier) assert.equal(map.gid(x, y), 7, `rào ${id} tại ${x},${y} phải là gid 7`);
      const opened = stages[i + 1].size - stages[i].size;
      assert.ok(opened >= 60, `hạ ${id} phải mở thêm vùng mới (mở ${opened} ô)`);
      // rào có tác dụng: bỏ qua cả thang, dây thì con gác vẫn chặn
      const walkOnly = flood(map, realm, new Set(ids.slice(0, i)), { useLinks: false });
      if (i + 1 < ids.length) {
        const next = spotOf(ids[i + 1]);
        assert.ok(!stages[i].has(key(next.x, next.y)), `${ids[i + 1]} không được lộ ra khi chưa hạ ${id}`);
        assert.ok(!walkOnly.has(key(next.x, next.y)));
      }
    });
    const gid7 = map.layer('ground').data.reduce((n, v) => n + (v === 7 ? 1 : 0), 0);
    assert.equal(gid7, map.barrierOwner.size, 'mọi ô gid 7 phải thuộc rào của một Gác Cổng');
  });

  test(`${m}: Trùm và cổng ra chỉ tới được khi hạ hết Gác Cổng`, () => {
    for (const k of ['bossAltar', 'exitPortal']) {
      if (!realm[k]) continue;
      const at = key(realm[k].x, realm[k].y);
      assert.ok(full.has(at), `${k} phải tới được`);
      assert.ok(!stages[ids.length - 1].has(at), `${k} không được tới khi còn một Gác Cổng`);
    }
    if (realm.backPortal) assert.ok(stages[0].has(key(realm.backPortal.x, realm.backPortal.y)), 'cổng về phải ở ngay khu đầu');
  });

  test(`${m}: trạm nghỉ và rương mở đúng lúc, requiresGatekeepers khớp đường đi`, () => {
    const places = [...realm.restAnchors.map((a) => [a.anchorId, a]), ...realm.chests.map((c) => [c.chestId, c])];
    for (const [id, p] of places) {
      const need = p.requiresGatekeepers;
      assert.ok(Array.isArray(need), `${id} thiếu requiresGatekeepers`);
      assert.deepEqual([...need], ids.slice(0, need.length), `${id}: phải là các Gác Cổng đầu tiên, đúng thứ tự`);
      assert.ok(stages[need.length].has(key(p.x, p.y)), `${id} phải tới được khi hạ đủ`);
      if (need.length > 0) assert.ok(!stages[need.length - 1].has(key(p.x, p.y)), `${id} không được tới sớm hơn yêu cầu`);
    }
    for (const a of realm.restAnchors) {
      for (const [dx, dy] of SIDES) assert.ok(full.has(key(a.x + dx, a.y + dy)), `${a.anchorId} bị vướng cạnh ${dx},${dy}`);
    }
    assert.equal(realm.restAnchors[0].requiresGatekeepers.length, 0, 'trạm đầu là chỗ hồi sinh mặc định nên phải ở khu đầu');
  });

  test(`${m}: có 2–3 rương nhánh, ít nhất một rương ẩn và một lối tắt`, () => {
    assert.ok(realm.chests.length >= 3);
    assert.ok(realm.chests.some((c) => c.hidden), 'cần ít nhất một nơi bí mật');
    // lối tắt = thang/dây, hoặc rào của một Gác Cổng nằm ở hai chỗ tách rời
    const split = ids.some((id) => {
      const cells = spotOf(id).barrier;
      const group = [cells[0]];
      for (let i = 0; i < group.length; i++) {
        for (const c of cells) if (!group.includes(c) && Math.abs(c[0] - group[i][0]) + Math.abs(c[1] - group[i][1]) === 1) group.push(c);
      }
      return group.length < cells.length;
    });
    assert.ok(map.links.size > 0 || split, 'cần ít nhất một lối tắt');
  });

  test(`${m}: dân cư, bia truyện, điểm khai thác tới được và không chồng nhau`, () => {
    assert.ok(realm.npcSlots.length >= 3 && realm.loreSpots.length >= 3);
    assert.ok(realm.resourceNodes.length >= 14, 'cần đủ điểm khai thác');
    assert.ok(realm.lights.length >= 6, 'cần đủ nguồn sáng');
    for (const s of [...realm.npcSlots, ...realm.loreSpots]) {
      const id = s.slotId ?? s.loreId;
      assert.ok(full.has(key(s.x, s.y)), `${id} không tới được`);
      assert.notEqual(map.gid(s.x, s.y), 7, `${id} nằm trên rào`);
    }
    for (const n of realm.resourceNodes) {
      const need = n.requiresGatekeepers ?? [];
      assert.deepEqual([...need], ids.slice(0, need.length), `${n.nodeId}: requiresGatekeepers sai thứ tự`);
      const touch = (cells) =>
        n.kind === 'fish' ? SIDES.some(([dx, dy]) => cells.has(key(n.x + dx, n.y + dy))) : cells.has(key(n.x, n.y));
      if (n.kind === 'fish') assert.equal(map.gid(n.x, n.y), WATER, `${n.nodeId}: cá phải ở ô nước`);
      assert.ok(touch(stages[need.length]), `${n.nodeId} không tới được khi hạ đủ Gác Cổng`);
      if (need.length > 0) assert.ok(!touch(stages[need.length - 1]), `${n.nodeId} tới được sớm hơn ghi trong dữ liệu`);
    }
    for (const l of realm.lights) {
      assert.ok(l.x >= 0 && l.y >= 0 && l.x < realm.width && l.y < realm.height, 'đèn ra ngoài bản đồ');
      assert.ok(l.radius > 0);
    }
    // không có hai thứ tương tác cùng một ô
    const used = new Map();
    const claim = (id, x, y) => {
      assert.ok(!used.has(key(x, y)), `${id} trùng ô với ${used.get(key(x, y))} tại ${x},${y}`);
      used.set(key(x, y), id);
    };
    for (const a of realm.restAnchors) claim(a.anchorId, a.x, a.y);
    for (const c of realm.chests) claim(c.chestId, c.x, c.y);
    for (const s of realm.npcSlots) claim(s.slotId, s.x, s.y);
    for (const s of realm.loreSpots) claim(s.loreId, s.x, s.y);
    for (const n of realm.resourceNodes) claim(n.nodeId, n.x, n.y);
    for (const id of ids) claim(id, spotOf(id).x, spotOf(id).y);
    for (const k of ['bossAltar', 'exitPortal', 'backPortal']) if (realm[k]) claim(k, realm[k].x, realm[k].y);
  });

  test(`${m}: đàn quái và đường tuần của Gác Cổng nằm trên ô đi được`, () => {
    for (const [x, y] of shared.WILD_SPOTS[m]) {
      assert.ok([1, 2, 3].includes(map.gid(x, y)) && full.has(key(x, y)), `đàn quái ${x},${y} kẹt`);
    }
    ids.forEach((id, i) => {
      for (const [x, y] of spotOf(id).patrol) {
        assert.ok(stages[i].has(key(x, y)), `${id} tuần tới ô ${x},${y} không đi được`);
      }
    });
  });

  test(`${m}: lớp che (occluders) nằm trong bản đồ và trong ảnh ghép`, () => {
    const objs = map.layer('occluders').objects;
    assert.ok(objs.length >= 20, 'cần có cây, nhà, vòm che nhân vật');
    const atlas = fs.readFileSync(path.join(BUNDLE, 'maps', m, 'occluders.png'));
    const [aw, ah] = [atlas.readUInt32BE(16), atlas.readUInt32BE(20)];
    for (const o of objs) {
      const prop = (n) => o.properties.find((p) => p.name === n).value;
      assert.ok(prop('sx') >= 0 && prop('sx') + o.width <= aw && prop('sy') >= 0 && prop('sy') + o.height <= ah, `${o.name} ra ngoài ảnh`);
      assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.width <= realm.width * 32 && o.y + o.height <= realm.height * 32, `${o.name} ra ngoài bản đồ`);
      assert.ok(Number.isFinite(prop('sortY')));
    }
  });
}

test('7 vùng có bố cục khác nhau, không vùng nào là một dải ngang', () => {
  const shapes = new Set();
  for (const { realm, ids, stages, map } of REALMS) {
    const cells = [...stages[ids.length]].map((k) => k.split(',').map(Number));
    const ys = cells.map(([, y]) => y);
    const spread = (Math.max(...ys) - Math.min(...ys)) / realm.height;
    assert.ok(spread > 0.7, `${realm.mapId} chỉ dùng ${(spread * 100).toFixed(0)}% chiều cao`);
    shapes.add(map.layer('ground').data.join(''));
    // đường chính phải đổi hướng: các Gác Cổng và Trùm không nằm trên một hàng
    const row = [...ids.map((id) => shared.GATEKEEPER_SPOTS[id].y), realm.bossAltar.y];
    assert.ok(Math.max(...row) - Math.min(...row) >= 8, `${realm.mapId}: đường chính quá thẳng`);
  }
  assert.equal(shapes.size, 7);
});
