import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { askConfirm } from '../components/ConfirmDialog';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ButtonOutline, ButtonPrimary } from '../components/Buttons';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { ScreenActions } from '../components/ScreenActions';
import { SegmentedControl } from '../components/SegmentedControl';
import { UniversityLogo } from '../components/UniversityLogo';
import { useDesktop } from '../components/TeacherBoard';
import { adminDb } from '../store/adminDb';
import { setAdminName, useAdminName } from '../store/adminName';
import { downloadFile } from '../io/backup';
import { useReleasedRules } from '../data/releasedRules';
import { ruleProfiles } from '../domain/partialSubjects';
import { approvePartial, buildPartialFile, editPartial, mergePartialRecords, newPartialDraft, partialProblems, partialRecordFile, partialStatus, type PartialDecision, type PartialDraft } from '../domain/partialReview';
import type { FieldStatus } from '../domain/fieldReview';
import { StatusBadge } from './AdminReview';
import '../styles/admin.css';

const FILTERS: ('전체' | FieldStatus)[] = ['전체', '검수 대기', '1인 승인', '검수 완료'];
const FileButton = ({ accept, label, children, onFile }: { accept: string; label: string; children: ReactNode; onFile: (f: File) => void }) =>
  <label className="button-outline file-button"><Icon name="upload" size={20} />{children}
    <input type="file" accept={accept} className="sr-only" aria-label={label} onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} /></label>;
type Item = { university: string; guess: string; draft?: PartialDraft };

/**
 * 반영 범위 검수(2026-11-30 사용자 요청: 관리자 규칙 편집기 탭). 입결에 '상위 N과목 추정' 꼬리표가 붙는 대학을
 * 관리자 2명이 입학처 입결 공지로 확인해요. 확인한 대학만 partial-subjects.json으로 내보내고, 앱은 추정을 확정하거나 지워요.
 */
export function AdminPartial() {
  const rules = useReleasedRules(), desktop = useDesktop();
  const list = useLiveQuery(() => adminDb.partial.toArray(), []);
  const reviewer = useAdminName(), [filter, setFilter] = useState<(typeof FILTERS)[number]>('전체'), [query, setQuery] = useState('');
  const [university, setUniversity] = useState(''), [open, setOpen] = useState<PartialDraft | null>(null);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [head, setHead] = useState<Element | null>(null);
  useEffect(() => { setHead(desktop ? document.querySelector('.topbar__heading') : null); }, [desktop]);
  const run = async (action: () => Promise<string | void>) => {
    setError(''); setMessage('');
    try { setMessage((await action()) || ''); } catch (e) { setError(e instanceof Error ? e.message : '처리하지 못했어요.'); }
  };
  const guesses = useMemo(() => ruleProfiles(rules), [rules]);
  // 규칙 추정 대학 + 이 기기에서 검수를 시작한 대학(울산대·동국대처럼 원문에서 물려받은 곳은 이름으로 더해요)
  const items: Item[] = useMemo(() => {
    const drafts = new Map((list ?? []).map(d => [d.key, d]));
    const names = new Set([...guesses.keys(), ...drafts.keys()]);
    return [...names].sort((a, b) => a.localeCompare(b, 'ko')).map(u => ({ university: u, guess: guesses.get(u) ?? '', draft: drafts.get(u) }));
  }, [guesses, list]);
  const statusOf = (i: Item): FieldStatus => i.draft ? partialStatus(i.draft) : '검수 대기';
  const shown = items.filter(i => (filter === '전체' || statusOf(i) === filter) && (!query.trim() || i.university.includes(query.trim())));
  const done = items.filter(i => statusOf(i) === '검수 완료').length;
  const count = (f: (typeof FILTERS)[number]) => f === '전체' ? items.length : items.filter(i => statusOf(i) === f).length;
  const openItem = (i: Item) => setOpen(i.draft ?? newPartialDraft(i.university, i.guess));

  const importRecord = (file: File) => run(async () => {
    const local = new Map((list ?? []).map(d => [d.key, d]));
    const { merged, conflicts } = mergePartialRecords(local, JSON.parse(await file.text()));
    const replace = conflicts.length > 0 && await askConfirm(`판단이 이 기기와 다른 대학이 ${conflicts.length}곳 있어요(${conflicts.slice(0, 3).map(d => d.university).join(', ')}…). 가져온 파일로 바꿀까요? 이 기기에서 고친 내용은 사라져요.`);
    await adminDb.partial.bulkPut([...merged, ...(replace ? conflicts : [])]);
    return `검수 기록 ${merged.length + (replace ? conflicts.length : 0)}개를 합쳤어요${conflicts.length && !replace ? ` · 판단이 다른 ${conflicts.length}개는 그대로 뒀어요` : ''}.`;
  });
  const exportFile = () => run(async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}data/partial-subjects.json`).catch(() => null);
    const { file, count } = buildPartialFile(res?.ok ? await res.json().catch(() => null) : null, list ?? []);
    downloadFile(JSON.stringify(file, null, 1), 'partial-subjects.json', 'application/json');
    return `검수 완료 ${count}곳을 넣어 내보냈어요. app/public/data/partial-subjects.json에 넣고 배포해요.`;
  });

  const exportButton = <ButtonPrimary disabled={!done} onClick={exportFile}><Icon name="download" size={20} />공개 파일 내보내기</ButtonPrimary>;
  const band = <p className="af-band"><Icon name="info" size={24} /><span>{desktop ? '대학마다 검수자 2명이 승인해야 공개돼요 · 입학처 입결 공지에서 성적 산출 범위를 확인해요 · 판단을 고치면 승인이 지워지고 다시 검수해요'
    : <>대학마다 검수자 2명이 승인해야 공개돼요<br />입학처 입결 공지에서 성적 산출 범위를<br />확인해요 · 고치면 승인이 지워져요</>}</span></p>;
  const form = <div className="aw-form">
    <div className="af-field aw-f-name"><label htmlFor="ap-name">검수자 이름</label><input id="ap-name" value={reviewer} onChange={e => setAdminName(e.target.value)} placeholder="예: 관리자 A" /><p className="af-cap">로그인한 계정 이름이에요</p></div>
    <div className="af-field aw-f-univ"><label htmlFor="ap-univ">대학</label><input id="ap-univ" list="partial-universities" value={university} onChange={e => setUniversity(e.target.value)} placeholder="예: 울산대학교" />
      <datalist id="partial-universities">{items.map(i => <option key={i.university} value={i.university} />)}</datalist></div>
    <ButtonOutline className="aw-write" disabled={!university.trim()} onClick={() => openItem(items.find(i => i.university === university.trim()) ?? { university: university.trim(), guess: '' })}>확인하기</ButtonOutline>
  </div>;
  const files = <><FileButton accept=".json,application/json" label="검수 기록 파일 고르기" onFile={importRecord}>{desktop ? '검수 기록 가져오기' : '기록 가져오기'}</FileButton>
    <ButtonOutline disabled={!list?.length} onClick={() => downloadFile(JSON.stringify(partialRecordFile(list ?? []), null, 1), 'partial-review.json', 'application/json')}><Icon name="download" size={20} />{desktop ? '검수 기록 내보내기' : '기록 내보내기'}</ButtonOutline></>;
  const search = <label className="af-search"><Icon name="search" size={20} /><input aria-label="대학 이름으로 찾기" placeholder="대학 이름으로 찾기" value={query} onChange={e => setQuery(e.target.value)} /></label>;
  const notes = <>{error && <p role="alert" className="error-note">{error}</p>}{message && <p role="status" className="toast">{message}</p>}</>;
  const empty = <div className="empty-state"><h3 className="t-heading-3">확인할 대학이 아직 없어요</h3><p>환산 규칙을 불러오는 중이거나 '상위 N과목' 규칙이 없어요. 대학 이름을 적고 ‘확인하기’를 눌러도 돼요.</p></div>;
  const none = <p className="af-cap">조건에 맞는 대학이 없어요.</p>;
  const judged = (i: Item) => i.draft?.updated_at ? (i.draft.decision === '전 과목' ? '전 과목' : i.draft.label) : '—';
  const disclaimer = <p className="disclaimer-note"><Icon name="info" size={16} /><span>추정 범위는 2028 환산 규칙에서 가져왔어요 · 지난 입결도 같은 방식인지 대학 공식 입결 공지로만 확인해요</span></p>;
  const editor = open && <PartialEditor key={open.key} draft={(list ?? []).find(d => d.key === open.key) ?? open} guess={guesses.get(open.university) ?? ''} reviewer={reviewer} onClose={() => setOpen(null)} />;

  if (!desktop) return <section className="af aw af--mobile" data-slug="admin-rules" aria-label="반영 범위 검수">
    <div className="screen-heading"><h2>반영 범위 검수</h2><p className="af-lead">입결 등급이 일부 과목만 반영한 것인지<br />확인해요. 수시 입결·전국 배치표의<br />꼬리표에 보여요.</p></div>
    {exportButton}
    <div className="af-card aw-card">{band}{form}{notes}</div>
    <div className="af-card"><h3 className="aw-title">검수 목록</h3><div className="af-files">{files}</div>{search}
      {!items.length ? empty : <>
        <div className="aw-chips">{FILTERS.map(f => <button key={f} type="button" className="filter-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{`${f} ${count(f)}`}</button>)}</div>
        {!shown.length ? none : <div className="aw-cards">{shown.map(i => <button key={i.university} type="button" className="univ-card" onClick={() => openItem(i)}>
          <span className="aw-card__head"><UniversityLogo university={i.university} /><strong>{i.university}</strong><Icon name="chevron-right" size={24} /></span>
          <span className="aw-card__meta">추정 {i.guess || '—'} · 판단 {judged(i)}</span>
          <span className="aw-card__cut">{statusOf(i)} · 승인 {i.draft?.approvals.map(a => a.reviewer).join(' · ') || '—'}</span></button>)}</div>}</>}
    </div>
    {disclaimer}{editor}
  </section>;

  return <section className="af aw" data-slug="admin-rules" aria-label="반영 범위 검수">
    {head && createPortal(<><h1 className="af-title">반영 범위 검수</h1><p className="af-toplead">입결 등급이 일부 과목만 반영한 것인지 확인해요. 수시 입결·전국 배치표의 꼬리표에 보여요.</p></>, head)}
    <ScreenActions>{exportButton}</ScreenActions>
    <div className="af-card">{band}{form}{notes}</div>
    <div className="af-card"><h3 className="aw-title">검수 목록</h3>
      <div className="aw-tools">{search}<SegmentedControl label="검수 상태" value={filter} onChange={setFilter} options={FILTERS.map(f => ({ value: f, label: `${f} ${count(f)}` }))} /><span className="aw-spacer" />{files}</div>
      {!items.length ? empty : !shown.length ? none : <div className="table-scroll af-table aw-table"><table className="data-table">
        <thead><tr><th>대학</th><th>추정(2028 규칙)</th><th>판단</th><th>승인</th><th>상태</th></tr></thead>
        <tbody>{shown.map(i => <tr key={i.university}>
          <td><button className="text-button" onClick={() => openItem(i)}>{i.university}</button></td><td>{i.guess || '—'}</td><td>{judged(i)}</td>
          <td>{i.draft?.approvals.map(a => a.reviewer).join(' · ') || '—'}</td><td><StatusBadge status={statusOf(i)} /></td></tr>)}</tbody>
      </table></div>}
    </div>
    {disclaimer}{editor}
  </section>;
}

function PartialEditor({ draft, guess, reviewer, onClose }: { draft: PartialDraft; guess: string; reviewer: string; onClose: () => void }) {
  const [decision, setDecision] = useState<PartialDecision>(draft.decision), [label, setLabel] = useState(draft.label || guess);
  const [sourceLabel, setSourceLabel] = useState(draft.source_label), [sourceUrl, setSourceUrl] = useState(draft.source_url);
  const [error, setError] = useState('');
  const fields = { decision, label, source_label: sourceLabel, source_url: sourceUrl };
  const next = editPartial(draft, fields);
  const saved = draft.updated_at !== '' && next.decision === draft.decision && next.label === draft.label && next.source_label === draft.source_label && next.source_url === draft.source_url;
  const problems = partialProblems(fields), status = partialStatus(draft), mine = draft.approvals.some(a => a.reviewer === reviewer.trim());
  const put = async (make: () => PartialDraft) => { setError(''); try { await adminDb.partial.put(make()); } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요.'); } };
  return <Modal label={`${draft.university} 반영 범위`} onClose={onClose}>
    <div className="section-row"><div><h3 className="t-heading-3">{draft.university}</h3>
      <p className="t-caption text-muted">추정 {guess || '없음'} · {draft.approvals.map(a => `승인 ${a.reviewer}`).join(' · ') || '아직 승인 없음'}</p></div><StatusBadge status={status} /></div>
    <div className="form-grid">
      <SegmentedControl label="지난 입결 등급 산출 범위" value={decision} onChange={setDecision} options={[{ value: '일부 과목', label: '일부 과목' }, { value: '전 과목', label: '전 과목' }]} />
      {decision === '일부 과목' && <label>반영 범위<input value={label} onChange={e => setLabel(e.target.value)} placeholder="예: 상위 15과목" /></label>}
      <label>출처 이름<input value={sourceLabel} onChange={e => setSourceLabel(e.target.value)} placeholder="예: 2026학년도 수시 입시결과 공지" /></label>
      <label>출처 주소<input type="url" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://" /></label>
    </div>
    {!!problems.length && <div className="error-note"><strong>승인 전에 고칠 곳 {problems.length}개</strong><ul>{problems.map(p => <li key={p}>{p}</li>)}</ul></div>}
    {error && <p role="alert" className="error-note">{error}</p>}
    {!saved && <p className="t-caption text-muted">저장하지 않은 내용이 있어요 · 저장하면 지금까지의 승인이 지워져요</p>}
    {mine && saved && <p className="notice">ⓘ 내가 승인한 판단이에요. 다른 검수자가 확인해요(검수자 2명이 서로 달라야 해요).</p>}
    <div className="toolbar sheet-actions"><ButtonOutline onClick={onClose}>닫기</ButtonOutline>
      <ButtonOutline disabled={saved} onClick={() => put(() => next)}>저장</ButtonOutline>
      {!mine && <ButtonPrimary disabled={!saved || !!problems.length || status === '검수 완료'} onClick={() => put(() => approvePartial(draft, reviewer))}>승인</ButtonPrimary>}</div>
  </Modal>;
}
