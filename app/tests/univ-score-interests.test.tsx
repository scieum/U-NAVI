import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { scoringRule, subject } from './fixtures';
import * as released from '../src/data/releasedRules';
import { addInterestToBoard } from '../src/data/doelgakLink';
import { setSampleFlag } from '../src/data/sample/mode';
import { newBoard } from '../src/domain/board';
import { interestId } from '../src/domain/interests';
import { UniversityScores } from '../src/screens/UnivScore';
import { studentDb } from '../src/store/studentDb';

const university = '가온대';
beforeEach(async () => {
  vi.spyOn(released, 'useReleasedRulesState').mockReturnValue({
    rules: ['일반전형', '지역전형'].map((program, i) => scoringRule({ university, program, id: 'test-' + i })),
    loading: false, failed: false, retry: vi.fn(),
  });
  await studentDb.clearStudentData();
  await studentDb.grades.put(subject());
});
afterEach(() => { cleanup(); setSampleFlag('off'); vi.restoreAllMocks(); });

async function openRemoval() {
  render(<MemoryRouter><UniversityScores /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /가온대 .*환산 상세/ }));
  fireEvent.click(await screen.findByRole('button', { name: '가온대 관심에서 빼기' }));
  return within(screen.getByRole('dialog'));
}

test('대학별 환산에서 지정한 한 건만 빼고 다른 전형과 지원 준비·수시로는 유지한다', async () => {
  await addInterestToBoard({ university, program: '일반전형', department: '간호학과' }, newBoard('A안').id, 'A안');
  await studentDb.setInterest(university, '지역전형', true, '간호학과');
  await studentDb.setInterest(university, '일반전형', true, '경영학과');
  await studentDb.setInterest('다른대', '일반전형', true, '간호학과');
  const before = await studentDb.snapshot();
  const dialog = await openRemoval();
  expect(dialog.getAllByRole('radio')).toHaveLength(3);
  expect((dialog.getByRole('button', { name: '빼기' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(dialog.getByRole('radio', { name: '일반전형 · 간호학과' }));
  fireEvent.click(dialog.getByRole('button', { name: '빼기' }));
  const removed = interestId(university, '일반전형', '간호학과');
  await waitFor(async () => expect(await studentDb.snapshot()).toEqual({
    ...before, interests: before.interests!.filter(i => i.id !== removed),
  }));
});

test('확인창이 열린 뒤 추가한 관심은 보존하고 처음 확인한 항목만 해제한다', async () => {
  await studentDb.setInterest(university, '일반전형', true, '간호학과');
  const dialog = await openRemoval();
  expect(dialog.getByText(/일반전형 · 간호학과/)).toBeTruthy();
  await studentDb.setInterest(university, '지역전형', true, '경영학과');
  fireEvent.click(dialog.getByRole('button', { name: '빼기' }));
  await waitFor(async () => expect((await studentDb.interests.toArray()).map(i => i.program)).toEqual(['지역전형']));
});

test('샘플 환산에서 하트를 빼도 실제 저장한 동명 대학의 관심은 보존한다', async () => {
  await studentDb.setInterest('솔빛대학교', '일반전형', true, '수학과');
  const before = await studentDb.interests.toArray();
  setSampleFlag('on');
  render(<MemoryRouter><UniversityScores /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /솔빛대학교 .*환산 상세/ }));
  fireEvent.click(screen.getByRole('button', { name: '솔빛대학교 관심에서 빼기' }));
  fireEvent.click(screen.getByRole('button', { name: '빼기' }));
  await screen.findByText('관심 전형에서 뺐어요');
  expect(screen.queryByRole('button', { name: /솔빛대학교 .*환산 상세/ })).toBeNull();
  expect(await studentDb.interests.toArray()).toEqual(before);
});
