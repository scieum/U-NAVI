import { expect, test } from 'vitest';

test('면접 여부: 원문 요약이 없으면 한 단계 100% 전형방법에 면접이 없을 때만 없음으로 읽어요', async () => {
  const { interviewFact, interviewText } = await import('./admissionPlans');
  const unknown = '원문 확인 필요';
  expect(interviewFact({ interview: '있음(2단계 면접 30%)', method: '' })).toBe('있음');
  expect(interviewFact({ interview: unknown, method: '교과 100%' })).toBe('없음');
  expect(interviewFact({ interview: unknown, method: '교과 30% · 수능 70%' })).toBe('없음');
  expect(interviewFact({ interview: unknown, method: '교과 80% · 면접 20%' })).toBeUndefined();
  expect(interviewFact({ interview: unknown, method: '1단계 서류 100%(3배수) / 2단계 1단계 70% + 면접 30%' })).toBeUndefined();
  expect(interviewFact({ interview: unknown, method: '교과 90%' })).toBeUndefined();
  expect(interviewFact({ interview: unknown, method: unknown })).toBeUndefined();
  expect(interviewText({ interview: unknown, method: '교과 100%' })).toBe('없음(전형방법 교과 100% 기준)');
});
