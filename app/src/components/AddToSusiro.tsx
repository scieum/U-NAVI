import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from './Modal';
import { ButtonOutline } from './Buttons';
import { Icon } from './Icon';
import { addInterestToBoard } from '../data/doelgakLink';
import { isExempt, LIMIT, newBoard, SCENARIO_NAMES, type Board } from '../domain/board';
import type { Interest } from '../domain/interests';
import '../styles/susiro.css';

/** 2026-11-30 사용자 요청: 될각 카드에서 관심 전형을 수시로 안(A·B·C…)에 바로 담아요. 지원 준비에 없으면 함께 등록해요. */
export function AddToSusiro({ interest, boards }: { interest: Interest; boards: readonly Board[] }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  useEffect(() => { if (!message) return; const t = window.setTimeout(() => setMessage(''), 3000); return () => window.clearTimeout(t); }, [message]);
  const saved = [...boards].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  // 수시로 화면처럼 아직 없는 A·B·C안도 고를 수 있어요(고르면 그 이름으로 만들어져요)
  const drafts = SCENARIO_NAMES.filter(n => !saved.some(b => b.name === n)).slice(0, Math.max(0, 3 - saved.length));
  const choices = [...saved.map(b => ({ id: b.id, name: b.name, count: b.slots.length, has: [...b.slots, ...b.exempt].length > 0, create: false as const })),
    ...drafts.map(name => ({ id: newBoard(name).id, name, count: 0, has: false, create: name }))].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const add = async (c: typeof choices[number]) => {
    if (busy) return;
    setBusy(true); setError('');
    try { const next = await addInterestToBoard(interest, c.id, c.create); setOpen(false); setMessage(`${next.name}에 담았어요.`); }
    catch (e) { setError(e instanceof Error ? e.message : '담지 못했어요. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  };
  const label = [interest.university, interest.program, interest.department].filter(Boolean).join(' · ');
  return <>
    <ButtonOutline className="dg-add-susiro" aria-label={`${label} 수시로에 담기`} onClick={() => { setError(''); setOpen(true); }}><Icon name="plus" size={20} />수시로에 담기</ButtonOutline>
    {open && <Modal label="수시로에 담기" onClose={() => { if (!busy) setOpen(false); }}>
      <div className="susi-sheet__head"><div><h3 className="t-heading-4">수시로 어느 안에 담을까요?</h3><p className="t-caption text-muted">{label}</p></div>
        <button type="button" className="susi-sheet__close" aria-label="수시로에 담기 닫기" onClick={() => { if (!busy) setOpen(false); }}><Icon name="x" /></button></div>
      {error && <p role="alert" className="error-note">{error}</p>}
      <ul className="susi-actions">{choices.map(c => <li key={c.name}><button type="button" disabled={busy || (c.count >= LIMIT && !isExempt(interest.university))} onClick={() => void add(c)}>{c.name} · {c.count}/{LIMIT}장{c.create ? ' (새로 만들어요)' : ''}</button></li>)}</ul>
      <p className="t-caption text-muted">지원 준비(원서·서류 체크리스트)에 없으면 함께 등록돼요.</p>
      <div className="susi-confirm-actions susi-confirm-actions--row sheet-actions"><Link className="button-outline" to="/susiro">수시로 보기</Link><ButtonOutline disabled={busy} onClick={() => setOpen(false)}>닫기</ButtonOutline></div>
    </Modal>}
    {message && <p role="status" className="toast">{message} <Link className="t-link" to="/susiro">수시로 보기 ›</Link></p>}
  </>;
}
