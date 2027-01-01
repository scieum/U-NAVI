const { track, daysLeft } = require('./update-policy.cjs');

// GitHub may return a release description as HTML. Only send plain text to React.
function noteLines(value) {
  if (Array.isArray(value)) value = value[0]?.note;
  if (typeof value !== 'string') return [];
  return value.slice(0, 8000).replace(/<\/?(?:li|p|br|div)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .split(/\r?\n/).map(line => line.replace(/^\s*[-*•#]+\s*/, '').trim().slice(0, 220))
    .filter(Boolean).slice(0, 6);
}

function createUpdates(updater, current, store) {
  let pending = store.read();
  const updated = pending?.version === current;
  let state = { current, updated, stage: 'idle', version: '', notes: [], percent: 0, left: null, revision: 0 };
  function publish(stage, data = {}) {
    state = { ...state, ...data, stage, revision: state.revision + 1 };
    store.notify(state);
  }
  function save(value) {
    pending = value;
    try { store.write(value); } catch { /* A read-only profile must not block startup. */ }
  }
  if (updated) save(null);
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  function fail() {
    if (state.stage === 'checking') publish('check-error');
    else if (state.stage === 'installing') publish('install-error');
    else if (state.stage === 'downloading') publish('download-error');
    // An offline launch is normal and should not interrupt the teacher.
  }
  async function download() {
    publish('downloading', { percent: 0 });
    try { await updater.downloadUpdate(); } catch { fail(); }
  }
  updater.on('error', fail);
  // checking·latest·check-error는 교사가 [업데이트 확인]을 눌렀을 때만 생겨요.
  const quiet = ['idle', 'checking', 'latest', 'check-error'];
  updater.on('update-not-available', () => {
    if (pending) save(null);
    if (state.stage === 'checking') publish('latest');
  });
  updater.on('update-available', info => {
    if (!quiet.includes(state.stage)) return;
    const alreadyDownloaded = pending?.version === info.version && pending.downloaded;
    const next = track(pending, info.version, Date.now());
    const left = daysLeft(next, Date.now());
    save({ ...next, downloaded: !!alreadyDownloaded });
    const data = { version: info.version, left, notes: noteLines(info.releaseNotes) };
    if (!left || alreadyDownloaded) {
      state = { ...state, ...data };
      void download(); // electron-updater revalidates cached files before installation.
    } else publish('available', data);
  });
  updater.on('download-progress', ({ percent }) => {
    const n = Math.max(0, Math.min(100, Math.floor(percent)));
    if (state.stage === 'downloading' && Number.isFinite(n) && n !== state.percent) publish('downloading', { percent: n });
  });
  updater.on('update-downloaded', ({ version }) => {
    if (state.stage !== 'downloading' || version !== state.version) return;
    save({ ...pending, downloaded: true });
    publish('ready', { percent: 100 });
  });
  async function check(manual = false) {
    if (!quiet.includes(state.stage) || (!manual && state.stage === 'checking')) return;
    if (manual) publish('checking');
    try { await updater.checkForUpdates(); } catch { fail(); }
  }
  return {
    check,
    action(action, version) {
      if (action === 'snapshot') return state;
      if (action === 'check') return void check(true);
      if (version !== state.version) return;
      if (action === 'download' && ['available', 'download-error'].includes(state.stage)) void download();
      if (action === 'install' && state.stage === 'ready') {
        publish('installing');
        setImmediate(() => { try { updater.quitAndInstall(true, true); } catch { fail(); } });
      }
    },
  };
}

module.exports = { createUpdates, noteLines };
