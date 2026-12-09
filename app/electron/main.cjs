// 교사용 데스크톱 앱(Electron). 웹 빌드(dist)를 app:// 주소로 띄워요.
// 학급 데이터는 이 PC의 앱 데이터 폴더(IndexedDB)에만 있고, 서버는 '서버에 저장'을 누를 때만 백업으로 써요.
const { app, BrowserWindow, protocol, net, shell, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { resolve } = require('./resolve.cjs');

const ROOT = path.join(__dirname, '..', 'dist');
const ORIGIN = 'app://unavi';

// standard+secure라야 localStorage·IndexedDB·fetch가 https 사이트처럼 동작해요. 서비스 워커는 막아 두고(등록 실패는 앱이 무시해요).
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

// 창 최소 너비 600 = design.md 태블릿 구간(600~1023) 시작. 그보다 좁은 모바일 배치는 PC 창에서 쓰지 않아요.
function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, minWidth: 600, minHeight: 700, autoHideMenuBar: true, title: 'U:NAVI 교사용',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  // 바깥 링크(대학 누리집 등)는 기본 브라우저로 열어요.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/.test(url)) void shell.openExternal(url); } });
  void win.loadURL(`${ORIGIN}/`);
  return win;
}

// 새 버전(GitHub Releases)을 받아 두고 알려요. 선생님이 고르면 바로, 기한(update-policy.cjs)이 지나면 실행할 때 업데이트해요.
// 기한이 지난 강제 업데이트도 앱을 켠 직후에만 일어나서, 작업 중에 창이 닫히지 않아요. 오프라인이면 조용히 넘어가요.
function setupUpdates(win) {
  const { autoUpdater } = require('electron-updater');
  const { track, daysLeft } = require('./update-policy.cjs');
  const file = path.join(app.getPath('userData'), 'update-pending.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
  const clear = () => fs.rmSync(file, { force: true });
  const install = () => setImmediate(() => autoUpdater.quitAndInstall(true, true));

  autoUpdater.autoInstallOnAppQuit = false; // '나중에'를 고르면 닫을 때도 설치하지 않아요.
  if (read()?.version === app.getVersion()) clear();
  autoUpdater.on('update-not-available', clear);
  autoUpdater.on('update-downloaded', async ({ version }) => {
    const pending = track(read(), version, Date.now());
    fs.writeFileSync(file, JSON.stringify(pending));
    const left = daysLeft(pending, Date.now());
    if (left === 0) {
      await dialog.showMessageBox(win, { type: 'info', title: 'U:NAVI 업데이트', buttons: ['확인'],
        message: `업데이트 기한이 지나 새 버전 ${version}(으)로 업데이트할게요.`,
        detail: '학급 기록은 이 PC에 그대로 남아 있어요. 업데이트가 끝나면 앱이 다시 열려요.' });
      return install();
    }
    const { response } = await dialog.showMessageBox(win, { type: 'info', title: 'U:NAVI 업데이트', buttons: ['지금 업데이트', '나중에'], defaultId: 0, cancelId: 1,
      message: `새 버전 ${version}이 준비됐어요.`,
      detail: `${left}일 안에 업데이트하지 않으면 그 뒤 앱을 켤 때 자동으로 업데이트돼요. 지금 업데이트하면 앱이 잠깐 닫혔다 다시 열려요.` });
    if (response === 0) install();
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

if (!app.requestSingleInstanceLock()) app.quit(); // 창 두 개가 같은 IndexedDB를 동시에 쓰지 않게
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('app', req => {
      const file = resolve(ROOT, new URL(req.url).pathname);
      return file ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
    });
    const win = createWindow();
    if (app.isPackaged) setupUpdates(win);
  });
  app.on('window-all-closed', () => app.quit());
}
