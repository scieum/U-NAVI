import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../src/App';
import * as achievement from '../src/data/achievementRules';
import { sampleAchievementEntries } from '../src/data/sample/achievement';
import { parseRoster } from '../src/domain/classroom';
import { studentDb } from '../src/store/studentDb';
import { teacherDb } from '../src/store/teacherDb';

// 로드맵 7번: 반영점 전체 · 관심 대학 전환, 처방전 인쇄·PDF 저장은 버튼 하나 · 취소해도 저장 완료라고 하지 않는다.
const Where = () => { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; };
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /><Where /></MemoryRouter>);
beforeEach(async () => { await studentDb.clearStudentData(); await teacherDb.clearClass(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

test('처방전은 인쇄·PDF 저장 버튼 하나이고, 인쇄 창을 닫아도 저장했다고 하지 않는다', async () => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  const print = vi.fn(); vi.stubGlobal('print', print); // 사용자가 인쇄 창에서 취소한 경우와 같아요(아무 것도 알려 주지 않음)
  await teacherDb.createClass({ key: 'class', name: '3학년 2반', code: '7Q4K', created_at: '2027-01-02' }, parseRoster('7 하늘'));
  at('/teacher/counsel-rx?n=07');
  await screen.findByRole('article', { name: '상담 처방전' }); // 학급을 읽는 동안에는 버튼이 꺼져 있어요
  await waitFor(() => expect((screen.getByRole('button', { name: '인쇄·PDF 저장' }) as HTMLButtonElement).disabled).toBe(false)); // PC는 셸 머리로 옮겨 그려요
  const button = screen.getByRole('button', { name: '인쇄·PDF 저장' });
  expect(screen.queryByRole('button', { name: 'PDF로 저장' })).toBeNull();
  expect(screen.queryByRole('button', { name: '인쇄' })).toBeNull();
  fireEvent.click(button);
  expect(print).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/저장했어요/)).toBeNull();
  expect(screen.getByText(/PDF는 인쇄 창에서 ‘PDF로 저장’을 골라요/)).toBeTruthy();
});

test('대학별 환산 반영점은 관심 대학이 없어도 전체로 바꿔 찾는다', async () => {
  vi.spyOn(achievement, 'loadAchievementRules').mockResolvedValue(sampleAchievementEntries);
  at('/univ-score?view=achievement');
  const scope = await screen.findByRole('group', { name: '반영점 대학' });
  expect(within(scope).getByRole('button', { name: '관심 대학' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(await screen.findByRole('button', { name: '전체 대학에서 찾기' }));
  expect(screen.getByTestId('where').textContent).toBe('/univ-score?view=achievement&scope=all');
  expect(await screen.findByText(/원문 대조를 마친 항목/)).toBeTruthy();
  expect(screen.getByRole('searchbox', { name: '대학 이름 · 전형 이름으로 찾기' })).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox', { name: '대학 이름 · 전형 이름으로 찾기' }), { target: { value: sampleAchievementEntries[0].university } });
  expect(screen.getAllByText(sampleAchievementEntries[0].university).length).toBeGreaterThan(0);
  fireEvent.click(within(screen.getByRole('group', { name: '반영점 대학' })).getByRole('button', { name: '관심 대학' }));
  expect(screen.getByTestId('where').textContent).toBe(`/univ-score?view=achievement&q=${encodeURIComponent(sampleAchievementEntries[0].university)}`);
  expect(await screen.findByRole('button', { name: '전체 대학에서 찾기' })).toBeTruthy();
});
