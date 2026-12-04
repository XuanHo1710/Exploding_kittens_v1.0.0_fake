/**
 * Thông số từng sân đấu: ánh sáng, sương, địa hình, đạo cụ, hạt môi trường, và không khí theo pha của Trùm.
 * Chỉ là dữ liệu; phần dựng hình ở battle-arena.ts.
 */

import type { ShapeName } from './battle-gpu-fx';

export interface PropItem { name: string; x: number; z: number; s?: number; y?: number; flip?: boolean }
export interface LightSpec { x: number; z: number; r: number; color: number; power: number; flicker?: number }
export interface FieldSpec {
  shape: ShapeName; color: number; count: number; size: number; opacity: number;
  height: number; drift: readonly [number, number, number]; sway: number; wobble: number;
  glow?: boolean; stretch?: number; twinkle?: boolean; spin?: number;
  /** chỉ hiện khi thời tiết này bật */
  when?: 'storm' | 'glow';
}
/** Không khí: các hệ số được trượt mềm từ trạng thái này sang trạng thái khác. */
export interface Mood {
  /** màu nhân vào nhân vật và đạo cụ */
  ambient: number;
  /** màu nhân vào mặt đất */
  ground: number;
  /** màu nhân vào nền trời */
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  /** 0..1: mưa gió, bão cát, bão tuyết */
  storm: number;
  /** 0..1: hiệu ứng riêng của vùng (dung nham, cực quang, tơ trăng, nắng xuyên lá) */
  glow: number;
  /** độ tối viền mép màn hình 0..1 */
  shade: number;
}

export interface ArenaSpec {
  style: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** độ cao gò đất ngoài vành sân */
  relief: number;
  panoFoot: number;
  panoTurn?: number;
  /** hướng nắng (từ mặt đất nhìn lên nguồn sáng) */
  key: readonly [number, number, number];
  keyColor: number;
  rim: number;
  lights: readonly LightSpec[];
  props: readonly PropItem[];
  scatter: readonly { name: string; count: number; min: number; max: number; s: readonly [number, number] }[];
  fields: readonly FieldSpec[];
  moods: readonly [Mood, Mood, Mood];
  /** dựng thêm */
  extras: readonly ('rays' | 'aurora' | 'moon' | 'silk' | 'cloudsea' | 'mist' | 'sunDisc')[];
  groundTint: number;
}

const mood = (m: Partial<Mood>): Mood => ({
  ambient: 0xffffff, ground: 0xffffff, sky: 0xffffff, fog: 0x8090a0, fogNear: 22, fogFar: 62, storm: 0, glow: 0.4, shade: 0.35, ...m,
});

export const ARENA_SPECS: Readonly<Record<string, ArenaSpec>> = {
  '01-dawn-meadow': {
    style: 0, relief: 3.4, panoFoot: 0.1, panoTurn: -0.3,
    key: [-0.62, 0.62, -0.48], keyColor: 0xffe6a8, rim: 0xffe9a0, groundTint: 0xf4ffe0,
    lights: [
      { x: -5, z: -6, r: 8, color: 0xffd98a, power: 0.55 },
      { x: 7, z: -8, r: 7, color: 0xffe9b0, power: 0.45 },
      { x: 1, z: -14, r: 9, color: 0xfff0b8, power: 0.5 },
    ],
    props: [
      { name: 'arch', x: 0.6, z: -14.5, s: 1.15 }, { name: 'pillar', x: -7.4, z: -11.5 }, { name: 'pillar', x: 10, z: -10 },
      { name: 'pillar_broken', x: 13.5, z: -4 }, { name: 'pillar_broken', x: -13, z: -6.5 }, { name: 'pillar', x: 16, z: 3, s: 0.9 },
      { name: 'rocks', x: 6.5, z: -9, s: 1.2 }, { name: 'rocks', x: -4.5, z: -10.5, s: 1.4 }, { name: 'rocks', x: -16, z: -12, s: 2 },
      { name: 'bush', x: -10, z: -9, s: 1.2 }, { name: 'bush', x: 4.5, z: -12.5, s: 1.2 }, { name: 'bush', x: 14, z: -8.5, s: 1.4 },
      { name: 'bush', x: 11, z: -14, s: 1.3 }, { name: 'bush', x: -2.5, z: -17, s: 1.6 }, { name: 'bush', x: 18, z: -2, s: 1.6 },
    ],
    scatter: [{ name: 'tallgrass', count: 120, min: 7.6, max: 22, s: [0.7, 1.35] }, { name: 'bush', count: 14, min: 17, max: 30, s: [1.4, 2.6] }],
    fields: [
      { shape: 'dot', color: 0xfff3b0, count: 110, size: 0.09, opacity: 0.8, height: 7, drift: [0.35, 0.05, 0.1], sway: 0.5, wobble: 1.1, glow: true, twinkle: true },
      { shape: 'leaf', color: 0x9fd35a, count: 46, size: 0.2, opacity: 0.95, height: 8, drift: [1.1, -0.5, 0.35], sway: 0.7, wobble: 1.5, spin: 1.6 },
      { shape: 'streak', color: 0xd8ffe0, count: 150, size: 0.1, opacity: 0.55, height: 11, drift: [5, -17, 0], sway: 0, wobble: 1, stretch: 0.16, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xfff6e4, ground: 0xfffbe6, sky: 0xffffff, fog: 0x6f8f86, glow: 0.75, shade: 0.3 }),
      mood({ ambient: 0xe6f0cc, ground: 0xd0e2b4, sky: 0xc9d6b0, fog: 0x5d7a5c, glow: 0.4, storm: 0.3, shade: 0.45 }),
      mood({ ambient: 0xc9d8c4, ground: 0x93ad92, sky: 0x7d948c, fog: 0x35504b, glow: 0.2, storm: 1, shade: 0.6 }),
    ],
    extras: ['rays'],
  },
  '02-everfrost-peaks': {
    style: 1, relief: 5.2, panoFoot: 0.1,
    key: [0.5, 0.7, -0.5], keyColor: 0xdcefff, rim: 0xd6f2ff, groundTint: 0xffffff,
    lights: [{ x: -8, z: -9, r: 8, color: 0x9fd6ff, power: 0.35 }, { x: 8, z: -11, r: 9, color: 0xbfe4ff, power: 0.35 }],
    props: [
      { name: 'arch', x: -1.5, z: -15.5, s: 1.2 }, { name: 'pillar', x: -9, z: -12, s: 1.2 }, { name: 'pillar', x: 6, z: -13, s: 1.35 },
      { name: 'pillar_broken', x: -14, z: -6 }, { name: 'pillar', x: 11.5, z: -8 }, { name: 'pillar_broken', x: 15.5, z: -1 },
      { name: 'pillar', x: -13.5, z: -16, s: 1.5 }, { name: 'pillar', x: 17, z: -14, s: 1.6 },
      { name: 'rocks', x: 9, z: -11, s: 1.8 }, { name: 'rocks', x: -6, z: -14.5, s: 1.4 }, { name: 'rocks', x: 17, z: 5, s: 2 },
      { name: 'rocks', x: -17, z: -10, s: 2.2 }, { name: 'bush', x: -11, z: -9 }, { name: 'bush', x: 13.5, z: -12, s: 1.2 },
    ],
    scatter: [{ name: 'tallgrass', count: 46, min: 8, max: 20, s: [0.7, 1.3] }, { name: 'pillar', count: 20, min: 20, max: 33, s: [1.1, 2.1] }, { name: 'rocks', count: 8, min: 18, max: 28, s: [1.6, 3] }],
    fields: [
      { shape: 'dot', color: 0xffffff, count: 300, size: 0.085, opacity: 0.9, height: 12, drift: [0.5, -1.3, 0.25], sway: 0.6, wobble: 1.4 },
      { shape: 'snow', color: 0xe9f7ff, count: 60, size: 0.26, opacity: 0.9, height: 11, drift: [0.7, -0.9, 0.3], sway: 0.8, wobble: 1.1, spin: 0.8 },
      { shape: 'streak', color: 0xffffff, count: 190, size: 0.12, opacity: 0.7, height: 9, drift: [13, -2.4, 1], sway: 0.2, wobble: 2, stretch: 0.12, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xe6f1ff, ground: 0xdfeaff, sky: 0xe8f2ff, fog: 0x8fb0cc, fogNear: 18, fogFar: 52, glow: 0.3, storm: 0.1 }),
      mood({ ambient: 0xcfe2fa, ground: 0xb9cfee, sky: 0xb8cdea, fog: 0x7c9cc0, fogNear: 14, fogFar: 44, glow: 0.45, storm: 0.55, shade: 0.45 }),
      mood({ ambient: 0xb7cbee, ground: 0x8fa8d4, sky: 0x8296c4, fog: 0x57719f, fogNear: 10, fogFar: 38, glow: 0.8, storm: 1, shade: 0.6 }),
    ],
    extras: ['mist'],
  },
  '03-sunken-dunes': {
    style: 2, relief: 4.6, panoFoot: 0.1,
    key: [0.75, 0.5, -0.42], keyColor: 0xffd58a, rim: 0xffd98c, groundTint: 0xfff2d6,
    lights: [{ x: -6, z: -9, r: 8, color: 0xffc46a, power: 0.35 }, { x: 10, z: -9, r: 10, color: 0xffd98a, power: 0.45 }],
    props: [
      { name: 'arch', x: -5, z: -14, s: 1.15 }, { name: 'pillar_broken', x: -12, z: -9, s: 1.2 }, { name: 'pillar_broken', x: 2.5, z: -12 },
      { name: 'pillar', x: 8.5, z: -13.5, s: 1.2 }, { name: 'pillar_broken', x: 13.5, z: -5.5, s: 1.3 }, { name: 'pillar', x: 17, z: 2 },
      { name: 'pillar_broken', x: -17, z: -3 }, { name: 'rocks', x: 5, z: -9, s: 1.3 }, { name: 'rocks', x: -1, z: -16, s: 1.8 },
      { name: 'rocks', x: -14, z: -14, s: 2 }, { name: 'rocks', x: 18, z: -9, s: 1.6 }, { name: 'bush', x: -9, z: -8.5, s: 0.9 },
      { name: 'bush', x: 11, z: -11, s: 0.9 }, { name: 'bush', x: 17, z: 8, s: 0.8 },
    ],
    scatter: [{ name: 'tallgrass', count: 30, min: 8, max: 20, s: [0.7, 1.2] }, { name: 'pillar_broken', count: 9, min: 18, max: 30, s: [1.2, 2.4] }, { name: 'rocks', count: 10, min: 16, max: 30, s: [1.2, 2.6] }],
    fields: [
      { shape: 'grain', color: 0xf2d79a, count: 260, size: 0.1, opacity: 0.75, height: 4.5, drift: [3.6, 0.1, 0.4], sway: 0.3, wobble: 2.2 },
      { shape: 'streak', color: 0xffe6b0, count: 70, size: 0.1, opacity: 0.5, height: 2.4, drift: [8, 0, 0.6], sway: 0.12, wobble: 2.6, stretch: 0.12 },
      { shape: 'puff', color: 0xd8a860, count: 60, size: 1.1, opacity: 0.4, height: 5, drift: [9, 0.2, 0.8], sway: 0.6, wobble: 1.3, spin: 0.6, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xfff2da, ground: 0xfff4de, sky: 0xffffff, fog: 0xb08f63, fogNear: 20, fogFar: 60, glow: 0.5 }),
      mood({ ambient: 0xffdfb4, ground: 0xf0c890, sky: 0xe8bd86, fog: 0xa5763f, fogNear: 14, fogFar: 46, glow: 0.6, storm: 0.6, shade: 0.45 }),
      mood({ ambient: 0xd9c2ee, ground: 0xa58cc0, sky: 0x8f74b4, fog: 0x584474, fogNear: 12, fogFar: 44, glow: 1, storm: 0.85, shade: 0.6 }),
    ],
    extras: ['sunDisc'],
  },
  '04-abyssal-sanctum': {
    style: 3, relief: 3.2, panoFoot: 0.09,
    key: [0.1, 0.95, -0.2], keyColor: 0x8ff0ff, rim: 0x8ff4ff, groundTint: 0xd8f4f0,
    lights: [{ x: -6, z: -7, r: 8, color: 0x3fd0d8, power: 0.4 }, { x: 8, z: -9, r: 9, color: 0x4fb0ff, power: 0.4 }],
    props: [
      { name: 'arch', x: 1, z: -15.5, s: 1.2 }, { name: 'pillar', x: -6.5, z: -13.5 }, { name: 'pillar', x: 8.5, z: -13.5 },
      { name: 'pillar', x: -11.5, z: -9 }, { name: 'pillar', x: 13.5, z: -8.5 }, { name: 'pillar', x: 16, z: -1 },
      { name: 'pillar_broken', x: 17, z: 6 }, { name: 'pillar_broken', x: -15, z: -11 }, { name: 'rocks', x: -3, z: -11, s: 1.2 },
      { name: 'rocks', x: 5.5, z: -10.5 }, { name: 'rocks', x: -17, z: -6, s: 1.8 }, { name: 'bush', x: -9, z: -15, s: 1.3 },
      { name: 'bush', x: 4, z: -17, s: 1.2 }, { name: 'bush', x: 11.5, z: -14.5 }, { name: 'bush', x: 18, z: 9, s: 1.3 },
    ],
    scatter: [{ name: 'bush', count: 16, min: 11, max: 26, s: [0.7, 1.7] }, { name: 'tallgrass', count: 46, min: 8, max: 20, s: [0.8, 1.5] }, { name: 'pillar', count: 7, min: 20, max: 30, s: [1, 1.6] }],
    fields: [
      { shape: 'bubble', color: 0xbff6ff, count: 120, size: 0.17, opacity: 0.7, height: 11, drift: [0, 0.9, 0], sway: 0.35, wobble: 1.6 },
      { shape: 'dot', color: 0x8fe8ff, count: 120, size: 0.07, opacity: 0.6, height: 9, drift: [0.15, 0.05, 0.1], sway: 0.6, wobble: 0.7, glow: true },
      { shape: 'streak', color: 0xd8fbff, count: 150, size: 0.1, opacity: 0.5, height: 10, drift: [7, 1.2, 0], sway: 0.5, wobble: 1.8, stretch: 0.14, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xd6f2f4, ground: 0xd4f0ee, sky: 0xffffff, fog: 0x0f4f66, fogNear: 16, fogFar: 48, glow: 0.6 }),
      mood({ ambient: 0xb0dcea, ground: 0x9fcfdc, sky: 0xb4d6ea, fog: 0x0c3d5c, fogNear: 13, fogFar: 42, glow: 0.8, storm: 0.4, shade: 0.5 }),
      mood({ ambient: 0x93b6dc, ground: 0x7393bc, sky: 0x7c93c8, fog: 0x0a2348, fogNear: 10, fogFar: 36, glow: 1, storm: 1, shade: 0.65 }),
    ],
    extras: ['rays'],
  },
  '05-cinder-caldera': {
    style: 4, relief: 5, panoFoot: 0.1,
    key: [-0.3, 0.5, -0.8], keyColor: 0xff9a5a, rim: 0xff8a3c, groundTint: 0xe6d4d0,
    lights: [
      { x: -8, z: -8, r: 8, color: 0xff6a2a, power: 0.7, flicker: 0.25 }, { x: 9, z: -9, r: 8, color: 0xff7a30, power: 0.75, flicker: 0.3 },
      { x: 14, z: 2, r: 7, color: 0xff5a20, power: 0.6, flicker: 0.3 }, { x: -14, z: 1, r: 8, color: 0xff6a2a, power: 0.6, flicker: 0.25 },
    ],
    props: [
      { name: 'arch', x: 3, z: -15, s: 1.05 }, { name: 'pillar_broken', x: -7, z: -12.5, s: 1.3 }, { name: 'pillar_broken', x: 11, z: -11, s: 1.2 },
      { name: 'pillar', x: -12.5, z: -7.5 }, { name: 'pillar_broken', x: 15, z: -4, s: 1.3 }, { name: 'rocks', x: -2, z: -12.5, s: 1.6 },
      { name: 'rocks', x: 8, z: -17, s: 2 }, { name: 'rocks', x: 16, z: 3, s: 1.8 }, { name: 'rocks', x: -16, z: -13, s: 2.4 },
      { name: 'rocks', x: 18, z: -12, s: 2 }, { name: 'bush', x: 5.5, z: -11.5, s: 0.7 }, { name: 'bush', x: -14.5, z: -3, s: 0.8 },
    ],
    scatter: [{ name: 'tallgrass', count: 18, min: 11, max: 20, s: [0.6, 1] }, { name: 'rocks', count: 14, min: 17, max: 32, s: [1.6, 3.4] }, { name: 'pillar', count: 8, min: 22, max: 33, s: [1.1, 1.9] }],
    fields: [
      { shape: 'ember', color: 0xff9a3c, count: 170, size: 0.15, opacity: 0.95, height: 10, drift: [0.3, 1.1, -0.1], sway: 0.7, wobble: 1.8, glow: true, twinkle: true },
      { shape: 'puff', color: 0x2a2226, count: 46, size: 0.9, opacity: 0.35, height: 10, drift: [0.8, 0.5, 0], sway: 0.6, wobble: 0.8, spin: 0.4 },
      { shape: 'ember', color: 0xff5a1c, count: 160, size: 0.24, opacity: 0.95, height: 12, drift: [2.2, -4.2, 0.5], sway: 0.5, wobble: 2.4, glow: true, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xf6dccb, ground: 0xe8d2c8, sky: 0xe8d8d4, fog: 0x3c2426, fogNear: 18, fogFar: 54, glow: 0.45, shade: 0.45 }),
      mood({ ambient: 0xffd0a8, ground: 0xe2b49a, sky: 0xf0a888, fog: 0x5a2416, fogNear: 15, fogFar: 46, glow: 0.8, storm: 0.45, shade: 0.5 }),
      mood({ ambient: 0xffb483, ground: 0xd08a6a, sky: 0xff7a50, fog: 0x701c0a, fogNear: 12, fogFar: 40, glow: 1, storm: 1, shade: 0.6 }),
    ],
    extras: [],
  },
  '06-nocturne-veil': {
    style: 5, relief: 3, panoFoot: 0.1,
    key: [0.35, 0.75, -0.6], keyColor: 0xbfc8ff, rim: 0xd2d6ff, groundTint: 0xdedcff,
    lights: [
      { x: -6, z: -9, r: 7, color: 0xb488ff, power: 0.6, flicker: 0.1 }, { x: 8, z: -10, r: 7, color: 0x9f9cff, power: 0.6, flicker: 0.1 },
      { x: 14, z: -2, r: 6, color: 0xc08cff, power: 0.5, flicker: 0.1 }, { x: -13, z: -2, r: 6, color: 0xa88cff, power: 0.5, flicker: 0.1 },
    ],
    props: [
      { name: 'arch', x: -0.5, z: -16, s: 1.2 }, { name: 'pillar', x: -8, z: -12.5 }, { name: 'pillar', x: 7.5, z: -12 },
      { name: 'pillar_broken', x: 13, z: -5.5 }, { name: 'pillar_broken', x: -13, z: -9 }, { name: 'bush', x: -4.5, z: -12.5, s: 1.1 },
      { name: 'bush', x: 3.5, z: -14.5, s: 1.3 }, { name: 'bush', x: 10.5, z: -14, s: 1.4 }, { name: 'bush', x: -11, z: -14, s: 1.5 },
      { name: 'bush', x: 15, z: -9, s: 1.3 }, { name: 'bush', x: 17.5, z: 0, s: 1.4 }, { name: 'bush', x: -17, z: -5, s: 1.4 },
      { name: 'rocks', x: 5.5, z: -9.5, s: 1 }, { name: 'rocks', x: 18, z: 5, s: 1.3 },
    ],
    scatter: [{ name: 'tallgrass', count: 60, min: 8, max: 21, s: [0.7, 1.2] }, { name: 'bush', count: 22, min: 17, max: 31, s: [1.3, 3] }, { name: 'pillar', count: 6, min: 20, max: 30, s: [1.1, 1.8] }],
    fields: [
      { shape: 'dot', color: 0xd8ff9a, count: 80, size: 0.12, opacity: 0.9, height: 5, drift: [0.1, 0.05, 0.1], sway: 0.9, wobble: 0.8, glow: true, twinkle: true },
      { shape: 'thread', color: 0xe8e2ff, count: 50, size: 0.5, opacity: 0.6, height: 8, drift: [0.3, -0.25, 0.1], sway: 0.5, wobble: 0.6, spin: 0.4 },
      { shape: 'petal', color: 0xb48cff, count: 110, size: 0.17, opacity: 0.9, height: 9, drift: [2.6, -0.8, 0.4], sway: 0.9, wobble: 1.4, spin: 1.5, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xd2d0f2, ground: 0xccccf4, sky: 0xe4e0ff, fog: 0x262655, fogNear: 16, fogFar: 50, glow: 0.5, shade: 0.5 }),
      mood({ ambient: 0xc2b0e6, ground: 0xa99cdc, sky: 0xb49fe0, fog: 0x281f52, fogNear: 13, fogFar: 44, glow: 0.8, storm: 0.45, shade: 0.55 }),
      mood({ ambient: 0xd09cc4, ground: 0xa06ca6, sky: 0xc2648e, fog: 0x38102e, fogNear: 10, fogFar: 40, glow: 1, storm: 1, shade: 0.65 }),
    ],
    extras: ['moon', 'silk', 'mist'],
  },
  '07-aurora-zenith': {
    style: 6, relief: 0.6, panoFoot: 0.1,
    key: [0, 0.8, -0.6], keyColor: 0xd8c4ff, rim: 0xf0d8ff, groundTint: 0xf0e8ff,
    lights: [
      { x: -7, z: -9, r: 8, color: 0xa88cff, power: 0.5, flicker: 0.1 }, { x: 8, z: -10, r: 8, color: 0x7fe0ff, power: 0.45, flicker: 0.1 },
      { x: 0, z: -3, r: 11, color: 0xd8a8ff, power: 0.3 },
    ],
    props: [
      { name: 'arch', x: 1, z: -14.5, s: 1.25 }, { name: 'pillar', x: -8.5, z: -11.5, s: 1.1 }, { name: 'pillar', x: -4, z: -13.4 },
      { name: 'pillar', x: 6.5, z: -13.2 }, { name: 'pillar', x: 10.8, z: -10.4, s: 1.1 }, { name: 'pillar', x: 13.6, z: -5.5 },
      { name: 'pillar_broken', x: 14.6, z: 1, s: 1.1 }, { name: 'pillar_broken', x: -12.6, z: -7.5 }, { name: 'rocks', x: -1.5, z: -11.5 },
      { name: 'rocks', x: 9, z: -8.8, s: 0.9 }, { name: 'bush', x: 4, z: -11.8, s: 0.8 }, { name: 'bush', x: -11, z: -11, s: 0.9 },
      // đảo tinh thể trôi ngoài rìa
      { name: 'rocks', x: -19, z: -16, s: 2.4, y: 2 }, { name: 'bush', x: 22, z: -15, s: 2, y: 3.4 }, { name: 'rocks', x: 26, z: -6, s: 2.2, y: 1 }, { name: 'bush', x: -24, z: -8, s: 1.8, y: 3 },
    ],
    scatter: [{ name: 'tallgrass', count: 20, min: 9.5, max: 13.5, s: [0.7, 1.2] }],
    fields: [
      { shape: 'star', color: 0xe8d4ff, count: 130, size: 0.17, opacity: 0.9, height: 12, drift: [0.15, 0.35, 0], sway: 0.6, wobble: 0.9, glow: true, twinkle: true },
      { shape: 'feather', color: 0xffffff, count: 30, size: 0.28, opacity: 0.9, height: 10, drift: [0.5, -0.5, 0.2], sway: 1, wobble: 0.8, spin: 0.9 },
      { shape: 'streak', color: 0xd0b8ff, count: 120, size: 0.12, opacity: 0.7, height: 13, drift: [3, 8, 0], sway: 0.2, wobble: 1, stretch: 0.14, glow: true, when: 'storm' },
    ],
    moods: [
      mood({ ambient: 0xf2e6ff, ground: 0xeee2ff, sky: 0xffffff, fog: 0x6d5aa8, fogNear: 24, fogFar: 74, glow: 0.6, shade: 0.35 }),
      mood({ ambient: 0xdcc8ff, ground: 0xc8b0f4, sky: 0xc6b4f4, fog: 0x4c3a90, fogNear: 22, fogFar: 64, glow: 0.85, storm: 0.45, shade: 0.45 }),
      mood({ ambient: 0xcfb4e8, ground: 0x9a80cc, sky: 0x7a64b4, fog: 0x281c58, fogNear: 18, fogFar: 60, glow: 1, storm: 1, shade: 0.6 }),
    ],
    extras: ['aurora', 'cloudsea'],
  },
};

export function arenaSpecOf(mapId: string): ArenaSpec {
  return ARENA_SPECS[mapId] ?? ARENA_SPECS['01-dawn-meadow'];
}
