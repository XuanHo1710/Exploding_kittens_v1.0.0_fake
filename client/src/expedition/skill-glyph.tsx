/** Ô icon một kỹ năng (atlas ui/skill-icons.png, ô 96 px). Menu, cây kỹ năng và thanh chiêu trong trận đều dùng cái này.
 *  Khung icon đã vẽ sẵn theo loại ô: đánh thường tròn, chủ động vuông vát, tuyệt kỹ vàng có ngọc, nội tại lục giác.
 *  `size` tuỳ chọn: không truyền thì giữ cỡ mặc định của ui.css. */
import type { CSSProperties } from 'react';
import skillAtlas from '../../../database-astral-expedition/ui/skill-icons.json';
import type { CombatSkillDefinition } from '../../../shared/src';
import { expeditionAssetUrl } from './store';
import './skill-icons.css';

export type SkillGlyphSize = 'sm' | 'md' | 'lg';

const positions = skillAtlas.positions as Record<string, number[]>;
const skillIconImage = `url("${expeditionAssetUrl('ui/skill-icons.png')}")`;
const atlasSize = `${skillAtlas.columns * 100}% ${skillAtlas.rows * 100}%`;

export function SkillGlyph({ skill, size }: { skill: CombatSkillDefinition; size?: SkillGlyphSize }) {
  const slot = positions[skill.skillId];
  if (slot) {
    const [column, row] = slot;
    const at = `${column * 100 / (skillAtlas.columns - 1)}% ${row * 100 / (skillAtlas.rows - 1)}%`;
    // biến CSS để lớp ánh lấp lánh của tuyệt kỹ dùng chính hình icon làm mặt nạ
    const style = {
      backgroundImage: skillIconImage, backgroundSize: atlasSize, backgroundPosition: at,
      '--skill-img': skillIconImage, '--skill-size': atlasSize, '--skill-pos': at,
    } as CSSProperties;
    const cls = `ui-glyph skill-icon skill-icon--${skill.slotKind}${size ? ` skill-icon--${size}` : ''}`;
    return <span className={cls} aria-hidden="true" data-skill-id={skill.skillId} style={style} />;
  }
  const key = `${skill.element.toLowerCase()}_${skill.vfxSpec.beamStyle ?? 'slash'}`;
  return <span className="ui-glyph" aria-hidden="true" style={{ backgroundImage: `url("${expeditionAssetUrl(`vfx/skills/${key}-effect.png`)}")` }} />;
}
