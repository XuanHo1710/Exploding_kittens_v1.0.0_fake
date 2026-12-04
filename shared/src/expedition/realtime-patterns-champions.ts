/** Mẫu hiểm hoạ của 7 Quán Quân. Chiêu đổi số nhịp (Mùa Gặt, Trào Nồi, Bảy Ngọn) dùng phần đầu của mẫu. */
import { aim, arc, at, cut, hunt, low, mark, ring, safe, shots, spot, strip, table, tiles, volley, wave, wedge, type PatternTable } from './realtime-patterns-kit';

export const CHAMPION_PATTERNS: PatternTable = {
  ...table('verdant', {
    champ_straw_sickle: [arc(30, 150, 0.22, { speed: 2.4 }), arc(150, 30, 0.22, { speed: 2.4 })],
    champ_straw_crow_flock: [volley(70, 2, 10, { x: -0.6 }), volley(110, 2, 10, { x: 0.6 }), volley(80, 2, 10, { x: -0.4 }), volley(100, 2, 10, { x: 0.4 })],
    champ_straw_thresh: [wave(0, -1.2, { speed: 1.6 }), [spot(0, 0, 0.44), wave(0, -1.2, { speed: 1.4 })]],
    champ_straw_harvest: [[strip(90, -0.5, 0, 0.36), mark(0.18)], strip(90, -0.15, 0, 0.36), strip(90, 0.2, 0, 0.36), [strip(90, 0.55, 0, 0.36), mark(0.18)], [strip(0, 0, 0, 0.5, { aimed: true, warnMs: 760 })]],
  }),
  ...table('frost', {
    champ_post_ice_letter: [shots(1, 0, { speed: 2.2, radius: 0.13 }), shots(3, 36, { speed: 2, radius: 0.12 })],
    champ_post_cold_breath: [wedge(65, 48), wedge(115, 48)],
    champ_post_stamp_wheel: [spot(0, 0, 0.3), at(0.3), at(0.3), at(0.4)],
    champ_post_long_night: [safe(-0.5, 0.15, 0.44), safe(-0.25, 0.5, 0.44), safe(0.3, 0.5, 0.44), safe(0.55, 0.1, 0.46)],
  }),
  ...table('solar', {
    champ_cook_ladle: [at(0.38), arc(40, 140, 0.26, { speed: 2.2 })],
    champ_cook_fire_sand: [[wedge(58, 26), mark()], wedge(90, 24), [wedge(122, 26), mark()]],
    champ_cook_taste: [spot(0, 0, 0.18), [at(0.46, { warnMs: 780 }), spot(0, 0.75, 0.3)]],
    champ_cook_boil_over: [spot(0, 0, 0.36), [spot(0.45, 0.15, 0.34), mark(0.18)], [spot(-0.1, 0.5, 0.34), mark(0.18)], [spot(-0.5, 0, 0.34), mark(0.18)], [spot(-0.1, -0.45, 0.34), mark(0.18)], [at(0.36)]],
  }),
  ...table('tide', {
    champ_anchor_chain_whip: [cut(55, 0.26), cut(125, 0.28)],
    champ_anchor_swing: [arc(106, 186, 0.28, { x: 0.9, z: -0.6, speed: 2 }), arc(74, -6, 0.28, { x: -0.9, z: -0.6, speed: 2 })],
    champ_anchor_hook: [cut(90, 0.22), cut(90, 0.22), hunt(0.38, 0.95)],
    champ_anchor_drop: [ring(0.5, 0.5), [ring(1.4, 0.85), mark(0.22)], [at(0.5, { warnMs: 820 })]],
  }),
  ...table('pyre', {
    champ_hollow_greatblade: [cut(90, 0.46, { warnMs: 780 }), cut(45, 0.46, { warnMs: 780 })],
    champ_hollow_ember_fan: [shots(3, 44, { speed: 2 }), shots(5, 64, { speed: 2 }), shots(7, 90, { speed: 2 })],
    champ_hollow_drag_blade: [hunt(0.26, 0.85), hunt(0.28, 0.85), strip(90, 0, 0, 0.42, { aimed: true })],
    champ_hollow_last_watch: [safe(0.48, 0.2, 0.42, { warnMs: 980 }), safe(0.1, 0.56, 0.44, { warnMs: 980 })],
  }),
  ...table('astral', {
    champ_patch_paw: [spot(-0.3, 0, 0.38), spot(0.3, 0, 0.38), at(0.42)],
    champ_patch_stuffing: [volley(90, 7, 90, { speed: 1.9 }), volley(90, 5, 72, { speed: 1.9 })],
    champ_patch_hug: [at(0.4), safe(0, -0.5, 0.42, { aimed: true, warnMs: 860 })],
    champ_patch_tumble: [low(90, { speed: 1.9 }), low(60, { speed: 1.9 }), low(120, { speed: 1.9 }), [at(0.52, { warnMs: 820 })]],
    champ_lantern_spark: [hunt(0.2, 0.7), hunt(0.24, 0.75), hunt(0.28, 0.8)],
    champ_lantern_flare: [tiles(0, 0.6, { warnMs: 820 }), [tiles(1, 0.6, { warnMs: 820 }), mark(0.2)]],
    champ_lantern_halo: [wave(0, -0.9, { speed: 1.6 }), wave(0, -0.9, { speed: 1.7 }), ring(0.6, 0.6)],
    champ_lantern_seven: [wedge(90, 20), [wedge(70, 22), mark(0.18)], [wedge(54, 24), mark(0.18)], [wedge(76, 20), mark(0.18)], wedge(98, 20), [wedge(120, 22), mark(0.18)], [aim(0.3), spot(0, 0.5, 0.3)]],
  }),
};
