import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../src/App';
import { parseRoster } from '../src/domain/classroom';
import { teacherDb } from '../src/store/teacherDb';

// 로드맵 3번: 학생 기록 · 상담 · 처방전 · 최저 기준을 오가도 같은 학생 · 쓰던 메모가 남는다.
const Where = () => { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; };
const where = () => screen.getByTestId('where').textContent;
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /><Where /></MemoryRouter>);

beforeEach(async () => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  await teacherDb.clearClass();
  await teacherDb.createClass({ key: 'class', name: '3학년 2반', code: '7Q4K', created_at: '2027-01-02' }, parseRoster('3 솔\n7 하늘\n15 바다'));
  await teacherDb.mocks.bulkPut(['03', '07', '15'].map(number => ({ number, exam: '2026년 10월 학평', grades: { 국어: 3, 수학: 3, 영어: 2, 한국사: 3, 탐구1: 2, 탐구2: 3 }, updated_at: '' })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); sessionStorage.clear(); });

test('처방전에 다녀와도 같은 학생이 열리고 쓰던 메모가 남는다', async () => {
  open('/teacher/counsel?n=15');
  expect(await screen.findByRole('heading', { name: '3학년 2반 15번 바다' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('상담 메모'), { target: { value: '면접 준비를 같이 보기로 했어요' } });
  fireEvent.change(screen.getByLabelText('다음에 볼 것'), { target: { value: '12-10 모의면접' } });
  fireEvent.click(within(await screen.findByRole('region', { name: '상담 기록' })).getByRole('link', { name: '처방전 만들기' }));
  expect(where()).toBe('/teacher/counsel-rx?n=15');
  fireEvent.click(await screen.findByRole('link', { name: '‹ 학생 상담으로' }));
  expect(where()).toBe('/teacher/counsel?n=15');
  expect(await screen.findByRole('heading', { name: '3학년 2반 15번 바다' })).toBeTruthy();
  expect((screen.getByLabelText('상담 메모') as HTMLTextAreaElement).value).toBe('면접 준비를 같이 보기로 했어요');
  expect((screen.getByLabelText('다음에 볼 것') as HTMLInputElement).value).toBe('12-10 모의면접');

  // 다른 학생 메모 칸은 비어 있고, 저장하면 남은 메모가 지워진다
  fireEvent.click(screen.getByRole('button', { name: '메모 저장' }));
  expect(await screen.findByText(/면접 준비를 같이 보기로 했어요/, { selector: '.counsel-timeline p' })).toBeTruthy();
  expect((screen.getByLabelText('상담 메모') as HTMLTextAreaElement).value).toBe('');
  cleanup();
  open('/teacher/counsel?n=15');
  expect(((await screen.findByLabelText('상담 메모')) as HTMLTextAreaElement).value).toBe('');
});

test('주소에 번호가 없으면 학생 기록에서 마지막으로 연 학생으로 상담을 연다', async () => {
  open('/teacher/student-record?n=03');
  expect(await screen.findByRole('button', { name: '3번 솔' })).toBeTruthy();
  cleanup();
  open('/teacher/counsel');
  expect(await screen.findByRole('heading', { name: '3학년 2반 3번 솔' })).toBeTruthy();
});

test('저장한 상담 명단으로 상담을 시작하면 명단 순서대로 보인다', async () => {
  await teacherDb.counselLists.put({ key: 'minimum', numbers: ['15', '03'], saved_at: '2027-01-02T00:00:00.000Z' });
  open('/teacher/minimum-board');
  fireEvent.click(await screen.findByRole('link', { name: '이 명단으로 상담 시작' }));
  expect(where()).toBe('/teacher/counsel?n=15&list=minimum');
  expect(await screen.findByRole('heading', { name: '3학년 2반 15번 바다' })).toBeTruthy();
  const list = await screen.findByRole('complementary', { name: '학생 목록' }); // PC 배치는 첫 그림 뒤에 켜져요
  expect(within(list).getByRole('button', { name: '상담 명단 2' }).getAttribute('aria-pressed')).toBe('true');
  expect(within(list).getAllByRole('button', { current: undefined }).filter(b => b.classList.contains('cs-student')).map(b => b.querySelector('.cs-student__who')?.textContent)).toEqual(['15번 바다', '3번 솔']);

  // 명단의 다음 학생 → 처방전 → 돌아와도 같은 학생 · 같은 명단
  fireEvent.click(within(list).getByRole('button', { name: /3번 솔/ }));
  expect(where()).toBe('/teacher/counsel?n=03&list=minimum');
  fireEvent.click(within(await screen.findByRole('region', { name: '상담 기록' })).getByRole('link', { name: '처방전 만들기' }));
  fireEvent.click(await screen.findByRole('link', { name: '‹ 학생 상담으로' }));
  expect(where()).toBe('/teacher/counsel?n=03&list=minimum');
  expect(within(await screen.findByRole('complementary', { name: '학생 목록' })).getByRole('button', { name: '상담 명단 2' }).getAttribute('aria-pressed')).toBe('true');

  // 전체로 바꾸면 명단 표시를 주소에서도 뺀다
  fireEvent.click(within(screen.getByRole('complementary', { name: '학생 목록' })).getByRole('button', { name: '전체 3' }));
  expect(where()).toBe('/teacher/counsel?n=03');

  // 명단으로 들어오지 않은 상담 화면은 시안 그대로(명단 칩 없음)
  cleanup(); open('/teacher/counsel?n=03');
  await screen.findByRole('complementary', { name: '학생 목록' });
  expect(screen.queryByRole('button', { name: '상담 명단 2' })).toBeNull();
});

test('학생 기록에서 최저 기준을 고치러 가면 그 학생 창이 열리고, 닫으면 같은 학생 · 같은 탭으로 돌아온다', async () => {
  open('/teacher/student-record?n=07');
  fireEvent.click(await screen.findByRole('button', { name: '수능 최저' }));
  expect(where()).toBe('/teacher/student-record?n=07&tab=minimum');
  fireEvent.click(screen.getByRole('link', { name: '수능 최저 판정에서 기준 넣기 ›' }));
  expect(where()).toBe('/teacher/minimum-board?edit=07');
  const dialog = await screen.findByRole('dialog', { name: '수능 최저 기준' });
  expect(within(dialog).getByRole('heading').textContent).toBe('07 · 하늘 · 1순위 목표 기준');
  fireEvent.change(within(dialog).getByLabelText('목표 대학·학과'), { target: { value: '강원대 간호' } });
  fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
  await waitFor(() => expect(where()).toBe('/teacher/student-record?n=07&tab=minimum'));
  expect(await screen.findByText(/1순위 목표: 강원대 간호/)).toBeTruthy();

  // 주소로 바로 연 경우(이력 없음)에도 학생 기록으로 돌아간다
  cleanup();
  open('/teacher/minimum-board?edit=15');
  fireEvent.click(within(await screen.findByRole('dialog', { name: '수능 최저 기준' })).getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(where()).toBe('/teacher/student-record?n=15&tab=minimum'));
});
