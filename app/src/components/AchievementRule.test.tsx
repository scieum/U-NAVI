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
