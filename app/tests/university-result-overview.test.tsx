import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as loader from '../src/data/susiResults';
import { AdmissionResults } from '../src/screens/AdmissionResults';
import { RESULT_COLUMNS, type ResultRow } from '../src/domain/resultReview';
import type { CollectedIndex } from '../src/domain/collectedResults';
import { gradeCut, universityPlot } from '../src/domain/universityResultPlot';
import { studentDb } from '../src/store/studentDb';
import { setSampleFlag } from '../src/data/sample/mode';
vi.mock('../src/data/releasedResults', () => ({ useReleasedResults: () => [] }));
const row = (change: Partial<ResultRow> = {}): ResultRow => ({ ...Object.fromEntries(RESULT_COLUMNS.map(c => [c, ''])), university: '가온대학교', result_year: '2026', round: '수시', admission_type: '교과', program: '지역균형', recruit_unit: '의예과', grade_system: '9', metric: '교과등급', cut_70: '1.230', source_url: 'https://example.invalid/result.pdf', basis: '반영 교과 평균', source_page: '12쪽', ...change }) as ResultRow;
const index: CollectedIndex = { format: 'jinhak-navi-collected-index', version: 1, status: 'draft', generated_at: '', source_file: '_all.csv', source_sha256: 'a'.repeat(64), rows: 2, sources: 2,
  universities: ['가온대학교', '누리대학교'].map(university => ({ university, file: 'a'.repeat(64) + '.json', sha256: 'a'.repeat(64), bytes: 1, rows: 1, sources: 1, years: ['2026'], rounds: { 수시: 1 } })) };
beforeEach(async () => { await studentDb.clearStudentData(); });
afterEach(() => { cleanup(); setSampleFlag('off'); vi.restoreAllMocks(); });
function setup(rows: ResultRow[]) { vi.spyOn(loader, 'loadSusiIndex').mockResolvedValue(index); return vi.spyOn(loader, 'loadSusiRows').mockResolvedValue(rows); }
test('내 비교 학과 추가 창에서 같은 학과의 두 전형 중 하나만 뺀다', async () => {
  setup([row(), row({ program: '일반전형' })]);
  await studentDb.setInterest('가온대학교', '지역균형', true, '의예과');
  await studentDb.setInterest('가온대학교', '일반전형', true, '의예과');
  render(<MemoryRouter initialEntries={['/admission-results?view=interests']}><AdmissionResults /></MemoryRouter>);
  await screen.findAllByText('내 비교 2개 · 최대 10개');
  fireEvent.click(screen.getAllByRole('button', { name: '학교·학과 추가' })[0]);
  const add = within(await screen.findByRole('dialog', { name: '학교·학과 추가' }));
  fireEvent.click(add.getByRole('button', { name: /가온대/ }));
  fireEvent.click(await add.findByRole('button', { name: /의예과 관심에서 빼기/ }));
  const dialog = within(screen.getByRole('dialog', { name: '관심에서 뺄 항목을 골라 주세요' }));
  fireEvent.click(dialog.getByRole('radio', { name: /지역균형/ }));
  fireEvent.click(dialog.getByRole('button', { name: '빼기' }));
  await waitFor(async () => expect((await studentDb.interests.toArray()).map(i => i.program)).toEqual(['일반전형']));
  expect(add.getByRole('button', { name: /의예과 관심에서 빼기/ }).getAttribute('aria-pressed')).toBe('true');
});
test('샘플 성적 모드에서도 실제 수시를 읽고 선택한 출처의 값을 상세에 연결한다', async () => {
  setSampleFlag('on');
  const load = setup([row(), row({ cut_70: '1.7', source_page: '다른 출처 20쪽' })]);
  render(<MemoryRouter><AdmissionResults /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: '의예과 2026학년도 70% 컷 1.7' }));
  expect(load).toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('region', { name: '고른 학과' })).getByRole('button', { name: '원문 보기 ›' }));
  expect(within(screen.getByRole('dialog')).getByText('다른 출처 20쪽')).toBeTruthy();
});
test('대조 대상은 표에 원문값을 보존하고 상세에서 사유를 표시한다', async () => {
  const flagged = Object.assign(row({ recruit_unit: '확인학과', cut_70: '3.11' }), { collectionIssues: ['different_values_requires_review'] });
  setup([row(), flagged, Object.assign({ ...flagged, cut_70: '3.22' }, { collectionIssues: ['different_values_requires_review'] })]);
  render(<MemoryRouter><AdmissionResults /></MemoryRouter>);
  await screen.findByText(/원문 대조가 필요한 2행/);
  expect(screen.queryByRole('button', { name: /확인학과 2026학년도 70% 컷/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '표' }));
  expect(screen.getByText('3.11 / 3.22')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '확인학과' }));
  fireEvent.click(screen.getByText('출처별 값 2건 확인'));
  fireEvent.click(screen.getByRole('button', { name: /3.22 · 원문 2/ }));
  expect(within(screen.getByRole('dialog')).getByText(/같은 전형·학과·학년도에 다른 값/)).toBeTruthy();
  expect(within(screen.getByRole('dialog')).getByText('3.22')).toBeTruthy();
});
test('최근 3개 학년만 그리고 같은 연도의 출처·산식이 다른 행을 보존한다', () => {
  const rows = [row(), row({ result_year: '2025', cut_70: '1.4' }), row({ result_year: '2023', cut_70: '1.5' }), row({ cut_70: '1.7', basis: '다른 산식', source_url: 'https://example.invalid/other.pdf' }), row({ round: '정시' })];
  const result = universityPlot(rows, '교과', '지역균형');
  expect(result.years).toEqual([2024, 2025, 2026]);
  expect(result.departments[0].points.map(r => r.cut_70)).toEqual(['1.230', '1.4', '1.7']);
  for (const change of [{ grade_system: '' }, { grade_system: '5' }, { metric: '환산점수' }, { cut_70: '' }, { cut_70: '0' }, { cut_70: '10' }, { cut_70: 'NaN' }]) expect(gradeCut(row(change))).toBeNull();
});
test('기본 경로는 그래프·고른 학과 패널을 표시하고 점 원문·관심·표 보기를 연결한다', async () => {
  setup([row(), row({ result_year: '2025', cut_70: '1.4' }), row({ recruit_unit: '약학과', cut_70: '1.8' }), row({ recruit_unit: '미공개학과', cut_70: '', cut_other: '2.1', basis: '최종 등록자 평균' })]);
  render(<MemoryRouter initialEntries={['/admission-results']}><AdmissionResults /></MemoryRouter>);
  const point = await screen.findByRole('button', { name: '의예과 2026학년도 70% 컷 1.230' });
  expect(screen.getByRole('button', { name: '대학별' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('complementary', { name: '고른 학과와 내 비교' })).toBeTruthy();
  expect(screen.queryByText(/내 환산 범위 약/)).toBeNull(); // 성적이 없으면 내 범위를 그리지 않아요
  fireEvent.click(point);
  const panel = within(screen.getByRole('region', { name: '고른 학과' }));
  expect(panel.getByRole('heading', { name: '가온대학교 의예과' })).toBeTruthy();
  fireEvent.click(panel.getByRole('button', { name: '원문 보기 ›' }));
  expect(within(screen.getByRole('dialog')).getByText('1.230')).toBeTruthy();
  expect(within(screen.getByRole('dialog')).getByText('12쪽')).toBeTruthy();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '닫기' }));
  const heart = await screen.findByRole('button', { name: '가온대학교 지역균형 의예과 관심에 담기' });
  await waitFor(() => expect((heart as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(heart);
  await screen.findByRole('button', { name: '가온대학교 지역균형 의예과 관심에서 빼기' });
  expect((await studentDb.interests.toArray()).map(r => r.department)).toEqual(['의예과']);
  await screen.findByText('내 비교 1개');
  fireEvent.click(screen.getByRole('button', { name: /다른 기준\(최종 등록자 평균\)으로 공개된 학과 1개/ }));
  const table = await waitFor(() => screen.getAllByRole('table').find(t => t.classList.contains('ar-table'))!);
  expect(table.querySelectorAll('tbody tr')).toHaveLength(3);
  expect(within(table).getByText('최종 등록자 평균 (좌표에 없음)')).toBeTruthy();
});
test('전형 유형·전형 변경, 빈 상태, 대학 변경 중 늦은 응답을 처리한다', async () => {
  vi.spyOn(loader, 'loadSusiIndex').mockResolvedValue(index);
  let resolveOld!: (r: ResultRow[]) => void;
  vi.spyOn(loader, 'loadSusiRows').mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce([row({ university: '누리대학교', admission_type: '종합', program: '학생부종합', recruit_unit: '간호학과' })]);
  render(<MemoryRouter><AdmissionResults /></MemoryRouter>);
  vi.spyOn(loader, 'loadSusiUnits').mockResolvedValue({});
  fireEvent.click(await screen.findByRole('button', { name: '대학·학과 찾기' }));
  fireEvent.change(screen.getByLabelText('대학·학과 검색'), { target: { value: '누리' } });
  fireEvent.click(screen.getByRole('button', { name: '누리대학교' }));
  // 교과에 컷이 없는 대학은 컷이 있는 첫 탭(종합)을 바로 열어요(2026-11-27 한국교원대)
  await screen.findByRole('button', { name: '간호학과' });
  expect(screen.queryByText('조건에 맞는 학과가 없어요')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '교과' }));
  await screen.findByText('조건에 맞는 학과가 없어요');
  fireEvent.click(screen.getByRole('button', { name: '종합' }));
  await screen.findByRole('button', { name: '간호학과' });
  resolveOld([row()]);
  await waitFor(() => expect(screen.getByRole('heading', { name: '누리대학교' })).toBeTruthy());
  expect(screen.queryByRole('button', { name: '의예과' })).toBeNull();
});
test('학과 이름으로 찾으면 그 대학 · 그 학과 컷이 있는 탭 · 그 학과를 바로 열어요(2026-12-28 사용자 요청)', async () => {
  vi.spyOn(loader, 'loadSusiIndex').mockResolvedValue(index);
  const units = vi.spyOn(loader, 'loadSusiUnits').mockResolvedValue({ 가온대학교: ['의예과'], 누리대학교: ['의예과', '간호학과'] });
  const nuri = [row({ university: '누리대학교' }), row({ university: '누리대학교', admission_type: '종합', program: '학생부종합', recruit_unit: '간호학과', cut_70: '2.4' })];
  vi.spyOn(loader, 'loadSusiRows').mockImplementation(async entry => entry.university === '누리대학교' ? nuri : [row()]);
  render(<MemoryRouter><AdmissionResults /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: '대학·학과 찾기' }));
  expect(screen.queryByRole('button', { name: /바꾸기/ })).toBeNull(); // 입구는 하나
  const input = screen.getByLabelText('대학·학과 검색');
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: '누리 간호' } });
  fireEvent.click(await screen.findByRole('button', { name: '누리대학교 · 간호학과' }));
  expect(units).toHaveBeenCalledWith(index.source_sha256);
  expect(within(await screen.findByRole('region', { name: '고른 학과' })).getByRole('heading', { name: '누리대학교 간호학과' })).toBeTruthy();
  expect(screen.getByRole('button', { name: '종합' }).getAttribute('aria-pressed')).toBe('true');
});
test('실패한 데이터는 재시도하며 빈 자료로 오인하지 않는다', async () => {
  const load = setup([]); load.mockRejectedValueOnce(new Error('대학 자료 오류')).mockResolvedValueOnce([row()]);
  render(<MemoryRouter><AdmissionResults /></MemoryRouter>);
  await screen.findByText('대학 자료 오류');
  expect(screen.queryByText('조건에 맞는 학과가 없어요')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '대학 자료 다시 불러오기' }));
  await screen.findByRole('button', { name: '의예과 2026학년도 70% 컷 1.230' });
});

test('표 보기: 학과 이름으로 찾고, 행 끝 하트로 그 학과를 담아요', async () => {
  setup([row(), row({ recruit_unit: '약학과', cut_70: '1.8' }), row({ recruit_unit: '간호 학과', cut_70: '2.6' })]);
  render(<MemoryRouter initialEntries={['/admission-results']}><AdmissionResults /></MemoryRouter>);
  await screen.findByRole('button', { name: '의예과 2026학년도 70% 컷 1.230' });
  fireEvent.click(screen.getByRole('button', { name: '표' }));
  const table = () => screen.getAllByRole('table').find(t => t.classList.contains('ar-table'))!;
  await waitFor(() => expect(table().querySelectorAll('tbody tr')).toHaveLength(3));
  fireEvent.change(screen.getByRole('searchbox', { name: '학과 검색' }), { target: { value: '간호학' } }); // 띄어쓰기 달라도 찾아요
  expect([...table().querySelectorAll('tbody th')].map(th => th.textContent)).toEqual(['간호 학과']);
  const heart = within(table()).getByRole('button', { name: '가온대학교 지역균형 간호 학과 관심에 담기' });
  await waitFor(() => expect((heart as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(heart);
  await waitFor(async () => expect((await studentDb.interests.toArray()).map(r => r.department)).toEqual(['간호 학과']));
  fireEvent.change(screen.getByRole('searchbox', { name: '학과 검색' }), { target: { value: '없는과' } });
  expect(await screen.findByText('‘없는과’ 학과가 없어요')).toBeTruthy();
});
test('출처마다 자릿수만 다른 같은 값은 자세한 쪽 하나만 보여요(한국교원대 경쟁률)', async () => {
  const { cells } = await import('../src/components/UniversityResultOverview');
  expect(cells([row({ competition_rate: '3.91' }), row({ competition_rate: '3.9' })], 'competition_rate')).toBe('3.91:1');
  expect(cells([row({ competition_rate: '3.91' }), row({ competition_rate: '4.2' })], 'competition_rate')).toBe('3.91:1 / 4.2:1');
});
test('같은 전형 입학처 원문이 상위 N과목이면 그 전형을 일부 과목 반영으로 알리고 꼬리표를 달아요', async () => {
  setup([row({ basis: '학생부 환산등급 50%/70% (표 머리글 원문)' }), row({ cut_70: '', cut_other: '학생부(전과목) 평균 1.12 / 학생부(10과목) 평균 1.00', basis: '학생부(전과목): 전 교과목 평균 등급 / 학생부(10과목): 반영교과 상위 10과목 평균 등급' })]);
  render(<MemoryRouter initialEntries={['/admission-results']}><AdmissionResults /></MemoryRouter>);
  await screen.findByRole('button', { name: '의예과 2026학년도 70% 컷 1.230' });
  expect(screen.getByText(/이 전형은 상위 10과목 평균으로 발표했어요\(같은 전형 입학처 원문 기준 · 관리자 확인 전\)/)).toBeTruthy();
});

test('학과 검색에서 컷이 없는 학과를 열어도 다른 학과로 바뀌지 않는다', async () => {
  setup([row(), row({ admission_type: '종합', program: '서류형', recruit_unit: '간호학과', cut_70: '', quota: '21' })]);
  render(<MemoryRouter initialEntries={['/admission-results?gu=가온대학교&gd=간호학과']}><AdmissionResults /></MemoryRouter>);
  await screen.findByRole('heading', { name: '가온대학교 간호학과' });
  expect(screen.getByRole('button', { name: '종합' }).getAttribute('aria-pressed')).toBe('true');
  expect(within(screen.getByRole('region', { name: '고른 학과' })).getByText('21')).toBeTruthy();
});

test('학과 검색으로 연 학과가 그래프 두 번째 페이지에 있으면 그 페이지로 이동한다', async () => {
  setup(Array.from({ length: 14 }, (_, i) => row({ recruit_unit: '학과' + i, cut_70: String(1 + i / 10) })));
  render(<MemoryRouter initialEntries={['/admission-results?gu=가온대학교&gd=학과13']}><AdmissionResults /></MemoryRouter>);
  expect(await screen.findByRole('button', { name: /학과13 2026학년도/ })).toBeTruthy();
  expect(screen.getByText('2 / 2')).toBeTruthy();
});
