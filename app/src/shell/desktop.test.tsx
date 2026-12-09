import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';

// 2026-12-09 사용자 결정: 웹은 학생 기능만, PC 프로그램(app://)은 교사 셸에 학생 기능까지
const env = vi.hoisted(() => ({ desktop: false, allowed: false }));
vi.mock('./desktop', () => ({ isDesktop: () => env.desktop, teacherAllowed: () => env.allowed }));
const { App } = await import('../App');

afterEach(() => { cleanup(); sessionStorage.clear(); });
const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

test('웹: 교사 주소는 PC 프로그램 안내, 모드 전환 없음', () => {
  Object.assign(env, { desktop: false, allowed: false });
  renderAt('/teacher/counsel');
  expect(screen.getByRole('heading', { name: '교사 기능은 PC 프로그램에서 써요' })).toBeTruthy();
  cleanup();
  renderAt('/grade-input');
  expect(screen.queryByRole('group', { name: '모드 전환' })).toBeNull();
  expect(screen.queryByText('모드 전환')).toBeNull();
});

test('PC 프로그램: 학생 화면도 교사 셸, 사이드바에 학생 기능', () => {
  Object.assign(env, { desktop: true, allowed: true });
  renderAt('/grade-input');
  const sidebar = screen.getByRole('navigation', { name: '주 메뉴' });
  expect(within(sidebar).getByText('우리 반')).toBeTruthy();
  expect(within(sidebar).getByText('학생 기능')).toBeTruthy();
  expect(within(sidebar).getByText('교사 기능').parentElement?.className).toBe('sidebar__section--teacher');
  expect(within(sidebar).getByText('홈')).toBeTruthy();
  expect(within(sidebar).getByText('성적 입력').closest('a')?.getAttribute('aria-current')).toBe('page');
});
