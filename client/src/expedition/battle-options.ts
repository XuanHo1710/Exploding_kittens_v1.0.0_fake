/** Tuỳ chọn cảm giác trận đấu, nhớ trên máy người chơi. Đọc trực tiếp mỗi khung nên đổi là có hiệu lực ngay. */

const KEY = 'astral-expedition.battle-feel';

export interface BattleOptions {
  /** 0 tắt, 0.5 nhẹ, 1 đủ */
  shake: number;
  /** khung dừng khi trúng đòn + làm chậm khi đỡ hoàn hảo */
  hitStop: boolean;
  /** cảnh giới thiệu Trùm, chuyển pha, Phá Thế, đòn kết */
  scenes: boolean;
  /** Né kiểu cũ: đứng yên, canh Đỡ / Né / Phản theo nhịp như trước */
  classicDefense: boolean;
  /** Chất lượng hình: tự hạ khi máy chậm, hoặc giữ cố định */
  quality: 'auto' | 'high' | 'low';
}

function load(): BattleOptions {
  const o: BattleOptions = { shake: 1, hitStop: true, scenes: true, classicDefense: false, quality: 'auto' };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<BattleOptions>;
    if (raw.shake === 0 || raw.shake === 0.5 || raw.shake === 1) o.shake = raw.shake;
    if (typeof raw.hitStop === 'boolean') o.hitStop = raw.hitStop;
    if (typeof raw.scenes === 'boolean') o.scenes = raw.scenes;
    if (typeof raw.classicDefense === 'boolean') o.classicDefense = raw.classicDefense;
    if (raw.quality === 'auto' || raw.quality === 'high' || raw.quality === 'low') o.quality = raw.quality;
  } catch { /* chế độ riêng tư */ }
  return o;
}

export const battleOptions: BattleOptions = load();

export function setBattleOption<K extends keyof BattleOptions>(key: K, value: BattleOptions[K]): void {
  battleOptions[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(battleOptions)); } catch { /* chế độ riêng tư */ }
}
