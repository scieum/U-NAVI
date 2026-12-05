import { expect, test } from 'vitest';
import { counselDate, criterionText, fold, minimumRows, prescription, shortProgram, topic } from '../src/domain/counselRx';
import { parseCounselPayload, type CardTask } from '../src/domain/classroom';
import type { Criterion } from '../src/domain/minimum';

const ALL: Criterion['areas'] = ['국어', '수학', '영어', '탐구'];
const crit = (count: number, sum: number, required: Criterion['required'] = null): Criterion => ({ areas: ALL, count, sum, required, history_max: null, tamgu: 'best' });
const mock = { number: '07', exam: '2026년 10월 학평', updated_at: '', grades: { 국어: 3, 수학: 2, 영어: 2, 탐구1: 3, 탐구2: 3 } };
const task = (kind: CardTask['kind'], title: string, due: string | null = null, session: string | null = null): CardTask => ({ kind, title, label: '', session_date: session, due_date: due });

test('할 일 · 질문은 넘침 줄까지 최대 3줄: 3개 이하는 그대로, 4개 이상은 2개 + 외 n개', () => {
  expect(fold([])).toEqual({ shown: [], more: 0 });
  expect(fold([1, 2, 3])).toEqual({ shown: [1, 2, 3], more: 0 });
  expect(fold([1, 2, 3, 4])).toEqual({ shown: [1, 2], more: 2 });
  expect(fold([1, 2, 3, 4, 5])).toEqual({ shown: [1, 2], more: 3 });
});

test('수능 최저 차이: 시안 값(하늘 10월 학평)과 같은 기준 글 · 등급 합 · 차이, 최저 없는 칸은 빼요', () => {
  const slots = [{ university: '경희대학교', csat: 'has' }, { university: '건국대학교', csat: 'none' }, { university: '성균관대학교', csat: 'has' }, { university: '중앙대학교', csat: 'has' }];
  const c: Record<string, Criterion> = { 경희대학교: crit(3, 6, '탐구'), 성균관대학교: crit(3, 6), 중앙대학교: crit(3, 7) };
  const rows = minimumRows(slots, s => c[s.university] ?? null, mock, mock.exam);
  expect(rows.map(r => [r.slot.university, criterionText(r.criterion!), r.sum, r.verdict, r.gap, r.short])).toEqual([
    ['경희대학교', '국·수·영 2개 + 탐 합 6', '7 (수2·영2·탐3)', '근접', '1등급 부족', true],
    ['성균관대학교', '국·수·영·탐 3개 합 6', '7 (수2·영2·국3)', '근접', '1등급 부족', true],
    ['중앙대학교', '국·수·영·탐 3개 합 7', '7 (수2·영2·국3)', '충족', '여유 없음', false],
  ]);
  expect(minimumRows([{ university: '경희대학교', csat: 'has' }], () => crit(3, 9), mock, mock.exam)[0].gap).toBe('2등급 여유');
});

test('빈 상태: 기준이 없거나 모의고사가 없으면 숫자를 지어내지 않고 – 와 판정 없음', () => {
  const [noCriterion] = minimumRows([{ university: '경희대학교', csat: 'check' }], () => null, mock, mock.exam);
  expect([noCriterion.verdict, noCriterion.sum, noCriterion.gap]).toEqual(['판정 불가', '–', '–']);
  const [noMock] = minimumRows([{ university: '경희대학교', csat: 'has' }], () => crit(3, 6), undefined, mock.exam);
  expect([noMock.verdict, noMock.sum, noMock.gap]).toEqual(['자료 부족', '–', '–']);
  expect(prescription([])).toEqual({ actions: [], questions: [] });
  expect(counselDate([], [], '2026-11-24')).toBeNull();
});

test('처방: 할 일은 기한 빠른 순(기한 없음 뒤), 질문은 적은 순서 · 상담일은 오늘까지 가장 최근 상담', () => {
  const tasks = [task('action', 'C', null, '2026-11-17'), task('action', 'B', '2026-11-27', '2026-11-17'), task('question', 'Q1', '2026-11-24', '2026-11-24'), task('action', 'A', '2026-11-19', '2026-11-17'), task('question', 'Q2')];
  const { actions, questions } = prescription(tasks);
  expect(actions.map(t => t.title)).toEqual(['A', 'B', 'C']);
  expect(questions.map(t => t.title)).toEqual(['Q1', 'Q2']);
  const memo = { number: '07', date: '2026-11-12', area: '수시로' as const, text: '', next: '', next_done: false, created_at: '' };
  expect(counselDate([memo], tasks, '2026-11-24')).toBe('2026-11-17');
  expect(counselDate([memo], [], '2026-11-24')).toBe('2026-11-12');
});

test('전형 짧은 이름 · 조사', () => {
  expect(shortProgram('학생부교과(지역균형)')).toBe('지역균형');
  expect(shortProgram('학생부교과')).toBe('학생부교과');
  expect(topic('성균관대학교')).toBe('는');
  expect(topic('경희대')).toBe('는');
  expect(topic('한국외국어대학원')).toBe('은');
});

test('상담카드 파일의 할 일 · 질문은 모양이 맞는 것만 받아요(없으면 tasks 없음)', () => {
  const base = { scenario: 'A안', slots: [], exempt: [], warnings: [] };
  expect(parseCounselPayload(base).tasks).toBeUndefined();
  const p = parseCounselPayload({ ...base, tasks: [task('action', '면접 질문 적기', '2026-11-19'), { kind: 'note', title: 'x', label: '', session_date: null, due_date: null }, task('question', ''), { ...task('action', 'y'), due_date: '11/19' }] });
  expect(p.tasks).toEqual([task('action', '면접 질문 적기', '2026-11-19')]);
});
