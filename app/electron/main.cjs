// 교사용 데스크톱 앱(Electron). 웹 빌드(dist)를 app:// 주소로 띄워요.
// 학급 데이터는 이 PC의 앱 데이터 폴더(IndexedDB)에만 있고, 서버는 '서버에 저장'을 누를 때만 백업으로 써요.
const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { resolve } = require('./resolve.cjs');

const ROOT = path.join(__dirname, '..', 'dist');
const ORIGIN = 'app://unavi';

// standard+secure라야 localStorage·IndexedDB·fetch가 https 사이트처럼 동작해요. 서비스 워커는 막아 두고(등록 실패는 앱이 무시해요).
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, minWidth: 1024, minHeight: 700, autoHideMenuBar: true, title: 'U:NAVI 교사용',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  // 바깥 링크(대학 누리집 등)는 기본 브라우저로 열어요.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/.test(url)) void shell.openExternal(url); } });
  void win.loadURL(`${ORIGIN}/`);
  return win;
}

if (!app.requestSingleInstanceLock()) app.quit(); // 창 두 개가 같은 IndexedDB를 동시에 쓰지 않게
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('app', req => {
      const file = resolve(ROOT, new URL(req.url).pathname);
      return file ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
    });
    createWindow();
    // 새 버전(GitHub Releases)을 받아 두고, 앱을 닫으면 설치돼요. 오프라인이면 조용히 넘어가요.
    if (app.isPackaged) require('electron-updater').autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  });
  app.on('window-all-closed', () => app.quit());
}
