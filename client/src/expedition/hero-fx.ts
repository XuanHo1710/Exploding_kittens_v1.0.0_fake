/**
 * Hiệu ứng pixel riêng của 13 Anh Hùng, vẽ trên lớp phủ 2D 780×360 của trận đấu.
 *
 *   hit  : nổ trên mục tiêu đúng từng nhịp           cast : vòng quanh người tung chiêu, quanh đồng đội khi hỗ trợ
 *   big  : nhát kết của chiêu cuối                    bits : mảnh nhỏ văng ra theo nhịp
 *   đạn  : mũi tên, giọt màu, bong bóng… bay từ người tung tới địch, chạm đúng nhịp
 *
 * Không giữ trạng thái hạt: mọi thứ tính thẳng từ đồng hồ và các nhịp, nên giật khung cũng không lệch.
 * Ảnh do tools/expedition/export_hero_vfx.py vẽ (vfx/heroes/<heroId>-{hit,cast,big,bits}.png). Thiếu ảnh thì tự bỏ qua.
 * Hiệu ứng chỉ sống trong lượt của anh hùng; khi bảng báo đòn Trùm đang hiện thì phần to bị tắt để không che.
 */

import { getCombatantScreenAnchor, type BattleVisualState } from './battleRenderer';
import { HERO_CHOREO } from './hero-choreo';
import { EXPEDITION_SKILLS_BY_ID, resolveSkillFor, type BattleSessionState, type CombatantRuntime } from './shared';
import { HERO_FX_STYLE, drawShot, type HeroFxStyle } from './hero-fx-style';
import { playHeroStrike } from './sound';
import { getCachedImage, loadExpeditionImage } from './store';

const HIT_MS = 46;
const BIG_MS = 66;
const CAST_MS = 88;
const SUPPORT_MS = 820;

interface Spot { x: number; y: number; s: number; head: number }

const path = (heroId: string, kind: 'hit' | 'cast' | 'big' | 'bits') => `vfx/heroes/${heroId}-${kind}.png`;
const asked = new Set<string>();

/** Tải trước ảnh hiệu ứng của các anh hùng vào trận. Gọi nhiều lần không tốn thêm. */
export function preloadHeroFx(heroIds: readonly string[]): void {
  for (const id of heroIds) {
    if (asked.has(id) || !HERO_FX_STYLE[id]) continue;
    asked.add(id);
    for (const kind of ['hit', 'cast', 'big', 'bits'] as const) void loadExpeditionImage(path(id, kind)).catch(() => undefined);
  }
}

const reducedQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined;

function spotOf(session: BattleSessionState, vis: BattleVisualState, unit: CombatantRuntime): Spot | null {
  const view = vis.view3d as (BattleVisualState['view3d'] & { headOffset?: (uid: string) => number }) | undefined;
  if (view) {
    const p = view.project(unit.unitUid);
    if (!p) return null;
    const out = { x: p.x, y: p.y, s: p.s, head: 84 * p.s };
    if (view.headOffset) out.head = view.headOffset(unit.unitUid);
    return out;
  }
  const a = getCombatantScreenAnchor(session, unit);
  return { x: a.x, y: a.y + 20, s: 1, head: 92 };
}

/** tỉ lệ làm tròn từng nấc 1/4 để điểm ảnh không rung khi camera trôi */
const step = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n * 4) / 4));

function strip(ctx: CanvasRenderingContext2D, img: HTMLImageElement | undefined, frame: number, x: number, y: number, size: number, flipX = false, flipY = false): void {
  if (!img || frame < 0 || frame > 7) return;
  const cell = img.height;
  const px = Math.round(x);
  const py = Math.round(y);
  const half = Math.round(size / 2);
  if (!flipX && !flipY) { ctx.drawImage(img, frame * cell, 0, cell, cell, px - half, py - half, half * 2, half * 2); return; }
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.drawImage(img, frame * cell, 0, cell, cell, -half, -half, half * 2, half * 2);
  ctx.restore();
}

/** số giả ngẫu nhiên cố định theo hạt */
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

function scatter(ctx: CanvasRenderingContext2D, img: HTMLImageElement | undefined, st: HeroFxStyle, x: number, y: number, s: number, age: number, seed: number, count: number): void {
  if (!img || age < 0 || age > 620) return;
  const k = age / 1000;
  const size = s >= 1.1 ? 24 : 16;
  for (let j = 0; j < count; j++) {
    const a = hash(seed + j) * Math.PI * 2;
    const v = (70 + hash(seed + j * 3.3) * 110) * st.spread;
    const life = 380 + hash(seed + j * 5.1) * 240;
    if (age > life) continue;
    const swirl = st.swirl * k * (j % 2 ? 1 : -1);
    const ca = Math.cos(a + swirl);
    const sa = Math.sin(a + swirl);
    const px = x + ca * v * k * s;
    const py = y + (sa * v * 0.6 * k - st.rise * k + 0.5 * st.gravity * k * k) * s;
    const f = (j + (st.tumble ? Math.floor(age / 90) * 2 : 0)) % 8;
    ctx.globalAlpha = age > life - 120 ? 0.5 : 1;
    ctx.drawImage(img, f * 16, 0, 16, 16, Math.round(px - size / 2), Math.round(py - size / 2), size, size);
  }
  ctx.globalAlpha = 1;
}

let lastBeatPlayed = 0;

/** Chiêu của chuỗi đòn này đánh cả đội địch không. Chốt một lần lúc bắt đầu, vì lối đánh (Con Nước…) đổi phạm vi ngay khi đòn áp vào. */
const areaOf = new WeakMap<object, boolean>();
function hitsAll(motion: NonNullable<BattleVisualState['motion']>, actor: CombatantRuntime): boolean {
  let all = areaOf.get(motion);
  if (all === undefined) {
    const base = motion.skillId ? EXPEDITION_SKILLS_BY_ID[motion.skillId] : undefined;
    try { all = base ? resolveSkillFor(actor, base).skill.targetScope === 'all_enemies' : false; } catch { all = base?.targetScope === 'all_enemies'; }
    areaOf.set(motion, all);
  }
  return all;
}

/**
 * Vẽ hiệu ứng riêng của anh hùng đang ra đòn. Gọi một lần mỗi khung, sau khi vẽ đơn vị và TRƯỚC bảng báo đòn / số sát thương.
 * Hệ toạ độ: canvas 780×360 chưa biến đổi.
 */
export function drawHeroFx(ctx: CanvasRenderingContext2D, o: { session: BattleSessionState; vis: BattleVisualState; nowMs: number }): void {
  const { session, vis, nowMs } = o;
  const m = vis.motion;
  const actor = m ? session.combatants.find((c) => c.unitUid === m.actorUid) : undefined;
  const attacking = Boolean(m && actor?.side === 'party' && m.beats.length && nowMs < m.startMs + m.beats[m.beats.length - 1] + 8 * BIG_MS);
  ctx.imageSmoothingEnabled = false;
  if (attacking && m && actor) drawAttack(ctx, session, vis, nowMs, actor);
  else drawSupport(ctx, session, vis, nowMs);
}

function drawAttack(ctx: CanvasRenderingContext2D, session: BattleSessionState, vis: BattleVisualState, now: number, actor: CombatantRuntime): void {
  const m = vis.motion!;
  const heroId = actor.templateId;
  const st = HERO_FX_STYLE[heroId];
  if (!st) return;
  preloadHeroFx([heroId]);
  const skill = m.skillId ? EXPEDITION_SKILLS_BY_ID[m.skillId] : undefined;
  const choreo = m.skillId ? HERO_CHOREO[m.skillId] : undefined;
  const slot = skill?.slotKind ?? 'basic';
  const all = hitsAll(m, actor);
  const calm = reducedQuery?.matches ?? false;
  const quiet = Boolean(vis.telegraphBanner);
  const first = m.startMs + m.beats[0];
  const lastBeat = m.startMs + m.beats[m.beats.length - 1];

  // chế độ 2D hoặc giảm chuyển động: sân khấu 3D không gọi vũ đạo, tự phát tiếng vũ khí ở đây
  if (!vis.view3d || calm) for (const b of m.beats) {
    const t = m.startMs + b;
    if (t <= now && t > lastBeatPlayed && now - t < 120) { lastBeatPlayed = t; playHeroStrike(heroId, choreo?.sfx); }
  }

  const me = spotOf(session, vis, actor);
  const targets = session.combatants.filter((c) => c.side === 'enemy' && (c.alive || m.targetUids.includes(c.unitUid)) && (all || m.targetUids.includes(c.unitUid)));
  const spots = targets.map((t) => spotOf(session, vis, t)).filter((p): p is Spot => Boolean(p));

  // vòng chân khi lấy đà (kỹ năng và chiêu cuối; người đứng xa giữ tới nhịp cuối)
  if (!calm && me && slot !== 'basic') {
    const until = m.melee ? first - 480 : lastBeat - 60;
    if (now < until) strip(ctx, getCachedImage(path(heroId, 'cast')), Math.floor(now / CAST_MS) % 8, me.x, me.y - 22 * me.s, 96 * step(me.s * 1.25, 0.75, 1.75));
  }

  // đạn bay
  const shot = choreo?.projectile;
  if (shot && me && !calm) for (const b of m.beats) {
    const flight = shot.flight ?? 400;
    const k = (now - (m.startMs + b - flight)) / flight;
    if (k <= 0 || k >= 1) continue;
    for (const t of shot.all ? spots : spots.slice(0, 1)) {
      const tx = t.x;
      const ty = t.y - t.head * 0.5;
      const at = (u: number): [number, number] => shot.sky
        ? [tx - 74 * (1 - u) * t.s, ty - 330 * (1 - u)]
        : [me.x + 26 * me.s + (tx - me.x - 26 * me.s) * u, me.y - 58 * me.s + (ty - me.y + 58 * me.s) * u - Math.sin(u * Math.PI) * shot.arc * 34 * me.s];
      const [x, y] = at(k);
      const [bx, by] = at(Math.max(0, k - 0.05));
      drawShot(ctx, heroId, x, y, Math.atan2(y - by, x - bx), (t.s + me.s) / 2, now, getCachedImage(path(heroId, 'bits')));
    }
  }
  if (!spots.length) return;

  // nổ theo từng nhịp
  const hit = getCachedImage(path(heroId, 'hit'));
  const bits = getCachedImage(path(heroId, 'bits'));
  m.beats.forEach((b, i) => {
    const age = now - (m.startMs + b);
    if (age < 0) return;
    const isLast = i === m.beats.length - 1;
    const finale = isLast && slot === 'ultimate';
    const v = st.variants[i % st.variants.length];
    spots.forEach((p, j) => {
      const lag = all ? j * 34 : 0;
      const a = age - lag;
      if (a < 0) return;
      const cx = p.x + (v.dx ?? 0) * p.s;
      const cy = p.y - (st.ground ? Math.min(p.head * 0.5, 46 * p.s) : p.head * 0.52) + (v.dy ?? 0) * p.s;
      if (a < HIT_MS * 8 && !quiet && !finale) {
        const scale = step((p.head / 84) * (isLast ? 1.35 : 1.15) * (all ? 0.9 : 1) * (v.s ?? 1), 0.75, 2);
        strip(ctx, hit, calm ? 2 : Math.floor(a / HIT_MS), cx, cy, 96 * scale, v.fx, v.fy);
      }
      if (!calm) scatter(ctx, bits, st, cx, cy, Math.max(0.8, p.s), a, i * 37 + j * 11 + (m.startMs % 97), (isLast ? 14 : 8) - (all ? 3 : 0));
    });
    // nhát kết chiêu cuối: một hình lớn ở giữa đội địch (hoặc trên mục tiêu)
    if (finale && !quiet && age < BIG_MS * 8) {
      const cx = spots.reduce((s, p) => s + p.x, 0) / spots.length;
      const ground = Math.max(...spots.map((p) => p.y));
      const head = Math.max(...spots.map((p) => p.head));
      const size = 160 * step(Math.max(1.25, head / 96), 1.25, 1.75);
      strip(ctx, getCachedImage(path(heroId, 'big')), calm ? 3 : Math.floor(age / BIG_MS), cx, Math.max(size * 0.5 + 34, ground - size * st.bigFoot), size);
    }
  });
}

/** Kỹ năng hỗ trợ: vòng riêng quanh người tung, rồi lan sang từng đồng đội. */
function drawSupport(ctx: CanvasRenderingContext2D, session: BattleSessionState, vis: BattleVisualState, now: number): void {
  const pb = vis.playback;
  if (!pb || pb.kind !== 'player_skill' || !vis.castSkillId) return;
  const skill = EXPEDITION_SKILLS_BY_ID[vis.castSkillId];
  const caster = session.combatants.find((c) => c.unitUid === pb.actorUid);
  const age = now - pb.startedMs;
  if (!skill || !caster || caster.side !== 'party' || age > SUPPORT_MS + 260) return;
  // vừa có chuỗi đòn của chính người này thì đây là chiêu đánh; không có thì là hỗ trợ, dù phạm vi gốc ghi gì (Nerio đổi theo con nước)
  const m = vis.motion;
  if (m && m.actorUid === pb.actorUid && m.skillId === vis.castSkillId && m.beats.length && pb.startedMs >= m.startMs && pb.startedMs - (m.startMs + m.beats[m.beats.length - 1]) < 600) return;
  const heroId = caster.templateId;
  const st = HERO_FX_STYLE[heroId];
  if (!st) return;
  preloadHeroFx([heroId]);
  const calm = reducedQuery?.matches ?? false;
  const cast = getCachedImage(path(heroId, 'cast'));
  const bits = getCachedImage(path(heroId, 'bits'));
  const allies = skill.targetScope === 'self' ? [caster] : [caster, ...session.combatants.filter((c) => c.side === 'party' && c.alive && c !== caster)];
  const spots = allies.map((c) => spotOf(session, vis, c));
  spots.forEach((p, j) => {
    const a = age - j * 80;
    if (!p || a < 0 || a > SUPPORT_MS) return;
    ctx.globalAlpha = a > SUPPORT_MS - 140 ? 0.55 : 1;
    strip(ctx, cast, calm ? 0 : Math.floor(a / CAST_MS) % 8, p.x, p.y - 22 * p.s, 96 * step(p.s * 1.25, 0.75, 1.75));
    ctx.globalAlpha = 1;
    if (!calm) scatter(ctx, bits, { ...st, rise: 90, gravity: Math.min(40, st.gravity) }, p.x, p.y - 30 * p.s, Math.max(0.8, p.s), a, j * 19 + (pb.startedMs % 83), 9);
  });
  // chiêu cuối hỗ trợ: hình lớn phía sau đội
  if (skill.slotKind === 'ultimate' && age < BIG_MS * 8 && !vis.telegraphBanner) {
    const live = spots.filter((p): p is Spot => Boolean(p));
    if (!live.length) return;
    const cx = live.reduce((s, p) => s + p.x, 0) / live.length;
    const ground = Math.max(...live.map((p) => p.y));
    strip(ctx, getCachedImage(path(heroId, 'big')), calm ? 3 : Math.floor(age / BIG_MS), cx, Math.max(118, ground - 200 * st.bigFoot), 200);
  }
}
