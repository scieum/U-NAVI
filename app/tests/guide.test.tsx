import 'fake-indexeddb/auto';
import { existsSync } from 'node:fs';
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
  expect(screen.getByText('마지막 수정 2027-01-02')).toBeTruthy();
  expect(screen.getByText(/질문과 할 일을 합쳐 30개까지/)).toBeTruthy();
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
  expect(screen.getByRole('link', { name: 'Windows용 내려받기' }).getAttribute('href')).toBe('https://github.com/scieum/U-NAVI/releases/latest/download/unavi-teacher-setup.exe');
  expect(tasks(container)).toEqual(GUIDE.teacher.tasks.map(t => t.title));
  // 교사 항목은 웹 링크 대신 프로그램 메뉴
  expect(container.querySelector('.guide__tasks a:not(.guide__shot-link)')).toBeNull();
  expect(within(container.querySelector('#guide-t-import') as HTMLElement).getByText('프로그램에서 ‘성적 관리 › 성적표 불러오기’ 메뉴')).toBeTruthy();
});

test('탭을 누르면 역할이 바뀐다', () => {
  const { container } = render(<MemoryRouter initialEntries={['/guide']}><App /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: '선생님' }));
  expect(tasks(container)).toEqual(GUIDE.teacher.tasks.map(t => t.title));
  fireEvent.click(screen.getByRole('button', { name: '학생' }));
  expect(tasks(container)).toEqual(GUIDE.student.tasks.map(t => t.title));
});

test('할 일마다 캡처가 대체 텍스트와 함께 나온다(학생 = 휴대폰, 선생님 = PC 크기)', () => {
  for (const [role, w, h] of [['student', '390', '844'], ['teacher', '1440', '900']] as const) {
    const { container } = render(<MemoryRouter initialEntries={[`/guide${role === 'teacher' ? '?role=teacher' : ''}`]}><App /></MemoryRouter>);
    for (const t of GUIDE[role].tasks.filter(t => t.alt)) {
      const img = within(container.querySelector(`#guide-${t.id}`) as HTMLElement).getByRole('img', { name: t.alt });
      expect(img.getAttribute('src')).toBe(`/guide/${t.id}.webp`);
      expect(existsSync(`public/guide/${t.id}.webp`), `${t.id} 캡처 없음 — python app/tools/guide_shots.py`).toBe(true);
      expect(img.getAttribute('loading')).toBe('lazy');
      expect([img.getAttribute('width'), img.getAttribute('height')]).toEqual([w, h]);
    }
    cleanup();
  }
  // 학생 할 일은 전부 캡처가 있다(선생님 ‘공통 기능’은 PC 프로그램 사이드바라 웹 빌드로 찍을 수 없어 빠짐, ‘다른 PC로 옮기기’는 로그인 안내 캡처를 뺌)
  expect(GUIDE.student.tasks.every(t => t.alt)).toBe(true);
  expect(GUIDE.teacher.tasks.filter(t => !t.alt).map(t => t.id)).toEqual(['t-sync', 't-student']);
});
