import { expect, test } from 'vitest';
import { methodProfiles, universityProfiles } from './partialSubjects';

const p = (university: string, label: string, selection: object) => ({ university, label, semesters: ['1-1'], subject_groups: ['국어'], selection, credit_weighted: true }) as never;

test('환산 규칙이 있는 대학은 빼고, 대학 안 전형 범위가 모두 같을 때만 대학 범위로 써요', () => {
  const m = methodProfiles([{ university: '가대학교' } as never], [p('가대학교', '상위 5과목', { mode: 'top_n_total', n: 5 }),
    p('나대학교', '국어 전 과목', { mode: 'all' }), p('다대학교', '상위 5과목', { mode: 'top_n_total', n: 5 }), p('다대학교', '상위 7과목', { mode: 'top_n_total', n: 7 })]);
  expect([...m.keys()]).toEqual(['나대학교']);
});

test('상위 N과목 반영 범위는 추정 꼬리표가 되고, 전 과목은 꼬리표가 없어요', () => {
  const m = methodProfiles([], [p('나대학교', '국어 전 과목', { mode: 'all' }), p('라대학교', '국어 상위 5과목', { mode: 'top_n_total', n: 5 })]);
  const tags = universityProfiles([...m.values()]);
  expect(tags.get('라대학교')).toEqual({ label: '상위 5과목', inferred: true, source: 'rule' });
  expect(tags.has('나대학교')).toBe(false);
});

test('될각: 같은 전형 이름의 반영 범위가 먼저, 환산 규칙이 있는 대학은 쓰지 않아요', async () => {
  const { methodFor } = await import('./partialSubjects');
  const a = { ...p('가대학교', '상위 5과목', { mode: 'top_n_total', n: 5 }) as object, program: '교과우수' } as never;
  const b = { ...p('가대학교', '전 과목', { mode: 'all' }) as object, program: '지역인재' } as never;
  expect(methodFor({ university: '가대학교', program: '지역인재' }, [], [a, b])).toBe(b);
  expect(methodFor({ university: '가대학교', program: '종합' }, [], [a, b])).toBeNull();
  expect(methodFor({ university: '가대학교', program: '교과우수' }, [{ university: '가대학교' } as never], [a, b])).toBeNull();
});
