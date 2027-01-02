import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/base.css';
import './components/components.css';
import { App } from './App';
import { initSample } from './data/sample';
import { studentDb } from './store/studentDb';

// 사용자가 하트를 해제하기 전에 이전 버전의 지원 기록을 한 번만 옮긴다.
void initSample().then(() => studentDb.syncApplicationInterests()).catch(() => { /* 저장소 오류에도 앱은 열어요. */ }).finally(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
));

// PWA: 배포본에서만 서비스 워커를 켜요(개발 서버에서는 캐시 때문에 고친 내용이 안 보일 수 있어서 끔).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* 설치 실패해도 앱은 그대로 써요 */ }); });
}
