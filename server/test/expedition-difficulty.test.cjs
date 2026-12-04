const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../dist/shared/src/index.js');

const OK = { hp: 1, atk: 0.8, spd: 1.2, window: 1.5, beatCap: 0.4 };

test('bốn mức: hồ sơ lạ hoặc cũ lùi về Chuẩn, không ném lỗi', () => {
  assert.equal(S.difficultyTuningOf({}), S.DIFFICULTY_TUNING.standard);
  assert.equal(S.difficultyTuningOf({ difficulty: 'story' }), S.DIFFICULTY_TUNING.story);
  assert.equal(S.difficultyTuningOf({ difficulty: 'hard' }), S.DIFFICULTY_TUNING.hard);
  assert.equal(S.difficultyTuningOf({ difficulty: 'nightmare' }), S.DIFFICULTY_TUNING.standard);
  assert.equal(S.difficultyTuningOf({ difficulty: 'custom' }), S.DIFFICULTY_TUNING.standard);
  assert.deepEqual(S.difficultyTuningOf({ difficulty: 'custom', customDifficulty: OK }), OK);
  assert.deepEqual(S.difficultySnapshot({ difficulty: 'custom', customDifficulty: { ...OK, hp: 99 } }), { difficulty: 'standard' });
  assert.deepEqual(S.difficultySnapshot({}), { difficulty: 'standard' });
});

test('ba mức có sẵn xếp đúng thứ tự dễ tới khó, trần một nhịp dưới 100% máu', () => {
  const { story, standard, hard } = S.DIFFICULTY_TUNING;
  for (const k of ['hp', 'atk', 'beatCap']) assert.ok(story[k] < standard[k] && standard[k] < hard[k], k);
  assert.ok(story.window > standard.window && standard.window > hard.window);
  for (const d of [story, standard, hard]) assert.ok(d.beatCap < 1);
  // mức có sẵn nằm trong tầm của thanh kéo: người chơi chép được
  for (const d of [story, standard, hard]) assert.ok(S.parseCustomDifficulty(d), JSON.stringify(d));
});

test('máy chủ chặn số lạ: thiếu ô, chữ, NaN, vô cực, ngoài thanh kéo, mảng, nguyên mẫu', () => {
  for (const raw of [null, 1, 'x', [], {}, { ...OK, hp: undefined }, { ...OK, atk: '1' }, { ...OK, spd: NaN }, { ...OK, spd: Infinity }, { ...OK, window: 5 }, { ...OK, beatCap: 1 }, { ...OK, hp: 0 }, { ...OK, hp: -1 }]) {
    assert.equal(S.parseCustomDifficulty(raw), null, JSON.stringify(raw));
  }
  assert.equal(S.parseCustomDifficulty(Object.create(OK)), null, 'không đọc thuộc tính thừa kế');
  // thuộc tính thừa bị bỏ, số lẻ bị kéo về nấc
  assert.deepEqual(S.parseCustomDifficulty({ ...OK, hp: 1.03, reward: 99 }), { ...OK, hp: 1.05 });
  for (const [k, lim] of Object.entries(S.CUSTOM_DIFFICULTY_SLIDERS)) {
    assert.equal(S.parseCustomDifficulty({ ...OK, [k]: lim.min })[k], lim.min);
    assert.equal(S.parseCustomDifficulty({ ...OK, [k]: lim.max })[k], lim.max);
  }
});

test('đổi mức: sai thì hồ sơ giữ nguyên, đúng thì ghi cờ đã chọn', () => {
  const p = { difficulty: 'story', flags: { x: 1 } };
  assert.equal(S.needsDifficultyChoice(p), true);
  for (const raw of [{}, { difficulty: 'easy' }, { difficulty: 'custom' }, { difficulty: 'custom', custom: { ...OK, hp: 100 } }]) {
    const before = JSON.stringify(p);
    assert.ok(S.applyDifficultyChoice(p, raw));
    assert.equal(JSON.stringify(p), before);
  }
  assert.equal(S.applyDifficultyChoice(p, { difficulty: 'custom', custom: OK }), null);
  assert.equal(p.difficulty, 'custom');
  assert.deepEqual(p.customDifficulty, OK);
  assert.equal(p.flags.x, 1);
  assert.equal(S.needsDifficultyChoice(p), false);
  assert.equal(S.applyDifficultyChoice(p, { difficulty: 'hard' }), null);
  assert.equal(p.difficulty, 'hard');
  assert.deepEqual(p.customDifficulty, OK, 'số tự chỉnh vẫn nhớ để quay lại');
  const fresh = {};
  assert.equal(S.applyDifficultyChoice(fresh, { difficulty: 'story' }), null);
  assert.equal(S.needsDifficultyChoice(fresh), false);
});

test('mức Tự chỉnh không cho kéo tới chỗ ngã từ đầy máu vì một nhịp đòn thẳng', () => {
  assert.ok(S.CUSTOM_DIFFICULTY_SLIDERS.beatCap.max < 1);
});

test('đợt 013: Cốt truyện đánh nhẹ hơn, cửa sổ rộng hơn trước; Chuẩn và Khó giữ nguyên', () => {
  const before = { story: { hp: 0.55, atk: 0.68, spd: 1, beatCap: 0.4, window: 1.3 }, standard: { hp: 1, atk: 1, spd: 1, beatCap: 0.55, window: 1 }, hard: { hp: 1.9, atk: 1.6, spd: 1.5, beatCap: 0.75, window: 0.9 } };
  const { story, standard, hard } = S.DIFFICULTY_TUNING;
  assert.equal(S.DEFAULT_DIFFICULTY, 'story');
  assert.ok(story.atk < before.story.atk && story.atk >= before.story.atk * 0.8, `sức đánh ${story.atk}`);
  assert.ok(story.beatCap < before.story.beatCap && story.beatCap >= 0.3, `trần một nhịp ${story.beatCap}`);
  assert.ok(story.window > before.story.window && story.window <= 1.6, `cửa sổ ${story.window}`);
  assert.equal(story.hp, before.story.hp);
  assert.deepEqual(standard, before.standard);
  assert.deepEqual(hard, before.hard);
});
