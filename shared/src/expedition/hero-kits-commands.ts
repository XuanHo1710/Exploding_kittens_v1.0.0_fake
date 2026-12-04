/**
 * Kiểu bấm khi ra đòn của 13 Anh Hùng. Không hai người nào trùng kiểu.
 * Client đọc `params` để dựng thao tác; kết quả chỉ là điểm từng nhịp đánh ('perfect' hoặc 'good').
 * Tắt thao tác trong Cài đặt = mọi nhịp được 'good'.
 *
 * `params` (số, thiếu thì client dùng mặc định trong ngoặc):
 * - rhythm       : windowMs (75)
 * - melody       : windowMs (90), lanes (3)
 * - alternate    : windowMs (85)
 * - hold_release : zone — bề rộng vùng 0..1 (0.14), center (0.86), fillMs (900)
 * - charge       : steps (3), stepMs (330), graceMs (260)
 * - sequence     : steps (3; chiêu cuối 4)
 * - paint        : steps (4; chiêu cuối 5)
 * - sweep        : sweeps (1 / 2 / 3 theo loại chiêu), zone (0.12), sweepMs (720)
 * - draw         : reactMs (270)
 * - balance      : zone (0.3), durationMs (1300..1900), force (1)
 * - tide         : crests (1 / 2 / 3), windowMs (90), periodMs (640)
 * - overheat     : limit (0.88), zone (0.13), durationMs (1500..2000)
 * - clock        : count (1 / 2 / 3), windowMs (85), fastMs (760)
 *
 * Kiểu 'during' (rhythm, melody, alternate) cần các nhịp của chiêu cách nhau ít nhất 220 ms.
 */

import type { AttackCommandSpec } from './combat-hooks';
import type { CombatSkillDefinition } from './types';

export type CommandOf = (skill: CombatSkillDefinition) => AttackCommandSpec | undefined;

const isUlt = (s: CombatSkillDefinition) => s.slotKind === 'ultimate';
const isBasic = (s: CombatSkillDefinition) => s.slotKind === 'basic';
/** giá trị theo loại chiêu: thường / kỹ năng / tuyệt kỹ */
const by = (s: CombatSkillDefinition, basic: number, active: number, ult: number) => (isBasic(s) ? basic : isUlt(s) ? ult : active);

function make(
  type: AttackCommandSpec['type'], timing: AttackCommandSpec['timing'], nameVi: string, howVi: string,
  params: (s: CombatSkillDefinition) => Readonly<Record<string, number>>,
): CommandOf {
  return (s) => ({ type, timing, nameVi, howVi, params: params(s) });
}

export const HERO_COMMANDS: Readonly<Record<string, CommandOf>> = {
  gustave_blade: make('rhythm', 'during', 'Nhịp Gió', 'Bấm đúng lúc từng nhát kiếm chạm địch.',
    (s) => ({ windowMs: by(s, 85, 78, 70) })),
  celine_prism: make('paint', 'before', 'Nét Cọ', 'Vạch theo nét mẫu bằng phím hướng.',
    (s) => ({ steps: by(s, 3, 4, 5) })),
  bastian_aegis: make('balance', 'before', 'Trụ Khiên', 'Giữ con trỏ trong vùng sáng đang trôi.',
    (s) => ({ zone: by(s, 0.34, 0.28, 0.24), durationMs: by(s, 1300, 1600, 1900), force: by(s, 0.9, 1, 1.15) })),
  lyra_frostbow: make('hold_release', 'before', 'Kéo Dây', 'Giữ để kéo cung, thả khi vạch vào vùng sáng.',
    (s) => ({ zone: by(s, 0.17, 0.14, 0.1), center: by(s, 0.84, 0.86, 0.88), fillMs: by(s, 700, 950, 1300) })),
  kestrel_dune: make('sequence', 'before', 'Bước Múa', 'Bấm nhanh chuỗi hướng hiện trên màn hình.',
    (s) => ({ steps: by(s, 3, 4, 5) })),
  nereus_tide: make('tide', 'before', 'Đỉnh Sóng', 'Bấm đúng lúc con sóng lên tới đỉnh.',
    (s) => ({ crests: by(s, 1, 2, 3), windowMs: by(s, 100, 90, 85), periodMs: by(s, 720, 640, 600) })),
  corvus_night: make('draw', 'before', 'Rình Mồi', 'Chờ ánh trăng loé lên rồi bấm thật nhanh.',
    (s) => ({ reactMs: by(s, 300, 270, 250) })),
  ignis_valkyrie: make('overheat', 'before', 'Nung Thương', 'Giữ để nung mũi thương, thả sát vạch đỏ mà không vượt.',
    (s) => ({ limit: by(s, 0.86, 0.88, 0.9), zone: by(s, 0.16, 0.13, 0.1), durationMs: by(s, 1500, 1700, 2000) })),
  marina_abyss: make('melody', 'during', 'Nốt Biển Sâu', 'Bấm phím của làn khi nốt rơi tới vạch.',
    (s) => ({ windowMs: by(s, 95, 90, 85), lanes: 3 })),
  aurelia_eclipse: make('sweep', 'before', 'Kim Nhật Nguyệt', 'Bấm khi kim quét qua cung sáng.',
    (s) => ({ sweeps: by(s, 1, 2, 3), zone: by(s, 0.14, 0.12, 0.11), sweepMs: by(s, 780, 720, 660) })),
  seraph_glacier: make('charge', 'before', 'Nén Băng', 'Giữ để nén băng qua từng nấc, thả ở nấc cao nhất. Quá tay thì nứt.',
    (s) => ({ steps: by(s, 2, 3, 4), stepMs: by(s, 330, 330, 360), graceMs: by(s, 280, 260, 220) })),
  lumina_chrono: make('clock', 'before', 'Hai Kim', 'Bấm khi kim phút trùng kim giờ.',
    (s) => ({ count: by(s, 1, 2, 3), windowMs: by(s, 95, 85, 80), fastMs: by(s, 860, 760, 700) })),
  jung_afterglow: make('alternate', 'during', 'Song Ảnh', 'Bấm luân phiên hai phím theo từng nhát chém.',
    (s) => ({ windowMs: by(s, 95, 85, 80) })),
};
