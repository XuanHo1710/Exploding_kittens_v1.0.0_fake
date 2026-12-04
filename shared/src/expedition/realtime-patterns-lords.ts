/** Mẫu hiểm hoạ của 7 Đại Trùm và quái chúng gọi ra. Mỗi chiêu một mẫu riêng. */
import { aim, arc, at, cut, fan, hunt, low, mark, ray, ring, safe, shots, spot, strip, table, tiles, volley, wall, wave, wedge, type PatternTable } from './realtime-patterns-kit';

// Sylvan Warden: đều nhịp, mọc từ dưới đất lên
const SYLVAN = table('verdant', {
  syl_vine_lash: [cut(60, 0.34), cut(120, 0.34)],
  syl_quake: [wave(0, -1.3, { speed: 1.7 }), wave(0, -1.3, { speed: 1.7, width: 0.2 })],
  syl_root_snare: [hunt(0.3, 0.8), hunt(0.36, 0.95)],
  syl_trunk_slam: [strip(90, 0, 0, 0.62, { warnMs: 900, aimed: true })],
  syl_thorn_tempest: [tiles(0, 0.5), [tiles(1, 0.5), mark()], tiles(0, 0.5)],
  syl_petal_feint: [shots(3, 40, { speed: 2.2 }), [strip(0, 0, 0, 0.5, { aimed: true, warnMs: 760 }), strip(90, 0, 0, 0.4, { aimed: true, warnMs: 760 })]],
  syl_spore_ring: [ring(0.5, 0.5), [ring(1.4, 0.9), mark(0.22)], ring(0.55, 0.55)],
  syl_canopy_fall: [spot(-0.45, -0.2, 0.46), spot(0.45, 0.1, 0.46), [at(0.4), spot(0, -0.6, 0.3)], [at(0.42), spot(0.5, 0.5, 0.36)]],
  // hàng gai: lối trống ở ±0.3, rồi ở 0 và ±0.6, rồi hàng nằm ngang
  syl_bramble_maze: [
    strip(90, 0, 0, 0.26, { count: 3, radius: 0.6, warnMs: 900 }),
    [strip(90, 0, 0, 0.26, { count: 4, radius: 0.6, warnMs: 820 }), mark(0.2, { warnMs: 640 })],
    strip(0, 0, 0, 0.26, { count: 3, radius: 0.6, warnMs: 820 }),
  ],
  syl_worldroot: [[strip(0, 0, -0.5, 0.5), mark()], strip(0, 0, 0, 0.5), [strip(0, 0, 0.5, 0.5), mark()], strip(90, 0, 0, 0.3, { count: 3, radius: 0.72 }), [strip(45, 0, 0, 0.42, { aimed: true }), strip(135, 0, 0, 0.42, { aimed: true })]],
});

// Boreal Chevalier: ba nhịp dồn, luôn chạy theo một hướng là thoát
const BOREAL = table('frost', {
  bor_triple_thrust: [cut(90, 0.26), cut(90, 0.26), cut(90, 0.3)],
  bor_hoof_beat: [[spot(-0.5, 0, 0.36), mark()], spot(0, 0, 0.36), [spot(0.5, 0, 0.36), mark()]],
  bor_lance_sweep: [arc(30, 150, 0.26, { speed: 2.6 }), arc(150, 30, 0.26, { speed: 2.6 }), arc(30, 150, 0.26, { speed: 2.6 })],
  bor_halt_feint: [at(0.24), at(0.24), [strip(90, 0, 0, 0.46, { aimed: true, warnMs: 720 })]],
  bor_blizzard_charge: [cut(70, 0.26), cut(70, 0.26), cut(70, 0.26), cut(110, 0.3), cut(110, 0.3)],
  bor_duel_thrust: [aim(0.2, { warnMs: 620 }), aim(0.2, { warnMs: 620 }), aim(0.2, { warnMs: 620 }), [aim(0.34, { warnMs: 760 })]],
  bor_moon_cleave: [[wedge(55, 46), mark()], wedge(90, 34), [wedge(125, 46), mark()]],
  bor_icicle_volley: [strip(0, 0, 0, 0.3), [strip(0, 0, 0.34, 0.3), mark(0.18)], [strip(0, 0, -0.34, 0.3), mark(0.18)], strip(0, 0, 0, 0.3, { aimed: true })],
  bor_glacier_wall: [wall(-0.5, 0.34, { speed: 1.7 }), wall(-0.42, 0.34, { speed: 1.7 })],
  bor_frost_cross: [
    [cut(0, 0.3, { warnMs: 900 }), cut(90, 0.3, { warnMs: 900 })],
    [cut(45, 0.3, { warnMs: 640 }), cut(135, 0.3, { warnMs: 640 })],
    [cut(0, 0.3, { warnMs: 760 }), cut(90, 0.3, { warnMs: 760 }), cut(45, 0.3, { warnMs: 760 }), cut(135, 0.3, { warnMs: 760 })],
  ],
  bor_polar_lance: [volley(59, 3, 14, { x: -0.9 }), volley(90, 1, 0, { x: 0 }), volley(121, 3, 14, { x: 0.9 }), cut(90, 0.3), cut(90, 0.3), [cut(90, 0.34)]],
});

// Chronos Khepri: kim đồng hồ, cát, mặt trời; chậm dần
const KHEPRI = table('solar', {
  chr_sun_beam: [ray(75, 0.3, { x: -0.4 }), ray(105, 0.3, { x: 0.4 }), aim(0.3)],
  chr_scarab_tide: [shots(3, 34, { speed: 1.7 }), shots(5, 70, { speed: 1.7 }), shots(3, 34, { speed: 1.75 })],
  chr_dune_wave: [low(90, { speed: 1.6 }), low(90, { speed: 1.4 })],
  chr_quicksand: [hunt(0.26, 0.7), hunt(0.32, 0.8), hunt(0.4, 0.9)],
  chr_meteor_sand: [spot(0, 0, 0.4), at(0.36), at(0.4), [at(0.44), spot(-0.6, -0.5, 0.3), spot(0.6, -0.5, 0.3)]],
  chr_echo_staff: [fan(26), fan(30), fan(36)],
  chr_hourglass_spin: [arc(50, 130, 0.2, { x: 0, z: -0.9, speed: 2.2 }), arc(140, 220, 0.2, { x: 0.9, z: 0, speed: 2.2 }), arc(230, 310, 0.22, { x: 0, z: 0.9, speed: 2 }), arc(-45, 45, 0.24, { x: -0.9, z: 0, speed: 1.9 })],
  chr_mirage_tick: [ring(0.4, 0.4, { aimed: true }), [at(0.5, { warnMs: 780 })]],
  chr_solar_ring: [[ring(1.5, 0.95), mark()], ring(0.6, 0.6), [ring(1.5, 0.95), mark(0.22)], ring(0.64, 0.64)],
  chr_sand_timers: [at(0.34, { warnMs: 1300 }), at(0.34, { warnMs: 1300 }), at(0.36, { warnMs: 1300 }), at(0.38, { warnMs: 1300 })],
  chr_time_split: [cut(90, 0.22), cut(30, 0.24), cut(150, 0.26), cut(0, 0.28), [cut(60, 0.28), cut(120, 0.28)]],
  chr_zero_hour: [wedge(90, 22), [wedge(64, 24), mark()], [wedge(116, 24), mark()], [wedge(48, 22), wedge(132, 22), spot(0, 0.2, 0.3)], safe(0.5, 0.3, 0.42)],
});

// Leviathan Sovereign: luôn đi thành cặp
const LEVIATHAN = table('tide', {
  lev_tidal_whip: [cut(75, 0.28), cut(105, 0.28), cut(80, 0.3), cut(100, 0.3)],
  lev_swell: [wave(-0.9, -1.1, { speed: 1.9 }), wave(0.9, -1.1, { speed: 1.9 })],
  lev_bubble_burst: [[spot(-0.4, 0.1, 0.34), mark()], [spot(0.4, 0.1, 0.34), mark()], [spot(0, -0.4, 0.34), at(0.28)], [spot(0, 0.5, 0.34), at(0.28)]],
  lev_tail_feint: [at(0.22), at(0.22), arc(20, 160, 0.34, { speed: 1.9 })],
  lev_tsunami: [low(90, { speed: 1.9 }), low(90, { speed: 1.9 }), wall(0.42, 0.34, { speed: 1.7 }), wall(0.36, 0.34, { speed: 1.7 })],
  lev_undertow: [ring(0.5, 0.5), [ring(1.4, 0.8), mark(0.22)]],
  lev_breach: [spot(0, 0, 0.62, { warnMs: 900 }), wave(0, -0.5, { speed: 1.6 })],
  lev_abyss_quad: [[wedge(60, 34), mark()], wedge(92, 26), [wedge(120, 34), mark()], wedge(88, 26)],
  lev_swallow: [fan(40, { warnMs: 720 }), fan(44, { warnMs: 760 })],
  lev_maelstrom: [
    [ring(1.65, 0.6, { warnMs: 900 }), mark(0.2)],
    [ring(1.2, 0.42, { warnMs: 860 }), mark(0.2)],
    [ring(0.95, 0.4, { warnMs: 860 }), mark(0.2)],
    spot(0, 0, 0.36, { warnMs: 900 }),
  ],
  lev_deluge: [wall(-0.45, 0.34, { speed: 1.8 }), wall(-0.38, 0.34, { speed: 1.8 }), wall(0.45, 0.34, { speed: 1.8 }), wall(0.38, 0.34, { speed: 1.8 }), wall(-0.48, 0.36, { speed: 1.8 }), wall(-0.4, 0.36, { speed: 1.8 })],
});

// Vulcan Titan: thưa và nặng, vùng to
const VULCAN = table('pyre', {
  vul_hammer: [at(0.58, { warnMs: 880 }), [at(0.5, { warnMs: 880 }), strip(0, 0, 0, 0.3, { aimed: true, warnMs: 880 })]],
  vul_eruption: [[spot(-0.5, 0, 0.45), spot(0.5, 0, 0.45), spot(0, 0, 0.3)], [spot(0, -0.55, 0.45), spot(0, 0.55, 0.45), at(0.3)]],
  vul_overheat: [safe(-0.5, 0.35, 0.44, { warnMs: 980 }), safe(0.5, -0.2, 0.44, { warnMs: 980 })],
  vul_slag_rain: [[at(0.44), spot(0.6, 0.4, 0.3)], [at(0.46), spot(-0.6, 0.4, 0.3)], [at(0.48), spot(0, -0.6, 0.3)]],
  vul_anvil_feint: [spot(0, 0, 0.34, { warnMs: 760 }), [at(0.66, { warnMs: 900 })]],
  vul_furnace_blast: [wedge(60, 70), wedge(120, 70), wedge(90, 46)],
  vul_chain_drag: [hunt(0.34, 0.9, { warnMs: 900 }), cut(90, 0.5, { warnMs: 820 })],
  vul_molten_wave: [low(60, { speed: 1.4 }), low(120, { speed: 1.4 })],
  vul_meteor_hunt: [hunt(0.32, 0.7, { warnMs: 980 }), hunt(0.33, 0.75, { warnMs: 900 }), [hunt(0.34, 0.8, { warnMs: 900 }), ring(1.6, 0.5, { warnMs: 900 })]],
  vul_cataclysm: [wave(0, -1.2, { speed: 1.5, width: 0.22 }), [spot(0, 0, 0.5), wave(0, -1.2, { speed: 1.5 })], [ring(1.6, 1.05, { warnMs: 940 }), mark(0.24, { warnMs: 940 })]],
  vul_sun_forge: [safe(0, -0.5, 0.44, { warnMs: 980 }), safe(-0.5, 0.3, 0.44, { warnMs: 980 }), safe(0.5, 0.3, 0.46, { warnMs: 980 })],
});

// Nocturne Weaver: nhịp đầu là nhử nhẹ, nhịp sau mới rộng
const NOCTURNE = table('astral', {
  noc_crescent: [at(0.2), at(0.32, { count: 3, width: 0.62, warnMs: 780 })],
  noc_moon_rain: [spot(0, 0, 0.22), [at(0.36), spot(-0.6, 0.2, 0.3), spot(0.6, 0.2, 0.3)], [at(0.36), spot(0, 0.6, 0.3)]],
  noc_needle_fan: [shots(1, 0), shots(7, 100, { speed: 2 })],
  noc_silk_snare: [hunt(0.18, 0.6), hunt(0.32, 0.9), hunt(0.36, 1)],
  noc_delayed_feint: [cut(45, 0.18), cut(135, 0.18), [cut(45, 0.36, { warnMs: 780 }), cut(135, 0.36, { warnMs: 780 })]],
  noc_moth_dance: [tiles(0, 0.44, { warnMs: 620 }), [tiles(1, 0.6), mark(0.18)], tiles(0, 0.6)],
  noc_mirror_court: [mark(0.2), cut(35, 0.3, { warnMs: 860 }), cut(145, 0.3, { warnMs: 860 }), [cut(70, 0.32, { warnMs: 900 }), cut(110, 0.32, { warnMs: 900 })]],
  noc_eclipse_storm: [at(0.2), ring(0.55, 0.55), [ring(1.5, 0.9), mark()], [cut(45, 0.32, { warnMs: 800 }), cut(135, 0.32, { warnMs: 800 })]],
  noc_last_night: [spot(0, 0, 0.2), safe(-0.5, 0.2, 0.42), safe(-0.46, -0.24, 0.42), safe(0.5, -0.2, 0.42), safe(0.46, 0.24, 0.42)],
});

// Seraphina: dải lụa, sao, cực quang; ngắn rồi dài
const SERAPHINA = table('astral', {
  sera_starblade: [cut(75, 0.26), cut(105, 0.26), cut(90, 0.34)],
  sera_nebula_wave: [wave(0, -1.2, { speed: 2.1, width: 0.14 }), wave(0, -1.2, { speed: 1.5, width: 0.18 })],
  sera_ribbon_spiral: [arc(-60, 60, 0.22, { x: -0.9, z: 0, speed: 2.8 }), arc(240, 120, 0.22, { x: 0.9, z: 0, speed: 2.8 }), arc(30, 150, 0.28, { speed: 2.2 })],
  sera_star_feint: [spot(0, 0, 0.22), [at(0.44, { warnMs: 780 }), ring(1.5, 0.5, { aimed: true, warnMs: 780 })]],
  sera_prism_ray: [ray(70, 0.24, { x: -0.5 }), ray(110, 0.24, { x: 0.5 }), ray(102, 0.26, { x: 0.3 }), ray(78, 0.26, { x: -0.3 })],
  sera_lost_call: [hunt(0.22, 0.7), hunt(0.26, 0.8), hunt(0.36, 0.95)],
  sera_comet_choir: [cut(30, 0.24), cut(30, 0.24), cut(150, 0.26), cut(150, 0.26), [at(0.4)]],
  sera_final_symphony: [[spot(-0.35, 0, 0.3), mark()], spot(0, 0, 0.3), wave(0, -1.3, { speed: 1.8 }), [spot(0.35, 0, 0.32), mark()], [ring(1.5, 0.95, { warnMs: 900 }), mark(0.22)]],
  sera_prism_lighthouse: [
    arc(20, 160, 0.22, { x: 0, z: -0.9, speed: 1.6, warnMs: 900 }),
    arc(160, 20, 0.22, { x: 0, z: -0.9, speed: 1.6, warnMs: 900 }),
    aim(0.32, { warnMs: 900 }),
  ],
  sera_first_light: [safe(-0.5, 0.12, 0.44), safe(-0.42, 0.4, 0.44), safe(0.5, 0.3, 0.44), safe(0.54, 0, 0.44), safe(0, -0.56, 0.44), safe(-0.3, -0.5, 0.46)],
});

const BROOD = table(undefined, {
  steed_gallop: [spot(0.5, 0.2, 0.34), spot(0, 0.2, 0.34), spot(-0.5, 0.2, 0.34)],
  arm_lash: [cut(20, 0.28), cut(160, 0.28)],
  shade_cut: [cut(90, 0.18), cut(0, 0.36, { warnMs: 760 })],
});

export const LORD_PATTERNS: PatternTable = Object.fromEntries(
  Object.entries({ ...SYLVAN, ...BOREAL, ...KHEPRI, ...LEVIATHAN, ...VULCAN, ...NOCTURNE, ...SERAPHINA, ...BROOD }).filter(([, h]) => h.length > 0),
);
