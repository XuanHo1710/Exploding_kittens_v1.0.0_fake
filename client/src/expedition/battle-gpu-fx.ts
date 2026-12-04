/**
 * Kho hiệu ứng chạy trên GPU cho sân đấu 3D. Mọi chuyển động tính trong shader từ thông số lúc sinh,
 * nên mỗi khung CPU không phải cập nhật hạt nào và không tạo đối tượng mới.
 *  - `ParticlePool`: hạt pixel (lá, mảnh băng, tàn lửa, bọt, tuyết…).
 *  - `GlyphPool`: hình vẽ bằng công thức, lượng hoá theo ô pixel (vòng xung, pháp trận, mạng tơ, mặt đồng hồ, cột lửa, tia sét, vệt chém…).
 */

import * as THREE from 'three';

// ---------------------------------------------------------------- hạt

export const SHAPE = {
  dot: 0, spark: 1, leaf: 2, petal: 3, shard: 4, star: 5, drop: 6, ember: 7,
  puff: 8, snow: 9, feather: 10, bubble: 11, streak: 12, glass: 13, thread: 14, grain: 15,
  plus: 16, note: 17, rune: 18, coin: 19, moon: 20, gear: 21, bone: 22, scale: 23,
} as const;
export type ShapeName = keyof typeof SHAPE;

const CELL = 16;
const COLS = 8;

/** Vẽ bảng hình hạt 8×3 ô 16 px, không khử răng cưa. Hàm trả 0..1 (độ sáng), 0 = trong suốt. */
function shapeAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = CELL * COLS;
  c.height = CELL * 3;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, c.height);
  const q = (v: number) => (v > 0.78 ? 1 : v > 0.45 ? 0.82 : v > 0.16 ? 0.58 : 0);
  const fns: ((x: number, y: number) => number)[] = [
    (x, y) => { const r = Math.hypot(x, y); return r < 0.45 ? 1 : r < 0.72 ? 0.6 : r < 0.95 ? 0.25 : 0; },
    (x, y) => (Math.abs(x) + Math.abs(y) < 0.4 ? 1 : 0),
    (x, y) => { const k = Math.abs(y) - 0.5 * (1 - x * x); return Math.abs(x) < 0.9 && k < 0 ? (Math.abs(y) < 0.08 ? 0.5 : y < 0 ? 1 : 0.7) : 0; },
    (x, y) => { const r = Math.hypot(x * 0.8, (y + 0.2) * 1.2); return r < 0.75 && !(y < -0.35 && Math.abs(x) < 0.15) ? (y < 0 ? 1 : 0.7) : 0; },
    (x, y) => (Math.abs(x) < 0.5 * (1 - Math.abs(y)) ? (x < 0 ? 1 : 0.6) : 0),
    (x, y) => { const a = Math.abs(x), b = Math.abs(y); return a * b < 0.035 && a + b < 1 ? 1 : a + b < 0.3 ? 1 : 0; },
    (x, y) => { const yy = y + 0.1; return yy < 0 ? (Math.abs(x) < 0.45 * (1 + yy) ? 0.9 : 0) : Math.hypot(x, yy * 1.1) < 0.45 ? (x < 0 ? 1 : 0.6) : 0; },
    (x, y) => { const r = Math.abs(x) + Math.abs(y) * 0.8; return r < 0.25 ? 1 : r < 0.5 ? 0.75 : r < 0.7 ? 0.35 : 0; },
    (x, y) => { const r = Math.min(Math.hypot(x + 0.25, y), Math.hypot(x - 0.3, y + 0.2), Math.hypot(x, y - 0.3)); return r < 0.4 ? 0.85 : r < 0.6 ? 0.5 : 0; },
    (x, y) => { const a = Math.abs(x), b = Math.abs(y); return (a < 0.12 && b < 0.8) || (b < 0.12 && a < 0.8) || (Math.abs(a - b) < 0.12 && a < 0.55) ? 1 : 0; },
    (x, y) => { const k = Math.abs(y - 0.25 * x * x) - 0.32 * (0.95 - Math.abs(x)); return k < 0 ? (Math.abs(y - 0.25 * x * x) < 0.07 ? 0.5 : 1) : 0; },
    (x, y) => { const r = Math.hypot(x, y); return Math.hypot(x + 0.32, y + 0.32) < 0.2 ? 1 : r > 0.62 && r < 0.88 ? 0.7 : 0; },
    (x, y) => (Math.abs(y) < 0.1 && Math.abs(x) < 0.95 ? 1 - Math.abs(x) * 0.4 : 0),
    (x, y) => (x > -0.6 && y < 0.6 && x * 0.8 - y < 0.5 && x - y * 0.4 < 0.75 && x + y > -0.7 ? (x - y > 0 ? 1 : 0.55) : 0),
    (x, y) => (Math.abs(y - Math.sin(x * 3) * 0.2) < 0.08 ? 0.8 : 0),
    (x, y) => (Math.abs(x) < 0.2 && Math.abs(y) < 0.2 ? 1 : 0),
    (x, y) => { const a = Math.abs(x), b = Math.abs(y); return (a < 0.22 && b < 0.75) || (b < 0.22 && a < 0.75) ? 1 : 0; },
    (x, y) => (Math.hypot((x + 0.25) * 0.9, (y - 0.5) * 1.2) < 0.38 || (x > 0 && x < 0.2 && y > -0.8 && y < 0.5) || (x > 0 && x < 0.65 && y < -0.5 + x * 0.4 && y > -0.8 + x * 0.4) ? 1 : 0),
    (x, y) => { const a = Math.abs(x), b = Math.abs(y); return Math.abs(a + b - 0.8) < 0.13 || (a < 0.1 && b < 0.5) || (b < 0.1 && x > 0 && x < 0.4) ? 1 : 0; },
    (x, y) => { const r = Math.hypot(x, y); return r < 0.5 ? 0.85 : r < 0.75 ? 0.55 : 0; },
    (x, y) => (Math.hypot(x, y) < 0.78 && Math.hypot(x - 0.35, y - 0.1) > 0.62 ? 1 : 0),
    (x, y) => { const r = Math.hypot(x, y); const a = Math.atan2(y, x); return r > 0.22 && r < 0.6 + (Math.cos(a * 6) > 0 ? 0.22 : 0) ? 0.85 : 0; },
    (x, y) => (Math.abs(y) < 0.16 && Math.abs(x) < 0.6 ? 1 : Math.hypot(Math.abs(x) - 0.65, Math.abs(y) - 0.18) < 0.24 ? 1 : 0),
    (x, y) => { const r = Math.hypot(x, y * 1.2); return y > -0.5 && r < 0.75 ? (r > 0.5 ? 0.5 : y < 0 ? 1 : 0.75) : 0; },
  ];
  fns.forEach((fn, i) => {
    const ox = (i % COLS) * CELL;
    const oy = Math.floor(i / COLS) * CELL;
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const v = q(fn((x + 0.5) / CELL * 2 - 1, (y + 0.5) / CELL * 2 - 1));
        const o = ((oy + y) * c.width + ox + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(v * 255);
        img.data[o + 3] = v > 0 ? 255 : 0;
      }
    }
  });
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  return t;
}

function quad(): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}

/** Vòng đệm thuộc tính dùng chung: ghi đè hạt già nhất, chỉ nạp lại đoạn vừa ghi. */
class InstanceRing {
  readonly geo = quad();
  private readonly attrs: THREE.InstancedBufferAttribute[] = [];
  private head = 0;
  private dirtyFrom = -1;
  private dirtyCount = 0;

  constructor(readonly capacity: number, vec4Count: number) {
    for (let i = 0; i < vec4Count; i++) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(`a${i}`, a);
      this.attrs.push(a);
    }
    // mốc sinh rất xa trong quá khứ = ô trống
    const birth = this.attrs[0].array as Float32Array;
    for (let i = 0; i < capacity; i++) birth[i * 4 + 3] = -1e4;
    this.geo.instanceCount = capacity;
  }

  next(): number {
    const i = this.head;
    this.head = (this.head + 1) % this.capacity;
    if (this.dirtyFrom < 0) this.dirtyFrom = i;
    this.dirtyCount = Math.min(this.capacity, this.dirtyCount + 1);
    return i;
  }

  put(attr: number, i: number, x: number, y: number, z: number, w: number): void {
    const a = this.attrs[attr].array as Float32Array;
    a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = w;
  }

  flush(): void {
    if (!this.dirtyCount) return;
    const whole = this.dirtyFrom + this.dirtyCount > this.capacity;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      if (!whole) a.addUpdateRange(this.dirtyFrom * 4, this.dirtyCount * 4);
      a.needsUpdate = true;
    }
    this.dirtyFrom = -1;
    this.dirtyCount = 0;
  }
}

const tint = new THREE.Color();

export interface ParticleSpec {
  shape: ShapeName;
  color: number;
  life: number;
  size: number;
  size1?: number;
  gravity?: number;
  drag?: number;
  spin?: number;
  /** kéo dài theo hướng bay */
  stretch?: number;
  /** nằm lại trên mặt đất */
  floor?: boolean;
  glow?: boolean;
}

const PARTICLE_VERT = /* glsl */ `
attribute vec4 a0, a1, a2, a3, a4;
uniform float uTime;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  float age = uTime - a0.w;
  float t = age / a1.w;
  vUv = vec2(0.0);
  vCol = vec4(0.0);
  if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = max(a4.y, 0.001);
  vec3 p = a0.xyz + a1.xyz * ((1.0 - exp(-k * age)) / k);
  p.y -= 0.5 * a4.x * age * age;
  if (a4.w > 0.5) p.y = max(p.y, 0.05);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float size = mix(a2.x, a2.y, t) * 0.5;
  vec2 q;
  if (a4.z > 0.0) {
    vec3 vel = a1.xyz * exp(-k * age) - vec3(0.0, a4.x * age, 0.0);
    vec2 sv = (modelViewMatrix * vec4(vel, 0.0)).xy;
    float l = max(length(sv), 0.0001);
    vec2 d = sv / l;
    q = d * position.x * size * (1.0 + a4.z * l) + vec2(-d.y, d.x) * position.y * size;
  } else {
    float r = a2.z + a2.w * age;
    float c = cos(r), s = sin(r);
    q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * size;
  }
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
  float cell = a3.w;
  vec2 uv = position.xy * vec2(0.5, -0.5) + 0.5;
  vUv = (vec2(mod(cell, 8.0), floor(cell / 8.0)) + uv) / vec2(8.0, 3.0);
  float fade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.62, 1.0, t));
  vCol = vec4(a3.rgb, fade);
}`;

const PARTICLE_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vec4 s = texture2D(uMap, vUv);
  if (s.a < 0.5 || vCol.a <= 0.01) discard;
  gl_FragColor = vec4(vCol.rgb * s.r, vCol.a);
  #include <colorspace_fragment>
}`;

export class ParticlePool {
  readonly group = new THREE.Group();
  private readonly uniforms = { uTime: { value: 0 }, uMap: { value: null as THREE.Texture | null } };
  private readonly atlas = shapeAtlas();
  private readonly rings: [InstanceRing, InstanceRing];
  private readonly mats: THREE.ShaderMaterial[] = [];
  private now = 0;

  constructor(capacity = 900) {
    this.uniforms.uMap.value = this.atlas;
    this.rings = [new InstanceRing(capacity, 5), new InstanceRing(capacity, 5)];
    this.rings.forEach((ring, i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: this.uniforms, vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG,
        transparent: true, depthWrite: false, blending: i ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(ring.geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 6 + i;
      this.mats.push(mat);
      this.group.add(mesh);
    });
  }

  /** bảng hình dùng lại cho trường hạt môi trường */
  get map(): THREE.Texture { return this.atlas; }

  begin(timeSec: number): void {
    this.now = timeSec;
    this.uniforms.uTime.value = timeSec;
  }

  /** delay (giây): sinh muộn */
  emit(s: ParticleSpec, x: number, y: number, z: number, vx: number, vy: number, vz: number, delay = 0): void {
    const ring = this.rings[s.glow ? 1 : 0];
    const i = ring.next();
    tint.setHex(s.color);
    ring.put(0, i, x, y, z, this.now + delay);
    ring.put(1, i, vx, vy, vz, s.life);
    ring.put(2, i, s.size, s.size1 ?? s.size, Math.random() * 6.28, (s.spin ?? 0) * (Math.random() - 0.5) * 2);
    ring.put(3, i, tint.r, tint.g, tint.b, SHAPE[s.shape]);
    ring.put(4, i, s.gravity ?? 0, s.drag ?? 0, s.stretch ?? 0, s.floor ? 1 : 0);
  }

  flush(): void { this.rings[0].flush(); this.rings[1].flush(); }

  dispose(): void {
    for (const r of this.rings) r.geo.dispose();
    for (const m of this.mats) m.dispose();
    this.atlas.dispose();
  }
}

// ---------------------------------------------------------------- hình công thức

/** 0..19 nằm trên đất · 20..39 dựng đứng · 40..59 quay mặt về camera · 60.. tia nối hai điểm */
export const GLYPH = {
  ring: 0, rune: 1, crack: 2, web: 3, clock: 4, frost: 5, ripple: 6, vortex: 7, sun: 8, reticle: 9, rose: 10, thorns: 11, moon: 12, scorch: 13, zone: 14,
  pillar: 20, lightning: 21, flame: 22, spout: 23, roots: 24, ice: 25, sand: 26, silk: 27, aurora: 28, dome: 29,
  slash: 40, starburst: 41, cross: 42, claw: 43, heal: 44, eye: 45, hourglass: 46, shatter: 47, halo: 48, splash: 49, spiral: 50, wedge: 51,
  ray: 60, thread: 61, chain: 62, arc: 63, stream: 64, vine: 65,
} as const;
export type GlyphName = keyof typeof GLYPH;

export interface GlyphSpec {
  kind: GlyphName;
  color: number;
  size: number;
  size1?: number;
  life: number;
  rot?: number;
  spin?: number;
  /** bề ngang / bề cao (dựng đứng) hoặc bề dày (tia) */
  aspect?: number;
  /** false = vẽ đè màu (vết nứt, mạng tơ tối…) */
  glow?: boolean;
}

const GLYPH_VERT = /* glsl */ `
attribute vec4 a0, a1, a2, a3, a4;
uniform float uTime;
varying vec2 vP;
varying vec4 vCol;
varying vec4 vInfo; // kind, t, seed, texels
void main() {
  float age = uTime - a0.w;
  float t = age / a1.w;
  vP = position.xy;
  vCol = vec4(0.0);
  vInfo = vec4(0.0);
  if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float kind = a3.w;
  float size = mix(a2.x, a2.y, 1.0 - (1.0 - t) * (1.0 - t));
  float r = a2.z + a4.y * age;
  float c = cos(r), s = sin(r);
  vec4 mv;
  float texels = size * 26.0;
  if (kind < 19.5) {
    vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * size;
    mv = modelViewMatrix * vec4(a0.x + q.x, a0.y + 0.03, a0.z - q.y, 1.0);
  } else if (kind < 39.5) {
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    vec3 w = a0.xyz + right * position.x * size * a4.x + vec3(0.0, (position.y * 0.5 + 0.5) * size, 0.0);
    mv = modelViewMatrix * vec4(w, 1.0);
    texels = size * 13.0;
  } else if (kind < 59.5) {
    mv = modelViewMatrix * vec4(a0.xyz, 1.0);
    mv.z += 0.9;
    mv.xy += vec2(position.x * c - position.y * s, position.x * s + position.y * c) * size * vec2(1.0, a4.x);
  } else {
    vec3 a = a0.xyz;
    vec3 d = a1.xyz - a;
    vec3 side = normalize(cross(d, cameraPosition - a)) * size;
    vec3 w = a + d * (position.x * 0.5 + 0.5) + side * position.y;
    mv = modelViewMatrix * vec4(w, 1.0);
    mv.z += 0.3;
    texels = length(d) * 13.0;
  }
  gl_Position = projectionMatrix * mv;
  vCol = vec4(a3.rgb, 1.0);
  vInfo = vec4(kind, t, a2.w, clamp(texels, 18.0, 96.0));
}`;

const GLYPH_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
varying vec2 vP;
varying vec4 vCol;
varying vec4 vInfo;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float band(float d, float w) { return step(abs(d), w); }
void main() {
  if (vCol.a < 0.5) discard;
  float kind = floor(vInfo.x + 0.5);
  float t = vInfo.y, seed = vInfo.z, N = vInfo.w;
  vec2 p = (floor(vP * N * 0.5) + 0.5) / (N * 0.5);
  if (kind >= 59.5) p.y = (floor(vP.y * 5.0) + 0.5) / 5.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  float fade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.6, 1.0, t));
  float out1 = 1.0 - smoothstep(0.35, 1.0, t);
  float v = 0.0;   // độ đục
  float hot = 0.0; // trắng nóng
  float px = 2.0 / N;

  if (kind < 0.5) { // vòng xung
    float R = 0.12 + 0.86 * (1.0 - pow(1.0 - t, 3.0));
    float w = 0.09 * (1.0 - t) + px;
    v = band(r - R, w) * out1;
    hot = band(r - R, w * 0.4) * (1.0 - t);
    v = max(v, 0.25 * step(r, R) * step(R - 0.22, r) * (1.0 - t) * step(0.5, fract((p.x + p.y) * N * 0.25)));
  } else if (kind < 1.5) { // pháp trận
    float ang = a + uTime * 0.6;
    v = band(r - 0.94, px) + band(r - 0.8, px) + band(r - 0.42, px);
    float tick = step(0.86, abs(cos(ang * 6.0)));
    v += tick * step(0.8, r) * step(r, 0.94);
    float tri = 0.0;
    for (int i = 0; i < 2; i++) {
      float off = float(i) * 1.0472;
      for (int k = 0; k < 3; k++) {
        float an = -uTime * 0.4 + off + float(k) * 2.0944;
        tri = max(tri, band(dot(p, vec2(cos(an), sin(an))) - 0.4, px) * step(r, 0.82));
      }
    }
    v = clamp(v + tri, 0.0, 1.0) * fade;
    hot = v * 0.35;
  } else if (kind < 2.5) { // vết nứt
    float n = 0.0;
    for (int i = 0; i < 7; i++) {
      float an = h1(seed + float(i)) * 6.283 ;
      float bend = (noise(vec2(r * 5.0 + float(i) * 7.0, seed)) - 0.5) * 0.9;
      float d = abs(mod(a - an - bend + 3.1416, 6.2832) - 3.1416) * r;
      n = max(n, step(d, 0.05 * (1.0 - r) + px * 0.4) * step(r, 0.95 * smoothstep(0.0, 0.18, t)));
    }
    v = n * (1.0 - smoothstep(0.55, 1.0, t));
    hot = n * (1.0 - smoothstep(0.0, 0.5, t)) * step(r, 0.6);
  } else if (kind < 3.5) { // mạng tơ
    float spoke = step(0.965, abs(cos(a * 5.0 + seed)));
    float sag = r + 0.06 * abs(sin(a * 5.0 + seed));
    float rg = step(0.82, fract(sag * 5.0));
    v = (max(spoke, rg) * step(r, 0.96 * smoothstep(0.0, 0.25, t))) * (1.0 - smoothstep(0.7, 1.0, t));
    hot = spoke * 0.3;
  } else if (kind < 4.5) { // mặt đồng hồ
    v = band(r - 0.92, px * 1.2) + band(r - 0.12, px);
    v += step(0.93, abs(cos(a * 6.0))) * step(0.76, r) * step(r, 0.88);
    float h = 1.5708 - t * 6.283, m = 1.5708 - t * 25.13;
    vec2 hd = vec2(cos(h), sin(h)), md = vec2(cos(m), sin(m));
    float hh = step(abs(p.x * hd.y - p.y * hd.x), px * 1.4) * step(0.0, dot(p, hd)) * step(r, 0.5);
    float mm = step(abs(p.x * md.y - p.y * md.x), px * 0.9) * step(0.0, dot(p, md)) * step(r, 0.74);
    v = clamp(v + hh + mm, 0.0, 1.0) * fade;
    hot = (hh + mm) * 0.8;
  } else if (kind < 5.5) { // mảng băng
    float edge = 0.9 * smoothstep(0.0, 0.2, t) - 0.35 * noise(vec2(a * 3.0, seed)) ;
    float inside = step(r, edge);
    float vein = step(0.9, abs(sin(a * 9.0 + noise(p * 6.0 + seed) * 4.0)));
    v = inside * (0.3 + 0.6 * vein + 0.5 * step(edge - 0.07, r)) * (1.0 - smoothstep(0.65, 1.0, t));
    hot = inside * vein * 0.4;
  } else if (kind < 6.5) { // gợn nước
    for (int i = 0; i < 3; i++) {
      float tt = fract(t * 1.6 - float(i) * 0.22);
      v = max(v, band(r - tt * 0.95, px * 1.2) * (1.0 - tt));
    }
    v *= fade;
    hot = v * 0.25;
  } else if (kind < 7.5) { // xoáy
    float sp = fract(a / 6.2832 * 3.0 + r * 2.2 - uTime * 1.4);
    v = step(0.62, sp) * step(r, 0.95) * step(0.08, r) * fade * (0.5 + 0.5 * (1.0 - r));
    hot = step(0.85, sp) * 0.4;
  } else if (kind < 8.5) { // mặt trời
    float ray = step(0.25, cos(a * 12.0 + uTime));
    v = (step(r, 0.36) + band(r - 0.46, px) + ray * step(0.52, r) * step(r, 0.62 + 0.3 * step(0.5, cos(a * 6.0)))) * fade;
    hot = step(r, 0.36) * 0.7;
  } else if (kind < 9.5) { // dấu ngắm
    vec2 q = abs(p);
    float fr = step(abs(max(q.x, q.y) - 0.8), px * 1.3) * step(0.45, min(q.x, q.y) );
    v = (fr + band(r - 0.5, px) * step(0.0, cos(a * 4.0 + uTime * 2.0))) * fade;
    hot = fr * 0.4;
  } else if (kind < 10.5) { // hoa hồng gió
    float R = abs(cos(a * 2.5 + uTime * 0.5)) * 0.9 * smoothstep(0.0, 0.3, t);
    v = (band(r - R, px * 1.4) + 0.3 * step(r, R)) * fade;
    hot = band(r - R, px) * 0.5;
  } else if (kind < 11.5) { // vòng gai
    float sp = abs(fract(a / 6.2832 * 14.0) - 0.5) * 2.0;
    float R = 0.7 * smoothstep(0.0, 0.2, t);
    v = step(R - 0.05, r) * step(r, R + 0.28 * (1.0 - sp)) * (1.0 - smoothstep(0.6, 1.0, t));
    hot = step(r, R) * v * 0.4;
  } else if (kind < 12.5) { // trăng khuyết
    v = (step(r, 0.8) * step(0.62, length(p - vec2(0.35, 0.1))) + band(r - 0.94, px)) * fade;
    hot = v * 0.5;
  } else if (kind < 13.5) { // vết cháy
    float e = 0.85 - 0.4 * noise(vec2(a * 4.0, seed * 3.0));
    v = step(r, e) * (0.35 + 0.35 * noise(p * 9.0)) * (1.0 - smoothstep(0.5, 1.0, t));
  } else if (kind < 14.5) { // vùng nguy hiểm
    v = (band(r - 0.95, px * 1.5) + 0.22 * step(r, 0.95) * step(0.5, fract((p.x + p.y) * 5.0 - uTime))) * fade;
    v += band(r - 0.95 * t, px) * 0.8 * fade;
  } else if (kind < 20.5) { // cột sáng
    float y = p.y * 0.5 + 0.5;
    float w = (0.75 * (1.0 - t * 0.7)) * (0.8 + 0.2 * step(0.5, fract(y * 9.0 - uTime * 5.0)));
    v = step(abs(p.x), w) * (0.25 + 0.5 * step(abs(p.x), w * 0.6)) * (1.0 - y * 0.75) * out1;
    hot = step(abs(p.x), w * 0.28) * (1.0 - t) * (1.0 - y * 0.5);
  } else if (kind < 21.5) { // sét
    float y = p.y * 0.5 + 0.5;
    float f = floor(uTime * 9.0);
    float s = floor(y * 12.0), k = fract(y * 12.0);
    float x0 = (h1(s + f * 3.0 + seed) - 0.5) * 0.9 * (1.0 - y * 0.0);
    float x1 = (h1(s + 1.0 + f * 3.0 + seed) - 0.5) * 0.9;
    float x = mix(x0, x1, k) * smoothstep(0.0, 0.15, y);
    v = step(abs(p.x - x), 0.2) * 0.5 + step(abs(p.x - x), 0.08);
    hot = step(abs(p.x - x), 0.08);
    v *= 1.0 - smoothstep(0.3, 1.0, t);
  } else if (kind < 22.5) { // lửa
    float y = p.y * 0.5 + 0.5;
    float n = noise(vec2(p.x * 3.0 + seed, y * 4.0 - uTime * 3.4)) + 0.5 * noise(vec2(p.x * 7.0, y * 8.0 - uTime * 5.0));
    float shape = (1.0 - y) * (1.0 - abs(p.x) * 0.9) * smoothstep(0.0, 0.15, t);
    v = step(0.42, n * 0.6 + shape * 0.75 - y * 0.25) * step(abs(p.x), 0.95) * (1.0 - smoothstep(0.55, 1.0, t));
    hot = v * step(0.7, n * 0.5 + shape * 0.6);
  } else if (kind < 23.5) { // vòi nước
    float y = p.y * 0.5 + 0.5;
    float g = smoothstep(0.0, 0.2, t);
    float w = 0.55 + 0.35 * y + 0.12 * sin(y * 14.0 - uTime * 10.0);
    float n = noise(vec2(p.x * 4.0, y * 5.0 + uTime * 5.0));
    v = step(abs(p.x), w) * step(y, g) * (0.4 + 0.45 * step(0.55, n)) * (1.0 - smoothstep(0.55, 1.0, t));
    hot = step(w - 0.15, abs(p.x)) * step(abs(p.x), w) * step(y, g) * 0.7 * (1.0 - t);
  } else if (kind < 24.5) { // rễ / gai mọc
    float y = p.y * 0.5 + 0.5;
    float g = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.75, 1.0, t));
    for (int i = 0; i < 5; i++) {
      float cx = (float(i) - 2.0) * 0.38 + (h1(seed + float(i)) - 0.5) * 0.2;
      float hh = (0.55 + 0.45 * h1(seed * 2.0 + float(i))) * g;
      float x = cx + sin(y * 5.0 + float(i) * 2.0) * 0.1;
      float w = 0.17 * max(0.0, 1.0 - y / max(hh, 0.01));
      float d = step(abs(p.x - x), w) * step(y, hh);
      v = max(v, d);
      hot = max(hot, d * step(0.0, p.x - x) * 0.18);
    }
  } else if (kind < 25.5) { // nhũ băng
    float y = p.y * 0.5 + 0.5;
    float g = smoothstep(0.0, 0.12, t);
    for (int i = 0; i < 5; i++) {
      float cx = (float(i) - 2.0) * 0.36;
      float hh = (0.5 + 0.5 * h1(seed + float(i) * 3.0)) * g;
      float lean = (float(i) - 2.0) * 0.12 * y;
      float w = 0.2 * max(0.0, 1.0 - y / max(hh, 0.01));
      float d = step(abs(p.x - cx - lean), w) * step(y, hh);
      v = max(v, d * 0.85);
      hot = max(hot, d * step(0.0, cx + lean - p.x) * 0.5);
    }
    v *= 1.0 - smoothstep(0.7, 1.0, t);
  } else if (kind < 26.5) { // lốc cát
    float y = p.y * 0.5 + 0.5;
    float w = 0.2 + 0.75 * y;
    float sw = sin(y * 6.0 + uTime * 5.0) * 0.12;
    float n = fract(y * 7.0 + (p.x - sw) * 0.6 - uTime * 2.2);
    v = step(abs(p.x - sw), w) * step(0.45, n) * 0.7 * fade;
    hot = step(0.86, n) * v * 0.4;
  } else if (kind < 27.5) { // màn tơ
    float y = p.y * 0.5 + 0.5;
    float x = p.x + sin(y * 3.0 + uTime * 1.2) * 0.06;
    v = step(0.86, fract(x * 7.0)) * step(1.0 - smoothstep(0.0, 0.3, t), y) * fade;
    hot = v * 0.35 * step(0.9, fract(y * 6.0 + uTime));
  } else if (kind < 28.5) { // rèm cực quang
    float y = p.y * 0.5 + 0.5;
    float n = noise(vec2(p.x * 3.0 + uTime * 0.6, 0.0));
    float base = 0.15 + 0.2 * noise(vec2(p.x * 2.0 - uTime * 0.4, 5.0));
    v = step(base, y) * (1.0 - smoothstep(base, base + 0.4 + 0.5 * n, y)) * (0.5 + 0.5 * step(0.5, fract(p.x * 9.0 + n))) * fade;
    hot = step(base, y) * step(y, base + 0.06) * 0.6;
  } else if (kind < 29.5) { // vòm khiên
    float y = p.y * 0.5 + 0.5;
    float d = length(vec2(p.x, y));
    vec2 hx = vec2(p.x * 5.0, y * 5.0);
    float cell = step(0.86, max(abs(fract(hx.x + 0.5 * floor(hx.y)) - 0.5), abs(fract(hx.y) - 0.5)) * 2.0);
    v = (band(d - 0.94, px * 1.6) + cell * step(d, 0.94) * 0.35 + step(d, 0.94) * 0.08) * fade;
    hot = band(d - 0.94, px) * 0.5;
  } else if (kind < 40.5) { // vệt chém
    float sw = smoothstep(0.0, 0.3, t);
    float d1 = length(p - vec2(0.0, -0.12)) , d2 = length(p - vec2(0.0, -0.34));
    float arc = step(d1, 0.92) * step(0.84, d2) * step(-0.95 + (1.0 - sw) * 1.9, p.x);
    float tail = 1.0 - smoothstep(0.35, 1.0, t);
    v = arc * tail * step(t * 0.5 - 0.1, noise(p * 7.0 + seed) );
    hot = arc * step(0.93, d2) * step(t, 0.45);
  } else if (kind < 41.5) { // tia nổ
    float ray = pow(abs(cos(a * 5.0 + seed)), 6.0) + 0.6 * pow(abs(cos(a * 3.0 + seed * 2.0)), 14.0);
    float R = (0.25 + 0.75 * ray) * (0.35 + 0.65 * sqrt(t));
    v = step(r, R) * step(r, 1.0) * (1.0 - smoothstep(0.25, 0.9, t));
    hot = step(r, R * 0.55) * (1.0 - t);
    v *= step(t * 1.3 - 0.35, r);
  } else if (kind < 42.5) { // chém chéo
    float sw = smoothstep(0.0, 0.25, t);
    float l1 = step(abs(p.x - p.y), 0.12 * (1.0 - r)) * step(p.x + p.y, -2.0 + 4.0 * sw);
    float l2 = step(abs(p.x + p.y), 0.12 * (1.0 - r)) * step(p.x - p.y, -2.0 + 4.0 * smoothstep(0.15, 0.4, t));
    v = max(l1, l2) * (1.0 - smoothstep(0.45, 1.0, t));
    hot = v * step(t, 0.5);
  } else if (kind < 43.5) { // vuốt
    for (int i = 0; i < 3; i++) {
      float off = (float(i) - 1.0) * 0.42;
      float x = p.x - off + p.y * 0.35;
      float w = 0.1 * (1.0 - p.y * p.y);
      v = max(v, step(abs(x), w) * step(-p.y, -1.0 + 2.0 * smoothstep(0.0, 0.3, t)));
      hot = max(hot, step(abs(x), w * 0.45) * step(t, 0.4));
    }
    v *= 1.0 - smoothstep(0.4, 1.0, t);
  } else if (kind < 44.5) { // dấu hồi
    vec2 q = abs(p);
    v = step(min(q.x, q.y), 0.17) * step(max(q.x, q.y), 0.62) * fade;
    hot = v * 0.5;
    v = max(v, band(r - 0.3 - 0.6 * t, px) * (1.0 - t));
  } else if (kind < 45.5) { // con mắt
    float lid = 0.5 * smoothstep(0.0, 0.3, t);
    float e = abs(p.y) - lid * (1.0 - p.x * p.x);
    v = (band(e, px * 1.5) + step(r, 0.26) * step(e, 0.0)) * step(abs(p.x), 1.0) * fade;
    hot = step(length(p - vec2(-0.08, 0.08)), 0.09);
  } else if (kind < 46.5) { // đồng hồ cát
    vec2 q = abs(p);
    float body = step(q.x, 0.1 + q.y * 0.6) * step(q.y, 0.72);
    float rim = step(q.x, 0.62) * step(0.72, q.y) * step(q.y, 0.84);
    float glass = body * (1.0 - step(q.x, q.y * 0.6));
    float sandT = step(p.y, 0.6 - t * 0.6) * step(0.0, p.y), sandB = step(p.y, -0.72 + t * 0.6);
    v = clamp(rim + glass + body * (sandT + sandB) * 0.8, 0.0, 1.0) * fade;
    hot = rim * 0.3;
  } else if (kind < 47.5) { // vỡ kính
    float sector = floor((a + 3.1416) / 6.2832 * 11.0);
    float mv2 = t * (0.4 + 0.6 * h1(sector + seed));
    float rr = r - mv2 * 0.7;
    float edge = step(abs(fract((a + 3.1416) / 6.2832 * 11.0) - 0.5), 0.36);
    v = step(0.18, rr) * step(rr, 0.2 + 0.4 * h1(sector * 2.0 + seed)) * edge * (1.0 - smoothstep(0.4, 1.0, t));
    hot = v * step(t, 0.3);
  } else if (kind < 48.5) { // quầng
    v = (1.0 - smoothstep(0.1, 1.0, r)) * 0.8 * fade;
    v = floor(v * 5.0) / 5.0;
    hot = step(r, 0.2) * 0.5 * fade;
  } else if (kind < 49.5) { // bắn nước
    float crown = 0.35 + 0.5 * abs(sin(a * 6.0 + seed)) * smoothstep(0.0, 0.3, t);
    v = band(r - crown, px * 2.0) * step(-0.2, p.y) * (1.0 - smoothstep(0.4, 1.0, t));
    hot = v * 0.4;
  } else if (kind < 50.5) { // xoắn ốc
    float sp = fract(a / 6.2832 + r * 1.6 + t * 2.0);
    v = step(0.78, sp) * step(r, 0.95) * fade;
    hot = step(0.92, sp) * 0.5;
  } else if (kind < 51.5) { // nêm tốc độ
    float ray = step(0.8, h1(floor(a * 18.0) + seed));
    v = ray * step(0.45 + 0.4 * h1(floor(a * 18.0) * 2.0 + seed) , r) * step(r, 1.0) * fade * 0.8;
  } else if (kind < 60.5) { // tia
    float w = (1.0 - abs(p.y));
    v = step(abs(p.y), 0.9 * (1.0 - t)) * (0.5 + 0.5 * step(0.3, fract(p.x * 6.0 - uTime * 5.0))) * smoothstep(-1.05, -1.0 , p.x - 1.0 + 2.0 * smoothstep(0.0, 0.15, t)) ;
    hot = step(abs(p.y), 0.35 * (1.0 - t));
    v *= step(p.x * 0.5 + 0.5, smoothstep(0.0, 0.15, t)) * w + 0.0;
  } else if (kind < 61.5) { // sợi tơ
    float sag = -(1.0 - p.x * p.x) * 0.55;
    v = step(abs(p.y - sag), 0.22) * fade * step(p.x * 0.5 + 0.5, smoothstep(0.0, 0.2, t));
    hot = v * step(0.9, fract(p.x * 4.0 - uTime * 1.5)) * 0.9;
  } else if (kind < 62.5) { // xích
    float f = fract(p.x * N * 0.12);
    float link = band(length(vec2((f - 0.5) * 2.0, p.y * 1.4)) - 0.7, 0.24);
    v = link * fade * step(p.x * 0.5 + 0.5, smoothstep(0.0, 0.2, t));
    hot = link * step(0.0, p.y) * 0.3;
  } else if (kind < 63.5) { // hồ quang điện
    float f = floor(uTime * 9.0);
    float s = floor(p.x * 8.0), k = fract(p.x * 8.0);
    float y = mix(h1(s + f + seed), h1(s + 1.0 + f + seed), k) * 1.4 - 0.7;
    y *= 1.0 - pow(abs(p.x), 6.0);
    v = step(abs(p.y - y), 0.3) * 0.5 + step(abs(p.y - y), 0.12);
    hot = step(abs(p.y - y), 0.12);
    v *= 1.0 - smoothstep(0.4, 1.0, t);
  } else if (kind < 64.5) { // dòng nước
    float y = sin(p.x * 6.0 - uTime * 8.0) * 0.25;
    v = step(abs(p.y - y), 0.55 * (1.0 - t * 0.6)) * (0.45 + 0.4 * step(0.5, noise(vec2(p.x * 8.0 - uTime * 6.0, p.y * 2.0)))) * fade;
    v *= step(p.x * 0.5 + 0.5, smoothstep(0.0, 0.2, t));
    hot = step(abs(p.y - y), 0.15) * 0.5;
  } else { // dây rễ
    float y = sin(p.x * 5.0 + seed) * 0.4;
    v = step(abs(p.y - y), 0.3 * (1.0 - 0.4 * (p.x * 0.5 + 0.5))) * step(p.x * 0.5 + 0.5, smoothstep(0.0, 0.3, t)) * (1.0 - smoothstep(0.75, 1.0, t));
    hot = step(0.0, p.y - y) * v * 0.15;
  }
  v = clamp(v, 0.0, 1.0);
  if (v <= 0.02) discard;
  gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), clamp(hot, 0.0, 1.0)), v);
  #include <colorspace_fragment>
}`;

export class GlyphPool {
  readonly group = new THREE.Group();
  private readonly uniforms = { uTime: { value: 0 } };
  private readonly rings: [InstanceRing, InstanceRing];
  private readonly mats: THREE.ShaderMaterial[] = [];
  private now = 0;

  constructor(capacity = 120) {
    this.rings = [new InstanceRing(capacity, 5), new InstanceRing(capacity, 5)];
    this.rings.forEach((ring, i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: this.uniforms, vertexShader: GLYPH_VERT, fragmentShader: GLYPH_FRAG,
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: i ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(ring.geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4 + i;
      this.mats.push(mat);
      this.group.add(mesh);
    });
  }

  begin(timeSec: number): void {
    this.now = timeSec;
    this.uniforms.uTime.value = timeSec;
  }

  put(s: GlyphSpec, x: number, y: number, z: number, delay = 0, bx = 0, by = 0, bz = 0): void {
    const ring = this.rings[s.glow === false ? 0 : 1];
    const i = ring.next();
    tint.setHex(s.color);
    ring.put(0, i, x, y, z, this.now + delay);
    ring.put(1, i, bx, by, bz, s.life);
    ring.put(2, i, s.size, s.size1 ?? s.size, s.rot ?? 0, Math.random() * 40);
    ring.put(3, i, tint.r, tint.g, tint.b, GLYPH[s.kind]);
    ring.put(4, i, s.aspect ?? 1, s.spin ?? 0, 0, 0);
  }

  flush(): void { this.rings[0].flush(); this.rings[1].flush(); }

  dispose(): void {
    for (const r of this.rings) r.geo.dispose();
    for (const m of this.mats) m.dispose();
  }
}
