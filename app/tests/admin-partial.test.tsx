import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../src/App';
import { adminDb } from '../src/store/adminDb';
import { resetReleasedRules } from '../src/data/releasedRules';

// 실제 배포 규칙 파일 하나(선문대 상위 15과목 포함)를 그대로 써요
import release from '../public/data/scoring-rules.json';

beforeEach(async () => {
  await adminDb.partial.clear(); resetReleasedRules();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).endsWith('scoring-rules.json') ? new Response(JSON.stringify(release)) : new Response('{}')));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear(); resetReleasedRules(); });

test('반영 범위 탭: 규칙 추정 대학을 보여 주고, 출처를 적어 저장한 뒤 서로 다른 2명이 승인하면 내보낼 수 있다', async () => {
  render(<MemoryRouter initialEntries={['/admin/admin-rules/partial']}><App /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: '반영 범위 검수' })).toBeTruthy();
  const exportButton = screen.getByRole('button', { name: '공개 파일 내보내기' }) as HTMLButtonElement;
  fireEvent.click(await screen.findByRole('button', { name: '선문대학교' }));
  const dialog = await screen.findByRole('dialog');
  expect((within(dialog).getByLabelText('반영 범위') as HTMLInputElement).value).toBe('상위 15과목');
  const approve = within(dialog).getByRole('button', { name: '승인' }) as HTMLButtonElement;
  expect(approve.disabled).toBe(true);
  fireEvent.change(within(dialog).getByLabelText('출처 이름'), { target: { value: '2026 수시 입시결과' } });
  fireEvent.change(within(dialog).getByLabelText('출처 주소'), { target: { value: 'https://ipsi.sunmoon.ac.kr/result' } });
  fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
  await waitFor(() => expect(approve.disabled).toBe(false));
  fireEvent.change(screen.getByLabelText('검수자 이름'), { target: { value: '관리자 A' } });
  fireEvent.click(approve);
  expect(await within(dialog).findByText(/내가 승인한 판단이에요/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('검수자 이름'), { target: { value: '관리자 B' } });
  fireEvent.click(within(dialog).getByRole('button', { name: '승인' }));
  await waitFor(() => expect(exportButton.disabled).toBe(false));
  expect((await adminDb.partial.get('선문대학교'))!.approvals.map(a => a.reviewer)).toEqual(['관리자 A', '관리자 B']);
});
