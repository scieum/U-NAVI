import { createPortal } from 'react-dom';
import { BrandLogo } from './BrandLogo';
import { Icon } from './Icon';
import { Modal } from './Modal';
import '../styles/setup.css';

type Panel = { close: () => void } & (
  | { mode: 'download'; url: string }
  | { mode: 'reading' }
  | { mode: 'error'; retry: () => void; error: string }
);

const scenes = {
  download: ['practice', '교사용 프로그램 내려받기', '설치 파일을 내려받은 뒤 브라우저의\n다운로드 목록에서 열어 주세요.'],
  reading: ['record', '학급 데이터를 읽고 있어요', '저장된 학생 명단과 상담 기록을 불러와요.'],
  error: ['insufficient', '학급 자료를 불러오지 못했어요', ''],
};

export function SetupPanel(props: Panel) {
  const { mode, close } = props;
  const [picture, title, copy] = scenes[mode];
  return createPortal(<Modal label={title} onClose={close}>
    <div className="setup-panel">
      <div className="setup-side" aria-hidden="true">
        <BrandLogo />
        <div className="setup-orbit" />
        <img className="setup-gilkong" src={`/assets/loading/${picture}.png`} width="192" height="192" alt="" />
        <span>Windows　·　64비트</span>
      </div>
      <div className="setup-content">
        <button className="setup-close" aria-label="창 닫기" onClick={close}><Icon name="x" size={18} /></button>
        <h2>{title}</h2>
        <p>{props.mode === 'error' ? props.error : copy}</p>
        {mode === 'reading' ? <div className="setup-dots" role="status" aria-label={title}><i /><i /><i /></div>
        : <div className="setup-hint" role={mode === 'error' ? 'alert' : 'status'}>
          <Icon name={mode === 'download' ? 'download' : 'file-text'} size={18} />
          {mode === 'download' ? 'unavi-teacher-setup.exe' : '학급 데이터 읽기 오류'}
        </div>}
        {mode !== 'reading' && <div className="setup-actions">
          <button onClick={close}>닫기</button>
          {props.mode === 'download' && <a href={props.url} data-autofocus onClick={close}><Icon name="download" size={17} />내려받기</a>}
          {props.mode === 'error' && <button data-autofocus onClick={props.retry}>다시 시도</button>}
        </div>}
      </div>
    </div>
  </Modal>, document.body);
}
