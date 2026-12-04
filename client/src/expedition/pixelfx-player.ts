/**
 * Trình phát hiệu ứng pixelfx trong trận 3D (three.js). Phần dùng chung và vẽ 2D ở `pixelfx-core.ts`.
 *
 *   await loadPixelFx(['fire/meteor', 'impacts/hit-spark@frost']);
 *   const layer = new PixelFxLayer();  scene.add(layer.group);
 *   const h = layer.play({ fx: 'fire/meteor', at: 'ground_target' }, { now, from, to, center, heightFrom, heightTo });
 *   layer.update(now, camera);         // mỗi khung, sau khi đặt máy quay
 *
 * Mỗi hiệu ứng là một tấm quay mặt về máy quay. Phần nằm dưới điểm neo được ép độ sâu xuống mặt đất, nên vòng sàn
 * không bị đất che và nhân vật đứng trước vẫn che được hiệu ứng ở sau. Màu và ánh sáng cộng thêm vẽ trong một lượt.
 */

import * as THREE from 'three';
import type { FxCue, FxHandle } from './battle-contracts';
import { PIXELFX_RAMPS, loadPixelFx, pixelFxCalm, pixelFxFrame, pixelFxImage, pixelFxInfo, pixelFxReady, pixelFxTint, resolvePixelFx, touchPixelFx, type PixelFxEntry } from './pixelfx-core';

export * from './pixelfx-core';

/** Một đơn vị pixelfx dài bao nhiêu trong thế giới trận: người mẫu 38 đơn vị = cao 2,4. */
export const PIXELFX_WORLD_UNIT = 0.063;
export const PIXELFX_MAX = 48;

export interface PixelFxContext {
  now: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  center: THREE.Vector3;
  heightFrom: number;
  heightTo: number;
  /** mọi mục tiêu của đòn, cho neo 'targets' (thiếu thì dùng `to`) */
  targets?: readonly { pos: THREE.Vector3; height: number }[];
}

export interface PixelFxStats { active: number; waiting: number; peak: number; played: number; dropped: number; missing: number; textures: number; textureBytes: number }

const VERT = /* glsl */ `
uniform vec3 uAnchor, uRight, uUp, uCam, uFlatX, uFlatZ;
uniform vec4 uBox;
uniform vec2 uOrigin, uTurn;
uniform float uPx, uFlip, uBias, uMode, uGround;
varying vec2 vCell;
void main() {
  vCell = mix(uBox.xy, uBox.zw, position.xy);
  if (uMode > 1.5) {
    // phủ màn hình: khung lô-gic lấp kín, cắt phần thừa
    vec2 cell = uOrigin * 2.0;
    vec2 uv = vCell / cell * 2.0 - 1.0;
    float cover = uPx;
    gl_Position = vec4(uv.x * uFlip * max(1.0, cover), -uv.y * max(1.0, 1.0 / cover), 0.0, 1.0);
    return;
  }
  vec2 l = vec2(vCell.x - uOrigin.x, uOrigin.y - vCell.y) * uPx;
  l = vec2(l.x * uTurn.x - l.y * uTurn.y, l.x * uTurn.y + l.y * uTurn.x);
  l.x *= uFlip;
  if (uMode > 0.5) {
    vec3 w = uAnchor + uFlatX * l.x - uFlatZ * l.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    return;
  }
  vec3 P = uAnchor + uRight * l.x + uUp * l.y;
  vec4 clip = projectionMatrix * viewMatrix * vec4(P, 1.0);
  vec3 toCam = normalize(uCam - P);
  vec3 Q = P + toCam * uBias;
  if (P.y < uGround + 0.02 && uCam.y > uGround + 0.1) {
    // dưới mặt đất: lấy độ sâu ở đúng chỗ tia nhìn chạm đất
    float k = (uCam.y - uGround - 0.02) / max(0.05, uCam.y - P.y);
    Q = uCam + (P - uCam) * clamp(k, 0.0, 1.0);
    Q += toCam * max(0.02, uBias * 0.35);
  }
  vec4 qc = projectionMatrix * viewMatrix * vec4(Q, 1.0);
  clip.z = clamp(qc.z / qc.w, -0.999, 0.9999) * clip.w;
  gl_Position = clip;
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D map;
uniform vec4 uRectC, uRectL;
uniform vec2 uOffC, uOffL;
uniform float uAlpha, uLight, uDens, uTint;
uniform vec3 uRamp[8];
varying vec2 vCell;
float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
// màu rực sang thang nguyên tố theo độ sáng; xám giữ nguyên (cùng công thức với bake.mjs)
vec3 tintColor(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float k = smoothstep(14.0 / 255.0, 60.0 / 255.0, mx - mn);
  float l = lum(c) * 0.6 + mx * 0.4 * (0.55 + 0.45 * mn);
  vec3 m = uRamp[7];
  for (int i = 6; i >= 0; i--) {
    float a = lum(uRamp[i]), b = lum(uRamp[i + 1]);
    if (l <= b || i == 6) m = mix(uRamp[i], uRamp[i + 1], clamp((l - a) / max(1e-4, b - a), 0.0, 1.0));
  }
  return mix(c, m, k);
}
vec3 tintLight(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  if (mx <= 0.0) return c;
  vec3 hot = uRamp[4] / max(uRamp[4].r, max(uRamp[4].g, uRamp[4].b));
  return mix(c, hot * mx, smoothstep(0.08, 0.4, (mx - mn) / mx));
}
vec3 lightAt(ivec2 p) {
  if (p.x < 0 || p.y < 0 || p.x >= int(uRectL.z) || p.y >= int(uRectL.w)) return vec3(0.0);
  vec4 t = texelFetch(map, ivec2(uRectL.xy) + p, 0);
  return t.rgb * t.a;
}
void main() {
  vec4 col = vec4(0.0);
  vec2 c = floor(vCell - uOffC);
  if (uRectC.z > 0.0 && c.x >= 0.0 && c.y >= 0.0 && c.x < uRectC.z && c.y < uRectC.w) col = texelFetch(map, ivec2(uRectC.xy + c), 0);
  vec3 li = vec3(0.0);
  if (uRectL.z > 0.0 && uLight > 0.0) {
    vec2 q = vCell / uDens - uOffL - 0.5;
    vec2 f = fract(q);
    ivec2 b = ivec2(floor(q));
    li = mix(mix(lightAt(b), lightAt(b + ivec2(1, 0)), f.x), mix(lightAt(b + ivec2(0, 1)), lightAt(b + ivec2(1, 1)), f.x), f.y);
  }
  if (uTint > 0.5) { col.rgb = tintColor(col.rgb); li = tintLight(li); }
  float a = col.a * uAlpha;
  vec3 rgb = col.rgb * a + li * uLight * uAlpha;
  if (a <= 0.002 && max(rgb.r, max(rgb.g, rgb.b)) <= 0.004) discard;
  gl_FragColor = vec4(rgb, a);
}`;

const RAMP_VECTORS: Record<string, THREE.Vector3[]> = Object.fromEntries(Object.entries(PIXELFX_RAMPS).map(([name, list]) => [name, list.map((h) => {
  const n = parseInt(h.slice(1), 16);
  return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
})]));

function grid(): THREE.BufferGeometry {
  const cols = 1, rows = 8, pos: number[] = [], idx: number[] = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) pos.push(x / cols, y / rows, 0);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const a = y * (cols + 1) + x, b = a + 1, c = a + cols + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}

type Uniforms = {
  map: { value: THREE.Texture | null };
  uAnchor: { value: THREE.Vector3 }; uRight: { value: THREE.Vector3 }; uUp: { value: THREE.Vector3 }; uCam: { value: THREE.Vector3 };
  uFlatX: { value: THREE.Vector3 }; uFlatZ: { value: THREE.Vector3 };
  uBox: { value: THREE.Vector4 }; uOrigin: { value: THREE.Vector2 }; uTurn: { value: THREE.Vector2 };
  uPx: { value: number }; uFlip: { value: number }; uBias: { value: number }; uMode: { value: number }; uGround: { value: number };
  uRectC: { value: THREE.Vector4 }; uRectL: { value: THREE.Vector4 }; uOffC: { value: THREE.Vector2 }; uOffL: { value: THREE.Vector2 };
  uAlpha: { value: number }; uLight: { value: number }; uDens: { value: number }; uTint: { value: number }; uRamp: { value: THREE.Vector3[] };
};

interface Plate { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; u: Uniforms }
interface Live {
  id: string;
  entry: PixelFxEntry;
  tex: THREE.Texture;
  front: Plate;
  back: Plate | null;
  cue: FxCue;
  start: number;
  /** mốc hết, tính theo giờ thật */
  end: number;
  fade: number;
  a: THREE.Vector3;
  b: THREE.Vector3 | null;
  travel: number;
  /** hướng đòn trên mặt đất, để tự lật theo máy quay */
  dir: THREE.Vector3 | null;
  priority: number;
  seq: number;
}
interface Waiting { cue: FxCue; ctx: PixelFxContext; until: number; handle: { stopped: boolean; live: Live | null } }

/** Ảnh nạp trễ hơn mốc này thì bỏ, khỏi nổ lạc nhịp. */
const LATE_MS = 260;

export class PixelFxLayer {
  readonly group = new THREE.Group();
  /** cao độ mặt đất của sân */
  ground = 0;
  /** độ mạnh ánh sáng chung 0..1 */
  lightScale = 1;
  /** null = theo prefers-reduced-motion của máy */
  calm: boolean | null = null;

  private readonly geo = grid();
  private readonly live: Live[] = [];
  private readonly waiting: Waiting[] = [];
  private readonly spare: Plate[] = [];
  private readonly textures = new Map<string, { tex: THREE.Texture; bytes: number; usedAt: number }>();
  private seq = 0;
  private played = 0;
  private dropped = 0;
  private missing = 0;
  private peak = 0;
  private lastScreenAt = -1e9;
  private readonly right = new THREE.Vector3(1, 0, 0);
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly fwd = new THREE.Vector3();
  private readonly cam = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly max = PIXELFX_MAX) {
    this.group.name = 'pixelfx';
  }

  /** Đưa ảnh lên card đồ hoạ trước, khỏi khựng ở lần phát đầu. */
  async warm(ids: readonly string[], renderer: THREE.WebGLRenderer): Promise<void> {
    await loadPixelFx(ids);
    for (const id of ids) {
      const t = this.textureOf(id);
      if (t) renderer.initTexture(t);
    }
  }

  play(cue: FxCue, ctx: PixelFxContext): FxHandle {
    const handle = { stopped: false, live: null as Live | null };
    const calm = this.calm ?? pixelFxCalm();
    const priority = cue.priority ?? 1;
    const out: FxHandle = { stop: () => { handle.stopped = true; if (handle.live) this.fadeOut(handle.live); } };
    if (calm && (priority === 0 || (cue.at === 'screen' && priority < 2))) { this.dropped++; return out; }
    if (cue.at === 'targets') {
      const list = ctx.targets?.length ? ctx.targets : [{ pos: ctx.to, height: ctx.heightTo }];
      const kids = list.map((t) => this.play({ ...cue, at: 'target' }, { ...ctx, to: t.pos, heightTo: t.height, targets: undefined }));
      return { stop: () => kids.forEach((k) => k.stop()) };
    }
    // giữ bản sao: nơi gọi hay dùng lại véc-tơ tạm
    const kept: PixelFxContext = { ...ctx, from: ctx.from.clone(), to: ctx.to.clone(), center: ctx.center.clone(), targets: undefined };
    if (!pixelFxReady(cue.fx)) {
      touchPixelFx(cue.fx);
      if (this.waiting.length >= this.max) { this.dropped++; return out; }
      this.waiting.push({ cue, ctx: kept, until: ctx.now + (cue.delayMs ?? 0) + (cue.loopMs ? Math.max(LATE_MS, cue.loopMs * 0.5) : LATE_MS), handle });
      return out;
    }
    handle.live = this.start(cue, kept, ctx.now);
    return out;
  }

  private start(cue: FxCue, ctx: PixelFxContext, startNow: number): Live | null {
    const id = resolvePixelFx(cue.fx);
    const entry = id ? pixelFxInfo(id) : undefined;
    const tex = id ? this.textureOf(id) : null;
    if (!id || !entry || !tex) { this.missing++; return null; }
    const priority = cue.priority ?? 1;
    const screen = cue.at === 'screen';
    const startAt = startNow + (cue.delayMs ?? 0);
    // chớp toàn màn hình: không quá 3 lần mỗi giây
    if (screen) {
      if (startAt - this.lastScreenAt < 350) { this.dropped++; return null; }
      this.lastScreenAt = startAt;
    }
    if (this.live.length >= this.max && !this.makeRoom(priority)) { this.dropped++; return null; }
    const rate = cue.rate && cue.rate > 0 ? cue.rate : 1;
    const body = entry.anchor === 'body';
    const a = new THREE.Vector3(), dir = new THREE.Vector3().subVectors(ctx.to, ctx.from).setY(0);
    let b: THREE.Vector3 | null = null;
    switch (cue.at) {
      case 'actor': a.copy(ctx.from).setY(ctx.from.y + (cue.height ?? (body ? ctx.heightFrom * 0.5 : 0))); break;
      case 'ground_target': a.copy(ctx.to).setY(this.ground + (cue.height ?? 0)); break;
      case 'ground_center': a.copy(ctx.center).setY(this.ground + (cue.height ?? 0)); break;
      case 'sky_target': a.copy(ctx.to).setY(ctx.to.y + ctx.heightTo + (cue.height ?? 3.2)); break;
      case 'path':
        a.copy(ctx.from).setY(ctx.from.y + (cue.height ?? ctx.heightFrom * 0.55));
        b = ctx.to.clone().setY(ctx.to.y + (cue.height ?? ctx.heightTo * 0.5));
        break;
      default: a.copy(ctx.to).setY(ctx.to.y + (cue.height ?? (body ? ctx.heightTo * 0.5 : 0)));
    }
    a.x += cue.dx ?? 0; a.z += cue.dz ?? 0;
    const travel = b ? cue.loopMs ?? (entry.loop ? 380 : entry.ms) / rate : 0;
    const length = b ? travel : cue.loopMs ?? entry.ms / rate;
    const tint = pixelFxTint(cue.fx);
    const it: Live = {
      id, entry, tex, cue, priority, a, b, travel, start: startAt, end: startAt + length, fade: b ? 90 : entry.loop || cue.loopMs ? 220 : 0,
      dir: dir.lengthSq() > 1e-4 && (cue.at === 'actor' || cue.at === 'target' || cue.at === 'path' || cue.at === 'ground_target') ? dir : null,
      front: this.plate(tex, (screen ? 90 : 5.5) + (this.seq % 1000) * 1e-4), back: entry.hasBack && !screen ? this.plate(tex, 2.5 + (this.seq % 1000) * 1e-4) : null, seq: this.seq++,
    };
    for (const p of [it.front, it.back]) {
      if (!p) continue;
      p.u.uTint.value = tint ? 1 : 0;
      if (tint) p.u.uRamp.value = RAMP_VECTORS[tint];
    }
    this.live.push(it);
    this.played++;
    this.peak = Math.max(this.peak, this.live.length);
    return it;
  }

  private fadeOut(it: Live): void {
    if (!this.live.includes(it)) return;
    it.fade = Math.min(it.fade || 160, 160);
    it.end = Math.min(it.end, Math.max(this.lastNow, it.start));
  }
  private lastNow = 0;

  /** Bỏ bớt hiệu ứng ưu tiên thấp, già nhất. Không bao giờ bỏ mức 2 và không bỏ thứ quan trọng hơn cái mới. */
  private makeRoom(priority: number): boolean {
    let pick = -1;
    for (let i = 0; i < this.live.length; i++) {
      const x = this.live[i];
      if (x.priority >= 2 || x.priority > priority) continue;
      if (pick < 0 || x.priority < this.live[pick].priority || (x.priority === this.live[pick].priority && x.seq < this.live[pick].seq)) pick = i;
    }
    if (pick < 0) return priority >= 2;
    this.remove(pick);
    this.dropped++;
    return true;
  }

  private plate(tex: THREE.Texture, order: number): Plate {
    const p = this.spare.pop() ?? this.makePlate();
    p.u.map.value = tex;
    p.mesh.renderOrder = order;
    p.mesh.visible = false;
    this.group.add(p.mesh);
    return p;
  }

  private makePlate(): Plate {
    const v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() }), v2 = () => ({ value: new THREE.Vector2() });
    const u: Uniforms = {
      map: { value: null }, uAnchor: v3(), uRight: { value: this.right }, uUp: { value: this.up }, uCam: { value: this.cam },
      uFlatX: { value: new THREE.Vector3(1, 0, 0) }, uFlatZ: { value: new THREE.Vector3(0, 0, 1) }, uBox: v4(), uOrigin: v2(), uTurn: v2(),
      uPx: { value: 1 }, uFlip: { value: 1 }, uBias: { value: 0 }, uMode: { value: 0 }, uGround: { value: 0 },
      uRectC: v4(), uRectL: v4(), uOffC: v2(), uOffL: v2(), uAlpha: { value: 1 }, uLight: { value: 1 }, uDens: { value: 1 }, uTint: { value: 0 }, uRamp: { value: RAMP_VECTORS.frost },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(this.geo, mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    return { mesh, u };
  }

  private textureOf(id: string): THREE.Texture | null {
    const real = resolvePixelFx(id);
    if (!real) return null;
    const known = this.textures.get(real);
    if (known) { known.usedAt = this.lastNow; return known.tex; }
    const img = pixelFxImage(real), e = pixelFxInfo(real);
    if (!img || !e) return null;
    const tex = new THREE.Texture(img);
    tex.flipY = false;
    tex.colorSpace = THREE.NoColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.premultiplyAlpha = false;
    tex.needsUpdate = true;
    this.textures.set(real, { tex, bytes: e.size[0] * e.size[1] * 4, usedAt: this.lastNow });
    this.trimTextures();
    return tex;
  }

  private trimTextures(): void {
    const BUDGET = 240 * 1024 * 1024;
    let total = 0;
    for (const t of this.textures.values()) total += t.bytes;
    if (total <= BUDGET) return;
    const busy = new Set(this.live.map((l) => l.id));
    for (const [id, t] of [...this.textures].sort((a, b) => a[1].usedAt - b[1].usedAt)) {
      if (total <= BUDGET) return;
      if (busy.has(id) || this.lastNow - t.usedAt < 8000) continue;
      t.tex.dispose();
      this.textures.delete(id);
      total -= t.bytes;
    }
  }

  update(now: number, camera: THREE.Camera): void {
    this.lastNow = now;
    for (let i = this.waiting.length - 1; i >= 0; i--) {
      const w = this.waiting[i];
      if (w.handle.stopped || now > w.until) {
        if (!w.handle.stopped) this.missing++;
        this.waiting.splice(i, 1);
      } else if (pixelFxReady(w.cue.fx)) {
        this.waiting.splice(i, 1);
        w.handle.live = this.start(w.cue, w.ctx, w.ctx.now);
      }
    }
    if (!this.live.length) return;
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(this.right, this.up, this.fwd);
    this.right.normalize(); this.up.normalize();
    this.cam.setFromMatrixPosition(camera.matrixWorld);
    const aspect = (camera as THREE.PerspectiveCamera).aspect || 16 / 9;
    const calm = this.calm ?? pixelFxCalm();
    const light = this.lightScale * (calm ? 0.55 : 1);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i];
      if (now >= it.end + it.fade) { this.remove(i); continue; }
      this.pose(it, now, aspect, light);
    }
  }

  private pose(it: Live, now: number, aspect: number, light: number): void {
    const { cue, entry: e } = it;
    const t = (now - it.start) * (cue.rate && cue.rate > 0 ? cue.rate : 1);
    const loops = e.loop || (cue.loopMs !== undefined && !it.b);
    const k = pixelFxFrame(e, t, loops);
    it.front.mesh.visible = false;
    if (it.back) it.back.mesh.visible = false;
    if (k < 0) return;
    const alpha = it.fade > 0 && now > it.end ? Math.max(0, 1 - (now - it.end) / it.fade) : 1;
    const screen = cue.at === 'screen';
    const at = this.tmp.copy(it.a);
    let flip = 1, angle = cue.angle ?? 0;
    if (it.b) {
      at.lerp(it.b, Math.max(0, Math.min(1, (now - it.start) / Math.max(1, it.travel))));
      const vx = (it.b.x - it.a.x) * this.right.x + (it.b.y - it.a.y) * this.right.y + (it.b.z - it.a.z) * this.right.z;
      const vy = (it.b.x - it.a.x) * this.up.x + (it.b.y - it.a.y) * this.up.y + (it.b.z - it.a.z) * this.up.z;
      if (vx < 0) flip = -1;
      angle += Math.atan2(vy, Math.max(1e-3, Math.abs(vx)));
    } else if (it.dir && it.dir.x * this.right.x + it.dir.z * this.right.z < 0) flip = -1;
    if (cue.flip) flip = -flip;
    const px = (PIXELFX_WORLD_UNIT / e.dens) * (cue.scale ?? 1);
    const set = (p: Plate, rect: number[] | undefined, withLight: boolean, bias: number) => {
      const u = p.u, o = k * 6, l = withLight ? e.l : undefined;
      const cw = rect ? rect[o + 2] : 0, lw = l ? l[o + 2] : 0;
      if (!cw && !lw) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      if (cw) {
        x0 = rect![o + 4]; y0 = rect![o + 5]; x1 = x0 + cw; y1 = y0 + rect![o + 3];
        u.uRectC.value.set(rect![o], rect![o + 1], cw, rect![o + 3]); u.uOffC.value.set(rect![o + 4], rect![o + 5]);
      } else u.uRectC.value.set(0, 0, 0, 0);
      if (lw) {
        const d = e.dens, lx = l![o + 4] * d, ly = l![o + 5] * d;
        x0 = Math.min(x0, lx - d); y0 = Math.min(y0, ly - d); x1 = Math.max(x1, lx + (lw + 1) * d); y1 = Math.max(y1, ly + (l![o + 3] + 1) * d);
        u.uRectL.value.set(l![o], l![o + 1], lw, l![o + 3]); u.uOffL.value.set(l![o + 4], l![o + 5]);
      } else u.uRectL.value.set(0, 0, 0, 0);
      u.uBox.value.set(x0, y0, x1, y1);
      u.uAlpha.value = alpha; u.uLight.value = light; u.uDens.value = e.dens;
      u.uAnchor.value.copy(at); u.uFlip.value = flip; u.uTurn.value.set(Math.cos(angle), Math.sin(angle)); u.uGround.value = this.ground; u.uBias.value = bias;
      const mat = p.mesh.material;
      if (screen) {
        u.uMode.value = 2;
        u.uOrigin.value.set(e.cell[0] / 2, e.cell[1] / 2);
        u.uPx.value = (e.cell[0] / e.cell[1]) / aspect;
        mat.depthTest = false;
      } else {
        u.uMode.value = cue.flat ? 1 : 0;
        u.uOrigin.value.set(e.origin[0], e.origin[1]);
        u.uPx.value = px;
        mat.depthTest = true;
        if (cue.flat) u.uAnchor.value.y = Math.max(u.uAnchor.value.y, this.ground + 0.03);
      }
      p.mesh.visible = true;
    };
    set(it.front, e.f, true, 0.45);
    if (it.back) set(it.back, e.b, false, -0.35);
  }

  private remove(i: number): void {
    const it = this.live[i];
    this.live.splice(i, 1);
    for (const p of [it.front, it.back]) {
      if (!p) continue;
      p.mesh.visible = false;
      p.u.map.value = null;
      this.group.remove(p.mesh);
      if (this.spare.length < 32) this.spare.push(p); else p.mesh.material.dispose();
    }
  }

  clear(): void {
    while (this.live.length) this.remove(this.live.length - 1);
    this.waiting.length = 0;
  }

  dispose(): void {
    this.clear();
    for (const p of this.spare) p.mesh.material.dispose();
    this.spare.length = 0;
    for (const t of this.textures.values()) t.tex.dispose();
    this.textures.clear();
    this.geo.dispose();
  }

  stats(): PixelFxStats {
    let textureBytes = 0;
    for (const t of this.textures.values()) textureBytes += t.bytes;
    return { active: this.live.length, waiting: this.waiting.length, peak: this.peak, played: this.played, dropped: this.dropped, missing: this.missing, textures: this.textures.size, textureBytes };
  }
}
