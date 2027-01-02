import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { App } from '../src/App';
import { newBoard, newSlot } from '../src/domain/board';
import { newApplication } from '../src/domain/planner';
import { parseRoster } from '../src/domain/classroom';
import { studentDb } from '../src/store/studentDb';
import { teacherDb } from '../src/store/teacherDb';

// 로드맵 6번: 학생은 시험 · 비교할 안을 다시 고르지 않고 최저 현황을 보고, 교사는 가채점 원점수와 성적표 등급을 구별한다.
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
beforeEach(async () => { await studentDb.clearStudentData(); await teacherDb.clearClass(); });
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); });

test('모의고사 최저 현황은 수시로에서 마지막으로 본 안을 보고, 검수 전 기준으로 판정하지 않는다', async () => {
  const a = { ...newApplication(), university: '경희대학교', program: '교과전형' }, b = { ...newApplication(), university: '성균관대학교', program: '교과전형' };
  await studentDb.saveApplication(a); await studentDb.saveApplication(b);
  await studentDb.boards.bulkPut([{ ...newBoard('A안'), slots: [newSlot(a.id)] }, { ...newBoard('B안'), slots: [newSlot(b.id)] }]);
  await studentDb.saveMock({ exam: '2026년 10월 학력평가(고2)', raw: { 국어: 87 }, updated_at: '' });

  at('/susiro');
  fireEvent.click(within(await screen.findByRole('group', { name: '시나리오' })).getByRole('button', { name: 'B안' }));
  cleanup();
  at('/mock-score');
  const panel = await screen.findByRole('complementary', { name: '수능 최저 충족 현황' });
  await waitFor(() => expect(panel.textContent).toContain('성균관'));
  expect(panel.textContent).not.toContain('경희');
  expect(panel.textContent).toContain('B안');
  expect(within(panel).getByText('검수 전 기준이라 판정하지 않았어요')).toBeTruthy();
  expect(panel.querySelector('.ms-judge')).toBeNull();
});

test('고른 시험은 다른 화면에 다녀와도 그대로다', async () => {
  await studentDb.saveMock({ exam: '2026년 10월 학력평가(고2)', raw: { 국어: 87 }, updated_at: '' });
  at('/mock-score');
  expect(await screen.findByRole('heading', { name: '2026년 10월 학력평가(고2)' })).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: '시험 바꾸기' })[0]);
  const other = within(await screen.findByRole('listbox', { name: '시험 고르기' })).getAllByRole('option').find(x => x.getAttribute('aria-selected') !== 'true')!;
  const name = other.querySelector('strong')!.textContent!;
  fireEvent.click(other);
  expect(await screen.findByRole('heading', { name })).toBeTruthy();
  cleanup();
  at('/score-trend'); cleanup();
  at('/mock-score');
  expect(await screen.findByRole('heading', { name })).toBeTruthy();
});

test('교사: 가채점 원점수만 받은 학생은 성적표 등급이 없다고 구별해 보여 준다', async () => {
  await teacherDb.createClass({ key: 'class', name: '3학년 2반', code: '7Q4K', created_at: '2027-01-02' }, parseRoster('7 하늘\n15 바다'));
  await teacherDb.rawMocks.put({ number: '15', exam: '2026년 10월 학평', raw: { 국어: 80 }, created_at: '', received_at: '' });
  const view = at('/teacher/minimum-board');
  expect(await screen.findByText('학생 가채점 원점수 1명분은 받아 두었어요. 원점수는 예상 등급이라 판정에 쓰지 않아요.')).toBeTruthy();
  view.unmount();
  await teacherDb.mocks.put({ number: '07', exam: '2026년 10월 학평', grades: { 국어: 3, 수학: 3, 영어: 2, 한국사: 3, 탐구1: 2, 탐구2: 3 }, updated_at: '' });
  at('/teacher/minimum-board');
  expect((await screen.findAllByText('가채점 원점수만 있어요 · 성적표 등급을 불러오면 판정해요')).length).toBeGreaterThan(0);
  expect(screen.getAllByRole('link', { name: /성적표 불러오기|학생 가채점 수합/ }).length).toBeGreaterThan(0);
});
