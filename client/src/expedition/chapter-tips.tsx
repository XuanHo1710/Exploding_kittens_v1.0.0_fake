/**
 * Bảng "Chương mới": hiện ngay sau khi hạ Đại Trùm lần đầu, kể vùng kế tiếp cần chú ý gì.
 * Khí hậu và cơ chế Trùm lấy thẳng từ dữ liệu luật, nên không lệch khi cân bằng lại.
 * Đợt 013: thêm bẫy mới của vùng (luật bẫy ở agent 9, chỗ đặt ở agent 8) và một mẹo sinh tồn.
 * Bấm Enter / Space / chuột để đóng.
 */

import { useEffect } from 'react';
import { ENCOUNTER_MECHANICS, EXPEDITION_REALMS, realmSurvivalNoteVi } from './shared';
import './reward-fx.css';

interface TipLine { icon: string; head: string; text: string }
interface ChapterTip {
  title: string;
  lines: TipLine[];
  /** bẫy mới hay gặp ở vùng này (tối đa 2 dòng để bảng không quá dài) */
  hazards?: readonly HazardKind[];
  /** việc nên làm để giữ No, Ấm, Sức ở vùng này; ghép sau câu khí hậu */
  survivalVi?: string;
}

/** Các loại bẫy trên bản đồ (hợp đồng 4.2 trong specs/013-expedition-goty/contracts/ownership.md). */
export type HazardKind = 'ice' | 'thorns' | 'rockfall' | 'geyser' | 'dark' | 'heat' | 'push' | 'slow';

/** Cách nhận ra và cách qua từng loại bẫy. Bẫy không bao giờ hạ gục ai, chỉ làm mất chút Sức hoặc đẩy lùi. */
export const HAZARD_TIPS_VI: Readonly<Record<HazardKind, TipLine>> = {
  ice: { icon: '❄', head: 'Băng trơn', text: 'Bước lên là trượt theo đà, khó rẽ. Nhắm hướng trước rồi mới đi.' },
  thorns: { icon: '✷', head: 'Bụi gai', text: 'Đi qua thì chậm lại và mất chút Sức. Đang mệt thì đi đường vòng.' },
  rockfall: { icon: '◉', head: 'Đá rơi', text: 'Thấy bóng tròn dưới đất là đá sắp rơi. Chờ đá rơi xong rồi chạy qua.' },
  geyser: { icon: '⇈', head: 'Mạch phun', text: 'Đất sủi bọt rồi phun lên theo nhịp. Trúng là bị hất ra rìa. Chờ phun xong rồi qua.' },
  dark: { icon: '◐', head: 'Vùng tối', text: 'Chỉ thấy quanh mình. Có Đèn (làm ở Xưởng) thì thấy xa hơn.' },
  heat: { icon: '♨', head: 'Hơi nóng', text: 'Mất Sức chậm, nhưng người ấm lên. Đang lạnh thì đứng gần một lúc.' },
  push: { icon: '➶', head: 'Gió và dòng chảy', text: 'Đẩy bạn lệch đi một chút. Đi chéo ngược lại là qua.' },
  slow: { icon: '≈', head: 'Bùn, cát lún', text: 'Đi chậm hơn. Không mất gì cả.' },
};

/** Câu nhắc chung dưới các dòng bẫy. */
export const HAZARD_SAFE_VI = 'Bẫy không bao giờ hạ gục bạn và luôn có đường qua.';

/** Theo thứ tự vùng sắp mở (2 = sau chương I …). */
export const CHAPTER_TIPS: Record<number, ChapterTip> = {
  2: {
    title: 'Quái biết đổi đòn',
    lines: [
      { icon: '⚔', head: 'Mỗi quái có ba đòn', text: 'Một đòn hay dùng, một đòn thỉnh thoảng, một đòn hiếm. Không đòn nào ra quá hai lần liền.' },
      { icon: '👁', head: 'Đọc tên đòn', text: 'Bảng cảnh báo ghi tên đòn và nhịp của nó: dồn dập, trễ nhịp, hay đòn nhử.' },
      { icon: '⛨', head: 'Đỡ hẹp, Né rộng', text: 'Đỡ phải bấm sát nhịp mới ăn, nhưng được phản kích. Né dễ trúng hơn.' },
    ],
    hazards: ['ice', 'rockfall'],
    survivalVi: 'Làm sẵn vài Túi sưởi (3 Sợi cỏ, 2 Củi). Thấy báo "Sắp lạnh" thì dùng một cái, hoặc ghé lửa trại.',
  },
  3: {
    title: 'Tuyệt Kỹ và phím phản đòn',
    lines: [
      { icon: '☠', head: 'Quái có Tuyệt Kỹ', text: 'Màn hình tối lại, tên chiêu hiện đỏ. Đỡ và Né không ăn thua.' },
      { icon: 'W', head: 'Bấm phản đòn', text: 'Bấm W lúc vòng sáng khép lại. Trúng nhịp thì không mất máu, thêm 2 AP và đánh trả.' },
    ],
    hazards: ['heat', 'geyser'],
    survivalVi: 'Nấu sẵn vài bát cháo hoặc cá nướng trước khi đi xa.',
  },
  4: {
    title: 'Đòn đánh cả đội',
    lines: [
      { icon: '☄', head: 'Một đòn, cả đội', text: 'Có Tuyệt Kỹ nện cả đội cùng lúc. Bảng sẽ ghi "ĐÁNH TOÀN ĐỘI".' },
      { icon: 'W', head: 'Cả đội cùng trả', text: 'Phản đòn đúng nhịp thì ai cũng tránh được và cùng đánh trả.' },
    ],
    hazards: ['geyser', 'dark'],
    survivalVi: 'Súp nấm và trà vừa làm ấm người, vừa có lợi trong trận.',
  },
  5: {
    title: 'Giữ nhịp khi hỗn chiến',
    lines: [
      { icon: '♪', head: 'Nhịp lệch', text: 'Quái vùng sâu trộn nhịp nhanh, khựng, chậm. Nhìn tia loé trên đầu quái, đừng đếm thầm.' },
      { icon: '🔥', head: 'Chọn chỗ nghỉ', text: 'Nghỉ lửa trại hồi đồ dùng, nhưng quái thường quay lại. Gác Cổng và Trùm đã hạ thì không.' },
    ],
    hazards: ['rockfall', 'heat'],
    survivalVi: 'Ở đây khó lạnh, nên mang đồ ăn nhiều hơn Túi sưởi.',
  },
  6: {
    title: 'Đêm không dứt',
    lines: [
      { icon: '☾', head: 'Đừng đứng yên lâu', text: 'Mang sẵn món ăn và túi sưởi. Đèn cấp cao giúp đi đêm đỡ lạnh.' },
      { icon: '✚', head: 'Chuẩn bị đội hình', text: 'Nên có một người hồi máu trước khi lên Cực Quang.' },
    ],
    hazards: ['dark', 'thorns'],
  },
  7: {
    title: 'Trời thấp',
    lines: [
      { icon: '✧', head: 'Vùng cuối', text: 'Chỉ hai Gác Cổng, rồi tới Seraphina. Bảy đài lửa đã sáng gần đủ.' },
      { icon: '✎', head: 'Một lựa chọn', text: 'Sau trận cuối, hãy tìm Seraphina để nói chuyện. Chọn kết xong thì không đổi lại được.' },
    ],
    hazards: ['ice', 'push'],
    survivalVi: 'Trước trận cuối, nghỉ ở lửa trại rồi ăn một món mạnh.',
  },
};

/** Dòng bẫy mới của chương: tối đa 2, dòng cuối kèm câu nhắc rằng bẫy không hạ gục ai. */
export function hazardLines(tip: Pick<ChapterTip, 'hazards'>): TipLine[] {
  const list = (tip.hazards ?? []).slice(0, 2).map((h) => HAZARD_TIPS_VI[h]).filter(Boolean);
  return list.map((l, i) => ({ icon: l.icon, head: `Bẫy mới: ${l.head}`, text: i === list.length - 1 ? `${l.text} ${HAZARD_SAFE_VI}` : l.text }));
}

/** Dòng lấy từ dữ liệu vùng: khí hậu kèm mẹo sinh tồn, và cách đối phó Trùm. */
function realmLines(order: number, survivalVi?: string): TipLine[] {
  const realm = EXPEDITION_REALMS.find((r) => r.order === order);
  if (!realm) return [];
  const climate = [realmSurvivalNoteVi(realm.theme), survivalVi].filter(Boolean).join(' ');
  const boss = ENCOUNTER_MECHANICS[realm.bossAltar.bossId];
  return [
    ...(climate ? [{ icon: '☀', head: 'Khí hậu và sinh tồn', text: climate }] : []),
    ...(boss?.counterVi ? [{ icon: '♛', head: `Trùm: ${boss.nameVi}`, text: boss.counterVi }] : []),
  ];
}

export function ChapterTipModal({ order, onClose }: { order: number; onClose: () => void }) {
  const tip = CHAPTER_TIPS[order];
  const realm = EXPEDITION_REALMS.find((r) => r.order === order);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onClose(); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  // không có bảng cho vùng này thì đóng luôn, không để bảng chính chờ một hộp thoại vô hình
  useEffect(() => { if (!tip) onClose(); }, [tip, onClose]);
  if (!tip) return null;
  const lines = [...tip.lines, ...hazardLines(tip), ...realmLines(order, tip.survivalVi)];
  return (
    <div className="ct-root" role="dialog" aria-modal="true" aria-label={tip.title} onClick={onClose}>
      <div className="ct-card" style={{ maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <small className="ct-kicker">Chương {order - 1} hoàn thành · Mở khoá {realm?.nameVi ?? `Vùng ${order}`}</small>
        <h2>{tip.title}</h2>
        <ul>
          {lines.map((l, i) => (
            <li key={l.head} style={{ animationDelay: `${200 + i * 160}ms` }}>
              <i aria-hidden="true">{l.icon}</i>
              <div><b>{l.head}</b><span>{l.text}</span></div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onClose}>Đã hiểu <kbd>Enter</kbd></button>
      </div>
    </div>
  );
}
