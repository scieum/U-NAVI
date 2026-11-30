import { expect, test } from 'vitest';
import { estimate2027, type Rule2027 } from './estimate2027';
import { newGrade, type GradeRecord } from './student';

const g = (semester: GradeRecord['semester'], subject_group: string, rank_grade: number): GradeRecord => ({ ...newGrade(semester), name: subject_group, subject_group, rank_grade, credits: 4, enrolled_count: 200 });
const rule = (patch: Partial<Rule2027> = {}): Rule2027 => ({ university: '가대학교', program: '교과', label: '국·수 전 과목', semesters: ['1-1', '1-2'], subject_groups: ['국어', '수학'],
  selection: { mode: 'all' }, credit_weighted: true, grade_max_score: 1000, base_score: 0, source: 'https://x', checked_at: '2026-12-01',
  rank_grade_points_9: { 1: 100, 2: 90, 3: 80, 4: 70, 5: 60, 6: 50, 7: 40, 8: 30, 9: 0 }, ...patch });

test('2027 9등급 표로 추정 범위: 좋은 쪽이 hi, 등급 사이는 직선 보간, 만점 비율로 환산', () => {
  const e = estimate2027([g('1-1', '국어', 1), g('1-2', '수학', 1)], rule())!;
  expect(e.g9[0]).toBe(1);
  expect(e.hi).toBe(1000);
  expect(e.lo).toBeLessThanOrEqual(e.hi);
  expect(e.lo).toBeGreaterThan(800);
});
test('평균등급 구간표 방식도 써요', () => {
  const e = estimate2027([g('1-1', '국어', 1), g('1-2', '수학', 1)], rule({ rank_grade_points_9: undefined, average_table: [{ max: 1.5, points: 1000 }, { max: 9, points: 500 }] }))!;
  expect(e.hi).toBe(1000);
});
test('반영 과목이 없거나 표가 모자라면 계산하지 않아요', () => {
  expect(estimate2027([g('3-1', '국어', 1)], rule())).toBeNull();
  expect(estimate2027([g('1-1', '국어', 1)], rule({ rank_grade_points_9: { 1: 100 } }))).toBeNull();
});

test('공개 파일의 최상위 group_alias를 과목 고르기에 써요(한국사 → 사회)', async () => {
  const { parseRules2027 } = await import('../data/estimates2027');
  const [r] = parseRules2027({ format: 'jinhak-navi-scoring-2027', entries: [{ ...rule({ subject_groups: ['사회'] }), group_alias: { 한국사: '사회' } }] });
  expect(estimate2027([g('1-1', '한국사', 1)], r)).not.toBeNull();
});
