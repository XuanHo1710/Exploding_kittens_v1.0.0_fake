/**
 * Dựng và chạy sân đấu: mặt đất có gò, ánh sáng theo vùng, đạo cụ lay động, hạt môi trường chạy trên GPU,
 * mặt nước dâng, tia nắng, cực quang, trăng, màn tơ, biển mây… Không khí trượt mềm theo pha của Trùm và `session.arena`.
 */

import * as THREE from 'three';
import { ParticlePool, SHAPE } from './battle-gpu-fx';
import { arenaSpecOf, type ArenaSpec, type FieldSpec, type Mood } from './battle-arena-spec';
import type { BattleSessionState } from './shared';
import type { ArenaPropAtlas } from './store';

export interface ArenaImages { ground: HTMLImageElement; floor: HTMLImageElement; panorama: HTMLImageElement; props: HTMLImageElement; atlas: ArenaPropAtlas }

const MAX_LIGHTS = 6;
const DYN = 2;

const NOISE = /* glsl */ `
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bayer(vec2 c) {
  vec2 p = mod(floor(c), 4.0);
  float v = mod(p.x * 2.0 + p.y * 3.0 + p.x * p.y, 4.0) * 4.0 + mod(p.x + p.y * 2.0, 4.0);
  return (v + 0.5) / 16.0 - 0.5;
}
`;

const GROUND_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GROUND_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap, uFloor;
uniform float uTime, uGlow, uStorm, uFogNear, uFogFar, uCalm;
uniform vec3 uTint, uFog, uKeyDir, uKeyColor, uAccent;
uniform vec4 uL[${MAX_LIGHTS + DYN}];
uniform vec3 uLC[${MAX_LIGHTS + DYN}];
varying vec3 vW;
varying vec3 vN;
${NOISE}
void main() {
  vec2 w = vW.xz;
  vec2 px = floor(w / 0.085);       // ô pixel của mặt đất
  vec2 q = (px + 0.5) * 0.085;
  float by = bayer(px);
  float r = length((w - vec2(-0.3, -0.6)) * vec2(1.0, 1.06));
  float T = uTime * uCalm;
#if STYLE == 6
  float rim = 15.2 + vnoise(vec2(atan(q.y, q.x) * 5.0, 2.0)) * 1.8;
  if (length(q + vec2(0.0, 1.2)) > rim) discard;
#endif
  vec3 base = texture2D(uMap, w / 6.0).rgb;
#if STYLE == 1
  base = mix(base, texture2D(uMap, w / 6.0, 4.0).rgb, 0.5);
#endif
  vec2 w2 = vec2(0.8 * w.x + 0.6 * w.y, -0.6 * w.x + 0.8 * w.y) / 9.4;
  base = mix(base, texture2D(uMap, w2).rgb, step(0.52, vnoise(q * 0.21 + 3.0) + by * 0.35));
  vec2 fuv = (w - vec2(-0.3, -0.6)) / 19.0;
  vec4 fl = texture2D(uFloor, vec2(fuv.x + 0.5, 0.5 - fuv.y));
  float onFloor = step(abs(fuv.x), 0.5) * step(abs(fuv.y), 0.5) * step(0.5, fl.a);
  base = mix(base, fl.rgb, onFloor);
  // mảng đậm nhạt lớn để nền không phẳng
  float m = vnoise(q * 0.17) * 0.6 + vnoise(q * 0.55 + 9.0) * 0.4;
  m = floor((m + by * 0.16) * 5.0) / 5.0;
  base *= 0.74 + 0.48 * m;
  // sườn gò hứng sáng
  float ndl = dot(normalize(vN), uKeyDir);
  base *= mix(0.62, 1.16, floor(clamp(ndl * 1.15 + by * 0.12, 0.0, 1.0) * 5.0) / 5.0);
  // bóng mây / tán lá trôi
  float c = vnoise(q * 0.16 + vec2(T * 0.07, T * 0.03)) * 0.65 + vnoise(q * 0.6 - vec2(T * 0.05, 0.0)) * 0.35;
  float shade = step(0.53, c + by * 0.07);
  vec3 lit = vec3(1.0);
#if STYLE == 0
  base *= mix(1.0, 0.74, shade * (1.0 - uStorm * 0.5));
  float fleck = step(0.66, vnoise(q * 1.1 + vec2(T * 0.12, -T * 0.05))) * step(c, 0.47);
  base += vec3(0.16, 0.13, 0.04) * fleck * uGlow;
  float gust = sin(q.x * 0.55 + q.y * 0.28 - T * (1.3 + uStorm * 2.0) + vnoise(q * 0.3) * 4.0);
  base += vec3(0.03, 0.045, 0.02) * step(0.82, gust) * (1.0 - onFloor);
#elif STYLE == 1
  base *= mix(1.0, 0.82, shade);
  float sp = h2(px);
  base += vec3(0.5, 0.6, 0.7) * step(0.9965, sp) * step(0.2, sin(T * 2.0 + sp * 900.0));
  float drift = fract(q.y * 0.35 + vnoise(q * 0.4) * 1.4 - q.x * 0.03);
  base *= 0.93 + 0.12 * step(0.6, drift);
  float sweep = vnoise(vec2(q.x * 0.35 - T * (2.0 + uStorm * 5.0), q.y * 1.6));
  base += vec3(0.16, 0.18, 0.2) * step(0.8 - uStorm * 0.16, sweep);
  base += vec3(0.02, 0.09, 0.1) * step(0.62, vnoise(q * 0.4 + T * 0.1)) * uGlow;
#elif STYLE == 2
  float rip = sin(q.x * 1.5 + q.y * 3.4 + vnoise(q * 0.5) * 5.0);
  base *= 0.9 + 0.16 * step(0.25, rip) * (1.0 - onFloor);
  base *= mix(1.0, 0.86, shade);
  float blow = vnoise(vec2(q.x * 0.28 - T * (2.4 + uStorm * 4.0), q.y * 2.2));
  base += vec3(0.2, 0.15, 0.07) * step(0.8 - uStorm * 0.2, blow);
  float hour = step(abs(length(q - vec2(3.6, -3.6)) - 3.6), 0.05) + step(0.965, abs(cos(atan(q.y + 3.6, q.x - 3.6) * 6.0))) * step(3.1, length(q - vec2(3.6, -3.6))) * step(length(q - vec2(3.6, -3.6)), 3.45);
  base += uAccent * clamp(hour, 0.0, 1.0) * 0.5 * smoothstep(0.55, 0.95, uGlow);
#elif STYLE == 3
  vec2 cu = q * 0.8;
  float ca = abs(vnoise(cu + vec2(T * 0.35, T * 0.2)) - vnoise(cu * 1.15 + vec2(-T * 0.28, T * 0.24)));
  float cb = abs(vnoise(cu * 2.3 + vec2(-T * 0.3, T * 0.4)) - vnoise(cu * 2.1 + vec2(T * 0.34, 0.0)));
  float far = smoothstep(3.0, 9.0, length(w - cameraPosition.xz));
  base += vec3(0.03, 0.12, 0.13) * step(ca, 0.03) * (0.35 + uGlow * 0.5) * (0.35 + 0.65 * far);
  base += vec3(0.02, 0.08, 0.09) * step(cb, 0.05) * (0.3 + uGlow * 0.5);
  base *= mix(1.0, 0.86, shade);
#elif STYLE == 4
  float cr = abs(vnoise(q * 0.42 + 5.0) * 0.7 + vnoise(q * 1.3) * 0.3 - 0.5);
  float flow = 0.6 + 0.4 * sin(T * 1.1 + vnoise(q * 0.6) * 7.0);
  float wLine = (0.012 + 0.02 * uGlow) * smoothstep(4.5, 11.0, r) + 0.01 * uGlow;
  float lava = step(cr, wLine + by * 0.006);
  float lavaRim = step(cr, wLine * 2.1);
  base *= 1.0 - 0.45 * lavaRim;
  base = mix(base, mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.66, 0.16), step(cr, wLine * 0.45)) * (0.75 + 0.6 * flow), lava);
  base += vec3(0.30, 0.06, 0.01) * smoothstep(0.07, 0.0, cr) * uGlow * smoothstep(5.0, 12.0, r);
  base *= mix(1.0, 0.86, shade);
#elif STYLE == 5
  float pool = 1.0 - smoothstep(2.0, 9.5, length(q - vec2(1.0, -1.5)));
  base += vec3(0.07, 0.075, 0.14) * floor((pool + by * 0.2) * 4.0) / 4.0 * (0.6 + uGlow * 0.5);
  float ang = atan(q.y + 1.0, q.x - 2.0);
  float rr = length(q - vec2(2.0, -1.0));
  float web = step(0.988, abs(cos(ang * 7.0))) + step(0.955, fract((rr + 0.35 * abs(sin(ang * 7.0))) * 0.42));
  base += uAccent * clamp(web, 0.0, 1.0) * 0.18 * uGlow * (0.6 + 0.4 * sin(T * 0.8 + rr));
  base *= mix(1.0, 0.8, shade);
#else
  float a2 = atan(q.y + 0.6, q.x + 0.3);
  float runes = step(abs(r - 8.9), 0.07) + step(abs(r - 6.2), 0.05) + step(0.975, abs(cos(a2 * 8.0))) * step(6.3, r) * step(r, 8.8);
  float pulse = 0.55 + 0.45 * sin(T * 1.2 - r * 0.7);
  base += uAccent * clamp(runes, 0.0, 1.0) * (0.25 + 0.6 * uGlow) * pulse;
  float st = h2(px);
  base += vec3(0.5, 0.45, 0.6) * step(0.9972, st) * step(0.0, sin(T * 1.6 + st * 700.0));
  base += (0.5 + 0.5 * cos(vec3(0.0, 2.0, 4.0) + q.x * 0.35 + T * 0.4)) * 0.07 * uGlow * step(0.5, vnoise(q * 0.5 + T * 0.1));
  base *= mix(1.0, 0.86, shade);
#endif
  for (int i = 0; i < ${MAX_LIGHTS + DYN}; i++) {
    float d = length(q - uL[i].xy);
    float f = clamp(1.0 - d / max(uL[i].z, 0.001), 0.0, 1.0);
    f = floor((f * f + by * 0.12) * 6.0) / 6.0;
    lit += uLC[i] * max(f, 0.0) * uL[i].w;
  }
  // rìa sân sẫm lại để mắt dồn vào giữa
  lit *= 1.0 - 0.22 * floor(smoothstep(7.5, 17.0, r) * 4.0 + by) / 4.0;
  vec3 col = base * uTint * lit * mix(vec3(1.0), uKeyColor, 0.22);
  float d = length(vW - cameraPosition);
  float f = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  f = floor((f + by * 0.06) * 14.0) / 14.0;
  gl_FragColor = vec4(mix(col, uFog, clamp(f, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}`;

const PROP_VERT = /* glsl */ `
attribute vec4 aPos;   // x, y, z, lay động
attribute vec4 aSize;  // rộng, cao, pha, nổi
attribute vec4 aUv;
uniform float uTime, uWind, uCalm;
varying vec2 vUv;
varying vec3 vW;
varying float vUp;
void main() {
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  float up = position.y;
  float T = uTime * uCalm;
  float bend = sin(T * (1.3 + aSize.z) + aPos.x * 0.7 + aPos.z * 0.4) * 0.6 + sin(T * 2.9 + aPos.x) * 0.25;
  bend = floor(bend * 6.0 + 0.5) / 6.0;   // nhịp giật nhẹ kiểu pixel
  vec3 w = aPos.xyz + right * (position.x * aSize.x + bend * aPos.w * up * up * (0.6 + uWind)) + vec3(0.0, up * aSize.y, 0.0);
  w.y += aSize.w * sin(T * 0.6 + aSize.z * 9.0) * 0.5;
  vW = w;
  vUp = up;
  vUv = aUv.xy + vec2(position.x + 0.5, up) * aUv.zw;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const PROP_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uAmbient, uFog;
uniform float uFogNear, uFogFar;
uniform vec4 uL[${MAX_LIGHTS + DYN}];
uniform vec3 uLC[${MAX_LIGHTS + DYN}];
varying vec2 vUv;
varying vec3 vW;
varying float vUp;
void main() {
  vec4 s = texture2D(uMap, vUv);
  if (s.a < 0.5) discard;
  vec3 lit = uAmbient;
  for (int i = 0; i < ${MAX_LIGHTS + DYN}; i++) {
    float f = clamp(1.0 - length(vW.xz - uL[i].xy) / max(uL[i].z, 0.001), 0.0, 1.0);
    lit += uLC[i] * floor(f * f * 6.0) / 6.0 * uL[i].w * (1.0 - vUp * 0.45);
  }
  lit *= 0.8 + 0.28 * vUp;   // chân vật thể tối hơn
  float d = length(vW - cameraPosition);
  float f = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  f = floor(f * 14.0) / 14.0;
  gl_FragColor = vec4(mix(s.rgb * lit, uFog, f), 1.0);
  #include <colorspace_fragment>
}`;

const FIELD_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uSize, uSway, uWobble, uStretch, uSpin, uOpacity, uTwinkle, uHeight;
uniform vec3 uDrift;
uniform vec2 uCell;
varying vec2 vUv;
varying float vA;
void main() {
  vec3 box = vec3(46.0, uHeight, 36.0);
  float speed = 0.6 + aSeed.w * 0.8;
  vec3 p = fract(aSeed.xyz + uDrift * uTime * speed / box) * box - vec3(23.0, 0.0, 24.0);
  float w = uTime * uWobble + aSeed.w * 40.0;
  p += vec3(sin(w), 0.4 * sin(w * 0.7), cos(w * 0.8)) * uSway;
  p.y = max(p.y, 0.05);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float size = uSize * (0.65 + aSeed.w * 0.7) * 0.5;
  vec2 q;
  if (uStretch > 0.0) {
    vec2 sv = (modelViewMatrix * vec4(uDrift, 0.0)).xy;
    float l = max(length(sv), 0.001);
    vec2 d = sv / l;
    q = d * position.x * size * (1.0 + uStretch * l * 3.0) + vec2(-d.y, d.x) * position.y * size;
  } else {
    float r = aSeed.w * 6.28 + sin(w) * uSpin;
    q = vec2(position.x * cos(r) - position.y * sin(r), position.x * sin(r) + position.y * cos(r)) * size;
  }
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
  vUv = (uCell + position.xy * vec2(0.5, -0.5) + 0.5) / vec2(8.0, 3.0);
  float tw = mix(1.0, 0.55 + 0.45 * sin(uTime * 1.6 + aSeed.w * 60.0), uTwinkle);
  vA = uOpacity * tw * smoothstep(1.6, 3.4, -mv.z);
}`;

const FIELD_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
varying vec2 vUv;
varying float vA;
void main() {
  vec4 s = texture2D(uMap, vUv);
  if (s.a < 0.5 || vA < 0.01) discard;
  gl_FragColor = vec4(uColor * s.r, vA);
  #include <colorspace_fragment>
}`;

/** Tấm ảo: tia nắng, cực quang, trăng, màn tơ, biển mây, mặt nước. */
const VEIL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vW;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const VEIL_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uPower, uSeed, uFogNear, uFogFar, uCalm;
uniform vec3 uColor, uColor2, uFog;
varying vec2 vUv;
varying vec3 vW;
${NOISE}
void main() {
  float T = uTime * uCalm;
#if VEIL == 0
  // tia nắng
  vec2 p = (floor(vUv * vec2(26.0, 70.0)) + 0.5) / vec2(26.0, 70.0);
  float s = vnoise(vec2(p.x * 5.0 + uSeed, T * 0.12)) * step(abs(p.x - 0.5), 0.46);
  float v = step(0.42, s) * (0.35 + 0.65 * p.y) * smoothstep(0.0, 0.25, p.y) * (1.0 - smoothstep(0.85, 1.0, p.y));
  v *= 0.75 + 0.25 * sin(T * 0.7 + uSeed * 5.0);
  if (v * uPower < 0.02) discard;
  gl_FragColor = vec4(uColor, floor(v * 5.0 + bayer(gl_FragCoord.xy * 0.5)) / 5.0 * uPower * 0.3);
#elif VEIL == 1
  // cực quang
  vec2 p = (floor(vUv * vec2(150.0, 46.0)) + 0.5) / vec2(150.0, 46.0);
  float n = vnoise(vec2(p.x * 9.0 + T * 0.25 + uSeed, 1.0));
  float b = 0.1 + 0.28 * vnoise(vec2(p.x * 4.0 - T * 0.14, uSeed));
  float h = 0.3 + 0.55 * n;
  float v = step(b, p.y) * (1.0 - smoothstep(b, b + h, p.y));
  v *= 0.45 + 0.55 * step(0.45, vnoise(vec2(p.x * 60.0 + T, uSeed)));
  v *= smoothstep(0.0, 0.1, p.x) * smoothstep(1.0, 0.9, p.x);
  if (v < 0.03) discard;
  gl_FragColor = vec4(mix(uColor, uColor2, clamp((p.y - b) * 1.8, 0.0, 1.0)), floor(v * 6.0) / 6.0 * uPower);
#elif VEIL == 2
  // trăng
  vec2 p = (floor(vUv * 60.0) + 0.5) / 60.0 * 2.0 - 1.0;
  float r = length(p);
  float cr = step(0.62, vnoise(p * 4.0 + 3.0));
  float disc = step(r, 0.62);
  vec3 c = mix(uColor, uColor * 0.78, cr);
  c = mix(c, uColor2, step(length(p - vec2(-0.3, 0.25)), uPower * 0.95 - 0.45) * disc);
  float halo = (1.0 - smoothstep(0.6, 1.0, r)) * (1.0 - disc);
  halo = floor(halo * 4.0 + bayer(floor(vUv * 60.0))) / 4.0;
  if (disc + halo < 0.02) discard;
  gl_FragColor = vec4(c, max(disc, halo * 0.32));
#elif VEIL == 3
  // màn tơ treo
  vec2 p = (floor(vUv * vec2(70.0, 80.0)) + 0.5) / vec2(70.0, 80.0);
  float sway = sin(T * 0.9 + p.y * 2.0 + uSeed) * 0.02 * (1.0 - p.y);
  float x = p.x + sway;
  float th = step(0.93, fract(x * 11.0 + uSeed)) + step(0.97, fract(x * 23.0 + uSeed * 2.0));
  float sag = step(abs(fract(p.y * 2.0 + 0.5 * abs(fract(x * 5.5) - 0.5)) - 0.5), 0.012) * step(0.62, vnoise(vec2(x * 5.0, uSeed)));
  float v = clamp(th + sag, 0.0, 1.0) * step(0.15 * vnoise(vec2(x * 20.0, 2.0)), p.y);
  float glint = step(0.95, fract(p.y * 2.0 - T * 0.35 + x * 7.0)) * th;
  if (v < 0.1) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), glint), (0.28 + 0.6 * glint) * uPower);
#elif VEIL == 4
  // biển mây
  vec2 q = floor(vW.xz / 0.28) * 0.28;
  float n = vnoise(q * 0.11 + vec2(T * 0.05, 0.0)) * 0.6 + vnoise(q * 0.33 - vec2(T * 0.04, T * 0.02)) * 0.4;
  float lv = floor(n * 6.0 + bayer(floor(vW.xz / 0.28))) / 6.0;
  vec3 c = mix(uColor, uColor2, lv);
  float d = length(vW - cameraPosition);
  float f = clamp((d - 30.0) / 60.0, 0.0, 1.0);
  gl_FragColor = vec4(mix(c, uFog, f), 1.0);
#elif VEIL == 6
  // mặt nước
  vec2 q = floor(vW.xz / 0.09) * 0.09;
  float a = vnoise(q * 0.7 + vec2(T * 0.5, T * 0.2)), b = vnoise(q * 1.1 + vec2(-T * 0.4, T * 0.5));
  float line = step(abs(a - b), 0.035);
  float deep = floor((a * 0.5 + b * 0.5) * 5.0) / 5.0;
  vec3 c = mix(uColor, uColor2, deep * 0.55) + vec3(0.55, 0.75, 0.75) * line;
  float d = length(vW - cameraPosition);
  float f = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  gl_FragColor = vec4(mix(c, uFog, f), (0.46 + line * 0.3 + f * 0.4) * step(0.001, uPower));
#else
  // sương thấp
  vec2 p = (floor(vUv * vec2(120.0, 20.0)) + 0.5) / vec2(120.0, 20.0);
  float n = vnoise(vec2(p.x * 8.0 + T * 0.16 + uSeed, p.y * 2.0)) * 0.6 + vnoise(vec2(p.x * 20.0 - T * 0.1, p.y * 4.0 + uSeed)) * 0.4;
  float v = n * (1.0 - p.y) * smoothstep(0.0, 0.12, p.x) * smoothstep(1.0, 0.88, p.x);
  v = floor(v * 7.0 + bayer(gl_FragCoord.xy * 0.5) * 0.9) / 7.0;
  if (v < 0.05) discard;
  gl_FragColor = vec4(uColor, v * 0.55 * uPower);
#endif
  #include <colorspace_fragment>
}`;

interface MoodNow { ambient: THREE.Color; ground: THREE.Color; sky: THREE.Color; fog: THREE.Color; fogNear: number; fogFar: number; storm: number; glow: number; shade: number; water: number }
const newMood = (): MoodNow => ({ ambient: new THREE.Color(1, 1, 1), ground: new THREE.Color(1, 1, 1), sky: new THREE.Color(1, 1, 1), fog: new THREE.Color(), fogNear: 20, fogFar: 60, storm: 0, glow: 0.4, shade: 0.3, water: 0 });

function setMood(out: MoodNow, m: Mood): void {
  out.ambient.setHex(m.ambient); out.ground.setHex(m.ground); out.sky.setHex(m.sky); out.fog.setHex(m.fog);
  out.fogNear = m.fogNear; out.fogFar = m.fogFar; out.storm = m.storm; out.glow = m.glow; out.shade = m.shade;
}

/** Màu nhấn chạy trên mặt đất (vòng đồng hồ, mạng tơ, chữ cổ). */
const ACCENT: Record<number, number> = { 2: 0xffd27a, 5: 0xe0d8ff, 6: 0xd8a8ff };

export class BattleArena {
  readonly group = new THREE.Group();
  readonly spec: ArenaSpec;
  readonly mood = newMood();
  private readonly goal = newMood();
  private readonly shared = {
    uTime: { value: 0 }, uGlow: { value: 0.4 }, uStorm: { value: 0 }, uWind: { value: 0 }, uFogNear: { value: 20 }, uFogFar: { value: 60 }, uCalm: { value: 1 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uAmbient: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Color() },
    uL: { value: Array.from({ length: MAX_LIGHTS + DYN }, () => new THREE.Vector4(0, 0, 0.001, 0)) },
    uLC: { value: Array.from({ length: MAX_LIGHTS + DYN }, () => new THREE.Color(0, 0, 0)) },
  };
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private readonly fields: { mat: THREE.ShaderMaterial; spec: FieldSpec; mesh: THREE.Mesh }[] = [];
  private readonly veils: { mat: THREE.ShaderMaterial; kind: number; base: number }[] = [];
  private readonly panoMat: THREE.MeshBasicMaterial;
  private water?: THREE.Mesh;
  private dyn = 0;
  private readonly dynUntil = [0, 0];
  private readonly dynFrom = [0, 0];
  private readonly dynPower = [0, 0];
  private readonly groundTint: THREE.Color;
  readonly rim: THREE.Color;
  readonly keyDir: THREE.Vector3;
  private first = true;

  constructor(readonly mapId: string, img: ArenaImages, particles: ParticlePool, maxAniso: number, calm: boolean) {
    const spec = this.spec = arenaSpecOf(mapId);
    this.shared.uCalm.value = calm ? 0.25 : 1;
    this.groundTint = new THREE.Color(spec.groundTint);
    this.rim = new THREE.Color(spec.rim);
    this.keyDir = new THREE.Vector3(...spec.key).normalize();
    const tex = (i: HTMLImageElement, repeat?: THREE.Wrapping) => {
      const t = new THREE.Texture(i);
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestMipmapLinearFilter;
      t.anisotropy = Math.min(4, maxAniso);
      if (repeat) t.wrapS = t.wrapT = repeat;
      t.needsUpdate = true;
      this.texs.push(t);
      return t;
    };

    // ---- nền trời vẽ tay quấn quanh, lặp gương 2 lần để thấy rõ nét vẽ
    const pano = tex(img.panorama, THREE.MirroredRepeatWrapping);
    pano.wrapT = THREE.ClampToEdgeWrapping;
    pano.repeat.x = -2;
    pano.offset.x = 1.5 + (spec.panoTurn ?? 0);
    const R = 46;
    const H = Math.PI * R * (img.panorama.height / img.panorama.width);
    this.panoMat = this.keep(new THREE.MeshBasicMaterial({ map: pano, side: THREE.BackSide, fog: false, depthWrite: false }));
    const panoMesh = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(R, R, H, 64, 1, true)), this.panoMat);
    panoMesh.position.set(0, H / 2 - H * spec.panoFoot - (spec.style === 6 ? 7 : 0.6), -1);
    panoMesh.renderOrder = -10;
    this.group.add(panoMesh);

    // ---- mặt đất
    this.buildGround(tex(img.ground, THREE.RepeatWrapping), tex(img.floor));
    this.buildProps(img, tex(img.props));
    for (const f of spec.fields) this.buildField(f, particles.map, calm);
    for (const e of spec.extras) this.buildExtra(e);
    spec.lights.slice(0, MAX_LIGHTS).forEach((l, i) => {
      this.shared.uL.value[i].set(l.x, l.z, l.r, l.power);
      this.shared.uLC.value[i].setHex(l.color);
    });
    if (mapId === '04-abyssal-sanctum') this.buildWater();
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T { this.geos.push(g); return g; }
  private keep<T extends THREE.Material>(m: T): T { this.mats.push(m); return m; }

  /** Độ cao mặt đất. Vùng camera và đội hình đứng luôn phẳng. */
  height(x: number, z: number): number {
    const s = this.spec;
    if (s.style === 6) return 0;
    const side = THREE.MathUtils.smoothstep(Math.abs(x), 12.5, 22);
    const back = THREE.MathUtils.smoothstep(-z, 10.5, 22);
    const front = 1 - THREE.MathUtils.smoothstep(z, -2, 8) * 0.85;
    const k = Math.max(side * front, back);
    if (k <= 0) return 0;
    let n = 0.5 + 0.5 * Math.sin(x * 0.21 + 1.7) * Math.cos(z * 0.19 - 0.6) + 0.3 * Math.sin(x * 0.53 + z * 0.37);
    if (s.style === 2) n = 0.5 + 0.5 * Math.sin(x * 0.2 + z * 0.34 + Math.sin(x * 0.11) * 1.6);
    if (s.style === 1 || s.style === 4) n = Math.abs(n * 1.25 - 0.25) + 0.16 * Math.sin(x * 1.1) * Math.sin(z * 1.3);
    const far = THREE.MathUtils.smoothstep(Math.hypot(x, z + 2), 22, 44);
    return k * (Math.max(0, n) * s.relief * 0.62 + far * s.relief * 0.7);
  }

  private buildGround(map: THREE.Texture, floor: THREE.Texture): void {
    const SIZE = 104;
    const g = this.geo(new THREE.PlaneGeometry(SIZE, SIZE, 88, 88));
    g.rotateX(-Math.PI / 2);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const mat = this.keep(new THREE.ShaderMaterial({
      defines: { STYLE: this.spec.style },
      uniforms: {
        ...this.shared, uMap: { value: map }, uFloor: { value: floor }, uKeyDir: { value: this.keyDir },
        uKeyColor: { value: new THREE.Color(this.spec.keyColor) }, uAccent: { value: new THREE.Color(ACCENT[this.spec.style] ?? 0xffffff) },
      },
      vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG,
    }));
    floor.wrapS = floor.wrapT = THREE.ClampToEdgeWrapping;
    this.group.add(new THREE.Mesh(g, mat));
    if (this.spec.style === 6) {
      // vách đá của bệ trời
      const cliff = this.keep(new THREE.ShaderMaterial({
        defines: { VEIL: 4 }, uniforms: { ...this.veilUniforms(0x3a2c66, 0x8a74c4, 1) }, vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG, side: THREE.DoubleSide,
      }));
      const c = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(15.4, 9, 9, 40, 1, true)), cliff);
      c.position.set(0, -4.55, -1.2);
      this.group.add(c);
    }
  }

  private buildProps(img: ArenaImages, map: THREE.Texture): void {
    map.minFilter = THREE.NearestFilter;
    map.generateMipmaps = false;
    const atlas = img.atlas;
    const frames = new Map(atlas.frames.map((f) => [f.name, f]));
    let st = [...this.mapId].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 99991, 7) + 13;
    const rnd = () => ((st = (st * 1103515245 + 12345) % 2147483648) / 2147483648);
    const items: { name: string; x: number; z: number; s: number; y: number }[] = this.spec.props.map((p) => ({ name: p.name, x: p.x, z: p.z, s: p.s ?? 1, y: p.y ?? 0 }));
    for (const sc of this.spec.scatter) {
      for (let n = 0, guard = 0; n < sc.count && guard < sc.count * 12; guard++) {
        const a = rnd() * Math.PI * 2;
        const r = sc.min + Math.sqrt(rnd()) * (sc.max - sc.min);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r - 1;
        if (x > -14.5 && x < 10 && z > -3) continue; // đường camera đi
        if (z > 11) continue;
        if (this.spec.style === 6 && Math.hypot(x, z + 1.2) > 14.2) continue;
        n++;
        items.push({ name: sc.name, x, z, s: sc.s[0] + rnd() * (sc.s[1] - sc.s[0]), y: 0 });
      }
    }
    const list = items.filter((i) => frames.has(i.name));
    const geo = this.geo(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const pos = new Float32Array(list.length * 4);
    const size = new Float32Array(list.length * 4);
    const uv = new Float32Array(list.length * 4);
    const shadowList: { x: number; z: number; y: number; w: number; d: number }[] = [];
    list.forEach((it, i) => {
      const f = frames.get(it.name)!;
      const h = f.worldH * it.s;
      const w = h * (f.w / f.h);
      const y = it.y ? it.y : this.height(it.x, it.z) - 0.04;
      const soft = it.name === 'tallgrass' ? 0.16 : it.name === 'bush' && this.spec.style !== 4 && this.spec.style !== 6 ? 0.1 : 0;
      pos.set([it.x, y, it.z, soft * it.s], i * 4);
      size.set([w, h, rnd(), it.y ? 1 : 0], i * 4);
      uv.set([f.x / atlas.width, 1 - (f.y + f.h) / atlas.height, f.w / atlas.width, f.h / atlas.height], i * 4);
      if (!it.y && h > 1.2 && Math.hypot(it.x, it.z) < 24) shadowList.push({ x: it.x, z: it.z, y, w, d: h });
    });
    geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 4));
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 4));
    geo.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4));
    geo.instanceCount = list.length;
    const mat = this.keep(new THREE.ShaderMaterial({ uniforms: { ...this.shared, uMap: { value: map } }, vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.group.add(mesh);

    // bóng đổ của đạo cụ: elip kéo theo hướng sáng
    const sGeo = this.geo(new THREE.PlaneGeometry(1, 1));
    sGeo.rotateX(-Math.PI / 2);
    const sMat = this.keep(new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0.42, depthWrite: false, alphaMap: this.ditherDisc(), alphaTest: 0.5 }));
    const inst = new THREE.InstancedMesh(sGeo, sMat, shadowList.length);
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const yaw = Math.atan2(-this.keyDir.x, -this.keyDir.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    shadowList.forEach((s, i) => {
      const len = Math.min(5, s.d * 0.7) + s.w * 0.3;
      mtx.compose(new THREE.Vector3(s.x + Math.sin(yaw) * len * 0.36, s.y + 0.06, s.z + Math.cos(yaw) * len * 0.36), q, new THREE.Vector3(s.w * 0.85, 1, len));
      inst.setMatrixAt(i, mtx);
    });
    inst.renderOrder = 1;
    inst.frustumCulled = false;
    this.group.add(inst);
  }

  /** đĩa tròn rìa chấm ô bàn cờ (bóng pixel) */
  private ditherDisc(): THREE.CanvasTexture {
    const n = 32;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, n, n);
    g.fillStyle = '#fff';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const r = Math.hypot(x - 15.5, y - 15.5) / 16;
        if (r < 0.68 || (r < 0.96 && (x + y) % 2 === 0)) g.fillRect(x, y, 1, 1);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    this.texs.push(t);
    return t;
  }

  private buildField(f: FieldSpec, atlas: THREE.Texture, calm: boolean): void {
    const n = calm ? Math.round(f.count / 3) : f.count;
    const geo = this.geo(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    geo.instanceCount = n;
    const cell = SHAPE[f.shape];
    const mat = this.keep(new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uMap: { value: atlas }, uColor: { value: new THREE.Color(f.color) }, uSize: { value: f.size }, uSway: { value: f.sway },
        uWobble: { value: f.wobble }, uStretch: { value: f.stretch ?? 0 }, uSpin: { value: f.spin ?? 0 }, uOpacity: { value: f.when ? 0 : f.opacity },
        uTwinkle: { value: f.twinkle ? 1 : 0 }, uHeight: { value: f.height }, uDrift: { value: new THREE.Vector3(...f.drift) },
        uCell: { value: new THREE.Vector2(cell % 8, Math.floor(cell / 8)) },
      },
      vertexShader: FIELD_VERT, fragmentShader: FIELD_FRAG, transparent: true, depthWrite: false,
      blending: f.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.visible = !f.when;
    this.group.add(mesh);
    this.fields.push({ mat, spec: f, mesh });
  }

  private veilUniforms(color: number, color2: number, power: number) {
    return {
      uTime: this.shared.uTime, uFog: this.shared.uFog, uFogNear: this.shared.uFogNear, uFogFar: this.shared.uFogFar, uCalm: this.shared.uCalm,
      uPower: { value: power }, uSeed: { value: Math.random() * 20 }, uColor: { value: new THREE.Color(color) }, uColor2: { value: new THREE.Color(color2) },
    };
  }

  private veil(kind: number, geo: THREE.BufferGeometry, color: number, color2: number, power: number, opts: { add?: boolean; opaque?: boolean; order?: number } = {}): THREE.Mesh {
    const mat = this.keep(new THREE.ShaderMaterial({
      defines: { VEIL: kind }, uniforms: this.veilUniforms(color, color2, power), vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG,
      transparent: !opts.opaque, depthWrite: Boolean(opts.opaque), side: THREE.DoubleSide, blending: opts.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    const mesh = new THREE.Mesh(this.geo(geo), mat);
    mesh.renderOrder = opts.order ?? 2;
    this.group.add(mesh);
    this.veils.push({ mat, kind, base: power });
    return mesh;
  }

  private buildExtra(e: ArenaSpec['extras'][number]): void {
    if (e === 'rays') {
      const sun = this.spec.style === 0;
      const spots: [number, number, number][] = sun ? [[-9, -11, 5], [-3, -13, 6], [5, -14, 5], [11, -9, 6], [-13, -4, 4]] : [[-8, -10, 6], [0, -13, 7], [8, -12, 6], [14, -7, 5]];
      for (const [x, z, w] of spots) {
        const m = this.veil(0, new THREE.PlaneGeometry(w, 17), sun ? 0xffe9a0 : 0x8ff4ff, 0xffffff, 0.8, { add: true, order: 3 });
        m.position.set(x, 8, z);
        m.rotation.z = sun ? -0.34 : 0.12;
      }
    } else if (e === 'aurora') {
      for (let i = 0; i < 3; i++) {
        const g = new THREE.PlaneGeometry(62, 17, 40, 1);
        const p = g.getAttribute('position') as THREE.BufferAttribute;
        for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 0.14 + i * 2.1) * 3);
        const m = this.veil(1, g, [0x5fffc8, 0x7fb4ff, 0xff8ae0][i], [0x8a6bff, 0xc58aff, 0x7a5cff][i], 0.62, { add: true, order: -5 });
        m.position.set(i * 5 - 4, 12 + i * 2.4, -32 - i * 2);
      }
    } else if (e === 'moon') {
      const m = this.veil(2, new THREE.PlaneGeometry(15, 15), 0xeef0ff, 0x7a1030, 0, { order: -6 });
      m.position.set(-6, 12.5, -42);
    } else if (e === 'silk') {
      for (const [x, z, w, r] of [[-5.5, -13.5, 9, 0.1], [4.5, -14, 8, -0.1], [12, -8, 8, -0.9], [-12, -6, 8, 0.95]] as const) {
        const m = this.veil(3, new THREE.PlaneGeometry(w, 8), 0xe6e0ff, 0xffffff, 0.75, { add: true, order: 3 });
        m.position.set(x, 4.2, z);
        m.rotation.y = r;
      }
    } else if (e === 'cloudsea') {
      const g = new THREE.PlaneGeometry(150, 150);
      g.rotateX(-Math.PI / 2);
      const m = this.veil(4, g, 0x5a4696, 0xd9b8f0, 1, { opaque: true, order: -4 });
      m.position.y = -7.5;
    } else if (e === 'mist') {
      const c = this.spec.style === 1 ? 0xe6f2ff : 0x8f86d8;
      for (const [x, z, w, r] of [[0, -11.5, 44, 0], [-4, -17, 50, 0.1], [16, -6, 34, -0.9], [-16, -5, 30, 0.9]] as const) {
        const m = this.veil(7, new THREE.PlaneGeometry(w, 3.6), c, 0xffffff, 0.7, { order: 3 });
        m.position.set(x, 1.75, z);
        m.rotation.y = r;
      }
    } else if (e === 'sunDisc') {
      const m = this.veil(2, new THREE.PlaneGeometry(12, 12), 0xffe6a0, 0x3a1c4c, 0, { order: -6 });
      m.position.set(13, 12.5, -42);
    }
  }

  private buildWater(): void {
    const g = new THREE.PlaneGeometry(110, 110);
    g.rotateX(-Math.PI / 2);
    this.water = this.veil(6, g, 0x0d5f7a, 0x58c4d8, 0, { order: 4 });
    this.water.visible = false;
  }

  /** Độ cao mặt nước hiện tại (−1 = không có). */
  get waterY(): number { return this.water?.visible ? this.water.position.y : -1; }

  private target(session: BattleSessionState): void {
    const boss = session.combatants.find((c) => c.side === 'enemy' && c.isBoss);
    const phase = boss ? boss.phaseIndex : 1;
    const moods = this.spec.moods;
    setMood(this.goal, moods[Math.max(0, Math.min(moods.length - 1, phase - 1))]);
    // pha 4: trời giông hơn, đất rực hơn pha 3
    if (phase > moods.length) { this.goal.storm = Math.min(1, this.goal.storm + 0.35); this.goal.glow += 0.3; this.goal.sky.multiplyScalar(0.8); }
    this.goal.water = 0;
    const a = session.arena;
    if (!a) return;
    const num = (k: string) => (typeof a[k] === 'number' ? a[k] as number : undefined);
    const water = num('water');
    if (water !== undefined) this.goal.water = Math.max(0, Math.min(5, water)) * 0.2;
    const heat = num('heat');
    if (heat !== undefined) this.goal.glow = Math.max(this.goal.glow, 0.35 + Math.min(100, heat) / 100 * 0.75);
    const bliz = num('blizzard');
    if (bliz) this.goal.storm = Math.max(this.goal.storm, 0.85);
    const voices = num('voices');
    if (voices !== undefined) this.goal.glow = Math.max(this.goal.glow, 0.4 + voices * 0.09);
    const sand = num('sand');
    const sandMax = num('sandMax');
    if (sand !== undefined && sandMax) {
      this.goal.glow = Math.max(this.goal.glow, 0.5 + 0.5 * (1 - sand / sandMax));
      if (num('sandDir')) this.goal.sky.lerp(tmpColor.setHex(0x9a86d8), 0.45);
    }
    const sprouts = num('sprouts');
    if (sprouts) this.goal.storm = Math.max(this.goal.storm, Math.min(0.5, sprouts * 0.12));
  }

  /** 0..1: tối sân trong lúc tuyệt kỹ. Nhân vật vẫn sáng để dễ đọc. */
  dim = 0;
  /** gió giật theo đòn: cây cỏ rung */
  gust = 0;

  /** Ánh chớp ngắn trên mặt đất quanh điểm nổ. */
  flash(x: number, z: number, color: number, power: number, radius: number, now: number, ms: number): void {
    const i = this.dyn = (this.dyn + 1) % DYN;
    this.shared.uL.value[MAX_LIGHTS + i].set(x, z, radius, power);
    this.shared.uLC.value[MAX_LIGHTS + i].setHex(color);
    this.dynFrom[i] = now;
    this.dynUntil[i] = now + ms;
    this.dynPower[i] = power;
  }

  /** Cộng ánh sáng tại chân một đơn vị vào `out`. */
  lightAt(x: number, z: number, out: THREE.Color): void {
    out.copy(this.mood.ambient);
    const L = this.shared.uL.value;
    const C = this.shared.uLC.value;
    for (let i = 0; i < L.length; i++) {
      const d = 1 - Math.hypot(x - L[i].x, z - L[i].y) / L[i].z;
      if (d <= 0) continue;
      const k = d * d * L[i].w * 0.75;
      out.r += C[i].r * k; out.g += C[i].g * k; out.b += C[i].b * k;
    }
    // nhân vật luôn đủ sáng để đọc được, dù sân tối
    const lum = out.r * 0.3 + out.g * 0.6 + out.b * 0.1;
    if (lum < 0.92) out.multiplyScalar(1 + (0.92 / Math.max(0.2, lum) - 1) * 0.75);
  }

  update(now: number, dt: number, session: BattleSessionState, boost: number): void {
    const t = now / 1000;
    const s = this.shared;
    s.uTime.value = t % 3600;
    this.target(session);
    const m = this.mood;
    const g = this.goal;
    const k = this.first ? 1 : 1 - Math.exp(-dt * 1.1);
    this.first = false;
    m.ambient.lerp(g.ambient, k); m.ground.lerp(g.ground, k); m.sky.lerp(g.sky, k); m.fog.lerp(g.fog, k);
    m.fogNear += (g.fogNear - m.fogNear) * k; m.fogFar += (g.fogFar - m.fogFar) * k;
    m.storm += (g.storm - m.storm) * k; m.glow += (g.glow - m.glow) * k; m.shade += (g.shade - m.shade) * k; m.water += (g.water - m.water) * k;
    s.uGlow.value = Math.min(1.25, m.glow + boost);
    s.uStorm.value = m.storm;
    s.uWind.value = 0.3 + m.storm * 1.5 + this.gust * 1.4;
    s.uFog.value.copy(m.fog);
    s.uFogNear.value = m.fogNear;
    s.uFogFar.value = m.fogFar;
    s.uTint.value.copy(m.ground).multiply(this.groundTint);
    s.uAmbient.value.copy(m.ambient);
    this.panoMat.color.copy(m.sky);
    if (this.dim > 0.004) {
      const keep = 1 - this.dim * 0.62;
      s.uTint.value.multiplyScalar(keep);
      s.uAmbient.value.multiplyScalar(keep);
      this.panoMat.color.multiplyScalar(1 - this.dim * 0.72);
    }
    this.spec.lights.forEach((l, i) => {
      if (l.flicker) s.uL.value[i].w = l.power * (1 + l.flicker * Math.sin(t * 2.3 + i * 2) * Math.sin(t * 3.7 + i)) * (0.7 + m.glow * 0.6);
    });
    for (let i = 0; i < DYN; i++) {
      const L = s.uL.value[MAX_LIGHTS + i];
      L.w = now < this.dynUntil[i] ? this.dynPower[i] * (1 - (now - this.dynFrom[i]) / (this.dynUntil[i] - this.dynFrom[i])) : 0;
    }
    for (const f of this.fields) {
      f.mat.uniforms.uTime.value = t % 3600;
      if (f.spec.when) {
        const v = f.spec.when === 'storm' ? m.storm : m.glow;
        f.mat.uniforms.uOpacity.value = f.spec.opacity * THREE.MathUtils.smoothstep(v, 0.15, 0.85);
        f.mesh.visible = v > 0.16;
      }
    }
    for (const v of this.veils) {
      const p = v.mat.uniforms.uPower;
      if (v.kind === 0) p.value = v.base * m.glow * (1 - m.storm * 0.75);
      else if (v.kind === 1) p.value = v.base * (0.5 + m.glow * 0.75);
      else if (v.kind === 2) p.value = this.eclipse(session);
      else if (v.kind === 3) p.value = v.base * (0.4 + m.glow * 0.7);
      else if (v.kind === 6) p.value = m.water;
      else if (v.kind === 7) p.value = v.base * (0.7 + m.storm * 0.6);
      if (v.kind === 4) { v.mat.uniforms.uColor.value.setHex(0x5a4696).multiply(m.sky); v.mat.uniforms.uColor2.value.setHex(0xd9b8f0).multiply(m.sky); }
    }
    if (this.water) {
      this.water.visible = m.water > 0.02;
      this.water.position.y = m.water - 0.02 + Math.sin(t * 0.9) * 0.03;
    }
  }

  /** phần mặt trăng / mặt trời bị che: dùng cho Nocturne (moon 1..3) và Khepri pha 3 */
  private eclipse(session: BattleSessionState): number {
    const moon = session.arena?.moon;
    const boss = session.combatants.find((c) => c.isBoss && c.side === 'enemy');
    const p = typeof moon === 'number' ? moon : boss?.phaseIndex ?? 1;
    return p >= 3 ? 1 : p === 2 ? 0.8 : 0;
  }

  get clearColor(): THREE.Color { return this.mood.fog; }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
  }
}

const tmpColor = new THREE.Color();
