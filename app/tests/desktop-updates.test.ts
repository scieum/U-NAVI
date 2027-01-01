import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { expect, test, vi } from 'vitest';

const { createUpdates, noteLines } = createRequire(import.meta.url)('../electron/updates.cjs');

function setup(pending: unknown = null) {
  const updater = Object.assign(new EventEmitter(), {
    checkForUpdates: vi.fn(), downloadUpdate: vi.fn(), quitAndInstall: vi.fn(),
  });
  const store = { read: () => pending, write: vi.fn(), notify: vi.fn() };
  const flow = createUpdates(updater, '0.0.15', store);
  const snapshot = () => flow.action('snapshot');
  return { updater, store, flow, snapshot };
}
const next = { version: '0.0.16', releaseNotes: '<ul><li>첫 번째</li><li>두 번째</li></ul>' };

test('설치가 끝나면 이전 버전의 대기 기록을 지우고 적용 결과를 표시한다', () => {
  const { snapshot, store } = setup({ version: '0.0.15', since: 1 });
  expect(snapshot().updated).toBe(true);
  expect(store.write).toHaveBeenCalledWith(null);
});

test('사용자가 받기를 선택한 버전만 진행률을 알리고, 완료 전이나 중복 설치는 막는다', async () => {
  const { updater, flow, snapshot } = setup();
  updater.emit('update-available', next);
  expect(snapshot()).toMatchObject({ stage: 'available', notes: ['첫 번째', '두 번째'], left: 7 });
  flow.action('download', 'wrong');
  flow.action('install', next.version);
  expect(updater.downloadUpdate).not.toHaveBeenCalled();
  expect(updater.quitAndInstall).not.toHaveBeenCalled();
  flow.action('download', next.version);
  flow.action('download', next.version);
  expect(updater.downloadUpdate).toHaveBeenCalledTimes(1);
  updater.emit('download-progress', { percent: 62.7 });
  updater.emit('update-downloaded', { version: 'wrong' });
  expect(snapshot()).toMatchObject({ stage: 'downloading', percent: 62 });
  updater.emit('update-downloaded', next);
  expect(snapshot().stage).toBe('ready');
  flow.action('install', next.version);
  flow.action('install', next.version);
  await vi.waitFor(() => expect(updater.quitAndInstall).toHaveBeenCalledTimes(1));
  expect(updater.quitAndInstall).toHaveBeenCalledWith(true, true);
});

test('기한이 지나면 자동으로 받고, 받기와 설치 실패를 구별한다', async () => {
  const { updater, flow, snapshot } = setup({ version: '0.0.15-preview', since: 0 });
  updater.emit('update-available', next);
  expect(snapshot()).toMatchObject({ stage: 'downloading', left: 0 });
  updater.emit('error', new Error('network'));
  expect(snapshot().stage).toBe('download-error');
  flow.action('download', next.version);
  updater.emit('update-downloaded', next);
  updater.quitAndInstall.mockImplementation(() => { throw Error('install'); });
  flow.action('install', next.version);
  await vi.waitFor(() => expect(snapshot().stage).toBe('install-error'));
});

test('오프라인 시작과 마크업이 섞인 릴리스 노트 처리', async () => {
  const { updater, flow, snapshot } = setup();
  updater.checkForUpdates.mockRejectedValue(new Error('network'));
  await flow.check();
  expect(snapshot().stage).toBe('idle');
  expect(noteLines([{ note: '<p>학과 검색</p><img src=x>' }])).toEqual(['학과 검색']);
});

test('직접 확인하면 최신 버전·확인 실패를 알리고, 자동 확인 실패는 조용히 넘긴다', async () => {
  const { updater, flow, snapshot } = setup();
  flow.action('check');
  expect(snapshot().stage).toBe('checking');
  updater.emit('update-not-available', {});
  expect(snapshot().stage).toBe('latest');
  updater.checkForUpdates.mockRejectedValue(new Error('network'));
  await flow.check();
  expect(snapshot().stage).toBe('latest');
  flow.action('check');
  await vi.waitFor(() => expect(snapshot().stage).toBe('check-error'));
  updater.emit('update-available', next);
  expect(snapshot()).toMatchObject({ stage: 'available', version: '0.0.16' });
});
