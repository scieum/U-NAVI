import { expect, test } from 'vitest';
import { scoreUniversity } from '../src/engine/scoring';
import { emptyAttendance } from '../src/domain/student';
import { scoringRule, subject } from './fixtures';

// 2026-11-30 사용자 결정: 고1·2는 3학년 성적·출결이 아직 없으니 '지금 성적 유지'로 가정하고 계산해요(손계산 기대값)
// 규칙 학기 1-1·1-2·2-1·3-1 중 3-1만 아직 없음
const twoYears = [subject({ id: 'a', semester: '1-1', rank_grade: 1 }), subject({ id: 'c', semester: '1-2', rank_grade: 1 }), subject({ id: 'b', semester: '2-1', rank_grade: 3 })];
const K = { keepCurrent: true };
const ok = <T,>(r: { status: string; value?: T }) => { expect(r.status).toBe('ready'); return r.value as T; };

test('학년 비율: 3학년이 없으면 1·2학년 비율로 나눠요', () => {
  const rule = scoringRule({ year_weights: { 1: 0.2, 2: 0.4, 3: 0.4 } });
  // 1학년 100, 2학년 90 → (100×0.2 + 90×0.4) / 0.6 = 93.333…
  const v = ok<{ total: number; assumptions?: string[] }>(scoreUniversity(twoYears, [], rule, undefined, K));
  expect(v.total).toBeCloseTo(93.33, 2);
  expect(v.assumptions?.[0]).toContain('3-1');
});

test('최소 이수학점: 남은 학기는 지금까지 학기당 평균으로 늘려 봐요', () => {
  const rule = scoringRule({ advanced: { credits: { minimum: 8 } } });
  // 3개 학기 12학점 → 4개 학기 예상 16학점 ≥ 14 / 가정 없는 같은 입력(3-1 규칙 없음)은 12 < 14
  expect(scoreUniversity(twoYears, [], scoringRule({ advanced: { credits: { minimum: 14 } } }), undefined, K).status).toBe('ready');
  expect(scoreUniversity(twoYears, [], scoringRule({ semesters: ['1-1', '1-2', '2-1'], advanced: { credits: { minimum: 14 } } }), undefined, K).status).toBe('not_ready');
  // 중간 학기(1-2)가 빈 입력은 가정하지 않아요
  expect(scoreUniversity([twoYears[0], twoYears[2]], [], rule, undefined, K).status).toBe('ready');
});

test('출결: 3학년 출결은 입력한 학년 평균(반올림)으로 채워요', () => {
  const rule = scoringRule({ max_score: 110, attendance_rule: { years: [1, 2, 3], tardy_to_absence: 3, max_score: 10,
    deduction_table: [{ absence_max: 0, points: 0 }, { absence_max: 3, points: 2 }, { absence_max: 999, points: 5 }] } });
  const y = (year: 1 | 2, n: number) => ({ ...emptyAttendance(year), school_days: 190, absence: { illness: 0, unexcused: n, other: 0 } });
  // 1학년 1 + 2학년 2 + 3학년 가정 round(1.5)=2 → 결석 5 → 감점 5 → 출결 5
  const v = ok<{ attendance: number; assumptions?: string[] }>(scoreUniversity(twoYears, [y(1, 1), y(2, 2), emptyAttendance(3)], rule, undefined, K));
  expect(v.attendance).toBe(5);
  expect(v.assumptions).toHaveLength(2);
});

test('옵션을 끄면(손계산 검증·규칙 편집기) 예전과 같아요', () => {
  expect(scoreUniversity(twoYears, [], scoringRule({ year_weights: { 1: 0.2, 2: 0.4, 3: 0.4 } })).status).toBe('not_ready');
});

test('모든 학기가 있으면 가정 없음', () => {
  const all = ['1-1', '1-2', '2-1', '3-1'].map((s, i) => subject({ id: `s${i}`, semester: s as '1-1' }));
  expect(ok<{ assumptions?: string[] }>(scoreUniversity(all, [], scoringRule(), undefined, K)).assumptions).toBeUndefined();
});
