import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { App } from '../src/App';
import { studentDb } from '../src/store/studentDb';
import { newApplication } from '../src/domain/planner';
import { NAV, locate } from '../src/shell/nav';

// 로드맵 5번: 지원 준비 = 자격 · 원서·서류 두 탭. 탭을 옮겨도 · 메뉴로 다시 와도 같은 전형, 상태는 따로 저장, 예전 주소 그대로.
const Where = () => { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; };
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /><Where /></MemoryRouter>);
const heading = (name: string) => screen.findByRole('heading', { name });
beforeEach(async () => { await studentDb.clearStudentData(); });
afterEach(() => { cleanup(); localStorage.clear(); });

test('메뉴는 지원 준비 하나, 예전 두 주소가 각 탭을 연다', () => {
  const items = NAV.student.flatMap(g => g.items.map(i => i.label));
  expect(items).toContain('지원 준비');
  expect(items).not.toContain('지원 자격 확인표');
  expect(items).not.toContain('원서·서류 체크리스트');
  expect(locate('/eligibility-check').item?.path).toBe('/application-checklist');
  expect(locate('/application-checklist').item?.label).toBe('지원 준비');
});

test('두 탭을 옮겨도 고른 전형을 유지하고, 자격과 서류 상태는 따로 저장한다', async () => {
  const a = { ...newApplication(), university: '가온대학교', program: '교과전형' }, b = { ...newApplication(), university: '누리대학교', program: '종합전형' };
  await studentDb.saveApplication(a); await studentDb.saveApplication(b);
  at(`/eligibility-check?plan=${b.id}`);
  expect(await heading('누리대학교 · 종합전형')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: '지역·학교 조건 수정' }));
  fireEvent.change(screen.getByLabelText('내 확인 상태'), { target: { value: 'met' } });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '저장' }));
  await waitFor(async () => expect((await studentDb.applications.get(b.id))!.eligibility.find(e => e.title === '지역·학교 조건')?.status).toBe('met'));

  fireEvent.click(within(screen.getByRole('group', { name: '지원 준비' })).getByRole('button', { name: '원서·서류' }));
  expect(screen.getByTestId('where').textContent).toBe(`/application-checklist?plan=${b.id}`);
  expect(await heading('누리대학교 · 종합전형')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: '원서 작성 수정' }));
  fireEvent.change(await screen.findByLabelText('진행 상태'), { target: { value: 'done' } });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '저장' }));
  await waitFor(async () => expect((await studentDb.applications.get(b.id))!.steps[0].status).toBe('done'));
  const saved = (await studentDb.applications.get(b.id))!;
  expect(saved.eligibility.find(e => e.title === '지역·학교 조건')?.status).toBe('met'); // 서류 저장이 자격 기록을 덮지 않아요
  expect((await studentDb.applications.get(a.id))!.steps[0].status).toBe('pending');

  // 메뉴(주소에 plan 없음)로 다시 와도 마지막에 본 전형
  cleanup(); at('/eligibility-check');
  expect(await heading('누리대학교 · 종합전형')).toBeTruthy();
  expect(screen.getByText('지역·학교 조건').closest('article')!.textContent).toContain('충족');
});
