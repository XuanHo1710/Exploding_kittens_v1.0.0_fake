/**
 * Sổ Quái Vật và huy hiệu tính chất (phía client, đợt 014): xếp loài theo vùng, biến thể cạnh loài gốc,
 * ẩn loài chưa gặp, đếm tiến độ, chọn icon tính chất, tính chất của quái trong trận, dấu đàn quái trên bản đồ.
 * Không bật game, không mở trình duyệt: gộp mã client bằng esbuild rồi chạy thẳng trong node (vẽ trang bằng react-dom/server).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'client/src/expedition')) && ROOT !== path.dirname(ROOT)) ROOT = path.dirname(ROOT);
const esbuild = require(path.join(ROOT, 'client/node_modules/esbuild'));

// ------------------------------------------------------------------ trình duyệt giả

const badDraws = [];
function fakeCtx() {
  const numbers = (name, list) => { for (const v of list) if (typeof v !== 'number' || !Number.isFinite(v)) { badDraws.push(`${name}(${list.join(', ')})`); return; } };
  const state = { globalAlpha: 1, fillStyle: '#000', imageSmoothingEnabled: true };
  const ctx = {
    save() {}, restore() {}, setTransform() {}, translate(...a) { numbers('translate', a); }, scale(...a) { numbers('scale', a); }, rotate() {},
    beginPath() {}, moveTo() {}, lineTo() {}, fill() {}, stroke() {}, arc() {}, ellipse() {}, closePath() {}, clearRect() {}, strokeRect(...a) { numbers('strokeRect', a); },
    fillRect(...a) { numbers('fillRect', a); if (/NaN|undefined/.test(String(state.fillStyle))) badDraws.push(`fillStyle ${state.fillStyle}`); },
    drawImage(img, ...a) { numbers('drawImage', a); if (!img || !((img.naturalWidth ?? img.width) > 0)) badDraws.push('drawImage ảnh rỗng'); },
    fillText() {}, measureText: (t) => ({ width: String(t).length * 6 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
  };
  for (const key of Object.keys(state)) Object.defineProperty(ctx, key, { get: () => state[key], set: (v) => { if (key === 'globalAlpha' && !Number.isFinite(v)) badDraws.push(`globalAlpha ${v}`); state[key] = v; } });
  return ctx;
}
function fakeCanvas() {
  const canvas = { width: 300, height: 150, style: {} };
  let ctx;
  canvas.getContext = () => (ctx ??= fakeCtx());
  return canvas;
}
const saved = new Map();
globalThis.localStorage = { getItem: (k) => (saved.has(k) ? saved.get(k) : null), setItem: (k, v) => { saved.set(k, String(v)); } };
globalThis.document = { createElement: () => fakeCanvas(), createElementNS: () => fakeCanvas() };
globalThis.Image = class { set src(_) { queueMicrotask(() => this.onerror?.()); } };
const noop = () => {};
globalThis.window = globalThis.window ?? {
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
  devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener: noop, removeEventListener: noop,
};
// không có mạng: atlas icon tính chất không nạp được, mọi chỗ phải hiện chữ viết tắt
globalThis.fetch = async () => ({ ok: false, json: async () => null });

function loadClient() {
  const contents = [
    "export * as book from './bestiary-ui';",
    "export * as mech from './battle-mech-hud';",
    "export * as places from './overworld-places';",
    "export * as explore from './overworld-explore';",
    "export * as S from '../../../shared/src';",
    "export { renderToStaticMarkup } from 'react-dom/server';",
    "export { createElement } from 'react';",
  ].join('\n');
  const { outputFiles } = esbuild.buildSync({
    stdin: { contents, resolveDir: path.join(ROOT, 'client/src/expedition'), loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', loader: { '.css': 'empty' }, jsx: 'automatic',
    nodePaths: [path.join(ROOT, 'client/node_modules')], define: { 'import.meta.env': '{"DEV":false}', 'process.env.NODE_ENV': '"production"' },
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}
const C = loadClient();
const { book, mech, places, explore, S } = C;

let serial = 0;
function profileOf(bestiary = {}, over = {}) {
  return {
    playerId: `p${++serial}`, activeParty: ['gustave_blade'], clearedGatekeepers: [], clearedBosses: [], openedChests: [],
    unlockedMaps: ['01-dawn-meadow'], currentMapId: '01-dawn-meadow', lastRestAnchorId: '', heroes: {}, bestiary, ...over,
  };
}
const ALL = S.EXPEDITION_MONSTERS.map((m) => m.monsterId);
const VARIANTS = S.EXPEDITION_MONSTERS.filter((m) => m.baseId);
const html = (profile) => C.renderToStaticMarkup(C.createElement(book.BestiaryPage, { profile }));

// ------------------------------------------------------------------ xếp loài theo vùng

test('Sổ có đủ 57 loài, mỗi loài đúng một ô', () => {
  assert.equal(ALL.length, 57);
  const ids = book.bestiarySections().flatMap((s) => s.ids);
  assert.equal(ids.length, 57);
  assert.deepEqual([...ids].sort(), [...ALL].sort());
});

test('mục xếp theo thứ tự vùng; loài gốc nằm ở vùng sớm nhất có nó', () => {
  const secs = book.bestiarySections();
  const orders = secs.filter((s) => s.key !== 'other').map((s) => S.EXPEDITION_REALMS_BY_ID[s.key].order);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
  for (const s of secs) {
    for (const fam of s.families) {
      const home = book.monsterHomeMap(fam.baseId);
      if (home) assert.equal(s.key, home, `${fam.baseId} phải nằm ở ${home}`);
    }
  }
  // vài loài cũ quen thuộc
  const where = (id) => secs.find((s) => s.ids.includes(id))?.key;
  assert.equal(where('rabbit'), '01-dawn-meadow');
  assert.equal(where('yeti_brute'), '02-everfrost-peaks');
  assert.equal(where('star_sentinel'), '07-aurora-zenith');
  assert.ok(secs[0].titleVi.startsWith('Vùng I ·'), secs[0].titleVi);
});

test('biến thể đứng ngay sau loài gốc, cùng một họ', () => {
  const fams = book.bestiarySections().flatMap((s) => s.families);
  for (const v of VARIANTS) {
    const fam = fams.find((f) => f.ids.includes(v.monsterId));
    assert.ok(fam, `${v.monsterId} không có họ`);
    assert.equal(fam.baseId, v.baseId, `${v.monsterId} phải đứng cạnh ${v.baseId}`);
    assert.equal(fam.ids[0], v.baseId);
  }
  // Emerald Slime có ba biến thể (băng, nước, hư không), xếp theo vùng của biến thể
  const slime = fams.find((f) => f.baseId === 'verdant_slime');
  assert.deepEqual(slime.ids.slice(1).sort(), ['frost_slime', 'tide_slime', 'void_slime'].sort());
  const ord = (id) => S.EXPEDITION_REALMS_BY_ID[book.monsterHomeMap(id) ?? '07-aurora-zenith']?.order ?? 99;
  const tail = slime.ids.slice(1).map(ord);
  assert.deepEqual(tail, [...tail].sort((a, b) => a - b));
});

test('nơi xuất hiện: đúng vùng và khu con của đàn quái', () => {
  const p = book.monsterPlaces('rabbit');
  assert.ok(p.length >= 1);
  assert.equal(p[0].mapId, '01-dawn-meadow');
  assert.ok(p[0].regionVi.includes(S.EXPEDITION_REALMS_BY_ID['01-dawn-meadow'].nameVi));
  // mọi khu con nêu tên phải là khu thật của vùng đó
  for (const id of ALL) {
    for (const place of book.monsterPlaces(id)) {
      const zoneNames = S.EXPEDITION_ZONES.filter((z) => z.mapId === place.mapId).map((z) => z.nameVi);
      for (const z of place.zonesVi) assert.ok(zoneNames.includes(z), `${id}: khu ${z} không thuộc ${place.mapId}`);
    }
  }
});

test('khung hình: phóng vừa con quái, chân sát đáy, không phóng quá 2 lần, không ra ngoài ô', () => {
  assert.deepEqual(book.fitFrame(null, 64), { cell: 64, x: 0, y: 0, size: 64 });
  assert.deepEqual(book.fitFrame({ x0: 5, y0: 5, x1: 5, y1: 9 }, 64), { cell: 64, x: 0, y: 0, size: 64 });
  // con nhỏ (goblin 15×32): ô 40 px, chân ở 58 + lề
  const small = book.fitFrame({ x0: 25, y0: 26, x1: 40, y1: 58 }, 64);
  assert.equal(small.size, 40);
  assert.equal(small.y + small.size, 62);
  assert.ok(small.x <= 25 && small.x + small.size >= 40);
  // con rất nhỏ: không phóng quá 2 lần
  assert.equal(book.fitFrame({ x0: 30, y0: 50, x1: 34, y1: 56 }, 64).size, 32);
  // con to gần kín ô: lấy cả ô
  assert.deepEqual(book.fitFrame({ x0: 2, y0: 0, x1: 62, y1: 58 }, 64), { cell: 64, x: 0, y: 0, size: 64 });
  for (const b of [{ x0: 0, y0: 0, x1: 10, y1: 10 }, { x0: 54, y0: 54, x1: 64, y1: 64 }, { x0: 0, y0: 40, x1: 64, y1: 50 }]) {
    const f = book.fitFrame(b, 64);
    assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.size <= 64 && f.y + f.size <= 64, JSON.stringify(f));
  }
});

// ------------------------------------------------------------------ đọc sổ trong hồ sơ, ẩn loài chưa gặp

test('đọc sổ: số hoặc true/false, đã hạ thì coi như đã gặp, dữ liệu hỏng thì coi như chưa có', () => {
  const p = profileOf({
    rabbit: { seen: true, defeated: 3 },
    chicken: { seen: 2, defeated: 0 },
    sheep: { seen: false, defeated: true },
    wild_boar: { seen: 0, defeated: -4 },
    red_fox: { seen: 'x', defeated: Number.NaN },
  });
  assert.deepEqual(book.bestiaryRecord(p, 'rabbit'), { seen: true, defeated: 3 });
  assert.deepEqual(book.bestiaryRecord(p, 'chicken'), { seen: true, defeated: 0 });
  assert.deepEqual(book.bestiaryRecord(p, 'sheep'), { seen: true, defeated: 1 });
  assert.deepEqual(book.bestiaryRecord(p, 'wild_boar'), { seen: false, defeated: 0 });
  assert.deepEqual(book.bestiaryRecord(p, 'red_fox'), { seen: false, defeated: 0 });
  assert.deepEqual(book.bestiaryRecord(profileOf(undefined), 'rabbit'), { seen: false, defeated: 0 });
  assert.deepEqual(book.bestiaryRecord(null, 'rabbit'), { seen: false, defeated: 0 });
});

test('loài chưa gặp không lộ tên, nguyên tố, tính chất, đòn hay nơi ở', () => {
  for (const id of ALL) {
    const v = book.bestiaryView(profileOf(), id);
    assert.equal(v.state, 'unknown');
    assert.equal(v.nameVi, '???');
    assert.equal(v.element, undefined);
    assert.equal(v.weakness, undefined);
    assert.equal(v.baseNameVi, undefined);
    assert.deepEqual([v.traits.length, v.moves.length, v.places.length, v.defeated], [0, 0, 0, 0]);
  }
});

test('đã gặp: hiện tên, nguyên tố, điểm yếu; chưa hạ thì chưa hiện tính chất và đòn', () => {
  const v = book.bestiaryView(profileOf({ frost_slime: { seen: 1, defeated: 0 } }), 'frost_slime');
  assert.equal(v.state, 'seen');
  assert.equal(v.nameVi, S.EXPEDITION_MONSTERS_BY_ID.frost_slime.nameVi);
  assert.equal(v.element, 'Frost');
  assert.equal(v.weakness, S.EXPEDITION_MONSTERS_BY_ID.frost_slime.weakness);
  assert.equal(v.variant, true);
  assert.equal(v.baseNameVi, S.EXPEDITION_MONSTERS_BY_ID.verdant_slime.nameVi);
  assert.deepEqual([v.traits.length, v.moves.length, v.places.length], [0, 0, 0]);
});

test('đã hạ: thêm tính chất, 3 đòn và Tuyệt Kỹ, nơi ở, số lần hạ', () => {
  const book1 = Object.fromEntries(ALL.map((id) => [id, { seen: 1, defeated: 2 }]));
  const p = profileOf(book1);
  for (const id of ALL) {
    const v = book.bestiaryView(p, id);
    assert.equal(v.state, 'defeated', id);
    assert.equal(v.defeated, 2);
    assert.equal(v.moves.length, 4, `${id}: cần 3 đòn + Tuyệt Kỹ`);
    assert.deepEqual(v.moves.map((m) => m.special), [false, false, false, true], id);
    for (const m of v.moves) assert.ok(m.nameVi && m.icon, `${id}: đòn thiếu tên hoặc icon`);
    const def = S.EXPEDITION_MONSTERS_BY_ID[id];
    assert.deepEqual(v.traits.map((t) => t.traitId), [...(def.traits ?? [])], `${id}: tính chất`);
    for (const t of v.traits) assert.ok(t.nameVi && t.descVi && t.counterVi, `${id}: tính chất thiếu chữ`);
  }
  // loài cũ có thói quen riêng và có chỗ ở
  const slime = book.bestiaryView(p, 'verdant_slime');
  assert.ok(slime.habit?.nameVi);
  assert.ok(slime.places.length >= 1);
  assert.equal(book.bestiaryView(p, 'golden_hare').traits[0].traitId, 'swift');
});

// ------------------------------------------------------------------ đếm tiến độ

test('tiến độ: đếm đã gặp (kể cả đã hạ) và đã hạ trên 57, bỏ id lạ', () => {
  assert.deepEqual(book.bestiaryProgress(profileOf()), { seen: 0, defeated: 0, total: 57 });
  const p = profileOf({
    rabbit: { seen: 1, defeated: 5 },
    chicken: { seen: 1, defeated: 0 },
    golden_hare: { seen: 0, defeated: 1 },
    not_a_monster: { seen: 9, defeated: 9 },
  });
  assert.deepEqual(book.bestiaryProgress(p), { seen: 3, defeated: 2, total: 57 });
  const full = profileOf(Object.fromEntries(ALL.map((id) => [id, { seen: 1, defeated: 1 }])));
  assert.deepEqual(book.bestiaryProgress(full), { seen: 57, defeated: 57, total: 57 });
});

// ------------------------------------------------------------------ icon tính chất

test('icon tính chất: chữ viết tắt riêng cho từng tính chất khi chưa có atlas', () => {
  const abbr = S.MONSTER_TRAIT_IDS.map((t) => book.traitAbbr(t));
  assert.equal(new Set(abbr).size, S.MONSTER_TRAIT_IDS.length, `trùng chữ viết tắt: ${abbr.join(' ')}`);
  assert.equal(book.traitAbbr('armored'), 'BG');
  assert.equal(book.traitAbbr('leader'), 'ĐĐ');
  for (const t of S.MONSTER_TRAIT_IDS) {
    assert.deepEqual(book.traitIconOf(t), { kind: 'text', text: book.traitAbbr(t) });
    assert.deepEqual(book.traitIconOf(t, null), { kind: 'text', text: book.traitAbbr(t) });
    assert.match(book.TRAIT_COLORS[t], /^#[0-9a-f]{6}$/i);
  }
});

test('icon tính chất: lấy đúng ô atlas; ô thiếu hoặc ra ngoài atlas thì về chữ viết tắt', () => {
  const atlas = { cell: 64, columns: 5, rows: 2, positions: { armored: [0, 0], swift: [4, 1], leader: [5, 0], regen: [1, -1] } };
  assert.deepEqual(book.traitIconOf('armored', atlas), { kind: 'atlas', col: 0, row: 0, columns: 5, rows: 2 });
  assert.deepEqual(book.traitIconOf('swift', atlas), { kind: 'atlas', col: 4, row: 1, columns: 5, rows: 2 });
  assert.equal(book.traitIconOf('leader', atlas).kind, 'text');
  assert.equal(book.traitIconOf('regen', atlas).kind, 'text');
  assert.equal(book.traitIconOf('thorny', atlas).kind, 'text');
  assert.equal(book.traitIconOf('armored', { cell: 64, columns: 0, rows: 0, positions: {} }).kind, 'text');
  const css = book.atlasCss({ kind: 'atlas', col: 4, row: 1, columns: 5, rows: 2 });
  assert.deepEqual(css, { backgroundSize: '500% 200%', backgroundPosition: '100% 100%' });
  // nếu agent C đã xuất atlas thì mọi tính chất phải có ô
  const file = path.join(ROOT, 'database-astral-expedition/ui/trait-icons.json');
  if (fs.existsSync(file)) {
    const real = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const t of S.MONSTER_TRAIT_IDS) assert.equal(book.traitIconOf(t, real).kind, 'atlas', `trait-icons.json thiếu ${t}`);
  }
});

// ------------------------------------------------------------------ tính chất trong trận

function foe(templateId, over = {}) {
  return { unitUid: `wild_1_${templateId}`, side: 'enemy', templateId, nameVi: 'x', element: 'Verdant', hp: 100, maxHp: 100, alive: true, isMinion: true, mech: {}, ...over };
}

test('trong trận: biến thể mang tính chất của nó, quái thường không có, con tách ra không suy', () => {
  assert.deepEqual(mech.unitTraitIds(foe('frost_slime_t2')), ['splitter']);
  assert.deepEqual(mech.unitTraitIds(foe('storm_yeti_t7')), ['enraged']);
  assert.deepEqual(mech.unitTraitIds(foe('rabbit_t1')), []);
  assert.deepEqual(mech.unitTraitIds(foe('frost_slime_t2', { isSummon: true })), []);
  assert.deepEqual(mech.unitTraitIds({ ...foe('frost_slime_t2'), side: 'party' }), []);
  // luật trận ghi sẵn danh sách thì dùng đúng danh sách đó (bỏ id lạ, bỏ trùng)
  assert.deepEqual(mech.unitTraitIds(foe('rabbit_t1', { traits: ['leader', 'leader', 'bogus'] })), ['leader']);
  assert.deepEqual(mech.unitTraitIds(foe('frost_slime_t2', { traits: [] })), []);
  // xác sắp nổ: con gọi ra, không có traits, mang cờ volatileFuse
  const corpse = foe('volatile_fuse_t5', { isSummon: true, mech: { [S.TRAIT_MECH_KEYS.volatileFuse]: 1 } });
  assert.deepEqual(mech.unitTraitBadges(corpse).map((b) => [b.traitId, b.state, b.stateVi]), [['volatile', 'hot', 'Sắp nổ']]);
});

test('trong trận: con đầu đàn tinh anh có thêm tính chất của đàn', () => {
  const pack = S.EXPEDITION_WILD_PACKS.find((p) => p.elite && !p.championUnitIds);
  assert.ok(pack, 'cần ít nhất một đàn tinh anh');
  const lead = pack.monsterIds[0];
  const extra = S.eliteTraitOf(pack.wildId, lead);
  const session = { encounterKind: 'wild', targetId: pack.wildId };
  const ids = mech.unitTraitIds(foe(`${lead}_t1`, { unitUid: `wild_0_${lead}_t1` }), session);
  assert.ok(ids.includes(extra), `${pack.wildId}: thiếu ${extra}`);
  const badges = mech.unitTraitBadges(foe(`${lead}_t1`, { unitUid: `wild_0_${lead}_t1` }), session);
  assert.equal(badges.find((b) => b.traitId === extra)?.elite, true);
  // con thứ hai của đàn chỉ có tính chất của loài nó
  const second = pack.monsterIds[1];
  if (second) assert.deepEqual(mech.unitTraitIds(foe(`${second}_t1`, { unitUid: `wild_1_${second}_t1` }), session), [...S.monsterTraitsOf(second)]);
});

test('huy hiệu đổi trạng thái: cuồng nộ khi yếu máu, giáp vỡ, sắp nổ, hết hồi máu', () => {
  const K = S.TRAIT_MECH_KEYS;
  assert.equal(mech.traitBadgeState(foe('storm_yeti_t7'), 'enraged').state, 'idle');
  assert.equal(mech.traitBadgeState(foe('storm_yeti_t7', { mech: { [K.enraged]: 1 } }), 'enraged').state, 'hot');
  assert.equal(mech.traitBadgeState(foe('snow_boar_t2'), 'armored').state, 'idle');
  assert.deepEqual(mech.traitBadgeState(foe('snow_boar_t2', { mech: { [K.armorBroken]: 1 } }), 'armored'), { state: 'off', stateVi: 'Giáp vỡ' });
  assert.equal(mech.traitBadgeState(foe('deep_wisp_t4', { mech: { [K.volatileFuse]: 1 } }), 'volatile').state, 'hot');
  // cờ `fuse` của Quán Quân không làm huy hiệu Dễ Nổ đổi màu
  assert.equal(mech.traitBadgeState(foe('deep_wisp_t4', { mech: { fuse: 3 } }), 'volatile').state, 'idle');
  assert.equal(mech.traitBadgeState(foe('tide_slime_t4', { mech: { [K.regenOff]: true } }), 'regen').state, 'off');
  // khớp với hàm thuần của luật (monsterTraitBadges): "đang có tác dụng" = không bị hoá giải
  for (const [id, m] of [['snow_boar_t2', {}], ['snow_boar_t2', { [K.armorBroken]: 1 }], ['tide_slime_t4', { [K.regenOff]: 1 }], ['storm_yeti_t7', { [K.enraged]: 1 }]]) {
    const u = foe(id, { traits: [...S.monsterTraitsOf(id.replace(/_t\d+$/, ''))], mech: m });
    const rule = S.monsterTraitBadges(u);
    const mine = mech.unitTraitBadges(u);
    assert.deepEqual(mine.map((b) => b.traitId), rule.map((b) => b.traitId));
    for (let i = 0; i < rule.length; i++) if (rule[i].traitId !== 'enraged') assert.equal(mine[i].state !== 'off', rule[i].active, `${id} ${JSON.stringify(m)}`);
  }
  for (const t of S.MONSTER_TRAIT_IDS) {
    const b = mech.unitTraitBadges(foe('rabbit_t1', { traits: [t] }))[0];
    assert.ok(b.nameVi && b.descVi && b.counterVi, t);
  }
});

// ------------------------------------------------------------------ dấu đàn quái trên bản đồ

test('bản đồ: đàn có biến thể hiếm hoặc đầu đàn mang tính chất thì có dấu, đàn thường thì không', () => {
  const base = { wildId: 'test_pack', mapId: '01-dawn-meadow', nameVi: '', x: 5, y: 5 };
  assert.equal(places.packBadgeOf({ ...base, monsterIds: ['rabbit', 'chicken'] }), undefined);
  const rare = places.packBadgeOf({ ...base, monsterIds: ['rabbit', 'golden_hare'] });
  assert.equal(rare.rareId, 'golden_hare');
  assert.ok(rare.labelVi.includes(S.EXPEDITION_MONSTERS_BY_ID.golden_hare.nameVi));
  const chief = places.packBadgeOf({ ...base, monsterIds: ['briar_chieftain', 'briar_goblin'] });
  assert.deepEqual(chief.traits, ['leader']);
  assert.ok(chief.labelVi.includes('Đầu Đàn'));
  // đàn tinh anh thật: con đầu đàn có thêm tính chất của đàn
  const realElite = S.EXPEDITION_WILD_PACKS.find((p) => p.elite && !p.championUnitIds);
  assert.ok(realElite?.eliteTrait, 'cần một đàn tinh anh có eliteTrait');
  assert.ok(places.packBadgeOf(realElite).traits.includes(realElite.eliteTrait));
  // đàn thật có thỏ vàng: có sao hiếm
  const realRare = S.EXPEDITION_WILD_PACKS.find((p) => p.monsterIds.includes('golden_hare'));
  assert.equal(places.packBadgeOf(realRare)?.rareId, 'golden_hare');
  assert.equal(places.packBadgeOf({ ...base, monsterIds: ['golden_hare'], championUnitIds: ['x'] }), undefined);
  assert.equal(places.isRareMonster('golden_hare'), true);
  assert.equal(places.isRareMonster('rabbit'), false);
});

test('bản đồ: vẽ dấu đàn quái ở xa và ở gần không có toạ độ hỏng', () => {
  const ctx = fakeCanvas().getContext('2d');
  const base = { wildId: 'test_pack', mapId: '01-dawn-meadow', nameVi: '', x: 5, y: 5 };
  for (const ids of [['golden_hare', 'rabbit'], ['briar_chieftain'], ['storm_yeti', 'golden_hare']]) {
    const badge = places.packBadgeOf({ ...base, monsterIds: ids, elite: true, eliteTrait: 'armored' });
    for (const near of [0, 2, 4.9, 9]) places.drawPackBadge(ctx, badge, 120, 200, near, 1234);
  }
  assert.deepEqual(badDraws, []);
});

test('bản đồ nhỏ: đàn có biến thể hiếm đã thấy thì có dấu', () => {
  const realm = { ...S.EXPEDITION_REALMS_BY_ID['01-dawn-meadow'] };
  const pack = { wildId: '01-dawn-meadow_wild_rare_test', mapId: '01-dawn-meadow', nameVi: '', x: 9, y: 9, monsterIds: ['golden_hare'] };
  S.EXPEDITION_WILD_PACKS.push(pack);
  try {
    const profile = profileOf();
    const marks = explore.rareMarkers(realm, profile, () => true);
    assert.ok(marks.some((m) => m.kind === 'rare' && m.x === 9 && m.y === 9));
    assert.equal(explore.rareMarkers(realm, profile, () => false).length, 0);
    const ctx = fakeCanvas().getContext('2d');
    explore.drawMarker(ctx, marks[0], 10, 10, false, 0);
    explore.drawMarker(ctx, marks[0], 10, 10, true, 0);
    assert.deepEqual(badDraws, []);
  } finally {
    S.EXPEDITION_WILD_PACKS.splice(S.EXPEDITION_WILD_PACKS.indexOf(pack), 1);
  }
});

// ------------------------------------------------------------------ trang Sổ (vẽ bằng react-dom/server)

test('trang Sổ: chưa gặp loài nào thì hiện màn rỗng và 57 ô bóng đen', () => {
  const out = html(profileOf());
  assert.ok(out.includes('Sổ còn trống'));
  assert.ok(out.includes('Đã gặp <b>0</b>/57'));
  assert.equal((out.match(/class="bx-card unknown/g) ?? []).length, 57);
  // không lộ tên loài nào
  for (const m of S.EXPEDITION_MONSTERS) assert.ok(!out.includes(`>${m.nameVi}<`), `lộ tên ${m.nameVi}`);
});

test('trang Sổ: loài đã hạ hiện chi tiết, tính chất hiện chữ viết tắt khi chưa có atlas', () => {
  const out = html(profileOf({ golden_hare: { seen: 1, defeated: 4 }, rabbit: { seen: 1, defeated: 0 } }));
  assert.ok(!out.includes('Sổ còn trống'));
  assert.ok(out.includes('Đã gặp <b>2</b>/57'));
  assert.ok(out.includes('Đã hạ <b>1</b>/57'));
  assert.ok(out.includes('aria-pressed="true"'), 'phải có một ô đang chọn');
  // ô đang chọn là loài đã gặp đầu tiên trong sổ (Windfang Hare ở vùng I); trang hiện tên nó
  assert.ok(out.includes(S.EXPEDITION_MONSTERS_BY_ID.rabbit.nameVi));
  assert.ok(out.includes('Biến thể'));
  assert.equal((out.match(/class="bx-card defeated/g) ?? []).length, 1);
  assert.equal((out.match(/class="bx-card seen/g) ?? []).length, 1);
});

test('trang Sổ: đủ mọi loài đã hạ thì vẽ không lỗi', () => {
  const p = profileOf(Object.fromEntries(ALL.map((id) => [id, { seen: 1, defeated: 1 }])));
  const out = html(p);
  assert.ok(out.includes('Đã hạ <b>57</b>/57'));
  assert.ok(out.includes('Tính chất') || out.includes('Đòn đánh'));
});
