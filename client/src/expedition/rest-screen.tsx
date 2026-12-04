/**
 * Màn "Nghỉ ngơi" khi bấm E tại lửa trại: cả đoàn quây bên lửa, món đang ăn bốc khói, hơi ấm lan ra từng người
 * và ba thanh No / Ấm / Sức đầy lại. Cảnh vẽ ở độ phân giải pixel thấp rồi phóng to nguyên lần nên luôn sắc nét.
 * Tự đóng sau vài giây hoặc khi bấm phím / chuột. Trong lúc hiện, mọi phím bị chặn (không di chuyển, không mở menu).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import campIcons from '../../../database-astral-expedition/ui/survival/icons.json';
import {
  BATTLE_SUPPLIES,
  CAMP_BUILDINGS,
  GAUGE_VI,
  SURVIVAL_MEALS_BY_ID,
  campLevel,
  direction4Row,
  freshSurvival,
  gaugeTier,
  readSurvival,
  restedGauges,
  worldClock,
  type BattleSupply,
  type Direction8,
  type ExpeditionProfile,
  type GaugeId,
} from './shared';
import { getCachedImage, loadExpeditionImage } from './store';
import { SurvivalIcon, lastSurvivalProfile, liveSurvival } from './survival-ui';
import './survival.css';

export interface RestInfo {
  anchorName: string;
  respawned: number;
  supplies: Partial<Record<BattleSupply, number>>;
  /** hồ sơ sau khi nghỉ; thiếu thì dùng hồ sơ HUD vừa hiện và tính theo đúng luật nghỉ */
  profile?: ExpeditionProfile;
}

const AUTO_CLOSE_MS = 4600;
const FADE_OUT_MS = 380;
const MIN_SHOW_MS = 420;
const GAUGES: readonly GaugeId[] = ['satiety', 'warmth', 'stamina'];
const FIRE = 'structures/rest-bonfire/rest-bonfire.png';
const CAMP = 'ui/survival/camp.png';
const ICONS = 'ui/survival/icons.png';

function reducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

type Ember = { x: number; y: number; vx: number; vy: number; life: number; max: number; hot: boolean };

/** Chỗ ngồi quanh lửa: lệch so với tâm lửa (pixel cảnh), hướng nhìn về lửa. Đứng sau vẽ trước. */
const SEATS: readonly { x: number; y: number; dir: Direction8 }[] = [
  { x: -62, y: -8, dir: 7 },
  { x: 62, y: -8, dir: 1 },
  { x: -88, y: 22, dir: 6 },
  { x: 88, y: 22, dir: 2 },
  { x: -128, y: 2, dir: 7 },
  { x: 128, y: 2, dir: 1 },
  { x: -58, y: 50, dir: 5 },
  { x: 58, y: 50, dir: 3 },
];

/** Chỗ đặt công trình sau lưng đoàn. */
const CAMP_SPOTS: Readonly<Record<string, readonly [number, number]>> = {
  tent: [-178, -14], kitchen: [176, -14], rack: [-118, -42], workshop: [118, -42], garden: [-226, 18], hearth: [226, 18],
};

function sheetOf(heroId: string): { img: HTMLImageElement; row: (d: Direction8) => number } | undefined {
  const m8 = getCachedImage(`units/heroes/${heroId}-movement8.png`);
  if (m8) return { img: m8, row: (d) => d };
  const m4 = getCachedImage(`units/heroes/${heroId}-movement.png`);
  return m4 ? { img: m4, row: (d) => direction4Row(d) } : undefined;
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** đất: từ chỗ sát lửa ra tới bóng tối */
const GROUND = ['#7a542e', '#654528', '#513822', '#3e2e1e', '#2d2619', '#1f1f16', '#151812', '#10130f'];

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** số giả ngẫu nhiên cố định theo i, để cỏ và sao rải đều mà không thành hàng */
function scatter(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function paintBackdrop(bg: HTMLCanvasElement, sky: string[], stars: number, horizon: number, cx: number, baseY: number): void {
  const b = bg.getContext('2d');
  if (!b) return;
  const W = bg.width, H = bg.height;
  const img = b.createImageData(W, H);
  const mix = (p: [number, number, number], q: [number, number, number], t: number) => p.map((v, i) => Math.round(v + (q[i] - v) * t)) as [number, number, number];
  const [s0, s1, s2] = sky.map(rgb);
  const skyRamp = [s0, mix(s0, s1, 0.5), s1, mix(s1, s2, 0.35), mix(s1, s2, 0.7), s2];
  const ground = GROUND.map(rgb);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const th = BAYER4[(y & 3) * 4 + (x & 3)];
      const ramp = y < horizon ? skyRamp : ground;
      const at = y < horizon
        ? (y / Math.max(1, horizon)) * (ramp.length - 1)
        : Math.min(1, Math.max(0, (Math.hypot(x - cx, (y - baseY - 12) / 0.4) - 46) / 250)) ** 0.8 * (ramp.length - 1);
      const c = ramp[Math.min(ramp.length - 1, Math.floor(at) + (at % 1 > th ? 1 : 0))];
      const o = (y * W + x) * 4;
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = 255;
    }
  }
  b.putImageData(img, 0, 0);
  for (let i = 0; i < stars; i++) {
    const sx = Math.floor(scatter(i, 1) * W), sy = Math.floor(scatter(i, 2) * horizon * 0.72);
    b.fillStyle = i % 5 ? '#8f8cb8' : '#fff3cf';
    b.fillRect(sx, sy, 1, 1);
  }
  // rặng cây xa
  for (let layer = 0; layer < 2; layer++) {
    b.fillStyle = layer ? '#0e1418' : '#1a1c2a';
    for (let x = 0; x < W; x += 1) {
      const tooth = (x + layer * 5) % 11;
      const n = Math.sin(x * 0.09 + layer * 4) * 5 + Math.sin(x * 0.031 + layer * 9) * 9 + (tooth < 5 ? tooth * 1.6 : (11 - tooth) * 1.3);
      const top = Math.round(horizon - 26 + layer * 13 - n);
      b.fillRect(x, top, 1, horizon - top + 3);
    }
  }
  // cỏ và sỏi lác đác trên đất
  for (let i = 0; i < 190; i++) {
    const x = Math.floor(scatter(i, 3) * W), y = horizon + 8 + Math.floor(scatter(i, 4) * Math.max(1, H - horizon - 10));
    const far = Math.hypot(x - cx, (y - baseY - 12) / 0.4);
    if (far < 92) continue;
    const near = far < 190;
    if (i % 4) {
      b.fillStyle = near ? '#5a4a24' : '#252c1a';
      b.fillRect(x, y - 2, 1, 3);
      b.fillRect(x + 2, y - 1, 1, 2);
      b.fillStyle = near ? '#83692f' : '#343f22';
      b.fillRect(x + 1, y - 3, 1, 4);
    } else {
      b.fillStyle = near ? '#2b2017' : '#0c0e0b';
      b.fillRect(x, y + 1, 4, 1);
      b.fillStyle = near ? '#84694a' : '#2e3128';
      b.fillRect(x, y - 1, 3, 2);
    }
  }
}

export function RestScreen({ info, onDone }: { info: RestInfo; onDone: () => void }) {
  const [closing, setClosing] = useState(false);
  const [warm, setWarm] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shownAt = useRef(performance.now());
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const closingRef = useRef(false);

  // chốt một lần lúc mở: trước khi nghỉ, sau khi nghỉ, ai đang trong đoàn
  const scene = useMemo(() => {
    const seen = lastSurvivalProfile();
    const profile = info.profile ?? seen;
    const now = Date.now();
    const before = seen ? liveSurvival(seen, now) ?? freshSurvival(now) : freshSurvival(now);
    const after = (info.profile && readSurvival(info.profile)) || { ...before, ...restedGauges(before) };
    const party = profile ? [...new Set([...profile.activeParty, ...(profile.reserveParty ?? [])])].slice(0, SEATS.length) : [];
    return { party, before, after, meal: after.meal ? SURVIVAL_MEALS_BY_ID[after.meal.mealId] : undefined, phase: worldClock(now).phase };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    window.setTimeout(() => doneRef.current(), FADE_OUT_MS);
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  // tự đóng + chặn phím (capture) để không lọt xuống điều khiển bản đồ
  useEffect(() => {
    const timer = window.setTimeout(() => closeRef.current(), AUTO_CLOSE_MS);
    const fill = window.setTimeout(() => setWarm(true), 60);
    const swallow = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat && performance.now() - shownAt.current > MIN_SHOW_MS) closeRef.current();
    };
    window.addEventListener('keydown', swallow, true);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(fill);
      window.removeEventListener('keydown', swallow, true);
    };
  }, []);

  useEffect(() => {
    for (const id of scene.party) {
      loadExpeditionImage(`units/heroes/${id}-movement8.png`).catch(() => loadExpeditionImage(`units/heroes/${id}-movement.png`).catch(() => undefined));
    }
    for (const rel of [FIRE, CAMP, ICONS]) loadExpeditionImage(rel).catch(() => undefined);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const low = document.createElement('canvas');
    const g = low.getContext('2d');
    const tint = document.createElement('canvas');
    tint.width = tint.height = 64;
    const tg = tint.getContext('2d');
    if (!canvas || !ctx || !g || !tg) return;
    const still = reducedMotion();
    const embers: Ember[] = [];
    let raf = 0;
    let last = performance.now();
    let scale = 3;
    const fit = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
      const h = Math.max(1, Math.round(canvas.clientHeight * Math.min(2, window.devicePixelRatio || 1)));
      canvas.width = w;
      canvas.height = h;
      scale = Math.max(1, Math.min(Math.round(h / 300), Math.floor(w / 300) || 1));
      low.width = Math.ceil(w / scale);
      low.height = Math.ceil(h / scale);
    };
    fit();

    const sky = { dawn: ['#2c2448', '#6a3f58', '#b86a50'], day: ['#22304e', '#44587a', '#7d7f86'], dusk: ['#251c3c', '#5a2f4a', '#9c4c40'], night: ['#0b0d20', '#151734', '#241f42'] }[scene.phase];

    // nền vẽ một lần: trời và đất chuyển màu bằng chấm xen kẽ 4×4 cho ra chất pixel
    const bg = document.createElement('canvas');
    let bgKey = '';
    const backdrop = (W: number, H: number, horizon: number, cx: number, baseY: number) => {
      const key = `${W}x${H}`;
      if (key !== bgKey) {
        bgKey = key;
        bg.width = W;
        bg.height = H;
        paintBackdrop(bg, sky, { dawn: 18, day: 0, dusk: 24, night: 80 }[scene.phase], horizon, cx, baseY);
      }
      g.drawImage(bg, 0, 0);
    };

    const hero = (id: string, x: number, y: number, dir: Direction8, now: number, heat: number, cx: number, baseY: number, i: number) => {
      const sh = sheetOf(id);
      if (!sh) return;
      const f = still ? 0 : Math.floor(now / 190 + i * 1.7) % 6;
      tg.globalCompositeOperation = 'source-over';
      tg.clearRect(0, 0, 64, 64);
      tg.imageSmoothingEnabled = false;
      tg.drawImage(sh.img, f * 64, sh.row(dir) * 64, 64, 64, 0, 0, 64, 64);
      // sáng phía lửa, tối phía xa; ấm dần theo heat
      tg.globalCompositeOperation = 'source-atop';
      const lx = cx - (x - 32), ly = baseY - 6 - (y - 60);
      const gr = tg.createRadialGradient(lx, ly, 8, lx, ly, 120);
      gr.addColorStop(0, `rgba(255, 168, 78, ${0.1 + heat * 0.26})`);
      gr.addColorStop(0.5, `rgba(120, 52, 36, ${0.22 - heat * 0.08})`);
      gr.addColorStop(1, `rgba(12, 12, 40, ${0.66 - heat * 0.26})`);
      tg.fillStyle = gr;
      tg.fillRect(0, 0, 64, 64);
      // bóng ngả ra xa lửa
      const ang = Math.atan2(y - baseY, x - cx);
      g.fillStyle = 'rgba(6, 5, 8, .55)';
      g.beginPath();
      g.ellipse(Math.round(x + Math.cos(ang) * 11), Math.round(y + Math.sin(ang) * 4), 17, 5, 0, 0, Math.PI * 2);
      g.fill();
      g.drawImage(tint, Math.round(x - 32), Math.round(y - 60));
    };

    const start = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const W = low.width, H = low.height;
      g.imageSmoothingEnabled = false;
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      const cx = Math.round(W / 2), baseY = Math.round(H * 0.53), horizon = Math.round(H * 0.36);
      const t = now - start;
      const heat = still ? 1 : Math.max(0, Math.min(1, (t - 500) / 1500));
      backdrop(W, H, horizon, cx, baseY);

      const camp = getCachedImage(CAMP);
      if (camp) {
        for (const [id, [ox, oy]] of Object.entries(CAMP_SPOTS).sort((a, b) => a[1][1] - b[1][1])) {
          const lv = campLevel(scene.after, id as 'tent');
          if (lv <= 0) continue;
          g.drawImage(camp, lv * 64, CAMP_BUILDINGS.findIndex((b) => b.buildingId === id) * 64, 64, 64, cx + ox - 32, baseY + oy - 46, 64, 64);
        }
      }
      // sóng hơi ấm lan ra trên đất
      if (!still && t > 450 && t < 2300) {
        const k = (t - 450) / 1850;
        const rx = 40 + k * 190;
        g.fillStyle = `rgba(255, 190, 100, ${0.75 * (1 - k)})`;
        for (let i = 0; i < 150; i++) {
          const an = (i / 150) * Math.PI * 2;
          g.fillRect(Math.round(cx + Math.cos(an) * rx), Math.round(baseY + 12 + Math.sin(an) * rx * 0.4), 2, 1);
        }
      }
      const seats = scene.party.map((id, i) => ({ id, i, ...SEATS[i] })).sort((a, b) => a.y - b.y);
      for (const p of seats) if (p.y < 0) hero(p.id, cx + p.x, baseY + p.y, p.dir, now, heat, cx, baseY, p.i);

      const fire = getCachedImage(FIRE);
      if (fire) g.drawImage(fire, (still ? 0 : Math.floor(now / 120) % 8) * 128, 0, 128, 128, cx - 64, baseY + 34 - 128, 128, 128);
      // món đang ăn đặt trước lửa, khói bay
      const icons = getCachedImage(ICONS);
      const slot = (campIcons.positions as Record<string, number[]>)[scene.meal?.mealId ?? 'mushroom_soup'];
      if (icons && slot) {
        const mx = cx - 16, my = baseY + 34;
        g.fillStyle = '#3f2a1a';
        g.fillRect(mx - 8, my + 24, 48, 7);
        g.fillStyle = '#7a5230';
        g.fillRect(mx - 8, my + 23, 48, 3);
        g.fillStyle = '#a87a48';
        g.fillRect(mx - 8, my + 23, 48, 1);
        g.drawImage(icons, slot[0] * 32, slot[1] * 32, 32, 32, mx, my - 3, 32, 32);
        if (!still) {
          for (let i = 0; i < 3; i++) {
            const k = ((now / 1500 + i / 3) % 1);
            g.fillStyle = `rgba(240, 232, 220, ${0.5 * (1 - k)})`;
            g.fillRect(Math.round(mx + 10 + i * 6 + Math.sin(k * 7 + i) * 2), Math.round(my - 2 - k * 20), 2, 2);
          }
        }
      }
      for (const p of seats) if (p.y >= 0) hero(p.id, cx + p.x, baseY + p.y, p.dir, now, heat, cx, baseY, p.i);

      // hơi thở lạnh trước khi ấm lại
      if (!still && heat < 0.7) {
        for (const p of seats) {
          const k = (now / 1100 + p.i * 0.37) % 1;
          g.fillStyle = `rgba(220, 235, 255, ${0.45 * (1 - k) * (1 - heat)})`;
          const side = p.x < 0 ? 1 : -1;
          g.fillRect(Math.round(cx + p.x + side * (7 + k * 10)), Math.round(baseY + p.y - 40 - k * 5), 2, 2);
        }
      }
      if (!still) {
        if (embers.length < 46 && Math.random() < 0.5) {
          embers.push({ x: cx + (Math.random() - 0.5) * 26, y: baseY - 20, vx: (Math.random() - 0.5) * 16, vy: -(28 + Math.random() * 44), life: 0, max: 1.2 + Math.random() * 1.5, hot: Math.random() < 0.4 });
        }
        for (let i = embers.length - 1; i >= 0; i--) {
          const e = embers[i];
          e.life += dt;
          if (e.life >= e.max) { embers.splice(i, 1); continue; }
          e.x += (e.vx + Math.sin(now / 400 + i) * 8) * dt;
          e.y += e.vy * dt;
          g.globalAlpha = Math.sin((e.life / e.max) * Math.PI);
          g.fillStyle = e.hot ? '#ffe69a' : '#ff9a3c';
          g.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
        }
        g.globalAlpha = 1;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(low, 0, 0, low.width * scale, low.height * scale);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
    };
  }, [scene]);

  const supplyText = (Object.keys(BATTLE_SUPPLIES) as BattleSupply[]).map((id) => `${BATTLE_SUPPLIES[id].nameVi} ×${info.supplies[id] ?? 0}`).join(' · ');
  const { before, after, meal } = scene;

  return (
    <div
      className={`sv-rest ${closing ? 'out' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Nghỉ ngơi"
      onClick={() => { if (performance.now() - shownAt.current > MIN_SHOW_MS) close(); }}
    >
      <canvas ref={canvasRef} className="sv-rest-canvas" aria-hidden="true" />
      <div className="sv-rest-head"><small>{info.anchorName}</small><h2>Cả đoàn quây bên lửa</h2></div>
      <div className="sv-rest-foot" aria-live="polite">
        <div className="sv-rest-gauges">
          {GAUGES.map((id) => {
            const gain = Math.round(after[id]) - Math.round(before[id]);
            const shown = warm ? after[id] : before[id];
            return (
              <div key={id}>
                <SurvivalIcon id={id} />
                <div>
                  <p>{GAUGE_VI[id]}<em>{gain > 0 ? `+${gain}` : 'Đầy đủ'}</em></p>
                  <span className={`sv-bar sv-${id} t-${gaugeTier(after[id])}`}><i style={{ width: `${shown}%` }} /></span>
                </div>
              </div>
            );
          })}
        </div>
        <ul>
          {meal && after.meal && <li><SurvivalIcon id={meal.mealId} />{meal.nameVi}: còn {after.meal.battlesLeft} trận</li>}
          <li><SurvivalIcon id="tab_bag" />{supplyText}</li>
          <li><SurvivalIcon id="night" />{info.respawned > 0 ? `${info.respawned} đàn quái đã quay lại` : 'Không có đàn quái nào quay lại'}</li>
        </ul>
        <p className="sv-rest-skip">Bấm phím bất kỳ để đi tiếp</p>
      </div>
    </div>
  );
}
