import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as susi from '../src/data/susiResults';
import * as collected from '../src/data/collectedResults';
import { AdmissionResults } from '../src/screens/AdmissionResults';
import { InterestComparison } from '../src/screens/InterestComparison';
import type { CollectedIndex } from '../src/domain/collectedResults';
import { interestId, type Interest } from '../src/domain/interests';
import { studentDb } from '../src/store/studentDb';
vi.mock('../src/data/releasedResults', () => ({ useReleasedResults: () => [] }));

// 로드맵 4번: 관심(하트)은 그대로 두고 그래프 ↔ 상세 비교표를 오가며, 11번째 관심도 그래프에 올릴 수 있다.
const index: CollectedIndex = { format: 'jinhak-navi-collected-index', version: 1, status: 'draft', generated_at: '', source_file: '', source_sha256: 'a'.repeat(64), rows: 0, sources: 0, universities: [] };
const names = Array.from({ length: 12 }, (_, i) => `${String.fromCharCode(0xac00 + i * 588)}대학교`); // 가대학교, 나대학교 …
const items: Interest[] = names.map((university, i) => ({ id: interestId(university, '일반전형', '간호학과'), university, program: '일반전형', department: '간호학과', created_at: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00.000Z` }));
beforeEach(async () => {
  await studentDb.clearStudentData();
  vi.spyOn(susi, 'loadSusiIndex').mockResolvedValue(index);
  vi.spyOn(susi, 'loadSusiRows').mockResolvedValue([]);
  vi.spyOn(collected, 'loadCollectedIndex').mockResolvedValue(index);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });
const graph = () => render(<MemoryRouter initialEntries={['/admission-results?view=interests']}><AdmissionResults /></MemoryRouter>);
const onGraph = () => screen.getAllByRole('listitem').filter(li => li.classList.contains('ic-row')).map(li => within(li).getByRole('button').getAttribute('aria-label'));

test('11번째 관심은 하트를 빼지 않고 그래프에 올린다', async () => {
  await studentDb.interests.bulkPut(items);
  graph();
  expect((await screen.findAllByText('내 비교 12개 · 그래프 10개')).length).toBeGreaterThan(0);
  expect(onGraph()).toHaveLength(10);
  expect(onGraph()).not.toContain(`${names[10]} 간호학과`);
  fireEvent.click(screen.getByRole('button', { name: '그래프에 올릴 학과 고르기' }));
  const picker = within(await screen.findByRole('dialog', { name: '그래프에 올릴 학과' }));
  const box = (i: number) => picker.getByRole('checkbox', { name: `${names[i]} 일반전형 · 간호학과` }) as HTMLInputElement;
  expect(box(10).disabled).toBe(true); // 10개가 차 있으면 먼저 하나를 내려요
  fireEvent.click(box(2));
  fireEvent.click(box(10));
  fireEvent.click(picker.getByRole('button', { name: '10개 그래프에 올리기' }));
  await waitFor(() => expect(onGraph()).toContain(`${names[10]} 간호학과`));
  expect(onGraph()).not.toContain(`${names[2]} 간호학과`);
  expect(await studentDb.interests.count()).toBe(12);

  // 다른 화면에 다녀와도(다시 열어도) 고른 그래프가 남는다
  cleanup(); graph();
  await screen.findAllByText('내 비교 12개 · 그래프 10개');
  expect(onGraph()).toContain(`${names[10]} 간호학과`);
});

test('학교·학과 추가에서 10개가 넘어도 하트를 담는다', async () => {
  await studentDb.interests.bulkPut(items.slice(0, 10));
  vi.mocked(susi.loadSusiIndex).mockResolvedValue({ ...index, universities: [{ university: names[10], file: 'a'.repeat(64) + '.json', sha256: 'a'.repeat(64), bytes: 1, rows: 1, sources: 1, years: ['2026'], rounds: { 수시: 1 } }] });
  vi.mocked(susi.loadSusiRows).mockResolvedValue([{ university: names[10], result_year: '2026', round: '수시', program: '일반전형', recruit_unit: '간호학과', admission_type: '교과' } as never]);
  graph();
  fireEvent.click((await screen.findAllByRole('button', { name: '학교·학과 추가' }))[0]);
  const add = within(await screen.findByRole('dialog', { name: '학교·학과 추가' }));
  fireEvent.click(add.getByRole('button', { name: new RegExp(names[10]) }));
  fireEvent.click(await add.findByRole('button', { name: /간호학과 관심에 담기/ }));
  await waitFor(async () => expect(await studentDb.interests.count()).toBe(11));
  expect(add.queryByRole('alert')).toBeNull();
  expect(await add.findByText('11개 담음 · 그래프에는 10개까지 올려요')).toBeTruthy();
});

test('그래프의 학과를 상세 비교표로 넘기고, 4개가 넘으면 비교표에서 고르게 한다', async () => {
  await studentDb.interests.bulkPut(items.slice(0, 3));
  graph();
  const link = await screen.findByRole('link', { name: '상세 비교표 ›' });
  const path = link.getAttribute('href')!;
  expect(new URLSearchParams(path.split('?')[1]).getAll('i')).toEqual(items.slice(0, 3).map(i => i.id));
  cleanup();
  render(<MemoryRouter initialEntries={[path]}><InterestComparison /></MemoryRouter>);
  expect(await screen.findByRole('region', { name: '전형 비교표, 가로 스크롤 가능' })).toBeTruthy();
  expect(screen.getAllByRole('columnheader').slice(1).map(h => h.querySelector('strong')?.textContent)).toEqual(names.slice(0, 3));
  expect(screen.queryByRole('dialog', { name: '비교할 관심 전형 선택' })).toBeNull();

  cleanup();
  await studentDb.interests.bulkPut(items.slice(3, 6));
  render(<MemoryRouter initialEntries={[`/compare?${new URLSearchParams(items.slice(0, 6).map(i => ['i', i.id]))}`]}><InterestComparison /></MemoryRouter>);
  const picker = within(await screen.findByRole('dialog', { name: '비교할 관심 전형 선택' }));
  expect(picker.getByText('4 / 4개 선택 · 학과가 지정된 항목 2~4개를 선택해 주세요.')).toBeTruthy();
});
