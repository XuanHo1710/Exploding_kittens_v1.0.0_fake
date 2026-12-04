/**
 * Sân né đòn vẽ trên mặt đất 3D: vùng nguy hiểm, chỗ trú, đạn, sóng, tường, tia, tay quét, dấu chân người chơi, cung điểm yếu.
 * Mọi hình lấy thẳng số đo của lõi (`LiveHazard`) nên chỗ tô màu đúng bằng chỗ bị chấm trúng.
 *
 * Màu: cam = đỡ được, đỏ = phải tránh, xanh dương = nhảy qua được, tím = chỉ Phản, xanh lá = chỗ an toàn.
 * Mọi lưới và vật liệu tạo một lần lúc dựng; mỗi khung chỉ ghi số.
 */

import * as THREE from 'three';
import { ANSWER_BIT, ASSAULT, SHAPE_ID as K, bulletAngle, hazardAngle, hazardTravel, type LiveHazard } from './battle-realtime-core';
import type { AssaultRunner, RealtimeDefense } from './battle-realtime';
import { fieldToWorld, type FieldFrame } from './battle-realtime-space';

const MAX_HAZARD = 12;
const MAX_STRIP = 10;
const MAX_WALL = 6;
const MAX_RING = 4;
const MAX_BULLET = 36;
const EDGE = 1.25;

const FLOOR_VERT = /* glsl */ `
varying vec2 vP;
void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FLOOR_FRAG = /* glsl */ `
precision highp float;
#define N ${MAX_HAZARD}
uniform vec4 uA[N]; // loai, tam x, tam z, goc
uniform vec4 uB[N]; // ban kinh, be day, so luong, goc xep / quang da chay
uniform vec4 uC[N]; // tien do bao don 0..1, do dam, giai doan (0 bao, 1 dang danh), khe ho x
uniform vec3 uCol[N];
uniform int uCount, uMode;
uniform float uTime, uAlpha, uRes;
uniform vec4 uHero;   // x, z, hoi luot 0..1, dang bat tu
uniform vec4 uBeat;   // tien do toi nhip ke, hien, r, kieu
uniform vec3 uBeatCol;
uniform vec4 uWeak;   // goc, nua goc, ban kinh than, nhap nhay
varying vec2 vP;

float bayer(vec2 c) {
  vec2 p = mod(floor(c), 4.0);
  return (mod(p.x * 2.0 + p.y * 3.0 + p.x * p.y, 4.0) * 4.0 + mod(p.x + p.y * 2.0, 4.0) + 0.5) / 16.0;
}
float wrapA(float a) { return atan(sin(a), cos(a)); }

// khoang cach toi mep vung nguy hiem, am = o trong
float sd(vec4 a, vec4 b, vec4 c, vec2 p) {
  int kind = int(a.x + 0.5);
  vec2 d = p - a.yz;
  float cs = cos(a.w), sn = sin(a.w);
  if (kind == ${K.all}) return -0.5;
  if (kind == ${K.circle} || kind == ${K.chase} || kind == ${K.safe_zone}) {
    float m = length(d) - b.x;
    for (int i = 1; i < 9; i++) {
      if (float(i) >= b.z || kind == ${K.chase}) break;
      float t = b.w + (float(i) - 1.0) / max(1.0, b.z - 1.0) * 6.2831853;
      m = min(m, length(d - vec2(cos(t), sin(t)) * b.y) - b.x);
    }
    return kind == ${K.safe_zone} ? -m : m;
  }
  if (kind == ${K.line}) {
    float e = -d.x * sn + d.y * cs, m = 9.0;
    for (int i = 0; i < 9; i++) {
      if (float(i) >= b.z) break;
      m = min(m, abs(e - (float(i) - (b.z - 1.0) * 0.5) * b.x) - b.y * 0.5);
    }
    return m;
  }
  if (kind == ${K.cone}) {
    float l = length(d);
    float da = abs(wrapA(atan(d.y, d.x) - a.w));
    return max(l - b.x, (da - b.y * 0.00872665) * l);
  }
  if (kind == ${K.ring}) { float l = length(d); return max(l - b.x, b.x - b.y - l); }
  if (kind == ${K.grid}) {
    vec2 q = (p + 4.0) / b.y;
    vec2 f = fract(q);
    float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * b.y;
    return mod(floor(q.x) + floor(q.y) + b.z, 2.0) < 0.5 ? -e : e;
  }
  if (kind == ${K.sweep} || kind == ${K.beam}) {
    float along = d.x * cs + d.y * sn;
    return max(abs(-d.x * sn + d.y * cs) - b.y * 0.5, -along);
  }
  if (kind == ${K.shockwave}) return abs(length(d) - b.w) - b.y * 0.5;
  if (kind == ${K.wall}) {
    float m = abs(p.x * cs + p.y * sn - b.w) - b.y * 0.5;
    if (b.x > 0.0) m = max(m, b.x - abs(p.x * sn - p.y * cs - c.w));
    return m;
  }
  return 9.0;
}

void main() {
  vec2 p = (floor(vP * uRes) + 0.5) / uRes;
  vec2 cell = floor(vP * uRes);
  float by = bayer(cell);
  vec4 col = vec4(0.0);
  float edgeBox = max(abs(p.x), abs(p.y));
  float px = 1.0 / uRes;

  if (uMode == 0) {
    float inField = step(edgeBox, 1.03);
    // nen san: luoi mo va vien
    float line = step(abs(edgeBox - 1.03), px * 1.1);
    float dash = step(0.35, fract((p.x + p.y) * 4.0));
    float gridL = step(min(abs(fract(p.x * 2.0 + 0.5) - 0.5), abs(fract(p.y * 2.0 + 0.5) - 0.5)), px * 1.2) * 0.1;
    col = vec4(0.04, 0.05, 0.09, inField * (0.16 + gridL));
    col = mix(col, vec4(0.85, 0.9, 1.0, 0.5), line * dash);
    for (int i = 0; i < N; i++) {
      if (i >= uCount) break;
      vec4 c = uC[i];
      if (c.y < 0.01) continue;
      float d = sd(uA[i], uB[i], c, p);
      int kind = int(uA[i].x + 0.5);
      float inside = step(d, 0.0) * inField;
      float rim = step(abs(d + px), px * 1.5) * inField;
      // tien do: vung day dan tu mep vao (tron, non, vanh) hoac theo lop cham
      float k = c.x;
      float deep = kind == ${K.all} ? 1.0 : clamp(-d / max(0.05, kind == ${K.circle} || kind == ${K.chase} ? uB[i].x : 0.24), 0.0, 1.0);
      float grow = step(1.0 - k, deep * 0.999 + 0.001);
      float dens = 0.34 + 0.3 * k;
      float hatch = step(0.5, fract((p.x + p.y) * 7.0 - uTime * 0.9));
      vec3 tint = uCol[i];
      float a;
      if (c.z > 0.5) {
        // dang danh: dac, sang o mep
        a = inside * 0.82;
        tint = mix(tint, vec3(1.0, 0.95, 0.85), 0.45 * step(deep, 0.35) + 0.12 * step(by, 0.5));
      } else {
        a = inside * (dens * (0.7 + 0.3 * hatch) + 0.26 * grow * step(by, 0.62));
        a = max(a, inside * step(0.86, k) * 0.5 * step(0.5, fract(uTime * 5.0)));
      }
      a = max(a, rim * (0.7 + 0.3 * k));
      vec3 c2 = mix(tint, vec3(1.0, 0.97, 0.9), rim * 0.55);
      // don di chuyen: to mo quang duong se quet qua, mui ten chay theo huong di
      if (c.z < 0.5) {
        float path = 0.0;
        if (kind == ${K.sweep}) {
          vec2 q = p - uA[i].yz;
          float mid = (uB[i].x + uB[i].w) * 0.5, half_ = abs(uB[i].w - uB[i].x) * 0.5;
          float rel = wrapA(atan(q.y, q.x) - mid);
          path = step(abs(rel), half_) * (0.12 + 0.2 * step(0.55, fract(rel * 3.2 * sign(uB[i].x - uB[i].w) + uTime * 1.6)));
        } else if (kind == ${K.wall}) {
          float go = p.x * cos(uA[i].w) + p.y * sin(uA[i].w);
          float cross_ = p.x * sin(uA[i].w) - p.y * cos(uA[i].w);
          path = 0.1 + 0.22 * step(0.6, fract(go * 2.4 + abs(fract(cross_ * 2.0) - 0.5) * 0.6 - uTime * 1.5));
          if (uB[i].x > 0.0) path *= step(uB[i].x, abs(cross_ - c.w));
        } else if (kind == ${K.shockwave}) {
          path = 0.06 + 0.26 * step(0.72, fract(length(p - uA[i].yz) * 2.6 - uTime * 1.5));
        }
        path *= inField * (0.6 + 0.4 * k);
        if (path > a) { a = path; c2 = tint; }
      }
      a *= c.y;
      col.rgb = mix(col.rgb, c2, a / max(0.001, a + col.a * (1.0 - a)));
      col.a = a + col.a * (1.0 - a);
      // cho tru: vien xanh la va mui ten
      if (kind == ${K.safe_zone}) {
        float safe = step(0.0, d) * inField;
        float r2 = step(abs(d - px * 1.5), px * 1.6) * inField;
        float pulse = 0.22 + 0.16 * step(0.5, fract(uTime * 1.6 - d * 5.0));
        float sa = max(safe * pulse, r2) * c.y;
        col.rgb = mix(col.rgb, vec3(0.42, 1.0, 0.55), sa);
        col.a = max(col.a, sa * 0.9);
      }
      // khe ho cua tuong
      if (kind == ${K.wall} && uB[i].x > 0.0 && c.z < 0.5) {
        float along = p.x * sin(uA[i].w) - p.y * cos(uA[i].w);
        float gap = step(abs(along - c.w), uB[i].x) * inField * step(0.5, fract((p.x * cos(uA[i].w) + p.y * sin(uA[i].w)) * 3.0 - uTime * 1.4));
        col.rgb = mix(col.rgb, vec3(0.42, 1.0, 0.55), gap * 0.6 * c.y);
        col.a = max(col.a, gap * 0.3 * c.y);
      }
    }
    // vong canh nhip quanh chan nguoi choi
    if (uBeat.y > 0.01) {
      float l = length(p - uHero.xy);
      float rr = mix(0.62, 0.15, uBeat.x);
      float ring = step(abs(l - rr), px * (1.1 + 1.2 * step(0.8, uBeat.x)));
      float base = step(abs(l - 0.15), px * 1.1);
      float v = max(ring * (0.5 + 0.5 * uBeat.x), base * 0.7) * uBeat.y;
      col.rgb = mix(col.rgb, mix(uBeatCol, vec3(1.0), 0.35), v);
      col.a = max(col.a, v);
    }
  } else {
    // Loan Da: vong quanh dich va cung diem yeu
    float l = length(p);
    float a = atan(p.y, p.x);
    float outer = step(abs(l - 1.0), px * 1.2) * step(0.4, fract(a * 4.0 + uTime * 0.4));
    col = vec4(1.0, 0.86, 0.5, outer * 0.5);
    float da = abs(wrapA(a - uWeak.x));
    float arc = step(da, uWeak.y) * step(uWeak.z, l) * step(l, uWeak.z + 0.46);
    float rim = arc * max(step(abs(da - uWeak.y) * l, px * 1.5), max(step(abs(l - uWeak.z), px * 1.4), step(abs(l - uWeak.z - 0.46), px * 1.4)));
    float chev = step(0.5, fract(l * 7.0 + uTime * 1.6));
    float v = max(rim, arc * (0.26 + 0.2 * chev + 0.4 * uWeak.w));
    col.rgb = mix(col.rgb, mix(vec3(1.0, 0.72, 0.2), vec3(1.0, 1.0, 0.9), max(rim * 0.5, uWeak.w)), v);
    col.a = max(col.a, v * 0.85);
  }

  // chan nguoi choi: vong hoi luot
  vec2 hd = p - uHero.xy;
  float hl = length(hd);
  float hang = fract(atan(hd.x, hd.y) / 6.2831853 + 0.5);
  float foot = step(abs(hl - 0.095), px * 1.05);
  float ready = step(hang, uHero.z);
  vec3 fc = uHero.w > 0.5 ? vec3(0.55, 0.95, 1.0) : mix(vec3(0.5, 0.55, 0.6), vec3(1.0, 0.95, 0.75), ready);
  col.rgb = mix(col.rgb, fc, foot);
  col.a = max(col.a, foot * (0.35 + 0.6 * ready));
  float fill = step(hl, 0.08) * step(by, 0.22 + 0.4 * uHero.w);
  col.rgb = mix(col.rgb, fc, fill);
  col.a = max(col.a, fill * 0.5);

  col.a *= uAlpha;
  if (col.a < 0.02) discard;
  gl_FragColor = col;
  #include <colorspace_fragment>
}`;

const STRIP_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STRIP_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uA, uTime, uLen;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 7351.3); }
void main() {
  vec2 c = floor(vec2(vUv.x * uLen * 10.0 - uTime * 26.0, vUv.y * 12.0));
  float y = abs(floor(vUv.y * 12.0) + 0.5 - 6.0) / 6.0;
  float n = h(vec2(c.x, floor(c.y * 0.5)));
  float core = step(y, 0.28 + 0.14 * n);
  float body = step(y, 0.55 + 0.4 * n);
  float v = max(core, body * 0.6);
  if (v < 0.05) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.97, 0.92), core * 0.8), v * uA);
  #include <colorspace_fragment>
}`;
const WALL_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uA, uTime, uLen;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 7351.3); }
void main() {
  vec2 c = floor(vec2(vUv.x * uLen * 9.0, vUv.y * 12.0 - uTime * 7.0));
  float col = h(vec2(c.x, 3.0));
  float top = 0.62 + 0.36 * h(vec2(c.x, floor(uTime * 8.0)));
  float v = step(vUv.y, top) * (0.4 + 0.35 * step(0.5, h(c)) + 0.45 * step(vUv.y, 0.16) + 0.25 * step(0.8, col));
  v = max(v, step(abs(vUv.y - top), 0.05));
  if (v < 0.05) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.95, 0.88), step(vUv.y, 0.1) * 0.6 + step(abs(vUv.y - top), 0.05) * 0.4), v * uA);
  #include <colorspace_fragment>
}`;

interface Fx { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; color: THREE.Color; u: Record<string, { value: unknown }> }

export interface FieldContext {
  calm: boolean;
  /** màu hệ của địch */
  color: number;
  /** chỗ địch đang đứng (thế giới) và chiều cao */
  foeX: number; foeY: number; foeZ: number;
  foeH: number;
  /** nước dâng ngập sân: vẽ vùng nguy hiểm đè lên mặt nước để luôn đọc được */
  flooded: boolean;
}

const COLOR = { parry: 0xff8a2a, move: 0xff3a34, jump: 0x46a8ff, special: 0xc65bff, safe: 0xff3a34 } as const;

/** Màu của một hiểm hoạ theo cách trả lời. */
export function hazardColor(h: LiveHazard): number {
  if (h.special || h.answers === ANSWER_BIT.counter) return COLOR.special;
  if (h.kind === K.safe_zone) return COLOR.safe;
  if (h.answers & ANSWER_BIT.jump) return COLOR.jump;
  return h.answers & ANSWER_BIT.parry ? COLOR.parry : COLOR.move;
}

export class RealtimeField {
  readonly group = new THREE.Group();
  /** 0..1: sân đang hiện bao nhiêu */
  shown = 0;
  private readonly floor: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly strips: Fx[] = [];
  private readonly walls: Fx[] = [];
  private readonly rings: Fx[] = [];
  private readonly bullets: THREE.Sprite[] = [];
  private readonly weakMark: THREE.Sprite;
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly ua = Array.from({ length: MAX_HAZARD }, () => new THREE.Vector4());
  private readonly ub = Array.from({ length: MAX_HAZARD }, () => new THREE.Vector4());
  private readonly uc = Array.from({ length: MAX_HAZARD }, () => new THREE.Vector4());
  private readonly ucol = Array.from({ length: MAX_HAZARD }, () => new THREE.Color());
  private readonly p = { x: 0, z: 0 };
  private readonly q = { x: 0, z: 0 };
  private readonly mtx = new THREE.Matrix4();
  private nStrip = 0;
  private nWall = 0;
  private nRing = 0;
  private nBullet = 0;

  constructor(glint: THREE.Texture) {
    const plane = this.geo(new THREE.PlaneGeometry(EDGE * 2, EDGE * 2));
    plane.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: this.ua }, uB: { value: this.ub }, uC: { value: this.uc }, uCol: { value: this.ucol }, uCount: { value: 0 }, uMode: { value: 0 },
        uTime: { value: 0 }, uAlpha: { value: 0 }, uRes: { value: 52 }, uHero: { value: new THREE.Vector4() }, uBeat: { value: new THREE.Vector4() },
        uBeatCol: { value: new THREE.Color() }, uWeak: { value: new THREE.Vector4() },
      },
      vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, depthWrite: false, toneMapped: false,
    }));
    this.floor.matrixAutoUpdate = false;
    this.floor.frustumCulled = false;
    this.floor.renderOrder = 1.5;
    this.floor.visible = false;
    this.group.add(this.floor);

    const cross = this.geo(new THREE.BufferGeometry());
    cross.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -.5, 0, 1, -.5, 0, 1, .5, 0, 0, .5, 0, 0, 0, -.5, 1, 0, -.5, 1, 0, .5, 0, 0, .5]), 3));
    cross.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]), 2));
    cross.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    for (let i = 0; i < MAX_STRIP; i++) this.strips.push(this.fx(cross, STRIP_FRAG, true));
    const wall = this.geo(new THREE.PlaneGeometry(1, 1));
    wall.translate(0, 0.5, 0);
    for (let i = 0; i < MAX_WALL; i++) this.walls.push(this.fx(wall, WALL_FRAG, false));
    const ring = this.geo(new THREE.CylinderGeometry(1, 1, 1, 44, 1, true));
    ring.translate(0, 0.5, 0);
    for (let i = 0; i < MAX_RING; i++) this.rings.push(this.fx(ring, WALL_FRAG, false));
    for (let i = 0; i < MAX_BULLET; i++) {
      const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: glint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      b.visible = false;
      b.renderOrder = 4;
      this.bullets.push(b);
      this.group.add(b);
    }
    this.weakMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glint, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, color: 0xffc84a }));
    this.weakMark.visible = false;
    this.weakMark.renderOrder = 6;
    this.group.add(this.weakMark);
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T { this.geos.push(g); return g; }

  private fx(geo: THREE.BufferGeometry, frag: string, add: boolean): Fx {
    const color = new THREE.Color();
    const u = { uColor: { value: color }, uA: { value: 1 }, uTime: { value: 0 }, uLen: { value: 1 } };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: u, vertexShader: STRIP_VERT, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
    }));
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    this.group.add(mesh);
    return { mesh, color, u };
  }

  update(now: number, dt: number, run: RealtimeDefense | AssaultRunner | undefined, ctx: FieldContext): void {
    this.shown += ((run ? 1 : 0) - this.shown) * Math.min(1, dt * (run ? 9 : 7));
    if (!run && this.shown < 0.02) this.shown = 0;
    const fu = this.floor.material.uniforms;
    this.floor.visible = this.shown > 0.02;
    fu.uAlpha.value = this.shown;
    fu.uTime.value = (now / 1000) % 600;
    this.nStrip = this.nWall = this.nRing = this.nBullet = 0;
    this.weakMark.visible = false;
    if (run) {
      this.place(run.frame);
      this.floor.renderOrder = ctx.flooded ? 4.2 : 1.5;
      this.floor.material.depthTest = !ctx.flooded;
      if (run.mode === 'defense') this.defense(now, run, ctx);
      else this.assault(now, run, ctx);
      const hero = fu.uHero.value as THREE.Vector4;
      hero.set(run.core.x, run.core.z, run.core.dashReady, run.core.invulnerable ? 1 : 0);
    } else fu.uCount.value = 0;
    for (let i = this.nStrip; i < MAX_STRIP; i++) this.strips[i].mesh.visible = false;
    for (let i = this.nWall; i < MAX_WALL; i++) this.walls[i].mesh.visible = false;
    for (let i = this.nRing; i < MAX_RING; i++) this.rings[i].mesh.visible = false;
    for (let i = this.nBullet; i < MAX_BULLET; i++) this.bullets[i].visible = false;
  }

  private place(f: FieldFrame): void {
    this.mtx.set(
      f.rx * f.s, 0, -f.ax * f.s, f.ox,
      0, 1, 0, 0.045,
      f.rz * f.s, 0, -f.az * f.s, f.oz,
      0, 0, 0, 1,
    );
    this.floor.matrix.copy(this.mtx);
    this.floor.matrixWorldNeedsUpdate = true;
  }

  private defense(now: number, run: RealtimeDefense, ctx: FieldContext): void {
    const fu = this.floor.material.uniforms;
    fu.uMode.value = 0;
    const t = run.core.t;
    const f = run.frame;
    let n = 0;
    let next: LiveHazard | undefined;
    for (const h of run.core.hazards) {
      const soon = h.contactAt > -1e8 ? h.contactAt : h.t;
      if (!h.result && soon + 40 > t && t >= h.warnAt && (!next || h.t < next.t)) next = h;
      if (t < h.warnAt || !h.locked || n >= MAX_HAZARD) continue;
      // tan sau khi đánh xong
      const after = t - h.to;
      if (after > 170) continue;
      const active = t >= h.from && t <= h.to;
      const fade = after > 0 ? 1 - after / 170 : Math.min(1, (t - h.warnAt) / 110);
      const col = hazardColor(h);
      const k = Math.max(0, Math.min(1, (t - h.warnAt) / Math.max(1, h.from - h.warnAt)));
      // đòn đi lại vẽ bằng khối đứng, sàn chỉ còn vệt
      const a = this.ua[n], b = this.ub[n], c = this.uc[n];
      const travel = hazardTravel(h, t);
      if (h.kind === K.projectile) { if (t < h.from) this.lanes(h, f, col, fade, now); else this.shots(h, f, t, col, fade, now, ctx); continue; }
      a.set(h.kind, h.cx, h.cz, h.kind === K.sweep || h.kind === K.beam ? hazardAngle(h, Math.max(h.from, t)) : h.la);
      b.set(h.kind === K.sweep ? h.a0 : h.r, h.w, h.n, h.kind === K.sweep ? h.a1 : h.kind === K.shockwave ? Math.max(0.02, travel) : h.kind === K.wall ? travel : h.spin);
      c.set(k, fade * (h.kind === K.all ? 0.55 : 1), active ? 1 : 0, h.x);
      this.ucol[n].setHex(col);
      n++;
      if (h.kind === K.wall) this.wall(h, f, travel, fade, now, ctx);
      else if (h.kind === K.shockwave && active && travel > 0.1) this.ring(h, f, travel, fade, now, ctx);
      else if ((h.kind === K.beam && active) || (h.kind === K.sweep && t >= h.from - 260)) this.arm(h, f, hazardAngle(h, Math.max(h.from, t)), active ? fade : fade * 0.3, now, ctx);
    }
    fu.uCount.value = n;
    // vòng canh nhịp: khép về chân đúng lúc đòn tới
    const beat = fu.uBeat.value as THREE.Vector4;
    if (next) {
      const span = Math.max(260, next.t - next.warnAt);
      beat.set(Math.max(0, Math.min(1, 1 - (next.t - t) / Math.min(620, span))), next.t - t < 640 ? 1 : 0, 0, 0);
      (fu.uBeatCol.value as THREE.Color).setHex(hazardColor(next));
    } else beat.y = 0;
  }

  private strip(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number, color: number, alpha: number, now: number): void {
    if (this.nStrip >= MAX_STRIP) return;
    const s = this.strips[this.nStrip++];
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) { this.nStrip--; return; }
    s.mesh.visible = true;
    s.mesh.position.set(x0, y0, z0);
    s.mesh.rotation.set(0, Math.atan2(-dz, dx), 0);
    s.mesh.rotateZ(Math.atan2(dy, Math.hypot(dx, dz)));
    s.mesh.scale.set(len, thick, thick);
    s.color.setHex(color);
    s.u.uA.value = alpha;
    s.u.uTime.value = (now / 1000) % 100;
    s.u.uLen.value = len;
  }

  /** Tia hoặc tay quét: từ thân địch tới mép sân, rồi xuyên sân. */
  private arm(h: LiveHazard, f: FieldFrame, angle: number, alpha: number, now: number, ctx: FieldContext): void {
    const c = Math.cos(angle), s = Math.sin(angle);
    let t0 = 0;
    const outside = h.cz < -1;
    if (outside && s > 0.05) t0 = (-1 - h.cz) / s;
    const t1 = t0 + 2.9;
    fieldToWorld(f, h.cx + c * t0, h.cz + s * t0, this.p);
    fieldToWorld(f, h.cx + c * t1, h.cz + s * t1, this.q);
    const thick = Math.max(0.35, h.w * f.s * 0.9);
    this.strip(this.p.x, 0.55, this.p.z, this.q.x, 0.35, this.q.z, thick, ctx.color, alpha, now);
    if (outside) this.strip(ctx.foeX, ctx.foeY + ctx.foeH * 0.5, ctx.foeZ, this.p.x, 0.55, this.p.z, thick * 0.8, ctx.color, alpha * 0.85, now);
  }

  private wall(h: LiveHazard, f: FieldFrame, travel: number, fade: number, now: number, ctx: FieldContext): void {
    const c = Math.cos(h.la), s = Math.sin(h.la);
    const W = 1.15;
    const gap = h.r > 0;
    for (let part = 0; part < (gap ? 2 : 1); part++) {
      const u0 = gap && part === 1 ? Math.min(W, h.x + h.r) : -W;
      const u1 = gap && part === 0 ? Math.max(-W, h.x - h.r) : W;
      if (u1 - u0 < 0.04 || this.nWall >= MAX_WALL) continue;
      // dọc tường theo hướng (s, -c)
      fieldToWorld(f, c * travel + s * u0, s * travel - c * u0, this.p);
      fieldToWorld(f, c * travel + s * u1, s * travel - c * u1, this.q);
      const w = this.walls[this.nWall++];
      const dx = this.q.x - this.p.x, dz = this.q.z - this.p.z;
      const len = Math.hypot(dx, dz);
      w.mesh.visible = true;
      w.mesh.position.set((this.p.x + this.q.x) / 2, 0.02, (this.p.z + this.q.z) / 2);
      w.mesh.rotation.y = Math.atan2(-dz, dx);
      const high = h.answers & ANSWER_BIT.jump ? 0.75 : 1.7;
      w.mesh.scale.set(len, high, 1);
      w.color.setHex(ctx.color);
      w.u.uA.value = 0.82 * fade * Math.min(1, Math.max(0, (1.6 - Math.abs(travel)) * 4));
      w.u.uTime.value = (now / 1000) % 100;
      w.u.uLen.value = len;
    }
  }

  private ring(h: LiveHazard, f: FieldFrame, travel: number, fade: number, now: number, ctx: FieldContext): void {
    if (this.nRing >= MAX_RING) return;
    const r = this.rings[this.nRing++];
    fieldToWorld(f, h.cx, h.cz, this.p);
    // tâm sóng thẳng hàng với sân để vòng khớp đúng chỗ bị chấm
    r.mesh.visible = true;
    r.mesh.position.set(f.ox + f.rx * h.cx * f.s - f.ax * h.cz * f.s, 0.02, f.oz + f.rz * h.cx * f.s - f.az * h.cz * f.s);
    r.mesh.scale.set(travel * f.s, 0.6, travel * f.s);
    r.color.setHex(ctx.color);
    r.u.uA.value = 0.8 * fade;
    r.u.uTime.value = (now / 1000) % 100;
    r.u.uLen.value = travel * f.s * 5;
  }

  private shot(x: number, y: number, z: number, size: number, color: number, alpha: number, now: number): void {
    if (this.nBullet >= MAX_BULLET) return;
    const b = this.bullets[this.nBullet++];
    b.visible = true;
    b.position.set(x, y, z);
    b.scale.setScalar(size);
    b.material.color.setHex(color);
    b.material.opacity = alpha;
    b.material.rotation = now / 150;
  }

  /** Trước khi bắn: vệt ngắm. */
  private lanes(h: LiveHazard, f: FieldFrame, color: number, fade: number, now: number): void {
    for (let i = 0; i < h.n; i++) {
      const a = bulletAngle(h, i);
      for (let k = 0; k < 4; k++) {
        const d = ((k / 4 + (now / 900) % 0.25) * 2.6) + 0.2;
        fieldToWorld(f, h.cx + Math.cos(a) * d, h.cz + Math.sin(a) * d, this.p);
        this.shot(this.p.x, 0.16, this.p.z, 0.3, color, 0.5 * fade, now);
      }
    }
  }

  private shots(h: LiveHazard, f: FieldFrame, t: number, color: number, fade: number, now: number, ctx: FieldContext): void {
    const d = hazardTravel(h, t);
    for (let i = 0; i < h.n; i++) {
      const a = bulletAngle(h, i);
      const x = h.cx + Math.cos(a) * d, z = h.cz + Math.sin(a) * d;
      if (z > 1.3 || Math.abs(x) > 1.4) continue;
      fieldToWorld(f, x, z, this.p);
      const near = Math.max(0, Math.min(1, (z + 1.5) / 0.6));
      const y = (ctx.foeY + ctx.foeH * 0.5) * (1 - near) + 0.75 * near;
      const size = Math.max(0.55, h.r * f.s * 3.4);
      this.shot(this.p.x, y, this.p.z, size, ctx.color, fade, now);
      this.shot(this.p.x, y, this.p.z, size * 0.5, 0xffffff, fade, -now);
      // bóng đạn trên đất: chỗ bị chấm trúng thật
      this.shot(this.p.x, 0.1, this.p.z, h.r * f.s * 2, color, 0.75 * fade, 0);
    }
  }

  private assault(now: number, run: AssaultRunner, ctx: FieldContext): void {
    const fu = this.floor.material.uniforms;
    const c = run.core;
    fu.uMode.value = 1;
    fu.uCount.value = 0;
    const hit = Math.max(0, 1 - (now - run.lastPointsAt) / 160);
    (fu.uWeak.value as THREE.Vector4).set((c.weakA * Math.PI) / 180, (ASSAULT.WEAK_HALF * Math.PI) / 180, c.bodyR, hit);
    const a = (c.weakA * Math.PI) / 180;
    fieldToWorld(run.frame, Math.cos(a) * c.bodyR * 0.8, Math.sin(a) * c.bodyR * 0.8, this.p);
    this.weakMark.visible = run.sim > -400 && !c.done;
    this.weakMark.position.set(this.p.x, ctx.foeH * 0.45 + Math.sin(now / 160) * 0.08, this.p.z);
    const s = ctx.calm ? 0.9 : 0.8 + 0.2 * Math.sin(now / 110) + hit * 0.7;
    this.weakMark.scale.setScalar(s);
    this.weakMark.material.rotation = ctx.calm ? 0 : now / 420;
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    this.floor.material.dispose();
    for (const list of [this.strips, this.walls, this.rings]) for (const x of list) x.mesh.material.dispose();
    for (const b of this.bullets) b.material.dispose();
    this.weakMark.material.dispose();
  }
}

