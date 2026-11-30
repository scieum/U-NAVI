import { expect, test } from 'vitest';
import { fiveToNineFor, partialFiveToNine } from './results';
import { newGrade, type GradeRecord } from './student';

const g = (semester: GradeRecord['semester'], subject_group: string, rank_grade: number, credits = 4): GradeRecord =>
  ({ ...newGrade(semester), name: `${subject_group}${rank_grade}`, subject_group, rank_grade, credits, enrolled_count: 200 });
// 1등급 3과목 + 4등급 7과목: 상위 3과목만 보면 전 과목 평균보다 훨씬 좋아요
const grades = [g('1-1', '국어', 1), g('1-1', '수학', 1), g('1-2', '영어', 1), ...['1-1', '1-2', '2-1', '2-2', '3-1', '2-1', '2-2'].map((s, i) => g(s as GradeRecord['semester'], ['국어', '수학', '영어', '사회', '과학'][i % 5], 4))];
const rule = (selection: object, advanced?: object) => ({ semesters: ['1-1', '1-2', '2-1', '2-2', '3-1'], subject_groups: ['국어', '수학', '영어', '사회', '과학'], selection, credit_weighted: true, advanced }) as never;

test('2안: 규칙의 상위 N과목대로 골라 다시 내면 전 과목 범위보다 좋은(작은) 범위가 나와요', () => {
  const all = fiveToNineFor(grades, '전 교과');
  const top3 = partialFiveToNine(grades, rule({ mode: 'top_n_total', n: 3 }))!;
  expect(top3.count).toBe(3);
  expect(top3.hi).toBeLessThan(all.min!);
  expect(partialFiveToNine(grades, rule({ mode: 'top_n_per_group', n: 1 }))!.count).toBe(5);
  expect(partialFiveToNine(grades, rule({ mode: 'all' }, { buckets: [{ groups: ['국어', '수학'], n: 2 }] }))!.count).toBe(2);
});

test('규칙이 나타내지 못하는 선택(상위 교과·묶음 여러 개)이나 반영 과목이 없으면 계산하지 않아요(NEVER-1)', () => {
  expect(partialFiveToNine(grades, rule({ mode: 'all' }, { top_groups: 3 }))).toBeNull();
  expect(partialFiveToNine(grades, rule({ mode: 'all' }, { buckets: [{ groups: ['국어'], n: 2 }, { groups: ['수학'], n: 2 }] }))).toBeNull();
  expect(partialFiveToNine([], rule({ mode: 'top_n_total', n: 3 }))).toBeNull();
});

test('① 대학 방식 참고 등급: 전 과목이면 그 대학 반영 학기·교과의 석차등급 과목 모두(반영 밖 교과·학기는 빠져요)', () => {
  const extra = [...grades, g('1-1', '정보', 5), g('3-2', '국어', 5)];
  expect(partialFiveToNine(extra, rule({ mode: 'all' }))!.count).toBe(10);
});

test('될각 참고 판정: 환산 규칙이 없으면 반영 범위(상위 3과목)로 고른 과목으로 비교해요', async () => {
  const { referenceAssessment } = await import('./doelgakAssessment');
  const ref = { year: '2026', cut: 'cut_70', value: 2.5, row: { grade_system: '9', metric: '교과등급', round: '수시', admission_type: '교과', program: '교과' } } as never;
  const i = { id: 'x', university: '가대학교', program: '교과', created_at: '' };
  const plain = referenceAssessment(grades, i, ref), method = referenceAssessment(grades, i, ref, null, null, { label: '상위 3과목', rule: { ...rule({ mode: 'top_n_total', n: 3 }) as object, university: '가대학교' } as never });
  expect(plain.status === 'ready' && method.status === 'ready').toBe(true);
  if (plain.status === 'ready' && method.status === 'ready') { expect(method.subjects).toBe(3); expect(method.max).toBeLessThan(plain.min); expect(method.scope).toContain('상위 3과목'); }
});
