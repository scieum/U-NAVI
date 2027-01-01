import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { DesktopUpdates, type UpdateState } from '../src/components/DesktopUpdates';

afterEach(() => { cleanup(); delete window.unaviUpdates; localStorage.clear(); });
function setup(overrides: Partial<UpdateState> = {}) {
  let send!: (state: UpdateState) => void;
  let state: UpdateState = { stage: 'available', current: '0.0.14', version: '0.0.15', percent: 0, updated: false,
    left: 7, revision: 1, notes: ['학과 검색을 추가했어요.'], ...overrides };
  const bridge = { subscribe(fn: typeof send) { send = fn; fn(state); return () => {}; }, check: vi.fn(), download: vi.fn(), install: vi.fn() };
  window.unaviUpdates = bridge;
  render(<DesktopUpdates />);
  return { bridge, update(change: Partial<UpdateState>) { state = { ...state, ...change, revision: state.revision + 1 }; act(() => send(state)); } };
}

test('업데이트 안내를 미룬 뒤 다시 열어 받고, 창을 닫아도 준비가 끝나면 알려 준다', () => {
  const { bridge, update } = setup();
  expect(screen.getByText('학과 검색을 추가했어요.')).toBeTruthy();
  fireEvent.click(screen.getByText('나중에'));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByText('새 버전 0.0.15'));
  fireEvent.click(screen.getByText('지금 받기'));
  expect(bridge.download).toHaveBeenCalledWith('0.0.15');
  update({ stage: 'downloading', percent: 62 });
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('62');
  fireEvent.click(screen.getByText('계속 작업하기'));
  update({ percent: 80 });
  expect(screen.queryByRole('dialog')).toBeNull();
  update({ stage: 'ready', percent: 100, left: 0 });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByText('나중에')).toBeNull();
  fireEvent.click(screen.getByRole('dialog').querySelector('button')!);
  expect(bridge.install).toHaveBeenCalledWith('0.0.15');
});

test('설치 후 새 기능은 한 번만 자동 안내하고 변경 내역은 다시 볼 수 있다', () => {
  setup({ stage: 'idle', current: '0.0.15', updated: true });
  expect(screen.getByText('업데이트 완료')).toBeTruthy();
  fireEvent.click(screen.getByText('확인'));
  cleanup();
  setup({ stage: 'idle', current: '0.0.15', updated: true });
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByText('버전 0.0.15 · 변경 내역'));
  expect(screen.getByText(/대학 찾기에서 학과별/)).toBeTruthy();
});

test('학생 웹에서는 업데이트 안내가 노출되지 않는다', () => {
  expect(render(<DesktopUpdates />).container.childElementCount).toBe(0);
});

test('변경 내역 창에서 업데이트를 확인하고, 최신·실패·기한 지남을 앱 창으로 알린다', () => {
  const { bridge, update } = setup({ stage: 'idle', current: '0.0.15', version: '', updated: true });
  const check = bridge.check;
  fireEvent.click(screen.getByText('업데이트 확인'));
  expect(check).toHaveBeenCalled();
  update({ stage: 'checking' });
  expect((screen.getByText('확인 중') as HTMLButtonElement).disabled).toBe(true);
  update({ stage: 'latest' });
  expect(screen.getByText('최신 버전이에요')).toBeTruthy();
  expect(screen.queryByText('나중에')).toBeNull();
  update({ stage: 'check-error' });
  fireEvent.click(screen.getByText('다시 확인'));
  expect(check).toHaveBeenCalledTimes(2);
  update({ stage: 'ready', version: '0.0.16', left: 0 });
  expect(screen.getByText('새 버전을 적용해 주세요')).toBeTruthy();
  expect(screen.queryByText('나중에')).toBeNull();
});
