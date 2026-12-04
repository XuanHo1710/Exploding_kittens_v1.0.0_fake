/**
 * Hiệu ứng có tên của trận đấu.
 *  - Các nét cơ bản (vòng xung, vệt chém, tia lửa, lá, mảnh vụn…) dùng kho hạt GPU, thay cho việc tạo sprite từng hạt.
 *  - `runFxKey`: bảng vẽ cho mọi `fxKey` của cơ chế Trùm (`họ.chi_tiết`, xem contracts/boss-fx.md) và của Anh Hùng.
 *    Khoá lạ vẫn vẽ được: họ quyết định dáng, từ khoá / nguyên tố quyết định chất liệu.
 */

import * as THREE from 'three';
import { ELEMENT_FX, ELEMENT_THEME, THEMES, fxFamily, themeFor, type FxTheme } from './battle-fx-keys';
import { GlyphPool, ParticlePool, type GlyphName, type GlyphSpec, type ParticleSpec, type ShapeName } from './battle-gpu-fx';
import type { DebrisStyle } from './hero-choreo';

export { ELEMENT_FX } from './battle-fx-keys';

export interface FxHost {
  shake(now: number, amp: number, ms: number): void;
  flash(x: number, z: number, color: number, power: number, radius: number, now: number, ms: number): void;
}

interface Painter { fx: BattleFx; now: number; from: THREE.Vector3; to: THREE.Vector3; fromH: number; toH: number; th: FxTheme; calm: boolean }
type Recipe = (p: Painter) => void;

const TAU = Math.PI * 2;

/** Nét cơ bản. Toạ độ thế giới, thời gian ms. */
export class BattleFx {
  /** 0..1: bớt hạt khi máy chậm */
  density = 1;
  constructor(readonly particles: ParticlePool, readonly glyphs: GlyphPool, private readonly host: FxHost) {}

  private few(count: number): number { return this.density >= 1 ? count : Math.max(1, Math.round(count * this.density)); }

  glyph(s: GlyphSpec, x: number, y: number, z: number, delayMs = 0): void { this.glyphs.put(s, x, y, z, delayMs / 1000); }

  beam(kind: GlyphName, color: number, width: number, life: number, a: THREE.Vector3, ay: number, b: THREE.Vector3, by: number, delayMs = 0): void {
    this.glyphs.put({ kind, color, size: width, life: life / 1000 }, a.x, ay, a.z, delayMs / 1000, b.x, by, b.z);
  }

  /** Toé tròn ra. up = lực nâng, out = lực toả. */
  spray(spec: ParticleSpec, count: number, x: number, y: number, z: number, out: number, up: number, spread = 0.3, delayMs = 0, stagger = 0): void {
    for (let i = 0, n = this.few(count); i < n; i++) {
      const a = Math.random() * TAU;
      const k = out * (0.45 + Math.random() * 0.75);
      this.particles.emit(spec, x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread,
        Math.cos(a) * k, up * (0.5 + Math.random() * 0.8), Math.sin(a) * k * 0.75, (delayMs + stagger * i) / 1000);
    }
  }

  /** Hút từ vành vào tâm. */
  implode(spec: ParticleSpec, count: number, x: number, y: number, z: number, radius: number, delayMs = 0): void {
    for (let i = 0, n = this.few(count); i < n; i++) {
      const a = Math.random() * TAU;
      const r = radius * (0.7 + Math.random() * 0.5);
      const yy = (Math.random() - 0.3) * radius * 0.7;
      const v = 1 / spec.life;
      this.particles.emit(spec, x + Math.cos(a) * r, y + yy, z + Math.sin(a) * r * 0.7, -Math.cos(a) * r * v, -yy * v, -Math.sin(a) * r * 0.7 * v, delayMs / 1000);
    }
  }

  /** Hạt bay từ a sang b. */
  flow(spec: ParticleSpec, count: number, a: THREE.Vector3, ay: number, b: THREE.Vector3, by: number, delayMs = 0, stagger = 28): void {
    for (let i = 0, n = this.few(count); i < n; i++) {
      const life = spec.life * (0.85 + Math.random() * 0.3);
      const ox = (Math.random() - 0.5) * 0.9, oy = (Math.random() - 0.5) * 1.1, oz = (Math.random() - 0.5) * 0.6;
      const lift = 1.1 + Math.random() * 1.4;
      // bay vòng cung: trọng lực bù lực nâng
      const g = (2 * lift) / life;
      this.particles.emit({ ...spec, life, gravity: g, drag: 0 }, a.x + ox, ay + oy, a.z + oz,
        (b.x - a.x - ox) / life, (by - ay - oy) / life + lift, (b.z - a.z - oz) / life, (delayMs + stagger * i) / 1000);
    }
  }

  ring(at: THREE.Vector3, color: number, size: number, life = 380): void {
    this.glyph({ kind: 'ring', color, size: size * 1.05, life: life / 1000 * 1.25 }, at.x, 0, at.z);
  }

  slash(at: THREE.Vector3, color: number, rot: number, scale: number): void {
    this.glyph({ kind: 'slash', color, size: 1.25 * scale, size1: 1.65 * scale, life: 0.3, rot }, at.x, at.y, at.z);
  }

  burst(at: THREE.Vector3, color: number, scale = 1): void {
    this.glyph({ kind: 'starburst', color, size: 0.8 * scale, size1: 1.5 * scale, life: 0.26, rot: Math.random() * TAU }, at.x, at.y, at.z);
    this.spray({ shape: 'spark', color, life: 0.32, size: 0.16, size1: 0.04, gravity: 6, stretch: 0.14, glow: true }, 7, at.x, at.y, at.z, 4, 2.2, 0.15);
  }

  sparks(at: THREE.Vector3, color: number, count: number): void {
    this.spray({ shape: 'spark', color, life: 0.46, size: 0.17, size1: 0.05, gravity: 11, stretch: 0.12, glow: true }, count, at.x, at.y, at.z, 4.6, 3.6, 0.1);
  }

  dust(at: THREE.Vector3, count: number, spread: number, color = 0xcbb894): void {
    this.spray({ shape: 'puff', color, life: 0.55, size: 0.3, size1: 0.85, drag: 3, gravity: -0.4, spin: 2 }, count, at.x, 0.2, at.z, spread * 1.3, 0.5, 0.5);
  }

  leaves(at: THREE.Vector3, count: number, up = 1.5, spread = 1): void {
    const greens = [0x7ccf5a, 0xa8e070, 0x4fa84a, 0xd8f5a0];
    for (let i = 0, n = this.few(count); i < n; i++) {
      const a = Math.random() * TAU;
      this.particles.emit({ shape: 'leaf', color: greens[i % 4], life: 0.8 + Math.random() * 0.6, size: 0.24, gravity: 1.6, drag: 0.8, spin: 5 },
        at.x + (Math.random() - 0.5) * spread, at.y + 0.3 + Math.random() * 1.2, at.z + (Math.random() - 0.5) * spread * 0.6,
        Math.cos(a) * spread * 1.6, up * (0.6 + Math.random() * 0.8), Math.sin(a) * spread);
    }
  }

  debris(at: THREE.Vector3, style: DebrisStyle, count: number, up = 1.5, spread = 1): void {
    if (style === 'leaves') { this.leaves(at, count, up, spread); return; }
    const d = DEBRIS[style];
    for (let i = 0, n = this.few(count); i < n; i++) {
      const a = Math.random() * TAU;
      const sp = 1 + Math.random() * 2;
      this.particles.emit({ shape: d.shape, color: d.colors[i % d.colors.length], life: 0.55 + Math.random() * 0.5, size: d.size, size1: d.size * 0.4, gravity: d.gravity, spin: 6, glow: d.glow },
        at.x + (Math.random() - 0.5) * spread, at.y + 0.4 + Math.random() * 1.2, at.z + (Math.random() - 0.5) * spread * 0.6,
        Math.cos(a) * sp * spread, up * (0.5 + Math.random() * 0.9), Math.sin(a) * sp * spread * 0.6);
    }
  }

  motes(at: THREE.Vector3, count: number, color: number, rise: number): void {
    for (let i = 0, n = this.few(count); i < n; i++) {
      const a = Math.random() * TAU;
      this.particles.emit({ shape: 'dot', color, life: 0.6 + Math.random() * 0.35, size: 0.17, size1: 0.05, gravity: -0.6, glow: true },
        at.x + Math.cos(a) * 0.8, at.y + 0.1, at.z + Math.sin(a) * 0.5, -Math.cos(a) * 0.35, rise * (0.7 + Math.random() * 0.5), -Math.sin(a) * 0.2);
    }
  }

  pillar(at: THREE.Vector3, color: number): void {
    this.glyph({ kind: 'pillar', color, size: 10, life: 0.6, aspect: 0.16 }, at.x, 0, at.z);
    this.glyph({ kind: 'rune', color, size: 1.5, life: 0.7 }, at.x, 0, at.z);
  }

  shake(now: number, amp: number, ms: number): void { this.host.shake(now, amp, ms); }
  flash(x: number, z: number, color: number, power: number, radius: number, now: number, ms: number): void { this.host.flash(x, z, color, power, radius, now, ms); }
}

const DEBRIS: Record<Exclude<DebrisStyle, 'leaves'>, { colors: number[]; gravity: number; glow: boolean; size: number; shape: ShapeName }> = {
  shards: { colors: [0xf2fdff, 0xbfeaff, 0x8fd4ff], gravity: 7, glow: false, size: 0.22, shape: 'glass' },
  glints: { colors: [0xfff3c0, 0xffd36a, 0xffffff], gravity: -0.4, glow: true, size: 0.2, shape: 'star' },
  droplets: { colors: [0x8fe0ff, 0x5fc0ff, 0xdaf6ff], gravity: 8, glow: false, size: 0.2, shape: 'drop' },
  embers: { colors: [0xffb347, 0xff7a3a, 0xffe08a], gravity: -1.4, glow: true, size: 0.2, shape: 'ember' },
  stars: { colors: [0xe6d4ff, 0xc08cff, 0xffffff], gravity: 0.3, glow: true, size: 0.22, shape: 'star' },
};

// ---------------------------------------------------------------- bảng vẽ theo họ

const mid = (p: Painter) => p.toH * 0.5;

const FAMILY: Record<string, Recipe> = {
  open: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'shatter', color: 0xfff0a0, size: 1.6, size1: 2.6, life: 0.7, rot: Math.random() * TAU }, to.x, mid(p), to.z);
    fx.glyph({ kind: 'ring', color: 0xffe27a, size: 3.4, life: 0.6 }, to.x, 0, to.z);
    fx.glyph({ kind: 'sun', color: 0xffe27a, size: 1.9, life: 1.1 }, to.x, 0, to.z, 90);
    fx.spray({ shape: 'star', color: 0xfff0a0, life: 0.8, size: 0.3, size1: 0.08, gravity: 2, spin: 4, glow: true }, 16, to.x, mid(p), to.z, 3.4, 2.6);
    fx.flash(to.x, to.z, 0xffe27a, 1.2, 6, p.now, 420);
    fx.shake(p.now, 0.12, 160);
  },
  cut: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'cross', color: 0xb8ffd0, size: 1.7, size1: 2.1, life: 0.42 }, to.x, mid(p), to.z);
    fx.spray({ shape: p.th.shape, color: p.th.a, life: 0.8, size: 0.24, gravity: Math.max(1, p.th.gravity), spin: 6 }, 14, to.x, mid(p), to.z, 3, 2.4);
    fx.spray({ shape: 'spark', color: 0xd8ffe6, life: 0.4, size: 0.18, gravity: 8, stretch: 0.14, glow: true }, 8, to.x, mid(p), to.z, 4, 2);
  },
  crack: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'shatter', color: 0xd8f2ff, size: 1.5, size1: 2.2, life: 0.55, rot: Math.random() * TAU }, to.x, mid(p), to.z);
    fx.glyph({ kind: 'crack', color: p.th.b, size: 2, life: 1.3 }, to.x, 0, to.z);
    fx.spray({ shape: 'glass', color: p.th.a, life: 0.95, size: 0.3, size1: 0.2, gravity: 9, spin: 8, floor: true }, 18, to.x, mid(p), to.z, 3.6, 4);
    fx.spray({ shape: 'spark', color: 0xffffff, life: 0.35, size: 0.18, gravity: 8, stretch: 0.14, glow: true }, 10, to.x, mid(p), to.z, 5, 2.5);
    fx.shake(p.now, 0.16, 180);
  },
  guard: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'dome', color: 0x93c5fd, size: p.toH * 1.15, life: 1.2, aspect: 0.62 }, to.x, 0, to.z);
    fx.glyph({ kind: 'rune', color: p.th.a, size: 1.6, life: 1 }, to.x, 0, to.z);
    fx.implode({ shape: p.th.shape, color: p.th.a, life: 0.5, size: 0.24, size1: 0.1, glow: p.th.glow }, 16, to.x, mid(p), to.z, 2.2);
  },
  drain: (p) => {
    const { fx, from, to } = p;
    const self = from.distanceToSquared(to) < 0.2;
    if (self) fx.implode({ shape: 'dot', color: 0x6cf090, life: 0.7, size: 0.22, size1: 0.1, glow: true }, 22, to.x, mid(p), to.z, 3.2);
    else fx.flow({ shape: 'dot', color: 0x6cf090, life: 0.75, size: 0.24, size1: 0.12, glow: true }, 18, to, mid(p), from, p.fromH * 0.5);
    const at = self ? to : from;
    fx.glyph({ kind: 'heal', color: 0x6cf090, size: 1, size1: 1.2, life: 0.8 }, at.x, (self ? p.toH : p.fromH) * 0.6, at.z, 420);
    fx.glyph({ kind: 'spiral', color: 0x4ade80, size: 1.2, size1: 0.6, life: 0.8 }, at.x, (self ? p.toH : p.fromH) * 0.5, at.z);
  },
  steal: (p) => {
    const { fx, from, to } = p;
    fx.flow({ shape: 'star', color: 0xc4b5fd, life: 0.7, size: 0.26, size1: 0.14, glow: true }, 12, to, mid(p), from, p.fromH * 0.55);
    fx.glyph({ kind: 'spiral', color: 0xa78bfa, size: 1.2, size1: 0.5, life: 0.6 }, to.x, mid(p), to.z);
  },
  mark: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'reticle', color: 0xf472b6, size: 1.3, size1: 1.1, life: 1.8, spin: 0.5 }, to.x, 0, to.z);
    fx.glyph({ kind: 'eye', color: 0xff9ad0, size: 0.55, size1: 0.6, life: 1.5 }, to.x, p.toH + 0.45, to.z);
    fx.beam('thread', p.th.a, 0.12, 1100, p.from, p.fromH * 0.55, to, mid(p));
  },
  hurt: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'claw', color: 0xff6a5a, size: 1.1, size1: 1.3, life: 0.4 }, to.x, mid(p), to.z);
    fx.spray({ shape: p.th.shape, color: p.th.a, life: 0.7, size: 0.22, gravity: Math.abs(p.th.gravity) + 1, spin: 5, glow: p.th.glow }, 12, to.x, mid(p), to.z, 2.4, 2);
  },
  warn: (p) => {
    const { fx, to } = p;
    for (let i = 0; i < 3; i++) fx.glyph({ kind: 'zone', color: 0xfb923c, size: 1.6 + i * 0.5, size1: 2.6 + i * 0.7, life: 1.1 }, to.x, 0, to.z, i * 520);
    fx.implode({ shape: p.th.shape, color: p.th.a, life: 0.9, size: 0.26, size1: 0.12, glow: true }, 22, to.x, mid(p), to.z, 3.4);
    fx.glyph({ kind: 'halo', color: 0xfb923c, size: 1.4, size1: 2.2, life: 1.3 }, to.x, mid(p), to.z);
    fx.flash(to.x, to.z, 0xfb923c, 0.8, 7, p.now, 900);
  },
  shift: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'halo', color: p.th.a, size: 2.4, size1: 1.2, life: 0.8 }, to.x, mid(p), to.z);
    fx.glyph({ kind: p.th.ground, color: p.th.a, size: 2.4, life: 1.5 }, to.x, 0, to.z);
    fx.glyph({ kind: p.th.up, color: p.th.b, size: p.toH * 1.3, life: 1, aspect: 0.4 }, to.x, 0, to.z);
    fx.spray({ shape: p.th.shape, color: p.th.b, life: 1, size: 0.24, gravity: p.th.gravity * 0.4, spin: 4, glow: p.th.glow }, 20, to.x, mid(p), to.z, 2.8, 2);
    fx.flash(to.x, to.z, p.th.a, 1, 8, p.now, 700);
  },
  hide: (p) => {
    const { fx, to } = p;
    fx.spray({ shape: 'puff', color: 0x7c8698, life: 0.9, size: 0.5, size1: 1.3, drag: 2, gravity: -0.5, spin: 2 }, 12, to.x, 0.8, to.z, 1.8, 0.8, 1.4);
    fx.glyph({ kind: p.th.ground === 'ripple' ? 'ripple' : 'vortex', color: p.th.a, size: 2.4, size1: 1.2, life: 1 }, to.x, 0, to.z);
    if (p.th.ground === 'ripple') fx.glyph({ kind: 'splash', color: 0xd8f6ff, size: 1.6, size1: 2.2, life: 0.6 }, to.x, 0.6, to.z);
  },
  show: (p) => {
    const { fx, to } = p;
    fx.dust(to, 14, 2.6, 0xe2e8f0);
    fx.glyph({ kind: 'ring', color: 0xf8fafc, size: 3, life: 0.5 }, to.x, 0, to.z);
    fx.glyph({ kind: p.th.up, color: p.th.a, size: p.toH * 1.2, life: 0.8, aspect: 0.4 }, to.x, 0, to.z);
    if (p.th.ground === 'ripple') fx.spray({ shape: 'drop', color: 0xd8f6ff, life: 0.9, size: 0.24, gravity: 9 }, 22, to.x, 0.4, to.z, 3, 6);
    fx.shake(p.now, 0.14, 180);
  },
  call: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'rune', color: 0xa3e635, size: 1.5, size1: 1.7, life: 1.2 }, to.x, 0, to.z);
    fx.glyph({ kind: p.th.up, color: p.th.a, size: 2.6, life: 0.9, aspect: 0.45 }, to.x, 0, to.z, 120);
    fx.motes(to, 10, 0xd9f99d, 2.4);
  },
  fury: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'flame', color: 0xef4444, size: p.toH * 1.35, life: 1.2, aspect: 0.45 }, to.x, 0, to.z);
    fx.glyph({ kind: 'ring', color: 0xff5a4a, size: 4.6, life: 0.7 }, to.x, 0, to.z);
    fx.glyph({ kind: 'crack', color: 0xff5a3a, size: 2.6, life: 1.6 }, to.x, 0, to.z);
    fx.flash(to.x, to.z, 0xff4030, 1.3, 9, p.now, 800);
    fx.shake(p.now, 0.22, 420);
  },
  flee: (p) => {
    fxPuff(p);
    p.fx.spray({ shape: 'streak', color: 0xe2e8f0, life: 0.5, size: 0.4, stretch: 0.2, drag: 2 }, 8, p.to.x, 0.8, p.to.z, 5, 0.4);
  },
  boom: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'ring', color: 0xffb060, size: 4.2, life: 0.6 }, to.x, 0, to.z);
    fx.glyph({ kind: 'starburst', color: 0xffc46a, size: 1.6, size1: 3, life: 0.4, rot: Math.random() * TAU }, to.x, mid(p), to.z);
    fx.glyph({ kind: 'scorch', color: 0x1a1210, size: 1.9, life: 2.4, glow: false }, to.x, 0, to.z);
    fx.spray({ shape: 'ember', color: 0xff9a3c, life: 0.8, size: 0.26, size1: 0.06, gravity: 4, glow: true }, 20, to.x, mid(p) * 0.7, to.z, 4.6, 4);
    fx.spray({ shape: 'puff', color: 0x3a302c, life: 1, size: 0.5, size1: 1.4, drag: 2, gravity: -0.8 }, 8, to.x, 0.6, to.z, 2.4, 1);
    fx.spray({ shape: p.th.shape, color: p.th.a, life: 0.9, size: 0.24, gravity: 5, spin: 6, glow: p.th.glow }, 10, to.x, mid(p) * 0.7, to.z, 4, 3.6);
    fx.flash(to.x, to.z, 0xff9a3c, 1.6, 8, p.now, 420);
    fx.shake(p.now, 0.24, 260);
  },
  note: () => undefined,

  // ---- Anh Hùng
  gain: (p) => {
    p.fx.motes(p.to, 8, p.th.b, 2.2);
    p.fx.glyph({ kind: 'ring', color: p.th.a, size: 1.4, life: 0.45 }, p.to.x, 0, p.to.z);
  },
  full: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: p.th.ground, color: p.th.a, size: 1.7, life: 1.3 }, to.x, 0, to.z);
    fx.glyph({ kind: 'pillar', color: p.th.b, size: 7, life: 0.7, aspect: 0.16 }, to.x, 0, to.z);
    fx.spray({ shape: p.th.shape, color: p.th.b, life: 1, size: 0.24, gravity: p.th.gravity * 0.4, spin: 5, glow: p.th.glow }, 18, to.x, 1, to.z, 2.2, 2.6);
    fx.flash(to.x, to.z, p.th.a, 0.9, 5, p.now, 500);
  },
  burst: (p) => {
    const { fx, to } = p;
    fx.glyph({ kind: 'ring', color: p.th.a, size: 3.2, life: 0.55 }, to.x, 0, to.z);
    fx.glyph({ kind: p.th.up, color: p.th.a, size: 3.6, life: 0.8, aspect: 0.5 }, to.x, 0, to.z);
    fx.glyph({ kind: 'starburst', color: p.th.b, size: 1.2, size1: 2.2, life: 0.34, rot: Math.random() * TAU }, to.x, mid(p), to.z);
    fx.spray({ shape: p.th.shape, color: p.th.a, life: 0.9, size: 0.26, gravity: p.th.gravity, spin: 6, glow: p.th.glow }, 20, to.x, mid(p), to.z, 3.6, 3);
    fx.spray({ shape: p.th.shape2, color: p.th.b, life: 0.6, size: 0.2, gravity: 2, glow: true }, 8, to.x, mid(p), to.z, 3, 2);
    fx.flash(to.x, to.z, p.th.a, 1.1, 6, p.now, 420);
    fx.shake(p.now, 0.16, 180);
  },
  heal: (p) => {
    p.fx.glyph({ kind: 'heal', color: 0x86efac, size: 0.7, size1: 0.95, life: 0.8 }, p.to.x, mid(p) + 0.3, p.to.z);
    p.fx.spray({ shape: 'plus', color: 0x9af5b4, life: 1, size: 0.26, size1: 0.16, gravity: -1.2, glow: true }, 9, p.to.x, 0.4, p.to.z, 0.7, 1.4, 0.8);
  },
  shield: (p) => {
    p.fx.glyph({ kind: 'dome', color: p.th === THEMES.frost ? 0xa8e4ff : 0x93c5fd, size: p.toH * 1.1, life: 0.9, aspect: 0.6 }, p.to.x, 0, p.to.z);
  },
  stance: (p) => {
    p.fx.glyph({ kind: p.th.ground, color: p.th.a, size: 1.6, life: 1 }, p.to.x, 0, p.to.z);
    p.fx.glyph({ kind: 'halo', color: p.th.a, size: 1.6, size1: 0.8, life: 0.6 }, p.to.x, mid(p), p.to.z);
    p.fx.motes(p.to, 8, p.th.b, 2.4);
  },
  chain: (p) => {
    p.fx.beam('arc', p.th.a, 0.28, 420, p.from, p.fromH * 0.5, p.to, mid(p));
    p.fx.burst(v3(p.to, mid(p)), p.th.b);
  },
  lose: (p) => fxPuff(p),
  risk: (p) => {
    p.fx.glyph({ kind: 'halo', color: 0xff6a5a, size: 0.9, size1: 1.5, life: 0.8 }, p.to.x, mid(p), p.to.z);
    p.fx.spray({ shape: p.th.shape, color: p.th.a, life: 0.7, size: 0.2, gravity: p.th.gravity, glow: p.th.glow }, 10, p.to.x, mid(p), p.to.z, 1.8, 1.8);
  },
};
FAMILY.spend = FAMILY.gain;
FAMILY.combo = FAMILY.burst;
FAMILY.finish = (p) => { FAMILY.burst(p); FAMILY.cut(p); };

const scratch = new THREE.Vector3();
const v3 = (v: THREE.Vector3, y: number) => scratch.set(v.x, y, v.z);

function fxPuff(p: Painter): void {
  p.fx.spray({ shape: 'puff', color: 0xaeb6c2, life: 0.7, size: 0.3, size1: 0.9, drag: 2, gravity: -0.5 }, 7, p.to.x, 0.6, p.to.z, 1.4, 0.6, 0.6);
}

/** Nét thêm riêng cho một số khoá: vẽ chồng lên nét của họ. */
const DETAIL: readonly [RegExp, Recipe][] = [
  [/swallow|gulp/, (p) => {
    p.fx.glyph({ kind: 'vortex', color: 0x2a7fd0, size: 2.6, size1: 1, life: 1.2, spin: 2 }, p.to.x, 0, p.to.z);
    p.fx.glyph({ kind: 'spout', color: 0x6fc8ff, size: 4.4, life: 1.1, aspect: 0.4 }, p.to.x, 0, p.to.z);
  }],
  [/flood|water|tide|undertow/, (p) => {
    p.fx.glyph({ kind: 'ripple', color: 0x8fe4ff, size: 5.5, life: 1.6 }, p.to.x, 0.05, p.to.z);
    p.fx.spray({ shape: 'drop', color: 0xbfeeff, life: 0.9, size: 0.2, gravity: 8 }, 14, p.to.x, 0.4, p.to.z, 4, 4);
  }],
  [/rewind|hourglass|sand_flip|reverse|turnback|clock|hour/, (p) => {
    p.fx.glyph({ kind: 'hourglass', color: 0xffdc8a, size: 1.1, size1: 1.3, life: 1.3 }, p.to.x, p.toH + 0.9, p.to.z);
    p.fx.glyph({ kind: 'clock', color: 0xffdc8a, size: 3, life: 1.8, spin: -0.8 }, p.to.x, 0, p.to.z);
  }],
  [/tether|thread|bind|link|silk|snare/, (p) => {
    p.fx.beam('thread', 0xf0eaff, 0.14, 1500, p.from, p.fromH * 0.6, p.to, mid(p));
    p.fx.glyph({ kind: 'web', color: 0xe6e0ff, size: 1.6, life: 1.8 }, p.to.x, 0, p.to.z);
  }],
  [/chain|shackle/, (p) => p.fx.beam('chain', 0xd0c8b8, 0.2, 1200, p.from, p.fromH * 0.6, p.to, mid(p))],
  [/root|sprout|thorn|vine/, (p) => {
    p.fx.glyph({ kind: 'roots', color: 0x6a8a3a, size: 2.4, life: 1.5, aspect: 0.6, glow: false }, p.to.x, 0, p.to.z);
    p.fx.leaves(p.to, 8, 1.6, 1);
  }],
  [/ice|frost|freez|armor|rime/, (p) => p.fx.glyph({ kind: 'ice', color: 0xbfeaff, size: 2, life: 1.2, aspect: 0.6, glow: false }, p.to.x, 0, p.to.z)],
  [/lightning|thunder|storm|spark/, (p) => {
    p.fx.glyph({ kind: 'lightning', color: 0xbfd8ff, size: 9, life: 0.5, aspect: 0.13 }, p.to.x, 0, p.to.z);
    p.fx.flash(p.to.x, p.to.z, 0xbfd8ff, 1.2, 7, p.now, 300);
  }],
  [/heat|lava|magma|forge|furnace|burn|overheat|fire/, (p) => p.fx.glyph({ kind: 'flame', color: 0xff8a3c, size: 2.8, life: 0.9, aspect: 0.45 }, p.to.x, 0, p.to.z)],
  [/voice|song|hymn|choir|note/, (p) => p.fx.spray({ shape: 'note', color: 0xd8c8ff, life: 1.3, size: 0.32, gravity: -1.1, drag: 0.6, glow: true }, 8, p.to.x, p.toH * 0.6, p.to.z, 1.4, 1.2)],
  [/aurora|star|comet/, (p) => p.fx.glyph({ kind: 'aurora', color: 0xc58aff, size: 4.6, life: 1.2, aspect: 0.6 }, p.to.x, 0, p.to.z)],
  [/moon|eclipse/, (p) => p.fx.glyph({ kind: 'moon', color: 0xe6e0ff, size: 2, life: 1.4 }, p.to.x, 0, p.to.z)],
  [/quake|stomp|slam|avalanche/, (p) => {
    p.fx.glyph({ kind: 'crack', color: 0xffd8a0, size: 3.4, life: 1.4 }, p.to.x, 0, p.to.z);
    p.fx.dust(p.to, 12, 3);
    p.fx.shake(p.now, 0.26, 300);
  }],
  [/decoy|shade|clone|mirror/, (p) => p.fx.glyph({ kind: 'shatter', color: 0xc4a8ff, size: 1.4, size1: 2, life: 0.7 }, p.to.x, mid(p), p.to.z)],
];

export function runFxKey(fx: BattleFx, key: string, opts: { now: number; from: THREE.Vector3; to: THREE.Vector3; fromH: number; toH: number; element?: string; calm: boolean }): void {
  const fam = fxFamily(key);
  if (fam === 'note') return;
  const th = themeFor(key, opts.element);
  const p: Painter = { fx, th, ...opts };
  (FAMILY[fam] ?? FAMILY.burst)(p);
  if (opts.calm) return;
  const detail = key.slice(fam ? fam.length : 0);
  for (const [re, r] of DETAIL) if (re.test(detail)) { r(p); break; }
}

/** Triệu hồi: pháp trận + cột chất liệu + bụi. */
export function runSummon(fx: BattleFx, now: number, at: THREE.Vector3, h: number, element: string | undefined, calm: boolean): void {
  const th = THEMES[ELEMENT_THEME[element ?? ''] ?? 'astral'];
  fx.glyph({ kind: 'rune', color: th.a, size: 1.5, size1: 1.8, life: 1.15 }, at.x, 0, at.z);
  fx.glyph({ kind: th.up, color: th.a, size: h * 1.5, life: 0.95, aspect: 0.4 }, at.x, 0, at.z, 60);
  fx.flash(at.x, at.z, th.a, 1, 5, now, 700);
  if (calm) return;
  fx.implode({ shape: th.shape, color: th.b, life: 0.55, size: 0.24, size1: 0.12, glow: th.glow }, 18, at.x, h * 0.45, at.z, 2);
  fx.glyph({ kind: 'ring', color: th.b, size: 2.6, life: 0.5 }, at.x, 0, at.z, 520);
  fx.spray({ shape: th.shape, color: th.a, life: 0.8, size: 0.24, gravity: th.gravity, spin: 5, glow: th.glow }, 14, at.x, 0.5, at.z, 2.6, 2.4, 0.4, 520);
}

/** Phá Thế: khiên vỡ, vòng xung kép, mảnh bay. */
export function runBreak(fx: BattleFx, now: number, at: THREE.Vector3, h: number, calm: boolean): void {
  fx.glyph({ kind: 'shatter', color: 0xffe6b0, size: h * 0.4, size1: h * 0.75, life: 0.8, rot: Math.random() * TAU }, at.x, h * 0.5, at.z);
  fx.glyph({ kind: 'ring', color: 0xffb454, size: 4.6, life: 0.6 }, at.x, 0, at.z);
  fx.glyph({ kind: 'ring', color: 0xfff0c8, size: 3.2, life: 0.6 }, at.x, 0, at.z, 120);
  fx.glyph({ kind: 'crack', color: 0xffb454, size: 2.8, life: 1.8 }, at.x, 0, at.z);
  fx.flash(at.x, at.z, 0xffc46a, 1.8, 9, now, 600);
  fx.shake(now, 0.3, 360);
  if (calm) return;
  fx.spray({ shape: 'glass', color: 0xffe0a0, life: 1.1, size: 0.34, size1: 0.2, gravity: 9, spin: 9, floor: true }, 26, at.x, h * 0.5, at.z, 4.4, 5);
  fx.spray({ shape: 'spark', color: 0xfff6d8, life: 0.5, size: 0.2, gravity: 7, stretch: 0.16, glow: true }, 18, at.x, h * 0.5, at.z, 6, 3.4);
}

/** Đổi pha Trùm: cột sáng lớn, ba vòng xung, mưa chất liệu. */
export function runPhase(fx: BattleFx, now: number, at: THREE.Vector3, h: number, element: string | undefined, calm: boolean): void {
  const th = THEMES[ELEMENT_THEME[element ?? ''] ?? 'astral'];
  for (let i = 0; i < 3; i++) fx.glyph({ kind: 'ring', color: i === 1 ? th.b : th.a, size: 6 + i * 2.4, life: 0.9 }, at.x, 0, at.z, 620 + i * 150);
  fx.glyph({ kind: 'pillar', color: th.b, size: 14, life: 1.3, aspect: 0.2 }, at.x, 0, at.z, 560);
  fx.glyph({ kind: th.ground, color: th.a, size: 3.4, life: 2.2 }, at.x, 0, at.z, 200);
  fx.glyph({ kind: 'crack', color: th.a, size: 4.2, life: 2.4 }, at.x, 0, at.z, 620);
  if (calm) return;
  fx.implode({ shape: th.shape, color: th.b, life: 0.6, size: 0.3, size1: 0.12, glow: true }, 40, at.x, h * 0.5, at.z, 5);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    fx.glyph({ kind: th.up, color: th.a, size: 3.2, life: 1.1, aspect: 0.5 }, at.x + Math.cos(a) * 2.9, 0, at.z + Math.sin(a) * 1.9, 640 + i * 60);
  }
  fx.spray({ shape: th.shape, color: th.a, life: 1.4, size: 0.3, gravity: th.gravity * 0.5, spin: 6, glow: th.glow }, 46, at.x, h * 0.5, at.z, 6, 5, 0.6, 620);
}

/** Gục: hạt tan lên. */
export function runDeath(fx: BattleFx, at: THREE.Vector3, h: number, element: string | undefined, big: boolean): void {
  const c = ELEMENT_FX[element ?? ''] ?? 0xffe6c0;
  fx.glyph({ kind: 'ring', color: c, size: big ? 5 : 2.4, life: 0.6 }, at.x, 0, at.z);
  fx.spray({ shape: 'dot', color: c, life: big ? 2 : 1.1, size: 0.2, size1: 0.06, gravity: -1.6, drag: 0.8, glow: true }, big ? 46 : 16, at.x, h * 0.4, at.z, 1.6, 1.4, h * 0.5, 0, big ? 22 : 12);
  fx.spray({ shape: 'spark', color: 0xfff3d8, life: 0.5, size: 0.18, gravity: 5, stretch: 0.14, glow: true }, big ? 20 : 8, at.x, h * 0.5, at.z, 4, 2.4);
}
