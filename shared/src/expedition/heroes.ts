/**
 * Danh mục 13 Anh Hùng và toàn bộ kỹ năng của họ (nguồn dữ liệu gốc).
 * Cơ chế chiến đấu riêng của từng người nằm ở `hero-kits.ts`; trạng thái ở `combat-rules.ts`.
 */

import type { CombatSkillDefinition, ElementType, HeroDefinition, HeroInstance, HeroRole } from './types';

const HERO_SPRITE_SPEC = {
  cellSize: 192 as const,
  cols: 6 as const,
  rows: 6 as const,
  movementCellSize: 64 as const,
  movementCols: 6 as const,
  movementDirs: 4 as const,
  movementLoops: ['idle', 'walk'] as const,
};

type Beam = 'slash' | 'ray' | 'meteor' | 'wave' | 'sigil';
/** [uy lực, Phá Thế, mốc ms] của một nhịp đánh */
type Beat = readonly [number, number, number];

interface SkillRow {
  id: string;
  name: string;
  sum: string;
  ap?: number;
  /** mặc định một mục tiêu; không có nhịp đánh thì mặc định cả đội */
  scope?: CombatSkillDefinition['targetScope'];
  beats?: readonly Beat[];
  heal?: number;
  shield?: number;
  apAlly?: number;
  apGain?: number;
  spd?: number;
  vuln?: number;
  beam?: Beam;
}

const SLOTS = ['basic', 'active', 'active', 'ultimate', 'passive', 'active', 'active', 'active'] as const;

/** Thứ tự 8 dòng: đòn thường, kỹ năng 1, kỹ năng 2, tuyệt kỹ, nội tại, _focus, _ward, _surge. Nhịp viết tay, không ai giống ai. */
function heroSkills(heroId: string, el: ElementType, role: HeroRole, rows: readonly SkillRow[]): CombatSkillDefinition[] {
  return rows.map((r, i) => {
    const slotKind = SLOTS[i];
    const offensive = Boolean(r.beats?.length);
    return {
      skillId: r.id,
      heroId,
      slotKind,
      nameVi: r.name,
      summaryVi: r.sum,
      element: el,
      apCost: r.ap ?? 0,
      apGain: r.apGain ?? (slotKind === 'basic' ? 1 : 0),
      targetScope: r.scope ?? (slotKind === 'passive' ? 'self' : offensive ? 'single_enemy' : 'all_allies'),
      hits: offensive
        ? r.beats!.map(([powerMult, breakDamage, timedHitOffsetMs]) => ({ powerMult, breakDamage, timedHitOffsetMs }))
        : slotKind === 'passive' ? [] : [{ powerMult: 0, breakDamage: 0, timedHitOffsetMs: 320 }],
      canTriggerBreak: offensive && (slotKind !== 'basic' || role === 'Breaker'),
      healRatio: r.heal,
      shieldRatio: r.shield,
      apGrantAlly: r.apAlly,
      speedBuffTurns: r.spd,
      vulnDebuffTurns: r.vuln,
      vfxSpec: { castId: `${r.id}_cast`, effectId: `${r.id}_fx`, beamStyle: r.beam ?? (offensive ? 'slash' : 'sigil') },
    };
  });
}

const SKILL_ROWS: readonly CombatSkillDefinition[][] = [
  heroSkills('gustave_blade', 'Verdant', 'Striker', [
    { id: 'gus_basic', name: 'Song Phong', sum: 'Hai nhát kiếm mảnh, nhát sau nặng hơn. Hồi 1 AP.', beats: [[0.42, 8, 260], [0.64, 10, 560]] },
    { id: 'gus_gale_lunge', name: 'Lướt Gió Đâm', sum: 'Lướt tới đâm hai nhịp, gây Xuất Huyết. Rẻ, hợp để nối chiêu.', ap: 2, beats: [[0.6, 10, 300], [1.0, 16, 700]] },
    { id: 'gus_overcharge', name: 'Đạn Vỡ Thế', sum: 'Hai phát súng ma đạo, phá thế mạnh và gây Phá Giáp.', ap: 4, beats: [[0.9, 20, 420], [1.35, 30, 980]], beam: 'ray' },
    { id: 'gus_ult_tempest', name: 'Bão Chữ Thập', sum: 'Bốn nhịp kiếm bão lên mọi địch, kích nổ Xuất Huyết.', ap: 7, scope: 'all_enemies', beats: [[0.5, 12, 300], [0.6, 14, 560], [0.85, 17, 900], [1.25, 24, 1360]], beam: 'meteor' },
    { id: 'gus_passive', name: 'Dấu Tiên Phong', sum: 'Nhịp hoàn hảo của Miran mạnh 140% (người khác 125%). Đỡ đòn: thêm 1 Gió. Né đòn: được lặp chiêu một lần mà không tan Gió.' },
    { id: 'gustave_blade_focus', name: 'Bước Nhử', sum: 'Một nhát nhử rất rẻ, dùng để giữ mạch đổi chiêu.', ap: 1, beats: [[0.85, 16, 420]] },
    { id: 'gustave_blade_ward', name: 'Màn Gió', sum: 'Cả đội có giáp mỏng và Gia Tốc. Lần tới lặp chiêu không tan Gió.', ap: 3, shield: 0.18, spd: 1 },
    { id: 'gustave_blade_surge', name: 'Gió Lùa Năm Cửa', sum: 'Năm nhịp nhanh dần lên mọi địch.', ap: 5, scope: 'all_enemies', beats: [[0.3, 8, 320], [0.34, 8, 600], [0.4, 8, 860], [0.5, 10, 1100], [0.76, 14, 1330]], beam: 'wave' },
  ]),
  heroSkills('celine_prism', 'Solar', 'Luminary', [
    { id: 'cel_basic', name: 'Nét Nắng', sum: 'Quệt một nét sáng. Hồi 1 AP.', beats: [[0.95, 15, 340]] },
    { id: 'cel_radiant_mend', name: 'Pha Màu Lành', sum: 'Hồi máu cả đội, Tái Sinh, đồng đội nhận 1 AP.', ap: 3, heal: 0.72, apAlly: 1 },
    { id: 'cel_sun_brand', name: 'Ấn Nắng', sum: 'Hai nhịp sáng, gây Lộ Sơ Hở và đặt Ấn Săn.', ap: 3, beats: [[0.55, 12, 320], [1.05, 24, 800]], vuln: 2, beam: 'ray' },
    { id: 'cel_ult_aurora_canvas', name: 'Bình Minh Trên Vải', sum: 'Hồi máu lớn, dựng giáp, đồng đội nhận 2 AP. Mỗi màu trộn đang có trên tranh làm chiêu mạnh thêm; đủ ba màu thì thành Bức Tranh Trọn.', ap: 6, heal: 1.1, shield: 0.36, apAlly: 2, beam: 'wave' },
    { id: 'cel_passive', name: 'Hơi Ấm Xưởng Vẽ', sum: 'Vào trận cả đội có thêm 1 AP. Đỡ đòn: người ít AP nhất nhận 1 AP. Né đòn: cọ no màu.' },
    { id: 'celine_prism_focus', name: 'Phác Thảo', sum: 'Một nét nhẹ và làm cọ no màu: lần trộn sau mạnh hơn, màu không bị trôi.', ap: 1, beats: [[0.6, 10, 300]], beam: 'ray' },
    { id: 'celine_prism_ward', name: 'Vải Bạt', sum: 'Căng vải che cả đội: giáp và Kiên Thủ.', ap: 3, shield: 0.26 },
    { id: 'celine_prism_surge', name: 'Vẩy Sơn', sum: 'Ba vệt sơn lên mọi địch. Đỏ gây Thiêu Đốt, Lam gây Trì Hoãn, Vàng đặt Ấn Săn.', ap: 5, scope: 'all_enemies', beats: [[0.5, 12, 300], [0.65, 14, 700], [1.05, 20, 1240]], beam: 'wave' },
  ]),
  heroSkills('bastian_aegis', 'Pyre', 'Vanguard', [
    { id: 'bas_basic', name: 'Nện Khiên', sum: 'Một cú nện nặng, trả góp 15% Nợ Thép vào mặt địch. Hồi 1 AP.', beats: [[0.95, 24, 430]] },
    { id: 'bas_bulwark', name: 'Đứng Chắn', sum: 'Dựng giáp cho cả đội và chọn một người để đỡ thay trong hai lượt. Không chọn ai thì tự Khiêu Khích.', ap: 3, shield: 0.42 },
    { id: 'bas_anvil_crush', name: 'Đe Đòi Nợ', sum: 'Hai cú giáng, trả nửa hoặc toàn bộ Nợ Thép. Trả đúng hạn thì nặng gấp rưỡi.', ap: 4, beats: [[0.7, 20, 520], [1.15, 36, 1180]] },
    { id: 'bas_ult_bastion', name: 'Thành Lũy Nung', sum: 'Ba đợt sóng lửa lên mọi địch, trả hết nợ cho cả phe địch, phần lãi thành giáp cho đội.', ap: 6, scope: 'all_enemies', beats: [[0.6, 18, 420], [0.7, 20, 900], [1.15, 26, 1540]], shield: 0.3, beam: 'wave' },
    { id: 'bas_passive', name: 'Khiên Dội', sum: 'Phản kích mạnh 165% và trả ngay một phần nợ. Đỡ đòn cũng ghi nợ. Né đòn làm rơi bớt nợ.' },
    { id: 'bastian_aegis_focus', name: 'Gánh Lấy', sum: 'Khiêu Khích hai lượt, dựng giáp cho mình và ghi sẵn một khoản nợ.', ap: 2, scope: 'self', shield: 0.35 },
    { id: 'bastian_aegis_ward', name: 'Chuyển Nợ', sum: 'Đổi 40% Nợ Thép thành giáp cho cả đội, kèm Kiên Thủ.', ap: 3, shield: 0.2 },
    { id: 'bastian_aegis_surge', name: 'Rung Nền', sum: 'Hai cú dậm rất chậm và nặng lên mọi địch, gây Trì Hoãn.', ap: 6, scope: 'all_enemies', beats: [[0.95, 22, 620], [1.5, 30, 1480]], beam: 'wave' },
  ]),
  heroSkills('lyra_frostbow', 'Frost', 'Breaker', [
    { id: 'lyr_basic', name: 'Tên Băng', sum: 'Một mũi tên gọn, có thể gây Tê Cóng. Hồi 1 AP.', beats: [[0.98, 26, 380]], beam: 'ray' },
    { id: 'lyr_triple_icicle', name: 'Ba Mũi Nhũ Băng', sum: 'Ba mũi tên vào một địch, nhịp hoàn hảo để lại điểm yếu.', ap: 3, beats: [[0.45, 16, 300], [0.5, 18, 520], [0.85, 24, 980]], beam: 'ray' },
    { id: 'lyr_hail_volley', name: 'Mưa Đá', sum: 'Hai đợt tên lên mọi địch, gây Trì Hoãn và Lộ Sơ Hở.', ap: 4, scope: 'all_enemies', beats: [[0.7, 20, 500], [0.95, 24, 1150]], vuln: 2, beam: 'meteor' },
    { id: 'lyr_ult_zero_arrow', name: 'Mũi Tên Độ Không', sum: 'Một mũi tên duy nhất, Phá Thế cực lớn. Buông ở nấc ngắm sâu nhất thì xuyên mọi khiên.', ap: 6, beats: [[3.0, 85, 1150]], beam: 'ray' },
    { id: 'lyr_passive', name: 'Mắt Tuyết', sum: 'Phá Thế thêm 30%. Né đòn giữ nguyên đường ngắm và sâu thêm một nấc. Trúng đòn thì mất sạch.' },
    { id: 'lyra_frostbow_focus', name: 'Nín Thở', sum: 'Không bắn. Ngắm sâu thêm hai nấc và nhận Tập Trung.', ap: 1, scope: 'self' },
    { id: 'lyra_frostbow_ward', name: 'Lùi Vào Tuyết', sum: 'Chặn hẳn đòn kế tiếp nhắm vào mình, đường ngắm không vỡ.', ap: 2, scope: 'self' },
    { id: 'lyra_frostbow_surge', name: 'Dệt Tên', sum: 'Bốn loạt tên lên mọi địch, loạt cuối dày nhất.', ap: 6, scope: 'all_enemies', beats: [[0.38, 12, 360], [0.45, 12, 560], [0.55, 14, 900], [1.0, 24, 1420]], beam: 'wave' },
  ]),
  heroSkills('kestrel_dune', 'Solar', 'Striker', [
    { id: 'kes_basic', name: 'Đao Cát', sum: 'Hai nhát rất nhanh. Hồi 1 AP.', beats: [[0.44, 8, 200], [0.6, 8, 360]] },
    { id: 'kes_mirage_step', name: 'Bước Ảo', sum: 'Cả đội Gia Tốc và Tập Trung, đồng đội nhận 1 AP. Vẫn tính là một bước múa.', ap: 3, spd: 2, apAlly: 1 },
    { id: 'kes_sand_flurry', name: 'Loạn Đao Cát', sum: 'Năm nhát dồn dập vào một địch, gây Xuất Huyết.', ap: 4, beats: [[0.32, 6, 220], [0.34, 6, 370], [0.36, 6, 520], [0.45, 8, 840], [0.85, 12, 1250]] },
    { id: 'kes_ult_golden_fang', name: 'Nanh Vàng', sum: 'Sáu nhát đao lên mọi địch. Mỗi kết điệu khác nhau đã múa làm chiêu mạnh thêm.', ap: 7, scope: 'all_enemies', beats: [[0.36, 7, 240], [0.36, 7, 420], [0.4, 8, 600], [0.5, 8, 900], [0.5, 8, 1080], [0.86, 14, 1520]], beam: 'wave' },
    { id: 'kes_passive', name: 'Sải Cồn Cát', sum: 'Thêm 12 tốc độ. Né đòn: kết điệu sau mạnh hơn. Đỡ đòn: bước sau có tác dụng gấp đôi. Trúng đòn: trượt mất bước cuối.' },
    { id: 'kestrel_dune_focus', name: 'Đảo Gót', sum: 'Một bước chém ngắn và rẻ để nối điệu.', ap: 1, beats: [[0.82, 14, 260]] },
    { id: 'kestrel_dune_ward', name: 'Màn Cát', sum: 'Tung cát che mình, chặn hẳn một đòn. Vẫn tính là một bước múa.', ap: 2, scope: 'self' },
    { id: 'kestrel_dune_surge', name: 'Vòng Cát Lớn', sum: 'Ba vòng đao rộng dần lên mọi địch.', ap: 5, scope: 'all_enemies', beats: [[0.55, 12, 280], [0.7, 14, 560], [0.95, 18, 1060]], beam: 'wave' },
  ]),
  heroSkills('nereus_tide', 'Tide', 'Luminary', [
    { id: 'ner_basic', name: 'Nốt Bọt', sum: 'Triều lên: đánh nhẹ và chữa người yếu nhất. Triều xuống: đánh mạnh. Hồi 1 AP.', beats: [[0.95, 18, 420]], beam: 'wave' },
    { id: 'ner_coral_grace', name: 'Suối San Hô', sum: 'Triều lên: hồi máu cả đội, Tái Sinh. Triều xuống: dòng rút quật một địch hai nhịp, gây Trì Hoãn.', ap: 3, heal: 0.9 },
    { id: 'ner_riptide_chord', name: 'Dây Sóng Ngược', sum: 'Triều lên: giáp nước và thanh tẩy cả đội. Triều xuống: ba lớp sóng lên mọi địch, gây Suy Yếu.', ap: 4, scope: 'all_enemies', beats: [[0.5, 12, 380], [0.55, 14, 780], [0.8, 18, 1240]], beam: 'wave' },
    { id: 'ner_ult_leviathan_hymn', name: 'Thánh Ca Đại Dương', sum: 'Triều lên: hồi máu rất lớn, thanh tẩy, Gia Tốc, đồng đội nhận 2 AP. Triều xuống: bốn cột nước lên mọi địch, đồng đội nhận 1 AP.', ap: 6, heal: 1.35, apAlly: 2, spd: 2, beam: 'wave' },
    { id: 'ner_passive', name: 'Hơi Thở Biển', sum: 'Né đòn: hồi 8% máu và dồn sóng. Đỡ đòn: con nước đứng lại thêm một lượt. Trúng đòn: sóng dồn vỡ một bậc.' },
    { id: 'nereus_tide_focus', name: 'Giữ Con Nước', sum: 'Chọn giữ hoặc đổi con nước ngay, dồn thêm một bậc sóng.', ap: 1, scope: 'self' },
    { id: 'nereus_tide_ward', name: 'Vòm Bọt', sum: 'Giáp cho cả đội. Triều lên thì dày hơn.', ap: 3, shield: 0.24 },
    { id: 'nereus_tide_surge', name: 'Sóng Đổi Dòng', sum: 'Ba đợt sóng lên mọi địch, chữa đội theo sát thương gây ra.', ap: 5, scope: 'all_enemies', beats: [[0.45, 12, 420], [0.6, 14, 880], [0.9, 18, 1300]], beam: 'wave' },
  ]),
  heroSkills('corvus_night', 'Astral', 'Breaker', [
    { id: 'cor_basic', name: 'Lưỡi Hái Câm', sum: 'Hai nhát im lặng. Đánh con mồi thì thêm dấu săn. Hồi 1 AP.', beats: [[0.4, 10, 340], [0.66, 14, 480]] },
    { id: 'cor_umbra_mark', name: 'Khắc Dấu Đêm', sum: 'Chọn con mồi và đặt hai dấu săn, gây Suy Yếu.', ap: 3, beats: [[0.6, 20, 420], [1.05, 28, 620]] },
    { id: 'cor_reaper_arc', name: 'Vòng Gặt', sum: 'Ba vòng hái lên mọi địch. Chọn rình thêm dấu hoặc gặt hết dấu.', ap: 4, scope: 'all_enemies', beats: [[0.5, 14, 460], [0.55, 14, 640], [0.85, 20, 1200]], beam: 'wave' },
    { id: 'cor_ult_abyss_Bell', name: 'Chuông Tận', sum: 'Một nhát kết liễu chia bốn nhịp. Mục tiêu dưới 25% máu hoặc đang Choáng nhận thêm nhiều sát thương; hạ gục thì đánh tiếp.', ap: 7, beats: [[0.45, 16, 500], [0.5, 18, 680], [0.6, 20, 860], [1.75, 36, 1620]], beam: 'meteor' },
    { id: 'cor_passive', name: 'Kẻ Đi Săn', sum: 'Đánh mục tiêu Choáng Phá Thế mạnh hơn. Né đòn: ẩn mình từ lượt địch sau. Đỡ đòn: lộ mình nhưng đặt dấu lên kẻ vừa ra tay. Trúng đòn: mất ẩn và một dấu.' },
    { id: 'corvus_night_focus', name: 'Móc Lẻ', sum: 'Một nhát móc, kéo con mồi ra đòn chậm lại.', ap: 2, beats: [[1.25, 26, 560]] },
    { id: 'corvus_night_ward', name: 'Tan Vào Đêm', sum: 'Ẩn mình: đòn nhắm riêng vào Corvin sẽ đánh vào bóng. Đòn đầu từ bóng chắc chắn chí mạng.', ap: 2, scope: 'self' },
    { id: 'corvus_night_surge', name: 'Bầy Quạ', sum: 'Ba đợt quạ lên mọi địch, kẻ yếu nhất bị mổ nặng hơn.', ap: 6, scope: 'all_enemies', beats: [[0.6, 14, 400], [0.6, 14, 560], [1.15, 22, 1240]], beam: 'wave' },
  ]),
  heroSkills('ignis_valkyrie', 'Pyre', 'Striker', [
    { id: 'ign_basic', name: 'Đâm Lửa', sum: 'Hai mũi thương, có thể gây Thiêu Đốt. Hồi 1 AP.', beats: [[0.5, 9, 320], [0.62, 11, 620]] },
    { id: 'ign_magma_dive', name: 'Lao Dung Nham', sum: 'Nhảy vọt rồi cắm thương, gây Thiêu Đốt.', ap: 3, beats: [[0.55, 10, 620], [1.5, 24, 860]], beam: 'meteor' },
    { id: 'ign_cinder_sweep', name: 'Quét Than Đỏ', sum: 'Hai vòng thương lên mọi địch, gây Thiêu Đốt.', ap: 4, scope: 'all_enemies', beats: [[0.8, 16, 460], [1.1, 22, 900]], beam: 'wave' },
    { id: 'ign_ult_valkyrie_star', name: 'Sao Nữ Chiến', sum: 'Dồn hết nhiệt vào bốn cột thương lên mọi địch, kích nổ Thiêu Đốt. Không gây quá nhiệt.', ap: 7, scope: 'all_enemies', beats: [[0.55, 12, 420], [0.65, 14, 820], [0.8, 16, 1180], [1.3, 22, 1640]], beam: 'meteor' },
    { id: 'ign_passive', name: 'Ý Chí Than Hồng', sum: 'Từ 70 nhiệt: chí mạng thêm 25% nhưng chịu thêm 20% sát thương. Đỡ đòn: tăng nhiệt. Né đòn: nguội bớt.' },
    { id: 'ignis_valkyrie_focus', name: 'Nhóm Lò', sum: 'Không đánh. Tăng 35 nhiệt và nhận Cường Lực.', ap: 1, scope: 'self' },
    { id: 'ignis_valkyrie_ward', name: 'Xả Van', sum: 'Xả hết nhiệt thành giáp hơi nước cho cả đội và Thiêu Đốt mọi địch. Càng nóng giáp càng dày.', ap: 2, shield: 0.08 },
    { id: 'ignis_valkyrie_surge', name: 'Biển Lửa', sum: 'Ba đợt lửa nặng dần lên mọi địch, tăng thêm nhiều nhiệt.', ap: 6, scope: 'all_enemies', beats: [[0.55, 14, 520], [0.8, 16, 900], [1.3, 22, 1420]], beam: 'wave' },
  ]),
  heroSkills('marina_abyss', 'Tide', 'Breaker', [
    { id: 'mar_basic', name: 'Roi Vực', sum: 'Hai nhịp roi nước. Hồi 1 AP.', beats: [[0.46, 12, 320], [0.56, 14, 600]] },
    { id: 'mar_vortex_bind', name: 'Xoáy Trói', sum: 'Ba nhịp xoáy vào một địch, gây Trì Hoãn và Lộ Sơ Hở.', ap: 3, beats: [[0.42, 16, 320], [0.5, 18, 640], [0.88, 24, 960]], vuln: 2, beam: 'wave' },
    { id: 'mar_abyss_geyser', name: 'Mạch Ngầm', sum: 'Hai cột nước lên mọi địch, gây Suy Yếu. Đang có khúc ca thì mạnh hơn.', ap: 4, scope: 'all_enemies', beats: [[0.75, 22, 500], [1.1, 28, 1000]], beam: 'meteor' },
    { id: 'mar_ult_maelstrom', name: 'Kết Khúc', sum: 'Dứt khúc ca đang ngân thành bốn nhịp xoáy lên mọi địch. Khúc còn dài, còn mạnh thì đòn càng nặng.', ap: 7, scope: 'all_enemies', beats: [[0.5, 18, 380], [0.6, 18, 760], [0.75, 20, 1140], [1.1, 28, 1620]], beam: 'wave' },
    { id: 'mar_passive', name: 'Áp Lực Đáy Sâu', sum: 'Đánh đúng điểm yếu hồi 1 AP mỗi chiêu. Đỡ đòn: thêm một hơi giữ khúc. Né đòn: rơi nốt vừa hát. Trúng đòn nặng: khúc ca đứt.' },
    { id: 'marina_abyss_focus', name: 'Lấy Hơi', sum: 'Không đánh. Thêm hai hơi và một nốt.', ap: 1, scope: 'self' },
    { id: 'marina_abyss_ward', name: 'Màng Nước', sum: 'Giáp cho cả đội, kèm một nốt.', ap: 3, shield: 0.24 },
    { id: 'marina_abyss_surge', name: 'Hải Lưu Ngầm', sum: 'Ba nhịp dòng ngầm lên mọi địch.', ap: 6, scope: 'all_enemies', beats: [[0.65, 16, 420], [0.75, 18, 760], [1.15, 24, 1260]], beam: 'wave' },
  ]),
  heroSkills('aurelia_eclipse', 'Solar', 'Striker', [
    { id: 'aur_basic', name: 'Chẻ Nắng', sum: 'Hai nhát đại kiếm chậm. Ở thế Nguyệt hồi thêm 1 AP. Hồi 1 AP.', beats: [[0.5, 10, 380], [0.68, 12, 860]] },
    { id: 'aur_solar_cleave', name: 'Ba Đường Nhật Nguyệt', sum: 'Ba nhát đại kiếm vào một địch, gây Phá Giáp.', ap: 4, beats: [[0.6, 12, 420], [0.75, 14, 880], [1.2, 18, 1400]] },
    { id: 'aur_eclipse_nova', name: 'Vành Nhật Quầng', sum: 'Ba vòng sáng lên mọi địch. Thế Nhật gây Thiêu Đốt, thế Nguyệt gây Suy Yếu.', ap: 5, scope: 'all_enemies', beats: [[0.65, 14, 480], [0.7, 14, 900], [1.05, 20, 1460]], vuln: 2, beam: 'wave' },
    { id: 'aur_ult_judgement', name: 'Phán Quyết Thiên Thực', sum: 'Bốn nhát phán quyết lên mọi địch. Trong Nhật Thực thì mạnh hơn nhiều, nhát cuối chắc chắn chí mạng, rồi Nhật Thực tắt.', ap: 8, scope: 'all_enemies', beats: [[0.6, 16, 460], [0.75, 18, 960], [0.95, 20, 1420], [1.6, 26, 2060]], beam: 'meteor' },
    { id: 'aur_passive', name: 'Vương Miện Thực', sum: 'Chí mạng mạnh thêm 25%, hạ gục hoặc Phá Thế hồi 1 AP. Đỡ đòn: đầy thêm thế đang đứng. Né đòn: đầy thêm thế kia. Trúng đòn: vơi thế đang đứng.' },
    { id: 'aurelia_eclipse_focus', name: 'Cân Quỹ Đạo', sum: 'Không đánh. Đầy thêm một nấc cho bên đang vơi hơn.', ap: 1, scope: 'self' },
    { id: 'aurelia_eclipse_ward', name: 'Vành Chắn', sum: 'Giáp cho cả đội. Thế Nhật thêm Cường Lực, thế Nguyệt thêm Tái Sinh.', ap: 3, shield: 0.24 },
    { id: 'aurelia_eclipse_surge', name: 'Hai Vầng Va', sum: 'Hai nhát rất nặng lên mọi địch.', ap: 6, scope: 'all_enemies', beats: [[1.0, 20, 620], [1.65, 28, 1520]], beam: 'wave' },
  ]),
  heroSkills('seraph_glacier', 'Frost', 'Vanguard', [
    { id: 'ser_basic', name: 'Kiếm Sương', sum: 'Hai nhát kiếm băng, kết thêm một mảnh giáp. Hồi 1 AP.', beats: [[0.48, 12, 360], [0.58, 14, 760]] },
    { id: 'ser_glacier_crown', name: 'Vương Miện Băng', sum: 'Kết hai mảnh giáp, Khiêu Khích, dựng giáp và Kiên Thủ cho cả đội.', ap: 3, shield: 0.46 },
    { id: 'ser_shatter_lance', name: 'Thương Vỡ Băng', sum: 'Ba nhịp đâm, phóng kèm số mảnh giáp đã chọn. Mục tiêu Tê Cóng nặng, đóng băng hoặc Choáng thì Đập Vỡ.', ap: 4, beats: [[0.55, 18, 460], [0.6, 20, 820], [0.95, 26, 1360]], beam: 'ray' },
    { id: 'ser_ult_eternal_winter', name: 'Đông Vĩnh Hằng', sum: 'Bốn nhịp bão tuyết lên mọi địch, bắn hết mảnh giáp vào từng kẻ, dựng giáp cho đội.', ap: 7, scope: 'all_enemies', beats: [[0.55, 16, 500], [0.6, 16, 920], [0.7, 18, 1320], [1.1, 24, 1860]], shield: 0.36, beam: 'meteor' },
    { id: 'ser_passive', name: 'Trận Kiếm Băng', sum: 'Phản kích mạnh 160% và phóng thêm một mảnh giáp. Mỗi nhịp đỡ kết một mảnh (tối đa hai mỗi lượt địch). Né đòn làm rơi một mảnh.' },
    { id: 'seraph_glacier_focus', name: 'Kết Băng', sum: 'Không đánh. Kết ba mảnh giáp.', ap: 1, scope: 'self' },
    { id: 'seraph_glacier_ward', name: 'Chia Giáp', sum: 'Bẻ hai mảnh giáp chia cho đồng đội yếu nhất thành khiên chặn một đòn. Cả đội có giáp mỏng.', ap: 3, shield: 0.18 },
    { id: 'seraph_glacier_surge', name: 'Nứt Sông Băng', sum: 'Ba nhịp nứt đất lên mọi địch, gây Tê Cóng.', ap: 6, scope: 'all_enemies', beats: [[0.6, 16, 540], [0.75, 18, 960], [1.15, 24, 1560]], beam: 'wave' },
  ]),
  heroSkills('lumina_chrono', 'Astral', 'Luminary', [
    { id: 'lum_basic', name: 'Hạt Giờ', sum: 'Hai hạt sáng, đẩy lượt của địch lùi nhẹ. Hồi 1 AP.', beats: [[0.46, 10, 300], [0.54, 10, 780]], beam: 'ray' },
    { id: 'lum_astral_surge', name: 'Dòng Giờ', sum: 'Hồi máu cả đội, Cường Lực, và kéo lượt của đồng đội chậm nhất lên sớm nửa vòng kèm 2 AP.', ap: 3, heal: 0.8 },
    { id: 'lum_starfall_prism', name: 'Vọng Âm', sum: 'Hai nhịp sao lên mọi địch, rồi lặp lại đòn đánh gần nhất của đồng đội bằng sức của người đó.', ap: 4, scope: 'all_enemies', beats: [[0.6, 18, 420], [0.85, 22, 960]], vuln: 2, beam: 'meteor' },
    { id: 'lum_ult_symphony', name: 'Tua Ngược Thiên Hà', sum: 'Trả lại phần lớn máu cả đội vừa mất, thanh tẩy, dựng giáp, đồng đội nhận 2 AP.', ap: 7, heal: 0.8, shield: 0.36, apAlly: 2, beam: 'wave' },
    { id: 'lum_passive', name: 'Phúc Lành Cực Quang', sum: 'Đầu lượt của Luma cả đội hồi 5% máu. Né đòn: kim nhích một giờ. Đỡ đòn: kẻ tấn công bị đẩy lùi lượt. Trúng đòn: kim giật lùi một giờ.' },
    { id: 'lumina_chrono_focus', name: 'Vặn Kim', sum: 'Không đánh. Vặn kim từ 1 tới 5 giờ mà không làm địch nhanh hơn.', ap: 1, scope: 'self' },
    { id: 'lumina_chrono_ward', name: 'Ngưng Giây', sum: 'Giáp cho cả đội và đẩy lùi lượt của mọi địch.', ap: 3, shield: 0.2 },
    { id: 'lumina_chrono_surge', name: 'Mưa Sao Lệch Giờ', sum: 'Bốn nhịp sao không đều lên mọi địch, gây Trì Hoãn.', ap: 6, scope: 'all_enemies', beats: [[0.4, 12, 280], [0.5, 12, 760], [0.6, 14, 920], [0.85, 20, 1560]], beam: 'wave' },
  ]),
  // SSS · Jung — iaido katana + cước Taekwondo, phong cách đường phố Seoul lúc rạng đông
  heroSkills('jung_afterglow', 'Solar', 'Striker', [
    { id: 'jung_basic', name: 'Rút Hanbit', sum: 'Rút kiếm, đá móc, bổ gót: ba nhịp. Hồi 1 AP.', beats: [[0.36, 8, 260], [0.36, 8, 500], [0.52, 10, 780]] },
    { id: 'jung_afterimage', name: 'Lướt Tàn Ảnh', sum: 'Bốn nhát xuyên mục tiêu, gây Lộ Sơ Hở.', ap: 3, beats: [[0.45, 9, 260], [0.45, 9, 490], [0.5, 10, 720], [0.8, 14, 1120]], vuln: 2 },
    { id: 'jung_neon_cyclone', name: 'Lốc Cước Neon', sum: 'Ba vòng đá xoay lên mọi địch, phá thế mạnh.', ap: 4, scope: 'all_enemies', beats: [[0.6, 18, 320], [0.7, 18, 640], [1.05, 24, 1060]], beam: 'wave' },
    { id: 'jung_ult_daybreak', name: 'Rạng Đông Seoul', sum: 'Sáu nhát rạng đông lên mọi địch, rồi mọi tàn ảnh trên sân nổ cùng lúc.', ap: 8, scope: 'all_enemies', beats: [[0.45, 12, 300], [0.45, 12, 540], [0.5, 14, 780], [0.55, 14, 1020], [0.65, 16, 1260], [1.3, 28, 1860]], beam: 'meteor' },
    { id: 'jung_passive', name: 'Áo Khoác Mở', sum: 'Chí mạng hồi 1 AP (mỗi chiêu một lần). Mất càng nhiều máu đánh càng mạnh. Né đòn: để lại tàn ảnh trên kẻ tấn công. Đỡ đòn: tàn ảnh nổ sớm. Trúng đòn: vết mới nhất mờ đi.' },
    { id: 'jung_afterglow_focus', name: 'Đốt Nhịp Tim', sum: 'Mất 10% máu hiện có, nhận 2 AP và một Dư Quang.', ap: 0, apGain: 2, scope: 'self' },
    { id: 'jung_afterglow_ward', name: 'Bóng Thế Thân', sum: 'Để lại một bóng chặn hẳn một đòn cho mình và thêm Gia Tốc.', ap: 2, scope: 'self', spd: 1 },
    { id: 'jung_afterglow_surge', name: 'Vệt Đèn Đêm', sum: 'Bốn vệt sáng lên mọi địch.', ap: 6, scope: 'all_enemies', beats: [[0.45, 10, 280], [0.5, 10, 520], [0.6, 12, 800], [1.0, 20, 1240]], beam: 'wave' },
  ]),
];

/** 5 kỹ năng chính mỗi người */
const ALL_SKILL_GROUPS: CombatSkillDefinition[][] = SKILL_ROWS.map((g) => g.slice(0, 5));
export const EXPEDITION_SKILLS: readonly CombatSkillDefinition[] = ALL_SKILL_GROUPS.flat();
/** 3 kỹ năng phụ mỗi người (_focus, _ward, _surge) */
const EXTRA_SKILLS = SKILL_ROWS.flatMap((g) => g.slice(5));
export const EXPEDITION_SKILLS_BY_ID: Readonly<Record<string, CombatSkillDefinition>> = Object.fromEntries(
  [...EXPEDITION_SKILLS, ...EXTRA_SKILLS].map((s) => [s.skillId, s]),
);

export function heroCombatSkillIds(hero: HeroDefinition): string[] {
  return [...hero.skillIds.slice(1, 4), ...EXTRA_SKILLS.filter((skill) => skill.heroId === hero.heroId).map((skill) => skill.skillId)];
}

export function configuredSkillIds(hero: HeroDefinition, owned: HeroInstance, learned: readonly string[]): string[] {
  const allowed = heroCombatSkillIds(hero).filter((id) => learned.includes(id));
  return [...new Set(owned.equippedSkillIds ?? allowed)].filter((id) => allowed.includes(id)).slice(0, 6);
}

function skillTuple(idx: number): readonly [string, string, string, string, string] {
  const g = ALL_SKILL_GROUPS[idx];
  return [g[0].skillId, g[1].skillId, g[2].skillId, g[3].skillId, g[4].skillId];
}

export const EXPEDITION_HEROES: readonly HeroDefinition[] = [
  {
    heroId: 'gustave_blade',
    nameVi: 'Miran',
    titleVi: 'Lữ Khách Phong Kiếm',
    rarity: 'SR',
    element: 'Verdant',
    role: 'Striker',
    starter: true,
    weaponVi: 'Rapier & Arcane Pistol',
    loreVi: 'Đội trưởng tiền trạm của Đoàn Thám Hiểm, bậc thầy kết hợp kiếm pháp tốc độ và phát bắn phá thế.',
    accentHex: '#34d399',
    baseStats: { hp: 583, atk: 95, def: 56, spd: 112, critRate: 0.17, critDmg: 1.55 },
    growthPerLevel: { hp: 42, atk: 6.7, def: 3.9, spd: 1.2, critRate: 0.003, critDmg: 0.01 },
    skillIds: skillTuple(0),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'celine_prism',
    nameVi: 'Karen',
    titleVi: 'Người Đọc Màu Lửa',
    rarity: 'SR',
    element: 'Solar',
    role: 'Luminary',
    starter: true,
    weaponVi: 'Prism Dye Staff',
    loreVi: 'Con gái thợ nhuộm. Nhìn màu lửa là biết nó đói hay no. Pha màu để tiếp sức cho đồng đội.',
    accentHex: '#fbbf24',
    baseStats: { hp: 562, atk: 76, def: 56, spd: 114, critRate: 0.08, critDmg: 1.45 },
    growthPerLevel: { hp: 40.5, atk: 5.6, def: 3.9, spd: 1.2, critRate: 0.002, critDmg: 0.006 },
    skillIds: skillTuple(1),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'bastian_aegis',
    nameVi: 'Park',
    titleVi: 'Thiết Vệ Cổ Thành',
    rarity: 'R',
    element: 'Pyre',
    role: 'Vanguard',
    starter: true,
    weaponVi: 'Forge Tower Shield',
    loreVi: 'Người lính gác già mang tấm khiên rèn từ lửa núi, đứng mũi chịu sào trước mọi đòn càn quét của Trùm.',
    accentHex: '#f97316',
    baseStats: { hp: 760, atk: 62, def: 82, spd: 92, critRate: 0.05, critDmg: 1.3 },
    growthPerLevel: { hp: 54.7, atk: 4.6, def: 5.7, spd: 0.9, critRate: 0.001, critDmg: 0.004 },
    skillIds: skillTuple(2),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'lyra_frostbow',
    nameVi: 'Se Ok',
    titleVi: 'Cung Thủ Tuyết Vũ',
    rarity: 'SSR',
    element: 'Frost',
    role: 'Breaker',
    starter: false,
    weaponVi: 'Ice Longbow',
    loreVi: 'Thợ săn vùng Đỉnh Tuyết Vĩnh Cửu, mỗi loạt tên bắn ra đều nhắm thẳng vào khe hở giáp của đối phương.',
    accentHex: '#38bdf8',
    baseStats: { hp: 472, atk: 116, def: 35, spd: 126, critRate: 0.27, critDmg: 1.95 },
    growthPerLevel: { hp: 34, atk: 8.6, def: 2.5, spd: 1.5, critRate: 0.004, critDmg: 0.016 },
    skillIds: skillTuple(3),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'kestrel_dune',
    nameVi: 'Kai',
    titleVi: 'Vũ Giả Cát Vàng',
    rarity: 'R',
    element: 'Solar',
    role: 'Striker',
    starter: false,
    weaponVi: 'Crescent Twin Blades',
    loreVi: 'Chiến binh du mục lướt trên bão cát với tốc độ chớp nhoáng, luôn chiếm quyền ra đòn trước kẻ thù.',
    accentHex: '#eab308',
    baseStats: { hp: 400, atk: 98, def: 30, spd: 122, critRate: 0.24, critDmg: 1.85 },
    growthPerLevel: { hp: 28.8, atk: 7.3, def: 2.1, spd: 1.5, critRate: 0.004, critDmg: 0.016 },
    skillIds: skillTuple(4),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'nereus_tide',
    nameVi: 'Nerio',
    titleVi: 'Thủy Pháp Sư',
    rarity: 'R',
    element: 'Tide',
    role: 'Luminary',
    starter: false,
    weaponVi: 'Coral Harp',
    loreVi: 'Nhạc công canh giữ thềm Thủy Cung, dùng giai điệu biển sâu xoa dịu vết thương và dựng khiên bọt nước.',
    accentHex: '#06b6d4',
    baseStats: { hp: 520, atk: 70, def: 52, spd: 112, critRate: 0.08, critDmg: 1.45 },
    growthPerLevel: { hp: 37.4, atk: 5.2, def: 3.6, spd: 1.2, critRate: 0.002, critDmg: 0.006 },
    skillIds: skillTuple(5),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'corvus_night',
    nameVi: 'Corvin',
    titleVi: 'Ảnh Khách Đêm Thâu',
    rarity: 'SR',
    element: 'Astral',
    role: 'Breaker',
    starter: false,
    weaponVi: 'Moon Scythe',
    loreVi: 'Kẻ hành quyết thầm lặng đến từ Vùng Ban Đêm, chuyên phá tan thế phòng ngự của những cự thú khổng lồ.',
    accentHex: '#a855f7',
    baseStats: { hp: 432, atk: 106, def: 32, spd: 124, critRate: 0.24, critDmg: 1.85 },
    growthPerLevel: { hp: 31.1, atk: 7.8, def: 2.2, spd: 1.5, critRate: 0.004, critDmg: 0.016 },
    skillIds: skillTuple(6),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'ignis_valkyrie',
    nameVi: 'Rhea',
    titleVi: 'Hỏa Thương Nữ Vương',
    rarity: 'SR',
    element: 'Pyre',
    role: 'Striker',
    starter: false,
    weaponVi: 'Magma Spear',
    loreVi: 'Nữ chiến tướng từng đơn thương độc mã vượt qua Miệng Núi Lửa, mỗi mũi thương rơi xuống như sao băng.',
    accentHex: '#ef4444',
    baseStats: { hp: 648, atk: 112, def: 52, spd: 102, critRate: 0.06, critDmg: 1.35 },
    growthPerLevel: { hp: 46.7, atk: 8.3, def: 3.6, spd: 1.2, critRate: 0.001, critDmg: 0.005 },
    skillIds: skillTuple(7),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'marina_abyss',
    nameVi: 'Mara',
    titleVi: 'Thánh Nữ Thủy Cung',
    rarity: 'SR',
    element: 'Tide',
    role: 'Breaker',
    starter: false,
    weaponVi: 'Tide Whip',
    loreVi: 'Người nắm giữ dòng hải lưu ngầm, trói chặt và bẻ gãy nhịp tấn công của mọi kẻ địch ngáng đường.',
    accentHex: '#2563eb',
    baseStats: { hp: 623, atk: 91, def: 62, spd: 112, critRate: 0.10, critDmg: 1.45 },
    growthPerLevel: { hp: 42, atk: 6.7, def: 3.9, spd: 1.2, critRate: 0.003, critDmg: 0.01 },
    skillIds: skillTuple(8),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'aurelia_eclipse',
    nameVi: 'Aurelia',
    titleVi: 'Kiếm Thánh Nhật Thực',
    rarity: 'SSR',
    element: 'Solar',
    role: 'Striker',
    starter: false,
    weaponVi: 'Apocalypse Greatsword',
    loreVi: 'Huyền thoại bất bại khoác áo choàng vàng đen, nhát chém Nhật Thực của cô có thể chẻ đôi cả tầng mây đêm.',
    accentHex: '#facc15',
    baseStats: { hp: 708, atk: 123, def: 57, spd: 104, critRate: 0.09, critDmg: 1.45 },
    growthPerLevel: { hp: 51, atk: 9.1, def: 4, spd: 1.2, critRate: 0.001, critDmg: 0.005 },
    skillIds: skillTuple(9),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'seraph_glacier',
    nameVi: 'Soren',
    titleVi: 'Băng Đế Vĩnh Hằng',
    rarity: 'SSR',
    element: 'Frost',
    role: 'Vanguard',
    starter: false,
    weaponVi: 'Everfrost Sword',
    loreVi: 'Đế vương vùng tuyết trắng; bất kỳ kẻ nào dám vung đòn vào khiên băng của chàng đều hứng chịu mưa kiếm phản kích.',
    accentHex: '#60a5fa',
    baseStats: { hp: 897, atk: 73, def: 97, spd: 96, critRate: 0.08, critDmg: 1.4 },
    growthPerLevel: { hp: 64.6, atk: 5.4, def: 6.8, spd: 0.9, critRate: 0.001, critDmg: 0.004 },
    skillIds: skillTuple(10),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'lumina_chrono',
    nameVi: 'Luma',
    titleVi: 'Tinh Nữ Quang Phổ',
    rarity: 'SSR',
    element: 'Astral',
    role: 'Luminary',
    starter: false,
    weaponVi: 'Aurora Orb',
    loreVi: 'Sứ giả bước xuống từ dải Quang Phổ Mây Trời Ban Đêm, xoay chuyển dòng thời gian và thắp sáng cả đội hình.',
    accentHex: '#e879f9',
    baseStats: { hp: 614, atk: 83, def: 61, spd: 116, critRate: 0.11, critDmg: 1.55 },
    growthPerLevel: { hp: 44.2, atk: 6.1, def: 4.3, spd: 1.2, critRate: 0.002, critDmg: 0.006 },
    skillIds: skillTuple(11),
    spriteSpec: HERO_SPRITE_SPEC,
  },
  {
    heroId: 'jung_afterglow',
    nameVi: 'Jung',
    titleVi: 'Kẻ Xé Rạng Đông',
    rarity: 'SSS',
    element: 'Solar',
    role: 'Striker',
    starter: false,
    weaponVi: 'Hanbit Katana',
    loreVi: 'Cô gái đường phố Seoul rơi qua khe nứt neon vào các cõi. Tóc đen gợn xoăn chạm vai, áo khoác đen để mở trên sơ mi trắng. Jung chiến đấu bằng thanh Hanbit và những cú đá Taekwondo nhanh hơn ánh rạng đông.',
    accentHex: '#ff9a2e',
    baseStats: { hp: 760, atk: 134, def: 60, spd: 116, critRate: 0.16, critDmg: 1.6 },
    growthPerLevel: { hp: 54, atk: 9.9, def: 4.2, spd: 1.4, critRate: 0.0015, critDmg: 0.006 },
    skillIds: skillTuple(12),
    spriteSpec: HERO_SPRITE_SPEC,
  },
];

export const EXPEDITION_HEROES_BY_ID: Readonly<Record<string, HeroDefinition>> = Object.fromEntries(
  EXPEDITION_HEROES.map((h) => [h.heroId, h]),
);

export const STARTER_HERO_IDS = ['gustave_blade', 'celine_prism', 'bastian_aegis'] as const;

/** Lối đánh của từng anh hùng, một dòng (đầy đủ ở HeroKit.styleVi / descVi). */
export const HERO_STYLE_VI: Record<string, string> = {
  gustave_blade: 'Gió Nối · đổi chiêu liên tục', celine_prism: 'Bảng Màu · trộn màu nuôi đội', bastian_aegis: 'Nợ Thép · đỡ thay rồi đòi nợ',
  lyra_frostbow: 'Đường Ngắm · bắn tỉa, sợ trúng đòn', kestrel_dune: 'Điệu Múa Cát · xếp bước thành kết điệu', nereus_tide: 'Con Nước · lúc chữa lúc đánh',
  corvus_night: 'Bóng Săn · ẩn mình, kết liễu', ignis_valkyrie: 'Lò Nhiệt · càng nóng càng mạnh', marina_abyss: 'Khúc Ca Vực Sâu · đòn kéo dài nhiều lượt',
  aurelia_eclipse: 'Nhật – Nguyệt · cân hai thế kiếm', seraph_glacier: 'Giáp Băng · giáp cũng là đạn', lumina_chrono: 'Kim Đồng Hồ · chỉnh thứ tự lượt',
  jung_afterglow: 'Tàn Ảnh · vết chém nổ chậm',
};
