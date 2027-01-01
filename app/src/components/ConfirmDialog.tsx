import { createRoot } from 'react-dom/client';
import { ButtonOutline, ButtonPrimary } from './Buttons';
import { Modal } from './Modal';

/** window.confirm 대신 쓰는 앱 안 확인 창. 고르면 true, 취소·Esc는 false. */
export function askConfirm(message: string, title = '가져온 파일로 바꿀까요?', ok = '바꾸기'): Promise<boolean> {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  return new Promise(resolve => {
    const done = (value: boolean) => { root.unmount(); host.remove(); resolve(value); };
    root.render(<Modal label={title} onClose={() => done(false)}>
      <h3 className="t-heading-4">{title}</h3>
      <p>{message}</p>
      <div className="sample-confirm__actions sheet-actions"><ButtonOutline onClick={() => done(false)}>취소</ButtonOutline><ButtonPrimary onClick={() => done(true)}>{ok}</ButtonPrimary></div>
    </Modal>);
  });
}
