import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test } from 'vitest';
import { App } from '../src/App';
import { FAQ } from '../src/screens/About';
import { GUIDE, GUIDE_FAQ } from '../src/data/guide';

afterEach(cleanup);
const tasks = (c: HTMLElement) => [...c.querySelectorAll('.guide__tasks > li h3')].map(h => h.textContent);

test('/guide: 셸 밖 공개 페이지, 기본은 학생 탭', () => {
  const { container } = render(<MemoryRouter initialEntries={['/guide']}><App /></MemoryRouter>);
  expect(container.querySelector('[data-slug="guide"]')).not.toBeNull();
  expect(container.querySelector('.sidebar, .tabbar')).toBeNull();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('U:NAVI 사용 가이드');
  expect(screen.getByText('마지막 수정 2026-12-09')).toBeTruthy();
  expect(screen.getByRole('button', { name: '학생' }).getAttribute('aria-pressed')).toBe('true');
  expect(tasks(container)).toEqual(GUIDE.student.tasks.map(t => t.title));
  expect(screen.getByRole('link', { name: '성적 입력 화면 열기 ›' }).getAttribute('href')).toBe('/grade-input');
  expect(screen.queryByText('교사 기능은 Windows PC 프로그램에서만 써요')).toBeNull();
  // FAQ = 서비스 소개 FAQ 재사용 + 가이드 전용
  expect(container.querySelectorAll('#guide-faq .about__faq li')).toHaveLength(FAQ.length + GUIDE_FAQ.length);
  expect(screen.getByText(FAQ[0][0])).toBeTruthy();
  expect(container.textContent).not.toMatch(/합격\s*(확률|가능|보장)/);
});

test('?role=teacher: 선생님 탭, PC 프로그램 안내와 메뉴 이름', () => {
  const { container } = render(<MemoryRouter initialEntries={['/guide?role=teacher']}><App /></MemoryRouter>);
  expect(screen.getByRole('button', { name: '선생님' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('교사 기능은 Windows PC 프로그램에서만 써요')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Windows용 내려받기' }).getAttribute('href')).toBe('https://github.com/scieum/jinhak_gwe/releases/latest/download/unavi-teacher-setup.exe');
  expect(tasks(container)).toEqual(GUIDE.teacher.tasks.map(t => t.title));
  // 교사 항목은 웹 링크 대신 프로그램 메뉴
  expect(container.querySelector('.guide__tasks a')).toBeNull();
  expect(within(container.querySelector('#guide-t-import') as HTMLElement).getByText('프로그램에서 ‘성적 관리 › 성적 불러오기’ 메뉴')).toBeTruthy();
});

test('탭을 누르면 역할이 바뀐다', () => {
  const { container } = render(<MemoryRouter initialEntries={['/guide']}><App /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: '선생님' }));
  expect(tasks(container)).toEqual(GUIDE.teacher.tasks.map(t => t.title));
  fireEvent.click(screen.getByRole('button', { name: '학생' }));
  expect(tasks(container)).toEqual(GUIDE.student.tasks.map(t => t.title));
});
