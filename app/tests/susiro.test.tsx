import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { studentDb } from '../src/store/studentDb';
import { newApplication } from '../src/domain/planner';
import { addToBoard, boardWarnings, moveSlot, newBoard, parseBoards, updateSlot } from '../src/domain/board';
import { parseStudentBackup } from '../src/domain/student';
import { planSummary, recentYears } from '../src/screens/Susiro';

beforeEach(async () => { await studentDb.clearStudentData(); });
afterEach(cleanup);
const app = (university: string) => ({ ...newApplication(), university, program: '교과 전형' });

describe('수시 6장 규칙', () => {
  it('R-CARD-001: 6장 제한, 제외 기관은 따로 센다', () => {
    let b = newBoard('A안');
    for (let i = 0; i < 6; i++) b = addToBoard(b, `a${i}`, `대학${i}`);
    expect(() => addToBoard(b, 'a6', '대학6')).toThrow('6장을 모두 채웠어요');
    b = addToBoard(b, 'k', '광주과학기술원');
    expect([b.slots.length, b.exempt.length]).toEqual([6, 1]);
    expect(() => addToBoard(b, 'a0', '대학0')).toThrow('이미');
  });
  it('R-CARD-002: 같은 날 면접·논술 2개 이상이면 경고, R-CARD-003은 판정이 있을 때만', () => {
    let b = addToBoard(addToBoard(newBoard('A안'), 'x', '가'), 'y', '나');
    b = updateSlot(b, { ...b.slots[0], exam_kind: '면접', exam_date: '2027-11-20' });
    b = updateSlot(b, { ...b.slots[1], exam_kind: '면접', exam_date: '2027-11-20' });
    const names = (id: string) => ({ x: '가대', y: '나대' })[id]!;
    expect(boardWarnings(b, names).map(w => [w.code, w.title, w.message])).toEqual([['R-CARD-002', '면접 일정이 겹쳐요', '11월 20일(토)에 가대·나대 고사가 함께 있어요. 한 곳은 다른 카드로 바꿔 보세요.']]);
    expect(boardWarnings(b, names, () => '위험').map(w => w.code)).toEqual(['R-CARD-002', 'R-CARD-003']);
    expect(moveSlot(b, 0, 1).slots.map(s => s.application_id)).toEqual(['y', 'x']);
  });
  it('백업의 수시로 기록은 등록된 전형만 가리킬 수 있다', () => {
    const a = app('가대'), b = addToBoard(newBoard('A안'), a.id, a.university);
    expect(parseStudentBackup({ grades: [], attendance: [], planning: { applications: [a], tasks: [] }, boards: [b] }).boards).toHaveLength(1);
    expect(() => parseBoards([b], new Set())).toThrow();
    expect(() => parseStudentBackup({ grades: [], attendance: [], boards: [b] })).toThrow();
  });
});

describe('수시로 화면', () => {
  it('PDF로 내보내기(print-summary): 인쇄할 때만 표지·6칸 표·카드 상세·점검·고지를 담은 A4 리포트를 그린다', async () => {
    const a = app('가온대');
    await studentDb.saveApplication(a);
    const one = addToBoard(newBoard('A안'), a.id, a.university), b = updateSlot(one, { ...one.slots[0], memo: '면접 준비 먼저' });
    await studentDb.boards.put(b);
    const { container } = render(<MemoryRouter initialEntries={['/susiro']}><App /></MemoryRouter>);
    await screen.findByText('가온대');
    expect(container.ownerDocument.querySelector('.susi-print')).toBeNull();
    fireEvent(window, new Event('beforeprint'));
    const sheet = container.ownerDocument.querySelector('.susi-print') as HTMLElement;
    expect(sheet.querySelector('h1')!.textContent).toBe('수시로 A안 리포트');
    expect(sheet.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(sheet.querySelector('tbody tr')!.textContent).toContain('판정 준비 중');
    expect(sheet.textContent).toContain('1 가온대 면접 준비 먼저');
    expect(sheet.querySelector('.disclaimer-note')!.textContent).toContain('대학 공식 자료가 최종 기준이에요');
    expect(sheet.textContent).not.toMatch(/합격 (확률|가능|보장)/);
    fireEvent(window, new Event('afterprint'));
    await waitFor(() => expect(container.ownerDocument.querySelector('.susi-print')).toBeNull());
  });
  it('등록한 전형을 담고 순서를 바꾸고, 지운 전형은 보드에서도 빠진다', async () => {
    const a = app('가온대'), c = app('누리대');
    await studentDb.saveApplication(a); await studentDb.saveApplication(c);
    render(<MemoryRouter initialEntries={['/susiro']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: '아직 담은 대학이 없어요' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '상담카드 보내기' }) as HTMLButtonElement).disabled).toBe(true);
    for (const n of ['가온대', '누리대']) {
      fireEvent.click(screen.getAllByRole('button', { name: '+ 대학 담기' })[0]);
      fireEvent.click(within(screen.getByRole('dialog', { name: '대학 담기' })).getByRole('button', { name: new RegExp(n) }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await screen.findByText(n);
    }
    expect(screen.getByText('6회 제외 0장 · 빈 칸 4칸')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '순서 변경' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: '순서 변경' })).getByRole('button', { name: '1순위 아래로' }));
    fireEvent.click(screen.getByRole('button', { name: '적용하기' }));
    await waitFor(async () => expect((await studentDb.boards.toArray())[0].slots.map(s => s.application_id)).toEqual([c.id, a.id]));
    await studentDb.deleteApplication(c.id);
    await waitFor(async () => expect((await studentDb.boards.toArray())[0].slots.map(s => s.application_id)).toEqual([a.id]));
  });

  it('2026-11-30: 지원 준비에 없는 관심 전형도 담기에 보이고, 담으면 지원 준비에 등록된 뒤 칸에 들어간다', async () => {
    await studentDb.setInterest('다솜대', '학생부교과', true, '화학과');
    render(<MemoryRouter initialEntries={['/susiro']}><App /></MemoryRouter>);
    await screen.findByRole('heading', { name: '아직 담은 대학이 없어요' });
    fireEvent.click(screen.getAllByRole('button', { name: '+ 대학 담기' })[0]);
    const dialog = screen.getByRole('dialog', { name: '대학 담기' });
    expect(within(dialog).getByRole('heading', { name: '관심 전형' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: '다솜대 · 학생부교과 · 화학과 · 관심 전형' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const apps = await studentDb.applications.toArray();
    expect(apps.map(x => [x.university, x.program, x.department])).toEqual([['다솜대', '학생부교과', '화학과']]);
    expect((await studentDb.boards.toArray())[0].slots.map(s => s.application_id)).toEqual([apps[0].id]);
  });
});

it('PDF 리포트 3개년 입결: 학년도마다 한 줄(컷 있는 줄 먼저), 최근 3개년만', () => {
  const r = (result_year: string, cut_70 = '') => ({ result_year, cut_70, cut_50: '', metric: '교과등급', grade_system: '9' }) as never;
  const got = recentYears([r('2023', '2.1'), r('2026'), r('2026', '1.9'), r('2025', '2.0'), r('2024', '2.2')]);
  expect(got.map((x: { result_year: string; cut_70: string }) => `${x.result_year}:${x.cut_70}`)).toEqual(['2026:1.9', '2025:2.0', '2024:2.2']);
});

it('PDF 리포트 시행계획 요약: 같은 대학 수시 전형이 하나로 정해질 때만, 학과 인원을 함께', () => {
  const pr = (name: string, units?: [string, number, number[]][]) => ({ name, round: '수시', type: '교과', quota: '580명', method: '교과 100%', minimum: '없음', eligibility: '', pages: [], document_id: 'd', interview: '없음', units });
  const plans = [{ university: '가온대학교', year: 2028, programs: [pr('지역균형', [['행정학과', 12, [3]]]), pr('네오르네상스'), pr('학교장추천'), pr('학교장추천Ⅱ')] }] as never;
  expect(planSummary(plans, { university: '가온대학교', program: '학생부교과(지역균형)', department: '행정학과' }))
    .toEqual({ year: 2028, quota: '행정학과 12명 · 전형 전체 580명', method: '교과 100%', minimum: '없음', interview: '없음' });
  expect(planSummary(plans, { university: '가온대학교', program: '학생부교과', department: '' })).toBeNull(); // 애매하면 비워 둬요
  expect(planSummary(plans, { university: '다른대학교', program: '지역균형', department: '' })).toBeNull();
});
