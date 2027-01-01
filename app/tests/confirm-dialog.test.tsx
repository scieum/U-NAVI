import { act, fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { askConfirm } from '../src/components/ConfirmDialog';

test('앱 안 확인 창은 바꾸기면 true, 취소·Esc면 false를 돌려주고 닫힌다', async () => {
  let answer!: Promise<boolean>;
  await act(async () => { answer = askConfirm('이 기기에서 고친 내용은 사라져요.'); });
  expect(screen.getByRole('dialog', { name: '가져온 파일로 바꿀까요?' })).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: '바꾸기' })); });
  expect(await answer).toBe(true);
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(async () => { answer = askConfirm('다시 묻기'); });
  await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
  expect(await answer).toBe(false);
  expect(screen.queryByRole('dialog')).toBeNull();
});
