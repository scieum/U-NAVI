import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { AddToSusiro } from '../src/components/AddToSusiro';
import { studentDb } from '../src/store/studentDb';
import { interestId } from '../src/domain/interests';

beforeEach(async () => { await studentDb.clearStudentData(); });
afterEach(cleanup);

test('2026-11-30: 될각 카드에서 관심 전형을 아직 없는 A안에 담으면 안이 만들어지고 지원 준비에도 등록돼요', async () => {
  const i = { id: interestId('가온대', '학생부교과', '화학과'), university: '가온대', program: '학생부교과', department: '화학과', created_at: '2026-11-30T00:00:00Z' };
  render(<MemoryRouter><AddToSusiro interest={i} boards={[]} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: '가온대 · 학생부교과 · 화학과 수시로에 담기' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: '수시로에 담기' })).getByRole('button', { name: 'A안 · 0/6장 (새로 만들어요)' }));
  expect((await screen.findByRole('status')).textContent).toContain('A안에 담았어요.');
  const [app] = await studentDb.applications.toArray(), [board] = await studentDb.boards.toArray();
  expect([app.university, app.department, board.name, board.slots.map(s => s.application_id)]).toEqual(['가온대', '화학과', 'A안', [app.id]]);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
