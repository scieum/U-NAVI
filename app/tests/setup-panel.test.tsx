import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ClassGate } from '../src/components/ClassGate';
import { useClass } from '../src/store/teacherDb';

vi.mock('../src/store/teacherDb', async importOriginal => ({
  ...await importOriginal<typeof import('../src/store/teacherDb')>(),
  useClass: vi.fn(),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

test('학급 읽기 실패 후 다시 시도하면 새 요청으로 전환하고 로딩 창을 닫아도 조회를 유지한다', () => {
  vi.mocked(useClass).mockImplementation(attempt => attempt ? undefined : { data: null, error: '저장 권한을 확인해 주세요.' });
  render(<ClassGate slug="test" title="학급">{() => null}</ClassGate>);
  expect(screen.getByRole('dialog').textContent).toContain('저장 권한을 확인해 주세요.');
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(useClass).toHaveBeenLastCalledWith(1);
  expect(screen.getByRole('dialog').querySelector('.setup-gilkong')?.getAttribute('src')).toBe('/assets/loading/record.png');
  fireEvent.click(screen.getByRole('button', { name: '창 닫기' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('학급 데이터를 읽고 있어요.');
});
