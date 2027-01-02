// 교사용 데스크톱 앱(Electron). 웹 빌드(dist)를 app:// 주소로 띄워요.
// 학급 데이터는 이 PC의 앱 데이터 폴더(IndexedDB)에만 있어요. 가입·서버 저장은 없어요(2027-01-02).
const { app, BrowserWindow, protocol, net, shell, ipcMain } = require('electron');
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
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  // 바깥 링크(대학 누리집 등)는 기본 브라우저로 열어요.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) { e.preventDefault(); if (/^https?:/.test(url)) void shell.openExternal(url); } });
  // 2027-01-03 사용자 요청: 창에 브라우저 뒤로 버튼이 없어서 마우스 뒤로 버튼(Windows app-command)과 Alt+←로 앱 안 이전 화면에 가요.
  const goBack = () => { const h = win.webContents.navigationHistory; if (h.canGoBack()) h.goBack(); };
  win.on('app-command', (_e, cmd) => { if (cmd === 'browser-backward') goBack(); });
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.alt && input.key === 'ArrowLeft') { e.preventDefault(); goBack(); } });
  void win.loadURL(`${ORIGIN}/`);
  return win;
}

// 상태·명령만 앱에 전달해요. 파일 경로나 다운로드 주소는 렌더러가 지정할 수 없어요.
function setupUpdates(win) {
  const { autoUpdater } = require('electron-updater');
  const { createUpdates } = require('./updates.cjs');
  const file = path.join(app.getPath('userData'), 'update-pending.json');
  const updates = createUpdates(autoUpdater, app.getVersion(), {
    read() { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } },
    write(value) {
      if (value) fs.writeFileSync(file, JSON.stringify(value));
      else fs.rmSync(file, { force: true });
    },
    notify(state) {
      if (!win.isDestroyed()) win.webContents.send('updates:state', state);
    },
  });
  ipcMain.handle('updates:action', (event, action, version) => {
    if (win.isDestroyed() || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame
      || !event.senderFrame.url.startsWith(ORIGIN + '/')) return null;
    return updates.action(action, version);
  });
  updates.check();
  // 켜 둔 채 지내는 교사도 새 버전을 받게 6시간마다 다시 확인해요.
  const timer = setInterval(() => void updates.check(), 6 * 60 * 60 * 1000);
  win.once('closed', () => clearInterval(timer));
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
