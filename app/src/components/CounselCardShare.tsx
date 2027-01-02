import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Board } from '../domain/board';
import { MAX_CARD_TASKS } from '../domain/classroom';
import { cardTaskInfo, previewCounselCard, type TaskScope } from '../domain/counselCard';
import type { ApplicationPlan, CounselTask } from '../domain/planner';
import { ButtonOutline } from './Buttons';
import { Modal } from './Modal';
import { SendToTeacher } from './SendToTeacher';
import '../styles/counsel-card-share.css';

interface Props {
  boards: readonly Board[];
  initialBoardId?: string;
  initialApplicationId?: string;
  applications: readonly ApplicationPlan[];
  tasks: readonly CounselTask[];
  onClose: () => void;
  onDone: (message: string) => void;
}

export function CounselCardShare({ boards, initialBoardId, initialApplicationId, applications, tasks, onClose, onDone }: Props) {
  const available = boards.filter(b => b.slots.length || b.exempt.length).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const [boardId, setBoardId] = useState(() => initialBoardId
    ?? available.find(b => [...b.slots, ...b.exempt].some(s => s.application_id === initialApplicationId))?.id
    ?? available[0]?.id);
  const [selection, setSelection] = useState<Set<string>>();
  const board = available.find(b => b.id === boardId);
  if (!board) return <Modal label="상담카드" onClose={onClose}>
    <h3 className="t-heading-3">상담카드 보내기</h3>
    <p>{available.length ? '보내려던 안이 변경됐어요. 창을 닫고 다시 선택해 주세요.' : '수시로에 카드를 1장 이상 담으면 질문·할 일을 함께 보낼 수 있어요.'}</p>
    <div className="toolbar sheet-actions"><ButtonOutline onClick={onClose}>닫기</ButtonOutline>
      <Link className="button-primary" to="/susiro" onClick={onClose}>수시로로 가기</Link></div>
  </Modal>;

  const { groups, card, error } = previewCounselCard(board, applications, tasks, selection);
  const toggle = (key: string, checked: boolean) => {
    const next = new Set(Object.values(groups).flat().filter(c => c.checked).map(c => c.key));
    if (checked) next.add(key); else next.delete(key);
    setSelection(next);
  };
  const group = (scope: TaskScope, title: string) => {
    const rows = groups[scope];
    return rows.length > 0 && <div role="group" aria-label={title}>
      <h4 className="t-caption">{title} · {rows.length}개</h4>
      {rows.map(({ key, task, checked }) => <label key={key} className="card-share__task">
        <input type="checkbox" checked={checked} onChange={e => toggle(key, e.target.checked)} />
        <span>{task.title}<small className="t-caption text-muted">{cardTaskInfo(task)}</small></span>
      </label>)}
    </div>;
  };
  const slots = [...card.slots, ...card.exempt];
  return <SendToTeacher title="상담카드" kind="counsel_card" payload={card} filename={`상담카드_${board.name}`}
    disabled={!!error} onClose={onClose} onDone={onDone}>
    <div className="card-share">
      {available.length > 1 && <label className="card-share__board">보낼 수시로 안
        <select value={boardId} onChange={e => { setBoardId(e.target.value); setSelection(undefined); }}>
          {available.map(b => <option key={b.id} value={b.id}>{b.name} · {b.slots.length + b.exempt.length}장</option>)}
        </select>
      </label>}
      <details>
        <summary className="t-body-sm">{board.name} 카드 {slots.length}장 · 순위와 카드 메모 포함</summary>
        {slots.map((s, i) => <p key={i} className="card-share__slot t-body-sm">
          {i < card.slots.length ? `${i + 1}순위` : '6회 제외'} · {s.university} {s.department} {s.program}
          {s.memo && <small className="t-caption text-muted">{s.memo}</small>}
        </p>)}
      </details>
      <p className="t-caption text-muted">성적과 질문·할 일에 적은 메모는 보내지 않아요.</p>
      {error && <p role="alert" className="error-note t-body-sm">{error}</p>}
      {Object.values(groups).some(g => g.length) ? <>
        <div className="card-share__count">
          <strong className="t-body-sm" aria-live="polite">질문·할 일 {card.tasks.length} / {MAX_CARD_TASKS}개 선택</strong>
          {card.tasks.length > 0 ? <button className="text-button t-caption" type="button" onClick={() => setSelection(new Set())}>모두 해제</button>
            : (groups.current.length > 0 || groups.common.length > 0) && <button className="text-button t-caption" type="button" onClick={() => setSelection(undefined)}>기본 선택</button>}
        </div>
        <div className="card-share__list">
          {group('current', `${board.name}에 담은 전형`)}
          {group('common', '공통 상담')}
          {group('other', '다른 전형 · 직접 선택')}
        </div>
      </> : <p className="t-body-sm">함께 보낼 미완료 질문·할 일이 없어요.</p>}
    </div>
  </SendToTeacher>;
}
