import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { DepartmentSearch } from '../src/screens/DepartmentSearch';
import { AdmissionsList } from '../src/screens/AdmissionsList';
import { HomeDashboard } from '../src/components/HomeDashboard';
import { App } from '../src/App';
import * as desktop from '../src/shell/desktop';
import * as susi from '../src/data/susiResults';
import { parseSusiIndex } from '../src/domain/susiResults';

const data = (file: string) => JSON.parse(readFileSync('public/data/' + file + '.json', 'utf8'));
function serve() {
  vi.spyOn(susi, 'loadSusiIndex').mockResolvedValue(parseSusiIndex(data('susi-results/index')));
  vi.spyOn(susi, 'loadSusiUnits').mockResolvedValue(data('susi-results/units').universities);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(data(url.includes('univ-map') ? 'univ-map' : 'admission-plans')))));
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); sessionStorage.clear(); });
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}>
  <Routes>
    <Route path="/home" element={<HomeDashboard />} />
    <Route path="/department-search" element={<DepartmentSearch />} />
    <Route path="/admissions-list" element={<AdmissionsList />} />
  </Routes>
</MemoryRouter>);

test.each([false, true])('학생 웹과 교사용 공통 기능 메뉴에 학과 검색이 연결된다 (PC 프로그램 %s)', pc => {
  vi.spyOn(desktop, 'isDesktop').mockReturnValue(pc);
  render(<MemoryRouter initialEntries={['/department-search']}><App /></MemoryRouter>);
  const menu = within(screen.getByRole('navigation', { name: '주 메뉴' }));
  if (pc) expect(menu.getByText('공통 기능')).toBeTruthy();
  expect(menu.getByRole('link', { name: '학과 검색' }).getAttribute('aria-current')).toBe('page');
  expect(within(screen.getByRole('navigation', { name: '대학 찾기 소분류' })).getByRole('link', { name: '학과 검색' }).getAttribute('href')).toBe('/department-search');
  expect(screen.getByRole('searchbox')).toBeTruthy();
});

test('학생 홈에서 대학 약칭과 학과를 검색하면 캠퍼스와 학과 원문이 입결 링크에 유지된다', async () => {
  serve();
  at('/home');
  fireEvent.change(await screen.findByRole('searchbox'), { target: { value: '강원대 간호' } });
  fireEvent.click(screen.getByRole('button', { name: '학과 검색' }));
  const results = await screen.findAllByRole('link', { name: /강원대학교.*간호학과/ });
  expect(results.length).toBeGreaterThan(1);
  for (const link of results) {
    const url = new URL(link.getAttribute('href')!, 'http://local');
    expect(url.pathname).toBe('/admission-results');
    expect(url.searchParams.get('gu')).toMatch(/^강원대학교[(]/);
    expect(url.searchParams.get('gd')).toBe('간호학과');
  }
});

test('자료를 바꿔도 검색어를 유지하고 전형이 여러 개인 모집단위를 한 번만 보여준다', async () => {
  serve();
  at('/department-search?q=가야대 간호');
  await screen.findByText('간호학과');
  fireEvent.click(screen.getByRole('button', { name: '2028 전형계획' }));
  const link = await screen.findByRole('link', { name: /가야대학교.*간호학과.*전형계획/ });
  expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('가야대 간호');
  fireEvent.click(link);
  expect(await screen.findByRole('heading', { name: '간호학과 모집 전형' })).toBeTruthy();
  expect(screen.getByText(/16명 ·/)).toBeTruthy();
});

test('학과 자료 로딩 실패 시 다시 시도하고 페이지를 이동하거나 검색을 지울 수 있다', async () => {
  serve();
  vi.mocked(susi.loadSusiIndex).mockRejectedValueOnce(new Error());
  at('/department-search?q=간호');
  fireEvent.click(await screen.findByRole('button', { name: '다시 불러오기' }));
  fireEvent.click(await screen.findByRole('button', { name: '다음' }));
  expect(screen.getByText(/^2 \/ /)).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '검색결과없는학과' } });
  fireEvent.click(await screen.findByRole('button', { name: '검색어 지우기' }));
  expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('');
});

test('공동선발은 학과별 인원으로 환산하지 않고 전체 인원과 원문을 표시한다', async () => {
  serve();
  at('/department-search?source=plans&q=가톨릭대 아동학과');
  fireEvent.click(await screen.findByRole('link', { name: /가톨릭대학교.*아동학과.*전형계획/ }));
  const total = await screen.findByText(/공동선발 총 9명/);
  expect(within(total).getByRole('link', { name: /원문/ }).getAttribute('href')).toContain('#page=');
});
