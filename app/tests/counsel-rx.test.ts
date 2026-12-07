import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { counselDate, criterionText, fold, isRxSheet, minimumRows, prescription, shortProgram, topic, type RxSheet } from '../src/domain/counselRx';
import { openTeacherFile } from '../src/domain/reply';
import { packExchange } from '../src/io/exchange';
import { shareNote } from '../src/screens/Susiro';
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

// 학생에게 보내는 처방전 파일(02-spec A4 · A8): 교사 종이 값 그대로, 받는 쪽은 모양 · 받는 학생을 확인해요
const sheet: RxSheet = {
  school: '2학년 3반', who: '7번 하늘', date: '2026-11-17', printed: '2026-11-20', asOf: '2026-11-18', sample: false,
  position: { range: '약 2.03~2.32', g5: '1.4', semesters: '1-1~2-2', weighted: true },
  slots: [{ label: '경희대학교 행정학과', program: '지역균형', judgment: '안정' }, { label: '중앙대학교 공공인재학부', program: '지역균형', judgment: null }],
  exam: '10월 학평', minimum: [{ name: '경희대학교 지역균형', criterion: '국·수·영 2개 + 탐 합 6', sum: '7 (수2·영2·탐3)', verdict: '근접', gap: '1등급 부족', short: true }],
  near: ['경희대학교'], none: [], actions: { items: [{ title: '면접 질문 적기', meta: '11-19까지' }], more: 0 }, questions: { items: [], more: 3 }, due: '2026-11-24',
};
const hanul = { class_code: 'SMPL', number: '07', alias: '하늘' };

test('처방전 파일: 이 기기 학생과 같거나 이 기기 값이 없으면 받은 값 그대로 열려요', async () => {
  const text = await packExchange('counsel_rx', hanul, sheet);
  const r = await openTeacherFile(text, { number: '7', alias: '하늘' });
  expect(r.kind).toBe('rx');
  expect(r.file.payload).toEqual(sheet);
  expect((await openTeacherFile(text, {})).kind).toBe('rx');
});

test('처방전 파일: 다른 학생에게 보낸 파일은 열지 않고 번호 · 별칭으로 알려요', async () => {
  const text = await packExchange('counsel_rx', { class_code: 'SMPL', number: '12', alias: '바다' }, sheet);
  await expect(openTeacherFile(text, { number: '07', alias: '하늘' })).rejects.toThrow('12번 바다에게 보낸 처방전이에요. 이 기기의 학생은 7번 하늘이에요. 내 파일이 맞는지 선생님께 확인해 주세요.');
  await expect(openTeacherFile(await packExchange('counsel_rx', hanul, sheet), { number: '12', alias: '바다' })).rejects.toThrow('이 기기의 학생은 12번 바다예요.');
});

test('처방전 파일: 모양이 어긋나면(행 수 · 판정 이름 · 줄 수 · 글자 길이) 모양 오류, 깨진 파일 · 다른 종류는 각자 문구', async () => {
  const bad = [
    { ...sheet, slots: Array(7).fill(sheet.slots[0]) },
    { ...sheet, slots: [{ ...sheet.slots[0], judgment: '합격' }] },
    { ...sheet, minimum: [{ ...sheet.minimum[0], verdict: '될 것' }] },
    { ...sheet, actions: { items: Array(6).fill(sheet.actions.items[0]), more: 0 } },
    { ...sheet, questions: { items: [], more: -1 } },
    { ...sheet, who: 'x'.repeat(21) },
    { ...sheet, printed: '11/20' },
    null,
  ];
  for (const p of bad) await expect(openTeacherFile(await packExchange('counsel_rx', hanul, p), {})).rejects.toThrow('처방전 파일 모양이 맞지 않아요. 선생님께 다시 받아 주세요.');
  expect(isRxSheet(sheet)).toBe(true);
  await expect(openTeacherFile('{', {})).rejects.toThrow('파일이 깨졌거나 U:NAVI 파일이 아니에요.');
  const text = await packExchange('counsel_rx', hanul, sheet);
  await expect(openTeacherFile(text.replace('하늘에게', '바다에게').replace('"7번 하늘"', '"7번 바다"'), {})).rejects.toThrow('파일이 깨졌거나'); // 체크섬
  await expect(openTeacherFile(await packExchange('counsel_card', hanul, {}), {})).rejects.toThrow('선생님이 보낸 답장 · 처방전 파일이 아니에요. 다른 파일은 해당 화면에서 열어 주세요.');
});

test('상담카드 보내기 안내문: 안 끝난 할 일 · 질문이 있으면 그 수와 고치는 곳, 없으면 기존 문구', () => {
  const some = renderToStaticMarkup(shareNote('A안', 6, 6));
  expect(some).toContain('A안의 6장과 순위·메모, 아직 안 끝난 할 일 · 질문 6개를 상담카드 파일(.jnavi)로 저장해요.');
  expect(some).toContain('할 일 · 질문은 상담 질문·할 일에서 고치거나 지울 수 있어요.');
  const none = renderToStaticMarkup(shareNote('A안', 6, 0));
  expect(none).toContain('A안의 6장과 순위·메모를 상담카드 파일(.jnavi)로 저장해요. 파일을 담임 선생님께 전달해 주세요. 파일에는 내 성적이 들어가지 않아요.');
  expect(none).not.toContain('할 일 · 질문은');
});

test('1~2개 학기 주의(2026-12-07): 학기 수는 1 이상 정수거나 없음(예전 파일), g9Range는 학기 수를 함께 내고 한 학기면 "1-1"', async () => {
  const { g9Range } = await import('../src/screens/Counsel');
  for (const count of [undefined, 1, 4]) expect(isRxSheet({ ...sheet, position: { ...sheet.position!, count } })).toBe(true);
  for (const count of [0, 1.5, '1', -1]) expect(isRxSheet({ ...sheet, position: { ...sheet.position!, count } })).toBe(false);
  const one = g9Range({ number: '07', semesters: { '1-1': 2 }, updated_at: '' });
  expect([one?.count, one?.semesters]).toEqual([1, '1-1']);
  const three = g9Range({ number: '07', semesters: { '1-1': 2, '1-2': 2, '2-1': 2 }, updated_at: '' });
  expect([three?.count, three?.semesters]).toEqual([3, '1-1~2-1']);
});
