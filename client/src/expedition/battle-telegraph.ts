/**
 * Đường báo đòn của địch vẽ trên mặt đất:
 *  - vòng ngắm dưới chân mỗi Anh Hùng bị nhắm, vòng trong khép lại chạm vòng ngoài đúng nhịp trúng đòn;
 *  - dải mũi tên chạy từ địch tới mục tiêu (đòn cận chiến), hoặc vệt đứt (đòn bắn);
 *  - nhịp Tuyệt Kỹ (chỉ W phản được) đổi sang tím và thêm vành răng cưa.
 */

import * as THREE from 'three';
import type { BattleVisualState } from './battleRenderer';
import type { BattleSessionState, CombatantRuntime } from './shared';

const MAX = 4;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const RING = /* glsl */ `
uniform float uK, uA, uTime, uSpecial;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = (floor(vUv * 64.0) + 0.5) / 64.0 * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  float outer = step(abs(r - 0.82), 0.045) * step(0.12, abs(fract(a / 6.2832 * 8.0 + uTime * 0.12) - 0.5));
  float teeth = uSpecial * step(0.86, r) * step(r, 0.98) * step(0.5, fract(a / 6.2832 * 20.0 - uTime * 0.25));
  // vòng khép từ ngoài vào, chạm vòng 0.82 đúng nhịp rồi nhấn xuống
  float rr = mix(1.0, 0.3, clamp(1.0 - uK, 0.0, 1.0));
  float close = step(abs(r - mix(0.3, 0.82, uK)), 0.04 + 0.02 * step(0.8, uK));
  float checker = step(0.5, fract((floor(vUv.x * 64.0) + floor(vUv.y * 64.0)) * 0.5));
  float fill = step(r, mix(0.3, 0.82, uK)) * checker * (0.28 + 0.3 * uK);
  float v = max(max(outer, teeth), max(close, fill));
  if (v < 0.05 || rr < 0.0) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.95, 0.8), close * step(0.72, uK)), v * uA);
  #include <colorspace_fragment>
}`;

const LANE = /* glsl */ `
uniform float uK, uA, uTime, uDash;
uniform vec3 uColor;
uniform float uLen;
varying vec2 vUv;
void main() {
  vec2 c = floor(vec2(vUv.x * uLen * 12.0, vUv.y * 10.0));
  float y = abs(c.y + 0.5 - 5.0) / 5.0;
  float x = c.x / 12.0;
  float chev = step(0.5, fract(x * 1.1 - y * 0.42 - uTime * 1.7));
  float edge = step(0.8, y);
  float head = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
  float v = mix(chev * (0.5 - 0.25 * y) + edge * 0.55, step(y, 0.35) * step(0.5, fract(x * 1.6 - uTime * 2.2)) * 0.7, uDash);
  v *= head * step(vUv.x, 0.25 + uK * 1.2);
  if (v < 0.04) discard;
  gl_FragColor = vec4(uColor, v * uA);
  #include <colorspace_fragment>
}`;

interface Mark { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }

export class TelegraphLayer {
  readonly group = new THREE.Group();
  private readonly rings: Mark[] = [];
  private readonly lanes: Mark[] = [];
  private readonly ringGeo = new THREE.PlaneGeometry(1, 1);
  private readonly laneGeo = new THREE.PlaneGeometry(1, 1);
  private readonly warm = new THREE.Color(0xff6a3c);
  private readonly special = new THREE.Color(0xd46bff);

  constructor() {
    this.ringGeo.rotateX(-Math.PI / 2);
    this.laneGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX; i++) {
      this.rings.push(this.make(this.ringGeo, RING, { uSpecial: { value: 0 } }));
      this.lanes.push(this.make(this.laneGeo, LANE, { uDash: { value: 0 }, uLen: { value: 1 } }));
    }
  }

  private make(geo: THREE.BufferGeometry, frag: string, extra: Record<string, { value: unknown }>): Mark {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 }, uA: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color() }, ...extra },
      vertexShader: VERT, fragmentShader: frag, transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    this.group.add(mesh);
    return { mesh, mat };
  }

  update(now: number, vis: BattleVisualState, attacker: CombatantRuntime | undefined, units: ReadonlyMap<string, { pos: THREE.Vector3; size: number }>, session: BattleSessionState): void {
    const m = vis.motion;
    let used = 0;
    if (m && attacker?.side === 'enemy' && attacker.alive) {
      const last = m.startMs + m.beats[m.beats.length - 1];
      const from = units.get(m.actorUid);
      if (now < last + 60 && from) {
        let beat = m.beats.length - 1;
        for (let i = 0; i < m.beats.length; i++) if (now < m.startMs + m.beats[i] + 50) { beat = i; break; }
        const at = m.startMs + m.beats[beat];
        const prev = beat ? m.startMs + m.beats[beat - 1] : m.startMs - 360;
        const k = Math.max(0, Math.min(1, (now - prev) / Math.max(120, at - prev)));
        const intent = session.enemyIntent;
        const isSpecial = intent?.actorUid === m.actorUid && intent.move.specialFrom !== undefined && beat >= intent.move.specialFrom;
        const enter = Math.max(0, Math.min(1, (now - m.startMs + 360) / 260));
        for (const uid of m.targetUids) {
          const to = units.get(uid);
          if (!to || used >= MAX) continue;
          const ring = this.rings[used];
          const lane = this.lanes[used];
          used++;
          const size = Math.max(2.1, to.size * 0.62);
          ring.mesh.visible = true;
          ring.mesh.position.set(to.pos.x, 0.05, to.pos.z);
          ring.mesh.scale.set(size, 1, size);
          ring.mat.uniforms.uK.value = k;
          ring.mat.uniforms.uA.value = 0.95 * enter;
          ring.mat.uniforms.uTime.value = now / 1000 % 600;
          ring.mat.uniforms.uSpecial.value = isSpecial ? 1 : 0;
          (ring.mat.uniforms.uColor.value as THREE.Color).copy(isSpecial ? this.special : this.warm);
          // dải đường: mờ dần khi địch đã áp sát
          const dx = to.pos.x - from.pos.x;
          const dz = to.pos.z - from.pos.z;
          const len = Math.hypot(dx, dz);
          const a = (len > 2.6 ? 1 : 0) * enter * (now < m.startMs + m.beats[0] - 60 || !m.melee ? 0.75 : 0.25);
          lane.mesh.visible = a > 0.02;
          if (lane.mesh.visible) {
            lane.mesh.position.set(from.pos.x + dx / 2, 0.042, from.pos.z + dz / 2);
            lane.mesh.rotation.y = Math.atan2(-dz, dx);
            lane.mesh.scale.set(len, 1, m.melee ? 0.95 : 0.6);
            lane.mat.uniforms.uA.value = a;
            lane.mat.uniforms.uK.value = enter;
            lane.mat.uniforms.uTime.value = now / 1000 % 600;
            lane.mat.uniforms.uDash.value = m.melee ? 0 : 1;
            lane.mat.uniforms.uLen.value = len;
            (lane.mat.uniforms.uColor.value as THREE.Color).copy(isSpecial ? this.special : this.warm);
          }
        }
      }
    }
    for (let i = used; i < MAX; i++) { this.rings[i].mesh.visible = false; this.lanes[i].mesh.visible = false; }
  }

  dispose(): void {
    this.ringGeo.dispose();
    this.laneGeo.dispose();
    for (const m of [...this.rings, ...this.lanes]) m.mat.dispose();
  }
}
