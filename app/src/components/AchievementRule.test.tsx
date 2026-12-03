import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { AchievementBody } from './AchievementRule';
import { sampleAchievementEntries } from '../data/sample/achievement';

test('점수가 모두 비어 있는 표는 그리지 않아요(석차등급만 반영인데 성취도 A~E가 모두 null)', () => {
  const s = { ...sampleAchievementEntries[2], achievement_points: { A: null, B: null, C: null, D: null, E: null } };
  const html = renderToStaticMarkup(<AchievementBody scheme={s} sourceUrl="https://example.com" />);
  expect(html).toContain('석차등급 점수');
  expect(html).not.toContain('성취도 점수');
});

test('같은 전형이 과목별 두 항목이면 카드 하나에 반영 과목 이름을 붙여 표 두 개, 쪽은 합쳐요', async () => {
  const { mergeSamePrograms } = await import('../data/achievementRules');
  const a = { ...sampleAchievementEntries[2], subjects: '공통과목', pages: [23] };
  const b = { ...a, subjects: '선택과목', pages: [24], rank_points: { 1: 1000, 2: 970, 3: 900, 4: 800, 5: 650 } };
  const merged = mergeSamePrograms([a, b, sampleAchievementEntries[0]]);
  expect(merged).toHaveLength(2);
  const html = renderToStaticMarkup(<AchievementBody scheme={merged[0]} sourceUrl="https://example.com" />);
  expect(html.match(/석차등급 점수/g)?.length).toBeGreaterThanOrEqual(2);
  expect(html).toContain('공통과목');
  expect(html).toContain('선택과목');
  expect(html).toContain('원문 p.23, 24');
});
