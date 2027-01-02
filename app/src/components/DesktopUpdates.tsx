import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './Modal';
import '../styles/desktop-updates.css';

export type UpdateState = {
  stage: 'idle' | 'checking' | 'latest' | 'check-error' | 'available' | 'downloading' | 'ready' | 'installing' | 'download-error' | 'install-error';
  current: string; updated: boolean; version: string; left: number | null;
  notes: string[]; percent: number; revision: number;
};
type UpdateBridge = {
  subscribe: (listener: (state: UpdateState) => void) => () => void;
  check: () => Promise<void>;
  download: (version: string) => Promise<void>;
  install: (version: string) => Promise<void>;
};
declare global { interface Window { unaviUpdates?: UpdateBridge } }

const changes: Record<string, string[]> = { '1.0.1': [
  'PC 화면 제목 왼쪽에 뒤로 버튼이 생겼어요. 마우스 뒤로 버튼과 Alt+←로도 이전 화면에 가요.',
], '1.0.0': [
  '가입·로그인 없이 이 PC에만 저장해요. 다른 PC로 옮길 때는 백업 파일을 써요.',
  '학생 상담에서 쓰던 메모가 처방전·학생 기록에 다녀와도 남고, 수능 최저 판정의 상담 명단으로 바로 상담을 시작해요.',
  '상담 처방전은 ‘인쇄·PDF 저장’ 버튼 하나로 출력하고, 학생이 고른 질문·할 일을 모두 펼쳐 봐요.',
  '메뉴 이름을 정리했어요: 성적표 불러오기 · 학생 가채점 수합 · 수시 결과 집계, 학생 쪽은 지원 준비(자격 · 원서·서류).',
], '0.0.15': ["대학 찾기에서 학과별 수시 입결과 전형계획을 검색해요.","학생 홈에서 길콩과 함께 관심 학과를 바로 찾아보세요.","교사용 앱에서 업데이트 진행률과 변경 내역을 확인해요."] };
const downloadUrl = 'https://github.com/scieum/U-NAVI/releases/latest/download/unavi-teacher-setup.exe';
const seenKey = 'unavi-last-desktop-version';

export function DesktopUpdates() {
  const bridge = window.unaviUpdates;
  const [state, setState] = useState<UpdateState>();
  const [open, setOpen] = useState(false);
  useEffect(() => bridge?.subscribe(next => {
    setState(prev => prev && prev.revision >= next.revision ? prev : next);
  }), [bridge]);
  const stage = state?.stage;
  useEffect(() => {
    if (!stage) return;
    if (stage === 'idle' && state) {
      try {
        const last = localStorage.getItem(seenKey);
        if (last !== state.current && (state.updated || last)) setOpen(true);
        localStorage.setItem(seenKey, state.current);
      } catch { if (state.updated) setOpen(true); }
    } else if (stage !== 'downloading' && stage !== 'installing') setOpen(true);
  }, [stage, state?.current, state?.updated]);

  if (!bridge || !state || !stage) return null;
  const { current, version, percent, left } = state;
  const required = stage === 'ready' && left === 0;
  const close = () => { if (!required && stage !== 'installing') setOpen(false); };
  const checkFail = stage === 'check-error';
  const fail = checkFail || stage === 'download-error' || stage === 'install-error';
  const receiving = stage === 'downloading';
  const checking = stage === 'checking';
  const history = stage === 'idle' || checking; // 확인 중에는 변경 내역 창의 [업데이트 확인]만 '확인 중'으로 바뀌어요
  const latest = stage === 'latest';
  const applying = stage === 'installing';
  const action = stage === 'available' ? '지금 받기' : receiving ? '계속 작업하기'
    : stage === 'ready' ? '다시 열어 설치' : stage === 'download-error' ? '다시 시도' : checkFail ? '다시 확인'
    : stage === 'install-error' ? '설치 파일 받기' : applying ? '설치 중' : '확인';
  const label = history || latest || checkFail ? '버전 ' + current + ' · 변경 내역' : stage === 'available' ? '새 버전 ' + version
    : receiving ? '받는 중 ' + percent + '%' : action;
  const badge = history ? (state.updated ? '업데이트 완료' : '변경 내역') : latest ? '최신 버전' : checkFail ? '확인 실패'
    : fail ? '업데이트 중단' : stage === 'available' ? '새 버전이 나왔어요' : required ? '업데이트 필요'
    : stage === 'ready' ? '설치 준비 완료' : '업데이트 중';
  const title = history || stage === 'available' ? 'U:NAVI ' + (history ? current : version) : latest ? '최신 버전이에요'
    : receiving ? '새 버전을 받고 있어요' : required ? '새 버전을 적용해 주세요' : stage === 'ready' ? '새 버전을 적용할까요?'
    : applying ? '앱을 다시 열고 있어요' : checkFail ? '새 버전을 확인하지 못했어요'
    : stage === 'download-error' ? '다운로드를 마치지 못했어요' : '설치를 시작하지 못했어요';
  const sub = history ? 'Windows 교사용' : latest ? 'U:NAVI ' + current + ' · Windows 교사용'
    : receiving || applying || stage === 'ready' ? '버전 ' + version : '현재 버전 ' + current;
  const heading = receiving ? '다운로드 ' + percent + '%' : latest ? '자동 업데이트' : checkFail ? '다시 확인하기 전에'
    : stage === 'download-error' ? '다시 받기 전에'
    : stage === 'install-error' ? '다시 설치하기 전에' : applying ? '설치를 시작했어요' : '새로운 기능';
  const items = history ? changes[current] ?? ['최신 버전으로 업데이트했어요.'] : receiving || applying ? []
    : latest ? ['앱을 켤 때와 켜 둔 동안 6시간마다 새 버전을 확인해요.', '새 버전을 처음 알린 뒤 7일이 지나면 자동으로 받아 설치해요.']
    : checkFail ? ['인터넷 연결을 확인해 주세요.']
    : stage === 'download-error' ? ['인터넷 연결과 PC의 남은 저장 공간을 확인해 주세요.']
    : stage === 'install-error' ? ['앱을 종료한 뒤 다시 열거나 최신 설치 파일을 받아 주세요.']
    : state.notes.length ? state.notes : ['최신 버전의 기능과 개선 사항이 적용돼요.'];
  const note = history ? '대학 찾기 메뉴에서 학과 검색을 열어 보세요.' : latest ? '지금 쓰는 U:NAVI ' + current + '가 가장 새 버전이에요.'
    : checkFail ? '지금 쓰는 버전을 그대로 쓸 수 있어요.' : fail || applying ? '학급 기록은 이 PC에 그대로 있어요.'
    : receiving ? '이 창을 닫아도 다운로드는 계속돼요.' : required ? '업데이트 기한이 지났어요. 작업을 저장한 뒤 다시 열어 설치해 주세요.'
    : stage === 'ready' ? left + '일 뒤부터 앱을 켤 때 자동으로 업데이트돼요.'
    : '다운로드가 끝나면 다시 열어 설치할 수 있어요.';

  function act() {
    if (!bridge || !state) return;
    if (checkFail) void bridge.check();
    else if (stage === 'available' || stage === 'download-error') void bridge.download(state.version);
    else if (stage === 'ready') void bridge.install(state.version);
    else close();
  }
  const top = document.getElementById('desktop-update-compact');
  const button = <button type="button" className="button-outline desktop-update-button" onClick={() => setOpen(true)}>{label}</button>;
  return <>
    <div className="desktop-update-slot">{button}</div>
    {top && createPortal(button, top)}
    {open && createPortal(<Modal label={title} onClose={close}>
      <div className="desktop-update">
        <div className="desktop-update__hero">
          <img src={'/assets/loading/' + (fail ? 'insufficient' : receiving ? 'practice' : 'hello') + '.png'} width="104" height="104" alt="" />
          <div><strong className={fail ? 'is-error' : ''}>{badge}</strong><h2>{title}</h2><p>{sub}</p></div>
        </div>
        <div className="desktop-update__body">
          <h3 role={fail ? 'alert' : 'status'}>{heading}</h3>
          {receiving && <progress value={percent} max={100} aria-label="업데이트 다운로드" />}
          {!!items.length && <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>}
          <p>{note}</p>
          <div className="desktop-update__actions">
            {history && <button type="button" className="button-outline" onClick={() => void bridge.check()} disabled={checking}>{checking ? '확인 중' : '업데이트 확인'}</button>}
            {!required && !receiving && !history && !latest && !applying && <button type="button" className="button-outline" onClick={close}>{fail ? '닫기' : '나중에'}</button>}
            {stage === 'install-error'
              ? <a className="button-primary" href={downloadUrl} target="_blank" rel="noreferrer">{action}</a>
              : <button type="button" className="button-primary" onClick={act} disabled={applying}>{action}</button>}
          </div>
        </div>
      </div>
    </Modal>, document.body)}
  </>;
}
