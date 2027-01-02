import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Interest } from '../domain/interests';
import { ButtonOutline, ButtonPrimary } from './Buttons';
import { Modal } from './Modal';
import '../styles/interests.css';

export type InterestChoice = Pick<Interest, 'id' | 'university' | 'program' | 'department'>;

/** 하트를 누른 시점의 후보 중 한 건만 넘긴다. 다른 창에서 목록이 바뀌어도 대상을 다시 추측하지 않는다. */
export function RemoveInterestDialog({ items, onClose, onRemove }: {
  items: readonly InterestChoice[]; onClose: () => void; onRemove: (item: InterestChoice) => void;
}) {
  const name = useId();
  const [id, setId] = useState('');
  const many = items.length > 1;
  const selected = many ? items.find(i => i.id === id) : items[0];
  const title = many ? '관심에서 뺄 항목을 골라 주세요' : '관심에서 뺄까요?';
  const label = (i: InterestChoice) => [i.program, i.department || '학과 미지정'].join(' · ');
  // 학과 추가 창이나 표 안에서도 선택창을 맨 위에 띄운다.
  return createPortal(<Modal label={title} onClose={onClose}>
    <h3 className="t-heading-4">{title}</h3>
    <p>{items[0].university} · {many ? `관심 ${items.length}건 중 선택한 한 건만 빠져요.` : label(items[0])}</p>
    {many && <div className="interest-removal" role="radiogroup" aria-label="관심에서 뺄 항목">
      {items.map(item => <label key={item.id}>
        <input type="radio" name={name} checked={id === item.id} onChange={() => setId(item.id)} />
        <span>{label(item)}</span>
      </label>)}
    </div>}
    <div className="toolbar sheet-actions interest-removal-actions">
      <ButtonOutline onClick={onClose}>취소</ButtonOutline>
      <ButtonPrimary disabled={!selected} onClick={() => { if (selected) { onClose(); onRemove(selected); } }}>빼기</ButtonPrimary>
    </div>
  </Modal>, document.body);
}
