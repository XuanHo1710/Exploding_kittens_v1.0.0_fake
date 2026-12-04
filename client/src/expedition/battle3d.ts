/**
 * Sân khấu trận đấu 3D (three.js, kiểu HD-2D): sân dựng từ ảnh vẽ tay, nhân vật và quái là sprite pixel đứng trong
 * không gian có ánh sáng, bóng đổ hắt xuống đất, viền sáng và sương. Camera đổi góc theo lượt và theo khoảnh khắc:
 *  - Tổng quan / lượt người chơi / ra đòn / phòng thủ / phản kích.
 *  - Cảnh dựng: giới thiệu Trùm, chuyển pha, Phá Thế, đòn kết.
 *
 * Toạ độ: điểm (x, y) trên canvas 2D gốc 780×360 ánh xạ thành (X, 0, Z) trên mặt đất; trục y canvas (xuống = gần)
 * thành trục Z (dương = gần camera). Lớp phủ 2D (thanh máu, số sát thương …) được chiếu lại qua `project()`.
 *
 * Hiệu năng: hạt và hình hiệu ứng nằm trong hai kho GPU cố định (battle-gpu-fx.ts); mỗi khung không tạo đối tượng mới.
 */

import * as THREE from 'three';
import { BattleArena } from './battle-arena';
import { BattleFx, ELEMENT_FX, runBreak, runDeath, runFxKey, runPhase, runSummon } from './battle-fx';
import { GlyphPool, ParticlePool } from './battle-gpu-fx';
import type { EnemyChoreo, FxCue } from './battle-contracts';
import { battleOptions } from './battle-options';
import { RealtimeField } from './battle-realtime-field';
import { bossCinemaCamera, bossMomentCues, cinemaCues, foeFxIds, hazardFx, sharedFxScale, type HazardFx, type HazardPair } from './battle-realtime-foe';
import { WPC, WZ, fieldToWorld } from './battle-realtime-space';
import { SHAPE_ID, subOffset } from './battle-realtime-core';
import type { AssaultRunner, RealtimeDefense, RunnerEvent } from './battle-realtime';
import { flashAllowed } from './battle-roster';
import { BATTLE_CANVAS_H, BATTLE_CANVAS_W, isBossUnit, leftField, presenceOf, type Presence } from './battle-slots';
import { TelegraphLayer } from './battle-telegraph';
import { beatAnswered, isPerfectResponse, warpMotionTime } from './battle-time';
import * as heroChoreo from './hero-choreo';
import { HERO_CHOREO, supportCastFx, type ChoreoFx, type ChoreoProjectile, type ChoreoTime, type SkillChoreo } from './hero-choreo';
import { pixelFxReady } from './pixelfx-core';
import { PixelFxLayer, loadPixelFx, type PixelFxContext } from './pixelfx-player';
import { drawStandIn, enemyChoreoNow, type Battle3DView, type BattleVisualState, type UnitPose, type BattleCinema } from './battleRenderer';
import { patternFor } from '../../../shared/src/expedition/realtime-patterns';
import { championTintOf, type BattleSessionState } from './shared';
import { getCachedArenaAtlas, getCachedImage, loadArenaAtlas, loadExpeditionImage } from './store';

const HEAD = 1.7;
/** tên giả của dáng thay thế (texture dùng chung, không huỷ theo đơn vị) */
const STAND_IN = '#stand-in';

function toWorld(x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set((x - BATTLE_CANVAS_W / 2) * WPC, 0, (y - 240) * WZ);
}

function discTexture(): THREE.CanvasTexture {
  const n = 32;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - 15.5, y - 15.5) / 16;
      if (r < 0.66 || (r < 0.95 && (x + y) % 2 === 0)) g.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

/** Thông số riêng của từng sprite đơn vị, nối thẳng vào shader. */
interface UnitUniforms {
  uPx: { value: THREE.Vector2 };
  uFlash: { value: number };
  uFlashColor: { value: THREE.Color };
  uDissolve: { value: number };
  uEdge: { value: THREE.Color };
  uGhost: { value: number };
  uRim: { value: THREE.Color };
  uRimDir: { value: THREE.Vector2 };
  uOutline: { value: THREE.Vector4 };
  uGray: { value: number };
  uSink: { value: number };
}

const UNIT_HEAD = /* glsl */ `
uniform vec2 uPx, uRimDir;
uniform float uFlash, uDissolve, uGhost, uGray, uSink;
uniform vec3 uFlashColor, uEdge, uRim;
uniform vec4 uOutline;
float uh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ubayer(vec2 c) {
  vec2 p = mod(floor(c), 4.0);
  return (mod(p.x * 2.0 + p.y * 3.0 + p.x * p.y, 4.0) * 4.0 + mod(p.x + p.y * 2.0, 4.0) + 0.5) / 16.0;
}`;

const UNIT_MAP = /* glsl */ `
vec4 sampledDiffuseColor = texture2D( map, vMapUv );
float isOutline = 0.0;
vec2 e1 = 1.0 / uPx;
if (sampledDiffuseColor.a < 0.5 && uOutline.a > 0.0) {
  float nb = max(max(texture2D(map, vMapUv + vec2(e1.x, 0.0)).a, texture2D(map, vMapUv - vec2(e1.x, 0.0)).a),
                 max(texture2D(map, vMapUv + vec2(0.0, e1.y)).a, texture2D(map, vMapUv - vec2(0.0, e1.y)).a));
  if (nb > 0.5) { sampledDiffuseColor = vec4(uOutline.rgb, 1.0); isOutline = 1.0; }
}
vec3 unitLight = diffuseColor.rgb;
diffuseColor = vec4(sampledDiffuseColor.rgb * mix(unitLight, vec3(1.0), isOutline), sampledDiffuseColor.a * diffuseColor.a);
`;

const UNIT_AFTER = /* glsl */ `
#include <alphatest_fragment>
if (isOutline < 0.5) {
  float rimA = texture2D(map, vMapUv + uRimDir * e1 * 2.0).a;
  if (rimA < 0.5) diffuseColor.rgb += uRim * 0.55 * (0.35 + sampledDiffuseColor.g);
}
float gray = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gray) * vec3(0.8, 0.85, 1.0), uGray);
if (uDissolve > 0.001) {
  float n = uh(floor(vMapUv * uPx / 4.0)) * 0.8 + uh(floor(vMapUv * uPx / 12.0)) * 0.2;
  if (n < uDissolve) discard;
  diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, step(n, uDissolve + 0.14));
}
if (uGhost > 0.01 && ubayer(gl_FragCoord.xy * 0.5) < uGhost) discard;
diffuseColor.rgb = mix(diffuseColor.rgb, uFlashColor, uFlash);
`;

const WHITE = new THREE.Color(1, 1, 1);
const CHAMPION_TINT = new THREE.Color();

function unitMaterial(): { mat: THREE.SpriteMaterial; u: UnitUniforms } {
  const mat = new THREE.SpriteMaterial({ alphaTest: 0.5, fog: true });
  const u: UnitUniforms = {
    uPx: { value: new THREE.Vector2(1152, 1152) }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uDissolve: { value: 0 },
    uEdge: { value: new THREE.Color(1, 0.8, 0.4) }, uGhost: { value: 0 }, uRim: { value: new THREE.Color(0, 0, 0) }, uRimDir: { value: new THREE.Vector2(1, 1) },
    uOutline: { value: new THREE.Vector4(1, 1, 1, 0) }, uGray: { value: 0 }, uSink: { value: 0 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${UNIT_HEAD}`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP\n${UNIT_MAP}\n#else\nvec4 sampledDiffuseColor = vec4(1.0); float isOutline = 0.0; vec2 e1 = vec2(0.0);\n#endif`)
      .replace('#include <alphatest_fragment>', `#ifdef USE_MAP\n${UNIT_AFTER}\n#else\n#include <alphatest_fragment>\n#endif`);
  };
  mat.customProgramCacheKey = () => 'battle-unit-v1';
  return { mat, u };
}

interface UnitView {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  u: UnitUniforms;
  tex: THREE.Texture | null;
  sheet: string;
  /** mỗi sheet một bản texture riêng (khung cắt khác nhau), đổi qua lại không phải nạp lại */
  texs: Map<string, THREE.Texture>;
  blob: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  cast: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  ghosts: THREE.Sprite[];
  trail: THREE.Vector3[];
  trailAt: number[];
  trailLen: number;
  wasMoving: boolean;
  pos: THREE.Vector3;
  size: number;
  height: number;
  recoil: THREE.Vector3;
  recoilUntil: number;
  flashFrom: number;
  flashUntil: number;
  lastHp: number;
  beatHitAt: number;
  ghost: number;
  presence: Presence;
  died: boolean;
  auraAt: number;
  bornAt: number;
  /** mốc ảnh nạp xong trễ: hiện dần thay vì nhảy ra */
  lateAt: number;
  hurtFlashAt: number;
}

type ShotKind = 'field' | 'assault' | 'riposte' | 'wide' | 'command' | 'skills' | 'items' | 'aim' | 'attack' | 'defend' | 'counter' | 'cast' | 'intro' | 'phase' | 'break' | 'finish';
interface Shot { back: number; side: number; up: number; mix: number; fov: number }
const CAMERA_CLOSE: Record<'command' | 'skills' | 'items' | 'aim' | 'attack' | 'defend' | 'counter' | 'cast', Shot> = {
  command: { back: 5.4, side: 1.95, up: 2.5, mix: .6, fov: 41 },
  skills: { back: 5.0, side: 2.2, up: 2.5, mix: .66, fov: 39 },
  items: { back: 5.3, side: 1.9, up: 3.0, mix: .6, fov: 41 },
  aim: { back: 5.1, side: 1.75, up: 2.45, mix: .76, fov: 38 },
  attack: { back: 4.3, side: 3.3, up: 2.2, mix: .8, fov: 42 },
  defend: { back: 4.9, side: 1.9, up: 2.35, mix: .68, fov: 42 },
  counter: { back: 4.6, side: -2.9, up: 2.2, mix: .78, fov: 42 },
  cast: { back: -3.4, side: 1.7, up: 1.15, mix: .1, fov: 36 },
};

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Bậc chất lượng hình: tự hạ khi máy chậm. */
const QUALITY: readonly { ratio: number; pixels: number; particles: number; clones: number }[] = [
  { ratio: 1.5, pixels: 2_350_000, particles: 1, clones: 4 },
  { ratio: 1.2, pixels: 1_700_000, particles: 0.7, clones: 3 },
  { ratio: 1, pixels: 1_150_000, particles: 0.45, clones: 2 },
  { ratio: 0.75, pixels: 760_000, particles: 0.3, clones: 1 },
];

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Các khoá kỹ năng không xoá khỏi bộ đệm: ảnh sprite gốc dùng chung giữa các đơn vị cùng loài. */
export class Battle3DStage implements Battle3DView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 160);
  private readonly units = new Map<string, UnitView>();
  private readonly baseTex = new Map<string, THREE.Texture>();
  private readonly discTex = discTexture();
  private readonly particles = new ParticlePool(1100);
  private readonly glyphs = new GlyphPool(140);
  readonly fx: BattleFx;
  private readonly telegraph = new TelegraphLayer();
  private readonly pfx = new PixelFxLayer();
  private readonly field: RealtimeField;
  private arena: BattleArena | null = null;
  private arenaWant = '';
  private fallback: THREE.Object3D[] = [];
  private fallbackFor = '';
  private disposed = false;
  private readonly camPos = new THREE.Vector3(0, 6, 16);
  private readonly camLook = new THREE.Vector3(0, 1, -1);
  private camFov = 40;
  private camRoll = 0;
  private shotKey = '';
  private shotAt = 0;
  private shotDuration = 0;
  private openedAt = -1;
  private readonly fromPos = new THREE.Vector3();
  private readonly fromLook = new THREE.Vector3();
  private fromFov = 40;
  private readonly targetPos = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly focusActor = new THREE.Vector3();
  private readonly focusTarget = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly screenRight = new THREE.Vector3();
  private readonly flatRight = new THREE.Vector3(1, 0, 0);
  private readonly castDir = new THREE.Vector3(0, 0, 1);
  private castLen = 0.5;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private projectionDirty = true;
  private lastNow = 0;
  private shakeUntil = 0;
  private shakeAmp = 0;
  private beatMotion: BattleVisualState['motion'];
  private beatSeen = -1;
  private foeFinished = false;
  private heroCued = false;
  private eventsOf: RealtimeDefense | AssaultRunner | undefined;
  private eventsRead = 0;
  private dimGoal = 0;
  private dim = 0;
  private gust = 0;
  private lastIntent = '';
  private fxFor = '';
  private riposteAt = -1e9;
  private swingSide = 1;
  // ---- đo tốc độ khung
  private quality = 0;
  private slowFrames = 0;
  private goodFrames = 0;
  private qualityAt = 0;
  private sizeDirty = true;
  private readonly cueCtx: PixelFxContext = { now: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), center: new THREE.Vector3(), heightFrom: 2, heightTo: 2, targets: undefined };
  private readonly cueTargets: { pos: THREE.Vector3; height: number }[] = [];
  private readonly spot = { x: 0, z: 0 };
  private readonly subOut = { x: 0, z: 0 };
  private lastResponseAt = -1;
  private perfectUntil = 0;
  private lastPlaybackAt = -1;
  private choreoEmitAt = 0;
  private trailEmitAt = 0;
  private lastCinema: BattleCinema | undefined;
  private glowBoost = 0;
  private groundFlashAt = -1e9;
  private standIn: [THREE.CanvasTexture | null, THREE.CanvasTexture | null] = [null, null];
  private width = 0;
  private height = 0;
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();
  private readonly tmp3 = new THREE.Vector3();
  private readonly mtx = new THREE.Matrix4();
  private readonly glint = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  private readonly glintTex: THREE.CanvasTexture;
  private readonly bolts: THREE.Sprite[] = [];
  private readonly hero: THREE.Color = new THREE.Color();
  private readonly seenPose = new Set<string>();
  private readonly castGeo = new THREE.BufferGeometry();

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x07070a, 1);
    this.scene.fog = new THREE.Fog(0x0b0c0a, 22, 60);
    this.fx = new BattleFx(this.particles, this.glyphs, {
      shake: (now, amp, ms) => this.shake(now, amp, ms),
      flash: (x, z, c, p, r, now, ms) => this.arena?.flash(x, z, c, p, r, now, ms),
    });
    this.glintTex = glintTexture();
    this.field = new RealtimeField(this.glintTex);
    this.scene.add(this.particles.group, this.glyphs.group, this.telegraph.group, this.glint, this.field.group, this.pfx.group);
    this.glint.visible = false;
    this.glint.material.map = this.glintTex;
    // bóng hắt: hình chữ nhật đơn vị, chân ở y = 0
    this.castGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    this.castGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    this.castGeo.setIndex([0, 1, 2, 0, 2, 3]);
  }

  private get calm(): boolean { return this.reducedMotion.matches; }

  // ------------------------------------------------------------------ sân
  private ensureArena(session: BattleSessionState): void {
    if (this.arenaWant === session.mapId) return;
    const map = session.mapId;
    this.arenaWant = map;
    const base = `battle-scenes/${map}/arena/`;
    const build = (ground: HTMLImageElement, floor: HTMLImageElement, panorama: HTMLImageElement, props: HTMLImageElement, atlas: NonNullable<ReturnType<typeof getCachedArenaAtlas>>) => {
      this.clearFallback();
      if (this.arena) { this.scene.remove(this.arena.group); this.arena.dispose(); }
      this.arena = new BattleArena(map, { ground, floor, panorama, props, atlas }, this.particles, this.renderer.capabilities.getMaxAnisotropy(), this.calm);
      this.scene.add(this.arena.group);
      const k = this.arena.keyDir;
      const flat = Math.hypot(k.x, k.z);
      this.castDir.set(-k.x / (flat || 1), 0, -k.z / (flat || 1));
      this.castLen = Math.max(0.22, Math.min(0.72, flat / Math.max(0.2, k.y)));
    };
    const [g, f, p, pr] = ['ground', 'floor', 'panorama', 'props'].map((n) => getCachedImage(`${base}${n}.png`));
    const atlas = getCachedArenaAtlas(map);
    if (g && f && p && pr && atlas) { build(g, f, p, pr, atlas); return; }
    void Promise.all([
      loadExpeditionImage(`${base}ground.png`), loadExpeditionImage(`${base}floor.png`), loadExpeditionImage(`${base}panorama.png`),
      loadExpeditionImage(`${base}props.png`), loadArenaAtlas(map),
    ]).then(([a, b, c, d, at]) => {
      if (!this.disposed && this.arenaWant === map) build(a, b, c, d, at);
    }).catch(() => undefined);
  }

  /** Thiếu bộ ảnh sân: dùng ảnh nền phẳng của vùng. */
  private ensureFallback(session: BattleSessionState): void {
    const path = `battle-scenes/${session.mapId}/backdrop.png`;
    if (this.arena || this.fallbackFor === path) return;
    const img = getCachedImage(path);
    if (!img) return;
    this.fallbackFor = path;
    this.clearFallback();
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const w = 60;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, w * (img.height / img.width)), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
    back.position.set(2, w * (img.height / img.width) / 2 - 6, -20);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x2c3026 }));
    ground.rotation.x = -Math.PI / 2;
    this.fallback = [back, ground];
    this.scene.add(back, ground);
  }

  private clearFallback(): void {
    for (const o of this.fallback) {
      this.scene.remove(o);
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.MeshBasicMaterial;
        m.map?.dispose();
        m.dispose();
      }
    }
    this.fallback = [];
  }

  // ------------------------------------------------------------------ đơn vị
  private texFor(path: string): THREE.Texture | null {
    const cached = this.baseTex.get(path);
    if (cached) return cached;
    const img = getCachedImage(path);
    if (!img) return null;
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    this.baseTex.set(path, t);
    return t;
  }

  private standInTex(foe: boolean): THREE.CanvasTexture {
    const i = foe ? 1 : 0;
    const known = this.standIn[i];
    if (known) return known;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    drawStandIn(c.getContext('2d')!, 32, 52, 68, foe);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    this.standIn[i] = t;
    return t;
  }

  private unitView(uid: string): UnitView {
    let u = this.units.get(uid);
    if (u) return u;
    const { mat, u: uniforms } = unitMaterial();
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 3;
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.discTex, transparent: true, depthWrite: false, opacity: 0.42, alphaTest: 0.2, fog: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.renderOrder = 1;
    const cast = new THREE.Mesh(this.castGeo, new THREE.MeshBasicMaterial({ color: 0x04050a, transparent: true, depthWrite: false, opacity: 0.34, alphaTest: 0.3, side: THREE.DoubleSide, fog: false }));
    cast.matrixAutoUpdate = false;
    cast.frustumCulled = false;
    cast.renderOrder = 1;
    this.scene.add(sprite, blob, cast);
    u = {
      sprite, mat, u: uniforms, tex: null, sheet: '', texs: new Map(), blob, cast, ghosts: [], trail: [], trailAt: [], trailLen: 0, wasMoving: false, pos: new THREE.Vector3(),
      size: 3, height: 3, recoil: new THREE.Vector3(), recoilUntil: 0, flashFrom: 0, flashUntil: 0, lastHp: -1, beatHitAt: -1e9, ghost: 0,
      presence: { spawn: 1, gone: 0 }, died: false, auraAt: 0, bornAt: this.lastNow, lateAt: -1e9, hurtFlashAt: -1e9,
    };
    this.units.set(uid, u);
    return u;
  }

  private ghostsOf(u: UnitView): THREE.Sprite[] {
    if (u.ghosts.length) return u.ghosts;
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02, color: 0xbfd8ff, map: u.tex }));
      g.visible = false;
      this.scene.add(g);
      u.ghosts.push(g);
      u.trail.push(new THREE.Vector3(), ...(i ? [] : [new THREE.Vector3()]));
    }
    return u.ghosts;
  }

  private shake(now: number, amp: number, ms: number): void {
    if (this.calm) return;
    const k = battleOptions.shake;
    if (k <= 0) return;
    this.shakeUntil = Math.max(this.shakeUntil, now + ms);
    this.shakeAmp = Math.max(this.shakeAmp, amp * k);
  }

  /** Lóe trúng đòn + giật lùi. */
  private hitReact(u: UnitView, from: THREE.Vector3 | undefined, now: number, party: boolean, power: number): void {
    // đòn nhiều nhịp: chỉ lóe trắng cách quãng, giật lùi thì nhịp nào cũng có
    if (flashAllowed(u.hurtFlashAt, now)) {
      u.hurtFlashAt = now;
      u.flashFrom = now;
      u.flashUntil = now + (party ? 130 : 95);
      u.u.uFlashColor.value.setHex(party ? 0xff4a3a : 0xffffff);
    }
    if (from) u.recoil.copy(u.pos).sub(from).setY(0);
    else u.recoil.set(party ? -1 : 1, 0, party ? 0.3 : -0.3);
    if (u.recoil.lengthSq() < 1e-4) u.recoil.set(party ? -1 : 1, 0, 0);
    u.recoil.normalize().multiplyScalar(power);
    u.recoilUntil = now + 240;
  }

  /** Thực thi một hiệu ứng của vũ đạo kỹ năng. */
  private runFx(fx: ChoreoFx, now: number, session: BattleSessionState, actorUid: string, targetUid: string | undefined, support = false): void {
    if (fx.kind === 'shake') { this.shake(now, fx.amp, fx.ms); return; }
    if (fx.kind === 'bolt') return;
    const at = fx.at;
    if (at === 'self') {
      const self = this.units.get(actorUid);
      if (self) this.drawChoreoFx(fx, self.pos);
      return;
    }
    const actor = session.combatants.find((c) => c.unitUid === actorUid);
    const side = support ? actor?.side : actor?.side === 'party' ? 'enemy' : 'party';
    const one = targetUid ? this.units.get(targetUid) : undefined;
    if (at === 'target' && one) { this.drawChoreoFx(fx, one.pos); return; }
    const center = this.tmp3.set(0, 0, 0);
    let n = 0;
    for (const c of session.combatants) {
      if (c.side !== side || !c.alive) continue;
      const v = this.units.get(c.unitUid);
      if (!v) continue;
      if (at === 'targets') this.drawChoreoFx(fx, v.pos);
      else if (at === 'target') { this.drawChoreoFx(fx, v.pos); return; }
      center.add(v.pos);
      n++;
    }
    if (at === 'center' && n) this.drawChoreoFx(fx, center.multiplyScalar(1 / n));
  }

  private drawChoreoFx(fx: Exclude<ChoreoFx, { kind: 'shake' } | { kind: 'bolt' }>, p: THREE.Vector3): void {
    const pos = this.tmp.copy(p);
    switch (fx.kind) {
      case 'slash': this.fx.slash(pos.setY(p.y + (fx.height ?? HEAD * 0.75)), fx.color ?? 0xffffff, fx.rot, fx.scale); break;
      case 'ring': this.fx.ring(pos, fx.color ?? 0xffffff, fx.size, fx.life); break;
      case 'sparks': this.fx.sparks(pos.setY(p.y + HEAD * 0.8), fx.color ?? 0xffffff, fx.count); break;
      case 'burst': this.fx.burst(pos.setY(p.y + (fx.height ?? HEAD * 0.8)), fx.color ?? 0xffffff); break;
      case 'leaves': this.fx.leaves(pos, fx.count, fx.up, fx.spread); break;
      case 'debris': this.fx.debris(pos, fx.style, fx.count, fx.up, fx.spread); break;
      case 'motes': this.fx.motes(pos, fx.count, fx.color ?? 0xffffff, fx.rise ?? 2); break;
      case 'pillar': this.fx.pillar(pos, fx.color ?? 0xffffff); break;
    }
  }

  /** Lệnh hiệu ứng do lớp sự kiện xếp hàng (fxKey, triệu hồi, Phá Thế, gục, đổi pha). */
  private drainFx(now: number, session: BattleSessionState, vis: BattleVisualState): void {
    const q = vis.fxQueue;
    if (!q?.length) return;
    for (let i = 0; i < q.length;) {
      const call = q[i];
      if (now < call.at) { i++; continue; }
      q.splice(i, 1);
      if (now - call.at > 1500) continue;
      const to = this.units.get(call.targetUid ?? call.actorUid);
      if (!to) continue;
      const from = this.units.get(call.actorUid) ?? to;
      const unit = session.combatants.find((c) => c.unitUid === (call.targetUid ?? call.actorUid));
      const actor = session.combatants.find((c) => c.unitUid === call.actorUid);
      this.focusActor.copy(from.pos).setY(0);
      this.focusTarget.copy(to.pos).setY(0);
      const toH = to.height * 0.78;
      switch (call.kind) {
        case 'key':
          if (call.key === 'fury.start' && actor?.isBoss && !this.calm) this.playCues(bossMomentCues(actor.templateId, 'fury'), now, session, call.actorUid, [call.actorUid]);
          runFxKey(this.fx, call.key ?? 'note', { now, from: this.focusActor, to: this.focusTarget, fromH: from.height * 0.78, toH, element: actor?.element, calm: this.calm }); break;
        case 'summon': runSummon(this.fx, now, this.focusTarget, toH, unit?.element, this.calm); break;
        case 'break': runBreak(this.fx, now, this.focusTarget, toH, this.calm); break;
        case 'phase': runPhase(this.fx, now, this.focusTarget, toH, unit?.element, this.calm); this.glowBoost = 0.5; this.shake(now + 620, 0.34, 1400); break;
        case 'hit': {
          const at = this.tmp.copy(this.focusTarget).setY(toH * 0.55);
          const c = ELEMENT_FX[actor?.element ?? ''] ?? 0xffffff;
          this.fx.burst(at, call.crit ? 0xffd36a : c, call.crit ? 1.5 : 1);
          if (call.crit) { this.fx.sparks(at, 0xfff0b0, 10); this.shake(now, 0.16, 140); }
          break;
        }
        case 'status': this.fx.motes(this.focusTarget, 5, call.color ?? 0xffffff, 1.8); break;
        case 'heal': runFxKey(this.fx, 'heal.light', { now, from: this.focusActor, to: this.focusTarget, fromH: toH, toH, calm: this.calm }); break;
        case 'shield': runFxKey(this.fx, 'shield.steel', { now, from: this.focusActor, to: this.focusTarget, fromH: toH, toH, calm: this.calm }); break;
      }
    }
  }

  // ------------------------------------------------------------------ khung hình
  frame(now: number, session: BattleSessionState, vis: BattleVisualState, poses: readonly UnitPose[]): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.watchSpeed(now);
    if (w && h && (w !== this.width || h !== this.height || this.sizeDirty)) {
      this.width = w;
      this.height = h;
      this.sizeDirty = false;
      const q = QUALITY[this.quality];
      const pixelRatio = Math.min(window.devicePixelRatio || 1, q.ratio, Math.sqrt(q.pixels / (w * h)));
      this.renderer.setDrawingBufferSize(w, h, pixelRatio);
      this.camera.aspect = w / h;
      this.projectionDirty = true;
    }
    const dt = this.lastNow ? Math.min(0.1, (now - this.lastNow) / 1000) : 0.016;
    this.lastNow = now;
    const timeSec = (now / 1000) % 3600;
    this.particles.begin(timeSec);
    this.glyphs.begin(timeSec);
    this.ensureArena(session);
    this.ensureFallback(session);
    this.preloadFx(session);
    this.drainFx(now, session, vis);

    const m = vis.motion;
    const calm = this.calm;
    const choreo = m?.skillId ? HERO_CHOREO[m.skillId] : undefined;
    const attacker = m ? session.combatants.find((c) => c.unitUid === m.actorUid) : undefined;
    const heavy = Boolean(attacker?.isBoss);

    // nhịp đánh vừa trôi qua → va chạm (đếm theo thứ tự nhịp: né thời gian thực có thể dời mốc bắt đầu)
    if (m !== this.beatMotion) { this.beatMotion = m; this.beatSeen = -1; this.foeFinished = false; this.heroCued = false; this.heroFxReady = false; }
    if (m && attacker) {
      if (attacker.side === 'party') this.heroCues(now, session, m, choreo);
      for (let i = this.beatSeen + 1; i < m.beats.length; i++) {
        const t = m.startMs + m.beats[i];
        if (t > now) break;
        this.beatSeen = i;
        if (now - t < 400) this.onBeat(now, i, t, session, vis, attacker.side === 'party', heavy);
      }
      if (attacker.side !== 'party') this.foeCues(now, session, vis, attacker);
    }
    const run = vis.realtime ?? vis.assault;
    this.readEvents(now, session, vis, run);
    // kỹ năng hỗ trợ (không có nhịp đánh) của anh hùng có vũ đạo: vòng ấn + hạt quanh đồng đội
    const pb = vis.playback;
    if (pb && pb.startedMs !== this.lastPlaybackAt) {
      this.lastPlaybackAt = pb.startedMs;
      const caster = session.combatants.find((c) => c.unitUid === pb.actorUid);
      const offensive = m && m.actorUid === pb.actorUid && now - (m.startMs + m.beats[m.beats.length - 1]) < 600;
      if (pb.kind === 'player_skill' && caster?.side === 'party' && !offensive) {
        const own = vis.castSkillId ? heroChoreo.heroSupportCues(caster.templateId, vis.castSkillId) : undefined;
        const old = supportCastFx(caster.templateId, vis.castSkillId); // gọi cả khi không vẽ: hàm này phát tiếng
        if (own?.length) this.playCues(own, now, session, caster.unitUid, this.partyUids(session));
        if (!calm && !own?.some((c) => pixelFxReady(c.fx))) for (const fx of old) this.runFx(fx, now, session, pb.actorUid, undefined, true);
      }
    }

    const poseNow = vis.realtime ? now : warpMotionTime(vis, now, !calm && battleOptions.hitStop);
    this.seenPose.clear();
    const menuTarget = vis.cameraFocus?.menu ? vis.cameraFocus.targetUid : undefined;
    for (const p of poses) {
      this.seenPose.add(p.unit.unitUid);
      this.updateUnit(p, now, poseNow, dt, session, vis, poses, menuTarget);
    }
    for (const [uid, u] of this.units) {
      if (this.seenPose.has(uid)) continue;
      this.releaseUnit(u);
      this.units.delete(uid);
    }
    this.updateField(now, dt, vis, run);
    if (this.glint.visible && !(m && now < m.startMs + m.beats[m.beats.length - 1])) this.glint.visible = false;
    this.updateBolts(now, session, vis);
    this.updateResponse(now, vis);
    this.telegraph.update(now, vis, vis.realtime || m?.support ? undefined : attacker, this.units, session);

    const cin = vis.cinema;
    if (cin !== this.lastCinema) {
      this.lastCinema = cin;
      if (cin && !cin.skipped && !calm && (cin.kind === 'phase' || (cin.kind === 'intro' && cin.durationMs > 1200))) {
        const star = session.combatants.find((c) => c.unitUid === cin.uid);
        if (star) this.playCues(cinemaCues(star.templateId, cin.kind, cin.phase ?? 1, cin.durationMs), cin.startedMs, session, cin.uid, [cin.uid]);
      }
    }
    this.glowBoost *= Math.exp(-dt * 0.8);
    this.updateMood(now, dt, session, vis, attacker);
    this.arena?.update(now, dt, session, this.glowBoost);
    if (this.arena) {
      const fog = this.scene.fog as THREE.Fog;
      fog.color.copy(this.arena.mood.fog);
      fog.near = this.arena.mood.fogNear;
      fog.far = this.arena.mood.fogFar;
      this.renderer.setClearColor(this.arena.mood.fog, 1);
      vis.arenaShade = this.arena.mood.shade;
      vis.arenaStorm = this.arena.mood.storm;
    }
    this.particles.flush();
    this.glyphs.flush();
    this.updateCamera(now, dt, vis, poses, session);
    this.pfx.calm = calm ? true : null;
    this.pfx.update(now, this.camera);
    this.renderer.render(this.scene, this.camera);
    vis.gpuInfo = this.renderer.info.render;
  }

  private onBeat(now: number, idx: number, beatAt: number, session: BattleSessionState, vis: BattleVisualState, heroSide: boolean, heavy: boolean): void {
    const m = vis.motion!;
    const choreo = m.skillId ? HERO_CHOREO[m.skillId] : undefined;
    const attacker = session.combatants.find((c) => c.unitUid === m.actorUid);
    const color = ELEMENT_FX[attacker?.element ?? ''] ?? 0xffffff;
    const last = idx === m.beats.length - 1;
    const ext = choreo as SkillChoreo | undefined;
    const ownFx = Boolean(ext?.cues && heroSide && this.heroFxReady);
    if (m.support) return;
    const foe = !heroSide && attacker ? enemyChoreoNow(session, vis, attacker, now)?.choreo : undefined;
    if (foe?.impact) this.playCues(foe.impact(idx, m.beats.length), now, session, m.actorUid, m.targetUids);
    // né thời gian thực: trúng hay không do lõi quyết, va chạm vẽ theo sự kiện của lõi
    if (!heroSide && vis.realtime) {
      this.shake(now, heavy ? 0.1 : 0.06, 110);
      return;
    }
    if (choreo?.impact) {
      // `impact` cũng phát tiếng vũ khí, nên luôn gọi; hình cũ chỉ vẽ khi không có hình mới
      const old = choreo.impact(idx, m.beats.length);
      if (!ownFx && !this.calm) for (const fx of old) this.runFx(fx, now, session, m.actorUid, m.targetUids[0]);
    }
    const from = this.units.get(m.actorUid);
    for (const uid of m.targetUids) {
      const t = this.units.get(uid);
      if (!t) continue;
      const answered = !heroSide && beatAnswered(vis, beatAt);
      t.beatHitAt = now;
      if (!answered) this.hitReact(t, from?.pos, now, !heroSide, heroSide ? ext?.recoil?.(idx, m.beats.length) ?? (last ? 0.5 : 0.28) : heavy ? 0.7 : 0.45);
      if (this.calm) continue;
      const mid = this.tmp.copy(t.pos).setY(t.pos.y + Math.min(2.6, t.height * 0.42));
      if (heroSide) {
        if (!ownFx) this.fx.burst(mid, color, last ? 1.35 : 0.95);
        if (!choreo) this.fx.slash(mid, color, (idx % 2 ? 0.7 : -0.7) + Math.random() * 0.3, last ? 1.4 : 1);
        if (last || flashAllowed(this.groundFlashAt, now)) {
          this.groundFlashAt = now;
          this.fx.flash(t.pos.x, t.pos.z, color, last ? 1.1 : 0.6, 5, now, 220);
        }
        if (last && heavyHit(m)) this.crack(t.pos, 2.4);
      } else if (!answered) {
        this.fx.ring(this.tmp2.copy(t.pos).setY(0), color, heavy ? 3.4 : 2.2);
        if (heavy) this.crack(t.pos, last ? 3.2 : 2.2);
        if (!foe) this.fx.slash(mid, color, (Math.random() - 0.5) * 1.6 + (Math.random() < 0.5 ? 0 : Math.PI), heavy ? 1.5 : 1.1);
        if (heavy) this.fx.dust(t.pos, 8, 2.2);
        if (flashAllowed(this.groundFlashAt, now)) {
          this.groundFlashAt = now;
          this.fx.flash(t.pos.x, t.pos.z, 0xff5040, 0.9, 5, now, 240);
        }
        if (flashAllowed(vis.hurtPulseAt ?? -1e9, now)) vis.hurtPulseAt = now;
      }
    }
    this.gust = Math.max(this.gust, last ? (heavy ? 1.6 : 1) : heavy ? 0.9 : 0.5);
    this.shake(now, heroSide ? (last ? 0.15 : 0.08) : heavy ? 0.2 : 0.11, heavy || last ? 190 : 120);
  }

  private updateUnit(p: UnitPose, now: number, poseNow: number, dt: number, session: BattleSessionState, vis: BattleVisualState, poses: readonly UnitPose[], menuTarget?: string): void {
    const uid = p.unit.unitUid;
    const u = this.unitView(uid);
    const calm = this.calm;
    const m = vis.motion;
    if (p.sheetPath && u.sheet !== p.sheetPath) {
      let next = u.texs.get(p.sheetPath);
      if (!next) {
        const base = this.texFor(p.sheetPath);
        if (base) {
          next = base.clone();
          // dùng chung ảnh gốc: chỉ đánh dấu bản sao, không bắt card đồ hoạ nạp lại ảnh
          next.version = base.version;
          u.texs.set(p.sheetPath, next);
        }
      }
      if (next) {
        if (!u.tex && now - u.bornAt > 260) u.lateAt = now;
        const first = !u.tex;
        u.tex = next;
        u.mat.map = next;
        u.cast.material.map = next;
        if (first) { u.mat.needsUpdate = true; u.cast.material.needsUpdate = true; }
        u.sheet = p.sheetPath;
        const img = next.image as HTMLImageElement;
        u.u.uPx.value.set(img.width, img.height);
        for (const g of u.ghosts) g.material.map = next;
      }
    }
    if (u.tex && u.sheet !== STAND_IN) {
      const own = u.sheet === p.sheetPath;
      const rows = own ? p.rows : Math.max(1, Math.round((u.u.uPx.value.y / u.u.uPx.value.x) * 6));
      const row = own ? p.row : 0;
      u.tex.repeat.set(p.flip ? -1 / 6 : 1 / 6, 1 / rows);
      u.tex.offset.set((p.flip ? p.frame + 1 : p.frame) / 6, 1 - (row + 1) / rows);
    } else if (!u.tex && p.missing) {
      // ảnh hỏng: dùng dáng thay thế, vẫn ngắm và đánh được
      u.tex = this.standInTex(p.unit.side === 'enemy');
      u.sheet = STAND_IN;
      u.mat.map = u.tex;
      u.mat.needsUpdate = true;
      u.cast.material.map = u.tex;
      u.cast.material.needsUpdate = true;
      u.u.uPx.value.set(64, 64);
    }
    const pr = presenceOf(session, p.unit, now, u.presence);
    // vị trí: nhà + lao tới (+ giật lùi khi trúng đòn)
    toWorld(p.home.x + p.lunge.x, p.home.y + p.lunge.y + p.lift, u.pos);
    u.pos.y = p.lift * WPC;
    if (now < u.recoilUntil) u.pos.addScaledVector(u.recoil, smooth((u.recoilUntil - now) / 240));
    if (pr.gone > 0 && leftField(p.unit)) u.pos.x += pr.gone * 3.2;
    const size = p.drawW * WPC;
    u.size = size;
    u.height = size * (1 - p.footFrac) * (p.cell === 256 ? 0.92 : 0.82);
    const visible = Boolean(u.tex) && pr.gone < 1 && p.shown > 0.001;
    u.sprite.visible = visible;
    u.sprite.center.set(0.5, p.footFrac);
    u.sprite.scale.set(size, size, 1);
    u.sprite.position.copy(u.pos);
    u.mat.rotation = 0;
    let liftNow = 0;
    let sideShift = 0;
    let fade = 1;

    if (p.control && p.unit.alive) {
      this.poseControlled(p, u, now, size, vis, calm);
      liftNow = u.pos.y;
    } else if (m && m.actorUid === uid && p.unit.alive && !calm) {
      const first = m.startMs + m.beats[0];
      const last = m.startMs + m.beats[m.beats.length - 1];
      const rel = poseNow - first;
      let tgt: UnitPose | undefined;
      for (const q of poses) if (m.targetUids.includes(q.unit.unitUid)) { tgt = q; break; }
      const dir = tgt ? Math.sign(tgt.home.x - p.home.x) || 1 : 1;
      const big = p.drawW > 200;
      let sx = 1, sy = 1, lift = 0, tilt = 0, push = 0, spin = 0;
      const anim = m.anim ?? (m.melee ? 'lunge' : 'projectile');
      const approach = clamp01((rel + 510) / 450);
      const back = clamp01((poseNow - last - 80) / 380);
      if (rel < -510) {
        // lấy đà: nén người, ngả ra sau (Lao Xuyên lùi hẳn về sau, Nhảy Bổ khuỵu sâu)
        const k = smooth(clamp01((rel + 820) / 310));
        const deep = anim === 'leap' || anim === 'slam' ? 1.8 : 1;
        sx = 1 + 0.12 * k * deep; sy = 1 - 0.1 * k * deep; tilt = -dir * 0.14 * k;
        if (anim === 'dash') push = -0.9 * k;
        if (anim === 'spin') spin = k * 0.6;
      } else if (poseNow <= last + 460) {
        switch (anim) {
          case 'leap': { // bật thật cao, treo trên không, giáng thẳng xuống đúng nhịp
            const t = clamp01((rel + 700) / 700);
            lift = (big ? 2.2 : 3.2) * Math.pow(Math.sin(t * Math.PI), 0.55) * (t < 1 ? 1 : 0);
            tilt = dir * (t < 0.7 ? -0.15 : 0.35) * Math.sin(t * Math.PI);
            if (t > 0.75 && t < 1) { sy = 1.18; sx = 0.86; }
            break;
          }
          case 'combo': { // áp sát rồi mỗi nhịp một nhát, thân lắc trái phải
            lift = Math.sin(approach * Math.PI) * 0.5 * (approach < 1 ? 1 : 0);
            for (let i = 0; i < m.beats.length; i++) {
              const d = poseNow - m.startMs - m.beats[i];
              if (d > -130 && d < 110) {
                const k = Math.max(0, 1 - Math.abs(d + 10) / 120);
                lift += 0.32 * k; tilt = dir * 0.28 * (i % 2 ? -1 : 1) * k; push += 0.3 * k;
              }
            }
            break;
          }
          case 'feint': { // nhát nhử nhẹ → nhảy lùi chờ → vồ thật
            lift = Math.sin(approach * Math.PI) * 0.6 * (approach < 1 ? 1 : 0);
            if (m.beats.length > 1) {
              const b0 = m.startMs + m.beats[0], b1 = m.startMs + m.beats[1];
              const pause = clamp01((poseNow - b0 - 90) / (b1 - b0 - 330));
              if (pause > 0 && pause < 1) { push = -1.3 * Math.sin(pause * Math.PI); lift = 0.7 * Math.sin(pause * Math.PI); tilt = -dir * 0.12; }
              const pounce = clamp01((poseNow - (b1 - 260)) / 260);
              if (pounce > 0 && pounce < 1) { lift = Math.sin(pounce * Math.PI) * 1.1; tilt = dir * 0.3; sx = 1.12; }
            }
            break;
          }
          case 'dash': { // lao thẳng tầm thấp, thân kéo dài
            const k = Math.sin(approach * Math.PI);
            sx = 1 + 0.28 * k; sy = 1 - 0.14 * k; tilt = dir * 0.38 * k;
            push = approach < 1 ? -0.9 * (1 - approach) : 0;
            break;
          }
          case 'spin': { // xoay tròn quét cả đội (lật sprite giả xoay 3D)
            const t = clamp01((rel + 300) / (last - first + 600));
            spin = t * 4;
            lift = Math.sin(t * Math.PI) * 0.35;
            break;
          }
          case 'slam': { // nhảy tại chỗ rồi dậm đất
            const t = clamp01((rel + 520) / 520);
            lift = Math.sin(t * Math.PI) * (big ? 1.4 : 1.9) * (t < 1 ? 1 : 0);
            if (t > 0.7 && t < 1) { sy = 1.15; sx = 0.9; }
            break;
          }
          case 'projectile':
          case 'barrage': { // vươn người, mỗi phát giật nhẹ ra sau
            const k = Math.sin(clamp01((rel + 510) / 520) * Math.PI);
            sy = 1 + 0.06 * k; tilt = dir * 0.06 * k;
            for (const b of m.beats) {
              const d = poseNow - (m.startMs + b - 400);
              if (d > 0 && d < 140) { push -= 0.18 * (1 - d / 140); sx = 1.08; }
            }
            break;
          }
          default: {
            lift = Math.sin(approach * Math.PI) * (big ? 0.55 : 1.05) * (approach < 1 ? 1 : 0);
            tilt = dir * 0.2 * Math.sin(approach * Math.PI);
          }
        }
        if (back > 0 && m.melee) { lift = Math.sin(back * Math.PI) * 0.45; tilt = -dir * 0.1 * Math.sin(back * Math.PI); }
      }
      // vũ đạo riêng của địch (foe-choreo.ts) thay chuyển động chung
      const fp = p.foePose;
      if (fp && now <= last + 520) {
        ({ sx, sy, lift, tilt, push, spin } = fp);
        sideShift = fp.side ?? 0;
        fade = fp.alpha ?? 1;
        if (fp.scale) { sx *= fp.scale; sy *= fp.scale; }
      }
      // vũ đạo riêng của kỹ năng anh hùng (hero-choreo.ts) đè lên chuyển động chung
      const choreo = m.skillId ? HERO_CHOREO[m.skillId] : undefined;
      if (choreo) {
        const ct: ChoreoTime = { now: poseNow, rel, approach, beatT: this.beatTimes(m.startMs, m.beats), dir };
        const cp = choreo.pose(ct) as ReturnType<typeof choreo.pose> & { side?: number; alpha?: number };
        ({ sx, sy, lift, tilt, push, spin } = cp);
        if (now <= last + 460) { sideShift = cp.side ?? 0; fade = cp.alpha ?? 1; }
        if (choreo.emit && now - this.choreoEmitAt > 45 && now <= last + 200) {
          this.choreoEmitAt = now;
          for (const fx of choreo.emit(ct)) this.runFx(fx, now, session, uid, m.targetUids[0]);
        }
      }
      if (push) u.sprite.position.x += dir * push;
      u.sprite.position.z += sideShift;
      if (spin) sx *= Math.cos(spin * Math.PI * 2) || 0.05;
      liftNow = lift;
      if (!fp) for (const beat of m.beats) {
        const d = poseNow - (m.startMs + beat);
        if (d > -40 && d < 90) { const k = 1 - Math.abs(d - 25) / 65; sx = Math.max(sx, 1 + 0.16 * k); sy = Math.min(sy, 1 - 0.12 * k); }
      }
      u.sprite.position.y += lift;
      u.sprite.scale.set(size * sx, size * sy, 1);
      u.mat.rotation = tilt;
      // chớp cảnh báo trên đầu quái ngay trước mỗi nhịp đánh (canh Đỡ / Né)
      if (p.unit.side === 'enemy' && !m.support) {
        for (const beat of m.beats) {
          const until = m.startMs + beat - now;
          if (until > 0 && until < 240) {
            const k = 1 - until / 240;
            this.glint.material.color.set(until < 90 ? 0xfff3c4 : 0xffd27a);
            this.glint.material.opacity = 0.4 + 0.6 * k;
            this.glint.material.rotation = now / 220;
            this.glint.scale.setScalar(0.5 + k * 0.8);
            this.glint.position.copy(u.pos).setY(size * (1 - p.footFrac) * 0.86 + lift);
            this.glint.visible = true;
            break;
          }
        }
      }
    } else if (p.unit.alive && !calm && !m) {
      // nhịp thở nhẹ khi đứng chờ
      const b = Math.sin(now / 520 + p.home.x) * 0.008;
      u.sprite.scale.set(size * (1 - b), size * (1 + b), 1);
    }

    // ---- mất máu ngoài nhịp đánh (độc, phản, cơ chế)
    if (u.lastHp >= 0 && p.unit.hp < u.lastHp && now - u.beatHitAt > 520) {
      const a = m ? this.units.get(m.actorUid) : undefined;
      this.hitReact(u, a && a !== u ? a.pos : undefined, now, p.unit.side === 'party', 0.3);
      if (!calm) this.fx.burst(this.tmp.copy(u.pos).setY(HEAD * 0.9), p.unit.side === 'party' ? 0xff8a7a : 0xfff1c8);
      this.shake(now, p.unit.side === 'party' ? 0.12 : 0.09, 140);
    }
    u.lastHp = p.unit.hp;

    // ---- gục xuống
    if (!p.unit.alive && p.unit.side === 'enemy' && !u.died) {
      u.died = true;
      if (!leftField(p.unit) && pr.deathAt !== undefined && now - pr.deathAt < 900) {
        runDeath(this.fx, u.pos, u.height, p.unit.element, isBossUnit(p.unit));
        if (p.unit.isBoss && !calm) this.playCues(bossMomentCues(p.unit.templateId, 'death'), now, session, uid, [uid]);
      }
    } else if (p.unit.alive) u.died = false;

    // ---- không chọn được (lặn, ẩn mình)
    const hidden = Boolean(p.unit.untargetable && p.unit.alive);
    u.ghost += ((hidden ? 1 : 0) - u.ghost) * Math.min(1, dt * 4);
    const diver = hidden || u.ghost > 0.02;
    if (diver && p.unit.templateId.startsWith('leviathan')) {
      u.sprite.position.y -= u.ghost * size * 0.72;
      if (hidden && now - u.auraAt > 260) {
        u.auraAt = now;
        this.fx.glyph({ kind: 'ripple', color: 0x9fe8ff, size: 2.2, life: 1.4 }, u.pos.x, 0.06, u.pos.z);
        this.fx.spray({ shape: 'bubble', color: 0xd8f8ff, life: 1.1, size: 0.2, gravity: -1.2 }, 3, u.pos.x, 0.2, u.pos.z, 1, 1.4, 1.8);
      }
    }

    // ---- hào quang giữ lâu (cuồng nộ…)
    const aura = vis.auras?.[uid];
    if (aura && p.unit.alive && !calm && now - u.auraAt > 150) {
      u.auraAt = now;
      this.fx.motes(u.pos, 2, aura, 2.6);
    }

    // ---- màu: ánh sáng sân + lóe
    const un = u.u;
    if (this.arena) {
      this.arena.lightAt(u.pos.x, u.pos.z, this.hero);
      u.mat.color.copy(this.hero);
      un.uRim.value.copy(this.arena.rim).multiplyScalar(0.55 + this.arena.mood.glow * 0.5);
      un.uRimDir.value.set(this.arena.keyDir.x >= 0 ? 1 : -1, 0.8);
    } else u.mat.color.setRGB(1, 1, 1);
    // Quán Quân mượn hình quái khác: nhuộm màu riêng để dễ nhận
    const tint = championTintOf(p.unit.templateId);
    if (tint) u.mat.color.multiply(CHAMPION_TINT.set(tint).lerp(WHITE, 0.45));
    if (aura) un.uRim.value.setHex(aura);
    if (p.alpha < 1) u.mat.color.multiplyScalar(0.62);
    un.uFlash.value = now < u.flashUntil ? (1 - (now - u.flashFrom) / (u.flashUntil - u.flashFrom)) * (p.unit.side === 'party' ? 0.7 : 0.85) : 0;
    un.uGray.value = !p.unit.alive && p.unit.side === 'party' ? 0.75 : 0;
    un.uGhost.value = Math.max(u.ghost * 0.72, 1 - fade, p.faint ?? 0);
    const spawnD = Math.max(1 - easeOut(pr.spawn), 1 - clamp01((now - u.lateAt) / 480));
    un.uDissolve.value = Math.max(spawnD, pr.gone, 1 - p.shown);
    if (un.uDissolve.value > 0.001) un.uEdge.value.setHex(ELEMENT_FX[p.unit.element] ?? 0xffe0a0);
    if (pr.spawn < 1) un.uFlash.value = Math.max(un.uFlash.value, (1 - pr.spawn) * 0.6);
    // viền: mục tiêu đang nhắm (vàng), người đang chọn lệnh (trắng xanh)
    const o = un.uOutline.value;
    if (menuTarget === uid && p.unit.alive) o.set(1, 0.72, 0.2, 1);
    else if (vis.cameraFocus?.menu && vis.hoverUid === uid && p.unit.alive) o.set(0.9, 0.9, 0.9, 1);
    else o.w = 0;

    // ---- bóng: đĩa tiếp đất + bóng hắt theo hướng sáng
    const air = 1 / (1 + liftNow * 0.35);
    const solid = visible && un.uDissolve.value < 0.7 && u.ghost < 0.6 && fade > 0.4;
    u.blob.visible = solid;
    u.cast.visible = solid && Boolean(u.tex) && Boolean(this.arena) && p.unit.alive;
    // pos.y > 0 khi nhảy: bóng vẫn nằm dưới đất
    const groundX = u.sprite.position.x, groundZ = u.sprite.position.z;
    u.blob.position.set(groundX, 0.022, groundZ);
    u.blob.scale.set(size * 0.46 * air, size * 0.17 * air, 1);
    if (u.cast.visible) {
      const len = size * this.castLen;
      const r = this.flatRight;
      const c = this.castDir;
      const lift = u.sprite.position.y * this.castLen;
      const fx = c.x * (lift - len * p.footFrac), fz = c.z * (lift - len * p.footFrac);
      this.mtx.set(
        r.x * size, c.x * len, 0, groundX + fx,
        0, 0, 1, 0.026,
        r.z * size, c.z * len, 0, groundZ + fz,
        0, 0, 0, 1,
      );
      u.cast.matrix.copy(this.mtx);
      u.cast.matrixWorldNeedsUpdate = true;
      u.cast.material.opacity = 0.36 * air;
    }

    // ---- bóng phân thân của địch, bóng mờ lưu ảnh, bụi khi bắt đầu / dừng lao
    const copies = p.clones;
    if (copies?.length && !calm && visible) {
      const ghosts = this.ghostsOf(u);
      const n = Math.min(ghosts.length, QUALITY[this.quality].clones, copies.length);
      const face = this.faceOf(p, poses, m);
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        g.visible = i < n;
        if (i >= n) continue;
        const c = copies[i];
        g.position.copy(u.sprite.position);
        g.position.x += c.dx * face;
        g.position.z += c.dz;
        g.position.y += c.lift ?? 0;
        g.center.copy(u.sprite.center);
        g.scale.copy(u.sprite.scale);
        if (c.flip) g.scale.x = -g.scale.x;
        g.material.opacity = c.alpha * 0.85;
      }
      u.trailLen = 0;
    } else if ((p.moving || fade < 0.95) && !calm) {
      const ghosts = this.ghostsOf(u);
      const lastAt = u.trailAt[0] ?? 0;
      if (now - lastAt > 40) {
        const recycled = u.trail.pop()!;
        recycled.copy(u.sprite.position);
        u.trail.unshift(recycled);
        u.trailAt[0] = now;
        u.trailLen = Math.min(u.trail.length, u.trailLen + 1);
      }
      if (!u.wasMoving) this.fx.dust(u.pos, 5, 1.6);
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        const t = i + 1 < u.trailLen ? u.trail[i + 1] : undefined;
        g.visible = Boolean(t && u.tex && visible);
        if (!t) continue;
        g.position.copy(t);
        g.center.copy(u.sprite.center);
        g.scale.copy(u.sprite.scale);
        g.material.opacity = 0.34 - i * 0.08;
      }
    } else {
      if (u.wasMoving) this.fx.dust(u.pos, 5, 1.1);
      u.trailLen = 0;
      for (const g of u.ghosts) g.visible = false;
    }
    u.wasMoving = p.moving && !calm;
  }

  private faceOf(p: UnitPose, poses: readonly UnitPose[], m: BattleVisualState['motion']): number {
    if (m) for (const q of poses) if (m.targetUids.includes(q.unit.unitUid)) return Math.sign(q.home.x - p.home.x) || 1;
    return p.unit.side === 'enemy' ? -1 : 1;
  }

  /** Anh Hùng người chơi đang điều khiển: nghiêng theo hướng chạy, co giãn khi nhảy, tư thế Loạn Đả. */
  private poseControlled(p: UnitPose, u: UnitView, now: number, size: number, vis: BattleVisualState, calm: boolean): void {
    const run = p.control === 'assault' ? vis.assault : vis.realtime;
    if (!run) return;
    const c = run.core;
    let sx = 1, sy = 1, tilt = 0, push = 0, lift = 0, side = 0;
    const age = c.t - c.poseAt;
    const right = c.vx;
    if (!calm) {
      tilt = -Math.max(-0.2, Math.min(0.2, right * 0.085));
      if (c.pose === 'run') { lift = Math.abs(Math.sin(c.t / 82)) * 0.07; sy = 1 + Math.sin(c.t / 41) * 0.02; }
      if (c.dashing) { const k = Math.sin(clamp01(age / 220) * Math.PI); sx = 1 + 0.22 * k; sy = 1 - 0.1 * k; tilt *= 1.6; }
      if (c.y > 0) { const v = Math.cos(clamp01((c.t - c.jumpAt) / 520) * Math.PI); sy = 1 + 0.08 * v; sx = 1 - 0.05 * v; }
      if (c.pose === 'hurt' && age < 220) { tilt = 0.24 * (1 - age / 220); push = -0.16 * (1 - age / 220); }
      if (c.pose === 'parry' && age < 160) { const k = 1 - age / 160; sx = 1 + 0.12 * k; sy = 1 - 0.08 * k; push = -0.12 * k; }
    }
    if (run.mode === 'assault') {
      const mv = run.moveChoreo;
      const dir = c.x > 0.06 ? -1 : 1;
      if (run.core.move_ && mv?.pose && !calm) {
        const q = mv.pose(run.moveK, dir);
        sx = q.sx; sy = q.sy; lift += q.lift; tilt = q.tilt; push = q.push; side = q.side ?? 0;
        if (q.spin) sx *= Math.cos(q.spin * Math.PI * 2) || 0.05;
      } else if (run.core.move_ && !calm) {
        const k = Math.sin(run.moveK * Math.PI);
        push = 0.35 * k; tilt = -dir * 0.2 * k; sx = 1 + 0.1 * k;
      }
      push *= dir;
    }
    // lệch theo trục màn hình, không theo trục thế giới
    const r = this.flatRight;
    u.sprite.position.x += r.x * push;
    u.sprite.position.z += r.z * push + side;
    u.sprite.position.y += lift;
    u.sprite.scale.set(size * sx, size * sy, 1);
    u.mat.rotation = tilt;
  }

  private readonly beatBuf: number[] = [];
  private beatTimes(start: number, beats: readonly number[]): readonly number[] {
    this.beatBuf.length = beats.length;
    for (let i = 0; i < beats.length; i++) this.beatBuf[i] = start + beats[i];
    return this.beatBuf;
  }

  /** Đòn tầm xa: đạn năng lượng bay theo đường cong, chạm mục tiêu đúng nhịp. */
  private updateBolts(now: number, session: BattleSessionState, vis: BattleVisualState): void {
    let idx = 0;
    const m = vis.motion;
    const choreoProj: ChoreoProjectile | undefined = m?.skillId ? HERO_CHOREO[m.skillId]?.projectile : undefined;
    if (m && (choreoProj || !m.melee) && !this.calm && now < m.startMs + m.beats[m.beats.length - 1] + 60) {
      const attacker = session.combatants.find((c) => c.unitUid === m.actorUid);
      const from = this.units.get(m.actorUid);
      const enemyShot = attacker?.side === 'enemy';
      const color = choreoProj?.color ?? ELEMENT_FX[attacker?.element ?? ''] ?? 0xffffff;
      const size = choreoProj?.size ?? (attacker?.isBoss ? 1 : 0.55);
      const arc = choreoProj?.arc ?? (attacker?.isBoss ? 2.2 : 1.6);
      const flight = choreoProj?.flight ?? 400;
      if (attacker && from && (choreoProj || enemyShot)) {
        const all = choreoProj?.all || (enemyShot && m.targetUids.length > 1);
        for (const c of session.combatants) {
          if (all ? (c.side === attacker.side || !c.alive) : c.unitUid !== m.targetUids[0]) continue;
          const to = this.units.get(c.unitUid);
          if (!to) continue;
          for (const beat of m.beats) {
            const k = (now - (m.startMs + beat - flight)) / flight;
            if (k < 0 || k > 1) continue;
            let b = this.bolts[idx];
            if (!b) {
              b = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glintTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
              this.scene.add(b);
              this.bolts.push(b);
            }
            idx++;
            b.visible = true;
            b.material.color.set(color);
            b.material.rotation = now / 160;
            if (choreoProj?.sky) b.position.set(to.pos.x - 2.2 * (1 - k), 9 * (1 - k) + 0.9, to.pos.z - 1.2 * (1 - k));
            else b.position.lerpVectors(from.pos, to.pos, k).setY(1.3 + Math.sin(k * Math.PI) * arc - k * 0.4);
            b.scale.setScalar(size * 1.5 + Math.sin(now / 40) * size * 0.15);
            if (now - this.trailEmitAt > 24) {
              this.trailEmitAt = now;
              this.particles.emit({ shape: 'ember', color, life: 0.34, size: 0.34 * size + 0.14, size1: 0.05, glow: true },
                b.position.x, b.position.y, b.position.z, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0);
            }
          }
        }
      }
    }
    for (let i = idx; i < this.bolts.length; i++) this.bolts[i].visible = false;
  }

  /** Phản ứng Đỡ / Né của anh hùng. */
  private updateResponse(now: number, vis: BattleVisualState): void {
    const resp = vis.response;
    if (!resp || resp.at === this.lastResponseAt) return;
    this.lastResponseAt = resp.at;
    if (!resp.landed) return;
    const perfect = resp.perfect ?? isPerfectResponse(vis);
    if (resp.counter) this.riposteAt = now;
    for (const uid of resp.targetUids) {
      const t = this.units.get(uid);
      if (!t) continue;
      const at = this.tmp.copy(t.pos).setY(HEAD * 0.8);
      t.recoilUntil = 0;
      if (now < t.flashUntil) t.flashUntil = now;
      if (resp.row === 3) {
        this.fx.burst(at, perfect ? 0xfff3c0 : 0xffe9a8, perfect ? 1.9 : 1.1);
        this.fx.sparks(at, perfect ? 0xfff0b0 : 0xffd36a, perfect ? 22 : 11);
        this.fx.ring(this.tmp2.copy(t.pos).setY(0), 0xffe9a8, perfect ? 3.4 : 2, 320);
        if (perfect && !this.calm) {
          this.fx.glyph({ kind: 'halo', color: 0xfff0b0, size: 0.8, size1: 2.2, life: 0.4 }, at.x, at.y, at.z);
          this.fx.glyph({ kind: 'dome', color: 0xffe9a8, size: 3, life: 0.5, aspect: 0.6 }, t.pos.x, 0, t.pos.z);
          this.fx.flash(t.pos.x, t.pos.z, 0xffe0a0, 1.5, 7, now, 420);
        }
        if (resp.counter && !this.calm) {
          // phản đòn: lưỡi sáng quét về phía địch
          const foe = vis.realtime ? this.units.get(vis.realtime.foe.unitUid) : undefined;
          if (foe) {
            this.fx.beam('ray', 0xfff0c0, 0.7, 0.32, t.pos, 1.1, foe.pos, foe.height * 0.4);
            this.fx.burst(this.tmp2.copy(foe.pos).setY(foe.height * 0.4), 0xffe9a8, 2.2);
            this.hitReact(foe, t.pos, now, false, 0.8);
          }
          this.crack(t.pos, 2.6);
        }
        this.shake(now, resp.counter ? 0.26 : perfect ? 0.16 : 0.09, resp.counter ? 240 : 120);
      } else {
        this.fx.dust(t.pos, 6, 1.8, 0xbfe6f2);
        this.fx.ring(this.tmp2.copy(t.pos).setY(0), 0x9fe6ff, 1.5, 260);
        this.fx.spray({ shape: 'streak', color: 0xd8f6ff, life: 0.3, size: 0.5, stretch: 0.15, glow: true }, 6, t.pos.x, 1.1, t.pos.z, 4, 0.3, 0.8);
      }
    }
    if (perfect) this.perfectUntil = now + 420;
  }

  // ------------------------------------------------------------------ hiệu ứng pixelfx của vũ đạo
  private partyUids(session: BattleSessionState): readonly string[] {
    const out = this.uidBuf;
    out.length = 0;
    for (const c of session.combatants) if (c.side === 'party' && c.alive) out.push(c.unitUid);
    return out;
  }
  private readonly uidBuf: string[] = [];

  /** Phát một chùm lệnh hiệu ứng: gốc là chân người tung và chân mục tiêu. */
  private playCues(cues: readonly FxCue[] | undefined, now: number, session: BattleSessionState, actorUid: string, targetUids: readonly string[]): void {
    if (!cues?.length) return;
    const from = this.units.get(actorUid);
    if (!from) return;
    const ctx = this.cueCtx;
    ctx.now = now;
    ctx.from.copy(from.pos);
    ctx.heightFrom = from.height;
    const list = this.cueTargets;
    list.length = 0;
    ctx.center.set(0, 0, 0);
    for (const uid of targetUids) {
      const t = this.units.get(uid);
      if (!t) continue;
      list.push({ pos: t.pos, height: t.height });
      ctx.center.add(t.pos);
    }
    if (list.length) {
      ctx.to.copy(list[0].pos);
      ctx.heightTo = list[0].height;
      ctx.center.multiplyScalar(1 / list.length);
    } else {
      ctx.to.copy(from.pos);
      ctx.heightTo = from.height;
      ctx.center.copy(from.pos);
    }
    ctx.targets = list;
    for (const c of cues) this.pfx.play(c, ctx);
    ctx.targets = undefined;
    void session;
  }

  /** Vũ đạo Anh Hùng: lệnh hiệu ứng gọi đúng một lần mỗi chiêu, mốc tính từ lúc chiêu bắt đầu. */
  private heroFxReady = false;
  private heroCues(now: number, session: BattleSessionState, m: NonNullable<BattleVisualState['motion']>, choreo: SkillChoreo | undefined): void {
    if (this.heroCued) return;
    const own = (choreo as SkillChoreo | undefined)?.cues;
    if (!own) return;
    this.heroCued = true;
    const uids = m.targetUids.length ? m.targetUids : this.foeUids(session);
    const cues = own.call(choreo, m.beats);
    this.heroFxReady = cues.some((c) => pixelFxReady(c.fx));
    this.playCues(cues, m.startMs < now - 400 ? now : m.startMs, session, m.actorUid, uids);
  }
  private foeUids(session: BattleSessionState): readonly string[] {
    const out = this.uidBuf;
    out.length = 0;
    for (const c of session.combatants) if (c.side === 'enemy' && c.alive) out.push(c.unitUid);
    return out;
  }

  /** Vũ đạo địch: lấy đà một lần, rải hiệu ứng trong lúc ra đòn, kết ở cuối. */
  private foeEmitAt = 0;
  private foeCues(now: number, session: BattleSessionState, vis: BattleVisualState, foe: BattleSessionState['combatants'][number]): void {
    const m = vis.motion!;
    const act = enemyChoreoNow(session, vis, foe, now);
    if (!act) return;
    const c: EnemyChoreo = act.choreo;
    const last = m.startMs + m.beats[m.beats.length - 1];
    if (!this.heroCued) {
      this.heroCued = true;
      this.playCues(c.windup?.(), now, session, m.actorUid, m.targetUids);
    }
    if (c.emit && now - this.foeEmitAt >= 55 && now <= last + 500) {
      this.foeEmitAt = now;
      const due = c.emit(act.time);
      // đang né thật: cú nổ vẽ đúng chỗ vùng nguy hiểm (hazardHits), không nổ thêm lên người
      this.playCues(vis.realtime && due.length ? due.filter((q) => q.at !== 'target' && q.at !== 'targets' && q.at !== 'ground_target') : due, now, session, m.actorUid, m.targetUids);
    }
    if (!this.foeFinished && now >= last + 120) {
      this.foeFinished = true;
      this.playCues(c.finish?.(), now, session, m.actorUid, m.targetUids);
    }
  }

  /** Nạp trước ảnh hiệu ứng: cả đội lúc mở trận, đòn của địch ngay khi địch chọn đòn. */
  private preloadFx(session: BattleSessionState): void {
    if (this.fxFor !== session.battleId) {
      this.fxFor = session.battleId;
      const ids: string[] = [];
      for (const c of session.combatants) if (c.side === 'party') ids.push(...heroChoreo.heroFxIds(c.templateId));
      const boss = session.combatants.find((c) => c.isBoss && c.alive);
      if (boss) for (const c of [...cinemaCues(boss.templateId, 'intro', 1, 0), ...cinemaCues(boss.templateId, 'phase', 2, 0), ...bossMomentCues(boss.templateId, 'fury'), ...bossMomentCues(boss.templateId, 'death')]) ids.push(c.fx);
      if (ids.length) void loadPixelFx(ids).catch(() => undefined);
    }
    const move = session.enemyIntent?.move.moveId ?? '';
    if (move && move !== this.lastIntent) {
      this.lastIntent = move;
      const ids = foeFxIds([move], Boolean(session.combatants.find((c) => c.unitUid === session.enemyIntent?.actorUid)?.isBoss));
      const all = [...ids];
      for (const h of patternFor(session.enemyIntent!.move).hazards) { if (h.hitFx) all.push(h.hitFx); if (h.warnFx) all.push(h.warnFx); }
      if (all.length) void loadPixelFx([...new Set(all)]).catch(() => undefined);
    }
  }

  /** Vết nứt trên đất. */
  private crack(at: THREE.Vector3, size: number): void {
    if (this.calm) return;
    this.fx.glyph({ kind: 'crack', color: 0x0c0a10, size, life: 2.6, glow: false, rot: (at.x * 7.3 + at.z * 3.1) % 6.28 }, at.x, 0.035, at.z);
    this.fx.dust(this.tmp3.copy(at).setY(0), 5, 1.8);
  }

  // ------------------------------------------------------------------ né thời gian thực, Loạn Đả
  private readEvents(now: number, session: BattleSessionState, vis: BattleVisualState, run: RealtimeDefense | AssaultRunner | undefined): void {
    if (run !== this.eventsOf) {
      this.eventsOf = run;
      this.eventsRead = run ? Math.max(0, run.eventCount - 8) : 0;
      this.hazPair.length = 0;
      this.hazFired.length = 0;
      if (run?.mode === 'defense') {
        const boss = isBossUnit(run.foe), n = run.core.beats.length;
        for (const h of run.core.hazards) this.hazPair[h.id] = hazardFx(run.move.moveId, h.beat, n, boss);
      }
    }
    if (!run) return;
    if (run.mode === 'defense') this.hazardHits(run, now);
    const from = Math.max(this.eventsRead, run.eventCount - run.events.length);
    for (let i = from; i < run.eventCount; i++) this.onRunEvent(run.events[i % run.events.length], now, session, vis, run);
    this.eventsRead = run.eventCount;
  }

  /** hiệu ứng riêng của từng vùng nguy hiểm trong lượt né đang chạy, theo id; và vùng nào đã phát cú nổ */
  private readonly hazPair: (HazardPair | undefined)[] = [];
  private readonly hazFired: boolean[] = [];

  /** Phát cú nổ sớm `hitMs` để lúc chạm rơi đúng lúc nổ. Vùng chưa khoá chỗ thì chờ khoá rồi tua nhanh. */
  private hazardHits(run: RealtimeDefense, now: number): void {
    const t = run.core.t;
    for (const h of run.core.hazards) {
      const hit = this.hazPair[h.id]?.hit;
      if (!hit || this.hazFired[h.id]) continue;
      const settled = h.kind === SHAPE_ID.chase ? Math.max(h.lockAt, h.t - 280) : h.lockAt;
      if (t < Math.max(h.from - hit.hitMs, settled) && t < h.from) continue;
      this.hazFired[h.id] = true;
      if (t - h.from > 250) continue;
      const left = Math.max(1, h.from - t);
      this.playAt(hit, run, h.cx, h.cz, now, 1, undefined, left < hit.hitMs ? Math.min(3, hit.hitMs / left) : 1);
    }
  }

  private onRunEvent(e: RunnerEvent, now: number, session: BattleSessionState, vis: BattleVisualState, run: RealtimeDefense | AssaultRunner): void {
    const hero = this.units.get(run.hero.unitUid);
    const foe = this.units.get(run.foe.unitUid);
    if (!hero || !foe) return;
    const color = ELEMENT_FX[run.foe.element] ?? 0xffffff;
    if (run.mode === 'defense') {
      const h = e.hazard >= 0 ? run.core.hazards[e.hazard] : undefined;
      switch (e.type) {
        case 'warn':
          if (h) {
            const warn = this.hazPair[h.id]?.warn;
            const ms = Math.max(400, h.from - h.warnAt);
            if (warn) this.playAt(warn, run, h.cx, h.cz, now, 2, ms);
            else if (h.warnFx) this.playAt(this.sharedFx(h.warnFx), run, h.cx, h.cz, now, 2, ms);
          }
          break;
        case 'strike':
          if (h) this.strikeFx(h, run, now, color);
          break;
        case 'hit':
          for (const uid of run.targetUids) {
            const t = this.units.get(uid);
            if (!t) continue;
            t.beatHitAt = now;
            this.hitReact(t, foe.pos, now, true, uid === run.hero.unitUid ? 0.35 : 0.5);
            if (!this.calm) {
              this.fx.ring(this.tmp2.copy(t.pos).setY(0), color, 2.2);
              this.fx.burst(this.tmp.copy(t.pos).setY(HEAD * 0.8), 0xff8a7a);
            }
          }
          if (flashAllowed(vis.hurtPulseAt ?? -1e9, now)) vis.hurtPulseAt = now;
          this.shake(now, 0.2, 180);
          break;
        case 'close_call':
          this.perfectUntil = now + 420;
          if (!this.calm) {
            this.fx.ring(this.tmp2.copy(hero.pos).setY(0), 0x9fe6ff, 2, 300);
            this.fx.spray({ shape: 'streak', color: 0xd8f6ff, life: 0.34, size: 0.55, stretch: 0.16, glow: true }, 9, hero.pos.x, 1.1, hero.pos.z, 4.4, 0.4, 0.9);
          }
          break;
        case 'dash': case 'jump': case 'land':
          if (!this.calm) this.fx.dust(this.tmp3.copy(hero.pos).setY(0), e.type === 'dash' ? 6 : 4, e.type === 'land' ? 1.2 : 1.6, 0xcfd6dc);
          break;
        default: break;
      }
      return;
    }
    const set = run.moves;
    const move = e.hazard === 0 ? set?.light[run.core.moveIdx] : e.hazard === 1 ? set?.heavy : set?.finisher;
    const uids = this.oneUid(run.foe.unitUid);
    switch (e.type) {
      case 'swing':
        this.swingSide = -this.swingSide;
        this.playCues(move?.swing?.(), now, session, run.hero.unitUid, uids);
        break;
      case 'assault_hit':
      case 'weak_hit': {
        this.playCues(move?.hit?.(e.beat), now, session, run.hero.unitUid, uids);
        this.hitReact(foe, hero.pos, now, false, (move?.recoil ?? 0.2) * (e.perfect ? 1.3 : 1));
        foe.beatHitAt = now;
        const mid = this.tmp.copy(foe.pos).lerp(hero.pos, 0.3).setY(Math.min(2.4, foe.height * 0.4));
        const c = e.perfect ? 0xffd36a : ELEMENT_FX[run.hero.element] ?? 0xffffff;
        if (!this.calm) {
          if (!move?.hit) this.fx.slash(mid, c, this.swingSide * (0.7 + (e.beat % 3) * 0.2), e.hazard ? 1.6 : 1.1);
          this.fx.burst(mid, c, e.perfect ? 1.3 : 0.8);
          if (e.perfect) this.fx.sparks(mid, 0xfff0b0, 10);
          if (e.hazard) this.crack(foe.pos, e.hazard === 2 ? 3.6 : 2.4);
        }
        this.gust = Math.max(this.gust, e.hazard ? 1.2 : 0.5);
        this.shake(now, e.hazard === 2 ? 0.24 : e.hazard ? 0.17 : e.perfect ? 0.1 : 0.06, e.hazard ? 180 : 100);
        break;
      }
      case 'finisher':
        this.glowBoost = Math.max(this.glowBoost, 0.4);
        break;
      case 'dash':
        if (!this.calm) this.fx.dust(this.tmp3.copy(hero.pos).setY(0), 6, 1.6, 0xcfd6dc);
        break;
      default: break;
    }
  }
  private readonly uidOne: string[] = [''];
  private oneUid(uid: string): readonly string[] { this.uidOne[0] = uid; return this.uidOne; }

  private readonly sharedCue: HazardFx = { fx: '', scale: 1, hitMs: 0 };
  private sharedFx(fx: string): HazardFx {
    this.sharedCue.fx = fx;
    this.sharedCue.scale = sharedFxScale(fx);
    return this.sharedCue;
  }
  private playAt(q: HazardFx, run: RealtimeDefense, x: number, z: number, now: number, priority: 0 | 1 | 2, loopMs?: number, rate = 1): void {
    const foe = this.units.get(run.foe.unitUid);
    fieldToWorld(run.frame, x, z, this.spot);
    const ctx = this.cueCtx;
    ctx.now = now;
    ctx.to.set(this.spot.x, 0, this.spot.z);
    ctx.from.copy(foe ? foe.pos : ctx.to);
    ctx.center.copy(ctx.to);
    ctx.heightFrom = foe?.height ?? 2;
    ctx.heightTo = 2;
    ctx.targets = undefined;
    this.pfx.play({ fx: q.fx, at: 'ground_target', scale: q.scale, flat: q.flat, rate, priority, ...(loopMs && priority === 2 ? { loopMs } : {}) }, ctx);
  }

  /** Lúc hiểm hoạ nổ: bụi, vết nứt, vòng sóng đúng chỗ; hiệu ứng riêng của mẫu đòn nếu có. */
  private strikeFx(h: RealtimeDefense['core']['hazards'][number], run: RealtimeDefense, now: number, color: number): void {
    const point = h.kind === SHAPE_ID.circle || h.kind === SHAPE_ID.chase || h.kind === SHAPE_ID.ring;
    const c = h.special ? 0xd46bff : color;
    const own = this.hazPair[h.id]?.hit;
    if (!own && h.hitFx) this.playAt(this.sharedFx(h.hitFx), run, h.cx, h.cz, now, 1);
    if (this.calm) return;
    if (point) {
      for (let i = 0; i < (h.kind === SHAPE_ID.circle ? Math.min(5, h.n) : 1); i++) {
        subOffset(h, i, this.subOut);
        fieldToWorld(run.frame, h.cx + this.subOut.x, h.cz + this.subOut.z, this.spot);
        const at = this.tmp2.set(this.spot.x, 0, this.spot.z);
        this.fx.ring(at, c, Math.max(1.2, h.r * run.frame.s * 2.2), 320);
        this.fx.dust(at, 4, 1.6);
        if (i === 0) {
          this.crack(at, Math.max(1.4, h.r * run.frame.s * 1.8));
          if (!own && !h.hitFx) this.fx.burst(this.tmp.copy(at).setY(0.5), c, 1.1);
        }
      }
    } else if (h.special) {
      fieldToWorld(run.frame, 0, 0, this.spot);
      this.fx.ring(this.tmp2.set(this.spot.x, 0, this.spot.z), c, 6, 460);
    } else {
      fieldToWorld(run.frame, h.cx, Math.max(-1, h.cz), this.spot);
      this.fx.dust(this.tmp2.set(this.spot.x, 0, this.spot.z), 5, 2);
    }
    if (flashAllowed(this.groundFlashAt, now)) {
      this.groundFlashAt = now;
      fieldToWorld(run.frame, h.cx, Math.max(-1, h.cz), this.spot);
      this.fx.flash(this.spot.x, this.spot.z, c, 0.8, 5, now, 220);
    }
    this.gust = Math.max(this.gust, 0.8);
    this.shake(now, h.special ? 0.2 : 0.09, 130);
  }

  private readonly fieldCtx = { calm: false, color: 0xffffff, foeX: 0, foeY: 0, foeZ: 0, foeH: 3, flooded: false };
  private updateField(now: number, dt: number, vis: BattleVisualState, run: RealtimeDefense | AssaultRunner | undefined): void {
    const live = run && !run.finished ? run : undefined;
    const c = this.fieldCtx;
    c.calm = this.calm;
    c.flooded = Boolean(this.arena && this.arena.mood.water > 0.06);
    if (live) {
      const foe = this.units.get(live.foe.unitUid);
      c.color = ELEMENT_FX[live.foe.element] ?? 0xffffff;
      if (foe) { c.foeX = foe.sprite.position.x; c.foeY = foe.sprite.position.y; c.foeZ = foe.sprite.position.z; c.foeH = foe.height; }
      // đồng đội đứng chắn tầm nhìn thì trong mờ
      for (const [uid, u] of this.units) {
        if (uid === live.hero.unitUid || uid === live.foe.unitUid || !u.sprite.visible) continue;
        const f = live.frame;
        const dx = u.pos.x - f.ox, dz = u.pos.z - f.oz;
        const right = dx * f.rx + dz * f.rz, along = dx * f.ax + dz * f.az;
        if (Math.abs(right) < f.s * 1.35 && along < f.s * 1.1 && along > -9) u.u.uGhost.value = Math.max(u.u.uGhost.value, 0.58);
      }
    }
    this.field.update(now, dt, live, c);
    void vis;
  }

  /** Sân phản ứng: tối dần khi địch dùng tuyệt kỹ, gió giật theo đòn. */
  private updateMood(now: number, dt: number, session: BattleSessionState, vis: BattleVisualState, attacker: BattleSessionState['combatants'][number] | undefined): void {
    const m = vis.motion;
    let goal = 0;
    if (m && attacker && now < m.startMs + m.beats[m.beats.length - 1] + 200) {
      if (attacker.side === 'party') goal = m.ult ? 0.5 : 0;
      else {
        const run = vis.realtime;
        const special = run?.core.specialFrom !== undefined && run.core.t > run.core.beats[run.core.specialFrom] - 900;
        goal = special ? 0.45 : enemyChoreoNow(session, vis, attacker, now)?.choreo.dim ?? 0;
      }
    }
    if (vis.assault?.core.move_ === 'finisher') goal = 0.5;
    this.dimGoal = this.calm ? Math.min(goal, 0.25) : goal;
    this.dim += (this.dimGoal - this.dim) * (1 - Math.exp(-dt * 5));
    this.gust *= Math.exp(-dt * 2.4);
    if (this.arena) { this.arena.dim = this.dim; this.arena.gust = this.calm ? 0 : this.gust; }
  }

  /** Máy chậm thì hạ bậc hình, máy rảnh lâu thì nâng lại một bậc. */
  private watchSpeed(now: number): void {
    const want = battleOptions.quality;
    if (want !== 'auto') {
      const q = want === 'high' ? 0 : 2;
      if (q !== this.quality) this.setQuality(q, now);
      return;
    }
    const gap = now - this.lastNow;
    if (!this.lastNow || gap <= 0 || gap > 250) return;
    if (gap > 24) { this.slowFrames++; this.goodFrames = 0; } else if (gap < 18.5) { this.goodFrames++; if (this.goodFrames % 6 === 0 && this.slowFrames > 0) this.slowFrames--; }
    if (this.slowFrames > 40 && this.quality < QUALITY.length - 1 && now - this.qualityAt > 2500) this.setQuality(this.quality + 1, now);
    else if (this.goodFrames > 1800 && this.quality > 0 && now - this.qualityAt > 30_000) this.setQuality(this.quality - 1, now);
  }
  private setQuality(q: number, now: number): void {
    this.quality = q;
    this.qualityAt = now;
    this.slowFrames = 0;
    this.goodFrames = 0;
    this.sizeDirty = true;
    this.fx.density = QUALITY[q].particles;
  }

  // ------------------------------------------------------------------ camera
  private findPose(poses: readonly UnitPose[], id?: string): UnitPose | undefined {
    if (!id) return undefined;
    for (const p of poses) if (p.unit.unitUid === id) return p;
    return undefined;
  }

  private updateCamera(now: number, dt: number, vis: BattleVisualState, poses: readonly UnitPose[], session: BattleSessionState): void {
    if (this.openedAt < 0) this.openedAt = now;
    const calm = this.calm;
    const motion = vis.motion;
    const motionActor = motion && now <= motion.startMs + motion.beats[motion.beats.length - 1] + 250 ? this.findPose(poses, motion.actorUid) : undefined;
    const playback = vis.playback;
    const counterAt = playback?.riposteHeroUid ? playback.heroPoseOverrides[playback.riposteHeroUid]?.startedMs : undefined;
    const counter = counterAt !== undefined && now >= counterAt - 110 && now <= counterAt + 640;
    const cin = vis.cinema && now < vis.cinema.startedMs + vis.cinema.durationMs && !vis.cinema.skipped ? vis.cinema : undefined;
    let kind: ShotKind = 'wide';
    let subject: UnitPose | undefined;
    let target: UnitPose | undefined;
    let cinUnit: UnitPose | undefined;
    if (!calm) {
      if (cin && cin.kind !== 'defeat') {
        cinUnit = this.findPose(poses, cin.uid);
        if (cinUnit) kind = cin.kind;
      }
      if (cinUnit) { /* cảnh dựng giữ camera */ }
      else if (counter && playback) {
        kind = 'counter'; subject = this.findPose(poses, playback.riposteHeroUid); target = this.findPose(poses, playback.riposteTargetUid);
      } else if (motionActor && motion) {
        const receiver = this.findPose(poses, motion.targetUids[0]);
        if (motionActor.unit.side === 'party') {
          // tuyệt kỹ: mở đầu bằng góc thấp trước mặt rồi mới vòng ra sau
          const lead = motion.startMs + motion.beats[0] - now;
          kind = motion.ult && lead > 620 ? 'cast' : 'attack';
          subject = motionActor; target = receiver;
        } else { kind = 'defend'; subject = receiver; target = motionActor; }
      } else if (vis.cameraFocus?.menu && now - this.openedAt >= 245) {
        kind = vis.cameraFocus.mode ?? 'command';
        subject = this.findPose(poses, vis.cameraFocus.actorUid);
        target = this.findPose(poses, vis.cameraFocus.targetUid);
      }
    }
    if (!cinUnit && (!subject || !target)) kind = 'wide';
    // đang né hoặc Loạn Đả: máy quay sau lưng người chơi, thấy trọn sân; phản đòn có góc riêng
    const run = vis.realtime ?? vis.assault;
    if (run && !cinUnit) kind = run.mode === 'assault' ? 'assault' : !calm && now - this.riposteAt < 480 ? 'riposte' : 'field';

    let fov = 42;
    let roll = 0;
    let follow = 13;
    const { targetPos: pos, targetLook: look } = this;
    const narrow = this.camera.aspect < 1.35;
    if (cinUnit && cin) {
      fov = this.cinemaShot(now, cin, cinUnit, poses, pos, look);
      follow = 26;
      roll = cin.kind === 'break' ? 0.05 : 0;
    } else if (run && (kind === 'field' || kind === 'assault' || kind === 'riposte')) {
      [fov, follow, roll] = this.fieldShot(now, kind, run, session, vis, narrow, pos, look);
    } else if (kind !== 'wide' && subject && target) {
      const layout = CAMERA_CLOSE[kind as keyof typeof CAMERA_CLOSE];
      const moving = kind === 'attack' || kind === 'counter' || kind === 'defend' || kind === 'cast';
      // hướng lấy theo đội hình lúc đầu: lao sát qua mục tiêu không làm camera lật
      const axis = this.axis.set((target.home.x - subject.home.x) * WPC, 0, (target.home.y - subject.home.y) * WZ);
      if (axis.lengthSq() < .04) axis.set(.72, 0, -.7);
      axis.normalize();
      this.screenRight.set(-axis.z, 0, axis.x);
      const from = toWorld(subject.home.x + (moving ? subject.lunge.x : 0), subject.home.y + (moving ? subject.lunge.y + subject.lift : 0), this.focusActor);
      const to = toWorld(target.home.x + (kind === 'defend' ? target.lunge.x : 0), target.home.y + (kind === 'defend' ? target.lunge.y + target.lift : 0), this.focusTarget);
      let impact = 0;
      if (motion && (kind === 'attack' || kind === 'defend')) {
        for (let i = 0; i < motion.beats.length; i++) {
          const k = Math.max(0, 1 - Math.abs(now - motion.startMs - motion.beats[i]) / 150);
          if (k <= impact) continue;
          impact = k;
          if (kind === 'attack') roll = (i % 2 ? 1 : -1) * k * (i === motion.beats.length - 1 ? 0.035 : 0.016);
        }
      }
      const size = target.drawW * WPC;
      const aspectAllowance = narrow ? .9 : 0;
      pos.copy(from).addScaledVector(axis, -layout.back - aspectAllowance + impact * .3)
        .addScaledVector(this.screenRight, layout.side).setY(layout.up);
      look.copy(from).lerp(to, layout.mix).setY(kind === 'cast' ? HEAD * 0.95 : Math.max(HEAD, size * .46));
      fov = layout.fov + (narrow ? 6 : 0) - impact * (kind === 'attack' ? 2.6 : 1.2);
      if (kind === 'defend' && now < this.perfectUntil) {
        const k = Math.sin(clamp01((this.perfectUntil - now) / 420) * Math.PI);
        fov -= 6 * k; roll = -0.03 * k;
      }
      if (!moving && !calm) {
        // máy quay thở nhẹ khi chờ lệnh
        pos.addScaledVector(this.screenRight, Math.sin(now / 2600) * 0.1).setY(pos.y + Math.sin(now / 2100) * 0.05);
      }
    } else {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const pose of poses) {
        if (!pose.unit.alive) continue;
        const world = toWorld(pose.home.x, pose.home.y, this.tmp);
        minX = Math.min(minX, world.x); maxX = Math.max(maxX, world.x);
        minZ = Math.min(minZ, world.z); maxZ = Math.max(maxZ, world.z);
      }
      const x = Number.isFinite(minX) ? (minX + maxX) / 2 : 0;
      const z = Number.isFinite(minZ) ? (minZ + maxZ) / 2 : 0;
      const sway = calm ? 0 : Math.sin(now / 3600) * 0.35;
      pos.set(x - 1.7 + sway, 4.9, Number.isFinite(maxZ) ? maxZ + 10.2 : 15);
      look.set(x + 0.1, 1.75, z - 1);
      if (narrow) fov = 51;
      else fov = 41;
    }

    const key = cinUnit && cin ? `cin:${cin.kind}:${cin.startedMs}` : kind === 'wide' ? 'wide' : run && !subject ? `${kind}:${run.hero.unitUid}` : `${kind}:${subject?.unit.unitUid}:${target?.unit.unitUid}`;
    if (key !== this.shotKey) {
      const first = !this.shotKey;
      this.shotKey = key;
      this.canvas.dataset.cameraShot = kind;
      this.shotAt = now;
      this.shotDuration = first || calm ? 0 : cinUnit ? (cin?.kind === 'intro' ? 0 : 300) : kind === 'attack' || kind === 'defend' || kind === 'counter' ? 265 : kind === 'cast' ? 200 : kind === 'riposte' ? 130 : kind === 'field' || kind === 'assault' ? 330 : 420;
      this.fromPos.copy(this.camPos);
      this.fromLook.copy(this.camLook);
      this.fromFov = this.camFov;
    }
    if (this.shotDuration === 0) {
      this.camPos.copy(pos); this.camLook.copy(look); this.camFov = fov;
      if (!first0(this.shotAt, now)) this.shotDuration = -1;
    } else if (this.shotDuration > 0 && now - this.shotAt < this.shotDuration) {
      const progress = smooth(clamp01((now - this.shotAt) / this.shotDuration));
      this.camPos.lerpVectors(this.fromPos, pos, progress);
      this.camLook.lerpVectors(this.fromLook, look, progress);
      this.camFov = this.fromFov + (fov - this.fromFov) * progress;
    } else {
      const k = 1 - Math.exp(-dt * follow);
      this.camPos.lerp(pos, k); this.camLook.lerp(look, k); this.camFov += (fov - this.camFov) * k;
    }
    this.camRoll += (roll - this.camRoll) * (1 - Math.exp(-dt * 20));

    this.camera.position.copy(this.camPos);
    if (!calm && now < this.shakeUntil) {
      const a = this.shakeAmp * Math.min(1, (this.shakeUntil - now) / 150);
      // rung mượt (tổng hai sóng lệch pha) thay cho nhiễu ngẫu nhiên từng khung
      this.camera.position.x += (Math.sin(now * 0.083) * 0.6 + Math.sin(now * 0.217 + 1.3) * 0.4) * a * 0.5;
      this.camera.position.y += (Math.sin(now * 0.097 + 0.7) * 0.6 + Math.sin(now * 0.191) * 0.4) * a * 0.5;
    } else this.shakeAmp = 0;
    if (this.arena && this.camera.position.y < 0.5) this.camera.position.y = 0.5;
    if (this.projectionDirty || Math.abs(this.camera.fov - this.camFov) > .025) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
      this.projectionDirty = false;
    }
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camRoll) > 0.0005) this.camera.rotateZ(this.camRoll);
    this.camera.updateMatrixWorld();
    const e = this.camera.matrixWorld.elements;
    this.flatRight.set(e[0], 0, e[2]).normalize();
    void session;
  }

  /** Góc máy của sân né đòn và Loạn Đả. Trả về [fov, độ bám, nghiêng]. */
  private readonly shotOut: [number, number, number] = [46, 13, 0];
  private fieldShot(now: number, kind: 'field' | 'assault' | 'riposte', run: RealtimeDefense | AssaultRunner, session: BattleSessionState, vis: BattleVisualState, narrow: boolean, pos: THREE.Vector3, look: THREE.Vector3): [number, number, number] {
    const f = run.frame;
    const out = this.shotOut;
    const calm = this.calm;
    fieldToWorld(f, run.core.x, run.core.z, this.spot);
    const hx = this.spot.x - f.ox, hz = this.spot.z - f.oz;
    const foe = this.units.get(run.foe.unitUid);
    const foeH = foe?.height ?? 3;
    out[1] = 9;
    out[2] = 0;
    if (kind === 'riposte') {
      const k = clamp01((now - this.riposteAt) / 480);
      const back = 3.1 - k * 0.5;
      pos.set(this.spot.x - f.ax * back + f.rx * 1.9, 1.45, this.spot.z - f.az * back + f.rz * 1.9);
      look.set(f.ox + f.ax * f.foe * 0.62, Math.max(1.2, foeH * 0.36), f.oz + f.az * f.foe * 0.62);
      out[0] = 40 - 4 * Math.sin(k * Math.PI);
      out[1] = 20;
      out[2] = -0.05 * Math.sin(k * Math.PI);
      return out;
    }
    if (kind === 'assault') {
      const a = run as AssaultRunner;
      const intro = a.sim < 0 ? clamp01(-a.sim / 950) : 0;
      const back = f.s + 5.4 + intro * 1.6 + (narrow ? 1.6 : 0);
      const kick = calm ? 0 : Math.max(0, 1 - (now - a.lastPointsAt) / 130);
      pos.set(f.ox - f.ax * back + hx * 0.34, 3.5 - kick * 0.1, f.oz - f.az * back + hz * 0.34);
      look.set(f.ox + hx * 0.12, Math.min(2.1, foeH * 0.36), f.oz + hz * 0.12);
      out[0] = 43 + (narrow ? 8 : 0) - kick * 1.4;
      if (a.core.move_ === 'finisher' && !calm) { out[0] -= 6 * Math.sin(a.moveK * Math.PI); out[2] = 0.05 * Math.sin(a.moveK * Math.PI * 2); }
      return out;
    }
    const hint = !calm && vis.motion ? enemyChoreoNow(session, vis, run.foe, now)?.choreo.camera : undefined;
    let back = 8.2 + (narrow ? 1.8 : 0), up = 5, side = 0;
    let fov = 45 + (narrow ? 9 : 0);
    if (hint === 'wide') { back += 0.9; fov += 2; }
    else if (hint === 'low') { up = 4.1; back -= 0.3; }
    else if (hint === 'close') fov -= 2.5;
    else if (hint === 'orbit') side = Math.sin(now / 1300) * 1.1;
    if (!calm && now < this.perfectUntil) fov -= 4 * Math.sin(clamp01((this.perfectUntil - now) / 420) * Math.PI);
    pos.set(f.ox + hx * 0.3 - f.ax * back + f.rx * side, up, f.oz + hz * 0.3 - f.az * back + f.rz * side);
    const ahead = Math.min(3.8, f.foe * 0.42);
    look.set(f.ox + hx * 0.16 + f.ax * ahead, 1.05, f.oz + hz * 0.16 + f.az * ahead);
    out[0] = fov;
    return out;
  }

  /** Góc máy của cảnh dựng. Trả về fov. */
  private cinemaShot(now: number, cin: BattleCinema, unit: UnitPose, poses: readonly UnitPose[], pos: THREE.Vector3, look: THREE.Vector3): number {
    const t = clamp01((now - cin.startedMs) / cin.durationMs);
    const at = toWorld(unit.home.x, unit.home.y, this.focusTarget);
    const h = unit.drawW * WPC;
    let minX = 0, maxX = 0, maxZ = 3;
    for (const p of poses) { const w = toWorld(p.home.x, p.home.y, this.tmp); minX = Math.min(minX, w.x); maxX = Math.max(maxX, w.x); maxZ = Math.max(maxZ, w.z); }
    if (cin.kind === 'phase' || (cin.kind === 'intro' && cin.durationMs > 1200)) {
      const s = bossCinemaCamera(unit.unit.templateId, cin.kind, cin.phase ?? 1, t);
      if (s) {
        pos.set(at.x + Math.sin(s.yaw) * s.dist, s.height, at.z + Math.cos(s.yaw) * s.dist);
        look.set(at.x, h * s.lookY, at.z);
        return s.fov;
      }
    }
    if (cin.kind === 'intro') {
      // 0..0.42: bò sát đất, ngước lên Trùm · 0.42..0.72: vòng ngang mặt · 0.72..1: lùi về toàn cảnh
      if (t < 0.42) {
        const k = smooth(t / 0.42);
        pos.set(at.x - 5.4 + k * 1.4, 0.7 + k * 0.6, at.z + 9.2 - k * 1.6);
        look.set(at.x + 0.1, h * (0.26 + k * 0.2), at.z);
        return 44 - k * 4;
      }
      if (t < 0.74) {
        const k = smooth((t - 0.42) / 0.32);
        pos.set(at.x - 4 + k * 5.4, 1.3 + k * 0.7, at.z + 7.6 + k * 0.4);
        look.set(at.x + 0.2, h * 0.46, at.z);
        return 40 - k * 2;
      }
      const k = smooth((t - 0.74) / 0.26);
      const x = (minX + maxX) / 2;
      pos.set(at.x + 1.4 + (x - 1.7 - at.x - 1.4) * k, 2 + 2.9 * k, at.z + 8 + (maxZ + 10.2 - at.z - 8) * k);
      look.set(at.x + 0.2 + (x - at.x - 0.2) * k, h * 0.46 + (1.75 - h * 0.46) * k, at.z * (1 - k) - k);
      return 38 + k * 3;
    }
    if (cin.kind === 'phase') {
      const k = easeOut(clamp01(t / 0.5));
      const a = -0.75 + t * 0.95;
      const r = 10.4 - k * 2.6;
      pos.set(at.x + Math.sin(a) * r, 0.8 + k * 0.9 + t * 0.5, at.z + Math.cos(a) * r);
      look.set(at.x, h * (0.4 + 0.12 * k), at.z);
      return 46 - k * 8;
    }
    if (cin.kind === 'break') {
      const k = easeOut(clamp01(t / 0.35));
      pos.set(at.x - 4.2 + k * 0.9, 1.4, at.z + 6.6 - k * 1.2);
      look.set(at.x + 0.2, h * 0.42, at.z);
      return 44 - k * 10;
    }
    // đòn kết
    const k = easeOut(t);
    const a = 0.5 - t * 0.8;
    const r = 9 - k * 1.4;
    pos.set(at.x + Math.sin(a) * r, 1.2 + k * 1.2, at.z + Math.cos(a) * r);
    look.set(at.x, h * 0.36, at.z);
    return 42 - k * 5;
  }

  // ------------------------------------------------------------------ chiếu lớp phủ
  private readonly projected = { x: 0, y: 0, s: 1 };
  project(uid: string): { x: number; y: number; s: number } | null {
    const u = this.units.get(uid);
    if (!u || !this.width) return null;
    const foot = this.tmp.copy(u.pos).project(this.camera);
    if (foot.z < -1 || foot.z > 1) return null;
    const sx = (foot.x + 1) / 2 * this.width;
    const sy = (1 - foot.y) / 2 * this.height;
    const top = this.tmp2.copy(u.pos).setY(u.pos.y + 1).project(this.camera);
    const ppw = Math.hypot((top.x - foot.x) / 2 * this.width, (top.y - foot.y) / 2 * this.height);
    const k = Math.max(this.width / BATTLE_CANVAS_W, this.height / BATTLE_CANVAS_H);
    const out = this.projected;
    out.x = (sx - (this.width - BATTLE_CANVAS_W * k) / 2) / k;
    out.y = (sy - (this.height - BATTLE_CANVAS_H * k) / 2) / k;
    // giữ chữ / icon lớp phủ dễ đọc: không phóng quá to khi đơn vị ở sát camera
    out.s = Math.max(0.55, Math.min(1.45, (ppw * WPC) / k));
    return out;
  }

  /** Tỉ lệ thật (không kẹp) để đặt chữ đúng trên đầu đơn vị. */
  headOffset(uid: string): number {
    const u = this.units.get(uid);
    if (!u || !this.width) return 60;
    const a = this.tmp.copy(u.pos).project(this.camera).y;
    const b = this.tmp2.copy(u.pos).setY(u.pos.y + u.height).project(this.camera).y;
    const k = Math.max(this.width / BATTLE_CANVAS_W, this.height / BATTLE_CANVAS_H);
    return Math.max(16, (b - a) / 2 * this.height / k);
  }

  dispose(): void {
    this.disposed = true;
    this.clearFallback();
    if (this.arena) { this.scene.remove(this.arena.group); this.arena.dispose(); this.arena = null; }
    for (const unit of this.units.values()) this.releaseUnit(unit);
    this.units.clear();
    for (const t of this.baseTex.values()) t.dispose();
    this.baseTex.clear();
    for (const t of this.standIn) t?.dispose();
    this.particles.dispose();
    this.glyphs.dispose();
    this.telegraph.dispose();
    this.field.dispose();
    this.pfx.dispose();
    this.discTex.dispose();
    this.glintTex.dispose();
    this.castGeo.dispose();
    this.glint.material.dispose();
    for (const b of this.bolts) { this.scene.remove(b); b.material.dispose(); }
    this.renderer.dispose();
    // trả ngữ cảnh WebGL ngay, không đợi dọn rác
    this.renderer.forceContextLoss();
  }

  private releaseUnit(unit: UnitView): void {
    this.scene.remove(unit.sprite, unit.blob, unit.cast, ...unit.ghosts);
    for (const t of unit.texs.values()) t.dispose();
    unit.texs.clear();
    unit.mat.dispose();
    unit.blob.material.dispose();
    unit.blob.geometry.dispose();
    unit.cast.material.dispose();
    for (const ghost of unit.ghosts) ghost.material.dispose();
  }
}

/** nhát kết đủ nặng để nứt đất */
function heavyHit(m: NonNullable<BattleVisualState['motion']>): boolean { return Boolean(m.ult); }

/** khung hình đầu của một cú cắt cảnh */
function first0(at: number, now: number): boolean { return at === now; }

function glintTexture(): THREE.CanvasTexture {
  const n = 32;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = Math.abs(x - 15.5) / 16, b = Math.abs(y - 15.5) / 16;
      const star = a * b < 0.022 && a + b < 1 ? 1 : a + b < 0.34 ? 1 : a + b < 0.5 ? 0.5 : 0;
      if (star) { g.globalAlpha = star; g.fillRect(x, y, 1, 1); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
