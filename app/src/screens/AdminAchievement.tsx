import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ButtonOutline, ButtonPrimary } from '../components/Buttons';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { ScreenActions } from '../components/ScreenActions';
import { SegmentedControl } from '../components/SegmentedControl';
import { useDesktop } from '../components/TeacherBoard';
import { MatrixTable, PointsTable } from '../components/AchievementRule';
import { adminDb } from '../store/adminDb';
import { setAdminName, useAdminName } from '../store/adminName';
import { downloadFile } from '../io/backup';
import {
  ACHIEVEMENT_STATUSES, ACHIEVEMENT_TYPE_NAMES, achievementStatus, approveAchievement, buildAchievementFile, expandSurvey, rejectAchievement,
  type AchievementDraft, type AchievementStatus, type AchievementType, type Points,
} from '../domain/achievementReview';
import '../styles/admin.css';
import '../styles/achievement.css';

const FILTERS: ('전체' | AchievementStatus)[] = ['전체', ...ACHIEVEMENT_STATUSES];
/** 목록 '방식' 칸의 짧은 이름(시안 1357:33408) */
const SHORT: Record<AchievementType, string> = {
  matrix: '조합표', blend: '섞어 반영', rank_only: '석차등급만', achievement_separate: '성취도 따로',
  achievement_bonus: '성취도 가산점', qualitative: '정성 평가', not_published: '점수표 미공개',
};
const pointsLine = (p: Points | null, unit: string, matrix: boolean) =>
  p ? Object.entries(p).map(([k, v]) => `${k}${unit} ${v ?? '—'}`).join(' · ') : matrix ? '원문에 따로 없어요 · 조합표로 반영해요' : '원문에 따로 없어요';

/**
 * 성취도 반영점 검수(2026-12-02 사용자 요청 · work/_pending/achievement/brief.md · 시안 1357:33408 · 1357:34636).
 * AI 조사 결과(survey.json)는 이 화면에서만 불러와요. 검수자 2명이 원문과 대조해 승인한 항목만 achievement-rules.json으로 내보내요(NEVER-1).
 */
export function AdminAchievement() {
  const desktop = useDesktop();
  const list = useLiveQuery(() => adminDb.achievement.toArray(), []);
  const reviewer = useAdminName(), [filter, setFilter] = useState<(typeof FILTERS)[number]>('전체'), [query, setQuery] = useState('');
  const [open, setOpen] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [head, setHead] = useState<Element | null>(null);
  useEffect(() => { setHead(desktop ? document.querySelector('.topbar__heading') : null); }, [desktop]);
  const run = async (action: () => Promise<string | void>) => {
    setError(''); setMessage('');
    try { setMessage((await action()) || ''); } catch (e) { setError(e instanceof Error ? e.message : '처리하지 못했어요.'); }
  };
  // 할 일 순서: 검수 대기 → 1인 승인 → 검수 완료 → 반려, 같은 상태는 대학 이름순
  const rank = (d: AchievementDraft) => ACHIEVEMENT_STATUSES.indexOf(achievementStatus(d));
  const items = [...(list ?? [])].sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key, 'ko'));
  const count = (f: (typeof FILTERS)[number]) => f === '전체' ? items.length : items.filter(d => achievementStatus(d) === f).length;
  const shown = items.filter(d => (filter === '전체' || achievementStatus(d) === filter) && (!query.trim() || d.university.includes(query.trim())));
  const current = items.find(d => d.key === open);

  const importSurvey = (file: File) => run(async () => {
    const local = new Map((list ?? []).map(d => [d.key, d]));
    const drafts = expandSurvey(JSON.parse(await file.text()), local);
    await adminDb.achievement.bulkPut(drafts);
    return `조사 항목 ${drafts.length}개를 불러왔어요. 원문과 대조해 승인해 주세요.`;
  });
  const exportFile = () => run(async () => {
    const { file, count, skipped } = buildAchievementFile(list ?? []);
    downloadFile(JSON.stringify(file, null, 1), 'achievement-rules.json', 'application/json');
    return `검수 완료 ${count}개를 내보냈어요${skipped.length ? ` · 형식이 맞지 않은 ${skipped.length}개는 뺐어요` : ''}. app/public/data/achievement-rules.json에 넣고 배포해요.`;
  });

  const exportButton = <ButtonPrimary onClick={exportFile}><Icon name="download" size={20} />공개 파일 내보내기</ButtonPrimary>;
  const band = <p className="af-band"><Icon name="info" size={24} /><span>항목마다 검수자 2명이 원문과 대조해 승인해야 공개돼요 · AI 조사 결과는 검수 전 자료라 학생 화면에 보이지 않아요 · 달라요를 누르면 사유를 꼭 적어요</span></p>;
  const form = <div className="aw-form"><div className="af-field aw-f-name"><label htmlFor="aa-name">검수자 이름</label><input id="aa-name" value={reviewer} onChange={e => setAdminName(e.target.value)} placeholder="예: 관리자 A" /><p className="af-cap">로그인한 계정 이름이에요</p></div></div>;
  const fileButton = <label className="button-outline file-button"><Icon name="upload" size={20} />조사 파일 불러오기
    <input type="file" accept=".json,application/json" className="sr-only" aria-label="성취도 반영점 조사 파일 고르기" onChange={e => { const f = e.target.files?.[0]; if (f) void importSurvey(f); e.target.value = ''; }} /></label>;
  const search = <label className="af-search"><Icon name="search" size={20} /><input aria-label="대학 이름으로 찾기" placeholder="대학 이름으로 찾기" value={query} onChange={e => setQuery(e.target.value)} /></label>;
  const notes = <>{error && <p role="alert" className="error-note">{error}</p>}{message && <p role="status" className="toast">{message}</p>}</>;
  const empty = <div className="empty-state"><h3 className="t-heading-3">불러온 조사 항목이 없어요</h3><p>‘조사 파일 불러오기’로 survey.json을 올리면 항목마다 원문과 대조할 수 있어요.</p></div>;
  const none = <p className="af-cap">조건에 맞는 항목이 없어요.</p>;
  const approvers = (d: AchievementDraft) => d.approvals.map(a => a.reviewer).join(' · ') || '—';
  const disclaimer = <p className="disclaimer-note"><Icon name="info" size={16} /><span>검수 완료 항목만 achievement-rules.json으로 내보내요 · 학생 화면은 그 파일만 읽어요 · 시안의 대학·숫자는 예시예요</span></p>;
  const editor = current && <AchievementEditor key={current.key} draft={current} reviewer={reviewer} onClose={() => setOpen('')} />;

  if (!desktop) return <section className="af aw af--mobile" data-slug="admin-rules" aria-label="성취도 반영점 검수">
    <div className="screen-heading"><h2>성취도 반영점 검수</h2><p className="af-lead">시행계획의 석차등급·성취도 점수표를 원문과 대조해요.</p></div>
    {exportButton}
    <div className="af-card aw-card">{band}{form}{notes}</div>
    <div className="af-card"><h3 className="aw-title">검수 목록</h3>{fileButton}{search}
      {!items.length ? empty : <>
        <div className="aw-chips">{FILTERS.map(f => <button key={f} type="button" className="filter-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{`${f} ${count(f)}`}</button>)}</div>
        {!shown.length ? none : <div className="aw-cards">{shown.map(d => <button key={d.key} type="button" className="univ-card" onClick={() => setOpen(d.key)}>
          <span className="aw-card__head"><strong>{d.university}</strong><Icon name="chevron-right" size={24} /></span>
          <span className="aw-card__meta">{d.scheme.programs.join(' · ')} · {SHORT[d.scheme.type]}</span>
          <span className="aw-card__cut">{achievementStatus(d)} · 승인 {approvers(d)}</span></button>)}</div>}</>}
    </div>
    {disclaimer}{editor}
  </section>;

  const cell = (children: ReactNode, className = '') => <div className={`data-table aa-cell ${className}`} role="cell">{children}</div>;
  return <section className="af aw aa" data-slug="admin-rules" aria-label="성취도 반영점 검수">
    {head && createPortal(<><h1 className="af-title">성취도 반영점 검수</h1><p className="af-toplead">시행계획의 석차등급·성취도 점수표를 원문과 대조해요. 검수 완료 항목만 대학별 환산·전형 상세에 보여요.</p></>, head)}
    <ScreenActions>{exportButton}</ScreenActions>
    <div className="af-card">{band}{form}{notes}</div>
    <div className="af-card"><h3 className="aw-title">검수 목록</h3>
      <div className="aw-tools">{search}<SegmentedControl label="검수 상태" value={filter} onChange={setFilter} options={FILTERS.map(f => ({ value: f, label: `${f} ${count(f)}` }))} /><span className="aw-spacer" />{fileButton}</div>
      {!items.length ? empty : !shown.length ? none : <div className="aa-table" role="table" aria-label="검수 목록">
        <div className="aa-row aa-row--head" role="row">{['대학', '전형', '방식', '승인', '상태'].map(h => <div key={h} className="data-table aa-cell aa-cell--head" role="columnheader">{h}</div>)}</div>
        {shown.map(d => <div key={d.key} className="aa-row" role="row">
          {cell(<button type="button" className="text-button" onClick={() => setOpen(d.key)}>{d.university}</button>)}
          {cell(d.scheme.programs.join(' · '))}{cell(SHORT[d.scheme.type])}{cell(approvers(d))}
          {cell(<span className="data-status-badge">{achievementStatus(d)}</span>, 'aa-cell--status')}</div>)}
      </div>}
    </div>
    {disclaimer}{editor}
  </section>;
}

function AchievementEditor({ draft: d, reviewer, onClose }: { draft: AchievementDraft; reviewer: string; onClose: () => void }) {
  const [reason, setReason] = useState(''), [error, setError] = useState('');
  const s = d.scheme, status = achievementStatus(d), mine = d.approvals.some(a => a.reviewer === reviewer.trim());
  const put = async (make: () => AchievementDraft) => { setError(''); try { await adminDb.achievement.put(make()); setReason(''); } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요.'); } };
  const who = d.rejection ? `반려 ${d.rejection.reviewer} · ${d.rejection.reason}`
    : [d.approvals.map(a => `승인 ${a.reviewer}`).join(' · ') || '아직 승인 없음', ...(status === '검수 완료' ? [] : ['AI 조사 결과(검수 전)'])].join(' · ');
  const rows: [string, string][] = [
    ['방식', ACHIEVEMENT_TYPE_NAMES[s.type]],
    ['석차등급 점수표', pointsLine(s.rank_points, '등급', !!s.matrix)],
    ['성취도 점수표', pointsLine(s.achievement_points, '', !!s.matrix)],
    ...(s.blend ? [['섞는 비율', s.blend] as [string, string]] : []),
    ['석차 없는 과목', s.no_rank_detail || '—'],
    ['반영 과목', s.subjects || '—'],
  ];
  return <Modal wide label={`${d.university} ${s.programs.join(' · ')} 성취도 반영점`} onClose={onClose}>
    <div className="aa-modal">
      <header className="aa-modal__head"><div><h3>{d.university} · {s.programs.join(' · ')}</h3><p className="t-caption text-muted">{who}</p></div>
        <span className="data-status-badge">{status}</span>
        <button type="button" className="aa-modal__close" aria-label="닫기" onClick={onClose}><Icon name="x" size={24} /></button></header>
      <div className="aa-modal__body">
        <div className="aa-modal__cols">
          <div className="aa-modal__left">{s.matrix ? <div className="ach-block"><p className="ach-cap">조합표 · 석차등급(행) × 성취도(열) 점수</p><MatrixTable m={s.matrix} /></div> : <>
            {s.rank_points && <div className="ach-block"><p className="ach-cap">석차등급 점수</p><PointsTable caption="석차등급 점수" points={s.rank_points} unit="등급" /></div>}
            {s.achievement_points && <div className="ach-block"><p className="ach-cap">성취도 점수</p><PointsTable caption="성취도 점수" points={s.achievement_points} /></div>}
            {!s.rank_points && !s.achievement_points && <p className="ach-cap">원문에 점수표가 없어요</p>}</>}</div>
          <div className="aa-modal__right">
            <div className="aa-kv" role="table" aria-label="반영 방식">{rows.map(([k, v]) => <div key={k} className="aa-kv__row" role="row">
              <div className="data-table aa-kv__key" role="rowheader">{k}</div><div className="data-table aa-kv__value" role="cell">{v}</div></div>)}</div>
            {s.ev.map(q => <blockquote key={q} className="aa-quote"><p>{q}</p><p className="t-caption text-muted">2028학년도 {d.university} 수시 시행계획 p.{s.pages.join(', ')}</p></blockquote>)}
            {d.source_url && <a className="button-pill-soft aa-source" href={d.source_url} target="_blank" rel="noreferrer">원문 보기 ↗</a>}
          </div>
        </div>
        <div className="af-field aa-reason"><label htmlFor="aa-reason">다른 점 (달라요를 누를 때 꼭 적어요)</label>
          <input id="aa-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="예: 3행 C 칸이 원문은 88이에요" /></div>
        {error && <p role="alert" className="error-note">{error}</p>}
        {mine && <p className="notice">ⓘ 내가 승인한 항목이에요. 다른 검수자가 확인해요(검수자 2명이 서로 달라야 해요).</p>}
      </div>
      <footer className="aa-modal__foot"><ButtonOutline onClick={onClose}>닫기</ButtonOutline>
        <ButtonOutline disabled={!!d.rejection} onClick={() => put(() => rejectAchievement(d, reviewer, reason))}>달라요</ButtonOutline>
        <ButtonPrimary disabled={mine || !!d.rejection || status === '검수 완료'} onClick={() => put(() => approveAchievement(d, reviewer))}>원문과 같아요</ButtonPrimary></footer>
    </div>
  </Modal>;
}
