import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { studentDb } from '../src/store/studentDb';
import { gradeLabel, parseMocks, readGrade, type CutTable, type ProviderTable } from '../src/domain/mock';
import { parseStudentBackup } from '../src/domain/student';

// Test-only provider tables (two vendors disagree on 국어 컷); not product data.
const vendor = (provider: string, kor: number[], score?: { raw: number; std: number; pct: number }): ProviderTable => ({
  id: provider, source: 'test', review_status: 'verified', provider, kind: 'expected', as_of: '2026-11-18', subjects: {
    국어: { absolute: false, rows: kor.map((raw, i) => ({ grade: i + 1, raw })), ...(score ? { scores: [score] } : {}) },
    영어: { absolute: true, rows: [{ grade: 1, raw: 90 }, { grade: 2, raw: 80 }] },
  } });
const table: CutTable = { exam: 'x', tables: [vendor('가', [92, 86, 79], { raw: 87, std: 130, pct: 92 }), vendor('나', [94, 88, 81], { raw: 87, std: 128, pct: 89 })] };
beforeEach(async () => { await studentDb.clearStudentData(); });
afterEach(cleanup);

describe('예상 등급 읽기', () => {
  it('업체마다 원점수 행을 읽고 업체 사이 범위를 보인다', () => {
    expect(gradeLabel(readGrade(87, '국어', table))).toBe('약 2~3등급');
    expect(gradeLabel(readGrade(89, '국어', table))).toBe('약 2등급');
    expect(gradeLabel(readGrade(50, '국어', table))).toBe('약 4등급');
    expect(gradeLabel(readGrade(92, '영어', table))).toBe('1등급');
    expect(readGrade(87, '국어', table)).toMatchObject({ std: [128, 130], pct: [89, 92], count: 2 });
    expect(readGrade(89, '국어', table)).toMatchObject({ std: null, pct: null }); // 표에 없는 점수는 채우지 않는다
  });
  it('검수 전 업체는 범위에서 뺀다', () => {
    const mixed: CutTable = { exam: 'x', tables: [table.tables[0], { ...table.tables[1], review_status: 'draft' }] };
    expect(gradeLabel(readGrade(87, '국어', mixed))).toBe('약 2등급');
  });
  it('검수 전 표나 없는 영역은 읽지 않는다', () => {
    expect(readGrade(87, '국어', { ...table, tables: table.tables.map(t => ({ ...t, review_status: 'draft' as const })) })).toEqual({ status: 'pending', reason: '등급컷 준비 중' });
    expect(readGrade(40, '한국사', table).status).toBe('pending');
  });
  it('원점수 범위를 검사한다', () => {
    expect(() => parseMocks([{ exam: 'x', raw: { 한국사: 51 }, updated_at: '' }])).toThrow();
    expect(parseStudentBackup({ grades: [], attendance: [], mocks: [{ exam: 'x', raw: { 국어: 87 }, updated_at: '' }] }).mocks).toHaveLength(1);
  });
});
describe('모의고사 화면', () => {
  it('빠른 영역별 저장과 삭제가 다른 영역을 덮어쓰지 않는다', async () => {
    await Promise.all([
      studentDb.saveMockArea('시험', '국어', 87),
      studentDb.saveMockArea('시험', '수학', 90),
      studentDb.saveMockArea('시험', '한국사', 0),
    ]);
    expect((await studentDb.mocks.get('시험'))?.raw).toEqual({ 국어: 87, 수학: 90, 한국사: 0 });
    await Promise.all([studentDb.saveMockArea('시험', '국어', undefined), studentDb.saveMockArea('시험', '영어', 88)]);
    expect((await studentDb.mocks.get('시험'))?.raw).toEqual({ 수학: 90, 한국사: 0, 영어: 88 });
    await expect(studentDb.saveMockArea('시험', '한국사', 51)).rejects.toThrow();
    expect((await studentDb.mocks.get('시험'))?.raw.한국사).toBe(0);
  });
  it('추이에서 복원한 시험 수정으로 이동해 그 시험을 고쳐 저장한다', async () => {
    const exam = '2025년 6월 복원 기록';
    await studentDb.saveMock({ exam, raw: { 국어: 70 }, updated_at: '' });
    render(<MemoryRouter initialEntries={['/score-trend']}><App /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('link', { name: `${exam} 성적 수정` }));
    const input = await screen.findByLabelText('국어 원점수') as HTMLInputElement;
    expect(screen.getByRole('heading', { name: exam })).toBeTruthy();
    expect(input.value).toBe('70');
    fireEvent.change(input, { target: { value: '75' } }); fireEvent.blur(input);
    await screen.findByText('이 기기에 저장했어요');
    expect((await studentDb.snapshot()).mocks?.[0].raw.국어).toBe(75);
  });
  it('원점수를 저장하고, 잘못된 값은 저장하지 않는다', async () => {
    render(<MemoryRouter initialEntries={['/mock-score']}><App /></MemoryRouter>);
    expect(await screen.findByText('이 시험에 넣은 원점수가 아직 없어요')).toBeTruthy();
    expect((screen.getAllByRole('button', { name: '선생님께 보내기' })[0] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '원점수 넣기' }));
    const kor = await screen.findByLabelText('국어 원점수');
    fireEvent.change(kor, { target: { value: '87' } }); fireEvent.blur(kor);
    await waitFor(async () => expect((await studentDb.mocks.toArray())[0].raw).toEqual({ 국어: 87 }));
    expect(await screen.findByText('6개 중 1개 입력')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '2026년 10월 학력평가(고2)' })).toBeTruthy(); // 저장한 시험이 없으면 등급컷 있는 가장 최근 고2 학평
    expect(screen.queryByText('등급컷 준비 중')).toBeNull(); // 승인된 분석 표로 등급을 읽어요
    const social = screen.getByLabelText('통합사회 원점수');
    fireEvent.change(social, { target: { value: '60' } }); fireEvent.blur(social);
    expect((await screen.findByRole('alert')).textContent).toContain('통합사회 원점수는 0~50 사이 정수로 적어 주세요');
    expect((await studentDb.mocks.toArray())[0].raw).toEqual({ 국어: 87 });
  });
});
describe('샘플 모드 = 시안 데모(346:140444, 2026-12-08 개편)', () => {
  it('11월 학평 6영역 → 업체 간 범위, 최저 판정, 등급컷 표 두 보기, 지우면 샘플 모의고사도 빠진다', async () => {
    const { showSample, clearSample } = await import('../src/data/sample');
    await showSample();
    try {
      render(<MemoryRouter initialEntries={['/mock-score']}><App /></MemoryRouter>);
      expect(await screen.findByRole('heading', { name: '2026년 11월 학력평가(고2)' })).toBeTruthy();
      expect(screen.getByText('업체 예상 5곳 · 검수 2026-11-20')).toBeTruthy();
      expect(screen.getByText('표준점수 128~131 · 백분위 89~93')).toBeTruthy();
      expect(screen.getAllByText('표준점수 · 백분위 해당 없음')).toHaveLength(2);
      // 판정용 등급 = 범위의 불리한 쪽: 국 3 · 수 2 · 영 1 · 탐 3 → 경희(수학 포함 2개 합 3) 3, 성균관(3개 합 7) 6
      expect(screen.getByText('2 / 2장')).toBeTruthy();
      expect(screen.getByText('등급 합 3')).toBeTruthy();
      expect(screen.getByText('등급 합 6')).toBeTruthy();
      fireEvent.click(screen.getAllByRole('button', { name: /업체 5곳/ })[0]);
      expect(screen.getByText('업체 예상 5곳 · 공식 발표 전이에요')).toBeTruthy();
      expect(screen.getByText('검수 전이라 뺀 업체 1곳 — 검수가 끝나면 채워져요')).toBeTruthy();
      expect(screen.queryByText('메가스터디')).toBeNull(); // 검수 전 업체 값 · 이름은 펼침에 나오지 않는다
      // 등급컷 표: 업체별(대성마이맥) 국어 2등급 컷 85가 내 점수 칸
      expect(screen.getByLabelText('국어 2등급 컷 85, 내 원점수 87점이 들어가는 칸')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: '과목별' }));
      expect(screen.getByLabelText('국어 3등급 컷 80, 내 원점수 87점이 들어가는 칸')).toBeTruthy(); // 종로학원은 3등급
      expect(screen.getByText('메가스터디')).toBeTruthy(); // 검수 전 업체 열은 이름만
      fireEvent.click(screen.getByRole('button', { name: '대성마이맥 ›' }));
      expect(await screen.findByRole('dialog', { name: '대성마이맥 · 국어 등급컷' })).toBeTruthy();
      expect(screen.getByText('검수 전 기준이라 판정하지 않았어요')).toBeTruthy();
      expect(screen.getByText(/최저 없는 2·5·6번은 뺐어요/)).toBeTruthy();
    } finally { await clearSample(); }
    expect(await studentDb.mocks.count()).toBe(0);
  });
});
